//! What stands near the hull, and how the ship keeps off it (ADR 0080).
//!
//! The rule of the landing (`sink_cap`: down no faster than the ship can stop)
//! taken to every side. In coupled flight the ship closes with a wall, a
//! ceiling, a mast or a shuttle no faster than its thrusters can stop, by the
//! thrust it is sure of (without the boost), and comes to rest [`STOP`] before
//! it. Only the part of the motion that closes is held: along a wall and away
//! from it the ship is free, and what the line of flight passes by does not
//! count at all. Decoupled, nothing is held: the ship only knows what it will
//! strike and when ([`Near::strike`]).
//!
//! How: for the hull (an oriented box) and a solid (a box of its place's axes)
//! any axis with a gap keeps them apart, so one is enough. Along such an axis
//! the closing speed `u` may be at most `v(g)`, the square root controller of
//! ArduPilot's avoidance and PX4's collision prevention over the gap `g`; the
//! limit is put on the acceleration, `u' ≤ (v(g) − u)/τ − v'(g)·u` (a control
//! barrier function: Ames et al., 2017), so the brake comes in softly and ends
//! at zero speed exactly at the line. When the line of flight passes a solid,
//! a second way out is to keep passing it: the time it enters the last overlap
//! stays later than the time it leaves the first (the swept separating axis
//! test). Of all the ways out the one that changes the pilot's wish least is
//! taken, and the wishes of all solids meet by projections in turn.
//!
//! Three things it took a hangar to learn. A plan is made only along the axes
//! of the solid's place: the hull's own turn with the ship, and a limit along
//! them pushed it into the next wall. A ship that turns counts as wide as it
//! will be in the second to come ([`TURNED`]). And the brake that is planned
//! with has two parts ([`SHARE`]): soft in the last metres, the space brake's
//! before them, or the station would be felt from half a kilometre.
//!
//! The same boxes give the six free distances of the instruments
//! ([`Near::free`]) and the contacts of `collide_solids`.
use super::World;
use super::atc::{SHUTTLE_HALF, SHUTTLE_SPEED, SHUTTLES};
use super::flight::{
    A_MAIN, A_SIDE, GEAR, GEAR_Y, HULL_HALF, HULL_SOLID_BOTTOM, Input, LAND_TILT_DEG, Mode,
    SINK_TOUCH, Ship,
};
use super::math::{V3, add, cross, dist, dot, len, mad, norm, scale, sub};
use super::places::Frame;

/// The hull box that meets solids, ship-local: its middle and half extents.
pub const HULL_MID: V3 = [0.0, (HULL_HALF[1] + HULL_SOLID_BOTTOM) * 0.5, 0.0];
pub const HULL_E: V3 = [
    HULL_HALF[0],
    (HULL_HALF[1] - HULL_SOLID_BOTTOM) * 0.5,
    HULL_HALF[2],
];
/// The ship comes to rest this far before a solid, metres; over a roof that is
/// no pad the gear stays this high.
pub const STOP: f64 = 0.5;
pub const OVER_ROOF: f64 = 0.4;
/// The brake that is planned with, shares of the sure thrust: softly in the
/// last metres (of the manoeuvring thrusters), and from [`SOFT_M`] on as the
/// space brake (of the main engine), so that the help starts late at speed.
pub const SHARE: [f64; 2] = [0.6, 0.75];
pub const SOFT_M: f64 = 22.0;
/// The closing speed per metre in the last metres, 1/s, and the time in which
/// the ship comes onto the plan, seconds.
pub const GAIN: f64 = 1.6;
pub const TAU: f64 = 0.45;
/// Along the hull's own axes (they turn with it) no plan is made: only this
/// slowly does the ship close there, m/s.
const SLOW: f64 = 2.0;
/// A ship that turns is as wide as it gets within these times, seconds.
const TURNED: [f64; 5] = [0.25, 0.5, 0.9, 1.4, 2.2];
/// Between these speeds, m/s, the ship begins to keep a whole way to a stop free
/// ([`Seen::last_way`]). The pilot's wish counts less and less while it leaves
/// one open for no longer than this, seconds, and at last nothing. Past an edge
/// aside from its line the ship goes only with so small a drift: m/s, or of the
/// speed; and the room it leaves beside it then, seconds.
const KEEP: (f64, f64) = (3.0, 5.0);
const SOON: (f64, f64) = (0.35, 0.7);
const ASIDE: (f64, f64) = (8.0, 0.2);
const ROOM_S: f64 = 0.03;
const UNIT: [V3; 3] = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]];
/// The least angle between two edges whose common normal is a steady axis.
const EDGES: f64 = 0.02;
/// How far the six distances look, metres.
pub const SIGHT: f64 = 60.0;
/// Boxes within this of the hull's middle are always known, metres.
const ROUND: f64 = SIGHT + 16.0;
/// The boxes are looked up again after this way, change of speed or time.
const AGAIN: (f64, f64, f64) = (12.0, 6.0, 0.25);
/// A turn leaves this much room between a corner and a solid, metres, and
/// closes the rest of it in this time, seconds: in coupled flight and not.
const TURN_ROOM: f64 = 0.08;
const TURN_S: [f64; 2] = [0.2, 0.03];
/// The same for the room beside what it flies past, seconds.
const PASS_S: f64 = 0.35;
/// An axis with this little overlap still counts as one that keeps apart (a
/// ship that slides along a wall it has just touched), metres.
const SLOP: f64 = 0.12;
/// The ship is stuck when it is asked to move and does not for this long, s.
const STUCK_S: f64 = 0.6;

/// The six sides in the order of [`Near::free`], ship-local.
pub const SIDES: [V3; 6] = [
    [1.0, 0.0, 0.0],
    [-1.0, 0.0, 0.0],
    [0.0, 1.0, 0.0],
    [0.0, -1.0, 0.0],
    [0.0, 0.0, 1.0],
    [0.0, 0.0, -1.0],
];
/// The side below in [`SIDES`].
pub const BELOW: usize = 3;

