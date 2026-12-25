//! The chronicle of a world without a player: what happens in it, where, from
//! what and to whom.
//!
//! ```sh
//! cargo run --release -p cascade-core --example mvp_chronicle -- 26 1 empty
//! ```
//! The hours, the seed, and who is there: `empty` nobody (the trucks run as
//! timers), `home` a person who sits in the settlement and touches nothing
//! (the trucks drive). Prints a line for an event, then the totals: how often
//! a thing happened, the longest silence, and what every store held.
use cascade_core::mvp::World;
use cascade_core::mvp::region::net::LineState;
use std::collections::BTreeMap;

const IDLE: [f64; 10] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0];
/// A silence of the world longer than this is a fault, seconds.
const SILENCE_S: f64 = 120.0;

fn clock(t: f64) -> String {
    let s = t as i64;
    format!("{:02}:{:02}:{:02}", s / 3600, s / 60 % 60, s % 60)
}

/// What a store said last: 0 empty, 1 low, 2 fine.
fn level(stock: i64, cap: i64, was: u8) -> u8 {
    match stock * 100 / cap.max(1) {
        _ if stock < 200 => 0,
        x if x < 12 => 1,
        x if x > 30 => 2,
        _ => was.max(1),
    }
}

struct Log {
    lines: Vec<(f64, String)>,
    kinds: BTreeMap<String, u32>,
    last: f64,
    gaps: Vec<(f64, f64)>,
}

