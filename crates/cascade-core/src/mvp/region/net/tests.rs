use super::super::super::World;
use super::super::super::economy::Loc;
use super::super::super::math::V3;
use super::*;
use std::time::Instant;

/// The world's clock for `s` seconds: the vehicles, the network, the stories.
fn run(w: &mut World, s: f64, dt: f64, mut each: impl FnMut(&mut World)) {
    for _ in 0..(s / dt).round() as usize {
        w.t += dt;
        w.vehicle_tick(dt);
        w.net_tick(dt);
        w.story_tick(dt);
        each(w);
    }
}

fn eyes(w: &mut World, p: V3, mode: f64) {
    w.set_person(&[p[0], p[1], p[2], mode, 0.0, 0.0, 0.0]);
}

/// In front of the bed of the hostel: far from every road.
fn at_home(w: &mut World) {
    let p = w
        .places
        .get("settlement")
        .unwrap()
        .frame
        .to_system([-14.8, 1.7, 336.6]);
    eyes(w, p, 0.0);
}

fn sane(w: &World) {
    let net = &w.region.net;
    for (g, id) in net.goods.iter().enumerate() {
        assert_eq!(net.leak(g), 0, "the balance of {id} at {}", w.t);
        for (i, n) in net.nodes.iter().enumerate() {
            assert!(n.stock[g] >= 0, "{} {id}", n.id);
            assert!(
                n.stock[g] <= n.cap[g] + 14 * U || n.cap[g] == 0,
                "{} {id}: {} of {}",
                n.id,
                n.stock[g],
                n.cap[g]
            );
            if n.cap[g] > 0 {
                let (p, b) = (net.price(i, g), net.base[g]);
                let way = 8 + b / 8;
                assert!(p >= 1 && p * 2 >= b - 2 * way - 1, "{} {id}: {p}", n.id);
                assert!(p * 2 <= b * 3 + 2 * way + 1, "{} {id}: {p}", n.id);
                assert!(net.ask(i, g, 0) > net.bid(i, g, 0));
            }
        }
    }
}

fn print(w: &World) {
    let net = &w.region.net;
    for n in &net.nodes {
        let s: Vec<String> = (0..net.goods.len())
            .filter(|g| n.cap[*g] > 0)
            .map(|g| {
                format!(
                    "{} {:.1}/{}",
                    net.goods[g],
                    n.stock[g] as f64 / 1000.0,
                    n.cap[g] / 1000
                )
            })
            .collect();
        let l: Vec<String> = n
            .lines
            .iter()
            .map(|l| format!("{} {} {:.2}", l.id, l.state.id(), l.load))
            .collect();
        println!("{:10} {} | {}", n.id, s.join(", "), l.join(", "));
    }
    let trips: Vec<u32> = net.trucks.iter().map(|t| t.trips).collect();
    println!("trips {trips:?}, in the last hour {}", net.trips.len());
    for t in &net.trucks {
        print!(
            "{}:{:?}@{}>{} ",
            t.id, t.phase, net.nodes[t.at].id, net.nodes[t.goal].id
        );
    }
    println!();
}

#[test]
fn the_hours_before_the_day_are_quick_and_leave_trucks_on_the_roads() {
    let w = World::new(1);
    let t = Instant::now();
    let net = Net::new(1, &w.region);
    let ms = t.elapsed().as_millis();
    println!("the network's morning took {ms} ms");
    assert!(ms < 400, "{ms} ms (a debug build)");
    let on_road = net
        .trucks
        .iter()
        .filter(|t| matches!(t.phase, Phase::ToLoad | Phase::ToDrop | Phase::ToRest))
        .count();
    assert_eq!(net.trucks.len(), w.region.data.traffic.trucks);
    assert!(on_road >= 2, "{on_road} trucks are under way");
    assert!(net.trips.len() > 20, "{} trips", net.trips.len());
    assert_eq!(
        net.trucks.iter().filter(|t| t.tank).count(),
        w.region.data.traffic.tankers
    );
}

