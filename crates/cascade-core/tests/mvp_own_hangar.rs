//! The pilot's own hangar in the deep, the room that rides there, the store of
//! ships and the ship terminal (`mvp/hangars/room.rs`, `vault.rs`, `own.rs`,
//! ADR 0099, ADR 0104): the ship rides home from both gates in its room, another
//! one comes out with its own fuel and cargo, the machines stop for people, and
//! nothing is made or lost on the way.
use cascade_core::SplitMix64;
use cascade_core::mvp::World;
use cascade_core::mvp::flight::Mode;
use cascade_core::mvp::hangars::{At, Goal, Hangars, PLAYER, Stage};
use cascade_core::mvp::math::{V3, dist, len};
use serde_json::{Value, json};

const IDLE: [f64; 12] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0];
const UP: [f64; 12] = [0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];
/// By the terminal of the deep hangar.
const HOME: V3 = [44.5, -158.6, -46.0];
/// The middle of the stand's ship when the room is on top and in the deep.
const TOP: V3 = [25.333, -16.5, 1.0];
const DEEP: V3 = [25.333, -156.5, -54.5];

fn to_system(w: &World, p: V3) -> V3 {
    w.places.get("city").unwrap().frame.to_system(p)
}
fn ship(w: &World) -> V3 {
    let f = &w.places.get("city").unwrap().frame;
    f.to_local(w.ship.pos)
}
fn stand(w: &mut World, at: V3) {
    let p = to_system(w, at);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}
fn aboard(w: &mut World) {
    let p = w.ship.pos;
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 1.0]);
}
fn order_from(w: &mut World, at: V3, ship: usize, goal: &str) -> Value {
    let p = to_system(w, at);
    w.act(&json!({"kind": "hangar_order", "actor_pos": p, "ship": ship, "goal": goal}))
}
fn order(w: &mut World, ship: usize, goal: &str) -> Value {
    order_from(w, HOME, ship, goal)
}
fn until(w: &mut World, secs: f64, f: impl Fn(&World) -> bool) -> f64 {
    let from = w.real;
    while !f(w) {
        let (h, own) = (w.hangar.state_json(), w.own_json());
        assert!(
            w.real - from < secs,
            "not in {secs} s: {} {}",
            h["player"],
            own
        );
        w.step(&IDLE, 0.1);
    }
    w.real - from
}
fn at(w: &World) -> At {
    w.hangar.hulls[PLAYER].at
}
fn on_top(w: &World) -> bool {
    let h = &w.hangar;
    at(w) == At::Pallet && h.gates[h.hulls[PLAYER].gate].stage == Stage::Keep
}
/// The ship stands in the own hangar, its pilot by the terminal.
fn at_home(w: &mut World, pad: &str) {
    assert!(w.put_on_pad("city", pad));
    aboard(w);
    let p = w.ship.pos;
    assert_eq!(
        w.act(&json!({"kind": "hangar_down", "actor_pos": p}))["ok"],
        true
    );
    until(w, 260.0, |w| at(w) == At::Box && w.hangar.room_docked());
    stand(w, HOME);
    until(w, 10.0, |w| w.hangar.vault.back.x == 1.0);
}
fn whole(w: &World) {
    let h = &w.hangar;
    assert_eq!(h.pallets(), h.pallets_all(), "a pallet is lost at {}", w.t);
    assert!(gap(h) > 0.5, "two pallets touch at {}: {}", w.t, gap(h));
    let lives = w.moored.iter().filter(|m| m.is_none()).count();
    assert_eq!(lives, 1);
    assert!(w.moored[h.vault.active].is_none() && h.vault.own[h.vault.active] == PLAYER);
}
fn gap(h: &Hangars) -> f64 {
    let below = |i: &usize| {
        let at = h.hulls[*i].at;
        matches!(at, At::Roll | At::Wait | At::Box | At::Stow)
    };
    let p: Vec<V3> = (0..h.hulls.len())
        .filter(below)
        .map(|i| h.pose(i, 1.0).pos)
        .collect();
    let mut least = f64::INFINITY;
    for a in 0..p.len() {
        for b in 0..a {
            let x = (p[a][0] - p[b][0]).abs() - h.plan.pallet.w;
            let z = (p[a][2] - p[b][2]).abs() - h.plan.pallet.l;
            least = least.min(x.max(z));
        }
    }
    least
}
fn name(w: &World, k: usize) -> String {
    w.hangar.plan.private.own[k].name.clone()
}

