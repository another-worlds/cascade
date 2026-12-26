//! The dispatcher of a berth with an approach corridor (berth Д1 of the main
//! station). Alex, 2026-12-23: «нет последствий за выход из посадочного
//! коридора». The rule lives here; the page draws the lights, the call on the
//! screens and the turrets.
//!
//! - Within 3 km the pad is given ([`Phase::Cleared`]); farther off the pilot
//!   asks for it (`atc_request`). The corridor may be joined at any gate.
//! - Out of the corridor after joining it, or down to the pad past it: a
//!   warning with a countdown ([`Phase::Warned`], [`RETURN_S`]). Back inside
//!   in time, nothing is written.
//! - Late or too far: the permission is withdrawn, a fine goes from the
//!   player to the station (more for a farther exit, times the number of
//!   violations of the last 20 minutes; what the player cannot pay stays a
//!   debt and is taken from the next income).
//! - The third violation closes the landing for 5 minutes and costs
//!   reputation. A landing without permission is fined too.
//! - Around the corridor freight shuttles run on their own lane (a ship out
//!   of the corridor may be hit), and two turrets follow a violator with their
//!   lights; one that stays at the pad after the withdrawal gets warning
//!   shots, then real ones.
//!
//! Decided by the agent as Star Citizen's ATC and armistice zones do, Лёша не
//! смотрел: the distances, the sums and the times.
use super::World;
use super::economy::Res;
use super::flight::{HULL_HALF, HULL_SOLID_BOTTOM, LandedOn, Mode, obb_aabb};
use super::math::{V3, add, cross, dist, dot, len, mad, norm, scale, sub};
use super::noise::{hash3, unit};
use super::places::{Frame, Places};
use serde::Serialize;
use serde_json::{Value, json};

/// The station's port authority: its account and its reputation.
pub const ORG: &str = "port";
/// The pad is given to a ship within this, metres, and taken back past this.
pub const R_ON: f64 = 3_000.0;
pub const R_OFF: f64 = 3_600.0;
/// A pilot may ask for the pad from this far, metres.
pub const R_ASK: f64 = 15_000.0;
/// Out of the corridor: this long to come back, seconds.
pub const RETURN_S: f64 = 8.0;
/// The corridor counts as joined after this long inside, seconds: a ship that
/// only crosses it on its way has nothing to answer for.
pub const JOIN_S: f64 = 1.5;
/// This far out the permission is withdrawn at once, metres.
pub const FAR_OUT: f64 = 150.0;
/// The hull may stick out of the gates by this, metres.
pub const EDGE: f64 = 2.0;
/// The guarded cylinder round the pad: its radius and top, metres.
pub const GUARD_R: f64 = 75.0;
pub const GUARD_TOP: f64 = 160.0;
/// The fine: a base, a part per metre of the farthest exit, and for a landing
/// without permission, credits.
pub const FINE_BASE: f64 = 40.0;
pub const FINE_PER_M: f64 = 0.4;
pub const FINE_LANDING: i64 = 150;
pub const FINE_CRASH: i64 = 120;
/// Guns fired within this of the berth, metres: a fine, and the turrets fire
/// back for this long, seconds.
pub const FIRE_R: f64 = 2_500.0;
pub const FINE_FIRE: i64 = 300;
pub const ANGER_S: f64 = 20.0;
/// Violations count together this long, seconds; the third closes the landing.
pub const MEMORY_S: f64 = 1_200.0;
pub const BAN_AT: usize = 3;
pub const BAN_S: f64 = 300.0;
/// The turrets follow within this, metres, turn at this rate, rad/s; a ship
/// that stays closer than INTRUDE_R without permission gets warning shots
/// after WARN_FIRE_S and real ones after FIRE_S.
pub const TRACK_R: f64 = 900.0;
pub const TURRET_RATE: f64 = 1.2;
pub const INTRUDE_R: f64 = 240.0;
pub const WARN_FIRE_S: f64 = 8.0;
pub const FIRE_S: f64 = 16.0;
pub const TURRET_EVERY: f64 = 1.2;
pub const TURRET_BOLT: f64 = 900.0;
/// The shuttles: how many, their speed, m/s, and half their size, metres.
pub const SHUTTLES: usize = 14;
pub const SHUTTLE_SPEED: f64 = 40.0;
pub const SHUTTLE_HALF: V3 = [2.6, 2.2, 5.5];

