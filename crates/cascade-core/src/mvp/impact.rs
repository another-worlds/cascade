//! What a shot does to the world. Alex, 2026-12-23: «мир не реагирует на
//! стрельбу и нет повреждений».
//!
//! One function traces every shot of the player's carbine, of the ship's nose
//! guns and every bolt that missed the player: [`World::shot_trace`] takes the
//! nearest of the walls, floors and grounds, the vehicles and people of the
//! district, the gunmen of an outpost, crates, terminals, rocks, the station's
//! shuttles, the guards' drones and the player's own ship.
//! [`World::shot_lands`] does what follows from it:
//!
//! - every hit is a fact `impact {n, at, normal, on, mat, power}`; on what
//!   stands still it leaves a mark, kept in a ring of [`MARKS`] (its number is
//!   the seed of its look, ADR 0004);
//! - a crate loses mass with every hit and breaks at the fourth: its goods are
//!   spilled (whole grams into [`Impact::spilled_g`]) and its contract fails;
//! - a terminal goes dark and refuses to work until somebody restores it
//!   (`screen_fix`, [`SCREEN_FIX_S`] at the terminal) or the port's service
//!   does after [`SCREEN_BACK_S`];
//! - a lamp bursts: only the page knows its lamps, so it names the one at the
//!   point of a fresh impact (`lamp_hit`), and the core keeps it dark;
//! - people near a shot duck and run ([`Impact::panic`]), and in an inhabited
//!   place it is a crime ([`World::shot_reported`]) that the guards answer
//!   (`guard.rs`).
//!
//! Decided by the agent as Star Citizen does it, Лёша не смотрел: the numbers.
use super::World;
use super::economy::{HAND_REACH, ItemKind, Loc, Res, SCU};
use super::fight::{NPC_R, ray_capsule};
use super::math::{V3, add, dist, dot, len, mad, norm, scale, sub};
use super::places::Solid;
use super::terrain::{PLANET, R_P};
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::{BTreeMap, VecDeque};

/// Marks that the world keeps, the oldest goes first.
pub const MARKS: usize = 240;
/// A carbine's bolt flies on this far; past its range it is spent.
pub const REACH: f64 = 160.0;
pub const SPENT_DMG: i64 = 8;
/// A crate breaks after this much damage; every hit before lets out this
/// share of its mass.
pub const CRATE_HP: i64 = 100;
pub const CRATE_LEAK: i64 = 25;
/// A hit this close to the middle of a terminal's screen puts it out, metres.
pub const SCREEN_R: f64 = 0.8;
/// The port's service restores it after this long; a person in this long.
pub const SCREEN_BACK_S: f64 = 300.0;
pub const SCREEN_FIX_S: f64 = 4.0;
/// A burst lamp is changed after this long.
pub const LAMP_BACK_S: f64 = 240.0;
/// A lamp is named within this of a fresh impact, metres and seconds.
pub const LAMP_R: f64 = 1.6;
pub const LAMP_FRESH_S: f64 = 3.0;
/// People this close to a shot duck and run, for this long.
pub const PANIC_R: f64 = 60.0;
pub const PANIC_S: f64 = 14.0;
/// A place reports a shooting once in this long, seconds.
pub const REPORT_EVERY: f64 = 4.0;
/// Hit this recently, the player shoots back in self-defence.
pub const DEFENCE_S: f64 = 10.0;
/// What a bolt of the ship's guns does to a vehicle, a person or a crate.
pub const GUN_HARD_DMG: i64 = 60;

/// What a thing is made of: what the page draws and plays.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Mat {
    Metal,
    Glass,
    Concrete,
    Regolith,
    Sand,
    Rock,
    Screen,
    Crate,
    Body,
}

/// What fired: how deep a mark it leaves.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Arms {
    Carbine,
    Rifle,
    ShipGun,
}

impl Arms {
    pub fn power(self) -> u8 {
        match self {
            Arms::Carbine => 1,
            Arms::Rifle => 2,
            Arms::ShipGun => 3,
        }
    }
}

/// What a shot met.
#[derive(Clone, Debug, PartialEq)]
pub enum On {
    Wall,
    Ground,
    /// A vehicle or a person of the district: a target of `region_ray`.
    Target(String),
    /// A gunman of an outpost.
    Gunman(usize, usize),
    Crate(String),
    Terminal(String),
    Rock(String),
    Shuttle(usize),
    Drone(u64),
    /// The player's own ship.
    Ship,
}

