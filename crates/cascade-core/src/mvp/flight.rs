//! The universal ship and its flight, in `f64`.
//!
//! Coupled flight as in Star Citizen: the stick and the strafe keys ask for a
//! velocity in the ship's frame, and the thrusters accelerate toward it within
//! their limits, holding the ship against gravity and drag while they can.
//! Decoupled, the keys ask for thrust and the ship keeps its velocity.
//!
//! Decided as Star Citizen does (master modes, 2026-12-21, agent's call):
//! SCM speeds near places and ground (220 m/s forward, 300 with boost; 150
//! back, sideways and vertically, 200 with boost); NAV speeds (forward up to
//! 1 200 m/s while boost is held) only with no place solid within 10 km and
//! more than 5 km of ground under the ship. Gravity and drag are held off
//! automatically in coupled flight while the thrusters can.
//!
//! The space brake, separate from coupled and decoupled flight (Star
//! Citizen's spacebrake, decided as SC, 2026-12-22): while it is held the
//! translation keys are ignored and every thruster, at the main engine's
//! acceleration on every axis, works to bring the ship to rest in the frame of
//! the body and places around it (all fixed in the system frame), holding off
//! gravity as it does. It works the same coupled or decoupled; rotation stays
//! with the pilot.
//!
//! Ship-local frame: −Z forward (nose at z = −9), +X starboard, +Y up,
//! origin at the hull centre, landing gear bottom at y = −3.5.
use super::World;
use super::beacons::nearest_body;
use super::math::{Quat, V3, add, cross, dist, dot, len, mad, norm, scale, sub};
use super::terrain::{ATMOSPHERE, MAX_HEIGHT, PLANET, bodies};
use serde::Serialize;

/// Half extents of the hull box, metres (18 × 10 × 7 m).
pub const HULL_HALF: V3 = [5.0, 3.5, 9.0];
/// The hull box that meets solids starts 0.3 m above the gear bottom, so the
/// gear touches a pad before the hull touches the deck under it.
pub const HULL_SOLID_BOTTOM: f64 = -3.2;
/// The gear bottom, ship-local y.
pub const GEAR_Y: f64 = -3.5;
/// The four feet of the landing gear, ship-local.
pub const GEAR: [V3; 4] = [
    [-3.5, GEAR_Y, -5.5],
    [3.5, GEAR_Y, -5.5],
    [-3.5, GEAR_Y, 5.5],
    [3.5, GEAR_Y, 5.5],
];
/// Ship mass, kilograms.
pub const MASS_KG: i64 = 40_000;
/// Main engine (forward) acceleration, m/s² (3 g).
pub const A_MAIN: f64 = 3.0 * 9.81;
/// Every other direction, m/s² (1.5 g).
pub const A_SIDE: f64 = 1.5 * 9.81;
/// Coupled speed limits, m/s: forward, forward with boost, other axes, other
/// axes with boost.
pub const SCM_FORWARD: f64 = 220.0;
pub const SCM_BOOST: f64 = 300.0;
pub const SCM_OTHER: f64 = 150.0;
pub const SCM_OTHER_BOOST: f64 = 200.0;
/// NAV: far from places and ground, boost lets the ship run forward up to this, m/s.
pub const NAV_FORWARD: f64 = 1_200.0;
/// NAV needs no place solid within this, metres…
pub const NAV_SOLID: f64 = 10_000.0;
/// …and this much ground clearance, metres.
pub const NAV_ALTITUDE: f64 = 5_000.0;
/// Rotation rates, rad/s: pitch and yaw 60°/s, roll 90°/s.
pub const RATE_PITCH_YAW: f64 = 60.0 * std::f64::consts::PI / 180.0;
pub const RATE_ROLL: f64 = 90.0 * std::f64::consts::PI / 180.0;
/// Time constants of the coupled velocity hold and of rotation smoothing, s.
pub const TAU_V: f64 = 0.35;
/// Time constant of the space brake's velocity hold, s (it saturates the
/// thrusters until the last metres per second).
pub const TAU_BRAKE: f64 = 0.2;
pub const TAU_W: f64 = 0.12;
/// Drag: deceleration = K·ρ(h)·|v|·v with ρ falling by e every 8 km.
pub const DRAG_K: f64 = 1.0e-4;
/// The longest internal physics step, seconds.
pub const SUBSTEP: f64 = 1.0 / 120.0;
/// A landing: the gear touches slower than this downward, m/s…
pub const LAND_SPEED: f64 = 4.0;
/// …with the ship's up within this of the ground's up, degrees.
pub const LAND_TILT_DEG: f64 = 15.0;
/// A hit into a solid faster than this wears the ship, m/s.
pub const HIT_SPEED: f64 = 5.0;
/// Restitution of a bounce.
pub const BOUNCE: f64 = 0.3;
/// Depenetration works by velocity, never by a jump of position (WORLD-2): a
/// ship inside the ground or a solid gets an outward speed of its depth over
/// this time, seconds…
pub const DEPEN_TIME: f64 = 0.15;
/// …but no more than this, m/s, so a deep contact resolves over a few frames.
pub const DEPEN_SPEED: f64 = 6.0;

