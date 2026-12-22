//! Risk (ТЗ 10): an NPC pirate with a quantum interdictor on the short line
//! between the belt station and the main station.
//!
//! The ambush is part of the world, made from the place data: its field sits
//! at 45 % of the line from the belt station's arrival point to the main
//! station's. The emitter charges only when a hauler with cargo comes (cargo
//! in the cassette or in the mining storage): pirates hunt loaded ships, and
//! an empty ship passes. Entry into the ambush follows position and time, as
//! the quantum drive computes it (no random fight).
//!
//! After the drop-out the pirate hails, then fires: a bolt every 2 s within
//! 5 km, 12 bolts in its magazine, at 2 km/s, aimed with lead at the ship's
//! velocity. A bolt hits when the ship is still within [`HIT_R`] of the aim
//! point when it arrives, so a ship that changes its speed or course makes it
//! miss. Each hit is a wear event (ADR 0049): the shield takes the first
//! three (15 each, down at 55), then the hull (5) and the power block (15)
//! behind it. The spool is blocked within 12 km of an active emitter.
use super::World;
use super::economy::Loc;
use super::flight::Mode;
use super::math::{Quat, V3, add, dist, len, mad, norm, scale, sub};
use super::noise::{hash3, unit};
use serde::Serialize;
use serde_json::json;

/// The ambush on the line belt station → main station, as a share of it.
pub const AMBUSH_AT: f64 = 0.45;
/// The spool is refused this close to an active emitter, metres.
pub const SPOOL_BLOCK: f64 = 12_000.0;
/// The pirate hails this long before it fires, seconds.
pub const HAIL_S: f64 = 6.0;
/// One bolt every this many seconds.
pub const SHOT_EVERY: f64 = 2.0;
/// The gun's reach, metres.
pub const GUN_RANGE: f64 = 5_000.0;
/// Bolts in the magazine.
pub const MAGAZINE: u32 = 12;
/// A bolt's speed, m/s.
pub const BOLT_SPEED: f64 = 2_000.0;
/// A bolt hits when the ship's centre is this close to its aim point, metres.
pub const HIT_R: f64 = 9.0;
/// The gunner's own error, metres at the aim point (at most).
pub const SPREAD: f64 = 5.0;
/// The pirate's top speed and acceleration.
pub const MAX_SPEED: f64 = 120.0;
pub const ACCEL: f64 = 15.0;
/// It keeps this far from its target, and never goes further than LEASH from
/// its emitter.
pub const STANDOFF: f64 = 2_500.0;
pub const LEASH: f64 = 8_000.0;
/// It gives up when the target is this far, or after LEAVE_S once it left.
pub const GIVE_UP: f64 = 30_000.0;
pub const LEAVE_S: f64 = 60.0;
/// Wear of one hit.
pub const HIT_WEAR: i64 = 15;
/// The shield is down at or below this health.
pub const SHIELD_DOWN: i64 = 55;
/// The hail on the comms.
pub const HAIL: &str = "Сбросьте груз или…";

/// A bolt in flight.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Bolt {
    pub id: u64,
    pub from: V3,
    pub to: V3,
    pub t0: f64,
    pub t1: f64,
}

/// The pirate and its emitter.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Pirate {
    pub id: u32,
    pub name: String,
    /// The interdiction field it runs.
    pub field: u32,
    /// The emitter's position: where it waits.
    pub home: V3,
    pub pos: V3,
    pub vel: V3,
    /// Orientation (ship-local → system, −z forward), w x y z.
    pub q: [f64; 4],
    /// "idle", "hail", "attack" or "leave".
    pub state: String,
    pub since: f64,
    pub next_shot: f64,
    pub shots: u32,
    pub hits: u32,
    /// The quantum trip it caught last.
    pub caught_trip: u64,
    pub bolts: Vec<Bolt>,
    pub next_bolt: u64,
}

