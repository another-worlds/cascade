//! The ship's response (Alex, 2026-12-23: «странная тяга корабля у станции»).
//! The ship does nothing its pilot did not ask for: beside a station it stays
//! where it is left, a released stick stops it on its line, and the thrust is
//! the same in every direction and attitude.
use cascade_core::mvp::World;
use cascade_core::mvp::flight::{A_MAIN, A_SIDE, Mode, gravity};
use cascade_core::mvp::math::{V3, cross, dist, dot, len, mad, norm, scale, sub};

const DT: f64 = 1.0 / 60.0;

/// The flight input: thrust, boost, coupled, space brake.
fn stick(t: V3, boost: bool, coupled: bool, brake: bool) -> [f64; 11] {
    let b = |x: bool| f64::from(u8::from(x));
    [
        t[0],
        t[1],
        t[2],
        0.0,
        0.0,
        0.0,
        b(boost),
        b(coupled),
        0.0,
        0.0,
        b(brake),
    ]
}

/// Attitudes in a place's frame: nose, up.
const ATTITUDES: [(V3, V3); 4] = [
    ([0.0, 0.0, -1.0], [0.0, 1.0, 0.0]),
    ([1.0, 0.0, 0.0], [0.0, 0.0, 1.0]),
    ([0.0, -1.0, 0.0], [0.0, 0.0, 1.0]),
    ([0.5, 0.4, -0.7], [0.3, 0.8, 0.6]),
];

/// The ship at rest `d` metres off a place's origin, on its open side.
fn put_beside(w: &mut World, place: &str, d: f64, att: (V3, V3)) {
    let f = w.places.get(place).unwrap().frame.clone();
    w.put_in_space(
        f.to_system(scale(norm([0.2, 0.55, 0.8]), d)),
        f.dir_to_system(norm(att.0)),
        f.dir_to_system(norm(att.1)),
    );
}
fn beside(place: &str, d: f64, att: (V3, V3)) -> World {
    let mut w = World::new(1);
    put_beside(&mut w, place, d, att);
    w
}

/// At rest with no input the ship stays at rest beside a station, coupled or
/// not, near or far, however it is turned, with a worn power block too.
/// Before the fix a decoupled ship slid 249 m in 10 s at the main station
/// (4.2 m/s² of it sideways over the deck) and 19 m at the belt station.
#[test]
fn a_ship_left_at_rest_by_a_station_stays_at_rest() {
    // Every distance, every attitude, both modes at both stations.
    let mut w = World::new(1);
    let mut i = 0;
    for place in ["station", "belt_station"] {
        for d in [600.0, 9_500.0, 30_000.0] {
            for coupled in [true, false] {
                let k = (i + i / 4) % ATTITUDES.len();
                put_beside(&mut w, place, d, ATTITUDES[k]);
                // The last ones with a worn power block.
                if i == 9 {
                    let at = w.ship.pos;
                    w.record_wear("power_block", 45, "test", at);
                }
                let p0 = w.ship.pos;
                for _ in 0..300 {
                    w.step(&stick([0.0; 3], false, coupled, false), DT);
                }
                let (drift, v) = (dist(w.ship.pos, p0), len(w.ship.vel));
                assert!(
                    drift < 0.01 && v < 0.001,
                    "{place} {d} m, attitude {k}, coupled {coupled}: {drift:.2} m, {v:.3} m/s"
                );
                i += 1;
            }
        }
    }
}

