//! The crucible at a furnace: a melt of one's own, or of the shop's ore.
//!
//! The ore goes into the tray in grams, the crucible heats by the first
//! lever and blows the dirt out by the second. Dirt burns: while there is
//! much of it the blow heats the metal, later it cools it, so the hand
//! follows the needle all the way. A clean melt gives more metal and keeps
//! the ore's quality, an overheated one burns metal away. Then the crucible
//! tilts by a lever and the stream fills two moulds. Every gram is somewhere:
//! ore = ingots + what is left in the crucible + slag + spilled metal.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::dist;
use super::super::person::{REACH, TLoc, Thing};
use super::{MeltDef, MetalDef};
use serde_json::{Value, json};

/// A lever is let go when the page says nothing for this long, s.
const DEAD_S: f64 = 0.35;

#[derive(Clone, Debug, Default)]
pub struct Mould {
    pub g: i64,
    /// °C.
    pub temp: f64,
    /// The ingot in it, when the stream has left it.
    pub thing: Option<String>,
}

#[derive(Clone, Debug, Default)]
pub struct Furnace {
    pub place: String,
    pub spot: String,
    /// The spot of its ore tray.
    pub tray: String,
    pub ore: String,
    /// `idle`, `melt`, `pour`, `cool`.
    pub state: String,
    pub own: bool,
    pub t: f64,
    pub ore_g: i64,
    pub ore_q: f64,
    pub veins: Vec<String>,
    pub temp: f64,
    pub heat: f64,
    pub blow: f64,
    /// How much is liquid, how much dirt is left, how much metal burnt, 0…1.
    pub melt: f64,
    pub dirt: f64,
    pub loss: f64,
    pub even: f64,
    pub hot_s: f64,
    /// Liquid metal in the crucible, grams, and its quality.
    pub metal_g: i64,
    pub metal_q: f64,
    pub slag_g: i64,
    pub spill_g: i64,
    /// Metal of an earlier melt that waits in the crucible.
    pub rest_g: i64,
    pub rest_q: f64,
    pub tilt: f64,
    pub want: f64,
    pub seen: f64,
    pub flow: f64,
    /// The part of a gram that has not run yet.
    pub part: f64,
    pub at: usize,
    pub moulds: [Mould; 2],
    pub last: Value,
    /// Own ingots taken out of the moulds.
    pub taken: i64,
}

impl Furnace {
    /// What the levers' answer is: the temperature the crucible goes to.
    pub fn goal(&self, d: &MeltDef) -> f64 {
        let dirt = self.dirt * self.melt;
        d.base + d.span * self.heat + d.flare * self.blow * dirt
            - d.chill * self.blow * (1.0 - dirt)
    }

    /// One step of the melt.
    pub fn heat_step(&mut self, d: &MeltDef, m: &MetalDef, dt: f64) {
        let goal = self.goal(d);
        let tau = if goal > self.temp {
            d.tau_up
        } else {
            d.tau_down
        };
        self.temp += (goal - self.temp) * (1.0 - (-dt / tau).exp());
        self.t += dt;
        let [lo, hi] = m.band;
        // Melting begins a little under the point and is quickest in the band.
        let warm = ((self.temp - (m.melts - 120.0)) / 180.0).clamp(0.0, 1.25);
        self.melt = (self.melt + dt / d.melt_s * warm).min(1.0);
        let good = if self.temp < lo { 0.4 } else { 1.0 };
        let liquid = self.melt * self.melt;
        self.dirt = (self.dirt - dt / d.clean_s * liquid * good * (0.12 + self.blow)).max(0.0);
        if self.melt > 0.35 {
            self.loss += dt * 0.0004;
            if self.temp > m.burns {
                self.loss += dt * d.burn_s * (self.temp - m.burns) / 60.0;
                self.hot_s += dt;
            }
            if (lo..=hi).contains(&self.temp) {
                self.even = (self.even + dt / 24.0).min(1.0);
            }
        }
        self.loss = self.loss.min(0.6);
    }

    /// The share of the ore that becomes metal now.
    pub fn share(&self, d: &MeltDef) -> f64 {
        (d.yield_fast + (d.yield_clean - d.yield_fast) * (1.0 - self.dirt)) * (1.0 - self.loss)
    }

