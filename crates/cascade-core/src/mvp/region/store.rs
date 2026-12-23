//! The person's own stores: a hatch in the wall at every large place
//! (ADR 0089).
//!
//! One store a place, reached from every hatch of it. A thing is laid into the
//! hatch by hand, the door slides down, the belt under the floor takes it to the
//! vault. What is asked for at the screen comes back by the same belt, lies on
//! the rollers of the hatch and waits there for a hand. A bag or a box goes with
//! all that is in it. The room is litres and the longest side, it costs nothing.
//!
//! Between the stores the post takes things: over the roads of the district and
//! with the boats between the ports, for whole credits. What has just left that
//! way takes the parcel along (a truck of the network, a boat of the lanes);
//! when nothing leaves for a while, the post's own van or boat goes. Everything
//! is insured: a wreck makes a parcel late, never lost.
//!
//! A thing in a store is a thing like any other ([`TLoc::Store`]): it is in
//! exactly one place at every moment, so nothing can be lost or doubled. On the
//! way it is in the store called [`WAY`]. A death or an arrest touches only what
//! the person carries.
//!
//! The hatches of the district are spots `store` of its places
//! (`apps/mvp/tools/region/*.mjs`), the others stand in `data/mvp-stores.json`
//! and get their bodies from here ([`bodies`]).
use super::super::World;
use super::super::economy::Res;
use super::super::lanes;
use super::super::math::{V3, add, dist, scale};
use super::super::places::Places;
use super::local3;
use super::net::Phase;
use super::person::{REACH, TLoc, Thing, too_long};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};
use std::collections::BTreeMap;

/// The debugger's starts: the store that gets a dozen different things.
pub const STAGES: &[&str] = &[
    "city",
    "station",
    "belt_station",
    "settlement",
    "hub",
    "works",
    "garrison",
    "farm",
    "camp",
];
/// Where a thing is while the post has it.
pub const WAY: &str = "way";
/// So many things may be on their way up to one hatch.
const QUEUE: usize = 8;
/// How often the post looks at its carriers, seconds.
const STEP: f64 = 0.5;

/// The belt between a hatch and the vault.
#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct Belt {
    /// How a capsule speeds up and brakes, m/s², and its best speed, m/s.
    a: f64,
    v: f64,
    /// Seconds: the vault finds a thing; the next one comes behind it.
    pick_s: f64,
    gap_s: f64,
    /// Seconds: a thing rolls out into the hatch, or away from it.
    out_s: f64,
    in_s: f64,
    /// Nobody within so many metres for so long: what lies in the hatch goes
    /// back into the vault.
    near_m: f64,
    alone_s: f64,
}

/// The post between the stores: times and prices.
#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct Post {
    road_ms: f64,
    /// Seconds to load and unload, and to wait for a carrier that goes anyway.
    load_s: f64,
    road_wait_s: f64,
    boat_wait_s: f64,
    /// Seconds more after a wreck or a robbery.
    late_s: f64,
    /// Credits: a road and each of its kilometres, a flight and each of its
    /// minutes, each litre of the thing.
    road: f64,
    km: f64,
    boat: f64,
    minute: f64,
    litre: f64,
}

/// A store: its names, its node in the district, its port on the lanes.
#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub struct StoreDef {
    pub name: String,
    pub short: String,
    #[serde(default)]
    pub node: Option<String>,
    #[serde(default)]
    pub port: Option<String>,
}

/// A hatch: where it stands and how far the vault is.
#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub struct Hatch {
    pub id: String,
    pub store: String,
    pub place: String,
    pub name: String,
    /// The foot of the wall behind it, in the metres of its place.
    pub pos: V3,
    /// Out of the wall, degrees (0 looks along −z, + left): a right angle.
    pub yaw: f64,
    /// Metres of belt to the vault.
    pub way: f64,
    /// The middle of the opening in the system frame.
    #[serde(skip)]
    pub sys: V3,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct Data {
    litres: f64,
    cm: i64,
    /// The cabinet: across, up, out of the wall; the opening: the bed over the
    /// floor, across, up.
    size: V3,
    open: V3,
    belt: Belt,
    post: Post,
    stores: BTreeMap<String, StoreDef>,
    hatches: Vec<Hatch>,
}

fn data() -> &'static Data {
    static DATA: std::sync::OnceLock<Data> = std::sync::OnceLock::new();
    DATA.get_or_init(|| {
        serde_json::from_str(include_str!("../../../data/mvp-stores.json")).unwrap_or_default()
    })
}

/// The cabinets that stand in places which are not the district's own, as boxes
/// that block: laid over the places' data ([`Places::load`]). The page draws
/// them itself (`apps/mvp/src/region/stores.mjs`).
pub(crate) fn bodies() -> Value {
    let mut out = Map::new();
    for h in &data().hatches {
        let (min, max) = h.body();
        let s = json!({"id": format!("{}_box", h.id), "kind": "store", "min": min, "max": max, "hidden": true});
        out.entry(h.place.clone())
            .or_insert_with(|| json!({"solids": []}))["solids"]
            .as_array_mut()
            .expect("a list")
            .push(s);
    }
    Value::Object(out)
}

impl Hatch {
    /// Out of the wall.
    fn out(&self) -> V3 {
        let a = self.yaw.to_radians();
        [-a.sin().round(), 0.0, -a.cos().round()]
    }
    /// The middle of its opening, in the metres of its place.
    pub fn mouth(&self) -> V3 {
        let d = data();
        let up = [0.0, d.open[0] + d.open[2] * 0.5, 0.0];
        add(add(self.pos, scale(self.out(), d.size[2])), up)
    }
    /// The box of the cabinet.
    pub fn body(&self) -> (V3, V3) {
        let ([w, h, d], o) = (data().size, self.out());
        // Along the wall the width, out of it the depth.
        let along = if o[0].abs() > 0.5 {
            [0.0, 0.0, w * 0.5]
        } else {
            [w * 0.5, 0.0, 0.0]
        };
        let (a, b) = (self.pos, add(self.pos, scale(o, d)));
        let lo = |i: usize| a[i].min(b[i]) - along[i];
        let hi = |i: usize| a[i].max(b[i]) + along[i];
        ([lo(0), a[1], lo(2)], [hi(0), a[1] + h, hi(2)])
    }
    /// Seconds of the belt to the vault: it speeds up, runs and brakes.
    fn line_s(&self) -> f64 {
        let b = &data().belt;
        let v = (self.way * b.a).sqrt().min(b.v).max(0.1);
        self.way / v + v / b.a.max(0.1)
    }
}

