//! The press of the machine shop and the planting post of the greenhouses.
//!
//! The press: a blank from the rack lies on the die as the hand put it; a
//! crooked one makes scrap. The ram comes down only behind a closed guard
//! and while both hands hold their buttons. The post: a tray of seedlings
//! under the valve, water up to the mark, the tray into the rack.
//! Metal, scrap, water and greens come from and go to the node's stock.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::dist;
use super::super::person::{REACH, TLoc};
use serde_json::{Value, json};

/// A held button or valve is let go when the page says nothing for this long.
const DEAD_S: f64 = 0.35;

/// A blank on the die.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Blank {
    /// Off the die's centre, mm, and turned, degrees.
    pub off: f64,
    pub skew: f64,
    pub g: i64,
}

#[derive(Clone, Debug, Default)]
pub struct Press {
    pub place: String,
    pub spot: String,
    pub rack: String,
    pub program: usize,
    pub blank: Option<Blank>,
    pub guard: bool,
    pub left: bool,
    pub right: bool,
    pub seen: f64,
    pub held: f64,
    /// 0 up, 1 on the die.
    pub ram: f64,
    /// 0 waits, 1 goes down, 2 goes up.
    pub phase: u8,
    pub made: i64,
    pub bad: i64,
    /// The last part: {ok, off, skew, name, n}.
    pub last: Value,
    pub count: u64,
}

/// A tray in the rack: water in it, when it was set, and was it filled right.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Slot {
    pub ml: i64,
    pub t: f64,
    pub good: bool,
}

#[derive(Clone, Debug, Default)]
pub struct Planter {
    pub place: String,
    pub spot: String,
    pub shelf: String,
    /// The tray under the valve.
    pub bench: Option<String>,
    pub ml: i64,
    pub valve: bool,
    pub seen: f64,
    /// The part of a gram that has not run yet.
    pub part: f64,
    pub spilt: i64,
    pub slots: Vec<Option<Slot>>,
    pub made: i64,
    pub grown: Vec<Slot>,
}

impl World {
    fn near(&self, a: &Value, place: &str, spots: &[&str], more: f64) -> Res<()> {
        let p = self.actor_pos(a)?;
        let d = spots
            .iter()
            .filter_map(|s| {
                let (v, at) = self.spot(place, s)?;
                let pl = self.places.get(place)?;
                let mut d = dist(at, p);
                // A machine is reached at its panel, its input and its output too.
                for k in ["panel", "in", "out"] {
                    if let Some(l) = super::super::local3(&v[k]) {
                        d = d.min(dist(pl.frame.to_system(l), p));
                    }
                }
                Some(d)
            })
            .fold(f64::MAX, f64::min);
        if d > REACH + more {
            return Err(format!("далеко до станка: {d:.1} м"));
        }
        Ok(())
    }

