//! Diagnostics by hand (ADR 0097): the case, the code of a machine and the
//! adviser on the laptop.
//!
//! The diagnostic case rides in the cab, between the seats (cabin.rs): a
//! laptop on a tripod with a panel of tools. It is a thing like any other: it
//! is taken from its place, carried, put down beside the machine and unfolded
//! there; without it nothing is measured and there are no spares. Its three
//! nests hold three spares and each of them is one thing: a fuse of the
//! cooling is no fuse of the battery. A workshop changes them for the units
//! of the machine that the case stands at. A code names what
//! the vehicle feels, never the cause; the driver's screen, the strip on the
//! machine's cover and the laptop say the same code. The adviser weighs three
//! kinds of evidence (how often a cause happens, what the eyes saw, what the
//! probes read) and says a share for each cause and why; it can be wrong when
//! the eyes were.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{Quat, V3, dist, sub};
use super::forge::repair::Repair;
use super::local3;
use super::nodes::machine_of;
use super::person::{TLoc, Thing};
use super::vehicle::Rot;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

pub const DIAG_JSON: &str = include_str!("../../../data/mvp-diag.json");

/// The debugger's starts: at the wheel of a rover that runs hot, then before
/// one broken machine of a vehicle, `<vehicle>_<machine>`, with the case
/// unfolded beside it and its spares in the nests.
pub const STAGES: &[&str] = &[
    "drive",
    "rover_cooler",
    "rover_battery",
    "rover_motor",
    "rover_computer",
    "rover_steer",
    "rover_wheel",
    "truck_cooler",
    "truck_battery",
    "truck_motor",
    "truck_computer",
    "truck_steer",
    "truck_wheel",
    "apc_cooler",
    "apc_battery",
    "apc_motor",
    "apc_computer",
    "apc_steer",
    "apc_wheel",
    "apc_gun",
    "buggy_cooler",
    "buggy_battery",
    "buggy_motor",
    "buggy_computer",
    "buggy_steer",
    "buggy_wheel",
    "buggy_gun",
];
/// What the vehicle of a start is called: the next start takes it away.
const STAND: &str = "Учебная машина";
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
    /// From the eyes to the case, metres.
    pub reach: f64,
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
    /// The machine whose units lie in a case from the factory.
    pub stock: String,
    pub clear_s: f64,
    /// The compartment of spares in the bed (bay.rs).
    pub bay: super::bay::BayData,
    /// Machine → its code.
    pub codes: BTreeMap<String, CodeDef>,
}

