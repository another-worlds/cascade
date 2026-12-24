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
//! more than 5 km of ground under the ship. The NAV limit falls smoothly on
//! the way to those lines ([`NAV_BRAKE`]), so a ship at full boost comes to
//! the 10 km line already at the SCM speed: nothing is taken away at once.
//!
//! «Странная тяга у станции» (Alex, 2026-12-23), measured before the fix: at
//! the main station the planet still pulled with 5 m/s², sideways in the
//! station's own frame (its deck is tilted 58°), so a decoupled ship at rest
//! slid 249 m in 10 s; the pull was paid out of the same thrusters the pilot
//! steers with, so it answered 18.9 m/s² to the right and 10.5 to the left;
//! and every axis braked on its own, so a released stick bent the path by up
//! to 217 m. Now: gravity ends above the air ([`WELL`]); near the ground a
//! separate lift holds it off and the pilot's thrust is the same in every
//! direction and attitude; a released stick brakes along the line of flight;
//! and the thrust builds up over a fraction of a second ([`JERK`]), so the
//! ship has weight (`tests/mvp_flight.rs`).
//!
//! Near the ground and over a pad the side and vertical speeds are capped by
//! the height ([`NEAR`]), so a take-off is a climb and not a leap. Down the
//! ship goes no faster than it can stop before the ground, a pad or a roof
//! ([`sink_cap`]): holding «down» from any height ends in a soft touch, and
//! letting it go stops the descent. With the gear out (the landing mode,
//! index 11 of the input) every speed is finer, «down» is the pad's down, and
//! with the stick at rest the ship levels itself to the pad under it.
//!
//! The space brake, separate from coupled and decoupled flight (Star
//! Citizen's spacebrake, decided as SC, 2026-12-22): while it is held the
//! translation keys are ignored and every thruster, at the main engine's
//! acceleration on every axis, works to bring the ship to rest in the frame of
//! the body and places around it (all fixed in the system frame), along the
//! line it flies. It works the same coupled or decoupled; rotation stays
//! with the pilot.
//!
//! Ship-local frame: −Z forward (nose at z = −9), +X starboard, +Y up,
//! origin at the hull centre, landing gear bottom at y = −3.5.
use super::World;
use super::beacons::nearest_body;
use super::math::{Quat, V3, add, cross, dist, dot, len, mad, norm, scale, sub};
use super::near::Hit;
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
/// The NAV limit falls toward the 10 km and 5 km lines so that a ship braking
/// at this much, m/s², keeps under it (less than the retro thrusters give
/// even with a worn power block).
pub const NAV_BRAKE: f64 = 9.0;
/// Time constants of the coupled velocity hold and of rotation smoothing, s.
pub const TAU_V: f64 = 0.4;
/// Time constant of the space brake's velocity hold, s (it saturates the
/// thrusters until the last metres per second).
pub const TAU_BRAKE: f64 = 0.25;
pub const TAU_W: f64 = 0.12;
/// How fast the thrust builds up and dies away, m/s³: 0.16 s to the full side
/// thrust, a third of a second to the full main engine; the brake is quicker.
/// More than A/TAU, so the hold never overshoots.
pub const JERK: f64 = 90.0;
pub const JERK_BRAKE: f64 = 240.0;
/// The lift that holds gravity and drag off, apart from the thrust the pilot
/// steers with, m/s² (2 g).
pub const HOLD: f64 = 2.0 * 9.81;
/// Heights over the planet and over the moon between which gravity ends,
/// metres. The places in space hang still in the system frame, as an orbit
/// does in its own: beside them everything is weightless (as in Star Citizen,
/// where the pull ends with the air).
pub const WELL: [(f64, f64); 2] = [(50_000.0, 100_000.0), (20_000.0, 60_000.0)];
/// Drag: deceleration = K·ρ(h)·|v|·v with ρ falling by e every 8 km.
pub const DRAG_K: f64 = 1.0e-4;
/// The longest internal physics step, seconds.
pub const SUBSTEP: f64 = 1.0 / 120.0;
/// The first metres of a take-off in the landing mode, m/s: at the pad and
/// more for each metre over it ([`lift_cap`]).
pub const LIFT: [f64; 2] = [1.5, 1.6];
/// A landing: the gear touches slower than this downward, m/s…
pub const LAND_SPEED: f64 = 4.0;
/// Parts under this health show it (the power block has its own rule): the
/// thrusters push sideways weaker, the gear takes a slower touch, the quantum
/// drive spools longer, the mining laser does not light.
pub const WORN: i64 = 50;
pub const LAND_SPEED_WORN: f64 = 2.5;
/// …with the ship's up within this of the ground's up, degrees.
pub const LAND_TILT_DEG: f64 = 15.0;
/// A turn leaves this much room under the lowest foot or corner of the hull,
/// metres, and closes the rest of it in this time, seconds (`turn_room`).
pub const TURN_ROOM: f64 = 0.03;
pub const TURN_ROOM_S: f64 = 0.2;
/// A ship under thrust that rises faster than this, m/s, does not land (the
/// first step of a take-off already does: it needs no hop off the pad)…
pub const RISING: f64 = 1.0e-3;
/// …and a foot that meets a bump lifts it by no more than this, m/s.
pub const RISE_OVER: f64 = 1.5;
/// A hit into a solid faster than this wears the ship, m/s.
pub const HIT_SPEED: f64 = 5.0;
/// Restitution of a bounce.
pub const BOUNCE: f64 = 0.3;
/// Depenetration works by velocity, never by a jump of position (WORLD-2): a
/// ship inside the ground or a solid gets an outward speed of its depth over
/// this time, seconds…
pub const DEPEN_TIME: f64 = 0.15;
/// Within this of a place «up» is the place's own, metres (as on the page).
pub const PLACE_UP_R: f64 = 8_000.0;
/// …but no more than this, m/s: a deep contact resolves over some frames, and
/// the way out is never a blow for the next wall (less than [`HIT_SPEED`] and
/// the slowest [`LAND_SPEED_WORN`]). At 6 m/s it was one: a ship between a
/// floor and a ceiling was thrown from one to the other until nothing was left
/// of its hull (Лёша, 2026-12-23).
pub const DEPEN_SPEED: f64 = 2.0;

