//! Quantum travel: spool, calibration, the jump, and interdiction.
//!
//! As Star Citizen's quantum drive (decided 2026-12-17): pick a destination,
//! spool the drive, hold the nose on the target to calibrate, then the ship
//! runs the straight line at a speed no pilot steers, and drops out at the
//! end with no quantum velocity. An interdiction field on the line pulls the
//! ship out early: the quantum contribution winds down over 16 km of arc.
//!
//! Phase times of each jump go to a log, in world and in real seconds:
//! А — engage, Б — travel starts, В — braking ends, Г — the first moment
//! input is accepted again (the same moment as В unless something blocks it).
use super::World;
use super::beacons::{MIN_JUMP, path_blocked, start_blocked};
use super::flight::{Input, Mode, SUBSTEP};
use super::math::{Quat, V3, cross, dist, dot, len, mad, norm, scale, smoothstep, sub};
use super::terrain::bodies;
use serde::Serialize;

/// Spool time, seconds; a power block below 60 adds [`WEAK_SPOOL_EXTRA`].
pub const SPOOL_S: f64 = 7.0;
pub const WEAK_SPOOL_EXTRA: f64 = 3.0;
/// A worn quantum drive (under [`super::flight::WORN`]) adds this, seconds;
/// under [`DEAD_DRIVE`] it does not start at all.
pub const WORN_DRIVE_EXTRA: f64 = 4.0;
pub const DEAD_DRIVE: i64 = 10;
/// The nose must stay on the target this long in all, seconds…
pub const CALIBRATE_S: f64 = 5.0;
/// …within this angle, degrees.
pub const ALIGN_DEG: f64 = 3.0;
/// Quantum acceleration and braking, m/s².
pub const QT_ACCEL: f64 = 7_900_000.0;
/// The top quantum speed, m/s (0.2 c).
pub const QT_VMAX: f64 = 60_000_000.0;
/// Fuel: grams per kilometre of jump.
pub const FUEL_G_PER_KM: i64 = 1;
/// An interdiction field's radius, metres.
pub const FIELD_RADIUS: f64 = 20_000.0;
/// The arc over which an interdicted jump winds down, metres.
pub const WIND_DOWN: f64 = 16_000.0;
/// The exit turn toward the destination takes the end of the braking: the
/// braking time, but no less than this and no more than twice this, seconds
/// (a jump shorter than that turns over all of its travel).
pub const EXIT_TURN_S: f64 = 2.0;
/// A field catches a ship only this fast or faster, m/s (1 000 km/s).
pub const CATCH_SPEED: f64 = 1_000_000.0;

/// The speed profile of a straight jump: constant acceleration to the top
/// speed (or to half way), cruise, constant braking to zero.
#[derive(Clone, Copy, Debug)]
pub struct Profile {
    pub d: f64,
    t_acc: f64,
    s_acc: f64,
    v_peak: f64,
    t_cruise: f64,
}

impl Profile {
    pub fn new(d: f64) -> Profile {
        let s_full = QT_VMAX * QT_VMAX / (2.0 * QT_ACCEL);
        if d >= 2.0 * s_full {
            let t_acc = QT_VMAX / QT_ACCEL;
            Profile {
                d,
                t_acc,
                s_acc: s_full,
                v_peak: QT_VMAX,
                t_cruise: (d - 2.0 * s_full) / QT_VMAX,
            }
        } else {
            let t_acc = (d / QT_ACCEL).sqrt();
            Profile {
                d,
                t_acc,
                s_acc: d * 0.5,
                v_peak: QT_ACCEL * t_acc,
                t_cruise: 0.0,
            }
        }
    }
    /// The braking time at the end, seconds.
    pub fn braking(&self) -> f64 {
        self.t_acc
    }
    /// Travel time, seconds.
    pub fn total(&self) -> f64 {
        2.0 * self.t_acc + self.t_cruise
    }
    /// Distance done at time `t`.
    pub fn s(&self, t: f64) -> f64 {
        let t = t.clamp(0.0, self.total());
        if t <= self.t_acc {
            0.5 * QT_ACCEL * t * t
        } else if t <= self.t_acc + self.t_cruise {
            self.s_acc + self.v_peak * (t - self.t_acc)
        } else {
            let r = self.total() - t;
            self.d - 0.5 * QT_ACCEL * r * r
        }
    }
    /// Speed at time `t`.
    pub fn v(&self, t: f64) -> f64 {
        let t = t.clamp(0.0, self.total());
        if t <= self.t_acc {
            QT_ACCEL * t
        } else if t <= self.t_acc + self.t_cruise {
            self.v_peak
        } else {
            QT_ACCEL * (self.total() - t)
        }
    }
    /// The time at which distance `s` is done.
    pub fn t_of_s(&self, s: f64) -> f64 {
        let s = s.clamp(0.0, self.d);
        if s <= self.s_acc {
            (2.0 * s / QT_ACCEL).sqrt()
        } else if s <= self.d - self.s_acc {
            self.t_acc + (s - self.s_acc) / self.v_peak
        } else {
            self.total() - (2.0 * (self.d - s) / QT_ACCEL).sqrt()
        }
    }
}

