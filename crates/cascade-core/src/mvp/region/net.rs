//! The trade network of the district: stocks, production lines, prices and
//! the trucks that carry one node's goods to another.
//!
//! Goods come only out of the ground (`dig_*` recipes) and leave only by
//! people's use and by conversion in a line; [`Net::ledger`] keeps the count
//! and a test checks it. Stocks are whole thousandths of a unit, a unit is
//! one 1 SCU crate, a truck carries six. A line runs at its own power while
//! it has its inputs and room for its output, so a shortage walks down the
//! chain by itself: no ore, no metal, no parts, no modules.
//!
//! Prices follow the stock (linear, as in X4: Foundations): a full store
//! sells cheap, an empty one pays more. Each free truck takes the haul with
//! the best score — how soon the receiver runs dry against the time of the
//! trip — and reserves the goods, so two never race for one crate. Distant
//! goods go through the hub, because the hub is what they are scored against.
//!
//! The trucks are real vehicles (`vehicle.rs`): they drive on the graded
//! roads, wait at a gate for a free dock, are loaded crate by crate and can
//! be shot. While nobody is in the district the same trips run as timers;
//! the first time a person looks, every truck stands where its trip is.
//!
//! What the player does with all this (market, freight, loaders) is in
//! [`trade`].

use super::super::World;
use super::super::economy::Res;
use super::super::math::V3;
use super::person::TAP_MIN;
use super::roads::Route;
use super::vehicle::wheelbase;
use super::{Region, local3};
use serde_json::{Map, Value, json};
use std::collections::{BTreeMap, BTreeSet, VecDeque};

mod guests;
mod runs;
pub mod trade;

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["market", "filler", "tanker"];
/// A unit in thousandths.
pub const U: i64 = 1_000;
/// Crates on a truck.
const BAY: usize = 6;
/// The network ran this long before the day begins, seconds.
const PRE_RUN_S: f64 = 5_400.0;
/// The pump stopped this long before the day begins, seconds.
const PUMP_STOOD_S: f64 = 1_500.0;
/// The network thinks this often, seconds.
const STEP: f64 = 0.5;
/// Trucks in a yard, m/s.
const YARD_V: f64 = 8.0;
/// The rear wheels of a truck steer too on the last metres into a dock.
const DOCK_SQUARE: f64 = 9.0;
/// A dock is chosen this far before the gate; without one the truck stops
/// this far before it, metres.
const ASK_DOCK: f64 = 170.0;
/// A loader takes the crate at this part of its move; it comes for it before
/// that and carries it after.
const TAKEN: f64 = 0.4;
/// The first crate comes out of the store so long after the call, seconds;
/// a filler only has to come down.
const LEAD_S: f64 = 5.0;
const LEAD_TANK_S: f64 = 2.0;
/// The loader is clear of the truck so long after the last crate, seconds.
const CLEAR_S: f64 = 2.0;
/// The load of a line is what it did in the last hour, kept in these parts.
const HOUR_PARTS: usize = 12;
const HOUR_PART_S: f64 = 300.0;
const GATE_STOP: f64 = 16.0;
/// A new truck comes into service this long after a loss, seconds.
const NEW_TRUCK_S: f64 = 480.0;
/// Water or food for fewer minutes than this comes first.
const THIRST_MIN: f64 = 45.0;
/// People ration water and food under the share of the tank where the taps
/// run dry: this part of the normal use is left.
const RATION: f64 = 0.04;
/// Trips older than this leave the flows, seconds.
const FLOW_S: f64 = 3_600.0;
/// The player buys above and sells below the price, basis points.
const SPREAD_BP: i64 = 500;
/// A hidden place is found from this far, by somebody no higher over the
/// ground than this, metres.
const SEEN: f64 = 900.0;
const LOW: f64 = 40.0;

type P2 = [f64; 2];

/// What a line does now.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum LineState {
    #[default]
    Run,
    NoInput,
    Full,
    Broken,
    Captured,
}

impl LineState {
    pub fn id(self) -> &'static str {
        match self {
            LineState::Run => "run",
            LineState::NoInput => "no_input",
            LineState::Full => "full",
            LineState::Broken => "broken",
            LineState::Captured => "captured",
        }
    }
}

/// A production line. It moves in tenths of a batch, so every amount stays
/// whole.
#[derive(Clone, Debug, Default)]
pub struct Line {
    pub id: String,
    pub name: String,
    /// (good, thousandths) of a tenth of a batch.
    pub input: Vec<(usize, i64)>,
    pub output: Vec<(usize, i64)>,
    /// Batches a minute at full power.
    pub per_min: f64,
    pub machine: Option<String>,
    /// Its machine works.
    pub ok: bool,
    pub state: LineState,
    /// The good that it waits for.
    pub need: Vec<usize>,
    /// Tenths of a batch that are due.
    due: f64,
    /// Seconds since it last made something.
    idle: f64,
    /// How busy it was in the last hour, 0…1.
    pub load: f64,
    /// Seconds of work in each part of the last hour, and the line's clock.
    work: [f64; HOUR_PARTS],
    clock: f64,
}

impl Line {
    /// `dt` seconds have gone by, at work or not.
    fn note(&mut self, dt: f64, works: bool) {
        let part = |t: f64| (t / HOUR_PART_S) as usize;
        let (was, now) = (part(self.clock), part(self.clock + dt));
        self.clock += dt;
        if now != was {
            self.work[now % HOUR_PARTS] = 0.0;
        }
        if works {
            self.work[now % HOUR_PARTS] += dt;
        }
        let whole = (HOUR_PARTS - 1) as f64 * HOUR_PART_S + self.clock % HOUR_PART_S;
        let seen = self.clock.min(whole).max(1.0);
        self.load = (self.work.iter().sum::<f64>() / seen).min(1.0);
    }
}

/// A dock of a node, in the district's coordinates.
#[derive(Clone, Debug, Default)]
pub struct Dock {
    pub id: String,
    /// Where a truck's middle stands.
    pub pos: P2,
    pub yaw: f64,
    /// Lines from the gate into the dock and out of it.
    pub path: Vec<P2>,
    pub out: Vec<P2>,
    /// A water filler.
    pub filler: bool,
    /// Where its loader puts crates down, place-local.
    pub drop: V3,
    /// The truck of the network that stands in it or is on its way to it.
    pub taken: Option<usize>,
    /// The same of a vehicle that is not the network's: its fleet number.
    pub guest: Option<usize>,
}

/// A node of the network.
#[derive(Clone, Debug, Default)]
pub struct Node {
    pub id: String,
    pub place: String,
    /// Served by the network's trucks (the raiders are not).
    pub net: bool,
    /// Has a market terminal: the player can buy and sell here.
    pub trades: bool,
    /// On the player's map.
    pub known: bool,
    pub captured: bool,
    pub stock: Vec<i64>,
    pub cap: Vec<i64>,
    /// Thousandths a second that the people use.
    uses: Vec<f64>,
    owe: Vec<f64>,
    pub lines: Vec<Line>,
    /// Units a minute that the node takes at full power.
    pub demand: Vec<f64>,
    pub makes: Vec<bool>,
    /// What it keeps for its own lines, thousandths.
    keep: Vec<i64>,
    pub docks: Vec<Dock>,
    /// A shortage of this good was announced.
    low: Vec<bool>,
    /// How hard the shift works: 1, less without water or food (life.rs).
    pub hands: f64,
    /// What the player's name adds to the price here, basis points: below
    /// zero a discount (law.rs, `law_prices`).
    pub terms: i64,
}

impl Node {
    /// Do people here use the good up?
    pub fn uses_any(&self, g: usize) -> bool {
        self.uses[g] > 0.0
    }
}

/// One trip: units of a good from a node to a node.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Haul {
    pub from: usize,
    pub to: usize,
    pub good: usize,
    pub n: usize,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    /// Stands and waits for a haul.
    #[default]
    Idle,
    /// Empty on the way to the goods.
    ToLoad,
    Load,
    /// Loaded on the way to the receiver.
    ToDrop,
    Unload,
    /// Empty on the way to the hub, to wait there.
    ToRest,
    /// Destroyed; a new one comes later.
    Lost,
}

/// A truck of the network.
#[derive(Clone, Debug, Default)]
pub struct Truck {
    pub id: String,
    /// Its number in the fleet, once it stands in the world.
    pub car: Option<usize>,
    /// A water tanker: carries water and nothing else.
    pub tank: bool,
    pub phase: Phase,
    /// The node where it stands or that it left.
    pub at: usize,
    /// The node it drives to.
    pub goal: usize,
    pub haul: Option<Haul>,
    /// The good in every cell.
    pub load: Vec<Option<usize>>,
    /// The dock (of `at` when it stands, of `goal` when it drives).
    pub dock: Option<usize>,
    /// The dock that it is leaving: (node, dock).
    leaving: Option<(usize, usize)>,
    /// How far the loader is with the crate in its hands, 0…1.
    pub k: f64,
    /// Seconds: to the next thought, left of a drive out of sight, to a new truck.
    pub left: f64,
    whole: f64,
    route: Route,
    /// Metres of its line behind the road's end (a dock's path), or minus
    /// the metres of road that the line leaves out.
    after: f64,
    tail: Vec<P2>,
    /// Told to stand (a raid, a checkpoint).
    pub stopped: bool,
    idle: f64,
    still: f64,
    /// Its load was in the world as a loss already.
    pub trips: u32,
}

/// A trip that ended.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Trip {
    pub t: f64,
    pub from: usize,
    pub to: usize,
    pub good: usize,
    pub n: usize,
}

/// News of the network.
#[derive(Clone, Debug, Default)]
pub struct Event {
    pub id: u64,
    pub kind: String,
    pub t: f64,
    pub node: Option<usize>,
    pub good: Option<usize>,
    pub road: String,
    pub at: Option<P2>,
    pub text: String,
    pub until: f64,
}

