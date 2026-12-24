//! The rotating hangars of the port (`mvp/hangars.rs`, ADR 0098): every
//! pallet, box and ship is counted, nothing waits for ever, and the pilot
//! rides down and back in the cockpit.
use cascade_core::mvp::World;
use cascade_core::mvp::flight::Mode;
use cascade_core::mvp::hangars::{At, Env, Hangars, Line, PLAYER, Plan, Stage};
use cascade_core::mvp::math::{V3, dist, len, sub};
use cascade_core::mvp::places::Places;
use serde_json::{Value, json};

const IDLE: [f64; 12] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0];
const UP: [f64; 12] = [0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];
const DOWN: [f64; 12] = [0.0, -0.6, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];

fn run(w: &mut World, input: &[f64], secs: f64, dt: f64) {
    for _ in 0..(secs / dt).round() as usize {
        w.step(input, dt);
    }
}

fn to_system(w: &World, p: V3) -> V3 {
    w.places.get("city").unwrap().frame.to_system(p)
}
/// The player's ship in the place's frame.
fn ship(w: &World) -> V3 {
    let f = &w.places.get("city").unwrap().frame;
    f.to_local(w.ship.pos)
}
fn seat(w: &mut World) {
    let p = w.ship.pos;
    w.set_person(&[p[0], p[1], p[2], 1.0, 0.0, 0.0, 1.0]);
}
fn stand(w: &mut World, at: V3) {
    let p = to_system(w, at);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}
fn act(w: &mut World, kind: &str) -> Value {
    let p = w.ship.pos;
    w.act(&json!({"kind": kind, "actor_pos": p}))
}
fn hovers(w: &mut World, at: V3) {
    let f = w.places.get("city").unwrap().frame.clone();
    let nose = f.dir_to_system([0.0, 0.0, -1.0]);
    w.put_in_space(f.to_system(at), nose, f.y);
}
/// Step until it is so; the seconds that it took.
fn until(w: &mut World, secs: f64, dt: f64, f: impl Fn(&World) -> bool) -> f64 {
    let from = w.real;
    while !f(w) {
        assert!(
            w.real - from < secs,
            "not in {secs} s: {}",
            w.hangar.state_json()
        );
        w.step(&IDLE, dt);
    }
    w.real - from
}
/// Fly down onto the floor of А1 and stand there.
fn land(w: &mut World) {
    until(w, 900.0, 0.1, |w| {
        w.hangar.gates[0].stage == Stage::Top && w.hangar.gates[0].coming.is_none()
    });
    hovers(w, [4.0, 27.5, 79.0]);
    seat(w);
    while w.ship.mode != Mode::Landed {
        w.step(&DOWN, 1.0 / 60.0);
        assert!(w.real < 2_000.0);
    }
}

/// The least gap between two pallets of the storey, metres.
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

