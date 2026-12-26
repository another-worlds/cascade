//! A capture at every step of the way out: what is shut, what is kept, and
//! that the next step never leads to a door that is shut.
use super::*;

/// The story's step now, as the wristband reads it: (id, words, target).
fn step(w: &World) -> (String, String, Value) {
    let s = w.story_json();
    let list = s["list"].as_array().unwrap();
    let p = list.iter().find(|x| x["id"] == "prison").unwrap();
    let st = p["steps"].as_array().unwrap();
    let st = st.iter().find(|x| x["now"] == true).unwrap();
    assert!(
        st["at"].is_array(),
        "a mark without a point: {} {}",
        st["text"],
        st["target"]
    );
    (
        st["id"].as_str().unwrap().into(),
        st["text"].as_str().unwrap().into(),
        st["target"].clone(),
    )
}

fn start(stage: &str, feet: V3) -> World {
    let mut w = World::new(1);
    stand(&mut w, "prison", feet);
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "story_prison", "stage": stage}));
    assert_eq!(r["ok"], true, "{r}");
    stand(&mut w, "prison", feet);
    run(&mut w, 0.2);
    w
}

fn guard(w: &World, id: &str) -> usize {
    let s = &w.region.prison;
    s.guards.iter().position(|g| g.id == id).unwrap()
}

#[test]
fn the_next_step_is_true_in_every_room() {
    let mut w = held();
    run(&mut w, 0.2);
    // Nobody has told of the way: the desk and the story's own words.
    let (id, _, to) = step(&w);
    assert_eq!(
        (id.as_str(), &to["terminal"]),
        ("choice", &json!("prison_desk"))
    );
    w.region.prison.hinted = true;
    let (_, text, to) = step(&w);
    assert_eq!(to["spot"], "prison_grate");
    assert!(text.contains("3 винта"), "{text}");
    w.region.prison.screws = vec![1.0; 3];
    w.region.prison.off = 1.0;
    w.region.prison.grate_open = true;
    w.story_done("law_grate");
    // From the crawl to the yard: the feet, the card, the mark, a word of it.
    let rooms: [(V3, bool, &str, &str); 9] = [
        ([-44.6, -8.0, -39.1], false, "prison_grate", "лаз"),
        // On all fours: the eyes are low.
        ([-53.0, -8.6, -39.1], false, "old_lever", "воздух"),
        ([-62.5, -13.0, -38.4], false, "old_lever", "воздух"),
        ([-63.0, -13.0, -20.0], false, "haulage_door", "выработку"),
        ([9.0, -13.0, 36.4], false, "office_desk", "пропуск"),
        ([26.0, -8.0, 15.0], false, "office_desk", "пропуск"),
        ([26.0, -3.4, 0.0], false, "office_desk", "пропуск"),
        ([26.0, -3.4, 0.0], true, "hut_door", "двор"),
        ([26.0, 0.0, -13.4], true, "hut_door", "двор"),
    ];
    for (feet, card, spot, word) in rooms {
        if card && !w.prison_card() {
            w.prison_find_card();
        }
        // Nobody stops who only looks from room to room here.
        for g in w.region.prison.guards.iter_mut() {
            g.meter = 0.0;
        }
        stand(&mut w, "prison", feet);
        run(&mut w, 0.05);
        assert_eq!(w.region.prison.phase, Phase::Held, "{feet:?}");
        let (_, text, to) = step(&w);
        assert_eq!(to["spot"], *spot, "{feet:?}: {text}");
        assert!(text.contains(word), "{feet:?}: {text}");
    }
    w.region.prison.lock_open = true;
    stand(&mut w, "prison", [-62.5, -13.0, -35.6]);
    run(&mut w, 0.05);
    assert_eq!(step(&w).2["spot"], "haulage_door");
    stand(&mut w, "prison", [10.0, 0.0, 34.0]);
    run(&mut w, 0.05);
    let (_, text, to) = step(&w);
    assert!(to["car"].is_string(), "{text}: {to}");
}