/// What came and went, thousandths by good.
#[derive(Clone, Debug, Default)]
pub struct Ledger {
    /// In stores and on trucks when the day began.
    pub start: Vec<i64>,
    pub dug: Vec<i64>,
    pub made: Vec<i64>,
    pub eaten: Vec<i64>,
    pub used: Vec<i64>,
    /// Put into and taken out of stores by the player and other parts.
    pub given: Vec<i64>,
    pub taken: Vec<i64>,
    /// Went down with a truck.
    pub lost: Vec<i64>,
}

/// The whole network.
#[derive(Clone, Debug, Default)]
pub struct Net {
    /// Ids of the goods; everything else counts them by number.
    pub goods: Vec<String>,
    base: Vec<i64>,
    /// How far the price moves from the base, basis points.
    swing: Vec<i64>,
    pub nodes: Vec<Node>,
    pub trucks: Vec<Truck>,
    /// Trucks of others that come to its docks.
    pub guests: Vec<guests::Guest>,
    pub trips: VecDeque<Trip>,
    pub events: Vec<Event>,
    pub ledger: Ledger,
    pub trade: trade::Trade,
    pub(crate) hub: usize,
    water: usize,
    food: usize,
    /// Metres by road between nodes.
    way: Vec<Vec<f64>>,
    /// What the rest of the district takes of a good, units a minute.
    hub_use: Vec<f64>,
    speed: f64,
    crate_s: f64,
    /// Hidden places off the network (a stash) that the player has found.
    found: BTreeSet<String>,
    /// 0 while one shift gives over to the next, else 1 (day.rs).
    pub rest: f64,
    /// The trucks stand in the world.
    pub placed: bool,
    acc: f64,
    watch: f64,
    /// World time (below zero before the day begins).
    clock: f64,
    next: u64,
}

/// A truck as the raiders see it ([`World::net_trucks`]).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct NetTruck {
    pub id: String,
    /// Its number in the fleet.
    pub idx: usize,
    /// The road's id ("" in a yard) and metres along it.
    pub road: String,
    pub s: f64,
    pub from: String,
    pub to: String,
    /// What it carries ("" when empty) and how many crates.
    pub good: String,
    pub units: i64,
}

fn milli(goods: &[String], m: &BTreeMap<String, f64>) -> Vec<i64> {
    goods
        .iter()
        .map(|g| m.get(g).map_or(0, |v| (v * U as f64).round() as i64))
        .collect()
}

impl Net {
    pub fn new(_seed: u64, r: &Region) -> Net {
        let goods: Vec<String> = r.data.goods.keys().cloned().collect();
        let gi = |id: &str| goods.iter().position(|g| g == id);
        let n_goods = goods.len();
        let mut nodes = Vec::new();
        for d in &r.data.nodes {
            let cap = milli(&goods, &d.cap);
            let per_min: Vec<f64> = goods
                .iter()
                .map(|g| d.uses.get(g).copied().unwrap_or(0.0))
                .collect();
            let mut demand = per_min.clone();
            for (g, v) in goods.iter().zip(&mut demand) {
                *v += d.ships.get(g).copied().unwrap_or(0.0);
            }
            let mut makes = vec![false; n_goods];
            let mut own = vec![false; n_goods];
            let part = |m: &BTreeMap<String, f64>| -> Vec<(usize, i64)> {
                m.iter()
                    .filter_map(|(g, v)| Some((gi(g)?, (v * U as f64 / 10.0).round() as i64)))
                    .collect()
            };
            let mut lines = Vec::new();
            for l in &d.recipes {
                let (input, output) = (part(&l.input), part(&l.output));
                for (g, q) in &input {
                    demand[*g] += *q as f64 / 100.0 * l.per_min;
                    own[*g] = true;
                }
                for (g, _) in &output {
                    makes[*g] = true;
                }
                lines.push(Line {
                    id: l.id.clone(),
                    name: l.name.clone(),
                    input,
                    output,
                    per_min: l.per_min,
                    machine: l.machine.clone(),
                    ok: true,
                    load: 1.0,
                    ..Line::default()
                });
            }
            let keep = (0..n_goods)
                .map(|g| if own[g] && makes[g] { cap[g] / 4 } else { 0 })
                .collect();
            nodes.push(Node {
                id: d.id.clone(),
                place: d.place.clone(),
                net: !d.hidden,
                trades: false,
                known: !d.hidden,
                captured: d.captured,
                stock: milli(&goods, &d.start),
                cap,
                uses: per_min.iter().map(|v| v * U as f64 / 60.0).collect(),
                owe: vec![0.0; n_goods],
                lines,
                demand,
                makes,
                keep,
                docks: Vec::new(),
                low: vec![false; n_goods],
                hands: 1.0,
                terms: 0,
            });
        }
        let hub = nodes.iter().position(|n| n.id == "hub").unwrap_or(0);
        let hub_use = (0..n_goods)
            .map(|g| {
                nodes
                    .iter()
                    .enumerate()
                    .filter(|(i, n)| n.net && (*i == hub || !n.makes[g]))
                    .map(|(_, n)| n.demand[g])
                    .sum()
            })
            .collect();
        let way = nodes
            .iter()
            .map(|a| {
                nodes
                    .iter()
                    .map(|b| {
                        if a.id == b.id {
                            0.0
                        } else {
                            r.roads.route(&a.id, &b.id).map_or(1e9, |w| w.len)
                        }
                    })
                    .collect()
            })
            .collect();
        let tr = &r.data.traffic;
        // How far an empty or a full store moves the price, basis points: a
        // dry tap is felt most of all.
        let swing = |id: &str, class: &str| match (id, class) {
            ("water", _) => 8_000,
            (_, "need") => 4_000,
            _ => 2_500,
        };
        let mut net = Net {
            rest: 1.0,
            base: goods.iter().map(|g| r.data.goods[g].base).collect(),
            swing: goods
                .iter()
                .map(|g| swing(g, &r.data.goods[g].class))
                .collect(),
            hub,
            water: gi("water").unwrap_or(usize::MAX),
            food: gi("food").unwrap_or(usize::MAX),
            goods,
            nodes,
            way,
            hub_use,
            speed: if tr.speed > 1.0 { tr.speed } else { 17.0 },
            crate_s: if tr.load_s_per_unit > 0.0 {
                tr.load_s_per_unit
            } else {
                5.0
            },
            ledger: Ledger::fresh(n_goods),
            ..Net::default()
        };
        for k in 0..tr.trucks {
            net.trucks.push(Truck {
                id: format!("tr{}", k + 1),
                tank: k < tr.tankers,
                at: hub,
                goal: hub,
                load: vec![None; BAY],
                left: 20.0 * k as f64,
                ..Truck::default()
            });
        }
        net.warm_up(r);
        net
    }

    /// The hours before the day begins: the trucks' trips run as timers, so
    /// that the day finds them on the roads. The stores of the morning are
    /// the data's own (`start`), and the pump has stood for a while.
    fn warm_up(&mut self, r: &Region) {
        let dt = 5.0;
        let steps = (PRE_RUN_S / dt) as usize;
        for s in 0..steps {
            self.clock = s as f64 * dt - PRE_RUN_S;
            if self.clock >= -PUMP_STOOD_S && self.clock - dt < -PUMP_STOOD_S {
                self.machines(false);
            }
            self.make(dt);
            self.dream(dt);
        }
        self.clock = 0.0;
        self.machines(false);
        let goods = self.goods.clone();
        for (n, d) in self.nodes.iter_mut().zip(&r.data.nodes) {
            n.stock = milli(&goods, &d.start);
            n.owe.fill(0.0);
            n.low.fill(false);
            for l in &mut n.lines {
                l.due = 0.0;
            }
        }
        // Nobody pours: one tanker waits under the filler, the rest at the hub.
        let ice = self.index("icework");
        let (hub, water) = (self.hub, self.water);
        let mut first = true;
        for t in self.trucks.iter_mut().filter(|t| t.tank) {
            t.at = match ice {
                Some(i) if first => i,
                _ => hub,
            };
            first = false;
            t.goal = t.at;
            t.phase = Phase::Idle;
            t.haul = None;
            t.load.fill(None);
            t.left = 4.0;
            t.k = 0.0;
        }
        self.trips.retain(|x| x.good != water || x.t < -900.0);
        self.events.clear();
        self.ledger = Ledger::fresh(goods.len());
        for g in 0..goods.len() {
            self.ledger.start[g] = self.total(g);
        }
    }

    /// Every machine that the player can mend works (true) or stands.
    fn machines(&mut self, ok: bool) {
        for l in self.nodes.iter_mut().flat_map(|n| n.lines.iter_mut()) {
            if l.machine.is_some() {
                l.ok = ok;
            }
        }
    }

    /// Is the place on the player's map?
    pub fn knows(&self, id: &str) -> bool {
        self.index(id)
            .map_or_else(|| self.found.contains(id), |i| self.nodes[i].known)
    }

    pub fn index(&self, node: &str) -> Option<usize> {
        self.nodes.iter().position(|n| n.id == node)
    }
    pub fn good(&self, id: &str) -> Option<usize> {
        self.goods.iter().position(|g| g == id)
    }

    /// Thousandths of a good in every store and on every truck.
    pub fn total(&self, g: usize) -> i64 {
        let stores: i64 = self.nodes.iter().map(|n| n.stock[g]).sum();
        let trucks = self
            .trucks
            .iter()
            .flat_map(|t| &t.load)
            .filter(|x| **x == Some(g))
            .count() as i64;
        stores + trucks * U
    }

    /// Whole crates of a good that a node can spare for another one that has
    /// room: its people and its lines keep three of what they live on.
    pub fn spare(&self, a: usize, b: usize, g: usize) -> i64 {
        let (a, b) = (&self.nodes[a], &self.nodes[b]);
        let own = if a.demand[g] > 0.0 { 3 * U } else { 0 };
        let can = a.stock[g] - a.keep[g].max(own);
        can.min(b.cap[g] - b.stock[g]).max(0) / U
    }

    /// Does the filler (or the loader) of a node give this good now?
    fn gives(&self, node: usize, g: usize) -> bool {
        let n = &self.nodes[node];
        !(n.captured
            || n.lines
                .iter()
                .any(|l| !l.ok && l.output.iter().any(|o| o.0 == g)))
    }

