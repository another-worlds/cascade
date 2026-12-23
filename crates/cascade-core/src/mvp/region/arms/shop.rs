//! Racks of weapons: the garrison's armoury and the black market.
//!
//! What hangs on a rack is a real thing with a passport and a price: it is
//! taken into the hands (the arm must reach its hook), looked at, and paid
//! for at the desk or hung back. A shop knows its things: who carries one out
//! of the room unpaid has stolen it, and the desk reports it at once. The
//! armoury sells to those with a name there; the raiders sell to anybody they
//! still talk to. A bought piece is replaced after a while out of the node's
//! own stock.
use super::super::super::World;
use super::super::super::economy::{HAND_REACH, Res};
use super::super::super::math::{V3, dist};
use super::super::person::{TLoc, Thing, in_box};
use super::{RackDef, ShopDef};
use serde::Serialize;
use serde_json::{Value, json};

/// The racks near the player are filled and told of within this.
const NEAR: f64 = 140.0;
/// A piece left lying about goes back on its hook after this long.
const BACK_S: f64 = 5.0;

/// A shop's thing in the player's hands, not paid for.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Unpaid {
    pub shop: String,
    pub slot: usize,
    pub price: i64,
    pub name: String,
    /// Since when it lies out of the hands.
    pub left: Option<f64>,
}

fn hook(rack: &RackDef, i: usize) -> String {
    format!("{}#{i}", rack.id)
}

impl World {
    /// A hook or a place of a rack, system frame.
    pub(crate) fn rack_at(&self, s: &ShopDef, i: usize) -> Option<V3> {
        let r = s.rack.as_ref()?;
        let d = &self.region.arms.data.racks;
        let [u, y] = match i.checked_sub(d.guns.len()) {
            None => *d.guns.get(i)?,
            Some(k) => *d.small.get(k)?,
        };
        // To the right of who faces the rack.
        let side = [r.n[2], 0.0, -r.n[0]];
        let l = [
            r.at[0] + side[0] * u + r.n[0] * d.off,
            r.at[1] + y,
            r.at[2] + side[2] * u + r.n[2] * d.off,
        ];
        Some(self.places.get(&s.place)?.frame.to_system(l))
    }

    fn rack_loc(&self, s: &ShopDef, i: usize) -> TLoc {
        TLoc::Spot {
            place: s.place.clone(),
            id: s.rack.as_ref().map_or(String::new(), |r| hook(r, i)),
        }
    }

    /// What hangs at a place of a rack.
    fn rack_thing(&self, s: &ShopDef, i: usize) -> Option<&Thing> {
        let id = hook(s.rack.as_ref()?, i);
        self.region.person.things.iter().find(
            |t| matches!(&t.loc, TLoc::Spot { id: x, place } if *x == id && *place == s.place),
        )
    }

    /// Why a shop does not deal with the player, if so.
    pub(crate) fn shop_shut(&self, s: &ShopDef) -> Option<String> {
        if let Some(why) = self.law_refuses(&s.org) {
            return Some(why);
        }
        let rep = self.law_rep_of(&s.org);
        (rep < s.need).then(|| {
            format!(
                "здесь торгуют со своими: вы — «{}», нужно «{}»",
                self.law_rank(rep),
                self.law_rank(s.need)
            )
        })
    }

    /// What a shop asks this player for a thing.
    pub(crate) fn shop_price(&self, s: &ShopDef, t: &Thing) -> i64 {
        let k = self.law_price_k(&s.org);
        ((self.arms_worth(t) * s.ask * k).ceil() as i64).max(1)
    }

    fn shop_find(&self, a: &Value) -> Res<ShopDef> {
        let d = self.adata();
        let id = a["rack"].as_str().ok_or("нет rack")?;
        d.shops
            .iter()
            .find(|s| s.rack.as_ref().is_some_and(|r| r.id == id))
            .cloned()
            .ok_or_else(|| "здесь нет такой стойки".into())
    }

    fn rack_reach(&self, s: &ShopDef, i: usize, p: V3) -> Res<()> {
        let at = self.rack_at(s, i).ok_or("на стойке нет такого места")?;
        let (d, max) = (dist(at, p), self.region.arms.data.racks.reach);
        if d > max {
            return Err(format!("далеко: {d:.1} м, нужно {max} м"));
        }
        Ok(())
    }

    // ----- acts -----

