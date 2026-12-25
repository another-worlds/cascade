//! The stories: chains of steps through the district's own systems.
//!
//! A story never does anything for the player and never moves them: it only
//! watches the world and names the next step. The steps are data
//! (`data/mvp-stories.json`); a step is done when its condition holds, and
//! what was done early counts, so the order of play is free. The parts report
//! what the world cannot see by itself with [`World::story_done`].
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist};
use super::Region;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

/// The stories' data compiled into the core.
pub const STORIES_JSON: &str = include_str!("../../../data/mvp-stories.json");

/// A step.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct StepDef {
    pub id: String,
    pub text: String,
    pub when: Value,
    pub target: Value,
    /// {who, text}: a message when the step begins.
    pub say: Value,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct RewardDef {
    pub credits: i64,
    /// Of them a part has already paid on the way (an advance).
    pub early: i64,
    pub from: String,
    pub rep: BTreeMap<String, i64>,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct StoryDef {
    pub id: String,
    pub title: String,
    pub org: String,
    /// Places whose job boards offer it; empty: it begins by itself.
    pub boards: Vec<String>,
    pub text: String,
    pub minutes: i64,
    pub reward: RewardDef,
    pub steps: Vec<StepDef>,
    pub end: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct File {
    stories: Vec<StoryDef>,
}

/// A story in this world.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Run {
    /// `open`, `active`, `done`.
    pub status: String,
    pub step: usize,
    /// What the parts reported since it began.
    pub keys: BTreeSet<String>,
    pub began: Option<f64>,
    pub ended: Option<f64>,
}

#[derive(Clone, Debug, Default)]
pub struct Story {
    pub defs: Vec<StoryDef>,
    pub runs: Vec<Run>,
    /// The story the guide follows.
    pub active: Option<usize>,
    /// The facts read so far.
    seen: usize,
    /// Messages for the wristband: {t, who, text}.
    pub says: Vec<Value>,
}

impl Story {
    pub fn new(_r: &Region) -> Story {
        let f: File = serde_json::from_str(STORIES_JSON).expect("data/mvp-stories.json parses");
        Story {
            runs: f
                .stories
                .iter()
                .map(|_| Run {
                    status: "open".into(),
                    ..Run::default()
                })
                .collect(),
            defs: f.stories,
            ..Story::default()
        }
    }

    pub fn index(&self, id: &str) -> Option<usize> {
        self.defs.iter().position(|d| d.id == id)
    }
}

/// The part's own data for the page (`region().story`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    /// A part of the district reports that something of a story happened
    /// (`pump_found`, `convoy_clear`, …). Every running story remembers it.
    pub(crate) fn story_done(&mut self, key: &str) {
        let mut news = false;
        for r in self.region.story.runs.iter_mut() {
            if r.status == "active" {
                news |= r.keys.insert(key.to_string());
            }
        }
        if news {
            self.fact("story_key", json!({"key": key}));
        }
    }

    /// Begin a story (a job board, a part of the district, the debugger).
    pub(crate) fn story_begin(&mut self, id: &str) -> Res<()> {
        let i = self.region.story.index(id).ok_or("нет такой истории")?;
        let t = self.t;
        let r = &mut self.region.story.runs[i];
        if r.status == "active" {
            self.region.story.active = Some(i);
            return Ok(());
        }
        *r = Run {
            status: "active".into(),
            began: Some(t),
            ..Run::default()
        };
        self.region.story.active = Some(i);
        self.fact("story", json!({"story": id, "status": "active"}));
        self.story_say(i, 0);
        Ok(())
    }

    /// The world took back what the later steps of a story stand on (a
    /// capture): the story is at `step` again and forgets these reports.
    pub(crate) fn story_back(&mut self, id: &str, step: &str, forget: &[&str]) {
        let Some(i) = self.region.story.index(id) else {
            return;
        };
        let steps = &self.region.story.defs[i].steps;
        let Some(k) = steps.iter().position(|s| s.id == step) else {
            return;
        };
        let later: Vec<String> = steps[k..]
            .iter()
            .map(|s| format!("fact:{}", s.id))
            .collect();
        let r = &mut self.region.story.runs[i];
        if r.status != "active" {
            return;
        }
        r.keys
            .retain(|x| !forget.contains(&x.as_str()) && !later.contains(x));
        if r.step > k {
            r.step = k;
            self.fact("story_back", json!({"story": id, "step": step}));
        }
    }

    /// A story that began by itself has nothing to go on with (the fine is paid
    /// before the patrol came): it waits for its beginning again.
    pub(crate) fn story_off(&mut self, id: &str) {
        let Some(i) = self.region.story.index(id) else {
            return;
        };
        let s = &mut self.region.story;
        if s.runs[i].status != "active" {
            return;
        }
        s.runs[i] = Run {
            status: "open".into(),
            ..Run::default()
        };
        if s.active == Some(i) {
            s.active = s.runs.iter().position(|r| r.status == "active");
        }
        self.fact("story", json!({"story": id, "status": "open"}));
    }

    /// Is this story running?
    pub(crate) fn story_active(&self, id: &str) -> bool {
        let s = &self.region.story;
        s.index(id).is_some_and(|i| s.runs[i].status == "active")
    }

    /// Does a running story stand at this step?
    pub(crate) fn story_step_is(&self, id: &str, step: &str) -> bool {
        let s = &self.region.story;
        s.index(id).is_some_and(|i| {
            let r = &s.runs[i];
            r.status == "active" && s.defs[i].steps.get(r.step).is_some_and(|x| x.id == step)
        })
    }

    fn story_say(&mut self, i: usize, step: usize) {
        let s = &self.region.story.defs[i];
        let say = s.steps.get(step).map_or(Value::Null, |x| x.say.clone());
        if say.is_object() {
            let id = s.id.clone();
            self.message(
                say["who"].as_str().unwrap_or(""),
                say["text"].as_str().unwrap_or(""),
                &id,
            );
        }
    }

    /// A message on the player's wristband.
    pub(crate) fn message(&mut self, who: &str, text: &str, story: &str) {
        let v = json!({"t": self.t, "who": who, "text": text, "story": story});
        self.message_put(v);
    }

    /// A shout: the visor shows it before what still waits to be read.
    pub(crate) fn message_now(&mut self, who: &str, text: &str, story: &str) {
        let v = json!({"t": self.t, "who": who, "text": text, "story": story, "now": true});
        self.message_put(v);
    }

    /// Somebody who stands by speaks while the hands work: the visor shows it
    /// also over the line of what the dot is on, but never over a motion.
    pub(crate) fn message_voice(&mut self, who: &str, text: &str, story: &str) {
        let v = json!({"t": self.t, "who": who, "text": text, "story": story,
            "now": true, "voice": true});
        self.message_put(v);
    }

    fn message_put(&mut self, v: Value) {
        self.region.story.says.push(v.clone());
        let n = self.region.story.says.len();
        if n > 40 {
            self.region.story.says.drain(..n - 40);
        }
        self.fact("message", v);
    }

    /// The system position of a step's target, when it has one.
    fn story_target(&self, t: &Value) -> Option<V3> {
        if let Some(car) = t["car"].as_str() {
            return self.fleet_index(car).map(|i| self.region.fleet.cars[i].pos);
        }
        if let Some(n) = t["node"].as_str() {
            let g = self.region.data.node(n)?.gate;
            return Some(self.region.geo.point(&self.terrain, g[0], g[1], 1.5));
        }
        if let (Some(x), Some(z)) = (t["x"].as_f64(), t["z"].as_f64()) {
            return Some(self.region.geo.point(&self.terrain, x, z, 1.5));
        }
        let place = t["place"].as_str()?;
        if let Some(s) = t["spot"].as_str() {
            return self.spot(place, s).map(|x| x.1);
        }
        let pl = self.places.get(place)?;
        match t["terminal"].as_str() {
            Some(id) => pl
                .terminals
                .iter()
                .find(|x| x.id == id)
                .map(|x| pl.frame.to_system(x.pos)),
            None => Some(pl.frame.to_system(pl.spawn)),
        }
    }

    fn story_holds(&self, w: &Value, r: &Run) -> bool {
        if let Some(a) = w["all"].as_array() {
            return a.iter().all(|x| self.story_holds(x, r));
        }
        if let Some(a) = w["any"].as_array() {
            return a.iter().any(|x| self.story_holds(x, r));
        }
        if let Some(k) = w["key"].as_str() {
            return r.keys.contains(k);
        }
        if let Some(m) = w["mode"].as_u64() {
            let p = &self.region.person;
            if p.eyes.is_none() || u64::from(p.mode) != m {
                return false;
            }
            return match w["car"].as_str() {
                Some(c) => self
                    .region
                    .fleet
                    .player
                    .is_some_and(|(i, _)| self.region.fleet.cars[i].id == c),
                None => true,
            };
        }
        if w["near"].is_object() {
            let n = &w["near"];
            let r = n["r"].as_f64().unwrap_or(10.0);
            let at = match n["node"].as_str() {
                Some(id) => self.region.data.node(id).map(|d| {
                    self.region
                        .geo
                        .point(&self.terrain, d.pos[0], d.pos[1], 0.0)
                }),
                None => self.story_target(n),
            };
            return match (self.region.person.eyes, at) {
                (Some(e), Some(p)) => dist(e, p) <= r,
                _ => false,
            };
        }
        if w["stock"].is_object() {
            let s = &w["stock"];
            let have = self.net_stock(
                s["node"].as_str().unwrap_or(""),
                s["good"].as_str().unwrap_or(""),
            );
            return have >= s["min"].as_f64().unwrap_or(0.0);
        }
        false
    }

    pub(crate) fn story_tick(&mut self, _dt: f64) {
        // Facts named by a step's condition count as reports.
        let from = std::mem::replace(&mut self.region.story.seen, self.facts.len());
        let mut hits: Vec<(usize, String)> = Vec::new();
        for (i, r) in self.region.story.runs.iter().enumerate() {
            if r.status != "active" {
                continue;
            }
            for st in &self.region.story.defs[i].steps {
                let Some(kind) = st.when["fact"].as_str() else {
                    continue;
                };
                let fits = self.facts[from.min(self.facts.len())..].iter().any(|f| {
                    f.kind == kind
                        && st.when["with"]
                            .as_object()
                            .is_none_or(|w| w.iter().all(|(k, v)| f.data[k.as_str()] == *v))
                });
                if fits {
                    hits.push((i, format!("fact:{}", st.id)));
                }
            }
        }
        for (i, k) in hits {
            self.region.story.runs[i].keys.insert(k);
        }
        for i in 0..self.region.story.runs.len() {
            loop {
                let r = &self.region.story.runs[i];
                if r.status != "active" {
                    break;
                }
                let d = &self.region.story.defs[i];
                let Some(st) = d.steps.get(r.step) else {
                    self.story_end(i);
                    break;
                };
                let done =
                    r.keys.contains(&format!("fact:{}", st.id)) || self.story_holds(&st.when, r);
                if !done {
                    break;
                }
                let (id, step) = (d.id.clone(), st.id.clone());
                self.region.story.runs[i].step += 1;
                self.fact("story_step", json!({"story": id, "step": step}));
                let next = self.region.story.runs[i].step;
                self.story_say(i, next);
            }
        }
    }

    fn story_end(&mut self, i: usize) {
        let d = self.region.story.defs[i].clone();
        let t = self.t;
        let r = &mut self.region.story.runs[i];
        r.status = "done".into();
        r.ended = Some(t);
        if self.region.story.active == Some(i) {
            self.region.story.active = None;
        }
        if d.reward.credits > 0 {
            let _ = self.pay(
                &d.reward.from,
                "player",
                d.reward.credits - d.reward.early,
                &format!("«{}»", d.title),
            );
        }
        for (org, n) in &d.reward.rep {
            self.law_rep(org, *n, &format!("«{}»", d.title));
        }
        self.fact("story", json!({"story": d.id, "status": "done"}));
        if !d.end.is_empty() {
            self.message(&d.title, &d.end, &d.id);
        }
    }

    pub(crate) fn story_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "story_take" => self.a_story_take(a),
            "story_follow" => {
                let id = a["story"].as_str().unwrap_or("");
                match self.region.story.index(id) {
                    Some(i) if self.region.story.runs[i].status == "active" => {
                        self.region.story.active = Some(i);
                        Ok(json!({"story": id}))
                    }
                    _ => Err("эта история не начата".into()),
                }
            }
            _ => return None,
        })
    }

    /// `story_take {story}`: at a job board that offers it, or on the
    /// wristband (the board's own list, as mobile contracts work).
    fn a_story_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["story"].as_str().ok_or("нет story")?.to_string();
        let i = self.region.story.index(&id).ok_or("нет такой истории")?;
        let d = &self.region.story.defs[i];
        if d.boards.is_empty() {
            return Err("это не берут на доске".into());
        }
        if a["wrist"].as_bool() != Some(true) {
            let (place, _) = self.at_terminal_within(p, "jobs", 2.8)?;
            if !self.region.story.defs[i].boards.contains(&place) {
                return Err("этот наряд на другой доске".into());
            }
        }
        if self.region.story.runs[i]
            .keys
            .contains(&format!("take:{id}"))
            && self.region.story.runs[i].status == "active"
        {
            return Err("наряд уже у вас".into());
        }
        self.story_begin(&id)?;
        self.story_done(&format!("take:{id}"));
        self.story_kit(&id);
        Ok(json!({"story": id}))
    }

    /// What a story lends when it is taken.
    pub(crate) fn story_kit(&mut self, id: &str) {
        if id == "helper" {
            self.helper_begin();
        }
        let lend = match id {
            "water" => vec!["v_truck1"],
            "forge" => vec!["v_rover2"],
            "convoy" => vec!["v_apc1"],
            "helper" => vec!["v_helper"],
            _ => vec![],
        };
        for car in lend {
            if let Some(i) = self.fleet_index(car) {
                let c = &mut self.region.fleet.cars[i];
                c.rented = true;
                c.locked = false;
                c.energy = c.energy.max(90.0);
            }
        }
        if id == "forge"
            && !self
                .region
                .person
                .things
                .iter()
                .any(|t| t.kind == "drill" && t.carried())
        {
            let t = self.thing_make("drill", json!({}), super::person::TLoc::Gone);
            if !t.is_empty() {
                self.thing_give(&t);
            }
        }
    }

    pub(crate) fn story_json(&self) -> Value {
        let s = &self.region.story;
        let list: Vec<Value> = s
            .defs
            .iter()
            .zip(&s.runs)
            .map(|(d, r)| {
                let steps: Vec<Value> = d
                    .steps
                    .iter()
                    .enumerate()
                    .map(|(k, st)| {
                        let now = r.status == "active" && k == r.step;
                        let mut v = json!({"id": st.id, "text": st.text, "now": now,
                            "done": r.status == "done" || (r.status == "active" && k < r.step),
                            "target": st.target});
                        // In the prison the step is what is true this moment.
                        let own = (now && d.id == "prison")
                            .then(|| self.prison_next())
                            .flatten();
                        if let Some(n) = own {
                            v["at"] = json!(n.at.or_else(|| self.story_target(&n.target)));
                            v["text"] = json!(n.text);
                            v["target"] = n.target;
                        } else if let Some((text, at)) = (now && d.id == "helper")
                            .then(|| self.helper_next())
                            .flatten()
                        {
                            // Where the player stands with it, not only the step.
                            v["at"] = json!(at.or_else(|| self.story_target(&st.target)));
                            v["text"] = json!(text);
                            // It changes within the step: one message, kept true.
                            v["live"] = json!(true);
                        } else if now {
                            v["at"] = json!(self.story_target(&st.target));
                        }
                        v
                    })
                    .collect();
                // Begun already (one woke up in it), but its job still waits on a board.
                let asks = r.status == "active"
                    && !d.boards.is_empty()
                    && !r.keys.contains(&format!("take:{}", d.id));
                let mut v = json!({"id": d.id, "title": d.title, "org": d.org, "text": d.text,
                    "status": r.status, "asks": asks, "boards": d.boards, "minutes": d.minutes,
                    "reward": {"credits": d.reward.credits, "rep": d.reward.rep},
                    "end": d.end, "began": r.began, "ended": r.ended});
                v["steps"] = Value::Array(steps);
                v
            })
            .collect();
        obj!({"active": s.active.map(|i| s.defs[i].id.clone()), "list": list,
            "says": json!(s.says)})
    }

    pub(crate) fn story_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::World;
    use serde_json::json;

    #[test]
    fn a_story_counts_what_was_done_early_and_pays_at_the_end() {
        let mut w = World::new(1);
        assert!(w.region.story.defs.len() >= 5);
        w.story_begin("shift").unwrap();
        w.story_tick(0.1);
        assert_eq!(w.region.story.runs[4].step, 0);
        // Reported out of order: it waits for its turn.
        w.story_done("shift_done");
        w.story_tick(0.1);
        assert_eq!(w.region.story.runs[4].step, 0);
        w.story_done("take:shift");
        w.story_done("shift_start");
        w.story_tick(0.1);
        assert_eq!(w.region.story.runs[4].step, 3);
        let before = w.econ.accounts["player"];
        w.story_done("shift_paid");
        w.story_tick(0.1);
        w.story_tick(0.1);
        assert_eq!(w.region.story.runs[4].status, "done");
        assert_eq!(w.econ.accounts["player"], before + 40);
        assert_eq!(w.econ.money_sum(), 0);
        assert!(w.law_rep_of("pereval") >= 30);
        let v = w.story_json();
        assert_eq!(v["list"][4]["steps"][0]["done"], json!(true));
    }
}
