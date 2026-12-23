//! What a made thing is worth, and selling it.
//!
//! Worth is what went into a thing: raw pieces at the shelf's price, ready
//! parts, the machine's time and the work of the hands, better or worse by
//! its quality. A desk pays a share of it out of its node's account and the
//! thing goes into the node's stock (a weapon may hang on the rack again), so
//! money only changes hands. Every piece of a kind sold to a node makes the
//! next one cheaper there; a quarter of an hour forgets one piece. A shop
//! asks more than any desk pays, so nothing is bought here to be sold there.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::dist;
use super::super::forge::SHOP_Q;
use super::super::person::{TLoc, Thing};
use super::ShopDef;
use serde::Serialize;
use serde_json::{Value, json};

/// Pieces of one kind that a node took lately, counted down with time.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Glut {
    pub n: f64,
    pub t: f64,
}

impl World {
    /// The quality of a thing from the bench, as one number.
    pub(crate) fn arms_quality(&self, t: &Thing) -> i64 {
        let m = t.module.as_ref();
        if let Some(q) = m.and_then(|m| m["q"].as_i64()).or(t.quality) {
            return q;
        }
        let Some(parts) = m.and_then(|m| m["parts"].as_object()) else {
            return SHOP_Q;
        };
        let n = parts.len().max(1) as i64;
        let sum: i64 = parts
            .values()
            .map(|p| p["q"].as_i64().unwrap_or(SHOP_Q))
            .sum();
        sum / n
    }

    /// What a thing is worth, credits: its material, its work, its quality.
    pub(crate) fn arms_worth(&self, t: &Thing) -> f64 {
        let d = &self.region.forge.data;
        let w = &self.region.arms.data.worth;
        let m = t.module.as_ref();
        let ids: Vec<String> = match m.map(|m| (m["type"].as_str(), m)) {
            Some((Some("module"), m)) => {
                let strong = m["board"].as_str();
                d.modules
                    .get(m["module"].as_str().unwrap_or(""))
                    .map(|x| x.parts.clone())
                    .unwrap_or_default()
                    .into_iter()
                    .map(|p| match strong {
                        Some(b) if p == "board" => b.to_string(),
                        _ => p,
                    })
                    .collect()
            }
            _ => match m.and_then(|m| m["parts"].as_object()) {
                Some(parts) => parts
                    .values()
                    .filter_map(|p| p["id"].as_str().map(str::to_string))
                    .collect(),
                None => d
                    .weapons
                    .get(&t.kind)
                    .map(|x| x.factory.values().cloned().collect())
                    .unwrap_or_default(),
            },
        };
        if ids.is_empty() {
            return self.thing_def(&t.kind).map_or(0, |x| x.price) as f64;
        }
        let mut sum = 0.0;
        for p in ids.iter().filter_map(|id| d.parts.get(id)) {
            if let Some(x) = &p.make {
                let s = d.stock.get(&x.good);
                let base = self.region.data.goods.get(&x.good).map_or(0, |g| g.base) as f64;
                let retail = s.map_or(1, |s| s.retail) as f64;
                sum += base * retail * x.g as f64 / self.arms_unit_g(&x.good) + x.s * w.machine_s;
            }
            sum += p.ready.as_ref().map_or(0, |r| r.price) as f64;
            sum += w.part + w.fix * p.fix.len() as f64;
        }
        let q = (self.arms_quality(t).clamp(0, 1000) - SHOP_Q) as f64 / SHOP_Q as f64;
        sum * w.k * (1.0 + w.q * q)
    }

    /// The kind that a desk counts a thing by, or `None` when it is not a
    /// thing from a bench.
    fn sale_kind(&self, t: &Thing) -> Option<String> {
        let m = t.module.as_ref();
        if let Some(id) = m
            .filter(|m| m["type"] == "module")
            .and_then(|m| m["module"].as_str())
        {
            return Some(id.into());
        }
        self.region
            .forge
            .data
            .weapons
            .contains_key(&t.kind)
            .then(|| t.kind.clone())
    }

    /// Pieces of a kind that a node still remembers.
    fn sale_glut(&self, node: &str, kind: &str) -> f64 {
        let a = &self.region.arms;
        a.glut.get(&format!("{node}/{kind}")).map_or(0.0, |g| {
            (g.n - (self.t - g.t) / a.data.glut.s.max(1.0)).max(0.0)
        })
    }

    /// What a desk pays for a thing now and for the next one like it, or why
    /// it does not take it.
    pub(crate) fn sale_price(&self, s: &ShopDef, t: &Thing) -> Res<(i64, i64)> {
        let kind = self
            .sale_kind(t)
            .ok_or("скупают оружие и модули с верстака")?;
        let module = t.module.as_ref().is_some_and(|m| m["type"] == "module");
        if module && !s.modules {
            return Err("здесь берут только оружие".into());
        }
        if t.module.as_ref().is_some_and(|m| m["job"].is_string()) {
            return Err("сделано по наряду: сдайте на верстаке".into());
        }
        self.gunkit_whole(t)?;
        if self.region.arms.unpaid.contains_key(&t.id) {
            return Err("это ещё не ваше".into());
        }
        let hot = t.stolen || t.owner.as_ref().is_some_and(|o| o != "player");
        if hot && s.stolen <= 0.0 {
            return Err("номер в розыске: чужое здесь не берут".into());
        }
        if hot && t.owner.as_deref() == Some(s.org.as_str()) {
            return Err("это наша вещь: верните на стойку".into());
        }
        let g = &self.region.arms.data.glut;
        let n = self.sale_glut(&s.node, &kind);
        let k = s.pay * if hot { s.stolen } else { 1.0 };
        let w = self.arms_worth(t) * k;
        let at = |n: f64| ((w * g.k.powf(n)).floor() as i64).max(1);
        Ok((at(n), at(n + 1.0)))
    }