/// What the ship is doing.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Mode {
    Landed,
    Flight,
    QtSpool,
    QtCalibrate,
    QtTravel,
    QtExit,
}

impl Mode {
    /// The number in `ship()`.
    pub fn code(self) -> f64 {
        match self {
            Mode::Landed => 0.0,
            Mode::Flight => 1.0,
            Mode::QtSpool => 2.0,
            Mode::QtCalibrate => 3.0,
            Mode::QtTravel => 4.0,
            Mode::QtExit => 5.0,
        }
    }
}

/// What the ship stands on.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "on", rename_all = "snake_case")]
pub enum LandedOn {
    Nothing,
    /// A pad of a place; the ship's pose in the place frame stays fixed.
    Pad {
        place: String,
        pad: String,
        local: V3,
        local_q: [f64; 4],
    },
    Ground {
        body: usize,
    },
}

/// One event that wore a part (ADR 0049: wear is the history of events).
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct WearEvent {
    pub cause: String,
    pub amount: i64,
    pub t: f64,
    pub at: V3,
}

/// A part of the ship whose wear is the sum of its history.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Component {
    pub key: &'static str,
    pub name: &'static str,
    /// The item that is this part, when it can come out (the power block).
    pub item: Option<String>,
    /// False while the part is out of the ship.
    pub installed: bool,
    pub history: Vec<WearEvent>,
}

impl Component {
    /// 100 for a new part; 100 minus the sum of its history, at least 0.
    pub fn health(&self) -> i64 {
        (100 - self.history.iter().map(|e| e.amount).sum::<i64>()).max(0)
    }
}

/// Flight input for one frame.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Input {
    /// Ship-local thrust or velocity request, −1..1 (−z is forward).
    pub thrust: V3,
    /// Pitch (+ nose up), yaw (+ nose right), roll (+ right wing down), −1..1.
    pub rot: V3,
    pub boost: bool,
    pub coupled: bool,
    /// The pilot's speed limit, m/s; 0 for none.
    pub limit: f64,
    /// The mining laser's power, 0..1.
    pub laser: f64,
    /// The space brake is held: stop in the local frame with full thrust.
    pub brake: bool,
}

impl Input {
    /// From the array `[tx, ty, tz, pitch, yaw, roll, boost, coupled, limit,
    /// laser, brake]`; missing values are 0 (coupled is 1 when missing).
    pub fn from_slice(a: &[f64]) -> Input {
        let g = |i: usize| a.get(i).copied().unwrap_or(0.0);
        let c = |x: f64| {
            if x.is_finite() {
                x.clamp(-1.0, 1.0)
            } else {
                0.0
            }
        };
        Input {
            thrust: [c(g(0)), c(g(1)), c(g(2))],
            rot: [c(g(3)), c(g(4)), c(g(5))],
            boost: g(6) > 0.5,
            coupled: a.get(7).is_none_or(|&x| x > 0.5),
            limit: g(8).max(0.0),
            laser: g(9).clamp(0.0, 1.0),
            brake: g(10) > 0.5,
        }
    }
}

