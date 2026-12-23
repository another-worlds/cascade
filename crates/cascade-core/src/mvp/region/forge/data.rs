//! The bench's data (`data/mvp-forge.json`), typed; the whole file goes to
//! the page as it is ([`ForgeData::raw`]).
use super::super::super::math::V3;
use super::super::nodes::NodesData;
use serde::Deserialize;
use serde_json::Value;
use std::collections::BTreeMap;

pub const FORGE_JSON: &str = include_str!("../../../../data/mvp-forge.json");

/// Material of a part: grams of a good; `s` the machine's seconds, `price`
/// the shelf's price at the base price of the good.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Mat {
    pub good: String,
    pub g: i64,
    pub s: f64,
    pub price: i64,
}

/// A fastener: a latch, a screw, a quarter turn; held `s` seconds.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct FixDef {
    pub k: String,
    pub at: V3,
    pub s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PartDef {
    pub slot: String,
    pub name: String,
    pub short: String,
    pub g: i64,
    pub shape: String,
    /// The slots that must be fastened before it.
    pub needs: Vec<String>,
    pub make: Option<Mat>,
    pub ready: Option<Mat>,
    pub fix: Vec<FixDef>,
    pub set: BTreeMap<String, f64>,
    pub add: BTreeMap<String, f64>,
    pub mul: BTreeMap<String, f64>,
    /// What a quality above 500 changes: a share at 1000.
    pub quality: BTreeMap<String, f64>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SlotDef {
    pub slot: String,
    pub name: String,
    /// Part ids; an empty one means the slot may stay empty.
    pub opts: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct WeaponDef {
    pub name: String,
    pub thing: String,
    pub base: BTreeMap<String, f64>,
    pub slots: Vec<SlotDef>,
    pub factory: BTreeMap<String, String>,
    pub start: BTreeMap<String, String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ModuleDef {
    pub name: String,
    pub short: String,
    /// `suit`, `car` or `ship`.
    pub target: String,
    pub slot: String,
    pub text: String,
    /// What it changes: a share at the shop's quality (0.15 is +15 %).
    pub effect: BTreeMap<String, f64>,
    /// The same with a crystal on the board, and what that costs elsewhere.
    pub boost: BTreeMap<String, f64>,
    pub cost: BTreeMap<String, f64>,
    pub a: f64,
    pub parts: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct GaugeDef {
    pub name: String,
    pub unit: String,
    pub norm: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CauseDef {
    pub id: String,
    pub name: String,
    pub a: i64,
    pub b: i64,
    pub symptom: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct UnitDef {
    pub id: String,
    pub name: String,
    pub price: i64,
    pub s: f64,
    /// Turns of its lock before it comes out.
    pub bolts: usize,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct MachineDef {
    pub name: String,
    pub a: GaugeDef,
    pub b: GaugeDef,
    pub causes: Vec<CauseDef>,
    pub units: Vec<UnitDef>,
    /// The price of the whole unit.
    pub swap: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RepairNums {
    /// Below this health a part shows its trouble.
    pub from: i64,
    pub test_s: f64,
    pub patch_s: f64,
    pub patch_to: i64,
    /// Spare units in a vehicle's own kit, by its kind.
    pub kit: BTreeMap<String, i64>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct StockDef {
    pub name: String,
    pub g: i64,
    /// How many times a piece costs more than its weight in a crate.
    pub retail: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct JobDef {
    pub id: String,
    pub title: String,
    pub text: String,
    pub pay: i64,
    /// `repair`, `module` or `weapon` (a customer's one that does not fire).
    pub kind: String,
    pub module: String,
    pub min_q: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SnapDef {
    pub m: f64,
    pub deg: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct HandDef {
    /// The most quality that good hands add.
    pub max: i64,
    /// A fastener released from this share of its time on is a fine one.
    pub fine_from: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ArmDef {
    pub fee: i64,
    pub s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct TargetDef {
    pub id: String,
    pub name: String,
    pub c: V3,
    /// Which way its face looks along the place's x: −1 or 1.
    pub nx: f64,
    pub r: f64,
    pub need: usize,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ForgeData {
    pub place: String,
    pub node: String,
    pub spot: String,
    pub stand: String,
    pub range: String,
    /// The stand of the open range.
    pub lane: String,
    pub reach: f64,
    pub snap: SnapDef,
    pub hand: HandDef,
    pub arm: ArmDef,
    pub stand_s: f64,
    /// Every target of the works: in the hall and on the open ground.
    pub targets: Vec<TargetDef>,
    pub stock: BTreeMap<String, StockDef>,
    pub weapons: BTreeMap<String, WeaponDef>,
    pub parts: BTreeMap<String, PartDef>,
    pub modules: BTreeMap<String, ModuleDef>,
    pub machines: BTreeMap<String, MachineDef>,
    pub repair: RepairNums,
    pub jobs: Vec<JobDef>,
    /// How every machine opens and where it sits (`mvp-nodes.json`).
    #[serde(skip)]
    pub nodes: NodesData,
    #[serde(skip)]
    pub raw: Value,
}

impl ForgeData {
    pub fn load() -> ForgeData {
        let raw: Value = serde_json::from_str(FORGE_JSON).expect("data/mvp-forge.json parses");
        let mut d: ForgeData = serde_json::from_value(raw.clone()).expect("mvp-forge.json types");
        d.raw = raw;
        d.nodes = NodesData::load();
        d
    }
}