/// Every thruster but the main engine answers alike, whatever the attitude
/// and the pull: at a station, over the city (1 g) and over the moon. Before
/// the fix: 18.9 m/s² to the right and 10.5 to the left at the station.
#[test]
fn the_thrust_is_the_same_in_every_direction_and_attitude() {
    let dirs: [(V3, f64); 6] = [
        ([1.0, 0.0, 0.0], A_SIDE),
        ([-1.0, 0.0, 0.0], A_SIDE),
        ([0.0, 1.0, 0.0], A_SIDE),
        ([0.0, -1.0, 0.0], A_SIDE),
        ([0.0, 0.0, 1.0], A_SIDE),
        ([0.0, 0.0, -1.0], A_MAIN),
    ];
    let mut w = World::new(1);
    for (place, d) in [
        ("station", 900.0),
        ("city", 3_000.0),
        ("settlement", 3_000.0),
    ] {
        for (i, att) in ATTITUDES.into_iter().enumerate() {
            for (dir, a) in dirs {
                for coupled in [true, false] {
                    put_beside(&mut w, place, d, att);
                    // The thrust builds up first; then its steady answer.
                    for _ in 0..30 {
                        w.step(&stick(dir, false, coupled, false), DT);
                    }
                    let v0 = w.ship.vel;
                    for _ in 0..30 {
                        w.step(&stick(dir, false, coupled, false), DT);
                    }
                    let got = w.ship.q.unrotate(scale(sub(w.ship.vel, v0), 2.0));
                    let along = dot(got, dir);
                    let across = len(sub(got, scale(dir, along)));
                    assert!(
                        (along - a).abs() < 0.02 * a && across < 0.05,
                        "{place}, attitude {i}, {dir:?}, coupled {coupled}: {along:.2} along (asked {a:.2}), {across:.2} across"
                    );
                }
            }
        }
    }
    // The pull itself: none beside the stations, whole at the ground.
    let at = |p: &str| len(gravity(w.places.get(p).unwrap().frame.origin));
    assert_eq!(at("station"), 0.0);
    assert_eq!(at("belt_station"), 0.0);
    assert!((at("city") - 9.81).abs() < 0.01);
    assert!((at("settlement") - 1.62).abs() < 0.05);
}

/// Hands off, the ship stops on the line it flies, in the time its speed over
/// its thrust takes, from any mix of directions; so does the space brake, at
/// twice the thrust. Before the fix the path bent by 14 to 217 m.
#[test]
fn letting_go_stops_the_ship_on_its_line() {
    let dirs = [
        [1.0, 0.0, -1.0],
        [1.0, 1.0, 0.0],
        [-1.0, -0.4, 0.0],
        [0.0, 1.0, 1.0],
    ];
    let mut w = World::new(1);
    for (n, place) in ["station", "city"].into_iter().enumerate() {
        for (j, dir) in dirs.into_iter().enumerate() {
            let i = (j + n) % ATTITUDES.len();
            {
                for brake in [false, true] {
                    put_beside(&mut w, place, 4_000.0, ATTITUDES[i]);
                    for _ in 0..150 {
                        w.step(&stick(dir, false, true, false), DT);
                    }
                    let (p0, v0) = (w.ship.pos, w.ship.vel);
                    let u = norm(v0);
                    // The slowest axis at its limit, along the whole line.
                    let l = w.ship.q.unrotate(v0);
                    let a = if brake { A_MAIN } else { A_SIDE };
                    let top = l.iter().map(|x| x.abs()).fold(0.0, f64::max);
                    let mut t = 0.0;
                    let mut bend: f64 = 0.0;
                    let mut last = len(v0) + 5.0;
                    while len(w.ship.vel) > 0.2 && t < 40.0 {
                        w.step(&stick([0.0; 3], false, true, brake), DT);
                        t += DT;
                        let r = sub(w.ship.pos, p0);
                        bend = bend.max(len(sub(r, scale(u, dot(r, u)))));
                        // The thrust still building down adds a little at first.
                        assert!(t < 0.5 || len(w.ship.vel) <= last + 1e-6, "speeds up again");
                        last = len(w.ship.vel);
                    }
                    let path = dist(w.ship.pos, p0);
                    let ctx = format!("{place}, attitude {i}, {dir:?}, brake {brake}");
                    assert!(
                        bend < 0.01 * path + 0.5,
                        "{ctx}: bent {bend:.1} m on {path:.0} m"
                    );
                    let ideal = top / a;
                    assert!(
                        t > ideal * 0.95 && t < ideal + 2.6,
                        "{ctx}: stopped in {t:.1} s, {ideal:.1} s of thrust"
                    );
                    // And it is at rest, not going back.
                    let p1 = w.ship.pos;
                    for _ in 0..120 {
                        w.step(&stick([0.0; 3], false, true, brake), DT);
                    }
                    assert!(dist(w.ship.pos, p1) < 0.3, "{ctx}: moved on");
                }
            }
        }
    }
}

