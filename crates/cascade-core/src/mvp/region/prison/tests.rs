use super::super::super::World;
use super::super::super::math;
use super::super::super::terrain::MOON_CENTER;
use super::super::person::TLoc;
use super::*;

fn sys(w: &World, place: &str, l: V3) -> V3 {
    w.places.get(place).unwrap().frame.to_system(l)
}

/// Stand with the feet at a point of a place.
fn stand(w: &mut World, place: &str, feet: V3) -> V3 {
    let e = sys(w, place, [feet[0], feet[1] + EYE, feet[2]]);
    w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
    e
}

fn run(w: &mut World, seconds: f64) {
    let dt = 0.05;
    for _ in 0..(seconds / dt).round() as usize {
        w.t += dt;
        w.person_tick(dt);
        w.prison_tick(dt);
        w.story_tick(dt);
    }
}

fn act(w: &mut World, kind: &str, mut a: Value) -> Value {
    a["kind"] = json!(kind);
    a["actor_pos"] = json!(w.region.person.eyes.unwrap());
    w.act(&a)
}

/// Hold E for so many seconds.
fn hold(w: &mut World, what: &str, seconds: f64) -> Value {
    let mut r = Value::Null;
    for _ in 0..(seconds / 0.1).round() as usize {
        run(w, 0.1);
        r = act(w, "prison_hold", json!({"what": what}));
    }
    r
}

/// Until the pump is loud (or silent).
fn wait_pump(w: &mut World, loud: bool) {
    while w.region.prison.pump(w.t).0 != loud {
        run(w, 0.5);
    }
}

fn held() -> World {
    let mut w = World::new(1);
    stand(&mut w, "prison", [-33.3, -8.0, -42.0]);
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "cell"}));
    assert_eq!(r["ok"], true, "{r}");
    w
}

fn keys(w: &World) -> Vec<String> {
    let s = &w.region.story;
    s.runs[s.index("prison").unwrap()]
        .keys
        .iter()
        .cloned()
        .collect()
}

#[test]
fn a_guard_meets_behind_the_rear_door_who_comes_by_car() {
    let mut w = World::new(1);
    let xz = |w: &World, l: V3| w.region.geo.xz(sys(w, "prison", l));
    let (at, nose) = (xz(&w, [11.4, 0.0, 33.5]), xz(&w, [11.4, 0.0, 43.5]));
    let yaw = (at[0] - nose[0]).atan2(at[1] - nose[1]);
    let i = w.fleet_spawn("apc", "patrol", "garrison", at[0], at[1], yaw);
    w.region.fleet.cars[i].seats[2] = "player".into();
    w.region.fleet.player = Some((i, 2));
    stand(&mut w, "prison", [11.4, 0.6, 32.0]);
    w.prison_begin(480);
    run(&mut w, 8.0);
    let car = |w: &World| {
        let s = &w.region.prison;
        let g = &s.guards[s.guide.unwrap()];
        w.region.fleet.cars[i].to_local(sys(w, "prison", g.pos))
    };
    let g = car(&w);
    assert!(g[0].abs() < 0.8 && (g[2] - 5.6).abs() < 0.8, "{g:?}");
    // The one who is out has him before the eyes for a moment, then follows.
    w.fleet_player_out();
    let (o, e) = (&w.region.fleet.cars[i], [0.0, 0.0, 3.6]);
    let feet = w
        .places
        .get("prison")
        .unwrap()
        .frame
        .to_local(o.to_system(e));
    stand(&mut w, "prison", [feet[0], 0.0, feet[2]]);
    run(&mut w, 1.5);
    assert!(math::dist(car(&w), g) < 0.1, "he still waits");
    run(&mut w, 4.0);
    assert!(math::dist(car(&w), g) > 1.5, "he leads the way");
}

