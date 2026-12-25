//! The world without the player: it feels a fault, passes it on, and comes
//! back; and a player who meddles does not stop it for good.
use super::super::super::chronicle::Entry;
use super::super::super::math::V3;
use super::super::net::LineState;
use super::super::person::TLoc;
use super::*;
use serde_json::{Value, json};

/// The world's own parts for `s` seconds, nobody in it: the trucks are
/// timers, it is quick.
fn live(w: &mut World, s: f64) {
    w.region.person.eyes = None;
    for _ in 0..s as usize {
        w.t += 1.0;
        w.net_tick(1.0);
        w.shift_tick(1.0);
        w.life_tick(1.0);
        w.lanes_tick(1.0);
        w.chronicle_tick(1.0);
    }
}

fn line(w: &World, node: &str, id: &str) -> f64 {
    let n = w.region.net.index(node).unwrap();
    let l = w.region.net.nodes[n].lines.iter();
    l.clone().find(|l| l.id == id).unwrap().load
}

fn all<'a>(w: &'a World, kind: &'a str, place: &'a str) -> Vec<&'a Entry> {
    let l = w.chronicle.list.iter();
    l.filter(|e| e.kind == kind && e.place == place).collect()
}

fn adds_up(w: &World) {
    for g in 0..w.region.net.goods.len() {
        assert_eq!(w.region.net.leak(g), 0, "{}", w.region.net.goods[g]);
    }
    for g in 0..w.lanes.goods.len() {
        assert_eq!(w.lanes.leak(g), 0, "{}", w.lanes.goods[g]);
    }
    assert_eq!(w.econ.money_sum(), 0);
}

/// Until 25 December a pump that nobody mended stopped the district for good
/// in four hours.
#[test]
fn a_day_without_the_player_is_a_living_day() {
    for seed in [1, 4, 9] {
        let mut w = World::new(seed);
        let mut dead = 0;
        let mut quiet = Vec::new();
        for hour in 0..14 {
            for _ in 0..3_600 {
                live(&mut w, 1.0);
                if w.t - w.chronicle.last == 120.0 {
                    quiet.push(w.t);
                }
            }
            let water = line(&w, "icework", "melt");
            let work = line(&w, "smelter", "smelt_fe") + line(&w, "farm", "grow");
            // An hour may be bad, two in a row are not.
            dead = if hour > 1 && (water < 0.1 || work < 0.1) {
                dead + 1
            } else {
                0
            };
            assert!(
                dead < 2,
                "{seed}, hour {hour}: water {water:.2}, work {work:.2}"
            );
        }
        // Here the roads are timers and nobody breaks down on them: a minute
        // or two may pass without a word. The whole world with a person in it
        // is measured by `examples/mvp_chronicle.rs`: no silence in 26 hours.
        assert!(quiet.len() <= 3, "{seed}: silent at {quiet:?}");
        assert!(
            w.chronicle.silence < 180.0,
            "{seed}: {}",
            w.chronicle.silence
        );
        // The chronicle keeps the last hours, the facts keep all.
        let did = |kind: &str| w.facts.iter().any(|f| f.kind == kind);
        assert!(did("pump_crew") && did("outpost_cleared"), "{seed}");
        // Mended by the crew it lasts for hours, not for half an hour.
        let broke = w.facts.iter().filter(|f| f.kind == "pump_broke").count();
        assert!(
            (2..=8).contains(&broke),
            "{seed}: the pump broke {broke} times in 14 h"
        );
        adds_up(&w);
    }
}

