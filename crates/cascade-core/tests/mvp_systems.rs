//! What the pilot sets and what it does: the power pips, the boost's store
//! and the heat, the cargo's weight, the cockpit's power, the landing help.
use cascade_core::mvp::World;
use cascade_core::mvp::economy::{Item, ItemKind, Loc};
use cascade_core::mvp::flight::{A_MAIN, Mode};
use cascade_core::mvp::math::{dist, len};
use cascade_core::mvp::systems::{BOOST_PUSH, BOOST_S, DRY_G, K_GUNS, K_THRUST, START_S};
use serde_json::{Value, json};

const DT: f64 = 1.0 / 60.0;

fn input(z: f64, boost: bool, coupled: bool) -> [f64; 12] {
    let b = |x: bool| f64::from(u8::from(x));
    [
        0.0,
        0.0,
        z,
        0.0,
        0.0,
        0.0,
        b(boost),
        b(coupled),
        0.0,
        0.0,
        0.0,
        0.0,
    ]
}
fn act(w: &mut World, a: Value) -> Value {
    w.act(&a)
}
fn ok(w: &mut World, a: Value) -> Value {
    let r = act(w, a.clone());
    assert_eq!(r["ok"], true, "{a} → {r}");
    r
}
/// In empty space, 400 km over the planet.
fn space() -> World {
    let mut w = World::new(1);
    w.put_in_space([1_400_000.0, 0.0, 0.0], [0.0, 0.0, -1.0], [1.0, 0.0, 0.0]);
    w
}
/// The acceleration at full thrust ahead, decoupled, once it has built up.
fn push(w: &mut World, boost: bool) -> f64 {
    for _ in 0..60 {
        w.step(&input(-1.0, boost, false), DT);
    }
    len(w.ship.acc)
}

#[test]
fn the_pips_change_the_thrust_and_the_guns() {
    let mut w = space();
    assert!((push(&mut w, false) - A_MAIN).abs() < 1e-6);
    for _ in 0..2 {
        ok(&mut w, json!({"kind": "power_pip", "to": "engines"}));
    }
    assert_eq!(w.systems.power, [4, 1, 1]);
    assert!((push(&mut w, false) - A_MAIN * K_THRUST[4]).abs() < 1e-6);
    // The guns charge slower with one pip, faster with four.
    let charge = |w: &mut World| {
        w.guns.energy = 0.0;
        for _ in 0..60 {
            w.step(&input(0.0, false, true), DT);
        }
        w.guns.energy
    };
    let slow = charge(&mut w);
    for _ in 0..3 {
        ok(&mut w, json!({"kind": "power_pip", "to": "weapons"}));
    }
    assert_eq!(w.systems.power.iter().sum::<i64>(), 6);
    assert_eq!(w.systems.power[1], 4);
    let fast = charge(&mut w);
    assert!(
        (fast / slow - K_GUNS[4] / K_GUNS[1]).abs() < 0.02,
        "{slow} {fast}"
    );
    ok(&mut w, json!({"kind": "power_balance"}));
    assert_eq!(w.systems.power, [2, 2, 2]);
}

#[test]
fn the_boost_pushes_empties_and_comes_back() {
    let mut w = space();
    assert!((push(&mut w, true) - A_MAIN * (1.0 + BOOST_PUSH)).abs() < 1e-6);
    // Far from everything it is a cruise: a fifth of the store.
    for _ in 0..600 {
        w.step(&input(-1.0, true, true), DT);
    }
    assert!(w.systems.boost > 90.0, "{}", w.systems.boost);
    // By a station the store is dry after a minute, then it charges.
    let f = w.places.get("station").unwrap().frame.clone();
    w.put_in_space(
        f.to_system([0.0, 700.0, 3_000.0]),
        f.dir_to_system([1.0, 0.0, 0.0]),
        f.dir_to_system([0.0, 1.0, 0.0]),
    );
    w.systems.boost = 10.0;
    let mut t = 0.0;
    while !w.systems.spent && t < BOOST_S {
        w.step(&input(-0.2, true, true), DT);
        t += DT;
    }
    assert!((t - BOOST_S * 0.1).abs() < 0.5, "{t}");
    w.step(&input(-0.2, true, true), DT);
    assert!(!w.systems.boosting, "no boost from a dry store");
    for _ in 0..(4.0 / DT) as usize {
        w.step(&input(0.0, false, true), DT);
    }
    assert!(!w.systems.spent);
}

#[test]
fn heat_locks_the_boost_and_the_guns_until_it_falls() {
    let mut w = space();
    w.systems.heat = 99.0;
    let mut shots = 0;
    for _ in 0..120 {
        if act(&mut w, json!({"kind": "guns_fire"}))["ok"] == true {
            shots += 1;
        }
        w.step(&input(0.0, true, true), DT);
    }
    assert!(shots > 0 && w.systems.hot, "{shots} {}", w.systems.heat);
    let r = act(&mut w, json!({"kind": "guns_fire"}));
    assert_eq!(r["ok"], false);
    for _ in 0..(18.0 / DT) as usize {
        w.step(&input(0.0, false, true), DT);
    }
    assert!(!w.systems.hot, "{}", w.systems.heat);
    ok(&mut w, json!({"kind": "guns_fire"}));
}

#[test]
fn the_cargo_takes_its_share_of_the_acceleration() {
    let mut w = space();
    let empty = push(&mut w, false);
    w.econ.items.push(Item {
        id: "load".into(),
        kind: ItemKind::Batch,
        name: "Руда".into(),
        mass_g: 900_000,
        owner: "player".into(),
        loc: Loc::ShipStorage,
        contract: None,
        passport: None,
        history: Vec::new(),
        good: None,
    });
    let loaded = push(&mut w, false);
    let load: i64 = w
        .econ
        .items
        .iter()
        .filter(|i| i.loc == Loc::ShipStorage)
        .map(|i| i.mass_g)
        .sum();
    assert_eq!(load, 900_000);
    let want = DRY_G as f64 / (DRY_G + load) as f64;
    assert!((loaded / empty - want).abs() < 1e-6, "{empty} {loaded}");
}

