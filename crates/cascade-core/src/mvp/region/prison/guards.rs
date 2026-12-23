//! The guards of «Тишина»: known circles, a cone of sight, ears for a run, a
//! hand on the shoulder, the way back to the cell; the tower's searchlight
//! and the doors.
use super::super::super::World;
use super::super::super::fight::{ray_capsule, ray_solids};
use super::super::super::math::{V3, dist, mad};
use super::{Cfg, EYE, Phase, Prison, line};
use serde_json::{Value, json};
use std::f64::consts::{PI, TAU};

/// A door opens for whoever comes this near to its middle.
const DOOR_R: f64 = 1.55;

/// What a guard does now.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Duty {
    /// On the post or on the known circle.
    #[default]
    Post,
    /// Runs after the player.
    Chase,
    /// Looks round where the player was last seen.
    Search,
    /// Leads the player to the cell.
    Lead,
    /// Walks back to the post.
    Back,
    /// Lies shot.
    Down,
}

impl Duty {
    fn name(self) -> &'static str {
        match self {
            Duty::Post => "post",
            Duty::Chase => "chase",
            Duty::Search => "search",
            Duty::Lead => "lead",
            Duty::Back => "back",
            Duty::Down => "down",
        }
    }
}

#[derive(Clone, Debug, Default)]
pub struct Guard {
    pub id: String,
    see: f64,
    /// Half the cone, radians.
    cone: f64,
    hear: f64,
    cycle: f64,
    pub(super) walk: f64,
    pub(super) home: V3,
    home_yaw: f64,
    patrol: Vec<[f64; 2]>,
    /// Feet, place-local.
    pub pos: V3,
    /// Radians as the body's: 0 looks −z, + to the left.
    pub yaw: f64,
    /// Metres a second now (the page walks the legs by it).
    pub v: f64,
    pub duty: Duty,
    /// 0…1: how sure the guard is that somebody is there.
    pub meter: f64,
    /// Seconds of the circle.
    s: f64,
    /// Where the player was seen last, and how long ago.
    seen: V3,
    lost: f64,
    pub(super) way: Vec<V3>,
    pub(super) way_t: f64,
    /// On the way to the one who fell behind.
    fetch: bool,
    /// Seconds more that he stands eye to eye with the one he leads.
    wait: f64,
    health: i64,
    down: f64,
}

/// The yaw that looks along (x, z).
pub(super) fn yaw_of(x: f64, z: f64) -> f64 {
    (-x).atan2(-z)
}
pub(super) fn wrap(a: f64) -> f64 {
    (a + PI).rem_euclid(TAU) - PI
}
pub(super) fn flat(a: V3, b: V3) -> f64 {
    (a[0] - b[0]).hypot(a[2] - b[2])
}
/// A little over the floor: a line there meets tables and walls, not steps.
fn waist(p: V3) -> V3 {
    [p[0], p[1] + 0.8, p[2]]
}

impl Guard {
    pub(super) fn new(id: &str, spot: &Value, at: V3, cfg: &Cfg) -> Guard {
        let c = cfg.guards.get(id).cloned().unwrap_or_default();
        let yaw = spot["yaw"].as_f64().unwrap_or(0.0).to_radians();
        let mut g = Guard {
            id: id.into(),
            see: c.see,
            cone: (c.cone * 0.5).to_radians(),
            hear: c.hear,
            cycle: c.cycle_s,
            walk: c.walk.max(1.0),
            home: at,
            home_yaw: yaw,
            patrol: serde_json::from_value(spot["patrol"].clone()).unwrap_or_default(),
            pos: at,
            yaw,
            health: cfg.guard.health,
            ..Guard::default()
        };
        g.at_post();
        g
    }

    pub(super) fn json(&self) -> Value {
        json!({"id": self.id, "pos": self.pos, "yaw": self.yaw, "v": self.v,
               "duty": self.duty.name(), "meter": self.meter})
    }

    /// Alive, calm, on duty.
    pub(super) fn reset(&mut self, health: i64) {
        self.duty = Duty::Post;
        self.meter = 0.0;
        self.way.clear();
        self.fetch = false;
        self.health = health;
    }

    /// Stand where the circle is now.
    pub(super) fn at_post(&mut self) {
        let (p, yaw, v) = self.round(self.s);
        self.pos = p;
        self.yaw = wrap(yaw);
        self.v = v;
    }

