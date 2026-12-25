//! # The people of the places (ADR 0095)
//!
//! Alex, 2026-12-23: «нпц не убиваются», «я про обычных нпц, охранники и
//! бандиты убиваются», «НПЦ не имеют собственного лута: боеприпасов, одежды,
//! рабочих предметов и прочего».
//!
//! Whoever stands, sits or walks in a place can be hurt and can die, whatever
//! story they belong to: nobody is immortal. Two kinds of people are known:
//! the spots `npc` and `guard` of a place, and the crowds of the first places'
//! pictures (`decor`, kind «people»). The core knows where all of them stand.
//! Only of those who walk or stepped aside the page tells where they are now
//! (`folk_here`), and the core checks it against their way.
//!
//! - A shot, a burst, a blast or a wheel takes health; a shot into the head
//!   does more. Who is hurt goes down on their heels and gets well again.
//! - Who has no health left dies: a **body** lies there, a thing of the kind
//!   `body` like any other, and what they had on them is in it: clothes,
//!   ammunition, tools, food, a pass. It is taken out by hand, piece by piece;
//!   it belongs to the organisation of the place, so taking it is a theft.
//! - The law hears of a wound and of a murder through its witnesses
//!   ([`World::law_crime`]); the dead report nothing.
//! - A body goes when nobody looks, and later somebody else takes the place:
//!   another name, other colours, the same post.
//!
//! The fallen of the squads, of the outposts and of the prison's guard have a
//! body too ([`World::folk_fallen`]); their own parts draw them.
//!
//! Only who was touched is kept (ADR 0004): [`Folk::who`]. The numbers and the
//! belongings are in `data/mvp-folk.json`. Decided by the agent, Лёша не
//! смотрел.
use super::super::World;
use super::super::economy::Res;
use super::super::fight::{ray_capsule, ray_solids};
use super::super::impact::DEFENCE_S;
use super::super::math::{V3, dist, dot, len, mad, scale, sub};
use super::super::noise::{hash3, unit};
use super::super::places::{Place, Places};
use super::local3;
use super::person::TLoc;
use super::squads::Side;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::Arc;

#[cfg(test)]
mod tests;

pub const FOLK_JSON: &str = include_str!("../../../data/mvp-folk.json");

/// The debugger's starts of the scenario `folk`: in the hall of «Перевал»
/// with a carbine, in the court of the city, beside a body.
pub const STAGES: &[&str] = &["hall", "court", "body"];

/// How thick a person is for a shot, metres; how tall standing, sitting and on
/// the heels.
const FOLK_R: f64 = 0.27;
const STANDS: f64 = 1.74;
const SITS: f64 = 1.28;
const LOW: f64 = 1.02;
/// The head: so much of the top.
const HEAD: f64 = 0.27;
/// What the page said of somebody's place is news for so long, seconds.
const HERE_S: f64 = 0.7;
/// Somebody who stands steps aside at most so far, and who walks leaves the
/// line of their way at most so far, metres.
const ASIDE: f64 = 7.0;
/// One deed of blood hides the noise of its shots for so long, seconds.
const ONE_DEED_S: f64 = 20.0;

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Numbers {
    pub hp: i64,
    pub guard_hp: i64,
    /// What a hit into the head is multiplied by, and what it takes at least:
    /// a light round into a bare head is as deadly as a heavy one.
    pub head: f64,
    pub head_least: f64,
    /// Seconds on the heels after a wound; seconds of fear after a death.
    pub hurt_s: f64,
    pub fear_s: f64,
    /// A body lies at least so long, then goes when the eyes are so far.
    pub body_s: f64,
    pub far: f64,
    pub most: usize,
    /// Somebody else takes the place after so long.
    pub next_s: f64,
    /// A vehicle hurts from this speed on, so many points a metre a second.
    pub car_from: f64,
    pub car_k: f64,
}

/// A line of a set of belongings.
#[derive(Clone, Debug, Deserialize)]
#[serde(default)]
pub struct HasDef {
    pub k: String,
    pub p: f64,
    pub n: i64,
    pub m: i64,
    pub with: Value,
}

impl Default for HasDef {
    fn default() -> Self {
        HasDef {
            k: String::new(),
            p: 1.0,
            n: 1,
            m: 0,
            with: Value::Null,
        }
    }
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RoleDef {
    pub is: Vec<String>,
    pub set: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct FigureDef {
    pub role: String,
    pub set: String,
}

/// `data/mvp-folk.json`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct FolkData {
    pub numbers: Numbers,
    pub sets: BTreeMap<String, Vec<HasDef>>,
    pub roles: Vec<RoleDef>,
    pub figures: BTreeMap<String, FigureDef>,
    pub first: Vec<String>,
    pub last: Vec<String>,
}

impl FolkData {
    /// The set of belongings that a role gives.
    fn set_of(&self, role: &str, guard: bool) -> String {
        let role = role.to_lowercase();
        let r = (self.roles.iter()).find(|r| r.is.iter().any(|p| role.contains(p.as_str())));
        r.map_or_else(
            || if guard { "guard" } else { "guest" }.to_string(),
            |r| r.set.clone(),
        )
    }

