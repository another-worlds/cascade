//! The bench, the range, the stand and the repairs, as a player does them.
use super::super::super::World;
use super::super::super::math::sub;
use super::*;

/// The player's eyes before a point of the works.
fn stand(w: &mut World, l: V3) -> V3 {
    let p = w.places.get("works").unwrap().frame.to_system(l);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    p
}

fn act(w: &mut World, eye: V3, mut a: Value) -> Value {
    a["actor_pos"] = json!(eye);
    w.act(&a)
}

fn run(w: &mut World, s: f64) {
    let n = (s / 0.5).ceil() as usize;
    for _ in 0..n {
        w.t += 0.5;
        w.forge_tick(0.5);
        w.story_tick(0.5);
    }
}

const BENCH: V3 = [67.5, 1.65, -45.0];

fn money(w: &World) -> i64 {
    w.econ.accounts.values().sum()
}

/// Grams of the goods the bench uses: in the works' stock, owed, in things.
fn matter(w: &World) -> i64 {
    let r = &w.region;
    let mut g = 0;
    for good in ["metal", "alloy", "crystal", "parts", "cells"] {
        let per = r.data.goods.get(good).map_or(1, |x| x.unit_kg);
        g += w.net_milli("works", good) * per;
        g += r.forge.owe.get(good).copied().unwrap_or(0);
    }
    let made = |k: &str| {
        matches!(
            k,
            "ingot" | "part" | "module" | "pistol" | "carbine" | "chunk"
        )
    };
    g += r
        .person
        .things
        .iter()
        .filter(|t| made(&t.kind))
        .map(Thing::g)
        .sum::<i64>();
    if let Some(o) = &r.forge.order {
        if o.phase == "load" {
            g += o.need.iter().map(|n| n.have).sum::<i64>();
        }
        if o.thing.is_none() {
            for p in &o.parts {
                let d = &r.forge.data.parts[&p.id];
                g += match o.phase.as_str() {
                    "load" => d.ready.as_ref().map_or(0, |x| x.g),
                    _ => d.g,
                };
            }
        }
    }
    g
}

fn assemble(w: &mut World, eye: V3, k: f64) {
    let slots: Vec<(String, usize)> = w
        .region
        .forge
        .order
        .as_ref()
        .unwrap()
        .parts
        .iter()
        .filter(|p| p.state != "fixed")
        .map(|p| (p.slot.clone(), p.fix))
        .collect();
    for (s, n) in slots {
        let r = act(
            w,
            eye,
            json!({"kind": "forge_place", "slot": s, "off": [0.0, 0.0, 0.0], "turn": 0.0}),
        );
        assert_eq!(r["ok"], true, "{r}");
        for _ in 0..n {
            let r = act(w, eye, json!({"kind": "forge_fasten", "slot": s, "k": k}));
            assert_eq!(r["ok"], true, "{r}");
        }
    }
}