#[test]
fn the_old_lock_can_be_passed_a_second_time() {
    let open = |w: &World, id: &str| w.region.prison.doors.iter().any(|d| d.id == id && d.open);
    let mut w = start("tunnel", [-63.0, -13.0, -22.0]);
    run(&mut w, 0.2);
    // While the runner is in the workings the chamber is empty: no way back.
    stand(&mut w, "prison", [-62.5, -13.0, -35.6]);
    run(&mut w, 0.2);
    assert!(w.region.prison.lock_open && !open(&w, "old_lock_in"));
    assert!(open(&w, "old_lock_out"));
    // A capture in the haulage hall; then he goes down the well once more.
    stand(&mut w, "prison", [9.0, -13.0, 30.0]);
    run(&mut w, 0.1);
    let i = guard(&w, "guard_haulage");
    w.prison_caught(i);
    run(&mut w, 0.1);
    assert!(!w.region.prison.lock_open);
    w.region.prison.phase = Phase::Held;
    stand(&mut w, "prison", [-62.5, -13.0, -38.4]);
    run(&mut w, 0.2);
    assert_eq!(step(&w).2["spot"], "old_lever");
    assert!(open(&w, "old_lock_in"), "the inner door lets him in again");
    stand(&mut w, "prison", [-62.5, -13.0, -35.2]);
    run(&mut w, 0.2);
    assert!(!open(&w, "old_lock_out"));
    hold(&mut w, "lever", 5.3);
    run(&mut w, 0.2);
    assert!(open(&w, "old_lock_out"));
    assert_eq!(step(&w).2["spot"], "haulage_door");
}

#[test]
fn a_capture_shuts_the_way_and_the_story_goes_back() {
    // In the haulage hall, in the office, in the yard: by who is there.
    for (feet, by) in [
        ([9.0, -13.0, 30.0], "guard_haulage"),
        ([26.0, -3.4, 0.0], "guard_haulage"),
        ([10.0, 0.0, 10.0], "guard_yard"),
        ([20.0, 0.0, -30.0], "guard_gate"),
    ] {
        let mut w = start("tunnel", [-63.0, -13.0, -22.0]);
        assert_eq!(step(&w).0, "tunnel");
        w.prison_find_card();
        stand(&mut w, "prison", feet);
        run(&mut w, 0.05);
        let i = guard(&w, by);
        let left = w.region.prison.left_s;
        w.prison_caught(i);
        run(&mut w, 0.1);
        // After the guard, on foot; the mark goes with him.
        assert_eq!(w.region.prison.phase, Phase::Escort, "{feet:?}");
        let (id, text, to) = step(&w);
        assert_eq!(
            (id.as_str(), &to["label"]),
            ("choice", &json!("Караульный"))
        );
        assert!(text.starts_with("Вернуться"), "{text}");
        // Shut: the grate, with a screw more, and the old lock; the card is on
        // its desk. Kept: the knowledge, what the bag holds.
        let s = &w.region.prison;
        assert_eq!(
            (s.screws.len(), s.grate_open, s.lock_open),
            (4, false, false)
        );
        assert!((s.left_s - left - 180.0).abs() < 1.0);
        assert!(s.hinted && !w.prison_card());
        assert_eq!(w.region.law.status, "prison");
        let said = w.region.story.says.last().unwrap()["text"].to_string();
        assert!(said.contains("Изъято: пропуск"), "{said}");
        assert!(
            w.region
                .person
                .things
                .iter()
                .any(|t| t.kind == "cup" && t.carried())
        );
        // At the cell: the grate again, four screws, and it can be done in one
        // loud time of the pump.
        stand(&mut w, "prison", [-32.0, -8.0, -38.1]);
        run(&mut w, 0.1);
        assert_eq!(w.region.prison.phase, Phase::Held);
        let (id, text, to) = step(&w);
        assert_eq!(
            (id.as_str(), &to["spot"]),
            ("choice", &json!("prison_grate"))
        );
        assert!(text.contains("4 винта"), "{text}");
        wait_pump(&mut w, false);
        wait_pump(&mut w, true);
        stand(&mut w, "prison", [-45.0, -8.0, -39.1]);
        let t0 = w.t;
        while !w.region.prison.grate_open && w.t - t0 < 19.5 {
            hold(&mut w, "screw", 0.1);
        }
        assert!(w.region.prison.grate_open, "{:?}", w.region.prison.screws);
        run(&mut w, 0.1);
        assert_eq!(step(&w).0, "tunnel");
        assert_eq!(w.econ.money_sum(), 0);
    }
}