#[test]
fn a_guard_leads_from_the_gate_to_the_cell() {
    let mut w = World::new(1);
    stand(&mut w, "prison", [4.6, 0.0, 26.0]);
    let _ = w.story_begin("prison");
    let had = w
        .region
        .person
        .things
        .iter()
        .filter(|t| t.carried())
        .count();
    w.prison_begin(480);
    assert!(w.prison_holds());
    assert_eq!(w.region.prison.phase, Phase::Intake);
    // The things are in the locker; a bag and a mug are carried.
    let locked = w
        .region
        .person
        .things
        .iter()
        .filter(|t| matches!(&t.loc, TLoc::Locker { id, .. } if id == "intake_locker"))
        .count();
    assert_eq!(locked, had);
    // The time does not run on the way.
    run(&mut w, 10.0);
    assert_eq!(w.region.prison.left_s, 480.0);
    // Follow the guide: always five metres behind him.
    let mut steps = 0;
    while w.region.prison.phase == Phase::Intake && steps < 4000 {
        steps += 1;
        let i = w.region.prison.guide.unwrap();
        let g = w.region.prison.guards[i].pos;
        let me = w.prison_body().unwrap().1;
        let d = guards::flat(g, me);
        if d > 4.0 {
            let k = (3.0 * 0.1 / d).min(1.0);
            let q = [
                me[0] + (g[0] - me[0]) * k,
                me[1] + (g[1] - me[1]) * k,
                me[2] + (g[2] - me[2]) * k,
            ];
            stand(&mut w, "prison", q);
        }
        run(&mut w, 0.1);
    }
    assert_eq!(w.region.prison.phase, Phase::Held, "after {steps} steps");
    assert!(steps < 1500, "the way to the cell took {} s", steps / 10);
    assert!(keys(&w).contains(&"law_cell".to_string()));
    run(&mut w, 10.0);
    assert!((w.region.prison.left_s - 470.0).abs() < 0.2);
}

/// The hidden boxes are made of what the look draws (check-bodies.mjs): none
/// may stand where a guard walks and the one he leads comes after him.
#[test]
fn the_ways_of_the_guards_are_free_of_solids() {
    let w = World::new(1);
    let pl = w.places.get("prison").unwrap();
    let c = &w.region.prison.cfg;
    for [a, b] in &c.links {
        let (p, q) = (c.nodes[a], c.nodes[b]);
        let n = (guards::flat(p, q) / 0.1).ceil().max(1.0) as usize;
        for i in 0..=n {
            let k = i as f64 / n as f64;
            let at: V3 = std::array::from_fn(|j| p[j] + (q[j] - p[j]) * k);
            let hit = pl.solids.iter().find(|s| {
                let off = |j: usize| (s.min[j] - at[j]).max(at[j] - s.max[j]).max(0.0);
                s.kind != "stairs"
                    && off(0).hypot(off(2)) < 0.25
                    && s.min[1] < at[1] + 1.3
                    && s.max[1] > at[1] + 0.5
            });
            assert!(hit.is_none(), "{a} → {b} at {at:?}: {:?}", hit.unwrap().id);
        }
    }
}

