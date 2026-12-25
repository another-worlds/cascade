//! Every unit of every machine of every vehicle, pulled out by hand: does the
//! vehicle notice? And who waits long before another vehicle: does he ever
//! drive through it?
//!
//! Alex, 25 December: he pulled the main fuse out of the battery of somebody's
//! truck, and it drove on; with the cooling the same; and after a long wait one
//! vehicle drove through another.
//!
//! What does not work yet stands in `DEAF` and `GHOSTS`. The lists may only
//! grow shorter: a new gap is red, and a gap that is closed is red too until
//! its line is taken out. So nobody waits for the repair and nobody forgets it.
use super::*;

/// `vehicle/machine`: a unit of it can be pulled out and nobody at the wheel notices.
const DEAF: &[&str] = &[
    "rover/wheel",
    "rover/battery",
    "rover/motor",
    "rover/computer",
    "rover/cooler",
    "rover/steer",
    "truck/wheel",
    "truck/battery",
    "truck/motor",
    "truck/computer",
    "truck/cooler",
    "truck/steer",
    "apc/wheel",
    "apc/battery",
    "apc/motor",
    "apc/computer",
    "apc/cooler",
    "apc/steer",
    "apc/gun",
    "buggy/wheel",
    "buggy/battery",
    "buggy/motor",
    "buggy/computer",
    "buggy/cooler",
    "buggy/steer",
    "buggy/gun",
];
/// The same for a driver of the world, who has to come to a stop.
const DEAF_DRIVERS: &[&str] = &[
    "battery/fuse",
    "battery/contact",
    "battery/cell",
    "motor/fuse",
    "motor/contact",
    "motor/key",
    "steer/fuse",
    "steer/hose",
    "steer/spool",
];
/// Before whom a driver of the world waits and then drives through him in plain sight.
const GHOSTS: &[&str] = &["a truck that waits", "a truck head-on"];

/// What the lists say against what was found.
fn settle(what: &str, known: &[&str], found: &[String]) {
    let new: Vec<_> = (found.iter())
        .filter(|f| !known.contains(&f.as_str()))
        .collect();
    let gone: Vec<_> = (known.iter())
        .filter(|k| !found.iter().any(|f| f == *k))
        .collect();
    assert!(new.is_empty(), "{what}: {new:?}");
    assert!(
        gone.is_empty(),
        "{what}: mended, take them out of the list: {gone:?}"
    );
}

/// The unit is pulled out as a hand does it: the machine open, the power off.
fn pull(w: &mut World, car: usize, part: &str, unit: &str) {
    let id = w.region.fleet.cars[car].id.clone();
    let at = w.repair_pos(&id, part).unwrap();
    let id = format!("{id}/{part}");
    let mut act = |kind: &str, more: Value| {
        let mut a = more;
        a["kind"] = json!(kind);
        a["id"] = json!(id);
        a["actor_pos"] = json!(at);
        w.act(&a)
    };
    // Some motions want the power on, most want it off.
    let mut power = false;
    act("forge_repair_power", json!({"on": power}));
    for k in 0.. {
        let r = act("forge_repair_open", json!({"open": true}));
        if r["ok"] == true {
            break;
        }
        assert!(k < 6, "{id} does not open: {r}");
        power = !power;
        act("forge_repair_power", json!({"on": power}));
    }
    act("forge_repair_power", json!({"on": false}));
    for _ in 0..12 {
        let r = act("forge_repair_pull", json!({"unit": unit}));
        if r["ok"] == true {
            return;
        }
        let r = act("forge_repair_bolt", json!({}));
        assert_eq!(r["ok"], true, "{id}: {unit} does not come out: {r}");
    }
    panic!("{id}: {unit} stays in");
}

/// The machines of a kind of vehicle with their units: one wheel stands for all.
fn machines(w: &World, kind: &str) -> Vec<(String, String, Vec<String>)> {
    let d = w.region.data.vehicles[kind].clone();
    let f = &w.region.forge.data;
    (part_names(&d).into_iter())
        .filter(|p| !p.starts_with("wheel_") || *p == "wheel_fl")
        .map(|p| {
            let m = p.split('_').next().unwrap();
            let units = f.machines[m].units.iter().map(|u| u.id.clone()).collect();
            (p.to_string(), m.to_string(), units)
        })
        .collect()
}