#[test]
fn the_debuggers_start_after_a_capture_is_the_same_as_a_capture() {
    let card = |w: &World| {
        let list = w.region.person.things.iter();
        list.filter(|t| t.kind == "keycard")
            .map(|t| t.loc.clone())
            .collect::<Vec<_>>()
    };
    let home = card(&start("office", [26.0, -3.4, 3.4]));
    assert_eq!(home.len(), 1);
    let mut w = start("caught", [-33.4, -8.0, -43.0]);
    let s = &w.region.prison;
    assert_eq!(
        (s.phase, s.tries, s.screws.len(), s.grate_open, s.lock_open),
        (Phase::Held, 1, 4, false, false)
    );
    let (id, text, to) = step(&w);
    assert_eq!(
        (id.as_str(), &to["spot"]),
        ("choice", &json!("prison_grate"))
    );
    assert!(text.contains("4 винта"), "{text}");
    assert_eq!(card(&w), home, "the card lies on its desk");
    // The next start stands as if nothing had been.
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "office"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.region.prison.tries, 0);
    assert_eq!(card(&w), home);
}

#[test]
fn a_death_on_the_way_out_ends_in_the_cell() {
    let mut w = start("tunnel", [-63.0, -13.0, -22.0]);
    let left = w.region.prison.left_s;
    let at = w.region.person.eyes.unwrap();
    w.hurt_player("вакуум", 1_000, at);
    let bed = w.facts.iter().rfind(|f| f.kind == "death").unwrap();
    assert_eq!(bed.data["bed"]["place"], "prison", "{}", bed.data);
    let s = &w.region.prison;
    assert_eq!((s.phase, s.caught, s.grate_open), (Phase::Held, 1, false));
    assert!((s.left_s - left - 180.0).abs() < 1.0);
    stand(&mut w, "prison", [-34.1, -8.0, -44.2]);
    run(&mut w, 0.2);
    let (id, _, to) = step(&w);
    assert_eq!(
        (id.as_str(), &to["spot"]),
        ("choice", &json!("prison_grate"))
    );
    // A death at work costs nothing: nobody ran.
    stand(&mut w, "prison", [-27.0, -8.0, 0.0]);
    run(&mut w, 0.1);
    let at = w.region.person.eyes.unwrap();
    w.hurt_player("вакуум", 1_000, at);
    assert_eq!(w.region.prison.caught, 1);
}

#[test]
fn a_death_with_the_rovers_behind_ends_in_the_cell_too() {
    for (chased, place) in [(true, "prison"), (false, "hostel")] {
        let (mut w, me) = chase(true);
        drive(&mut w, me, 90.0);
        run(&mut w, 8.0);
        assert_eq!(w.region.prison.phase, Phase::Escaped);
        if !chased {
            w.region.prison.chase = None;
        }
        let at = w.region.person.eyes.unwrap();
        w.hurt_player("удар", 1_000, at);
        let bed = w.facts.iter().rfind(|f| f.kind == "death").unwrap();
        assert_eq!(bed.data["bed"]["place"], place, "{}", bed.data);
        assert_eq!(w.prison_holds(), chased);
        assert!(w.region.prison.chase.is_none());
        run(&mut w, 0.2);
        // Free, the next step is the register; held, the grate.
        let want = if chased { "prison_grate" } else { "stash_box" };
        if chased {
            stand(&mut w, "prison", [-34.1, -8.0, -44.2]);
            run(&mut w, 0.2);
        }
        assert_eq!(step(&w).2["spot"], want);
    }
}

