//! # The district «Купол» (gameplay, 2026-12-23)
//!
//! The trade network of the moon round the settlement: nodes that make and
//! use goods, graded roads between them, trucks, ground vehicles, the
//! person's needs and things in hand, law and reputation, the big bench,
//! the war for the roads, work at the machines and the stories that lead
//! through all of it. The contract with the page is `apps/mvp/GAMEPLAY.md`;
//! the data is `data/mvp-region.json` (goods, nodes, roads, vehicles,
//! things, organisations) and `data/mvp-region-places.json` (the places'
//! solids and spots).
//!
//! Every part is a module with its own state in [`Region`] and four
//! functions on [`World`]: `x_tick(dt)` runs it, `x_act(kind, a)` takes the
//! player's actions, `x_json()` answers the page (about five times a
//! second), `x_setup(scenario, stage)` prepares the debugger's starts.
//! Money and masses are whole (ADR 0003), every change is a fact (ADR 0004),
//! every action has an executor within reach (BODY-2).

pub mod data;
pub mod forge;
pub mod geo;
pub mod labour;
pub mod law;
pub mod net;
pub mod person;
pub mod roads;
pub mod squads;
pub mod story;
pub mod vehicle;

use super::World;
use super::economy::Res;
use super::math::V3;
use super::places::Places;
use super::terrain::{MOON_CENTER, R_M, Terrain};
use data::RegionData;
use geo::Geo;
use roads::Roads;
use serde_json::{Value, json};

/// The district and everything that runs in it.
#[derive(Clone, Debug, Default)]
pub struct Region {
    /// False in a world without the settlement (some tests): nothing runs.
    pub on: bool,
    pub data: RegionData,
    pub geo: Geo,
    pub roads: Roads,
    pub net: net::Net,
    pub fleet: vehicle::Fleet,
    pub person: person::Person,
    pub law: law::Law,
    pub forge: forge::Forge,
    pub squads: squads::Squads,
    pub labour: labour::Labour,
    pub story: story::Story,
}

impl Region {
    /// The district of a world: grades the roads into its terrain.
    pub fn new(seed: u64, places: &Places, terrain: &mut Terrain) -> Region {
        let Some(home) = places.get("settlement") else {
            return Region::default();
        };
        let data = RegionData::load();
        let geo = Geo::new(&home.frame);
        let flats: Vec<[f64; 3]> = places
            .list
            .iter()
            .filter(|(_, p)| {
                let d = super::math::dist(p.frame.origin, MOON_CENTER);
                (d - R_M).abs() < 20_000.0
            })
            .filter_map(|(_, p)| {
                let f = p.flatten.as_ref()?;
                let q = geo.xz(p.frame.origin);
                Some([q[0], q[1], f.radius])
            })
            .collect();
        let roads = Roads::new(&data, &geo, terrain, &flats);
        terrain.set_roads(roads.field(&geo, terrain));
        let mut r = Region {
            on: true,
            geo,
            roads,
            data,
            ..Region::default()
        };
        r.net = net::Net::new(seed, &r);
        r.fleet = vehicle::Fleet::new(&r, places, terrain);
        r.person = person::Person::new(seed, &r, places);
        r.law = law::Law::new(&r);
        r.forge = forge::Forge::new(seed, &r, places);
        r.squads = squads::Squads::new(seed, &r);
        r.labour = labour::Labour::new(seed, &r, places);
        r.story = story::Story::new(&r);
        r
    }
}

/// The debugger's starts that the district prepares: (scenario, stages).
/// `debug_setup {scenario, stage}` runs `region_setup`.
pub const SCENARIOS: [(&str, &[&str]); 6] = [
    ("story_water", person::STAGES),
    ("story_forge", forge::STAGES),
    ("story_convoy", squads::STAGES),
    ("story_prison", law::STAGES),
    ("story_shift", labour::STAGES),
    ("region", vehicle::STAGES),
];

impl World {
    /// Run the district for `dt` seconds of world time (at most 1 s).
    pub(crate) fn region_tick(&mut self, dt: f64) {
        if !self.region.on || dt <= 0.0 {
            return;
        }
        self.person_tick(dt);
        self.vehicle_tick(dt);
        self.net_tick(dt);
        self.labour_tick(dt);
        self.forge_tick(dt);
        self.law_tick(dt);
        self.squads_tick(dt);
        self.story_tick(dt);
    }

