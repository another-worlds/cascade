//! The big bench of the works «Север»: weapons and modules made of parts,
//! the shooting range, the test stand and what is fitted where; deep repair
//! is in [`repair`]. The data is `data/mvp-forge.json`.
//!
//! An order goes through three phases. `load`: the parts are chosen and the
//! ready ones are paid for; the player puts the material into the machine by
//! hand (an ingot is a thing with its own quality, vein and maker). `build`:
//! the machine makes its parts one after another and they come out on the
//! tray; the hands lead each to its seat (4 cm, 20 degrees), then a latch, a
//! screw or a quarter turn holds it. `ready`: the thing lies on the bench
//! with its passport. The arm finishes the work for a fee, without the share
//! of quality that good hands add.
//!
//! Mass is whole grams all the way: material in = parts out + chips, and the
//! chips go back to the works' stock. A result is worth 1 + A(q − 500)/500 of
//! its numbers; the shop's quality is 500, so nothing here is random.
pub mod data;
pub mod range;
pub mod repair;
#[cfg(test)]
mod tests;

use super::super::World;
use super::super::economy::Res;
use super::super::fight::{CARBINE_DMG, CARBINE_RANGE, SHOT_HEARD};
use super::super::math::{V3, cross, dist, len, mad, norm};
use super::super::noise::{hash3, unit};
use super::person::{MOUNTS, TLoc, Thing};
use super::{Region, local3};
use data::ForgeData;
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::Arc;

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &[
    "start", "make", "build", "range", "stand", "pistol", "truck", "garage", "fit", "ship",
    "broken",
];
/// The quality of everything a shop sells.
pub const SHOP_Q: i64 = 500;

/// Material that an order needs in the machine.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Need {
    pub good: String,
    pub name: String,
    /// Grams, whole pieces.
    pub g: i64,
    /// Enough to begin: a player's own ingot is lighter than a shop's.
    pub least: i64,
    pub have: i64,
    /// Quality × grams of what is in.
    pub qg: i64,
    /// Grams of the player's own making.
    pub own: i64,
    pub vein: String,
}

/// A part of the order.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Part {
    pub id: String,
    pub slot: String,
    /// `wait` (in the machine's queue), `making`, `tray`, `placed`, `fixed`.
    pub state: String,
    pub q: i64,
    pub own: bool,
    pub t0: f64,
    pub t1: f64,
    /// Fasteners done and needed.
    pub fixed: usize,
    pub fix: usize,
    /// How exactly the hands led it (0…1) and how many fine fasteners.
    pub lead: f64,
    pub fine: usize,
    /// It does not work. The page is not told: the two gauges say it.
    #[serde(skip)]
    pub dead: bool,
    /// Whose it is when it is not the weapon owner's (gunkit.rs, `mark`).
    #[serde(skip)]
    pub from: Value,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Order {
    /// `carbine`, `pistol`, a module's id, or a part's id.
    pub recipe: String,
    /// `weapon`, `module`, `part` or `service` (a weapon opened on the bench).
    pub kind: String,
    pub name: String,
    pub phase: String,
    pub parts: Vec<Part>,
    pub need: Vec<Need>,
    pub t0: f64,
    pub t1: f64,
    pub paid: i64,
    /// The arm works: when it makes its next step.
    pub arm: Option<f64>,
    /// The result, or the weapon in service.
    pub thing: Option<String>,
    pub job: Option<String>,
    /// Grams of the works' material handed out free for their own job.
    pub given: BTreeMap<String, i64>,
}

/// A thing on the test stand.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Stand {
    pub thing: String,
    pub name: String,
    pub t0: f64,
    pub t1: f64,
    pub done: bool,
    /// {what, name, unit, factory, value, measured, best}
    pub rows: Vec<Value>,
}

/// The series on one target of the range.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Range {
    pub target: String,
    /// {y, z (metres from the middle), r, ring, t}
    pub shots: Vec<Value>,
    pub fired: usize,
    pub hits: usize,
    pub group_cm: f64,
    pub weapon: String,
    pub last_t: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Forge {
    pub data: Arc<ForgeData>,
    pub order: Option<Order>,
    /// Grams taken from the stock above its whole thousandths, by good.
    pub owe: BTreeMap<String, i64>,
    pub stand: Option<Stand>,
    /// The last series, and the last one of every other target.
    pub range: Range,
    pub faces: BTreeMap<String, Range>,
    pub repairs: Vec<repair::Repair>,
    pub kits: BTreeMap<String, i64>,
    pub jobs: Vec<repair::Job>,
    /// What the fitted modules change: target → what → a factor.
    pub bonus: BTreeMap<String, BTreeMap<String, f64>>,
    /// The pistol's own battery (the carbine's is the fighter's, the others'
    /// are in `region/arms.rs`).
    pub pistol: i64,
    pub next: u64,
    seen: usize,
}

impl Forge {
    pub fn new(_seed: u64, _r: &Region, _places: &super::super::places::Places) -> Forge {
        let data = Arc::new(ForgeData::load());
        let jobs = data
            .jobs
            .iter()
            .map(|j| repair::Job {
                id: j.id.clone(),
                status: "open".into(),
                ..repair::Job::default()
            })
            .collect();
        Forge {
            data,
            jobs,
            pistol: 20,
            ..Forge::default()
        }
    }
}

/// The part's own data for the page (`region().forge`), with the mechanisms
/// of the units (`nodes`).
pub fn fixed() -> Value {
    let mut v: Value = serde_json::from_str(data::FORGE_JSON).unwrap_or(Value::Null);
    v["nodes"] = super::nodes::fixed();
    v
}

/// The numbers of a player's weapon now.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Gun {
    pub kind: String,
    /// The thing's id; empty for the numbers of a factory one.
    pub thing: String,
    pub range: f64,
    pub every: f64,
    pub cost: i64,
    pub battery: i64,
    pub damage: i64,
    pub heard: f64,
    pub reload: f64,
    /// Milliradians round the aim.
    pub spread: f64,
    pub draw: f64,
    pub zoom: f64,
    /// A charged shot: seconds of holding (0 when there is none).
    pub hold: f64,
    pub charge_dmg: i64,
    pub charge_cost: i64,
    /// It fires only charged.
    pub must: bool,
    /// Needles of one shot, and how wide they fan (milliradians).
    pub pellets: i64,
    pub cone: f64,
    /// Full damage up to here, then less and less to nothing at the range;
    /// 0: full up to the range.
    pub fall: f64,
    /// It fires on while the button is held.
    pub auto: bool,
    /// The heat of a shot, what cools away in a second, the wait when too hot.
    pub heat: f64,
    pub cool: f64,
    pub hot: f64,
    /// Milliradians that a shot throws the muzzle up by.
    pub climb: f64,
    /// Its action is worked by hand after every shot.
    pub pump: bool,
}

impl Gun {
    /// Units that one shot takes, and what a bolt of it does.
    pub fn shot(&self, charged: bool) -> (i64, i64) {
        if charged {
            (self.charge_cost, self.charge_dmg)
        } else {
            (self.cost, self.damage)
        }
    }
    /// The damage of a bolt that flew `t` metres.
    pub fn hurts(&self, dmg: i64, t: f64) -> i64 {
        if self.fall <= 0.0 {
            return World::bolt_dmg(dmg, self.range, t);
        }
        let k = 1.0 - (t - self.fall) / (self.range - self.fall).max(1.0);
        ((dmg as f64 * k.clamp(0.0, 1.0)).round() as i64).max(1)
    }
}

/// A share of quality above the shop's: −1…1.
fn k_of(q: i64) -> f64 {
    (q.clamp(0, 1000) - SHOP_Q) as f64 / SHOP_Q as f64
}

/// The numbers that a weapon's parts give: {slot: {id, q}}.
pub fn numbers(d: &ForgeData, kind: &str, parts: &Value) -> BTreeMap<String, f64> {
    let Some(w) = d.weapons.get(kind) else {
        return BTreeMap::new();
    };
    let mut n = w.base.clone();
    let mut mul: Vec<(String, f64)> = Vec::new();
    for s in &w.slots {
        let p = &parts[s.slot.as_str()];
        let id = match p["id"].as_str() {
            Some(id) => Some(id),
            // Without a passport it is a factory weapon.
            None if !parts.is_object() => w.factory.get(&s.slot).map(String::as_str),
            None => None,
        };
        let Some(def) = id.and_then(|id| d.parts.get(id)) else {
            continue;
        };
        for (k, v) in &def.set {
            n.insert(k.clone(), *v);
        }
        for (k, v) in &def.add {
            *n.entry(k.clone()).or_default() += v;
        }
        for (k, v) in &def.mul {
            mul.push((k.clone(), *v));
        }
        let q = k_of(p["q"].as_i64().unwrap_or(SHOP_Q));
        for (k, a) in &def.quality {
            mul.push((k.clone(), 1.0 + a * q));
        }
    }
    for (k, v) in mul {
        *n.entry(k).or_default() *= v;
    }
    n
}

/// The board that makes a module stronger, for a price elsewhere.
const CRYSTAL_BOARD: &str = "board_x";

/// All that a module (its passport) changes: what → a factor. The effect at
/// the shop's quality goes better or worse by A; the price of a crystal on
/// the board stays the same whatever the quality is.
pub fn module_effects(d: &ForgeData, module: &Value) -> Vec<(String, f64)> {
    let Some(m) = d.modules.get(module["module"].as_str().unwrap_or("")) else {
        return Vec::new();
    };
    let k = k_of(module["q"].as_i64().unwrap_or(SHOP_Q));
    let strong = module["board"] == CRYSTAL_BOARD;
    let mut out: Vec<(String, f64)> = (if strong { &m.boost } else { &m.effect })
        .iter()
        .map(|(what, e)| (what.clone(), (1.0 + e) * (1.0 + m.a * k * e.signum())))
        .collect();
    if strong {
        out.extend(m.cost.iter().map(|(what, e)| (what.clone(), 1.0 + e)));
    }
    out
}

/// Did an order get a part of the player's own material?
fn own_part(o: &Order) -> bool {
    o.parts.iter().any(|p| p.own)
}

/// Whose piece of material it is: made by the player himself?
fn own_piece(t: &Thing) -> bool {
    if t.owner.is_some() || t.stolen {
        return false;
    }
    match t.module.as_ref().and_then(|m| m["by"].as_str()) {
        Some(by) => by == "player" || by == "вы",
        None => t.quality.is_some(),
    }
}

