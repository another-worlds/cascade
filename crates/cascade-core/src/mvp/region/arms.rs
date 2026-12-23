//! # Weapons of the hands in the district
//!
//! The big bench makes them (`forge.rs`) and `fight.rs` fires them; here is
//! what a weapon has of its own besides its parts, and how it changes hands:
//!
//! - every weapon keeps what is left in **its own cell** and how hot it is;
//!   the carbine and the pistol in use have their cell where the first code
//!   has it (`fight.fighter.battery`, `forge.pistol`), all others here;
//! - [`shop`]: racks of the garrison's armoury and of the black market: a
//!   weapon is taken off the rack into the hands and paid for at the desk or
//!   hung back; carried out unpaid it is a theft;
//! - [`sales`]: what the bench made is sold at a desk, for less with every
//!   piece of a kind, and the price comes back with time;
//! - [`throws`]: smoke, fragments and a flash; smoke hides people from the
//!   eyes of the squads, the gunmen and the law;
//! - [`loot`]: the weapon of the fallen lies where he fell.
//!
//! The data is `data/mvp-arms.json`. Decided by the agent (ADR 0074), Лёша не
//! смотрел: the numbers.
pub mod loot;
pub mod sales;
pub mod shop;
#[cfg(test)]
mod tests;
pub mod throws;

use super::super::World;
use super::super::economy::Res;
use super::super::math::V3;
use super::Region;
use super::forge::Gun;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

pub const ARMS_JSON: &str = include_str!("../../../data/mvp-arms.json");