/// Boxes that share their axes: a place's solids, or one shuttle.
#[derive(Clone, Debug)]
struct Group {
    frame: Frame,
    /// Its own velocity, system frame (a shuttle).
    vel: V3,
    moves: bool,
    /// Middle and half extents, in the frame: those near the hull and on its
    /// line, and those it could come to on any way aside from it.
    boxes: Vec<(V3, V3)>,
    wide: Vec<(V3, V3)>,
    /// The last way to a stop among them is being flown ([`Seen::last_way`]).
    last_way: bool,
    /// The place's number in the list.
    place: usize,
}

/// The hull against the boxes of a group: every axis that can keep them apart.
struct Axes {
    /// The middle of the hull, the group's frame.
    c: V3,
    /// The axes: in the group's frame, their sizes, in the ship's frame, and
    /// the hull's half extent along each.
    l: [V3; 15],
    size: [V3; 15],
    own: [V3; 15],
    ra: [f64; 15],
    /// How well the axis is known: the sine between its two edges.
    sure: [f64; 15],
}

impl Axes {
    fn new(c: V3, ua: &[V3; 3]) -> Axes {
        let mut s = Axes {
            c,
            l: [[0.0; 3]; 15],
            size: [[0.0; 3]; 15],
            own: [[0.0; 3]; 15],
            ra: [0.0; 15],
            sure: [0.0; 15],
        };
        for e in 0..3 {
            s.l[e][e] = 1.0;
            s.sure[e] = 1.0;
            s.l[3 + e] = ua[e];
            s.sure[3 + e] = 1.0;
            // The box's own axes are the unit ones: the cross products are short.
            let u = ua[e];
            let cross = [[0.0, u[2], -u[1]], [-u[2], 0.0, u[0]], [u[1], -u[0], 0.0]];
            for (j, c) in cross.into_iter().enumerate() {
                let (i, k) = (6 + 3 * e + j, len(c));
                s.sure[i] = k;
                if k > 1e-4 {
                    s.l[i] = scale(c, 1.0 / k);
                }
            }
        }
        for i in 0..15 {
            let l = s.l[i];
            let own = [dot(ua[0], l), dot(ua[1], l), dot(ua[2], l)];
            s.size[i] = l.map(f64::abs);
            s.own[i] = own;
            s.ra[i] = (0..3).map(|k| HULL_E[k] * own[k].abs()).sum();
        }
        s
    }
    /// The signed distance of the middles along axis `k`, and the sum of the
    /// half extents.
    fn along(&self, k: usize, b: &(V3, V3)) -> (f64, f64) {
        (
            dot(sub(self.c, b.0), self.l[k]),
            self.ra[k] + dot(b.1, self.size[k]),
        )
    }
}

/// The hull as a group sees it now.
struct Seen {
    now: Axes,
    /// The velocity of the hull's middle against the group, the group's frame,
    /// and the turn of the ship, its own frame.
    v: V3,
    w: V3,
    /// While it turns: the largest half extents along the group's axes from
    /// now to each of [`TURNED`].
    worst: Option<[V3; TURNED.len()]>,
}

/// How the line of flight goes by a box: the axis on which they come to
/// overlap last and the one on which they part first, with the times.
#[derive(Clone, Copy)]
struct Pass {
    k_in: usize,
    t_in: f64,
    k_out: usize,
    t_out: f64,
}

impl Seen {
    fn new(g: &Group, ship: &Ship) -> Seen {
        let own = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]];
        let there = |e: V3| g.frame.dir_to_local(ship.q.rotate(e));
        // The middle of the hull is not the ship's origin: a turn moves it too.
        let v = add(
            g.frame.dir_to_local(sub(ship.vel, g.vel)),
            there(cross(ship.w, HULL_MID)),
        );
        let now = Axes::new(g.frame.to_local(ship.to_system(HULL_MID)), &own.map(there));
        let worst = (len(ship.w) > 0.02).then(|| {
            let mut most: V3 = [now.ra[0], now.ra[1], now.ra[2]];
            TURNED.map(|t| {
                let q = ship.q.integrate_local(ship.w, t);
                for (k, e) in own.iter().enumerate() {
                    let l = q.unrotate(g.frame.dir_to_system(*e));
                    most[k] = most[k].max(dot(HULL_E, l.map(f64::abs)));
                }
                most
            })
        });
        Seen {
            now,
            v,
            w: ship.w,
            worst,
        }
    }
    /// The gap to a box along axis `k` as a plan sees it, how fast it closes,
    /// and the side of the box's middle that the ship is on. A turn swings the
    /// corners out: along the box's own axes the ship is as wide as it will be
    /// in a second of this turn ([`TURNED`]).
    fn gap(&self, k: usize, b: &(V3, V3)) -> (f64, f64, f64) {
        let (d, r) = self.now.along(k, b);
        let side = if d >= 0.0 { 1.0 } else { -1.0 };
        let (wide, rate) = match &self.worst {
            Some(w) if k < 3 => (
                w[2][k] - self.now.ra[k],
                (w[3][k] - w[2][k]) / (TURNED[3] - TURNED[2]),
            ),
            _ => (0.0, growth(self.now.own[k], self.w).0.max(0.0)),
        };
        let u = rate - dot(self.v, self.now.l[k]) * side;
        (d * side - r - wide, u, side)
    }
    /// It can still stop before the box, along one of the box's own axes.
    fn stops(&self, b: &(V3, V3), plan: [f64; 2]) -> bool {
        (0..3).any(|k| {
            let (gap, u, _) = self.gap(k, b);
            gap > 0.0 && u <= cap(gap - STOP, plan).0 + 0.4
        })
    }
    /// The line of flight against a box widened by `pad`; none when they keep
    /// apart on some axis for good (then `Err(true)`) or stay together on all.
    /// `turning`: as wide as the turn makes it by then.
    fn pass(&self, b: &(V3, V3), pad: f64, turning: bool) -> Result<Pass, bool> {
        let slabs = |axes: &mut dyn Iterator<Item = usize>, ra: Option<&V3>| {
            let mut p = Pass {
                k_in: 0,
                t_in: f64::NEG_INFINITY,
                k_out: 0,
                t_out: f64::INFINITY,
            };
            for k in axes {
                let (d, r) = self.now.along(k, b);
                let r = r + pad + ra.map_or(0.0, |x| x[k] - self.now.ra[k]);
                let w = dot(self.v, self.now.l[k]);
                if w.abs() < 1e-6 {
                    if d.abs() >= r {
                        return Err(true);
                    }
                    continue;
                }
                let at = d * w.signum();
                let (a, z) = ((-r - at) / w.abs(), (r - at) / w.abs());
                if a > p.t_in {
                    (p.t_in, p.k_in) = (a, k);
                }
                if z < p.t_out {
                    (p.t_out, p.k_out) = (z, k);
                }
            }
            if p.t_in.is_finite() {
                Ok(p)
            } else {
                Err(false)
            }
        };
        let Some(worst) = self.worst.as_ref().filter(|_| turning) else {
            return slabs(&mut (0..15).filter(|k| self.now.sure[*k] > EDGES), None);
        };
        let t = slabs(&mut (0..3), None)?.t_in;
        let i = TURNED
            .iter()
            .position(|x| *x >= t)
            .unwrap_or(TURNED.len() - 1);
        slabs(&mut (0..3), Some(&worst[i]))
    }
    /// The axes that separate boxes now, for contacts.
    fn axes(&self) -> impl Iterator<Item = usize> + '_ {
        (0..15).filter(|k| self.now.sure[*k] > 1e-4)
    }
}