/// Where an approach stands.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Phase {
    /// Nobody asks: the lights are amber.
    Free,
    /// The pad is given: the way to the corridor.
    Cleared,
    /// In the corridor or over the deck.
    Corridor,
    /// Out of it: the countdown runs.
    Warned,
    /// The permission is taken back: the lights are red.
    Withdrawn,
    Landed,
    Departing,
}

/// A berth of the place data (`decor`, kind «dock»).
#[derive(Clone, Debug, Default, Serialize)]
pub struct Berth {
    pub place: String,
    pub pad: String,
    pub number: String,
    pub center: V3,
    /// The corridor's axis: `[from.x, from.y + slope·z, z]`, gates every
    /// `step` metres of z from `z0`, `n` of them, `w` × `h` metres.
    pub from: V3,
    pub slope: f64,
    pub z0: f64,
    pub step: f64,
    pub n: u32,
    pub w: f64,
    pub h: f64,
}

/// A ship against the corridor.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Spot {
    /// Along the corridor from its last gate, metres (< 0: over the deck).
    pub s: f64,
    /// Off its axis: starboard and up, metres.
    pub x: f64,
    pub v: f64,
    /// How far out of it, metres; 0 inside, or beyond its entrance.
    pub out: f64,
    /// Past the entrance: free space.
    pub beyond: bool,
    /// In the guarded cylinder round the pad.
    pub guarded: bool,
}

impl Berth {
    /// Along the corridor, and up across it.
    fn axes(&self) -> (V3, V3) {
        let u = norm([0.0, self.slope, 1.0]);
        (u, norm([0.0, 1.0, -self.slope]))
    }
    /// The middle of the gate nearest to the pad.
    fn last_gate(&self) -> V3 {
        [self.from[0], self.from[1] + self.slope * self.z0, self.z0]
    }
    /// The corridor's length along its axis, metres.
    pub fn length(&self) -> f64 {
        f64::from(self.n.saturating_sub(1)) * self.step * (1.0 + self.slope * self.slope).sqrt()
    }
    /// A place-local point against the corridor.
    pub fn spot(&self, l: V3) -> Spot {
        let (u, up) = self.axes();
        let r = sub(l, self.last_gate());
        let (s, x, v) = (dot(r, u), r[0], dot(r, up));
        let over = |a: f64, half: f64| (a.abs() - half - EDGE).max(0.0);
        let c = self.center;
        let guarded = (l[0] - c[0]).hypot(l[2] - c[2]) < GUARD_R
            && (-30.0..GUARD_TOP).contains(&(l[1] - c[1]));
        let beyond = s > self.length();
        let out = if beyond {
            0.0
        } else if s >= 0.0 {
            over(x, self.w * 0.5).hypot(over(v, self.h * 0.5))
        } else {
            // Over the deck: a box from the last gate down to the pad.
            let top = self.last_gate()[1] + self.h * 0.5 + 8.0;
            let dx = ((l[0] - c[0]).abs() - 30.0).max(0.0);
            let dy = (l[1] - top).max(c[1] - 4.0 - l[1]).max(0.0);
            let dz = (c[2] - 28.0 - l[2]).max(0.0);
            dx.hypot(dy).hypot(dz)
        };
        Spot {
            s,
            x,
            v,
            out,
            beyond,
            guarded,
        }
    }
    /// The turrets' places on the berth, place-local.
    fn turret_posts(&self) -> [V3; 2] {
        let c = self.center;
        [
            [c[0] - 23.6, c[1] + 19.2, c[2] + 22.0],
            [c[0] + 23.6, c[1] + 19.2, c[2] + 22.0],
        ]
    }
    /// The shuttles' closed lane round the corridor: control points. Toward
    /// the berth on the right, level with it; back on the left below it (the
    /// straight way from the quantum beacon joins the corridor on the left,
    /// over them); they cross over the entrance and under the deck.
    fn lane_points(&self) -> Vec<V3> {
        let axis = |z: f64| self.from[1] + self.slope * z;
        let z1 = self.z0 + self.step * f64::from(self.n.saturating_sub(1));
        let (x, c) = (self.from[0], self.center);
        let (r, l) = (self.w * 0.5 + 32.0, self.w * 0.5 + 24.0);
        let right = |z: f64| [x + r, axis(z) + 4.0, z];
        let left = |z: f64| [x - l, axis(z) - 46.0, z];
        vec![
            right(z1 + 60.0),
            right(z1 * 0.72),
            right(z1 * 0.42),
            right(280.0),
            [c[0] + r + 6.0, c[1] + 44.0, c[2] + 176.0],
            [c[0] + 48.0, c[1] - 56.0, c[2] + 128.0],
            [c[0] - 44.0, c[1] - 58.0, c[2] + 128.0],
            [c[0] - l - 12.0, c[1] - 6.0, c[2] + 196.0],
            left(300.0),
            left(z1 * 0.42),
            left(z1 * 0.72),
            left(z1 + 60.0),
            [x - 40.0, axis(z1 + 300.0) + 120.0, z1 + 300.0],
            [x + 40.0, axis(z1 + 300.0) + 120.0, z1 + 300.0],
        ]
    }
}

