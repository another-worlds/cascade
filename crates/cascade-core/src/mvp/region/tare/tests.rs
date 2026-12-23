use super::super::super::World;
use super::super::super::economy::{ItemKind, Loc, SCU};
use super::super::super::math::{V3, dist, mad};
use super::super::person::TLoc;
use super::*;

fn run(w: &mut World, s: f64) {
    for _ in 0..(s / 0.5).round() as usize {
        w.t += 0.5;
        w.region_tick(0.5);
    }
}

fn eyes(w: &mut World, p: V3) {
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}

/// A crate of the player on the hub's yard, far from the docks; the eyes
/// stand beside it at 1.7 m.
fn stand(w: &mut World, good: &str) -> (String, V3) {
    let f = w.places.get("hub").unwrap().frame.clone();
    let s = w.surface_under(f.to_system([-20.0, 0.6, -5.0]), 0.8);
    let loc = Loc::Place {
        place: "hub".into(),
        pos: mad(s.pos, s.up, SCU * 0.5),
    };
    let id = w.tare_own(good, loc);
    let eye = f.to_system([-20.0, 1.7, -3.4]);
    eyes(w, eye);
    (id, eye)
}

fn act(w: &mut World, eye: V3, mut a: Value) -> Value {
    a["actor_pos"] = json!(eye);
    w.act(&a)
}

fn ok(v: &Value) {
    assert_eq!(v["ok"], true, "{v}");
}

fn sum(w: &World) -> i64 {
    w.econ.accounts.values().sum()
}

fn mass(w: &World, id: &str) -> i64 {
    w.econ.item(id).unwrap().mass_g
}

fn facts(w: &World, kind: &str) -> usize {
    w.facts.iter().filter(|f| f.kind == kind).count()
}

/// Every good names a container that the data knows, and what lies in it is
/// a thing that a hand can hold.
#[test]
fn every_good_has_its_container() {
    let w = World::new(1);
    let d = w.tdata();
    assert_eq!(d.packs.len(), 7);
    for (g, x) in &w.region.data.goods {
        assert!(d.packs.contains_key(&x.pack), "{g}: {}", x.pack);
        if x.pack == "tank" {
            continue;
        }
        let i = d
            .inside
            .get(g)
            .unwrap_or_else(|| panic!("{g}: nothing in it"));
        assert!(w.region.data.things.contains_key(&i.thing), "{g}");
        assert!(i.g > 0 && i.g * 5 < x.unit_kg * 1000, "{g}");
        let f = w.fdata();
        for id in &i.of {
            assert!(f.parts.contains_key(id) || f.modules.contains_key(id));
        }
    }
    for c in ["cold", "fragile", "danger"] {
        assert!(d.care.contains_key(c) && d.cares.values().any(|x| x == c));
    }
}

#[test]
fn a_low_drop_costs_nothing_and_a_high_one_by_the_kind() {
    let mut w = World::new(1);
    let mut cond = Vec::new();
    for good in ["metal", "ore_fe", "modules"] {
        let (id, _) = stand(&mut w, good);
        w.tare_fell(&id, 1.5);
        assert_eq!(
            w.tare(&id).cond,
            100,
            "{good}: 1.5 m on the moon is nothing"
        );
        w.tare_fell(&id, 7.0);
        cond.push(w.tare(&id).cond);
        w.move_item(&id, Loc::Gone);
    }
    println!("after 7 m: {cond:?}");
    assert!(cond[1] > cond[0] && cond[0] > cond[2], "{cond:?}");
    assert!(cond[0] < 95 && cond[2] > 40, "{cond:?}");
}