/// Full boost at a station: the NAV limit falls on the way, so the ship comes
/// to the 10 km line at the SCM speed and nothing brakes it at once there.
/// Before the fix it crossed the line at 1 200 m/s, lost the speed by itself
/// for a minute and passed the station by 16 m still at 280 m/s.
#[test]
fn full_boost_slows_down_in_time_before_a_station() {
    let dir = norm([0.2, 0.55, 0.8]);
    let mut w = beside("station", 160_000.0, (scale(dir, -1.0), [0.0, 1.0, 0.0]));
    let solid = |w: &World| cascade_core::mvp::beacons::nearest_solid(&w.places, w.ship.pos);
    let (mut top, mut hardest): (f64, f64) = (0.0, 0.0);
    let mut t = 0.0;
    while solid(&w) > 10_000.0 {
        let v0 = len(w.ship.vel);
        w.step(&stick([0.0, 0.0, -1.0], true, true, false), 1.0 / 20.0);
        t += 1.0 / 20.0;
        let v = len(w.ship.vel);
        top = top.max(v);
        hardest = hardest.max((v0 - v) * 20.0);
        assert!(t < 400.0, "never got there: {:.0} m, {v:.0} m/s", solid(&w));
    }
    let v = len(w.ship.vel);
    assert!(top > 1_190.0, "NAV speed {top:.0}");
    assert!(v < 330.0, "crossed the 10 km line at {v:.0} m/s");
    assert!(hardest < 11.0, "braked by {hardest:.1} m/s² unasked");
    assert_eq!(w.ship.mode, Mode::Flight);
    // Letting go here stops the ship well before the station.
    for _ in 0..60 * 30 {
        w.step(&stick([0.0; 3], false, true, false), DT);
    }
    assert!(len(w.ship.vel) < 0.01 && solid(&w) > 5_000.0);
}

/// A dead ship (the power off) falls over the ground and only drifts beside
/// a station: there is nothing to fall to.
#[test]
fn a_dead_ship_falls_over_the_ground_and_drifts_by_a_station() {
    let att = ATTITUDES[0];
    let mut w = beside("city", 2_000.0, att);
    w.ship.power_on = false;
    for _ in 0..120 {
        w.step(&stick([0.0, 1.0, 0.0], false, true, false), DT);
    }
    assert!((len(w.ship.vel) - 19.6).abs() < 0.5, "{}", len(w.ship.vel));
    let mut w = beside("station", 900.0, att);
    w.ship.power_on = false;
    w.ship.vel = [3.0, 0.0, 0.0];
    for _ in 0..120 {
        w.step(&stick([0.0, 1.0, 0.0], false, true, false), DT);
    }
    assert_eq!(w.ship.vel, [3.0, 0.0, 0.0]);
}

/// The landing mode (the gear out): over Д1 the ship levels itself, and
/// holding «down» from 120 m sets it on the pad with no wear; the same from a
/// tilt. Over the pad a sideways key is slow enough to aim.
#[test]
fn the_landing_mode_levels_the_ship_and_sets_it_down_softly() {
    for (place, tilt) in [("station", 0.0), ("station", 0.3), ("city", 0.25)] {
        let mut w = World::new(1);
        let p = w.places.get(place).unwrap().clone();
        let pad = p.pads[0].clone();
        let c = pad.center;
        let up = norm([tilt, 1.0, 0.4 * tilt]);
        w.put_in_space(
            p.frame.to_system([c[0] + 2.0, c[1] + 120.0, c[2] - 1.0]),
            p.frame.dir_to_system([0.0, 0.0, -1.0]),
            p.frame.dir_to_system(up),
        );
        let mut down = stick([0.0, -1.0, 0.0], false, true, false).to_vec();
        down.push(1.0);
        let mut t = 0.0;
        let mut worst: f64 = 0.0;
        while w.ship.mode != Mode::Landed && t < 60.0 {
            w.step(&down, DT);
            t += DT;
            if w.ship.mode == Mode::Flight && w.ship.clear < 3.0 {
                worst = worst.max(-dot(w.ship.vel, p.frame.y));
                let tilt = dot(w.ship.up(), p.frame.y)
                    .clamp(-1.0, 1.0)
                    .acos()
                    .to_degrees();
                assert!(tilt < 3.0, "{place}: {tilt:.1}° at the deck");
            }
        }
        assert_eq!(
            w.ship.mode,
            Mode::Landed,
            "{place}, tilt {tilt}: {t:.0} s, {:.1} m",
            w.ship.clear
        );
        assert!(worst < 3.6, "{place}: touched at {worst:.1} m/s");
        assert!(t < 45.0, "{place}: {t:.0} s to come down 120 m");
        assert!(w.ship.components.iter().all(|c| c.history.is_empty()));
    }
}

