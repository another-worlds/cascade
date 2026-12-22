//! The person: things in hand, on the belt and in the pack, water and air.
//!
//! A hand-size thing ([`Thing`]) is always in exactly one place ([`TLoc`]):
//! in a hand, in both hands, on the belt, in the pack, on the sling, at the
//! hip, on the back, lying in the world, in a locker, in a box, at a spot of
//! a machine, or gone. Its kind comes from the data (`things`), its mass is
//! whole grams, its water whole millilitres. Every take, put, drink and fill
//! is an act with the eyes' position (BODY-2) and a fact.
//!
//! Water is the body's need (Star Citizen's hydration, simpler: only water):
//! it falls with time, faster at a run; below a fifth the body cannot run,
//! at zero health does not come back. Drinking takes 125 ml a sip. The taps
//! of a place run while its node has water enough (`net`), so a dry node is
//! dry at the tap. The suit holds air for `suit_air_min` minutes outside a
//! pressurised room; without air health falls.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, add, dist, mad, norm, scale, sub};
use super::super::places::Places;
use super::super::terrain::{MOON_CENTER, R_M};
use super::data::ThingDef;
use super::{Region, local3};
use serde::Serialize;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];
/// Hands, metres from the eyes (HAND_REACH and a little for the lean).
pub const REACH: f64 = 2.6;
/// Places on the belt.
pub const BELT: usize = 4;
/// Millilitres a second from a tap into a bottle.
pub const TAP_ML_S: f64 = 420.0;
/// A tap runs while its node holds at least this part of its water tank.
pub const TAP_MIN: f64 = 0.15;
/// Seconds of air a full bottle of air gives back.
pub const AIR_BOTTLE_S: f64 = 1_800.0;
/// With more than this on the body (grams) it only walks.
pub const RUN_G: i64 = 40_000;
/// Below this much water (0…100) the body cannot run.
pub const DRY: f64 = 20.0;

/// Where a thing is: exactly one of these.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "at", rename_all = "snake_case")]
pub enum TLoc {
    /// In the right hand.
    Hand,
    /// Carried in both hands.
    Hands,
    Belt {
        slot: usize,
    },
    Pack,
    /// On the shoulder strap (a carbine, a drill).
    Sling,
    /// At the hip (a pistol).
    Hip,
    /// On the back (the pack itself).
    Back,
    /// Lying in the world, system position of its lowest point.
    World {
        pos: V3,
        yaw: f64,
    },
    /// In a locker of a place.
    Locker {
        place: String,
        id: String,
    },
    /// In a box or a bag that lies or is carried.
    Box {
        id: String,
    },
    /// At a spot of a machine or a bench (its owner is that part).
    Spot {
        place: String,
        id: String,
    },
    /// In the trunk of a vehicle.
    Car {
        car: String,
    },
    Gone,
}

/// A hand-size thing.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Thing {
    pub id: String,
    pub kind: String,
    pub name: String,
    /// Whole grams without the water in it.
    pub empty_g: i64,
    /// Millilitres of water in it (1 g each).
    pub ml: i64,
    /// Percent: an air bottle, a battery.
    pub charge: i64,
    /// What a chunk or an ingot is of.
    pub good: Option<String>,
    /// 0…1000.
    pub quality: Option<i64>,
    /// What the forge knows of a module, a weapon or a part.
    pub module: Option<Value>,
    /// Whose it is, when not the player's.
    pub owner: Option<String>,
    /// Taken from its owner without right.
    pub stolen: bool,
    pub loc: TLoc,
}

impl Thing {
    /// Whole grams with the water in it.
    pub fn g(&self) -> i64 {
        self.empty_g + self.ml
    }
    pub fn carried(&self) -> bool {
        matches!(
            self.loc,
            TLoc::Hand
                | TLoc::Hands
                | TLoc::Belt { .. }
                | TLoc::Pack
                | TLoc::Sling
                | TLoc::Hip
                | TLoc::Back
        )
    }
}

/// The person's state.
#[derive(Clone, Debug)]
pub struct Person {
    pub things: Vec<Thing>,
    pub next: u64,
    /// 0…100.
    pub water: f64,
    pub air_s: f64,
    pub air_max_s: f64,
    /// Breathing the air of a room (or the ship, or a cabin).
    pub room: bool,
    /// The eyes this frame (system), when the page has told them.
    pub eyes: Option<V3>,
    /// 0 on foot, 1 in the pilot's seat, 2 in a vehicle, 3 sitting, 4 lying.
    pub mode: u8,
    pub run: bool,
    pub crouch: bool,
    /// Inside the ship.
    pub aboard: bool,
    pub lamp: bool,
    /// The last time a tap gave water, and what it owes its node, by node.
    pub tap_t: f64,
    pub tap_ml: std::collections::BTreeMap<String, i64>,
    /// Parts of a health point that hunger for air took.
    pub choke: f64,
    /// The needs do not run (debugger's old stages keep them still).
    pub still: bool,
    warned: u8,
}

impl Default for Person {
    fn default() -> Self {
        Person {
            things: Vec::new(),
            next: 0,
            water: 72.0,
            air_s: 2_700.0,
            air_max_s: 2_700.0,
            room: true,
            eyes: None,
            mode: 0,
            run: false,
            crouch: false,
            aboard: false,
            lamp: false,
            tap_t: -1e9,
            tap_ml: Default::default(),
            choke: 0.0,
            still: false,
            warned: 0,
        }
    }
}