/// How fast the hull's extent along an axis (`own`, ship frame) grows when it
/// turns with `w`, m/s, and the same for each part of `w`.
fn growth(own: V3, w: V3) -> (f64, V3) {
    let mut g = [0.0; 3];
    // d(e_i)/dt = w × e_i; the extent is the sum of E_i·|e_i · l|.
    let turns = [
        [0.0, -own[2], own[1]],
        [own[2], 0.0, -own[0]],
        [-own[1], own[0], 0.0],
    ];
    for i in 0..3 {
        let rate = dot(turns[i], w);
        let sign = if own[i].abs() > 1e-4 {
            own[i].signum()
        } else {
            rate.signum()
        };
        g = mad(g, turns[i], HULL_E[i] * sign);
    }
    (dot(g, w), g)
}

/// The fastest closing speed `g` metres before the stop, and its slope: by
/// the first brake of `a` (m/s²) in the last [`SOFT_M`], by the second before.
pub fn cap(g: f64, a: [f64; 2]) -> (f64, f64) {
    if g <= 0.0 {
        return (0.0, 0.0);
    }
    let a = a.map(|x| x.max(0.3));
    let bend = a[0] / (GAIN * GAIN);
    let soft = g.min(SOFT_M.max(bend));
    if g < bend {
        return (GAIN * g, GAIN);
    }
    let v = (2.0 * (a[0] * (soft - bend * 0.5) + a[1] * (g - soft))).sqrt();
    (v, if g > soft { a[1] } else { a[0] } / v)
}

/// The way that [`cap`] needs to a stop from `v`.
fn way(v: f64, a: [f64; 2]) -> f64 {
    let a = a.map(|x| x.max(0.3));
    let bend = a[0] / (GAIN * GAIN);
    if v < GAIN * bend {
        return v / GAIN;
    }
    let soft = SOFT_M.max(bend);
    let g = v * v / (2.0 * a[0]) + bend * 0.5;
    if g < soft {
        g
    } else {
        soft + (v * v * 0.5 - a[0] * (soft - bend * 0.5)) / a[1]
    }
}

/// A half-space of accelerations, ship frame: `a·n ≥ lo`.
type Rule = (V3, f64);

/// What the ship will strike at this velocity.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Strike {
    /// Seconds until then.
    pub t: f64,
    /// The closing speed, m/s.
    pub v: f64,
}

/// A contact: the box's outward normal (system frame) and the depth, metres.
pub type Hit = (V3, f64);

#[derive(Clone, Debug, Default)]
pub struct Near {
    groups: Vec<Group>,
    /// Where, how fast and when the boxes were looked up; places' own middles
    /// and radii.
    at: V3,
    vel: V3,
    t: f64,
    known: bool,
    bounds: Vec<(V3, f64)>,
    /// Free metres on the six sides ([`SIDES`]), at most [`SIGHT`] (more: none
    /// seen); below: of the gear.
    pub free: [f64; 6],
    /// The nearest solid on any side or corner, metres.
    pub gap: f64,
    /// What the help takes from the pilot's wish now, m/s².
    pub brake: f64,
    /// The strike ahead on this line, if any.
    pub strike: Option<Strike>,
    /// The sides that touch, as bits, and when it was so last.
    pub touch: u8,
    touch_t: f64,
    /// Since when the ship has been asked to move and has not.
    stuck_t: f64,
    /// The side that the pilot asks for and that has no room (its number + 1).
    pub blocked: u8,
    /// When the instruments were told last.
    told: f64,
    /// The last free way to a stop is being flown ([`Seen::last_way`]): at once, as
    /// the brake is.
    pub last_way: bool,
    /// Scratch of [`Near::hold`].
    rules: Vec<Rule>,
    heads: Vec<(usize, usize)>,
}

impl Near {
    /// Held from two opposite sides.
    pub fn wedged(&self) -> bool {
        (0..3).any(|i| self.touch >> (2 * i) & 3 == 3)
    }
    /// For the page: 1 the help brakes, 2 wedged, 4 what it asks for has no
    /// room; the sides that touch from bit 3; the asked side's number + 1
    /// from bit 9.
    pub fn flags(&self) -> f64 {
        let bits = u32::from(self.brake > 0.6)
            + 2 * u32::from(self.wedged())
            + 4 * u32::from(self.blocked > 0)
            + 8 * u32::from(self.touch)
            + 512 * u32::from(self.blocked);
        f64::from(bits)
    }

