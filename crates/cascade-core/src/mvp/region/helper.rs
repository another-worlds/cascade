//! «Помощник на день» (ADR 0103): the mechanic in the yard of the works who
//! teaches to mend.
//!
//! A vehicle waits in the yard with two broken machines from the first second
//! of the world. The first one is mended together: the mechanic looks at what
//! the hands have done (the case, the answer of the eyes, the two readings,
//! what was pulled out) and asks the next question; she never names the dead
//! unit and never touches a thing. The second one the player mends alone, she
//! only answers the test. A repair that did not help sends back to the sign
//! that speaks against it. The work itself is the ordinary one (diag.rs,
//! forge/repair.rs); the steps are those of a story (story.rs), the words are
//! data (`data/mvp-helper.json`). At the end there is money for the work, the
//! card «sign → cause», which goes into the lid of the case, and the vehicle
//! drives home.
use super::super::World;
use super::super::economy::Res;
use super::super::math::dist;
use super::forge::repair::Repair;
use super::person::{TLoc, Thing};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

/// The debugger's starts: before the mechanic; the first machine is mended;
/// both are, and the card waits; long after.
pub const STAGES: &[&str] = &["start", "second", "card", "after"];

pub const HELPER_JSON: &str = include_str!("../../../data/mvp-helper.json");

/// One machine to mend and what is said about it.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct TaskDef {
    pub part: String,
    pub cause: String,
    /// What the story is told when it is mended.
    pub key: String,
    /// She asks at every step; else she only answers the test.
    pub taught: bool,
    pub lines: BTreeMap<String, String>,
    /// A unit that was changed in vain → the sign that speaks against it; an
    /// empty name: nothing was changed.
    pub miss: BTreeMap<String, String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct HelperData {
    pub story: String,
    pub place: String,
    pub node: String,
    pub npc: String,
    pub car: String,
    pub car_name: String,
    /// The node the vehicle drives home to.
    pub home: String,
    pub kit_spot: String,
    pub card: String,
    pub health: i64,
    /// Paid when the first machine is mended, credits.
    pub advance: i64,
    pub reach: f64,
    /// She speaks to who is so near the vehicle, metres.
    pub near: f64,
    pub settle_s: f64,
    pub idle_s: f64,
    pub leave_s: f64,
    pub hello_s: f64,
    pub unseen: f64,
    /// The way out of the yard, metres of the place.
    pub out: Vec<[f64; 2]>,
    pub again: Vec<String>,
    pub tasks: Vec<TaskDef>,
    pub lines: BTreeMap<String, String>,
}

/// What she waits for now.
#[derive(Clone, Debug, Default)]
struct Mark {
    task: usize,
    id: String,
    since: f64,
    /// 0: not said yet, 1: said, 2: said once more to who stands idle.
    said: u8,
}

/// The part's state.
#[derive(Clone, Debug, Default)]
pub struct Helper {
    pub data: HelperData,
    ready: bool,
    next: f64,
    /// Her case, lent for the work and then the player's.
    pub kit: String,
    mark: Mark,
    /// Lines that were said: `<task>/<mark>`.
    said: BTreeSet<String>,
    /// The machines that are mended.
    pub done: BTreeSet<usize>,
    /// When the vehicle may leave; it is on its way; it is gone.
    leave: Option<f64>,
    going: bool,
    pub gone: bool,
    hello: f64,
    /// Until when her last words are read: she does not talk over herself.
    hush: f64,
}

impl Helper {
    pub fn load() -> Helper {
        Helper {
            data: serde_json::from_str(HELPER_JSON).expect("data/mvp-helper.json parses"),
            hello: f64::MIN,
            ..Helper::default()
        }
    }
}