#[test]
fn both_gates_lead_home() {
    for pad in ["city_hangar_1_pad", "city_hangar_2_pad"] {
        let mut w = World::new(1);
        assert!(w.put_on_pad("city", pad));
        aboard(&mut w);
        w.hangar.down = true;
        // The gate is open when the pallet goes through, and shut after it.
        let mut through = false;
        while at(&w) != At::Box {
            aboard(&mut w);
            w.step(&IDLE, 0.05);
            let z = ship(&w)[2];
            let line = w.hangar.plan.private.front;
            if at(&w) == At::Roll && (z - line).abs() < 9.3 {
                through = true;
                assert_eq!(w.hangar.vault.front.x, 1.0, "the gate is shut at z {z}");
            }
            assert!(w.real < 200.0, "{}", w.own_json());
        }
        assert!(through);
        assert!(dist(ship(&w), TOP) < 0.01, "{:?}", ship(&w));
        // The room goes down with its doors shut, the pilot in the seat, and
        // nothing jumps on the way.
        let mut was = ship(&w);
        let (mut fast, from) = (0.0f64, w.real);
        while !w.hangar.room_docked() {
            aboard(&mut w);
            w.step(&IDLE, 0.05);
            let (now, h) = (ship(&w), &w.hangar);
            let went = dist(was, now);
            assert!(went <= 8.0 * 0.05 + 1e-6, "a jump of {went}");
            if went > 0.0 {
                let doors = [h.vault.front.x, h.vault.back.x, h.room.side.x];
                assert_eq!(doors, [0.0; 3], "it moves with a door open");
            }
            fast = fast.max(len(w.ship.vel));
            was = now;
            assert!(w.real - from < 80.0, "{}", w.own_json());
        }
        println!(
            "the room is down after {:.0} s, at most {fast:.1} m/s",
            w.real - from
        );
        assert!(fast > 7.9 && dist(ship(&w), DEEP) < 0.01, "{:?}", ship(&w));
        until(&mut w, 10.0, |w| w.hangar.vault.back.x == 1.0);
        whole(&w);
    }
}

#[test]
fn another_ship_comes_with_what_is_its_own() {
    let mut w = World::new(1);
    at_home(&mut w, "city_hangar_1_pad");
    // Something in the locker and in the tank tells the two apart.
    let things = |w: &World| -> usize {
        let list = &w.region.person.things;
        (list.iter())
            .filter(|t| json!(t.loc)["place"] == "ship")
            .count()
    };
    let mine = things(&w);
    assert!(mine > 0);
    w.ship.fuel_g = 123_456;
    let whole_fuel = |w: &World| -> i64 {
        let m: i64 = w.moored.iter().flatten().map(|m| m.ship.fuel_g).sum();
        m + w.ship.fuel_g
    };
    let fuel = whole_fuel(&w);
    let r = order(&mut w, 1, "stand");
    assert_eq!(r["ok"], true, "{r}");
    let (mut was, mut lives) = (w.own_poses(), w.hangar.vault.active);
    let mut swaps = 0;
    let from = w.real;
    while w.hangar.vault.order.is_some() || at(&w) != At::Box {
        w.step(&IDLE, 0.05);
        whole(&w);
        // No ship jumps, whoever of them lives.
        let now = w.own_poses();
        for k in 0..w.moored.len() {
            let p = |a: &Vec<f64>| [a[1 + 9 * k + 2], a[1 + 9 * k + 3], a[1 + 9 * k + 4]];
            let went = dist(p(&was), p(&now));
            assert!(went < 5.2 * 0.05 + 1e-6, "{} jumps {went}", name(&w, k));
        }
        was = now;
        if w.hangar.vault.active != lives {
            (lives, swaps) = (w.hangar.vault.active, swaps + 1);
        }
        assert!(w.real - from < 120.0, "{}", w.own_json());
    }
    let took = w.real - from;
    println!(
        "another ship on the stand after {took:.0} s, promised {}",
        r["wait_s"]
    );
    assert!((took - r["wait_s"].as_f64().unwrap()).abs() < 15.0);
    assert_eq!((swaps, w.hangar.vault.active), (1, 1));
    assert_eq!(w.ship.fuel_g, 104_000);
    assert_eq!(things(&w), mine, "its lockers have their own things");
    assert_eq!(whole_fuel(&w), fuel);
    let old = w.moored[0].as_ref().unwrap();
    assert_eq!(old.ship.fuel_g, 123_456);
    // And back again: the first one is as it was.
    assert_eq!(order(&mut w, 0, "stand")["ok"], true);
    until(&mut w, 120.0, |w| w.hangar.vault.order.is_none());
    assert_eq!((w.ship.fuel_g, things(&w)), (123_456, mine));
}