/// What moves in a hatch: out to the hand, or away into the vault.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Move {
    pub thing: String,
    pub out: bool,
    pub t0: f64,
    pub t1: f64,
}

/// A thing that was asked for: `at` it is behind the flap.
#[derive(Clone, Debug, PartialEq)]
pub struct Order {
    pub thing: String,
    pub at: f64,
}

/// The changing part of a hatch.
#[derive(Clone, Debug, Default)]
pub struct Gate {
    /// It lies on the rollers and waits for a hand.
    pub lies: Option<String>,
    pub moves: Option<Move>,
    pub queue: Vec<Order>,
    /// Seconds that nobody is near, while it holds something.
    alone: f64,
}

/// A part of a way: over a road between two nodes, or a flight between ports.
#[derive(Clone, Debug, PartialEq)]
pub struct Leg {
    pub road: bool,
    pub from: String,
    pub to: String,
}

/// Who has a parcel now.
#[derive(Clone, Debug, PartialEq)]
pub enum Ride {
    /// It waits for what goes there anyway, but not after `until`.
    Wait {
        until: f64,
    },
    /// In a truck of the network (its id), in a boat of the lanes (its number).
    Truck {
        id: String,
        t0: f64,
    },
    Boat {
        k: usize,
        t0: f64,
    },
    /// The post's own van or boat.
    Post {
        t0: f64,
        t1: f64,
    },
}

/// Things that the post takes from one store to another.
#[derive(Clone, Debug, PartialEq)]
pub struct Parcel {
    pub id: String,
    pub things: Vec<String>,
    pub from: String,
    pub to: String,
    pub legs: Vec<Leg>,
    /// The leg it is on.
    pub k: usize,
    pub ride: Ride,
    pub credits: i64,
    /// When it was given, and when it should be there at the latest.
    pub t: f64,
    pub due: f64,
    /// A wreck or a robbery held it up.
    pub late: bool,
}

/// Every hatch, what goes on in them, and the post.
#[derive(Clone, Debug, Default)]
pub struct Stores {
    pub hatches: Vec<Hatch>,
    pub gates: Vec<Gate>,
    pub parcels: Vec<Parcel>,
    next: u64,
    acc: f64,
    /// Did it drive (fly) at the last look?
    trucks: Vec<bool>,
    boats: Vec<bool>,
}

impl Stores {
    pub fn new(places: &Places) -> Stores {
        let mut hatches: Vec<Hatch> = data().hatches.clone();
        for (place, p) in &places.list {
            for s in p.spots.iter().filter(|s| s["kind"] == "store") {
                let text = |k: &str| s[k].as_str().unwrap_or("").to_string();
                hatches.push(Hatch {
                    id: text("id"),
                    store: s["store"].as_str().unwrap_or(place).to_string(),
                    place: place.clone(),
                    name: text("name"),
                    pos: local3(&s["foot"]).unwrap_or_default(),
                    yaw: s["yaw"].as_f64().unwrap_or(0.0),
                    way: s["way"].as_f64().unwrap_or(30.0),
                    sys: [0.0; 3],
                });
            }
        }
        hatches.retain(|h| places.get(&h.place).is_some() && data().stores.contains_key(&h.store));
        for h in &mut hatches {
            if let Some(p) = places.get(&h.place) {
                h.sys = p.frame.to_system(h.mouth());
            }
        }
        Stores {
            gates: vec![Gate::default(); hatches.len()],
            hatches,
            ..Stores::default()
        }
    }

    pub fn hatch(&self, id: &str) -> Option<usize> {
        self.hatches.iter().position(|h| h.id == id)
    }
    /// The parcel that has this thing.
    pub fn parcel_of(&self, thing: &str) -> Option<&Parcel> {
        self.parcels
            .iter()
            .find(|p| p.things.iter().any(|t| t == thing))
    }
}

/// Litres in the player's words: «0,6», «12».
fn litres(x: f64) -> String {
    let x = (x * 10.0).round() / 10.0;
    format!("{x}").replace('.', ",")
}

fn short(store: &str) -> &'static str {
    data().stores.get(store).map_or("", |s| s.short.as_str())
}

/// The store a thing lies in, if it does.
fn store_of(t: &Thing) -> Option<&str> {
    match &t.loc {
        TLoc::Store { place } if place != WAY => Some(place),
        _ => None,
    }
}

impl World {
    // ----- what others may ask -----

    /// Is this thing in a store or with the post, alone or in a bag there? It
    /// is cold there: nothing spoils.
    pub(crate) fn thing_stored(&self, t: &Thing) -> bool {
        match &t.loc {
            TLoc::Store { .. } => true,
            TLoc::Box { id } => {
                (self.region.person.get(id)).is_some_and(|b| matches!(b.loc, TLoc::Store { .. }))
            }
            _ => false,
        }
    }

    /// Litres that a thing takes on a shelf: a soft bag swells with what is in
    /// it, a hard box does not.
    fn store_vol(&self, t: &Thing) -> f64 {
        let Some(d) = self.thing_def(&t.kind) else {
            return 0.0;
        };
        if d.cap > d.vol {
            d.vol + self.box_volume(&t.id).0
        } else {
            d.vol
        }
    }