/// The part's state: which codes went out lately.
#[derive(Clone, Debug, Default)]
pub struct Diag {
    pub data: DiagData,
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
    /// one opens when one wants to? The ship's is not.
    pub(crate) fn diag_house(&self, car: &str, part: &str) -> bool {
        self.fleet_index(car).is_some_and(|i| {
            let kind = &self.region.fleet.cars[i].kind;
            self.region.forge.data.nodes.place(kind, part).is_some()
        })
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

    /// Why a thing cannot leave its place: an unfolded case.
    pub(crate) fn diag_holds(&self, t: &Thing) -> Option<String> {
        (t.kind == self.region.diag.data.kit.thing && is_open(t))
            .then(|| "кейс раскрыт: сначала сложите его".into())
    }

    pub(crate) fn diag_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "diag_open" => self.a_diag_open(a),
            "diag_stand" => self.a_diag_stand(a),
            "diag_answer" => self.a_diag_answer(a),
            "diag_fill" => self.a_diag_fill(a),
            "diag_card" => self.a_diag_card(a),
            _ => return None,
        })
    }

    /// The spares of a machine, one of every unit: `<machine>/<unit>`.
    fn diag_set(&self, machine: &str) -> Vec<String> {
        let m = self.region.forge.data.machines.get(machine);
        let units = m.map_or(&[][..], |m| &m.units);
        units
            .iter()
            .map(|u| format!("{machine}/{}", u.id))
            .collect()
    }

    /// The case of a vehicle as it leaves the factory: folded, its nests full.
    pub(crate) fn diag_full(&self, car: &str) -> Value {
        let nests = self.diag_set(&self.region.diag.data.stock);
        json!({"type": "diagkit", "open": false, "nests": nests, "car": car})
    }

    /// The case of an act: put down, within reach.
    pub(crate) fn diag_kit_at(&self, a: &Value) -> Res<Thing> {
        let p = self.actor_pos(a)?;
        let k = &self.region.diag.data.kit;
        let t = a["kit"]
            .as_str()
            .and_then(|id| self.thing(id))
            .filter(|t| t.kind == k.thing)
            .ok_or("здесь нет кейса")?;
        if !matches!(
            t.loc,
            TLoc::World { .. } | TLoc::Aboard { .. } | TLoc::On { .. }
        ) {
            return Err("сначала поставьте кейс".into());
        }
        let d = dist(self.thing_pos(&t).ok_or("здесь нет кейса")?, p);
        if d > k.reach {
            return Err(format!("далеко: {d:.1} м, нужно {} м", k.reach));
        }
        Ok(t)
    }

    /// `diag_stand {car, pos, turn}`: the case out of the hand onto the
    /// outside of a vehicle that stands, in the vehicle's metres. The page
    /// knows the shape of the body, the core that the place is on it, level
    /// enough, free and within reach.
    fn a_diag_stand(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let kind = &self.region.diag.data.kit.thing;
        let t = (self.thing_in_hand())
            .filter(|t| t.kind == *kind)
            .ok_or("в руке нет кейса")?;
        let car = a["car"].as_str().unwrap_or_default().to_string();
        let i = self.fleet_index(&car).ok_or("нет такой машины")?;
        let d = self.fleet_def(i).ok_or("нет такой машины")?;
        let pos = local3(&a["pos"]).ok_or("нет pos")?;
        let turn: [f64; 4] = serde_json::from_value(a["turn"].clone()).map_err(|_| "нет turn")?;
        let c = &self.region.fleet.cars[i];
        if c.hidden || c.v.abs() > 0.3 {
            return Err("машина едет".into());
        }
        let on = pos[0].abs() < d.wid * 0.5 + 0.1
            && pos[2].abs() < d.len * 0.5 + 0.1
            && pos[1] > 0.3
            && pos[1] < d.hei + 0.1;
        if !on {
            return Err("это не на машине".into());
        }
        let n = turn.iter().map(|x| x * x).sum::<f64>();
        let up = 1.0 - 2.0 * (turn[1] * turn[1] + turn[3] * turn[3]) / n.max(1e-9);
        if (n - 1.0).abs() > 0.01 || up < SLOPE.to_radians().cos() {
            return Err("здесь кейс съедет".into());
        }
        let far = dist(c.to_system(pos), p);
        if far > self.region.diag.data.kit.reach {
            return Err(format!("далеко: {far:.1} м"));
        }
        let cargo = (d.cells.iter().zip(self.fleet_cells(i))).any(|(at, load)| {
            let q = sub(*at, pos);
            load.is_some() && q[0].abs() < 0.8 && q[2].abs() < 0.8
        });
        let other = (self.region.person.things.iter())
            .any(|x| matches!(&x.loc, TLoc::On { car: k, pos: q, .. } if *k == car && dist(*q, pos) < 0.45));
        if cargo || other {
            return Err("здесь занято".into());
        }
        self.thing_move(&t.id, TLoc::On { car, pos, turn });
        Ok(json!({"thing": t.id}))
    }

    /// Does a case stand on this vehicle: it does not drive off with it.
    pub(crate) fn diag_rides(&self, car: &str) -> bool {
        (self.region.person.things.iter())
            .any(|t| matches!(&t.loc, TLoc::On { car: c, .. } if c == car))
    }

    /// A vehicle leaves the world: what stood on it lies on the ground.
    pub(crate) fn diag_fall(&mut self, i: usize) {
        let car = self.region.fleet.cars[i].id.clone();
        let its: Vec<Thing> = (self.region.person.things.iter())
            .filter(|t| matches!(&t.loc, TLoc::On { car: c, .. } if *c == car))
            .cloned()
            .collect();
        for t in its {
            if let Some(at) = self.thing_pos(&t) {
                let pos = self.surface_under(at, 0.1).pos;
                self.thing_move(&t.id, TLoc::World { pos, yaw: 0.0 });
            }
        }
    }

    /// `diag_open {kit, on, legs?}`: the case rises on its tripod, its lid
    /// becomes the screen; `legs: false`: it opens where it lies. Or it is
    /// folded again.
    fn a_diag_open(&mut self, a: &Value) -> Res<Value> {
        let t = self.diag_kit_at(a)?;
        let on = a["on"].as_bool().unwrap_or(!is_open(&t));
        let legs = a["legs"].as_bool().unwrap_or(true);
        self.diag_write(&t.id, |m| {
            m["open"] = json!(on);
            if on {
                m["legs"] = json!(legs);
            }
        });
        self.fact("diag_open", json!({"kit": t.id, "on": on, "legs": legs}));
        Ok(json!({"kit": t.id, "open": on, "legs": legs}))
    }

    pub(crate) fn diag_write(&mut self, id: &str, f: impl Fn(&mut Value)) {
        let full = self.diag_full("");
        if let Some(t) = self.region.person.get_mut(id) {
            f(t.module.get_or_insert(full));
        }
    }

    /// What the nests of a case hold; an empty one says nothing. A case that
    /// no hand has opened is full.
    pub(crate) fn diag_nests(&self, t: &Thing) -> Vec<String> {
        let full = || self.diag_set(&self.region.diag.data.stock);
        let of = |m: &Value| serde_json::from_value(m["nests"].clone()).ok();
        t.module.as_ref().and_then(of).unwrap_or_else(full)
    }

    /// Take a spare out of the case that stands at a machine.
    pub(crate) fn diag_spend(&mut self, at: V3, machine: &str, unit: &str) -> Res<()> {
        let t = self.diag_desk(at).cloned().ok_or(NO_KIT)?;
        let key = format!("{machine}/{unit}");
        let k = (self.diag_nests(&t).iter().position(|n| *n == key))
            .ok_or("такого запасного в кейсе нет: его берут в мастерской")?;
        self.diag_write(&t.id, |m| m["nests"][k] = json!(""));
        Ok(())
    }

    /// `diag_fill {kit, machine, nest}`: near a workshop a nest gets the unit
    /// of that machine that belongs there; what lay in it goes to the
    /// workshop and counts for its price.
    fn a_diag_fill(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = self.diag_kit_at(a)?;
        let machine = a["machine"].as_str().ok_or("нет machine")?;
        let k = a["nest"].as_u64().ok_or("нет nest")? as usize;
        let machines = &self.region.forge.data.machines;
        let u = (machines.get(machine))
            .filter(|_| self.region.diag.data.codes.contains_key(machine))
            .and_then(|m| m.units.get(k))
            .cloned()
            .ok_or("такого узла в кейсе не бывает")?;
        let was = self.diag_nests(&t).get(k).cloned().unwrap_or_default();
        let key = format!("{machine}/{}", u.id);
        if was == key {
            return Err("запасной на месте".into());
        }
        let worth = |key: &str| {
            let (m, unit) = key.split_once('/')?;
            let u = machines.get(m)?.units.iter().find(|u| u.id == unit)?;
            Some(u.price)
        };
        let paid = (u.price - worth(&was).unwrap_or(0)).max(0);
        let node = self
            .repair_shop(p)
            .ok_or("запасные берут в мастерской: в мехцехе или в гараже")?;
        let shop = self.shelf_near(p).unwrap_or("works");
        if self.shelf_have(shop, &key) < 1 {
            return Err(self.shelf_none(shop, &key));
        }
        if paid > 0 {
            self.pay_node(&node, paid, &u.name.to_lowercase())?;
        }
        self.shelf_take(shop, &key, "продано")?;
        self.shelf_back(shop, &was);
        self.diag_write(&t.id, |m| m["nests"][k] = json!(key));
        self.fact(
            "diag_fill",
            json!({"kit": t.id, "unit": key, "was": was, "paid": paid}),
        );
        Ok(json!({"unit": key, "paid": paid}))
    }

    /// `diag_answer {id, answer}`: what the eyes saw, told to the program.
    fn a_diag_answer(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let r = self.region.forge.repairs[i].clone();
        self.diag_needs(&r)?;
        let c =
            (self.region.diag.data.codes.get(&r.machine)).ok_or("об этом узле не спрашивают")?;
        let id = a["answer"].as_str().ok_or("нет answer")?;
        if !c.ask.answers.iter().any(|x| x.id == id) {
            return Err("такого ответа нет".into());
        }
        self.region.forge.repairs[i].eye = Some(id.into());
        self.fact("diag_answer", json!({"id": r.id, "answer": id}));
        Ok(json!({"answer": id}))
    }

    /// What the eyes see at a machine with this cause: the likeliest answer.
    pub(crate) fn diag_sign(&self, machine: &str, cause: &str) -> String {
        let code = self.region.diag.data.codes.get(machine);
        let odds = code.and_then(|c| c.causes.get(cause));
        odds.and_then(|o| o.eye.iter().max_by_key(|x| x.1))
            .map(|x| x.0.clone())
            .unwrap_or_default()
    }

    /// The tools of the case are at hand, or a word of what is missing.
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
                let tried =
                    r.passed == Some(false) && r.units.get(&x.id).is_some_and(|u| u == "new");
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
        v["mute"] = json!(self.helper_mute(&r.car));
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

    /// The codes that went out lately.
    pub(crate) fn diag_json(&self) -> Value {
        let g = &self.region.diag;
        let cleared: serde_json::Map<String, Value> = g
            .cleared
            .iter()
            .filter(|(_, x)| self.t - x.2 < g.data.clear_s)
            .map(|(car, x)| (car.clone(), json!({"code": x.0, "name": x.1})))
            .collect();
        json!({"cleared": cleared})
    }

    /// A case unfolded at a part of a vehicle, in its nests the spares of that
    /// machine.
    pub(crate) fn diag_beside(&mut self, i: usize, part: &str) -> Option<String> {
        let d = self.fleet_def(i)?.clone();
        let c = &self.region.fleet.cars[i];
        let (at, yaw) = (self.region.forge.data.nodes).desk(&c.kind, &d, part)?;
        let pos = self.surface_under(c.to_system(at), 0.4).pos;
        let nests = self.diag_set(machine_of(part));
        let m = json!({"type": "diagkit", "open": true, "nests": nests, "car": c.id});
        let loc = TLoc::World {
            pos,
            yaw: yaw.to_radians(),
        };
        let kind = self.region.diag.data.kit.thing.clone();
        Some(self.thing_make(&kind, json!({"module": m}), loc))
    }

    /// `drive`: at the wheel of a rover whose cooling just failed, before the
    /// gate of the works; `<vehicle>_<machine>`: before a broken machine with
    /// the case unfolded beside it.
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
        // A column that waits for its wheel holds the same spare truck.
        if !self.region.squads.convoy.phase.is_empty() {
            self.squads_none();
        }
        let (kind, machine) = stage.split_once('_').unwrap_or(("rover", "cooler"));
        let livery = match kind {
            "truck" => "cargo",
            "apc" => "army",
            "buggy" => "rust",
            _ => "civil",
        };
        // Of the truck the wheel that stands free of its other machines.
        let part = match (machine, kind) {
            ("wheel", "truck") => "wheel_ml",
            ("wheel", _) => "wheel_rl",
            _ => machine,
        };
        let xz = self.region.geo.xz(pl.frame.to_system([8.5, 0.0, 90.0]));
        let i = self.fleet_spawn(kind, livery, "player", xz[0], xz[1], 0.0);
        self.diag_forget(i);
        let c = &mut self.region.fleet.cars[i];
        c.q = Rot(Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z));
        c.name = STAND.into();
        c.rented = true;
        c.locked = false;
        c.energy = 86.0;
        c.parts.insert(part.into(), 18);
        let id = c.id.clone();
        if self.cabin_pos(&id, "rack").is_some() {
            self.cabin_load(&id, "rack", "carbine");
        }
        if stage == "drive" {
            return Some(Ok(json!({"place": place, "car": id, "seat": 0})));
        }
        self.region.cabin.given.insert(format!("{id}/dock"));
        let kit = self.diag_beside(i, part);
        Some(Ok(
            json!({"place": place, "car": id, "part": part, "kit": kit}),
        ))
    }

    /// A vehicle of the last start is gone, and its case with it.
    fn diag_forget(&mut self, i: usize) {
        let id = self.region.fleet.cars[i].id.clone();
        self.region.diag.cleared.remove(&id);
        self.region.bay.on.remove(&id);
        self.cabin_forget(&id);
        let kind = self.region.diag.data.kit.thing.clone();
        let its = |t: &Thing| t.module.as_ref().is_some_and(|m| m["car"] == json!(id));
        let things = &mut self.region.person.things;
        things.retain(|t| t.kind != kind || !its(t));
        let of = format!("{id}/");
        self.region.forge.repairs.retain(|r| !r.id.starts_with(&of));
    }
}

/// How steep a place on a vehicle may be for the case, degrees.
const SLOPE: f64 = 20.0;
/// What is said when the tools are not at hand.
const NO_KIT: &str = "нужен диагностический кейс: раскройте его рядом";

#[cfg(test)]
mod tests;
