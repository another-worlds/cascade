//! The law's rules: what is seen, what is reported, what it costs, and the
//! ride that ends at the prison's gate.
use super::super::super::World;
use super::super::super::math::{V3, dist, mad, norm, sub};
use super::super::super::places::Solid;
use super::super::super::terrain::MOON_CENTER;
use super::{FARM_CAR, LOOK};
use serde_json::{Value, json};

/// The eyes of a person who stands at a point of a place.
fn eyes(w: &World, place: &str, l: V3) -> V3 {
    let f = &w.places.get(place).unwrap().frame;
    f.to_system([l[0], l[1] + 1.65, l[2]])
}

fn stand(w: &mut World, p: V3) {
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}

/// Run the law (and the vehicles) for some seconds.
fn run(w: &mut World, s: f64) {
    let dt = 1.0 / 30.0;
    for _ in 0..(s / dt).round() as usize {
        w.t += dt;
        w.vehicle_tick(dt);
        w.law_tick(dt);
    }
}

fn act(w: &mut World, a: Value) -> Value {
    w.act(&a)
}

fn kinds(w: &World, kind: &str) -> usize {
    w.facts.iter().filter(|f| f.kind == kind).count()
}

/// In the farm's yard, ten metres before the loader's eyes.
const YARD: V3 = [14.0, 0.16, 27.0];

fn thief(w: &mut World, l: V3) {
    let p = eyes(w, "farm", l);
    stand(w, p);
    w.law_tick(1.0 / 30.0);
    w.law_crime("theft", "farm", p, "взят чужой ящик");
}

#[test]
fn a_deed_that_is_seen_becomes_a_record_and_costs_a_good_name() {
    let mut w = World::new(205);
    thief(&mut w, YARD);
    assert_eq!(kinds(&w, "crime_seen"), 0, "half a second first");
    run(&mut w, 1.0);
    assert_eq!(kinds(&w, "crime_seen"), 1);
    let j = w.law_json();
    assert_eq!(j["report"]["witness"], "Бен Ортега", "{j}");
    assert!(j["report"]["left_s"].as_f64().unwrap() > 9.0);
    assert!(w.law_records().is_empty(), "no report, no record");
    run(&mut w, 13.0);
    let r = &w.region.law.records[0];
    assert_eq!((r.level, r.fine, r.status.as_str()), (1, 30, "open"));
    assert_eq!((r.org.as_str(), r.place.as_str()), ("kupol", "farm"));
    assert_eq!(w.law_rep_of("kupol"), -30);
    // The garrison hears of it, the raiders like it a little.
    assert_eq!(w.law_rep_of("garrison"), -9);
    assert_eq!(w.law_rep_of("rust"), -200 + 4);
    assert_eq!(w.region.law.status, "free", "a small one calls nobody");
}

#[test]
fn a_wall_the_dark_and_the_back_hide_a_deed() {
    // Behind the row of the farm's buildings.
    let mut w = World::new(205);
    thief(&mut w, [25.0, 0.0, -30.0]);
    run(&mut w, 5.0);
    assert_eq!(kinds(&w, "crime_seen"), 0);
    assert_eq!(kinds(&w, "crime_unseen"), 1);
    // A wall between the two in the yard.
    let mut w = World::new(205);
    let i = w.places.index("farm").unwrap();
    w.places.list[i].1.solids.push(Solid {
        id: "test".into(),
        kind: "wall".into(),
        min: [18.0, 0.0, 20.0],
        max: [18.4, 4.0, 36.0],
    });
    thief(&mut w, YARD);
    run(&mut w, 5.0);
    assert_eq!(kinds(&w, "crime_seen"), 0, "no eyes through a wall");
    // In the dark of the open ground 20 m is too far, 8 m is not.
    let mut w = World::new(205);
    w.region.law.lamps = Some(Vec::new());
    // Night: high walls round the farm keep the low sun away.
    let i = w.places.index("farm").unwrap();
    for (min, max) in [
        ([-90.0, 0.0, 78.0], [90.0, 300.0, 79.0]),
        ([-90.0, 0.0, -80.0], [90.0, 300.0, -79.0]),
        ([-90.0, 0.0, -80.0], [-89.0, 300.0, 79.0]),
        ([89.0, 0.0, -80.0], [90.0, 300.0, 79.0]),
    ] {
        w.places.list[i].1.solids.push(Solid {
            id: "night".into(),
            kind: "wall".into(),
            min,
            max,
        });
    }
    let p = eyes(&w, "farm", [5.0, 0.0, 27.0]);
    stand(&mut w, p);
    assert!(!w.law_lit(p), "the sun is behind the wall");
    thief(&mut w, [5.0, 0.0, 27.0]);
    run(&mut w, 5.0);
    assert_eq!(kinds(&w, "crime_seen"), 0);
    thief(&mut w, [17.5, 0.0, 27.0]);
    run(&mut w, 1.0);
    assert_eq!(kinds(&w, "crime_seen"), 1);
    // His own lamp gives him away as the light does.
    let mut w = World::new(205);
    w.region.law.lamps = Some(Vec::new());
    w.region.person.lamp = true;
    let p = eyes(&w, "farm", [5.0, 0.0, 27.0]);
    assert!(w.law_lit(p));
}

