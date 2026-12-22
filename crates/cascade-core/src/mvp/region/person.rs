//! The person: things in hand, on the belt and in the pack, water and air.
use super::super::World;
use super::super::economy::Res;
use super::super::places::Places;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Person {}

impl Person {
    pub fn new(_seed: u64, _r: &Region, _places: &Places) -> Person {
        Person::default()
    }
}

impl World {
    pub(crate) fn person_tick(&mut self, _dt: f64) {}

    pub(crate) fn person_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn person_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn person_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }

    /// Where the person is this frame: eyes (system frame), mode (0 on foot,
    /// 1 in the pilot's seat, 2 in a vehicle, 3 sitting, 4 lying), running,
    /// crouching, aboard the ship.
    pub fn set_person(&mut self, _p: &[f64]) {}
}