    /// A name out of the lists.
    fn name(&self, h: u64) -> String {
        let of = |l: &[String], s: u64| {
            l.get((unit(h, s) * l.len() as f64) as usize % l.len().max(1))
                .cloned()
                .unwrap_or_default()
        };
        format!("{} {}", of(&self.first, 1), of(&self.last, 2))
    }
}

/// Somebody who has their place in the world.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Stand {
    /// `<place>/<spot>`, or `<place>/<crowd>/<n>` in a picture's crowd (`w<n>`
    /// for one who walks): what the page calls them.
    pub key: String,
    pub place: String,
    /// What the law calls them: the spot's id, or the whole key.
    pub id: String,
    pub name: String,
    pub role: String,
    /// What they have on them: a key of the data's `sets`.
    pub set: String,
    pub guard: bool,
    /// The feet, place-local, and where they look (0 along −z, + left).
    pub at: V3,
    pub yaw: f64,
    pub sit: bool,
    pub suit: bool,
    /// Walks between these points: then only the page knows where they are.
    pub way: Option<[[f64; 2]; 2]>,
}

/// What the page said of somebody: place-local feet, yaw, height.
#[derive(Clone, Debug, Default, PartialEq)]
struct Here {
    at: V3,
    yaw: f64,
    tall: f64,
    t: f64,
}

/// Somebody who was touched.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct One {
    pub hp: i64,
    pub hurt_until: f64,
    /// When a shot or a blow met them last.
    pub hit_t: f64,
    /// When they died.
    pub dead: Option<f64>,
    /// Where the body lies: place-local feet, how it is turned, on its face,
    /// still on the seat.
    pub at: V3,
    pub yaw: f64,
    pub face: bool,
    pub sit: bool,
    /// The thing, while it lies there.
    pub body: String,
    /// The how-many-th person at this place: 0 is the first.
    pub no: u32,
    pub name: String,
}

/// A body in the world: the thing, whose it is, when they fell.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Body {
    pub thing: String,
    /// The key of somebody of this part, or the target of another part's man:
    /// `squad:<group>/<n>`, `npc:<id>`, `guard:<id>`.
    pub of: String,
    pub t: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Folk {
    pub data: Arc<FolkData>,
    pub list: Vec<Stand>,
    /// The people of a place by their numbers in the list, and how far from
    /// its middle they stand.
    of: BTreeMap<String, (Vec<usize>, f64)>,
    here: BTreeMap<usize, Here>,
    pub who: BTreeMap<usize, One>,
    pub bodies: Vec<Body>,
    /// The last deed of blood: against whom, when.
    blood: Option<(String, f64)>,
    /// Whom the wheels met: until when it is one blow.
    run: BTreeMap<usize, f64>,
    look_t: f64,
}

/// The crowds of a picture's decor: everybody who stands, then who walks, in
/// the order in which the page makes them.
fn crowd(data: &FolkData, seed: u64, pid: &str, no: usize, d: &Value, out: &mut Vec<Stand>) {
    let y = d["y"].as_f64().unwrap_or(0.0);
    let mut put = |tail: String, fig: &str, s: Stand| {
        let suit = fig.ends_with("+suit");
        let f = data.figures.get(fig.trim_end_matches("+suit"));
        let key = format!("{pid}/{no}/{tail}");
        let h = hash3(seed ^ 0xF01C, no as i64, out.len() as i64, pid.len() as i64);
        out.push(Stand {
            id: key.clone(),
            key,
            place: pid.into(),
            name: data.name(h),
            role: f.map_or_else(|| "прохожий".into(), |f| f.role.clone()),
            set: f.map_or_else(|| "guest".into(), |f| f.set.clone()),
            suit,
            ..s
        });
    };
    let list = |k: &str| d[k].as_array().cloned().unwrap_or_default();
    for (k, s) in list("stand").iter().enumerate() {
        let n = |j: usize| s[j].as_f64().unwrap_or(0.0);
        let one = Stand {
            at: [n(0), y, n(1)],
            yaw: n(2),
            sit: s[3] == "sit",
            ..Stand::default()
        };
        put(k.to_string(), s[4].as_str().unwrap_or(""), one);
    }
    let mut k = 0;
    for w in &list("walk") {
        let p = |v: &Value| [v[0].as_f64().unwrap_or(0.0), v[1].as_f64().unwrap_or(0.0)];
        let (a, b) = (p(&w["a"]), p(&w["b"]));
        for _ in 0..w["n"].as_u64().unwrap_or(0) {
            let one = Stand {
                at: [a[0], y, a[1]],
                way: Some([a, b]),
                ..Stand::default()
            };
            put(format!("w{k}"), w["figure"].as_str().unwrap_or(""), one);
            k += 1;
        }
    }
}

