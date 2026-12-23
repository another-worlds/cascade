//! The shops of the city and the station: rooms that a body walks into, goods
//! that come out of the port's store, money that goes between accounts, and
//! what happens to who does not pay.
use super::super::super::World;
use super::super::super::math::{V3, add, scale};
use super::super::super::places::Solid;
use super::*;
use std::collections::VecDeque;

/// Half the width of a body (`apps/mvp/src/body.mjs`).
const BODY: f64 = 0.3;

/// The player's eyes at a point of a place, on foot.
fn stand(w: &mut World, place: &str, l: V3) -> V3 {
    let p = w.places.get(place).unwrap().frame.to_system(l);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    p
}

fn act(w: &mut World, eye: V3, mut a: Value) -> Value {
    a["actor_pos"] = json!(eye);
    w.act(&a)
}

fn run(w: &mut World, s: f64) {
    for _ in 0..(s / 0.05).round() as usize {
        w.t += 0.05;
        w.shops_tick(0.05);
    }
}

fn data(w: &World) -> Arc<ShopsData> {
    w.region.shops.data.clone()
}

/// The floor of a shop, metres in its place.
fn floor(s: &ShopDef) -> f64 {
    s.zone["min"][1].as_f64().unwrap() + 0.5
}

/// Out of the front of a fixture, `d` metres before one of its places.
fn before(s: &ShopDef, f: &FixtureDef, i: usize, d: f64) -> V3 {
    let a = f.yaw.to_radians();
    let q = add(f.slot(i).unwrap(), scale([-a.sin(), 0.0, -a.cos()], d));
    [q[0], floor(s), q[2]]
}

/// The solids of a place, and those of the shops alone. The ring round the
/// station is a wall for ships only.
fn walls<'a>(w: &'a World, place: &str, only: &str) -> Vec<&'a Solid> {
    let p = w.places.get(place).unwrap();
    (p.solids.iter())
        .filter(|s| s.kind != "ring" && s.id.starts_with(only))
        .collect()
}

/// Can a body stand at a point of a place: no wall, counter or shelf in it.
fn free(walls: &[&Solid], q: V3, r: f64) -> bool {
    !walls.iter().any(|s| {
        s.min[0] < q[0] + r
            && s.max[0] > q[0] - r
            && s.min[2] < q[2] + r
            && s.max[2] > q[2] - r
            && s.min[1] < q[1] + 1.9
            && s.max[1] > q[1] + 0.35
    })
}

/// The eyes of a body before a place of a shelf: where it can stand and the
/// hand reaches.
fn spot(w: &World, s: &ShopDef, f: &FixtureDef, i: usize) -> V3 {
    let all = walls(w, &s.place, "");
    for d in [0.75, 0.9, 1.05, 1.2, 1.35, 1.5, 1.65, 1.8] {
        for side in [0.0, 0.35, -0.35, 0.7, -0.7] {
            let a = f.yaw.to_radians();
            let q = add(before(s, f, i, d), scale([-a.cos(), 0.0, a.sin()], side));
            let eye = [q[0], q[1] + 1.66, q[2]];
            let far = dist(eye, f.slot(i).unwrap());
            if far < w.region.shops.data.reach - 0.1 && free(&all, q, BODY) {
                return eye;
            }
        }
    }
    panic!("nobody can reach {} of {}", f.key(i), s.id);
}

/// The eyes of who stands at the till.
fn at_till(w: &World, s: &ShopDef) -> V3 {
    let all = walls(w, &s.place, "");
    let a = s.till.yaw.to_radians();
    for d in [0.6, 0.75, 0.9, 1.1, 1.3, 1.5] {
        for side in [0.0, 0.3, -0.3, 0.6, -0.6] {
            let q = add(
                add(s.till.at, scale([-a.sin(), 0.0, -a.cos()], d)),
                scale([-a.cos(), 0.0, a.sin()], side),
            );
            if free(&all, [q[0], floor(s), q[2]], BODY) {
                return [q[0], floor(s) + 1.66, q[2]];
            }
        }
    }
    panic!("nobody can stand at the till of {}", s.id);
}