/// The universal ship.
#[derive(Clone, Debug)]
pub struct Ship {
    pub pos: V3,
    pub q: Quat,
    pub vel: V3,
    /// Angular velocity in the ship frame, rad/s.
    pub w: V3,
    pub mode: Mode,
    pub landed: LandedOn,
    /// Quantum fuel, grams.
    pub fuel_g: i64,
    pub components: Vec<Component>,
    /// The ship's power; off while a part is changed.
    pub power_on: bool,
    /// NAV speeds were open in the last step.
    pub nav: bool,
    /// The body under the ship and the altitude over its ground, last step.
    pub body: usize,
    pub altitude: f64,
}

/// The quantum fuel tank, grams (160 kg).
pub const FUEL_TANK_G: i64 = 160_000;

impl Ship {
    pub fn new() -> Ship {
        let part = |key, name| Component {
            key,
            name,
            item: None,
            installed: true,
            history: Vec::new(),
        };
        Ship {
            pos: [0.0; 3],
            q: Quat::IDENTITY,
            vel: [0.0; 3],
            w: [0.0; 3],
            mode: Mode::Flight,
            landed: LandedOn::Nothing,
            fuel_g: FUEL_TANK_G,
            components: vec![
                part("hull", "Корпус"),
                part("shield", "Щит"),
                part("gear", "Шасси"),
                part("power_block", "Силовой блок"),
                part("thrusters", "Двигатели"),
                part("quantum", "Квантовый привод"),
                part("laser", "Добывающий лазер"),
            ],
            power_on: true,
            nav: false,
            body: PLANET,
            altitude: 0.0,
        }
    }

    pub fn component(&self, key: &str) -> Option<&Component> {
        self.components.iter().find(|c| c.key == key)
    }
    pub fn component_mut(&mut self, key: &str) -> Option<&mut Component> {
        self.components.iter_mut().find(|c| c.key == key)
    }

    /// The power block's health, 0 when it is out of the ship.
    pub fn power_health(&self) -> i64 {
        match self.component("power_block") {
            Some(c) if c.installed => c.health(),
            _ => 0,
        }
    }

    /// The symptom of a weak power block: below 60 the thrusters give 3/4.
    pub fn thrust_factor(&self) -> f64 {
        if !self.power_on {
            return 0.0;
        }
        let h = self.power_health();
        if h == 0 {
            0.0
        } else if h < 60 {
            0.75
        } else {
            1.0
        }
    }

    /// A ship-local point in the system frame.
    pub fn to_system(&self, local: V3) -> V3 {
        add(self.pos, self.q.rotate(local))
    }
    /// A system point in the ship frame.
    pub fn to_local(&self, p: V3) -> V3 {
        self.q.unrotate(sub(p, self.pos))
    }
    /// The nose direction (−Z) in the system frame.
    pub fn forward(&self) -> V3 {
        self.q.rotate([0.0, 0.0, -1.0])
    }
    pub fn up(&self) -> V3 {
        self.q.rotate([0.0, 1.0, 0.0])
    }
}

impl Default for Ship {
    fn default() -> Self {
        Ship::new()
    }
}

/// Gravity at `p`: the nearest body's, g·(R/r)².
pub fn gravity(p: V3) -> V3 {
    let (body, _) = nearest_body(p);
    let b = &bodies()[body];
    let rel = sub(p, b.center);
    let r = len(rel).max(1.0);
    scale(rel, -b.g * (b.radius / r).powi(2) / r)
}