#[test]
fn work_shortens_the_sentence_and_the_gate_opens() {
    let mut w = held();
    run(&mut w, 20.0);
    assert!((w.region.prison.left_s - 460.0).abs() < 0.2);
    w.prison_merit(60, "кусок руды");
    assert!((w.region.prison.left_s - 400.0).abs() < 0.2);
    assert_eq!(w.region.prison.merits, 60);
    // The air machine: from afar nothing, at hand twelve seconds of work.
    let r = act(&mut w, "prison_hold", json!({"what": "mend"}));
    assert_eq!(r["ok"], false, "{r}");
    stand(&mut w, "prison", [-24.4, -8.0, 12.9]);
    let r = hold(&mut w, "mend", 12.6);
    assert_eq!(w.region.prison.merits, 240, "{r}");
    let r = hold(&mut w, "mend", 0.2);
    assert_eq!(r["ok"], false, "it runs now: {r}");
    // The stall takes seconds; nobody else buys there.
    stand(&mut w, "prison", [-13.6, -8.0, -29.6]);
    let left = w.region.prison.left_s;
    let r = act(&mut w, "prison_kiosk", json!({"thing": "bottle"}));
    assert_eq!(r["ok"], true, "{r}");
    assert!((w.region.prison.left_s - left - 5.0).abs() < 1e-6);
    // The things only when the time is out.
    stand(&mut w, "prison", [-1.2, -8.0, -36.4]);
    let r = act(&mut w, "prison_things", json!({}));
    assert_eq!(r["ok"], false, "{r}");
    stand(&mut w, "prison", [-33.3, -8.0, -42.0]);
    let left = w.region.prison.left_s;
    run(&mut w, left + 0.5);
    assert_eq!(w.region.prison.phase, Phase::Served);
    assert!(!w.prison_holds());
    stand(&mut w, "prison", [-1.2, -8.0, -36.4]);
    let r = act(&mut w, "prison_things", json!({}));
    assert!(r["things"].as_u64().unwrap() >= 4, "{r}");
    assert_eq!(w.region.person.back().unwrap().name, "Рюкзак 32 л");
    assert_eq!(w.region.person.air_max_s, 2_700.0);
    stand(&mut w, "prison", [16.0, 0.0, -12.0]);
    run(&mut w, 0.2);
    assert_eq!(w.region.prison.phase, Phase::None);
    assert!(keys(&w).contains(&"law_free".to_string()));
    // A rover stands at the gate, free to take.
    let i = w.region.prison.free_car.unwrap();
    let c = &w.region.fleet.cars[i];
    assert!(c.rented && !c.locked && !c.hidden);
    let l = w.places.get("prison").unwrap().frame.to_local(c.pos);
    assert!(
        (l[0] + 9.5).abs() < 0.1 && (l[2] - 63.0).abs() < 0.1,
        "{l:?}"
    );
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn the_way_out_goes_hand_by_hand() {
    let mut w = held();
    // Nothing of the way from the cell.
    for what in ["screw", "lever"] {
        let r = act(&mut w, "prison_hold", json!({"what": what}));
        assert_eq!(r["ok"], false, "{what}: {r}");
    }
    // The old convict wants something for his word.
    stand(&mut w, "prison", [-38.8, -8.0, -42.4]);
    let r = act(&mut w, "prison_give", json!({"npc": "convict_5"}));
    assert_eq!(r["ok"], false, "{r}");
    let id = w.thing_make("cup", json!({"ml": 300}), TLoc::Hand);
    let r = act(&mut w, "prison_give", json!({"npc": "convict_5"}));
    assert_eq!(r["hint"], true, "{r}");
    assert_eq!(w.thing(&id).unwrap().ml, 0);
    // The grate only while the pump is loud.
    stand(&mut w, "prison", [-45.0, -8.0, -39.1]);
    wait_pump(&mut w, false);
    let r = hold(&mut w, "screw", 1.0);
    assert_eq!(r["ok"], false, "{r}");
    wait_pump(&mut w, true);
    let t0 = w.t;
    while !w.region.prison.grate_open && w.t - t0 < 19.0 {
        hold(&mut w, "screw", 0.1);
    }
    assert!(w.region.prison.grate_open, "in one loud time");
    assert!(w.t - t0 > 13.0, "not faster than the hands: {}", w.t - t0);
    assert!(keys(&w).contains(&"law_grate".to_string()));
    // The old airlock: the lever, five seconds; behind it no air.
    stand(&mut w, "prison", [-62.0, -13.0, -35.6]);
    run(&mut w, 0.2);
    let shut = |w: &World| {
        w.region
            .prison
            .doors
            .iter()
            .any(|d| d.id == "old_lock_out" && !d.open)
    };
    stand(&mut w, "prison", [-62.5, -13.0, -35.2]);
    run(&mut w, 0.2);
    assert!(shut(&w));
    hold(&mut w, "lever", 5.3);
    assert!(w.region.prison.lock_open);
    run(&mut w, 0.2);
    assert!(!shut(&w));
    stand(&mut w, "prison", [-63.0, -13.0, -20.0]);
    run(&mut w, 0.2);
    let air = w.region.person.air_s;
    let left = w.region.prison.left_s;
    run(&mut w, 30.0);
    assert!((air - w.region.person.air_s - 30.0).abs() < 0.2);
    assert_eq!(w.region.prison.left_s, left, "who left does not serve");
    // The sentence is not served in the haulage hall either.
    assert_eq!(w.region.prison.phase, Phase::Held);
}

#[test]
fn a_guard_sees_in_his_cone_and_leads_back() {
    let mut w = held();
    let i = w
        .region
        .prison
        .guards
        .iter()
        .position(|g| g.id == "guard_haulage")
        .unwrap();
    // His circle comes back to the same place.
    let g = w.region.prison.guards[i].clone();
    let (a, _, _) = g.round(3.0);
    let (b, _, _) = g.round(51.0);
    assert!(dist(a, b) < 1e-6);
    // Behind a cart nobody is seen; in the middle of his way everybody.
    stand(&mut w, "prison", [5.4, -13.0, 35.6]);
    run(&mut w, 0.1);
    assert_eq!(w.region.prison.phase, Phase::Held);
    let card = w
        .region
        .person
        .things
        .iter()
        .find(|t| t.kind == "keycard")
        .unwrap()
        .id
        .clone();
    w.thing_move(&card, TLoc::Belt { slot: 0 });
    let left = w.region.prison.left_s;
    stand(&mut w, "prison", [9.0, -13.0, 30.0]);
    run(&mut w, 30.0);
    assert_eq!(w.region.prison.phase, Phase::Escort);
    assert_eq!(w.region.prison.caught, 1);
    assert!((w.region.prison.left_s - left - 180.0).abs() < 1.0);
    assert!(!w.prison_card(), "the card lies on the desk again");
    // At the cell's door he serves again; the second time costs nothing.
    stand(&mut w, "prison", [-20.0, -8.0, -38.1]);
    run(&mut w, 0.2);
    assert_eq!(w.region.prison.phase, Phase::Escort);
    stand(&mut w, "prison", [-31.6, -8.0, -38.1]);
    run(&mut w, 0.2);
    assert_eq!(w.region.prison.phase, Phase::Held);
    let left = w.region.prison.left_s;
    w.prison_caught(i);
    assert_eq!(w.region.prison.caught, 2);
    assert!((w.region.prison.left_s - left).abs() < 1e-9);
    // From everywhere there is a way to the cell.
    for p in [
        [9.0, -13.0, 30.0],
        [26.0, -3.4, 0.0],
        [-16.0, 0.0, 28.0],
        [30.0, 0.0, 10.0],
    ] {
        let way = w.region.prison.way(p, "cell");
        assert!(way.len() > 5, "{p:?}: {way:?}");
        assert!(dist(way[way.len() - 1], [-33.3, -8.0, -41.6]) < 1e-9);
    }
}

#[test]
fn out_of_the_walls_a_chase_and_the_register_comes_clean() {
    let mut w = World::new(1);
    stand(&mut w, "prison", [25.0, 0.0, -13.0]);
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "yard"}));
    assert_eq!(r["ok"], true, "{r}");
    assert!(w.prison_card());
    let rust = w.law_rep_of("rust");
    // The rovers' doors open to the card.
    stand(&mut w, "prison", [-14.0, 0.0, 28.0]);
    run(&mut w, 0.1);
    let i = w.fleet_index("v_rover3").unwrap();
    assert!(!w.region.fleet.cars[i].locked);
    stand(&mut w, "prison", [0.0, 0.0, 70.0]);
    run(&mut w, 0.1);
    assert_eq!(w.region.prison.phase, Phase::Escaped);
    assert!(keys(&w).contains(&"law_out".to_string()));
    assert_eq!(w.law_rep_of("rust"), rust + 150);
    // Far away the trail goes cold.
    let far = sys(&w, "stash", [0.0, 1.7, 20.0]);
    w.set_person(&[far[0], far[1], far[2], 0.0, 0.0, 0.0, 0.0]);
    let mut t = 0;
    while !keys(&w).contains(&"law_away".to_string()) && t < 120 {
        run(&mut w, 1.0);
        t += 1;
    }
    assert!(keys(&w).contains(&"law_away".to_string()), "{t} s");
    // The register: no key, no hack; the band is held until it is done.
    let feet = [-6.2, 0.0, -18.2];
    stand(&mut w, "stash", feet);
    let records = w.prison_records();
    assert!(!records.is_empty());
    let first = records[0].0.clone();
    let r = act(&mut w, "prison_hack", json!({"id": first}));
    assert_eq!(r["ok"], false, "{r}");
    let _ = w.thing_make("chip", Value::Null, TLoc::Belt { slot: 1 });
    for (id, _) in records {
        let t0 = w.t;
        let r = act(&mut w, "prison_hack", json!({"id": id}));
        assert_eq!(r["ok"], true, "{r}");
        while w.prison_records().iter().any(|r| r.0 == id) && w.t - t0 < 60.0 {
            let band = w.hack_json()["band"][0].as_f64().unwrap_or(0.5);
            act(&mut w, "prison_hack", json!({"knob": band}));
            run(&mut w, 0.1);
        }
        let took = w.t - t0;
        assert!((8.5..14.0).contains(&took), "{id}: {took} s");
    }
    assert!(keys(&w).contains(&"law_clean".to_string()));
    assert_eq!(w.region.prison.phase, Phase::None);
    // The things wait at the gate.
    stand(&mut w, "prison", [-18.2, 0.0, 40.4]);
    let r = act(&mut w, "prison_things", json!({}));
    assert!(r["things"].as_u64().unwrap() >= 3, "{r}");
    assert_eq!(w.econ.money_sum(), 0);
}