impl World {
    /// The machine of this case is one of the two that wait here: its cause.
    pub(crate) fn helper_cause(&self, id: &str) -> Option<&str> {
        let h = &self.region.helper;
        let part = id.strip_prefix(h.data.car.as_str())?.strip_prefix('/')?;
        let k = h.data.tasks.iter().position(|t| t.part == part)?;
        (!h.done.contains(&k)).then(|| h.data.tasks[k].cause.as_str())
    }

    /// On this vehicle the program does not name the dead unit: she switched
    /// it off.
    pub(crate) fn helper_mute(&self, car: &str) -> bool {
        self.region.helper.data.car == car
    }

    /// The vehicle stands in the queue with its two troubles, her case beside
    /// her, before anybody has come.
    fn helper_ready(&mut self) {
        let d = self.region.helper.data.clone();
        self.region.helper.ready = true;
        if let Some(i) = self.fleet_index(&d.car) {
            let c = &mut self.region.fleet.cars[i];
            c.name = d.car_name.clone();
            c.locked = true;
            for t in &d.tasks {
                c.parts.insert(t.part.clone(), d.health);
            }
        }
        if let Some((s, pos)) = self.spot(&d.place, &d.kit_spot) {
            let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians();
            let org = self.org_of_owner(&d.node);
            let extra =
                json!({"module": self.diag_full(""), "owner": org, "name": "Кейс механика"});
            let kind = self.region.diag.data.kit.thing.clone();
            self.region.helper.kit = self.thing_make(&kind, extra, TLoc::World { pos, yaw });
        }
    }

    /// The work is taken: the vehicle is open to the player, the case is lent.
    pub(crate) fn helper_begin(&mut self) {
        let kit = self.region.helper.kit.clone();
        if let Some(t) = self.region.person.get_mut(&kit) {
            t.owner = None;
            t.stolen = false;
        }
        self.region.helper.mark = Mark::default();
    }

    /// Her name; nobody, when she cannot answer.
    fn helper_who(&self) -> Option<String> {
        let d = &self.region.helper.data;
        if !self.folk_there(&d.place, &d.npc) {
            return None;
        }
        let (s, _) = self.spot(&d.place, &d.npc)?;
        s["name"].as_str().map(str::to_string)
    }

    fn helper_say(&mut self, text: &str) {
        let Some(who) = self.helper_who().filter(|_| !text.is_empty()) else {
            return;
        };
        let story = self.region.helper.data.story.clone();
        // As long as the visor shows the line (story.mjs, `readTime`).
        let n = (who.chars().count() + text.chars().count()) as f64;
        self.region.helper.hush = self.t + (2.2 + n * 0.052).min(9.0);
        self.message_voice(&who, text, &story);
    }

    fn helper_line(&self, id: &str) -> String {
        let l = &self.region.helper.data.lines;
        l.get(id).cloned().unwrap_or_default()
    }

    /// Is the machine of a task well?
    fn helper_well(&self, k: usize) -> bool {
        let d = &self.region.helper.data;
        self.fleet_index(&d.car).is_some_and(|i| {
            self.region.fleet.cars[i].part(&d.tasks[k].part) >= self.region.forge.data.repair.from
        })
    }

    /// Where the player is with a machine: the question that comes next. An
    /// empty one: she waits and says nothing.
    fn helper_stands(&self, k: usize) -> String {
        let h = &self.region.helper;
        let t = &h.data.tasks[k];
        let id = format!("{}/{}", h.data.car, t.part);
        let r = self.region.forge.repairs.iter().find(|r| r.id == id);
        if !t.taught {
            // She is silent, but for the word of the machine.
            return match r {
                Some(r) if r.passed == Some(false) && r.test.is_none() && !is_out(r) => {
                    miss(r, &t.cause)
                }
                _ => "start".into(),
            };
        }
        let at = self.repair_pos(&h.data.car, &t.part);
        let desk = at.is_some_and(|p| self.diag_desk(p).is_some());
        let Some(r) = r else {
            return if desk { "kit" } else { "come" }.into();
        };
        if r.test.is_some() {
            return String::new();
        }
        let state = |u: &str| r.units.get(u).map_or("", String::as_str);
        let measured = r.eye.is_some() && r.a.is_some() && r.b.is_some();
        if is_out(r) {
            return if state(&t.cause) == "out" {
                "right"
            } else if measured {
                "wrong"
            } else {
                "guess"
            }
            .into();
        }
        if state(&t.cause) == "new" {
            return "shut".into();
        }
        if r.passed == Some(false) {
            return miss(r, &t.cause);
        }
        match &r.eye {
            _ if !desk => "come",
            None => "kit",
            Some(e) if *e != self.helper_sign(k) => "eye_wrong",
            _ if r.a.is_none() => "eye",
            _ if r.b.is_none() => "a",
            _ => "b",
        }
        .into()
    }