/// One line of the quantum log.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PhaseLog {
    pub trip: u64,
    /// "А", "Б", "В", "Г", or "отмена" with the reason in `note`.
    pub phase: String,
    pub t_world: f64,
    /// The caller's real clock (the sum of `dt`) at the end of the frame.
    pub t_real: f64,
    pub dest: String,
    pub note: String,
}

/// An interdiction field.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Interdictor {
    pub id: u32,
    pub center: V3,
    pub radius: f64,
    pub active: bool,
}

/// A jump cut short by a field.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Interruption {
    pub trip: u64,
    pub field: u32,
    pub entry: V3,
    pub exit: V3,
    /// Distance done along the line at entry and at the stop, metres.
    pub s_entry: f64,
    pub s_exit: f64,
    /// Quantum speed at entry, m/s.
    pub v_entry: f64,
    pub reason: String,
}

#[derive(Clone, Debug)]
struct Wind {
    field: u32,
    s_e: f64,
    v_e: f64,
    tau: f64,
    big_t: f64,
}

#[derive(Clone, Debug)]
struct Travel {
    from: V3,
    dir: V3,
    to: V3,
    prof: Profile,
    t: f64,
    s: f64,
    wind: Option<Wind>,
    /// The exit turn toward the destination: the ship's pose at the start,
    /// the system axis and angle of the turn, and the travel time it starts.
    q0: Quat,
    turn_axis: V3,
    turn_angle: f64,
    turn_from: f64,
}

impl Travel {
    /// The ship's pose at travel time `t`: the start pose, turned smoothly
    /// toward the destination over the end of the braking.
    fn pose(&self, t: f64) -> Quat {
        let k = if self.turn_from < self.prof.total() {
            smoothstep(self.turn_from, self.prof.total(), t)
        } else {
            1.0
        };
        Quat::axis_angle(self.turn_axis, self.turn_angle * k)
            .compose(self.q0)
            .normalized()
    }
}

/// The selected destination.
#[derive(Clone, Debug, Serialize)]
pub struct Selected {
    pub id: String,
    pub name: String,
    pub to: V3,
    /// What the ship faces when the drive lets it go: the place's origin or
    /// the beacon's body centre (as Star Citizen's drive exits facing the
    /// destination).
    pub face: V3,
}

/// The quantum drive's state.
#[derive(Clone, Debug, Default)]
pub struct Quantum {
    pub selected: Option<Selected>,
    pub spool_t: f64,
    pub spool_total: f64,
    pub calib: f64,
    travel: Option<Travel>,
    pub log: Vec<PhaseLog>,
    pub fields: Vec<Interdictor>,
    pub interruptions: Vec<Interruption>,
    pub trip: u64,
}

impl Quantum {
    /// How far the current jump has gone, 0..1 (0 when not travelling).
    pub fn progress(&self) -> f64 {
        self.travel
            .as_ref()
            .map_or(0.0, |t| t.s / t.prof.d.max(1.0))
    }
    /// The current quantum speed, m/s.
    pub fn speed(&self) -> f64 {
        self.travel.as_ref().map_or(0.0, |t| match &t.wind {
            Some(w) => w.v_e * (1.0 - w.tau / w.big_t).max(0.0),
            None => t.prof.v(t.t),
        })
    }
}

