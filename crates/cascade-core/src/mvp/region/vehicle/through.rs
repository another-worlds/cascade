//! Nobody drives through anybody: every pair of vehicles of the district is
//! measured while it lives for an hour, with the player far away and with the
//! player at the busiest gate.
use super::super::super::World;
use super::*;
use std::collections::BTreeMap;

fn run(w: &mut World, s: f64) {
    for _ in 0..(s / 0.1).ceil() as usize {
        w.t += 0.1;
        w.vehicle_tick(0.1);
        w.net_tick(0.1);
        w.forge_tick(0.1);
        w.law_tick(0.1);
        w.squads_tick(0.1);
        w.aid_tick(0.1);
        w.calls_tick(0.1);
    }
}

/// How deep two bodies stand in each other, metres.
fn deep(w: &World, i: usize, j: usize) -> f64 {
    let body = |k: usize| {
        let (at, yaw) = w.fleet_at(k);
        let d = w.fleet_def(k).unwrap();
        let (s, c) = yaw.sin_cos();
        (at, [[c, -s], [-s, -c]], [d.wid * 0.5, d.len * 0.5])
    };
    overlap(body(i), body(j)).map_or(0.0, |o| o.1)
}

/// The worst of every pair, with when and where; the longest jams; the trips.
struct Hour {
    pairs: Vec<(f64, String)>,
    jams: Vec<(f64, String)>,
    trips: usize,
}

fn hour(seed: u64, place: Option<[f64; 2]>, s: f64) -> Hour {
    let mut w = World::new(seed);
    let p = match place {
        Some(p) => w.region.geo.point(&w.terrain, p[0], p[1], 1.7),
        None => {
            let f = &w.places.get("settlement").unwrap().frame;
            f.to_system([-14.8, 1.7, 336.6])
        }
    };
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    run(&mut w, 1.0);
    let mut jams: BTreeMap<usize, (f64, String)> = BTreeMap::new();
    let mut worst: BTreeMap<(usize, usize), (f64, String)> = BTreeMap::new();
    for _ in 0..(s / 0.5) as usize {
        let was: Vec<(bool, [f64; 2])> = (0..w.region.fleet.cars.len())
            .map(|k| (w.region.fleet.cars[k].hidden, w.fleet_at(k).0))
            .collect();
        run(&mut w, 0.5);
        let n = w.region.fleet.cars.len();
        for i in 0..n {
            let c = &w.region.fleet.cars[i];
            let jam =
                c.go.as_ref()
                    .map_or(0.0, |g| if g.hold { 0.0 } else { g.jam.max(g.blocked) });
            if !c.hidden && jam > jams.get(&i).map_or(20.0, |x| x.0) {
                let at = w.fleet_at(i).0;
                let near: Vec<String> = (0..n)
                    .filter(|k| {
                        *k != i
                            && !w.region.fleet.cars[*k].hidden
                            && dist(w.region.fleet.cars[*k].pos, c.pos) < 22.0
                    })
                    .map(|k| {
                        let o = &w.region.fleet.cars[k];
                        format!(
                            "{} {:.0},{:.0} y{:.1} v{:.1} go {:?}",
                            o.id,
                            w.fleet_at(k).0[0],
                            w.fleet_at(k).0[1],
                            w.fleet_at(k).1,
                            o.v,
                            o.go.as_ref().map(|g| (
                                g.hold,
                                g.jam as i64,
                                g.blocked as i64,
                                g.by.map(|b| w.region.fleet.cars[b].id.clone()),
                                g.aside,
                                g.s.last().map(|s| (s - g.at) as i64)
                            ))
                        )
                    })
                    .collect();
                jams.insert(
                    i,
                    (
                        jam,
                        format!(
                            "{:.0} s {} at {:.0},{:.0} yaw {:.1} by {:?} near {near:?}",
                            w.t,
                            c.id,
                            at[0],
                            at[1],
                            w.fleet_at(i).1,
                            c.go.as_ref()
                                .and_then(|g| g.by)
                                .map(|b| w.region.fleet.cars[b].id.clone())
                        ),
                    ),
                );
            }
            for j in i + 1..n {
                let c = &w.region.fleet.cars;
                if c[i].hidden || c[j].hidden || dist(c[i].pos, c[j].pos) > 60.0 {
                    continue;
                }
                let d = deep(&w, i, j);
                if d > worst.get(&(i, j)).map_or(0.15, |x| x.0) {
                    let at = w.fleet_at(i).0;
                    let g = |k: usize| {
                        c[k].go
                            .as_ref()
                            .map(|g| (g.hold, g.round.is_some(), g.back > 0.0, g.jam as i64))
                    };
                    let say = format!(
                        "{:.0} s {} {:?} v{:.1} / {} {:?} v{:.1} at {:.0},{:.0}",
                        w.t,
                        c[i].id,
                        g(i),
                        c[i].v,
                        c[j].id,
                        g(j),
                        c[j].v,
                        at[0],
                        at[1]
                    );
                    let last: Vec<String> = w
                        .facts
                        .iter()
                        .rev()
                        .take_while(|f| w.t - f.t < 1.2)
                        .filter(|f| f.kind != "money")
                        .map(|f| {
                            format!(
                                "{} {}",
                                f.kind,
                                f.data.to_string().chars().take(140).collect::<String>()
                            )
                        })
                        .collect();
                    let say = format!("{say} {last:?} was {:?} {:?}", was.get(i), was.get(j));
                    worst.insert((i, j), (d, say));
                }
            }
        }
    }
    let sorted = |m: Vec<(f64, String)>| {
        let mut m = m;
        m.sort_by(|a, b| b.0.total_cmp(&a.0));
        m
    };
    Hour {
        pairs: sorted(worst.into_values().collect()),
        jams: sorted(jams.into_values().collect()),
        trips: w.facts.iter().filter(|f| f.kind == "net_trip").count(),
    }
}

/// Alex, 25 December: after a long wait a vehicle could drive through another
/// one. An hour of the whole district: nobody is ever inside anybody, nobody
/// waits for good, and the network carries as much as it did.
#[test]
fn nobody_drives_through_anybody() {
    for (seed, place) in [(1, None), (5, Some([2100.0, 3950.0]))] {
        let l = hour(seed, place, 3600.0);
        assert!(l.pairs.is_empty(), "{seed}: {:#?}", l.pairs);
        assert!(l.jams.first().is_none_or(|j| j.0 < 150.0), "{:#?}", l.jams);
        assert!(l.trips >= 40, "{seed}: {} trips", l.trips);
    }
}

#[test]
#[ignore = "a dozen worlds, two minutes: by hand after a change of the manners"]
fn nobody_in_a_dozen_worlds() {
    let gate = Some([2380.0, 2090.0]);
    for (seed, place) in (1..=12).map(|s| (s, if s % 2 == 0 { gate } else { None })) {
        let l = hour(seed, place, 3600.0);
        eprintln!("{seed}: {} trips, jams {:#?}", l.trips, l.jams);
        assert!(l.jams.first().is_none_or(|j| j.0 < 240.0), "{:#?}", l.jams);
        assert!(l.trips >= 36, "{seed}: {} trips", l.trips);
        assert!(l.pairs.is_empty(), "{seed}: {:#?}", l.pairs);
    }
}