impl On {
    /// The word of the `impact` fact.
    pub fn word(&self) -> &'static str {
        match self {
            On::Wall => "wall",
            On::Ground => "ground",
            On::Target(t) if t.starts_with("car:") => "car",
            On::Target(_) | On::Gunman(..) => "person",
            On::Crate(_) => "crate",
            On::Terminal(_) => "terminal",
            On::Rock(_) => "rock",
            On::Shuttle(_) => "shuttle",
            On::Drone(_) => "drone",
            On::Ship => "ship",
        }
    }
}

/// Where a shot ends.
#[derive(Clone, Debug, PartialEq)]
pub struct Trace {
    /// Metres along the ray.
    pub t: f64,
    /// The point and the surface's normal, system frame.
    pub at: V3,
    pub normal: V3,
    pub on: On,
    pub mat: Mat,
    /// The place it belongs to, or "".
    pub place: String,
}

/// A mark that a shot left. The number is the seed of its look.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Mark {
    pub n: u64,
    /// "" for the system frame, "ship" for the ship's own.
    pub frame: &'static str,
    pub pos: V3,
    pub normal: V3,
    pub mat: Mat,
    pub power: u8,
    pub t: f64,
}

/// A terminal that a shot put out.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Dark {
    pub id: String,
    pub place: String,
    pub since: f64,
    pub until: f64,
    /// Somebody restores it since then.
    pub fixing: Option<f64>,
}

/// A lamp that a shot burst, by the page's name for it.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct LampOut {
    pub id: String,
    pub at: V3,
    pub until: f64,
}

/// Fear round a shot.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Panic {
    pub place: String,
    pub at: V3,
    pub since: f64,
    pub until: f64,
}

/// What shots have done to the world so far.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Impact {
    pub marks: VecDeque<Mark>,
    /// The last impact's number, and the fresh ones (number, point, time).
    pub n: u64,
    pub fresh: VecDeque<(u64, V3, f64)>,
    pub dark: Vec<Dark>,
    pub lamps: Vec<LampOut>,
    /// The damage of crates by their ids.
    pub crates: BTreeMap<String, i64>,
    /// Goods that broken crates let out, grams.
    pub spilled_g: i64,
    pub panic: Option<Panic>,
    pub next_report: f64,
}

impl Impact {
    pub fn is_dark(&self, terminal: &str) -> bool {
        self.dark.iter().any(|d| d.id == terminal)
    }
}

/// The boxes of the player's ship for shots, ship-local: the body and the
/// engines with their pylons.
const SHIP_BOXES: [(V3, V3); 3] = [
    ([-2.6, -1.7, -9.0], [2.6, 2.9, 9.0]),
    ([-5.0, -1.4, -0.5], [-2.6, 1.0, 8.0]),
    ([2.6, -1.4, -0.5], [5.0, 1.0, 8.0]),
];

/// Along a ray to a box: (metres, normal). From inside, to the wall ahead.
fn ray_box(o: V3, d: V3, min: V3, max: V3, reach: f64) -> Option<(f64, V3)> {
    let (mut t0, mut t1) = (f64::MIN, f64::MAX);
    let (mut n0, mut n1) = ([0.0; 3], [0.0; 3]);
    for i in 0..3 {
        if d[i].abs() < 1e-12 {
            if o[i] < min[i] || o[i] > max[i] {
                return None;
            }
            continue;
        }
        let (a, b) = ((min[i] - o[i]) / d[i], (max[i] - o[i]) / d[i]);
        let (lo, hi) = if a < b { (a, b) } else { (b, a) };
        let s = -d[i].signum();
        if lo > t0 {
            t0 = lo;
            n0 = [0.0; 3];
            n0[i] = s;
        }
        if hi < t1 {
            t1 = hi;
            n1 = [0.0; 3];
            n1[i] = s;
        }
    }
    let (t, n) = if t0 > 0.0 { (t0, n0) } else { (t1, n1) };
    (t0 <= t1 && t > 0.0 && t <= reach).then_some((t, n))
}

/// Along a ray to a ball: metres, from outside only.
fn ray_ball(o: V3, d: V3, c: V3, r: f64, reach: f64) -> Option<f64> {
    let m = sub(o, c);
    let (b, q) = (dot(m, d), dot(m, m) - r * r);
    let disc = b * b - q;
    if q < 0.0 || disc < 0.0 {
        return None;
    }
    let t = -b - disc.sqrt();
    (t > 0.0 && t <= reach).then_some(t)
}