/// Somebody at a spot of a place.
fn spot(data: &FolkData, pid: &str, s: &Value) -> Option<Stand> {
    let kind = s["kind"].as_str()?;
    if !matches!(kind, "npc" | "guard") || s["unseen"] == true {
        return None;
    }
    let guard = kind == "guard";
    // The guards of the prison walk by its own rules (prison/guards.rs).
    if guard && pid == "prison" {
        return None;
    }
    let id = s["id"].as_str()?;
    let at = local3(&s["pos"])?;
    let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians();
    let word = |k: &str| s[k].as_str().unwrap_or("").to_string();
    let role = word("role");
    let set = data.set_of(&role, guard);
    // Raiders' and soldiers' people have what their side has.
    let set = match (pid, set.as_str()) {
        ("raiders" | "stash", _) => "raider".into(),
        ("garrison", "guard") => "soldier".into(),
        _ => set,
    };
    let walks = s["pose"] == "walk";
    let to = |v: &Value| Some([v[0].as_f64()?, v[1].as_f64()?]);
    let way = match (to(&s["patrol"][0]), to(&s["patrol"][1])) {
        (Some(a), Some(b)) => Some([a, b]),
        _ if walks => {
            let a = [at[0], at[2]];
            Some([a, [a[0] - yaw.sin() * 5.0, a[1] - yaw.cos() * 5.0]])
        }
        _ => None,
    };
    Some(Stand {
        key: format!("{pid}/{id}"),
        place: pid.into(),
        id: id.into(),
        name: word("name"),
        role,
        set,
        guard,
        at,
        yaw,
        sit: s["pose"] == "sit",
        suit: s["suit"] == true,
        way,
    })
}

impl Folk {
    pub fn new(seed: u64, places: &Places) -> Folk {
        let data: FolkData = serde_json::from_str(FOLK_JSON).expect("data/mvp-folk.json parses");
        let mut f = Folk::default();
        for (pid, pl) in &places.list {
            let mut own: Vec<Stand> = pl
                .spots
                .iter()
                .filter_map(|s| spot(&data, pid, s))
                .collect();
            let decor = places.raw[pid.as_str()]["decor"].as_array();
            for (i, d) in decor.into_iter().flatten().enumerate() {
                if d["kind"] == "people" {
                    crowd(&data, seed, pid, i, d, &mut own);
                }
            }
            // The sellers of the shops (`shops.rs`): new people, or the name and
            // the trade of who stood behind that counter before.
            for s in super::shops::sellers(pid) {
                let Some(new) = spot(&data, pid, &s) else {
                    continue;
                };
                match own.iter_mut().find(|o| dist(o.at, new.at) < 0.3) {
                    Some(o) => (o.name, o.role, o.set) = (new.name, new.role, new.set),
                    None => own.push(new),
                }
            }
            if own.is_empty() {
                continue;
            }
            let far = own.iter().map(|s| len(s.at)).fold(0.0, f64::max);
            let from = f.list.len();
            f.of.insert(
                pid.clone(),
                ((from..from + own.len()).collect(), far + 40.0),
            );
            f.list.extend(own);
        }
        f.data = Arc::new(data);
        f
    }

    /// Somebody whom another part moves (who is on duty at the screens,
    /// watch/duty.rs): they are hurt and die like everybody. `far`: the
    /// farthest from the place's middle that their ways bring them.
    pub fn enlist(&mut self, s: Stand, far: f64) {
        let of = self.of.entry(s.place.clone()).or_default();
        of.0.push(self.list.len());
        of.1 = of.1.max(far + 40.0);
        self.list.push(s);
    }

    pub fn find(&self, key: &str) -> Option<usize> {
        let place = key.split('/').next()?;
        let of = &self.of.get(place)?.0;
        of.iter().copied().find(|i| self.list[*i].key == key)
    }
}

/// The part's own numbers for the page (`region().folk`).
pub fn fixed() -> Value {
    let v: Value = serde_json::from_str(FOLK_JSON).unwrap_or(Value::Null);
    json!({"numbers": v["numbers"]})
}

/// How far a point is from a line between two others, on the floor.
fn off_way(p: V3, w: &[[f64; 2]; 2]) -> f64 {
    let (dx, dz) = (w[1][0] - w[0][0], w[1][1] - w[0][1]);
    let l2 = (dx * dx + dz * dz).max(1e-9);
    let t = (((p[0] - w[0][0]) * dx + (p[2] - w[0][1]) * dz) / l2).clamp(0.0, 1.0);
    (p[0] - w[0][0] - dx * t).hypot(p[2] - w[0][1] - dz * t)
}

/// Where somebody with this yaw looks.
fn ahead(yaw: f64) -> V3 {
    [-yaw.sin(), 0.0, -yaw.cos()]
}

/// How a body comes to lie in a place: on the back or on the face, by the push,
/// turned a little to where the floor is free. Answers (yaw, on the face).
fn falls(pl: &Place, feet: V3, yaw: f64, push: V3) -> (f64, bool) {
    let chest = [feet[0], feet[1] + 0.3, feet[2]];
    let first = dot(push, ahead(yaw)) > 0.0;
    let mut best = (-1.0, yaw, first);
    for turn in [0.0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5] {
        for face in [first, !first] {
            let y = yaw + turn;
            let to = scale(ahead(y), if face { 1.0 } else { -1.0 });
            let room = ray_solids(&pl.solids, chest, to, 2.0).unwrap_or(2.0);
            if room >= 1.9 {
                return (y, face);
            }
            if room > best.0 {
                best = (room, y, face);
            }
        }
    }
    (best.1, best.2)
}

impl World {
    // ----- where they are -----

    /// Where somebody is now: place-local feet, yaw, height. `None`: dead, or
    /// on a way that the page has not told of.
    pub(crate) fn folk_at(&self, i: usize) -> Option<(V3, f64, f64)> {
        let f = &self.region.folk;
        let s = f.list.get(i)?;
        let one = f.who.get(&i);
        if one.is_some_and(|o| o.dead.is_some()) {
            return None;
        }
        if let Some(h) = f.here.get(&i).filter(|h| self.t - h.t < HERE_S) {
            return Some((h.at, h.yaw, h.tall));
        }
        if s.way.is_some() {
            return None;
        }
        let tall = match one {
            Some(o) if self.t < o.hurt_until => LOW,
            _ if s.sit => SITS,
            _ => STANDS,
        };
        Some((s.at, s.yaw, tall))
    }

