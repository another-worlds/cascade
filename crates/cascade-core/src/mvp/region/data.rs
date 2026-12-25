//! The district's data (`data/mvp-region.json`), typed. Every field has a
//! default, so a richer file still parses; the whole file goes to the page as
//! it is ([`RegionData::raw`]).
use super::super::math::V3;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;

/// The district data compiled into the core.
pub const REGION_JSON: &str = include_str!("../../../data/mvp-region.json");

/// A good: 1 unit is a 1 SCU crate of `unit_kg` kilograms.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Good {
    pub name: String,
    pub short: String,
    pub unit_kg: i64,
    /// The base price of a unit, credits.
    pub base: i64,
    /// `raw`, `made` or `need`.
    pub class: String,
    /// The container it travels in (`region/tare.rs`).
    pub pack: String,
    pub color: String,
}

/// A production line of a node: a batch takes `in` units, gives `out` units.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct RecipeDef {
    pub id: String,
    pub name: String,
    #[serde(rename = "in")]
    pub input: BTreeMap<String, f64>,
    #[serde(rename = "out")]
    pub output: BTreeMap<String, f64>,
    /// Batches a minute at full power.
    pub per_min: f64,
    /// The machine the line needs (a broken one stops it), if it is a thing
    /// the player can repair.
    pub machine: Option<String>,
}

/// A node of the trade network.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct NodeDef {
    pub id: String,
    pub place: String,
    pub name: String,
    pub short: String,
    pub kind: String,
    pub org: String,
    pub people: i64,
    /// Centre, metres in the settlement's frame (x east, z south).
    pub pos: [f64; 2],
    pub yaw: f64,
    /// Where the road enters the node.
    pub gate: [f64; 2],
    pub flat: f64,
    pub text: String,
    /// Not on the map until the player learns of it.
    pub hidden: bool,
    /// Held by pirates at the start: makes nothing.
    pub captured: bool,
    pub cap: BTreeMap<String, f64>,
    pub start: BTreeMap<String, f64>,
    /// Units a minute that the people use.
    pub uses: BTreeMap<String, f64>,
    /// Units a minute that leave the district through its port.
    pub ships: BTreeMap<String, f64>,
    pub recipes: Vec<RecipeDef>,
}

/// A place of the district that is not a node of trade.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct SubPlaceDef {
    pub id: String,
    pub node: String,
    pub name: String,
    pub short: String,
    pub pos: [f64; 2],
    pub yaw: f64,
    pub gate: Option<[f64; 2]>,
    pub flat: f64,
    /// Not on the map until the player learns of it.
    pub hidden: bool,
}

/// A road between two nodes, by its control points.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct RoadDef {
    pub id: String,
    pub name: String,
    pub a: String,
    pub b: String,
    /// `main`, `side` or `track`.
    pub class: String,
    pub width: f64,
    /// 0 quiet … 3 raided.
    pub danger: i64,
    pub hidden: bool,
    pub pts: Vec<[f64; 2]>,
}

/// A place on a road where the raiders wait.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct AmbushDef {
    pub id: String,
    pub name: String,
    pub road: String,
    pub pos: [f64; 2],
    pub side: [f64; 2],
}

/// Traffic of the network.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct TrafficDef {
    pub trucks: usize,
    /// How many of them are water tankers (the first ones).
    pub tankers: usize,
    pub truck_units: i64,
    pub speed: f64,
    pub load_s_per_unit: f64,
    pub patrols: usize,
    pub raid_every_s: f64,
    pub raid_first_s: f64,
}

/// A seat of a vehicle: the eyes and where the feet land beside it.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct SeatDef {
    pub id: String,
    pub eye: V3,
    pub exit: V3,
}

/// A vehicle's turret.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct TurretDef {
    pub pivot: V3,
    /// Barrel length, metres.
    pub muzzle: f64,
    pub damage: i64,
    /// Shots a second.
    pub rate: f64,
    pub range: f64,
    pub speed: f64,
    pub heat: f64,
}