/// What a solid of a place is made of.
fn solid_mat(place: &str, kind: &str) -> Mat {
    match kind {
        "glass" | "greenhouse" | "dome" => Mat::Glass,
        "console" | "screen" | "screenwall" | "server" | "dispenser" | "charger" => Mat::Screen,
        "rock" | "rockmass" | "rubble" | "ice" | "slag" => Mat::Rock,
        "rib" if place == "raiders" => Mat::Rock,
        "quay" | "pier" | "metro" | "building" | "porch" | "wall" | "hutwall" | "fort"
        | "block" | "service" | "airlock" | "partition" | "ledge" | "cover" | "island"
        | "column" | "hab" | "chimney" | "stairs" => Mat::Concrete,
        "mass" | "hangar" | "roof" | "lining" | "floor" if place == "city" => Mat::Concrete,
        "bed_plants" => Mat::Sand,
        _ => Mat::Metal,
    }
}

/// What a floor of a place is made of.
fn floor_mat(place: &str, id: &str, region: bool) -> Mat {
    match id {
        "settlement_town" | "settlement_field" | "outpost_ground" => Mat::Regolith,
        _ if place == "city" || region => Mat::Concrete,
        _ => Mat::Metal,
    }
}

impl World {
    // ----- the trace -----

    /// The place and the material at a point of a wall or a floor; the last
    /// one says that it is open ground.
    fn surface_at(&self, at: V3) -> (String, Mat, bool) {
        const E: f64 = 0.02;
        let mut best: Option<(f64, String, Mat, bool)> = None;
        for (pid, pl) in &self.places.list {
            let r = if pl.region {
                pl.radius.max(60.0) * 1.5
            } else {
                4_200.0
            };
            if dist(pl.frame.origin, at) > r {
                continue;
            }
            let p = pl.frame.to_local(at);
            let holds = |s: &Solid| (0..3).all(|k| p[k] >= s.min[k] - E && p[k] <= s.max[k] + E);
            for s in pl.solids.iter().filter(|s| holds(s)) {
                let gap = (0..3)
                    .map(|k| (p[k] - s.min[k]).abs().min((p[k] - s.max[k]).abs()))
                    .fold(f64::MAX, f64::min);
                if gap < E && best.as_ref().is_none_or(|b| gap < b.0) {
                    best = Some((gap, pid.clone(), solid_mat(pid, &s.kind), false));
                }
            }
            for f in &pl.floors {
                let gap = (p[1] - f.y).abs();
                if gap < E
                    && p[0] >= f.min[0]
                    && p[0] <= f.max[0]
                    && p[2] >= f.min[1]
                    && p[2] <= f.max[1]
                    && best.as_ref().is_none_or(|b| gap < b.0)
                {
                    let mat = floor_mat(pid, &f.id, pl.region);
                    best = Some((gap, pid.clone(), mat, mat == Mat::Regolith));
                }
            }
        }
        match best {
            Some((_, place, mat, ground)) => (place, mat, ground),
            None if at[1] > R_P * 3.0 => (String::new(), Mat::Regolith, true),
            None => (String::new(), Mat::Sand, true),
        }
    }

    /// The planet's ground along a ray (the moon's is in `wall_ray`).
    fn planet_ray(&self, o: V3, d: V3, max: f64) -> Option<f64> {
        if len(o) > R_P + max + 9_000.0 {
            return None;
        }
        let above = |p: V3| self.terrain.altitude(PLANET, p).1;
        let (mut t0, mut h) = (0.0, above(o));
        while h > 0.0 && t0 < max {
            let t1 = (t0 + (h * 0.7).clamp(1.5, 120.0)).min(max);
            let h1 = above(mad(o, d, t1));
            if h1 <= 0.0 {
                let (mut a, mut b) = (t0, t1);
                for _ in 0..14 {
                    let m = (a + b) * 0.5;
                    if above(mad(o, d, m)) > 0.0 {
                        a = m;
                    } else {
                        b = m;
                    }
                }
                return Some(b);
            }
            t0 = t1;
            h = h1;
        }
        None
    }

