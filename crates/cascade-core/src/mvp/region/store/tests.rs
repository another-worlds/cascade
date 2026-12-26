//! Tests of the stores: nothing is lost or doubled, the limits hold, the belt
//! and the post keep their times, a death leaves everything where it lies.
use super::*;

/// The eyes of somebody who stands before a hatch, in the system frame.
fn before(w: &World, hatch: &str) -> V3 {
    let h = &w.region.store.hatches[w.region.store.hatch(hatch).expect(hatch)];
    let f = &w.places.get(&h.place).unwrap().frame;
    let foot = add(h.pos, scale(h.out(), data().size[2] + 0.75));
    f.to_system([foot[0], foot[1] + 1.65, foot[2]])
}
fn act(w: &mut World, hatch: &str, mut a: Value) -> Value {
    let eye = before(w, hatch);
    w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    a["hatch"] = json!(hatch);
    a["actor_pos"] = json!(eye);
    w.act(&a)
}
fn ok(r: Value) -> Value {
    assert_eq!(r["ok"], true, "{r}");
    r
}
fn no(r: Value, part: &str) {
    assert_eq!(r["ok"], false, "{r}");
    let why = r["reason"].as_str().unwrap();
    assert!(why.contains(part), "«{why}» does not say «{part}»");
}
/// The world runs with the body where it stands.
fn run(w: &mut World, s: f64) {
    for _ in 0..(s / 0.05).ceil() as usize {
        w.step(&[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0], 0.05);
    }
}
fn purse(w: &mut World, credits: i64) {
    w.econ.accounts.insert("player".into(), credits);
    w.econ.accounts.insert("world".into(), -credits);
    let rest: i64 = w.econ.money_sum();
    *w.econ.accounts.get_mut("world").unwrap() -= rest;
}
/// A person with nothing on him, before a hatch.
fn bare(hatch: &str) -> World {
    let mut w = World::new(1);
    w.region.person.things.retain(|t| !t.carried());
    let eye = before(&w, hatch);
    w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    w
}
/// It is there, once.
fn one(w: &World, id: &str) {
    let n = (w.region.person.things.iter())
        .filter(|t| t.id == id)
        .count();
    assert_eq!(n, 1, "{id}: nothing lost, nothing doubled");
}
fn at(w: &World, id: &str) -> TLoc {
    w.thing(id).expect("the thing is somewhere").loc
}
fn in_store(place: &str) -> TLoc {
    TLoc::Store {
        place: place.into(),
    }
}
/// Ask for a thing and take it into the hand.
fn fetch(w: &mut World, hatch: &str, id: &str) {
    let s = ok(act(w, hatch, json!({"kind": "store_call", "thing": id})))["s"]
        .as_f64()
        .unwrap();
    run(w, s + 0.2);
    ok(act(w, hatch, json!({"kind": "store_take"})));
}

#[test]
fn every_large_place_has_its_store_and_every_hatch_stands_free() {
    let w = World::new(1);
    let st = &w.region.store;
    let mut of: BTreeMap<&str, usize> = BTreeMap::new();
    for h in &st.hatches {
        *of.entry(&h.store).or_default() += 1;
    }
    for s in STAGES {
        assert!(of.contains_key(s), "no hatch at {s}");
    }
    assert!(of["city"] >= 2, "the port and the inhabited part");
    assert_eq!(data().stores.len(), STAGES.len());
    for h in &st.hatches {
        let p = w.places.get(&h.place).unwrap();
        let (lo, hi) = h.body();
        assert!(h.yaw % 90.0 == 0.0 && h.way > 5.0, "{}", h.id);
        assert!(hi[0] > lo[0] && hi[1] > lo[1] && hi[2] > lo[2]);
        // Its own body is there, and nobody else's in it or before it.
        let own = format!("{}_box", h.id);
        assert!(p.solids.iter().any(|s| s.id == own), "{own}");
        let o = h.out();
        let front = add(h.pos, scale(o, data().size[2] + 0.55));
        let free = (
            [front[0] - 0.4, front[1] + 0.4, front[2] - 0.4],
            [front[0] + 0.4, front[1] + 1.8, front[2] + 0.4],
        );
        for s in p.solids.iter().filter(|s| s.id != own) {
            let hits = |(a, b): &(V3, V3), e: f64| {
                (0..3).all(|i| s.min[i] < b[i] - e && s.max[i] > a[i] + e)
            };
            assert!(!hits(&(lo, hi), 0.03), "{} stands in {}", h.id, s.id);
            assert!(!hits(&free, 0.0), "{} is before {}", s.id, h.id);
        }
        // The eyes that stand there reach it.
        assert!(dist(before(&w, &h.id), h.sys) < REACH, "{}", h.id);
    }
}

