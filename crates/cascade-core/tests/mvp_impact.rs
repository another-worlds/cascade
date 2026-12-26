//! Shots change the world (Alex, 2026-12-23: «мир не реагирует на стрельбу и
//! нет повреждений»): marks by material, crates, terminals, lamps, people,
//! the law and its drone, the ship's guns, the ship's own sectors.
use cascade_core::mvp::World;
use cascade_core::mvp::fight::CARBINE_DMG;
use cascade_core::mvp::impact::{CRATE_HP, CRATE_LEAK, MARKS, SCREEN_FIX_S};
use cascade_core::mvp::math::{V3, add, dist, dot, len, mad, norm, scale, sub};
use cascade_core::mvp::terrain::{MOON_CENTER, R_M};
use serde_json::{Value, json};

const IDLE: [f64; 10] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0];

fn world() -> World {
    World::new(1)
}

fn at(w: &World, place: &str, l: V3) -> V3 {
    w.places.get(place).unwrap().frame.to_system(l)
}

fn dir(w: &World, place: &str, l: V3) -> V3 {
    w.places.get(place).unwrap().frame.dir_to_system(norm(l))
}

fn run(w: &mut World, secs: f64) {
    for _ in 0..(secs * 30.0).round() as usize {
        w.step(&IDLE, 1.0 / 30.0);
    }
}

/// A thing that the person carries goes into the hand.
fn draw(w: &mut World, kind: &str, eye: V3) {
    let p = &w.region.person;
    if p.in_hand().is_some_and(|t| t.kind == kind) {
        return;
    }
    let t = p.things.iter().find(|t| t.kind == kind && t.carried());
    let id = t.expect("it is on the person").id.clone();
    let r = w.act(&json!({"kind": "thing_draw", "actor_pos": eye, "thing": id}));
    assert_eq!(r["ok"], true, "{kind}: {r}");
}

/// One shot of the carbine from a body at `eye` along `d` (system frame),
/// as soon as the carbine is ready.
fn shoot(w: &mut World, eye: V3, d: V3) -> Value {
    w.set_body(Some(eye));
    draw(w, "carbine", eye);
    for _ in 0..200 {
        if w.fight.fighter.battery < 3 && w.fight.fighter.reload_until.is_none() {
            w.fight.fighter.spares = 3;
            w.act(&json!({"kind": "carbine_reload", "actor_pos": eye}));
        }
        let r = w.act(&json!({"kind": "carbine_fire", "actor_pos": eye, "dir": d}));
        if r["ok"] == true {
            return r;
        }
        w.step(&IDLE, 1.0 / 30.0);
    }
    panic!("the carbine never fired");
}

fn facts(w: &World, kind: &str) -> Vec<Value> {
    w.facts
        .iter()
        .filter(|f| f.kind == kind)
        .map(|f| f.data.clone())
        .collect()
}

