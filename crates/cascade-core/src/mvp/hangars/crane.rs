//! The bridge crane of the deep hangar (ADR 0104): the pilot's own tool for
//! what no hand lifts. It takes the whole stack of crates that stands under its
//! gripper, carries it over the hall and sets it down.
//!
//! - It moves while a hand is on the stand of its controls, and stops half a
//!   second after the last word of it (`crane_drive`), as a dead man's switch.
//! - Nothing is made or lost: a load is crates of the world, each at its own
//!   place in the air under the hook.
//! - It does not push: a load, the gripper and the ropes stop before a thing, a
//!   wall and a person under them, and the stand says which.
//! - It lets go only when the load stands on something.
use super::super::World;
use super::super::economy::{Loc, Res, SCU};
use super::super::math::{V3, dist};
use serde::Deserialize;
use serde_json::{Value, json};

/// The plan of the crane: `data/mvp-hangars.json`, `private.crane`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CranePlan {
    /// How far the hook goes, x and z of the city.
    pub x: [f64; 2],
    pub z: [f64; 2],
    /// The highest gripper and the floor of the hall, place y.
    pub top: f64,
    pub floor: f64,
    /// Where the hand is on the controls, and how near it has to be.
    pub post: V3,
    pub reach: f64,
    /// Speed and acceleration along the hall and across, up and down.
    pub pace: super::plan::Pace,
    pub hoist: super::plan::Pace,
    /// Half the gripper, how many crates and grams it takes.
    pub grip: f64,
    pub most: usize,
    pub most_g: i64,
}

/// The crane as it is: the middle of the gripper's lower face.
#[derive(Clone, Debug, Default)]
pub struct Crane {
    pub at: V3,
    pub v: V3,
    want: V3,
    until: f64,
    /// The crates it holds, each with its middle from the gripper.
    pub load: Vec<(String, V3)>,
    pub why: Option<&'static str>,
}

/// Seconds that a word of the controls lasts.
const HOLD: f64 = 0.5;
/// The air that is left between a load and what it does not touch.
const GAP: f64 = 0.04;
/// How far the gripper may be from a stack, and a stack from the floor.
const TOUCH: f64 = 0.4;

impl Crane {
    /// Half the width of what hangs there, and its lowest point under the hook.
    fn size(&self, grip: f64) -> (f64, f64) {
        self.load.iter().fold((grip, 0.0), |(w, low), (_, o)| {
            (
                w.max(o[0].abs().max(o[2].abs()) + SCU * 0.5),
                f64::min(low, o[1] - SCU * 0.5),
            )
        })
    }
}

impl World {
    fn crane_plan(&self) -> Option<CranePlan> {
        let p = &self.hangar.plan.private.crane;
        (self.hangar.on && p.most > 0).then(|| p.clone())
    }

    /// Crates that lie in the hangars' place, with their middles, place-local.
    fn crane_crates(&self) -> Vec<(String, V3)> {
        let place = &self.hangar.plan.place;
        let Some(pl) = self.places.get(place) else {
            return Vec::new();
        };
        (self.econ.items.iter())
            .filter_map(|i| match &i.loc {
                Loc::Place { place: q, pos } if q == place => {
                    Some((i.id.clone(), pl.frame.to_local(*pos)))
                }
                _ => None,
            })
            .collect()
    }

    /// What stands under and beside a box of half width `w` round (x, z): the
    /// highest top not over `low`, and whether something reaches into the box
    /// from `low` up to `high`.
    fn crane_meets(
        &self,
        p: &CranePlan,
        x: f64,
        z: f64,
        w: f64,
        low: f64,
        high: f64,
    ) -> (f64, bool) {
        let (mut top, mut hit) = (p.floor, false);
        let mut see = |x0: f64, x1: f64, z0: f64, z1: f64, y0: f64, y1: f64| {
            if x + w <= x0 || x - w >= x1 || z + w <= z0 || z - w >= z1 || y0 >= high {
                return;
            }
            if y1 <= low + GAP {
                top = f64::max(top, y1);
            } else {
                hit = true;
            }
        };
        if let Some(pl) = self.places.get(&self.hangar.plan.place) {
            for s in pl
                .solids
                .iter()
                .filter(|s| s.max[1] > p.floor && s.min[1] < p.top + 4.0)
            {
                see(s.min[0], s.max[0], s.min[2], s.max[2], s.min[1], s.max[1]);
            }
        }
        // The rails of the freight lift stand round an open hole.
        let f = &self.hangar.plan.private.freight;
        if self.freight.rail > 0.0 {
            let ([x, y, z], [w, d]) = (f.at, f.half);
            see(x - w, x + w, z - d, z + d, y, y + 1.1);
        }
        for i in 0..self.region.fleet.cars.len() {
            if let Some((a, b)) = self.car_box(i) {
                see(a[0], b[0], a[2], b[2], a[1], b[1]);
            }
        }
        let h = SCU * 0.5;
        for (id, c) in self.crane_crates() {
            if !self.hangar.crane.load.iter().any(|(i, _)| *i == id) {
                see(c[0] - h, c[0] + h, c[2] - h, c[2] + h, c[1] - h, c[1] + h);
            }
        }
        (top, hit)
    }