impl Person {
    pub fn new(_seed: u64, r: &Region, places: &Places) -> Person {
        let max = r.data.needs.suit_air_min * 60.0;
        let mut p = Person {
            air_s: max,
            air_max_s: max,
            ..Person::default()
        };
        let mut put = |r: &Region, kind: &str, extra: &Value, loc: TLoc| {
            let t = make(r, &mut p.next, kind, extra, loc);
            if let Some(t) = t {
                p.things.push(t);
            }
        };
        // What the player carries at the start.
        put(r, "backpack", &Value::Null, TLoc::Back);
        put(r, "carbine", &Value::Null, TLoc::Sling);
        put(r, "canteen", &json!({"ml": 250}), TLoc::Belt { slot: 0 });
        put(r, "medpen", &Value::Null, TLoc::Belt { slot: 1 });
        // What lies on tables, shelves and in lockers.
        for (pid, pl) in &places.list {
            for s in &pl.spots {
                let Some(list) = s["things"].as_array() else {
                    continue;
                };
                let Some(at) = local3(&s["pos"]) else {
                    continue;
                };
                let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians();
                let (sn, cs) = yaw.sin_cos();
                for (i, t) in list.iter().enumerate() {
                    let kind = t["kind"].as_str().unwrap_or("");
                    let mut extra = t.clone();
                    if extra["owner"].is_null() && !s["owner"].is_null() {
                        extra["owner"] = s["owner"].clone();
                    }
                    if s["kind"].as_str() == Some("locker") {
                        let id = s["id"].as_str().unwrap_or("").to_string();
                        put(
                            r,
                            kind,
                            &extra,
                            TLoc::Locker {
                                place: pid.clone(),
                                id,
                            },
                        );
                        continue;
                    }
                    let q = t["at"].as_array();
                    let (dx, dz) = match q {
                        Some(q) if q.len() >= 2 => {
                            (q[0].as_f64().unwrap_or(0.0), q[1].as_f64().unwrap_or(0.0))
                        }
                        _ => (0.22 * (i as f64 - (list.len() as f64 - 1.0) * 0.5), 0.0),
                    };
                    // The offset turns with the spot (yaw + to the left).
                    let l = add(at, [dx * cs + dz * sn, 0.0, -dx * sn + dz * cs]);
                    let turn = t["yaw"].as_f64().unwrap_or(0.0).to_radians() + yaw;
                    put(
                        r,
                        kind,
                        &extra,
                        TLoc::World {
                            pos: pl.frame.to_system(l),
                            yaw: turn,
                        },
                    );
                }
            }
        }
        p
    }

    pub fn get(&self, id: &str) -> Option<&Thing> {
        self.things.iter().find(|t| t.id == id)
    }
    pub fn get_mut(&mut self, id: &str) -> Option<&mut Thing> {
        self.things.iter_mut().find(|t| t.id == id)
    }
    /// What the hand (or both hands) holds.
    pub fn in_hand(&self) -> Option<&Thing> {
        self.things
            .iter()
            .find(|t| matches!(t.loc, TLoc::Hand | TLoc::Hands))
    }
    pub fn back(&self) -> Option<&Thing> {
        self.things.iter().find(|t| t.loc == TLoc::Back)
    }
}

/// A new thing of a known kind.
fn make(r: &Region, next: &mut u64, kind: &str, extra: &Value, loc: TLoc) -> Option<Thing> {
    let d = r.data.things.get(kind)?;
    *next += 1;
    let good = extra["good"].as_str().map(str::to_string);
    let name = extra["name"].as_str().map_or_else(
        || match good.as_ref().and_then(|g| r.data.goods.get(g)) {
            Some(g) => format!("{}: {}", d.name, g.short),
            None => d.name.clone(),
        },
        str::to_string,
    );
    Some(Thing {
        id: format!("t{next}"),
        kind: kind.to_string(),
        name,
        empty_g: extra["g"].as_i64().unwrap_or(d.g),
        ml: extra["ml"].as_i64().unwrap_or(d.ml).clamp(0, d.ml.max(0)),
        charge: extra["charge"].as_i64().unwrap_or(100).clamp(0, 100),
        good,
        quality: extra["quality"].as_i64(),
        module: (!extra["module"].is_null()).then(|| extra["module"].clone()),
        owner: extra["owner"].as_str().map(str::to_string),
        stolen: extra["stolen"].as_bool().unwrap_or(false),
        loc,
    })
}

/// The surface under a point: where a thing put down comes to rest.
#[derive(Clone, Debug, PartialEq)]
pub struct Surface {
    /// The place it belongs to, or "moon".
    pub place: String,
    pub pos: V3,
    pub up: V3,
}

impl World {
    // ----- calls of the other parts -----

    pub(crate) fn thing_def(&self, kind: &str) -> Option<&ThingDef> {
        self.region.data.things.get(kind)
    }

    /// Make a thing of `kind` (a key of the data's `things`). `extra`: `name`,
    /// `g`, `ml`, `charge`, `good`, `quality`, `module`, `owner`, `stolen`.
    /// The id, or an empty string when the kind is unknown.
    pub(crate) fn thing_make(&mut self, kind: &str, extra: Value, loc: TLoc) -> String {
        let mut next = self.region.person.next;
        let Some(t) = make(&self.region, &mut next, kind, &extra, loc) else {
            return String::new();
        };
        self.region.person.next = next;
        let id = t.id.clone();
        self.fact(
            "thing",
            json!({"thing": id, "kind": kind, "grams": t.g(), "at": t.loc}),
        );
        self.region.person.things.push(t);
        id
    }

    /// What the hand (or both hands) holds.
    pub(crate) fn thing_in_hand(&self) -> Option<Thing> {
        self.region.person.in_hand().cloned()
    }

    pub(crate) fn thing(&self, id: &str) -> Option<Thing> {
        self.region.person.get(id).cloned()
    }

    /// Move a thing (a fact). Reach and room are the caller's to check.
    pub(crate) fn thing_move(&mut self, id: &str, to: TLoc) {
        let Some(t) = self.region.person.get_mut(id) else {
            return;
        };
        let from = std::mem::replace(&mut t.loc, to.clone());
        self.fact("thing_moved", json!({"thing": id, "from": from, "to": to}));
    }

    /// Use a thing up: it is gone (into a machine, into the body).
    pub(crate) fn thing_gone(&mut self, id: &str, why: &str) {
        self.thing_move(id, TLoc::Gone);
        self.fact("thing_gone", json!({"thing": id, "why": why}));
        self.region.person.things.retain(|t| t.id != id);
    }