    /// Run the lines and the people's use for `dt` seconds.
    fn make(&mut self, dt: f64) {
        let (water, food) = (self.water, self.food);
        let led = &mut self.ledger;
        for n in &mut self.nodes {
            for l in &mut n.lines {
                l.idle += dt;
                if n.captured || !l.ok {
                    l.state = if n.captured {
                        LineState::Captured
                    } else {
                        LineState::Broken
                    };
                    l.note(dt, false);
                    l.need.clear();
                    continue;
                }
                let rate = l.per_min / 6.0 * n.hands * self.rest; // tenths of a batch a second
                l.due += rate * dt;
                let mut why = None;
                while l.due >= 1.0 {
                    if l.input.iter().any(|(g, q)| n.stock[*g] < *q) {
                        why = Some(LineState::NoInput);
                    } else if l.output.iter().any(|(g, q)| n.stock[*g] + q > n.cap[*g]) {
                        why = Some(LineState::Full);
                    }
                    if why.is_some() {
                        l.due = 1.0;
                        break;
                    }
                    for (g, q) in &l.input {
                        n.stock[*g] -= q;
                        led.eaten[*g] += q;
                    }
                    for (g, q) in &l.output {
                        n.stock[*g] += q;
                        if l.input.is_empty() {
                            led.dug[*g] += q;
                        } else {
                            led.made[*g] += q;
                        }
                    }
                    l.due -= 1.0;
                    l.idle = 0.0;
                }
                l.note(dt, why.is_none());
                // A short wait between two crates is not a stop.
                match why {
                    Some(w) if l.idle > 2.0 / rate.max(1e-6) + 6.0 => {
                        l.state = w;
                        l.need = l
                            .input
                            .iter()
                            .filter(|(g, q)| w == LineState::NoInput && n.stock[*g] < *q)
                            .map(|x| x.0)
                            .collect();
                    }
                    Some(_) => {}
                    None => {
                        l.state = LineState::Run;
                        l.need.clear();
                    }
                }
            }
            if n.captured {
                continue;
            }
            for g in 0..n.uses.len() {
                if n.uses[g] <= 0.0 {
                    continue;
                }
                let share = n.stock[g] as f64 / n.cap[g].max(1) as f64;
                let ration = match share {
                    s if s >= TAP_MIN => 1.0,
                    _ if g == water || g == food => RATION,
                    s => (s / TAP_MIN).max(0.1),
                };
                n.owe[g] += n.uses[g] * ration * dt;
                let q = (n.owe[g].floor() as i64).max(0);
                let q_real = q.min(n.stock[g]);
                n.stock[g] -= q_real;
                led.used[g] += q_real;
                n.owe[g] -= q as f64;
            }
        }
    }

    // ----- prices -----

    /// The price of a good at a node with `stock` thousandths there.
    fn price_at(&self, node: usize, g: usize, stock: i64) -> i64 {
        let (b, c) = (self.base[g], self.nodes[node].cap[g]);
        if c <= 0 {
            return b;
        }
        let s = stock.clamp(0, c);
        let num = b * (10_000 * c + self.swing[g] * (c - 2 * s));
        let den = 10_000 * c;
        ((num + den / 2) / den + self.carriage(node, g)).max(1)
    }

    /// The carriage in a price: who makes a good sells it at the gate, under
    /// the usual price; who waits for it pays for the way; the hub passes it
    /// on.
    fn carriage(&self, node: usize, g: usize) -> i64 {
        let n = &self.nodes[node];
        // Water is what everybody drinks: the councils carry it at cost.
        if g == self.water {
            return 0;
        }
        let way = 8 + self.base[g] / 8;
        if n.makes[g] {
            -way
        } else if node != self.hub && n.demand[g] > 0.0 {
            way
        } else {
            0
        }
    }

    /// The usual price of a good and how far the stock moves it, basis points.
    pub(crate) fn usual(&self, good: &str) -> (i64, i64) {
        (self.good(good)).map_or((0, 0), |g| (self.base[g], self.swing[g]))
    }

    /// How busy the line that makes a good at a node was in the last hour.
    pub(crate) fn line_load(&self, node: &str, good: &str) -> f64 {
        let (Some(n), Some(g)) = (self.index(node), self.good(good)) else {
            return 0.0;
        };
        (self.nodes[n].lines.iter())
            .find(|l| l.output.iter().any(|o| o.0 == g))
            .map_or(0.0, |l| l.load)
    }

    /// The stock of a good at a node and its room, thousandths.
    pub(crate) fn store(&self, node: &str, good: &str) -> (i64, i64) {
        match (self.index(node), self.good(good)) {
            (Some(n), Some(g)) => (self.nodes[n].stock[g], self.nodes[n].cap[g]),
            _ => (0, 0),
        }
    }

    /// The best number of crates to carry from `a` to `b` with the player's
    /// prices, each crate moving both, and what they bring in all.
    pub fn run(&self, a: usize, b: usize, g: usize) -> (i64, i64) {
        let (from, to) = (&self.nodes[a], &self.nodes[b]);
        let most = (from.stock[g] / U).min((to.cap[g] - to.stock[g]) / U);
        let (mut best, mut sum) = ((0, 0), 0);
        for i in 0..most.min(BAY as i64) {
            sum += self.bid(b, g, i) - self.ask(a, g, i);
            if sum > best.1 {
                best = (i + 1, sum);
            }
        }
        best
    }

    pub fn price(&self, node: usize, g: usize) -> i64 {
        self.price_at(node, g, self.nodes[node].stock[g])
    }

    /// What a unit costs the player here when `gone` units are bought
    /// already: with the trader's part, which a good name takes away.
    pub fn ask(&self, node: usize, g: usize, gone: i64) -> i64 {
        let p = self.price_at(node, g, self.nodes[node].stock[g] - gone * U);
        let part = (SPREAD_BP + self.nodes[node].terms).max(0);
        let back = (p * (10_000 - SPREAD_BP) / 10_000).max(1);
        ((p * (10_000 + part) + 9_999) / 10_000).max(back + 1)
    }

    /// What the node pays the player for a unit after `more` units.
    pub fn bid(&self, node: usize, g: usize, more: i64) -> i64 {
        let p = self.price_at(node, g, self.nodes[node].stock[g] + more * U);
        (p * (10_000 - SPREAD_BP) / 10_000).max(1)
    }

    // ----- the dispatcher -----

    /// Units promised to trucks and jobs at the source, and on their way to
    /// the receiver, by node and good.
    fn books(&self) -> (Vec<Vec<i64>>, Vec<Vec<i64>>) {
        let empty = vec![vec![0i64; self.goods.len()]; self.nodes.len()];
        let (mut promised, mut coming) = (empty.clone(), empty);
        for t in &self.trucks {
            let Some(h) = t.haul else { continue };
            let on = t.load.iter().flatten().count();
            match t.phase {
                Phase::ToLoad | Phase::Load => {
                    promised[h.from][h.good] += (h.n - on.min(h.n)) as i64;
                    coming[h.to][h.good] += h.n as i64;
                }
                Phase::ToDrop | Phase::Unload => coming[h.to][h.good] += on as i64,
                _ => {}
            }
        }
        self.trade.books(&mut promised, &mut coming, self);
        (promised, coming)
    }

    /// How many trucks are at a node or on their way there.
    fn crowd(&self, node: usize, but: usize) -> usize {
        self.trucks
            .iter()
            .enumerate()
            .filter(|(k, t)| {
                *k != but
                    && match t.phase {
                        Phase::ToLoad | Phase::ToDrop | Phase::ToRest => t.goal == node,
                        Phase::Lost => false,
                        _ => t.at == node,
                    }
            })
            .count()
    }

    fn room(&self, node: usize, but: usize) -> bool {
        let docks = self.nodes[node].docks.len();
        let most = match (node == self.hub, docks) {
            (true, _) => 9,
            (_, 0) => 3,
            (_, 1) => 1,
            (_, n) => n,
        };
        self.crowd(node, but) < most
    }

    /// The best haul for a free truck, if any is worth the way.
    fn dispatch(&self, k: usize) -> Option<Haul> {
        let t = &self.trucks[k];
        let (promised, coming) = self.books();
        let open = |n: &Node| n.net && !n.captured;
        let mut best: Option<(f64, Haul)> = None;
        for (b, to) in self.nodes.iter().enumerate() {
            if !open(to) || !self.room(b, k) {
                continue;
            }
            for g in 0..self.goods.len() {
                if (g == self.water) != t.tank || to.cap[g] == 0 {
                    continue;
                }
                let hub = b == self.hub;
                let demand = if hub { self.hub_use[g] } else { to.demand[g] };
                if demand <= 0.0 || (!hub && to.makes[g]) {
                    continue;
                }
                let have = to.stock[g] + coming[b][g] * U;
                let need = (to.cap[g] * 4 / 5 - have) / U;
                if need < 1 {
                    continue;
                }
                let minutes = have as f64 / U as f64 / demand;
                // People drink and eat here, and it ends before a truck that is
                // busy now can bring more.
                let thirst = (g == self.water || g == self.food)
                    && to.uses[g] > 0.0
                    && (have < to.cap[g] / 4 || minutes < THIRST_MIN);
                for (a, from) in self.nodes.iter().enumerate() {
                    let source = from.makes[g] || (a == self.hub && !hub);
                    if a == b || !open(from) || !source || !self.gives(a, g) {
                        continue;
                    }
                    if a != t.at && !self.room(a, k) {
                        continue;
                    }
                    let can = (from.stock[g] - from.keep[g]) / U - promised[a][g];
                    let n = need.min(can).min(BAY as i64);
                    if n < 1 || (n < 3 && minutes > 5.0 && !thirst) {
                        continue;
                    }
                    let way = self.way[t.at][a] + self.way[a][b];
                    let time = way / self.speed + 2.0 * n as f64 * self.crate_s + 45.0;
                    let weight = if thirst {
                        3.0
                    } else if hub {
                        0.8
                    } else {
                        1.0
                    };
                    let score = weight * (0.15 + 1.0 / (1.0 + minutes / 6.0)) * n as f64 / time;
                    if best.as_ref().is_none_or(|x| score > x.0) {
                        best = Some((
                            score,
                            Haul {
                                from: a,
                                to: b,
                                good: g,
                                n: n as usize,
                            },
                        ));
                    }
                }
            }
        }
        best.map(|b| b.1)
    }