#[test]
fn in_at_one_hatch_and_out_at_another_of_the_same_place() {
    let mut w = bare("city_home");
    let id = w.thing_make("rifle", Value::Null, TLoc::Hand);
    ok(act(&mut w, "city_home", json!({"kind": "store_put"})));
    assert_eq!(at(&w, &id), in_store("city"));
    no(
        act(&mut w, "city_home", json!({"kind": "store_put"})),
        "в руке ничего нет",
    );
    run(&mut w, 2.0);
    // It is not at the station's hatch, but at every other of the city.
    let call = json!({"kind": "store_call", "thing": id});
    no(act(&mut w, "station_hall", call.clone()), "«Город»");
    let other = (w.region.store.hatches.iter())
        .find(|h| h.store == "city" && h.id != "city_home")
        .map(|h| h.id.clone())
        .unwrap();
    let s = ok(act(&mut w, &other, call.clone()))["s"].as_f64().unwrap();
    assert!((3.0..20.0).contains(&s), "{s} s");
    no(act(&mut w, &other, call.clone()), "уже едет");
    no(act(&mut w, &other, json!({"kind": "store_take"})), "пусто");
    run(&mut w, s - 0.4);
    assert!(
        w.region.store.gates[w.region.store.hatch(&other).unwrap()]
            .lies
            .is_none()
    );
    run(&mut w, 0.6);
    no(act(&mut w, &other, call), "уже в люке");
    assert_eq!(at(&w, &id), in_store("city"), "until a hand takes it");
    ok(act(&mut w, &other, json!({"kind": "store_take"})));
    assert_eq!(at(&w, &id), TLoc::Hand);
    one(&w, &id);
}

#[test]
fn the_hatch_has_a_size_and_the_store_its_litres() {
    let mut w = bare("hub_store");
    // The longest things of the game fit, a longer one does not.
    for kind in ["rifle", "guncase", "guncrate", "handbox", "module"] {
        let id = w.thing_make(kind, Value::Null, TLoc::Hand);
        if matches!(kind, "guncase" | "guncrate" | "handbox" | "module") {
            w.thing_move(&id, TLoc::Hands);
        }
        ok(act(&mut w, "hub_store", json!({"kind": "store_put"})));
        run(&mut w, 1.5);
    }
    assert!(too_long(151, data().cm).is_some());
    // A thousand litres are enough for a life, and are not more than that.
    let used = w.store_used("hub");
    assert!((250.0..400.0).contains(&used), "{used} l");
    while w.store_used("hub") + 60.0 <= data().litres {
        w.thing_make("handbox", Value::Null, in_store("hub"));
    }
    let id = w.thing_make("handbox", Value::Null, TLoc::Hands);
    no(
        act(&mut w, "hub_store", json!({"kind": "store_put"})),
        "полное: нужно 60 л, свободно",
    );
    assert_eq!(at(&w, &id), TLoc::Hands, "a refused act changes nothing");
}

#[test]
fn clothes_go_in_like_anything_and_a_body_never_does() {
    let mut w = bare("hub_store");
    for kind in ["overalls", "jacket", "vest", "helmet", "gloves"] {
        let id = w.thing_make(kind, Value::Null, TLoc::Hand);
        ok(act(&mut w, "hub_store", json!({"kind": "store_put"})));
        run(&mut w, 1.5);
        assert_eq!(at(&w, &id), in_store("hub"), "{kind}");
    }
    let id = w.thing_make("body", Value::Null, TLoc::Hands);
    no(
        act(&mut w, "hub_store", json!({"kind": "store_put"})),
        "людей сюда не кладут",
    );
    assert_eq!(at(&w, &id), TLoc::Hands);
}