#[test]
fn a_shot_leaves_a_mark_on_what_it_hits_by_its_material() {
    let mut w = world();
    // (place, eye, direction, on, material)
    let cases: [(&str, V3, V3, &str, &str); 4] = [
        (
            "station",
            [0.0, 1.7, 0.0],
            [0.1, -1.0, 0.1],
            "wall",
            "metal",
        ),
        (
            "city",
            [-100.0, 21.7, -5.0],
            [0.1, -1.0, 0.1],
            "wall",
            "concrete",
        ),
        (
            "settlement",
            [15.0, 1.7, 35.0],
            [0.1, -1.0, 0.1],
            "ground",
            "regolith",
        ),
        (
            "outpost",
            [0.0, 1.7, 40.0],
            [0.1, -1.0, 0.1],
            "ground",
            "regolith",
        ),
    ];
    for (k, (place, eye, d, on, mat)) in cases.into_iter().enumerate() {
        let (e, dv) = (at(&w, place, eye), dir(&w, place, d));
        let r = shoot(&mut w, e, dv);
        assert_eq!(r["on"], on, "{place}: {r}");
        assert_eq!(r["mat"], mat, "{place}: {r}");
        let m = w.impact.marks.back().expect("a mark").clone();
        assert_eq!(m.n, k as u64 + 1);
        // The mark lies where the shot ended: on the aim, but for the barrel's
        // own spread, on a surface that looks at the shooter.
        let t = dot(sub(m.pos, e), dv);
        assert!((1.0..3.0).contains(&t), "{place}: {t} m");
        let to = [0, 1, 2].map(|i| r["to"][i].as_f64().unwrap());
        assert!(dist(m.pos, to) < 1e-6, "{place}: {:?} is not {to:?}", m.pos);
        assert!(
            dist(m.pos, mad(e, dv, t)) < 0.0025 * t,
            "{place}: off the aim"
        );
        assert!(dot(m.normal, dv) < -0.5, "{place}: normal {:?}", m.normal);
        let f = facts(&w, "impact").pop().unwrap();
        assert_eq!(f["n"], m.n);
        assert_eq!(f["mark"], true);
    }
    // A shot into the sky leaves nothing.
    let (e, up) = (
        at(&w, "outpost", [0.0, 1.7, 40.0]),
        dir(&w, "outpost", [0.0, 1.0, 0.1]),
    );
    let r = shoot(&mut w, e, up);
    assert!(r["on"].is_null(), "{r}");
    assert_eq!(w.impact.marks.len(), 4);
    // The marks are a ring: the oldest goes, the numbers run on. Far out on the
    // open ground: in the yard the «Ржавые» shoot back, and their misses leave
    // marks of their own.
    let up = norm(sub(at(&w, "outpost", [0.0, 0.0, 1500.0]), MOON_CENTER));
    let r = R_M
        + w.terrain
            .surface_height(cascade_core::mvp::terrain::MOON, up);
    let e = add(MOON_CENTER, scale(up, r + 1.7));
    let d = dir(&w, "outpost", [0.1, -1.0, 0.1]);
    for _ in 0..MARKS + 20 {
        shoot(&mut w, e, d);
    }
    assert_eq!(w.impact.marks.len(), MARKS);
    assert_eq!(w.impact.n, MARKS as u64 + 24);
    let r = w.act(&json!({"kind": "marks_info"}));
    assert_eq!(r["marks"].as_array().unwrap().len(), MARKS);
}

#[test]
fn a_crate_leaks_breaks_and_its_contract_fails() {
    let mut w = world();
    // A freight contract: its crates stand on the cargo lift.
    let c = w
        .econ
        .contracts
        .iter()
        .find(|c| c.status == "open")
        .expect("a contract")
        .clone();
    let board = w
        .places
        .get(&c.from)
        .unwrap()
        .terminals
        .iter()
        .find(|t| t.kind == "contracts")
        .unwrap()
        .pos;
    let p = at(&w, &c.from, board);
    let r = w.act(&json!({"kind": "contract_accept", "contract": c.id, "actor_pos": p}));
    assert_eq!(r["ok"], true, "{r}");
    let id = r["crates"][0].as_str().unwrap().to_string();
    let item = w.econ.items.iter().find(|i| i.id == id).unwrap().clone();
    let pos = w.item_pos(&item).unwrap();
    let up = dir(&w, &c.from, [0.0, 1.0, 0.0]);
    let eye = mad(pos, up, 3.0);
    let down = scale(up, -1.0);
    let r = shoot(&mut w, eye, down);
    assert_eq!(r["on"], "crate", "{r}");
    assert!(
        (r["distance_m"].as_f64().unwrap() - 2.375).abs() < 1e-6,
        "{r}"
    );
    let now = w.econ.items.iter().find(|i| i.id == id).unwrap().mass_g;
    let leak = item.mass_g * CARBINE_DMG / (25 * CRATE_LEAK);
    assert_eq!(now, item.mass_g - leak);
    assert_eq!(w.impact.spilled_g, leak);
    // It holds as much as before: a short burst of light rounds.
    let more = (CRATE_HP + CARBINE_DMG - 1) / CARBINE_DMG - 1;
    for _ in 0..more {
        shoot(&mut w, eye, down);
    }
    // Broken: every gram of it is accounted for, the contract is lost.
    assert_eq!(w.impact.spilled_g, item.mass_g);
    assert_eq!(facts(&w, "crate_broken").len(), 1);
    let c = w.econ.contracts.iter().find(|x| x.id == c.id).unwrap();
    assert_eq!(c.status, "failed");
    // Nothing is there any more: the next shot goes past.
    let r = shoot(&mut w, eye, down);
    assert_ne!(r["on"], "crate", "{r}");
}

