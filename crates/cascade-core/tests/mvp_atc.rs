//! The dispatcher of berth Д1 (Alex, 2026-12-23: «нет последствий за выход из
//! посадочного коридора»): leaving the corridor is warned with a countdown,
//! then costs the permission and a fine, the third time the landing itself;
//! coming back in time costs nothing. Out there freight shuttles run.
use cascade_core::mvp::World;
use cascade_core::mvp::atc::{
    BAN_S, FINE_BASE, FINE_PER_M, INTRUDE_R, Phase, RETURN_S, SHUTTLE_HALF, SHUTTLE_SPEED, SHUTTLES,
};
use cascade_core::mvp::flight::Mode;
use cascade_core::mvp::math::{V3, add, dist, len, mad, sub};
use serde_json::json;

const DT: f64 = 1.0 / 30.0;
const HOLD: [f64; 11] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0];

/// The corridor's axis at `z`, moved by `x` to starboard and `y` up,
/// station-local.
fn gate(z: f64, x: f64, y: f64) -> V3 {
    [x, 24.0 + 0.37 * z + y, z]
}
/// The ship moved to a station-local point at rest, as a flight would leave it
/// (no debug teleport: the dispatcher goes on).
fn at(w: &mut World, l: V3) {
    let f = w.places.get("station").unwrap().frame.clone();
    w.ship.pos = f.to_system(l);
    w.ship.vel = [0.0; 3];
}
fn wait(w: &mut World, s: f64) {
    for _ in 0..(s / DT).round() as usize {
        w.step(&HOLD, DT);
    }
}
fn money(w: &World, who: &str) -> i64 {
    w.econ.accounts.get(who).copied().unwrap_or(0)
}
fn rep(w: &World) -> i64 {
    w.region.law.rep["port"]
}
fn has(w: &World, kind: &str) -> usize {
    w.facts.iter().filter(|f| f.kind == kind).count()
}
/// In the corridor at `z`, the approach joined.
fn inside(z: f64) -> World {
    let mut w = World::new(1);
    let f = w.places.get("station").unwrap().frame.clone();
    w.put_in_space(
        f.to_system(gate(z, 0.0, 0.0)),
        f.dir_to_system([0.0, 0.0, -1.0]),
        f.dir_to_system([0.0, 1.0, 0.0]),
    );
    wait(&mut w, 2.0);
    assert_eq!(w.atc.phase, Phase::Corridor);
    w
}

#[test]
fn leaving_the_corridor_is_warned_and_then_costs_the_permission_and_a_fine() {
    let mut w = inside(490.0);
    let (had, sum) = (money(&w, "player"), w.econ.money_sum());
    // 60 m under the axis: 45 m out of the gates.
    at(&mut w, gate(490.0, 0.0, -60.0));
    wait(&mut w, 0.2);
    assert_eq!(w.atc.phase, Phase::Warned);
    assert_eq!(w.atc.said.tone, "warn");
    let left = w.atc.deadline - w.t;
    assert!((left - RETURN_S).abs() < 0.3, "{left}");
    // The countdown runs; nothing is written yet, the turrets' lights are on.
    wait(&mut w, RETURN_S - 1.0);
    assert_eq!(w.atc.phase, Phase::Warned);
    assert_eq!(money(&w, "player"), had);
    assert!(w.atc.turrets.iter().all(|t| t.lit));
    wait(&mut w, 1.5);
    assert_eq!(w.atc.phase, Phase::Withdrawn);
    let out = (60.0 - 13.0 - 2.0) * (1.0f64 + 0.37 * 0.37).sqrt().recip();
    let fine = had - money(&w, "player");
    assert!(
        (fine as f64 - (FINE_BASE + FINE_PER_M * out)).abs() < 3.0,
        "fine {fine}, {out:.0} m out"
    );
    assert_eq!(money(&w, "port"), fine);
    assert_eq!(w.econ.money_sum(), sum);
    assert_eq!(has(&w, "fine"), 1);
    assert!(rep(&w) < 0);
    // A new request is refused at the berth and given farther off.
    at(&mut w, gate(150.0, 90.0, 0.0));
    assert!(dist(w.ship.pos, w.places.get("station").unwrap().frame.origin) < INTRUDE_R);
    assert_eq!(w.act(&json!({"kind": "atc_request"}))["ok"], false);
    at(&mut w, gate(600.0, 200.0, 0.0));
    assert_eq!(w.act(&json!({"kind": "atc_request"}))["ok"], true);
    assert_eq!(w.atc.phase, Phase::Cleared);
}

