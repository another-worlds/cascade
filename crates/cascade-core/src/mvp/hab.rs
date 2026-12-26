//! Living in the ship (ADR 0080).
//!
//! The ship's inside is a place like any other, only it flies: its points (a
//! tap, a heater, cups, two lockers, racks with suits, clamps with bottles and
//! tools) are spots of the place `"ship"`, in the ship's own frame. What works
//! at a spot of the district works here as well (`thing_fill`, `person_sip`,
//! `thing_put`, `use_tea`, `use_stove`), at rest and in flight.
//!
//! The ship's own part is kept here: a tank of water and a store of oxygen in
//! whole grams, which the line of a pad fills while somebody holds the valve;
//! a suit filled at its rack at once; and what is put down or thrown aboard:
//! it lies in the ship's frame and flies with it.
//!
//! The page's side is `region/aboard.mjs`. Decided by the agent, Лёша не
//! смотрел: the numbers (`data/mvp-hab.json`).
use super::World;
use super::economy::Res;
use super::flight::LandedOn;
use super::math::{V3, add, dist, mad, sub};
use super::region::local3;
use super::region::person::{REACH, TLoc, Thing};
use serde_json::{Value, json};
use std::sync::OnceLock;

/// The ship as a place: `{place: "ship", spot}`.
pub const SHIP: &str = "ship";
/// Gravity of the decks, m/s².
const DECK_G: f64 = 9.81;
/// A pause this long ends one filling of the tank, seconds.
const LINE_S: f64 = 0.8;

fn own() -> &'static Value {
    static OWN: OnceLock<Value> = OnceLock::new();
    OWN.get_or_init(|| {
        serde_json::from_str(include_str!("../../data/mvp-hab.json")).unwrap_or(Value::Null)
    })
}
fn int(key: &str) -> i64 {
    own()[key].as_i64().unwrap_or(0)
}

/// The part's own data for the page (`region().hab`).
pub fn fixed() -> Value {
    own().clone()
}

/// A floor or the top of a solid: `(x0, z0, x1, z1, y)`.
type Top = [f64; 5];

/// The decks and the solids' boxes, read once.
struct Inside {
    tops: Vec<Top>,
    boxes: Vec<(V3, V3)>,
}

fn inside() -> &'static Inside {
    static IN: OnceLock<Inside> = OnceLock::new();
    IN.get_or_init(|| {
        let two = |v: &Value| Some((v[0].as_f64()?, v[1].as_f64()?));
        let (mut tops, mut boxes) = (Vec::new(), Vec::new());
        for d in own()["decks"].as_array().into_iter().flatten() {
            if let (Some(a), Some(b), Some(y)) = (two(&d["min"]), two(&d["max"]), d["y"].as_f64()) {
                tops.push([a.0, a.1, b.0, b.1, y]);
            }
        }
        for s in own()["solids"].as_array().into_iter().flatten() {
            if let (Some(a), Some(b)) = (local3(&s["min"]), local3(&s["max"])) {
                tops.push([a[0], a[2], b[0], b[2], b[1]]);
                boxes.push((a, b));
            }
        }
        Inside { tops, boxes }
    })
}

/// One filling from the line of a pad: what it gave so far.
#[derive(Clone, Debug, Default)]
struct Line {
    /// The last portion's time.
    t: f64,
    water_g: i64,
    oxy_g: i64,
    credits: i64,
    from: String,
}

/// What the ship keeps for the people in it.
#[derive(Clone, Debug)]
pub struct Hab {
    /// Drinking water in the tank, whole grams (1 g is 1 ml).
    pub water_g: i64,
    /// Oxygen for the suits, whole grams.
    pub oxy_g: i64,
    line: Line,
}

impl Default for Hab {
    fn default() -> Self {
        Hab {
            water_g: int("start_g"),
            oxy_g: int("oxy_start_g"),
            line: Line::default(),
        }
    }
}