#[test]
fn goods_are_conserved_and_prices_stay_in_bounds_for_three_hours() {
    let mut w = World::new(1);
    // Nobody looks: the trips are timers.
    w.net_machine("icework", "icework_pump", true);
    for k in 0..(3 * 3600) {
        w.t += 1.0;
        w.net_tick(1.0);
        if k % 600 == 0 {
            sane(&w);
        }
    }
    sane(&w);
    print(&w);
    let net = &w.region.net;
    // The pump runs: water comes to everybody.
    for id in ["settlement", "hub", "farm", "garrison", "camp", "works"] {
        assert!(w.net_stock(id, "water") >= 1.0, "{id}: no water");
    }
    assert!(net.trucks.iter().all(|t| t.trips > 4), "every truck works");
}

#[test]
fn real_trucks_drive_load_and_unload_for_three_hours() {
    let mut w = World::new(1);
    w.net_machine("icework", "icework_pump", true);
    at_home(&mut w);
    let mut n = 0;
    run(&mut w, 3.0 * 3600.0, 0.5, |w| {
        n += 1;
        if n % 1200 == 0 {
            sane(w);
        }
    });
    sane(&w);
    print(&w);
    let net = &w.region.net;
    assert!(net.placed);
    let trips: u32 = net.trucks.iter().map(|t| t.trips).sum();
    assert!(trips > 170, "{trips} trips in three hours");
    assert!(net.trucks.iter().all(|t| t.trips > 3), "every truck works");
    for id in ["settlement", "hub", "farm", "garrison", "camp", "works"] {
        assert!(w.net_stock(id, "water") >= 1.0, "{id}: no water");
    }
    assert!(w.region.net.nodes.iter().all(|n| n.docks.len() <= 8));
    assert_eq!(w.econ.money_sum(), 0);
}

/// The solid of a place that the body of vehicle `i`, `m` metres wider and
/// longer on every side, stands in.
fn in_a_wall(w: &World, i: usize, place: &str, m: f64) -> Option<String> {
    let p = w.places.get(place)?;
    let (d, c) = (w.fleet_def(i)?, &w.region.fleet.cars[i]);
    let (at, to) = (
        p.frame.to_local(c.pos),
        p.frame.to_local(c.to_system([0.0, 0.0, -1.0])),
    );
    let f = [to[0] - at[0], to[2] - at[2]];
    let r = [-f[1], f[0]];
    let (hw, hl) = (d.wid * 0.5 + m, d.len * 0.5 + m);
    // No side of either box with everything of the other beyond it.
    let apart = |v: &[P2; 4], lo: P2, hi: P2| {
        (0..2).any(|k| v.iter().all(|q| q[k] < lo[k]) || v.iter().all(|q| q[k] > hi[k]))
    };
    let body = [[1.0, 1.0], [1.0, -1.0], [-1.0, 1.0], [-1.0, -1.0]].map(|[a, b]: P2| {
        [
            at[0] + r[0] * a * hw + f[0] * b * hl,
            at[2] + r[1] * a * hw + f[1] * b * hl,
        ]
    });
    p.solids
        .iter()
        .filter(|s| s.min[1] < d.hei && s.max[1] > 0.5)
        .find(|s| {
            let (lo, hi) = ([s.min[0], s.min[2]], [s.max[0], s.max[2]]);
            let seen = [
                [lo[0], lo[1]],
                [hi[0], lo[1]],
                [hi[0], hi[1]],
                [lo[0], hi[1]],
            ]
            .map(|q| {
                let q = [q[0] - at[0], q[1] - at[2]];
                [q[0] * r[0] + q[1] * r[1], q[0] * f[0] + q[1] * f[1]]
            });
            !apart(&body, lo, hi) && !apart(&seen, [-hw, -hl], [hw, hl])
        })
        .map(|s| s.id.clone())
}

