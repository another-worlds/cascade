//! Money, things and the professions of the MVP: freight, mining, refining,
//! crafting, wear and repair.
//!
//! Money is whole credits (`i64`), masses whole grams (`i64`), split by the
//! largest remainder when they divide (ADR 0003). Money moves only between
//! accounts, so the sum of every account stays 0: the system accounts
//! (`world`, `contracts`, `shop`, `refinery`, `repair`) go negative when they
//! pay out. Every change is a fact with a sequence number and the world time.
//!
//! Every action names the actor's position, and the core checks reach
//! (BODY-2): 2.5 m for hands at a terminal or a hatch, 8 m for the
//! multitool's beam, 120 m for the ship's mining laser.
use super::World;
use super::flight::{Mode, WearEvent};
use super::math::{Quat, V3, add, dist, dot, norm};
use super::rocks::{Belt, Fragment, RockKind};
use crate::split_exact;
use serde::Serialize;
use serde_json::{Value, json};

/// Hands at a terminal or a hatch, metres.
pub const HAND_REACH: f64 = 2.5;
/// The multitool's beam, metres.
pub const BEAM_REACH: f64 = 8.0;
/// The freight lift is worked from its control post beside the plate: the
/// operator's eyes within this distance of the plate's centre, metres.
pub const LIFT_REACH: f64 = 7.0;
/// The ship's mining laser and its tractor, metres.
pub const LASER_REACH: f64 = 120.0;
/// The ship's scanner (ten laser ranges), metres.
pub const PING_RANGE: f64 = 1_200.0 * 10.0;
/// A rock can be scanned from this far, metres.
pub const SCAN_RANGE: f64 = 1_200.0;
/// A beacon light is set on a rock from this far of its surface, metres.
pub const MARK_REACH: f64 = 1_000.0;
/// A crate locks into a cassette cell within this distance and angle.
pub const CELL_SNAP_M: f64 = 0.05;
pub const CELL_SNAP_DEG: f64 = 3.0;
/// A crate let go this near a free cell of a ground vehicle stands in it.
pub const CAR_SNAP_M: f64 = 0.55;
/// One SCU, the side of a cell, metres.
pub const SCU: f64 = 1.25;
/// Cassette cells, ship-local centres of a 1 SCU crate in each: two lanes
/// (x = −0.7, +0.7) of three cells (z = 3.0, 4.25, 5.5) on the hold floor
/// at y = −2.5 (a crate's centre is 0.625 above it). Cell `i` is lane
/// `i % 2`, row `i / 2`; the cells' axes are the ship's.
pub const CELLS: [V3; 6] = [
    [-0.7, -1.875, 3.0],
    [0.7, -1.875, 3.0],
    [-0.7, -1.875, 4.25],
    [0.7, -1.875, 4.25],
    [-0.7, -1.875, 5.5],
    [0.7, -1.875, 5.5],
];
/// The ship's service hatch of the power block, ship-local.
pub const SERVICE_HATCH: V3 = [4.6, 0.0, 1.0];
/// A cargo terminal's lift platform: a square of this half side around the
/// terminal's position, its top at the terminal's height.
pub const PLATFORM_HALF: f64 = 1.6;
/// Mining storage of the ship, grams (1 000 kg).
pub const STORAGE_G: i64 = 1_000_000;
/// The tractor draws 100 kg every 2 s.
pub const COLLECT_G: i64 = 100_000;
pub const COLLECT_S: f64 = 2.0;
/// Scanning a rock takes this long, seconds.
pub const SCAN_S: f64 = 2.0;
/// The laser's energy zones: green 45–65, held 4 s in all to fracture;
/// above 65 progress stops; at 85 the rock bursts.
pub const GREEN_LO: f64 = 45.0;
pub const GREEN_HI: f64 = 65.0;
pub const GREEN_HOLD_S: f64 = 4.0;
pub const BURST: f64 = 85.0;
/// Refinery machines per place.
pub const MACHINES: usize = 2;
/// The deadline of a freight contract, world seconds (45 minutes).
pub const DEADLINE_S: f64 = 45.0 * 60.0;
/// Start money of the player, credits.
pub const START_CREDITS: i64 = 200;

/// What a thing is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ItemKind {
    Crate,
    Batch,
    Metal,
    Water,
    DriveA,
    DriveB,
    PowerBlock,
    /// A 1 SCU crate of a good of the moon's district (`Item::good`).
    Goods,
}

impl ItemKind {
    pub fn name(self) -> &'static str {
        match self {
            ItemKind::Crate => "Ящик",
            ItemKind::Batch => "Партия добычи",
            ItemKind::Metal => "Металл",
            ItemKind::Water => "Вода",
            ItemKind::DriveA => "Привод А",
            ItemKind::DriveB => "Привод Б",
            ItemKind::PowerBlock => "Силовой блок",
            ItemKind::Goods => "Груз",
        }
    }
}

/// Where a thing is: exactly one of these.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "at", rename_all = "snake_case")]
pub enum Loc {
    /// Resting at a place, system position of its centre.
    Place { place: String, pos: V3 },
    /// In a cell of the ship's cassette.
    Cell { cell: usize },
    /// Held by the multitool's beam.
    Beam,
    /// In the player's storage at a place.
    Storage { place: String },
    /// In the ship's mining storage.
    ShipStorage,
    /// In a refinery job.
    Refinery { job: u64 },
    /// In the ship, working (the power block).
    Installed,
    /// In a cargo cell of a ground vehicle.
    Car { car: String, cell: usize },
    /// Handed to the receiver of a contract.
    Delivered { contract: String },
    /// In another ship of the player that stands (hangars/own.rs): its number
    /// and where in it.
    Own { ship: usize, was: Box<Loc> },
    /// Sold or used up.
    Gone,
}

/// The passport of a mined batch.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Passport {
    pub rock: String,
    pub kind: RockKind,
    pub raw_g: i64,
    pub useful_g: i64,
    pub impurity_g: i64,
    pub quality: i64,
}

/// A thing.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Item {
    pub id: String,
    pub kind: ItemKind,
    pub name: String,
    pub mass_g: i64,
    pub owner: String,
    pub loc: Loc,
    pub contract: Option<String>,
    pub passport: Option<Passport>,
    /// The wear history of a part (the power block).
    pub history: Vec<WearEvent>,
    /// The good in a crate of the district (`data/mvp-region.json`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub good: Option<String>,
}

/// A freight contract.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Contract {
    pub id: String,
    pub title: String,
    pub from: String,
    pub to: String,
    /// Labels and masses of its crates, grams.
    pub crates: Vec<(String, i64)>,
    pub load_pay: i64,
    pub deliver_pay: i64,
    pub deadline_s: f64,
    /// "open", "accepted", "done" or "failed".
    pub status: String,
    pub accepted_at: Option<f64>,
    pub items: Vec<String>,
    pub loaded: Vec<String>,
    pub delivered: Vec<String>,
    /// An urgent load of a port's store (`lanes.rs`): the good in its
    /// crates, and the time when an offer that nobody took goes.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub good: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub until: Option<f64>,
}

/// A refinery job.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Job {
    pub id: u64,
    pub place: String,
    pub batch: String,
    pub method: String,
    pub input_g: i64,
    pub output: ItemKind,
    pub output_g: i64,
    pub slag_g: i64,
    pub cost: i64,
    pub duration_s: f64,
    /// "queued", "running", "done" or "collected".
    pub status: String,
    pub started: Option<f64>,
    pub ends: Option<f64>,
}

/// A recipe of the bench: steps of (part, grams).
pub struct Recipe {
    pub key: &'static str,
    pub kind: ItemKind,
    pub metal_g: i64,
    pub parts: &'static [(&'static str, i64)],
}

