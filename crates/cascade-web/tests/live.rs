//! «Ферма и рынок: время и перевозки» without a browser: the same calls as
//! the page.

use cascade_core::Label;
use cascade_web::Live;

const PURIFIER: &str = "home_farm/purifier_a";
const BRINE: &str = "home_farm/purifier_a/brine";
const MEMBRANE: &str = "home_farm/purifier_a/brine/membrane";

#[test]
fn the_player_takes_the_purifier_apart_and_the_price_ticks_late() {
    let mut live = Live::new(42).unwrap();
    live.step(2).unwrap();
    let before = live.state(0).unwrap().market.price;

    live.view(PURIFIER).unwrap();
    live.take_out(BRINE).unwrap();
    assert!(
        live.take_out(MEMBRANE).is_err(),
        "the membrane is inside the brine unit on the bench"
    );
    live.put_back(BRINE).unwrap();
    live.view(BRINE).unwrap();
    live.take_out(MEMBRANE).unwrap();
    // While a part is on the bench, the player stays inside the purifier.
    assert!(live.view("").is_err());
    live.swap_membrane(MEMBRANE).unwrap();
    live.test_part(MEMBRANE).unwrap();
    let mass = live.state(0).unwrap().bench[0].dry_g;
    assert!(mass > 0);
    live.put_back(MEMBRANE).unwrap();
    let view = live.view(MEMBRANE).unwrap();
    let membrane = &view.crumbs[4].passport.ratings["recovery_bp"];
    assert_eq!((membrane.value, membrane.label), (9_800, Label::Measured));

    // The market learns at the next order, and only a little.
    live.step(1).unwrap();
    assert_eq!(live.state(0).unwrap().market.price, before);
    live.step(48).unwrap();
    let state = live.state(0).unwrap();
    assert!(state.market.price < before);
    assert!((before - state.market.price) * 100 < before);
    assert!(state.events.iter().any(|e| e.who == "player"));
    live.view("").unwrap();
    live.sim().world().check().unwrap();
}

#[test]
fn selling_the_design_spreads_over_days() {
    let mut live = Live::new(7).unwrap();
    live.sell_design().unwrap();
    live.step(24 * 3).unwrap();
    let state = live.state(0).unwrap();
    assert_eq!(state.adopted, 30);
    live.step(24 * 12).unwrap();
    let state = live.state(24 * 10).unwrap();
    assert_eq!(
        state.adopted,
        state.farms - 1,
        "the home farm is the player's own"
    );
    assert!(state.route.trips_per_day < 12);
    assert!(state.history.iter().all(|s| s.tick >= 240));
    live.sim().world().check().unwrap();
}