fn reply(ok: bool, reason: &str) -> serde_json::Value {
    if ok {
        serde_json::json!({"ok": true})
    } else {
        serde_json::json!({"ok": false, "reason": reason})
    }
}

impl World {
    fn qt_log(&mut self, phase: &str, t_world: f64, note: &str) {
        let dest = self
            .qt
            .selected
            .as_ref()
            .map(|s| s.id.clone())
            .unwrap_or_default();
        let entry = PhaseLog {
            trip: self.qt.trip,
            phase: phase.to_string(),
            t_world,
            t_real: self.frame_real,
            dest,
            note: note.to_string(),
        };
        self.fact("quantum", serde_json::to_value(&entry).unwrap_or_default());
        self.qt.log.push(entry);
    }

    /// Why the ship cannot jump to `to` now, or `None`.
    fn qt_refusal(&self, to: V3) -> Option<String> {
        let from = self.ship.pos;
        let d = dist(from, to);
        if self.ship.part_health("quantum") < DEAD_DRIVE {
            return Some("квантовый привод разбит: обслужите судно".into());
        }
        if d < MIN_JUMP {
            return Some("вы уже у цели".into());
        }
        if let Some(r) = start_blocked(&self.terrain, &self.places, from) {
            return Some(r);
        }
        if let Some(r) = self.emitter_block(from) {
            return Some(r);
        }
        if let Some(r) = path_blocked(&self.terrain, from, to) {
            return Some(r);
        }
        let need = fuel_for(d);
        if need > self.ship.fuel_g {
            return Some(format!(
                "мало квантового топлива: нужно {} кг, есть {} кг",
                need / 1000,
                self.ship.fuel_g / 1000
            ));
        }
        None
    }

    fn spool_time(&self) -> f64 {
        let weak = if self.ship.power_health() < 60 {
            WEAK_SPOOL_EXTRA
        } else {
            0.0
        };
        let worn = if self.ship.part_health("quantum") < super::flight::WORN {
            WORN_DRIVE_EXTRA
        } else {
            0.0
        };
        // A radiator of the big bench cools the drive sooner.
        (SPOOL_S + weak + worn) * self.forge_bonus("ship", "spool")
    }

    /// Choose a destination: `{ok, reason?, distance_m, eta_s, fuel_g}`.
    pub fn qt_select(&mut self, id: &str) -> serde_json::Value {
        let Some(d) = self.destinations.iter().find(|d| d.id == id).cloned() else {
            return reply(false, "нет такой цели");
        };
        if matches!(
            self.ship.mode,
            Mode::QtSpool | Mode::QtCalibrate | Mode::QtTravel
        ) {
            return reply(false, "квантовый привод занят");
        }
        let distance = dist(self.ship.pos, d.pos);
        let refusal = self.qt_refusal(d.pos);
        let eta = self.spool_time() + CALIBRATE_S + Profile::new(distance).total();
        let face = match (&d.place, d.body) {
            (Some(p), _) => self.places.get(p).map_or(d.pos, |p| p.frame.origin),
            (None, Some(b)) => bodies()[b].center,
            _ => d.pos,
        };
        self.qt.selected = Some(Selected {
            id: d.id.clone(),
            name: d.name.clone(),
            to: d.pos,
            face,
        });
        let mut v = serde_json::json!({
            "ok": refusal.is_none(), "dest": d.id, "name": d.name,
            "distance_m": distance, "eta_s": eta, "fuel_g": fuel_for(distance),
        });
        if let Some(r) = refusal {
            v["reason"] = serde_json::Value::String(r);
        }
        v
    }

    /// Start the spool to the selected destination.
    pub fn qt_engage(&mut self) -> serde_json::Value {
        let Some(sel) = self.qt.selected.clone() else {
            return reply(false, "цель не выбрана");
        };
        match self.ship.mode {
            Mode::Flight => {}
            Mode::Landed => return reply(false, "корабль на земле: сначала взлёт"),
            _ => return reply(false, "квантовый привод занят"),
        }
        if let Some(r) = self.qt_refusal(sel.to) {
            return reply(false, &r);
        }
        self.qt.trip += 1;
        self.qt.spool_t = 0.0;
        self.qt.spool_total = self.spool_time();
        self.qt.calib = 0.0;
        self.ship.mode = Mode::QtSpool;
        self.frame_real = self.real;
        let t = self.t;
        self.qt_log("А", t, "");
        serde_json::json!({"ok": true, "spool_s": self.qt.spool_total})
    }