    /// The quality of the metal of this melt now.
    pub fn quality(&self, d: &MeltDef) -> f64 {
        (self.ore_q * (1.0 - d.dirt_cost * self.dirt) * (1.0 - self.loss)
            + d.even_gain * self.even * (1.0 - self.dirt))
            .clamp(0.0, 1_000.0)
    }
}

impl World {
    /// The furnace that an action names by its machine or its tray.
    fn furnace_of(&self, a: &Value) -> Res<usize> {
        let (p, s) = (a["place"].as_str(), a["spot"].as_str());
        self.region
            .labour
            .furnaces
            .iter()
            .position(|f| {
                Some(f.place.as_str()) == p
                    && (Some(f.spot.as_str()) == s || Some(f.tray.as_str()) == s)
            })
            .ok_or_else(|| "здесь нет печи".into())
    }

    /// Within reach of a furnace's panel, its crucible beside it, or its tray.
    fn furnace_near(&self, i: usize, a: &Value, tray: bool) -> Res<()> {
        let p = self.actor_pos(a)?;
        let f = &self.region.labour.furnaces[i];
        let at = |id: &str| self.spot(&f.place, id).map_or(f64::MAX, |s| dist(s.1, p));
        // The panel stands 1.2 m over the machine's spot, the crucible an arm aside.
        let d = at(&f.spot).min(if tray { at(&f.tray) } else { f64::MAX });
        if d > REACH + 1.2 {
            return Err(format!("далеко до печи: {d:.1} м"));
        }
        Ok(())
    }

    /// The chunks that lie in the tray of a furnace.
    pub(super) fn furnace_tray(&self, i: usize) -> Vec<Thing> {
        let f = &self.region.labour.furnaces[i];
        self.things_at_spot(&f.place, &f.tray)
    }

    /// `labour_load {place, spot, thing?}`: a chunk from the hand, the box in
    /// the hands or the pack into the furnace's tray.
    pub(super) fn a_labour_load(&mut self, a: &Value) -> Res<Value> {
        let i = self.furnace_of(a)?;
        self.furnace_near(i, a, true)?;
        let f = self.region.labour.furnaces[i].clone();
        if f.state != "idle" {
            return Err("печь занята: дождитесь конца плавки".into());
        }
        let n = self.furnace_tray(i).len();
        if n >= self.region.labour.data.melt.chunks {
            return Err("лоток полон: четыре куска, больше тигель не возьмёт".into());
        }
        let t = self.ore_on_me(a, &[f.ore.as_str()])?;
        self.thing_move(
            &t.id,
            TLoc::Spot {
                place: f.place.clone(),
                id: f.tray.clone(),
            },
        );
        let list = self.furnace_tray(i);
        let g: i64 = list.iter().map(Thing::g).sum();
        Ok(json!({"thing": t.id, "n": list.len(), "g": g}))
    }

    /// `labour_unload {place, spot}`: the last chunk back from the tray.
    pub(super) fn a_labour_unload(&mut self, a: &Value) -> Res<Value> {
        let i = self.furnace_of(a)?;
        self.furnace_near(i, a, true)?;
        if self.region.labour.furnaces[i].state != "idle" {
            return Err("руда уже в тигле".into());
        }
        let t = self.furnace_tray(i).pop().ok_or("лоток пуст")?;
        self.ore_to_me(&t.id)?;
        Ok(json!({"thing": t.id}))
    }