#[test]
fn a_bag_goes_with_all_that_is_in_it_and_the_vault_can_unpack_it() {
    let mut w = bare("works_store");
    let bag = w.thing_make("backpack", Value::Null, TLoc::Back);
    let drink = w.thing_make("canteen", json!({"ml": 700}), TLoc::Pack);
    let part = w.thing_make("part", Value::Null, TLoc::Pack);
    ok(act(
        &mut w,
        "works_store",
        json!({"kind": "store_put", "thing": bag}),
    ));
    assert_eq!(at(&w, &bag), in_store("works"));
    assert_eq!(at(&w, &drink), TLoc::Box { id: bag.clone() });
    // The bag swells with what is in it: 8 + 1.8 + 1.5 litres.
    assert!((w.store_used("works") - 11.3).abs() < 1e-9);
    let v = w.store_json();
    assert_eq!(v["n"]["works"][0], 1, "one place on the shelf");
    assert_eq!(v["inside"][&bag].as_array().unwrap().len(), 2);
    // Back on the back, everything is in it again.
    run(&mut w, 1.5);
    let s = ok(act(
        &mut w,
        "works_store",
        json!({"kind": "store_call", "thing": bag}),
    ))["s"]
        .as_f64()
        .unwrap();
    run(&mut w, s + 0.2);
    ok(act(&mut w, "works_store", json!({"kind": "store_take"})));
    assert_eq!((at(&w, &bag), at(&w, &part)), (TLoc::Back, TLoc::Pack));
    // In again, and its things onto the shelves.
    ok(act(
        &mut w,
        "works_store",
        json!({"kind": "store_put", "thing": bag}),
    ));
    ok(act(
        &mut w,
        "works_store",
        json!({"kind": "store_unpack", "thing": bag}),
    ));
    assert_eq!(at(&w, &drink), in_store("works"));
    assert_eq!(w.store_json()["n"]["works"][0], 3);
    assert_eq!(w.thing(&drink).unwrap().ml, 700);
}

#[test]
fn orders_come_one_after_another_and_what_nobody_takes_goes_back() {
    let mut w = bare("camp_store");
    let list: Vec<String> = (0..3)
        .map(|_| w.thing_make("ration", Value::Null, in_store("camp")))
        .collect();
    let mut s = Vec::new();
    for id in &list {
        let r = act(
            &mut w,
            "camp_store",
            json!({"kind": "store_call", "thing": id}),
        );
        s.push(ok(r)["s"].as_f64().unwrap());
    }
    assert!(s[0] < s[1] && s[1] < s[2], "{s:?}");
    // The last one is not wanted any more.
    ok(act(
        &mut w,
        "camp_store",
        json!({"kind": "store_cancel", "thing": list[2]}),
    ));
    run(&mut w, s[1] + 1.0);
    let k = w.region.store.hatch("camp_store").unwrap();
    assert_eq!(w.region.store.gates[k].lies.as_ref(), Some(&list[0]));
    // Nothing goes in while something lies there.
    w.thing_make("handbox", Value::Null, TLoc::Hands);
    no(
        act(&mut w, "camp_store", json!({"kind": "store_put"})),
        "в люке лежит",
    );
    // A box in both hands: it goes to where it is worn; there is no pack, so no.
    no(
        act(&mut w, "camp_store", json!({"kind": "store_take"})),
        "руки заняты",
    );
    w.thing_make("backpack", Value::Null, TLoc::Back);
    ok(act(&mut w, "camp_store", json!({"kind": "store_take"})));
    assert_eq!(at(&w, &list[0]), TLoc::Pack);
    run(&mut w, 1.5);
    assert_eq!(w.region.store.gates[k].lies.as_ref(), Some(&list[1]));
    // Nobody is near for a while: it is back in the vault.
    let far = add(before(&w, "camp_store"), [0.0, 60.0, 0.0]);
    w.set_person(&[far[0], far[1], far[2], 0.0, 0.0, 0.0, 0.0]);
    run(&mut w, data().belt.alone_s + 3.0);
    assert!(w.region.store.gates[k].lies.is_none());
    assert_eq!(at(&w, &list[1]), in_store("camp"));
}

#[test]
fn a_thing_that_is_called_at_two_hatches_comes_to_the_last_one() {
    let mut w = bare("city_home");
    let id = w.thing_make("tester", Value::Null, in_store("city"));
    let other = (w.region.store.hatches.iter())
        .find(|h| h.store == "city" && h.id != "city_home")
        .map(|h| h.id.clone())
        .unwrap();
    let call = json!({"kind": "store_call", "thing": id});
    ok(act(&mut w, "city_home", call.clone()));
    run(&mut w, 12.0);
    let (a, b) = (
        w.region.store.hatch("city_home").unwrap(),
        w.region.store.hatch(&other).unwrap(),
    );
    assert_eq!(w.region.store.gates[a].lies.as_ref(), Some(&id));
    ok(act(&mut w, &other, call));
    assert!(w.region.store.gates[a].lies.is_none());
    run(&mut w, 25.0);
    assert!(w.region.store.gates[a].lies.is_none());
    assert_eq!(w.region.store.gates[b].lies.as_ref(), Some(&id));
}