#[test]
fn a_shot_terminal_goes_dark_and_must_be_restored() {
    let mut w = world();
    let t = w
        .places
        .terminal("station", "shop")
        .expect("the station's shop")
        .clone();
    let (pos, face) = (at(&w, "station", t.pos), dir(&w, "station", t.facing));
    let eye = mad(pos, face, 1.4);
    let buy = json!({"kind": "sell", "place": "station", "item": "none", "actor_pos": eye});
    let before = w.act(&buy)["reason"].clone();
    assert!(!before.as_str().unwrap().contains("разбит"), "{before}");
    let r = shoot(&mut w, eye, scale(face, -1.0));
    assert_eq!(r["on"], "terminal", "{r}");
    assert!(w.impact.is_dark(&t.id));
    assert!(
        w.act(&buy)["reason"].as_str().unwrap().contains("разбит"),
        "a dark terminal still works"
    );
    // Restored by hand while the body stays by it.
    let fix = json!({"kind": "screen_fix", "terminal": t.id, "actor_pos": mad(pos, face, 9.0)});
    assert_eq!(w.act(&fix)["ok"], false, "restored from out of reach");
    let fix = json!({"kind": "screen_fix", "terminal": t.id, "actor_pos": eye});
    assert_eq!(w.act(&fix)["ok"], true);
    run(&mut w, SCREEN_FIX_S * 0.5);
    assert!(w.impact.is_dark(&t.id));
    w.set_body(Some(mad(pos, face, 9.0)));
    run(&mut w, SCREEN_FIX_S);
    assert!(w.impact.is_dark(&t.id), "restored by nobody");
    w.set_body(Some(eye));
    assert_eq!(w.act(&fix)["ok"], true);
    run(&mut w, SCREEN_FIX_S + 0.2);
    assert!(!w.impact.is_dark(&t.id));
    assert_eq!(w.act(&buy)["reason"], before);
    // And without anybody the port's service comes.
    shoot(&mut w, eye, scale(face, -1.0));
    assert!(w.impact.is_dark(&t.id));
    w.set_body(None);
    run(&mut w, 301.0);
    assert!(!w.impact.is_dark(&t.id));
}

#[test]
fn a_lamp_bursts_only_where_a_shot_landed() {
    let mut w = world();
    let (e, d) = (
        at(&w, "station", [0.0, 1.7, 0.0]),
        dir(&w, "station", [0.1, -1.0, 0.1]),
    );
    let lamp =
        |w: &mut World, p: V3| w.act(&json!({"kind": "lamp_hit", "lamp": "station:7", "at": p}));
    assert_eq!(lamp(&mut w, e)["ok"], false, "burst without a shot");
    let r = shoot(&mut w, e, d);
    let to = r["to"].as_array().unwrap();
    let to: V3 = [0, 1, 2].map(|i| to[i].as_f64().unwrap());
    assert_eq!(lamp(&mut w, add(to, [30.0, 0.0, 0.0]))["ok"], false);
    assert_eq!(lamp(&mut w, to)["ok"], true);
    assert_eq!(w.impact.lamps.len(), 1);
    assert_eq!(lamp(&mut w, to)["ok"], false, "the same lamp twice");
    w.set_body(None);
    run(&mut w, 241.0);
    assert!(w.impact.lamps.is_empty(), "nobody changed the lamp");
}