pub const RECIPES: [Recipe; 3] = [
    Recipe {
        key: "drive_a",
        kind: ItemKind::DriveA,
        metal_g: 40_000,
        parts: &[
            ("ротор", 9_000),
            ("корпус", 15_000),
            ("обмотка", 8_000),
            ("крепёж", 4_000),
        ],
    },
    Recipe {
        key: "drive_b",
        kind: ItemKind::DriveB,
        metal_g: 54_000,
        parts: &[
            ("ротор", 12_000),
            ("корпус", 20_000),
            ("обмотка", 11_000),
            ("крепёж", 5_000),
        ],
    },
    Recipe {
        key: "power_block",
        kind: ItemKind::PowerBlock,
        metal_g: 26_000,
        parts: &[
            ("ячейки", 10_000),
            ("корпус", 8_000),
            ("контроллер", 4_000),
            ("крепёж", 2_000),
        ],
    },
];

/// Work in progress at a bench.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Craft {
    pub id: u64,
    pub place: String,
    pub recipe: String,
    pub metal_g: i64,
    pub step: usize,
    pub steps: usize,
    pub done: bool,
}

/// The laser and the tractor of the ship.
#[derive(Clone, Debug, Default, Serialize)]
pub struct Laser {
    pub target: Option<String>,
    pub energy: f64,
    pub green_s: f64,
    pub osc_t: f64,
    pub power: f64,
    pub scan: Option<(String, f64)>,
    pub collect: Option<(String, String, f64)>,
}

/// Money, things, contracts and jobs.
#[derive(Clone, Debug, Default)]
pub struct Economy {
    pub accounts: std::collections::BTreeMap<String, i64>,
    pub items: Vec<Item>,
    pub contracts: Vec<Contract>,
    pub jobs: Vec<Job>,
    pub crafts: Vec<Craft>,
    pub next_id: u64,
    pub ops: std::collections::BTreeMap<String, Value>,
    pub diagnosed: bool,
}

/// A refused action: the reason for the player.
pub(crate) type Res<T> = Result<T, String>;

fn v3(v: &Value) -> Option<V3> {
    let a = v.as_array()?;
    if a.len() != 3 {
        return None;
    }
    Some([a[0].as_f64()?, a[1].as_f64()?, a[2].as_f64()?])
}

/// Sell prices at a shop, credits.
fn sell_price(item: &Item) -> Option<i64> {
    match item.kind {
        ItemKind::DriveA => Some(120),
        ItemKind::DriveB => Some(160),
        ItemKind::PowerBlock => Some(70),
        // 0.1 credit per kilogram.
        ItemKind::Water => Some(item.mass_g / 10_000),
        _ => None,
    }
}
/// The shop's price of a new power block, and the price of one bought and
/// installed at a repair terminal, credits.
pub const BUY_POWER_BLOCK: i64 = 80;
pub const INSTALL_POWER_BLOCK: i64 = 70;
pub const DIAGNOSE: i64 = 20;
/// The mass of a power block, grams.
pub const POWER_BLOCK_G: i64 = 24_000;

impl Economy {
    pub fn new(seed: u64, places: &super::places::Places) -> Economy {
        let mut e = Economy::default();
        for k in [
            "world",
            "contracts",
            "shop",
            "refinery",
            "repair",
            "player",
            "debug",
        ] {
            e.accounts.insert(k.into(), 0);
        }
        e.accounts.insert("world".into(), -START_CREDITS);
        e.accounts.insert("player".into(), START_CREDITS);
        let mut rng = crate::SplitMix64::new(seed ^ 0xC0_17AC7);
        let n = rng.range_i64(10, 89);
        let w = rng.range_i64(1, 99);
        let mut offer = |id: &str,
                         title: String,
                         from: &str,
                         to: &str,
                         crates: Vec<(String, i64)>,
                         load,
                         deliver| {
            if places.terminal(from, "cargo").is_some() && places.terminal(to, "cargo").is_some() {
                e.contracts.push(Contract {
                    id: id.into(),
                    title,
                    from: from.into(),
                    to: to.into(),
                    crates,
                    load_pay: load,
                    deliver_pay: deliver,
                    deadline_s: DEADLINE_S,
                    status: "open".into(),
                    ..Contract::default()
                });
            }
        };
        // 1 SCU crate: 100 kg of parts and 20 kg of tare.
        offer(
            "c1",
            "Ящики A17/A18 с главной станции в город".into(),
            "station",
            "city",
            vec![("A17".into(), 120_000), ("A18".into(), 120_000)],
            20,
            50,
        );
        offer(
            "c2",
            format!("Ящики B{n}/B{} из города на главную станцию", n + 1),
            "city",
            "station",
            vec![(format!("B{n}"), 120_000), (format!("B{}", n + 1), 120_000)],
            20,
            50,
        );
        offer(
            "c3",
            format!("Вода W{w} с поясной станции в поселение на Луне"),
            "belt_station",
            "settlement",
            vec![(format!("W{w}"), 1_040_000)],
            30,
            120,
        );
        // The short line to the main station is a pirates' route: more pay.
        offer(
            "c4",
            format!("Детали D{n}/D{} с поясной станции на главную", n + 1),
            "belt_station",
            "station",
            vec![(format!("D{n}"), 120_000), (format!("D{}", n + 1), 120_000)],
            20,
            110,
        );
        e
    }

    pub fn money_sum(&self) -> i64 {
        self.accounts.values().sum()
    }

    pub(crate) fn item(&self, id: &str) -> Res<&Item> {
        self.items
            .iter()
            .find(|i| i.id == id)
            .ok_or_else(|| format!("нет предмета {id}"))
    }
    pub(crate) fn item_mut(&mut self, id: &str) -> Option<&mut Item> {
        self.items.iter_mut().find(|i| i.id == id)
    }
    pub(crate) fn new_id(&mut self, prefix: &str) -> String {
        self.next_id += 1;
        format!("{prefix}{}", self.next_id)
    }
}

impl World {
    /// Move money between accounts; refuses if the payer is the player and
    /// has too little.
    pub(crate) fn pay(&mut self, from: &str, to: &str, amount: i64, why: &str) -> Res<()> {
        if amount < 0 {
            return Err("сумма меньше нуля".into());
        }
        let have = *self.econ.accounts.get(from).unwrap_or(&0);
        if from == "player" && have < amount {
            return Err(format!(
                "не хватает денег: нужно {amount} кр, есть {have} кр"
            ));
        }
        *self.econ.accounts.entry(from.into()).or_default() -= amount;
        *self.econ.accounts.entry(to.into()).or_default() += amount;
        self.fact(
            "money",
            json!({"from": from, "to": to, "credits": amount, "why": why}),
        );
        Ok(())
    }

    pub(crate) fn move_item(&mut self, id: &str, loc: Loc) {
        let from = self
            .econ
            .item_mut(id)
            .map(|i| std::mem::replace(&mut i.loc, loc.clone()));
        self.fact("moved", json!({"item": id, "from": from, "to": loc}));
    }

    pub(crate) fn add_item(
        &mut self,
        kind: ItemKind,
        name: String,
        mass_g: i64,
        loc: Loc,
        source: &str,
    ) -> String {
        let id = self.econ.new_id("i");
        self.econ.items.push(Item {
            id: id.clone(),
            kind,
            name,
            mass_g,
            owner: "player".into(),
            loc: loc.clone(),
            contract: None,
            passport: None,
            history: Vec::new(),
            good: None,
        });
        self.fact(
            "item",
            json!({"item": id, "kind": kind, "grams": mass_g, "at": loc, "source": source}),
        );
        id
    }