#[test]
fn the_cockpit_sleeps_on_the_ground_and_starts_again() {
    let mut w = World::new(1);
    assert_eq!(w.ship.mode, Mode::Landed);
    let up = |w: &mut World, s: f64| {
        let mut a = input(0.0, false, true);
        a[1] = 1.0;
        for _ in 0..(s / DT) as usize {
            w.step(&a, DT);
        }
    };
    ok(&mut w, json!({"kind": "cockpit_power", "on": false}));
    up(&mut w, 1.0);
    assert_eq!(w.ship.mode, Mode::Landed, "no take-off without power");
    ok(&mut w, json!({"kind": "cockpit_power", "on": true}));
    up(&mut w, START_S - 0.5);
    assert_eq!(w.ship.mode, Mode::Landed, "the start runs");
    up(&mut w, 1.5);
    assert_eq!(w.ship.mode, Mode::Flight);
    // In flight nobody switches it off.
    assert_eq!(
        act(&mut w, json!({"kind": "cockpit_power", "on": false}))["ok"],
        false
    );
}

#[test]
fn the_landing_help_flies_the_corridor_and_lands() {
    let mut w = World::new(1);
    let f = w.places.get("station").unwrap().frame.clone();
    // Beside the corridor's entrance, turned away.
    w.put_in_space(
        f.to_system([-60.0, 24.0 + 0.37 * 900.0, 900.0]),
        f.dir_to_system([0.4, 0.0, -1.0]),
        f.dir_to_system([0.0, 1.0, 0.0]),
    );
    let still = |w: &mut World, n: usize, land: bool| {
        let mut a = input(0.0, false, true);
        a[11] = f64::from(u8::from(land));
        for _ in 0..n {
            w.step(&a, DT);
        }
    };
    still(&mut w, 60, true);
    let _ = act(&mut w, json!({"kind": "atc_request"}));
    let r = ok(&mut w, json!({"kind": "autoland", "on": true}));
    assert_eq!(r["place"], "station");
    let mut t = 0.0;
    let mut worst: f64 = 0.0;
    while w.ship.mode != Mode::Landed && t < 180.0 {
        still(&mut w, 1, true);
        t += DT;
        let s = w.atc.berths[0].spot(f.to_local(w.ship.pos));
        if s.s > 0.0 && !s.beyond && t > 12.0 {
            worst = worst.max(s.out);
        }
    }
    assert_eq!(w.ship.mode, Mode::Landed, "in {t} s, {:?}", w.assist);
    assert!(worst < 1.0, "it stayed in the corridor: {worst}");
    assert!(w.assist.is_none());
    assert_eq!(w.atc.violations.len(), 0);
    assert_eq!(w.systems.hull, [100; 6]);
    println!("landed in {t:.1} s");
}

#[test]
fn a_touch_of_the_controls_takes_the_ship_back() {
    let mut w = World::new(1);
    let f = w.places.get("settlement").unwrap().frame.clone();
    let pad = w.places.get("settlement").unwrap().pads[0].center;
    w.put_in_space(
        f.to_system([pad[0] + 60.0, pad[1] + 70.0, pad[2] + 40.0]),
        f.dir_to_system([0.0, 0.0, -1.0]),
        f.dir_to_system([0.0, 1.0, 0.0]),
    );
    let mut a = input(0.0, false, true);
    a[11] = 1.0;
    ok(&mut w, json!({"kind": "autoland", "on": true}));
    let p0 = w.ship.pos;
    for _ in 0..120 {
        w.step(&a, DT);
    }
    assert!(dist(p0, w.ship.pos) > 5.0 && w.assist.is_some());
    a[0] = 0.5;
    w.step(&a, DT);
    assert!(w.assist.is_none(), "the pilot's hands are first");
    a[0] = 0.0;
    ok(&mut w, json!({"kind": "autoland", "on": true}));
    for _ in 0..(90.0 / DT) as usize {
        w.step(&a, DT);
        if w.ship.mode == Mode::Landed {
            break;
        }
    }
    assert_eq!(w.ship.mode, Mode::Landed);
}

/// Every broken part shows in what the ship can do, and the service mends it.
#[test]
fn a_broken_part_shows_in_the_ship() {
    use cascade_core::mvp::flight::{A_SIDE, LAND_SPEED, LAND_SPEED_WORN};
    let mut w = space();
    let side = |w: &mut World| {
        let mut a = input(0.0, false, false);
        a[0] = 1.0;
        for _ in 0..60 {
            w.step(&a, DT);
        }
        len(w.ship.acc)
    };
    assert!((side(&mut w) - A_SIDE).abs() < 1e-6);
    let at = w.ship.pos;
    w.record_wear("thrusters", 75, "test", at);
    assert!((side(&mut w) - A_SIDE * 0.8).abs() < 1e-6);
    // The main engine does not care.
    assert!((push(&mut w, false) - A_MAIN).abs() < 1e-6);
    assert_eq!(w.ship.land_speed(), LAND_SPEED);
    w.record_wear("gear", 60, "test", at);
    assert_eq!(w.ship.land_speed(), LAND_SPEED_WORN);
    w.record_wear("laser", 60, "test", at);
    w.record_wear("quantum", 95, "test", at);
    let r = act(&mut w, json!({"kind": "laser_target", "rock": "none"}));
    assert_eq!(r["ok"], false);
}
