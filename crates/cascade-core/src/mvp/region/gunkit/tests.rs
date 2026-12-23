//! Folding, taking apart and putting together: lengths, reach, and that no
//! gram, part or owner appears or is lost.
use super::super::super::World;
use super::super::super::math::{V3, norm, sub};
use super::super::person::TLoc;
use super::*;

/// The open lane of the works: one may shoot here.
const LANE: V3 = [-9.9, 1.66, -71.0];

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
    for _ in 0..(s / 0.05).round() as usize {
        w.t += 0.05;
        w.gunkit_tick(0.05);
    }
}

/// A world with the player at the open lane and nothing in the pack; a bench
/// opened at the feet, its id.
fn at_bench() -> (World, V3, String) {
    let mut w = World::new(1);
    let eye = stand(&mut w, LANE);
    w.region
        .person
        .things
        .retain(|t| !matches!(t.loc, TLoc::Pack | TLoc::Sling | TLoc::Hand));
    let b = w.thing_make("microbench", Value::Null, TLoc::Hand);
    let r = act(&mut w, eye, json!({"kind": "thing_drop", "pos": null}));
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, json!({"kind": "gunkit_open", "bench": b}));
    assert_eq!(r["ok"], true, "{r}");
    (w, eye, b)
}

/// Every gram and every part that is about: (grams of all things, the sorted
/// parts with their quality and their owner).
fn all(w: &World) -> (i64, Vec<String>) {
    let mut g = 0;
    let mut l = Vec::new();
    for t in &w.region.person.things {
        g += t.g();
        let Some(m) = &t.module else { continue };
        let own = |p: &Value| {
            let f = &p["from"];
            if f.is_object() {
                format!("{} {}", f["owner"], f["stolen"])
            } else {
                format!("{} {}", json!(t.owner), t.stolen)
            }
        };
        for (s, p) in m["parts"].as_object().into_iter().flatten() {
            l.push(format!("{s} {} {} {}", p["id"], p["q"], own(p)));
        }
        if m["type"] == "part" {
            let d = w.region.forge.data.parts[m["part"].as_str().unwrap()].clone();
            l.push(format!("{} {} {} {}", d.slot, m["part"], m["q"], own(m)));
        }
    }
    l.sort();
    (g, l)
}

fn cm(w: &World, id: &str) -> i64 {
    w.gunkit_cm(&w.thing(id).unwrap()).unwrap()
}

#[test]
fn the_data_agrees_with_the_bench() {
    let w = World::new(1);
    let (k, d) = (w.kdata(), w.fdata());
    let m = |id: &str, f: &str| d.raw["parts"][id][f].as_f64().unwrap_or(0.0) * 1000.0;
    for (id, z) in &k.barrels {
        assert_eq!((m(id, "base") + m(id, "len")).round() as i64, *z, "{id}");
    }
    for (id, z) in &k.muzzles {
        assert_eq!(m(id, "len").round() as i64, *z, "{id}");
    }
    for (kind, x) in &d.weapons {
        for id in x
            .slots
            .iter()
            .flat_map(|s| &s.opts)
            .filter(|i| !i.is_empty())
        {
            let known = k.mm.contains_key(id) || k.bodies.contains_key(id);
            assert!(known, "{kind}: {id} has no length");
        }
    }
    for (id, b) in &k.bodies {
        let g = b.stock.as_ref().map_or(0, |s| s.g);
        assert!(g < d.parts[id].g / 2, "{id}: the butt weighs {g}");
        assert!(b.pushed <= b.back, "{id}");
    }
    assert!(w.thing_def(&k.bench.thing).is_some());
}