    /// A vehicle in the hall as a box of the place's axes.
    fn car_box(&self, i: usize) -> Option<(V3, V3)> {
        let c = &self.region.fleet.cars[i];
        let f = &self.places.get(&self.hangar.plan.place)?.frame;
        if c.hidden || dist(c.pos, f.origin) > 1000.0 {
            return None;
        }
        let d = self.fleet_def(i)?;
        let (l, r, w) = (
            f.to_local(c.pos),
            f.dir_to_local(c.right()),
            f.dir_to_local(c.fwd()),
        );
        let half = |k: usize| r[k].abs() * d.wid * 0.5 + w[k].abs() * d.len * 0.5;
        Some((
            [l[0] - half(0), l[1], l[2] - half(2)],
            [l[0] + half(0), l[1] + d.hei, l[2] + half(2)],
        ))
    }

    /// The crane goes on for `dt` seconds, and its load with it.
    pub(crate) fn crane_tick(&mut self, dt: f64) {
        let Some(p) = self.crane_plan() else {
            return;
        };
        let now = self.crane_crates();
        let mut c = std::mem::take(&mut self.hangar.crane);
        if c.at == [0.0; 3] {
            c.at = [p.x[0] + 8.0, p.top, p.z[1] - 6.0];
        }
        // What somebody took out of the gripper is not its load any more.
        let at = c.at;
        c.load.retain(|(id, o)| {
            (now.iter()).any(|(i, q)| i == id && dist(*q, [0, 1, 2].map(|k| at[k] + o[k])) < 0.05)
        });
        let want = if self.t < c.until { c.want } else { [0.0; 3] };
        let idle = want == [0.0; 3] && c.v == [0.0; 3];
        if idle || dt <= 0.0 {
            self.hangar.crane = c;
            return;
        }
        let eyes = (self.region.person.eyes)
            .filter(|_| self.region.person.mode != 1 && !self.region.person.aboard)
            .and_then(|e| Some(self.places.get(&self.hangar.plan.place)?.frame.to_local(e)));
        c.why = None;
        let (w, low) = c.size(p.grip);
        self.hangar.crane = c.clone();
        for k in [1, 0, 2] {
            let pace = if k == 1 { p.hoist } else { p.pace };
            let ends = [p.x, [p.floor - low, p.top], p.z][k];
            // Slow down for the end of the rails.
            let room = if want[k] > 0.0 {
                ends[1] - c.at[k]
            } else {
                c.at[k] - ends[0]
            };
            let most = (2.0 * pace.a * room.max(0.0)).sqrt().min(pace.v);
            c.v[k] += (want[k].clamp(-1.0, 1.0) * most - c.v[k]).clamp(-pace.a * dt, pace.a * dt);
            if c.v[k].abs() < 1e-4 {
                c.v[k] = 0.0;
                continue;
            }
            let mut to = c.at;
            to[k] = (to[k] + c.v[k] * dt).clamp(ends[0], ends[1]);
            let bottom = to[1] + low;
            let under = eyes.is_some_and(|e| {
                (e[0] - to[0]).abs() < w + 0.5
                    && (e[2] - to[2]).abs() < w + 0.5
                    && e[1] > p.floor
                    && e[1] + 0.35 > bottom
                    && e[1] < to[1] + 3.0
            });
            if under && (k != 1 || c.v[1] < 0.0) {
                c.why = Some("человек под грузом");
                c.v[k] = 0.0;
                continue;
            }
            if k == 1 {
                let (top, _) =
                    self.crane_meets(&p, to[0], to[2], w - 0.05, c.at[1] + low, to[1] + 1.0);
                if bottom < top + 1e-9 {
                    to[1] = top - low;
                    c.v[1] = 0.0;
                }
            } else {
                let (_, hit) = self.crane_meets(&p, to[0], to[2], w, bottom, to[1] + 1.0);
                if hit {
                    c.why = Some("груз упрётся: поднимите его выше");
                    c.v[k] = 0.0;
                    continue;
                }
            }
            c.at = to;
        }
        self.crane_carry(&c);
        self.hangar.crane = c;
    }

    /// Every crate of the load is where the gripper holds it.
    fn crane_carry(&mut self, c: &Crane) {
        let place = self.hangar.plan.place.clone();
        let Some(frame) = self.places.get(&place).map(|p| p.frame.clone()) else {
            return;
        };
        for (id, o) in &c.load {
            let pos = frame.to_system([0, 1, 2].map(|k| c.at[k] + o[k]));
            if let Some(i) = self.econ.item_mut(id) {
                i.loc = Loc::Place {
                    place: place.clone(),
                    pos,
                };
            }
        }
    }