/// The share of quality that the hands added: 0…`hand.max`.
fn hand_share(d: &ForgeData, o: &Order) -> i64 {
    let n = o.parts.len().max(1) as f64;
    let lead: f64 = o.parts.iter().map(|p| p.lead).sum::<f64>() / n;
    let fix: usize = o.parts.iter().map(|p| p.fix).sum();
    let fine: usize = o.parts.iter().map(|p| p.fine).sum();
    let f = if fix > 0 {
        fine as f64 / fix as f64
    } else {
        lead
    };
    (d.hand.max as f64 * (0.4 * lead + 0.6 * f)).round() as i64
}

impl World {
    pub(crate) fn fdata(&self) -> Arc<ForgeData> {
        self.region.forge.data.clone()
    }

    // ----- what the others ask -----

    /// How much the modules fitted to a target change something: a factor, 1
    /// without a module. Targets and what they have: `suit` (`air`, `thirst`,
    /// `pack`), `car:<id>` (`vmax`, `accel`, `damage`, `km`), `ship`
    /// (`thrust`, `spool`).
    pub(crate) fn forge_bonus(&self, target: &str, what: &str) -> f64 {
        self.region
            .forge
            .bonus
            .get(target)
            .and_then(|m| m.get(what))
            .copied()
            .unwrap_or(1.0)
    }

    /// The weapon of a kind that the player uses: the one in the hand, on the
    /// sling, at the hip, in the pack.
    pub(crate) fn forge_gun_thing(&self, kind: &str) -> Option<&Thing> {
        let rank = |l: &TLoc| match l {
            TLoc::Hand | TLoc::Hands => 0,
            TLoc::Sling | TLoc::Sling2 | TLoc::Hip => 1,
            TLoc::Belt { .. } => 2,
            _ => 3,
        };
        self.region
            .person
            .things
            .iter()
            .filter(|t| t.kind == kind && t.carried())
            .min_by_key(|t| rank(&t.loc))
    }

    /// The numbers of the player's weapon of a kind (a factory one when none
    /// is carried).
    pub(crate) fn forge_gun(&self, kind: &str) -> Gun {
        let d = &self.region.forge.data;
        let t = self.forge_gun_thing(kind);
        let parts = t
            .and_then(|t| t.module.as_ref())
            .map_or(Value::Null, |m| m["parts"].clone());
        let n = numbers(d, kind, &parts);
        let f = |k: &str, or: f64| n.get(k).copied().unwrap_or(or);
        Gun {
            kind: kind.into(),
            thing: t.map(|t| t.id.clone()).unwrap_or_default(),
            range: f("range", CARBINE_RANGE),
            every: f("every", 0.4),
            cost: f("cost", 3.0) as i64,
            battery: f("battery", 36.0).floor() as i64,
            damage: f("damage", CARBINE_DMG as f64).floor() as i64,
            heard: f("heard", SHOT_HEARD),
            reload: f("reload", 1.6),
            spread: f("spread", 1.6),
            draw: f("draw", 0.35),
            zoom: f("zoom", 1.0),
            hold: f("hold", 0.0),
            charge_dmg: f("charge_dmg", 0.0).floor() as i64,
            charge_cost: f("charge_cost", 0.0) as i64,
            must: f("must", 0.0) > 0.0,
            pellets: f("pellets", 1.0) as i64,
            cone: f("cone", 0.0),
            fall: f("fall", 0.0),
            auto: f("auto", 0.0) > 0.0,
            heat: f("heat", 0.0),
            cool: f("cool", 0.0),
            hot: f("hot", 0.0),
            climb: f("climb", 0.0),
            pump: f("pump", 0.0) > 0.0,
        }
    }

    /// Which weapon an act of fire means: `weapon` is a kind that is in the
    /// hand, without it the carbine. A folded one does not fire.
    pub(crate) fn forge_armed(&self, a: &Value) -> Res<String> {
        let kind = a["weapon"].as_str().unwrap_or("carbine");
        let name = self
            .thing_def(kind)
            .filter(|_| self.region.forge.data.weapons.contains_key(kind))
            .map(|d| d.name.to_lowercase())
            .ok_or("нет такого оружия")?;
        match self.forge_gun_thing(kind) {
            Some(t) if t.loc == TLoc::Hand && t.folded => {
                Err("оружие сложено: сначала разложите".into())
            }
            Some(t) if t.loc == TLoc::Hand => Ok(kind.into()),
            _ => Err(format!("{name} не в руке")),
        }
    }

    /// The needles of one shot: the first along the aim, the others in two
    /// rings about it. The fan is the weapon's own, only its turn differs from
    /// shot to shot.
    pub(crate) fn forge_fan(&self, g: &Gun, dir: V3, shot: u64) -> Vec<V3> {
        let n = g.pellets.max(1);
        if n == 1 || g.cone <= 0.0 {
            return vec![dir];
        }
        let side = if dir[1].abs() < 0.9 {
            [0.0, 1.0, 0.0]
        } else {
            [1.0, 0.0, 0.0]
        };
        let u = norm(cross(dir, side));
        let v = cross(dir, u);
        let turn = unit(hash3(self.seed ^ 0xFA4, shot as i64, 0, 0), 1) * std::f64::consts::TAU;
        let mut out = vec![dir];
        for i in 1..n {
            let a = turn + std::f64::consts::TAU * i as f64 / (n - 1) as f64;
            let r = g.cone * 0.001 * if i % 2 == 0 { 0.94 } else { 0.5 };
            let (s, c) = a.sin_cos();
            out.push(norm(mad(mad(dir, u, c * r), v, s * r)));
        }
        out
    }

    /// A shot's own turn away from the aim: inside the weapon's spread, the
    /// same for the same shot of the same world.
    pub(crate) fn forge_spread(&self, g: &Gun, dir: V3, shot: u64) -> V3 {
        let r = g.spread * 0.001 * unit(hash3(self.seed ^ 0x5B0F, shot as i64, 0, 0), 1).sqrt();
        let a = unit(hash3(self.seed ^ 0x5B0F, shot as i64, 0, 0), 2) * std::f64::consts::TAU;
        let side = if dir[1].abs() < 0.9 {
            [0.0, 1.0, 0.0]
        } else {
            [1.0, 0.0, 0.0]
        };
        let u = norm(cross(dir, side));
        let v = cross(dir, u);
        let (s, c) = a.sin_cos();
        norm(mad(mad(dir, u, c * r), v, s * r))
    }

    fn forge_bonus_refresh(&mut self) {
        let d = self.fdata();
        let mut out: BTreeMap<String, BTreeMap<String, f64>> = BTreeMap::new();
        for t in &self.region.person.things {
            let TLoc::Spot { place, .. } = &t.loc else {
                continue;
            };
            let Some(target) = place.strip_prefix("fit:") else {
                continue;
            };
            let Some(m) = &t.module else { continue };
            for (what, f) in module_effects(&d, m) {
                *out.entry(target.to_string())
                    .or_default()
                    .entry(what)
                    .or_insert(1.0) *= f;
            }
        }
        self.region.forge.bonus = out;
        // The suit's bottle is as big as its block.
        let max = self.region.data.needs.suit_air_min * 60.0 * self.forge_bonus("suit", "air");
        let p = &mut self.region.person;
        p.air_max_s = max;
        p.air_s = p.air_s.min(max);
    }

    // ----- material -----

    /// Kilograms of a unit of a good: a thousandth of it is so many grams.
    fn milli_g(&self, good: &str) -> i64 {
        self.region
            .data
            .goods
            .get(good)
            .map_or(1, |x| x.unit_kg)
            .max(1)
    }

    /// Grams of a good out of the works' stock; the stock counts whole
    /// thousandths of a unit, the rest is remembered.
    pub(crate) fn forge_out(&mut self, good: &str, g: i64, why: &str) -> Res<()> {
        let d = self.fdata();
        let per = self.milli_g(good);
        let spare = *self.region.forge.owe.get(good).unwrap_or(&0);
        let n = ((g - spare).max(0) + per - 1) / per;
        if n > 0 {
            self.net_take(&d.node, good, n as f64 / 1000.0, why)?;
        }
        self.region
            .forge
            .owe
            .insert(good.into(), spare + n * per - g);
        Ok(())
    }

    /// Grams of a good back into the works' stock (chips, a cancelled order).
    pub(crate) fn forge_in(&mut self, good: &str, g: i64, why: &str) {
        if g <= 0 {
            return;
        }
        let d = self.fdata();
        let per = self.milli_g(good);
        let have = *self.region.forge.owe.get(good).unwrap_or(&0) + g;
        let n = have / per;
        let went = if n > 0 {
            (self.net_give(&d.node, good, n as f64 / 1000.0, why) * 1000.0).round() as i64
        } else {
            0
        };
        self.region.forge.owe.insert(good.into(), have - went * per);
    }

    /// A shelf price now: the data's price follows the good's market.
    pub(crate) fn forge_price(&self, good: &str, price: i64) -> i64 {
        let base = self
            .region
            .data
            .goods
            .get(good)
            .map_or(1, |g| g.base)
            .max(1);
        let now = self.net_price(&self.region.forge.data.node, good);
        if now <= 0 {
            return price;
        }
        ((price * now + base / 2) / base).max(1)
    }

    /// One piece of raw material from the shelf.
    pub(crate) fn forge_piece_price(&self, good: &str) -> i64 {
        let Some(s) = self.region.forge.data.stock.get(good) else {
            return 0;
        };
        let per = self.milli_g(good) * 1000;
        let v = self.net_price(&self.region.forge.data.node, good) * s.g * s.retail;
        ((v + per - 1) / per).max(1)
    }

    // ----- reach -----

    /// The hands at the bench: a table 4 m long on the wall behind its spot.
    fn at_bench(&self, a: &Value) -> Res<V3> {
        let p = self.actor_pos(a)?;
        let d = &self.region.forge.data;
        let pl = self.places.get(&d.place).ok_or("здесь нет верстака")?;
        let l = pl.frame.to_local(p);
        let (s, _) = self.spot(&d.place, &d.spot).ok_or("здесь нет верстака")?;
        let c = local3(&s["pos"]).unwrap_or_default();
        let q = [c[0] - 0.6, 1.1, l[2].clamp(c[2] - 2.1, c[2] + 2.1)];
        let near = dist(l, q);
        if near > d.reach {
            return Err(format!(
                "далеко до верстака: {near:.1} м, нужно {} м",
                d.reach
            ));
        }
        Ok(p)
    }

