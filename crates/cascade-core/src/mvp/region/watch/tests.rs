//! The rules of the eyes of things: what is minded, what is written down, what
//! a frame feels, what a dark camera does not see; and that everything of the
//! data hangs on a wall that is there.
use super::super::super::World;
use super::super::super::math::{V3, add, dist, mad, norm, scale, sub};
use super::super::person::TLoc;
use super::{WATCH_JSON, way};
use serde_json::{Value, json};

const DT: f64 = 1.0 / 30.0;
/// In the city's court, before its camera and its people.
const COURT: V3 = [44.0, 21.65, -42.0];

/// The eyes at a point of a place.
fn stand(w: &mut World, place: &str, l: V3) {
    let p = w.places.get(place).unwrap().frame.to_system(l);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    w.fight.body = Some(p);
}

/// Run what watches, the law and the guard for some seconds.
fn run(w: &mut World, s: f64) {
    for _ in 0..(s / DT).round() as usize {
        w.t += DT;
        w.watch_tick(DT);
        w.law_tick(DT);
        w.guard_tick(DT);
    }
}

/// On foot along straight lines of a place at 1.5 m/s.
fn walk(w: &mut World, place: &str, pts: &[V3]) {
    for k in 1..pts.len() {
        let (a, b) = (pts[k - 1], pts[k]);
        let n = (dist(a, b) / (1.5 * DT)).ceil() as usize;
        for i in 1..=n {
            stand(w, place, mad(a, sub(b, a), i as f64 / n as f64));
            run(w, DT);
        }
    }
}

fn act(w: &mut World, mut a: Value) -> Value {
    a["actor_pos"] = json!(w.person_at().unwrap());
    w.act(&a)
}

fn last(w: &World, kind: &str) -> Value {
    let f = w.facts.iter().rev().find(|f| f.kind == kind);
    f.map_or(Value::Null, |f| f.data.clone())
}

fn kinds(w: &World, kind: &str) -> usize {
    w.facts.iter().filter(|f| f.kind == kind).count()
}

fn records(w: &World) -> Vec<(String, String, String)> {
    (w.region.law.records.iter())
        .map(|r| (r.kind.clone(), r.org.clone(), r.place.clone()))
        .collect()
}

/// Nobody of the pictures looks: only the things do.
fn nobody(w: &mut World) {
    let all: Vec<String> = (w.region.folk.list.iter()).map(|s| s.id.clone()).collect();
    for id in all {
        w.law_silent(&id);
    }
}

fn id_of(w: &World, kind: &str) -> String {
    let t = w.region.person.things.iter();
    t.filter(|t| t.carried())
        .find(|t| t.kind == kind)
        .unwrap()
        .id
        .clone()
}

/// A world with one weapon somewhere on the person, by the debugger's start.
fn start(seed: u64, stage: &str) -> World {
    let mut w = World::new(seed);
    w.region_setup("watch", stage).unwrap().unwrap();
    w
}

fn draw(w: &mut World, kind: &str) {
    let id = id_of(w, kind);
    w.thing_to_hand(&id).unwrap();
}

fn away(w: &mut World, to: TLoc) {
    let id = w.thing_in_hand().unwrap().id;
    w.thing_move(&id, to);
}

#[test]
fn a_weapon_in_the_hand_is_asked_away_first() {
    let mut w = start(7, "court");
    stand(&mut w, "city", COURT);
    run(&mut w, 6.0);
    assert_eq!(
        kinds(&w, "watch_warn"),
        0,
        "on the back it is minded by nobody"
    );
    draw(&mut w, "carbine");
    run(&mut w, 2.0);
    let f = last(&w, "watch_warn");
    assert_eq!(
        (f["kind"].as_str(), f["place"].as_str()),
        (Some("drawn"), Some("city")),
        "{f}"
    );
    let j = w.watch_json();
    assert_eq!(j["breach"]["kind"], "drawn", "{j}");
    assert!(j["breach"]["left_s"].as_f64().unwrap() > 2.0);
    away(&mut w, TLoc::Sling);
    run(&mut w, 8.0);
    assert_eq!(kinds(&w, "watch_ok"), 1);
    assert!(w.region.law.records.is_empty() && kinds(&w, "crime") == 0);
}