#[test]
fn coming_back_in_time_costs_nothing() {
    let mut w = inside(490.0);
    let had = money(&w, "player");
    for k in 0..4 {
        at(
            &mut w,
            gate(490.0, if k % 2 == 0 { 40.0 } else { -40.0 }, 0.0),
        );
        wait(&mut w, RETURN_S - 2.0);
        assert_eq!(w.atc.phase, Phase::Warned);
        at(&mut w, gate(490.0, 0.0, 0.0));
        wait(&mut w, 1.0);
        assert_eq!(w.atc.phase, Phase::Corridor);
    }
    assert_eq!(money(&w, "player"), had);
    assert_eq!((has(&w, "fine"), w.atc.violations.len()), (0, 0));
}

#[test]
fn the_third_violation_closes_the_landing_for_five_minutes() {
    let mut w = inside(490.0);
    let had = money(&w, "player");
    let mut fines = Vec::new();
    for k in 0..3 {
        // Far out: the permission goes at once.
        at(&mut w, gate(490.0, 200.0, 0.0));
        wait(&mut w, 0.3);
        assert_eq!(w.atc.phase, Phase::Withdrawn);
        fines.push(w.atc.last_fine);
        if k < 2 {
            assert_eq!(w.act(&json!({"kind": "atc_request"}))["ok"], true);
            at(&mut w, gate(490.0, 0.0, 0.0));
            wait(&mut w, 2.0);
            assert_eq!(w.atc.phase, Phase::Corridor);
        }
    }
    // Each fine is bigger; what the wallet cannot pay is a debt.
    assert_eq!(fines, vec![100, 200, 300]);
    assert_eq!(had - money(&w, "player") + w.atc.debt, 600);
    let refused = w.act(&json!({"kind": "atc_request"}));
    assert_eq!(refused["ok"], false);
    assert!(
        refused["reason"].as_str().unwrap().contains("закрыта"),
        "{refused}"
    );
    assert!(rep(&w) <= -60);
    // Landing all the same is a violation too.
    let before = w.atc.violations.len();
    let pad = w.places.get("station").unwrap().pads[0].clone();
    at(&mut w, add(pad.center, [0.0, 3.6, 0.0]));
    let mut down = HOLD.to_vec();
    down[1] = -0.3;
    for _ in 0..90 {
        w.step(&down, DT);
    }
    assert_eq!(w.ship.mode, Mode::Landed);
    assert_eq!(w.atc.violations.len(), before + 1);
    // The time passes, the pad is given again.
    let pos = gate(800.0, 0.0, 0.0);
    w.ship.mode = Mode::Flight;
    at(&mut w, pos);
    wait(&mut w, 0.1);
    w.t += BAN_S + 1.0;
    assert_eq!(w.act(&json!({"kind": "atc_request"}))["ok"], true);
}

#[test]
fn one_who_only_crosses_the_corridor_or_flies_by_has_nothing_to_pay() {
    let mut w = inside(490.0);
    let f = w.places.get("station").unwrap().frame.clone();
    // Across the corridor at 60 m/s, over the lane.
    w.put_in_space(
        f.to_system(gate(650.0, -300.0, 6.0)),
        f.dir_to_system([1.0, 0.0, 0.0]),
        f.dir_to_system([0.0, 1.0, 0.0]),
    );
    let v = f.dir_to_system([60.0, 0.0, 0.0]);
    for _ in 0..300 {
        w.ship.vel = v;
        w.step(&HOLD, DT);
    }
    assert_eq!(w.atc.phase, Phase::Cleared);
    assert_eq!(has(&w, "fine"), 0);
}

/// The straight way from the quantum beacon into the corridor and down to the
/// pad (as the route bots fly it) breaks no rule and meets no shuttle,
/// whenever the ship comes.
#[test]
fn the_way_from_the_beacon_is_free() {
    let w = World::new(1);
    let p = w.places.get("station").unwrap();
    let way: [V3; 4] = [
        p.qt_arrival.unwrap(),
        [0.0, 120.0, 260.0],
        [0.0, 23.5, 0.0],
        [0.0, 3.5, 0.0],
    ];
    let b = &w.atc.berths[0];
    let mut joined = false;
    let mut near = f64::INFINITY;
    for leg in way.windows(2) {
        let (a, c) = (leg[0], leg[1]);
        let n = (dist(a, c) / 4.0).ceil() as usize;
        for i in 0..=n {
            let l = mad(a, sub(c, a), i as f64 / n as f64);
            let s = b.spot(l);
            let inside = s.out == 0.0 && !s.beyond;
            assert!(inside || !joined, "out again at {l:?}: {s:?}");
            assert!(inside || !s.guarded, "past the corridor at {l:?}");
            joined |= inside;
            // Any shuttle may be anywhere on the lane.
            for q in &w.atc.lane.points {
                near = near.min(dist(*q, l));
            }
        }
    }
    assert!(joined);
    let need = len([5.0, 3.5, 9.0]) + len(SHUTTLE_HALF);
    assert!(
        near > need,
        "the lane passes {near:.1} m from the way, needs {need:.1}"
    );
}

