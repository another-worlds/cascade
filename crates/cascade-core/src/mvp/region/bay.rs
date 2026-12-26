//! The compartment of spares in the bed of the rover (docs/tasks/2026-12-24-
//! field-diagnostics.md, «Запасные»): eighteen nests, one for every unit of its
//! six machines. A workshop puts it in and takes it out; with it no crate stands
//! in the bed and less of loose things goes in. What is in a nest is one thing:
//! by the hand it goes into the diagnostic case and back, and a spent one is
//! bought again. Taken out, it waits at the workshop with all that lies in it.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist};
use super::person::{TLoc, Thing};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

/// Spares that lie on the lid, when their own nest is full: a case full of
/// others gave them back.
const LID: usize = 3;
/// The debugger's starts of the scenario `bay`.
pub const STAGES: &[&str] = &["shop", "full"];

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct BayData {
    /// Which vehicles take it, and where the middle of its floor is, metres.
    pub cars: BTreeMap<String, V3>,
    /// The empty box, credits.
    pub price: i64,
    /// What it takes of the bed, litres.
    pub litres: f64,
    /// The hand reaches so far to the drawer, metres.
    pub reach: f64,
    /// Whose units have a nest in it.
    pub machines: Vec<String>,
}

#[derive(Clone, Debug, Default)]
pub struct Bay {
    /// In which vehicle it stands, and what lies in it: `<machine>/<unit>`.
    pub on: BTreeMap<String, Vec<String>>,
    /// Bought, but out of a vehicle: (the workshop where it waits, what lies in it).
    pub kept: Vec<(String, Vec<String>)>,
}

impl World {
    /// Every nest, in the order of the columns.
    fn bay_nests(&self) -> Vec<(String, i64)> {
        let machines = &self.region.forge.data.machines;
        let of = |m: &String| {
            let units = machines
                .get(m)
                .into_iter()
                .flat_map(|x| x.units.iter().take(3));
            let list: Vec<_> = units.map(|u| (format!("{m}/{}", u.id), u.price)).collect();
            list
        };
        let bay = &self.region.diag.data.bay;
        bay.machines.iter().flat_map(of).collect()
    }

    /// Litres that the compartment takes of the bed of a vehicle.
    pub(crate) fn bay_litres(&self, car: &str) -> f64 {
        let on = self.region.bay.on.contains_key(car);
        if on {
            self.region.diag.data.bay.litres
        } else {
            0.0
        }
    }

    /// The vehicle of an act: it takes the box, it stands, the hand reaches.
    fn bay_car(&self, a: &Value) -> Res<(usize, V3)> {
        let p = self.actor_pos(a)?;
        let i = (a["car"].as_str())
            .and_then(|id| self.fleet_index(id))
            .ok_or("нет такой машины")?;
        let d = &self.region.diag.data.bay;
        let c = &self.region.fleet.cars[i];
        let at = *d.cars.get(&c.kind).ok_or("в эту машину отсек не встаёт")?;
        if c.owner != "player" && !c.rented {
            return Err("это не ваша машина".into());
        }
        if c.v.abs() > 0.3 {
            return Err("машина едет".into());
        }
        if dist(c.to_system(at), p) > d.reach {
            return Err("далеко до кузова".into());
        }
        Ok((i, p))
    }