    /// The first thing that stands still along a ray: walls, floors, grounds,
    /// terminals, crates and rocks.
    pub(crate) fn trace_still(&self, o: V3, d: V3, max: f64) -> Option<Trace> {
        let mut best: Option<Trace> = None;
        let lim = |b: &Option<Trace>| b.as_ref().map_or(max, |x| x.t);
        if let Some((t, normal)) = self.wall_ray(o, d, max) {
            let at = mad(o, d, t);
            let (place, mat, ground) = self.surface_at(at);
            best = Some(Trace {
                t,
                at,
                normal,
                on: if ground { On::Ground } else { On::Wall },
                mat,
                place,
            });
        }
        if let Some(t) = self.planet_ray(o, d, lim(&best)) {
            let at = mad(o, d, t);
            best = Some(Trace {
                t,
                at,
                normal: norm(at),
                on: On::Ground,
                mat: Mat::Sand,
                place: String::new(),
            });
        }
        // The crates that rest somewhere: boxes in their place's axes.
        for it in &self.econ.items {
            let Loc::Place { place, pos } = &it.loc else {
                continue;
            };
            if dist(*pos, o) > lim(&best) + SCU {
                continue;
            }
            let h = SCU * 0.5;
            let hit = match self.places.get(place) {
                Some(pl) => {
                    let c = pl.frame.to_local(*pos);
                    ray_box(
                        pl.frame.to_local(o),
                        pl.frame.dir_to_local(d),
                        sub(c, [h; 3]),
                        add(c, [h; 3]),
                        lim(&best),
                    )
                    .map(|(t, n)| (t, pl.frame.dir_to_system(n)))
                }
                None => ray_ball(o, d, *pos, h, lim(&best)).map(|t| (t, scale(d, -1.0))),
            };
            if let Some((t, normal)) = hit {
                best = Some(Trace {
                    t,
                    at: mad(o, d, t),
                    normal,
                    on: On::Crate(it.id.clone()),
                    mat: Mat::Crate,
                    place: place.clone(),
                });
            }
        }
        // The rocks of the belt.
        if super::rocks::in_belt(o) || super::rocks::in_belt(mad(o, d, max)) {
            for r in self.belt.near(mad(o, d, max * 0.5), max * 0.5 + 60.0) {
                if r.state == "burst" {
                    continue;
                }
                if let Some(t) = ray_ball(o, d, r.center, r.radius, lim(&best)) {
                    let at = mad(o, d, t);
                    best = Some(Trace {
                        t,
                        at,
                        normal: norm(sub(at, r.center)),
                        on: On::Rock(r.id.clone()),
                        mat: Mat::Rock,
                        place: String::new(),
                    });
                }
            }
        }
        // A screen round the point, or before it: the terminals.
        let mut screen: Option<(f64, String, String, V3, V3)> = None;
        for (pid, pl) in &self.places.list {
            if dist(pl.frame.origin, o) > 4_200.0 + max {
                continue;
            }
            for term in pl.terminals.iter().filter(|t| t.kind != "cargo") {
                let c = pl.frame.to_system(term.pos);
                let end = lim(&best);
                let near = best.as_ref().is_some_and(|b| dist(b.at, c) <= SCREEN_R);
                let ball = ray_ball(o, d, c, 0.42, end);
                let t = match (ball, near) {
                    (Some(t), _) => t,
                    (None, true) => end,
                    _ => continue,
                };
                if screen.as_ref().is_none_or(|s| t < s.0) {
                    let n = pl.frame.dir_to_system(term.facing);
                    screen = Some((t, term.id.clone(), pid.clone(), n, c));
                }
            }
        }
        if let Some((t, id, place, normal, c)) = screen {
            // The mark lies on the wall behind the screen when there is one.
            let at = match &best {
                Some(b) if dist(b.at, c) <= SCREEN_R => b.at,
                _ => mad(o, d, t),
            };
            best = Some(Trace {
                t,
                at,
                normal: if len(normal) > 0.5 {
                    normal
                } else {
                    scale(d, -1.0)
                },
                on: On::Terminal(id),
                mat: Mat::Screen,
                place,
            });
        }
        best
    }

