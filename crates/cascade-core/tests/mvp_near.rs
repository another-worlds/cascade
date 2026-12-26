//! Near walls and ceilings (ADR 0080; Alex, 2026-12-23: «полностью переделай
//! … корабль»; the morning report: full thrust up in the low hangar of the
//! belt works drove the ship into the ceiling, and a ship between a floor and
//! a ceiling wore down to nothing). In coupled flight the ship brakes itself
//! before any solid; at rest it never wears; it always has a way out.
use cascade_core::mvp::World;
use cascade_core::mvp::economy::{Item, ItemKind, Loc};
use cascade_core::mvp::flight::Mode;
use cascade_core::mvp::math::{V3, add, dist, dot, len, norm, scale, sub};
use cascade_core::mvp::near::SIDES;
use cascade_core::mvp::places::Solid;

/// A frame; the flight inside goes by its own step of 1/120 s.
const DT: f64 = 1.0 / 30.0;
const NAMES: [&str; 6] = ["right", "left", "up", "down", "back", "ahead"];

fn stick(t: V3, rot: V3, boost: bool, coupled: bool, landing: bool) -> [f64; 12] {
    let b = |x: bool| f64::from(u8::from(x));
    [
        t[0],
        t[1],
        t[2],
        rot[0],
        rot[1],
        rot[2],
        b(boost),
        b(coupled),
        0.0,
        0.0,
        0.0,
        b(landing),
    ]
}
fn hull(w: &World) -> i64 {
    w.ship.component("hull").unwrap().health()
}
fn unworn(w: &World) -> bool {
    ["hull", "gear", "power_block", "shield"]
        .iter()
        .all(|p| w.ship.component(p).unwrap().health() == 100)
}
fn pads(w: &World) -> Vec<(String, String)> {
    (w.places.list.iter())
        .flat_map(|(id, p)| p.pads.iter().map(|q| (id.clone(), q.id.clone())))
        .collect()
}
/// One pad of each kind: the other hangars of a place have the same walls
/// (all of them, with every load, are flown by tools/route-near.mjs).
fn kinds(w: &World) -> Vec<(String, String)> {
    let twin = |p: &str| {
        [
            "hangar_2",
            "hangar_3",
            "hangar_4",
            "belt_pad_2",
            "belt_pad_3",
        ]
        .iter()
        .any(|x| p.contains(x))
    };
    pads(w).into_iter().filter(|p| !twin(&p.1)).collect()
}
/// Six crates of a tonne in the hold.
fn load(w: &mut World) {
    for i in 0..6 {
        w.econ.items.push(Item {
            id: format!("load{i}"),
            kind: ItemKind::Crate,
            name: "Груз".into(),
            mass_g: 1_000_000,
            owner: "player".into(),
            loc: Loc::Cell { cell: i },
            contract: None,
            passport: None,
            history: Vec::new(),
            good: None,
        });
    }
}
fn hold(w: &mut World, i: &[f64; 12], s: f64) {
    for _ in 0..(s / DT).round() as usize {
        w.step(i, DT);
    }
}
const HANDS_OFF: [f64; 12] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];