    /// Another part says where its own one is now ([`Folk::enlist`]).
    pub(crate) fn folk_put(&mut self, key: &str, at: V3, yaw: f64) {
        let t = self.t;
        let f = &mut self.region.folk;
        if let Some(i) = f.find(key) {
            let low = f.who.get(&i).is_some_and(|o| t < o.hurt_until);
            let tall = if low { LOW } else { STANDS };
            f.here.insert(i, Here { at, yaw, tall, t });
        }
    }

    /// The name of whoever has this place now.
    pub(crate) fn folk_name(&self, i: usize) -> String {
        let f = &self.region.folk;
        match f.who.get(&i).filter(|o| !o.name.is_empty()) {
            Some(o) => o.name.clone(),
            None => f.list[i].name.clone(),
        }
    }

    /// The organisation of a place.
    fn folk_org(&self, place: &str) -> String {
        self.node_of_place(place)
            .and_then(|n| self.region.data.node(&n).map(|n| n.org.clone()))
            .filter(|o| !o.is_empty())
            .unwrap_or_else(|| "port".into())
    }

    /// Does anybody of this place stand within `r` of a point?
    pub(crate) fn folk_about(&self, place: &str, p: V3, r: f64) -> bool {
        let f = &self.region.folk;
        let (Some(pl), Some((of, _))) = (self.places.get(place), f.of.get(place)) else {
            return false;
        };
        let l = pl.frame.to_local(p);
        of.iter().any(|i| dist(f.list[*i].at, l) < r)
    }

    // ----- what reaches them -----

    /// The first of these people that a ray meets: (metres, target, place).
    pub(crate) fn folk_ray(&self, o: V3, d: V3, max: f64) -> Option<(f64, String, String)> {
        let f = &self.region.folk;
        let mut best: Option<(f64, usize)> = None;
        for (pid, (of, far)) in &f.of {
            let Some(pl) = self.places.get(pid) else {
                continue;
            };
            if dist(pl.frame.origin, o) > far + max {
                continue;
            }
            let (lo, ld) = (pl.frame.to_local(o), pl.frame.dir_to_local(d));
            for i in of {
                let lim = best.map_or(max, |b| b.0);
                // Far from the line: most of them.
                let q = f.here.get(i).map_or(f.list[*i].at, |h| h.at);
                let rel = sub(q, lo);
                let k = dot(rel, ld);
                if k < -2.0 || k > lim + 2.0 || dist(mad(lo, ld, k), q) > 10.0 {
                    continue;
                }
                let Some((at, _, tall)) = self.folk_at(*i) else {
                    continue;
                };
                if let Some(t) = ray_capsule(lo, ld, at, tall, FOLK_R, lim) {
                    best = Some((t, *i));
                }
            }
        }
        best.map(|(t, i)| {
            let s = &f.list[i];
            (t, format!("folk:{}", s.key), s.place.clone())
        })
    }

    /// A shot met somebody: the target of [`World::folk_ray`].
    pub(crate) fn folk_hit(&mut self, target: &str, dmg: i64, at: V3, by: &str) {
        let key = target.strip_prefix("folk:").unwrap_or(target);
        let Some(i) = self.region.folk.find(key) else {
            return;
        };
        let Some((feet, _, tall)) = self.folk_at(i) else {
            return;
        };
        let Some(pl) = self.places.get(&self.region.folk.list[i].place) else {
            return;
        };
        let l = pl.frame.to_local(at);
        let push = sub(feet, [l[0], feet[1], l[2]]);
        let head = l[1] - feet[1] > tall - HEAD;
        let n = &self.region.folk.data.numbers;
        let dmg = if head {
            (dmg as f64 * n.head).max(n.head_least).round() as i64
        } else {
            dmg
        };
        self.folk_wound(i, dmg, push, at, by, "");
    }

    /// A burst or a blast: everybody within `r` whom it reaches takes `dmg`
    /// less with the distance.
    pub(crate) fn folk_blast(&mut self, at: V3, r: f64, dmg: i64, by: &str, how: &str) {
        let mut met: Vec<(usize, i64, V3, V3)> = Vec::new();
        let f = &self.region.folk;
        for (pid, (of, far)) in &f.of {
            let Some(pl) = self.places.get(pid) else {
                continue;
            };
            if dist(pl.frame.origin, at) > far + r {
                continue;
            }
            let l = pl.frame.to_local(at);
            for i in of {
                let Some((feet, _, tall)) = self.folk_at(*i) else {
                    continue;
                };
                let mid = [feet[0], feet[1] + tall * 0.6, feet[2]];
                let d = dist(mid, l);
                let c = pl.frame.to_system(mid);
                if d >= r || !self.burst_reaches(at, c) {
                    continue;
                }
                let k = (1.0 - (d - 1.2).max(0.0) / (r - 1.2).max(0.1)).clamp(0.0, 1.0);
                let push = sub(mid, l);
                met.push((*i, (dmg as f64 * k.powf(1.4)).round() as i64, push, c));
            }
        }
        for (i, dmg, push, c) in met {
            self.folk_wound(i, dmg.max(1), push, c, by, how);
        }
    }