    /// The loader puts one more crate on truck `k`; false when the store has
    /// none (somebody was faster).
    fn crate_on(&mut self, k: usize) -> bool {
        let Some(h) = self.trucks[k].haul else {
            return false;
        };
        let s = &mut self.nodes[h.from].stock[h.good];
        let Some(cell) = self.trucks[k].load.iter().position(Option::is_none) else {
            return false;
        };
        if *s < U {
            return false;
        }
        *s -= U;
        self.trucks[k].load[cell] = Some(h.good);
        true
    }

    /// The loader takes the last crate off truck `k` into the store.
    fn crate_off(&mut self, k: usize) -> bool {
        let Some(h) = self.trucks[k].haul else {
            return false;
        };
        let Some(cell) = self.trucks[k].load.iter().rposition(Option::is_some) else {
            return false;
        };
        if let Some(g) = self.trucks[k].load[cell].take() {
            self.nodes[h.to].stock[g] += U;
        }
        true
    }

    /// The trip of truck `k` is over: it counts, the truck is free.
    fn trip_ends(&mut self, k: usize) -> Option<Haul> {
        let h = self.trucks[k].haul.take()?;
        self.trips.push_back(Trip {
            t: self.clock,
            from: h.from,
            to: h.to,
            good: h.good,
            n: h.n,
        });
        while self
            .trips
            .front()
            .is_some_and(|x| x.t < self.clock - FLOW_S)
        {
            self.trips.pop_front();
        }
        let t = &mut self.trucks[k];
        t.phase = Phase::Idle;
        t.left = 2.0;
        t.idle = 0.0;
        t.trips += 1;
        Some(h)
    }

    /// The trucks' trips as timers, while nobody is there to see them.
    fn dream(&mut self, dt: f64) {
        for k in 0..self.trucks.len() {
            self.trucks[k].left -= dt;
            if self.trucks[k].left > 0.0 {
                continue;
            }
            let t = &self.trucks[k];
            let (phase, at, goal) = (t.phase, t.at, t.goal);
            let drive = |n: &mut Net, to: usize, phase: Phase| {
                let time = n.way[at][to] / n.speed + 25.0;
                let t = &mut n.trucks[k];
                t.goal = to;
                t.phase = phase;
                t.left = time;
                t.whole = time;
            };
            match phase {
                Phase::Idle => match self.dispatch(k) {
                    Some(h) => {
                        self.trucks[k].haul = Some(h);
                        drive(self, h.from, Phase::ToLoad);
                    }
                    None => self.trucks[k].left = 12.0,
                },
                Phase::ToLoad => {
                    let t = &mut self.trucks[k];
                    t.at = goal;
                    t.phase = Phase::Load;
                    t.left = self.crate_s;
                }
                Phase::Load => {
                    let on = self.crate_on(k);
                    let t = &mut self.trucks[k];
                    let n = t.load.iter().flatten().count();
                    let Some(h) = t.haul.as_mut() else {
                        t.phase = Phase::Idle;
                        continue;
                    };
                    if !on {
                        h.n = n;
                    }
                    if n >= h.n {
                        let to = h.to;
                        if n == 0 {
                            t.haul = None;
                            t.phase = Phase::Idle;
                            t.left = 10.0;
                        } else {
                            drive(self, to, Phase::ToDrop);
                        }
                    } else {
                        t.left = self.crate_s;
                    }
                }
                Phase::ToDrop => {
                    let t = &mut self.trucks[k];
                    t.at = goal;
                    t.phase = Phase::Unload;
                    t.left = self.crate_s;
                }
                Phase::Unload => {
                    self.crate_off(k);
                    let t = &mut self.trucks[k];
                    if t.load.iter().all(Option::is_none) {
                        self.trip_ends(k);
                    } else {
                        t.left = self.crate_s;
                    }
                }
                Phase::ToRest | Phase::Lost => {
                    let t = &mut self.trucks[k];
                    t.at = goal;
                    t.phase = Phase::Idle;
                    t.left = 5.0;
                }
            }
        }
    }

    // ----- news -----

    #[allow(clippy::too_many_arguments)]
    pub(crate) fn news(
        &mut self,
        kind: &str,
        node: Option<usize>,
        good: Option<usize>,
        road: &str,
        at: Option<P2>,
        text: String,
        lasts: f64,
    ) {
        self.next += 1;
        self.events.push(Event {
            id: self.next,
            kind: kind.into(),
            t: self.clock,
            node,
            good,
            road: road.into(),
            at,
            text,
            until: self.clock + lasts,
        });
        let now = self.clock;
        self.events.retain(|e| e.until > now);
        if self.events.len() > 16 {
            self.events.remove(0);
        }
    }

    /// Is the balance of a good right? What was at the start and came is what
    /// is there, was used and went (thousandths off, 0 when it is).
    pub fn leak(&self, g: usize) -> i64 {
        let l = &self.ledger;
        l.start[g] + l.dug[g] + l.made[g] + l.given[g]
            - l.eaten[g]
            - l.used[g]
            - l.taken[g]
            - l.lost[g]
            - self.total(g)
    }
}

impl Ledger {
    fn fresh(n: usize) -> Ledger {
        let z = vec![0; n];
        Ledger {
            start: z.clone(),
            dug: z.clone(),
            made: z.clone(),
            eaten: z.clone(),
            used: z.clone(),
            given: z.clone(),
            taken: z.clone(),
            lost: z,
        }
    }
}

fn gap(a: P2, b: P2) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}

fn length(p: &[P2]) -> f64 {
    p.windows(2).map(|w| gap(w[0], w[1])).sum()
}

/// Go on from line `a` along line `b`, without the points of `b` that are
/// too close to where `a` ends to turn round.
fn join(a: &mut Vec<P2>, b: &[P2]) {
    let from = a
        .last()
        .map_or(0, |l| b.iter().take_while(|p| gap(**p, *l) < 5.0).count());
    a.extend_from_slice(&b[from.min(b.len())..]);
}

/// Take the last `m` metres off a line.
fn cut_end(p: &mut Vec<P2>, m: f64) -> Vec<P2> {
    let mut left = m;
    let mut out = Vec::new();
    while p.len() > 2 && left > 0.5 {
        if let Some(x) = p.pop() {
            left -= gap(x, p[p.len() - 1]);
            out.push(x);
        }
    }
    out.reverse();
    out
}

/// The part's own data for the page (`region().net`).
pub fn fixed() -> Value {
    json!({"bay": BAY, "spread": SPREAD_BP as f64 / 10_000.0})
}

impl World {
    // ----- calls of the other parts -----

    /// Units of a good in a node's stock.
    pub(crate) fn net_stock(&self, node: &str, good: &str) -> f64 {
        let net = &self.region.net;
        match (net.index(node), net.good(good)) {
            (Some(n), Some(g)) => net.nodes[n].stock[g] as f64 / U as f64,
            _ => 0.0,
        }
    }

    /// The stock in whole thousandths of a unit.
    #[cfg(test)]
    pub(crate) fn net_milli(&self, node: &str, good: &str) -> i64 {
        let net = &self.region.net;
        match (net.index(node), net.good(good)) {
            (Some(n), Some(g)) => net.nodes[n].stock[g],
            _ => 0,
        }
    }

    /// Take units out of a node's stock; refuses when there are fewer.
    pub(crate) fn net_take(&mut self, node: &str, good: &str, units: f64, why: &str) -> Res<()> {
        let n = (units * U as f64).round() as i64;
        let net = &mut self.region.net;
        let (Some(i), Some(g)) = (net.index(node), net.good(good)) else {
            return Err("этого здесь не держат".into());
        };
        if net.nodes[i].stock[g] < n {
            return Err("на складе столько нет".into());
        }
        net.nodes[i].stock[g] -= n;
        net.ledger.taken[g] += n;
        if n > 0 {
            self.fact(
                "net_out",
                json!({"node": node, "good": good, "milli": n, "why": why}),
            );
        }
        Ok(())
    }

    /// Put units into a node's stock, up to its cap; how many went in.
    pub(crate) fn net_give(&mut self, node: &str, good: &str, units: f64, why: &str) -> f64 {
        let net = &mut self.region.net;
        let (Some(i), Some(g)) = (net.index(node), net.good(good)) else {
            return 0.0;
        };
        let room = (net.nodes[i].cap[g] - net.nodes[i].stock[g]).max(0);
        let n = ((units * U as f64).round() as i64).clamp(0, room);
        net.nodes[i].stock[g] += n;
        net.ledger.given[g] += n;
        if n > 0 {
            self.fact(
                "net_in",
                json!({"node": node, "good": good, "milli": n, "why": why}),
            );
        }
        n as f64 / U as f64
    }

    /// The price of a unit at a node now, credits.
    pub(crate) fn net_price(&self, node: &str, good: &str) -> i64 {
        let net = &self.region.net;
        match (net.index(node), net.good(good)) {
            (Some(n), Some(g)) => net.price(n, g),
            (None, Some(g)) => net.base[g],
            _ => 0,
        }
    }

    /// A production line's machine broke or works again.
    pub(crate) fn net_machine(&mut self, node: &str, machine: &str, ok: bool) {
        let net = &mut self.region.net;
        let Some(i) = net.index(node) else { return };
        let mut name = None;
        for l in &mut net.nodes[i].lines {
            if l.machine.as_deref() == Some(machine) && l.ok != ok {
                l.ok = ok;
                l.due = 0.0;
                name = Some(l.name.clone());
            }
        }
        let Some(line) = name else { return };
        let short = self.region.data.nodes[i].short.clone();
        let text = if ok {
            format!("{short}: {} — снова работает", line.to_lowercase())
        } else {
            format!("{short}: {} — стоит", line.to_lowercase())
        };
        self.region.net.news(
            if ok { "fixed" } else { "broken" },
            Some(i),
            None,
            "",
            None,
            text,
            600.0,
        );
        self.fact(
            "net_machine",
            json!({"node": node, "machine": machine, "ok": ok}),
        );
    }