/// From every pad of the world, full thrust to each side for five seconds,
/// with the boost and without it, empty and with six crates: nothing is
/// struck, the ship stands before whatever is there, and it comes home.
fn full_thrust(place_like: &str, boost: bool, loaded: bool) {
    let mut w = World::new(1);
    if loaded {
        load(&mut w);
    }
    let mut met = 0;
    for (place, pad) in kinds(&w).into_iter().filter(|p| p.0.contains(place_like)) {
        for (i, side) in SIDES.into_iter().enumerate() {
            let at = format!("{place}/{pad} {} boost {boost} loaded {loaded}", NAMES[i]);
            assert!(w.put_on_pad(&place, &pad));
            // A little up first: on the pad only «up» moves the ship.
            hold(
                &mut w,
                &stick([0.0, 1.0, 0.0], [0.0; 3], false, true, true),
                0.6,
            );
            hold(&mut w, &stick(side, [0.0; 3], boost, true, true), 5.0);
            assert!(unworn(&w), "{at}: hull {}", hull(&w));
            if w.near.free[i] < 6.0 {
                // It is still coming to the wall.
                hold(&mut w, &stick(side, [0.0; 3], boost, true, true), 3.0);
                assert!(unworn(&w), "{at}: hull {}", hull(&w));
            }
            let free = w.near.free[i];
            if free > 2.0 || w.ship.mode != Mode::Flight {
                continue;
            }
            met += 1;
            assert!(len(w.ship.vel) < 0.3, "{at}: {:.2} m/s", len(w.ship.vel));
            assert!(free > 0.25, "{at}: {free:.2} m left");
            // And back from there with the opposite key.
            let p0 = w.ship.pos;
            hold(
                &mut w,
                &stick(scale(side, -1.0), [0.0; 3], false, true, true),
                1.5,
            );
            let went = dist(w.ship.pos, p0);
            assert!(
                went > 1.5 || w.ship.mode == Mode::Landed,
                "{at}: held, only {went:.2} m back"
            );
            assert!(unworn(&w), "{at}, back: hull {}", hull(&w));
        }
    }
    println!("{place_like} boost {boost} loaded {loaded}: stood before a solid {met} times");
}
#[test]
fn full_thrust_from_the_pads_of_the_city_strikes_nothing() {
    full_thrust("city", true, true);
}
#[test]
fn full_thrust_from_the_pads_of_the_station_strikes_nothing() {
    full_thrust("station", false, true);
}
#[test]
fn full_boost_from_the_pads_of_the_station_strikes_nothing() {
    full_thrust("station", true, false);
}
#[test]
fn full_thrust_from_the_pads_of_the_moon_strikes_nothing() {
    full_thrust("settlement", true, false);
    full_thrust("outpost", true, true);
}

/// Two slabs in the free space before a hangar, and the ship between them.
fn between(gap: f64) -> World {
    let mut w = World::new(1);
    let i = w.places.index("belt_station").unwrap();
    let c = w.places.list[i]
        .1
        .pads
        .iter()
        .find(|p| p.id == "belt_pad_1")
        .unwrap()
        .center;
    let mid = add(c, [0.0, 30.0, 200.0]);
    for up in [-1.0, 1.0] {
        let y = mid[1] + up * (gap * 0.5 + 1.0);
        w.places.list[i].1.solids.push(Solid {
            id: "test_slab".into(),
            kind: "test".into(),
            min: [mid[0] - 12.0, y - 1.0, mid[2] - 14.0],
            max: [mid[0] + 12.0, y + 1.0, mid[2] + 14.0],
        });
    }
    let f = w.places.list[i].1.frame.clone();
    w.put_in_space(
        f.to_system(add(mid, [0.0, -0.15, 0.0])),
        scale(f.z, -1.0),
        f.y,
    );
    w
}

/// Wedged for a minute, with the keys pressed at random: not a scratch; and
/// out of there with one key.
#[test]
fn a_wedged_ship_keeps_its_hull_and_gets_out() {
    for gap in [6.3, 6.6, 6.9] {
        for coupled in [true, false] {
            let mut w = between(gap);
            for k in 0..30 {
                let side = SIDES[2 + k % 2];
                hold(
                    &mut w,
                    &stick(side, [0.0; 3], k % 3 == 0, coupled, false),
                    1.0,
                );
                hold(
                    &mut w,
                    &stick([0.0; 3], [0.0; 3], false, coupled, false),
                    1.0,
                );
                assert!(
                    unworn(&w),
                    "gap {gap}, coupled {coupled}, {k} s: hull {}",
                    hull(&w)
                );
            }
            assert_eq!(w.near.wedged(), gap < 6.7, "gap {gap}: {:?}", w.near.touch);
            // Out: back, to the open side.
            let p0 = w.ship.pos;
            println!(
                "gap {gap}, coupled {coupled}: touch {}, free {:?}",
                w.near.touch, w.near.free
            );
            hold(&mut w, &stick(SIDES[4], [0.0; 3], false, true, false), 6.0);
            let out = dist(w.ship.pos, p0);
            assert!(out > 20.0, "gap {gap}, coupled {coupled}: {out:.1} m out");
            assert!(unworn(&w), "out: hull {}", hull(&w));
            assert!(!w.near.wedged());
        }
    }
}

