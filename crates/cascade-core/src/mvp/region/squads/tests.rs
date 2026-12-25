//! The war for the roads: fights end, friends are spared, armour holds, the
//! convoy arrives with a gunner and with a driver, raids far away are real.
use super::super::super::World;
use super::super::super::math::{V3, dist, dot, mad, sub};
use super::fire::turret_angles;
use super::jack::At;
use super::*;
use std::collections::BTreeSet;

/// The page's world.
const SEED: u64 = 205;

fn stand(w: &mut World, xz: [f64; 2], mode: f64) -> V3 {
    let g = w.squad_ground(xz);
    let e = mad(g, up_at(g), 1.7);
    w.set_person(&[e[0], e[1], e[2], mode, 0.0, 0.0, 0.0]);
    e
}

fn tick(w: &mut World, dt: f64) {
    w.region_tick(dt);
    w.t += dt;
}

fn site(w: &World, id: &str) -> SiteDef {
    let s = w.region.squads.sites.iter().find(|s| s.def.id == id);
    s.unwrap().def.clone()
}

/// The side of a shooter by his name.
fn side_of(w: &World, name: &str) -> Option<Side> {
    let n = &w.region.squads.cfg.names;
    let has = |k: &str| n[k].iter().any(|x| x == name);
    if has("rust") {
        Some(Side::Rust)
    } else if has("garrison") {
        Some(Side::Garrison)
    } else {
        None
    }
}

fn no_friendly_fire(w: &World) {
    for f in w.facts.iter().filter(|f| f.kind == "npc_hit") {
        let by = side_of(w, f.data["by"].as_str().unwrap_or(""));
        let to = side_of(w, f.data["name"].as_str().unwrap_or(""));
        assert!(by.is_none() || by != to, "friendly fire: {}", f.data);
    }
}

#[test]
fn soldiers_and_raiders_fight_from_cover_and_the_fight_ends() {
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    let s = site(&w, "amb2");
    tick(&mut w, 0.02);
    let c = w.squad_site_at(&s);
    stand(&mut w, [c[0] - 130.0, c[1] - 90.0], 0.0);
    let foes = w.squad_ambush(&s, 5, 1);
    let p = w.squad_on_road(&s.road, s.at - 120.0, 2.0).unwrap();
    let ours = w.squad_spawn("garrison", "apc", 4, [p[0], p[1]], p[2], false);
    let at = w.squad_ground([p[0], p[1]]);
    w.squad_wake(&foes, false, at);
    let mut t = 0.0;
    let mut hid = false;
    let mut shots = 0;
    while t < 260.0 {
        tick(&mut w, 1.0 / 30.0);
        t += 1.0 / 30.0;
        shots = shots.max(w.region.squads.next);
        hid |= w
            .region
            .squads
            .groups
            .iter()
            .flat_map(|g| &g.men)
            .any(|m| m.phase == Phase::Hide && m.cover.is_some());
        let up = |id: &str| w.squad_view(id).map_or(0, |v| v.alive);
        let rust: usize = foes.iter().map(|id| up(id)).sum();
        if rust == 0 || up(&ours) == 0 {
            break;
        }
    }
    assert!(hid, "people hide behind the stones");
    assert!(shots > 20, "they shoot: {shots}");
    assert!(t < 255.0, "the fight ends: {t:.0} s");
    no_friendly_fire(&w);
    let hits = w.facts.iter().filter(|f| f.kind == "npc_hit").count();
    assert!(hits > 3, "and hit: {hits}");
}

#[test]
fn armour_holds_what_an_open_buggy_does_not() {
    let mut w = World::new(SEED);
    stand(&mut w, [0.0, 900.0], 0.0);
    let i = w.fleet_spawn("apc", "patrol", "garrison", 30.0, 900.0, 0.0);
    let j = w.fleet_spawn("buggy", "rust", "raiders", 60.0, 900.0, 0.0);
    let hull = |w: &World, k: usize| w.region.fleet.cars[k].hull;
    let (a, b) = (hull(&w, i), hull(&w, j));
    for k in [i, j] {
        let c = &w.region.fleet.cars[k];
        let from = c.to_system([14.0, 1.3, 0.4]);
        let to = c.to_system([0.0, 1.1, 0.4]);
        let who = fire::Shooter {
            by: "Клык".into(),
            side: if k == i { Side::Rust } else { Side::Garrison },
            dmg: 34,
            range: 200.0,
            speed: 300.0,
            ..fire::Shooter::default()
        };
        w.squad_fire(from, sub(to, from), 0.0, &who);
        for _ in 0..12 {
            w.squads_fly(1.0 / 60.0);
        }
    }
    let (da, db) = (a - hull(&w, i), b - hull(&w, j));
    assert_eq!(da, 22, "armour takes twelve");
    assert!(db > da, "a buggy has none: {db}");
}

/// The player as the gunner: the turret on the nearest raider, the trigger
/// held while it is not too hot.
fn gun(w: &mut World, apc: usize) {
    let c = &w.region.fleet.cars[apc];
    let (muzzle, _) = w.squad_muzzle(apc).unwrap();
    let mut best: Option<(f64, V3)> = None;
    for g in w
        .region
        .squads
        .groups
        .iter()
        .filter(|g| g.side == Side::Rust)
    {
        for m in g.men.iter().filter(|m| m.fights()) {
            let p = mad(
                m.pos,
                up_at(m.pos),
                if m.seat.is_some() { 0.6 } else { 1.0 },
            );
            let d = dist(p, muzzle);
            if d < 230.0 && best.is_none_or(|b| d < b.0) {
                best = Some((d, mad(p, m.vel, d / 570.0)));
            }
        }
    }
    let (a, fire) = match best {
        Some((_, p)) => (turret_angles(c.q.0.unrotate(sub(p, muzzle))), 1.0),
        None => ([0.0, 0.0], 0.0),
    };
    w.drive(&[0.0, 0.0, 0.0, 0.0, a[0], a[1], 0.0, fire]);
}

