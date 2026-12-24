//! Containers with character (ADR 0069).
//!
//! A good names the container it travels in (`goods.<id>.pack`): a plain
//! crate, an open bin, a tank with a tap, a thermal container with its own
//! battery, a sealed case, a battery rack, a box of charges. Every one takes
//! one cell, so loaders, trucks and stocks do not ask which it is; what
//! differs is what a person can do with it and what hurts it.
//!
//! The condition is one whole number, 0…100 %. Falls, crashes of the vehicle,
//! shots and warmth lower it, careful driving costs nothing. The share of a
//! container ([`World::tare_share`]) is what its goods are still worth: the
//! grams left in it, its condition, its seal, the charge of a rack. The
//! market and the freight jobs pay by it (`net/trade.rs`).
//!
//! What is inside is real: a hand takes a ration of 350 g out of the crate's
//! grams. The grams that make no whole thousandth of a unit when a container
//! goes into a store are swept into [`Tares::swept_g`], those of a blast into
//! [`Tares::blown_g`], each with a fact.
use super::super::World;
use super::super::economy::{Item, ItemKind, Loc, Res, SCU};
use super::super::math::{V3, dist, len, mad, norm, sub};
use super::super::noise::hash3;
use super::super::terrain::{MOON_CENTER, R_M};
use super::person::{TLoc, Thing};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};
use std::collections::BTreeMap;
use std::sync::Arc;

mod hand;
#[cfg(test)]
mod tests;

const TARE_JSON: &str = include_str!("../../../data/mvp-tare.json");

/// The debugger's starts of the scenario `cargo`.
pub const STAGES: &[&str] = &["yard", "truck", "warm", "charge", "hand", "seal"];

/// The page's copy of the data.
pub fn fixed() -> Value {
    serde_json::from_str(TARE_JSON).unwrap_or(Value::Null)
}

/// A kind of container.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Pack {
    pub name: String,
    pub text: String,
    /// Per cent lost for every m/s of a blow above the free speed.
    pub hit: f64,
    /// How long E is held to open it; 0: it has no door.
    pub open_s: f64,
}

/// What lies in a container of a good.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Inside {
    /// A kind of the data's `things`.
    pub thing: String,
    pub g: i64,
    pub name: Option<String>,
    /// Parts or modules of the forge to choose from.
    pub of: Vec<String>,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct BlowDef {
    /// Up to this speed a blow does nothing, m/s.
    pub free: f64,
    pub floor: i64,
    pub again_s: f64,
}

/// The cold chain; temperatures are tenths of a degree.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct ColdDef {
    pub set: i64,
    pub warm: i64,
    pub hot: i64,
    pub room: i64,
    pub battery_s: f64,
    pub charge_k: f64,
    pub open_k: f64,
    /// Seconds for a tenth of a degree up and down.
    pub up_s: f64,
    pub down_s: f64,
    /// Seconds of warmth that take a per cent.
    pub warm_s: f64,
    pub hot_s: f64,
    pub floor: i64,
    /// Vehicles whose bed feeds it.
    pub cars: Vec<String>,
    /// The loader's plate feeds what stands this near, metres.
    pub plate_m: f64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct SealDef {
    pub cut_pct: i64,
    pub black_pct: i64,
    /// The organisation whose market asks no questions.
    pub black_org: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct TapDef {
    pub ml_s: f64,
    pub big_ml_s: f64,
    pub free_ml: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct RackDef {
    /// Per cent of a vehicle's battery a second.
    pub energy_s: f64,
    /// Per cent of the rack for one per cent of a vehicle.
    pub rack_per_energy: f64,
    pub gun: f64,
    pub car_m: f64,
    /// An empty rack is worth so much of a full one.
    pub empty_pct: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct BlastDef {
    /// Below this condition the charges cook.
    pub at: i64,
    pub fuse_s: f64,
    pub chain_s: f64,
    pub r: f64,
    pub player: i64,
    pub car: i64,
    pub squad: i64,
    #[serde(rename = "crate")]
    pub crate_hit: i64,
    /// A crash harder than this starts them too, m/s.
    pub jolt: f64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct PayDef {
    /// From this condition on a crate counts as whole.
    pub whole: i64,
    pub per_pct: i64,
}

/// A freight that asks for care.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Care {
    pub name: String,
    pub line: String,
    pub pay_pct: i64,
    pub rep: i64,
}

/// A container that stands in a yard from the start, somebody's own.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct YardDef {
    pub place: String,
    pub pos: V3,
    pub good: String,
    pub owner: String,
}

/// `data/mvp-tare.json`.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct TareData {
    pub reach: f64,
    pub half: f64,
    pub packs: BTreeMap<String, Pack>,
    pub inside: BTreeMap<String, Inside>,
    pub fall: BlowDef,
    pub jolt: BlowDef,
    pub cold: ColdDef,
    pub seal: SealDef,
    pub tap: TapDef,
    pub rack: RackDef,
    pub blast: BlastDef,
    pub pay: PayDef,
    pub care: BTreeMap<String, Care>,
    /// Container → care.
    pub cares: BTreeMap<String, String>,
    pub hand: hand::HandDef,
    pub yard: Vec<YardDef>,
}

/// A container that stands somewhere, by its item's id.
#[derive(Clone, Debug, PartialEq)]
pub struct Can {
    pub pack: String,
    /// 0…100 %.
    pub cond: i64,
    /// Tenths of a degree.
    pub temp: i64,
    /// Seconds of cold in its own battery.
    pub power: f64,
    /// Something outside feeds it now.
    pub fed: bool,
    pub cut: bool,
    pub open: bool,
    /// Which of its four sides is open: 0 is its own +z, then +x, −z, −x.
    pub side: usize,
    /// What hurt it last, in the player's words.
    pub why: String,
    /// A rack's charge, 0…100 %.
    pub juice: f64,
    /// Millilitres and grams that hands took out of it.
    pub taken: i64,
    /// Where it stood when it was opened.
    at: Option<Loc>,
    heat: f64,
    warmth: f64,
    noted: bool,
}

impl Default for Can {
    fn default() -> Can {
        Can {
            pack: "crate".into(),
            cond: 100,
            temp: 40,
            power: 360.0,
            fed: true,
            cut: false,
            open: false,
            side: 0,
            why: String::new(),
            juice: 100.0,
            taken: 0,
            at: None,
            heat: 0.0,
            warmth: 0.0,
            noted: false,
        }
    }
}

/// Charges that are about to go off.
#[derive(Clone, Debug, PartialEq)]
pub struct Fuse {
    pub item: String,
    pub left: f64,
    pub by: String,
}

/// The state of every container that the player's side of the world knows.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Tares {
    pub data: Arc<TareData>,
    pub list: BTreeMap<String, Can>,
    pub fuses: Vec<Fuse>,
    /// Grams swept up at the stores, by good.
    pub swept_g: BTreeMap<String, i64>,
    /// Grams that blasts burnt, by good.
    pub blown_g: BTreeMap<String, i64>,
    /// Hits on the loads of the network's trucks: (vehicle, cell) → points.
    loads: BTreeMap<(String, usize), i64>,
    /// Crashes of a vehicle just now: when and how hard.
    jolts: BTreeMap<usize, (f64, f64)>,
    pub hand: hand::Hand,
    acc: f64,
    ran_t: f64,
    placed: bool,
    /// A blast is being reckoned: what it hits was not shot.
    bursts: bool,
}