/// Drag deceleration at `p` for velocity `v`: only in the planet's air.
pub fn drag(p: V3, v: V3) -> V3 {
    let h = len(p) - bodies()[PLANET].radius;
    if h > ATMOSPHERE {
        return [0.0; 3];
    }
    let rho = (-h.max(0.0) / 8_000.0).exp();
    scale(v, -DRAG_K * rho * len(v))
}

/// The smallest push that moves the oriented box `a` (centre, axes, half
/// extents) out of the axis-aligned box `b` (centre, half extents): the unit
/// normal from `b` toward `a` and the depth, or `None` when they do not meet.
/// The separating axis test of Gottschalk et al. (OBBTree, 1996).
pub fn obb_aabb(ca: V3, ua: [V3; 3], ea: V3, cb: V3, eb: V3) -> Option<(V3, f64)> {
    let d = sub(ca, cb);
    let mut axes: Vec<V3> = vec![[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]];
    axes.extend_from_slice(&ua);
    for u in ua {
        for e in [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]] {
            let c = cross(u, e);
            if len(c) > 1e-6 {
                axes.push(norm(c));
            }
        }
    }
    let mut best: Option<(V3, f64)> = None;
    for l in axes {
        let ra: f64 = (0..3).map(|i| ea[i] * dot(ua[i], l).abs()).sum();
        let rb: f64 = (0..3).map(|i| eb[i] * l[i].abs()).sum();
        let s = dot(d, l);
        let overlap = ra + rb - s.abs();
        if overlap <= 0.0 {
            return None;
        }
        if best.is_none_or(|(_, o)| overlap < o - 1e-9) {
            best = Some((if s >= 0.0 { l } else { scale(l, -1.0) }, overlap));
        }
    }
    best
}

fn angle_deg(a: V3, b: V3) -> f64 {
    (dot(norm(a), norm(b)).clamp(-1.0, 1.0)).acos().to_degrees()
}

impl World {
    /// Coupled speed limits now: (forward, other axes), and whether NAV is open.
    pub(crate) fn speed_limits(&self, input: &Input) -> (f64, f64, bool) {
        let s = &self.ship;
        let nav = s.altitude > NAV_ALTITUDE
            && super::beacons::nearest_solid(&self.places, s.pos) > NAV_SOLID;
        let fwd = if input.boost {
            if nav { NAV_FORWARD } else { SCM_BOOST }
        } else {
            SCM_FORWARD
        };
        let other = if input.boost {
            SCM_OTHER_BOOST
        } else {
            SCM_OTHER
        };
        (fwd, other, nav)
    }

    /// Fly for `dt` seconds in substeps; world time moves with it.
    pub(crate) fn fly(&mut self, input: &Input, dt: f64) {
        if dt <= 0.0 {
            return;
        }
        // A landed ship that is not taking off only waits: one step will do.
        let takes_off = input.thrust[1] > 0.05;
        if self.ship.mode == Mode::Landed && !takes_off {
            self.hold_landed();
            let (body, _) = nearest_body(self.ship.pos);
            self.ship.body = body;
            self.ship.altitude = self.terrain.altitude(body, self.ship.pos).1;
            self.t += dt;
            self.mine_tick(input, dt);
            return;
        }
        let n = (dt / SUBSTEP).ceil().max(1.0) as usize;
        let h = dt / n as f64;
        for _ in 0..n {
            self.fly_substep(input, h);
            self.t += h;
            self.mine_tick(input, h);
        }
    }

