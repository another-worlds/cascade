//! The work moves real grams and whole credits.
use super::super::super::World;
use super::super::super::math::V3;
use super::*;

fn at(w: &World, place: &str, l: V3) -> V3 {
    w.places.get(place).unwrap().frame.to_system(l)
}

fn stand(w: &mut World, eye: V3) {
    w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
}

/// An action with more fields put over a base.
fn act(w: &mut World, eye: V3, base: &Value, more: Value) -> Value {
    let mut a = base.clone();
    if let Some(m) = more.as_object() {
        for (k, v) in m {
            a[k] = v.clone();
        }
    }
    a["actor_pos"] = json!(eye);
    w.act(&a)
}

fn ok(v: Value) -> Value {
    assert_eq!(v["ok"], true, "{v}");
    v
}

/// Every gram of a good at a node: its stock and its floor.
fn grams(w: &World, node: &str, good: &str) -> i64 {
    let milli = w.net_milli(node, good);
    let floor = w.region.labour.floor.get(&format!("{node}/{good}"));
    milli * w.unit_g(good) + floor.copied().unwrap_or(0)
}

fn step(w: &mut World, dt: f64) {
    w.t += dt;
    w.labour_tick(dt);
}

fn story_has(w: &World, key: &str) -> bool {
    let i = w.region.story.index("forge").unwrap();
    w.region.story.runs[i].keys.contains(key)
}

