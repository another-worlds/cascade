//! Law and reputation: crimes, witnesses, wanted levels, prison and escape.
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Law {}

impl Law {
    pub fn new(_r: &Region) -> Law {
        Law::default()
    }
}

impl World {
    pub(crate) fn law_tick(&mut self, _dt: f64) {}

    pub(crate) fn law_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn law_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn law_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
