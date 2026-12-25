//! # The MVP world (Duet build, 2026-12-21)
//!
//! The world core of the fresh playable minimum (`apps/mvp/ARCHITECTURE.md`):
//! one planet with a city, a station over it, a moon with a settlement, an
//! asteroid belt with a station, one ship, quantum travel between beacons,
//! and four professions — freight, mining, refining with crafting, repair.
//!
//! The page sends intents (flight input, actions with the actor's position)
//! and draws what the core answers (ADR 0001). Positions are `f64` in the
//! system frame (origin at the planet's centre, +Y through the city to the
//! moon); money is whole credits and masses whole grams (ADR 0003); every
//! change is a fact with a sequence number and the world time (ADR 0004);
//! wear comes only from events (ADR 0049).
//!
//! The wasm wrapper `cascade_web::MvpWorld` documents the array layouts.

pub mod assist;
pub mod atc;
pub mod beacons;
pub mod debug;
pub mod economy;
pub mod fight;
pub mod flight;
pub mod guard;
pub mod hab;
pub mod hangars;
pub mod impact;
pub mod lanes;
pub mod math;
pub mod near;
pub mod noise;
pub mod pirate;
pub mod places;
pub mod quantum;
pub mod region;
pub mod rocks;
pub mod stern;
pub mod systems;
pub mod terrain;

use beacons::{Destination, destinations};
use economy::{Economy, Laser, Loc};
use flight::{LandedOn, Mode, Ship, WearEvent};
use math::{Quat, V3, len};
use places::Places;
use quantum::Quantum;
use rocks::Belt;
use serde::Serialize;
use serde_json::{Value, json};
use terrain::Terrain;

/// One fact: what changed, when, in order.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct FactRec {
    pub seq: u64,
    /// World time, seconds.
    pub t: f64,
    pub kind: String,
    pub data: Value,
}

/// Values of `ship()`, in order. See `cascade_web::MvpWorld::ship`.
pub const SHIP_ARRAY_LEN: usize = 58;

/// The whole MVP world.
#[derive(Clone, Debug)]
pub struct World {
    pub seed: u64,
    pub places: Places,
    pub terrain: Terrain,
    pub destinations: Vec<Destination>,
    pub ship: Ship,
    pub qt: Quantum,
    pub belt: Belt,
    pub laser: Laser,
    pub econ: Economy,
    /// NPC pirates with their interdiction fields (ТЗ 10).
    pub pirates: Vec<pirate::Pirate>,
    /// The ship's nose guns (showcase stage 5).
    pub guns: pirate::Guns,
    /// The fight on foot at the captured outpost and its contract (ТЗ 11).
    pub fight: fight::Fight,
    /// The dispatcher of the berth with the approach corridor.
    pub atc: atc::Atc,
    /// What shots have done to the world, and the guards who answer them.
    pub impact: impact::Impact,
    pub guard: guard::Guard,
    /// The ship's shield and hull by sector.
    pub systems: systems::Systems,
    /// The landing help while it flies.
    pub assist: Option<assist::Assist>,
    /// What stands near the hull and how the ship keeps off it.
    pub near: near::Near,
    /// What the ship keeps for the people in it: water, oxygen.
    pub hab: hab::Hab,
    /// The moon's district: its trade, roads, vehicles, law and stories.
    pub region: region::Region,
    /// The trade between the ports, an estimate over the district's.
    pub lanes: lanes::Lanes,
    /// The rotating hangars of the port (ADR 0098).
    pub hangar: hangars::Hangars,
    /// The cargo door of the ship and its ramp (ADR 0105).
    pub stern: stern::Stern,
    /// The plate of the freight lift in the deep hangar.
    pub freight: hangars::freight::Freight,
    /// The pilot's ships that stand, by their numbers; none for the one that
    /// lives in `ship` (ADR 0099).
    pub moored: Vec<Option<hangars::own::Moored>>,
    /// World time, seconds (one world second per real second).
    pub t: f64,
    /// The caller's real clock: the sum of every `dt` given to `step`.
    pub real: f64,
    /// The real clock at the end of the frame being stepped.
    pub(crate) frame_real: f64,
    pub facts: Vec<FactRec>,
    /// Debug teleports and debug setups (ADR 0038): a real play has none.
    pub warps: u64,
}