    /// `arms_sell {thing}` at a desk: the money out of the node's account,
    /// the thing onto the rack or into the node's stock.
    pub(super) fn a_arms_sell(&mut self, a: &Value) -> Res<Value> {
        let s = self.arms_desk(a)?;
        if let Some(why) = self.law_refuses(&s.org) {
            return Err(why);
        }
        let id = a["thing"].as_str().ok_or("нет thing")?;
        let t = self
            .thing(id)
            .filter(Thing::carried)
            .ok_or("это не у вас")?;
        let (price, next) = match self.sale_price(&s, &t) {
            Ok(p) => p,
            Err(why) => {
                self.sale_caught(&s, &t);
                return Err(why);
            }
        };
        let kind = self.sale_kind(&t).unwrap_or_default();
        let good = if t.module.as_ref().is_some_and(|m| m["type"] == "module") {
            "modules".to_string()
        } else {
            self.region.arms.data.good.clone()
        };
        // Onto an empty hook of the rack, else into the stock.
        let hung = self.rack_free(&s, &t);
        if hung.is_none() {
            let units = t.g() as f64 / self.arms_unit_g(&good);
            let cap = (self.region.data.node(&s.node))
                .and_then(|n| n.cap.get(&good))
                .copied()
                .unwrap_or(0.0);
            if self.net_stock(&s.node, &good) + units > cap {
                return Err("склад полон: сейчас не берут".into());
            }
            self.net_give(&s.node, &good, units, "скупка");
        }
        let why = format!("{}: {}", s.name, t.name.to_lowercase());
        self.pay(&format!("n:{}", s.node), "player", price, &why)?;
        let now = self.t;
        let n = self.sale_glut(&s.node, &kind) + 1.0;
        self.region
            .arms
            .glut
            .insert(format!("{}/{kind}", s.node), Glut { n, t: now });
        let q = self.arms_quality(&t);
        match hung {
            Some(loc) => {
                if let Some(x) = self.region.person.get_mut(id) {
                    x.owner = Some(s.org.clone());
                    x.stolen = false;
                }
                self.thing_move(id, loc);
            }
            None => {
                self.region.arms.cells.remove(id);
                self.thing_gone(id, "продано");
            }
        }
        self.fact(
            "arms_sold",
            json!({"thing": id, "kind": kind, "shop": s.id, "price": price, "next": next, "q": q}),
        );
        Ok(json!({"price": price, "next": next, "q": q}))
    }

    /// A desk of the law's side reads the number of a stolen weapon.
    fn sale_caught(&mut self, s: &ShopDef, t: &Thing) {
        let ours = matches!(t.owner.as_deref(), Some("garrison"));
        if !(ours && t.stolen) || s.org == "rust" || self.region.arms.known.contains(&t.id) {
            return;
        }
        let at = self.region.person.eyes.unwrap_or_default();
        let how = format!("на столе оружие гарнизона: {}", t.name.to_lowercase());
        self.region.arms.known.push(t.id.clone());
        self.law_record("theft", "garrison", &how, at, &s.name, None);
    }

    /// An empty hook of the shop's rack that nothing is meant for.
    fn rack_free(&self, s: &ShopDef, t: &Thing) -> Option<TLoc> {
        let r = s.rack.as_ref()?;
        let hooks = self.region.arms.data.racks.guns.len();
        if self.thing_def(&t.kind)?.slot != "sling" {
            return None;
        }
        (0..hooks)
            .filter(|i| s.stock.get(*i).is_none_or(Option::is_none))
            .map(|i| TLoc::Spot {
                place: s.place.clone(),
                id: format!("{}#{i}", r.id),
            })
            .find(|l| !self.region.person.things.iter().any(|x| x.loc == *l))
    }

    /// At a desk: what of the player's things it takes and for how much.
    pub(super) fn sales_json(&self) -> Value {
        let Some(e) = self.region.person.eyes else {
            return Value::Null;
        };
        let d = &self.region.arms.data;
        let near = self
            .places
            .terminals_of("arms")
            .into_iter()
            .filter(|(_, _, at)| dist(*at, e) < 9.0)
            .min_by(|a, b| dist(a.2, e).total_cmp(&dist(b.2, e)));
        let Some((place, _, _)) = near else {
            return Value::Null;
        };
        let Some(s) = d.shops.iter().find(|s| s.place == place) else {
            return Value::Null;
        };
        // What is in the hand comes first, what is not taken last.
        let place_of = |t: &Thing| match t.loc {
            TLoc::Hand => 0,
            TLoc::Sling | TLoc::Sling2 => 1,
            TLoc::Hip => 2,
            _ => 3,
        };
        let mut mine: Vec<&Thing> = (self.region.person.things.iter())
            .filter(|t| t.carried() && self.sale_kind(t).is_some())
            .collect();
        mine.sort_by_key(|t| (self.sale_price(s, t).is_err(), place_of(t)));
        let items: Vec<Value> = mine
            .into_iter()
            .map(|t| {
                let mut v = json!({"id": t.id, "name": t.name, "kind": t.kind,
                                   "module": t.module, "q": self.arms_quality(t), "stolen": t.stolen});
                match self.sale_price(s, t) {
                    Ok((now, next)) => {
                        v["price"] = json!(now);
                        v["next"] = json!(next);
                    }
                    Err(why) => v["why"] = json!(why),
                }
                v
            })
            .collect();
        json!({"shop": s.id, "place": place, "items": items})
    }
}
