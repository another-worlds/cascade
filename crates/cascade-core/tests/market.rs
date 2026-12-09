//! Checkpoint 3.2: the wave upward. A better membrane on one farm lowers the
//! water that the farm buys, then the demand of the settlement, then the
//! water price.

use cascade_core::{Catalog, Error, Fact, Label, Quantity, Stock, World, demo};

fn rating(world: &World, path: &str, name: &str) -> i64 {
    world.passport(path).unwrap().ratings[name].value
}

/// Fit a 98% membrane, proven on a test stand, in the purifier at `purifier`.
fn fit_membrane(world: &mut World, purifier: &str) {
    let at = format!("{purifier}/brine/membrane");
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

#[test]
fn a_better_membrane_lowers_the_water_price() {
    let mut world = demo::settlement_world(42);
    let price_before = rating(&world, "", "water_price");
    world.reveal("home_farm").unwrap();
    let demand_before = rating(&world, "home_farm", "water_demand_l_day");

    fit_membrane(&mut world, "home_farm/purifier_a");
    let demand_after = rating(&world, "home_farm", "water_demand_l_day");
    let price_after = rating(&world, "", "water_price");
    assert!(
        demand_after < demand_before,
        "{demand_after} < {demand_before}"
    );
    assert!(price_after < price_before, "{price_after} < {price_before}");
    let recovery = &world.passport("home_farm/purifier_a").unwrap().ratings["recovery_bp"];
    assert_eq!((recovery.value, recovery.label), (9_800, Label::Measured));

    // Folding keeps the wave.
    world.collapse_all().unwrap();
    assert_eq!(rating(&world, "", "water_price"), price_after);

    // Every farm of the settlement buys the design.
    for farm in demo::farm_keys(demo::SETTLEMENT_FARMS) {
        fit_membrane(&mut world, &format!("{farm}/purifier_a"));
        fit_membrane(&mut world, &format!("{farm}/purifier_b"));
        world.collapse(&farm).unwrap();
    }
    let price_everywhere = rating(&world, "", "water_price");
    assert!(
        price_everywhere * 10 < price_before * 7,
        "{price_everywhere} is not 30% below {price_before}"
    );
    world.check().unwrap();
}

#[test]
fn a_changed_part_shows_on_the_way_up_and_survives_folding() {
    let mut world = demo::settlement_world_with(5, 2);
    world.reveal("home_farm/purifier_a/brine/membrane").unwrap();
    assert!(!world.root().is_changed(world.catalog()).unwrap());

    fit_membrane(&mut world, "home_farm/purifier_a");
    let changed = |world: &World, path: &str| {
        let node = world.node(path).unwrap();
        node.is_changed(world.catalog()).unwrap()
    };
    for path in [
        "",
        "home_farm",
        "home_farm/purifier_a",
        "home_farm/purifier_a/brine",
        "home_farm/purifier_a/brine/membrane",
    ] {
        assert!(changed(&world, path), "`{path}` must show the change");
    }
    for path in [
        "farm_001",
        "city",
        "home_farm/purifier_b",
        "home_farm/purifier_a/brine/fan",
    ] {
        assert!(!changed(&world, path), "`{path}` was not touched");
    }
    world.collapse_all().unwrap();
    assert!(changed(&world, ""));
}

#[test]
fn the_settlement_folds_a_thousand_times() {
    let mut world = demo::settlement_world(7);
    fit_membrane(&mut world, "home_farm/purifier_a");
    world
        .apply(Fact::Flow {
            at: "home_farm".into(),
            delta: Stock::of(Quantity::Water, -2_000_000),
        })
        .unwrap();
    world.collapse_all().unwrap();
    let passport = world.passport("").unwrap();
    for cycle in 0..1_000 {
        world.reveal("home_farm/purifier_a/brine/membrane").unwrap();
        world.collapse_all().unwrap();
        assert_eq!(world.passport("").unwrap(), passport, "cycle {cycle}");
    }
    world.check().unwrap();
}

#[test]
fn a_formula_must_use_ratings_listed_before_it() {
    let mut kinds = demo::kinds();
    let purifier = kinds.iter_mut().find(|k| k.id == "water_purifier").unwrap();
    let formula = purifier.ratings.pop().unwrap();
    purifier.ratings.insert(0, formula);
    assert!(matches!(Catalog::new(kinds), Err(Error::InvalidCatalog(_))));
}

#[test]
fn zero_supply_is_refused_and_leaves_no_trace() {
    let mut world = demo::settlement_world_with(1, 2);
    world.expand("").unwrap();
    let before = world.root().clone();
    let result = world.apply(Fact::SetRating {
        at: "haulers".into(),
        name: "water_supply_l_day".into(),
        value: 0,
        label: Label::Measured,
    });
    assert!(matches!(result, Err(Error::DivideByZero { .. })));
    assert_eq!(world.root(), &before);
}