    /// Every thing at a spot of a place (put there by the spot's part).
    pub(crate) fn things_at_spot(&self, place: &str, id: &str) -> Vec<Thing> {
        self.region
            .person
            .things
            .iter()
            .filter(|t| matches!(&t.loc, TLoc::Spot { place: p, id: s } if p == place && s == id))
            .cloned()
            .collect()
    }

    /// Every thing the person carries goes into a locker (the prison keeps
    /// it). Answers how many.
    pub(crate) fn thing_drop_all_to(&mut self, place: &str, locker: &str) -> usize {
        let ids: Vec<String> = self
            .region
            .person
            .things
            .iter()
            .filter(|t| t.carried())
            .map(|t| t.id.clone())
            .collect();
        for id in &ids {
            self.thing_move(
                id,
                TLoc::Locker {
                    place: place.into(),
                    id: locker.into(),
                },
            );
        }
        ids.len()
    }

    /// Everything of a locker back onto the person where it was worn: the
    /// pack on the back, the sling, the hip, the belt, the rest in the pack.
    pub(crate) fn thing_take_all_from(&mut self, place: &str, locker: &str) -> usize {
        let mut list: Vec<Thing> = self
            .region
            .person
            .things
            .iter()
            .filter(
                |t| matches!(&t.loc, TLoc::Locker { place: p, id } if p == place && id == locker),
            )
            .cloned()
            .collect();
        // The pack first, so that the rest has where to go.
        list.sort_by_key(|t| t.kind != "backpack");
        let mut n = 0;
        for t in &list {
            if let Some(to) = self.stow_place(t) {
                self.thing_move(&t.id, to);
                n += 1;
            }
        }
        n
    }

    /// The person's eyes (system), when known.
    pub(crate) fn person_at(&self) -> Option<V3> {
        self.region.person.eyes
    }

    /// 0 on foot, 1 in the pilot's seat, 2 in a vehicle, 3 sitting, 4 lying.
    pub(crate) fn person_mode(&self) -> u8 {
        self.region.person.mode
    }

    /// The person's own account pays a node (a tap, a shop); a node's account
    /// is `n:<node>`.
    pub(crate) fn pay_node(&mut self, node: &str, amount: i64, why: &str) -> Res<()> {
        self.pay("player", &format!("n:{node}"), amount, why)
    }

    /// Litres in the pack and what it holds.
    pub(crate) fn pack_volume(&self) -> (f64, f64) {
        let p = &self.region.person;
        let used: f64 = p
            .things
            .iter()
            .filter(|t| t.loc == TLoc::Pack)
            .map(|t| self.thing_def(&t.kind).map_or(0.0, |d| d.vol))
            .sum();
        let cap = p
            .back()
            .and_then(|b| self.thing_def(&b.kind))
            .map_or(0.0, |d| d.cap);
        (used, cap * self.forge_bonus("suit", "pack"))
    }

    /// Whole grams on the person.
    pub(crate) fn carried_g(&self) -> i64 {
        let p = &self.region.person;
        let mut g: i64 = p.things.iter().filter(|t| t.carried()).map(Thing::g).sum();
        // What is in a carried box.
        for b in p.things.iter().filter(|t| t.carried()) {
            g += p
                .things
                .iter()
                .filter(|t| matches!(&t.loc, TLoc::Box { id } if *id == b.id))
                .map(Thing::g)
                .sum::<i64>();
        }
        g
    }

    /// Where a thing goes when it is put away, or `None` when there is no room.
    pub(crate) fn stow_place(&self, t: &Thing) -> Option<TLoc> {
        let d = self.thing_def(&t.kind)?;
        let p = &self.region.person;
        let free = |l: &TLoc| !p.things.iter().any(|x| x.loc == *l);
        let pack = || {
            let (used, cap) = self.pack_volume();
            (used + d.vol <= cap + 1e-9).then_some(TLoc::Pack)
        };
        match d.slot.as_str() {
            "back" => free(&TLoc::Back).then_some(TLoc::Back),
            "sling" if free(&TLoc::Sling) => Some(TLoc::Sling),
            "hip" if free(&TLoc::Hip) => Some(TLoc::Hip),
            "belt" => (0..BELT)
                .map(|slot| TLoc::Belt { slot })
                .find(|l| free(l))
                .or_else(pack),
            "hands" => None,
            _ => pack(),
        }
    }

    /// Take a thing into the hand (both hands for a big one). What the hand
    /// holds is put away first; refuses when it has nowhere to go.
    pub(crate) fn thing_to_hand(&mut self, id: &str) -> Res<Value> {
        let t = self.thing(id).ok_or("нет такой вещи")?;
        let two = self.thing_def(&t.kind).is_some_and(|d| d.slot == "hands");
        let mut away = Value::Null;
        if let Some(h) = self.thing_in_hand() {
            if h.id == t.id {
                return Ok(json!({"thing": id}));
            }
            match self.stow_place(&h) {
                Some(to) => {
                    self.thing_move(&h.id, to);
                    away = json!(h.id);
                }
                None => return Err("руки заняты: положите то, что несёте (X)".into()),
            }
        }
        self.thing_move(id, if two { TLoc::Hands } else { TLoc::Hand });
        Ok(json!({"thing": id, "away": away}))
    }

    /// Give the person a new or found thing: put away if it can be, else into
    /// the hand, else at the feet.
    pub(crate) fn thing_give(&mut self, id: &str) {
        let Some(t) = self.thing(id) else { return };
        if self.region.person.in_hand().is_none() {
            let _ = self.thing_to_hand(id);
        } else if let Some(to) = self.stow_place(&t) {
            self.thing_move(id, to);
        } else if let Some(e) = self.region.person.eyes {
            let s = self.surface_under(e, 0.3);
            self.thing_move(
                id,
                TLoc::World {
                    pos: s.pos,
                    yaw: 0.0,
                },
            );
        }
    }

