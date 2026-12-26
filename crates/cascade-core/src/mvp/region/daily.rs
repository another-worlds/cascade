//! The everyday things of the places: light switches, sinks and showers, hot
//! water, stoves, fridges and drawers, medicine cabinets, radios, notes,
//! bells, dice, pots with plants, fire extinguishers (ADR 0084).
//!
//! Alex, 2026-12-22: «взаимодействие с окружением; садиться, ложиться, брать
//! вещи. Все физическое». They are the spots of kind `use` in the places'
//! data (the generator `apps/mvp/tools/region/daily.mjs` hangs them on the
//! walls); `use` names what a spot is. What they do is quick, never needed
//! and tied to what the district already has: water comes out of the place's
//! tank and does not come when the tank is dry, a drawer of somebody else is
//! a theft, a dark room hides, news on the radio are the district's own, a
//! burning vehicle can be put out while it burns.
//!
//! Everything they change is kept here, so another player would see the same:
//! the light that is off, the door that stands open, the ration on the plate.
//! Decided by the agent, Лёша не смотрел: the numbers (`data/mvp-daily.json`).
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, add, dist, dot, len, mad, norm, scale, sub};
use super::super::noise::{hash3, unit};
use super::local3;
use super::person::{REACH, TLoc, Thing, in_box};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

/// The debugger's starts of this part: scenario `touch`.
pub const STAGES: &[&str] = &["canteen", "wash", "fire"];
/// The page is told of what stands this close to the eyes, metres.
const NEAR: f64 = 70.0;
/// Somebody helps themselves from a medicine cabinet below this health.
pub const HURT: i64 = 60;

fn own() -> &'static Value {
    static OWN: std::sync::OnceLock<Value> = std::sync::OnceLock::new();
    OWN.get_or_init(|| {
        serde_json::from_str(include_str!("../../../data/mvp-daily.json")).unwrap_or(Value::Null)
    })
}
/// A number of the data file: `num("tea", "hot_s")`.
fn num(part: &str, key: &str) -> f64 {
    own()[part][key].as_f64().unwrap_or(0.0)
}
fn int(part: &str, key: &str) -> i64 {
    own()[part][key].as_i64().unwrap_or(0)
}
/// The n-th line of a list, round and round.
fn line(v: &Value, n: u64) -> String {
    let Some(l) = v.as_array().filter(|l| !l.is_empty()) else {
        return String::new();
    };
    l[(n % l.len() as u64) as usize]
        .as_str()
        .unwrap_or("")
        .to_string()
}

/// The part's own data for the page (`region().daily`).
pub fn fixed() -> Value {
    own().clone()
}

/// A vehicle that burns: at nought it is out.
#[derive(Clone, Debug, PartialEq)]
pub struct Burn {
    pub car: String,
    pub since: f64,
    /// 0…1: how much of the fire is left; foam takes it.
    pub heat: f64,
    /// Put out by hand at this time.
    pub out: Option<f64>,
}

/// The state of the everyday things.
#[derive(Clone, Debug, Default)]
pub struct Daily {
    /// Rooms whose light is off: "place/room" → since when.
    pub off: BTreeMap<String, f64>,
    /// Cups taken off a kettle's rack: "place/spot" → how many, since when.
    pub cups: BTreeMap<String, (i64, f64)>,
    /// Rations on plates: the thing → since when.
    pub plates: BTreeMap<String, f64>,
    /// Doors and drawers that stand open: "place/spot".
    pub open: BTreeSet<String>,
    /// What a radio plays: 1 news, 2 music, 3 the garrison; no entry: off.
    pub radio: BTreeMap<String, u8>,
    /// Notes the player has read.
    pub read: BTreeSet<String>,
    /// Pots watered: "place/spot" → when.
    pub plants: BTreeMap<String, f64>,
    /// Washed and warm until then: wounds close faster, thirst comes slower.
    pub clean_until: f64,
    pub warm_until: f64,
    /// Portions of the shower that ran just now, and when the last one did.
    soak: (i64, f64),
    pub fires: Vec<Burn>,
    /// What is left of a percent of foam, and of one that runs back into a
    /// bottle on its hook.
    foam: f64,
    fill: f64,
    /// What the players at the tables lost: npc → (credits, when).
    purse: BTreeMap<String, (i64, f64)>,
    /// How many times in a row each of them lost.
    streak: BTreeMap<String, u32>,
    rolls: u64,
    lines: u64,
    /// When an organisation last thanked for a watered plant.
    thanks: BTreeMap<String, f64>,
    /// The cook has her blue mug back.
    pub mug: bool,
    /// The facts read so far.
    read_f: usize,
    hurt: f64,
}

/// Litres that a spot holds as a locker does, if it does.
pub(crate) fn litres_of(s: &Value) -> Option<f64> {
    match s["kind"].as_str() {
        Some("locker") => Some(super::person::LOCKER_L),
        Some("use") => s["store"].as_f64(),
        _ => None,
    }
}

/// The longest thing that goes into such a spot, centimetres: its own number,
/// a tall locker's, or a drawer's.
pub(crate) fn cm_of(s: &Value) -> i64 {
    let tall = s["kind"].as_str() == Some("locker");
    s["cm"].as_i64().unwrap_or(if tall { 170 } else { 60 })
}

/// The cups of a kettle: its own number of them, or the usual one.
fn rack_of(s: &Value) -> i64 {
    s["rack"].as_i64().unwrap_or_else(|| int("tea", "rack"))
}

/// Why a thing does not go into this spot, if so.
pub(crate) fn not_here(s: &Value, t: &Thing) -> Option<String> {
    let own = t.kind == "extinguisher";
    if let Some(k) = s["holds"].as_str().filter(|k| *k != t.kind) {
        return Some(super::super::hab::holds(k));
    }
    match s["use"].as_str() {
        Some("fire") if !own => Some("здесь висит огнетушитель".into()),
        Some("medkit") if t.kind != "medpen" => Some("сюда кладут аптечки".into()),
        _ => None,
    }
}

impl World {
    // ----- what the other parts ask -----

    /// Is the light out in the room round this point?
    pub(crate) fn daily_dark(&self, p: V3) -> bool {
        self.region.daily.off.keys().any(|k| {
            let Some((place, room)) = k.split_once('/') else {
                return false;
            };
            self.room_box(place, room)
                .is_some_and(|b| self.in_room(place, &b, p))
        })
    }

    /// What washing and a hot drink add to the body's own healing.
    pub(crate) fn daily_heal(&self) -> f64 {
        let d = &self.region.daily;
        let on = |t: f64, k: f64| if self.t < t { k } else { 0.0 };
        on(d.clean_until, 0.5) + on(d.warm_until, 0.25)
    }

    /// A warm body asks for less water.
    pub(crate) fn daily_thirst(&self) -> f64 {
        if self.t < self.region.daily.warm_until {
            0.7
        } else {
            1.0
        }
    }

    /// Somebody hurt may take medicine out of a cabinet on the wall.
    pub(crate) fn daily_may(&self, t: &Thing) -> bool {
        let TLoc::Locker { place, id } = &t.loc else {
            return false;
        };
        t.kind == "medpen"
            && self.fight.fighter.health < HURT
            && (self.spot(place, id)).is_some_and(|(s, _)| s["aid"].as_bool() == Some(true))
    }

    /// The drink that a person swallows: a hot one warms.
    pub(crate) fn daily_sip(&mut self, t: &Thing) {
        if t.tea && t.hot_until > self.t {
            let until = self.t + num("tea", "warm_s");
            let d = &mut self.region.daily;
            d.warm_until = d.warm_until.max(until);
        }
    }

