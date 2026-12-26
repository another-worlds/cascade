//! The guards of the inhabited places: a loudspeaker and a security drone
//! that answer a shooting (`impact.rs`), as Star Citizen's armistice zones
//! and their security do.
//!
//! - The first shot: the loudspeaker asks to put the weapon away, and a drone
//!   leaves a hatch that sees the shooter (in the ceiling or a wall nearby;
//!   under the open sky it comes down from above).
//! - It hovers in front of the shooter, warns, and counts [`WARN_S`] down.
//!   No shots until then: it watches for a while and flies home.
//! - A shot during the warning or after it: it fires, [`BOLT_DMG`] a bolt,
//!   every bolt shown for [`AIM_S`] before it leaves, until the shooting has
//!   stopped for [`CEASE_S`]. A death ends in a bed as any other (EX-4).
//! - It can be shot down; that is a crime too, and the next one comes, up to
//!   [`DRONES`].
//!
//! It follows by the player's own trail when a wall hides them, so it never
//! flies through one. Decided by the agent, Лёша не смотрел.
//!
//! The law calls it too ([`World::guard_called`], ADR 0094), for in the city and
//! on the stations it is the only hand of the law: a weapon that is not put
//! away, somebody who ran from a frame, a wanted face. Two warnings for a
//! weapon in the hand, then it fires until the weapon is gone.
use super::World;
use super::impact::Arms;
use super::math::{V3, add, cross, dist, dot, len, mad, norm, scale, sub};
use super::noise::{hash3, unit};
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::VecDeque;

/// The drone's ball for shots, its health.
pub const DRONE_R: f64 = 0.45;
pub const DRONE_HP: i64 = 75;
/// It leaves the hatch this long after the first shot, seconds.
pub const COME_S: f64 = 2.5;
/// The countdown of the warning.
pub const WARN_S: f64 = 6.0;
/// It fires until no shot was heard for this long.
pub const CEASE_S: f64 = 12.0;
/// It stops firing at a weapon in the hand when it has been away so long.
pub const AWAY_S: f64 = 2.5;
/// It watches this long after the warning, then flies home.
pub const WATCH_S: f64 = 14.0;
/// A bolt: damage, the aim shown before it, one every so often, speed.
pub const BOLT_DMG: i64 = 10;
pub const AIM_S: f64 = 0.7;
pub const AIM_LOCK_S: f64 = 0.25;
pub const EVERY_S: f64 = 1.5;
pub const BOLT_V: f64 = 42.0;
pub const HIT_R: f64 = 0.6;
/// The next drone comes this long after the last one fell; this many in all.
pub const NEXT_S: f64 = 7.0;
pub const DRONES: u32 = 3;
/// How it flies, m/s and m/s², and where it stays: ahead of the eyes, over them.
pub const SPEED: f64 = 13.0;
pub const ACCEL: f64 = 22.0;
pub const KEEP: f64 = 7.5;
pub const OVER: f64 = 1.9;

/// A security drone.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Drone {
    pub id: u64,
    /// The hatch it came from, and the way out of it.
    pub hatch: V3,
    pub hatch_n: V3,
    /// It came from the sky: there is no hatch to draw.
    pub sky: bool,
    pub pos: V3,
    pub vel: V3,
    /// Where it looks.
    pub dir: V3,
    pub health: i64,
    pub born: f64,
    pub down_t: Option<f64>,
    /// The point it aims at, and since when.
    pub aim: Option<V3>,
    pub aim_t: f64,
    pub next_shot: f64,
}

/// A drone's bolt in flight.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct DroneBolt {
    pub id: u64,
    pub from: V3,
    pub to: V3,
    pub t0: f64,
    pub t1: f64,
}

/// What the loudspeaker said last.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Said {
    pub n: u64,
    pub t: f64,
    pub a: String,
    pub b: String,
    pub tone: &'static str,
}

