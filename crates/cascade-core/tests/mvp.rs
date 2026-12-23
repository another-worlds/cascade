//! The MVP world: terrain, places, beacons, flight, quantum travel and
//! interdiction, the belt, and the four professions.
use cascade_core::mvp::World;
use cascade_core::mvp::flight::Mode;
use cascade_core::mvp::math::{V3, add, dist, dot, len, norm, sub};
use cascade_core::mvp::places::Places;
use cascade_core::mvp::quantum::{FIELD_RADIUS, Profile, WIND_DOWN};
use cascade_core::mvp::terrain::{MOON, PLANET, R_M, R_P, Terrain, class};
use serde_json::{Value, json};

fn world() -> World {
    World::new(1)
}

fn fib(i: usize, n: usize) -> V3 {
    let y = 1.0 - 2.0 * (i as f64 + 0.5) / n as f64;
    let r = (1.0 - y * y).sqrt();
    let a = i as f64 * 2.399_963_229_728_653;
    [r * a.cos(), y, r * a.sin()]
}

/// Step `secs` seconds in frames of `dt` with a fixed input.
fn run(w: &mut World, input: &[f64], secs: f64, dt: f64) {
    let n = (secs / dt).round() as usize;
    for _ in 0..n {
        w.step(input, dt);
    }
}

const IDLE: [f64; 10] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0];

/// The city-local (x, z) of a planet direction near the pole, and back.
fn city_dir(x: f64, z: f64) -> V3 {
    norm([x / R_P, 1.0, z / R_P])
}

fn terminal(w: &World, place: &str, kind: &str) -> V3 {
    let p = w
        .places
        .get(place)
        .unwrap_or_else(|| panic!("place {place}"));
    let t = p
        .terminals
        .iter()
        .find(|t| t.kind == kind)
        .unwrap_or_else(|| panic!("terminal {kind} at {place}"));
    p.frame.to_system(t.pos)
}

/// A place that has terminals of all these kinds and a pad.
fn place_with(w: &World, kinds: &[&str]) -> String {
    w.places
        .list
        .iter()
        .find(|(_, p)| {
            !p.pads.is_empty()
                && kinds
                    .iter()
                    .all(|k| p.terminals.iter().any(|t| &t.kind == k))
        })
        .map(|(id, _)| id.clone())
        .unwrap_or_else(|| panic!("no place with {kinds:?}"))
}

fn land_at(w: &mut World, place: &str) {
    let pad = w.places.get(place).unwrap().pads[0].id.clone();
    assert!(w.put_on_pad(place, &pad));
}

fn act(w: &mut World, a: Value) -> Value {
    let r = w.act(&a);
    assert_eq!(r["ok"], true, "{a} -> {r}");
    r
}

fn wallet(w: &World) -> i64 {
    w.econ.accounts["player"]
}

// ---------- 1. Bodies and terrain ----------

#[test]
fn terrain_is_continuous_across_cube_faces() {
    let t = Terrain::new(1, &Places::load());
    // Walk 1 m steps across the edges and corners of a cube-sphere.
    for (a, b) in [
        ([1.0, 1.0 - 2e-4, 0.3], [1.0 - 2e-4, 1.0, 0.3]),
        ([0.4, 1.0, 1.0 - 2e-4], [0.4, 1.0 - 2e-4, 1.0]),
        ([1.0, 1.0, 1.0 - 2e-4], [1.0 - 2e-4, 1.0, 1.0]),
        ([-1.0, 0.2, 1.0 - 2e-4], [-1.0 + 2e-4, 0.2, 1.0]),
    ] {
        for body in [PLANET, MOON] {
            let r = if body == PLANET { R_P } else { R_M };
            let (a, b) = (norm(a), norm(b));
            let n = (dist(a, b) * r).ceil() as usize;
            let mut prev = t.surface_height(body, a);
            for i in 1..=n {
                let s = i as f64 / n as f64;
                let d = norm(add(a, cascade_core::mvp::math::scale(sub(b, a), s)));
                let h = t.surface_height(body, d);
                assert!((h - prev).abs() < 3.0, "jump {prev} -> {h} on body {body}");
                prev = h;
            }
        }
    }
}

#[test]
fn ocean_covers_about_55_percent() {
    let t = Terrain::new(1, &Places::load());
    let n = 20_000;
    let water = (0..n)
        .filter(|&i| t.sample(PLANET, fib(i, n)).0 < 0.0)
        .count();
    let share = water as f64 / n as f64;
    assert!((0.5..0.62).contains(&share), "ocean {share}");
    let hi = (0..n)
        .map(|i| t.sample(PLANET, fib(i, n)).0)
        .fold(f64::MIN, f64::max);
    assert!((2_800.0..5_000.0).contains(&hi), "highest {hi}");
}

/// Alex, 2026-12-22: not a river but a rift, the city goes down into it.
#[test]
fn the_city_stands_on_flat_land_over_dry_rifts_with_a_forest_beyond() {
    let places = Places::load();
    let t = Terrain::new(1, &places);
    let city = places.get("city").unwrap();
    let fl = city.flatten.clone().unwrap();
    let built = city.built.clone().unwrap();
    let rifts = &city.river;
    let near_rift = |x: f64, z: f64| {
        rifts.iter().any(|r| {
            r.points.windows(2).any(|s| {
                let (a, b) = ([s[0][0], 0.0, s[0][1]], [s[1][0], 0.0, s[1][1]]);
                cascade_core::mvp::math::segment_closest(a, b, [x, 0.0, z]).0
                    < r.width * 0.5 + r.bank.unwrap_or(r.width) + 1.0
            })
        })
    };
    let mut checked = 0;
    for i in -20..=20 {
        for j in -20..=20 {
            let (x, z) = (
                f64::from(i) * fl.radius / 20.0,
                f64::from(j) * fl.radius / 20.0,
            );
            if (x * x + z * z).sqrt() > fl.radius || near_rift(x, z) {
                continue;
            }
            let (h, c) = t.sample(PLANET, city_dir(x, z));
            assert!((h - fl.height).abs() < 0.01, "h {h} at {x},{z}");
            assert_ne!(c, class::WATER);
            checked += 1;
        }
    }
    assert!(checked > 500, "{checked} spots of level ground");
    assert_eq!(t.sample(PLANET, [0.0, 1.0, 0.0]).1, class::CITY);
    // The rifts are deep and dry along their whole lines, and a ship meets
    // their floor, not a sea that is not there.
    assert!(!rifts.is_empty());
    for r in rifts {
        let bed = r.bed.expect("a rift has a floor");
        assert!(r.dry && bed < fl.height - 400.0, "bed {bed}");
        for s in r.points.windows(2) {
            for k in 0..=10 {
                let f = f64::from(k) / 10.0;
                let (x, z) = (
                    s[0][0] + (s[1][0] - s[0][0]) * f,
                    s[0][1] + (s[1][1] - s[0][1]) * f,
                );
                let (h, c) = t.sample(PLANET, city_dir(x, z));
                assert!((h - bed).abs() < 0.01, "rift at {x},{z} is {h}");
                assert_eq!(c, class::CITY);
                assert_eq!(t.solid_height(PLANET, city_dir(x, z)), h);
            }
        }
    }
    // Beyond the city: bare ground round it, a forest to the north-east,
    // fields to the south-west.
    let ring = |d: f64| d * std::f64::consts::FRAC_1_SQRT_2;
    for d in [15_800.0, 16_800.0, 17_600.0] {
        let (x, z) = (ring(d), -ring(d));
        assert_eq!(
            t.sample(PLANET, city_dir(x, z)).1,
            class::FOREST,
            "NE {x},{z}"
        );
        assert_eq!(
            t.sample(PLANET, city_dir(-x, -z)).1,
            class::GRASS,
            "SW {x},{z}"
        );
    }
    let bare = (built.rx + built.arid) / 2.0;
    assert_eq!(t.sample(PLANET, city_dir(0.0, bare)).1, class::SAND);
    // Land all around the city.
    for k in 0..36 {
        let a = f64::from(k) * 10f64.to_radians();
        let (x, z) = (20_000.0 * a.cos(), 20_000.0 * a.sin());
        if !near_rift(x, z) {
            assert!(t.sample(PLANET, city_dir(x, z)).0 > 0.0, "sea at {x},{z}");
        }
    }
}

/// What a ship meets: the sea's level over water, the ground elsewhere.
#[test]
fn a_ship_meets_the_sea_or_the_ground() {
    let t = Terrain::new(1, &Places::load());
    let (mut sea, mut land) = (0, 0);
    for i in 0..4_000 {
        let d = fib(i, 4_000);
        let (h, c) = t.sample(PLANET, d);
        let solid = t.solid_height(PLANET, d);
        if c == class::WATER {
            assert_eq!(solid, h.max(0.0));
            sea += 1;
        } else {
            assert_eq!(solid, h);
            land += 1;
        }
    }
    assert!(sea > 1_000 && land > 1_000);
}

/// A shaft in a place's ground (the moon city's way down): level at its
/// floor, untouched beyond its bank, and one slope between them.
#[test]
fn a_pit_is_a_round_shaft_in_the_ground() {
    let plain = Places::load();
    let mut raw = plain.raw.clone();
    let level = plain
        .get("settlement")
        .unwrap()
        .flatten
        .clone()
        .unwrap()
        .height;
    raw["settlement"]["pit"] =
        json!({"cx": 120.0, "cz": -80.0, "radius": 90.0, "bank": 12.0, "floor": level - 260.0});
    let dug = Places::parse(&raw.to_string()).expect("a place with a pit parses");
    let (before, after) = (Terrain::new(205, &plain), Terrain::new(205, &dug));
    let frame = &plain.get("settlement").unwrap().frame;
    let dir = |d: f64, a: f64| {
        let p = frame.to_system([120.0 + d * a.cos(), 0.0, -80.0 + d * a.sin()]);
        norm(sub(p, cascade_core::mvp::terrain::MOON_CENTER))
    };
    for k in 0..12 {
        let a = f64::from(k) / 12.0 * std::f64::consts::TAU;
        for d in [0.0, 45.0, 89.0] {
            assert!((after.surface_height(MOON, dir(d, a)) - (level - 260.0)).abs() < 0.05);
        }
        for d in [103.0, 300.0] {
            assert_eq!(
                after.surface_height(MOON, dir(d, a)),
                before.surface_height(MOON, dir(d, a))
            );
        }
        let slope: Vec<f64> = (0..=12)
            .map(|i| after.surface_height(MOON, dir(90.0 + f64::from(i), a)))
            .collect();
        assert!(slope.windows(2).all(|w| w[1] >= w[0] - 1e-6), "{slope:?}");
    }
}