    /// The acceleration nearest to the pilot's wish `asked` (ship frame, m/s²)
    /// that closes with nothing faster than the ship can stop. `plan` is the
    /// brake that it plans with ([`World::near_plan`]), `most` the limit of
    /// the thrusters on every axis, as of the space brake; `pad` is the place
    /// and the height of the pad that the feet are over.
    fn hold(
        &mut self,
        ship: &Ship,
        asked: V3,
        plan: [f64; 2],
        limit: f64,
        pad: Option<(usize, f64)>,
    ) -> V3 {
        self.rules.clear();
        self.heads.clear();
        let mut last: Option<(V3, f64)> = None;
        for g in self.groups.iter_mut().filter(|g| !g.moves) {
            let way = Seen::new(g, ship).last_way(&g.wide, asked, plan, limit);
            g.last_way = way.is_some_and(|w| w.1 <= 0.0);
            if let Some(w) = way
                && last.is_none_or(|l| w.1 < l.1)
            {
                last = Some(w);
            }
        }
        self.last_way = last.is_some_and(|l| l.1 < 0.5);
        let mut a = last.filter(|l| l.1 <= 0.0).map_or(asked, |l| l.0);
        // No wish of the thrusters goes beyond this: a rule past it says nothing.
        let most = 1.8 * limit + 1.0;
        let up = ship.up();
        for g in &self.groups {
            let s = Seen::new(g, ship);
            // Upright over this place: its roofs are for the gear.
            let level = !g.moves && dot(up, g.frame.y) > LAND_TILT_DEG.to_radians().cos();
            let how = How {
                plan,
                most,
                own_v: g.moves.then(|| g.frame.dir_to_local(ship.vel)),
                gear: level.then(|| pad.filter(|p| p.0 == g.place).map(|p| p.1)),
            };
            for b in &g.boxes {
                // On a way that ends clear of them all no box asks for more.
                if g.last_way && s.apart(b) {
                    continue;
                }
                let from = self.rules.len();
                if s.ways(b, &how, &mut self.rules) {
                    self.rules.truncate(from);
                } else {
                    self.heads.push((from, self.rules.len()));
                }
            }
        }
        for _ in 0..10 {
            let mut off: f64 = 0.0;
            for &(from, to) in &self.heads {
                let miss = |r: &Rule| r.1 - dot(r.0, a);
                let Some(r) =
                    (self.rules[from..to].iter()).min_by(|x, y| miss(x).total_cmp(&miss(y)))
                else {
                    continue;
                };
                let m = miss(r);
                if m > 1e-4 {
                    a = mad(a, r.0, m);
                    off = off.max(m);
                }
            }
            if off == 0.0 {
                break;
            }
            a = a.map(|x| x.clamp(-limit, limit));
        }
        if let Some((way, part)) = last {
            a = add(scale(way, 1.0 - part), scale(a, part));
        }
        self.brake = dist(a, asked);
        a
    }

    /// The turn `w` (ship frame, rad/s) without the part that would swing a
    /// corner into a solid.
    fn turn(&self, ship: &Ship, w: V3, coupled: bool, plan: [f64; 2]) -> V3 {
        let mut w = w;
        if len(w) < 1e-6 {
            return w;
        }
        let room_s = TURN_S[usize::from(!coupled)];
        for g in self.groups.iter().filter(|g| !g.moves) {
            let s = Seen::new(g, ship);
            for b in &g.boxes {
                // The axis with a gap that lets the turn go on most; in a
                // contact the shallowest one.
                let mut best: Option<(f64, V3)> = None;
                let mut deep: (f64, usize) = (f64::NEG_INFINITY, 0);
                let mut free = false;
                for k in s.axes() {
                    let (d, r) = s.now.along(k, b);
                    let gap = d.abs() - r;
                    if gap > deep.0 {
                        deep = (gap, k);
                    }
                    if gap <= 0.0 {
                        continue;
                    }
                    let (rate, part) = growth(s.now.own[k], w);
                    let over = rate - (gap - TURN_ROOM).max(0.0) / room_s;
                    if over <= 0.0 {
                        free = true;
                        break;
                    }
                    if best.is_none_or(|x| over < x.0) {
                        best = Some((over, part));
                    }
                }
                let less = if free {
                    // Nothing now; and what it flies past, too fast to stop?
                    coupled.then(|| s.swing(b, w, plan))
                } else {
                    Some(best.unwrap_or_else(|| growth(s.now.own[deep.1], w)))
                };
                if let Some((over, part)) = less.filter(|x| x.0 > 0.0) {
                    let l2 = dot(part, part);
                    if l2 > 1e-9 {
                        w = mad(w, part, -over / l2);
                    }
                }
            }
        }
        w
    }

    /// How far the hull can go along each of its sides, and the nearest gap.
    fn measure(&mut self, ship: &Ship) {
        let mut free = [f64::INFINITY; 6];
        let mut near = f64::INFINITY;
        for g in &self.groups {
            let s = Seen::new(g, ship);
            for b in &g.boxes {
                let (mut gap, mut n) = (f64::NEG_INFINITY, [0.0; 3]);
                for k in s.axes() {
                    let (d, r) = s.now.along(k, b);
                    if d.abs() - r > gap {
                        gap = d.abs() - r;
                        n = scale(s.now.own[k], if d >= 0.0 { 1.0 } else { -1.0 });
                    }
                }
                near = near.min(gap);
                if gap > SIGHT {
                    continue;
                }
                if gap <= 0.0 {
                    // It touches: no way on that side, and it hides no other.
                    for (side, f) in SIDES.iter().zip(&mut free) {
                        if dot(*side, n) < -0.7 {
                            *f = 0.0;
                        }
                    }
                    continue;
                }
                for (side, f) in SIDES.iter().zip(&mut free) {
                    if let Some(t) = s.reach(b, |k| dot(s.now.own[k], *side)) {
                        *f = f.min(t.0.max(0.0));
                    }
                }
            }
        }
        // Below: from the feet.
        free[BELOW] = (free[BELOW] - (HULL_SOLID_BOTTOM - GEAR_Y))
            .min(ship.clear)
            .max(0.0);
        self.free = free.map(|f| if f > SIGHT { f64::INFINITY } else { f });
        self.gap = near.max(0.0);
    }

    /// What the ship will strike on this line faster than it can stop.
    fn ahead(&mut self, ship: &Ship, plan: [f64; 2]) {
        self.strike = None;
        for g in &self.groups {
            let s = Seen::new(g, ship);
            for b in &g.boxes {
                let Some((t, k)) = s.reach(b, |k| dot(s.v, s.now.l[k])) else {
                    continue;
                };
                let v = dot(s.v, s.now.l[k]).abs();
                let gap = (v * t).max(0.0);
                if t > 0.0
                    && v > cap(gap - STOP, plan).0.max(1.0)
                    && self.strike.is_none_or(|x| t < x.t)
                {
                    self.strike = Some(Strike { t, v });
                }
            }
        }
    }
}