    /// Stop a spool or a calibration: the ship flies on, nothing moved.
    pub fn qt_cancel(&mut self) -> serde_json::Value {
        match self.ship.mode {
            Mode::QtSpool | Mode::QtCalibrate => {
                self.ship.mode = Mode::Flight;
                self.frame_real = self.real;
                let t = self.t;
                self.qt_log("отмена", t, "пилот отменил");
                reply(true, "")
            }
            Mode::QtTravel => reply(false, "прыжок уже идёт"),
            _ => reply(false, "привод не запущен"),
        }
    }

    /// Drop a spool, a calibration or a jump at once (a debug teleport,
    /// ADR 0038): the caller places the ship next.
    pub(crate) fn qt_reset(&mut self) {
        self.qt.travel = None;
        self.qt.spool_t = 0.0;
        self.qt.spool_total = 0.0;
        self.qt.calib = 0.0;
    }

    /// Add an interdiction field; returns its id.
    pub fn add_interdictor(&mut self, center: V3, radius: f64) -> u32 {
        let id = self.qt.fields.iter().map(|f| f.id + 1).max().unwrap_or(1);
        let radius = if radius > 0.0 { radius } else { FIELD_RADIUS };
        self.qt.fields.push(Interdictor {
            id,
            center,
            radius,
            active: true,
        });
        self.fact(
            "interdictor",
            serde_json::json!({"id": id, "center": center, "radius": radius}),
        );
        id
    }

    /// Switch a field on or off; false if there is no such field.
    pub fn set_interdictor(&mut self, id: u32, active: bool) -> bool {
        match self.qt.fields.iter_mut().find(|f| f.id == id) {
            Some(f) => {
                f.active = active;
                true
            }
            None => false,
        }
    }

    /// The nose is on the target within [`ALIGN_DEG`].
    pub fn qt_aligned(&self) -> bool {
        let Some(sel) = &self.qt.selected else {
            return false;
        };
        let to = sub(sel.to, self.ship.pos);
        dot(norm(to), self.ship.forward()) >= ALIGN_DEG.to_radians().cos()
    }

    /// Advance flight and the quantum drive by `dt` seconds of world time
    /// (1 world second per real second); the caller's real clock grows by `dt`.
    pub fn step(&mut self, input: &[f64], dt: f64) {
        let input = self.gated(Input::from_slice(input));
        let dt = if dt.is_finite() {
            dt.clamp(0.0, 1.0)
        } else {
            0.0
        };
        self.frame_real = self.real + dt;
        let mut left = dt;
        let mut guard = 0;
        while left > 1e-12 && guard < 100_000 {
            guard += 1;
            match self.ship.mode {
                Mode::QtSpool => {
                    let run = left.min(self.qt.spool_total - self.qt.spool_t).max(0.0);
                    self.fly(&input, run);
                    self.qt.spool_t += run;
                    left -= run;
                    if self.qt.spool_t >= self.qt.spool_total - 1e-12 {
                        self.ship.mode = Mode::QtCalibrate;
                        self.qt.calib = 0.0;
                    }
                }
                Mode::QtCalibrate => {
                    let h = left.min(SUBSTEP);
                    let aligned = self.qt_aligned();
                    if aligned && self.qt.calib + h >= CALIBRATE_S - 1e-12 {
                        let run = (CALIBRATE_S - self.qt.calib).max(0.0);
                        self.fly(&input, run);
                        left -= run;
                        self.qt.calib = CALIBRATE_S;
                        self.start_travel();
                    } else {
                        self.fly(&input, h);
                        if aligned {
                            self.qt.calib += h;
                        }
                        left -= h;
                    }
                }
                Mode::QtTravel => {
                    let used = self.travel(left);
                    left -= used;
                }
                Mode::Flight | Mode::Landed | Mode::QtExit => {
                    if self.ship.mode == Mode::QtExit {
                        self.ship.mode = Mode::Flight;
                    }
                    self.fly(&input, left);
                    left = 0.0;
                }
            }
        }
        self.real += dt;
        self.tick_world();
        self.pirate_tick(dt);
        self.atc_tick(dt);
        self.fight_tick(dt);
        self.impact_tick();
        self.guard_tick(dt);
        self.systems_tick(dt);
        self.stern_tick(dt);
        self.region_tick(dt);
        self.hangar_tick(dt);
        self.freight_tick(dt);
        self.fleet_carry(dt);
        self.lanes_tick(dt);
    }