#[test]
fn the_port_counts_everything_for_hours() {
    for seed in [1, 4] {
        let mut w = World::new(seed);
        let ships = w.hangar.hulls.len();
        let (mut near, mut hangs, mut long) = (f64::INFINITY, vec![0; ships], [0; 2]);
        let mut was: Vec<At> = w.hangar.hulls.iter().map(|h| h.at).collect();
        for _ in 0..3 * 3_600 * 2 {
            w.step(&IDLE, 0.5);
            let h = &w.hangar;
            assert_eq!(h.pallets(), h.pallets_all(), "a pallet is lost at {}", w.t);
            assert!(h.flying() <= h.plan.sky_max && h.sky() <= h.plan.sky_max);
            assert!(gap(h) > 0.5, "two pallets touch at {}: {}", w.t, gap(h));
            // Every ship has its own box, and has it before it starts.
            let mut boxes: Vec<usize> = Vec::new();
            for (i, x) in h.hulls.iter().enumerate() {
                if x.at == At::In {
                    assert!(x.cell.is_some_and(|c| h.is_box(c)), "{} has no box", x.name);
                }
                boxes.extend(x.cell);
                hangs[i] = if x.at == At::In && h.pose(i, 1.0).speed == 0.0 {
                    hangs[i] + 1
                } else {
                    0
                };
                assert!(hangs[i] < 2 * 400, "{} hangs in the air at {}", x.name, w.t);
                let next = matches!(
                    (was[i], x.at),
                    (At::Away, At::In)
                        | (At::In, At::Pallet)
                        | (At::Pallet, At::Roll | At::Out)
                        | (At::Roll, At::Box | At::Wait | At::Pallet)
                        | (At::Box, At::Roll)
                        | (At::Wait, At::Roll)
                        | (At::Out, At::Away)
                );
                assert!(next || was[i] == x.at, "{:?} to {:?}", was[i], x.at);
                was[i] = x.at;
            }
            let n = boxes.len();
            boxes.sort_unstable();
            boxes.dedup();
            assert_eq!(boxes.len(), n, "two ships in one box at {}", w.t);
            for (g, x) in h.gates.iter().enumerate() {
                long[g] = if x.stage == Stage::Top {
                    0
                } else {
                    h.tick - x.since
                };
                assert!(long[g] < 3_000, "{:?} does not end at {}", x.stage, w.t);
            }
            let up = h.aloft();
            for a in 0..up.len() {
                for b in 0..a {
                    near = near.min(dist(up[a].1, up[b].1));
                }
            }
        }
        assert!(near > 25.0, "two ships came to {near:.0} m");
        assert_eq!(w.hangar.hulls.len(), ships);
        for g in 0..w.lanes.goods.len() {
            assert_eq!(w.lanes.leak(g), 0, "{}", w.lanes.goods[g]);
        }
        let n = |kind: &str| w.facts.iter().filter(|f| f.kind == kind).count();
        let (came, left) = (n("port_in"), n("port_out"));
        assert!(came > 40 && left > 40, "{came} in, {left} out");
        // The stopwatch: what the next plan is made of.
        println!(
            "seed {seed}: 3 h, {came} in, {left} out, at most {} in the sky, nearest {near:.0} m",
            w.hangar.peak
        );
        for (k, s) in &w.hangar.watch {
            println!(
                "  {k:7} {:3} times, mean {:5.1} s, p95 {:5.1}, max {:5.1}, planned {:5.1}",
                s.n,
                s.mean_s(),
                s.p95_s(),
                s.max as f64 / 10.0,
                w.hangar.planned(k)
            );
        }
        let cycle = &w.hangar.watch["cycle"];
        assert!(cycle.n > 15 && (150.0..240.0).contains(&cycle.mean_s()));
    }
}

#[test]
fn the_frame_rate_changes_nothing() {
    let (mut a, mut b) = (World::new(2), World::new(2));
    run(&mut a, &IDLE, 2_400.0, 0.5);
    run(&mut b, &IDLE, 2_400.0, 0.1);
    assert_eq!(a.hangar.tick, b.hangar.tick);
    let story = |w: &World| -> Vec<Value> {
        (w.facts.iter())
            .filter(|f| f.kind.starts_with("port_"))
            .map(|f| json!([f.kind, f.data]))
            .collect()
    };
    assert_eq!(story(&a), story(&b));
    assert!(story(&a).len() > 10);
    for i in 0..a.hangar.hulls.len() {
        let (x, y) = (&a.hangar.hulls[i], &b.hangar.hulls[i]);
        assert_eq!(
            (x.at, x.cell, x.until),
            (y.at, y.cell, y.until),
            "{}",
            x.name
        );
        assert!(dist(a.hangar.pose(i, 1.0).pos, b.hangar.pose(i, 1.0).pos) < 1e-9);
    }
}