    /// Lead the player to the cell from now on.
    pub(super) fn lead(&mut self) {
        self.duty = Duty::Lead;
        self.way.clear();
        self.fetch = false;
        self.wait = 1.4;
        self.meter = 0.0;
    }

    /// Run after somebody seen at `at`.
    fn chase(&mut self, at: V3) {
        self.duty = Duty::Chase;
        self.seen = at;
        self.lost = 0.0;
        self.way_t = 0.0;
    }

    /// The place on the known circle at its second `s`: feet, yaw, speed.
    pub(super) fn round(&self, s: f64) -> (V3, f64, f64) {
        if self.patrol.len() < 2 {
            return (self.home, self.home_yaw, 0.0);
        }
        let mut l = vec![0.0];
        for w in self.patrol.windows(2) {
            l.push(l[l.len() - 1] + (w[1][0] - w[0][0]).hypot(w[1][1] - w[0][1]));
        }
        let total = l[l.len() - 1].max(0.1);
        let go = total / self.walk;
        let cycle = self.cycle.max(2.0 * go + 2.0);
        let rest = (cycle - 2.0 * go) * 0.5;
        let s = s.rem_euclid(cycle);
        // Metres along the line, whether on the way back, the part of a rest.
        let (m, back, stand) = if s < go {
            (s * self.walk, false, None)
        } else if s < go + rest {
            (total, false, Some((s - go) / rest))
        } else if s < 2.0 * go + rest {
            (total - (s - go - rest) * self.walk, true, None)
        } else {
            (0.0, true, Some((s - 2.0 * go - rest) / rest))
        };
        let i = (1..l.len()).find(|i| m <= l[*i]).unwrap_or(l.len() - 1);
        let (a, b) = (self.patrol[i - 1], self.patrol[i]);
        let k = ((m - l[i - 1]) / (l[i] - l[i - 1]).max(1e-6)).clamp(0.0, 1.0);
        let p = [
            a[0] + (b[0] - a[0]) * k,
            self.home[1],
            a[1] + (b[1] - a[1]) * k,
        ];
        let mut yaw = yaw_of(b[0] - a[0], b[1] - a[1]);
        if back {
            yaw += PI;
        }
        match stand {
            // Most of the rest he looks where he came to, then turns round.
            Some(k) => (p, yaw + PI * ((k - 0.7) / 0.3).clamp(0.0, 1.0), 0.0),
            None => (p, yaw, self.walk),
        }
    }

    /// One step along the way; false when it is walked.
    pub(super) fn follow(&mut self, speed: f64, dt: f64) -> bool {
        let Some(to) = self.way.first().copied() else {
            self.v = 0.0;
            return false;
        };
        let (dx, dz) = (to[0] - self.pos[0], to[2] - self.pos[2]);
        let l = dx.hypot(dz);
        if l > 0.05 {
            self.turn(yaw_of(dx, dz), dt * 7.0);
        }
        let m = speed * dt;
        // The steps between two levels are a straight slope.
        let k = if l < 1e-6 { 1.0 } else { (m / l).min(1.0) };
        self.pos = [
            self.pos[0] + dx * k,
            self.pos[1] + (to[1] - self.pos[1]) * k,
            self.pos[2] + dz * k,
        ];
        self.v = speed;
        if l <= m.max(0.12) {
            self.way.remove(0);
        }
        true
    }

    fn turn(&mut self, want: f64, most: f64) {
        let d = wrap(want - self.yaw);
        self.yaw = wrap(self.yaw + d.clamp(-most, most));
    }

    pub(super) fn turn_to(&mut self, p: V3, most: f64) {
        self.turn(yaw_of(p[0] - self.pos[0], p[2] - self.pos[2]), most);
    }
}

impl Prison {
    /// The centre of the searchlight's circle on its known round.
    pub(super) fn light(&self, t: f64) -> [f64; 2] {
        let c = &self.cfg.light;
        let n = c.path.len();
        if n < 2 {
            return [0.0, 1e9];
        }
        let seg = |i: usize| {
            let (a, b) = (c.path[i % n], c.path[(i + 1) % n]);
            (a, b, (b[0] - a[0]).hypot(b[1] - a[1]))
        };
        let total: f64 = (0..n).map(|i| seg(i).2).sum();
        let mut s = t.rem_euclid(c.cycle_s.max(1.0)) / c.cycle_s.max(1.0) * total;
        for i in 0..n {
            let (a, b, l) = seg(i);
            if s <= l {
                let k = s / l.max(1e-6);
                return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
            }
            s -= l;
        }
        c.path[0]
    }

