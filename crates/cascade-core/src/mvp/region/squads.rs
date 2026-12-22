//! The war for the roads: raiders, patrols, convoys and their fights.
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Squads {}

impl Squads {
    pub fn new(_seed: u64, _r: &Region) -> Squads {
        Squads::default()
    }
}

impl World {
    pub(crate) fn squads_tick(&mut self, _dt: f64) {}

    pub(crate) fn squads_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn squads_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn squads_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