    fn fly_substep(&mut self, input: &Input, h: f64) {
        // Where the ship is over the ground (for NAV and the visor).
        let (body, _) = nearest_body(self.ship.pos);
        let alt = self.terrain.altitude(body, self.ship.pos).1;
        self.ship.body = body;
        self.ship.altitude = alt;
        if self.ship.mode == Mode::Landed {
            self.hold_landed();
            let wants_up =
                input.thrust[1] > 0.05 && self.ship.power_on && self.ship.thrust_factor() > 0.0;
            if !wants_up {
                return;
            }
            // Take-off: lift clear of the pad so the gear no longer touches.
            let up = self.ship.up();
            self.ship.pos = mad(self.ship.pos, up, 0.05);
            self.ship.mode = Mode::Flight;
            self.ship.landed = LandedOn::Nothing;
            self.fact("take_off", serde_json::json!({"at": self.ship.pos}));
        }
        let (fwd_max, other_max, nav) = self.speed_limits(input);
        let s = &mut self.ship;
        s.nav = nav;
        // Rotation, smoothed toward the requested rates.
        let wd = [
            input.rot[0] * RATE_PITCH_YAW,
            -input.rot[1] * RATE_PITCH_YAW,
            -input.rot[2] * RATE_ROLL,
        ];
        let k = (h / TAU_W).min(1.0);
        for (wi, di) in s.w.iter_mut().zip(wd) {
            *wi += (di - *wi) * k;
        }
        s.q = s.q.integrate_local(s.w, h);
        // Translation.
        let g = gravity(s.pos);
        let dr = drag(s.pos, s.vel);
        let ext = s.q.unrotate(add(g, dr));
        let v_loc = s.q.unrotate(s.vel);
        let f = s.thrust_factor();
        let (main, side) = (A_MAIN * f, A_SIDE * f);
        // The space brake: every axis at the main engine's acceleration.
        let (side, retro) = if input.brake {
            (main, main)
        } else {
            (side, side)
        };
        let mut a_thr = if input.brake {
            sub(scale(v_loc, -1.0 / TAU_BRAKE), ext)
        } else if input.coupled {
            let t = input.thrust;
            let mut vd = [
                t[0] * other_max,
                t[1] * other_max,
                if t[2] < 0.0 {
                    t[2] * fwd_max
                } else {
                    t[2] * other_max
                },
            ];
            if input.limit > 0.0 && len(vd) > input.limit {
                vd = scale(vd, input.limit / len(vd));
            }
            let a_cmd = scale(sub(vd, v_loc), 1.0 / TAU_V);
            sub(a_cmd, ext)
        } else {
            let t = input.thrust;
            [
                t[0] * side,
                t[1] * side,
                if t[2] < 0.0 { t[2] * main } else { t[2] * side },
            ]
        };
        a_thr[0] = a_thr[0].clamp(-side, side);
        a_thr[1] = a_thr[1].clamp(-side, side);
        a_thr[2] = a_thr[2].clamp(-main, retro);
        let a = add(s.q.rotate(a_thr), add(g, dr));
        s.vel = mad(s.vel, a, h);
        let pos0 = s.pos;
        s.pos = mad(s.pos, s.vel, h);
        let vel_free = s.vel;
        self.collide_pads();
        if self.ship.mode != Mode::Landed {
            self.collide_ground();
        }
        if self.ship.mode != Mode::Landed {
            self.collide_solids();
        }
        // A contact changed the velocity: the step is taken again with it, so
        // the ship moves exactly its speed times the step (WORLD-2).
        if self.ship.mode != Mode::Landed && self.ship.vel != vel_free {
            self.ship.pos = mad(pos0, self.ship.vel, h);
        }
    }

    /// A landed ship stays fixed in its place's frame.
    fn hold_landed(&mut self) {
        if let LandedOn::Pad {
            place,
            local,
            local_q,
            ..
        } = &self.ship.landed
            && let Some(p) = self.places.get(place)
        {
            let fq = Quat::from_basis(p.frame.x, p.frame.y, p.frame.z);
            self.ship.pos = p.frame.to_system(*local);
            self.ship.q = fq.compose(Quat(*local_q)).normalized();
        }
        self.ship.vel = [0.0; 3];
        self.ship.w = [0.0; 3];
    }

