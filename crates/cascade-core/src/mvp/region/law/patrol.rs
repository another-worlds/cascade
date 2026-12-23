//! The garrison's patrol: two armoured cars come by road to the last place
//! where the player was seen, look for them, order them to stop, chase and
//! shoot at the wheels; then the arrest, and the ride by road to «Тишина».
//!
//! The states: `call` (on the way), `search`, `order` (a countdown), `chase`,
//! `arrest` (the officer walks up and cuffs), `board` (to the rear door),
//! `ride`, `gate` (handed over), `leave`; empty: no patrol.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, add, dist, mad, norm, scale, sub};
use super::super::super::terrain::MOON_CENTER;
use super::super::roads::{Leg, Road, Route};
use super::many;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

type P2 = [f64; 2];

/// The way of the patrol inside the prison, its own axes (x, z): in by the
/// gate, round the yard, a stop at «Высадка» with the back to the prison, so
/// that who gets out stands before its door.
const YARD: [P2; 11] = [
    [-3.6, 74.0],
    [-3.6, 60.0],
    [-3.6, 46.0],
    [-3.6, 30.0],
    [-2.6, 26.25],
    [0.15, 23.5],
    [3.9, 22.5],
    [7.65, 23.5],
    [10.4, 26.25],
    [11.4, 30.0],
    [11.4, 33.5],
];
/// Out of the yard again.
const OUT: [P2; 3] = [[1.6, 45.0], [1.6, 58.0], [1.6, 72.0]];

/// Numbers of `data/mvp-law.json` `patrol`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PatrolDef {
    pub cars: usize,
    /// Metres a second on a call.
    pub call: f64,
    /// How far along the road they are when the call comes.
    pub far_m: f64,
    pub gap_m: f64,
    /// They look for this very person: farther than a passer-by.
    pub see_m: f64,
    pub dark_m: f64,
    /// A vehicle that flees raises dust: seen this many times farther.
    pub chase_k: f64,
    pub order_m: f64,
    pub stop_m: f64,
    /// Seconds to obey, by the wanted level.
    pub order_s: Vec<f64>,
    pub still_s: f64,
    pub fire_m: f64,
    pub fire_s: f64,
    pub foot_dmg: i64,
    pub wheel_dmg: i64,
    /// A person hurt this much is not shot at any more.
    pub down_health: i64,
    pub foot_s: f64,
    pub car_s: f64,
    pub lose_s: f64,
    /// Seconds from an escape to the patrol.
    pub alarm_s: f64,
    pub walk: f64,
    pub cuff_s: f64,
    /// The ride takes about so long; the speed is chosen for it.
    pub ride_s: f64,
    pub ride_v: P2,
}

/// The one who gets out of the car.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Officer {
    #[serde(skip)]
    pub at: P2,
    /// The feet, system frame.
    pub pos: V3,
    /// The district's yaw (0 north, + left).
    pub yaw: f64,
    /// `walk`, `out` (at the door of a vehicle), `cuff`, `lead`.
    pub act: String,
    pub who: String,
}

#[derive(Clone, Debug, Default)]
pub struct Patrol {
    pub state: String,
    /// The numbers of their vehicles in the fleet; the first one arrests.
    pub cars: Vec<usize>,
    /// Seconds in this state.
    pub t: f64,
    /// Where they go: the last place where the player was seen.
    pub goal: P2,
    /// Seconds left to obey.
    pub left: f64,
    /// Seconds the player stands still.
    pub still: f64,
    pub shot: f64,
    pub shots: u64,
    /// Somebody of them sees the player now; metres to the nearest one.
    pub sees: bool,
    pub dist: f64,
    pub seen_t: f64,
    /// Seconds before a called patrol sets off (the prison's alarm).
    pub delay: f64,
    pub officer: Option<Officer>,
    pub told: usize,
    /// The length of the ride, metres.
    pub way: f64,
    /// Seconds the player waits at the open rear door.
    pub wait: f64,
    /// The player was in a vehicle when seen last.
    pub by_car: bool,
    /// When they hurt the player last, world time.
    pub hurt_t: Option<f64>,
    look_in: f64,
    /// Each car's last order: where, and when it may be given again.
    plans: Vec<(P2, f64)>,
}

impl Patrol {
    /// On its way to the player or with them.
    pub fn busy(&self) -> bool {
        !matches!(self.state.as_str(), "" | "leave" | "gate")
    }
}

fn gap(a: P2, b: P2) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}

/// The length of a line of points.
fn length(p: &[P2]) -> f64 {
    p.windows(2).map(|w| gap(w[0], w[1])).sum()
}

/// The point `s` metres along a line and the way it goes there (a yaw).
fn along(p: &[P2], s: f64) -> (P2, f64) {
    let mut left = s.max(0.0);
    let mut out = (p.first().copied().unwrap_or_default(), 0.0);
    for w in p.windows(2) {
        let l = gap(w[0], w[1]);
        if l < 1e-6 {
            continue;
        }
        let d = [(w[1][0] - w[0][0]) / l, (w[1][1] - w[0][1]) / l];
        let k = left.min(l);
        out = (
            [w[0][0] + d[0] * k, w[0][1] + d[1] * k],
            (-d[0]).atan2(-d[1]),
        );
        if left <= l {
            break;
        }
        left -= l;
    }
    out
}

/// A line without its last `cut` metres.
fn shorter(p: &[P2], cut: f64) -> Vec<P2> {
    let l = length(p) - cut;
    let mut out = Vec::new();
    let mut s = 0.0;
    for (k, q) in p.iter().enumerate() {
        if k > 0 {
            s += gap(p[k - 1], *q);
        }
        if s >= l {
            break;
        }
        out.push(*q);
    }
    if l > 0.0 {
        out.push(along(p, l).0);
    }
    out
}

/// Legs of a way joined: a stretch there and back along one road is dropped.
fn joined(legs: &[Leg]) -> Vec<Leg> {
    let mut out: Vec<Leg> = Vec::new();
    for l in legs {
        match out.last_mut() {
            Some(p) if p.road == l.road && (p.to - l.from).abs() < 0.5 => p.to = l.to,
            _ => out.push(*l),
        }
        if out.last().is_some_and(|p| (p.to - p.from).abs() < 0.05) {
            out.pop();
        }
    }
    out
}

