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
//!
//! The ship can fight back (showcase stage 5, as Star Citizen): two guns in
//! the nose (LMB in the seat, out of mining), a bolt every 0.075 s (800 a minute) from a
//! capacitor of 100 (5 a bolt, 18 back a second), 1 400 m/s plus the ship's
//! own speed, 2.5 km. Within 5° of the lead point the guns gimbal onto it.
//! A bolt hits when the interceptor is within 14 m of where the core
//! predicted it at the bolt's arrival. 8 a hit: the shield (100, back 6 a
//! second after 4 s without hits) first, then the hull (100). Hit, the
//! pirate turns to a dogfight: it circles the ship at 900 m and fires every
//! 1.6 s. The hull at 0: the interceptor is destroyed, the bounty (250 кр)
//! is paid, its field goes off; another one takes the post after 4 minutes.
use super::World;
use super::economy::Loc;
use super::economy::Res;
use super::flight::Mode;
use super::impact::{Arms, GUN_HARD_DMG, Trace};
use super::math::{Quat, V3, add, dist, dot, len, mad, norm, scale, sub};
use super::noise::{hash3, unit};
use serde::Serialize;
use serde_json::{Value, json};

/// The ambush on the line belt station → main station, as a share of it.
pub const AMBUSH_AT: f64 = 0.45;
/// The spool is refused this close to an active emitter, metres.
pub const SPOOL_BLOCK: f64 = 12_000.0;
/// The pirate hails this long before it fires, seconds.
pub const HAIL_S: f64 = 6.0;
/// One bolt every this many seconds.
pub const SHOT_EVERY: f64 = 2.0;
/// The gun's reach, metres.
pub const PIRATE_GUN_RANGE: f64 = 5_000.0;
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
/// The ship's guns.
pub const GUN_EVERY: f64 = 0.075;
pub const GUN_COST: f64 = 2.1;
pub const GUN_CAP: f64 = 100.0;
pub const GUN_REGEN: f64 = 18.0;
pub const GUN_BOLT: f64 = 1_400.0;
pub const GUN_RANGE: f64 = 2_500.0;
pub const GIMBAL_DEG: f64 = 5.0;
/// Ship-local muzzles of the two nose guns.
pub const MUZZLES: [V3; 2] = [[-1.9, -0.9, -8.8], [1.9, -0.9, -8.8]];
/// A predicted hit within this of the interceptor's centre; judged again on arrival within PIRATE_HIT_R.
pub const PIRATE_R: f64 = 10.0;
pub const PIRATE_HIT_R: f64 = 14.0;
pub const GUN_DMG: f64 = 3.4;
pub const PIRATE_SHIELD: f64 = 100.0;
pub const PIRATE_HULL: f64 = 100.0;
pub const SHIELD_BACK_AFTER: f64 = 4.0;
pub const SHIELD_BACK: f64 = 6.0;
/// The dogfight: orbit radius, speed, acceleration, a bolt every so often.
pub const ORBIT_R: f64 = 900.0;
pub const FIGHT_SPEED: f64 = 170.0;
pub const FIGHT_ACCEL: f64 = 35.0;
pub const FIGHT_EVERY: f64 = 1.6;
/// The bounty for the interceptor, credits; a new one comes after this long.
pub const BOUNTY: i64 = 250;
pub const RESPAWN_S: f64 = 240.0;

/// A bolt of the ship's guns.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct GunBolt {
    pub id: u64,
    pub from: V3,
    pub to: V3,
    pub t0: f64,
    pub t1: f64,
    /// The pirate it is predicted to hit, if any.
    pub target: Option<u32>,
    /// What stands in its way.
    #[serde(skip)]
    pub ends: Option<Trace>,
}

/// The ship's two nose guns.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Guns {
    pub energy: f64,
    pub next_shot: f64,
    pub side: usize,
    pub shots: u32,
    pub hits: u32,
    pub bolts: Vec<GunBolt>,
    pub next_bolt: u64,
}