    /// The name of the nearest node on the level of a point.
    fn node_near(&self, p: V3) -> Option<&str> {
        self.cfg
            .nodes
            .iter()
            .map(|(id, q)| (flat(*q, p) + (q[1] - p[1]).abs() * 6.0, id.as_str()))
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1)
    }

    /// The nodes of the guards' way from a point to a node, the shortest by
    /// the links.
    pub(super) fn way(&self, from: V3, to: &str) -> Vec<V3> {
        let c = &self.cfg;
        let names: Vec<&str> = c.nodes.keys().map(String::as_str).collect();
        let at = |i: usize| c.nodes[names[i]];
        let find = |id: &str| names.iter().position(|n| *n == id);
        let (Some(start), Some(goal)) = (self.node_near(from).and_then(find), find(to)) else {
            return Vec::new();
        };
        let n = names.len();
        let mut cost = vec![f64::MAX; n];
        let mut prev = vec![usize::MAX; n];
        let mut done = vec![false; n];
        cost[start] = 0.0;
        while let Some(i) = (0..n)
            .filter(|i| !done[*i] && cost[*i] < f64::MAX)
            .min_by(|a, b| cost[*a].total_cmp(&cost[*b]))
        {
            done[i] = true;
            for [a, b] in &c.links {
                let other = if a == names[i] {
                    find(b)
                } else if b == names[i] {
                    find(a)
                } else {
                    None
                };
                if let Some(j) = other {
                    let l = cost[i] + dist(at(i), at(j));
                    if l < cost[j] {
                        cost[j] = l;
                        prev[j] = i;
                    }
                }
            }
        }
        let mut out = vec![at(goal)];
        let mut i = goal;
        while prev[i] != usize::MAX {
            i = prev[i];
            out.push(at(i));
        }
        out.reverse();
        // The first node lies behind when the second is nearer to go to.
        if out.len() > 1 && dist(from, out[1]) < dist(out[0], out[1]) {
            out.remove(0);
        }
        out
    }
}

impl World {
    /// The guard that a ray meets first: (metres, `guard:<id>`).
    pub(crate) fn prison_ray(&self, o: V3, d: V3, max: f64) -> Option<(f64, String)> {
        let s = &self.region.prison;
        let pl = self.places.get(&s.cfg.place)?;
        if !s.on || dist(pl.frame.origin, o) > 320.0 + max {
            return None;
        }
        let (lo, ld) = (pl.frame.to_local(o), pl.frame.dir_to_local(d));
        s.guards
            .iter()
            .filter(|g| g.duty != Duty::Down)
            .filter_map(|g| {
                ray_capsule(lo, ld, g.pos, 1.8, 0.32, max).map(|t| (t, format!("guard:{}", g.id)))
            })
            .min_by(|a, b| a.0.total_cmp(&b.0))
    }

    pub(crate) fn prison_hit(&mut self, target: &str, dmg: i64, at: V3, by: &str) {
        let id = target.strip_prefix("guard:").unwrap_or(target).to_string();
        let s = &mut self.region.prison;
        let back = s.cfg.guard.back_s;
        let Some(g) = s.guards.iter_mut().find(|g| g.id == id) else {
            return;
        };
        if g.duty == Duty::Down {
            return;
        }
        g.health -= dmg;
        let down = g.health <= 0;
        let (feet, yaw) = (g.pos, g.yaw);
        if down {
            g.duty = Duty::Down;
            g.down = back;
            g.v = 0.0;
        }
        self.fact(
            "guard_hit",
            json!({"guard": id, "damage": dmg, "down": down, "by": by}),
        );
        if down {
            let place = self.region.prison.cfg.place.clone();
            let name = (self.spot(&place, &id))
                .and_then(|s| s.0["name"].as_str().map(str::to_string))
                .unwrap_or_else(|| "Караульный".into());
            let pos = (self.places.get(&place)).map_or(at, |p| p.frame.to_system(feet));
            self.folk_fallen(target, &format!("{name}, караул"), "warder", pos, yaw);
        }
        if by == "player" {
            let kind = if down { "murder" } else { "assault" };
            self.law_crime(kind, "garrison", at, "нападение на караул «Тишины»");
            self.prison_alarm("нападение");
        }
    }

