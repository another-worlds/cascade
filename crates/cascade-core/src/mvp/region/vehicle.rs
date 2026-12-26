//! Ground vehicles: driving, damage, energy and cargo cells.
//!
//! A vehicle that somebody steers by hand is a rigid body on springs: every
//! wheel feels the ground under it, a spring and a damper carry the body, the
//! tyre holds it sideways up to its grip and drives or brakes it along. On
//! the moon the weight alone (1.62 m/s²) would hold nothing, so the wheels'
//! hubs pull the body to the ground ([`CLAMP`], a magnetic clamp in the
//! civilisation's machines); in the air it lets go and the vehicle floats as
//! everything does here. Every number of a kind is in the data (`vehicles`).
//!
//! A vehicle that drives itself (trucks of the network, patrols, raiders)
//! follows a line of points ([`World::fleet_go`]): its front axle runs along
//! the line, the rear one follows as a trailer does, the speed is what the
//! bends, the way ahead and its order allow.
//!
//! Damage is an event with a cause: a hit, a bump, a hard landing; it takes
//! the hull and the part that was struck. Crates stand in the cargo cells as
//! `Loc::Car` of the economy's items.
use super::super::World;
use super::super::economy::{Loc, Res, SCU};
use super::super::math::{Quat, V3, add, cross, dist, dot, len, mad, norm, scale, sub};
use super::super::places::{Frame, Places};
use super::super::terrain::{MOON, MOON_CENTER, R_M, Terrain};
use super::Region;
use super::data::VehicleDef;
use super::person::Surface;
use super::roads::{Route, smooth_line};
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::f64::consts::{PI, TAU};

pub(crate) mod able;
#[cfg(test)]
mod every;
mod manners;
#[cfg(test)]
mod through;
use manners::Round;

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["rover", "truck", "apc"];
/// Numbers of one vehicle in [`World::vehicles_array`].
pub const STRIDE: usize = 24;
/// The pull of the wheels' clamp to the ground, m/s².
pub const CLAMP: f64 = 5.6;
/// The moon's gravity, m/s².
pub const G: f64 = 1.62;
/// Physics runs at least this often, seconds.
const H: f64 = 1.0 / 120.0;
/// The natural frequency of the springs, 1/s² (1.5 Hz), and their damping.
const SPRING: f64 = 92.0;
const DAMP: f64 = 9.5;
/// The springs go out this far beyond the standing height, and meet the
/// rubber stops this far in, metres.
const DROOP: f64 = 0.14;
const STOP: f64 = 0.15;
/// A person gets in from this far of the seat's door, metres.
pub const DOOR: f64 = 3.2;
/// Vehicles farther than this from the person move in larger steps, metres.
const NEAR: f64 = 450.0;
/// Into a dock the rear wheels take two thirds of what the body is askew in
/// this way, metres.
const SQUARE: f64 = 1.8;

/// A wheel.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct Wheel {
    /// The spring's travel from the standing height, + into the body.
    pub x: f64,
    pub contact: bool,
    pub slip: bool,
}

/// The line a vehicle follows by itself.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Go {
    pub pts: Vec<[f64; 2]>,
    pub s: Vec<f64>,
    /// The highest speed at each point (bends, the stop at the end).
    pub v: Vec<f64>,
    /// How far the front axle is along the line.
    pub at: f64,
    pub v_max: f64,
    /// Told to stand.
    pub hold: bool,
    /// Seconds it has waited for something in its way.
    pub blocked: f64,
    /// Seconds it has not come on, though it wants to: another one who drives
    /// himself is in its way and waits for it too.
    pub jam: f64,
    /// Seconds it stands to let another one go first.
    pub gives: f64,
    /// Who is in its way now, by fleet number.
    pub by: Option<usize>,
    /// Where roads meet, the crossing it has entered (its middle).
    pub zone: Option<[f64; 2]>,
    /// Whose body it has touched with a corner, where that one stood then and
    /// where it stood itself: he is in its way as long as both stand there.
    pub touch: Option<(usize, [f64; 2], [f64; 2])>,
    /// Whom it shoves off the road: one that nobody drives, a wreck.
    pub shoves: Option<usize>,
    /// Told to stand, it rolls so many metres to the right of its lane first.
    pub off: f64,
    /// The last metres on which the rear wheels steer too, so that it stands
    /// straight at the end (0: only the front ones steer).
    pub square: f64,
    /// Metres to the right of the line: it makes room for one who comes
    /// head-on, or goes round one who stands.
    pub aside: f64,
    /// Whom it goes round now.
    pub round: Option<Round>,
    /// It turns round after so many metres; before them it lets everybody
    /// pass, for so many seconds until now.
    pub turn: f64,
    pub lets: f64,
    /// Metres it still goes backwards along its own heading: the line begins
    /// there.
    pub back: f64,
    /// Seconds it still stands there, while somebody is before it.
    pub rest: f64,
    /// Seconds it still pushes its way out of a knot, side against side.
    pub pushes: f64,
}

/// A quaternion that is the identity by default.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rot(pub Quat);
impl Default for Rot {
    fn default() -> Self {
        Rot(Quat::IDENTITY)
    }
}

/// A vehicle.
#[derive(Clone, Debug, Default)]
pub struct Car {
    pub id: String,
    pub kind: String,
    pub livery: String,
    /// `player`, `garage`, a node's or an organisation's id.
    pub owner: String,
    pub name: String,
    /// Its transponder is off: it does not say its name (voice.rs).
    pub silent: bool,
    /// The middle of the wheels' ground, system frame.
    pub pos: V3,
    pub q: Rot,
    pub vel: V3,
    /// Angular velocity, vehicle-local, rad/s.
    pub w: V3,
    pub wheels: Vec<Wheel>,
    pub steer: f64,
    pub turn: f64,
    pub engine: bool,
    pub lights: bool,
    pub siren: bool,
    pub braking: bool,
    pub horn_until: f64,
    pub energy: f64,
    pub hull: i64,
    /// Health of the serviceable parts, 0…100.
    pub parts: BTreeMap<String, i64>,
    pub wreck: bool,
    pub locked: bool,
    /// Rented to the player.
    pub rented: bool,
    /// Who sits in each seat: "" nobody, "player", or an NPC's label.
    pub seats: Vec<String>,
    /// What the cells carry as goods without an item (the network's trucks).
    pub load: Vec<Option<String>>,
    /// Yaw (+ left) and pitch of the turret, radians.
    pub turret: [f64; 2],
    pub heat: f64,
    /// Of the drive, 0…100; at a hundred it saves itself.
    pub temp: f64,
    pub hot: bool,
    /// Seconds it has stood because a machine of its own does not work.
    pub ails: f64,
    pub next_shot: f64,
    pub shots: u64,
    pub go: Option<Go>,
    /// Speed forward, m/s.
    pub v: f64,
    pub on_road: bool,
    /// How well the clamp holds, 0…1.
    pub hold: f64,
    /// Seconds at rest.
    pub still: f64,
    /// Not in the world now (a spare of the pool).
    pub hidden: bool,
    /// Charging at a post: the node that sells.
    pub charging: Option<String>,
    pub(crate) lag: f64,
    pub(crate) last_a: f64,
}

impl Car {
    pub fn fwd(&self) -> V3 {
        self.q.0.rotate([0.0, 0.0, -1.0])
    }
    pub fn up(&self) -> V3 {
        self.q.0.rotate([0.0, 1.0, 0.0])
    }
    pub fn right(&self) -> V3 {
        self.q.0.rotate([1.0, 0.0, 0.0])
    }
    pub fn to_system(&self, l: V3) -> V3 {
        add(self.pos, self.q.0.rotate(l))
    }
    pub fn to_local(&self, p: V3) -> V3 {
        self.q.0.unrotate(sub(p, self.pos))
    }
    pub fn speed(&self) -> f64 {
        dot(self.vel, self.fwd())
    }
    pub fn part(&self, id: &str) -> i64 {
        self.parts.get(id).copied().unwrap_or(100)
    }
    pub fn driver(&self) -> &str {
        self.seats.first().map_or("", String::as_str)
    }
}

/// The driver's hands and feet.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Drive {
    pub throttle: f64,
    /// + right.
    pub steer: f64,
    pub brake: f64,
    pub boost: bool,
    pub turret: [f64; 2],
    pub hand: bool,
    /// The gunner's trigger (the shots are `squads.rs`'s).
    pub fire: bool,
}

/// Every vehicle.
#[derive(Clone, Debug, Default)]
pub struct Fleet {
    pub cars: Vec<Car>,
    /// The player's vehicle and seat.
    pub player: Option<(usize, usize)>,
    pub drive: Drive,
}

/// The serviceable parts of a kind: every one is a mechanism of its own
/// ([`super::nodes`]).
pub(crate) fn part_names(d: &VehicleDef) -> Vec<&'static str> {
    let mut v = vec!["wheel_fl", "wheel_fr"];
    if d.wheels.len() == 6 {
        v.extend(["wheel_ml", "wheel_mr"]);
    }
    v.extend([
        "wheel_rl", "wheel_rr", "battery", "motor", "computer", "cooler", "steer",
    ]);
    if d.turret.is_some() {
        v.push("gun");
    }
    v
}

/// The part of a wheel by its number.
fn wheel_part(n: usize, i: usize) -> &'static str {
    match (n, i) {
        (_, 0) => "wheel_fl",
        (_, 1) => "wheel_fr",
        (6, 2) => "wheel_ml",
        (6, 3) => "wheel_mr",
        (_, k) if k % 2 == 0 => "wheel_rl",
        _ => "wheel_rr",
    }
}

fn new_car(r: &Region, id: &str, kind: &str, livery: &str, owner: &str) -> Option<Car> {
    let d = r.data.vehicles.get(kind)?;
    Some(Car {
        id: id.into(),
        kind: kind.into(),
        livery: livery.into(),
        owner: owner.into(),
        name: d.name.clone(),
        wheels: vec![Wheel::default(); d.wheels.len()],
        energy: 100.0,
        hull: d.hull,
        parts: part_names(d).into_iter().map(|p| (p.into(), 100)).collect(),
        seats: vec![String::new(); d.seats.len()],
        load: vec![None; d.cells.len()],
        ..Car::default()
    })
}

impl Fleet {
    pub fn new(r: &Region, places: &Places, terrain: &Terrain) -> Fleet {
        let mut f = Fleet::default();
        let stand = |c: &mut Car, x: f64, z: f64, yaw: f64| {
            c.pos = r.geo.point(terrain, x, z, 0.0);
            c.q = Rot(r.geo.level(x, z, yaw));
        };
        for p in &r.data.parked {
            let Some(mut c) = new_car(r, &p.id, &p.kind, &p.livery, &p.owner) else {
                continue;
            };
            let spot = places.get(&p.place).and_then(|pl| {
                let s = pl
                    .spots
                    .iter()
                    .find(|s| s["id"].as_str() == Some(p.spot.as_str()))?;
                Some((pl, s))
            });
            match spot {
                Some((pl, s)) => {
                    let at = super::local3(&s["pos"]).unwrap_or_default();
                    let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians();
                    c.pos = pl.frame.to_system(at);
                    let b = Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z);
                    c.q = Rot(b.compose(Quat::axis_angle([0.0, 1.0, 0.0], yaw)));
                }
                None => {
                    // The place has no such spot (yet): beside its gate.
                    let node = r.data.nodes.iter().find(|n| n.place == p.place);
                    let part = r.data.subplaces.iter().find(|s| s.id == p.place);
                    let gate = node
                        .map(|n| n.gate)
                        .or_else(|| part.map(|s| s.gate.unwrap_or(s.pos)))
                        .unwrap_or([0.0, 700.0]);
                    let k = f.cars.len() as f64;
                    stand(&mut c, gate[0] + 9.0 + 5.0 * (k % 3.0), gate[1], 0.0);
                }
            }
            c.locked = matches!(p.owner.as_str(), "garage" | "garrison" | "prison");
            f.cars.push(c);
        }
        // The network's trucks wait out of the world until `net` sends them.
        let main: Vec<_> = r
            .data
            .nodes
            .iter()
            .filter(|n| !n.hidden && !n.captured)
            .collect();
        for k in 0..r.data.traffic.trucks {
            if main.is_empty() {
                break;
            }
            let n = main[(k + 1) % main.len()];
            let livery = if k < r.data.traffic.tankers {
                "water"
            } else {
                "cargo"
            };
            let id = format!("tr{}", k + 1);
            let Some(mut c) = new_car(r, &id, "truck", livery, "pereval") else {
                break;
            };
            c.name = format!("Вол № {}", k + 1);
            stand(&mut c, n.gate[0], n.gate[1], n.yaw.to_radians());
            c.hidden = true;
            f.cars.push(c);
        }
        // Spares for raids and patrols, so that the page has their models.
        for (id, kind, livery, owner) in [
            ("sp_buggy1", "buggy", "rust", "raiders"),
            ("sp_buggy2", "buggy", "rust", "raiders"),
            ("sp_buggy3", "buggy", "rust", "raiders"),
            ("sp_buggy4", "buggy", "rust", "raiders"),
            ("sp_apc1", "apc", "patrol", "garrison"),
            ("sp_apc2", "apc", "patrol", "garrison"),
            ("sp_apc3", "apc", "patrol", "garrison"),
            ("sp_apc4", "apc", "patrol", "garrison"),
            ("sp_rover1", "rover", "guard", "prison"),
            ("sp_truck1", "truck", "cargo", "pereval"),
            ("sp_truck2", "truck", "cargo", "pereval"),
            // The burnt one of the ambush on the convoy.
            ("sp_truck3", "truck", "cargo", "pereval"),
        ] {
            if let Some(mut c) = new_car(r, id, kind, livery, owner) {
                stand(&mut c, 0.0, 900.0, 0.0);
                c.hidden = true;
                f.cars.push(c);
            }
        }
        f
    }
}