/// The player at the wheel: along the lane, not too near the truck ahead.
fn steer(w: &mut World, apc: usize, way: &[[f64; 2]], v: f64) {
    let (at, yaw) = w.fleet_at(apc);
    let k = (0..way.len())
        .min_by(|a, b| d2(way[*a], at).total_cmp(&d2(way[*b], at)))
        .unwrap();
    let ahead = way[(k + 3).min(way.len() - 1)];
    // Where the road ends people stand in the yard: he stops before them.
    let v = if k + 4 > way.len() { 0.0 } else { v };
    let turn = wrap(yaw_to(at, ahead) - yaw);
    let now = w.region.fleet.cars[apc].v;
    let th = ((v - now) * 0.5).clamp(-1.0, 1.0);
    w.drive(&[
        th,
        (-turn * 2.2).clamp(-1.0, 1.0),
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
    ]);
}

fn act(w: &mut World, kind: &str, more: Value) -> Value {
    let e = w.region.person.eyes.unwrap();
    let mut a = more;
    a["kind"] = json!(kind);
    a["actor_pos"] = json!(e);
    w.act(&a)
}

fn convoy_runs(seat: u64) -> World {
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    let i = w.region.story.index("convoy").unwrap();
    let apc = w.fleet_index("v_apc1").unwrap();
    if seat == 1 {
        // Taken at the garrison, beside the armoured car.
        let door = w.squad_door(apc, seat as usize);
        stand(&mut w, door, 0.0);
        let r = act(
            &mut w,
            "story_take",
            json!({"story": "convoy", "wrist": true}),
        );
        assert_eq!(r["ok"], true, "{r}");
    } else {
        // Already on the road (the debugger's start).
        w.squads_setup("story_convoy", "driver").unwrap().unwrap();
        let door = w.squad_door(apc, 0);
        stand(&mut w, door, 0.0);
    }
    for _ in 0..10 {
        tick(&mut w, 1.0 / 30.0);
    }
    assert_eq!(w.region.squads.convoy.phase, "line");
    let r = act(
        &mut w,
        "vehicle_enter",
        json!({"car": "v_apc1", "seat": seat}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let dt = 1.0 / 30.0;
    let mut t = 0.0;
    let mut log = String::new();
    let mut crew = 0;
    while t < 1100.0 && w.region.story.runs[i].status == "active" {
        let phase = w.region.squads.convoy.phase.clone();
        if phase != log {
            println!("{t:6.1} s: {phase}");
            log.clone_from(&phase);
        }
        let c = w.region.squads.convoy.clone();
        if w.region.fleet.player.is_some() {
            let e = w.region.fleet.cars[apc].to_system([0.0, 2.4, 0.2]);
            w.set_person(&[e[0], e[1], e[2], 2.0, 0.0, 0.0, 0.0]);
            if seat == 1 {
                gun(&mut w, apc);
            } else {
                let mut way = Vec::new();
                for k in 2..230 {
                    if let Some(p) = w.squad_on_road("r10", 8.0 * f64::from(k), 1.6) {
                        way.push([p[0], p[1]]);
                    }
                }
                let way = super::super::roads::smooth_line(&way, 3.0);
                let a = c.trucks.first().copied().unwrap_or(apc);
                let gap = d2(w.fleet_at(a).0, w.fleet_at(apc).0);
                let stop = matches!(phase.as_str(), "line" | "mend");
                let v = if stop || gap < 24.0 { 0.0 } else { 14.0 };
                steer(&mut w, apc, &way, v);
            }
        }
        if phase == "mend" {
            if w.region.fleet.player.is_some() {
                crew = w.squad_view(&c.crew).map_or(0, |v| v.alive);
                let r = act(&mut w, "vehicle_leave", json!({}));
                assert_eq!(r["ok"], true, "{r}");
            }
            by_hand(&mut w);
        }
        if phase == "on" && w.region.fleet.player.is_none() {
            let door = w.squad_door(apc, seat as usize);
            stand(&mut w, door, 0.0);
            let r = act(
                &mut w,
                "vehicle_enter",
                json!({"car": "v_apc1", "seat": seat}),
            );
            assert_eq!(r["ok"], true, "{r}");
        }
        tick(&mut w, dt);
        t += dt;
    }
    println!("{t:6.1} s: end, crew {crew}, {}", w.convoy_json());
    assert_eq!(w.region.story.runs[i].status, "done", "after {t:.0} s");
    assert!(t < 700.0, "{t:.0} s");
    assert!(w.region.squads.convoy.came > 0);
    assert!(w.region.squads.convoy.paid > 0);
    assert_eq!(w.econ.money_sum(), 0);
    no_friendly_fire(&w);
    unloads(&mut w);
    w
}

/// The loaders of the works take the column's crates off one by one; then
/// the trucks drive out and leave the docks to others.
fn unloads(w: &mut World) {
    let trucks = w.region.squads.convoy.trucks.clone();
    let on = |w: &World| -> usize {
        let cars = trucks.iter().map(|i| &w.region.fleet.cars[*i]);
        cars.filter(|c| !c.hidden && !c.wreck)
            .map(|c| c.load.iter().flatten().count())
            .sum()
    };
    let mut was = on(w);
    assert!(was > 0, "crates still stand on the trucks");
    for _ in 0..30 * 150 {
        tick(w, 1.0 / 30.0);
        let now = on(w);
        assert!(was - now <= 2, "one by one: {was}, then {now}");
        was = now;
    }
    assert_eq!(was, 0, "every crate is in the store");
    let node = w.region.net.index("works").unwrap();
    for d in &w.region.net.nodes[node].docks {
        assert!(d.guest.is_none(), "dock {} is free again", d.id);
    }
}

#[test]
fn the_convoy_arrives_with_the_player_as_the_gunner() {
    let w = convoy_runs(1);
    assert!(w.region.squads.hits > 0, "the player hit somebody");
}

#[test]
fn the_convoy_arrives_with_the_player_at_the_wheel() {
    convoy_runs(0);
}

#[test]
fn the_second_truck_stays_behind_and_the_crew_changes_seats() {
    convoy_without_him(false);
    // The armoured car burnt out in the yard: the column minds itself.
    convoy_without_him(true);
}

/// The player at the wheel never leaves the yard; the fight without him.
fn convoy_without_him(burnt: bool) {
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    let apc = w.fleet_index("v_apc1").unwrap();
    let door = w.squad_door(apc, 0);
    stand(&mut w, door, 0.0);
    let take = json!({"story": "convoy", "wrist": true});
    assert_eq!(act(&mut w, "story_take", take)["ok"], true);
    for _ in 0..10 {
        tick(&mut w, 1.0 / 30.0);
    }
    // At the wheel, but he stays in the yard: the column goes without him.
    let r = act(&mut w, "vehicle_enter", json!({"car": "v_apc1", "seat": 0}));
    assert_eq!(r["ok"], true, "{r}");
    let (mut t, mut fight) = (0.0, 0.0);
    while t < 420.0 && fight < 70.0 {
        let e = w.region.fleet.cars[apc].to_system([0.0, 2.4, 0.2]);
        w.set_person(&[e[0], e[1], e[2], 2.0, 0.0, 0.0, 0.0]);
        tick(&mut w, 1.0 / 30.0);
        t += 1.0 / 30.0;
        let c = w.region.squads.convoy.clone();
        if burnt && c.phase == "road" && !w.region.fleet.cars[apc].wreck {
            let at = w.region.fleet.cars[apc].pos;
            w.fleet_hit(apc, 9_999, at, "удар");
            assert!(w.region.fleet.cars[apc].wreck);
        }
        if c.phase == "fight" {
            if fight == 0.0 && !burnt {
                // The gun, with the soldier who sat there at the wheel now.
                let r = act(&mut w, "vehicle_seat", json!({}));
                assert_eq!(r["seat"], 1, "{r}");
                let k = w.region.squads.group(&c.crew).unwrap();
                let g = &w.region.squads.groups[k];
                assert!(g.seated(1).is_none() && g.seated(0).is_some());
                // Out and in again by the driver's door: the wheel is his,
                // the soldier is at the gun.
                assert_eq!(act(&mut w, "vehicle_leave", json!({}))["ok"], true);
                let door = w.squad_door(apc, 0);
                stand(&mut w, door, 0.0);
                let r = act(&mut w, "vehicle_enter", json!({"car": "v_apc1", "seat": 0}));
                assert_eq!(r["ok"], true, "{r}");
                let g = &w.region.squads.groups[k];
                assert!(g.seated(0).is_none() && g.seated(1).is_some());
                assert!(w.region.fleet.cars[apc].go.is_none());
            }
            fight += 1.0 / 30.0;
            let s = |w: &World, i: usize| w.convoy_s(w.fleet_at(i).0);
            let (a, b) = (s(&w, c.trucks[0]), s(&w, c.trucks[1]));
            let go = w.region.fleet.cars[c.trucks[1]].go.as_ref();
            assert!(
                b < a - 5.0,
                "{fight:.1} s: {b:.0} m past {a:.0} m, {:?}",
                go.map(|g| (g.hold, g.v_max, g.jam, g.blocked))
            );
        }
    }
    assert!(fight > 60.0, "{t:.0} s: the ambush came");
}

#[test]
fn a_player_who_leaves_the_convoy_does_not_hang_the_story() {
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    let r = w.squads_setup("story_convoy", "ambush").unwrap();
    assert!(r.is_ok(), "{r:?}");
    let apc = w.fleet_index("v_apc1").unwrap();
    let door = w.squad_door(apc, 1);
    stand(&mut w, door, 0.0);
    let r = act(&mut w, "vehicle_enter", json!({"car": "v_apc1", "seat": 1}));
    assert_eq!(r["ok"], true, "{r}");
    let i = w.region.story.index("convoy").unwrap();
    for _ in 0..90 {
        tick(&mut w, 1.0 / 30.0);
    }
    assert_eq!(w.region.squads.convoy.phase, "road");
    // He died and woke in the settlement.
    w.fleet_player_out();
    stand(&mut w, [0.0, 760.0], 0.0);
    let mut t = 0.0;
    while t < 500.0 && w.region.story.runs[i].status == "active" {
        tick(&mut w, 0.1);
        t += 0.1;
    }
    assert_eq!(w.region.story.runs[i].status, "open", "after {t:.0} s");
    // And it can be taken again.
    let r = act(
        &mut w,
        "story_take",
        json!({"story": "convoy", "wrist": true}),
    );
    assert_eq!(r["ok"], true, "{r}");
    for _ in 0..30 {
        tick(&mut w, 0.1);
    }
    assert_eq!(w.region.squads.convoy.phase, "line");
}

/// Nothing comes out of nothing: what our own trucks carry left a store, and
/// goes into one, lies on the road or is written down as lost.
#[test]
fn the_crates_of_our_own_trucks_are_somebodys() {
    let mut w = World::new(SEED);
    w.region.life.off = true;
    w.region.squads.raid_next = 1e9;
    stand(&mut w, [0.0, 760.0], 0.0);
    tick(&mut w, 0.05);
    let book = |w: &World| {
        let (l, sum) = (&w.region.net.ledger, |v: &[i64]| v.iter().sum::<i64>());
        let lost = w.facts.iter().filter(|f| f.kind == "cargo_lost");
        let lost: f64 = lost.map(|f| f.data["units"].as_f64().unwrap()).sum();
        [sum(&l.taken), sum(&l.given) + (lost * 1e3).round() as i64]
    };
    let on = |w: &World| -> i64 {
        let ours = w
            .region
            .fleet
            .cars
            .iter()
            .filter(|c| c.id.starts_with("sp_"));
        ours.map(|c| c.load.iter().flatten().count() as i64).sum()
    };
    // The column of the story.
    let a = book(&w);
    w.convoy_line();
    assert_eq!((book(&w)[0] - a[0], on(&w)), (12_000, 12));
    w.convoy_over();
    assert_eq!((book(&w)[1] - a[1], on(&w)), (12_000, 0));
    // The trucks of raids that nobody sees and nobody stops.
    for p in w.region.squads.patrols.iter_mut() {
        p.until = 1e9;
    }
    let mut own = 0;
    for name in ["amb2", "amb3", "amb4"] {
        let (s, a) = (site(&w, name), book(&w));
        if !w.raid_make(&s, 90.0) {
            // Its sender has nothing to send now: no truck and no crates.
            assert_eq!((book(&w), on(&w)), (a, 0), "{name}");
            continue;
        }
        let r = w.region.squads.raids[0].clone();
        let mut t = 0.0;
        if r.net.is_empty() {
            own += 1;
            assert_eq!((book(&w)[0] - a[0], on(&w)), (r.had * 1_000, r.had));
            assert!(r.had >= 2, "{name}: {}", r.had);
        }
        while t < 1_200.0 && !w.region.squads.raids.is_empty() {
            tick(&mut w, 0.1);
            t += 0.1;
        }
        assert!(w.region.squads.raids.is_empty(), "{name}: {t:.0} s");
        if r.net.is_empty() {
            let b = book(&w);
            assert_eq!((b[1] - a[1], on(&w)), (r.had * 1_000, 0), "{name}");
        }
    }
    assert!(own > 1, "trucks of our own: {own}");
}

/// An empty store sends nothing: no raid there, an empty column. A start of
/// the debugger fills the stores, never the trucks.
#[test]
fn an_empty_store_loads_no_truck() {
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    stand(&mut w, [0.0, 760.0], 0.0);
    tick(&mut w, 0.05);
    let empty = |w: &mut World| {
        for id in ["smelter", "garrison"] {
            let i = w.region.net.index(id).unwrap();
            w.region.net.nodes[i].stock.fill(0);
        }
    };
    let crates = |w: &World| -> usize {
        let ours = w.region.fleet.cars.iter().filter(|c| !c.hidden);
        let ours = ours.filter(|c| c.id.starts_with("sp_"));
        ours.map(|c| c.load.iter().flatten().count()).sum()
    };
    let taken = |w: &World| w.region.net.ledger.taken.iter().sum::<i64>();
    empty(&mut w);
    let (s, t0) = (site(&w, "amb2"), taken(&w));
    assert!(!w.raid_make(&s, 90.0));
    assert!(w.region.squads.raids.is_empty());
    w.convoy_line();
    assert_eq!((w.region.squads.convoy.trucks.len(), crates(&w)), (2, 0));
    w.convoy_over();
    assert_eq!(taken(&w), t0);
    // The same through the debugger.
    empty(&mut w);
    assert!(w.squads_setup("story_convoy", "ambush").unwrap().is_ok());
    assert_eq!((crates(&w), taken(&w) - t0), (12, 12_000));
    let t0 = taken(&w);
    assert!(w.squads_setup("story_convoy", "raid").unwrap().is_ok());
    let r = &w.region.squads.raids[0];
    assert_eq!((crates(&w) as i64, taken(&w) - t0), (r.had, r.had * 1_000));
    assert!(r.had >= 4, "{}", r.had);
}

#[test]
fn a_raid_far_away_costs_crates_and_a_patrol_saves_them() {
    // Nobody comes: crates are carried off.
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    stand(&mut w, [0.0, 760.0], 0.0);
    tick(&mut w, 0.05);
    for p in w.region.squads.patrols.iter_mut() {
        p.until = 1e9;
    }
    let s = site(&w, "amb3");
    assert!(w.raid_make(&s, 620.0));
    let run = |w: &mut World| {
        let mut t = 0.0;
        while t < 900.0 && w.region.squads.raids.iter().any(|r| r.phase != "over") {
            tick(w, 0.1);
            t += 0.1;
        }
        w.region.squads.raids.first().cloned().unwrap()
    };
    let r = run(&mut w);
    assert_eq!(r.outcome, "robbed", "{}", r.text);
    assert!(r.taken >= 3, "{}", r.taken);
    // A patrol two minutes away: some raids end before it, some do not.
    let mut saved = 0;
    for k in 0..6 {
        let mut w = World::new(SEED);
        w.region.squads.raid_next = 1e9;
        w.region.squads.dice = 1000 * k;
        stand(&mut w, [0.0, 760.0], 0.0);
        tick(&mut w, 0.05);
        let s = site(&w, "amb2");
        w.patrol_near(&s.road, s.at - 300.0);
        assert!(w.raid_make(&s, 620.0));
        let r = run(&mut w);
        assert!(!r.outcome.is_empty());
        saved += usize::from(r.outcome == "saved" || r.taken < 4);
    }
    assert!(saved >= 3, "the patrol helps: {saved} of 6");
}

#[test]
fn patrols_go_their_rounds_and_come_near_when_told() {
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    stand(&mut w, [1300.0, 1300.0], 0.0);
    let mut t = 0.0;
    while t < 420.0 {
        tick(&mut w, 0.1);
        t += 0.1;
    }
    let p = &w.region.squads.patrols;
    assert_eq!(p.len(), 2);
    assert!(p.iter().all(|p| p.phase != "off"), "{p:?}");
    let v = w.patrols_json();
    assert_eq!(v.as_array().unwrap().len(), 2, "{v}");
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_truck_of_the_network_is_stopped_robbed_and_goes_on() {
    let mut w = World::new(SEED);
    w.region.squads.raid_next = 1e9;
    stand(&mut w, [0.0, 760.0], 0.0);
    tick(&mut w, 0.05);
    for p in w.region.squads.patrols.iter_mut() {
        p.until = 1e9;
    }
    // Wait for a loaded truck on one of the dangerous roads.
    let roads = w.region.squads.cfg.raids.roads.clone();
    let mut t = 0.0;
    let mut hit = false;
    while !hit && t < 5400.0 {
        tick(&mut w, 0.5);
        t += 0.5;
        for id in &roads {
            let s = site(&w, id);
            if w.raid_prey().iter().any(|p| {
                p.road == s.road
                    && w.raid_ahead(p, s.at)
                        .is_some_and(|g| g > 160.0 && g < 1200.0)
            }) {
                assert!(w.raid_make(&s, 620.0));
                hit = true;
                break;
            }
        }
    }
    assert!(hit, "a truck on a dangerous road in an hour and a half");
    let r = w.region.squads.raids[0].clone();
    assert!(!r.net.is_empty(), "a truck of the network");
    println!("{:.0} s: {} on {}, {} crates", t, r.net, r.site.road, r.had);
    let k = w
        .region
        .net
        .trucks
        .iter()
        .position(|t| t.id == r.net)
        .unwrap();
    let mut end = 0.0;
    let mut left = None;
    while end < 900.0 && w.region.squads.raids.iter().any(|r| r.phase != "over") {
        tick(&mut w, 0.1);
        end += 0.1;
        if left.is_none() && w.region.squads.raids[0].phase == "leave" {
            left = Some(w.region.net.trucks[k].load.iter().flatten().count() as i64);
        }
    }
    let r = w.region.squads.raids.first().cloned().unwrap();
    println!("{end:.0} s: {} {} taken, {}", r.outcome, r.taken, r.text);
    assert_eq!(r.outcome, "robbed");
    let net = &w.region.net;
    for g in 0..net.goods.len() {
        assert_eq!(net.leak(g), 0, "{}", net.goods[g]);
    }
    assert!(!net.trucks[k].stopped, "it goes on");
    let left = left.expect("the raid was over once");
    assert!(left <= r.had - r.taken, "{left} of {}", r.had);
    assert_eq!(w.econ.money_sum(), 0);
}

/// A raid near the player that has just begun; the truck, the raid.
/// Raids go where the load, the road and their hunger say, wherever the
/// player is and when he is nowhere; and only on trucks of the network.
#[test]
fn raids_do_not_look_for_the_player() {
    let mut w = World::new(SEED);
    stand(&mut w, [0.0, 760.0], 0.0);
    tick(&mut w, 0.05);
    let mut same = 0;
    let (mut places, mut n, mut last) = (BTreeSet::new(), 0, 0);
    for k in 0..(5 * 3600 * 4) {
        tick(&mut w, 0.25);
        if k % 40 == 0 {
            // The choice is the same with him beside every place in turn.
            let want = w.raid_wanted().map(|d| d.id);
            let eyes = w.region.person.eyes;
            if let Some(want) = want {
                same += 1;
                for s in w.region.squads.cfg.raids.roads.clone() {
                    let at = w.squad_site_at(&site(&w, &s));
                    // A little way off, as one who drives there.
                    w.region.person.eyes = Some(w.squad_ground([at[0], at[1] + 400.0]));
                    assert_eq!(w.raid_wanted().map(|d| d.id), Some(want.clone()), "at {s}");
                }
                // Before his very eyes they do not set up.
                let there = site(&w, &want);
                w.region.person.eyes = Some(w.squad_ground(w.squad_site_at(&there)));
                assert!(w.raid_watched(&there));
            }
            w.region.person.eyes = eyes;
        }
        if k == 3600 * 4 {
            w.region.person.eyes = None;
        }
        for r in &w.region.squads.raids {
            if r.id > last {
                last = r.id;
                n += 1;
                assert!(!r.net.is_empty(), "a truck out of nowhere");
                assert!(!w.calls_has(&r.net), "it stands broken already");
                places.insert(r.site.id.clone());
            }
        }
    }
    println!("{n} raids at {places:?}, the choice looked at {same} times");
    assert!(n >= 6 && places.len() >= 3 && same > 5, "{n} at {places:?}");
    assert_eq!(w.econ.money_sum(), 0);
}

fn raid_near(w: &mut World) -> (usize, raid::Raid) {
    w.region.squads.raid_next = 1e9;
    stand(w, [0.0, 760.0], 0.0);
    tick(w, 0.05);
    for p in w.region.squads.patrols.iter_mut() {
        p.until = 1e9;
    }
    let s = site(w, "amb2");
    let c = w.squad_site_at(&s);
    stand(w, [c[0] - 150.0, c[1] - 120.0], 0.0);
    assert!(w.raid_make(&s, 90.0));
    let mut t = 0.0;
    while t < 40.0 && w.region.squads.raids[0].phase != "fight" {
        tick(w, 1.0 / 30.0);
        t += 1.0 / 30.0;
    }
    // It rolls on for a moment with the wheel in rags.
    for _ in 0..120 {
        tick(w, 1.0 / 30.0);
    }
    let r = w.region.squads.raids[0].clone();
    assert_eq!(r.phase, "fight");
    (r.truck, r)
}

fn last_word(w: &World, who: &str) -> String {
    let f = w.facts.iter().rev();
    f.filter(|f| f.kind == "message" && f.data["who"] == who)
        .map(|f| f.data["text"].as_str().unwrap_or("").to_string())
        .next()
        .unwrap_or_default()
}

#[test]
fn who_beats_a_raid_off_is_paid_by_the_crate() {
    let mut w = World::new(SEED);
    let (truck, r) = raid_near(&mut w);
    let had = w.econ.accounts["player"];
    // Most of the crates are in the raiders' hands when they fall: that is no loss.
    let load = &mut w.region.fleet.cars[truck].load;
    let boxes: Vec<String> = load.iter_mut().take(4).filter_map(Option::take).collect();
    let mut boxes = boxes.into_iter();
    for id in &r.foes {
        let k = w.region.squads.group(id).unwrap();
        for m in &mut w.region.squads.groups[k].men {
            m.crate_of = boxes.next();
        }
    }
    assert_eq!(boxes.next(), None);
    for id in &r.foes {
        let k = w.region.squads.group(id).unwrap();
        for n in 0..w.region.squads.groups[k].men.len() {
            let at = w.region.squads.groups[k].men[n].pos;
            w.squads_hit(&format!("squad:{id}/{n}"), 999, at, "player");
        }
    }
    tick(&mut w, 1.0 / 30.0);
    let r = w.region.squads.raids[0].clone();
    assert_eq!((r.phase.as_str(), r.outcome.as_str()), ("leave", "saved"));
    let left = w.region.fleet.cars[truck].load.iter().flatten().count() as i64;
    assert_eq!(left, r.had, "every crate is back on the truck");
    let sum = 40 + 10 * left;
    assert_eq!(r.pay, sum);
    assert_eq!(w.econ.accounts["player"], had + sum);
    let word = last_word(&w, "Кордон");
    assert!(word.contains(&format!("всего {sum}")), "{word}");
    assert_eq!(w.econ.money_sum(), 0);
}

/// A man kneels in the open so far from the raiders for a minute, does not
/// fire back, and they all know of him: what is left of his health (0: dead);
/// `round` — how far round the truck from where the page's start puts him.
fn kneels(far: f64, round: f64) -> i64 {
    let mut w = World::new(SEED);
    let (truck, r) = raid_near(&mut w);
    let (c, eye) = (w.fleet_at(truck).0, w.region.person.eyes.unwrap());
    let e = w.region.geo.xz(eye);
    let a = (e[1] - c[1]).atan2(e[0] - c[0]) + round;
    let g = w.squad_ground([c[0] + a.cos() * far, c[1] + a.sin() * far]);
    let e = mad(g, up_at(g), 1.15);
    w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 1.0, 0.0]);
    for id in &r.foes {
        let k = w.region.squads.group(id).unwrap();
        let g = &mut w.region.squads.groups[k];
        (g.quiet, g.hostile, g.alarm_t, g.alarm_at) = (false, true, w.t, e);
    }
    let t0 = w.t;
    while w.t - t0 < 60.0 && w.fight.fighter.deaths == 0 {
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 1.0, 0.0]);
        tick(&mut w, 1.0 / 30.0);
    }
    let f = &w.fight.fighter;
    if f.deaths == 0 { f.health } else { 0 }
}

