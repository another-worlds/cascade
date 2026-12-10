//! Checkpoint 3.5: time and haulage. One better membrane gives a small,
//! late tick in the water price; the whole settlement moves it more, and
//! then the haulers and the city office answer.
//!
//! `cargo run --release --example water_time`

use cascade_core::economy::{Economy, Params, TICKS_PER_DAY};
use cascade_core::{Fact, Label, World, demo};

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

fn line(economy: &Economy) {
    let t = economy.tick();
    println!(
        "day {:>2} {:02}:00  price {:>5}  clearing {:>5}  ordered {:>6} L/day  delivered {:>6} L/day  trips {:>2}  on the road {:>6} L",
        t / TICKS_PER_DAY,
        t % TICKS_PER_DAY,
        economy.price(),
        economy.clearing(),
        economy.ordered_l_day(),
        economy.delivered_l_day(),
        economy.trips_per_day(),
        economy.on_road_l()
    );
}

fn main() {
    let mut world = demo::settlement_world(42);
    let mut economy = Economy::new(&mut world, Params::demo()).unwrap();
    println!("A day with nothing new:");
    economy.run(&mut world, TICKS_PER_DAY).unwrap();
    line(&economy);

    println!("\nThe player fits a 98 % membrane in both purifiers of the home farm:");
    let before = economy.price();
    fit(&mut world, "home_farm");
    economy.mark("player");
    for _ in 0..3 * TICKS_PER_DAY / 6 {
        economy.run(&mut world, 6).unwrap();
        line(&economy);
    }
    println!("price {} -> {}", before, economy.price());

    println!("\nThe neighbours buy the design, 10 farms a day:");
    let farms = demo::farm_keys(demo::SETTLEMENT_FARMS);
    let mut next = 1;
    for _day in 0..20 {
        for farm in farms.iter().skip(next).take(10) {
            fit(&mut world, farm);
        }
        next += 10;
        economy.run(&mut world, TICKS_PER_DAY).unwrap();
        line(&economy);
    }
    for event in economy.events() {
        println!("t={:>4} {:>8}: {}", event.tick, event.who, event.text);
    }
    world.check().unwrap();
}