    /// What the eyes see with the cause of a task: the likeliest answer.
    fn helper_sign(&self, k: usize) -> String {
        let t = &self.region.helper.data.tasks[k];
        let code = self.region.diag.data.codes.get(&t.part);
        let odds = code.and_then(|c| c.causes.get(&t.cause));
        odds.and_then(|o| o.eye.iter().max_by_key(|x| x.1))
            .map(|x| x.0.clone())
            .unwrap_or_default()
    }

    /// The words of a mark.
    fn helper_words(&self, k: usize, mark: &str) -> String {
        let t = &self.region.helper.data.tasks[k];
        match mark.strip_prefix("miss:") {
            Some(u) => t.miss.get(u).cloned().unwrap_or_default(),
            None => t.lines.get(mark).cloned().unwrap_or_default(),
        }
    }

    /// The machine she looks at now: of those that are not mended the one the
    /// hands are at, else the first.
    fn helper_task(&self) -> Option<usize> {
        let h = &self.region.helper;
        let left = || (0..h.data.tasks.len()).filter(|k| !h.done.contains(k));
        let begun = |k: &usize| {
            let part = &h.data.tasks[*k].part;
            (self.region.forge.repairs.iter())
                .any(|r| r.car == h.data.car && r.part == *part && begun(r))
        };
        left().find(begun).or_else(|| left().next())
    }

    pub(crate) fn helper_tick(&mut self, _dt: f64) {
        if !self.region.helper.ready {
            self.helper_ready();
        }
        if self.t < self.region.helper.next {
            return;
        }
        self.region.helper.next = self.t + 0.2;
        let story = self.region.helper.data.story.clone();
        if self.story_active(&story) {
            for k in 0..self.region.helper.data.tasks.len() {
                if !self.region.helper.done.contains(&k) && self.helper_well(k) {
                    self.helper_mended(k);
                }
            }
            self.helper_teach();
        } else if !self.region.helper.done.is_empty() {
            self.helper_home();
            self.helper_greets();
        }
    }

    /// Is the player near the vehicle, or near her?
    fn helper_near(&self) -> bool {
        let d = &self.region.helper.data;
        let Some(e) = self.region.person.eyes else {
            return false;
        };
        let car = self
            .fleet_index(&d.car)
            .map(|i| self.region.fleet.cars[i].pos);
        let her = self.spot(&d.place, &d.npc).map(|x| x.1);
        [car, her]
            .into_iter()
            .flatten()
            .any(|p| dist(p, e) < d.near)
    }