    /// A node changes hands: captured (true) or free again.
    pub(crate) fn net_captured(&mut self, node: &str, captured: bool) {
        let net = &mut self.region.net;
        let Some(i) = net.index(node) else { return };
        if net.nodes[i].captured == captured {
            return;
        }
        net.nodes[i].captured = captured;
        let short = &self.region.data.nodes[i].short;
        let text = if captured {
            format!("{short} захвачен: товар не идёт")
        } else {
            format!("{short} свободен: туда пошли грузовики")
        };
        net.news(
            if captured { "captured" } else { "freed" },
            Some(i),
            None,
            "",
            None,
            text,
            900.0,
        );
        self.fact("net_captured", json!({"node": node, "captured": captured}));
    }

    /// Put a hidden place on the player's map and say so, once.
    pub(crate) fn net_reveal(&mut self, id: &str) {
        let d = &self.region.data;
        let node = d
            .nodes
            .iter()
            .filter(|n| n.hidden)
            .map(|n| (&n.id, &n.name));
        let sub = d.subplaces.iter().filter(|s| s.hidden);
        let Some(name) = node
            .chain(sub.map(|s| (&s.id, &s.name)))
            .find(|p| p.0 == id)
            .map(|p| p.1.clone())
        else {
            return;
        };
        let net = &mut self.region.net;
        if net.knows(id) {
            return;
        }
        match net.index(id) {
            Some(i) => net.nodes[i].known = true,
            None => {
                net.found.insert(id.to_string());
            }
        }
        self.fact("net_known", json!({"node": id}));
        self.message("Браслет", &format!("Новое место на карте: {name}"), "");
    }

    /// The hidden places that the player has just found: seen from near, on
    /// foot or from a car (not from a ship that passes over), or read of in
    /// the fugitive's note.
    fn net_find(&mut self) {
        let Some(e) = self.person_at() else {
            return;
        };
        let mut new: Vec<String> = Vec::new();
        if self.region.prison.note {
            new.push("stash".into());
        }
        let (d, geo) = (&self.region.data, &self.region.geo);
        let at = geo.xz(e);
        if geo.height_of(e) - geo.height(&self.terrain, at[0], at[1]) < LOW {
            let node = d.nodes.iter().filter(|n| n.hidden).map(|n| (&n.id, n.pos));
            let sub = d.subplaces.iter().filter(|s| s.hidden);
            new.extend(
                node.chain(sub.map(|s| (&s.id, s.pos)))
                    .filter(|x| gap(x.1, at) < SEEN)
                    .map(|x| x.0.clone()),
            );
        }
        for id in new {
            self.net_reveal(&id);
        }
    }

    /// The trucks that are in the world now.
    pub(crate) fn net_trucks(&self) -> Vec<NetTruck> {
        let net = &self.region.net;
        net.trucks
            .iter()
            .filter(|t| t.phase != Phase::Lost)
            .filter_map(|t| {
                let idx = t.car?;
                let (road, s) = self.net_on_road(t).unwrap_or_default();
                let on = t.load.iter().flatten().count();
                let name = |i: usize| net.nodes[i].id.clone();
                let good = t.load.iter().flatten().next();
                Some(NetTruck {
                    id: t.id.clone(),
                    idx,
                    road,
                    s,
                    from: name(t.haul.map_or(t.at, |h| h.from)),
                    to: name(t.haul.map_or(t.goal, |h| h.to)),
                    good: good.map_or(String::new(), |g| net.goods[*g].clone()),
                    units: on as i64,
                })
            })
            .collect()
    }

    /// Stand (true) or go on: a raid, a checkpoint.
    pub(crate) fn net_truck_stop(&mut self, id: &str, on: bool) {
        let Some(k) = self.region.net.trucks.iter().position(|t| t.id == id) else {
            return;
        };
        self.region.net.trucks[k].stopped = on;
        if let Some(car) = self.region.net.trucks[k].car {
            self.fleet_halt(car, on);
        }
    }

    /// A vehicle was destroyed: when it is a truck of the network, its
    /// crates lie round the wreck and a new truck comes later.
    pub(crate) fn net_truck_lost(&mut self, truck: &str, why: &str) {
        self.net_truck_gone(truck, why, true);
    }

    /// Somebody has taken it with its load: the network misses it.
    pub(crate) fn net_truck_taken(&mut self, truck: &str) {
        self.net_truck_gone(truck, "угнали", false);
    }

    /// `spills`: its crates lie round it, and there is a job to bring them.
    fn net_truck_gone(&mut self, truck: &str, why: &str, spills: bool) {
        let net = &mut self.region.net;
        let Some(k) = net.trucks.iter().position(|t| t.id == truck) else {
            return;
        };
        if net.trucks[k].phase == Phase::Lost {
            return;
        }
        let Some(car) = net.trucks[k].car else { return };
        let (road, s) = self
            .net_on_road(&self.region.net.trucks[k])
            .unwrap_or_default();
        let (xz, _) = self.fleet_at(car);
        let net = &mut self.region.net;
        for d in net.nodes.iter_mut().flat_map(|n| n.docks.iter_mut()) {
            if d.taken == Some(k) {
                d.taken = None;
            }
        }
        let t = &mut net.trucks[k];
        t.phase = Phase::Lost;
        t.left = NEW_TRUCK_S;
        t.dock = None;
        t.leaving = None;
        t.stopped = false;
        let load: Vec<usize> = t.load.iter_mut().filter_map(Option::take).collect();
        let haul = t.haul.take();
        let id = t.id.clone();
        for g in &load {
            net.ledger.lost[*g] += U;
        }
        self.region.fleet.cars[car].load.fill(None);
        let to = haul.map_or(self.region.net.hub, |h| h.to);
        let data = &self.region.data;
        let what = load.first().map_or_else(
            || "пустой".to_string(),
            |g| {
                let name = &data.goods[&self.region.net.goods[*g]].short;
                format!("{} × {name}", load.len())
            },
        );
        let where_ = data.roads.iter().find(|r| r.id == road).map_or_else(
            || format!("у «{}»", data.nodes[to].short),
            |r| r.name.clone(),
        );
        let text = format!(
            "Грузовик не дошёл до «{}»: {where_}, {what}",
            data.nodes[to].short
        );
        if spills {
            self.net_spill(car, &load, to);
        }
        self.region.net.news(
            "lost",
            Some(to),
            load.first().copied(),
            &road,
            Some(xz),
            text,
            1_200.0,
        );
        self.fact(
            "truck_lost",
            json!({"truck": id, "road": road, "s": s, "at": xz, "crates": load.len(), "why": why}),
        );
    }

    // ----- the trucks in the world -----

    /// The road under a truck: (its id, metres along it).
    fn net_on_road(&self, t: &Truck) -> Option<(String, f64)> {
        let drives = matches!(t.phase, Phase::ToLoad | Phase::ToDrop | Phase::ToRest);
        if !drives || t.route.legs.is_empty() {
            return None;
        }
        let left = match t.car {
            Some(c) => self.fleet_left(c).unwrap_or(0.0) - t.after,
            None => t.route.len * (t.left / t.whole.max(1.0)),
        };
        if left < 0.0 {
            return None;
        }
        let at = (t.route.len - left).max(0.0);
        let (r, s) = self.region.roads.road_at(&t.route, at)?;
        Some((self.region.roads.list[r].id.clone(), s))
    }

    /// The docks of every node, from the places' spots.
    fn net_find_docks(&mut self) {
        let geo = &self.region.geo;
        let mut all = Vec::new();
        for n in &self.region.net.nodes {
            let Some(pl) = self.places.get(&n.place) else {
                all.push((Vec::new(), false));
                continue;
            };
            let line = |v: &Value| -> Vec<P2> {
                v.as_array()
                    .map(|a| {
                        a.iter()
                            .filter_map(|p| Some([p[0].as_f64()?, p[1].as_f64()?]))
                            .map(|p| geo.xz(pl.frame.to_system([p[0], 0.0, p[1]])))
                            .collect()
                    })
                    .unwrap_or_default()
            };
            let docks = pl
                .spots
                .iter()
                .filter(|s| s["kind"].as_str() == Some("dock"))
                .filter_map(|s| {
                    let at = local3(&s["pos"])?;
                    let id = s["id"].as_str()?.to_string();
                    let (path, out) = (line(&s["path"]), line(&s["out"]));
                    if path.len() < 2 || out.len() < 2 {
                        return None;
                    }
                    let (a, b) = (path[path.len() - 2], path[path.len() - 1]);
                    let loader = pl.spots.iter().find(|l| {
                        l["kind"].as_str() == Some("loader") && l["dock"].as_str() == Some(&id)
                    });
                    Some(Dock {
                        pos: geo.xz(pl.frame.to_system(at)),
                        yaw: (a[0] - b[0]).atan2(a[1] - b[1]),
                        filler: loader.is_some_and(|l| l["type"].as_str() == Some("filler")),
                        drop: loader.and_then(|l| local3(&l["drop"])).unwrap_or(at),
                        id,
                        path,
                        out,
                        taken: None,
                        guest: None,
                    })
                })
                .collect();
            all.push((docks, pl.terminals.iter().any(|t| t.kind == "market")));
        }
        for (n, (docks, trades)) in self.region.net.nodes.iter_mut().zip(all) {
            n.docks = docks;
            n.trades = trades;
        }
    }

    /// Is the vehicle in this dock (its middle within `r` metres)?
    fn net_car_in(&self, car: usize, node: usize, dock: usize, r: f64) -> bool {
        let d = &self.region.net.nodes[node].docks[dock];
        gap(self.fleet_at(car).0, d.pos) < r
    }