    /// The system position of a thing, when it has one.
    pub fn item_pos(&self, item: &Item) -> Option<V3> {
        match &item.loc {
            Loc::Place { pos, .. } => Some(*pos),
            Loc::Cell { cell } => Some(self.ship.to_system(CELLS[*cell])),
            Loc::Installed => Some(self.ship.to_system(SERVICE_HATCH)),
            Loc::Car { car, cell } => self
                .fleet_index(car)
                .and_then(|i| self.fleet_cell(i, *cell)),
            _ => None,
        }
    }

    /// The place whose terminal of `kind` is within hand reach of `p`.
    fn at_terminal(&self, p: V3, kind: &str) -> Res<(String, V3)> {
        self.at_terminal_within(p, kind, HAND_REACH)
    }

    /// The place whose terminal of `kind` is within `reach` of `p`.
    pub(crate) fn at_terminal_within(&self, p: V3, kind: &str, reach: f64) -> Res<(String, V3)> {
        let mut best: Option<(String, V3, f64, String)> = None;
        for (pid, t, tp) in self.places.terminals_of(kind) {
            let d = dist(tp, p);
            if best.as_ref().is_none_or(|b| d < b.2) {
                best = Some((pid, tp, d, t.id));
            }
        }
        match best {
            Some((_, _, d, id)) if d <= reach && self.impact.is_dark(&id) => {
                Err("терминал разбит: E — восстановить".into())
            }
            Some((pid, tp, d, _)) if d <= reach => Ok((pid, tp)),
            Some((_, _, d, _)) => Err(format!("далеко до терминала: {d:.1} м, нужно {reach} м")),
            None => Err("здесь нет такого терминала".into()),
        }
    }

    /// The place where the ship stands on a pad.
    pub(crate) fn ship_pad_place(&self) -> Option<String> {
        match (&self.ship.mode, &self.ship.landed) {
            (Mode::Landed, super::flight::LandedOn::Pad { place, .. }) => Some(place.clone()),
            _ => None,
        }
    }

    pub(crate) fn actor_pos(&self, a: &Value) -> Res<V3> {
        let p = v3(&a["actor_pos"]).ok_or("нет actor_pos")?;
        Ok(self.local_to_system(a, p))
    }

    /// A point given in the frame named by `actor_frame` (a place id), or in
    /// the system frame.
    fn local_to_system(&self, a: &Value, p: V3) -> V3 {
        match a["actor_frame"].as_str().and_then(|f| self.places.get(f)) {
            Some(place) => place.frame.to_system(p),
            None => p,
        }
    }

    /// Run one action. Answers `{ok, reason?, effects, ...}`; a refused action
    /// changes nothing. An action with an `op` key runs once: a repeat gets
    /// the first answer back.
    pub fn act(&mut self, a: &Value) -> Value {
        let op = a["op"].as_str().map(str::to_string);
        if let Some(op) = &op
            && let Some(prev) = self.econ.ops.get(op)
        {
            let mut v = prev.clone();
            v["repeat"] = Value::Bool(true);
            return v;
        }
        let first = self.facts.len();
        let kind = a["kind"].as_str().unwrap_or("");
        let r = match kind {
            "mark_toggle" => self.a_mark(a),
            "contract_accept" => self.a_contract_accept(a),
            "beam_grab" => self.a_beam_grab(a),
            "beam_release" => self.a_beam_release(a),
            "hold_accept" => self.a_hold_accept(a),
            "lift_up" => self.a_lift(a, true),
            "lift_down" => self.a_lift(a, false),
            "mining_ping" => self.a_ping(a),
            "mining_scan" => self.a_scan(a),
            "scan_stop" => {
                self.laser.scan = None;
                Ok(json!({}))
            }
            "laser_target" => self.a_laser_target(a),
            "laser_off" => {
                self.laser.target = None;
                Ok(json!({}))
            }
            "collect" => self.a_collect(a),
            "collect_stop" => {
                self.laser.collect = None;
                Ok(json!({}))
            }
            "unload" => self.a_unload(a),
            "refine_start" => self.a_refine_start(a),
            "refine_collect" => self.a_refine_collect(a),
            "craft_start" => self.a_craft_start(a),
            "craft_step" => self.a_craft_step(a),
            "sell" => self.a_sell(a),
            "buy" => self.a_buy(a),
            "repair_diagnose" => self.a_diagnose(a),
            "power_off" => self.a_power(a, false),
            "power_on" => self.a_power(a, true),
            "remove_power_block" => self.a_remove_block(a),
            "install_power_block" => self.a_install_block(a),
            "repair_test" => self.a_repair_test(a),
            "mission_accept" => self.a_mission_accept(a),
            "carbine_fire" => self.a_carbine_fire(a),
            "carbine_reload" => self.a_carbine_reload(a),
            "guns_fire" => self.a_guns_fire(a),
            "debug_warp" => self.a_debug_warp(a),
            "debug_setup" => self.a_debug_setup(a),
            "" => Err("нет kind".into()),
            other => self
                .atc_act(other)
                .or_else(|| self.hangar_act(other, a))
                .or_else(|| self.impact_act(other, a))
                .or_else(|| self.systems_act(other, a))
                .or_else(|| self.region_act(other, a))
                .unwrap_or_else(|| Err(format!("неизвестное действие {other}"))),
        };
        let out = match r {
            Ok(mut v) => {
                let effects: Vec<Value> = self.facts[first..]
                    .iter()
                    .map(|f| serde_json::to_value(f).unwrap_or_default())
                    .collect();
                if !v.is_object() {
                    v = json!({});
                }
                v["ok"] = Value::Bool(true);
                v["effects"] = Value::Array(effects);
                v
            }
            Err(reason) => json!({"ok": false, "reason": reason, "effects": []}),
        };
        if let Some(op) = op {
            self.econ.ops.insert(op, out.clone());
        }
        out
    }

    // ----- marks -----

    fn a_mark(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["rock"].as_str().ok_or("нет rock")?;
        let rock = self.belt.get(id).ok_or("нет такого камня")?;
        let d = Belt::surface_distance(&rock, p);
        if d > MARK_REACH {
            return Err(format!(
                "далеко до камня: {d:.0} м, нужно {MARK_REACH:.0} м"
            ));
        }
        let t = self.belt.touch(id);
        t.marked = !t.marked;
        let marked = t.marked;
        self.fact("mark", json!({"rock": id, "marked": marked}));
        Ok(json!({"rock": id, "marked": marked}))
    }

    // ----- freight -----

    fn a_contract_accept(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        self.at_terminal(p, "contracts")?;
        let cid = a["contract"].as_str().ok_or("нет contract")?;
        let c = self
            .econ
            .contracts
            .iter()
            .find(|c| c.id == cid)
            .cloned()
            .ok_or("нет такого контракта")?;
        if c.status != "open" {
            return Err("контракт уже взят".into());
        }
        if c.good.is_some() {
            return self.lane_accept(&c);
        }
        let place = self
            .places
            .get(&c.from)
            .cloned()
            .ok_or("нет места отправки")?;
        let term = place
            .terminals
            .iter()
            .find(|t| t.kind == "cargo")
            .cloned()
            .ok_or("нет грузового лифта")?;
        let n = c.crates.len() as f64;
        let mut ids = Vec::new();
        for (i, (label, g)) in c.crates.iter().enumerate() {
            let local = add(
                term.pos,
                [(i as f64 - (n - 1.0) * 0.5) * 1.4, SCU * 0.5, 0.0],
            );
            let pos = place.frame.to_system(local);
            let id = self.add_item(
                ItemKind::Crate,
                format!("Ящик {label}"),
                *g,
                Loc::Place {
                    place: c.from.clone(),
                    pos,
                },
                "contracts",
            );
            if let Some(it) = self.econ.item_mut(&id) {
                it.contract = Some(c.id.clone());
                it.owner = "contracts".into();
            }
            ids.push(id);
        }
        let t = self.t;
        if let Some(cm) = self.econ.contracts.iter_mut().find(|x| x.id == cid) {
            cm.status = "accepted".into();
            cm.accepted_at = Some(t);
            cm.items = ids.clone();
        }
        self.fact(
            "contract",
            json!({"contract": cid, "status": "accepted", "crates": ids}),
        );
        Ok(json!({"contract": cid, "crates": ids}))
    }

