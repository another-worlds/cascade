//! The pilot's own vehicle (ADR 0105): the freight lift brings it up, it drives
//! over the deep hangar and up the ramp into the ship, and flies with it.
use cascade_core::mvp::World;
use cascade_core::mvp::economy::{Item, ItemKind, Loc};
use cascade_core::mvp::flight::Mode;
use cascade_core::mvp::math::{V3, dist};
use serde_json::{Value, json};

const IDLE: [f64; 12] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0];
const FD: f64 = -160.3;
const DT: f64 = 1.0 / 60.0;
/// At the terminal of the lift, eyes.
const KIOSK: V3 = [80.2, FD + 1.65, -64.5];

fn world(car: &str) -> World {
    let mut w = World::new(1);
    let home = json!({"kind": "debug_warp", "place": "city", "pad": "city_hangar_1_pad", "home": true, "car": car});
    assert_eq!(w.act(&home)["ok"], true);
    stand(&mut w, KIOSK);
    w
}
fn sys(w: &World, p: V3) -> V3 {
    w.places.get("city").unwrap().frame.to_system(p)
}
fn here(w: &World, p: V3) -> V3 {
    w.places.get("city").unwrap().frame.to_local(p)
}
fn stand(w: &mut World, at: V3) {
    let p = sys(w, at);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}
fn act(w: &mut World, at: V3, mut a: Value) -> Value {
    a["actor_pos"] = json!(sys(w, at));
    w.act(&a)
}
fn run(w: &mut World, s: f64) {
    for _ in 0..(s / DT).round() as usize {
        w.step(&IDLE, DT);
    }
}
fn rover(w: &World) -> &cascade_core::mvp::region::vehicle::Car {
    let f = &w.region.fleet;
    f.cars.iter().find(|c| c.id == "own_rover").unwrap()
}
/// The rover in the metres of the ship.
fn aboard(w: &World) -> V3 {
    let (c, s) = (rover(w), &w.ship);
    s.q.unrotate([0, 1, 2].map(|k| c.pos[k] - s.pos[k]))
}
/// Into the driver's seat from beside the door.
fn sit(w: &mut World) {
    let door = rover(w).to_system([-1.6, 1.5, -0.1]);
    let p = here(w, door);
    let r = act(
        w,
        p,
        json!({"kind": "vehicle_enter", "car": "own_rover", "seat": 0}),
    );
    assert_eq!(r["ok"], true, "{r}");
    w.set_person(&[door[0], door[1], door[2], 2.0, 0.0, 0.0, 0.0]);
}
/// Drive the nose to a point of the ship's or the place's metres at `v` m/s.
fn drive(w: &mut World, to: V3, v: f64, most: f64) -> bool {
    for _ in 0..(most / DT) as usize {
        let c = rover(w);
        let l = c.to_local(to);
        if l[2].abs() < 0.5 && l[0].abs() < 2.0 {
            w.drive(&[0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0]);
            return true;
        }
        let steer = (l[0].atan2(-l[2]) * 2.2).clamp(-1.0, 1.0);
        let go = ((v - c.speed()) * 0.8).clamp(-1.0, 1.0);
        w.drive(&[go, steer, 0.0, 0.0, 0.0, 0.0, 0.0]);
        w.step(&IDLE, DT);
    }
    false
}

/// From the plate to the place behind the ship.
fn round_to_the_stern(w: &mut World) {
    for to in [
        [70.0, FD, -67.0],
        [50.0, FD, -78.0],
        [32.0, FD, -86.0],
        [25.33, FD, -80.0],
        [25.33, FD, -71.0],
    ] {
        let p = sys(w, to);
        assert!(
            drive(w, p, 4.0, 40.0),
            "{to:?}: {:?}",
            here(w, rover(w).pos)
        );
        let y = here(w, rover(w).pos)[1];
        assert!((y - FD).abs() < 0.06, "y {y}");
    }
}
fn up_the_ramp(w: &mut World, to: f64) -> bool {
    let mut z = 12.5;
    while z > to {
        let p = w.ship.to_system([0.0, -2.5, z]);
        if !drive(w, p, 1.5, 9.0) {
            return false;
        }
        z -= 1.5;
    }
    let p = w.ship.to_system([0.0, -2.5, to]);
    drive(w, p, 1.5, 9.0)
}
fn leave(w: &mut World) -> Value {
    let r = w.act(&json!({"kind": "vehicle_leave"}));
    if let (true, Some(f)) = (r["ok"] == true, r["feet"].as_array()) {
        let f: Vec<f64> = f.iter().filter_map(Value::as_f64).collect();
        let up = w.ship.q.rotate([0.0, 1.65, 0.0]);
        let ship = f64::from(u8::from(r["place"] == "ship"));
        w.set_person(&[
            f[0] + up[0],
            f[1] + up[1],
            f[2] + up[2],
            0.0,
            0.0,
            0.0,
            ship,
        ]);
    }
    r
}
/// The rover stands in the locks of the deck, the pilot is out, the door open.
fn loaded() -> World {
    let mut w = world("plate");
    w.stern(1);
    run(&mut w, 5.0);
    sit(&mut w);
    round_to_the_stern(&mut w);
    assert!(up_the_ramp(&mut w, 3.9), "{:?}", aboard(&w));
    run(&mut w, 2.0);
    assert!(rover(&w).held.is_some(), "the deck has not taken it");
    w
}
fn crate_item(id: &str, loc: Loc) -> Item {
    Item {
        id: id.into(),
        kind: ItemKind::Crate,
        name: "Ящик проб".into(),
        mass_g: 400_000,
        owner: "player".into(),
        loc,
        contract: None,
        passport: None,
        history: Vec::new(),
        good: None,
    }
}

