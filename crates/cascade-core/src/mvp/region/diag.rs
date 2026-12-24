//! Diagnostics by hand (ADR 0097): the case, its place on the vehicle, the
//! code of a machine and the adviser on the laptop.
//!
//! A vehicle with a service box carries a diagnostic case in it: a laptop on
//! a tripod with a panel of tools. It is a thing like any other: it is taken
//! out of the box, carried, put down beside the machine and unfolded there;
//! without it nothing is measured and there are no spares. A code names what
//! the vehicle feels, never the cause; the driver's screen, the strip on the
//! machine's cover and the laptop say the same code. The adviser weighs three
//! kinds of evidence (how often a cause happens, what the eyes saw, what the
//! probes read) and says a share for each cause and why; it can be wrong when
//! the eyes were.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{Quat, V3, dist};
use super::forge::repair::Repair;
use super::person::{TLoc, Thing};
use super::vehicle::Rot;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

pub const DIAG_JSON: &str = include_str!("../../../data/mvp-diag.json");

/// The debugger's starts: at the wheel of a rover that runs hot, and beside
/// the same rover with the case unfolded.
pub const STAGES: &[&str] = &["rover_cooler", "rover_cooler_kit"];
/// What the vehicle of a start is called: the next start takes it away.
const STAND: &str = "Учебный вездеход";
/// A reading that a cause does not give still weighs a little: probes slip.
const HIT: i64 = 97;
const MISS: i64 = 1;

pub fn fixed() -> Value {
    serde_json::from_str(DIAG_JSON).unwrap_or(Value::Null)
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct KitDef {
    pub thing: String,
    /// The cables of the open case reach this far from it, metres.
    pub near: f64,
    /// From the eyes to the case or the box, metres.
    pub reach: f64,
}

/// The service box on a kind of vehicle, in its metres.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct BoxDef {
    pub p: V3,
    pub yaw: f64,
    pub size: V3,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct AnswerDef {
    pub id: String,
    pub name: String,
}

/// What the program asks the eyes.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct AskDef {
    pub text: String,
    pub answers: Vec<AnswerDef>,
}

/// What the program knows of a cause: how often it happens and what the eyes
/// see with it, percent.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CauseOdds {
    pub prior: i64,
    pub eye: BTreeMap<String, i64>,
    pub why: String,
}

/// The code of a machine: a sign, not a cause.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CodeDef {
    pub code: String,
    pub sign: String,
    /// What the driver's screen adds to it.
    pub drive: String,
    pub ask: AskDef,
    pub causes: BTreeMap<String, CauseOdds>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct DiagData {
    pub kit: KitDef,
    #[serde(rename = "box")]
    pub boxes: BTreeMap<String, BoxDef>,
    pub clear_s: f64,
    /// Machine → its code.
    pub codes: BTreeMap<String, CodeDef>,
}

/// The part's state: which boxes stand open, which vehicles have shown their
/// case once (it is a thing since then), which codes went out lately.
#[derive(Clone, Debug, Default)]
pub struct Diag {
    pub data: DiagData,
    pub open: BTreeSet<String>,
    pub given: BTreeSet<String>,
    /// Vehicle → (code, what is well again, when).
    pub cleared: BTreeMap<String, (String, String, f64)>,
}

impl Diag {
    pub fn load() -> Diag {
        Diag {
            data: serde_json::from_str(DIAG_JSON).expect("data/mvp-diag.json parses"),
            ..Diag::default()
        }
    }
}

/// Whole shares of a hundred by weight; the largest remainders take what is
/// left over.
pub fn shares(w: &[i64]) -> Vec<i64> {
    let sum: i64 = w.iter().sum();
    if sum <= 0 {
        return vec![0; w.len()];
    }
    let mut out: Vec<i64> = w.iter().map(|x| x * 100 / sum).collect();
    let mut rest: Vec<usize> = (0..w.len()).collect();
    rest.sort_by_key(|i| (-(w[*i] * 100 % sum), *i));
    let left = 100 - out.iter().sum::<i64>();
    for i in rest.into_iter().take(left.max(0) as usize) {
        out[i] += 1;
    }
    out
}

fn is_open(t: &Thing) -> bool {
    t.module.as_ref().is_some_and(|m| m["open"] == true)
}