    pub(crate) fn bay_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "bay_fit" => self.a_bay_fit(a),
            "bay_fill" => self.a_bay_fill(a),
            "bay_take" => self.a_bay_take(a),
            _ => return None,
        })
    }

    /// `bay_fit {car, on}`: a workshop puts the box into the bed, or takes it
    /// out with all that lies in it and keeps it. A new one is bought empty.
    fn a_bay_fit(&mut self, a: &Value) -> Res<Value> {
        let (i, p) = self.bay_car(a)?;
        let node =
            (self.repair_shop(p)).ok_or("отсек ставят в мастерской: в гараже или в мехцехе")?;
        let id = self.region.fleet.cars[i].id.clone();
        if !a["on"].as_bool().unwrap_or(true) {
            let had = (self.region.bay.on.remove(&id)).ok_or("отсека в кузове нет")?;
            let shop = self.shelf_near(p).unwrap_or("garage").to_string();
            self.region.bay.kept.push((shop, had));
            self.fact("bay_out", json!({"car": id}));
            return Ok(json!({"car": id, "on": false}));
        }
        if self.region.bay.on.contains_key(&id) {
            return Err("отсек уже стоит".into());
        }
        let cell = self.car_bed(i).ok_or("в этой машине нет места")?;
        if self.fleet_cells(i).get(cell).is_some_and(Option::is_some) {
            return Err("в кузове ящик груза: с ним отсек не встаёт".into());
        }
        let room = super::person::BED_L - self.region.diag.data.bay.litres;
        if self.car_bed_used(&id) > room {
            return Err(format!(
                "в кузове много вещей: оставьте не больше {room:.0} л"
            ));
        }
        let here = self.bay_kept(p);
        let kept = here.map(|k| self.region.bay.kept.remove(k).1);
        let paid = if kept.is_some() {
            0
        } else {
            self.region.diag.data.bay.price
        };
        if paid > 0 {
            self.pay_node(&node, paid, "отсек запасных")?;
        }
        self.region
            .bay
            .on
            .insert(id.clone(), kept.unwrap_or_default());
        self.fact("bay_in", json!({"car": id, "paid": paid}));
        Ok(json!({"car": id, "on": true, "paid": paid}))
    }

    /// The box of his that waits at the workshop near this point.
    fn bay_kept(&self, p: V3) -> Option<usize> {
        let shop = self.shelf_near(p)?;
        self.region.bay.kept.iter().position(|k| k.0 == shop)
    }

    /// What fills the empty nests here for the money that he has: (the keys,
    /// their price together, how many the shelf has not, how many are too dear).
    fn bay_wants(&self, p: V3, car: &str, one: Option<&str>) -> (Vec<String>, i64, [usize; 2]) {
        let shop = self.shelf_near(p).unwrap_or("works");
        let have = self.region.bay.on.get(car).cloned().unwrap_or_default();
        let money = self.econ.accounts.get("player").copied().unwrap_or(0);
        let (mut keys, mut sum, mut none) = (Vec::new(), 0, [0, 0]);
        for (key, price) in self.bay_nests() {
            if have.contains(&key) || one.is_some_and(|k| k != key) {
                continue;
            }
            // The works make all of them out of one store of parts.
            let taken = if shop == "works" {
                keys.len() as i64
            } else {
                0
            };
            if self.shelf_have(shop, &key) <= taken {
                none[0] += 1;
                continue;
            }
            if sum + price > money {
                none[1] += 1;
                continue;
            }
            sum += price;
            keys.push(key);
        }
        (keys, sum, none)
    }

    /// `bay_fill {car, unit?}`: that nest, or every empty one that he can pay
    /// for, is filled from the shelf at its price.
    fn a_bay_fill(&mut self, a: &Value) -> Res<Value> {
        let (i, p) = self.bay_car(a)?;
        let node =
            (self.repair_shop(p)).ok_or("запасные берут в мастерской: в гараже или в мехцехе")?;
        let id = self.region.fleet.cars[i].id.clone();
        if !self.region.bay.on.contains_key(&id) {
            return Err("отсека в кузове нет".into());
        }
        let (keys, paid, none) = self.bay_wants(p, &id, a["unit"].as_str());
        if keys.is_empty() {
            let why = match none {
                [0, 0] => "все гнёзда полны",
                [_, 0] => "на полке этих запасных нет",
                _ => "не хватает денег",
            };
            return Err(why.into());
        }
        self.pay_node(&node, paid, "запасные в отсек")?;
        let shop = self.shelf_near(p).unwrap_or("works");
        for key in &keys {
            self.shelf_take(shop, key, "продано")?;
        }
        let n = keys.len();
        self.region
            .bay
            .on
            .entry(id.clone())
            .or_default()
            .extend(keys);
        self.fact("bay_fill", json!({"car": id, "n": n, "paid": paid}));
        Ok(json!({"n": n, "paid": paid, "none": none[0], "dear": none[1]}))
    }

    /// The case that takes a spare: his own, in the hand, else put down within
    /// reach. Not the repairman's, not one that rides in its place in a cab.
    fn bay_kit(&self, p: V3) -> Res<Thing> {
        let d = &self.region.diag.data;
        let near = |t: &&Thing| {
            let stands = matches!(t.loc, TLoc::World { .. } | TLoc::On { .. });
            let far = |q| dist(q, p) >= d.bay.reach + 0.8;
            t.kind == d.kit.thing
                && t.id != self.region.aid.kit
                && (t.carried() || stands && !self.thing_pos(t).is_none_or(far))
        };
        let things = &self.region.person.things;
        let hand = things.iter().filter(near).find(|t| t.carried());
        Ok(hand
            .or_else(|| things.iter().find(near))
            .cloned()
            .ok_or("запасной кладут в диагностический кейс: возьмите его")?)
    }

    /// `bay_take {car, unit: "<machine>/<unit>"}`: the spare goes into the case,
    /// what lay in that nest of the case comes back into the drawer; from an
    /// empty nest's place the same act lays the spare of the case back.
    fn a_bay_take(&mut self, a: &Value) -> Res<Value> {
        let (i, p) = self.bay_car(a)?;
        let id = self.region.fleet.cars[i].id.clone();
        let key = a["unit"].as_str().ok_or("нет unit")?.to_string();
        let (m, u) = key.split_once('/').ok_or("нет unit")?;
        let nest = (self.region.forge.data.machines.get(m))
            .and_then(|x| x.units.iter().take(3).position(|x| x.id == u))
            .filter(|_| self.bay_nests().iter().any(|n| n.0 == key))
            .ok_or("такого гнезда в отсеке нет")?;
        let has = self
            .region
            .bay
            .on
            .get(&id)
            .ok_or("отсека в кузове нет")?
            .clone();
        let kit = self.bay_kit(p)?;
        let mut nests = self.diag_nests(&kit);
        nests.resize(3, String::new());
        let mut left = has;
        let one = left.iter().rposition(|k| *k == key);
        if let Some(one) = one {
            left.remove(one);
            let old = std::mem::replace(&mut nests[nest], key.clone());
            if old == key {
                return Err("такой запасной уже в кейсе".into());
            }
            if !old.is_empty() {
                if !self.bay_nests().iter().any(|n| n.0 == old) {
                    return Err("для той детали, что в кейсе, здесь нет гнезда".into());
                }
                // Its nest is full already: it lies on the lid, a few find room.
                let twice = |k: &String| left.iter().filter(|x| *x == k).count() > 1;
                let lid = self.bay_nests().iter().filter(|n| twice(&n.0)).count();
                if left.contains(&old) && (lid >= LID || twice(&old)) {
                    return Err("на крышке отсека больше нет места".into());
                }
                left.push(old);
            }
        } else {
            let k = (nests.iter().position(|n| *n == key))
                .ok_or("гнездо пустое: запасной докупают в мастерской")?;
            nests[k] = String::new();
            left.push(key.clone());
        }
        self.diag_write(&kit.id, |m| m["nests"] = json!(nests));
        self.region.bay.on.insert(id.clone(), left);
        self.fact(
            "bay_take",
            json!({"car": id, "unit": key, "out": one.is_some(), "kit": kit.id}),
        );
        Ok(json!({"unit": key, "out": one.is_some(), "kit": kit.id}))
    }

    /// A rented vehicle went back: its box waits at the garage.
    pub(crate) fn bay_tick(&mut self) {
        let mine = |id: &String| {
            (self.fleet_index(id)).is_some_and(|i| {
                let c = &self.region.fleet.cars[i];
                c.owner == "player" || c.rented
            })
        };
        let gone: Vec<String> = (self.region.bay.on.keys())
            .filter(|id| !mine(id))
            .cloned()
            .collect();
        for id in gone {
            if let Some(had) = self.region.bay.on.remove(&id) {
                self.region.bay.kept.push(("garage".into(), had));
                self.fact("bay_out", json!({"car": id}));
            }
        }
    }

    /// `bay`: a rover with a broken battery before the workshop and its case
    /// beside; `shop`: no box yet, `full`: the box in the bed, every nest full.
    pub(crate) fn bay_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "bay" || !STAGES.contains(&stage) {
            return None;
        }
        self.region.bay = Bay::default();
        let r = self.diag_setup("diag", "rover_battery")?;
        if let (Ok(v), "full") = (&r, stage) {
            let all = self.bay_nests().into_iter().map(|n| n.0).collect();
            let car = v["car"].as_str().unwrap_or("").to_string();
            self.region.bay.on.insert(car, all);
        }
        Some(r)
    }

    /// For the page: what lies where, and what the workshop asks here.
    pub(crate) fn bay_json(&self) -> Value {
        let b = &self.region.bay;
        let p = self.region.person.eyes.unwrap_or_default();
        let shop = self.region.person.eyes.is_some() && self.repair_shop(p).is_some();
        let fill = |car: &String| {
            let (keys, paid, none) = self.bay_wants(p, car, None);
            json!({"n": keys.len(), "paid": paid, "none": none[0], "dear": none[1]})
        };
        let asks: BTreeMap<&String, Value> = if shop {
            b.on.keys().map(|k| (k, fill(k))).collect()
        } else {
            BTreeMap::new()
        };
        let here = usize::from(shop && self.bay_kept(p).is_some());
        let price = if here == 0 {
            self.region.diag.data.bay.price
        } else {
            0
        };
        json!({"on": b.on, "kept": here, "kit": self.bay_kit(p).ok().map(|t| t.id), "shop": shop, "price": price, "fill": asks})
    }
}

#[cfg(test)]
mod tests;