impl Default for Guns {
    fn default() -> Self {
        Guns {
            energy: GUN_CAP,
            next_shot: 0.0,
            side: 0,
            shots: 0,
            hits: 0,
            bolts: Vec::new(),
            next_bolt: 0,
        }
    }
}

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
    pub shield: f64,
    pub hull: f64,
    pub last_hit_t: f64,
    /// Where it was destroyed last (for the page's debris).
    pub wreck: Option<V3>,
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
            shield: PIRATE_SHIELD,
            hull: PIRATE_HULL,
            last_hit_t: -1e9,
            wreck: None,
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
        self.guns_tick(dt);
        for k in 0..self.pirates.len() {
            let p = self.pirates[k].clone();
            let engaged = p.state != "idle" && p.state != "destroyed";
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
            "attack" | "dogfight" => {
                let every = if p.state == "dogfight" {
                    FIGHT_EVERY
                } else {
                    SHOT_EVERY
                };
                let magazine = if p.state == "dogfight" {
                    MAGAZINE * 5
                } else {
                    MAGAZINE
                };
                if p.state == "dogfight" && now - p.last_hit_t >= SHIELD_BACK_AFTER {
                    p.shield = (p.shield + SHIELD_BACK * dt).min(PIRATE_SHIELD);
                }
                if travelling || d > GIVE_UP {
                    p.state = "leave".into();
                    p.since = now;
                    self.fact(
                        "pirate",
                        json!({"pirate": p.id, "state": "leave", "shots": p.shots, "hits": p.hits}),
                    );
                } else if now >= p.next_shot && p.shots < magazine && d <= PIRATE_GUN_RANGE {
                    self.fire(&mut p);
                    p.next_shot = now + every;
                }
            }
            "destroyed" if now - p.since >= RESPAWN_S => {
                p.state = "idle".into();
                p.since = now;
                p.pos = p.home;
                p.vel = [0.0; 3];
                p.shots = 0;
                p.shield = PIRATE_SHIELD;
                p.hull = PIRATE_HULL;
                p.bolts.clear();
                self.fact(
                    "pirate",
                    json!({"pirate": p.id, "state": "idle", "why": "новый перехватчик"}),
                );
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
        // Move: keep the standoff to the target within the leash, or go home;
        // in a dogfight circle the ship.
        if p.state != "idle" && p.state != "destroyed" {
            let fight = p.state == "dogfight";
            let (vmax, acc) = if fight {
                (FIGHT_SPEED, FIGHT_ACCEL)
            } else {
                (MAX_SPEED, ACCEL)
            };
            let want = if fight && !travelling {
                let rel = sub(p.pos, ship);
                let r = norm(rel);
                let axis = norm(sub(ship, super::terrain::MOON_CENTER));
                let mut t = super::math::cross(axis, r);
                if len(t) < 1e-3 {
                    t = super::math::cross([0.0, 0.0, 1.0], r);
                }
                let t = norm(t);
                mad(ship, norm(add(r, scale(t, 0.45))), ORBIT_R)
            } else if p.state == "attack" && !travelling {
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
            let v_want = scale(norm(to), vmax.min((2.0 * acc * dl).sqrt()));
            let dv = sub(v_want, p.vel);
            let dvl = len(dv);
            let k = if dvl > acc * dt { acc * dt / dvl } else { 1.0 };
            p.vel = mad(p.vel, dv, k);
            p.pos = mad(p.pos, p.vel, dt);
            // Face the target (or the way home).
            let look = if p.state == "leave"
                || (fight && dot(norm(p.vel), norm(sub(ship, p.pos))) < -0.2)
            {
                if len(p.vel) > 5.0 { p.vel } else { to }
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
        let part = self.ship_struck(b.from, HIT_WEAR, &format!("попадание: {}", p.name));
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
                v["shield_pct"] = json!(p.shield.round() as i64);
                v["hull_pct"] = json!(p.hull.round() as i64);
                v
            })
            .collect();
        json!({"t": self.t, "pirates": list, "guns": self.guns})
    }
}

impl World {
    /// `guns_fire`: one bolt from the next nose gun (actor: the ship).
    pub(crate) fn a_guns_fire(&mut self, _a: &Value) -> Res<Value> {
        if !matches!(self.ship.mode, Mode::Flight) {
            return Err("орудия: только в полёте".into());
        }
        if !self.ship.power_on {
            return Err("питание выключено".into());
        }
        let now = self.t;
        if now + 1e-9 < self.guns.next_shot {
            return Err("орудия ещё не готовы".into());
        }
        if self.guns.energy < GUN_COST {
            return Err("нет энергии орудий".into());
        }
        if self.systems.hot {
            return Err("перегрев: орудия остывают".into());
        }
        self.heat_shot();
        let side = self.guns.side;
        let muzzle = self.ship.to_system(MUZZLES[side]);
        let fwd = self.ship.forward();
        let sv = self.ship.vel;
        // The nearest engaged pirate, for the gimbal and the prediction.
        let target = self
            .pirates
            .iter()
            .filter(|p| !matches!(p.state.as_str(), "idle" | "destroyed"))
            .map(|p| (p.id, p.pos, p.vel))
            .min_by(|a, b| dist(a.1, muzzle).total_cmp(&dist(b.1, muzzle)));
        let mut dir = fwd;
        let mut gimbal = false;
        if let Some((_, pp, pv)) = target {
            let lead = lead_point(muzzle, sv, pp, pv);
            let ld = norm(sub(lead, muzzle));
            if dot(ld, fwd) >= GIMBAL_DEG.to_radians().cos() {
                dir = ld;
                gimbal = true;
            }
        }
        let vb = add(scale(dir, GUN_BOLT), sv);
        let tmax = GUN_RANGE / GUN_BOLT;
        let mut t_end = tmax;
        let mut hit = None;
        if let Some((id, pp, pv)) = target {
            let r0 = sub(muzzle, pp);
            let rv = sub(vb, pv);
            let rv2 = dot(rv, rv).max(1e-9);
            let tau = (-dot(r0, rv) / rv2).clamp(0.0, tmax);
            let miss = len(add(r0, scale(rv, tau)));
            if miss <= PIRATE_R {
                t_end = tau;
                hit = Some(id);
            }
        }
        // A wall, the ground or a rock before that stops it.
        let v = len(vb);
        let ends = self.trace_still(muzzle, norm(vb), v * t_end);
        if let Some(tr) = &ends {
            t_end = tr.t / v;
            hit = None;
        }
        let g = &mut self.guns;
        g.energy -= GUN_COST;
        let held = now - g.next_shot < GUN_EVERY;
        g.next_shot = if held { g.next_shot } else { now } + GUN_EVERY;
        g.side = 1 - side;
        g.shots += 1;
        g.next_bolt += 1;
        let b = GunBolt {
            id: g.next_bolt,
            from: muzzle,
            to: mad(muzzle, vb, t_end),
            t0: now,
            t1: now + t_end,
            target: hit,
            ends,
        };
        let id = b.id;
        g.bolts.push(b);
        self.shot_reported(muzzle, "огонь из орудий судна");
        // By the station it is a violation, unless a pirate is on the ship.
        if target.is_none() {
            self.atc_fired(muzzle);
        }
        Ok(
            json!({"bolt": id, "side": side, "gimbal": gimbal, "predicted_hit": hit.is_some(), "energy": self.guns.energy}),
        )
    }

    /// The guns' capacitor and the bolts that arrived.
    fn guns_tick(&mut self, dt: f64) {
        let now = self.t;
        let back = GUN_REGEN * self.systems.k_guns() * dt;
        self.guns.energy = (self.guns.energy + back).min(GUN_CAP);
        let bolts = std::mem::take(&mut self.guns.bolts);
        let mut keep = Vec::new();
        for b in bolts {
            // What moves and stands in its way this frame: a vehicle, a person,
            // a drone, a shuttle.
            let span = (b.t1 - b.t0).max(1e-9);
            let at = |t: f64| {
                mad(
                    b.from,
                    sub(b.to, b.from),
                    ((t - b.t0) / span).clamp(0.0, 1.0),
                )
            };
            let (p0, p1) = (at(now - dt), at(now));
            let l = dist(p0, p1);
            if l > 1e-6
                && let Some(tr) = self.trace_movers(p0, norm(sub(p1, p0)), l, true)
            {
                self.shot_lands(&tr, Arms::ShipGun, GUN_HARD_DMG, "player");
                continue;
            }
            if now < b.t1 {
                keep.push(b);
                continue;
            }
            if let Some(tr) = &b.ends {
                self.shot_lands(tr, Arms::ShipGun, GUN_HARD_DMG, "player");
                self.shot_reported(tr.at, "огонь из орудий судна");
                continue;
            }
            let Some(pid) = b.target else {
                continue;
            };
            let Some(k) = self.pirates.iter().position(|p| p.id == pid) else {
                continue;
            };
            let p = &self.pirates[k];
            if matches!(p.state.as_str(), "idle" | "destroyed") || dist(p.pos, b.to) > PIRATE_HIT_R
            {
                continue;
            }
            self.pirate_hit(k, GUN_DMG);
        }
        self.guns.bolts = keep;
    }

    fn pirate_hit(&mut self, k: usize, dmg: f64) {
        let now = self.t;
        self.guns.hits += 1;
        let p = &mut self.pirates[k];
        let part = if p.shield > 0.0 {
            p.shield = (p.shield - dmg).max(0.0);
            "shield"
        } else {
            p.hull = (p.hull - dmg).max(0.0);
            "hull"
        };
        p.last_hit_t = now;
        let started = matches!(p.state.as_str(), "hail" | "attack" | "leave");
        if started {
            p.state = "dogfight".into();
            p.since = now;
            p.shots = 0;
            p.next_shot = p.next_shot.max(now + 1.0);
        }
        let (id, shield, hull, pos) = (p.id, p.shield, p.hull, p.pos);
        if started {
            self.fact("pirate", json!({"pirate": id, "state": "dogfight"}));
        }
        self.fact(
            "pirate_hit",
            json!({"pirate": id, "part": part, "shield": shield.round(), "hull": hull.round()}),
        );
        if hull <= 0.0 {
            let p = &mut self.pirates[k];
            p.state = "destroyed".into();
            p.since = now;
            p.vel = [0.0; 3];
            p.bolts.clear();
            p.wreck = Some(pos);
            let (field, name) = (p.field, p.name.clone());
            self.set_interdictor(field, false);
            self.fact("pirate_destroyed", json!({"pirate": id, "at": pos}));
            self.lanes_safe();
            let why = format!("награда: {name}");
            let _ = self.pay("bounty", "player", BOUNTY, &why);
        }
    }
}

/// Where to aim from `from` (moving with `fv`) at a target at `p` moving
/// with `v`, for the guns' bolt speed.
pub fn lead_point(from: V3, fv: V3, p: V3, v: V3) -> V3 {
    let rel_v = sub(v, fv);
    let mut aim = p;
    for _ in 0..4 {
        let tof = dist(from, aim) / GUN_BOLT;
        aim = mad(p, rel_v, tof);
    }
    aim
}