#[test]
fn a_weapon_that_stays_in_the_hand_costs_a_record_and_brings_the_drone() {
    let mut w = start(7, "court");
    stand(&mut w, "city", COURT);
    draw(&mut w, "carbine");
    run(&mut w, 22.0);
    assert_eq!(
        records(&w),
        [("brandish".into(), "port".into(), "city".into())]
    );
    assert_eq!(w.region.law.level, 1, "a small one: pay");
    assert_eq!(w.guard.why, "weapon");
    assert_eq!(kinds(&w, "drone"), 1);
    // It speaks twice more, then it fires until the weapon is away.
    run(&mut w, 14.0);
    assert_eq!(w.guard.state, "fire");
    assert_eq!(records(&w).len(), 1, "one deed is one record");
    away(&mut w, TLoc::Sling);
    run(&mut w, 4.0);
    assert_ne!(w.guard.state, "fire");
}

#[test]
fn a_fine_of_the_port_goes_to_the_port() {
    let mut w = start(7, "court");
    stand(&mut w, "city", COURT);
    draw(&mut w, "carbine");
    run(&mut w, 22.0);
    away(&mut w, TLoc::Sling);
    let sum = |w: &World| w.econ.accounts.values().sum::<i64>();
    let had = w.econ.accounts.get("port").copied().unwrap_or(0);
    let was = sum(&w);
    let r = act(&mut w, json!({"kind": "law_pay"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.econ.accounts["port"], had + 40);
    assert_eq!(sum(&w), was, "no money appears");
}

#[test]
fn each_place_has_its_own_rule() {
    let w = World::new(7);
    let rule = |place: &str, l: V3| {
        let p = w.places.get(place).unwrap().frame.to_system(l);
        w.watch_here(p).map(|h| h.rule).unwrap_or_default()
    };
    assert_eq!(rule("city", COURT), "carried");
    assert_eq!(rule("station", [1.8, 1.65, -42.6]), "carried", "the lobby");
    assert_eq!(
        rule("station", [0.6, 1.65, -63.4]),
        "packed",
        "behind the frame"
    );
    assert_eq!(rule("camp", [0.0, 1.65, 0.0]), "free");
    assert_eq!(rule("raiders", [0.0, 1.65, 0.0]), "free");
    assert_eq!(rule("hub", [-55.4, 1.65, -14.0]), "carried");
    assert_eq!(
        rule("prison", [-14.5, 1.65, 40.0]),
        "carried",
        "at the door"
    );
    assert_eq!(
        rule("prison", [-14.5, 1.65, 43.0]),
        "packed",
        "at the counter"
    );
    // Out in the open nobody minds anything.
    let far = w.region.geo.point(&w.terrain, 2_500.0, 1_500.0, 1.65);
    assert!(w.watch_here(far).is_none());
}

#[test]
fn at_the_camp_and_in_a_fight_nobody_asks() {
    let mut w = start(7, "court");
    draw(&mut w, "carbine");
    let camp = w
        .spots_of("npc")
        .into_iter()
        .find(|s| s.0 == "camp")
        .unwrap();
    let l = w.places.get("camp").unwrap().frame.to_local(camp.2);
    stand(&mut w, "camp", add(l, [0.0, 1.65, -2.0]));
    run(&mut w, 10.0);
    assert_eq!(kinds(&w, "watch_warn"), 0);
    // Hit a moment ago in the court: the weapon is out for a reason.
    stand(&mut w, "city", COURT);
    w.fight.fighter.last_hit_t = w.t;
    run(&mut w, 6.0);
    assert_eq!(kinds(&w, "watch_warn"), 0);
}

#[test]
fn behind_the_frame_of_the_station_a_weapon_is_not_on_view() {
    let mut w = start(7, "station");
    let hall = [0.6, 1.65, -66.0];
    stand(&mut w, "station", hall);
    run(&mut w, 26.0);
    assert_eq!(last(&w, "watch_warn")["kind"], "open");
    // The deed is reported by what saw it: one small record a visit.
    run(&mut w, 30.0);
    let r = records(&w);
    assert!(
        r.len() <= 1 && r.iter().all(|r| r.0 == "open_arms"),
        "{r:?}"
    );
    // Folded into the pack it is nobody's business.
    let mut w = start(7, "station");
    let id = id_of(&w, "carbine");
    w.thing_move(&id, TLoc::Pack);
    stand(&mut w, "station", hall);
    run(&mut w, 26.0);
    assert_eq!(kinds(&w, "watch_warn"), 0);
}

#[test]
fn aiming_at_somebody_is_a_threat_after_a_second() {
    let mut w = start(7, "court");
    stand(&mut w, "city", COURT);
    draw(&mut w, "carbine");
    let eyes = w.person_at().unwrap();
    let him = (w.law_eyes(eyes, usize::MAX).into_iter())
        .find(|x| x.kind == "npc" && w.law_clear(eyes, x.pos) && dist(x.pos, eyes) > 2.0)
        .expect("somebody stands in the court");
    let dir = norm(sub(him.pos, eyes));
    let aim = |w: &mut World, d: V3, s: f64| {
        for _ in 0..(s / 0.2) as usize {
            act(w, json!({"kind": "watch_hand", "aim": true, "dir": d}));
            run(w, 0.2);
        }
    };
    aim(&mut w, dir, 0.6);
    assert_eq!(kinds(&w, "watch_aimed"), 0, "a glance is no threat");
    aim(&mut w, dir, 1.0);
    let f = last(&w, "watch_aimed");
    assert_eq!(f["id"], json!(him.id), "{f}");
    assert_eq!(last(&w, "crime")["crime"], "threat");
}

/// Before the frame of the gatehouse, behind it, and out in the yard.
const OUT: V3 = [-55.4, 1.65, -9.8];
const IN: V3 = [-55.4, 1.65, -12.6];

#[test]
fn a_frame_feels_a_pistol_in_the_pack_and_the_guard_asks() {
    let mut w = start(7, "frame");
    stand(&mut w, "hub", OUT);
    run(&mut w, 0.5);
    walk(&mut w, "hub", &[OUT, IN]);
    run(&mut w, 1.0);
    assert_eq!(kinds(&w, "watch_ring"), 1);
    assert_eq!(last(&w, "watch_ask")["what"], "ask");
    assert_eq!(w.watch_json()["ask"]["frame"], "hub_gate");
    // Back again: no record, and nothing to show.
    walk(&mut w, "hub", &[IN, OUT]);
    run(&mut w, 1.0);
    assert_eq!(kinds(&w, "watch_back"), 1);
    assert!(w.region.law.records.is_empty());
    // Shown: written down, and worn on view from now on.
    w.watch_will_ring("hub_gate");
    walk(&mut w, "hub", &[OUT, IN]);
    run(&mut w, 1.0);
    let r = act(&mut w, json!({"kind": "watch_show"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(
        records(&w),
        [("hidden_arms".into(), "pereval".into(), "hub".into())]
    );
    let id = id_of(&w, "pistol");
    assert_eq!(w.thing(&id).unwrap().loc, TLoc::Hip);
    // At the hip it is not hidden: the frame has nothing to say.
    walk(&mut w, "hub", &[IN, OUT]);
    assert!(w.watch_feels(&["weapon".to_string()]).0.is_empty());
}

#[test]
fn who_runs_from_the_frame_is_written_down() {
    let mut w = start(7, "frame");
    stand(&mut w, "hub", OUT);
    walk(&mut w, "hub", &[OUT, IN]);
    run(&mut w, 1.0);
    walk(&mut w, "hub", &[IN, [-55.4, 1.65, -20.4]]);
    run(&mut w, 0.5);
    assert_eq!(records(&w)[0].0, "dodge");
    assert_eq!(w.guard.why, "search");
}

#[test]
fn a_weapon_in_its_own_bag_and_one_on_the_back_pass() {
    let mut w = start(7, "frame");
    let id = id_of(&w, "pistol");
    // In a weapon's case in both hands: the guard sees what it is.
    let case = w.thing_make("guncase", json!({}), TLoc::Hands);
    w.thing_move(&id, TLoc::Box { id: case.clone() });
    stand(&mut w, "hub", OUT);
    w.watch_will_ring("hub_gate");
    walk(&mut w, "hub", &[OUT, IN]);
    run(&mut w, 1.0);
    assert_eq!(kinds(&w, "watch_ring"), 1);
    assert_eq!(last(&w, "watch_ask")["what"], "clean");
    run(&mut w, 20.0);
    assert!(w.region.law.records.is_empty());
    // What is forbidden is felt in the case as well.
    w.thing_make("chip", json!({}), TLoc::Box { id: case });
    let minds: Vec<String> = ["weapon", "contraband"].map(String::from).into();
    let found = w.watch_feels(&minds).0;
    assert_eq!(
        found.iter().map(|x| x.0).collect::<Vec<_>>(),
        ["cased", "contraband"]
    );
}

#[test]
fn into_the_gate_room_of_the_prison_goes_no_weapon() {
    let (door, room) = ([-14.5, 1.65, 40.2], [-14.5, 1.65, 43.0]);
    let enter = |stage: &str| {
        let mut w = start(7, stage);
        stand(&mut w, "prison", door);
        w.watch_will_ring("prison_gate");
        walk(&mut w, "prison", &[door, room]);
        run(&mut w, 1.0);
        w
    };
    // On the back: a word, and the cupboard at the door.
    let w = enter("prison");
    assert_eq!(last(&w, "watch_ask")["what"], "open");
    assert!(w.region.law.records.is_empty());
    // Hidden: written down, and it stays in the cupboard, not at the hip.
    let mut w = enter("frame");
    assert_eq!(last(&w, "watch_ask")["what"], "ask");
    let r = act(&mut w, json!({"kind": "watch_show"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.watch_json()["lockers"]["prison_arms"], json!(["pistol"]));
    assert_eq!(
        records(&w),
        [("hidden_arms".into(), "garrison".into(), "prison".into())]
    );
}

#[test]
fn round_the_frame_unseen_is_known_to_nobody() {
    // Past the end of the belt, under the camera: its box is cut first.
    let gap = [-61.2, 1.65, -9.6];
    let past = [-61.2, 1.65, -12.4];
    let mut w = start(7, "round");
    let at = w
        .region
        .watch
        .data
        .boxes
        .iter()
        .find(|b| b.id == "hub_box")
        .unwrap()
        .at;
    stand(&mut w, "hub", add(at, [0.0, 0.3, 0.8]));
    let r = act(&mut w, json!({"kind": "watch_cut", "id": "hub_box"}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 3.0);
    stand(&mut w, "hub", gap);
    walk(&mut w, "hub", &[gap, past]);
    run(&mut w, 12.0);
    assert_eq!(last(&w, "watch_round")["seen"], false);
    assert_eq!(kinds(&w, "watch_ring"), 0);
    assert!(w.region.law.records.is_empty());
    // After a while the box is switched on from afar.
    run(&mut w, 100.0);
    assert_eq!(kinds(&w, "camera_on"), 1);
}

#[test]
fn a_camera_that_goes_dark_reports_nothing() {
    // Only the camera of the technical way sees this corner.
    let seen = |cut: bool| {
        let mut w = start(7, "blind");
        nobody(&mut w);
        let c = w.region.watch.camera("city_service").unwrap();
        w.region.watch.data.cameras[c].accuracy = 1.0;
        w.region.watch.data.cameras[c].sweep = 0.0;
        stand(&mut w, "city", [-31.4, 21.65, 6.0]);
        run(&mut w, 0.5);
        let p = w.person_at().unwrap();
        w.law_crime("damage", "port", p, "проба");
        w.t += 1.0;
        w.law_crime("damage", "port", p, "проба");
        run(&mut w, 1.5);
        assert_eq!(kinds(&w, "crime_seen"), 1, "the camera saw it");
        if cut {
            let i = (w.region.watch.data.boxes.iter()).position(|b| b.id == "city_box_service");
            w.region.watch.cut[i.unwrap()] = Some(w.t);
        }
        run(&mut w, 8.0);
        w.region.law.records.len()
    };
    assert_eq!(seen(false), 1);
    assert_eq!(seen(true), 0);
}

#[test]
fn a_bought_camera_looks_and_is_silent() {
    let mut w = start(7, "blind");
    nobody(&mut w);
    let c = w.region.watch.camera("city_service_2").unwrap();
    w.region.watch.data.cameras[c].sweep = 0.0;
    w.region.watch.data.cameras[c].accuracy = 1.0;
    // Out of reach of the honest one at the other end.
    stand(&mut w, "city", [-31.6, 21.65, 25.0]);
    draw(&mut w, "carbine");
    run(&mut w, 20.0);
    assert!(kinds(&w, "camera_silent") >= 1, "{:?}", w.watch_json());
    assert!(records(&w).is_empty(), "{:?}", w.region.law.records);
}

#[test]
fn who_is_on_duty_walks_to_a_dark_box_and_back() {
    let mut w = start(7, "blind");
    stand(&mut w, "city", [18.6, 21.65, -43.8]);
    let r = act(&mut w, json!({"kind": "watch_cut", "id": "city_box_court"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.watch_json()["off"], json!(["city_box_court"]));
    run(&mut w, 40.0);
    assert_eq!(w.region.watch.duty[0].state, "", "noticed late");
    run(&mut w, 10.0);
    assert_eq!(w.region.watch.duty[0].state, "go");
    run(&mut w, 120.0);
    assert_eq!(kinds(&w, "camera_on"), 1);
    run(&mut w, 120.0);
    assert_eq!(w.region.watch.duty[0].state, "", "at the post again");
}

/// Somebody falls where they are: a shot that is not the player's.
fn falls(w: &mut World, key: &str) {
    let i = w.region.folk.find(key).unwrap();
    let (at, ..) = w.folk_at(i).unwrap();
    let place = key.split('/').next().unwrap();
    let p = (w.places.get(place).unwrap().frame).to_system(add(at, [0.0, 1.0, 0.0]));
    w.folk_hit(&format!("folk:{key}"), 500, p, "Ржавые");
}

#[test]
fn who_is_on_duty_can_die_and_then_nobody_asks_and_nobody_comes() {
    let mut w = start(7, "blind");
    stand(&mut w, "city", [18.6, 21.65, -43.8]);
    let r = act(&mut w, json!({"kind": "watch_cut", "id": "city_box_court"}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 60.0);
    // On the way, not at the post: the shot meets them where they walk.
    assert_eq!(w.region.watch.duty[0].state, "go");
    let (home, now) = (
        w.region.watch.data.duty[0].points["post"],
        w.region.watch.duty[0].at,
    );
    assert!((now[0] - home[0]).hypot(now[1] - home[1]) > 8.0);
    falls(&mut w, "city/city_duty");
    let body = w.region.folk.bodies.last().unwrap().thing.clone();
    assert_eq!(w.thing(&body).unwrap().name, "Лев Оман, дежурный");
    run(&mut w, 1.0);
    assert_eq!(w.watch_json()["duty"][0]["st"], "down");
    assert_eq!(kinds(&w, "camera_on"), 0);
    // Later the box is switched on from afar, and the next one is at the post.
    run(&mut w, 100.0);
    assert_eq!(kinds(&w, "camera_on"), 1);
    w.folk_calm();
    run(&mut w, 1.0);
    assert_eq!(w.region.watch.duty[0].state, "");
    assert_eq!(w.region.watch.duty[0].at, home);

    // The one who stands at «Досмотр» is one of the city's picture.
    let mut w = start(7, "gate");
    let f = (w.region.watch.data.frames.iter())
        .find(|f| f.id == "city_gate")
        .cloned()
        .unwrap();
    let him = w.watch_post(&f).expect("somebody is at the post").id;
    falls(&mut w, &him);
    assert!(w.watch_post(&f).is_none());
    let at = add(f.at, [0.0, 1.65, 0.0]);
    let (a, b) = (add(at, [-1.4, 0.0, 0.0]), add(at, [1.4, 0.0, 0.0]));
    stand(&mut w, "city", a);
    walk(&mut w, "city", &[a, b]);
    run(&mut w, 1.2);
    assert_eq!(kinds(&w, "watch_ring"), 1);
    assert_eq!(kinds(&w, "watch_ask"), 0, "it rings and nobody asks");

    // Who asked for the bag is shot: nobody looks into it, nobody waits.
    let mut w = start(7, "frame");
    stand(&mut w, "hub", OUT);
    walk(&mut w, "hub", &[OUT, IN]);
    run(&mut w, 1.0);
    assert_eq!(w.watch_json()["ask"]["what"], "ask");
    falls(&mut w, "hub/hub_guard_1");
    run(&mut w, 25.0);
    assert!(w.watch_json()["ask"].is_null());
    let looked = kinds(&w, "watch_shown") + kinds(&w, "watch_run");
    assert_eq!((looked, records(&w).len()), (0, 0));
}

#[test]
fn a_post_that_takes_money_takes_it_from_the_wallet() {
    let mut w = start(7, "gate");
    let f = (w.region.watch.data.frames.iter()).find(|f| f.id == "city_gate");
    let at = add(f.unwrap().at, [0.0, 1.65, 0.0]);
    let i = (w.region.watch.data.frames.iter()).position(|f| f.id == "city_gate");
    let i = i.unwrap();
    w.region.watch.data.frames[i].honesty = 0.0;
    let (a, b) = (add(at, [-1.4, 0.0, 0.0]), add(at, [1.4, 0.0, 0.0]));
    stand(&mut w, "city", a);
    walk(&mut w, "city", &[a, b]);
    run(&mut w, 1.2);
    assert_eq!(w.watch_json()["ask"]["price"], 60);
    let sum = |w: &World| w.econ.accounts.values().sum::<i64>();
    let (was, had) = (sum(&w), w.econ.accounts["player"]);
    let r = act(&mut w, json!({"kind": "watch_pay"}));
    assert_eq!(r["taken"], true, "{r}");
    assert_eq!((sum(&w), w.econ.accounts["player"]), (was, had - 60));
    assert!(w.region.law.records.is_empty());
}

#[test]
fn a_locker_takes_the_weapon_and_gives_it_back() {
    let mut w = start(7, "station");
    let l = w.region.watch.data.lockers[0].clone();
    stand(&mut w, "station", add(l.hand(), [0.7, 0.4, 0.0]));
    let r = act(
        &mut w,
        json!({"kind": "watch_locker", "id": "station_arms"}),
    );
    assert_eq!(
        (r["ok"].as_bool(), r["in"].as_bool()),
        (Some(true), Some(true)),
        "{r}"
    );
    assert!(w.watch_open().is_none());
    assert_eq!(
        w.watch_json()["lockers"]["station_arms"],
        json!(["carbine"])
    );
    let r = act(
        &mut w,
        json!({"kind": "watch_locker", "id": "station_arms"}),
    );
    assert_eq!(r["in"], false, "{r}");
    assert!(w.watch_open().is_some());
}

// ----- what the data says stands there -----

/// Metres to the first wall from a point of a place along its own direction.
fn ray(w: &World, place: &str, o: V3, d: V3, max: f64) -> Option<f64> {
    let f = &w.places.get(place).unwrap().frame;
    w.wall_ray(f.to_system(o), f.dir_to_system(norm(d)), max)
        .map(|x| x.0)
}

#[test]
fn everything_hangs_on_a_wall_that_is_there() {
    let w = World::new(7);
    let d = &w.region.watch.data;
    let raw: Value = serde_json::from_str(WATCH_JSON).unwrap();
    let mut bad = Vec::new();
    let mut hangs = |id: &str, place: &str, at: V3, yaw: f64| {
        let out = way(yaw.to_radians(), 0.0);
        let t = ray(&w, place, mad(at, out, 0.3), scale(out, -1.0), 1.0);
        if t.is_none_or(|t| (t - 0.3).abs() > 0.06) {
            bad.push(format!("{id}: the wall is at {t:?}, not 0.3"));
        }
    };
    for c in &d.cameras {
        hangs(&c.id, &c.place, add(c.at, [0.0, -0.14, 0.0]), c.wall);
    }
    for b in &d.boxes {
        hangs(&b.id, &b.place, b.at, b.yaw);
    }
    for l in &d.lockers {
        hangs(&l.id, &l.place, add(l.at, [0.0, 0.5, 0.0]), l.yaw);
    }
    for s in raw["signs"].as_array().unwrap() {
        let at = super::local3(&s["at"]).unwrap();
        let (id, place) = (s["id"].as_str().unwrap(), s["place"].as_str().unwrap());
        hangs(id, place, at, s["yaw"].as_f64().unwrap());
    }
    // A camera sees some of its field at the middle and at the ends.
    for c in &d.cameras {
        for k in [-1.0, 0.0, 1.0] {
            let dir = way((c.yaw + c.sweep * k).to_radians(), c.pitch.to_radians());
            let t = ray(&w, &c.place, c.lens(), dir, 40.0).unwrap_or(40.0);
            if t < 4.0 {
                bad.push(format!("{}: at {k} it looks into a wall at {t:.1} m", c.id));
            }
        }
    }
    // A box and a locker have room for who stands before them.
    let mut room = |id: &str, place: &str, at: V3, yaw: f64| {
        let out = way(yaw.to_radians(), 0.0);
        let o = mad([at[0], at[1], at[2]], out, 0.7);
        let down = ray(&w, place, o, [0.0, -1.0, 0.0], 3.0);
        if down.is_none_or(|t| !(0.7..1.7).contains(&t)) {
            bad.push(format!("{id}: the floor before it is {down:?} m below"));
        }
    };
    for b in &d.boxes {
        room(&b.id, &b.place, b.at, b.yaw);
    }
    for l in &d.lockers {
        room(&l.id, &l.place, add(l.at, [0.0, 1.3, 0.0]), l.yaw);
    }
    // The passage of a frame is free from side to side.
    for f in &d.frames {
        let (go, side) = (way(f.yaw.to_radians(), 0.0), f.yaw.to_radians());
        let right = [side.cos(), 0.0, -side.sin()];
        for x in [-0.95, -0.4, 0.0, 0.4, 0.95] {
            for y in [0.4, 1.2, 1.9] {
                let o = add(mad(mad(f.at, right, x), go, -1.3), [0.0, y, 0.0]);
                if let Some(t) = ray(&w, &f.place, o, go, 2.6) {
                    bad.push(format!(
                        "{}: something stands in it at {x} {y}, {t:.1} m",
                        f.id
                    ));
                }
            }
        }
    }
    // Who is on duty goes through no wall.
    for g in &d.duty {
        for [a, b] in &g.ways {
            let (p, q) = (g.points[a], g.points[b]);
            for y in [0.5, 1.4] {
                let (p, q) = ([p[0], g.y + y, p[1]], [q[0], g.y + y, q[1]]);
                if let Some(t) = ray(&w, &g.place, p, sub(q, p), dist(p, q)) {
                    bad.push(format!("{}: {a} to {b} is shut at {t:.1} m, {y} up", g.id));
                }
            }
        }
        for c in (d.cameras.iter()).filter(|c| c.place == g.place) {
            if !g.points.contains_key(&c.near) || g.path(&g.home, &c.near).is_none() {
                bad.push(format!("{}: nobody knows the way to it", c.id));
            }
        }
    }
    for z in d.zones.iter().zip(&w.region.watch.zones) {
        if z.1.len() != z.0.rooms.len() + z.0.boxes.len() {
            bad.push(format!("{}: a room of it is not there", z.0.id));
        }
    }
    assert!(bad.is_empty(), "{:#?}", bad);
}