impl Tares {
    pub fn new() -> Tares {
        Tares {
            data: Arc::new(serde_json::from_str(TARE_JSON).unwrap_or_default()),
            ran_t: -1e9,
            ..Tares::default()
        }
    }
}

/// The number on a seal, from the thing's own number.
pub fn seal_no(id: &str) -> i64 {
    let n = id.bytes().fold(7i64, |a, b| {
        a.wrapping_mul(31).wrapping_add(b as i64) & 0xFFFF_FFFF
    });
    100_000 + (hash3(0x5EA1, n, 11, 3) % 900_000) as i64
}

/// The mass of the moon pulls here at 1.62, everywhere else a floor at 9.81.
fn pull(p: V3) -> f64 {
    if len(sub(p, MOON_CENTER)) < R_M + 50_000.0 {
        1.62
    } else {
        9.81
    }
}

impl World {
    pub(crate) fn tdata(&self) -> Arc<TareData> {
        self.region.tare.data.clone()
    }

    /// The container that a good travels in.
    pub(crate) fn tare_pack(&self, good: &str) -> &str {
        self.region.data.goods.get(good).map_or("crate", |g| {
            if g.pack.is_empty() { "crate" } else { &g.pack }
        })
    }

    /// Grams of a full container of a good.
    pub(crate) fn tare_full(&self, good: &str) -> i64 {
        self.region
            .data
            .goods
            .get(good)
            .map_or(500_000, |g| g.unit_kg.max(1) * 1000)
    }

    fn tare_new(&self, good: &str) -> Can {
        let c = &self.region.tare.data.cold;
        Can {
            pack: self.tare_pack(good).to_string(),
            temp: c.set,
            power: c.battery_s,
            ..Can::default()
        }
    }

    /// The state of a container (a fresh one when nobody touched it).
    pub(crate) fn tare(&self, id: &str) -> Can {
        self.region.tare.list.get(id).cloned().unwrap_or_else(|| {
            let g = self.econ.item(id).ok().and_then(|i| i.good.clone());
            self.tare_new(&g.unwrap_or_default())
        })
    }

    pub(crate) fn tare_mut(&mut self, id: &str) -> &mut Can {
        if !self.region.tare.list.contains_key(id) {
            let c = self.tare(id);
            self.region.tare.list.insert(id.to_string(), c);
        }
        self.region.tare.list.entry(id.to_string()).or_default()
    }

    /// What the goods of a container are still worth, thousandths of a full
    /// and whole one. `black`: a market that does not ask about seals.
    pub(crate) fn tare_share(&self, id: &str, black: bool) -> i64 {
        let Ok(it) = self.econ.item(id) else { return 0 };
        let good = it.good.clone().unwrap_or_default();
        let (d, c) = (self.tdata(), self.tare(id));
        let full = self.tare_full(&good);
        let mut k = it.mass_g.clamp(0, full) * 1000 / full * c.cond / 100;
        if c.cut && !black {
            k = k * d.seal.cut_pct / 100;
        }
        if c.pack == "rack" {
            let e = d.rack.empty_pct;
            k = k * (e * 100 + (100 - e) * c.juice.floor() as i64) / 10_000;
        }
        k.clamp(0, 1000)
    }

    /// What a freight pays for one of its crates, thousandths: a whole one
    /// (90 % and better) in full, two per cent less for every one below.
    pub(crate) fn tare_freight(&self, id: &str) -> i64 {
        let Ok(it) = self.econ.item(id) else { return 0 };
        let good = it.good.clone().unwrap_or_default();
        let (d, c) = (self.tdata(), self.tare(id));
        let full = self.tare_full(&good);
        let pct = (100 - (d.pay.whole - c.cond).max(0) * d.pay.per_pct).clamp(0, 100);
        let mut k = it.mass_g.clamp(0, full) * 1000 / full * pct / 100;
        if c.cut {
            k = k * d.seal.cut_pct / 100;
        }
        k.clamp(0, 1000)
    }

    /// The care that a freight of a good asks for: its id.
    pub(crate) fn tare_care(&self, good: &str) -> Option<String> {
        self.region
            .tare
            .data
            .cares
            .get(self.tare_pack(good))
            .cloned()
    }

    // ----- what hurts a container -----

    /// The condition goes down by `loss` per cent, not under `floor`.
    fn tare_worse(&mut self, id: &str, loss: i64, floor: i64, why: &str) -> i64 {
        if loss <= 0 {
            return self.tare(id).cond;
        }
        let c = self.tare_mut(id);
        let was = c.cond;
        c.cond = (c.cond - loss).max(floor.min(was));
        c.why = why.to_string();
        let now = c.cond;
        if now < was {
            self.fact(
                "tare_worse",
                json!({"item": id, "cond": now, "lost": was - now, "why": why}),
            );
        }
        now
    }

