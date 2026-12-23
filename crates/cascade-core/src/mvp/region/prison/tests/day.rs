//! The meal, the count, the guard who looks away, the wrench under the counter.
use super::super::guards::flat;
use super::*;

const LUKIN: &str = "guard_corridor";

fn man(w: &World) -> &Guard {
    let s = &w.region.prison;
    s.guards.iter().find(|g| g.id == LUKIN).unwrap()
}

fn day(w: &World) -> Value {
    w.prison_json()["day"].clone()
}

/// Until the term's clock says that this goes on (or that it is over).
fn until(w: &mut World, what: &str) {
    for _ in 0..4000 {
        if day(w)["now"] == what {
            return;
        }
        run(w, 0.1);
    }
    panic!("no {what} in 400 s");
}

/// Let the guard come from the mess or go to it; he passes the wall between
/// the corridor and the mess only at its door.
fn walk(w: &mut World, seconds: f64) {
    for _ in 0..(seconds / 0.1) as usize {
        run(w, 0.1);
        let p = man(w).pos;
        let wall = p[2] > -36.6 && p[2] < -36.0;
        assert!(
            !wall || (p[0] + 24.0).abs() < 1.2,
            "through the wall: {p:?}"
        );
    }
}

#[test]
fn a_meal_gives_one_pack_and_the_guard_eats_too() {
    let mut w = held();
    let line = [-34.6, -8.0, -28.9];
    stand(&mut w, "prison", line);
    let r = act(&mut w, "prison_meal", json!({}));
    assert_eq!(r["ok"], false, "before the meal the line is empty: {r}");
    until(&mut w, "meal");
    assert!(w.facts.iter().any(|f| f.kind == "prison_day"));
    stand(&mut w, "prison", [-24.0, -8.0, -33.0]);
    let r = act(&mut w, "prison_meal", json!({}));
    assert!(r["reason"].as_str().unwrap().contains("далеко"), "{r}");
    stand(&mut w, "prison", line);
    let r = act(&mut w, "prison_meal", json!({}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.thing_in_hand().unwrap().kind, "ration");
    let r = act(&mut w, "prison_meal", json!({}));
    assert_eq!(r["ok"], false, "one pack for each: {r}");
    walk(&mut w, 40.0);
    let at = w.region.prison.cfg.nodes["mess_line"];
    assert!(flat(man(&w).pos, at) < 0.4, "{:?}", man(&w).pos);
    // Over: he is on his round again, out by the door.
    until(&mut w, "");
    walk(&mut w, 40.0);
    let g = man(&w);
    assert!(g.duty == Duty::Post && (g.pos[2] + 38.1).abs() < 0.2);
}

#[test]
fn a_pack_of_food_turns_a_guards_eyes_away() {
    let mut w = held();
    w.region.prison.tries = 1;
    w.region.prison.grate_shut();
    // Beside him, wherever his round has brought him.
    let beside = |w: &mut World| {
        let p = man(w).pos;
        stand(w, "prison", [p[0] + 1.0, -8.0, -38.1]);
    };
    beside(&mut w);
    run(&mut w, 0.1);
    let r = act(&mut w, "prison_talk", json!({"npc": LUKIN}));
    assert_eq!(r["who"], "Рядовой Лукин", "{r}");
    let r = act(&mut w, "prison_give", json!({"npc": LUKIN}));
    assert_eq!(r["ok"], false, "empty hands: {r}");
    let id = w.thing_make("bottle", Value::Null, TLoc::Hand);
    let r = act(&mut w, "prison_give", json!({"npc": LUKIN}));
    assert_eq!(r["ok"], false, "not for water: {r}");
    w.thing_gone(&id, "test");
    w.thing_make("ration", Value::Null, TLoc::Hand);
    let r = act(&mut w, "prison_give", json!({"npc": LUKIN}));
    assert_eq!(r["ok"], true, "{r}");
    assert!(w.thing_in_hand().is_none(), "the pack is his now");
    assert!(w.region.prison.hinted, "he tells what he knows");
    // The whole of the next silence at the grate: nobody comes.
    stand(&mut w, "prison", [-44.6, -8.0, -39.1]);
    let peek = w.prison_json()["peek"].clone();
    assert!(peek["off_s"].as_f64().unwrap() > 100.0, "{peek}");
    walk(&mut w, 100.0);
    assert_eq!(w.region.prison.phase, Phase::Held, "he saw nobody");
    // That is over, and so is the meal after it: he looks in again.
    run(&mut w, 140.0);
    assert_eq!(
        w.region.prison.phase,
        Phase::Escort,
        "he does his duty again"
    );
}

#[test]
fn who_stands_still_for_the_count_gets_seconds_off() {
    let mut w = held();
    stand(&mut w, "prison", [-20.0, -8.0, -37.2]);
    until(&mut w, "count");
    let left = w.region.prison.left_s;
    // Who walks up and down is not counted.
    for i in 0..30 {
        stand(&mut w, "prison", [-20.0 + f64::from(i % 2), -8.0, -37.2]);
        run(&mut w, 0.3);
    }
    assert!(w.region.prison.left_s > left - 10.0);
    let (left, merits) = (w.region.prison.left_s, w.region.prison.merits);
    run(&mut w, 5.0);
    assert_eq!(w.region.prison.merits, merits + 20);
    assert!((w.region.prison.left_s - (left - 25.0)).abs() < 0.2);
    assert_eq!(day(&w)["counted"], true);
    run(&mut w, 10.0);
    assert_eq!(w.region.prison.merits, merits + 20, "once a count");
}

#[test]
fn the_stall_sells_a_wrench_to_those_who_know_what_for() {
    let mut w = held();
    stand(&mut w, "prison", [-14.6, -8.0, -27.8]);
    let r = act(&mut w, "prison_under", json!({}));
    assert_eq!(r["ok"], false, "he does not know the player yet: {r}");
    w.region.prison.hinted = true;
    let left = w.region.prison.left_s;
    let r = act(&mut w, "prison_under", json!({}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.region.prison.left_s, left + 90.0);
    assert_eq!(w.thing_in_hand().unwrap().kind, "wrench");
    let r = act(&mut w, "prison_under", json!({}));
    assert_eq!(r["ok"], false, "one is enough: {r}");
    // Three screws in half the time.
    stand(&mut w, "prison", [-44.6, -8.0, -39.1]);
    wait_pump(&mut w, false);
    wait_pump(&mut w, true);
    let r = hold(&mut w, "screw", 6.6);
    assert_eq!(r["left"], 0, "{r}");
    // A capture takes it.
    w.prison_taken();
    assert!(
        w.region
            .person
            .things
            .iter()
            .all(|t| t.kind != "wrench" || !t.carried())
    );
}