#[test]
fn one_man_against_a_raid_has_a_minute() {
    for far in [70.0, 100.0] {
        let left: Vec<i64> = (-4..=4).map(|k| kneels(far, 0.15 * f64::from(k))).collect();
        println!("{far} m: {left:?}");
        assert!(left.iter().all(|h| *h > 0), "{far} m: {left:?}");
        let mean = left.iter().sum::<i64>() / left.len() as i64;
        assert!((60..=95).contains(&mean), "{far} m: {left:?}");
    }
}

#[test]
fn a_stray_bullet_makes_nobody_a_raider() {
    let mut w = World::new(SEED);
    let (truck, _) = raid_near(&mut w);
    let c = &w.region.fleet.cars[truck];
    let (id, at) = (format!("car:{}", c.id), c.pos);
    let crimes = |w: &World| {
        w.region
            .law
            .deeds
            .iter()
            .filter(|d| d.kind == "damage")
            .count()
    };
    for n in 1..=3 {
        w.region_hit(&id, 25, at, "player");
        assert_eq!(w.region.squads.raids[0].ally, n == 3, "bullet {n}");
        assert!(n == 3 || crimes(&w) == 0, "bullet {n}");
    }
}

/// A rover without freight on the road of a raid, 260 m before the truck;
/// `to` is how far it goes past it, metres. How the raid took it.
fn drive_by(to: f64) -> (World, i64, bool) {
    let mut w = World::new(SEED);
    let (truck, r) = raid_near(&mut w);
    let car = w.fleet_index("v_rover1").unwrap();
    // No oncoming traffic: it goes round the truck by the other lane.
    for i in 0..w.region.fleet.cars.len() {
        if i != truck && w.region.fleet.cars[i].id.starts_with("tr") {
            w.fleet_hide(i);
        }
    }
    let mut way = Vec::new();
    for k in 0..700 {
        if let Some(p) = w.squad_on_road(&r.site.road, 4.0 * f64::from(k), -1.6) {
            way.push([p[0], p[1]]);
        }
    }
    let way = super::super::roads::smooth_line(&way, 3.0);
    let near = |w: &World, i: usize| {
        let at = w.fleet_at(i).0;
        (0..way.len())
            .min_by(|a, b| d2(way[*a], at).total_cmp(&d2(way[*b], at)))
            .unwrap()
    };
    let mid = near(&w, truck);
    let step = d2(way[mid], way[mid + 1]);
    let from = mid - (260.0 / step) as usize;
    w.fleet_place(
        car,
        way[from][0],
        way[from][1],
        yaw_to(way[from], way[from + 2]),
    );
    let e = w.region.fleet.cars[car].to_system([0.0, 1.4, 0.0]);
    w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
    let e = act(
        &mut w,
        "vehicle_enter",
        json!({"car": "v_rover1", "seat": 0, "force": true}),
    );
    assert_eq!(e["ok"], true, "{e}");
    let end = mid as f64 + to / step;
    for _ in 0..2400 {
        let k = near(&w, car) as f64;
        let e = w.region.fleet.cars[car].to_system([0.0, 1.4, 0.0]);
        w.set_person(&[e[0], e[1], e[2], 2.0, 0.0, 0.0, 0.0]);
        steer(&mut w, car, &way, if k < end { 15.0 } else { 0.0 });
        tick(&mut w, 1.0 / 30.0);
        if to > 200.0 && k >= end {
            break;
        }
    }
    let hostile = r.foes.iter().any(|id| {
        w.region
            .squads
            .group(id)
            .is_some_and(|k| w.region.squads.groups[k].hostile)
    });
    let hull = w.region.fleet.cars[car].hull;
    (w, hull, hostile)
}