#[test]
fn the_lift_brings_the_rover_and_takes_it_back() {
    let mut w = world("store");
    assert!(rover(&w).stored && rover(&w).hidden);
    let call = json!({"kind": "freight_call", "car": "own_rover"});
    // The hand has to be at the terminal.
    assert_eq!(
        act(&mut w, [40.0, FD + 1.6, -60.0], call.clone())["ok"],
        false
    );
    // A crate on the plate: it has no place for a vehicle.
    let pos = sys(&w, [87.0, FD + 0.625, -67.0]);
    let place = "city".to_string();
    w.econ
        .items
        .push(crate_item("test-1", Loc::Place { place, pos }));
    assert_eq!(act(&mut w, KIOSK, call.clone())["ok"], false);
    w.econ.items.retain(|i| i.id != "test-1");
    // It waits for who stands on it.
    stand(&mut w, [86.0, FD + 1.65, -67.0]);
    let r = act(&mut w, KIOSK, call);
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 5.0);
    assert_eq!(w.freight.y, 0.0);
    assert!(w.freight.why.is_some());
    stand(&mut w, KIOSK);
    let left = w.freight_json()["left_s"].as_f64().unwrap();
    let t = w.t;
    let mut deep: f64 = 0.0;
    while w.freight.goes() || w.freight.rail > 0.0 || w.t == t {
        run(&mut w, 0.1);
        deep = deep.max(w.freight.y);
        // Nobody sees how the store puts it there.
        if !rover(&w).hidden && w.freight.y == 3.2 && w.freight.step < 4 {
            assert_eq!(w.freight.lid, 1.0);
        }
        assert!(w.t - t < 40.0);
    }
    assert_eq!(deep, 3.2);
    assert!(
        (w.t - t - left).abs() < 2.5,
        "{} s, promised {left}",
        w.t - t
    );
    let p = here(&w, rover(&w).pos);
    assert!(dist(p, [87.5, FD, -67.0]) < 0.05, "{p:?}");
    assert!(!rover(&w).stored && rover(&w).held.is_none());
    // No crate comes up under it.
    let place = "city".to_string();
    w.econ
        .items
        .push(crate_item("test-2", Loc::Storage { place }));
    let r = act(&mut w, KIOSK, json!({"kind": "lift_up", "item": "test-2"}));
    assert_eq!(r["ok"], false, "{r}");
    // And back.
    let r = act(&mut w, KIOSK, json!({"kind": "freight_store"}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 25.0);
    assert!(rover(&w).stored && rover(&w).hidden);
    assert!(!w.freight.goes() && w.freight.y == 0.0);
}

#[test]
fn it_drives_over_the_hall_and_a_wall_stops_it() {
    let mut w = world("plate");
    sit(&mut w);
    for to in [[70.0, FD, -67.0], [66.0, FD, -86.0]] {
        let p = sys(&w, to);
        assert!(drive(&mut w, p, 5.0, 30.0));
    }
    assert_eq!(rover(&w).hull, 100);
    // Into the north wall at the end of the hall.
    let p = sys(&w, [66.0, FD, -110.0]);
    assert!(!drive(&mut w, p, 6.0, 8.0));
    let p = here(&w, rover(&w).pos);
    assert!(p[2] > -96.0 && (p[1] - FD).abs() < 0.2, "{p:?}");
    assert!(rover(&w).hull < 100, "a blow is damage here too");
}