    /// The docks that a truck (`own`: its fleet number) may use: nobody's,
    /// nobody stands in them, and the player's is left alone.
    fn net_docks(&self, node: usize, own: Option<usize>) -> Vec<usize> {
        let n = &self.region.net.nodes[node];
        let mut free: Vec<usize> = (0..n.docks.len())
            .filter(|d| {
                let dock = &n.docks[*d];
                dock.taken.is_none()
                    && (dock.guest.is_none() || dock.guest == own)
                    && !self.region.fleet.cars.iter().enumerate().any(|(i, c)| {
                        !c.hidden && Some(i) != own && self.net_car_in(i, node, *d, 6.5)
                    })
            })
            .collect();
        match self.trade_dock_for_player(node) {
            trade::Hold::Dock(d) => free.retain(|x| *x != d),
            trade::Hold::Any if n.docks.len() > 1 && free.len() < 2 => free.clear(),
            _ => {}
        }
        free
    }

    /// A dock for truck `k` of the network.
    fn net_free_dock(&self, node: usize, k: usize) -> Option<usize> {
        let net = &self.region.net;
        let n = &net.nodes[node];
        let mut free = self.net_docks(node, net.trucks[k].car);
        let tank = net.trucks[k].tank;
        free.sort_by_key(|d| n.docks[*d].filler != tank);
        // At the hub they spread over the docks.
        if node == net.hub && !free.is_empty() {
            return Some(free[(k * 5 + net.trucks[k].trips as usize * 3) % free.len()]);
        }
        free.first().copied()
    }

    /// The first time a person looks: every truck stands where its trip is.
    fn net_place_trucks(&mut self) {
        self.net_find_docks();
        self.region.net.placed = true;
        let mut on_road: Vec<P2> = Vec::new();
        for k in 0..self.region.net.trucks.len() {
            let id = self.region.net.trucks[k].id.clone();
            let Some(car) = self.fleet_index(&id) else {
                continue;
            };
            self.region.net.trucks[k].car = Some(car);
            if self.region.net.trucks[k].phase == Phase::Lost {
                continue;
            }
            {
                let c = &mut self.region.fleet.cars[car];
                c.hidden = false;
                c.engine = true;
                c.energy = 100.0;
            }
            let t = &self.region.net.trucks[k];
            let (at, goal, phase) = (t.at, t.goal, t.phase);
            let stands = matches!(phase, Phase::Idle | Phase::Load | Phase::Unload);
            if stands && let Some(d) = self.net_free_dock(at, k) {
                let dock = &mut self.region.net.nodes[at].docks[d];
                dock.taken = Some(k);
                let (p, yaw) = (dock.pos, dock.yaw);
                self.region.net.trucks[k].dock = Some(d);
                self.fleet_place(car, p[0], p[1], yaw);
                self.net_show_load(k);
                continue;
            }
            // On the road: a part of the way behind it. One that has no dock
            // comes back to its node (or waits before the hub).
            let from = if !stands {
                at
            } else if at == self.region.net.hub {
                self.region.net.index("works").unwrap_or(at)
            } else {
                self.region.net.hub
            };
            let to = if stands { at } else { goal };
            if stands {
                let t = &mut self.region.net.trucks[k];
                t.phase = match phase {
                    Phase::Load => Phase::ToLoad,
                    Phase::Unload => Phase::ToDrop,
                    _ => Phase::ToRest,
                };
                t.at = from;
                t.goal = to;
                t.whole = 1.0;
                t.left = 0.1;
            }
            let ids = (
                self.region.net.nodes[from].id.clone(),
                self.region.net.nodes[to].id.clone(),
            );
            let Some(route) = self.region.roads.route(&ids.0, &ids.1) else {
                continue;
            };
            if route.legs.is_empty() {
                continue;
            }
            let t = &self.region.net.trucks[k];
            let done = 1.0 - (t.left / t.whole.max(1.0)).clamp(0.0, 1.0);
            let mut s = (route.len * done).clamp(30.0, route.len - 60.0);
            let pose = |s: f64| {
                let w = self
                    .region
                    .roads
                    .road_at(&route, s)
                    .map_or(8.0, |(r, _)| self.region.roads.list[r].width);
                self.region.roads.along(&route, s, w * 0.25)
            };
            for _ in 0..60 {
                let p = pose(s);
                if on_road.iter().all(|q| gap(*q, [p.x, p.z]) > 40.0) || s < 60.0 {
                    break;
                }
                s -= 45.0;
            }
            let p = pose(s.max(20.0));
            on_road.push([p.x, p.z]);
            let lane = self.fleet_lane(&route);
            let near = (0..lane.len())
                .min_by(|a, b| gap(lane[*a], [p.x, p.z]).total_cmp(&gap(lane[*b], [p.x, p.z])))
                .unwrap_or(0);
            let rest = lane[(near + 1).min(lane.len() - 1)..].to_vec();
            self.fleet_place(car, p.x, p.z, p.yaw);
            self.region.net.trucks[k].route = route;
            self.net_show_load(k);
            self.net_line(k, Vec::new(), rest);
            self.region.fleet.cars[car].v = self.region.net.speed * 0.8;
        }
        self.trade_first_jobs();
    }

    /// The vehicle carries what the truck of the network has.
    fn net_show_load(&mut self, k: usize) {
        let net = &self.region.net;
        let t = &net.trucks[k];
        let Some(car) = t.car else { return };
        let mut load: Vec<Option<String>> = t
            .load
            .iter()
            .map(|g| g.map(|g| net.goods[g].clone()))
            .collect();
        // The crate that the loader has taken already hangs in its hands.
        if t.phase == Phase::Unload
            && t.k >= TAKEN
            && let Some(x) = load.iter_mut().rev().find(|x| x.is_some())
        {
            *x = None;
        }
        self.region.fleet.cars[car].load = load;
    }

    /// Put truck `k` on its line: out of a yard, along a lane; it stops
    /// before the gate until it has a dock.
    fn net_line(&mut self, k: usize, yard: Vec<P2>, mut lane: Vec<P2>) {
        let Some(car) = self.region.net.trucks[k].car else {
            return;
        };
        let tail = cut_end(&mut lane, GATE_STOP);
        let mut pts = yard;
        let first = length(&pts);
        join(&mut pts, &lane);
        let speed = self.region.net.speed;
        self.fleet_go(car, &pts, speed);
        self.net_slow(car, first, f64::MAX);
        let t = &mut self.region.net.trucks[k];
        t.after = -length(&tail) - 8.0;
        t.tail = tail;
        t.still = 0.0;
    }

    /// Yard speed on the first and the last metres of a line.
    fn net_slow(&mut self, car: usize, first: f64, last: f64) {
        let brake = self
            .fleet_def(car)
            .map_or(2.0, |d| (d.brake * 0.4).min(3.0));
        let Some(g) = self.region.fleet.cars[car].go.as_mut() else {
            return;
        };
        for (v, s) in g.v.iter_mut().zip(&g.s) {
            if *s < first || *s > last {
                *v = v.min(YARD_V);
            }
        }
        for k in (0..g.v.len().saturating_sub(1)).rev() {
            let reach = (g.v[k + 1] * g.v[k + 1] + 2.0 * brake * (g.s[k + 1] - g.s[k])).sqrt();
            g.v[k] = g.v[k].min(reach);
        }
    }

    /// Send truck `k` to a node.
    fn net_head(&mut self, k: usize, to: usize, phase: Phase) {
        let t = &mut self.region.net.trucks[k];
        t.phase = phase;
        t.goal = to;
        t.still = 0.0;
        t.k = 0.0;
        let (at, dock) = (t.at, t.dock);
        if at == to {
            if dock.is_some() {
                self.net_arrive(k);
            }
            return;
        }
        let ids = (
            self.region.net.nodes[at].id.clone(),
            self.region.net.nodes[to].id.clone(),
        );
        let Some(route) = self.region.roads.route(&ids.0, &ids.1) else {
            return;
        };
        let lane = self.fleet_lane(&route);
        let yard = dock.map_or(Vec::new(), |d| {
            self.region.net.nodes[at].docks[d].out.clone()
        });
        let t = &mut self.region.net.trucks[k];
        t.route = route;
        t.leaving = dock.map(|d| (at, d));
        t.dock = None;
        self.net_line(k, yard, lane);
    }

    /// Dock `d` of the goal is truck `k`'s: its line goes on into it.
    fn net_take_dock(&mut self, k: usize, d: usize) {
        let t = &self.region.net.trucks[k];
        let (goal, tail) = (t.goal, t.tail.clone());
        let Some(car) = t.car else { return };
        self.region.net.nodes[goal].docks[d].taken = Some(k);
        let after = self.net_into(car, &tail, goal, d);
        let t = &mut self.region.net.trucks[k];
        t.dock = Some(d);
        t.tail.clear();
        t.after = after;
        if t.stopped {
            self.fleet_halt(car, true);
        }
    }

    /// The line of a truck before a gate goes on, by the last metres of its
    /// lane, into dock `d` of the node. How long the dock's own line is.
    fn net_into(&mut self, car: usize, tail: &[P2], node: usize, d: usize) -> f64 {
        let mut pts: Vec<P2> = match &self.region.fleet.cars[car].go {
            Some(g) => g.pts[g.s.partition_point(|s| *s <= g.at + 1.5)..].to_vec(),
            None => Vec::new(),
        };
        join(&mut pts, tail);
        let (at, _) = self.fleet_at(car);
        let road = pts.first().map_or(0.0, |p| gap(at, *p)) + length(&pts);
        let mut path = self.region.net.nodes[node].docks[d].path.clone();
        // The front axle stops half a wheelbase past the middle.
        let half = self.fleet_def(car).map_or(2.85, |d| wheelbase(d) * 0.5);
        let (a, b) = (path[path.len() - 2], path[path.len() - 1]);
        let l = gap(a, b).max(1e-6);
        path.push([
            b[0] + (b[0] - a[0]) / l * half,
            b[1] + (b[1] - a[1]) / l * half,
        ]);
        let after = length(&path);
        if pts.is_empty() {
            // It stands at the gate: only what is ahead of it.
            let f = {
                let y = self.fleet_at(car).1;
                [-y.sin(), -y.cos()]
            };
            let ahead = |p: &P2| (p[0] - at[0]) * f[0] + (p[1] - at[1]) * f[1] > half + 1.0;
            let from = path.iter().position(ahead).unwrap_or(0);
            path.drain(..from);
        }
        join(&mut pts, &path);
        let speed = self.region.net.speed;
        self.fleet_go(car, &pts, speed);
        self.fleet_square(car, DOCK_SQUARE);
        self.net_slow(car, 0.0, road);
        after
    }