    /// Litres in a store, with what is on its way there.
    fn store_used(&self, store: &str) -> f64 {
        let st = &self.region.store;
        let comes = |id: &str| st.parcel_of(id).is_some_and(|p| p.to == store);
        (self.region.person.things.iter())
            .filter(|t| match &t.loc {
                TLoc::Store { place } => place == store || (place == WAY && comes(&t.id)),
                _ => false,
            })
            .map(|t| self.store_vol(t))
            .sum()
    }

    /// Why a thing does not go into a store, if it does not.
    pub(crate) fn store_refuses(&self, store: &str, t: &Thing) -> Option<String> {
        if self.thing_def(&t.kind).is_some_and(|d| d.class == "body") {
            return Some("людей сюда не кладут".into());
        }
        if let Some(why) = too_long(self.thing_cm(t), data().cm) {
            return Some(why);
        }
        let (need, left) = (self.store_vol(t), data().litres - self.store_used(store));
        (need > left + 1e-9).then(|| {
            format!(
                "хранилище «{}» полное: нужно {} л, свободно {} л",
                short(store),
                litres(need),
                litres(left.max(0.0))
            )
        })
    }

    // ----- time -----

    pub(crate) fn store_tick(&mut self, dt: f64) {
        for i in 0..self.region.store.gates.len() {
            self.gate_tick(i, dt);
        }
        self.region.store.acc += dt;
        if self.region.store.acc >= STEP {
            self.region.store.acc = 0.0;
            self.post_tick();
        }
    }

    /// One hatch: what moves in it arrives, the next one of the queue rolls out,
    /// and what nobody takes goes back.
    fn gate_tick(&mut self, i: usize, dt: f64) {
        let (now, eyes, b) = (self.t, self.person_at(), &data().belt);
        let st = &mut self.region.store;
        let (h, g) = (&st.hatches[i], &mut st.gates[i]);
        if g.lies.is_none() && g.moves.is_none() && g.queue.is_empty() {
            return;
        }
        let mut facts: Vec<(&str, Value)> = Vec::new();
        if let Some(m) = g.moves.take_if(|m| now >= m.t1)
            && m.out
        {
            facts.push((
                "store_ready",
                json!({"hatch": h.id, "store": h.store, "thing": m.thing}),
            ));
            g.lies = Some(m.thing);
        }
        let near = eyes.is_none_or(|e| dist(e, h.sys) < b.near_m);
        g.alone = if near { 0.0 } else { g.alone + dt };
        if g.alone > b.alone_s {
            g.queue.clear();
            if g.moves.is_none()
                && let Some(thing) = g.lies.take()
            {
                facts.push((
                    "store_back",
                    json!({"hatch": h.id, "store": h.store, "thing": thing}),
                ));
                g.moves = Some(Move {
                    thing,
                    out: false,
                    t0: now,
                    t1: now + b.in_s,
                });
            }
        }
        if g.moves.is_none() && g.lies.is_none() && g.queue.first().is_some_and(|o| o.at <= now) {
            let o = g.queue.remove(0);
            g.moves = Some(Move {
                thing: o.thing,
                out: true,
                t0: now,
                t1: now + b.out_s,
            });
        }
        for (k, v) in facts {
            self.fact(k, v);
        }
    }

    // ----- the acts -----