    /// The first thing that moves along a ray: vehicles, people, drones,
    /// shuttles and, unless the ship itself fires, the player's own ship.
    pub(crate) fn trace_movers(&self, o: V3, d: V3, max: f64, by_ship: bool) -> Option<Trace> {
        let mut best: Option<Trace> = None;
        let mut put = |t: f64, normal: V3, on: On, mat: Mat, place: &str| {
            if best.as_ref().is_none_or(|b| t < b.t) {
                best = Some(Trace {
                    t,
                    at: mad(o, d, t),
                    normal,
                    on,
                    mat,
                    place: place.into(),
                });
            }
        };
        let back = scale(d, -1.0);
        if let Some((t, target)) = self.region_ray(o, d, max, "") {
            let mat = if target.starts_with("car:") {
                Mat::Metal
            } else {
                Mat::Body
            };
            put(t, back, On::Target(target), mat, "");
        }
        // The people of the places: nobody is a picture (ADR 0095).
        if let Some((t, target, place)) = self.folk_ray(o, d, max) {
            put(t, back, On::Target(target), Mat::Body, &place);
        }
        for (i, out) in self.fight.outposts.iter().enumerate() {
            let Some(pl) = self.places.get(&out.place) else {
                continue;
            };
            if dist(pl.frame.origin, o) > 400.0 + max {
                continue;
            }
            let (lo, ld) = (pl.frame.to_local(o), pl.frame.dir_to_local(d));
            for (k, n) in out.npcs.iter().enumerate() {
                if n.state == "down" {
                    continue;
                }
                if let Some(t) = ray_capsule(lo, ld, n.post, n.height(), NPC_R, max) {
                    put(t, back, On::Gunman(i, k), Mat::Body, &out.place);
                }
            }
        }
        for dr in self.guard.drones.iter().filter(|x| x.health > 0) {
            if let Some(t) = ray_ball(o, d, dr.pos, super::guard::DRONE_R, max) {
                put(
                    t,
                    norm(sub(mad(o, d, t), dr.pos)),
                    On::Drone(dr.id),
                    Mat::Metal,
                    "",
                );
            }
        }
        for (i, c) in self.shuttles_near(o, max) {
            if let Some(t) = ray_ball(o, d, c, 5.0, max) {
                put(
                    t,
                    norm(sub(mad(o, d, t), c)),
                    On::Shuttle(i),
                    Mat::Metal,
                    "station",
                );
            }
        }
        if !by_ship && dist(self.ship.pos, o) < max + 12.0 {
            let (lo, ld) = (self.ship.to_local(o), self.ship.q.unrotate(d));
            for (min, mx) in SHIP_BOXES {
                if let Some((t, n)) = ray_box(lo, ld, min, mx, max) {
                    put(t, self.ship.q.rotate(n), On::Ship, Mat::Metal, "");
                }
            }
        }
        best
    }

    /// Where a shot along a ray ends within `max`, or `None` in the open.
    pub(crate) fn shot_trace(&self, o: V3, d: V3, max: f64, by_ship: bool) -> Option<Trace> {
        // On board the hull is the wall: nothing behind it is hit.
        let still = self.trace_still(o, d, max);
        let end = still.as_ref().map_or(max, |s| s.t);
        match self.trace_movers(o, d, end, by_ship) {
            Some(m) if m.t < end || still.is_none() => Some(m),
            _ => still,
        }
    }

    // ----- what follows -----

    /// A shot of `arms` ends at `tr`: the fact, the mark and the damage. `by`
    /// is `player` or the shooter's name. The number of the impact.
    pub(crate) fn shot_lands(&mut self, tr: &Trace, arms: Arms, dmg: i64, by: &str) -> u64 {
        let n = self.shot_marks(tr, arms, by);
        match &tr.on {
            On::Target(t) => self.region_hit(t, dmg, tr.at, by),
            On::Gunman(i, k) => {
                self.gunman_hit(*i, *k, dmg, tr.at);
            }
            On::Crate(id) => self.crate_hit(id, dmg, tr.at, by),
            On::Terminal(id) => self.screen_out(id, &tr.place, tr.at),
            On::Drone(id) => self.drone_hit(*id, dmg, tr.at, by),
            On::Shuttle(i) => self.shuttle_shot(*i, tr.at),
            On::Ship => {
                let from = add(tr.at, tr.normal);
                self.ship_struck(from, dmg / 12, "попадание по корпусу");
            }
            On::Wall | On::Ground | On::Rock(_) => {}
        }
        n
    }