#[test]
fn a_report_is_stopped_by_money_a_threat_or_out_of_sight() {
    // Away behind the houses before the face is known.
    let mut w = World::new(205);
    thief(&mut w, YARD);
    run(&mut w, 1.0);
    let p = eyes(&w, "farm", [25.0, 0.0, -30.0]);
    stand(&mut w, p);
    run(&mut w, 14.0);
    assert_eq!(kinds(&w, "report_lost"), 1);
    assert!(w.law_records().is_empty());
    // Hush money: one and a half of the fine, to the farm's own.
    let mut w = World::new(205);
    thief(&mut w, YARD);
    run(&mut w, 4.0);
    let far = eyes(&w, "farm", YARD);
    let r = act(
        &mut w,
        json!({"kind": "law_talk", "how": "pay", "actor_pos": far}),
    );
    assert_eq!(r["ok"], false, "within arm's reach only: {r}");
    let near = eyes(&w, "farm", [23.0, 0.16, 28.0]);
    stand(&mut w, near);
    let r = act(
        &mut w,
        json!({"kind": "law_talk", "how": "pay", "actor_pos": near}),
    );
    assert_eq!(r["credits"], 45, "{r}");
    run(&mut w, 14.0);
    assert!(w.law_records().is_empty());
    assert_eq!(w.econ.accounts["player"], 200 - 45);
    assert_eq!(w.econ.money_sum(), 0);
    // A threat needs a weapon and costs the name.
    let mut w = World::new(205);
    thief(&mut w, YARD);
    run(&mut w, 4.0);
    let at = eyes(&w, "farm", [21.0, 0.16, 28.0]);
    stand(&mut w, at);
    let r = act(
        &mut w,
        json!({"kind": "law_talk", "how": "threat", "actor_pos": at}),
    );
    assert_eq!(r["ok"], false, "{r}");
    let r = act(
        &mut w,
        json!({"kind": "law_talk", "how": "threat", "armed": true, "actor_pos": at}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.law_rep_of("kupol"), -30);
    run(&mut w, 14.0);
    assert!(w.law_records().is_empty());
}

#[test]
fn without_a_link_a_report_goes_nowhere() {
    let mut w = World::new(205);
    w.region.law.relay_off = 1.0e6;
    thief(&mut w, YARD);
    run(&mut w, 15.0);
    assert_eq!(kinds(&w, "crime_seen"), 1);
    assert_eq!(kinds(&w, "report_lost"), 1);
    assert!(w.law_records().is_empty());
    // The garrison has a link of its own.
    let p = w.region.geo.point(&w.terrain, 650.0, 5250.0, 1.6);
    assert!(w.law_link(p));
}

#[test]
fn a_fine_doubles_once_and_money_closes_it() {
    let mut w = World::new(205);
    let p = eyes(&w, "farm", YARD);
    stand(&mut w, p);
    let id = w.law_record("theft", "kupol", "ящик", p, "Бен Ортега", None);
    assert_eq!(w.law_level(), 1);
    w.t += 901.0;
    run(&mut w, 0.5);
    let r = &w.region.law.records[0];
    assert_eq!((r.fine, r.level, r.status.as_str()), (60, 2, "late"));
    assert_eq!(w.region.law.status, "wanted");
    w.t += 2_000.0;
    run(&mut w, 0.5);
    assert_eq!(w.region.law.records[0].fine, 60, "only once");
    let r = act(&mut w, json!({"kind": "law_pay", "record": id}));
    assert_eq!(r["credits"], 60, "{r}");
    assert_eq!(w.econ.accounts["n:settlement"], 60);
    assert_eq!(w.econ.money_sum(), 0);
    assert_eq!(w.region.law.status, "free", "nobody looks for them now");
    let r = act(&mut w, json!({"kind": "law_pay"}));
    assert_eq!(r["ok"], false);
}

#[test]
fn three_small_ones_are_a_second_level_and_never_a_third() {
    let mut w = World::new(205);
    let p = eyes(&w, "farm", YARD);
    stand(&mut w, p);
    for (n, want) in [(1, 1), (2, 1), (3, 2), (4, 2), (9, 2)] {
        while w.region.law.records.len() < n {
            w.law_record("trespass", "garrison", "зона", p, "пост", None);
        }
        assert_eq!(w.law_level(), want, "{n} records");
    }
    w.law_record("murder", "garrison", "убит боец", p, "пост", None);
    assert_eq!(w.law_level(), 3);
    assert_eq!(w.region.law.data.crimes["murder"].fine, 0);
    let r = act(&mut w, json!({"kind": "law_pay"}));
    assert!(r["ok"] == true || r["reason"].as_str().unwrap().contains("кр"));
    assert_eq!(w.law_level(), 3, "a killing is not paid off");
}

#[test]
fn reputation_has_bounds_ranks_and_friends() {
    let mut w = World::new(205);
    assert_eq!(w.law_rank(0), "чужой");
    assert_eq!(w.law_price_k("kupol"), 1.0);
    w.law_rep("kupol", 60, "дело");
    assert_eq!(w.law_rep_of("kupol"), 60);
    assert_eq!(w.law_rep_of("garrison"), 18);
    assert_eq!(w.law_rep_of("rust"), -209);
    assert_eq!(w.law_price_k("kupol"), 0.95);
    for _ in 0..40 {
        w.law_rep("kupol", 90, "дела");
    }
    assert_eq!(w.law_rep_of("kupol"), 1000);
    assert!(w.law_rep_of("rust") >= -1000);
    w.law_rep("kupol", -5000, "беда");
    assert_eq!(w.law_rep_of("kupol"), -1000);
    assert!(w.law_refuses("kupol").is_some());
    assert!(w.law_price_k("kupol") > 1.2);
    assert!(kinds(&w, "rank") >= 2);
}

/// The rover of the farm: into it, seen by the loader.
fn stolen_rover(w: &mut World) -> usize {
    let r = act(
        w,
        json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "start"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let i = w.fleet_index(FARM_CAR).unwrap();
    let door = w.region.fleet.cars[i].to_system([-1.7, 1.6, -0.1]);
    stand(w, door);
    run(w, 0.3);
    let r = act(
        w,
        json!({"kind": "vehicle_enter", "car": FARM_CAR, "seat": 0, "actor_pos": door}),
    );
    assert_eq!(r["ok"], true, "{r}");
    i
}

#[test]
fn a_car_theft_calls_the_patrol_and_ends_at_the_prisons_gate() {
    let mut w = World::new(205);
    let rover = stolen_rover(&mut w);
    run(&mut w, 1.5);
    let j = w.law_json();
    assert_eq!(j["report"]["others"], 1, "two of the farm saw it: {j}");
    assert_eq!(j["said"]["who"], j["report"]["witness"], "one voice: {j}");
    run(&mut w, 12.5);
    let l = &w.region.law;
    assert_eq!((l.level, l.status.as_str()), (2, "wanted"));
    assert_eq!(l.patrol.state, "call");
    assert!(w.story_active("prison"));
    let car = l.patrol.cars[0];
    let from = w.region.fleet.cars[car].pos;
    let me = w.region.fleet.cars[rover].pos;
    assert!(dist(from, me) > 400.0, "they come from afar");
    // They come by road, see the player and order to stop.
    let mut t = 0.0;
    while w.region.law.patrol.state == "call" && t < 160.0 {
        run(&mut w, 0.5);
        t += 0.5;
        let (xz, _) = w.fleet_at(car);
        let (_, _, side) = w.region.roads.nearest(xz[0], xz[1]).unwrap();
        assert!(side.abs() < 60.0, "beside the road by {side:.0} m");
    }
    assert_eq!(w.region.law.patrol.state, "order", "after {t} s");
    let r = act(&mut w, json!({"kind": "law_surrender"}));
    assert_eq!(r["ok"], true, "{r}");
    // Out of the rover, the officer comes and cuffs.
    let mut t = 0.0;
    while w.region.law.patrol.state == "arrest" && t < 60.0 {
        run(&mut w, 0.5);
        t += 0.5;
        if w.region.fleet.player.is_none() {
            let p = w.region.fleet.cars[rover].to_system([-1.9, 1.6, 0.0]);
            stand(&mut w, p);
        }
    }
    assert_eq!(w.region.law.patrol.state, "board", "after {t} s");
    assert_eq!(w.region.law.sentence_s, 360, "480 s less a quarter");
    assert!(w.region.person.things.iter().all(|t| !t.carried()));
    // Led to the rear door, they get in; the ride is by road and real.
    let door = w.law_door().unwrap();
    let up = norm(sub(door, MOON_CENTER));
    stand(&mut w, mad(door, up, 1.65));
    run(&mut w, 0.5);
    let r = act(&mut w, json!({"kind": "vehicle_leave"}));
    assert_eq!(r["reason"], "дверь заперта: вы задержаны", "{r}");
    // The page puts them in at once; without it the officer does, after 4 s.
    run(&mut w, 4.0);
    assert_eq!(w.region.law.status, "transport");
    assert_eq!(w.region.fleet.player, Some((car, 2)));
    let r = act(&mut w, json!({"kind": "vehicle_leave"}));
    assert_eq!(r["ok"], false, "the door is locked: {r}");
    let mut t = 0.0;
    let mut was = w.region.fleet.cars[car].pos;
    let mut far: f64 = 0.0;
    while w.region.law.status == "transport" && t < 240.0 {
        // The page tells where the rider's eyes are, once a frame.
        for _ in 0..15 {
            let e = w.region.fleet.cars[car].to_system([0.55, 1.6, 1.4]);
            w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 2.0]);
            run(&mut w, 1.0 / 30.0);
        }
        t += 0.5;
        let now = w.region.fleet.cars[car].pos;
        far = far.max(dist(was, now));
        was = now;
    }
    assert_eq!(w.region.law.status, "prison", "after {t} s");
    assert!((90.0..180.0).contains(&t), "the ride took {t} s");
    assert!(
        far < 25.0,
        "no jump on the way: {far:.1} m in half a second"
    );
    // In the yard, inside the walls, the rear door toward the prison.
    let f = w.places.get("prison").unwrap().frame.clone();
    let c = &w.region.fleet.cars[car];
    let (at, look) = (f.to_local(c.pos), f.dir_to_local(c.fwd()));
    assert!(
        (at[0] - 11.4).abs() < 2.0 && (at[2] - 33.5).abs() < 3.0,
        "{at:?}"
    );
    assert!(look[2] > 0.9, "{look:?}");
    // The player gets out; the patrol goes home by the gate, not through a wall.
    w.fleet_player_out();
    let p = eyes(&w, "prison", [11.4, 0.0, 28.0]);
    stand(&mut w, p);
    let (mut t, mut out) = (0.0, false);
    while t < 60.0 && !out {
        run(&mut w, 0.1);
        t += 0.1;
        let at = f.to_local(w.region.fleet.cars[car].pos);
        if (at[2] - 49.4).abs() < 1.5 {
            assert!(at[0].abs() < 5.6, "through the gate's post: {at:?}");
        }
        out = at[2] > 64.0;
    }
    assert!(out, "the patrol is still in the yard after {t:.0} s");
    assert_eq!(kinds(&w, "delivered"), 1);
    assert!(w.region.fleet.cars[car].locked, "nobody gets back in");
    let said = |f: &&crate::mvp::FactRec| {
        f.kind == "message" && matches!(f.data["who"].as_str(), Some("Сержант Рид" | "Рядовой Чен"))
    };
    assert_eq!(w.facts.iter().filter(said).count(), 3, "the officers spoke");
}