#[test]
fn the_lines_keep_clear_of_the_city() {
    let (places, plan) = (Places::load(), Plan::load());
    let city = places.get("city").unwrap();
    let all = [
        &plan.lines.come,
        &plan.lines.steep,
        &plan.lines.out,
        &plan.lines.high,
    ];
    for lines in all {
        for (g, points) in plan.gates.iter().zip(lines) {
            let line = Line::new(points);
            let own = g.pad.trim_end_matches("_pad");
            for k in 0..(line.length() / 4.0) as usize {
                let p = line.at(4.0 * k as f64).pos;
                // In its own mouth the walls are near on purpose.
                if (p[0] - g.x).abs() < 16.0 && p[2] < g.z + 47.5 {
                    continue;
                }
                for s in &city.solids {
                    let d = len([0, 1, 2].map(|k| (s.min[k] - p[k]).max(p[k] - s.max[k]).max(0.0)));
                    assert!(
                        d > 25.0 || s.id.starts_with(own),
                        "{} is {d:.0} m from the line of {} at {p:.0?}",
                        s.id,
                        g.name
                    );
                }
            }
        }
    }
}

#[test]
fn the_pilot_rides_down_and_comes_back() {
    let mut w = World::new(1);
    land(&mut w);
    let deck = ship(&w)[1];
    assert!((deck - 23.5).abs() < 0.05, "{deck}");
    // Down in the cockpit: no jump, no speed over that of the lift, no
    // take-off on the way, all the way into a box of the storey.
    let (mut fast, mut held, mut low) = (0.0f64, false, deck);
    let dt = 1.0 / 60.0;
    let from = w.real;
    while w.hangar.hulls[PLAYER].at != At::Box {
        let was = w.ship.pos;
        seat(&mut w);
        let down = w.hangar.holds_ship();
        w.step(if down { &UP } else { &IDLE }, dt);
        let went = dist(w.ship.pos, was);
        assert!(
            went <= len(w.ship.vel) * dt * 1.02 + 1e-6,
            "a jump of {went}"
        );
        fast = fast.max(len(w.ship.vel));
        assert_eq!(w.ship.mode, Mode::Landed, "it took off below the deck");
        held |= w.hangar.said.a.starts_with("Взлёт закрыт");
        low = low.min(ship(&w)[1]);
        assert!(w.real - from < 120.0, "{}", w.hangar.state_json());
    }
    assert!(held, "nobody said why the ship does not take off");
    assert!((low + 16.5).abs() < 0.01 && fast < 3.05, "{low} {fast}");
    let below = w.real - from;
    println!("from the touch into the box: {below:.0} s, at most {fast:.1} m/s");
    let c = w.hangar.hulls[PLAYER].cell.unwrap();
    assert!((ship(&w)[0] - w.hangar.plan.cell([c % 10, c / 10])[0]).abs() < 0.01);
    // It stays there until it is called.
    run(&mut w, &IDLE, 60.0, 0.1);
    assert_eq!(w.hangar.hulls[PLAYER].at, At::Box);
    let r = act(&mut w, "hangar_call");
    assert_eq!(r["ok"], true, "{r}");
    let up = until(&mut w, 900.0, 0.1, |w| {
        let h = &w.hangar;
        h.hulls[PLAYER].at == At::Pallet && h.gates[h.hulls[PLAYER].gate].stage == Stage::Keep
    });
    println!(
        "called and on top after {up:.0} s, promised {}",
        r["wait_s"]
    );
    run(&mut w, &IDLE, 0.3, 0.1);
    assert!((ship(&w)[1] - deck).abs() < 1e-6);
    // Nose out of the gate, and free to go.
    let f = &w.places.get("city").unwrap().frame;
    let nose = f.dir_to_local(w.ship.forward());
    assert!(nose[2] > 0.999, "{nose:?}");
    let g = w.hangar.hulls[PLAYER].gate;
    for _ in 0..240 {
        w.step(&UP, dt);
    }
    assert_eq!(w.ship.mode, Mode::Flight);
    assert_eq!(w.hangar.hulls[PLAYER].at, At::Away);
    assert_eq!(w.hangar.gates[g].stage, Stage::Launch);
    hovers(&mut w, [0.0, 400.0, 600.0]);
    until(&mut w, 60.0, 0.1, |w| w.hangar.gates[g].stage == Stage::Top);
    assert_eq!(w.hangar.pallets(), w.hangar.pallets_all());
}