    /// `arms_take {rack, i}`: a piece off its hook into the hands.
    pub(super) fn a_arms_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let s = self.shop_find(a)?;
        let i = a["i"].as_u64().ok_or("нет i")? as usize;
        self.rack_reach(&s, i, p)?;
        if let Some(why) = self.shop_shut(&s) {
            return Err(why);
        }
        let t = self
            .rack_thing(&s, i)
            .cloned()
            .ok_or("здесь пусто: привезут позже")?;
        let price = self.shop_price(&s, &t);
        self.thing_to_hand(&t.id)?;
        self.region.arms.unpaid.insert(
            t.id.clone(),
            Unpaid {
                shop: s.id.clone(),
                slot: i,
                price,
                name: t.name.clone(),
                left: None,
            },
        );
        self.fact(
            "arms_taken",
            json!({"thing": t.id, "kind": t.kind, "shop": s.id, "price": price}),
        );
        Ok(json!({"thing": t.id, "price": price, "name": t.name}))
    }

    /// `arms_put {rack}`: the unpaid piece in the hand back on its hook.
    pub(super) fn a_arms_put(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let s = self.shop_find(a)?;
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        let u = self
            .region
            .arms
            .unpaid
            .get(&t.id)
            .filter(|u| u.shop == s.id)
            .cloned()
            .ok_or("это не со стойки")?;
        self.rack_reach(&s, u.slot, p)?;
        self.rack_back(&s, &t.id, u.slot);
        Ok(json!({"thing": t.id, "i": u.slot}))
    }

    fn rack_back(&mut self, s: &ShopDef, id: &str, slot: usize) {
        let to = self.rack_loc(s, slot);
        self.thing_move(id, to);
        self.region.arms.unpaid.remove(id);
        self.fact("arms_back", json!({"thing": id, "shop": s.id}));
    }

    /// Everything unpaid back on its hook, wherever it is.
    pub(super) fn shop_all_back(&mut self) {
        let d = self.adata();
        for (id, u) in std::mem::take(&mut self.region.arms.unpaid) {
            if let Some(s) = d.shop(&u.shop)
                && self.thing(&id).is_some()
            {
                self.rack_back(s, &id, u.slot);
            }
        }
    }

    /// The desk (a terminal of kind `arms`) that the hand reaches: its shop.
    pub(crate) fn arms_desk(&self, a: &Value) -> Res<ShopDef> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal_within(p, "arms", HAND_REACH)?;
        let d = self.adata();
        d.shops
            .iter()
            .find(|s| s.place == place)
            .cloned()
            .ok_or_else(|| "этот стол не торгует оружием".into())
    }

    /// `arms_pay {}` at the desk: all that was taken off this shop's rack.
    pub(super) fn a_arms_pay(&mut self, a: &Value) -> Res<Value> {
        let s = self.arms_desk(a)?;
        if let Some(why) = self.shop_shut(&s) {
            return Err(why);
        }
        let list: Vec<(String, Unpaid)> = self
            .region
            .arms
            .unpaid
            .iter()
            .filter(|(id, u)| u.shop == s.id && self.thing(id).is_some_and(|t| t.carried()))
            .map(|(id, u)| (id.clone(), u.clone()))
            .collect();
        if list.is_empty() {
            return Err("сначала возьмите вещь со стойки".into());
        }
        let price: i64 = list.iter().map(|x| x.1.price).sum();
        let names: Vec<&str> = list.iter().map(|x| x.1.name.as_str()).collect();
        self.pay_node(&s.node, price, &format!("{}: {}", s.name, names.join(", ")))?;
        let again = self.t + self.region.arms.data.restock_s;
        for (id, u) in &list {
            self.region.arms.unpaid.remove(id);
            if let Some(t) = self.region.person.get_mut(id) {
                t.owner = None;
                t.stolen = false;
            }
            if let Some(r) = &s.rack {
                self.region.arms.empty.insert(hook(r, u.slot), again);
            }
        }
        let ids: Vec<String> = list.into_iter().map(|x| x.0).collect();
        self.fact(
            "arms_paid",
            json!({"shop": s.id, "things": ids, "price": price}),
        );
        Ok(json!({"price": price, "things": ids}))
    }

    // ----- the clock -----

    pub(super) fn shop_tick(&mut self) {
        self.shop_watch();
        let Some(e) = self.region.person.eyes else {
            return;
        };
        let d = self.adata();
        for s in d.shops.iter().filter(|s| s.rack.is_some()) {
            let near = self
                .places
                .get(&s.place)
                .is_some_and(|p| dist(p.frame.origin, e) < NEAR);
            if near {
                self.rack_fill(s);
            }
        }
    }

    /// Hang what is missing: at first sight the whole rack, later one piece
    /// after another out of the node's stock.
    fn rack_fill(&mut self, s: &ShopDef) {
        let Some(r) = &s.rack else { return };
        let taken: Vec<usize> = self
            .region
            .arms
            .unpaid
            .values()
            .filter(|u| u.shop == s.id)
            .map(|u| u.slot)
            .collect();
        for (i, def) in s.stock.iter().enumerate() {
            let Some(def) = def else { continue };
            let key = hook(r, i);
            let due = self.region.arms.empty.get(&key).copied();
            if due.is_some_and(|t| self.t < t) || taken.contains(&i) {
                continue;
            }
            // Filled already (most of the time this is all that is asked).
            if due.is_none() && self.region.arms.filled.contains(&key) {
                continue;
            }
            if self.rack_thing(s, i).is_some() {
                self.region.arms.filled.insert(key.clone());
                self.region.arms.empty.remove(&key);
                continue;
            }
            let loc = self.rack_loc(s, i);
            let id = if def.parts.is_empty() {
                self.thing_make(&def.kind, json!({"owner": s.org}), loc)
            } else {
                self.arms_make(&def.kind, &def.parts, def.q, &s.name, Some(&s.org), loc)
            };
            if due.is_some() {
                // A later piece comes out of what the node has.
                let g = self.thing(&id).map_or(0, |t| t.g());
                let good = self.region.arms.data.good.clone();
                let per = self.arms_unit_g(&good);
                if self
                    .net_take(&s.node, &good, g as f64 / per, "на стойку")
                    .is_err()
                {
                    self.thing_gone(&id, "склад пуст");
                    self.region.arms.empty.insert(key, self.t + 60.0);
                    continue;
                }
            }
            self.region.arms.empty.remove(&key);
            self.region.arms.filled.insert(key);
        }
    }

    /// Grams of a unit of a good.
    pub(super) fn arms_unit_g(&self, good: &str) -> f64 {
        let kg = self.region.data.goods.get(good).map_or(1, |g| g.unit_kg);
        (kg * 1000).max(1) as f64
    }

    /// Unpaid things: one that lies about goes back, one that leaves the room
    /// is stolen.
    fn shop_watch(&mut self) {
        if self.region.arms.unpaid.is_empty() {
            return;
        }
        let d = self.adata();
        let list: Vec<(String, Unpaid)> = self
            .region
            .arms
            .unpaid
            .iter()
            .map(|(k, v)| (k.clone(), v.clone()))
            .collect();
        for (id, u) in list {
            let Some(s) = d.shop(&u.shop) else { continue };
            let Some(t) = self.thing(&id) else {
                self.region.arms.unpaid.remove(&id);
                continue;
            };
            let Some(pl) = self.places.get(&s.place) else {
                continue;
            };
            let inside = |q: V3| in_box(&s.zone, pl.frame.to_local(q));
            let at = self.thing_pos(&t);
            if t.carried() {
                if let Some(x) = self.region.arms.unpaid.get_mut(&id) {
                    x.left = None;
                }
                if at.is_some_and(|q| !inside(q)) {
                    self.shop_theft(s, &t, &u);
                }
                continue;
            }
            if at.is_some_and(|q| !inside(q)) {
                self.shop_theft(s, &t, &u);
                continue;
            }
            let since = u.left.unwrap_or(self.t);
            if self.t - since >= BACK_S {
                self.rack_back(s, &id, u.slot);
            } else if let Some(x) = self.region.arms.unpaid.get_mut(&id) {
                x.left = Some(since);
            }
        }
    }

    fn shop_theft(&mut self, s: &ShopDef, t: &Thing, u: &Unpaid) {
        self.region.arms.unpaid.remove(&t.id);
        if let Some(r) = &s.rack {
            let again = self.t + self.region.arms.data.restock_s;
            self.region.arms.empty.insert(hook(r, u.slot), again);
        }
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.owner = Some(s.org.clone());
            x.stolen = true;
        }
        let at = self.region.person.eyes.unwrap_or_default();
        let how = format!("вынесено со стойки без оплаты: {}", t.name.to_lowercase());
        self.fact(
            "arms_stolen",
            json!({"thing": t.id, "shop": s.id, "price": u.price}),
        );
        if s.org == "rust" {
            // Raiders write no papers: they remember.
            self.law_crime("theft", &s.org, at, &how);
            self.law_rep("rust", -100, "кража с чёрного рынка");
            return;
        }
        if self.law_holds() || self.prison_holds() {
            return;
        }
        self.fact(
            "crime",
            json!({"crime": "theft", "org": s.org, "at": at, "how": how}),
        );
        self.law_record("theft", &s.org, &how, at, &s.name, Some(u.price * 2));
        self.region.arms.known.push(t.id.clone());
    }

    // ----- the page's side -----

    /// The shops within sight: what hangs where and for how much.
    pub(super) fn shops_json(&self) -> Value {
        let Some(e) = self.region.person.eyes else {
            return json!([]);
        };
        let d = &self.region.arms.data;
        let mut out: Vec<Value> = Vec::new();
        for s in &d.shops {
            let near = self
                .places
                .get(&s.place)
                .is_some_and(|p| dist(p.frame.origin, e) < NEAR);
            if !near {
                continue;
            }
            let mut goods: Vec<Value> = Vec::new();
            if let Some(r) = &s.rack {
                for i in 0..d.racks.guns.len() + d.racks.small.len() {
                    let Some(t) = self.rack_thing(s, i) else {
                        continue;
                    };
                    goods.push(
                        json!({"i": i, "rack": r.id, "id": t.id, "kind": t.kind, "name": t.name,
                        "price": self.shop_price(s, t), "g": t.g(), "module": t.module,
                        "q": self.arms_quality(t), "mine": t.owner.is_none()}),
                    );
                }
            }
            out.push(
                json!({"id": s.id, "place": s.place, "name": s.name, "org": s.org,
                "shut": self.shop_shut(s), "goods": goods}),
            );
        }
        json!(out)
    }
}
