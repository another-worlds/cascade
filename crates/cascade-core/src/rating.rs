//! Ratings: what a thing can do, with a label on every number.

use std::collections::BTreeMap;

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// How far a number can be trusted. These are the three InfoSpace labels.
///
/// The order matters: `Vision < Estimate < Measured`. A number made from
/// other numbers is only as trusted as the weakest of them.
#[derive(
    Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, JsonSchema,
)]
#[serde(rename_all = "snake_case")]
pub enum Label {
    /// The author's word, not checked ("заявлено").
    Vision,
    /// Calculated by a model ("рассчитано").
    Estimate,
    /// Proven on a test stand ("испытано").
    Measured,
}

/// One rated property of a thing, for example its power draw.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct Rating {
    /// A whole number in `unit`.
    pub value: i64,
    /// For example "W", "L/day", "h", "L", "Wh", or "bp" (basis points: one
    /// hundredth of a percent, so 9300 bp is 93%).
    pub unit: String,
    /// How far the value can be trusted.
    pub label: Label,
}

/// Ratings by name, in a stable order.
pub type Ratings = BTreeMap<String, Rating>;