#[test]
fn a_shooting_at_the_station_is_a_crime_that_the_drone_answers() {
    let mut w = world();
    let eye = at(&w, "station", [0.0, 1.7, 0.0]);
    let floor = dir(&w, "station", [0.1, -1.0, 0.1]);
    shoot(&mut w, eye, floor);
    let c = facts(&w, "crime");
    assert_eq!(c.len(), 1);
    assert_eq!(c[0]["crime"], "gunfire");
    assert_eq!(c[0]["org"], "port");
    assert!(w.impact.panic.is_some(), "nobody is afraid");
    // Warned; no more shots: watched, then left alone, never hurt.
    let mut states = Vec::new();
    for _ in 0..(45 * 30) {
        w.set_body(Some(eye));
        w.step(&IDLE, 1.0 / 30.0);
        if states.last() != Some(&w.guard.state) {
            states.push(w.guard.state);
        }
    }
    assert_eq!(
        states,
        ["called", "come", "warn", "watch", "home", ""],
        "the guard's course"
    );
    assert_eq!(w.fight.fighter.health, 100);
    assert_eq!(w.fight.fighter.armour, 20);
    assert!(w.guard.drones.is_empty(), "the drone went home");
    // Shooting on under the warning: it fires, and it can be shot down.
    shoot(&mut w, eye, floor);
    let mut warned = false;
    for _ in 0..(20 * 30) {
        w.set_body(Some(eye));
        w.step(&IDLE, 1.0 / 30.0);
        if w.guard.state == "warn" && !warned {
            warned = true;
            assert!(dist(w.guard.drones[0].pos, eye) < 12.0);
            shoot(&mut w, eye, floor);
            assert_eq!(w.guard.state, "fire");
        }
    }
    assert!(warned, "no warning before the fire");
    let hits: Vec<Value> = facts(&w, "player_hit");
    assert!(!hits.is_empty(), "it never hit a body that stands still");
    assert_eq!(hits[0]["npc"], "дрон охраны");
    assert_eq!(hits[0]["damage"], 10);
    let mut w = world();
    shoot(&mut w, eye, floor);
    for _ in 0..(10 * 30) {
        w.set_body(Some(eye));
        w.step(&IDLE, 1.0 / 30.0);
        if w.guard.state == "warn" {
            break;
        }
    }
    for _ in 0..12 {
        let Some(d) = w.guard.drones.iter().find(|d| d.health > 0) else {
            break;
        };
        let to = norm(sub(d.pos, eye));
        shoot(&mut w, eye, to);
    }
    assert!(facts(&w, "drone_down").len() == 1, "it cannot be shot down");
    assert!(
        facts(&w, "crime")
            .iter()
            .any(|c| c["crime"] == "damage" && c["how"] == "сбит дрон охраны")
    );
}

#[test]
fn a_shot_at_the_captured_outpost_is_no_crime() {
    let mut w = world();
    let eye = at(&w, "outpost", [0.0, 1.7, 40.0]);
    let d = dir(&w, "outpost", [0.1, -1.0, 0.1]);
    shoot(&mut w, eye, d);
    assert!(facts(&w, "crime").is_empty());
    assert!(w.guard.state.is_empty());
}

#[test]
fn the_ship_guns_mark_the_ground_and_rocks_and_the_station_answers() {
    let mut w = world();
    // 400 m over the open moon, nose down.
    let up = norm([0.3, 0.8, 0.52]);
    let r = R_M
        + w.terrain
            .surface_height(cascade_core::mvp::terrain::MOON, up);
    let over = add(MOON_CENTER, scale(up, r + 400.0));
    w.put_in_space(over, scale(up, -1.0), [0.0, 0.0, 1.0]);
    let r = w.act(&json!({"kind": "guns_fire", "actor": "ship", "actor_pos": over}));
    assert_eq!(r["ok"], true, "{r}");
    assert!(facts(&w, "impact").is_empty(), "it lands before it flew");
    run(&mut w, 1.0);
    let i = facts(&w, "impact");
    assert_eq!(i.len(), 1);
    assert_eq!(i[0]["on"], "ground");
    assert_eq!(i[0]["mat"], "regolith");
    assert_eq!(i[0]["power"], 3);
    let m = w.impact.marks.back().unwrap().pos;
    assert!((dist(m, over) - 400.0).abs() < 12.0, "{} m", dist(m, over));
    // A rock of the belt.
    let near = w.places.get("belt_station").unwrap().frame.origin;
    let rock = w
        .belt
        .near(near, 20_000.0)
        .into_iter()
        .find(|r| r.radius > 12.0)
        .expect("a rock");
    let from = add(rock.center, [0.0, 0.0, rock.radius + 300.0]);
    w.put_in_space(from, [0.0, 0.0, -1.0], [0.0, 1.0, 0.0]);
    run(&mut w, 0.5);
    w.act(&json!({"kind": "guns_fire", "actor": "ship", "actor_pos": from}));
    run(&mut w, 1.0);
    let i = facts(&w, "impact");
    assert_eq!(i.last().unwrap()["on"], "rock", "{:?}", i.last());
    // At the main station: a fine, and the turrets fire back.
    let berth = at(&w, "station", [0.0, 60.0, 260.0]);
    let out = dir(&w, "station", [0.0, 0.0, 1.0]);
    let start = w.econ.accounts["player"];
    w.put_in_space(berth, out, dir(&w, "station", [0.0, 1.0, 0.0]));
    run(&mut w, 0.5);
    w.act(&json!({"kind": "guns_fire", "actor": "ship", "actor_pos": berth}));
    run(&mut w, 6.0);
    assert!(w.econ.accounts["player"] < start, "no fine");
    assert_eq!(w.econ.money_sum(), 0);
    assert!(
        facts(&w, "turret_shot")
            .iter()
            .any(|f| f["warning"] == false),
        "the turrets keep silent"
    );
}