    /// `labour_press {place, spot, do, …}`: `take` a blank, `set {off, skew}`
    /// it on the die, `move {off, skew}`, `lift` it back, `program {n}`,
    /// `guard {on}`, `push {left, right}` while the buttons are held.
    pub(super) fn a_labour_press(&mut self, a: &Value) -> Res<Value> {
        let i = self
            .region
            .labour
            .presses
            .iter()
            .position(|p| {
                a["place"].as_str() == Some(&p.place) && a["spot"].as_str() == Some(&p.spot)
            })
            .ok_or("здесь нет пресса")?;
        let p = self.region.labour.presses[i].clone();
        self.near(a, &p.place, &[&p.spot, &p.rack], 0.6)?;
        let def = self.region.labour.data.press.clone();
        let t = self.t;
        let num = |k: &str| a[k].as_f64().unwrap_or(0.0);
        match a["do"].as_str().unwrap_or("") {
            "take" => {
                if let Some(h) = self.thing_in_hand()
                    && h.kind == "blank"
                {
                    return Err("заготовка уже в руках".into());
                }
                let node = self.node_of_place(&p.place).ok_or("цех не при деле")?;
                self.grams_from_net(&node, "metal", def.blank_metal, "заготовка")?;
                if let Err(e) = self.grams_from_net(&node, "ore_cu", def.blank_cu, "заготовка")
                {
                    self.grams_to_net(&node, "metal", def.blank_metal, "заготовка назад");
                    return Err(e);
                }
                let g = def.blank_metal + def.blank_cu;
                let id = self.thing_make(
                    "blank",
                    json!({"g": g, "good": "metal", "module": {"cu_g": def.blank_cu}}),
                    TLoc::Gone,
                );
                if id.is_empty() {
                    return Err("нет такой вещи".into());
                }
                if let Err(e) = self.thing_to_hand(&id) {
                    self.thing_gone(&id, "назад на стойку");
                    self.grams_to_net(&node, "metal", def.blank_metal, "заготовка назад");
                    self.grams_to_net(&node, "ore_cu", def.blank_cu, "заготовка назад");
                    return Err(e);
                }
                Ok(json!({"thing": id}))
            }
            "set" => {
                if p.blank.is_some() {
                    return Err("на штампе уже лежит заготовка".into());
                }
                if p.guard {
                    return Err("откройте щиток".into());
                }
                let h = self
                    .thing_in_hand()
                    .filter(|t| t.kind == "blank")
                    .ok_or("возьмите заготовку со стойки")?;
                self.thing_gone(&h.id, "на штамп");
                let b = Blank {
                    off: num("off").clamp(-60.0, 60.0),
                    skew: num("skew").clamp(-30.0, 30.0),
                    g: h.g(),
                };
                let v = json!({"off": b.off, "skew": b.skew});
                self.region.labour.presses[i].blank = Some(b);
                Ok(v)
            }
            "move" => {
                let q = &mut self.region.labour.presses[i];
                if q.guard {
                    return Err("откройте щиток".into());
                }
                let b = q.blank.as_mut().ok_or("на штампе пусто")?;
                b.off = num("off").clamp(-60.0, 60.0);
                b.skew = num("skew").clamp(-30.0, 30.0);
                Ok(json!({"off": b.off, "skew": b.skew}))
            }
            "lift" => {
                if p.guard {
                    return Err("откройте щиток".into());
                }
                let b = p.blank.clone().ok_or("на штампе пусто")?;
                let id = self.thing_make(
                    "blank",
                    json!({"g": b.g, "good": "metal", "module": {"cu_g": def.blank_cu}}),
                    TLoc::Gone,
                );
                if let Err(e) = self.thing_to_hand(&id) {
                    self.thing_gone(&id, "осталась на штампе");
                    return Err(e);
                }
                self.region.labour.presses[i].blank = None;
                Ok(json!({"thing": id}))
            }
            "program" => {
                let q = &mut self.region.labour.presses[i];
                if q.phase != 0 {
                    return Err("пресс в ходу".into());
                }
                q.program = (a["n"].as_u64().unwrap_or(0) as usize) % def.programs.len().max(1);
                Ok(json!({"program": q.program}))
            }
            "guard" => {
                let q = &mut self.region.labour.presses[i];
                if q.phase != 0 {
                    return Err("пресс в ходу".into());
                }
                q.guard = a["on"].as_bool().unwrap_or(!q.guard);
                Ok(json!({"guard": q.guard}))
            }
            "push" => {
                let q = &mut self.region.labour.presses[i];
                q.left = a["left"].as_bool().unwrap_or(false);
                q.right = a["right"].as_bool().unwrap_or(false);
                q.seen = t;
                if q.left && q.right && q.phase == 0 {
                    if q.blank.is_none() {
                        return Err("на штампе пусто".into());
                    }
                    if !q.guard {
                        return Err("закройте щиток".into());
                    }
                }
                Ok(json!({"ram": q.ram, "phase": q.phase}))
            }
            other => Err(format!("неизвестное действие {other}")),
        }
    }

    pub(super) fn press_tick(&mut self, dt: f64) {
        let t = self.t;
        let def = self.region.labour.data.press.clone();
        for i in 0..self.region.labour.presses.len() {
            let p = &mut self.region.labour.presses[i];
            let Some(prog) = def.programs.get(p.program).cloned() else {
                continue;
            };
            let both = p.left && p.right && t - p.seen < DEAD_S;
            p.held = if both { p.held + dt } else { 0.0 };
            match p.phase {
                0 if both && p.guard && p.blank.is_some() && p.held >= def.hands_s => p.phase = 1,
                // A hand off a button stops the ram and sends it up.
                1 if !both => p.phase = 2,
                1 => {
                    p.ram = (p.ram + dt / prog.down_s).min(1.0);
                    if p.ram >= 1.0 {
                        p.phase = 2;
                        if let Some(b) = p.blank.take() {
                            self.press_hit(i, &b);
                        }
                    }
                }
                2 => {
                    p.ram = (p.ram - dt / def.up_s).max(0.0);
                    if p.ram <= 0.0 {
                        p.phase = 0;
                        p.held = 0.0;
                        if p.blank.is_none() {
                            p.guard = false;
                        }
                    }
                }
                _ => {}
            }
        }
    }

