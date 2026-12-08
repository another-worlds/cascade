use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::rating::Label;
use crate::stock::Stock;

/// One change in the world. Every accepted fact goes into the journal.
///
/// Paths address nodes from the root, for example
/// "purifier_a/brine/membrane". The empty path is the root.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "fact", rename_all = "snake_case")]
pub enum Fact {
    /// Stock crosses the world border at node `at`: an import if positive,
    /// an export if negative. Example: the farm sells water to the city.
    Flow { at: String, delta: Stock },
    /// Stock moves between two nodes inside the world. No field of `amount`
    /// may be negative.
    Transfer {
        from: String,
        to: String,
        amount: Stock,
    },
    /// A leaf gets a new rating, for example after a part swap or a test.
    SetRating {
        at: String,
        name: String,
        value: i64,
        label: Label,
    },
}

impl Fact {
    /// Paths of the nodes that this fact touches.
    pub fn paths(&self) -> Vec<&str> {
        match self {
            Fact::Flow { at, .. } | Fact::SetRating { at, .. } => vec![at.as_str()],
            Fact::Transfer { from, to, .. } => vec![from.as_str(), to.as_str()],
        }
    }
}