    /// Does this guard lie on the floor?
    pub(crate) fn prison_down(&self, id: &str) -> bool {
        let mut all = self.region.prison.guards.iter();
        all.any(|g| g.id == id && g.duty == Duty::Down)
    }

    /// Is the straight line between two place-local points free of walls, of
    /// shut doors and of smoke?
    fn prison_clear(&self, a: V3, b: V3) -> bool {
        let Some(pl) = self.places.get(&self.region.prison.cfg.place) else {
            return false;
        };
        let (d, l) = line(a, b);
        if l < 0.05 {
            return true;
        }
        if self.smoke_between(pl.frame.to_system(a), pl.frame.to_system(b)) {
            return false;
        }
        let free = |s: &[super::Solid]| ray_solids(s, a, d, l).is_none_or(|t| t >= l - 0.05);
        free(&pl.solids)
            && self
                .region
                .prison
                .doors
                .iter()
                .all(|x| x.open || free(std::slice::from_ref(&x.solid)))
    }

    /// Doors slide for whoever stands before them and may pass.
    pub(super) fn prison_doors(&mut self, me: V3) {
        let card = self.prison_card();
        let s = &mut self.region.prison;
        for i in 0..s.doors.len() {
            let d = &s.doors[i];
            let near = |p: V3| flat(p, d.mid) < DOOR_R && (p[1] + 1.1 - d.mid[1]).abs() < 1.2;
            let old = matches!(d.lock.as_str(), "pressed" | "empty");
            let staff = !old && s.guards.iter().any(|g| g.duty != Duty::Down && near(g.pos));
            let open = staff || (near(me) && s.may(&d.lock, card));
            s.doors[i].open = open;
        }
    }

    pub(super) fn prison_alarm(&mut self, why: &str) {
        if self.region.prison.alarm.is_some() {
            return;
        }
        self.region.prison.alarm = Some((self.t, why.into()));
        self.fact("prison_alarm", json!({"why": why}));
        if self.prison_holds() {
            self.prison_say("alarm");
        }
    }

    /// How fast a guard's certainty grows by what is seen and heard, a second.
    fn guard_senses(&self, g: &Guard, eyes: V3, feet: V3) -> f64 {
        if g.see <= 0.0 {
            return 0.0;
        }
        let p = &self.region.person;
        let from = [g.pos[0], g.pos[1] + EYE, g.pos[2]];
        let d = dist(from, eyes);
        let see = if p.crouch { g.see * 0.72 } else { g.see };
        let side = wrap(yaw_of(eyes[0] - from[0], eyes[2] - from[2]) - g.yaw).abs();
        let chest = [feet[0], (feet[1] + eyes[1]) * 0.5, feet[2]];
        if d < see
            && (side <= g.cone || d < 1.6)
            && (self.prison_clear(from, eyes) || self.prison_clear(from, chest))
        {
            // At three metres there is no doubt; at the edge it takes a moment.
            return 4.0 - 3.3 * ((d - 3.0) / (see - 3.0).max(1.0)).clamp(0.0, 1.0);
        }
        if p.run && p.mode == 0 && d < g.hear && (feet[1] - g.pos[1]).abs() < 2.0 {
            return 0.8;
        }
        0.0
    }

