//! Throwables: a smoke canister, a fragmentation grenade, a flash.
//!
//! The lever goes when the player lets go of the thing, or earlier while it
//! is still in the hand (`arms_cook`): then the fuse runs, and it does not
//! ask whose hand it is. The flight is counted at once, the same for the
//! preview and for the throw: a stone's arc at the gravity of the place, off
//! walls and floors with a part of its speed. A smoke canister opens where it
//! first touches something.
//!
//! - **smoke** stands for half a minute: nobody sees through it, the squads,
//!   the gunmen, the guards and the player alike ([`World::smoke_between`]);
//! - **fragments** hurt by the distance; a wall between shields;
//! - **the flash** takes the sight for a few seconds: who is struck does not
//!   fire. The player is a body like the others.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, add, dist, dot, len, mad, norm, scale, sub};
use super::super::super::terrain::{MOON_CENTER, R_M};
use super::super::local3;
use super::super::person::{TLoc, Thing};
use super::ThrowKind;
use serde::Serialize;
use serde_json::{Value, json};

/// Steps of a flight, seconds; what a thing leaves of a wall.
const DT: f64 = 1.0 / 24.0;
const SKIN: f64 = 0.05;
/// A smoke canister that touched something opens after this.
const OPEN_S: f64 = 0.35;
/// The longest flight that is counted.
const LONG_S: f64 = 12.0;
/// So much smoke on the line of sight hides, metres.
const THICK: f64 = 1.4;
/// The last seconds of a cloud, when it hides no more.
const THIN_S: f64 = 4.0;

/// Something in the air or on the ground with its fuse running.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Thrown {
    pub id: u64,
    pub kind: String,
    pub t0: f64,
    /// When it goes off, and where.
    pub boom: f64,
    pub at: V3,
    pub from: V3,
}

/// A cloud of smoke: it grows to `r` in `grow` seconds and thins at the end.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Cloud {
    pub id: u64,
    pub at: V3,
    pub r: f64,
    pub t0: f64,
    pub t1: f64,
    pub grow: f64,
}

impl Cloud {
    /// Its radius now, as far as it hides.
    pub fn now(&self, t: f64) -> f64 {
        if t < self.t0 || t > self.t1 - THIN_S {
            return 0.0;
        }
        let k = ((t - self.t0) / self.grow.max(0.01)).clamp(0.0, 1.0);
        self.r * (1.0 - (1.0 - k) * (1.0 - k))
    }
}

/// The player's eyes after a flash.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Stun {
    pub t0: f64,
    pub until: f64,
    /// 0…1.
    pub k: f64,
    pub at: V3,
}

/// Where a thrown thing goes.
#[derive(Clone, Debug, Default)]
pub struct Flight {
    pub path: Vec<V3>,
    /// Seconds from the throw to the burst.
    pub boom: f64,
    pub at: V3,
}

impl World {
    /// Smoke between two points: does it hide one from the other?
    pub(crate) fn smoke_between(&self, a: V3, b: V3) -> bool {
        let clouds = &self.region.arms.clouds;
        if clouds.is_empty() {
            return false;
        }
        let l = dist(a, b);
        if l < 0.8 {
            return false;
        }
        let d = scale(sub(b, a), 1.0 / l);
        let sum: f64 = clouds
            .iter()
            .map(|c| {
                let r = c.now(self.t) * 0.92;
                let m = sub(a, c.at);
                let (p, q) = (dot(m, d), dot(m, m) - r * r);
                let disc = p * p - q;
                if r <= 0.0 || disc <= 0.0 {
                    return 0.0;
                }
                let s = disc.sqrt();
                ((-p + s).min(l) - (-p - s).max(0.0)).max(0.0)
            })
            .sum();
        sum > THICK
    }

    /// The flight of a thing let go at `x` with the speed `v`; `fuse` seconds
    /// are left, `touch`: it opens where it first touches something.
    fn throw_flight(&self, x: V3, v: V3, fuse: f64, touch: bool) -> Flight {
        let d = &self.region.arms.data.throws;
        let (mut x, mut v) = (x, v);
        let near = dist(x, MOON_CENTER) < R_M + 50_000.0;
        let up = self.surface_under(x, 0.1).up;
        let grav = if near { 1.62 } else { 9.81 };
        let mut out = Flight {
            path: vec![x],
            ..Flight::default()
        };
        let mut boom = if touch { LONG_S } else { fuse.min(LONG_S) };
        let (mut t, mut rest) = (0.0, false);
        while t + 1e-9 < boom {
            t += DT;
            if !rest {
                v = mad(v, up, -grav * DT);
                let mut left = len(v) * DT;
                for _ in 0..3 {
                    let dir = norm(v);
                    let Some((far, n)) = self.wall_ray(x, dir, left + SKIN) else {
                        x = mad(x, dir, left);
                        break;
                    };
                    // Up to the wall, then off it.
                    let go = (far - SKIN).max(0.0);
                    x = mad(x, dir, go);
                    left -= go;
                    let vn = dot(v, n);
                    let side = sub(v, scale(n, vn));
                    v = add(scale(side, 1.0 - d.drag * 0.5), scale(n, -vn * d.bounce));
                    if touch && boom > t + OPEN_S {
                        boom = t + OPEN_S;
                    }
                    if len(v) < 0.55 && dot(n, up) > 0.6 {
                        rest = true;
                        break;
                    }
                    if left <= 1e-4 {
                        break;
                    }
                }
            }
            out.path.push(x);
        }
        out.boom = boom;
        out.at = x;
        out
    }

