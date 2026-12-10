//! Checkpoint 3.5: time and haulage. A change reaches the price late and
//! small; many changes move it more; then the haulers and the city office
//! answer. Water on the road is real stock.

use cascade_core::economy::{Economy, HaulerGoal, Params, TICKS_PER_DAY};
use cascade_core::{Fact, Label, Quantity, World, demo};
use proptest::prelude::*;

const DAY: u64 = TICKS_PER_DAY;

fn fit(world: &mut World, farm: &str) {
    for purifier in ["purifier_a", "purifier_b"] {
        let at = format!("{farm}/{purifier}/brine/membrane");
        world.reveal(&at).unwrap();
        world
            .apply(Fact::SetRating {
                at,
                name: "recovery_bp".into(),
                value: 9_800,
                label: Label::Measured,
            })
            .unwrap();
    }
    world.collapse(farm).unwrap();
}

fn start(seed: u64) -> (World, Economy) {
    let mut world = demo::settlement_world(seed);
    let economy = Economy::new(&mut world, Params::demo()).unwrap();
    (world, economy)
}

/// Water in the world now, minus water at the start, must be what the
/// haulers loaded minus what the settlement used.
fn assert_water_balance(world: &World, economy: &Economy) {
    let totals = economy.totals();
    assert_eq!(
        world.root().stock.water_g - world.root().base.water_g,
        totals.loaded_g - totals.used_g,
        "water in the world"
    );
    assert_eq!(
        world.border().get(Quantity::Water),
        totals.loaded_g - totals.used_g
    );
    world.check().unwrap();
}

#[test]
fn nothing_new_keeps_the_price_steady() {
    let (mut world, mut economy) = start(42);
    let price = economy.price();
    economy.run(&mut world, 3 * DAY).unwrap();
    assert!(economy.history().all(|s| s.price == price));
    assert_eq!(economy.trips_per_day(), Params::demo().trips_per_day);
    assert!(economy.events().is_empty());
    world.check().unwrap();
}

#[test]
fn one_better_membrane_is_a_small_late_tick() {
    let (mut world, mut economy) = start(42);
    economy.run(&mut world, DAY).unwrap(); // midnight of day 1
    let before = economy.price();
    fit(&mut world, "home_farm");
    // The farms order at 06:00: until then the market does not know.
    economy.run(&mut world, Params::demo().order_hour).unwrap();
    assert_eq!(
        economy.price(),
        before,
        "the market learns at the next order"
    );
    economy.run(&mut world, 3 * DAY).unwrap();
    let after = economy.price();
    assert!(after < before, "{after} < {before}");
    // Small: less than 1 % of the price.
    assert!((before - after) * 100 < before, "{before} -> {after}");
    // Nobody changes their plans for one farm.
    assert!(economy.events().is_empty(), "{:?}", economy.events());
}

#[test]
fn the_settlement_moves_the_price_then_the_haulers_answer() {
    let (mut world, mut economy) = start(42);
    let before = economy.price();
    let farms = demo::farm_keys(demo::SETTLEMENT_FARMS);
    for chunk in farms.chunks(10) {
        for farm in chunk {
            fit(&mut world, farm);
        }
        economy.run(&mut world, DAY).unwrap();
    }
    let lowest = economy.history().map(|s| s.price).min().unwrap();
    assert!(
        lowest * 100 < before * 90,
        "{lowest} is not 10 % below {before}"
    );
    assert!(economy.trips_per_day() < Params::demo().trips_per_day);
    assert!(economy.events().iter().any(|e| e.who == "haulers"));

    // The cut reaches the depot only after the travel time.
    let first_cut = economy
        .events()
        .iter()
        .find(|e| e.who == "haulers")
        .unwrap()
        .tick;
    let delivered_at = |tick: u64| {
        economy
            .history()
            .find(|s| s.tick == tick)
            .unwrap()
            .delivered_l_day
    };
    let travel = Params::demo().travel_ticks;
    assert_eq!(delivered_at(first_cut + 1), delivered_at(first_cut));
    assert!(delivered_at(first_cut + travel + DAY) < delivered_at(first_cut));

    // Fewer trips pull the price back up, but not to where it was.
    economy.run(&mut world, 10 * DAY).unwrap();
    let late = economy.price();
    assert!(
        late > lowest && late < before,
        "{lowest} < {late} < {before}"
    );
    assert_eq!(economy.haulers(), HaulerGoal::Hold);
    assert_water_balance(&world, &economy);
}

