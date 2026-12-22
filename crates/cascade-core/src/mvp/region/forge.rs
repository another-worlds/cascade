//! The big bench: modules and weapons from parts, and deep repair.
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Forge {}

impl Forge {
    pub fn new(_seed: u64, _r: &Region, _places: &super::super::places::Places) -> Forge {
        Forge::default()
    }
}

/// The part's own data for the page (`region().forge`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    pub(crate) fn forge_tick(&mut self, _dt: f64) {}

    pub(crate) fn forge_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn forge_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn forge_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