#[test]
fn who_gives_up_on_the_road_is_a_prisoner_again() {
    let (mut w, me) = chase(true);
    drive(&mut w, me, 90.0);
    run(&mut w, 14.0);
    assert_eq!(w.region.law.status, "escaped");
    let c = w.region.prison.chase.clone().expect("a chase");
    let car = c.cars[0];
    // In the yard, out of their rover: the officer of the gate takes over.
    w.region.prison.chase.as_mut().unwrap().ride = Some(car);
    w.region.fleet.player = None;
    let at = w.region.geo.xz(sys(&w, "prison", [4.6, 0.0, 29.0]));
    w.fleet_place(car, at[0], at[1], 0.0);
    stand(&mut w, "prison", [6.0, 0.0, 29.0]);
    run(&mut w, 0.2);
    assert_eq!(w.region.prison.phase, Phase::Escort);
    assert_eq!(w.region.law.status, "prison", "nobody else looks for them");
    let (id, _, to) = step(&w);
    assert_eq!(
        (id.as_str(), &to["label"]),
        ("choice", &json!("Караульный"))
    );
}

#[test]
fn a_guard_looks_into_the_showers_after_a_first_try() {
    let look = |tries: u32, x: f64| {
        let mut w = held();
        w.region.prison.tries = tries;
        w.region.prison.grate_shut();
        stand(&mut w, "prison", [-41.0, -8.0, -36.0]);
        wait_pump(&mut w, false);
        wait_pump(&mut w, true);
        stand(&mut w, "prison", [x, -8.0, -39.1]);
        // Through the noise and the first seconds of the silence.
        run(&mut w, 23.5);
        let i = guard(&w, "guard_corridor");
        let g = &w.region.prison.guards[i];
        (w.region.prison.phase, g.pos[0], w.region.prison.caught)
    };
    // The first time nobody comes.
    let (phase, x, _) = look(0, -45.0);
    assert_eq!(phase, Phase::Held);
    assert!(x > -36.0, "{x}");
    // Then he stands in the door: at the grate one is caught, two steps aside not.
    assert_eq!(look(1, -45.0).0, Phase::Escort);
    let (phase, x, _) = look(1, -41.0);
    assert_eq!(phase, Phase::Held);
    assert!(x < -36.0, "{x}");
}

#[test]
fn who_runs_from_the_one_who_leads_is_chased_again() {
    let mut w = start("tunnel", [-63.0, -13.0, -22.0]);
    stand(&mut w, "prison", [10.0, 0.0, 10.0]);
    run(&mut w, 0.05);
    let i = guard(&w, "guard_yard");
    w.region.prison.guards[i].pos = [11.0, 0.0, 10.0];
    w.prison_caught(i);
    run(&mut w, 1.0);
    assert_eq!(w.region.prison.phase, Phase::Escort);
    stand(&mut w, "prison", [-30.0, 0.0, 10.0]);
    run(&mut w, 2.5);
    assert_eq!(w.region.prison.phase, Phase::Held);
    assert_eq!(w.region.prison.guards[i].duty, Duty::Chase);
    assert_eq!(w.region.prison.caught, 1, "not caught yet");
}