#[test]
fn the_ship_is_hit_by_sector_and_the_service_mends_it() {
    let mut w = world();
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "pirate_fight"}));
    assert_eq!(r["ok"], true, "{r}");
    for _ in 0..(60 * 30) {
        w.step(&IDLE, 1.0 / 30.0);
        if facts(&w, "ship_hit").len() >= 6 {
            break;
        }
    }
    let hits = facts(&w, "ship_hit");
    assert!(hits.len() >= 5, "{} hits", hits.len());
    assert_eq!(hits[0]["absorbed"], true);
    assert!(hits.iter().any(|h| h["absorbed"] == false));
    let s = w.systems.struck.clone();
    assert!((len(s.from) - 1.0).abs() < 1e-9);
    assert!(w.systems.hull.iter().any(|h| *h < 100));
    let sum: i64 = w.systems.hull.iter().map(|h| 100 - h).sum();
    // At a repair terminal of the pad it is mended for money, once.
    assert!(
        w.put_on_pad("settlement", "settlement-pad-1") || {
            let pad = w.places.get("settlement").unwrap().pads[0].id.clone();
            w.put_on_pad("settlement", &pad)
        }
    );
    let t = at(
        &w,
        "settlement",
        w.places.terminal("settlement", "repair").unwrap().pos,
    );
    let start = w.econ.accounts["player"];
    let r = w.act(&json!({"kind": "ship_service", "actor_pos": t}));
    assert_eq!(r["ok"], true, "{r}");
    let cost = r["cost"].as_i64().unwrap();
    assert!(cost >= sum / 3, "{cost} credits for {sum} points");
    assert_eq!(w.econ.accounts["player"], start - cost);
    assert_eq!(w.econ.money_sum(), 0);
    assert_eq!(w.systems.hull, [100; 6]);
    assert_eq!(w.ship.component("shield").unwrap().health(), 100);
    assert_eq!(w.ship.component("hull").unwrap().health(), 100);
    let r = w.act(&json!({"kind": "ship_service", "actor_pos": t}));
    assert_eq!(r["ok"], false, "mended twice");
}

#[test]
fn the_bolts_that_miss_the_player_mark_the_walls() {
    let mut w = world();
    let near = at(&w, "outpost", [-1.0, 1.6, 37.0]);
    for i in 0..(20 * 30) {
        // Side steps: half of the bolts go past.
        let x = if (i / 20) % 2 == 0 { 0.0 } else { 1.6 };
        let p = add(near, scale(dir(&w, "outpost", [1.0, 0.0, 0.0]), x));
        w.set_body(Some(p));
        w.step(&IDLE, 1.0 / 30.0);
    }
    let i = facts(&w, "impact");
    assert!(
        i.iter().any(|f| f["power"] == 2 && f["by"] != "player"),
        "{} impacts",
        i.len()
    );
}