#[test]
fn a_truck_gets_into_and_out_of_every_dock_and_touches_nothing() {
    let mut w = World::new(1);
    // Nobody looks, so the network's own trucks are not on the ground.
    w.net_find_docks();
    let i = w.fleet_index("v_truck1").unwrap();
    let half = wheelbase(w.fleet_def(i).unwrap()) * 0.5;
    let step = |a: P2, b: P2, l: f64| {
        let k = l / gap(a, b);
        [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k]
    };
    let mut n = 0;
    for k in 0..w.region.net.nodes.len() {
        let place = w.region.net.nodes[k].place.clone();
        for d in w.region.net.nodes[k].docks.clone() {
            // From the road before the gate, as a truck of the network comes.
            let start = step(d.path[1], d.path[0], 14.0);
            let yaw = (start[0] - d.path[0][0]).atan2(start[1] - d.path[0][1]);
            w.fleet_place(i, start[0], start[1], yaw);
            let (mut into, mut out) = (d.path.clone(), d.out.clone());
            let m = into.len();
            into.push(step(into[m - 2], into[m - 1], half));
            let m = out.len();
            out.push(step(out[m - 2], out[m - 1], 14.0));
            for (way, line) in [("in", into), ("out", out)] {
                w.fleet_go(i, &line, 12.0);
                if way == "in" {
                    w.fleet_square(i, DOCK_SQUARE);
                }
                w.net_slow(i, f64::MAX, f64::MAX);
                let mut t = 0.0;
                while w.fleet_left(i).is_some() {
                    w.vehicle_tick(0.1);
                    w.t += 0.1;
                    t += 0.1;
                    let at = w.fleet_at(i).0;
                    let hit = in_a_wall(&w, i, &place, 0.15);
                    assert!(hit.is_none(), "{place} {} {way}: {hit:?} at {at:?}", d.id);
                    assert!(t < 120.0, "{place} {} {way}: it stands at {at:?}", d.id);
                }
                if way == "in" {
                    let (at, yaw) = w.fleet_at(i);
                    assert!(gap(at, d.pos) < 0.2, "{place} {}: {at:?}", d.id);
                    // Straight between the lines, also in the prison's small
                    // yard with 6 m before the dock.
                    let off = (yaw - d.yaw).sin().abs();
                    println!("{place} {}: askew by {off:.3}", d.id);
                    assert!(off < 0.01, "{place} {}: askew by {off:.3}", d.id);
                }
            }
            n += 1;
        }
    }
    println!("{n} docks");
    assert!(n >= 20, "{n} docks");
}

#[test]
fn without_the_player_the_taps_stay_dry_for_over_an_hour() {
    let mut w = World::new(1);
    at_home(&mut w);
    assert!(w.tap_runs("hostel").is_err());
    assert!(
        w.vend_price("settlement", "bottle") >= 9,
        "a dry tap makes the bottles dear"
    );
    run(&mut w, 70.0 * 60.0, 0.5, |w| {
        assert!(w.tap_runs("hostel").is_err(), "water at {}", w.t);
    });
    assert!(
        w.net_stock("settlement", "water") > 1.0,
        "the vend still has some"
    );
    sane(&w);
}

/// Stand a vehicle in a dock and take the wheel.
fn dock(w: &mut World, car: &str, node: &str, dock: &str) -> usize {
    let i = w.fleet_index(car).unwrap();
    let n = w.region.net.index(node).unwrap();
    let d = w.region.net.nodes[n]
        .docks
        .iter()
        .position(|d| d.id == dock || (dock.is_empty() && d.taken.is_none()))
        .unwrap();
    let (p, yaw) = {
        let q = &w.region.net.nodes[n].docks[d];
        (q.pos, q.yaw)
    };
    w.region.fleet.cars[i].rented = true;
    w.region.fleet.cars[i].locked = false;
    w.fleet_place(i, p[0], p[1], yaw);
    let eye = w.region.fleet.cars[i].to_system([-0.6, 2.4, -3.0]);
    eyes(w, eye, 2.0);
    i
}

#[test]
fn six_tanks_of_water_open_the_taps_and_the_network_goes_on() {
    // The player may mend the pump early or late in the evening.
    for (minutes, by_hand) in [(10.0, true), (30.0, false), (55.0, true)] {
        the_water_comes_home(minutes, by_hand);
    }
}

