//! Small things that fly, bounce, roll and come to rest (ADR 0084).
//!
//! One short solver for a throw, a shot that catches a cup on a table, a foot
//! that kicks a bottle, a thing knocked by another. It runs once, here, when
//! the thing starts: the way it will go is a list of points, so everybody
//! sees the same flight and nothing is simulated afterwards. What is round
//! rolls, the rest slides; over the edge of a table it falls further.
use super::super::World;
use super::super::impact::{Arms, Trace};
use super::super::math::{V3, add, dist, dot, len, mad, norm, scale, sub};
use super::super::noise::{hash3, unit};
use super::super::terrain::{MOON_CENTER, R_M};
use super::person::{Surface, TLoc, Thing};
use serde_json::json;
use std::collections::BTreeMap;

/// Seconds between the points of a way.
pub(crate) const DT: f64 = 1.0 / 30.0;
/// How long a thing may move at all, seconds.
const MOVE_S: f64 = 12.0;
/// Heavier than this nothing is moved by a foot or a shot, grams.
const LIGHT_G: i64 = 2_600;

/// The state of the small physics.
#[derive(Clone, Debug, Default)]
pub struct Toss {
    /// Where the feet were, and when each thing was last kicked.
    was: Option<(V3, f64)>,
    kicked: BTreeMap<String, f64>,
    n: i64,
}

/// The way a thing goes.
pub(crate) struct Flight {
    pub path: Vec<V3>,
    pub rest: Surface,
    /// The hardest blow on the way, m/s.
    pub blow: f64,
}

fn round(kind: &str) -> bool {
    matches!(
        kind,
        "bottle" | "canteen" | "can" | "cup" | "air" | "medpen" | "extinguisher"
    )
}

impl World {
    /// Let a thing go from `x` with `v`: its way until it rests.
    pub(crate) fn toss(&self, x0: V3, v0: V3, kind: &str) -> Flight {
        let up = self.surface_under(x0, 0.1).up;
        let grav = if dist(x0, MOON_CENTER) < R_M + 50_000.0 {
            1.62
        } else {
            9.81
        };
        let (mut x, mut v) = (x0, v0);
        let (mut path, mut t, mut hits, mut air, mut blow) = (vec![x], 0.0, 0, true, 0.0f64);
        let rest = loop {
            t += DT;
            if air {
                v = mad(v, up, -grav * DT);
            } else {
                // Dust holds a thing, a floor lets it roll.
                let soft = path.len() > 1 && self.surface_under(x, 0.06).place == "moon";
                let k = if soft {
                    7.0
                } else if round(kind) {
                    2.0
                } else {
                    6.0
                };
                v = scale(v, (-k * DT).exp());
            }
            let l = len(v);
            // Off a wall with a third of the speed across it.
            let from = if air { x } else { mad(x, up, 0.045) };
            if l > 1e-4
                && let Some((_, n)) = self.wall_ray(from, scale(v, 1.0 / l), l * DT + 0.06)
                && (air || dot(n, up) < 0.6)
            {
                let vn = dot(v, n);
                if vn < 0.0 && dot(n, up) < 0.6 {
                    blow = blow.max(l);
                    v = scale(mad(v, n, -1.33 * vn), 0.6);
                    hits += 1;
                }
            }
            let next = add(x, scale(v, DT));
            let s = self.surface_under(next, 0.15);
            let above = dot(sub(next, s.pos), up);
            if air {
                if above <= 0.0 {
                    let down = -dot(v, up);
                    let flat = mad(v, up, down);
                    let soft = s.place == "moon";
                    blow = blow.max(len(v));
                    if down > 0.5 && !soft && hits < 5 {
                        v = mad(scale(flat, 0.55), up, down * 0.2);
                        hits += 1;
                    } else {
                        v = scale(flat, 0.8);
                        air = false;
                    }
                    x = s.pos;
                } else {
                    x = next;
                }
            } else if above > 0.03 {
                // Over the edge.
                air = true;
                x = next;
            } else {
                x = s.pos;
            }
            path.push(x);
            if (!air && len(v) < 0.2) || t >= MOVE_S || hits > 6 {
                break self.surface_under(x, 0.1);
            }
        };
        if let Some(p) = path.last_mut() {
            *p = rest.pos;
        }
        Flight { path, rest, blow }
    }