/// The guard of the place where the player shot.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Guard {
    pub place: String,
    /// "" (calm), "called", "come", "warn", "watch", "fire" or "home".
    pub state: &'static str,
    /// Why it came: `shot`, `weapon` in the hand, `search` (ran from a frame),
    /// `wanted`.
    pub why: &'static str,
    /// Warnings for a weapon in the hand that were not heard.
    pub strikes: u8,
    pub since: f64,
    pub deadline: f64,
    pub last_shot: f64,
    pub last_fire: f64,
    pub lost: u32,
    pub drones: Vec<Drone>,
    pub bolts: Vec<DroneBolt>,
    pub next: u64,
    pub said: Said,
    /// Since when the weapon is away.
    #[serde(skip)]
    pub away: Option<f64>,
    #[serde(skip)]
    pub trail: VecDeque<V3>,
    #[serde(skip)]
    pub deaths: u32,
}

impl World {
    fn guard_say(&mut self, a: &str, b: &str, tone: &'static str) {
        let s = &mut self.guard.said;
        s.n += 1;
        s.t = self.t;
        s.a = a.into();
        s.b = b.into();
        s.tone = tone;
        self.fact("guard_say", json!({"a": a, "b": b, "tone": tone}));
    }

    fn guard_state(&mut self, state: &'static str) {
        self.guard.state = state;
        self.guard.since = self.t;
        let place = self.guard.place.clone();
        self.fact("guard", json!({"place": place, "state": state}));
    }

    /// The player's shot was heard in an inhabited place.
    pub(crate) fn guard_heard(&mut self, place: &str, _at: V3) {
        let now = self.t;
        self.guard.last_shot = now;
        self.guard.why = "shot";
        match self.guard.state {
            "" => {
                self.guard_begins(place);
                self.guard_say(
                    "Охрана: здесь стрелять запрещено",
                    "уберите оружие · сюда идёт дрон",
                    "warn",
                );
            }
            "warn" | "watch" | "home" if !self.guard.drones.is_empty() => {
                self.guard_state("fire");
                self.guard_say(
                    "Охрана: открываю огонь",
                    "бросьте стрелять и отойдите",
                    "alarm",
                );
            }
            _ => {}
        }
    }

    fn guard_begins(&mut self, place: &str) {
        self.guard.place = place.into();
        self.guard.lost = 0;
        self.guard.strikes = 0;
        self.guard.deaths = self.fight.fighter.deaths;
        self.guard_state("called");
    }

    /// The law sends the guard of a place to the player: `weapon`, `search` or
    /// `wanted`. In a seat there is nobody to talk to.
    pub(crate) fn guard_called(&mut self, place: &str, why: &'static str) {
        if self.fight.body.is_none() {
            return;
        }
        let up = self.guard.drones.iter().any(|d| d.health > 0);
        match self.guard.state {
            "" => {
                self.guard.why = why;
                self.guard_begins(place);
                let (a, b) = match why {
                    "weapon" => ("Охрана: уберите оружие", "сюда идёт дрон"),
                    "search" => ("Охрана: вернитесь к рамке", "сюда идёт дрон"),
                    _ => ("Охрана: вы в розыске", "стойте на месте · сюда идёт дрон"),
                };
                self.guard_say(a, b, "warn");
            }
            // It is here already: it warns of this now.
            "watch" | "home" if up => {
                self.guard.why = why;
                self.guard_warns();
            }
            _ => {}
        }
    }

    /// It hovers before the player and says what it wants.
    fn guard_warns(&mut self) {
        let wanted = self.guard.why == "wanted";
        if wanted && self.region.law.level >= 3 {
            self.guard_state("fire");
            self.guard_say("Охрана: открываю огонь", "вас ищут за убийство", "alarm");
            return;
        }
        self.guard_state("warn");
        self.guard.deadline = self.t + WARN_S;
        let (a, b) = match self.guard.why {
            "weapon" => (
                "Охрана: уберите оружие",
                format!("на спину, в кобуру или в сумку · {WARN_S:.0} с"),
            ),
            "search" => ("Охрана: вы ушли с досмотра", "вернитесь к рамке".into()),
            "wanted" => (
                "Охрана: вы в розыске",
                "закройте записи: Tab — Допуск".into(),
            ),
            _ => (
                "Охрана: уберите оружие",
                format!("ещё выстрел — открою огонь · {WARN_S:.0} с"),
            ),
        };
        self.guard_say(a, &b, "alarm");
    }

