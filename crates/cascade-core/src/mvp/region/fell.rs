//! What a death leaves (ADR 0117): the player wakes in a bed with nothing on
//! them, and everything that was in the hands, on the belt, on the back and in
//! the pack lies where they fell. The suit, the band and the account stay with
//! the person. Nothing is made and nothing is lost: the same things, moved. The
//! band keeps the point until the last of them is taken from there.
//!
//! «Тишина» has its own rule (prison/next.rs): there the guards see to it.
use super::super::World;
use super::super::economy::Res;
use super::super::hab::SHIP;
use super::super::math::{V3, add, cross, dist, dot, mad, norm, scale, sub};
use super::person::TLoc;
use serde_json::{Value, json};

/// The debugger's starts of the scenario `fell`, on the road out of the garage:
/// after a death, with the things a few steps away; before one, the air of the
/// suit all but gone.
pub const STAGES: &[&str] = &["road", "air"];
/// Points the band keeps at a time; the things of an older one lie on.
const MOST: usize = 5;
/// How far round the pack the rest lies, metres.
const ROUND: f64 = 0.7;
/// What lies so far from where it fell has been carried off, metres.
const NEAR: f64 = 12.0;

/// Where somebody was when they fell: told before the body is taken away.
#[derive(Clone, Debug)]
pub struct Fall {
    pub eyes: V3,
    /// In this vehicle, on this seat.
    pub ride: Option<(usize, usize)>,
    /// In the ship: the eyes in its own frame. The insurance moves it before
    /// the things are laid.
    pub aboard: Option<V3>,
}

/// One death's things.
#[derive(Clone, Debug)]
pub struct Mark {
    pub no: u64,
    pub t: f64,
    /// The name of the place or the road.
    pub name: String,
    /// The vehicle they fell in, by its name.
    pub car: String,
    /// What lies there and how it was laid; what is in the pack is the pack's.
    pub things: Vec<(String, TLoc)>,
}

#[derive(Clone, Debug, Default)]
pub struct Fell {
    pub list: Vec<Mark>,
    pub next: u64,
    look_t: f64,
}

impl World {
    /// Where the player is now, for a death that comes this moment.
    pub(crate) fn fell_here(&self, at: V3) -> Fall {
        let p = &self.region.person;
        let ride = self.region.fleet.player;
        let seat = ride.map(|(i, _)| self.region.fleet.cars[i].pos);
        let eyes = p.eyes.or(seat).unwrap_or(at);
        Fall {
            // Who rides a train falls at its stop: a wagon keeps nothing.
            eyes: p.stop.filter(|_| ride.is_none()).unwrap_or(eyes),
            ride,
            aboard: (p.aboard || p.mode == 1).then(|| self.ship.to_local(eyes)),
        }
    }

    /// Everything the player carried is laid down where they fell. Answers how
    /// many things, with those in the pack.
    pub(crate) fn fell_lay(&mut self, f: &Fall) -> usize {
        let rank = |l: &TLoc| match l {
            TLoc::Back => 0,
            TLoc::Hands => 1,
            TLoc::Hand => 2,
            TLoc::Sling => 3,
            TLoc::Sling2 => 4,
            TLoc::Hip => 5,
            TLoc::Belt { slot } => 6 + slot,
            _ => 99,
        };
        let p = &self.region.person;
        let bag = p.back().is_some();
        let all = p.things.iter().filter(|t| t.carried()).count();
        let mut list: Vec<(usize, String)> = (p.things.iter())
            .filter(|t| t.carried() && !(bag && t.loc == TLoc::Pack))
            .map(|t| (rank(&t.loc), t.id.clone()))
            .collect();
        list.sort();
        if list.is_empty() {
            return 0;
        }
        let car = f.ride.and_then(|(i, _)| {
            let c = self.region.fleet.cars.get(i)?;
            Some(self.region.data.vehicles.get(&c.kind)?.name.clone())
        });
        let spots = self.fell_spots(f, list.len());
        let name = self.fell_name(f, &spots[0]);
        let mut things = Vec::with_capacity(list.len());
        for ((_, id), loc) in list.into_iter().zip(spots) {
            self.thing_move(&id, loc.clone());
            things.push((id, loc));
        }
        let s = &mut self.region.fell;
        s.next += 1;
        let no = s.next;
        s.list.push(Mark {
            no,
            t: self.t,
            name: name.clone(),
            car: car.clone().unwrap_or_default(),
            things,
        });
        let n = s.list.len();
        s.list.drain(..n.saturating_sub(MOST));
        self.fact("fell", json!({"no": no, "things": all, "name": name}));
        let by = car.map_or(String::new(), |c| format!(", у машины «{c}»"));
        let text = format!("Ваши вещи остались там, где вы упали: {name}{by}. Точка на карте.");
        self.message("Браслет", &text, "");
        all
    }