    /// Truck `k` stands in its dock.
    fn net_arrive(&mut self, k: usize) {
        let crate_s = self.region.net.crate_s;
        let t = &mut self.region.net.trucks[k];
        t.at = t.goal;
        t.k = match (t.phase, t.tank) {
            (Phase::ToLoad, true) => -LEAD_TANK_S / crate_s,
            (Phase::ToLoad, false) => -LEAD_S / crate_s,
            _ => 0.0,
        };
        t.idle = 0.0;
        t.left = 4.0;
        t.phase = match t.phase {
            Phase::ToLoad => Phase::Load,
            Phase::ToDrop => Phase::Unload,
            _ => Phase::Idle,
        };
    }

    /// One truck for `dt` seconds.
    fn net_truck_step(&mut self, k: usize, dt: f64) {
        let t = &self.region.net.trucks[k];
        let (phase, goal) = (t.phase, t.goal);
        let Some(car) = t.car else { return };
        // Its old dock is free once it is out of it.
        if let Some((n, d)) = t.leaving
            && !self.net_car_in(car, n, d, 11.0)
        {
            self.region.net.nodes[n].docks[d].taken = None;
            self.region.net.trucks[k].leaving = None;
        }
        let crate_s = self.region.net.crate_s;
        match phase {
            Phase::ToLoad | Phase::ToDrop | Phase::ToRest => {
                let left = self.fleet_left(car);
                let docked = self.region.net.trucks[k].dock.is_some();
                if !docked {
                    if left.is_none_or(|l| l < ASK_DOCK)
                        && let Some(d) = self.net_free_dock(goal, k)
                    {
                        self.net_take_dock(k, d);
                    }
                } else if left.is_none() {
                    self.net_arrive(k);
                }
                self.net_unstick(k, car, dt);
            }
            Phase::Idle => {
                self.net_charge(car, dt);
                let t = &mut self.region.net.trucks[k];
                t.idle += dt;
                t.left -= dt;
                if t.left > 0.0 || t.stopped {
                    return;
                }
                t.left = 4.0 + k as f64 * 0.13;
                if let Some(h) = self.region.net.dispatch(k) {
                    self.region.net.trucks[k].haul = Some(h);
                    self.net_head(k, h.from, Phase::ToLoad);
                    return;
                }
                let t = &self.region.net.trucks[k];
                let net = &self.region.net;
                let (hub, at) = (net.hub, t.at);
                // A tanker may wait under the filler; the rest wait at the hub.
                let waits = t.tank && !net.gives(at, net.water) && net.nodes[at].docks.len() > 1;
                if at != hub && !waits && t.idle > 45.0 && net.room(hub, k) {
                    self.net_head(k, hub, Phase::ToRest);
                }
            }
            Phase::Load => {
                self.net_charge(car, dt);
                let Some(h) = self.region.net.trucks[k].haul else {
                    self.region.net.trucks[k].phase = Phase::Idle;
                    return;
                };
                if !self.region.net.gives(h.from, h.good) {
                    // The filler stands: it waits under it, or gives up.
                    let t = &mut self.region.net.trucks[k];
                    t.k = 0.0;
                    if t.load.iter().all(Option::is_none) {
                        t.haul = None;
                        t.phase = Phase::Idle;
                        t.idle = 0.0;
                    }
                    return;
                }
                let t = &mut self.region.net.trucks[k];
                if t.load.iter().flatten().count() >= h.n {
                    // All aboard: the loader goes up, then the truck starts.
                    t.left -= dt;
                    if t.left <= 0.0 {
                        t.k = 0.0;
                        self.net_head(k, h.to, Phase::ToDrop);
                    }
                    return;
                }
                t.k += dt / crate_s;
                if t.k < 1.0 {
                    return;
                }
                t.k -= 1.0;
                let on = self.region.net.crate_on(k);
                self.net_show_load(k);
                let t = &mut self.region.net.trucks[k];
                let n = t.load.iter().flatten().count();
                let mut h = h;
                if !on {
                    h.n = n;
                    t.haul = Some(h);
                }
                if n >= h.n {
                    if n == 0 {
                        t.haul = None;
                        t.phase = Phase::Idle;
                        t.idle = 0.0;
                    } else {
                        t.k = 0.0;
                        t.left = CLEAR_S;
                    }
                }
            }
            Phase::Unload => {
                self.net_charge(car, dt);
                let t = &mut self.region.net.trucks[k];
                let was = t.k;
                t.k += dt / crate_s;
                if t.k < 1.0 {
                    if was < TAKEN && t.k >= TAKEN {
                        self.net_show_load(k);
                    }
                    return;
                }
                t.k -= 1.0;
                self.region.net.crate_off(k);
                self.net_show_load(k);
                if self.region.net.trucks[k].load.iter().all(Option::is_none)
                    && let Some(h) = self.region.net.trip_ends(k)
                {
                    self.net_trip_paid(k, h);
                }
            }
            Phase::Lost => self.net_new_truck(k, car, dt),
        }
    }

    /// The receiver pays the sender for a trip.
    fn net_trip_paid(&mut self, k: usize, h: Haul) {
        let net = &self.region.net;
        let sum = net.price(h.to, h.good) * h.n as i64;
        let (a, b, g) = (
            net.nodes[h.from].id.clone(),
            net.nodes[h.to].id.clone(),
            net.goods[h.good].clone(),
        );
        let truck = net.trucks[k].id.clone();
        let _ = self.pay(&format!("n:{b}"), &format!("n:{a}"), sum, "поставка сети");
        self.fact(
            "net_trip",
            json!({"truck": truck, "from": a, "to": b, "good": g, "units": h.n, "credits": sum}),
        );
    }

    /// Docks charge the network's trucks.
    fn net_charge(&mut self, car: usize, dt: f64) {
        let c = &mut self.region.fleet.cars[car];
        c.energy = (c.energy + dt * 1.5).min(100.0);
    }

    /// A truck that stands on the road for no reason of its own goes round;
    /// where nobody looks it is put further along.
    fn net_unstick(&mut self, k: usize, car: usize, dt: f64) {
        let v = self.region.fleet.cars[car].v;
        let t = &mut self.region.net.trucks[k];
        if v > 0.3 || t.stopped || t.dock.is_none() {
            t.still = 0.0;
            return;
        }
        t.still += dt;
        if t.still < 50.0 {
            return;
        }
        t.still = 20.0;
    }

    /// Nobody closer than `r` metres to a district point.
    fn net_unseen(&self, p: P2, r: f64) -> bool {
        self.person_at()
            .is_none_or(|e| gap(self.region.geo.xz(e), p) > r)
    }

    /// A lost truck: later a new one of its number stands in a dock of the
    /// hub, when nobody looks at the wreck or the dock.
    fn net_new_truck(&mut self, k: usize, car: usize, dt: f64) {
        let t = &mut self.region.net.trucks[k];
        t.left -= dt;
        if t.left > 0.0 {
            return;
        }
        let hub = self.region.net.hub;
        let wreck = self.fleet_at(car).0;
        let Some(d) = self.net_free_dock(hub, k) else {
            return;
        };
        let (p, yaw) = {
            let x = &self.region.net.nodes[hub].docks[d];
            (x.pos, x.yaw)
        };
        if !self.net_unseen(wreck, 350.0) || !self.net_unseen(p, 350.0) {
            return;
        }
        // Somebody has taken it: not while he sits in it or keeps goods on it.
        let used = self.region.fleet.player.is_some_and(|p| p.0 == car)
            || self.fleet_cells(car).iter().any(Option::is_some);
        if used {
            return;
        }
        let hull = self.fleet_def(car).map_or(180, |d| d.hull);
        let c = &mut self.region.fleet.cars[car];
        c.wreck = false;
        c.hull = hull;
        c.parts.values_mut().for_each(|x| *x = 100);
        c.energy = 100.0;
        c.engine = true;
        c.hidden = false;
        self.fleet_place(car, p[0], p[1], yaw);
        self.region.net.nodes[hub].docks[d].taken = Some(k);
        let t = &mut self.region.net.trucks[k];
        t.phase = Phase::Idle;
        t.at = hub;
        t.goal = hub;
        t.dock = Some(d);
        t.left = 5.0;
        t.idle = 0.0;
        let id = t.id.clone();
        // The hub, whose truck it is, pays the garage of the settlement for
        // the repair: a tenth of the price of a new one.
        let bill = self.fleet_def(car).map_or(0, |d| d.price / 10);
        let hub = format!("n:{}", self.region.net.nodes[hub].id);
        let _ = self.pay(&hub, "n:settlement", bill, "ремонт грузовика");
        self.fact("truck_new", json!({"truck": id, "repair": bill}));
    }

    // ----- the clock -----

    pub(crate) fn net_tick(&mut self, dt: f64) {
        if self.region.net.nodes.is_empty() {
            return;
        }
        if self.person_at().is_some() && !self.region.net.placed {
            self.net_place_trucks();
        }
        self.region.net.clock = self.t;
        self.trade_tick(dt);
        // The loaders move all the time: the page shows every crate go in.
        let at_dock = |t: &Truck| matches!(t.phase, Phase::Load | Phase::Unload);
        if self.region.net.placed {
            for k in 0..self.region.net.trucks.len() {
                if at_dock(&self.region.net.trucks[k]) {
                    self.net_truck_step(k, dt);
                }
            }
        }
        let net = &mut self.region.net;
        net.acc += dt;
        if net.acc < STEP {
            return;
        }
        let step = std::mem::take(&mut net.acc);
        net.make(step);
        if net.placed {
            for k in 0..self.region.net.trucks.len() {
                if !at_dock(&self.region.net.trucks[k]) {
                    self.net_truck_step(k, step);
                }
            }
            self.guests_tick(step);
        } else {
            net.dream(step);
        }
        self.region.net.watch += step;
        if self.region.net.watch >= 1.0 {
            self.region.net.watch = 0.0;
            self.net_watch();
        }
    }