#[test]
fn a_barrel_of_own_ore_goes_from_two_ingots_to_the_range() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    let _ = w.story_begin("forge");
    let i = w.region.story.index("forge").unwrap();
    w.region.story.runs[i].step = 5;
    let (m0, g0) = (money(&w), matter(&w));
    w.forge_give(2);
    let given = 12_000;
    // Bought parts cost what the works' stock asks for their goods now.
    let live = |w: &World, good: &str, price: i64| {
        let base = w.region.data.goods[good].base;
        (price * w.net_price("works", good) + base / 2) / base
    };
    let dear = live(&w, "parts", 24) + live(&w, "cells", 20) + live(&w, "parts", 16);

    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_choose", "recipe": "carbine"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(r["phase"], "load");
    assert_eq!(r["paid"], dear);
    assert_eq!(matter(&w), g0 + given);
    // The machine does not start half empty.
    let r = act(&mut w, eye, json!({"kind": "forge_start"}));
    assert_eq!(r["ok"], false);
    for full in [false, true] {
        let r = act(&mut w, eye, json!({"kind": "forge_load"}));
        assert_eq!(r["full"], full, "{r}");
    }
    let r = act(&mut w, eye, json!({"kind": "forge_start"}));
    assert_eq!(r["s"], 40.0, "{r}");
    assert_eq!(matter(&w), g0 + given, "chips and parts are the ingots");
    // The barrel is still in the machine, the body comes first.
    let place = |s: &str| json!({"kind": "forge_place", "slot": s, "off": [0.0, 0.0, 0.0]});
    assert_eq!(act(&mut w, eye, place("body"))["ok"], false);
    run(&mut w, 14.5);
    assert_eq!(act(&mut w, eye, place("barrel"))["ok"], false);
    assert_eq!(
        act(&mut w, eye, place("coil"))["ok"],
        false,
        "needs the body"
    );
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_place", "slot": "body", "off": [0.0, 0.05, 0.0]}),
    );
    assert_eq!(r["ok"], false, "five centimetres is a miss: {r}");
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_place", "slot": "body", "off": [0.0, 0.01, 0.0], "turn": 30.0}),
    );
    assert_eq!(r["ok"], false, "thirty degrees is a miss: {r}");
    run(&mut w, 26.0);
    assemble(&mut w, eye, 0.9);
    let r = act(&mut w, eye, json!({"kind": "forge_check"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(r["hand"], 80, "every seat and every screw were exact");
    assert_eq!(matter(&w), g0 + given);
    assert!(w.region.story.runs[i].keys.contains("own_made"));
    let r = act(&mut w, eye, json!({"kind": "forge_take"}));
    assert_eq!(r["ok"], true, "{r}");
    let t = w.thing_in_hand().unwrap();
    assert_eq!(t.kind, "carbine");
    let m = t.module.as_ref().unwrap();
    assert_eq!(m["own"], true);
    assert_eq!(m["melt"], 640);
    assert_eq!(m["parts"]["barrel"]["q"], 720);
    // The numbers of the hand are the numbers of the shot.
    let gun = w.forge_gun("carbine");
    assert_eq!(w.fight.fighter.battery, gun.battery, "a new one is charged");
    assert!(
        (gun.range - 50.0 * (1.0 + 0.15 * 0.44)).abs() < 1e-9,
        "{gun:?}"
    );
    assert_eq!(money(&w), m0);

    // Three hits at the range, with the weapon that the hand still holds.
    let eye = stand(&mut w, [39.4, 1.65, -58.2]);
    w.set_body(Some(eye));
    let to = w.region.forge.data.targets[2].c;
    let to = w.places.get("works").unwrap().frame.to_system(to);
    let dir = norm(sub(to, eye));
    for n in 1..=3 {
        w.t += 0.6;
        let r = act(&mut w, eye, json!({"kind": "carbine_fire", "dir": dir}));
        assert_eq!(r["ok"], true, "{r}");
        w.forge_tick(0.1);
        assert_eq!(w.region.forge.range.hits, n);
    }
    assert!(w.region.forge.range.group_cm < 12.0);
    assert!(w.region.story.runs[i].keys.contains("own_tested"));
}

#[test]
fn the_pistol_in_the_hand_fires_by_its_own_numbers() {
    let mut w = World::new(1);
    // Whatever the start before it left in the hand.
    w.thing_make("wrench", Value::Null, TLoc::Hand);
    assert!(w.forge_setup("story_forge", "pistol").unwrap().is_ok());
    assert_eq!(w.thing_in_hand().unwrap().kind, "pistol");
    let eye = stand(&mut w, [39.4, 1.65, -58.2]);
    w.set_body(Some(eye));
    let to = w.region.forge.data.targets[2].c;
    let to = w.places.get("works").unwrap().frame.to_system(to);
    let dir = norm(sub(to, eye));
    let gun = w.forge_gun("pistol");
    assert!(!gun.thing.is_empty() && gun.range > 32.0, "{gun:?}");
    assert!(gun.hold > 0.0, "a crystal in the coil");
    let (own, spares) = (w.fight.fighter.battery, w.fight.fighter.spares);
    let fire = json!({"kind": "carbine_fire", "weapon": "pistol", "dir": dir});
    for n in 1..=3 {
        w.t += 0.6;
        let r = act(&mut w, eye, fire.clone());
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["battery"], gun.battery - n * gun.cost);
        w.forge_tick(0.1);
        assert_eq!(w.region.forge.range.hits as i64, n);
    }
    assert_eq!(
        w.fight.fighter.battery, own,
        "the carbine's cell is its own"
    );
    assert_eq!(w.region.forge.range.weapon, gun.thing);
    // The same batteries for both; the full one goes into the pistol.
    let r = act(
        &mut w,
        eye,
        json!({"kind": "carbine_reload", "weapon": "pistol"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    w.t += gun.reload + 0.1;
    w.fight_tick(0.1);
    assert_eq!(w.region.forge.pistol, gun.battery);
    assert_eq!(w.fight.fighter.spares, spares - 1);
    // On the hip it does not fire.
    w.thing_move(&gun.thing, TLoc::Hip);
    let r = act(&mut w, eye, fire);
    assert_eq!(r["ok"], false, "{r}");
}

#[test]
fn a_cancelled_order_gives_everything_back() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    w.forge_give(1);
    let (m0, g0) = (w.econ.accounts["player"], matter(&w));
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_choose", "recipe": "carbine",
               "opts": {"barrel": "barrel_short", "coil": "coil_strong", "muzzle": "silencer"}}),
    );
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "forge_load"}));
    assert_eq!(matter(&w), g0);
    let r = act(&mut w, eye, json!({"kind": "forge_cancel"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.econ.accounts["player"], m0);
    assert_eq!(matter(&w), g0);
    let own = w
        .region
        .person
        .things
        .iter()
        .find(|t| t.kind == "ingot" && t.carried())
        .unwrap();
    assert_eq!(own.quality, Some(640));
    assert!(own_piece(own));
}

#[test]
fn quality_is_a_formula_without_luck() {
    let d = ForgeData::load();
    let spec = |b: &str, q: i64| {
        json!({"body": {"id": "body"}, "coil": {"id": "coil_strong", "q": q},
               "barrel": {"id": b, "q": q}, "cell": {"id": "cell_std", "q": q}, "sight": {"id": "sight_std"}})
    };
    let n = |b: &str, q: i64| numbers(&d, "carbine", &spec(b, q));
    for (q, range, every, cell, dmg) in [
        (0, 34.0, 0.112, 30.6, 45.0),
        (500, 40.0, 0.1, 36.0, 50.0),
        (1000, 46.0, 0.088, 41.4, 55.0),
    ] {
        let x = n("barrel_std", q);
        for (k, v) in [
            ("range", range),
            ("every", every),
            ("battery", cell),
            ("charge_dmg", dmg),
        ] {
            assert!((x[k] - v).abs() < 1e-9, "{k} at {q}: {} not {v}", x[k]);
        }
    }
    // The barrels and coils really differ.
    let r: Vec<f64> = ["barrel_short", "barrel_std", "barrel_long"]
        .iter()
        .map(|b| n(b, 500)["range"])
        .collect();
    assert_eq!(r, [28.0, 40.0, 50.0]);
    // A factory weapon is the plain numbers of the fight.
    let f = numbers(&d, "carbine", &Value::Null);
    assert_eq!((f["range"], f["every"], f["battery"]), (40.0, 0.1, 36.0));
    // The masses of the factory's parts are the thing's mass.
    let g: i64 = d.weapons["carbine"]
        .factory
        .values()
        .map(|p| d.parts[p].g)
        .sum();
    assert_eq!(g, 3_600);
}

#[test]
fn every_part_weighs_no_more_than_its_material() {
    let d = ForgeData::load();
    for (id, p) in &d.parts {
        let came = p.make.as_ref().map_or(0, |m| m.g) + p.ready.as_ref().map_or(0, |m| m.g);
        assert!(came >= p.g && p.g > 0, "{id}: {came} g in, {} g out", p.g);
        for n in &p.needs {
            assert!(!n.is_empty());
        }
    }
    for (id, w) in &d.weapons {
        for s in &w.slots {
            for o in s.opts.iter().filter(|o| !o.is_empty()) {
                assert_eq!(d.parts[o].slot, s.slot, "{id}: {o}");
            }
        }
    }
    for (id, m) in &d.modules {
        for p in &m.parts {
            assert!(d.parts.contains_key(p), "{id}: {p}");
        }
    }
}

#[test]
fn the_arm_does_it_for_a_fee_with_plain_quality() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    w.forge_give(2);
    let total = money(&w);
    act(
        &mut w,
        eye,
        json!({"kind": "forge_choose", "recipe": "carbine"}),
    );
    act(&mut w, eye, json!({"kind": "forge_load"}));
    act(&mut w, eye, json!({"kind": "forge_load"}));
    act(&mut w, eye, json!({"kind": "forge_start"}));
    let have = w.econ.accounts["player"];
    let r = act(&mut w, eye, json!({"kind": "forge_arm"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.econ.accounts["player"], have - 30);
    run(&mut w, 60.0);
    let o = w.region.forge.order.clone().unwrap();
    assert_eq!(o.phase, "ready", "{o:?}");
    let t = w.thing(&o.thing.unwrap()).unwrap();
    let m = t.module.unwrap();
    assert_eq!(
        (m["hand"].clone(), m["arm"].clone()),
        (json!(0), json!(true))
    );
    assert_eq!(m["parts"]["barrel"]["q"], 640);
    assert_eq!(money(&w), total);
}

#[test]
fn every_module_changes_what_it_says() {
    let d = ForgeData::load();
    let of = |id: &str, board: &str, what: &str, q: i64| {
        let m = json!({"module": id, "board": board, "q": q});
        let all = module_effects(&d, &m);
        all.iter().find(|(k, _)| k == what).map_or(1.0, |x| x.1)
    };
    for (id, m) in &d.modules {
        assert!(!m.effect.is_empty() && !m.cost.is_empty(), "{id}");
        // A crystal on the board: more of the same, and a price elsewhere
        // that good material does not make bigger.
        assert!(m.effect.keys().eq(m.boost.keys()), "{id}");
        for (what, e) in &m.effect {
            let (plain, strong) = (of(id, "", what, 500), of(id, "board_x", what, 500));
            assert!((strong - plain) * e > 0.0, "{id} {what}");
        }
        for (what, e) in &m.cost {
            assert!(!m.effect.contains_key(what), "{id} {what}");
            assert_eq!(of(id, "", what, 500), 1.0);
            for q in [0, 500, 1000] {
                assert!((of(id, "board_x", what, q) - 1.0 - e).abs() < 1e-9);
            }
        }
        for (what, e) in &m.effect {
            let f = |q| of(id, "", what, q);
            assert!((f(500) - 1.0 - e).abs() < 1e-9, "{id} {what}");
            // Better material: more of the same, and never less than nothing.
            assert!(
                (f(1000) - f(500)) * e > 0.0 && (f(0) - 1.0) * e > 0.0,
                "{id} {what}"
            );
        }
    }
    // Made, put on, and the world asks for it.
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    let fit = |w: &mut World, id: &str, eye: V3| {
        let t = w.thing_make(
            "module",
            json!({"module": {"type": "module", "module": id, "q": 500}}),
            TLoc::Pack,
        );
        act(w, eye, json!({"kind": "forge_fit", "thing": t}))
    };
    let cap = w.pack_volume().1;
    for id in ["air_block", "recycler", "frame"] {
        let r = fit(&mut w, id, eye);
        assert_eq!(r["target"], "suit", "{r}");
    }
    assert!((w.region.person.air_max_s - 2_700.0 * 1.3).abs() < 1e-6);
    assert!((w.pack_volume().1 - cap * 1.4).abs() < 1e-6);
    assert!((w.forge_bonus("suit", "thirst") - 0.65).abs() < 1e-9);
    // Thirst really comes later.
    let dry = |w: &mut World| {
        w.region.person.water = 80.0;
        for _ in 0..60 {
            w.person_tick(1.0);
        }
        80.0 - w.region.person.water
    };
    let slow = dry(&mut w);
    w.region.forge.bonus.clear();
    assert!((slow / dry(&mut w) - 0.65).abs() < 1e-6);

    // A vehicle: only within reach, only one's own.
    let i = w.fleet_index("v_rover1").unwrap();
    let id = format!("car:{}", w.region.fleet.cars[i].id);
    let r = fit(&mut w, "plate", eye);
    assert_eq!(r["ok"], false, "far: {r}");
    let c = &w.region.fleet.cars[i];
    let by = mad(c.pos, c.up(), 1.6);
    let r = fit(&mut w, "plate", by);
    assert_eq!(r["ok"], false, "not hired: {r}");
    w.region.fleet.cars[i].rented = true;
    let hit = |w: &mut World| {
        w.region.fleet.cars[i].hull = 100;
        let at = w.region.fleet.cars[i].pos;
        w.fleet_hit(i, 40, at, "test");
        100 - w.region.fleet.cars[i].hull
    };
    let was = hit(&mut w);
    for m in ["plate", "governor", "bigcell"] {
        let r = fit(&mut w, m, by);
        assert_eq!(r["target"], json!(id), "{r}");
    }
    assert_eq!((was, hit(&mut w)), (40, 26));
    assert!((w.forge_bonus(&id, "vmax") - 1.15).abs() < 1e-9);
    assert!((w.forge_bonus(&id, "km") - 1.4).abs() < 1e-9);
    // Off again: the thing comes back, the effect goes.
    let t = w
        .region
        .person
        .things
        .iter()
        .find(|t| matches!(&t.loc, TLoc::Spot { id, .. } if id == "plate"))
        .unwrap()
        .id
        .clone();
    let r = act(&mut w, by, json!({"kind": "forge_unfit", "thing": t}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(hit(&mut w), 40);
}

#[test]
fn a_crystal_on_the_board_is_stronger_and_has_its_price() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    let (m0, g0, cap) = (money(&w), matter(&w), w.pack_volume().1);
    w.forge_quick("recycler", json!({"board": "board_x"}), true);
    let r = act(&mut w, eye, json!({"kind": "forge_take"}));
    assert_eq!(r["ok"], true, "{r}");
    let t = w.thing_in_hand().unwrap();
    assert_eq!(t.module.as_ref().unwrap()["board"], "board_x");
    assert_eq!((money(&w), matter(&w)), (m0, g0));
    let r = act(&mut w, eye, json!({"kind": "forge_fit"}));
    assert_eq!(r["target"], "suit", "{r}");
    assert!(w.forge_bonus("suit", "thirst") < 0.51);
    assert!((w.pack_volume().1 - cap * 0.9).abs() < 1e-6);
}

#[test]
fn another_barrel_goes_on_an_opened_carbine() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    let g0 = matter(&w);
    w.fight.fighter.battery = 9;
    assert_eq!(w.forge_gun("carbine").range, 40.0);
    // A short barrel by itself, from the works' metal.
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_choose", "recipe": "barrel_short"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, json!({"kind": "forge_buy", "good": "metal"}));
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "forge_load"}));
    act(&mut w, eye, json!({"kind": "forge_start"}));
    run(&mut w, 13.0);
    assert_eq!(act(&mut w, eye, json!({"kind": "forge_take"}))["ok"], true);
    act(&mut w, eye, json!({"kind": "thing_stow"}));
    let r = act(&mut w, eye, json!({"kind": "forge_open"}));
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, json!({"kind": "forge_strip", "slot": "coil"}));
    assert_eq!(r["ok"], false, "the barrel holds it: {r}");
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_strip", "slot": "barrel"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let old = r["thing"].clone();
    act(&mut w, eye, json!({"kind": "thing_stow"}));
    assert_eq!(
        act(&mut w, eye, json!({"kind": "forge_check"}))["ok"],
        false
    );
    let short = w
        .region
        .person
        .things
        .iter()
        .find(|t| {
            t.module
                .as_ref()
                .is_some_and(|m| m["part"] == "barrel_short")
        })
        .unwrap()
        .id
        .clone();
    let r = act(&mut w, eye, json!({"kind": "forge_insert", "thing": short}));
    assert_eq!(r["ok"], true, "{r}");
    assemble(&mut w, eye, 1.0);
    let r = act(&mut w, eye, json!({"kind": "forge_check"}));
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "forge_take"}));
    let gun = w.forge_gun("carbine");
    assert_eq!(gun.range, 28.0);
    assert_eq!(w.fight.fighter.battery, 9, "a changed one keeps its charge");
    assert!(
        w.thing(old.as_str().unwrap()).is_some(),
        "the old barrel is kept"
    );
    assert_eq!(matter(&w), g0);
}