    /// `n` places for things round a fallen one, the first is the pack's.
    fn fell_spots(&self, f: &Fall, n: usize) -> Vec<TLoc> {
        let turn = |k: usize| k as f64 / (n.max(2) - 1) as f64 * std::f64::consts::TAU;
        if let Some(eye) = f.aboard {
            let lay = |k: usize| {
                let r = if k == 0 { 0.0 } else { ROUND * 0.7 };
                let (s, c) = turn(k).sin_cos();
                let pos = super::super::hab::deck_near(add(eye, [c * r, 0.0, s * r]));
                TLoc::Aboard { pos, yaw: turn(k) }
            };
            return (0..n).map(lay).collect();
        }
        // Beside the vehicle, where its door lets out.
        let feet = (f.ride)
            .and_then(|(i, seat)| self.fleet_door_out(i, seat))
            .unwrap_or_else(|| self.surface_under(f.eyes, 0.2));
        let up = feet.up;
        let side = norm(cross(
            up,
            if up[0].abs() < 0.9 {
                [1.0, 0.0, 0.0]
            } else {
                [0.0, 0.0, 1.0]
            },
        ));
        let front = cross(side, up);
        let lay = |k: usize| {
            let yaw = turn(k);
            let mut pos = feet.pos;
            if k > 0 {
                let d = add(scale(side, yaw.cos()), scale(front, yaw.sin()));
                let from = mad(feet.pos, up, 0.45);
                let to = mad(from, d, ROUND);
                let free = self.wall_ray(from, d, ROUND + 0.2).is_none()
                    && self.fleet_room(mad(to, up, 0.3), 0.12);
                let s = self.surface_under(mad(to, up, 0.25), 0.0);
                let step = dot(sub(s.pos, feet.pos), up).abs();
                pos = if free && step < 0.5 {
                    s.pos
                } else {
                    // No room to that side: at the pack.
                    mad(feet.pos, d, if free { 0.2 } else { 0.05 })
                };
            }
            TLoc::World { pos, yaw }
        };
        (0..n).map(lay).collect()
    }

    /// The place's name for the band.
    fn fell_name(&self, f: &Fall, at: &TLoc) -> String {
        if f.aboard.is_some() {
            return "на борту вашего судна".into();
        }
        let p = match at {
            TLoc::World { pos, .. } => *pos,
            _ => f.eyes,
        };
        if World::on_moon(p) {
            return self.law_where(p).1;
        }
        let place = self.surface_under(p, 0.2).place;
        (self.places.get(&place)).map_or("открытый космос".into(), |p| p.name.clone())
    }