#[test]
fn an_empty_rover_drives_past_a_raid_but_does_not_stand_beside_it() {
    let (w, hull, hostile) = drive_by(260.0);
    println!("past it: hull {hull}, {}", last_word(&w, "«Ржавые»"));
    assert!(!hostile, "it only drove by");
    assert!(hull >= 80, "a stray bullet at most: hull {hull}");
    assert!(last_word(&w, "«Ржавые»").contains("Проезжай"));
    let (_, hull, hostile) = drive_by(0.0);
    println!("beside it: hull {hull}");
    assert!(hostile, "who stands and looks is a foe");
}

#[test]
fn a_truck_that_somebody_hides_behind_does_not_burn() {
    let mut w = World::new(SEED);
    let (truck, r) = raid_near(&mut w);
    let k = w.region.squads.group(&r.foes[0]).unwrap();
    let foe = w.region.squads.groups[k].men[0].pos;
    let c = &w.region.fleet.cars[truck];
    // The truck stands between him and the raiders for two minutes.
    let side = -c.to_local(foe)[0].signum();
    let xz = w.region.geo.xz(c.to_system([side * 2.4, 0.0, 0.0]));
    for _ in 0..3600 {
        if w.region.squads.raids[0].phase != "fight" {
            break;
        }
        stand(&mut w, xz, 0.0);
        tick(&mut w, 1.0 / 30.0);
    }
    let r = &w.region.squads.raids[0];
    println!(
        "{} {} hull {}",
        r.phase, r.outcome, w.region.fleet.cars[truck].hull
    );
    assert!(!w.region.fleet.cars[truck].wreck);
    assert_ne!(r.outcome, "lost");
}