    fn a_beam_grab(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        if self.econ.items.iter().any(|i| i.loc == Loc::Beam) {
            return Err("луч уже держит груз".into());
        }
        // The beam is the multitool's: it is in the hand (ADR 0090).
        if self.region.on && self.thing_in_hand().is_none_or(|t| t.kind != "multitool") {
            return Err("мультитул не в руке".into());
        }
        let id = a["item"].as_str().ok_or("нет item")?;
        let it = self.econ.item(id)?;
        let at = self.item_pos(it).ok_or("этот предмет не взять лучом")?;
        if !matches!(
            it.loc,
            Loc::Place { .. } | Loc::Cell { .. } | Loc::Car { .. }
        ) {
            return Err("этот предмет не взять лучом".into());
        }
        let d = dist(at, p);
        if d > BEAM_REACH {
            return Err(format!("далеко для луча: {d:.1} м, нужно {BEAM_REACH} м"));
        }
        self.move_item(id, Loc::Beam);
        Ok(json!({"item": id}))
    }

    fn a_beam_release(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = self
            .econ
            .items
            .iter()
            .find(|i| i.loc == Loc::Beam)
            .map(|i| i.id.clone())
            .ok_or("луч ничего не держит")?;
        let pos = v3(&a["pos"]).ok_or("нет pos")?;
        let pos = self.local_to_system(a, pos);
        if dist(pos, p) > BEAM_REACH {
            return Err(format!("далеко для луча: нужно {BEAM_REACH} м"));
        }
        // A free cell close enough, with the crate square to it.
        let rot = a["rot"].as_array().and_then(|r| {
            let v: Vec<f64> = r.iter().filter_map(Value::as_f64).collect();
            (v.len() == 4).then(|| Quat([v[0], v[1], v[2], v[3]]).normalized())
        });
        let rot = rot.map(
            |r| match a["actor_frame"].as_str().and_then(|f| self.places.get(f)) {
                Some(pl) => Quat::from_basis(pl.frame.x, pl.frame.y, pl.frame.z).compose(r),
                None => r,
            },
        );
        let square = |r: Option<Quat>| -> bool {
            let Some(r) = r else { return true };
            let up = r.rotate([0.0, 1.0, 0.0]);
            if dot(up, self.ship.up()).clamp(-1.0, 1.0).acos().to_degrees() > CELL_SNAP_DEG {
                return false;
            }
            let x = r.rotate([1.0, 0.0, 0.0]);
            let sx = self.ship.q.rotate([1.0, 0.0, 0.0]);
            let sz = self.ship.q.rotate([0.0, 0.0, 1.0]);
            let yaw = dot(x, sz).atan2(dot(x, sx)).to_degrees().rem_euclid(90.0);
            yaw.min(90.0 - yaw) <= CELL_SNAP_DEG
        };
        let busy: Vec<usize> = self
            .econ
            .items
            .iter()
            .filter_map(|i| match i.loc {
                Loc::Cell { cell } => Some(cell),
                _ => None,
            })
            .collect();
        for (cell, local) in CELLS.iter().enumerate() {
            if busy.contains(&cell) || self.cell_under_car(cell) {
                continue;
            }
            if dist(self.ship.to_system(*local), pos) <= CELL_SNAP_M && square(rot) {
                self.move_item(&id, Loc::Cell { cell });
                return Ok(json!({"item": id, "cell": cell}));
            }
        }
        // Then a free cell of a ground vehicle.
        for i in 0..self.region.fleet.cars.len() {
            let c = &self.region.fleet.cars[i];
            // A tanker has tanks, no cells for crates.
            if c.hidden || c.livery == "water" || dist(c.pos, pos) > 12.0 {
                continue;
            }
            let car = c.id.clone();
            for (cell, busy) in self.fleet_cells(i).iter().enumerate() {
                if busy.is_none()
                    && !self.car_bed_busy(i, cell)
                    && self
                        .fleet_cell(i, cell)
                        .is_some_and(|q| dist(q, pos) <= CAR_SNAP_M)
                {
                    self.move_item(
                        &id,
                        Loc::Car {
                            car: car.clone(),
                            cell,
                        },
                    );
                    return Ok(json!({"item": id, "car": car, "cell": cell}));
                }
            }
        }
        // Otherwise it rests where it was let go, on the floor under it.
        let mut rest = pos;
        let mut place_id = None;
        let mut on_platform: Option<String> = None;
        // The nearest place: inside its own radius in the district.
        let here = self
            .places
            .list
            .iter()
            .filter(|(_, pl)| {
                let r = if pl.region {
                    pl.radius.max(60.0)
                } else {
                    30_000.0
                };
                dist(pl.frame.origin, pos) <= r
            })
            .min_by(|a, b| dist(a.1.frame.origin, pos).total_cmp(&dist(b.1.frame.origin, pos)));
        if let Some((pid, pl)) = here {
            let l = pl.frame.to_local(pos);
            let mut top: Option<f64> = None;
            for t in pl.terminals.iter().filter(|t| t.kind == "cargo") {
                if (l[0] - t.pos[0]).abs() <= PLATFORM_HALF
                    && (l[2] - t.pos[2]).abs() <= PLATFORM_HALF
                    && l[1] >= t.pos[1] - 0.5
                    && l[1] <= t.pos[1] + 4.0
                {
                    top = Some(t.pos[1]);
                    on_platform = Some(pid.clone());
                }
            }
            if top.is_none() {
                for f in &pl.floors {
                    if l[0] >= f.min[0]
                        && l[0] <= f.max[0]
                        && l[2] >= f.min[1]
                        && l[2] <= f.max[1]
                        && l[1] >= f.y - 0.5
                    {
                        top = Some(top.map_or(f.y, |t: f64| t.max(f.y)));
                    }
                }
            }
            if top.is_none() {
                for pd in &pl.pads {
                    if (l[0] - pd.center[0]).abs() <= pd.size[0] * 0.5
                        && (l[2] - pd.center[2]).abs() <= pd.size[1] * 0.5
                        && l[1] >= pd.center[1] - 0.5
                    {
                        top = Some(pd.center[1]);
                    }
                }
            }
            place_id = Some(pid.clone());
            // The floor of the room that rides under the port (ADR 0104).
            if *pid == self.hangar.plan.place
                && let Some(y) = self.hangar.room_floor(l).filter(|y| l[1] >= y - 0.5)
            {
                top = Some(y);
            }
            // Another crate, a table or a dock under it holds it too.
            if on_platform.is_none() {
                for s in &pl.solids {
                    if l[0] >= s.min[0]
                        && l[0] <= s.max[0]
                        && l[2] >= s.min[2]
                        && l[2] <= s.max[2]
                        && s.max[1] <= l[1] + 0.1
                        && top.is_none_or(|t| s.max[1] > t)
                    {
                        top = Some(s.max[1]);
                    }
                }
            }
            for o in &self.econ.items {
                if let Loc::Place { pos: q, .. } = &o.loc
                    && o.id != id
                    && dist(*q, pos) < 4.0
                {
                    let q = pl.frame.to_local(*q);
                    let y = q[1] + SCU * 0.5;
                    if (q[0] - l[0]).abs() < SCU * 0.6
                        && (q[2] - l[2]).abs() < SCU * 0.6
                        && y <= l[1] + 0.1
                        && top.is_none_or(|t| y > t)
                    {
                        top = Some(y);
                    }
                }
            }
            if let Some(y) = top {
                rest = pl.frame.to_system([l[0], y + SCU * 0.5, l[2]]);
            }
        }
        if rest == pos && self.region.on {
            // The open ground of the moon.
            let s = self.surface_under(pos, 0.5);
            if s.place != "space" {
                rest = super::math::mad(s.pos, s.up, SCU * 0.5);
                place_id = place_id.or(Some(s.place));
            }
        }
        let place = place_id.unwrap_or_else(|| "space".into());
        self.move_item(
            &id,
            Loc::Place {
                place: place.clone(),
                pos: rest,
            },
        );
        self.tare_fell(&id, dist(pos, rest));
        let mut out = json!({"item": id, "place": place, "pos": rest});
        // A contract crate on its destination's lift: delivered.
        if let Some(dest) = on_platform {
            let it = self.econ.item(&id)?.clone();
            if let Some(cid) = &it.contract
                && let Some(c) = self.econ.contracts.iter().find(|c| &c.id == cid).cloned()
                && c.to == dest
                && c.status == "accepted"
            {
                let late = c.accepted_at.is_some_and(|t0| self.t - t0 > c.deadline_s);
                let paid = if c.good.is_some() {
                    self.lane_delivered(&c, &it, late)
                } else if late {
                    0
                } else {
                    c.deliver_pay
                };
                self.move_item(
                    &id,
                    Loc::Delivered {
                        contract: cid.clone(),
                    },
                );
                if paid > 0 {
                    self.pay(
                        "contracts",
                        "player",
                        paid,
                        &format!("доставка {}", it.name.to_lowercase()),
                    )?;
                }
                let mut done = false;
                if let Some(cm) = self.econ.contracts.iter_mut().find(|x| &x.id == cid) {
                    cm.delivered.push(id.clone());
                    if cm.delivered.len() == cm.items.len() {
                        cm.status = "done".into();
                        done = true;
                    }
                }
                let receipt =
                    json!({"contract": cid, "item": id, "paid": paid, "late": late, "done": done});
                self.fact("receipt", receipt.clone());
                out["receipt"] = receipt;
            }
        }
        Ok(out)
    }