    /// The fact and the mark of a shot that ended at `tr`; the number.
    fn shot_marks(&mut self, tr: &Trace, arms: Arms, by: &str) -> u64 {
        let now = self.t;
        self.impact.n += 1;
        let n = self.impact.n;
        self.impact.fresh.push_back((n, tr.at, now));
        while self.impact.fresh.len() > 48 {
            self.impact.fresh.pop_front();
        }
        let ship = tr.on == On::Ship;
        let mark = ship || matches!(tr.on, On::Wall | On::Ground | On::Terminal(_));
        if mark {
            let (frame, pos, normal) = if ship {
                (
                    "ship",
                    self.ship.to_local(tr.at),
                    self.ship.q.unrotate(tr.normal),
                )
            } else {
                ("", tr.at, tr.normal)
            };
            self.impact.marks.push_back(Mark {
                n,
                frame,
                pos,
                normal,
                mat: tr.mat,
                power: arms.power(),
                t: now,
            });
            while self.impact.marks.len() > MARKS {
                self.impact.marks.pop_front();
            }
        }
        let target = match &tr.on {
            On::Target(t) | On::Crate(t) | On::Terminal(t) | On::Rock(t) => Some(t.clone()),
            On::Gunman(i, k) => Some(self.fight.outposts[*i].npcs[*k].id.clone()),
            On::Shuttle(i) => Some(format!("shuttle:{i}")),
            On::Drone(i) => Some(format!("drone:{i}")),
            _ => None,
        };
        self.fact(
            "impact",
            json!({"n": n, "at": tr.at, "normal": tr.normal, "on": tr.on.word(), "mat": tr.mat,
                   "power": arms.power(), "place": tr.place, "by": by, "target": target, "mark": mark}),
        );
        self.toss_shot(tr, arms, by);
        n
    }

    /// The needles of one shot of the player end: every one leaves its mark,
    /// what they hit takes the sum of them at once (one shot, one wound, one
    /// crime). The numbers of the impacts, needle by needle.
    pub(crate) fn shot_fan(
        &mut self,
        traces: &[Option<Trace>],
        gun: &super::region::forge::Gun,
        arms: Arms,
        dmg: i64,
    ) -> Vec<Option<u64>> {
        let mut sums: Vec<(On, i64)> = Vec::new();
        for t in traces.iter().flatten() {
            let d = gun.hurts(dmg, t.t);
            match sums.iter_mut().find(|s| s.0 == t.on) {
                Some(s) => s.1 += d,
                None => sums.push((t.on.clone(), d)),
            }
        }
        let mut out = Vec::new();
        for t in traces {
            let Some(t) = t else {
                out.push(None);
                continue;
            };
            let i = sums.iter().position(|s| s.0 == t.on && s.1 > 0);
            // The first needle in it carries the whole; the rest only mark.
            let whole = i.map(|i| std::mem::take(&mut sums[i].1));
            let n = match whole {
                Some(d) => self.shot_lands(t, arms, d, "player"),
                None => self.shot_marks(t, arms, "player"),
            };
            out.push(Some(n));
        }
        out
    }

    /// A crate was hit: some of its goods run out; at the end it breaks.
    pub(crate) fn crate_hit(&mut self, id: &str, dmg: i64, at: V3, by: &str) {
        // A box of charges does not leak, it goes off.
        if self.tare_shot(id, dmg, by) {
            return;
        }
        let hp = self.impact.crates.entry(id.to_string()).or_insert(0);
        *hp += dmg;
        let broken = *hp >= CRATE_HP;
        let left = (CRATE_HP - *hp).max(0);
        let Some(it) = self.econ.item_mut(id) else {
            return;
        };
        let bulk = matches!(it.kind, ItemKind::Crate | ItemKind::Goods);
        let lost = if broken {
            it.mass_g
        } else if bulk || matches!(it.kind, ItemKind::Water | ItemKind::Batch) {
            // As much as the hole is big.
            it.mass_g * dmg.min(25) / (25 * CRATE_LEAK)
        } else {
            0
        };
        it.mass_g -= lost;
        let contract = it.contract.clone();
        self.impact.spilled_g += lost;
        self.fact(
            "crate_hit",
            json!({"item": id, "left": left, "lost_g": lost, "at": at}),
        );
        if !broken {
            return;
        }
        self.impact.crates.remove(id);
        self.move_item(id, Loc::Gone);
        self.fact(
            "crate_broken",
            json!({"item": id, "at": at, "contract": contract}),
        );
        self.trade_crate_lost(contract.as_deref(), "груз расстрелян");
        let failed = contract.and_then(|cid| {
            let c = self
                .econ
                .contracts
                .iter_mut()
                .find(|c| c.id == cid && c.status == "accepted")?;
            c.status = "failed".into();
            Some(cid)
        });
        if let Some(cid) = failed {
            self.fact(
                "contract",
                json!({"contract": cid, "status": "failed", "why": "груз расстрелян"}),
            );
        }
    }

