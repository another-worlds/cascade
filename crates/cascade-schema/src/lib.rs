//! The JSON contracts of the core, for views in other languages: the 2D
//! simulation, the 3D scene and, later, the servers.
//!
//! Run `cargo run -p cascade-schema` after a change to a contract type. A
//! test fails if the files in `schema/` are out of date.

use cascade_core::{Fact, Kind, Passport, demo};
use schemars::schema_for;
use serde_json::Value;

/// The generated files, as (path from the repository root, content).
pub fn files() -> Vec<(&'static str, String)> {
    let mut world = demo::farm_world(42);
    world.expand("").expect("the demo farm expands");
    let passport = world.passport("purifier_a").expect("purifier A exists");
    vec![
        ("schema/passport.schema.json", pretty(schema_for!(Passport))),
        ("schema/fact.schema.json", pretty(schema_for!(Fact))),
        ("schema/catalog.schema.json", pretty(schema_for!(Vec<Kind>))),
        (
            "schema/examples/water_purifier.passport.json",
            pretty(passport),
        ),
        ("schema/examples/demo.catalog.json", pretty(demo::kinds())),
    ]
}

fn pretty(value: impl serde::Serialize) -> String {
    let value: Value = serde_json::to_value(value).expect("contract types serialize");
    let mut text = serde_json::to_string_pretty(&value).expect("json is printable");
    text.push('\n');
    text
}