    fn a_hold_accept(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let l = self.ship.to_local(p);
        let inside = (0..3).all(|i| l[i].abs() <= super::flight::HULL_HALF[i] + 1.0);
        if !inside {
            return Err("принять трюм можно только на борту".into());
        }
        let mut paid_for = Vec::new();
        let cells: Vec<(String, String)> = self
            .econ
            .items
            .iter()
            .filter(|i| matches!(i.loc, Loc::Cell { .. }))
            .filter_map(|i| i.contract.clone().map(|c| (i.id.clone(), c)))
            .collect();
        for (item, cid) in cells {
            let Some(c) = self.econ.contracts.iter().find(|c| c.id == cid).cloned() else {
                continue;
            };
            if c.status != "accepted" || c.loaded.contains(&item) {
                continue;
            }
            let name = self
                .econ
                .item(&item)
                .map_or(item.clone(), |i| i.name.clone());
            self.pay(
                "contracts",
                "player",
                c.load_pay,
                &format!("погрузка {}", name.to_lowercase()),
            )?;
            if let Some(cm) = self.econ.contracts.iter_mut().find(|x| x.id == cid) {
                cm.loaded.push(item.clone());
            }
            paid_for.push(item);
        }
        self.fact("hold_accepted", json!({"crates": paid_for}));
        Ok(json!({"paid_for": paid_for}))
    }