    /// The die closes: a part, or scrap when the blank lay crooked.
    fn press_hit(&mut self, i: usize, b: &Blank) {
        let def = self.region.labour.data.press.clone();
        let p = self.region.labour.presses[i].clone();
        let prog = &def.programs[p.program];
        let node = self.node_of_place(&p.place).unwrap_or_default();
        if prog.hangs > 0 {
            // Not a word: it is hung up, and every machine works at it till the stand.
            self.grams_to_net(&node, "metal", b.g - def.part_g, "обрезь с пресса");
            let hook = self.sever_hang(&node, b.off, def.part_g, prog.hangs);
            let q = &mut self.region.labour.presses[i];
            q.count += 1;
            q.last = json!({"n": q.count, "ok": true, "hung": hook, "off": b.off, "skew": b.skew, "name": prog.name, "pay": 0});
            return;
        }
        let ok = b.off.abs() <= prog.off && b.skew.abs() <= prog.skew;
        let part = if ok { def.part_g } else { 0 };
        if ok {
            self.grams_to_net(&node, "parts", part, "деталь с пресса");
            let _ = self.pay(&format!("n:{node}"), "player", def.pay, "деталь с пресса");
            self.labour_did("part", &node, "", 1);
        }
        // The trimmings and the scrap are metal again.
        self.grams_to_net(&node, "metal", b.g - part, "обрезь с пресса");
        self.fact(
            "pressed",
            json!({"place": p.place, "spot": p.spot, "program": prog.id, "ok": ok,
            "off_mm": b.off, "skew_deg": b.skew, "part_g": part, "scrap_g": b.g - part}),
        );
        let q = &mut self.region.labour.presses[i];
        if ok {
            q.made += 1;
        } else {
            q.bad += 1;
        }
        q.count += 1;
        q.last = json!({"n": q.count, "ok": ok, "off": b.off, "skew": b.skew, "name": prog.name, "pay": if ok { def.pay } else { 0 }});
    }

    pub(super) fn press_json(&self, i: usize) -> Value {
        let p = &self.region.labour.presses[i];
        json!({"place": p.place, "spot": p.spot, "rack": p.rack, "kind": "press", "state": p.phase,
            "program": p.program, "guard": p.guard, "ram": p.ram, "made": p.made, "bad": p.bad,
            "left": p.left, "right": p.right, "last": p.last,
            "blank": p.blank.as_ref().map(|b| json!({"off": b.off, "skew": b.skew, "g": b.g}))})
    }

    // ----- the planting post -----

    /// `labour_plant {place, spot, do}`: `take` a tray off the shelf, `bench`
    /// it under the valve, `valve {on}` while it is held open, `lift` it,
    /// `rack {i}` it into a free place.
    pub(super) fn a_labour_plant(&mut self, a: &Value) -> Res<Value> {
        let i = self
            .region
            .labour
            .planters
            .iter()
            .position(|p| {
                a["place"].as_str() == Some(&p.place) && a["spot"].as_str() == Some(&p.spot)
            })
            .ok_or("здесь нет поста")?;
        let p = self.region.labour.planters[i].clone();
        let def = self.region.labour.data.plant.clone();
        let t = self.t;
        let what = a["do"].as_str().unwrap_or("");
        // Trays stand on the shelf and on the cart at the post's input.
        let reach: &[&str] = if what == "take" {
            &[&p.shelf, &p.spot]
        } else {
            &[&p.spot]
        };
        self.near(a, &p.place, reach, 0.6)?;
        let tray = self.thing_in_hand().filter(|x| x.kind == "seedtray");
        match what {
            "take" => {
                if tray.is_some() {
                    return Err("кассета уже в руках".into());
                }
                let id = self.thing_make("seedtray", json!({"g": def.tray_g, "ml": 0}), TLoc::Gone);
                if id.is_empty() {
                    return Err("нет такой вещи".into());
                }
                if let Err(e) = self.thing_to_hand(&id) {
                    self.thing_gone(&id, "назад на полку");
                    return Err(e);
                }
                self.fact(
                    "seeds",
                    json!({"thing": id, "grams": def.tray_g, "from": "полка семян"}),
                );
                Ok(json!({"thing": id}))
            }
            "bench" => {
                if p.bench.is_some() {
                    return Err("под краном уже стоит кассета".into());
                }
                let x = tray.ok_or("возьмите кассету с полки")?;
                self.thing_move(
                    &x.id,
                    TLoc::Spot {
                        place: p.place.clone(),
                        id: p.spot.clone(),
                    },
                );
                let q = &mut self.region.labour.planters[i];
                q.bench = Some(x.id.clone());
                q.ml = x.ml;
                q.part = 0.0;
                Ok(json!({"thing": x.id, "ml": x.ml}))
            }
            "valve" => {
                // The post stands at the greenhouses' own tank: an empty one gives nothing.
                let node = self.node_of_place(&p.place).unwrap_or_default();
                let floor = &self.region.labour.floor;
                let dry = floor.get(&format!("{node}/water")).is_none_or(|g| *g <= 0)
                    && self.net_stock(&node, "water") < 0.001;
                let q = &mut self.region.labour.planters[i];
                if q.bench.is_none() {
                    return Err("поставьте кассету под кран".into());
                }
                if dry && a["on"].as_bool().unwrap_or(false) {
                    q.valve = false;
                    return Err("кран сухой: в теплицах кончилась вода, ждут водовоз".into());
                }
                q.valve = a["on"].as_bool().unwrap_or(false);
                q.seen = t;
                Ok(json!({"ml": q.ml, "full": def.full, "spilt": q.spilt}))
            }
            "lift" => {
                let id = p.bench.clone().ok_or("под краном пусто")?;
                self.thing_to_hand(&id)?;
                let q = &mut self.region.labour.planters[i];
                q.bench = None;
                q.valve = false;
                Ok(json!({"thing": id, "ml": q.ml}))
            }
            "rack" => {
                let x = tray.ok_or("возьмите залитую кассету")?;
                if x.ml < 200 {
                    return Err("сначала налейте воды".into());
                }
                let k = a["i"].as_u64().map(|k| k as usize);
                let k = k
                    .filter(|k| p.slots.get(*k).is_some_and(Option::is_none))
                    .or_else(|| p.slots.iter().position(Option::is_none))
                    .ok_or("стойка полна: сейчас её заменят")?;
                let good = (def.good[0]..=def.good[1]).contains(&x.ml);
                let node = self.node_of_place(&p.place).ok_or("пост не при деле")?;
                self.thing_gone(&x.id, "в стойку");
                let pay = if good { def.pay } else { 1 };
                let _ = self.pay(&format!("n:{node}"), "player", pay, "кассета рассады");
                let q = &mut self.region.labour.planters[i];
                q.slots[k] = Some(Slot { ml: x.ml, t, good });
                q.made += 1;
                self.fact("planted", json!({"place": p.place, "slot": k, "water_g": x.ml, "seeds_g": def.tray_g, "good": good}));
                if good {
                    self.labour_did("tray", &node, "", 1);
                }
                Ok(json!({"slot": k, "good": good, "ml": x.ml, "pay": pay}))
            }
            other => Err(format!("неизвестное действие {other}")),
        }
    }

