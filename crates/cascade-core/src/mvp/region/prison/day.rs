//! The day of «Тишина» by the term's own clock: a meal, a count, the guard of
//! the corridor who can be talked round, and what the stall sells under the
//! counter. Each helps with the sentence or with the way out, and nobody has
//! to: who wants to leave loses nothing by staying away.
//!
//! - The **meal** gives a pack of food from the line in the mess, and the
//!   guard of the corridor eats there too: nobody looks into the showers.
//! - The **count**: who stands still in the corridor for it gets a few
//!   seconds off. Who is missing is not looked for: they count the living.
//! - The **guard** takes food or a medpen and looks away for two minutes.
//! - The **stall** has a wrench for whoever knows of the grate, for seconds.
//!
//! Decided by the agent, Alex has not looked (2026-12-23).
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, dist};
use super::super::person::{REACH, TLoc};
use super::guards::{Duty, Guard, flat};
use super::{Phase, inside};
use serde::Deserialize;
use serde_json::{Value, json};

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub(super) struct DayCfg {
    /// Seconds of one round.
    cycle_s: f64,
    meal: MealCfg,
    count: CountCfg,
    friend: FriendCfg,
    pub(super) under: UnderCfg,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct MealCfg {
    /// When in the round it begins, how long it lasts.
    at_s: f64,
    s: f64,
    /// Where a hand takes the pack.
    line: V3,
    thing: String,
    /// Where the guard of the corridor eats.
    guard_at: V3,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct CountCfg {
    at_s: f64,
    s: f64,
    room: String,
    stand_s: f64,
    merit_s: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct FriendCfg {
    guard: String,
    name: String,
    things: Vec<String>,
    /// Seconds that he looks away.
    s: f64,
    /// What he says: before anybody tried the grate, after it, for a gift,
    /// more for a gift from one who does not know the way yet, while he
    /// looks away.
    lines: Vec<String>,
    asks: Vec<String>,
    thanks: String,
    hint: String,
    after: Vec<String>,
}

/// What the stall sells to those who know what for.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub(super) struct UnderCfg {
    npc: String,
    pub(super) thing: String,
    s: f64,
    sold: String,
}

#[derive(Clone, Debug, Default)]
pub(super) struct Day {
    /// Seconds of the term's own clock.
    pub(super) s: f64,
    /// What goes on now: `meal`, `count` or nothing.
    now: &'static str,
    /// The pack of this meal was taken; this count was stood.
    fed: bool,
    counted: bool,
    /// Where one stands for the count and for how long already.
    at: V3,
    stood: f64,
    /// Until then the guard of the corridor looks away, or stands and talks.
    away: f64,
    talk: f64,
    said: usize,
}

impl DayCfg {
    fn events(&self) -> [(&'static str, f64, f64); 2] {
        [
            ("meal", self.meal.at_s, self.meal.s),
            ("count", self.count.at_s, self.count.s),
        ]
    }

    /// What the clock says at the term's second `s`: what goes on and the
    /// seconds it lasts yet.
    fn now(&self, s: f64) -> (&'static str, f64) {
        let u = s.rem_euclid(self.cycle_s.max(1.0));
        self.events()
            .into_iter()
            .find(|(_, at, l)| u >= *at && u < at + l)
            .map_or(("", 0.0), |(id, at, l)| (id, at + l - u))
    }

    /// Seconds until a meal or a count begins.
    fn until(&self, id: &str, s: f64) -> f64 {
        let e = self.events().into_iter().find(|e| e.0 == id);
        e.map_or(0.0, |e| (e.1 - s).rem_euclid(self.cycle_s.max(1.0)))
    }
}

impl Day {
    /// Seconds that nobody of the corridor looks anywhere: he eats, or he
    /// was given something.
    fn off_s(&self, c: &DayCfg, t: f64) -> f64 {
        let (what, left) = c.now(self.s);
        (self.away - t).max(if what == "meal" { left } else { 0.0 })
    }
}

impl World {
    /// The term's own clock runs while the player serves.
    pub(super) fn prison_day(&mut self, dt: f64, here: &str, feet: V3) {
        let cfg = self.region.prison.cfg.clone();
        let c = &cfg.day;
        if c.cycle_s <= 0.0 {
            return;
        }
        let d = &mut self.region.prison.day;
        d.s += dt;
        let (what, left) = c.now(d.s);
        if what != d.now {
            d.now = what;
            (d.fed, d.counted, d.stood) = (false, false, 0.0);
            if !what.is_empty() {
                self.fact("prison_day", json!({"what": what, "s": left}));
            }
            return;
        }
        if what != "count" || d.counted {
            return;
        }
        if here != c.count.room || flat(d.at, feet) > 0.25 {
            d.at = feet;
            d.stood = 0.0;
            return;
        }
        d.stood += dt;
        if d.stood >= c.count.stand_s {
            d.counted = true;
            self.prison_merit(c.count.merit_s, "поверка");
        }
    }

    /// The guard of the corridor off his round: a word with the player, the
    /// meal, two minutes for a gift. True: he is about it now.
    pub(super) fn guard_day(&self, g: &mut Guard, dt: f64, feet: V3) -> bool {
        let s = &self.region.prison;
        let c = &s.cfg.day;
        if g.id != c.friend.guard || s.phase != Phase::Held || g.meter > 0.3 {
            return false;
        }
        if self.t < s.day.talk {
            g.v = 0.0;
            g.turn_to(feet, dt * 5.0);
            return true;
        }
        if s.day.off_s(c, self.t) <= 0.0 {
            // Out of the mess by its door, not through the wall.
            if (g.pos[2] - g.home[2]).abs() > 1.0 {
                g.duty = Duty::Back;
                g.way.clear();
                return true;
            }
            return false;
        }
        let at = c.meal.guard_at;
        if flat(g.pos, at) < 0.3 {
            g.v = 0.0;
            g.way.clear();
            g.turn_to(c.meal.line, dt * 4.0);
            return true;
        }
        g.way_t -= dt;
        if g.way.is_empty() || g.way_t <= 0.0 {
            g.way_t = 4.0;
            g.way = self.guard_way(g.pos, at);
        }
        g.follow(g.walk * 1.3, dt);
        true
    }

    /// Seconds that nobody looks into the showers, whatever the pump does.
    pub(super) fn prison_off_s(&self) -> f64 {
        let s = &self.region.prison;
        s.day.off_s(&s.cfg.day, self.t).max(0.0)
    }

    /// Does this guard look away now for what he was given?
    pub(super) fn prison_blind(&self, g: &Guard) -> bool {
        let s = &self.region.prison;
        g.id == s.cfg.day.friend.guard && self.t < s.day.away
    }

    pub(super) fn day_json(&self) -> Value {
        let s = &self.region.prison;
        let (c, d) = (&s.cfg.day, &s.day);
        if s.phase != Phase::Held || c.cycle_s <= 0.0 {
            return Value::Null;
        }
        let (what, left) = c.now(d.s);
        json!({
            "now": what, "left_s": left,
            "meal_s": c.until("meal", d.s), "count_s": c.until("count", d.s),
            "food": what == "meal" && !d.fed,
            "counted": d.counted, "stood": (d.stood / c.count.stand_s.max(0.1)).min(1.0),
            "off_s": self.prison_off_s(), "away_s": (d.away - self.t).max(0.0),
            "under": self.prison_under(),
        })
    }

    /// Has the stall something under the counter for this one?
    fn prison_under(&self) -> bool {
        let s = &self.region.prison;
        let c = &s.cfg.day.under;
        let mut things = self.region.person.things.iter();
        s.phase == Phase::Held
            && !c.thing.is_empty()
            && (s.known || s.hinted)
            && !s.grate_open
            && !things.any(|t| t.kind == c.thing && t.carried())
    }

    // ----- acts -----

    /// `prison_meal {}`: the pack of this meal, from the line in the mess.
    pub(super) fn a_prison_meal(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let c = &cfg.day.meal;
        let me = self.actor_pos(a)?;
        let pl = self.places.get(&cfg.place).ok_or("здесь такого нет")?;
        let d = dist(pl.frame.to_system(c.line), me);
        if d > REACH {
            return Err(format!("далеко: {d:.1} м, нужно {REACH} м"));
        }
        let s = &mut self.region.prison;
        if s.phase != Phase::Held {
            return Err("раздача только для заключённых".into());
        }
        if s.day.now != "meal" {
            let m = (cfg.day.until("meal", s.day.s) / 60.0).ceil();
            return Err(format!("раздача пуста, обед через {m:.0} мин"));
        }
        if s.day.fed {
            return Err("свой паёк вы взяли".into());
        }
        s.day.fed = true;
        let id = self.thing_make(&c.thing, Value::Null, TLoc::Gone);
        self.thing_give(&id);
        self.fact("prison_meal", json!({"thing": id}));
        Ok(json!({"thing": id}))
    }

    /// `prison_talk`, `prison_give` with the guard of the corridor: he walks,
    /// so the reach is to where he stands now.
    pub(super) fn prison_guard_talk(&mut self, a: &Value, give: bool) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let c = &cfg.day.friend;
        let me = self.actor_pos(a)?;
        let t = self.t;
        let s = &self.region.prison;
        let g = s.guards.iter().find(|g| g.id == c.guard);
        let g = g.ok_or("его здесь нет")?;
        let f = &self.places.get(&cfg.place).ok_or("его здесь нет")?.frame;
        let d = dist(f.to_system([g.pos[0], g.pos[1] + 1.4, g.pos[2]]), me);
        if d > 3.2 {
            return Err(format!("далеко: {d:.1} м, нужно 3.2 м"));
        }
        if s.phase != Phase::Held || g.duty != Duty::Post || !inside(&s.here) {
            return Err("ему не до разговоров".into());
        }
        let (away, knows, tried) = (t < s.day.away, s.known || s.hinted, s.tries > 0);
        self.region.prison.day.talk = t + 3.0;
        if give && !away {
            let h = self.thing_in_hand().ok_or("в руке ничего нет")?;
            if !c.things.contains(&h.kind) {
                return Err("он возьмёт паёк или аптечку".into());
            }
            self.thing_gone(&h.id, "отдано караульному");
            let s = &mut self.region.prison;
            s.day.away = t + c.s;
            s.known = true;
            s.hinted = true;
            let text = if knows {
                c.thanks.clone()
            } else {
                format!("{} {}", c.thanks, c.hint)
            };
            self.fact("prison_friend", json!({"thing": h.kind, "s": c.s}));
            self.message(&c.name, &text, "prison");
            return Ok(json!({"who": c.name, "text": text, "away_s": c.s}));
        }
        let list = match (away, tried) {
            (true, _) => &c.after,
            (_, true) => &c.asks,
            _ => &c.lines,
        };
        let n = &mut self.region.prison.day.said;
        let text = list.get(*n % list.len().max(1)).cloned();
        *n += 1;
        Ok(json!({"who": c.name, "text": text.unwrap_or_default(), "away_s": 0}))
    }

    /// `prison_under {}`: what the stall's man keeps under the counter, for
    /// seconds of the sentence.
    pub(super) fn a_prison_under(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let c = &cfg.day.under;
        self.prison_reach(a, &cfg.place, &c.npc, 3.2)?;
        if !self.prison_under() {
            return Err("он делает вид, что не понял".into());
        }
        if self.region.prison.left_s + c.s > cfg.cap_s {
            return Err("срок больше некуда".into());
        }
        let who = self.spot(&cfg.place, &c.npc);
        let who = who.and_then(|s| s.0["name"].as_str().map(str::to_string));
        let id = self.thing_make(&c.thing, Value::Null, TLoc::Gone);
        let name = self.thing(&id).map(|t| t.name).unwrap_or_default();
        let t = self.t;
        let s = &mut self.region.prison;
        s.left_s += c.s;
        s.last = json!({"t": t, "s": c.s, "why": name});
        let left = s.left_s;
        self.thing_give(&id);
        self.fact(
            "kiosk",
            json!({"thing": id, "kind": c.thing, "seconds": c.s, "left_s": left, "under": true}),
        );
        Ok(json!({"who": who, "text": c.sold, "thing": id, "seconds": c.s, "left_s": left}))
    }

    /// The debugger: so many seconds before the next meal.
    pub(super) fn prison_day_at(&mut self, before: f64) {
        let c = &self.region.prison.cfg.day;
        let s = (c.meal.at_s - before).max(0.0);
        self.region.prison.day = Day {
            s,
            ..Day::default()
        };
    }
}
