//! A short tour: a moisture farm, one change by a player, and 10 000 folds.
//!
//! Run: cargo run --example water_farm

use cascade_core::{Fact, Label, Passport, Quantity, Result, Stock, World, demo};

fn main() -> Result<()> {
    let mut world = demo::farm_world(42);
    println!("A moisture farm, seed 42. Only the farm passport is in memory.");
    show(&world, "")?;

    println!("\nZoom in: farm > purifier A > brine unit > membrane.");
    world.reveal("purifier_a/brine/membrane")?;
    show(&world, "purifier_a")?;
    show(&world, "purifier_a/brine/membrane")?;

    println!("\nA player fits a better membrane and proves it on a test stand.");
    world.apply(Fact::SetRating {
        at: "purifier_a/brine/membrane".into(),
        name: "recovery_bp".into(),
        value: 9_800,
        label: Label::Measured,
    })?;
    show(&world, "purifier_a")?;

    println!(
        "\nThe farm moves 500 L from the cistern into purifier A and sells 3000 L to the city."
    );
    world.apply(Fact::Transfer {
        from: "cistern".into(),
        to: "purifier_a/tank".into(),
        amount: Stock::of(Quantity::Water, 500_000),
    })?;
    world.apply(Fact::Flow {
        at: String::new(),
        delta: Stock::of(Quantity::Water, -3_000_000),
    })?;
    show(&world, "")?;

    world.collapse_all()?;
    let before = world.passport("")?;
    for _ in 0..10_000 {
        world.expand_all()?;
        world.collapse_all()?;
    }
    let same = world.passport("")? == before;
    println!("\n10 000 full expand and collapse cycles. Farm passport unchanged: {same}.");

    world.reveal("purifier_a/brine/membrane")?;
    show(&world, "purifier_a/brine/membrane")?;
    world.check()?;
    println!("All invariants hold.");
    Ok(())
}

fn show(world: &World, path: &str) -> Result<()> {
    let passport = world.passport(path)?;
    let name = if path.is_empty() { "farm" } else { path };
    println!("  {name:<28} {}", describe(&passport));
    Ok(())
}

fn describe(passport: &Passport) -> String {
    let stock = passport.stock;
    let mut text = format!(
        "{} ({}): water {} L, dry mass {} kg, energy {:.1} kWh",
        passport.name,
        passport.design,
        stock.water_g / 1_000,
        stock.dry_g / 1_000,
        stock.energy_j as f64 / 3_600_000.0
    );
    if let Some(r) = passport.ratings.get("recovery_bp") {
        let label = format!("{:?}", r.label).to_lowercase();
        text += &format!(
            "; water recovery {}.{:02}% ({label})",
            r.value / 100,
            r.value % 100
        );
    }
    if let Some(r) = passport.ratings.get("power_w") {
        text += &format!("; power {} W", r.value);
    }
    text
}
