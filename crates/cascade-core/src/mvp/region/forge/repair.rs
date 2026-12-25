//! Deep repair: one engine for every machine, and the paid jobs of the bench.
//!
//! Symptom, look, measure, switch off, open, find, replace, close, test. A
//! machine has two readings and three possible causes; the pair of readings
//! tells the causes apart, so a player who measures never has to guess. The
//! cause belongs to the world (its seed, the vehicle, the part, how many
//! times it broke), it does not depend on what the player does.
//!
//! Every kind of machine is a mechanism of its own ([`super::super::nodes`]):
//! it opens by its own motions in their order, one act for each, and closes by
//! the same ones backward. Some of them do not yield under power, one needs
//! it; a unit is reached when the motions before it are made.
//!
//! Three ways, by the time they cost: a field patch (twenty seconds, 40 %),
//! a whole new unit in a workshop (its price), and the deep way, a spare for
//! a few credits and all of the health back. A reading taken without power
//! reads nothing; a good unit put in place of a good one costs a spare and
//! changes nothing.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::flight::WearEvent;
use super::super::super::math::{Quat, V3, dist};
use super::super::super::noise::hash3;
use super::super::data::VehicleDef;
use super::super::nodes::{NodeDef, NodesData, Power, machine_of};
use super::super::person::{TLoc, Thing};
use super::super::vehicle::{Car, Rot};
use super::data::{MachineDef, UnitDef};
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

/// From the eyes to the part that is being mended, metres.
pub const REACH: f64 = 3.2;

/// A machine that is broken and what was done to it.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Repair {
    /// `<vehicle>/<part>` or `ship/power_block`.
    pub id: String,
    pub machine: String,
    pub car: String,
    pub part: String,
    pub cause: String,
    /// The player looked at it: the symptom is known.
    pub seen: bool,
    pub live: bool,
    /// Every motion of the mechanism is made: it stands open.
    pub open: bool,
    /// How many times each motion of the mechanism is made.
    pub steps: Vec<usize>,
    /// What the gauges showed, while it was live.
    pub a: Option<i64>,
    pub b: Option<i64>,
    /// Turns of the lock that holds the deep unit.
    pub bolts: usize,
    /// Units that are out, and the ones that are new: `out`, `new`.
    pub units: BTreeMap<String, String>,
    /// A test runs until.
    pub test: Option<f64>,
    /// A patch is on until.
    pub patch: Option<f64>,
    pub patched: bool,
    /// The last answer of the test.
    pub passed: Option<bool>,
    /// What the eyes saw, told to the adviser (diag.rs).
    pub eye: Option<String>,
}

/// An order of a customer.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Job {
    pub id: String,
    /// `open`, `taken`, `done`.
    pub status: String,
    pub car: String,
    pub part: String,
    pub until: f64,
    pub n: u64,
}

/// Where a vehicle's part is reached, vehicle-local: the place of its
/// mechanism, or the side of the body.
pub fn part_at(nodes: &NodesData, kind: &str, d: &VehicleDef, part: &str) -> V3 {
    nodes
        .at(kind, d, part)
        .unwrap_or([-d.wid * 0.5, d.hei * 0.36, d.len * 0.04])
}

impl World {
    /// The machine of a broken part.
    fn machine(&self, r: &Repair) -> Option<&MachineDef> {
        self.region.forge.data.machines.get(&r.machine)
    }

    /// The mechanism that a broken part opens as.
    fn node(&self, r: &Repair) -> &NodeDef {
        self.region.forge.data.nodes.node(&r.machine)
    }

    /// The case of a part: the running one, or a new one with a cause of its
    /// own.
    fn repair_case(&mut self, id: &str) -> Res<usize> {
        if let Some(i) = self.region.forge.repairs.iter().position(|r| r.id == id) {
            return Ok(i);
        }
        let (car, part) = id.split_once('/').ok_or("нет такой поломки")?;
        let machine = machine_of(part).to_string();
        if !self.region.forge.data.machines.contains_key(&machine) {
            return Err("это чинят не здесь".into());
        }
        let from = self.region.forge.data.repair.from;
        // Under a cover of its own one looks whenever one wants to.
        let well = self.repair_health(car, part)? >= from;
        if well && !self.diag_house(car, part) {
            return Err("здесь всё исправно".into());
        }
        let cause = if well {
            String::new()
        } else {
            self.repair_cause(id, &machine)
        };
        self.region.forge.next += 1;
        let steps = vec![0; self.region.forge.data.nodes.node(&machine).steps.len()];
        self.region.forge.repairs.push(Repair {
            id: id.into(),
            machine,
            car: car.into(),
            part: part.into(),
            cause,
            seen: well,
            live: true,
            steps,
            ..Repair::default()
        });
        Ok(self.region.forge.repairs.len() - 1)
    }

    /// A cause of this world, this part and this time.
    pub(crate) fn repair_cause(&self, id: &str, machine: &str) -> String {
        if let Some(cause) = self.helper_cause(id) {
            return cause.into();
        }
        let Some(def) = self.region.forge.data.machines.get(machine) else {
            return String::new();
        };
        let n = self
            .facts
            .iter()
            .filter(|f| f.kind == "repair_done" && f.data["id"].as_str() == Some(id))
            .count() as i64;
        let mut h: i64 = 7;
        for b in id.bytes() {
            h = h.wrapping_mul(131).wrapping_add(i64::from(b));
        }
        let k = (hash3(self.seed ^ 0xF1C5, h, n, 0) % def.causes.len().max(1) as u64) as usize;
        def.causes.get(k).map(|c| c.id.clone()).unwrap_or_default()
    }