    /// A hand on the controls of the crane.
    fn crane_hand(&self, a: &Value) -> Res<CranePlan> {
        let p = self.crane_plan().ok_or("здесь нет крана")?;
        let at = self.actor_pos(a)?;
        let e = (self.places.get(&self.hangar.plan.place))
            .map(|x| x.frame.to_local(at))
            .ok_or("здесь нет крана")?;
        let d = dist(e, p.post);
        if d > p.reach {
            return Err(format!(
                "далеко до пульта крана: {d:.1} м, нужно {} м",
                p.reach
            ));
        }
        Ok(p)
    }

    /// `crane_drive {v: [x, y, z]}`: where to go, each from −1 to 1, for the
    /// next half a second.
    pub(super) fn crane_drive(&mut self, a: &Value) -> Res<Value> {
        self.crane_hand(a)?;
        let v = (a["v"].as_array())
            .filter(|v| v.len() == 3)
            .ok_or("нет v")?;
        let c = &mut self.hangar.crane;
        c.want = [0, 1, 2].map(|k| v[k].as_f64().unwrap_or(0.0).clamp(-1.0, 1.0));
        c.until = self.t + HOLD;
        Ok(json!({}))
    }

    /// `crane_grip`: take the stack under the gripper, or let go of the load.
    pub(super) fn crane_grip(&mut self, a: &Value) -> Res<Value> {
        let p = self.crane_hand(a)?;
        let mut c = self.hangar.crane.clone();
        let (w, low) = c.size(p.grip);
        if !c.load.is_empty() {
            let (top, _) = self.crane_meets(&p, c.at[0], c.at[2], w - 0.05, c.at[1] + low, c.at[1]);
            let gap = c.at[1] + low - top;
            if gap > TOUCH {
                return Err(format!("до опоры {gap:.1} м: опустите груз"));
            }
            // The last centimetres it settles by itself.
            c.at[1] -= gap.max(0.0);
            self.crane_carry(&c);
            let ids: Vec<String> = c.load.drain(..).map(|x| x.0).collect();
            c.v = [0.0; 3];
            self.hangar.crane = c;
            self.fact("crane", json!({"did": "set_down", "crates": ids}));
            return Ok(json!({"set_down": ids.len()}));
        }
        let half = SCU * 0.5;
        let near: Vec<(String, V3)> = (self.crane_crates().into_iter())
            .filter(|(_, q)| {
                (q[0] - c.at[0]).abs() <= p.grip - half + 0.25
                    && (q[2] - c.at[2]).abs() <= p.grip - half + 0.25
                    && q[1] + half <= c.at[1] + 0.05
                    && q[1] > p.floor
            })
            .collect();
        let top = near.iter().map(|x| x.1[1] + half).fold(f64::MIN, f64::max);
        if near.is_empty() {
            return Err("под захватом нет груза".into());
        }
        if c.at[1] - top > TOUCH {
            return Err(format!("до груза {:.1} м: опустите захват", c.at[1] - top));
        }
        let g: i64 = (near.iter())
            .filter_map(|x| self.econ.items.iter().find(|i| i.id == x.0))
            .map(|i| i.mass_g)
            .sum();
        if near.len() > p.most || g > p.most_g {
            return Err(format!(
                "много для захвата: {} ящ., {} т; он держит {} ящ. и {} т",
                near.len(),
                g / 1_000_000,
                p.most,
                p.most_g / 1_000_000
            ));
        }
        c.at[1] = top;
        c.load = (near.iter())
            .map(|(id, q)| (id.clone(), [0, 1, 2].map(|k| q[k] - c.at[k])))
            .collect();
        c.v = [0.0; 3];
        let n = c.load.len();
        self.hangar.crane = c;
        self.fact("crane", json!({"did": "lift", "crates": n, "kg": g / 1000}));
        Ok(json!({"lifted": n, "kg": g / 1000}))
    }

    /// The crane for the page: what it holds and why it stands.
    pub fn crane_json(&self) -> Value {
        let c = &self.hangar.crane;
        let kg: i64 = (c.load.iter())
            .filter_map(|x| self.econ.items.iter().find(|i| i.id == x.0))
            .map(|i| i.mass_g / 1000)
            .sum();
        let p = &self.hangar.plan.private.crane;
        let load: Vec<Value> = (self.places.get(&self.hangar.plan.place))
            .map(|pl| {
                let at = |o: V3| pl.frame.to_system([0, 1, 2].map(|k| c.at[k] + o[k]));
                let one = |x: &(String, V3)| json!({"id": x.0, "pos": at(x.1)});
                c.load.iter().map(one).collect()
            })
            .unwrap_or_default();
        json!({"load": load, "kg": kg, "why": c.why,
            "up": c.at[1] + c.size(p.grip).1 - p.floor})
    }
}