#[test]
fn a_crash_counts_once_and_never_to_nothing() {
    let mut w = World::new(1);
    let i = w.fleet_index("v_truck2").unwrap();
    let loc = |cell| Loc::Car {
        car: "v_truck2".into(),
        cell,
    };
    let a = w.tare_own("modules", loc(0));
    let b = w.tare_own("ore_fe", loc(1));
    w.tare_jolt(i, 4.8);
    assert_eq!((w.tare(&a).cond, w.tare(&b).cond), (100, 100));
    // One crash is many pushes.
    for v in [6.0, 7.5, 7.0, 3.0] {
        w.t += 0.1;
        w.tare_jolt(i, v);
    }
    let want = 100 - (1.0f64 * 14.0).round() as i64 - (1.5f64 * 14.0).round() as i64;
    assert_eq!(w.tare(&a).cond, want);
    assert!(w.tare(&b).cond >= 94, "{}", w.tare(&b).cond);
    for _ in 0..12 {
        w.t += 2.0;
        w.tare_jolt(i, 14.0);
    }
    assert_eq!(w.tare(&a).cond, 5, "a wreck of a case is still a case");
}

#[test]
fn cold_holds_on_the_battery_then_the_goods_warm_up() {
    let mut w = World::new(1);
    let (id, _) = stand(&mut w, "meds");
    run(&mut w, 300.0);
    let c = w.tare(&id);
    assert_eq!((c.cond, c.temp, c.fed), (100, 40, false), "five minutes");
    run(&mut w, 170.0);
    let c = w.tare(&id);
    assert!(c.temp > 80 && c.cond >= 95, "{c:?}");
    run(&mut w, 240.0);
    let worse = w.tare(&id);
    assert!(worse.cond < 85 && worse.why == "согрелся", "{worse:?}");
    // A truck's bed feeds it: it cools and gets no worse.
    let car = Loc::Car {
        car: "v_truck2".into(),
        cell: 0,
    };
    w.move_item(&id, car);
    run(&mut w, 200.0);
    let c = w.tare(&id);
    assert!(c.fed && c.temp == 40, "{c:?}");
    let was = c.cond;
    run(&mut w, 900.0);
    assert_eq!(w.tare(&id).cond, was, "for ever where it has power");
    assert!(w.tare(&id).power > 350.0, "and its battery is full again");
    // So does the hold of the ship.
    w.move_item(&id, Loc::Cell { cell: 0 });
    run(&mut w, 900.0);
    let c = w.tare(&id);
    assert!(c.fed && c.cond == was && c.temp == 40, "{c:?}");
}

/// Every start of the debugger works in a world that has just begun.
#[test]
fn every_start_of_the_debugger_begins_a_fresh_world() {
    for stage in ["yard", "truck", "warm", "charge", "hand", "seal"] {
        let mut w = World::new(1);
        let r = w.region_setup("cargo", stage).expect("a scenario");
        assert!(r.is_ok(), "{stage}: {r:?}");
        run(&mut w, 2.0);
        assert_eq!(sum(&w), 0);
        // And once more in the same world: what was left goes away with it.
        let n = w.econ.items.iter().filter(|i| i.loc != Loc::Gone).count();
        assert!(w.region_setup("cargo", stage).unwrap().is_ok());
        let m = w.econ.items.iter().filter(|i| i.loc != Loc::Gone).count();
        assert_eq!(n, m, "{stage}");
    }
    // A truck that the last try has wrecked is whole again.
    let mut w = World::new(1);
    assert!(w.region_setup("cargo", "truck").unwrap().is_ok());
    let i = w.fleet_index("v_truck2").unwrap();
    let hull = w.region.fleet.cars[i].hull;
    let at = w.region.fleet.cars[i].pos;
    w.fleet_hit(i, 10_000, at, "проверка");
    assert!(w.region.fleet.cars[i].wreck);
    assert!(w.region_setup("cargo", "truck").unwrap().is_ok());
    let c = &w.region.fleet.cars[i];
    assert!(
        !c.wreck && c.hull == hull && c.parts.is_empty(),
        "{}",
        c.hull
    );
}