/// A world with a full purse; the player at a shop whose shelves are full.
fn shop(id: &str) -> (World, ShopDef) {
    let mut w = World::new(1);
    let purse = w.econ.accounts.entry("player".into()).or_default();
    let had = std::mem::replace(purse, 5_000);
    *w.econ.accounts.entry("world".into()).or_default() -= 5_000 - had;
    let s = data(&w).shop(id).unwrap().clone();
    let e = at_till(&w, &s);
    stand(&mut w, &s.place, e);
    run(&mut w, 1.0);
    (w, s)
}

/// Take the thing at a place of a shelf: its id.
fn take(w: &mut World, s: &ShopDef, f: &str, i: usize) -> String {
    let fx = s.fixture(f).unwrap();
    let at = spot(w, s, fx, i);
    let eye = stand(w, &s.place, at);
    let r = act(
        w,
        eye,
        json!({"kind": "shop_take", "shop": s.id, "f": f, "i": i}),
    );
    assert_eq!(r["ok"], true, "{} {f}#{i}: {r}", s.id);
    r["thing"].as_str().unwrap().to_string()
}

fn to_till(w: &mut World, s: &ShopDef) -> V3 {
    let at = at_till(w, s);
    stand(w, &s.place, at)
}

#[test]
fn everything_on_every_shelf_is_taken_by_hand_and_put_back() {
    let mut w = World::new(1);
    for s in &data(&w).shops {
        let e = at_till(&w, s);
        stand(&mut w, &s.place, e);
        run(&mut w, 1.0);
        let mut n = 0;
        for f in &s.fixtures {
            assert!(f.goods.len() <= f.slots.len(), "{}: places", f.id);
            for (i, g) in f.goods.iter().enumerate() {
                if g.as_ref().is_none_or(|g| w.thing_def(&g.kind).is_none()) {
                    continue;
                }
                let id = take(&mut w, s, &f.id, i);
                let t = w.thing(&id).unwrap();
                assert!(matches!(t.loc, TLoc::Hand | TLoc::Hands), "{t:?}");
                assert_eq!(t.owner.as_deref(), Some("port"));
                let at = spot(&w, s, f, i);
                let eye = stand(&mut w, &s.place, at);
                let r = act(&mut w, eye, json!({"kind": "shop_put"}));
                assert_eq!(r["ok"], true, "{} back: {r}", t.name);
                assert_eq!(w.shops_thing(s, f, i).unwrap().id, id);
                n += 1;
            }
        }
        assert!(n >= 4, "{} sells {n} things", s.id);
        assert!(w.region.shops.unpaid.is_empty());
    }
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_body_walks_into_every_shop_and_round_its_shelves() {
    let w = World::new(1);
    let step = 0.05;
    for s in &data(&w).shops {
        let z = |k: &str, a: usize| s.zone[k][a].as_f64().unwrap();
        let (x0, z0) = (z("min", 0) - 1.5, z("min", 2) - 1.5);
        let nx = ((z("max", 0) + 1.5 - x0) / step) as usize;
        let nz = ((z("max", 2) + 1.5 - z0) / step) as usize;
        let near: Vec<&Solid> = (walls(&w, &s.place, "").into_iter())
            .filter(|b| {
                b.min[0] < z("max", 0) + 2.0
                    && b.max[0] > z("min", 0) - 2.0
                    && b.min[2] < z("max", 2) + 2.0
                    && b.max[2] > z("min", 2) - 2.0
            })
            .collect();
        let at = |i: usize, k: usize| [x0 + i as f64 * step, floor(s), z0 + k as f64 * step];
        let cell = |q: V3| {
            (
                ((q[0] - x0) / step).round() as usize,
                ((q[2] - z0) / step).round() as usize,
            )
        };
        let mut seen = vec![false; nx * nz];
        let mut line = VecDeque::from([cell(at_till(&w, s))]);
        while let Some((i, k)) = line.pop_front() {
            if i >= nx || k >= nz || seen[i * nz + k] || !free(&near, at(i, k), BODY - 0.02) {
                continue;
            }
            seen[i * nz + k] = true;
            line.push_back((i + 1, k));
            line.push_back((i, k + 1));
            if i > 0 {
                line.push_back((i - 1, k));
            }
            if k > 0 {
                line.push_back((i, k - 1));
            }
        }
        // From the till one gets out of the shop, and to every shelf.
        let rim = (0..nx * nz).filter(|n| seen[*n]).any(|n| {
            let q = at(n / nz, n % nz);
            !in_box(&s.zone, q)
        });
        assert!(rim, "{}: there is no way out", s.id);
        for f in &s.fixtures {
            for i in 0..f.slots.len() {
                let e = spot(&w, s, f, i);
                let (a, b) = cell(e);
                let near = (a - 1..=a + 1).any(|i| (b - 1..=b + 1).any(|k| seen[i * nz + k]));
                assert!(near, "{}: no way to {}", s.id, f.key(i));
            }
        }
    }
}

#[test]
fn the_shops_stand_clear_of_the_ways_the_terminals_and_the_machines() {
    let w = World::new(1);
    let two = |v: &Value| [v[0].as_f64().unwrap(), v[1].as_f64().unwrap()];
    for (place, y) in [("city", 20.0), ("station", 0.0)] {
        let raw = &w.places.raw[place];
        let ours = walls(&w, place, "shop_");
        assert!(ours.len() > 10);
        let mut lines = vec![raw["walk"]["points"].clone()];
        lines.extend(
            raw["paths"]
                .as_object()
                .into_iter()
                .flatten()
                .map(|p| p.1.clone()),
        );
        for line in &lines {
            for p in line
                .as_array()
                .into_iter()
                .flatten()
                .collect::<Vec<_>>()
                .windows(2)
            {
                let (a, b) = (two(p[0]), two(p[1]));
                let n = ((b[0] - a[0]).hypot(b[1] - a[1]) / 0.2).ceil().max(1.0) as usize;
                for i in 0..=n {
                    let k = i as f64 / n as f64;
                    let q = [a[0] + (b[0] - a[0]) * k, y, a[1] + (b[1] - a[1]) * k];
                    assert!(free(&ours, q, 0.5), "{place}: the way at {q:?}");
                }
            }
        }
        let p = w.places.get(place).unwrap();
        for t in &p.terminals {
            for d in [0.4, 0.7, 0.9] {
                let q = add(t.pos, scale(t.facing, d));
                assert!(free(&ours, [q[0], y, q[2]], 0.35), "{}", t.id);
            }
        }
        for m in super::super::machines::fixed()["at"][place]
            .as_array()
            .unwrap()
        {
            let q = [
                m[6].as_f64().unwrap(),
                m[1].as_f64().unwrap(),
                m[7].as_f64().unwrap(),
            ];
            assert!(free(&ours, q, 0.4), "the machine at {q:?}");
        }
        // Nobody who stands there stands in a wall now.
        let decor = raw["decor"].as_array().into_iter().flatten();
        for d in decor.filter(|d| d["kind"] == "people" && d["y"] == y) {
            for r in d["stand"].as_array().into_iter().flatten() {
                let q = [r[0].as_f64().unwrap(), y, r[1].as_f64().unwrap()];
                assert!(free(&ours, q, 0.2), "{place}: a man at {q:?}");
            }
        }
    }
    // Doors: 1.4 m of width and 2.4 m of height at the two that have walls
    // all round, and a wall stops a shot.
    let city = w.places.get("city").unwrap();
    let get = |id: &str| city.solids.iter().find(|s| s.id == id).unwrap();
    assert!(get("shop_ca_window_e").min[0] - get("shop_ca_window_w").max[0] >= 1.4);
    assert!(get("shop_ca_front").min[1] - 20.0 >= 2.4);
    let o = city.frame.to_system([8.0, 21.5, -28.5]);
    let d = city.frame.dir_to_system([0.0, 0.0, 1.0]);
    let (far, _) = w.wall_ray(o, d, 20.0).expect("a wall");
    assert!(
        (far - 2.4).abs() < 0.05,
        "the shop window stops a shot: {far}"
    );
}

#[test]
fn a_bought_thing_leaves_the_ports_store_and_every_credit_has_an_account() {
    let (mut w, s) = shop("city_arms");
    let (p, g) = w.shops_store("city", "parts").unwrap();
    let left = |w: &World| {
        let owe = w.region.shops.owe.get("city/parts").copied().unwrap_or(0);
        w.lanes.ports[p].stock[g] * 300 - owe
    };
    assert_eq!(w.lanes.leak(g), 0);
    let before = left(&w);
    let id = take(&mut w, &s, "ca_rack", 4);
    let t = w.thing(&id).unwrap();
    let price = w.region.shops.unpaid[&id].price;
    assert!((150..400).contains(&price), "a carbine for {price}");
    // Not paid for: it neither fires nor goes for nothing at the till of
    // another shop.
    let eye = to_till(&mut w, &s);
    let purse = w.econ.accounts["player"];
    let r = act(&mut w, eye, json!({"kind": "shop_pay", "shop": s.id}));
    assert_eq!(r["price"], price, "{r}");
    assert_eq!(w.econ.accounts["player"], purse - price);
    let mine = w.thing(&id).unwrap();
    assert!(mine.owner.is_none() && !mine.stolen && mine.carried());
    // The place is empty while the buyer looks, and filled when he has gone.
    let f = s.fixture("ca_rack").unwrap();
    run(&mut w, 1.0);
    assert!(w.shops_thing(&s, f, 4).is_none());
    w.t += s.again_s;
    run(&mut w, 1.0);
    assert!(w.shops_thing(&s, f, 4).is_none(), "not before his eyes");
    assert_eq!(left(&w), before, "nothing left the store yet");
    stand(&mut w, "city", [2.5, 21.66, -30.0]);
    run(&mut w, 1.0);
    let new = w.shops_thing(&s, f, 4).expect("a new one").clone();
    assert_ne!(new.id, id);
    assert_eq!(new.g(), t.g());
    // A little is always owed: less than a thousandth of a crate.
    assert_eq!(left(&w), before - t.g(), "its grams are out of the store");
    assert_eq!(w.lanes.leak(g), 0);
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn the_price_follows_the_ports_store_and_an_empty_one_is_an_empty_shelf() {
    let mut w = World::new(1);
    let s = data(&w).shop("station_modules").unwrap().clone();
    let (p, g) = w.shops_store("station", "modules").unwrap();
    let cap = w.lanes.ports[p].cap[g];
    let f = s.fixture("sm_back").unwrap().clone();
    let sample = w.shops_sample(f.goods[0].as_ref().unwrap()).unwrap();
    let mut at = |n: i64| {
        let old = std::mem::replace(&mut w.lanes.ports[p].stock[g], n);
        let price = w.shops_price(&s, &sample, 0);
        w.lanes.ports[p].stock[g] = old;
        price
    };
    let (rich, half, poor) = (at(cap), at(cap / 2), at(cap / 50));
    assert!(rich < half && half < poor, "{rich} {half} {poor}");
    // Nothing in the store: nothing on the shelves, and the reason in words.
    w.lanes.ports[p].stock[g] = 0;
    let e = at_till(&w, &s);
    stand(&mut w, "station", e);
    run(&mut w, 1.0);
    assert!(w.shops_thing(&s, &f, 0).is_none());
    let st = w.shops_state();
    let me = (st["list"].as_array().unwrap().iter())
        .find(|x| x["id"] == "station_modules")
        .unwrap();
    let why = me["empty"]["sm_back#0"].as_str().unwrap();
    assert!(why.contains("на складе порта пусто"), "{why}");
    // A boat brings more: the shelf fills when nobody looks at it.
    w.lanes.ports[p].stock[g] = cap;
    w.lanes.ledger.given[g] += cap;
    stand(&mut w, "station", [-14.0, 1.66, -72.0]);
    run(&mut w, 25.0);
    assert!(w.shops_thing(&s, &f, 0).is_some());
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn an_unpaid_thing_is_not_used_and_carried_out_it_is_stolen() {
    let (mut w, s) = shop("city_food");
    let id = take(&mut w, &s, "cf_tray", 1);
    let eye = to_till(&mut w, &s);
    let r = act(&mut w, eye, json!({"kind": "thing_use", "thing": id}));
    assert_eq!(r["ok"], false);
    assert!(
        r["reason"].as_str().unwrap().contains("сначала оплатите"),
        "{r}"
    );
    // Paid for, it is hot and it is eaten.
    let r = act(&mut w, eye, json!({"kind": "shop_pay", "shop": s.id}));
    assert_eq!(r["ok"], true, "{r}");
    assert!(w.thing(&id).unwrap().hot_until > w.t);
    w.fight.fighter.health = 40;
    let r = act(&mut w, eye, json!({"kind": "thing_use", "thing": id}));
    assert_eq!(r["used"], "food", "{r}");
    assert!(w.fight.fighter.health > 40);
    // The next bowl leaves without the money.
    let id = take(&mut w, &s, "cf_tray", 2);
    let name = w.thing(&id).unwrap().name;
    stand(&mut w, "city", [38.0, 21.66, -41.6]);
    run(&mut w, 0.2);
    let t = w.thing(&id).unwrap();
    assert!(t.stolen && t.owner.as_deref() == Some("port"), "{t:?}");
    assert!(w.facts.iter().any(|f| f.kind == "shop_stolen"));
    let r = w.region.law.records.last().expect("a record");
    assert_eq!((r.kind.as_str(), r.org.as_str()), ("theft", "port"));
    assert!(r.how.contains(&name.to_lowercase()), "{}", r.how);
    assert!(w.region.shops.unpaid.is_empty() && w.region.arms.unpaid.is_empty());
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_thing_left_in_the_shop_goes_back_and_a_death_gives_all_back() {
    let (mut w, s) = shop("station_arms");
    let id = take(&mut w, &s, "sa_case", 0);
    let at = w
        .places
        .get("station")
        .unwrap()
        .frame
        .to_system([-20.0, 0.02, -66.6]);
    w.thing_move(&id, TLoc::World { pos: at, yaw: 0.0 });
    run(&mut w, 2.0);
    assert!(w.region.shops.unpaid.contains_key(&id));
    run(&mut w, 4.0);
    assert!(w.region.shops.unpaid.is_empty());
    let f = s.fixture("sa_case").unwrap();
    assert_eq!(w.shops_thing(&s, f, 0).unwrap().id, id);
    let id = take(&mut w, &s, "sa_rack", 0);
    w.shops_leave();
    let f = s.fixture("sa_rack").unwrap();
    assert_eq!(w.shops_thing(&s, f, 0).unwrap().id, id);
}

#[test]
fn a_used_weapon_is_bought_for_less_and_stands_on_a_free_hook() {
    let (mut w, s) = shop("city_arms");
    let id = w.arms_give("smg", Value::Null, 560, true);
    let eye = to_till(&mut w, &s);
    let t = w.thing(&id).unwrap();
    let (bid, next) = w.shops_bid(&s, &t).unwrap();
    let ask = w.shops_price(&s, &t, 0);
    assert!(bid < ask && next < bid, "{bid} {ask} {next}");
    let (purse, till) = (w.econ.accounts["player"], w.shops_has(&s));
    let r = act(
        &mut w,
        eye,
        json!({"kind": "shop_sell", "shop": s.id, "thing": id}),
    );
    assert_eq!(
        (&r["price"], &r["shown"]),
        (&json!(bid), &json!(true)),
        "{r}"
    );
    assert_eq!(w.econ.accounts["player"], purse + bid);
    assert_eq!(w.shops_has(&s), till - bid);
    let f = s.fixture("ca_rack").unwrap();
    assert_eq!(w.shops_thing(&s, f, 5).unwrap().id, id, "on the free hook");
    // The hook is taken: the next one goes into the port's store.
    let (p, g) = w.shops_store("city", "parts").unwrap();
    let (had, owed) = (w.lanes.ports[p].stock[g], w.region.shops.owe["city/parts"]);
    let id = w.arms_give("smg", Value::Null, 560, true);
    let gr = w.thing(&id).unwrap().g();
    let r = act(
        &mut w,
        eye,
        json!({"kind": "shop_sell", "shop": s.id, "thing": id}),
    );
    assert_eq!(
        (&r["price"], &r["shown"]),
        (&json!(next), &json!(false)),
        "{r}"
    );
    assert!(w.thing(&id).is_none());
    let now = w.lanes.ports[p].stock[g] * 300 - w.region.shops.owe["city/parts"];
    assert_eq!(now, had * 300 - owed + gr, "its grams are in the store");
    assert_eq!(w.lanes.leak(g), 0);
    // A stolen one is not taken.
    let id = w.arms_give("pistol", Value::Null, 560, true);
    w.region.person.get_mut(&id).unwrap().stolen = true;
    let r = act(
        &mut w,
        eye,
        json!({"kind": "shop_sell", "shop": s.id, "thing": id}),
    );
    assert!(r["reason"].as_str().unwrap().contains("в розыске"), "{r}");
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn half_a_weapon_is_not_bought_and_a_folded_one_hangs_unfolded() {
    let (mut w, s) = shop("city_arms");
    let f = s.fixture("ca_rack").unwrap();
    let i = (0..f.slots.len())
        .find(|i| w.shops_thing(&s, f, *i).is_some_and(|t| t.kind == "smg"))
        .expect("a submachine gun on the wall");
    let id = take(&mut w, &s, "ca_rack", i);
    w.region.person.get_mut(&id).unwrap().folded = true;
    let at = spot(&w, &s, f, i);
    let eye = stand(&mut w, &s.place, at);
    let r = act(&mut w, eye, json!({"kind": "shop_put"}));
    assert_eq!(r["i"], json!(i), "{r}");
    assert!(!w.shops_thing(&s, f, i).unwrap().folded);
    // Without its units it is not a weapon that somebody buys.
    let id = w.arms_give("rifle", Value::Null, 560, true);
    let x = w.region.person.get_mut(&id).unwrap();
    x.module = Some(json!({"type": "weapon", "weapon": "rifle", "parts": {}}));
    let eye = to_till(&mut w, &s);
    let r = act(
        &mut w,
        eye,
        json!({"kind": "shop_sell", "shop": s.id, "thing": id}),
    );
    assert!(r["reason"].as_str().unwrap().contains("в разборе"), "{r}");
}

#[test]
fn a_bought_module_is_fitted_and_an_unpaid_one_is_not() {
    let (mut w, s) = shop("station_modules");
    let id = take(&mut w, &s, "sm_side", 2);
    let eye = to_till(&mut w, &s);
    let r = act(&mut w, eye, json!({"kind": "forge_fit", "thing": id}));
    assert!(
        r["reason"].as_str().unwrap().contains("сначала оплатите"),
        "{r}"
    );
    act(&mut w, eye, json!({"kind": "shop_pay", "shop": s.id}));
    let r = act(&mut w, eye, json!({"kind": "forge_fit", "thing": id}));
    assert_eq!(r["ok"], true, "{r}");
    let fitted = w.forge_json()["fitted"].clone();
    let on = |x: &Value| x["thing"] == id.as_str() && x["target"] == "suit";
    assert!(fitted.as_array().unwrap().iter().any(on), "{fitted}");
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn every_counter_has_its_seller_and_without_one_the_till_is_locked() {
    let (mut w, s) = shop("city_arms");
    for s in &data(&w).shops {
        let i = (w.shops_seller(s)).unwrap_or_else(|| panic!("nobody sells in {}", s.id));
        let p = &w.region.folk.list[i];
        assert!(
            !s.seller.name.is_empty() && w.folk_name(i) == s.seller.name,
            "{p:?}"
        );
        let set = match (s.kind.as_str(), s.id.as_str()) {
            ("arms", "ring_old") | (_, "ring_bar") => "trader",
            ("arms", _) => "gunsmith",
            ("modules", _) => "fitter",
            _ => "cook",
        };
        assert_eq!(p.set, set, "{}: {}", s.id, p.role);
    }
    let id = take(&mut w, &s, "ca_case", 0);
    let eye = to_till(&mut w, &s);
    let chest = w
        .places
        .get("city")
        .unwrap()
        .frame
        .to_system([11.9, 21.2, -24.6]);
    w.folk_hit("folk:city/seller_city_arms", 500, chest, "player");
    assert!(w.shops_alone(&s));
    let r = act(&mut w, eye, json!({"kind": "shop_pay", "shop": s.id}));
    assert!(
        r["reason"].as_str().unwrap().contains("касса заперта"),
        "{r}"
    );
    // What is carried out now is a theft like any other.
    stand(&mut w, "city", [9.2, 21.66, -31.0]);
    run(&mut w, 0.2);
    assert!(w.thing(&id).unwrap().stolen);
    // Somebody else takes the place: the till is open again.
    w.folk_manned("city");
    assert!(!w.shops_alone(&s) && w.shops_served(&s).is_ok());
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_big_thing_is_paid_for_and_sent_into_ones_own_store() {
    let (mut w, s) = shop("city_arms");
    let f = (s.fixtures.iter())
        .find(|f| f.goods.iter().flatten().any(|g| g.kind == "guncrate"))
        .unwrap();
    let i = (f.goods.iter())
        .position(|g| g.as_ref().is_some_and(|g| g.kind == "guncrate"))
        .unwrap();
    let id = take(&mut w, &s, &f.id, i);
    let had = w.econ.accounts["player"];
    let eye = to_till(&mut w, &s);
    let r = act(
        &mut w,
        eye,
        json!({"kind": "shop_pay", "shop": s.id, "send": true}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let place = "city".to_string();
    assert_eq!(w.thing(&id).unwrap().loc, TLoc::Store { place });
    assert!(w.thing_in_hand().is_none(), "the hands are free");
    assert_eq!(
        had - w.econ.accounts["player"],
        r["price"].as_i64().unwrap()
    );
    assert!(w.region.shops.unpaid.is_empty());
}

#[test]
fn every_start_of_the_debugger_names_a_shop() {
    let mut w = World::new(1);
    for stage in STAGES {
        let warps = w.warps;
        let r = w.act(&json!({"kind": "debug_setup", "scenario": "shops", "stage": stage}));
        assert_eq!(r["ok"], true, "{stage}: {r}");
        assert_eq!(w.warps, warps + 1, "{stage}: one start is one warp");
        let d = data(&w);
        let shop = d.shop(r["shop"].as_str().unwrap()).expect("a shop");
        // To a shop of the station one comes with the ship in its port.
        let port = match &w.ship.landed {
            LandedOn::Pad { place, .. } => place.as_str(),
            _ => "",
        };
        assert!(shop.place != "station" || port == "station", "{stage}");
        assert!(w.econ.accounts["player"] >= 1_600);
    }
    assert_eq!(w.econ.money_sum(), 0);
}