/// One's own things stay behind the intake's door until the time is out.
#[test]
fn the_intake_keeps_the_things_until_the_time_is_out() {
    let mut w = held();
    let mine = |t: &super::super::person::Thing| matches!(&t.loc, TLoc::Locker { id, .. } if id == "intake_locker");
    let list = &w.region.person.things;
    let id = list.iter().find(|t| mine(t)).unwrap().id.clone();
    stand(&mut w, "prison", [-2.4, -8.0, -37.0]);
    let r = act(&mut w, "thing_take", json!({"thing": id}));
    assert_eq!(r["ok"], false, "{r}");
    assert!(r["reason"].as_str().unwrap().contains("срок"), "{r}");
    stand(&mut w, "prison", [-20.0, -8.0, -38.1]);
    w.region.prison.left_s = 0.05;
    run(&mut w, 0.2);
    assert_eq!(w.region.prison.phase, Phase::Served);
    stand(&mut w, "prison", [-2.4, -8.0, -37.0]);
    let r = act(&mut w, "prison_things", json!({}));
    assert!(r["things"].as_u64().unwrap_or(0) >= 3, "{r}");
}

/// The searchlight goes by in less than a second: long enough to find who
/// stands in its way; the middle of the yard it never touches.
#[test]
fn the_searchlight_finds_who_stands_in_its_way() {
    let most = |at: V3| {
        let mut w = held();
        stand(&mut w, "prison", at);
        w.t = 13.0;
        let mut top = 0.0_f64;
        for _ in 0..80 {
            run(&mut w, 0.1);
            top = top.max(w.region.prison.light_m);
        }
        top
    };
    assert!(most([13.2, 0.0, -4.2]) >= 1.0, "in the way");
    assert!(most([-15.6, 0.0, 18.0]) >= 1.0, "under the tower's parapet");
    assert_eq!(most([-4.0, 0.0, 18.0]), 0.0, "in the middle of the yard");
}