    /// A crate is gone another way: its count of hits goes with it.
    pub(crate) fn impact_forget(&mut self, id: &str) {
        self.impact.crates.remove(id);
    }

    /// A terminal goes dark.
    fn screen_out(&mut self, id: &str, place: &str, at: V3) {
        let now = self.t;
        if let Some(d) = self.impact.dark.iter_mut().find(|d| d.id == id) {
            d.until = now + SCREEN_BACK_S;
            d.fixing = None;
            return;
        }
        self.impact.dark.push(Dark {
            id: id.into(),
            place: place.into(),
            since: now,
            until: now + SCREEN_BACK_S,
            fixing: None,
        });
        self.fact("screen_out", json!({"terminal": id, "at": at}));
    }

    fn screen_back(&mut self, id: &str, by: &str) {
        self.impact.dark.retain(|d| d.id != id);
        self.fact("screen_back", json!({"terminal": id, "by": by}));
    }

    /// A bolt met a shuttle of the station: its shield holds, the port does
    /// not forget.
    fn shuttle_shot(&mut self, i: usize, at: V3) {
        self.fact("shuttle_shot", json!({"shuttle": i, "at": at}));
        self.atc_fired(at);
    }

    // ----- people -----

    /// The inhabited place of a point: (place, its organisation).
    pub(crate) fn peopled(&self, p: V3) -> Option<(String, String)> {
        let mut best: Option<(f64, String, String)> = None;
        for (pid, pl) in &self.places.list {
            if !pl.npcs.is_empty() {
                continue;
            }
            let (org, r) = match self
                .node_of_place(pid)
                .and_then(|n| self.region.data.node(&n).cloned())
            {
                Some(n) if n.org == "rust" || n.org.is_empty() => continue,
                Some(n) if pl.region => (n.org, pl.radius.max(60.0)),
                Some(n) => (n.org, 700.0),
                None if pl.region => continue,
                None => ("port".into(), 900.0),
            };
            let d = dist(pl.frame.origin, p);
            let here = d <= r || self.folk_about(pid, p, 60.0);
            if here && best.as_ref().is_none_or(|b| d < b.0) {
                best = Some((d, pid.clone(), org));
            }
        }
        best.map(|(_, p, o)| (p, o))
    }

    /// Everybody near a point ducks.
    pub(crate) fn startle(&mut self, at: V3) {
        let now = self.t;
        let Some((place, _)) = self.peopled(at) else {
            return;
        };
        let since = match &self.impact.panic {
            Some(p) if p.place == place && now < p.until => p.since,
            _ => {
                self.fact("panic", json!({"place": place, "at": at}));
                now
            }
        };
        self.impact.panic = Some(Panic {
            place,
            at,
            since,
            until: now + PANIC_S,
        });
    }

    /// The player shot at a point of the world: who is there is startled, the
    /// guards hear it, and the law hears of it (not in self-defence).
    pub(crate) fn shot_reported(&mut self, at: V3, how: &str) {
        let now = self.t;
        self.startle(at);
        let Some((place, org)) = self.peopled(at) else {
            return;
        };
        let hit_t = self.fight.fighter.last_hit_t;
        if now - hit_t < DEFENCE_S && now - self.guard.last_fire > DEFENCE_S {
            return;
        }
        if self.fight.body.is_some() {
            self.guard_heard(&place, at);
        }
        if now >= self.impact.next_report {
            self.impact.next_report = now + REPORT_EVERY;
            // Blood is told of already: its shots are no crime of their own.
            if !self.folk_told(&org) {
                self.law_crime("shooting", &org, at, how);
            }
        }
    }

    // ----- acts and time -----