#[test]
fn what_a_hand_takes_leaves_the_grams_of_the_crate() {
    let mut w = World::new(1);
    let (id, eye) = stand(&mut w, "food");
    let r = act(&mut w, eye, json!({"kind": "tare_take", "item": id}));
    assert_eq!(r["reason"], "сначала откройте");
    let r = act(&mut w, eye, json!({"kind": "tare_open", "item": id}));
    ok(&r);
    assert_eq!(r["side"], 0, "the side that the hand is at");
    let r = act(&mut w, eye, json!({"kind": "tare_take", "item": id}));
    ok(&r);
    let t = w.thing_in_hand().unwrap();
    assert_eq!((t.kind.as_str(), t.g()), ("ration", 350));
    assert_eq!(mass(&w, &id), 250_000 - 350);
    assert!(facts(&w, "crime") == 0, "it is the player's own");
    // The same thing goes back, a stranger's does not.
    let r = act(&mut w, eye, json!({"kind": "tare_put", "item": id}));
    ok(&r);
    assert_eq!(mass(&w, &id), 250_000);
    let other = w.thing_make("ration", Value::Null, TLoc::Hand);
    let r = act(&mut w, eye, json!({"kind": "tare_put", "item": id}));
    assert_eq!(r["ok"], false, "{other}");
    // From out of reach nothing happens.
    let far = mad(eye, w.places.get("hub").unwrap().frame.z, 4.0);
    let r = act(&mut w, far, json!({"kind": "tare_take", "item": id}));
    assert_eq!(r["ok"], false);
    // The beam shuts the door. It is the multitool's: that one is in the hand.
    let grab = json!({"kind": "beam_grab", "item": id});
    let r = act(&mut w, eye, grab.clone());
    assert_eq!(r["reason"], "мультитул не в руке");
    ok(&act(&mut w, eye, json!({"kind": "thing_draw", "slot": 2})));
    ok(&act(&mut w, eye, grab));
    run(&mut w, 1.0);
    assert!(!w.tare(&id).open);
}

#[test]
fn a_foreign_seal_is_a_crime_and_an_open_case_is_cheaper() {
    let mut w = World::new(1);
    let (id, eye) = stand(&mut w, "modules");
    assert_eq!(w.tare_share(&id, false), 1000);
    w.econ.item_mut(&id).unwrap().owner = "n:hub".into();
    ok(&act(&mut w, eye, json!({"kind": "tare_open", "item": id})));
    assert_eq!(facts(&w, "crime"), 1);
    assert!(w.tare(&id).cut);
    assert_eq!(w.tare_share(&id, false), 600);
    assert_eq!(w.tare_share(&id, true), 1000, "the black market");
    ok(&act(&mut w, eye, json!({"kind": "tare_take", "item": id})));
    let t = w.thing_in_hand().unwrap();
    assert!(t.kind == "module" && t.stolen && t.owner.as_deref() == Some("pereval"));
    let m = t.module.unwrap();
    assert!(
        w.fdata()
            .modules
            .contains_key(m["module"].as_str().unwrap())
    );
    assert_eq!(facts(&w, "crime"), 1, "one deed");
}

#[test]
fn a_tank_fills_a_canister_and_the_canister_a_dry_tap() {
    let mut w = World::new(1);
    let (id, eye) = stand(&mut w, "water");
    let c = w.thing_make("canister", json!({"ml": 0}), TLoc::Hands);
    let mut n = 0;
    loop {
        w.t += 0.4;
        n += 1;
        let r = act(&mut w, eye, json!({"kind": "tare_fill", "item": id}));
        ok(&r);
        if r["full"] == true {
            break;
        }
        assert!(n < 60, "it never fills");
    }
    assert!(n >= 12, "20 litres take a while: {n}");
    assert_eq!(w.thing(&c).unwrap().ml, 20_000);
    assert_eq!(mass(&w, &id), 800_000 - 20_000);
    // The hostel's tap is dry on the first morning.
    let (s, at) = {
        let x = w.spots_of("tap").into_iter().find(|x| x.0 == "hostel");
        let x = x.unwrap();
        (x.1["id"].as_str().unwrap().to_string(), x.2)
    };
    let e = mad(at, w.places.get("hostel").unwrap().frame.y, 0.6);
    eyes(&mut w, e);
    let (money, all) = (w.econ.accounts["player"], sum(&w));
    let had = w.net_milli("settlement", "water");
    let r = act(
        &mut w,
        e,
        json!({"kind": "tare_give", "place": "hostel", "spot": s}),
    );
    ok(&r);
    assert_eq!(r["credits"], 12);
    assert_eq!(w.econ.accounts["player"], money + 12);
    assert_eq!(sum(&w), all);
    assert_eq!(w.net_milli("settlement", "water"), had + 25, "20 kg of 800");
    let g = w.region.net.good("water").unwrap();
    assert_eq!(w.region.net.leak(g), 0);
    assert_eq!(w.thing(&c).unwrap().ml, 0);
}