/// Who follows the beam crosses the yard in the dark, at a walk and at a run:
/// from the hut into the middle, then to the rovers.
#[test]
fn the_yard_is_crossed_behind_the_beam() {
    for speed in [2.4, 4.6] {
        let mut w = held();
        let mut at = [25.3, 0.0, -13.4]; // the hut's door: inside it the lamp does not look
        stand(&mut w, "prison", at);
        let mut top = 0.0_f64;
        for (gone, way) in [
            (
                [12.0, -2.0],
                vec![[22.4, -13.4], [10.0, -6.0], [-4.0, 18.0]],
            ),
            ([-18.0, 26.0], vec![[-13.6, 24.0]]),
        ] {
            for _ in 0..200 {
                let c = w.region.prison.light(w.t);
                if (c[0] - gone[0]).hypot(c[1] - gone[1]) < 4.0 {
                    break;
                }
                run(&mut w, 0.1);
                top = top.max(w.region.prison.light_m);
            }
            for p in way {
                loop {
                    let d = [p[0] - at[0], p[1] - at[2]];
                    let l = d[0].hypot(d[1]);
                    if l < 0.3 {
                        break;
                    }
                    let k = (speed * 0.1 / l).min(1.0);
                    at = [at[0] + d[0] * k, 0.0, at[2] + d[1] * k];
                    stand(&mut w, "prison", at);
                    run(&mut w, 0.1);
                    top = top.max(w.region.prison.light_m);
                }
            }
        }
        assert!(top < 0.6, "{speed} m/s: lit to {top:.2}");
        assert!(w.region.prison.alarm.is_none());
    }
}