#[test]
fn who_drives_on_is_shot_at_the_wheels_and_who_hides_is_lost() {
    let mut w = World::new(205);
    let rover = stolen_rover(&mut w);
    run(&mut w, 14.0);
    // The rover goes round the yard by itself so that it "drives on".
    let mut t = 0.0;
    while w.region.law.patrol.state != "chase" && t < 200.0 {
        let c = &mut w.region.fleet.cars[rover];
        c.v = 3.0;
        c.still = 0.0;
        w.region.law.patrol.still = 0.0;
        run(&mut w, 1.0 / 30.0);
        w.region.fleet.cars[rover].v = 3.0;
        t += 1.0 / 30.0;
    }
    assert_eq!(w.region.law.patrol.state, "chase", "after {t:.0} s");
    let l = &w.region.law;
    assert!(l.records.iter().any(|r| r.kind == "resist"));
    let mut t = 0.0;
    while w.region.fleet.cars[rover].part("wheel_rl") > 60 && t < 60.0 {
        w.region.fleet.cars[rover].v = 3.0;
        w.region.law.patrol.still = 0.0;
        run(&mut w, 1.0 / 30.0);
        w.region.fleet.cars[rover].v = 3.0;
        t += 1.0 / 30.0;
    }
    assert!(w.region.fleet.cars[rover].part("wheel_rl") <= 66);
    assert!(kinds(&w, "patrol_shot") >= 2, "the first one is a warning");
    // Out of the rover and far away in the open: they look and give up.
    w.fleet_player_out();
    let p = w.region.geo.point(&w.terrain, -3_900.0, 200.0, 1.65);
    stand(&mut w, p);
    let mut t = 0.0;
    while w.region.law.patrol.state != "leave" && t < 200.0 {
        run(&mut w, 0.5);
        t += 0.5;
    }
    assert_eq!(kinds(&w, "patrol_lost"), 1, "after {t} s");
    assert_eq!(w.region.law.status, "wanted", "the record stays");
    assert_eq!(w.law_records().len(), 2);
}