    /// A container was let go `h` metres above what it stands on.
    pub(crate) fn tare_fell(&mut self, id: &str, h: f64) {
        let Ok(it) = self.econ.item(id) else { return };
        if it.kind != ItemKind::Goods || h <= 0.02 {
            return;
        }
        let at = self.item_pos(it).unwrap_or_default();
        let v = (2.0 * pull(at) * h).sqrt();
        let d = self.tdata();
        let k = d.packs.get(&self.tare(id).pack).map_or(6.0, |p| p.hit);
        let loss = ((v - d.fall.free).max(0.0) * k).round() as i64;
        self.tare_worse(id, loss, d.fall.floor, "упал");
        if loss > 0 && self.tare(id).pack == "charge" && v > d.blast.jolt {
            self.tare_fuse(id, d.blast.fuse_s, "падение");
        }
    }

    /// A vehicle met something at `v` m/s: what stands in its cells feels it.
    pub(crate) fn tare_jolt(&mut self, car: usize, v: f64) {
        let d = self.tdata();
        if v <= d.jolt.free {
            return;
        }
        let now = self.t;
        let last = self.region.tare.jolts.get(&car).copied();
        // One crash is many pushes: only what is harder counts again.
        let had = last
            .filter(|l| now - l.0 < d.jolt.again_s)
            .map_or(0.0, |l| l.1);
        self.region.tare.jolts.insert(car, (now, had.max(v)));
        let more = v - had.max(d.jolt.free);
        if more <= 0.0 {
            return;
        }
        for id in self.fleet_cells(car).into_iter().flatten() {
            let goods = (self.econ.item(&id)).is_ok_and(|i| i.kind == ItemKind::Goods);
            if !goods {
                continue;
            }
            let pack = self.tare(&id).pack;
            let k = d.packs.get(&pack).map_or(6.0, |p| p.hit);
            let loss = (more * k).round() as i64;
            self.tare_worse(&id, loss, d.jolt.floor, "удар в машине");
            if pack == "charge" && v > d.blast.jolt {
                self.tare_fuse(&id, d.blast.fuse_s, "удар в машине");
            }
        }
        self.hand_jolt(car, more);
    }

    /// A shot or a blast on a container: true when nothing is left to do (a
    /// box of charges went off).
    pub(crate) fn tare_shot(&mut self, id: &str, dmg: i64, by: &str) -> bool {
        let goods = (self.econ.item(id)).is_ok_and(|i| i.kind == ItemKind::Goods);
        if !goods || !self.region.on {
            return false;
        }
        let why = if self.region.tare.bursts {
            "взрыв рядом"
        } else {
            "прострелен"
        };
        let now = self.tare_worse(id, dmg.max(1), 0, why);
        if self.tare(id).pack != "charge" {
            return false;
        }
        let d = self.tdata();
        if now <= 0 {
            self.tare_blast(id, by);
            return true;
        }
        if now < d.blast.at {
            self.tare_fuse(id, d.blast.fuse_s, by);
        }
        false
    }

    /// A shot on a vehicle's side where a cell is: the crate in it takes it,
    /// the charges of a network's truck too.
    pub(crate) fn tare_car_shot(&mut self, i: usize, dmg: i64, at: V3, by: &str) {
        if dmg <= 0 {
            return;
        }
        let Some(cells) = self.fleet_def(i).map(|d| d.cells.clone()) else {
            return;
        };
        let c = &self.region.fleet.cars[i];
        if c.livery == "water" {
            return;
        }
        let (l, car) = (c.to_local(at), c.id.clone());
        let near = |q: &V3| {
            (l[0] - q[0]).abs() < 0.9 && (l[1] - q[1]).abs() < 0.72 && (l[2] - q[2]).abs() < 0.62
        };
        let load = c.load.clone();
        let Some(cell) = (0..cells.len())
            .filter(|k| near(&cells[*k]))
            .min_by(|a, b| dist(cells[*a], l).total_cmp(&dist(cells[*b], l)))
        else {
            return;
        };
        if let Some(Some(id)) = self.fleet_cells(i).get(cell).cloned() {
            self.crate_hit(&id, dmg, at, by);
            return;
        }
        let good = load.get(cell).cloned().flatten().unwrap_or_default();
        if self.tare_pack(&good) != "charge" {
            return;
        }
        let n = self.region.tare.loads.entry((car, cell)).or_insert(0);
        *n += dmg;
        if *n >= 100 {
            self.net_load_lost(i, cell);
            let p = self.fleet_cell(i, cell).unwrap_or(at);
            let g = self.tare_full(&good);
            *self.region.tare.blown_g.entry(good.clone()).or_default() += g;
            self.tare_burst("", &good, g, p, by);
        }
    }

    // ----- charges -----

    /// The charges cook: they go off in `s` seconds.
    fn tare_fuse(&mut self, id: &str, s: f64, by: &str) {
        let f = &mut self.region.tare.fuses;
        if let Some(x) = f.iter_mut().find(|x| x.item == id) {
            x.left = x.left.min(s);
            return;
        }
        f.push(Fuse {
            item: id.into(),
            left: s,
            by: by.into(),
        });
        let at = self.econ.item(id).ok().and_then(|i| self.item_pos(i));
        self.fact("tare_fuse", json!({"item": id, "at": at, "s": s}));
    }

    fn tare_fuses(&mut self, dt: f64) {
        if self.region.tare.fuses.is_empty() {
            return;
        }
        let mut now = Vec::new();
        self.region.tare.fuses.retain_mut(|f| {
            f.left -= dt;
            if f.left <= 0.0 {
                now.push(f.clone());
            }
            f.left > 0.0
        });
        for f in now {
            self.tare_blast(&f.item, &f.by);
        }
    }

    /// A box of charges goes off where it stands.
    fn tare_blast(&mut self, id: &str, by: &str) {
        self.region.tare.fuses.retain(|f| f.item != id);
        let Ok(it) = self.econ.item(id).cloned() else {
            return;
        };
        let at = match it.loc {
            // In the beam: where the beam held it last is the page's to know.
            Loc::Beam => self.person_at().map(|e| mad(e, self.tare_up(e), -0.4)),
            _ => self.item_pos(&it),
        };
        let Some(at) = at else {
            // In a store or a loader's hands it is safe.
            return;
        };
        let good = it.good.clone().unwrap_or_default();
        self.impact_forget(id);
        self.move_item(id, Loc::Gone);
        if let Some(x) = self.econ.item_mut(id) {
            x.mass_g = 0;
        }
        *self.region.tare.blown_g.entry(good.clone()).or_default() += it.mass_g;
        self.region.tare.list.remove(id);
        self.tare_burst(id, &good, it.mass_g, at, by);
        self.trade_crate_lost(it.contract.as_deref(), "груз взорвался");
        if by == "player"
            && let Some(n) = it.owner.strip_prefix("n:")
        {
            let org = self.org_of_owner(n);
            self.law_crime("damage", &org, at, "взорван чужой груз");
        }
    }