    /// The system position of a thing that lies somewhere.
    pub(crate) fn thing_pos(&self, t: &Thing) -> Option<V3> {
        match &t.loc {
            TLoc::World { pos, .. } => Some(*pos),
            TLoc::Locker { place, id } | TLoc::Spot { place, id } => {
                self.spot(place, id).map(|s| s.1)
            }
            TLoc::Box { id } => self.thing(id).and_then(|b| self.thing_pos(&b)),
            TLoc::Car { car } => self.fleet_index(car).map(|i| self.region.fleet.cars[i].pos),
            _ if t.carried() => self.region.person.eyes,
            _ => None,
        }
    }

    /// The highest surface under `p` (its floors, solids and pads up to
    /// `step` metres above `p`), else the moon's ground, else `p` itself.
    pub(crate) fn surface_under(&self, p: V3, step: f64) -> Surface {
        // The nearest place that this point can belong to.
        let mut best: Option<(f64, usize)> = None;
        for (i, (_, pl)) in self.places.list.iter().enumerate() {
            let d = dist(pl.frame.origin, p);
            let r = if pl.region {
                pl.radius.max(30.0)
            } else {
                30_000.0
            };
            if d <= r && best.is_none_or(|b| d < b.0) {
                best = Some((d, i));
            }
        }
        if let Some((_, i)) = best {
            let (pid, pl) = &self.places.list[i];
            let l = pl.frame.to_local(p);
            let mut top: Option<f64> = None;
            let mut up_to = |y: f64| {
                if y <= l[1] + step && top.is_none_or(|t| y > t) {
                    top = Some(y);
                }
            };
            for f in &pl.floors {
                if l[0] >= f.min[0] && l[0] <= f.max[0] && l[2] >= f.min[1] && l[2] <= f.max[1] {
                    up_to(f.y);
                }
            }
            for s in &pl.solids {
                if l[0] >= s.min[0] && l[0] <= s.max[0] && l[2] >= s.min[2] && l[2] <= s.max[2] {
                    up_to(s.max[1]);
                }
            }
            for pd in &pl.pads {
                if (l[0] - pd.center[0]).abs() <= pd.size[0] * 0.5
                    && (l[2] - pd.center[2]).abs() <= pd.size[1] * 0.5
                {
                    up_to(pd.center[1]);
                }
            }
            if let Some(y) = top {
                return Surface {
                    place: pid.clone(),
                    pos: pl.frame.to_system([l[0], y, l[2]]),
                    up: pl.frame.y,
                };
            }
        }
        // The moon's own ground.
        let r = sub(p, MOON_CENTER);
        let h = super::super::math::len(r) - R_M;
        if h < 20_000.0 {
            let up = norm(r);
            let g = self.terrain.surface_height(super::super::terrain::MOON, up);
            let place = best.map_or("moon".to_string(), |b| self.places.list[b.1].0.clone());
            return Surface {
                place,
                pos: mad(MOON_CENTER, up, R_M + g),
                up,
            };
        }
        Surface {
            place: best.map_or("space".to_string(), |b| self.places.list[b.1].0.clone()),
            pos: p,
            up: [0.0, 1.0, 0.0],
        }
    }

    /// Is there air to breathe at `p` (a pressurised room)?
    pub(crate) fn air_at(&self, p: V3) -> bool {
        for (pid, pl) in &self.places.list {
            let d = dist(pl.frame.origin, p);
            if d > if pl.region { 600.0 } else { 30_000.0 } {
                continue;
            }
            let l = pl.frame.to_local(p);
            for z in &pl.zones {
                if z["kind"].as_str() == Some("air") && in_box(z, l) {
                    return true;
                }
            }
            match pid.as_str() {
                "city" | "station" | "belt_station" => return true,
                // The dome of the settlement, and the port's halls before it.
                "settlement"
                    if l[1] < 140.0
                        && (l[0].hypot(l[2]) < 398.0
                            || (l[0].abs() < 90.0 && l[2] > 380.0 && l[2] < 442.0)) =>
                {
                    return true;
                }
                "outpost" if l[0].abs() < 8.0 && l[2] > -23.0 && l[2] < -9.0 && l[1] < 3.6 => {
                    return true;
                }
                _ => {}
            }
        }
        false
    }

    // ----- the clock -----

    pub(crate) fn person_tick(&mut self, dt: f64) {
        if self.region.person.still {
            return;
        }
        let needs = self.region.data.needs.clone();
        let room = match (self.region.person.aboard, self.region.person.mode) {
            (true, _) | (_, 1) => true,
            (_, 2) => self.fleet_cabin_air(),
            _ => self.region.person.eyes.is_none_or(|e| self.air_at(e)),
        };
        let thirst = self.forge_bonus("suit", "thirst");
        let p = &mut self.region.person;
        if p.eyes.is_none() {
            return;
        }
        // Water: from full to dry in `thirst_min` minutes at a walk.
        let rate = 100.0 / (needs.thirst_min.max(1.0) * 60.0) * thirst;
        let k = match p.mode {
            0 if p.run => needs.thirst_run,
            0 => 1.0,
            4 => 0.5,
            _ => 0.75,
        };
        p.water = (p.water - rate * k * dt).max(0.0);
        // Air: the suit's bottle outside, filled again in a room.
        p.room = room;
        let mut choke = 0;
        if room {
            p.air_s = (p.air_s + dt * 60.0).min(p.air_max_s);
            p.choke = 0.0;
        } else {
            let k = if p.run { 1.6 } else { 1.0 };
            p.air_s = (p.air_s - dt * k).max(0.0);
            if p.air_s <= 0.0 {
                p.choke += dt * 5.0;
                choke = p.choke.floor() as i64;
                p.choke -= choke as f64;
            }
        }
        let level = if p.water <= 0.0 {
            3
        } else if p.water < DRY {
            2
        } else if p.water < 40.0 {
            1
        } else {
            0
        };
        let news = (level > p.warned).then_some(level);
        p.warned = level;
        let at = p.eyes.unwrap_or_default();
        if let Some(l) = news {
            self.fact("thirst", json!({"level": l}));
        }
        // Without water health does not come back.
        if level == 3 {
            self.fight.fighter.regen = 0.0;
            self.fight.fighter.last_hit_t = self.fight.fighter.last_hit_t.max(self.t - 2.0);
        }
        if choke > 0 {
            self.hurt_player("нет воздуха", choke, at);
        }
    }