    pub(crate) fn store_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "store_put" => self.a_store_put(a),
            "store_call" => self.a_store_call(a),
            "store_cancel" => self.a_store_cancel(a),
            "store_take" => self.a_store_take(a),
            "store_unpack" => self.a_store_unpack(a),
            "store_quote" => self.a_store_quote(a),
            "store_send" => self.a_store_send(a),
            _ => return None,
        })
    }

    /// The hatch that an act names, with the eyes before it.
    fn hatch_at(&self, a: &Value) -> Res<usize> {
        let p = self.actor_pos(a)?;
        let id = a["hatch"].as_str().ok_or("нет hatch")?;
        let i = self.region.store.hatch(id).ok_or("такого люка нет")?;
        let d = dist(self.region.store.hatches[i].sys, p);
        if d > REACH {
            return Err(format!("далеко до люка: {d:.1} м, нужно {REACH} м"));
        }
        Ok(i)
    }

    /// The thing of an act that lies in the store of this hatch.
    fn stored_here(&self, i: usize, a: &Value) -> Res<Thing> {
        let id = a["thing"].as_str().ok_or("нет thing")?;
        let t = self.thing(id).ok_or("нет такой вещи")?;
        let store = &self.region.store.hatches[i].store;
        match store_of(&t) {
            Some(s) if s == store => Ok(t),
            Some(s) => Err(format!("это лежит в другом хранилище: «{}»", short(s))),
            None if matches!(t.loc, TLoc::Store { .. }) => Err("эта вещь ещё в пути".into()),
            None => Err("этого в хранилище нет".into()),
        }
    }

    /// No hatch has anything to do with this thing any more; whoever had it on
    /// the rollers rolls it back in.
    fn store_free(&mut self, thing: &str) {
        let (now, in_s) = (self.t, data().belt.in_s);
        for g in &mut self.region.store.gates {
            g.queue.retain(|o| o.thing != thing);
            if g.moves.as_ref().is_some_and(|m| m.thing == thing && m.out) {
                g.moves = None;
                g.lies = Some(thing.to_string());
            }
            if g.lies.as_deref() == Some(thing) {
                g.lies = None;
                g.moves = Some(Move {
                    thing: thing.to_string(),
                    out: false,
                    t0: now,
                    t1: now + in_s,
                });
            }
        }
    }

    /// `store_put {hatch, thing?}`: what the hand holds (or this carried thing)
    /// is laid on the rollers, the hatch shuts, the belt takes it.
    fn a_store_put(&mut self, a: &Value) -> Res<Value> {
        let i = self.hatch_at(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => (self.thing(id))
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self
                .thing_in_hand()
                .ok_or("в руке ничего нет: возьмите то, что хотите сдать")?,
        };
        if self.region.arms.unpaid.contains_key(&t.id) {
            return Err("сначала оплатите: вещь из оружейной".into());
        }
        let g = &self.region.store.gates[i];
        if let Some(x) = g.lies.as_ref().and_then(|id| self.thing(id)) {
            return Err(format!("в люке лежит «{}»: заберите", x.name));
        }
        if g.moves.is_some() {
            return Err("люк занят: одну секунду".into());
        }
        let (hatch, store) = {
            let h = &self.region.store.hatches[i];
            (h.id.clone(), h.store.clone())
        };
        if let Some(why) = self.store_refuses(&store, &t) {
            return Err(why);
        }
        self.thing_move(
            &t.id,
            TLoc::Store {
                place: store.clone(),
            },
        );
        self.region.store.gates[i].moves = Some(Move {
            thing: t.id.clone(),
            out: false,
            t0: self.t,
            t1: self.t + data().belt.in_s,
        });
        self.fact(
            "store_put",
            json!({"hatch": hatch, "store": store, "thing": t.id, "grams": t.g()}),
        );
        Ok(json!({"thing": t.id, "store": store}))
    }

    /// `store_call {hatch, thing}`: the vault sends it up. Asked for at one
    /// hatch, it is not at another any more.
    fn a_store_call(&mut self, a: &Value) -> Res<Value> {
        let i = self.hatch_at(a)?;
        let t = self.stored_here(i, a)?;
        let g = &self.region.store.gates[i];
        let has = g.lies.as_deref() == Some(&t.id)
            || g.moves.as_ref().is_some_and(|m| m.out && m.thing == t.id);
        if has {
            return Err("уже в люке: возьмите".into());
        }
        if g.queue.iter().any(|o| o.thing == t.id) {
            return Err("уже едет".into());
        }
        if g.queue.len() >= QUEUE {
            return Err(format!("на ленте уже {QUEUE}: заберите готовое"));
        }
        self.store_free(&t.id);
        let (now, b) = (self.t, &data().belt);
        let st = &mut self.region.store;
        let h = &st.hatches[i];
        let g = &mut st.gates[i];
        let after = g.queue.last().map_or(0.0, |o| o.at + b.gap_s);
        // What has just gone down has to get there first.
        let down =
            (g.moves.as_ref()).map_or(0.0, |m| if m.thing == t.id { h.line_s() } else { 0.0 });
        let at = (now + b.pick_s + h.line_s() + down).max(after);
        g.queue.push(Order {
            thing: t.id.clone(),
            at,
        });
        g.alone = 0.0;
        let s = at + b.out_s - now;
        let f = json!({"hatch": h.id, "store": h.store, "thing": t.id, "s": s.round()});
        self.fact("store_called", f);
        Ok(json!({"thing": t.id, "s": s}))
    }

    /// `store_cancel {hatch, thing}`: it need not come.
    fn a_store_cancel(&mut self, a: &Value) -> Res<Value> {
        let i = self.hatch_at(a)?;
        let t = self.stored_here(i, a)?;
        let g = &mut self.region.store.gates[i];
        let n = g.queue.len();
        g.queue.retain(|o| o.thing != t.id);
        if g.queue.len() == n {
            return Err("её никто не вёз".into());
        }
        let hatch = self.region.store.hatches[i].id.clone();
        self.fact("store_cancelled", json!({"hatch": hatch, "thing": t.id}));
        Ok(json!({"thing": t.id}))
    }

    /// `store_take {hatch, to?: "stow"}`: what lies on the rollers into the hand;
    /// a pack onto a free back. When the hand is busy, or with `to`, it goes
    /// straight to where such things are worn ([`World::stow_place`]).
    fn a_store_take(&mut self, a: &Value) -> Res<Value> {
        let i = self.hatch_at(a)?;
        let id = (self.region.store.gates[i].lies.clone()).ok_or("в люке пусто")?;
        if a["thing"].as_str().is_some_and(|x| x != id) {
            return Err("в люке лежит другое".into());
        }
        let t = self.thing(&id).ok_or("в люке пусто")?;
        let worn = self.stow_place(&t);
        let busy = self.thing_in_hand().is_some();
        let r = match worn {
            Some(to) if busy || a["to"] == "stow" || to == TLoc::Back => {
                self.thing_move(&id, to.clone());
                json!({"thing": id, "to": to})
            }
            // It says what is in the hand, when that is why.
            _ => self.thing_to_hand(&id)?,
        };
        let st = &mut self.region.store;
        st.gates[i].lies = None;
        let f = json!({"hatch": st.hatches[i].id, "store": st.hatches[i].store, "thing": id});
        self.fact("store_taken", f);
        Ok(r)
    }

    /// `store_unpack {hatch, thing}`: the vault lays what is in a bag or a box
    /// on the shelves.
    fn a_store_unpack(&mut self, a: &Value) -> Res<Value> {
        let i = self.hatch_at(a)?;
        let bag = self.stored_here(i, a)?;
        let store = self.region.store.hatches[i].store.clone();
        let inside: Vec<Thing> = (self.region.person.things.iter())
            .filter(|t| matches!(&t.loc, TLoc::Box { id } if *id == bag.id))
            .cloned()
            .collect();
        if inside.is_empty() {
            return Err("внутри пусто".into());
        }
        // Out of a hard box the things take room of their own.
        let more: f64 = inside.iter().map(|t| self.store_vol(t)).sum();
        let swells = self.thing_def(&bag.kind).is_some_and(|d| d.cap > d.vol);
        let left = data().litres - self.store_used(&store);
        if !swells && more > left + 1e-9 {
            return Err(format!(
                "на полках мало места: нужно {} л, свободно {} л",
                litres(more),
                litres(left.max(0.0))
            ));
        }
        for t in &inside {
            self.thing_move(
                &t.id,
                TLoc::Store {
                    place: store.clone(),
                },
            );
        }
        self.fact(
            "store_unpacked",
            json!({"store": store, "thing": bag.id, "things": inside.len()}),
        );
        Ok(json!({"thing": bag.id, "things": inside.len()}))
    }

    // ----- the post -----

    /// The way between two stores: over the roads, by air, or by air to the
    /// port of the district and on by the road.
    fn post_way(&self, from: &str, to: &str) -> Option<Vec<Leg>> {
        let (a, b) = (data().stores.get(from)?, data().stores.get(to)?);
        let leg = |road: bool, a: &str, b: &str| Leg {
            road,
            from: a.into(),
            to: b.into(),
        };
        if from == to {
            return None;
        }
        if let (Some(a), Some(b)) = (&a.node, &b.node) {
            return Some(vec![leg(true, a, b)]);
        }
        if let (Some(a), Some(b)) = (&a.port, &b.port) {
            return Some(vec![leg(false, a, b)]);
        }
        // The port where the lanes meet the roads.
        let gate = (data().stores.values()).find(|s| s.port.is_some() && s.node.is_some())?;
        let (port, node) = (gate.port.as_ref()?, gate.node.as_ref()?);
        match (&a.port, &b.node, &a.node, &b.port) {
            (Some(a), Some(b), _, _) => Some(vec![leg(false, a, port), leg(true, node, b)]),
            (_, _, Some(a), Some(b)) => Some(vec![leg(true, a, node), leg(false, port, b)]),
            _ => None,
        }
    }

    /// Seconds of a leg from door to door, without the wait.
    fn leg_s(&self, l: &Leg) -> f64 {
        let p = &data().post;
        p.load_s
            + if l.road {
                (self.region.roads.route(&l.from, &l.to)).map_or(600.0, |r| r.len / p.road_ms)
            } else {
                (self.lanes.flight_s(&l.from, &l.to)).map_or(360.0, |s| s as f64)
            }
    }
    fn leg_wait(l: &Leg) -> f64 {
        let p = &data().post;
        if l.road { p.road_wait_s } else { p.boat_wait_s }
    }

    /// What a way costs without the thing itself, and its seconds at the most.
    fn post_cost(&self, legs: &[Leg]) -> (f64, f64) {
        let p = &data().post;
        legs.iter().fold((0.0, 0.0), |(c, s), l| {
            let cost = if l.road {
                let m = (self.region.roads.route(&l.from, &l.to)).map_or(0.0, |r| r.len);
                p.road + p.km * m / 1000.0
            } else {
                let min = (self.lanes.flight_s(&l.from, &l.to)).unwrap_or(0) as f64 / 60.0;
                p.boat + p.minute * min
            };
            (c + cost, s + self.leg_s(l) + World::leg_wait(l))
        })
    }

    /// The parcel to the same store that nobody has taken yet: a thing more in
    /// it costs only its litres.
    fn post_open(&self, from: &str, to: &str) -> Option<usize> {
        (self.region.store.parcels.iter()).position(|p| {
            p.from == from && p.to == to && p.k == 0 && matches!(p.ride, Ride::Wait { .. })
        })
    }

    /// Credits and seconds for a thing from its store to another one.
    fn post_price(&self, t: &Thing, from: &str, to: &str) -> Option<(i64, f64, bool)> {
        let own = self.store_vol(t) * data().post.litre;
        if let Some(k) = self.post_open(from, to) {
            let p = &self.region.store.parcels[k];
            return Some(((own.ceil() as i64).max(1), p.due - self.t, true));
        }
        let legs = self.post_way(from, to)?;
        let (cost, s) = self.post_cost(&legs);
        Some(((cost + own).ceil() as i64, s, false))
    }

    /// `store_quote {hatch, thing}`: where a thing can be sent, for how much and
    /// how soon it is there; of a thing in another store, what it costs to have
    /// it here.
    fn a_store_quote(&mut self, a: &Value) -> Res<Value> {
        let i = self.hatch_at(a)?;
        let id = a["thing"].as_str().ok_or("нет thing")?;
        let t = self.thing(id).ok_or("нет такой вещи")?;
        let from = store_of(&t).ok_or("этого в хранилище нет")?.to_string();
        let here = &self.region.store.hatches[i].store;
        let mut to: Vec<(f64, Value)> = (data().stores.keys())
            .filter(|s| **s != from && (from == *here || *s == here))
            .filter(|s| self.region.store.hatches.iter().any(|h| h.store == **s))
            .filter_map(|s| {
                let (credits, secs, joins) = self.post_price(&t, &from, s)?;
                let v = json!({"store": s, "short": short(s), "credits": credits,
                    "s": secs.round(), "joins": joins, "why": self.store_refuses(s, &t)});
                Some((secs, v))
            })
            .collect();
        // What gets it soonest stands first.
        to.sort_by(|a, b| a.0.total_cmp(&b.0));
        let to: Vec<Value> = to.into_iter().map(|(_, v)| v).collect();
        Ok(json!({"thing": id, "from": from, "to": to}))
    }

    /// `store_send {hatch, thing, to}`: the post takes a thing of this store to
    /// another one, or brings one of another store here.
    fn a_store_send(&mut self, a: &Value) -> Res<Value> {
        let i = self.hatch_at(a)?;
        let here = self.region.store.hatches[i].store.clone();
        let id = a["thing"].as_str().ok_or("нет thing")?;
        let t = self.thing(id).ok_or("нет такой вещи")?;
        let from = match store_of(&t) {
            Some(s) => s.to_string(),
            None if matches!(t.loc, TLoc::Store { .. }) => return Err("эта вещь уже в пути".into()),
            None => return Err("этого в хранилище нет: сначала сдайте".into()),
        };
        let to = a["to"].as_str().unwrap_or(&here).to_string();
        if from != here && to != here {
            return Err("отсюда посылают из этого хранилища или в него".into());
        }
        if !self.region.store.hatches.iter().any(|h| h.store == to) {
            return Err("такого хранилища нет".into());
        }
        if from == to {
            return Err("вещь уже здесь".into());
        }
        if let Some(why) = self.store_refuses(&to, &t) {
            return Err(why);
        }
        let (credits, s, joins) = self
            .post_price(&t, &from, &to)
            .ok_or("туда почта не ходит")?;
        let legs = self.post_way(&from, &to).unwrap_or_default();
        // The road is the network's work, the flight the wide world's.
        let whose = if legs.iter().any(|l| l.road) && !legs.iter().any(|l| !l.road) {
            "n:hub"
        } else {
            "world"
        };
        self.pay(
            "player",
            whose,
            credits,
            &format!(
                "пересылка: {}, «{}» → «{}»",
                t.name.to_lowercase(),
                short(&from),
                short(&to)
            ),
        )?;
        self.store_free(&t.id);
        self.thing_move(&t.id, TLoc::Store { place: WAY.into() });
        let open = joins.then(|| self.post_open(&from, &to)).flatten();
        let now = self.t;
        let st = &mut self.region.store;
        let parcel = match open {
            Some(k) => {
                let p = &mut st.parcels[k];
                p.things.push(t.id.clone());
                p.credits += credits;
                p.id.clone()
            }
            None => {
                st.next += 1;
                let id = format!("p{}", st.next);
                let until = now + legs.first().map_or(0.0, World::leg_wait);
                st.parcels.push(Parcel {
                    id: id.clone(),
                    things: vec![t.id.clone()],
                    from: from.clone(),
                    to: to.clone(),
                    legs,
                    k: 0,
                    ride: Ride::Wait { until },
                    credits,
                    t: now,
                    due: now + s,
                    late: false,
                });
                id
            }
        };
        self.fact(
            "store_sent",
            json!({"parcel": parcel, "thing": t.id, "from": from, "to": to, "credits": credits, "s": s.round()}),
        );
        Ok(json!({"parcel": parcel, "credits": credits, "s": s}))
    }

    /// The carriers that have left since the last look: trucks as (id, from,
    /// to), boats as (number, from, to).
    #[allow(clippy::type_complexity)]
    fn post_leaves(&mut self) -> (Vec<(String, usize, usize)>, Vec<(usize, usize, usize)>) {
        let drives = |p: Phase| matches!(p, Phase::ToLoad | Phase::ToDrop | Phase::ToRest);
        let flies = |p: lanes::Phase| matches!(p, lanes::Phase::Come | lanes::Phase::Fly);
        let net = &self.region.net;
        let now: Vec<bool> = net.trucks.iter().map(|t| drives(t.phase)).collect();
        let fly: Vec<bool> = self.lanes.boats.iter().map(|b| flies(b.phase)).collect();
        let st = &self.region.store;
        let left = |now: &[bool], was: &[bool], k: usize| now[k] && was.get(k) == Some(&false);
        let trucks = (net.trucks.iter().enumerate())
            .filter(|(k, t)| left(&now, &st.trucks, *k) && t.at != t.goal && !t.stopped)
            .map(|(_, t)| (t.id.clone(), t.at, t.goal))
            .collect();
        let boats = (self.lanes.boats.iter().enumerate())
            .filter(|(k, b)| left(&fly, &st.boats, *k) && b.at != b.goal)
            .map(|(k, b)| (k, b.at, b.goal))
            .collect();
        let st = &mut self.region.store;
        st.trucks = now;
        st.boats = fly;
        (trucks, boats)
    }

    fn post_tick(&mut self) {
        let (trucks, boats) = self.post_leaves();
        if self.region.store.parcels.is_empty() {
            return;
        }
        let (now, late_s) = (self.t, data().post.late_s);
        for i in 0..self.region.store.parcels.len() {
            let p = self.region.store.parcels[i].clone();
            let Some(leg) = p.legs.get(p.k) else { continue };
            let own = |more: f64| Ride::Post {
                t0: now,
                t1: now + more + self.leg_s(leg),
            };
            // `None`: it goes on as it goes; `Some(None)`: this leg is over.
            let mut late = false;
            let next: Option<Option<Ride>> = match &p.ride {
                Ride::Wait { until } => {
                    let net = &self.region.net;
                    let truck = trucks.iter().find(|(_, a, b)| {
                        leg.road && net.nodes[*a].id == leg.from && net.nodes[*b].id == leg.to
                    });
                    let port = |k: usize| self.lanes.ports[k].id.as_str();
                    let boat = boats
                        .iter()
                        .find(|(_, a, b)| !leg.road && port(*a) == leg.from && port(*b) == leg.to);
                    match (truck, boat) {
                        (Some((id, ..)), _) => Some(Some(Ride::Truck {
                            id: id.clone(),
                            t0: now,
                        })),
                        (_, Some((k, ..))) => Some(Some(Ride::Boat { k: *k, t0: now })),
                        _ if now >= *until => Some(Some(own(0.0))),
                        _ => None,
                    }
                }
                Ride::Truck { id, t0 } => {
                    let net = &self.region.net;
                    let t = net.trucks.iter().find(|t| t.id == *id);
                    match t {
                        Some(t) if t.phase == Phase::Lost => {
                            late = true;
                            Some(Some(own(late_s)))
                        }
                        Some(t) if matches!(t.phase, Phase::Load | Phase::Unload | Phase::Idle) => {
                            if net.nodes[t.at].id == leg.to {
                                Some(None)
                            } else {
                                Some(Some(own(0.0)))
                            }
                        }
                        // It stands somewhere on the way: the post fetches it.
                        Some(_) if now - t0 > self.leg_s(leg) * 2.0 + 180.0 => Some(Some(own(0.0))),
                        Some(_) => None,
                        None => Some(Some(own(0.0))),
                    }
                }
                Ride::Boat { k, .. } => match self.lanes.boats.get(*k) {
                    Some(b) if b.robbed => {
                        late = true;
                        Some(Some(own(late_s)))
                    }
                    Some(b) if matches!(b.phase, lanes::Phase::Come | lanes::Phase::Fly) => None,
                    Some(b) if self.lanes.ports[b.at].id == leg.to => Some(None),
                    _ => Some(Some(own(0.0))),
                },
                Ride::Post { t1, .. } => (now >= *t1).then_some(None),
            };
            match next {
                None => {}
                Some(Some(ride)) => self.post_rides(i, ride, late),
                Some(None) => {
                    let p = &mut self.region.store.parcels[i];
                    p.k += 1;
                    if let Some(l) = p.legs.get(p.k) {
                        p.ride = Ride::Wait {
                            until: now + World::leg_wait(l),
                        };
                    }
                }
            }
        }
        let there = |p: &Parcel| p.k >= p.legs.len();
        let done: Vec<Parcel> = (self.region.store.parcels.iter())
            .filter(|p| there(p))
            .cloned()
            .collect();
        self.region.store.parcels.retain(|p| !there(p));
        for p in done {
            for id in &p.things {
                self.thing_move(
                    id,
                    TLoc::Store {
                        place: p.to.clone(),
                    },
                );
            }
            let names: Vec<String> = (p.things.iter())
                .filter_map(|id| self.thing(id).map(|t| t.name))
                .collect();
            self.fact(
                "store_arrived",
                json!({"parcel": p.id, "store": p.to, "short": short(&p.to), "things": p.things, "names": names}),
            );
        }
    }

    /// Parcel `i` changes its carrier.
    fn post_rides(&mut self, i: usize, ride: Ride, late: bool) {
        let by = self.ride_words(
            &ride,
            self.region.store.parcels[i]
                .legs
                .get(self.region.store.parcels[i].k),
        );
        let p = &mut self.region.store.parcels[i];
        p.ride = ride;
        p.late |= late;
        let id = p.id.clone();
        if late {
            self.fact("store_late", json!({"parcel": id, "by": by}));
        } else {
            self.fact("store_rides", json!({"parcel": id, "by": by}));
        }
    }

    // ----- the page's side -----

    /// Who has it, in the player's words.
    fn ride_words(&self, r: &Ride, leg: Option<&Leg>) -> String {
        let road = leg.is_none_or(|l| l.road);
        match r {
            Ride::Wait { .. } if road => "ждёт грузовик".into(),
            Ride::Wait { .. } => "ждёт катер".into(),
            Ride::Truck { id, .. } => format!("грузовик № {}", id.trim_start_matches("tr")),
            Ride::Boat { k, .. } => {
                let name = self.lanes.boats.get(*k).map_or("", |b| b.name.as_str());
                format!("катер «{name}»")
            }
            Ride::Post { .. } if road => "почтовый фургон".into(),
            Ride::Post { .. } => "почтовый катер".into(),
        }
    }

    /// Seconds until a parcel is there, at the most.
    fn parcel_left(&self, p: &Parcel) -> f64 {
        let Some(leg) = p.legs.get(p.k) else {
            return 0.0;
        };
        let here = match &p.ride {
            Ride::Wait { until } => (until - self.t).max(0.0) + self.leg_s(leg),
            Ride::Post { t1, .. } => (t1 - self.t).max(0.0),
            Ride::Boat { k, .. } => {
                (self.lanes.boats.get(*k)).map_or(0.0, |b| (b.until - self.lanes.now).max(0) as f64)
            }
            Ride::Truck { id, .. } => (self.region.net.trucks.iter())
                .find(|t| t.id == *id)
                .map_or(0.0, |t| match t.car.and_then(|c| self.fleet_left(c)) {
                    Some(m) => m / data().post.road_ms,
                    None => t.left.max(0.0),
                }),
        };
        let rest: f64 = (p.legs.iter().skip(p.k + 1))
            .map(|l| self.leg_s(l) + World::leg_wait(l))
            .sum();
        here + rest
    }

    /// The part's fixed data for the page (`region().store`).
    pub(crate) fn store_fixed(&self) -> Value {
        let d = data();
        let hatches: Vec<Value> = (self.region.store.hatches.iter())
            .map(|h| {
                let mut v = json!(h);
                v["sys"] = json!(h.sys);
                v["s"] = json!((d.belt.pick_s + h.line_s() + d.belt.out_s).round());
                v
            })
            .collect();
        json!({"litres": d.litres, "cm": d.cm, "size": d.size, "open": d.open, "stores": d.stores,
            "hatches": hatches, "in_s": d.belt.in_s, "out_s": d.belt.out_s, "queue": QUEUE})
    }

    /// The changing part: how much lies where, what the hatches do, the post;
    /// the things themselves only for whoever stands near a hatch.
    pub(crate) fn store_json(&self) -> Value {
        let (now, st) = (self.t, &self.region.store);
        let mut n: BTreeMap<&str, (usize, f64)> = BTreeMap::new();
        for t in &self.region.person.things {
            if let Some(s) = store_of(t) {
                let x = n.entry(s).or_default();
                x.0 += 1;
                x.1 += self.store_vol(t);
            }
        }
        let n: BTreeMap<&str, Value> = (n.into_iter())
            .map(|(s, (n, l))| (s, json!([n, (l * 10.0).round() / 10.0])))
            .collect();
        let mut gates = Map::new();
        for (h, g) in st.hatches.iter().zip(&st.gates) {
            if g.lies.is_none() && g.moves.is_none() && g.queue.is_empty() {
                continue;
            }
            let queue: Vec<Value> = (g.queue.iter())
                .map(|o| json!({"thing": o.thing, "s": (o.at - now).max(0.0)}))
                .collect();
            gates.insert(
                h.id.clone(),
                obj!({"lies": g.lies.clone(), "moves": json!(g.moves), "queue": queue}),
            );
        }
        let way: Vec<Value> = (st.parcels.iter())
            .map(|p| {
                let things: Vec<Value> = (p.things.iter())
                    .filter_map(|id| self.thing(id))
                    .map(|t| json!({"id": t.id, "kind": t.kind, "name": t.name}))
                    .collect();
                let left = self.parcel_left(p);
                let all = (now - p.t + left).max(1.0);
                json!({"id": p.id, "from": p.from, "to": p.to, "things": things,
                    "by": self.ride_words(&p.ride, p.legs.get(p.k)), "late": p.late,
                    "s": left.round(), "k": ((now - p.t) / all * 1000.0).round() / 1000.0,
                    "credits": p.credits})
            })
            .collect();
        let near = (self.person_at()).is_some_and(|e| {
            st.hatches
                .iter()
                .any(|h| dist(e, h.sys) < data().belt.near_m)
        });
        let mut v = obj!({"n": json!(n), "gates": gates, "way": way});
        if near {
            let mut items: BTreeMap<&str, Vec<Value>> = BTreeMap::new();
            let mut inside: BTreeMap<&str, Vec<Value>> = BTreeMap::new();
            for t in &self.region.person.things {
                if let Some(s) = store_of(t) {
                    let mut x = self.thing_public(t);
                    x["l"] = json!(self.store_vol(t));
                    items.entry(s).or_default().push(x);
                } else if let TLoc::Box { id } = &t.loc
                    && (self.region.person.get(id)).is_some_and(|b| store_of(b).is_some())
                {
                    let x = json!({"id": t.id, "kind": t.kind, "name": t.name, "g": t.g()});
                    inside.entry(id).or_default().push(x);
                }
            }
            v["items"] = json!(items);
            v["inside"] = json!(inside);
        }
        v
    }

    // ----- the debugger -----

    /// `stores` + the id of a store: a dozen different things in it, a few in
    /// others, something on its way there, some money.
    pub(crate) fn store_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "stores" {
            return None;
        }
        // The ship comes along to a port.
        let pad = (self.places.get(stage)).and_then(|p| p.pads.first().map(|q| q.id.clone()));
        if let (Some(pad), Some(_)) = (pad, data().stores.get(stage).and_then(|s| s.port.as_ref()))
        {
            self.put_on_pad(stage, &pad);
        }
        let st = &mut self.region.store;
        st.parcels.clear();
        st.gates.fill(Gate::default());
        let p = &mut self.region.person;
        let gone: Vec<String> = (p.things.iter())
            .filter(|t| matches!(t.loc, TLoc::Store { .. }))
            .map(|t| t.id.clone())
            .collect();
        p.things.retain(|t| {
            !gone.contains(&t.id) && !matches!(&t.loc, TLoc::Box { id } if gone.contains(id))
        });
        let put = |w: &mut World, store: &str, kind: &str, extra: &str| {
            let place = store.to_string();
            w.store_gift(kind, extra, TLoc::Store { place })
        };
        for (kind, extra) in DOZEN {
            put(self, stage, kind, extra);
        }
        // A pack and a weapon case with something in them.
        for (bag, inside) in [("backpack", &BAG[..]), ("guncase", &CASE[..])] {
            let id = put(self, stage, bag, "null");
            for (kind, extra) in inside {
                self.store_gift(kind, extra, TLoc::Box { id: id.clone() });
            }
        }
        for (store, kind, extra) in ELSEWHERE {
            if store != stage {
                put(self, store, kind, extra);
            }
        }
        // Something is on its way here.
        let from = if stage == "settlement" {
            "hub"
        } else {
            "settlement"
        };
        let id = put(self, from, "drill", "null");
        let near = (self.region.store.hatches.iter())
            .find(|h| h.store == from)
            .map(|h| (h.id.clone(), h.sys));
        let have = *self.econ.accounts.get("player").unwrap_or(&0);
        if have < 600 {
            let _ = self.pay("world", "player", 600 - have, "отладчик");
        }
        if let Some((hatch, eyes)) = near {
            let a = json!({"actor_pos": eyes, "hatch": hatch, "thing": id, "to": stage});
            let _ = self.a_store_send(&a);
        }
        Some(Ok(json!({"store": stage, "things": DOZEN.len() + 2})))
    }

    /// A thing from the debugger; a weapon has its passport, as from a shop:
    /// by it the long ones are drawn.
    fn store_gift(&mut self, kind: &str, extra: &str, loc: TLoc) -> String {
        let extra: Value = serde_json::from_str(extra).unwrap_or(Value::Null);
        let start = (self.region.forge.data.weapons.get(kind)).map(|w| w.start.clone());
        let Some(parts) = start else {
            return self.thing_make(kind, extra, loc);
        };
        let id = self.arms_make(kind, &parts, 600, "арсенал", None, loc);
        if let Some(t) = self.region.person.get_mut(&id) {
            t.folded = extra["folded"] == true;
        }
        id
    }
}

