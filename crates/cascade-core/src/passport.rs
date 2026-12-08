use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::catalog::{Axis, Level};
use crate::rating::Ratings;
use crate::stock::Stock;

/// The signature of a thing for the level above: what it holds and what it
/// can do, with a label on every number.
///
/// This is the contract between the core and every view: the 2D simulation,
/// the 3D scene and, later, the servers. Its JSON Schema is in `schema/`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct Passport {
    /// Kind id in the catalog, for example "water_purifier".
    pub kind: String,
    /// Name for people, for example "Water purifier".
    pub name: String,
    /// Design (project) and version, for example "WP-1 v1".
    pub design: String,
    /// Cascade axis: things, places, or people and power.
    pub axis: Axis,
    /// Cascade level on that axis.
    pub level: Level,
    /// Conserved quantities inside the thing, all its parts included.
    pub stock: Stock,
    /// Rated properties, each with a unit and a label.
    pub ratings: Ratings,
}
