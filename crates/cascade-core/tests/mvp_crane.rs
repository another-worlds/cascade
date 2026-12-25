//! The bridge crane of the deep hangar and what lies on the floor of the room
//! that rides (`mvp/hangars/crane.rs`, `room.rs`, ADR 0104): a stack goes up,
//! over and down again whole, nothing is pushed or dropped, the machine needs a
//! hand and stops for a person; crates ride with the room.
use cascade_core::mvp::World;
use cascade_core::mvp::economy::{Item, ItemKind, Loc, SCU};
use cascade_core::mvp::math::{V3, dist};
use serde_json::{Value, json};

const IDLE: [f64; 12] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0];
const FD: f64 = -160.3;
/// Where the pilot stands at the controls, eyes.
const POST: V3 = [59.0, FD + 1.65, -53.0];

fn world() -> World {
    let mut w = World::new(1);
    let home =
        json!({"kind": "debug_warp", "place": "city", "pad": "city_hangar_1_pad", "home": true});
    assert_eq!(w.act(&home)["ok"], true);
    stand(&mut w, POST);
    w
}
fn sys(w: &World, p: V3) -> V3 {
    w.places.get("city").unwrap().frame.to_system(p)
}
fn stand(w: &mut World, at: V3) {
    let p = sys(w, at);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}
fn act(w: &mut World, at: V3, mut a: Value) -> Value {
    a["actor_pos"] = json!(sys(w, at));
    w.act(&a)
}
/// A crate with its middle here; its number.
fn crate_at(w: &mut World, n: usize, at: V3) -> String {
    let id = format!("test-{n}");
    let pos = sys(w, at);
    w.econ.items.push(Item {
        id: id.clone(),
        kind: ItemKind::Crate,
        name: "Ящик проб".into(),
        mass_g: 400_000,
        owner: "player".into(),
        loc: Loc::Place {
            place: "city".into(),
            pos,
        },
        contract: None,
        passport: None,
        history: Vec::new(),
        good: None,
    });
    id
}
fn at(w: &World, id: &str) -> V3 {
    let f = &w.places.get("city").unwrap().frame;
    match &w.econ.items.iter().find(|i| i.id == id).unwrap().loc {
        Loc::Place { pos, .. } => f.to_local(*pos),
        l => panic!("{l:?}"),
    }
}
/// The levers held this way until it stands still or `secs` have gone.
fn drive(w: &mut World, v: V3, secs: f64) {
    let from = w.real;
    while w.real - from < secs {
        let r = act(w, POST, json!({"kind": "crane_drive", "v": v}));
        assert_eq!(r["ok"], true, "{r}");
        w.step(&IDLE, 0.05);
        if w.real - from > 1.0 && w.hangar.crane.v == [0.0; 3] {
            break;
        }
    }
    for _ in 0..80 {
        w.step(&IDLE, 0.05);
    }
}
/// Over a point, with the gripper as high as it goes.
fn over(w: &mut World, x: f64, z: f64) {
    drive(w, [0.0, 1.0, 0.0], 30.0);
    for _ in 0..12 {
        let c = w.hangar.crane.at;
        let d = [x - c[0], z - c[2]];
        if d[0].abs() < 0.05 && d[1].abs() < 0.05 {
            return;
        }
        let k = |d: f64| (d / 3.0).clamp(-1.0, 1.0);
        for _ in 0..60 {
            let c = w.hangar.crane.at;
            let v = [k(x - c[0]), 0.0, k(z - c[2])];
            assert_eq!(
                act(w, POST, json!({"kind": "crane_drive", "v": v}))["ok"],
                true
            );
            w.step(&IDLE, 0.05);
        }
    }
    let c = w.hangar.crane.at;
    assert!((c[0] - x).abs() < 0.2 && (c[2] - z).abs() < 0.2, "{c:?}");
}

#[test]
fn a_stack_goes_over_the_hall_whole() {
    let mut w = world();
    let h = SCU * 0.5;
    let mut ids = Vec::new();
    for (n, (x, y, z)) in [
        (-0.7, 0.0, -0.7),
        (0.7, 0.0, -0.7),
        (-0.7, 0.0, 0.7),
        (0.7, 0.0, 0.7),
        (0.7, 1.0, 0.7),
    ]
    .into_iter()
    .enumerate()
    {
        ids.push(crate_at(&mut w, n, [80.0 + x, FD + h + y * SCU, -67.0 + z]));
    }
    let shape: Vec<f64> = ids
        .iter()
        .map(|i| dist(at(&w, i), at(&w, &ids[0])))
        .collect();
    over(&mut w, 80.0, -67.0);
    // Too high to take, too high to let go.
    let r = act(&mut w, POST, json!({"kind": "crane_grip"}));
    assert!(r["reason"].as_str().unwrap().contains("до груза"), "{r}");
    drive(&mut w, [0.0, -1.0, 0.0], 30.0);
    let r = act(&mut w, POST, json!({"kind": "crane_grip"}));
    assert_eq!(r["lifted"], 5, "{r}");
    drive(&mut w, [0.0, 1.0, 0.0], 4.0);
    let r = act(&mut w, POST, json!({"kind": "crane_grip"}));
    assert!(r["reason"].as_str().unwrap().contains("до опоры"), "{r}");
    over(&mut w, 50.0, -60.0);
    drive(&mut w, [0.0, -1.0, 0.0], 30.0);
    let r = act(&mut w, POST, json!({"kind": "crane_grip"}));
    assert_eq!(r["set_down"], 5, "{r}");
    for (i, d) in ids.iter().zip(&shape) {
        assert!(
            (dist(at(&w, i), at(&w, &ids[0])) - d).abs() < 1e-6,
            "the stack fell apart"
        );
    }
    let p = at(&w, &ids[0]);
    assert!((p[1] - FD - h).abs() < 0.01, "not on the floor: {p:?}");
    assert!(
        (p[0] - 49.3).abs() < 0.3 && (p[2] + 60.7).abs() < 0.3,
        "{p:?}"
    );
    // They stay there when the crane goes away.
    drive(&mut w, [1.0, 1.0, 0.0], 5.0);
    assert!(dist(at(&w, &ids[0]), p) < 1e-9);
}