    fn repair_health(&self, car: &str, part: &str) -> Res<i64> {
        if car == "ship" {
            return Ok(self.ship.component(part).map_or(100, |c| c.health()));
        }
        let i = self.fleet_index(car).ok_or("нет такой машины")?;
        Ok(self.region.fleet.cars[i].part(part))
    }

    /// Where a case is, system frame.
    pub(crate) fn repair_pos(&self, car: &str, part: &str) -> Option<V3> {
        if car == "ship" {
            return Some(self.ship.to_system([4.6, 0.0, 1.0]));
        }
        let i = self.fleet_index(car)?;
        let d = self.fleet_def(i)?;
        let c = &self.region.fleet.cars[i];
        Some(c.to_system(part_at(&self.region.forge.data.nodes, &c.kind, d, part)))
    }

    /// The case that an act names, with the hands within reach.
    pub(crate) fn repair_at(&mut self, a: &Value) -> Res<usize> {
        let p = self.actor_pos(a)?;
        let id = a["id"].as_str().ok_or("нет id")?.to_string();
        let (car, part) = id.split_once('/').ok_or("нет такой поломки")?;
        let at = self.repair_pos(car, part).ok_or("здесь этого нет")?;
        let d = dist(at, p);
        let reach = if car == "ship" { 6.0 } else { REACH };
        if d > reach {
            return Err(format!("далеко: {d:.1} м, нужно {reach} м"));
        }
        if let Some(i) = self.fleet_index(car)
            && self.region.fleet.cars[i].speed() > 0.4
        {
            return Err("машина едет".into());
        }
        self.repair_case(&id)
    }

    /// Spares left aboard the ship. A vehicle's are in its diagnostic case.
    fn repair_kit(&self, car: &str) -> i64 {
        let f = &self.region.forge;
        f.kits.get(car).copied().unwrap_or(f.data.repair.kit)
    }

    /// A workshop near a point: the works or a garage sells units.
    pub(crate) fn repair_shop(&self, p: V3) -> Option<String> {
        ["works", "garage"].into_iter().find_map(|id| {
            let pl = self.places.get(id)?;
            (dist(pl.frame.origin, p) < pl.radius.max(70.0))
                .then(|| self.node_of_place(id).unwrap_or_else(|| "works".into()))
        })
    }

    /// Is it somebody else's machine that nobody asked to be mended: whole,
    /// no order for it? Taking it apart is damage to another's property.
    fn repair_harm(&self, a: &Value) -> Option<(String, V3)> {
        let id = a["id"].as_str()?;
        let (car, part) = id.split_once('/')?;
        let c = &self.region.fleet.cars[self.fleet_index(car)?];
        let mine = c.rented || matches!(c.owner.as_str(), "" | "player" | "raiders" | "customer");
        let ours = self.region.forge.jobs.iter().any(|j| j.car == car) || car == "v_helper";
        let well = c.part(part) >= self.region.forge.data.repair.from;
        let first = !self
            .region
            .forge
            .repairs
            .iter()
            .any(|r| r.id == id && !r.live);
        (!mine && !ours && !c.wreck && well && first).then(|| (self.org_of_owner(&c.owner), c.pos))
    }