#[test]
fn a_second_term_begins_with_what_was_learnt() {
    let mut w = start("stash", [2.0, 0.0, 70.0]);
    assert_eq!(w.region.prison.phase, Phase::Escaped);
    assert_eq!(step(&w).0, "clean");
    // The register's keys that lie in the stash.
    let keys = |w: &World| -> Vec<String> {
        let home = sys(w, "stash", [0.0, 0.0, 0.0]);
        let near = |l: &TLoc| matches!(l, TLoc::World { pos, .. } if dist(*pos, home) < 60.0);
        let list = w.region.person.things.iter();
        list.filter(|t| t.kind == "chip" && near(&t.loc))
            .map(|t| t.id.clone())
            .collect()
    };
    assert_eq!(keys(&w).len(), 1);
    // A key from the box, then the patrol: a new term.
    let chip = keys(&w)[0].clone();
    w.thing_move(&chip, TLoc::Pack);
    w.prison_begin(900);
    assert_eq!(step(&w).0, "cell");
    assert_eq!(keys(&w), [chip], "the key lies in the box again");
    let s = &w.region.prison;
    assert_eq!((s.phase, s.screws.len(), s.caught), (Phase::Intake, 4, 0));
    assert!(s.hinted && s.note && !s.lock_open);
    stand(&mut w, "prison", [-32.0, -8.0, -38.1]);
    run(&mut w, 0.2);
    let (id, text, _) = step(&w);
    assert_eq!(id, "choice");
    assert!(text.contains("4 винта"), "{text}");
    assert_eq!(w.econ.money_sum(), 0);
}

/// Who has put a thing of one's own into the work bag has it when the bag is
/// handed in, at the gate and by the debugger; the bag left on the road stays.
#[test]
fn the_work_bag_takes_nothing_of_ones_own_with_it() {
    let has = |w: &World, id: &str| w.thing(id).is_some_and(|t| t.carried());
    let bag = |w: &World| w.region.prison.kit[0].clone();
    let mut w = held();
    let mine = w.thing_make("wrench", Value::Null, TLoc::Pack);
    let work = bag(&w);
    w.region.prison.left_s = 0.05;
    run(&mut w, 0.2);
    stand(&mut w, "prison", [-2.4, -8.0, -37.0]);
    let r = act(&mut w, "prison_things", json!({}));
    assert_eq!(r["ok"], true, "{r}");
    assert!(w.thing(&work).is_none(), "the bag is handed in");
    assert!(has(&w, &mine), "{:?}", w.thing(&mine));

    let mut w = held();
    let mine = w.thing_make("wrench", Value::Null, TLoc::Pack);
    let work = bag(&w);
    w.prison_forget();
    assert!(w.thing(&work).is_none());
    assert!(has(&w, &mine), "{:?}", w.thing(&mine));

    let mut w = held();
    let mine = w.thing_make("wrench", Value::Null, TLoc::Pack);
    let work = bag(&w);
    let pos = sys(&w, "stash", [0.0, 0.1, 30.0]);
    w.thing_move(&work, TLoc::World { pos, yaw: 0.0 });
    w.prison_forget();
    assert!(
        w.thing(&work).is_some(),
        "what lies on the road stays there"
    );
    assert_eq!(w.thing(&mine).unwrap().loc, TLoc::Box { id: work });
}

/// The key of the register was left on the way: the step leads to it, and to
/// the box again as soon as it lies there.
#[test]
fn the_step_leads_to_the_key_wherever_it_lies() {
    let mut w = start("stash", [0.0, 0.0, 70.0]);
    let keys: Vec<String> = (w.region.person.things.iter())
        .filter(|t| t.kind == "chip")
        .map(|t| t.id.clone())
        .collect();
    let at = sys(&w, "prison", [0.0, 0.1, 150.0]);
    for id in &keys {
        w.thing_move(id, TLoc::World { pos: at, yaw: 0.0 });
    }
    let (_, text, to) = step(&w);
    assert!(text.contains("там, где он остался"), "{text}");
    assert_eq!(to["label"], "Ключ реестра");
    let c = w.region.prison.cfg.clone();
    let home = w.spot(&c.stash.place, &c.stash.keys).unwrap().1;
    w.thing_move(
        &keys[0],
        TLoc::World {
            pos: home,
            yaw: 0.0,
        },
    );
    let (_, text, to) = step(&w);
    assert!(text.contains("в ящике схрона"), "{text}");
    assert_eq!(to["spot"], json!(c.stash.keys));
}