#[test]
fn it_goes_up_the_ramp_and_flies_with_the_ship() {
    let mut w = loaded();
    let was = aboard(&w);
    assert!((was[1] + 2.5).abs() < 0.03 && was[0].abs() < 0.1, "{was:?}");
    assert_eq!(rover(&w).hull, 100);
    // Out beside it onto the deck.
    let r = leave(&mut w);
    assert_eq!(
        (&r["ok"], &r["place"]),
        (&json!(true), &json!("ship")),
        "{r}"
    );
    let f: Vec<f64> = (r["feet"].as_array().unwrap().iter())
        .map(|x| x.as_f64().unwrap())
        .collect();
    let l = w.ship.q.unrotate([0, 1, 2].map(|k| f[k] - w.ship.pos[k]));
    assert!(
        l[0].abs() < 1.95 && (l[1] + 2.5).abs() < 0.01 && l[2] > 1.7 && l[2] < 8.5,
        "{l:?}"
    );
    // The door shuts behind it, and the ship weighs more.
    w.stern(0);
    run(&mut w, 5.0);
    assert_eq!(w.stern(-1)[..2], [0.0, 0.0]);
    assert!(w.systems.load_g >= 1_400_000);
    // Through space.
    let up = json!({"kind": "debug_warp", "pos": [1_400_000.0, 0.0, 0.0]});
    assert_eq!(w.act(&up)["ok"], true);
    let mut go = IDLE;
    go[2] = -1.0;
    for _ in 0..600 {
        w.step(&go, DT);
        assert!(dist(aboard(&w), was) < 1e-3, "{:?}", aboard(&w));
    }
    assert_eq!(w.ship.mode, Mode::Flight);
    // On the moon, down the ramp.
    let land = json!({"kind": "debug_warp", "place": "settlement", "pad": "settlement_pad_1"});
    let r = w.act(&land);
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 1.0);
    assert!(dist(aboard(&w), was) < 1e-3);
    w.stern(1);
    run(&mut w, 5.0);
    sit(&mut w);
    for _ in 0..(12.0 / DT) as usize {
        let v = rover(&w).speed();
        w.drive(&[
            ((-1.4 - v) * 0.8).clamp(-1.0, 0.0),
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
        ]);
        w.step(&IDLE, DT);
    }
    let l = aboard(&w);
    assert!(rover(&w).held.is_none() && l[2] > 14.0, "{l:?}");
    assert!((l[1] + 3.5).abs() < 0.35, "{l:?}");
}

#[test]
fn crates_in_the_bay_keep_it_out_and_it_keeps_them_out() {
    let mut w = world("plate");
    for cell in 0..6 {
        w.econ
            .items
            .push(crate_item(&format!("test-{cell}"), Loc::Cell { cell }));
    }
    w.stern(1);
    run(&mut w, 5.0);
    sit(&mut w);
    round_to_the_stern(&mut w);
    assert!(!up_the_ramp(&mut w, 3.9), "{:?}", aboard(&w));
    assert!(aboard(&w)[2] > 7.6, "{:?}", aboard(&w));
    // The other way round: a crate finds no free cell under the rover.
    let w = loaded();
    let under: Vec<bool> = (0..6).map(|c| w.cell_free(c)).collect();
    assert_eq!(under, [false; 6].map(|_| false), "{:?}", aboard(&w));
}

#[test]
fn the_ramp_waits_for_it_and_the_ship_for_the_ramp() {
    let mut w = world("plate");
    w.stern(1);
    run(&mut w, 5.0);
    sit(&mut w);
    round_to_the_stern(&mut w);
    let p = w.ship.to_system([0.0, -2.5, 9.5]);
    assert!(drive(&mut w, p, 1.2, 15.0));
    w.drive(&[0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0]);
    w.stern(0);
    run(&mut w, 3.0);
    assert_eq!(w.stern(-1)[1], 1.0);
    assert_eq!(w.stern_why(), "на рампе машина");
    // On a pad under the sky: the pilot pulls up, the door shuts first.
    let mut w = world("bay");
    run(&mut w, 0.5);
    let land = json!({"kind": "debug_warp", "place": "settlement", "pad": "settlement_pad_1"});
    assert_eq!(w.act(&land)["ok"], true);
    w.stern(3);
    let mut up = IDLE;
    up[1] = 1.0;
    let (y, mut shut) = (w.ship.pos, false);
    for _ in 0..(8.0 / DT) as usize {
        w.step(&up, DT);
        shut |= w.stern(-1)[1] == 0.0;
        assert!(
            shut || dist(w.ship.pos, y) < 0.01,
            "it took off with the ramp down"
        );
    }
    assert!(w.ship.mode == Mode::Flight && dist(w.ship.pos, y) > 1.0);
    assert_eq!(w.stern(-1)[3], 1.0);
}