/// The panel of a dock's loader, at the eyes.
fn at_loader(w: &mut World, place: &str, dock: &str) -> V3 {
    let p = w.places.get(place).unwrap();
    let s = p
        .spots
        .iter()
        .find(|s| s["kind"] == "loader" && s["dock"] == dock)
        .unwrap();
    let l: Vec<f64> = serde_json::from_value(s["panel"].clone()).unwrap();
    let at = p.frame.to_system([l[0], l[1] + 0.4, l[2] - 0.6]);
    eyes(w, at, 0.0);
    at
}

fn the_water_comes_home(minutes: f64, by_hand: bool) {
    let mut w = World::new(1);
    at_home(&mut w);
    w.story_begin("water").unwrap();
    w.story_done("take:water");
    // So long the player plays before the pump runs again.
    run(&mut w, minutes * 60.0, 0.5, |_| {});
    let i = dock(&mut w, "v_truck1", "icework", "dock_1");
    let at = at_loader(&mut w, "icework", "dock_1");
    run(&mut w, 40.0, 0.1, |_| {});
    let pour = |w: &mut World| w.act(&json!({"kind": "net_loader", "actor_pos": at}));
    assert_eq!(pour(&mut w)["ok"], false, "the pump stands: nothing pours");
    let why = w.net_json()["here"]["council"]["why"].clone();
    assert!(why.as_str().unwrap().contains("насос"), "{why}");
    let dear = w.vend_price("settlement", "bottle");
    w.net_machine("icework", "icework_pump", true);
    run(&mut w, 40.0, 0.1, |_| {});
    // Nothing pours behind the player's back: he starts it at the panel, or
    // it works by itself for the driver in the cab.
    assert_eq!(w.fleet_cells(i).iter().flatten().count(), 0);
    if by_hand {
        assert_eq!(w.net_json()["here"]["council"]["n"], 6);
        let r = pour(&mut w);
        assert_eq!((&r["ok"], &r["units"]), (&json!(true), &json!(6)), "{r}");
    } else {
        w.region.fleet.player = Some((i, 0));
    }
    run(&mut w, 40.0, 0.1, |_| {});
    w.region.fleet.player = None;
    assert_eq!(
        w.fleet_cells(i).iter().flatten().count(),
        6,
        "six tanks aboard"
    );
    assert!(
        w.region.story.runs[w.region.story.index("water").unwrap()]
            .keys
            .contains("water_loaded")
    );
    sane(&w);
    // The way home takes eight minutes; the dock takes the water by itself.
    run(&mut w, 480.0, 0.5, |_| {});
    assert!(w.tap_runs("hostel").is_err(), "nobody came before him");
    dock(&mut w, "v_truck1", "settlement", "dock_2");
    run(&mut w, 30.0, 0.1, |_| {});
    assert!(
        w.region.story.runs[w.region.story.index("water").unwrap()]
            .keys
            .contains("water_home")
    );
    assert!(w.tap_runs("hostel").is_ok());
    let vend = w.vend_price("settlement", "bottle");
    assert!(vend < dear && vend <= 7, "a bottle: {vend}, it was {dear}");
    // It lasts for twenty minutes without another drop, and the network's
    // tankers bring more.
    at_home(&mut w);
    let n = w.region.net.index("settlement").unwrap();
    let dry = {
        let node = &w.region.net.nodes[n];
        let g = w.region.net.water;
        (node.stock[g] as f64 - TAP_MIN * node.cap[g] as f64) / (node.uses[g] * 60.0)
    };
    assert!(dry >= 20.0, "the water is enough for {dry:.1} minutes");
    run(&mut w, 3600.0, 0.5, |w| {
        assert!(w.tap_runs("hostel").is_ok(), "dry again at {}", w.t);
    });
    sane(&w);
    print(&w);
}