    /// The vehicle that the player drives meets somebody.
    fn folk_wheels(&mut self) {
        let Some((n, 0)) = self.region.fleet.player else {
            return;
        };
        let k = self.region.folk.data.numbers.clone();
        let c = &self.region.fleet.cars[n];
        let v = len(c.vel);
        if v < k.car_from || c.wreck {
            return;
        }
        let Some(d) = self.fleet_def(n) else { return };
        let (hw, hl) = (d.wid * 0.5 + 0.1, d.len * 0.5 + 0.15);
        let (now, mid, going) = (self.t, c.pos, c.vel);
        let mut met: Vec<(usize, V3)> = Vec::new();
        for (pid, (of, far)) in &self.region.folk.of {
            let Some(pl) = self.places.get(pid) else {
                continue;
            };
            if dist(pl.frame.origin, mid) > far + 10.0 {
                continue;
            }
            for i in of {
                let Some((feet, _, _)) = self.folk_at(*i) else {
                    continue;
                };
                let p = pl.frame.to_system(feet);
                if dist(p, mid) > hl + 2.0 {
                    continue;
                }
                let l = c.to_local(p);
                if l[0].abs() < hw && l[2].abs() < hl && l[1] > -1.0 && l[1] < d.hei {
                    met.push((*i, p));
                }
            }
        }
        for (i, p) in met {
            let f = &mut self.region.folk;
            if f.run.insert(i, now + 1.5).is_some_and(|t| now < t) {
                continue;
            }
            let place = f.list[i].place.clone();
            let push = (self.places.get(&place)).map_or(going, |pl| pl.frame.dir_to_local(going));
            let dmg = ((v - k.car_from * 0.5) * k.car_k).round() as i64;
            self.fact("run_over", json!({"at": p, "v": v}));
            self.folk_wound(i, dmg.max(5), push, p, "player", "машиной");
        }
    }

    /// Somebody takes `dmg` pushed this way (place-local) at a system point.
    /// `how` says with what, when it was not a shot.
    fn folk_wound(&mut self, i: usize, dmg: i64, push: V3, at: V3, by: &str, how: &str) {
        let now = self.t;
        let data = self.region.folk.data.clone();
        let k = &data.numbers;
        let s = self.region.folk.list[i].clone();
        let full = if s.guard { k.guard_hp } else { k.hp };
        let one = self.region.folk.who.entry(i).or_insert_with(|| One {
            hp: full,
            ..One::default()
        });
        if one.dead.is_some() {
            return;
        }
        let fresh = now >= one.hurt_until;
        // A burst is one deed; a shot at the same one much later is another.
        let deed = fresh || now - one.hit_t > ONE_DEED_S;
        one.hit_t = now;
        one.hp = (one.hp - dmg).max(0);
        one.hurt_until = now + k.hurt_s;
        let hp = one.hp;
        let name = self.folk_name(i);
        self.law_hits(&s.id, now + k.hurt_s);
        if hp > 0 {
            if fresh {
                self.fact(
                    "person_hit",
                    json!({"place": s.place, "spot": s.id, "key": s.key, "name": name, "at": at,
                           "s": k.hurt_s, "health": hp, "by": by}),
                );
            }
            if by == "player" && deed {
                let what = if how.is_empty() {
                    format!("ранен человек: {name}")
                } else {
                    format!("ранен человек ({how}): {name}")
                };
                self.folk_blood(&s.place, at, "wound", &what);
            }
            return;
        }
        self.folk_dies(i, push, at, by);
        if by == "player" {
            let what = if how.is_empty() {
                format!("убит человек: {name}")
            } else {
                format!("убит человек ({how}): {name}")
            };
            self.folk_blood(&s.place, at, "murder", &what);
        }
    }

    /// Somebody dies where they are.
    fn folk_dies(&mut self, i: usize, push: V3, at: V3, by: &str) {
        let now = self.t;
        let s = self.region.folk.list[i].clone();
        let (feet, yaw) = {
            let f = &self.region.folk;
            let h = f.here.get(&i).filter(|h| now - h.t < HERE_S);
            h.map_or((s.at, s.yaw), |h| (h.at, h.yaw))
        };
        let Some(pl) = self.places.get(&s.place) else {
            return;
        };
        // Who sits stays on the seat.
        let (yaw, face) = if s.sit {
            (yaw, true)
        } else {
            falls(pl, feet, yaw, push)
        };
        let to = scale(ahead(yaw), if face { 1.0 } else { -1.0 });
        let mid = if s.sit { feet } else { mad(feet, to, 0.85) };
        let pos = pl.frame.to_system(mid);
        let name = self.folk_name(i);
        let no = self.region.folk.who.get(&i).map_or(0, |o| o.no);
        let seed = hash3(self.seed ^ 0xB0D1, i as i64, i64::from(no), 3);
        let org = self.folk_org(&s.place);
        let owner = (org != "rust").then_some(org);
        let body = self.folk_body(
            &format!("{name}, {}", s.role),
            &s.set,
            owner.as_deref(),
            TLoc::World { pos, yaw },
            seed,
        );
        let f = &mut self.region.folk;
        f.here.remove(&i);
        if let Some(o) = f.who.get_mut(&i) {
            *o = One {
                hp: 0,
                dead: Some(now),
                at: feet,
                yaw,
                face,
                sit: s.sit,
                body: body.clone(),
                ..o.clone()
            };
        }
        f.bodies.push(Body {
            thing: body.clone(),
            of: s.key.clone(),
            t: now,
        });
        self.law_silent(&s.id);
        self.fact(
            "person_down",
            json!({"place": s.place, "spot": s.id, "key": s.key, "name": name, "at": at,
                   "thing": body, "by": by}),
        );
        // Those who saw it do not forget it in a moment.
        self.startle(at);
        let until = now + self.region.folk.data.numbers.fear_s;
        if let Some(p) = self.impact.panic.as_mut().filter(|p| p.at == at) {
            p.until = p.until.max(until);
        }
    }