/// The way begins with a turn round when it goes back past the car.
fn turned(at: P2, yaw: f64, pts: &[P2]) -> Vec<P2> {
    const R: f64 = 7.5;
    let f = [-yaw.sin(), -yaw.cos()];
    let r = [yaw.cos(), -yaw.sin()];
    let Some(p) = pts
        .iter()
        .find(|p| gap(**p, at) > 14.0)
        .or_else(|| pts.last())
    else {
        return Vec::new();
    };
    let l = gap(*p, at).max(1e-6);
    let d = [(p[0] - at[0]) / l, (p[1] - at[1]) / l];
    if d[0] * f[0] + d[1] * f[1] > -0.3 || l < 6.0 {
        return pts.to_vec();
    }
    let side = if d[0] * r[0] + d[1] * r[1] >= 0.0 {
        1.0
    } else {
        -1.0
    };
    let c = [
        at[0] + f[0] * 4.0 + r[0] * side * R,
        at[1] + f[1] * 4.0 + r[1] * side * R,
    ];
    let mut out: Vec<P2> = (1..=6)
        .map(|k| {
            let (sn, cs) = (f64::from(k) * 30.0).to_radians().sin_cos();
            [
                c[0] - r[0] * side * R * cs + f[0] * R * sn,
                c[1] - r[1] * side * R * cs + f[1] * R * sn,
            ]
        })
        .collect();
    out.extend(pts.iter().filter(|q| gap(**q, at) > 16.0));
    out
}

/// A number 0…1 that depends only on `n` (detail comes from seeds).
fn luck(n: u64) -> f64 {
    let mut z = n.wrapping_add(0x9e37_79b9_7f4a_7c15);
    z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
}

impl World {
    // ----- ways by road -----

    /// Does this end of a road stand at the gate of the node it is named by?
    /// An end that is a junction does not.
    fn law_at_gate(&self, r: &Road, name: &str, s: f64) -> bool {
        let p = r.pose(s);
        let d = &self.region.data;
        d.node(name)
            .map(|n| n.gate)
            .or_else(|| {
                d.subplaces
                    .iter()
                    .find(|x| x.id == name)
                    .and_then(|x| x.gate)
            })
            .is_some_and(|g| gap(g, [p.x, p.z]) < 30.0)
    }

    /// The shortest way along the roads between two points of roads:
    /// (road, metres along it).
    fn law_route(&self, a: (usize, f64), b: (usize, f64)) -> Option<Route> {
        let roads = &self.region.roads;
        let (ra, rb) = (&roads.list[a.0], &roads.list[b.0]);
        let mut all: Vec<Vec<Leg>> = Vec::new();
        if a.0 == b.0 {
            all.push(vec![Leg {
                road: a.0,
                from: a.1,
                to: b.1,
            }]);
        }
        for (na, sa) in [(&ra.a, 0.0), (&ra.b, ra.len)] {
            for (nb, sb) in [(&rb.a, 0.0), (&rb.b, rb.len)] {
                if !self.law_at_gate(ra, na, sa) || !self.law_at_gate(rb, nb, sb) {
                    continue;
                }
                let Some(mid) = roads.route(na, nb) else {
                    continue;
                };
                let mut legs = vec![Leg {
                    road: a.0,
                    from: a.1,
                    to: sa,
                }];
                legs.extend(mid.legs);
                legs.push(Leg {
                    road: b.0,
                    from: sb,
                    to: b.1,
                });
                all.push(legs);
            }
        }
        all.iter()
            .map(|l| {
                let legs = joined(l);
                Route {
                    len: legs.iter().map(|l| (l.to - l.from).abs()).sum(),
                    legs,
                }
            })
            .min_by(|a, b| a.len.total_cmp(&b.len))
    }

    /// The way for a vehicle from one point of the district to another: by
    /// the lane of the roads, straight at both ends.
    pub(crate) fn law_way(&self, from: P2, to: P2) -> Vec<P2> {
        let roads = &self.region.roads;
        let mut out = vec![from];
        if gap(from, to) > 45.0
            && let Some((i, si, _)) = roads.nearest(from[0], from[1])
            && let Some((j, sj, _)) = roads.nearest(to[0], to[1])
            && let Some(r) = self.law_route((i, si), (j, sj))
            && r.len > 1.0
        {
            out.extend(self.fleet_lane(&r));
        }
        out.push(to);
        out
    }

    /// Metres from `a` toward `b` that are free of buildings for a vehicle.
    pub(crate) fn law_free(&self, a: P2, b: P2) -> f64 {
        let up = |p: P2| self.region.geo.point(&self.terrain, p[0], p[1], 1.1);
        let (pa, pb) = (up(a), up(b));
        let l = dist(pa, pb);
        if l < 0.5 {
            return l;
        }
        let u = scale(sub(pb, pa), 1.0 / l);
        let mut free = l;
        for (_, pl) in &self.places.list {
            if dist(pl.frame.origin, pa) > pl.radius.max(700.0) + l {
                continue;
            }
            let (lo, ld) = (pl.frame.to_local(pa), pl.frame.dir_to_local(u));
            for s in pl.solids.iter().filter(|s| s.max[1] >= 0.4) {
                let (mut t0, mut t1) = (0.0f64, free);
                for k in 0..3 {
                    let wide = if k == 1 { 0.0 } else { 1.5 };
                    let (low, high) = (s.min[k] - wide, s.max[k] + wide);
                    if ld[k].abs() < 1e-12 {
                        if lo[k] < low || lo[k] > high {
                            t0 = l + 1.0;
                        }
                        continue;
                    }
                    let (p, q) = ((low - lo[k]) / ld[k], (high - lo[k]) / ld[k]);
                    t0 = t0.max(p.min(q));
                    t1 = t1.min(p.max(q));
                }
                if t0 <= t1 && t0 > 0.0 {
                    free = t0;
                }
            }
        }
        free
    }

