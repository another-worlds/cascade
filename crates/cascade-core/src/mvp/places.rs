//! Places: the city, the main station, the belt station and the moon
//! settlement, read from `data/mvp-places.json` at compile time.
//!
//! The file is written by `apps/mvp/tools/gen-places.mjs`; the page draws
//! from the same file. Every field is optional here (serde defaults), so a
//! richer file from the generator still parses; unknown fields are kept in
//! [`Places::raw`] and returned to the page as they are.
use super::math::{V3, add, dot, mad, sub};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// The place data compiled into the core.
pub const PLACES_JSON: &str = include_str!("../../data/mvp-places.json");
/// The places of the moon's district (`apps/mvp/tools/gen-region.mjs`), read
/// after the first file; a place of the same id adds its spots, terminals,
/// solids and floors to the first one.
pub const REGION_PLACES_JSON: &str = include_str!("../../data/mvp-region-places.json");

/// A place frame: origin and unit axes in the system frame.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Frame {
    pub origin: V3,
    pub x: V3,
    pub y: V3,
    pub z: V3,
}

impl Default for Frame {
    fn default() -> Self {
        Frame {
            origin: [0.0; 3],
            x: [1.0, 0.0, 0.0],
            y: [0.0, 1.0, 0.0],
            z: [0.0, 0.0, 1.0],
        }
    }
}

impl Frame {
    /// A place-local point in the system frame.
    pub fn to_system(&self, local: V3) -> V3 {
        add(self.origin, self.dir_to_system(local))
    }
    /// A place-local direction in the system frame.
    pub fn dir_to_system(&self, local: V3) -> V3 {
        mad(
            mad(mad([0.0; 3], self.x, local[0]), self.y, local[1]),
            self.z,
            local[2],
        )
    }
    /// A system point in the place frame.
    pub fn to_local(&self, p: V3) -> V3 {
        self.dir_to_local(sub(p, self.origin))
    }
    /// A system direction in the place frame.
    pub fn dir_to_local(&self, d: V3) -> V3 {
        [dot(d, self.x), dot(d, self.y), dot(d, self.z)]
    }
}

/// A landing pad: a horizontal rectangle of `size` = [width along x, length along z].
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Pad {
    pub id: String,
    pub center: V3,
    pub size: [f64; 2],
    pub name: String,
}

/// A box that blocks bodies and ships, axis aligned in the place frame.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Solid {
    pub id: String,
    pub kind: String,
    pub min: V3,
    pub max: V3,
}

/// A walkable floor rectangle at height `y`.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Floor {
    pub id: String,
    pub min: [f64; 2],
    pub max: [f64; 2],
    pub y: f64,
}

/// A terminal: contracts, cargo (a lift platform), refinery, bench, repair,
/// shop, rent, dispatch.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Terminal {
    pub id: String,
    pub kind: String,
    pub pos: V3,
    pub facing: V3,
    pub name: String,
}

/// A gunman's post at a captured outpost (the fight on foot, `fight.rs`).
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct NpcPost {
    pub id: String,
    pub name: String,
    /// Feet, place-local.
    pub pos: V3,
    /// The way he looks at first (place-local, horizontal).
    pub face: V3,
}

/// A river, or a dry rift, as a polyline in the place's x/z plane. It is
/// carved down to `bed` (metres above the body's radius) across `width` and
/// climbs back over `bank` metres (its own width when absent). A `dry` one
/// holds no water however deep it goes: a rift in the city.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct River {
    pub points: Vec<[f64; 2]>,
    pub width: f64,
    pub bed: Option<f64>,
    pub bank: Option<f64>,
    pub dry: bool,
}

/// A round shaft in a place's ground, centred at (`cx`, `cz`): level with
/// `floor` (metres above the body's radius) within `radius`, climbing back
/// over `bank` metres.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Pit {
    pub cx: f64,
    pub cz: f64,
    pub radius: f64,
    pub bank: f64,
    pub floor: f64,
}