    /// No drone, nobody was called (the debugger's starts).
    pub(crate) fn guard_calm(&mut self) {
        let (next, n) = (self.guard.next, self.guard.said.n);
        self.guard = Guard {
            next,
            since: self.t,
            said: Said {
                n,
                ..Said::default()
            },
            ..Guard::default()
        };
    }

    /// Is the line between two points of the world clear of walls?
    fn sees(&self, a: V3, b: V3) -> bool {
        let l = dist(a, b);
        l < 0.2 || self.wall_ray(a, norm(sub(b, a)), l - 0.1).is_none()
    }

    /// The way up for a body on its feet at a point.
    fn up_at(&self, p: V3) -> V3 {
        self.places
            .list
            .iter()
            .map(|(_, pl)| (dist(pl.frame.origin, p), pl.frame.y))
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .filter(|x| x.0 < 6_000.0)
            .map_or_else(|| norm(super::flight::gravity(p)).map(|x| -x), |x| x.1)
    }

    /// A hatch that sees the shooter: (point, the way out of it, from the sky).
    fn guard_hatch(&self, eye: V3) -> (V3, V3, bool) {
        let up = self.up_at(eye);
        let side = norm(cross(up, [0.31, 0.17, 0.94]));
        let fore = cross(side, up);
        let mut best: Option<(f64, V3, V3)> = None;
        let mut open = 0;
        for el in [38.0f64, 58.0, 76.0] {
            for k in 0..8 {
                let az = f64::from(k) * 45f64.to_radians();
                let h = add(scale(side, az.cos()), scale(fore, az.sin()));
                let e = el.to_radians();
                let d = add(scale(h, e.cos()), scale(up, e.sin()));
                match self.wall_ray(eye, d, 45.0) {
                    Some((t, n)) if t > 3.0 && dot(n, d) < -0.3 => {
                        let score = (t - 14.0).abs();
                        if best.is_none_or(|b| score < b.0) {
                            best = Some((score, mad(eye, d, t - 0.25), n));
                        }
                    }
                    Some(_) => {}
                    None => open += 1,
                }
            }
        }
        match best {
            Some((_, p, n)) if open < 20 => (p, n, false),
            _ => (
                add(eye, add(scale(up, 70.0), scale(fore, 45.0))),
                scale(up, -1.0),
                true,
            ),
        }
    }

    fn guard_launch(&mut self, eye: V3) {
        let now = self.t;
        let (hatch, n, sky) = self.guard_hatch(eye);
        self.guard.next += 1;
        let id = self.guard.next;
        self.guard.drones.push(Drone {
            id,
            hatch,
            hatch_n: n,
            sky,
            pos: hatch,
            vel: scale(n, 2.0),
            dir: n,
            health: DRONE_HP,
            born: now,
            down_t: None,
            aim: None,
            aim_t: 0.0,
            next_shot: now + 2.0,
        });
        self.fact("drone", json!({"drone": id, "from": hatch, "sky": sky}));
    }

    /// A drone was shot (`by` the player: a crime and the next one comes).
    pub(crate) fn drone_hit(&mut self, id: u64, dmg: i64, at: V3, by: &str) {
        let now = self.t;
        let Some(d) = self.guard.drones.iter_mut().find(|d| d.id == id) else {
            return;
        };
        d.health = (d.health - dmg).max(0);
        let (left, pos) = (d.health, d.pos);
        if left == 0 && d.down_t.is_none() {
            d.down_t = Some(now);
            d.aim = None;
            self.guard.lost += 1;
            self.fact("drone_down", json!({"drone": id, "at": pos}));
            if by == "player"
                && let Some((_, org)) = self.peopled(pos)
            {
                self.law_crime("damage", &org, pos, "сбит дрон охраны");
            }
        } else {
            self.fact("drone_hit", json!({"drone": id, "health": left, "at": at}));
        }
    }