    fn start_travel(&mut self) {
        let Some(sel) = self.qt.selected.clone() else {
            self.ship.mode = Mode::Flight;
            return;
        };
        if let Some(r) = self.qt_refusal(sel.to) {
            self.ship.mode = Mode::Flight;
            let t = self.t;
            self.qt_log("отмена", t, &r);
            return;
        }
        let from = self.ship.pos;
        let d = dist(from, sel.to);
        let dir = norm(sub(sel.to, from));
        self.ship.q = Quat::look(dir, self.ship.up());
        self.ship.w = [0.0; 3];
        self.ship.acc = [0.0; 3];
        self.ship.vel = [0.0; 3];
        // The exit turn: the shortest turn from the travel direction to the
        // destination, about the ship's up when they are opposite.
        let prof = Profile::new(d);
        let to_face = sub(sel.face, sel.to);
        let (turn_axis, turn_angle) = if len(to_face) < 1.0 {
            ([0.0, 1.0, 0.0], 0.0)
        } else {
            let f1 = norm(to_face);
            let angle = dot(dir, f1).clamp(-1.0, 1.0).acos();
            let c = cross(dir, f1);
            if len(c) > 1e-6 {
                (norm(c), angle)
            } else if angle > 1.0 {
                (self.ship.up(), angle)
            } else {
                ([0.0, 1.0, 0.0], 0.0)
            }
        };
        let total = prof.total();
        let turn_from = (total - prof.braking().clamp(EXIT_TURN_S, 2.0 * EXIT_TURN_S)).max(0.0);
        self.qt.travel = Some(Travel {
            from,
            dir,
            to: sel.to,
            prof,
            t: 0.0,
            s: 0.0,
            wind: None,
            q0: self.ship.q,
            turn_axis,
            turn_angle,
            turn_from,
        });
        self.ship.mode = Mode::QtTravel;
        let t = self.t;
        self.qt_log("Б", t, "");
    }

    /// Run the jump for up to `left` seconds; returns the time used.
    fn travel(&mut self, left: f64) -> f64 {
        let Some(mut tr) = self.qt.travel.take() else {
            self.ship.mode = Mode::Flight;
            return 0.0;
        };
        let mut used = 0.0;
        let mut left = left;
        loop {
            if let Some(w) = &mut tr.wind {
                let tau1 = w.tau + left;
                if tau1 >= w.big_t {
                    let run = w.big_t - w.tau;
                    used += run;
                    self.t += run;
                    w.tau = w.big_t;
                    tr.s = w.s_e + WIND_DOWN;
                    let field = w.field;
                    let (s_e, v_e) = (w.s_e, w.v_e);
                    self.finish_travel(&tr, Some((field, s_e, v_e)));
                    return used;
                }
                w.tau = tau1;
                tr.s = w.s_e + w.v_e * w.tau * (1.0 - w.tau / (2.0 * w.big_t));
                used += left;
                self.t += left;
                self.ship.pos = mad(tr.from, tr.dir, tr.s);
                self.ship.vel = scale(tr.dir, w.v_e * (1.0 - w.tau / w.big_t));
                self.qt.travel = Some(tr);
                return used;
            }
            let t0 = tr.t;
            let t1 = (t0 + left).min(tr.prof.total());
            let s0 = tr.prof.s(t0);
            let s1 = tr.prof.s(t1);
            if let Some((field, s_e)) = self.first_entry(&tr, s0, s1) {
                let t_e = tr.prof.t_of_s(s_e).clamp(t0, t1);
                let v_e = tr.prof.v(t_e);
                let run = t_e - t0;
                used += run;
                left -= run;
                self.t += run;
                tr.t = t_e;
                tr.s = s_e;
                tr.wind = Some(Wind {
                    field,
                    s_e,
                    v_e,
                    tau: 0.0,
                    big_t: 2.0 * WIND_DOWN / v_e,
                });
                continue;
            }
            used += t1 - t0;
            self.t += t1 - t0;
            tr.t = t1;
            tr.s = s1;
            if t1 >= tr.prof.total() - 1e-12 {
                tr.s = tr.prof.d;
                self.finish_travel(&tr, None);
                return used;
            }
            self.ship.pos = mad(tr.from, tr.dir, tr.s);
            self.ship.vel = scale(tr.dir, tr.prof.v(t1));
            self.ship.q = tr.pose(t1);
            self.qt.travel = Some(tr);
            return used;
        }
    }