    /// Send the patrol's car `k` to a point, to stop `short` metres before
    /// it: straight when the way is free, else by road. An order holds for
    /// `every` seconds.
    fn law_drive(&mut self, k: usize, to: P2, v: f64, short: f64, every: f64) {
        let Some(&i) = self.region.law.patrol.cars.get(k) else {
            return;
        };
        let now = self.t;
        let plans = &mut self.region.law.patrol.plans;
        while plans.len() <= k {
            plans.push(([f64::MAX, 0.0], 0.0));
        }
        let (was, next) = plans[k];
        if now < next || (gap(was, to) < 3.0 && self.fleet_left(i).is_some()) {
            return;
        }
        self.region.law.patrol.plans[k] = (to, now + every);
        let (at, yaw) = self.fleet_at(i);
        let d = gap(at, to);
        if d < short + 1.5 {
            self.fleet_halt(i, true);
            return;
        }
        let chase = matches!(self.region.law.patrol.state.as_str(), "order" | "chase");
        let straight = if chase { 420.0 } else { 110.0 };
        let near = d < straight && self.law_free(at, to) > d - 1.0;
        let mut way = if near {
            vec![at, to]
        } else {
            self.law_way(at, to)
        };
        // The last stretch must not cross a house.
        if !near {
            let n = way.len();
            let q = way[n - 2];
            let (l, f) = (gap(q, to), self.law_free(q, to));
            if f < l - 1.0 {
                let k = ((f - 4.0) / l).max(0.0);
                way[n - 1] = [q[0] + (to[0] - q[0]) * k, q[1] + (to[1] - q[1]) * k];
            }
        }
        let way = shorter(&way, short);
        let mut way = turned(at, yaw, &way[1.min(way.len())..]);
        // Out of the prison's yard only by its gate.
        let c = self.region.fleet.cars[i].pos;
        if let Some(p) = self.places.get("prison") {
            let l = p.frame.to_local(c);
            if l[0].abs() < 52.0 && (-60.0..49.0).contains(&l[2]) {
                let out = self.law_prison_xz(&OUT);
                way = turned(
                    at,
                    yaw,
                    &[out, self.law_way(self.law_yard_door(), to)].concat(),
                );
            }
        }
        self.fleet_go(i, &way, v);
    }

    /// Points of the prison's own axes as district points.
    fn law_prison_xz(&self, pts: &[P2]) -> Vec<P2> {
        let Some(p) = self.places.get("prison") else {
            return Vec::new();
        };
        pts.iter()
            .map(|q| self.region.geo.xz(p.frame.to_system([q[0], 0.0, q[1]])))
            .collect()
    }

    /// The point before the prison's gate where the road begins.
    fn law_yard_door(&self) -> P2 {
        self.law_prison_xz(&OUT[2..])
            .first()
            .copied()
            .unwrap_or_default()
    }

    // ----- the call -----

    /// The garrison sends the patrol to where the player was seen. The city
    /// and the stations have no road from here: their own guard comes.
    pub(crate) fn law_call(&mut self, at: V3) {
        if !World::on_moon(at) {
            if let Some(h) = self.watch_here(at) {
                self.guard_called(&h.place, "wanted");
            }
            return;
        }
        if std::mem::take(&mut self.region.law.later) && !self.story_active("prison") {
            let _ = self.story_begin("prison");
        }
        let goal = self.region.geo.xz(at);
        let p = &mut self.region.law.patrol;
        p.goal = goal;
        if p.busy() {
            return;
        }
        if p.state == "gate" {
            p.cars.clear();
        }
        self.law_phase("call");
    }

    /// Another state of the patrol.
    fn law_phase(&mut self, state: &str) {
        let p = &mut self.region.law.patrol;
        if p.state == state {
            return;
        }
        let was = std::mem::replace(&mut p.state, state.into());
        p.t = 0.0;
        p.still = 0.0;
        p.plans.clear();
        self.fact("patrol", json!({"state": state, "was": was}));
    }

    /// The gate of the garrison, where every patrol comes from.
    fn law_home(&self) -> P2 {
        self.region
            .data
            .node("garrison")
            .map_or([650.0, 5180.0], |n| n.gate)
    }

    /// Two cars on the road, out of the player's sight, with their siren.
    fn law_send(&mut self) {
        let def = self.region.law.data.patrol.clone();
        let way = self.law_way(self.law_home(), self.region.law.patrol.goal);
        let total = length(&way);
        let eyes = self.law_shape().map(|s| s.0);
        let mut back = def.far_m;
        while back < total {
            let q = along(&way, total - back).0;
            let p = self.region.geo.point(&self.terrain, q[0], q[1], 2.0);
            let hidden = eyes.is_none_or(|e| {
                let d = dist(e, p);
                d > 1_600.0 || (d > 350.0 && !self.law_clear(p, e))
            });
            if hidden {
                break;
            }
            back += 120.0;
        }
        for k in 0..def.cars {
            let s = total - back - k as f64 * def.gap_m;
            let (q, yaw) = along(&way, s.max(0.0));
            // From the garrison's own gate they start side by side.
            let aside = if s < 0.0 { 4.5 * k as f64 } else { 0.0 };
            let q = [q[0] + yaw.cos() * aside, q[1] - yaw.sin() * aside];
            let i = self.fleet_spawn("apc", "patrol", "garrison", q[0], q[1], yaw);
            let c = &mut self.region.fleet.cars[i];
            c.locked = true;
            c.siren = true;
            c.lights = true;
            c.engine = true;
            c.name = format!("Патруль {}", k + 1);
            for (seat, who) in c.seats.iter_mut().zip(["Сержант Рид", "Рядовой Чен"])
            {
                *seat = who.into();
            }
            self.region.law.patrol.cars.push(i);
        }
        let ids = self.law_car_ids();
        self.fact(
            "patrol_sent",
            json!({"cars": ids, "far_m": back.min(total)}),
        );
    }

    fn law_car_ids(&self) -> Vec<String> {
        let r = &self.region;
        r.law
            .patrol
            .cars
            .iter()
            .map(|i| r.fleet.cars[*i].id.clone())
            .collect()
    }

    /// Nobody is wanted any more: they go home.
    pub(crate) fn law_stand_down(&mut self) {
        let p = &mut self.region.law.patrol;
        p.officer = None;
        p.delay = 0.0;
        if p.cars.is_empty() {
            p.state.clear();
        } else if p.state != "leave" {
            self.law_siren(false);
            self.law_phase("leave");
        }
    }

    /// Every car of the patrol out of the world (a start of the debugger).
    pub(crate) fn law_hide_all(&mut self) {
        for i in std::mem::take(&mut self.region.law.patrol.cars) {
            for s in self.region.fleet.cars[i].seats.iter_mut() {
                s.clear();
            }
            self.fleet_hide(i);
        }
        self.region.law.patrol = Patrol::default();
    }

    fn law_siren(&mut self, on: bool) {
        for i in self.region.law.patrol.cars.clone() {
            self.region.fleet.cars[i].siren = on;
        }
    }

    // ----- the clock -----