    /// What fell from a height or rolled far lies on its side, and an open cup
    /// is empty then: the millilitres that ran out.
    pub(crate) fn toss_tumbled(&mut self, id: &str, points: usize) -> i64 {
        let Some(t) = self.region.person.get_mut(id) else {
            return 0;
        };
        if points < 9 || !round(&t.kind) {
            return 0;
        }
        t.tip = true;
        if t.kind != "cup" || t.ml == 0 {
            return 0;
        }
        t.tea = false;
        std::mem::take(&mut t.ml)
    }

    /// A thing that lies in the world is knocked: it goes with this speed
    /// after `wait` seconds. A fact with its way (`thing_fly`) for the page.
    pub(crate) fn thing_knock(&mut self, id: &str, v: V3, wait: f64, by: &str) {
        let Some(t) = self.thing(id) else { return };
        let TLoc::World { pos, yaw } = t.loc else {
            return;
        };
        let up = self.surface_under(pos, 0.1).up;
        let f = self.toss(mad(pos, up, 0.02), v, &t.kind);
        self.region.toss.n += 1;
        let turn = yaw + (unit(hash3(7, self.region.toss.n, 0, 0), 1) - 0.5) * 2.4;
        self.thing_move(
            id,
            TLoc::World {
                pos: f.rest.pos,
                yaw: turn,
            },
        );
        self.hand_fell(id, f.blow);
        let ml = self.toss_tumbled(id, f.path.len());
        self.fact(
            "thing_fly",
            json!({"thing": id, "path": f.path, "dt": DT, "wait": wait, "by": by, "place": f.rest.place, "spilled_ml": ml}),
        );
    }

    /// Light things that lie near a point: (id, where, grams).
    fn light_things(&self, at: V3, r: f64) -> Vec<(String, V3, i64)> {
        (self.region.person.things.iter())
            .filter(|t| t.g() <= LIGHT_G)
            .filter_map(|t| match &t.loc {
                TLoc::World { pos, .. } if dist(*pos, at) < r => Some((t.id.clone(), *pos, t.g())),
                _ => None,
            })
            .collect()
    }

    /// A thing on its way knocks what stands in it: at most three others,
    /// each once, with its share of the speed.
    pub(crate) fn toss_among(&mut self, t: &Thing, path: &[V3]) {
        let Some(mid) = path.get(path.len() / 2) else {
            return;
        };
        let r = path.iter().map(|p| dist(*p, *mid)).fold(0.0, f64::max) + 0.5;
        let near: Vec<_> = (self.light_things(*mid, r).into_iter())
            .filter(|x| x.0 != t.id)
            .collect();
        let (mut done, m) = (0, t.g().max(60) as f64);
        for (id, pos, g) in near {
            let up = self.surface_under(pos, 0.1).up;
            let mid = mad(pos, up, 0.07);
            let hit = (1..path.len()).find(|k| dist(path[*k], mid) < 0.17);
            let Some(k) = hit else { continue };
            let v = scale(sub(path[k], path[k - 1]), 1.0 / DT);
            if len(v) < 0.5 {
                continue;
            }
            // Half of the push, by the masses; a little up and aside.
            let share = 1.1 * m / (m + g.max(60) as f64);
            let aside = norm(add(scale(norm(sub(mid, path[k])), 0.6), norm(v)));
            let to = mad(scale(aside, len(v) * share), up, 0.35);
            self.thing_knock(&id, to, k as f64 * DT, "thing");
            done += 1;
            if done >= 3 {
                break;
            }
        }
    }