    /// News: who holds the mine, what runs out, what the player has found.
    fn net_watch(&mut self) {
        self.net_find();
        let held: Vec<(String, bool)> = self
            .fight
            .outposts
            .iter()
            .filter_map(|o| Some((self.node_of_place(&o.place)?, !o.cleared)))
            .collect();
        for (node, captured) in held {
            self.net_captured(&node, captured);
        }
        let mut say = Vec::new();
        for (i, n) in self.region.net.nodes.iter_mut().enumerate() {
            if !n.net || n.captured {
                continue;
            }
            for g in 0..n.uses.len() {
                if n.uses[g] <= 0.0 {
                    continue;
                }
                let share = n.stock[g] as f64 / n.cap[g].max(1) as f64;
                if share < TAP_MIN && !n.low[g] {
                    n.low[g] = true;
                    say.push((i, g));
                } else if share > 0.3 {
                    n.low[g] = false;
                }
            }
        }
        for (i, g) in say {
            let d = &self.region.data;
            let good = &d.goods[&self.region.net.goods[g]].name;
            let text = format!("{}: кончается {}", d.nodes[i].short, good.to_lowercase());
            self.region
                .net
                .news("shortage", Some(i), Some(g), "", None, text, 900.0);
        }
        // A shortage that is over leaves the news.
        let net = &mut self.region.net;
        let over: Vec<u64> = net
            .events
            .iter()
            .filter(|e| match (e.kind.as_str(), e.node, e.good) {
                ("shortage", Some(n), Some(g)) => !net.nodes[n].low[g],
                _ => false,
            })
            .map(|e| e.id)
            .collect();
        net.events.retain(|e| !over.contains(&e.id));
    }

    pub(crate) fn net_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        self.trade_act(kind, a)
    }

    // ----- the page's side -----

    /// A node's state in a word and why, in plain Russian.
    fn net_status(&self, i: usize) -> (&'static str, String) {
        let net = &self.region.net;
        let n = &net.nodes[i];
        let short = |g: usize| self.region.data.goods[&net.goods[g]].short.as_str();
        if n.captured {
            return ("captured", "захвачен «Ржавыми»: ничего не отгружает".into());
        }
        if let Some(l) = n.lines.iter().find(|l| l.state == LineState::Broken) {
            return ("stopped", format!("{}: сломано", l.name));
        }
        let mut need: Vec<&str> = Vec::new();
        for l in &n.lines {
            if l.state == LineState::NoInput {
                for g in &l.need {
                    if !need.contains(&short(*g)) {
                        need.push(short(*g));
                    }
                }
            }
        }
        if !need.is_empty() {
            return ("short", format!("не хватает: {}", need.join(", ")));
        }
        let out: Vec<&str> = (0..n.uses.len()).filter(|g| n.low[*g]).map(short).collect();
        if !out.is_empty() {
            return ("short", format!("кончается: {}", out.join(", ")));
        }
        ("ok", String::new())
    }

    pub(crate) fn net_json(&self) -> Value {
        let net = &self.region.net;
        let r1 = |v: i64| (v as f64 / 100.0).round() / 10.0;
        let id = |i: usize| net.nodes[i].id.as_str();
        let gid = |g: usize| net.goods[g].as_str();
        let mut nodes = Map::new();
        for (i, n) in net.nodes.iter().enumerate() {
            let (status, why) = self.net_status(i);
            let (mut stock, mut cap, mut price, mut buy) =
                (Map::new(), Map::new(), Map::new(), Map::new());
            for g in 0..net.goods.len() {
                if n.cap[g] <= 0 {
                    continue;
                }
                stock.insert(gid(g).into(), json!(r1(n.stock[g])));
                cap.insert(gid(g).into(), json!(n.cap[g] / U));
                if n.trades {
                    price.insert(gid(g).into(), json!(net.ask(i, g, 0)));
                    buy.insert(gid(g).into(), json!(net.bid(i, g, 0)));
                }
            }
            let lines: Vec<Value> = n
                .lines
                .iter()
                .map(|l| {
                    json!({"id": l.id, "name": l.name, "state": l.state.id(),
                        "k": (l.load * 100.0).round() / 100.0,
                        "need": l.need.iter().map(|g| gid(*g)).collect::<Vec<_>>()})
                })
                .collect();
            let docks: Vec<Value> = n
                .docks
                .iter()
                .map(|d| {
                    let t = d.taken.map(|k| &net.trucks[k]);
                    let guest = d.guest.map(|i| &self.region.fleet.cars[i].id);
                    let at = net.guests.iter().find(|g| Some(g.car) == d.guest);
                    json!({"id": d.id, "truck": t.map(|t| t.id.clone()), "guest": guest,
                        "guest_k": at.and_then(guests::Guest::crate_k), "guest_s": guests::CRATE_S,
                        "state": t.map(|t| self.net_truck_state(t))})
                })
                .collect();
            nodes.insert(
                n.id.clone(),
                obj!({"status": status, "why": why, "known": n.known, "stock": stock,
                    "cap": cap, "price": price, "buy": buy, "lines": lines, "docks": docks}),
            );
        }
        // A hidden place off the network has nothing but a name.
        for s in self.region.data.subplaces.iter().filter(|s| s.hidden) {
            nodes.insert(
                s.id.clone(),
                json!({"status": "ok", "why": "", "known": net.knows(&s.id), "stock": {},
                    "cap": {}, "price": {}, "buy": {}, "lines": [], "docks": []}),
            );
        }
        let trucks: Vec<Value> = net
            .trucks
            .iter()
            .map(|t| {
                let (road, s) = self.net_on_road(t).unwrap_or_default();
                let xz = t.car.map_or([0.0, 0.0], |c| self.fleet_at(c).0);
                let load: Vec<Option<&str>> = t.load.iter().map(|g| g.map(gid)).collect();
                let on = t.load.iter().flatten().count();
                let far = t.car.and_then(|c| self.fleet_left(c)).unwrap_or(0.0);
                let stands = matches!(t.phase, Phase::Load | Phase::Unload | Phase::Idle);
                let node = if stands { t.at } else { t.goal };
                json!({"id": t.id, "idx": t.car, "tank": t.tank,
                    "from": id(t.haul.map_or(t.at, |h| h.from)),
                    "to": id(t.haul.map_or(t.goal, |h| h.to)),
                    "good": t.haul.map(|h| gid(h.good)), "units": on,
                    "all": t.haul.map_or(0, |h| h.n),
                    "state": self.net_truck_state(t), "load": load,
                    "node": id(node),
                    "dock": t.dock.map(|d| net.nodes[node].docks[d].id.clone()),
                    "k": (t.k * 100.0).round() / 100.0,
                    "eta_s": (far / net.speed).round(),
                    "road": road, "s": s.round(), "x": xz[0].round(), "z": xz[1].round()})
            })
            .collect();
        let mut flows: BTreeMap<(usize, usize, usize), usize> = BTreeMap::new();
        for x in &net.trips {
            if x.t > net.clock - FLOW_S {
                *flows.entry((x.from, x.to, x.good)).or_default() += x.n;
            }
        }
        let flows: Vec<Value> = flows
            .iter()
            .map(
                |((a, b, g), n)| json!({"from": id(*a), "to": id(*b), "good": gid(*g), "per_h": n}),
            )
            .collect();
        let events: Vec<Value> = net
            .events
            .iter()
            .rev()
            .filter(|e| e.until > net.clock)
            .map(|e| {
                let mut v =
                    json!({"id": e.id, "kind": e.kind, "t": e.t, "text": e.text, "until": e.until});
                if let Some(n) = e.node {
                    v["node"] = json!(id(n));
                }
                if let Some(g) = e.good {
                    v["good"] = json!(gid(g));
                }
                if !e.road.is_empty() {
                    v["road"] = json!(e.road);
                }
                if let Some(p) = e.at {
                    v["x"] = json!(p[0].round());
                    v["z"] = json!(p[1].round());
                }
                v
            })
            .collect();
        let trips: Vec<Value> = net
            .trips
            .iter()
            .rev()
            .take(40)
            .map(|x| json!([x.t.round(), id(x.from), id(x.to), gid(x.good), x.n]))
            .collect();
        let mut v = obj!({"nodes": nodes, "trucks": trucks, "flows": flows, "events": events,
            "trips": trips});
        self.trade_json(&mut v);
        v["runs"] = self.trade_runs();
        v
    }

    fn net_truck_state(&self, t: &Truck) -> &'static str {
        if t.stopped {
            return "stopped";
        }
        match t.phase {
            Phase::Idle => "idle",
            Phase::ToLoad | Phase::ToDrop | Phase::ToRest => "drive",
            Phase::Load => "load",
            Phase::Unload => "unload",
            Phase::Lost => "lost",
        }
    }

    pub(crate) fn net_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        self.trade_setup(scenario, stage)
    }

    /// The system position of a place-local point.
    /// Is a loader's plate this near? What stands on it has power.
    pub(crate) fn net_plate_near(&self, p: V3, r: f64) -> bool {
        let xz = self.region.geo.xz(p);
        self.region.net.nodes.iter().any(|n| {
            n.docks.iter().any(|d| {
                gap(d.pos, xz) < 20.0
                    && self
                        .net_sys(&n.place, d.drop)
                        .is_some_and(|q| super::super::math::dist(q, p) < r)
            })
        })
    }

    /// A crate of a vehicle that carries for the network is gone on the way.
    pub(crate) fn net_load_lost(&mut self, car: usize, cell: usize) {
        if let Some(x) = self.region.fleet.cars[car].load.get_mut(cell) {
            *x = None;
        }
        let net = &mut self.region.net;
        if let Some(t) = net.trucks.iter_mut().find(|t| t.car == Some(car))
            && let Some(g) = t.load.get_mut(cell).and_then(Option::take)
        {
            net.ledger.lost[g] += U;
        }
        for r in self.region.squads.raids.iter_mut() {
            if r.truck == car
                && let Some(x) = r.load.get_mut(cell)
            {
                *x = None;
            }
        }
    }

    fn net_sys(&self, place: &str, l: V3) -> Option<V3> {
        Some(self.places.get(place)?.frame.to_system(l))
    }
}

#[cfg(test)]
mod tests;