    /// Land: zero velocity, the ship's up along `up`, its heading kept, the
    /// gear bottom at `ground` (a system point on the surface under it).
    fn settle(&mut self, up: V3, ground: V3, on: LandedOn) {
        let fwd = self.ship.forward();
        let flat = sub(fwd, scale(up, dot(fwd, up)));
        let flat = if len(flat) < 1e-6 {
            cross(up, [1.0, 0.0, 0.0])
        } else {
            flat
        };
        let q = Quat::look(flat, up);
        let below = dot(sub(self.ship.pos, ground), up);
        self.ship.pos = mad(self.ship.pos, up, -GEAR_Y - below);
        self.ship.q = q;
        self.ship.vel = [0.0; 3];
        self.ship.w = [0.0; 3];
        self.ship.mode = Mode::Landed;
        let on = match on {
            LandedOn::Pad { place, pad, .. } => {
                let p = self.places.get(&place).cloned().unwrap_or_default();
                let fq = Quat::from_basis(p.frame.x, p.frame.y, p.frame.z);
                LandedOn::Pad {
                    local: p.frame.to_local(self.ship.pos),
                    local_q: fq.conj().compose(q).normalized().0,
                    place,
                    pad,
                }
            }
            other => other,
        };
        self.fact("landed", serde_json::json!({"on": on, "at": self.ship.pos}));
        self.ship.landed = on;
    }

    /// A contact the ship cannot land on, `depth` metres deep along the
    /// outward normal `n`: bounce and wear by the speed, and leave the contact
    /// by velocity (an outward speed of the depth over [`DEPEN_TIME`], at most
    /// [`DEPEN_SPEED`]); the caller takes the step again with that velocity.
    fn bounce(&mut self, n: V3, depth: f64, hard_landing: bool) {
        let vn = dot(self.ship.vel, n);
        let at = self.ship.pos;
        if vn < 0.0 {
            let speed = -vn;
            if hard_landing && speed >= LAND_SPEED {
                self.record_wear("gear", 10, "жёсткая посадка", at);
                self.record_wear("power_block", 5, "жёсткая посадка", at);
            } else if speed >= HIT_SPEED {
                let steps = (speed / HIT_SPEED).floor() as i64;
                self.record_wear("hull", 5 * steps, &format!("удар {speed:.0} м/с"), at);
                self.record_wear(
                    "power_block",
                    5 * steps,
                    &format!("удар {speed:.0} м/с"),
                    at,
                );
            }
        }
        let out = (BOUNCE * (-vn).max(0.0)).max((depth.max(0.0) / DEPEN_TIME).min(DEPEN_SPEED));
        if vn < out {
            self.ship.vel = mad(self.ship.vel, n, out - vn);
        }
    }