    /// A ration eaten: what it gives and for how long it feeds beyond the
    /// usual. A hot one gives more, a meal at a table lasts longer.
    pub(crate) fn daily_meal(&self, t: &Thing) -> (i64, f64) {
        if t.name.starts_with("Подгоревший") {
            return (int("stove", "burnt"), -super::person::FED_S * 0.5);
        }
        let hot = t.hot_until > self.t;
        let table = self.person_mode() == 3;
        let more = if hot { num("stove", "fed_s") } else { 0.0 }
            + if table { num("stove", "table_s") } else { 0.0 };
        (if hot { int("stove", "health") } else { 25 }, more)
    }

    fn room_box(&self, place: &str, room: &str) -> Option<(V3, V3)> {
        let pl = self.places.get(place)?;
        let s = (pl.spots.iter())
            .find(|s| s["use"].as_str() == Some("switch") && s["room"].as_str() == Some(room))?;
        Some((local3(&s["box"][0])?, local3(&s["box"][1])?))
    }

    fn in_room(&self, place: &str, b: &(V3, V3), p: V3) -> bool {
        (self.places.get(place)).is_some_and(|pl| {
            let l = pl.frame.to_local(p);
            in_box(&json!({"min": b.0, "max": b.1}), l)
        })
    }

    // ----- the clock -----

    pub(crate) fn daily_tick(&mut self, dt: f64) {
        self.daily_facts();
        self.daily_lights();
        self.daily_fires(dt);
        self.daily_hooks(dt);
        let now = self.t;
        // A ration forgotten on a plate burns.
        let late = num("stove", "burn_s");
        let burnt: Vec<String> = (self.region.daily.plates.iter())
            .filter(|(_, t)| now - **t > late)
            .map(|(id, _)| id.clone())
            .collect();
        for id in burnt {
            self.region.daily.plates.remove(&id);
            if let Some(t) = self.region.person.get_mut(&id) {
                t.name = "Подгоревший паёк".into();
                t.hot_until = now + num("stove", "hot_s");
                self.fact("burnt", json!({"thing": id}));
            }
        }
        // The kitchen puts a cup back now and then; a door swings to when
        // nobody is near.
        let back = num("tea", "back_s");
        for (k, (n, t)) in &mut self.region.daily.cups {
            // Nobody else washes up aboard the ship.
            if *n > 0 && now - *t > back && !k.starts_with("ship/") {
                *n -= 1;
                *t = now;
            }
        }
        let open: Vec<String> = self.region.daily.open.iter().cloned().collect();
        for k in open {
            let far = k.split_once('/').and_then(|(p, s)| self.spot(p, s));
            let eyes = self.region.person.eyes;
            if far.is_none_or(|(_, at)| eyes.is_none_or(|e| dist(e, at) > 7.0)) {
                self.region.daily.open.remove(&k);
            }
        }
    }

    /// New facts: a vehicle that bursts begins to burn.
    fn daily_facts(&mut self) {
        let from = self.region.daily.read_f.min(self.facts.len());
        let cars: Vec<String> = (self.facts[from..].iter())
            .filter(|f| f.kind == "vehicle_wreck")
            .filter_map(|f| f.data["vehicle"].as_str().map(str::to_string))
            .collect();
        self.region.daily.read_f = self.facts.len();
        for car in cars {
            self.daily_burn(&car);
        }
    }

    fn daily_burn(&mut self, car: &str) {
        let since = self.t;
        let f = &mut self.region.daily.fires;
        f.retain(|b| b.car != car);
        f.push(Burn {
            car: car.into(),
            since,
            heat: 1.0,
            out: None,
        });
    }

    /// Somebody in a room without light calls for it.
    fn daily_lights(&mut self) {
        let now = self.t;
        let wait = num("light", "back_s");
        let late: Vec<String> = (self.region.daily.off.iter())
            .filter(|(_, t)| now - **t > wait)
            .map(|(k, _)| k.clone())
            .collect();
        for k in late {
            let Some((place, room)) = k.split_once('/') else {
                continue;
            };
            let Some(b) = self.room_box(place, room) else {
                self.region.daily.off.remove(&k);
                continue;
            };
            let Some((who, at)) = self.room_folk(place, &b) else {
                // Nobody minds: ask again later.
                self.region.daily.off.insert(k.clone(), now - wait + 5.0);
                continue;
            };
            self.region.daily.off.remove(&k);
            self.fact(
                "light",
                json!({"place": place, "room": room, "on": true, "by": who}),
            );
            let n = self.daily_n();
            let near = (self.region.person.eyes).is_some_and(|e| dist(e, at) < 30.0);
            if near {
                self.law_say(&who, &line(&own()["back"], n), "", "", Some(at));
            }
        }
    }

    /// Who is in a room: a name and the head.
    fn room_folk(&self, place: &str, b: &(V3, V3)) -> Option<(String, V3)> {
        let pl = self.places.get(place)?;
        (pl.spots.iter()).find_map(|s| {
            if !matches!(s["kind"].as_str(), Some("npc" | "guard")) {
                return None;
            }
            if !self.folk_there(place, s["id"].as_str().unwrap_or("")) {
                return None;
            }
            let p = local3(&s["pos"])?;
            let at = add(p, [0.0, 1.5, 0.0]);
            let q = pl.frame.to_system(at);
            self.in_room(place, b, q)
                .then(|| (s["name"].as_str().unwrap_or("").to_string(), q))
        })
    }

    fn daily_n(&mut self) -> u64 {
        self.region.daily.lines += 1;
        self.region.daily.lines
    }

    /// An extinguisher on its hook fills again.
    fn daily_hooks(&mut self, dt: f64) {
        let low: Vec<(String, String, String)> = (self.region.person.things.iter())
            .filter(|t| t.kind == "extinguisher" && t.charge < 100)
            .filter_map(|t| match &t.loc {
                TLoc::Locker { place, id } => Some((t.id.clone(), place.clone(), id.clone())),
                _ => None,
            })
            .collect();
        if low.is_empty() {
            self.region.daily.fill = 0.0;
            return;
        }
        self.region.daily.fill += dt * 100.0 / num("fire", "fill_s").max(1.0);
        let n = self.region.daily.fill.floor();
        self.region.daily.fill -= n;
        for (id, place, spot) in low {
            let hook =
                (self.spot(&place, &spot)).is_some_and(|(s, _)| s["use"].as_str() == Some("fire"));
            if let Some(t) = self.region.person.get_mut(&id).filter(|_| hook) {
                t.charge = (t.charge + n as i64).min(100);
            }
        }
    }

    fn daily_fires(&mut self, dt: f64) {
        let now = self.t;
        let burn = num("fire", "burn_s");
        let gone = |w: &World, b: &Burn| {
            now - b.since > burn
                || (w.fleet_index(&b.car)).is_none_or(|i| {
                    let c = &w.region.fleet.cars[i];
                    c.hidden || !c.wreck
                })
        };
        let list = std::mem::take(&mut self.region.daily.fires);
        let kept: Vec<Burn> = list.into_iter().filter(|b| !gone(self, b)).collect();
        // Who stands beside a fire on foot is burnt.
        let near = num("fire", "near_m");
        let hot = self.person_mode() == 0
            && self.region.person.eyes.is_some_and(|e| {
                (kept.iter().filter(|b| b.out.is_none())).any(|b| {
                    self.fire_at(&b.car)
                        .is_some_and(|q| dist(q, e) < near && b.heat > 0.15)
                })
            });
        self.region.daily.fires = kept;
        if hot {
            self.region.daily.hurt += dt * num("fire", "hurt_s");
            let n = self.region.daily.hurt.floor();
            if n >= 1.0 {
                self.region.daily.hurt -= n;
                let at = self.region.person.eyes.unwrap_or_default();
                self.hurt_player("огонь", n as i64, at);
            }
        }
    }