#[test]
fn a_weapon_is_as_long_as_its_parts_and_folds_into_the_pack() {
    let mut w = World::new(1);
    let eye = stand(&mut w, LANE);
    let pack = w.thing_def("backpack").unwrap().cap_cm;
    let id = w.arms_give("carbine", json!({"barrel": "barrel_std"}), 500, true);
    assert_eq!(cm(&w, &id), 103);
    let r = act(&mut w, eye, json!({"kind": "gunkit_fold", "on": true}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 1.6);
    assert!(w.thing(&id).unwrap().folded);
    assert!(cm(&w, &id) <= pack, "{} cm", cm(&w, &id));
    // A long barrel folds too, and is still too long for the pack.
    let long = w.arms_make(
        "carbine",
        &w.fdata().weapons["carbine"].start.clone(),
        500,
        "вы",
        None,
        TLoc::Pack,
    );
    w.region.person.get_mut(&long).unwrap().folded = true;
    assert!(cm(&w, &long) > pack && cm(&w, &long) < 70);
    let smg = w.arms_give("smg", Value::Null, 500, false);
    let whole = cm(&w, &smg);
    w.region.person.get_mut(&smg).unwrap().folded = true;
    assert!(
        cm(&w, &smg) <= pack && whole > 70,
        "{whole} → {}",
        cm(&w, &smg)
    );
    // The rifle is long whatever one does with it: only a bench helps.
    w.thing_gone(&id, "");
    let rifle = w.arms_give("rifle", Value::Null, 500, true);
    let r = act(&mut w, eye, json!({"kind": "gunkit_fold", "on": true}));
    assert_eq!(r["ok"], false, "{r}");
    assert_eq!(cm(&w, &rifle), 120);
}

#[test]
fn a_folded_weapon_does_not_fire_until_it_is_unfolded() {
    let mut w = World::new(1);
    let eye = stand(&mut w, LANE);
    let far = w
        .places
        .get("works")
        .unwrap()
        .frame
        .to_system([40.6, 1.6, -72.6]);
    let dir = norm(sub(far, eye));
    let id = w.arms_give("smg", Value::Null, 500, true);
    let fire = json!({"kind": "carbine_fire", "weapon": "smg", "dir": dir});
    assert_eq!(act(&mut w, eye, fire.clone())["ok"], true);
    let left = w.arms_cell_of(&id, "smg");
    w.t += 1.0;
    act(&mut w, eye, json!({"kind": "gunkit_fold", "on": true}));
    run(&mut w, 0.5);
    let r = act(&mut w, eye, fire.clone());
    assert_eq!(r["ok"], false, "in the middle of a fold: {r}");
    run(&mut w, 1.2);
    let r = act(&mut w, eye, fire.clone());
    assert_eq!(r["ok"], false, "folded: {r}");
    // Into the pack and out of it: folded still, the cell as it was.
    let r = act(&mut w, eye, json!({"kind": "thing_stow", "to": "pack"}));
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, json!({"kind": "thing_draw", "thing": id}));
    assert_eq!(r["ok"], true, "{r}");
    act(&mut w, eye, json!({"kind": "gunkit_fold", "on": false}));
    run(&mut w, 1.6);
    assert_eq!(w.arms_cell_of(&id, "smg"), left);
    let r = act(&mut w, eye, fire);
    assert_eq!(r["ok"], true, "{r}");
}