#[test]
fn who_flees_across_the_open_ground_is_caught_up_and_stopped() {
    let mut w = World::new(205);
    let rover = stolen_rover(&mut w);
    run(&mut w, 14.0);
    let mut t = 0.0;
    while w.region.law.patrol.state != "order" && t < 200.0 {
        run(&mut w, 0.5);
        t += 0.5;
    }
    // The throttle is held to the end: past them and away over the plain.
    let mut t = 0.0;
    let mut stopped = None;
    while t < 150.0 {
        w.region.fleet.drive.throttle = 1.0;
        let e = w.region.fleet.cars[rover].to_system([-0.5, 1.5, 0.0]);
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 2.0]);
        run(&mut w, 1.0 / 30.0);
        t += 1.0 / 30.0;
        if w.region.law.status == "arrest" {
            stopped = Some(t);
            break;
        }
    }
    let c = &w.region.fleet.cars[rover];
    let l = &w.region.law;
    let at = (l.patrol.state.clone(), l.patrol.dist.round(), c.v.round());
    assert!(kinds(&w, "patrol_shot") > 8, "{at:?} {:?}", c.parts);
    assert!(stopped.is_some(), "{at:?} {:?}", c.parts);
    assert!(l.records.iter().any(|r| r.kind == "resist"));
}