/// The pump stands: the greenhouses, then the taps, then the boats feel it,
/// each with its cause, and all of it passes without the player.
#[test]
fn a_fault_goes_up_to_the_ports_and_comes_back() {
    let mut w = World::new(1);
    live(&mut w, 3_700.0);
    let c = &w.chronicle;
    let root = |e: &Entry| c.chain(e.id).last().unwrap().place.clone();
    let farm = all(&w, "stands", "farm");
    assert_eq!(root(farm[0]), "icework", "{farm:?}");
    let taps = all(&w, "short", "settlement");
    let taps = taps.iter().find(|e| e.good == "water").unwrap();
    assert_eq!((root(taps).as_str(), taps.people), ("icework", 240));
    assert!(taps.text.contains("вместо"), "the price: {}", taps.text);
    assert_eq!(all(&w, "asks", "settlement").len(), 1);
    live(&mut w, 3_600.0);
    let boat = w.facts.iter().any(|f| {
        f.kind == "lane_landed" && f.data["to"] == "settlement" && f.data["good"] == "water"
    });
    assert!(boat, "nobody brought water from the belt");
    live(&mut w, 3_600.0);
    assert!(w.region.net.store("settlement", "water").0 > 5 * U);
    assert!(w.region.shift.pump.works && !w.region.life.water_asked);
    // The alloy of the port is the smelter's own, and a mine in other hands
    // is felt at the port.
    let alloy = w.lanes.good("alloy").unwrap();
    assert_eq!(w.lanes.ledger.made[alloy], 0);
    assert!(w.lanes.ledger.given[alloy] > 2 * U);
    let port = all(&w, "short", "settlement").into_iter();
    let port = port.filter(|e| e.level == "port" && e.good == "alloy" && e.why.is_some());
    assert!(port.count() > 0);
    adds_up(&w);
}

/// Nothing to mend it with: they wait and say so, and take a part when a truck
/// has brought it.
#[test]
fn no_part_no_repair() {
    let mut w = World::new(1);
    live(&mut w, 4_000.0);
    let (n, g) = {
        let net = &w.region.net;
        (net.index("icework").unwrap(), net.good("parts").unwrap())
    };
    let have = w.net_stock("icework", "parts");
    w.net_take("icework", "parts", have, "test").unwrap();
    // No truck brings any either.
    let cap = std::mem::take(&mut w.region.net.nodes[n].cap[g]);
    for _ in 0..260 {
        live(&mut w, 1.0);
        let have = w.net_stock("icework", "parts");
        w.net_take("icework", "parts", have, "test").unwrap();
    }
    w.region.net.nodes[n].cap[g] = cap;
    assert!(!w.region.life.pump_crew && !w.region.shift.pump.works);
    assert_eq!(all(&w, "waits", "icework").len(), 1);
    w.net_give("icework", "parts", 2.0, "test");
    let was = w.region.net.store("icework", "parts").0;
    live(&mut w, 5.0);
    assert!(w.region.life.pump_crew);
    assert!(w.region.net.store("icework", "parts").0 <= was - U + 10);
    live(&mut w, 400.0);
    assert!(w.region.shift.pump.works, "{:?}", w.region.shift.pump);
}

fn thing_of(w: &World, i: usize) -> Vec<String> {
    let k = ["filter", "valve", "coupling"][i % 3];
    let l = w.region.person.things.iter();
    let l = l.filter(|t| {
        t.module.as_ref().is_some_and(|m| {
            m["pump"]
                .as_str()
                .is_some_and(|p| p.starts_with(k) || i >= 3)
        })
    });
    l.map(|t| t.id.clone()).collect()
}