#[test]
fn who_takes_a_crate_is_one_of_the_raiders_and_wanted() {
    let mut w = World::new(SEED);
    let (truck, r) = raid_near(&mut w);
    let id = w.region.fleet.cars[truck].id.clone();
    // Too far for the hands.
    let e = act(&mut w, "squad_rob", json!({"car": id, "cell": 0}));
    assert_eq!(e["ok"], false, "{e}");
    let wid = w.fleet_def(truck).unwrap().wid;
    let l = w.region.fleet.cars[truck].to_local(w.fleet_cell(truck, 0).unwrap());
    let p = w.region.fleet.cars[truck].to_system([-wid * 0.5 - 1.0, 0.0, l[2]]);
    let xz = w.region.geo.xz(p);
    stand(&mut w, xz, 0.0);
    let had = w.econ.accounts["player"];
    let e = act(&mut w, "squad_rob", json!({"car": id, "cell": 0}));
    assert_eq!(e["ok"], true, "{e}");
    let item = w.econ.item(e["item"].as_str().unwrap()).unwrap().clone();
    assert!(item.owner.starts_with("n:"), "{}", item.owner);
    let at = w.item_pos(&item).unwrap();
    assert!(dist(at, p) < 2.5, "beside the truck: {}", dist(at, p));
    assert!(w.region.fleet.cars[truck].load[0].is_none());
    assert!(w.region.squads.raids[0].ally);
    assert!(
        w.facts.iter().any(|f| f.kind.contains("crime")
            || (f.kind == "law" && f.data.to_string().contains("theft"))),
        "the register knows"
    );
    // The raiders leave him alone and share at the end.
    let mut t = 0.0;
    while t < 400.0 && w.region.squads.raids[0].phase == "fight" {
        tick(&mut w, 1.0 / 30.0);
        t += 1.0 / 30.0;
        for id in &r.foes {
            if let Some(k) = w.region.squads.group(id) {
                assert!(!w.region.squads.groups[k].hostile, "{t:.0} s: they turned");
            }
        }
    }
    // The driver has seen who it was, and says so when his radio is free.
    for _ in 0..600 {
        tick(&mut w, 1.0 / 30.0);
    }
    assert!(w.region.law.records.iter().any(|r| r.kind == "theft"));
    let r = w.region.squads.raids[0].clone();
    println!("{t:.0} s: {} taken {} share {}", r.outcome, r.taken, r.pay);
    assert_eq!(r.outcome, "robbed");
    assert_eq!(r.pay, 12 * (r.taken - r.robbed));
    assert_eq!(w.econ.accounts["player"], had + r.pay);
    assert_eq!(w.econ.money_sum(), 0);
}