    /// An action of the district, or `None` when no part knows its kind.
    pub(crate) fn region_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        if !self.region.on {
            return None;
        }
        self.person_act(kind, a)
            .or_else(|| self.vehicle_act(kind, a))
            .or_else(|| self.net_act(kind, a))
            .or_else(|| self.labour_act(kind, a))
            .or_else(|| self.forge_act(kind, a))
            .or_else(|| self.law_act(kind, a))
            .or_else(|| self.squads_act(kind, a))
            .or_else(|| self.story_act(kind, a))
    }

    /// The district's fixed part for the page: the data file and the roads.
    pub fn region_json(&self) -> Value {
        if !self.region.on {
            return Value::Null;
        }
        let mut v = self.region.data.raw.clone();
        v["roads"] = self.region.roads.json();
        v["origin"] = json!(self.region.geo.frame.origin);
        v["fleet"] = self.fleet_json();
        v
    }

    /// The district's changing part (about five times a second).
    pub fn region_state_json(&self) -> Value {
        if !self.region.on {
            return Value::Null;
        }
        json!({
            "t": self.t,
            "person": self.person_json(),
            "vehicles": self.vehicle_json(),
            "net": self.net_json(),
            "labour": self.labour_json(),
            "forge": self.forge_json(),
            "law": self.law_json(),
            "squads": self.squads_json(),
            "story": self.story_json(),
        })
    }

    /// Prepare a start of the debugger. `None`: not a scenario of the district.
    pub(crate) fn region_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if !self.region.on || !SCENARIOS.iter().any(|(s, _)| *s == scenario) {
            return None;
        }
        self.person_setup(scenario, stage)
            .or_else(|| self.vehicle_setup(scenario, stage))
            .or_else(|| self.net_setup(scenario, stage))
            .or_else(|| self.labour_setup(scenario, stage))
            .or_else(|| self.forge_setup(scenario, stage))
            .or_else(|| self.law_setup(scenario, stage))
            .or_else(|| self.squads_setup(scenario, stage))
            .or_else(|| self.story_setup(scenario, stage))
            .or_else(|| Some(Err(format!("нет начала {scenario} · {stage}"))))
    }

    /// Where the player wakes after a death: (place, bed's spot, the feet's
    /// system position beside it). The prison keeps its own; else the hostel.
    pub(crate) fn region_wake(&mut self) -> Option<(String, String, V3)> {
        if !self.region.on {
            return None;
        }
        let p = &mut self.region.person;
        p.water = p.water.max(55.0);
        p.air_s = p.air_max_s;
        p.choke = 0.0;
        let place = self
            .law_wake()
            .unwrap_or_else(|| ("hostel".into(), "hostel_bed_1".into()));
        let (s, at) = self.spot(&place.0, &place.1)?;
        let feet = local3(&s["exit"])
            .and_then(|q| self.places.get(&place.0).map(|p| p.frame.to_system(q)))
            .unwrap_or(at);
        Some((place.0, place.1, feet))
    }

    // ----- helpers for the parts -----

    /// A spot of a place by its id: (its data, its system position).
    pub(crate) fn spot(&self, place: &str, id: &str) -> Option<(Value, V3)> {
        let p = self.places.get(place)?;
        let s = p.spots.iter().find(|s| s["id"].as_str() == Some(id))?;
        let q = local3(&s["pos"])?;
        Some((s.clone(), p.frame.to_system(q)))
    }

    /// Every spot of `kind`: (place id, its data, its system position).
    pub(crate) fn spots_of(&self, kind: &str) -> Vec<(String, Value, V3)> {
        let mut out = Vec::new();
        for (pid, p) in &self.places.list {
            for s in &p.spots {
                if s["kind"].as_str() != Some(kind) {
                    continue;
                }
                if let Some(q) = local3(&s["pos"]) {
                    out.push((pid.clone(), s.clone(), p.frame.to_system(q)));
                }
            }
        }
        out
    }

    /// The spot of `kind` nearest to `p` within `reach` metres, or why not.
    pub(crate) fn at_spot(&self, p: V3, kind: &str, reach: f64) -> Res<(String, Value, V3)> {
        let best = self
            .spots_of(kind)
            .into_iter()
            .map(|s| (super::math::dist(s.2, p), s))
            .min_by(|a, b| a.0.total_cmp(&b.0));
        match best {
            Some((d, s)) if d <= reach => Ok(s),
            Some((d, _)) => Err(format!("далеко: {d:.1} м, нужно {reach} м")),
            None => Err("здесь такого нет".into()),
        }
    }

    /// The district's node of a place id (the place's own node, or the node
    /// that a subplace belongs to).
    pub(crate) fn node_of_place(&self, place: &str) -> Option<String> {
        let d = &self.region.data;
        d.nodes
            .iter()
            .find(|n| n.place == place)
            .map(|n| n.id.clone())
            .or_else(|| {
                d.subplaces
                    .iter()
                    .find(|s| s.id == place)
                    .map(|s| s.node.clone())
            })
    }
}

/// Three numbers of a JSON array.
pub(crate) fn local3(v: &Value) -> Option<V3> {
    let a = v.as_array()?;
    if a.len() != 3 {
        return None;
    }
    Some([a[0].as_f64()?, a[1].as_f64()?, a[2].as_f64()?])
}