#[test]
fn water_on_the_road_is_part_of_the_haulers_stock() {
    let (mut world, mut economy) = start(9);
    for _ in 0..2 * DAY {
        economy.step(&mut world).unwrap();
        let haulers = world.passport("haulers").unwrap().stock.water_g;
        assert!(economy.on_road_l() * 1_000 <= haulers);
        assert!(economy.road().all(|s| s.arrives > economy.tick() - 1));
    }
    assert!(economy.on_road_l() > 0);
    assert_water_balance(&world, &economy);
}

#[test]
fn folding_in_the_middle_changes_nothing() {
    let (mut a, mut economy_a) = start(5);
    let (mut b, mut economy_b) = start(5);
    for day in 0..6 {
        if day == 1 {
            fit(&mut a, "home_farm");
            fit(&mut b, "home_farm");
        }
        for _ in 0..DAY {
            economy_a.step(&mut a).unwrap();
            economy_b.step(&mut b).unwrap();
            b.collapse_all().unwrap();
        }
    }
    let ha: Vec<_> = economy_a.history().cloned().collect();
    let hb: Vec<_> = economy_b.history().cloned().collect();
    assert_eq!(ha, hb);
    b.expand("").unwrap();
    assert_eq!(a.passport("").unwrap(), b.passport("").unwrap());
    a.check().unwrap();
    b.check().unwrap();
}

#[derive(Clone, Debug)]
enum Op {
    Run(u64),
    Fit(usize),
    Fold,
}

fn op() -> impl Strategy<Value = Op> {
    prop_oneof![
        (1u64..40).prop_map(Op::Run),
        (0usize..3).prop_map(Op::Fit),
        Just(Op::Fold),
    ]
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(48))]

    /// Any history in a settlement of three farms: water stays exact, the
    /// road never holds more than the haulers, and folding never changes
    /// what happens.
    #[test]
    fn any_history_keeps_water_exact(seed in 0u64..1_000, ops in prop::collection::vec(op(), 1..12)) {
        let mut world = demo::settlement_world_with(seed, 3);
        let mut twin = world.clone();
        let mut economy = Economy::new(&mut world, Params::demo()).unwrap();
        let mut economy_twin = Economy::new(&mut twin, Params::demo()).unwrap();
        let start_water = world.root().base.water_g;
        let farms = demo::farm_keys(3);
        for op in &ops {
            match op {
                Op::Run(ticks) => {
                    economy.run(&mut world, *ticks).unwrap();
                    economy_twin.run(&mut twin, *ticks).unwrap();
                }
                Op::Fit(i) => {
                    fit(&mut world, &farms[*i]);
                    fit(&mut twin, &farms[*i]);
                }
                Op::Fold => world.collapse_all().unwrap(),
            }
            let totals = economy.totals();
            prop_assert_eq!(
                world.root().stock.water_g - start_water,
                totals.loaded_g - totals.used_g
            );
            world.check().unwrap();
        }
        world.expand_all().unwrap();
        let haulers = world.passport("haulers").unwrap().stock.water_g;
        prop_assert!(economy.on_road_l() * 1_000 <= haulers);
        let ha: Vec<_> = economy.history().cloned().collect();
        let hb: Vec<_> = economy_twin.history().cloned().collect();
        prop_assert_eq!(ha, hb);
    }
}