    /// `labour_melt {place, spot, do, …}`:
    /// `start` (the tray's own ore, or with an empty tray the shop's),
    /// `set {heat, blow}` the levers, `tilt {to}` the crucible while held,
    /// `take {i}` an ingot out of a mould.
    pub(super) fn a_labour_melt(&mut self, a: &Value) -> Res<Value> {
        let i = self.furnace_of(a)?;
        self.furnace_near(i, a, false)?;
        let t = self.t;
        match a["do"].as_str().unwrap_or("") {
            "start" => self.melt_start(i),
            "set" => {
                let f = &mut self.region.labour.furnaces[i];
                if let Some(h) = a["heat"].as_f64() {
                    f.heat = h.clamp(0.0, 1.0);
                }
                if let Some(b) = a["blow"].as_f64() {
                    f.blow = b.clamp(0.0, 1.0);
                }
                Ok(json!({"heat": f.heat, "blow": f.blow}))
            }
            "tilt" => {
                let f = &mut self.region.labour.furnaces[i];
                if f.state != "melt" && f.state != "pour" {
                    return Err("лить нечего".into());
                }
                if f.melt < 0.98 {
                    return Err("ещё не расплавилось".into());
                }
                f.want = a["to"].as_f64().unwrap_or(1.0).clamp(0.0, 1.0);
                f.seen = t;
                Ok(
                    json!({"tilt": f.tilt, "flow": f.flow, "at": f.at, "metal_g": f.metal_g,
                    "g": [f.moulds[0].g, f.moulds[1].g]}),
                )
            }
            "take" => self.melt_take(i, a["i"].as_u64().unwrap_or(0) as usize),
            other => Err(format!("неизвестное действие {other}")),
        }
    }

    fn melt_start(&mut self, i: usize) -> Res<Value> {
        let f = self.region.labour.furnaces[i].clone();
        if f.state != "idle" {
            return Err("печь уже занята".into());
        }
        let d = self.region.labour.data.melt.clone();
        let tray = self.furnace_tray(i);
        let own = !tray.is_empty();
        let (g, q, veins);
        if own {
            g = tray.iter().map(Thing::g).sum::<i64>();
            q = tray
                .iter()
                .map(|t| t.g() as f64 * t.quality.unwrap_or(500) as f64)
                .sum::<f64>()
                / g.max(1) as f64;
            let mut v: Vec<String> = tray
                .iter()
                .filter_map(|t| t.module.as_ref()?["vein"].as_str().map(str::to_string))
                .collect();
            v.sort();
            v.dedup();
            veins = v;
            for t in &tray {
                self.thing_gone(&t.id, "в тигель");
            }
        } else {
            g = d.shift_g;
            q = 500.0;
            veins = Vec::new();
            let node = self.node_of_place(&f.place).ok_or("цех не при деле")?;
            self.grams_from_net(&node, &f.ore, g, "плавка смены")?;
        }
        let f = &mut self.region.labour.furnaces[i];
        *f = Furnace {
            state: "melt".into(),
            own,
            ore_g: g,
            ore_q: q,
            veins,
            dirt: 1.0,
            temp: d.cold,
            heat: 0.5,
            place: f.place.clone(),
            spot: f.spot.clone(),
            tray: f.tray.clone(),
            ore: f.ore.clone(),
            rest_g: f.rest_g,
            rest_q: f.rest_q,
            taken: f.taken,
            last: f.last.take(),
            ..Furnace::default()
        };
        let v = json!({"place": f.place, "spot": f.spot, "ore": f.ore, "grams": g, "own": own});
        self.fact("melt", v.clone());
        Ok(v)
    }

    /// The crucible's own time.
    pub(super) fn melt_tick(&mut self, dt: f64) {
        for i in 0..self.region.labour.furnaces.len() {
            if self.region.labour.furnaces[i].state == "idle" {
                continue;
            }
            let mut f = std::mem::take(&mut self.region.labour.furnaces[i]);
            let d = self.region.labour.data.melt.clone();
            let m = d.metals.get(&f.ore).cloned().unwrap_or_default();
            let n = (dt / 0.05).ceil().max(1.0);
            for _ in 0..n as usize {
                self.melt_step(&mut f, &d, &m, dt / n);
            }
            self.region.labour.furnaces[i] = f;
        }
    }