impl World {
    /// A new world from `seed` with the compiled place data.
    pub fn new(seed: u64) -> World {
        World::with_places(seed, Places::load())
    }

    /// A new world from `seed` and given place data.
    pub fn with_places(seed: u64, places: Places) -> World {
        let mut terrain = Terrain::new(seed, &places);
        let region = region::Region::new(seed, &places, &mut terrain);
        let dests = destinations(&places);
        let moon_near = dests.iter().find(|d| d.id == "moon_ny").map_or(
            [0.0, terrain::MOON_CENTER[1] - beacons::MOON_BEACON_R, 0.0],
            |d| d.pos,
        );
        let field_at = places
            .get("belt_station")
            .map(|p| p.frame.to_system(p.qt_arrival.unwrap_or([0.0; 3])));
        let mut clear: Vec<V3> = dests.iter().map(|d| d.pos).collect();
        clear.extend(places.list.iter().map(|(_, p)| p.frame.origin));
        let belt = Belt::new(seed, moon_near, field_at, clear);
        let econ = Economy::new(seed, &places);
        let fight = fight::Fight::new(&places);
        let lanes = lanes::Lanes::new(seed, &places, &region);
        let hangar = hangars::Hangars::new(seed, &places, &lanes);
        let mut w = World {
            seed,
            terrain,
            destinations: dests,
            ship: Ship::new(),
            qt: Quantum::default(),
            belt,
            laser: Laser::default(),
            econ,
            pirates: Vec::new(),
            guns: pirate::Guns::default(),
            fight,
            atc: atc::Atc::new(&places),
            impact: impact::Impact::default(),
            guard: guard::Guard::default(),
            systems: systems::Systems::default(),
            assist: None,
            near: near::Near::default(),
            hab: hab::Hab::default(),
            region,
            lanes,
            moored: hangars::own::first(&hangar, &places),
            stern: stern::Stern::default(),
            freight: hangars::freight::Freight::default(),
            hangar,
            t: 0.0,
            real: 0.0,
            frame_real: 0.0,
            facts: Vec::new(),
            warps: 0,
            places,
        };
        w.fact(
            "world",
            json!({"seed": seed, "player_credits": economy::START_CREDITS}),
        );
        w.make_ambush();
        // The ship starts on the first pad of the city (or of any place).
        let start = ["city", "station", "belt_station", "settlement"]
            .iter()
            .find_map(|id| {
                w.places
                    .get(id)
                    .filter(|p| !p.pads.is_empty())
                    .map(|p| (id.to_string(), p.clone()))
            })
            .or_else(|| {
                w.places
                    .list
                    .iter()
                    .find(|(_, p)| !p.pads.is_empty())
                    .cloned()
            });
        match start {
            Some((pid, p)) => {
                w.put_on_pad(&pid, &p.pads[0].id.clone());
            }
            None => {
                w.ship.pos = [0.0, beacons::PLANET_BEACON_R, 0.0];
                w.ship.mode = Mode::Flight;
            }
        }
        w.lanes_open();
        w.own_begin();
        w
    }

    /// Stand the ship on a pad, nose along the place's −z (a start position
    /// and a debug teleport, ADR 0038). False if there is no such pad.
    pub fn put_on_pad(&mut self, place: &str, pad: &str) -> bool {
        let Some(p) = self.places.get(place).cloned() else {
            return false;
        };
        let Some(pd) = p.pads.iter().find(|x| x.id == pad) else {
            return false;
        };
        let local = math::add(pd.center, [0.0, -flight::GEAR_Y, 0.0]);
        self.ship.landed = LandedOn::Pad {
            place: place.to_string(),
            pad: pad.to_string(),
            local,
            local_q: Quat::IDENTITY.0,
        };
        self.ship.pos = p.frame.to_system(local);
        self.ship.q = Quat::from_basis(p.frame.x, p.frame.y, p.frame.z);
        self.ship.vel = [0.0; 3];
        self.ship.w = [0.0; 3];
        self.ship.acc = [0.0; 3];
        self.ship.mode = Mode::Landed;
        self.atc.placed();
        self.hangar_placed();
        self.fact("placed", json!({"place": place, "pad": pad}));
        true
    }