    /// The thing in the hand that can be thrown, and its kind's numbers.
    fn throw_in_hand(&self) -> Res<(Thing, ThrowKind)> {
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        let k = self.region.arms.data.throws.kinds.get(&t.kind).cloned();
        k.map(|k| (t, k)).ok_or_else(|| "это не граната".into())
    }

    /// The hand's point and speed of an act, held to what an arm can do.
    fn throw_from(&self, a: &Value) -> Res<(V3, V3)> {
        let p = self.actor_pos(a)?;
        let mut v = local3(&a["vel"]).ok_or("нет vel")?;
        let l = len(v);
        if l < 0.1 {
            return Err("нет направления".into());
        }
        let [lo, hi] = self.region.arms.data.throws.speed;
        v = scale(v, l.clamp(lo.min(l), hi + 2.0) / l);
        let mut x = local3(&a["pos"])
            .filter(|q| dist(*q, p) < 1.2)
            .unwrap_or_else(|| mad(p, norm(v), 0.4));
        // Never from behind a wall that the hand cannot reach through.
        if let Some((far, _)) = self.wall_ray(p, norm(sub(x, p)), dist(x, p)) {
            x = mad(p, norm(sub(x, p)), (far - SKIN).max(0.0));
        }
        Ok((x, v))
    }

    fn throw_left(&self, id: &str, k: &ThrowKind) -> f64 {
        match &self.region.arms.cook {
            Some((x, t)) if x == id => (k.fuse - (self.t - t)).max(0.0),
            _ => k.fuse,
        }
    }

    // ----- acts -----

    /// `arms_aim {vel, pos}`: where the thing in the hand would go off if it
    /// were let go now. Nothing happens; the page draws the point.
    pub(super) fn a_arms_aim(&mut self, a: &Value) -> Res<Value> {
        let (t, k) = self.throw_in_hand()?;
        let (x, v) = self.throw_from(a)?;
        let left = self.throw_left(&t.id, &k);
        let f = self.throw_flight(x, v, left, t.kind == "smoke");
        let step = (f.path.len() / 14).max(1);
        let some: Vec<V3> = f.path.iter().copied().step_by(step).collect();
        Ok(
            json!({"at": f.at, "boom_s": f.boom, "path": some, "r": k.r, "left": left,
                  "ground": self.surface_under(f.at, 0.2).pos}),
        )
    }

    /// `arms_cook {}`: the lever goes while the thing is still in the hand.
    pub(super) fn a_arms_cook(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let (t, k) = self.throw_in_hand()?;
        if t.kind == "smoke" {
            return Err("дымовая откроется там, куда упадёт".into());
        }
        if self.region.arms.unpaid.contains_key(&t.id) {
            return Err("сначала оплатите".into());
        }
        if self.region.arms.cook.is_none() {
            self.region.arms.cook = Some((t.id.clone(), self.t));
            self.fact("arms_cook", json!({"thing": t.id, "s": k.fuse}));
        }
        Ok(json!({"left": self.throw_left(&t.id, &k)}))
    }

    /// `arms_throw {vel, pos}`: let it go. Answers the way it goes (`path`
    /// every `dt` seconds) and when and where it goes off.
    pub(super) fn a_arms_throw(&mut self, a: &Value) -> Res<Value> {
        let (t, k) = self.throw_in_hand()?;
        if self.region.arms.flying.len() >= self.region.arms.data.throws.max {
            return Err("подождите: брошенное ещё не сработало".into());
        }
        if self.region.arms.unpaid.contains_key(&t.id) {
            return Err("сначала оплатите".into());
        }
        let (x, v) = self.throw_from(a)?;
        let left = self.throw_left(&t.id, &k);
        let f = self.throw_flight(x, v, left, t.kind == "smoke");
        self.region.arms.cook = None;
        self.thing_gone(&t.id, "брошено");
        self.region.arms.next += 1;
        let id = self.region.arms.next;
        self.region.arms.flying.push(Thrown {
            id,
            kind: t.kind.clone(),
            t0: self.t,
            boom: self.t + f.boom,
            at: f.at,
            from: x,
        });
        self.fact(
            "arms_thrown",
            json!({"id": id, "kind": t.kind, "from": x, "at": f.at, "boom_s": f.boom}),
        );
        Ok(
            json!({"id": id, "kind": t.kind, "path": f.path, "dt": DT, "boom_s": f.boom, "at": f.at}),
        )
    }