    /// A shot went by: a light thing on its way is thrown, a vessel is holed
    /// and its water runs out; what lies close to where it struck jumps.
    pub(crate) fn toss_shot(&mut self, tr: &Trace, arms: Arms, by: &str) {
        let eyes = self.region.person.eyes;
        let from = eyes.filter(|_| by == "player");
        let power = f64::from(arms.power());
        if eyes.is_none_or(|e| dist(e, tr.at) > 120.0) {
            return;
        }
        let near = self.light_things(tr.at, tr.t.clamp(1.0, 160.0) + 1.0);
        let mut best: Option<(f64, String, i64, V3)> = None;
        for (id, pos, g) in near {
            let up = self.surface_under(pos, 0.1).up;
            let mid = mad(pos, up, 0.07);
            let hit = from.and_then(|o| {
                let d = sub(tr.at, o);
                let l = len(d).max(1e-6);
                let along = dot(sub(mid, o), scale(d, 1.0 / l));
                (along > 0.3 && along < l && dist(mid, mad(o, d, along / l)) < 0.1)
                    .then(|| (along, scale(d, 1.0 / l)))
            });
            if let Some((along, dir)) = hit {
                if best.as_ref().is_none_or(|b| along < b.0) {
                    best = Some((along, id, g, dir));
                }
            } else if dist(mid, tr.at) < 0.42 {
                let k = 1.3 * power / (1.0 + g as f64 / 900.0);
                let v = mad(scale(norm(sub(mid, tr.at)), k), up, 0.7);
                self.thing_knock(&id, v, 0.0, "shot");
            }
        }
        if let Some((_, id, g, dir)) = best {
            let up = self
                .thing(&id)
                .and_then(|t| self.thing_pos(&t))
                .map_or([0.0, 1.0, 0.0], |p| self.surface_under(p, 0.1).up);
            let k = 4.6 * power / (1.0 + g as f64 / 500.0);
            let ml = self.thing(&id).map_or(0, |t| t.ml);
            if ml > 0
                && let Some(t) = self.region.person.get_mut(&id)
            {
                t.ml = 0;
                t.tea = false;
            }
            self.fact(
                "thing_shot",
                json!({"thing": id, "at": tr.at, "spilled_ml": ml, "by": by}),
            );
            self.thing_knock(&id, mad(scale(dir, k), up, 0.9), 0.0, "shot");
        }
    }

