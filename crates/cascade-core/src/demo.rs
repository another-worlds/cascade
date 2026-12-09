//! A small moisture farm for examples, tests and first showings.
//!
//! The numbers are game estimates, except where a comment names a source.

use crate::catalog::{Kind, Level, RatingSource, RatingSpec, Share, Slot};
use crate::{Catalog, Stock, World};

/// Stock of the demo farm: 1.16 t of dry mass, 50 t of water, 10 kWh.
pub const FARM_STOCK: Stock = Stock::new(1_160_000, 50_000_000, 36_000_000);

/// The demo catalog.
pub fn catalog() -> Catalog {
    Catalog::new(kinds()).expect("the demo catalog is valid")
}

/// A world whose root is one moisture farm.
pub fn farm_world(seed: u64) -> World {
    World::new(catalog(), "moisture_farm", seed, FARM_STOCK).expect("the demo farm is valid")
}

/// Farms in the demo settlement, the player's farm included.
pub const SETTLEMENT_FARMS: usize = 120;

/// A world whose root is a settlement: the player's farm, other farms, the
/// city core and the ice haulers that supply water.
pub fn settlement_world(seed: u64) -> World {
    settlement_world_with(seed, SETTLEMENT_FARMS)
}

/// The same settlement with `farms` farms (at least 1).
pub fn settlement_world_with(seed: u64, farms: usize) -> World {
    let catalog = Catalog::new(settlement_kinds(farms)).expect("the demo settlement is valid");
    World::new(catalog, "settlement", seed, settlement_stock(farms))
        .expect("the demo settlement is valid")
}

/// Slot keys of the farms in a settlement: `home_farm`, then `farm_001`...
pub fn farm_keys(farms: usize) -> Vec<String> {
    let mut keys = vec!["home_farm".to_owned()];
    keys.extend((1..farms).map(|i| format!("farm_{i:03}")));
    keys
}

/// Stock of the demo settlement: each farm as in [`FARM_STOCK`], plus the
/// city core and the haulers.
pub fn settlement_stock(farms: usize) -> Stock {
    let farms = farms as i64;
    Stock::new(
        (farms * 1_160 + 500_000 + 200_000) * 1_000,
        (farms * 50_000 + 2_000_000 + 300_000) * 1_000,
        (farms * 10 + 5_000 + 20_000) * 3_600_000,
    )
}

/// The farm kinds plus a settlement with `farms` farms.
///
/// The settlement buys what its farms and its city core lose each day, and
/// the haulers bring a fixed supply. The water price follows demand over
/// supply: 0.40 credits per litre when they are equal.
pub fn settlement_kinds(farms: usize) -> Vec<Kind> {
    let farm_share = (1_160, 50_000, 10);
    let mut slots: Vec<Slot> = farm_keys(farms)
        .iter()
        .map(|key| slot(key, "moisture_farm", farm_share))
        .collect();
    slots.push(slot("city", "city_core", (500_000, 2_000_000, 5_000)));
    slots.push(slot("haulers", "ice_haulers", (200_000, 300_000, 20_000)));
    let mut kinds = kinds();
    kinds.push(parent(
        ("settlement", "Settlement", "ST-1 v1", Level::Settlement),
        slots,
        vec![
            derived("water_demand_l_day", "L/day", RatingSource::Sum),
            derived("water_supply_l_day", "L/day", from("haulers")),
            derived(
                "water_price",
                "cr/10kL",
                RatingSource::Ratio {
                    of: "water_demand_l_day".into(),
                    to: "water_supply_l_day".into(),
                    times: 4_000,
                },
            ),
        ],
    ));
    kinds.push(leaf(
        ("city_core", "City core", "CC-1 v1", Level::Object),
        vec![ranged("water_demand_l_day", "L/day", 4_000, 5_000)],
    ));
    kinds.push(leaf(
        ("ice_haulers", "Ice haulers", "IH-1 v1", Level::Company),
        vec![ranged("water_supply_l_day", "L/day", 11_500, 13_000)],
    ));
    kinds
}