#[test]
fn light_ingots_are_enough_and_no_gram_is_lost() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    for (g, face) in [(6300, 5), (3000, 3)] {
        let m = json!({"by": "player", "vein": format!("camp/face_{face}")});
        w.thing_make(
            "ingot",
            json!({"good": "alloy", "g": g, "quality": 700, "module": m}),
            TLoc::Pack,
        );
    }
    let g0 = matter(&w);
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_choose", "recipe": "carbine"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "forge_load"}));
    let r = act(&mut w, eye, json!({"kind": "forge_start"}));
    assert_eq!(r["ok"], false, "one is not enough: {r}");
    act(&mut w, eye, json!({"kind": "forge_load"}));
    let r = act(&mut w, eye, json!({"kind": "forge_start"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(matter(&w), g0);
    run(&mut w, 45.0);
    assemble(&mut w, eye, 1.0);
    act(&mut w, eye, json!({"kind": "forge_check"}));
    assert_eq!(act(&mut w, eye, json!({"kind": "forge_take"}))["ok"], true);
    assert_eq!(matter(&w), g0);
    let m = w
        .forge_gun_thing("carbine")
        .unwrap()
        .module
        .clone()
        .unwrap();
    let vein = m["vein"].as_str().unwrap();
    assert!(vein.starts_with("забой 3 и 5, "), "{vein}");
}

#[test]
fn a_ready_part_from_the_shelf_is_paid_and_weighed() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    let g0 = matter(&w);
    let have = w.econ.accounts["player"];
    let ask = json!({"kind": "forge_spare", "part": "sight_x3"});
    let r = act(&mut w, eye, ask.clone());
    assert_eq!(r["ok"], false, "nothing is open: {r}");
    assert_eq!(act(&mut w, eye, json!({"kind": "forge_open"}))["ok"], true);
    let r = act(&mut w, eye, ask.clone());
    assert_eq!(r["ok"], false, "the old one is in its place: {r}");
    let r = act(&mut w, eye, json!({"kind": "forge_strip", "slot": "sight"}));
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "thing_stow"}));
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_spare", "part": "p_coil"}),
    );
    assert_eq!(r["ok"], false, "a pistol's part: {r}");
    let (of, price) = w.forge_spare_price("sight_x3").unwrap();
    assert_eq!(
        of.iter().map(|x| x.1).sum::<i64>(),
        500,
        "glass and crystal"
    );
    let r = act(&mut w, eye, ask);
    assert_eq!(r["paid"], price, "{r}");
    assemble(&mut w, eye, 1.0);
    let r = act(&mut w, eye, json!({"kind": "forge_check"}));
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "forge_take"}));
    assert_eq!(w.forge_gun("carbine").zoom, 3.0);
    assert_eq!(w.econ.accounts["player"], have - price);
    assert_eq!(money(&w), 0);
    assert_eq!(matter(&w), g0);
}