type P2 = [f64; 2];

/// Two rectangles in a plane, each `(centre, unit axes, half sizes)`. The way
/// out of `b` for `a` (a unit direction and a depth), or `None`.
fn overlap(a: (P2, [P2; 2], P2), b: (P2, [P2; 2], P2)) -> Option<(P2, f64)> {
    let d = [a.0[0] - b.0[0], a.0[1] - b.0[1]];
    let dt = |p: P2, q: P2| p[0] * q[0] + p[1] * q[1];
    let mut best: Option<(P2, f64)> = None;
    for n in [a.1[0], a.1[1], b.1[0], b.1[1]] {
        let ra = a.2[0] * dt(a.1[0], n).abs() + a.2[1] * dt(a.1[1], n).abs();
        let rb = b.2[0] * dt(b.1[0], n).abs() + b.2[1] * dt(b.1[1], n).abs();
        let c = dt(d, n);
        let depth = ra + rb - c.abs();
        if depth <= 0.0 {
            return None;
        }
        if best.is_none_or(|x| depth < x.1) {
            let s = if c < 0.0 { -1.0 } else { 1.0 };
            best = Some(([n[0] * s, n[1] * s], depth));
        }
    }
    best
}

/// What a vehicle can touch near it this tick.
struct Near {
    frame: Frame,
    /// Floors: min x, min z, max x, max z, y.
    floors: Vec<[f64; 5]>,
    /// Boxes: min, max.
    solids: Vec<(V3, V3)>,
}