#[test]
fn charges_that_are_shot_go_off_and_take_the_next_box_with_them() {
    let mut w = World::new(1);
    let (id, eye) = stand(&mut w, "ammo");
    let Loc::Place { pos, .. } = w.econ.item(&id).unwrap().loc.clone() else {
        panic!()
    };
    let x = w.places.get("hub").unwrap().frame.x;
    let near = |w: &mut World, good: &str, d: f64| {
        let pos = mad(pos, x, d);
        w.tare_own(
            good,
            Loc::Place {
                place: "hub".into(),
                pos,
            },
        )
    };
    let next = near(&mut w, "ammo", 1.6);
    let metal = near(&mut w, "metal", -1.6);
    let grams = |w: &World| {
        let left: i64 = (w.econ.items.iter())
            .filter(|i| i.good.as_deref() == Some("ammo") && i.loc != Loc::Gone)
            .map(|i| i.mass_g)
            .sum();
        left + w.region.tare.blown_g.get("ammo").copied().unwrap_or(0) + w.impact.spilled_g
    };
    let all = grams(&w);
    w.crate_hit(&id, 30, pos, "player");
    assert!(w.region.tare.fuses.is_empty(), "one bolt is not enough");
    w.crate_hit(&id, 30, pos, "player");
    assert_eq!(w.region.tare.fuses.len(), 1, "now they cook");
    let health = w.fight.fighter.health + w.fight.fighter.armour;
    assert!(dist(eye, pos) < 2.5);
    run(&mut w, 6.0);
    assert_eq!(facts(&w, "tare_blast"), 2);
    for b in [&id, &next] {
        assert_eq!(w.econ.item(b).unwrap().loc, Loc::Gone);
    }
    assert!(w.tare(&metal).cond < 80 || w.econ.item(&metal).unwrap().loc == Loc::Gone);
    let f = &w.fight.fighter;
    assert!(f.deaths > 0 || f.health + f.armour < health, "it hurts");
    let after = grams(&w) - (1_000_000 - mass(&w, &metal));
    assert_eq!(after, all, "every gram is somewhere");
}

#[test]
fn a_box_of_charges_on_a_truck_of_the_network_goes_off() {
    let mut w = World::new(1);
    let i = w.fleet_index("v_truck2").unwrap();
    w.region.fleet.cars[i].load = vec![None, Some("ammo".into()), None, None, None, None];
    let q = w.fleet_def(i).unwrap().cells[1];
    let at = w.region.fleet.cars[i].to_system([q[0] + 0.7, q[1], q[2]]);
    let hull = w.region.fleet.cars[i].hull;
    w.region_hit("car:v_truck2", 60, at, "Ржавые");
    assert_eq!(facts(&w, "tare_blast"), 0);
    w.region_hit("car:v_truck2", 60, at, "Ржавые");
    assert_eq!(facts(&w, "tare_blast"), 1);
    assert_eq!(w.region.fleet.cars[i].load[1], None);
    assert!(w.region.fleet.cars[i].hull < hull - 40);
}

#[test]
fn freight_that_asks_for_care_is_on_the_boards_and_pays_by_the_condition() {
    let mut w = World::new(1);
    let cares = |w: &World| -> std::collections::BTreeSet<String> {
        let n = &w.region.net;
        (n.trade.jobs.iter())
            .filter_map(|j| w.tare_care(&n.goods[j.good]))
            .collect()
    };
    // The day begins: the boards fill.
    assert!(w.region_setup("trade", "market").is_some_and(|r| r.is_ok()));
    println!("{:?}", cares(&w));
    assert_eq!(cares(&w).len(), 3, "cold, fragile and dangerous");
    // Whole: all the pay; at 70 %: forty per cent less; without its seal 60 %.
    let (id, _) = stand(&mut w, "modules");
    assert_eq!(w.tare_freight(&id), 1000);
    w.tare_mut(&id).cond = 92;
    assert_eq!(w.tare_freight(&id), 1000, "90 % and better is whole");
    w.tare_mut(&id).cond = 70;
    assert_eq!(w.tare_freight(&id), 600);
    w.tare_mut(&id).cut = true;
    assert_eq!(w.tare_freight(&id), 360);
}

