//! Containers for the hands: a canister of water, a thermal bag, a hard case.
//!
//! What came out of a thermal container spoils in the pack and keeps in a
//! bag that is cold; what breaks from a blow is safe in a hard case; water in
//! a canister goes where the taps are dry.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::dist;
use super::super::person::{TLoc, Thing};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};
use std::collections::BTreeMap;

/// The first place of the debugger's row in the hub's yard (x, z).
pub(super) const ROW_AT: (f64, f64) = (-20.0, -6.4);
/// A hand reaches this far, metres.
const REACH: f64 = 2.6;

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct CanisterDef {
    /// What a node that is short of water pays for a full canister, credits.
    pub give_pay: i64,
    pub give_rep: i64,
    /// Short: less than this share of the tank.
    pub short: f64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct CoolbagDef {
    pub cold_s: f64,
}

/// What spoils out of the cold; the quality is 0…1000.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct FreshDef {
    pub kinds: Vec<String>,
    pub spoil_s: f64,
    pub step_s: f64,
    pub floor: i64,
}

/// What breaks from a blow outside a hard case.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct HardDef {
    pub kinds: Vec<String>,
    pub free: f64,
    /// Thousandths of the quality for every m/s above `free`.
    pub per: f64,
    pub floor: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct HandDef {
    pub canister: CanisterDef,
    pub coolbag: CoolbagDef,
    pub fresh: FreshDef,
    pub hard: HardDef,
}

/// The state of the hand containers.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Hand {
    /// Seconds that a fresh thing has been warm.
    pub warm: BTreeMap<String, f64>,
    /// Seconds of cold left in a thermal bag.
    pub bags: BTreeMap<String, f64>,
    /// What the debugger's start put into the world.
    pub props: Vec<String>,
    acc: f64,
}

/// Did it come out of a container of the cold chain?
fn fresh(d: &FreshDef, t: &Thing) -> bool {
    d.kinds.contains(&t.kind) && t.module.as_ref().is_some_and(|m| m["from"] == "crate")
}

impl World {
    /// The box a thing lies in, when it lies in one.
    fn box_of(&self, t: &Thing) -> Option<Thing> {
        match &t.loc {
            TLoc::Box { id } => self.thing(id),
            _ => None,
        }
    }

    pub(super) fn hand_tick(&mut self, dt: f64) {
        let h = &mut self.region.tare.hand;
        h.acc += dt;
        if h.acc < 1.0 {
            return;
        }
        let step = std::mem::take(&mut h.acc);
        let d = self.tdata().hand.clone();
        let things = &self.region.person.things;
        let known: Vec<String> = things.iter().map(|t| t.id.clone()).collect();
        // It is cold in the stores: nothing spoils there, no bag runs down.
        let bags: Vec<String> = things
            .iter()
            .filter(|t| t.kind == "coolbag" && t.loc != TLoc::Gone && !self.thing_stored(t))
            .map(|t| t.id.clone())
            .collect();
        let list: Vec<(String, Option<String>)> = things
            .iter()
            .filter(|t| fresh(&d.fresh, t) && !self.thing_stored(t))
            .map(|t| {
                let bag = match &t.loc {
                    TLoc::Box { id } if bags.contains(id) => Some(id.clone()),
                    _ => None,
                };
                (t.id.clone(), bag)
            })
            .collect();
        let h = &mut self.region.tare.hand;
        h.warm.retain(|k, _| known.contains(k));
        h.bags.retain(|k, _| known.contains(k));
        for b in bags {
            let c = h.bags.entry(b).or_insert(d.coolbag.cold_s);
            *c = (*c - step).max(0.0);
        }
        let mut worse = Vec::new();
        for (id, bag) in list {
            if bag.is_some_and(|b| h.bags.get(&b).is_some_and(|c| *c > 0.0)) {
                continue;
            }
            let w = h.warm.entry(id.clone()).or_insert(0.0);
            let was = ((*w - d.fresh.spoil_s) / d.fresh.step_s.max(0.1)).max(0.0) as i64;
            *w += step;
            let now = ((*w - d.fresh.spoil_s) / d.fresh.step_s.max(0.1)).max(0.0) as i64;
            if now > was {
                worse.push((id, (now - was) * 10));
            }
        }
        for (id, loss) in worse {
            if let Some(t) = self.region.person.get_mut(&id) {
                let q = t.quality.unwrap_or(1000);
                t.quality = Some((q - loss).max(d.fresh.floor.min(q)));
            }
        }
    }