/// Decoupled nothing is held: the first blow costs hull by its speed, and to
/// press on against the wall costs nothing more.
#[test]
fn decoupled_the_blow_wears_once() {
    let mut w = World::new(1);
    assert!(w.put_on_pad("belt_station", "belt_pad_1"));
    hold(
        &mut w,
        &stick([0.0, 1.0, 0.0], [0.0; 3], false, true, true),
        0.6,
    );
    hold(&mut w, &HANDS_OFF, 1.0);
    let up = stick([0.0, 1.0, 0.0], [0.0; 3], false, false, false);
    let mut warned = 0.0_f64;
    let mut t = 0.0;
    while unworn(&w) && t < 5.0 {
        w.step(&up, DT);
        t += DT;
        if let Some(s) = w.near.strike {
            warned = warned.max(s.t);
        }
    }
    assert!(t < 5.0, "it never struck the ceiling");
    assert!(warned > 0.3, "warned {warned:.2} s before the blow");
    let after = hull(&w);
    assert!((60..100).contains(&after), "{after}");
    hold(&mut w, &up, 8.0);
    assert_eq!(hull(&w), after, "pressing on wears");
}

/// Past the station and along its wall the ship flies as fast as in the void.
#[test]
fn what_the_line_passes_by_does_not_slow_the_ship() {
    // The box of the station's solids, and a line past its far side.
    let w0 = World::new(1);
    let i = w0.places.index("station").unwrap();
    let p = &w0.places.list[i].1;
    let (mut lo, mut hi) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
    for s in &p.solids {
        for k in 0..3 {
            lo[k] = lo[k].min(s.min[k]);
            hi[k] = hi[k].max(s.max[k]);
        }
    }
    let f = p.frame.clone();
    let go = f.dir_to_system([0.0, 0.0, -1.0]);
    let fly = |x: f64, v0: f64, t: V3| {
        let mut w = World::new(1);
        let at = f.to_system([x, (lo[1] + hi[1]) * 0.5, hi[2] + 400.0]);
        w.put_in_space(at, go, f.y);
        w.ship.vel = scale(go, v0);
        let mut most = 0.0_f64;
        for _ in 0..(6.0 / DT) as usize {
            w.step(&stick(t, [0.0; 3], false, true, false), DT);
            most = most.max(w.near.brake);
        }
        assert!(unworn(&w), "x {x}: hull {}", hull(&w));
        (dot(sub(w.ship.pos, at), go), len(w.ship.vel), most)
    };
    for (v0, t) in [(0.0, SIDES[5]), (200.0, SIDES[5]), (60.0, [0.0, 0.0, -0.3])] {
        let far = fly(hi[0] + 3_000.0, v0, t);
        for off in [6.0, 12.0, 40.0] {
            let by = fly(hi[0] + 5.0 + off, v0, t);
            assert!(
                (by.0 - far.0).abs() < 0.02 * far.0 + 0.5 && (by.1 - far.1).abs() < 1.0,
                "{off} m off the station at {v0} m/s: {by:?}, in the void {far:?}"
            );
        }
    }
}