/// What happened to a vehicle during a tick: damage points, where, why.
type Blow = (i64, V3, &'static str);

/// A line that ends beside the road and not in the lane: `short` metres before
/// its end, `off` metres to the right.
pub(crate) fn pulls_off(pts: &[P2], short: f64, off: f64) -> Vec<P2> {
    let s = manners::marks(pts);
    let end = s.last().copied().unwrap_or(0.0) - short;
    let mut out = Vec::new();
    for (k, p) in pts.iter().enumerate() {
        if s[k] > end {
            break;
        }
        let (a, b) = (pts[k.saturating_sub(1)], pts[(k + 1).min(pts.len() - 1)]);
        let w = unit2([b[0] - a[0], b[1] - a[1]]);
        let t = ((s[k] - end + 26.0) / 22.0).clamp(0.0, 1.0);
        let m = off * t * t * (3.0 - 2.0 * t);
        out.push([p[0] - w[1] * m, p[1] + w[0] * m]);
    }
    out
}

/// An angle between −π and π.
fn wrap(mut a: f64) -> f64 {
    while a > PI {
        a -= TAU;
    }
    while a < -PI {
        a += TAU;
    }
    a
}

impl World {
    // ----- calls of the other parts -----

    pub(crate) fn fleet_index(&self, id: &str) -> Option<usize> {
        self.region.fleet.cars.iter().position(|c| c.id == id)
    }

    pub(crate) fn fleet_def(&self, i: usize) -> Option<&VehicleDef> {
        let c = self.region.fleet.cars.get(i)?;
        self.region.data.vehicles.get(&c.kind)
    }

    /// The district coordinates and the yaw of a vehicle.
    pub(crate) fn fleet_at(&self, i: usize) -> ([f64; 2], f64) {
        let c = &self.region.fleet.cars[i];
        let xz = self.region.geo.xz(c.pos);
        let (e, _, s) = self.region.geo.axes(xz[0], xz[1]);
        let f = c.fwd();
        (xz, (-dot(f, e)).atan2(-dot(f, s)))
    }

    /// Stand a vehicle at a point of the district, at rest.
    pub(crate) fn fleet_place(&mut self, i: usize, x: f64, z: f64, yaw: f64) {
        let ground = self.region.geo.point(&self.terrain, x, z, 0.6);
        let s = self.surface_under(ground, 0.3);
        let q = self.region.geo.level(x, z, yaw);
        let c = &mut self.region.fleet.cars[i];
        c.pos = s.pos;
        c.q = Rot(q);
        c.vel = [0.0; 3];
        c.w = [0.0; 3];
        c.v = 0.0;
        c.steer = 0.0;
        c.go = None;
        c.still = 0.0;
        c.hold = 1.0;
        for w in c.wheels.iter_mut() {
            *w = Wheel {
                contact: true,
                ..Wheel::default()
            };
        }
    }

    /// Bring a vehicle into the world: a hidden spare of this kind first, a
    /// new one when there is none. Its number.
    pub(crate) fn fleet_spawn(
        &mut self,
        kind: &str,
        livery: &str,
        owner: &str,
        x: f64,
        z: f64,
        yaw: f64,
    ) -> usize {
        let spare = self
            .region
            .fleet
            .cars
            .iter()
            .enumerate()
            // One of the column's is still told of by its number.
            .filter(|(k, _)| !self.region.squads.convoy.trucks.contains(k))
            .find(|(_, c)| c.hidden && c.kind == kind && c.id.starts_with("sp_"))
            .map(|(k, _)| k);
        let id = match spare {
            Some(i) => self.region.fleet.cars[i].id.clone(),
            None => format!("nv{}", self.region.fleet.cars.len()),
        };
        let car = new_car(&self.region, &id, kind, livery, owner).unwrap_or_default();
        let i = match spare {
            Some(i) => {
                self.region.fleet.cars[i] = car;
                i
            }
            None => {
                self.region.fleet.cars.push(car);
                self.region.fleet.cars.len() - 1
            }
        };
        // Nobody comes into the world inside another one: a little farther
        // along then, or back.
        let (f, d) = ([-yaw.sin(), -yaw.cos()], self.fleet_def(i).cloned());
        let at = [0.0, 1.0, -1.0, 2.0, -2.0, 3.0, -3.0]
            .map(|k| [x + f[0] * 6.0 * k, z + f[1] * 6.0 * k]);
        let free = |p: &P2| (d.as_ref()).is_none_or(|d| self.fleet_free_at(i, d, (*p, yaw)));
        let at = at.into_iter().find(free).unwrap_or([x, z]);
        self.fleet_place(i, at[0], at[1], yaw);
        i
    }

    /// Take a vehicle out of the world (when nobody looks).
    pub(crate) fn fleet_hide(&mut self, i: usize) {
        if self.region.fleet.player.is_some_and(|p| p.0 == i) {
            return;
        }
        self.diag_fall(i);
        let c = &mut self.region.fleet.cars[i];
        c.hidden = true;
        c.go = None;
        c.v = 0.0;
        c.vel = [0.0; 3];
    }

    /// The lane of a route (right of its middle) as points for
    /// [`World::fleet_go`].
    pub(crate) fn fleet_lane(&self, route: &Route) -> Vec<[f64; 2]> {
        self.region.roads.lane(route)
    }

    /// Send a vehicle along a line of district points (from where it stands,
    /// forward only) with at most `v_max` m/s; it stops at the end.
    pub(crate) fn fleet_go(&mut self, i: usize, pts: &[[f64; 2]], v_max: f64) {
        self.fleet_go_back(i, pts, v_max, 0.0);
    }

    /// The same, after `back` metres backwards along its own heading.
    pub(crate) fn fleet_go_back(&mut self, i: usize, pts: &[[f64; 2]], v_max: f64, back: f64) {
        let (at, yaw) = self.fleet_at(i);
        let Some(d) = self.fleet_def(i) else { return };
        let half = wheelbase(d) * 0.5;
        let brake = (d.brake * 0.4).min(3.0);
        // Back the way it came: first it turns round.
        let round = self.fleet_turn(i, pts).filter(|_| back <= 0.0);
        let (pts, turn, back) = round
            .as_ref()
            .map_or((pts, 0.0, back), |t| (&t.line[..], t.at, t.back));
        // The front axle starts where it is now, or so far behind.
        let f = [-yaw.sin(), -yaw.cos()];
        let nose = [at[0] + f[0] * (half - back), at[1] + f[1] * (half - back)];
        let mut line: Vec<[f64; 2]> = vec![nose];
        for p in pts {
            let l = line[line.len() - 1];
            let far = (p[0] - l[0]).hypot(p[1] - l[1]);
            // Points behind the nose at the start are already passed.
            let ahead = (p[0] - nose[0]) * f[0] + (p[1] - nose[1]) * f[1];
            if far < 0.8 || (line.len() == 1 && far < 25.0 && ahead < 0.5) {
                continue;
            }
            line.push(*p);
        }
        if line.len() < 2 {
            let c = &mut self.region.fleet.cars[i];
            c.go = None;
            c.v = 0.0;
            return;
        }
        let line = smooth_line(&line, 2.0);
        let s = manners::marks(&line);
        // Speeds: what the bends allow, then what the brakes can reach.
        let n = line.len();
        let mut v = vec![v_max; n];
        for (k, v) in v.iter_mut().enumerate() {
            let (a, b) = (k.saturating_sub(3), (k + 3).min(n - 1));
            if b - a < 2 {
                continue;
            }
            let m = usize::midpoint(a, b);
            let h1 = (line[m][0] - line[a][0]).atan2(line[m][1] - line[a][1]);
            let h2 = (line[b][0] - line[m][0]).atan2(line[b][1] - line[m][1]);
            let curve = wrap(h2 - h1).abs() / ((s[b] - s[a]) * 0.5).max(0.5);
            if curve > 1e-4 {
                *v = v.min((2.4 / curve).sqrt().max(2.2));
            }
        }
        v[n - 1] = 0.0;
        for k in (0..n - 1).rev() {
            v[k] = v[k].min((v[k + 1] * v[k + 1] + 2.0 * brake * (s[k + 1] - s[k])).sqrt());
        }
        let c = &mut self.region.fleet.cars[i];
        c.engine = true;
        c.still = 0.0;
        c.go = Some(Go {
            pts: line,
            s,
            v,
            v_max,
            turn,
            back,
            ..Go::default()
        });
    }

    /// On the last `m` metres of its line the rear wheels steer too: it
    /// stands straight in a dock after a tight turn.
    pub(crate) fn fleet_square(&mut self, i: usize, m: f64) {
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.square = m;
        }
    }

    /// Stand (true) or go on (false) along its line.
    pub(crate) fn fleet_halt(&mut self, i: usize, hold: bool) {
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.hold = hold;
        }
    }

    /// The same, but off the lane: so many metres to the right, where there is
    /// room beside the road.
    pub(crate) fn fleet_shoulder(&mut self, i: usize, off: f64) {
        self.fleet_halt(i, true);
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.off = off;
        }
    }

    /// Metres left on its line; `None` when it has no order or has arrived.
    pub(crate) fn fleet_left(&self, i: usize) -> Option<f64> {
        let g = self.region.fleet.cars.get(i)?.go.as_ref()?;
        Some((g.s.last().copied().unwrap_or(0.0) - g.at).max(0.0))
    }

    /// Damage from a shot or a blast at a system point.
    pub(crate) fn fleet_hit(&mut self, i: usize, damage: i64, at: V3, by: &str) {
        let Some(d) = self.fleet_def(i) else { return };
        let plate = self.forge_bonus(&format!("car:{}", self.region.fleet.cars[i].id), "damage");
        let through = (damage - d.armour).max(damage / 8).max(1);
        let through = ((through as f64 * plate).round() as i64).max(1);
        self.fleet_damage(i, through, at, by);
    }

    /// Repair a part (or the `hull`) by so many points; its health now.
    pub(crate) fn fleet_fix(&mut self, i: usize, part: &str, amount: i64) -> i64 {
        let max = self.fleet_def(i).map_or(100, |d| d.hull);
        let c = &mut self.region.fleet.cars[i];
        let now = if part == "hull" {
            c.hull = (c.hull + amount).min(max);
            c.hull
        } else {
            let p = c.parts.entry(part.into()).or_insert(100);
            *p = (*p + amount).min(100);
            *p
        };
        if c.wreck && c.hull > 0 {
            c.wreck = false;
        }
        let id = c.id.clone();
        self.fact(
            "vehicle_fixed",
            json!({"vehicle": id, "part": part, "health": now}),
        );
        now
    }

    /// The hull and the struck part lose points; at zero it is a wreck.
    fn fleet_damage(&mut self, i: usize, dmg: i64, at: V3, by: &str) {
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        let c = &mut self.region.fleet.cars[i];
        if c.hidden {
            return;
        }
        let l = c.to_local(at);
        // The machine that sits nearest to the blow takes it; a wheel is as big
        // as it is, the others are boxes of a palm or two.
        let (nodes, kind) = (&self.region.forge.data.nodes, &c.kind);
        let n = d.wheels.len();
        let wheel = |k: usize| (0..n).find(|w| wheel_part(n, *w) == part_names(&d)[k]);
        let far = |k: usize| match wheel(k) {
            Some(w) => {
                let [x, z] = d.wheels[w];
                dist(l, [x, d.radius, z]) - d.radius * 0.7
            }
            None => {
                let at = super::forge::repair::part_at(nodes, kind, &d, part_names(&d)[k]);
                dist(l, at) - 0.2
            }
        };
        let part = (0..part_names(&d).len())
            .min_by(|a, b| far(*a).total_cmp(&far(*b)))
            .map_or("motor", |k| part_names(&d)[k]);
        let c = &mut self.region.fleet.cars[i];
        let was = c.hull;
        c.hull = (c.hull - dmg).max(0);
        let share = (dmg * 130 / d.hull.max(1)).clamp(1, 100);
        let p = c.parts.entry(part.into()).or_insert(100);
        *p = (*p - share).max(0);
        let ph = *p;
        let (id, hull) = (c.id.clone(), c.hull);
        c.still = 0.0;
        self.fact(
            "vehicle_hit",
            json!({"vehicle": id, "damage": dmg, "hull": hull, "part": part, "part_health": ph, "at": at, "by": by}),
        );
        if was > 0 && hull == 0 {
            let c = &mut self.region.fleet.cars[i];
            c.wreck = true;
            c.engine = false;
            c.go = None;
            c.siren = false;
            let pos = c.pos;
            self.fact("vehicle_wreck", json!({"vehicle": id, "at": pos, "by": by}));
            if self.region.fleet.player.is_some_and(|p| p.0 == i) {
                self.hurt_player("взрыв машины", 55, pos);
            }
            self.net_truck_lost(&id, by);
        }
    }

    /// The vehicle that a ray meets first: (metres, its number).
    pub(crate) fn fleet_ray(
        &self,
        o: V3,
        d: V3,
        max: f64,
        skip: Option<usize>,
    ) -> Option<(f64, usize)> {
        let mut best: Option<(f64, usize)> = None;
        for (i, c) in self.region.fleet.cars.iter().enumerate() {
            if c.hidden || Some(i) == skip || dist(c.pos, o) > max + 12.0 {
                continue;
            }
            let Some(def) = self.region.data.vehicles.get(&c.kind) else {
                continue;
            };
            let (lo, ld) = (c.to_local(o), c.q.0.unrotate(d));
            let mn = [-def.wid * 0.5, 0.25, -def.len * 0.5];
            let mx = [def.wid * 0.5, def.hei, def.len * 0.5];
            let (mut t0, mut t1) = (0.0f64, best.map_or(max, |b| b.0));
            let mut ok = true;
            for k in 0..3 {
                if ld[k].abs() < 1e-9 {
                    ok &= lo[k] >= mn[k] && lo[k] <= mx[k];
                    continue;
                }
                let (a, b) = ((mn[k] - lo[k]) / ld[k], (mx[k] - lo[k]) / ld[k]);
                t0 = t0.max(a.min(b));
                t1 = t1.min(a.max(b));
            }
            if ok && t0 <= t1 {
                best = Some((t0, i));
            }
        }
        best
    }

    /// Does the player's vehicle have a cabin with air?
    pub(crate) fn fleet_cabin_air(&self) -> bool {
        self.region
            .fleet
            .player
            .is_some_and(|(i, _)| self.region.fleet.cars[i].kind != "buggy")
    }

    /// The system position of a cargo cell's centre.
    pub(crate) fn fleet_cell(&self, i: usize, cell: usize) -> Option<V3> {
        let l = *self.fleet_def(i)?.cells.get(cell)?;
        Some(self.region.fleet.cars[i].to_system(l))
    }

    /// The cells where a crate can stand: nothing in them, nor the box of spares.
    pub(crate) fn fleet_free(&self, i: usize) -> Vec<usize> {
        let box_in = (self
            .region
            .bay
            .on
            .contains_key(&self.region.fleet.cars[i].id))
        .then(|| self.car_bed(i))
        .flatten();
        (self.fleet_cells(i).iter().enumerate())
            .filter(|(k, x)| x.is_none() && box_in != Some(*k))
            .map(|(k, _)| k)
            .collect()
    }

    /// The items in a vehicle's cells.
    pub(crate) fn fleet_cells(&self, i: usize) -> Vec<Option<String>> {
        let Some(d) = self.fleet_def(i) else {
            return Vec::new();
        };
        let mut out = vec![None; d.cells.len()];
        let id = &self.region.fleet.cars[i].id;
        for it in &self.econ.items {
            if let Loc::Car { car, cell } = &it.loc
                && car == id
                && *cell < out.len()
            {
                out[*cell] = Some(it.id.clone());
            }
        }
        out
    }

    /// The grams a vehicle carries.
    pub(crate) fn fleet_load_g(&self, i: usize) -> i64 {
        let c = &self.region.fleet.cars[i];
        let items: i64 = self
            .econ
            .items
            .iter()
            .filter(|t| matches!(&t.loc, Loc::Car { car, .. } if *car == c.id))
            .map(|t| t.mass_g)
            .sum();
        let goods: i64 = c
            .load
            .iter()
            .flatten()
            .filter_map(|g| self.region.data.goods.get(g))
            .map(|g| g.unit_kg * 1000)
            .sum();
        items + goods
    }

    // ----- the clock -----

    pub(crate) fn vehicle_tick(&mut self, dt: f64) {
        let person = self.region.person.eyes;
        for i in 0..self.region.fleet.cars.len() {
            let c = &mut self.region.fleet.cars[i];
            if c.hidden {
                continue;
            }
            let near = person.is_none_or(|p| dist(p, c.pos) < NEAR);
            let mine = self.region.fleet.player.is_some_and(|p| p.0 == i);
            // Far ones move in larger steps.
            c.lag += dt;
            if !near && !mine && c.lag < 0.2 {
                continue;
            }
            let step = c.lag;
            c.lag = 0.0;
            c.heat = (c.heat - step * 22.0).max(0.0);
            if c.go.is_some() && !(mine && self.region.fleet.player.is_some_and(|p| p.1 == 0)) {
                self.fleet_follow(i, step, near || mine);
            } else {
                self.fleet_physics(i, step, mine);
            }
            if self.region.fleet.cars[i].charging.is_some() {
                self.fleet_charge(i, step);
            }
        }
    }

    fn fleet_charge(&mut self, i: usize, dt: f64) {
        let c = &mut self.region.fleet.cars[i];
        let Some(node) = c.charging.clone() else {
            return;
        };
        if c.energy >= 99.9 || len(c.vel) > 0.5 {
            c.charging = None;
            return;
        }
        let before = c.energy;
        c.energy = (c.energy + dt * 2.5).min(100.0);
        // A credit for every whole 4 percent.
        let due = ((c.energy / 4.0).floor() - (before / 4.0).floor()) as i64;
        if due > 0 && self.pay_node(&node, due, "зарядка машины").is_err() {
            self.region.fleet.cars[i].charging = None;
        }
    }

    /// The floors and boxes round a point of the ground.
    fn fleet_near(&self, p: V3, r: f64) -> Vec<Near> {
        let mut out = Vec::new();
        for (_, pl) in &self.places.list {
            if dist(pl.frame.origin, p) > pl.radius.max(700.0) + 60.0 {
                continue;
            }
            let l = pl.frame.to_local(p);
            if l[1].abs() > 60.0 {
                continue;
            }
            let hit = |a: [f64; 2], b: [f64; 2]| {
                b[0] > l[0] - r && a[0] < l[0] + r && b[1] > l[2] - r && a[1] < l[2] + r
            };
            let mut floors = Vec::new();
            for f in pl.floors.iter().filter(|f| hit(f.min, f.max)) {
                floors.push([f.min[0], f.min[1], f.max[0], f.max[1], f.y]);
            }
            for pd in &pl.pads {
                let (hx, hz) = (pd.size[0] * 0.5, pd.size[1] * 0.5);
                let a = [pd.center[0] - hx, pd.center[2] - hz];
                let b = [pd.center[0] + hx, pd.center[2] + hz];
                if hit(a, b) {
                    floors.push([a[0], a[1], b[0], b[1], pd.center[1]]);
                }
            }
            let solids: Vec<(V3, V3)> = pl
                .solids
                .iter()
                .filter(|s| {
                    hit([s.min[0], s.min[2]], [s.max[0], s.max[2]])
                        && s.min[1] < l[1] + 5.0
                        && s.max[1] > l[1] - 2.0
                })
                .map(|s| (s.min, s.max))
                .collect();
            if !floors.is_empty() || !solids.is_empty() {
                out.push(Near {
                    frame: pl.frame.clone(),
                    floors,
                    solids,
                });
            }
        }
        // The stones of the ambush places (`squads.rs`).
        if let Some((frame, solids)) = self.squads_solids(p, r) {
            out.push(Near {
                frame,
                floors: Vec::new(),
                solids,
            });
        }
        out
    }

    /// The ground under a point: the moon's, or a floor or a low box above it.
    fn ground_under(&self, near: &[Near], p: V3, rough: f64) -> V3 {
        let up = norm(sub(p, MOON_CENTER));
        let mut h = self.terrain.surface_height(MOON, up);
        if rough > 0.0 {
            // Small stones and ruts that the picture does not show, the hands do.
            let q = scale(up, R_M);
            let n = (q[0] * 1.9 + q[2] * 1.3).sin() * (q[2] * 2.3 - q[1] * 0.9).sin()
                + 0.6 * (q[0] * 4.1 - q[2] * 3.7).sin();
            h += rough * n;
        }
        let mut best = mad(MOON_CENTER, up, R_M + h);
        let mut top = h;
        for n in near {
            let l = n.frame.to_local(p);
            let mut put = |y: f64| {
                if y <= l[1] + 0.12 {
                    let g = n.frame.to_system([l[0], y, l[2]]);
                    let hh = len(sub(g, MOON_CENTER)) - R_M;
                    if hh > top {
                        top = hh;
                        best = g;
                    }
                }
            };
            for f in &n.floors {
                if l[0] >= f[0] && l[0] <= f[2] && l[2] >= f[1] && l[2] <= f[3] {
                    put(f[4]);
                }
            }
            for (a, b) in &n.solids {
                if l[0] >= a[0] && l[0] <= b[0] && l[2] >= a[2] && l[2] <= b[2] {
                    put(b[1]);
                }
            }
        }
        best
    }

    /// A vehicle on its springs, steered by hand (or standing).
    fn fleet_physics(&mut self, i: usize, dt: f64, mine: bool) {
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        let driving = mine && self.region.fleet.player.is_some_and(|p| p.1 == 0);
        if !driving && self.region.fleet.cars[i].still > 1.2 {
            // At rest with nobody at the wheel it sleeps.
            let c = &mut self.region.fleet.cars[i];
            c.vel = [0.0; 3];
            c.w = [0.0; 3];
            c.v = 0.0;
            c.braking = true;
            return;
        }
        let load = self.fleet_load_g(i) as f64 / 1000.0;
        let m = d.mass + load;
        // What the modules fitted at the big bench change.
        let own = format!("car:{}", self.region.fleet.cars[i].id);
        let (fast, quick, far) = (
            self.forge_bonus(&own, "vmax"),
            self.forge_bonus(&own, "accel"),
            self.forge_bonus(&own, "km"),
        );
        let mut c = self.region.fleet.cars[i].clone();
        let near = self.fleet_near(c.pos, d.len + 14.0);
        let xz = self.region.geo.xz(c.pos);
        c.on_road = self
            .region
            .roads
            .nearest(xz[0], xz[1])
            .is_some_and(|(k, _, s)| s.abs() < self.region.roads.list[k].width * 0.5 + 0.6)
            || self.places.list.iter().any(|(_, p)| {
                !(p.paved.is_empty() && p.lanes.is_empty())
                    && dist(p.frame.origin, c.pos) < 900.0
                    && p.on_slab(p.frame.to_local(c.pos))
            });
        let paved = c.on_road || near.iter().any(|n| !n.floors.is_empty());
        let mut inp = if driving {
            self.region.fleet.drive
        } else {
            Drive {
                hand: true,
                ..Drive::default()
            }
        };
        // A case that stands on the body keeps the vehicle where it is.
        let held = driving && self.diag_rides(&c.id);
        let able = self.fleet_able(i);
        if c.wreck || !c.engine || held || able.drive <= 0.0 {
            inp.throttle = 0.0;
            inp.boost = false;
        }
        if c.energy <= 0.0 {
            inp.boost = false;
        }
        // Worn parts, an empty battery and the load weaken it.
        let motor = able.drive;
        // A worn steering drive turns the wheels slower and not so far.
        let helm = able.helm;
        let limp = if c.energy <= 0.0 { 0.12 } else { 1.0 };
        let boost = if inp.boost { 1.0 } else { 0.0 };
        let light = d.mass / m;
        let vmax = (if paved { d.road } else { d.off })
            * able.pace
            * limp
            * (1.0 + 0.15 * boost)
            * light.powf(0.25)
            * fast;
        let accel = d.accel * motor * limp * (1.0 + 0.4 * boost) * light.powf(0.7) * quick;
        let mu = d.grip / (G + CLAMP) * if paved { 1.0 } else { 0.86 };
        let rough = if paved { 0.0 } else { 0.020 };
        let nw = d.wheels.len() as f64;
        let (k, damp) = (m / nw * SPRING, m / nw * DAMP);
        let e0 = (G + CLAMP) / SPRING;
        let com = [0.0, (d.hei * 0.34).max(0.5), 0.0];
        let wb = wheelbase(&d);
        let inertia = [
            m / 12.0 * (d.hei * d.hei + d.len * d.len),
            m / 12.0 * (d.wid * d.wid + d.len * d.len),
            m / 12.0 * (d.wid * d.wid + d.hei * d.hei) * 1.8,
        ];
        let n = (dt / H).ceil().clamp(1.0, 60.0) as usize;
        let h = dt / n as f64;
        let mut blows: Vec<Blow> = Vec::new();
        let mut knock: f64 = 0.0;
        for _ in 0..n {
            let up0 = norm(sub(c.pos, MOON_CENTER));
            let v0 = c.speed();
            // Steering: slower and smaller the faster it goes.
            let safe = (wb * d.grip * 1.5 / (v0 * v0).max(1.0)).atan().max(0.03);
            let turns = if helm > 0.0 { 0.7 + 0.3 * helm } else { 0.0 };
            let lim = d.steer.to_radians().min(safe) * turns;
            let want = -inp.steer * lim;
            let back = if want.abs() < c.steer.abs() { 1.8 } else { 1.0 };
            let rate = (lim * 3.4 + 0.03) * back * h * (0.35 + 0.65 * helm);
            c.steer += (want - c.steer).clamp(-rate, rate);
            // The ground under every wheel.
            let gr: Vec<(V3, V3)> = d
                .wheels
                .iter()
                .map(|w| {
                    let p = c.to_system([w[0], d.radius, w[1]]);
                    (p, self.ground_under(&near, p, rough))
                })
                .collect();
            let nl = gr.len();
            let mut nrm = norm(cross(
                sub(gr[nl - 1].1, gr[0].1),
                sub(gr[1].1, gr[nl - 2].1),
            ));
            if dot(nrm, up0) < 0.0 {
                nrm = scale(nrm, -1.0);
            }
            if dot(nrm, up0) < 0.5 {
                nrm = up0;
            }
            let upc = c.up();
            let cg = c.to_system(com);
            let wsys = c.q.0.rotate(c.w);
            // The clamp needs a surface: a car thrown up falls slowly.
            let contacts = c.wheels.iter().filter(|w| w.contact).count() as f64;
            c.hold += (contacts / nw - c.hold) * (h * 9.0).min(1.0);
            let mut force = scale(up0, -G * m);
            force = mad(force, nrm, -CLAMP * m * c.hold);
            let mut torque = [0.0; 3];
            let mut touch = 0;
            for (j, w) in d.wheels.iter().enumerate() {
                let _ = w;
                let (p, g) = gr[j];
                let flat = c.part(wheel_part(d.wheels.len(), j)) < 25;
                let r = if flat { d.radius * 0.78 } else { d.radius };
                let gap = dot(sub(p, g), nrm) / dot(upc, nrm).max(0.35);
                let x = r - gap;
                let wh = &mut c.wheels[j];
                if x < -DROOP {
                    wh.contact = false;
                    wh.slip = false;
                    wh.x += (-DROOP - wh.x) * (h * 12.0).min(1.0);
                    continue;
                }
                touch += 1;
                let at = mad(p, upc, -(r - x.max(0.0)));
                let arm = sub(at, cg);
                let vp = add(c.vel, cross(wsys, arm));
                let vx = -dot(vp, nrm);
                let mut f = k * (x + e0) + damp * vx;
                if x > STOP {
                    f += k * 7.0 * (x - STOP) + damp * vx.max(0.0) * 1.5;
                }
                let f = f.max(0.0);
                if vx > 4.2 && !wh.contact {
                    blows.push((((vx - 3.6) * 5.0) as i64, at, "жёсткое приземление"));
                    knock = knock.max(vx);
                }
                wh.contact = true;
                wh.x = x.min(STOP + 0.08);
                force = mad(force, nrm, f);
                torque = add(torque, cross(arm, scale(nrm, f)));
                // The tyre: along its way and across it, on the ground's plane.
                let steer = if j < d.steered { c.steer } else { 0.0 };
                let dir = c.q.0.rotate([-steer.sin(), 0.0, -steer.cos()]);
                let fw = norm(mad(dir, nrm, -dot(dir, nrm)));
                let sd = cross(fw, nrm);
                let (vf, vs) = (dot(vp, fw), dot(vp, sd));
                let share = m / nw;
                let rear = j >= d.steered;
                let mut grip = mu * f;
                if flat {
                    grip *= 0.6;
                }
                if inp.hand && driving && rear {
                    grip *= 0.55;
                }
                // Along: drive, brake, rolling.
                let th = inp.throttle;
                let mut brake = inp.brake;
                let mut fx = 0.0;
                if th > 0.0 && vf > -0.8 {
                    fx += th * accel * share * ((vmax - vf) / 2.5).clamp(0.0, 1.0);
                } else if th < 0.0 && vf < 0.8 {
                    fx += th * accel * 0.7 * share * ((7.0 * limp + vf) / 1.5).clamp(0.0, 1.0);
                } else if th != 0.0 {
                    brake = brake.max(th.abs());
                }
                if inp.hand && (rear || !driving) {
                    brake = brake.max(0.9);
                }
                let mut coast = if th == 0.0 { 0.55 } else { 0.0 };
                coast += (vf.abs() - vmax).max(0.0) * 0.9;
                if flat {
                    coast += 1.2;
                }
                let stop = (brake * d.brake + coast) * share;
                fx -= vf.signum() * stop.min(vf.abs() * share / h * 0.8);
                // Across: it holds up to its grip, then slides.
                let slip = (vs.abs() / (vf.abs() + 1.2)).atan();
                let keep = if vf.abs() < 1.5 {
                    grip
                } else {
                    grip * (slip / 0.10).min(1.0) * if slip > 0.22 { 0.86 } else { 1.0 }
                };
                let mut fy = -vs.signum() * (vs.abs() * share / h * 0.32).min(keep);
                let all = fx.hypot(fy);
                wh.slip = vf.abs() > 2.5 && (all > grip * 1.05 || slip > 0.2);
                if all > grip && all > 0.0 {
                    fx *= grip / all;
                    fy *= grip / all;
                }
                let t = add(scale(fw, fx), scale(sd, fy));
                force = add(force, t);
                // The tyres' push acts near the height of the mass: the body
                // leans, it does not trip over its wheels.
                let arm = mad(arm, upc, -dot(arm, upc) * 0.72);
                torque = add(torque, cross(arm, t));
            }
            // A gyroscope keeps it upright in the air and on a steep side.
            let to = if touch > 0 { nrm } else { up0 };
            let tilt = dot(upc, to).clamp(-1.0, 1.0).acos();
            let gain = match (touch, tilt > 0.35) {
                (0, _) => 5.0,
                (_, true) => 9.0,
                _ => 0.0,
            };
            let mut tl = c.q.0.unrotate(torque);
            if gain > 0.0 {
                let l = c.q.0.unrotate(cross(upc, to));
                tl[0] += inertia[0] * (gain * l[0] - 2.2 * c.w[0]);
                tl[2] += inertia[2] * (gain * l[2] - 2.2 * c.w[2]);
            }
            for a in 0..3 {
                c.w[a] += tl[a] / inertia[a] * h;
                c.w[a] *= 1.0 - (if a == 1 { 0.5 } else { 1.1 }) * h;
                c.w[a] = c.w[a].clamp(-6.0, 6.0);
            }
            c.vel = mad(c.vel, force, h / m);
            // The mass turns about itself, the origin follows it.
            let cg = mad(cg, c.vel, h);
            c.q = Rot(c.q.0.integrate_local(c.w, h));
            c.pos = sub(cg, c.q.0.rotate(com));
            // Never under the ground.
            let g = self.ground_under(&near, mad(c.pos, up0, 0.5), 0.0);
            let below = dot(sub(g, c.pos), up0);
            if below > 0.30 {
                c.pos = mad(c.pos, up0, below - 0.30);
                let vn = dot(c.vel, up0);
                if vn < 0.0 {
                    c.vel = mad(c.vel, up0, -vn);
                }
            }
            c.turn += c.speed() * h / d.radius;
            // Walls, other vehicles, the ship.
            self.fleet_bumps(i, &mut c, &d, &near, &mut blows, &mut knock);
        }
        let v = len(c.vel);
        c.v = c.speed();
        c.braking = inp.brake > 0.05
            || inp.hand
            || (inp.throttle < 0.0 && c.v > 0.8)
            || (inp.throttle > 0.0 && c.v < -0.8);
        // Energy: by the way made, more off the road, under load and at boost.
        if driving && c.engine {
            let km = v * dt / 1000.0;
            let worn = 1.0 + (100 - c.part("battery")) as f64 / 100.0;
            let land = if paved { 1.0 } else { 1.35 };
            let part = km / (d.km.max(1.0) * far) * 100.0;
            c.energy -= part * worn * land * (1.0 + load / d.mass * 0.5) * (1.0 + boost);
            c.energy = (c.energy - dt * 0.002).max(0.0);
        }
        c.still = if v < 0.06 && len(c.w) < 0.03 && !driving {
            c.still + dt
        } else {
            0.0
        };
        let at = c.pos;
        let push = if driving && c.engine {
            inp.throttle.abs() * (0.35 + 0.65 * (v / d.road.max(1.0)).min(1.0))
        } else {
            0.0
        };
        self.region.fleet.cars[i] = c;
        self.fleet_warms(i, &able, push * (1.0 + 0.5 * boost), dt);
        let deaths = self.fight.fighter.deaths;
        for (dmg, p, why) in blows {
            if dmg > 0 {
                self.fleet_damage(i, dmg, p, why);
            }
        }
        if knock > 0.0 {
            self.tare_jolt(i, knock);
        }
        // Whom the blast has killed already is in a bed, not in the seat.
        if mine && knock > 8.5 && self.fight.fighter.deaths == deaths {
            self.hurt_player("удар в машине", ((knock - 8.5) * 5.0) as i64 + 4, at);
        }
    }

    /// Push a vehicle out of walls, other vehicles and the landed ship.
    fn fleet_bumps(
        &self,
        i: usize,
        c: &mut Car,
        d: &VehicleDef,
        near: &[Near],
        blows: &mut Vec<Blow>,
        knock: &mut f64,
    ) {
        let half = [d.wid * 0.5, d.len * 0.5];
        // Out along `n` by `depth`; `soft` 0…1: how little the other gives way.
        let mut push = |c: &mut Car, n: V3, depth: f64, their: V3, soft: f64| {
            c.pos = mad(c.pos, n, depth);
            let v = dot(sub(c.vel, their), n);
            if v >= 0.0 {
                return;
            }
            c.vel = mad(c.vel, n, -v * 1.12 * soft);
            // Along the wall it scrapes.
            let along = mad(c.vel, n, -dot(c.vel, n));
            c.vel = mad(c.vel, along, -0.02);
            let hit = -v * soft;
            *knock = knock.max(hit);
            if hit > 3.0 {
                // Armour takes the small ones: a kerb is nothing to it.
                let pts = ((hit - 2.5).powi(2) * d.hull as f64 * 0.0075) as i64 - d.armour;
                let at = mad(add(c.pos, scale(c.up(), 0.7)), n, -half[1] * 0.8);
                blows.push((pts.max(1), at, "удар"));
            }
            // The blow turns it a little.
            let sign = if dot(n, c.fwd()) > 0.0 { 1.0 } else { -1.0 };
            c.w[1] += dot(n, c.right()) * hit * 0.03 * sign;
        };
        for n in near {
            let (r, f) = (
                n.frame.dir_to_local(c.right()),
                n.frame.dir_to_local(c.fwd()),
            );
            let axes = [unit2([r[0], r[2]]), unit2([f[0], f[2]])];
            for (a, b) in &n.solids {
                let l = n.frame.to_local(c.pos);
                // Low things are driven over, high ones passed under.
                if b[1] < l[1] + d.radius * 0.8 || a[1] > l[1] + d.hei {
                    continue;
                }
                let cb = [(a[0] + b[0]) * 0.5, (a[2] + b[2]) * 0.5];
                let hb = [(b[0] - a[0]) * 0.5, (b[2] - a[2]) * 0.5];
                if let Some((nn, depth)) = overlap(
                    ([l[0], l[2]], axes, half),
                    (cb, [[1.0, 0.0], [0.0, 1.0]], hb),
                ) {
                    let nn = n.frame.dir_to_system([nn[0], 0.0, nn[1]]);
                    push(c, nn, depth, [0.0; 3], 1.0);
                }
            }
        }
        let mut boxes: Vec<(V3, Quat, P2, V3, f64)> = Vec::new();
        for (j, o) in self.region.fleet.cars.iter().enumerate() {
            if j == i || o.hidden || dist(o.pos, c.pos) > 14.0 {
                continue;
            }
            if let Some(od) = self.region.data.vehicles.get(&o.kind) {
                // A light one gives way more than a heavy one.
                let soft = if o.go.is_some() {
                    1.0
                } else {
                    (od.mass / (od.mass + d.mass) * 1.4).min(1.0)
                };
                boxes.push((o.pos, o.q.0, [od.wid * 0.5, od.len * 0.5], o.vel, soft));
            }
        }
        if self.ship.mode == super::super::flight::Mode::Landed && dist(self.ship.pos, c.pos) < 24.0
        {
            // The gear and the belly: a box of its feet.
            boxes.push((self.ship.pos, self.ship.q, [3.9, 7.4], [0.0; 3], 1.0));
        }
        for (p, q, hb, vel, soft) in boxes {
            let (rx, fx, up) = (c.right(), c.fwd(), c.up());
            let to2 = |v: V3| [dot(v, rx), dot(v, fx)];
            let off = sub(c.pos, p);
            if dot(off, up).abs() > 4.5 {
                continue;
            }
            let a = unit2(to2(q.rotate([1.0, 0.0, 0.0])));
            let b = unit2(to2(q.rotate([0.0, 0.0, -1.0])));
            if let Some((nn, depth)) = overlap(
                (to2(off), [[1.0, 0.0], [0.0, 1.0]], half),
                ([0.0, 0.0], [a, b], hb),
            ) {
                let nn = add(scale(rx, nn[0]), scale(fx, nn[1]));
                push(c, nn, depth, vel, soft);
            }
        }
    }

    /// A vehicle that drives itself along its line.
    fn fleet_follow(&mut self, i: usize, dt: f64, near: bool) {
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        if self.fleet_backs(i, &d, near, dt) {
            return;
        }
        let wb = wheelbase(&d);
        self.fleet_unties(i, dt);
        let ahead = self.fleet_way(i, &d, near);
        let ahead = self.fleet_crossing(i, &d, ahead);
        let head_on = self.fleet_head_on(i, &d);
        let round = match self.fleet_round(i, &d, ahead) {
            // Too near to go round: first it backs up.
            Some((r, more)) if more > 0.0 => {
                self.fleet_back_up(i, more, Some(r));
                return;
            }
            r => r.map(|r| r.0),
        };
        if ahead.is_some_and(|a| a.asks && self.fleet_gives_way(i, &d, a)) {
            return;
        }
        if ahead.is_some_and(|a| a.asks) && self.fleet_turn_again(i, dt) {
            return;
        }
        self.fleet_may_shove(i, ahead);
        let beside = self.fleet_beside(i, &d);
        let lets = self.fleet_lets(i);
        let able = self.fleet_able(i);
        let push = self.region.fleet.cars[i].v / d.road.max(1.0);
        self.fleet_warms(i, &able, 0.2 + 0.8 * push, dt);
        self.fleet_crew(i, &able, dt);
        let asks = ahead.is_some_and(|a| a.asks && self.fleet_waits(i) > 2.5);
        if asks || head_on.is_some_and(|(gap, close)| gap < close * 3.0) {
            self.fleet_horn(i, if asks { 8.0 } else { 5.0 });
        }
        let (at, yaw) = self.fleet_at(i);
        let c = &mut self.region.fleet.cars[i];
        if c.wreck {
            c.go = None;
            return;
        }
        let Some(g) = c.go.as_mut() else { return };
        let total = g.s.last().copied().unwrap_or(0.0);
        let k = g.s.partition_point(|s| *s < g.at).min(g.pts.len() - 1);
        let mut want = g.v[k].min(g.v_max * able.pace).max(0.8);
        // Who breaks down rolls onto the shoulder before he stands.
        let rolls = g.hold && g.off > 0.0 && g.aside < g.off - 0.15 && g.at < total - 6.0;
        if rolls {
            want = want.min(3.0);
        } else if g.at >= total - 0.15 || g.hold {
            want = 0.0;
        }
        g.rest = if ahead.is_some() {
            (g.rest - dt).max(0.0)
        } else {
            0.0
        };
        if able.dead.is_some() {
            // Its own machine does not work: it stands, whatever is ahead.
            want = 0.0;
        }
        g.gives = (g.gives - dt).max(0.0);
        if g.rest > 0.0 || g.gives > 0.0 {
            want = 0.0;
        }
        g.round = round;
        g.by = ahead.and_then(|a| a.who);
        if let Some(a) = ahead {
            let v = (2.0 * d.brake * 0.35 * (a.gap - a.stop).max(0.0)).sqrt();
            want = want.min(v);
            if v < 0.3 && !g.hold {
                g.blocked += dt;
            }
        } else {
            g.blocked = 0.0;
        }
        if lets {
            let to = (g.turn - g.at - 0.4).max(0.0);
            want = want.min((2.0 * d.brake * 0.35 * to).sqrt());
            g.lets += dt;
        }
        // Somebody comes head-on in its lane: it brakes so as to stand when they
        // meet and keeps to the shoulder, as far as its wheels carry it there.
        let mut room = 0.0;
        if let Some((gap, close)) = head_on {
            let own = gap * c.v.max(0.0) / close.max(1.0);
            want = want.min((2.0 * d.brake * 0.35 * (own - 2.0).max(0.0)).sqrt());
            room = SHOULDER;
        }
        let mut step = (c.v / 6.0).clamp(0.0, 1.0) * dt * 1.6;
        let mut back = step * 0.5;
        if let Some(r) = g.round {
            // Past one who stands: slowly, on the line that is free.
            want = want.min(manners::ROUND_V);
            room = r.side;
        }
        if g.off > 0.0 && g.hold {
            room = g.off;
        }
        if g.shoves.is_some() {
            want = want.min(manners::SHOVE_V);
        }
        if beside && !g.hold && g.round.is_none() && g.aside > room {
            // From the shoulder back into the lane, but past him first.
            room = g.aside;
            want = want.min(3.0);
        }
        if g.round.is_some() || g.aside.abs() > SHOULDER || (g.off > 0.0 && g.hold) {
            step = c.v.max(0.0) * dt * manners::DRIFT;
            back = step;
        }
        let aside = g.aside;
        g.aside += (room - g.aside).clamp(-back, step);
        let before = c.v;
        c.v = if want > c.v {
            (c.v + d.accel * 0.55 * able.drive.max(0.2) * dt).min(want)
        } else {
            (c.v - d.brake * 0.6 * dt).max(want)
        };
        let a = (c.v - before) / dt.max(1e-6);
        c.last_a += (a - c.last_a) * (dt * 5.0).min(1.0);
        c.braking = a < -0.3 || c.v < 0.05;
        let ds = c.v * dt;
        g.at = (g.at + ds).min(total);
        let done = g.at >= total - 0.15 && c.v < 0.9;
        // The front axle on the line, the rear one follows it.
        let k = g.s.partition_point(|s| *s < g.at).clamp(1, g.pts.len() - 1);
        let t = ((g.at - g.s[k - 1]) / (g.s[k] - g.s[k - 1]).max(1e-9)).clamp(0.0, 1.0);
        let (p0, p1) = (g.pts[k - 1], g.pts[k]);
        let along = unit2([p1[0] - p0[0], p1[1] - p0[1]]);
        let front = [
            p0[0] + (p1[0] - p0[0]) * t - along[1] * g.aside,
            p0[1] + (p1[1] - p0[1]) * t + along[0] * g.aside,
        ];
        let rear = [at[0] + yaw.sin() * wb * 0.5, at[1] + yaw.cos() * wb * 0.5];
        let dir = [front[0] - rear[0], front[1] - rear[1]];
        let dir = if dir[0].hypot(dir[1]) < 1e-6 {
            [-yaw.sin(), -yaw.cos()]
        } else {
            unit2(dir)
        };
        let mut yaw2 = (-dir[0]).atan2(-dir[1]);
        let front_turn = wrap(yaw2 - yaw);
        let dir = if total - g.at < g.square {
            // Into the dock: the rear wheels bring the body into its line.
            let (a, b) = (g.pts[g.pts.len() - 2], g.pts[g.pts.len() - 1]);
            let end = (a[0] - b[0]).atan2(a[1] - b[1]);
            yaw2 += wrap(end - yaw2) * (1.0 - (-ds / SQUARE).exp());
            [-yaw2.sin(), -yaw2.cos()]
        } else {
            dir
        };
        let mid = [front[0] - dir[0] * wb * 0.5, front[1] - dir[1] * wb * 0.5];
        let turn = wrap(yaw2 - yaw);
        let wants = want > 0.3;
        // Never a step into the body of another one.
        let moved = ds > 0.0 || (mid[0] - at[0]).hypot(mid[1] - at[1]) > 1e-3;
        if moved && let Some(who) = self.fleet_stopped_by(i, &d, (mid, yaw2)) {
            let there = self.fleet_at(who).0;
            let c = &mut self.region.fleet.cars[i];
            c.v = 0.0;
            c.braking = true;
            if let Some(g) = c.go.as_mut() {
                (g.at, g.aside) = (g.at - ds, aside);
                g.jam += dt;
                g.by = Some(who);
                g.touch = Some((who, there, at));
            }
            self.fleet_stand(i, &d, (at, yaw, 0.0), 0.0, near, dt);
            self.fleet_parts(i);
            return;
        }
        let c = &mut self.region.fleet.cars[i];
        if let Some(g) = c.go.as_mut() {
            let waits = g.hold || able.dead.is_some();
            let stuck = c.v < 0.1 && !waits && g.rest + g.gives <= 0.0;
            let stuck = stuck && (wants || g.blocked > 0.0);
            g.jam = if stuck { g.jam + dt } else { 0.0 };
        }
        if ds > 1e-4 {
            let steer = (front_turn / ds * wb).atan().clamp(-0.6, 0.6);
            c.steer += (steer - c.steer) * (dt * 6.0).min(1.0);
        }
        if done {
            c.go = None;
            c.v = 0.0;
        }
        self.fleet_stand(i, &d, (mid, yaw2, turn), ds, near, dt);
        self.fleet_parts(i);
    }

    /// The body of a vehicle that drives itself after `ds` metres of way, its
    /// middle and its yaw given: on the ground, on its springs.
    fn fleet_stand(
        &mut self,
        i: usize,
        d: &VehicleDef,
        (mid, yaw2, turn): (P2, f64, f64),
        ds: f64,
        near: bool,
        dt: f64,
    ) {
        let geo = self.region.geo.clone();
        let wb = wheelbase(d);
        let c = &mut self.region.fleet.cars[i];
        c.turn += ds / d.radius;
        let old = c.pos;
        if ds.abs() <= 1e-5 && c.still > 0.6 {
            c.vel = [0.0; 3];
            return;
        }
        c.still = if ds.abs() > 1e-5 { 0.0 } else { c.still + dt };
        let (lean, side) = (c.last_a, c.v * turn / dt.max(1e-4));
        // The ground under the axles gives the height, the pitch and the roll.
        let flat = geo.level(mid[0], mid[1], yaw2);
        let up0 = geo.dir(mid[0], mid[1]);
        let base = geo.at_height(mid[0], mid[1], geo.height_of(old));
        let floors = if near {
            self.fleet_near(base, d.len)
        } else {
            Vec::new()
        };
        let sample = |x: f64, z: f64| -> f64 {
            let p = mad(add(base, flat.rotate([x, 0.0, z])), up0, 1.0);
            geo.height_of(self.ground_under(&floors, p, 0.0))
        };
        let (hw, hl) = (d.wid * 0.42, wb * 0.5);
        let (h, pitch, roll) = if near {
            let (fl, fr) = (sample(-hw, -hl), sample(hw, -hl));
            let (rl, rr) = (sample(-hw, hl), sample(hw, hl));
            (
                (fl + fr + rl + rr) * 0.25,
                ((fl + fr - rl - rr) * 0.5 / (2.0 * hl)).atan(),
                ((fl + rl - fr - rr) * 0.5 / (2.0 * hw)).atan(),
            )
        } else {
            let (f, r) = (sample(0.0, -hl), sample(0.0, hl));
            ((f + r) * 0.5, ((f - r) / (2.0 * hl)).atan(), 0.0)
        };
        let q = flat
            .compose(Quat::axis_angle(
                [1.0, 0.0, 0.0],
                pitch + (lean * 0.012).clamp(-0.05, 0.05),
            ))
            .compose(Quat::axis_angle(
                [0.0, 0.0, 1.0],
                -roll - (side * 0.010).clamp(-0.05, 0.05),
            ));
        let c = &mut self.region.fleet.cars[i];
        // The springs smooth the height.
        let was = geo.height_of(old);
        let soft = if near && (h - was).abs() < 1.0 {
            was + (h - was) * (1.0 - (-dt * 14.0).exp())
        } else {
            h
        };
        c.pos = geo.at_height(mid[0], mid[1], soft);
        let t = if near { 1.0 - (-dt * 10.0).exp() } else { 1.0 };
        // The heading is exact (the next step reads it), the lean is smooth.
        let was_flat = flat
            .compose(geo.level(mid[0], mid[1], yaw2 - turn).conj())
            .compose(c.q.0);
        c.q = Rot(nlerp(was_flat, q, t));
        c.vel = scale(sub(c.pos, old), 1.0 / dt.max(1e-6));
        let bob = ((h - soft) * 0.8).clamp(-0.08, 0.1);
        for w in c.wheels.iter_mut() {
            w.contact = true;
            w.slip = false;
            w.x = bob;
        }
        c.on_road = true;
        // A long way costs energy; the network charges its own at the docks.
        c.energy = (c.energy - ds.abs() / 1000.0 / d.km.max(1.0) * 40.0).max(12.0);
    }

    // ----- acts -----

    pub(crate) fn vehicle_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "vehicle_enter" => self.a_vehicle_enter(a),
            "vehicle_leave" => self.a_vehicle_leave(a),
            "vehicle_seat" => self.a_vehicle_seat(a),
            "vehicle_engine" => self.a_vehicle_flag(a, "engine"),
            "vehicle_lights" => self.a_vehicle_flag(a, "lights"),
            "vehicle_horn" => self.a_vehicle_flag(a, "horn"),
            "vehicle_right" => self.a_vehicle_right(a),
            "vehicle_rent" => self.a_vehicle_rent(a),
            "vehicle_charge" => self.a_vehicle_charge(a),
            _ => return None,
        })
    }

    fn car_of(&self, a: &Value) -> Res<usize> {
        let id = a["car"].as_str().ok_or("нет car")?;
        self.fleet_index(id)
            .filter(|i| !self.region.fleet.cars[*i].hidden)
            .ok_or_else(|| "нет такой машины".into())
    }

    /// `vehicle_enter {car, seat, force?}`.
    fn a_vehicle_enter(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        if self.region.fleet.player.is_some() {
            return Err("вы уже в машине".into());
        }
        let i = self.car_of(a)?;
        let d = self.fleet_def(i).cloned().ok_or("нет такой машины")?;
        let seat = a["seat"].as_u64().unwrap_or(0) as usize;
        let sd = d.seats.get(seat).ok_or("нет такого места")?;
        let c = &self.region.fleet.cars[i];
        let door = c.to_system([sd.exit[0], sd.exit[1] + 1.2, sd.exit[2]]);
        let far = dist(door, p).min(dist(c.to_system(sd.eye), p));
        if far > DOOR {
            return Err(format!("далеко до двери: {far:.1} м"));
        }
        if c.wreck {
            return Err("машина разбита".into());
        }
        if self
            .region
            .person
            .things
            .iter()
            .any(|t| t.loc == super::person::TLoc::Hands)
        {
            return Err("руки заняты: сначала положите то, что несёте".into());
        }
        if seat == 0 && self.calls_out(&c.id) {
            return Err("сломана, не заводится: водитель ждёт починки".into());
        }
        // The convoy's soldiers make room for the player.
        let mates = self.squad_mates(i);
        if !mates && (!c.seats[seat].is_empty() || (c.go.is_some() && seat == 0)) {
            return Err("место занято".into());
        }
        if len(c.vel) > 2.5 {
            return Err("машина едет".into());
        }
        let mine = c.rented || c.owner == "player";
        let (id, owner, at, locked) = (c.id.clone(), c.owner.clone(), c.pos, c.locked);
        if locked && !mine && a["force"].as_bool() != Some(true) {
            return Err(match owner.as_str() {
                "garage" => "заперта: возьмите в аренду у стойки гаража".into(),
                _ => "заперта: чужая машина".into(),
            });
        }
        let c = &mut self.region.fleet.cars[i];
        c.seats[seat] = "player".into();
        c.still = 0.0;
        c.charging = None;
        if locked && !mine {
            c.locked = false;
        }
        if seat == 0 {
            c.engine = true;
            c.go = None;
        }
        self.region.fleet.player = Some((i, seat));
        self.region.fleet.drive = Drive::default();
        if mates {
            self.squad_make_room(seat);
        }
        self.fact("vehicle_enter", json!({"vehicle": id, "seat": sd.id}));
        if seat == 0 && !mine && !matches!(owner.as_str(), "player" | "raiders" | "") {
            let org = self.org_of_owner(&owner);
            self.law_crime("car_theft", &org, at, "угнана чужая машина");
        }
        Ok(json!({"car": id, "idx": i, "seat": seat}))
    }

    /// The organisation behind a vehicle's owner (a node's id, `garage`, …).
    pub(crate) fn org_of_owner(&self, owner: &str) -> String {
        if self.region.data.orgs.contains_key(owner) {
            return owner.into();
        }
        match owner {
            "garage" => "kupol".into(),
            "prison" => "garrison".into(),
            "raiders" => "rust".into(),
            o => self
                .region
                .data
                .node(o)
                .map_or_else(|| "kupol".into(), |n| n.org.clone()),
        }
    }

    /// `vehicle_leave {}`: out beside the seat, where there is room.
    /// `vehicle_leave {force?}`; with force (the debugger's start) at any
    /// speed, and the vehicle stands.
    fn a_vehicle_leave(&mut self, a: &Value) -> Res<Value> {
        let (i, seat) = self.region.fleet.player.ok_or("вы не в машине")?;
        if a["force"].as_bool() == Some(true) {
            let c = &mut self.region.fleet.cars[i];
            let id = c.id.clone();
            (c.vel, c.w, c.v) = ([0.0; 3], [0.0; 3], 0.0);
            self.fleet_player_out();
            self.fact("vehicle_leave", json!({"vehicle": id}));
            return Ok(json!({"car": id}));
        }
        if self.law_locked() {
            return Err("дверь заперта: вы задержаны".into());
        }
        if len(self.region.fleet.cars[i].vel) > 4.0 {
            return Err("остановите машину".into());
        }
        let out = self.fleet_door_out(i, seat);
        let s = out.ok_or("не открыть дверь: отъедьте")?;
        let id = self.region.fleet.cars[i].id.clone();
        self.fleet_player_out();
        self.fact("vehicle_leave", json!({"vehicle": id}));
        Ok(json!({"car": id, "feet": s.pos, "place": s.place}))
    }

    /// The ground beside a vehicle where who sits on this seat gets out: at its
    /// own door, at the other one, before or behind. None: shut in all round.
    pub(crate) fn fleet_door_out(&self, i: usize, seat: usize) -> Option<Surface> {
        let d = self.fleet_def(i)?;
        let c = &self.region.fleet.cars[i];
        let sd = d.seats.get(seat).cloned().unwrap_or_default();
        let w = d.wid * 0.5 + 0.75;
        let l = d.len * 0.5 + 0.9;
        let tries = [
            sd.exit,
            [-sd.exit[0], sd.exit[1], sd.exit[2]],
            [w, 0.0, sd.eye[2]],
            [-w, 0.0, sd.eye[2]],
            [0.0, 0.0, l],
            [0.0, 0.0, -l],
        ];
        tries.iter().find_map(|t| {
            let s = self.surface_under(c.to_system([t[0], t[1] + 1.0, t[2]]), 0.2);
            self.fleet_clear(i, mad(s.pos, s.up, 0.9), 0.4).then_some(s)
        })
    }

    /// Is a ball of `r` at a system point free of walls and vehicles?
    pub(crate) fn fleet_room(&self, p: V3, r: f64) -> bool {
        self.fleet_clear(usize::MAX, p, r)
    }

    /// The player is no longer in a vehicle (left it, died, was taken out).
    pub(crate) fn fleet_player_out(&mut self) {
        let Some((i, seat)) = self.region.fleet.player.take() else {
            return;
        };
        let c = &mut self.region.fleet.cars[i];
        if let Some(x) = c.seats.get_mut(seat) {
            x.clear();
        }
        if seat == 0 {
            c.engine = false;
        }
        c.still = 0.0;
        self.region.fleet.drive = Drive::default();
    }

    /// Is there room for a person (a ball at the chest) at a system point?
    fn fleet_clear(&self, skip: usize, p: V3, r: f64) -> bool {
        for (_, pl) in &self.places.list {
            if dist(pl.frame.origin, p) > pl.radius.max(700.0) + 20.0 {
                continue;
            }
            let l = pl.frame.to_local(p);
            if pl
                .solids
                .iter()
                .any(|s| (0..3).all(|k| l[k] > s.min[k] - r && l[k] < s.max[k] + r))
            {
                return false;
            }
        }
        for (j, o) in self.region.fleet.cars.iter().enumerate() {
            if j == skip || o.hidden || dist(o.pos, p) > 9.0 {
                continue;
            }
            if let Some(d) = self.region.data.vehicles.get(&o.kind) {
                let l = o.to_local(p);
                if l[0].abs() < d.wid * 0.5 + r && l[2].abs() < d.len * 0.5 + r && l[1] < d.hei {
                    return false;
                }
            }
        }
        true
    }

    /// `vehicle_seat {seat?}`: move to another (the next free) seat inside.
    fn a_vehicle_seat(&mut self, a: &Value) -> Res<Value> {
        let (i, seat) = self.region.fleet.player.ok_or("вы не в машине")?;
        // The convoy's soldier changes seats with the player.
        let mates = self.squad_mates(i);
        let auto = !mates && self.region.fleet.cars[i].go.is_some();
        let c = &mut self.region.fleet.cars[i];
        let n = c.seats.len();
        let free = |s: usize, c: &Car| (mates || c.seats[s].is_empty()) && !(auto && s == 0);
        let to = match a["seat"].as_u64() {
            Some(s) => s as usize,
            None => (1..n)
                .map(|k| (seat + k) % n)
                .find(|s| free(*s, c))
                .unwrap_or(seat),
        };
        if to >= n || (to != seat && !free(to, c)) {
            return Err("место занято".into());
        }
        c.seats[seat].clear();
        c.seats[to] = "player".into();
        if to == 0 && !c.wreck {
            c.engine = true;
            c.go = None;
        }
        self.region.fleet.player = Some((i, to));
        self.region.fleet.drive = Drive::default();
        if mates {
            self.squad_make_room(to);
        }
        Ok(json!({"seat": to}))
    }

    fn a_vehicle_flag(&mut self, a: &Value, what: &str) -> Res<Value> {
        let (i, _) = self.region.fleet.player.ok_or("вы не в машине")?;
        let t = self.t;
        let c = &mut self.region.fleet.cars[i];
        let on = match what {
            "engine" => {
                let on = a["on"].as_bool().unwrap_or(!c.engine);
                if on && c.wreck {
                    return Err("машина разбита".into());
                }
                c.engine = on;
                on
            }
            "lights" => {
                c.lights = a["on"].as_bool().unwrap_or(!c.lights);
                c.lights
            }
            _ => {
                c.horn_until = t + 0.5;
                true
            }
        };
        let id = c.id.clone();
        if what == "horn" {
            self.fact("horn", json!({"vehicle": id}));
        }
        Ok(json!({"car": id, "on": on}))
    }

    /// `vehicle_right {car}`: two hands turn a fallen one back on its wheels.
    fn a_vehicle_right(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let i = self.car_of(a)?;
        let c = &self.region.fleet.cars[i];
        if dist(c.pos, p) > 6.0 {
            return Err("далеко".into());
        }
        if len(c.vel) > 1.0 {
            return Err("машина едет".into());
        }
        let (at, yaw) = self.fleet_at(i);
        let q = self.region.geo.level(at[0], at[1], yaw);
        let up = self.region.geo.dir(at[0], at[1]);
        let c = &mut self.region.fleet.cars[i];
        c.q = Rot(q);
        c.pos = mad(c.pos, up, 0.15);
        c.w = [0.0; 3];
        c.still = 0.0;
        Ok(json!({"car": c.id}))
    }

    /// `vehicle_rent {car}` at a garage's desk (again: give it back).
    fn a_vehicle_rent(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal_within(p, "garage", 2.8)?;
        let node = self
            .node_of_place(&place)
            .unwrap_or_else(|| "settlement".into());
        let i = self.car_of(a)?;
        let d = self.fleet_def(i).cloned().ok_or("нет такой машины")?;
        let c = &self.region.fleet.cars[i];
        if c.owner != "garage" {
            return Err("эту машину не сдают".into());
        }
        let (id, name, on) = (c.id.clone(), c.name.clone(), !c.rented);
        if on {
            if let Some(why) = self.law_no_lend("kupol") {
                return Err(why);
            }
            let rent = self.law_fair(&node, d.rent);
            self.pay_node(&node, rent, &format!("аренда: {name}"))?;
        }
        let c = &mut self.region.fleet.cars[i];
        c.rented = on;
        c.locked = !on;
        self.fact("vehicle_rent", json!({"vehicle": id, "on": on}));
        Ok(json!({"car": id, "rented": on, "price": d.rent}))
    }

    /// `vehicle_charge {car, on?}` near a charge post (a `charge` spot).
    fn a_vehicle_charge(&mut self, a: &Value) -> Res<Value> {
        let i = self.car_of(a)?;
        let at = self.region.fleet.cars[i].pos;
        if a["on"].as_bool() == Some(false) {
            self.region.fleet.cars[i].charging = None;
            return Ok(json!({"on": false}));
        }
        let place = self
            .spots_of("charge")
            .into_iter()
            .find(|s| dist(s.2, at) < 9.0)
            .map(|s| s.0)
            .ok_or("рядом нет зарядного столба")?;
        let node = self.node_of_place(&place).unwrap_or(place);
        self.region.fleet.cars[i].charging = Some(node);
        Ok(json!({"on": true}))
    }

    // ----- the page's side -----

    pub(crate) fn vehicle_json(&self) -> Value {
        let list: Vec<Value> = self
            .region
            .fleet
            .cars
            .iter()
            .enumerate()
            .filter(|(_, c)| !c.hidden)
            .map(|(i, c)| {
                let max = self
                    .region
                    .data
                    .vehicles
                    .get(&c.kind)
                    .map_or(100, |d| d.hull);
                let xz = self.region.geo.xz(c.pos);
                json!({
                    "id": c.id, "idx": i, "kind": c.kind, "livery": c.livery, "owner": c.owner,
                    "name": c.name, "locked": c.locked, "rented": c.rented,
                    "energy": (c.energy * 10.0).round() / 10.0, "hull": c.hull, "hull_max": max,
                    "cells": self.fleet_cells(i), "load": c.load, "load_g": self.fleet_load_g(i),
                    "parts": c.parts, "wreck": c.wreck, "temp": c.temp.round(),
                    "dead": self.fleet_able(i).dead, "seats": c.seats, "engine": c.engine,
                    "lights": c.lights, "siren": c.siren, "charging": c.charging,
                    "auto": c.go.is_some(), "heat": c.heat, "x": xz[0], "z": xz[1], "v": c.v,
                    "mine": c.rented || c.owner == "player", "says": self.voice_on(i),
                    "player": self.region.fleet.player.filter(|p| p.0 == i).map(|p| p.1),
                })
            })
            .collect();
        Value::Array(list)
    }

    /// The fixed part of the fleet for the page.
    pub(crate) fn fleet_json(&self) -> Value {
        let list: Vec<Value> = self
            .region
            .fleet
            .cars
            .iter()
            .enumerate()
            .map(|(i, c)| {
                json!({"id": c.id, "idx": i, "kind": c.kind, "livery": c.livery, "owner": c.owner, "name": c.name})
            })
            .collect();
        json!(list)
    }

    pub(crate) fn vehicle_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "region" {
            return None;
        }
        let id = match stage {
            "rover" => "v_rover1",
            "truck" => "v_truck1",
            _ => "v_apc1",
        };
        let i = self.fleet_index(id)?;
        let c = &mut self.region.fleet.cars[i];
        c.rented = true;
        c.locked = false;
        c.energy = 100.0;
        Some(Ok(json!({"car": id, "idx": i})))
    }

    /// Every vehicle as [`STRIDE`] numbers (layout in `cascade_web::MvpWorld`).
    pub fn vehicles_array(&self) -> Vec<f64> {
        let mut out = Vec::with_capacity(self.region.fleet.cars.len() * STRIDE);
        for (i, c) in self.region.fleet.cars.iter().enumerate() {
            let q = c.q.0.0;
            let seat = self.region.fleet.player.filter(|p| p.0 == i).map(|p| p.1);
            let mut flags = 0u32;
            let able = self.fleet_able(i);
            for (bit, on) in [
                (1, c.engine && able.drive > 0.0),
                (2, (c.lights || c.go.is_some()) && able.power),
                (4, c.braking),
                (8, c.wreck),
                (16, seat == Some(0)),
                (32, c.on_road),
                (64, c.siren && able.power),
                (128, c.locked),
                (256, c.wheels.iter().any(|w| w.slip)),
                (512, c.hidden),
                (1024, c.wheels.iter().all(|w| !w.contact)),
                (2048, self.t < c.horn_until && able.power),
                (4096, !able.power),
                (8192, c.hot || c.temp > 80.0),
                (16384, !able.brain),
            ] {
                if on {
                    flags |= bit;
                }
            }
            let max = self.region.data.vehicles.get(&c.kind).map_or(1, |d| d.hull);
            let w = |k: usize| c.wheels.get(k).map_or(0.0, |w| w.x);
            let last = c.wheels.len().saturating_sub(1);
            let driver = match c.driver() {
                "player" => 2.0,
                "" if c.go.is_none() || self.calls_out(&c.id) => 0.0,
                _ => 1.0,
            };
            let crates = c.load.iter().filter(|l| l.is_some()).count();
            out.extend_from_slice(&c.pos);
            out.extend_from_slice(&q);
            out.extend_from_slice(&[
                c.speed(),
                c.steer,
                c.turn,
                w(0),
                w(1),
                w(last.saturating_sub(1)),
                w(last),
                c.energy,
                c.hull as f64 / max.max(1) as f64,
                flags as f64,
                c.turret[0],
                c.turret[1],
                driver,
                crates as f64,
            ]);
            out.extend_from_slice(&c.vel);
        }
        out
    }

    /// The driver's input: throttle −1..1, steer −1..1 (+ right), brake 0..1,
    /// boost 0 or 1, turret yaw and pitch (radians, for the gunner), hand
    /// brake 0 or 1, the gunner's trigger 0 or 1.
    pub fn drive(&mut self, v: &[f64]) {
        let at = |i: usize| v.get(i).copied().filter(|x| x.is_finite()).unwrap_or(0.0);
        self.region.fleet.drive = Drive {
            throttle: at(0).clamp(-1.0, 1.0),
            steer: at(1).clamp(-1.0, 1.0),
            brake: at(2).clamp(0.0, 1.0),
            boost: at(3) > 0.5,
            turret: [at(4), at(5)],
            hand: at(6) > 0.5,
            fire: at(7) > 0.5,
        };
        let Some((i, seat)) = self.region.fleet.player else {
            return;
        };
        let gunner = self.fleet_def(i).is_some_and(|d| {
            d.turret.is_some() && d.seats.get(seat).is_some_and(|s| s.id == "gunner")
        });
        if gunner && self.fleet_able(i).gun > 0.0 {
            self.region.fleet.cars[i].turret = [at(4), at(5).clamp(-0.35, 0.9)];
        }
    }
}