#[test]
fn the_player_buys_loads_and_sells_crates() {
    let mut w = World::new(1);
    at_home(&mut w);
    run(&mut w, 1.0, 0.1, |_| {});
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "trade", "stage": "market"}));
    assert_eq!(r["ok"], true, "{r}");
    let (_, term, at) = w
        .places
        .terminals_of("market")
        .into_iter()
        .find(|x| x.0 == "hub")
        .unwrap();
    println!("{}", term.id);
    eyes(&mut w, at, 0.0);
    let act = |w: &mut World, mut a: Value| {
        a["actor_pos"] = json!(at);
        w.act(&a)
    };
    let before = w.econ.accounts["player"];
    let stock = w.net_stock("hub", "parts");
    let r = act(
        &mut w,
        json!({"kind": "net_buy", "good": "parts", "units": 3, "load": true}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(r["car"], 3);
    assert!((w.net_stock("hub", "parts") - stock + 3.0).abs() < 1e-9);
    assert_eq!(
        w.econ.accounts["player"],
        before - r["credits"].as_i64().unwrap()
    );
    let r = act(
        &mut w,
        json!({"kind": "net_buy", "good": "food", "units": 2}),
    );
    assert_eq!(r["yard"], 2, "{r}");
    // Five seconds for the first crate to come out, four for each.
    run(&mut w, 18.0, 0.1, |_| {});
    let i = w.fleet_index("v_truck2").unwrap();
    assert_eq!(w.fleet_cells(i).iter().flatten().count(), 3);
    let lies = w
        .econ
        .items
        .iter()
        .filter(|i| i.good.as_deref() == Some("food") && matches!(i.loc, Loc::Place { .. }))
        .count();
    assert_eq!(lies, 2, "two crates in the yard");
    let v = w.net_json();
    assert_eq!(v["here"]["node"], "hub", "{}", v["here"]);
    assert_eq!(v["here"]["mine"]["parts"], 3);
    assert_eq!(v["here"]["mine"]["food"], 2);
    // At once back: with a loss, never with a profit.
    let r = act(
        &mut w,
        json!({"kind": "net_sell", "good": "food", "units": 6}),
    );
    assert_eq!(r["units"], 2, "{r}");
    run(&mut w, 10.0, 0.1, |_| {});
    assert!(w.region.net.trade.receipt.is_some());
    assert!(w.econ.accounts["player"] < before);
    sane(&w);
    // At the farm nobody buys parts for less than they cost at the works.
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_freight_job_is_loaded_carried_and_paid() {
    let mut w = World::new(1);
    at_home(&mut w);
    run(&mut w, 120.0, 0.5, |_| {});
    let j = w
        .region
        .net
        .trade
        .jobs
        .iter()
        .find(|j| j.units > 1 && w.region.net.nodes[j.from].id == "hub")
        .or(w.region.net.trade.jobs.first())
        .cloned()
        .expect("the boards have jobs");
    println!("{} jobs", w.region.net.trade.jobs.len());
    let home = w.person_at().unwrap();
    let r = w.act(&json!({"kind": "net_job_take", "job": j.id, "wrist": true, "actor_pos": home}));
    assert_eq!(r["ok"], true, "{r}");
    let (from, to) = (
        w.region.net.nodes[j.from].id.clone(),
        w.region.net.nodes[j.to].id.clone(),
    );
    dock(&mut w, "v_truck2", &from, "");
    run(&mut w, 25.0, 0.1, |_| {});
    let i = w.fleet_index("v_truck2").unwrap();
    assert_eq!(w.fleet_cells(i).iter().flatten().count(), j.units);
    dock(&mut w, "v_truck2", &to, "");
    let before = w.econ.accounts["player"];
    run(&mut w, 25.0, 0.1, |_| {});
    assert_eq!(w.fleet_cells(i).iter().flatten().count(), 0);
    assert_eq!(w.econ.accounts["player"], before + j.pay);
    sane(&w);
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn an_order_whose_goods_are_gone_leaves_the_board() {
    let mut w = World::new(1);
    at_home(&mut w);
    run(&mut w, 30.0, 0.5, |_| {});
    let j = (w.region.net.trade.jobs.iter())
        .find(|j| j.state == trade::JobState::Open && j.wreck.is_none())
        .cloned()
        .expect("the boards have jobs");
    let on = |w: &World| {
        let v = w.net_json();
        let jobs = v["jobs"].as_array().unwrap();
        jobs.iter().any(|x| x["id"] == json!(j.id))
    };
    assert!(on(&w));
    // Others carry it all away before the player comes to the board.
    let left = std::mem::take(&mut w.region.net.nodes[j.from].stock[j.good]);
    run(&mut w, 1.0, 0.1, |_| {});
    assert!(!on(&w), "a dead order hangs on the board");
    let home = w.person_at().unwrap();
    let r = w.act(&json!({"kind": "net_job_take", "job": j.id, "wrist": true, "actor_pos": home}));
    assert_eq!(r["ok"], false, "{r}");
    w.region.net.nodes[j.from].stock[j.good] += left;
    // One that the player took stays theirs, though the shelves are empty.
    let (k, own) = (w.region.net.trade.jobs.iter())
        .position(|x| x.state == trade::JobState::Open && x.wreck.is_none())
        .map(|k| (k, w.region.net.trade.jobs[k].clone()))
        .expect("another job");
    let r =
        w.act(&json!({"kind": "net_job_take", "job": own.id, "wrist": true, "actor_pos": home}));
    assert_eq!(r["ok"], true, "{r}");
    let left = std::mem::take(&mut w.region.net.nodes[own.from].stock[own.good]);
    run(&mut w, 1.0, 0.1, |_| {});
    assert_eq!(w.region.net.trade.jobs[k].id, own.id);
    w.region.net.nodes[own.from].stock[own.good] += left;
}

#[test]
fn a_lost_truck_leaves_its_crates_and_a_new_one_comes() {
    let mut w = World::new(1);
    at_home(&mut w);
    let mut hit = None;
    for _ in 0..4000 {
        run(&mut w, 0.5, 0.5, |_| {});
        if let Some(t) = w
            .net_trucks()
            .into_iter()
            .find(|t| t.units >= 3 && !t.road.is_empty())
        {
            hit = Some(t);
            break;
        }
    }
    let t = hit.expect("a loaded truck on a road");
    let at = w.region.fleet.cars[t.idx].pos;
    w.fleet_hit(t.idx, 5_000, at, "raiders");
    assert!(w.region.fleet.cars[t.idx].wreck);
    let lies = w
        .econ
        .items
        .iter()
        .filter(|i| matches!(i.loc, Loc::Place { .. }) && i.owner == "n:hub")
        .count();
    assert_eq!(lies as i64, t.units);
    let v = w.net_json();
    assert_eq!(v["events"][0]["kind"], "lost", "{}", v["events"]);
    assert!(
        v["jobs"]
            .as_array()
            .unwrap()
            .iter()
            .any(|j| j["kind"] == "salvage")
    );
    sane(&w);
    run(&mut w, 700.0, 0.5, |_| {});
    assert!(!w.region.fleet.cars[t.idx].wreck, "a new truck");
    sane(&w);
}

/// The raiders' camp and their stash: on the map when somebody has been near,
/// or read the fugitive's note; said once.
#[test]
fn a_hidden_place_comes_onto_the_map_once() {
    let mut w = World::new(1);
    let camp = w.region.data.node("raiders").unwrap().pos;
    let near = |w: &World, d: f64, up: f64| {
        let geo = &w.region.geo;
        geo.point(&w.terrain, camp[0] - d, camp[1], up)
    };
    let known = |w: &World, id: &str| w.net_json()["nodes"][id]["known"].as_bool();
    let said = |w: &World| {
        let new = |m: &&serde_json::Value| {
            m["text"]
                .as_str()
                .is_some_and(|t| t.starts_with("Новое место на карте"))
        };
        w.region.story.says.iter().filter(new).count()
    };
    // Far on foot; near, but high in a ship; near in a car; at the gate.
    for (d, up, mode, yes) in [
        (1_500.0, 1.7, 0.0, false),
        (300.0, 400.0, 1.0, false),
        (850.0, 2.4, 2.0, true),
        (60.0, 1.7, 0.0, true),
    ] {
        let p = near(&w, d, up);
        eyes(&mut w, p, mode);
        run(&mut w, 2.4, 0.1, |_| {});
        assert_eq!(known(&w, "raiders"), Some(yes), "{d} m, {up} m up");
        assert_eq!(said(&w), usize::from(yes), "{d} m, {up} m up");
    }
    assert_eq!(known(&w, "stash"), Some(false));
    w.region.prison.note = true;
    run(&mut w, 2.4, 0.1, |_| {});
    assert_eq!(known(&w, "stash"), Some(true));
    assert_eq!(said(&w), 2);
}

/// Two trucks of others with crates come to a node with one dock while the
/// player stands at its gate: one after the other goes in, unloads and drives
/// away, nobody stands in the gate or vanishes before the player's eyes.
#[test]
fn a_truck_of_others_unloads_in_a_dock_and_leaves_the_gate_free() {
    let mut w = World::new(1);
    let node = w.region.net.index("camp").unwrap();
    let pl = w.region.net.nodes[node].place.clone();
    let frame = w.places.get(&pl).unwrap().frame.clone();
    let near = frame.to_system([14.0, 1.7, 62.0]);
    eyes(&mut w, near, 0.0);
    run(&mut w, 1.0, 0.05, |_| {});
    let road = w.region.roads.route("works", "camp").unwrap();
    let mut cars = Vec::new();
    for back in [420.0, 520.0] {
        let p = w.region.roads.along(&road, road.len - back, 2.0);
        let i = w.fleet_spawn("truck", "cargo", "pereval", p.x, p.z, p.yaw);
        w.region.fleet.cars[i].load[0] = Some("metal".into());
        w.region.fleet.cars[i].load[3] = Some("metal".into());
        let lane = w.fleet_lane(&road);
        let far = |k: usize| gap(lane[k], [p.x, p.z]);
        let from = (0..lane.len())
            .min_by(|a, b| far(*a).total_cmp(&far(*b)))
            .unwrap();
        let rest = lane[from + 1..].to_vec();
        w.guest_send(i, ("works", "camp"), rest, 15.0);
        cars.push(i);
    }
    let gate = w.region.data.node("camp").unwrap().gate;
    let mut last = [0.0; 2];
    let (mut idle, mut worst) = (0.0, 0.0f64);
    run(&mut w, 420.0, 0.05, |w| {
        let inside = (0..w.region.fleet.cars.len())
            .filter(|i| !w.region.fleet.cars[*i].hidden && w.net_car_in(*i, node, 0, 1.2))
            .count();
        assert!(inside < 2, "two trucks stand in one dock");
        let mut stands = false;
        for (k, i) in cars.iter().enumerate() {
            let c = &w.region.fleet.cars[*i];
            if c.hidden {
                assert!(last[k] > 300.0, "it vanished {:.0} m away", last[k]);
                continue;
            }
            last[k] = gap(w.fleet_at(*i).0, w.region.geo.xz(near));
            stands |= c.v < 0.1 && gap(w.fleet_at(*i).0, gate) < 9.0;
        }
        idle = if stands { idle + 0.05 } else { 0.0 };
        worst = worst.max(idle);
    });
    let came = w.facts.iter().filter(|f| f.kind == "guest_crate").count();
    assert_eq!(came, 4, "every crate went into the store");
    assert!(worst < 12.0, "somebody stood in the gate for {worst:.0} s");
    at_home(&mut w);
    run(&mut w, 2.0, 0.05, |_| {});
    assert!(w.region.net.guests.is_empty());
    assert!(cars.iter().all(|i| w.region.fleet.cars[*i].hidden));
    let mut docks = w.region.net.nodes.iter().flat_map(|n| &n.docks);
    assert!(docks.all(|d| d.guest.is_none()));
    sane(&w);
}