/// From far off with the boost held at the station's wall: it stops before
/// it, and came fast.
#[test]
fn full_boost_at_a_wall_stops_before_it() {
    let w0 = World::new(1);
    let i = w0.places.index("station").unwrap();
    let p = &w0.places.list[i].1;
    // The largest box of the station: at its middle, from below.
    let size = |s: &Solid| (s.max[0] - s.min[0]) * (s.max[2] - s.min[2]);
    let big = (p.solids.iter())
        .max_by(|a, b| size(a).total_cmp(&size(b)))
        .unwrap();
    let f = p.frame.clone();
    let mid = scale(add(big.min, big.max), 0.5);
    for (from, up) in [
        ([0.0, -1.0, 0.0], [0.0, 0.0, 1.0]),
        ([0.05, -1.0, 0.04], [0.0, 0.0, 1.0]),
    ] {
        let mut w = World::new(1);
        let u = norm(from);
        let at = f.to_system(add([mid[0], big.min[1], mid[2]], scale(u, 2_500.0)));
        let go = f.dir_to_system(scale(u, -1.0));
        w.put_in_space(at, go, f.dir_to_system(up));
        let (mut top, mut worst) = (0.0_f64, f64::INFINITY);
        for _ in 0..(40.0 / DT) as usize {
            w.step(&stick(SIDES[5], [0.0; 3], true, true, false), DT);
            top = top.max(len(w.ship.vel));
            worst = worst.min(w.near.gap);
        }
        println!(
            "top {top:.0} m/s, nearest {worst:.2} m, rest {:.3} m/s",
            len(w.ship.vel)
        );
        assert!(top > 180.0, "only {top:.0} m/s");
        assert!(unworn(&w), "hull {}", hull(&w));
        assert!(worst > 0.2, "{worst:.2} m");
        // At a slant it slides on along the wall, slowly.
        let most = if from[0] == 0.0 { 0.05 } else { 3.0 };
        assert!(len(w.ship.vel) < most, "{:.2} m/s", len(w.ship.vel));
        assert!(w.near.gap < 1.2, "stands {:.2} m off", w.near.gap);
    }
}

/// The hull of the station's ring is a stair of boxes: beside each one the
/// next stands in the way. With the boost held at it from every side, not
/// square on, the ship comes to it with a whole hull, and then it stands there
/// or has glanced off and flies free.
#[test]
fn full_boost_at_the_ring_from_any_side_strikes_nothing() {
    let w0 = World::new(1);
    let f = w0.places.get("station").unwrap().frame.clone();
    // Its axis lies along x.
    let (mid, round) = ([0.0, 0.0, -1570.0], 466.0);
    for deg in [60.0_f64, 120.0, 200.0, 270.0] {
        let (sin, cos) = deg.to_radians().sin_cos();
        let (out, along) = ([0.0, cos, sin], [0.0, -sin, cos]);
        for (dx, turn, off) in [(0.02, -0.08, 60.0), (-0.12, 0.1, -40.0)] {
            let mut w = World::new(1);
            let aim = add(mid, add(scale(out, round), [off, 0.0, 0.0]));
            let from = norm(add(out, add(scale(along, turn), [dx, 0.0, 0.0])));
            let at = f.to_system(add(aim, scale(from, 2_500.0)));
            let go = f.dir_to_system(scale(from, -1.0));
            w.put_in_space(at, go, f.dir_to_system([1.0, 0.0, 0.0]));
            let (mut top, mut told, mut near) = (0.0_f64, 0.0_f64, f64::INFINITY);
            for _ in 0..(25.0 / DT) as usize {
                w.step(&stick(SIDES[5], [0.0; 3], true, true, false), DT);
                top = top.max(len(w.ship.vel));
                told = told.max(w.near.brake);
                near = near.min(w.near.gap);
            }
            let (l, v) = (f.to_local(w.ship.pos), len(w.ship.vel));
            println!("{deg}: top {top:.0} m/s, nearest {near:.1} m, now {v:.1} at {l:.0?}");
            assert!(top > 180.0, "only {top:.0} m/s");
            assert!(unworn(&w), "{deg} {dx} {turn} {off}: hull {}", hull(&w));
            assert!(near < 40.0, "{deg}: never nearer than {near:.0} m");
            let away = len(sub(l, mid)) - round;
            assert!(v < 30.0 || away > 500.0, "{deg}: {v:.0} m/s, {away:.0} m");
            assert!(told > 20.0, "{deg}: the devices say only {told:.1} m/s²");
        }
    }
}