    pub(crate) fn repair_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        // The current of another's whole machine goes off: that is seen.
        let off = kind == "forge_repair_power" && a["on"].as_bool() != Some(true);
        let harm = if off { self.repair_harm(a) } else { None };
        let r = self.repair_act_in(kind, a);
        if let (Some((org, at)), Some(Ok(_))) = (harm, &r) {
            self.law_crime("damage", &org, at, "разобрана чужая машина");
        }
        r
    }

    fn repair_act_in(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "forge_repair_look" => self.a_repair_look(a),
            "forge_repair_measure" => self.a_repair_measure(a),
            "forge_repair_power" => self.a_repair_power(a),
            "forge_repair_step" => self.a_repair_step(a),
            "forge_repair_open" => self.a_repair_open(a),
            "forge_repair_bolt" => self.a_repair_bolt(a),
            "forge_repair_pull" => self.a_repair_pull(a),
            "forge_repair_put" => self.a_repair_put(a),
            "forge_repair_test" => self.a_repair_test_run(a),
            "forge_repair_patch" => self.a_repair_patch(a),
            "forge_repair_swap" => self.a_repair_swap(a),
            "forge_job_take" => self.a_forge_job_take(a),
            "forge_job_hand" => self.a_job_hand(a),
            "forge_job_drop" => self.a_forge_job_drop(a),
            _ => return None,
        })
    }

    /// `forge_repair_look {id}`: what the eyes and ears say.
    fn a_repair_look(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let first = !self.region.forge.repairs[i].seen;
        self.region.forge.repairs[i].seen = true;
        let r = self.region.forge.repairs[i].clone();
        let m = self.machine(&r).ok_or("это чинят не здесь")?;
        let s = m
            .causes
            .iter()
            .find(|c| c.id == r.cause)
            .map(|c| c.symptom.clone())
            .unwrap_or_default();
        let name = m.name.clone();
        if first {
            self.fact("repair_look", json!({"id": r.id, "symptom": s}));
        }
        Ok(json!({"id": r.id, "name": name, "symptom": s}))
    }

    /// What a gauge shows now: the cause's reading while it is there, the
    /// norm after the right unit is new, nothing without power.
    fn repair_reading(&self, r: &Repair, which: &str) -> i64 {
        let Some(m) = self.machine(r) else { return 0 };
        if !r.live || r.units.values().any(|u| u == "out") {
            return 0;
        }
        let g = if which == "b" { &m.b } else { &m.a };
        if self.repair_cured(r) {
            return g.norm;
        }
        m.causes
            .iter()
            .find(|c| c.id == r.cause)
            .map_or(g.norm, |c| if which == "b" { c.b } else { c.a })
    }

    /// The unit that caused the trouble is a new one, or there is no trouble.
    fn repair_cured(&self, r: &Repair) -> bool {
        r.cause.is_empty() || r.units.get(&r.cause).is_some_and(|u| u == "new")
    }

    /// `forge_repair_measure {id, at: "a" | "b"}`: a touch of the tester. The
    /// player's own, or the one of the vehicle's kit. Some mechanisms hide
    /// their points behind the first motions.
    fn a_repair_measure(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let which = if a["at"].as_str() == Some("b") {
            "b"
        } else {
            "a"
        };
        let r = self.region.forge.repairs[i].clone();
        let deep = self.node(&r).reads.get(which).copied().unwrap_or(0);
        self.diag_needs(&r)?;
        self.repair_reached(&r, deep)?;
        let v = self.repair_reading(&r, which);
        let (g, live) = {
            let m = self.machine(&r).ok_or("это чинят не здесь")?;
            (if which == "b" { &m.b } else { &m.a }.clone(), r.live)
        };
        if live {
            let x = &mut self.region.forge.repairs[i];
            if which == "b" {
                x.b = Some(v);
            } else {
                x.a = Some(v);
            }
            x.seen = true;
        }
        self.fact(
            "repair_measure",
            json!({"id": r.id, "at": which, "value": v, "live": live}),
        );
        Ok(
            json!({"value": v, "norm": g.norm, "name": g.name, "unit": g.unit, "live": live,
                  "text": if live { "" } else { "питание снято: прибор молчит" }}),
        )
    }

    /// The hand gets as deep as this many motions, or a word of what is in
    /// the way.
    fn repair_reached(&self, r: &Repair, deep: usize) -> Res<()> {
        let n = self.node(r);
        if n.done(&r.steps) >= deep {
            return Ok(());
        }
        let k = n.next(&r.steps, false).unwrap_or(0);
        Err(format!("сначала: {}", n.steps[k].open))
    }

    /// Nothing of the mechanism stands open, or a word of what to close.
    fn repair_is_shut(&self, r: &Repair) -> Res<()> {
        if r.units.values().any(|u| u == "out") {
            return Err("внутри пустое место: поставьте узел".into());
        }
        let n = self.node(r);
        match n.next(&r.steps, true) {
            Some(k) => Err(format!("сначала: {}", n.steps[k].shut)),
            None => Ok(()),
        }
    }

    /// `forge_repair_power {id, on}`: the handle that cuts the power of this
    /// machine. It does not come back over an empty seat, nor while a motion
    /// that asks for a dead machine stands open.
    fn a_repair_power(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let r = self.region.forge.repairs[i].clone();
        let on = a["on"].as_bool().unwrap_or(!r.live);
        if on && r.units.values().any(|u| u == "out") {
            return Err("внутри пустое место: поставьте узел".into());
        }
        if on && self.node(&r).bars_power(&r.steps).is_some() {
            return Err(self.repair_is_shut(&r).err().unwrap_or_default());
        }
        let x = &mut self.region.forge.repairs[i];
        x.live = on;
        if !on {
            x.test = None;
        }
        self.fact("repair_power", json!({"id": r.id, "on": on}));
        // A machine with a cover checks itself when it is shut and gets its
        // current back, as every vehicle does at its start.
        if on && !r.live && self.diag_house(&r.car, &r.part) && self.repair_is_shut(&r).is_ok() {
            self.repair_test_from(i);
        }
        Ok(json!({"on": on}))
    }

    /// One motion of the hand: the next one on the way in, or the last one
    /// back. It is refused when another motion stands before it (`want`),
    /// when the power is not as the mechanism asks, and over an empty seat.
    fn repair_motion(&mut self, i: usize, want: Option<&str>, back: bool) -> Res<Value> {
        let r = self.region.forge.repairs[i].clone();
        let n = self.node(&r).clone();
        if r.test.is_some() {
            return Err("идёт проверка: подождите".into());
        }
        if r.patch.is_some() {
            return Err("скрутка ещё схватывается".into());
        }
        let k = n.next(&r.steps, back).ok_or(if back {
            "уже закрыто"
        } else {
            "уже открыто"
        })?;
        let s = &n.steps[k];
        let word = if back { &s.shut } else { &s.open };
        if want.is_some_and(|w| w != s.id) {
            return Err(format!("сначала: {word}"));
        }
        if (s.power == Power::Off && r.live) || (s.power == Power::On && !r.live) {
            return Err(s.why.clone());
        }
        let behind = |u: &String| r.units[u] == "out" && n.seat(u) > k;
        if back && r.units.keys().any(behind) {
            return Err("внутри пустое место: поставьте узел".into());
        }
        let x = &mut self.region.forge.repairs[i];
        if back {
            x.steps[k] -= 1;
            // The lock of the deep unit falls to by itself.
            x.bolts = 0;
        } else {
            x.steps[k] += 1;
        }
        let at = x.steps[k];
        x.open = n.done(&x.steps) == n.steps.len();
        let v = json!({"id": r.id, "step": s.id, "n": at, "of": s.n, "back": back,
                       "open": x.open, "shut": n.shut(&x.steps)});
        self.fact("repair_step", v.clone());
        // The cover came down over a new unit with the current on: it checks
        // itself as it does when the current comes back.
        let r = &self.region.forge.repairs[i];
        let tried = r.live && n.shut(&r.steps) && r.units.values().any(|u| u == "new");
        if back && tried && self.diag_house(&r.car, &r.part) {
            self.repair_test_from(i);
        }
        Ok(v)
    }

    /// `forge_repair_step {id, step?, back?}`: one motion of the mechanism.
    fn a_repair_step(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let back = a["back"].as_bool().unwrap_or(false);
        self.repair_motion(i, a["step"].as_str(), back)
    }

    /// `forge_repair_open {id, open}`: every motion that is left on the way in
    /// or back, one after another; it stops where one is refused.
    fn a_repair_open(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let open = a["open"]
            .as_bool()
            .unwrap_or(!self.region.forge.repairs[i].open);
        loop {
            let r = &self.region.forge.repairs[i];
            if self.node(r).next(&r.steps, !open).is_none() {
                break;
            }
            self.repair_motion(i, None, !open)?;
        }
        Ok(json!({"open": open}))
    }

    /// `forge_repair_bolt {id}`: one turn of the lock that holds the deep
    /// unit.
    fn a_repair_bolt(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let r = self.region.forge.repairs[i].clone();
        let (need, seat) = self
            .machine(&r)
            .and_then(|m| m.units.iter().max_by_key(|u| u.bolts))
            .map_or((0, 0), |u| (u.bolts, self.node(&r).seat(&u.id)));
        self.repair_reached(&r, seat)?;
        if r.live {
            return Err(format!("сначала: {}", self.node(&r).power.open));
        }
        if r.bolts >= need {
            return Err("узел уже свободен".into());
        }
        self.region.forge.repairs[i].bolts += 1;
        self.fact("repair_bolt", json!({"id": r.id, "n": r.bolts + 1}));
        Ok(json!({"n": r.bolts + 1, "need": need}))
    }

    /// `forge_repair_pull {id, unit}`: a unit out: now one sees what it is.
    fn a_repair_pull(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let r = self.region.forge.repairs[i].clone();
        let unit = a["unit"].as_str().ok_or("нет unit")?;
        let u = self
            .machine(&r)
            .and_then(|m| m.units.iter().find(|u| u.id == unit))
            .cloned()
            .ok_or("такого узла здесь нет")?;
        self.repair_reached(&r, self.node(&r).seat(unit))?;
        if r.live {
            return Err(format!("сначала: {}", self.node(&r).power.open));
        }
        if r.bolts < u.bolts {
            return Err(format!(
                "держит крепко, сначала: {} (ещё {})",
                self.node(&r).lock.open,
                u.bolts - r.bolts
            ));
        }
        if r.units.get(unit).is_some_and(|x| x == "out") {
            return Err("уже вынут".into());
        }
        let bad = r.cause == unit && !self.repair_cured(&r);
        self.region.forge.repairs[i]
            .units
            .insert(unit.into(), "out".into());
        self.fact("repair_pull", json!({"id": r.id, "unit": unit, "bad": bad}));
        Ok(json!({"unit": unit, "bad": bad, "name": u.name,
                  "text": if bad { "вот причина" } else { "этот целый" }}))
    }

    /// `forge_repair_put {id, unit, how: "new" | "old"}`: a spare from the
    /// case that stands by a vehicle (on the ship: from its kit, the player's
    /// own part, or the workshop); or the old one back.
    fn a_repair_put(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let i = self.repair_at(a)?;
        let r = self.region.forge.repairs[i].clone();
        let unit = a["unit"].as_str().ok_or("нет unit")?.to_string();
        let u = self
            .machine(&r)
            .and_then(|m| m.units.iter().find(|u| u.id == unit))
            .cloned()
            .ok_or("такого узла здесь нет")?;
        if r.units.get(&unit).map(String::as_str) != Some("out") {
            return Err("место занято: сначала выньте старый".into());
        }
        let new = a["how"].as_str() != Some("old");
        let mut from = "kit";
        let mut price = 0;
        if new {
            let own = self
                .region
                .person
                .things
                .iter()
                .find(|t| t.kind == "part" && t.carried() && t.module.is_none())
                .map(|t| t.id.clone());
            let kit = self.repair_kit(&r.car);
            if self.diag_house(&r.car, &r.part) {
                let at = self.repair_pos(&r.car, &r.part).unwrap_or(p);
                self.diag_spend(at, &r.machine, &unit)?;
            } else if let Some(node) = self.repair_shop(p) {
                from = "shop";
                price = u.price;
                self.pay_node(&node, price, &u.name.to_lowercase())?;
            } else if kit > 0 {
                self.region.forge.kits.insert(r.car.clone(), kit - 1);
            } else if let Some(t) = own {
                from = "own";
                self.thing_gone(&t, "в ремонт");
            } else {
                return Err("запасные узлы кончились: нужна деталь или мастерская".into());
            }
        }
        let x = &mut self.region.forge.repairs[i];
        if new {
            x.units.insert(unit.clone(), "new".into());
        } else {
            x.units.remove(&unit);
        }
        self.fact(
            "repair_put",
            json!({"id": r.id, "unit": unit, "new": new, "from": from, "paid": price}),
        );
        Ok(json!({"unit": unit, "new": new, "from": from, "paid": price}))
    }

    /// `forge_repair_test {id}`: closed and live: three seconds, then the
    /// gauges read the norm, or the trouble is still there.
    fn a_repair_test_run(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let r = self.region.forge.repairs[i].clone();
        self.repair_is_shut(&r)?;
        if !r.live {
            return Err(format!("сначала: {}", self.node(&r).power.shut));
        }
        Ok(json!({"s": self.repair_test_from(i)}))
    }

    /// The test begins now: how long it takes, seconds.
    fn repair_test_from(&mut self, i: usize) -> f64 {
        let s = self.region.forge.data.repair.test_s;
        let until = self.t + s;
        let x = &mut self.region.forge.repairs[i];
        x.test = Some(until);
        x.passed = None;
        let id = x.id.clone();
        self.fact("repair_test", json!({"id": id, "s": s}));
        s
    }

    /// `forge_repair_patch {id}`: a field patch round the closed mechanism: it
    /// holds at 40 % until a workshop, once.
    fn a_repair_patch(&mut self, a: &Value) -> Res<Value> {
        let i = self.repair_at(a)?;
        let d = self.region.forge.data.repair.clone();
        let r = self.region.forge.repairs[i].clone();
        if r.patched {
            return Err("скрутка уже стоит: теперь только ремонт".into());
        }
        if r.patch.is_some() {
            return Err("уже делается".into());
        }
        self.repair_is_shut(&r)?;
        self.diag_needs(&r)?;
        if self.repair_health(&r.car, &r.part)? >= d.patch_to {
            return Err("скрутка здесь ничего не добавит".into());
        }
        self.region.forge.repairs[i].patch = Some(self.t + d.patch_s);
        self.fact("repair_patch", json!({"id": r.id, "s": d.patch_s}));
        Ok(json!({"s": d.patch_s}))
    }

    /// `forge_repair_swap {id}`: a whole new unit, in a workshop.
    fn a_repair_swap(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let i = self.repair_at(a)?;
        let node = self
            .repair_shop(p)
            .ok_or("целый узел меняют в мастерской: в мехцехе или в гараже")?;
        let r = self.region.forge.repairs[i].clone();
        let (price, name) = self
            .machine(&r)
            .map(|m| (m.swap, m.name.to_lowercase()))
            .ok_or("это чинят не здесь")?;
        // A whole one is put together of what lies on the shelf.
        let shop = self.shelf_near(p).unwrap_or("works");
        let keys: Vec<String> = (self.machine(&r))
            .filter(|_| self.diag_house(&r.car, &r.part))
            .map(|m| m.units.iter().map(|u| format!("{}/{}", r.machine, u.id)))
            .map(Iterator::collect)
            .unwrap_or_default();
        if let Some(key) = keys.iter().find(|k| self.shelf_have(shop, k) < 1) {
            return Err(self.shelf_none(shop, key));
        }
        self.pay_node(&node, price, &format!("новый узел: {name}"))?;
        for key in &keys {
            self.shelf_take(shop, key, "новый узел")?;
        }
        self.repair_heal(i, 100, "swap");
        Ok(json!({"paid": price}))
    }

    /// The part is healthy again; the case is closed.
    fn repair_heal(&mut self, i: usize, to: i64, how: &str) {
        let r = self.region.forge.repairs[i].clone();
        let now = self.repair_health(&r.car, &r.part).unwrap_or(0);
        let up = (to - now).max(0);
        if r.car == "ship" {
            let (t, at) = (self.t, self.ship.pos);
            if let Some(c) = self.ship.component_mut(&r.part) {
                c.history.push(WearEvent {
                    cause: "ремонт".into(),
                    amount: -up,
                    t,
                    at,
                });
            }
        } else if let Some(k) = self.fleet_index(&r.car) {
            self.fleet_fix(k, &r.part, up);
        }
        self.fact(
            "repair_done",
            json!({"id": r.id, "car": r.car, "part": r.part, "how": how, "health": now + up}),
        );
        if to >= 100 {
            self.diag_clear(&r);
            self.region.forge.repairs.remove(i);
        }
    }

    /// Under a cover the health may change while it stands open: a cause comes
    /// with a break and goes when somebody else mends it. Is it over with it?
    fn repair_house_tick(&mut self, k: usize, well: bool) -> bool {
        let r = self.region.forge.repairs[k].clone();
        if well != r.cause.is_empty() {
            let cause = if well {
                String::new()
            } else {
                self.repair_cause(&r.id, &r.machine)
            };
            let x = &mut self.region.forge.repairs[k];
            (x.a, x.b, x.eye, x.passed) = (None, None, None, None);
            x.units.retain(|_, u| u == "out");
            x.cause = cause;
        }
        well && r.live && r.test.is_none() && self.repair_is_shut(&r).is_ok()
    }

    pub(crate) fn repair_tick(&mut self, _dt: f64) {
        let now = self.t;
        let mut k = 0;
        while k < self.region.forge.repairs.len() {
            let r = self.region.forge.repairs[k].clone();
            if r.test.is_some_and(|t| now >= t) {
                let ok = self.repair_cured(&r);
                let (a, b) = (self.repair_reading(&r, "a"), self.repair_reading(&r, "b"));
                // Its own sensors only feel that it is hot: what the probes
                // would read is not theirs to say.
                let house = self.diag_house(&r.car, &r.part);
                let x = &mut self.region.forge.repairs[k];
                x.test = None;
                x.passed = Some(ok);
                if !house {
                    x.a = Some(a);
                    x.b = Some(b);
                }
                self.fact(
                    "repair_tested",
                    json!({"id": r.id, "ok": ok, "a": a, "b": b}),
                );
                if ok && !r.cause.is_empty() {
                    self.repair_heal(k, 100, "deep");
                    continue;
                }
            }
            if r.patch.is_some_and(|t| now >= t) {
                let to = self.region.forge.data.repair.patch_to;
                let x = &mut self.region.forge.repairs[k];
                x.patch = None;
                x.patched = true;
                self.repair_heal(k, to, "patch");
            }
            // Someone else mended it, or it is gone.
            let well = self.repair_health(&r.car, &r.part).unwrap_or(100)
                >= self.region.forge.data.repair.from;
            let over = if self.diag_house(&r.car, &r.part) {
                self.repair_house_tick(k, well)
            } else {
                well
            };
            if r.patch.is_none() && !r.patched && over {
                self.region.forge.repairs.remove(k);
                continue;
            }
            k += 1;
        }
        self.jobs_tick();
    }

    /// The broken machines near the player: the running cases, and every
    /// part of a vehicle near by that shows its trouble.
    pub(crate) fn repair_json(&self) -> Value {
        let d = &self.region.forge.data;
        let Some(eye) = self.region.person.eyes else {
            return json!([]);
        };
        let mut out: Vec<Value> = Vec::new();
        let mut one = |id: String, car: &str, part: &str, health: i64| {
            let blank = Repair {
                id: id.clone(),
                machine: machine_of(part).into(),
                car: car.into(),
                part: part.into(),
                live: true,
                steps: vec![0; d.nodes.node(machine_of(part)).steps.len()],
                ..Repair::default()
            };
            let r = self
                .region
                .forge
                .repairs
                .iter()
                .find(|r| r.id == id)
                .unwrap_or(&blank);
            let mut v = json!(r);
            let Some(m) = d.machines.get(&r.machine) else {
                return;
            };
            v["name"] = json!(m.name);
            v["health"] = json!(health);
            v["kit"] = json!(self.repair_kit(car));
            v["shop"] = json!(self.repair_shop(eye).is_some());
            // How many spares of each unit lie on the shelf of that workshop.
            if let Some(shop) = self.shelf_near(eye).filter(|_| self.diag_house(car, part)) {
                let have = |u: &UnitDef| self.shelf_have(shop, &format!("{}/{}", r.machine, u.id));
                v["shelf"] = json!(m.units.iter().map(have).collect::<Vec<i64>>());
            }
            if self.diag_house(car, part) {
                self.diag_case(r, health, &mut v);
            } else if !r.seen {
                v["cause"] = Value::Null;
            } else if let Some(c) = m.causes.iter().find(|c| c.id == r.cause) {
                v["symptom"] = json!(c.symptom);
            }
            out.push(v);
        };
        for (i, c) in self.region.fleet.cars.iter().enumerate() {
            if c.hidden || dist(c.pos, eye) > 45.0 || self.fleet_def(i).is_none() {
                continue;
            }
            for (part, h) in &c.parts {
                let id = format!("{}/{part}", c.id);
                // A machine that is well is told of while its cover is open.
                let open = || {
                    self.diag_house(&c.id, part)
                        && self.region.forge.repairs.iter().any(|r| r.id == id)
                };
                if (*h < d.repair.from || open()) && !self.squad_minds(i, part) {
                    one(id, &c.id, part, *h);
                }
            }
        }
        if dist(self.ship.pos, eye) < 60.0 {
            let h = self.ship.power_health();
            let there = self
                .ship
                .component("power_block")
                .is_some_and(|c| c.installed);
            if there && h < d.repair.from {
                one("ship/power_block".into(), "ship", "power_block", h);
            }
        }
        json!(out)
    }

    // ----- jobs -----

    pub(crate) fn jobs_json(&self) -> Value {
        let f = &self.region.forge;
        let list: Vec<Value> = f
            .data
            .jobs
            .iter()
            .zip(&f.jobs)
            .map(|(d, j)| {
                json!({"id": d.id, "node": f.data.node, "org": "pereval", "title": d.title,
                       "text": d.text, "pay": d.pay, "status": j.status, "kind": d.kind,
                       "module": d.module, "min_q": d.min_q, "car": j.car,
                       // Which unit is dead the gauges say, not the order.
                       "part": if d.kind == "weapon" { "" } else { j.part.as_str() },
                       "act": {"kind": "forge_job_take", "id": d.id}})
            })
            .collect();
        json!(list)
    }

    /// `forge_job_take {id}`: at the works' boards or the bench's screen.
    fn a_forge_job_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let d = self.fdata();
        let near = self
            .at_terminal_within(p, "jobs", 2.8)
            .or_else(|_| self.at_terminal_within(p, "forge", 2.8));
        if near.is_err() && a["wrist"].as_bool() != Some(true) {
            return Err("наряд берут на доске или у верстака".into());
        }
        let id = a["id"].as_str().ok_or("нет id")?;
        let i = d
            .jobs
            .iter()
            .position(|j| j.id == id)
            .ok_or("нет такого наряда")?;
        if self.region.forge.jobs[i].status != "open" {
            return Err("этот наряд уже взят".into());
        }
        if d.jobs[i].kind == "weapon" && self.region.forge.order.is_some() {
            return Err("верстак занят: закончите начатое".into());
        }
        self.job_begin(i);
        Ok(json!({"job": id, "car": self.region.forge.jobs[i].car}))
    }

    pub(crate) fn job_begin(&mut self, i: usize) {
        let d = self.fdata();
        let mut car = String::new();
        let mut part = String::new();
        let n = self.region.forge.jobs[i].n + 1;
        if d.jobs[i].kind == "repair" {
            part = ["wheel_rl", "wheel_fl", "motor"][(n as usize - 1) % 3].to_string();
            let k = self.fleet_spawn("rover", "civil", "customer", 0.0, 900.0, 0.0);
            self.stand_at_spot(k, &d.place, "park_3");
            let c = &mut self.region.fleet.cars[k];
            c.name = "Вездеход заказчика".into();
            c.parts.insert(part.clone(), 18);
            car = c.id.clone();
        }
        let weapon = d.weapons.get(&d.jobs[i].module);
        if let Some(w) = weapon.filter(|_| d.jobs[i].kind == "weapon") {
            part = ["coil", "cell", "barrel"][(n as usize - 1) % 3].to_string();
            let mut parts = json!({});
            for (slot, id) in &w.factory {
                parts[slot.as_str()] = json!({"id": id, "q": super::SHOP_Q, "own": false,
                                              "dead": *slot == part});
            }
            let id = self.thing_make(
                &w.thing,
                json!({"name": "Карабин охраны", "quality": super::SHOP_Q,
                       "module": {"type": "weapon", "weapon": d.jobs[i].module, "parts": parts}}),
                TLoc::Spot {
                    place: d.place.clone(),
                    id: d.spot.clone(),
                },
            );
            if let Some(t) = self.thing(&id) {
                self.forge_service(&t, Some(d.jobs[i].id.clone()));
            }
        }
        self.region.forge.jobs[i] = Job {
            id: d.jobs[i].id.clone(),
            status: "taken".into(),
            car,
            part,
            until: 0.0,
            n,
        };
        self.fact("job_taken", json!({"job": d.jobs[i].id}));
    }

    /// Stand a vehicle at a spot of a place, at rest.
    pub(crate) fn stand_at_spot(&mut self, i: usize, place: &str, spot: &str) {
        let Some((s, at)) = self.spot(place, spot) else {
            return;
        };
        let Some(pl) = self.places.get(place) else {
            return;
        };
        let b = Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z);
        let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians();
        let c = &mut self.region.fleet.cars[i];
        c.pos = at;
        c.q = Rot(b.compose(Quat::axis_angle([0.0, 1.0, 0.0], yaw)));
    }

    /// `forge_job_hand {id, thing?}`: a made module over the bench's screen.
    fn a_job_hand(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let d = self.fdata();
        self.at_terminal_within(p, "forge", 2.8)?;
        let id = a["id"].as_str().ok_or("нет id")?;
        let i = d
            .jobs
            .iter()
            .position(|j| j.id == id)
            .ok_or("нет такого наряда")?;
        let j = &d.jobs[i];
        if self.region.forge.jobs[i].status == "taken" && j.kind == "weapon" {
            let done = |o: &super::Order| o.job.as_deref() == Some(id) && o.phase == "ready";
            if !self.region.forge.order.as_ref().is_some_and(done) {
                return Err("он ещё не стреляет: почините и проверьте".into());
            }
            self.job_weapon_away(id, "сдано по наряду");
            self.job_pay(i)?;
            return Ok(json!({"job": id, "paid": j.pay}));
        }
        if self.region.forge.jobs[i].status != "taken" || j.kind != "module" {
            return Err("этот наряд не взят".into());
        }
        let fits = |t: &Thing| {
            (t.carried()
                || matches!(&t.loc, TLoc::Spot { place, id } if *place == d.place && *id == d.spot))
                && t.module
                    .as_ref()
                    .is_some_and(|m| m["module"].as_str() == Some(j.module.as_str()))
        };
        let t = self
            .region
            .person
            .things
            .iter()
            .find(|t| fits(t) && a["thing"].as_str().is_none_or(|x| x == t.id))
            .cloned()
            .ok_or("сначала соберите то, что заказали")?;
        let q = t.quality.unwrap_or(0);
        if q < j.min_q {
            return Err(format!("качество {q}, а просят от {}", j.min_q));
        }
        if let Some(o) = &self.region.forge.order
            && o.thing.as_deref() == Some(t.id.as_str())
        {
            self.region.forge.order = None;
        }
        self.thing_gone(&t.id, "сдано по наряду");
        self.net_give(&d.node, "modules", 0.07, "наряд верстака");
        self.job_pay(i)?;
        Ok(json!({"job": id, "paid": j.pay}))
    }

    /// The customer's weapon leaves the bench, and with it every unit that
    /// was taken off it.
    fn job_weapon_away(&mut self, id: &str, why: &str) {
        let of = |o: &super::Order| o.job.as_deref() == Some(id);
        let o = self.region.forge.order.take_if(|o| of(o));
        let mut away: Vec<String> = o.and_then(|o| o.thing).into_iter().collect();
        let loose = |t: &&Thing| {
            let m = t.module.as_ref();
            t.kind == "part" && m.is_some_and(|m| m["job"].as_str() == Some(id))
        };
        let things = &self.region.person.things;
        away.extend(things.iter().filter(loose).map(|t| t.id.clone()));
        for t in away {
            self.thing_gone(&t, why);
        }
    }

    /// `forge_job_drop {id}`: the customer's weapon goes back as it is.
    fn a_forge_job_drop(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        self.at_terminal_within(p, "forge", 2.8)?;
        let id = a["id"].as_str().ok_or("нет id")?;
        let d = self.fdata();
        let mine = |j: &super::data::JobDef| j.id == id && j.kind == "weapon";
        let i = d.jobs.iter().position(mine).ok_or("нет такого наряда")?;
        if self.region.forge.jobs[i].status != "taken" {
            return Err("этот наряд не взят".into());
        }
        self.job_weapon_away(id, "возвращено заказчику");
        self.region.forge.jobs[i].status = "open".into();
        self.fact("job_dropped", json!({"job": id}));
        Ok(json!({"job": id}))
    }

    /// The debugger empties the bench: a customer's weapon in it is not taken
    /// yet.
    pub(crate) fn job_weapon_reset(&mut self) {
        let d = self.fdata();
        for (j, run) in d.jobs.iter().zip(&mut self.region.forge.jobs) {
            if j.kind == "weapon" && run.status == "taken" {
                run.status = "open".into();
            }
        }
    }

    fn job_pay(&mut self, i: usize) -> Res<()> {
        let d = self.fdata();
        let j = &d.jobs[i];
        self.pay(
            &format!("n:{}", d.node),
            "player",
            j.pay,
            &format!("наряд: {}", j.title.to_lowercase()),
        )?;
        self.law_rep("pereval", 8, &j.title);
        let until = self.t + 240.0;
        let x = &mut self.region.forge.jobs[i];
        x.status = "done".into();
        x.until = until;
        self.fact("job_done", json!({"job": j.id, "paid": j.pay}));
        self.message(
            "Мехцех «Север»",
            &format!("Наряд «{}» принят, {} кр на счёте.", j.title, j.pay),
            "",
        );
        Ok(())
    }

    fn jobs_tick(&mut self) {
        for i in 0..self.region.forge.jobs.len() {
            let j = self.region.forge.jobs[i].clone();
            if j.status == "taken" && !j.car.is_empty() {
                let ok = self
                    .fleet_index(&j.car)
                    .is_some_and(|k| self.region.fleet.cars[k].part(&j.part) >= 60);
                if ok {
                    let _ = self.job_pay(i);
                }
            }
            if j.status == "done" && self.t > j.until {
                // The customer drove off; the order comes again.
                if let Some(k) = self.fleet_index(&j.car) {
                    self.fleet_hide(k);
                }
                self.region.forge.jobs[i].status = "open".into();
            }
        }
    }

    // ----- the debugger -----

    /// `truck`: a wounded truck at the roadside before the works' gate;
    /// `garage`: the customer's rover in the yard.
    pub(crate) fn repair_setup(&mut self, stage: &str) -> Res<Value> {
        let place = self.region.forge.data.place.clone();
        if stage == "garage" {
            let i = self
                .region
                .forge
                .data
                .jobs
                .iter()
                .position(|j| j.kind == "repair")
                .ok_or("нет такого наряда")?;
            if self.region.forge.jobs[i].status == "open" {
                self.job_begin(i);
            }
            return Ok(json!({"place": place, "car": self.region.forge.jobs[i].car}));
        }
        if stage == "fit" {
            let own = |c: &Car| c.owner == "player" && c.kind == "rover";
            let i = match self.region.fleet.cars.iter().position(own) {
                Some(i) => i,
                None => self.fleet_spawn("rover", "civil", "player", 0.0, 900.0, 0.0),
            };
            self.stand_at_spot(i, &place, "park_2");
            let id = self.region.fleet.cars[i].id.clone();
            return Ok(json!({"place": place, "car": id}));
        }
        let pl = self.places.get(&place).cloned().ok_or("нет места")?;
        let at = pl.frame.to_system([8.5, 0.0, 90.0]);
        let xz = self.region.geo.xz(at);
        let i = self.fleet_spawn("truck", "cargo", "pereval", xz[0], xz[1], 0.0);
        let b = Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z);
        let c = &mut self.region.fleet.cars[i];
        c.q = Rot(b);
        c.name = "Вол № 7".into();
        c.hull = 96;
        c.parts.insert("wheel_ml".into(), 12);
        c.parts.insert("motor".into(), 44);
        let id = c.id.clone();
        Ok(json!({"place": place, "car": id}))
    }
}