#[test]
fn the_terminal_sends_a_ship_to_the_deck() {
    let mut w = World::new(2);
    at_home(&mut w, "city_hangar_2_pad");
    // From the post of А1 on the deck, with another ship.
    let post = w.hangar.plan.private.posts[2].pos;
    let near = [post[0], post[1] + 0.3, post[2] + 1.2];
    stand(&mut w, near);
    let r = order_from(&mut w, near, 2, "top");
    assert_eq!(r["ok"], true, "{r}");
    let took = until(&mut w, 900.0, on_top);
    println!("on the deck after {took:.0} s, promised {}", r["wait_s"]);
    assert!(took < r["wait_s"].as_f64().unwrap() * 1.5 + 60.0);
    assert_eq!(w.hangar.vault.active, 2);
    until(&mut w, 1.0, |w| w.hangar.vault.order.is_none());
    // It flies, and the worn gear is its own.
    assert!(w.ship.part_health("gear") < 70);
    aboard(&mut w);
    for _ in 0..240 {
        w.step(&UP, 1.0 / 60.0);
    }
    assert_eq!((w.ship.mode, at(&w)), (Mode::Flight, At::Away));
    // One is outside: the port says so and gives nothing out.
    stand(&mut w, near);
    let r = order_from(&mut w, near, 0, "stand");
    assert!(r["reason"].as_str().unwrap().contains("в полёте"), "{r}");
    whole(&w);
}

#[test]
fn what_rolls_in_the_deep_stops_for_people() {
    let mut w = World::new(3);
    at_home(&mut w, "city_hangar_1_pad");
    let why = |w: &World| w.hangar.vault.why.unwrap_or("").to_string();
    // In the ship.
    assert_eq!(order(&mut w, 0, "store")["ok"], true);
    aboard(&mut w);
    until(&mut w, 1.0, |w| why(w).contains("в судне человек"));
    for _ in 0..300 {
        w.step(&IDLE, 0.1);
    }
    assert_eq!(at(&w), At::Box);
    // On the pallet beside it.
    stand(&mut w, [25.3 + 5.2, -158.4, -54.5]);
    until(&mut w, 1.0, |w| why(w).contains("на паллете"));
    // Out of the way: it goes, and stops for a person on the lane.
    stand(&mut w, HOME);
    until(&mut w, 20.0, |w| at(w) == At::Roll);
    stand(&mut w, [25.3, -158.4, -77.5]);
    let from = ship(&w)[2];
    for _ in 0..300 {
        w.step(&IDLE, 0.1);
    }
    assert_eq!(at(&w), At::Roll);
    assert!(why(&w).contains("на пути"), "{}", why(&w));
    assert!(from - ship(&w)[2] < 12.0 && len(w.ship.vel) == 0.0);
    // Beside it in the hall it goes on, and the walls of the room stay up.
    stand(&mut w, [45.0, -158.4, -77.5]);
    until(&mut w, 60.0, |w| at(w) == At::Stow);
    assert_eq!(w.hangar.vault.back.x, 1.0);
    // In a ship that is about to change places with another one.
    assert_eq!(order(&mut w, 1, "stand")["ok"], true);
    aboard(&mut w);
    until(&mut w, 1.0, |w| why(w).contains("в судне человек"));
    assert_eq!(w.hangar.vault.active, 0);
    stand(&mut w, HOME);
    until(&mut w, 90.0, |w| at(w) == At::Box);
    whole(&w);
}