#[test]
fn a_fold_let_go_in_the_middle_changes_nothing() {
    let mut w = World::new(1);
    let eye = stand(&mut w, LANE);
    let id = w.arms_give("smg", Value::Null, 500, true);
    act(&mut w, eye, json!({"kind": "gunkit_fold", "on": true}));
    run(&mut w, 0.6);
    let r = act(&mut w, eye, json!({"kind": "thing_drop", "pos": null}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 2.0);
    assert!(!w.thing(&id).unwrap().folded && w.region.gunkit.turn.is_none());
}

#[test]
fn a_weapon_taken_apart_and_put_together_is_the_same_weapon() {
    let (mut w, eye, b) = at_bench();
    let id = w.arms_give("rifle", json!({"muzzle": "r_brake"}), 640, true);
    // Every part has a quality of its own, the barrel is not the player's.
    {
        let t = w.region.person.get_mut(&id).unwrap();
        let m = t.module.as_mut().unwrap();
        for (i, (_, p)) in m["parts"].as_object_mut().unwrap().iter_mut().enumerate() {
            p["q"] = json!(500 + i * 37);
        }
        m["parts"]["barrel"]["from"] = json!({"owner": "garrison", "stolen": true});
        m["parts"]["coil"]["own"] = json!(true);
        m["own"] = json!(true);
    }
    w.region.arms.cells.insert(id.clone(), 21);
    let (was, before) = (w.thing(&id).unwrap(), all(&w));
    let r = act(&mut w, eye, json!({"kind": "gunkit_clamp", "bench": b}));
    assert_eq!(r["ok"], true, "{r}");
    let off = |w: &mut World, slot: &str| {
        act(
            w,
            eye,
            json!({"kind": "gunkit_off", "bench": b, "slot": slot}),
        )
    };
    // The order is the units' own.
    assert_eq!(off(&mut w, "coil")["ok"], false, "under current");
    assert_eq!(off(&mut w, "barrel")["ok"], false, "the brake holds it");
    assert_eq!(off(&mut w, "body")["ok"], false);
    for slot in ["cell", "muzzle", "barrel", "coil", "stock", "sight"] {
        let r = off(&mut w, slot);
        assert_eq!(r["ok"], true, "{slot}: {r}");
        assert_eq!(all(&w), before, "after {slot}");
        // The hand is free again: what it held went into the pack.
        assert_eq!(w.thing_in_hand().unwrap().id, r["thing"].as_str().unwrap());
    }
    let pack = w.thing_def("backpack").unwrap().cap_cm;
    for t in &w.region.person.things {
        let long = w.gunkit_cm(t).unwrap_or(0);
        assert!(long <= pack || t.kind == "carbine", "{} {long} cm", t.name);
    }
    // The body alone goes into the pack and does not fire.
    let r = act(&mut w, eye, json!({"kind": "gunkit_take", "bench": b}));
    assert_eq!(r["ok"], true, "{r}");
    let half = w.thing(&id).unwrap();
    assert_eq!(half.empty_g, 2400 - 800);
    assert!(w.gunkit_ready(&half).is_err());
    act(&mut w, eye, json!({"kind": "gunkit_clamp", "bench": b}));
    let on = |w: &mut World, slot: &str| {
        act(
            w,
            eye,
            json!({"kind": "gunkit_on", "bench": b, "slot": slot}),
        )
    };
    assert_eq!(on(&mut w, "barrel")["ok"], false, "first the coil");
    for slot in ["coil", "barrel", "muzzle", "stock", "sight", "cell"] {
        let r = on(&mut w, slot);
        assert_eq!(r["ok"], true, "{slot}: {r}");
        assert_eq!(all(&w), before, "after {slot}");
    }
    let r = act(&mut w, eye, json!({"kind": "gunkit_take", "bench": b}));
    assert_eq!(r["ok"], false, "not checked: {r}");
    let r = act(&mut w, eye, json!({"kind": "gunkit_check", "bench": b}));
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, json!({"kind": "gunkit_take", "bench": b}));
    assert_eq!(r["ok"], true, "{r}");
    let now = w.thing(&id).unwrap();
    assert_eq!(now.module, was.module, "the same passport");
    assert_eq!(
        (now.g(), &now.owner, now.stolen),
        (was.g(), &was.owner, was.stolen)
    );
    assert_eq!(w.arms_cell_of(&id, "rifle"), 21, "the units in its cell");
    assert!(w.gunkit_ready(&now).is_ok());
}

