//! The chronicle of a world without a player: what happens in it, where, from
//! what and to whom.
//!
//! ```sh
//! cargo run --release -p cascade-core --example mvp_chronicle -- 26 1 empty
//! ```
//! The hours, the seed, and who is there: `empty` nobody (the trucks run as
//! timers), `home` a person who sits in the settlement and touches nothing
//! (the trucks drive), `gone` he was there for one moment and left the world:
//! the trucks drive and nobody is near anything. Prints the world's own chronicle (`mvp/chronicle.rs`)
//! with the cause of every event, then the totals: how often a thing happened,
//! the silences, how busy the lines were, who had nothing, where the trucks
//! broke and were robbed, how long the boards had a job and what a step of the
//! world costs.
use cascade_core::mvp::World;
use cascade_core::mvp::chronicle::Entry;
use cascade_core::mvp::region::net::LineState;
use std::collections::{BTreeMap, BTreeSet};
use std::time::Instant;

const IDLE: [f64; 10] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0];
/// A silence of the world longer than this is a fault, seconds.
const SILENCE_S: f64 = 120.0;

fn clock(t: f64) -> String {
    let s = t.abs() as i64;
    let sign = if t < 0.0 { "-" } else { "" };
    format!("{sign}{:02}:{:02}:{:02}", s / 3600, s / 60 % 60, s % 60)
}