    pub(super) fn prison_guards(&mut self, dt: f64, eyes: V3, feet: V3, watch: bool) {
        let cfg = self.region.prison.cfg.clone();
        let phase = self.region.prison.phase;
        let on_foot = self.region.person.mode != 2;
        // Who may be stopped: a convict where a convict has nothing to do, and
        // at the grate once it was tried.
        let s = &self.region.prison;
        let grate = cfg.nodes.get("grate").copied().unwrap_or_default();
        let at_grate = s.tries > 0
            && s.here == "wash"
            && (feet[0] - grate[0] < cfg.peek.near_m && flat(feet, grate) < cfg.peek.near_m + 1.4);
        let wanted = phase == Phase::Held && (watch || at_grate);
        let guide = self.region.prison.guide;
        let mut list = std::mem::take(&mut self.region.prison.guards);
        let mut caught = None;
        let mut raised = None;
        for (i, g) in list.iter_mut().enumerate() {
            if g.duty == Duty::Down {
                g.down -= dt;
                if g.down <= 0.0 && flat(g.pos, feet) > 45.0 {
                    g.duty = Duty::Back;
                    g.health = cfg.guard.health;
                }
                continue;
            }
            let rate = if wanted && !self.prison_blind(g) {
                self.guard_senses(g, eyes, feet)
            } else {
                0.0
            };
            if rate > 0.0 {
                g.meter = (g.meter + rate * dt).min(1.0);
                g.seen = feet;
                g.lost = 0.0;
            } else {
                g.meter = (g.meter - 0.22 * dt).max(0.0);
                g.lost += dt;
            }
            if g.meter >= 1.0 && !matches!(g.duty, Duty::Chase | Duty::Lead) {
                g.chase(feet);
                raised = Some(g.pos);
            }
            match g.duty {
                Duty::Post => {
                    if !self.guard_day(g, dt, feet) && !self.guard_peek(g, dt) {
                        self.guard_post(g, dt);
                    }
                }
                Duty::Chase if !wanted || g.lost > cfg.guard.lost_s => {
                    g.duty = if wanted { Duty::Search } else { Duty::Back };
                    g.lost = 0.0;
                    g.way.clear();
                }
                Duty::Chase => {
                    self.guard_chase(g, dt, cfg.guard.run, feet);
                    let near =
                        flat(g.pos, feet) < cfg.guard.catch_m && (g.pos[1] - feet[1]).abs() < 1.6;
                    if near && on_foot {
                        caught = caught.or(Some(i));
                    }
                }
                Duty::Search => {
                    g.v = 0.0;
                    g.yaw = wrap(g.yaw + dt * 0.9);
                    if g.lost > cfg.guard.search_s {
                        g.duty = Duty::Back;
                        g.way.clear();
                    }
                }
                Duty::Lead if guide == Some(i) && phase != Phase::Held => {
                    self.guard_lead(g, dt, feet);
                }
                Duty::Lead => {
                    if !g.follow(1.6, dt) {
                        g.duty = Duty::Back;
                    }
                }
                Duty::Back => self.guard_back(g, dt),
                Duty::Down => {}
            }
        }
        // The alarm: whoever is near runs too.
        if let Some(at) = raised {
            for g in list.iter_mut() {
                let free = matches!(g.duty, Duty::Post | Duty::Back | Duty::Search);
                if free && g.see > 0.0 && flat(g.pos, at) < 45.0 && (g.pos[1] - at[1]).abs() < 3.0 {
                    g.chase(feet);
                }
            }
        }
        self.region.prison.guards = list;
        if raised.is_some() {
            self.prison_alarm("замечен караулом");
        }
        if let Some(i) = caught {
            self.prison_caught(i);
        }
    }

    fn guard_post(&self, g: &mut Guard, dt: f64) {
        // Somebody is there: he stands and looks; the circle waits.
        if g.meter > 0.3 {
            g.v = 0.0;
            g.turn_to(g.seen, dt * 3.0);
            return;
        }
        g.s += dt;
        let (p, yaw, v) = g.round(g.s);
        if flat(p, g.pos) > (v.max(1.0) * dt * 1.6).max(0.05) {
            // He was called away a moment: he catches up with his circle.
            g.way = vec![p];
            g.follow(g.walk * 1.4, dt);
            return;
        }
        g.pos = p;
        g.v = v;
        g.turn(yaw, dt * 5.0);
    }

    /// The way of a guard to a point: straight when nothing is between, else
    /// by the known nodes.
    pub(super) fn guard_way(&self, from: V3, to: V3) -> Vec<V3> {
        if (from[1] - to[1]).abs() < 1.2 && self.prison_clear(waist(from), waist(to)) {
            return vec![to];
        }
        let s = &self.region.prison;
        let mut way = s.node_near(to).map(|n| s.way(from, n)).unwrap_or_default();
        way.push(to);
        way
    }

    fn guard_chase(&self, g: &mut Guard, dt: f64, run: f64, feet: V3) {
        g.way_t -= dt;
        if g.way_t <= 0.0 {
            g.way_t = 0.4;
            let to = if g.lost < 1.5 { feet } else { g.seen };
            g.way = self.guard_way(g.pos, to);
        }
        if !g.follow(run, dt) {
            g.turn_to(g.seen, dt * 6.0);
        }
    }