/// The berths with a corridor in the place data.
fn berths(places: &Places) -> Vec<Berth> {
    let f = |v: &Value, k: &str| v[k].as_f64().unwrap_or(0.0);
    let mut out = Vec::new();
    for (id, p) in &places.list {
        let decor = places.raw[id.as_str()]["decor"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        for d in decor.iter().filter(|d| d["kind"] == "dock") {
            let pad_id = d["pad"].as_str().unwrap_or_default();
            let c = &d["corridor"];
            let (Some(pad), true) = (p.pads.iter().find(|x| x.id == pad_id), c.is_object()) else {
                continue;
            };
            out.push(Berth {
                place: id.clone(),
                pad: pad.id.clone(),
                number: d["number"].as_str().unwrap_or("").into(),
                center: pad.center,
                from: super::region::local3(&c["from"]).unwrap_or_default(),
                slope: f(c, "slope"),
                z0: f(c, "z0"),
                step: f(c, "step"),
                n: c["n"].as_u64().unwrap_or(0) as u32,
                w: f(c, "w"),
                h: f(c, "h"),
            });
        }
    }
    out
}

/// The shuttles' lane: a closed line of points with the way along it.
#[derive(Clone, Debug, Default, Serialize)]
pub struct Lane {
    pub points: Vec<V3>,
    /// The distance along the lane at each point, metres; one more at the end.
    pub way: Vec<f64>,
}

impl Lane {
    /// A smooth closed line (Catmull–Rom) through the control points.
    fn through(ctl: &[V3]) -> Lane {
        let n = ctl.len();
        let mut points = Vec::new();
        for i in 0..n {
            let p = |k: usize| ctl[(i + n + k - 1) % n];
            let (a, b, c, d) = (p(0), p(1), p(2), p(3));
            let parts = (dist(b, c) / 14.0).ceil().max(2.0) as usize;
            for j in 0..parts {
                let t = j as f64 / parts as f64;
                let (t2, t3) = (t * t, t * t * t);
                let mut q = [0.0; 3];
                for (m, x) in q.iter_mut().enumerate() {
                    *x = 0.5
                        * (2.0 * b[m]
                            + (c[m] - a[m]) * t
                            + (2.0 * a[m] - 5.0 * b[m] + 4.0 * c[m] - d[m]) * t2
                            + (3.0 * b[m] - a[m] - 3.0 * c[m] + d[m]) * t3);
                }
                points.push(q);
            }
        }
        let mut way = vec![0.0];
        for i in 0..points.len() {
            let next = points[(i + 1) % points.len()];
            way.push(way[i] + dist(points[i], next));
        }
        Lane { points, way }
    }
    pub fn length(&self) -> f64 {
        self.way.last().copied().unwrap_or(0.0)
    }
    /// The point and the direction `s` metres along the lane.
    pub fn at(&self, s: f64) -> (V3, V3) {
        let s = s.rem_euclid(self.length().max(1.0));
        let i = self.way.partition_point(|w| *w <= s).saturating_sub(1);
        let i = i.min(self.points.len() - 1);
        let (a, b) = (self.points[i], self.points[(i + 1) % self.points.len()]);
        let d = sub(b, a);
        let k = (s - self.way[i]) / len(d).max(1e-9);
        (mad(a, d, k), norm(d))
    }
}

/// A turret of the berth: a light on whoever breaks the rule.
#[derive(Clone, Debug, Serialize)]
pub struct Turret {
    /// Place-local.
    pub pos: V3,
    pub dir: V3,
    /// Its light is on the ship.
    pub lit: bool,
}

/// A turret's bolt, system frame.
#[derive(Clone, Debug, Serialize)]
pub struct TurretBolt {
    pub id: u64,
    pub from: V3,
    pub to: V3,
    pub t0: f64,
    pub t1: f64,
    pub warning: bool,
}

/// What the dispatcher said last: two lines and how serious it is
/// (`ok`, `warn`, `alarm`).
#[derive(Clone, Debug, Default, Serialize)]
pub struct Said {
    pub n: u64,
    pub t: f64,
    pub a: String,
    pub b: String,
    pub tone: String,
}

#[derive(Clone, Debug)]
pub struct Atc {
    pub berths: Vec<Berth>,
    pub lane: Lane,
    pub phase: Phase,
    pub since: f64,
    /// The pilot asked from afar: the permission holds farther out.
    asked: bool,
    /// The ship left the berth: the pad is given again only to one who turns
    /// back to it.
    left: bool,
    /// The countdown's end while warned.
    pub deadline: f64,
    /// The farthest exit of this violation, metres.
    pub worst: f64,
    back: f64,
    /// The ship was in the corridor when the warning came.
    entered: bool,
    /// When the rule was broken, world time.
    pub violations: Vec<f64>,
    pub ban_until: f64,
    /// Fines written and not paid yet, credits.
    pub debt: i64,
    pub last_fine: i64,
    /// Seconds at the pad without permission.
    pub intrusion: f64,
    pub turrets: Vec<Turret>,
    pub bolts: Vec<TurretBolt>,
    next_bolt: u64,
    next_shot: f64,
    pub said: Said,
    /// The nearest shuttle, metres.
    pub near: f64,
    crash_t: f64,
    /// The ship's guns fired at the station last then.
    fired_t: f64,
}

impl Atc {
    pub fn new(places: &Places) -> Atc {
        let berths = berths(places);
        let b = berths.first();
        Atc {
            lane: b
                .map(|b| Lane::through(&b.lane_points()))
                .unwrap_or_default(),
            turrets: b
                .map(|b| {
                    b.turret_posts()
                        .into_iter()
                        .map(|pos| Turret {
                            pos,
                            dir: [0.0, 0.2, 1.0],
                            lit: false,
                        })
                        .collect()
                })
                .unwrap_or_default(),
            berths,
            phase: Phase::Free,
            since: 0.0,
            asked: false,
            left: false,
            deadline: 0.0,
            worst: 0.0,
            back: 0.0,
            entered: false,
            violations: Vec::new(),
            ban_until: -1.0,
            debt: 0,
            last_fine: 0,
            intrusion: 0.0,
            bolts: Vec::new(),
            next_bolt: 0,
            next_shot: 0.0,
            said: Said::default(),
            near: f64::INFINITY,
            crash_t: -1e9,
            fired_t: -1e9,
        }
    }
    /// The ship was put somewhere else: the approach starts over.
    pub fn placed(&mut self) {
        self.phase = Phase::Free;
        self.asked = false;
        self.left = false;
        self.back = 0.0;
        self.entered = false;
        self.intrusion = 0.0;
        self.fired_t = -1e9;
        self.bolts.clear();
    }
    /// A debugger's jump: the violations are forgotten too.
    pub fn forget(&mut self) {
        self.placed();
        self.violations.clear();
        self.ban_until = -1.0;
        self.debt = 0;
        self.last_fine = 0;
    }
    /// The place-local pose of shuttle `i` at world time `t`.
    pub fn shuttle(&self, i: usize, t: f64) -> (V3, V3) {
        let gap = self.lane.length() / SHUTTLES as f64;
        self.lane.at(i as f64 * gap + t * SHUTTLE_SPEED)
    }
}

/// Minutes and seconds.
fn clock(s: f64) -> String {
    let s = s.max(0.0).ceil() as i64;
    format!("{}:{:02}", s / 60, s % 60)
}

impl World {
    fn atc_say(&mut self, a: &str, b: &str, tone: &str) {
        let s = &mut self.atc.said;
        s.n += 1;
        s.t = self.t;
        s.a = a.into();
        s.b = b.into();
        s.tone = tone.into();
    }

    fn atc_phase(&mut self, phase: Phase) {
        if self.atc.phase == phase {
            return;
        }
        self.atc.phase = phase;
        self.atc.since = self.t;
        let berth = self.atc.berths[0].number.clone();
        let out = self.atc.worst.round();
        self.fact("atc", json!({"berth": berth, "phase": phase, "out_m": out}));
    }

    /// How many violations still count.
    pub fn atc_recent(&self) -> usize {
        let from = self.t - MEMORY_S;
        self.atc.violations.iter().filter(|t| **t > from).count()
    }

    /// Write a fine: what the player has is paid now, the rest is a debt.
    fn atc_fine(&mut self, amount: i64, why: &str) {
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        let now = amount.min(have.max(0));
        if now > 0 {
            let _ = self.pay("player", ORG, now, why);
        }
        self.atc.debt += amount - now;
        self.atc.last_fine = amount;
        let debt = self.atc.debt;
        self.fact(
            "fine",
            json!({"org": ORG, "credits": amount, "paid": now, "debt": debt, "why": why}),
        );
    }

    /// The rule is broken: the permission goes, the fine is written, and the
    /// third time in 20 minutes the landing closes.
    fn atc_violation(&mut self, base: i64, why: &str) {
        let now = self.t;
        self.atc.violations.push(now);
        let k = self.atc_recent() as i64;
        let fine = base * k;
        self.atc_fine(fine, why);
        self.atc.asked = false;
        self.atc.entered = false;
        self.atc.intrusion = 0.0;
        self.atc_phase(Phase::Withdrawn);
        if self.atc_recent() >= BAN_AT {
            self.atc.ban_until = now + BAN_S;
            self.law_rep(ORG, -40, "посадка закрыта за нарушения");
            self.atc_say(
                &format!("Посадка закрыта на {} · штраф {fine} кр", clock(BAN_S)),
                "третье нарушение · отойдите от причала",
                "alarm",
            );
        } else {
            self.law_rep(ORG, -10, why);
            self.atc_say(
                &format!("Разрешение отозвано · штраф {fine} кр"),
                "отойдите от причала · T — запросить снова",
                "alarm",
            );
        }
    }

    /// One frame of the dispatcher (after the ship moved).
    pub(crate) fn atc_tick(&mut self, dt: f64) {
        // A debt is taken from the next income.
        if self.atc.debt > 0 {
            let have = self.econ.accounts.get("player").copied().unwrap_or(0);
            let part = self.atc.debt.min(have);
            if part > 0
                && self
                    .pay("player", ORG, part, "долг по штрафу порта")
                    .is_ok()
            {
                self.atc.debt -= part;
            }
        }
        let Some(b) = self.atc.berths.first().cloned() else {
            return;
        };
        let Some(frame) = self.places.get(&b.place).map(|p| p.frame.clone()) else {
            return;
        };
        let now = self.t;
        let mode = self.ship.mode;
        let l = frame.to_local(self.ship.pos);
        let d = dist(l, b.center);
        let spot = b.spot(l);
        let here = mode == Mode::Landed
            && matches!(&self.ship.landed, LandedOn::Pad { place, pad, .. }
                if *place == b.place && *pad == b.pad);
        let travelling = matches!(mode, Mode::QtTravel | Mode::QtExit);
        let r_off = if self.atc.asked {
            R_ASK + 1_000.0
        } else {
            R_OFF
        };

        let inside = spot.out == 0.0 && !spot.beyond;
        self.atc.back = if inside { self.atc.back + dt } else { 0.0 };
        if here {
            match self.atc.phase {
                Phase::Landed => {}
                Phase::Withdrawn => {
                    self.atc_violation(FINE_LANDING, "посадка без разрешения");
                    self.atc_say(
                        &format!("Посадка без разрешения · штраф {} кр", self.atc.last_fine),
                        "вылет разрешён, повторная посадка — по запросу",
                        "alarm",
                    );
                    self.atc_phase(Phase::Landed);
                }
                Phase::Free => self.atc_phase(Phase::Landed),
                _ => {
                    self.atc_say("Посадка завершена", "вестибюль — по переходу", "ok");
                    self.atc_phase(Phase::Landed);
                }
            }
        } else if self.atc.phase == Phase::Landed {
            self.atc_say("Вылет разрешён: Д1 свободна", "счастливого пути", "ok");
            self.atc.left = true;
            self.atc_phase(Phase::Departing);
        } else if travelling || d > r_off || mode == Mode::Landed {
            if self.atc.phase != Phase::Free {
                self.atc.placed();
                self.atc_phase(Phase::Free);
            }
        } else {
            match self.atc.phase {
                Phase::Departing if d > 1_200.0 => self.atc_phase(Phase::Free),
                Phase::Free if d < R_ON => {
                    let toward = dot(frame.dir_to_local(self.ship.vel), norm(sub(b.center, l)));
                    if self.atc.left && toward < 5.0 {
                        // Still on the way out.
                    } else if now < self.atc.ban_until {
                        let left = clock(self.atc.ban_until - now);
                        self.atc_say(
                            &format!("Диспетчер Д1: посадка закрыта ещё {left}"),
                            "держитесь дальше 250 м от причала",
                            "warn",
                        );
                        self.atc_phase(Phase::Withdrawn);
                    } else {
                        self.atc_clear();
                    }
                }
                Phase::Cleared => {
                    if self.atc.back > JOIN_S {
                        self.atc.entered = true;
                        self.atc_phase(Phase::Corridor);
                    } else if spot.guarded && !inside {
                        self.atc_warn(spot.out, false);
                    }
                }
                Phase::Corridor => {
                    if spot.beyond {
                        self.atc.entered = false;
                        self.atc_phase(Phase::Cleared);
                    } else if spot.out > 1.0 {
                        self.atc_warn(spot.out, true);
                    }
                }
                Phase::Warned => {
                    self.atc.worst = self.atc.worst.max(spot.out);
                    // One who never joined the corridor may also turn away.
                    let away = spot.beyond || (!self.atc.entered && !spot.guarded);
                    if self.atc.back > 0.4 {
                        self.atc.entered = true;
                        self.atc_say("Принято: вы в коридоре", "продолжайте заход", "ok");
                        self.atc_phase(Phase::Corridor);
                    } else if away {
                        self.atc.entered = false;
                        self.atc_phase(Phase::Cleared);
                    } else if !inside && (now >= self.atc.deadline || self.atc.worst > FAR_OUT) {
                        let base = FINE_BASE + FINE_PER_M * self.atc.worst.min(FAR_OUT);
                        self.atc_violation(
                            base.round() as i64,
                            &format!("выход из коридора {}", b.number),
                        );
                    }
                }
                _ => {}
            }
        }
        self.atc_guard(&b, &frame, d, dt);
        self.atc.near = (0..SHUTTLES)
            .map(|i| dist(self.atc.shuttle(i, now).0, l))
            .fold(f64::INFINITY, f64::min);
    }

    fn atc_clear(&mut self) {
        self.atc.entered = false;
        self.atc.left = false;
        self.atc_say(
            "Диспетчер Д1: посадка разрешена, площадка Д1",
            "заход по зелёным огням, внутри ворот",
            "ok",
        );
        self.atc_phase(Phase::Cleared);
    }

    fn atc_warn(&mut self, out: f64, entered: bool) {
        self.atc.worst = out;
        self.atc.back = 0.0;
        self.atc.entered = entered;
        self.atc.deadline = self.t + RETURN_S;
        let a = if entered {
            "Вы вышли из посадочного коридора"
        } else {
            "Заход мимо посадочного коридора"
        };
        self.atc_say(
            a,
            &format!("вернитесь между огнями: {RETURN_S:.0} с, дальше штраф"),
            "warn",
        );
        self.atc_phase(Phase::Warned);
    }

    /// The turrets: their lights on a violator, and their fire at one that
    /// stays at the pad.
    fn atc_guard(&mut self, b: &Berth, frame: &Frame, d: f64, dt: f64) {
        let now = self.t;
        let anger = now - self.atc.fired_t < ANGER_S && d < TRACK_R;
        let bad = anger || matches!(self.atc.phase, Phase::Warned | Phase::Withdrawn);
        let l = frame.to_local(self.ship.pos);
        for t in &mut self.atc.turrets {
            let want = if bad && d < TRACK_R {
                norm(sub(l, t.pos))
            } else {
                norm([0.0, 0.2, 1.0])
            };
            t.dir = turn(t.dir, want, TURRET_RATE * dt);
            t.lit = bad && d < TRACK_R;
        }
        let inside = self.atc.phase == Phase::Withdrawn && d < INTRUDE_R;
        let before = self.atc.intrusion;
        self.atc.intrusion = if inside {
            before + dt
        } else {
            (before - 2.0 * dt).max(0.0)
        };
        let s = self.atc.intrusion;
        if before < WARN_FIRE_S && s >= WARN_FIRE_S {
            self.atc_say(
                "Закрытая зона причала: предупредительный огонь",
                "уходите от Д1 дальше 250 м",
                "alarm",
            );
        }
        if ((inside && s >= WARN_FIRE_S) || anger) && now >= self.atc.next_shot {
            self.atc.next_shot = now + TURRET_EVERY;
            self.atc_fire(b, frame, s < FIRE_S && !anger);
        }
        // The bolts that arrived.
        let mut landed = Vec::new();
        self.atc.bolts.retain(|x| {
            if now >= x.t1 && !x.warning {
                landed.push((x.from, x.to));
            }
            now < x.t1
        });
        for (from, to) in landed {
            if dist(self.ship.pos, to) <= super::pirate::HIT_R {
                self.ship_struck(from, super::pirate::HIT_WEAR, "огонь турелей станции");
            }
        }
    }

    fn atc_fire(&mut self, b: &Berth, frame: &Frame, warning: bool) {
        self.atc.next_bolt += 1;
        let id = self.atc.next_bolt;
        let k = (id % self.atc.turrets.len().max(1) as u64) as usize;
        let from = frame.to_system(self.atc.turrets[k].pos);
        let mut aim = self.ship.pos;
        for _ in 0..3 {
            aim = mad(self.ship.pos, self.ship.vel, dist(from, aim) / TURRET_BOLT);
        }
        if warning {
            // Past the nose, 30 m off.
            let side = norm(cross(sub(aim, from), frame.y));
            let h = hash3(self.seed ^ 0xA7C, id as i64, 3, 1);
            let s = if unit(h, 0) < 0.5 { -1.0 } else { 1.0 };
            aim = add(
                aim,
                add(scale(side, 30.0 * s), scale(self.ship.forward(), 12.0)),
            );
            aim = mad(from, sub(aim, from), 3.0);
        }
        let t1 = self.t + dist(from, aim) / TURRET_BOLT;
        self.fact(
            "turret_shot",
            json!({"berth": b.number, "warning": warning}),
        );
        self.atc.bolts.push(TurretBolt {
            id,
            from,
            to: aim,
            t0: self.t,
            t1,
            warning,
        });
    }

    /// The ship's guns fired at `p`: by the station it is a violation, and the
    /// turrets answer.
    pub(crate) fn atc_fired(&mut self, p: V3) {
        let now = self.t;
        let by = self
            .atc
            .berths
            .first()
            .and_then(|b| self.places.get(&b.place))
            .is_some_and(|pl| dist(pl.frame.origin, p) <= FIRE_R);
        if !by {
            return;
        }
        if now - self.atc.fired_t > ANGER_S {
            self.atc_violation(FINE_FIRE, "огонь из орудий у станции");
        }
        self.atc.fired_t = now;
    }

    /// The shuttles that a shot along `max` metres from `o` may meet: (their
    /// number, their centre in the system frame).
    pub(crate) fn shuttles_near(&self, o: V3, max: f64) -> Vec<(usize, V3)> {
        let Some(frame) = self
            .atc
            .berths
            .first()
            .and_then(|b| self.places.get(&b.place))
            .map(|p| &p.frame)
        else {
            return Vec::new();
        };
        if dist(o, frame.origin) > 3_000.0 + max {
            return Vec::new();
        }
        (0..SHUTTLES)
            .map(|i| (i, frame.to_system(self.atc.shuttle(i, self.t).0)))
            .filter(|(_, p)| dist(*p, o) <= max + 10.0)
            .collect()
    }

    /// The hull against the shuttles: a hit throws the ship off and wears it
    /// by the closing speed; the station writes a fine for its shuttle.
    pub(crate) fn collide_shuttles(&mut self) {
        let Some(b) = self.atc.berths.first() else {
            return;
        };
        let Some(frame) = self.places.get(&b.place).map(|p| p.frame.clone()) else {
            return;
        };
        if dist(self.ship.pos, frame.origin) > 3_000.0 {
            return;
        }
        let ea = [
            HULL_HALF[0],
            (HULL_HALF[1] - HULL_SOLID_BOTTOM) * 0.5,
            HULL_HALF[2],
        ];
        let mid = self
            .ship
            .to_system([0.0, (HULL_HALF[1] + HULL_SOLID_BOTTOM) * 0.5, 0.0]);
        let at = frame.to_local(mid);
        for i in 0..SHUTTLES {
            let (p, dir) = self.atc.shuttle(i, self.t);
            if dist(p, at) > 20.0 {
                continue;
            }
            // The shuttle's own axes: along its way, across, up.
            let side = norm(cross(dir, [0.0, 1.0, 0.0]));
            let up = cross(side, dir);
            let own = |v: V3| [dot(v, side), dot(v, up), -dot(v, dir)];
            let axis = |v: V3| own(frame.dir_to_local(self.ship.q.rotate(v)));
            let ua = [
                axis([1.0, 0.0, 0.0]),
                axis([0.0, 1.0, 0.0]),
                axis([0.0, 0.0, 1.0]),
            ];
            let Some((n, depth)) = obb_aabb(own(sub(at, p)), ua, ea, [0.0; 3], SHUTTLE_HALF) else {
                continue;
            };
            let n = add(add(scale(side, n[0]), scale(up, n[1])), scale(dir, -n[2]));
            let (n, v) = (
                frame.dir_to_system(n),
                frame.dir_to_system(scale(dir, SHUTTLE_SPEED)),
            );
            // The blow is by the closing speed.
            self.ship.vel = sub(self.ship.vel, v);
            let hard = -dot(self.ship.vel, n);
            self.bounce(n, depth, false);
            self.ship.vel = add(self.ship.vel, v);
            if hard > 2.0 && self.t - self.atc.crash_t > 3.0 {
                self.atc.crash_t = self.t;
                self.fact(
                    "shuttle_hit",
                    json!({"shuttle": i, "speed": hard.round(), "at": self.ship.pos}),
                );
                self.atc_fine(FINE_CRASH, "столкновение с челноком станции");
                self.atc_say(
                    &format!("Столкновение с челноком · штраф {FINE_CRASH} кр"),
                    "вернитесь в посадочный коридор",
                    "alarm",
                );
            }
        }
    }

    /// `atc_request`, `atc_cancel`, `atc_info`; `None` for other kinds.
    pub(crate) fn atc_act(&mut self, kind: &str) -> Option<Res<Value>> {
        if !kind.starts_with("atc_") {
            return None;
        }
        let Some(b) = self.atc.berths.first().cloned() else {
            return Some(Err("диспетчера нет".into()));
        };
        let Some(frame) = self.places.get(&b.place).map(|p| p.frame.clone()) else {
            return Some(Err("диспетчера нет".into()));
        };
        let d = dist(frame.to_local(self.ship.pos), b.center);
        Some(match kind {
            "atc_info" => Ok(json!({
                "berth": b, "lane": self.atc.lane, "shuttles": SHUTTLES, "speed": SHUTTLE_SPEED,
                "half": SHUTTLE_HALF, "return_s": RETURN_S, "ban_s": BAN_S,
            })),
            "atc_request" => {
                let left = self.atc.ban_until - self.t;
                if !self.ship.power_on {
                    Err("питание выключено".into())
                } else if self.ship.mode == Mode::Landed {
                    Err("судно стоит на площадке".into())
                } else if d > R_ASK {
                    Err("диспетчер не слышит: дальше 15 км".into())
                } else if left > 0.0 {
                    Err(format!("посадка закрыта ещё {}", clock(left)))
                } else if self.atc.phase == Phase::Withdrawn && d < INTRUDE_R {
                    Err("сначала отойдите от причала на 250 м".into())
                } else if matches!(
                    self.atc.phase,
                    Phase::Cleared | Phase::Corridor | Phase::Warned
                ) {
                    Err("посадка уже разрешена".into())
                } else {
                    self.atc.asked = true;
                    self.atc_clear();
                    Ok(json!({"pad": b.pad, "number": b.number}))
                }
            }
            "atc_cancel" => {
                if matches!(self.atc.phase, Phase::Cleared | Phase::Corridor) {
                    self.atc.asked = false;
                    self.atc.left = true;
                    self.atc_say("Заход отменён: Д1 свободна", "T — запросить снова", "ok");
                    self.atc_phase(Phase::Departing);
                    Ok(json!({}))
                } else {
                    Err("захода нет".into())
                }
            }
            _ => Err(format!("нет действия {kind}")),
        })
    }

    /// The dispatcher for the devices (`state().atc`).
    pub fn atc_json(&self) -> Value {
        let a = &self.atc;
        let Some(b) = a.berths.first() else {
            return Value::Null;
        };
        let Some(p) = self.places.get(&b.place) else {
            return Value::Null;
        };
        let l = p.frame.to_local(self.ship.pos);
        let s = b.spot(l);
        json!({
            "place": b.place, "pad": b.pad, "number": b.number, "phase": a.phase, "since": a.since,
            "distance_m": dist(l, b.center), "asked": a.asked,
            "s": s.s, "x": s.x, "v": s.v, "out": s.out, "beyond": s.beyond, "length": b.length(),
            "deadline": a.deadline, "worst": a.worst, "violations": self.atc_recent(),
            "ban_until": a.ban_until, "debt": a.debt, "last_fine": a.last_fine,
            "intrusion": a.intrusion, "turrets": a.turrets, "bolts": a.bolts, "said": a.said,
            "near": if a.near.is_finite() { a.near } else { 1e9 },
        })
    }
}

/// `from` turned toward `to` by at most `a` radians.
fn turn(from: V3, to: V3, a: f64) -> V3 {
    let c = dot(from, to).clamp(-1.0, 1.0);
    let ang = c.acos();
    if ang <= a || ang < 1e-6 {
        return to;
    }
    let side = sub(to, scale(from, c));
    if len(side) < 1e-6 {
        return norm(add(from, [a, 0.0, 0.0]));
    }
    norm(add(scale(from, a.cos()), scale(norm(side), a.sin())))
}