#[test]
fn the_post_takes_a_thing_over_the_road_for_credits_and_time() {
    let mut w = bare("hub_store");
    purse(&mut w, 500);
    let id = w.thing_make("module", json!({"quality": 700}), in_store("hub"));
    let r = ok(act(
        &mut w,
        "hub_store",
        json!({"kind": "store_quote", "thing": id}),
    ));
    let to = r["to"].as_array().unwrap();
    assert_eq!(to.len(), STAGES.len() - 1, "{r}");
    let works = to.iter().find(|x| x["store"] == "works").unwrap();
    let (credits, s) = (
        works["credits"].as_i64().unwrap(),
        works["s"].as_f64().unwrap(),
    );
    assert!((8..40).contains(&credits), "{credits} cr");
    assert!((90.0..900.0).contains(&s), "{s} s");
    // Farther is dearer, a flight is dearer than a road.
    let far = to.iter().find(|x| x["store"] == "belt_station").unwrap();
    assert!(far["credits"].as_i64().unwrap() > credits + 20, "{far}");
    let send = json!({"kind": "store_send", "thing": id, "to": "works"});
    ok(act(&mut w, "hub_store", send));
    assert_eq!(w.econ.accounts["player"], 500 - credits);
    assert_eq!(w.econ.money_sum(), 0);
    assert_eq!(at(&w, &id), in_store(WAY));
    // Nobody has it on the way.
    let call = json!({"kind": "store_call", "thing": id});
    no(act(&mut w, "hub_store", call.clone()), "в пути");
    no(act(&mut w, "works_store", call.clone()), "в пути");
    let v = w.store_json();
    assert_eq!(v["way"][0]["to"], "works");
    let left = v["way"][0]["s"].as_f64().unwrap();
    assert!(left <= s + 1.0, "{left} of {s}");
    // A second thing of the same way pays only for its litres.
    let two = w.thing_make("medpen", Value::Null, in_store("hub"));
    let r = act(
        &mut w,
        "hub_store",
        json!({"kind": "store_send", "thing": two, "to": "works"}),
    );
    assert_eq!(ok(r)["credits"], 1);
    assert_eq!(w.store_json()["way"].as_array().unwrap().len(), 1);
    // It is there when it was said, at the latest.
    run(&mut w, s + 2.0);
    assert_eq!(
        at(&w, &id),
        in_store("works"),
        "{:?}",
        w.region.store.parcels
    );
    assert_eq!(at(&w, &two), in_store("works"));
    assert_eq!(w.thing(&id).unwrap().quality, Some(700));
    fetch(&mut w, "works_store", &id);
    assert!(w.thing(&id).unwrap().carried());
}

#[test]
fn a_thing_of_another_store_is_sent_for_and_flies_and_drives_here() {
    let mut w = bare("garrison_store");
    purse(&mut w, 300);
    let id = w.thing_make("shotgun", Value::Null, in_store("city"));
    let ask = json!({"kind": "store_quote", "thing": id});
    let r = ok(act(&mut w, "garrison_store", ask));
    assert_eq!(r["to"].as_array().unwrap().len(), 1, "only here: {r}");
    let s = r["to"][0]["s"].as_f64().unwrap();
    ok(act(
        &mut w,
        "garrison_store",
        json!({"kind": "store_send", "thing": id}),
    ));
    let legs = &w.region.store.parcels[0].legs;
    assert_eq!(legs.len(), 2, "a boat to the port, then the road: {legs:?}");
    assert!(!legs[0].road && legs[1].road);
    run(&mut w, s + 2.0);
    assert_eq!(at(&w, &id), in_store("garrison"));
    assert_eq!(w.econ.money_sum(), 0);
    // No money, no post, and nothing has changed.
    let id = w.thing_make("tester", Value::Null, in_store("city"));
    let have = w.econ.accounts["player"];
    w.pay("player", "world", have, "к проверке").unwrap();
    let send = json!({"kind": "store_send", "thing": id});
    assert_eq!(act(&mut w, "garrison_store", send)["ok"], false);
    assert_eq!(at(&w, &id), in_store("city"));
}