    fn tare_up(&self, p: V3) -> V3 {
        if pull(p) < 5.0 {
            norm(sub(p, MOON_CENTER))
        } else {
            self.surface_under(p, 0.1).up
        }
    }

    /// The blast itself: the player, vehicles, squads, the crates beside it.
    fn tare_burst(&mut self, id: &str, good: &str, g: i64, at: V3, by: &str) {
        let b = self.tdata().blast.clone();
        self.fact(
            "tare_blast",
            json!({"item": id, "good": good, "lost_g": g, "at": at, "r": b.r, "by": by}),
        );
        let part = |d: f64| ((1.0 - d / b.r).max(0.0) * 1.35).min(1.0);
        // A wall between takes it all.
        let clear = |w: &World, to: V3| {
            let v = sub(to, at);
            let l = len(v);
            l < 1.2
                || w.wall_ray(mad(at, norm(v), 0.75), norm(v), l - 0.95)
                    .is_none()
        };
        let up = self.tare_up(at);
        for i in 0..self.region.fleet.cars.len() {
            let c = &self.region.fleet.cars[i];
            if c.hidden || c.wreck || dist(c.pos, at) > b.r + 5.0 {
                continue;
            }
            let Some(d) = self.fleet_def(i) else { continue };
            let l = c.to_local(at);
            let q = [
                l[0].clamp(-d.wid * 0.5, d.wid * 0.5),
                l[1].clamp(0.2, d.hei),
                l[2].clamp(-d.len * 0.5, d.len * 0.5),
            ];
            let k = part(dist(l, q));
            let p = c.to_system(q);
            let name = format!("car:{}", c.id);
            if k > 0.0 && clear(self, mad(p, up, 0.3)) {
                self.region_hit(&name, (b.car as f64 * k) as i64, p, by);
            }
        }
        self.squads_blast(at, b.r, b.squad, by);
        self.folk_blast(at, b.r, b.squad, by, "взрывом");
        if self.region.person.mode != 2
            && let Some(e) = self.person_at()
        {
            let chest = mad(e, up, -0.6);
            let k = part(dist(chest, at));
            if k > 0.0 && clear(self, chest) {
                self.hurt_player("взрыв зарядов", (b.player as f64 * k) as i64, at);
            }
        }
        let near: Vec<(String, f64, V3)> = self
            .econ
            .items
            .iter()
            .filter(|i| i.kind == ItemKind::Goods && i.id != id)
            .filter_map(|i| {
                let p = self.item_pos(i)?;
                let d = (dist(p, at) - 0.6).max(0.0);
                (d < b.r * 0.7).then(|| (i.id.clone(), d, p))
            })
            .collect();
        for (x, d, p) in near {
            let dmg = (b.crate_hit as f64 * part(d)) as i64;
            if self.tare(&x).pack == "charge" {
                if dmg >= 20 {
                    self.tare_worse(&x, dmg, 1, "взрыв рядом");
                    self.tare_fuse(&x, b.chain_s, by);
                }
            } else if dmg > 0 {
                self.region.tare.bursts = true;
                self.crate_hit(&x, dmg, p, by);
                self.region.tare.bursts = false;
            }
        }
        self.startle(at);
    }

    // ----- the clock -----

    pub(crate) fn tare_tick(&mut self, dt: f64) {
        self.tare_fuses(dt);
        self.hand_tick(dt);
        let t = &mut self.region.tare;
        t.acc += dt;
        if t.acc < 0.5 {
            return;
        }
        let step = std::mem::take(&mut t.acc);
        if !self.region.tare.placed {
            self.tare_yards();
        }
        let list: Vec<(String, Loc, String)> = self
            .econ
            .items
            .iter()
            .filter(|i| i.kind == ItemKind::Goods && i.loc != Loc::Gone)
            .map(|i| {
                (
                    i.id.clone(),
                    i.loc.clone(),
                    i.good.clone().unwrap_or_default(),
                )
            })
            .collect();
        self.region
            .tare
            .list
            .retain(|id, _| list.iter().any(|x| x.0 == *id));
        for (id, loc, good) in list {
            if self.region.tare.list.get(&id).is_some_and(|c| c.open) {
                self.tare_keeps(&id, &loc);
            }
            if self.tare_pack(&good) == "cold" {
                self.tare_cold(&id, &loc, step);
            }
        }
    }

    /// An open door shuts when the container is moved or its vehicle goes.
    fn tare_keeps(&mut self, id: &str, loc: &Loc) {
        let c = self.tare(id);
        let rides = match loc {
            Loc::Car { car, .. } => self
                .fleet_index(car)
                .is_some_and(|i| len(self.region.fleet.cars[i].vel) > 1.2),
            _ => false,
        };
        if c.at.as_ref() != Some(loc) || rides {
            self.tare_mut(id).open = false;
            self.fact("tare_shut", json!({"item": id, "by": "move"}));
        }
    }

    /// Is a thermal container fed from outside here?
    fn tare_fed(&self, loc: &Loc) -> bool {
        let d = &self.region.tare.data.cold;
        match loc {
            Loc::Cell { .. } | Loc::Storage { .. } | Loc::ShipStorage => true,
            Loc::Car { car, .. } => self.fleet_index(car).is_some_and(|i| {
                let c = &self.region.fleet.cars[i];
                d.cars.contains(&c.kind) && c.energy > 0.0
            }),
            Loc::Place { pos, .. } => self.net_plate_near(*pos, d.plate_m),
            _ => false,
        }
    }