impl World {
    /// Is it a machine with a cover of its own, always on its vehicle, that
    /// one opens when one wants to?
    pub(crate) fn diag_house(&self, car: &str, part: &str) -> bool {
        self.fleet_index(car).is_some_and(|i| {
            let kind = &self.region.fleet.cars[i].kind;
            let places = &self.region.forge.data.nodes.places;
            places
                .get(kind)
                .and_then(|p| p.get(part))
                .is_some_and(|x| x.house)
        })
    }

    /// Where the service box of a vehicle is, system frame.
    fn diag_box_pos(&self, car: &str) -> Option<V3> {
        let c = &self.region.fleet.cars[self.fleet_index(car)?];
        let b = self.region.diag.data.boxes.get(&c.kind)?;
        Some(c.to_system(b.p))
    }

    /// The case that lies in a vehicle's box.
    fn diag_in_box(&self, car: &str) -> Option<&Thing> {
        let here = |t: &&Thing| matches!(&t.loc, TLoc::Bay { car: c } if c == car);
        self.region.person.things.iter().find(here)
    }

    /// Where a thing in a box is.
    pub(crate) fn diag_bay_pos(&self, car: &str) -> Option<V3> {
        self.diag_box_pos(car)
    }

    /// The unfolded case whose cables reach a point: the nearest one.
    pub(crate) fn diag_desk(&self, at: V3) -> Option<&Thing> {
        let k = &self.region.diag.data.kit;
        let far = |t: &Thing| self.thing_pos(t).map_or(f64::MAX, |p| dist(p, at));
        let ours = |t: &&Thing| t.kind == k.thing && is_open(t) && !t.carried();
        self.region
            .person
            .things
            .iter()
            .filter(ours)
            .map(|t| (far(t), t))
            .filter(|(d, _)| *d <= k.near)
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|(_, t)| t)
    }

    /// Why a thing cannot leave its place: an unfolded case, a shut box.
    pub(crate) fn diag_holds(&self, t: &Thing) -> Option<String> {
        if let TLoc::Bay { car } = &t.loc
            && !self.region.diag.open.contains(car)
        {
            return Some("сначала откройте ящик".into());
        }
        (t.kind == self.region.diag.data.kit.thing && is_open(t))
            .then(|| "кейс раскрыт: сначала сложите его".into())
    }

    pub(crate) fn diag_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "diag_box" => self.a_diag_box(a),
            "diag_stow" => self.a_diag_stow(a),
            "diag_open" => self.a_diag_open(a),
            "diag_answer" => self.a_diag_answer(a),
            "diag_fill" => self.a_diag_fill(a),
            _ => return None,
        })
    }

    /// The box of an act, within the reach of the hands: its vehicle stands
    /// and is not locked.
    fn diag_box_at(&self, a: &Value) -> Res<String> {
        let p = self.actor_pos(a)?;
        let car = a["car"].as_str().ok_or("нет car")?;
        let at = self.diag_box_pos(car).ok_or("здесь нет ящика")?;
        let reach = self.region.diag.data.kit.reach;
        let d = dist(at, p);
        if d > reach {
            return Err(format!("далеко: {d:.1} м, нужно {reach} м"));
        }
        let i = self.fleet_index(car).ok_or("нет такой машины")?;
        let c = &self.region.fleet.cars[i];
        if c.speed() > 0.4 {
            return Err("машина едет".into());
        }
        if c.locked {
            return Err("ящик заперт вместе с машиной".into());
        }
        Ok(car.into())
    }

    /// `diag_box {car, on?}`: the lid of the service box.
    fn a_diag_box(&mut self, a: &Value) -> Res<Value> {
        let car = self.diag_box_at(a)?;
        let on = a["on"]
            .as_bool()
            .unwrap_or(!self.region.diag.open.contains(&car));
        if on {
            self.region.diag.open.insert(car.clone());
            self.diag_give(&car);
        } else {
            self.region.diag.open.remove(&car);
        }
        self.fact("diag_box", json!({"car": car, "on": on}));
        Ok(json!({"car": car, "on": on, "kit": self.diag_in_box(&car).map(|t| t.id.clone())}))
    }

    /// The case that every such vehicle was built with: a thing of the world
    /// from the first look into the box.
    fn diag_give(&mut self, car: &str) {
        if !self.region.diag.given.insert(car.to_string()) {
            return;
        }
        let mut m = self.diag_full();
        m["car"] = json!(car);
        let kind = self.region.diag.data.kit.thing.clone();
        self.thing_make(&kind, json!({"module": m}), TLoc::Bay { car: car.into() });
    }

    /// A case as it leaves the factory: folded, one spare of every unit.
    fn diag_full(&self) -> Value {
        let mut spares = serde_json::Map::new();
        for m in self.region.diag.data.codes.keys() {
            if let Some(m) = self.region.forge.data.machines.get(m) {
                spares.extend(m.units.iter().map(|u| (u.id.clone(), json!(1))));
            }
        }
        json!({"type": "diagkit", "open": false, "spares": spares})
    }

    /// `diag_stow {car}`: the case from the hand into its box.
    fn a_diag_stow(&mut self, a: &Value) -> Res<Value> {
        let car = self.diag_box_at(a)?;
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        if t.kind != self.region.diag.data.kit.thing {
            return Err("в этом ящике место только для кейса".into());
        }
        if !self.region.diag.open.contains(&car) {
            return Err("сначала откройте ящик".into());
        }
        if self.diag_in_box(&car).is_some() {
            return Err("место занято: кейс уже там".into());
        }
        self.thing_move(&t.id, TLoc::Bay { car: car.clone() });
        Ok(json!({"thing": t.id, "car": car}))
    }

    /// The case of an act: put down, within reach.
    fn diag_kit_at(&self, a: &Value) -> Res<Thing> {
        let p = self.actor_pos(a)?;
        let k = &self.region.diag.data.kit;
        let t = a["kit"]
            .as_str()
            .and_then(|id| self.thing(id))
            .filter(|t| t.kind == k.thing)
            .ok_or("здесь нет кейса")?;
        if !matches!(t.loc, TLoc::World { .. } | TLoc::Aboard { .. }) {
            return Err("сначала поставьте кейс на землю".into());
        }
        let d = dist(self.thing_pos(&t).ok_or("здесь нет кейса")?, p);
        if d > k.reach {
            return Err(format!("далеко: {d:.1} м, нужно {} м", k.reach));
        }
        Ok(t)
    }

    /// `diag_open {kit, on}`: the case rises on its tripod, its lid becomes
    /// the screen; or it is folded again.
    fn a_diag_open(&mut self, a: &Value) -> Res<Value> {
        let t = self.diag_kit_at(a)?;
        let on = a["on"].as_bool().unwrap_or(!is_open(&t));
        self.diag_write(&t.id, |m| m["open"] = json!(on));
        self.fact("diag_open", json!({"kit": t.id, "on": on}));
        Ok(json!({"kit": t.id, "open": on}))
    }

    fn diag_write(&mut self, id: &str, f: impl Fn(&mut Value)) {
        let full = self.diag_full();
        if let Some(t) = self.region.person.get_mut(id) {
            f(t.module.get_or_insert(full));
        }
    }

    /// Spares of a unit in a case. A case that no hand has opened is full.
    fn diag_spares(&self, t: &Thing, unit: &str) -> i64 {
        let of = |m: &Value| m["spares"][unit].as_i64().unwrap_or(0);
        t.module
            .as_ref()
            .map_or_else(|| of(&self.diag_full()), of)
    }

    /// Take a spare out of the case that stands at a machine.
    pub(crate) fn diag_spend(&mut self, at: V3, unit: &str) -> Res<()> {
        let t = self.diag_desk(at).cloned().ok_or(NO_KIT)?;
        let n = self.diag_spares(&t, unit);
        if n <= 0 {
            return Err("запасного в кейсе больше нет: пополните в мастерской".into());
        }
        self.diag_write(&t.id, |m| m["spares"][unit] = json!(n - 1));
        Ok(())
    }

    /// `diag_fill {kit, unit}`: a spare for its price, near a workshop.
    fn a_diag_fill(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = self.diag_kit_at(a)?;
        let unit = a["unit"].as_str().ok_or("нет unit")?;
        let machines = &self.region.forge.data.machines;
        let u = (self.region.diag.data.codes.keys())
            .filter_map(|m| machines.get(m))
            .flat_map(|m| &m.units)
            .find(|u| u.id == unit)
            .cloned()
            .ok_or("такого узла в кейсе нет")?;
        let n = self.diag_spares(&t, unit);
        if n > 0 {
            return Err("запасной на месте".into());
        }
        let node = self
            .repair_shop(p)
            .ok_or("запасные берут в мастерской: в мехцехе или в гараже")?;
        self.pay_node(&node, u.price, &u.name.to_lowercase())?;
        self.diag_write(&t.id, |m| m["spares"][unit] = json!(n + 1));
        self.fact(
            "diag_fill",
            json!({"kit": t.id, "unit": unit, "paid": u.price}),
        );
        Ok(json!({"unit": unit, "paid": u.price}))
    }

    /// `diag_answer {id, answer}`: what the eyes saw, told to the program.
    fn a_diag_answer(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let r = self.region.forge.repairs[i].clone();
        self.diag_needs(&r)?;
        let c = (self.region.diag.data.codes.get(&r.machine)).ok_or("об этом узле не спрашивают")?;
        let id = a["answer"].as_str().ok_or("нет answer")?;
        if !c.ask.answers.iter().any(|x| x.id == id) {
            return Err("такого ответа нет".into());
        }
        self.region.forge.repairs[i].eye = Some(id.into());
        self.fact("diag_answer", json!({"id": r.id, "answer": id}));
        Ok(json!({"answer": id}))
    }

    /// The tools of the case are at hand, or a word of what is missing. Only
    /// the machines with a cover ask for it so far.
    pub(crate) fn diag_needs(&self, r: &Repair) -> Res<()> {
        if !self.diag_house(&r.car, &r.part) {
            return Ok(());
        }
        let at = self.repair_pos(&r.car, &r.part).ok_or("здесь этого нет")?;
        self.diag_desk(at).map(|_| ()).ok_or_else(|| NO_KIT.into())
    }

    /// What the program thinks: (cause, share), the likeliest first. Nothing
    /// about a machine that is well.
    pub(crate) fn diag_advice(&self, r: &Repair, ill: bool) -> Vec<(String, i64)> {
        let machine = self.region.forge.data.machines.get(&r.machine);
        let (Some(c), Some(m)) = (self.region.diag.data.codes.get(&r.machine), machine) else {
            return Vec::new();
        };
        if r.cause.is_empty() && !ill {
            return Vec::new();
        }
        let read = |v: Option<i64>, w: i64| v.map_or(1, |v| if v == w { HIT } else { MISS });
        let w: Vec<i64> = m
            .causes
            .iter()
            .map(|x| {
                let o = c.causes.get(&x.id).cloned().unwrap_or_default();
                let eye = r.eye.as_ref();
                let eye = eye.map_or(1, |e| o.eye.get(e).copied().unwrap_or(1).max(1));
                // A new unit is in its place and the sign is still there.
                let tried = r.passed == Some(false)
                    && r.units.get(&x.id).is_some_and(|u| u == "new");
                let w = o.prior.max(1) * eye * read(r.a, x.a) * read(r.b, x.b);
                if tried { w / 100 } else { w }
            })
            .collect();
        let mut out: Vec<(String, i64)> = m
            .causes
            .iter()
            .map(|x| x.id.clone())
            .zip(shares(&w))
            .collect();
        out.sort_by_key(|x| -x.1);
        out
    }

    /// What a machine with a cover adds to its case for the page: its code,
    /// the case that stands by it, the program's opinion and why.
    pub(crate) fn diag_case(&self, r: &Repair, health: i64, v: &mut Value) {
        let ill = health < self.region.forge.data.repair.from;
        let Some(c) = self.region.diag.data.codes.get(&r.machine) else {
            return;
        };
        v["house"] = json!(true);
        // What is wrong shows in its glass before anybody touched it.
        let cause = if ill && r.cause.is_empty() {
            self.repair_cause(&format!("{}/{}", r.car, r.part), &r.machine)
        } else {
            r.cause.clone()
        };
        v["cause"] = json!(cause);
        v["code"] = json!(if ill { c.code.as_str() } else { "" });
        let desk = self
            .repair_pos(&r.car, &r.part)
            .and_then(|p| self.diag_desk(p));
        v["desk"] = json!(desk.map(|t| &t.id));
        let list: Vec<Value> = self
            .diag_advice(r, ill)
            .into_iter()
            .map(|(id, share)| {
                let why = c.causes.get(&id).map(|o| o.why.as_str());
                json!({"unit": id, "share": share, "why": why})
            })
            .collect();
        v["advice"] = json!(list);
    }

    /// A machine is well again: its code goes out, the driver's screen says so
    /// for a while.
    pub(crate) fn diag_clear(&mut self, r: &Repair) {
        if !self.diag_house(&r.car, &r.part) {
            return;
        }
        let Some(c) = self.region.diag.data.codes.get(&r.machine) else {
            return;
        };
        let name = (self.region.forge.data.machines.get(&r.machine))
            .map(|m| m.name.to_lowercase())
            .unwrap_or_default();
        let v = (c.code.clone(), name, self.t);
        self.region.diag.cleared.insert(r.car.clone(), v);
    }

    /// The boxes near by and what is in them; the codes that went out lately.
    pub(crate) fn diag_json(&self) -> Value {
        let g = &self.region.diag;
        let mut cars = serde_json::Map::new();
        if let Some(e) = self.region.person.eyes {
            for c in &self.region.fleet.cars {
                if c.hidden || !g.data.boxes.contains_key(&c.kind) || dist(c.pos, e) > 70.0 {
                    continue;
                }
                let kit = self.diag_in_box(&c.id);
                cars.insert(
                    c.id.clone(),
                    json!({"open": g.open.contains(&c.id),
                           "home": kit.is_some() || !g.given.contains(&c.id),
                           "kit": kit.map(|t| self.thing_public(t))}),
                );
            }
        }
        let cleared: serde_json::Map<String, Value> = g
            .cleared
            .iter()
            .filter(|(_, x)| self.t - x.2 < g.data.clear_s)
            .map(|(car, x)| (car.clone(), json!({"code": x.0, "name": x.1})))
            .collect();
        json!({"cars": cars, "cleared": cleared})
    }

    /// `rover_cooler`: a rover before the gate of the works whose cooling just
    /// failed; `rover_cooler_kit`: the same with the case unfolded beside it.
    pub(crate) fn diag_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "diag" || !STAGES.contains(&stage) {
            return None;
        }
        let place = self.region.forge.data.place.clone();
        let Some(pl) = self.places.get(&place).cloned() else {
            return Some(Err("нет места".into()));
        };
        for i in 0..self.region.fleet.cars.len() {
            if self.region.fleet.cars[i].name == STAND {
                self.diag_forget(i);
                self.fleet_hide(i);
            }
        }
        let xz = self.region.geo.xz(pl.frame.to_system([8.5, 0.0, 90.0]));
        let i = self.fleet_spawn("rover", "civil", "player", xz[0], xz[1], 0.0);
        self.diag_forget(i);
        let c = &mut self.region.fleet.cars[i];
        c.q = Rot(Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z));
        c.name = STAND.into();
        c.rented = true;
        c.locked = false;
        c.energy = 86.0;
        c.parts.insert("cooler".into(), 18);
        let id = c.id.clone();
        if stage == "rover_cooler" {
            return Some(Ok(json!({"place": place, "car": id, "seat": 0})));
        }
        self.region.diag.given.insert(id.clone());
        let mut m = self.diag_full();
        (m["open"], m["car"]) = (json!(true), json!(id));
        let c = &self.region.fleet.cars[i];
        let places = &self.region.forge.data.nodes.places;
        let desk = (places.get(&c.kind))
            .and_then(|p| p.get("cooler")?.desk)
            .unwrap_or([-1.4, 0.0, 0.0]);
        let at = self
            .surface_under(c.to_system([desk[0], 0.3, desk[1]]), 0.4)
            .pos;
        let kind = self.region.diag.data.kit.thing.clone();
        let loc = TLoc::World {
            pos: at,
            yaw: desk[2].to_radians(),
        };
        let kit = self.thing_make(&kind, json!({"module": m}), loc);
        Some(Ok(
            json!({"place": place, "car": id, "part": "cooler", "kit": kit}),
        ))
    }

    /// A vehicle of the last start is gone, and its case with it.
    fn diag_forget(&mut self, i: usize) {
        let id = self.region.fleet.cars[i].id.clone();
        self.region.diag.open.remove(&id);
        self.region.diag.cleared.remove(&id);
        self.region.diag.given.remove(&id);
        let kind = self.region.diag.data.kit.thing.clone();
        let its = |t: &Thing| t.module.as_ref().is_some_and(|m| m["car"] == json!(id));
        let things = &mut self.region.person.things;
        things.retain(|t| t.kind != kind || !its(t));
        let of = format!("{id}/");
        self.region.forge.repairs.retain(|r| !r.id.starts_with(&of));
    }
}

/// What is said when the tools are not at hand.
const NO_KIT: &str = "нужен диагностический кейс: раскройте его рядом";

#[cfg(test)]
mod tests;
