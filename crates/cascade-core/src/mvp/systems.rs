//! The ship's systems under fire: the hull and the shield by sector, what a
//! breach does, and the service that mends it.
//!
//! - Six sectors. The shield of a sector takes a hit while the generator
//!   stands and the sector still has charge ([`SHIELD_HIT`] of 100 a hit); it
//!   charges again after [`SHIELD_AFTER`] seconds without hits.
//! - A hit past the shield takes [`HULL_HIT`] of the sector's hull. Under
//!   [`BREACH`] the sector is breached: the part behind it wears with every
//!   hit ([`PART_BEHIND`]).
//! - Wear of the parts stays an event with a cause (ADR 0049).
//! - `ship_service` at a repair terminal mends everything but the power
//!   block (that one is changed by hand, ТЗ 08) for [`SERVICE_POINT`] credits
//!   a point.
//!
//! Decided by the agent, Лёша не смотрел: the numbers.
use super::World;
use super::economy::Res;
use super::math::V3;
use super::pirate::SHIELD_DOWN;
use serde::Serialize;
use serde_json::{Value, json};

/// The sectors, in the order of every array here.
pub const SECTORS: [&str; 6] = ["bow", "stern", "port", "starboard", "top", "belly"];
/// The part behind each sector's hull.
pub const PART_BEHIND: [&str; 6] = [
    "laser",
    "thrusters",
    "thrusters",
    "thrusters",
    "quantum",
    "gear",
];
pub const SHIELD_HIT: f64 = 34.0;
pub const SHIELD_AFTER: f64 = 6.0;
pub const SHIELD_BACK: f64 = 5.0;
pub const HULL_HIT: i64 = 12;
pub const BREACH: i64 = 40;
pub const SERVICE_POINT: i64 = 2;
/// Half the hull along each axis: a hit counts for the side it comes through.
const HALF: V3 = [5.0, 3.0, 9.0];

/// The last hit on the ship.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Struck {
    pub n: u64,
    pub t: f64,
    pub sector: usize,
    /// The shield took it.
    pub absorbed: bool,
    pub part: &'static str,
    /// Where it came from, ship-local unit vector.
    pub from: V3,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Systems {
    /// 0…100 by sector.
    pub shield: [f64; 6],
    pub hull: [i64; 6],
    pub struck: Struck,
}

impl Default for Systems {
    fn default() -> Self {
        Systems {
            shield: [100.0; 6],
            hull: [100; 6],
            struck: Struck {
                t: -1e9,
                ..Struck::default()
            },
        }
    }
}

/// The sector that a point (ship-local) looks at.
pub fn sector_of(l: V3) -> usize {
    let k = [l[0] / HALF[0], l[1] / HALF[1], l[2] / HALF[2]];
    let a = k.map(f64::abs);
    if a[2] >= a[0] && a[2] >= a[1] {
        if k[2] < 0.0 { 0 } else { 1 }
    } else if a[0] >= a[1] {
        if k[0] < 0.0 { 2 } else { 3 }
    } else if k[1] > 0.0 {
        4
    } else {
        5
    }
}

impl World {
    /// A bolt from `from` reached the ship: the shield of that side takes it
    /// while it stands, then the hull with the power block behind it. The
    /// part it met. `wear` under 5 is a carbine's scratch.
    pub(crate) fn ship_struck(&mut self, from: V3, wear: i64, cause: &str) -> &'static str {
        let at = self.ship.pos;
        let l = self.ship.to_local(from);
        let k = sector_of(l);
        let generator = self.ship.power_on
            && self
                .ship
                .component("shield")
                .is_some_and(|c| c.installed && c.health() > SHIELD_DOWN);
        let scratch = wear < 5;
        let absorbed = generator && (self.systems.shield[k] > 0.0 || !scratch);
        let part = if absorbed {
            let hit = if scratch { 4.0 } else { SHIELD_HIT };
            self.systems.shield[k] = (self.systems.shield[k] - hit).max(0.0);
            if !scratch {
                self.record_wear("shield", wear, cause, at);
            }
            "shield"
        } else if scratch {
            self.systems.hull[k] = (self.systems.hull[k] - 1).max(0);
            "hull"
        } else {
            self.systems.hull[k] = (self.systems.hull[k] - HULL_HIT).max(0);
            self.record_wear("hull", 5, cause, at);
            self.record_wear("power_block", wear, cause, at);
            if self.systems.hull[k] < BREACH {
                self.record_wear(PART_BEHIND[k], wear / 2, &format!("пробоина: {cause}"), at);
            }
            "power_block"
        };
        let r = super::math::norm(l);
        let s = &mut self.systems.struck;
        *s = Struck {
            n: s.n + 1,
            t: self.t,
            sector: k,
            absorbed,
            part,
            from: r,
        };
        self.fact(
            "ship_hit",
            json!({"sector": SECTORS[k], "absorbed": absorbed, "part": part, "wear": wear, "from": r,
                   "shield": self.systems.shield[k].round(), "hull": self.systems.hull[k]}),
        );
        part
    }

    /// The shields charge again.
    pub(crate) fn systems_tick(&mut self, dt: f64) {
        let on = self.ship.power_on
            && self
                .ship
                .component("shield")
                .is_some_and(|c| c.installed && c.health() > SHIELD_DOWN);
        if on && self.t - self.systems.struck.t >= SHIELD_AFTER {
            for s in &mut self.systems.shield {
                *s = (*s + SHIELD_BACK * dt).min(100.0);
            }
        }
    }

    /// What the service would mend: points and credits.
    fn service_bill(&self) -> (i64, i64) {
        let worn: i64 = self
            .ship
            .components
            .iter()
            .filter(|c| c.installed && c.key != "power_block")
            .map(|c| 100 - c.health())
            .sum();
        let hull: i64 = self.systems.hull.iter().map(|h| 100 - h).sum::<i64>() / 3;
        let n = worn + hull;
        (n, n * SERVICE_POINT)
    }

    /// `ship_service`: at a repair terminal of the place where the ship stands.
    pub(crate) fn systems_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        match kind {
            "ship_service" => Some(self.a_ship_service(a)),
            _ => None,
        }
    }

    fn a_ship_service(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let place = self.at_service(p, false)?;
        let (points, cost) = self.service_bill();
        if points == 0 {
            return Err("чинить нечего".into());
        }
        self.pay("player", "repair", cost, "обслуживание корпуса и систем")?;
        let t = self.t;
        let at = self.ship.pos;
        for c in &mut self.ship.components {
            let worn: i64 = c.history.iter().map(|e| e.amount).sum();
            if c.installed && c.key != "power_block" && worn > 0 {
                c.history.push(super::flight::WearEvent {
                    cause: format!("обслуживание: {place}"),
                    amount: -worn,
                    t,
                    at,
                });
            }
        }
        self.systems.hull = [100; 6];
        self.systems.shield = [100.0; 6];
        self.fact(
            "ship_service",
            json!({"place": place, "points": points, "cost": cost}),
        );
        Ok(json!({"points": points, "cost": cost}))
    }

    pub(crate) fn systems_json(&self) -> Value {
        let mut v = json!(self.systems);
        let (points, cost) = self.service_bill();
        v["service"] = json!({"points": points, "cost": cost});
        v
    }
}