    /// The law hears of a wound or of a death by the player's hand. The shots
    /// that were just heard, and a wound before a death, are this very deed.
    /// In a fight for one's own life nobody asks about a stray bolt.
    fn folk_blood(&mut self, place: &str, at: V3, kind: &str, how: &str) {
        let now = self.t;
        let raid = (self.region.squads.groups.iter())
            .filter(|g| g.side == Side::Rust)
            .flat_map(|g| &g.men)
            .any(|m| m.fights() && dist(m.pos, at) < 150.0);
        let hit = now - self.fight.fighter.last_hit_t < DEFENCE_S;
        let defends = raid || (hit && now - self.guard.last_fire > DEFENCE_S);
        if defends || self.law_holds() || self.prison_holds() {
            return;
        }
        let org = self.folk_org(place);
        self.region.folk.blood = Some((org.clone(), now));
        let grave = |k: &str| match k {
            "gunfire" => 1,
            "wound" => 2,
            "murder" => 3,
            _ => 0,
        };
        let same = (self.region.law.deeds.iter_mut())
            .find(|d| d.org == org && now - d.t < ONE_DEED_S && grave(d.kind.as_str()) > 0);
        if let Some(d) = same {
            // The gravest name of it is what the witnesses tell.
            if grave(d.kind.as_str()) < grave(kind) {
                d.kind = kind.into();
                d.how = how.into();
                self.fact(
                    "crime",
                    json!({"crime": kind, "org": org, "at": at, "how": how}),
                );
            }
            return;
        }
        self.law_crime(kind, &org, at, how);
    }

    /// The noise of the shots is a part of a deed of blood that the law has.
    pub(crate) fn folk_told(&self, org: &str) -> bool {
        let b = &self.region.folk.blood;
        b.as_ref()
            .is_some_and(|(o, t)| o == org && self.t - t < ONE_DEED_S)
    }

    // ----- bodies -----

    /// A body with everything that a set of belongings gives.
    fn folk_body(
        &mut self,
        name: &str,
        set: &str,
        owner: Option<&str>,
        loc: TLoc,
        seed: u64,
    ) -> String {
        let id = self.thing_make("body", json!({"name": name}), loc);
        if id.is_empty() {
            return id;
        }
        let data = self.region.folk.data.clone();
        for (j, d) in data.sets.get(set).map_or(&[][..], |l| l).iter().enumerate() {
            let h = hash3(seed, j as i64, 5, 9);
            if unit(h, 1) >= d.p {
                continue;
            }
            let more = (d.m - d.n).max(0) as f64 + 1.0;
            let n = d.n
                + if d.m > d.n {
                    (unit(h, 2) * more) as i64
                } else {
                    0
                };
            for k in 0..n {
                self.folk_gives(d, &id, owner, hash3(h, k, 1, 2));
            }
        }
        id
    }

    /// One of the belongings goes into a body.
    fn folk_gives(&mut self, d: &HasDef, body: &str, owner: Option<&str>, h: u64) {
        let loc = TLoc::Box { id: body.into() };
        let fd = self.fdata();
        // A weapon with its passport and what is left in its cell.
        if let Some(w) = fd.weapons.get(&d.k) {
            let q = 440 + (unit(h, 3) * 170.0) as i64;
            let parts = w.factory.clone();
            let by = match owner {
                Some("garrison") => "гарнизон",
                Some(_) => "завод",
                None => "Ржавые",
            };
            let id = self.arms_make(&d.k, &parts, q, by, owner, loc);
            let full = self.arms_cell_of(&id, &d.k);
            let left = (full as f64 * (0.4 + 0.6 * unit(h, 4))).floor() as i64;
            self.region.arms.cells.insert(id, left);
            return;
        }
        let mut with = if d.with.is_object() {
            d.with.clone()
        } else {
            json!({})
        };
        with["owner"] = json!(owner);
        // A part for a bench is a part of something.
        if d.k == "part" {
            let n = (unit(h, 5) * fd.parts.len() as f64) as usize;
            let Some((id, p)) = fd.parts.iter().nth(n) else {
                return;
            };
            let q = 380 + (unit(h, 6) * 260.0) as i64;
            with["name"] = json!(p.name);
            with["g"] = json!(p.g);
            with["module"] =
                json!({"type": "part", "part": id, "q": q, "own": false, "by": "завод"});
        }
        self.thing_make(&d.k, with, loc);
    }