/// The kinds of the demo: a farm, its water purifiers and their parts.
pub fn kinds() -> Vec<Kind> {
    use RatingSource::{Min, Sum};
    vec![
        parent(
            ("moisture_farm", "Moisture farm", "MF-1 v1", Level::Object),
            vec![
                slot("purifier_a", "water_purifier", (330, 20, 50)),
                slot("purifier_b", "water_purifier", (330, 20, 50)),
                slot("cistern", "cistern", (500, 960, 0)),
            ],
            vec![
                derived("recovery_bp", "bp", Min),
                derived("throughput_l_day", "L/day", Sum),
                derived("power_w", "W", Sum),
                derived("water_demand_l_day", "L/day", Sum),
            ],
        ),
        parent(
            ("water_purifier", "Water purifier", "WP-1 v1", Level::Module),
            vec![
                slot("tank", "tank", (150, 95, 0)),
                slot("brine", "brine_unit", (25, 5, 0)),
                slot("pump", "pump", (40, 0, 0)),
                slot("cell", "power_cell", (80, 0, 100)),
            ],
            vec![
                derived("recovery_bp", "bp", from("brine")),
                derived("throughput_l_day", "L/day", Min),
                derived("power_w", "W", Sum),
                // What the purifier does not return must be bought.
                derived(
                    "water_demand_l_day",
                    "L/day",
                    RatingSource::Lost {
                        of: "throughput_l_day".into(),
                        efficiency: "recovery_bp".into(),
                    },
                ),
            ],
        ),
        parent(
            ("brine_unit", "Brine unit", "BU-3 v2", Level::Component),
            vec![
                slot("membrane", "membrane", (5, 80, 0)),
                slot("fan", "fan", (8, 0, 0)),
                slot("heater", "heater", (12, 20, 0)),
            ],
            vec![
                derived("recovery_bp", "bp", from("membrane")),
                derived("throughput_l_day", "L/day", from("membrane")),
                derived("power_w", "W", Sum),
            ],
        ),
        // On the ISS, water recovery was 93-94%; with the Brine Processor
        // Assembly it reached 98% (NASA, 2023). A player who fits a better
        // membrane moves this number.
        leaf(
            ("membrane", "Membrane", "M-93 v1", Level::Part),
            vec![
                ranged("recovery_bp", "bp", 9_300, 9_400),
                ranged("throughput_l_day", "L/day", 400, 600),
                ranged("life_h", "h", 3_000, 5_000),
            ],
        ),
        leaf(
            ("fan", "Fan", "F-150 v1", Level::Part),
            vec![ranged("power_w", "W", 120, 180)],
        ),
        leaf(
            ("heater", "Heater", "H-800 v1", Level::Part),
            vec![ranged("power_w", "W", 700, 900)],
        ),
        leaf(
            ("tank", "Tank", "T-2000 v1", Level::Component),
            vec![ranged("capacity_l", "L", 1_800, 2_200)],
        ),
        leaf(
            ("pump", "Pump", "P-800 v1", Level::Component),
            vec![
                ranged("power_w", "W", 250, 350),
                ranged("throughput_l_day", "L/day", 600, 900),
            ],
        ),
        leaf(
            ("power_cell", "Power cell", "PC-5 v1", Level::Component),
            vec![ranged("capacity_wh", "Wh", 4_500, 5_500)],
        ),
        leaf(
            ("cistern", "Cistern", "C-50 v1", Level::Module),
            vec![ranged("capacity_l", "L", 45_000, 60_000)],
        ),
    ]
}

type Head = (&'static str, &'static str, &'static str, Level);

fn parent(head: Head, slots: Vec<Slot>, ratings: Vec<RatingSpec>) -> Kind {
    let (id, name, design, level) = head;
    Kind {
        id: id.into(),
        name: name.into(),
        design: design.into(),
        level,
        slots,
        ratings,
        jitter_permille: 100,
    }
}

fn leaf(head: Head, ratings: Vec<RatingSpec>) -> Kind {
    let (id, name, design, level) = head;
    Kind {
        id: id.into(),
        name: name.into(),
        design: design.into(),
        level,
        slots: Vec::new(),
        ratings,
        jitter_permille: 0,
    }
}

fn slot(key: &str, kind: &str, (dry, water, energy): (u64, u64, u64)) -> Slot {
    Slot {
        key: key.into(),
        kind: kind.into(),
        share: Share::new(dry, water, energy),
    }
}

fn ranged(name: &str, unit: &str, lo: i64, hi: i64) -> RatingSpec {
    derived(name, unit, RatingSource::Range { lo, hi })
}

fn derived(name: &str, unit: &str, source: RatingSource) -> RatingSpec {
    RatingSpec {
        name: name.into(),
        unit: unit.into(),
        source,
    }
}

fn from(slot: &str) -> RatingSource {
    RatingSource::From { slot: slot.into() }
}
