//! The cab of a vehicle (ADR 0097): places where a thing rides, within the
//! reach of who sits there. The diagnostic case stands between the seats, a
//! long weapon hangs under the ceiling, a bottle stands in its ring.
//!
//! What a vehicle carries from the factory is not made before a hand takes
//! it: until then the place only says what lies in it, so a district full of
//! vehicles keeps no list of their bottles.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist};
use super::data::ThingDef;
use super::person::{TLoc, Thing};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

pub const CABIN_JSON: &str = include_str!("../../../data/mvp-cabin.json");

pub fn fixed() -> Value {
    serde_json::from_str(CABIN_JSON).unwrap_or(Value::Null)
}

/// One place for a thing in a cab.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct HoldDef {
    pub name: String,
    /// The middle of what rides there, the vehicle's metres.
    pub p: V3,
    pub kinds: Vec<String>,
    pub slots: Vec<String>,
    /// The longest thing it holds, centimetres; 0: any.
    pub cm: i64,
    /// The kind that every such vehicle has there from the factory.
    pub gives: String,
}

impl HoldDef {
    fn takes(&self, kind: &str, d: &ThingDef) -> bool {
        self.kinds.iter().any(|k| k == kind) || self.slots.contains(&d.slot)
    }
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CabinData {
    /// From the eyes of who sits there, metres.
    pub reach: f64,
    /// From the open door, standing beside the vehicle.
    pub door: f64,
    /// Kind of vehicle → its places.
    pub holds: BTreeMap<String, BTreeMap<String, HoldDef>>,
}

#[derive(Clone, Debug, Default)]
pub struct Cabin {
    pub data: CabinData,
    /// `<vehicle>/<place>`: what lay there from the factory was taken.
    pub given: BTreeSet<String>,
}

impl Cabin {
    pub fn load() -> Cabin {
        Cabin {
            data: serde_json::from_str(CABIN_JSON).expect("data/mvp-cabin.json parses"),
            ..Cabin::default()
        }
    }
}

impl World {
    fn cabin_hold(&self, car: &str, hold: &str) -> Option<&HoldDef> {
        let c = &self.region.fleet.cars[self.fleet_index(car)?];
        self.region.cabin.data.holds.get(&c.kind)?.get(hold)
    }

    /// Where a place of a cab is, system frame.
    pub(crate) fn cabin_pos(&self, car: &str, hold: &str) -> Option<V3> {
        let h = self.cabin_hold(car, hold)?;
        let c = &self.region.fleet.cars[self.fleet_index(car)?];
        Some(c.to_system(h.p))
    }

    /// The thing that rides in a place.
    pub(crate) fn cabin_thing(&self, car: &str, hold: &str) -> Option<&Thing> {
        let here =
            |t: &&Thing| matches!(&t.loc, TLoc::Hold { car: c, hold: h } if c == car && h == hold);
        self.region.person.things.iter().find(here)
    }

    /// What lies in a place from the factory and no hand has taken yet.
    fn cabin_new(&self, car: &str, hold: &str) -> Option<&str> {
        let h = self.cabin_hold(car, hold)?;
        let fresh = !h.gives.is_empty()
            && !(self.region.cabin.given).contains(&format!("{car}/{hold}"))
            && self.cabin_thing(car, hold).is_none();
        fresh.then_some(h.gives.as_str())
    }

    /// The nests of a diagnostic case that no hand has taken out yet.
    pub(crate) fn cabin_fresh(&self, car: &str) -> Option<Vec<String>> {
        self.cabin_new(car, "dock")?;
        let full = self.diag_full(car);
        let nests = full["nests"].as_array()?.iter();
        Some(
            nests
                .filter_map(|n| n.as_str().map(str::to_string))
                .collect(),
        )
    }

    /// Is the diagnostic case of this vehicle in its place?
    pub(crate) fn cabin_has(&self, car: &str, hold: &str) -> bool {
        self.cabin_thing(car, hold).is_some() || self.cabin_new(car, hold).is_some()
    }

    /// The passport of a thing from the factory.
    fn cabin_extra(&self, car: &str, kind: &str) -> Value {
        if kind == self.region.diag.data.kit.thing {
            return json!({"module": self.diag_full(car)});
        }
        Value::Null
    }

