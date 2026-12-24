//! The mechanisms of the units that are mended by hand (ADR 0093).
//!
//! Every kind of unit is a mechanism of its own in its own place on the
//! vehicle: a drawer on rails, a hub with an iris, a wing on a gas strut, a
//! breech, a drum, a collar, a rod with a sleeve. It is opened by its own
//! motions in their order and closed by the same ones backward. The data is
//! `data/mvp-nodes.json`; what is broken inside and what the two instruments
//! show is the table of `mvp-forge.json` (ADR 0066); the case itself and the
//! acts are in [`super::forge::repair`]. The page draws the mechanism and
//! leads the hand (`apps/mvp/src/region/nodes/`).
use super::super::World;
use super::super::economy::Res;
use super::super::math::{Quat, V3};
use super::data::VehicleDef;
use super::vehicle::Rot;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

pub const NODES_JSON: &str = include_str!("../../../data/mvp-nodes.json");

/// The debugger's starts: a vehicle before the gate of the works with one unit
/// of that kind broken.
pub const STAGES: &[&str] = &[
    "node_battery",
    "node_wheel",
    "node_motor",
    "node_cooler",
    "node_computer",
    "node_gun",
    "node_steer",
];
/// The vehicles of those starts: (kind, livery, part).
const STANDS: [(&str, &str, &str); 7] = [
    ("truck", "cargo", "battery"),
    ("rover", "civil", "wheel_rl"),
    ("buggy", "rust", "motor"),
    ("truck", "water", "cooler"),
    ("apc", "army", "computer"),
    ("buggy", "rust", "gun"),
    ("rover", "civil", "steer"),
];
/// What a vehicle of such a start is called: the next start takes it away.
const STAND: &str = "Учебная машина";

/// The whole file for the page.
pub fn fixed() -> Value {
    serde_json::from_str(NODES_JSON).unwrap_or(Value::Null)
}

/// What a motion asks of the power of its machine.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Power {
    /// It moves with and without it.
    #[default]
    Any,
    /// Under current it does not yield, and the current does not come back
    /// while it stands open.
    Off,
    /// A motor of the machine does the work: it needs the current.
    On,
}

/// One motion of the hand, made `n` times (two latches are thrown one after
/// the other), each `s` seconds.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct StepDef {
    pub id: String,
    /// What the hand is on.
    pub name: String,
    pub n: usize,
    pub s: f64,
    pub power: Power,
    /// Why it does not yield, in the words of a player.
    pub why: String,
    pub open: String,
    pub shut: String,
    /// Only while a jack holds the vehicle.
    pub up: bool,
}

/// A unit's seat: how many steps must be open before the hand reaches it.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SeatDef {
    pub open: usize,
}

/// The handle that cuts the power, and the lock that holds the deep unit.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct GripDef {
    pub name: String,
    pub s: f64,
    pub open: String,
    pub shut: String,
}

/// A mechanism.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct NodeDef {
    pub name: String,
    pub steps: Vec<StepDef>,
    pub power: GripDef,
    pub lock: GripDef,
    /// Steps that must be open before the tester reaches its points.
    pub reads: BTreeMap<String, usize>,
    pub units: BTreeMap<String, SeatDef>,
}

