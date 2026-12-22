//! The trade network: stocks, production lines, prices, trucks on the roads.
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Net {}

impl Net {
    pub fn new(_seed: u64, _r: &Region) -> Net {
        Net::default()
    }
}

impl World {
    pub(crate) fn net_tick(&mut self, _dt: f64) {}

    pub(crate) fn net_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn net_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn net_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