/// What the debugger puts into a store: a dozen different things.
const DOZEN: [(&str, &str); 15] = [
    ("rifle", "null"),
    ("carbine", "{\"folded\": true}"),
    ("pistol", "null"),
    ("module", "{\"quality\": 720}"),
    ("medpen", "null"),
    ("medpen", "null"),
    ("battery", "{\"charge\": 60}"),
    ("bottle", "null"),
    ("ration", "null"),
    ("air", "{\"charge\": 80}"),
    ("tester", "null"),
    ("wrench", "null"),
    ("vest", "null"),
    ("ingot", "{\"good\": \"alloy\", \"quality\": 640}"),
    ("canister", "{\"ml\": 12000}"),
];
const BAG: [(&str, &str); 4] = [
    ("canteen", "{\"ml\": 900}"),
    ("part", "{\"quality\": 580}"),
    ("frag", "null"),
    ("chunk", "{\"good\": \"ore_li\", \"quality\": 510}"),
];
const CASE: [(&str, &str); 2] = [("smg", "null"), ("battery", "null")];
const ELSEWHERE: [(&str, &str, &str); 5] = [
    ("city", "shotgun", "null"),
    ("hub", "hardcase", "null"),
    ("hub", "medpen", "null"),
    ("settlement", "canteen", "null"),
    ("settlement", "smg", "null"),
];

#[cfg(test)]
mod tests;