    /// Do they see the player now?
    fn law_patrol_look(&mut self) {
        let Some((p, car)) = self.law_shape() else {
            self.region.law.patrol.sees = false;
            return;
        };
        let lit = self.law_lit(p);
        let def = &self.region.law.data.patrol;
        let after = matches!(self.region.law.patrol.state.as_str(), "order" | "chase");
        let k = match car {
            Some(_) if after => def.chase_k.max(1.5),
            Some(_) => 1.5,
            None => 1.0,
        };
        let reach = k * if lit { def.see_m } else { def.dark_m };
        let mut near = f64::MAX;
        let mut sees = false;
        for &i in &self.region.law.patrol.cars {
            let c = &self.region.fleet.cars[i];
            let eye = mad(c.pos, c.up(), 2.5);
            let d = dist(eye, p);
            near = near.min(d);
            sees |= d < reach && !c.wreck && self.law_clear(eye, p);
        }
        let xz = self.region.geo.xz(p);
        let now = self.t;
        let l = &mut self.region.law;
        l.patrol.dist = near;
        l.patrol.sees = sees;
        if sees {
            l.patrol.seen_t = now;
            l.patrol.goal = xz;
            l.patrol.by_car = car.is_some();
            l.last_seen = Some(p);
        }
    }

    /// Does the player go on (true), or do they stand?
    fn law_moves(&self) -> bool {
        match self.region.fleet.player {
            Some((i, _)) => self.region.fleet.cars[i].v.abs() > 1.2,
            None => self.region.law.pace > 0.9,
        }
    }

    pub(crate) fn law_patrol(&mut self, dt: f64) {
        if self.region.law.patrol.state.is_empty() {
            return;
        }
        let p = &mut self.region.law.patrol;
        p.t += dt;
        p.shot -= dt;
        p.look_in -= dt;
        if p.delay > 0.0 {
            p.delay -= dt;
            p.t = 0.0;
            return;
        }
        if p.cars.is_empty() && p.state == "call" {
            self.law_send();
        }
        if self.region.law.patrol.look_in <= 0.0 {
            self.region.law.patrol.look_in = 0.2;
            self.law_patrol_look();
        }
        if self.law_moves() {
            self.region.law.patrol.still = 0.0;
        } else {
            self.region.law.patrol.still += dt;
        }
        let def = self.region.law.data.patrol.clone();
        match self.region.law.patrol.state.clone().as_str() {
            "call" => self.law_on_call(&def),
            "search" => self.law_on_search(&def),
            "order" => self.law_on_order(&def, dt),
            "chase" => self.law_on_chase(&def),
            "arrest" => self.law_on_arrest(&def, dt),
            "board" => self.law_on_board(&def, dt),
            "ride" => self.law_on_ride(),
            "gate" => {
                let l = &self.region.law;
                let (t, out) = (l.patrol.t, l.patrol.told);
                let inside = self
                    .region
                    .fleet
                    .player
                    .is_some_and(|p| l.patrol.cars.contains(&p.0));
                if inside && t > 1.2 && out != usize::MAX {
                    self.region.law.patrol.told = usize::MAX;
                    self.law_say(
                        "Сержант Рид",
                        "Сержант Рид: «Приехали. Выходите»",
                        "дальше — за караульным",
                        "warn",
                        None,
                    );
                } else if inside && t > 9.0 {
                    // Nobody got out: he helps them.
                    self.fleet_player_out();
                } else if !inside && t > 12.0 {
                    self.law_phase("leave");
                }
                // The second one goes home at once and leaves the road free.
                let home = self.law_home();
                for k in 1..self.region.law.patrol.cars.len() {
                    self.law_drive(k, home, 14.0, 0.0, 30.0);
                }
            }
            _ => self.law_on_leave(&def),
        }
    }

    fn law_on_call(&mut self, def: &PatrolDef) {
        let p = &self.region.law.patrol;
        let (goal, sees, near, t) = (p.goal, p.sees, p.dist, p.t);
        if sees && near < def.order_m {
            self.law_order(def);
            return;
        }
        for k in 0..self.region.law.patrol.cars.len() {
            let short = if k == 0 { 6.0 } else { 6.0 + def.gap_m * 0.7 };
            self.law_drive(k, goal, def.call, short, 2.0);
        }
        let lead = self.region.law.patrol.cars.first().copied();
        let there = lead
            .is_none_or(|i| self.fleet_left(i).is_none() || gap(self.fleet_at(i).0, goal) < 16.0);
        if there && t > 4.0 && !sees {
            self.law_phase("search");
            self.law_say(
                "Патруль",
                "Патруль на месте и ищет вас",
                "не попадайтесь им на глаза",
                "warn",
                None,
            );
        }
    }

    /// Round the last place, for a while.
    fn law_on_search(&mut self, def: &PatrolDef) {
        let p = &self.region.law.patrol;
        let (goal, t, shots) = (p.goal, p.t, p.shots);
        if p.sees && p.dist < def.order_m * 1.3 {
            if shots > 0 {
                self.law_phase("chase");
            } else {
                self.law_order(def);
            }
            return;
        }
        let (r, whole) = if p.by_car {
            (150.0, def.car_s)
        } else {
            (45.0, def.foot_s)
        };
        for k in 0..self.region.law.patrol.cars.len() {
            let n = (t / 9.0) as u64 + 31 * k as u64;
            let a = luck(n) * std::f64::consts::TAU;
            let to = [goal[0] + a.cos() * r, goal[1] + a.sin() * r];
            self.law_drive(k, to, 8.0, 0.0, 9.0);
        }
        if t > whole {
            self.law_siren(false);
            self.law_phase("leave");
            self.fact("patrol_lost", json!({}));
            self.law_say(
                "Патруль",
                "Патруль потерял вас",
                "запись остаётся: вас узнает любой пост",
                "ok",
                None,
            );
        }
    }

    /// The order to stop, with a countdown.
    fn law_order(&mut self, def: &PatrolDef) {
        let level = self.region.law.level.clamp(1, 3) as usize;
        let s = def.order_s.get(level - 1).copied().unwrap_or(10.0);
        self.law_phase("order");
        self.region.law.patrol.left = s;
        self.law_siren(true);
        let car = self.region.fleet.player.is_some();
        let a = match (level, car) {
            (3, _) => "Патруль: «Стоять! Откроем огонь!»",
            (_, true) => "Патруль: «Остановите машину!»",
            _ => "Патруль: «Стойте! Руки вверх!»",
        };
        let b = if car {
            "остановитесь и держите R: заглушить и сдаться"
        } else {
            "держите H: поднять руки"
        };
        self.fact("patrol_order", json!({"s": s, "level": level}));
        self.law_say("Патруль", a, b, "alarm", None);
    }