/// Turned about in a hangar with full stick, and thrown past a wall with a
/// late turn: no corner strikes.
#[test]
fn a_turn_in_a_hangar_strikes_nothing() {
    for (place, pad) in [
        ("belt_station", "belt_pad_2"),
        ("city", "city_hangar_1_pad"),
    ] {
        let mut w = World::new(1);
        assert!(w.put_on_pad(place, pad));
        hold(
            &mut w,
            &stick([0.0, 1.0, 0.0], [0.0; 3], false, true, true),
            0.8,
        );
        // To the wall first, then all the turns there are.
        for (k, rot) in [
            [0.0, 1.0, 0.0],
            [0.0, -1.0, 0.0],
            [1.0, 0.0, 0.0],
            [0.0, 0.0, 1.0],
            [-1.0, 1.0, 1.0],
            [1.0, -1.0, 0.0],
        ]
        .into_iter()
        .enumerate()
        {
            for t in [SIDES[k % 2], SIDES[2], [0.0; 3]] {
                hold(&mut w, &stick(t, rot, false, true, false), 2.0);
                assert!(
                    unworn(&w),
                    "{place}, turn {k}, thrust {t:?}: hull {}",
                    hull(&w)
                );
            }
        }
        println!("{place}: turned, gap {:.2} m", w.near.gap);
    }
}

/// A take-off in the landing mode: no hop off the pad, soft for the first
/// metres, and with the boost at once.
#[test]
fn a_take_off_is_soft() {
    let up = |boost: bool| {
        let mut w = World::new(1);
        assert!(w.put_on_pad("station", "station_hangar_1_pad"));
        let (p0, u) = (w.ship.pos, w.ship.up());
        let (mut way, mut most, mut v0) = (Vec::new(), 0.0_f64, 0.0);
        for _ in 0..90 {
            w.step(
                &stick([0.0, 1.0, 0.0], [0.0; 3], boost, true, true),
                1.0 / 60.0,
            );
            let v = dot(w.ship.vel, u);
            most = most.max((v - v0) * 60.0);
            v0 = v;
            way.push(dot(sub(w.ship.pos, p0), u));
        }
        (way, most)
    };
    let (way, most) = up(false);
    assert!(way[0] < 0.002, "a hop of {:.3} m", way[0]);
    assert!(
        (0.5..1.4).contains(&way[59]),
        "{:.2} m in the first second",
        way[59]
    );
    assert!(most < 7.0, "{most:.1} m/s²");
    let (fast, _) = up(true);
    assert!(fast[59] > way[59] * 1.8, "the boost: {:.2} m", fast[59]);
}

/// Up and down again on every pad: it lands as before.
#[test]
fn every_pad_takes_the_ship_back() {
    let mut w = World::new(1);
    for (place, pad) in pads(&w) {
        assert!(w.put_on_pad(&place, &pad));
        hold(
            &mut w,
            &stick([0.0, 1.0, 0.0], [0.0; 3], false, true, true),
            2.0,
        );
        hold(&mut w, &HANDS_OFF, 1.5);
        assert_eq!(w.ship.mode, Mode::Flight, "{place}/{pad}");
        let h = w.ship.clear;
        let down = stick([0.0, -1.0, 0.0], [0.0; 3], false, true, true);
        let mut t = 0.0;
        while w.ship.mode != Mode::Landed && t < 40.0 {
            w.step(&down, DT);
            t += DT;
        }
        assert!(
            t < 40.0,
            "{place}/{pad}: never down, {:.2} m up",
            w.ship.clear
        );
        assert!(unworn(&w), "{place}/{pad}");
        assert!(t < 3.0 + h, "{place}/{pad}: {t:.1} s from {h:.1} m");
    }
}