/// What the ways to keep off a box depend on, besides the box.
struct How {
    /// The brake that is planned with, and more than any thrust, m/s².
    plan: [f64; 2],
    most: f64,
    /// The ship's own velocity, when the box moves too (the group's frame).
    own_v: Option<V3>,
    /// The ship is upright over the place (its roofs are for the gear), and
    /// the height of the pad under its feet, if there is one.
    gear: Option<Option<f64>>,
}

impl Seen {
    /// The ways to keep off one box: any one of them is enough. True when the
    /// box asks for nothing.
    fn ways(&self, b: &(V3, V3), how: &How, out: &mut Vec<Rule>) -> bool {
        let now = &self.now;
        for k in (0..15).filter(|k| now.sure[*k] > EDGES) {
            let (gap, u, side) = self.gap(k, b);
            let (d, r) = now.along(k, b);
            if d.abs() - r > -SLOP {
                let away = scale(now.l[k], side);
                let (mut stop, mut touch) = (STOP, 0.0);
                if let Some(pad) = how.gear.filter(|_| away[1] > 0.7) {
                    let gear = HULL_SOLID_BOTTOM - GEAR_Y;
                    let deck = pad.is_some_and(|y| (b.0[1] + b.1[1] - y).abs() < 0.6);
                    (stop, touch) = if deck {
                        (gear, SINK_TOUCH)
                    } else {
                        (gear + OVER_ROOF, 0.0)
                    };
                }
                let (mut v, mut slope) = cap(gap - stop, how.plan);
                if k > 2 && v > SLOW {
                    (v, slope) = (SLOW, 0.0);
                }
                let mut lo = if v < touch {
                    (u - touch) / TAU
                } else {
                    (u - v) / TAU + slope * u.max(0.0)
                };
                if let Some(own) = how.own_v {
                    // A shuttle comes by itself: the ship stops, it does not flee.
                    lo = lo.min(-dot(own, away) / TAU);
                }
                if lo < -how.most {
                    return true;
                }
                out.push((scale(now.own[k], side), lo));
            }
        }
        // Past stopping, the turn is held back instead ([`Seen::swing`]).
        let p = match self.pass(b, STOP, self.stops(b, how.plan)) {
            Ok(p) => p,
            Err(apart) => return apart || out.is_empty(),
        };
        if p.t_out > 0.0 && p.t_in > p.t_out {
            // It passes by: enough that it goes on doing so.
            let (we, wx) = (dot(self.v, now.l[p.k_in]), dot(self.v, now.l[p.k_out]));
            let c = add(
                scale(now.own[p.k_in], -we.signum() * p.t_in / we.abs()),
                scale(now.own[p.k_out], wx.signum() * p.t_out / wx.abs()),
            );
            let size = len(c);
            if size > 1e-9 {
                let lo = -(p.t_in - p.t_out) / (TAU * size);
                if lo < -how.most {
                    return true;
                }
                out.push((scale(c, 1.0 / size), lo));
            }
        }
        out.is_empty()
    }

    /// The hull and a box are apart along one of the box's own axes.
    fn apart(&self, b: &(V3, V3)) -> bool {
        (0..3).any(|k| {
            let (d, r) = self.now.along(k, b);
            d.abs() >= r
        })
    }

    /// The hull, moved by `from`, goes on by `go`: the first box it meets, as a
    /// part of that way, and on which axis. By the place's own axes; what the
    /// hull is over on all of them already is left to [`Seen::ways`].
    fn meets(&self, boxes: &[(V3, V3)], from: V3, go: V3) -> Option<(f64, usize)> {
        let mut first: Option<(f64, usize)> = None;
        for b in boxes {
            let (mut t_in, mut t_out, mut axis) = (0.0_f64, 1.0_f64, 3);
            for k in 0..3 {
                let (d, r) = (self.now.c[k] + from[k] - b.0[k], self.now.ra[k] + b.1[k]);
                if go[k].abs() < 1e-6 {
                    if d.abs() >= r {
                        t_out = -1.0;
                    }
                    continue;
                }
                let p = d * go[k].signum();
                if (-r - p) / go[k].abs() > t_in {
                    (t_in, axis) = ((-r - p) / go[k].abs(), k);
                }
                t_out = t_out.min((r - p) / go[k].abs());
            }
            if t_in < t_out && first.is_none_or(|x| t_in < x.0) && self.apart(b) {
                first = Some((t_in, axis));
            }
        }
        first
    }

    /// A way to a stop that is free, from `at` (moved by so much) with `v`: along
    /// the line (3), or the motion along one axis first and then the rest. Aside
    /// from the line only where that is a small change of course, or a wall lies
    /// along the rest of it.
    fn stop(&self, boxes: &[(V3, V3)], at: V3, v: V3, plan: [f64; 2]) -> Option<usize> {
        let room = |u: f64| way(u, plan) + STOP * 0.8;
        let speed = len(v).max(1e-6);
        let Some((_, k)) = self.meets(boxes, at, scale(v, room(speed) / speed)) else {
            return Some(3);
        };
        (0..3).filter(|m| v[*m].abs() > 1e-3).find(|m| {
            let (m, u) = (*m, v[*m].abs());
            if m != k && u > ASIDE.0.max(ASIDE.1 * speed) {
                return false;
            }
            let mut rest = v;
            rest[m] = 0.0;
            let on = len(rest);
            // The faster it goes by, the more room it keeps.
            let s = room(u) + ROOM_S * on;
            let t = 2.0 * way(u, plan) / u;
            let part = |x: f64, y: f64| {
                let mut p = scale(rest, x * t);
                p[m] = y * s * v[m].signum();
                p
            };
            let (a, b) = (part(0.5, 0.75), part(1.0, 1.0));
            self.meets(boxes, at, a).is_none()
                && self.meets(boxes, add(at, a), sub(b, a)).is_none()
                && (on < 1e-3
                    || (self.meets(boxes, add(at, b), scale(rest, room(on) / on))).is_none())
        })
    }

