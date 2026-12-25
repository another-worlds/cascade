//! # The rotating hangars of the port (ADR 0098)
//!
//! The floors of the hangars А1 and А2 are lifts. A ship lands on a pallet,
//! the floor takes it down to a storey of boxes, its pallet rolls to a free
//! box, another ship rolls onto the lift, is turned nose out and goes up. Alex,
//! 2026-12-24: «запускай первый шаг».
//!
//! - Nothing here is a picture: every pallet, box and ship is counted
//!   ([`Hangars::pallets`]), a pallet moves cell by cell over cells that it has
//!   taken, and a ship gets a gate only when a box waits for it.
//! - At most [`Plan::sky_max`] ships of others are in the sky, and each of them
//!   comes out of a box or goes into one.
//! - A person or the player's ship in the way stops what moves.
//! - The stopwatch ([`Hangars::watch`]) holds the measured length of every
//!   phase against the planned one.
//!
//! It runs on its own clock, ten ticks a second, so the caller's frame rate
//! changes nothing. A pose between two ticks lies between their poses.
//!
//! Decided by the agent, Лёша не смотрел: the numbers of the plan, the flush
//! pallets, the lid over the open shaft, which freight boats get a hull.
pub mod crane;
pub mod freight;
pub mod own;
mod plan;
mod player;
mod room;
mod storey;
mod vault;
mod wait;

use super::atc::Said;
use super::lanes::{Lanes, Phase as BoatPhase};
use super::math::{Quat, V3, dist, lerp, smoothstep};
use super::places::Places;
use crate::SplitMix64;
pub use plan::{Line, Plan, Pose, STAND, wrap};
pub use room::Room;
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::f64::consts::PI;
pub use vault::{Goal, Order, Vault};

/// Ticks a second and the length of one.
pub const HZ: i64 = 10;
const H: f64 = 1.0 / HZ as f64;
/// Never.
const NEVER: i64 = i64::MAX;
/// The player's ship among the hulls.
pub const PLAYER: usize = 0;
/// Why a floor waits for a vehicle.
const CAR_ON: &str = "машина на полу: загоните её в трюм или отгоните";
/// How the disc of a lift turns a ship, rad/s.
const TURN: plan::Pace = plan::Pace { v: 0.3, a: 0.12 };
/// The numbers of one gate and one hull in [`Hangars::poses`].
pub const GATE_LEN: usize = 12;
pub const HULL_LEN: usize = 14;

/// Something that is driven to a goal: metres, radians or shares.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Drive {
    pub x: f64,
    pub v: f64,
    was: f64,
}

impl Drive {
    fn put(x: f64) -> Drive {
        Drive { x, v: 0.0, was: x }
    }
    /// One tick toward `goal`; without `go` it slows down and stands.
    fn to(&mut self, goal: f64, pace: plan::Pace, go: bool) {
        let (d, a) = (goal - self.x, pace.a);
        let half = a * H * 0.5;
        let top = if go {
            ((half * half + 2.0 * a * d.abs()).sqrt() - half).min(pace.v)
        } else {
            0.0
        };
        self.v += (d.signum() * top - self.v).clamp(-a * H, a * H);
        self.x += self.v * H;
        let left = goal - self.x;
        if left.abs() < 1e-3 || (left * d < 0.0) {
            (self.x, self.v) = (goal, 0.0);
        }
    }
    /// Between the last tick (0) and this one (1).
    fn at(&self, f: f64) -> f64 {
        lerp(self.was, self.x, f)
    }
}

/// What a gate does now.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Stage {
    /// The floor is up and empty.
    #[default]
    Top,
    /// A ship is on its last metres, or the pilot's ship is awaited.
    Land,
    /// A ship stands on the pallet; the clamps take it.
    Clamp,
    Down,
    /// Below: one pallet rolls off, another rolls on.
    Swap,
    Up,
    /// A ship leaves.
    Launch,
    /// The gate rests until the air behind it is calm.
    Clear,
    /// The pilot's ship stands on top and waits for its pilot.
    Keep,
}

impl Stage {
    /// The phase of the stopwatch and of the plan.
    pub fn id(self) -> &'static str {
        match self {
            Stage::Top => "top",
            Stage::Land => "land",
            Stage::Clamp => "clamp",
            Stage::Down => "down",
            Stage::Swap => "swap",
            Stage::Up => "up",
            Stage::Launch => "launch",
            Stage::Clear => "clear",
            Stage::Keep => "keep",
        }
    }
}

/// Where a hull is.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum At {
    /// Not in the port.
    #[default]
    Away,
    /// On its way in, along the line of its gate.
    In,
    /// On the pallet of its gate.
    Pallet,
    /// Its pallet rolls through the storey.
    Roll,
    /// In front of its gate, ready to go up.
    Wait,
    Box,
    Out,
    /// A ship of the pilot in its berth of the store (`vault.rs`).
    Stow,
}

/// A ship of the port. The first one is the player's.
#[derive(Clone, Debug, Default)]
pub struct Hull {
    pub name: String,
    pub kind: String,
    pub half: V3,
    /// Where it flies to and from.
    pub port: String,
    /// Its number among the freight boats of the lanes.
    pub boat: Option<usize>,
    pub at: At,
    /// Metres along the line or along the leg of its way.
    run: Drive,
    /// Leaves its box, or comes to the port, at this tick.
    pub until: i64,
    pub gate: usize,
    /// The box that waits for it or that it stands in.
    pub cell: Option<usize>,
    pub leaving: bool,
    /// It holds one of the places in the sky.
    pub booked: bool,
    /// Uses the steep lines (the freight boats).
    steep: bool,
    /// The gate is ready for it: it may go past the waiting point.
    go: bool,
    /// The heading over its pallet, and how far the ship stood off when it
    /// landed: x, z and turn. The clamps draw it straight.
    yaw: f64,
    off: V3,
    legs: Vec<[f64; 2]>,
    /// Its pallet stands for a person in the way.
    halt: bool,
}

