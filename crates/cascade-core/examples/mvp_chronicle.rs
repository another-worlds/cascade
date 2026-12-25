//! The chronicle of a world without a player: what happens in it, where, from
//! what and to whom.
//!
//! ```sh
//! cargo run --release -p cascade-core --example mvp_chronicle -- 26 1 empty
//! ```
//! The hours, the seed, and who is there: `empty` nobody (the trucks run as
//! timers), `home` a person who sits in the settlement and touches nothing
//! (the trucks drive). Prints the world's own chronicle (`mvp/chronicle.rs`)
//! with the cause of every event, then the totals: how often a thing happened,
//! the silences, how busy the lines were and who had nothing.
use cascade_core::mvp::World;
use cascade_core::mvp::chronicle::Entry;
use cascade_core::mvp::region::net::LineState;
use std::collections::BTreeMap;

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
    let dt = if home { 0.25 } else { 1.0 };
    let mut w = World::new(seed);
    let bed = (w.places.get("settlement")).map(|p| p.frame.to_system([-14.8, 1.7, 336.6]));
    let (mut seen, mut gaps, mut last) = (0u64, Vec::new(), 0.0);
    let mut kinds: BTreeMap<String, u32> = BTreeMap::new();
    let mut hour: BTreeMap<u64, [u32; 3]> = BTreeMap::new();
    let mut run_s: BTreeMap<(usize, usize), f64> = BTreeMap::new();
    let mut dry: BTreeMap<(bool, usize, usize), f64> = BTreeMap::new();
    for _ in 0..(hours * 3600.0) as u64 {
        for _ in 0..(1.0 / dt) as usize {
            if let (true, Some(p)) = (home, bed) {
                w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
            }
            w.step(&IDLE, dt);
        }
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
    let leak: i64 = (0..net.goods.len()).map(|g| net.leak(g).abs()).sum::<i64>()
        + (0..w.lanes.goods.len())
            .map(|g| w.lanes.leak(g).abs())
            .sum::<i64>();
    println!(
        "== goods lost by the count: {leak}; money {}",
        w.econ.money_sum()
    );
}