    /// Things that a blow of `v` m/s above the free speed reaches lose
    /// quality, unless they lie in a hard case.
    fn hand_blow(&mut self, ids: &[String], v: f64, why: &str) {
        let d = self.tdata().hand.hard.clone();
        let loss = (v * d.per).round() as i64;
        if loss <= 0 {
            return;
        }
        for id in ids {
            let Some(t) = self.thing(id) else { continue };
            let safe = self.box_of(&t).is_some_and(|b| b.kind == "hardcase");
            if safe || !d.kinds.contains(&t.kind) {
                continue;
            }
            let Some(x) = self.region.person.get_mut(id) else {
                continue;
            };
            let q = x.quality.unwrap_or(1000);
            let to = (q - loss).max(d.floor.min(q));
            x.quality = Some(to);
            if let Some(m) = x.module.as_mut()
                && m["q"].is_i64()
            {
                m["q"] = json!(to);
            }
            self.fact(
                "thing_worse",
                json!({"thing": id, "name": t.name, "quality": to, "lost": q - to, "why": why}),
            );
        }
    }

    /// A crash of a vehicle: what lies loose in its bed.
    pub(super) fn hand_jolt(&mut self, car: usize, more: f64) {
        let id = self.region.fleet.cars[car].id.clone();
        let things = &self.region.person.things;
        let loose: Vec<String> = things
            .iter()
            .filter(|t| matches!(&t.loc, TLoc::Car { car } if *car == id))
            .map(|t| t.id.clone())
            .collect();
        let inside: Vec<String> = things
            .iter()
            .filter(|t| matches!(&t.loc, TLoc::Box { id } if loose.contains(id)))
            .map(|t| t.id.clone())
            .collect();
        let ids: Vec<String> = loose.into_iter().chain(inside).collect();
        self.hand_blow(&ids, more, "удар в машине");
    }

    /// A thrown thing came down at `v` m/s: it and what is in it.
    pub(crate) fn hand_fell(&mut self, id: &str, v: f64) {
        if !self.region.on {
            return;
        }
        let free = self.region.tare.data.hand.hard.free;
        if v <= free {
            return;
        }
        let ids: Vec<String> = std::iter::once(id.to_string())
            .chain(
                self.region
                    .person
                    .things
                    .iter()
                    .filter(|t| matches!(&t.loc, TLoc::Box { id: b } if b == id))
                    .map(|t| t.id.clone()),
            )
            .collect();
        self.hand_blow(&ids, v - free, "упал");
    }

    /// Is a node short of water: its share of the tank, when it is.
    fn water_short(&self, node: &str) -> Option<f64> {
        let cap = (self.region.data.node(node))
            .and_then(|n| n.cap.get("water"))
            .copied()
            .unwrap_or(0.0);
        let k = self.net_stock(node, "water") / cap.max(1e-9);
        (cap > 0.0 && k < self.region.tare.data.hand.canister.short).then_some(k)
    }