/// The landing help brings the ship onto every pad without a scratch: from
/// over it, from behind it and from before it, into the hangars too.
fn help_lands(place_like: &str) {
    let mut w = World::new(1);
    for (place, pad) in kinds(&w).into_iter().filter(|p| p.0.contains(place_like)) {
        // The dispatcher's berth has its own test (mvp_systems.rs).
        if pad == "station_pad_1" {
            continue;
        }
        let i = w.places.index(&place).unwrap();
        let p = w.places.list[i].1.clone();
        let c = p.pads.iter().find(|q| q.id == pad).unwrap().center;
        let top = (p.solids.iter())
            .filter(|s| s.min[0] < c[0] + 90.0 && s.max[0] > c[0] - 90.0)
            .filter(|s| s.min[2] < c[2] + 140.0 && s.max[2] > c[2] - 140.0)
            .fold(c[1], |m, s| m.max(s.max[1]));
        for (k, off) in [[0.0, 0.0, 70.0], [40.0, 0.0, -60.0]]
            .into_iter()
            .enumerate()
        {
            let at = add([c[0], top + 25.0, c[2]], off);
            w.put_in_space(
                p.frame.to_system(at),
                p.frame.dir_to_system([0.6, 0.0, -0.8]),
                p.frame.y,
            );
            w.systems.boost = 100.0;
            let r = w
                .act(&serde_json::json!({"kind": "autoland", "actor_pos": w.ship.pos, "on": true}));
            assert_eq!(r["ok"], true, "{place}/{pad}: {r}");
            let mine = r["pad"] == pad.as_str();
            let mut t = 0.0;
            while w.ship.mode != Mode::Landed && t < 90.0 {
                w.step(&HANDS_OFF, DT);
                t += DT;
                let why = (w.facts.iter().rev())
                    .find(|f| f.kind == "autoland")
                    .map(|f| f.data.to_string());
                let l = sub(p.frame.to_local(w.ship.pos), c);
                if !unworn(&w) {
                    let f = w
                        .facts
                        .iter()
                        .rev()
                        .take(6)
                        .map(|f| format!("{} {}", f.kind, f.data));
                    let near = (w.atc.lane.points.iter())
                        .map(|q| dist(*q, add(l, c)) as i64)
                        .min();
                    panic!(
                        "{place}/{pad} from {k}: struck at {t:.1} s, {l:?}, lane {near:?} m, {:?} {:#?}",
                        w.assist,
                        f.collect::<Vec<_>>()
                    );
                }
                assert!(
                    w.assist.is_some() || w.ship.mode == Mode::Landed,
                    "{place}/{pad} from {k}: given back at {t:.1} s, {l:?}: {why:?}"
                );
            }
            let l = sub(p.frame.to_local(w.ship.pos), c);
            assert!(
                t < 90.0,
                "{place}/{pad} from {k}: not down, {l:?}, {:?}",
                w.assist
            );
            assert!(unworn(&w), "{place}/{pad} from {k}: hull {}", hull(&w));
            println!(
                "{place}/{pad} from {k}: {t:.1} s, {:.2} m off, the asked pad: {mine}",
                l[0].hypot(l[2])
            );
            w.assist = None;
        }
    }
}
#[test]
fn the_help_lands_in_every_hangar_of_the_planet_and_the_moon() {
    help_lands("city");
    help_lands("settlement");
    help_lands("outpost");
}
#[test]
fn the_help_lands_in_every_hangar_of_the_stations() {
    help_lands("station");
}

/// Beside the pads of a station «down» in the landing mode is the station's
/// own down, as over them (the planet's is 58° aside there).
#[test]
fn down_beside_a_station_is_the_stations_own() {
    let mut w = World::new(1);
    for place in ["station", "belt_station", "city"] {
        let f = w.places.get(place).unwrap().frame.clone();
        w.put_in_space(f.to_system([60.0, 900.0, 260.0]), scale(f.z, -1.0), f.y);
        let p0 = w.ship.pos;
        hold(
            &mut w,
            &stick([0.0, -1.0, 0.0], [0.0; 3], false, true, true),
            3.0,
        );
        let went = f.dir_to_local(sub(w.ship.pos, p0));
        let aside = went[0].hypot(went[2]);
        assert!(went[1] < -20.0 && aside < 0.2, "{place}: {went:?}");
    }
}