    // ----- the clock -----

    pub(super) fn throws_tick(&mut self, _dt: f64) {
        let now = self.t;
        self.region.arms.clouds.retain(|c| now < c.t1);
        if self
            .region
            .arms
            .stun
            .as_ref()
            .is_some_and(|s| now > s.until)
        {
            self.region.arms.stun = None;
        }
        // One whose lever went in the hand and was never let go.
        if let Some((id, t)) = self.region.arms.cook.clone() {
            let d = self.adata();
            let thing = self.thing(&id);
            let k = thing.as_ref().and_then(|x| d.throws.kinds.get(&x.kind));
            match (thing.as_ref(), k) {
                (Some(x), Some(k)) if now - t >= k.fuse => {
                    let at = match &x.loc {
                        TLoc::World { pos, .. } => *pos,
                        _ => self.hand_point().unwrap_or_default(),
                    };
                    self.region.arms.cook = None;
                    let kind = x.kind.clone();
                    self.thing_gone(&id, "сработала в руке");
                    self.throw_boom(&kind, at, at);
                }
                (Some(_), Some(_)) => {}
                _ => self.region.arms.cook = None,
            }
        }
        if self.region.arms.flying.is_empty() {
            return;
        }
        let list = std::mem::take(&mut self.region.arms.flying);
        let (due, left): (Vec<_>, Vec<_>) = list.into_iter().partition(|f| now >= f.boom);
        self.region.arms.flying = left;
        for f in due {
            self.throw_boom(&f.kind, f.at, f.from);
        }
    }

    /// A point in the player's hand.
    fn hand_point(&self) -> Option<V3> {
        let e = self.region.person.eyes?;
        let up = self.surface_under(e, 0.1).up;
        Some(mad(e, up, -0.35))
    }

    /// It goes off at `at`; `from` is where it was let go.
    pub(super) fn throw_boom(&mut self, kind: &str, at: V3, from: V3) {
        let d = self.adata();
        let Some(k) = d.throws.kinds.get(kind).cloned() else {
            return;
        };
        let up = self.surface_under(at, 0.2).up;
        let c = mad(at, up, 0.25);
        self.fact(
            "arms_boom",
            json!({"kind": kind, "at": at, "r": k.r, "up": up}),
        );
        match kind {
            "smoke" => {
                self.region.arms.next += 1;
                let id = self.region.arms.next;
                self.region.arms.clouds.push(Cloud {
                    id,
                    at: mad(at, up, 1.1),
                    r: k.r,
                    t0: self.t,
                    t1: self.t + k.s,
                    grow: k.grow,
                });
                return;
            }
            "stun" => self.flash_at(c, &k),
            _ => self.frag_at(c, &k),
        }
        if !self.forge_at_range(from, at) {
            self.shot_reported(
                at,
                if kind == "stun" {
                    "светошумовая граната"
                } else {
                    "взрыв гранаты"
                },
            );
        }
    }

    /// Is the way from a burst to a body free of walls?
    fn burst_reaches(&self, at: V3, body: V3) -> bool {
        // From the body, which is never inside a solid.
        let l = dist(at, body);
        l < 0.4
            || self
                .wall_ray(body, norm(sub(at, body)), (l - 0.3).max(0.05))
                .is_none()
    }

    /// People of the squads near a point: (target, the middle of the body,
    /// metres).
    fn squads_near(&self, at: V3, r: f64) -> Vec<(String, V3, f64)> {
        let mut out = Vec::new();
        for g in &self.region.squads.groups {
            for (n, m) in g.men.iter().enumerate() {
                if !m.up() || m.phase == super::super::squads::Phase::Gone {
                    continue;
                }
                let up = norm(sub(m.pos, MOON_CENTER));
                let c = mad(m.pos, up, m.tall() * 0.55);
                let l = dist(c, at);
                if l < r {
                    out.push((format!("squad:{}/{n}", g.id), c, l));
                }
            }
        }
        out
    }

    /// Gunmen of the outposts near a point: (outpost, gunman, middle, metres).
    fn gunmen_near(&self, at: V3, r: f64) -> Vec<(usize, usize, V3, f64)> {
        let mut out = Vec::new();
        for (i, o) in self.fight.outposts.iter().enumerate() {
            let Some(pl) = self.places.get(&o.place) else {
                continue;
            };
            if o.cleared || dist(pl.frame.origin, at) > 400.0 {
                continue;
            }
            for (k, n) in o.npcs.iter().enumerate() {
                if n.state == "down" {
                    continue;
                }
                let c = pl
                    .frame
                    .to_system(add(n.post, [0.0, n.height() * 0.55, 0.0]));
                let l = dist(c, at);
                if l < r {
                    out.push((i, k, c, l));
                }
            }
        }
        out
    }

