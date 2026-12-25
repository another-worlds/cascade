//! # The lanes between the ports
//!
//! The level over the district (ADR 0086): four ports, eight goods and eight
//! freight boats between them. It is an estimate, not a second `region/net`:
//! a port is one store with steady makers and users, a boat is a timer with
//! a hold of six crates, and nobody sees it fly. What a person meets is the
//! trace of it: the port's flights and prices on its terminals, an urgent
//! load on the board when a store runs dry, and the settlement's market in
//! the district, which a boat fills.
//!
//! Goods are whole thousandths of a crate; [`Ledger`] keeps the count and a
//! test checks it. Prices follow the rule of the district: a full store
//! sells cheap, an empty one pays more. Money between the ports is not
//! counted; what the player earns and pays goes through the accounts as
//! everywhere.

use super::World;
use super::economy::{Contract, Item, Loc, PLATFORM_HALF, Res, SCU};
use super::math::{V3, add, dist};
use super::places::{Places, Terminal};
use super::region::Region;
use crate::SplitMix64;
use serde::Deserialize;
use serde_json::{Map, Value, json};
use std::collections::{BTreeMap, VecDeque};

/// The ports, what they make and use, the lanes and the boats.
pub const LANES_JSON: &str = include_str!("../../data/mvp-lanes.json");
/// A crate in thousandths.
const U: i64 = 1_000;
/// Lines of the log that are kept.
const LOG: usize = 24;
/// Offers that are over and still shown on their board.
const CLOSED: usize = 4;
/// Nothing changes on a board while somebody stands at it, metres.
const AT_BOARD: f64 = 4.0;