#[test]
fn the_shuttles_run_clear_of_the_station_and_of_the_corridor() {
    let w = World::new(1);
    let p = w.places.get("station").unwrap();
    let r = len(SHUTTLE_HALF) + 1.0;
    let lane = &w.atc.lane;
    assert!(lane.length() > 2_000.0 && lane.length() / SHUTTLES as f64 > 60.0);
    for q in &lane.points {
        let s = w.atc.berths[0].spot(*q);
        assert!(
            s.out > r || s.beyond,
            "a shuttle enters the corridor at {q:?}"
        );
        for so in &p.solids {
            let gap: V3 =
                std::array::from_fn(|i| (so.min[i] - q[i]).max(q[i] - so.max[i]).max(0.0));
            assert!(len(gap) > r, "a shuttle meets {:?} at {q:?}", so.kind);
        }
    }
    // The way along the lane is even: 40 m/s all the time.
    for i in 0..200 {
        let t = 7.0 + f64::from(i) * 0.31;
        let v = dist(w.atc.shuttle(3, t).0, w.atc.shuttle(3, t + 0.05).0) / 0.05;
        assert!((v - SHUTTLE_SPEED).abs() < 1.5, "{v:.1} m/s");
    }
}

#[test]
fn a_ship_that_stands_in_the_traffic_is_hit() {
    let mut w = inside(490.0);
    let sum = w.econ.money_sum();
    // On the right leg of the lane, right in the way.
    let k = w
        .atc
        .lane
        .points
        .iter()
        .position(|q| q[0] > 50.0 && q[2] < 700.0)
        .unwrap();
    let q = w.atc.lane.points[k];
    at(&mut w, q);
    let hull = w.ship.component("hull").unwrap().health();
    let mut t = 0.0;
    while has(&w, "shuttle_hit") == 0 && t < 12.0 {
        w.step(&HOLD, DT);
        t += DT;
    }
    assert!(t < 12.0, "no shuttle came");
    assert!(w.ship.component("hull").unwrap().health() < hull);
    assert!(len(w.ship.vel) > 5.0, "the blow throws the ship off");
    assert!(has(&w, "fine") >= 1);
    assert_eq!(w.econ.money_sum(), sum);
}

#[test]
fn the_turrets_warn_and_then_fire_at_one_who_stays_at_the_berth() {
    let mut w = inside(250.0);
    at(&mut w, gate(120.0, 100.0, 0.0));
    wait(&mut w, RETURN_S + 0.5);
    assert_eq!(w.atc.phase, Phase::Withdrawn);
    let shield = w.ship.component("shield").unwrap().health();
    wait(&mut w, 12.0);
    assert!(has(&w, "turret_shot") > 0, "no warning shots");
    assert_eq!(
        w.ship.component("shield").unwrap().health(),
        shield,
        "a warning shot hit"
    );
    wait(&mut w, 12.0);
    assert!(w.ship.component("shield").unwrap().health() < shield);
    // Gone from the berth, they stop.
    at(&mut w, gate(600.0, 200.0, 0.0));
    wait(&mut w, 30.0);
    let shots = has(&w, "turret_shot");
    wait(&mut w, 5.0);
    assert_eq!(has(&w, "turret_shot"), shots);
}

/// The state for the devices holds what they draw.
#[test]
fn the_devices_know_the_approach() {
    let w = inside(490.0);
    let v = w.state_json()["atc"].clone();
    assert_eq!(v["phase"], "corridor");
    assert_eq!(v["pad"], "station_pad_1");
    assert!((v["s"].as_f64().unwrap() - 400.0 * (1.0f64 + 0.37 * 0.37).sqrt()).abs() < 2.0);
    let info = World::new(1).act(&json!({"kind": "atc_info"}));
    assert_eq!(info["ok"], true);
    assert!(info["lane"]["points"].as_array().unwrap().len() > 50);
}
