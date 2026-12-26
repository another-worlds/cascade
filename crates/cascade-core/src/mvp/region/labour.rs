//! Work at the machines of the nodes: every step of the chain by hand.
//!
//! The drill at a face ([`drill`]), the scales that buy ore, the crucible
//! at a furnace ([`melt`]), the press and the planting post ([`shop`]), and
//! the boards' norms for all of it. Each work moves real grams: a node's
//! stock counts whole thousandths of a unit, what does not make one yet lies
//! on the shop's floor (`floor`) and is not lost. Pay is whole credits from
//! the node's account; in the prison the same work takes time off instead.
//!
//! The numbers are data (`data/mvp-labour.json`).
use super::super::World;
use super::super::economy::Res;
use super::super::math::dist;
use super::Region;
use super::person::{REACH, TLoc, Thing};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

pub mod drill;
pub mod melt;
pub mod shop;
#[cfg(test)]
mod tests;

/// The debugger's starts of this part (scenario `story_forge`).
pub const STAGES: &[&str] = &["vein", "scale", "furnace", "press", "planter"];

/// The part's data compiled into the core.
pub const LABOUR_JSON: &str = include_str!("../../../data/mvp-labour.json");

/// How the bit and the rock answer each other.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct DrillDef {
    pub reach: f64,
    pub push: f64,
    pub cool: f64,
    pub jerk: f64,
    /// How much the layers of a lump and the lumps themselves differ.
    pub layer: f64,
    pub own: f64,
    pub res_min: f64,
    pub res_max: f64,
    /// The crack: its width, how much softer it is, how much quicker.
    pub seam_w: f64,
    pub seam_soft: f64,
    pub seam_rate: f64,
    /// Over the green: quicker, and quality lost a second.
    pub hot_rate: f64,
    pub hot_loss: f64,
    /// In the middle of the green: quality won a second, and at most.
    pub even_gain: f64,
    pub even_max: f64,
    pub regrow_s: f64,
    pub regrow_far: f64,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct OreDef {
    pub name: String,
    pub res: f64,
    pub jerk: f64,
    pub green: [f64; 2],
    pub burst: f64,
    /// Seconds in the green for a whole lump.
    pub hold: f64,
    /// The thing it comes off as.
    pub thing: String,
    pub note: String,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct BuyDef {
    /// Times the bulk price of the same weight.
    pub by_weight: i64,
    pub crystal: i64,
    /// Seconds off a sentence for a piece, and for one of the rich vein.
    pub merit: i64,
    pub merit_rich: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct MetalDef {
    pub metal: String,
    pub name: String,
    pub melts: f64,
    pub band: [f64; 2],
    pub burns: f64,
}

/// The crucible: temperatures in °C, times in seconds, masses in grams.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct MeltDef {
    pub metals: BTreeMap<String, MetalDef>,
    pub cold: f64,
    pub base: f64,
    pub span: f64,
    pub tau_up: f64,
    pub tau_down: f64,
    /// What the blow does to the heat: with much dirt, and with none.
    pub flare: f64,
    pub chill: f64,
    pub melt_s: f64,
    pub clean_s: f64,
    pub yield_fast: f64,
    pub yield_clean: f64,
    pub burn_s: f64,
    pub dirt_cost: f64,
    pub even_gain: f64,
    pub chunks: usize,
    pub flow: f64,
    pub tilt_s: f64,
    pub back_s: f64,
    pub mould: i64,
    pub mould_max: i64,
    pub ingot_min: i64,
    pub cool_s: f64,
    pub touch: f64,
    pub shift_g: i64,
    pub shift_pay: i64,
    pub shift_best: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct ProgramDef {
    pub id: String,
    pub name: String,
    pub tons: i64,
    pub down_s: f64,
    /// How far off, mm, and how much turned, degrees, still makes a part.
    pub off: f64,
    pub skew: f64,
    pub quality: i64,
    /// The press says nothing of it: it goes onto the chain, the stand decides
    /// (sever.rs), and pays so much.
    #[serde(default)]
    pub hangs: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct PressDef {
    pub blank_metal: i64,
    pub blank_cu: i64,
    pub part_g: i64,
    pub pay: i64,
    pub hands_s: f64,
    pub up_s: f64,
    pub programs: Vec<ProgramDef>,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct PlantDef {
    pub tray_g: i64,
    pub full: i64,
    pub good: [i64; 2],
    pub flow: i64,
    pub over: i64,
    pub slots: usize,
    pub pay: i64,
    pub grow_s: f64,
}

/// A norm on a board.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct JobDef {
    pub id: String,
    pub node: String,
    /// The place whose board offers it.
    pub board: String,
    /// `ore`, `melt`, `part` or `tray`.
    pub kind: String,
    pub good: String,
    pub need: i64,
    /// `g` or `n`.
    pub unit: String,
    pub title: String,
    pub text: String,
    pub pay: i64,
    pub rep: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct LabourData {
    pub drill: DrillDef,
    pub stands: StandsDef,
    pub ores: BTreeMap<String, OreDef>,
    pub buy: BuyDef,
    pub melt: MeltDef,
    pub press: PressDef,
    pub plant: PlantDef,
    pub jobs: Vec<JobDef>,
}

impl LabourData {
    pub fn load() -> LabourData {
        serde_json::from_str(LABOUR_JSON).expect("data/mvp-labour.json parses")
    }
}

/// Stands with hand drills, two on each, by the faces that have no shelf
/// of tools near.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct StandsDef {
    /// The heights of the shelves, m.
    pub shelves: Vec<f64>,
    pub at: Vec<StandDef>,
}

/// One stand: the middle of its foot in the place, the way it turns, degrees.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct StandDef {
    pub place: String,
    pub pos: [f64; 3],
    pub yaw: f64,
}

/// A norm in this world.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Job {
    /// `open`, `active`, `done`.
    pub status: String,
    pub have: i64,
    pub ended: f64,
}

/// A norm comes back to its board after this long, s.
const JOB_BACK_S: f64 = 420.0;

#[derive(Clone, Debug, Default)]
pub struct Labour {
    pub seed: u64,
    pub data: LabourData,
    /// Faces that were touched, by "place/spot".
    pub veins: BTreeMap<String, drill::Vein>,
    pub drill: drill::Drill,
    pub furnaces: Vec<melt::Furnace>,
    pub presses: Vec<shop::Press>,
    pub planters: Vec<shop::Planter>,
    /// Grams on the shops' floors that make no whole thousandth yet, by "node/good".
    pub floor: BTreeMap<String, i64>,
    /// The last receipt of every scale, by "place/spot".
    pub receipts: BTreeMap<String, Value>,
    pub papers: u64,
    pub jobs: Vec<Job>,
    looked: f64,
    /// The stands have got their drills.
    stood: bool,
}

impl Labour {
    pub fn new(seed: u64, _r: &Region, places: &super::super::places::Places) -> Labour {
        let data = LabourData::load();
        let mut l = Labour {
            seed,
            jobs: data
                .jobs
                .iter()
                .map(|_| Job {
                    status: "open".into(),
                    ..Job::default()
                })
                .collect(),
            data,
            ..Labour::default()
        };
        let of = |v: &Value, k: &str| v[k].as_str().unwrap_or("").to_string();
        for (pid, p) in &places.list {
            for s in p
                .spots
                .iter()
                .filter(|s| s["kind"].as_str() == Some("machine"))
            {
                let id = of(s, "id");
                // The tray, the rack: the intake that names this machine.
                let feed = p.spots.iter().find(|x| {
                    x["kind"].as_str() == Some("intake") && x["machine"].as_str() == Some(&id)
                });
                match s["type"].as_str() {
                    Some("furnace") => {
                        let Some(f) = feed else { continue };
                        let ore = f["goods"]
                            .as_array()
                            .and_then(|g| {
                                g.iter()
                                    .filter_map(Value::as_str)
                                    .find(|g| l.data.melt.metals.contains_key(*g))
                            })
                            .unwrap_or("")
                            .to_string();
                        l.furnaces.push(melt::Furnace {
                            place: pid.clone(),
                            spot: id,
                            tray: of(f, "id"),
                            ore,
                            state: "idle".into(),
                            temp: l.data.melt.cold,
                            ..melt::Furnace::default()
                        });
                    }
                    Some("press") => {
                        let Some(f) = feed else { continue };
                        l.presses.push(shop::Press {
                            place: pid.clone(),
                            spot: id,
                            rack: of(f, "id"),
                            ..shop::Press::default()
                        });
                    }
                    Some("planter") => {
                        let shelf = p
                            .spots
                            .iter()
                            .find(|x| {
                                x["kind"].as_str() == Some("shelf") && of(x, "id").contains("seeds")
                            })
                            .map_or(String::new(), |x| of(x, "id"));
                        l.planters.push(shop::Planter {
                            place: pid.clone(),
                            spot: id,
                            shelf,
                            slots: vec![None; l.data.plant.slots],
                            ..shop::Planter::default()
                        });
                    }
                    _ => {}
                }
            }
        }
        l
    }
}

/// The part's own data for the page (`region().labour`).
pub fn fixed() -> Value {
    serde_json::from_str(LABOUR_JSON).unwrap_or(Value::Null)
}

impl World {
    pub(crate) fn labour_tick(&mut self, dt: f64) {
        self.drill_tick(dt);
        self.melt_tick(dt);
        self.press_tick(dt);
        self.plant_tick(dt);
        let t = self.t;
        if t - self.region.labour.looked < 0.5 {
            return;
        }
        self.region.labour.looked = t;
        if !std::mem::replace(&mut self.region.labour.stood, true) {
            self.stands_fill();
        }
        for j in self.region.labour.jobs.iter_mut() {
            if j.status == "done" && t - j.ended > JOB_BACK_S {
                *j = Job {
                    status: "open".into(),
                    ..Job::default()
                };
            }
        }
        if self.story_active("forge") && self.own_chunks("ore_ti") >= 4 {
            self.story_done("chunks_ready");
        }
    }

    /// Lays the drills on their stands, once a world.
    fn stands_fill(&mut self) {
        let d = &self.region.labour.data.stands;
        let mut at = Vec::new();
        for s in &d.at {
            let Some(p) = self.places.get(&s.place) else {
                continue;
            };
            for h in &d.shelves {
                let pos = p.frame.to_system([s.pos[0], s.pos[1] + h, s.pos[2]]);
                at.push((pos, s.yaw.to_radians()));
            }
        }
        for (pos, yaw) in at {
            self.thing_make("drill", json!({}), TLoc::World { pos, yaw });
        }
    }

    pub(crate) fn labour_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "labour_look" => self.a_labour_look(a),
            "labour_drill" => self.a_labour_drill(a),
            "labour_pick" => self.a_labour_pick(a),
            "labour_weigh" => self.a_labour_weigh(a),
            "labour_unweigh" => self.a_labour_unweigh(a),
            "labour_sell" => self.a_labour_sell(a),
            "labour_load" => self.a_labour_load(a),
            "labour_unload" => self.a_labour_unload(a),
            "labour_melt" => self.a_labour_melt(a),
            "labour_press" => self.a_labour_press(a),
            "labour_plant" => self.a_labour_plant(a),
            "labour_job" => self.a_labour_job(a),
            _ => return None,
        })
    }

    // ----- grams -----

    fn unit_g(&self, good: &str) -> i64 {
        // A thousandth of a unit is `unit_kg` grams.
        self.region
            .data
            .goods
            .get(good)
            .map_or(1_000, |g| g.unit_kg)
            .max(1)
    }

    pub(super) fn good_short(&self, good: &str) -> String {
        self.region
            .data
            .goods
            .get(good)
            .map_or(good.to_string(), |g| g.short.to_lowercase())
    }

    /// Grams from a shop's floor into its node's stock: whole thousandths go
    /// in, the rest (and what has no room) waits on the floor.
    pub(super) fn grams_to_net(&mut self, node: &str, good: &str, g: i64, why: &str) {
        if g <= 0 {
            return;
        }
        let per = self.unit_g(good);
        let key = format!("{node}/{good}");
        let have = self.region.labour.floor.get(&key).copied().unwrap_or(0) + g;
        let n = have / per;
        let gave = if n > 0 {
            (self.net_give(node, good, n as f64 / 1000.0, why) * 1000.0).round() as i64
        } else {
            0
        };
        self.region.labour.floor.insert(key, have - gave * per);
    }

    /// Grams out of a node's stock for the work: whole thousandths come out,
    /// what is over waits on the floor.
    pub(super) fn grams_from_net(&mut self, node: &str, good: &str, g: i64, why: &str) -> Res<()> {
        let per = self.unit_g(good);
        let key = format!("{node}/{good}");
        let have = self.region.labour.floor.get(&key).copied().unwrap_or(0);
        let n = ((g - have).max(0) + per - 1) / per;
        if n > 0 {
            self.net_take(node, good, n as f64 / 1000.0, why)
                .map_err(|_| format!("на складе нет: {}", self.good_short(good)))?;
        }
        self.region.labour.floor.insert(key, have + n * per - g);
        Ok(())
    }

    // ----- chunks in the hands, the box and the pack -----

    /// The ore thing an action means: `thing`, else what the hand holds, else
    /// the first one in the carried box, else in the pack.
    pub(super) fn ore_on_me(&self, a: &Value, goods: &[&str]) -> Res<Thing> {
        let fits = |t: &Thing| {
            self.thing_def(&t.kind).is_some_and(|d| d.class == "ore")
                && t.good.as_deref().is_some_and(|g| goods.contains(&g))
        };
        let things = &self.region.person.things;
        let mine = |t: &Thing| {
            t.carried()
                || matches!(&t.loc, TLoc::Box { id }
                    if things.iter().any(|b| b.id == *id && b.carried()))
        };
        if let Some(id) = a["thing"].as_str() {
            let t = self.thing(id).ok_or("нет такой вещи")?;
            if !mine(&t) {
                return Err("это не у вас".into());
            }
            return if fits(&t) {
                Ok(t)
            } else {
                Err("этого здесь не берут".into())
            };
        }
        let rank = |t: &Thing| match t.loc {
            TLoc::Hand | TLoc::Hands => 0,
            TLoc::Box { .. } => 1,
            _ => 2,
        };
        let mut list: Vec<&Thing> = things.iter().filter(|t| mine(t) && fits(t)).collect();
        list.sort_by_key(|t| rank(t));
        if let Some(t) = list.first() {
            return Ok((*t).clone());
        }
        let names: Vec<String> = goods.iter().map(|g| self.good_short(g)).collect();
        Err(format!("нечего класть: здесь берут {}", names.join(", ")))
    }

    /// A thing from a machine or the ground to the person: the hand when it
    /// is free, else the pack.
    pub(super) fn ore_to_me(&mut self, id: &str) -> Res<Value> {
        let t = self.thing(id).ok_or("нет такой вещи")?;
        if self.thing_in_hand().is_none() {
            return self.thing_to_hand(id);
        }
        let to = self.stow_place(&t).ok_or("в рюкзаке нет места")?;
        self.thing_move(id, to.clone());
        Ok(json!({"thing": id, "to": to}))
    }

    /// Is there room for one more thing of a kind in a box?
    pub(super) fn box_room(&self, id: &str, kind: &str) -> bool {
        let Some(b) = self.thing(id) else {
            return false;
        };
        let cap = self.thing_def(&b.kind).map_or(0.0, |d| d.cap);
        let used: f64 = self
            .region
            .person
            .things
            .iter()
            .filter(|x| matches!(&x.loc, TLoc::Box { id: i } if i == id))
            .map(|x| self.thing_def(&x.kind).map_or(0.0, |d| d.vol))
            .sum();
        used + self.thing_def(kind).map_or(0.0, |d| d.vol) <= cap + 1e-9
    }

    /// `labour_pick {thing, box?}`: with the drill in one hand the other
    /// takes a chunk off the ground: into the pack, or into a box that stands
    /// near.
    fn a_labour_pick(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["thing"].as_str().ok_or("нет thing")?;
        let t = self.thing(id).ok_or("нет такой вещи")?;
        let class = self
            .thing_def(&t.kind)
            .map(|d| d.class.clone())
            .unwrap_or_default();
        if !matches!(class.as_str(), "ore" | "ingot" | "part") || t.owner.is_some() {
            return Err("это берут рукой".into());
        }
        if !matches!(t.loc, TLoc::World { .. }) {
            return Err("этой вещи здесь нет".into());
        }
        let at = self.thing_pos(&t).ok_or("этой вещи здесь нет")?;
        let d = dist(at, p);
        if d > REACH {
            return Err(format!("далеко: {d:.1} м, нужно {REACH} м"));
        }
        if let Some(b) = a["box"].as_str() {
            let bt = self.thing(b).ok_or("нет такого ящика")?;
            let bp = self.thing_pos(&bt).ok_or("ящика здесь нет")?;
            if dist(bp, p) > REACH {
                return Err("далеко до ящика".into());
            }
            if !self.box_room(b, &t.kind) {
                return Err("ящик полон".into());
            }
            self.thing_move(id, TLoc::Box { id: b.into() });
            return Ok(json!({"thing": id, "to": {"at": "box", "id": b}}));
        }
        let to = self
            .stow_place(&t)
            .ok_or("рюкзак полон: отнесите куски в машину или на весы")?;
        self.thing_move(id, to.clone());
        let (vol, max) = self.pack_volume();
        Ok(json!({"thing": id, "to": to, "vol": vol, "vol_max": max}))
    }

    /// Chunks of an ore that the player mined and holds: on the body, in the
    /// box in the hands or beside, in a vehicle of theirs.
    fn own_chunks(&self, good: &str) -> usize {
        let things = &self.region.person.things;
        let car = |c: &str| {
            self.fleet_index(c).is_some_and(|i| {
                let v = &self.region.fleet.cars[i];
                v.rented || v.owner == "player"
            })
        };
        let held = |l: &TLoc| match l {
            TLoc::Car { car: c } => car(c),
            TLoc::Box { id } => things.iter().any(|b| {
                b.id == *id
                    && (b.carried()
                        || match &b.loc {
                            TLoc::Car { car: c } => car(c),
                            TLoc::World { pos, .. } => {
                                self.person_at().is_some_and(|e| dist(e, *pos) < 12.0)
                            }
                            _ => false,
                        })
            }),
            _ => false,
        };
        things
            .iter()
            .filter(|t| t.kind == "chunk" && t.good.as_deref() == Some(good))
            .filter(|t| {
                t.module
                    .as_ref()
                    .is_some_and(|m| m["by"] == json!("player"))
            })
            .filter(|t| t.carried() || held(&t.loc))
            .count()
    }

    // ----- the scales -----

    /// A scale: an intake of a node that is not the tray of a machine.
    fn scale_of(&self, a: &Value) -> Res<(String, String, Vec<String>, String)> {
        let p = self.actor_pos(a)?;
        let place = a["place"].as_str().ok_or("нет place")?;
        let id = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self.spot(place, id).ok_or("нет таких весов")?;
        if s["kind"].as_str() != Some("intake") || s["machine"].is_string() {
            return Err("это не весы".into());
        }
        let d = dist(at, p);
        if d > REACH + 0.4 {
            return Err(format!("далеко до весов: {d:.1} м"));
        }
        let goods = s["goods"]
            .as_array()
            .map(|g| {
                g.iter()
                    .filter_map(Value::as_str)
                    .map(str::to_string)
                    .collect()
            })
            .unwrap_or_default();
        let node = self.node_of_place(place).ok_or("весы не при деле")?;
        Ok((place.into(), id.into(), goods, node))
    }

    /// What a node pays for a piece of ore by weight and quality, credits.
    pub fn ore_pay(&self, kind: &str, good: &str, g: i64, q: i64) -> i64 {
        let b = &self.region.labour.data.buy;
        let q = 500 + q.clamp(0, 1_000);
        let (top, low) = if kind == "crystal" {
            (b.crystal * g * q, 2_000 * 1_000)
        } else {
            let base = self.region.data.goods.get(good).map_or(0, |x| x.base);
            (
                b.by_weight * base * g * q,
                self.unit_g(good) * 1_000 * 1_000,
            )
        };
        (top + low - 1) / low.max(1)
    }

    /// What the scales give for a thing on the plate: what came out of a
    /// container is bought by weight, no more (tare.rs).
    fn piece_pay(&self, t: &Thing) -> i64 {
        let good = t.good.as_deref().unwrap_or("");
        if t.module.as_ref().is_some_and(|m| m["from"] == "crate") {
            let base = self.region.data.goods.get(good).map_or(0, |x| x.base);
            base * t.g() / (self.unit_g(good) * 1000).max(1)
        } else {
            self.ore_pay(&t.kind, good, t.g(), t.quality.unwrap_or(500))
        }
    }

    /// `labour_weigh {place, spot, thing?, all?}`: ore from the hand, the box
    /// or the pack onto the scale's plate; `all` puts everything it takes.
    fn a_labour_weigh(&mut self, a: &Value) -> Res<Value> {
        let (place, id, goods, _) = self.scale_of(a)?;
        let list: Vec<&str> = goods.iter().map(String::as_str).collect();
        let mut put = Vec::new();
        loop {
            let t = match self.ore_on_me(a, &list) {
                Ok(t) => t,
                Err(e) if put.is_empty() => return Err(e),
                Err(_) => break,
            };
            self.thing_move(
                &t.id,
                TLoc::Spot {
                    place: place.clone(),
                    id: id.clone(),
                },
            );
            put.push(t.id);
            if a["all"].as_bool() != Some(true) || a["thing"].is_string() {
                break;
            }
        }
        let on = self.things_at_spot(&place, &id);
        Ok(json!({"put": put, "n": on.len(), "g": on.iter().map(Thing::g).sum::<i64>()}))
    }

    /// `labour_unweigh {place, spot}`: the last piece back.
    fn a_labour_unweigh(&mut self, a: &Value) -> Res<Value> {
        let (place, id, _, _) = self.scale_of(a)?;
        let t = self
            .things_at_spot(&place, &id)
            .pop()
            .ok_or("на весах пусто")?;
        self.ore_to_me(&t.id)?;
        Ok(json!({"thing": t.id}))
    }

    /// `labour_sell {place, spot}`: the plate tips into the hopper: grams
    /// into the node's stock, credits by weight and quality, a receipt.
    fn a_labour_sell(&mut self, a: &Value) -> Res<Value> {
        let (place, id, _, node) = self.scale_of(a)?;
        let on = self.things_at_spot(&place, &id);
        if on.is_empty() {
            return Err("на весах пусто".into());
        }
        // Room in the hopper for every good, or nothing goes.
        let mut grams: BTreeMap<String, i64> = BTreeMap::new();
        for t in &on {
            *grams.entry(t.good.clone().unwrap_or_default()).or_default() += t.g();
        }
        for (g, n) in &grams {
            let cap = self
                .region
                .data
                .node(&node)
                .and_then(|d| d.cap.get(g))
                .copied();
            if let Some(cap) = cap
                && (cap - self.net_stock(&node, g)) * 1000.0 * (self.unit_g(g) as f64) < *n as f64
            {
                return Err(format!("бункер полон: {}", self.good_short(g)));
            }
        }
        let held = self.prison_holds();
        let buy = self.region.labour.data.buy.clone();
        let (mut lines, mut pay, mut merit, mut all) = (Vec::new(), 0, 0, 0);
        for t in &on {
            let good = t.good.clone().unwrap_or_default();
            let q = t.quality.unwrap_or(500);
            let m = t.module.clone().unwrap_or(Value::Null);
            let sum = if held { 0 } else { self.piece_pay(t) };
            if held {
                merit += if m["rich"] == json!(true) {
                    buy.merit_rich
                } else {
                    buy.merit
                };
            }
            pay += sum;
            all += t.g();
            lines.push(json!({"name": t.name, "good": good, "g": t.g(), "q": q, "pay": sum}));
            self.thing_gone(&t.id, "в бункер");
        }
        for (g, n) in &grams {
            self.grams_to_net(&node, g, *n, "сдано на весах");
        }
        if pay > 0 {
            self.pay(&format!("n:{node}"), "player", pay, "сдана руда")?;
        }
        if merit > 0 {
            self.prison_merit(merit, "забой");
        }
        for t in &on {
            // A norm is for what was dug, not for what was bought.
            if t.module.as_ref().is_some_and(|m| m["from"] == "crate") {
                continue;
            }
            let whole = t.module.as_ref().is_none_or(|m| m["whole"] != json!(false));
            let good = t.good.clone().unwrap_or_default();
            // Norms in kilograms take everything, norms in pieces only whole ones.
            self.labour_did("ore", &node, &format!("{good}:g"), t.g());
            if whole {
                self.labour_did("ore", &node, &format!("{good}:n"), 1);
            }
        }
        let t = self.t;
        let l = &mut self.region.labour;
        l.papers += 1;
        let r = json!({"n": l.papers, "t": t, "lines": lines, "g": all, "pay": pay,
            "merit_s": merit});
        l.receipts.insert(format!("{place}/{id}"), r.clone());
        self.fact(
            "sold_ore",
            json!({"place": place, "node": node, "grams": all, "pay": pay, "merit_s": merit}),
        );
        Ok(r)
    }

    // ----- the boards' norms -----

    /// `labour_job {job, quit?, wrist?}`: take a norm at its board, or give
    /// it up.
    fn a_labour_job(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["job"].as_str().ok_or("нет job")?;
        let i = self
            .region
            .labour
            .data
            .jobs
            .iter()
            .position(|j| j.id == id)
            .ok_or("нет такой нормы")?;
        let d = self.region.labour.data.jobs[i].clone();
        if a["quit"].as_bool() == Some(true) {
            self.region.labour.jobs[i] = Job {
                status: "open".into(),
                ..Job::default()
            };
            return Ok(json!({"job": d.id, "status": "open"}));
        }
        if a["wrist"].as_bool() != Some(true) {
            let (place, _) = self.at_terminal_within(p, "jobs", 2.8)?;
            if place != d.board {
                return Err("эта норма на другой доске".into());
            }
        }
        match self.region.labour.jobs[i].status.as_str() {
            "active" => return Err("норма уже ваша".into()),
            "done" => return Err("норма закрыта, новая будет позже".into()),
            _ => {}
        }
        self.labour_job_begin(&d.id);
        Ok(json!({"job": d.id, "status": "active"}))
    }

    fn labour_job_begin(&mut self, id: &str) {
        let l = &mut self.region.labour;
        if let Some(i) = l.data.jobs.iter().position(|j| j.id == id) {
            l.jobs[i] = Job {
                status: "active".into(),
                ..Job::default()
            };
            self.fact("norm", json!({"job": id, "status": "active"}));
        }
    }

    /// Work was done at a node: the norms count it, a full one pays.
    pub(super) fn labour_did(&mut self, kind: &str, node: &str, what: &str, n: i64) {
        for i in 0..self.region.labour.jobs.len() {
            let d = self.region.labour.data.jobs[i].clone();
            let j = &mut self.region.labour.jobs[i];
            let same = d.kind == kind
                && d.node == node
                && (kind != "ore" || format!("{}:{}", d.good, d.unit) == what);
            if j.status != "active" || !same {
                continue;
            }
            j.have += n;
            if j.have < d.need {
                continue;
            }
            j.status = "done".into();
            j.ended = self.t;
            let org = self
                .region
                .data
                .node(node)
                .map_or(String::new(), |x| x.org.clone());
            let why = format!("норма: {}", d.title);
            let _ = self.pay(&format!("n:{node}"), "player", d.pay, &why);
            self.law_rep(&org, d.rep, &d.title);
            self.fact("norm", json!({"job": d.id, "status": "done", "pay": d.pay}));
            let who = self
                .region
                .data
                .orgs
                .get(&org)
                .map_or(String::new(), |o| o.name.clone());
            let text = format!("Норма закрыта: {}. Начислено {} кр.", d.title, d.pay);
            self.message(&who, &text, "");
        }
    }

    // ----- the page's side -----

    pub(crate) fn labour_json(&self) -> Value {
        let l = &self.region.labour;
        let mut stations: Vec<Value> = (0..l.furnaces.len())
            .map(|i| self.furnace_json(i))
            .collect();
        stations.extend((0..l.presses.len()).map(|i| self.press_json(i)));
        stations.extend((0..l.planters.len()).map(|i| self.plant_json(i)));
        for (place, s, _) in self.spots_of("intake") {
            if s["machine"].is_string() {
                continue;
            }
            let id = s["id"].as_str().unwrap_or("");
            let on: Vec<Value> = self
                .things_at_spot(&place, id)
                .iter()
                .map(|t| {
                    let (g, q) = (t.g(), t.quality.unwrap_or(500));
                    let good = t.good.clone().unwrap_or_default();
                    json!({"id": t.id, "kind": t.kind, "name": t.name, "good": good, "g": g,
                        "q": q, "pay": self.piece_pay(t)})
                })
                .collect();
            stations.push(json!({"place": place, "spot": id, "kind": "intake",
                "goods": s["goods"], "load": on,
                "state": if on.is_empty() { "idle" } else { "weigh" },
                "receipt": l.receipts.get(&format!("{place}/{id}"))}));
        }
        let jobs: Vec<Value> = l
            .data
            .jobs
            .iter()
            .zip(&l.jobs)
            .map(|(d, j)| {
                let org = self.region.data.node(&d.node).map(|n| n.org.clone());
                json!({"id": d.id, "node": d.node, "board": d.board, "org": org,
                    "title": d.title, "text": d.text, "pay": d.pay, "rep": d.rep,
                    "status": j.status, "have": j.have, "need": d.need, "unit": d.unit,
                    "steps": if j.status == "active" { self.job_steps(d, j) } else { json!([]) },
                    "act": {"kind": "labour_job", "job": d.id},
                    "drop": {"kind": "labour_job", "job": d.id, "quit": true}})
            })
            .collect();
        let veins: serde_json::Map<String, Value> = l
            .veins
            .iter()
            .map(|(k, v)| {
                let gone: Vec<usize> = (0..drill::LUMPS).filter(|i| v.gone[*i].is_some()).collect();
                (k.clone(), json!({"rev": v.rev, "gone": gone}))
            })
            .collect();
        obj!({"stations": stations, "jobs": jobs, "veins": veins, "mined": l.drill.count,
            "held": self.prison_holds()})
    }

    /// The two lines of a norm at work: how it is done, how much of it is.
    fn job_steps(&self, d: &JobDef, j: &Job) -> Value {
        let begun = j.have > 0
            || d.kind == "ore"
                && self
                    .region
                    .person
                    .things
                    .iter()
                    .any(|t| t.carried() && t.good.as_deref() == Some(d.good.as_str()));
        let how = match (d.kind.as_str(), d.good.as_str()) {
            ("ore", "ice") => "Наколоть льда буром в забое",
            ("ore", "crystal") => "Отколоть буром целые кристаллы",
            ("ore", _) => "Наколоть руды буром в забое",
            ("melt", _) => "У тигля: пуск, жар в полосе, слив",
            ("part", _) => "У пресса: заготовка ровно, щиток, обе кнопки",
            _ => "Кассету под кран, воды по черту, на стеллаж",
        };
        let kg = |g: i64| format!("{:.1}", g as f64 / 1000.0).replace('.', ",");
        let count = match (d.kind.as_str(), d.unit.as_str()) {
            ("ore", "g") => format!("Сдать на весы: {} из {} кг", kg(j.have), d.need / 1000),
            ("ore", _) => format!("Сдать на весы: {} из {}", j.have, d.need),
            ("melt", _) => format!("Плавки: {} из {}", j.have, d.need),
            ("part", _) => format!("Годные детали: {} из {}", j.have, d.need),
            _ => format!("Кассеты на стеллаже: {} из {}", j.have, d.need),
        };
        json!([{"id": "do", "text": how, "done": begun, "now": !begun},
            {"id": "count", "text": count, "done": false, "now": begun}])
    }

    /// The debugger's starts: at the vein with the drill in the hands, at a
    /// scale with ore in the pack, at the furnace with four own chunks, at
    /// the press, at the planting post.
    pub(crate) fn labour_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "story_forge" || !STAGES.contains(&stage) {
            return None;
        }
        Some(match stage {
            "vein" => {
                self.setup_forge();
                let has = self
                    .region
                    .person
                    .things
                    .iter()
                    .find(|t| t.kind == "drill" && t.carried())
                    .map(|t| t.id.clone());
                let id = has.unwrap_or_else(|| self.thing_make("drill", json!({}), TLoc::Gone));
                self.thing_to_hand(&id)
                    .map(|_| json!({"place": "camp", "spot": "face_5"}))
            }
            "scale" => {
                self.labour_job_begin("camp_salt");
                self.setup_chunks("ore_li", 3, "camp/face_4");
                Ok(json!({"place": "camp", "spot": "camp_intake"}))
            }
            "furnace" => {
                self.setup_forge();
                self.story_done("chunks_ready");
                self.setup_chunks("ore_ti", 4, "camp/face_5");
                // The hands are free at the crucible: the drill hangs on its sling.
                if let Some(t) = self.thing_in_hand().filter(|t| t.kind == "drill") {
                    let to = self.stow_place(&t).unwrap_or(TLoc::Sling2);
                    self.thing_move(&t.id, to);
                }
                Ok(json!({"place": "smelter", "spot": "smelter_2"}))
            }
            "press" => {
                self.labour_job_begin("works_parts");
                Ok(json!({"place": "works", "spot": "works_press"}))
            }
            _ => {
                self.labour_job_begin("farm_trays");
                Ok(json!({"place": "farm", "spot": "farm_planter"}))
            }
        })
    }

    /// The story of the forge with its car and its drill, as its board gives them.
    fn setup_forge(&mut self) {
        let a = json!({"story": "forge", "wrist": true, "actor_pos": [0.0, 0.0, 0.0]});
        let _ = self.region_act("story_take", &a);
    }

    /// Chunks of an ore as if the player had mined them, into the pack.
    fn setup_chunks(&mut self, good: &str, n: i64, vein: &str) {
        for k in 0..n {
            let id = self.thing_make(
                "chunk",
                json!({"good": good, "quality": 610 + 40 * k, "g": 9_000,
                    "module": {"vein": vein, "by": "player", "whole": true, "rich": false,
                        "source": "debug"}}),
                TLoc::Gone,
            );
            match self.thing(&id).and_then(|t| self.stow_place(&t)) {
                Some(to) => self.thing_move(&id, to),
                None => self.thing_give(&id),
            }
        }
    }
}
