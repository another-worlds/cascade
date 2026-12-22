//! The war for the roads: raiders, patrols, convoys and their fights.
use super::super::World;
use super::super::economy::Res;
use super::super::math::V3;
use super::Region;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

/// What a group is told to do.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum SquadOrder {
    /// Stay where they are and fight what they see.
    #[default]
    Hold,
    /// Along a line of district points at most at this speed (m/s), by their
    /// vehicle or on foot; then stay.
    Go(Vec<[f64; 2]>, f64),
    /// After the player until told otherwise.
    Chase,
    /// Out of the world when nobody looks.
    Leave,
}

/// What the other parts may know of a group.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct SquadView {
    pub pos: V3,
    pub alive: usize,
    /// Somebody of the group sees the player now.
    pub sees: bool,
    /// Metres to the player.
    pub dist: f64,
    /// The number of the group's vehicle in the fleet.
    pub car: Option<usize>,
}

#[derive(Clone, Debug, Default)]
pub struct Squads {}

impl Squads {
    pub fn new(_seed: u64, _r: &Region) -> Squads {
        Squads::default()
    }
}

/// The part's own data for the page (`region().squads`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    /// Bring a group of `n` armed people into the world at a district point:
    /// `side` is `garrison` or `rust`, `car` the kind of vehicle they ride
    /// in, or "" on foot. The group's id. It fights only who its side fights;
    /// `hostile`: it fights the player from the start.
    pub(crate) fn squad_spawn(
        &mut self,
        _side: &str,
        _car: &str,
        _n: usize,
        _at: [f64; 2],
        _yaw: f64,
        _hostile: bool,
    ) -> String {
        String::new()
    }

    pub(crate) fn squad_order(&mut self, _id: &str, _order: SquadOrder) {}

    /// Does the group fight the player (true), or hold its fire?
    pub(crate) fn squad_hostile(&mut self, _id: &str, _on: bool) {}

    pub(crate) fn squad_view(&self, _id: &str) -> Option<SquadView> {
        None
    }

    /// The person of a group that a ray meets first: (metres,
    /// `squad:<group>/<member>`).
    pub(crate) fn squads_ray(
        &self,
        _o: V3,
        _d: V3,
        _max: f64,
        _skip: &str,
    ) -> Option<(f64, String)> {
        None
    }

    pub(crate) fn squads_hit(&mut self, _target: &str, _dmg: i64, _at: V3, _by: &str) {}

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