    fn melt_step(&mut self, f: &mut Furnace, d: &MeltDef, m: &MetalDef, h: f64) {
        // Metal in the moulds cools from white to grey.
        for x in f.moulds.iter_mut().filter(|x| x.g > 0) {
            x.temp = 40.0 + (x.temp - 40.0) * (-h / d.cool_s).exp();
        }
        // The shop's own ingots go on along its belt when they are grey.
        if f.state == "cool" && !f.own {
            for x in f.moulds.iter_mut().filter(|x| x.temp < 110.0) {
                *x = Mould::default();
            }
        }
        if f.state == "melt" || f.state == "pour" {
            f.heat_step(d, m, h);
        } else {
            f.temp += (d.cold - f.temp) * (1.0 - (-h / 9.0).exp());
        }
        // The tilt follows the held lever and falls back by itself.
        let want = if self.t - f.seen < DEAD_S {
            f.want
        } else {
            0.0
        };
        f.tilt = if want > f.tilt {
            (f.tilt + h / d.tilt_s).min(want)
        } else {
            (f.tilt - h / d.back_s * 1.4).max(want)
        };
        if f.state == "melt" && f.tilt > 0.25 && f.melt >= 0.98 {
            // The slag is skimmed: what is left is metal.
            let metal = (f.ore_g as f64 * f.share(d)).floor() as i64;
            let q = f.quality(d);
            f.slag_g = f.ore_g - metal;
            f.metal_q =
                (q * metal as f64 + f.rest_q * f.rest_g as f64) / (metal + f.rest_g).max(1) as f64;
            f.metal_g = metal + f.rest_g;
            f.last = json!({"grams": f.ore_g, "metal_g": metal, "slag_g": f.slag_g, "rest_g": f.rest_g,
                "share": metal as f64 / f.ore_g.max(1) as f64, "quality": f.metal_q.round() as i64,
                "seconds": f.t.round() as i64, "own": f.own});
            self.fact(
                "slag",
                json!({"place": f.place, "spot": f.spot, "ore": f.ore, "ore_g": f.ore_g,
                "metal_g": metal, "slag_g": f.slag_g, "quality": f.metal_q.round() as i64}),
            );
            f.rest_g = 0;
            f.state = "pour".into();
        }
        f.flow = 0.0;
        if f.state != "pour" {
            if f.state == "cool" && f.moulds.iter().all(|x| x.g == 0 && x.thing.is_none()) {
                f.state = "idle".into();
                f.t = 0.0;
            }
            return;
        }
        if f.tilt > 0.35 && f.metal_g > 0 && f.temp > m.melts - 60.0 {
            f.flow = d.flow * (f.tilt - 0.35) / 0.65;
            f.part += f.flow * h;
            let n = (f.part.floor() as i64).min(f.metal_g);
            f.part -= f.part.floor();
            f.metal_g -= n;
            let x = &mut f.moulds[f.at];
            let room = (d.mould_max - x.g).max(0).min(n);
            x.g += room;
            x.temp = f.temp;
            f.spill_g += n - room;
        }
        let still = f.tilt < 0.3;
        // The carriage moves on when a mould is full enough and the stream has stopped.
        if still && f.moulds[f.at].g >= d.mould * 3 / 4 && f.at == 0 && f.metal_g >= d.ingot_min / 2
        {
            self.melt_ingot(f, 0, d, m);
            f.at = 1;
        }
        let dry = f.metal_g < d.ingot_min / 2 && f.tilt < 0.05;
        let both = still && f.at == 1 && f.moulds[1].g >= d.mould * 3 / 4;
        if dry || both {
            self.melt_ingot(f, f.at, d, m);
            self.melt_end(f, m);
        }
    }

    /// The stream has left a mould: an ingot, or metal back to the crucible.
    fn melt_ingot(&mut self, f: &mut Furnace, i: usize, d: &MeltDef, m: &MetalDef) {
        let g = f.moulds[i].g;
        if g == 0 || f.moulds[i].thing.is_some() {
            return;
        }
        if g < d.ingot_min {
            f.metal_g += g;
            f.moulds[i] = Mould::default();
            return;
        }
        if !f.own {
            return;
        }
        let q = f.metal_q.round() as i64;
        let id = self.thing_make(
            "ingot",
            json!({"g": g, "good": m.metal, "quality": q, "name": format!("Слиток: {}", m.name.to_lowercase()),
                "module": {"vein": f.veins.join(", "), "by": "player", "melt": f.spot}}),
            TLoc::Spot {
                place: f.place.clone(),
                id: f.spot.clone(),
            },
        );
        f.moulds[i].thing = Some(id);
    }