/// What lies in the ship at the start: (kind, where).
pub(crate) fn first_things() -> Vec<(String, TLoc)> {
    let mut out = Vec::new();
    for s in own()["spots"].as_array().into_iter().flatten() {
        for t in s["things"].as_array().into_iter().flatten() {
            if let (Some(kind), Some(id)) = (t["kind"].as_str(), s["id"].as_str()) {
                let loc = TLoc::Locker {
                    place: SHIP.into(),
                    id: id.into(),
                };
                out.push((kind.to_string(), loc));
            }
        }
    }
    out
}

/// Why a clamp does not take what is in the hand.
pub(crate) fn holds(kind: &str) -> String {
    let own = match kind {
        "extinguisher" => "огнетушитель",
        "air" => "баллон воздуха",
        "wrench" => "силовой ключ",
        _ => "тестер",
    };
    format!("это крепление под {own}")
}

/// The surface under a point of the inside, or none: outside of the ship.
fn deck_under(l: V3, step: f64) -> Option<f64> {
    (inside().tops.iter())
        .filter(|t| l[0] >= t[0] && l[2] >= t[1] && l[0] <= t[2] && l[2] <= t[3])
        .map(|t| t[4])
        .filter(|y| *y <= l[1] + step)
        .max_by(f64::total_cmp)
}

/// A point of the deck under this one of the ship's frame, or the nearest one
/// of the deck when there is none under it.
pub(crate) fn deck_near(l: V3) -> V3 {
    if let Some(y) = deck_under(l, 0.1) {
        return [l[0], y, l[2]];
    }
    let on = |t: &Top| {
        let mid = |v: f64, a: f64, b: f64| {
            let edge = 0.2_f64.min((b - a) * 0.5);
            v.clamp(a + edge, (b - edge).max(a + edge))
        };
        [mid(l[0], t[0], t[2]), t[4], mid(l[2], t[1], t[3])]
    };
    (inside().tops.iter().map(on))
        .min_by(|a, b| dist(*a, l).total_cmp(&dist(*b, l)))
        .unwrap_or(l)
}

impl World {
    // ----- the ship as a place -----

    /// A spot of the ship: (its data, its system position now).
    pub(crate) fn hab_spot(&self, id: &str) -> Option<(Value, V3)> {
        let s = (own()["spots"].as_array()?.iter()).find(|s| s["id"].as_str() == Some(id))?;
        Some((s.clone(), self.ship.to_system(local3(&s["pos"])?)))
    }

    /// Does the ship's tap run?
    pub(crate) fn hab_runs(&self) -> Res<String> {
        if self.hab.water_g < int("dry_g") {
            return Err("бак судна пуст: долейте его на площадке, где есть вода".into());
        }
        Ok(SHIP.into())
    }

    /// Water out of the ship's tank.
    pub(crate) fn hab_take(&mut self, ml: i64) {
        debug_assert!(ml <= self.hab.water_g, "a dry tap runs");
        self.hab.water_g = (self.hab.water_g - ml).max(0);
    }

    /// The spot of an act within reach, of one of these kinds.
    fn hab_at(&self, a: &Value, kind: &str) -> Res<(String, V3)> {
        let p = self.actor_pos(a)?;
        let id = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self.hab_spot(id).ok_or("на судне такого нет")?;
        if s["kind"].as_str() != Some(kind) {
            return Err("на судне такого нет".into());
        }
        let d = dist(at, p);
        if d > REACH {
            return Err(format!("далеко: {d:.1} м, нужно {REACH} м"));
        }
        Ok((id.into(), at))
    }

    // ----- acts -----

