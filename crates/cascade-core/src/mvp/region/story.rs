//! The stories: steps the wristband shows, moved by facts of the world.
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Story {}

impl Story {
    pub fn new(_r: &Region) -> Story {
        Story::default()
    }
}

impl World {
    pub(crate) fn story_tick(&mut self, _dt: f64) {}

    pub(crate) fn story_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn story_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn story_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