#[test]
fn the_moon_has_big_craters_on_the_near_side_and_ice() {
    let t = Terrain::new(1, &Places::load());
    let near: Vec<_> = t
        .big_craters()
        .into_iter()
        .filter(|c| c.0[1] < -0.4 && c.1 >= 20_000.0)
        .collect();
    assert!(near.len() >= 4);
    for (dir, radius, _, _) in &near {
        let floor = t.surface_height(MOON, *dir);
        // A point on the rim, one crater radius away.
        let side = norm(cascade_core::mvp::math::cross(*dir, [1.0, 0.0, 0.0]));
        let rim = norm(add(
            *dir,
            cascade_core::mvp::math::scale(side, radius / R_M),
        ));
        let rim_h = t.surface_height(MOON, rim);
        assert!(rim_h - floor > 500.0, "crater depth {}", rim_h - floor);
    }
    let n = 20_000;
    let ice = (0..n)
        .filter(|&i| t.sample(MOON, fib(i, n)).1 == class::ICE)
        .count();
    assert!(ice > 0);
    assert!((0..n).all(|i| matches!(t.sample(MOON, fib(i, n)).1, class::ICE | class::REGOLITH)));
}

// ---------- 2. Places ----------

/// The page opens world 205 (apps/mvp/src/main.mjs): there the settlement and
/// the outpost must stand on the level of the land around them. The generator
/// once sampled world 1 and put the outpost in a pit a kilometre deep.
#[test]
fn the_moon_places_stand_level_with_the_land_around_them() {
    let w = World::new(205);
    for id in ["settlement", "outpost"] {
        let p = w.places.get(id).expect("a place on the moon");
        let fl = p.flatten.as_ref().expect("flat ground");
        let r = fl.radius + fl.blend + 100.0;
        for k in 0..16 {
            let a = f64::from(k) / 16.0 * std::f64::consts::TAU;
            let at = p.frame.to_system([r * a.cos(), 0.0, r * a.sin()]);
            let dir = norm(sub(at, cascade_core::mvp::terrain::MOON_CENTER));
            let h = w.terrain.surface_height(MOON, dir);
            assert!(
                (h - fl.height).abs() < 260.0,
                "{id}: the land {r:.0} m away is {:.0} m off its level",
                h - fl.height
            );
        }
    }
}

#[test]
fn places_parse_and_frames_round_trip() {
    let w = world();
    for id in ["city", "station", "belt_station", "settlement"] {
        let p = w.places.get(id).unwrap_or_else(|| panic!("{id}"));
        let f = &p.frame;
        for (a, b) in [(f.x, f.y), (f.y, f.z), (f.x, f.z)] {
            assert!(dot(a, b).abs() < 1e-5);
        }
        assert!((len(f.x) - 1.0).abs() < 1e-5);
        let local = [12.5, -3.0, 40.0];
        assert!(dist(f.to_local(f.to_system(local)), local) < 1e-3);
    }
    assert!(w.places_json().get("city").is_some());
}

#[test]
fn place_data_parses_leniently() {
    let text = r#"{"version": 2, "city": {"name": "Город", "frame": {"origin": [0, 1000000, 0]},
        "pads": [{"id": "p", "center": [0, 20, 0], "size": [30, 40], "lights": 4}],
        "extra": {"anything": true}}}"#;
    let p = Places::parse(text).unwrap();
    assert_eq!(p.list.len(), 1);
    let city = p.get("city").unwrap();
    assert_eq!(city.frame.x, [1.0, 0.0, 0.0]);
    assert!(city.terminals.is_empty() && city.flatten.is_none());
    assert_eq!(p.raw["city"]["extra"]["anything"], true);
}

// ---------- 3. Beacons ----------

#[test]
fn twelve_beacons_and_the_places() {
    let w = world();
    let ids: Vec<&str> = w.destinations.iter().map(|d| d.id.as_str()).collect();
    for b in ["planet", "moon"] {
        for a in ["px", "nx", "py", "ny", "pz", "nz"] {
            assert!(ids.contains(&format!("{b}_{a}").as_str()));
        }
    }
    for p in ["station", "belt_station", "settlement", "city_approach"] {
        assert!(ids.contains(&p), "{p}");
    }
    let north = w.destinations.iter().find(|d| d.id == "planet_py").unwrap();
    assert!(north.name.contains("северный"));
    assert!(dist(north.pos, [0.0, 1.5e6, 0.0]) < 1e-6);
    let moon = w.destinations.iter().find(|d| d.id == "moon_ny").unwrap();
    assert!(dist(moon.pos, [0.0, 59.4e6, 0.0]) < 1e-6);
}

#[test]
fn blocked_jumps_are_refused_with_a_reason() {
    let mut w = world();
    // Through the planet.
    w.put_in_space([0.0, -1.5e6, 0.0], [0.0, 1.0, 0.0], [1.0, 0.0, 0.0]);
    let r = w.qt_select("moon_ny");
    assert_eq!(r["ok"], false);
    assert!(r["reason"].as_str().unwrap().contains("Планета"), "{r}");
    // Too low over the ground: 1 km up, 40 km from the city.
    let t = Terrain::new(1, &Places::load());
    let d = city_dir(40_000.0, 0.0);
    let h = t.surface_height(PLANET, d).max(0.0);
    w.put_in_space(
        cascade_core::mvp::math::scale(d, R_P + h + 1_000.0),
        [0.0, 1.0, 0.0],
        [1.0, 0.0, 0.0],
    );
    let r = w.qt_select("moon_ny");
    assert_eq!(r["reason"], "слишком близко к поверхности");
    assert_eq!(w.qt_engage()["ok"], false);
    // Next to the main station.
    let st = w.places.get("station").unwrap().frame.clone();
    w.put_in_space(
        st.to_system([0.0, 300.0, 0.0]),
        [0.0, 1.0, 0.0],
        [1.0, 0.0, 0.0],
    );
    let r = w.qt_select("moon_ny");
    assert_eq!(r["reason"], "слишком близко к постройке");
    // From the city approach point, inside the air, a jump up is allowed.
    let approach = w
        .destinations
        .iter()
        .find(|d| d.id == "city_approach")
        .unwrap()
        .pos;
    w.put_in_space(approach, [0.0, 1.0, 0.0], [1.0, 0.0, 0.0]);
    assert_eq!(w.qt_select("station")["ok"], true);
    // From the station down to the city approach: allowed (the end is in the air).
    w.put_in_space(
        st.to_system([0.0, 0.0, 8_000.0]),
        [0.0, -1.0, 0.0],
        [1.0, 0.0, 0.0],
    );
    assert_eq!(
        w.qt_select("city_approach")["ok"],
        true,
        "{}",
        w.qt_select("city_approach")
    );
    // A landed ship does not engage.
    land_at(&mut w, "city");
    w.qt_select("station");
    assert_eq!(w.qt_engage()["ok"], false);
}

// ---------- 4. Flight ----------