    fn order_mut(&mut self) -> Res<&mut Order> {
        self.region
            .forge
            .order
            .as_mut()
            .ok_or_else(|| "сначала выберите на экране, что собрать".into())
    }

    // ----- acts -----

    pub(crate) fn forge_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "forge_choose" => self.a_forge_choose(a),
            "forge_cancel" => self.a_forge_cancel(a),
            "forge_buy" => self.a_forge_buy(a),
            "forge_load" => self.a_forge_load(a),
            "forge_start" => self.a_forge_start(a),
            "forge_place" => self.a_forge_place(a),
            "forge_fasten" => self.a_forge_fasten(a),
            "forge_arm" => self.a_forge_arm(a),
            "forge_check" => self.a_forge_check(a),
            "forge_take" => self.a_forge_take(a),
            "forge_open" => self.a_forge_open(a),
            "forge_strip" => self.a_forge_strip(a),
            "forge_insert" => self.a_forge_insert(a),
            "forge_spare" => self.a_forge_spare(a),
            "forge_fit" => self.a_forge_fit(a),
            "forge_unfit" => self.a_forge_unfit(a),
            "forge_stand" => self.a_forge_stand(a),
            "forge_stand_take" => self.a_forge_stand_take(a),
            "forge_target" => self.a_forge_target(a),
            _ => return self.repair_act(kind, a),
        })
    }

    /// The parts of an order as they start: ready ones on the table, the rest
    /// in the machine's queue; what goes into the machine; what the shelf
    /// gives (good → grams, credits).
    #[allow(clippy::type_complexity)]
    fn forge_plan(
        &self,
        ids: &[String],
    ) -> Res<(Vec<Part>, Vec<Need>, BTreeMap<String, (i64, i64)>)> {
        let d = &self.region.forge.data;
        let mut need: Vec<Need> = Vec::new();
        let mut buy: BTreeMap<String, (i64, i64)> = BTreeMap::new();
        let mut parts = Vec::new();
        for pid in ids {
            let p = d.parts.get(pid).ok_or("нет такой детали")?;
            if let Some(m) = &p.make {
                let net = p.g - p.ready.as_ref().map_or(0, |r| r.g);
                match need.iter_mut().find(|n| n.good == m.good) {
                    Some(n) => {
                        n.g += m.g;
                        n.least += net;
                    }
                    None => need.push(Need {
                        good: m.good.clone(),
                        name: d
                            .stock
                            .get(&m.good)
                            .map_or(String::new(), |s| s.name.clone()),
                        g: m.g,
                        least: net,
                        ..Need::default()
                    }),
                }
            }
            if let Some(r) = &p.ready {
                let e = buy.entry(r.good.clone()).or_default();
                e.0 += r.g;
                e.1 += self.forge_price(&r.good, r.price);
            }
            parts.push(Part {
                id: pid.clone(),
                slot: p.slot.clone(),
                state: if p.make.is_some() { "wait" } else { "tray" }.into(),
                q: SHOP_Q,
                fix: p.fix.len(),
                ..Part::default()
            });
        }
        for n in &mut need {
            n.least = n.least.max(n.g * 7 / 10);
        }
        Ok((parts, need, buy))
    }

    /// `forge_choose {recipe, opts: {slot: part id}, job?}`: at the bench or
    /// its screen. The ready parts are paid for and lie on the table; the
    /// rest waits for material.
    fn a_forge_choose(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        if let Some(o) = &self.region.forge.order {
            return Err(match o.phase.as_str() {
                "ready" => "заберите готовое с верстака",
                "load" => "верстак занят: отмените прошлый заказ",
                _ => "верстак занят: соберите начатое",
            }
            .into());
        }
        let id = a["recipe"].as_str().ok_or("нет recipe")?;
        let (kind, name, ids): (&str, String, Vec<String>) = if let Some(w) = d.weapons.get(id) {
            let mut ids = Vec::new();
            for s in &w.slots {
                let o = match a["opts"][s.slot.as_str()].as_str() {
                    Some(x) => x.to_string(),
                    None => w.start.get(&s.slot).cloned().unwrap_or_default(),
                };
                if o.is_empty() {
                    if s.opts.iter().any(String::is_empty) || !w.start.contains_key(&s.slot) {
                        continue;
                    }
                    return Err(format!("без узла не соберётся: {}", s.name.to_lowercase()));
                }
                if !s.opts.contains(&o) {
                    return Err(format!("{}: такого узла нет", s.name.to_lowercase()));
                }
                ids.push(o);
            }
            ("weapon", w.name.clone(), ids)
        } else if let Some(m) = d.modules.get(id) {
            let strong = a["opts"]["board"] == CRYSTAL_BOARD && a["job"].is_null();
            let of = |p: &String| match p.as_str() {
                "board" if strong => CRYSTAL_BOARD.to_string(),
                _ => p.clone(),
            };
            ("module", m.name.clone(), m.parts.iter().map(of).collect())
        } else if let Some(p) = d.parts.get(id) {
            ("part", p.name.clone(), vec![id.to_string()])
        } else {
            return Err("такого верстак не делает".into());
        };
        let (parts, need, buy) = self.forge_plan(&ids)?;
        let job = a["job"].as_str().map(str::to_string);
        // Only what the taken job asks for is made out of the works' material.
        if let Some(j) = &job {
            let mut of = d.jobs.iter().zip(&self.region.forge.jobs);
            let made = |x: &data::JobDef| x.kind == "module" && x.id == *j && x.module == id;
            if !of.any(|(x, run)| made(x) && run.status == "taken") {
                return Err("по этому наряду делают другое".into());
            }
        }
        // The parts of a job come from the works.
        let cost: i64 = if job.is_some() {
            0
        } else {
            buy.values().map(|b| b.1).sum()
        };
        let have = *self.econ.accounts.get("player").unwrap_or(&0);
        if have < cost {
            return Err(format!("готовые узлы стоят {cost} кр, у вас {have} кр"));
        }
        for (g, (grams, _)) in &buy {
            let per = self.milli_g(g) as f64;
            let spare = *self.region.forge.owe.get(g).unwrap_or(&0) as f64;
            if self.net_stock(&d.node, g) * 1000.0 * per + spare + 1e-6 < *grams as f64 {
                let n = self
                    .region
                    .data
                    .goods
                    .get(g)
                    .map_or(g.clone(), |x| x.name.to_lowercase());
                return Err(format!("на складе цеха кончились {n}"));
            }
        }
        for (g, (grams, _)) in &buy {
            self.forge_out(g, *grams, "верстак")?;
        }
        if cost > 0 {
            self.pay_node(&d.node, cost, &format!("узлы: {}", name.to_lowercase()))?;
        }
        let phase = if need.is_empty() { "build" } else { "load" };
        self.fact(
            "forge_order",
            json!({"recipe": id, "parts": ids, "paid": cost, "need": need}),
        );
        self.region.forge.order = Some(Order {
            recipe: id.into(),
            kind: kind.into(),
            name,
            phase: phase.into(),
            parts,
            need,
            paid: cost,
            job,
            ..Order::default()
        });
        self.forge_part_only();
        Ok(json!({"recipe": id, "paid": cost, "phase": phase}))
    }

    /// `forge_cancel`: before the machine starts everything comes back.
    fn a_forge_cancel(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let o = self.region.forge.order.clone().ok_or("верстак свободен")?;
        if o.phase != "load" {
            return Err("станок уже работал: соберите и заберите".into());
        }
        // The works' own material stays in the works.
        let lent = |t: &Thing, good: &str| {
            t.carried()
                && t.good.as_deref() == Some(good)
                && o.job.is_some()
                && t.module.as_ref().and_then(|m| m["job"].as_str()) == o.job.as_deref()
        };
        let mut back = Vec::new();
        for (good, g) in &o.given {
            let inside: i64 = o
                .need
                .iter()
                .filter(|n| n.good == *good)
                .map(|n| n.have - n.own)
                .sum();
            let held: Vec<(String, i64)> = self
                .region
                .person
                .things
                .iter()
                .filter(|t| lent(t, good))
                .map(|t| (t.id.clone(), t.g()))
                .collect();
            if inside + held.iter().map(|x| x.1).sum::<i64>() < *g {
                return Err("сначала верните к верстаку материал цеха".into());
            }
            back.extend(held.into_iter().map(|(id, g)| (id, good.clone(), g)));
        }
        for (id, good, g) in back {
            self.thing_gone(&id, "назад на полку");
            self.forge_in(&good, g, "отмена наряда");
        }
        for n in &o.need {
            let g = d.stock.get(&n.good).map_or(6000, |s| s.g).max(1);
            let q = if n.have > 0 { n.qg / n.have } else { SHOP_Q };
            let mut works = n.have - n.own;
            if o.given.contains_key(&n.good) {
                self.forge_in(&n.good, works, "отмена наряда");
                works = 0;
            }
            for (mut left, own) in [(n.own, true), (works, false)] {
                while left > 0 {
                    let vein = if own { n.vein.as_str() } else { "" };
                    self.forge_ingot(&n.good, g.min(left), q, own, vein);
                    left -= g;
                }
            }
        }
        for p in &o.parts {
            if let Some(r) = d.parts.get(&p.id).and_then(|x| x.ready.as_ref()) {
                self.forge_in(&r.good, r.g, "отмена заказа");
            }
        }
        if o.paid > 0 {
            self.pay(&format!("n:{}", d.node), "player", o.paid, "отмена заказа")?;
        }
        self.fact("forge_cancel", json!({"recipe": o.recipe}));
        self.region.forge.order = None;
        Ok(json!({"back": o.paid}))
    }

    /// A piece of material as a thing in the person's hands or pack.
    fn forge_ingot(&mut self, good: &str, g: i64, q: i64, own: bool, vein: &str) -> String {
        let d = self.fdata();
        let name = d
            .stock
            .get(good)
            .map_or("Слиток".into(), |s| s.name.clone());
        let id = self.thing_make(
            "ingot",
            json!({"good": good, "g": g, "quality": q, "name": name,
                   "module": {"by": if own { "player" } else { "works" }, "vein": vein}}),
            TLoc::Gone,
        );
        self.thing_give(&id);
        id
    }

    /// The works give the material of their own job, once: what the order
    /// needs less the player's own.
    fn forge_free(&self, good: &str) -> bool {
        self.region.forge.order.as_ref().is_some_and(|o| {
            let given = o.given.get(good).copied().unwrap_or(0);
            o.job.is_some()
                && o.phase == "load"
                && o.need.iter().any(|n| n.good == good && given + n.own < n.g)
        })
    }

    /// `forge_buy {good}`: one piece from the shelf by the machine; free for
    /// the works' own job.
    fn a_forge_buy(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let good = a["good"].as_str().ok_or("нет good")?;
        let s = d.stock.get(good).ok_or("этого на полке нет")?;
        let free = self.forge_free(good);
        let price = match free {
            true => 0,
            false => self.forge_piece_price(good),
        };
        let have = *self.econ.accounts.get("player").unwrap_or(&0);
        if have < price {
            return Err(format!("это стоит {price} кр, у вас {have} кр"));
        }
        self.forge_out(good, s.g, "полка верстака")?;
        if price > 0 {
            self.pay_node(&d.node, price, &s.name.to_lowercase())?;
        }
        let id = self.forge_ingot(good, s.g, SHOP_Q, false, "");
        if free {
            let o = self.order_mut()?;
            *o.given.entry(good.into()).or_insert(0) += s.g;
            let job = o.job.clone();
            if let Some(m) = self
                .region
                .person
                .things
                .iter_mut()
                .find(|t| t.id == id)
                .and_then(|t| t.module.as_mut())
            {
                m["job"] = json!(job);
            }
        }
        Ok(json!({"thing": id, "price": price}))
    }

    /// `forge_load {thing?}`: a piece from the hand or the pack into the
    /// machine: the one named, or the best that the order still needs.
    fn a_forge_load(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let o = self
            .region
            .forge
            .order
            .clone()
            .ok_or("сначала выберите на экране, что собрать")?;
        if o.phase != "load" {
            return Err("материал уже в станке".into());
        }
        let fits = |t: &Thing| {
            t.carried()
                && matches!(t.kind.as_str(), "ingot" | "chunk")
                && o.need
                    .iter()
                    .any(|n| t.good.as_deref() == Some(n.good.as_str()) && n.have < n.least)
        };
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(|t| fits(t))
                .ok_or("этот материал сюда не нужен")?,
            None => {
                let p = &self.region.person;
                p.in_hand()
                    .filter(|t| fits(t))
                    .or_else(|| {
                        p.things
                            .iter()
                            .filter(|t| fits(t))
                            .max_by_key(|t| (own_piece(t), t.quality.unwrap_or(0)))
                    })
                    .cloned()
                    .ok_or_else(|| match o.need.iter().find(|n| n.have < n.least) {
                        Some(n) => format!("нужен {}: возьмите на полке", n.name.to_lowercase()),
                        None => "всё загружено: запускайте станок".into(),
                    })?
            }
        };
        let own = own_piece(&t);
        let q = t.quality.unwrap_or(SHOP_Q).clamp(0, 1000);
        let vein = t
            .module
            .as_ref()
            .and_then(|m| m["vein"].as_str())
            .unwrap_or("")
            .to_string();
        let good = t.good.clone().unwrap_or_default();
        let g = t.g();
        self.thing_gone(&t.id, "в станок");
        let order = self.order_mut()?;
        let Some(n) = order.need.iter_mut().find(|n| n.good == good) else {
            return Err("этот материал сюда не нужен".into());
        };
        n.have += g;
        n.qg += q * g;
        if own {
            n.own += g;
            if !vein.is_empty() && !n.vein.contains(&vein) {
                if !n.vein.is_empty() {
                    n.vein.push_str(", ");
                }
                n.vein.push_str(&vein);
            }
        }
        let full = order.need.iter().all(|n| n.have >= n.least);
        self.fact(
            "forge_load",
            json!({"thing": t.id, "good": good, "g": g, "q": q, "own": own}),
        );
        Ok(json!({"good": good, "g": g, "full": full}))
    }

    /// `camp/face_3, camp/face_5` as a person says it: «забой 3 и 5, Лагерь
    /// старателей».
    fn vein_name(&self, raw: &str) -> String {
        let mut by: BTreeMap<&str, Vec<String>> = BTreeMap::new();
        for x in raw.split(", ") {
            let Some((place, spot)) = x.split_once('/') else {
                return raw.into();
            };
            let no: String = spot.chars().filter(char::is_ascii_digit).collect();
            let l = by.entry(place).or_default();
            if !no.is_empty() && !l.contains(&no) {
                l.push(no);
            }
        }
        by.values_mut().for_each(|no| no.sort());
        by.iter()
            .map(|(place, no)| {
                let name = self.places.get(place).map_or(*place, |p| p.name.as_str());
                match no.is_empty() {
                    true => name.to_string(),
                    false => format!("забой {}, {name}", no.join(" и ")),
                }
            })
            .collect::<Vec<_>>()
            .join("; ")
    }

    /// `forge_start`: the machine makes its parts one after another.
    fn a_forge_start(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let now = self.t;
        let o = self.order_mut()?;
        if o.phase != "load" {
            return Err("станок уже работает".into());
        }
        if let Some(n) = o.need.iter().find(|n| n.have < n.least) {
            return Err(format!("не хватает: {}", n.name.to_lowercase()));
        }
        o.phase = "build".into();
        o.t0 = now;
        let mut t = now;
        // Grams of a good that stay in the parts; the rest is chips.
        let mut used: BTreeMap<String, i64> = BTreeMap::new();
        for p in o.parts.iter_mut() {
            let Some(def) = d.parts.get(&p.id) else {
                continue;
            };
            let Some(m) = &def.make else { continue };
            p.t0 = t;
            t += m.s;
            p.t1 = t;
            p.state = if p.t0 <= now { "making" } else { "wait" }.into();
            if let Some(n) = o.need.iter().find(|n| n.good == m.good) {
                p.q = n.qg / n.have.max(1);
                p.own = n.own >= n.have && n.have > 0;
            }
            *used.entry(m.good.clone()).or_insert(0) +=
                def.g - def.ready.as_ref().map_or(0, |r| r.g);
        }
        o.t1 = t;
        let chips: Vec<(String, i64)> = o
            .need
            .iter()
            .map(|n| (n.good.clone(), n.have - used.get(&n.good).unwrap_or(&0)))
            .collect();
        for (g, x) in chips {
            self.forge_in(&g, x, "стружка");
        }
        self.fact("forge_make", json!({"s": t - now}));
        Ok(json!({"s": t - now}))
    }

    /// `forge_place {slot, off: [x, y, z] metres from the seat, turn: degrees
    /// from its angle}`: the hands let a part go at its seat.
    fn a_forge_place(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let slot = a["slot"].as_str().ok_or("нет slot")?.to_string();
        let off = local3(&a["off"]).ok_or("нет off")?;
        let turn = a["turn"].as_f64().unwrap_or(0.0).abs();
        let e = len(off);
        if !e.is_finite() || !turn.is_finite() {
            return Err("нет off".into());
        }
        let o = self.order_mut()?;
        let i = o
            .parts
            .iter()
            .position(|p| p.slot == slot)
            .ok_or("этого узла здесь нет")?;
        match o.parts[i].state.as_str() {
            "tray" => {}
            "wait" | "making" => return Err("станок ещё делает эту деталь".into()),
            _ => return Err("уже стоит".into()),
        }
        let def = d.parts.get(&o.parts[i].id).ok_or("нет такой детали")?;
        for n in &def.needs {
            let Some(b) = o.parts.iter().find(|p| p.slot == *n) else {
                continue;
            };
            if b.state != "fixed" {
                let nm = d.parts.get(&b.id).map_or(n.as_str(), |x| x.name.as_str());
                return Err(format!("сначала закрепите: {}", nm.to_lowercase()));
            }
        }
        if e > d.snap.m + 1e-6 {
            return Err(format!("мимо гнезда на {:.0} см", e * 100.0));
        }
        if turn > d.snap.deg + 1e-6 {
            return Err("поверните деталь колесом".into());
        }
        let p = &mut o.parts[i];
        p.lead = 1.0 - 0.6 * (turn / d.snap.deg) - 0.4 * (e / d.snap.m);
        p.state = if p.fix == 0 { "fixed" } else { "placed" }.into();
        let state = p.state.clone();
        self.fact(
            "forge_place",
            json!({"slot": slot, "off_mm": (e * 1000.0).round(), "turn": turn}),
        );
        Ok(json!({"slot": slot, "state": state}))
    }

    /// `forge_fasten {slot, k}`: one fastener held; `k` is where it was let
    /// go (1 and more: the driver's clutch stopped it).
    fn a_forge_fasten(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let slot = a["slot"].as_str().ok_or("нет slot")?.to_string();
        let k = a["k"].as_f64().unwrap_or(1.0);
        let o = self.order_mut()?;
        let p = o
            .parts
            .iter_mut()
            .find(|p| p.slot == slot)
            .ok_or("этого узла здесь нет")?;
        if p.state != "placed" {
            return Err(if p.state == "fixed" {
                "уже закреплено"
            } else {
                "сначала поставьте деталь"
            }
            .into());
        }
        if k < d.hand.fine_from {
            return Err("не дотянуто".into());
        }
        let fine = k < 1.0;
        p.fixed += 1;
        if fine {
            p.fine += 1;
        }
        if p.fixed >= p.fix {
            p.state = "fixed".into();
        }
        let (state, fixed) = (p.state.clone(), p.fixed);
        self.fact(
            "forge_fasten",
            json!({"slot": slot, "n": fixed, "fine": fine}),
        );
        Ok(json!({"slot": slot, "n": fixed, "state": state, "fine": fine}))
    }

    /// `forge_arm`: the arm does the rest for a fee.
    fn a_forge_arm(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let now = self.t;
        let o = self.region.forge.order.as_ref().ok_or("собирать нечего")?;
        if o.phase != "build" || o.kind == "service" {
            return Err("сначала запустите станок".into());
        }
        if o.arm.is_some() {
            return Err("рука уже работает".into());
        }
        if o.parts.iter().all(|p| p.state == "fixed") {
            return Err("уже собрано: осталась проверка".into());
        }
        self.pay_node(&d.node, d.arm.fee, "рука верстака")?;
        self.order_mut()?.arm = Some(now + d.arm.s * 0.5);
        self.fact("forge_arm", json!({"fee": d.arm.fee}));
        Ok(json!({"fee": d.arm.fee}))
    }

    /// `forge_check`: the lamps; the finished thing with its passport lies on
    /// the bench.
    fn a_forge_check(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        self.forge_finish()
    }

    fn forge_finish(&mut self) -> Res<Value> {
        let d = self.fdata();
        let o = self
            .region
            .forge
            .order
            .clone()
            .filter(|o| o.phase == "build")
            .ok_or("проверять нечего")?;
        if let Some(p) = o.parts.iter().find(|p| p.state != "fixed") {
            let n = d.parts.get(&p.id).map_or("деталь", |x| x.name.as_str());
            let n = n.to_lowercase();
            return Err(match p.state.as_str() {
                "placed" => format!("не закреплено: {n}"),
                "tray" => format!("не стоит: {n}"),
                _ => format!("станок ещё делает: {n}"),
            });
        }
        let g: i64 = o
            .parts
            .iter()
            .filter_map(|p| d.parts.get(&p.id))
            .map(|x| x.g)
            .sum();
        if o.kind == "service" {
            return self.forge_close(&o, g);
        }
        let arm = o.arm.is_some();
        let hand = if arm || o.kind == "part" {
            0
        } else {
            hand_share(&d, &o)
        };
        let own = own_part(&o);
        let vein = o
            .need
            .iter()
            .find(|n| n.own > 0 && !n.vein.is_empty())
            .map(|n| self.vein_name(&n.vein))
            .unwrap_or_default();
        let melt = o
            .need
            .iter()
            .filter(|n| n.have > 0)
            .max_by_key(|n| n.have)
            .map_or(SHOP_Q, |n| n.qg / n.have.max(1));
        let mut m = json!({"hand": hand, "arm": arm, "own": own,
                           "by": if arm { "рука верстака" } else { "вы" },
                           "vein": vein, "melt": melt, "place": d.place, "t": self.t});
        let kind = match o.kind.as_str() {
            "weapon" => {
                m["type"] = json!("weapon");
                m["weapon"] = json!(o.recipe);
                let mut parts = json!({});
                for p in &o.parts {
                    parts[p.slot.as_str()] =
                        json!({"id": p.id, "q": (p.q + hand).clamp(0, 1000), "own": p.own});
                }
                m["parts"] = parts;
                d.weapons
                    .get(&o.recipe)
                    .map_or("carbine".into(), |w| w.thing.clone())
            }
            "module" => {
                m["type"] = json!("module");
                m["module"] = json!(o.recipe);
                let q: i64 = o
                    .parts
                    .iter()
                    .filter_map(|p| d.parts.get(&p.id).map(|x| p.q * x.g))
                    .sum::<i64>()
                    / g.max(1);
                // The machine's part carries the material: it counts for half.
                let made = o.parts.iter().find(|p| p.t1 > p.t0).map_or(q, |p| p.q);
                m["q"] = json!(((q + made) / 2 + hand).clamp(0, 1000));
                if o.parts.iter().any(|p| p.id == CRYSTAL_BOARD) {
                    m["board"] = json!(CRYSTAL_BOARD);
                }
                if let Some(j) = &o.job {
                    m["job"] = json!(j);
                }
                "module".to_string()
            }
            _ => {
                let p = &o.parts[0];
                m["type"] = json!("part");
                m["part"] = json!(p.id);
                m["q"] = json!(p.q);
                "part".to_string()
            }
        };
        let id = self.thing_make(
            &kind,
            json!({"name": o.name, "g": g, "module": m, "quality": m["q"]}),
            TLoc::Spot {
                place: d.place.clone(),
                id: d.spot.clone(),
            },
        );
        let order = self.order_mut()?;
        order.phase = "ready".into();
        order.thing = Some(id.clone());
        self.fact(
            "forge_made",
            json!({"thing": id, "kind": kind, "g": g, "module": m}),
        );
        if o.kind == "weapon" && own {
            self.story_done("own_made");
        }
        Ok(json!({"thing": id, "g": g, "hand": hand}))
    }

    /// An opened weapon is whole again: its passport takes the new parts.
    fn forge_close(&mut self, o: &Order, g: i64) -> Res<Value> {
        let d = self.fdata();
        if let Some(w) = d.weapons.get(&o.recipe)
            && let Some(s) = w.slots.iter().find(|s| {
                w.start.contains_key(&s.slot) && !o.parts.iter().any(|p| p.slot == s.slot)
            })
        {
            return Err(format!("не хватает узла: {}", s.name.to_lowercase()));
        }
        if o.parts.iter().any(|p| p.dead) {
            return Err("не стреляет: показания не в норме".into());
        }
        let id = o.thing.clone().ok_or("проверять нечего")?;
        let t = self.thing(&id).ok_or("проверять нечего")?;
        let mut m = t.module.clone().unwrap_or(json!({}));
        let mut parts = json!({});
        for p in &o.parts {
            parts[p.slot.as_str()] = json!({"id": p.id, "q": p.q, "own": p.own});
            if !p.from.is_null() {
                parts[p.slot.as_str()]["from"] = p.from.clone();
            }
        }
        let own = own_part(o);
        m["parts"] = parts;
        m["type"] = json!("weapon");
        m["weapon"] = json!(o.recipe);
        m["own"] = json!(own);
        super::gunkit::checked(&mut m);
        if let Some(x) = self.region.person.get_mut(&id) {
            x.empty_g = g;
            x.module = Some(m.clone());
        }
        self.order_mut()?.phase = "ready".into();
        self.fact("forge_made", json!({"thing": id, "g": g, "module": m}));
        if own && o.job.is_none() {
            self.story_done("own_made");
        }
        Ok(json!({"thing": id, "g": g}))
    }

    /// An order of one part has nothing to assemble: it is ready when the
    /// machine lets it go.
    fn forge_part_only(&mut self) {
        let Some(o) = self.region.forge.order.as_mut() else {
            return;
        };
        if o.kind != "part" || o.phase != "build" || o.parts[0].state != "tray" {
            return;
        }
        o.parts[0].state = "fixed".into();
        let _ = self.forge_finish();
    }

    /// `forge_take`: the finished thing into the hands. A weapon whose strap
    /// is taken: the old one goes into the pack.
    fn a_forge_take(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let o = self.region.forge.order.clone().ok_or("брать нечего")?;
        if o.phase != "ready" {
            return Err("ещё не готово".into());
        }
        if o.kind == "service" && o.job.is_some() {
            return Err("это карабин заказчика: сдайте его на экране".into());
        }
        let id = o.thing.ok_or("брать нечего")?;
        let t = self.thing(&id).ok_or("брать нечего")?;
        self.thing_to_hand(&id)?;
        let old = self.forge_strap(&t);
        self.region.forge.order = None;
        self.forge_cell(&t.kind, o.kind == "weapon");
        Ok(json!({"thing": id, "old": old}))
    }

    /// What is left in the cell of a weapon from the bench: a new one comes
    /// charged, a changed one keeps what it had, as far as its cell holds it.
    fn forge_cell(&mut self, kind: &str, fresh: bool) {
        self.arms_sync();
        let full = self.forge_gun(kind).battery;
        let left = self.arms_cell(kind);
        self.arms_set_cell(kind, if fresh { full } else { full.min(left) });
    }

    /// The weapon that the player has nearest at hand.
    fn forge_any_gun(&self) -> Option<Thing> {
        let d = &self.region.forge.data;
        self.thing_in_hand()
            .filter(|t| d.weapons.contains_key(&t.kind))
            .or_else(|| {
                let on = |l: &TLoc| matches!(l, TLoc::Sling | TLoc::Sling2 | TLoc::Hip);
                let p = &self.region.person.things;
                p.iter()
                    .find(|t| on(&t.loc) && t.kind != "carbine" && d.weapons.contains_key(&t.kind))
                    .filter(|_| self.forge_gun_thing("carbine").is_none())
                    .cloned()
            })
            .or_else(|| {
                let first = ["carbine", "pistol"];
                first
                    .iter()
                    .copied()
                    .chain(d.weapons.keys().map(String::as_str))
                    .find_map(|k| self.forge_gun_thing(k).cloned())
            })
    }

    /// The place on the body is for the new weapon: when there is none free,
    /// the old one of its kind goes into the pack, if the pack takes it.
    fn forge_strap(&mut self, t: &Thing) -> Option<String> {
        let of: &[TLoc] = match self.thing_def(&t.kind)?.slot.as_str() {
            "sling" => &MOUNTS,
            "hip" => &[TLoc::Hip],
            _ => return None,
        };
        let on = |l: &TLoc| self.region.person.things.iter().find(|x| x.loc == *l);
        if of.iter().any(|l| on(l).is_none()) {
            return None;
        }
        let was = (of.iter().filter_map(on))
            .find(|x| x.kind == t.kind && x.id != t.id)?
            .clone();
        if !self.pack_takes(&was) {
            return None;
        }
        self.thing_move(&was.id, TLoc::Pack);
        Some(was.id)
    }

    /// `forge_open {thing?}`: a weapon of the player into the cradle: its
    /// parts come off and others go on.
    fn a_forge_open(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        if self.region.forge.order.is_some() {
            return Err("верстак занят".into());
        }
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id),
            None => self.forge_any_gun(),
        }
        .filter(|t| t.carried() && d.weapons.contains_key(&t.kind))
        .ok_or("у вас нет оружия, которое можно разобрать")?;
        if t.owner.is_some() && !t.stolen {
            return Err("оно ещё не ваше: сначала оплатите".into());
        }
        self.gunkit_mend(&t)?;
        let t = self.thing(&t.id).ok_or("нет такой вещи")?;
        self.forge_service(&t, None);
        Ok(json!({"thing": t.id}))
    }

    /// A weapon lies opened in the cradle: the player's own, or a customer's.
    pub(crate) fn forge_service(&mut self, t: &Thing, job: Option<String>) {
        let d = self.fdata();
        let w = d.weapons.get(&t.kind).cloned().unwrap_or_default();
        let spec = t.module.clone().unwrap_or(Value::Null);
        let mut parts = Vec::new();
        for s in &w.slots {
            let p = &spec["parts"][s.slot.as_str()];
            let id = match p["id"].as_str() {
                Some(x) => x.to_string(),
                None if spec["parts"].is_object() => continue,
                None => w.factory.get(&s.slot).cloned().unwrap_or_default(),
            };
            let Some(def) = d.parts.get(&id) else {
                continue;
            };
            parts.push(Part {
                id,
                slot: s.slot.clone(),
                state: "fixed".into(),
                q: p["q"].as_i64().unwrap_or(SHOP_Q),
                own: p["own"].as_bool().unwrap_or(false),
                fixed: def.fix.len(),
                fix: def.fix.len(),
                dead: p["dead"].as_bool().unwrap_or(false),
                from: p["from"].clone(),
                ..Part::default()
            });
        }
        self.thing_move(
            &t.id,
            TLoc::Spot {
                place: d.place.clone(),
                id: d.spot.clone(),
            },
        );
        self.region.forge.order = Some(Order {
            recipe: t.kind.clone(),
            kind: "service".into(),
            name: t.name.clone(),
            phase: "build".into(),
            parts,
            thing: Some(t.id.clone()),
            job,
            ..Order::default()
        });
        self.fact("forge_open", json!({"thing": t.id}));
    }

    /// The two gauges of the cradle for a customer's weapon: the cell's volts
    /// and the coil's current. A dead unit in its place shows itself, a
    /// missing one stops the current.
    fn forge_gauge(&self) -> Value {
        let f = &self.region.forge;
        let Some((o, m)) = f
            .order
            .as_ref()
            .filter(|o| o.kind == "service" && o.job.is_some())
            .and_then(|o| Some((o, f.data.machines.get(&o.recipe)?)))
        else {
            return Value::Null;
        };
        let run = f.jobs.iter().find(|j| Some(&j.id) == o.job.as_ref());
        let Some(c) = run.and_then(|j| m.causes.iter().find(|c| c.id == j.part)) else {
            return Value::Null;
        };
        let stands = |s: &str| o.parts.iter().any(|p| p.slot == s && p.state == "fixed");
        let whole = ["cell", "coil", "barrel"].iter().all(|s| stands(s));
        let out = !o.parts.iter().any(|p| p.dead);
        let volts = if out { m.a.norm } else { c.a };
        let amps = if out { m.b.norm } else { c.b };
        json!({"a": if stands("cell") { volts } else { 0 }, "b": if whole { amps } else { 0 },
               "whole": whole, "out": out, "ok": whole && out,
               // What they showed when it came: a player may look at it again.
               "was": [c.a, c.b], "symptom": c.symptom})
    }

    /// `forge_strip {slot}`: a part off the opened weapon, into the hand.
    fn a_forge_strip(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let slot = a["slot"].as_str().ok_or("нет slot")?.to_string();
        let o = self
            .region
            .forge
            .order
            .clone()
            .filter(|o| o.kind == "service" && o.phase == "build")
            .ok_or("сначала положите оружие в ложемент")?;
        if slot == "body" {
            return Err("корпус держит всё остальное".into());
        }
        // The coil is not touched under current: the cell comes out first.
        if slot == "coil" && o.parts.iter().any(|p| p.slot == "cell") {
            return Err("катушка под током: сначала снимите ячейку".into());
        }
        let p = o
            .parts
            .iter()
            .find(|p| p.slot == slot)
            .ok_or("этого узла здесь нет")?
            .clone();
        // What holds on to it comes off first.
        for x in &o.parts {
            let Some(def) = d.parts.get(&x.id) else {
                continue;
            };
            if x.slot != slot && def.needs.contains(&slot) {
                return Err(format!("сначала снимите: {}", def.name.to_lowercase()));
            }
        }
        let def = d.parts.get(&p.id).ok_or("нет такой детали")?;
        let place = |s: &data::SlotDef| s.slot == slot;
        let place = (d.weapons.get(&o.recipe)).and_then(|w| w.slots.iter().find(|s| place(s)));
        let name = match place {
            Some(s) if p.dead => format!("{}: не работает", s.name),
            _ => def.name.clone(),
        };
        let (owner, stolen) = self.gunkit_whose(&o, &p.from);
        let id = self.thing_make(
            "part",
            json!({"name": name, "owner": owner, "stolen": stolen,
                   "g": def.g, "quality": p.q,
                   "module": {"type": "part", "part": p.id, "q": p.q, "own": p.own, "by": "вы",
                              "dead": p.dead, "job": o.job}}),
            TLoc::Gone,
        );
        self.thing_give(&id);
        self.order_mut()?.parts.retain(|x| x.slot != slot);
        self.fact("forge_strip", json!({"slot": slot, "thing": id}));
        Ok(json!({"thing": id}))
    }

    /// `forge_insert {thing?}`: a part from the hand or the pack onto the
    /// bench for the opened weapon.
    fn a_forge_insert(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let o = self
            .region
            .forge
            .order
            .clone()
            .filter(|o| o.kind == "service" && o.phase == "build")
            .ok_or("сначала положите оружие в ложемент")?;
        let w = d.weapons.get(&o.recipe).cloned().unwrap_or_default();
        let part_of = |t: &Thing| -> Option<String> {
            let m = t.module.as_ref()?;
            let id = m["part"].as_str()?.to_string();
            let strange = m["job"].is_string() && m["job"].as_str() != o.job.as_deref();
            if m["dead"] == true || strange {
                return None;
            }
            let slot = &d.parts.get(&id)?.slot;
            let ok = w
                .slots
                .iter()
                .any(|s| s.slot == *slot && s.opts.contains(&id))
                && !o.parts.iter().any(|p| p.slot == *slot);
            ok.then_some(id)
        };
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id).filter(Thing::carried),
            None => self
                .region
                .person
                .things
                .iter()
                .filter(|t| t.carried())
                .find(|t| part_of(t).is_some())
                .cloned(),
        }
        .ok_or("нет детали на свободное место")?;
        if t.module.as_ref().is_some_and(|m| m["dead"] == true) {
            return Err("этот узел не работает: нужен новый".into());
        }
        let id = part_of(&t).ok_or("эта деталь сюда не встаёт")?;
        let def = d.parts.get(&id).ok_or("нет такой детали")?.clone();
        let m = t.module.clone().unwrap_or_default();
        self.thing_gone(&t.id, "на верстак");
        self.gunkit_cell_in(o.thing.as_deref(), &m);
        let from = self.gunkit_from(&o, &t);
        self.order_mut()?.parts.push(Part {
            id: id.clone(),
            slot: def.slot.clone(),
            state: "tray".into(),
            q: m["q"].as_i64().unwrap_or(SHOP_Q),
            own: m["own"].as_bool().unwrap_or(false),
            fix: def.fix.len(),
            from,
            ..Part::default()
        });
        self.fact("forge_insert", json!({"slot": def.slot, "part": id}));
        Ok(json!({"slot": def.slot}))
    }

    /// What a part of plain quality costs from the works' shelf: the goods it
    /// is made of in grams, credits.
    fn forge_spare_price(&self, id: &str) -> Option<(Vec<(String, i64)>, i64)> {
        let d = &self.region.forge.data;
        let p = d.parts.get(id)?;
        let mut of = Vec::new();
        let mut price = 0;
        if let Some(r) = &p.ready {
            of.push((r.good.clone(), r.g));
            price += self.forge_price(&r.good, r.price);
        }
        if let Some(m) = &p.make {
            let left = p.g - of.iter().map(|x| x.1).sum::<i64>();
            of.push((m.good.clone(), left));
            // The material and the machine's hour.
            let piece = d.stock.get(&m.good).map_or(6000, |s| s.g).max(1);
            price += (self.forge_piece_price(&m.good) * m.g * 3 / 2 + piece / 2) / piece;
        }
        (!of.is_empty()).then_some((of, price.max(1)))
    }

    /// `forge_spare {part}`: a ready part down the chute for a free slot of
    /// the opened weapon.
    fn a_forge_spare(&mut self, a: &Value) -> Res<Value> {
        self.at_bench(a)?;
        let d = self.fdata();
        let id = a["part"].as_str().ok_or("нет part")?.to_string();
        let def = d.parts.get(&id).ok_or("такого узла нет")?.clone();
        let o = self
            .region
            .forge
            .order
            .clone()
            .filter(|o| o.kind == "service" && o.phase == "build")
            .ok_or("сначала положите оружие в ложемент")?;
        let fits = d.weapons.get(&o.recipe).is_some_and(|w| {
            w.slots
                .iter()
                .any(|s| s.slot == def.slot && s.opts.contains(&id))
        });
        if !fits {
            return Err("эта деталь сюда не встаёт".into());
        }
        if o.parts.iter().any(|p| p.slot == def.slot) {
            return Err("место занято: сначала снимите старый узел".into());
        }
        let (of, price) = self.forge_spare_price(&id).ok_or("такой детали нет")?;
        let have = *self.econ.accounts.get("player").unwrap_or(&0);
        if have < price {
            return Err(format!("узел стоит {price} кр, у вас {have} кр"));
        }
        for (good, g) in &of {
            self.forge_out(good, *g, "узел с полки")?;
        }
        self.pay_node(&d.node, price, &def.name.to_lowercase())?;
        self.order_mut()?.parts.push(Part {
            id: id.clone(),
            slot: def.slot.clone(),
            state: "tray".into(),
            q: SHOP_Q,
            fix: def.fix.len(),
            ..Part::default()
        });
        self.fact(
            "forge_insert",
            json!({"slot": def.slot, "part": id, "paid": price}),
        );
        Ok(json!({"slot": def.slot, "paid": price}))
    }

    // ----- what is fitted -----

    /// Who a module is fitted to, when it is within reach: `suit`, `ship`,
    /// `car:<id>`.
    fn fit_target(&self, car: Option<&str>, p: V3, want: &str) -> Res<String> {
        match want {
            "suit" => Ok("suit".into()),
            "ship" => {
                if dist(self.ship.to_system([4.6, 0.0, 1.0]), p) > 6.0 {
                    return Err("подойдите к сервисному люку корабля".into());
                }
                Ok("ship".into())
            }
            _ => {
                let mut best: Option<(f64, usize)> = None;
                for (i, c) in self.region.fleet.cars.iter().enumerate() {
                    if c.hidden || car.is_some_and(|x| x != c.id) {
                        continue;
                    }
                    let d = dist(c.pos, p);
                    if best.is_none_or(|b| d < b.0) {
                        best = Some((d, i));
                    }
                }
                let (dd, i) = best.ok_or("рядом нет машины")?;
                let half = self.fleet_def(i).map_or(2.0, |d| d.len * 0.5);
                if dd > half + 2.6 {
                    return Err("подойдите к машине".into());
                }
                let c = &self.region.fleet.cars[i];
                if c.speed() > 0.5 {
                    return Err("машина едет".into());
                }
                if !c.rented && c.owner != "player" {
                    return Err("это чужая машина: возьмите её в прокат".into());
                }
                Ok(format!("car:{}", c.id))
            }
        }
    }

    /// `forge_fit {thing?, car?}`: a module from the hands into the suit, a
    /// vehicle or the ship; what stood there comes into the hands.
    fn a_forge_fit(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let d = self.fdata();
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id),
            None => self.thing_in_hand(),
        }
        .filter(Thing::carried)
        .ok_or("в руках нет модуля")?;
        let id = t
            .module
            .as_ref()
            .and_then(|m| m["module"].as_str())
            .unwrap_or("")
            .to_string();
        let def = d.modules.get(&id).ok_or("это не модуль")?;
        if t.module.as_ref().is_some_and(|m| m["job"].is_string()) {
            return Err("сделано по наряду: сдайте на экране верстака".into());
        }
        let target = self.fit_target(a["car"].as_str(), p, &def.target)?;
        let spot = TLoc::Spot {
            place: format!("fit:{target}"),
            id: def.slot.clone(),
        };
        let was = self
            .region
            .person
            .things
            .iter()
            .find(|x| x.loc == spot)
            .map(|x| x.id.clone());
        self.thing_move(&t.id, spot);
        if let Some(w) = &was {
            self.thing_move(w, TLoc::Gone);
            self.thing_give(w);
        }
        self.forge_bonus_refresh();
        let effect: Value = module_effects(&d, t.module.as_ref().unwrap_or(&Value::Null))
            .into_iter()
            .map(|(k, _)| {
                let f = self.forge_bonus(&target, &k);
                (k, json!(f))
            })
            .collect::<serde_json::Map<_, _>>()
            .into();
        self.fact(
            "forge_fit",
            json!({"thing": t.id, "module": id, "target": target, "effect": effect, "was": was}),
        );
        Ok(json!({"target": target, "slot": def.slot, "effect": effect, "name": t.name}))
    }

    /// `forge_unfit {thing}`: a fitted module back into the hands.
    fn a_forge_unfit(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["thing"].as_str().ok_or("нет thing")?;
        let t = self.thing(id).ok_or("нет такой вещи")?;
        let TLoc::Spot { place, .. } = &t.loc else {
            return Err("это не установлено".into());
        };
        let target = place.strip_prefix("fit:").ok_or("это не установлено")?;
        let (kind, car) = target.split_once(':').unwrap_or((target, ""));
        self.fit_target((!car.is_empty()).then_some(car), p, kind)?;
        self.thing_to_hand(id)?;
        self.forge_bonus_refresh();
        self.fact("forge_unfit", json!({"thing": id, "target": target}));
        Ok(json!({"thing": id}))
    }

    // ----- the stand and the range -----

    fn at_stand(&self, a: &Value) -> Res<V3> {
        let p = self.actor_pos(a)?;
        let d = &self.region.forge.data;
        let (_, at) = self.spot(&d.place, &d.stand).ok_or("здесь нет стенда")?;
        let m = dist(at, p);
        if m > d.reach {
            return Err(format!("далеко до стенда: {m:.1} м, нужно {} м", d.reach));
        }
        Ok(p)
    }

    /// The rows of a thing's numbers: {what, name, unit, factory, value, best}.
    pub(crate) fn forge_rows(&self, kind: &str, module: &Value, g: i64) -> Vec<Value> {
        let d = &self.region.forge.data;
        let stat = |k: &str| d.raw["stats"][k].clone();
        let row = |k: &str, was: f64, now: f64, dec: i32| {
            let s = stat(k);
            let p = 10f64.powi(dec);
            json!({"what": k, "name": s["name"], "unit": s["unit"], "best": s["best"],
                   "factory": (was * p).round() / p, "value": (now * p).round() / p, "dec": dec})
        };
        if let Some(w) = d.weapons.get(kind) {
            let was = numbers(d, kind, &Value::Null);
            let now = numbers(d, kind, &module["parts"]);
            let f = |m: &BTreeMap<String, f64>, k: &str| m.get(k).copied().unwrap_or(0.0);
            let shots = |m: &BTreeMap<String, f64>| {
                (f(m, "battery").floor() / f(m, "cost").max(1.0)).floor()
            };
            let hit = |m: &BTreeMap<String, f64>| {
                f(m, "damage").floor().max(f(m, "charge_dmg").floor()) * f(m, "pellets").max(1.0)
            };
            // Milliradians to the width of a group at the range, cm: of a fan,
            // the whole fan.
            let cm = |m: &BTreeMap<String, f64>| (f(m, "spread") + f(m, "cone")) * 2.0 * 2.76;
            let g0: i64 = w
                .factory
                .values()
                .filter_map(|x| d.parts.get(x))
                .map(|x| x.g)
                .sum();
            return vec![
                row("range", f(&was, "range"), f(&now, "range"), 0),
                row("spread", cm(&was), cm(&now), 1),
                row("every", f(&was, "every"), f(&now, "every"), 2),
                row("damage", hit(&was), hit(&now), 0),
                row("shots", shots(&was), shots(&now), 0),
                row("heard", f(&was, "heard"), f(&now, "heard"), 0),
                row("draw", f(&was, "draw"), f(&now, "draw"), 2),
                row("g", g0 as f64 / 1000.0, g as f64 / 1000.0, 1),
            ];
        }
        let effects = module_effects(d, module);
        if effects.is_empty() {
            return Vec::new();
        }
        effects
            .iter()
            .map(|(k, f)| {
                let key = if k == "damage" {
                    "damage_in"
                } else {
                    k.as_str()
                };
                let base = stat(key)["base"].as_f64().unwrap_or(100.0);
                row(key, base, base * f, 1)
            })
            .chain([row("g", g as f64 / 1000.0, g as f64 / 1000.0, 1)])
            .collect()
    }

    /// `forge_stand {thing?}`: a weapon or a module onto the stand; it runs
    /// for ten seconds and is measured.
    fn a_forge_stand(&mut self, a: &Value) -> Res<Value> {
        self.at_stand(a)?;
        let d = self.fdata();
        if self.region.forge.stand.is_some() {
            return Err("стенд занят: снимите то, что на нём".into());
        }
        let good = |t: &Thing| {
            d.weapons.contains_key(&t.kind)
                || t.module.as_ref().is_some_and(|m| m["type"] == "module")
        };
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id),
            None => self
                .thing_in_hand()
                .filter(good)
                .or_else(|| self.forge_any_gun()),
        }
        .filter(|t| t.carried() && good(t))
        .ok_or("на стенд ставят оружие или модуль")?;
        self.thing_move(
            &t.id,
            TLoc::Spot {
                place: d.place.clone(),
                id: d.stand.clone(),
            },
        );
        self.region.forge.stand = Some(Stand {
            thing: t.id.clone(),
            name: t.name.clone(),
            t0: self.t,
            t1: self.t + d.stand_s,
            ..Stand::default()
        });
        self.fact("forge_stand", json!({"thing": t.id, "s": d.stand_s}));
        Ok(json!({"thing": t.id, "s": d.stand_s}))
    }

    /// `forge_stand_take`: off the stand, into the hands.
    fn a_forge_stand_take(&mut self, a: &Value) -> Res<Value> {
        self.at_stand(a)?;
        let s = self.region.forge.stand.clone().ok_or("стенд пуст")?;
        if !s.done {
            return Err("идёт прогон, это десять секунд".into());
        }
        self.thing_to_hand(&s.thing)?;
        self.region.forge.stand = None;
        Ok(json!({"thing": s.thing}))
    }

    fn forge_stand_done(&mut self) {
        let Some(s) = self.region.forge.stand.clone() else {
            return;
        };
        if s.done || self.t < s.t1 {
            return;
        }
        let Some(t) = self.thing(&s.thing) else {
            self.region.forge.stand = None;
            return;
        };
        let m = t.module.clone().unwrap_or(Value::Null);
        let mut rows = self.forge_rows(&t.kind, &m, t.g());
        let n: i64 = s.thing.trim_start_matches('t').parse().unwrap_or(0);
        for (i, r) in rows.iter_mut().enumerate() {
            // The instrument reads within two percent of the numbers.
            let e = (unit(hash3(self.seed ^ 0x57A4D, n, i as i64, 0), 3) - 0.5) * 0.04;
            let v = r["value"].as_f64().unwrap_or(0.0);
            let p = 10f64.powi(r["dec"].as_i64().unwrap_or(0) as i32 + 1);
            r["measured"] = json!((v * (1.0 + e) * p).round() / p);
        }
        if let Some(x) = self.region.forge.stand.as_mut() {
            x.rows = rows.clone();
            x.done = true;
        }
        self.forge_tested(&s.thing, json!({"stand": self.t}));
        self.fact("forge_measured", json!({"thing": s.thing, "rows": rows}));
    }

    /// The passport learns of a test; a weapon with an own part passes the
    /// story's step.
    fn forge_tested(&mut self, id: &str, how: Value) {
        let mut own = false;
        if let Some(x) = self.region.person.get_mut(id)
            && let Some(m) = x.module.as_mut()
        {
            m["tested"] = how;
            own = m["own"].as_bool() == Some(true);
        }
        if own {
            self.story_done("own_tested");
        }
    }

    // ----- the clock -----

    pub(crate) fn forge_tick(&mut self, dt: f64) {
        self.forge_machine();
        self.forge_arm_step();
        self.forge_stand_done();
        self.forge_shots();
        self.repair_tick(dt);
    }

    /// The machine lets its parts go one after another.
    fn forge_machine(&mut self) {
        let now = self.t;
        let mut out = Vec::new();
        if let Some(o) = self.region.forge.order.as_mut()
            && o.phase == "build"
        {
            for p in o.parts.iter_mut() {
                if p.state == "wait" && p.t0 <= now {
                    p.state = "making".into();
                }
                if p.state == "making" && p.t1 <= now {
                    p.state = "tray".into();
                    out.push(p.slot.clone());
                }
            }
        }
        if !out.is_empty() {
            for s in out {
                self.fact("forge_part", json!({"slot": s}));
            }
            self.forge_part_only();
        }
    }

    /// The arm puts and fastens one part at a time, then runs the check.
    fn forge_arm_step(&mut self) {
        let now = self.t;
        let Some(at) = self.region.forge.order.as_ref().and_then(|o| o.arm) else {
            return;
        };
        let d = self.fdata();
        let Some(o) = self.region.forge.order.as_mut() else {
            return;
        };
        if o.phase != "build" || now < at {
            return;
        }
        if o.parts.iter().all(|p| p.state == "fixed") {
            let _ = self.forge_finish();
            return;
        }
        let ready = |p: &Part| {
            matches!(p.state.as_str(), "tray" | "placed")
                && d.parts.get(&p.id).is_some_and(|x| {
                    x.needs.iter().all(|n| {
                        o.parts
                            .iter()
                            .find(|q| q.slot == *n)
                            .is_none_or(|q| q.state == "fixed")
                    })
                })
        };
        let Some(i) = o.parts.iter().position(ready) else {
            return;
        };
        let p = &mut o.parts[i];
        p.fixed = p.fix;
        p.state = "fixed".into();
        let slot = p.slot.clone();
        o.arm = Some(now + d.arm.s);
        self.fact("forge_place", json!({"slot": slot, "arm": true}));
    }

    // ----- the page's side -----

    pub(crate) fn forge_json(&self) -> Value {
        let f = &self.region.forge;
        let d = &f.data;
        let stock: Value = d
            .stock
            .keys()
            .map(|g| {
                (
                    g.clone(),
                    json!({"price": self.forge_piece_price(g), "units": self.net_stock(&d.node, g),
                           "free": self.forge_free(g)}),
                )
            })
            .collect::<serde_json::Map<_, _>>()
            .into();
        // The shelf's prices of the ready parts follow the market.
        let prices: Value = d
            .parts
            .iter()
            .filter_map(|(id, p)| {
                let r = p.ready.as_ref()?;
                Some((id.clone(), json!(self.forge_price(&r.good, r.price))))
            })
            .collect::<serde_json::Map<_, _>>()
            .into();
        // Any part for an opened weapon.
        let spares: Value = if f.order.as_ref().is_some_and(|o| o.kind == "service") {
            d.parts
                .keys()
                .filter_map(|id| Some((id.clone(), json!(self.forge_spare_price(id)?.1))))
                .collect::<serde_json::Map<_, _>>()
                .into()
        } else {
            Value::Null
        };
        let result = f
            .order
            .as_ref()
            .and_then(|o| o.thing.as_ref())
            .and_then(|id| self.region.person.get(id))
            .map_or(Value::Null, |t| self.forge_card(t));
        // What stands on the test stand, with its passport.
        let stand = f.stand.as_ref().map(|s| {
            let mut v = json!(s);
            if let Some(t) = self.region.person.get(&s.thing) {
                v["card"] = self.forge_card(t);
            }
            v
        });
        let mut fitted: Vec<Value> = Vec::new();
        let mut items: Vec<Value> = Vec::new();
        for t in &self.region.person.things {
            if let TLoc::Spot { place, id } = &t.loc
                && let Some(target) = place.strip_prefix("fit:")
            {
                fitted.push(
                    json!({"thing": t.id, "name": t.name, "target": target, "slot": id,
                                   "module": t.module}),
                );
            } else if t.carried()
                && (d.weapons.contains_key(&t.kind)
                    || t.module.as_ref().is_some_and(|m| m["type"].is_string()))
            {
                items.push(self.forge_card(t));
            }
        }
        json!({
            "t": self.t,
            "bench": {"order": f.order, "stock": stock, "prices": prices,
                      "arm_fee": d.arm.fee, "result": result, "spares": spares,
                      "gauge": self.forge_gauge()},
            "stand": stand, "range": f.range, "faces": f.faces, "fitted": fitted,
            "gun": self.forge_gun("carbine"), "pistol": self.forge_gun("pistol"),
            "pistol_battery": f.pistol, "pistol_parts": self.forge_gun_thing("pistol").and_then(|t| t.module.as_ref()).map(|m| m["parts"].clone()),
            "gun_parts": self.forge_gun_thing("carbine").and_then(|t| t.module.as_ref()).map(|m| m["parts"].clone()),
            "items": items, "bonus": f.bonus,
            "repairs": self.repair_json(), "jobs": self.jobs_json(),
        })
    }

    /// A made thing for a screen: its numbers against the factory's and its
    /// passport.
    fn forge_card(&self, t: &Thing) -> Value {
        let m = t.module.clone().unwrap_or(Value::Null);
        let weapon = self.region.forge.data.weapons.contains_key(&t.kind);
        json!({"id": t.id, "kind": if weapon { "weapon" } else { t.kind.as_str() },
               "name": t.name, "g": t.g(), "rows": self.forge_rows(&t.kind, &m, t.g()), "module": m})
    }

    // ----- the debugger -----

    pub(crate) fn forge_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "story_forge" || !STAGES.contains(&stage) {
            return None;
        }
        // A start begins with a free bench and free hands, whatever was
        // tried before it.
        self.region.forge.order = None;
        self.region.forge.stand = None;
        self.region.forge.range = Range::default();
        self.job_weapon_reset();
        self.region.person.things.retain(|t| {
            !matches!(t.loc, TLoc::Hand | TLoc::Hands)
                && !(t.carried() && t.kind == "ingot")
                && !matches!(&t.loc, TLoc::Spot { place, .. } if *place == self.region.forge.data.place)
        });
        match stage {
            // Before the camp's board: the story has begun, its job waits to be taken.
            "start" => {
                if let Some(i) = self.region.story.index("forge") {
                    self.region.story.runs[i] = super::story::Run {
                        status: "open".into(),
                        ..Default::default()
                    };
                }
                let _ = self.story_begin("forge");
                return Some(Ok(json!({"place": "camp", "terminal": "camp_jobs"})));
            }
            "make" => {
                self.forge_story(5);
                self.forge_give(2);
            }
            "build" => {
                self.forge_story(5);
                self.forge_give(2);
                self.forge_quick("carbine", json!({}), false);
            }
            "range" | "stand" => {
                self.forge_story(6);
                self.forge_give(2);
                self.forge_quick("carbine", json!({}), true);
                let made = self.region.forge.order.take().and_then(|o| o.thing);
                if let Some(t) = made.and_then(|id| self.thing(&id)) {
                    self.forge_strap(&t);
                    // A start of the debugger: what hung here before is gone.
                    let hangs = |x: &Thing| x.loc == TLoc::Sling && x.id != t.id;
                    self.region.person.things.retain(|x| !hangs(x));
                    self.thing_move(&t.id, TLoc::Sling);
                    self.forge_cell(&t.kind, true);
                }
            }
            // At the lane with a pistol of the own alloy, a crystal in its coil.
            "pistol" => {
                self.forge_give(1);
                self.forge_quick(
                    "pistol",
                    json!({"coil": "p_coil_strong", "barrel": "p_barrel_long"}),
                    true,
                );
                let made = self.region.forge.order.take().and_then(|o| o.thing);
                if let Some(id) = made {
                    self.thing_move(&id, TLoc::Hand);
                    self.forge_cell("pistol", true);
                }
            }
            // A ready governor in the hands: the vehicle's one by the own
            // rover in the yard, the ship's one under its service hatch.
            "fit" | "ship" => {
                self.forge_give(1);
                let id = if stage == "ship" {
                    "thrust"
                } else {
                    "governor"
                };
                self.forge_quick(id, json!({}), true);
                let made = self.region.forge.order.take().and_then(|o| o.thing);
                if let Some(id) = made {
                    self.thing_give(&id);
                }
                if stage == "fit" {
                    return Some(self.repair_setup(stage));
                }
            }
            "truck" | "garage" => return Some(self.repair_setup(stage)),
            // A guard's carbine that does not fire, in the cradle.
            "broken" => {
                let is = |j: &data::JobDef| j.kind == "weapon";
                let i = self.region.forge.data.jobs.iter().position(is);
                self.job_begin(i.unwrap_or(0));
            }
            _ => return None,
        }
        Some(Ok(json!({"place": self.region.forge.data.place})))
    }

    /// The forge's story at one of its steps.
    fn forge_story(&mut self, step: usize) {
        let _ = self.story_begin("forge");
        if let Some(i) = self.region.story.index("forge") {
            self.region.story.runs[i].step = step;
        }
    }

    /// Ingots of the player's own melt into the pack.
    pub(crate) fn forge_give(&mut self, n: usize) {
        for _ in 0..n {
            self.thing_make(
                "ingot",
                json!({"good": "alloy", "quality": 640, "name": "Слиток сплава",
                       "module": {"by": "player", "vein": "Забой 1, лагерь старателей"}}),
                TLoc::Pack,
            );
        }
    }

    /// The debugger's bench: an order loaded from the pack, the machine's
    /// work done; `all`: assembled as well.
    pub(crate) fn forge_quick(&mut self, recipe: &str, opts: Value, all: bool) {
        let d = self.fdata();
        let (Some((_, at)), Some(pl)) = (self.spot(&d.place, &d.spot), self.places.get(&d.place))
        else {
            return;
        };
        let eye = mad(mad(at, pl.frame.y, 1.6), pl.frame.x, -1.2);
        let mut a = json!({"actor_pos": eye, "recipe": recipe, "opts": opts});
        if self.a_forge_choose(&a).is_err() {
            return;
        }
        // From the pack first, the rest from the shelf over the machine.
        loop {
            while self.a_forge_load(&a).is_ok() {}
            let lacks = self.region.forge.order.as_ref().and_then(|o| {
                let n = o.need.iter().find(|n| n.have < n.least)?;
                Some(n.good.clone())
            });
            let Some(good) = lacks else { break };
            a["good"] = json!(good);
            if self.a_forge_buy(&a).is_err() {
                break;
            }
        }
        let _ = self.a_forge_start(&a);
        let now = self.t;
        let Ok(o) = self.order_mut() else { return };
        for p in o.parts.iter_mut() {
            p.state = "tray".into();
            p.t1 = p.t1.min(now);
        }
        o.t1 = now;
        let slots: Vec<(String, usize)> = o.parts.iter().map(|p| (p.slot.clone(), p.fix)).collect();
        if !all {
            return;
        }
        a["off"] = json!([0.0, 0.0, 0.0]);
        a["k"] = json!(0.9);
        for (s, n) in slots {
            a["slot"] = json!(s);
            let _ = self.a_forge_place(&a);
            for _ in 0..n {
                let _ = self.a_forge_fasten(&a);
            }
        }
        let _ = self.forge_finish();
    }
}
