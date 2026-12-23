//! What people and crews do in a fight.
//!
//! People on foot live by cover: they run to a rock or a stopped vehicle
//! that stands between them and the enemy, wait, rise or step out, aim, fire
//! a short burst, go back, and after a few of these change the place. At
//! most two of them, a gunner among them, shoot at a player on foot at the
//! same time. Buggies circle and never stand; the armoured car comes to its distance, stops and lets its
//! people out. When half of a band is down the raiders leave; the last one
//! gives up. Far from the player nobody thinks: `raid.rs` counts such fights
//! in turns.
use super::super::super::World;
use super::super::super::math::{V3, add, dist, dot, len, mad, norm, scale, sub};
use super::super::roads::{Leg, Route};
use super::fire::Shooter;
use super::{Cover, Foe, Gun, Man, Phase, Pose, Side, Squad, SquadOrder};
use super::{d2, dir2, up_at, wrap, yaw_to};
use serde_json::json;
use std::collections::BTreeMap;

/// Somebody or something that can be fought this tick.
#[derive(Clone, Copy, Debug)]
pub(super) struct Body {
    pub foe: Foe,
    /// `None`: the player himself.
    pub side: Option<Side>,
    pub prey: bool,
    /// Where to aim.
    pub at: V3,
}

/// Something to hide behind or to walk round: a box on the ground.
#[derive(Clone, Copy, Debug)]
pub(super) struct Block {
    pub c: [f64; 2],
    /// Its own forward; half sizes across and along it.
    pub f: [f64; 2],
    pub h: [f64; 2],
    pub top: f64,
}

impl Block {
    fn axes(&self, u: [f64; 2]) -> [f64; 2] {
        [
            u[0] * -self.f[1] + u[1] * self.f[0],
            u[0] * self.f[0] + u[1] * self.f[1],
        ]
    }
    /// Half its size along a unit direction.
    fn support(&self, u: [f64; 2]) -> f64 {
        let a = self.axes(u);
        a[0].abs() * self.h[0] + a[1].abs() * self.h[1]
    }
    /// Does the way from `a` to `b` cross it, grown by `grow`?
    fn cuts(&self, a: [f64; 2], b: [f64; 2], grow: f64) -> bool {
        let p = self.axes([a[0] - self.c[0], a[1] - self.c[1]]);
        let q = self.axes([b[0] - self.c[0], b[1] - self.c[1]]);
        let (mut t0, mut t1) = (0.0f64, 1.0f64);
        for k in 0..2 {
            let (h, d) = (self.h[k] + grow, q[k] - p[k]);
            if h <= 0.0 {
                return false;
            }
            if d.abs() < 1e-9 {
                if p[k].abs() > h {
                    return false;
                }
                continue;
            }
            let (x, y) = ((-h - p[k]) / d, (h - p[k]) / d);
            t0 = t0.max(x.min(y));
            t1 = t1.min(x.max(y));
        }
        t0 < t1
    }
    /// Is a point in it, grown by `grow`?
    fn holds(&self, p: [f64; 2], grow: f64) -> bool {
        let q = self.axes([p[0] - self.c[0], p[1] - self.c[1]]);
        q[0].abs() < self.h[0] + grow && q[1].abs() < self.h[1] + grow
    }
    fn corners(&self, grow: f64) -> [[f64; 2]; 4] {
        let r = [-self.f[1], self.f[0]];
        let (a, b) = (self.h[0] + grow, self.h[1] + grow);
        [(a, b), (a, -b), (-a, -b), (-a, b)].map(|(x, y)| {
            [
                self.c[0] + r[0] * x + self.f[0] * y,
                self.c[1] + r[1] * x + self.f[1] * y,
            ]
        })
    }
}

