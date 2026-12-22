//! The war for the roads: fights end, friends are spared, armour holds, the
//! convoy arrives with a gunner and with a driver, raids far away are real.
use super::super::super::World;
use super::super::super::math::{V3, dist, mad, sub};
use super::fire::turret_angles;
use super::*;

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
            let to = if w.region.squads.convoy.kit {
                w.convoy_wheel()
            } else {
                Some(w.squad_box(apc))
            };
            if let Some(p) = to {
                w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
                let kind = if w.region.squads.convoy.kit {
                    "squad_mend"
                } else {
                    "squad_kit"
                };
                let _ = act(&mut w, kind, json!({}));
            }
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
    w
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