    fn tare_cold(&mut self, id: &str, loc: &Loc, dt: f64) {
        let d = self.tdata().cold.clone();
        let fed = self.tare_fed(loc);
        let c = self.tare_mut(id);
        let drain = if c.open { d.open_k } else { 1.0 };
        if c.fed && !fed {
            c.why.clear();
        }
        c.fed = fed;
        if fed && !c.open {
            c.power = (c.power + dt * d.charge_k).min(d.battery_s);
        } else {
            c.power = (c.power - dt * drain).max(0.0);
        }
        // Tenths of a degree: whole ones, the rest waits in `heat`.
        let cools = fed || c.power > 0.0;
        c.heat += if cools {
            -dt / d.down_s.max(0.01)
        } else {
            dt * if c.open { 2.0 } else { 1.0 } / d.up_s.max(0.01)
        };
        let n = c.heat.trunc();
        c.heat -= n;
        c.temp = (c.temp + n as i64).clamp(d.set, d.room);
        if (c.temp <= d.set && c.heat < 0.0) || (c.temp >= d.room && c.heat > 0.0) {
            c.heat = 0.0;
        }
        if c.temp <= d.warm {
            c.warmth = 0.0;
            return;
        }
        c.warmth += dt;
        let every = if c.temp > d.hot { d.hot_s } else { d.warm_s };
        let mut loss = 0;
        while c.warmth >= every {
            c.warmth -= every;
            loss += 1;
        }
        if loss > 0 && c.cond > d.floor {
            self.tare_worse(id, loss, d.floor, "согрелся");
        }
    }

    /// Containers that stand in the yards from the start.
    fn tare_yards(&mut self) {
        self.region.tare.placed = true;
        for y in self.tdata().yard.clone() {
            let Some(p) = self.places.get(&y.place).map(|p| p.frame.to_system(y.pos)) else {
                continue;
            };
            let s = self.surface_under(p, 1.0);
            let loc = Loc::Place {
                place: y.place.clone(),
                pos: mad(s.pos, s.up, SCU * 0.5),
            };
            self.trade_crate_yard(&y.good, &y.owner, loc);
        }
    }

    // ----- a store takes a container in -----

    /// The thousandths of a unit that a container still holds; what makes no
    /// whole one is swept up.
    pub(crate) fn tare_into_store(&mut self, id: &str) -> i64 {
        let Ok(it) = self.econ.item(id) else { return 0 };
        let good = it.good.clone().unwrap_or_default();
        let (g, full) = (it.mass_g, self.tare_full(&good));
        let per = full / 1000;
        let n = (g / per).clamp(0, 1000);
        let rest = g - n * per;
        if rest > 0 {
            *self.region.tare.swept_g.entry(good.clone()).or_default() += rest;
            self.fact("tare_swept", json!({"item": id, "good": good, "g": rest}));
        }
        self.region.tare.list.remove(id);
        self.region.tare.fuses.retain(|f| f.item != id);
        n
    }

    // ----- the hands -----

    /// The container of an action: in reach, standing, nobody's hands on it.
    fn tare_of(&self, a: &Value) -> Res<(Item, V3, V3)> {
        let p = self.actor_pos(a)?;
        let id = a["item"].as_str().ok_or("нет item")?;
        let it = self.econ.item(id)?.clone();
        if it.kind != ItemKind::Goods {
            return Err("это не открывается".into());
        }
        let at = self.item_pos(&it).ok_or("контейнера здесь нет")?;
        let d = self.tdata();
        let far = dist(at, p) - d.half;
        if far > d.reach {
            return Err(format!("далеко: {far:.1} м, нужно {} м", d.reach));
        }
        if let Loc::Car { car, .. } = &it.loc
            && let Some(i) = self.fleet_index(car)
        {
            let c = &self.region.fleet.cars[i];
            if len(c.vel) > 0.6 {
                return Err("машина на ходу".into());
            }
            if c.livery == "water" {
                return Err("вода в цистерне: кран у водозавода".into());
            }
        }
        if self.trade_holds(id) {
            return Err("его держит погрузчик".into());
        }
        Ok((it, at, p))
    }

    /// Which side of a container looks at a point: 0 its +z, 1 +x, 2 −z, 3 −x.
    fn tare_side(&self, it: &Item, at: V3, p: V3) -> usize {
        let v = sub(p, at);
        let l = match &it.loc {
            Loc::Car { car, .. } => match self.fleet_index(car) {
                Some(i) => self.region.fleet.cars[i].q.0.unrotate(v),
                None => v,
            },
            Loc::Cell { .. } => self.ship.q.unrotate(v),
            Loc::Place { place, .. } => match self.places.get(place) {
                Some(pl) => pl.frame.dir_to_local(v),
                None => self.region.geo.frame.dir_to_local(v),
            },
            _ => v,
        };
        match (l[0].abs() > l[2].abs(), l[0] > 0.0, l[2] > 0.0) {
            (false, _, true) => 0,
            (true, true, _) => 1,
            (false, _, false) => 2,
            (true, false, _) => 3,
        }
    }

    /// Somebody else's goods were touched: a theft, once for a container.
    fn tare_theft(&mut self, it: &Item, at: V3, how: &str) {
        let Some(node) = it.owner.strip_prefix("n:") else {
            return;
        };
        let org = self.org_of_owner(node);
        if std::mem::replace(&mut self.tare_mut(&it.id).noted, true) {
            return;
        }
        self.trade_note(&it.id);
        self.law_crime("theft", &org, at, how);
    }

    /// `tare_open {item}`: the door on the side that the hand is at.
    fn a_tare_open(&mut self, a: &Value) -> Res<Value> {
        let (it, at, p) = self.tare_of(a)?;
        let c = self.tare(&it.id);
        let d = self.tdata();
        let pack = d.packs.get(&c.pack).cloned().unwrap_or_default();
        if pack.open_s <= 0.0 {
            return Err(if c.pack == "bin" {
                "он открыт сверху"
            } else {
                "у бака кран, а не дверца"
            }
            .into());
        }
        if c.open {
            return Err("уже открыт".into());
        }
        let cuts = c.pack == "sealed" && !c.cut;
        let side = self.tare_side(&it, at, p);
        let x = self.tare_mut(&it.id);
        x.open = true;
        x.side = side;
        x.at = Some(it.loc.clone());
        x.cut |= cuts;
        self.fact(
            "tare_open",
            json!({"item": it.id, "side": side, "cut": cuts, "seal": cuts.then(|| seal_no(&it.id)), "at": at}),
        );
        if cuts {
            self.tare_theft(&it, at, "сорвана пломба на чужом кейсе");
        }
        Ok(json!({"item": it.id, "side": side, "cut": cuts}))
    }

