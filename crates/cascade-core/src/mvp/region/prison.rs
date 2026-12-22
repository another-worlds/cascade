//! The prison «Тишина»: the intake, the sentence that work shortens, the old
//! tunnel out, and the stash of «Ржавые» where a record is erased.
use super::super::World;
use super::super::economy::Res;
use super::super::math::V3;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this story: `start` is the law's (a crime that
/// is about to be seen), the others are the prison's.
pub const STAGES: &[&str] = &["start", "cell", "tunnel", "yard"];

#[derive(Clone, Debug, Default)]
pub struct Prison {}

impl Prison {
    pub fn new(_seed: u64, _r: &Region, _places: &super::super::places::Places) -> Prison {
        Prison::default()
    }
}

/// The part's own data for the page (`region().prison`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    /// The law hands the player over at the prison's gate with a sentence,
    /// seconds.
    pub(crate) fn prison_begin(&mut self, _sentence_s: i64) {}

    /// Work in the prison takes seconds off the sentence.
    pub(crate) fn prison_merit(&mut self, _seconds: i64, _why: &str) {}

    /// Is the player a prisoner now?
    pub(crate) fn prison_holds(&self) -> bool {
        false
    }

    /// The bed a prisoner wakes in after a death: (place, spot).
    pub(crate) fn prison_wake(&self) -> Option<(String, String)> {
        None
    }

    /// The guard that a ray meets first: (metres, `guard:<id>`).
    pub(crate) fn prison_ray(&self, _o: V3, _d: V3, _max: f64) -> Option<(f64, String)> {
        None
    }

    pub(crate) fn prison_hit(&mut self, _target: &str, _dmg: i64, _at: V3, _by: &str) {}

    pub(crate) fn prison_tick(&mut self, _dt: f64) {}

    pub(crate) fn prison_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn prison_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn prison_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