#[test]
fn the_room_waits_for_people_at_its_doors_and_in_its_bay() {
    let mut w = World::new(2);
    at_home(&mut w, "city_hangar_1_pad");
    let why = |w: &World| w.hangar.room.why.unwrap_or("").to_string();
    // In the wall's line: the walls stay up.
    aboard(&mut w);
    let p = w.ship.pos;
    let call = json!({"kind": "hangar_call", "actor_pos": p});
    assert_eq!(w.act(&call)["ok"], true);
    stand(&mut w, [25.3 + 9.4, -158.6, -50.0]);
    until(&mut w, 1.0, |w| why(w).contains("в дверях"));
    for _ in 0..100 {
        w.step(&IDLE, 0.1);
    }
    assert!(w.hangar.room_docked() && w.hangar.vault.back.x > 0.5);
    // Out of it, the room goes up and gives the ship to a gate.
    stand(&mut w, HOME);
    until(&mut w, 400.0, on_top);
    // Someone stands in the empty bay: the room comes down and waits on the bridge.
    until(&mut w, 100.0, |w| w.hangar.room_docked());
    let up = |w: &mut World, to: &str, at: V3| {
        let p = to_system(w, at);
        w.act(&json!({"kind": "hangar_room", "to": to, "actor_pos": p}))
    };
    let r = up(&mut w, "top", HOME);
    assert_eq!(r["ok"], true, "{r}");
    let took = until(&mut w, 100.0, |w| w.hangar.room_on_top());
    assert!(
        (took - r["wait_s"].as_f64().unwrap()).abs() < 5.0,
        "{r} {took}"
    );
    stand(&mut w, [25.3, -158.6, -54.0]);
    until(&mut w, 120.0, |w| why(w).contains("в проёме"));
    for _ in 0..100 {
        w.step(&IDLE, 0.1);
    }
    assert_eq!(w.hangar.room.z.x, 0.0);
    stand(&mut w, HOME);
    until(&mut w, 30.0, |w| w.hangar.room_docked());
    // Far from any panel nobody calls it.
    let r = up(&mut w, "top", [60.0, -158.6, -60.0]);
    assert!(r["reason"].is_string(), "{r}");
    whole(&w);
}

#[test]
fn a_ship_left_on_a_pad_wakes_when_its_pilot_comes() {
    let mut w = World::new(1);
    assert!(w.put_on_pad("city", "city_pad_1"));
    let pad = w.ship.pos;
    // The pilot walked home; the ship stands outside.
    stand(&mut w, HOME);
    let r = order(&mut w, 1, "stand");
    assert_eq!(r["ok"], true, "{r}");
    until(&mut w, 60.0, |w| at(w) == At::Box);
    assert_eq!(w.hangar.vault.active, 1);
    let r = order(&mut w, 0, "stand");
    assert!(r["reason"].as_str().unwrap().contains("снаружи"), "{r}");
    // By the ship on the pad: the port puts the other one away first.
    w.set_person(&[pad[0] + 14.0, pad[1], pad[2], 0.0, 0.0, 0.0, 0.0]);
    let took = until(&mut w, 90.0, |w| w.hangar.vault.active == 0);
    println!("the ship on the pad lives after {took:.0} s");
    assert!(dist(w.ship.pos, pad) < 1e-6 && w.ship.mode == Mode::Landed);
    assert_eq!(w.hangar.hulls[w.hangar.vault.own[1]].at, At::Stow);
    whole(&w);
}

#[test]
fn an_order_needs_a_hand_at_the_screen() {
    let mut w = World::new(1);
    at_home(&mut w, "city_hangar_1_pad");
    let r = order_from(&mut w, [60.0, -158.6, -60.0], 0, "store");
    assert!(r["reason"].as_str().unwrap().contains("далеко"), "{r}");
    assert!(order(&mut w, 9, "stand")["reason"].is_string());
    assert!(order(&mut w, 0, "away")["reason"].is_string());
    assert!(order(&mut w, 0, "stand")["reason"].is_string());
    assert!(order(&mut w, 1, "store")["reason"].is_string());
    let p = to_system(&w, HOME);
    let stop = json!({"kind": "hangar_stop", "actor_pos": p});
    assert!(w.act(&stop)["reason"].is_string());
    assert_eq!(order(&mut w, 0, "store")["ok"], true);
    assert_eq!(w.act(&stop)["ok"], true);
    let own = w.own_json();
    assert_eq!(own["ships"].as_array().unwrap().len(), 3);
    assert_eq!(own["ships"][1]["where"], "хранилище, место С5");
    assert_eq!(own["ships"][2]["care"].as_array().unwrap().len(), 2);
}

/// Hours of orders at random, with the port at work around them: every order
/// ends, the pallets stay whole, no ship is lost.
#[test]
fn orders_at_random_always_end() {
    let mut w = World::new(7);
    let mut rng = SplitMix64::new(11);
    at_home(&mut w, "city_hangar_1_pad");
    let goals = ["stand", "top", "store"];
    let (mut done, mut slow) = (0, 0.0f64);
    for _ in 0..120 {
        stand(&mut w, HOME);
        let (k, g) = (rng.range_i64(0, 2) as usize, rng.range_i64(0, 2) as usize);
        let r = order(&mut w, k, goals[g]);
        if r["ok"] != true {
            continue;
        }
        // Now and then the pilot thinks again halfway.
        let think = rng.range_i64(0, 4) == 0;
        let secs = if think {
            rng.range_i64(1, 60) as f64
        } else {
            900.0
        };
        let from = w.real;
        while w.hangar.vault.order.is_some() && w.real - from < secs {
            w.step(&IDLE, 0.5);
            whole(&w);
        }
        if !think {
            let took = w.real - from;
            slow = slow.max(took);
            assert!(w.hangar.vault.order.is_none(), "{} {}", r, w.own_json());
            done += 1;
        }
    }
    println!("{done} orders to the end, the longest {slow:.0} s");
    assert!(done > 40);
    let home = (w.hangar.vault.own.iter()).all(|i| w.hangar.hulls[*i].at != At::Away);
    assert!(home, "{}", w.own_json());
    assert_eq!(Goal::parse("stand"), Some(Goal::Stand));
}