/// Drill one lump of a face with a hand that watches the needle.
fn mine(w: &mut World, eye: V3, face: &str) -> Value {
    let base = json!({"place": "camp", "spot": face});
    let look = ok(act(w, eye, &base, json!({"kind": "labour_look"})));
    let l = look["lumps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|l| l["gone"] == json!(false))
        .unwrap()
        .clone();
    let (mut power, mut last) = (1.0, 0.0);
    for _ in 0..1_500 {
        let v = ok(act(
            w,
            eye,
            &base,
            json!({"kind": "labour_drill", "u": l["u"], "v": l["v"], "power": power, "on": true}),
        ));
        if let Some(e) = v["events"].as_array().and_then(|e| e.first()) {
            return e.clone();
        }
        let e = v["energy"].as_f64().unwrap();
        let want = (v["green"][0].as_f64().unwrap() + v["green"][1].as_f64().unwrap()) * 0.5;
        power = (0.5 + (want - e) * 0.05 - (e - last) * 0.4_f64).clamp(0.0, 1.0);
        last = e;
        step(w, 0.05);
    }
    panic!("nothing came off");
}

fn with_drill(w: &mut World) {
    let id = w.thing_make("drill", json!({}), TLoc::Gone);
    w.thing_to_hand(&id).unwrap();
}

#[test]
fn four_chunks_come_off_the_vein_and_the_story_knows() {
    let mut w = World::new(1);
    let eye = at(&w, "camp", [-7.0, 1.7, -44.6]);
    stand(&mut w, eye);
    w.story_begin("forge").unwrap();
    let push = json!({"kind": "labour_drill", "place": "camp", "spot": "face_5",
        "u": 0, "v": 0, "on": true, "power": 1});
    let r = act(&mut w, eye, &push, json!({}));
    assert_eq!(r["ok"], false, "bare hands do not drill");
    with_drill(&mut w);
    for k in 0..4 {
        let e = mine(&mut w, eye, "face_5");
        let id = e["thing"].as_str().unwrap().to_string();
        let t = w.thing(&id).unwrap();
        assert_eq!(t.good.as_deref(), Some("ore_ti"));
        assert!((4_000..=9_900).contains(&t.g()), "{}", t.g());
        assert!((0..=1_000).contains(&t.quality.unwrap()));
        let pos = w.thing_pos(&t).unwrap();
        let l = w.places.get("camp").unwrap().frame.to_local(pos);
        assert!(
            l[1].abs() < 0.3 && l[2] > -45.9 && l[2] < -44.6,
            "it lies before the face: {l:?}"
        );
        let pick = json!({"kind": "labour_pick", "thing": id});
        ok(act(&mut w, eye, &pick, json!({})));
        assert_eq!(w.thing(&id).unwrap().loc, TLoc::Pack);
        let hand = w.thing_in_hand().unwrap();
        assert_eq!(hand.kind, "drill", "the drill stays in the hand");
        step(&mut w, 0.6);
        assert_eq!(story_has(&w, "chunks_ready"), k == 3);
    }
    // Far from the face nothing is drilled.
    let far = at(&w, "camp", [-7.0, 1.7, -40.0]);
    assert_eq!(act(&mut w, far, &push, json!({}))["ok"], false);
}

#[test]
fn a_drill_lies_near_the_faces_of_every_place() {
    let mut w = World::new(1);
    for _ in 0..20 {
        step(&mut w, 0.05);
    }
    let places: std::collections::BTreeSet<String> =
        w.spots_of("face").into_iter().map(|(p, _, _)| p).collect();
    assert!(places.len() >= 4, "{places:?}");
    for place in places {
        let faces: Vec<V3> = w
            .spots_of("face")
            .into_iter()
            .filter(|(p, _, _)| *p == place)
            .map(|(_, _, at)| at)
            .collect();
        let near = w
            .region
            .person
            .things
            .iter()
            .filter(|t| t.kind == "drill")
            .filter_map(|t| w.thing_pos(t))
            .map(|q| faces.iter().map(|f| dist(*f, q)).fold(f64::MAX, f64::min))
            .fold(f64::MAX, f64::min);
        assert!(
            near < 25.0,
            "{place}: the nearest drill is {near:.0} m away"
        );
    }
    // One on a stand is within the reach of who stands before it.
    let eye = at(&w, "icework", [-28.5, 1.7, -70.2]);
    stand(&mut w, eye);
    let id = w
        .region
        .person
        .things
        .iter()
        .find(|t| t.kind == "drill" && w.thing_pos(t).is_some_and(|q| dist(q, eye) < REACH))
        .map(|t| t.id.clone())
        .expect("a drill on the stand");
    ok(act(
        &mut w,
        eye,
        &json!({"kind": "thing_take", "thing": id}),
        json!({}),
    ));
    assert_eq!(w.thing_in_hand().unwrap().kind, "drill");
}

#[test]
fn a_box_under_the_vein_catches_the_chunk() {
    let mut w = World::new(1);
    let eye = at(&w, "camp", [-7.0, 1.7, -44.6]);
    stand(&mut w, eye);
    with_drill(&mut w);
    let base = json!({"kind": "labour_look", "place": "camp", "spot": "face_5"});
    let look = ok(act(&mut w, eye, &base, json!({})));
    let u = look["lumps"][0]["u"].as_f64().unwrap();
    let pos = at(&w, "camp", [-7.0 + u, 0.0, -45.5]);
    let b = w.thing_make("handbox", json!({}), TLoc::World { pos, yaw: 0.0 });
    let e = mine(&mut w, eye, "face_5");
    assert_eq!(e["box"], json!(b), "{e}");
    let id = e["thing"].as_str().unwrap();
    assert_eq!(w.thing(id).unwrap().loc, TLoc::Box { id: b });
}

#[test]
fn the_scale_pays_by_weight_and_quality_and_loses_no_gram() {
    let mut w = World::new(1);
    let eye = at(&w, "camp", [18.2, 1.7, -38.9]);
    stand(&mut w, eye);
    // The note's prices: iron and ice 2, copper and titanium 3, salt 7, a crystal 14.
    for (kind, good, g, pay) in [
        ("chunk", "ice", 9_000, 2),
        ("chunk", "ore_fe", 9_000, 2),
        ("chunk", "ore_cu", 9_000, 3),
        ("chunk", "ore_ti", 9_000, 3),
        ("chunk", "ore_li", 9_000, 7),
        ("crystal", "crystal", 2_000, 14),
    ] {
        assert_eq!(w.ore_pay(kind, good, g, 500), pay, "{good}");
        assert!(w.ore_pay(kind, good, g, 900) >= pay);
        assert!(w.ore_pay(kind, good, g, 100) <= pay);
    }
    w.labour_setup("story_forge", "scale").unwrap().unwrap();
    let before = grams(&w, "camp", "ore_li");
    let money = w.econ.accounts["player"];
    let base = json!({"place": "camp", "spot": "camp_intake"});
    let r = ok(act(
        &mut w,
        eye,
        &base,
        json!({"kind": "labour_weigh", "all": true}),
    ));
    assert_eq!(r["g"], 27_000);
    ok(act(&mut w, eye, &base, json!({"kind": "labour_unweigh"})));
    let r = ok(act(&mut w, eye, &base, json!({"kind": "labour_weigh"})));
    assert_eq!(r["n"], 3);
    let r = ok(act(&mut w, eye, &base, json!({"kind": "labour_sell"})));
    assert_eq!(grams(&w, "camp", "ore_li"), before + 27_000);
    let pay = r["pay"].as_i64().unwrap();
    assert!((22..=30).contains(&pay), "{r}");
    // The norm of 20 kg was active: it paid too, and the free ones know.
    assert_eq!(w.econ.accounts["player"], money + pay + 34);
    assert!(w.law_rep_of("free") > 0);
    assert_eq!(w.econ.money_sum(), 0);
}

/// A melt by a hand that holds the band; answers the seconds to the pour.
fn melt(w: &mut World, eye: V3, clean: bool) -> f64 {
    let base = json!({"kind": "labour_melt", "place": "smelter", "spot": "smelter_2"});
    ok(act(w, eye, &base, json!({"do": "start"})));
    let mut t = 0.0;
    loop {
        let f = w.region.labour.furnaces[1].clone();
        let to = 1_750.0;
        // The hand knows where the levers take the needle.
        let d = w.region.labour.data.melt.clone();
        let blow = if clean && f.melt > 0.5 { 0.9 } else { 0.0 };
        let dirt = f.dirt * f.melt;
        let hold = (to - d.base - d.flare * blow * dirt + d.chill * blow * (1.0 - dirt)) / d.span;
        let heat = if f.temp < to - 90.0 { 1.0 } else { hold };
        ok(act(
            w,
            eye,
            &base,
            json!({"do": "set", "heat": heat, "blow": blow}),
        ));
        step(w, 0.1);
        t += 0.1;
        let f = &w.region.labour.furnaces[1];
        if f.melt >= 0.99 && (!clean || f.dirt < 0.08) {
            break;
        }
        assert!(t < 120.0, "{f:?}");
    }
    // Two moulds: the lever is held, let go near the line, held again.
    for k in 0..2 {
        for _ in 0..400 {
            let f = &w.region.labour.furnaces[1];
            if f.state == "cool" || f.moulds[k].g > 5_000 {
                break;
            }
            ok(act(w, eye, &base, json!({"do": "tilt", "to": 1.0})));
            step(w, 0.05);
        }
        for _ in 0..40 {
            step(w, 0.05);
        }
    }
    t
}

#[test]
fn four_chunks_become_two_ingots_and_every_gram_is_somewhere() {
    for clean in [false, true] {
        let mut w = World::new(1);
        let eye = at(&w, "smelter", [0.4, 1.7, -27.8]);
        stand(&mut w, eye);
        w.labour_setup("story_forge", "furnace").unwrap().unwrap();
        let metal = grams(&w, "smelter", "alloy");
        let base = json!({"place": "smelter", "spot": "smelter_2"});
        for n in 1..=4 {
            let r = ok(act(&mut w, eye, &base, json!({"kind": "labour_load"})));
            assert_eq!(r["n"], n);
        }
        let r = act(&mut w, eye, &base, json!({"kind": "labour_load"}));
        assert_eq!(r["ok"], false);
        let t = melt(&mut w, eye, clean);
        let f = w.region.labour.furnaces[1].clone();
        assert_eq!(f.state, "cool", "{f:?}");
        println!("clean {clean}: {t:.0} s, {}", f.last);
        assert!(
            if clean {
                (25.0..75.0).contains(&t)
            } else {
                t < 40.0
            },
            "{t}"
        );
        let ingots: i64 = f.moulds.iter().map(|m| m.g).sum();
        let spilt = grams(&w, "smelter", "alloy") - metal;
        assert_eq!(
            ingots + f.rest_g + f.slag_g + spilt,
            36_000,
            "ore = ingots + rest + slag + spilt"
        );
        let share = f.last["share"].as_f64().unwrap();
        assert!(
            if clean {
                share > 0.53
            } else {
                (0.4..0.5).contains(&share)
            },
            "{share}"
        );
        // Hot ingots are not for the hand; grey ones are.
        for _ in 0..200 {
            step(&mut w, 0.1);
        }
        for k in 0..2 {
            let take = json!({"kind": "labour_melt", "do": "take", "i": k});
            let r = ok(act(&mut w, eye, &base, take));
            let t = w.thing(r["thing"].as_str().unwrap()).unwrap();
            assert_eq!(
                (t.kind.as_str(), t.good.as_deref()),
                ("ingot", Some("alloy"))
            );
            let q = t.quality.unwrap();
            assert!((0..=1_000).contains(&q));
            assert!(if clean { q > 600 } else { q < 600 }, "{q}");
            assert_eq!(t.module.unwrap()["by"], "player");
        }
        assert!(story_has(&w, "own_melt"));
        step(&mut w, 0.1);
        assert_eq!(w.region.labour.furnaces[1].state, "idle");
        assert_eq!(w.econ.money_sum(), 0);
    }
}

#[test]
fn a_shift_melt_moves_the_shops_grams_and_pays() {
    let mut w = World::new(1);
    let eye = at(&w, "smelter", [0.4, 1.7, -27.8]);
    stand(&mut w, eye);
    let sum = |w: &World| grams(w, "smelter", "ore_ti") + grams(w, "smelter", "alloy");
    let (before, money) = (sum(&w), w.econ.accounts["player"]);
    melt(&mut w, eye, true);
    let f = &w.region.labour.furnaces[1];
    assert_eq!(before - sum(&w), f.slag_g, "only the slag is gone");
    assert!(w.econ.accounts["player"] >= money + 14);
    assert_eq!(w.econ.money_sum(), 0);
    for _ in 0..400 {
        step(&mut w, 0.1);
    }
    assert_eq!(
        w.region.labour.furnaces[1].state, "idle",
        "the belt took it"
    );
}

#[test]
fn the_press_makes_six_parts_and_scrap_of_a_crooked_blank() {
    let mut w = World::new(1);
    let eye = at(&w, "works", [-13.0, 1.7, -44.0]);
    stand(&mut w, eye);
    w.labour_setup("story_forge", "press").unwrap().unwrap();
    let sum = |w: &World| {
        ["metal", "ore_cu", "parts"]
            .iter()
            .map(|g| grams(w, "works", g))
            .sum::<i64>()
    };
    let (before, money) = (sum(&w), w.econ.accounts["player"]);
    let base = json!({"kind": "labour_press", "place": "works", "spot": "works_press"});
    let both = json!({"do": "push", "left": true, "right": true});
    for n in 0..7 {
        ok(act(&mut w, eye, &base, json!({"do": "take"})));
        let crooked = json!({"do": "set", "off": 22.0, "skew": -9.0});
        ok(act(&mut w, eye, &base, crooked));
        if n > 0 {
            let fix = json!({"do": "move", "off": 2.0, "skew": 1.0});
            ok(act(&mut w, eye, &base, fix));
        }
        let r = act(&mut w, eye, &base, both.clone());
        assert_eq!(r["ok"], false, "not with an open guard");
        ok(act(&mut w, eye, &base, json!({"do": "guard", "on": true})));
        // One hand alone moves nothing.
        for _ in 0..20 {
            ok(act(&mut w, eye, &base, json!({"do": "push", "left": true})));
            step(&mut w, 0.05);
        }
        assert_eq!(w.region.labour.presses[0].phase, 0);
        for _ in 0..200 {
            if w.region.labour.presses[0].blank.is_none() {
                break;
            }
            ok(act(&mut w, eye, &base, both.clone()));
            step(&mut w, 0.05);
        }
        for _ in 0..30 {
            step(&mut w, 0.05);
        }
        assert!(!w.region.labour.presses[0].guard, "it opens after the blow");
    }
    let p = &w.region.labour.presses[0];
    assert_eq!((p.made, p.bad), (6, 1));
    // Metal and copper became parts and scrap; the copper stays in them.
    assert_eq!(before, sum(&w));
    assert_eq!(w.econ.accounts["player"], money + 6 * 3 + 26);
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_blank_comes_off_the_die_with_every_gram() {
    let mut w = World::new(1);
    let eye = at(&w, "works", [-13.0, 1.7, -44.0]);
    stand(&mut w, eye);
    w.labour_setup("story_forge", "press").unwrap().unwrap();
    let base = json!({"kind": "labour_press", "place": "works", "spot": "works_press"});
    ok(act(&mut w, eye, &base, json!({"do": "take"})));
    let g = w.thing_in_hand().unwrap().g();
    ok(act(
        &mut w,
        eye,
        &base,
        json!({"do": "set", "off": 20.0, "skew": 4.0}),
    ));
    assert!(w.thing_in_hand().is_none());
    ok(act(&mut w, eye, &base, json!({"do": "guard", "on": true})));
    let r = act(&mut w, eye, &base, json!({"do": "lift"}));
    assert_eq!(r["ok"], false, "not through the guard");
    ok(act(&mut w, eye, &base, json!({"do": "guard", "on": false})));
    ok(act(&mut w, eye, &base, json!({"do": "lift"})));
    let t = w.thing_in_hand().unwrap();
    assert_eq!((t.kind.as_str(), t.g()), ("blank", g));
    assert!(w.region.labour.presses[0].blank.is_none());
    let r = act(&mut w, eye, &base, json!({"do": "lift"}));
    assert_eq!(r["ok"], false, "the die is empty");
    ok(act(
        &mut w,
        eye,
        &base,
        json!({"do": "set", "off": 1.0, "skew": 0.0}),
    ));
}

#[test]
fn a_tray_is_filled_to_the_mark_and_six_make_a_rack() {
    let mut w = World::new(1);
    let shelf = at(&w, "farm", [-1.9, 1.7, -21.8]);
    let bench = at(&w, "farm", [6.0, 1.7, -18.9]);
    let rack = at(&w, "farm", [11.8, 1.7, -18.9]);
    stand(&mut w, bench);
    w.labour_setup("story_forge", "planter").unwrap().unwrap();
    let water = grams(&w, "farm", "water");
    let money = w.econ.accounts["player"];
    let base = json!({"kind": "labour_plant", "place": "farm", "spot": "farm_planter"});
    let mut used = 0;
    for n in 0..6 {
        // From the shelf, or from the cart at the post.
        let from = if n % 2 == 0 { shelf } else { bench };
        ok(act(&mut w, from, &base, json!({"do": "take"})));
        ok(act(&mut w, bench, &base, json!({"do": "bench"})));
        for _ in 0..200 {
            let r = ok(act(
                &mut w,
                bench,
                &base,
                json!({"do": "valve", "on": true}),
            ));
            if r["ml"].as_i64().unwrap() >= 1_800 {
                break;
            }
            step(&mut w, 0.05);
        }
        let r = ok(act(&mut w, bench, &base, json!({"do": "lift"})));
        used += r["ml"].as_i64().unwrap();
        let r = ok(act(&mut w, rack, &base, json!({"do": "rack"})));
        assert_eq!(r["good"], true, "{r}");
    }
    assert_eq!(grams(&w, "farm", "water"), water - used);
    assert_eq!(w.econ.accounts["player"], money + 6 * 3 + 24);
    let food = grams(&w, "farm", "food");
    for _ in 0..200 {
        step(&mut w, 1.0);
    }
    assert!(
        w.region.labour.planters[0]
            .slots
            .iter()
            .all(Option::is_none),
        "a new rack"
    );
    assert_eq!(grams(&w, "farm", "food"), food + used + 6 * 900);
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_dry_greenhouse_says_so_at_the_planting_post() {
    let mut w = World::new(1);
    let bench = at(&w, "farm", [8.7, 1.5, -19.6]);
    stand(&mut w, bench);
    w.labour_setup("story_forge", "planter").unwrap().unwrap();
    let base = json!({"kind": "labour_plant", "place": "farm", "spot": "farm_planter"});
    ok(act(&mut w, bench, &base, json!({"do": "take"})));
    ok(act(&mut w, bench, &base, json!({"do": "bench"})));
    // The last of the water goes elsewhere.
    let left = w.net_milli("farm", "water") as f64 / 1000.0;
    w.net_take("farm", "water", left, "a test").unwrap();
    w.region.labour.floor.remove("farm/water");
    let r = act(&mut w, bench, &base, json!({"do": "valve", "on": true}));
    assert_eq!(r["ok"], false, "{r}");
    assert!(r["reason"].as_str().unwrap().contains("кран сухой"), "{r}");
    // A tanker came: it pours again.
    w.net_give("farm", "water", 1.0, "a test");
    ok(act(
        &mut w,
        bench,
        &base,
        json!({"do": "valve", "on": true}),
    ));
    step(&mut w, 0.2);
    let r = ok(act(
        &mut w,
        bench,
        &base,
        json!({"do": "valve", "on": true}),
    ));
    assert!(r["ml"].as_i64().unwrap() > 0, "{r}");
}

#[test]
fn norms_are_taken_at_their_own_board() {
    let mut w = World::new(1);
    let camp = at(&w, "camp", [-12.4, 1.7, -13.4]);
    stand(&mut w, camp);
    let base = json!({"kind": "labour_job"});
    let r = act(&mut w, camp, &base, json!({"job": "smelter_melts"}));
    assert_eq!(r["ok"], false);
    ok(act(&mut w, camp, &base, json!({"job": "camp_salt"})));
    let r = act(&mut w, camp, &base, json!({"job": "camp_salt"}));
    assert_eq!(r["ok"], false);
    let v = w.labour_json();
    let j = v["jobs"]
        .as_array()
        .unwrap()
        .iter()
        .find(|j| j["id"] == "camp_salt")
        .unwrap();
    assert_eq!(
        (j["status"].as_str(), j["org"].as_str()),
        (Some("active"), Some("free"))
    );
    // The board and the band show what to do and give it up.
    let now = |v: &Value| {
        let s = v["steps"].as_array().unwrap();
        s.iter().position(|s| s["now"] == true)
    };
    assert_eq!(now(j), Some(0));
    assert_eq!(j["steps"][1]["text"], "Сдать на весы: 0,0 из 20 кг");
    let drop = j["drop"].clone();
    ok(act(&mut w, camp, &drop, json!({})));
    let v = w.labour_json();
    let j = &v["jobs"][0];
    assert_eq!(
        (j["id"].as_str(), j["status"].as_str()),
        (Some("camp_salt"), Some("open"))
    );
    assert!(j["steps"].as_array().unwrap().is_empty());
}