    /// `tare_shut {item}`.
    fn a_tare_shut(&mut self, a: &Value) -> Res<Value> {
        let (it, ..) = self.tare_of(a)?;
        if !self.tare(&it.id).open {
            return Err("уже закрыт".into());
        }
        self.tare_mut(&it.id).open = false;
        self.fact("tare_shut", json!({"item": it.id, "by": "hand"}));
        Ok(json!({"item": it.id}))
    }

    /// The next thing out of a container of a good: its kind and passport.
    fn tare_next(&self, it: &Item) -> Option<(String, Value)> {
        let good = it.good.clone()?;
        let d = self.tdata();
        let x = d.inside.get(&good)?;
        self.thing_def(&x.thing)?;
        let c = self.tare(&it.id);
        let n = hash3(0x7A2E, seal_no(&it.id), 0, 5); // one crate, one sort of piece
        let foreign = it.owner.strip_prefix("n:");
        let mut e = json!({"g": x.g, "quality": c.cond * 10, "charge": 100});
        if let Some(name) = &x.name {
            e["name"] = json!(name);
        }
        if matches!(x.thing.as_str(), "ingot" | "chunk" | "crystal") {
            e["good"] = json!(good);
        }
        // What came out of a store is known: the scales and the bench of a
        // master do not take it for the player's own work.
        let mut m = json!({"from": "crate", "by": "склад"});
        let f = self.fdata();
        let pick = (!x.of.is_empty()).then(|| x.of[(n % x.of.len() as u64) as usize].clone());
        if let Some(id) = pick {
            let q = (300 + (n >> 8) % 250) as i64 * c.cond / 100;
            if let Some(p) = f.parts.get(&id) {
                (m["type"], m["part"], m["q"]) = (json!("part"), json!(id), json!(q));
                (e["name"], e["g"]) = (json!(p.name), json!(p.g));
            } else if let Some(p) = f.modules.get(&id) {
                (m["type"], m["module"], m["q"]) = (json!("module"), json!(id), json!(q));
                e["name"] = json!(p.name);
            }
            e["quality"] = json!(q);
        }
        e["module"] = m;
        if let Some(o) = foreign {
            e["owner"] = json!(self.org_of_owner(o));
            e["stolen"] = json!(true);
        }
        Some((x.thing.clone(), e))
    }

    /// `tare_take {item}`: one thing out of an open container into the hand.
    fn a_tare_take(&mut self, a: &Value) -> Res<Value> {
        let (it, at, _) = self.tare_of(a)?;
        let c = self.tare(&it.id);
        if !c.open && c.pack != "bin" {
            return Err("сначала откройте".into());
        }
        if c.pack == "bin" && !matches!(it.loc, Loc::Place { .. }) {
            return Err("через борт не достать: поставьте бункер на землю".into());
        }
        let (kind, e) = self.tare_next(&it).ok_or("здесь нечего взять руками")?;
        let g = e["g"].as_i64().unwrap_or(1);
        if it.mass_g < g {
            return Err("пусто".into());
        }
        if let Some(h) = self.thing_in_hand()
            && self.stow_place(&h).is_none()
        {
            return Err("руки заняты: положите то, что несёте (X)".into());
        }
        let id = self.thing_make(&kind, e, TLoc::Gone);
        if id.is_empty() {
            return Err("здесь нечего взять руками".into());
        }
        if let Err(why) = self.thing_to_hand(&id) {
            self.region.person.things.retain(|t| t.id != id);
            return Err(why);
        }
        if let Some(x) = self.econ.item_mut(&it.id) {
            x.mass_g -= g;
        }
        self.tare_mut(&it.id).taken += g;
        self.fact(
            "tare_take",
            json!({"item": it.id, "thing": id, "kind": kind, "g": g, "left_g": it.mass_g - g}),
        );
        let good = it.good.clone().unwrap_or_default();
        let name = self.region.data.goods.get(&good).map(|x| x.short.clone());
        let how = format!("взято из чужого груза: {}", name.unwrap_or_default());
        self.tare_theft(&it, at, &how);
        Ok(json!({"item": it.id, "thing": id, "g": g, "left_g": it.mass_g - g}))
    }

    /// `tare_put {item, thing?}`: what came out of such a container goes back.
    fn a_tare_put(&mut self, a: &Value) -> Res<Value> {
        let (it, ..) = self.tare_of(a)?;
        let c = self.tare(&it.id);
        if !c.open && c.pack != "bin" {
            return Err("сначала откройте".into());
        }
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let good = it.good.clone().unwrap_or_default();
        if !self.tare_fits(&good, &t) {
            return Err("сюда кладут только то, что здесь лежало".into());
        }
        let g = t.g();
        if it.mass_g + g > self.tare_full(&good) {
            return Err("больше не войдёт".into());
        }
        self.thing_gone(&t.id, "назад в контейнер");
        if let Some(x) = self.econ.item_mut(&it.id) {
            x.mass_g += g;
        }
        self.tare_mut(&it.id).taken -= g;
        Ok(json!({"item": it.id, "g": g, "left_g": it.mass_g + g}))
    }

    /// Did this thing come out of a container of this good?
    fn tare_fits(&self, good: &str, t: &Thing) -> bool {
        let d = &self.region.tare.data;
        let from = t.module.as_ref().is_some_and(|m| m["from"] == "crate");
        let same = t.good.as_deref().is_none_or(|g| g == good);
        from && same
            && d.inside
                .get(good)
                .is_some_and(|x| x.thing == t.kind && x.name.as_ref().is_none_or(|n| *n == t.name))
    }