#[test]
fn the_works_give_the_material_of_their_own_job_and_get_it_back() {
    let mut w = World::new(1);
    let eye = stand(&mut w, BENCH);
    let g0 = matter(&w);
    let have = w.econ.accounts["player"];
    let works = w.places.get("works").unwrap().frame.clone();
    let term = works.to_system([67.9, 1.65, -41.4]);
    let take = json!({"kind": "forge_job_take", "id": "make_plate"});
    let r = act(&mut w, term, take);
    assert_eq!(r["ok"], true, "{r}");
    let order = json!({"kind": "forge_choose", "recipe": "plate", "job": "make_plate"});
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_choose", "recipe": "carbine", "job": "make_plate"}),
    );
    assert_eq!(r["ok"], false, "not a carbine for the plate's job: {r}");
    let buy = json!({"kind": "forge_buy", "good": "alloy"});
    let r = act(&mut w, eye, order.clone());
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, buy.clone());
    assert_eq!(r["price"], 0, "{r}");
    let ingot = r["thing"].as_str().unwrap().to_string();
    let r = act(&mut w, eye, buy.clone());
    assert!(
        r["price"].as_i64().unwrap() > 0,
        "the second is not free: {r}"
    );
    let paid = r["price"].as_i64().unwrap();
    // The works' ingot lies elsewhere: the order is not cancelled.
    let pos = works.to_system([40.0, 0.0, -40.0]);
    w.thing_move(&ingot, TLoc::World { pos, yaw: 0.0 });
    let r = act(&mut w, eye, json!({"kind": "forge_cancel"}));
    assert_eq!(r["ok"], false, "{r}");
    w.thing_give(&ingot);
    let r = act(&mut w, eye, json!({"kind": "forge_cancel"}));
    assert_eq!(r["ok"], true, "{r}");
    assert!(w.thing(&ingot).is_none(), "back on the shelf");
    assert_eq!(matter(&w), g0);
    // Again, to the end: the pay is whole.
    act(&mut w, eye, order);
    let r = act(&mut w, eye, buy);
    assert_eq!(r["price"], 0, "{r}");
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_load", "thing": r["thing"]}),
    );
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "forge_start"}));
    run(&mut w, 40.0);
    assemble(&mut w, eye, 1.0);
    let r = act(&mut w, eye, json!({"kind": "forge_check"}));
    assert_eq!(r["ok"], true, "{r}");
    let r = act(
        &mut w,
        term,
        json!({"kind": "forge_job_hand", "id": "make_plate"}),
    );
    assert_eq!(r["paid"], 260, "{r}");
    assert_eq!(w.econ.accounts["player"], have - paid + 260);
    assert_eq!(money(&w), 0);
}