impl World {
    /// Put the ambush on the short line from the belt station to the main
    /// station, when both are in the world.
    pub(crate) fn make_ambush(&mut self) {
        let pos = |id: &str| self.destinations.iter().find(|d| d.id == id).map(|d| d.pos);
        let (Some(a), Some(b)) = (pos("belt_station"), pos("station")) else {
            return;
        };
        let centre = mad(a, sub(b, a), AMBUSH_AT);
        let field = self.add_interdictor(centre, 0.0);
        self.set_interdictor(field, false);
        let id = self.pirates.len() as u32 + 1;
        self.pirates.push(Pirate {
            id,
            name: "Перехватчик «Скат»".into(),
            field,
            home: centre,
            pos: centre,
            vel: [0.0; 3],
            q: Quat::IDENTITY.0,
            state: "idle".into(),
            since: 0.0,
            next_shot: 0.0,
            shots: 0,
            hits: 0,
            caught_trip: 0,
            bolts: Vec::new(),
            next_bolt: 0,
        });
    }

    /// The ship carries something worth taking.
    pub fn carries_cargo(&self) -> bool {
        self.econ
            .items
            .iter()
            .any(|i| matches!(i.loc, Loc::Cell { .. } | Loc::ShipStorage))
    }

    /// Why an active emitter blocks the spool here, or `None`.
    pub(crate) fn emitter_block(&self, p: V3) -> Option<String> {
        self.qt
            .fields
            .iter()
            .filter(|f| f.active)
            .map(|f| dist(f.center, p))
            .filter(|d| *d <= SPOOL_BLOCK)
            .fold(None, |m: Option<f64>, d| Some(m.map_or(d, |x| x.min(d))))
            .map(|d| {
                format!("помеха излучателя: {:.1} км, нужно 12 км", d / 1000.0).replace('.', ",")
            })
    }

    /// The pirates for one frame of `dt` seconds (after the ship moved).
    pub(crate) fn pirate_tick(&mut self, dt: f64) {
        let carrying = self.carries_cargo();
        for k in 0..self.pirates.len() {
            let p = self.pirates[k].clone();
            let engaged = p.state != "idle";
            self.set_interdictor(p.field, carrying || engaged);
            let p = self.pirate_step(p, dt);
            self.pirates[k] = p;
        }
    }

    fn pirate_step(&mut self, mut p: Pirate, dt: f64) -> Pirate {
        let now = self.t;
        let ship = self.ship.pos;
        let travelling = matches!(self.ship.mode, Mode::QtTravel);
        let d = dist(p.pos, ship);
        match p.state.as_str() {
            "idle" => {
                let caught = self
                    .qt
                    .interruptions
                    .iter()
                    .rev()
                    .find(|i| i.field == p.field)
                    .map(|i| i.trip);
                if let Some(trip) = caught
                    && trip > p.caught_trip
                {
                    p.caught_trip = trip;
                    p.state = "hail".into();
                    p.since = now;
                    p.pos = p.home;
                    p.vel = [0.0; 3];
                    self.fact(
                        "pirate",
                        json!({"pirate": p.id, "state": "hail", "distance_m": d, "hail": HAIL}),
                    );
                }
            }
            "hail" if now - p.since >= HAIL_S => {
                p.state = "attack".into();
                p.since = now;
                p.next_shot = now;
                self.fact("pirate", json!({"pirate": p.id, "state": "attack"}));
            }
            "attack" => {
                if travelling || d > GIVE_UP {
                    p.state = "leave".into();
                    p.since = now;
                    self.fact(
                        "pirate",
                        json!({"pirate": p.id, "state": "leave", "shots": p.shots, "hits": p.hits}),
                    );
                } else if now >= p.next_shot && p.shots < MAGAZINE && d <= GUN_RANGE {
                    self.fire(&mut p);
                }
            }
            "leave" if now - p.since >= LEAVE_S => {
                p.state = "idle".into();
                p.since = now;
                p.pos = p.home;
                p.vel = [0.0; 3];
                p.shots = 0;
                p.bolts.clear();
                self.fact("pirate", json!({"pirate": p.id, "state": "idle"}));
            }
            _ => {}
        }
        // Move: keep the standoff to the target within the leash, or go home.
        if p.state != "idle" {
            let want = if p.state == "attack" && !travelling {
                let from_ship = norm(sub(p.pos, ship));
                let spot = mad(ship, from_ship, STANDOFF);
                let off = sub(spot, p.home);
                let l = len(off);
                if l > LEASH {
                    mad(p.home, off, LEASH / l)
                } else {
                    spot
                }
            } else if p.state == "leave" {
                p.home
            } else {
                p.pos
            };
            let to = sub(want, p.pos);
            let dl = len(to);
            let v_want = scale(norm(to), MAX_SPEED.min((2.0 * ACCEL * dl).sqrt()));
            let dv = sub(v_want, p.vel);
            let dvl = len(dv);
            let k = if dvl > ACCEL * dt {
                ACCEL * dt / dvl
            } else {
                1.0
            };
            p.vel = mad(p.vel, dv, k);
            p.pos = mad(p.pos, p.vel, dt);
            // Face the target (or the way home).
            let look = if p.state == "leave" {
                to
            } else {
                sub(ship, p.pos)
            };
            if len(look) > 1.0 {
                let up = norm(sub(p.pos, super::terrain::MOON_CENTER));
                p.q = Quat::look(norm(look), up).0;
            }
        }
        // Bolts that arrived.
        let mut keep = Vec::new();
        for b in std::mem::take(&mut p.bolts) {
            if now < b.t1 {
                keep.push(b);
                continue;
            }
            let hit =
                !matches!(self.ship.mode, Mode::QtTravel) && dist(self.ship.pos, b.to) <= HIT_R;
            if hit {
                p.hits += 1;
            }
            self.bolt_lands(&p, &b, hit);
        }
        // Bolts older than a few seconds past arrival are gone; keep the live ones.
        p.bolts = keep;
        p
    }