/// Between the first and the last axle, metres.
pub(crate) fn wheelbase(d: &VehicleDef) -> f64 {
    let (mut a, mut b) = (f64::MAX, f64::MIN);
    for w in &d.wheels {
        a = a.min(w[1]);
        b = b.max(w[1]);
    }
    (b - a).max(1.0)
}

fn unit2(a: P2) -> P2 {
    let l = a[0].hypot(a[1]);
    if l > 1e-9 {
        [a[0] / l, a[1] / l]
    } else {
        [1.0, 0.0]
    }
}

/// Between two rotations, straight and normalised.
fn nlerp(a: Quat, b: Quat, t: f64) -> Quat {
    let (p, q) = (a.0, b.0);
    let d: f64 = (0..4).map(|k| p[k] * q[k]).sum();
    let s = if d < 0.0 { -1.0 } else { 1.0 };
    let mut o = [0.0; 4];
    for (k, v) in o.iter_mut().enumerate() {
        *v = p[k] + (q[k] * s - p[k]) * t;
    }
    Quat(o).normalized()
}

/// Half a crate: its centre above the floor of a cell.
pub const CRATE_HALF: f64 = SCU * 0.5;

/// How far a driver sees one who comes head-on in the lane, metres.
const HEAD_ON: f64 = 150.0;
/// How far a driver keeps to the shoulder then, metres.
const SHOULDER: f64 = 1.0;