    /// `marks_info`, `lamp_hit {lamp, at}`, `screen_fix {terminal}`.
    pub(crate) fn impact_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        match kind {
            "marks_info" => Some(Ok(json!({"n": self.impact.n, "marks": self.impact.marks}))),
            "lamp_hit" => Some(self.a_lamp_hit(a)),
            "screen_fix" => Some(self.a_screen_fix(a)),
            _ => None,
        }
    }

    fn a_lamp_hit(&mut self, a: &Value) -> Res<Value> {
        let id = a["lamp"].as_str().ok_or("нет lamp")?;
        let at = super::region::local3(&a["at"]).ok_or("нет at")?;
        let now = self.t;
        if !self
            .impact
            .fresh
            .iter()
            .any(|(_, p, t)| now - t <= LAMP_FRESH_S && dist(*p, at) <= LAMP_R)
        {
            return Err("в лампу никто не попал".into());
        }
        if self.impact.lamps.iter().any(|l| l.id == id) {
            return Err("лампа уже разбита".into());
        }
        self.impact.lamps.push(LampOut {
            id: id.into(),
            at,
            until: now + LAMP_BACK_S,
        });
        self.fact("lamp_out", json!({"lamp": id, "at": at}));
        Ok(json!({"lamp": id}))
    }

    /// Start to restore a dark terminal; it is done in [`SCREEN_FIX_S`] while
    /// the body stays by it.
    fn a_screen_fix(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["terminal"].as_str().ok_or("нет terminal")?;
        let at = self
            .places
            .terminal_by_id(id)
            .and_then(|(pid, t)| Some(self.places.get(pid)?.frame.to_system(t.pos)))
            .ok_or("нет такого терминала")?;
        let d = dist(at, p);
        if d > HAND_REACH {
            return Err(format!(
                "далеко до терминала: {d:.1} м, нужно {HAND_REACH} м"
            ));
        }
        let now = self.t;
        let dark = self
            .impact
            .dark
            .iter_mut()
            .find(|d| d.id == id)
            .ok_or("терминал работает")?;
        if dark.fixing.is_none() {
            dark.fixing = Some(now);
        }
        Ok(json!({"terminal": id, "seconds": SCREEN_FIX_S}))
    }

    /// Terminals and lamps come back, fear passes.
    pub(crate) fn impact_tick(&mut self) {
        let now = self.t;
        if self.impact.panic.as_ref().is_some_and(|p| now >= p.until) {
            self.impact.panic = None;
        }
        if self.impact.lamps.iter().any(|l| now >= l.until) {
            let back: Vec<String> = self
                .impact
                .lamps
                .iter()
                .filter(|l| now >= l.until)
                .map(|l| l.id.clone())
                .collect();
            self.impact.lamps.retain(|l| now < l.until);
            for id in back {
                self.fact("lamp_back", json!({"lamp": id}));
            }
        }
        if self.impact.dark.is_empty() {
            return;
        }
        let body = self.fight.body;
        let mut done = Vec::new();
        for d in &mut self.impact.dark {
            if let Some(t0) = d.fixing {
                let at = self
                    .places
                    .terminal_by_id(&d.id)
                    .and_then(|(pid, t)| Some(self.places.get(pid)?.frame.to_system(t.pos)));
                let there = match (body, at) {
                    (Some(b), Some(q)) => dist(b, q) <= HAND_REACH + 0.6,
                    _ => false,
                };
                if !there {
                    d.fixing = None;
                } else if now - t0 >= SCREEN_FIX_S {
                    done.push((d.id.clone(), "player"));
                }
            } else if now >= d.until {
                done.push((d.id.clone(), "service"));
            }
        }
        for (id, by) in done {
            self.screen_back(&id, by);
        }
    }

    /// What shots did, for the page (about five times a second; the marks
    /// themselves come by `marks_info`).
    pub(crate) fn impact_json(&self) -> Value {
        let now = self.t;
        let dark: Vec<Value> = self
            .impact
            .dark
            .iter()
            .map(|d| {
                json!({"id": d.id, "place": d.place, "since": d.since, "until": d.until,
                       "fix": d.fixing.map(|t| ((now - t) / SCREEN_FIX_S).clamp(0.0, 1.0))})
            })
            .collect();
        json!({"n": self.impact.n, "marks": self.impact.marks.len(), "dark": dark,
               "lamps": self.impact.lamps, "crates": self.impact.crates,
               "spilled_g": self.impact.spilled_g, "panic": self.impact.panic})
    }

    /// The damage of a hand weapon's bolt after `t` metres: whole to its
    /// range, a spent bolt after it.
    pub(crate) fn bolt_dmg(dmg: i64, range: f64, t: f64) -> i64 {
        if t <= range { dmg } else { SPENT_DMG }
    }
}