    /// The first active field whose sphere the line enters between `s0` and
    /// `s1` from outside, fast enough and with room to wind down; ties go to
    /// the lower id. One wind-down per trip: a travel already winding never
    /// gets here.
    fn first_entry(&self, tr: &Travel, s0: f64, s1: f64) -> Option<(u32, f64)> {
        let p0 = mad(tr.from, tr.dir, s0);
        let mut best: Option<(u32, f64)> = None;
        for f in self.qt.fields.iter().filter(|f| f.active) {
            if dist(p0, f.center) <= f.radius {
                continue;
            }
            let rel = sub(f.center, tr.from);
            let proj = dot(rel, tr.dir);
            let perp2 = dot(rel, rel) - proj * proj;
            let r2 = f.radius * f.radius;
            if perp2 >= r2 {
                continue;
            }
            let s_e = proj - (r2 - perp2).sqrt();
            if s_e <= s0 || s_e > s1 {
                continue;
            }
            let v_e = tr.prof.v(tr.prof.t_of_s(s_e));
            if v_e < CATCH_SPEED || tr.prof.d - s_e < WIND_DOWN {
                continue;
            }
            let better = match best {
                None => true,
                Some((id, s)) => s_e < s - 1e-6 || ((s_e - s).abs() <= 1e-6 && f.id < id),
            };
            if better {
                best = Some((f.id, s_e));
            }
        }
        best
    }

    fn finish_travel(&mut self, tr: &Travel, caught: Option<(u32, f64, f64)>) {
        let end = mad(tr.from, tr.dir, tr.s);
        self.ship.pos = if caught.is_none() { tr.to } else { end };
        if caught.is_none() {
            // The turn ends with the braking: the ship faces the destination.
            self.ship.q = tr.pose(tr.prof.total());
        }
        self.ship.vel = [0.0; 3];
        self.ship.w = [0.0; 3];
        self.ship.acc = [0.0; 3];
        self.ship.mode = Mode::Flight;
        let burnt = fuel_for(tr.s).min(self.ship.fuel_g);
        self.ship.fuel_g -= burnt;
        self.fact(
            "fuel_burnt",
            serde_json::json!({"grams": burnt, "km": tr.s / 1000.0, "left_g": self.ship.fuel_g}),
        );
        if let Some((field, s_e, v_e)) = caught {
            let i = Interruption {
                trip: self.qt.trip,
                field,
                entry: mad(tr.from, tr.dir, s_e),
                exit: end,
                s_entry: s_e,
                s_exit: tr.s,
                v_entry: v_e,
                reason: "поле перехвата".into(),
            };
            self.fact("interdicted", serde_json::to_value(&i).unwrap_or_default());
            self.qt.interruptions.push(i);
        }
        let t = self.t;
        let note = if caught.is_some() {
            "перехват"
        } else {
            ""
        };
        self.qt_log("В", t, note);
        self.qt_log("Г", t, note);
        self.qt.travel = None;
    }
}

/// Fuel for a jump of `metres`, grams: 1 g per kilometre, rounded.
pub fn fuel_for(metres: f64) -> i64 {
    ((metres / 1000.0).round() as i64).max(0) * FUEL_G_PER_KM
}