/// The next thing that a pair of hands does at the roadside.
fn by_hand(w: &mut World) {
    let c = &w.region.squads.convoy;
    let (apc, truck, job, n) = (c.apc, c.trucks[c.hurt], c.mend, c.jack.n);
    let pad = w.region.squads.cfg.convoy.jack.pad;
    let all = w.region.squads.cfg.convoy.jack.free + w.region.squads.cfg.convoy.jack.load;
    let corner = w.region.fleet.cars[truck].to_system([pad[0], 0.35, pad[2]]);
    let (kit, under) = (c.kit, c.jack.under);
    let (at, extra, kind) = match (kit, w.jack_at()) {
        (false, _) => (w.squad_box(apc), json!({}), "squad_kit"),
        (_, At::Box) => (w.squad_box(apc), json!({}), "jack_take"),
        (_, At::Hand) => (corner, json!({}), "jack_set"),
        _ if !under && job >= 5 => (corner, json!({}), "jack_take"),
        _ if !under => (corner, json!({"on": true}), "jack_slide"),
        _ if job == 0 && n < all => (corner, json!({}), "jack_pump"),
        _ if job < 5 => (w.convoy_wheel().unwrap(), json!({}), "squad_mend"),
        _ if n > 0 => (corner, json!({}), "jack_down"),
        _ => (corner, json!({"on": false}), "jack_slide"),
    };
    w.set_person(&[at[0], at[1], at[2], 0.0, 0.0, 0.0, 0.0]);
    let _ = act(w, kind, extra);
}