    /// The ground two metres before the door of the car the player sits in,
    /// the prison's frame.
    fn prison_car_door(&self) -> Option<V3> {
        let (i, seat) = self.region.fleet.player?;
        let e = self.fleet_def(i)?.seats.get(seat)?.exit;
        let k = 1.0 + 2.0 / e[0].hypot(e[2]).max(0.5);
        let p = self.region.fleet.cars[i].to_system([e[0] * k, e[1], e[2] * k]);
        let p = self.places.get("prison")?.frame.to_local(p);
        Some([p[0], 0.0, p[2]])
    }

    /// He sets the pace by the one he leads: waits, comes back, runs along.
    /// Who still sits in the car is met before the door he gets out by.
    fn guard_lead(&self, g: &mut Guard, dt: f64, feet: V3) {
        let door = self.prison_car_door();
        let (to, far, near) = door.map_or((feet, 15.0, 3.2), |d| (d, 1.0, 0.4));
        let gap = flat(g.pos, to) + (g.pos[1] - to[1]).abs();
        g.way_t -= dt;
        if gap > far && g.way_t <= 0.0 {
            g.way_t = 1.0;
            g.way = self.guard_way(g.pos, to);
            g.fetch = true;
        }
        if g.fetch {
            if gap > near && g.follow(4.8, dt) {
                return;
            }
            g.fetch = false;
            g.way.clear();
            g.wait = 2.4;
        }
        // First they look at each other; who is still in the car gets out.
        if self.region.fleet.player.is_some() {
            g.wait = 3.4;
        }
        if g.wait > 0.0 {
            g.wait -= dt;
            g.v = 0.0;
            g.turn_to(feet, dt * 6.0);
            return;
        }
        let door = self.region.prison.cfg.nodes.get("corr_w").copied();
        if g.way.is_empty() && door.is_some_and(|c| flat(c, g.pos) > 3.0) {
            g.way = self.region.prison.way(g.pos, "corr_w");
        }
        if gap > 6.6 || g.way.is_empty() {
            g.v = 0.0;
            g.turn_to(feet, dt * 6.0);
            return;
        }
        g.follow((4.8 - gap * 0.62).clamp(1.6, 4.5), dt);
    }

    fn guard_back(&self, g: &mut Guard, dt: f64) {
        g.s += dt;
        let (home, _, _) = g.round(g.s);
        if flat(g.pos, home) < 1.0 && (g.pos[1] - home[1]).abs() < 0.6 {
            g.duty = Duty::Post;
            g.way.clear();
            return;
        }
        g.way_t -= dt;
        if g.way.is_empty() || g.way_t <= 0.0 {
            g.way_t = 4.0;
            g.way = self.guard_way(g.pos, home);
        }
        g.follow(1.9, dt);
    }

    /// The searchlight of the tower goes its round; it stops on who it finds.
    pub(super) fn prison_light(&mut self, dt: f64, eyes: V3, feet: V3, here: &str) {
        let s = &self.region.prison;
        let cfg = s.cfg.clone();
        let wanted = s.phase == Phase::Held && here == "yard" && self.region.person.mode != 2;
        let c = s.light(self.t);
        // The lamp looks over its own parapet.
        let from = cfg.light.from;
        let (d, l) = line(from, eyes);
        let lamp = mad(from, d, l.min(3.0));
        let lit = wanted
            && (c[0] - feet[0]).hypot(c[1] - feet[2]) < cfg.light.r
            && self.prison_clear(lamp, eyes);
        let s = &mut self.region.prison;
        if lit {
            s.light_m = (s.light_m + dt / cfg.light.fill_s.max(0.1)).min(1.0);
        } else {
            s.light_m = (s.light_m - dt * 0.4).max(0.0);
        }
        if s.light_m >= 1.0 && s.alarm.is_none() {
            // Everybody in the yard runs to the light.
            for g in s.guards.iter_mut() {
                if g.see > 0.0 && g.home[1] > -1.0 && g.duty != Duty::Down {
                    g.chase(feet);
                }
            }
            self.prison_alarm("прожектор");
        }
    }