#[test]
fn who_is_far_behind_leaves_the_shot_to_the_other() {
    let mut w = World::new(205);
    let rover = stolen_rover(&mut w);
    run(&mut w, 14.0);
    let mut t = 0.0;
    let flee = |w: &mut World| {
        w.region.fleet.drive.throttle = 1.0;
        let e = w.region.fleet.cars[rover].to_system([-0.5, 1.5, 0.0]);
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 2.0]);
        run(w, 1.0 / 30.0);
    };
    while w.region.law.patrol.state != "chase" && t < 200.0 {
        // He waits for them, then drives off when he is told to stop.
        if w.region.law.patrol.state == "order" {
            flee(&mut w);
            t += 1.0 / 30.0;
        } else {
            run(&mut w, 0.5);
            t += 0.5;
        }
    }
    assert_eq!(w.region.law.patrol.state, "chase", "after {t:.0} s");
    // The first car of the two is 300 m behind, the second one 25 m.
    let two = w.region.law.patrol.cars.clone();
    let c = &w.region.fleet.cars[rover];
    let back = |m: f64| w.region.geo.xz(c.to_system([0.0, 0.0, m]));
    let (far, near) = (back(300.0), back(25.0));
    let yaw = (near[0] - far[0]).atan2(far[1] - near[1]);
    w.fleet_place(two[0], far[0], far[1], yaw);
    w.fleet_place(two[1], near[0], near[1], yaw);
    let had = kinds(&w, "patrol_shot");
    for _ in 0..150 {
        flee(&mut w);
    }
    let id = &w.region.fleet.cars[two[1]].id;
    let shot = |f: &&crate::mvp::FactRec| f.kind == "patrol_shot";
    let by: Vec<_> = w.facts.iter().filter(shot).skip(had).collect();
    assert!(by.len() >= 2, "{} shots", by.len());
    assert!(by.iter().all(|f| f.data["car"] == id.as_str()));
}

#[test]
fn who_dies_on_the_run_wakes_a_prisoner() {
    let mut w = World::new(205);
    let rover = stolen_rover(&mut w);
    run(&mut w, 14.0);
    let mut t = 0.0;
    while w.region.law.patrol.state != "order" && t < 200.0 {
        run(&mut w, 0.5);
        t += 0.5;
    }
    let at = w.region.fleet.cars[rover].pos;
    w.hurt_player("удар", 1_000, at);
    assert_eq!(w.region.law.status, "prison", "after {t:.0} s");
    assert_eq!(w.region.law.sentence_s, 480, "nobody gave up");
    assert!(w.prison_holds());
    let bed = w.facts.iter().rfind(|f| f.kind == "death").unwrap();
    let place = bed.data["bed"]["place"].as_str().unwrap_or_default();
    assert_eq!(place, "prison", "{}", bed.data);
}