/// Who walks off on the way to the cell is a runaway at once, with a chase;
/// the story does not count it for the way out.
#[test]
fn who_leaves_the_guide_is_chased() {
    let mut w = World::new(1);
    stand(&mut w, "prison", [4.6, 0.0, 26.0]);
    let _ = w.story_begin("prison");
    w.prison_begin(480);
    run(&mut w, 1.0);
    assert_eq!(w.region.prison.phase, Phase::Intake);
    stand(&mut w, "prison", [2.3, 0.0, 62.0]);
    run(&mut w, 0.2);
    assert_eq!(w.region.prison.phase, Phase::Escaped);
    assert!(!keys(&w).contains(&"law_out".to_string()));
    run(&mut w, 6.0);
    let cars = w.chase_json()["cars"].as_array().map_or(0, Vec::len);
    assert!(cars > 0, "{}", w.chase_json());
}

/// A new sentence begins where the body is put, not where the last start of
/// the debugger left it: old eyes over the wall are no escape.
#[test]
fn a_sentence_does_not_begin_with_an_escape() {
    let mut w = World::new(1);
    stand(&mut w, "prison", [0.0, 0.0, 70.0]);
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "cell"}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 0.3);
    assert_eq!(w.region.prison.phase, Phase::Held);
    stand(&mut w, "prison", [-33.3, -8.0, -42.0]);
    run(&mut w, 0.3);
    assert_eq!(w.region.prison.phase, Phase::Held);
    stand(&mut w, "prison", [0.0, 0.0, 70.0]);
    run(&mut w, 0.1);
    assert_eq!(w.region.prison.phase, Phase::Escaped);
}

/// The chase over the plain, the player's lights on or off, at a point of the
/// prison's own axis. Returns the world and the player's vehicle.
fn chase(lit: bool) -> (World, usize) {
    let mut w = World::new(1);
    stand(&mut w, "prison", [-14.0, 0.0, 28.0]);
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "chase"}));
    assert_eq!(r["ok"], true, "{r}");
    let me = w.fleet_index("v_rover3").unwrap();
    w.region.fleet.player = Some((me, 0));
    w.region.fleet.cars[me].lights = lit;
    (w, me)
}

