//! Work shifts at the big machines: finding and mending what stopped the
//! pump at «Ледник», and sorting crates at «Перевал».
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Shift {}

impl Shift {
    pub fn new(_seed: u64, _r: &Region, _places: &super::super::places::Places) -> Shift {
        Shift::default()
    }
}

/// The part's own data for the page (`region().shift`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    pub(crate) fn shift_tick(&mut self, _dt: f64) {}

    pub(crate) fn shift_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn shift_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn shift_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