#[test]
fn an_escape_is_a_record_that_only_the_register_forgets() {
    let mut w = World::new(205);
    let p = eyes(&w, "prison", [0.0, 0.0, 100.0]);
    stand(&mut w, p);
    w.law_record("car_theft", "kupol", "угон", p, "Бен Ортега", None);
    w.region.law.status = "prison".into();
    w.law_release("escaped");
    assert_eq!(w.region.law.status, "escaped");
    let list = w.law_records();
    assert_eq!(list.len(), 2, "{list:?}");
    for (id, _) in &list {
        w.law_erase(id);
    }
    assert_eq!(w.region.law.status, "free");
    assert_eq!(w.law_level(), 0);
    // Served: every record is closed.
    w.law_record("car_theft", "kupol", "угон", p, "Бен Ортега", None);
    w.region.law.status = "prison".into();
    w.law_release("served");
    assert!(w.law_records().is_empty());
    assert_eq!(w.region.law.status, "free");
}

#[test]
fn a_closed_zone_warns_three_times_before_it_is_a_crime() {
    let mut w = World::new(205);
    // In the armoury before the armourer's eyes.
    let p = eyes(&w, "garrison", [9.0, 0.0, -28.0]);
    stand(&mut w, p);
    run(&mut w, 1.0);
    let l = &w.region.law;
    assert_eq!(l.stay.told, 1, "{:?} {:?}", l.stay, l.said);
    run(&mut w, 11.0);
    assert_eq!(w.region.law.stay.told, 3);
    assert_eq!(kinds(&w, "crime"), 0);
    run(&mut w, 4.0);
    assert_eq!(kinds(&w, "crime"), 1);
    run(&mut w, 14.0);
    assert_eq!(w.law_records().len(), 1);
}

#[test]
fn every_start_of_the_debugger_stands() {
    let mut w = World::new(205);
    for stage in super::STAGES {
        let r = act(
            &mut w,
            json!({"kind": "debug_setup", "scenario": "story_prison", "stage": stage}),
        );
        assert_eq!(r["ok"], true, "{stage}: {r}");
        if *stage == "ride" {
            // Cuffed: nothing but the patrol's own seat.
            let no = act(&mut w, json!({"kind": "vehicle_leave"}));
            assert_eq!(no["ok"], false, "{no}");
            let lead = w.region.law.patrol.cars[0];
            let eye = w.region.fleet.cars[lead].to_system([0.55, 1.6, 1.4]);
            let r = act(
                &mut w,
                json!({"kind": "vehicle_enter", "car": r["car"], "seat": 2, "force": true, "actor_pos": eye}),
            );
            assert_eq!(r["ok"], true, "{r}");
        }
        run(&mut w, LOOK * 3.0);
        assert_eq!(w.econ.money_sum(), 0);
    }
    // The last one: 300 m before the gate, it ends there within half a minute.
    let lead = w.region.law.patrol.cars[0];
    assert_eq!(w.region.fleet.player, Some((lead, 2)));
    let mut t = 0.0;
    while w.region.law.status == "transport" && t < 60.0 {
        run(&mut w, 0.5);
        t += 0.5;
    }
    assert_eq!(w.region.law.status, "prison");
    assert!((8.0..40.0).contains(&t), "{t} s");
    // The arrest's start: the patrol sees the player at once.
    let r = act(
        &mut w,
        json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "arrest"}),
    );
    let xz = &r["xz"];
    let (x, z) = (xz[0].as_f64().unwrap(), xz[1].as_f64().unwrap());
    let p = w.region.geo.point(&w.terrain, x, z, 1.65);
    stand(&mut w, p);
    run(&mut w, 9.0);
    let s = w.region.law.patrol.state.clone();
    assert!(matches!(s.as_str(), "order" | "arrest"), "{s}");
}

