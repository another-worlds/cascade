//! Ground vehicles: driving, damage, energy and cargo cells.
use super::super::World;
use super::super::economy::Res;
use super::super::places::Places;
use super::super::terrain::Terrain;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["rover", "truck", "apc"];
/// Numbers of one vehicle in [`World::vehicles_array`].
pub const STRIDE: usize = 24;

#[derive(Clone, Debug, Default)]
pub struct Fleet {}

impl Fleet {
    pub fn new(_r: &Region, _places: &Places, _terrain: &Terrain) -> Fleet {
        Fleet::default()
    }
}

impl World {
    pub(crate) fn vehicle_tick(&mut self, _dt: f64) {}

    pub(crate) fn vehicle_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn vehicle_json(&self) -> Value {
        json!([])
    }

    /// The fixed part of the fleet for the page.
    pub(crate) fn fleet_json(&self) -> Value {
        json!([])
    }

    pub(crate) fn vehicle_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }

    /// Every vehicle as [`STRIDE`] numbers (layout in `cascade_web::MvpWorld`).
    pub fn vehicles_array(&self) -> Vec<f64> {
        Vec::new()
    }

    /// The driver's input: throttle −1..1, steer −1..1 (+ right), brake 0..1,
    /// boost 0 or 1, turret yaw and pitch (radians, for the gunner).
    pub fn drive(&mut self, _input: &[f64]) {}
}