#[test]
fn it_stops_before_things_and_people_and_without_a_hand() {
    let mut w = world();
    let h = SCU * 0.5;
    crate_at(&mut w, 0, [66.0, FD + h, -70.0]);
    let tall: Vec<String> = (0..3)
        .map(|n| crate_at(&mut w, 1 + n, [58.0, FD + h + n as f64 * SCU, -70.0]))
        .collect();
    over(&mut w, 66.0, -70.0);
    drive(&mut w, [0.0, -1.0, 0.0], 30.0);
    assert_eq!(
        act(&mut w, POST, json!({"kind": "crane_grip"}))["lifted"],
        1
    );
    drive(&mut w, [0.0, 0.6, 0.0], 1.2);
    // Low over the floor it comes to the stack and does not push it.
    let was = at(&w, &tall[0]);
    drive(&mut w, [-1.0, 0.0, 0.0], 12.0);
    assert!(
        w.hangar.crane.at[0] > 58.0 + h + h,
        "{:?}",
        w.hangar.crane.at
    );
    assert!(dist(at(&w, &tall[0]), was) < 1e-9);
    // A person under the load: it does not come down.
    drive(&mut w, [0.0, 1.0, 0.0], 30.0);
    let c = w.hangar.crane.at;
    for _ in 0..300 {
        act(
            &mut w,
            POST,
            json!({"kind": "crane_drive", "v": [0.0, -1.0, 0.0]}),
        );
        stand(&mut w, [c[0], FD + 1.65, c[2]]);
        w.step(&IDLE, 0.05);
    }
    assert!(
        w.crane_json()["up"].as_f64().unwrap() > 1.9,
        "{}",
        w.crane_json()
    );
    assert_eq!(w.crane_json()["why"], "человек под грузом");
    // Nobody at the levers: a word lasts half a second. Far from them: a refusal.
    stand(&mut w, POST);
    drive(&mut w, [0.0, 1.0, 0.0], 30.0);
    act(
        &mut w,
        POST,
        json!({"kind": "crane_drive", "v": [1.0, 0.0, 0.0]}),
    );
    for _ in 0..100 {
        w.step(&IDLE, 0.05);
    }
    assert_eq!(w.hangar.crane.v, [0.0; 3]);
    let r = act(
        &mut w,
        [70.0, FD + 1.65, -60.0],
        json!({"kind": "crane_drive", "v": [1.0, 0.0, 0.0]}),
    );
    assert!(r["reason"].as_str().unwrap().contains("далеко"), "{r}");
}

#[test]
fn what_lies_in_the_room_rides_with_it() {
    let mut w = world();
    let h = SCU * 0.5;
    let inside = crate_at(&mut w, 0, [32.5, FD + h, -60.0]);
    let outside = crate_at(&mut w, 1, [37.5, FD + h, -60.0]);
    let (a, b) = (at(&w, &inside), at(&w, &outside));
    let near = [44.5, -158.6, -46.0];
    stand(&mut w, near);
    assert_eq!(
        act(&mut w, near, json!({"kind": "hangar_room", "to": "top"}))["ok"],
        true
    );
    let from = w.real;
    while !w.hangar.room_on_top() {
        w.step(&IDLE, 0.05);
        assert!(w.real - from < 90.0);
    }
    w.step(&IDLE, 0.05);
    let c = at(&w, &inside);
    assert!(
        (c[1] - a[1] - 140.0).abs() < 0.01 && (c[2] - a[2] - 55.5).abs() < 0.01,
        "{c:?}"
    );
    assert!(dist(at(&w, &outside), b) < 1e-9);
    while !w.hangar.room_docked() {
        w.step(&IDLE, 0.05);
        assert!(w.real - from < 300.0);
    }
    w.step(&IDLE, 0.05);
    assert!(dist(at(&w, &inside), a) < 0.01, "{:?}", at(&w, &inside));
}