    /// The solids of a place taken together. Each box alone lets the ship slip
    /// by it, and beside it stands the next: the hull of a ring is such a stair,
    /// and at speed the last way out closed too late. So the ship always keeps a
    /// way to a stop that is free ([`Seen::stop`]): while the pilot's wish leaves
    /// one open, it is his; then the last one is flown. The acceleration of
    /// that, ship frame, and the part that the wish still has.
    fn last_way(
        &self,
        boxes: &[(V3, V3)],
        asked: V3,
        plan: [f64; 2],
        limit: f64,
    ) -> Option<(V3, f64)> {
        let (v, speed) = (self.v, len(self.v));
        if speed < KEEP.0 || boxes.is_empty() {
            return None;
        }
        let there = |a: V3| (0..3).fold([0.0; 3], |s, i| mad(s, UNIT[i], dot(self.now.own[i], a)));
        let here = |a: V3| (0..3).fold([0.0; 3], |s, i| mad(s, self.now.own[i], a[i]));
        // With `a` for so long a way is still open.
        let open = |a: V3, t: f64| {
            let at = add(scale(v, t), scale(a, t * t * 0.5));
            self.stop(boxes, at, mad(v, a, t), plan).is_some()
        };
        let wish = there(asked);
        if open(wish, SOON.1) {
            return None;
        }
        let mut part = 0.0;
        if open(wish, SOON.0) {
            for step in [0.5, 0.25, 0.125, 0.0625] {
                if open(wish, SOON.0 + (SOON.1 - SOON.0) * (part + step)) {
                    part += step;
                }
            }
        }
        let a = match self.stop(boxes, [0.0; 3], v, plan) {
            Some(m) if m < 3 => {
                let u = v[m].abs();
                let brake = -v[m].signum() * u * cap(way(u, plan), plan).1 * 1.1;
                let mut a = wish;
                a[m] = brake;
                if !open(a, SOON.0) {
                    a = [0.0; 3];
                    a[m] = brake;
                }
                a
            }
            _ => {
                let far = way(speed, plan) + speed + STOP;
                let gap = self.meets(boxes, [0.0; 3], scale(v, far / speed));
                let (most, slope) = cap(gap.map_or(far, |x| x.0 * far) - STOP, plan);
                let need = (speed - most) / TAU + slope * speed;
                scale(v, -need.clamp(0.0, limit) / speed)
            }
        };
        let firm = (speed - KEEP.0) / (KEEP.1 - KEEP.0);
        Some((here(a), part.max(1.0 - firm)))
    }

    /// How much too fast the turn `w` widens the ship on its way past a box
    /// that it could not stop before, and the part of `w` in it.
    fn swing(&self, b: &(V3, V3), w: V3, plan: [f64; 2]) -> (f64, V3) {
        let none = (0.0, [0.0; 3]);
        if len(self.v) < 3.0 {
            return none;
        }
        if self.stops(b, plan) {
            return none;
        }
        let Ok(p) = self.pass(b, 0.0, false) else {
            return none;
        };
        if p.t_in <= 0.0 || p.t_in <= p.t_out {
            return none;
        }
        let k = p.k_out;
        let room = (p.t_in - p.t_out) * dot(self.v, self.now.l[k]).abs();
        let (rate, part) = growth(self.now.own[k], w);
        (rate - (room - STOP).max(0.0) / PASS_S, part)
    }

    /// When the hull, moving with `rate(k)` along each axis, meets the box, and
    /// the axis of the contact.
    fn reach(&self, b: &(V3, V3), rate: impl Fn(usize) -> f64) -> Option<(f64, usize)> {
        let (mut t_in, mut t_out, mut axis) = (f64::NEG_INFINITY, f64::INFINITY, 0);
        for k in self.axes() {
            let (d, r) = self.now.along(k, b);
            let w = rate(k);
            if w.abs() < 1e-9 {
                if d.abs() >= r {
                    return None;
                }
                continue;
            }
            let p = d * w.signum();
            let (a, z) = ((-r - p) / w.abs(), (r - p) / w.abs());
            if a > t_in {
                (t_in, axis) = (a, k);
            }
            t_out = t_out.min(z);
            if t_in >= t_out {
                return None;
            }
        }
        (t_out > 0.0).then_some((t_in, axis))
    }
}

impl World {
    /// Look the boxes up again when the ship has moved on: those round it, and
    /// those on its line within the way it needs to stop.
    pub(crate) fn near_look(&mut self) {
        let (s, n) = (&self.ship, &self.near);
        if n.known
            && dist(s.pos, n.at) < AGAIN.0
            && dist(s.vel, n.vel) < AGAIN.1
            && (self.t - n.t).abs() < AGAIN.2
        {
            return;
        }
        if self.near.bounds.len() != self.places.list.len() {
            let round = |p: &super::places::Place| {
                let (mut lo, mut hi) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
                for so in &p.solids {
                    for i in 0..3 {
                        lo[i] = lo[i].min(so.min[i]).min(so.max[i]);
                        hi[i] = hi[i].max(so.min[i]).max(so.max[i]);
                    }
                }
                if p.solids.is_empty() {
                    return ([0.0; 3], -1.0);
                }
                (scale(add(lo, hi), 0.5), dist(lo, hi) * 0.5)
            };
            self.near.bounds = self.places.list.iter().map(|(_, p)| round(p)).collect();
        }
        let speed = len(s.vel);
        // The way to a stop as it is planned, and a second and a half more.
        let far = self.near_plan()[1].max(2.0);
        let way = (speed * speed / (2.0 * far) + 1.5 * speed).min(20_000.0);
        let mut groups = Vec::new();
        for (i, (_, p)) in self.places.list.iter().enumerate() {
            let (mid, r) = self.near.bounds[i];
            if r < 0.0 {
                continue;
            }
            let c = p.frame.to_local(s.to_system(HULL_MID));
            if dist(c, mid) > r + way + ROUND + AGAIN.0 {
                continue;
            }
            let go = scale(p.frame.dir_to_local(norm(s.vel)), way);
            let (mut boxes, mut wide) = (Vec::new(), Vec::new());
            for so in &p.solids {
                let (mut m, mut e) = ([0.0; 3], [0.0; 3]);
                for k in 0..3 {
                    m[k] = (so.min[k] + so.max[k]) * 0.5;
                    e[k] = (so.max[k] - so.min[k]).abs() * 0.5;
                }
                let d2: f64 = (0..3)
                    .map(|k| ((c[k] - m[k]).abs() - e[k]).max(0.0).powi(2))
                    .sum();
                let near = d2 < (ROUND + AGAIN.0).powi(2);
                if near || (speed > 1.0 && crosses(c, go, m, e, 45.0)) {
                    boxes.push((m, e));
                }
                // The way is one corner of a box, the hull the other.
                let off = |k: usize| (c[k] + go[k] * 0.5 - m[k]).abs() - go[k].abs() * 0.5;
                if speed > KEEP.0 && (0..3).all(|k| off(k) < e[k] + 45.0) {
                    wide.push((m, e));
                }
            }
            if !boxes.is_empty() {
                groups.push(Group {
                    frame: p.frame.clone(),
                    vel: [0.0; 3],
                    moves: false,
                    boxes,
                    wide,
                    last_way: false,
                    place: i,
                });
            }
        }
        self.near.groups = groups;
        self.near.at = s.pos;
        self.near.vel = s.vel;
        self.near.t = self.t;
        self.near.known = true;
    }