#[test]
fn a_ship_that_nobody_boards_goes_down_again() {
    let mut w = World::new(3);
    land(&mut w);
    until(&mut w, 200.0, 0.1, |w| w.hangar.hulls[PLAYER].at == At::Box);
    assert_eq!(act(&mut w, "hangar_call")["ok"], true);
    assert!(act(&mut w, "hangar_call")["reason"].is_string());
    let top = |w: &World| w.hangar.gates[w.hangar.hulls[PLAYER].gate].stage == Stage::Keep;
    until(&mut w, 900.0, 0.1, top);
    let kept = until(&mut w, 400.0, 0.1, |w| !top(w));
    assert!((kept - 300.0).abs() < 1.0, "{kept}");
    until(&mut w, 200.0, 0.1, |w| w.hangar.hulls[PLAYER].at == At::Box);
    assert_eq!(w.hangar.pallets(), w.hangar.pallets_all());
}

#[test]
fn the_answer_says_why_until_when_where_and_what_instead() {
    let mut w = World::new(1);
    hovers(&mut w, [-200.0, 260.0, 420.0]);
    until(&mut w, 3_000.0, 0.5, |w| {
        w.hangar.gates.iter().all(|g| g.stage != Stage::Top)
    });
    let r = act(&mut w, "hangar_request");
    assert_eq!((&r["ok"], &r["granted"]), (&json!(true), &json!(false)));
    let text = r["text"].as_str().unwrap();
    println!("{text}");
    for part in ["А1 ", "А2 ", "через ", "Ждите у маяка", "Вместо этого"]
    {
        assert!(text.contains(part), "no «{part}» in «{text}»");
    }
    let said = r["wait_s"].as_f64().unwrap();
    // The promise is kept: the first gate that is free is the pilot's.
    let took = until(&mut w, 900.0, 0.1, |w| {
        (w.hangar.gates.iter()).any(|g| g.stage == Stage::Land && g.coming == Some(PLAYER))
    });
    println!("promised in {said} s, given in {took:.0} s");
    assert!(took < said * 1.5 + 90.0);
    assert!(act(&mut w, "hangar_request")["reason"].is_string());
    // Three minutes without a landing, and the gate goes to another.
    until(&mut w, 200.0, 0.1, |w| {
        w.hangar.gates.iter().all(|g| g.coming != Some(PLAYER))
    });
    assert!(w.hangar.said.a.contains("отдана другому"));
    // Free gates: at once.
    until(&mut w, 3_000.0, 0.1, |w| {
        (w.hangar.gates.iter()).any(|g| g.stage == Stage::Top && g.coming.is_none())
    });
    let r = act(&mut w, "hangar_request");
    assert_eq!(r["granted"], true, "{r}");
    assert_eq!(act(&mut w, "hangar_cancel")["ok"], true);
    // Too far, and on the ground.
    hovers(&mut w, [0.0, 30_000.0, 0.0]);
    assert!(act(&mut w, "hangar_request")["reason"].is_string());
    w.put_on_pad("city", "city_pad_1");
    assert!(act(&mut w, "hangar_request")["reason"].is_string());
}