#[test]
fn a_jump_out_of_a_term_is_no_escape() {
    let mut w = World::new(205);
    let worn = |w: &World| {
        let list = &w.region.person.things;
        list.iter().filter(|t| t.carried()).count()
    };
    let (mine, air) = (worn(&w), w.region.person.air_max_s);
    let jumps = [
        (
            json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "records"}),
            2,
        ),
        (json!({"kind": "debug_warp", "name": "поселение"}), 0),
    ];
    for (jump, records) in jumps {
        let p = eyes(&w, "prison", [0.0, 0.0, 30.0]);
        stand(&mut w, p);
        w.region.law.status = "prison".into();
        w.prison_begin(480);
        assert!(w.prison_holds());
        let r = act(&mut w, jump);
        assert_eq!(r["ok"], true, "{r}");
        let p = eyes(&w, "settlement", [0.0, 0.0, 0.0]);
        stand(&mut w, p);
        for _ in 0..90 {
            w.t += 1.0 / 30.0;
            w.prison_tick(1.0 / 30.0);
            w.law_tick(1.0 / 30.0);
        }
        assert_eq!(w.law_records().len(), records);
        assert_ne!(w.region.law.status, "escaped");
        assert!(!w.prison_holds());
        assert_eq!(kinds(&w, "prison_free"), 0);
        assert_eq!((worn(&w), w.region.person.air_max_s), (mine, air));
    }
}

#[test]
fn a_name_has_its_price_in_the_shops_the_market_and_the_garage() {
    let mut w = World::new(205);
    run(&mut w, 0.3);
    let home = |w: &World| (w.region.net.nodes.iter()).position(|n| n.id == "settlement");
    let (i, good) = (home(&w).unwrap(), 0);
    let shop = |w: &World| w.vend_price("settlement", "backpack");
    let (vend, ask) = (shop(&w), w.region.net.ask(i, good, 0));
    // A driven off rover: dearer, and nobody lends another one.
    w.law_rep("kupol", -60, "угон");
    run(&mut w, 0.3);
    assert_eq!(shop(&w), (vend as f64 * 1.1).round() as i64);
    assert!(w.region.net.ask(i, good, 0) > ask);
    let (_, _, desk) = w.places.terminals_of("garage").remove(0);
    let car = (w.region.fleet.cars.iter())
        .find(|c| c.owner == "garage")
        .unwrap();
    let rent = json!({"kind": "vehicle_rent", "car": car.id, "actor_pos": desk});
    let r = act(&mut w, rent.clone());
    // The refusal names the way back (amends.rs).
    assert_eq!(
        r["reason"], "не дадут: доверие −60. Отработать — на доске",
        "{r}"
    );
    // A good name takes the trader's part away, but there is no free money.
    w.law_rep("kupol", 2_000, "дела");
    run(&mut w, 0.3);
    assert_eq!(shop(&w), (vend as f64 * 0.85).round() as i64);
    assert!(w.region.net.ask(i, good, 0) < ask);
    for n in 0..w.region.net.nodes.len() {
        for g in 0..w.region.net.goods.len() {
            assert!(w.region.net.ask(n, g, 0) > w.region.net.bid(n, g, 0));
        }
    }
    let had = w.econ.accounts["player"];
    let r = act(&mut w, rent);
    assert_eq!(r["ok"], true, "{r}");
    let paid = had - w.econ.accounts["player"];
    let full = w.region.data.vehicles["rover"].rent;
    assert!(paid < full || full == 0, "{paid} of {full}");
    assert_eq!(w.econ.accounts.values().sum::<i64>(), 0);
}

#[test]
fn a_passing_patrol_knows_who_owes_and_who_is_wanted() {
    let mut w = World::new(205);
    let p = eyes(&w, "farm", YARD);
    stand(&mut w, p);
    run(&mut w, 0.3);
    let at = w.region.geo.xz(p);
    let id = w.squad_spawn("garrison", "apc", 4, [at[0] + 14.0, at[1]], 0.0, false);
    let k = w.region.squads.group(&id).unwrap();
    let car = w.region.squads.groups[k].car.unwrap();
    let eyes_of = w.law_watchers(p);
    assert!(eyes_of.iter().any(|x| x.kind == "squad"), "they watch too");
    assert!(!w.law_meets(car), "an honest one is wished a good shift");
    // One small fine: a word about it, nobody is taken.
    w.law_record("theft", "kupol", "взят чужой ящик", p, "Бен Ортега", None);
    assert!(w.law_meets(car));
    let said = &w.region.law.said;
    assert!(
        said.a.contains("30 кр") && said.b.contains("15 минут"),
        "{said:?}"
    );
    assert_eq!(w.region.law.patrol.state, "");
    // A wanted one is known by the face when the first patrol gave up.
    w.law_record("car_theft", "kupol", "угнана машина", p, "Бен Ортега", None);
    w.region.law.patrol = Default::default();
    assert!(w.law_meets(car));
    assert_eq!(w.region.law.patrol.state, "call");
    assert!(
        !w.region.squads.groups[k].hostile,
        "nobody fires at a thief"
    );
    // The third level: at sight. In cuffs: no more.
    w.law_record("murder", "garrison", "убит боец", p, "пост", None);
    run(&mut w, 0.3);
    assert!(w.region.squads.groups[k].hostile);
    w.region.law.status = "arrest".into();
    run(&mut w, 0.3);
    assert!(!w.region.squads.groups[k].hostile);
}