/// Where a mechanism sits on a kind of vehicle, in its metres. (How far its
/// face leans back and how large it is only the page needs.)
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PlaceDef {
    pub p: V3,
    /// The way its face looks: degrees round the vertical from −z (ahead) to
    /// the left, as a yaw.
    pub yaw: f64,
    /// It has a cover of its own on the vehicle: it is there whole and broken,
    /// and is opened whenever one wants to (ADR 0097).
    pub house: bool,
    /// Where the diagnostic case stands beside it, unfolded: x, z in the
    /// vehicle's metres and its yaw, degrees.
    pub desk: Option<V3>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct NodesData {
    pub kinds: BTreeMap<String, NodeDef>,
    /// The mechanism that a part of a machine without one opens as.
    pub plain: NodeDef,
    /// Work of the hands with nothing to measure: the whole wheel that the
    /// convoy changes at the roadside (`squads/convoy.rs`).
    pub jobs: BTreeMap<String, NodeDef>,
    /// Kind of vehicle → part → place; `wheel` is the hub of every wheel, its
    /// `p` counted from the wheel's middle outward.
    pub places: BTreeMap<String, BTreeMap<String, PlaceDef>>,
}

impl NodeDef {
    /// Steps that are open to the end, from the first.
    pub fn done(&self, at: &[usize]) -> usize {
        self.steps
            .iter()
            .enumerate()
            .take_while(|(i, s)| at.get(*i).copied().unwrap_or(0) >= s.n.max(1))
            .count()
    }
    /// Nothing is moved.
    pub fn shut(&self, at: &[usize]) -> bool {
        at.iter().all(|n| *n == 0)
    }
    /// The step that the next motion belongs to: on the way in, or back.
    pub fn next(&self, at: &[usize], back: bool) -> Option<usize> {
        if back {
            (0..self.steps.len())
                .rev()
                .find(|i| at.get(*i).is_some_and(|n| *n > 0))
        } else {
            (0..self.steps.len())
                .find(|i| at.get(*i).copied().unwrap_or(0) < self.steps[*i].n.max(1))
        }
    }
    /// The open step that keeps the power away.
    pub fn bars_power(&self, at: &[usize]) -> Option<&StepDef> {
        self.steps
            .iter()
            .enumerate()
            .rev()
            .find(|(i, s)| s.power == Power::Off && at.get(*i).is_some_and(|n| *n > 0))
            .map(|(_, s)| s)
    }
    /// How deep one must open it to reach a unit.
    pub fn seat(&self, unit: &str) -> usize {
        self.units
            .get(unit)
            .map_or(self.steps.len(), |u| u.open.min(self.steps.len()))
    }
}

impl NodesData {
    pub fn load() -> NodesData {
        serde_json::from_str(NODES_JSON).expect("data/mvp-nodes.json parses")
    }

    pub fn node(&self, machine: &str) -> &NodeDef {
        self.kinds.get(machine).unwrap_or(&self.plain)
    }

    /// The motions of a piece of work without a machine.
    pub fn job(&self, id: &str) -> &[StepDef] {
        self.jobs.get(id).map_or(&[], |n| n.steps.as_slice())
    }

    /// Where a part of a vehicle is worked on, vehicle-local.
    pub fn at(&self, kind: &str, d: &VehicleDef, part: &str) -> Option<V3> {
        let of = self.places.get(kind)?;
        let Some(k) = wheel_of(d.wheels.len(), part) else {
            return of.get(part).map(|x| x.p);
        };
        let (w, hub) = (d.wheels.get(k)?, of.get("wheel")?);
        let side = w[0].signum();
        Some([w[0] + side * hub.p[0], d.radius + hub.p[1], w[1] + hub.p[2]])
    }
}

impl World {
    /// `node_<machine>`: the vehicle stands where the wounded truck of the
    /// workshop does, one unit of it is broken.
    pub(crate) fn nodes_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        let k = STAGES.iter().position(|s| *s == stage)?;
        if scenario != "story_forge" {
            return None;
        }
        let (kind, livery, part) = STANDS[k];
        let place = self.region.forge.data.place.clone();
        let Some(pl) = self.places.get(&place).cloned() else {
            return Some(Err("нет места".into()));
        };
        // A column that waits for its wheel holds the same spare truck.
        if !self.region.squads.convoy.phase.is_empty() {
            self.squads_none();
        }
        for i in 0..self.region.fleet.cars.len() {
            if self.region.fleet.cars[i].name == STAND {
                self.fleet_hide(i);
            }
        }
        let xz = self.region.geo.xz(pl.frame.to_system([8.5, 0.0, 90.0]));
        let i = self.fleet_spawn(kind, livery, "pereval", xz[0], xz[1], 0.0);
        let c = &mut self.region.fleet.cars[i];
        c.q = Rot(Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z));
        c.name = STAND.into();
        c.parts.insert(part.into(), 18);
        let id = c.id.clone();
        Some(Ok(json!({"place": place, "car": id, "part": part})))
    }
}

/// The number of a wheel by the name of its part.
pub fn wheel_of(n: usize, part: &str) -> Option<usize> {
    match part {
        "wheel_fl" => Some(0),
        "wheel_fr" => Some(1),
        "wheel_ml" => Some(2),
        "wheel_mr" => Some(3),
        "wheel_rl" => Some(n.saturating_sub(2)),
        "wheel_rr" => Some(n.saturating_sub(1)),
        _ => None,
    }
}

#[cfg(test)]
mod tests;