#[test]
fn parts_of_two_weapons_of_a_kind_mix_and_of_another_do_not() {
    let (mut w, eye, b) = at_bench();
    let one = w.arms_give("rifle", Value::Null, 500, true);
    let r = act(&mut w, eye, json!({"kind": "gunkit_clamp", "bench": b}));
    assert_eq!(r["ok"], true, "{r}");
    for slot in ["cell", "barrel", "coil", "stock"] {
        act(
            &mut w,
            eye,
            json!({"kind": "gunkit_off", "bench": b, "slot": slot}),
        );
    }
    // Foreign units: a barrel of the submachine gun, a coil of the shotgun, the
    // butt of a light body, a long barrel of another rifle.
    let part = |w: &mut World, m: Value| {
        let def = w
            .region
            .forge
            .data
            .parts
            .get(m["part"].as_str().unwrap_or(""));
        let g = def.map_or(450, |d| d.g);
        w.thing_make("part", json!({"g": g, "module": m}), TLoc::Pack)
    };
    let alien = [
        json!({"type": "part", "part": "m_barrel", "q": 500}),
        json!({"type": "part", "part": "s_coil", "q": 500}),
        json!({"type": "part", "part": "r_coil", "q": 500, "dead": true}),
        json!({"type": "piece", "piece": "stock", "of": "r_body_light", "q": 500}),
    ];
    for m in alien {
        let x = part(&mut w, m.clone());
        let before = all(&w);
        let r = act(
            &mut w,
            eye,
            json!({"kind": "gunkit_on", "bench": b, "thing": x}),
        );
        assert_eq!(r["ok"], false, "{m}: {r}");
        assert_eq!(all(&w), before);
        w.thing_gone(&x, "");
    }
    for slot in ["coil", "stock"] {
        act(
            &mut w,
            eye,
            json!({"kind": "gunkit_on", "bench": b, "slot": slot}),
        );
    }
    let long = part(
        &mut w,
        json!({"type": "part", "part": "r_barrel_long", "q": 710}),
    );
    let before = all(&w);
    let r = act(
        &mut w,
        eye,
        json!({"kind": "gunkit_on", "bench": b, "thing": long}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(all(&w), before);
    let t = w.thing(&one).unwrap();
    assert_eq!(t.module.as_ref().unwrap()["parts"]["barrel"]["q"], 710);
    // It is not whole without a cell; with it the numbers are the new barrel's.
    let r = act(&mut w, eye, json!({"kind": "gunkit_check", "bench": b}));
    assert_eq!(r["ok"], false, "{r}");
    act(
        &mut w,
        eye,
        json!({"kind": "gunkit_on", "bench": b, "slot": "cell"}),
    );
    act(&mut w, eye, json!({"kind": "gunkit_check", "bench": b}));
    act(&mut w, eye, json!({"kind": "gunkit_take", "bench": b}));
    assert!(
        w.forge_gun("rifle").range > 290.0,
        "the long barrel, better made"
    );
    assert_eq!(cm(&w, &one), 130);
}

#[test]
fn two_rifles_swap_their_coils_and_nothing_is_lost() {
    let (mut w, eye, b) = at_bench();
    let start = w.fdata().weapons["rifle"].start.clone();
    let two = w.arms_make("rifle", &start, 810, "вы", None, TLoc::Sling);
    let one = w.arms_give("rifle", Value::Null, 420, true);
    let before = all(&w);
    let go = |w: &mut World, kind: &str, x: Value| {
        let mut a = json!({"kind": kind, "bench": b});
        for (k, v) in x.as_object().unwrap() {
            a[k.as_str()] = v.clone();
        }
        let r = act(w, eye, a);
        assert_eq!(r["ok"], true, "{kind} {x}: {r}");
        r["thing"].as_str().unwrap_or("").to_string()
    };
    // Both apart: the second one hangs on the back while the first lies in the clamps.
    let mut coil = Vec::new();
    for id in [&one, &two] {
        go(&mut w, "gunkit_clamp", json!({"thing": id}));
        for slot in ["cell", "barrel"] {
            go(&mut w, "gunkit_off", json!({"slot": slot}));
        }
        coil.push(go(&mut w, "gunkit_off", json!({"slot": "coil"})));
        go(&mut w, "gunkit_take", json!({}));
        assert_eq!(all(&w), before);
    }
    for (id, coil) in [(&one, &coil[1]), (&two, &coil[0])] {
        go(&mut w, "gunkit_clamp", json!({"thing": id}));
        go(&mut w, "gunkit_on", json!({"thing": coil}));
        for slot in ["barrel", "cell"] {
            go(&mut w, "gunkit_on", json!({"slot": slot}));
        }
        go(&mut w, "gunkit_check", json!({}));
        go(&mut w, "gunkit_take", json!({}));
    }
    let q = |id: &str| w.thing(id).unwrap().module.unwrap()["parts"]["coil"]["q"].clone();
    assert_eq!((q(&one), q(&two)), (json!(810), json!(420)));
    assert_eq!(all(&w), before);
}

#[test]
fn a_cell_takes_along_what_is_left_in_it() {
    let (mut w, eye, b) = at_bench();
    let start = w.fdata().weapons["rifle"].start.clone();
    // One after a long fight, one as a fallen guard leaves it.
    let one = w.arms_give("rifle", Value::Null, 560, true);
    let two = w.arms_make("rifle", &start, 560, "вы", None, TLoc::Sling);
    w.region.arms.cells.insert(one.clone(), 4);
    w.region.arms.cells.insert(two.clone(), 30);
    let left = |w: &World, id: &str| w.arms_cell_of(id, "rifle");
    let units = |w: &World| {
        let loose = w.region.person.things.iter();
        let loose = loose.filter_map(|t| t.module.as_ref()?["left"].as_i64());
        left(w, &one) + left(w, &two) + loose.sum::<i64>()
    };
    let go = |w: &mut World, kind: &str, x: Value| {
        let mut a = json!({"kind": kind, "bench": b});
        for (k, v) in x.as_object().unwrap() {
            a[k.as_str()] = v.clone();
        }
        let r = act(w, eye, a);
        assert_eq!(r["ok"], true, "{kind} {x}: {r}");
        assert_eq!(units(w), 34, "{kind}");
        r["thing"].as_str().unwrap_or("").to_string()
    };
    let mut cell = Vec::new();
    for id in [&one, &two] {
        go(&mut w, "gunkit_clamp", json!({"thing": id}));
        cell.push(go(&mut w, "gunkit_off", json!({"slot": "cell"})));
        assert_eq!(left(&w, id), 0);
        go(&mut w, "gunkit_take", json!({}));
    }
    let name = |w: &World, id: &str| w.thing(id).unwrap().name;
    assert!(name(&w, &cell[0]).ends_with("осталось 4"));
    assert!(name(&w, &cell[1]).ends_with("осталось 30"));
    go(&mut w, "gunkit_clamp", json!({"thing": one}));
    go(&mut w, "gunkit_on", json!({"thing": cell[1]}));
    go(&mut w, "gunkit_check", json!({}));
    go(&mut w, "gunkit_take", json!({}));
    assert_eq!((left(&w, &one), left(&w, &two)), (30, 0));
    // At the big bench too.
    let spot = w.spot("works", "works_bench").unwrap().1;
    let l = w.places.get("works").unwrap().frame.to_local(spot);
    let eye = stand(&mut w, [l[0], 1.6, l[2]]);
    let r = act(&mut w, eye, json!({"kind": "forge_open", "thing": two}));
    assert_eq!(r["ok"], true, "{r}");
    let r = act(
        &mut w,
        eye,
        json!({"kind": "forge_insert", "thing": cell[0]}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!((left(&w, &two), units(&w)), (4, 34));
}

#[test]
fn a_stolen_unit_stays_stolen_over_the_big_bench() {
    let (mut w, eye, b) = at_bench();
    let start = w.fdata().weapons["rifle"].start.clone();
    let mine = w.arms_give("rifle", Value::Null, 560, true);
    let hot = w.arms_make("rifle", &start, 700, "завод", Some("garrison"), TLoc::Sling);
    w.region.person.get_mut(&hot).unwrap().stolen = true;
    let go = |w: &mut World, eye: V3, a: Value| {
        let r = act(w, eye, a.clone());
        assert_eq!(r["ok"], true, "{a}: {r}");
        r["thing"].as_str().unwrap_or("").to_string()
    };
    let kit = |k: &str, x: &str, v: &str| json!({"kind": format!("gunkit_{k}"), "bench": b, x: v});
    // The cell of the stolen rifle goes into one's own.
    go(&mut w, eye, kit("clamp", "thing", &hot));
    let cell = go(&mut w, eye, kit("off", "slot", "cell"));
    go(&mut w, eye, kit("take", "", ""));
    go(&mut w, eye, kit("clamp", "thing", &mine));
    go(&mut w, eye, kit("off", "slot", "cell"));
    go(&mut w, eye, kit("on", "thing", &cell));
    go(&mut w, eye, kit("check", "", ""));
    go(&mut w, eye, kit("take", "", ""));
    let spot = w.spot("works", "works_bench").unwrap().1;
    let l = w.places.get("works").unwrap().frame.to_local(spot);
    let eye = stand(&mut w, [l[0], 1.6, l[2]]);
    go(&mut w, eye, json!({"kind": "forge_open", "thing": mine}));
    let cell = go(&mut w, eye, json!({"kind": "forge_strip", "slot": "cell"}));
    let c = w.thing(&cell).unwrap();
    assert_eq!((c.owner.as_deref(), c.stolen), (Some("garrison"), true));
    go(&mut w, eye, json!({"kind": "forge_insert", "thing": cell}));
    for p in &mut w.region.forge.order.as_mut().unwrap().parts {
        p.state = "fixed".into();
    }
    go(&mut w, eye, json!({"kind": "forge_check"}));
    let parts = w.thing(&mine).unwrap().module.unwrap()["parts"].clone();
    let from = json!({"owner": "garrison", "stolen": true});
    assert_eq!(
        (&parts["cell"]["from"], &parts["coil"]["from"]),
        (&from, &Value::Null)
    );
}

#[test]
fn a_cell_from_a_shelf_brings_no_charge() {
    let (mut w, eye, b) = at_bench();
    let id = w.arms_give("smg", Value::Null, 560, true);
    w.region.arms.cells.insert(id.clone(), 7);
    act(&mut w, eye, json!({"kind": "gunkit_clamp", "bench": b}));
    let off = json!({"kind": "gunkit_off", "bench": b, "slot": "cell"});
    assert_eq!(act(&mut w, eye, off)["ok"], true);
    act(&mut w, eye, json!({"kind": "thing_drop", "pos": null}));
    let part = w.thing(&id).unwrap().module.unwrap()["parts"].clone();
    assert!(part["cell"].is_null());
    let new =
        json!({"g": 400, "module": {"type": "part", "part": "cell_std", "q": 700, "own": false}});
    w.thing_make("part", new, TLoc::Pack);
    for a in ["gunkit_on", "gunkit_check"] {
        let r = act(&mut w, eye, json!({"kind": a, "bench": b, "slot": "cell"}));
        assert_eq!(r["ok"], true, "{a}: {r}");
    }
    assert_eq!(w.arms_cell_of(&id, "smg"), 0);
}

#[test]
fn a_bench_works_where_it_stands_within_reach_and_is_shut_empty() {
    let (mut w, eye, b) = at_bench();
    let r = act(&mut w, eye, json!({"kind": "thing_take", "thing": b}));
    assert_eq!(r["ok"], false, "an open one stays: {r}");
    w.arms_give("shotgun", Value::Null, 500, true);
    act(&mut w, eye, json!({"kind": "gunkit_clamp", "bench": b}));
    let r = act(&mut w, eye, json!({"kind": "gunkit_shut", "bench": b}));
    assert_eq!(r["ok"], false, "a weapon in the clamps: {r}");
    let far = stand(&mut w, [LANE[0] + 6.0, LANE[1], LANE[2]]);
    let r = act(
        &mut w,
        far,
        json!({"kind": "gunkit_off", "bench": b, "slot": "cell"}),
    );
    assert_eq!(r["ok"], false, "out of reach: {r}");
    // Both hands busy with a box: nothing comes off.
    let eye = stand(&mut w, LANE);
    let boxed = w.thing_make("handbox", Value::Null, TLoc::Hands);
    let before = all(&w);
    let r = act(
        &mut w,
        eye,
        json!({"kind": "gunkit_off", "bench": b, "slot": "cell"}),
    );
    assert_eq!(r["ok"], false, "{r}");
    assert_eq!(all(&w), before);
    w.thing_gone(&boxed, "");
    act(&mut w, eye, json!({"kind": "gunkit_take", "bench": b}));
    let r = act(&mut w, eye, json!({"kind": "gunkit_shut", "bench": b}));
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, json!({"kind": "thing_take", "thing": b}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.stow_place(&w.thing(&b).unwrap()), Some(TLoc::Pack));
}

#[test]
fn half_a_weapon_is_sold_to_nobody_and_the_big_bench_mends_its_butt() {
    let (mut w, eye, b) = at_bench();
    let id = w.arms_give("shotgun", Value::Null, 500, true);
    act(&mut w, eye, json!({"kind": "gunkit_clamp", "bench": b}));
    act(
        &mut w,
        eye,
        json!({"kind": "gunkit_off", "bench": b, "slot": "stock"}),
    );
    act(&mut w, eye, json!({"kind": "gunkit_take", "bench": b}));
    let t = w.thing(&id).unwrap();
    assert!(w.gunkit_whole(&t).is_err());
    let before = all(&w).0;
    // At the works' bench the butt goes on first, or the weapon does not.
    let spot = w.spot("works", "works_bench").unwrap().1;
    let l = w.places.get("works").unwrap().frame.to_local(spot);
    let eye = stand(&mut w, [l[0], 1.6, l[2]]);
    let r = act(&mut w, eye, json!({"kind": "forge_open", "thing": id}));
    assert_eq!(r["ok"], true, "{r}");
    let t = w.thing(&id).unwrap();
    assert!(w.gunkit_whole(&t).is_ok());
    assert_eq!((t.empty_g, all(&w).0), (4300, before));
}

#[test]
fn each_start_of_the_debugger_is_the_same_whatever_was_carried() {
    let mut w = World::new(1);
    stand(&mut w, LANE);
    let carried = |w: &World, l: TLoc| {
        let p = &w.region.person.things;
        let k = p.iter().filter(|t| t.loc == l).map(|t| t.kind.clone());
        k.collect::<Vec<_>>().join(" ")
    };
    for (stage, hand, pack) in [
        ("fold", "smg", ""),
        ("start", "rifle", "microbench"),
        ("start", "rifle", "microbench"),
        ("fold", "smg", ""),
        ("open", "", ""),
    ] {
        w.gunkit_setup("gunkit", stage).unwrap().unwrap();
        let now = [TLoc::Hand, TLoc::Pack, TLoc::Sling, TLoc::Sling2].map(|l| carried(&w, l));
        assert_eq!(now, [hand, pack, "carbine", ""], "{stage}");
        // What it gave goes to the back before the next one, as a player leaves it.
        for t in &mut w.region.person.things {
            if t.loc == TLoc::Hand {
                t.loc = TLoc::Sling2;
            }
        }
    }
}