/// A kind of ground vehicle. Local axes: −z forward, y 0 at the wheels.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct VehicleDef {
    pub name: String,
    pub short: String,
    pub class: String,
    pub mass: f64,
    pub len: f64,
    pub wid: f64,
    pub hei: f64,
    /// Top speed on a road and off it, m/s.
    pub road: f64,
    pub off: f64,
    pub accel: f64,
    pub brake: f64,
    /// Largest steering angle, degrees.
    pub steer: f64,
    /// Sideways grip, m/s².
    pub grip: f64,
    /// Battery, percent points, and kilometres on a full one.
    pub energy: f64,
    pub km: f64,
    pub hull: i64,
    pub armour: i64,
    pub price: i64,
    pub rent: i64,
    /// Wheel centres [x, z].
    pub wheels: Vec<[f64; 2]>,
    pub radius: f64,
    /// How many of the first wheels steer.
    pub steered: usize,
    pub seats: Vec<SeatDef>,
    /// Centres of the 1 SCU cargo cells.
    pub cells: Vec<V3>,
    pub turret: Option<TurretDef>,
}

/// A vehicle that stands at a spot at the start.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct ParkedDef {
    pub id: String,
    pub kind: String,
    pub place: String,
    pub spot: String,
    pub owner: String,
    pub livery: String,
}

/// A kind of hand-size thing.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct ThingDef {
    pub name: String,
    pub class: String,
    /// Litres.
    pub vol: f64,
    /// Grams, empty.
    pub g: i64,
    /// Millilitres it holds.
    pub ml: i64,
    /// Litres a bag or a box holds.
    pub cap: f64,
    /// Its longest side, centimetres.
    pub cm: i64,
    /// Its longest side folded, centimetres; 0: it does not fold (gunkit.rs).
    pub fold_cm: i64,
    /// The longest thing that goes into this bag or box, centimetres.
    pub cap_cm: i64,
    /// The classes of things that this bag or box takes; none named: any.
    pub only: Vec<String>,
    pub price: i64,
    /// `belt`, `pack`, `sling`, `hip`, `back` or `hands`.
    pub slot: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct OrgDef {
    pub name: String,
    pub short: String,
    pub color: String,
    pub start: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct RankDef {
    pub from: i64,
    pub name: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct NeedsDef {
    /// Minutes from full to dry at a walk; `thirst_run` times faster running.
    pub thirst_min: f64,
    pub thirst_run: f64,
    /// Minutes of air in the suit.
    pub suit_air_min: f64,
    pub sip_ml: i64,
    pub ml_per_point: i64,
}

/// The whole file.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RegionData {
    pub goods: BTreeMap<String, Good>,
    pub nodes: Vec<NodeDef>,
    pub subplaces: Vec<SubPlaceDef>,
    pub roads: Vec<RoadDef>,
    pub ambushes: Vec<AmbushDef>,
    pub traffic: TrafficDef,
    pub vehicles: BTreeMap<String, VehicleDef>,
    pub parked: Vec<ParkedDef>,
    pub things: BTreeMap<String, ThingDef>,
    pub orgs: BTreeMap<String, OrgDef>,
    pub ranks: Vec<RankDef>,
    pub needs: NeedsDef,
    #[serde(skip)]
    pub raw: Value,
}

impl RegionData {
    /// The compiled file, with the kinds of things that the shops brought
    /// (`data/mvp-shops.json`, `region/shops.rs`).
    pub fn load() -> RegionData {
        let mut raw: Value =
            serde_json::from_str(REGION_JSON).expect("data/mvp-region.json parses");
        if let (Some(all), Some(more)) = (
            raw["things"].as_object_mut(),
            super::shops::things().as_object(),
        ) {
            all.extend(more.iter().map(|(k, v)| (k.clone(), v.clone())));
        }
        RegionData::typed(raw).expect("data/mvp-region.json has its types")
    }

    pub fn parse(text: &str) -> Result<RegionData, serde_json::Error> {
        RegionData::typed(serde_json::from_str(text)?)
    }

    fn typed(raw: Value) -> Result<RegionData, serde_json::Error> {
        let mut d: RegionData = serde_json::from_value(raw.clone())?;
        d.raw = raw;
        Ok(d)
    }

    pub fn node(&self, id: &str) -> Option<&NodeDef> {
        self.nodes.iter().find(|n| n.id == id)
    }
}