/// How the ship came down with «down» held: seconds, the speed of the touch,
/// the fastest sink in the last 3 m, the fastest sink of all.
struct Descent {
    t: f64,
    touch: f64,
    last: f64,
    top: f64,
}
/// Hold «down» until the ship stands or `until` says stop. The gear follows
/// the page's rule (out under 40 m, in over 60 m) or stays as it is told.
fn hold_down(
    w: &mut World,
    gear: Option<bool>,
    boost: bool,
    until: impl Fn(&World) -> bool,
) -> Descent {
    let mut d = Descent {
        t: 0.0,
        touch: 0.0,
        last: 0.0,
        top: 0.0,
    };
    let mut out = gear.unwrap_or(false);
    while w.ship.mode != Mode::Landed && d.t < 90.0 && !until(w) {
        if gear.is_none() {
            out = if w.ship.clear > 60.0 {
                false
            } else {
                out || (w.ship.clear < 40.0 && len(w.ship.vel) < 40.0)
            };
        }
        let mut down = stick([0.0, -1.0, 0.0], boost, true, false).to_vec();
        down.push(f64::from(u8::from(out)));
        let sink = -dot(w.ship.vel, w.up_here());
        d.touch = sink;
        d.top = d.top.max(sink);
        if w.ship.clear < 3.0 {
            d.last = d.last.max(sink);
        }
        w.step(&down, DT);
        d.t += DT;
    }
    d
}
fn unworn(w: &World) -> bool {
    w.ship.components.iter().all(|c| c.history.is_empty())
}
/// `h` metres over a point of a place, level with it.
fn over(w: &mut World, place: &str, at: V3, h: f64) {
    let f = w.places.get(place).unwrap().frame.clone();
    w.put_in_space(
        f.to_system([at[0], at[1] + h, at[2]]),
        f.dir_to_system([0.0, 0.0, -1.0]),
        f.y,
    );
    w.step(&stick([0.0; 3], false, true, false), DT); // it senses the ground
}
/// Level bare ground of the outpost's crater, 34 m from the nearest wall.
const BARE: V3 = [-100.0, 0.0, -28.0];

/// «Down» held from 300 m ends in a soft touch: the sink follows the way the
/// ship needs to stop. On the moon's bare ground, on the pads of the city, the
/// moon town and Д1; with the gear out from the start, by the page's rule and
/// never; with the boost held; with worn thrusters. Before the fix it struck
/// the moon at 12 to 20 m/s and wore the power block.
#[test]
fn down_held_from_high_up_touches_softly() {
    let mut w = World::new(1);
    let pad = |w: &World, place: &str| w.places.get(place).unwrap().pads[0].center;
    let (city, town, st) = (pad(&w, "city"), pad(&w, "settlement"), pad(&w, "station"));
    let mut bad = vec![];
    for (place, at, gear, boost, worn) in [
        ("outpost", BARE, None, false, 0),
        ("outpost", BARE, Some(false), false, 0),
        ("outpost", BARE, Some(true), false, 0),
        ("outpost", BARE, None, true, 0),
        ("city", city, None, false, 0),
        ("settlement", town, None, false, 0),
        ("station", st, None, false, 0),
        ("outpost", BARE, None, false, 70),
    ] {
        over(&mut w, place, at, 300.0);
        if worn > 0 {
            let p = w.ship.pos;
            w.record_wear("thrusters", worn, "test", p);
        }
        let marks: Vec<usize> = w.ship.components.iter().map(|c| c.history.len()).collect();
        let d = hold_down(&mut w, gear, boost, |_| false);
        let ctx = format!(
            "{place}, gear {gear:?}, boost {boost}, worn {worn}: {:.1} s, touch {:.2}, last {:.2}, top {:.1} m/s",
            d.t, d.touch, d.last, d.top
        );
        println!("{ctx}");
        let after: Vec<usize> = w.ship.components.iter().map(|c| c.history.len()).collect();
        let soft = d.touch < 2.5 && d.last < 3.2 && marks == after;
        let quick = d.top > 20.0 && d.t < 40.0;
        if w.ship.mode != Mode::Landed || !soft || !quick {
            bad.push(ctx);
        }
    }
    assert!(bad.is_empty(), "{bad:#?}");
}