/// One of the gates.
#[derive(Clone, Debug, Default)]
pub struct Gate {
    pub stage: Stage,
    pub since: i64,
    /// The top of the pallet, place-local y.
    pub lift: Drive,
    pub turn: Drive,
    /// The lid over the shaft: 0 open, 1 closed.
    pub lid: Drive,
    pub bar: Drive,
    /// A pallet lies on the floor of the lift.
    pub pallet: bool,
    pub on: Option<usize>,
    /// Just rolled off and still near.
    off: Option<usize>,
    /// Has left the floor and is not far enough.
    gone: Option<usize>,
    pub coming: Option<usize>,
    pub next: Option<usize>,
    /// Empty pallets in the magazine, and one on its way into it (true) or
    /// out of it, until a tick.
    pub store: i64,
    shelf: Option<(bool, i64)>,
    /// The stopwatch: when a ship passed its waiting point, whether a ship came and one
    /// left since then, whether the player had a part in it.
    lap: Option<i64>,
    came: bool,
    left: bool,
    guest: bool,
    /// What holds it now, for the board.
    pub why: Option<&'static str>,
    /// Stays on top until this tick with the player's ship.
    keep: i64,
}

/// The measured lengths of a phase, ticks.
#[derive(Clone, Debug, Default)]
pub struct Stat {
    pub n: i64,
    pub sum: i64,
    pub max: i64,
    last: Vec<i64>,
}

impl Stat {
    fn add(&mut self, ticks: i64) {
        self.n += 1;
        self.sum += ticks;
        self.max = self.max.max(ticks);
        if self.last.len() == 100 {
            self.last.remove(0);
        }
        self.last.push(ticks);
    }
    pub fn mean_s(&self) -> f64 {
        self.sum as f64 / self.n.max(1) as f64 * H
    }
    /// 95 of the last hundred were no longer, seconds.
    pub fn p95_s(&self) -> f64 {
        let mut v = self.last.clone();
        v.sort_unstable();
        let i = (v.len() * 95).div_ceil(100).max(1) - 1;
        v.get(i).map_or(0.0, |x| *x as f64 * H)
    }
}

/// The pilot has asked for a gate.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Ask {
    pub since: i64,
}

/// What the hangars see of the world at a tick.
#[derive(Clone, Debug, Default)]
pub struct Env {
    /// The eyes of a person on foot.
    pub eyes: Option<V3>,
    /// The player's ship, place-local, its heading, and whether it stands.
    pub ship: V3,
    pub yaw: f64,
    pub landed: bool,
    /// It stands on the pad of this gate.
    pub on_gate: Option<usize>,
    pub pilot: bool,
    /// A person is in the player's ship.
    pub aboard: bool,
    /// Vehicles that nothing carries: the middle and half the length.
    pub cars: Vec<(V3, f64)>,
    /// The cargo door of the player's ship is not shut.
    pub open: bool,
    pub boats: Vec<BoatNow>,
}

/// A freight boat of the lanes, as the port sees it.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct BoatNow {
    /// It flies here and is here in so many seconds.
    pub comes: Option<i64>,
    pub here: bool,
    /// It has left for another port.
    pub leaves: bool,
}

