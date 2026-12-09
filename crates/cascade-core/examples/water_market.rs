//! The wave upward: one membrane changes the water price of a settlement.
//!
//! Run: cargo run --release --example water_market

use cascade_core::{Fact, Label, Result, World, demo};

fn main() -> Result<()> {
    let farms = demo::SETTLEMENT_FARMS;
    let mut world = demo::settlement_world(42);
    println!("A settlement of {farms} moisture farms, a city core and ice haulers.");
    println!("Only the settlement passport is in memory.");
    show_market(&world)?;

    println!("\nZoom in: settlement > home farm > purifier A > brine unit > membrane.");
    world.reveal("home_farm/purifier_a/brine/membrane")?;
    show_farm(&world, "home_farm")?;

    println!("\nA player fits a 98% membrane and proves it on a test stand.");
    fit_membrane(&mut world, "home_farm/purifier_a")?;
    show_farm(&world, "home_farm")?;
    show_market(&world)?;

    println!("\nThe player sells the design. Every farm fits it in both purifiers.");
    for farm in demo::farm_keys(farms) {
        fit_membrane(&mut world, &format!("{farm}/purifier_a"))?;
        fit_membrane(&mut world, &format!("{farm}/purifier_b"))?;
        world.collapse(&farm)?;
    }
    show_market(&world)?;

    world.collapse_all()?;
    let before = world.passport("")?;
    for _ in 0..1_000 {
        world.reveal("home_farm/purifier_a/brine/membrane")?;
        world.collapse_all()?;
    }
    let same = world.passport("")? == before;
    println!("\n1 000 zooms in and out. Settlement passport unchanged: {same}.");
    world.check()?;
    println!("All invariants hold.");
    Ok(())
}

fn fit_membrane(world: &mut World, purifier: &str) -> Result<()> {
    let at = format!("{purifier}/brine/membrane");
    world.reveal(&at)?;
    world.apply(Fact::SetRating {
        at,
        name: "recovery_bp".into(),
        value: 9_800,
        label: Label::Measured,
    })
}

fn rating(world: &World, path: &str, name: &str) -> Result<i64> {
    Ok(world.passport(path)?.ratings[name].value)
}

fn show_market(world: &World) -> Result<()> {
    let price = rating(world, "", "water_price")?;
    println!(
        "  water: demand {} L/day, supply {} L/day, price {}.{:04} cr/L",
        rating(world, "", "water_demand_l_day")?,
        rating(world, "", "water_supply_l_day")?,
        price / 10_000,
        price % 10_000
    );
    Ok(())
}

fn show_farm(world: &World, farm: &str) -> Result<()> {
    let recovery = rating(world, &format!("{farm}/purifier_a"), "recovery_bp")?;
    println!(
        "  {farm}: purifier A recovers {}.{:02}% of its water, the farm buys {} L/day",
        recovery / 100,
        recovery % 100,
        rating(world, farm, "water_demand_l_day")?
    );
    Ok(())
}