    /// Who is led back and runs from the one who leads is chased again.
    /// True when that begins now.
    pub(super) fn prison_strays(&mut self, dt: f64, feet: V3) -> bool {
        let s = &mut self.region.prison;
        let Some(i) = s.guide.filter(|_| s.phase == Phase::Escort) else {
            return false;
        };
        let g = &mut s.guards[i];
        let gap = flat(g.pos, feet) + (g.pos[1] - feet[1]).abs();
        s.stray = if gap > 21.0 { s.stray + dt } else { 0.0 };
        if s.stray < 2.0 {
            return false;
        }
        s.stray = 0.0;
        s.phase = Phase::Held;
        s.guide = None;
        g.chase(feet);
        self.fact("prison_strays", json!({"gap": gap}));
        self.prison_say("halt");
        true
    }

    /// When the guard looks into the showers next: {in_s} until he stands
    /// there, or {now: true}, or {off_s}: so long he is elsewhere; null while
    /// nobody has tried the grate.
    pub(super) fn peek_json(&self) -> Value {
        let s = &self.region.prison;
        if s.tries == 0 || s.phase != Phase::Held {
            return Value::Null;
        }
        let (loud, wait) = s.pump(self.t);
        let silent = s.cfg.pump.cycle_s - s.cfg.pump.loud_s - wait;
        let off = self.prison_off_s();
        let now = !loud && silent < s.cfg.peek.s && off <= 0.0;
        json!({"now": now, "in_s": if loud { wait } else { wait + s.cfg.pump.loud_s }, "off_s": off})
    }

    /// After a first try he goes to the showers while the pump roars, opens
    /// their door as it falls silent, and looks. True: he is about it now.
    fn guard_peek(&self, g: &mut Guard, dt: f64) -> bool {
        let s = &self.region.prison;
        let c = &s.cfg;
        if s.tries == 0 || g.id != c.peek.guard || g.meter > 0.3 {
            return false;
        }
        let (loud, wait) = s.pump(self.t);
        let far = flat(g.pos, c.peek.at);
        let silent = c.pump.cycle_s - c.pump.loud_s - wait;
        let due = if loud {
            wait < (far - c.peek.door_m).max(0.0) / c.peek.v.max(0.5) + 0.1
        } else {
            silent < c.peek.s
        };
        if !due {
            return false;
        }
        if far > 0.25 {
            g.way = vec![c.peek.at];
            g.follow(c.peek.v, dt);
        } else {
            g.v = 0.0;
            if let Some(to) = c.nodes.get("grate") {
                g.turn_to(*to, dt * 4.0);
            }
        }
        true
    }

    /// A guard's hand on the shoulder: three minutes more, once, and back on
    /// foot.
    pub(super) fn prison_caught(&mut self, by: usize) {
        let from = self.region.prison.here.clone();
        let (first, taken) = self.prison_taken();
        let s = &mut self.region.prison;
        s.phase = Phase::Escort;
        s.guide = Some(by);
        for (i, g) in s.guards.iter_mut().enumerate() {
            g.meter = 0.0;
            if i == by {
                g.lead();
            } else if !matches!(g.duty, Duty::Down | Duty::Post) {
                g.duty = Duty::Back;
                g.way.clear();
            }
        }
        let left = s.left_s;
        self.fact(
            "prison_caught",
            json!({"first": first, "left_s": left, "taken": taken, "in": from}),
        );
        self.prison_say_taken(if first { "caught" } else { "caught_again" }, &taken);
        if first && let Some(e) = self.region.person.eyes {
            self.law_crime("escape", "garrison", e, "попытка побега из «Тишины»");
        }
    }

    /// The guards' own vehicles: their doors open to a keycard.
    pub(super) fn prison_cars(&mut self, me: V3) {
        let card = self.prison_card();
        let place = self.region.prison.cfg.place.clone();
        let Some(f) = self.places.get(&place).map(|p| p.frame.clone()) else {
            return;
        };
        for c in self.region.fleet.cars.iter_mut() {
            if c.owner != place || c.hidden || c.rented {
                continue;
            }
            let near = flat(f.to_local(c.pos), me) < 7.0;
            let taken = c.seats.iter().any(|s| s == "player");
            if near && card {
                c.locked = false;
            } else if !taken && !c.engine {
                c.locked = true;
            }
        }
    }
}