    /// Put the ship in flight at a point, at rest, nose along `forward`
    /// (a debug teleport, ADR 0038).
    pub fn put_in_space(&mut self, pos: V3, forward: V3, up: V3) {
        self.ship.pos = pos;
        self.ship.q = Quat::look(forward, up);
        self.ship.vel = [0.0; 3];
        self.ship.w = [0.0; 3];
        self.ship.acc = [0.0; 3];
        self.ship.mode = Mode::Flight;
        self.ship.landed = LandedOn::Nothing;
        self.atc.placed();
        self.hangar_placed();
        self.fact("placed", json!({"pos": pos}));
    }

    /// Append a fact.
    pub(crate) fn fact(&mut self, kind: &str, data: Value) {
        let seq = self.facts.len() as u64 + 1;
        self.facts.push(FactRec {
            seq,
            t: self.t,
            kind: kind.to_string(),
            data,
        });
    }

    /// Write a wear event into a part's history: the only way a part wears
    /// (ADR 0049).
    pub fn record_wear(&mut self, part: &str, amount: i64, cause: &str, at: V3) {
        let t = self.t;
        let Some(c) = self.ship.component_mut(part) else {
            return;
        };
        if !c.installed {
            return;
        }
        c.history.push(WearEvent {
            cause: cause.to_string(),
            amount,
            t,
            at,
        });
        let health = c.health();
        self.fact(
            "wear",
            json!({"part": part, "amount": amount, "cause": cause, "health": health}),
        );
    }

    /// Jobs and deadlines that run on world time without the player.
    pub(crate) fn tick_world(&mut self) {
        self.run_refineries();
        self.run_contracts();
    }

    /// The bodies as JSON.
    pub fn bodies_json(&self) -> Value {
        json!(terrain::bodies())
    }

    /// The place data as written by the generator.
    pub fn places_json(&self) -> Value {
        self.places.raw.clone()
    }

    /// The quantum destinations as JSON, with the distance from the ship.
    pub fn beacons_json(&self) -> Value {
        let list: Vec<Value> = self
            .destinations
            .iter()
            .map(|d| {
                let mut v = json!(d);
                v["distance_m"] = json!(len(math::sub(d.pos, self.ship.pos)));
                v
            })
            .collect();
        Value::Array(list)
    }

    /// The quantum log, interruptions and fields.
    pub fn log_json(&self) -> Value {
        json!({
            "log": self.qt.log,
            "interruptions": self.qt.interruptions,
            "fields": self.qt.fields,
            "selected": self.qt.selected,
        })
    }

    /// Rocks near a point.
    pub fn rocks_near_json(&self, p: V3, r: f64) -> Value {
        json!(self.belt.near(p, r))
    }