#[test]
fn a_rack_charges_the_vehicle_beside_it() {
    let mut w = World::new(1);
    let (id, eye) = stand(&mut w, "cells");
    let r = act(&mut w, eye, json!({"kind": "tare_charge", "item": id}));
    assert_eq!(r["ok"], false, "no vehicle is near");
    let i = w.fleet_index("v_truck2").unwrap();
    let f = w.places.get("hub").unwrap().frame.clone();
    let xz = w.region.geo.xz(f.to_system([-20.0, 0.0, -1.2]));
    w.fleet_place(i, xz[0], xz[1], 0.0);
    w.region.fleet.cars[i].energy = 40.0;
    w.region.fleet.cars[i].hidden = false;
    for _ in 0..200 {
        w.t += 0.25;
        let r = act(&mut w, eye, json!({"kind": "tare_charge", "item": id}));
        if r["ok"] == false {
            break;
        }
    }
    assert!(w.region.fleet.cars[i].energy > 99.0);
    let juice = w.tare(&id).juice;
    assert!(
        (juice - 85.0).abs() < 0.6,
        "60 % of a truck are 15 % of a rack: {juice}"
    );
    assert!(w.tare_share(&id, false) < 1000);
    // A battery for the carbine out of the open rack: one of a hundred.
    w.thing_make("carbine", Value::Null, TLoc::Sling);
    w.fight.fighter.battery = 3;
    let full = w.forge_gun("carbine").battery;
    let gun = json!({"kind": "tare_charge", "item": id, "gun": true});
    assert_eq!(act(&mut w, eye, gun.clone())["ok"], false, "it is shut");
    ok(&act(&mut w, eye, json!({"kind": "tare_open", "item": id})));
    ok(&act(&mut w, eye, gun.clone()));
    assert_eq!(w.fight.fighter.battery, full);
    assert!((w.tare(&id).juice - juice + 1.0).abs() < 0.01);
    assert_eq!(act(&mut w, eye, gun)["ok"], false, "it is full");
}

#[test]
fn a_cold_bag_keeps_fresh_and_a_hard_case_keeps_whole() {
    let mut w = World::new(1);
    let (_, eye) = stand(&mut w, "food");
    let m = json!({"from": "crate"});
    let out = w.thing_make("medpen", json!({"quality": 1000, "module": m}), TLoc::Pack);
    let bag = w.thing_make("coolbag", Value::Null, TLoc::World { pos: eye, yaw: 0.0 });
    let kept = w.thing_make(
        "medpen",
        json!({"quality": 1000, "module": m}),
        TLoc::Box { id: bag },
    );
    run(&mut w, 900.0);
    let q = |w: &World, id: &str| w.thing(id).unwrap().quality.unwrap();
    assert!(q(&w, &out) < 500, "{}", q(&w, &out));
    assert_eq!(q(&w, &kept), 1000);
    // Two modules in a truck's bed: one lies loose.
    let car = TLoc::Car {
        car: "v_truck2".into(),
    };
    let loose = w.thing_make("module", json!({"quality": 800}), car.clone());
    let case = w.thing_make("hardcase", Value::Null, car);
    let safe = w.thing_make("module", json!({"quality": 800}), TLoc::Box { id: case });
    let i = w.fleet_index("v_truck2").unwrap();
    w.tare_jolt(i, 8.0);
    assert_eq!(q(&w, &loose), 800 - 270);
    assert_eq!(q(&w, &safe), 800);
    // The same out of the hands: the bounce off the ground counts too.
    let f = w.places.get("hub").unwrap().frame.clone();
    let vel = f.dir_to_system([0.0, 0.6, 4.0]);
    let bare = w.thing_make("module", json!({"quality": 800}), TLoc::Hands);
    ok(&act(
        &mut w,
        eye,
        json!({"kind": "thing_throw", "vel": vel}),
    ));
    assert!(q(&w, &bare) < 750, "{}", q(&w, &bare));
    let case = w.thing_make("hardcase", Value::Null, TLoc::Hands);
    let kept = w.thing_make("module", json!({"quality": 800}), TLoc::Box { id: case });
    ok(&act(
        &mut w,
        eye,
        json!({"kind": "thing_throw", "vel": vel}),
    ));
    assert_eq!(q(&w, &kept), 800);
}