/// The debugger's starts of this part (scenario `arms`).
pub const STAGES: &[&str] = &[
    "bench", "range", "lane", "armoury", "market", "sell", "throw", "raid",
];

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct WorthDef {
    pub k: f64,
    pub part: f64,
    pub fix: f64,
    pub machine_s: f64,
    pub q: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct GlutDef {
    pub k: f64,
    pub s: f64,
}

/// How a rack is laid out: hooks for long weapons, a shelf for small things.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RacksDef {
    pub guns: Vec<[f64; 2]>,
    pub small: Vec<[f64; 2]>,
    pub off: f64,
    pub reach: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RackDef {
    pub id: String,
    pub at: V3,
    pub n: V3,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct StockDef {
    pub kind: String,
    pub q: i64,
    pub parts: BTreeMap<String, String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ShopDef {
    pub id: String,
    pub name: String,
    pub place: String,
    pub node: String,
    pub org: String,
    /// The name with its organisation that it opens for.
    pub need: i64,
    /// What it asks and pays, shares of a thing's worth.
    pub ask: f64,
    pub pay: f64,
    /// Does it buy modules; what it pays for a stolen weapon (0: it calls).
    pub modules: bool,
    pub stolen: f64,
    pub rack: Option<RackDef>,
    pub zone: Value,
    pub stock: Vec<Option<StockDef>>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ThrowKind {
    pub fuse: f64,
    pub r: f64,
    /// Seconds that its smoke or its flash lasts.
    pub s: f64,
    pub grow: f64,
    pub dmg: i64,
    /// What it does to a vehicle.
    pub car: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ThrowDef {
    /// The slowest and the fastest throw, m/s.
    pub speed: [f64; 2],
    pub bounce: f64,
    pub drag: f64,
    pub max: usize,
    pub kinds: BTreeMap<String, ThrowKind>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct LootDef {
    pub most: usize,
    pub s: f64,
    pub far: f64,
    pub left: [f64; 2],
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ArmsData {
    pub of: BTreeMap<String, String>,
    /// The good of the trade network that weapons are counted in.
    pub good: String,
    pub worth: WorthDef,
    pub glut: GlutDef,
    pub restock_s: f64,
    pub racks: RacksDef,
    pub shops: Vec<ShopDef>,
    #[serde(rename = "throw")]
    pub throws: ThrowDef,
    pub loot: LootDef,
    #[serde(skip)]
    pub raw: Value,
}

impl ArmsData {
    pub fn load() -> ArmsData {
        let raw: Value = serde_json::from_str(ARMS_JSON).expect("data/mvp-arms.json parses");
        let mut d: ArmsData = serde_json::from_value(raw.clone()).expect("mvp-arms.json types");
        d.raw = raw;
        d
    }
    pub fn shop(&self, id: &str) -> Option<&ShopDef> {
        self.shops.iter().find(|s| s.id == id)
    }
}

/// How hot a weapon was, 0…1, and when; until when it does not fire.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Heat {
    pub k: f64,
    pub t: f64,
    pub until: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Armoury {
    pub data: Arc<ArmsData>,
    /// Units left in a cell, by the weapon's thing.
    pub cells: BTreeMap<String, i64>,
    /// Whose cell the two old fields hold: kind → thing.
    pub using: BTreeMap<String, String>,
    /// The kind of the weapon whose battery goes in now.
    pub reloads: String,
    pub heat: BTreeMap<String, Heat>,
    pub unpaid: BTreeMap<String, shop::Unpaid>,
    /// Empty places of the racks: when they are filled again; and the ones
    /// that were filled.
    pub empty: BTreeMap<String, f64>,
    pub filled: BTreeSet<String>,
    pub glut: BTreeMap<String, sales::Glut>,
    pub flying: Vec<throws::Thrown>,
    pub clouds: Vec<throws::Cloud>,
    pub stun: Option<throws::Stun>,
    /// The thing whose lever went in the hand, and when.
    pub cook: Option<(String, f64)>,
    pub next: u64,
    /// Weapons of the fallen: (thing, when it fell).
    pub dropped: Vec<(String, f64)>,
    /// Stolen weapons that the law has seen already.
    pub known: Vec<String>,
}

impl Armoury {
    pub fn new(_seed: u64, _r: &Region) -> Armoury {
        Armoury {
            data: Arc::new(ArmsData::load()),
            ..Armoury::default()
        }
    }
}

/// The part's own data for the page (`region().arms`).
pub fn fixed() -> Value {
    serde_json::from_str(ARMS_JSON).unwrap_or(Value::Null)
}

impl World {
    pub(crate) fn adata(&self) -> Arc<ArmsData> {
        self.region.arms.data.clone()
    }

    // ----- cells -----

    /// The carbine and the pistol that are in use keep their cell in the old
    /// fields; another one of the kind that is taken up brings its own.
    pub(crate) fn arms_sync(&mut self) {
        for kind in ["carbine", "pistol"] {
            let Some(id) = self.forge_gun_thing(kind).map(|t| t.id.clone()) else {
                continue;
            };
            let was = self.region.arms.using.get(kind).cloned();
            if was.as_ref() == Some(&id) {
                continue;
            }
            if let Some(was) = was {
                let left = self.arms_cell(kind);
                self.region.arms.cells.insert(was, left);
            }
            if let Some(left) = self.region.arms.cells.remove(&id) {
                self.arms_set_cell(kind, left);
            }
            self.region.arms.using.insert(kind.into(), id);
        }
    }

    /// Units left in the cell of the player's weapon of a kind.
    pub(crate) fn arms_cell(&self, kind: &str) -> i64 {
        match kind {
            "carbine" => self.fight.fighter.battery,
            "pistol" => self.region.forge.pistol,
            _ => match self.forge_gun_thing(kind) {
                Some(t) => self.arms_cell_of(&t.id, kind),
                None => self.forge_gun(kind).battery,
            },
        }
    }

    pub(crate) fn arms_set_cell(&mut self, kind: &str, left: i64) {
        match kind {
            "carbine" => self.fight.fighter.battery = left,
            "pistol" => self.region.forge.pistol = left,
            _ => {
                if let Some(id) = self.forge_gun_thing(kind).map(|t| t.id.clone()) {
                    self.region.arms.cells.insert(id, left);
                }
            }
        }
    }

    /// Units left in the cell of a certain weapon, wherever it is.
    pub(crate) fn arms_cell_of(&self, id: &str, kind: &str) -> i64 {
        let a = &self.region.arms;
        if a.using.get(kind).is_some_and(|x| x == id) {
            return match kind {
                "carbine" => self.fight.fighter.battery,
                _ => self.region.forge.pistol,
            };
        }
        a.cells.get(id).copied().unwrap_or_else(|| {
            let parts = self
                .thing(id)
                .and_then(|t| t.module)
                .map_or(Value::Null, |m| m["parts"].clone());
            let n = super::forge::numbers(&self.region.forge.data, kind, &parts);
            n.get("battery").copied().unwrap_or(0.0).floor() as i64
        })
    }

    /// «карабина», «дробовика»: what a shot is of.
    pub(crate) fn arms_of(&self, kind: &str) -> String {
        let d = &self.region.arms.data;
        d.of.get(kind).cloned().unwrap_or_else(|| "оружия".into())
    }

    /// A weapon off a rack is only looked at until it is paid for.
    pub(crate) fn arms_paid_for(&self, kind: &str) -> Res<()> {
        let id = self.forge_gun_thing(kind).map(|t| t.id.clone());
        match id.and_then(|id| self.region.arms.unpaid.get(&id)) {
            Some(u) => Err(format!("сначала оплатите: {} кр у терминала", u.price)),
            None => Ok(()),
        }
    }

    /// The player is taken out of a room by something else than his feet (a
    /// death, a jump of the debugger): what is not paid for hangs again, and
    /// what was in the air or in the fist is over.
    pub(crate) fn arms_leave(&mut self) {
        self.shop_all_back();
        let a = &mut self.region.arms;
        a.cook = None;
        a.stun = None;
        a.flying.clear();
    }

    // ----- heat -----

    /// How hot a weapon is now, 0…1.
    fn arms_heat(&self, g: &Gun) -> f64 {
        self.region
            .arms
            .heat
            .get(&g.thing)
            .map_or(0.0, |h| (h.k - (self.t - h.t) * g.cool).max(0.0))
    }

    pub(crate) fn arms_too_hot(&self, g: &Gun) -> Res<()> {
        let h = self.region.arms.heat.get(&g.thing);
        match h.filter(|h| g.heat > 0.0 && self.t < h.until) {
            Some(h) => Err(format!(
                "ствол перегрет: ещё {:.0} с",
                (h.until - self.t).ceil()
            )),
            None => Ok(()),
        }
    }

    /// A shot warms the weapon; at 1 it stops for a while.
    pub(crate) fn arms_heat_up(&mut self, g: &Gun) -> f64 {
        if g.heat <= 0.0 {
            return 0.0;
        }
        let k = (self.arms_heat(g) + g.heat).min(1.0);
        let hot = k >= 1.0;
        let until = if hot { self.t + g.hot } else { 0.0 };
        self.region.arms.heat.insert(
            g.thing.clone(),
            Heat {
                k,
                t: self.t,
                until,
            },
        );
        if hot {
            self.fact("arms_hot", json!({"thing": g.thing, "s": g.hot}));
        }
        k
    }

    // ----- the four functions of a part -----

    pub(crate) fn arms_tick(&mut self, dt: f64) {
        self.arms_sync();
        self.shop_tick();
        self.throws_tick(dt);
        self.loot_tick();
    }

    pub(crate) fn arms_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "arms_take" => self.a_arms_take(a),
            "arms_put" => self.a_arms_put(a),
            "arms_pay" => self.a_arms_pay(a),
            "arms_sell" => self.a_arms_sell(a),
            "arms_aim" => self.a_arms_aim(a),
            "arms_cook" => self.a_arms_cook(a),
            "arms_throw" => self.a_arms_throw(a),
            _ => return None,
        })
    }

    pub(crate) fn arms_json(&self) -> Value {
        let d = &self.region.forge.data;
        // Every weapon that the player carries: its numbers, its cell.
        let mut guns = serde_json::Map::new();
        for kind in d.weapons.keys() {
            let Some(t) = self.forge_gun_thing(kind) else {
                continue;
            };
            let g = self.forge_gun(kind);
            let h = self.region.arms.heat.get(&t.id);
            guns.insert(
                kind.clone(),
                json!({"gun": g, "left": self.arms_cell_of(&t.id, kind), "name": t.name,
                       "parts": t.module.as_ref().map(|m| m["parts"].clone()),
                       "heat": self.arms_heat(&g), "hot_until": h.map_or(0.0, |h| h.until)}),
            );
        }
        // What is left in a weapon that lies near or is carried besides.
        let e = self.region.person.eyes;
        let mut cells = serde_json::Map::new();
        for t in &self.region.person.things {
            let near = t.carried()
                || e.is_some_and(|e| {
                    matches!(&t.loc, super::person::TLoc::World { pos, .. }
                        if super::super::math::dist(*pos, e) < 40.0)
                });
            if near && d.weapons.contains_key(&t.kind) {
                cells.insert(t.id.clone(), json!(self.arms_cell_of(&t.id, &t.kind)));
            }
        }
        json!({
            "guns": guns, "cells": cells, "reloads": self.region.arms.reloads,
            "shops": self.shops_json(), "unpaid": self.region.arms.unpaid,
            "sell": self.sales_json(),
            "flying": self.region.arms.flying, "clouds": self.region.arms.clouds,
            "cook": self.region.arms.cook,
            "stun": self.region.arms.stun,
            "loot": self.region.arms.dropped.iter().map(|x| x.0.clone()).collect::<Vec<_>>(),
        })
    }

    /// Prepare a start of the debugger.
    pub(crate) fn arms_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "arms" {
            return None;
        }
        // A whole suit and full spares, whatever was before.
        self.fight.fighter = crate::mvp::fight::Fighter {
            deaths: self.fight.fighter.deaths,
            ..Default::default()
        };
        Some(match stage {
            "bench" => {
                self.forge_give(2);
                Ok(json!({"place": "works", "spot": "works_bench"}))
            }
            "range" | "lane" => {
                let (kind, spot) = if stage == "range" {
                    ("smg", "works_range")
                } else {
                    ("rifle", "works_lane")
                };
                self.arms_give(kind, Value::Null, 560, true);
                self.arms_give("shotgun", Value::Null, 540, false);
                Ok(json!({"place": "works", "spot": spot}))
            }
            "armoury" => {
                self.arms_purse(1_600);
                let rep = self.law_rep_of("garrison");
                self.law_rep("garrison", (120 - rep).max(0), "рекомендация «Перевала»");
                Ok(json!({"place": "garrison", "spot": "armoury_rack"}))
            }
            "market" => {
                self.arms_purse(1_600);
                Ok(json!({"place": "raiders", "spot": "raiders_rack"}))
            }
            "sell" => {
                self.arms_give("smg", Value::Null, 620, true);
                self.arms_give("shotgun", Value::Null, 580, false);
                Ok(json!({"place": "works", "terminal": "works_arms"}))
            }
            "throw" => {
                self.arms_belt();
                self.arms_give("shotgun", Value::Null, 540, false);
                Ok(json!({"place": "works", "spot": "works_lane"}))
            }
            "raid" => {
                self.arms_belt();
                return self.squads_setup("story_convoy", "raid");
            }
            _ => return None,
        })
    }

    /// The debugger's belt: smoke, a grenade, a flash, a grenade under the keys
    /// 3 to 6; what hung there goes into the pack.
    fn arms_belt(&mut self) {
        use super::person::TLoc;
        for (slot, kind) in ["smoke", "frag", "stun", "frag"].into_iter().enumerate() {
            let to = TLoc::Belt { slot };
            let was = self.region.person.things.iter().find(|t| t.loc == to);
            if let Some(was) = was.map(|t| t.id.clone()) {
                self.thing_move(&was, TLoc::Pack);
            }
            self.thing_make(kind, Value::Null, to);
        }
    }

    /// The debugger's purse: a loan of the works, so that the accounts still
    /// close.
    fn arms_purse(&mut self, least: i64) {
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < least {
            let _ = self.pay("n:works", "player", least - have, "отладчик: аванс");
        }
    }

    /// A whole weapon for the player: from the works' stock of the debugger.
    pub(crate) fn arms_give(&mut self, kind: &str, opts: Value, q: i64, hand: bool) -> String {
        use super::person::TLoc;
        let Some(w) = self.region.forge.data.weapons.get(kind).cloned() else {
            return String::new();
        };
        let mut parts: BTreeMap<String, String> = w.start.clone();
        for (slot, id) in opts.as_object().into_iter().flatten() {
            let id = id.as_str().unwrap_or("").to_string();
            if id.is_empty() {
                parts.remove(slot);
            } else {
                parts.insert(slot.clone(), id);
            }
        }
        let id = self.arms_make(kind, &parts, q, "вы", None, TLoc::Gone);
        if hand {
            self.thing_give(&id);
        } else if let Some(to) = self.thing(&id).and_then(|t| self.stow_place(&t)) {
            self.thing_move(&id, to);
        } else {
            self.thing_gone(&id, "некуда");
        }
        id
    }

    /// A weapon as a thing with its passport.
    pub(crate) fn arms_make(
        &mut self,
        kind: &str,
        parts: &BTreeMap<String, String>,
        q: i64,
        by: &str,
        owner: Option<&str>,
        loc: super::person::TLoc,
    ) -> String {
        let d = self.fdata();
        let Some(w) = d.weapons.get(kind) else {
            return String::new();
        };
        let g: i64 = parts
            .values()
            .filter_map(|p| d.parts.get(p))
            .map(|p| p.g)
            .sum();
        let mut p = json!({});
        for (slot, id) in parts {
            p[slot.as_str()] = json!({"id": id, "q": q, "own": false});
        }
        let m = json!({"type": "weapon", "weapon": kind, "parts": p, "by": by, "own": false});
        let id = self.thing_make(
            &w.thing,
            json!({"name": w.name, "g": g, "module": m, "owner": owner}),
            loc,
        );
        let full = self.arms_cell_of(&id, kind);
        self.region.arms.cells.insert(id.clone(), full);
        id
    }
}