    /// The freight lift of a cargo terminal, as Star Citizen's freight
    /// elevators: up brings a thing from the player's storage at this place
    /// onto the platform; down takes a thing on the platform into storage.
    fn a_lift(&mut self, a: &Value, up: bool) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let place = if self.freight_at_hand(p) {
            self.hangar.plan.place.clone()
        } else {
            self.at_terminal_within(p, "cargo", LIFT_REACH)?.0
        };
        let pl = self.places.get(&place).cloned().ok_or("нет места")?;
        let term = pl
            .terminals
            .iter()
            .filter(|t| t.kind == "cargo")
            .min_by(|x, y| {
                dist(pl.frame.to_system(x.pos), p).total_cmp(&dist(pl.frame.to_system(y.pos), p))
            })
            .cloned()
            .ok_or("нет лифта")?;
        let id = a["item"].as_str().ok_or("нет item")?.to_string();
        let it = self.econ.item(&id)?.clone();
        if up {
            if it.loc
                != (Loc::Storage {
                    place: place.clone(),
                })
            {
                return Err("этого нет на складе здесь".into());
            }
            if matches!(it.kind, ItemKind::Batch) {
                return Err("партии добычи идут только в переработку".into());
            }
            if let Some(why) = self.freight_busy(&term.id) {
                return Err(why.into());
            }
            let spots = self.lift_spots(&place, &term);
            let spot = *spots.first().ok_or("платформа лифта занята")?;
            self.move_item(
                &id,
                Loc::Place {
                    place: place.clone(),
                    pos: spot,
                },
            );
            Ok(json!({"item": id, "pos": spot}))
        } else {
            let Loc::Place { place: q, pos } = &it.loc else {
                return Err("этого нет на платформе".into());
            };
            if *q != place || !self.on_lift(&place, &term, *pos) {
                return Err("этого нет на платформе".into());
            }
            if it.contract.is_some() {
                return Err("груз по контракту сдают только получателю".into());
            }
            self.move_item(
                &id,
                Loc::Storage {
                    place: place.clone(),
                },
            );
            Ok(json!({"item": id, "place": place}))
        }
    }

    // ----- mining -----

    fn a_ping(&mut self, _a: &Value) -> Res<Value> {
        let rocks = self
            .belt
            .near(self.ship.pos, PING_RANGE * self.systems.k_scan());
        let list: Vec<Value> = rocks
            .iter()
            .take(60)
            .map(|r| {
                json!({"id": r.id, "name": r.name, "kind": r.kind, "radius": r.radius,
                       "distance": Belt::surface_distance(r, self.ship.pos), "marked": r.marked,
                       "scanned": r.scanned, "state": r.state, "center": r.center})
            })
            .collect();
        self.fact("ping", json!({"found": list.len()}));
        Ok(json!({"rocks": list}))
    }

    fn a_scan(&mut self, a: &Value) -> Res<Value> {
        let id = a["rock"].as_str().ok_or("нет rock")?;
        let r = self.belt.get(id).ok_or("нет такого камня")?;
        let d = Belt::surface_distance(&r, self.ship.pos);
        if d > SCAN_RANGE {
            return Err(format!(
                "далеко для сканера: {d:.0} м, нужно {SCAN_RANGE:.0} м"
            ));
        }
        // More power to the systems, a faster scan.
        let seconds = SCAN_S / self.systems.k_scan();
        self.laser.scan = Some((id.to_string(), seconds));
        Ok(json!({"rock": id, "seconds": seconds}))
    }

    fn a_laser_target(&mut self, a: &Value) -> Res<Value> {
        let id = a["rock"].as_str().ok_or("нет rock")?;
        let r = self.belt.get(id).ok_or("нет такого камня")?;
        if self.ship.part_health("laser") < super::flight::WORN {
            return Err("лазер повреждён: обслужите судно".into());
        }
        if !r.scanned {
            return Err("камень не просканирован".into());
        }
        if r.state != "intact" {
            return Err("камень уже расколот".into());
        }
        self.laser.target = Some(id.to_string());
        self.laser.energy = 0.0;
        self.laser.green_s = 0.0;
        self.laser.osc_t = 0.0;
        Ok(json!({"rock": id}))
    }

    fn a_collect(&mut self, a: &Value) -> Res<Value> {
        let fid = a["fragment"].as_str().ok_or("нет fragment")?;
        let rock_id = fid.split('/').next().unwrap_or("");
        let r = self.belt.get(rock_id).ok_or("нет такого камня")?;
        let f = r
            .fragments
            .iter()
            .find(|f| f.id == fid)
            .ok_or("нет такого осколка")?;
        let d = (dist(f.center, self.ship.pos) - f.radius).max(0.0);
        if d > LASER_REACH {
            return Err(format!(
                "далеко для луча добычи: {d:.0} м, нужно {LASER_REACH:.0} м"
            ));
        }
        self.laser.collect = Some((rock_id.to_string(), fid.to_string(), 0.0));
        Ok(json!({"fragment": fid}))
    }

    /// The laser, the scanner and the tractor for one substep.
    pub(crate) fn mine_tick(&mut self, input: &super::flight::Input, h: f64) {
        self.laser.power = input.laser;
        if let Some((id, left)) = self.laser.scan.take() {
            let left = left - h;
            if left <= 0.0 {
                self.belt.touch(&id).scanned = true;
                let r = self.belt.get(&id);
                self.fact(
                    "scanned",
                    json!({"rock": id, "kind": r.as_ref().map(|r| r.kind), "mass_kg": r.as_ref().map(|r| r.mass_kg),
                           "quality": r.as_ref().map(|r| r.quality)}),
                );
            } else {
                self.laser.scan = Some((id, left));
            }
        }
        if let Some(id) = self.laser.target.clone() {
            self.laser_tick(&id, input.laser, h);
        }
        if let Some((rock, fid, timer)) = self.laser.collect.clone() {
            self.collect_tick(&rock, &fid, timer + h);
        }
    }

    fn laser_tick(&mut self, id: &str, power: f64, h: f64) {
        let Some(rock) = self.belt.get(id) else {
            self.laser.target = None;
            return;
        };
        let in_reach = Belt::surface_distance(&rock, self.ship.pos) <= LASER_REACH;
        let (_, res, inst) = rock.kind.mining();
        let l = &mut self.laser;
        let firing = power > 0.0 && in_reach && rock.state == "intact";
        let de = if firing {
            40.0 * power * (1.0 - res) - 10.0 + 40.0 * inst * (std::f64::consts::PI * l.osc_t).sin()
        } else {
            -10.0
        };
        l.energy = (l.energy + de * h).max(0.0);
        if firing {
            l.osc_t += h;
            if (GREEN_LO..=GREEN_HI).contains(&l.energy) {
                l.green_s += h;
            }
        }
        if l.energy >= BURST {
            l.target = None;
            l.energy = 0.0;
            l.green_s = 0.0;
            let t = self.belt.touch(id);
            t.state = Some("burst".into());
            t.fragments.clear();
            let at = rock.center;
            self.fact("rock_burst", json!({"rock": id, "lost_kg": rock.mass_kg}));
            self.record_wear("laser", 15, "камень разорвало", at);
        } else if self.laser.green_s >= GREEN_HOLD_S {
            self.fracture(&rock);
        }
    }

    fn fracture(&mut self, rock: &super::rocks::Rock) {
        self.laser.target = None;
        self.laser.energy = 0.0;
        self.laser.green_s = 0.0;
        let h = super::noise::hash3(
            self.seed ^ 0xF7AC,
            rock.center[0] as i64,
            rock.center[1] as i64,
            rock.center[2] as i64,
        );
        let weights: Vec<u64> = (0..4)
            .map(|k| 1 + (super::noise::unit(h, k) * 100.0) as u64)
            .collect();
        let total_g = (rock.mass_kg.max(0) as u64).saturating_mul(1000);
        let parts = split_exact(total_g, &weights).unwrap_or_else(|| vec![0; 4]);
        let wsum: u64 = weights.iter().sum();
        let dirs = [
            [1.0, 0.3, 0.0],
            [-1.0, 0.2, 0.3],
            [0.1, -1.0, 0.4],
            [0.2, 0.4, -1.0],
        ];
        let frags: Vec<Fragment> = (0..4)
            .map(|k| {
                let share = weights[k] as f64 / wsum as f64;
                Fragment {
                    id: format!("{}/f{k}", rock.id),
                    center: add(
                        rock.center,
                        super::math::scale(norm(dirs[k]), rock.radius * 1.2),
                    ),
                    radius: rock.radius * share.cbrt(),
                    mass_g: parts[k] as i64,
                }
            })
            .collect();
        let t = self.belt.touch(&rock.id);
        t.state = Some("fractured".into());
        t.fragments = frags.clone();
        self.fact("fractured", json!({"rock": rock.id, "fragments": frags}));
    }

    fn collect_tick(&mut self, rock_id: &str, fid: &str, mut timer: f64) {
        let Some(rock) = self.belt.get(rock_id) else {
            self.laser.collect = None;
            return;
        };
        while timer >= COLLECT_S {
            timer -= COLLECT_S;
            let Some(f) = rock.fragments.iter().find(|f| f.id == fid).cloned() else {
                self.laser.collect = None;
                return;
            };
            let frag_now = self
                .belt
                .touched
                .get(rock_id)
                .and_then(|t| t.fragments.iter().find(|x| x.id == fid))
                .map_or(0, |x| x.mass_g);
            let used: i64 = self
                .econ
                .items
                .iter()
                .filter(|i| i.loc == Loc::ShipStorage)
                .map(|i| i.mass_g)
                .sum();
            let room = STORAGE_G - used;
            let far = (dist(f.center, self.ship.pos) - f.radius).max(0.0) > LASER_REACH;
            let chunk = COLLECT_G.min(frag_now).min(room);
            if chunk <= 0 || far {
                self.laser.collect = None;
                self.fact(
                    "collect_stopped",
                    json!({"fragment": fid, "full": room <= 0, "empty": frag_now <= 0, "far": far}),
                );
                return;
            }
            let (useful_pm, _, _) = rock.kind.mining();
            let useful = chunk * useful_pm / 1000;
            {
                let t = self.belt.touch(rock_id);
                t.mined_g += chunk;
                if let Some(x) = t.fragments.iter_mut().find(|x| x.id == fid) {
                    x.mass_g -= chunk;
                }
            }
            let existing = self.econ.items.iter().position(|i| {
                i.loc == Loc::ShipStorage && i.passport.as_ref().is_some_and(|p| p.rock == rock_id)
            });
            let id = match existing {
                Some(ix) => {
                    let it = &mut self.econ.items[ix];
                    it.mass_g += chunk;
                    if let Some(p) = &mut it.passport {
                        p.raw_g += chunk;
                        p.useful_g += useful;
                        p.impurity_g += chunk - useful;
                    }
                    it.id.clone()
                }
                None => {
                    let id = self.add_item(
                        ItemKind::Batch,
                        format!("Партия: {} ({})", rock.kind.name(), rock.name),
                        0,
                        Loc::ShipStorage,
                        "belt",
                    );
                    if let Some(it) = self.econ.item_mut(&id) {
                        it.mass_g = chunk;
                        it.passport = Some(Passport {
                            rock: rock_id.to_string(),
                            kind: rock.kind,
                            raw_g: chunk,
                            useful_g: useful,
                            impurity_g: chunk - useful,
                            quality: rock.quality,
                        });
                    }
                    id
                }
            };
            self.fact(
                "collected",
                json!({"fragment": fid, "grams": chunk, "batch": id}),
            );
        }
        self.laser.collect = Some((rock_id.to_string(), fid.to_string(), timer));
    }

    fn a_unload(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal(p, "refinery")?;
        if self.ship_pad_place().as_deref() != Some(place.as_str()) {
            return Err("корабль должен стоять на площадке этой станции".into());
        }
        let ids: Vec<String> = self
            .econ
            .items
            .iter()
            .filter(|i| i.loc == Loc::ShipStorage)
            .map(|i| i.id.clone())
            .collect();
        if ids.is_empty() {
            return Err("хранилище добычи пусто".into());
        }
        for id in &ids {
            self.move_item(
                id,
                Loc::Storage {
                    place: place.clone(),
                },
            );
        }
        Ok(json!({"batches": ids}))
    }

    // ----- refining -----

    fn a_refine_start(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal(p, "refinery")?;
        let bid = a["batch"].as_str().ok_or("нет batch")?;
        let it = self.econ.item(bid)?.clone();
        if it.loc
            != (Loc::Storage {
                place: place.clone(),
            })
            || it.kind != ItemKind::Batch
        {
            return Err("эта партия не на складе этой станции".into());
        }
        let pass = it.passport.clone().ok_or("у партии нет паспорта")?;
        let method = a["method"].as_str().unwrap_or("fast").to_string();
        let raw = it.mass_g;
        let hundreds = (raw + 99_999) / 100_000;
        let (output, out_g, cost, duration) = match (pass.kind, method.as_str()) {
            (RockKind::Ore, "fast") => (ItemKind::Metal, raw * 45 / 100, 12 * hundreds, 60.0),
            (RockKind::Ore, "careful") => (ItemKind::Metal, raw * 57 / 100, 18 * hundreds, 120.0),
            (RockKind::Ice, _) => (ItemKind::Water, raw * 70 / 100, 7 * hundreds, 90.0),
            (RockKind::Stone, _) => return Err("пустую породу не перерабатывают".into()),
            _ => return Err("способ: fast или careful".into()),
        };
        let method = if pass.kind == RockKind::Ice {
            "water".to_string()
        } else {
            method
        };
        self.pay("player", "refinery", cost, &format!("переработка {bid}"))?;
        self.econ.next_id += 1;
        let job = self.econ.next_id;
        self.move_item(bid, Loc::Refinery { job });
        self.econ.jobs.push(Job {
            id: job,
            place: place.clone(),
            batch: bid.to_string(),
            method: method.clone(),
            input_g: raw,
            output,
            output_g: out_g,
            slag_g: raw - out_g,
            cost,
            duration_s: duration,
            status: "queued".into(),
            started: None,
            ends: None,
        });
        self.fact(
            "refine_job",
            json!({"job": job, "batch": bid, "method": method, "output_g": out_g, "cost": cost}),
        );
        self.run_refineries();
        let j = self.econ.jobs.iter().find(|j| j.id == job).cloned();
        Ok(json!({"job": j}))
    }

    /// Start queued jobs on free machines and finish those whose time is up.
    pub(crate) fn run_refineries(&mut self) {
        let now = self.t;
        let mut done = Vec::new();
        for j in self.econ.jobs.iter_mut() {
            if j.status == "running" && j.ends.is_some_and(|e| now >= e - 1e-9) {
                j.status = "done".into();
                done.push(j.id);
            }
        }
        for id in done {
            self.fact("refine_done", json!({"job": id}));
        }
        let places: Vec<String> = self.econ.jobs.iter().map(|j| j.place.clone()).collect();
        for place in places {
            loop {
                let running = self
                    .econ
                    .jobs
                    .iter()
                    .filter(|j| j.place == place && j.status == "running")
                    .count();
                if running >= MACHINES {
                    break;
                }
                let Some(j) = self
                    .econ
                    .jobs
                    .iter_mut()
                    .find(|j| j.place == place && j.status == "queued")
                else {
                    break;
                };
                // A queued job starts on the first frame a machine is free.
                j.status = "running".into();
                j.started = Some(now);
                j.ends = Some(now + j.duration_s);
                let id = j.id;
                self.fact("refine_started", json!({"job": id}));
            }
        }
    }

    fn a_refine_collect(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal(p, "refinery")?;
        let jid = a["job"].as_u64().ok_or("нет job")?;
        let j = self
            .econ
            .jobs
            .iter()
            .find(|j| j.id == jid)
            .cloned()
            .ok_or("нет такой работы")?;
        if j.place != place {
            return Err("эта работа на другой станции".into());
        }
        if j.status != "done" {
            return Err(if j.status == "collected" {
                "уже забрано".into()
            } else {
                "ещё не готово".into()
            });
        }
        self.move_item(&j.batch, Loc::Gone);
        self.fact("slag", json!({"job": jid, "grams": j.slag_g}));
        let out = self.add_item(
            j.output,
            j.output.name().to_string(),
            j.output_g,
            Loc::Storage { place },
            "refinery",
        );
        if let Some(jm) = self.econ.jobs.iter_mut().find(|x| x.id == jid) {
            jm.status = "collected".into();
        }
        Ok(json!({"item": out, "grams": j.output_g}))
    }

    // ----- crafting -----

    fn a_craft_start(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal(p, "bench")?;
        let key = a["recipe"].as_str().ok_or("нет recipe")?;
        let r = RECIPES
            .iter()
            .find(|r| r.key == key)
            .ok_or("нет такого рецепта")?;
        let here = Loc::Storage {
            place: place.clone(),
        };
        let mut metal: Vec<(String, i64)> = self
            .econ
            .items
            .iter()
            .filter(|i| i.kind == ItemKind::Metal && i.loc == here)
            .map(|i| (i.id.clone(), i.mass_g))
            .collect();
        let have: i64 = metal.iter().map(|m| m.1).sum();
        if have < r.metal_g {
            return Err(format!(
                "мало металла: нужно {} кг, есть {} кг",
                r.metal_g / 1000,
                have / 1000
            ));
        }
        metal.sort_by_key(|m| std::cmp::Reverse(m.1));
        let mut need = r.metal_g;
        for (id, g) in metal {
            if need == 0 {
                break;
            }
            let take = need.min(g);
            need -= take;
            if take == g {
                self.move_item(&id, Loc::Gone);
            } else if let Some(it) = self.econ.item_mut(&id) {
                it.mass_g -= take;
            }
            self.fact("metal_used", json!({"item": id, "grams": take}));
        }
        self.econ.next_id += 1;
        let id = self.econ.next_id;
        let c = Craft {
            id,
            place,
            recipe: key.to_string(),
            metal_g: r.metal_g,
            step: 0,
            steps: r.parts.len(),
            done: false,
        };
        self.econ.crafts.push(c.clone());
        self.fact("craft_started", json!({"craft": id, "recipe": key}));
        Ok(json!({"craft": c}))
    }

    fn a_craft_step(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal(p, "bench")?;
        let cid = a["craft"].as_u64().ok_or("нет craft")?;
        let c = self
            .econ
            .crafts
            .iter()
            .find(|c| c.id == cid)
            .cloned()
            .ok_or("нет такой сборки")?;
        if c.place != place {
            return Err("эта сборка на другом верстаке".into());
        }
        if c.done {
            return Err("сборка закончена".into());
        }
        let r = RECIPES
            .iter()
            .find(|r| r.key == c.recipe)
            .ok_or("нет рецепта")?;
        let (part, grams) = r.parts[c.step];
        let step = c.step + 1;
        let mut out = json!({"craft": cid, "step": step, "part": part, "grams": grams});
        if let Some(cm) = self.econ.crafts.iter_mut().find(|x| x.id == cid) {
            cm.step = step;
            cm.done = step == cm.steps;
        }
        self.fact(
            "craft_step",
            json!({"craft": cid, "step": step, "part": part, "grams": grams}),
        );
        if step == c.steps {
            let mass: i64 = r.parts.iter().map(|p| p.1).sum();
            self.fact("scrap", json!({"craft": cid, "grams": c.metal_g - mass}));
            let item = self.add_item(
                r.kind,
                r.kind.name().to_string(),
                mass,
                Loc::Storage { place },
                "bench",
            );
            out["item"] = Value::String(item);
        }
        Ok(out)
    }

    // ----- shop -----

    fn a_sell(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal(p, "shop")?;
        let id = a["item"].as_str().ok_or("нет item")?;
        let it = self.econ.item(id)?.clone();
        if it.good.is_some() {
            return self.lane_sell(&place, &it);
        }
        if it.loc != (Loc::Storage { place }) {
            return Err("этот предмет не на складе здесь".into());
        }
        let price = sell_price(&it).ok_or("это здесь не покупают")?;
        self.move_item(id, Loc::Gone);
        self.pay("shop", "player", price, &format!("продажа {}", it.name))?;
        Ok(json!({"item": id, "credits": price}))
    }

    fn a_buy(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal(p, "shop")?;
        match a["product"].as_str() {
            Some("power_block") => {}
            Some(p) if p.starts_with("good:") => return self.lane_buy(&place, &p[5..]),
            _ => return Err("в продаже силовой блок и товары порта".into()),
        }
        self.pay("player", "shop", BUY_POWER_BLOCK, "покупка силового блока")?;
        let id = self.add_item(
            ItemKind::PowerBlock,
            "Силовой блок".into(),
            POWER_BLOCK_G,
            Loc::Storage { place },
            "shop",
        );
        Ok(json!({"item": id, "credits": BUY_POWER_BLOCK}))
    }

    // ----- wear and repair -----

    /// Hands at the repair terminal of the place where the ship stands, or at
    /// the ship's service hatch.
    pub(crate) fn at_service(&self, p: V3, hatch: bool) -> Res<String> {
        let place = self
            .ship_pad_place()
            .ok_or("корабль должен стоять на площадке")?;
        if hatch {
            let d = dist(self.ship.to_system(SERVICE_HATCH), p);
            if d > HAND_REACH {
                return Err(format!(
                    "далеко до сервисного люка: {d:.1} м, нужно {HAND_REACH} м"
                ));
            }
            return Ok(place);
        }
        let (tp, _) = self.at_terminal(p, "repair")?;
        if tp != place {
            return Err("корабль стоит на другой станции".into());
        }
        Ok(place)
    }

    fn a_diagnose(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        self.at_service(p, false)?;
        self.pay("player", "repair", DIAGNOSE, "диагностика")?;
        self.econ.diagnosed = true;
        let parts: Vec<Value> = self
            .ship
            .components
            .iter()
            .map(|c| json!({"key": c.key, "name": c.name, "health": c.health(), "installed": c.installed, "history": c.history}))
            .collect();
        let advice = if self.ship.power_health() < 60 {
            "силовой блок изношен: заменить"
        } else {
            "всё исправно"
        };
        self.fact("diagnosed", json!({"advice": advice}));
        Ok(json!({"parts": parts, "advice": advice}))
    }

    fn a_power(&mut self, a: &Value, on: bool) -> Res<Value> {
        let p = self.actor_pos(a)?;
        if self.at_service(p, true).is_err() {
            self.at_service(p, false)?;
        }
        if on
            && !self
                .ship
                .component("power_block")
                .is_some_and(|c| c.installed)
        {
            return Err("силовой блок не установлен".into());
        }
        self.ship.power_on = on;
        self.fact("power", json!({"on": on}));
        Ok(json!({"power_on": on}))
    }

    fn a_remove_block(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let place = self.at_service(p, true)?;
        if self.ship.power_on {
            return Err("сначала выключите питание".into());
        }
        let c = self
            .ship
            .component("power_block")
            .cloned()
            .ok_or("нет силового блока")?;
        if !c.installed {
            return Err("силовой блок уже снят".into());
        }
        let id = match c.item.clone() {
            Some(id) => {
                self.move_item(&id, Loc::Storage { place });
                id
            }
            None => self.add_item(
                ItemKind::PowerBlock,
                "Силовой блок (снят)".into(),
                POWER_BLOCK_G,
                Loc::Storage { place },
                "ship",
            ),
        };
        if let Some(it) = self.econ.item_mut(&id) {
            it.history = c.history.clone();
        }
        if let Some(cm) = self.ship.component_mut("power_block") {
            cm.installed = false;
            cm.history.clear();
            cm.item = None;
        }
        Ok(json!({"item": id, "health": c.health()}))
    }

    fn a_install_block(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let place = self.at_service(p, true)?;
        if self.ship.power_on {
            return Err("сначала выключите питание".into());
        }
        if self
            .ship
            .component("power_block")
            .is_some_and(|c| c.installed)
        {
            return Err("силовой блок уже стоит".into());
        }
        let id = if a["buy"].as_bool() == Some(true) {
            self.pay(
                "player",
                "repair",
                INSTALL_POWER_BLOCK,
                "силовой блок с установкой",
            )?;
            self.add_item(
                ItemKind::PowerBlock,
                "Силовой блок".into(),
                POWER_BLOCK_G,
                Loc::Storage {
                    place: place.clone(),
                },
                "repair",
            )
        } else {
            let id = a["item"].as_str().ok_or("нет item")?.to_string();
            let it = self.econ.item(&id)?;
            if it.kind != ItemKind::PowerBlock
                || it.loc
                    != (Loc::Storage {
                        place: place.clone(),
                    })
            {
                return Err("нужен силовой блок со склада здесь".into());
            }
            id
        };
        let history = self.econ.item(&id)?.history.clone();
        self.move_item(&id, Loc::Installed);
        if let Some(cm) = self.ship.component_mut("power_block") {
            cm.installed = true;
            cm.history = history;
            cm.item = Some(id.clone());
        }
        Ok(json!({"item": id, "health": self.ship.power_health()}))
    }

    fn a_repair_test(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        if self.at_service(p, true).is_err() {
            self.at_service(p, false)?;
        }
        let installed = self
            .ship
            .component("power_block")
            .is_some_and(|c| c.installed);
        if !installed {
            return Err("силовой блок не установлен".into());
        }
        self.ship.power_on = true;
        let health = self.ship.power_health();
        let ok = health >= 60;
        self.fact("tested", json!({"power_block": health, "ok": ok}));
        Ok(json!({"passed": ok, "power_block": health, "thrust_factor": self.ship.thrust_factor()}))
    }

    /// Contracts whose time ran out fail.
    pub(crate) fn run_contracts(&mut self) {
        let now = self.t;
        let mut failed = Vec::new();
        for c in self.econ.contracts.iter_mut() {
            if c.status == "accepted" && c.accepted_at.is_some_and(|t0| now - t0 > c.deadline_s) {
                c.status = "failed".into();
                failed.push(c.id.clone());
            }
        }
        for id in failed {
            self.lane_failed(&id);
            self.fact("contract", json!({"contract": id, "status": "failed"}));
        }
    }

    /// The cells of the cassette: the item in each, or `None`.
    pub fn cells(&self) -> [Option<String>; 6] {
        let mut out: [Option<String>; 6] = Default::default();
        for i in &self.econ.items {
            if let Loc::Cell { cell } = i.loc {
                out[cell] = Some(i.id.clone());
            }
        }
        out
    }

    /// Grams in the ship's mining storage.
    pub fn storage_used(&self) -> i64 {
        self.econ
            .items
            .iter()
            .filter(|i| i.loc == Loc::ShipStorage)
            .map(|i| i.mass_g)
            .sum()
    }
}