    fn fire(&mut self, p: &mut Pirate) {
        let now = self.t;
        let ship = self.ship.pos;
        let vel = self.ship.vel;
        // Lead: where the ship will be if it keeps its velocity.
        let mut tof = dist(p.pos, ship) / BOLT_SPEED;
        let mut aim = ship;
        for _ in 0..3 {
            aim = mad(ship, vel, tof);
            tof = dist(p.pos, aim) / BOLT_SPEED;
        }
        let h = hash3(self.seed ^ 0xB017, p.id as i64, i64::from(p.shots), 7);
        let err = [
            (unit(h, 0) * 2.0 - 1.0) * SPREAD,
            (unit(h, 1) * 2.0 - 1.0) * SPREAD,
            (unit(h, 2) * 2.0 - 1.0) * SPREAD,
        ];
        let aim = add(aim, scale(err, 1.0 / 3f64.sqrt()));
        p.shots += 1;
        p.next_shot = now + SHOT_EVERY;
        p.next_bolt += 1;
        let b = Bolt {
            id: p.next_bolt,
            from: p.pos,
            to: aim,
            t0: now,
            t1: now + tof,
        };
        self.fact(
            "bolt",
            json!({"pirate": p.id, "bolt": b.id, "shot": p.shots, "distance_m": dist(p.pos, ship), "eta_s": tof}),
        );
        p.bolts.push(b);
    }

    fn bolt_lands(&mut self, p: &Pirate, b: &Bolt, hit: bool) {
        if !hit {
            self.fact(
                "bolt_miss",
                json!({"pirate": p.id, "bolt": b.id, "miss_m": dist(self.ship.pos, b.to)}),
            );
            return;
        }
        let at = self.ship.pos;
        let shield = self.ship.component("shield").map_or(0, |c| c.health());
        let cause = format!("попадание: {}", p.name);
        let part = if shield > SHIELD_DOWN {
            self.record_wear("shield", HIT_WEAR, &cause, at);
            "shield"
        } else {
            self.record_wear("hull", 5, &cause, at);
            self.record_wear("power_block", HIT_WEAR, &cause, at);
            "power_block"
        };
        self.fact(
            "hit",
            json!({"pirate": p.id, "bolt": b.id, "part": part, "absorbed": part == "shield"}),
        );
    }

    /// The pirates as JSON for the page.
    pub fn pirates_json(&self) -> serde_json::Value {
        let list: Vec<serde_json::Value> = self
            .pirates
            .iter()
            .map(|p| {
                let mut v = json!(p);
                v["distance_m"] = json!(dist(p.pos, self.ship.pos));
                v["hail"] = json!(if p.state == "idle" { "" } else { HAIL });
                v["field_active"] =
                    json!(self.qt.fields.iter().any(|f| f.id == p.field && f.active));
                v["emitter_m"] = json!(dist(p.home, self.ship.pos));
                v["magazine"] = json!(MAGAZINE - p.shots.min(MAGAZINE));
                v
            })
            .collect();
        json!({"t": self.t, "pirates": list})
    }
}