    /// A question when the hands have come to it; once more to who stands
    /// before it for long.
    fn helper_teach(&mut self) {
        let Some(k) = self.helper_task().filter(|_| self.helper_near()) else {
            return;
        };
        let id = self.helper_stands(k);
        let t = self.t;
        let m = &self.region.helper.mark;
        if m.id != id || m.task != k {
            self.region.helper.mark = Mark {
                task: k,
                id,
                since: t,
                said: 0,
            };
            return;
        }
        let d = &self.region.helper.data;
        let wait = if m.said == 0 { d.settle_s } else { d.idle_s };
        if id.is_empty() || m.said > 1 || t - m.since < wait {
            return;
        }
        let key = format!("{k}/{id}");
        let kind = id.split(':').next().unwrap_or_default();
        let again = d.again.iter().any(|x| x == kind);
        // A mistake is answered at once; a question waits until the last words
        // are read, and is then the one that is true at that moment.
        if !again && t < self.region.helper.hush {
            return;
        }
        let fresh = again || !self.region.helper.said.contains(&key);
        // Alone with a machine one is not asked twice.
        let speaks = fresh || (m.said == 1 && d.tasks[k].taught);
        let h = &mut self.region.helper;
        h.mark.since = t;
        h.mark.said += 1;
        if speaks {
            h.said.insert(key);
            let words = self.helper_words(k, &id);
            self.helper_say(&words);
        }
    }

    /// A machine is well again: a word, the advance, the step of the story.
    fn helper_mended(&mut self, k: usize) {
        let d = self.region.helper.data.clone();
        let first = self.region.helper.done.is_empty();
        self.region.helper.done.insert(k);
        let id = format!("{}/{}", d.car, d.tasks[k].part);
        let how = (self.facts.iter().rev())
            .find(|f| f.kind == "repair_done" && f.data["id"].as_str() == Some(&id))
            .and_then(|f| f.data["how"].as_str().map(str::to_string));
        if first && d.advance > 0 {
            let from = format!("n:{}", d.node);
            let _ = self.pay(&from, "player", d.advance, "задаток: помощник на день");
        }
        let left = self.helper_task().is_some();
        let words = if how.as_deref() == Some("swap") {
            self.helper_line("swap")
        } else if left && !d.tasks[k].taught {
            self.helper_words(k, "early")
        } else {
            self.helper_words(k, "done")
        };
        self.helper_say(&words);
        self.fact("helper_mended", json!({"id": id, "how": how}));
        self.story_done(&d.tasks[k].key);
    }

    /// The work is over and nobody is at the vehicle: it drives home, and is
    /// out of the world when nobody sees it.
    fn helper_home(&mut self) {
        let d = self.region.helper.data.clone();
        if self.region.helper.gone {
            return;
        }
        let Some(i) = self.fleet_index(&d.car) else {
            return;
        };
        let t = self.t;
        if self.region.helper.going {
            let c = &self.region.fleet.cars[i];
            let far = (self.region.person.eyes).is_none_or(|e| dist(c.pos, e) > d.unseen);
            if far && !c.hidden {
                self.fleet_hide(i);
                self.region.helper.gone = true;
            }
            return;
        }
        let inside = self.region.fleet.player.is_some_and(|p| p.0 == i);
        if inside || self.diag_rides(&d.car) || self.helper_hands(&d.car) {
            self.region.helper.leave = None;
            return;
        }
        let at = *self.region.helper.leave.get_or_insert(t + d.leave_s);
        if t < at {
            return;
        }
        self.region.helper.going = true;
        let c = &mut self.region.fleet.cars[i];
        c.rented = false;
        c.locked = true;
        let mut way: Vec<[f64; 2]> = Vec::new();
        if let Some(pl) = self.places.get(&d.place) {
            for p in &d.out {
                let at = pl.frame.to_system([p[0], 0.0, p[1]]);
                way.push(self.region.geo.xz(at));
            }
        }
        if let Some(route) = self.region.roads.route(&d.node, &d.home) {
            way.extend(self.fleet_lane(&route));
        }
        self.fleet_go(i, &way, 13.0);
        self.fact("helper_home", json!({"car": d.car}));
        if self.helper_near() {
            let words = self.helper_line("bye");
            self.helper_say(&words);
        }
    }

    /// Does a machine of this vehicle stand open?
    fn helper_hands(&self, car: &str) -> bool {
        (self.region.forge.repairs.iter()).any(|r| r.car == car && begun(r))
    }