    /// Where the drone should be: ahead of the eyes and over them, in a clear
    /// line, as close to where it is as it can.
    fn guard_spot(&self, eye: V3, from: V3) -> Option<V3> {
        let up = self.up_at(eye);
        let rel = sub(from, eye);
        let flat = sub(rel, scale(up, dot(rel, up)));
        let h = if len(flat) > 0.5 {
            norm(flat)
        } else {
            norm(cross(up, [0.31, 0.17, 0.94]))
        };
        let side = cross(up, h);
        for r in [KEEP, 5.0, 3.2] {
            for a in [
                0.0f64, 35.0, -35.0, 70.0, -70.0, 110.0, -110.0, 150.0, 180.0,
            ] {
                let (s, c) = a.to_radians().sin_cos();
                let d = add(scale(h, c), scale(side, s));
                let p = add(eye, add(scale(d, r), scale(up, OVER * (r / KEEP).max(0.6))));
                if self.sees(eye, p) && self.wall_ray(p, up, 0.6).is_none() {
                    return Some(p);
                }
            }
        }
        None
    }

    /// The guards for one frame of `dt` seconds.
    pub(crate) fn guard_tick(&mut self, dt: f64) {
        let now = self.t;
        if self.guard.state.is_empty() && self.guard.drones.is_empty() {
            return;
        }
        // Fallen ones lie a while, then are taken away.
        self.guard
            .drones
            .retain(|d| d.down_t.is_none_or(|t| now - t < 60.0));
        if self.guard.state.is_empty() {
            return;
        }
        let eye = self.fight.body;
        if let Some(e) = eye
            && self.guard.trail.back().is_none_or(|p| dist(*p, e) > 1.2)
        {
            self.guard.trail.push_back(e);
            if self.guard.trail.len() > 40 {
                self.guard.trail.pop_front();
            }
        }
        // The shooter is gone (dead, in a seat, far away): the guard goes home.
        let far = eye.is_none_or(|e| {
            self.places
                .get(&self.guard.place)
                .is_none_or(|p| dist(p.frame.origin, e) > 2_500.0)
        });
        let dead = self.fight.fighter.deaths != self.guard.deaths;
        let up_now = self.guard.drones.iter().any(|d| d.health > 0);
        let drawn = self.watch_drawn().is_some();
        self.guard.away = (!drawn).then(|| self.guard.away.unwrap_or(now));
        if dead || (far && now - self.guard.since > 8.0) {
            self.guard_over();
            return;
        }
        match self.guard.state {
            "called" => {
                if now - self.guard.since >= COME_S
                    && let Some(e) = eye
                {
                    self.guard_launch(e);
                    self.guard_state("come");
                }
            }
            "come" => {
                let near = eye.is_some_and(|e| {
                    self.guard
                        .drones
                        .iter()
                        .any(|d| d.health > 0 && dist(d.pos, e) < 11.0 && self.sees(d.pos, e))
                });
                if !up_now {
                    self.guard_fallen();
                } else if near || now - self.guard.since > 9.0 {
                    if self.guard.lost > 0 {
                        self.guard_state("fire");
                    } else {
                        self.guard_warns();
                    }
                }
            }
            "warn" => {
                let why = self.guard.why;
                let armed = why == "weapon" && drawn;
                if !up_now {
                    self.guard_fallen();
                } else if why == "weapon" && !armed && now - self.guard.since > 0.8 {
                    self.guard_state("watch");
                    self.guard_say("Охрана: так и держите", "вы под наблюдением", "ok");
                } else if now >= self.guard.deadline && armed {
                    self.guard.strikes += 1;
                    if self.guard.strikes > 1 {
                        self.guard_state("fire");
                        self.guard_say("Охрана: открываю огонь", "уберите оружие", "alarm");
                    } else {
                        self.guard.deadline = now + WARN_S;
                        self.guard_say(
                            "Охрана: последнее предупреждение",
                            &format!("уберите оружие · {WARN_S:.0} с"),
                            "alarm",
                        );
                    }
                } else if now >= self.guard.deadline {
                    self.guard_state("watch");
                    let b = if why == "shot" {
                        "о стрельбе сообщено"
                    } else {
                        "запись передана"
                    };
                    self.guard_say("Охрана: вы под наблюдением", b, "ok");
                }
            }
            "watch" => {
                if !up_now {
                    self.guard_fallen();
                } else if now - self.guard.since >= WATCH_S {
                    self.guard_state("home");
                }
            }
            "fire" => {
                let quiet = now - self.guard.last_shot >= CEASE_S;
                let done = match self.guard.why {
                    "weapon" => self.guard.away.is_some_and(|t| now - t >= AWAY_S),
                    "wanted" => self.region.law.level < 3,
                    _ => true,
                };
                if !up_now {
                    self.guard_fallen();
                } else if quiet && done {
                    self.guard_state("watch");
                    self.guard_say("Охрана: огонь прекращён", "вы под наблюдением", "warn");
                }
            }
            "next" => {
                if now - self.guard.since >= NEXT_S
                    && let Some(e) = eye
                {
                    self.guard_launch(e);
                    self.guard_state("come");
                }
            }
            "home" => {
                let home = self
                    .guard
                    .drones
                    .iter()
                    .filter(|d| d.health > 0)
                    .all(|d| dist(d.pos, d.hatch) < 0.8);
                if home || now - self.guard.since > 20.0 {
                    self.guard_over();
                    return;
                }
            }
            _ => {}
        }
        self.guard_fly(eye, dt);
        self.guard_bolts(eye);
    }