    /// The pour is over: what is left waits in the crucible, spilled metal
    /// goes back to the shop; a melt of the shop's ore goes to its stock.
    fn melt_end(&mut self, f: &mut Furnace, m: &MetalDef) {
        let node = self.node_of_place(&f.place).unwrap_or_default();
        if f.own {
            f.rest_g = f.metal_g;
            f.rest_q = f.metal_q;
            f.metal_g = 0;
            self.grams_to_net(&node, &m.metal, f.spill_g, "пролитый металл");
        } else {
            let all = f.metal_g + f.spill_g + f.moulds.iter().map(|x| x.g).sum::<i64>();
            self.grams_to_net(&node, &m.metal, all, "плавка смены");
            f.metal_g = 0;
            f.moulds.iter_mut().for_each(|x| x.thing = None);
            let d = &self.region.labour.data.melt;
            let best = d.yield_clean * f.ore_g as f64;
            let k = ((all as f64 - d.yield_fast * f.ore_g as f64)
                / (best - d.yield_fast * f.ore_g as f64))
                .clamp(0.0, 1.0);
            let pay = d.shift_pay
                + (d.shift_best as f64 * k * (1.0 - f.loss * 4.0).max(0.0)).round() as i64;
            let _ = self.pay(&format!("n:{node}"), "player", pay, "плавка смены");
            f.last["pay"] = json!(pay);
            self.labour_did("melt", &node, "", 1);
        }
        self.fact(
            "poured",
            json!({"place": f.place, "spot": f.spot, "own": f.own, "metal": m.metal,
            "moulds_g": [f.moulds[0].g, f.moulds[1].g], "rest_g": f.rest_g, "spill_g": f.spill_g}),
        );
        f.last["spill_g"] = json!(f.spill_g);
        f.last["rest_g"] = json!(f.rest_g);
        f.spill_g = 0;
        f.heat = 0.0;
        f.blow = 0.0;
        f.state = "cool".into();
    }

    /// An ingot out of its mould into the hand (or the pack).
    fn melt_take(&mut self, i: usize, k: usize) -> Res<Value> {
        let f = &self.region.labour.furnaces[i];
        let x = f.moulds.get(k).cloned().ok_or("нет такой формы")?;
        if x.g == 0 {
            return Err("форма пуста".into());
        }
        if x.temp > self.region.labour.data.melt.touch {
            return Err("горячо: подождите, пока посереет".into());
        }
        if let Some(id) = &x.thing {
            self.ore_to_me(id)?;
        } else if f.state != "cool" {
            return Err("ещё льём".into());
        }
        let f = &mut self.region.labour.furnaces[i];
        f.moulds[k] = Mould::default();
        if x.thing.is_some() {
            f.taken += 1;
            if f.taken >= 2 {
                self.story_done("own_melt");
            }
        }
        Ok(json!({"thing": x.thing, "g": x.g}))
    }

    pub(super) fn furnace_json(&self, i: usize) -> Value {
        let f = &self.region.labour.furnaces[i];
        let d = &self.region.labour.data.melt;
        let tray: Vec<Value> = self
            .furnace_tray(i)
            .iter()
            .map(|t| json!({"id": t.id, "g": t.g(), "q": t.quality, "good": t.good}))
            .collect();
        let moulds: Vec<Value> = f
            .moulds
            .iter()
            .map(|x| json!({"g": x.g, "temp": x.temp.round(), "thing": x.thing}))
            .collect();
        json!({"place": f.place, "spot": f.spot, "tray": f.tray, "kind": "furnace", "state": f.state,
            "ore": f.ore, "own": f.own, "t": f.t, "ore_g": f.ore_g, "ore_q": f.ore_q.round(),
            "load": tray, "temp": f.temp, "goal": f.goal(d), "heat": f.heat, "blow": f.blow,
            "melt": f.melt, "dirt": f.dirt, "loss": f.loss, "share": f.share(d),
            "quality": f.quality(d).round(), "metal_g": f.metal_g, "rest_g": f.rest_g,
            "tilt": f.tilt, "flow": f.flow, "at": f.at, "moulds": moulds, "last": f.last})
    }
}