    /// Where a car of the patrol stands beside the player: the point, and how
    /// far before it to stop. A vehicle on the run has them at its rear
    /// quarters, one on each side.
    fn law_beside(&self, k: usize, def: &PatrolDef) -> (P2, f64) {
        let p = &self.region.law.patrol;
        if let Some((i, _)) = self.region.fleet.player
            && p.sees
            && self.region.fleet.cars[i].v > 4.0
        {
            let (at, yaw) = self.fleet_at(i);
            let v = self.region.fleet.cars[i].v;
            // They brake for the end of their line at 3 m/s²: it lies so far
            // ahead that they keep the pace a few metres behind.
            let (on, side) = (v * v / 6.0 - 4.0, if k % 2 == 0 { 5.0 } else { -5.0 });
            let (f, r) = ([-yaw.sin(), -yaw.cos()], [yaw.cos(), -yaw.sin()]);
            let to = [
                at[0] + f[0] * on + r[0] * side,
                at[1] + f[1] * on + r[1] * side,
            ];
            return (to, 0.0);
        }
        if k == 0 {
            return (p.goal, def.stop_m);
        }
        // The second one from another side.
        let at = p.cars.first().map_or(p.goal, |i| self.fleet_at(*i).0);
        let l = gap(at, p.goal).max(1.0);
        let d = [(at[0] - p.goal[0]) / l, (at[1] - p.goal[1]) / l];
        let (sn, cs) = 60.0f64.to_radians().sin_cos();
        let e = [d[0] * cs - d[1] * sn, d[0] * sn + d[1] * cs];
        let r = def.stop_m + 4.0;
        ([p.goal[0] + e[0] * r, p.goal[1] + e[1] * r], 0.0)
    }

    fn law_on_order(&mut self, def: &PatrolDef, dt: f64) {
        self.region.law.patrol.left -= dt;
        let p = &self.region.law.patrol;
        let (still, near, left) = (p.still, p.dist, p.left);
        let lost = self.t - p.seen_t > def.lose_s;
        for k in 0..self.region.law.patrol.cars.len() {
            let (to, short) = self.law_beside(k, def);
            self.law_drive(k, to, def.call, short, 0.8);
        }
        if lost {
            self.law_phase("search");
            return;
        }
        // Who stands and waits is taken without a shot.
        if still > def.still_s && near < 26.0 {
            self.law_take(false);
            return;
        }
        if left <= 0.0 && still < 0.4 {
            let l = &self.region.law;
            let new = !l.records.iter().any(|r| r.open() && r.kind == "resist");
            if new && let Some((at, _)) = self.law_shape() {
                self.law_record("resist", "garrison", "не остановился", at, "патруль", None);
            }
            self.law_phase("chase");
            self.law_say(
                "Патруль",
                "Патруль: «Уходит. По колёсам!»",
                "остановитесь, и стрелять перестанут",
                "alarm",
                None,
            );
        }
    }

    fn law_on_chase(&mut self, def: &PatrolDef) {
        let p = &self.region.law.patrol;
        let (still, near) = (p.still, p.dist);
        if self.t - p.seen_t > def.lose_s {
            self.law_phase("search");
            self.law_say(
                "Патруль",
                "Патруль потерял вас из виду",
                "они ищут рядом",
                "warn",
                None,
            );
            return;
        }
        for k in 0..self.region.law.patrol.cars.len() {
            let (to, short) = self.law_beside(k, def);
            self.law_drive(k, to, def.call * 1.15, short, 0.7);
        }
        let hurt =
            self.fight.fighter.health <= def.down_health && self.region.fleet.player.is_none();
        if (still > def.still_s || hurt) && near < 26.0 {
            self.law_take(false);
            return;
        }
        if self.region.law.patrol.shot <= 0.0 && near < def.fire_m {
            self.region.law.patrol.shot = def.fire_s;
            self.law_fire(def);
        }
    }

    /// One shot: at the wheels of a vehicle, at the legs of a person; the
    /// first one is over the head.
    fn law_fire(&mut self, def: &PatrolDef) {
        let Some((p, car)) = self.law_shape() else {
            return;
        };
        let n = self.region.law.patrol.shots;
        // In turn; who is far behind or sees nothing leaves it to the other.
        let cars = &self.region.law.patrol.cars;
        let Some((i, from, d)) = (0..cars.len()).find_map(|k| {
            let i = cars[(n as usize + k) % cars.len()];
            let from = self.region.fleet.cars[i].to_system([0.0, 2.35, -1.2]);
            let d = dist(from, p);
            (d <= def.fire_m && self.law_clear(from, p)).then_some((i, from, d))
        }) else {
            return;
        };
        let shooter = self.region.fleet.cars[i].id.clone();
        self.region.law.patrol.shots += 1;
        let warning = n == 0;
        let hit = !warning && luck(n * 7 + 3) < (1.05 - d / 95.0).clamp(0.2, 0.85);
        let up = norm(sub(p, MOON_CENTER));
        let mut to = mad(p, up, if warning { 1.9 } else { -0.55 });
        if let Some(j) = car {
            to = self.law_wheel_hit(j, if hit { def.wheel_dmg } else { 0 });
            if !hit {
                to = add(to, scale(up, if warning { 2.6 } else { -0.5 }));
            }
        }
        self.fact(
            "patrol_shot",
            json!({"car": shooter, "from": from, "to": to, "hit": hit, "warning": warning}),
        );
        if hit && car.is_none() {
            self.region.law.patrol.hurt_t = Some(self.t);
            self.hurt_player("патруль", def.foot_dmg, to);
        }
    }

    /// The next whole wheel of a vehicle (the rear ones first) takes a hit,
    /// after the wheels the motor, which stops; where it is, system frame.
    fn law_wheel_hit(&mut self, j: usize, dmg: i64) -> V3 {
        const WHEELS: [(&str, usize); 4] = [
            ("wheel_rl", 2),
            ("wheel_rr", 3),
            ("wheel_fl", 0),
            ("wheel_fr", 1),
        ];
        let at = self.fleet_def(j).map_or(Vec::new(), |d| d.wheels.clone());
        let c = &mut self.region.fleet.cars[j];
        let whole = WHEELS.into_iter().find(|(p, _)| c.part(p) >= 25);
        let (part, k) = whole.unwrap_or(("motor", 2));
        let w = at.get(k).copied().unwrap_or([0.0; 2]);
        let to = match whole {
            Some(_) => c.to_system([w[0], 0.4, w[1]]),
            None => c.to_system([0.0, 0.9, w[1]]),
        };
        if dmg > 0 {
            let h = c.parts.entry(part.into()).or_insert(100);
            *h = (*h - dmg).max(0);
            let (h, id, hull) = (*h, c.id.clone(), c.hull);
            if whole.is_none() && h < 25 {
                c.engine = false;
            }
            c.still = 0.0;
            self.fact(
                "vehicle_hit",
                json!({"vehicle": id, "damage": 0, "hull": hull, "part": part, "part_health": h, "at": to, "by": "patrol"}),
            );
        }
        to
    }