/// The distance from a point to a segment.
fn seg_d(a: [f64; 2], b: [f64; 2], p: [f64; 2]) -> f64 {
    let d = [b[0] - a[0], b[1] - a[1]];
    let l = d[0] * d[0] + d[1] * d[1];
    let t = if l > 0.0 {
        (((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l).clamp(0.0, 1.0)
    } else {
        0.0
    };
    d2([a[0] + d[0] * t, a[1] + d[1] * t], p)
}

/// The shortest way on foot past the boxes near it.
pub(super) fn walk(from: [f64; 2], to: [f64; 2], blocks: &[Block]) -> Vec<[f64; 2]> {
    let near: Vec<&Block> = blocks
        .iter()
        .filter(|b| seg_d(from, to, b.c) < b.h[0].max(b.h[1]) + 5.0)
        .collect();
    let free = |a: [f64; 2], b: [f64; 2]| !near.iter().any(|k| k.cuts(a, b, 0.3));
    if near.is_empty() || free(from, to) {
        return vec![to];
    }
    let mut nodes = vec![from, to];
    for b in &near {
        for c in b.corners(0.5) {
            if !near.iter().any(|k| k.holds(c, 0.35)) {
                nodes.push(c);
            }
        }
    }
    let n = nodes.len();
    let mut far = vec![f64::INFINITY; n];
    let mut prev = vec![0usize; n];
    let mut done = vec![false; n];
    far[0] = 0.0;
    loop {
        let Some(u) = (0..n)
            .filter(|i| !done[*i] && far[*i].is_finite())
            .min_by(|a, b| far[*a].total_cmp(&far[*b]))
        else {
            return vec![to];
        };
        if u == 1 {
            break;
        }
        done[u] = true;
        for v in 1..n {
            let d = far[u] + d2(nodes[u], nodes[v]);
            if !done[v] && d < far[v] && free(nodes[u], nodes[v]) {
                far[v] = d;
                prev[v] = u;
            }
        }
    }
    let mut out = vec![to];
    let mut at = prev[1];
    while at != 0 {
        out.push(nodes[at]);
        at = prev[at];
    }
    out.reverse();
    out
}

/// Turn one angle to another at most by `k`.
fn turn(a: f64, to: f64, k: f64) -> f64 {
    wrap(a + wrap(to - a).clamp(-k, k))
}

impl World {
    // ----- the groups' minds -----

    pub(super) fn squads_think(&mut self, dt: f64) {
        self.squads_wrecks();
        if self.region.squads.groups.is_empty() {
            return;
        }
        let bodies = self.squad_bodies();
        let mut tokens = self
            .region
            .squads
            .groups
            .iter()
            .flat_map(|g| &g.men)
            .filter(|m| {
                m.foe == Some(Foe::Player)
                    && match m.seat {
                        None => matches!(m.phase, Phase::Rise | Phase::Aim | Phase::Burst),
                        Some(_) => m.fights() && m.burst > 0,
                    }
            })
            .count();
        let near = self.region.squads.cfg.raids.near;
        for k in 0..self.region.squads.groups.len() {
            self.squad_seats(k);
            let g = &self.region.squads.groups[k];
            if g.alive() == 0 {
                self.region.squads.groups[k].state = "down".into();
                continue;
            }
            let far = self.squad_far_from_player(self.squad_centre(g)) > near;
            let mut g = g.clone();
            if far {
                self.squad_orders(&mut g);
            } else {
                self.squad_mind(&mut g, &bodies, &mut tokens, dt);
            }
            self.region.squads.groups[k] = g;
        }
        self.squads_courage();
    }

    /// A vehicle that burst takes its people with it, or throws them out.
    fn squads_wrecks(&mut self) {
        for k in 0..self.region.squads.groups.len() {
            let g = &self.region.squads.groups[k];
            let Some(i) = g
                .car
                .filter(|i| !g.wrecked && self.region.fleet.cars[*i].wreck)
            else {
                continue;
            };
            self.region.squads.groups[k].wrecked = true;
            self.squad_wreck(i);
            for n in 0..self.region.squads.groups[k].men.len() {
                let m = &self.region.squads.groups[k].men[n];
                if m.seat.is_none() || !m.fights() {
                    continue;
                }
                let (p, hurt) = (m.pos, 40 + (self.squad_roll() * 45.0) as i64);
                let mut g = self.region.squads.groups[k].clone();
                self.squad_out(&mut g, n);
                self.region.squads.groups[k] = g;
                self.squad_wound(k, n, hurt, p, "взрыв машины");
            }
            self.squad_seats(k);
        }
    }

    /// Everybody who can be fought now.
    fn squad_bodies(&self) -> Vec<Body> {
        let mut out = Vec::new();
        let mut put = |foe: Foe, side: Option<Side>, prey: bool| {
            if let Some((at, _)) = self.squad_foe(foe) {
                out.push(Body {
                    foe,
                    side,
                    prey,
                    at,
                });
            }
        };
        put(Foe::Player, None, false);
        for g in &self.region.squads.groups {
            for (n, m) in g.men.iter().enumerate() {
                if m.fights() && m.seat.is_none() {
                    put(Foe::Man(g.n, n), Some(g.side), false);
                }
            }
            if let Some(i) = g.car
                && g.men.iter().any(|m| m.fights() && m.seat.is_some())
            {
                put(Foe::Car(i), Some(g.side), false);
            }
        }
        for i in &self.region.squads.prey {
            put(Foe::Car(*i), Some(Side::Garrison), true);
        }
        out
    }

    /// Whom does this group fight?
    fn squad_fights(&self, g: &Squad, b: &Body) -> bool {
        match b.side {
            None => g.hostile,
            Some(s) => s != g.side && (!b.prey || g.side == Side::Rust),
        }
    }

    /// Is a body in sight from a point? The first thing on the line must be
    /// the body itself.
    fn squad_line(&self, from: V3, b: &Body, skip: &str) -> bool {
        let d = sub(b.at, from);
        let l = len(d);
        if l < 1.0 {
            return true;
        }
        let d = scale(d, 1.0 / l);
        if let Some((_, hit)) = self.region_ray(from, d, l + 1.0, skip) {
            let car =
                |i: usize| hit.strip_prefix("car:") == Some(self.region.fleet.cars[i].id.as_str());
            let own = match b.foe {
                Foe::Man(g, n) => hit == format!("squad:g{g}/{n}"),
                Foe::Car(i) => car(i),
                Foe::Player => {
                    self.region.person.mode == 2
                        && self.region.fleet.player.is_some_and(|(i, _)| car(i))
                }
            };
            if !own {
                return false;
            }
        }
        !self.smoke_between(from, b.at) && self.wall_ray(from, d, (l - 1.3).max(0.2)).is_none()
    }

    /// Whom to fight from here: (the body, is it in sight).
    fn squad_pick(
        &self,
        g: &Squad,
        m: &Man,
        eye: V3,
        skip: &str,
        bodies: &[Body],
        turret: bool,
    ) -> Option<(Body, bool)> {
        let men = &self.region.squads.cfg.men;
        let fresh = self.t - g.alarm_t < men.memory;
        // Who was told where the enemy is looks further.
        let see = men.see * if turret { 1.15 } else { 1.0 } * if fresh { 1.7 } else { 1.0 };
        let mut list: Vec<(f64, &Body)> = bodies
            .iter()
            .filter(|b| self.squad_fights(g, b))
            .filter_map(|b| {
                let d = dist(b.at, eye);
                let car = matches!(b.foe, Foe::Car(_))
                    || (b.foe == Foe::Player && self.region.person.mode == 2);
                let mut limit = see;
                if b.foe == Foe::Player && self.region.person.crouch && !fresh {
                    limit *= 0.55;
                }
                if d > limit {
                    return None;
                }
                let mut s = d;
                if m.foe == Some(b.foe) {
                    s -= 16.0;
                }
                if b.prey {
                    s += 34.0;
                }
                match m.gun {
                    Gun::Launcher if !car => s += 90.0,
                    Gun::Launcher => {}
                    // A bolt does nothing to armour: people first.
                    _ if car && !turret && !b.prey => s += 55.0,
                    _ => {}
                }
                Some((s, b))
            })
            .collect();
        list.sort_by(|a, b| a.0.total_cmp(&b.0));
        for (_, b) in list.iter().take(4) {
            if self.squad_line(eye, b, skip) {
                return Some((**b, true));
            }
        }
        if !fresh {
            return None;
        }
        // Not in sight: the one it fought, or the nearest one it knows about.
        list.iter()
            .find(|x| m.foe == Some(x.1.foe))
            .or_else(|| list.first())
            .map(|x| (*x.1, false))
    }

    fn squad_mind(&mut self, g: &mut Squad, bodies: &[Body], tokens: &mut usize, dt: f64) {
        let t = self.t;
        if g.quiet {
            self.squad_lie(g);
            if g.quiet {
                return;
            }
        }
        let at = self.region.geo.xz(self.squad_centre(g));
        let blocks = self.squad_blocks(at, 80.0);
        if let Some(i) = g.car {
            self.squad_crew(g, i, bodies, &blocks, tokens, dt);
        }
        for n in 0..g.men.len() {
            if g.men[n].seat.is_none() {
                self.squad_man(g, n, bodies, &blocks, tokens, dt);
            }
        }
        let known = g.men.iter().any(|m| m.fights() && m.foe.is_some());
        match (g.state.as_str(), known) {
            ("calm" | "", true) => {
                g.state = "fight".into();
                g.since = t;
            }
            ("fight", false) if t - g.alarm_t > 5.0 => {
                g.state = "calm".into();
                g.since = t;
                g.sent = false;
            }
            _ => {}
        }
        if g.state == "calm" || g.state == "flee" {
            self.squad_orders(g);
        }
    }

    /// They lie in wait: found out by a hit, or by somebody who comes near.
    fn squad_lie(&mut self, g: &mut Squad) {
        let t = self.t;
        let hit = t - g.alarm_t < 0.6;
        // Who drives by with nothing to take is let pass.
        let near = self.squad_passer().is_none_or(|v| v < 3.0)
            && self.squad_player().is_some_and(|e| {
                g.men.iter().any(|m| {
                    m.fights() && dist(m.pos, e) < if m.seat.is_some() { 38.0 } else { 26.0 }
                })
            });
        if !hit && !near {
            for m in g.men.iter_mut().filter(|m| m.seat.is_none() && m.fights()) {
                m.pose = Pose::Crouch;
                m.vel = [0.0; 3];
            }
            return;
        }
        g.quiet = false;
        g.hostile |= near;
        if near && let Some(e) = self.squad_player() {
            g.alarm_t = t;
            g.alarm_at = e;
        }
        let band = g.band;
        for o in self.region.squads.groups.iter_mut() {
            if o.band == band && o.quiet {
                o.quiet = false;
                o.hostile |= near;
                o.alarm_t = t;
                o.alarm_at = g.alarm_at;
            }
        }
    }

    /// Half of a raiders' band is down: the rest leave.
    fn squads_courage(&mut self) {
        let mut bands: BTreeMap<u32, (usize, usize)> = BTreeMap::new();
        for g in &self.region.squads.groups {
            let e = bands.entry(g.band).or_default();
            e.0 += g.men.len();
            e.1 += g.alive();
        }
        let list: Vec<u32> = bands
            .iter()
            .filter(|(_, (all, up))| *all >= 3 && *up > 0 && up * 2 <= *all)
            .map(|b| *b.0)
            .collect();
        for band in list {
            self.squads_retreat(band);
        }
    }

    /// A band of raiders leaves the fight.
    pub(super) fn squads_retreat(&mut self, band: u32) {
        let t = self.t;
        let mut news = false;
        for g in self.region.squads.groups.iter_mut() {
            if g.band == band
                && g.side == Side::Rust
                && !matches!(g.state.as_str(), "flee" | "down")
            {
                g.state = "flee".into();
                g.since = t;
                g.order = SquadOrder::Leave;
                g.sent = false;
                g.keep = false;
                news = true;
            }
        }
        if news {
            self.fact("squad_flee", json!({"band": band}));
        }
    }

    // ----- the ground -----

    /// The boxes round a point: rocks of the ambush places, vehicles that
    /// stand.
    pub(super) fn squad_blocks(&self, at: [f64; 2], r: f64) -> Vec<Block> {
        let mut out = Vec::new();
        for s in &self.region.squads.sites {
            if d2(s.centre, at) > s.r + r {
                continue;
            }
            for q in &s.def.rocks {
                if d2([q[0], q[1]], at) < r {
                    out.push(Block {
                        c: [q[0], q[1]],
                        f: [0.0, 1.0],
                        h: [q[2] * 0.5, q[3] * 0.5],
                        top: q[4],
                    });
                }
            }
        }
        let geo = &self.region.geo;
        for (i, c) in self.region.fleet.cars.iter().enumerate() {
            if c.hidden || c.v.abs() > 1.2 {
                continue;
            }
            let xz = geo.xz(c.pos);
            if d2(xz, at) > r {
                continue;
            }
            let Some(d) = self.fleet_def(i) else { continue };
            out.push(Block {
                c: xz,
                f: dir2(self.fleet_at(i).1),
                h: [d.wid * 0.5, d.len * 0.5],
                top: d.hei,
            });
        }
        out
    }

    /// A district point on the ground, or on the floor of a place.
    fn squad_floor(&self, at: [f64; 2], old: V3) -> V3 {
        let near = self
            .places
            .list
            .iter()
            .any(|(_, p)| p.region && dist(p.frame.origin, old) < p.radius + 25.0);
        let g = self.squad_ground(at);
        if !near {
            return g;
        }
        let up = up_at(g);
        // From the knee's height of where he stands now.
        let h = dot(sub(old, g), up).clamp(-0.5, 2.5);
        self.surface_under(mad(g, up, h + 0.9), 0.5).pos
    }

    /// A wall right before him, or the door of a sealed room: people of the
    /// groups fight and wait outside.
    fn squad_barred(&self, at: [f64; 2], to: [f64; 2], d: f64, pos: V3) -> bool {
        let Some((_, pl)) = self
            .places
            .list
            .iter()
            .find(|(_, p)| p.region && dist(p.frame.origin, pos) < p.radius + 25.0)
        else {
            return false;
        };
        let up = up_at(pos);
        let chest = mad(pos, up, 0.9);
        let k = 0.55 / d;
        let ahead = self.squad_ground([at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k]);
        let ahead = mad(ahead, up, dot(sub(chest, ahead), up));
        let v = sub(ahead, chest);
        let l = len(v);
        if l < 1e-6 {
            return false;
        }
        if self.wall_ray(chest, scale(v, 1.0 / l), 0.5).is_some() {
            return true;
        }
        let sealed = |q: V3| {
            let l = pl.frame.to_local(q);
            pl.zones
                .iter()
                .filter(|z| z["kind"].as_str() == Some("air"))
                .any(|z| super::super::person::in_box(z, l))
        };
        sealed(ahead) && !sealed(chest)
    }

    /// One step along the person's path; true at its end.
    fn squad_step(&self, m: &mut Man, speed: f64, dt: f64) -> bool {
        let Some(p) = m.path.first().copied() else {
            m.vel = [0.0; 3];
            return true;
        };
        let (d, s) = (d2(m.at, p), speed * dt);
        if d > 1e-3 && self.squad_barred(m.at, p, d, m.pos) {
            m.path.clear();
            m.vel = [0.0; 3];
            return true;
        }
        if d > 0.05 {
            m.yaw = turn(m.yaw, yaw_to(m.at, p), 9.0 * dt);
        }
        if d <= s {
            m.at = p;
            m.path.remove(0);
        } else {
            m.at = [
                m.at[0] + (p[0] - m.at[0]) / d * s,
                m.at[1] + (p[1] - m.at[1]) / d * s,
            ];
        }
        let was = m.pos;
        m.pos = self.squad_floor(m.at, was);
        m.vel = scale(sub(m.pos, was), 1.0 / dt.max(1e-6));
        m.path.is_empty()
    }

    /// The best place to hide from a threat, not one that a friend holds.
    fn squad_cover(
        &mut self,
        g: &Squad,
        n: usize,
        m: &Man,
        from: [f64; 2],
        blocks: &[Block],
        change: bool,
    ) -> Option<Cover> {
        let (reach, ideal) = {
            let c = &self.region.squads.cfg.men;
            let own = self.squad_gun(m.gun).ideal;
            (c.cover_r, if own > 0.0 { own } else { c.ideal })
        };
        // Places taken by others of any group near.
        let mut taken: Vec<[f64; 2]> = Vec::new();
        for o in &self.region.squads.groups {
            for (j, x) in o.men.iter().enumerate() {
                if (o.n == g.n && j == n) || !x.fights() || x.seat.is_some() {
                    continue;
                }
                taken.push(x.cover.map_or(x.at, |c| c.hide));
            }
        }
        let mut best: Option<(f64, Cover)> = None;
        for b in blocks {
            let away = [b.c[0] - from[0], b.c[1] - from[1]];
            let l = away[0].hypot(away[1]);
            if l < 11.0 {
                continue;
            }
            let u = [away[0] / l, away[1] / l];
            let v = [-u[1], u[0]];
            let (deep, wide) = (b.support(u), b.support(v));
            if wide < 0.55 {
                continue;
            }
            let hide = [b.c[0] + u[0] * (deep + 0.5), b.c[1] + u[1] * (deep + 0.5)];
            let way = d2(m.at, hide);
            if way > reach || taken.iter().any(|p| d2(*p, hide) < 1.7) {
                continue;
            }
            if (change && way < 2.5) || blocks.iter().any(|k| k.holds(hide, 0.2)) {
                continue;
            }
            let low = b.top < 1.45;
            // Step out on the side that is nearer to the man.
            let side = if (m.at[0] - b.c[0]) * v[0] + (m.at[1] - b.c[1]) * v[1] >= 0.0 {
                1.0
            } else {
                -1.0
            };
            let out = |s: f64| {
                [
                    b.c[0] + v[0] * s * (wide + 0.5) + u[0] * deep * 0.6,
                    b.c[1] + v[1] * s * (wide + 0.5) + u[1] * deep * 0.6,
                ]
            };
            let mut fire = if low { hide } else { out(side) };
            if !low && blocks.iter().any(|k| k.holds(fire, 0.25)) {
                fire = out(-side);
            }
            // Not through the enemy's side, not too near him.
            let past = d2(m.at, from) - l;
            let s = way
                + (l - ideal).abs() * 0.55
                + past.max(0.0) * if change { 0.2 } else { 0.7 }
                + self.squad_roll() * 9.0;
            if best.is_none_or(|x| s < x.0) {
                best = Some((s, Cover { hide, fire, low }));
            }
        }
        best.map(|x| x.1)
    }

    // ----- a person on foot -----

    /// Out of the seat onto the ground beside the door.
    pub(super) fn squad_out(&mut self, g: &mut Squad, n: usize) {
        let Some(i) = g.car else { return };
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        let Some(m) = g.men.get_mut(n) else { return };
        let Some(s) = m.seat.take() else { return };
        let l = d.seats.get(s).map_or_else(
            || {
                let k = s - d.seats.len();
                let side = if k % 2 == 0 { -0.8 } else { 0.8 };
                [side, 0.0, d.len * 0.5 + 0.8 + (k / 2) as f64]
            },
            |s| s.exit,
        );
        let c = &self.region.fleet.cars[i];
        let p = c.to_system([l[0], l[1] + 0.8, l[2]]);
        m.at = self.region.geo.xz(p);
        m.pos = self.squad_floor(m.at, p);
        m.vel = [0.0; 3];
        if m.phase != Phase::Down {
            m.phase = Phase::Idle;
            m.pose = Pose::Stand;
        }
        m.path.clear();
        m.cover = None;
    }

    /// The point beside a vehicle where a person gets in.
    pub(super) fn squad_door(&self, i: usize, seat: usize) -> [f64; 2] {
        let c = &self.region.fleet.cars[i];
        let Some(d) = self.fleet_def(i) else {
            return self.region.geo.xz(c.pos);
        };
        let l = d
            .seats
            .get(seat)
            .map_or([0.6, 0.0, d.len * 0.5 + 0.8], |s| s.exit);
        self.region.geo.xz(c.to_system(l))
    }

    fn squad_man(
        &mut self,
        g: &mut Squad,
        n: usize,
        bodies: &[Body],
        blocks: &[Block],
        tokens: &mut usize,
        dt: f64,
    ) {
        let t = self.t;
        let (run, walk_v, memory, rise, aim, hide, peeks) = {
            let c = &self.region.squads.cfg.men;
            (c.run, c.walk, c.memory, c.rise, c.aim, c.hide, c.peeks)
        };
        let mut m = std::mem::take(&mut g.men[n]);
        let up = up_at(m.pos);
        // Struck by a flash: down where he is, he sees and does nothing.
        if t < m.stun && m.fights() && m.phase != Phase::Seat {
            m.vel = [0.0; 3];
            m.pose = Pose::Crouch;
            m.sees = false;
            m.burst = 0;
            if !matches!(m.phase, Phase::Idle | Phase::Flee | Phase::Board) {
                m.phase = Phase::Hide;
                m.until = m.stun + 0.4;
            }
            g.men[n] = m;
            return;
        }
        // Look round: over a low cover, or from where he steps out.
        let busy = matches!(
            m.phase,
            Phase::Down | Phase::GiveUp | Phase::Gone | Phase::Flee | Phase::Board
        );
        if t >= m.next_look && !busy {
            m.next_look = t + 0.26 + 0.16 * self.squad_roll();
            let eye = match (m.phase, m.cover) {
                (Phase::Hide | Phase::Duck, Some(c)) if !c.low => {
                    mad(self.squad_floor(c.fire, m.pos), up, 1.5)
                }
                _ => mad(m.pos, up, 1.5),
            };
            let skip = format!("squad:{}/{n}", g.id);
            match self.squad_pick(g, &m, eye, &skip, bodies, false) {
                Some((b, seen)) => {
                    if m.foe != Some(b.foe) {
                        m.foe = Some(b.foe);
                        m.fresh = t;
                    }
                    m.sees = seen;
                    if seen {
                        m.seen_t = t;
                        m.seen_at = b.at;
                        g.alarm_t = t;
                        g.alarm_at = b.at;
                    } else if m.seen_at == [0.0; 3] {
                        m.seen_at = b.at;
                    }
                }
                None => {
                    m.sees = false;
                    if t - m.seen_t > memory && t - g.alarm_t > memory {
                        m.foe = None;
                    }
                }
            }
        }
        // Where the threat is, as far as he knows.
        let threat = match m.foe.filter(|_| m.sees).and_then(|f| self.squad_foe(f)) {
            Some((p, _)) => p,
            None if t - m.seen_t < memory => m.seen_at,
            None => g.alarm_at,
        };
        let from = self.region.geo.xz(threat);
        let struck = t - m.hit_t < dt * 1.5;
        match m.phase {
            Phase::Down | Phase::Gone | Phase::Seat => {
                m.vel = [0.0; 3];
            }
            Phase::GiveUp => {
                m.vel = [0.0; 3];
                m.pose = Pose::GiveUp;
                m.crate_of = None;
            }
            Phase::Idle => {
                m.vel = [0.0; 3];
                m.pos = self.squad_floor(m.at, m.pos);
                m.pose = Pose::Stand;
                m.pitch *= 1.0 - (dt * 4.0).min(1.0);
                if m.foe.is_some() {
                    self.squad_to_cover(g, n, &mut m, from, blocks, false);
                } else if !m.path.is_empty() {
                    m.phase = Phase::Move;
                }
            }
            Phase::Move => {
                let fight = m.foe.is_some();
                m.pose = if fight { Pose::Run } else { Pose::Walk };
                let v = if fight { run } else { walk_v };
                if self.squad_step(&mut m, v, dt) {
                    if fight {
                        m.phase = if m.cover.is_some() {
                            Phase::Hide
                        } else {
                            Phase::Aim
                        };
                        m.until = t + 0.25 + 0.6 * self.squad_roll();
                    } else {
                        m.phase = Phase::Idle;
                    }
                }
            }
            Phase::Hide => {
                m.vel = [0.0; 3];
                m.pose = Pose::Crouch;
                m.yaw = turn(m.yaw, yaw_to(m.at, from), 6.0 * dt);
                m.pitch = 0.0;
                if m.foe.is_none() {
                    m.phase = Phase::Idle;
                    m.cover = None;
                } else {
                    // Does the cover still stand between them?
                    let shut = blocks.iter().any(|b| b.cuts(from, m.at, 0.05));
                    m.bare = if shut { 0.0 } else { m.bare + dt };
                    let limit = self.squad_limit();
                    if m.bare > 0.7 || (t >= m.until && m.peeks >= peeks) {
                        self.squad_to_cover(g, n, &mut m, from, blocks, true);
                    } else if t >= m.until {
                        let empty = m.gun == Gun::Launcher && t < m.loaded;
                        let queue = m.foe == Some(Foe::Player) && *tokens >= limit;
                        if empty || queue {
                            m.until = t + 0.35;
                        } else {
                            if m.foe == Some(Foe::Player) {
                                *tokens += 1;
                            }
                            m.phase = Phase::Rise;
                            m.until = t + rise;
                            if let Some(c) = m.cover.filter(|c| !c.low) {
                                m.path = vec![c.fire];
                            }
                        }
                    }
                }
            }
            Phase::Rise => {
                m.pose = Pose::Aim;
                let there = self.squad_step(&mut m, 3.0, dt);
                m.yaw = turn(m.yaw, yaw_to(m.at, from), 14.0 * dt);
                if struck {
                    self.squad_duck(&mut m);
                } else if there && t >= m.until {
                    m.phase = Phase::Aim;
                    m.until = t + self.squad_between(aim);
                    m.next_look = t;
                }
            }
            Phase::Aim => {
                m.vel = [0.0; 3];
                m.pose = if m.cover.is_none() {
                    Pose::AimLow
                } else {
                    Pose::Aim
                };
                self.squad_point(&mut m, up, threat, dt);
                if struck && self.squad_roll() < 0.7 {
                    self.squad_duck(&mut m);
                } else if m.foe.is_none() {
                    m.phase = Phase::Idle;
                    m.cover = None;
                } else if t >= m.until {
                    let gun = self.squad_gun(m.gun);
                    let ready = m.gun != Gun::Launcher || t >= m.loaded;
                    // A fan of needles is for close by: nearer first.
                    let far = gun.near > 0.0 && dist(threat, m.pos) > gun.near;
                    if far && m.sees {
                        m.peeks = peeks;
                        self.squad_duck(&mut m);
                    } else if m.sees && ready {
                        m.phase = Phase::Burst;
                        let b = gun.burst;
                        m.burst = b[0] + (self.squad_roll() * f64::from(b[1] - b[0] + 1)) as u32;
                        m.next_shot = t;
                    } else if t > m.until + 1.3 {
                        m.peeks += 1;
                        self.squad_duck(&mut m);
                    }
                }
            }
            Phase::Burst => {
                m.vel = [0.0; 3];
                self.squad_point(&mut m, up, threat, dt);
                if t >= m.next_shot {
                    let rate = self.squad_gun(m.gun).rate.max(0.2);
                    self.squad_shot(g, n, &mut m, up);
                    m.next_shot = t + 1.0 / rate;
                    m.burst = m.burst.saturating_sub(1);
                }
                if m.burst == 0 {
                    m.peeks += 1;
                    if m.gun == Gun::Launcher {
                        m.loaded = t + self.squad_gun(Gun::Launcher).reload;
                    }
                    // Now and then a second burst without hiding.
                    if m.gun != Gun::Launcher && !struck && self.squad_roll() < 0.3 {
                        m.phase = Phase::Aim;
                        m.until = t + 0.35 + 0.4 * self.squad_roll();
                    } else {
                        self.squad_duck(&mut m);
                    }
                }
            }
            Phase::Duck => {
                m.pose = if m.cover.is_none_or(|c| c.low) {
                    Pose::Crouch
                } else {
                    Pose::Aim
                };
                if self.squad_step(&mut m, 3.2, dt) && t >= m.until {
                    if m.cover.is_none() {
                        // In the open: a few steps aside, or a cover after all.
                        self.squad_to_cover(g, n, &mut m, from, blocks, true);
                    } else {
                        m.phase = Phase::Hide;
                        m.until = t + self.squad_between(hide);
                    }
                }
            }
            Phase::Flee => {
                m.pose = Pose::Run;
                m.crate_of = None;
                let end = self.squad_step(&mut m, run * 1.05, dt);
                let far = self.squad_far_from_player(m.pos);
                if far > 330.0 || (end && far > 110.0) {
                    m.phase = Phase::Gone;
                } else if end {
                    let e = self.region.person.eyes;
                    let f = e.map_or(from, |e| self.region.geo.xz(e));
                    let u = [m.at[0] - f[0], m.at[1] - f[1]];
                    let l = u[0].hypot(u[1]).max(0.1);
                    m.path = vec![[m.at[0] + u[0] / l * 90.0, m.at[1] + u[1] / l * 90.0]];
                }
            }
            Phase::Board => {
                m.pose = Pose::Run;
                if self.squad_step(&mut m, run, dt) {
                    m.phase = Phase::Idle;
                    if let Some(i) = g.car {
                        let seat = m.home.unwrap_or(n);
                        let c = &self.region.fleet.cars[i];
                        let free = c
                            .seats
                            .get(seat)
                            .is_none_or(|s| s.is_empty() || *s == m.name);
                        let near = d2(m.at, self.squad_door(i, seat)) < 3.0;
                        if near && !c.wreck {
                            m.seat = Some(if free { seat } else { c.seats.len() + n });
                            m.phase = Phase::Seat;
                            m.crate_of = None;
                        }
                    }
                }
            }
            Phase::Loot => {
                let full = m.crate_of.is_some();
                m.pose = if full { Pose::Carry } else { Pose::Run };
                self.squad_step(&mut m, if full { 2.4 } else { run }, dt);
                if m.path.is_empty() && !full {
                    m.pose = Pose::Stand;
                }
                if struck && self.squad_roll() < 0.8 {
                    m.crate_of = None;
                    m.phase = Phase::Idle;
                }
            }
        }
        g.men[n] = m;
    }

    pub(super) fn squad_gun(&self, gun: Gun) -> super::GunDef {
        self.region
            .squads
            .cfg
            .guns
            .get(gun.key())
            .copied()
            .unwrap_or_default()
    }

    /// Choose a cover and run there; without one, aside in the open.
    fn squad_to_cover(
        &mut self,
        g: &Squad,
        n: usize,
        m: &mut Man,
        from: [f64; 2],
        blocks: &[Block],
        change: bool,
    ) {
        m.cover = self.squad_cover(g, n, m, from, blocks, change);
        let to = match m.cover {
            Some(c) => c.hide,
            None => {
                let away = [m.at[0] - from[0], m.at[1] - from[1]];
                let l = away[0].hypot(away[1]).max(0.1);
                let s = if self.squad_roll() < 0.5 { 1.0 } else { -1.0 };
                let d = 4.0 + 6.0 * self.squad_roll();
                // Aside, and back when he is too near.
                let b = if l < 30.0 { 5.0 } else { 0.0 };
                [
                    m.at[0] - away[1] / l * s * d + away[0] / l * b,
                    m.at[1] + away[0] / l * s * d + away[1] / l * b,
                ]
            }
        };
        m.path = walk(m.at, to, blocks);
        m.phase = Phase::Move;
        m.peeks = 0;
        m.bare = 0.0;
    }

    /// Down behind the cover, or low where he is.
    fn squad_duck(&mut self, m: &mut Man) {
        m.phase = Phase::Duck;
        m.until = self.t + 0.25;
        m.burst = 0;
        m.path = match m.cover {
            Some(c) if !c.low => vec![c.hide],
            _ => Vec::new(),
        };
    }

    /// Turn the body and the gun to a point.
    fn squad_point(&self, m: &mut Man, up: V3, at: V3, dt: f64) {
        let d = sub(at, mad(m.pos, up, m.eye() - 0.15));
        let xz = self.region.geo.xz(at);
        m.yaw = turn(m.yaw, yaw_to(m.at, xz), 7.0 * dt);
        let h = dot(d, up);
        let flat = (dot(d, d) - h * h).max(0.01).sqrt();
        m.pitch += (h.atan2(flat) - m.pitch) * (dt * 9.0).min(1.0);
    }

    /// How many may shoot at the player at the same time.
    fn squad_limit(&self) -> usize {
        if self.region.person.mode == 2 { 4 } else { 2 }
    }

    /// How much wider a shot at the player goes: the first ones at somebody
    /// new, at a runner, at one on his knee.
    fn squad_wide(&self, fresh: f64) -> f64 {
        let mut k = 1.0 + 0.9 * (-(self.t - fresh) * 0.35).exp();
        if len(self.region.squads.eye_v) > 3.0 {
            k *= 1.45;
        }
        if self.region.person.crouch {
            k *= 1.15;
        }
        k
    }

    /// One shot of a person's own gun.
    fn squad_shot(&mut self, g: &Squad, n: usize, m: &mut Man, up: V3) {
        let Some(foe) = m.foe else { return };
        let Some((at, vel)) = self.squad_foe(foe) else {
            m.burst = 0;
            return;
        };
        let gun = self.squad_gun(m.gun);
        let (e, _, s) = self.region.geo.axes(m.at[0], m.at[1]);
        let f = dir2(m.yaw);
        let fwd = norm(add(scale(e, f[0]), scale(s, f[1])));
        // The muzzle of the drawn rifle (models/gunman.glb): 1.38 m, kneeling 0.95.
        let high = if m.low() { 0.95 } else { 1.38 };
        let from = mad(mad(m.pos, up, high), fwd, 0.76);
        let time = dist(at, from) / gun.speed.max(1.0);
        let mut lead = mad(at, vel, time * 0.8);
        let mut spread = gun.spread;
        if foe == Foe::Player {
            lead = mad(lead, self.region.squads.eye_v, time * 0.7);
            spread *= self.squad_wide(m.fresh);
            // A rocket goes to a man's feet.
            if m.gun == Gun::Launcher && self.region.person.mode != 2 {
                lead = mad(lead, up, -0.9);
            }
        } else {
            spread *= 1.15;
        }
        let who = Shooter {
            by: m.name.clone(),
            side: g.side,
            player: false,
            skip: format!("squad:{}/{n}", g.id),
            gun: m.gun.bullet(),
            dmg: gun.dmg,
            range: gun.range,
            speed: gun.speed,
            radius: gun.radius,
            hostile: g.hostile,
        };
        self.squad_volley(from, sub(lead, from), spread, &who, gun.pellets, gun.fan);
    }

    // ----- crews -----

    /// Can the vehicle still drive?
    pub(super) fn squad_drives(&self, i: usize) -> bool {
        let c = &self.region.fleet.cars[i];
        let flat = c
            .parts
            .iter()
            .filter(|(k, v)| k.starts_with("wheel") && **v < 8)
            .count();
        !c.wreck && !c.hidden && c.part("motor") > 6 && c.part("battery") > 6 && flat < 2
    }

    fn squad_crew(
        &mut self,
        g: &mut Squad,
        i: usize,
        bodies: &[Body],
        blocks: &[Block],
        tokens: &mut usize,
        dt: f64,
    ) {
        let t = self.t;
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        let CarNums { ring, v, stand } = {
            let c = &self.region.squads.cfg.car;
            CarNums {
                ring: c.ring,
                v: c.v,
                stand: c.stand,
            }
        };
        let theirs = |k: usize, w: &World| {
            w.region.fleet.cars[i]
                .seats
                .get(k)
                .is_some_and(|s| s == "player")
        };
        // Somebody takes the free gun (not the one the player got up from).
        if d.turret.is_some()
            && !g.keep
            && g.seated(1).is_none()
            && !theirs(1, self)
            && let Some(n) = g
                .men
                .iter()
                .position(|m| m.fights() && m.seat.is_some_and(|s| s > 1))
        {
            g.men[n].seat = Some(1);
            g.men[n].until = t + 1.2;
        }
        if let Some(n) = g.seated(1)
            && d.turret.is_some()
        {
            self.squad_gunner(g, n, i, bodies, tokens, dt);
        }
        if let Some(n) = g.seated(0) {
            self.squad_watch(g, n, i, bodies);
        }
        if theirs(0, self) || g.keep {
            return;
        }
        if !self.squad_drives(i) || g.seated(0).is_none() {
            self.fleet_halt(i, true);
            // They leave a vehicle that stands under fire.
            let hot = g.state == "fight" || g.state == "flee";
            if hot && self.region.fleet.cars[i].v < 0.6 {
                let hull = self.region.fleet.cars[i].hull * 100 / d.hull.max(1);
                for n in 0..g.men.len() {
                    let m = &g.men[n];
                    let gunner = m.seat == Some(1) && hull > 35 && d.turret.is_some();
                    if m.fights() && m.seat.is_some() && !gunner {
                        self.squad_out(g, n);
                    }
                }
            }
            return;
        }
        if g.state != "fight" {
            return;
        }
        let Some(foe) = g
            .men
            .iter()
            .filter(|m| m.fights())
            .find_map(|m| m.foe.map(|f| (f, m.seen_at)))
        else {
            return;
        };
        let at = self.squad_foe(foe.0).map_or(foe.1, |x| x.0);
        let f = self.region.geo.xz(at);
        let (here, yaw) = self.fleet_at(i);
        let far = d2(here, f);
        let h = dir2(yaw);
        if self.region.fleet.cars[i].kind != "buggy" {
            // Armour comes to its distance, stops, lets its people out.
            if far > stand + 16.0 && t >= g.wheel.plan {
                g.wheel.plan = t + 3.0;
                let u = [(f[0] - here[0]) / far, (f[1] - here[1]) / far];
                let mut pts = Vec::new();
                if h[0] * u[0] + h[1] * u[1] < 0.8 {
                    pts.push([here[0] + h[0] * 9.0, here[1] + h[1] * 9.0]);
                }
                for k in 1..=4 {
                    let s = (far - stand) * f64::from(k) / 4.0;
                    pts.push([here[0] + u[0] * s, here[1] + u[1] * s]);
                }
                let pts = self.squad_clear_way(pts, blocks);
                self.fleet_go(i, &pts, v);
            } else if far <= stand + 4.0 {
                self.fleet_halt(i, true);
            }
            if self.region.fleet.cars[i].v < 0.7 && far < stand + 60.0 {
                for n in 0..g.men.len() {
                    if g.men[n].fights() && g.men[n].seat.is_some_and(|s| s > 1) {
                        self.squad_out(g, n);
                    }
                }
            }
            return;
        }
        // A buggy never stands: round the enemy, never the same circle.
        if self.region.fleet.cars[i].v < 0.4 {
            g.wheel.stuck += dt;
        } else {
            g.wheel.stuck = 0.0;
        }
        let left = self.fleet_left(i);
        if t < g.wheel.plan && left.is_some_and(|l| l > 16.0) && g.wheel.stuck < 2.5 {
            return;
        }
        g.wheel.plan = t + 4.0 + 2.5 * self.squad_roll();
        g.wheel.ring = self.squad_between(ring);
        // Somebody stands before its nose: it backs up and goes another way.
        let back = if g.wheel.stuck > 2.5 { 6.0 } else { 0.0 };
        let here = [here[0] - h[0] * back, here[1] - h[1] * back];
        let far = d2(here, f);
        let rel = [here[0] - f[0], here[1] - f[1]];
        let round = rel[0] * h[1] - rel[1] * h[0];
        if g.wheel.stuck > 2.5 {
            g.wheel.dir = -g.wheel.dir;
            g.wheel.stuck = 0.0;
        } else if round.abs() > 0.2 * far {
            g.wheel.dir = round.signum();
        }
        let on = if back > 0.0 { 3.0 } else { 9.0 };
        let mut pts = vec![[here[0] + h[0] * on, here[1] + h[1] * on]];
        let mut a = rel[1].atan2(rel[0]);
        let mut r = far;
        for _ in 0..10 {
            r += (g.wheel.ring - r).clamp(-9.0, 9.0);
            a += g.wheel.dir * 13.0 / r.max(16.0);
            pts.push([f[0] + a.cos() * r, f[1] + a.sin() * r]);
        }
        let pts = self.squad_clear_way(pts, blocks);
        // From far they come fast.
        let v = if far > 95.0 {
            self.region.squads.cfg.car.chase_v
        } else {
            v * (0.9 + 0.35 * self.squad_roll())
        };
        self.fleet_go_back(i, &pts, v, back);
    }

    /// Push the points of a vehicle's way out of the rocks.
    pub(super) fn squad_clear_way(
        &self,
        mut pts: Vec<[f64; 2]>,
        blocks: &[Block],
    ) -> Vec<[f64; 2]> {
        for p in pts.iter_mut() {
            for _ in 0..3 {
                let Some(b) = blocks
                    .iter()
                    .filter(|b| b.top > 0.4)
                    .find(|b| d2(b.c, *p) < b.h[0].max(b.h[1]) + 2.6)
                else {
                    break;
                };
                let u = [p[0] - b.c[0], p[1] - b.c[1]];
                let l = u[0].hypot(u[1]).max(0.2);
                let r = b.h[0].max(b.h[1]) + 3.0;
                *p = [b.c[0] + u[0] / l * r, b.c[1] + u[1] / l * r];
            }
        }
        pts
    }

    /// A rider without a gun looks for enemies.
    fn squad_watch(&mut self, g: &mut Squad, n: usize, i: usize, bodies: &[Body]) {
        if self.t < g.men[n].next_look {
            return;
        }
        let c = &self.region.fleet.cars[i];
        let (eye, skip) = (mad(c.pos, c.up(), 2.1), format!("car:{}", c.id));
        let m = g.men[n].clone();
        let pick = self.squad_pick(g, &m, eye, &skip, bodies, true);
        self.squad_notice(g, n, pick);
    }

    /// What a look of a rider brings.
    fn squad_notice(&mut self, g: &mut Squad, n: usize, pick: Option<(Body, bool)>) {
        let t = self.t;
        let memory = self.region.squads.cfg.men.memory;
        let next = t + 0.3 + 0.15 * self.squad_roll();
        let alarm = g.alarm_t;
        let m = &mut g.men[n];
        m.next_look = next;
        match pick {
            Some((b, seen)) => {
                if m.foe != Some(b.foe) {
                    m.foe = Some(b.foe);
                    m.fresh = t;
                }
                m.sees = seen;
                if seen {
                    m.seen_t = t;
                    m.seen_at = b.at;
                    g.alarm_t = t;
                    g.alarm_at = b.at;
                } else if m.seen_at == [0.0; 3] {
                    m.seen_at = b.at;
                }
            }
            None => {
                m.sees = false;
                if t - m.seen_t > memory && t - alarm > memory {
                    m.foe = None;
                }
            }
        }
    }

    /// The gunner of a vehicle: turns the turret, leads, fires bursts.
    fn squad_gunner(
        &mut self,
        g: &mut Squad,
        n: usize,
        i: usize,
        bodies: &[Body],
        tokens: &mut usize,
        dt: f64,
    ) {
        let t = self.t;
        let Some((muzzle, ahead)) = self.squad_muzzle(i) else {
            return;
        };
        if t >= g.men[n].next_look {
            let c = &self.region.fleet.cars[i];
            let skip = format!("car:{}", c.id);
            let eye = mad(muzzle, c.up(), 0.25);
            let m = g.men[n].clone();
            let pick = self.squad_pick(g, &m, eye, &skip, bodies, true);
            self.squad_notice(g, n, pick);
        }
        let ai = self.region.squads.cfg.turret;
        let m = &g.men[n];
        let Some((at, vel)) = m.foe.and_then(|f| self.squad_foe(f)) else {
            // Nobody: along the way.
            let f = self.region.fleet.cars[i].fwd();
            self.squad_aim_turret(i, f, dt * 0.35);
            return;
        };
        let by = m.name.clone();
        let Some(mut who) = self.squad_turret(i, &by, g.side) else {
            return;
        };
        who.hostile = g.hostile;
        let far = dist(at, muzzle);
        let aim = mad(at, vel, far / who.speed.max(1.0) * ai.lead);
        let left = self.squad_aim_turret(i, sub(aim, muzzle), dt);
        let c = &self.region.fleet.cars[i];
        let (heat, next, own) = (c.heat, c.next_shot, len(c.vel));
        if g.men[n].burst == 0 {
            if t < g.men[n].until || !g.men[n].sees || left > 0.12 || far > who.range {
                return;
            }
            // At a man on foot in his turn, like the others.
            if g.men[n].foe == Some(Foe::Player) {
                if *tokens >= self.squad_limit() {
                    return;
                }
                *tokens += 1;
            }
            let b = ai.burst;
            g.men[n].burst = b[0] + (self.squad_roll() * f64::from(b[1] - b[0] + 1)) as u32;
        }
        if t < next || left > 0.09 {
            return;
        }
        // Along the barrel, nearly at the point.
        let dir = norm(add(scale(ahead, 0.25), scale(norm(sub(aim, muzzle)), 0.75)));
        let shake = 1.0 + (own / 14.0).min(1.0) * 0.8;
        let foot = g.men[n].foe == Some(Foe::Player) && self.region.person.mode != 2;
        let wide = if foot {
            ai.foot.max(1.0) * self.squad_wide(g.men[n].fresh)
        } else {
            1.0
        };
        self.squad_fire(muzzle, dir, ai.spread * shake * wide, &who);
        let td = self
            .fleet_def(i)
            .and_then(|d| d.turret.clone())
            .unwrap_or_default();
        let c = &mut self.region.fleet.cars[i];
        c.next_shot = t + 1.0 / td.rate.max(0.2);
        c.heat += td.heat;
        c.shots += 1;
        let hot = heat > 85.0;
        let rest = self.squad_between(ai.pause);
        let m = &mut g.men[n];
        m.burst = if hot { 0 } else { m.burst.saturating_sub(1) };
        if m.burst == 0 {
            m.until = t + rest + if hot { 1.5 } else { 0.0 };
        }
    }

    // ----- orders -----

    /// A way along the roads between two district points: the lane's points.
    pub(super) fn squad_way(&self, from: [f64; 2], to: [f64; 2]) -> Vec<[f64; 2]> {
        let roads = &self.region.roads;
        let (Some((ra, sa, _)), Some((rb, sb, _))) =
            (roads.nearest(from[0], from[1]), roads.nearest(to[0], to[1]))
        else {
            return vec![to];
        };
        if d2(from, to) < 90.0 {
            return vec![to];
        }
        let mut best: Option<Route> = None;
        if ra == rb {
            best = Some(Route {
                legs: vec![Leg {
                    road: ra,
                    from: sa,
                    to: sb,
                }],
                len: (sa - sb).abs(),
            });
        } else {
            let (a, b) = (&roads.list[ra], &roads.list[rb]);
            for (na, ea) in [(&a.a, 0.0), (&a.b, a.len)] {
                for (nb, eb) in [(&b.a, 0.0), (&b.b, b.len)] {
                    let mid = if na == nb {
                        Some(Route::default())
                    } else {
                        roads.route(na, nb)
                    };
                    let Some(mid) = mid else { continue };
                    let len = (sa - ea).abs() + mid.len + (sb - eb).abs();
                    if best.as_ref().is_some_and(|x| x.len <= len) {
                        continue;
                    }
                    let mut legs = vec![Leg {
                        road: ra,
                        from: sa,
                        to: ea,
                    }];
                    legs.extend(mid.legs);
                    legs.push(Leg {
                        road: rb,
                        from: eb,
                        to: sb,
                    });
                    legs.retain(|l| (l.to - l.from).abs() > 1.0);
                    let len = legs.iter().map(|l| (l.to - l.from).abs()).sum();
                    best = Some(Route { legs, len });
                }
            }
        }
        let Some(r) = best.filter(|r| !r.legs.is_empty()) else {
            return vec![to];
        };
        let mut out = roads.lane(&r);
        // The last points off the road, straight.
        if out.last().is_none_or(|p| d2(*p, to) > 6.0) {
            out.push(to);
        }
        out
    }

    /// What a group does when nobody fights it.
    pub(super) fn squad_orders(&mut self, g: &mut Squad) {
        // A crew that the convoy leads takes no orders of its own.
        if g.keep {
            return;
        }
        let t = self.t;
        let car = g.car.filter(|i| self.squad_drives(*i));
        let fled = g.state == "flee";
        // People on foot go back to their vehicle first.
        let moves = fled || !matches!(g.order, SquadOrder::Hold);
        if let Some(i) = car {
            let calm = fled || t - g.since > 3.0;
            let (at, _) = self.fleet_at(i);
            let far = self.squad_far_from_player(self.region.fleet.cars[i].pos)
                > self.region.squads.cfg.raids.near;
            let mut waits = false;
            for n in 0..g.men.len() {
                let m = &g.men[n];
                if !m.fights() || m.seat.is_some() || !moves || !calm {
                    continue;
                }
                let seat = m.home.unwrap_or(n);
                if far {
                    let m = &mut g.men[n];
                    m.seat = Some(seat);
                    m.phase = Phase::Seat;
                    continue;
                }
                if d2(m.at, at) > 95.0 {
                    if fled && m.phase != Phase::Flee {
                        self.squad_run_away(&mut g.men[n], g.alarm_at);
                    }
                    continue;
                }
                waits = true;
                if m.phase != Phase::Board {
                    let to = self.squad_door(i, seat);
                    let own = self.squad_blocks(at, 60.0);
                    let m = &mut g.men[n];
                    m.path = walk(m.at, to, &own);
                    m.phase = Phase::Board;
                    m.cover = None;
                }
            }
            if waits && t - g.since < 26.0 {
                self.fleet_halt(i, true);
                return;
            }
            // The wheel must have a driver.
            if g.seated(0).is_none() && self.region.fleet.cars[i].driver() != "player" {
                let n = (0..g.men.len())
                    .rev()
                    .find(|n| g.men[*n].fights() && g.men[*n].seat.is_some());
                match n {
                    Some(n) => g.men[n].seat = Some(0),
                    None => return,
                }
            }
        } else if fled {
            self.squad_scatter_men(g);
            return;
        }
        if g.car.is_some() && car.is_none() {
            return;
        }
        match g.order.clone() {
            SquadOrder::Hold => {
                if !g.sent {
                    g.sent = true;
                    if let Some(i) = car {
                        self.fleet_halt(i, true);
                    }
                }
            }
            SquadOrder::Go(pts, v) => {
                if g.sent {
                    return;
                }
                g.sent = true;
                match car {
                    Some(i) => self.fleet_go(i, &pts, v),
                    None => {
                        for (n, m) in g.men.iter_mut().enumerate() {
                            let (a, b) = ((n % 3) as f64 * 1.4 - 1.4, (n / 3) as f64 * 1.3);
                            m.path = pts.iter().map(|p| [p[0] + a, p[1] + b]).collect();
                        }
                    }
                }
            }
            SquadOrder::Chase => self.squad_chase(g, car),
            SquadOrder::Leave => self.squad_leave(g, car),
        }
    }

    /// Without a vehicle they run; the last one near the enemy gives up.
    fn squad_scatter_men(&mut self, g: &mut Squad) {
        for n in 0..g.men.len() {
            if g.men[n].seat.is_some() && g.men[n].fights() {
                self.squad_out(g, n);
            }
        }
        let last = g.alive() == 1;
        for n in 0..g.men.len() {
            let m = &g.men[n];
            if !m.fights() || m.phase == Phase::Flee {
                continue;
            }
            let near = self.squad_player().is_some_and(|e| dist(e, m.pos) < 34.0);
            if last && near && g.hostile {
                let m = &mut g.men[n];
                m.phase = Phase::GiveUp;
                m.pose = Pose::GiveUp;
                m.path.clear();
                let (id, name) = (g.id.clone(), m.name.clone());
                self.fact("squad_give_up", json!({"group": id, "n": n, "name": name}));
            } else {
                self.squad_run_away(&mut g.men[n], g.alarm_at);
            }
        }
    }

    fn squad_run_away(&mut self, m: &mut Man, from: V3) {
        let f = self.region.geo.xz(from);
        let u = [m.at[0] - f[0], m.at[1] - f[1]];
        let l = u[0].hypot(u[1]).max(0.1);
        let (s, c) = ((self.squad_roll() - 0.5) * 0.9).sin_cos();
        let u = [(u[0] * c - u[1] * s) / l, (u[0] * s + u[1] * c) / l];
        let to = [m.at[0] + u[0] * 170.0, m.at[1] + u[1] * 170.0];
        let blocks = self.squad_blocks(m.at, 60.0);
        m.path = walk(m.at, to, &blocks);
        m.phase = Phase::Flee;
        m.cover = None;
        m.foe = None;
    }

    /// After the player: along the roads from far, straight when near.
    fn squad_chase(&mut self, g: &mut Squad, car: Option<usize>) {
        let t = self.t;
        let Some(e) = self.region.person.eyes else {
            return;
        };
        let to = self.region.geo.xz(e);
        let v = self.region.squads.cfg.car.chase_v;
        let Some(i) = car else {
            let plan = t >= g.wheel.plan;
            for n in 0..g.men.len() {
                let m = &g.men[n];
                if !m.fights() || m.foe.is_some() || d2(m.at, to) < 6.0 {
                    continue;
                }
                if m.path.is_empty() || plan {
                    let b = self.squad_blocks(m.at, 40.0);
                    let m = &mut g.men[n];
                    m.path = walk(m.at, to, &b);
                }
            }
            if plan {
                g.wheel.plan = t + 1.5;
            }
            return;
        };
        let (at, _) = self.fleet_at(i);
        let far = d2(at, to);
        if far < 15.0 {
            self.fleet_halt(i, true);
            return;
        }
        if t < g.wheel.plan {
            return;
        }
        g.wheel.plan = t + if far > 250.0 { 6.0 } else { 1.6 };
        let u = [(to[0] - at[0]) / far, (to[1] - at[1]) / far];
        let end = [to[0] - u[0] * 11.0, to[1] - u[1] * 11.0];
        let pts = if far > 160.0 {
            self.squad_way(at, end)
        } else {
            let mid = [(at[0] + end[0]) * 0.5, (at[1] + end[1]) * 0.5];
            vec![mid, end]
        };
        self.squad_send(i, pts, v);
    }

    /// Send a vehicle along points that may begin behind it: it turns round
    /// in a loop first (it cannot reverse).
    pub(super) fn squad_send(&mut self, i: usize, mut pts: Vec<[f64; 2]>, v: f64) {
        let (at, yaw) = self.fleet_at(i);
        let Some(first) = pts.iter().find(|p| d2(**p, at) > 12.0).copied() else {
            return;
        };
        let far = d2(first, at).max(0.1);
        let u = [(first[0] - at[0]) / far, (first[1] - at[1]) / far];
        let h = dir2(yaw);
        if h[0] * u[0] + h[1] * u[1] < 0.35 {
            let r = [-h[1], h[0]];
            let s = if r[0] * u[0] + r[1] * u[1] >= 0.0 {
                1.0
            } else {
                -1.0
            };
            let q = |f: f64, a: f64| {
                [
                    at[0] + h[0] * f + r[0] * s * a,
                    at[1] + h[1] * f + r[1] * s * a,
                ]
            };
            pts.retain(|p| d2(*p, at) > 26.0);
            let mut turn = vec![q(8.0, 1.5), q(13.0, 8.0), q(9.0, 15.5), q(0.0, 18.0)];
            turn.append(&mut pts);
            pts = turn;
        }
        self.fleet_go(i, &pts, v);
    }

    /// Away, and out of the world when nobody can see it.
    fn squad_leave(&mut self, g: &mut Squad, car: Option<usize>) {
        let t = self.t;
        let Some(i) = car else {
            self.squad_scatter_men(g);
            return;
        };
        if !g.sent {
            g.sent = true;
            g.lost_t = t;
            let (at, _) = self.fleet_at(i);
            let v = self.region.squads.cfg.car.flee_v;
            let home = if g.side == Side::Rust {
                [3265.0, 6715.0]
            } else {
                self.region
                    .data
                    .node("garrison")
                    .map_or([650.0, 5180.0], |n| n.gate)
            };
            let mut pts = self.squad_way(at, home);
            if g.side == Side::Rust {
                // First straight away from the enemy, then the road.
                let f = self.region.geo.xz(g.alarm_at);
                let u = [at[0] - f[0], at[1] - f[1]];
                let l = u[0].hypot(u[1]);
                if l > 1.0 && l < 400.0 {
                    let q = |s: f64| [at[0] + u[0] / l * s, at[1] + u[1] / l * s];
                    let mut first = vec![q(40.0), q(110.0), q(190.0), q(290.0)];
                    pts.retain(|p| d2(*p, f) > l + 330.0);
                    first.append(&mut pts);
                    pts = first;
                }
            }
            self.squad_send(i, pts, v);
            return;
        }
        let far = self.squad_far_from_player(self.region.fleet.cars[i].pos);
        let arrived = self.fleet_left(i).is_none();
        if far > 620.0 || (far > 260.0 && (arrived || t - g.lost_t > 40.0)) {
            for m in g.men.iter_mut().filter(|m| m.fights()) {
                m.phase = Phase::Gone;
            }
            self.squad_free_car(i);
            g.car = None;
        } else if arrived {
            g.sent = false;
        }
    }
}

struct CarNums {
    ring: [f64; 2],
    v: f64,
    stand: f64,
}
