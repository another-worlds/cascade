//! Checkpoint 3.1: collapse and expand keep the world exact.
//!
//! - Dry mass, water and energy are conserved, always.
//! - 10 000 collapse and expand cycles change nothing.
//! - A refused fact leaves no trace.
//! - The world does not depend on what was expanded, or when.

use cascade_core::path::join;
use cascade_core::{Error, Fact, Label, Node, Quantity, Stock, World, demo, split_exact};
use proptest::prelude::*;

const WATER: Quantity = Quantity::Water;

/// The canonical form of a world: everything expanded.
fn canonical(world: &World) -> Node {
    let mut copy = world.clone();
    copy.expand_all().expect("expand all");
    copy.root().clone()
}

fn set_membrane(world: &mut World, value: i64) {
    world
        .apply(Fact::SetRating {
            at: "purifier_a/brine/membrane".into(),
            name: "recovery_bp".into(),
            value,
            label: Label::Measured,
        })
        .expect("set rating");
}

#[test]
fn the_same_seed_gives_the_same_world() {
    let a = canonical(&demo::farm_world(7));
    let b = canonical(&demo::farm_world(7));
    let c = canonical(&demo::farm_world(8));
    assert_eq!(a, b);
    assert_ne!(a, c);
}

#[test]
fn expand_then_collapse_changes_nothing() {
    let mut world = demo::farm_world(1);
    let before = world.root().clone();
    world.reveal("purifier_a/brine/membrane").unwrap();
    world.expand("purifier_b").unwrap();
    world.check().unwrap();
    world.collapse_all().unwrap();
    assert_eq!(world.root(), &before);
}

#[test]
fn a_part_change_moves_up_and_survives_folding() {
    let mut world = demo::farm_world(42);
    world.reveal("purifier_a/brine/membrane").unwrap();
    let before = world.passport("purifier_a").unwrap();
    set_membrane(&mut world, 9_800);
    let after = world.passport("purifier_a").unwrap();
    assert_ne!(before.ratings["recovery_bp"].value, 9_800);
    assert_eq!(after.ratings["recovery_bp"].value, 9_800);
    assert_eq!(after.ratings["recovery_bp"].label, Label::Measured);
    world.collapse_all().unwrap();
    world.reveal("purifier_a/brine").unwrap();
    assert_eq!(
        world.passport("purifier_a").unwrap().ratings["recovery_bp"].value,
        9_800
    );
}

#[test]
fn refused_facts_leave_no_trace() {
    let mut world = demo::farm_world(3);
    world.reveal("purifier_a/brine").unwrap();
    let before = world.clone();
    let too_much = Fact::Flow {
        at: "cistern".into(),
        delta: Stock::of(WATER, -1_000_000_000),
    };
    assert!(matches!(
        world.apply(too_much),
        Err(Error::Insufficient { .. })
    ));
    let no_battery = Fact::Flow {
        at: "purifier_a/brine".into(),
        delta: Stock::of(Quantity::Energy, 1_000),
    };
    assert!(matches!(
        world.apply(no_battery),
        Err(Error::CannotHold { .. })
    ));
    let not_a_leaf = Fact::SetRating {
        at: "purifier_a".into(),
        name: "power_w".into(),
        value: 1,
        label: Label::Vision,
    };
    assert!(matches!(world.apply(not_a_leaf), Err(Error::NotLeaf(_))));
    assert_eq!(world.root(), before.root());
    assert!(world.journal().is_empty());
}

#[test]
fn ten_thousand_cycles_keep_everything() {
    let mut world = demo::farm_world(42);
    world.reveal("purifier_a/brine/membrane").unwrap();
    set_membrane(&mut world, 9_800);
    world
        .apply(Fact::Transfer {
            from: "cistern".into(),
            to: "purifier_a/tank".into(),
            amount: Stock::of(WATER, 500_000),
        })
        .unwrap();
    world
        .apply(Fact::Flow {
            at: String::new(),
            delta: Stock::of(WATER, -3_000_000),
        })
        .unwrap();
    world.collapse_all().unwrap();
    let passport = world.passport("").unwrap();
    let full = canonical(&world);
    for cycle in 0..10_000u32 {
        world.expand("").unwrap();
        if cycle % 2 == 0 {
            world.expand("purifier_a").unwrap();
        }
        if cycle % 4 == 0 {
            world.expand("purifier_a/brine").unwrap();
        }
        if cycle % 3 == 0 {
            world.expand("purifier_b").unwrap();
        }
        world.collapse("").unwrap();
        assert_eq!(world.passport("").unwrap(), passport, "cycle {cycle}");
        if cycle % 500 == 0 {
            assert_eq!(canonical(&world), full, "cycle {cycle}");
        }
    }
    world.check().unwrap();
    assert_eq!(canonical(&world), full);
    let expected = demo::FARM_STOCK.checked_add(world.border()).unwrap();
    assert_eq!(world.root().stock, expected);
    assert_eq!(world.border(), Stock::of(WATER, -3_000_000));
}