#[test]
fn take_off_hover_and_land_softly_on_a_pad() {
    let mut w = world();
    assert_eq!(w.ship.mode, Mode::Landed);
    let start = w.ship.pos;
    let up = w.places.get("city").unwrap().frame.y;
    run(
        &mut w,
        &[0.0, 0.6, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
        4.0,
        1.0 / 60.0,
    );
    assert_eq!(w.ship.mode, Mode::Flight);
    let h = dot(sub(w.ship.pos, start), up);
    // 1.5 g up against 1 g: about 0.5 g net, 39 m in 4 s.
    assert!(h > 30.0, "climbed {h}");
    // Hover: coupled flight holds the ship against gravity.
    run(&mut w, &IDLE, 3.0, 1.0 / 60.0);
    let h1 = dot(sub(w.ship.pos, start), up);
    run(&mut w, &IDLE, 2.0, 1.0 / 60.0);
    let h2 = dot(sub(w.ship.pos, start), up);
    assert!((h2 - h1).abs() < 1.0, "hover drift {h1} -> {h2}");
    // Down at 3 m/s: lands with no wear.
    for _ in 0..(120 * 60) {
        w.step(&[0.0, -0.02, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0], 1.0 / 60.0);
        if w.ship.mode == Mode::Landed {
            break;
        }
    }
    assert_eq!(w.ship.mode, Mode::Landed);
    assert!(
        dist(w.ship.pos, start) < 0.5,
        "landed {} m off",
        dist(w.ship.pos, start)
    );
    assert!(w.ship.components.iter().all(|c| c.history.is_empty()));
}

#[test]
fn a_hard_landing_wears_the_gear() {
    let mut w = world();
    run(
        &mut w,
        &[0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
        3.0,
        1.0 / 60.0,
    );
    // Decoupled, thrust off: the ship falls onto the pad.
    for _ in 0..(60 * 60) {
        w.step(&[0.0, -1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], 1.0 / 60.0);
        if !w.ship.component("gear").unwrap().history.is_empty() {
            break;
        }
    }
    let gear = w.ship.component("gear").unwrap();
    assert_eq!(gear.health(), 90);
    assert_eq!(gear.history[0].cause, "жёсткая посадка");
}

#[test]
fn coupled_speed_limits_scm_and_nav() {
    let mut w = world();
    w.put_in_space([0.0, 3.0e6, 0.0], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]);
    run(
        &mut w,
        &[0.0, 0.0, -1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
        20.0,
        1.0 / 30.0,
    );
    let v = len(w.ship.vel);
    assert!((v - 220.0).abs() < 2.0, "SCM {v}");
    run(
        &mut w,
        &[0.0, 0.0, -1.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.0],
        60.0,
        1.0 / 30.0,
    );
    let v = len(w.ship.vel);
    assert!(v > 1_100.0 && v <= 1_201.0, "NAV {v}");
    assert!(w.ship.nav);
    // Yaw right for 1 s at full stick turns the nose about 60° to the right.
    w.put_in_space([0.0, 3.0e6, 0.0], [0.0, 0.0, -1.0], [0.0, 1.0, 0.0]);
    run(
        &mut w,
        &[0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0],
        1.0,
        1.0 / 60.0,
    );
    let f = w.ship.forward();
    assert!(f[0] > 0.6, "nose {f:?}");
}

#[test]
fn the_space_brake_stops_the_ship_coupled_or_decoupled() {
    // Index 10 of the input is the space brake (Star Citizen's X): the ship
    // comes to rest in the local frame with full thrust, whatever the keys.
    let brake = |coupled: f64| [0.0, 0.0, -1.0, 0.0, 0.0, 0.0, 1.0, coupled, 0.0, 0.0, 1.0];
    for coupled in [1.0, 0.0] {
        let mut w = world();
        w.put_in_space([0.0, 3.0e6, 0.0], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]);
        // NAV speed first (boost, coupled), then let go and drift decoupled.
        run(
            &mut w,
            &[0.0, 0.0, -1.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.0],
            60.0,
            1.0 / 30.0,
        );
        let v0 = len(w.ship.vel);
        assert!(v0 > 1_100.0, "NAV {v0}");
        // Coasting decoupled keeps the speed: the brake is what stops it.
        run(
            &mut w,
            &[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
            2.0,
            1.0 / 30.0,
        );
        assert!(len(w.ship.vel) > 1_000.0, "coasting {}", len(w.ship.vel));
        // Hold the brake with the forward key still down: 3 g on every axis
        // takes 1 100+ m/s down in about 40 s, faster than coupled's 1.5 g retro.
        let mut t = 0.0;
        while len(w.ship.vel) > 0.5 && t < 60.0 {
            w.step(&brake(coupled), 1.0 / 30.0);
            t += 1.0 / 30.0;
        }
        assert!(len(w.ship.vel) <= 0.5, "still {} m/s", len(w.ship.vel));
        assert!(t < 45.0, "braking took {t:.1} s (coupled {coupled})");
        // Held on, it holds the ship still against gravity.
        let p = w.ship.pos;
        run(&mut w, &brake(coupled), 5.0, 1.0 / 30.0);
        assert!(dist(w.ship.pos, p) < 1.0, "drift {}", dist(w.ship.pos, p));
    }
    // Near the city, sliding sideways at low height: the brake stops it.
    let mut w = world();
    run(
        &mut w,
        &[0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
        6.0,
        1.0 / 60.0,
    );
    run(
        &mut w,
        &[1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.0],
        6.0,
        1.0 / 60.0,
    );
    assert!(len(w.ship.vel) > 60.0, "slide {}", len(w.ship.vel));
    run(
        &mut w,
        &[1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0],
        8.0,
        1.0 / 60.0,
    );
    assert!(len(w.ship.vel) < 0.5, "after brake {}", len(w.ship.vel));
}

#[test]
fn a_ship_cannot_pass_through_a_station() {
    let mut w = world();
    let st = w.places.get("station").unwrap().frame.clone();
    // The station's biggest solid.
    let vol = |s: &cascade_core::mvp::places::Solid| {
        (0..3).map(|a| (s.max[a] - s.min[a]).abs()).product::<f64>()
    };
    let solid = w
        .places
        .get("station")
        .unwrap()
        .solids
        .iter()
        .max_by(|a, b| vol(a).total_cmp(&vol(b)))
        .unwrap()
        .clone();
    let top = solid.min[1].max(solid.max[1]);
    let cx = (solid.min[0] + solid.max[0]) * 0.5;
    let cz = (solid.min[2] + solid.max[2]) * 0.5;
    w.put_in_space(
        st.to_system([cx, top + 60.0, cz]),
        st.dir_to_system([0.0, 0.0, -1.0]),
        st.y,
    );
    // Decoupled and diving: the deck stops it.
    run(
        &mut w,
        &[0.0, -1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
        6.0,
        1.0 / 60.0,
    );
    let l = st.to_local(w.ship.pos);
    assert!(l[1] > top, "ship at {} under the deck top {top}", l[1]);
}

// ---------- 5. Quantum travel ----------

fn to_moon(dt: f64, field: Option<V3>) -> World {
    let mut w = world();
    w.put_in_space([0.0, 1.5e6, 0.0], [0.0, 1.0, 0.0], [1.0, 0.0, 0.0]);
    if let Some(c) = field {
        w.add_interdictor(c, FIELD_RADIUS);
    }
    let r = w.qt_select("moon_ny");
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.qt_engage()["ok"], true);
    for _ in 0..((40.0 / dt) as usize) {
        w.step(&IDLE, dt);
        if w.qt.log.iter().any(|l| l.phase == "Г") {
            break;
        }
    }
    w
}

fn phase(w: &World, p: &str) -> (f64, f64) {
    let l =
        w.qt.log
            .iter()
            .find(|l| l.phase == p)
            .unwrap_or_else(|| panic!("no {p}"));
    (l.t_world, l.t_real)
}

#[test]
fn the_moon_jump_takes_under_30_seconds() {
    let w = to_moon(1.0 / 60.0, None);
    let (a, a_real) = phase(&w, "А");
    let (b, _) = phase(&w, "Б");
    let (v, _) = phase(&w, "В");
    let (g, g_real) = phase(&w, "Г");
    let travel = Profile::new(57_900_000.0).total();
    assert!((b - a - 12.0).abs() < 1e-6, "А→Б {}", b - a);
    assert!((v - b - travel).abs() < 1e-6, "Б→В {}", v - b);
    assert_eq!(v, g);
    assert!((g - a - 17.415).abs() < 0.01, "А→Г {}", g - a);
    assert!(g_real - a_real <= 30.0 && g_real - a_real >= g - a - 1e-9);
    assert!(dist(w.ship.pos, [0.0, 59.4e6, 0.0]) < 1e-3);
    assert_eq!(w.ship.mode, Mode::Flight);
    assert_eq!(w.ship.fuel_g, 160_000 - 57_900);
}

#[test]
fn an_interdiction_field_stops_the_jump_where_the_formula_says() {
    let start = [0.0, 1.5e6, 0.0];
    let emitter = [0.0, 1.5e6 + 28_950_000.0, 0.0];
    let entry = [0.0, emitter[1] - FIELD_RADIUS, 0.0];
    let exit = [0.0, entry[1] + WIND_DOWN, 0.0];
    for dt in [1.0 / 30.0, 1.0 / 60.0, 1.0 / 240.0, 4.0 / 60.0] {
        let w = to_moon(dt, Some(emitter));
        assert_eq!(w.qt.interruptions.len(), 1, "dt {dt}");
        let i = &w.qt.interruptions[0];
        assert!(dist(i.entry, entry) < 1.0, "entry {:?} at dt {dt}", i.entry);
        assert!(dist(i.exit, exit) < 1.0, "exit {:?} at dt {dt}", i.exit);
        assert!(dist(w.ship.pos, exit) < 1.0);
        assert!((dist(emitter, w.ship.pos) - 4_000.0).abs() < 1.0);
        assert!(i.v_entry >= 1.0e6);
        assert_eq!(w.ship.mode, Mode::Flight);
        assert_eq!(len(w.ship.vel), 0.0);
        // The wind-down takes T = 32/v seconds (v in km/s).
        let (b, _) = phase(&w, "Б");
        let (v, _) = phase(&w, "В");
        let prof = Profile::new(57_900_000.0);
        let t_e = prof.t_of_s(dist(start, entry));
        assert!((v - b - (t_e + 32_000.0 / i.v_entry)).abs() < 1e-6);
    }
    // A field 21 km off the line does nothing.
    let w = to_moon(1.0 / 60.0, Some([21_000.0, emitter[1], 0.0]));
    assert!(w.qt.interruptions.is_empty());
    assert!(dist(w.ship.pos, [0.0, 59.4e6, 0.0]) < 1e-3);
}

#[test]
fn a_spool_can_be_cancelled_and_needs_aim() {
    let mut w = world();
    w.put_in_space([0.0, 1.5e6, 0.0], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]);
    w.qt_select("moon_ny");
    assert_eq!(w.qt_engage()["ok"], true);
    run(&mut w, &IDLE, 3.0, 1.0 / 60.0);
    let p = w.ship.pos;
    assert_eq!(w.qt_cancel()["ok"], true);
    assert_eq!(w.ship.mode, Mode::Flight);
    assert!(dist(p, w.ship.pos) < 1.0);
    // Engage again with the nose 90° off: calibration waits.
    w.qt_engage();
    run(&mut w, &IDLE, 20.0, 1.0 / 60.0);
    assert_eq!(w.ship.mode, Mode::QtCalibrate);
    assert_eq!(w.qt.calib, 0.0);
    // Pitch up 90° (1.5 s at 60°/s), then hold: the jump starts 5 s after aim.
    run(
        &mut w,
        &[0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0],
        1.5,
        1.0 / 60.0,
    );
    for _ in 0..600 {
        let to = sub([0.0, 59.4e6, 0.0], w.ship.pos);
        let err = cascade_core::mvp::math::cross(w.ship.forward(), norm(to));
        let local = w.ship.q.unrotate(err);
        w.step(
            &[
                0.0,
                0.0,
                0.0,
                local[0] * 3.0,
                -local[1] * 3.0,
                0.0,
                0.0,
                1.0,
                0.0,
            ],
            1.0 / 60.0,
        );
        if w.ship.mode == Mode::QtTravel
            || w.ship.mode == Mode::Flight && w.qt.log.iter().any(|l| l.phase == "Г")
        {
            break;
        }
    }
    assert!(w.qt.log.iter().any(|l| l.phase == "Б"));
}

// ---------- 6. Rocks and marks ----------

#[test]
fn the_belt_is_the_same_every_time_and_has_its_markers() {
    let w = world();
    let w2 = world();
    let beacon = [0.0, 59.4e6, 0.0];
    let a = w.belt.near(beacon, 12_000.0);
    let b = w2.belt.near(beacon, 12_000.0);
    assert_eq!(a, b);
    let marker = a.iter().find(|r| r.id == "marker").expect("marker");
    assert!((dist(marker.center, beacon) - 3_000.0).abs() < 1.0);
    assert!((marker.radius - 18.0).abs() < 1e-9);
    assert_eq!(marker.kind, cascade_core::mvp::rocks::RockKind::Ice);
    // No made rock in the first 1.5 km around the beacon.
    assert!(
        a.iter()
            .all(|r| r.id == "marker" || dist(r.center, beacon) > 1_500.0)
    );
    assert!(a.len() > 3, "rocks near the beacon: {}", a.len());
    // The mining field near the belt station.
    let field: Vec<_> = (0..6)
        .map(|i| w.belt.get(&format!("field_{i}")).unwrap())
        .collect();
    let arrival = w
        .destinations
        .iter()
        .find(|d| d.id == "belt_station")
        .unwrap()
        .pos;
    let ice = field
        .iter()
        .filter(|r| r.kind == cascade_core::mvp::rocks::RockKind::Ice)
        .count();
    let ore = field
        .iter()
        .filter(|r| r.kind == cascade_core::mvp::rocks::RockKind::Ore)
        .count();
    assert_eq!((ice, ore), (3, 2));
    for r in &field {
        let d = dist(r.center, arrival);
        assert!(
            (7_000.0..9_000.0).contains(&d),
            "field rock {d} m from arrival"
        );
        for s in &field {
            if r.id != s.id {
                let d = dist(r.center, s.center);
                assert!((200.0..2_000.0).contains(&d), "{d}");
            }
        }
    }
    // A made rock found by id is the same rock.
    let any = a.iter().find(|r| r.id.starts_with('r')).unwrap();
    assert_eq!(&w.belt.get(&any.id).unwrap(), any);
}

#[test]
fn a_mark_needs_reach_and_survives_leaving() {
    let mut w = world();
    let marker = w.belt.get("marker").unwrap();
    let far = add(marker.center, [0.0, 2_000.0, 0.0]);
    let r =
        w.act(&json!({"kind": "mark_toggle", "actor": "ship", "actor_pos": far, "rock": "marker"}));
    assert_eq!(r["ok"], false);
    let near = add(marker.center, [0.0, 600.0, 0.0]);
    act(
        &mut w,
        json!({"kind": "mark_toggle", "actor": "ship", "actor_pos": near, "rock": "marker"}),
    );
    // Leave for the planet and come back: the light is still on.
    w.put_in_space([0.0, 1.5e6, 0.0], [0.0, 1.0, 0.0], [1.0, 0.0, 0.0]);
    run(&mut w, &IDLE, 1.0, 0.1);
    let again = w.belt.near([0.0, 59.4e6, 0.0], 5_000.0);
    assert!(again.iter().find(|r| r.id == "marker").unwrap().marked);
    act(
        &mut w,
        json!({"kind": "mark_toggle", "actor": "ship", "actor_pos": near, "rock": "marker"}),
    );
    assert!(!w.belt.get("marker").unwrap().marked);
}

// ---------- 7. Economy and professions ----------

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

/// Carry an item by beam: grab where it is, release at `to`.
fn beam(w: &mut World, item: &str, to: V3) -> Value {
    let it = w.econ.items.iter().find(|i| i.id == item).unwrap().clone();
    let at = w.item_pos(&it).unwrap();
    draw(w, "multitool", add(at, [0.0, 0.0, 3.0]));
    act(
        w,
        json!({"kind": "beam_grab", "actor_pos": add(at, [0.0, 0.0, 3.0]), "item": item}),
    );
    act(
        w,
        json!({"kind": "beam_release", "actor_pos": add(to, [0.0, 0.0, 3.0]), "pos": to}),
    )
}

#[test]
fn freight_full_cycle_pays_and_balances() {
    let mut w = world();
    land_at(&mut w, "station");
    let board = terminal(&w, "station", "contracts");
    // Out of reach first.
    let r = w.act(&json!({"kind": "contract_accept", "actor_pos": add(board, [5.0, 0.0, 0.0]), "contract": "c1"}));
    assert_eq!(r["ok"], false);
    let r = act(
        &mut w,
        json!({"kind": "contract_accept", "actor_pos": board, "contract": "c1", "op": "k1"}),
    );
    let crates: Vec<String> = r["crates"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_str().unwrap().to_string())
        .collect();
    assert_eq!(crates.len(), 2);
    // The same operation key again changes nothing.
    let again = w
        .act(&json!({"kind": "contract_accept", "actor_pos": board, "contract": "c1", "op": "k1"}));
    assert_eq!(again["repeat"], true);
    // Load both crates into cells 0 and 1.
    for (i, c) in crates.iter().enumerate() {
        let cell = w.ship.to_system(cascade_core::mvp::economy::CELLS[i]);
        let r = beam(&mut w, c, cell);
        assert_eq!(r["cell"], i);
    }
    // A miss of 10 cm does not lock: it falls to the floor.
    assert_eq!(w.cells()[0].as_deref(), Some(crates[0].as_str()));
    let inside = w.ship.to_system([0.0, 0.0, 0.0]);
    act(&mut w, json!({"kind": "hold_accept", "actor_pos": inside}));
    assert_eq!(wallet(&w), 200 + 40);
    // Accepting twice pays nothing more.
    act(&mut w, json!({"kind": "hold_accept", "actor_pos": inside}));
    assert_eq!(wallet(&w), 240);
    // Fly to the city (here: a debug teleport), unload onto its lift.
    land_at(&mut w, "city");
    let lift = terminal(&w, "city", "cargo");
    let up = w.places.get("city").unwrap().frame.y;
    for (i, c) in crates.iter().enumerate() {
        let to = add(
            add(lift, [0.0, 0.0, 0.0]),
            cascade_core::mvp::math::scale(up, 0.7 + i as f64 * 0.01),
        );
        let to = add(to, [(i as f64 - 0.5) * 1.2, 0.0, 0.0]);
        let r = beam(&mut w, c, to);
        assert_eq!(r["receipt"]["paid"], 50, "{r}");
        if i == 0 {
            // Partial delivery: one crate paid, contract still open.
            assert_eq!(w.econ.contracts[0].status, "accepted");
            assert_eq!(wallet(&w), 290);
        }
    }
    assert_eq!(
        w.econ
            .contracts
            .iter()
            .find(|c| c.id == "c1")
            .unwrap()
            .status,
        "done"
    );
    assert_eq!(wallet(&w), 340);
    assert_eq!(w.econ.money_sum(), 0);
    let s = w.state_json();
    assert_eq!(s["wallet"], 340);
    assert!(s["facts"].as_array().unwrap().len() <= 50);
}

#[test]
fn a_crate_off_by_ten_centimetres_rests_on_the_floor() {
    let mut w = world();
    land_at(&mut w, "station");
    let board = terminal(&w, "station", "contracts");
    let r = act(
        &mut w,
        json!({"kind": "contract_accept", "actor_pos": board, "contract": "c1"}),
    );
    let c = r["crates"][0].as_str().unwrap().to_string();
    let cell = w.ship.to_system(cascade_core::mvp::economy::CELLS[0]);
    let r = beam(&mut w, &c, add(cell, [0.1, 0.0, 0.0]));
    assert!(r.get("cell").is_none());
    assert_eq!(w.cells()[0], None);
}

/// Fly the laser on rock `id` with a bang-bang power around 55 until it
/// breaks; returns the number of seconds.
fn mine(w: &mut World, id: &str) -> f64 {
    act(w, json!({"kind": "mining_scan", "rock": id}));
    run(w, &IDLE, 2.1, 1.0 / 60.0);
    assert!(w.belt.get(id).unwrap().scanned);
    act(w, json!({"kind": "laser_target", "rock": id}));
    let mut t = 0.0;
    while w.belt.get(id).unwrap().state == "intact" && t < 30.0 {
        let p = if w.laser.energy < 55.0 { 1.0 } else { 0.2 };
        w.step(
            &[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, p],
            1.0 / 60.0,
        );
        t += 1.0 / 60.0;
    }
    t
}

fn park_near(w: &mut World, id: &str) {
    let r = w.belt.get(id).unwrap();
    w.put_in_space(
        add(r.center, [0.0, 0.0, r.radius + 60.0]),
        [0.0, 0.0, -1.0],
        [0.0, 1.0, 0.0],
    );
}

#[test]
fn mining_holds_the_green_zone_then_fills_the_storage() {
    let mut w = world();
    park_near(&mut w, "field_0");
    let t = mine(&mut w, "field_0");
    let rock = w.belt.get("field_0").unwrap();
    assert_eq!(rock.state, "fractured");
    // About 2 s to reach the green zone, then 4 s in it.
    assert!((5.5..7.0).contains(&t), "fracture after {t} s");
    assert_eq!(rock.fragments.len(), 4);
    let total: i64 = rock.fragments.iter().map(|f| f.mass_g).sum();
    assert_eq!(total, rock.mass_kg * 1000);
    let f = rock.fragments[0].id.clone();
    act(&mut w, json!({"kind": "collect", "fragment": f}));
    run(&mut w, &IDLE, 25.0, 1.0 / 30.0);
    assert_eq!(w.storage_used(), 1_000_000);
    let batch = w.econ.items.iter().find(|i| i.passport.is_some()).unwrap();
    let p = batch.passport.as_ref().unwrap();
    assert_eq!(
        (p.raw_g, p.useful_g, p.impurity_g),
        (1_000_000, 700_000, 300_000)
    );
    let rock = w.belt.get("field_0").unwrap();
    assert_eq!(rock.mined_g, 1_000_000);
    let left: i64 = rock.fragments.iter().map(|f| f.mass_g).sum();
    assert_eq!(left + rock.mined_g, rock.mass_kg * 1000);
}

#[test]
fn too_much_power_bursts_the_rock_and_wears_the_laser() {
    let mut w = world();
    park_near(&mut w, "field_2");
    act(&mut w, json!({"kind": "mining_scan", "rock": "field_2"}));
    run(&mut w, &IDLE, 2.1, 1.0 / 60.0);
    act(&mut w, json!({"kind": "laser_target", "rock": "field_2"}));
    run(
        &mut w,
        &[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 1.0],
        6.0,
        1.0 / 60.0,
    );
    let rock = w.belt.get("field_2").unwrap();
    assert_eq!(rock.state, "burst");
    assert!(rock.fragments.is_empty());
    assert_eq!(w.ship.component("laser").unwrap().health(), 85);
}

/// Mine `id` and fill the storage, then land at the belt station and unload.
fn mine_and_unload(w: &mut World, id: &str) -> (String, String) {
    park_near(w, id);
    mine(w, id);
    let f = w.belt.get(id).unwrap().fragments[1].id.clone();
    act(w, json!({"kind": "collect", "fragment": f}));
    run(w, &IDLE, 25.0, 1.0 / 30.0);
    let place = place_with(w, &["refinery"]);
    land_at(w, &place);
    let term = terminal(w, &place, "refinery");
    let r = act(w, json!({"kind": "unload", "actor_pos": term}));
    (place, r["batches"][0].as_str().unwrap().to_string())
}

/// Carry a thing from the storage at one place to the storage at another:
/// up the lift, by beam into the cassette, fly (a debug teleport), by beam
/// onto the other lift, down into storage.
fn carry(w: &mut World, item: &str, from: &str, to: &str) {
    if from == to {
        return;
    }
    land_at(w, from);
    let lift = terminal(w, from, "cargo");
    act(
        w,
        json!({"kind": "lift_up", "actor_pos": lift, "item": item}),
    );
    let free = w.cells().iter().position(Option::is_none).unwrap();
    let cell = w.ship.to_system(cascade_core::mvp::economy::CELLS[free]);
    beam(w, item, cell);
    land_at(w, to);
    let lift = terminal(w, to, "cargo");
    let up = w.places.get(to).unwrap().frame.y;
    beam(w, item, add(lift, cascade_core::mvp::math::scale(up, 0.7)));
    act(
        w,
        json!({"kind": "lift_down", "actor_pos": lift, "item": item}),
    );
}

#[test]
fn refining_runs_on_world_time_with_two_machines() {
    let mut w = world();
    let (place, ice) = mine_and_unload(&mut w, "field_0");
    let term = terminal(&w, &place, "refinery");
    let r = act(
        &mut w,
        json!({"kind": "refine_start", "actor_pos": term, "batch": ice}),
    );
    assert_eq!(wallet(&w), 200 - 70);
    let job = r["job"]["id"].as_u64().unwrap();
    assert_eq!(r["job"]["output_g"], 700_000);
    run(&mut w, &IDLE, 89.0, 0.5);
    let r = w.act(&json!({"kind": "refine_collect", "actor_pos": term, "job": job}));
    assert_eq!(r["ok"], false);
    run(&mut w, &IDLE, 2.0, 0.5);
    let r = act(
        &mut w,
        json!({"kind": "refine_collect", "actor_pos": term, "job": job}),
    );
    let water = r["item"].as_str().unwrap().to_string();
    // Sell the water: 0.1 credit per kilogram.
    let shop_place = place_with(&w, &["shop", "cargo"]);
    carry(&mut w, &water, &place, &shop_place);
    let shop = terminal(&w, &shop_place, "shop");
    act(
        &mut w,
        json!({"kind": "sell", "actor_pos": shop, "item": water}),
    );
    assert_eq!(wallet(&w), 200);
    // Ore: fast and careful; a third job waits for a machine.
    let (_, ore) = mine_and_unload(&mut w, "field_1");
    let it = w.econ.items.iter().find(|i| i.id == ore).unwrap().clone();
    assert_eq!(it.mass_g, 1_000_000);
    let money0 = wallet(&w);
    let r = act(
        &mut w,
        json!({"kind": "refine_start", "actor_pos": term, "batch": ore, "method": "fast"}),
    );
    assert_eq!(r["job"]["output_g"], 450_000);
    assert_eq!(wallet(&w), money0 - 120);
    let fast = r["job"]["id"].as_u64().unwrap();
    // Two more ore batches of 200 kg: one takes the second machine, one waits.
    let mut ids = Vec::new();
    for (k, method) in ["careful", "fast"].into_iter().enumerate() {
        let mut b = it.clone();
        b.id = format!("test_batch_{k}");
        b.mass_g = 200_000;
        if let Some(p) = &mut b.passport {
            p.raw_g = 200_000;
        }
        w.econ.items.push(b);
        let r = act(
            &mut w,
            json!({"kind": "refine_start", "actor_pos": term, "batch": format!("test_batch_{k}"), "method": method}),
        );
        ids.push(r["job"]["id"].as_u64().unwrap());
        if k == 0 {
            assert_eq!(r["job"]["output_g"], 114_000);
        }
    }
    let status = |w: &World, id: u64| {
        w.econ
            .jobs
            .iter()
            .find(|j| j.id == id)
            .unwrap()
            .status
            .clone()
    };
    assert_eq!(status(&w, fast), "running");
    assert_eq!(status(&w, ids[0]), "running");
    assert_eq!(status(&w, ids[1]), "queued");
    assert_eq!(wallet(&w), money0 - 120 - 36 - 24);
    run(&mut w, &IDLE, 60.5, 0.5);
    assert_eq!(status(&w, fast), "done");
    assert_eq!(status(&w, ids[1]), "running");
    assert_eq!(status(&w, ids[0]), "running");
    run(&mut w, &IDLE, 60.0, 0.5);
    assert_eq!(status(&w, ids[0]), "done");
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn the_freight_lift_moves_things_between_storage_and_platform() {
    let mut w = world();
    land_at(&mut w, "station");
    let shop = terminal(&w, "station", "shop");
    act(
        &mut w,
        json!({"kind": "buy", "actor_pos": shop, "product": "power_block"}),
    );
    let id = w.econ.items.last().unwrap().id.clone();
    assert_eq!(wallet(&w), 120);
    carry(&mut w, &id, "station", "city");
    let it = w.econ.items.iter().find(|i| i.id == id).unwrap();
    assert_eq!(
        it.loc,
        cascade_core::mvp::economy::Loc::Storage {
            place: "city".into()
        }
    );
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_late_contract_fails_and_pays_no_delivery() {
    let mut w = world();
    land_at(&mut w, "station");
    let board = terminal(&w, "station", "contracts");
    act(
        &mut w,
        json!({"kind": "contract_accept", "actor_pos": board, "contract": "c1"}),
    );
    run(&mut w, &IDLE, 45.0 * 60.0 + 1.0, 1.0);
    assert_eq!(w.econ.contracts[0].status, "failed");
    assert!((w.t - 2701.0).abs() < 1e-6);
}

#[test]
fn craft_a_drive_from_metal_and_sell_it() {
    let mut w = world();
    let (place, ore) = mine_and_unload(&mut w, "field_1");
    let term = terminal(&w, &place, "refinery");
    let r = act(
        &mut w,
        json!({"kind": "refine_start", "actor_pos": term, "batch": ore, "method": "fast"}),
    );
    assert_eq!(r["job"]["output_g"], 450_000);
    assert_eq!(r["job"]["duration_s"], 60.0);
    run(&mut w, &IDLE, 61.0, 0.5);
    let job = r["job"]["id"].as_u64().unwrap();
    act(
        &mut w,
        json!({"kind": "refine_collect", "actor_pos": term, "job": job}),
    );
    let bench_place = place_with(&w, &["bench", "cargo"]);
    let metal_id = w
        .econ
        .items
        .iter()
        .find(|i| i.kind == cascade_core::mvp::economy::ItemKind::Metal)
        .unwrap()
        .id
        .clone();
    carry(&mut w, &metal_id, &place, &bench_place);
    let place = bench_place;
    let bench = terminal(&w, &place, "bench");
    let r = act(
        &mut w,
        json!({"kind": "craft_start", "actor_pos": bench, "recipe": "drive_a"}),
    );
    let craft = r["craft"]["id"].as_u64().unwrap();
    let metal: i64 = w
        .econ
        .items
        .iter()
        .filter(|i| {
            i.kind == cascade_core::mvp::economy::ItemKind::Metal
                && matches!(i.loc, cascade_core::mvp::economy::Loc::Storage { .. })
        })
        .map(|i| i.mass_g)
        .sum();
    assert_eq!(metal, 410_000);
    let mut item = None;
    for step in 1..=4 {
        let r = act(
            &mut w,
            json!({"kind": "craft_step", "actor_pos": bench, "craft": craft}),
        );
        assert_eq!(r["step"], step);
        if step == 4 {
            item = r["item"].as_str().map(str::to_string);
        }
    }
    let item = item.expect("drive");
    let drive = w.econ.items.iter().find(|i| i.id == item).unwrap();
    assert_eq!(drive.mass_g, 36_000);
    let r = w.act(&json!({"kind": "craft_step", "actor_pos": bench, "craft": craft}));
    assert_eq!(r["ok"], false);
    let shop_place = place_with(&w, &["shop", "cargo"]);
    carry(&mut w, &item, &place, &shop_place);
    let shop = terminal(&w, &shop_place, "shop");
    let before = wallet(&w);
    act(
        &mut w,
        json!({"kind": "sell", "actor_pos": shop, "item": item}),
    );
    assert_eq!(wallet(&w), before + 120);
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn a_worn_power_block_weakens_the_ship_until_it_is_replaced() {
    let mut w = world();
    for k in 0..9 {
        let at = w.ship.pos;
        w.record_wear("power_block", 5, &format!("удар {k}"), at);
    }
    assert_eq!(w.ship.power_health(), 55);
    assert_eq!(w.ship.thrust_factor(), 0.75);
    w.put_in_space([0.0, 1.5e6, 0.0], [0.0, 1.0, 0.0], [1.0, 0.0, 0.0]);
    w.qt_select("moon_ny");
    assert_eq!(w.qt_engage()["spool_s"], 10.0);
    w.qt_cancel();
    // Repair where a repair terminal stands.
    let place = place_with(&w, &["repair"]);
    land_at(&mut w, &place);
    let term = terminal(&w, &place, "repair");
    let hatch = w.ship.to_system(cascade_core::mvp::economy::SERVICE_HATCH);
    let r = act(
        &mut w,
        json!({"kind": "repair_diagnose", "actor_pos": term}),
    );
    assert_eq!(r["advice"], "силовой блок изношен: заменить");
    assert_eq!(wallet(&w), 180);
    let r = w.act(&json!({"kind": "remove_power_block", "actor_pos": hatch}));
    assert_eq!(r["reason"], "сначала выключите питание");
    act(&mut w, json!({"kind": "power_off", "actor_pos": hatch}));
    let far = add(hatch, [0.0, 10.0, 0.0]);
    assert_eq!(
        w.act(&json!({"kind": "remove_power_block", "actor_pos": far}))["ok"],
        false
    );
    let r = act(
        &mut w,
        json!({"kind": "remove_power_block", "actor_pos": hatch}),
    );
    let old = r["item"].as_str().unwrap().to_string();
    assert_eq!(
        w.econ
            .items
            .iter()
            .find(|i| i.id == old)
            .unwrap()
            .history
            .len(),
        9
    );
    act(
        &mut w,
        json!({"kind": "install_power_block", "actor_pos": hatch, "buy": true}),
    );
    assert_eq!(wallet(&w), 110);
    let r = act(&mut w, json!({"kind": "repair_test", "actor_pos": hatch}));
    assert_eq!(r["passed"], true);
    assert_eq!(w.ship.power_health(), 100);
    assert_eq!(w.ship.thrust_factor(), 1.0);
    assert_eq!(w.econ.money_sum(), 0);
    // The ship flies again.
    run(
        &mut w,
        &[0.0, 0.6, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
        2.0,
        1.0 / 60.0,
    );
    assert_eq!(w.ship.mode, Mode::Flight);
}

#[test]
fn ship_array_has_its_documented_length() {
    let w = world();
    assert_eq!(w.ship_array().len(), cascade_core::mvp::SHIP_ARRAY_LEN);
    assert_eq!(w.ship_array()[13], 0.0);
}

// ---------- 8. Risk: the pirate on the short line (ТЗ 10) ----------

/// The ship at rest 3 km off the belt station's arrival, nose on the main
/// station, with the drive pointed and engaged; then run until the trip ends.
fn short_line_jump(w: &mut World) {
    let a = w
        .destinations
        .iter()
        .find(|d| d.id == "belt_station")
        .unwrap()
        .pos;
    let b = w
        .destinations
        .iter()
        .find(|d| d.id == "station")
        .unwrap()
        .pos;
    let fwd = norm(sub(b, a));
    w.put_in_space(add(a, [0.0, 0.0, 3_000.0]), fwd, [0.0, 0.0, 1.0]);
    let start = w.ship.pos;
    w.put_in_space(start, norm(sub(b, start)), [0.0, 0.0, 1.0]);
    assert_eq!(w.qt_select("station")["ok"], true);
    assert_eq!(w.qt_engage()["ok"], true);
    let trip = w.qt.trip;
    for _ in 0..(60 * 60) {
        w.step(&IDLE, 1.0 / 60.0);
        if w.qt.log.iter().any(|l| l.trip == trip && l.phase == "Г") {
            break;
        }
    }
}

#[test]
fn an_empty_ship_passes_the_ambush_and_a_loaded_one_is_caught() {
    use cascade_core::mvp::economy::{Item, ItemKind, Loc};
    use cascade_core::mvp::pirate::{GUN_RANGE, SPOOL_BLOCK};
    let mut w = world();
    assert_eq!(w.pirates.len(), 1);
    short_line_jump(&mut w);
    assert!(w.qt.interruptions.is_empty(), "an empty ship passes");
    assert_eq!(w.pirates[0].state, "idle");

    let mut w = world();
    w.econ.items.push(Item {
        id: "test_crate".into(),
        kind: ItemKind::Crate,
        name: "Ящик".into(),
        mass_g: 120_000,
        owner: "player".into(),
        loc: Loc::Cell { cell: 0 },
        contract: None,
        passport: None,
        history: Vec::new(),
        good: None,
    });
    run(&mut w, &IDLE, 0.1, 0.05);
    short_line_jump(&mut w);
    assert_eq!(w.qt.interruptions.len(), 1, "a loaded ship is caught");
    let home = w.pirates[0].home;
    let d = dist(home, w.ship.pos);
    assert!((3_000.0..7_000.0).contains(&d), "{d} m from the emitter");
    // The drive is blocked within 12 km of the emitter.
    let r = w.qt_select("station");
    assert_eq!(r["ok"], false, "{r}");
    assert!(r["reason"].as_str().unwrap().contains("излучател"));
    // It hails, then fires; a ship that holds still is hit, shield first.
    run(&mut w, &IDLE, 2.0, 1.0 / 60.0);
    assert_eq!(w.pirates[0].state, "hail");
    run(&mut w, &IDLE, 20.0, 1.0 / 60.0);
    assert_eq!(w.pirates[0].state, "attack");
    let p = &w.pirates[0];
    assert!(
        p.shots >= 6 && p.hits >= 5,
        "shots {} hits {}",
        p.shots,
        p.hits
    );
    let health = |w: &World, k: &str| w.ship.component(k).unwrap().health();
    assert_eq!(health(&w, "shield"), 55);
    assert!(
        health(&w, "power_block") < 60,
        "{}",
        health(&w, "power_block")
    );
    assert_eq!(w.ship.thrust_factor(), 0.75);
    assert!(
        w.ship
            .component("power_block")
            .unwrap()
            .history
            .iter()
            .all(|e| e.cause.contains("попадание"))
    );
    // Escape: fly away from the emitter; beyond 12 km the drive spools.
    let away = norm(sub(w.ship.pos, home));
    let local = w.ship.q.unrotate(away);
    let mut input = IDLE;
    input[0] = local[0];
    input[1] = local[1];
    input[2] = local[2];
    input[6] = 1.0;
    let mut t = 0.0;
    while dist(home, w.ship.pos) <= SPOOL_BLOCK + 100.0 && t < 200.0 {
        w.step(&input, 1.0 / 30.0);
        t += 1.0 / 30.0;
    }
    assert!(dist(home, w.ship.pos) > SPOOL_BLOCK);
    assert!(dist(w.pirates[0].pos, w.ship.pos) > GUN_RANGE);
    let r = w.qt_select("station");
    assert_eq!(r["ok"], true, "{r}");
    // Money is untouched by a fight.
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn the_lift_is_worked_from_its_post_and_a_scan_can_be_stopped() {
    use cascade_core::mvp::economy::LIFT_REACH;
    let mut w = world();
    land_at(&mut w, "belt_station");
    // A power block in the storage here goes up the lift from 5 m away.
    let term = terminal(&w, "belt_station", "shop");
    let r = act(
        &mut w,
        json!({"kind": "buy", "actor_pos": term, "product": "power_block"}),
    );
    let item = r["item"].as_str().unwrap().to_string();
    let lift = terminal(&w, "belt_station", "cargo");
    let fr = w.places.get("belt_station").unwrap().frame.clone();
    let post = add(
        lift,
        add(
            cascade_core::mvp::math::scale(fr.x, 3.6),
            cascade_core::mvp::math::scale(fr.y, 1.6),
        ),
    );
    assert!(dist(post, lift) < LIFT_REACH);
    act(
        &mut w,
        json!({"kind": "lift_up", "actor_pos": post, "item": item}),
    );
    let far = add(lift, cascade_core::mvp::math::scale(fr.x, 9.0));
    let r = w.act(&json!({"kind": "lift_down", "actor_pos": far, "item": item}));
    assert_eq!(r["ok"], false, "{r}");
    act(
        &mut w,
        json!({"kind": "lift_down", "actor_pos": post, "item": item}),
    );
    // A scan stopped before its 2 s leaves the rock unknown.
    park_near(&mut w, "field_0");
    let at = w.ship.pos;
    act(
        &mut w,
        json!({"kind": "mining_scan", "actor_pos": at, "rock": "field_0"}),
    );
    run(&mut w, &IDLE, 1.0, 1.0 / 30.0);
    act(&mut w, json!({"kind": "scan_stop", "actor_pos": at}));
    run(&mut w, &IDLE, 2.0, 1.0 / 30.0);
    assert!(!w.belt.get("field_0").unwrap().scanned);
    assert_eq!(w.econ.money_sum(), 0);
}

/// WORLD-2 near the ground: a take-off with the nose pitched up swings the
/// tail into the ground, and the contact must not push the ship further in
/// one frame than its speed allows (|Δpos| ≤ v·Δt, the page's check).
#[test]
fn a_nose_up_take_off_never_moves_faster_than_its_speed() {
    let mut contacts = 0;
    // (seconds straight up first, up thrust, pitch, forward, roll, frame time)
    let cases = [
        (0.4, 0.2, 1.0, 0.0, 0.0, 1.0 / 60.0),
        (0.6, 0.0, 1.0, 0.0, 0.0, 1.0 / 60.0),
        (0.8, 0.1, 1.0, -0.3, 0.0, 1.0 / 60.0),
        (0.5, 0.0, -1.0, 0.0, 0.0, 1.0 / 60.0),
        (0.6, 0.0, 1.0, 0.0, 1.0, 1.0 / 30.0),
        (0.5, 0.0, 0.7, 0.0, 0.0, 1.0 / 144.0),
        (1.0, -0.2, 1.0, 0.0, 0.0, 1.0 / 60.0),
        (0.6, -1.0, 1.0, 0.0, 0.0, 1.0 / 60.0),
        (0.9, -1.0, -0.6, 0.0, 0.5, 1.0 / 30.0),
    ];
    // Coupled, the ship keeps off the ground and the walls by itself (ADR
    // 0072); decoupled, it strikes them.
    for ((lift, up, pitch, fwd, roll, dt), coupled) in
        (cases.iter().map(|c| (*c, 1.0))).chain(cases.iter().map(|c| (*c, 0.0)))
    {
        let mut w = world();
        let mut prev_pos = w.ship.pos;
        let mut prev_v = len(w.ship.vel);
        let mut worst: f64 = 0.0;
        let n = (6.0 / dt) as usize;
        for i in 0..n {
            let t = i as f64 * dt;
            let input = if t < lift {
                [0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, coupled, 0.0]
            } else {
                [0.0, up, fwd, pitch, 0.0, roll, 0.0, coupled, 0.0]
            };
            let wear = w.ship.component("hull").unwrap().history.len();
            w.step(&input, dt);
            if w.ship.component("hull").unwrap().history.len() > wear {
                contacts += 1;
            }
            let v = len(w.ship.vel);
            let d = dist(w.ship.pos, prev_pos);
            let bound = prev_v.max(v) * 1.02 * dt + 0.06;
            worst = worst.max(d / bound);
            assert!(
                d <= bound,
                "lift {lift} pitch {pitch} roll {roll} dt {dt} coupled {coupled}: frame {i} moved {d:.3} m, bound {bound:.3} m (speed {prev_v:.2} → {v:.2}), mode {:?}",
                w.ship.mode
            );
            prev_pos = w.ship.pos;
            prev_v = v;
        }
        assert!(worst < 1.0);
    }
    // The cases do hit the ground (the old position push broke the first).
    assert!(contacts > 0, "no contact");
}

/// As Star Citizen's drive, the jump ends facing the destination: the ship
/// turns smoothly over the end of the braking (no jump of the pose), and an
/// interdicted jump keeps the travel direction.
#[test]
fn a_quantum_exit_faces_the_destination_after_a_smooth_turn() {
    // From above the city to the main station, and from below the moon to
    // the belt station (the travel direction points away from both).
    for (dest, from, dt) in [
        ("station", [0.0, 1.1e6, 0.0], 1.0 / 60.0),
        ("belt_station", [0.0, 59.0e6, 0.0], 1.0 / 30.0),
    ] {
        let mut w = world();
        let sel = w
            .destinations
            .iter()
            .find(|d| d.id == dest)
            .unwrap()
            .clone();
        let face = w.places.get(dest).unwrap().frame.origin;
        let dir = norm(sub(sel.pos, from));
        let side = if dir[0].abs() < 0.9 {
            [1.0, 0.0, 0.0]
        } else {
            [0.0, 0.0, 1.0]
        };
        w.put_in_space(from, dir, side);
        let start_dot = dot(dir, norm(sub(face, sel.pos)));
        assert!(start_dot < 0.5, "{dest}: already facing it ({start_dot})");
        assert_eq!(w.qt_select(dest)["ok"], true);
        assert_eq!(w.qt_engage()["ok"], true);
        let mut prev = w.ship.forward();
        let mut worst: f64 = 0.0;
        let mut travelling = false;
        for _ in 0..((60.0 / dt) as usize) {
            w.step(&IDLE, dt);
            let f = w.ship.forward();
            if w.ship.mode == Mode::QtTravel || travelling {
                worst = worst.max(dot(f, prev).clamp(-1.0, 1.0).acos());
            }
            travelling = w.ship.mode == Mode::QtTravel;
            prev = f;
            if w.qt.log.iter().any(|l| l.phase == "Г") {
                break;
            }
        }
        assert_eq!(w.ship.mode, Mode::Flight, "{dest}");
        assert!(dist(w.ship.pos, sel.pos) < 1e-3);
        let to_face = norm(sub(face, w.ship.pos));
        let c = dot(w.ship.forward(), to_face);
        assert!(c > 0.9999, "{dest}: faces {c}");
        // The turn is smooth: no frame turns the nose more than ~9°.
        assert!(worst < 0.16, "{dest}: a frame turned {worst} rad");
    }
    // Caught by a field: the nose stays on the travel line.
    let w = to_moon(1.0 / 60.0, Some([0.0, 30.0e6, 15_000.0]));
    assert_eq!(w.qt.interruptions.len(), 1);
    assert!(dot(w.ship.forward(), [0.0, 1.0, 0.0]) > 0.9999);
}

// ---------- Debugger (ADR 0038): named, counted acts ----------

fn debug_setup(w: &mut World, scenario: &str) -> Value {
    let before = w.warps;
    let r = act(w, json!({"kind": "debug_setup", "scenario": scenario}));
    assert_eq!(w.warps, before + 1, "{scenario}: the warp counter grows");
    assert_eq!(r["warps"], w.warps);
    assert!(
        w.facts
            .iter()
            .any(|f| f.kind == "debug_setup" && f.data["scenario"] == scenario),
        "{scenario}: a fact"
    );
    assert_eq!(w.econ.money_sum(), 0, "{scenario}: money is conserved");
    r
}

fn ids(v: &Value) -> Vec<String> {
    v.as_array()
        .unwrap()
        .iter()
        .map(|x| x.as_str().unwrap().to_string())
        .collect()
}

fn landed_at(w: &World) -> Option<String> {
    match (&w.ship.mode, &w.ship.landed) {
        (Mode::Landed, cascade_core::mvp::flight::LandedOn::Pad { place, .. }) => {
            Some(place.clone())
        }
        _ => None,
    }
}

#[test]
fn a_debug_warp_is_a_named_act_and_the_world_counts_it() {
    let mut w = world();
    assert_eq!(w.warps, 0);
    assert_eq!(w.state_json()["warps"], 0);
    let r = act(
        &mut w,
        json!({"kind": "debug_warp", "place": "belt_station", "pad": "belt_pad_2", "name": "belt-pad-2"}),
    );
    assert_eq!(r["warps"], 1);
    assert_eq!(landed_at(&w).as_deref(), Some("belt_station"));
    let pad = w.places.get("belt_station").unwrap().pads[1].center;
    let want = w.places.get("belt_station").unwrap().frame.to_system(pad);
    assert!(dist(w.ship.pos, want) < 6.0, "the ship stands on the pad");
    // In space: at rest at the point.
    let p = [0.0, 1_300_000.0, 0.0];
    act(
        &mut w,
        json!({"kind": "debug_warp", "pos": p, "forward": [0.0, 0.0, -1.0], "up": [0.0, 1.0, 0.0]}),
    );
    assert_eq!(w.ship.mode, Mode::Flight);
    assert!(dist(w.ship.pos, p) < 1e-6);
    // The body alone: the ship stays, the counter still grows.
    act(&mut w, json!({"kind": "debug_warp"}));
    assert!(dist(w.ship.pos, p) < 1e-6);
    assert_eq!(w.warps, 3);
    // A pad that is not there is refused and changes nothing.
    let r = w.act(&json!({"kind": "debug_warp", "place": "city", "pad": "nope"}));
    assert_eq!(r["ok"], false);
    assert_eq!(w.warps, 3);
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "nope"}));
    assert_eq!(r["ok"], false);
    assert_eq!(w.warps, 3);
    assert_eq!(w.facts.iter().filter(|f| f.kind == "debug_warp").count(), 3);
    // A warp in the middle of a jump drops the jump.
    w.qt_select("station");
    assert_eq!(w.qt_engage()["ok"], true);
    run(&mut w, &IDLE, 0.5, 0.1);
    act(
        &mut w,
        json!({"kind": "debug_warp", "place": "city", "pad": "city_pad_1"}),
    );
    assert_eq!(w.ship.mode, Mode::Landed);
    assert_eq!(w.qt.spool_t, 0.0);
    run(&mut w, &IDLE, 1.0, 0.1);
    assert_eq!(w.ship.mode, Mode::Landed);
    assert_eq!(w.warps, 4);
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn each_debug_stage_leaves_the_world_ready_to_play() {
    use cascade_core::mvp::economy::{CELLS, Loc, SERVICE_HATCH};
    let mut w = world();
    let up_of = |w: &World, p: &str| w.places.get(p).unwrap().frame.y;

    // (a) freight: a contract station → city accepted, its crates on the lift.
    let r = debug_setup(&mut w, "freight");
    assert_eq!(landed_at(&w).as_deref(), Some("station"));
    let cid = r["contract"].as_str().unwrap().to_string();
    let c = w.econ.contracts.iter().find(|c| c.id == cid).unwrap();
    assert_eq!(
        (c.status.as_str(), c.from.as_str(), c.to.as_str()),
        ("accepted", "station", "city")
    );
    let lift = terminal(&w, "station", "cargo");
    for id in ids(&r["crates"]) {
        let it = w.econ.items.iter().find(|i| i.id == id).unwrap().clone();
        assert!(matches!(it.loc, Loc::Place { .. }));
        assert!(dist(w.item_pos(&it).unwrap(), lift) < 2.5, "on the lift");
    }
    // They load as in play.
    for (i, id) in ids(&r["crates"]).iter().enumerate() {
        let cell = w.ship.to_system(CELLS[i]);
        assert_eq!(beam(&mut w, id, cell)["cell"], i);
    }

    // (b) loaded: the crates in the cassette, the hold not yet accepted;
    // the earlier debug contract ends as failed, its crates gone.
    let r = debug_setup(&mut w, "freight_loaded");
    let old = w.econ.contracts.iter().find(|c| c.id == cid).unwrap();
    assert_eq!(old.status, "failed");
    let crates = ids(&r["crates"]);
    assert_eq!(w.cells()[0].as_deref(), Some(crates[0].as_str()));
    assert_eq!(w.cells()[1].as_deref(), Some(crates[1].as_str()));
    let wallet0 = wallet(&w);
    let inside = w.ship.to_system([0.0, 0.0, 0.0]);
    let r2 = act(&mut w, json!({"kind": "hold_accept", "actor_pos": inside}));
    assert_eq!(r2["paid_for"].as_array().unwrap().len(), 2);
    assert_eq!(wallet(&w), wallet0 + 40);

    // (c) delivery: landed in the city with the crates, the hold accepted;
    // onto the city's lift: paid.
    let r = debug_setup(&mut w, "freight_deliver");
    assert_eq!(landed_at(&w).as_deref(), Some("city"));
    let cid = r["contract"].as_str().unwrap().to_string();
    let c = w
        .econ
        .contracts
        .iter()
        .find(|c| c.id == cid)
        .unwrap()
        .clone();
    assert_eq!(c.loaded.len(), 2);
    let crates = ids(&r["crates"]);
    assert!(w.cells()[0].is_some() && w.cells()[1].is_some());
    let lift = terminal(&w, "city", "cargo");
    for (i, id) in crates.iter().enumerate() {
        let to = add(
            add(lift, cascade_core::mvp::math::scale(up_of(&w, "city"), 0.7)),
            [(i as f64 - 0.5) * 1.2, 0.0, 0.0],
        );
        assert_eq!(beam(&mut w, id, to)["receipt"]["paid"], c.deliver_pay);
    }
    assert_eq!(
        w.econ
            .contracts
            .iter()
            .find(|c| c.id == cid)
            .unwrap()
            .status,
        "done"
    );

    // (d) mining: in flight at the field, a fresh ore rock within the
    // laser's reach in front, a fresh ice rock near, the storage empty.
    let r = debug_setup(&mut w, "mining");
    assert_eq!(w.ship.mode, Mode::Flight);
    assert_eq!(w.storage_used(), 0);
    let ore = w.belt.get(r["ore"].as_str().unwrap()).unwrap();
    let ice = w.belt.get(r["ice"].as_str().unwrap()).unwrap();
    assert_eq!(ore.state, "intact");
    assert!(!ore.scanned && !ice.scanned);
    let d_ore = dist(w.ship.pos, ore.center) - ore.radius;
    assert!(d_ore < 120.0, "{d_ore}");
    assert!(dist(w.ship.pos, ice.center) - ice.radius < 1_200.0);
    assert!(dot(norm(sub(ore.center, w.ship.pos)), w.ship.forward()) > 0.999);
    let pos = w.ship.pos;
    act(
        &mut w,
        json!({"kind": "mining_scan", "actor_pos": pos, "rock": ore.id}),
    );

    // (e) refining: in the belt station's hangar, ore and ice in its storage.
    let r = debug_setup(&mut w, "refining");
    assert_eq!(landed_at(&w).as_deref(), Some("belt_station"));
    let refinery = terminal(&w, "belt_station", "refinery");
    for (k, kg) in [("ore", 800), ("ice", 600)] {
        let id = r[k].as_str().unwrap();
        let it = w.econ.items.iter().find(|i| i.id == id).unwrap();
        assert_eq!(it.mass_g, kg * 1000);
        assert_eq!(
            it.loc,
            Loc::Storage {
                place: "belt_station".into()
            }
        );
        act(
            &mut w,
            json!({"kind": "refine_start", "actor_pos": refinery, "batch": id, "method": "fast"}),
        );
    }

    // (f) refining done: a finished job; collecting gives metal.
    let r = debug_setup(&mut w, "refining_done");
    let job = r["job"].as_u64().unwrap();
    assert_eq!(
        w.econ.jobs.iter().find(|j| j.id == job).unwrap().status,
        "done"
    );
    let got = act(
        &mut w,
        json!({"kind": "refine_collect", "actor_pos": refinery, "job": job}),
    );
    assert_eq!(got["grams"], 360_000);

    // (g) craft: metal for a power block and a drive Б.
    debug_setup(&mut w, "craft");
    let bench = terminal(&w, "belt_station", "bench");
    act(
        &mut w,
        json!({"kind": "craft_start", "actor_pos": bench, "recipe": "power_block"}),
    );
    act(
        &mut w,
        json!({"kind": "craft_start", "actor_pos": bench, "recipe": "drive_b"}),
    );

    // (h) repair: on Д1, the block worn to 55 with its symptom, a spare in
    // the station's storage; the repair plays through.
    let r = debug_setup(&mut w, "repair");
    assert_eq!(landed_at(&w).as_deref(), Some("station"));
    assert_eq!(w.ship.power_health(), 55);
    assert_eq!(w.ship.thrust_factor(), 0.75);
    let spare = r["spare"].as_str().unwrap().to_string();
    let rt = terminal(&w, "station", "repair");
    act(&mut w, json!({"kind": "repair_diagnose", "actor_pos": rt}));
    let hatch = w.ship.to_system(SERVICE_HATCH);
    act(&mut w, json!({"kind": "power_off", "actor_pos": hatch}));
    act(
        &mut w,
        json!({"kind": "remove_power_block", "actor_pos": hatch}),
    );
    act(
        &mut w,
        json!({"kind": "install_power_block", "actor_pos": hatch, "item": spare}),
    );
    act(&mut w, json!({"kind": "repair_test", "actor_pos": hatch}));
    assert_eq!(w.ship.power_health(), 100);
    // Again from a block that is already worn below 55: still 55.
    for _ in 0..3 {
        let at = w.ship.pos;
        w.record_wear("power_block", 20, "удар", at);
    }
    debug_setup(&mut w, "repair");
    assert_eq!(w.ship.power_health(), 55);
    assert!(w.ship.power_on);

    // (i) risk: loaded, calibrating on the short line; the field stops the
    // jump within seconds and the pirate hails.
    let r = debug_setup(&mut w, "risk");
    assert_eq!(w.ship.mode, Mode::QtCalibrate, "{r}");
    assert!(w.cells()[0].is_some() && w.cells()[1].is_some());
    assert!(w.qt_aligned());
    let caught = w.qt.interruptions.len();
    let mut t = 0.0;
    while w.qt.interruptions.len() == caught && t < 6.0 {
        w.step(&IDLE, 1.0 / 60.0);
        t += 1.0 / 60.0;
    }
    assert_eq!(
        w.qt.interruptions.len(),
        caught + 1,
        "caught after {t:.1} s"
    );
    assert!(t < 4.0, "{t}");
    run(&mut w, &IDLE, 1.0, 1.0 / 60.0);
    assert_eq!(w.pirates[0].state, "hail");
    assert_eq!(w.warps, 10);
    assert_eq!(w.econ.money_sum(), 0);
    // The setups are facts with the source named.
    assert!(
        w.facts
            .iter()
            .any(|f| f.kind == "item" && f.data["source"] == "debug")
    );
    assert!(w.econ.accounts["debug"] < 0);
}

// ---------- Showcase stage 5: the outpost on foot and the space fight ----------

/// The outpost's place-local point in the system frame.
fn outpost_pt(w: &World, p: V3) -> V3 {
    w.places
        .get("outpost")
        .expect("the outpost")
        .frame
        .to_system(p)
}

/// The chest of a gunman (place-local → system), and whether he stands.
fn npc_chest(w: &World, k: usize) -> (V3, bool, String) {
    let n = &w.fight.outposts[0].npcs[k];
    let h = if n.standing() { 1.3 } else { 0.75 };
    (
        outpost_pt(w, add(n.post, [0.0, h, 0.0])),
        n.standing(),
        n.state.clone(),
    )
}

#[test]
fn the_outpost_contract_pays_once_when_every_gunman_is_down() {
    let mut w = world();
    let start = wallet(&w);
    // The contract at the settlement's board.
    let board = terminal(&w, "settlement", "contracts");
    let m = w.fight.missions[0].id.clone();
    assert_eq!(w.fight.missions[0].target, "outpost");
    let r = w.act(
        &json!({"kind": "mission_accept", "mission": m, "actor_pos": add(board, [30.0, 0.0, 0.0])}),
    );
    assert_eq!(r["ok"], false, "accepted out of reach");
    act(
        &mut w,
        json!({"kind": "mission_accept", "mission": m, "actor_pos": board}),
    );
    assert_eq!(w.fight.fighter.battery, 36);
    // Stand by each gunman in turn (2.5 m to his side, clear of his cover) and shoot him.
    land_at(&mut w, "outpost");
    let mut shots = 0;
    for k in 0..w.fight.outposts[0].npcs.len() {
        let post = w.fight.outposts[0].npcs[k].post;
        let eyes = outpost_pt(&w, add(post, [2.5, 1.6, -0.2]));
        w.set_body(Some(eyes));
        draw(&mut w, "carbine", eyes);
        for _ in 0..4000 {
            w.set_body(Some(eyes));
            w.step(&IDLE, 1.0 / 30.0);
            let (chest, _, state) = npc_chest(&w, k);
            if state == "down" {
                break;
            }
            if w.fight.fighter.battery < 3 && w.fight.fighter.reload_until.is_none() {
                act(&mut w, json!({"kind": "carbine_reload", "actor_pos": eyes}));
            }
            let r = w.act(
                &json!({"kind": "carbine_fire", "actor_pos": eyes, "dir": norm(sub(chest, eyes))}),
            );
            if r["ok"] == true {
                shots += 1;
            }
        }
        assert_eq!(
            w.fight.outposts[0].npcs[k].state, "down",
            "gunman {k} still up"
        );
        assert_eq!(w.econ.money_sum(), 0);
    }
    assert!(w.fight.outposts[0].cleared);
    assert!(shots >= 8, "{shots} shots");
    assert_eq!(wallet(&w), start + 180);
    assert_eq!(w.fight.missions[0].status, "done");
    assert!(w.facts.iter().any(|f| f.kind == "npc_hit"));
    assert!(w.facts.iter().any(|f| f.kind == "outpost_cleared"));
    // Once: no second payment for the same result.
    let r = w.act(&json!({"kind": "mission_accept", "mission": m, "actor_pos": board}));
    assert_eq!(r["ok"], false);
    run(&mut w, &IDLE, 5.0, 0.1);
    assert_eq!(wallet(&w), start + 180);
    assert_eq!(w.econ.money_sum(), 0);
    // A shot from somewhere the body is not is refused (BODY-2).
    w.set_body(Some(outpost_pt(&w, [0.0, 1.6, 30.0])));
    let r = w.act(&json!({"kind": "carbine_fire", "actor_pos": outpost_pt(&w, [0.0, 1.6, 0.0]), "dir": [0.0, 1.0, 0.0]}));
    assert_eq!(r["ok"], false);
}

#[test]
fn a_gunman_sees_within_35_m_fires_telegraphed_bolts_and_cover_stops_them() {
    let mut w = world();
    land_at(&mut w, "outpost");
    // 50 m south of the first gunman, in the open: not seen.
    let far = outpost_pt(&w, [-1.0, 1.6, 62.0]);
    for _ in 0..90 {
        w.set_body(Some(far));
        w.step(&IDLE, 1.0 / 30.0);
    }
    assert_eq!(w.fight.outposts[0].npcs[0].state, "idle");
    // 25 m away in the open: seen, and shot at; armour goes first.
    let near = outpost_pt(&w, [-1.0, 1.6, 37.0]);
    let mut aimed = false;
    for _ in 0..(12 * 30) {
        w.set_body(Some(near));
        w.step(&IDLE, 1.0 / 30.0);
        aimed |= w.fight.outposts[0].npcs[0].phase == "aim";
    }
    assert_eq!(w.fight.outposts[0].npcs[0].state, "alert");
    assert!(aimed, "no aim phase (the telegraph)");
    let hits: Vec<_> = w.facts.iter().filter(|f| f.kind == "player_hit").collect();
    assert!(!hits.is_empty(), "never hit standing in the open");
    assert_eq!(hits[0].data["armour"], 5, "the armour takes the first hit");
    assert_eq!(hits[0].data["health"], 100);
    // Behind the first concrete screen (2 m tall) the bolts stop on it.
    let before = w.facts.iter().filter(|f| f.kind == "player_hit").count();
    let behind = outpost_pt(&w, [-6.5, 1.4, 40.2]);
    for _ in 0..(10 * 30) {
        w.set_body(Some(behind));
        w.step(&IDLE, 1.0 / 30.0);
    }
    let after = w.facts.iter().filter(|f| f.kind == "player_hit").count();
    assert!(
        after - before <= 1,
        "hit {} times behind cover",
        after - before
    );
}

#[test]
fn death_wakes_the_body_in_the_settlement_and_claims_the_ship_counted() {
    let mut w = world();
    land_at(&mut w, "outpost");
    let start = wallet(&w);
    let open = outpost_pt(&w, [3.0, 1.6, 24.0]);
    let mut died = false;
    for _ in 0..(120 * 30) {
        w.set_body(Some(open));
        w.step(&IDLE, 1.0 / 30.0);
        if w.fight.fighter.deaths > 0 {
            died = true;
            break;
        }
    }
    assert!(died, "never died standing in the open for 2 minutes");
    assert_eq!(w.fight.fighter.health, 100);
    assert_eq!(w.fight.fighter.armour, 20);
    assert!(w.fight.body.is_none());
    assert!(
        matches!(&w.ship.landed, cascade_core::mvp::flight::LandedOn::Pad { place, .. } if place == "settlement"),
        "the ship was not claimed to the settlement"
    );
    let d = w
        .facts
        .iter()
        .rev()
        .find(|f| f.kind == "death")
        .expect("a death fact");
    assert_eq!(d.data["wake"], "settlement");
    assert_eq!(d.data["ship_claimed"], true);
    assert!(w.fight.outposts[0].npcs.iter().all(|n| n.state == "idle"));
    assert_eq!(wallet(&w), start);
    assert_eq!(w.econ.money_sum(), 0);
}

#[test]
fn the_ship_guns_destroy_the_pirate_and_the_bounty_is_paid() {
    let mut w = world();
    let start = wallet(&w);
    debug_setup(&mut w, "pirate_fight");
    assert_eq!(w.pirates[0].state, "attack");
    let mut destroyed = false;
    let mut dogfight = false;
    for _ in 0..(90 * 60) {
        // The pilot keeps the nose on the lead point (the gimbal does the rest).
        let p = w.pirates[0].clone();
        if p.state == "destroyed" {
            destroyed = true;
            break;
        }
        dogfight |= p.state == "dogfight";
        let lead = cascade_core::mvp::pirate::lead_point(w.ship.pos, w.ship.vel, p.pos, p.vel);
        let f = norm(sub(lead, w.ship.pos));
        let up = w.ship.up();
        w.ship.q = cascade_core::mvp::math::Quat::look(f, up);
        w.ship.w = [0.0; 3];
        let _ = w.act(&json!({"kind": "guns_fire", "actor": "ship", "actor_pos": w.ship.pos}));
        w.step(&IDLE, 1.0 / 60.0);
    }
    assert!(dogfight, "the pirate never turned to a dogfight");
    assert!(
        destroyed,
        "not destroyed in 90 s: shield {} hull {}",
        w.pirates[0].shield, w.pirates[0].hull
    );
    assert_eq!(wallet(&w), start + 250);
    assert_eq!(w.econ.money_sum(), 0);
    assert!(w.facts.iter().any(|f| f.kind == "pirate_destroyed"));
    assert!(w.guns.hits >= 25);
    // Its field is off; guns refuse when landed.
    assert!(
        !w.qt
            .fields
            .iter()
            .any(|f| f.id == w.pirates[0].field && f.active)
    );
    land_at(&mut w, "city");
    assert_eq!(
        w.act(&json!({"kind": "guns_fire", "actor_pos": w.ship.pos}))["ok"],
        false
    );
}