    // ----- acts -----

    pub(crate) fn person_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "thing_take" => self.a_thing_take(a),
            "thing_stow" => self.a_thing_stow(a),
            "thing_draw" => self.a_thing_draw(a),
            "thing_drop" => self.a_thing_drop(a),
            "thing_use" => self.a_thing_use(a),
            "thing_fill" => self.a_thing_fill(a),
            "thing_put" => self.a_thing_put(a),
            "person_sip" => self.a_person_sip(a),
            "person_lamp" => {
                self.region.person.lamp = a["on"].as_bool().unwrap_or(!self.region.person.lamp);
                Ok(json!({"on": self.region.person.lamp}))
            }
            "vend_buy" => self.a_vend_buy(a),
            _ => return None,
        })
    }

    fn thing_of(&self, a: &Value) -> Res<Thing> {
        let id = a["thing"].as_str().ok_or("нет thing")?;
        self.thing(id).ok_or_else(|| "нет такой вещи".into())
    }

    /// `thing_take {thing}`: from the world, a locker, a box or a spot into
    /// the hand.
    fn a_thing_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = self.thing_of(a)?;
        if t.carried() {
            return self.thing_to_hand(&t.id);
        }
        if let TLoc::Spot { .. } = t.loc {
            return Err("эта вещь стоит на месте: снимите её там".into());
        }
        let at = self.thing_pos(&t).ok_or("этой вещи здесь нет")?;
        let d = dist(at, p);
        if d > REACH {
            return Err(format!("далеко: {d:.1} м, нужно {REACH} м"));
        }
        let r = self.thing_to_hand(&t.id)?;
        if let Some(o) = &t.owner
            && !t.stolen
        {
            if let Some(x) = self.region.person.get_mut(&t.id) {
                x.stolen = true;
            }
            let how = format!("взята чужая вещь: {}", t.name.to_lowercase());
            self.law_crime("theft", o, at, &how);
        }
        Ok(r)
    }

    /// `thing_stow {thing?}`: put away what the hand holds (or this thing).
    fn a_thing_stow(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id).ok_or("нет такой вещи")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        if !t.carried() {
            return Err("это не у вас".into());
        }
        let to = self.stow_place(&t).ok_or(
            if self.thing_def(&t.kind).is_some_and(|d| d.slot == "hands") {
                "это носят в руках: положите (X)"
            } else {
                "в рюкзаке нет места"
            },
        )?;
        self.thing_move(&t.id, to.clone());
        Ok(json!({"thing": t.id, "to": to}))
    }

    /// `thing_draw {slot}` (0…3 the belt) or `{thing}` or `{from: "hip" |
    /// "sling"}`: into the hand. The same thing again is put away.
    fn a_thing_draw(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let want = if let Some(id) = a["thing"].as_str() {
            self.thing(id).filter(Thing::carried)
        } else {
            let loc = match (a["slot"].as_u64(), a["from"].as_str()) {
                (Some(s), _) => TLoc::Belt { slot: s as usize },
                (_, Some("hip")) => TLoc::Hip,
                (_, Some("sling")) => TLoc::Sling,
                _ => return Err("нет slot".into()),
            };
            self.region
                .person
                .things
                .iter()
                .find(|t| t.loc == loc)
                .cloned()
        };
        let t = want.ok_or("там ничего нет")?;
        self.thing_to_hand(&t.id)
    }

    /// `thing_drop {pos}`: put what the hand holds down at the point under
    /// the gaze (at most an arm away), else at the feet.
    fn a_thing_drop(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let aim = local3(&a["pos"]).unwrap_or(p);
        let d = dist(aim, p);
        let aim = if d > REACH {
            mad(p, norm(sub(aim, p)), 1.2)
        } else {
            aim
        };
        let s = self.surface_under(aim, 0.12);
        let yaw = a["yaw"].as_f64().unwrap_or(0.0);
        self.thing_move(&t.id, TLoc::World { pos: s.pos, yaw });
        Ok(json!({"thing": t.id, "pos": s.pos, "place": s.place}))
    }

    /// `thing_put {into: thing id of a box | place + spot of a locker | car}`.
    fn a_thing_put(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        if let Some(b) = a["into"].as_str() {
            let b = self.thing(b).ok_or("нет такого ящика")?;
            let at = self.thing_pos(&b).ok_or("ящика здесь нет")?;
            if dist(at, p) > REACH {
                return Err("далеко до ящика".into());
            }
            let cap = self.thing_def(&b.kind).map_or(0.0, |d| d.cap);
            let used: f64 = self
                .region
                .person
                .things
                .iter()
                .filter(|x| matches!(&x.loc, TLoc::Box { id } if *id == b.id))
                .map(|x| self.thing_def(&x.kind).map_or(0.0, |d| d.vol))
                .sum();
            let vol = self.thing_def(&t.kind).map_or(0.0, |d| d.vol);
            if cap <= 0.0 || b.id == t.id || used + vol > cap + 1e-9 {
                return Err("не помещается".into());
            }
            self.thing_move(&t.id, TLoc::Box { id: b.id.clone() });
            return Ok(json!({"thing": t.id, "into": b.id}));
        }
        if let Some(car) = a["car"].as_str() {
            let i = self.fleet_index(car).ok_or("нет такой машины")?;
            let half = self.fleet_def(i).map_or(2.0, |d| d.len * 0.5);
            if dist(self.region.fleet.cars[i].pos, p) > half + REACH {
                return Err("далеко до машины".into());
            }
            self.thing_move(&t.id, TLoc::Car { car: car.into() });
            return Ok(json!({"thing": t.id, "car": car}));
        }
        let place = a["place"].as_str().ok_or("нет place")?;
        let id = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self
            .spot(place, id)
            .map(|(s, at)| (s, at))
            .ok_or("нет такого шкафа")?;
        if s["kind"].as_str() != Some("locker") {
            return Err("это не шкаф".into());
        }
        if dist(at, p) > REACH {
            return Err("далеко до шкафа".into());
        }
        self.thing_move(
            &t.id,
            TLoc::Locker {
                place: place.into(),
                id: id.into(),
            },
        );
        Ok(json!({"thing": t.id, "locker": id}))
    }

    /// `thing_use {thing?}`: drink, eat, heal, breathe, reload with it.
    fn a_thing_use(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let class = self
            .thing_def(&t.kind)
            .map(|d| d.class.clone())
            .unwrap_or_default();
        let needs = &self.region.data.needs;
        match class.as_str() {
            "drink" => {
                if t.ml <= 0 {
                    return Err("пусто: наполните из крана".into());
                }
                if self.region.person.water > 99.0 {
                    return Err("пить не хочется".into());
                }
                let sip = needs.sip_ml.min(t.ml);
                let up = sip as f64 / needs.ml_per_point.max(1) as f64;
                let p = &mut self.region.person;
                p.water = (p.water + up).min(100.0);
                let water = p.water;
                let left = t.ml - sip;
                if let Some(x) = p.get_mut(&t.id) {
                    x.ml = left;
                }
                self.fact("drink", json!({"thing": t.id, "ml": sip, "water": water}));
                Ok(json!({"used": "drink", "ml": sip, "left": left, "water": water}))
            }
            "food" => {
                let h = &mut self.fight.fighter;
                h.health = (h.health + 25).min(super::super::fight::HEALTH);
                let health = h.health;
                self.thing_gone(&t.id, "съедено");
                Ok(json!({"used": "food", "health": health}))
            }
            "med" => {
                let h = &mut self.fight.fighter;
                if h.health >= super::super::fight::HEALTH {
                    return Err("вы здоровы".into());
                }
                h.health = (h.health + 60).min(super::super::fight::HEALTH);
                let health = h.health;
                self.thing_gone(&t.id, "введено");
                Ok(json!({"used": "med", "health": health}))
            }
            "air" => {
                let p = &mut self.region.person;
                if p.air_s >= p.air_max_s - 30.0 {
                    return Err("воздуха в скафандре достаточно".into());
                }
                p.air_s = (p.air_s + AIR_BOTTLE_S).min(p.air_max_s);
                let air = p.air_s;
                self.thing_gone(&t.id, "воздух в скафандр");
                Ok(json!({"used": "air", "air_s": air}))
            }
            "ammo" => {
                self.fight.fighter.spares += 1;
                let spares = self.fight.fighter.spares;
                self.thing_gone(&t.id, "запасная батарея к карабину");
                Ok(json!({"used": "ammo", "spares": spares}))
            }
            "tool" | "weapon" => Err("наведите и нажмите левую кнопку".into()),
            _ => Err("этим нечего делать здесь".into()),
        }
    }

    /// Does the tap of a place run now? The node's name for a refusal.
    pub(crate) fn tap_runs(&self, place: &str) -> Res<String> {
        let node = self.node_of_place(place).ok_or("здесь нет воды")?;
        let cap = self
            .region
            .data
            .node(&node)
            .and_then(|n| n.cap.get("water"))
            .copied()
            .unwrap_or(0.0);
        let have = self.net_stock(&node, "water");
        if cap <= 0.0 || have / cap < TAP_MIN {
            return Err("кран сухой: воды в посёлке почти нет".into());
        }
        Ok(node)
    }

    /// Water out of a node's tank, millilitres; the tank counts thousandths
    /// of a unit, the rest is owed until it makes one.
    fn tap_take(&mut self, node: &str, ml: i64) {
        // A thousandth of a unit is unit_kg grams of water (1 g = 1 ml).
        let per = self
            .region
            .data
            .goods
            .get("water")
            .map_or(800, |g| g.unit_kg)
            .max(1);
        let owe = self
            .region
            .person
            .tap_ml
            .entry(node.to_string())
            .or_default();
        *owe += ml;
        let n = *owe / per;
        *owe -= n * per;
        if n > 0 {
            let _ = self.net_take(node, "water", n as f64 / 1000.0, "краны");
        }
    }

    /// The tap spot named by `place` and `spot`, within reach.
    fn tap_of(&self, a: &Value) -> Res<(String, String, i64)> {
        let p = self.actor_pos(a)?;
        let place = a["place"].as_str().ok_or("нет place")?;
        let id = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self.spot(place, id).ok_or("нет такого крана")?;
        if s["kind"].as_str() != Some("tap") {
            return Err("это не кран".into());
        }
        if dist(at, p) > REACH {
            return Err("далеко до крана".into());
        }
        let node = self.tap_runs(place)?;
        let price = if s["free"].as_bool() == Some(true) {
            0
        } else {
            s["price"].as_i64().unwrap_or(1)
        };
        Ok((node, id.to_string(), price))
    }

    /// A dry tap answers with a dry sound: `{dry: true}`, and that is a fact.
    fn tap_dry(&mut self, a: &Value) -> Option<Value> {
        let place = a["place"].as_str()?.to_string();
        let id = a["spot"].as_str()?.to_string();
        let p = self.actor_pos(a).ok()?;
        let (s, at) = self.spot(&place, &id)?;
        if s["kind"].as_str() != Some("tap") || dist(at, p) > REACH {
            return None;
        }
        self.node_of_place(&place)?;
        let reason = self.tap_runs(&place).err()?;
        self.fact("tap_dry", json!({"place": place, "tap": id}));
        self.story_done("tap_dry");
        Some(json!({"dry": true, "text": reason}))
    }

    /// `thing_fill {place, spot, thing?}`: hold it under a running tap: the
    /// water that ran since the last call goes in.
    fn a_thing_fill(&mut self, a: &Value) -> Res<Value> {
        if let Some(v) = self.tap_dry(a) {
            return Ok(v);
        }
        let (node, tap, price) = self.tap_of(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let max = self.thing_def(&t.kind).map_or(0, |d| d.ml);
        if max <= 0 {
            return Err("сюда воду не нальёшь".into());
        }
        if t.ml >= max {
            return Err("полная".into());
        }
        // The tap runs while it is held open: at most half a second a call.
        let run = (self.t - self.region.person.tap_t).clamp(0.05, 0.5);
        self.region.person.tap_t = self.t;
        let ml = ((TAP_ML_S * run) as i64).min(max - t.ml).max(1);
        // The price is for every started 250 ml of this filling.
        let q = |v: i64| (v + 249) / 250;
        let due = (q(t.ml + ml) - q(t.ml)) * price;
        if due > 0 {
            self.pay_node(&node, due, "вода из крана")?;
        }
        self.tap_take(&node, ml);
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.ml += ml;
        }
        let full = t.ml + ml >= max;
        if full {
            self.fact("filled", json!({"thing": t.id, "tap": tap, "ml": max}));
            self.story_done("tap_runs");
        }
        Ok(json!({"thing": t.id, "ml": t.ml + ml, "max": max, "full": full}))
    }

    /// `person_sip {place, spot}`: drink from the tap.
    fn a_person_sip(&mut self, a: &Value) -> Res<Value> {
        if let Some(v) = self.tap_dry(a) {
            return Ok(v);
        }
        let (node, tap, price) = self.tap_of(a)?;
        if self.region.person.water > 99.0 {
            return Err("пить не хочется".into());
        }
        if price > 0 {
            self.pay_node(&node, price, "глоток из крана")?;
        }
        let needs = &self.region.data.needs;
        let (sip, per) = (needs.sip_ml, needs.ml_per_point.max(1));
        self.tap_take(&node, sip);
        let p = &mut self.region.person;
        p.water = (p.water + sip as f64 / per as f64).min(100.0);
        let water = p.water;
        self.fact("drink", json!({"tap": tap, "ml": sip, "water": water}));
        self.story_done("tap_runs");
        Ok(json!({"water": water, "ml": sip}))
    }

    /// `vend_buy {thing: kind}` at a vend: into the hand or the pack.
    fn a_vend_buy(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal_within(p, "vend", 2.8)?;
        let kind = a["thing"].as_str().ok_or("нет thing")?.to_string();
        let d = self
            .thing_def(&kind)
            .cloned()
            .ok_or("такого здесь не продают")?;
        if d.price <= 0 {
            return Err("такого здесь не продают".into());
        }
        let node = self
            .node_of_place(&place)
            .unwrap_or_else(|| "settlement".into());
        let price = self.vend_price(&node, &kind);
        self.pay_node(&node, price, &format!("автомат: {}", d.name.to_lowercase()))?;
        if d.ml > 0 {
            self.tap_take(&node, d.ml);
        }
        let id = self.thing_make(&kind, Value::Null, TLoc::Gone);
        self.thing_give(&id);
        Ok(json!({"thing": id, "price": price}))
    }

    /// What a vend of a node asks for a thing: water and food follow the
    /// node's own shortage.
    pub(crate) fn vend_price(&self, node: &str, kind: &str) -> i64 {
        let Some(d) = self.thing_def(kind) else {
            return 0;
        };
        let good = match d.class.as_str() {
            "drink" => "water",
            "food" => "food",
            _ => return d.price,
        };
        let base = self
            .region
            .data
            .goods
            .get(good)
            .map_or(1, |g| g.base)
            .max(1);
        let now = self.net_price(node, good);
        if now <= 0 {
            return d.price;
        }
        ((d.price * now + base / 2) / base).max(1)
    }

    /// Damage to the player's body from anything but a gunman (no air, a
    /// crash, an explosion); the suit's armour takes part of a hit.
    pub(crate) fn hurt_player(&mut self, by: &str, dmg: i64, at: V3) {
        if dmg <= 0 {
            return;
        }
        self.player_hit(by, dmg, at);
    }

    // ----- the page's side -----

    fn thing_json(&self, t: &Thing) -> Value {
        let mut v = json!(t);
        v["g"] = json!(t.g());
        if let Some(d) = self.thing_def(&t.kind) {
            v["class"] = json!(d.class);
            v["vol"] = json!(d.vol);
            v["slot"] = json!(d.slot);
            if d.ml > 0 {
                v["ml_max"] = json!(d.ml);
            }
            if d.cap > 0.0 {
                v["cap"] = json!(d.cap);
            }
        }
        if let TLoc::World { pos, yaw } = &t.loc {
            v["pos"] = json!(pos);
            v["yaw"] = json!(yaw);
        }
        v
    }

    pub(crate) fn person_json(&self) -> Value {
        let p = &self.region.person;
        let one = |l: TLoc| {
            p.things
                .iter()
                .find(|t| t.loc == l)
                .map_or(Value::Null, |t| self.thing_json(t))
        };
        let of = |f: &dyn Fn(&TLoc) -> bool| -> Vec<Value> {
            p.things
                .iter()
                .filter(|t| f(&t.loc))
                .map(|t| self.thing_json(t))
                .collect()
        };
        let mut back = one(TLoc::Back);
        if back.is_object() {
            back["items"] = json!(of(&|l| *l == TLoc::Pack));
        }
        let mut lockers = serde_json::Map::new();
        for t in &p.things {
            if let TLoc::Locker { place, id } = &t.loc {
                let e = lockers
                    .entry(format!("{place}/{id}"))
                    .or_insert_with(|| json!([]));
                if let Some(l) = e.as_array_mut() {
                    l.push(self.thing_json(t));
                }
            }
        }
        // What lies within 70 m (and what is in the boxes among it).
        let mut world: Vec<Value> = Vec::new();
        if let Some(e) = p.eyes {
            for t in &p.things {
                if let TLoc::World { pos, .. } = &t.loc
                    && dist(*pos, e) < 70.0
                {
                    let mut v = self.thing_json(t);
                    if v["cap"].is_number() {
                        v["items"] = json!(of(&|l| matches!(l, TLoc::Box { id } if *id == t.id)));
                    }
                    world.push(v);
                }
            }
        }
        let mut hands = one(TLoc::Hands);
        if hands.is_object() && hands["cap"].is_number() {
            let id = hands["id"].as_str().unwrap_or("").to_string();
            hands["items"] = json!(of(&|l| matches!(l, TLoc::Box { id: b } if *b == id)));
        }
        let (vol, vol_max) = self.pack_volume();
        let g = self.carried_g();
        // Load and thirst slow the body (the page walks it).
        let heavy = ((g as f64 / 1000.0 - 18.0) / 150.0).clamp(0.0, 0.35);
        let belt: Vec<Value> = (0..BELT).map(|slot| one(TLoc::Belt { slot })).collect();
        json!({
            "water": p.water, "air_s": p.air_s, "air_max_s": p.air_max_s,
            "breathing": if p.room { "room" } else { "suit" },
            "health": self.fight.fighter.health,
            "hand": one(TLoc::Hand), "hands": hands,
            "belt": belt, "sling": one(TLoc::Sling), "hip": one(TLoc::Hip), "back": back,
            "mass_g": g, "vol": vol, "vol_max": vol_max, "lamp": p.lamp,
            "world": world, "lockers": lockers,
            "slow": 1.0 - heavy, "can_run": p.water >= DRY && !hands.is_object() && g <= RUN_G,
        })
    }

    pub(crate) fn person_setup(&mut self, scenario: &str, _stage: &str) -> Option<Res<Value>> {
        if scenario != "story_water" {
            return None;
        }
        self.region.person.water = 18.0;
        let _ = self.story_begin("water");
        Some(Ok(json!({"place": "hostel", "bed": "hostel_bed_1"})))
    }

    /// Where the person is this frame: eyes (system frame), mode (0 on foot,
    /// 1 in the pilot's seat, 2 in a vehicle, 3 sitting, 4 lying), running,
    /// crouching, aboard the ship.
    pub fn set_person(&mut self, v: &[f64]) {
        if v.len() < 7 || !v.iter().all(|x| x.is_finite()) {
            return;
        }
        let p = &mut self.region.person;
        p.eyes = Some([v[0], v[1], v[2]]);
        p.mode = v[3].clamp(0.0, 4.0) as u8;
        p.run = v[4] > 0.5;
        p.crouch = v[5] > 0.5;
        p.aboard = v[6] > 0.5;
    }
}