    /// Somebody of another part fell (a squad's man, a gunman of an outpost, a
    /// guard of the prison): a body with what his side has on them. `of` is
    /// his target; that part draws him and says how long he lies.
    pub(crate) fn folk_fallen(&mut self, of: &str, name: &str, set: &str, pos: V3, yaw: f64) {
        if !self.region.on || self.region.folk.bodies.iter().any(|b| b.of == of) {
            return;
        }
        let n = self.region.folk.bodies.len() as i64;
        let seed = hash3(
            self.seed ^ 0xB0D2,
            of.len() as i64,
            (self.t * 10.0) as i64,
            n,
        );
        let owner = matches!(set, "warder" | "soldier").then_some("garrison");
        let body = self.folk_body(name, set, owner, TLoc::World { pos, yaw }, seed);
        self.region.folk.bodies.push(Body {
            thing: body,
            of: of.into(),
            t: self.t,
        });
    }

    /// Does the one lie there still whose body another part draws?
    fn folk_lies(&self, of: &str) -> bool {
        if let Some(id) = of.strip_prefix("guard:") {
            return self.prison_down(id);
        }
        if of.starts_with("aid:") {
            return self.aid_lies();
        }
        if of.starts_with("road:") {
            return self.calls_lies(of);
        }
        if of.starts_with("out:") {
            return self.oust_lies(of);
        }
        if let Some(id) = of.strip_prefix("npc:") {
            let mut all = self.fight.outposts.iter().flat_map(|o| &o.npcs);
            return all.any(|n| n.id == id && n.state == "down");
        }
        of.strip_prefix("squad:")
            .and_then(|s| s.rsplit_once('/'))
            .is_some_and(|(g, _)| self.region.squads.groups.iter().any(|x| x.id == g))
    }

    /// Is somebody of a place alive and there to answer?
    pub(crate) fn folk_there(&self, place: &str, id: &str) -> bool {
        let f = &self.region.folk;
        let Some((of, _)) = f.of.get(place) else {
            return true;
        };
        let one = of.iter().find(|i| f.list[**i].id == id);
        !one.is_some_and(|i| f.who.get(i).is_some_and(|o| o.dead.is_some()))
    }

    /// Every post of a place is manned again (a prisoner is brought there).
    pub(crate) fn folk_manned(&mut self, place: &str) {
        let f = &self.region.folk;
        let dead: Vec<usize> = (f.who.iter())
            .filter(|(i, o)| o.dead.is_some() && f.list[**i].place == place)
            .map(|x| *x.0)
            .collect();
        for i in dead {
            let body = self.region.folk.who[&i].body.clone();
            self.region.folk.bodies.retain(|b| b.thing != body);
            self.folk_clear(&body);
            self.folk_next(i);
        }
    }

    /// A body is taken away, with everything that nobody took out of it.
    fn folk_clear(&mut self, thing: &str) {
        let inside = TLoc::Box { id: thing.into() };
        let things = &self.region.person.things;
        let left: Vec<String> = (things.iter())
            .filter(|t| t.loc == inside)
            .map(|t| t.id.clone())
            .collect();
        for id in left {
            self.region.arms.cells.remove(&id);
            self.thing_gone(&id, "убрано");
        }
        if self.thing(thing).is_some() {
            self.thing_gone(thing, "убрано");
        }
    }

    // ----- the four functions of a part -----

    pub(crate) fn folk_tick(&mut self) {
        self.folk_wheels();
        let now = self.t;
        let f = &mut self.region.folk;
        f.here.retain(|_, h| now - h.t < HERE_S);
        if (f.who.is_empty() && f.bodies.is_empty()) || now - f.look_t < 0.5 {
            return;
        }
        f.look_t = now;
        f.run.retain(|_, t| now < *t);
        // Who was hurt is well again; the first ones are forgotten then.
        f.who
            .retain(|_, o| o.dead.is_some() || now < o.hurt_until || o.no > 0);
        let k = f.data.numbers.clone();
        let hp: Vec<usize> = (f.who.iter())
            .filter(|(_, o)| o.dead.is_none() && now >= o.hurt_until)
            .map(|x| *x.0)
            .collect();
        for i in hp {
            let full = if f.list[i].guard { k.guard_hp } else { k.hp };
            if let Some(o) = f.who.get_mut(&i) {
                o.hp = full;
            }
        }
        let eyes = self.region.person.eyes;
        let far = |p: Option<V3>, m: f64| match (eyes, p) {
            (Some(e), Some(p)) => dist(e, p) > m,
            _ => true,
        };
        // Bodies go when nobody looks.
        let over = (self.region.folk.bodies.len()).saturating_sub(k.most);
        let list = std::mem::take(&mut self.region.folk.bodies);
        let mut left = Vec::with_capacity(list.len());
        for (n, b) in list.into_iter().enumerate() {
            let at = self.thing(&b.thing).and_then(|t| self.thing_pos(&t));
            let own = b.of.contains(':');
            let gone = if own {
                !self.folk_lies(&b.of)
            } else {
                (now - b.t > k.body_s && far(at, k.far)) || (n < over && far(at, 25.0))
            };
            if !gone {
                left.push(b);
                continue;
            }
            self.folk_clear(&b.thing);
            if !own && let Some(i) = self.region.folk.find(&b.of) {
                if let Some(o) = self.region.folk.who.get_mut(&i) {
                    o.body.clear();
                }
                self.fact("person_gone", json!({"key": b.of}));
            }
        }
        self.region.folk.bodies = left;
        // Somebody else takes the place.
        let next: Vec<usize> = (self.region.folk.who.iter())
            .filter(|(_, o)| o.body.is_empty() && o.dead.is_some_and(|t| now - t > k.next_s))
            .map(|x| *x.0)
            .collect();
        for i in next {
            let s = self.region.folk.list[i].clone();
            let at = (self.places.get(&s.place)).map(|p| p.frame.to_system(s.at));
            if !far(at, k.far) {
                continue;
            }
            self.folk_next(i);
            self.fact(
                "person_new",
                json!({"key": s.key, "place": s.place, "name": self.folk_name(i)}),
            );
        }
    }