/// What was spoiled helps less, and what is out of a crate says how good it is.
#[test]
fn spoiled_medicine_helps_less() {
    let mut w = World::new(1);
    let (id, eye) = stand(&mut w, "meds");
    let heals = |w: &mut World, q: i64| {
        w.fight.fighter.health = 10;
        w.thing_make("medpen", json!({"quality": q}), TLoc::Hand);
        ok(&act(w, eye, json!({"kind": "thing_use"})));
        w.fight.fighter.health
    };
    assert_eq!(heals(&mut w, 1000), 70);
    assert_eq!(heals(&mut w, 500), 40);
    w.tare_mut(&id).cond = 60;
    ok(&act(&mut w, eye, json!({"kind": "tare_open", "item": id})));
    let next = w.tare_json()["list"][&id]["next"].clone();
    ok(&act(&mut w, eye, json!({"kind": "tare_take", "item": id})));
    let t = w.thing_in_hand().unwrap();
    assert_eq!((t.kind.as_str(), t.quality), ("medpen", Some(600)));
    assert_eq!(
        next["name"],
        json!(t.name),
        "the shelf shows what comes out"
    );
}

/// The wholesale of the hub stands in the sight of its loader man: a seal cut
/// there is reported as a theft from its owner.
#[test]
fn a_foreign_seal_is_seen() {
    let mut w = World::new(1);
    run(&mut w, 1.0);
    let yard: Vec<(String, V3)> = w
        .econ
        .items
        .iter()
        .filter(|i| i.owner == "n:hub" && i.good.as_deref() == Some("modules"))
        .filter_map(|i| match &i.loc {
            Loc::Place { pos, .. } => Some((i.id.clone(), *pos)),
            _ => None,
        })
        .collect();
    assert_eq!(yard.len(), 1, "one sealed case stands in the yard");
    let (id, at) = yard[0].clone();
    let f = w.places.get("hub").unwrap().frame.clone();
    let p = f.to_local(at);
    let eye = f.to_system([p[0] - 1.5, 1.7, p[2]]);
    eyes(&mut w, eye);
    let n = facts(&w, "crime_reported");
    ok(&act(&mut w, eye, json!({"kind": "tare_open", "item": id})));
    run(&mut w, 20.0);
    assert_eq!(facts(&w, "crime_reported"), n + 1);
    assert_eq!(w.tare_share(&id, false), 600, "a cut seal is a discount");
    assert_eq!(
        w.tare_share(&id, true),
        1000,
        "nobody asks on the black market"
    );
}

#[test]
fn a_half_empty_crate_goes_into_the_store_by_the_gram() {
    let mut w = World::new(1);
    let (id, _) = stand(&mut w, "food");
    let g = w.region.net.good("food").unwrap();
    // 100 rations of 350 g are gone: 215 kg are 860 thousandths of 250 kg.
    w.econ.item_mut(&id).unwrap().mass_g -= 100 * 350;
    assert_eq!(w.tare_share(&id, false), 860);
    w.econ.item_mut(&id).unwrap().mass_g -= 120;
    assert_eq!(w.tare_into_store(&id), 859);
    assert_eq!(w.region.tare.swept_g["food"], 130, "the rest is swept up");
    assert_eq!(w.region.net.leak(g), 0);
    let it = w.econ.item(&id).unwrap();
    assert_eq!(it.kind, ItemKind::Goods);
}