    /// The ship as numbers; the layout is in `cascade_web::MvpWorld::ship`.
    pub fn ship_array(&self) -> Vec<f64> {
        let s = &self.ship;
        let landed_place = match (&s.mode, &s.landed) {
            (Mode::Landed, LandedOn::Pad { place, .. }) => {
                self.places.index(place).map_or(-1.0, |i| i as f64)
            }
            _ => -1.0,
        };
        let [qw, qx, qy, qz] = s.q.0;
        let y = &self.systems;
        let n = &self.near;
        let free = |i: usize| n.free[i].min(999.0);
        let out = vec![
            s.pos[0],
            s.pos[1],
            s.pos[2],
            qw,
            qx,
            qy,
            qz,
            s.vel[0],
            s.vel[1],
            s.vel[2],
            s.w[0],
            s.w[1],
            s.w[2],
            s.mode.code(),
            self.qt.spool_t,
            self.qt.spool_total,
            self.qt.calib,
            if self.qt_aligned() { 1.0 } else { 0.0 },
            self.qt.progress(),
            self.qt.speed(),
            s.fuel_g as f64,
            s.body as f64,
            s.altitude,
            len(s.vel),
            if s.nav { 1.0 } else { 0.0 },
            landed_place,
            s.power_health() as f64,
            s.thrust_factor(),
            self.laser.energy,
            self.laser.green_s,
            self.t,
            self.real,
            self.storage_used() as f64,
            if s.power_on { 1.0 } else { 0.0 },
            s.acc[0],
            s.acc[1],
            s.acc[2],
            s.limits[0],
            s.limits[1],
            s.clear,
            s.over
                .map_or(-1.0, |(place, pad)| (place * 100 + pad) as f64),
            y.boost,
            y.heat,
            // Flags: 1 the boost works, 2 its store is dry, 4 too hot, 8 the
            // cockpit answers, 16 the landing help flies.
            f64::from(
                u8::from(y.boosting)
                    + 2 * u8::from(y.spent)
                    + 4 * u8::from(y.hot)
                    + 8 * u8::from(y.awake(self.t))
                    + 16 * u8::from(self.assist.is_some()),
            ),
            if y.cockpit {
                (y.ready_at - self.t).max(0.0)
            } else {
                -1.0
            },
            (y.power[0] * 100 + y.power[1] * 10 + y.power[2]) as f64,
            self.guns.energy,
            y.gain(false) * s.thrust_factor(),
            // Near the hull (near.rs): the free way right, left, up, down (of
            // the gear), back and ahead.
            free(0),
            free(1),
            free(2),
            free(3),
            free(4),
            free(5),
            // Seconds to the strike ahead (−1: none) and its speed, the flags
            // of the help, the nearest solid.
            n.strike.map_or(-1.0, |x| x.t),
            n.strike.map_or(0.0, |x| x.v),
            n.flags(),
            n.gap.min(999.0),
        ];
        debug_assert_eq!(out.len(), SHIP_ARRAY_LEN);
        out
    }

    /// Money, the ship, contracts, jobs, things and the last 50 facts.
    pub fn state_json(&self) -> Value {
        let s = &self.ship;
        let parts: Vec<Value> = s
            .components
            .iter()
            .map(|c| json!({"key": c.key, "name": c.name, "health": c.health(), "installed": c.installed, "history": c.history}))
            .collect();
        let items: Vec<Value> = self
            .econ
            .items
            .iter()
            .filter(|i| !matches!(i.loc, Loc::Gone | Loc::Delivered { .. }))
            .map(|i| {
                let mut v = json!(i);
                v["pos"] = json!(self.item_pos(i));
                v
            })
            .collect();
        // The things at each place: resting there or in the player's storage.
        let mut by_place: std::collections::BTreeMap<String, Vec<String>> = Default::default();
        for i in &self.econ.items {
            match &i.loc {
                Loc::Place { place, .. } | Loc::Storage { place } => {
                    by_place
                        .entry(place.clone())
                        .or_default()
                        .push(i.id.clone());
                }
                _ => {}
            }
        }
        let tail = self.facts.len().saturating_sub(50);
        json!({
            "t": self.t,
            "real": self.real,
            "wallet": self.econ.accounts.get("player").copied().unwrap_or(0),
            "accounts": self.econ.accounts,
            "money_sum": self.econ.money_sum(),
            "warps": self.warps,
            "ship": {
                "mode": s.mode, "landed": s.landed, "fuel_g": s.fuel_g, "fuel_tank_g": flight::FUEL_TANK_G,
                "power_on": s.power_on, "parts": parts, "cells": self.cells(),
                "storage": {"used_g": self.storage_used(), "capacity_g": economy::STORAGE_G},
                "thrust_factor": s.thrust_factor(),
            },
            "contracts": self.econ.contracts,
            "jobs": {"refinery": self.econ.jobs, "bench": self.econ.crafts},
            "laser": self.laser,
            "items": items,
            "items_by_place": by_place,
            "pirates": self.pirates_json()["pirates"],
            "atc": self.atc_json(),
            "impact": self.impact_json(),
            "guard": self.guard_json(),
            "systems": self.systems_json(),
            "missions": self.fight.missions,
            "fighter": self.fight.fighter,
            "facts": self.facts[tail..],
        })
    }
}