    // ----- the arrest -----

    /// `law_surrender {}`: hands up on foot, the motor off in a vehicle.
    pub(crate) fn a_law_surrender(&mut self) -> Res<Value> {
        let p = &self.region.law.patrol;
        let hunt = matches!(p.state.as_str(), "call" | "search" | "order" | "chase");
        if !hunt || p.cars.is_empty() {
            return Err("рядом нет патруля".into());
        }
        if !p.sees || p.dist > 90.0 {
            return Err("патруль вас не видит".into());
        }
        if self.law_moves() {
            return Err("сначала остановитесь".into());
        }
        self.law_take(true);
        Ok(json!({"gave_up": true}))
    }

    /// They come to take the player; `gave_up`: with hands up.
    fn law_take(&mut self, gave_up: bool) {
        if let Some((i, 0)) = self.region.fleet.player {
            self.region.fleet.cars[i].engine = false;
        }
        self.region.law.gave_up = gave_up;
        self.region.law.status = "arrest".into();
        self.region.law.deeds.clear();
        self.law_phase("arrest");
        self.region.law.patrol.officer = None;
        let (a, b) = if gave_up {
            self.fact("surrendered", json!({}));
            (
                "Патруль: «Вижу руки. Не двигайтесь»",
                "срок будет короче на четверть",
            )
        } else {
            ("Патруль: «Не двигаться!»", "")
        };
        self.law_say("Патруль", a, b, "warn", None);
    }

    /// The officer goes toward a point; true when within `stop` of it.
    fn law_step(&mut self, to: P2, stop: f64, v: f64, dt: f64) -> bool {
        let Some(mut o) = self.region.law.patrol.officer.clone() else {
            return false;
        };
        let l = gap(o.at, to);
        if l > 1e-3 {
            let d = [(to[0] - o.at[0]) / l, (to[1] - o.at[1]) / l];
            o.yaw = (-d[0]).atan2(-d[1]);
            let k = (v * dt).min((l - stop).max(0.0));
            o.at = [o.at[0] + d[0] * k, o.at[1] + d[1] * k];
        }
        let high = self.region.geo.point(&self.terrain, o.at[0], o.at[1], 1.2);
        o.pos = self.surface_under(high, 0.3).pos;
        self.region.law.patrol.officer = Some(o);
        l <= stop + 0.05
    }

    fn law_on_arrest(&mut self, def: &PatrolDef, dt: f64) {
        let Some((p, _)) = self.law_shape() else {
            return;
        };
        let me = self.region.geo.xz(p);
        self.region.law.patrol.goal = me;
        let Some(&lead) = self.region.law.patrol.cars.first() else {
            // Nobody is there to arrest: the hunt begins again.
            self.region.law.status = "wanted".into();
            self.law_phase("call");
            return;
        };
        for k in 0..self.region.law.patrol.cars.len() {
            let (to, short) = self.law_beside(k, def);
            self.law_drive(k, to, 9.0, short, 0.8);
        }
        let far = gap(self.fleet_at(lead).0, me);
        let Some(officer) = self.region.law.patrol.officer.clone() else {
            let l = &self.region.law;
            // One who runs from them is chased again.
            if !l.gave_up && l.pace > 2.4 && self.law_moves() && far > 14.0 {
                self.region.law.status = "wanted".into();
                self.law_phase("chase");
                return;
            }
            let c = &self.region.fleet.cars[lead];
            if c.v.abs() < 0.4 && far < 24.0 {
                let door = self.region.geo.xz(c.to_system([-2.0, 0.0, -0.6]));
                self.region.law.patrol.officer = Some(Officer {
                    at: door,
                    act: "walk".into(),
                    who: "Сержант Рид".into(),
                    ..Officer::default()
                });
                self.law_step(me, 0.0, 0.0, dt);
            }
            return;
        };
        if officer.act == "cuff" {
            self.law_step(me, 1.1, 0.0, dt);
            if self.region.law.patrol.t > def.cuff_s {
                self.law_book();
            }
            return;
        }
        // Out of a vehicle first: the officer opens its door.
        let riding = self.region.fleet.player;
        let target = riding.map_or(me, |(i, seat)| {
            let e = self
                .fleet_def(i)
                .and_then(|d| d.seats.get(seat))
                .map_or([-1.7, 0.0, 0.0], |s| s.exit);
            let c = &self.region.fleet.cars[i];
            self.region.geo.xz(c.to_system([e[0] * 1.35, 0.0, e[2]]))
        });
        if !self.law_step(target, 1.25, def.walk, dt) {
            return;
        }
        let act = if riding.is_some() { "out" } else { "cuff" };
        if officer.act != act {
            if let Some(o) = self.region.law.patrol.officer.as_mut() {
                o.act = act.into();
            }
            self.region.law.patrol.t = 0.0;
            let line = if riding.is_some() {
                "Сержант Рид: «Выходите. Руки на виду»"
            } else {
                self.fact("cuffing", json!({"s": def.cuff_s}));
                "Сержант Рид: «Руки. Оружие и чужое — в опись»"
            };
            self.law_say("Сержант Рид", line, "", "warn", None);
        } else if riding.is_some() && self.region.law.patrol.t > 5.0 {
            // Nobody got out: he does it himself.
            let _ = self.vehicle_act("vehicle_leave", &json!({}));
        }
    }

    /// The sentence for what is on record now, seconds.
    pub(crate) fn law_sentence(&self) -> i64 {
        let l = &self.region.law;
        let s = &l.data.sentence;
        let heavy = l.records.iter().filter(|r| r.open() && r.level >= 2);
        let more = (heavy.count() as i64 - 1).max(0);
        let base = if l.level >= 3 { s.three } else { s.two };
        let sum = (base + s.extra * more).min(s.cap);
        if l.gave_up {
            (sum * (100 - l.data.surrender_pct) / 100 + 5) / 10 * 10
        } else {
            sum
        }
    }