/// Is a place-local point in a zone's box?
pub(crate) fn in_box(z: &Value, l: V3) -> bool {
    let (Some(a), Some(b)) = (local3(&z["min"]), local3(&z["max"])) else {
        return false;
    };
    (0..3).all(|i| l[i] >= a[i] - 1e-6 && l[i] <= b[i] + 1e-6)
}

/// The feet under the eyes of a standing body.
pub(crate) fn feet(eyes: V3, up: V3) -> V3 {
    mad(eyes, scale(up, 1.0), -1.7)
}

#[cfg(test)]
mod tests {
    use super::super::super::World;
    use super::*;

    fn at(w: &World, l: V3) -> V3 {
        w.places.get("settlement").unwrap().frame.to_system(l)
    }

    #[test]
    fn a_thing_is_in_one_place_and_water_is_counted() {
        let mut w = World::new(1);
        let eye = at(&w, [0.0, 1.7, 312.0]);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let act = |w: &mut World, mut a: Value| {
            a["actor_pos"] = json!(eye);
            w.act(&a)
        };
        // The canteen of the belt into the hand, a sip, back on the belt.
        let r = act(&mut w, json!({"kind": "thing_draw", "slot": 0}));
        assert_eq!(r["ok"], true, "{r}");
        let t = w.thing_in_hand().unwrap();
        assert_eq!(t.kind, "canteen");
        assert_eq!(t.ml, 250);
        let before = w.region.person.water;
        let r = act(&mut w, json!({"kind": "thing_use"}));
        assert_eq!(r["ml"], 125, "{r}");
        assert!(w.region.person.water > before + 9.0);
        assert_eq!(w.thing_in_hand().unwrap().g(), 300 + 125);
        let r = act(&mut w, json!({"kind": "thing_stow"}));
        assert_eq!(r["to"]["at"], "belt", "{r}");
        assert!(w.thing_in_hand().is_none());
        // A thing put down lies on the floor under the aim, and comes back.
        act(&mut w, json!({"kind": "thing_draw", "slot": 0}));
        let aim = at(&w, [0.6, 0.4, 311.0]);
        let r = act(&mut w, json!({"kind": "thing_drop", "pos": aim}));
        assert_eq!(r["ok"], true, "{r}");
        let id = r["thing"].as_str().unwrap().to_string();
        let l = w
            .places
            .get("settlement")
            .unwrap()
            .frame
            .to_local(w.thing_pos(&w.thing(&id).unwrap()).unwrap());
        assert!(l[1].abs() < 1e-3, "on the floor: {l:?}");
        let far = at(&w, [0.0, 1.7, 306.0]);
        let r = w.act(&json!({"kind": "thing_take", "thing": id, "actor_pos": far}));
        assert_eq!(r["ok"], false);
        let r = act(&mut w, json!({"kind": "thing_take", "thing": id}));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(w.econ.money_sum(), 0);
    }

    #[test]
    fn the_suit_holds_air_outside_and_the_dome_fills_it() {
        let mut w = World::new(1);
        let inside = at(&w, [0.0, 1.7, 312.0]);
        let outside = at(&w, [0.0, 1.7, 700.0]);
        assert!(w.air_at(inside));
        assert!(!w.air_at(outside));
        w.set_person(&[outside[0], outside[1], outside[2], 0.0, 0.0, 0.0, 0.0]);
        let a0 = w.region.person.air_s;
        for _ in 0..600 {
            w.person_tick(0.1);
        }
        assert!((a0 - w.region.person.air_s - 60.0).abs() < 1e-6);
        w.set_person(&[inside[0], inside[1], inside[2], 0.0, 0.0, 0.0, 0.0]);
        w.person_tick(1.0);
        assert!(w.region.person.air_s > a0 - 1.0);
        // Without air health falls.
        w.set_person(&[outside[0], outside[1], outside[2], 0.0, 0.0, 0.0, 0.0]);
        w.region.person.air_s = 0.0;
        for _ in 0..50 {
            w.person_tick(0.1);
        }
        assert!(w.fight.fighter.health < 100 || w.fight.fighter.armour < 20);
    }
}