    /// `tare_fill {item, thing?}`: a bottle or a canister under the tap of a
    /// tank, for as long as it is held.
    fn a_tare_fill(&mut self, a: &Value) -> Res<Value> {
        let (it, at, _) = self.tare_of(a)?;
        if self.tare(&it.id).pack != "tank" {
            return Err("крана здесь нет".into());
        }
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let max = self.thing_def(&t.kind).map_or(0, |d| d.ml);
        if max <= 0 {
            return Err("сюда воду не нальёшь".into());
        }
        if t.ml >= max {
            return Err("полная".into());
        }
        if it.mass_g <= 0 {
            return Err("бак пуст".into());
        }
        let ml = self.tare_run(max).min(max - t.ml).min(it.mass_g).max(1);
        if let Some(x) = self.econ.item_mut(&it.id) {
            x.mass_g -= ml;
        }
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.ml += ml;
        }
        let c = self.tare_mut(&it.id);
        c.taken += ml;
        let taken = c.taken;
        let full = t.ml + ml >= max;
        if full {
            self.fact("filled", json!({"thing": t.id, "tank": it.id, "ml": max}));
        }
        // A mouthful of the council's water is everybody's.
        let free = if it.contract.as_deref() == Some("council") {
            self.tdata().tap.free_ml
        } else {
            0
        };
        if taken > free {
            self.tare_theft(&it, at, "слита чужая вода");
        }
        Ok(
            json!({"thing": t.id, "ml": t.ml + ml, "max": max, "full": full, "left_g": it.mass_g - ml}),
        )
    }

    /// How much runs since the last call of a held tap, millilitres.
    fn tare_run(&mut self, max: i64) -> i64 {
        let d = self.tdata();
        let run = (self.t - self.region.tare.ran_t).clamp(0.05, 0.5);
        self.region.tare.ran_t = self.t;
        let v = if max >= 5000 {
            d.tap.big_ml_s
        } else {
            d.tap.ml_s
        };
        (v * run) as i64
    }

    /// `tare_charge {item, car? | gun?}`: a rack feeds the vehicle beside it
    /// or gives the carbine a fresh battery.
    fn a_tare_charge(&mut self, a: &Value) -> Res<Value> {
        let (it, at, _) = self.tare_of(a)?;
        let c = self.tare(&it.id);
        if c.pack != "rack" {
            return Err("это не батареи".into());
        }
        let d = self.tdata();
        if c.juice < 0.5 {
            return Err("стойка разряжена".into());
        }
        let mut used = d.rack.gun;
        let out = if a["gun"].as_bool() == Some(true) {
            if !c.open {
                return Err("сначала откройте".into());
            }
            let gun = self.forge_gun("carbine");
            if gun.thing.is_empty() {
                return Err("карабина с вами нет".into());
            }
            if self.fight.fighter.battery >= gun.battery {
                return Err("батарея карабина полна".into());
            }
            self.fight.fighter.battery = gun.battery;
            self.fact("tare_gun", json!({"item": it.id, "battery": gun.battery}));
            json!({"item": it.id, "battery": gun.battery})
        } else {
            let i = self
                .tare_car_near(&it, at)
                .ok_or("рядом нет машины, которой нужен заряд")?;
            let run = (self.t - self.region.tare.ran_t).clamp(0.05, 0.5);
            self.region.tare.ran_t = self.t;
            let k = d.rack.rack_per_energy.max(1e-6);
            let c2 = &mut self.region.fleet.cars[i];
            let more = (d.rack.energy_s * run)
                .min(100.0 - c2.energy)
                .min(c.juice / k);
            c2.energy += more;
            used = more * k;
            let (car, energy) = (c2.id.clone(), c2.energy);
            if energy >= 100.0 {
                self.fact("tare_charged", json!({"item": it.id, "car": car}));
            }
            json!({"item": it.id, "car": car, "energy": energy})
        };
        let c = self.tare_mut(&it.id);
        c.juice = (c.juice - used).max(0.0);
        let mut out = out;
        out["juice"] = json!(c.juice);
        self.tare_theft(&it, at, "взят заряд чужой стойки");
        Ok(out)
    }

    /// The vehicle beside a rack that is not full: the player's, or any that
    /// is not locked.
    fn tare_car_near(&self, it: &Item, at: V3) -> Option<usize> {
        let m = self.region.tare.data.rack.car_m;
        let rides = match &it.loc {
            Loc::Car { car, .. } => self.fleet_index(car),
            _ => None,
        };
        let need = |i: usize| {
            let c = &self.region.fleet.cars[i];
            !c.hidden && !c.wreck && c.energy < 99.5 && c.go.is_none()
        };
        if let Some(i) = rides.filter(|i| need(*i)) {
            return Some(i);
        }
        (0..self.region.fleet.cars.len())
            .filter(|i| need(*i) && Some(*i) != rides)
            .map(|i| (dist(self.region.fleet.cars[i].pos, at), i))
            .filter(|x| x.0 < m)
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1)
    }

    pub(crate) fn tare_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "tare_open" => self.a_tare_open(a),
            "tare_shut" => self.a_tare_shut(a),
            "tare_take" => self.a_tare_take(a),
            "tare_put" => self.a_tare_put(a),
            "tare_fill" => self.a_tare_fill(a),
            "tare_charge" => self.a_tare_charge(a),
            _ => return self.hand_act(kind, a),
        })
    }

    // ----- the page's side -----

    /// Everything about the containers near the eyes and the player's own.
    pub(crate) fn tare_json(&self) -> Value {
        let d = self.tdata();
        let eye = self.person_at();
        let mut list = Map::new();
        for it in &self.econ.items {
            if it.kind != ItemKind::Goods || matches!(it.loc, Loc::Gone) {
                continue;
            }
            let at = self.item_pos(it);
            let ours = it.owner == "player" || it.contract.is_some();
            let near = match (at, eye) {
                (Some(p), Some(e)) => dist(p, e) < 120.0,
                _ => true,
            };
            if !near && !ours {
                continue;
            }
            let good = it.good.clone().unwrap_or_default();
            let c = self.tare(&it.id);
            let one = d.inside.get(&good).map_or(0, |x| x.g);
            let fuse = self.region.tare.fuses.iter().find(|f| f.item == it.id);
            let mut v = json!({
                "pack": c.pack, "good": good, "cond": c.cond, "g": it.mass_g,
                "full_g": self.tare_full(&good), "n": if one > 0 { it.mass_g / one } else { 0 },
                "open": c.open, "side": c.side, "why": c.why,
                "share": self.tare_share(&it.id, false),
                "mine": it.owner == "player",
                "owner": it.owner.strip_prefix("n:").map(|n| self.org_of_owner(n)),
            });
            match c.pack.as_str() {
                "cold" => {
                    v["temp"] = json!(c.temp);
                    v["power_s"] = json!(c.power.round());
                    v["fed"] = json!(c.fed);
                }
                "sealed" => {
                    v["seal"] = json!(seal_no(&it.id));
                    v["cut"] = json!(c.cut);
                }
                "rack" => {
                    v["juice"] = json!(c.juice.round());
                    let car = at.and_then(|p| self.tare_car_near(it, p));
                    v["car"] = json!(car.map(|i| self.region.fleet.cars[i].id.clone()));
                }
                "charge" => v["fuse"] = json!(fuse.map(|f| f.left)),
                _ => {}
            }
            // The next piece, for the row on the shelf that a hand takes from.
            if (c.open || c.pack == "bin")
                && matches!((at, eye), (Some(p), Some(e)) if dist(p, e) < 9.0)
                && let Some((kind, e)) = self.tare_next(it)
            {
                v["next"] = self.thing_preview(&kind, &e);
            }
            list.insert(it.id.clone(), v);
        }
        json!({"list": list, "hand": self.hand_json()})
    }

    // ----- the debugger's starts -----

    /// A crate of a good that belongs to the player.
    pub(crate) fn tare_own(&mut self, good: &str, loc: Loc) -> String {
        let id = self.trade_crate_yard(good, "player", loc);
        if let Some(i) = self.econ.item_mut(&id) {
            i.contract = None;
        }
        id
    }

    /// `cargo`: `yard` (a row of every container by the hub's docks), `truck`
    /// (they stand in a truck in the dock), `warm` (a thermal container that
    /// has been without power), `charge` (a box of charges, a truck and a
    /// carbine), `hand` (a canister, a thermal bag, a hard case and a tank),
    /// `seal` (nothing new: the containers of the hub's wholesale by the docks).
    pub(crate) fn tare_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "cargo" {
            return None;
        }
        Some(self.tare_start(stage))
    }

    fn tare_start(&mut self, stage: &str) -> Res<Value> {
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < 1500 {
            self.pay("contracts", "player", 1500 - have, "отладчик: деньги")?;
        }
        let frame = self
            .places
            .get("hub")
            .ok_or("нет «Перевала»")?
            .frame
            .clone();
        let stand = |w: &World, x: f64, z: f64| {
            let s = w.surface_under(frame.to_system([x, 0.6, z]), 0.8);
            Loc::Place {
                place: "hub".into(),
                pos: mad(s.pos, s.up, SCU * 0.5),
            }
        };
        // What a start before left here goes away with it.
        let old = std::mem::take(&mut self.region.tare.hand.props);
        for id in old {
            if self.econ.item(&id).is_ok() {
                self.move_item(&id, Loc::Gone);
            } else {
                self.region.person.things.retain(|t| t.id != id);
            }
        }
        // The carbine: to shoot a box of charges, to fill up at a rack.
        if matches!(stage, "yard" | "charge") {
            if self.forge_gun_thing("carbine").is_none() {
                let id = self.thing_make("carbine", Value::Null, TLoc::Sling);
                self.region.tare.hand.props.push(id);
            }
            let full = self.forge_gun("carbine").battery;
            self.fight.fighter.battery = if stage == "yard" { full / 3 } else { full };
        }
        let mut made = Vec::new();
        const ROW: [&str; 7] = [
            "metal", "ore_cu", "water", "food", "modules", "cells", "ammo",
        ];
        let (x0, z0) = hand::ROW_AT;
        match stage {
            "yard" => {
                for (k, g) in ROW.iter().enumerate() {
                    let loc = stand(self, x0 + k as f64 * 2.3, z0);
                    made.push(self.tare_own(g, loc));
                }
            }
            "truck" => {
                let i = self.trade_stand("v_truck2", "hub", "dock_1")?;
                self.region.fleet.cars[i].energy = 62.0; // something for the rack to do
                for id in self.fleet_cells(i).into_iter().flatten() {
                    self.move_item(&id, Loc::Gone);
                }
                for (cell, g) in ["food", "modules", "ammo", "cells"].iter().enumerate() {
                    let loc = Loc::Car {
                        car: "v_truck2".into(),
                        cell,
                    };
                    made.push(self.tare_own(g, loc));
                }
            }
            "warm" => {
                let loc = stand(self, x0 + 6.9, z0);
                let id = self.tare_own("meds", loc);
                let c = self.tare_mut(&id);
                c.power = 0.0;
                c.temp = 124;
                c.fed = false;
                c.cond = 71;
                c.why = "согрелся".into();
                made.push(id);
                let loc = stand(self, x0 + 4.6, z0);
                made.push(self.tare_own("food", loc));
            }
            "charge" => {
                let loc = stand(self, x0 + 6.9, z0);
                made.push(self.tare_own("ammo", loc));
                let loc = stand(self, x0 + 9.4, z0);
                made.push(self.tare_own("metal", loc));
            }
            "hand" => {
                let loc = stand(self, x0 + 4.6, z0);
                made.push(self.tare_own("water", loc));
                let loc = stand(self, x0 + 6.9, z0);
                made.push(self.tare_own("modules", loc));
                let loc = stand(self, x0 + 9.2, z0);
                made.push(self.tare_own("meds", loc));
                for (k, kind) in ["canister", "coolbag", "hardcase"].iter().enumerate() {
                    let s = self.surface_under(
                        frame.to_system([x0 + 4.6 + k as f64 * 2.3, 0.6, z0 + 1.5]),
                        0.8,
                    );
                    let e = if *kind == "canister" {
                        json!({"ml": 0})
                    } else {
                        Value::Null
                    };
                    let id = self.thing_make(
                        kind,
                        e,
                        TLoc::World {
                            pos: s.pos,
                            yaw: 0.0,
                        },
                    );
                    made.push(id);
                }
            }
            "seal" => {}
            _ => return Err(format!("нет начала cargo · {stage}")),
        }
        self.region.tare.hand.props.extend(made.clone());
        let at = frame.to_system([x0 + 6.9, 0.0, z0 + 3.4]);
        Ok(json!({"items": made, "at": at, "row": [x0, z0]}))
    }
}