    /// Seconds of the ride that count as served: a long way by road is no
    /// punishment of its own.
    pub(crate) fn law_road(&self) -> i64 {
        let l = &self.region.law;
        if l.patrol.state != "ride" {
            return 0;
        }
        let s = &l.data.sentence;
        let over = (l.patrol.t - s.road_s).max(0.0) as i64;
        over.min((l.sentence_s - s.least).max(0))
    }

    /// Cuffed: what is stolen goes back, the rest into the prison's locker,
    /// the sentence is written.
    fn law_book(&mut self) {
        let stolen: Vec<String> = self
            .region
            .person
            .things
            .iter()
            .filter(|t| t.carried() && t.stolen)
            .map(|t| t.id.clone())
            .collect();
        for id in &stolen {
            self.thing_gone(id, "возвращено владельцу");
        }
        let kept = self.thing_drop_all_to("prison", "intake_locker");
        let s = self.law_sentence();
        self.region.law.sentence_s = s;
        let gave_up = self.region.law.gave_up;
        self.fact(
            "arrested",
            json!({"sentence_s": s, "kept": kept, "returned": stolen.len(), "gave_up": gave_up}),
        );
        if !self.story_active("prison") {
            let _ = self.story_begin("prison");
            self.story_done("law_wanted");
        }
        self.story_done("law_arrest");
        // Taken a second time: the story is on the road to «Тишина» again.
        self.prison_again();
        if let Some(o) = self.region.law.patrol.officer.as_mut() {
            o.act = "lead".into();
        }
        self.law_phase("board");
        let min = many((s + 30) / 60, "минута", "минуты", "минут");
        self.law_say(
            "Сержант Рид",
            "Сержант Рид: «Вы задержаны. Идёмте»",
            &format!("срок — {min}"),
            "warn",
            None,
        );
    }

    /// The point behind the lead car where its rear door opens.
    pub(crate) fn law_door(&self) -> Option<V3> {
        let &i = self.region.law.patrol.cars.first()?;
        let e = self.fleet_def(i)?.seats.get(2)?.exit;
        Some(self.region.fleet.cars[i].to_system([e[0], 0.0, e[2]]))
    }

    fn law_on_board(&mut self, def: &PatrolDef, dt: f64) {
        let Some(&lead) = self.region.law.patrol.cars.first() else {
            return;
        };
        if self.region.fleet.player == Some((lead, 2)) {
            self.law_ride_on();
            return;
        }
        let Some(door) = self.law_door() else { return };
        let d = self.region.geo.xz(door);
        // He walks to the door's side.
        let right = self.region.fleet.cars[lead].right();
        let side = self.region.geo.xz(mad(door, right, 1.2));
        self.law_step(side, 0.1, def.walk, dt);
        let Some(e) = self.person_at() else { return };
        let at = gap(self.region.geo.xz(e), d);
        // The page leads the player to the door and puts them in, so that the
        // eyes go the whole way (WORLD-2); when it does not, the officer does.
        let p = &mut self.region.law.patrol;
        p.wait = if at < 2.4 { p.wait + dt } else { 0.0 };
        if p.wait > 4.0 || (p.t > 45.0 && at < 9.0) {
            let id = self.region.fleet.cars[lead].id.clone();
            let eye = mad(door, norm(sub(door, MOON_CENTER)), 1.4);
            let a = json!({"car": id, "seat": 2, "force": true, "actor_pos": eye});
            let _ = self.vehicle_act("vehicle_enter", &a);
        }
    }

    // ----- the ride -----

    /// The whole way of the ride: by road to the prison, in by its gate and
    /// round the yard.
    fn law_ride_way(&self, from: P2) -> Option<Vec<P2>> {
        let yard = self.law_prison_xz(&YARD);
        let mut way = self.law_way(from, *yard.first()?);
        way.extend_from_slice(&yard[1..]);
        Some(way)
    }

    fn law_ride_on(&mut self) {
        self.region.law.status = "transport".into();
        self.region.law.patrol.officer = None;
        self.region.law.patrol.wait = 0.0;
        self.law_phase("ride");
        let def = self.region.law.data.patrol.clone();
        for (k, i) in self.region.law.patrol.cars.clone().into_iter().enumerate() {
            let (at, yaw) = self.fleet_at(i);
            let Some(way) = self.law_ride_way(at) else {
                return;
            };
            let l = length(&way);
            let v = (l / def.ride_s).clamp(def.ride_v[0], def.ride_v[1]);
            if k == 0 {
                self.region.law.patrol.way = l;
                // A short way has time for the last words only.
                self.region.law.patrol.told = if l < 900.0 { 2 } else { 0 };
            }
            // The second one comes with them as far as the gate.
            let way = shorter(
                &way[1..],
                if k > 0 {
                    length(&self.law_prison_xz(&YARD))
                } else {
                    0.0
                },
            );
            let way = turned(at, yaw, &way);
            self.fleet_go(i, &way, v);
        }
        self.law_siren(true);
        let m = self.region.law.patrol.way.round();
        self.fact("transport", json!({"metres": m}));
    }

    fn law_on_ride(&mut self) {
        let Some(&lead) = self.region.law.patrol.cars.first() else {
            return;
        };
        let left = self.fleet_left(lead);
        let p = &self.region.law.patrol;
        let (told, t) = (p.told, p.t);
        let share = 1.0 - left.unwrap_or(0.0) / p.way.max(1.0);
        if let Some(l) = self.region.law.data.ride.get(told).cloned()
            && share >= l.at
            && t > 3.0
        {
            self.region.law.patrol.told += 1;
            let r = &self.region.law;
            let what: Vec<&str> = r
                .records
                .iter()
                .filter(|r| r.open())
                .filter_map(|x| r.data.crimes.get(&x.kind))
                .map(|c| c.short.as_str())
                .collect();
            let text = l
                .text
                .replace("{what}", &what.join(", "))
                .replace("{min}", &((r.sentence_s + 30) / 60).to_string());
            self.message(&l.who, &text, "prison");
        }
        if left.is_none() && t > 2.0 {
            self.region.law.sentence_s -= self.law_road();
            self.law_siren(false);
            self.region.law.status = "prison".into();
            self.law_phase("gate");
            // Nobody gets back in by the door that was opened for them.
            for i in self.region.law.patrol.cars.clone() {
                self.region.fleet.cars[i].locked = true;
            }
            let s = self.region.law.sentence_s;
            self.fact("delivered", json!({"sentence_s": s}));
            self.prison_begin(s);
        }
    }