    /// The vehicle and the place that an act names, for who sits there.
    fn cabin_at(&self, a: &Value) -> Res<(String, String)> {
        let p = self.actor_pos(a)?;
        let car = a["car"].as_str().ok_or("нет car")?;
        let hold = a["hold"].as_str().ok_or("нет hold")?;
        let at = self.cabin_pos(car, hold).ok_or("здесь нет такого места")?;
        let i = self.fleet_index(car).ok_or("нет такой машины")?;
        let inside = self.region.fleet.player.is_some_and(|(k, _)| k == i);
        // The case one reaches from the open door too, when the vehicle stands
        // and is not shut; what is under the roof only from the seat.
        let c = &self.region.fleet.cars[i];
        let door = hold == "dock" && !c.locked && c.speed().abs() < 0.3;
        if !inside && (!door || self.region.fleet.player.is_some()) {
            return Err("это берут с сиденья: сядьте в машину".into());
        }
        let d = &self.region.cabin.data;
        let reach = if inside { d.reach } else { d.door };
        let d = dist(at, p);
        if d > reach {
            return Err(format!("далеко: {d:.1} м, нужно {reach} м"));
        }
        Ok((car.into(), hold.into()))
    }

    pub(crate) fn cabin_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "cabin_take" => self.a_cabin_take(a),
            "cabin_put" => self.a_cabin_put(a),
            _ => return None,
        })
    }

    /// `cabin_take {car, hold}`: what rides in the place, into the hand.
    fn a_cabin_take(&mut self, a: &Value) -> Res<Value> {
        let (car, hold) = self.cabin_at(a)?;
        if let Some(id) = self.cabin_thing(&car, &hold).map(|t| t.id.clone()) {
            return self.thing_to_hand(&id);
        }
        let kind = self.cabin_new(&car, &hold).ok_or("здесь пусто")?;
        let kind = kind.to_string();
        let extra = self.cabin_extra(&car, &kind);
        let loc = TLoc::Hold {
            car: car.clone(),
            hold: hold.clone(),
        };
        let id = self.thing_make(&kind, extra, loc);
        let r = self.thing_to_hand(&id);
        if r.is_ok() {
            self.region.cabin.given.insert(format!("{car}/{hold}"));
        } else {
            self.region.person.things.retain(|t| t.id != id);
        }
        r
    }

    /// `cabin_put {car, hold}`: what the hand holds, into the place.
    fn a_cabin_put(&mut self, a: &Value) -> Res<Value> {
        let (car, hold) = self.cabin_at(a)?;
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        let h = (self.cabin_hold(&car, &hold).cloned()).ok_or("здесь нет такого места")?;
        let d = self.thing_def(&t.kind).ok_or("нет такой вещи")?;
        if !h.takes(&t.kind, d) {
            return Err(format!(
                "{}: эта вещь сюда не встанет",
                h.name.to_lowercase()
            ));
        }
        let cm = self.thing_cm(&t);
        if h.cm > 0 && cm > h.cm {
            return Err(format!("не войдёт по длине: {cm} см, место {} см", h.cm));
        }
        if self.cabin_has(&car, &hold) {
            return Err("место занято".into());
        }
        let to = TLoc::Hold {
            car: car.clone(),
            hold: hold.clone(),
        };
        self.thing_move(&t.id, to);
        Ok(json!({"thing": t.id, "car": car, "hold": hold}))
    }

    /// The places of the cabs near by and what is in each; what no hand has
    /// taken yet is named `new:<vehicle>/<place>`.
    pub(crate) fn cabin_json(&self) -> Value {
        let g = &self.region.cabin;
        let mut cars = serde_json::Map::new();
        let Some(e) = self.region.person.eyes else {
            return json!({"cars": cars});
        };
        for c in &self.region.fleet.cars {
            let Some(holds) = g.data.holds.get(&c.kind) else {
                continue;
            };
            if c.hidden || dist(c.pos, e) > 40.0 {
                continue;
            }
            let mut v = serde_json::Map::new();
            for hold in holds.keys() {
                let new = || {
                    let kind = self.cabin_new(&c.id, hold)?;
                    let mut t = self.thing_blank(kind, &self.cabin_extra(&c.id, kind))?;
                    t.id = format!("new:{}/{hold}", c.id);
                    Some(self.thing_public(&t))
                };
                let t = self.cabin_thing(&c.id, hold).map(|t| self.thing_public(t));
                v.insert(hold.clone(), json!(t.or_else(new)));
            }
            cars.insert(c.id.clone(), Value::Object(v));
        }
        json!({"cars": cars})
    }

    /// A vehicle of a debugger's start begins anew: nothing rides in it but
    /// what the factory gives.
    pub(crate) fn cabin_forget(&mut self, car: &str) {
        let of = format!("{car}/");
        self.region.cabin.given.retain(|k| !k.starts_with(&of));
        let here = |t: &Thing| matches!(&t.loc, TLoc::Hold { car: c, .. } if c == car);
        self.region.person.things.retain(|t| !here(t));
    }

    /// A thing into a place at once (the debugger's starts).
    pub(crate) fn cabin_load(&mut self, car: &str, hold: &str, kind: &str) -> String {
        let loc = TLoc::Hold {
            car: car.into(),
            hold: hold.into(),
        };
        self.thing_make(kind, self.cabin_extra(car, kind), loc)
    }
}

#[cfg(test)]
mod tests;