    fn collide_pads(&mut self) {
        let mut hit: Option<(String, String, V3, V3)> = None;
        'outer: for (pid, p) in &self.places.list {
            if dist(self.ship.pos, p.frame.origin) > 20_000.0 {
                continue;
            }
            for pad in &p.pads {
                for g in GEAR {
                    let gp = p.frame.to_local(self.ship.to_system(g));
                    let inside = (gp[0] - pad.center[0]).abs() <= pad.size[0] * 0.5
                        && (gp[2] - pad.center[2]).abs() <= pad.size[1] * 0.5;
                    if inside && gp[1] <= pad.center[1] + 0.02 && gp[1] >= pad.center[1] - 3.0 {
                        let ground = p.frame.to_system([gp[0], pad.center[1], gp[2]]);
                        hit = Some((pid.clone(), pad.id.clone(), p.frame.y, ground));
                        break 'outer;
                    }
                }
            }
        }
        let Some((place, pad, up, ground)) = hit else {
            return;
        };
        let vs = dot(self.ship.vel, up);
        let tilt = angle_deg(self.ship.up(), up);
        if tilt < LAND_TILT_DEG && vs > -LAND_SPEED {
            self.settle(
                up,
                ground,
                LandedOn::Pad {
                    place,
                    pad,
                    local: [0.0; 3],
                    local_q: [1.0, 0.0, 0.0, 0.0],
                },
            );
        } else {
            let low = GEAR
                .iter()
                .map(|g| dot(sub(self.ship.to_system(*g), ground), up))
                .fold(f64::INFINITY, f64::min);
            self.bounce(up, (-low).max(0.0), tilt < LAND_TILT_DEG);
        }
    }

    fn collide_ground(&mut self) {
        let s = &self.ship;
        let body = s.body;
        let b = &bodies()[body];
        let rel = sub(s.pos, b.center);
        if len(rel) - b.radius > MAX_HEIGHT[body] + 20.0 {
            return;
        }
        let up = norm(rel);
        // The lowest of the gear feet and the hull corners over the ground.
        let mut points: Vec<(V3, bool)> = GEAR.iter().map(|g| (*g, true)).collect();
        for sx in [-1.0, 1.0] {
            for sy in [-1.0, 1.0] {
                for sz in [-1.0, 1.0] {
                    points.push((
                        [sx * HULL_HALF[0], sy * HULL_HALF[1], sz * HULL_HALF[2]],
                        false,
                    ));
                }
            }
        }
        let mut lowest = (f64::INFINITY, false, [0.0; 3]);
        for (lp, gear) in points {
            let p = s.to_system(lp);
            let pr = sub(p, b.center);
            let r = len(pr);
            let ground = self.terrain.surface_height(body, scale(pr, 1.0 / r));
            let surf = if body == PLANET {
                ground.max(0.0)
            } else {
                ground
            };
            let alt = r - b.radius - surf;
            if alt < lowest.0 || (alt - lowest.0).abs() < 1e-9 && gear {
                lowest = (alt, gear, mad(b.center, pr, (b.radius + surf) / r));
            }
        }
        if lowest.0 > 0.0 {
            return;
        }
        let vs = dot(self.ship.vel, up);
        let tilt = angle_deg(self.ship.up(), up);
        if lowest.1 && tilt < LAND_TILT_DEG && vs > -LAND_SPEED {
            let ground = mad(b.center, up, len(sub(lowest.2, b.center)));
            self.settle(up, ground, LandedOn::Ground { body });
        } else {
            self.bounce(up, -lowest.0, lowest.1 && tilt < LAND_TILT_DEG);
        }
    }

    fn collide_solids(&mut self) {
        let ea = [
            HULL_HALF[0],
            (HULL_HALF[1] - HULL_SOLID_BOTTOM) * 0.5,
            HULL_HALF[2],
        ];
        let centre_local = [0.0, (HULL_HALF[1] + HULL_SOLID_BOTTOM) * 0.5, 0.0];
        let mut pushes = Vec::new();
        for (_, p) in &self.places.list {
            if dist(self.ship.pos, p.frame.origin) > 50_000.0 {
                continue;
            }
            let ca = p.frame.to_local(self.ship.to_system(centre_local));
            let ua = [
                p.frame.dir_to_local(self.ship.q.rotate([1.0, 0.0, 0.0])),
                p.frame.dir_to_local(self.ship.q.rotate([0.0, 1.0, 0.0])),
                p.frame.dir_to_local(self.ship.q.rotate([0.0, 0.0, 1.0])),
            ];
            for so in &p.solids {
                let lo = [
                    so.min[0].min(so.max[0]),
                    so.min[1].min(so.max[1]),
                    so.min[2].min(so.max[2]),
                ];
                let hi = [
                    so.min[0].max(so.max[0]),
                    so.min[1].max(so.max[1]),
                    so.min[2].max(so.max[2]),
                ];
                let cb = scale(add(lo, hi), 0.5);
                let eb = scale(sub(hi, lo), 0.5);
                // Quick reject by bounding spheres.
                if dist(ca, cb) > len(eb) + 11.0 {
                    continue;
                }
                if let Some((n, depth)) = obb_aabb(ca, ua, ea, cb, eb) {
                    pushes.push((p.frame.dir_to_system(n), depth));
                }
            }
        }
        for (n, depth) in pushes {
            self.bounce(n, depth, false);
        }
    }
}