#[test]
fn the_debugger_puts_the_ship_at_home_and_loses_no_pallet() {
    let mut w = World::new(3);
    let warp = |w: &mut World| {
        let a = json!({"kind": "debug_warp", "place": "city", "pad": "city_hangar_1_pad", "home": true});
        assert_eq!(w.act(&a)["ok"], true);
        assert_eq!(at(w), At::Box);
        assert!(dist(ship(w), DEEP) < 0.01, "{:?}", ship(w));
        whole(w);
    };
    warp(&mut w);
    stand(&mut w, HOME);
    until(&mut w, 20.0, |w| w.real > 5.0);
    // Again with another ship on its way to the stand.
    assert_eq!(order(&mut w, 1, "stand")["ok"], true);
    for _ in 0..12 {
        let to = w.real + 7.0;
        until(&mut w, 20.0, |w| w.real > to);
        warp(&mut w);
        until(&mut w, 20.0, |w| w.real > to + 1.0);
        whole(&w);
        order(&mut w, 2, "stand");
    }
}

#[test]
fn a_world_goes_the_same_way_twice() {
    let story = |dt: f64| {
        let mut w = World::new(5);
        at_home(&mut w, "city_hangar_1_pad");
        // The same moment for both: a whole number of ticks.
        while w.hangar.tick < 2_000 {
            w.step(&IDLE, dt);
        }
        assert_eq!(order(&mut w, 2, "stand")["ok"], true);
        while w.hangar.tick < 2_900 {
            w.step(&IDLE, dt);
        }
        (w.own_poses(), w.hangar.vault.active, ship(&w))
    };
    let (a, b) = (story(0.1), story(0.5));
    assert_eq!(a.1, b.1);
    assert!(dist(a.2, b.2) < 1e-6);
    for (x, y) in a.0.iter().zip(&b.0) {
        assert!((x - y).abs() < 1e-5, "{x} {y}");
    }
}

/// Whatever the port is busy with, the time on the button is the time it takes,
/// and nobody slips in before the pilot.
#[test]
fn the_promised_time_to_the_deck_is_kept() {
    let rides: Vec<_> = (0..40u64)
        .map(|n| {
            std::thread::spawn(move || {
                let mut w = World::new(1 + n / 10);
                at_home(
                    &mut w,
                    ["city_hangar_1_pad", "city_hangar_2_pad"][n as usize % 2],
                );
                for _ in 0..(n % 10) * 270 {
                    w.step(&IDLE, 0.1);
                }
                let ahead: Vec<_> = w.hangar.gates.iter().map(|g| g.next).collect();
                aboard(&mut w);
                let p = w.ship.pos;
                let r = w.act(&json!({"kind": "hangar_call", "actor_pos": p}));
                let (from, mut slips) = (w.real, 0);
                while !on_top(&w) {
                    w.step(&IDLE, 0.1);
                    let below = matches!(at(&w), At::Box | At::Roll | At::Wait);
                    let new = (w.hangar.gates.iter().zip(&ahead))
                        .any(|(g, was)| g.next.is_some_and(|i| i != PLAYER) && g.next != *was);
                    slips += u32::from(below && new);
                    assert!(w.real - from < 400.0, "{}", w.hangar.state_json());
                }
                (n, r["wait_s"].as_f64().unwrap(), w.real - from, slips)
            })
        })
        .collect();
    let rides: Vec<_> = rides.into_iter().map(|r| r.join().unwrap()).collect();
    for (n, said, took, slips) in &rides {
        println!("{n}: promised {said:.0} s, took {took:.0} s");
        assert!((took - said).abs() < 20.0, "{n}: {said} {took}");
        assert_eq!(*slips, 0, "{n}: a ship slipped in before the pilot");
    }
}