/// Terrain held flat at `height` above the body's radius within `radius`,
/// blending back to the natural ground over `blend`.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Flatten {
    pub radius: f64,
    pub blend: f64,
    pub height: f64,
    /// The flat ground is the plane of the place (its floors), not a cap of
    /// the sphere: at 700 m from the centre the two are 0.8 m apart.
    pub plane: bool,
    /// A wall round the flat ground, if the place lies on a crater's floor.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rim: Option<Rim>,
}

/// The wall of the small crater a place lies in: it rises from the edge of
/// the flat ground to a crest and falls back to the ground outside. Who comes
/// by land comes through a pass.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Rim {
    /// The crest over the floor, metres; it wanders by a third of this.
    pub height: f64,
    /// From the place's origin to the crest.
    pub crest: f64,
    /// How soon the wall falls outside the crest.
    pub fall: f64,
    /// The passes: lines in the place's x/z plane, free of the wall for
    /// `pass` metres to each side.
    pub ways: Vec<Vec<[f64; 2]>>,
    pub pass: f64,
}

impl Rim {
    /// How far from the place's origin the wall can be felt at all.
    pub fn reach(&self) -> f64 {
        self.crest + 2.6 * self.fall + 10.0
    }
}

/// The built-up area of a city: an ellipse with half axes along x and z,
/// centred at (`cx`, `cz`) in the place frame. Within `arid` metres of the
/// place's origin the land round it is bare ground (sand), not fields.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Built {
    pub rx: f64,
    pub rz: f64,
    pub cx: f64,
    pub cz: f64,
    pub arid: f64,
}

impl Default for Built {
    fn default() -> Self {
        // 12 × 6 km, the size of the MVP city.
        Built {
            rx: 6_000.0,
            rz: 3_000.0,
            cx: 0.0,
            cz: 0.0,
            arid: 0.0,
        }
    }
}

/// One place.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Place {
    pub name: String,
    pub frame: Frame,
    pub gravity: f64,
    pub spawn: V3,
    pub pads: Vec<Pad>,
    pub solids: Vec<Solid>,
    pub floors: Vec<Floor>,
    pub terminals: Vec<Terminal>,
    pub qt_arrival: Option<V3>,
    pub river: Vec<River>,
    pub flatten: Option<Flatten>,
    pub pit: Option<Pit>,
    pub built: Option<Built>,
    /// Gunmen of a captured outpost.
    pub npcs: Vec<NpcPost>,
    /// A place of the district (built by `src/region/places.mjs`).
    pub region: bool,
    /// The radius of the place's own frame on foot, metres.
    pub radius: f64,
    /// Points of use: seats, taps, docks, machines, people (`{id, kind, pos,
    /// ...}`, place-local; `apps/mvp/GAMEPLAY.md`).
    pub spots: Vec<serde_json::Value>,
    /// Boxes with a meaning: `{id, kind: air|cell|work|..., min, max}`.
    pub zones: Vec<serde_json::Value>,
    /// The slab of the yard: rectangles `[x0, z0, x1, z1]` on the ground.
    pub paved: Vec<[f64; 4]>,
    /// Paved ways of the yard.
    pub lanes: Vec<Lane>,
    /// Holes in the moon's ground (stairs down): rectangles `[x0, z0, x1, z1]`.
    pub cuts: Vec<[f64; 4]>,
}

/// A paved way `w` metres wide along a line of place-local points.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Lane {
    pub w: f64,
    pub pts: Vec<[f64; 2]>,
}