    /// The middle of a burning vehicle.
    fn fire_at(&self, car: &str) -> Option<V3> {
        let c = &self.region.fleet.cars[self.fleet_index(car)?];
        Some(mad(c.pos, c.up(), 0.8))
    }

    // ----- acts -----

    pub(crate) fn daily_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "use_switch" => self.a_use_switch(a),
            "use_wash" => self.a_use_wash(a),
            "use_tea" => self.a_use_tea(a),
            "use_rack" => self.a_use_rack(a),
            "use_stove" => self.a_use_stove(a),
            "use_open" => self.a_use_open(a),
            "use_radio" => self.a_use_radio(a),
            "use_note" => self.a_use_note(a),
            "use_bell" => self.a_use_bell(a),
            "use_dice" => self.a_use_dice(a),
            "use_plant" => self.a_use_plant(a),
            "fire_spray" => self.a_fire_spray(a),
            _ => return None,
        })
    }

    /// The spot of an act within reach: (place, spot id, its data, its point).
    fn daily_at(&self, a: &Value, want: &[&str]) -> Res<(String, String, Value, V3)> {
        let p = self.actor_pos(a)?;
        let place = a["place"].as_str().ok_or("нет place")?;
        let id = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self.spot(place, id).ok_or("здесь такого нет")?;
        if s["kind"].as_str() != Some("use") || !want.contains(&s["use"].as_str().unwrap_or("")) {
            return Err("здесь такого нет".into());
        }
        let d = dist(at, p);
        if d > REACH {
            return Err(format!("далеко: {d:.1} м, нужно {REACH} м"));
        }
        Ok((place.into(), id.into(), s, at))
    }

    /// `use_switch {place, spot}`: the light of the room off or on.
    fn a_use_switch(&mut self, a: &Value) -> Res<Value> {
        let (place, _, s, _) = self.daily_at(a, &["switch"])?;
        let room = s["room"].as_str().unwrap_or("").to_string();
        let key = format!("{place}/{room}");
        let on = self.region.daily.off.remove(&key).is_some();
        if !on {
            self.region.daily.off.insert(key, self.t);
        }
        self.fact(
            "light",
            json!({"place": place, "room": room, "on": on, "by": "player"}),
        );
        Ok(json!({"on": on}))
    }

    /// The node whose water runs here, or the dry answer.
    fn daily_water(&mut self, place: &str, spot: &str) -> Result<String, Value> {
        self.tap_runs(place).map_err(|why| {
            self.fact("tap_dry", json!({"place": place, "tap": spot}));
            self.story_done("tap_dry");
            json!({"dry": true, "text": why})
        })
    }

    /// `use_wash {place, spot}`: hands under the tap of a sink, or one more
    /// portion of a shower (four make a whole one).
    fn a_use_wash(&mut self, a: &Value) -> Res<Value> {
        let (place, id, s, _) = self.daily_at(a, &["sink", "shower"])?;
        let shower = s["use"].as_str() == Some("shower");
        let node = match self.daily_water(&place, &id) {
            Ok(n) => n,
            Err(v) => return Ok(v),
        };
        let ml = int("wash", if shower { "shower_ml" } else { "sink_ml" });
        self.tap_take(&node, ml);
        let now = self.t;
        let d = &mut self.region.daily;
        let mut done = !shower;
        let mut n = 1;
        if shower {
            if now - d.soak.1 > 20.0 {
                d.soak.0 = 0;
            }
            d.soak = (d.soak.0 + 1, now);
            n = d.soak.0;
            done = n >= int("wash", "portions");
            if done {
                d.soak.0 = 0;
            }
        }
        if done {
            let s = num("wash", if shower { "shower_s" } else { "sink_s" });
            d.clean_until = d.clean_until.max(now + s);
        }
        let clean = (d.clean_until - now).max(0.0);
        if done {
            self.fact("washed", json!({"place": place, "spot": id, "ml": ml * n}));
        }
        Ok(json!({"ml": ml, "n": n, "done": done, "clean_s": clean}))
    }

    /// `use_tea {place, spot}`: a cup off the rack and hot tea in it, into the
    /// hand; a vessel in the hand with room in it is filled instead.
    fn a_use_tea(&mut self, a: &Value) -> Res<Value> {
        let (place, id, s, _) = self.daily_at(a, &["tea"])?;
        let key = format!("{place}/{id}");
        let hand = self.thing_in_hand();
        let max = |w: &World, t: &Thing| w.thing_def(&t.kind).map_or(0, |d| d.ml);
        let mine = hand.as_ref().filter(|t| {
            self.thing_def(&t.kind).is_some_and(|d| d.class == "drink") && t.ml < max(self, t)
        });
        let left = rack_of(&s) - self.region.daily.cups.get(&key).map_or(0, |c| c.0);
        if mine.is_none() {
            if let Some(h) = &hand
                && self.stow_place(h).is_none()
            {
                return Err("руки заняты: положите то, что несёте (X)".into());
            }
            if left <= 0 {
                return Err("кружек нет: верните пустую на полку".into());
            }
        }
        let node = match self.daily_water(&place, &id) {
            Ok(n) => n,
            Err(v) => return Ok(v),
        };
        let price = if self.region.daily.mug && id == "hub_canteen_tea" {
            0
        } else {
            self.law_fair(&node, s["price"].as_i64().unwrap_or(0))
        };
        if price > 0 {
            self.pay_node(&node, price, "чай")?;
        }
        let now = self.t;
        let hot = now + num("tea", "hot_s");
        let (thing, ml) = match mine {
            Some(t) => (
                t.id.clone(),
                (max(self, t) - t.ml).min(int("tea", "fill_ml")),
            ),
            None => {
                let ml = self.thing_def("cup").map_or(300, |d| d.ml);
                let t = self.thing_make("cup", json!({"ml": 0}), TLoc::Gone);
                self.thing_to_hand(&t)?;
                let c = self.region.daily.cups.entry(key).or_insert((0, now));
                *c = (c.0 + 1, now);
                (t, ml)
            }
        };
        self.tap_take(&node, ml);
        if let Some(t) = self.region.person.get_mut(&thing) {
            t.ml += ml;
            t.tea = true;
            t.hot_until = hot;
            if t.kind == "cup" && t.name == "Кружка" {
                t.name = "Кружка чая".into();
            }
        }
        self.fact(
            "tea",
            json!({"thing": thing, "ml": ml, "place": place, "credits": price}),
        );
        Ok(json!({"thing": thing, "ml": ml, "price": price, "cups": left - 1}))
    }

    /// `use_rack {place, spot}`: the cup in the hand back onto the rack.
    fn a_use_rack(&mut self, a: &Value) -> Res<Value> {
        let (place, id, _, at) = self.daily_at(a, &["tea"])?;
        let t = (self.thing_in_hand())
            .filter(|t| t.kind == "cup")
            .ok_or("в руке нет кружки")?;
        let now = self.t;
        self.thing_gone(&t.id, "на полку");
        let key = format!("{place}/{id}");
        let c = self.region.daily.cups.entry(key).or_insert((0, now));
        c.0 -= 1;
        // The cook's own blue mug has come home.
        let home = id == "hub_canteen_tea" && t.name.starts_with("Синяя");
        if home && !self.region.daily.mug {
            self.region.daily.mug = true;
            let _ = self.pay("n:hub", "player", int("mug", "credits"), "синяя кружка");
            self.law_rep("pereval", int("mug", "rep"), "вернули кружку повара");
            let n = self.daily_n();
            let say = line(&own()["bell"]["hub_cook"]["mug"], n);
            self.law_say(
                "Мо Терещенко",
                &say,
                "«Чай с меня. Всегда»",
                "",
                Some(add(at, [0.0, 0.4, 0.0])),
            );
            self.fact("mug", json!({"place": place}));
        }
        Ok(json!({"thing": t.id, "home": home}))
    }

    /// `use_stove {place, spot, thing?}`: lay the ration from the hand on a
    /// free plate, or take one off it; hot after eight seconds.
    fn a_use_stove(&mut self, a: &Value) -> Res<Value> {
        let (place, id, _, _) = self.daily_at(a, &["stove"])?;
        let now = self.t;
        let on = self.things_at_spot(&place, &id);
        let food = |w: &World, t: &Thing| w.thing_def(&t.kind).is_some_and(|d| d.class == "food");
        if a["thing"].is_null()
            && let Some(h) = self.thing_in_hand().filter(|t| food(self, t))
        {
            if on.len() as i64 >= int("stove", "plates") {
                return Err("обе конфорки заняты".into());
            }
            if h.hot_until > now {
                return Err("паёк ещё горячий".into());
            }
            self.thing_move(
                &h.id,
                TLoc::Spot {
                    place: place.clone(),
                    id: id.clone(),
                },
            );
            self.region.daily.plates.insert(h.id.clone(), now);
            return Ok(json!({"thing": h.id, "laid": true, "cook_s": num("stove", "cook_s")}));
        }
        let t = match a["thing"].as_str() {
            Some(x) => on.iter().find(|t| t.id == x),
            None => on.first(),
        }
        .cloned()
        .ok_or("нужен паёк в руке")?;
        let since = self.region.daily.plates.get(&t.id).copied();
        self.thing_to_hand(&t.id)?;
        self.region.daily.plates.remove(&t.id);
        let hot = since.is_none_or(|s| now - s >= num("stove", "cook_s"));
        if hot && let Some(x) = self.region.person.get_mut(&t.id) {
            x.hot_until = now + num("stove", "hot_s");
        }
        if hot {
            self.fact("cooked", json!({"thing": t.id, "place": place}));
        }
        Ok(json!({"thing": t.id, "hot": hot}))
    }

    /// `use_open {place, spot, open?}`: a fridge, a drawer, a cabinet, a stone.
    fn a_use_open(&mut self, a: &Value) -> Res<Value> {
        let (place, id, _, _) = self.daily_at(a, &["fridge", "chest", "medkit", "stone"])?;
        let key = format!("{place}/{id}");
        let d = &mut self.region.daily;
        let open = a["open"].as_bool().unwrap_or(!d.open.contains(&key));
        if open {
            d.open.insert(key);
        } else {
            d.open.remove(&key);
        }
        self.fact("opened", json!({"place": place, "spot": id, "open": open}));
        Ok(json!({"open": open}))
    }

    /// `use_radio {place, spot}`: the next station, after the last silence.
    fn a_use_radio(&mut self, a: &Value) -> Res<Value> {
        let (place, id, _, _) = self.daily_at(a, &["radio"])?;
        let key = format!("{place}/{id}");
        let d = &mut self.region.daily;
        let n = (d.radio.get(&key).copied().unwrap_or(0) + 1) % 4;
        if n == 0 {
            d.radio.remove(&key);
        } else {
            d.radio.insert(key, n);
        }
        self.fact("radio", json!({"place": place, "spot": id, "station": n}));
        Ok(
            json!({"station": n, "name": own()["radio"]["names"][n as usize], "line": self.radio_line(n)}),
        )
    }

    /// What a station says now. News are the district's own: what runs out
    /// and what it costs, a pump that stands, a fight on a road, whom the
    /// garrison looks for.
    fn radio_line(&self, station: u8) -> String {
        let r = &own()["radio"];
        let turn = (self.t / 14.0).floor().max(0.0) as u64;
        match station {
            1 => {
                let mut l: Vec<String> = Vec::new();
                if !self.region.shift.pump.works {
                    l.push("На «Леднике» стоит насос: воду округу взять неоткуда.".into());
                }
                for r in &self.region.squads.raids {
                    if matches!(r.phase.as_str(), "warn" | "fight" | "rob") {
                        l.push(format!("Стрельба на дороге, {}. Объезжайте.", r.site.name));
                    }
                }
                let mut need: Vec<(f64, String)> = Vec::new();
                for n in &self.region.data.nodes {
                    if n.hidden || n.id == "prison" {
                        continue;
                    }
                    for good in ["water", "food", "meds", "parts", "cells", "ammo"] {
                        let cap = n.cap.get(good).copied().unwrap_or(0.0);
                        let have = self.net_stock(&n.id, good);
                        if cap <= 0.0 || have / cap > 0.25 {
                            continue;
                        }
                        let name = (self.region.data.goods.get(good))
                            .map_or(String::new(), |g| g.name.to_lowercase());
                        let price = self.net_price(&n.id, good);
                        need.push((
                            have / cap,
                            format!("{}: кончается {name}, дают {price} кр за место.", n.name),
                        ));
                    }
                }
                need.sort_by(|a, b| a.0.total_cmp(&b.0));
                l.extend(need.into_iter().take(4).map(|x| x.1));
                // Every third line is of the people's own life.
                if l.is_empty() || turn % 3 == 2 {
                    return line(&r["life"], turn / 3);
                }
                l[(turn % l.len() as u64) as usize].clone()
            }
            2 => line(&r["songs"], turn / 6),
            3 => {
                let l = &self.region.law;
                let seen = l.last_seen.map(|p| self.law_where(p).1);
                match (l.status.as_str(), seen) {
                    ("wanted" | "escaped", Some(at)) if turn % 2 == 0 => {
                        format!("Всем постам: ищем пешего, последний раз видели — {at}.")
                    }
                    ("wanted" | "escaped", _) => "Всем постам: приметы разосланы.".into(),
                    _ if self.t < l.relay_off => {
                        "…ретранслятор молчит… кто слышит, отзовитесь…".into()
                    }
                    _ => match turn % 4 {
                        0 => "Патруль «Север»: Оранжереи, «Купол», «Перевал». Чисто.".into(),
                        1 => "Патруль «Юг»: «Горн», «Кордон», «Север». Чисто.".into(),
                        2 => "Дежурная: кто взял чайник из караулки, верните до утра.".into(),
                        _ => "Вышка «Тишины»: всё на местах, всех пересчитали.".into(),
                    },
                }
            }
            _ => String::new(),
        }
    }

    /// `use_note {place, spot}`: read it.
    fn a_use_note(&mut self, a: &Value) -> Res<Value> {
        let (place, _, s, _) = self.daily_at(a, &["note"])?;
        let n = s["note"].as_str().unwrap_or("").to_string();
        if self.region.daily.read.insert(n.clone()) {
            self.fact("note", json!({"note": n, "place": place}));
        }
        Ok(json!({"note": n}))
    }

    /// `use_bell {place, spot}`: whoever stands behind the counter answers.
    fn a_use_bell(&mut self, a: &Value) -> Res<Value> {
        let (place, id, s, _) = self.daily_at(a, &["bell"])?;
        let npc = s["npc"].as_str().unwrap_or("").to_string();
        self.fact("bell", json!({"place": place, "spot": id, "npc": npc}));
        let there = self.folk_there(&place, &npc);
        let Some((who, at)) = self.spot(&place, &npc).filter(|_| there) else {
            return Ok(json!({"line": ""}));
        };
        let l = &own()["bell"][&npc];
        let low = (self.node_of_place(&place)).is_some_and(|n| {
            let cap = (self.region.data.node(&n))
                .and_then(|x| x.cap.get("food"))
                .copied()
                .unwrap_or(0.0);
            cap > 0.0 && self.net_stock(&n, "food") / cap < 0.25
        });
        let mug = !self.region.daily.mug
            && (self.region.person.things.iter())
                .any(|t| t.carried() && t.name.starts_with("Синяя"));
        let wanted = matches!(self.region.law.status.as_str(), "wanted" | "escaped");
        let set = if mug && !l["mug"].is_null() {
            &l["mug"]
        } else if wanted && !l["wanted"].is_null() {
            &l["wanted"]
        } else if low && !l["low"].is_null() {
            &l["low"]
        } else {
            &l["ok"]
        };
        let n = self.daily_n();
        let text = line(set, n);
        let name = who["name"].as_str().unwrap_or("").to_string();
        self.law_say(&name, &text, "", "", Some(add(at, [0.0, 0.0, 0.0])));
        Ok(json!({"who": name, "line": text}))
    }

    /// `use_dice {place, spot}`: two dice each, the higher sum takes the
    /// stake. Who plays here never loses three times in a row: his dice are
    /// not quite straight, and a note on the wall says so.
    fn a_use_dice(&mut self, a: &Value) -> Res<Value> {
        let (place, id, s, _) = self.daily_at(a, &["dice"])?;
        let npc = s["npc"].as_str().unwrap_or("").to_string();
        let stake = s["stake"].as_i64().unwrap_or(10).max(1);
        let node = self.node_of_place(&place).ok_or("здесь не играют")?;
        let now = self.t;
        let full = int("dice", "purse");
        // What he lost comes back to him with time.
        let p = self.region.daily.purse.get(&npc).copied();
        let mut lost = p.map_or(0, |(l, t)| {
            (l - ((now - t) / num("dice", "back_s")).floor() as i64 * 10).max(0)
        });
        let there = self.folk_there(&place, &npc);
        let (who, at) = (self.spot(&place, &npc).filter(|_| there)).ok_or("не с кем играть")?;
        let name = who["name"].as_str().unwrap_or("").to_string();
        let words = own()["dicer"][&npc].clone();
        let n = self.daily_n();
        if full - lost < stake {
            self.law_say(&name, &line(&words["empty"], n), "", "", Some(at));
            return Err("у него пусто: зайдите попозже".into());
        }
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < stake {
            return Err(format!("ставка {stake} кр, есть {have} кр"));
        }
        self.region.daily.rolls += 1;
        let h = hash3(
            self.seed ^ 0xD1CE,
            self.region.daily.rolls as i64,
            (now * 10.0) as i64,
            stake,
        );
        let die = |k: u64| 1 + (unit(h, k) * 6.0).floor().min(5.0) as i64;
        let mine = [die(1), die(2)];
        let mut his = [die(3), die(4)];
        let streak = self.region.daily.streak.entry(npc.clone()).or_default();
        let sum = |d: [i64; 2]| d[0] + d[1];
        if sum(mine) > sum(his) && *streak >= 2 {
            his = if sum(mine) >= 12 {
                mine
            } else {
                [6, sum(mine) - 5]
            };
            his[1] = his[1].clamp(1, 6);
        }
        let won = (sum(mine) - sum(his)).signum();
        match won {
            1 => *streak += 1,
            -1 => *streak = 0,
            _ => {}
        }
        let acc = format!("n:{node}");
        if won > 0 {
            self.pay(&acc, "player", stake, "выигрыш в кости")?;
            lost += stake;
        } else if won < 0 {
            self.pay("player", &acc, stake, "проигрыш в кости")?;
            lost = (lost - stake).max(0);
        }
        self.region.daily.purse.insert(npc.clone(), (lost, now));
        self.fact(
            "dice",
            json!({"place": place, "spot": id, "mine": mine, "his": his, "won": won, "stake": stake}),
        );
        let set = match won {
            1 => "won",
            -1 => "lost",
            _ => "even",
        };
        Ok(json!({"mine": mine, "his": his, "won": won, "stake": stake,
            "who": name, "line": line(&words[set], n)}))
    }

    /// `use_plant {place, spot}`: water out of the vessel in the hand.
    fn a_use_plant(&mut self, a: &Value) -> Res<Value> {
        let (place, id, _, _) = self.daily_at(a, &["plant"])?;
        let need = int("plant", "ml");
        let t = (self.thing_in_hand())
            .filter(|t| self.thing_def(&t.kind).is_some_and(|d| d.class == "drink"))
            .ok_or("нужна вода в руке")?;
        if t.tea {
            return Err("цветам нужна простая вода".into());
        }
        if t.ml < need {
            return Err("воды в руке не хватает".into());
        }
        let now = self.t;
        let key = format!("{place}/{id}");
        let was = self.region.daily.plants.get(&key).copied();
        if was.is_some_and(|w| now - w < 60.0) {
            return Err("земля ещё мокрая".into());
        }
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.ml -= need;
        }
        self.region.daily.plants.insert(key, now);
        self.fact("watered", json!({"place": place, "spot": id, "ml": need}));
        let org = (self.node_of_place(&place))
            .and_then(|n| self.region.data.node(&n).map(|x| x.org.clone()))
            .unwrap_or_default();
        let last = self.region.daily.thanks.get(&org).copied();
        let thanks = last.is_none_or(|l| now - l > num("plant", "thanks_s"));
        if thanks && !org.is_empty() {
            self.region.daily.thanks.insert(org.clone(), now);
            self.law_rep(&org, int("plant", "rep"), "полили цветы");
        }
        Ok(json!({"ml": need, "left": t.ml - need, "thanks": thanks}))
    }

    /// `fire_spray {dir, s}`: foam out of the extinguisher in the hand for
    /// `s` seconds (at most half a second a call). A fire that it reaches
    /// goes down; put out, the vehicle keeps a battery and its owner thanks.
    fn a_fire_spray(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = (self.thing_in_hand())
            .filter(|t| t.kind == "extinguisher")
            .ok_or("в руке нет огнетушителя")?;
        if t.charge <= 0 {
            return Err("баллон пуст".into());
        }
        let dir = norm(local3(&a["dir"]).ok_or("нет dir")?);
        let s = a["s"].as_f64().unwrap_or(0.2).clamp(0.0, 0.5);
        self.region.daily.foam += s * 100.0 / num("fire", "foam_s").max(1.0);
        let n = self.region.daily.foam.floor();
        self.region.daily.foam -= n;
        let charge = (t.charge - n as i64).max(0);
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.charge = charge;
        }
        let (reach, aim) = (num("fire", "reach"), num("fire", "aim_s").max(0.5));
        let mut hit = Value::Null;
        for k in 0..self.region.daily.fires.len() {
            let b = self.region.daily.fires[k].clone();
            if b.out.is_some() {
                continue;
            }
            let Some(q) = self.fire_at(&b.car) else {
                continue;
            };
            let d = sub(q, p);
            let along = dot(d, dir);
            let off = len(sub(d, scale(dir, along)));
            // A vehicle is wide: the jet has to go into it, not past it.
            if along < 0.3 || len(d) > reach + 1.6 || off > 1.5 {
                continue;
            }
            let heat = (b.heat - s / aim).max(0.0);
            self.region.daily.fires[k].heat = heat;
            hit = json!({"car": b.car, "heat": heat});
            if heat <= 0.0 {
                self.region.daily.fires[k].out = Some(self.t);
                self.fire_out(&b, q);
            }
            break;
        }
        Ok(json!({"charge": charge, "hit": hit}))
    }

    /// The player put a fire out.
    fn fire_out(&mut self, b: &Burn, at: V3) {
        let left = (num("fire", "burn_s") - (self.t - b.since)).max(0.0);
        let Some(i) = self.fleet_index(&b.car) else {
            return;
        };
        let (owner, side) = {
            let c = &self.region.fleet.cars[i];
            (c.owner.clone(), c.to_system([1.9, 0.0, 0.6]))
        };
        // Its battery has not burnt: it lies beside the wreck.
        let s = self.surface_under(add(side, scale(norm(sub(at, side)), 0.0)), 1.0);
        let cell = self.thing_make(
            "battery",
            json!({"charge": 60}),
            TLoc::World {
                pos: s.pos,
                yaw: 0.4,
            },
        );
        let org = self.org_of_owner(&owner);
        let mine = matches!(owner.as_str(), "player" | "");
        if !mine {
            let who = if org == "rust" { "free" } else { org.as_str() };
            self.law_rep(who, int("fire", "rep"), "потушили машину");
        }
        self.fact(
            "fire_out",
            json!({"vehicle": b.car, "at": at, "left_s": left, "thing": cell, "org": org}),
        );
    }

    // ----- the page's side -----

    pub(crate) fn daily_json(&self) -> Value {
        let d = &self.region.daily;
        let now = self.t;
        let eyes = self.region.person.eyes;
        let near = |k: &str| {
            k.split_once('/')
                .and_then(|(p, s)| self.spot(p, s))
                .is_some_and(|(_, at)| eyes.is_some_and(|e| dist(e, at) < NEAR))
        };
        let mut radio = serde_json::Map::new();
        for (k, n) in &d.radio {
            if near(k) {
                radio.insert(
                    k.clone(),
                    json!({"station": n, "name": own()["radio"]["names"][*n as usize], "line": self.radio_line(*n)}),
                );
            }
        }
        let mut stove = serde_json::Map::new();
        for (id, t) in &d.plates {
            let Some(x) = self.thing(id) else { continue };
            let TLoc::Spot { place, id: spot } = &x.loc else {
                continue;
            };
            let e = stove
                .entry(format!("{place}/{spot}"))
                .or_insert_with(|| json!([]));
            if let Some(l) = e.as_array_mut() {
                l.push(json!({"thing": self.thing_public(&x), "s": now - t}));
            }
        }
        let cups: serde_json::Map<String, Value> = (d.cups.iter())
            .filter(|(k, _)| near(k))
            .map(|(k, c)| {
                let own = k.split_once('/').and_then(|(p, id)| self.spot(p, id));
                let all = own.map_or_else(|| int("tea", "rack"), |s| rack_of(&s.0));
                (k.clone(), json!((all - c.0).max(0)))
            })
            .collect();
        let fresh = num("plant", "fresh_s").max(1.0);
        let plants: serde_json::Map<String, Value> = (d.plants.iter())
            .map(|(k, t)| (k.clone(), json!((1.0 - (now - t) / fresh).clamp(0.0, 1.0))))
            .collect();
        let fires: Vec<Value> = (d.fires.iter())
            .map(|b| {
                json!({"car": b.car, "heat": b.heat, "out": b.out.is_some(),
                    "left_s": (num("fire", "burn_s") - (now - b.since)).max(0.0)})
            })
            .collect();
        json!({
            "off": d.off.keys().collect::<Vec<_>>(), "open": d.open, "cups": cups, "stove": stove,
            "radio": radio, "read": d.read, "plants": plants, "fires": fires, "mug": d.mug,
            "clean_s": (d.clean_until - now).max(0.0), "warm_s": (d.warm_until - now).max(0.0),
        })
    }

    // ----- the debugger -----

    /// Water in every tank of the district, for a start of the debugger.
    fn daily_tanks(&mut self) {
        let want: Vec<(String, f64)> = (self.region.data.nodes.iter())
            .filter_map(|n| n.cap.get("water").map(|c| (n.id.clone(), c * 0.6)))
            .collect();
        for (node, units) in want {
            let more = units - self.net_stock(&node, "water");
            if more > 0.0 {
                self.net_give(&node, "water", more, "отладчик");
            }
        }
    }

    pub(crate) fn daily_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "touch" {
            return None;
        }
        Some(match stage {
            // The canteen of the hub: the tanks of the district hold water, a
            // ration in the pack, a wound to heal.
            "canteen" => {
                self.daily_tanks();
                self.thing_make("ration", Value::Null, TLoc::Pack);
                self.fight.fighter.health = 70;
                Ok(json!({"place": "hub", "spot": "hub_canteen_tea"}))
            }
            "wash" => {
                self.daily_tanks();
                Ok(json!({"place": "hub", "spot": "hub_lockers_shower"}))
            }
            // A truck burns before the garage «Колесо».
            _ => {
                let g = self.region.geo.clone();
                let Some(p) = self.places.get("garage") else {
                    return Some(Err("нет гаража".into()));
                };
                let q = g.xz(p.frame.to_system([3.0, 0.0, 16.0]));
                let i = self.fleet_spawn("rover", "civil", "settlement", q[0], q[1], 0.6);
                let c = &mut self.region.fleet.cars[i];
                c.hull = 0;
                c.wreck = true;
                let (id, at) = (c.id.clone(), c.pos);
                self.fact("vehicle_wreck", json!({"vehicle": id, "at": at, "by": ""}));
                Ok(json!({"place": "garage", "car": id}))
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A world and the eyes of somebody before a spot of a place.
    fn before(place: &str, spot: &str) -> (World, V3) {
        let mut w = World::new(1);
        let e = eyes(&w, place, spot);
        stand(&mut w, e, 0.0);
        (w, e)
    }
    fn eyes(w: &World, place: &str, spot: &str) -> V3 {
        let (s, _) = w.spot(place, spot).expect("the spot");
        let f = local3(&s["foot"]).unwrap();
        let yaw = s["yaw"].as_f64().unwrap().to_radians();
        let fr = &w.places.get(place).unwrap().frame;
        let floor = if s["on"].as_str() == Some("top") {
            f[1] - 0.95
        } else {
            f[1]
        };
        fr.to_system([f[0] - yaw.sin() * 1.0, floor + 1.65, f[2] - yaw.cos() * 1.0])
    }
    fn stand(w: &mut World, e: V3, mode: f64) {
        w.set_person(&[e[0], e[1], e[2], mode, 0.0, 0.0, 0.0]);
    }
    fn act(w: &mut World, eye: V3, mut a: Value) -> Value {
        a["actor_pos"] = json!(eye);
        w.act(&a)
    }
    fn run(w: &mut World, eye: V3, s: f64) {
        for _ in 0..(s * 4.0) as usize {
            w.step(&[0.0; 11], 0.25);
            stand(w, eye, 0.0);
        }
    }
    fn wet(w: &mut World, node: &str, part: f64) {
        let cap = w.region.data.node(node).unwrap().cap["water"];
        let have = w.net_stock(node, "water");
        if have > cap * part {
            w.net_take(node, "water", have - cap * part, "test")
                .unwrap();
        } else {
            w.net_give(node, "water", cap * part - have, "test");
        }
    }

    #[test]
    fn a_dark_room_hides_and_somebody_in_it_wants_the_light_back() {
        let (mut w, e) = before("hub", "hub_canteen_switch_1");
        let at = json!({"kind": "use_switch", "place": "hub", "spot": "hub_canteen_switch_1"});
        assert!(w.law_lit(e));
        let r = act(&mut w, e, at.clone());
        assert_eq!(r["on"], false, "{r}");
        assert!(!w.law_lit(e), "nobody sees far in the dark");
        assert_eq!(w.daily_json()["off"], json!(["hub/hub_canteen"]));
        run(&mut w, e, 27.0);
        assert!(w.region.daily.off.is_empty(), "the cook called for it");
        assert!(
            w.region.law.said.a.starts_with('«'),
            "{:?}",
            w.region.law.said
        );
        // From another room it does not work.
        let far = eyes(&w, "hub", "hub_lobby_radio");
        assert_eq!(act(&mut w, far, at)["ok"], false);
        // Nobody sits in the lockers: it stays dark there.
        let e = eyes(&w, "stash", "stash_store_switch_1");
        stand(&mut w, e, 0.0);
        let r = act(
            &mut w,
            e,
            json!({"kind": "use_switch", "place": "stash", "spot": "stash_store_switch_1"}),
        );
        assert_eq!(r["on"], false, "{r}");
        run(&mut w, e, 40.0);
        assert_eq!(w.region.daily.off.len(), 1);
        // A start of the debugger finds every room lit.
        w.a_debug_warp(&json!({"name": "a start"})).unwrap();
        assert!(w.region.daily.off.is_empty());
    }

    #[test]
    fn a_shower_takes_the_places_water_and_a_dry_place_has_none() {
        let (mut w, e) = before("icework", "icework_crew_shower");
        wet(&mut w, "icework", 0.8);
        let a = json!({"kind": "use_wash", "place": "icework", "spot": "icework_crew_shower"});
        let had = w.net_milli("icework", "water");
        for n in 1..=4 {
            let r = act(&mut w, e, a.clone());
            assert_eq!(r["n"], n, "{r}");
            assert_eq!(r["done"], n == 4, "{r}");
        }
        assert_eq!(had - w.net_milli("icework", "water"), 6_000 / 800);
        assert!(w.daily_heal() > 0.4);
        // The tank is almost empty: the pipe coughs, nothing is washed.
        wet(&mut w, "icework", 0.05);
        w.region.daily.clean_until = 0.0;
        let r = act(&mut w, e, a);
        assert_eq!(r["dry"], true, "{r}");
        assert!(w.daily_heal() < 0.1);
    }

    #[test]
    fn tea_is_hot_costs_its_price_and_the_cup_goes_back_to_the_rack() {
        let (mut w, e) = before("hub", "hub_canteen_tea");
        wet(&mut w, "hub", 0.8);
        let tea = json!({"kind": "use_tea", "place": "hub", "spot": "hub_canteen_tea"});
        let had = w.econ.accounts["player"];
        let r = act(&mut w, e, tea.clone());
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["cups"], 5);
        assert_eq!(w.econ.accounts["player"], had - 1);
        let t = w.thing_in_hand().unwrap();
        assert_eq!((t.kind.as_str(), t.ml, t.tea), ("cup", 300, true));
        w.region.person.water = 40.0;
        for _ in 0..3 {
            let r = act(&mut w, e, json!({"kind": "thing_use"}));
            assert_eq!(r["used"], "drink", "{r}");
        }
        assert!(w.daily_thirst() < 1.0, "it warms");
        assert_eq!(w.thing_in_hand().unwrap().ml, 0);
        let r = act(
            &mut w,
            e,
            json!({"kind": "use_rack", "place": "hub", "spot": "hub_canteen_tea"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        assert!(w.thing_in_hand().is_none());
        assert_eq!(w.daily_json()["cups"]["hub/hub_canteen_tea"], 6);
        assert_eq!(w.econ.money_sum(), 0);
        // Six cups are all there are.
        for i in 0..7 {
            let r = act(&mut w, e, tea.clone());
            assert_eq!(r["ok"], i < 6, "{i}: {r}");
            if let Some(t) = w.thing_in_hand() {
                w.thing_gone(&t.id, "test");
            }
        }
    }

    #[test]
    fn the_cooks_blue_mug_comes_home() {
        let (mut w, _) = before("hub", "hub_canteen_tea");
        let mug = (w.region.person.things.iter())
            .find(|t| t.name == "Синяя кружка")
            .cloned()
            .expect("the mug is somewhere");
        // It lies in a drawer of the icework, and it is nobody's theft.
        assert!(matches!(&mug.loc, TLoc::Locker { place, .. } if place == "icework"));
        let e = eyes(&w, "icework", "icework_office_chest");
        stand(&mut w, e, 0.0);
        let r = act(&mut w, e, json!({"kind": "thing_take", "thing": mug.id}));
        assert_eq!(r["ok"], true, "{r}");
        assert!(!w.thing(&mug.id).unwrap().stolen);
        let e = eyes(&w, "hub", "hub_canteen_tea");
        stand(&mut w, e, 0.0);
        let had = w.econ.accounts["player"];
        let r = act(
            &mut w,
            e,
            json!({"kind": "use_rack", "place": "hub", "spot": "hub_canteen_tea"}),
        );
        assert_eq!(r["home"], true, "{r}");
        assert_eq!(w.econ.accounts["player"], had + 25);
        assert_eq!(w.econ.money_sum(), 0);
        assert!(w.law_rep_of("pereval") >= 10);
    }

    #[test]
    fn a_ration_warms_on_the_stove_and_feeds_more() {
        let (mut w, e) = before("hub", "hub_canteen_stove");
        let r1 = w.thing_make("ration", Value::Null, TLoc::Hand);
        let stove = json!({"kind": "use_stove", "place": "hub", "spot": "hub_canteen_stove"});
        let r = act(&mut w, e, stove.clone());
        assert_eq!(r["laid"], true, "{r}");
        assert!(w.thing_in_hand().is_none());
        run(&mut w, e, 9.0);
        assert_eq!(
            w.daily_json()["stove"]["hub/hub_canteen_stove"][0]["thing"]["id"],
            json!(r1)
        );
        let r = act(&mut w, e, stove.clone());
        assert_eq!(r["hot"], true, "{r}");
        w.fight.fighter.health = 40;
        stand(&mut w, e, 3.0);
        let r = act(&mut w, e, json!({"kind": "thing_use"}));
        assert_eq!(r["health"], 80, "{r}");
        let fed = w.region.person.fed_until - w.t;
        assert!((fed - (2_400.0 + 1_800.0 + 1_800.0)).abs() < 1.0, "{fed}");
        // Forgotten, it burns.
        w.thing_make("ration", Value::Null, TLoc::Hand);
        act(&mut w, e, stove.clone());
        run(&mut w, e, 190.0);
        let r = act(&mut w, e, stove);
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(w.thing_in_hand().unwrap().name, "Подгоревший паёк");
    }

    #[test]
    fn a_fridge_is_somebodys_and_a_cabinet_is_for_the_hurt() {
        let (mut w, e) = before("hub", "hub_canteen_medkit");
        let of = |w: &World, spot: &str| {
            (w.region.person.things.iter())
                .find(|t| matches!(&t.loc, TLoc::Locker { id, .. } if id == spot))
                .cloned()
                .expect("a thing in it")
        };
        w.fight.fighter.health = 30;
        let pen = of(&w, "hub_canteen_medkit");
        let r = act(&mut w, e, json!({"kind": "thing_take", "thing": pen.id}));
        assert_eq!(r["ok"], true, "{r}");
        assert!(!w.thing(&pen.id).unwrap().stolen, "for the hurt");
        w.fight.fighter.health = 100;
        let pen = of(&w, "hub_canteen_medkit");
        act(&mut w, e, json!({"kind": "thing_take", "thing": pen.id}));
        assert!(
            w.thing(&pen.id).unwrap().stolen,
            "for the healthy it is not"
        );
        let e = eyes(&w, "hub", "hub_canteen_fridge");
        stand(&mut w, e, 0.0);
        let food = of(&w, "hub_canteen_fridge");
        act(&mut w, e, json!({"kind": "thing_take", "thing": food.id}));
        assert!(w.thing(&food.id).unwrap().stolen);
        // A thing can be put in, and a wrench does not hang among medicine.
        let r = act(
            &mut w,
            e,
            json!({"kind": "thing_put", "place": "hub", "spot": "hub_canteen_fridge"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        w.thing_make("wrench", Value::Null, TLoc::Hand);
        let e = eyes(&w, "hub", "hub_canteen_medkit");
        stand(&mut w, e, 0.0);
        let r = act(
            &mut w,
            e,
            json!({"kind": "thing_put", "place": "hub", "spot": "hub_canteen_medkit"}),
        );
        assert_eq!(r["reason"], "сюда кладут аптечки");
    }

    #[test]
    fn foam_puts_out_a_burning_vehicle() {
        let mut w = World::new(1);
        let id = {
            let r = w.region_setup("touch", "fire").unwrap().unwrap();
            r["car"].as_str().unwrap().to_string()
        };
        let c = w.region.fleet.cars[w.fleet_index(&id).unwrap()].clone();
        let eye = c.to_system([4.4, 1.65, 0.0]);
        stand(&mut w, eye, 0.0);
        w.region_tick(0.1);
        assert_eq!(w.region.daily.fires.len(), 1);
        let ext = w.thing_make("extinguisher", Value::Null, TLoc::Hand);
        let dir = sub(mad(c.pos, c.up(), 0.8), eye);
        // Past it nothing happens.
        let r = act(
            &mut w,
            eye,
            json!({"kind": "fire_spray", "dir": scale(dir, -1.0), "s": 0.5}),
        );
        assert!(r["hit"].is_null(), "{r}");
        let rep = w.law_rep_of("kupol");
        for _ in 0..9 {
            let r = act(
                &mut w,
                eye,
                json!({"kind": "fire_spray", "dir": dir, "s": 0.5}),
            );
            assert_eq!(r["ok"], true, "{r}");
        }
        assert!(
            w.region.daily.fires[0].out.is_some(),
            "{:?}",
            w.region.daily.fires
        );
        assert!(w.law_rep_of("kupol") > rep);
        let left = w.thing(&ext).unwrap().charge;
        assert!((45..=60).contains(&left), "{left}");
        // On a common shelf the bottle stays as it is, on its hook it fills.
        let put = |w: &mut World, place: &str, id: &str| {
            let (place, id) = (place.to_string(), id.to_string());
            w.region.person.get_mut(&ext).unwrap().loc = TLoc::Locker { place, id };
            run(w, eye, 25.0);
            w.thing(&ext).unwrap().charge
        };
        assert_eq!(put(&mut w, "hub", "hub_canteen_medkit"), left);
        assert_eq!(put(&mut w, "garage", "garage_fire"), 100);
        // Its battery lies beside it.
        assert!((w.region.person.things.iter()).any(|t| t.kind == "battery"
            && matches!(&t.loc, TLoc::World { pos, .. } if dist(*pos, c.pos) < 4.0)));
    }

    #[test]
    fn a_fire_burns_who_stands_in_it_and_goes_out_by_itself() {
        let mut w = World::new(1);
        let r = w.region_setup("touch", "fire").unwrap().unwrap();
        let i = w.fleet_index(r["car"].as_str().unwrap()).unwrap();
        let eye = w.region.fleet.cars[i].to_system([1.9, 1.65, 0.0]);
        stand(&mut w, eye, 0.0);
        run(&mut w, eye, 5.0);
        let f = &w.fight.fighter;
        assert!(f.health < 100 || f.armour < 20, "{f:?}");
        let far = w.region.fleet.cars[i].to_system([30.0, 1.65, 0.0]);
        run(&mut w, far, 60.0);
        assert!(w.region.daily.fires.is_empty());
    }

    #[test]
    fn dice_move_whole_credits_and_he_never_loses_three_in_a_row() {
        let (mut w, e) = before("camp", "camp_mess_dice");
        let a = json!({"kind": "use_dice", "place": "camp", "spot": "camp_mess_dice"});
        let (mut row, mut seen) = (0, [0; 3]);
        w.econ.accounts.insert("player".into(), 100_000);
        *w.econ.accounts.entry("world".into()).or_default() -= 0;
        let sum = w.econ.money_sum();
        for _ in 0..120 {
            w.t += 40.0;
            let r = act(&mut w, e, a.clone());
            assert_eq!(r["ok"], true, "{r}");
            for d in ["mine", "his"] {
                for x in r[d].as_array().unwrap() {
                    assert!((1..=6).contains(&x.as_i64().unwrap()), "{r}");
                }
            }
            let won = r["won"].as_i64().unwrap();
            seen[(won + 1) as usize] += 1;
            row = if won == 1 {
                row + 1
            } else if won == 0 {
                row
            } else {
                0
            };
            assert!(row <= 2, "{r}");
        }
        assert!(seen.iter().all(|n| *n > 3), "{seen:?}");
        assert_eq!(w.econ.money_sum(), sum);
    }

    #[test]
    fn a_plant_takes_plain_water_and_the_radio_tells_the_news() {
        let (mut w, e) = before("farm", "farm_nursery_plant");
        let a = json!({"kind": "use_plant", "place": "farm", "spot": "farm_nursery_plant"});
        assert_eq!(act(&mut w, e, a.clone())["reason"], "нужна вода в руке");
        w.thing_make("bottle", Value::Null, TLoc::Hand);
        let rep = w.law_rep_of("kupol");
        let r = act(&mut w, e, a.clone());
        assert_eq!(r["left"], 400, "{r}");
        assert_eq!(w.law_rep_of("kupol"), rep + 2);
        assert_eq!(act(&mut w, e, a)["reason"], "земля ещё мокрая");
        let e = eyes(&w, "farm", "farm_commons_radio");
        stand(&mut w, e, 0.0);
        let a = json!({"kind": "use_radio", "place": "farm", "spot": "farm_commons_radio"});
        for n in [1, 2, 3, 0] {
            let r = act(&mut w, e, a.clone());
            assert_eq!(r["station"], n, "{r}");
            assert_eq!(r["line"].as_str().unwrap().is_empty(), n == 0, "{r}");
        }
        wet(&mut w, "farm", 0.02);
        let mut news = String::new();
        for _ in 0..12 {
            w.t += 14.0;
            news += &w.radio_line(1);
        }
        assert!(news.contains("вода"), "{news}");
    }

    /// Every spot of the data has what its kind needs.
    #[test]
    fn the_data_of_every_thing_is_whole() {
        let w = World::new(1);
        let mut kinds = BTreeSet::new();
        for (place, s, _) in w.spots_of("use") {
            let id = s["id"].as_str().unwrap();
            let u = s["use"].as_str().unwrap();
            kinds.insert(u.to_string());
            match u {
                "switch" => assert!(
                    w.room_box(&place, s["room"].as_str().unwrap()).is_some(),
                    "{id}"
                ),
                "note" => {
                    let n = &own()["notes"][s["note"].as_str().unwrap()];
                    assert!(n["lines"].as_array().is_some_and(|l| !l.is_empty()), "{id}");
                }
                "bell" | "dice" => {
                    let npc = s["npc"].as_str().unwrap();
                    assert!(w.spot(&place, npc).is_some(), "{id}: {npc}");
                    let l = &own()[if u == "bell" { "bell" } else { "dicer" }][npc];
                    assert!(l.is_object(), "{id}: no words for {npc}");
                }
                "sink" | "shower" | "tea" => {
                    assert!(w.node_of_place(&place).is_some(), "{id}: no water")
                }
                "fridge" | "chest" | "medkit" | "fire" | "stone" => {
                    assert!(litres_of(&s).is_some(), "{id}")
                }
                _ => {}
            }
        }
        assert!(kinds.len() >= 13, "{kinds:?}");
    }
}