#[test]
fn a_node_survives_json() {
    let mut world = demo::farm_world(5);
    world.reveal("purifier_b/brine/fan").unwrap();
    world
        .apply(Fact::Flow {
            at: "purifier_b".into(),
            delta: Stock::of(WATER, 1_234),
        })
        .unwrap();
    world.collapse_all().unwrap();
    let json = serde_json::to_string(world.root()).unwrap();
    let back: Node = serde_json::from_str(&json).unwrap();
    assert_eq!(&back, world.root());
}

/// What a test needs to know about one node in memory.
struct Seen {
    path: String,
    collapsed: bool,
    expanded: bool,
    leaf_ratings: Vec<String>,
}

fn visible(world: &World) -> Vec<Seen> {
    fn walk(node: &Node, path: String, out: &mut Vec<Seen>) {
        let leaf_ratings = if node.is_leaf() {
            node.ratings.keys().cloned().collect()
        } else {
            Vec::new()
        };
        out.push(Seen {
            path: path.clone(),
            collapsed: node.is_collapsed(),
            expanded: node.is_expanded(),
            leaf_ratings,
        });
        for child in node.children() {
            walk(child, join(&path, &child.key), out);
        }
    }
    let mut out = Vec::new();
    walk(world.root(), String::new(), &mut out);
    out
}

#[derive(Clone, Debug)]
enum Op {
    Expand(usize),
    Collapse(usize),
    Flow(usize, Quantity, i64),
    Transfer(usize, usize, Quantity, i64),
    Rate(usize, usize, i64, Label),
}

fn quantity() -> impl Strategy<Value = Quantity> {
    prop_oneof![
        Just(Quantity::Dry),
        Just(Quantity::Water),
        Just(Quantity::Energy)
    ]
}

fn label() -> impl Strategy<Value = Label> {
    prop_oneof![
        Just(Label::Vision),
        Just(Label::Estimate),
        Just(Label::Measured)
    ]
}

fn op() -> impl Strategy<Value = Op> {
    prop_oneof![
        3 => any::<usize>().prop_map(Op::Expand),
        2 => any::<usize>().prop_map(Op::Collapse),
        3 => (any::<usize>(), quantity(), -3_000_000i64..3_000_000)
            .prop_map(|(at, q, n)| Op::Flow(at, q, n)),
        3 => (any::<usize>(), any::<usize>(), quantity(), 0i64..3_000_000)
            .prop_map(|(a, b, q, n)| Op::Transfer(a, b, q, n)),
        1 => (any::<usize>(), any::<usize>(), 0i64..10_000, label())
            .prop_map(|(at, r, v, l)| Op::Rate(at, r, v, l)),
    ]
}

fn pick<'a>(items: impl Iterator<Item = &'a Seen>, index: usize) -> Option<&'a Seen> {
    let items: Vec<&Seen> = items.collect();
    if items.is_empty() {
        None
    } else {
        Some(items[index % items.len()])
    }
}