#[test]
fn a_truck_that_leaves_takes_the_parcel_and_its_wreck_only_makes_it_late() {
    let mut w = bare("hub_store");
    purse(&mut w, 500);
    // Every node waits for a truck once: long enough for one that goes there.
    let mut met = None;
    for _ in 0..40 {
        for to in ["works", "farm", "garrison", "camp", "settlement"] {
            if w.region.store.parcels.iter().any(|p| p.to == to) {
                continue;
            }
            let id = w.thing_make("medpen", Value::Null, in_store("hub"));
            purse(&mut w, 500);
            let send = json!({"kind": "store_send", "thing": id, "to": to});
            ok(act(&mut w, "hub_store", send));
        }
        run(&mut w, 15.0);
        met = (w.region.store.parcels.iter()).find_map(|p| match &p.ride {
            Ride::Truck { id, .. } => Some((p.id.clone(), id.clone())),
            _ => None,
        });
        if met.is_some() {
            break;
        }
    }
    let (parcel, truck) = met.expect("a truck of the network takes something along");
    let ids: Vec<String> = (w.region.store.parcels.iter())
        .find(|p| p.id == parcel)
        .map(|p| p.things.clone())
        .unwrap();
    let k = (w.region.net.trucks.iter())
        .position(|t| t.id == truck)
        .unwrap();
    w.region.net.trucks[k].phase = Phase::Lost;
    run(&mut w, 1.0);
    let p = (w.region.store.parcels.iter())
        .find(|p| p.id == parcel)
        .expect("the parcel is there");
    assert!(p.late && matches!(p.ride, Ride::Post { .. }), "{p:?}");
    let (to, left) = (p.to.clone(), w.parcel_left(p));
    run(&mut w, left + 1.0);
    for id in &ids {
        assert_eq!(at(&w, id), in_store(&to), "late, not lost");
    }
}

#[test]
fn a_death_and_an_arrest_leave_the_stores_alone() {
    let mut w = bare("settlement_hall");
    let id = w.thing_make("carbine", Value::Null, in_store("settlement"));
    let bag = w.thing_make("backpack", Value::Null, in_store("settlement"));
    let food = w.thing_make("ration", Value::Null, TLoc::Box { id: bag.clone() });
    w.region_wake(None);
    w.thing_drop_all_to("prison", "gate_things");
    assert_eq!(at(&w, &id), in_store("settlement"));
    assert_eq!(at(&w, &bag), in_store("settlement"));
    assert_eq!(at(&w, &food), TLoc::Box { id: bag });
    run(&mut w, 1.0);
    fetch(&mut w, "settlement_hall", &id);
    assert_eq!(at(&w, &id), TLoc::Hand);
}

#[test]
fn one_has_to_stand_at_the_hatch_and_to_have_paid() {
    let mut w = bare("station_hall");
    let id = w.thing_make("tester", Value::Null, TLoc::Hand);
    let eye = add(before(&w, "station_hall"), [0.0, 0.0, 4.0]);
    let r = w.act(&json!({"kind": "store_put", "hatch": "station_hall", "actor_pos": eye}));
    no(r, "далеко до люка");
    // A thing of the armoury that is not paid for does not go down.
    let gun = w.thing_make("pistol", Value::Null, TLoc::Hip);
    let owes = w.region.arms.unpaid.clone();
    w.region.arms.unpaid.insert(gun.clone(), Default::default());
    no(
        act(
            &mut w,
            "station_hall",
            json!({"kind": "store_put", "thing": gun}),
        ),
        "сначала оплатите",
    );
    w.region.arms.unpaid = owes;
    ok(act(&mut w, "station_hall", json!({"kind": "store_put"})));
    assert_eq!(at(&w, &id), in_store("station"));
}

#[test]
fn food_keeps_in_the_cold_of_the_vault() {
    let mut w = bare("farm_store");
    let of = json!({"module": {"from": "crate"}, "quality": 1000});
    let id = w.thing_make("ration", of, in_store("farm"));
    assert!(w.thing_stored(&w.thing(&id).unwrap()));
    run(&mut w, 5.0);
    assert!(!w.region.tare.hand.warm.contains_key(&id), "it is cold");
}

#[test]
fn the_debuggers_start_fills_a_store_and_sends_something_there() {
    let mut w = World::new(1);
    for stage in STAGES {
        let r = w.act(&json!({"kind": "debug_setup", "scenario": "stores", "stage": stage}));
        assert_eq!(r["ok"], true, "{r}");
        let v = w.store_json();
        assert_eq!(v["n"][stage][0], DOZEN.len() + 2, "{stage}");
        assert_eq!(v["way"].as_array().unwrap().len(), 1, "{stage}: {v}");
        assert_eq!(v["way"][0]["to"], *stage);
    }
    assert_eq!(w.econ.money_sum(), 0);
}