    /// Who helped is greeted as one of theirs.
    fn helper_greets(&mut self) {
        let d = &self.region.helper.data;
        let her = self.spot(&d.place, &d.npc).map(|x| x.1);
        let near = (her.zip(self.region.person.eyes)).is_some_and(|(p, e)| dist(p, e) < 7.0);
        let (t, wait) = (self.t, d.hello_s);
        let was = self.region.helper.hello;
        if near {
            self.region.helper.hello = t;
            if self.region.helper.gone && t - was > wait {
                let words = self.helper_line("hello");
                self.helper_say(&words);
            }
        }
    }

    pub(crate) fn helper_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "helper_talk" => self.a_helper_talk(a),
            _ => return None,
        })
    }

    /// `helper_talk {}`: a word with the mechanic. It takes the work, asks for
    /// the question once more, and at the end gives the card.
    fn a_helper_talk(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let d = self.region.helper.data.clone();
        let (_, at) = self.spot(&d.place, &d.npc).ok_or("здесь никого нет")?;
        let far = dist(at, p);
        if far > d.reach {
            return Err(format!("далеко: {far:.1} м, нужно {} м", d.reach));
        }
        let who = self.helper_who().ok_or("ответить некому")?;
        let step = self.helper_step();
        let words = match step {
            "take" => {
                self.story_begin(&d.story)?;
                self.story_done(&format!("take:{}", d.story));
                self.story_kit(&d.story);
                self.helper_line("take")
            }
            "teach" | "alone" => {
                let k = self.helper_task().unwrap_or(0);
                let id = self.helper_stands(k);
                let t = self.t;
                self.region.helper.said.insert(format!("{k}/{id}"));
                self.region.helper.mark = Mark {
                    task: k,
                    id: id.clone(),
                    since: t,
                    said: 1,
                };
                let words = self.helper_words(k, &id);
                if step == "alone" && !id.starts_with("miss:") || words.is_empty() {
                    self.helper_line("ask")
                } else {
                    words
                }
            }
            "card" => {
                let id = self.thing_make(&d.card, Value::Null, TLoc::Gone);
                self.thing_give(&id);
                self.story_done("helper_card");
                self.helper_line("card")
            }
            "lid" => self.helper_line("lid"),
            _ => self.helper_line("hello"),
        };
        self.region.helper.hello = self.t;
        self.helper_say(&words);
        Ok(json!({"who": who, "text": words, "step": step}))
    }

    /// Where the day stands: `take`, `teach`, `alone`, `card`, `lid`, `done`.
    fn helper_step(&self) -> &'static str {
        let h = &self.region.helper;
        let s = &self.region.story;
        let Some(run) = s.index(&h.data.story).map(|i| &s.runs[i]) else {
            return "done";
        };
        match run.status.as_str() {
            "done" => return "done",
            "active" => {}
            _ => return "take",
        }
        match self.helper_task() {
            Some(k) if h.data.tasks[k].taught => "teach",
            Some(_) => "alone",
            None if run.keys.contains("helper_card") => "lid",
            None => "card",
        }
    }

    /// The card that somebody carries.
    fn helper_card(&self) -> Option<&Thing> {
        let kind = &self.region.helper.data.card;
        (self.region.person.things.iter()).find(|t| t.kind == *kind && t.carried())
    }

    /// `diag_card {kit}`: the card under the clip of an open lid, or out of it.
    pub(crate) fn a_diag_card(&mut self, a: &Value) -> Res<Value> {
        let t = self.diag_kit_at(a)?;
        let m = t.module.clone().unwrap_or_default();
        if m["open"] != true {
            return Err("сначала раскройте кейс".into());
        }
        if let Some(card) = m["card"].as_str() {
            self.thing_to_hand(card)?;
            self.diag_write(&t.id, |m| m["card"] = Value::Null);
            self.fact("diag_card", json!({"kit": t.id, "on": false}));
            return Ok(json!({"on": false}));
        }
        let card = self.helper_card().map(|c| c.id.clone());
        let card = card.ok_or("карточки у вас нет")?;
        if m["car"] == json!(self.region.helper.data.car) {
            return Err("этот кейс уедет с машиной: вложите в свой".into());
        }
        self.thing_move(&card, TLoc::Box { id: t.id.clone() });
        self.diag_write(&t.id, |m| m["card"] = json!(card));
        self.fact("diag_card", json!({"kit": t.id, "on": true}));
        self.story_done("helper_lid");
        Ok(json!({"on": true}))
    }

    pub(crate) fn helper_json(&self) -> Value {
        let h = &self.region.helper;
        let d = &h.data;
        json!({"step": self.helper_step(), "npc": format!("{}/{}", d.place, d.npc),
            "there": self.folk_there(&d.place, &d.npc), "name": self.helper_who(), "car": d.car, "kit": h.kit,
            "asks": h.mark.id, "gone": h.gone})
    }

    pub(crate) fn helper_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "helper" || !STAGES.contains(&stage) {
            return None;
        }
        Some(self.helper_stage(stage))
    }

    /// The day begins anew, then goes as far as the start wants.
    fn helper_stage(&mut self, stage: &str) -> Res<Value> {
        let d = self.region.helper.data.clone();
        let i = self.fleet_index(&d.car).ok_or("нет такой машины")?;
        self.diag_fall(i);
        let of = format!("{}/", d.car);
        self.region.forge.repairs.retain(|r| !r.id.starts_with(&of));
        self.cabin_forget(&d.car);
        let kit = self.region.helper.kit.clone();
        let inside = TLoc::Box { id: kit.clone() };
        let things = &mut self.region.person.things;
        things.retain(|t| t.id != kit && t.loc != inside && t.kind != d.card);
        self.region.helper = Helper::load();
        if let Some(k) = self.region.story.index(&d.story) {
            self.region.story.runs[k] = super::story::Run {
                status: "open".into(),
                ..Default::default()
            };
        }
        let c = &mut self.region.fleet.cars[i];
        (c.hidden, c.go, c.rented, c.hull) = (false, None, false, 100);
        (c.v, c.vel) = (0.0, [0.0; 3]);
        c.parts.clear();
        self.stand_at_spot(i, &d.place, "park_4");
        self.helper_ready();
        let out =
            json!({"place": d.place, "npc": d.npc, "car": d.car, "kit": self.region.helper.kit});
        if stage == "start" {
            return Ok(out);
        }
        self.story_begin(&d.story)?;
        self.story_done(&format!("take:{}", d.story));
        self.story_kit(&d.story);
        let n = if stage == "second" { 1 } else { d.tasks.len() };
        for t in &d.tasks[..n] {
            self.region.fleet.cars[i].parts.insert(t.part.clone(), 100);
        }
        self.region.helper.next = 0.0;
        self.helper_tick(0.0);
        self.story_tick(0.0);
        if stage == "after" {
            self.story_done("helper_card");
            self.story_done("helper_lid");
            self.story_tick(0.0);
            self.fleet_hide(i);
            self.region.helper.gone = true;
            self.region.helper.going = true;
        }
        Ok(out)
    }
}

/// Is a machine opened, or anything known or taken out?
fn begun(r: &Repair) -> bool {
    let read = r.eye.is_some() || r.a.is_some() || r.b.is_some();
    read || !r.units.is_empty() || !r.live || r.steps.iter().any(|n| *n > 0)
}

/// Is a unit out of its seat?
fn is_out(r: &Repair) -> bool {
    r.units.values().any(|u| u == "out")
}

/// The test did not help: which unit was changed in vain.
fn miss(r: &Repair, cause: &str) -> String {
    let vain = r.units.iter().find(|(u, s)| *s == "new" && *u != cause);
    format!("miss:{}", vain.map_or("", |x| x.0.as_str()))
}

#[cfg(test)]
mod tests;