/// On uneven ground the ship stands on its feet: a bump under a corner of the
/// hull does not hold it up. Before the fix it hung over it for ever.
#[test]
fn down_over_uneven_ground_sets_the_ship_on_its_feet() {
    const MOON: V3 = [0.0, 60_000_000.0, 0.0];
    let mut w = World::new(1);
    over(&mut w, "outpost", BARE, 300.0);
    let body = w.ship.body;
    let f = w.places.get("outpost").unwrap().frame.clone();
    let mut tried = 0;
    for i in 0..4000 {
        let (a, r) = (f64::from(i) * 2.4, 300.0 + 2.0 * f64::from(i));
        let p = f.to_system([r * a.cos(), 0.0, r * a.sin()]);
        let up = norm(sub(p, MOON));
        let side = norm(cross(up, f.z));
        let fwd = cross(up, side);
        let at = |x: f64, z: f64| {
            let q = mad(mad(p, side, x), fwd, z);
            w.terrain.solid_height(body, norm(sub(q, MOON)))
        };
        let four = |x: f64, z: f64| [at(x, z), at(-x, z), at(x, -z), at(-x, -z)];
        let (feet, hull) = (four(3.5, 5.5), four(5.0, 9.0));
        let top = |h: &[f64; 4]| h.iter().copied().fold(f64::MIN, f64::max);
        let low = feet.iter().copied().fold(f64::MAX, f64::min);
        let bump = top(&hull) - top(&feet);
        if !(0.1..0.8).contains(&bump) || top(&feet) - low > 1.5 {
            continue;
        }
        w.put_in_space(mad(MOON, up, 300_000.0 + low + 250.0), fwd, up);
        w.step(&stick([0.0; 3], false, true, false), DT);
        let d = hold_down(&mut w, None, false, |_| false);
        let ctx = format!(
            "bump {bump:.2} m: {:?} after {:.1} s, touch {:.2} m/s",
            w.ship.mode, d.t, d.touch
        );
        println!("{ctx}");
        assert_eq!(w.ship.mode, Mode::Landed, "{ctx}");
        assert!(d.touch < 2.5 && unworn(&w), "{ctx}");
        tried += 1;
        if tried == 6 {
            return;
        }
    }
    panic!("no uneven ground found, {tried}");
}

