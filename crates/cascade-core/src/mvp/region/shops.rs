//! # Shops of the city and of the main station (ADR 0092)
//!
//! Weapons, modules and food in the city's port and at the main station. A
//! shop is a room or a counter with shelves; what lies on a shelf is a real
//! thing: it is taken into the hand, looked at, paid for at the till or put
//! back. Carried out unpaid it is a theft, as in the armoury of the moon
//! (`arms/shop.rs`).
//!
//! Nothing comes from nowhere. A thing on a shelf was bought by the shop: its
//! grams left the port's own store (`lanes.rs`, ADR 0086), the port was paid
//! for them and the makers for their work, out of the shop's own till (the
//! account `s:<shop>`). An empty store of the port is an empty shelf until a
//! boat brings more, and the price follows that store as it does at the lift.
//!
//! The data is `data/mvp-shops.json`: the shops, their shelves, their walls
//! (laid over the places in `places.rs`) and the few kinds of food that they
//! brought with them. The page is `apps/mvp/src/region/shops.mjs`. Decided by
//! the agent, Лёша не смотрел: the goods and the numbers.
use super::super::World;
use super::super::economy::Res;
use super::super::flight::{LandedOn, Mode};
use super::super::math::{V3, add, dist, scale};
use super::arms::sales::Glut;
use super::arms::shop::Unpaid;
use super::forge::SHOP_Q;
use super::person::{TLoc, Thing, in_box};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Arc, LazyLock};

pub const SHOPS_JSON: &str = include_str!("../../../data/mvp-shops.json");

/// The debugger's starts (scenario `shops`): a shop each, and one with a
/// weapon to sell.
pub const STAGES: &[&str] = &[
    "city_arms",
    "city_modules",
    "city_food",
    "station_arms",
    "station_modules",
    "station_food",
    "ring_noodle",
    "ring_bar",
    "ring_old",
    "sell",
];

/// What stands at one place of a shelf.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct GoodsDef {
    pub kind: String,
    /// Its own name, when it is not the kind's.
    pub name: String,
    /// The parts of a weapon.
    pub parts: BTreeMap<String, String>,
    /// The module, for the kind `module`.
    pub module: String,
    pub q: i64,
    pub ml: Option<i64>,
    pub tea: bool,
    pub hot: bool,
    /// The price at an even store; 0: what the thing is worth.
    pub price: i64,
}

/// A rack, a case, a stand, a bench or a tray: places for things.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct FixtureDef {
    pub id: String,
    #[serde(rename = "type")]
    pub form: String,
    /// The middle of its back, on the floor (a tray: on its counter).
    pub at: V3,
    /// Out of its front, degrees (0 looks along −z, + left).
    pub yaw: f64,
    /// Its places by a name of `layouts`, or its own: `[to the right of who
    /// faces it, up, out of the back]`, metres.
    pub layout: String,
    pub slots: Vec<V3>,
    pub goods: Vec<Option<GoodsDef>>,
    /// What bought things go to its free places: the kinds' own `slot`s.
    pub takes: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct TillDef {
    pub at: V3,
    pub yaw: f64,
}