    /// Another person has the place of the dead one.
    fn folk_next(&mut self, i: usize) {
        let f = &mut self.region.folk;
        let s = f.list[i].clone();
        let k = &f.data.numbers;
        let hp = if s.guard { k.guard_hp } else { k.hp };
        let Some(o) = f.who.get_mut(&i) else { return };
        let no = o.no + 1;
        let h = hash3(self.seed ^ 0x3E77, i as i64, i64::from(no), 1);
        // A post keeps its name.
        let name = if s.guard { s.name } else { f.data.name(h) };
        *o = One {
            hp,
            no,
            name,
            ..One::default()
        };
        self.law_speaks(&s.id);
    }

    /// `folk_here {list: [[key, x, y, z, yaw, tall], …]}`: where these people
    /// are now, place-local. The page tells of those who walk or stepped
    /// aside, before a shot of the player and while a weapon is out.
    pub(crate) fn folk_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        (kind == "folk_here").then(|| self.a_folk_here(a))
    }

    fn a_folk_here(&mut self, a: &Value) -> Res<Value> {
        let eyes = self.person_at().ok_or("глаз здесь нет")?;
        let list = a["list"].as_array().ok_or("нет list")?;
        let now = self.t;
        let mut n = 0;
        for x in list.iter().take(64) {
            let key = x[0].as_str().unwrap_or("");
            let num = |j: usize| x[j].as_f64().filter(|v| v.is_finite());
            let (Some(px), Some(py), Some(pz), Some(yaw)) = (num(1), num(2), num(3), num(4)) else {
                continue;
            };
            let Some(i) = self.region.folk.find(key) else {
                continue;
            };
            let s = &self.region.folk.list[i];
            let at = [px, py, pz];
            // Nobody is where they cannot be.
            let true_ = match &s.way {
                Some(w) => off_way(at, w) < ASIDE,
                None => dist(at, s.at) < ASIDE,
            } && (py - s.at[1]).abs() < 1.2;
            let Some(pl) = self.places.get(&s.place).filter(|_| true_) else {
                continue;
            };
            if dist(pl.frame.to_system(at), eyes) > 140.0 {
                continue;
            }
            let tall = num(5).unwrap_or(STANDS).clamp(0.6, 1.95);
            let h = Here {
                at,
                yaw,
                tall,
                t: now,
            };
            self.region.folk.here.insert(i, h);
            n += 1;
        }
        Ok(json!({"seen": n}))
    }

    /// Who was touched, for the page; it draws them.
    pub(crate) fn folk_json(&self) -> Value {
        let f = &self.region.folk;
        let who: Vec<Value> = (f.who.iter())
            .map(|(i, o)| {
                let s = &f.list[*i];
                let mut v = json!({"key": s.key, "hp": o.hp, "no": o.no, "name": self.folk_name(*i),
                                   "role": s.role});
                if self.t < o.hurt_until && o.dead.is_none() {
                    v["hurt"] = json!(o.hurt_until);
                }
                if let Some(t) = o.dead {
                    v["dead"] = json!(t);
                    v["at"] = json!(o.at);
                    v["yaw"] = json!(o.yaw);
                    v["face"] = json!(o.face);
                    v["sit"] = json!(o.sit);
                    v["body"] = json!(o.body);
                }
                v
            })
            .collect();
        json!({"who": who, "bodies": f.bodies.iter().map(|b| [&b.thing, &b.of]).collect::<Vec<_>>()})
    }

    /// Everybody is well and in their place again (the debugger's starts).
    pub(crate) fn folk_calm(&mut self) {
        let list = std::mem::take(&mut self.region.folk.bodies);
        for b in list {
            self.folk_clear(&b.thing);
        }
        let who = std::mem::take(&mut self.region.folk.who);
        for i in who.keys() {
            let id = self.region.folk.list[*i].id.clone();
            self.law_speaks(&id);
        }
        self.region.folk.blood = None;
    }

    pub(crate) fn folk_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "folk" {
            return None;
        }
        Some(match stage {
            "hall" => Ok(json!({"place": "hub", "spot": "hub_clerk"})),
            "court" => Ok(json!({"place": "city", "spot": Value::Null})),
            "body" => {
                let key = "hub/hub_changer";
                let Some(i) = self.region.folk.find(key) else {
                    return Some(Err("здесь никого нет".into()));
                };
                let s = &self.region.folk.list[i];
                let at = (self.places.get(&s.place)).map_or(s.at, |p| p.frame.to_system(s.at));
                self.folk_wound(i, 1_000, [0.0, 0.0, 1.0], at, "отладчик", "");
                self.impact.panic = None;
                // He has lain there for a while.
                let since = self.t - 10.0;
                if let Some(o) = self.region.folk.who.get_mut(&i) {
                    o.dead = Some(since);
                }
                Ok(json!({"place": "hub", "key": key}))
            }
            _ => return None,
        })
    }
}