    /// Home by road; out of the world when nobody sees it.
    fn law_on_leave(&mut self, def: &PatrolDef) {
        let home = self.law_home();
        let eyes = self.law_shape().map(|s| s.0);
        let t = self.region.law.patrol.t;
        let cars = self.region.law.patrol.cars.clone();
        let mut stay = Vec::new();
        for (k, i) in cars.iter().copied().enumerate() {
            self.law_drive(k, home, 14.0, 0.0, 30.0);
            let c = &self.region.fleet.cars[i];
            let p = mad(c.pos, c.up(), 2.0);
            let hidden = eyes.is_none_or(|e| {
                let d = dist(e, p);
                d > 900.0 || (d > 160.0 && t > 8.0 && !self.law_clear(p, e))
            });
            if hidden || (self.fleet_left(i).is_none() && t > 60.0) {
                for s in self.region.fleet.cars[i].seats.iter_mut() {
                    s.clear();
                }
                self.fleet_hide(i);
            } else {
                stay.push(i);
            }
        }
        if stay.is_empty() {
            self.region.law.patrol = Patrol::default();
            return;
        }
        let wanted = matches!(self.region.law.status.as_str(), "wanted" | "escaped");
        let p = &mut self.region.law.patrol;
        if stay.len() != p.cars.len() {
            p.plans.clear();
            p.cars = stay;
        }
        // One who is wanted and comes across them is stopped again.
        if wanted && t > 15.0 && p.sees && p.dist < def.order_m * 0.8 {
            self.law_order(def);
        }
    }

    /// The player died by the patrol's hands or on the run before its eyes:
    /// they wake a prisoner (EX-4: a death ends in a bed). Called before the
    /// bed is chosen.
    pub(crate) fn law_wake(&mut self) {
        let l = &self.region.law;
        let p = &l.patrol;
        let near = match p.state.as_str() {
            "order" | "chase" | "arrest" => self.t - p.seen_t < 20.0,
            "board" | "ride" => true,
            _ => false,
        } || p.hurt_t.is_some_and(|t| self.t - t < 120.0);
        if l.level < 2 || !near || self.prison_holds() {
            return;
        }
        self.region.law.gave_up = false;
        self.law_book();
        self.region.law.status = "prison".into();
        self.region.law.patrol.officer = None;
        self.region.law.patrol.hurt_t = None;
        self.law_siren(false);
        self.law_phase("leave");
        let s = self.region.law.sentence_s;
        self.prison_begin(s);
    }

    pub(crate) fn law_patrol_json(&self) -> Value {
        let p = &self.region.law.patrol;
        if p.state.is_empty() {
            return Value::Null;
        }
        let lead = p.cars.first().copied();
        let left = lead.and_then(|i| self.fleet_left(i));
        let v = lead.map_or(0.0, |i| self.region.fleet.cars[i].v);
        let call = self.region.law.data.patrol.call.max(1.0);
        let eta = match p.state.as_str() {
            "call" => Some(p.delay.max(0.0) + left.unwrap_or(1_100.0) / call),
            "ride" => left.map(|l| l / v.max(12.0)),
            _ => None,
        };
        let hunt = matches!(p.state.as_str(), "call" | "search" | "order" | "chase");
        json!({
            "state": p.state, "eta_s": eta, "dist": (p.dist < 1.0e6).then_some(p.dist),
            "sees": p.sees, "left_s": (p.state == "order").then_some(p.left.max(0.0)),
            "cars": self.law_car_ids(), "officer": p.officer,
            "door": if p.state == "board" { self.law_door() } else { None },
            "way_m": p.way, "way_left_m": if p.state == "ride" { left } else { None },
            "road_s": self.law_road(),
            "yield": hunt && p.sees && p.dist < 90.0,
        })
    }

    // ----- the debugger's starts -----

    /// The farm's rover was driven off and written down, and the patrol comes
    /// up the road before «Оранжереи».
    pub(crate) fn law_setup_arrest(&mut self) -> Res<Value> {
        let gate = self.region.data.node("farm").ok_or("нет фермы")?.gate;
        let r = self.region.roads.index("r7").ok_or("нет дороги")?;
        // 60 m from the gate, at the edge of the road.
        let road = &self.region.roads.list[r];
        let s = road.closest(gate[0], gate[1]).0;
        let s = if s > road.len * 0.5 {
            s - 60.0
        } else {
            s + 60.0
        };
        let q = road.pose(s);
        let at = [q.x + q.yaw.cos() * 5.5, q.z - q.yaw.sin() * 5.5];
        let p = self.region.geo.point(&self.terrain, at[0], at[1], 1.65);
        self.region.law.last_seen = Some(p);
        self.region.person.eyes = Some(p);
        self.region.person.mode = 0;
        self.region.person.aboard = false;
        let how = "угнана чужая машина";
        self.law_record("car_theft", "kupol", how, p, "Бен Ортега", None);
        self.law_send();
        // They are near already: 95 m along the road.
        let way = self.law_way(self.law_home(), at);
        let total = length(&way);
        for (k, i) in self.region.law.patrol.cars.clone().into_iter().enumerate() {
            let (q, yaw) = along(&way, total - 95.0 - 20.0 * k as f64);
            self.fleet_place(i, q[0], q[1], yaw);
        }
        let look = along(&way, total - 60.0).0;
        Ok(json!({"xz": at, "look": look}))
    }

    /// In the rear seat of the patrol car, 300 m before the prison's gate.
    pub(crate) fn law_setup_ride(&mut self) -> Res<Value> {
        let farm = self.spot("farm", "park_1").ok_or("нет стоянки")?.1;
        let from = self.region.data.node("farm").ok_or("нет фермы")?.gate;
        let how = "угнана чужая машина";
        self.law_record("car_theft", "kupol", how, farm, "Бен Ортега", None);
        self.law_send();
        let way = self.law_ride_way(from).ok_or("нет каторги")?;
        let total = length(&way) - length(&self.law_prison_xz(&YARD));
        for (k, i) in self.region.law.patrol.cars.clone().into_iter().enumerate() {
            let (q, yaw) = along(&way, total - 300.0 - 24.0 * k as f64);
            self.fleet_place(i, q[0], q[1], yaw);
        }
        let lead = self.region.law.patrol.cars[0];
        let c = &self.region.fleet.cars[lead];
        let (id, eye) = (c.id.clone(), c.to_system([0.55, 1.6, 1.4]));
        self.region.person.eyes = Some(eye);
        self.region.law.gave_up = true;
        self.region.law.status = "arrest".into();
        self.law_book();
        // Whoever starts here sits down in the rear seat; then they drive.
        Ok(json!({"car": id, "seat": 2}))
    }
}