#[test]
fn a_bolt_through_somebody_of_a_town_is_a_wound() {
    let mut w = World::new(205);
    let p = eyes(&w, "farm", YARD);
    stand(&mut w, p);
    run(&mut w, 0.3);
    let r = act(
        &mut w,
        json!({"kind": "thing_draw", "actor_pos": p, "from": "sling"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let feet = w.spot("farm", "farm_loader").unwrap().1;
    let up = norm(sub(feet, MOON_CENTER));
    let fire = |w: &mut World, high: f64| {
        let dir = norm(sub(mad(feet, up, high), p));
        let r = act(
            w,
            json!({"kind": "carbine_fire", "actor_pos": p, "dir": dir}),
        );
        assert_eq!(r["ok"], true, "{r}");
        run(w, 1.0);
    };
    // Over the head: gunfire, and nobody is hurt.
    fire(&mut w, 3.0);
    assert_eq!(kinds(&w, "person_hit"), 0);
    let deed = |w: &World| w.region.law.deeds[0].kind.clone();
    assert_eq!(deed(&w), "gunfire");
    // Into the chest: the same deed is a wound now.
    fire(&mut w, 1.2);
    assert_eq!(kinds(&w, "person_hit"), 1);
    assert_eq!((w.region.law.deeds.len(), deed(&w)), (1, "wound".into()));
    fire(&mut w, 1.2);
    assert_eq!(kinds(&w, "person_hit"), 1, "one wound, not one a bolt");
    run(&mut w, 13.0);
    let r = &w.region.law.records;
    let all: Vec<_> = r.iter().map(|r| (r.kind.as_str(), r.level)).collect();
    assert_eq!(all, [("wound", 2)]);
    assert_eq!(w.region.law.status, "wanted");
}

#[test]
fn a_bullet_in_a_soldier_is_a_wound_of_the_second_level() {
    let mut w = World::new(205);
    let p = eyes(&w, "farm", YARD);
    stand(&mut w, p);
    run(&mut w, 0.3);
    let at = w.region.geo.xz(p);
    let id = w.squad_spawn("garrison", "apc", 4, [at[0] + 14.0, at[1]], 0.0, false);
    run(&mut w, 0.3);
    let k = w.region.squads.group(&id).unwrap();
    let chest = w.region.squads.groups[k].men[3].pos;
    w.region_hit(&format!("squad:{id}/3"), 12, chest, "player");
    run(&mut w, 3.0);
    let r = &w.region.law.records;
    let seen = r
        .first()
        .map(|r| (r.kind.as_str(), r.org.as_str(), r.level));
    assert_eq!(seen, Some(("wound", "garrison", 2)), "{r:?}");
    assert_eq!(w.law_rep_of("garrison"), -100);
    assert!(w.region.squads.groups[k].hostile, "they fire back");
}

#[test]
fn a_long_ride_counts_as_served() {
    let mut w = World::new(205);
    w.region.law.sentence_s = 480;
    let mut road = |state: &str, t: f64| {
        w.region.law.patrol.state = state.into();
        w.region.law.patrol.t = t;
        w.law_road()
    };
    assert_eq!(road("ride", 110.0), 0, "a common way changes nothing");
    assert_eq!(road("ride", 200.5), 80);
    assert_eq!(road("ride", 900.0), 240, "half of the term is served there");
    assert_eq!(road("chase", 900.0), 0);
}

#[test]
fn who_answered_for_it_gets_half_of_the_name_back() {
    let mut w = World::new(205);
    let p = eyes(&w, "farm", YARD);
    stand(&mut w, p);
    w.law_record("car_theft", "kupol", "угнана машина", p, "Бен Ортега", None);
    assert_eq!(w.law_rep_of("kupol"), -60);
    w.region.law.status = "prison".into();
    w.law_release("served");
    assert_eq!(w.law_rep_of("kupol"), -30);
    assert_eq!(
        (w.region.law.level, w.region.law.status.as_str()),
        (0, "free")
    );
}