#[test]
fn a_person_in_the_way_stops_the_floor_and_the_pallets() {
    let mut w = World::new(1);
    let env = |w: &World, eyes: V3| Env {
        eyes: Some(eyes),
        ship: ship(w),
        landed: true,
        ..Env::default()
    };
    // On the closed lid: the lift waits under it as long as it takes.
    let up = |w: &World| (0..2).find(|g| w.hangar.gates[*g].stage == Stage::Up);
    until(&mut w, 3_000.0, 0.1, |w| up(w).is_some());
    let g = up(&w).unwrap();
    let at = w.hangar.plan.gates[g].clone();
    stand(&mut w, [at.x + 3.0, 21.7, at.z]);
    run(&mut w, &IDLE, 60.0, 0.1);
    let gate = &w.hangar.gates[g];
    assert!(gate.stage == Stage::Up && gate.lift.x < 11.0 && gate.lid.x == 1.0);
    assert!(gate.why.is_some());
    stand(&mut w, [at.x + 30.0, 21.7, at.z]);
    until(&mut w, 40.0, 0.1, |w| w.hangar.gates[g].stage != Stage::Up);
    // In front of a pallet: it stops before the person, and goes on after.
    let rolls = |w: &World| {
        let h = &w.hangar;
        (0..h.hulls.len()).find(|i| {
            let swaps = h.gates[h.hulls[*i].gate].stage == Stage::Swap;
            swaps && h.hulls[*i].at == At::Roll && h.pose(*i, 1.0).speed > 2.5
        })
    };
    until(&mut w, 3_000.0, 0.1, |w| rolls(w).is_some());
    let i = rolls(&w).unwrap();
    let (a, b) = (w.hangar.pose(i, 0.0).pos, w.hangar.pose(i, 1.0).pos);
    let d = sub(b, a).map(|x| x / dist(a, b));
    // Nine metres before the edge of the pallet.
    let reach = 9.0 + (d[0] * 5.3).abs() + (d[2] * 9.3).abs();
    let foot = [b[0] + d[0] * reach, -18.6, b[2] + d[2] * reach];
    let e = env(&w, foot);
    for _ in 0..200 {
        w.hangar.step(&e);
    }
    let (p, g) = (w.hangar.pose(i, 1.0), w.hangar.hulls[i].gate);
    assert!(w.hangar.hulls[i].at == At::Roll && p.speed == 0.0);
    let left = dist([p.pos[0], 0.0, p.pos[2]], [foot[0], 0.0, foot[2]]) - (reach - 9.0);
    assert!(left > 0.5, "{left}");
    assert_eq!(w.hangar.gates[g].why, Some("человек на пути паллеты"));
    // The way is free again.
    let e = env(&w, [-300.0, 21.7, 0.0]);
    for _ in 0..20 {
        w.hangar.step(&e);
    }
    assert!(w.hangar.gates[g].why.is_none());
    assert!(dist(w.hangar.pose(i, 1.0).pos, p.pos) > 0.5);
}

#[test]
fn the_debugger_keeps_the_pallets_whole() {
    let mut w = World::new(5);
    for k in 0..60 {
        run(&mut w, &IDLE, 47.0, 0.5);
        match k % 5 {
            0 => assert!(w.put_on_pad("city", "city_hangar_1_pad")),
            1 => {
                // No clock runs: the ship stands there as it did before.
                assert_eq!(w.hangar.gates[0].stage, Stage::Keep);
                assert!((ship(&w)[1] - 23.5).abs() < 1e-9);
                assert_eq!(act(&mut w, "hangar_down")["ok"], true);
            }
            2 => assert!(w.put_on_pad("city", "city_hangar_2_pad")),
            3 => hovers(&mut w, [0.0, 500.0, 500.0]),
            _ => assert!(w.put_on_pad("city", "city_pad_1")),
        }
        assert_eq!(w.hangar.pallets(), w.hangar.pallets_all(), "after {k}");
    }
}

#[test]
fn a_world_without_the_port_has_no_hangars() {
    let w = World::with_places(1, Places::parse("{}").unwrap());
    assert!(!w.hangar.on && w.hangar.poses() == [0.0, 0.0]);
    let mut w = w;
    run(&mut w, &IDLE, 2.0, 0.1);
    assert!(act(&mut w, "hangar_request")["reason"].is_string());
}