    /// Feet that walk kick what lies under them.
    pub(crate) fn toss_tick(&mut self) {
        let p = &self.region.person;
        let (Some(e), 0, false) = (p.eyes, p.mode, p.aboard) else {
            self.region.toss.was = None;
            return;
        };
        let now = self.t;
        let was = self.region.toss.was.replace((e, now));
        let Some((q, t)) = was.filter(|w| now - w.1 > 1e-4 && now - w.1 < 0.5) else {
            return;
        };
        let v = scale(sub(e, q), 1.0 / (now - t));
        let l = len(v);
        if !(0.8..9.0).contains(&l)
            || !(self.region.person.things.iter())
                .any(|t| matches!(&t.loc, TLoc::World { pos, .. } if dist(*pos, e) < 1.9))
        {
            return;
        }
        let s = self.surface_under(e, 0.0);
        let dir = scale(v, 1.0 / l);
        for (id, pos, g) in self.light_things(e, 1.9) {
            let d = sub(pos, s.pos);
            let h = dot(d, s.up);
            let flat = mad(d, s.up, -h);
            // Before the feet, on the same floor.
            if h.abs() > 0.2 || len(flat) > 0.36 || dot(flat, dir) < 0.0 {
                continue;
            }
            if (self.region.toss.kicked.get(&id)).is_some_and(|k| now - k < 1.0) {
                continue;
            }
            self.region.toss.kicked.insert(id.clone(), now);
            let k = l * 0.95 / (1.0 + g as f64 / 1_500.0);
            let side = scale(norm(add(flat, [1e-9, 0.0, 0.0])), 0.35);
            let to = mad(scale(norm(add(dir, side)), k), s.up, 0.3);
            self.thing_knock(&id, to, 0.0, "foot");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    fn local(w: &World, place: &str, id: &str) -> V3 {
        let p = w.thing_pos(&w.thing(id).unwrap()).unwrap();
        w.places.get(place).unwrap().frame.to_local(p)
    }

    /// A bottle on a table that a shot goes through falls off it, empty.
    #[test]
    fn a_shot_throws_a_bottle_off_a_table_and_empties_it() {
        let mut w = World::new(1);
        let fr = w.places.get("camp").unwrap().frame.clone();
        // The mess of the camp: its long table stands at 0.76 m.
        let (s, _) = w.spot("camp", "camp_mess_dice").unwrap();
        let top = super::super::local3(&s["foot"]).unwrap();
        let at = [top[0], top[1], top[2]];
        let pos = fr.to_system(at);
        let id = w.thing_make("bottle", Value::Null, TLoc::World { pos, yaw: 0.0 });
        let eye = fr.to_system([at[0] + 2.4, 1.6, at[2] + 0.3]);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let mid = fr.to_system([at[0], at[1] + 0.07, at[2]]);
        let dir = norm(sub(mid, eye));
        let tr = w.trace_still(eye, dir, 60.0).expect("a wall behind");
        w.shot_lands(&tr, Arms::Carbine, 25, "player");
        assert_eq!(w.thing(&id).unwrap().ml, 0);
        let l = local(&w, "camp", &id);
        assert!((l[0] - at[0]).hypot(l[2] - at[2]) > 0.4, "{l:?} {at:?}");
        let f = (w.facts.iter().rev())
            .find(|f| f.kind == "thing_fly")
            .unwrap();
        assert!(f.data["path"].as_array().unwrap().len() > 8);
        assert_eq!(w.econ.money_sum(), 0);
    }

    /// Who walks over a cup kicks it, who stands does not; a heavy box stays.
    #[test]
    fn feet_kick_a_light_thing_and_not_a_box() {
        let mut w = World::new(1);
        let fr = w.places.get("garage").unwrap().frame.clone();
        let cup = |w: &mut World, x: f64| {
            let pos = fr.to_system([x, 0.0, 18.0]);
            w.thing_make("cup", json!({"ml": 0}), TLoc::World { pos, yaw: 0.0 })
        };
        let a = cup(&mut w, 2.0);
        let b = {
            let pos = fr.to_system([4.0, 0.0, 18.0]);
            w.thing_make("handbox", Value::Null, TLoc::World { pos, yaw: 0.0 })
        };
        let mut x = 0.0;
        while x < 5.0 {
            let e = fr.to_system([x, 1.65, 18.1]);
            w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
            w.t += 0.05;
            w.toss_tick();
            x += 0.1;
        }
        let l = local(&w, "garage", &a);
        assert!(l[0] > 2.4, "kicked on: {l:?}");
        // (Positions of the system are good to a tenth of a millimetre here.)
        assert!((local(&w, "garage", &b)[0] - 4.0).abs() < 1e-3);
    }

    /// A thrown wrench sends a cup on its way; both rest on a floor.
    #[test]
    fn a_thrown_thing_knocks_another() {
        let mut w = World::new(1);
        let fr = w.places.get("garage").unwrap().frame.clone();
        let eye = fr.to_system([0.0, 1.65, 20.0]);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let id = w.thing_make("wrench", Value::Null, TLoc::Hand);
        let vel = fr.dir_to_system([3.0, 0.4, 0.0]);
        // Where it will pass close to the ground.
        let way = w
            .toss(mad(eye, norm(vel), 0.4), scale(vel, 0.86), "wrench")
            .path;
        let hit = way[way.len() * 3 / 4];
        let pos = w.surface_under(hit, 0.3).pos;
        let cup = w.thing_make("cup", json!({"ml": 0}), TLoc::World { pos, yaw: 0.0 });
        let r = w.act(&json!({"kind": "thing_throw", "vel": scale(vel, 0.86), "actor_pos": eye}));
        assert_eq!(r["ok"], true, "{r}");
        let now = w.thing_pos(&w.thing(&cup).unwrap()).unwrap();
        assert!(dist(now, pos) > 0.1, "the cup moved: {}", dist(now, pos));
        for t in [&id, &cup] {
            let p = w.thing_pos(&w.thing(t).unwrap()).unwrap();
            assert!(dist(w.surface_under(p, 0.2).pos, p) < 1e-6);
        }
    }
}