/// Speed caps by the height of the gear over the ground or a pad, m/s at the
/// touch and m/s per metre: on the side and vertical axes always, and in the
/// landing mode forward and on the other axes.
pub const NEAR: [f64; 2] = [20.0, 0.3];
pub const LANDING_FORWARD: [f64; 2] = [30.0, 0.6];
pub const LANDING_OTHER: [f64; 2] = [8.0, 0.2];
/// The sink that «down» asks for: the share of the thrust that the way down is
/// planned with (the rest is the reserve and the thrusters' own delay), the
/// speed per metre of height in the last metres, 1/s (under 1/(4·[`TAU_V`]),
/// so the hold never overshoots), and the speed of the touch, m/s.
pub const SINK_SHARE: f64 = 0.5;
pub const SINK_GAIN: f64 = 0.6;
pub const SINK_TOUCH: f64 = 1.6;
/// Roofs and decks count for the sink within this under the gear, metres, and
/// this far round the hull's centre; the city's own reach from its centre.
pub const ROOF_UNDER: f64 = 600.0;
pub const ROOF_ROUND: f64 = 7.0;
const PLACE_REACH: f64 = 12_000.0;
/// A foot that is this near the ground stands on it in a moment, metres: the
/// hull's corners may pass over bumps that high (`collide_ground`).
pub const LEG_REACH: f64 = 0.6;
/// A pad is «under» the ship within this of its edges and this height, metres.
pub const PAD_MARGIN: f64 = 14.0;
pub const PAD_UNDER: f64 = 400.0;
/// The landing mode levels the ship below this height, metres, at this rate
/// of the tilt, 1/s, and no faster than this, rad/s.
pub const LEVEL_BELOW: f64 = 80.0;
pub const LEVEL_RATE: f64 = 1.6;
pub const LEVEL_MAX: f64 = 0.45;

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
    /// The landing mode (the gear is out): finer speeds, a soft sink, levelling.
    pub landing: bool,
}