    /// `tare_give {place, spot, thing?}`: a canister into the tank behind the
    /// tap of a place where water is short.
    fn a_tare_give(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let place = a["place"].as_str().ok_or("нет place")?.to_string();
        let spot = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self.spot(&place, spot).ok_or("нет такого крана")?;
        if s["kind"].as_str() != Some("tap") {
            return Err("это не кран".into());
        }
        if dist(at, p) > REACH {
            return Err("далеко до крана".into());
        }
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id).filter(Thing::carried),
            None => self.thing_in_hand(),
        }
        .filter(|t| t.kind == "canister")
        .ok_or("нужна канистра с водой")?;
        if t.ml < 1000 {
            return Err("канистра пуста".into());
        }
        let node = self.node_of_place(&place).ok_or("здесь нет воды")?;
        if self.water_short(&node).is_none() {
            return Err("воды здесь хватает".into());
        }
        let d = self.tdata().hand.canister.clone();
        let max = self.thing_def("canister").map_or(20_000, |x| x.ml).max(1);
        self.grams_to_net(&node, "water", t.ml, "канистра");
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.ml = 0;
        }
        let pay = (d.give_pay * t.ml + max / 2) / max;
        self.pay(&format!("n:{node}"), "player", pay, "вода в канистре")?;
        let org = (self.region.data.node(&node)).map_or(String::new(), |n| n.org.clone());
        self.law_rep(&org, d.give_rep * t.ml / max, "принесли воду");
        self.fact(
            "tare_give",
            json!({"thing": t.id, "node": node, "ml": t.ml, "credits": pay}),
        );
        Ok(json!({"thing": t.id, "ml": t.ml, "credits": pay}))
    }

    /// `tare_pour {from, thing?}`: water out of a canister that stands in
    /// reach into the bottle in the hand, for as long as it is held.
    fn a_tare_pour(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let from = a["from"].as_str().and_then(|x| self.thing(x));
        let from = from
            .filter(|t| t.kind == "canister")
            .ok_or("нужна канистра")?;
        let at = self.thing_pos(&from).ok_or("канистры здесь нет")?;
        if dist(at, p) > REACH {
            return Err("далеко до канистры".into());
        }
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id).filter(Thing::carried),
            None => self.thing_in_hand(),
        }
        .ok_or("в руке ничего нет")?;
        let max = self.thing_def(&t.kind).map_or(0, |d| d.ml);
        if max <= 0 || t.id == from.id {
            return Err("сюда воду не нальёшь".into());
        }
        if t.ml >= max {
            return Err("полная".into());
        }
        if from.ml <= 0 {
            return Err("канистра пуста".into());
        }
        let ml = self.tare_run(max).min(max - t.ml).min(from.ml).max(1);
        if let Some(x) = self.region.person.get_mut(&from.id) {
            x.ml -= ml;
        }
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.ml += ml;
        }
        let full = t.ml + ml >= max;
        Ok(json!({"thing": t.id, "ml": t.ml + ml, "max": max, "full": full, "left": from.ml - ml}))
    }

    /// `tare_cool {item, thing?}`: a thermal bag takes cold from an open
    /// thermal container.
    fn a_tare_cool(&mut self, a: &Value) -> Res<Value> {
        let (it, ..) = self.tare_of(a)?;
        let c = self.tare(&it.id);
        if c.pack != "cold" {
            return Err("холода здесь нет".into());
        }
        if !c.open {
            return Err("сначала откройте".into());
        }
        let d = self.tdata();
        if c.temp > d.cold.warm {
            return Err("он сам согрелся".into());
        }
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id).filter(Thing::carried),
            None => self.thing_in_hand(),
        }
        .filter(|t| t.kind == "coolbag")
        .ok_or("нужна термосумка")?;
        let had = self.region.tare.hand.bags.get(&t.id).copied();
        if had.unwrap_or(d.hand.coolbag.cold_s) > d.hand.coolbag.cold_s * 0.95 {
            return Err("сумка и так холодная".into());
        }
        let bags = &mut self.region.tare.hand.bags;
        bags.insert(t.id.clone(), d.hand.coolbag.cold_s);
        let x = self.tare_mut(&it.id);
        x.power = (x.power - 40.0).max(0.0);
        self.fact("tare_cool", json!({"thing": t.id, "item": it.id}));
        Ok(json!({"thing": t.id, "cold_s": d.hand.coolbag.cold_s}))
    }

    pub(super) fn hand_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "tare_give" => self.a_tare_give(a),
            "tare_pour" => self.a_tare_pour(a),
            "tare_cool" => self.a_tare_cool(a),
            _ => return None,
        })
    }

    pub(super) fn hand_json(&self) -> Value {
        let h = &self.region.tare.hand;
        let d = &self.region.tare.data.hand;
        let mut bags = Map::new();
        for (k, v) in &h.bags {
            bags.insert(k.clone(), json!(v.round()));
        }
        let mut warm = Map::new();
        for (k, v) in &h.warm {
            warm.insert(k.clone(), json!((d.fresh.spoil_s - v).max(0.0).round()));
        }
        // Where a canister is waited for, near the eyes.
        let mut short = Map::new();
        if let Some(e) = self.person_at() {
            for (place, _, at) in self.spots_of("tap") {
                if dist(at, e) < 60.0
                    && let Some(n) = self.node_of_place(&place)
                    && let Some(k) = self.water_short(&n)
                {
                    short.insert(
                        place,
                        json!({"k": (k * 100.0).round(), "pay": d.canister.give_pay}),
                    );
                }
            }
        }
        json!({"bags": bags, "warm": warm, "short": short})
    }
}