/// Who stands behind the counter: `at` came with the shop, `old` stood there
/// before it (a crowd of the place's picture).
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SellerDef {
    pub name: String,
    pub at: Option<[f64; 2]>,
    pub old: Option<[f64; 2]>,
    pub yaw: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ShopDef {
    pub id: String,
    /// `arms`, `modules` or `food`.
    pub kind: String,
    pub name: String,
    pub place: String,
    /// The port whose store fills the shelves.
    pub port: String,
    pub org: String,
    /// What it asks and pays, shares of the worth.
    pub ask: f64,
    pub pay: f64,
    /// The classes of things that it buys.
    pub buys: Vec<String>,
    /// The share of the worth that the makers get for a new thing.
    pub cost: f64,
    /// Seconds until a sold thing is replaced.
    pub again_s: f64,
    pub capital: i64,
    pub zone: Value,
    pub till: TillDef,
    pub seller: SellerDef,
    pub fixtures: Vec<FixtureDef>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ShopsData {
    pub reach: f64,
    pub near: f64,
    /// A thing left lying about in the shop goes back after this, seconds.
    pub back_s: f64,
    /// How far the port's store moves a price.
    pub swing: [f64; 2],
    /// The port's good that a class of things is made of.
    pub from: BTreeMap<String, String>,
    pub layouts: BTreeMap<String, Vec<V3>>,
    pub shops: Vec<ShopDef>,
    #[serde(skip)]
    pub raw: Value,
}

impl ShopsData {
    pub fn load() -> ShopsData {
        let raw = fixed();
        let mut d: ShopsData = serde_json::from_value(raw.clone()).expect("mvp-shops.json types");
        for s in &mut d.shops {
            for f in &mut s.fixtures {
                if let Some(l) = d.layouts.get(&f.layout) {
                    f.slots = l.clone();
                }
            }
        }
        d.raw = raw;
        d
    }
    pub fn shop(&self, id: &str) -> Option<&ShopDef> {
        self.shops.iter().find(|s| s.id == id)
    }
}

impl ShopDef {
    fn fixture(&self, id: &str) -> Option<&FixtureDef> {
        self.fixtures.iter().find(|f| f.id == id)
    }
    /// Its own account.
    pub fn account(&self) -> String {
        format!("s:{}", self.id)
    }
}

impl FixtureDef {
    /// A place of it in the metres of the shop's place.
    pub fn slot(&self, i: usize) -> Option<V3> {
        let [u, y, d] = *self.slots.get(i)?;
        let a = self.yaw.to_radians();
        let f = [-a.sin(), 0.0, -a.cos()];
        let r = [f[2], 0.0, -f[0]];
        Some(add(
            add(self.at, scale(r, u)),
            add(scale(f, d), [0.0, y, 0.0]),
        ))
    }
    fn key(&self, i: usize) -> String {
        format!("{}#{i}", self.id)
    }
}

/// A shop's thing in the player's hands, not paid for.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Taken {
    pub shop: String,
    pub f: String,
    pub i: usize,
    pub price: i64,
    pub name: String,
    /// Since when it lies out of the hands.
    pub left: Option<f64>,
}

#[derive(Clone, Debug, Default)]
pub struct Shops {
    pub data: Arc<ShopsData>,
    pub unpaid: BTreeMap<String, Taken>,
    /// Empty places: when they are filled again, and why not yet.
    pub empty: BTreeMap<String, f64>,
    pub why: BTreeMap<String, String>,
    pub filled: BTreeSet<String>,
    /// Shops whose till has its money.
    pub open: BTreeSet<String>,
    /// Grams that left a shelf and are less than the store counts, and the
    /// thousandths of a credit owed for goods; by port and good.
    pub owe: BTreeMap<String, i64>,
    pub bill: BTreeMap<String, i64>,
    pub glut: BTreeMap<String, Glut>,
    clock: f64,
}

impl Shops {
    pub fn new() -> Shops {
        Shops {
            data: Arc::new(ShopsData::load()),
            ..Shops::default()
        }
    }
}

static RAW: LazyLock<Value> =
    LazyLock::new(|| serde_json::from_str(SHOPS_JSON).unwrap_or(Value::Null));

/// The part's own data for the page (`region().shops`).
pub fn fixed() -> Value {
    RAW.clone()
}

/// Who stands behind the counters of a place, as its spots: they are people
/// like all others there, with a trade and belongings (`folk.rs`).
pub fn sellers(place: &str) -> Vec<Value> {
    let shops = RAW["shops"].as_array().into_iter().flatten();
    (shops.filter(|s| s["place"] == place))
        .filter_map(|s| {
            let (id, q) = (s["id"].as_str()?, &s["seller"]);
            let at = q["at"].as_array().or(q["old"].as_array())?;
            let floor = s["zone"]["min"][1].as_f64()? + 0.5;
            Some(
                json!({"kind": "npc", "id": format!("seller_{id}"), "name": q["name"],
                        "role": q["role"], "pos": [at[0], floor, at[1]], "yaw": q["yaw"],
                        "pose": "stand"}),
            )
        })
        .collect()
}

/// The walls, the shelves and the counters, by place (`places.rs`).
pub fn places() -> Value {
    fixed()["places"].take()
}

/// The kinds of things that came with the shops (`data.rs`).
pub fn things() -> Value {
    fixed()["things"].take()
}

/// A credit has a thousand parts in the bills.
const MILLI: i64 = 1000;

impl World {
    // ----- where and what -----

    fn shops_data(&self) -> Arc<ShopsData> {
        self.region.shops.data.clone()
    }

    /// A place of a shelf in the system frame.
    pub(crate) fn shops_at(&self, s: &ShopDef, f: &FixtureDef, i: usize) -> Option<V3> {
        Some(self.places.get(&s.place)?.frame.to_system(f.slot(i)?))
    }

    fn shops_loc(s: &ShopDef, f: &FixtureDef, i: usize) -> TLoc {
        TLoc::Spot {
            place: s.place.clone(),
            id: f.key(i),
        }
    }

    /// What lies at a place of a shelf.
    pub(crate) fn shops_thing(&self, s: &ShopDef, f: &FixtureDef, i: usize) -> Option<&Thing> {
        let key = f.key(i);
        self.region
            .person
            .things
            .iter()
            .find(|t| matches!(&t.loc, TLoc::Spot { place, id } if *id == key && *place == s.place))
    }

    /// The thing that a place is for, before it is made: its grams and its
    /// passport.
    fn shops_sample(&self, g: &GoodsDef) -> Option<Thing> {
        let d = &self.region.forge.data;
        let def = self.thing_def(&g.kind)?;
        let q = if g.q > 0 { g.q } else { SHOP_Q };
        let mass = |ids: &mut dyn Iterator<Item = &String>| -> i64 {
            ids.filter_map(|p| d.parts.get(p)).map(|p| p.g).sum()
        };
        let (mut name, mut empty_g, mut module, mut quality) =
            (def.name.clone(), def.g, None, None);
        if let Some(w) = d.weapons.get(&g.kind).filter(|_| !g.parts.is_empty()) {
            let mut parts = json!({});
            for (slot, id) in &g.parts {
                parts[slot.as_str()] = json!({"id": id, "q": q, "own": false});
            }
            name = w.name.clone();
            empty_g = mass(&mut g.parts.values());
            module = Some(json!({"type": "weapon", "weapon": g.kind, "parts": parts}));
        } else if let Some(m) = d.modules.get(&g.module) {
            name = m.name.clone();
            empty_g = mass(&mut m.parts.iter());
            module = Some(json!({"type": "module", "module": g.module, "q": q, "by": "завод"}));
            quality = Some(q);
        }
        if !g.name.is_empty() {
            name = g.name.clone();
        }
        Some(Thing {
            id: String::new(),
            kind: g.kind.clone(),
            name,
            empty_g,
            ml: g.ml.unwrap_or(def.ml).clamp(0, def.ml.max(0)),
            charge: 100,
            good: None,
            quality,
            module,
            owner: None,
            stolen: false,
            hot_until: 0.0,
            tea: g.tea,
            tip: false,
            folded: false,
            loc: TLoc::Gone,
        })
    }

    /// The port's good that a thing is made of.
    fn shops_good(&self, t: &Thing) -> String {
        let d = &self.region.shops.data;
        let class = self.thing_def(&t.kind).map_or("", |x| x.class.as_str());
        (d.from.get(class).or_else(|| d.from.get("*")))
            .cloned()
            .unwrap_or_default()
    }

    /// Where the port keeps a good: (port, good), if it does.
    fn shops_store(&self, port: &str, good: &str) -> Option<(usize, usize)> {
        let l = &self.lanes;
        l.port(port)
            .zip(l.good(good))
            .filter(|(p, g)| l.on && l.ports[*p].cap[*g] > 0)
    }

    /// How the port's store moves a price: 1 when it is half full.
    fn shops_swing(&self, port: &str, good: &str) -> f64 {
        let [lo, hi] = self.region.shops.data.swing;
        let base = self.region.data.goods.get(good).map_or(0, |g| g.base);
        match self.shops_store(port, good) {
            Some((p, g)) if base > 0 => (self.lanes.price(p, g) as f64 / base as f64).clamp(lo, hi),
            _ => 1.0,
        }
    }

    /// What a shop asks this player for a thing (`listed`: its price at an
    /// even store, 0 when it is what the thing is worth).
    pub(crate) fn shops_price(&self, s: &ShopDef, t: &Thing, listed: i64) -> i64 {
        let w = if listed > 0 {
            listed as f64
        } else {
            self.arms_worth(t)
        };
        let k = self.shops_swing(&s.port, &self.shops_good(t)) * self.law_price_k(&s.org);
        ((w * s.ask * k - 1e-6).ceil() as i64).max(1)
    }

    fn shops_listed(f: &FixtureDef, i: usize) -> i64 {
        (f.goods.get(i).and_then(Option::as_ref)).map_or(0, |g| g.price)
    }

    /// Who sells here: their number among the people (`folk.rs`).
    fn shops_seller(&self, s: &ShopDef) -> Option<usize> {
        let [x, z] = s.seller.at.or(s.seller.old)?;
        let near = |p: V3| (p[0] - x).hypot(p[2] - z) < 0.3 && (p[1] - s.till.at[1]).abs() < 2.0;
        (self.region.folk.list.iter()).position(|p| p.place == s.place && near(p.at))
    }

    /// Is nobody behind the counter: the seller is dead, and nobody has taken
    /// the place yet? The till is locked then; the shelves are not.
    fn shops_alone(&self, s: &ShopDef) -> bool {
        let who = &self.region.folk.who;
        (self.shops_seller(s)).is_some_and(|i| who.get(&i).is_some_and(|o| o.dead.is_some()))
    }

    /// The till works while somebody stands at it.
    fn shops_served(&self, s: &ShopDef) -> Res<()> {
        if self.shops_alone(s) {
            return Err("за прилавком никого: касса заперта".into());
        }
        Ok(())
    }

    // ----- the till and the port's store -----

    fn shops_has(&self, s: &ShopDef) -> i64 {
        (self.econ.accounts.get(&s.account())).copied().unwrap_or(0)
    }

    /// Grams of a good out of the port's store, paid by the shop.
    fn shops_out(&mut self, s: &ShopDef, good: &str, g: i64) -> Res<()> {
        let Some((p, k)) = self.shops_store(&s.port, good) else {
            // The port does not keep it: it comes with the wide world's boats.
            return Ok(());
        };
        // A thousandth of a crate is as many grams as the crate has kilograms.
        let per = (self.region.data.goods.get(good)).map_or(1, |x| x.unit_kg.max(1));
        let key = format!("{}/{good}", s.port);
        let owe = self.region.shops.owe.get(&key).copied().unwrap_or(0) + g;
        let n = owe / per;
        if self.lanes.ports[p].stock[k] < n.max(1) {
            let name = self.region.data.goods.get(good).map_or(good, |x| &x.name);
            return Err(format!("на складе порта пусто: {}", name.to_lowercase()));
        }
        let price = self.lanes.price(p, k);
        self.lanes.ports[p].stock[k] -= n;
        self.lanes.ledger.taken[k] += n;
        self.region.shops.owe.insert(key.clone(), owe % per);
        let bill = self.region.shops.bill.entry(key).or_default();
        *bill += price * n;
        let cr = *bill / MILLI;
        *bill %= MILLI;
        if cr > 0 {
            self.pay(&s.account(), "shop", cr, &format!("{}: товар", s.name))?;
        }
        Ok(())
    }

    /// Grams of a bought thing into the port's store; the port pays the shop.
    fn shops_in(&mut self, s: &ShopDef, good: &str, g: i64) -> Res<()> {
        let Some((p, k)) = self.shops_store(&s.port, good) else {
            return Ok(());
        };
        let per = (self.region.data.goods.get(good)).map_or(1, |x| x.unit_kg.max(1));
        let key = format!("{}/{good}", s.port);
        let owe = self.region.shops.owe.get(&key).copied().unwrap_or(0) - g;
        let n = (-owe).max(0) / per;
        let port = &self.lanes.ports[p];
        if port.stock[k] + n > port.cap[k] {
            return Err("склад порта полон: сейчас не берут".into());
        }
        let price = self.lanes.bid(p, k);
        self.lanes.ports[p].stock[k] += n;
        self.lanes.ledger.given[k] += n;
        self.region.shops.owe.insert(key.clone(), owe + n * per);
        let bill = self.region.shops.bill.entry(key).or_default();
        *bill -= price * n;
        let cr = (-*bill).max(0) / MILLI;
        *bill += cr * MILLI;
        if cr > 0 {
            self.pay("shop", &s.account(), cr, &format!("{}: сдано", s.name))?;
        }
        Ok(())
    }

    /// The money that a shop opens with comes from its owners once; what it
    /// earns over twice as much goes back to them.
    fn shops_till(&mut self, s: &ShopDef) {
        if self.region.shops.open.insert(s.id.clone()) {
            let why = format!("{}: касса", s.name);
            let _ = self.pay("world", &s.account(), s.capital, &why);
        }
        let over = self.shops_has(s) - 2 * s.capital;
        if over > 0 {
            let why = format!("{}: выручка", s.name);
            let _ = self.pay(&s.account(), "world", over + s.capital / 2, &why);
        }
    }

    // ----- the shelves -----

    /// A new thing at a place of a shelf: bought by the shop.
    fn shops_stock(&mut self, s: &ShopDef, f: &FixtureDef, i: usize, g: &GoodsDef) -> Res<()> {
        let t = self.shops_sample(g).ok_or("такого не делают")?;
        let good = self.shops_good(&t);
        let worth = if g.price > 0 {
            g.price as f64
        } else {
            self.arms_worth(&t)
        };
        let makers = (worth * s.cost).floor() as i64;
        if self.shops_has(s) < makers {
            return Err("лавке не на что закупить".into());
        }
        self.shops_out(s, &good, t.g())?;
        if makers > 0 {
            self.pay(
                &s.account(),
                "world",
                makers,
                &format!("{}: мастерам за {}", s.name, t.name.to_lowercase()),
            )?;
        }
        let loc = Self::shops_loc(s, f, i);
        let owner = Some(s.org.as_str());
        let id = if g.parts.is_empty() {
            let by = json!({"name": t.name, "g": t.empty_g, "ml": t.ml, "quality": t.quality,
                            "module": t.module, "owner": owner});
            self.thing_make(&g.kind, by, loc)
        } else {
            let q = if g.q > 0 { g.q } else { SHOP_Q };
            self.arms_make(&g.kind, &g.parts, q, &s.name, owner, loc)
        };
        if let Some(x) = self.region.person.get_mut(&id) {
            x.tea = g.tea;
            if !g.name.is_empty() {
                x.name = g.name.clone();
            }
        }
        Ok(())
    }

    /// Fill what is empty: the whole shop at first sight, later one thing
    /// after another, and not before the buyer's eyes (the cook may).
    fn shops_fill(&mut self, s: &ShopDef, e: V3) {
        if self.shops_alone(s) {
            return;
        }
        let inside =
            (self.places.get(&s.place)).is_some_and(|p| in_box(&s.zone, p.frame.to_local(e)));
        for f in &s.fixtures {
            for (i, g) in f.goods.iter().enumerate() {
                // A kind that this build does not know leaves its place free.
                let Some(g) = g.as_ref().filter(|g| self.thing_def(&g.kind).is_some()) else {
                    continue;
                };
                let key = f.key(i);
                let st = &self.region.shops;
                let due = st.empty.get(&key).copied();
                if due.is_none() && st.filled.contains(&key) {
                    continue;
                }
                let away = st.unpaid.values().any(|u| u.f == f.id && u.i == i);
                let seen = inside && s.kind != "food" && due.is_some();
                if away || seen || due.is_some_and(|t| self.t < t) {
                    continue;
                }
                if self.shops_thing(s, f, i).is_none()
                    && let Err(why) = self.shops_stock(s, f, i, g)
                {
                    let t = self.t + 20.0;
                    self.region.shops.empty.insert(key.clone(), t);
                    self.region.shops.why.insert(key, why);
                    continue;
                }
                let st = &mut self.region.shops;
                st.empty.remove(&key);
                st.why.remove(&key);
                st.filled.insert(key);
            }
        }
    }

    // ----- taking, putting back, paying -----

    fn shops_find(&self, a: &Value) -> Res<ShopDef> {
        let id = a["shop"].as_str().ok_or("нет shop")?;
        (self.region.shops.data.shop(id).cloned()).ok_or_else(|| "такой лавки нет".into())
    }

    fn shops_reach(&self, at: Option<V3>, p: V3) -> Res<()> {
        let (d, max) = (
            dist(at.ok_or("на полке нет такого места")?, p),
            self.region.shops.data.reach,
        );
        if d > max {
            return Err(format!("далеко: {d:.1} м, нужно {max} м"));
        }
        Ok(())
    }

    /// `shop_take {shop, f, i}`: a thing off its shelf into the hand.
    fn a_shop_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let s = self.shops_find(a)?;
        let f = (s.fixture(a["f"].as_str().unwrap_or(""))).ok_or("здесь нет такой полки")?;
        let i = a["i"].as_u64().ok_or("нет i")? as usize;
        self.shops_reach(self.shops_at(&s, f, i), p)?;
        if let Some(why) = self.law_refuses(&s.org) {
            return Err(why);
        }
        let t = (self.shops_thing(&s, f, i).cloned()).ok_or("здесь пусто: привезут позже")?;
        let price = self.shops_price(&s, &t, Self::shops_listed(f, i));
        self.thing_to_hand(&t.id)?;
        if (f.goods.get(i).and_then(Option::as_ref)).is_some_and(|g| g.hot) {
            let until = self.t + super::machines::HOT_S;
            if let Some(x) = self.region.person.get_mut(&t.id) {
                x.hot_until = until;
            }
        }
        self.region.shops.unpaid.insert(
            t.id.clone(),
            Taken {
                shop: s.id.clone(),
                f: f.id.clone(),
                i,
                price,
                name: t.name.clone(),
                left: None,
            },
        );
        // The weapons' part asks its own list before a shot or a throw.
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
            "shop_taken",
            json!({"thing": t.id, "kind": t.kind, "shop": s.id, "price": price}),
        );
        Ok(json!({"thing": t.id, "price": price, "name": t.name}))
    }

    /// `shop_put {}`: the unpaid thing in the hand back to its place.
    fn a_shop_put(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        let u = (self.region.shops.unpaid.get(&t.id).cloned()).ok_or("это не с полки")?;
        let d = self.shops_data();
        let s = d.shop(&u.shop).ok_or("такой лавки нет")?;
        let f = s.fixture(&u.f).ok_or("здесь нет такой полки")?;
        self.shops_reach(self.shops_at(s, f, u.i), p)?;
        self.shops_back(s, f, &t.id, u.i);
        Ok(json!({"thing": t.id, "f": u.f, "i": u.i}))
    }

    fn shops_forget(&mut self, id: &str) {
        self.region.shops.unpaid.remove(id);
        self.region.arms.unpaid.remove(id);
    }

    /// Onto a shelf: a weapon hangs there unfolded, and the shop has checked
    /// one that was put together from its units.
    fn shops_lay(&mut self, id: &str, loc: TLoc) {
        if let Some(x) = self.region.person.get_mut(id) {
            x.folded = false;
            if let Some(m) = x.module.as_mut().and_then(Value::as_object_mut) {
                m.remove("loose");
            }
        }
        self.thing_move(id, loc);
    }

    fn shops_back(&mut self, s: &ShopDef, f: &FixtureDef, id: &str, i: usize) {
        self.shops_lay(id, Self::shops_loc(s, f, i));
        self.shops_forget(id);
        self.fact("shop_back", json!({"thing": id, "shop": s.id}));
    }

    /// The player is taken out by something else than his feet (a death, a
    /// start of the debugger): what is not paid for lies on its shelf again.
    pub(crate) fn shops_leave(&mut self) {
        let d = self.shops_data();
        for (id, u) in std::mem::take(&mut self.region.shops.unpaid) {
            self.region.arms.unpaid.remove(&id);
            let Some(s) = d.shop(&u.shop) else { continue };
            if let Some(f) = s.fixture(&u.f)
                && self.thing(&id).is_some()
            {
                self.shops_back(s, f, &id, u.i);
            }
        }
    }

    /// Is the hand at the till?
    fn shops_at_till(&self, s: &ShopDef, p: V3) -> Res<()> {
        let at = (self.places.get(&s.place)).map(|x| x.frame.to_system(s.till.at));
        self.shops_reach(at, p)
            .map_err(|e| e.replace("далеко:", "далеко до кассы:"))
    }

    /// The person's own store at the place of a shop (`store.rs`).
    fn shops_own_store(&self, s: &ShopDef) -> Option<String> {
        let mut all = self.region.store.hatches.iter();
        all.find(|h| h.place == s.place).map(|h| h.store.clone())
    }

    /// `shop_pay {shop, send?}` at the till: all that was taken off its
    /// shelves. `send`: the shop hands it over to the belt of the person's own
    /// store, all of it or nothing.
    fn a_shop_pay(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let s = self.shops_find(a)?;
        self.shops_at_till(&s, p)?;
        self.shops_served(&s)?;
        if let Some(why) = self.law_refuses(&s.org) {
            return Err(why);
        }
        let list: Vec<(String, Taken)> = (self.region.shops.unpaid.iter())
            .filter(|(id, u)| u.shop == s.id && self.thing(id).is_some_and(|t| t.carried()))
            .map(|(id, u)| (id.clone(), u.clone()))
            .collect();
        if list.is_empty() {
            return Err("сначала возьмите вещь с полки".into());
        }
        let to = if a["send"] == true {
            Some(
                self.shops_own_store(&s)
                    .ok_or("здесь нет вашего хранилища")?,
            )
        } else {
            None
        };
        for (id, _) in &list {
            if let (Some(store), Some(t)) = (&to, self.thing(id))
                && let Some(why) = self.store_refuses(store, &t)
            {
                return Err(why);
            }
        }
        let price: i64 = list.iter().map(|x| x.1.price).sum();
        let names: Vec<&str> = list.iter().map(|x| x.1.name.as_str()).collect();
        let why = format!("{}: {}", s.name, names.join(", ").to_lowercase());
        self.pay("player", &s.account(), price, &why)?;
        for (id, u) in &list {
            self.shops_forget(id);
            if let Some(t) = self.region.person.get_mut(id) {
                t.owner = None;
                t.stolen = false;
            }
            let again = self.t + s.again_s;
            self.region
                .shops
                .empty
                .insert(format!("{}#{}", u.f, u.i), again);
        }
        let ids: Vec<String> = list.into_iter().map(|x| x.0).collect();
        self.fact(
            "shop_paid",
            json!({"shop": s.id, "things": ids, "price": price}),
        );
        if let Some(place) = &to {
            for id in &ids {
                let place = place.clone();
                self.thing_move(id, TLoc::Store { place });
            }
            self.fact(
                "shop_sent",
                json!({"shop": s.id, "store": place, "things": ids}),
            );
        }
        Ok(json!({"price": price, "things": ids, "store": to}))
    }

    /// Unpaid things: one that lies about goes back, one that leaves the shop
    /// is stolen.
    fn shops_watch(&mut self) {
        if self.region.shops.unpaid.is_empty() {
            return;
        }
        let d = self.shops_data();
        let list: Vec<(String, Taken)> = (self.region.shops.unpaid.iter())
            .map(|(k, v)| (k.clone(), v.clone()))
            .collect();
        for (id, u) in list {
            let (Some(t), Some(s)) = (self.thing(&id), d.shop(&u.shop)) else {
                self.shops_forget(&id);
                continue;
            };
            let (Some(pl), Some(f)) = (self.places.get(&s.place), s.fixture(&u.f)) else {
                continue;
            };
            let out = (self.thing_pos(&t)).is_some_and(|q| !in_box(&s.zone, pl.frame.to_local(q)));
            if out {
                self.shops_theft(s, &t, &u);
                continue;
            }
            let since = u.left.unwrap_or(self.t);
            if !t.carried() && self.t - since >= d.back_s {
                self.shops_back(s, f, &id, u.i);
            } else if let Some(x) = self.region.shops.unpaid.get_mut(&id) {
                x.left = (!t.carried()).then_some(since);
            }
        }
    }

    fn shops_theft(&mut self, s: &ShopDef, t: &Thing, u: &Taken) {
        self.shops_forget(&t.id);
        let again = self.t + s.again_s;
        self.region
            .shops
            .empty
            .insert(format!("{}#{}", u.f, u.i), again);
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.owner = Some(s.org.clone());
            x.stolen = true;
        }
        self.fact(
            "shop_stolen",
            json!({"thing": t.id, "shop": s.id, "price": u.price}),
        );
        if self.law_holds() || self.prison_holds() {
            return;
        }
        let at = self.region.person.eyes.unwrap_or_default();
        let how = format!("вынесено из лавки без оплаты: {}", t.name.to_lowercase());
        self.fact(
            "crime",
            json!({"crime": "theft", "org": s.org, "at": at, "how": how}),
        );
        self.law_record("theft", &s.org, &how, at, &s.name, Some(u.price * 2));
        self.region.arms.known.push(t.id.clone());
    }

    /// What is not paid for is not eaten, drunk, injected or fitted.
    pub(crate) fn shops_guard(&self, kind: &str, a: &Value) -> Option<String> {
        if self.region.shops.unpaid.is_empty() || !matches!(kind, "thing_use" | "forge_fit") {
            return None;
        }
        let id = match a["thing"].as_str() {
            Some(id) => id.to_string(),
            None => self.thing_in_hand()?.id,
        };
        let u = self.region.shops.unpaid.get(&id)?;
        Some(format!("сначала оплатите: {} кр у кассы", u.price))
    }

    // ----- selling one's own -----

    /// What a shop counts a thing by: the module, or the kind.
    fn shops_kind(t: &Thing) -> String {
        (t.module.as_ref())
            .filter(|m| m["type"] == "module")
            .and_then(|m| m["module"].as_str())
            .map_or(t.kind.clone(), str::to_string)
    }

    fn shops_glut(&self, s: &ShopDef, kind: &str) -> f64 {
        let g = &self.region.arms.data.glut;
        (self.region.shops.glut.get(&format!("{}/{kind}", s.id)))
            .map_or(0.0, |x| (x.n - (self.t - x.t) / g.s.max(1.0)).max(0.0))
    }

    /// What a shop pays for a thing now and for the next one like it, or why
    /// it does not take it.
    pub(crate) fn shops_bid(&self, s: &ShopDef, t: &Thing) -> Res<(i64, i64)> {
        let class = self.thing_def(&t.kind).map_or("", |d| d.class.as_str());
        if !s.buys.iter().any(|c| c == class) {
            return Err("такое здесь не берут".into());
        }
        if self.region.shops.unpaid.contains_key(&t.id) {
            return Err("это ещё не ваше".into());
        }
        if t.module.as_ref().is_some_and(|m| m["job"].is_string()) {
            return Err("сделано по наряду: сдайте на верстаке".into());
        }
        self.gunkit_whole(t)?;
        if t.stolen || t.owner.as_ref().is_some_and(|o| o != "player") {
            return Err("номер в розыске: чужое здесь не берут".into());
        }
        let full = (self.region.person.things.iter())
            .any(|x| matches!(&x.loc, TLoc::Box { id } if *id == t.id));
        if full || (t.loc == TLoc::Back && self.pack_volume().0 > 0.0) {
            return Err("сначала выньте то, что внутри".into());
        }
        let good = self.shops_good(t);
        let w = self.arms_worth(t) * s.pay * self.shops_swing(&s.port, &good);
        let n = self.shops_glut(s, &Self::shops_kind(t));
        let k = self.region.arms.data.glut.k;
        let at = |n: f64| ((w * k.powf(n)).floor() as i64).max(1);
        Ok((at(n), at(n + 1.0)))
    }

    /// A free place that takes a bought thing.
    fn shops_free(&self, s: &ShopDef, t: &Thing) -> Option<TLoc> {
        let slot = self.thing_def(&t.kind)?.slot.clone();
        s.fixtures
            .iter()
            .filter(|f| f.takes.contains(&slot))
            .flat_map(|f| (0..f.slots.len()).map(move |i| (f, i)))
            .filter(|(f, i)| f.goods.get(*i).is_none_or(Option::is_none))
            .find(|(f, i)| self.shops_thing(s, f, *i).is_none())
            .map(|(f, i)| Self::shops_loc(s, f, i))
    }

    /// `shop_sell {shop, thing}` at the till: the money out of the shop's own
    /// till, the thing onto a free place or into the port's store.
    fn a_shop_sell(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let s = self.shops_find(a)?;
        self.shops_at_till(&s, p)?;
        self.shops_served(&s)?;
        if let Some(why) = self.law_refuses(&s.org) {
            return Err(why);
        }
        let id = a["thing"].as_str().ok_or("нет thing")?;
        let t = (self.thing(id).filter(Thing::carried)).ok_or("это не у вас")?;
        let (price, next) = self.shops_bid(&s, &t)?;
        if self.shops_has(&s) < price {
            return Err("в кассе сейчас нет столько денег".into());
        }
        let place = self.shops_free(&s, &t);
        if place.is_none() {
            let good = self.shops_good(&t);
            self.shops_in(&s, &good, t.g())?;
        }
        let why = format!("{}: {}", s.name, t.name.to_lowercase());
        self.pay(&s.account(), "player", price, &why)?;
        let kind = Self::shops_kind(&t);
        let n = self.shops_glut(&s, &kind) + 1.0;
        let now = self.t;
        (self.region.shops.glut).insert(format!("{}/{kind}", s.id), Glut { n, t: now });
        let shown = place.is_some();
        match place {
            Some(loc) => {
                if let Some(x) = self.region.person.get_mut(id) {
                    x.owner = Some(s.org.clone());
                }
                self.shops_lay(id, loc);
            }
            None => {
                self.region.arms.cells.remove(id);
                self.thing_gone(id, "продано");
            }
        }
        self.fact(
            "shop_sold",
            json!({"thing": id, "kind": kind, "shop": s.id, "price": price, "next": next}),
        );
        Ok(json!({"price": price, "next": next, "shown": shown, "name": t.name}))
    }

    // ----- the four functions of a part -----

    pub(crate) fn shops_tick(&mut self, dt: f64) {
        self.shops_watch();
        self.region.shops.clock -= dt;
        if self.region.shops.clock > 0.0 {
            return;
        }
        self.region.shops.clock = 0.4;
        let Some(e) = self.region.person.eyes else {
            return;
        };
        let d = self.shops_data();
        for s in &d.shops {
            if self.shops_near(s, e) {
                self.shops_till(s);
                self.shops_fill(s, e);
            }
        }
        // An empty cup is a cup.
        for t in &mut self.region.person.things {
            if t.kind == "takecup" && t.ml == 0 && t.name.contains(' ') {
                t.name = t.name.split(' ').next().unwrap_or("Чашка").into();
                t.tea = false;
            }
        }
    }

    fn shops_near(&self, s: &ShopDef, e: V3) -> bool {
        (self.places.get(&s.place))
            .is_some_and(|p| dist(p.frame.to_system(s.till.at), e) < self.region.shops.data.near)
    }

    pub(crate) fn shops_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "shop_take" => self.a_shop_take(a),
            "shop_put" => self.a_shop_put(a),
            "shop_pay" => self.a_shop_pay(a),
            "shop_sell" => self.a_shop_sell(a),
            _ => return None,
        })
    }

    /// The shops near the eyes: what lies where and for how much, what is
    /// empty and why, and at a till what it takes.
    pub(crate) fn shops_state(&self) -> Value {
        let st = &self.region.shops;
        let Some(e) = self.region.person.eyes else {
            return json!({"unpaid": st.unpaid, "list": []});
        };
        let mut list: Vec<Value> = Vec::new();
        for s in st.data.shops.iter().filter(|s| self.shops_near(s, e)) {
            let (mut goods, mut empty) = (Vec::new(), serde_json::Map::new());
            for f in &s.fixtures {
                for i in 0..f.slots.len() {
                    let key = f.key(i);
                    if let Some(t) = self.shops_thing(s, f, i) {
                        let g = f.goods.get(i).and_then(Option::as_ref);
                        goods.push(json!({
                            "f": f.id, "i": i, "id": t.id, "kind": t.kind, "name": t.name,
                            "price": self.shops_price(s, t, Self::shops_listed(f, i)),
                            "g": t.g(), "ml": t.ml, "tea": t.tea, "module": t.module,
                            "q": t.module.as_ref().map(|_| self.arms_quality(t)),
                            "hot": g.is_some_and(|g| g.hot), "used": g.is_none(),
                        }));
                    } else if let Some(w) = st.why.get(&key) {
                        empty.insert(key, json!(w));
                    }
                }
            }
            let pl = self.places.get(&s.place);
            let till = pl.map(|p| dist(p.frame.to_system(s.till.at), e));
            let sell =
                (till.is_some_and(|d| d < 5.0) && !s.buys.is_empty()).then(|| self.shops_offers(s));
            list.push(json!({
                "id": s.id, "shut": self.law_refuses(&s.org), "alone": self.shops_alone(s),
                "who": self.shops_seller(s).map(|i| self.folk_name(i)),
                "goods": goods, "empty": empty, "sell": sell, "store": self.shops_shown(s),
            }));
        }
        json!({"unpaid": st.unpaid, "list": list})
    }

    /// The port's store of what a shop sells: (good, thousandths, the most).
    fn shops_shown(&self, s: &ShopDef) -> Value {
        let good = match s.kind.as_str() {
            "arms" => "parts",
            "modules" => "modules",
            _ => "food",
        };
        match self.shops_store(&s.port, good) {
            Some((p, g)) => {
                let x = &self.lanes.ports[p];
                json!({"good": good, "n": x.stock[g], "cap": x.cap[g],
                       "k": self.shops_swing(&s.port, good)})
            }
            None => Value::Null,
        }
    }

    /// What of the player's things a shop takes, the hand first.
    fn shops_offers(&self, s: &ShopDef) -> Value {
        let mut mine: Vec<&Thing> = (self.region.person.things.iter())
            .filter(|t| t.carried() && t.loc != TLoc::Back)
            .filter(|t| {
                let class = self.thing_def(&t.kind).map_or("", |d| d.class.as_str());
                s.buys.iter().any(|c| c == class) && !self.region.shops.unpaid.contains_key(&t.id)
            })
            .collect();
        mine.sort_by_key(|t| {
            (
                self.shops_bid(s, t).is_err(),
                !matches!(t.loc, TLoc::Hand | TLoc::Hands),
            )
        });
        let rows = mine.into_iter().map(|t| {
            let mut v = json!({"id": t.id, "name": t.name, "kind": t.kind,
                               "q": t.module.as_ref().map(|_| self.arms_quality(t))});
            match self.shops_bid(s, t) {
                Ok((now, next)) => {
                    v["price"] = json!(now);
                    v["next"] = json!(next);
                }
                Err(why) => v["why"] = json!(why),
            }
            v
        });
        rows.collect()
    }

    /// Prepare a start of the debugger: money, the ship in the station's port
    /// for a shop there, and for `sell` a weapon in the hand.
    pub(crate) fn shops_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "shops" || !STAGES.contains(&stage) {
            return None;
        }
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < 1_600 {
            let _ = self.pay("n:works", "player", 1_600 - have, "отладчик: аванс");
        }
        let shop = if stage == "sell" {
            self.arms_give("smg", Value::Null, 560, true);
            "city_arms"
        } else {
            stage
        };
        // The ship waits in the station's port; to the city's shops one comes as one is.
        let at = (&self.ship.mode, &self.ship.landed);
        let there = matches!(at, (Mode::Landed, LandedOn::Pad { place, .. }) if place == "station");
        let def = self.region.shops.data.shop(shop);
        if def.is_some_and(|s| s.place == "station") && !there {
            self.debug_land("station");
        }
        Some(Ok(json!({"shop": shop})))
    }
}

#[cfg(test)]
mod tests;