impl Place {
    /// Is a place-local point on the slab of the yard?
    pub fn on_slab(&self, l: V3) -> bool {
        l[1].abs() < 4.0
            && (self
                .paved
                .iter()
                .any(|r| l[0] >= r[0] && l[0] <= r[2] && l[2] >= r[1] && l[2] <= r[3])
                || self.lanes.iter().any(|w| {
                    w.pts.windows(2).any(|p| {
                        let (dx, dz) = (p[1][0] - p[0][0], p[1][1] - p[0][1]);
                        let l2 = (dx * dx + dz * dz).max(1e-9);
                        let (qx, qz) = (l[0] - p[0][0], l[2] - p[0][1]);
                        let t = ((qx * dx + qz * dz) / l2).clamp(0.0, 1.0);
                        (qx - dx * t).hypot(qz - dz * t) <= w.w * 0.5
                    })
                }))
    }
}

/// Lay one file of places over another: a place of the same id adds its lists
/// to the first one's.
fn lay(raw: &mut serde_json::Value, more: &serde_json::Value) {
    let (Some(base), Some(add)) = (raw.as_object_mut(), more.as_object()) else {
        return;
    };
    for (id, v) in add {
        let Some(p) = v.as_object() else { continue };
        match base.get_mut(id).and_then(|b| b.as_object_mut()) {
            None => {
                base.insert(id.clone(), v.clone());
            }
            Some(b) => {
                for (k, x) in p {
                    match (b.get_mut(k), x) {
                        (Some(serde_json::Value::Array(old)), serde_json::Value::Array(new)) => {
                            old.extend(new.iter().cloned());
                        }
                        _ => {
                            b.insert(k.clone(), x.clone());
                        }
                    }
                }
            }
        }
    }
}

/// Every place, in the order of their ids.
#[derive(Clone, Debug)]
pub struct Places {
    pub list: Vec<(String, Place)>,
    /// The file as it was, for the page.
    pub raw: serde_json::Value,
}

impl Places {
    /// The compiled place data, with the walls and the counters of the shops
    /// and the bodies of the stores' hatches.
    pub fn load() -> Places {
        let read = |s: &str| serde_json::from_str(s).expect("the place data parses");
        let mut raw: serde_json::Value = read(PLACES_JSON);
        lay(&mut raw, &read(REGION_PLACES_JSON));
        lay(&mut raw, &super::region::shops::places());
        lay(&mut raw, &super::region::store::bodies());
        Places::parse(&raw.to_string()).expect("the place data parses")
    }

    /// Place data from JSON text.
    pub fn parse(text: &str) -> Result<Places, serde_json::Error> {
        let raw: serde_json::Value = serde_json::from_str(text)?;
        let map: BTreeMap<String, serde_json::Value> = serde_json::from_value(raw.clone())?;
        let mut list = Vec::new();
        for (id, v) in map {
            // Keys that are not objects (a version line, a comment) are not places.
            if !v.is_object() {
                continue;
            }
            list.push((id, serde_json::from_value::<Place>(v)?));
        }
        Ok(Places { list, raw })
    }

    pub fn get(&self, id: &str) -> Option<&Place> {
        self.list.iter().find(|(k, _)| k == id).map(|(_, p)| p)
    }

    pub fn index(&self, id: &str) -> Option<usize> {
        self.list.iter().position(|(k, _)| k == id)
    }

    /// The first terminal of `kind` at `place`.
    pub fn terminal(&self, place: &str, kind: &str) -> Option<&Terminal> {
        self.get(place)?.terminals.iter().find(|t| t.kind == kind)
    }

    /// A terminal by id, with its place id.
    pub fn terminal_by_id(&self, id: &str) -> Option<(&str, &Terminal)> {
        self.list.iter().find_map(|(pid, p)| {
            p.terminals
                .iter()
                .find(|t| t.id == id)
                .map(|t| (pid.as_str(), t))
        })
    }

    /// Every terminal of `kind`, with its place id and system position.
    pub fn terminals_of(&self, kind: &str) -> Vec<(String, Terminal, V3)> {
        let mut out = Vec::new();
        for (pid, p) in &self.list {
            for t in &p.terminals {
                if t.kind == kind {
                    out.push((pid.clone(), t.clone(), p.frame.to_system(t.pos)));
                }
            }
        }
        out
    }
}