/// What happened in a tick, for the facts and the dispatcher's words.
#[derive(Clone, Debug)]
pub enum News {
    Fact(&'static str, Value),
    Say(String, String, &'static str),
    /// Another ship of the pilot lives now: from this own one to that one.
    Swap(usize, usize),
}

#[derive(Clone, Debug)]
pub struct Hangars {
    /// The place is in this world.
    pub on: bool,
    pub plan: Plan,
    /// The lines in, steep in, out and steep out, by gate.
    lines: [Vec<Line>; 4],
    pub gates: Vec<Gate>,
    pub hulls: Vec<Hull>,
    /// Who holds each cell of the storey.
    cells: Vec<Option<usize>>,
    pub tick: i64,
    rest: f64,
    rng: SplitMix64,
    pub ask: Option<Ask>,
    /// The player wants the ship on top.
    pub call: bool,
    /// Do not wait: take the player's ship down now.
    pub down: bool,
    /// The pilot's own hangar and the store of ships.
    pub vault: Vault,
    pub room: Room,
    pub crane: crane::Crane,
    /// Where the room was when what lies in it was last moved with it.
    room_was: V3,
    pub said: Said,
    pub watch: BTreeMap<&'static str, Stat>,
    /// The most ships of others in the sky at once.
    pub peak: usize,
    /// Freight boats that found no gate free and landed elsewhere.
    pub elsewhere: i64,
}

impl Default for Hangars {
    fn default() -> Self {
        Hangars {
            on: false,
            plan: Plan::default(),
            lines: Default::default(),
            gates: Vec::new(),
            hulls: Vec::new(),
            cells: Vec::new(),
            tick: 0,
            rest: 0.0,
            rng: SplitMix64::new(0),
            ask: None,
            call: false,
            down: false,
            vault: Vault::default(),
            room: Room::default(),
            crane: crane::Crane::default(),
            room_was: [0.0; 3],
            said: Said::default(),
            watch: BTreeMap::new(),
            peak: 0,
            elsewhere: 0,
        }
    }
}

impl Hangars {
    pub fn new(seed: u64, places: &Places, lanes: &Lanes) -> Hangars {
        let plan = Plan::load();
        let has = |pad: &str| {
            let p = places.get(&plan.place);
            p.is_some_and(|p| p.pads.iter().any(|x| x.id == pad))
        };
        if plan.gates.is_empty() || !plan.gates.iter().all(|g| has(&g.pad)) {
            return Hangars::default();
        }
        let lines = [
            &plan.lines.come,
            &plan.lines.steep,
            &plan.lines.out,
            &plan.lines.high,
        ]
        .map(|l| l.iter().map(|p| Line::new(p)).collect());
        let ship = |name: &str, kind: &str, port: &str| Hull {
            name: name.into(),
            kind: kind.into(),
            half: plan.kinds.get(kind).map_or([5.0, 3.5, 9.0], |k| k.half),
            port: port.into(),
            until: NEVER,
            ..Hull::default()
        };
        let mut hulls = vec![ship("ваше судно", "player", "")];
        for (k, b) in lanes.boats.iter().enumerate() {
            hulls.push(Hull {
                boat: Some(k),
                steep: true,
                ..ship(&b.name, "boat", "")
            });
        }
        for f in &plan.fleet {
            hulls.push(ship(&f.name, &f.kind, &f.port));
        }
        let gate = Gate {
            lift: Drive::put(plan.deck),
            pallet: true,
            ..Gate::default()
        };
        let mut h = Hangars {
            on: true,
            lines,
            gates: vec![gate; plan.gates.len()],
            hulls,
            cells: vec![None; Hangars::all_cells(&plan)],
            rng: SplitMix64::new(seed ^ 0x4A_96A2),
            plan,
            ..Hangars::default()
        };
        h.settle_in(lanes);
        h.moor();
        h
    }

    /// The port as it stands when the world begins: some of the ships in
    /// their boxes, the others on their way.
    fn settle_in(&mut self, lanes: &Lanes) {
        let boats = Hangars::boats(lanes, &self.plan.place);
        for i in 1..self.hulls.len() {
            let here = match self.hulls[i].boat {
                Some(k) => boats[k].here,
                None => self.rng.range_i64(0, 99) < 55,
            };
            let free = self.free_boxes();
            let n = free.len() as i64;
            if here && n > 0 {
                let cell = free[self.rng.range_i64(0, n - 1) as usize];
                self.cells[cell] = Some(i);
                self.hulls[i].cell = Some(cell);
                self.hulls[i].at = At::Box;
            }
            if self.hulls[i].boat.is_none() {
                let most = if here { self.plan.stay[1] } else { 900 };
                self.hulls[i].until = self.rng.range_i64(20, most) * HZ;
            }
        }
        let gates = self.gates.len() as i64;
        let used = self.hulls.iter().filter(|h| h.at == At::Box).count() as i64;
        let spare = self.pallets_all() - gates - used;
        for (g, gate) in self.gates.iter_mut().enumerate() {
            gate.store = spare / gates + i64::from((g as i64) < spare % gates);
        }
    }

    /// How many pallets the port has: they are neither made nor lost. The
    /// pilot's ships that begin in the store have their own.
    pub fn pallets_all(&self) -> i64 {
        let moored = self.vault.own.len().saturating_sub(1) as i64;
        self.plan.magazine * self.gates.len() as i64 + moored
    }

    /// The pallets counted where they are now: on the floors of the lifts, in
    /// the magazines, under the ships of the storey, and on their way between.
    pub fn pallets(&self) -> i64 {
        let gates: i64 = (self.gates.iter())
            .map(|g| g.store + i64::from(g.pallet) + i64::from(g.shelf.is_some()))
            .sum();
        let below = |h: &&Hull| matches!(h.at, At::Roll | At::Wait | At::Box | At::Stow);
        gates + self.hulls.iter().filter(below).count() as i64
    }

    /// The freight boats of the lanes, as the port sees them.
    pub fn boats(lanes: &Lanes, place: &str) -> Vec<BoatNow> {
        let here = lanes.port(place);
        let one = |b: &super::lanes::Boat| {
            let flies = matches!(b.phase, BoatPhase::Come | BoatPhase::Fly);
            let to = flies && Some(b.goal) == here;
            BoatNow {
                comes: to.then_some(b.until - lanes.now),
                here: !flies && Some(b.at) == here,
                leaves: flies && !to && Some(b.at) == here,
            }
        };
        lanes.boats.iter().map(one).collect()
    }

    /// May the phase of this boat end? Not while its hull is still on the way
    /// into its box, or out of the port.
    pub fn holds(&self, boat: usize, now: &BoatNow) -> bool {
        let Some(h) = self.hulls.iter().find(|h| h.boat == Some(boat)) else {
            return false;
        };
        (now.comes.is_some() && !matches!(h.at, At::Away | At::Box))
            || (now.leaves && h.at != At::Away)
    }

    /// Ships of others that hold a place in the sky.
    pub fn sky(&self) -> usize {
        self.hulls.iter().filter(|h| h.booked).count()
    }
    /// Ships of others that fly now.
    pub fn flying(&self) -> usize {
        let up = |h: &&Hull| matches!(h.at, At::In | At::Out);
        self.hulls.iter().filter(up).count()
    }

    fn line(&self, i: usize) -> &Line {
        let h = &self.hulls[i];
        let k = usize::from(h.steep) + 2 * usize::from(h.at == At::Out);
        &self.lines[k][h.gate]
    }
    /// The waiting point on the way in, metres along the line.
    fn hold_s(&self, i: usize) -> f64 {
        let p = &self.plan;
        let k = if self.hulls[i].steep {
            p.hold_steep
        } else {
            p.hold
        };
        self.line(i).marks[k]
    }

    /// Seconds since the stage began.
    fn lasts(&self, g: usize) -> i64 {
        (self.tick - self.gates[g].since) / HZ
    }

    fn stage(&mut self, g: usize, stage: Stage) {
        let (from, now) = (self.gates[g].stage, self.tick);
        // A landing is timed from the waiting point, not from the promise.
        let begun = match from {
            Stage::Land => self.gates[g].lap,
            Stage::Top | Stage::Keep => None,
            _ => Some(self.gates[g].since),
        };
        if let Some(t) = begun.filter(|_| !self.gates[g].guest) {
            self.watch.entry(from.id()).or_default().add(now - t);
        }
        let gate = &mut self.gates[g];
        gate.stage = stage;
        gate.since = now;
        gate.why = None;
        if stage == Stage::Top {
            // From the start of a landing until the gate can take the next.
            let whole = gate.came && gate.left && !gate.guest;
            let lap = gate.lap.take().filter(|_| whole);
            (gate.came, gate.left, gate.guest) = (false, false, false);
            if let Some(t) = lap {
                self.watch.entry("cycle").or_default().add(now - t);
            }
        }
    }

    /// One tick. `env` is the world as it is now.
    pub fn step(&mut self, env: &Env) -> Vec<News> {
        let mut news = Vec::new();
        self.tick += 1;
        for g in &mut self.gates {
            for d in [&mut g.lift, &mut g.turn, &mut g.lid, &mut g.bar] {
                d.was = d.x;
            }
        }
        let (v, r) = (&mut self.vault, &mut self.room);
        for d in [&mut v.front, &mut v.back, &mut r.y, &mut r.z, &mut r.side] {
            d.was = d.x;
        }
        for h in &mut self.hulls {
            h.run.was = h.run.x;
        }
        self.guest_tick(env, &mut news);
        self.vault_tick(env, &mut news);
        if self.tick.rem_euclid(HZ) == HZ / 2 {
            self.boats_tick(env);
            self.arrivals();
        }
        self.departures();
        for g in 0..self.gates.len() {
            self.gate_tick(g, env, &mut news);
        }
        for i in 1..self.hulls.len() {
            self.fly_tick(i, env, &mut news);
        }
        for i in 0..self.hulls.len() {
            self.roll_tick(i, env, &mut news);
        }
        self.peak = self.peak.max(self.flying());
        news
    }

    // ----- who comes and who goes -----

    fn boats_tick(&mut self, env: &Env) {
        for i in 1..self.hulls.len() {
            let Some(b) = self.hulls[i].boat.and_then(|k| env.boats.get(k)) else {
                continue;
            };
            match (self.hulls[i].at, b.comes) {
                (At::Away, Some(left)) => {
                    // A boat that is this near now would have to be on its line.
                    let need = self.lines[1][0].left(0.0) as i64;
                    if left == need {
                        let rests = self.plan.breath_s as i64;
                        let g = (0..self.gates.len()).find(|g| {
                            let gate = &self.gates[*g];
                            gate.stage == Stage::Top
                                && gate.next.is_none()
                                && self.lasts(*g) >= rests
                                && self.may_come(*g)
                        });
                        match g {
                            Some(g) => self.admit(i, g),
                            None => self.elsewhere += 1,
                        }
                    }
                }
                (At::Box, _) if b.leaves => self.hulls[i].until = self.tick,
                _ => {}
            }
        }
    }

    /// Is there a way through this gate for one more: nobody else comes, the
    /// pilot does not ask and does not wait below, a place in the sky, a pallet
    /// for the floor, a box.
    fn may_come(&self, g: usize) -> bool {
        let gate = &self.gates[g];
        // The one before it still has to be given a pallet from below.
        let owed = gate.on.is_some_and(|i| !self.hulls[i].leaving)
            || (!gate.pallet && gate.shelf.is_none());
        let spare = gate.store + i64::from(gate.next.is_some()) - i64::from(owed);
        gate.coming.is_none()
            && self.ask.is_none()
            && !self.pilot_first(g)
            && self.sky() < self.plan.sky_max
            && spare > 0
            && !self.free_boxes().is_empty()
    }

    /// The box is taken first, then the ship may start for the port.
    fn admit(&mut self, i: usize, g: usize) {
        let Some(cell) = self.nearest_box(g) else {
            return;
        };
        self.cells[cell] = Some(i);
        self.gates[g].coming = Some(i);
        let h = &mut self.hulls[i];
        (h.cell, h.gate, h.at) = (Some(cell), g, At::In);
        (h.run, h.booked, h.leaving, h.go) = (Drive::put(0.0), true, false, false);
        (h.yaw, h.off) = (0.0, [0.0; 3]);
        self.hulls[i].run.v = self.line(i).at(0.0).speed;
    }

    fn arrivals(&mut self) {
        for i in 1..self.hulls.len() {
            let h = &self.hulls[i];
            if h.at != At::Away || h.boat.is_some() || h.until > self.tick {
                continue;
            }
            // The gate that is ready sooner; one that has just begun its
            // cycle would keep the ship hanging in the air.
            let g = (0..self.gates.len())
                .filter(|g| {
                    let late = matches!(
                        self.gates[*g].stage,
                        Stage::Land | Stage::Clamp | Stage::Down | Stage::Keep
                    );
                    !late && self.may_come(*g)
                })
                .min_by_key(|g| (self.ready_in(*g).round() as i64, -self.gates[*g].store));
            match g {
                Some(g) => self.admit(i, g),
                None => self.hulls[i].until = self.tick + 5 * HZ,
            }
        }
    }

    /// Who wants out goes to the front of a gate; the player's ship first.
    fn departures(&mut self) {
        let mut want: Vec<usize> = (1..self.hulls.len())
            .filter(|i| self.hulls[*i].at == At::Box && self.hulls[*i].until <= self.tick)
            .collect();
        want.sort_by_key(|i| (self.hulls[*i].until, *i));
        // The lanes are the pilot's: no other pallet starts for a lift while
        // the called ship is on its way there, or while the pilot comes home
        // with the floor. The called ship starts itself when the gate to its
        // room is open.
        let up = self.call && matches!(self.hulls[PLAYER].at, At::Box | At::Roll | At::Wait);
        if up || self.comes_home() {
            want.clear();
            if up && self.hulls[PLAYER].at == At::Box && self.vault.front.x == 1.0 {
                want.push(PLAYER);
            }
        }
        for i in want {
            let from = self.hulls[i].cell.map_or(0, |c| c % self.plan.grid.cols);
            let mut gates: Vec<usize> = (0..self.gates.len())
                .filter(|g| {
                    let gate = &self.gates[*g];
                    gate.next.is_none()
                        && gate.store < self.plan.magazine
                        && gate.stage != Stage::Keep
                })
                .collect();
            if i == PLAYER {
                // The pilot waits: the gate where the ship is on top sooner,
                // even if another one leaves it first.
                let best = self.soonest(0.0).0;
                gates.retain(|g| *g == best);
            }
            gates.sort_by_key(|g| {
                let far = self.plan.gates[*g].col.abs_diff(from);
                // A floor without a pallet goes first: this ship brings one.
                let bare = self.gates[*g].store == 0 && !self.gates[*g].pallet;
                (!bare, far)
            });
            for g in gates {
                let to = self.front(g);
                if self.send(i, to) {
                    self.hulls[i].gate = g;
                    self.hulls[i].leaving = true;
                    self.gates[g].next = Some(i);
                    break;
                }
            }
        }
    }

    // ----- a gate -----

    fn on_platform(&self, g: usize, p: V3) -> bool {
        let (at, s) = (&self.plan.gates[g], self.plan.platform);
        (p[0] - at.x).abs() < s.w * 0.5 && (p[2] - at.z).abs() < s.l * 0.5
    }

    /// Somebody on the deck where the floor or a ship is about to be.
    fn foot_on(&self, g: usize, env: &Env) -> bool {
        let deck = self.plan.deck;
        env.eyes
            .is_some_and(|e| self.on_platform(g, e) && (deck..deck + 6.0).contains(&e[1]))
            || self.car_on(g, env)
    }

    /// A vehicle that no ship carries stands on the floor of a gate.
    fn car_on(&self, g: usize, env: &Env) -> bool {
        let (at, s, deck) = (&self.plan.gates[g], self.plan.platform, self.plan.deck);
        env.cars.iter().any(|(c, r)| {
            (c[0] - at.x).abs() < s.w * 0.5 + r
                && (c[2] - at.z).abs() < s.l * 0.5 + r
                && (deck - 1.0..deck + 6.0).contains(&c[1])
        })
    }

    /// The player's ship over the shaft or on its lid, not on the lift.
    fn hull_on(&self, g: usize, env: &Env) -> bool {
        let near = (0..3).all(|k| {
            let at = &self.plan.gates[g];
            let c = [at.x, self.plan.deck + 8.0, at.z][k];
            (env.ship[k] - c).abs() < [18.0, 9.0, 24.0][k]
        });
        near && self.gates[g].on != Some(PLAYER)
    }

    fn gate_tick(&mut self, g: usize, env: &Env, news: &mut Vec<News>) {
        let plan = &self.plan;
        let (times, lift) = (plan.times, plan.lift);
        let (deck, low) = (plan.deck, plan.top);
        let lid = plan::Pace {
            v: 1.0 / plan.lid_s,
            a: 1.0,
        };
        let secs = self.lasts(g);
        let whole = (self.tick - self.gates[g].since) % HZ == 0;
        let foot = self.foot_on(g, env);
        let over = self.hull_on(g, env);
        // The barriers stand while the floor is away; who leaves a ship that
        // has just landed has time to walk off.
        let bars = plan::Pace { v: 0.4, a: 1.0 };
        let up = match self.gates[g].stage {
            Stage::Down | Stage::Swap | Stage::Up => 1.0,
            Stage::Clamp if secs >= times.clamp - 3 => 1.0,
            _ => 0.0,
        };
        self.gates[g].bar.to(up, bars, true);
        match self.gates[g].stage {
            Stage::Top => self.gate_top(g, foot || over),
            Stage::Land => match self.gates[g].coming {
                Some(PLAYER) if secs >= times.land && whole => {
                    // The pilot is still on the last metres: not now.
                    let at = &self.plan.gates[g];
                    if dist(env.ship, [at.x, deck, at.z]) > 90.0 {
                        self.gates[g].coming = None;
                        self.ask = None;
                        let name = self.plan.gates[g].name.clone();
                        news.push(News::Say(
                            format!("{name} отдана другому: 3 минуты прошли"),
                            "T: попросить снова".into(),
                            "warn",
                        ));
                        self.stage(g, Stage::Top);
                    }
                }
                Some(_) => {}
                None => self.stage(g, Stage::Top),
            },
            Stage::Clamp => {
                let on = self.gates[g].on;
                let mine = on == Some(PLAYER);
                // The floor does not go from under a vehicle.
                let car = self.car_on(g, env);
                self.gates[g].why = car.then_some(CAR_ON);
                if !car && (mine && self.down && secs >= 3 || secs >= times.clamp) {
                    self.down = self.down && !mine;
                    self.straight(on);
                    self.stage(g, Stage::Down);
                }
            }
            Stage::Down => {
                // Nobody may be under the floor.
                let under = env.eyes.is_some_and(|e| {
                    self.on_platform(g, e) && e[1] < self.gates[g].lift.x && e[1] > low - 1.0
                });
                // A ship of the pilot turns on its way down, not on its way up:
                // in the deep its stern and its ramp look into the hall (ADR 0105).
                let own = self.gates[g].on.filter(|i| self.vault.own.contains(i));
                let goal = match own {
                    Some(i) if self.hulls[i].yaw == 0.0 => PI,
                    _ => 0.0,
                };
                let gate = &mut self.gates[g];
                gate.why = under.then_some("человек под подъёмником");
                gate.lift.to(low, lift, !under);
                gate.turn.to(goal, TURN, gate.lift.x > low + 1.0 && !under);
                if gate.lift.x < deck - 9.0 {
                    gate.lid.to(1.0, lid, true);
                }
                if gate.lift.x == low && gate.lid.x == 1.0 {
                    if let Some(i) = own {
                        self.hulls[i].yaw = wrap(self.hulls[i].yaw + self.gates[g].turn.x);
                        self.gates[g].turn = Drive::put(0.0);
                    }
                    self.stage(g, Stage::Swap);
                }
            }
            Stage::Swap => self.swap(g, env, secs),
            Stage::Up => {
                let gate = &mut self.gates[g];
                let closed = gate.lid.x > 0.0;
                let taken = closed && (foot || over);
                gate.why = taken.then_some(if foot {
                    "человек на крышке шахты"
                } else {
                    "судно на крышке шахты"
                });
                if gate.lift.x > low + 6.0 && !taken {
                    gate.lid.to(0.0, lid, true);
                } else if taken && gate.lid.x < 1.0 {
                    gate.lid.to(1.0, lid, true);
                }
                let goal = if closed { deck - 18.0 } else { deck };
                gate.lift.to(goal, lift, true);
                let turned = gate.on.map_or(0.0, |i| self.hulls[i].yaw);
                let goal = if gate.on.is_none() || turned != 0.0 {
                    0.0
                } else {
                    PI
                };
                gate.turn.to(goal, TURN, gate.lift.x > low + 1.0);
                if gate.lift.x == deck && gate.turn.x == goal {
                    self.up_done(g, news);
                }
            }
            Stage::Launch => {
                let at = &self.plan.gates[g];
                let mid = [at.x, deck, at.z];
                let far = match self.gates[g].gone {
                    Some(PLAYER) => env.landed || dist(env.ship, mid) > self.plan.clear_m,
                    Some(i) => {
                        self.hulls[i].at != At::Out
                            || dist(self.pose(i, 1.0).pos, mid) > self.plan.clear_m
                    }
                    None => true,
                };
                if far {
                    self.gates[g].gone = None;
                    self.stage(g, Stage::Clear);
                }
            }
            Stage::Clear => {
                if secs >= times.clear {
                    self.stage(g, Stage::Top);
                }
            }
            Stage::Keep => {
                let left = self.gates[g].keep.saturating_sub(self.tick);
                if left == times.warn * HZ {
                    news.push(News::Say(
                        format!("Пол ангара уйдёт вниз через {} с", times.warn),
                        "взлетайте или останьтесь в судне".into(),
                        "warn",
                    ));
                }
                let due = left <= 0 || self.down;
                let car = due && self.car_on(g, env);
                self.gates[g].why = car.then_some(CAR_ON);
                if due && !car {
                    self.down = false;
                    self.guest_top();
                    self.stage(g, Stage::Down);
                }
            }
        }
    }

    /// Up and empty: whose turn is it?
    fn gate_top(&mut self, g: usize, taken: bool) {
        self.gates[g].why = taken.then_some("площадка занята");
        let waits = self.gates[g]
            .next
            .filter(|i| self.hulls[*i].at == At::Wait)
            .is_some()
            || self.awaits(g);
        match self.gates[g].coming {
            Some(PLAYER) => {
                self.gates[g].guest = true;
                self.stage(g, Stage::Land);
            }
            Some(i) => {
                let (s, v) = (self.hulls[i].run.x, self.hulls[i].run.v);
                let to_hold = self.hold_s(i) - s;
                // A second later it would have to slow down for that point.
                let brakes = v * v / (2.0 * self.plan.brake) + v + 1.0;
                if to_hold <= brakes {
                    if !taken {
                        self.hulls[i].go = true;
                        self.stage(g, Stage::Land);
                    }
                } else if waits && !taken && self.eta(i) > self.turnaround() {
                    // Far away yet: the one below goes first.
                    self.stage(g, Stage::Down);
                }
            }
            None if waits && !taken => self.stage(g, Stage::Down),
            None => {}
        }
    }

    /// Below. The pallet that came rolls off; the one that waits rolls on, or
    /// an empty pallet comes out of the magazine.
    fn swap(&mut self, g: usize, env: &Env, secs: i64) {
        let store = self.plan.times.store * HZ;
        self.gates[g].why = self.halted(g).then_some("человек на пути паллеты");
        if let Some((into, end)) = self.gates[g].shelf {
            if self.tick >= end {
                let gate = &mut self.gates[g];
                gate.shelf = None;
                if into {
                    gate.store += 1;
                } else {
                    gate.pallet = true;
                }
            }
            return;
        }
        if let Some(i) = self.gates[g].off {
            // The next one starts when this pallet is out of its way.
            let (p, at) = (self.pose(i, 1.0).pos, &self.plan.gates[g]);
            let b = self.plan.pallet;
            let gone = (p[0] - at.x).abs() > b.w + 0.6
                || (p[2] - at.z).abs() > (self.plan.platform.l + b.l) * 0.5
                    && self.gates[g].next.is_none();
            if !gone && self.hulls[i].at == At::Roll {
                return;
            }
            self.gates[g].off = None;
        }
        let next = self.gates[g].next;
        match self.gates[g].on {
            Some(i) if self.hulls[i].leaving => self.stage(g, Stage::Up),
            Some(i) => {
                // A pilot in the seat has a moment to get out here.
                let stays = i == PLAYER && env.pilot && secs < self.plan.times.out;
                let to = self.hulls[i].cell;
                if !stays && let Some(to) = to {
                    self.hulls[i].cell = Some(self.lift_cell(g));
                    if self.send(i, to) {
                        self.gates[g].on = None;
                        self.gates[g].pallet = false;
                        self.gates[g].off = Some(i);
                    } else {
                        self.hulls[i].cell = Some(to);
                    }
                }
            }
            None => match next {
                Some(i) if self.gates[g].pallet => {
                    // The empty pallet makes room.
                    if self.hulls[i].at == At::Wait {
                        self.gates[g].pallet = false;
                        self.gates[g].shelf = Some((true, self.tick + store));
                    }
                }
                Some(i) => {
                    let room =
                        i == PLAYER || self.hulls[i].booked || self.sky() < self.plan.sky_max;
                    if !room {
                        self.gates[g].why = Some("небо занято: пять судов");
                    }
                    if self.hulls[i].at == At::Wait && room && self.send(i, self.lift_cell(g)) {
                        self.hulls[i].booked = i != PLAYER;
                    }
                }
                None if self.gates[g].pallet && self.awaits(g) => {}
                None if self.gates[g].pallet => self.stage(g, Stage::Up),
                None if self.gates[g].store > 0 => {
                    self.gates[g].store -= 1;
                    self.gates[g].shelf = Some((false, self.tick + store));
                }
                None => self.gates[g].why = Some("нет пустой паллеты"),
            },
        }
    }

    fn up_done(&mut self, g: usize, news: &mut Vec<News>) {
        let Some(i) = self.gates[g].on else {
            // An empty floor has come up: the gate is ready at once.
            self.stage(g, Stage::Top);
            return;
        };
        self.hulls[i].yaw = wrap(self.hulls[i].yaw + self.gates[g].turn.x);
        self.gates[g].turn = Drive::put(0.0);
        self.gates[g].left = true;
        if i == PLAYER {
            self.call = false;
            self.gates[g].guest = true;
            self.gates[g].keep = self.tick + self.plan.times.hold * HZ;
            self.stage(g, Stage::Keep);
            let name = self.plan.gates[g].name.clone();
            news.push(News::Say(
                format!("Судно подано: ангар {name}"),
                format!("ждёт {} минут", self.plan.times.hold / 60),
                "ok",
            ));
            news.push(News::Fact(
                "port_player",
                json!({"gate": name, "at": "top"}),
            ));
            return;
        }
        let h = &mut self.hulls[i];
        (h.at, h.run, h.cell) = (At::Out, Drive::put(0.0), None);
        self.gates[g].on = None;
        self.gates[g].gone = Some(i);
        self.stage(g, Stage::Launch);
        news.push(News::Fact("port_out", self.fact_of(i)));
    }

    fn fact_of(&self, i: usize) -> Value {
        let h = &self.hulls[i];
        json!({"ship": h.name, "kind": h.kind, "gate": self.plan.gates[h.gate].name,
            "sky": self.flying()})
    }

    /// The clamps have done their work: the ship stands straight.
    fn straight(&mut self, on: Option<usize>) {
        if let Some(i) = on {
            self.hulls[i].off = [0.0; 3];
        }
    }

    // ----- the sky -----

    /// Something on the line ahead of a ship: the player's hull near it, or a
    /// person where it lands.
    fn ahead(&self, i: usize, env: &Env) -> bool {
        let (h, line) = (&self.hulls[i], self.line(i));
        if h.at == At::In && line.length() - h.run.x < 70.0 && self.foot_on(h.gate, env) {
            return true;
        }
        let me = self.hulls[PLAYER].at;
        if matches!(me, At::Roll | At::Wait | At::Box | At::Stow) {
            return false;
        }
        let far = 40.0 + h.run.v * h.run.v / 8.0;
        if dist(line.at(h.run.x).pos, env.ship) > far + 20.0 {
            return false;
        }
        (1..=(far / 6.0) as usize).any(|k| {
            let s = h.run.x + 6.0 * k as f64;
            s <= line.length() && dist(line.at(s).pos, env.ship) < 17.0
        })
    }

    fn fly_tick(&mut self, i: usize, env: &Env, news: &mut Vec<News>) {
        let at = self.hulls[i].at;
        if !matches!(at, At::In | At::Out) {
            return;
        }
        let (s, v, end) = (
            self.hulls[i].run.x,
            self.hulls[i].run.v,
            self.line(i).length(),
        );
        if s >= end {
            if at == At::Out {
                self.gone(i);
            } else {
                self.touch(i, news);
            }
            return;
        }
        let past = at == At::In && s > self.hold_s(i) - 1.0;
        let mut want = self.line(i).at(s).speed.max(0.4);
        if at == At::In && !self.hulls[i].go {
            // Up to the waiting point, or where it is if that is behind it.
            let left = (self.hold_s(i) - s).max(0.0);
            want = want.min((2.0 * self.plan.brake * left).sqrt());
            if left < 0.05 {
                want = 0.0;
            }
        }
        if self.ahead(i, env) {
            want = 0.0;
        }
        let gate = &mut self.gates[self.hulls[i].gate];
        if past && gate.stage == Stage::Land && gate.lap.is_none() {
            gate.lap = Some(self.tick);
        }
        let v = v + (want - v).clamp(-8.0 * H, if at == At::Out { 8.0 } else { 4.0 } * H);
        self.hulls[i].run.v = v;
        self.hulls[i].run.x = (s + v * H).min(end);
    }

    /// A ship has left the port for good.
    fn gone(&mut self, i: usize) {
        let trip = self.plan.trip.get(&self.hulls[i].port).copied();
        let trip = trip.unwrap_or([600, 900]);
        let away = self.rng.range_i64(trip[0], trip[1]) * HZ;
        let h = &mut self.hulls[i];
        (h.at, h.booked, h.leaving) = (At::Away, false, false);
        h.until = if h.boat.is_some() {
            NEVER
        } else {
            self.tick + away
        };
    }

    /// The gear is on the pallet.
    fn touch(&mut self, i: usize, news: &mut Vec<News>) {
        let g = self.hulls[i].gate;
        // The player's ship took the floor before it: it hangs where it is.
        if self.gates[g].stage != Stage::Land || self.gates[g].on.is_some() {
            return;
        }
        let h = &mut self.hulls[i];
        (h.at, h.run, h.booked, h.go) = (At::Pallet, Drive::put(0.0), false, false);
        let gate = &mut self.gates[g];
        (gate.on, gate.coming, gate.came) = (Some(i), None, true);
        self.stage(g, Stage::Clamp);
        news.push(News::Fact("port_in", self.fact_of(i)));
    }

    // ----- poses -----

    /// The pose of a hull between the last tick (0) and this one (1).
    pub fn pose(&self, i: usize, f: f64) -> Pose {
        let (p, s) = (self.flat(i, f), self.shift(i, f));
        Pose {
            pos: [p.pos[0] + s[0], p.pos[1] + s[1], p.pos[2] + s[2]],
            ..p
        }
    }
    /// The same in the flat plan of cells: the room at its place in the storey,
    /// the store straight behind it (`room.rs`).
    pub(super) fn flat(&self, i: usize, f: f64) -> Pose {
        let h = &self.hulls[i];
        let level = |x: f64, y: f64, z: f64, yaw: f64, speed: f64| Pose {
            pos: [x, y + STAND, z],
            yaw,
            speed,
            ..Pose::default()
        };
        match h.at {
            At::Away => Pose::default(),
            At::In | At::Out => {
                let p = self.line(i).at(h.run.at(f));
                Pose {
                    speed: h.run.v,
                    // What hangs in the air does not lie on its side.
                    pitch: p.pitch * (h.run.v / 30.0).min(1.0),
                    bank: p.bank * (h.run.v / 30.0).min(1.0),
                    ..p
                }
            }
            At::Pallet => {
                let (g, at) = (&self.gates[h.gate], &self.plan.gates[h.gate]);
                let mut off = 0.0;
                if g.stage == Stage::Clamp {
                    let t = ((self.tick - g.since) as f64 - 1.0 + f) * H;
                    off = 1.0 - smoothstep(0.0, self.plan.times.clamp as f64 - 1.0, t);
                }
                level(
                    at.x + h.off[0] * off,
                    g.lift.at(f),
                    at.z + h.off[1] * off,
                    h.yaw + h.off[2] * off + g.turn.at(f),
                    g.lift.v.abs(),
                )
            }
            At::Roll if h.legs.len() > 1 => {
                let (a, b) = (h.legs[0], h.legs[1]);
                let l = (b[0] - a[0]).hypot(b[1] - a[1]).max(1e-9);
                let k = h.run.at(f) / l;
                let (x, z) = (lerp(a[0], b[0], k), lerp(a[1], b[1], k));
                level(x, self.plan.top, z, h.yaw, h.run.v)
            }
            _ => {
                let c = self.mid(h.cell.unwrap_or(0));
                level(c[0], self.plan.top, c[1], h.yaw, 0.0)
            }
        }
    }

    /// The share of the tick that has passed by now.
    pub fn part(&self) -> f64 {
        (self.rest * HZ as f64).clamp(0.0, 1.0)
    }

    /// Everything that moves, as numbers for the frame. The layout is in
    /// `cascade_web::MvpWorld::hangar_poses`.
    pub fn poses(&self) -> Vec<f64> {
        if !self.on {
            return vec![0.0, 0.0];
        }
        let f = self.part();
        let no = |x: Option<usize>| x.map_or(-1.0, |i| i as f64);
        let mut out = vec![self.gates.len() as f64, self.hulls.len() as f64];
        for (g, s) in self.gates.iter().enumerate() {
            let shelf = s.shelf.map_or(-1.0, |(into, end)| {
                let all = (self.plan.times.store * HZ) as f64;
                let left = ((end - self.tick) as f64 + 1.0 - f).max(0.0) / all;
                if into { left } else { 1.0 - left }.clamp(0.0, 1.0)
            });
            out.extend([
                s.lift.at(f),
                s.turn.at(f),
                s.lid.at(f),
                s.bar.at(f),
                f64::from(u8::from(s.pallet)),
                shelf,
                s.stage as i32 as f64,
                self.lasts(g) as f64,
                no(s.on),
                no(s.coming),
                no(s.next),
                f64::from(u8::from(s.why.is_some())),
            ]);
        }
        for (i, h) in self.hulls.iter().enumerate() {
            let p = self.pose(i, f);
            let q = p.q().0;
            let sky = matches!(h.at, At::In | At::Out);
            let (run, end) = if sky {
                (h.run.x, self.line(i).length())
            } else {
                (0.0, 0.0)
            };
            let gear = match h.at {
                At::In => 1.0 - ((end - run - 260.0) / 160.0).clamp(0.0, 1.0),
                At::Out => 1.0 - ((run - 120.0) / 160.0).clamp(0.0, 1.0),
                _ => 1.0,
            };
            out.extend([
                h.at as i32 as f64,
                p.pos[0],
                p.pos[1],
                p.pos[2],
                q[0],
                q[1],
                q[2],
                q[3],
                p.speed,
                f64::from(u8::from(sky)),
                gear,
                f64::from(u8::from(matches!(
                    h.at,
                    At::Roll | At::Wait | At::Box | At::Stow
                ))),
                h.gate as f64,
                f64::from(u8::from(h.leaving)),
            ]);
        }
        out.extend([
            self.vault.front.at(f),
            self.vault.back.at(f),
            self.vault.active as f64,
            self.room.y.at(f),
            self.room.z.at(f),
            self.room.side.at(f),
            self.crane.at[0],
            self.crane.at[1],
            self.crane.at[2],
            self.crane.load.len() as f64,
        ]);
        out
    }

    /// The ships of others that are over the deck: number, middle and turn,
    /// half size, velocity; place-local.
    pub fn aloft(&self) -> Vec<(usize, V3, Quat, V3, V3)> {
        let f = self.part();
        let mut out = Vec::new();
        for (i, h) in self.hulls.iter().enumerate().skip(1) {
            let up = match h.at {
                At::In | At::Out => true,
                At::Pallet => self.gates[h.gate].lift.x > self.plan.deck - 7.0,
                _ => false,
            };
            if !up {
                continue;
            }
            let (a, b) = (self.pose(i, 0.0).pos, self.pose(i, 1.0).pos);
            let vel = [0, 1, 2].map(|k| (b[k] - a[k]) * HZ as f64);
            let p = self.pose(i, f);
            out.push((i, p.pos, p.q(), h.half, vel));
        }
        out
    }

    // ----- times -----

    /// How long a phase takes: as measured, before that as planned, seconds.
    fn takes(&self, phase: &str) -> f64 {
        match self.watch.get(phase) {
            Some(s) if s.n >= 3 => s.mean_s(),
            _ => self.plan.plan.get(phase).copied().unwrap_or(0.0),
        }
    }

    /// From an empty floor going down until the gate is ready again.
    fn turnaround(&self) -> f64 {
        ["down", "swap", "up", "launch", "clear"]
            .iter()
            .map(|p| self.takes(p))
            .sum()
    }

    /// Seconds until a ship on its way in is at its waiting point.
    fn eta(&self, i: usize) -> f64 {
        let line = self.line(i);
        (line.left(self.hulls[i].run.x) - line.left(self.hold_s(i))).max(0.0)
    }

    /// Seconds until the gate could take one more ship: an estimate.
    pub fn ready_in(&self, g: usize) -> f64 {
        const ORDER: [Stage; 7] = [
            Stage::Land,
            Stage::Clamp,
            Stage::Down,
            Stage::Swap,
            Stage::Up,
            Stage::Launch,
            Stage::Clear,
        ];
        let gate = &self.gates[g];
        let out = gate.next.is_some() || gate.on.is_some_and(|i| self.hulls[i].leaving);
        let rest = |from: Stage| -> f64 {
            let at = ORDER.iter().position(|s| *s == from).unwrap_or(0);
            (ORDER[at..].iter())
                .filter(|s| out || !matches!(s, Stage::Launch | Stage::Clear))
                .map(|s| self.takes(s.id()))
                .sum()
        };
        let coming = gate.coming.filter(|i| *i != PLAYER);
        match gate.stage {
            Stage::Top => coming.map_or(0.0, |i| self.eta(i) + rest(Stage::Land)),
            Stage::Keep => {
                let left = gate.keep.saturating_sub(self.tick) as f64 * H;
                left.min(self.plan.times.hold as f64) + rest(Stage::Down)
            }
            s => {
                let done = (self.lasts(g) as f64).min(self.takes(s.id()));
                let after = coming.filter(|_| s != Stage::Land);
                rest(s) - done + after.map_or(0.0, |i| self.eta(i) + rest(Stage::Land))
            }
        }
    }
}

/// Minutes and seconds.
fn clock(s: f64) -> String {
    let s = s.max(0.0).round() as i64;
    format!("{}:{:02}", s / 60, s % 60)
}