/// A ship that turns while it lifts off leaves its pad at once and is not
/// worn: it tilts only as far as it has risen, and a rising ship does not
/// land. Before the fix every foot under the deck was a landing, and the ship
/// stayed on its pad for as long as the pilot turned.
#[test]
fn a_ship_that_turns_while_it_lifts_off_leaves_its_pad() {
    let on = [
        ("belt_station", "belt_pad_1"),
        ("station", "station_pad_1"),
        ("city", "city_pad_1"),
        ("outpost", "outpost_pad_1"),
        ("outpost", ""),
    ];
    let turns = [[1.0, 1.0, 0.0], [-1.0, 0.3, 1.0], [0.0, 1.0, 0.0]];
    let mut w = World::new(1);
    for (place, pad) in on {
        for rot in turns {
            for (up, landing) in [(0.12, 1.0), (1.0, 1.0), (1.0, 0.0)] {
                if pad.is_empty() {
                    over(&mut w, place, BARE, 12.0);
                    hold_down(&mut w, Some(true), false, |_| false);
                } else {
                    assert!(w.put_on_pad(place, pad));
                }
                assert_eq!(w.ship.mode, Mode::Landed);
                let (up0, from) = (w.ship.up(), w.ship.pos);
                let (mut again, mut rose, mut slowest) = (0, 0.0, 0.0_f64);
                for i in 0..120 {
                    // «Up» until the ship is 1.5 m over the pad, the turn all the time.
                    let t = if rose < 1.5 { up } else { 0.0 };
                    let mut f = stick([0.0, t, 0.0], false, true, false).to_vec();
                    f[3..6].copy_from_slice(&rot);
                    f.push(landing);
                    let (pos, v, was) = (w.ship.pos, len(w.ship.vel), w.ship.mode);
                    w.step(&f, DT);
                    again += u32::from(was == Mode::Flight && w.ship.mode == Mode::Landed);
                    rose = dot(sub(w.ship.pos, from), up0);
                    if rose < 1.0 {
                        slowest = f64::from(i) * DT;
                    }
                    let (d, most) = (dist(w.ship.pos, pos), v.max(len(w.ship.vel)));
                    assert!(d < most * 1.02 * DT + 0.06, "{place}: a jump of {d:.3} m");
                }
                let ctx = format!(
                    "{place} {pad}, up {up}, turn {rot:?}, landing {landing}: rose {rose:.2} m, 1 m in {slowest:.2} s, landed again {again}, unworn {}",
                    unworn(&w)
                );
                println!("{ctx}");
                assert_eq!(w.ship.mode, Mode::Flight, "{ctx}");
                assert!(again == 0 && rose > 1.0 && unworn(&w), "{ctx}");
            }
        }
    }
}

/// Let go of «down» at any height and the descent stops before the ground.
#[test]
fn letting_go_of_down_stops_the_descent() {
    let mut w = World::new(1);
    let mut bad = vec![];
    for h in [220.0, 120.0, 60.0, 34.0, 15.0, 6.0] {
        for gear in [None, Some(false)] {
            over(&mut w, "outpost", BARE, 300.0);
            hold_down(&mut w, gear, false, |w| w.ship.clear < h);
            let (from, v) = (w.ship.clear, len(w.ship.vel));
            let mut least = from;
            for _ in 0..60 * 8 {
                let mut off = stick([0.0; 3], false, true, false).to_vec();
                off.push(f64::from(u8::from(gear.is_none() && w.ship.clear < 40.0)));
                w.step(&off, DT);
                least = least.min(w.ship.clear);
            }
            let ctx = format!(
                "let go at {from:.1} m and {v:.1} m/s, gear {gear:?}: down to {least:.1} m"
            );
            println!("{ctx}");
            let still = w.ship.mode == Mode::Flight && len(w.ship.vel) < 0.02;
            if !still || least < 0.4 || !unworn(&w) {
                bad.push(ctx);
            }
        }
    }
    assert!(bad.is_empty(), "{bad:#?}");
}

/// A roof counts as ground: coming down on the hub's hall wears nothing.
#[test]
fn down_over_a_roof_does_not_strike_it() {
    let mut w = World::new(1);
    let roof = w
        .places
        .get("hub")
        .unwrap()
        .solids
        .iter()
        .find(|s| s.id == "hall_w50")
        .cloned()
        .unwrap();
    let mid = [
        (roof.min[0] + roof.max[0]) * 0.5,
        roof.max[1],
        (roof.min[2] + roof.max[2]) * 0.5,
    ];
    over(&mut w, "hub", mid, 150.0);
    let f = w.places.get("hub").unwrap().frame.clone();
    let height = |w: &World| f.to_local(w.ship.pos)[1] + cascade_core::mvp::flight::GEAR_Y - mid[1];
    let d = hold_down(&mut w, None, false, |w| height(w) < 0.5);
    println!(
        "roof: {:.1} s, {:.2} m/s at {:.2} m",
        d.t,
        d.touch,
        height(&w)
    );
    assert!(
        d.touch < 2.5 && d.top > 15.0,
        "{:.2} of {:.1} m/s",
        d.touch,
        d.top
    );
    let t0 = w.t;
    hold_down(&mut w, None, false, |w| w.t > t0 + 4.0);
    assert!(unworn(&w), "the roof wore the ship");
}