    /// The place that a point is in as the feet know it: the smallest one round
    /// it on the moon, the nearest one off it.
    fn fell_place(&self, at: V3) -> Option<(&str, &super::super::places::Place)> {
        let moon = World::on_moon(at);
        let size = |p: &super::super::places::Place| match p.radius {
            r if r > 0.0 => r,
            _ if !moon => 30_000.0,
            _ => p.flatten.as_ref().map_or(0.0, |f| f.radius * 0.96),
        };
        (self.places.list.iter())
            .map(|(id, p)| (id.as_str(), p, size(p), dist(p.frame.origin, at)))
            .filter(|x| x.3 < x.2)
            .min_by(|a, b| {
                (a.2, a.3)
                    .partial_cmp(&(b.2, b.3))
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .map(|x| (x.0, x.1))
    }

    /// Those of a mark's things that still lie there: a foot may have pushed one
    /// aside (toss.rs), a hand may have put one down again.
    fn fell_left(&self, m: &Mark) -> Vec<&super::person::Thing> {
        let lies = |(id, laid): &(String, TLoc)| {
            (self.region.person.get(id)).filter(|t| match (&t.loc, laid) {
                (TLoc::World { pos: a, .. }, TLoc::World { pos: b, .. })
                | (TLoc::Aboard { pos: a, .. }, TLoc::Aboard { pos: b, .. }) => dist(*a, *b) < NEAR,
                _ => false,
            })
        };
        m.things.iter().filter_map(lies).collect()
    }

    /// A start of the debugger after a death: what lies there is on the body
    /// again, as far as there is room for it, and the points go out.
    pub(crate) fn fell_return(&mut self) {
        for m in std::mem::take(&mut self.region.fell.list) {
            let left: Vec<String> = self.fell_left(&m).iter().map(|t| t.id.clone()).collect();
            for id in left {
                if let Some(to) = self.thing(&id).and_then(|t| self.stow_place(&t)) {
                    self.thing_move(&id, to);
                }
            }
        }
    }

    // ----- the four functions of a part -----

    pub(crate) fn fell_tick(&mut self) {
        if self.region.fell.list.is_empty() || self.t - self.region.fell.look_t < 0.5 {
            return;
        }
        self.region.fell.look_t = self.t;
        let gone: Vec<u64> = (self.region.fell.list.iter())
            .filter(|m| self.fell_left(m).is_empty())
            .map(|m| m.no)
            .collect();
        for no in gone {
            self.region.fell.list.retain(|m| m.no != no);
            self.fact("fell_done", json!({"no": no}));
            self.message(
                "Браслет",
                "Вещи с места, где вы упали, забраны. Точка снята.",
                "",
            );
        }
    }

    pub(crate) fn fell_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        (kind == "fell_forget").then(|| self.a_fell_forget(a))
    }

    /// `fell_forget {no}`: the band leads there no more; the things lie on.
    fn a_fell_forget(&mut self, a: &Value) -> Res<Value> {
        let no = a["no"].as_u64().ok_or("нет no")?;
        let n = self.region.fell.list.len();
        self.region.fell.list.retain(|m| m.no != no);
        if self.region.fell.list.len() == n {
            return Err("такой точки нет".into());
        }
        Ok(json!({"no": no}))
    }

    /// The marks for the band, the newest first.
    pub(crate) fn fell_json(&self) -> Value {
        let one = |m: &Mark| {
            let left = self.fell_left(m);
            let at = self.thing_pos(left.first()?)?;
            let names: Vec<&str> = left.iter().map(|t| t.name.as_str()).collect();
            let aboard = matches!(left[0].loc, TLoc::Aboard { .. });
            // In a place the band shows its floor, on the open ground the map.
            let place = self
                .fell_place(at)
                .map(|(id, p)| json!({"id": id, "pos": p.frame.to_local(at)}));
            Some(json!({
                "no": m.no, "t": m.t, "name": m.name, "car": m.car, "at": at,
                "place": if aboard { json!({"id": SHIP}) } else { json!(place) },
                "names": names,
            }))
        };
        Value::from(
            (self.region.fell.list.iter().rev())
                .filter_map(one)
                .collect::<Vec<_>>(),
        )
    }

    /// Prepare a start of the debugger.
    pub(crate) fn fell_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        (scenario == "fell").then(|| self.fell_start(stage))
    }

    fn fell_start(&mut self, stage: &str) -> Res<Value> {
        // On the shoulder of the road that leaves the garage, out of its yard.
        let g = (self.places.get("garage")).ok_or("нет гаража")?;
        let q = self.region.geo.xz(g.frame.origin);
        // The nearest of the long roads, not a way of the yard.
        let long = self.region.roads.list.iter().filter(|r| r.len > 2_500.0);
        let r = long
            .min_by(|a, b| {
                let off = |r: &super::roads::Road| r.closest(q[0], q[1]).1.abs();
                off(a).total_cmp(&off(b))
            })
            .ok_or("нет дороги")?;
        let s = r.closest(q[0], q[1]).0;
        let way = if s + 900.0 < r.len { 900.0 } else { -900.0 };
        let (a, b) = (r.pose(s + way), r.pose(s + way * 1.005));
        // Ten metres to the side of the axis: nobody drives there.
        let d = [b.x - a.x, b.z - a.z];
        let l = d[0].hypot(d[1]).max(1e-9);
        let side = |m: f64, on: f64| {
            let k = [d[0] / l, d[1] / l];
            [a.x - k[1] * m + k[0] * on, a.z + k[0] * m + k[1] * on]
        };
        let (me, there) = (side(10.0, 0.0), side(10.0, 5.0));
        let eyes = |w: &World, p: [f64; 2]| w.region.geo.point(&w.terrain, p[0], p[1], 1.65);
        for kind in [
            "backpack", "canteen", "medpen", "bottle", "ration", "tester", "battery",
        ] {
            self.person_has(kind);
        }
        let e = eyes(self, me);
        self.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
        if stage == "road" {
            let fall = Fall {
                eyes: eyes(self, there),
                ride: None,
                aboard: None,
            };
            self.fell_lay(&fall);
        } else {
            self.region.person.air_s = 2.0;
            let f = &mut self.fight.fighter;
            (f.armour, f.health) = (0, 20);
        }
        Ok(json!({"xz": me, "look": there}))
    }
}

#[cfg(test)]
#[path = "fell/tests.rs"]
mod tests;