#[cfg(test)]
mod tests {
    use super::super::super::World;
    use super::*;

    mod every_unit;

    fn enter(w: &mut World, id: &str) -> usize {
        let i = w.fleet_index(id).unwrap();
        let c = &mut w.region.fleet.cars[i];
        c.rented = true;
        c.locked = false;
        let eye = c.to_system([-1.4, 1.4, -0.1]);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let r = w.act(&json!({"kind": "vehicle_enter", "car": id, "seat": 0, "actor_pos": eye}));
        assert_eq!(r["ok"], true, "{r}");
        i
    }

    fn run(w: &mut World, s: f64, d: [f64; 7]) {
        for _ in 0..(s * 60.0) as usize {
            w.drive(&d);
            w.vehicle_tick(1.0 / 60.0);
            w.t += 1.0 / 60.0;
        }
    }

    #[test]
    fn a_rover_rests_drives_brakes_and_turns_on_the_main_road() {
        let mut w = World::new(1);
        let i = enter(&mut w, "v_rover1");
        // On the main road out of the settlement.
        let r = w.region.roads.route("settlement", "hub").unwrap();
        let p = w.region.roads.along(&r, 400.0, 2.0);
        w.fleet_place(i, p.x, p.z, p.yaw);
        run(&mut w, 2.0, [0.0; 7]);
        let c = &w.region.fleet.cars[i];
        assert!(len(c.vel) < 0.2, "rests on its springs: {:?}", len(c.vel));
        assert!(c.wheels.iter().all(|w| w.contact));
        assert!(dot(c.up(), norm(sub(c.pos, MOON_CENTER))) > 0.97);
        let from = c.pos;
        run(&mut w, 6.0, [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
        let v = w.region.fleet.cars[i].speed();
        assert!(v > 17.0 && v < 30.0, "after 6 s of throttle: {v}");
        assert!(dist(from, w.region.fleet.cars[i].pos) > 50.0);
        run(&mut w, 6.0, [0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0]);
        let v = w.region.fleet.cars[i].speed();
        assert!(v.abs() < 0.4, "the brake stops it: {v}");
        // A full lock at a walking pace turns it to the right.
        let yaw0 = w.fleet_at(i).1;
        run(&mut w, 3.0, [0.35, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
        let d = wrap(w.fleet_at(i).1 - yaw0);
        assert!(d < -0.4, "+ steer turns right: {d}");
        assert_eq!(w.region.fleet.cars[i].hull, 100, "no damage from driving");
    }

    #[test]
    fn a_truck_follows_the_road_by_itself_and_stops_at_the_end() {
        let mut w = World::new(1);
        let i = w.fleet_index("tr1").unwrap();
        let r = w.region.roads.route("settlement", "smelter").unwrap();
        let lane = w.fleet_lane(&r);
        let p = w.region.roads.along(&r, 0.0, 2.0);
        w.fleet_place(i, p.x, p.z, p.yaw);
        w.region.fleet.cars[i].hidden = false;
        w.fleet_go(i, &lane, 17.0);
        let way = w.fleet_left(i).unwrap();
        assert!((way - r.len).abs() < 60.0, "{way} against {}", r.len);
        let mut t = 0.0;
        let mut worst: f64 = 0.0;
        while w.fleet_left(i).is_some() && t < 600.0 {
            w.vehicle_tick(1.0 / 30.0);
            w.t += 1.0 / 30.0;
            t += 1.0 / 30.0;
            let (xz, _) = w.fleet_at(i);
            let (_, _, side) = w.region.roads.nearest(xz[0], xz[1]).unwrap();
            worst = worst.max(side.abs());
        }
        assert!(w.fleet_left(i).is_none(), "arrived in {t:.0} s");
        assert!(t < r.len / 17.0 * 1.5 + 20.0, "{t:.0} s for {:.0} m", r.len);
        assert!(worst < 5.0, "it keeps to the road: {worst:.1} m aside");
        let (xz, _) = w.fleet_at(i);
        let end = lane[lane.len() - 1];
        assert!((xz[0] - end[0]).hypot(xz[1] - end[1]) < 8.0);
    }

    /// A truck on its lane, a rover of the player 200 m ahead that comes with
    /// 14 m/s, `right` metres to the right of the truck's line: the truck's
    /// speed when they are nearest, how far aside it is, the horns.
    fn meets(right: f64) -> (f64, f64, usize) {
        let mut w = World::new(1);
        let i = w.fleet_index("tr1").unwrap();
        let r = w.region.roads.route("settlement", "smelter").unwrap();
        let lane = w.fleet_lane(&r);
        let p = w.region.roads.along(&r, 900.0, 2.25);
        w.fleet_place(i, p.x, p.z, p.yaw);
        w.region.fleet.cars[i].hidden = false;
        let near = (0..lane.len())
            .min_by(|a, b| {
                let far = |k: usize| (lane[k][0] - p.x).hypot(lane[k][1] - p.z);
                far(*a).total_cmp(&far(*b))
            })
            .unwrap();
        w.fleet_go(i, &lane[near + 1..], 16.0);
        w.region.fleet.cars[i].v = 14.0;
        let j = enter(&mut w, "v_rover1");
        let (mut s, mut best, mut out) = (1100.0, f64::MAX, (0.0, 0.0));
        let from = w.facts.len();
        for _ in 0..60 * 12 {
            // The rover is led by hand along the same lane, against the way.
            s -= 14.0 / 60.0;
            let q = w.region.roads.along(&r, s, 2.25 + right);
            w.fleet_place(j, q.x, q.z, q.yaw + std::f64::consts::PI);
            let v = scale(w.region.fleet.cars[j].fwd(), 14.0);
            w.region.fleet.cars[j].vel = v;
            w.fleet_follow(i, 1.0 / 60.0, true);
            w.t += 1.0 / 60.0;
            let c = &w.region.fleet.cars[i];
            let gap = dist(c.pos, w.region.fleet.cars[j].pos);
            if gap < best {
                best = gap;
                out = (c.v, c.go.as_ref().map_or(0.0, |g| g.aside));
            }
            if gap < 6.6 && right.abs() < 0.5 {
                break;
            }
        }
        let horns = w.facts[from..].iter().filter(|f| f.kind == "horn").count();
        (out.0, out.1, horns)
    }

    #[test]
    fn a_driver_makes_room_for_one_who_comes_head_on() {
        // In its lane: it brakes, keeps to the shoulder and sounds the horn once.
        let (v, aside, horns) = meets(0.0);
        assert!(v < 3.0, "it all but stands when they meet: {v:.1} m/s");
        assert!(aside > 0.6, "it keeps to the shoulder: {aside:.2} m");
        assert_eq!(horns, 1);
        // In the lane of one's own: nothing happens.
        let (v, aside, horns) = meets(-4.5);
        assert!(v > 12.0, "it goes on: {v:.1} m/s");
        assert!(aside < 0.01 && horns == 0, "{aside:.2} m, {horns} horns");
    }

    /// How deep two vehicles stand in each other, metres (0: apart).
    fn deep(w: &World, i: usize, j: usize) -> f64 {
        let half = |k: usize| {
            let d = w.fleet_def(k).unwrap();
            [d.wid * 0.5, d.len * 0.5]
        };
        let axes = |k: usize| {
            let (sn, cs) = w.fleet_at(k).1.sin_cos();
            [[cs, -sn], [-sn, -cs]]
        };
        overlap(
            (w.fleet_at(i).0, axes(i), half(i)),
            (w.fleet_at(j).0, axes(j), half(j)),
        )
        .map_or(0.0, |x| x.1)
    }

    /// A vehicle `id` on the road from the settlement to the smelter, `s`
    /// metres along it, `side` metres to the right of its middle; `back`: it
    /// looks the other way.
    fn on_road(w: &mut World, id: &str, s: f64, side: f64, back: bool) -> usize {
        let i = w.fleet_index(id).unwrap();
        let r = w.region.roads.route("settlement", "smelter").unwrap();
        let p = w.region.roads.along(&r, s, side);
        let yaw = if back { p.yaw + PI } else { p.yaw };
        w.fleet_place(i, p.x, p.z, yaw);
        w.region.fleet.cars[i].hidden = false;
        i
    }

    /// Its lane from metre `s` of that road on (`back`: to its beginning).
    fn lane_from(w: &World, s: f64, back: bool) -> Vec<[f64; 2]> {
        let (a, b) = if back {
            ("smelter", "settlement")
        } else {
            ("settlement", "smelter")
        };
        let r = w.region.roads.route(a, b).unwrap();
        let lane = w.fleet_lane(&r);
        let s = if back { r.len - s } else { s };
        let p = w.region.roads.along(&r, s, 2.25);
        let far = |q: &[f64; 2]| (q[0] - p.x).hypot(q[1] - p.z);
        let k = (0..lane.len())
            .min_by(|a, b| far(&lane[*a]).total_cmp(&far(&lane[*b])))
            .unwrap();
        lane[(k + 1).min(lane.len() - 1)..].to_vec()
    }

    /// Somebody stands on the road and sees everything.
    fn looks(w: &mut World, s: f64) {
        let r = w.region.roads.route("settlement", "smelter").unwrap();
        let p = w.region.roads.along(&r, s, -14.0);
        let e = w.region.geo.point(&w.terrain, p.x, p.z, 1.7);
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
    }

    /// An armoured car at fourteen metres a second is called back; a truck
    /// that somebody drives is at metre `s` of the road, `back`: it comes the
    /// other way. The deepest touch, the fastest move and turn of the car,
    /// how far it has turned.
    fn called_back(mut s: f64, back: bool) -> (f64, f64, f64, f64) {
        let mut w = World::new(1);
        looks(&mut w, 960.0);
        let i = on_road(&mut w, "sp_apc1", 900.0, 2.25, false);
        w.region.fleet.cars[i].v = 14.0;
        let j = on_road(&mut w, "v_truck1", s, 2.25, false);
        let way = lane_from(&w, 900.0, true);
        w.fleet_go(i, &way, 20.0);
        let (a, b) = if back {
            ("smelter", "settlement")
        } else {
            ("settlement", "smelter")
        };
        let r = w.region.roads.route(a, b).unwrap();
        let yaw0 = w.fleet_at(i).1;
        let (mut v, mut worst, mut leap, mut spin) = (16.0f64, 0.0f64, 0.0f64, 0.0f64);
        for _ in 0..60 * 26 {
            // The driver of the truck brakes for what is before it.
            let c = &w.region.fleet.cars[j];
            let l = c.to_local(w.region.fleet.cars[i].pos);
            let free = if l[2] < 0.0 && l[0].abs() < 3.4 {
                -l[2] - 7.8
            } else {
                1e3
            };
            let most = (2.0 * 4.0 * free.max(0.0)).sqrt().min(16.0);
            v = (v + 2.0 / 60.0).min(most).max(v - 6.0 / 60.0);
            s += if back { -v } else { v } / 60.0;
            let q = w
                .region
                .roads
                .along(&r, if back { r.len - s } else { s }, 2.25);
            w.fleet_place(j, q.x, q.z, q.yaw);
            let vel = scale(w.region.fleet.cars[j].fwd(), v);
            w.region.fleet.cars[j].vel = vel;
            w.region.fleet.cars[j].v = v;
            let (from, yaw) = w.fleet_at(i);
            w.fleet_follow(i, 1.0 / 60.0, true);
            w.t += 1.0 / 60.0;
            let (to, yaw2) = w.fleet_at(i);
            leap = leap.max((to[0] - from[0]).hypot(to[1] - from[1]) * 60.0);
            spin = spin.max(wrap(yaw2 - yaw).abs() * 60.0);
            worst = worst.max(deep(&w, i, j));
        }
        (worst, leap, spin, wrap(w.fleet_at(i).1 - yaw0).abs())
    }

    #[test]
    fn a_car_turns_back_when_nobody_comes() {
        for (s, back) in [(860.0, false), (1040.0, true), (990.0, true)] {
            let (deep, leap, spin, turned) = called_back(s, back);
            assert!(deep < 0.01, "{s}: it turned into the truck: {deep:.2} m");
            assert!(leap < 22.0, "{s}: no leap: {leap:.0} m/s");
            assert!(spin < 1.8, "{s}: no spin on the spot: {spin:.1} rad/s");
            assert!(turned > 2.6, "{s}: it has turned back: {turned:.1} rad");
        }
    }

    /// A truck of the network comes along its lane; a rover stands there.
    /// The deepest touch, the longest stop, how far off its lane it is at the
    /// end, how far from the road's middle it went.
    fn passes(set: impl FnOnce(&mut World) -> Option<usize>) -> (f64, f64, f64, f64) {
        let mut w = World::new(1);
        looks(&mut w, 1000.0);
        let i = on_road(&mut w, "tr1", 860.0, 2.25, false);
        let j = on_road(&mut w, "v_rover1", 1000.0, 2.0, false);
        w.region.fleet.cars[j].still = 9.0;
        let other = set(&mut w);
        let way = lane_from(&w, 860.0, false);
        w.fleet_go(i, &way, 16.0);
        w.region.fleet.cars[i].v = 14.0;
        let (mut worst, mut idle, mut stop, mut wide) = (0.0f64, 0.0, 0.0f64, 0.0f64);
        for _ in 0..60 * 60 {
            for k in [Some(i), other].into_iter().flatten() {
                w.fleet_follow(k, 1.0 / 60.0, true);
            }
            w.t += 1.0 / 60.0;
            worst = worst.max(deep(&w, i, j));
            if let Some(k) = other {
                worst = worst.max(deep(&w, i, k));
            }
            let c = &w.region.fleet.cars[i];
            idle = if c.v < 0.1 { idle + 1.0 / 60.0 } else { 0.0 };
            stop = stop.max(idle);
            let xz = w.fleet_at(i).0;
            let side = w.region.roads.nearest(xz[0], xz[1]).unwrap().2;
            wide = wide.max(side.abs());
        }
        let aside = w.region.fleet.cars[i].go.as_ref().unwrap().aside;
        (worst, stop, aside.abs(), wide)
    }

    #[test]
    fn a_truck_goes_round_a_rover_that_stands_in_its_lane() {
        let (deep, stop, aside, wide) = passes(|_| None);
        assert!(deep < 0.01, "it touches it: {deep:.2} m");
        assert!(stop < 1.0, "it need not stop: {stop:.1} s");
        assert!(aside < 0.05, "back in its lane: {aside:.2} m aside");
        assert!(wide < 5.0, "it stays on the road: {wide:.1} m");
    }

    #[test]
    fn a_truck_lets_another_pass_before_it_goes_round() {
        let (deep, stop, aside, _) = passes(|w| {
            let k = on_road(w, "tr2", 1130.0, 2.25, true);
            let q = {
                let r = w.region.roads.route("smelter", "settlement").unwrap();
                w.region.roads.along(&r, r.len - 1130.0, 2.25)
            };
            w.fleet_place(k, q.x, q.z, q.yaw);
            let way = lane_from(w, 1130.0, true);
            w.fleet_go(k, &way, 16.0);
            w.region.fleet.cars[k].v = 14.0;
            Some(k)
        });
        assert!(deep < 0.01, "they touch: {deep:.2} m");
        assert!(stop < 12.0, "it goes on when the road is free: {stop:.1} s");
        assert!(aside < 0.05, "back in its lane: {aside:.2} m aside");
    }

    /// A rover stands right before the bumper of a vehicle `id`, `gap` metres
    /// from it, another one `behind` metres after it; the way goes on (or
    /// back). The deepest touch, the fastest move backwards, how far it has
    /// come after forty seconds.
    fn shut_in(id: &str, gap: f64, behind: Option<f64>, back: bool) -> (f64, f64, f64) {
        let mut w = World::new(1);
        looks(&mut w, 1000.0);
        let i = on_road(&mut w, id, 990.0, 2.25, false);
        let half = w.fleet_def(i).unwrap().len * 0.5;
        let j = on_road(&mut w, "v_rover1", 990.0 + half + 1.85 + gap, 2.25, true);
        w.region.fleet.cars[j].still = 9.0;
        let other = behind.map(|m| {
            let k = on_road(&mut w, "v_rover2", 990.0 - half - 1.85 - m, 2.25, false);
            w.region.fleet.cars[k].still = 9.0;
            k
        });
        let from = w.fleet_at(i).0;
        let way = lane_from(&w, 990.0, back);
        w.fleet_go(i, &way, 16.0);
        let (mut worst, mut least) = (0.0f64, 0.0f64);
        for _ in 0..60 * 40 {
            w.fleet_follow(i, 1.0 / 60.0, true);
            w.t += 1.0 / 60.0;
            for k in [Some(j), other].into_iter().flatten() {
                worst = worst.max(deep(&w, i, k));
            }
            least = least.min(w.region.fleet.cars[i].speed());
        }
        let to = w.fleet_at(i).0;
        (worst, least, (to[0] - from[0]).hypot(to[1] - from[1]))
    }

    #[test]
    fn who_stands_too_near_backs_up_first() {
        // On past the rover, and back past oneself with the rover before the
        // bumper: a few metres backwards, then the way round.
        for (id, gap, back) in [
            ("tr1", 1.5, false),
            ("tr1", 3.0, false),
            ("sp_apc1", 1.5, true),
            ("sp_apc1", 3.0, true),
            ("tr1", 2.0, true),
        ] {
            let (deep, least, far) = shut_in(id, gap, None, back);
            assert!(deep < 0.01, "{id}, {gap} m, {back}: a touch: {deep:.2} m");
            assert!(least < -0.8, "{id}, {gap} m, {back}: backwards {least:.1}");
            assert!(far > 100.0, "{id}, {gap} m, {back}: it is gone: {far:.0} m");
        }
        // Shut in from both sides it stands and touches nobody.
        let (deep, _, far) = shut_in("tr1", 1.5, Some(1.5), false);
        assert!(deep < 0.01, "shut in: a touch: {deep:.2} m");
        assert!(far < 8.0, "shut in: it stands, then shoves: {far:.1} m");
    }

    #[test]
    fn nose_to_nose_with_the_player_it_is_the_other_who_backs_up() {
        let mut w = World::new(1);
        // Near a gate: there nobody goes round anybody.
        let i = on_road(&mut w, "tr1", 24.0, 2.25, true);
        let r = w.region.roads.route("smelter", "settlement").unwrap();
        let p = w.region.roads.along(&r, r.len - 24.0, 2.25);
        w.fleet_place(i, p.x, p.z, p.yaw);
        let j = enter(&mut w, "v_rover1");
        let q = w.region.roads.along(&r, r.len - 24.0 + 7.4, 2.25);
        w.fleet_place(j, q.x, q.z, q.yaw + PI);
        let e = w.region.fleet.cars[j].to_system([0.0, 1.4, 0.0]);
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 2.0]);
        let way = lane_from(&w, 24.0, true);
        w.fleet_go(i, &way, 12.0);
        let from = w.fleet_at(i).0;
        for k in 0..60 * 14 {
            w.fleet_follow(i, 1.0 / 60.0, true);
            w.t += 1.0 / 60.0;
            assert!(deep(&w, i, j) < 0.01, "a touch after {k} steps");
        }
        let to = w.fleet_at(i).0;
        let gone = (to[0] - from[0]).hypot(to[1] - from[1]);
        assert!((6.0..10.0).contains(&gone), "it made room: {gone:.1} m");
    }

    #[test]
    fn where_ways_cross_the_player_goes_first() {
        let mut w = World::new(1);
        let i = on_road(&mut w, "tr1", 900.0, 2.25, false);
        let way = lane_from(&w, 900.0, false);
        w.fleet_go(i, &way, 12.0);
        w.region.fleet.cars[i].v = 10.0;
        let j = enter(&mut w, "v_rover1");
        let r = w.region.roads.route("settlement", "smelter").unwrap();
        let (mut nearest, mut slowest, mut across) = (f64::MAX, f64::MAX, -26.0);
        for _ in 0..60 * 9 {
            // The rover comes from the side, over the road, at six metres a second.
            across += 6.0 / 60.0;
            let q = w.region.roads.along(&r, 945.0, across);
            w.fleet_place(j, q.x, q.z, q.yaw - PI * 0.5);
            let v = scale(w.region.fleet.cars[j].fwd(), 6.0);
            w.region.fleet.cars[j].vel = v;
            w.fleet_follow(i, 1.0 / 60.0, true);
            w.t += 1.0 / 60.0;
            assert!(deep(&w, i, j) < 0.01, "they touch at {across:.1} m");
            let gap = dist(w.region.fleet.cars[i].pos, w.region.fleet.cars[j].pos);
            nearest = nearest.min(gap);
            slowest = slowest.min(w.region.fleet.cars[i].v);
        }
        assert!(nearest > 8.0, "room before the rover: {nearest:.1} m");
        assert!(slowest < 6.0, "it lets him pass: {slowest:.1} m/s");
        assert!(w.region.fleet.cars[i].v > 4.0, "then it goes on");
    }

    #[test]
    fn a_truck_waits_and_sounds_the_horn_where_there_is_no_way_round() {
        let mut w = World::new(1);
        looks(&mut w, 1000.0);
        let i = on_road(&mut w, "tr1", 940.0, 2.25, false);
        let j = on_road(&mut w, "v_truck1", 1000.0, 0.0, false);
        let (xz, yaw) = w.fleet_at(j);
        w.fleet_place(j, xz[0], xz[1], yaw + PI * 0.5);
        w.region.fleet.cars[j].still = 9.0;
        let way = lane_from(&w, 940.0, false);
        w.fleet_go(i, &way, 16.0);
        let from = w.facts.len();
        for _ in 0..60 * 70 {
            w.fleet_follow(i, 1.0 / 60.0, true);
            w.t += 1.0 / 60.0;
            assert!(deep(&w, i, j) < 0.01, "it drives through him");
        }
        let horns = w.facts[from..].iter().filter(|f| f.kind == "horn").count();
        assert!((3..12).contains(&horns), "{horns} horns in a minute");
        // Nobody comes to drive it away: it is shoved off the road, slowly,
        // and the goods go on. Never does one drive through the other.
        let mut last = w.region.fleet.cars[j].pos;
        for _ in 0..60 * 150 {
            w.fleet_follow(i, 1.0 / 60.0, true);
            assert!(deep(&w, i, j) < 0.05, "it drives through him");
            let now = w.region.fleet.cars[j].pos;
            assert!(dist(last, now) < 0.05, "it is shoved, not thrown");
            last = now;
        }
        let gone = dist(w.region.fleet.cars[i].pos, w.region.fleet.cars[j].pos);
        assert!(gone > 60.0, "{gone:.0} m");
    }

    #[test]
    fn a_start_of_the_debugger_takes_one_out_at_any_speed() {
        let mut w = World::new(1);
        let i = enter(&mut w, "v_rover1");
        let c = &mut w.region.fleet.cars[i];
        c.vel = scale(c.fwd(), 15.0);
        let r = w.act(&json!({"kind": "vehicle_leave"}));
        assert_eq!(r["ok"], false, "nobody jumps out at full speed: {r}");
        let r = w.act(&json!({"kind": "vehicle_leave", "force": true}));
        assert_eq!(r["ok"], true, "{r}");
        assert!(w.region.fleet.player.is_none());
        assert_eq!(len(w.region.fleet.cars[i].vel), 0.0, "it stands");
    }

    #[test]
    fn a_wall_stops_a_rover_and_the_blow_is_damage() {
        let mut w = World::new(1);
        let i = enter(&mut w, "v_rover1");
        // The last solid of the outpost behind its pad, high enough, with flat ground before it.
        let pl = w.places.get("outpost").unwrap().clone();
        let floor = pl.flatten.as_ref().unwrap().radius;
        let s = pl
            .solids
            .iter()
            .filter(|s| s.max[1] - s.min[1] > 2.5 && s.min[1] < 0.3)
            .filter(|s| s.max[2] < floor - 20.0)
            .max_by(|a, b| a.max[2].total_cmp(&b.max[2]))
            .unwrap()
            .clone();
        let x = (s.min[0] + s.max[0]) * 0.5;
        let start = pl.frame.to_system([x, 0.0, s.max[2] + 20.0]);
        let xz = w.region.geo.xz(start);
        w.fleet_place(i, xz[0], xz[1], 0.0);
        w.region.fleet.cars[i].q = Rot(Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z));
        run(&mut w, 6.0, [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
        let l = pl.frame.to_local(w.region.fleet.cars[i].pos);
        assert!(l[2] > s.max[2] + 1.0, "it did not go through: {l:?} {s:?}");
        assert!(w.region.fleet.cars[i].hull < 100);
    }
}