/// The player's vehicle stands on the ground at `z` metres before the gate.
fn drive(w: &mut World, me: usize, z: f64) {
    let at = w.region.geo.xz(sys(w, "prison", [2.0, 0.0, z]));
    w.fleet_place(me, at[0], at[1], 0.0);
    let p = w.region.fleet.cars[me].pos;
    let e = math::mad(p, math::norm(math::sub(p, MOON_CENTER)), 1.7);
    w.set_person(&[e[0], e[1], e[2], 2.0, 0.0, 0.0, 0.0]);
}

/// A dark vehicle that keeps ahead is lost, and not at once.
#[test]
fn the_dark_ends_the_chase() {
    let (mut w, me) = chase(false);
    let (mut z, mut t) = (62.0, 0.0);
    while !keys(&w).contains(&"law_away".to_string()) && t < 150.0 {
        w.t += 0.05;
        t += 0.05;
        w.vehicle_tick(0.05);
        // Straight on over the plain, never more than 230 m ahead.
        let gap = w.chase_json()["dist"].as_f64().unwrap_or(9_999.0);
        if gap < 230.0 || z < 330.0 {
            z += 16.9 * 0.05;
        }
        drive(&mut w, me, z);
        w.prison_tick(0.05);
    }
    assert!((30.0..90.0).contains(&t), "in the dark: {t} s, {z} m");
}

/// Lights are seen from afar, a dark vehicle only from near; a long way from
/// the prison the guards turn round even when they see.
#[test]
fn lights_are_seen_from_afar_and_the_leash_ends_it() {
    let (mut w, me) = chase(true);
    let cfg = w.region.prison.cfg.chase.clone();
    let (a, b) = (
        sys(&w, "prison", [-100.0, 0.3, 130.0]),
        sys(&w, "prison", [100.0, 1.7, 130.0]),
    );
    assert!(w.prison_sees(a, b, cfg.see_m), "lights at 200 m");
    assert!(!w.prison_sees(a, b, cfg.dark_m), "a dark one at 200 m");
    let mut away = None;
    for (z, seconds) in [(300.0, 26.0), (cfg.leash_m + 20.0, 2.0)] {
        for _ in 0..(seconds / 0.05) as usize {
            w.t += 0.05;
            drive(&mut w, me, z);
            // They stay 90 m behind, whatever the ground is.
            let chase = w.region.prison.chase.as_ref();
            for i in chase.map(|c| c.cars.clone()).unwrap_or_default() {
                let at = w.region.geo.xz(sys(&w, "prison", [2.0, 0.0, z - 90.0]));
                w.fleet_place(i, at[0], at[1], 0.0);
            }
            w.prison_tick(0.05);
            if away.is_none() && keys(&w).contains(&"law_away".to_string()) {
                away = Some(z);
            }
        }
    }
    assert_eq!(away, Some(cfg.leash_m + 20.0));
}

/// Cells and galleries lie under the yard: what is put on the slab stays on
/// it, the stairs stay open.
#[test]
fn the_yard_carries_what_stands_over_the_cells() {
    let w = held();
    let place = |p: V3| w.places.get("prison").unwrap().frame.to_local(p);
    for id in ["v_rover3", "v_rover4"] {
        let l = place(w.region.fleet.cars[w.fleet_index(id).unwrap()].pos);
        assert!(l[1].abs() < 0.3, "{id}: {l:?}");
    }
    let under = |l: V3| place(w.surface_under(sys(&w, "prison", l), 0.3).pos)[1];
    assert!(under([-20.0, 0.5, 20.0]).abs() < 0.2);
    assert!((under([-33.3, -7.9, -42.0]) + 8.0).abs() < 0.05);
    assert!(under([24.0, -0.5, -39.8]) < -1.0);
}

mod caught;
mod day;