    /// The shuttles near the ship, where they are now.
    pub(crate) fn near_shuttles(&mut self) {
        self.near.groups.retain(|g| !g.moves);
        self.near_hulls(260.0 + len(self.ship.vel) * 4.0);
        let Some((place, frame)) = self.atc.berths.first().and_then(|b| {
            let i = self.places.index(&b.place)?;
            Some((i, self.places.list[i].1.frame.clone()))
        }) else {
            return;
        };
        let reach = 260.0 + len(self.ship.vel) * 4.0;
        if dist(self.ship.pos, frame.origin) > 3_000.0 + reach {
            return;
        }
        let at = frame.to_local(self.ship.pos);
        for i in 0..SHUTTLES {
            let (p, dir) = self.atc.shuttle(i, self.t);
            if dist(p, at) > reach {
                continue;
            }
            let side = norm(cross(dir, [0.0, 1.0, 0.0]));
            let own = Frame {
                origin: frame.to_system(p),
                x: frame.dir_to_system(side),
                y: frame.dir_to_system(cross(side, dir)),
                z: frame.dir_to_system(scale(dir, -1.0)),
            };
            self.near.groups.push(Group {
                vel: scale(own.z, -SHUTTLE_SPEED),
                frame: own,
                moves: true,
                boxes: vec![([0.0; 3], SHUTTLE_HALF)],
                wide: Vec::new(),
                last_way: false,
                place,
            });
        }
    }

    /// The hulls of the port near the ship (`hangars.rs`), where they are now.
    fn near_hulls(&mut self, reach: f64) {
        if !self.hangar.on {
            return;
        }
        let Some(place) = self.places.index(&self.hangar.plan.place) else {
            return;
        };
        let frame = self.places.list[place].1.frame.clone();
        if dist(self.ship.pos, frame.origin) > 14_000.0 {
            return;
        }
        for (_, p, q, half, vel) in self.hangar.aloft() {
            let at = frame.to_system(p);
            if dist(at, self.ship.pos) > reach {
                continue;
            }
            let axis = |v: V3| frame.dir_to_system(q.rotate(v));
            let own = Frame {
                origin: at,
                x: axis([1.0, 0.0, 0.0]),
                y: axis([0.0, 1.0, 0.0]),
                z: axis([0.0, 0.0, 1.0]),
            };
            self.near.groups.push(Group {
                vel: frame.dir_to_system(vel),
                frame: own,
                moves: true,
                boxes: vec![([0.0; 3], half)],
                wide: Vec::new(),
                last_way: false,
                place,
            });
        }
    }

    /// The pad right under the feet: its place and its height there.
    fn near_pad(&self) -> Option<(usize, f64)> {
        let (place, pad) = self.ship.over?;
        let p = &self.places.list[place].1;
        let pad = p.pads.get(pad)?;
        let feet = GEAR.iter().any(|f| {
            let l = p.frame.to_local(self.ship.to_system(*f));
            (l[0] - pad.center[0]).abs() <= pad.size[0] * 0.5 + 0.2
                && (l[2] - pad.center[2]).abs() <= pad.size[1] * 0.5 + 0.2
        });
        feet.then_some((place, pad.center[1]))
    }

    /// The pilot's wish in coupled flight, held off everything near.
    pub(crate) fn near_hold(&mut self, asked: V3, limit: f64) -> V3 {
        let (pad, plan) = (self.near_pad(), self.near_plan());
        self.near.hold(&self.ship, asked, plan, limit, pad)
    }

    /// The turn that the walls leave.
    pub(crate) fn near_turn(&self, w: V3, coupled: bool) -> V3 {
        self.near.turn(&self.ship, w, coupled, self.near_plan())
    }

    /// The boxes that the hull is in now.
    pub(crate) fn near_hits(&self) -> Vec<Hit> {
        let mut hits: Vec<(V3, f64, usize, usize)> = Vec::new();
        for (i, g) in self.near.groups.iter().enumerate().filter(|g| !g.1.moves) {
            let s = Seen::new(g, &self.ship);
            for (j, b) in g.boxes.iter().enumerate() {
                let mut best: Option<(f64, V3)> = None;
                for k in s.axes() {
                    let (d, r) = s.now.along(k, b);
                    let over = r - d.abs();
                    if over <= 0.0 {
                        best = None;
                        break;
                    }
                    if best.is_none_or(|x| over < x.0 - 1e-9) {
                        best = Some((over, scale(s.now.l[k], if d >= 0.0 { 1.0 } else { -1.0 })));
                    }
                }
                if let Some((depth, n)) = best {
                    hits.push((n, depth, i, j));
                }
            }
        }
        // A seam between two boxes of one wall is no edge to strike: a contact
        // that is as shallow along its neighbour's normal takes that normal.
        let copy = hits.clone();
        for h in &mut hits {
            for o in copy.iter().filter(|o| o.2 == h.2 && dot(o.0, h.0) < 0.9) {
                let g = &self.near.groups[h.2];
                let b = &g.boxes[h.3];
                let c = g.frame.to_local(self.ship.to_system(HULL_MID));
                let own = self.ship.q.unrotate(g.frame.dir_to_system(o.0));
                let r = dot(HULL_E, own.map(f64::abs)) + dot(b.1, o.0.map(f64::abs));
                let over = r - dot(sub(c, b.0), o.0);
                if over > 0.0 && over < o.1 + 0.05 && h.1 < 0.5 {
                    (h.0, h.1) = (o.0, over);
                    break;
                }
            }
        }
        hits.iter()
            .map(|h| (self.near.groups[h.2].frame.dir_to_system(h.0), h.1))
            .collect()
    }

