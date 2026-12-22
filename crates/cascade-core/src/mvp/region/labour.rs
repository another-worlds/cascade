//! Work at the machines of the nodes: every step of the chain by hand.
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Labour {}

impl Labour {
    pub fn new(_seed: u64, _r: &Region, _places: &super::super::places::Places) -> Labour {
        Labour::default()
    }
}

/// The part's own data for the page (`region().labour`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    pub(crate) fn labour_tick(&mut self, _dt: f64) {}

    pub(crate) fn labour_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn labour_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn labour_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
