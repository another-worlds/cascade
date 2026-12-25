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
//! - Power: six pips between the engines, the weapons and the systems
//!   (`power_pip {to}`, `power_balance`), up to four on one. They really
//!   change the thrust, the guns' charge, the shield's charge with the
//!   cooling, and the scanner ([`K_THRUST`] and the next three).
//! - Boost: a store that empties in [`BOOST_S`] seconds near places and the
//!   ground (far from them the cruise takes a fifth of it), and heat. At 100
//!   of heat the boost and the guns are locked until [`COOL_AT`].
//! - The cargo's mass takes its share of the acceleration ([`DRY_G`]).
//! - The cockpit's power (`cockpit_power {on, quick}`): off only on the
//!   ground; the start takes [`START_S`], the quick one [`QUICK_S`] with the
//!   shield empty.
//!
//! Decided by the agent, Лёша не смотрел: the numbers.
use super::World;
use super::economy::Res;
use super::flight::{Input, Mode};
use super::math::{V3, len};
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

/// Pips in all and on one group.
pub const PIPS: i64 = 6;
pub const PIP_MAX: i64 = 4;
/// The groups of `power_pip`, in the order of [`Systems::power`].
pub const GROUPS: [&str; 3] = ["engines", "weapons", "systems"];
/// What a group gives at 0…4 pips, a share of its usual (2 pips).
pub const K_THRUST: [f64; 5] = [0.7, 0.85, 1.0, 1.1, 1.2];
pub const K_GUNS: [f64; 5] = [0.4, 0.7, 1.0, 1.35, 1.7];
pub const K_SHIELD: [f64; 5] = [0.3, 0.65, 1.0, 1.4, 1.8];
pub const K_SCAN: [f64; 5] = [0.6, 0.8, 1.0, 1.2, 1.4];
/// Seconds of boost in a full store and seconds that fill it.
pub const BOOST_S: f64 = 60.0;
pub const BOOST_BACK_S: f64 = 20.0;
/// An empty store gives boost again from this much, percent.
pub const BOOST_AGAIN: f64 = 15.0;
/// The boost adds this share of the thrust.
pub const BOOST_PUSH: f64 = 0.15;
/// Far from everything the cruise takes this share of the store and the heat.
pub const CRUISE: f64 = 0.2;
/// Heat, 0…100: idle, boost and cooling a second, a shot of the guns, a hit.
pub const HEAT_IDLE: f64 = 18.0;
pub const HEAT_BOOST: f64 = 4.4;
pub const HEAT_COOL: f64 = 3.0;
pub const HEAT_SHOT: f64 = 1.3;
pub const HEAT_HIT: f64 = 5.0;
pub const COOL_AT: f64 = 55.0;
/// The empty ship, grams: what the cargo's mass is weighed against.
pub const DRY_G: i64 = 14_000_000;
/// The cockpit's start, seconds.
pub const START_S: f64 = 3.5;
pub const QUICK_S: f64 = 1.0;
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
    /// Pips: engines, weapons, systems.
    pub power: [i64; 3],
    /// The boost's store and the heat, 0…100.
    pub boost: f64,
    pub heat: f64,
    /// The store ran dry; the ship is too hot: no boost until it is better.
    pub spent: bool,
    pub hot: bool,
    /// The boost works this frame.
    pub boosting: bool,
    /// The cargo and the storage, grams.
    pub load_g: i64,
    /// The cockpit has power; it answers from `ready_at`.
    pub cockpit: bool,
    pub ready_at: f64,
    pub quick: bool,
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
            power: [2; 3],
            boost: 100.0,
            heat: HEAT_IDLE,
            spent: false,
            hot: false,
            boosting: false,
            load_g: 0,
            cockpit: true,
            ready_at: -1e9,
            quick: false,
        }
    }
}