    /// The sides of the hull that these contacts are on.
    pub(crate) fn near_touched(&mut self, hits: &[Hit]) {
        if hits.is_empty() {
            if self.t - self.near.touch_t > 0.25 {
                self.near.touch = 0;
            }
            return;
        }
        if self.t - self.near.touch_t > 0.25 {
            self.near.touch = 0;
        }
        for (n, _) in hits {
            let l = self.ship.q.unrotate(*n);
            for (i, side) in SIDES.iter().enumerate() {
                if dot(l, *side) < -0.7 {
                    self.near.touch |= 1 << i;
                }
            }
        }
        self.near.touch_t = self.t;
    }

    /// After a frame of flight (or once in a while on the ground): what the
    /// instruments show.
    pub(crate) fn near_tell(&mut self, input: &Input) {
        self.near.told = self.t;
        self.near.measure(&self.ship);
        // The help rides its own plan, so with it only what no thrust stops is
        // a strike; without it the pilot hears of it in time to do the same.
        let able = if input.coupled {
            self.near_sure()
        } else {
            self.near_plan()
        };
        self.near.ahead(&self.ship, able);
        // Asked to move, and nothing moves: which side is it.
        let t = input.thrust;
        let still = len(self.ship.vel) < 0.25;
        let side = (0..6)
            .filter(|i| dot(t, SIDES[*i]) > 0.3 && self.near.free[*i] < STOP + 0.35)
            .max_by(|a, b| dot(t, SIDES[*a]).total_cmp(&dot(t, SIDES[*b])));
        match side.filter(|_| still && self.ship.mode != Mode::Landed) {
            Some(i) => {
                if self.t - self.near.stuck_t > STUCK_S {
                    self.near.blocked = i as u8 + 1;
                }
            }
            None => {
                self.near.stuck_t = self.t;
                self.near.blocked = 0;
            }
        }
    }

    /// The same for a ship that stands: twice a second, or when it was moved.
    pub(crate) fn near_stand(&mut self, input: &Input) {
        if (self.t - self.near.told).abs() < 0.5 && dist(self.ship.pos, self.near.at) < 0.5 {
            return;
        }
        self.near.known = false;
        self.near_look();
        self.near.touch = 0;
        self.near.brake = 0.0;
        self.near_tell(input);
    }

    /// The thrust the ship is sure of, m/s²: on its weakest side, and of the
    /// main engine. Without the boost: it may end on the way.
    pub(crate) fn near_sure(&self) -> [f64; 2] {
        let f = self.ship.thrust_factor()
            * self.systems.gain(false)
            * self.forge_bonus("ship", "thrust");
        [A_SIDE * f * self.ship.manoeuvre(), A_MAIN * f]
    }

    /// The brake that the help plans with, near and far.
    pub(crate) fn near_plan(&self) -> [f64; 2] {
        let sure = self.near_sure();
        [SHARE[0] * sure[0], SHARE[1] * sure[1]]
    }
}

/// Does the way `go` from `c` pass within `pad` metres of a box?
fn crosses(c: V3, go: V3, m: V3, e: V3, pad: f64) -> bool {
    let (mut t0, mut t1): (f64, f64) = (0.0, 1.0);
    for i in 0..3 {
        let (d, r) = (c[i] - m[i], e[i] + pad);
        if go[i].abs() < 1e-9 {
            if d.abs() > r {
                return false;
            }
            continue;
        }
        let (a, b) = ((-r - d) / go[i], (r - d) / go[i]);
        t0 = t0.max(a.min(b));
        t1 = t1.min(a.max(b));
        if t0 > t1 {
            return false;
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_cap_is_a_stop_in_time() {
        // Flown exactly, the cap ends at zero at the line within the plan.
        let a = [9.0, 22.0];
        let (mut g, mut t, mut hardest) = (400.0, 0.0, 0.0_f64);
        let mut v = cap(g, a).0;
        while v > 0.01 && t < 60.0 {
            let dt = 1.0 / 240.0;
            g -= v * dt;
            let now = cap(g, a).0;
            hardest = hardest.max((v - now) / dt);
            v = now;
            t += dt;
        }
        assert!((0.0..0.05).contains(&g), "{g}");
        assert!(hardest < a[1] * 1.02, "{hardest}");
        for g in [0.7, 5.0, 21.0, 60.0, 900.0] {
            let back = way(cap(g, a).0, a);
            assert!((back - g).abs() < 1e-6 * g, "{g} m: {back}");
        }
        assert!(t < 15.0, "{t}");
    }

    #[test]
    fn a_turn_swings_the_corners_out_and_back() {
        // Along the ship's own side both ways of the yaw widen it by the nose.
        let side = [1.0, 0.0, 0.0];
        for w in [1.0, -1.0] {
            let (rate, part) = growth(side, [0.0, w, 0.0]);
            assert!((rate - HULL_E[2]).abs() < 1e-9, "{rate}");
            assert!((part[1] * w - HULL_E[2]).abs() < 1e-9);
        }
        // At 45° one way widens and the other narrows, by the difference.
        let l = norm([1.0, 0.0, 1.0]);
        let (a, _) = growth(l, [0.0, 1.0, 0.0]);
        let (b, _) = growth(l, [0.0, -1.0, 0.0]);
        assert!((a + b).abs() < 1e-9 && a.abs() > 2.0, "{a} {b}");
        // And it is the derivative of the extent.
        let extent = |q: f64| {
            let (s, c) = q.sin_cos();
            // The ship turned by q about y sees the axis turned back.
            let own = [l[0] * c - l[2] * s, 0.0, l[0] * s + l[2] * c];
            (0..3).map(|i| HULL_E[i] * f64::abs(own[i])).sum::<f64>()
        };
        let d = (extent(1e-6) - extent(-1e-6)) / 2e-6;
        assert!((d - a).abs() < 1e-3, "{d} {a}");
    }
}
