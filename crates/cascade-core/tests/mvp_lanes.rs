//! The trade between the ports (`mvp/lanes.rs`, ADR 0086): the goods add up,
//! the ports live, and what a player does moves a store and its price.
use cascade_core::mvp::World;
use cascade_core::mvp::economy::CELLS;
use cascade_core::mvp::math::{V3, add, scale};
use serde_json::{Value, json};

const IDLE: [f64; 10] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0];

fn run(w: &mut World, secs: f64, dt: f64) {
    for _ in 0..(secs / dt).round() as usize {
        w.step(&IDLE, dt);
    }
}

fn terminal(w: &World, place: &str, kind: &str) -> V3 {
    let p = w.places.get(place).unwrap();
    let t = p.terminals.iter().find(|t| t.kind == kind).unwrap();
    p.frame.to_system(t.pos)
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

/// Carry a thing by the beam: grab it where it is, let it go at `to`.
fn beam(w: &mut World, item: &str, to: V3) -> Value {
    let it = w.econ.items.iter().find(|i| i.id == item).unwrap().clone();
    let at = add(w.item_pos(&it).unwrap(), [0.0, 0.0, 3.0]);
    draw(w, "multitool", at);
    act(
        w,
        json!({"kind": "beam_grab", "actor_pos": at, "item": item}),
    );
    let at = add(to, [0.0, 0.0, 3.0]);
    act(
        w,
        json!({"kind": "beam_release", "actor_pos": at, "pos": to}),
    )
}

/// The spot over a port's freight lift for crate `i`.
fn over_lift(w: &World, port: &str, i: usize) -> V3 {
    let up = w.places.get(port).unwrap().frame.y;
    let to = add(terminal(w, port, "cargo"), scale(up, 0.7));
    add(to, [(i as f64 - 0.5) * 1.2, 0.0, 0.0])
}

fn wallet(w: &World) -> i64 {
    w.econ.accounts["player"]
}

fn store(w: &World, port: &str, good: &str) -> (i64, i64) {
    let (p, g) = (w.lanes.port(port).unwrap(), w.lanes.good(good).unwrap());
    (w.lanes.ports[p].stock[g], w.lanes.price(p, g))
}

fn adds_up(w: &World) {
    for (g, name) in w.lanes.goods.iter().enumerate() {
        assert_eq!(w.lanes.leak(g), 0, "{name}: {:?}", w.lanes.ledger);
        for p in &w.lanes.ports {
            assert!((0..=p.cap[g]).contains(&p.stock[g]), "{name} at {}", p.id);
        }
    }
    assert_eq!(w.econ.money_sum(), 0);
}

/// Two hours: every good is carried, the prices move, the boards change, and
/// not a thousandth of a crate is lost.
#[test]
fn the_ports_live_and_every_crate_is_counted() {
    for seed in [1, 7] {
        let mut w = World::new(seed);
        assert!(w.lanes.on);
        assert_eq!(w.lanes.ports.len(), 4);
        adds_up(&w);
        let n = w.lanes.goods.len();
        let (mut low, mut high) = (vec![i64::MAX; 4 * n], vec![0; 4 * n]);
        let mut offers = std::collections::BTreeSet::new();
        for _ in 0..240 {
            run(&mut w, 30.0, 1.0);
            for p in 0..4 {
                for g in 0..n {
                    let x = w.lanes.price(p, g);
                    low[p * n + g] = low[p * n + g].min(x);
                    high[p * n + g] = high[p * n + g].max(x);
                }
            }
            for c in w.econ.contracts.iter().filter(|c| c.good.is_some()) {
                assert!((60..=200).contains(&(c.load_pay + c.deliver_pay)));
                offers.insert((c.id.clone(), c.from.clone()));
            }
        }
        adds_up(&w);
        let moved = |good: &str| -> usize {
            let g = w.lanes.good(good).unwrap();
            (0..4)
                .filter(|p| w.lanes.ports[*p].cap[g] > 0)
                .filter(|p| high[p * n + g] > low[p * n + g])
                .count()
        };
        for good in ["water", "food", "meds", "metal", "alloy", "parts", "cells"] {
            assert!(moved(good) >= 2, "{good} stands still");
        }
        assert!(offers.len() >= 8, "offers: {}", offers.len());
        let ports: std::collections::BTreeSet<&String> = offers.iter().map(|o| &o.1).collect();
        assert!(ports.len() >= 3, "offers only at {ports:?}");
        // The list of contracts does not grow with the hours.
        assert!(w.econ.contracts.len() < 4 + 4 * 6);
    }
}

/// The same world whatever the frame rate.
#[test]
fn the_ports_do_not_depend_on_the_frame_rate() {
    let (mut a, mut b) = (World::new(3), World::new(3));
    run(&mut a, 600.0, 0.5);
    run(&mut b, 600.0, 0.1);
    let one =
        |w: &World| -> Vec<Vec<i64>> { w.lanes.ports.iter().map(|p| p.stock.clone()).collect() };
    assert!((a.lanes.now - b.lanes.now).abs() <= 1);
    if a.lanes.now == b.lanes.now {
        assert_eq!(one(&a), one(&b));
    }
}

/// An urgent load: its crates leave the store of the sender, fly in the
/// ship's cells, and every one of them brings the price down where it lands.
#[test]
fn an_urgent_load_moves_two_stores_and_pays() {
    let mut w = World::new(1);
    let mut left = 60;
    let c = loop {
        let c = w.econ.contracts.iter().find(|c| c.good.is_some()).cloned();
        if let Some(c) = c {
            break c;
        }
        left -= 1;
        assert!(left > 0, "no urgent load in half an hour");
        run(&mut w, 30.0, 1.0);
    };
    let good = c.good.clone().unwrap();
    land_at(&mut w, &c.from);
    let board = terminal(&w, &c.from, "contracts");
    let before = store(&w, &c.from, &good);
    let r = act(
        &mut w,
        json!({"kind": "contract_accept", "actor_pos": board, "contract": c.id}),
    );
    let after = store(&w, &c.from, &good);
    assert_eq!(before.0 - after.0, 2_000);
    assert!(after.1 >= before.1);
    let crates: Vec<String> = (r["crates"].as_array().unwrap().iter())
        .map(|v| v.as_str().unwrap().to_string())
        .collect();
    let have = wallet(&w);
    for (i, id) in crates.iter().enumerate() {
        let cell = w.ship.to_system(CELLS[i]);
        assert_eq!(beam(&mut w, id, cell)["cell"], i);
    }
    let inside = w.ship.to_system([0.0; 3]);
    act(&mut w, json!({"kind": "hold_accept", "actor_pos": inside}));
    assert_eq!(wallet(&w), have + 2 * c.load_pay);
    land_at(&mut w, &c.to);
    for (i, id) in crates.iter().enumerate() {
        let was = store(&w, &c.to, &good);
        let to = over_lift(&w, &c.to, i);
        let r = beam(&mut w, id, to);
        assert_eq!(r["receipt"]["paid"], c.deliver_pay, "{r}");
        let now = store(&w, &c.to, &good);
        assert_eq!(now.0 - was.0, 1_000);
        assert!(now.1 <= was.1);
    }
    let done = w.econ.contracts.iter().find(|x| x.id == c.id).unwrap();
    assert_eq!(done.status, "done");
    adds_up(&w);
    run(&mut w, 60.0, 1.0);
    adds_up(&w);
}

/// The player's own trade: a crate bought where it is made and sold where it
/// is waited for, and both prices answer at once.
#[test]
fn a_crate_of_your_own_goes_from_store_to_store() {
    let mut w = World::new(1);
    land_at(&mut w, "city");
    let shop = terminal(&w, "city", "shop");
    let (was, price) = store(&w, "city", "food");
    let have = wallet(&w);
    let r = act(
        &mut w,
        json!({"kind": "buy", "actor_pos": shop, "product": "good:food"}),
    );
    let id = r["item"].as_str().unwrap().to_string();
    let paid = r["credits"].as_i64().unwrap();
    assert!(paid >= price && wallet(&w) == have - paid);
    assert_eq!(store(&w, "city", "food").0, was - 1_000);
    // The port does not keep ore, and no store sells what it does not hold.
    let no = w.act(&json!({"kind": "buy", "actor_pos": shop, "product": "good:water"}));
    assert_eq!(no["ok"], false);
    let cell = w.ship.to_system(CELLS[0]);
    beam(&mut w, &id, cell);
    land_at(&mut w, "station");
    let shop = terminal(&w, "station", "shop");
    // In the hold it is not for sale: it has to stand on the lift.
    let no = w.act(&json!({"kind": "sell", "actor_pos": shop, "item": id}));
    assert_eq!(no["ok"], false);
    let to = over_lift(&w, "station", 0);
    beam(&mut w, &id, to);
    let (was, _) = store(&w, "station", "food");
    let have = wallet(&w);
    let r = act(
        &mut w,
        json!({"kind": "sell", "actor_pos": shop, "item": id}),
    );
    let got = r["credits"].as_i64().unwrap();
    assert!(got > paid, "bought for {paid}, sold for {got}");
    assert_eq!(wallet(&w), have + got);
    assert_eq!(store(&w, "station", "food").0, was + 1_000);
    adds_up(&w);
}

/// How the ports stand over four hours, for whoever tunes the numbers:
/// `cargo test -p cascade-core --test mvp_lanes -- --ignored --nocapture`.
#[test]
#[ignore = "prints a table"]
fn table() {
    let mut w = World::new(1);
    for i in 0..=24 {
        if i > 0 {
            run(&mut w, 600.0, 1.0);
        }
        let open = w.econ.contracts.iter().filter(|c| c.good.is_some());
        println!("--- {} min, offers {}", i * 10, open.clone().count());
        for p in &w.lanes.ports {
            let row: Vec<String> = (w.lanes.goods.iter().enumerate())
                .filter(|(g, _)| p.cap[*g] > 0)
                .map(|(g, name)| {
                    let k = w.lanes.port(&p.id).unwrap();
                    let (s, c) = (p.stock[g] as f64 / 1e3, p.cap[g] / 1000);
                    let m = if p.makes[g] { "+" } else { "" };
                    format!("{m}{name} {s:.0}/{c} {}", w.lanes.price(k, g))
                })
                .collect();
            println!("{:13} {}", p.id, row.join(" | "));
        }
        for c in open {
            println!(
                "   {} {} {} {}",
                c.id,
                c.title,
                c.load_pay + c.deliver_pay,
                c.status
            );
        }
    }
    println!("{:?}", w.lanes.goods);
    println!("{:#?}", w.lanes.ledger);
}