#[derive(Clone, Debug, Default, Deserialize)]
struct Data {
    warm_s: i64,
    spread_bp: i64,
    boat: BoatData,
    rob: RobData,
    offer: OfferData,
    feed: FeedData,
    goods: Vec<String>,
    ports: Vec<PortData>,
    lanes: Vec<LaneData>,
    boats: Vec<String>,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct BoatData {
    crates: i64,
    load_s: i64,
    unload_s: i64,
    rest_s: i64,
    wait_s: i64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct RobData {
    /// Of a hundred loads over a dangerous lane.
    pct: i64,
    safe_s: f64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct OfferData {
    crates: i64,
    ports: usize,
    every_s: i64,
    stands_s: f64,
    deadline_s: f64,
    load_pay: i64,
    base_pay: i64,
    danger_pay: i64,
    min: i64,
    max: i64,
    /// A store under this share of its room calls for a load, and over the
    /// other one it does not need it any more.
    low_pct: i64,
    gone_pct: i64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct FeedData {
    crates: i64,
    to_pct: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct PortData {
    id: String,
    name: String,
    short: String,
    /// The district's node that a boat's load goes on to.
    #[serde(default)]
    feeds: Option<String>,
    cap: BTreeMap<String, f64>,
    start: BTreeMap<String, f64>,
    makes: Vec<MakerData>,
    uses: BTreeMap<String, f64>,
    /// What the district behind the port takes when it runs short.
    #[serde(default)]
    fetches: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct MakerData {
    good: String,
    per_min: f64,
    /// It works as hard as the line of the same good at this node.
    #[serde(default)]
    follows: Option<String>,
    /// It is not made here: it comes out of the district's store (life.rs).
    #[serde(default)]
    comes: bool,
    /// The least power, whatever that line does.
    #[serde(default)]
    least: f64,
    #[serde(default, rename = "in")]
    input: BTreeMap<String, f64>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct LaneData {
    a: String,
    b: String,
    min: f64,
    #[serde(default)]
    danger: bool,
}

/// A line of a port that makes a good.
#[derive(Clone, Debug, Default)]
struct Maker {
    good: usize,
    /// Thousandths a minute at full power, and the power now, thousandths.
    per_min: i64,
    k: i64,
    follows: Option<String>,
    least: f64,
    due: i64,
    /// (good, thousandths for a crate, millionths that are owed).
    input: Vec<(usize, i64, i64)>,
}

/// A port: a store with makers and users.
#[derive(Clone, Debug, Default)]
pub struct Port {
    pub id: String,
    pub name: String,
    pub short: String,
    pub stock: Vec<i64>,
    pub cap: Vec<i64>,
    pub makes: Vec<bool>,
    pub needs: Vec<bool>,
    feeds: Option<String>,
    makers: Vec<Maker>,
    /// Thousandths a minute that are used up here, and what is due of them.
    uses: Vec<i64>,
    due: Vec<i64>,
    /// The next offer comes no sooner than this second.
    next_offer: i64,
}

/// What a boat does now.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    /// Stands without a load.
    #[default]
    Rest,
    /// Flies empty to where a load waits.
    Come,
    Load,
    Fly,
    Unload,
}

impl Phase {
    pub fn id(self) -> &'static str {
        match self {
            Phase::Rest => "rest",
            Phase::Come => "come",
            Phase::Load => "load",
            Phase::Fly => "fly",
            Phase::Unload => "unload",
        }
    }
}

/// A load and its way.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Haul {
    pub from: usize,
    pub to: usize,
    pub good: usize,
    /// Whole crates.
    pub n: i64,
}

/// A freight boat.
#[derive(Clone, Debug, Default)]
pub struct Boat {
    pub name: String,
    /// The port where it stands or that it left, and the one it flies to.
    pub at: usize,
    pub goal: usize,
    pub phase: Phase,
    /// The phase began and ends at these seconds of the lanes' clock.
    pub since: i64,
    pub until: i64,
    pub haul: Option<Haul>,
    /// Thousandths of a crate in the hold.
    pub aboard: i64,
    /// Raiders meet it at this second, unless the way is safe by then.
    rob: Option<i64>,
    pub robbed: bool,
}

/// Where the goods came from and went, thousandths by good.
#[derive(Clone, Debug, Default)]
pub struct Ledger {
    pub start: Vec<i64>,
    pub made: Vec<i64>,
    /// Went into another good, and was used up.
    pub used: Vec<i64>,
    pub eaten: Vec<i64>,
    /// Taken by raiders.
    pub lost: Vec<i64>,
    /// By the player's hands: out of a port's store and into it.
    pub taken: Vec<i64>,
    pub given: Vec<i64>,
    /// Handed on to the district.
    pub fed: Vec<i64>,
}

/// A line of the log.
#[derive(Clone, Copy, Debug)]
struct News {
    at: i64,
    /// "landed", "robbed", "yours" (brought by the player).
    kind: &'static str,
    boat: Option<usize>,
    from: usize,
    to: usize,
    good: usize,
    n: i64,
}

/// The four ports and the boats between them.
#[derive(Clone, Debug, Default)]
pub struct Lanes {
    pub on: bool,
    pub goods: Vec<String>,
    base: Vec<i64>,
    swing: Vec<i64>,
    pub ports: Vec<Port>,
    /// Seconds of the flight between two ports, and whether raiders sit there.
    way: Vec<Vec<Option<(i64, bool)>>>,
    pub boats: Vec<Boat>,
    pub ledger: Ledger,
    /// The lanes' clock, whole seconds, and the rest of the world's time.
    pub now: i64,
    rest: f64,
    /// The short line is safe until this time of the world.
    pub safe_until: f64,
    log: VecDeque<News>,
    offers: u64,
    rng: Option<SplitMix64>,
    data: Data,
}

fn milli(x: f64) -> i64 {
    (x * U as f64).round() as i64
}

impl Lanes {
    /// The ports that this world has, an hour and a half after they opened.
    pub fn new(seed: u64, places: &Places, region: &Region) -> Lanes {
        let d: Data = serde_json::from_str(LANES_JSON).unwrap_or_default();
        let goods = d.goods.clone();
        let gi = |id: &str| goods.iter().position(|g| g == id);
        let list = |m: &BTreeMap<String, f64>| -> Vec<i64> {
            goods
                .iter()
                .map(|g| m.get(g).map_or(0, |v| milli(*v)))
                .collect()
        };
        let mut ports: Vec<Port> = Vec::new();
        for p in &d.ports {
            if places.terminal(&p.id, "cargo").is_none()
                || places.terminal(&p.id, "contracts").is_none()
            {
                continue;
            }
            let (cap, uses) = (list(&p.cap), list(&p.uses));
            let mut makes = vec![false; goods.len()];
            let mut needs: Vec<bool> = uses.iter().map(|u| *u > 0).collect();
            for g in p.fetches.iter().filter_map(|g| gi(g)) {
                needs[g] = true;
            }
            let mut makers = Vec::new();
            for m in &p.makes {
                let Some(good) = gi(&m.good) else { continue };
                makes[good] = true;
                if m.comes {
                    continue;
                }
                let input: Vec<(usize, i64, i64)> = m
                    .input
                    .iter()
                    .filter_map(|(g, q)| Some((gi(g)?, milli(*q), 0)))
                    .collect();
                for i in &input {
                    needs[i.0] = true;
                }
                makers.push(Maker {
                    good,
                    per_min: milli(m.per_min),
                    k: U,
                    follows: m.follows.clone(),
                    least: m.least,
                    due: 0,
                    input,
                });
            }
            let stock = list(&p.start)
                .iter()
                .zip(&cap)
                .map(|(s, c)| (*s).min(*c))
                .collect();
            ports.push(Port {
                id: p.id.clone(),
                name: p.name.clone(),
                short: p.short.clone(),
                stock,
                cap,
                makes,
                needs,
                feeds: p.feeds.clone(),
                makers,
                due: vec![0; goods.len()],
                uses,
                next_offer: 0,
            });
        }
        let lane = |a: &Port, b: &Port| {
            d.lanes
                .iter()
                .find(|l| (l.a == a.id && l.b == b.id) || (l.a == b.id && l.b == a.id))
                .map(|l| ((l.min * 60.0).round() as i64, l.danger))
        };
        let way = ports
            .iter()
            .map(|a| ports.iter().map(|b| lane(a, b)).collect())
            .collect();
        let boats = d
            .boats
            .iter()
            .enumerate()
            .map(|(k, name)| Boat {
                name: name.clone(),
                at: k % ports.len().max(1),
                goal: k % ports.len().max(1),
                until: -d.warm_s + 20 * k as i64,
                ..Boat::default()
            })
            .collect();
        let zero = vec![0; goods.len()];
        let mut l = Lanes {
            on: ports.len() > 1,
            base: goods.iter().map(|g| region.net.usual(g).0).collect(),
            swing: goods.iter().map(|g| region.net.usual(g).1).collect(),
            ledger: Ledger {
                start: (0..goods.len())
                    .map(|g| ports.iter().map(|p| p.stock[g]).sum())
                    .collect(),
                made: zero.clone(),
                used: zero.clone(),
                eaten: zero.clone(),
                lost: zero.clone(),
                taken: zero.clone(),
                given: zero.clone(),
                fed: zero,
            },
            way,
            boats,
            now: -d.warm_s,
            rng: Some(SplitMix64::new(seed ^ 0x1A_4E5)),
            goods,
            ports,
            data: d,
            ..Lanes::default()
        };
        if l.on {
            l.powers(region);
            while l.now < 0 {
                l.second(false);
            }
        }
        l
    }

    /// The makers that follow a line of the district.
    fn powers(&mut self, region: &Region) {
        for p in &mut self.ports {
            for m in &mut p.makers {
                if let Some(node) = &m.follows {
                    let load = region.net.line_load(node, &self.goods[m.good]);
                    m.k = milli(load.max(m.least));
                }
            }
        }
    }

    pub fn port(&self, id: &str) -> Option<usize> {
        self.ports.iter().position(|p| p.id == id)
    }
    pub fn good(&self, id: &str) -> Option<usize> {
        self.goods.iter().position(|g| g == id)
    }
    /// Seconds of the flight between two ports, by their ids.
    pub fn flight_s(&self, a: &str, b: &str) -> Option<i64> {
        self.way[self.port(a)?][self.port(b)?].map(|w| w.0)
    }

    /// Goods that are neither in a store nor in a hold nor in the books: 0.
    pub fn leak(&self, g: usize) -> i64 {
        let l = &self.ledger;
        let have: i64 = self.ports.iter().map(|p| p.stock[g]).sum();
        let fly: i64 = (self.boats.iter())
            .filter(|b| b.haul.is_some_and(|h| h.good == g))
            .map(|b| b.aboard)
            .sum();
        l.start[g] + l.made[g] + l.given[g]
            - l.used[g]
            - l.eaten[g]
            - l.lost[g]
            - l.taken[g]
            - l.fed[g]
            - have
            - fly
    }

    // ----- the quay: the port and the district behind it -----

    /// Whole crates that a port still has room for.
    pub(crate) fn room(&self, port: &str, good: &str) -> i64 {
        match (self.port(port), self.good(good)) {
            (Some(p), Some(g)) => (self.ports[p].cap[g] - self.ports[p].stock[g]).max(0) / U,
            _ => 0,
        }
    }
    /// Crates of the district come into the port's store.
    pub(crate) fn dock_in(&mut self, port: &str, good: &str, n: i64) {
        if let (Some(p), Some(g)) = (self.port(port), self.good(good)) {
            self.ports[p].stock[g] += n * U;
            self.ledger.given[g] += n * U;
        }
    }
    /// Thousandths that went on to the district.
    pub(crate) fn dock_out(&mut self, port: &str, good: &str, milli: i64) {
        if let (Some(p), Some(g)) = (self.port(port), self.good(good)) {
            self.ports[p].stock[g] -= milli;
            self.ledger.fed[g] += milli;
        }
    }
    /// What lies in a port: (good, whole crates).
    pub(crate) fn dock_has(&self, port: &str) -> Vec<(String, i64)> {
        let Some(p) = self.port(port) else {
            return Vec::new();
        };
        let stock = self.goods.iter().zip(&self.ports[p].stock);
        stock.map(|(g, s)| (g.clone(), s / U)).collect()
    }
    /// Who makes a good and of what: (port, the goods that go into it).
    pub(crate) fn sources(&self, g: usize) -> Vec<(&str, Vec<&str>)> {
        (self.ports.iter().filter(|p| p.makes[g]))
            .map(|p| {
                let of = p.makers.iter().filter(|m| m.good == g);
                let of = of.flat_map(|m| m.input.iter().map(|i| self.goods[i.0].as_str()));
                (p.id.as_str(), of.collect())
            })
            .collect()
    }
    /// A port begins to ask for a good, or stops.
    pub(crate) fn wants(&mut self, port: &str, good: &str, on: bool) {
        if let (Some(p), Some(g)) = (self.port(port), self.good(good)) {
            self.ports[p].needs[g] = on;
        }
    }

    // ----- prices -----

    /// The price of a crate with `stock` thousandths in the store: the rule
    /// of the district (`region/net.rs`).
    fn price_at(&self, p: usize, g: usize, stock: i64) -> i64 {
        let (b, c) = (self.base[g], self.ports[p].cap[g]);
        if c <= 0 {
            return b;
        }
        let den = 10_000 * c;
        let num = b * (den + self.swing[g] * (c - 2 * stock.clamp(0, c)));
        // Water is carried at cost; the rest is cheaper where it is made and
        // dearer where it is waited for.
        let way = if self.goods[g] == "water" {
            0
        } else if self.ports[p].makes[g] {
            -(8 + b / 8)
        } else if self.ports[p].needs[g] {
            8 + b / 8
        } else {
            0
        };
        ((num + den / 2) / den + way).max(1)
    }
    pub fn price(&self, p: usize, g: usize) -> i64 {
        self.price_at(p, g, self.ports[p].stock[g])
    }
    /// What the player pays for a crate here.
    pub fn ask(&self, p: usize, g: usize) -> i64 {
        (self.price(p, g) * (10_000 + self.data.spread_bp) + 9_999) / 10_000
    }
    /// What the port pays the player for a whole one.
    pub fn bid(&self, p: usize, g: usize) -> i64 {
        (self.price(p, g) * (10_000 - self.data.spread_bp) / 10_000).max(1)
    }

    // ----- makers and users -----

    fn make(&mut self) {
        let l = &mut self.ledger;
        for p in &mut self.ports {
            for m in &mut p.makers {
                m.due += m.per_min * m.k / U;
                let mut n = (m.due / 60).min(p.cap[m.good] - p.stock[m.good]);
                m.due %= 60;
                for (g, per, owed) in &m.input {
                    if *per > 0 {
                        n = n.min((p.stock[*g] * U - owed).max(0) / per);
                    }
                }
                if n <= 0 {
                    continue;
                }
                for (g, per, owed) in &mut m.input {
                    *owed += n * *per;
                    let q = *owed / U;
                    *owed %= U;
                    p.stock[*g] -= q;
                    l.used[*g] += q;
                }
                p.stock[m.good] += n;
                l.made[m.good] += n;
            }
            for g in 0..p.uses.len() {
                p.due[g] += p.uses[g];
                let n = (p.due[g] / 60).min(p.stock[g]);
                p.due[g] %= 60;
                p.stock[g] -= n;
                l.eaten[g] += n;
            }
        }
    }

    // ----- the boats -----

    /// Promised to boats that have not loaded yet, and on its way here.
    fn promised(&self, p: usize, g: usize) -> i64 {
        (self.boats.iter())
            .filter(|b| b.phase == Phase::Come)
            .filter_map(|b| b.haul)
            .filter(|h| h.from == p && h.good == g)
            .map(|h| h.n * U)
            .sum()
    }
    fn coming(&self, p: usize, g: usize) -> i64 {
        (self.boats.iter())
            .filter(|b| b.haul.is_some_and(|h| h.to == p && h.good == g))
            .map(|b| match (b.phase, b.haul) {
                (Phase::Come, Some(h)) => h.n * U,
                _ => b.aboard,
            })
            .sum()
    }

    /// The best load for a boat: what it earns a minute, more where a store
    /// runs dry.
    fn best(&self, k: usize, safe: bool) -> Option<Haul> {
        let b = &self.data.boat;
        let here = self.boats[k].at;
        let mut best: Option<(f64, Haul)> = None;
        for good in 0..self.goods.len() {
            for from in 0..self.ports.len() {
                if !self.ports[from].makes[good] {
                    continue;
                }
                let have = self.ports[from].stock[good] - self.promised(from, good);
                for to in 0..self.ports.len() {
                    let Some((s, danger)) = self.way[from][to] else {
                        continue;
                    };
                    if !self.ports[to].needs[good] {
                        continue;
                    }
                    let cap = self.ports[to].cap[good].max(1);
                    let there = self.ports[to].stock[good] + self.coming(to, good);
                    let n = b.crates.min(have / U).min((cap - there) / U);
                    if n < 1 {
                        continue;
                    }
                    let mid = n * U / 2;
                    let gain = self.price_at(to, good, there + mid)
                        - self.price_at(from, good, have - mid);
                    let dry = (0.35 - there as f64 / cap as f64).max(0.0) * 3.0;
                    let come = match self.way[here][from] {
                        _ if from == here => 0,
                        Some(w) => w.0,
                        None => 600,
                    };
                    let time = (come + s + b.load_s + b.unload_s + b.rest_s) as f64 / 60.0;
                    let mut score = n as f64 * (gain as f64 + self.base[good] as f64 * dry) / time;
                    if danger && !safe {
                        score *= 1.0 - self.data.rob.pct as f64 / 100.0;
                    }
                    if score > best.map_or(0.0, |x| x.0) {
                        let haul = Haul { from, to, good, n };
                        best = Some((score, haul));
                    }
                }
            }
        }
        best.map(|x| x.1)
    }

    fn phase(&mut self, k: usize, phase: Phase, goal: usize, seconds: i64) {
        let b = &mut self.boats[k];
        b.phase = phase;
        b.goal = goal;
        b.since = self.now;
        b.until = self.now + seconds.max(1);
    }

    /// The crates leave the store when the loading begins.
    fn load(&mut self, k: usize) {
        let Some(mut h) = self.boats[k].haul else {
            return;
        };
        let at = self.boats[k].at;
        h.n = h.n.min(self.ports[h.from].stock[h.good] / U);
        if h.n < 1 {
            self.boats[k].haul = None;
            self.phase(k, Phase::Rest, at, self.data.boat.wait_s);
            return;
        }
        self.ports[h.from].stock[h.good] -= h.n * U;
        self.boats[k].haul = Some(h);
        self.boats[k].aboard = h.n * U;
        self.phase(k, Phase::Load, at, self.data.boat.load_s);
    }

    /// The boat's time in this phase is over; the load that it has put into a
    /// store is the answer.
    fn sail(&mut self, k: usize, safe: bool) -> Option<Haul> {
        let b = &self.boats[k];
        let (at, goal, haul, d) = (b.at, b.goal, b.haul, self.data.boat);
        match b.phase {
            Phase::Rest => {
                let Some(h) = self.best(k, safe) else {
                    self.phase(k, Phase::Rest, at, d.wait_s);
                    return None;
                };
                self.boats[k].haul = Some(h);
                self.boats[k].robbed = false;
                if h.from == at {
                    self.load(k);
                } else {
                    let s = self.way[at][h.from].map_or(600, |w| w.0);
                    self.phase(k, Phase::Come, h.from, s);
                }
            }
            Phase::Come => {
                self.boats[k].at = goal;
                self.load(k);
            }
            Phase::Load => {
                let h = haul?;
                let (s, danger) = self.way[h.from][h.to]?;
                self.phase(k, Phase::Fly, h.to, s);
                let pct = self.data.rob.pct;
                let meet = self.rng.as_mut().and_then(|r| {
                    let (roll, at) = (r.range_i64(1, 100), r.range_i64(s * 2 / 5, s * 7 / 10));
                    (danger && roll <= pct).then_some(at)
                });
                self.boats[k].rob = meet.map(|m| self.now + m);
            }
            Phase::Fly => {
                self.boats[k].at = goal;
                if self.boats[k].aboard > 0 {
                    self.phase(k, Phase::Unload, goal, d.unload_s);
                } else {
                    self.boats[k].haul = None;
                    self.phase(k, Phase::Rest, goal, d.rest_s);
                }
            }
            Phase::Unload => {
                let h = haul?;
                let p = &mut self.ports[h.to];
                let room = (p.cap[h.good] - p.stock[h.good]).max(0);
                let n = self.boats[k].aboard.min(room);
                p.stock[h.good] += n;
                self.boats[k].aboard -= n;
                if self.boats[k].aboard > 0 {
                    // The player filled the store meanwhile: it waits for room.
                    self.phase(k, Phase::Unload, at, d.wait_s);
                    return None;
                }
                self.boats[k].haul = None;
                self.phase(k, Phase::Rest, at, d.rest_s);
                self.note("landed", Some(k), h);
                return Some(h);
            }
        }
        None
    }

    fn note(&mut self, kind: &'static str, boat: Option<usize>, h: Haul) {
        self.log.push_front(News {
            at: self.now,
            kind,
            boat,
            from: h.from,
            to: h.to,
            good: h.good,
            n: h.n,
        });
        self.log.truncate(LOG);
    }

    /// One second: (boat, load) of those that came in and of those that
    /// raiders took.
    #[allow(clippy::type_complexity)]
    fn second(&mut self, safe: bool) -> (Vec<(usize, Haul)>, Vec<(usize, Haul)>) {
        self.now += 1;
        self.make();
        let (mut came, mut lost) = (Vec::new(), Vec::new());
        for k in 0..self.boats.len() {
            if self.boats[k].rob.is_some_and(|t| t <= self.now) {
                self.boats[k].rob = None;
                if let (false, Some(h)) = (safe, self.boats[k].haul) {
                    self.ledger.lost[h.good] += self.boats[k].aboard;
                    self.boats[k].aboard = 0;
                    self.boats[k].robbed = true;
                    self.note("robbed", Some(k), h);
                    lost.push((k, h));
                }
            }
            if self.boats[k].until <= self.now
                && let Some(h) = self.sail(k, safe)
            {
                came.push((k, h));
            }
        }
        (came, lost)
    }

    // ----- for the page -----

    fn crates_json(&self, p: usize, v: &[i64]) -> Value {
        let one = |x: i64| (x as f64 / 100.0).round() / 10.0;
        self.map_json(p, |g| json!(one(v[g])))
    }

    /// A value for every good that a port holds.
    fn map_json(&self, p: usize, f: impl Fn(usize) -> Value) -> Value {
        let m: Map<String, Value> = (0..self.goods.len())
            .filter(|g| self.ports[p].cap[*g] > 0)
            .map(|g| (self.goods[g].clone(), f(g)))
            .collect();
        Value::Object(m)
    }

    fn names(&self, v: &[bool]) -> Vec<&String> {
        (self.goods.iter().zip(v))
            .filter(|(_, on)| **on)
            .map(|(g, _)| g)
            .collect()
    }
}

/// An offer of the lanes on a board.
fn urgent(c: &Contract) -> bool {
    c.good.is_some()
}

impl World {
    /// The lanes live on whole seconds of the world's time.
    pub(crate) fn lanes_tick(&mut self, dt: f64) {
        if !self.lanes.on {
            return;
        }
        self.lanes.rest += dt;
        let n = self.lanes.rest.floor();
        if n < 1.0 {
            return;
        }
        self.lanes.rest -= n;
        self.lanes.powers(&self.region);
        let safe = self.t < self.lanes.safe_until;
        for _ in 0..n as i64 {
            let (came, lost) = self.lanes.second(safe);
            for (k, h) in lost {
                let l = &self.lanes;
                let data = json!({"boat": l.boats[k].name, "good": l.goods[h.good],
                    "units": h.n, "from": l.ports[h.from].id, "to": l.ports[h.to].id});
                self.fact("lane_robbed", data);
            }
            for (k, h) in came {
                let l = &self.lanes;
                let data = json!({"boat": l.boats[k].name, "good": l.goods[h.good],
                    "units": h.n, "from": l.ports[h.from].id, "to": l.ports[h.to].id});
                self.fact("lane_landed", data);
                self.lanes_feed(k, h);
            }
            let p = self.lanes.now.rem_euclid(5) as usize;
            if p < self.lanes.ports.len() {
                self.lanes_board(p);
            }
        }
    }

    /// The boards as they hang when the world begins.
    pub(crate) fn lanes_open(&mut self) {
        for p in 0..self.lanes.ports.len() {
            self.lanes_board(p);
        }
    }

    /// A load for the settlement goes on to its market in the district.
    fn lanes_feed(&mut self, k: usize, h: Haul) {
        let Some(node) = self.lanes.ports[h.to].feeds.clone() else {
            return;
        };
        let (f, good) = (self.lanes.data.feed, self.lanes.goods[h.good].clone());
        let (have, cap) = self.region.net.store(&node, &good);
        let n = f
            .crates
            .min(self.lanes.ports[h.to].stock[h.good] / U)
            .min((cap * f.to_pct / 100 - have) / U);
        if n < 1 {
            return;
        }
        let why = format!("рейс «{}»", self.lanes.boats[k].name);
        let went = milli(self.net_give(&node, &good, n as f64, &why));
        self.lanes.ports[h.to].stock[h.good] -= went;
        self.lanes.ledger.fed[h.good] += went;
    }

    /// The raiders of the short line are beaten: it is quiet for a while.
    pub(crate) fn lanes_safe(&mut self) {
        self.lanes.safe_until = self.t + self.lanes.data.rob.safe_s;
        let until = self.lanes.safe_until;
        self.fact("lane_safe", json!({"until": until}));
    }

    // ----- urgent loads -----

    /// Does a person stand at the board of this port?
    fn lanes_read(&self, port: &str) -> bool {
        let (Some(eyes), Some(pl)) = (self.region.person.eyes, self.places.get(port)) else {
            return false;
        };
        (pl.terminals.iter())
            .filter(|t| t.kind == "contracts")
            .any(|t| dist(pl.frame.to_system(t.pos), eyes) < AT_BOARD)
    }

    /// The offers of a port: those that nobody needs any more go, a store
    /// that runs dry calls for a new one. Nothing changes under the eyes of
    /// a person at the board.
    fn lanes_board(&mut self, p: usize) {
        let o = self.lanes.data.offer;
        let port = self.lanes.ports[p].id.clone();
        if self.lanes_read(&port) {
            return;
        }
        let (now, l) = (self.t, &self.lanes);
        let share = |q: usize, g: usize, more: i64| {
            (l.ports[q].stock[g] + more) * 100 / l.ports[q].cap[g].max(1)
        };
        let mine: Vec<&Contract> = (self.econ.contracts.iter())
            .filter(|c| urgent(c) && c.from == port)
            .collect();
        let mut gone: Vec<String> = Vec::new();
        let mut open = 0;
        for c in mine.iter().filter(|c| c.status == "open") {
            let good = c.good.as_deref().and_then(|g| l.good(g));
            let (Some(g), Some(to)) = (good, l.port(&c.to)) else {
                continue;
            };
            let late = c.until.is_some_and(|t| t < now);
            let out = l.ports[p].stock[g] < c.crates.len() as i64 * U;
            if late || out || share(to, g, 0) > o.gone_pct {
                gone.push(c.id.clone());
            } else {
                open += 1;
            }
        }
        let over: Vec<String> = (mine.iter())
            .filter(|c| c.status == "done" || c.status == "failed")
            .map(|c| c.id.clone())
            .collect();
        let old = over.len().saturating_sub(CLOSED);
        gone.extend(over.into_iter().take(old));
        let mut best: Option<(i64, usize, usize, bool)> = None;
        if open < o.ports && l.now >= l.ports[p].next_offer {
            for g in 0..l.goods.len() {
                let have = l.ports[p].stock[g] - l.promised(p, g);
                if !l.ports[p].makes[g] || have < (o.crates + 1) * U {
                    continue;
                }
                for to in 0..l.ports.len() {
                    let Some((_, danger)) = l.way[p][to] else {
                        continue;
                    };
                    let taken = self.econ.contracts.iter().any(|c| {
                        c.good.as_deref() == Some(l.goods[g].as_str())
                            && c.to == l.ports[to].id
                            && matches!(c.status.as_str(), "open" | "accepted")
                    });
                    let calls = l.ports[to].needs[g] && share(to, g, l.coming(to, g)) < o.low_pct;
                    if taken || !calls {
                        continue;
                    }
                    let gap = l.price(to, g) - l.price(p, g);
                    if best.is_none_or(|b| gap > b.0) {
                        best = Some((gap, to, g, danger));
                    }
                }
            }
        }
        for id in gone {
            self.econ.contracts.retain(|c| c.id != id);
            self.fact("lane_offer", json!({"contract": id, "status": "gone"}));
        }
        if let Some((gap, to, g, danger)) = best {
            self.lane_offer(p, to, g, gap, danger);
        }
    }

    fn lane_offer(&mut self, p: usize, to: usize, g: usize, gap: i64, danger: bool) {
        let o = self.lanes.data.offer;
        let good = self.lanes.goods[g].clone();
        let (short, kg) = (self.region.data.goods.get(&good))
            .map_or((good.clone(), 500), |x| (x.short.clone(), x.unit_kg));
        self.lanes.offers += 1;
        self.lanes.ports[p].next_offer = self.lanes.now + o.every_s;
        let (from, dest) = (&self.lanes.ports[p], &self.lanes.ports[to]);
        let more = if danger && self.t >= self.lanes.safe_until {
            o.danger_pay
        } else {
            0
        };
        let c = Contract {
            id: format!("f{}", self.lanes.offers),
            title: format!(
                "Срочно: {short} × {}, {} → {}",
                o.crates, from.short, dest.short
            ),
            from: from.id.clone(),
            to: dest.id.clone(),
            crates: vec![(short, kg * 1000); o.crates as usize],
            load_pay: o.load_pay,
            deliver_pay: (o.base_pay + gap.max(0) + more).clamp(o.min, o.max),
            deadline_s: o.deadline_s,
            status: "open".into(),
            good: Some(good.clone()),
            until: Some(self.t + o.stands_s),
            ..Contract::default()
        };
        let data = json!({"contract": c.id, "status": "open", "good": good,
            "from": c.from, "to": c.to, "pay": c.load_pay + c.deliver_pay});
        self.econ.contracts.push(c);
        self.fact("lane_offer", data);
    }

    /// The freight lift of a port for a new crate: the one at the ship when
    /// it stands here, else the first.
    fn lane_lift(&self, place: &str) -> Res<Terminal> {
        let pl = self.places.get(place).ok_or("нет места")?;
        let mut lifts = pl.terminals.iter().filter(|t| t.kind == "cargo");
        let near = |t: &Terminal| dist(pl.frame.to_system(t.pos), self.ship.pos);
        let at = if self.ship_pad_place().as_deref() == Some(place) {
            lifts.min_by(|a, b| near(a).total_cmp(&near(b)))
        } else {
            lifts.next()
        };
        Ok(at.ok_or("нет грузового лифта")?.clone())
    }

    /// Does a point stand on the platform of a lift?
    pub(crate) fn on_lift(&self, place: &str, lift: &Terminal, pos: V3) -> bool {
        self.places.get(place).is_some_and(|pl| {
            let l = pl.frame.to_local(pos);
            (l[0] - lift.pos[0]).abs() <= PLATFORM_HALF
                && (l[2] - lift.pos[2]).abs() <= PLATFORM_HALF
                && (l[1] - lift.pos[1]).abs() <= 2.0
        })
    }

    /// The free spots of a lift's platform, a grid of 2 × 2.
    pub(crate) fn lift_spots(&self, place: &str, lift: &Terminal) -> Vec<V3> {
        let Some(pl) = self.places.get(place) else {
            return Vec::new();
        };
        let taken: Vec<V3> = (self.econ.items.iter())
            .filter_map(|i| match &i.loc {
                Loc::Place { place: q, pos } if q == place => Some(*pos),
                _ => None,
            })
            .filter(|pos| self.on_lift(place, lift, *pos))
            .collect();
        [(-0.7, -0.7), (0.7, -0.7), (-0.7, 0.7), (0.7, 0.7)]
            .into_iter()
            .map(|(x, z)| pl.frame.to_system(add(lift.pos, [x, SCU * 0.5, z])))
            .filter(|s| taken.iter().all(|t| dist(*t, *s) > 1.0))
            .collect()
    }

    /// An urgent load is taken: its crates leave the port's store.
    pub(crate) fn lane_accept(&mut self, c: &Contract) -> Res<Value> {
        let good = c.good.clone().unwrap_or_default();
        let l = &self.lanes;
        let (p, g) = l
            .port(&c.from)
            .zip(l.good(&good))
            .ok_or("заявку уже сняли")?;
        let n = c.crates.len();
        if l.ports[p].stock[g] < n as i64 * U {
            return Err("груз уже ушёл с другим судном".into());
        }
        let lift = self.lane_lift(&c.from)?;
        let spots = self.lift_spots(&c.from, &lift);
        if spots.len() < n {
            return Err("грузовой лифт занят: уберите с него ящики".into());
        }
        let mut ids = Vec::new();
        for pos in spots.into_iter().take(n) {
            let place = c.from.clone();
            let loc = Loc::Place { place, pos };
            ids.push(self.lane_crate(p, g, "contracts", Some(&c.id), loc));
        }
        let t = self.t;
        if let Some(cm) = self.econ.contracts.iter_mut().find(|x| x.id == c.id) {
            cm.status = "accepted".into();
            cm.accepted_at = Some(t);
            cm.items = ids.clone();
        }
        self.fact(
            "contract",
            json!({"contract": c.id, "status": "accepted", "crates": ids}),
        );
        Ok(json!({"contract": c.id, "crates": ids, "lift": lift.name}))
    }

    /// A crate out of a port's store.
    fn lane_crate(
        &mut self,
        p: usize,
        g: usize,
        owner: &str,
        contract: Option<&str>,
        loc: Loc,
    ) -> String {
        let good = self.lanes.goods[g].clone();
        self.lanes.ports[p].stock[g] -= U;
        self.lanes.ledger.taken[g] += U;
        let id = self.trade_crate_off(&good, owner, loc);
        if let Some(it) = self.econ.item_mut(&id) {
            it.contract = contract.map(str::to_string);
        }
        id
    }

    /// A crate into a port's store by the player's hands. All that is in it
    /// goes in, even over the store's room: nothing may vanish.
    fn lane_put(&mut self, port: &str, it: &Item, from: Option<&str>) {
        let good = it.good.clone().unwrap_or_default();
        let l = &self.lanes;
        let Some((p, g)) = l.port(port).zip(l.good(&good)) else {
            return;
        };
        let full = self.tare_full(&good).max(1);
        let n = (it.mass_g.max(0) * U / full).min(U);
        let from = from.and_then(|f| l.port(f)).unwrap_or(p);
        self.lanes.ports[p].stock[g] += n;
        self.lanes.ledger.given[g] += n;
        let haul = Haul {
            from,
            to: p,
            good: g,
            n: 1,
        };
        self.lanes.note("yours", None, haul);
        self.fact(
            "lane_in",
            json!({"port": port, "good": good, "milli": n, "item": it.id}),
        );
    }

    /// An urgent crate came: it goes into the port's store. What it brings:
    /// less for a load that was knocked about, nothing for a late one.
    pub(crate) fn lane_delivered(&mut self, c: &Contract, it: &Item, late: bool) -> i64 {
        let pay = c.deliver_pay * self.tare_freight(&it.id) / 1000;
        self.lane_put(&c.to, it, Some(&c.from));
        if late { 0 } else { pay }
    }

    /// The time of an urgent load ran out: what still stands on the sender's
    /// lift goes back into the store.
    pub(crate) fn lane_failed(&mut self, id: &str) {
        let Some(c) = (self.econ.contracts.iter()).find(|c| c.id == id && urgent(c)) else {
            return;
        };
        let (from, items) = (c.from.clone(), c.items.clone());
        for id in items {
            let Ok(it) = self.econ.item(&id).cloned() else {
                continue;
            };
            if self.lane_at_lift(&from, &it) {
                self.lane_put(&from, &it, None);
                self.move_item(&id, Loc::Gone);
            }
        }
    }

    /// Does a thing stand on a freight lift of this port?
    fn lane_at_lift(&self, port: &str, it: &Item) -> bool {
        let (Loc::Place { place, pos }, Some(pl)) = (&it.loc, self.places.get(port)) else {
            return false;
        };
        place == port
            && (pl.terminals.iter()).any(|t| t.kind == "cargo" && self.on_lift(port, t, *pos))
    }

    // ----- the port's store -----

    /// A good of a port's store.
    fn lane_good(&self, port: &str, good: &str) -> Option<(usize, usize)> {
        let l = &self.lanes;
        l.port(port)
            .zip(l.good(good))
            .filter(|(p, g)| l.ports[*p].cap[*g] > 0)
    }

    /// `buy {product: "good:food"}` at a port's shop: a crate for the
    /// player's own trade comes up on the freight lift.
    pub(crate) fn lane_buy(&mut self, port: &str, good: &str) -> Res<Value> {
        let (p, g) = self.lane_good(port, good).ok_or("такого порт не держит")?;
        if self.lanes.ports[p].stock[g] < U {
            return Err("на складе порта пусто".into());
        }
        let price = self.lanes.ask(p, g);
        let lift = self.lane_lift(port)?;
        let pos = *(self.lift_spots(port, &lift).first())
            .ok_or("грузовой лифт занят: уберите с него ящики")?;
        let name = (self.region.data.goods.get(good)).map_or(good.into(), |x| x.name.clone());
        self.pay("player", "shop", price, &format!("покупка: {name}"))?;
        let place = port.to_string();
        let id = self.lane_crate(p, g, "player", None, Loc::Place { place, pos });
        Ok(json!({"item": id, "credits": price, "lift": lift.name}))
    }

    /// What the port pays for this crate of the player now: it stands on a
    /// lift here or lies in the player's storage.
    pub(crate) fn lane_worth(&self, port: &str, it: &Item) -> Res<i64> {
        let (p, g) = self
            .lane_good(port, it.good.as_deref().unwrap_or(""))
            .ok_or("этот товар порт не берёт")?;
        if it.owner != "player" || it.contract.is_some() {
            return Err("это не ваш груз".into());
        }
        let stored = matches!(&it.loc, Loc::Storage { place } if place == port);
        if !stored && !self.lane_at_lift(port, it) {
            return Err("ящик должен стоять на грузовом лифте".into());
        }
        let l = &self.lanes;
        if l.ports[p].cap[g] - l.ports[p].stock[g] < U {
            return Err("склад порта полон".into());
        }
        match l.bid(p, g) * self.tare_share(&it.id, false) / 1000 {
            0 => Err("за пустую тару не платят".into()),
            n => Ok(n),
        }
    }

    pub(crate) fn lane_sell(&mut self, port: &str, it: &Item) -> Res<Value> {
        let price = self.lane_worth(port, it)?;
        self.lane_put(port, it, None);
        self.move_item(&it.id, Loc::Gone);
        self.pay("shop", "player", price, &format!("продажа: {}", it.name))?;
        Ok(json!({"item": it.id, "credits": price}))
    }

    /// The ports, the boats and the last news. Times are seconds left; the
    /// page asks about once a second while a board or the wristband shows it.
    pub fn lanes_json(&self) -> Value {
        let l = &self.lanes;
        let mut ports = Vec::new();
        let mine: Vec<&Item> = (self.econ.items.iter())
            .filter(|i| i.good.is_some() && i.contract.is_none() && i.owner == "player")
            .collect();
        for (k, p) in l.ports.iter().enumerate() {
            let sell: Map<String, Value> = (mine.iter())
                .filter(|i| match &i.loc {
                    Loc::Place { place, .. } | Loc::Storage { place } => *place == p.id,
                    _ => false,
                })
                .filter_map(|i| Some((i.id.clone(), json!(self.lane_worth(&p.id, i).ok()?))))
                .collect();
            ports.push(json!({"id": p.id, "name": p.name, "short": p.short,
                "stock": l.crates_json(k, &p.stock), "cap": l.crates_json(k, &p.cap),
                "price": l.map_json(k, |g| json!(l.price(k, g))),
                "ask": l.map_json(k, |g| json!(l.ask(k, g))),
                "bid": l.map_json(k, |g| json!(l.bid(k, g))),
                "makes": l.names(&p.makes), "needs": l.names(&p.needs), "sell": sell}));
        }
        let id = |p: usize| l.ports.get(p).map(|p| p.id.as_str());
        let boats: Vec<Value> = (l.boats.iter())
            .map(|b| {
                let h = b.haul;
                let way = l.way.get(b.at).and_then(|w| *w.get(b.goal)?);
                json!({"name": b.name, "phase": b.phase.id(), "at": id(b.at), "goal": id(b.goal),
                    "from": h.and_then(|h| id(h.from)), "to": h.and_then(|h| id(h.to)),
                    "good": h.map(|h| &l.goods[h.good]), "n": h.map(|h| h.n),
                    "left_s": (b.until - l.now).max(0), "of_s": b.until - b.since,
                    "danger": way.is_some_and(|w| w.1), "robbed": b.robbed})
            })
            .collect();
        let mut lanes = Vec::new();
        for (a, ways) in l.way.iter().enumerate() {
            for (b, way) in ways.iter().enumerate().skip(a + 1) {
                if let Some((s, danger)) = way {
                    lanes.push(json!({"a": id(a), "b": id(b), "s": s, "danger": danger}));
                }
            }
        }
        let log: Vec<Value> = (l.log.iter())
            .map(|n| {
                json!({"ago_s": l.now - n.at, "kind": n.kind,
                    "boat": n.boat.map(|k| &l.boats[k].name),
                    "from": id(n.from), "to": id(n.to), "good": l.goods[n.good], "n": n.n})
            })
            .collect();
        json!({"on": l.on, "goods": l.goods, "ports": ports, "boats": boats, "lanes": lanes,
            "safe_s": (l.safe_until - self.t).max(0.0).round(), "log": log})
    }
}