    /// The last drone fell: the next one comes, or nobody does.
    fn guard_fallen(&mut self) {
        if self.guard.lost >= DRONES {
            self.guard_say("Охрана: дроны потеряны", "вызван гарнизон", "alarm");
            self.guard_over();
        } else {
            self.guard_state("next");
            self.guard_say("Охрана: дрон сбит", "выслан следующий", "alarm");
        }
    }

    fn guard_over(&mut self) {
        self.guard.drones.retain(|d| d.down_t.is_some());
        self.guard.bolts.clear();
        self.guard.trail.clear();
        self.guard_state("");
    }

    fn guard_fly(&mut self, eye: Option<V3>, dt: f64) {
        let now = self.t;
        for k in 0..self.guard.drones.len() {
            let mut d = self.guard.drones[k].clone();
            if d.health <= 0 {
                // It falls until something holds it.
                let down = scale(self.up_at(d.pos), -1.0);
                d.vel = mad(d.vel, down, 4.0 * dt);
                let step = len(d.vel) * dt;
                if step > 1e-6 && self.wall_ray(d.pos, norm(d.vel), step + 0.18).is_some() {
                    d.vel = [0.0; 3];
                } else {
                    d.pos = mad(d.pos, d.vel, dt);
                }
                self.guard.drones[k] = d;
                continue;
            }
            let out = now - d.born < 0.8;
            let want = if self.guard.state == "home" {
                if self.sees(d.pos, mad(d.hatch, d.hatch_n, 0.5)) {
                    d.hatch
                } else {
                    self.trail_ahead(d.pos)
                }
            } else if out {
                mad(d.hatch, d.hatch_n, 1.6)
            } else {
                match eye {
                    Some(e) if self.sees(d.pos, e) => self.guard_spot(e, d.pos).unwrap_or(d.pos),
                    Some(_) => self.trail_ahead(d.pos),
                    None => d.pos,
                }
            };
            let to = sub(want, d.pos);
            let l = len(to);
            let v = scale(
                norm(to),
                SPEED.min((2.0 * ACCEL * 0.6 * l).sqrt()).min(l * 3.0),
            );
            let dv = sub(v, d.vel);
            let dvl = len(dv);
            let step = (ACCEL * dt).min(dvl);
            if dvl > 1e-9 {
                d.vel = mad(d.vel, dv, step / dvl);
            }
            d.pos = mad(d.pos, d.vel, dt);
            if let Some(e) = eye {
                let look = norm(sub(e, d.pos));
                d.dir = norm(add(
                    scale(d.dir, 1.0 - (6.0 * dt).min(1.0)),
                    scale(look, (6.0 * dt).min(1.0)),
                ));
            }
            // Aim and fire.
            if self.guard.state == "fire"
                && let Some(e) = eye
            {
                let chest = mad(e, self.up_at(e), -0.35);
                let clear = self.sees(d.pos, chest);
                match d.aim {
                    None if clear && now >= d.next_shot => {
                        d.aim = Some(chest);
                        d.aim_t = now;
                    }
                    Some(_) if now - d.aim_t >= AIM_S => {
                        let aim = d.aim.take().unwrap_or(chest);
                        d.next_shot = now + EVERY_S - AIM_S;
                        self.drone_fires(d.pos, aim, d.id);
                    }
                    Some(_) if now - d.aim_t < AIM_S - AIM_LOCK_S && clear => {
                        d.aim = Some(chest);
                    }
                    _ => {}
                }
            } else {
                d.aim = None;
            }
            self.guard.drones[k] = d;
        }
    }