    pub(crate) fn hab_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "hab_water" => self.a_hab_water(a),
            "hab_suit" => self.a_hab_suit(a),
            _ => return None,
        })
    }

    /// Whose water the pad under the ship gives and what ten litres cost:
    /// (the place, its node if the district has one, credits), or why none.
    fn hab_line(&self) -> Res<(String, Option<String>, i64)> {
        let LandedOn::Pad { place, .. } = &self.ship.landed else {
            return Err("нужна площадка: в полёте бак не долить".into());
        };
        let price = |k: &str| own()["price"][k].as_i64();
        if let Some(node) = self.node_of_place(place) {
            if self.tap_runs(place).is_err() {
                return Err("линия площадки сухая: воды здесь почти нет".into());
            }
            return Ok((place.clone(), Some(node), price("node").unwrap_or(1)));
        }
        let c = price(place).ok_or("на этой площадке нет воды")?;
        Ok((place.clone(), None, c))
    }

    /// `hab_water {spot}`, again and again while the valve is held: the
    /// pad's line runs into the tank and into the oxygen store. Ten litres
    /// are paid for when they begin to run.
    fn a_hab_water(&mut self, a: &Value) -> Res<Value> {
        self.hab_at(a, "valve")?;
        let (place, node, price) = self.hab_line()?;
        let (tank, oxy) = (int("tank_g"), int("oxy_g"));
        let line = &own()["line"];
        let rate = |k: &str| line[k].as_f64().unwrap_or(0.0);
        if self.hab.water_g >= tank && self.hab.oxy_g >= oxy {
            return Err("бак полон".into());
        }
        if self.t - self.hab.line.t > LINE_S || self.hab.line.from != place {
            self.hab_line_end();
        }
        let run = (self.t - self.hab.line.t).clamp(0.05, 0.5);
        let water = ((rate("g_s") * run) as i64).min(tank - self.hab.water_g);
        let air = ((rate("oxy_g_s") * run) as i64).min(oxy - self.hab.oxy_g);
        let step = line["step_g"].as_i64().unwrap_or(10_000).max(1);
        let begun = |g: i64| (g + step - 1) / step;
        let was = self.hab.line.water_g;
        let due = (begun(was + water) - begun(was)) * price;
        if due > 0 {
            let to = node
                .as_ref()
                .map_or(super::atc::ORG.to_string(), |n| format!("n:{n}"));
            self.pay("player", &to, due, "вода в бак судна")?;
        }
        if let Some(n) = &node {
            self.tap_take(n, water);
        }
        self.hab.water_g += water;
        self.hab.oxy_g += air;
        let l = &mut self.hab.line;
        l.t = self.t;
        l.water_g += water;
        l.oxy_g += air;
        l.credits += due;
        l.from = place;
        let full = self.hab.water_g >= tank && self.hab.oxy_g >= oxy;
        let got = self.hab.line.water_g;
        if full {
            self.hab_line_end();
        }
        Ok(
            json!({"water_g": self.hab.water_g, "oxy_g": self.hab.oxy_g, "got_g": got, "full": full}),
        )
    }

    /// The line is shut: one fact for all that ran.
    fn hab_line_end(&mut self) {
        let l = std::mem::take(&mut self.hab.line);
        self.hab.line.t = self.t;
        if l.water_g > 0 || l.oxy_g > 0 {
            self.fact(
                "ship_water",
                json!({"from": l.from, "grams": l.water_g, "oxygen_g": l.oxy_g, "credits": l.credits,
                    "tank_g": self.hab.water_g}),
            );
        }
    }

    pub(crate) fn hab_tick(&mut self) {
        let l = &self.hab.line;
        if (l.water_g > 0 || l.oxy_g > 0) && self.t - l.t > LINE_S {
            self.hab_line_end();
        }
    }

    /// `hab_suit {spot}`: the suit's bottles from the ship's oxygen, at once.
    fn a_hab_suit(&mut self, a: &Value) -> Res<Value> {
        let (id, _) = self.hab_at(a, "suit")?;
        let per = int("suit_s_g").max(1) as f64;
        let p = &self.region.person;
        let need = p.air_max_s - p.air_s;
        if need < 5.0 {
            return Err("баллоны скафандра полные".into());
        }
        let g = ((need / per).ceil() as i64).min(self.hab.oxy_g);
        if g <= 0 {
            return Err("кислорода на борту нет: долейте на площадке".into());
        }
        self.hab.oxy_g -= g;
        let p = &mut self.region.person;
        p.air_s = (p.air_s + g as f64 * per).min(p.air_max_s);
        let air = p.air_s;
        self.fact(
            "suit_filled",
            json!({"spot": id, "oxygen_g": g, "air_s": air}),
        );
        Ok(json!({"air_s": air, "grams": g, "oxy_g": self.hab.oxy_g}))
    }

    // ----- things aboard -----

    /// Where a thing put down at this point aboard comes to rest; none when
    /// the person or the point is not in the ship.
    pub(crate) fn hab_rest(&self, aim: V3, yaw: f64) -> Option<TLoc> {
        if !self.region.person.aboard {
            return None;
        }
        let l = self.ship.to_local(aim);
        let y = deck_under(l, 0.12)?;
        let pos = [l[0], y, l[2]];
        Some(TLoc::Aboard { pos, yaw })
    }

    /// Let a thing go aboard from `x` with `v` (system frame, the speed over
    /// the deck): its way in the ship's frame, a point every `dt`, and where
    /// it comes to rest. None: not in the ship.
    pub(crate) fn hab_toss(&self, x: V3, v: V3, dt: f64) -> Option<(Vec<V3>, V3)> {
        if !self.region.person.aboard {
            return None;
        }
        let q = self.ship.to_local(x);
        deck_under(q, 0.1)?;
        let turn = |d: V3| {
            let o = self.ship.to_local(self.ship.pos);
            sub(self.ship.to_local(add(self.ship.pos, d)), o)
        };
        let (mut p, mut u) = (q, turn(v));
        let mut path = vec![p];
        let (mut t, mut hits) = (0.0, 0);
        loop {
            t += dt;
            u[1] -= DECK_G * dt;
            let mut next = mad(p, u, dt);
            // The walls: where there is no deck under it any more, and the
            // sides of what stands on the deck.
            for k in [0, 2] {
                let mut s = p;
                s[k] = next[k];
                let shut = deck_under(s, 0.1).is_none()
                    || (inside().boxes.iter())
                        .any(|(a, b)| (0..3).all(|i| s[i] > a[i] && s[i] < b[i] - 0.02));
                if shut {
                    u[k] *= -0.35;
                    next[k] = p[k];
                    hits += 1;
                }
            }
            let y = deck_under(next, 0.1).unwrap_or(p[1]);
            if next[1] <= y {
                next[1] = y;
                u = if u[1] < -1.0 && hits < 5 {
                    hits += 1;
                    [u[0] * 0.5, -u[1] * 0.22, u[2] * 0.5]
                } else {
                    // It slides out on the deck.
                    let k = (-5.0 * dt).exp();
                    [u[0] * k, 0.0, u[2] * k]
                };
            }
            p = next;
            path.push(p);
            if (p[1] <= y + 1e-6 && u[1] == 0.0 && u[0].hypot(u[2]) < 0.15) || t > 6.0 {
                p[1] = y;
                return Some((path, p));
            }
        }
    }

    // ----- the page's side -----

    pub(crate) fn hab_json(&self) -> Value {
        let line = match self.hab_line() {
            Ok((place, _, price)) => json!({"place": place, "price": price}),
            Err(why) => json!({"why": why}),
        };
        json!({"water_g": self.hab.water_g, "oxy_g": self.hab.oxy_g, "line": line,
            "got_g": self.hab.line.water_g})
    }

    /// A thing that lies aboard, for the page: its place in the ship's frame
    /// beside the system one.
    pub(crate) fn hab_mark(&self, t: &Thing, v: &mut Value) {
        if let TLoc::Aboard { pos, yaw } = &t.loc {
            v["pos"] = json!(self.ship.to_system(*pos));
            v["yaw"] = json!(yaw);
            v["aboard"] = json!(pos);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::math::Quat;
    use super::*;

    /// A world with the ship on a pad and somebody aboard.
    fn on(place: &str, pad: &str) -> World {
        let mut w = World::new(1);
        w.put_on_pad(place, pad);
        w
    }
    /// The eyes of somebody who stands before a spot of the ship.
    fn before(w: &mut World, spot: &str) -> V3 {
        let (s, _) = w.hab_spot(spot).expect("the spot");
        let p = local3(&s["pos"]).unwrap();
        let deck = if p[1] < -0.6 { -2.5 } else { -0.2 };
        let e = [p[0] - p[0].signum() * 0.9, deck + 1.65, p[2]];
        stand(w, e)
    }
    fn stand(w: &mut World, l: V3) -> V3 {
        let e = w.ship.to_system(l);
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 1.0]);
        e
    }
    fn act(w: &mut World, eye: V3, mut a: Value) -> Value {
        a["actor_pos"] = json!(eye);
        w.act(&a)
    }
    fn facts(w: &World, kind: &str) -> usize {
        w.facts.iter().filter(|f| f.kind == kind).count()
    }

    #[test]
    fn the_spots_of_the_ship_are_within_reach_from_its_decks() {
        let mut w = on("station", "station_pad_1");
        for s in own()["spots"].as_array().unwrap() {
            let id = s["id"].as_str().unwrap();
            let e = before(&mut w, id);
            let l = w.ship.to_local(e);
            let feet = deck_under([l[0], l[1] - 1.0, l[2]], 0.0);
            assert!(feet.is_some(), "{id}: nothing under the feet");
            assert!(dist(w.hab_spot(id).unwrap().1, e) < 2.2, "{id}");
        }
    }

    #[test]
    fn a_swallow_and_a_flask_come_out_of_the_tank_to_the_gram() {
        let mut w = on("station", "station_pad_1");
        let e = before(&mut w, "ship_tap");
        let was = w.hab.water_g;
        let tap = json!({"kind": "person_sip", "place": "ship", "spot": "ship_tap"});
        w.region.person.water = 40.0;
        let r = act(&mut w, e, tap.clone());
        assert_eq!(r["ok"], true, "{r}");
        let sip = r["ml"].as_i64().unwrap();
        assert_eq!(w.hab.water_g, was - sip);
        // The flask of the belt, under the tap till it is full.
        let id = (w.region.person.things.iter().find(|t| t.kind == "canteen"))
            .unwrap()
            .id
            .clone();
        assert_eq!(
            act(&mut w, e, json!({"kind": "thing_draw", "slot": 0}))["ok"],
            true
        );
        let (had, left) = (w.region.person.get(&id).unwrap().ml, w.hab.water_g);
        for _ in 0..40 {
            w.step(&[0.0; 11], 0.25);
            let e = before(&mut w, "ship_tap");
            let r = act(
                &mut w,
                e,
                json!({"kind": "thing_fill", "place": "ship", "spot": "ship_tap", "thing": id}),
            );
            if r["full"] == true {
                break;
            }
        }
        let now = w.region.person.get(&id).unwrap().ml;
        assert_eq!(now, 1500);
        assert_eq!(left - w.hab.water_g, now - had, "not a gram more or less");
        // A dry tank says so and gives nothing.
        w.hab.water_g = 200;
        let r = act(&mut w, e, tap);
        assert_eq!(r["dry"], true, "{r}");
        assert_eq!(w.hab.water_g, 200);
    }

    #[test]
    fn the_line_of_a_pad_fills_the_tank_and_is_paid_to_the_credit() {
        let mut w = on("settlement", "settlement_pad_1");
        let cap = w.region.data.node("settlement").unwrap().cap["water"];
        let have = w.net_stock("settlement", "water");
        w.net_give("settlement", "water", cap - have, "test");
        let stock = |w: &World| (w.net_stock("settlement", "water") * 800_000.0).round() as i64;
        w.hab.water_g = 1_000;
        let (oxy, money) = (w.hab.oxy_g, w.econ.accounts["player"]);
        let town = |w: &World| w.econ.accounts.get("n:settlement").copied().unwrap_or(0);
        let hold = json!({"kind": "hab_water", "spot": "ship_valve"});
        let (mut from, mut paid) = (0, 0);
        for i in 0..200 {
            w.step(&[0.0; 11], 0.1);
            // The town itself drinks and earns as well: read it round the act only.
            let was = (stock(&w), town(&w));
            let e = before(&mut w, "ship_valve");
            let r = act(&mut w, e, hold.clone());
            assert_eq!(r["ok"], true, "{i}: {r}");
            from += was.0 - stock(&w);
            paid += town(&w) - was.1;
            if r["full"] == true {
                break;
            }
        }
        assert_eq!(w.hab.water_g, int("tank_g"));
        assert_eq!(w.hab.oxy_g, int("oxy_g"));
        assert!((from - 59_000).abs() <= 800, "the town gave {from} g");
        assert_eq!(money - w.econ.accounts["player"], 6, "six times ten litres");
        assert_eq!(paid, 6, "and the town has them");
        assert_eq!(facts(&w, "ship_water"), 1);
        let f = w
            .facts
            .iter()
            .rev()
            .find(|f| f.kind == "ship_water")
            .unwrap();
        assert_eq!(f.data["grams"], 59_000);
        assert_eq!(f.data["oxygen_g"], int("oxy_g") - oxy);
        assert_eq!(
            act(&mut w, [0.0; 3], hold.clone())["ok"],
            false,
            "from afar"
        );
        let e = before(&mut w, "ship_valve");
        assert_eq!(act(&mut w, e, hold)["reason"], "бак полон");
    }

    #[test]
    fn a_dry_town_and_the_sky_give_no_water() {
        let mut w = on("settlement", "settlement_pad_1");
        let have = w.net_stock("settlement", "water");
        w.net_take("settlement", "water", have, "test").unwrap();
        let hold = json!({"kind": "hab_water", "spot": "ship_valve"});
        let e = before(&mut w, "ship_valve");
        let r = act(&mut w, e, hold.clone());
        assert!(r["reason"].as_str().unwrap().contains("сухая"), "{r}");
        w.ship.landed = LandedOn::Nothing;
        let r = act(&mut w, e, hold);
        assert!(r["reason"].as_str().unwrap().contains("площадка"), "{r}");
        assert!(w.hab_json()["line"]["why"].is_string());
    }

    #[test]
    fn the_rack_fills_the_suit_at_once_from_the_ships_oxygen() {
        let mut w = on("station", "station_pad_1");
        w.region.person.air_s = 300.0;
        let e = before(&mut w, "ship_suit_1");
        let was = w.hab.oxy_g;
        let r = act(
            &mut w,
            e,
            json!({"kind": "hab_suit", "spot": "ship_suit_1"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        let p = &w.region.person;
        assert_eq!(p.air_s, p.air_max_s);
        assert_eq!(was - w.hab.oxy_g, 40, "2 400 s by 60 s a gram");
        let r = act(
            &mut w,
            e,
            json!({"kind": "hab_suit", "spot": "ship_suit_1"}),
        );
        assert_eq!(r["ok"], false);
    }

    #[test]
    fn a_thing_aboard_flies_with_the_ship_and_is_taken_again() {
        let mut w = on("station", "station_pad_1");
        let e = before(&mut w, "ship_locker_1");
        let id = (w.region.person.things.iter())
            .find(|t| matches!(&t.loc, TLoc::Locker { place, id } if place == "ship" && id == "ship_locker_1") && t.kind == "ration")
            .unwrap()
            .id
            .clone();
        assert_eq!(
            act(&mut w, e, json!({"kind": "thing_take", "thing": id}))["ok"],
            true
        );
        // Down on the blanket of the bunk.
        let e = stand(&mut w, [0.35, 1.45, 0.3]);
        let aim = w.ship.to_system([-0.6, 0.45, 0.9]);
        let r = act(
            &mut w,
            e,
            json!({"kind": "thing_drop", "pos": aim, "yaw": 0.4}),
        );
        assert_eq!(r["ok"], true, "{r}");
        let loc = w.region.person.get(&id).unwrap().loc.clone();
        let TLoc::Aboard { pos, .. } = loc else {
            panic!("{loc:?}")
        };
        assert_eq!(pos[1], 0.38, "on the bunk");
        // The ship goes away and turns: it lies where it lay, in the ship.
        w.ship.landed = LandedOn::Nothing;
        w.ship.pos[1] += 5_000.0;
        w.ship.q = Quat::axis_angle([0.0, 0.0, 1.0], 1.1);
        let at = w
            .thing_pos(&w.region.person.get(&id).unwrap().clone())
            .unwrap();
        assert!(dist(w.ship.to_local(at), pos) < 1e-6);
        let e = stand(&mut w, [0.35, 1.45, 0.3]);
        let world = w.person_json()["world"].clone();
        let seen = (world.as_array().unwrap().iter()).find(|t| t["id"] == json!(id));
        assert_eq!(seen.unwrap()["aboard"], json!(pos));
        assert_eq!(
            act(&mut w, e, json!({"kind": "thing_take", "thing": id}))["ok"],
            true
        );
    }

    #[test]
    fn a_throw_aboard_stays_aboard() {
        let mut w = on("station", "station_pad_1");
        let e = stand(&mut w, [0.4, 1.45, -4.0]);
        for (k, v) in [
            [0.0, 1.0, 6.0],
            [5.0, 2.0, 0.0],
            [-6.0, 1.0, 3.0],
            [0.0, 3.0, -7.0],
        ]
        .into_iter()
        .enumerate()
        {
            let from = w.ship.to_system([0.4, 1.3, -4.1]);
            let o = w.ship.to_system([0.0; 3]);
            let vel = sub(w.ship.to_system(v), o);
            let (path, rest) = w.hab_toss(from, vel, 1.0 / 30.0).unwrap();
            assert!(path.len() > 5 && path.len() < 190, "{k}: {}", path.len());
            assert!(deck_under(rest, 0.05).is_some(), "{k}: {rest:?}");
            for p in &path {
                assert!(
                    deck_under(*p, 0.2).is_some(),
                    "{k}: {p:?} is out of the ship"
                );
            }
        }
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
        assert!(w.hab_toss(e, [1.0, 0.0, 0.0], 0.1).is_none(), "not aboard");
        assert!(w.hab_rest(e, 0.0).is_none());
    }

    #[test]
    fn a_ration_is_heated_and_tea_is_poured_aboard() {
        let mut w = on("station", "station_pad_1");
        let e = before(&mut w, "ship_locker_1");
        let id = (w.region.person.things.iter())
            .find(|t| {
                matches!(&t.loc, TLoc::Locker { place, .. } if place == "ship")
                    && t.kind == "ration"
            })
            .unwrap()
            .id
            .clone();
        assert_eq!(
            act(&mut w, e, json!({"kind": "thing_take", "thing": id}))["ok"],
            true
        );
        let stove = json!({"kind": "use_stove", "place": "ship", "spot": "ship_heater"});
        let e = before(&mut w, "ship_heater");
        assert_eq!(act(&mut w, e, stove.clone())["laid"], true);
        for _ in 0..40 {
            w.step(&[0.0; 11], 0.25);
            before(&mut w, "ship_heater");
        }
        let e = before(&mut w, "ship_heater");
        assert_eq!(act(&mut w, e, stove)["hot"], true);
        assert_eq!(act(&mut w, e, json!({"kind": "thing_use"}))["used"], "food");
        let was = w.hab.water_g;
        let e = before(&mut w, "ship_tea");
        let r = act(
            &mut w,
            e,
            json!({"kind": "use_tea", "place": "ship", "spot": "ship_tea"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(was - w.hab.water_g, r["ml"].as_i64().unwrap());
        assert_eq!(r["price"], 0);
    }

    #[test]
    fn a_clamp_holds_only_its_own_thing() {
        let mut w = on("station", "station_pad_1");
        let e = stand(&mut w, [1.0, 1.45, -4.9]);
        let id = (w.region.person.things.iter())
            .find(|t| matches!(&t.loc, TLoc::Locker { id, .. } if id == "ship_fire_1"))
            .unwrap()
            .id
            .clone();
        assert_eq!(
            act(&mut w, e, json!({"kind": "thing_take", "thing": id}))["ok"],
            true
        );
        let put = |s: &str| json!({"kind": "thing_put", "place": "ship", "spot": s});
        assert_eq!(act(&mut w, e, put("ship_air_1"))["ok"], false);
        assert_eq!(act(&mut w, e, put("ship_fire_1"))["ok"], true);
        assert!(facts(&w, "ship_water") == 0);
    }
}