impl Systems {
    fn pips(&self, k: usize) -> usize {
        self.power[k].clamp(0, PIP_MAX) as usize
    }
    /// Shares of the usual by the pips: thrust, guns' charge, shield's charge
    /// (and the cooling), scanner.
    pub fn k_thrust(&self) -> f64 {
        K_THRUST[self.pips(0)]
    }
    pub fn k_guns(&self) -> f64 {
        K_GUNS[self.pips(1)]
    }
    pub fn k_shield(&self) -> f64 {
        K_SHIELD[self.pips(2)]
    }
    pub fn k_scan(&self) -> f64 {
        K_SCAN[self.pips(2)]
    }
    /// The share of the acceleration that the cargo leaves.
    pub fn k_load(&self) -> f64 {
        DRY_G as f64 / (DRY_G + self.load_g) as f64
    }
    /// What the engines give now, a share of an empty ship's usual.
    pub fn gain(&self, boost: bool) -> f64 {
        self.k_thrust() * self.k_load() * if boost { 1.0 + BOOST_PUSH } else { 1.0 }
    }
    /// The cockpit is on at once (a debugger's jump).
    pub(crate) fn wake(&mut self) {
        self.cockpit = true;
        self.ready_at = -1e9;
    }
    /// The cockpit answers the controls.
    pub fn awake(&self, t: f64) -> bool {
        self.cockpit && t >= self.ready_at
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
        if !scratch {
            self.systems.heat = (self.systems.heat + HEAT_HIT).min(100.0);
        }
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

    /// The pilot's input through the ship's systems: nothing while the cockpit
    /// has no power, no boost while the store is dry or the ship too hot.
    pub(crate) fn gated(&mut self, input: Input) -> Input {
        let mut i = input;
        if !self.systems.awake(self.t) {
            i.thrust = [0.0; 3];
            i.rot = [0.0; 3];
            i.boost = false;
            i.laser = 0.0;
            i.brake = false;
            i.coupled = true;
        }
        if self.systems.spent || self.systems.hot {
            i.boost = false;
        }
        self.systems.boosting =
            i.boost && len(i.thrust) > 0.05 && self.ship.mode == Mode::Flight && !i.brake;
        self.stern_gate(&mut i);
        i
    }

    /// The boost's store, the heat and the load.
    fn drive_tick(&mut self, dt: f64) {
        let cargo: i64 = self
            .econ
            .items
            .iter()
            .filter(|i| {
                matches!(
                    i.loc,
                    super::economy::Loc::Cell { .. } | super::economy::Loc::ShipStorage
                )
            })
            .map(|i| i.mass_g)
            .sum();
        // A vehicle in the bay is a load as any other.
        let cargo = cargo + (self.bay_kg() * 1000.0) as i64;
        let nav = self.ship.nav;
        let s = &mut self.systems;
        s.load_g = cargo;
        let share = if nav { CRUISE } else { 1.0 };
        if s.boosting {
            s.boost = (s.boost - 100.0 / BOOST_S * share * dt).max(0.0);
            s.heat += HEAT_BOOST * share * dt;
            if s.boost <= 0.0 {
                s.spent = true;
            }
        } else {
            s.boost = (s.boost + 100.0 / BOOST_BACK_S * dt).min(100.0);
            if s.boost >= BOOST_AGAIN {
                s.spent = false;
            }
        }
        s.heat = (s.heat - HEAT_COOL * s.k_shield() * dt).clamp(HEAT_IDLE, 100.0);
        let was = s.hot;
        if s.heat >= 99.5 {
            s.hot = true;
        } else if s.heat < COOL_AT {
            s.hot = false;
        }
        if s.hot != was {
            let hot = s.hot;
            self.fact("heat", json!({"hot": hot}));
        }
    }

    /// A shot of the guns warms the ship.
    pub(crate) fn heat_shot(&mut self) {
        self.systems.heat = (self.systems.heat + HEAT_SHOT).min(100.0);
    }

    /// The shields charge again, the boost and the heat move.
    pub(crate) fn systems_tick(&mut self, dt: f64) {
        if self.ship.mode == Mode::Landed {
            self.assist_off("посадка завершена");
        }
        self.drive_tick(dt);
        let on = self.ship.power_on
            && self
                .ship
                .component("shield")
                .is_some_and(|c| c.installed && c.health() > SHIELD_DOWN);
        if on && self.t - self.systems.struck.t >= SHIELD_AFTER {
            let back = SHIELD_BACK * self.systems.k_shield() * dt;
            for s in &mut self.systems.shield {
                *s = (*s + back).min(100.0);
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

    /// `ship_service`: at a repair terminal of the place where the ship stands;
    /// `power_pip {to}`, `power_balance`, `cockpit_power {on, quick}`,
    /// `autoland {on}`: from the pilot's seat.
    pub(crate) fn systems_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        match kind {
            "ship_service" => Some(self.a_ship_service(a)),
            "power_pip" => Some(self.a_power_pip(a)),
            "power_balance" => {
                self.systems.power = [2; 3];
                Some(Ok(json!({"power": self.systems.power})))
            }
            "cockpit_power" => Some(self.a_cockpit_power(a)),
            "autoland" => Some(self.a_autoland(a)),
            _ => None,
        }
    }

    /// One more pip to a group, from the group that has the most.
    fn a_power_pip(&mut self, a: &Value) -> Res<Value> {
        let to = a["to"].as_str().unwrap_or("");
        let k = GROUPS
            .iter()
            .position(|g| *g == to)
            .ok_or("нет такой группы питания")?;
        let p = &mut self.systems.power;
        if p[k] < PIP_MAX {
            // The next group round the triangle gives when both have the same.
            let (b, c) = ((k + 1) % 3, (k + 2) % 3);
            let from = if p[c] > p[b] { c } else { b };
            if p[from] > 0 {
                p[from] -= 1;
                p[k] += 1;
            }
        }
        let power = self.systems.power;
        self.fact("power", json!({"to": to, "power": power}));
        Ok(json!({"power": power}))
    }

    /// The cockpit's power: off on the ground only.
    fn a_cockpit_power(&mut self, a: &Value) -> Res<Value> {
        let on = a["on"].as_bool().unwrap_or(!self.systems.cockpit);
        let quick = a["quick"].as_bool().unwrap_or(false);
        if on && !self.ship.power_on {
            return Err("силовой блок выключен: включите у терминала ремонта".into());
        }
        if !on && self.ship.mode != Mode::Landed {
            return Err("в полёте кабину не выключают".into());
        }
        let s = &mut self.systems;
        if on && !s.cockpit {
            s.cockpit = true;
            s.quick = quick;
            s.ready_at = self.t + if quick { QUICK_S } else { START_S };
            if quick {
                s.shield = [0.0; 6];
            }
        } else if on && quick && self.t < s.ready_at - QUICK_S {
            // In the middle of the start: skip the checks.
            s.quick = true;
            s.ready_at = self.t + QUICK_S;
            s.shield = [0.0; 6];
        } else if !on {
            s.cockpit = false;
            s.ready_at = 1e18;
        }
        let ready_at = self.systems.ready_at;
        self.fact("cockpit", json!({"on": on, "quick": quick}));
        Ok(json!({"on": on, "ready_at": ready_at}))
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
        let s = &self.systems;
        v["gain"] = json!({"thrust": s.k_thrust(), "guns": s.k_guns(), "shield": s.k_shield(),
                           "scan": s.k_scan(), "load": s.k_load(), "total": s.gain(false) * self.ship.thrust_factor()});
        v["assist"] = json!(self.assist);
        v
    }
}