fn print(e: &Entry, why: Option<&Entry>) {
    let why = why.map_or(String::new(), |w| {
        format!("  <- {} {}: {}", clock(w.t), w.name, w.text)
    });
    println!(
        "{} {}{:<9}{}: {}{why}",
        clock(e.t),
        "*".repeat(e.weight.into()),
        e.kind,
        e.name,
        e.text
    );
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let hours: f64 = a.first().and_then(|x| x.parse().ok()).unwrap_or(26.0);
    let seed: u64 = a.get(1).and_then(|x| x.parse().ok()).unwrap_or(1);
    let home = a.get(2).is_some_and(|x| x == "home");
    let gone = a.get(2).is_some_and(|x| x == "gone");
    let dt = if home || gone { 0.25 } else { 1.0 };
    let mut w = World::new(seed);
    let bed = (w.places.get("settlement")).map(|p| p.frame.to_system([-14.8, 1.7, 336.6]));
    let (mut seen, mut gaps, mut last) = (0u64, Vec::new(), 0.0);
    let mut kinds: BTreeMap<String, u32> = BTreeMap::new();
    let mut hour: BTreeMap<u64, [u32; 3]> = BTreeMap::new();
    let mut run_s: BTreeMap<(usize, usize), f64> = BTreeMap::new();
    let mut dry: BTreeMap<(bool, usize, usize), f64> = BTreeMap::new();
    let (mut calls, mut raids) = (BTreeSet::new(), BTreeSet::new());
    let (mut broke, mut robbed): (BTreeMap<String, u32>, BTreeMap<String, u32>) =
        Default::default();
    // The boards: seconds with a job, the present silence and the longest one.
    let (mut offer, mut idle, mut worst, mut jobs) = (0u64, 0u64, 0u64, 0usize);
    // Where each truck was, and since when it is there: one that stands on
    // the road for forty minutes is in a jam.
    let mut still: BTreeMap<usize, ([f64; 3], f64)> = BTreeMap::new();
    // Metres from the garage to the nearest job, each minute.
    let mut near = Vec::new();
    let (mut spent, mut dear) = (0.0, 0.0f64);
    if let (true, Some(p)) = (gone, bed) {
        w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
        w.step(&IDLE, dt);
        w.region.person.eyes = None;
    }
    for _ in 0..(hours * 3600.0) as u64 {
        for _ in 0..(1.0 / dt) as usize {
            if let (true, Some(p)) = (home, bed) {
                w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
            }
            let at = Instant::now();
            w.step(&IDLE, dt);
            let took = at.elapsed().as_secs_f64();
            spent += took;
            dear = dear.max(took);
        }
        for c in &w.region.calls.list {
            if calls.insert(c.id.clone()) {
                *broke.entry(c.road.clone()).or_default() += 1;
            }
        }
        for r in &w.region.squads.raids {
            if raids.insert(r.id) {
                *robbed.entry(r.site.name.clone()).or_default() += 1;
            }
        }
        for i in 0..w.region.fleet.cars.len() {
            let c = &w.region.fleet.cars[i];
            let on = (w.region.net.trucks.iter()).find(|t| t.car == Some(i));
            let Some(t) = on.filter(|_| c.go.is_some()) else {
                still.remove(&i);
                continue;
            };
            let s = still.entry(i).or_insert((c.pos, w.t));
            let off = (0..3)
                .map(|k| (c.pos[k] - s.0[k]).powi(2))
                .sum::<f64>()
                .sqrt();
            if off > 4.0 {
                *s = (c.pos, w.t);
            } else if w.t - s.1 >= 2400.0 {
                let at = w.region.geo.xz(c.pos);
                let road = w.region.roads.nearest(at[0], at[1]);
                let near: Vec<String> = (w.region.fleet.cars.iter())
                    .filter(|o| !o.hidden && o.id != c.id)
                    .map(|o| (w.region.geo.xz(o.pos), o))
                    .map(|(p, o)| ((p[0] - at[0]).hypot(p[1] - at[1]), o))
                    .filter(|x| x.0 < 30.0)
                    .map(|(d, o)| {
                        let go = o.go.as_ref().map(|g| {
                            let by = g.by.map(|i| w.region.fleet.cars[i].id.clone());
                            (
                                by,
                                g.jam as i64,
                                g.blocked as i64,
                                g.hold,
                                g.turn > g.at,
                                g.back,
                            )
                        });
                        format!("{} {d:.0} m {go:?}", o.id)
                    })
                    .collect();
                println!(
                    "== JAM {} {} {:?} stands since {} at {at:.0?} {:?} stopped {} {} low {:?} near {near:?}",
                    clock(w.t),
                    t.id,
                    t.phase,
                    clock(s.1),
                    road.map(|r| (w.region.roads.list[r.0].id.clone(), r.1.round())),
                    t.stopped,
                    (c.go.as_ref()).map_or(String::new(), |g| format!(
                        "hold {} by {:?} jam {:.0} blocked {:.0}",
                        g.hold,
                        g.by.map(|i| w.region.fleet.cars[i].id.clone()),
                        g.jam,
                        g.blocked
                    )),
                    c.parts.iter().filter(|x| *x.1 < 60).collect::<Vec<_>>(),
                );
                s.1 = w.t;
            }
        }
        let open = w.region.calls.list.iter().filter(|c| c.offered()).count();
        jobs += open;
        let far = (w.region.calls.list.iter().filter(|c| c.offered()))
            .filter_map(|c| c.ways.get("garage").copied())
            .fold(f64::INFINITY, f64::min);
        if far.is_finite() && w.t as u64 % 60 == 0 {
            near.push(far);
        }
        offer += u64::from(open > 0);
        idle = if open > 0 { 0 } else { idle + 1 };
        worst = worst.max(idle);
        let c = &w.chronicle;
        for e in c.list.iter().filter(|e| e.id > seen) {
            print(e, e.why.and_then(|i| c.get(i)));
            *kinds.entry(e.kind.clone()).or_default() += 1;
            hour.entry((w.t / 3600.0) as u64).or_default()[usize::from(e.weight)] += 1;
            if w.t - last > SILENCE_S {
                gaps.push((w.t - last, last));
            }
            last = w.t;
        }
        seen = c.list.back().map_or(seen, |e| e.id.max(seen));
        let net = &w.region.net;
        for (i, n) in net.nodes.iter().enumerate() {
            for (k, l) in n.lines.iter().enumerate() {
                *run_s.entry((i, k)).or_default() += f64::from(u8::from(l.state == LineState::Run));
            }
            for g in (0..net.goods.len()).filter(|g| n.demand[*g] > 0.0 && n.stock[*g] < 200) {
                *dry.entry((true, i, g)).or_default() += 1.0;
            }
        }
        for (i, p) in w.lanes.ports.iter().enumerate() {
            for g in (0..p.stock.len()).filter(|g| p.needs[*g] && p.stock[*g] < 200) {
                *dry.entry((false, i, g)).or_default() += 1.0;
            }
        }
    }
    println!("== kinds {kinds:?}");
    println!("== by hour (trips, events, felt by many) {hour:?}");
    gaps.sort_by(|a: &(f64, f64), b| b.0.total_cmp(&a.0));
    println!(
        "== silences over {SILENCE_S} s: {} {:?}",
        gaps.len(),
        gaps.iter()
            .take(5)
            .map(|g| format!("{:.0} s from {}", g.0, clock(g.1)))
            .collect::<Vec<_>>()
    );
    let (d, net) = (&w.region.data, &w.region.net);
    for ((i, k), s) in &run_s {
        println!(
            "== line {} «{}» {:.0}%",
            d.nodes[*i].short,
            net.nodes[*i].lines[*k].name,
            s * 100.0 / w.t
        );
    }
    for ((land, i, g), s) in dry.iter().filter(|x| *x.1 > 0.03 * w.t) {
        let (name, good) = if *land {
            (&d.nodes[*i].short, &net.goods[*g])
        } else {
            (&w.lanes.ports[*i].name, &w.lanes.goods[*g])
        };
        println!("== {name} {good}: none for {:.0}%", s * 100.0 / w.t);
    }
    let all = |m: &BTreeMap<String, u32>| m.values().sum::<u32>();
    println!(
        "== knots pushed {}",
        w.facts.iter().filter(|f| f.kind == "knot_pushed").count()
    );
    println!("== broken {} by road {broke:?}", all(&broke));
    println!("== raids {} by place {robbed:?}", all(&robbed));
    println!(
        "== board: a job for {:.1}% of the time, {:.2} at once, at worst {worst} s without",
        offer as f64 * 100.0 / w.t,
        jobs as f64 / w.t
    );
    near.sort_by(f64::total_cmp);
    let part = |k: f64| {
        near.get((near.len() as f64 * k) as usize)
            .copied()
            .unwrap_or(0.0)
    };
    println!(
        "== the nearest job from the garage: {:.0} m in the middle, {:.0} m nine times in ten",
        part(0.5),
        part(0.9)
    );
    println!(
        "== a step of {dt} s takes {:.0} us, at worst {:.1} ms",
        spent * dt / w.t * 1e6,
        dear * 1e3
    );
    let leak: i64 = (0..net.goods.len()).map(|g| net.leak(g).abs()).sum::<i64>()
        + (0..w.lanes.goods.len())
            .map(|g| w.lanes.leak(g).abs())
            .sum::<i64>();
    println!(
        "== goods lost by the count: {leak}; money {}",
        w.econ.money_sum()
    );
}