    /// The player's own body: the chest, when it is on its feet.
    fn player_chest(&self) -> Option<V3> {
        if matches!(self.region.person.mode, 1 | 2) {
            return None;
        }
        let e = self.region.person.eyes?;
        let up = self.surface_under(e, 0.1).up;
        Some(mad(e, up, -0.35))
    }

    fn frag_at(&mut self, at: V3, k: &ThrowKind) {
        // Whole close by, a third of it at half the radius, nothing at its end.
        let hurt = |l: f64| {
            let x = (1.0 - (l - 1.2).max(0.0) / (k.r - 1.2)).clamp(0.0, 1.0);
            (k.dmg as f64 * x.powf(1.6)).round() as i64
        };
        for (target, c, l) in self.squads_near(at, k.r) {
            if self.burst_reaches(at, c) {
                self.region_hit(&target, hurt(l).max(1), c, "player");
            }
        }
        for (i, n, c, l) in self.gunmen_near(at, k.r) {
            if self.burst_reaches(at, c) {
                self.gunman_hit(i, n, hurt(l).max(1), c);
            }
        }
        for i in 0..self.region.fleet.cars.len() {
            let c = &self.region.fleet.cars[i];
            if c.hidden || c.wreck {
                continue;
            }
            let mid = mad(c.pos, c.up(), 0.9);
            let l = (dist(mid, at) - 1.6).max(0.0);
            if l < k.r * 0.6 && self.burst_reaches(at, mid) {
                let id = format!("car:{}", c.id);
                let dmg = (k.car as f64 * (1.0 - l / (k.r * 0.6))).round() as i64;
                self.region_hit(&id, dmg.max(1), at, "player");
            }
        }
        self.throw_people(at, k.r * 0.7);
        if let Some(c) = self.player_chest() {
            let l = dist(c, at);
            if l < k.r && self.burst_reaches(at, c) {
                self.hurt_player("своя граната", hurt(l).max(1), at);
            }
        }
    }

    fn flash_at(&mut self, at: V3, k: &ThrowKind) {
        let now = self.t;
        let long = |l: f64| k.s * (1.0 - 0.6 * l / k.r);
        let men: Vec<(String, f64)> = self
            .squads_near(at, k.r)
            .into_iter()
            .filter(|(_, c, _)| self.burst_reaches(at, *c) && !self.smoke_between(at, *c))
            .map(|(id, _, l)| (id, long(l)))
            .collect();
        for (id, s) in men {
            self.squad_stun(&id, now + s);
        }
        let gunmen: Vec<(usize, usize, f64)> = self
            .gunmen_near(at, k.r)
            .into_iter()
            .filter(|(_, _, c, _)| self.burst_reaches(at, *c))
            .map(|(i, n, _, l)| (i, n, long(l)))
            .collect();
        for (i, n, s) in gunmen {
            self.gunman_stun(i, n, s);
        }
        if let Some(c) = self.player_chest() {
            let l = dist(c, at);
            if l < k.r && self.burst_reaches(at, c) && !self.smoke_between(at, c) {
                let s = long(l);
                self.region.arms.stun = Some(Stun {
                    t0: now,
                    until: now + s,
                    k: 1.0 - 0.5 * l / k.r,
                    at,
                });
                self.fact("player_stun", json!({"s": s}));
            }
        }
    }

    /// People of a town near a burst are wounded: that is a crime of its own.
    fn throw_people(&mut self, at: V3, r: f64) {
        let mut found: Option<(String, String, String, V3)> = None;
        for (pid, pl) in &self.places.list {
            if dist(pl.frame.origin, at) > pl.radius.max(700.0) + r || pid == "raiders" {
                continue;
            }
            for s in &pl.spots {
                if !matches!(s["kind"].as_str(), Some("npc" | "guard")) {
                    continue;
                }
                let Some(q) = local3(&s["pos"]) else { continue };
                let c = pl.frame.to_system([q[0], q[1] + 1.0, q[2]]);
                if dist(c, at) < r && self.burst_reaches(at, c) {
                    let word = |k: &str| s[k].as_str().unwrap_or("").to_string();
                    found = Some((pid.clone(), word("id"), word("name"), c));
                }
            }
        }
        let Some((place, spot, name, c)) = found else {
            return;
        };
        self.fact(
            "person_hit",
            json!({"place": place, "spot": spot, "name": name, "at": c, "s": 60.0}),
        );
        if let Some((_, org)) = self.peopled(c) {
            self.law_crime("wound", &org, c, &format!("граната: ранен человек, {name}"));
        }
    }
}