#[test]
fn the_stand_measures_close_to_the_numbers() {
    let mut w = World::new(1);
    let eye = stand(&mut w, [56.0, 1.65, -52.4]);
    let r = act(&mut w, eye, json!({"kind": "forge_stand"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(
        act(&mut w, eye, json!({"kind": "forge_stand_take"}))["ok"],
        false
    );
    run(&mut w, 10.5);
    let s = w.region.forge.stand.clone().unwrap();
    assert!(s.done);
    assert_eq!(s.rows.len(), 8);
    for r in &s.rows {
        let (v, m) = (
            r["value"].as_f64().unwrap(),
            r["measured"].as_f64().unwrap(),
        );
        assert!((v - m).abs() <= v * 0.03 + 0.06, "{r}");
    }
    let r = act(&mut w, eye, json!({"kind": "forge_stand_take"}));
    assert_eq!(r["ok"], true, "{r}");
}

#[test]
fn two_readings_tell_the_three_causes_apart() {
    let d = ForgeData::load();
    for (id, m) in &d.machines {
        assert_eq!(m.causes.len(), 3, "{id}");
        assert_eq!(m.units.len(), 3, "{id}");
        let norm = (m.a.norm, m.b.norm);
        let mut seen = vec![norm];
        for c in &m.causes {
            assert!(
                !seen.contains(&(c.a, c.b)),
                "{id}: {} looks like another",
                c.id
            );
            assert!(m.units.iter().any(|u| u.id == c.id), "{id}: {}", c.id);
            assert!(!c.symptom.is_empty());
            seen.push((c.a, c.b));
        }
    }
}

/// The unit that the readings point at.
fn read_cause(w: &mut World, eye: V3, id: &str) -> String {
    let mut v = [0; 2];
    for (k, at) in ["a", "b"].iter().enumerate() {
        let r = act(
            w,
            eye,
            json!({"kind": "forge_repair_measure", "id": id, "at": at}),
        );
        assert_eq!(r["ok"], true, "{r}");
        v[k] = r["value"].as_i64().unwrap();
    }
    let part = id.split('/').nth(1).unwrap();
    let m = if part.starts_with("wheel") {
        "wheel"
    } else {
        part
    };
    w.region.forge.data.machines[m]
        .causes
        .iter()
        .find(|c| (c.a, c.b) == (v[0], v[1]))
        .unwrap()
        .id
        .clone()
}

#[test]
fn a_wounded_truck_is_mended_by_its_readings() {
    let mut w = World::new(1);
    let r = w.repair_setup("truck").unwrap();
    let car = r["car"].as_str().unwrap().to_string();
    let i = w.fleet_index(&car).unwrap();
    for part in ["wheel_ml", "motor"] {
        let id = format!("{car}/{part}");
        let d = w.fleet_def(i).cloned().unwrap();
        let at = repair::part_at(&w.region.forge.data.nodes, "truck", &d, part);
        let eye = w.region.fleet.cars[i].to_system([at[0] * 1.8, 1.2, at[2]]);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        w.region.person.things.retain(|t| t.kind != "diagkit");
        w.diag_beside(i, part).unwrap();
        let r = act(&mut w, eye, json!({"kind": "forge_repair_look", "id": id}));
        assert_eq!(r["ok"], true, "{r}");
        let go = |w: &mut World, a: Value| {
            let mut a = a;
            a["id"] = json!(id);
            act(w, eye, a)
        };
        // The sockets are under the first cover.
        let first = if part == "motor" { "flap" } else { "cap" };
        let r = go(&mut w, json!({"kind": "forge_repair_step", "step": first}));
        assert_eq!(r["ok"], true, "{r}");
        let bad = read_cause(&mut w, eye, &id);
        // Deeper it does not yield under power.
        assert_eq!(
            go(&mut w, json!({"kind": "forge_repair_open", "open": true}))["ok"],
            false
        );
        assert_eq!(
            go(&mut w, json!({"kind": "forge_repair_power", "on": false}))["ok"],
            true
        );
        assert_eq!(
            go(&mut w, json!({"kind": "forge_repair_open", "open": true}))["ok"],
            true
        );
        while go(&mut w, json!({"kind": "forge_repair_bolt"}))["ok"] == true {}
        // A good unit changes nothing.
        let units: Vec<String> = w.region.forge.data.machines
            [if part == "motor" { "motor" } else { "wheel" }]
        .units
        .iter()
        .map(|u| u.id.clone())
        .collect();
        let wrong = units.iter().find(|u| **u != bad).unwrap().clone();
        let r = go(&mut w, json!({"kind": "forge_repair_pull", "unit": wrong}));
        assert_eq!(r["bad"], false, "{r}");
        assert_eq!(
            go(&mut w, json!({"kind": "forge_repair_open", "open": false}))["ok"],
            false,
            "an empty seat"
        );
        let r = go(
            &mut w,
            json!({"kind": "forge_repair_put", "unit": wrong, "how": "old"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        let r = go(&mut w, json!({"kind": "forge_repair_pull", "unit": bad}));
        assert_eq!(r["bad"], true, "{r}");
        let r = go(&mut w, json!({"kind": "forge_repair_put", "unit": bad}));
        assert_eq!(r["ok"], true, "{r}");
        for a in [
            json!({"kind": "forge_repair_open", "open": false}),
            json!({"kind": "forge_repair_power", "on": true}),
            json!({"kind": "forge_repair_test"}),
        ] {
            let r = go(&mut w, a);
            assert_eq!(r["ok"], true, "{r}");
        }
        run(&mut w, 3.5);
        assert_eq!(w.region.fleet.cars[i].part(part), 100);
    }
    assert_eq!(money(&w), 0);
}

#[test]
fn quick_ways_are_worse_and_the_job_pays() {
    let mut w = World::new(1);
    let r = w.repair_setup("garage").unwrap();
    let car = r["car"].as_str().unwrap().to_string();
    let i = w.fleet_index(&car).unwrap();
    let id = format!("{car}/wheel_rl");
    let eye = w.region.fleet.cars[i].to_system([-2.2, 1.3, 1.3]);
    w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    w.diag_beside(i, "wheel_rl").unwrap();
    let have = w.econ.accounts["player"];
    let r = act(&mut w, eye, json!({"kind": "forge_repair_patch", "id": id}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 21.0);
    assert_eq!(w.region.fleet.cars[i].part("wheel_rl"), 40);
    assert_eq!(
        w.region.forge.jobs[0].status, "taken",
        "a patch is no repair"
    );
    let r = act(&mut w, eye, json!({"kind": "forge_repair_patch", "id": id}));
    assert_eq!(r["ok"], false, "once: {r}");
    let r = act(&mut w, eye, json!({"kind": "forge_repair_swap", "id": id}));
    assert_eq!(r["paid"], 90, "{r}");
    run(&mut w, 1.0);
    assert_eq!(w.region.fleet.cars[i].part("wheel_rl"), 100);
    assert_eq!(w.region.forge.jobs[0].status, "done");
    assert_eq!(w.econ.accounts["player"], have - 90 + 95);
    assert_eq!(money(&w), 0);
}

/// A customer's carbine that does not fire: the two gauges name the dead unit,
/// a new one goes in its place, the screen takes the weapon and pays.
#[test]
fn a_customers_carbine_is_mended_by_its_gauges_and_paid() {
    let mut w = World::new(1);
    let works = w.places.get("works").unwrap().frame.clone();
    let term = works.to_system([67.9, 1.65, -41.4]);
    let job = |kind: &str| json!({"kind": kind, "id": "fix_carbine"});
    let have = w.econ.accounts["player"];
    let mut seen = Vec::new();
    let mut spent = 0;
    for _ in 0..3 {
        let r = act(&mut w, term, job("forge_job_take"));
        assert_eq!(r["ok"], true, "{r}");
        let eye = stand(&mut w, BENCH);
        let gun = w
            .region
            .forge
            .order
            .as_ref()
            .unwrap()
            .thing
            .clone()
            .unwrap();
        let g = w.forge_json()["bench"]["gauge"].clone();
        assert_eq!(g["ok"], false, "{g}");
        let m = w.region.forge.data.machines["carbine"].clone();
        let mut of = m.causes.iter().filter(|c| g["a"] == c.a && g["b"] == c.b);
        let dead = of.next().unwrap().id.clone();
        assert_eq!(
            g["symptom"],
            m.causes.iter().find(|c| c.id == dead).unwrap().symptom
        );
        assert_eq!(g["was"], json!([g["a"], g["b"]]));
        // Nobody closes it as it is, takes it away or hands it in.
        for a in [
            json!({"kind": "forge_check"}),
            json!({"kind": "forge_take"}),
        ] {
            assert_eq!(act(&mut w, eye, a)["ok"], false);
        }
        assert_eq!(act(&mut w, term, job("forge_job_hand"))["ok"], false);
        let strip = |s: &str| json!({"kind": "forge_strip", "slot": s});
        let off: &[&str] = match dead.as_str() {
            "coil" => &["barrel", "cell", "coil"],
            "cell" => &["cell"],
            _ => &["barrel"],
        };
        for s in off {
            if *s == "cell" && dead == "coil" {
                let r = act(&mut w, eye, strip("coil"));
                assert_eq!(r["ok"], false, "under current: {r}");
            }
            let r = act(&mut w, eye, strip(s));
            assert_eq!(r["ok"], true, "{r}");
        }
        let broken = |t: &&Thing| t.module.as_ref().is_some_and(|m| m["dead"] == true);
        let t = w.region.person.things.iter().find(broken).unwrap().clone();
        assert!(t.name.ends_with("не работает"), "{}", t.name);
        let r = act(&mut w, eye, json!({"kind": "forge_insert", "thing": t.id}));
        assert_eq!(r["ok"], false, "a dead unit stays out: {r}");
        let new = format!("{dead}_std");
        let r = act(&mut w, eye, json!({"kind": "forge_spare", "part": new}));
        assert_eq!(r["ok"], true, "{r}");
        spent += r["paid"].as_i64().unwrap();
        while act(&mut w, eye, json!({"kind": "forge_insert"}))["ok"] == true {}
        assemble(&mut w, eye, 1.0);
        assert_eq!(w.forge_json()["bench"]["gauge"]["ok"], true);
        let r = act(&mut w, eye, json!({"kind": "forge_check"}));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(act(&mut w, eye, json!({"kind": "forge_take"}))["ok"], false);
        let r = act(&mut w, term, job("forge_job_hand"));
        assert_eq!(r["paid"], 160, "{r}");
        assert!(w.region.forge.order.is_none());
        assert!(w.thing(&gun).is_none(), "the customer has it back");
        let marked = |m: &Value| m["job"] == "fix_carbine";
        let left = |t: &Thing| t.module.as_ref().is_some_and(marked);
        assert!(
            !w.region.person.things.iter().any(left),
            "nothing stays behind"
        );
        assert_eq!(money(&w), 0);
        seen.push(dead);
        run(&mut w, 241.0);
    }
    seen.sort();
    assert_eq!(seen, ["barrel", "cell", "coil"], "another unit every time");
    assert!(spent > 0);
    assert_eq!(w.econ.accounts["player"], have + 3 * 160 - spent);
    // Given up: it goes back as it is, the bench is free.
    let r = act(&mut w, term, job("forge_job_take"));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(act(&mut w, term, job("forge_job_drop"))["ok"], true);
    assert!(w.region.forge.order.is_none());
    assert_eq!(money(&w), 0);
}

/// Alex, 25 December: every automatic weapon fires 600 to 1100 rounds a minute.
/// The player's with every coil and every quality, the squads', the guns of the
/// vehicles and of the ship; and a held trigger keeps that beat at any frame.
#[test]
fn every_automatic_weapon_fires_600_to_1100_a_minute() {
    let ok = |what: &str, every: f64| {
        let rpm = 60.0 / every;
        assert!((599.0..=1101.0).contains(&rpm), "{what}: {rpm:.0} a minute");
    };
    let d = ForgeData::load();
    let mut autos = 0;
    for (kind, w) in &d.weapons {
        let coils = &w.slots.iter().find(|s| s.slot == "coil").unwrap().opts;
        for coil in coils {
            for q in [500, 1000] {
                let n = numbers(&d, kind, &json!({"coil": {"id": coil, "q": q}}));
                if n.get("auto").copied().unwrap_or(0.0) > 0.0 {
                    autos += 1;
                    ok(&format!("{kind}/{coil} at {q}"), n["every"]);
                }
            }
        }
    }
    assert!(autos >= 10, "{autos}");
    let w = World::new(1);
    for gun in ["carbine", "smg"] {
        ok(gun, 1.0 / w.region.squads.cfg.guns[gun].rate);
    }
    for (kind, v) in &w.region.data.vehicles {
        if let Some(t) = &v.turret {
            ok(kind, 1.0 / t.rate);
        }
    }
    ok("the ship", crate::mvp::pirate::GUN_EVERY);
    // Twenty rounds at the frames of a slow computer: the beat is kept.
    for fps in [40.0, 60.0, 144.0] {
        let (every, mut t, mut next, mut shots) = (0.055f64, 0.0, 0.0, 0);
        while t < 2.0 {
            if t + 1e-9 >= next {
                next = if t - next < every { next } else { t } + every;
                shots += 1;
            }
            t += 1.0 / fps;
        }
        assert!((34..=38).contains(&shots), "{shots} at {fps} frames");
    }
}