/// Run one operation. `None` if there was nothing to run it on.
fn run(world: &mut World, op: &Op) -> Option<Result<(), Error>> {
    let seen = visible(world);
    Some(match op {
        Op::Expand(i) => world.expand(&pick(seen.iter().filter(|s| s.collapsed), *i)?.path),
        Op::Collapse(i) => world.collapse(&pick(seen.iter().filter(|s| s.expanded), *i)?.path),
        Op::Flow(i, q, n) => world.apply(Fact::Flow {
            at: pick(seen.iter(), *i)?.path.clone(),
            delta: Stock::of(*q, *n),
        }),
        Op::Transfer(a, b, q, n) => world.apply(Fact::Transfer {
            from: pick(seen.iter(), *a)?.path.clone(),
            to: pick(seen.iter(), *b)?.path.clone(),
            amount: Stock::of(*q, *n),
        }),
        Op::Rate(i, r, value, label) => {
            let leaf = pick(seen.iter().filter(|s| !s.leaf_ratings.is_empty()), *i)?;
            world.apply(Fact::SetRating {
                at: leaf.path.clone(),
                name: leaf.leaf_ratings[r % leaf.leaf_ratings.len()].clone(),
                value: *value,
                label: *label,
            })
        }
    })
}

/// Run a history, then check exactness, no trace of refused actions, and that
/// a replay that expands only what each fact needs gives the same world.
fn check_history(make: impl Fn(u64) -> World, seed: u64, ops: &[Op]) -> Result<(), TestCaseError> {
    let mut world = make(seed);
    for op in ops {
        let before = world.clone();
        if let Some(Err(_)) = run(&mut world, op) {
            prop_assert_eq!(world.root(), before.root());
            prop_assert_eq!(world.border(), before.border());
            prop_assert_eq!(world.journal().len(), before.journal().len());
        }
        if let Err(error) = world.check() {
            return Err(TestCaseError::fail(format!("{error} after {op:?}")));
        }
    }

    // Replay the accepted facts in a new world that expands only what each
    // fact needs to see.
    let mut fresh = make(seed);
    for fact in world.journal() {
        for path in fact.paths() {
            fresh.reveal(path).unwrap();
        }
        fresh.apply(fact.clone()).unwrap();
    }
    prop_assert_eq!(canonical(&fresh), canonical(&world));
    prop_assert_eq!(fresh.border(), world.border());

    // The whole world folds into one passport and back.
    world.collapse_all().unwrap();
    world.check().unwrap();
    prop_assert_eq!(canonical(&world), canonical(&fresh));
    Ok(())
}

proptest! {
    #![proptest_config(ProptestConfig { cases: 96, ..ProptestConfig::default() })]

    /// Any history keeps every quantity exact, a refused action leaves no
    /// trace, and the world does not depend on what was expanded when.
    #[test]
    fn any_history_is_exact_and_independent_of_expansion(
        seed in any::<u64>(),
        ops in prop::collection::vec(op(), 1..80),
    ) {
        check_history(demo::farm_world, seed, &ops)?;
    }

    /// The same in a small settlement, where ratings also feed a market.
    #[test]
    fn any_history_in_a_settlement_is_exact(
        seed in any::<u64>(),
        ops in prop::collection::vec(op(), 1..60),
    ) {
        check_history(|seed| demo::settlement_world_with(seed, 3), seed, &ops)?;
    }

    /// Splits add up exactly, and no part exceeds the ceiling of its share.
    #[test]
    fn splits_are_exact(
        total in 0u64..1_000_000_000_000,
        weights in prop::collection::vec(0u64..1_000_000, 1..12),
    ) {
        let weight_sum: u128 = weights.iter().map(|&w| u128::from(w)).sum();
        match split_exact(total, &weights) {
            None => prop_assert!(total > 0 && weight_sum == 0),
            Some(parts) => {
                prop_assert_eq!(parts.iter().sum::<u64>(), total);
                for (part, weight) in parts.iter().zip(&weights) {
                    if *weight == 0 {
                        prop_assert_eq!(*part, 0);
                    } else {
                        let ceiling = (u128::from(total) * u128::from(*weight)).div_ceil(weight_sum);
                        prop_assert!(u128::from(*part) <= ceiling);
                    }
                }
            }
        }
    }

    /// Taking in proportion to holdings never takes more than a holder has.
    #[test]
    fn taking_never_overdraws(
        held in prop::collection::vec(0u64..1_000_000, 1..12),
        per_mille in 0u64..=1000,
    ) {
        let sum: u64 = held.iter().sum();
        let take = sum / 1000 * per_mille + sum % 1000 * per_mille / 1000;
        let parts = split_exact(take, &held).expect("holdings cover the amount");
        for (part, holding) in parts.iter().zip(&held) {
            prop_assert!(part <= holding);
        }
    }
}