/// What the player has of a vehicle: metres in eight seconds of throttle, how
/// far it turns in three, and what it tells the page; for the cooling the
/// metres of a minute too, for heat takes its time; at the gun the shots of
/// three seconds and how far the barrel comes round.
fn abilities(w: &mut World, i: usize, machine: &str) -> ([f64; 3], Value) {
    if machine == "gun" {
        let from = w.region.fleet.cars[i].shots;
        for _ in 0..180 {
            w.drive(&[0.0, 0.0, 1.0, 0.0, 1.2, 0.1, 0.0, 1.0]);
            w.region_tick(1.0 / 60.0);
            w.t += 1.0 / 60.0;
        }
        let c = &w.region.fleet.cars[i];
        let shots = (c.shots - from) as f64;
        return ([shots, c.turret[0].abs(), 1.0], Value::Null);
    }
    let r = w.region.roads.route("settlement", "hub").unwrap();
    let p = w.region.roads.along(&r, 400.0, 2.0);
    w.fleet_place(i, p.x, p.z, p.yaw);
    run(w, 1.0, [0.0; 7]);
    let from = w.region.fleet.cars[i].pos;
    run(w, 8.0, [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
    let way = dist(from, w.region.fleet.cars[i].pos);
    let mut told = (w.vehicle_json().as_array().unwrap().iter())
        .find(|c| c["idx"] == json!(i))
        .cloned()
        .unwrap();
    for k in ["x", "z", "v", "energy", "id", "seats"] {
        told[k] = Value::Null;
    }
    run(w, 5.0, [0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0]);
    let yaw = w.fleet_at(i).1;
    run(w, 3.0, [0.35, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
    let turn = wrap(w.fleet_at(i).1 - yaw).abs();
    // In circles, so that the road does not end.
    let (mut long, mut last) = (1.0, w.region.fleet.cars[i].pos);
    for _ in 0..if machine == "cooler" { 60 } else { 0 } {
        run(w, 1.0, [1.0, 0.6, 0.0, 0.0, 0.0, 0.0, 0.0]);
        let now = w.region.fleet.cars[i].pos;
        long += dist(last, now);
        last = now;
    }
    ([way, turn, long], told)
}

/// A vehicle of this kind with the player at the wheel.
fn mine(kind: &str) -> (World, usize) {
    let mut w = World::new(1);
    let i = w.fleet_spawn(kind, "civil", "player", 0.0, 900.0, 0.0);
    w.region.fleet.cars[i].locked = false;
    (w, i)
}
/// At the wheel, or at the gun.
fn sit(w: &mut World, i: usize, machine: &str) {
    let d = w.fleet_def(i).unwrap();
    let at = if machine == "gun" { "gunner" } else { "driver" };
    let seat = d.seats.iter().position(|s| s.id == at).unwrap();
    let eye = {
        let c = &w.region.fleet.cars[i];
        c.to_system(d.seats[seat].exit)
    };
    let id = w.region.fleet.cars[i].id.clone();
    w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    let r = w.act(&json!({"kind": "vehicle_enter", "car": id, "seat": seat, "actor_pos": eye}));
    assert_eq!(r["ok"], true, "{id}/{at}: {r}");
}

/// The machines of this kind of vehicle that have a unit nobody misses.
fn deaf(kind: &str) -> Vec<String> {
    let list = machines(&mine(kind).0, kind);
    let mut deaf = Vec::new();
    for (part, machine, units) in list {
        let (mut w, i) = mine(kind);
        sit(&mut w, i, &machine);
        let (whole, told) = abilities(&mut w, i, &machine);
        assert!(whole[0] > 5.0 && whole[1] > 0.1, "{kind}: {whole:?}");
        let silent: Vec<&String> = (units.iter())
            .filter(|unit| {
                let (mut w, i) = mine(kind);
                pull(&mut w, i, &part, unit);
                sit(&mut w, i, &machine);
                let (now, says) = abilities(&mut w, i, &machine);
                (0..3).all(|k| (now[k] / whole[k] - 1.0).abs() < 0.1) && says == told
            })
            .collect();
        if !silent.is_empty() {
            println!("{kind}/{machine}: nobody notices {silent:?}");
            deaf.push(format!("{kind}/{machine}"));
        }
    }
    deaf
}

#[test]
fn no_unit_can_be_pulled_out_for_nothing() {
    let found: Vec<String> = std::thread::scope(|s| {
        let all = ["rover", "truck", "apc", "buggy"].map(|kind| s.spawn(move || deaf(kind)));
        all.into_iter().flat_map(|t| t.join().unwrap()).collect()
    });
    settle("pulled out, and the vehicle is as before", DEAF, &found);
}

#[test]
fn a_driver_of_the_world_does_not_go_on_without_a_unit() {
    let mut deaf: Vec<String> = Vec::new();
    for machine in ["battery", "motor", "steer"] {
        let units: Vec<String> = {
            let w = World::new(1);
            let u = &w.region.forge.data.machines[machine].units;
            u.iter().map(|u| u.id.clone()).collect()
        };
        for unit in units {
            let mut w = World::new(1);
            let i = on_road(&mut w, "tr1", 900.0, 2.25, false);
            let way = lane_from(&w, 900.0, false);
            pull(&mut w, i, machine, &unit);
            w.fleet_go(i, &way, 16.0);
            run(&mut w, 4.0, [0.0; 7]);
            let from = w.region.fleet.cars[i].pos;
            run(&mut w, 10.0, [0.0; 7]);
            let gone = dist(from, w.region.fleet.cars[i].pos);
            if gone > 3.0 {
                println!("a truck without {machine}/{unit} goes {gone:.0} m in ten seconds");
                deaf.push(format!("{machine}/{unit}"));
            }
        }
    }
    settle(
        "a driver of the world goes on without it",
        DEAF_DRIVERS,
        &deaf,
    );
}

/// Four minutes behind or before somebody who does not move, the player looks on.
#[test]
fn nobody_drives_through_anybody_in_plain_sight() {
    let mut ghosts: Vec<String> = Vec::new();
    for who in [
        "a truck that waits",
        "a truck head-on",
        "a wreck",
        "the player's",
    ] {
        let mut w = World::new(1);
        looks(&mut w, 1000.0);
        let i = on_road(&mut w, "tr1", 940.0, 2.25, false);
        let j = match who {
            "the player's" => on_road(&mut w, "v_truck1", 1000.0, 2.25, false),
            _ => on_road(&mut w, "tr2", 1000.0, 2.25, false),
        };
        let (xz, yaw) = w.fleet_at(j);
        // Across the road, so that there is no way round.
        w.fleet_place(j, xz[0], xz[1], yaw + PI * 0.5);
        let way = lane_from(&w, 940.0, false);
        match who {
            "a truck that waits" => {
                w.fleet_go(j, &way, 16.0);
                w.region.fleet.cars[j].go.as_mut().unwrap().hold = true;
            }
            "a truck head-on" => {
                let back = lane_from(&w, 1000.0, true);
                w.fleet_go(j, &back, 16.0);
                w.region.fleet.cars[j].go.as_mut().unwrap().hold = true;
            }
            "a wreck" => w.region.fleet.cars[j].wreck = true,
            _ => {}
        }
        w.region.fleet.cars[j].still = 9.0;
        w.fleet_go(i, &way, 16.0);
        let mut worst: f64 = 0.0;
        let mut when = 0.0;
        for k in 0..60 * 240 {
            w.fleet_follow(i, 1.0 / 60.0, true);
            w.t += 1.0 / 60.0;
            let d = deep(&w, i, j);
            if d > worst {
                worst = d;
                when = k as f64 / 60.0;
            }
        }
        if worst > 0.05 {
            println!("through {who}: {worst:.1} m deep, after {when:.0} s");
            ghosts.push(who.to_string());
        }
    }
    settle("driven through", GHOSTS, &ghosts);
}