impl Input {
    /// From the array `[tx, ty, tz, pitch, yaw, roll, boost, coupled, limit,
    /// laser, brake, landing]`; missing values are 0 (coupled is 1 when missing).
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
            landing: g(11) > 0.5,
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
    /// The thrusters' push in the ship frame, m/s², without the lift that
    /// holds gravity off: what the pilot's back feels.
    pub acc: V3,
    /// The speed limits of the last step: forward and on the other axes, m/s.
    pub limits: [f64; 2],
    /// The height of the gear over the pad or the ground under it, metres,
    /// and that pad (place, pad), last step.
    pub clear: f64,
    pub over: Option<(usize, usize)>,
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
            acc: [0.0; 3],
            limits: [SCM_FORWARD, SCM_OTHER],
            clear: 0.0,
            over: None,
        }
    }

    pub fn component(&self, key: &str) -> Option<&Component> {
        self.components.iter().find(|c| c.key == key)
    }
    /// The health of a part, 0 when it is out.
    pub fn part_health(&self, key: &str) -> i64 {
        self.component(key)
            .filter(|c| c.installed)
            .map_or(0, Component::health)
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

    /// Worn thrusters: below [`WORN`] the side thrust falls to 0.6 at 0.
    pub fn manoeuvre(&self) -> f64 {
        let h = self.part_health("thrusters") as f64;
        (0.6 + 0.4 * h / WORN as f64).min(1.0)
    }
    /// Worn gear takes a slower touch.
    pub fn land_speed(&self) -> f64 {
        if self.part_health("gear") < WORN {
            LAND_SPEED_WORN
        } else {
            LAND_SPEED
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

/// Gravity at `p`: the nearest body's, g·(R/r)², ending above its [`WELL`].
pub fn gravity(p: V3) -> V3 {
    let (body, h) = nearest_body(p);
    let (low, high) = WELL[body];
    if h >= high {
        return [0.0; 3];
    }
    let b = &bodies()[body];
    let rel = sub(p, b.center);
    let r = len(rel).max(1.0);
    let k = ((high - h) / (high - low)).clamp(0.0, 1.0);
    let k = k * k * (3.0 - 2.0 * k);
    scale(rel, -b.g * k * (b.radius / r).powi(2) / r)
}

/// `a` scaled down until every axis is within its thrusters (`neg` and `pos`
/// are their limits toward −axis and +axis). The direction stays, so the ship
/// moves along the line it was asked to.
fn within(a: V3, neg: V3, pos: V3) -> V3 {
    let mut k: f64 = 1.0;
    for i in 0..3 {
        let lim = if a[i] < 0.0 { neg[i] } else { pos[i] };
        if a[i].abs() > lim {
            k = k.min(lim / a[i].abs());
        }
    }
    scale(a, k)
}

/// Every axis within its own thrusters.
fn per_axis(a: V3, neg: V3, pos: V3) -> V3 {
    [
        a[0].clamp(-neg[0], pos[0]),
        a[1].clamp(-neg[1], pos[1]),
        a[2].clamp(-neg[2], pos[2]),
    ]
}

/// `from` moved toward `to` by at most `step`.
fn slew(from: V3, to: V3, step: f64) -> V3 {
    let d = sub(to, from);
    let l = len(d);
    if l <= step {
        to
    } else {
        mad(from, d, step / l)
    }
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

/// How much of the pitch and the roll of `w` (ship frame) may go on with the
/// gear `clear` metres over the ground, whose up is `up`: 1 all of it, 0 none.
/// A turn is held back only where it lowers a foot or a bottom corner of the
/// hull faster than the room under it allows, so a take-off with a turn does
/// not drive the tail into the pad.
fn turn_room(q: Quat, up: V3, clear: f64, w: V3) -> f64 {
    let u = q.unrotate(up);
    let turn = [w[0], 0.0, w[2]];
    let corner = |sx: f64, sz: f64| [sx * HULL_HALF[0], HULL_SOLID_BOTTOM, sz * HULL_HALF[2]];
    let corners = [
        corner(-1.0, -1.0),
        corner(-1.0, 1.0),
        corner(1.0, -1.0),
        corner(1.0, 1.0),
    ];
    let mut free: f64 = 1.0;
    for p in GEAR.iter().chain(&corners) {
        let room = (clear - GEAR_Y + dot(*p, u) - TURN_ROOM).max(0.0);
        let sinks = -dot(cross(turn, *p), u);
        if sinks * TURN_ROOM_S > room {
            free = free.min(room / (sinks * TURN_ROOM_S));
        }
    }
    free
}

/// The fastest sink, m/s, from which `a` m/s² of lift still brings the ship
/// down softly from `h` metres of the gear's height: far up v = √(2·a·h) by the
/// stopping distance, in the last metres in proportion to the height, and the
/// touch itself at the end (the square root controller of ArduPilot's and
/// PX4's landing).
pub fn sink_cap(h: f64, a: f64) -> f64 {
    let a = a.max(0.5) * SINK_SHARE;
    let bend = a / (SINK_GAIN * SINK_GAIN);
    let v = if h > bend {
        (2.0 * a * (h - bend * 0.5)).sqrt()
    } else {
        SINK_GAIN * h.max(0.0)
    };
    v.max(SINK_TOUCH)
}

/// The fastest rise, m/s, that the landing mode asks for `h` metres over the
/// pad or the ground: the ship leaves it as softly as it comes down. The boost
/// knows no such limit.
pub fn lift_cap(h: f64) -> f64 {
    LIFT[0] + LIFT[1] * h.max(0.0)
}

impl World {
    /// The nearest roof or deck right under the ship: the gear's height over
    /// it and the up of its place.
    fn roof_under(&self) -> Option<(f64, V3)> {
        let mut best: Option<(f64, V3)> = None;
        for (_, p) in &self.places.list {
            let reach = if p.region {
                p.radius.max(60.0)
            } else {
                PLACE_REACH
            };
            if dist(self.ship.pos, p.frame.origin) > reach + ROOF_UNDER {
                continue;
            }
            let l = p.frame.to_local(self.ship.pos);
            for so in &p.solids {
                let h = l[1] + GEAR_Y - so.max[1];
                if h > -0.6
                    && h < best.map_or(ROOF_UNDER, |b| b.0)
                    && l[0] > so.min[0] - ROOF_ROUND
                    && l[0] < so.max[0] + ROOF_ROUND
                    && l[2] > so.min[2] - ROOF_ROUND
                    && l[2] < so.max[2] + ROOF_ROUND
                {
                    best = Some((h, p.frame.y));
                }
            }
        }
        best
    }

    /// Coupled speed limits now: (forward, other axes), and whether NAV is open.
    pub(crate) fn speed_limits(&self, input: &Input) -> (f64, f64, bool) {
        let s = &self.ship;
        // How far the ship is beyond the nearer of the two NAV lines.
        let room = if s.altitude > NAV_ALTITUDE {
            (super::beacons::nearest_solid(&self.places, s.pos) - NAV_SOLID)
                .min(s.altitude - NAV_ALTITUDE)
        } else {
            0.0
        };
        let nav = room > 0.0;
        let fwd = if input.boost {
            (SCM_BOOST * SCM_BOOST + 2.0 * NAV_BRAKE * room.max(0.0))
                .sqrt()
                .min(NAV_FORWARD)
        } else {
            SCM_FORWARD
        };
        let (other, more) = if input.boost {
            (SCM_OTHER_BOOST, SCM_OTHER_BOOST / SCM_OTHER)
        } else {
            (SCM_OTHER, 1.0)
        };
        // Near the ground or a pad: by the height.
        let cap = |c: [f64; 2]| c[0] + c[1] * s.clear.max(0.0);
        let mut other = other.min(cap(NEAR) * more);
        let mut fwd = fwd;
        if input.landing {
            other = other.min(cap(LANDING_OTHER) * more);
            fwd = fwd.min(cap(LANDING_FORWARD) * more);
        }
        (fwd, other, nav)
    }

    /// The pad under the ship and the height of the gear over it, if any.
    pub fn pad_under(&self) -> Option<(f64, usize, usize)> {
        let mut best: Option<(f64, usize, usize)> = None;
        for (i, (_, p)) in self.places.list.iter().enumerate() {
            if dist(self.ship.pos, p.frame.origin) > 5_000.0 {
                continue;
            }
            let l = p.frame.to_local(self.ship.pos);
            for (k, pad) in p.pads.iter().enumerate() {
                let h = l[1] + GEAR_Y - pad.center[1];
                if (l[0] - pad.center[0]).abs() <= pad.size[0] * 0.5 + PAD_MARGIN
                    && (l[2] - pad.center[2]).abs() <= pad.size[1] * 0.5 + PAD_MARGIN
                    && (-3.0..PAD_UNDER).contains(&h)
                    && best.is_none_or(|b| h < b.0)
                {
                    best = Some((h, i, k));
                }
            }
        }
        best
    }

    /// The up of what is under the ship: the pad's place, else the place it is
    /// by (a station's decks are not level with the planet far below: beside a
    /// pad «down» led 58° aside), else the ground's.
    pub fn up_here(&self) -> V3 {
        let by = || {
            (self.places.list.iter().enumerate())
                .map(|(i, (_, p))| (dist(p.frame.origin, self.ship.pos), i))
                .filter(|x| x.0 < PLACE_UP_R)
                .min_by(|a, b| a.0.total_cmp(&b.0))
        };
        match self.ship.over.map(|o| o.0).or_else(|| by().map(|x| x.1)) {
            Some(i) => self.places.list[i].1.frame.y,
            None => norm(sub(self.ship.pos, bodies()[self.ship.body].center)),
        }
    }

    /// Fly for `dt` seconds in substeps; world time moves with it.
    pub(crate) fn fly(&mut self, input: &Input, dt: f64) {
        if dt <= 0.0 {
            return;
        }
        // A landed ship that is not taking off only waits: one step will do.
        let mut takes_off = input.thrust[1] > 0.05;
        if takes_off && self.ship.mode == Mode::Landed && self.hangar.holds_ship() {
            self.hangar_refuses();
            takes_off = false;
        }
        if self.ship.mode == Mode::Landed && !takes_off {
            self.hold_landed();
            let (body, _) = nearest_body(self.ship.pos);
            self.ship.body = body;
            self.ship.altitude = self.terrain.altitude(body, self.ship.pos).1;
            self.t += dt;
            self.mine_tick(input, dt);
            self.near_stand(input);
            return;
        }
        let n = (dt / SUBSTEP).ceil().max(1.0) as usize;
        let h = dt / n as f64;
        for _ in 0..n {
            self.near_look();
            self.near_shuttles();
            let held = self.assisted(input);
            self.fly_substep(&held, h);
            self.t += h;
            self.mine_tick(input, h);
        }
        self.near_tell(input);
    }

    fn fly_substep(&mut self, input: &Input, h: f64) {
        // Where the ship is over the ground (for NAV and the visor).
        let (body, _) = nearest_body(self.ship.pos);
        let alt = self.terrain.altitude(body, self.ship.pos).1;
        self.ship.body = body;
        self.ship.altitude = alt;
        let pad = self.pad_under();
        self.ship.clear = pad.map_or(alt + GEAR_Y, |p| p.0.min(alt + GEAR_Y));
        self.ship.over = pad.map(|p| (p.1, p.2));
        if self.ship.mode == Mode::Landed {
            self.hold_landed();
            let wants_up =
                input.thrust[1] > 0.05 && self.ship.power_on && self.ship.thrust_factor() > 0.0;
            if !wants_up {
                return;
            }
            // Take-off: from where it stands, by the thrust alone.
            self.ship.mode = Mode::Flight;
            self.ship.landed = LandedOn::Nothing;
            self.fact("take_off", serde_json::json!({"at": self.ship.pos}));
        }
        let (fwd_max, other_max, nav) = self.speed_limits(input);
        let here_up = self.up_here();
        // In the landing mode «up» is the pad's (or the ground's).
        let ground_up = input.landing.then_some(here_up);
        // Down: no faster than the ship can stop, by the thrust that is sure
        // (the boost may end on the way). Without the landing mode the key
        // moves the ship along its own axis.
        let a_sure = self.near_sure()[0];
        let sink = if input.coupled && !input.brake && input.thrust[1] < 0.0 {
            let own = ground_up.unwrap_or_else(|| self.ship.up());
            [Some((self.ship.clear, here_up)), self.roof_under()]
                .into_iter()
                .flatten()
                .map(|(h, up)| (sink_cap(h, a_sure), dot(own, up)))
                .filter(|(_, k)| *k > 0.2)
                .fold(f64::INFINITY, |m, (v, k)| m.min(v / k))
        } else {
            f64::INFINITY
        };
        let level_up = ground_up
            .filter(|_| self.ship.clear < LEVEL_BELOW && input.rot.iter().all(|r| r.abs() < 0.02));
        // The pips and the boost, then a thrust governor of the big bench.
        let gain = self.systems.gain(input.boost) * self.forge_bonus("ship", "thrust");
        let s = &mut self.ship;
        s.nav = nav;
        s.limits = [fwd_max, other_max];
        // Rotation, smoothed toward the requested rates.
        let mut wd = [
            input.rot[0] * RATE_PITCH_YAW,
            -input.rot[1] * RATE_PITCH_YAW,
            -input.rot[2] * RATE_ROLL,
        ];
        if let Some(up) = level_up.filter(|_| s.power_on) {
            // Turn the ship's up onto the pad's: the axis is their cross
            // product; the heading stays with the pilot.
            let u = s.q.unrotate(up);
            if u[1] > 0.5 {
                wd[0] = (u[2] * LEVEL_RATE).clamp(-LEVEL_MAX, LEVEL_MAX);
                wd[2] = (-u[0] * LEVEL_RATE).clamp(-LEVEL_MAX, LEVEL_MAX);
            }
        }
        let k = (h / TAU_W).min(1.0);
        for (wi, di) in s.w.iter_mut().zip(wd) {
            *wi += (di - *wi) * k;
        }
        // Low over its pad the ship tilts only as far as it has risen.
        let room = turn_room(s.q, here_up, s.clear, s.w);
        s.w[0] *= room;
        s.w[2] *= room;
        // Beside a wall it turns only as far as its corners have room.
        self.ship.w = self.near_turn(self.ship.w, input.coupled);
        let s = &mut self.ship;
        s.q = s.q.integrate_local(s.w, h);
        // Translation: what the pilot asks for, as an acceleration in the
        // ship frame, within the thrusters.
        let v_loc = s.q.unrotate(s.vel);
        // The power block, the pips, the boost and the cargo's mass.
        let f = s.thrust_factor() * gain;
        let (main, side) = (A_MAIN * f, A_SIDE * f * s.manoeuvre());
        let t = input.thrust;
        let want = if input.brake {
            // The space brake: every axis at the main engine's acceleration.
            within(scale(v_loc, -1.0 / TAU_BRAKE), [main; 3], [main; 3])
        } else if input.coupled {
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
            let mut y = vd[1].max(-sink);
            if input.landing && !input.boost && t[1] > 0.0 {
                y = y.min(lift_cap(s.clear));
            }
            vd[1] = y;
            if let Some(up) = ground_up {
                // Up and down go along the pad's up, also while the ship is
                // still tilted.
                vd[1] = 0.0;
                vd = mad(vd, s.q.unrotate(up), y);
            }
            let a = scale(sub(vd, v_loc), 1.0 / TAU_V);
            if len(t) < 0.02 {
                // Hands off: the ship stops along the line it flies.
                within(a, [side, side, main], [side; 3])
            } else {
                per_axis(a, [side, side, main], [side; 3])
            }
        } else {
            [
                t[0] * side,
                t[1] * side,
                if t[2] < 0.0 { t[2] * main } else { t[2] * side },
            ]
        };
        // Near walls and ceilings the ship brakes itself (near.rs): coupled only.
        (self.near.brake, self.near.last_way) = (0.0, false);
        let want = if input.coupled && !input.brake && f > 0.0 {
            self.near_hold(want, main)
        } else {
            want
        };
        let s = &mut self.ship;
        let hard = input.brake || self.near.last_way;
        let jerk = if hard { JERK_BRAKE } else { JERK };
        s.acc = if f > 0.0 {
            slew(s.acc, want, jerk * h)
        } else {
            [0.0; 3]
        };
        // Gravity and the air: the lift holds them off apart from the pilot's
        // thrust (decoupled, only gravity: the air still slows the ship).
        let g = gravity(s.pos);
        let dr = drag(s.pos, s.vel);
        let pull = add(g, dr);
        let held = if input.coupled && !input.brake {
            pull
        } else {
            g
        };
        let lift = if f > 0.0 {
            scale(held, -(HOLD / len(held).max(HOLD)))
        } else {
            [0.0; 3]
        };
        let a = add(s.q.rotate(s.acc), add(pull, lift));
        s.vel = mad(s.vel, a, h);
        let pos0 = s.pos;
        s.pos = mad(s.pos, s.vel, h);
        let vel_free = s.vel;
        let lifts = input.thrust[1] > 0.05;
        self.collide_pads(lifts, h);
        if self.ship.mode != Mode::Landed {
            self.collide_ground(lifts, h);
        }
        if self.ship.mode != Mode::Landed {
            self.collide_solids();
            self.collide_shuttles();
            self.collide_hulls();
            self.collide_moored();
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
        self.ship.acc = [0.0; 3];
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
        self.ship.acc = [0.0; 3];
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
    pub(crate) fn bounce(&mut self, n: V3, depth: f64, hard_landing: bool) {
        self.strike(n, hard_landing);
        let vn = dot(self.ship.vel, n);
        let out = push_out(depth);
        if vn < out {
            self.ship.vel = mad(self.ship.vel, n, out - vn);
        }
    }

    /// The blow itself: what closes comes back at [`BOUNCE`] of its speed and
    /// wears the ship when it was fast. Rest wears nothing.
    fn strike(&mut self, n: V3, hard_landing: bool) {
        let vn = dot(self.ship.vel, n);
        if vn >= 0.0 {
            return;
        }
        let (at, speed) = (self.ship.pos, -vn);
        if hard_landing && speed >= self.ship.land_speed() {
            self.record_wear("gear", 10, "жёсткая посадка", at);
            self.record_wear("power_block", 5, "жёсткая посадка", at);
        } else if speed >= HIT_SPEED {
            let steps = (speed / HIT_SPEED).floor() as i64;
            let cause = format!("удар {speed:.0} м/с");
            self.record_wear("hull", 5 * steps, &cause, at);
            self.record_wear("power_block", 5 * steps, &cause, at);
        }
        self.ship.vel = mad(self.ship.vel, n, speed * (1.0 + BOUNCE));
    }

    /// All the solids that the hull is in: every blow first, then the way out
    /// of them together. What presses from both sides holds the ship still
    /// between them, and it goes out along them.
    fn contacts(&mut self, hits: &[Hit]) {
        for (n, _) in hits {
            self.strike(*n, false);
        }
        for (n, depth) in hits {
            let against = (hits.iter())
                .filter(|(m, _)| dot(*m, *n) < -0.5)
                .fold(0.0, |a: f64, (_, d)| a.max(push_out(*d)));
            let out = push_out(*depth) - against;
            let vn = dot(self.ship.vel, *n);
            if against > 0.0 {
                // Between two: only toward the shallower contact.
                self.ship.vel = mad(self.ship.vel, *n, out - vn);
            } else if vn < out {
                self.ship.vel = mad(self.ship.vel, *n, out - vn);
            }
        }
    }

    /// A foot of a rising ship meets a bump `depth` metres high: the ship is
    /// lifted over it, a little each step, and keeps its speed.
    fn rise_over(&mut self, up: V3, depth: f64, h: f64) {
        self.ship.pos = mad(self.ship.pos, up, depth.clamp(0.0, RISE_OVER * h));
    }

    fn collide_pads(&mut self, lifts: bool, h: f64) {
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
        let low = GEAR
            .iter()
            .map(|g| dot(sub(self.ship.to_system(*g), ground), up))
            .fold(f64::INFINITY, f64::min);
        if lifts && vs > RISING && tilt < LAND_TILT_DEG {
            self.rise_over(up, -low, h);
        } else if tilt < LAND_TILT_DEG && vs > -self.ship.land_speed() {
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
            self.bounce(up, (-low).max(0.0), tilt < LAND_TILT_DEG);
        }
    }

    fn collide_ground(&mut self, lifts: bool, h: f64) {
        let s = &self.ship;
        let body = s.body;
        let b = &bodies()[body];
        let rel = sub(s.pos, b.center);
        if len(rel) - b.radius > MAX_HEIGHT[body] + 20.0 {
            return;
        }
        let up = norm(rel);
        // The lowest foot and the lowest corner of the hull over the ground:
        // (height, the ground's radius there).
        let over = |lp: V3| {
            let pr = sub(s.to_system(lp), b.center);
            let r = len(pr);
            let ground = b.radius + self.terrain.solid_height(body, scale(pr, 1.0 / r));
            (r - ground, ground)
        };
        let lower = |m: (f64, f64), x: (f64, f64)| if x.0 < m.0 { x } else { m };
        let none = (f64::INFINITY, 0.0);
        let foot = GEAR.iter().map(|g| over(*g)).fold(none, lower);
        let mut hull = none;
        for sx in [-1.0, 1.0] {
            for y in [HULL_SOLID_BOTTOM, HULL_HALF[1]] {
                for sz in [-1.0, 1.0] {
                    hull = lower(hull, over([sx * HULL_HALF[0], y, sz * HULL_HALF[2]]));
                }
            }
        }
        let vs = dot(self.ship.vel, up);
        let level = angle_deg(self.ship.up(), up) < LAND_TILT_DEG;
        let soft = level && vs > -self.ship.land_speed();
        // A bump under a corner does not hold up a ship that comes down softly
        // on its legs: before this rule it hung over uneven ground for ever.
        // The side of a hill still does.
        let bump = soft && foot.0 < LEG_REACH && hull.0 > -LEG_REACH;
        if foot.0 > 0.0 && (hull.0 > 0.0 || bump) {
            return;
        }
        if lifts && vs > RISING && soft && foot.0 <= 0.0 {
            self.rise_over(up, -foot.0, h);
        } else if soft && foot.0 <= 0.0 {
            let ground = mad(b.center, up, foot.1);
            self.settle(up, ground, LandedOn::Ground { body });
        } else {
            self.bounce(up, -foot.0.min(hull.0), level && foot.0 <= 0.0);
        }
    }

    fn collide_solids(&mut self) {
        let hits = self.near_hits();
        self.near_touched(&hits);
        self.contacts(&hits);
    }
}

/// The speed at which a contact this deep is left, m/s.
fn push_out(depth: f64) -> f64 {
    (depth.max(0.0) / DEPEN_TIME).min(DEPEN_SPEED)
}