impl Log {
    fn say(&mut self, t: f64, kind: &str, text: String) {
        println!("{} {kind:<10} {text}", clock(t));
        *self.kinds.entry(kind.into()).or_default() += 1;
        if t - self.last > SILENCE_S {
            self.gaps.push((t - self.last, self.last));
        }
        self.last = t;
        self.lines.push((t, text));
    }
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let hours: f64 = a.first().and_then(|x| x.parse().ok()).unwrap_or(26.0);
    let seed: u64 = a.get(1).and_then(|x| x.parse().ok()).unwrap_or(1);
    let who = a.get(2).map_or("empty", String::as_str).to_string();
    // What if the machines never broke, or nobody held the mine: `pump,mine`.
    let what_if = a.get(3).cloned().unwrap_or_default();
    let mut w = World::new(seed);
    let dt = if who == "home" { 0.25 } else { 1.0 };
    let home = w
        .places
        .get("settlement")
        .map(|p| p.frame.to_system([-14.8, 1.7, 336.6]));
    let mut log = Log {
        lines: vec![],
        kinds: BTreeMap::new(),
        last: 0.0,
        gaps: vec![],
    };
    let mut facts = w.facts.len();
    let mut all: BTreeMap<String, u32> = BTreeMap::new();
    let mut state: BTreeMap<(usize, usize), LineState> = BTreeMap::new();
    let mut lev: BTreeMap<(bool, usize, usize), u8> = BTreeMap::new();
    let mut low_s: BTreeMap<(bool, usize, usize), [f64; 3]> = BTreeMap::new();
    let mut run_s: BTreeMap<(usize, usize), f64> = BTreeMap::new();
    let mut news = 0u64;
    let steps = (hours * 3600.0) as u64;
    for _ in 0..steps {
        for _ in 0..(1.0 / dt) as usize {
            if let ("home", Some(p)) = (who.as_str(), home) {
                w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
            }
            if what_if.contains("pump") {
                for l in w
                    .region
                    .net
                    .nodes
                    .iter_mut()
                    .flat_map(|n| n.lines.iter_mut())
                {
                    l.ok = true;
                }
            }
            if what_if.contains("mine") {
                for o in &mut w.fight.outposts {
                    o.cleared = true;
                }
            }
            w.step(&IDLE, dt);
        }
        let t = w.t;
        for f in w.facts[facts..].iter() {
            *all.entry(f.kind.clone()).or_default() += 1;
            let quiet = [
                "net_trip",
                "lane_offer",
                "net_in",
                "net_out",
                "power",
                "world",
            ];
            if !quiet.contains(&f.kind.as_str()) {
                log.say(t, "fact", format!("{} {}", f.kind, f.data));
            }
        }
        facts = w.facts.len();
        let d = &w.region.data;
        let net = &w.region.net;
        for e in net.events.iter().filter(|e| e.id > news) {
            log.say(t, "news", e.text.clone());
        }
        news = net
            .events
            .iter()
            .map(|e| e.id)
            .max()
            .unwrap_or(news)
            .max(news);
        for (i, n) in net.nodes.iter().enumerate() {
            for (k, l) in n.lines.iter().enumerate() {
                if l.state == LineState::Run {
                    *run_s.entry((i, k)).or_default() += 1.0;
                }
                let was = state.insert((i, k), l.state).unwrap_or(l.state);
                if was != l.state {
                    let need: Vec<&str> = l.need.iter().map(|g| net.goods[*g].as_str()).collect();
                    let s = format!(
                        "{} «{}»: {} -> {} {}",
                        d.nodes[i].short,
                        l.name,
                        was.id(),
                        l.state.id(),
                        need.join(",")
                    );
                    log.say(t, "line", s);
                }
            }
        }
        let stores = (net.nodes.iter().enumerate())
            .flat_map(|(i, n)| {
                (0..net.goods.len()).map(move |g| (true, i, g, n.stock[g], n.cap[g]))
            })
            .chain(w.lanes.ports.iter().enumerate().flat_map(|(i, p)| {
                (0..p.stock.len()).map(move |g| (false, i, g, p.stock[g], p.cap[g]))
            }));
        for (land, i, g, stock, cap) in stores.filter(|s| s.4 > 0) {
            let key = (land, i, g);
            let was = *lev.get(&key).unwrap_or(&2);
            let now = level(stock, cap, was);
            low_s.entry(key).or_default()[now as usize] += 1.0;
            lev.insert(key, now);
            if now != was {
                let (name, good, price) = if land {
                    (&d.nodes[i].short, &net.goods[g], net.price(i, g))
                } else {
                    (
                        &w.lanes.ports[i].name,
                        &w.lanes.goods[g],
                        w.lanes.price(i, g),
                    )
                };
                let word = ["empty", "low", "fine"];
                log.say(
                    t,
                    if land { "store" } else { "port" },
                    format!(
                        "{name} {good}: {} -> {} ({price} cr)",
                        word[was as usize], word[now as usize]
                    ),
                );
            }
        }
    }
    let (t, last) = (w.t, log.last);
    if t - last > SILENCE_S {
        log.gaps.push((t - last, last));
    }
    println!("== kinds of lines {:?}", log.kinds);
    println!("== facts {all:?}");
    log.gaps.sort_by(|a, b| b.0.total_cmp(&a.0));
    let quiet: f64 = log.gaps.iter().map(|g| g.0).sum();
    println!(
        "== silences over {SILENCE_S} s: {} ({:.0} s in all of {t:.0})",
        log.gaps.len(),
        quiet
    );
    for g in log.gaps.iter().take(8) {
        println!("   {:.0} s from {}", g.0, clock(g.1));
    }
    let (d, net) = (&w.region.data, &w.region.net);
    for ((i, k), s) in &run_s {
        println!(
            "== line {} «{}» ran {:.0}%",
            d.nodes[*i].short,
            net.nodes[*i].lines[*k].name,
            s * 100.0 / t
        );
    }
    for ((land, i, g), s) in &low_s {
        if s[0] + s[1] > 0.02 * t {
            let (name, good) = if *land {
                (&d.nodes[*i].short, &net.goods[*g])
            } else {
                (&w.lanes.ports[*i].name, &w.lanes.goods[*g])
            };
            println!(
                "== {} {good}: empty {:.0}%, low {:.0}%",
                name,
                s[0] * 100.0 / t,
                s[1] * 100.0 / t
            );
        }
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
