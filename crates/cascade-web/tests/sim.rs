//! The demo «Ферма и рынок» without a browser: the same calls as the page.

use cascade_core::Label;
use cascade_web::{NEW_RECOVERY_BP, Sim};

const MEMBRANE: &str = "home_farm/purifier_a/brine/membrane";

#[test]
fn the_settlement_view_shows_every_farm_and_little_memory() {
    let mut sim = Sim::new(42);
    let view = sim.view("").unwrap();
    assert_eq!(view.children.len(), sim.farms().len() + 2);
    assert_eq!(view.crumbs.len(), 1);
    // 120 farms of 18 nodes, a city core, ice haulers and the settlement.
    assert_eq!(view.memory.total, 120 * 18 + 3);
    assert_eq!(view.memory.in_memory, 1 + 122);
    assert_eq!(view.memory.saved, 0);
    assert!(view.children.iter().all(|item| !item.changed));
}

#[test]
fn a_zoom_folds_everything_else() {
    let mut sim = Sim::new(42);
    sim.view("farm_017/purifier_b").unwrap();
    let view = sim.view(MEMBRANE).unwrap();
    let paths: Vec<&str> = view.crumbs.iter().map(|c| c.path.as_str()).collect();
    assert_eq!(
        paths,
        [
            "",
            "home_farm",
            "home_farm/purifier_a",
            "home_farm/purifier_a/brine",
            MEMBRANE
        ]
    );
    assert!(view.children.is_empty() && view.crumbs[4].leaf);
    // The settlement, its children, and the children on the way down.
    assert_eq!(view.memory.in_memory, 1 + 122 + 3 + 4 + 3);
}

#[test]
fn a_new_membrane_lowers_the_price_and_spreads() {
    let mut sim = Sim::new(42);
    let before = sim.market().unwrap();
    sim.fit_membrane(MEMBRANE).unwrap();
    let after = sim.market().unwrap();
    assert!(after.home_demand.value < before.home_demand.value);
    assert!(after.price.value < before.price.value);
    assert_eq!(after.adopted, 0, "purifier B still has the old membrane");

    let view = sim.view(MEMBRANE).unwrap();
    assert!(view.crumbs.iter().all(|c| c.changed));
    let membrane = &view.crumbs[4].passport.ratings["recovery_bp"];
    assert_eq!(
        (membrane.value, membrane.label),
        (NEW_RECOVERY_BP, Label::Measured)
    );
    // The folded farm keeps only the changed path: purifier A, its brine
    // unit and the membrane.
    let view = sim.view("").unwrap();
    assert!(view.children[0].changed && !view.children[1].changed);
    assert_eq!(view.memory.saved, 3);

    let farms = sim.farms().len();
    let mut next = 0;
    while next < farms {
        next = sim.adopt(next, 7).unwrap();
    }
    let everywhere = sim.market().unwrap();
    assert_eq!(everywhere.adopted, farms);
    assert!(everywhere.price.value * 10 < before.price.value * 7);
    let view = sim.view("").unwrap();
    // Each farm keeps two purifiers, two brine units and two membranes.
    assert_eq!(view.memory.saved, farms * 6);
    sim.world().check().unwrap();
}

#[test]
fn ten_thousand_folds_lose_nothing() {
    let mut sim = Sim::new(42);
    sim.fit_membrane(MEMBRANE).unwrap();
    sim.adopt(1, 30).unwrap();
    sim.begin_cycles().unwrap();
    let mut done = 0;
    while done < 10_000 {
        done = sim.cycles(250).unwrap();
    }
    let report = sim.end_cycles().unwrap();
    assert_eq!(report.cycles, 10_000);
    assert_eq!(report.nodes, 120 * 18 + 3);
    assert_eq!(report.differ, 0);
    assert!(report.identical && report.same_passport);
    assert_eq!(
        (report.lost_dry_g, report.lost_water_g, report.lost_energy_j),
        (0, 0, 0)
    );
}

#[test]
fn a_bad_call_is_refused_and_the_demo_goes_on() {
    let mut sim = Sim::new(3);
    assert!(sim.view("no_such_farm").is_err());
    assert!(sim.fit_membrane("home_farm/purifier_a").is_err());
    assert!(sim.cycles(1).is_err(), "no fold test is running");
    assert!(sim.end_cycles().is_err());
    assert_eq!(sim.view("home_farm").unwrap().children.len(), 3);
    sim.world().check().unwrap();
}