/// The roadside wheel: the key first, then its motions one after another, none
/// of them quicker than a hand, and the truck stands on a whole wheel.
#[test]
fn the_wheel_is_changed_by_its_own_motions() {
    let mut w = World::new(SEED);
    let r = w.squads_setup("story_convoy", "mend").unwrap();
    assert!(r.is_ok(), "{r:?}");
    let jobs = w.region.forge.data.nodes.job("tire").to_vec();
    assert_eq!(jobs.len(), 5);
    for j in &jobs {
        let told = !j.open.is_empty() && !j.name.is_empty() && j.s > 1.0;
        assert!(told, "{}", j.id);
    }
    let i = w.region.squads.convoy.trucks[w.region.squads.convoy.hurt];
    let cfg = w.region.squads.cfg.convoy.jack.clone();
    let near = |w: &mut World, p: V3| w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    let says = |r: &Value, part: &str| {
        let why = r["reason"].as_str().unwrap_or("");
        assert!(why.contains(part), "{part}: {r}");
    };
    // How high a point of the truck is over the place where it stood.
    let high = |w: &World, p: V3, from: V3| {
        let c = &w.region.fleet.cars[i];
        dot(sub(c.to_system(p), from), c.up())
    };
    let hub = [1.18, 0.0, -3.1];
    let calm = |w: &mut World, s: f64| {
        for _ in 0..(s / 0.05) as usize {
            tick(w, 0.05);
        }
    };
    calm(&mut w, 4.0);
    // Where these points were when the truck came to rest.
    let (pos, q, _) = w.region.squads.convoy.jack.base.clone().unwrap();
    let rear = [-1.18, 0.0, 2.6];
    let (stood, far) = (
        mad(pos, q.0.rotate(hub), 1.0),
        mad(pos, q.0.rotate(rear), 1.0),
    );
    let (low, level) = {
        let j = &w.region.squads.convoy.jack;
        (j.low, j.level)
    };
    assert!((0.09..0.15).contains(&(level - low)), "{low} {level}");
    // The corner hangs on the wheel in rags, the other end stays.
    assert!((high(&w, hub, stood) - 0.75 * low).abs() < 0.01);
    assert!(high(&w, rear, far).abs() < 0.03);

    let at = w.convoy_wheel().unwrap();
    near(&mut w, at);
    says(&act(&mut w, "squad_mend", json!({})), "нужен ключ");
    let kit = w.squad_box(w.region.squads.convoy.apc);
    near(&mut w, kit);
    assert_eq!(act(&mut w, "squad_kit", json!({}))["ok"], true);
    // The nut turns on the ground; the wheel under the truck's weight stays.
    near(&mut w, at);
    assert_eq!(act(&mut w, "squad_mend", json!({}))["ok"], true);
    calm(&mut w, 1.0);
    says(&act(&mut w, "squad_mend", json!({})), "домкрат");

    // Out of the box, before the bracket, under it.
    let corner = |w: &World| {
        let c = &w.region.fleet.cars[i];
        c.to_system([cfg.pad[0], 0.35, cfg.pad[2]])
    };
    let p = corner(&w);
    says(&act(&mut w, "jack_take", json!({})), "в ящике");
    near(&mut w, kit);
    let r = act(&mut w, "jack_take", json!({}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.thing_in_hand().unwrap().kind, "jack");
    says(&act(&mut w, "jack_set", json!({})), "далеко");
    near(&mut w, p);
    assert_eq!(act(&mut w, "jack_set", json!({}))["ok"], true);
    assert!(w.thing_in_hand().is_none_or(|t| t.kind != "jack"));
    says(&act(&mut w, "jack_pump", json!({})), "задвиньте");
    let r = act(&mut w, "jack_slide", json!({"on": true}));
    assert_eq!(r["ok"], true, "{r}");
    says(&act(&mut w, "jack_take", json!({})), "под машиной");

    // It rises with every stroke, only while somebody pumps.
    let mut last = high(&w, hub, stood);
    for n in 1..=cfg.free + cfg.load {
        let r = act(&mut w, "jack_pump", json!({}));
        assert_eq!((&r["ok"], &r["n"]), (&json!(true), &json!(n)), "{r}");
        calm(&mut w, 0.1);
        let now = high(&w, hub, stood);
        assert!(now >= last - 1e-6 && (n > cfg.free || now == last), "{n}");
        last = now;
    }
    calm(&mut w, 1.0);
    assert!((high(&w, hub, stood) - 0.75 * (level + cfg.clear)).abs() < 0.01);
    says(&act(&mut w, "jack_pump", json!({})), "выше не нужно");
    says(&act(&mut w, "jack_slide", json!({"on": false})), "держит");

    for (k, j) in jobs.iter().enumerate().skip(1) {
        assert_eq!(w.region.fleet.cars[i].part(convoy::WHEEL), 0);
        near(&mut w, at);
        let r = act(&mut w, "squad_mend", json!({}));
        assert_eq!((&r["ok"], &r["job"]), (&json!(true), &json!(k + 1)), "{r}");
        if k + 1 < jobs.len() {
            let r = act(&mut w, "squad_mend", json!({}));
            assert!(r["ok"] == false, "{}: {r}", j.id);
        }
        // Nothing holds the corner but the jack.
        near(&mut w, p);
        if k == 1 || k == 2 {
            says(&act(&mut w, "jack_down", json!({})), "колеса на оси нет");
        }
        calm(&mut w, 1.0);
    }
    assert!(w.region.fleet.cars[i].part(convoy::WHEEL) >= 90);
    // The truck does not leave from the jack.
    assert_eq!(w.region.squads.convoy.phase, "mend");
    says(&act(&mut w, "jack_slide", json!({"on": false})), "держит");
    assert_eq!(act(&mut w, "jack_down", json!({}))["ok"], true);
    says(&act(&mut w, "jack_slide", json!({"on": false})), "держит");
    calm(&mut w, 2.0);
    assert!((high(&w, hub, stood) - 0.75 * level).abs() < 0.005);
    let r = act(&mut w, "jack_slide", json!({"on": false}));
    assert_eq!(r["ok"], true, "{r}");
    // The truck waits until somebody has it in the hand.
    tick(&mut w, 0.5);
    assert_eq!(w.region.squads.convoy.phase, "mend");
    let r = act(&mut w, "jack_take", json!({}));
    assert_eq!(r["ok"], true, "{r}");
    tick(&mut w, 0.05);
    assert_eq!(w.region.squads.convoy.phase, "on");
    // On a good wheel it stands where the jack let it down.
    calm(&mut w, 0.5);
    assert!((high(&w, hub, stood) - 0.75 * level).abs() < 0.02);
    // The box is open for it still.
    let kit = w.squad_box(w.region.squads.convoy.apc);
    near(&mut w, kit);
    assert_eq!(act(&mut w, "jack_stow", json!({}))["ok"], true);
    assert!(w.region.person.things.iter().all(|t| t.kind != "jack"));
    assert_eq!(w.econ.money_sum(), 0);
}

/// Nobody comes back to the jack: the driver finishes, nothing of it is left
/// under the truck, and the truck stands as it stood.
#[test]
fn the_driver_ends_the_work_that_was_left() {
    let mut w = World::new(SEED);
    w.squads_setup("story_convoy", "mend").unwrap().unwrap();
    let i = w.region.squads.convoy.trucks[w.region.squads.convoy.hurt];
    let was = w.region.fleet.cars[i].pos;
    for _ in 0..60 {
        tick(&mut w, 0.1);
        by_hand(&mut w);
    }
    assert!(w.region.squads.convoy.jack.n > 0);
    let mut s = 0.0;
    while w.region.squads.convoy.phase == "mend" && s < 200.0 {
        tick(&mut w, 0.1);
        s += 0.1;
    }
    assert!((150.0..190.0).contains(&s), "{s:.0} s");
    assert!(w.region.person.things.iter().all(|t| t.kind != "jack"));
    assert!(dist(w.region.fleet.cars[i].pos, was) < 0.02);
}