/// A player who takes, throws and shuts whatever comes to his hand, before the
/// crew comes, while it works and after. When he has gone the water comes back.
#[test]
fn whoever_meddles_the_water_comes_back() {
    for seed in 1..=10u64 {
        let mut w = World::new(seed);
        let f = w.places.get("icework").unwrap().frame.clone();
        let d = w.region.shift.d.pump.clone();
        let c = d.controls.clone();
        let hatch = [
            [-41.0, 1.5, -18.0],
            [-37.4, 1.5, -18.0],
            [-38.5, 1.5, -24.0],
        ];
        let mut x = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1;
        let mut dice = |n: u64| {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            x % n
        };
        live(&mut w, 60.0 + 700.0 * (seed % 7) as f64);
        let act = |w: &mut World, at: V3, what: &str, more: Value| {
            let eye = f.to_system([at[0], at[1], at[2] + if at[2] < -20.0 { -0.8 } else { 0.8 }]);
            w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
            let mut a = json!({"kind": "shift_pump", "do": what, "actor_pos": eye});
            for (k, v) in more.as_object().unwrap() {
                a[k.as_str()] = v.clone();
            }
            let r = w.act(&a);
            w.region.person.eyes = None;
            r
        };
        let mut log = Vec::new();
        for _ in 0..60 {
            let h = dice(3) as usize;
            let what = dice(10);
            log.push(what);
            match what {
                0 => drop(act(&mut w, c.main, "main", json!({}))),
                1 => drop(act(&mut w, c.wheel, "valve", json!({}))),
                2 => drop(act(&mut w, c.lever, "lever", json!({}))),
                3 => drop(act(&mut w, hatch[h], "lid", json!({"hatch": h}))),
                4 => drop(act(&mut w, hatch[h], "take", json!({"hatch": h}))),
                5 => drop(act(
                    &mut w,
                    hatch[h],
                    "put",
                    json!({"hatch": h, "angle": 0.0}),
                )),
                6 => {
                    // Off with a node or a spare: thrown behind the hall.
                    if let Some(id) = thing_of(&w, 3).get(dice(6) as usize).cloned() {
                        let pos = f.to_system([90.0, 0.2, 90.0]);
                        w.thing_move(&id, TLoc::World { pos, yaw: 0.0 });
                    }
                }
                7 => w.set_person(&[
                    f.origin[0],
                    f.origin[1] + 900.0,
                    f.origin[2],
                    0.0,
                    0.0,
                    0.0,
                    0.0,
                ]),
                _ => live(&mut w, 60.0),
            }
        }
        // He goes, and never looks back.
        let mut worked = false;
        for _ in 0..7_200 {
            live(&mut w, 1.0);
            worked |= w.region.shift.pump.works;
        }
        assert!(worked, "{seed}: {log:?} {:?}", w.region.shift.pump);
        assert_eq!(w.econ.money_sum(), 0);
    }
}

/// Hungry raiders come sooner than fed ones, and a dear load draws more.
#[test]
fn need_sends_them_to_the_road() {
    let mut w = World::new(1);
    let fed = |w: &mut World, k: f64| {
        for g in ["water", "food", "ammo", "meds"] {
            let (have, cap) = w.region.net.store("raiders", g);
            let _ = w.net_take("raiders", g, have as f64 / 1e3, "test");
            w.net_give("raiders", g, cap as f64 / 1e3 * k, "test");
        }
        w.life_raid_k()
    };
    let (hungry, full) = (fed(&mut w, 0.0), fed(&mut w, 1.0));
    assert!(full > 3.0 * hungry, "{hungry} {full}");
    assert!(w.life_wants().is_empty());
    assert!(w.life_greed("parts", 6) > 3.0 * w.life_greed("ore_fe", 6));
    fed(&mut w, 0.0);
    assert!(w.life_greed("water", 6) > w.life_greed("ore_fe", 6));
}

/// Who has nothing to drink works slower, and a line that stood dry breaks
/// and is mended when the water is back.
#[test]
fn thirst_is_felt_at_the_furnace() {
    let mut w = World::new(1);
    let n = w.region.net.index("smelter").unwrap();
    let dry = |w: &mut World| {
        let have = w.net_stock("smelter", "water");
        let _ = w.net_take("smelter", "water", have, "test");
        w.net_give("smelter", "ore_fe", 9.0, "test");
    };
    let mut slow = false;
    let mut broke = false;
    for _ in 0..2_400 {
        dry(&mut w);
        live(&mut w, 1.0);
        slow |= w.region.net.nodes[n].hands < 1.0;
        broke |= w.region.net.nodes[n].lines[0].state == LineState::Broken;
    }
    assert!(slow && broke, "slow {slow}, broke {broke}");
    let mut runs = 0;
    for _ in 0..12_000 {
        w.net_give("smelter", "water", 3.0, "test");
        w.net_give("smelter", "ore_fe", 9.0, "test");
        live(&mut w, 1.0);
        runs += usize::from(w.region.net.nodes[n].lines[0].state == LineState::Run);
    }
    assert!(runs > 3_000 && w.region.net.nodes[n].hands == 1.0, "{runs}");
}