    pub(super) fn plant_tick(&mut self, dt: f64) {
        let t = self.t;
        let def = self.region.labour.data.plant.clone();
        for i in 0..self.region.labour.planters.len() {
            let p = &mut self.region.labour.planters[i];
            let node = p.place.clone();
            if p.valve && t - p.seen < DEAD_S && p.bench.is_some() {
                p.part += def.flow as f64 * dt;
                let ml = p.part.floor() as i64;
                p.part -= ml as f64;
                let room = (def.over - p.ml).max(0).min(ml);
                let id = p.bench.clone().unwrap_or_default();
                let node = self.node_of_place(&node).unwrap_or_default();
                if self
                    .grams_from_net(&node, "water", ml, "кран поста")
                    .is_ok()
                {
                    let p = &mut self.region.labour.planters[i];
                    p.ml += room;
                    p.spilt += ml - room;
                    let ml = p.ml;
                    if let Some(x) = self.region.person.get_mut(&id) {
                        x.ml = ml;
                    }
                }
            } else {
                p.valve = false;
            }
            // A full rack goes to the vault, an empty one takes its place.
            let p = &mut self.region.labour.planters[i];
            if p.slots.iter().all(Option::is_some)
                && !p.slots.is_empty()
                && p.slots.iter().flatten().all(|s| t - s.t > 9.0)
            {
                let list: Vec<Slot> = p.slots.iter_mut().filter_map(Option::take).collect();
                p.grown.extend(list);
            }
            // The greens of a filled tray: its water and its seeds, grown.
            let ripe: Vec<Slot> = p
                .grown
                .iter()
                .filter(|s| t - s.t > def.grow_s)
                .cloned()
                .collect();
            if !ripe.is_empty() {
                p.grown.retain(|s| t - s.t <= def.grow_s);
                let g: i64 = ripe.iter().map(|s| s.ml + def.tray_g).sum();
                let node = self.node_of_place(&node).unwrap_or_default();
                self.grams_to_net(&node, "food", g, "зелень из рассады");
            }
        }
    }

    pub(super) fn plant_json(&self, i: usize) -> Value {
        let p = &self.region.labour.planters[i];
        let t = self.t;
        let slots: Vec<Value> = p
            .slots
            .iter()
            .map(|s| {
                s.as_ref().map_or(
                    Value::Null,
                    |s| json!({"ml": s.ml, "good": s.good, "s": t - s.t}),
                )
            })
            .collect();
        json!({"place": p.place, "spot": p.spot, "shelf": p.shelf, "kind": "planter", "state": if p.bench.is_some() { "fill" } else { "idle" },
            "bench": p.bench, "ml": p.ml, "valve": p.valve, "spilt": p.spilt, "slots": slots, "made": p.made})
    }
}