    /// The newest point of the player's trail that a drone sees.
    fn trail_ahead(&self, from: V3) -> V3 {
        self.guard
            .trail
            .iter()
            .rev()
            .find(|p| self.sees(from, **p))
            .copied()
            .unwrap_or(from)
    }

    fn drone_fires(&mut self, from: V3, aim: V3, drone: u64) {
        let now = self.t;
        self.guard.next += 1;
        self.guard.last_fire = now;
        let id = self.guard.next;
        let h = hash3(self.seed ^ 0xD20E, id as i64, drone as i64, 5);
        let spread = 0.12 + 0.012 * dist(from, aim);
        let err = [0, 1, 2].map(|i| (unit(h, i) * 2.0 - 1.0) * spread);
        let to = add(aim, err);
        self.guard.bolts.push(DroneBolt {
            id,
            from,
            to,
            t0: now,
            t1: now + dist(from, to) / BOLT_V,
        });
        self.fact(
            "drone_shot",
            json!({"drone": drone, "bolt": id, "from": from}),
        );
    }

    fn guard_bolts(&mut self, eye: Option<V3>) {
        let now = self.t;
        let mut landed = Vec::new();
        self.guard.bolts.retain(|b| {
            if now >= b.t1 {
                landed.push(b.clone());
            }
            now < b.t1
        });
        for b in landed {
            let chest = eye.map(|e| mad(e, self.up_at(e), -0.35));
            if let Some(c) = chest
                && dist(c, b.to) <= HIT_R
                && self.sees(b.from, c)
            {
                self.fight.hit_from = Some(b.from);
                self.player_hit("дрон охраны", BOLT_DMG, b.to);
                continue;
            }
            self.bolt_misses(b.from, b.to, "guard");
        }
    }

    /// A bolt shot at the player went past: it ends in what is behind.
    pub(crate) fn bolt_misses(&mut self, from: V3, to: V3, by: &str) {
        let d = norm(sub(to, from));
        if len(d) < 0.5 {
            return;
        }
        if let Some(tr) = self.shot_trace(from, d, dist(from, to) + 60.0, false) {
            self.shot_lands(&tr, Arms::Rifle, 0, by);
        }
    }

    pub(crate) fn guard_json(&self) -> Value {
        json!(self.guard)
    }
}