#[test]
fn it_rides_with_the_room_and_waits_in_the_stored_ship() {
    // On the floor of the room beside the pallet.
    let mut w = world("hall");
    let p = sys(&w, [31.9, FD, -50.0]);
    let i = w
        .region
        .fleet
        .cars
        .iter()
        .position(|c| c.id == "own_rover")
        .unwrap();
    w.region.fleet.cars[i].pos = p;
    run(&mut w, 2.0);
    let post = [44.5, -158.9, -46.0];
    let r = act(&mut w, post, json!({"kind": "hangar_room", "to": "top"}));
    assert_eq!(r["ok"], true, "{r}");
    stand(&mut w, post);
    run(&mut w, 60.0);
    let l = here(&w, rover(&w).pos);
    assert!(
        (l[1] + 20.3).abs() < 0.05 && (l[2] - 5.5).abs() < 0.1,
        "{l:?}"
    );
    // In the bay of a ship that goes into the store.
    let mut w = world("bay");
    run(&mut w, 1.0);
    let was = aboard(&w);
    let r = act(
        &mut w,
        post,
        json!({"kind": "hangar_order", "ship": 1, "goal": "stand"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    stand(&mut w, post);
    run(&mut w, 100.0);
    assert_eq!(w.hangar.vault.active, 1);
    let (pos, q) = w.own_pose(0).unwrap();
    let l = q.unrotate([0, 1, 2].map(|k| rover(&w).pos[k] - pos[k]));
    assert!(dist(l, was) < 1e-3, "{l:?} {was:?}");
    assert!(dist(rover(&w).pos, w.ship.pos) > 12.0);
    let says = w.freight_json()["cars"][0]["says"].clone();
    assert_eq!(says, "в трюме, «Кречет»");
}

#[test]
fn a_rover_that_was_left_outside_is_brought_home_for_money() {
    let mut w = world("plate");
    let i = (w.region.fleet.cars.iter())
        .position(|c| c.id == "own_rover")
        .unwrap();
    let tow = json!({"kind": "freight_tow", "car": "own_rover"});
    assert_eq!(
        act(&mut w, KIOSK, tow.clone())["ok"],
        false,
        "it is at hand"
    );
    // On the pad of the moon town.
    let pad = w.places.get("settlement").unwrap();
    let at = pad.frame.to_system([60.0, 1.0, 60.0]);
    w.region.fleet.cars[i].pos = at;
    run(&mut w, 3.0);
    let (sum, had) = (
        w.econ.accounts.values().sum::<i64>(),
        w.econ.accounts["player"],
    );
    let r = act(&mut w, KIOSK, tow);
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.econ.accounts["player"], had - 60);
    assert_eq!(w.econ.accounts.values().sum::<i64>(), sum);
    for _ in 0..170 {
        w.step(&IDLE, 1.0);
    }
    assert!(!rover(&w).stored);
    for _ in 0..12 {
        w.step(&IDLE, 1.0);
    }
    assert!(rover(&w).stored && rover(&w).hidden);
}

#[test]
fn a_floor_does_not_go_from_under_it_and_a_drop_has_a_bottom() {
    let mut w = World::new(1);
    let r = w.act(&json!({"kind": "debug_warp", "place": "city", "pad": "city_hangar_1_pad"}));
    assert_eq!(r["ok"], true);
    let i = (w.region.fleet.cars.iter())
        .position(|c| c.id == "own_rover")
        .unwrap();
    let on = sys(&w, [9.0, 20.1, 88.0]);
    {
        let c = &mut w.region.fleet.cars[i];
        (c.pos, c.hidden, c.stored) = (on, false, false);
    }
    // The pilot in the seat sends the floor down.
    let p = w.ship.pos;
    w.set_person(&[p[0], p[1], p[2], 1.0, 0.0, 0.0, 1.0]);
    let r = w.act(&json!({"kind": "hangar_down"}));
    assert_eq!(r["ok"], true, "{r}");
    run(&mut w, 30.0);
    let l = here(&w, rover(&w).pos);
    assert!((l[1] - 20.0).abs() < 0.2, "{l:?}");
    let gate = w.hangar.state_json()["gates"][0].clone();
    assert!(
        gate["why"].as_str().is_some_and(|s| s.contains("машина")),
        "{gate}"
    );
    // Over the edge of the town: it falls, and it lies somewhere.
    let far = sys(&w, [-600.0, 60.0, 900.0]);
    w.region.fleet.cars[i].pos = far;
    run(&mut w, 25.0);
    let a = here(&w, rover(&w).pos)[1];
    run(&mut w, 5.0);
    let b = here(&w, rover(&w).pos)[1];
    assert!((a - b).abs() < 0.5, "it still falls: {a} {b}");
}
