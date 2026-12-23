//! What the player does with the network: the market, freight jobs, the
//! docks' loaders and the council's water.
//!
//! Every crate that the player buys, carries or brings is a real thing of
//! the economy (`ItemKind::Goods`): it lies in a yard, stands in a vehicle's
//! cell or hangs in the beam. A loader moves one crate at a time between the
//! store, the yard and the vehicle that stands in its dock ([`Op`]); while
//! it carries a crate, that crate is in the loader's hands
//! (`Loc::Storage` of the place). A crate of a job belongs to its sender, so
//! taking one without the job is a theft.
use super::super::super::World;
use super::super::super::economy::{ItemKind, Loc, Res, SCU};
use super::super::super::math::{V3, dist, mad};
use super::super::super::noise::{hash3, unit};
use super::{Haul, LEAD_S, LEAD_TANK_S, Net, TAKEN, U, gap};
use serde_json::{Map, Value, json};
use std::collections::{BTreeMap, BTreeSet};

/// A hand reaches a terminal from this far, metres.
const REACH: f64 = 2.8;
/// A loader moves the player's crate in this many seconds.
const CRATE_S: f64 = 4.0;
/// The loader's fee for a bought crate, credits.
pub const FEE: i64 = 2;
/// The player's vehicle is in a dock when its middle is this close, metres.
const IN_DOCK: f64 = 2.6;
/// Crates this close to a dock lie in its yard, metres.
const YARD: f64 = 13.0;
/// Pay of a freight, credits a minute (the budget of `docs/plans/gameplay`).
const PAY_MIN: f64 = 12.0;
/// The player's trucks go at this speed on the average, m/s.
const PLAYER_V: f64 = 12.5;
/// Jobs taken at once.
const MOST_JOBS: usize = 3;
/// The council's water for the settlement, crates.
pub const COUNCIL: usize = 6;
/// So long a working pump waits for the player's tanker before the network's
/// own ones carry water to the settlement, seconds.
const ERRAND_S: f64 = 1_800.0;
const COUNCIL_MARK: &str = "council";
/// The mark of a crate that is a node's own and stands in its yard: nobody
/// pays for bringing it back.
const YARD_MARK: &str = "yard";

/// A dock that is kept for the player.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Hold {
    No,
    /// One of them, whichever.
    Any,
    Dock(usize),
}

/// Ends of a loader's move.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum At {
    #[default]
    Store,
    Yard,
    Car,
}

impl At {
    fn id(self) -> &'static str {
        match self {
            At::Store => "store",
            At::Yard => "yard",
            At::Car => "car",
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Why {
    #[default]
    Buy,
    Sell,
    /// The crates of a freight job, out and in.
    Job,
    /// The council's water.
    Council,
    /// The player's own crates between the yard and the vehicle.
    Shift,
    /// Somebody's crates brought back for a reward.
    Return,
}

/// A loader at work for the player.
#[derive(Clone, Debug, Default)]
pub struct Op {
    pub id: u64,
    pub node: usize,
    pub dock: usize,
    /// The player's vehicle in the dock (its number in the fleet).
    pub car: Option<usize>,
    pub from: At,
    pub to: At,
    pub why: Why,
    pub good: usize,
    /// Things to move, when they exist already.
    pub items: Vec<String>,
    /// Crates still to move and in all.
    pub left: usize,
    pub all: usize,
    /// The job it is for.
    pub job: Option<String>,
    /// What the player gets for every crate, in order.
    pub pay: Vec<i64>,
    /// How far the crate in its hands is, 0…1.
    pub k: f64,
    /// The cell or the place of the crate in its hands.
    pub cell: usize,
    pub spot: Option<V3>,
    holds: bool,
    pub earned: i64,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum JobState {
    #[default]
    Open,
    Taken,
    Done,
    Failed,
}

/// A freight job.
#[derive(Clone, Debug, Default)]
pub struct Job {
    pub id: String,
    pub from: usize,
    pub to: usize,
    pub good: usize,
    pub units: usize,
    pub pay: i64,
    pub rep: i64,
    /// The worst road on the way, 0…3.
    pub danger: i64,
    pub urgent: bool,
    pub state: JobState,
    /// Open: leaves the board then. Taken: the deadline.
    pub until: f64,
    pub minutes: f64,
    /// The crates that came out of the store.
    pub items: Vec<String>,
    pub home: usize,
    /// Crates that will not come any more.
    pub lost: usize,
    /// What the crates at home were worth, thousandths, and the worst one's
    /// condition, per cent.
    pub worth: i64,
    pub cond: i64,
    pub ended: f64,
    /// Crates round a wreck: where.
    pub wreck: Option<[f64; 2]>,
}

/// The player's side of the network.
#[derive(Clone, Debug, Default)]
pub struct Trade {
    pub ops: Vec<Op>,
    pub jobs: Vec<Job>,
    /// Crates of the council's water that are home.
    pub council_home: usize,
    /// The settlement's water is left to the player's tanker, and for how
    /// long the pump has worked since.
    errand: bool,
    waited: f64,
    next: u64,
    acc: f64,
    think: f64,
    /// Foreign crates that were noted in the player's beam already.
    noted: BTreeSet<String>,
    pub receipt: Option<Value>,
}

/// «3 ящика».
pub fn crates(n: usize) -> String {
    let w = match (n % 10, n % 100) {
        (1, x) if x != 11 => "ящик",
        (2..=4, x) if !(12..=14).contains(&x) => "ящика",
        _ => "ящиков",
    };
    format!("{n} {w}")
}

impl Trade {
    /// What the player's jobs and the council have reserved (units).
    pub(super) fn books(&self, promised: &mut [Vec<i64>], coming: &mut [Vec<i64>], net: &Net) {
        for j in self.jobs.iter().filter(|j| j.state == JobState::Taken) {
            if j.wreck.is_none() {
                promised[j.from][j.good] += (j.units - j.items.len().min(j.units)) as i64;
            }
            coming[j.to][j.good] += (j.units - j.home.min(j.units)) as i64;
        }
        if self.council_home < COUNCIL
            && let Some(i) = net.index("icework")
            && net.water < net.goods.len()
        {
            promised[i][net.water] += (COUNCIL - self.council_home) as i64;
        }
        if self.errand
            && let Some(i) = net.index("settlement")
            && net.water < net.goods.len()
        {
            coming[i][net.water] += net.nodes[i].cap[net.water] / U;
        }
    }
}

impl World {
    // ----- where things are -----

    /// The docks that the player's vehicles stand in: (node, dock, vehicle).
    pub(super) fn trade_parked(&self) -> Vec<(usize, usize, usize)> {
        let mut out = Vec::new();
        for (i, c) in self.region.fleet.cars.iter().enumerate() {
            let drives = self.region.fleet.player.is_some_and(|p| p.0 == i);
            if c.hidden
                || c.wreck
                || c.load.is_empty()
                || c.go.is_some()
                || !(c.rented || c.owner == "player" || drives)
                || c.v.abs() > 0.35
                || super::super::super::math::len(c.vel) > 0.5
            {
                continue;
            }
            for (n, node) in self.region.net.nodes.iter().enumerate() {
                for d in 0..node.docks.len() {
                    if self.net_car_in(i, n, d, IN_DOCK) {
                        out.push((n, d, i));
                    }
                }
            }
        }
        out
    }

    /// The dock that the network's trucks leave for the player now.
    pub(super) fn trade_dock_for_player(&self, node: usize) -> Hold {
        let net = &self.region.net;
        let n = &net.nodes[node];
        let dock = |id: &str| n.docks.iter().position(|d| d.id == id);
        if net.trade.council_home < COUNCIL && self.story_active("water") {
            let kept = match n.id.as_str() {
                "icework" => dock("dock_1"),
                "settlement" => dock("dock_2"),
                _ => None,
            };
            if let Some(d) = kept {
                return Hold::Dock(d);
            }
        }
        let job = net.trade.jobs.iter().any(|j| {
            j.state == JobState::Taken
                && (j.to == node || (j.from == node && j.items.len() < j.units))
        });
        if job {
            return Hold::Any;
        }
        if let Some((i, _)) = self.region.fleet.player
            && !self.region.fleet.cars[i].load.is_empty()
            && let Some(d) = n.docks.first()
            && gap(self.fleet_at(i).0, d.pos) < 420.0
        {
            return Hold::Any;
        }
        Hold::No
    }

    /// Is a system point in the yard of a node? The dock it lies nearest to.
    fn trade_yard(&self, node: usize, p: V3) -> Option<usize> {
        let n = &self.region.net.nodes[node];
        let xz = self.region.geo.xz(p);
        (0..n.docks.len())
            .map(|d| {
                let drop = self.net_sys(&n.place, n.docks[d].drop);
                let a = drop.map_or(1e9, |q| dist(q, p));
                (a.min(gap(n.docks[d].pos, xz)), d)
            })
            .filter(|x| x.0 < YARD)
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1)
    }

    /// Goods crates that lie in a node's yard: (item, dock).
    fn trade_on_yard(&self, node: usize) -> Vec<(String, usize)> {
        self.econ
            .items
            .iter()
            .filter(|i| i.kind == ItemKind::Goods)
            .filter_map(|i| match &i.loc {
                Loc::Place { pos, .. } => Some((i.id.clone(), self.trade_yard(node, *pos)?)),
                _ => None,
            })
            .collect()
    }

    /// The first free cell of a vehicle that no loader is filling.
    fn trade_cell(&self, car: usize) -> Option<usize> {
        self.fleet_cells(car).iter().position(Option::is_none)
    }

    /// Free places for a crate by a dock's loader, place-local, the crate's
    /// middle: on the plate first, then on the crates that lie there.
    fn trade_slot(&self, node: usize, dock: usize) -> Option<V3> {
        let n = &self.region.net.nodes[node];
        let pl = self.places.get(&n.place)?;
        let drop = n.docks[dock].drop;
        let lanes: Vec<f64> = n
            .docks
            .iter()
            .map(|d| {
                let g = &self.region.geo;
                pl.frame
                    .to_local(g.point(&self.terrain, d.pos[0], d.pos[1], 0.0))[0]
            })
            .collect();
        let here: Vec<V3> = self
            .econ
            .items
            .iter()
            .filter_map(|i| match &i.loc {
                Loc::Place { pos, .. } if dist(*pos, pl.frame.to_system(drop)) < 14.0 => {
                    Some(pl.frame.to_local(*pos))
                }
                _ => None,
            })
            .collect();
        let h = SCU * 0.5;
        for level in 0..3 {
            for (dx, dz) in [
                (0.0, 0.0),
                (0.0, -1.4),
                (1.4, 0.0),
                (1.4, -1.4),
                (0.0, -2.8),
                (1.4, -2.8),
                (-1.4, 0.0),
                (-1.4, -1.4),
                (0.0, 1.4),
            ] {
                let c = [drop[0] + dx, drop[1] + h + level as f64 * SCU, drop[2] + dz];
                if lanes.iter().any(|x| (x - c[0]).abs() < 2.15) {
                    continue;
                }
                let hits = |q: &V3, dy: f64| {
                    (q[0] - c[0]).abs() < SCU - 0.02
                        && (q[2] - c[2]).abs() < SCU - 0.02
                        && (q[1] - dy).abs() < SCU * 0.6
                };
                if here.iter().any(|q| hits(q, c[1])) {
                    continue;
                }
                // A second level needs a crate under it.
                if level > 0 && !here.iter().any(|q| hits(q, c[1] - SCU)) {
                    continue;
                }
                let solid = pl.solids.iter().any(|s| {
                    (0..3).all(|k| c[k] + h - 0.06 > s.min[k] && c[k] - h + 0.06 < s.max[k])
                });
                if !solid {
                    return Some(c);
                }
            }
        }
        None
    }

    /// A new crate of a good.
    fn trade_crate(&mut self, g: usize, owner: &str, contract: Option<String>, loc: Loc) -> String {
        let gid = self.region.net.goods[g].clone();
        let (name, kg) = self
            .region
            .data
            .goods
            .get(&gid)
            .map_or((gid.clone(), 500), |x| (x.name.clone(), x.unit_kg));
        let id = self.add_item(ItemKind::Goods, name, kg * 1000, loc, "net");
        if let Some(i) = self.econ.item_mut(&id) {
            i.good = Some(gid);
            i.owner = owner.into();
            i.contract = contract;
        }
        id
    }

    /// A crate that was taken off somebody's truck on the road: noted at once,
    /// the beam does not count it a second time.
    pub(crate) fn trade_crate_off(&mut self, good: &str, owner: &str, loc: Loc) -> String {
        let g = self.region.net.goods.iter().position(|x| x == good);
        let id = self.trade_crate(g.unwrap_or(0), owner, None, loc);
        self.region.net.trade.noted.insert(id.clone());
        id
    }

    /// A crate that stands in the world from the start, or the debugger's.
    pub(crate) fn trade_crate_yard(&mut self, good: &str, owner: &str, loc: Loc) -> String {
        let g = self.region.net.goods.iter().position(|x| x == good);
        self.trade_crate(g.unwrap_or(0), owner, Some(YARD_MARK.into()), loc)
    }

    /// Has a loader this crate in its list now?
    pub(crate) fn trade_holds(&self, id: &str) -> bool {
        (self.region.net.trade.ops.iter()).any(|o| o.items.iter().any(|x| x == id))
    }

    /// This foreign crate was noted already: the beam does not count it again.
    pub(crate) fn trade_note(&mut self, id: &str) {
        self.region.net.trade.noted.insert(id.to_string());
    }

    /// A crate of a job was destroyed: the job counts without it, and fails
    /// when nothing of it is left.
    pub(crate) fn trade_crate_lost(&mut self, contract: Option<&str>, why: &str) {
        let Some(id) = contract.and_then(|c| c.strip_prefix("net:")) else {
            return;
        };
        let jobs = &mut self.region.net.trade.jobs;
        let Some(k) = jobs.iter().position(|j| j.id == id) else {
            return;
        };
        jobs[k].lost += 1;
        let j = &jobs[k];
        if j.state != JobState::Taken || j.home + j.lost < j.units {
            return;
        }
        if j.home == 0 {
            self.trade_job_fails(k, why);
        } else {
            self.trade_job_ends(k);
        }
    }

    /// The crates of a lost truck, round its wreck; a job to bring them back.
    pub(super) fn net_spill(&mut self, car: usize, load: &[usize], to: usize) {
        if load.is_empty() {
            return;
        }
        let (xz, yaw) = self.fleet_at(car);
        let hub = self.region.net.hub;
        let id = self.trade_id("s");
        let owner = format!("n:{}", self.region.net.nodes[hub].id);
        let mut items = Vec::new();
        for (k, g) in load.iter().enumerate() {
            let a = yaw + 0.7 + k as f64 * std::f64::consts::TAU / load.len() as f64;
            let r = 4.6 + (k % 2) as f64 * 1.3;
            let p =
                self.region
                    .geo
                    .point(&self.terrain, xz[0] - a.sin() * r, xz[1] - a.cos() * r, 1.0);
            let s = self.surface_under(p, 1.0);
            let loc = Loc::Place {
                place: s.place.clone(),
                pos: mad(s.pos, s.up, SCU * 0.5),
            };
            items.push(self.trade_crate(*g, &owner, Some(format!("net:{id}")), loc));
        }
        let net = &self.region.net;
        let value: i64 = load.iter().map(|g| net.base[*g]).sum();
        let danger = self
            .region
            .roads
            .nearest(xz[0], xz[1])
            .map_or(1, |(r, ..)| self.region.roads.list[r].danger);
        let now = self.t;
        self.region.net.trade.jobs.push(Job {
            id,
            from: hub,
            to: hub,
            good: load[0],
            units: load.len(),
            pay: value * 2 / 5 + 40 + 20 * danger,
            rep: 8,
            danger,
            urgent: false,
            state: JobState::Open,
            until: now + 2_400.0,
            minutes: 20.0,
            items,
            wreck: Some(xz),
            ..Job::default()
        });
        let _ = to;
    }

    fn trade_id(&mut self, p: &str) -> String {
        let t = &mut self.region.net.trade;
        t.next += 1;
        format!("{p}{}", t.next)
    }

    // ----- the loaders -----

    fn trade_op(&mut self, mut o: Op) {
        if o.from == At::Store {
            // The crates come out of the store first.
            let tank = o.good == self.region.net.water;
            o.k = -if tank { LEAD_TANK_S } else { LEAD_S } / CRATE_S;
        }
        let t = &mut self.region.net.trade;
        t.next += 1;
        o.id = t.next;
        if o.left == 0 {
            o.left = o.items.len();
        }
        o.all = o.left;
        if o.left > 0 {
            t.ops.push(o);
        }
    }

    pub(super) fn trade_tick(&mut self, dt: f64) {
        for i in (0..self.region.net.trade.ops.len()).rev() {
            let mut o = std::mem::take(&mut self.region.net.trade.ops[i]);
            let goes = self.trade_move(&mut o, dt);
            if goes {
                self.region.net.trade.ops[i] = o;
            } else {
                self.region.net.trade.ops.remove(i);
                self.trade_op_ends(&o);
            }
        }
        let t = &mut self.region.net.trade;
        t.acc += dt;
        t.think += dt;
        if t.acc >= 0.5 {
            t.acc = 0.0;
            self.trade_docked();
            self.trade_thefts();
            self.trade_deadlines();
            self.trade_errand(0.5);
        }
        if self.region.net.trade.think >= 6.0 {
            self.region.net.trade.think = 0.0;
            self.trade_new_jobs(0);
        }
    }

    /// While the council's errand is the player's, the network's tankers do
    /// not race it: the taps open with the water that the player brings.
    fn trade_errand(&mut self, dt: f64) {
        let on = self.region.net.trade.council_home < COUNCIL && self.story_active("water");
        let net = &mut self.region.net;
        let pours = net
            .index("icework")
            .is_some_and(|i| net.gives(i, net.water));
        if on && pours {
            net.trade.waited += dt;
        }
        net.trade.errand = on && net.trade.waited < ERRAND_S;
    }

    /// What the boards show when the day begins.
    pub(super) fn trade_first_jobs(&mut self) {
        for i in 1..=16 {
            self.trade_new_jobs(i);
        }
    }

    /// Run one loader; false when it has nothing more to do.
    fn trade_move(&mut self, o: &mut Op, dt: f64) -> bool {
        // The vehicle left the dock: what it bought comes down in the yard.
        if let Some(car) = o.car
            && !self.net_car_in(car, o.node, o.dock, IN_DOCK + 0.6)
        {
            if o.from == At::Store && o.why == Why::Buy {
                o.to = At::Yard;
                o.car = None;
                o.spot = None;
            } else {
                if o.holds
                    && let Some(id) = o.items.first().cloned()
                {
                    self.trade_put_down(o, &id);
                }
                return false;
            }
        }
        let was = o.k;
        o.k += dt / CRATE_S;
        if was <= 0.0 && o.k > 0.0 {
            // Where this crate goes.
            match o.to {
                At::Car => match o.car.and_then(|c| self.trade_cell(c)) {
                    Some(c) => o.cell = c,
                    None if o.from == At::Store && o.why == Why::Buy => {
                        o.to = At::Yard;
                        o.car = None;
                    }
                    None => return false,
                },
                At::Yard | At::Store => {}
            }
            if o.to == At::Yard {
                o.spot = self.trade_slot(o.node, o.dock);
                if o.spot.is_none() {
                    // No room by this loader: the next dock's.
                    let n = self.region.net.nodes[o.node].docks.len();
                    let other = (0..n).find_map(|d| Some((d, self.trade_slot(o.node, d)?)));
                    match other {
                        Some((d, s)) => {
                            o.dock = d;
                            o.spot = Some(s);
                        }
                        None => {
                            o.k = 0.0;
                            return true;
                        }
                    }
                }
            }
            if o.from != At::Store {
                // The crate must still be where the loader reaches.
                while let Some(id) = o.items.first().cloned() {
                    if self.trade_reaches(o, &id) {
                        break;
                    }
                    o.items.remove(0);
                    o.left = o.items.len();
                }
                if o.items.is_empty() {
                    return false;
                }
            }
        }
        if o.from != At::Store && !o.holds && o.k >= TAKEN {
            let Some(id) = o.items.first().cloned() else {
                return false;
            };
            if !self.trade_reaches(o, &id) {
                o.items.remove(0);
                o.left = o.items.len();
                o.k = 0.0;
                return o.left > 0;
            }
            let place = self.region.net.nodes[o.node].place.clone();
            self.move_item(&id, Loc::Storage { place });
            o.holds = true;
        }
        if o.k < 1.0 {
            return true;
        }
        o.k = 0.0;
        self.trade_landed(o);
        o.left = o.left.saturating_sub(1);
        o.left > 0
    }

    /// Is this thing still in the vehicle or the yard of the loader?
    fn trade_reaches(&self, o: &Op, id: &str) -> bool {
        let Ok(it) = self.econ.item(id) else {
            return false;
        };
        match (&it.loc, o.from) {
            (Loc::Car { car, .. }, At::Car) => {
                o.car.is_some_and(|c| self.region.fleet.cars[c].id == *car)
            }
            (Loc::Place { pos, .. }, At::Yard) => self.trade_yard(o.node, *pos).is_some(),
            _ => false,
        }
    }

    /// The loader lets go of a crate that it cannot bring to the end.
    fn trade_put_down(&mut self, o: &Op, id: &str) {
        let place = self.region.net.nodes[o.node].place.clone();
        let slot = self.trade_slot(o.node, o.dock);
        if let Some(p) = slot.and_then(|l| self.net_sys(&place, l)) {
            self.move_item(id, Loc::Place { place, pos: p });
        }
    }

    /// A crate is where the loader brought it.
    fn trade_landed(&mut self, o: &mut Op) {
        let place = self.region.net.nodes[o.node].place.clone();
        let to = match o.to {
            At::Car => o.car.map(|c| Loc::Car {
                car: self.region.fleet.cars[c].id.clone(),
                cell: o.cell,
            }),
            At::Yard => o
                .spot
                .and_then(|l| self.net_sys(&place, l))
                .map(|pos| Loc::Place { place, pos }),
            At::Store => None,
        };
        if o.from == At::Store {
            let Some(loc) = to else { return };
            let node = &self.region.net.nodes[o.node];
            let (owner, mark) = match o.why {
                Why::Job => (
                    format!("n:{}", node.id),
                    o.job.as_ref().map(|j| format!("net:{j}")),
                ),
                Why::Council => ("n:settlement".to_string(), Some(COUNCIL_MARK.to_string())),
                _ => ("player".to_string(), None),
            };
            if matches!(o.why, Why::Job | Why::Council) {
                // The crate leaves the store now.
                let net = &mut self.region.net;
                if net.nodes[o.node].stock[o.good] < U {
                    return;
                }
                net.nodes[o.node].stock[o.good] -= U;
                net.ledger.taken[o.good] += U;
            }
            let id = self.trade_crate(o.good, &owner, mark, loc);
            if let Some(j) = &o.job
                && let Some(x) = self.region.net.trade.jobs.iter_mut().find(|x| x.id == *j)
            {
                x.items.push(id);
            }
            return;
        }
        o.holds = false;
        if o.items.is_empty() {
            return;
        }
        let id = o.items.remove(0);
        if let Some(loc) = to {
            self.move_item(&id, loc);
            return;
        }
        // Into the store.
        let Some(g) = self
            .econ
            .item(&id)
            .ok()
            .and_then(|i| i.good.clone())
            .and_then(|g| self.region.net.good(&g))
        else {
            return;
        };
        // A half-empty container brings what is left in it.
        let worth = self.tare_freight(&id);
        let cond = self.tare(&id).cond;
        let milli = self.tare_into_store(&id);
        self.move_item(&id, Loc::Gone);
        let net = &mut self.region.net;
        net.nodes[o.node].stock[g] += milli;
        net.ledger.given[g] += milli;
        let node = net.nodes[o.node].id.clone();
        let name = self.region.data.goods[&self.region.net.goods[g]]
            .short
            .clone();
        match o.why {
            Why::Sell | Why::Return => {
                let n = o.all - o.left;
                let p = o.pay.get(n).copied().unwrap_or(0);
                if p > 0 {
                    let why = if o.why == Why::Sell {
                        format!("продан ящик: {name}")
                    } else {
                        format!("возврат груза: {name}")
                    };
                    let _ = self.pay(&format!("n:{node}"), "player", p, &why);
                    o.earned += p;
                }
            }
            Why::Job => {
                if let Some(j) = o.job.clone() {
                    self.trade_job_crate(&j, worth, cond);
                }
            }
            Why::Council => {
                self.region.net.trade.council_home += 1;
                if self.region.net.trade.council_home >= COUNCIL {
                    self.story_done("water_home");
                }
            }
            _ => {}
        }
    }

    fn trade_op_ends(&mut self, o: &Op) {
        let net = &self.region.net;
        let (node, good) = (net.nodes[o.node].id.clone(), net.goods[o.good].clone());
        let done = o.all - o.left;
        match o.why {
            Why::Sell | Why::Return if o.earned > 0 => {
                if o.why == Why::Return {
                    let org = self.region.data.nodes[o.node].org.clone();
                    self.law_rep(&org, 2 * done as i64, "вернули чужой груз");
                }
                let r = json!({"kind": "sold", "node": node, "good": good, "units": done, "credits": o.earned, "t": self.t});
                self.region.net.trade.receipt = Some(r.clone());
                self.fact("net_receipt", r);
            }
            _ => {}
        }
        if done > 0 {
            self.fact(
                "net_loader",
                json!({"node": node, "good": good, "units": done, "from": o.from.id(), "to": o.to.id()}),
            );
        }
    }

    /// What a vehicle of the player gets or gives by itself when it stands in
    /// a dock: the council's water, the crates of a job.
    fn trade_docked(&mut self) {
        let busy = |w: &World, n: usize, d: usize| {
            w.region
                .net
                .trade
                .ops
                .iter()
                .any(|o| o.node == n && o.dock == d && o.car.is_some())
        };
        for (n, d, car) in self.trade_parked() {
            if busy(self, n, d) {
                continue;
            }
            let id = self.region.fleet.cars[car].id.clone();
            let node = self.region.net.nodes[n].id.clone();
            let inside: Vec<(String, Option<String>, String)> = self
                .econ
                .items
                .iter()
                .filter(|i| matches!(&i.loc, Loc::Car { car, .. } if *car == id))
                .map(|i| {
                    (
                        i.id.clone(),
                        i.contract.clone(),
                        i.good.clone().unwrap_or_default(),
                    )
                })
                .collect();
            let base = Op {
                node: n,
                dock: d,
                car: Some(car),
                ..Op::default()
            };
            // The council's water.
            let water = self.region.net.water;
            let mine: Vec<String> = inside
                .iter()
                .filter(|x| x.1.as_deref() == Some(COUNCIL_MARK))
                .map(|x| x.0.clone())
                .collect();
            let home = self.region.net.trade.council_home;
            if node == "icework" && home < COUNCIL && self.story_active("water") {
                // For the driver in the cab the filler works by itself; who
                // stands outside starts it at its panel and sees it pour.
                let drives = self.region.fleet.player.is_some_and(|p| p.0 == car);
                if home + mine.len() >= COUNCIL {
                    self.story_done("water_loaded");
                } else if drives && let Some(Ok(left)) = self.trade_council(n, car) {
                    self.trade_op(Op {
                        from: At::Store,
                        to: At::Car,
                        why: Why::Council,
                        good: water,
                        left,
                        ..base
                    });
                    continue;
                }
            }
            if node == "settlement" && !mine.is_empty() {
                self.trade_op(Op {
                    from: At::Car,
                    to: At::Store,
                    why: Why::Council,
                    good: water,
                    items: mine,
                    ..base
                });
                continue;
            }
            // Jobs: down at the receiver, up at the sender.
            let jobs: Vec<Job> = self
                .region
                .net
                .trade
                .jobs
                .iter()
                .filter(|j| j.state == JobState::Taken)
                .cloned()
                .collect();
            for j in jobs {
                let mark = format!("net:{}", j.id);
                let items: Vec<String> = inside
                    .iter()
                    .filter(|x| x.1.as_deref() == Some(mark.as_str()))
                    .map(|x| x.0.clone())
                    .collect();
                if j.to == n && !items.is_empty() {
                    self.trade_op(Op {
                        from: At::Car,
                        to: At::Store,
                        why: Why::Job,
                        good: j.good,
                        job: Some(j.id.clone()),
                        items,
                        ..base.clone()
                    });
                    break;
                }
                let out = j.items.len();
                if j.from == n && j.wreck.is_none() && out < j.units {
                    let free = self.fleet_cells(car).iter().filter(|c| c.is_none()).count();
                    let have = (self.region.net.nodes[n].stock[j.good] / U).max(0) as usize;
                    let left = (j.units - out).min(free).min(have);
                    if left > 0 && self.region.net.gives(n, j.good) {
                        self.trade_op(Op {
                            from: At::Store,
                            to: At::Car,
                            why: Why::Job,
                            good: j.good,
                            job: Some(j.id.clone()),
                            left,
                            ..base.clone()
                        });
                        break;
                    }
                }
            }
        }
        // Crates of a job that were put down by hand in the receiver's yard.
        let jobs: Vec<Job> = self
            .region
            .net
            .trade
            .jobs
            .iter()
            .filter(|j| j.state == JobState::Taken && j.home < j.units)
            .cloned()
            .collect();
        for j in jobs {
            let mark = format!("net:{}", j.id);
            let at_work = self
                .region
                .net
                .trade
                .ops
                .iter()
                .any(|o| o.job.as_ref() == Some(&j.id) && o.from == At::Yard);
            if at_work {
                continue;
            }
            let lies: Vec<(String, usize)> = self
                .trade_on_yard(j.to)
                .into_iter()
                .filter(|(id, _)| {
                    self.econ
                        .item(id)
                        .is_ok_and(|i| i.contract.as_deref() == Some(mark.as_str()))
                })
                .collect();
            if let Some((_, dock)) = lies.first().cloned() {
                self.trade_op(Op {
                    node: j.to,
                    dock,
                    from: At::Yard,
                    to: At::Store,
                    why: Why::Job,
                    good: j.good,
                    job: Some(j.id.clone()),
                    items: lies.into_iter().map(|x| x.0).collect(),
                    ..Op::default()
                });
            }
        }
    }

    /// The council's errand at the filler for the tanker in a dock: so many
    /// tanks to pour, or why nothing pours. None: no such errand here.
    fn trade_council(&self, n: usize, car: usize) -> Option<Res<usize>> {
        let net = &self.region.net;
        let home = net.trade.council_home;
        if net.nodes[n].id != "icework"
            || self.region.fleet.cars[car].livery != "water"
            || home >= COUNCIL
            || !self.story_active("water")
        {
            return None;
        }
        let cells = self.fleet_cells(car);
        let aboard = cells
            .iter()
            .flatten()
            .filter(|x| {
                self.econ
                    .item(x)
                    .is_ok_and(|i| i.contract.as_deref() == Some(COUNCIL_MARK))
            })
            .count();
        let free = cells.iter().filter(|c| c.is_none()).count();
        Some(if home + aboard >= COUNCIL {
            Err("водовоз полон, воду ждут в «Куполе»".into())
        } else if !net.gives(n, net.water) {
            Err("налив стоит: насос не качает".into())
        } else if net.nodes[n].stock[net.water] < U {
            Err("вода ещё идёт от насоса, подождите минуту".into())
        } else if free == 0 {
            Err("в водовозе нет свободных баков".into())
        } else {
            Ok((COUNCIL - home - aboard).min(free))
        })
    }

    /// Somebody else's crate in the player's beam.
    fn trade_thefts(&mut self) {
        let Some(it) = self
            .econ
            .items
            .iter()
            .find(|i| i.loc == Loc::Beam && i.kind == ItemKind::Goods)
            .cloned()
        else {
            return;
        };
        if !it.owner.starts_with("n:") || self.region.net.trade.noted.contains(&it.id) {
            return;
        }
        let fair = match it.contract.as_deref() {
            Some(COUNCIL_MARK) => true,
            Some(c) => c.strip_prefix("net:").is_some_and(|j| {
                self.region
                    .net
                    .trade
                    .jobs
                    .iter()
                    .any(|x| x.id == j && x.state == JobState::Taken)
            }),
            None => false,
        };
        if fair {
            return;
        }
        self.region.net.trade.noted.insert(it.id.clone());
        let node = it.owner.trim_start_matches("n:").to_string();
        let org = self
            .region
            .data
            .node(&node)
            .map_or("pereval".to_string(), |n| n.org.clone());
        let at = self.person_at().unwrap_or([0.0; 3]);
        self.law_crime("theft", &org, at, "взят чужой груз");
    }

    // ----- freight jobs -----

    /// A crate of a job is home: worth so many thousandths of a whole one, in
    /// this condition.
    fn trade_job_crate(&mut self, id: &str, worth: i64, cond: i64) {
        let Some(k) = self.region.net.trade.jobs.iter().position(|j| j.id == id) else {
            return;
        };
        let j = &mut self.region.net.trade.jobs[k];
        j.cond = if j.home == 0 { cond } else { j.cond.min(cond) };
        j.home += 1;
        j.worth += worth;
        if j.home + j.lost >= j.units && j.state == JobState::Taken {
            self.trade_job_ends(k);
        }
    }

    /// Every crate of a job that could come has come: the pay follows what
    /// they are worth, the thanks only whole goods.
    fn trade_job_ends(&mut self, k: usize) {
        let j = self.region.net.trade.jobs[k].clone();
        let pay = (j.pay * j.worth + 500) / (j.units.max(1) as i64 * 1000);
        let whole = j.worth >= j.units as i64 * 995;
        let now = self.t;
        let x = &mut self.region.net.trade.jobs[k];
        x.state = JobState::Done;
        x.ended = now;
        x.until = now + 600.0;
        let to = self.region.net.nodes[j.to].id.clone();
        let name = self.trade_job_title(&j);
        let _ = self.pay(&format!("n:{to}"), "player", pay, &format!("фрахт: {name}"));
        let org = self.region.data.nodes[j.to].org.clone();
        if whole {
            self.law_rep(&org, j.rep, "груз довезён");
        } else if j.worth * 2 < j.units as i64 * 1000 {
            self.law_rep(&org, -3, "груз довезён порченым");
        }
        let r = json!({"kind": "job", "job": j.id, "title": name, "credits": pay, "full": j.pay,
            "cond": j.cond, "lost": j.lost, "good": self.region.net.goods[j.good], "t": self.t});
        self.region.net.trade.receipt = Some(r.clone());
        self.fact("net_receipt", r);
        self.fact(
            "net_job",
            json!({"job": j.id, "status": "done", "credits": pay}),
        );
    }

    fn trade_job_title(&self, j: &Job) -> String {
        let d = &self.region.data;
        let good = &d.goods[&self.region.net.goods[j.good]].short;
        if j.wreck.is_some() {
            return format!("собрать груз: {good} × {}", j.units);
        }
        format!(
            "{good} × {} — «{}» → «{}»",
            j.units, d.nodes[j.from].short, d.nodes[j.to].short
        )
    }

    fn trade_deadlines(&mut self) {
        let now = self.t;
        let late: Vec<usize> = self
            .region
            .net
            .trade
            .jobs
            .iter()
            .enumerate()
            .filter(|(_, j)| j.state == JobState::Taken && now > j.until)
            .map(|(k, _)| k)
            .collect();
        for k in late {
            self.trade_job_fails(k, "срок вышел");
        }
        // An open order leaves the board with its hour, and at once when its
        // goods are gone: used up, or taken by a truck of the network.
        let net = &mut self.region.net;
        let nodes = &net.nodes;
        net.trade.jobs.retain(|j| match j.state {
            JobState::Taken => true,
            JobState::Open if j.wreck.is_none() => {
                now < j.until && nodes[j.from].stock[j.good] / U >= j.units as i64
            }
            _ => now < j.until,
        });
    }

    fn trade_job_fails(&mut self, k: usize, why: &str) {
        let now = self.t;
        let j = &mut self.region.net.trade.jobs[k];
        j.state = JobState::Failed;
        j.ended = now;
        j.until = now + 600.0;
        let j = j.clone();
        let org = self.region.data.nodes[j.to].org.clone();
        self.law_rep(&org, -8, "груз не довезён");
        let (gone, stay): (Vec<Op>, Vec<Op>) = std::mem::take(&mut self.region.net.trade.ops)
            .into_iter()
            .partition(|o| o.job.as_ref() == Some(&j.id));
        self.region.net.trade.ops = stay;
        for o in gone.iter().filter(|o| o.holds) {
            // The crate in the loader's hands comes down in the yard.
            if let Some(id) = o.items.first() {
                self.trade_put_down(o, id);
            }
        }
        self.fact(
            "net_job",
            json!({"job": j.id, "status": "failed", "why": why}),
        );
        let who = self.region.data.nodes[j.to].short.clone();
        let title = self.trade_job_title(&j);
        self.message(&who, &format!("Груз не довезён ({why}): {title}."), "");
    }

    /// New jobs from what the nodes really lack.
    fn trade_new_jobs(&mut self, salt: i64) {
        let now = self.t;
        let (promised, coming) = self.region.net.books();
        let net = &self.region.net;
        let open = |i: usize| net.nodes[i].net && !net.nodes[i].captured;
        let on_board = |i: usize| {
            net.trade
                .jobs
                .iter()
                .filter(|j| j.state == JobState::Open && (j.from == i || j.to == i))
                .count()
        };
        let mut best: Option<(f64, Haul, i64)> = None;
        for b in 0..net.nodes.len() {
            if !open(b) || on_board(b) >= 5 {
                continue;
            }
            for g in 0..net.goods.len() {
                let to = &net.nodes[b];
                let demand = if b == net.hub {
                    net.hub_use[g]
                } else {
                    to.demand[g]
                };
                if to.cap[g] == 0 || demand <= 0.0 || (b != net.hub && to.makes[g]) {
                    continue;
                }
                let have = to.stock[g] + coming[b][g] * U;
                let need = (to.cap[g] * 9 / 10 - have) / U;
                for a in 0..net.nodes.len() {
                    let from = &net.nodes[a];
                    let source = from.makes[g] || (a == net.hub && b != net.hub);
                    if a == b || !open(a) || !source || !net.gives(a, g) || on_board(a) >= 6 {
                        continue;
                    }
                    if net
                        .trade
                        .jobs
                        .iter()
                        .any(|j| j.from == a && j.to == b && j.good == g && now < j.until)
                    {
                        continue;
                    }
                    let can = (from.stock[g] - from.keep[g]) / U - promised[a][g];
                    let most = need.min(can).min(6);
                    if most < 1 || net.way[a][b] > 1e8 {
                        continue;
                    }
                    let h = hash3(
                        0x7EA1,
                        a as i64 * 64 + b as i64,
                        g as i64,
                        (now / 6.0) as i64 + salt * 7919,
                    );
                    let n = match (unit(h, 0) * 10.0) as i64 {
                        0..=1 => 1,
                        2..=3 => 2,
                        4..=5 => 4,
                        _ => 6,
                    }
                    .min(most);
                    let dry = 1.0 - have as f64 / to.cap[g] as f64;
                    let care = self.tare_care(&net.goods[g]);
                    // Every kind of care has its place on the boards.
                    let rare = care.is_some()
                        && !net.trade.jobs.iter().any(|j| {
                            j.state == JobState::Open && self.tare_care(&net.goods[j.good]) == care
                        });
                    let score = dry + if rare { 1.6 } else { 0.0 } + unit(h, 1) * 0.9
                        - on_board(a) as f64 * 0.12
                        - on_board(b) as f64 * 0.05;
                    if best.as_ref().is_none_or(|x| score > x.0) {
                        best = Some((
                            score,
                            Haul {
                                from: a,
                                to: b,
                                good: g,
                                n: n as usize,
                            },
                            have,
                        ));
                    }
                }
            }
        }
        let Some((_, h, have)) = best else { return };
        let ids = (net.nodes[h.from].id.clone(), net.nodes[h.to].id.clone());
        let Some(route) = self.region.roads.route(&ids.0, &ids.1) else {
            return;
        };
        let danger = route
            .legs
            .iter()
            .map(|l| self.region.roads.list[l.road].danger)
            .max()
            .unwrap_or(0);
        let n = h.n as f64;
        let minutes = (route.len / PLAYER_V + 80.0 + n * 2.0 * CRATE_S) / 60.0;
        let risk = match danger {
            0 | 1 => 1.0,
            2 => 1.3,
            _ => 1.6,
        };
        let cap = self.region.net.nodes[h.to].cap[h.good] as f64;
        let low = (1.0 - have as f64 / (cap * 0.25).max(1.0)).clamp(0.0, 1.0);
        let care = (self.tare_care(&self.region.net.goods[h.good]))
            .and_then(|c| self.region.tare.data.care.get(&c).cloned());
        let (extra, thanks) = care.map_or((1.0, 0), |c| (c.pay_pct as f64 / 100.0, c.rep));
        let pay = PAY_MIN * minutes * risk * (1.0 + 0.5 * low) * (0.6 + 0.4 * n / 6.0) * extra;
        let id = self.trade_id("f");
        self.region.net.trade.jobs.push(Job {
            id,
            from: h.from,
            to: h.to,
            good: h.good,
            units: h.n,
            pay: pay.round() as i64,
            rep: 3 + h.n as i64 + danger + thanks,
            danger,
            urgent: low > 0.0,
            state: JobState::Open,
            until: now + 900.0,
            minutes,
            ..Job::default()
        });
    }

    /// `net_job_take {job, wrist?}`: at the board of its sender or receiver,
    /// or on the wristband.
    fn a_job_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["job"].as_str().ok_or("нет job")?;
        let k = self
            .region
            .net
            .trade
            .jobs
            .iter()
            .position(|j| j.id == id && j.state == JobState::Open)
            .ok_or("этот груз уже забрали")?;
        let j = self.region.net.trade.jobs[k].clone();
        if a["wrist"].as_bool() != Some(true) {
            let (place, _) = self.at_terminal_within(p, "jobs", REACH)?;
            let node = self.node_of_place(&place).unwrap_or_default();
            let near = |i: usize| self.region.net.nodes[i].id == node;
            if !near(j.from) && !near(j.to) && j.wreck.is_none() {
                return Err("этот груз на другой доске".into());
            }
        }
        let org = &self.region.data.nodes[j.to].org;
        // Who works the guilt off gets their freight too (law/amends.rs).
        if self.law_rep_of(org) <= -300 && !self.region.law.amends.contains_key(org) {
            let who = &self.region.data.orgs[org].name;
            return Err(format!("{who} вам груз не доверит"));
        }
        let taken = self
            .region
            .net
            .trade
            .jobs
            .iter()
            .filter(|j| j.state == JobState::Taken)
            .count();
        if taken >= MOST_JOBS {
            return Err(format!("у вас уже {taken} груза: сначала довезите"));
        }
        let have = self.region.net.nodes[j.from].stock[j.good] / U;
        if j.wreck.is_none() && have < j.units as i64 {
            return Err("товара уже нет: наряд снят".into());
        }
        let t = self.t;
        let x = &mut self.region.net.trade.jobs[k];
        x.state = JobState::Taken;
        x.until = t + (x.minutes * 3.0 + 12.0) * 60.0;
        let until = x.until;
        self.fact("net_job", json!({"job": id, "status": "taken"}));
        Ok(json!({"job": id, "until": until}))
    }

    /// `net_job_drop {job}`: give a job up.
    fn a_job_drop(&mut self, a: &Value) -> Res<Value> {
        let id = a["job"].as_str().ok_or("нет job")?;
        let k = self
            .region
            .net
            .trade
            .jobs
            .iter()
            .position(|j| j.id == id && j.state == JobState::Taken)
            .ok_or("такого груза у вас нет")?;
        self.trade_job_fails(k, "отказ");
        Ok(json!({"job": id}))
    }

    /// `net_job_out {job}` at the sender's board: its crates into the yard,
    /// to be loaded by hand.
    fn a_job_out(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["job"].as_str().ok_or("нет job")?;
        let j = self
            .region
            .net
            .trade
            .jobs
            .iter()
            .find(|j| j.id == id && j.state == JobState::Taken)
            .cloned()
            .ok_or("такого груза у вас нет")?;
        let (place, _) = self.at_terminal_within(p, "jobs", REACH)?;
        if self.node_of_place(&place).as_deref() != Some(self.region.net.nodes[j.from].id.as_str())
        {
            return Err("груз выдают там, откуда он едет".into());
        }
        let left = j.units.saturating_sub(j.items.len());
        let busy = self
            .region
            .net
            .trade
            .ops
            .iter()
            .any(|o| o.job.as_deref() == Some(id));
        if left == 0 || j.wreck.is_some() || busy {
            return Err("ящики уже выдают".into());
        }
        let dock = self.trade_yard_dock(j.from);
        self.trade_op(Op {
            node: j.from,
            dock,
            from: At::Store,
            to: At::Yard,
            why: Why::Job,
            good: j.good,
            job: Some(j.id.clone()),
            left,
            ..Op::default()
        });
        let d = self.region.net.nodes[j.from].docks[dock].id.clone();
        Ok(json!({"job": id, "dock": d}))
    }

    /// The dock whose yard has the most room: no truck in it, few crates.
    fn trade_yard_dock(&self, node: usize) -> usize {
        let n = &self.region.net.nodes[node];
        let lies = self.trade_on_yard(node);
        let me = self.person_at().map(|e| self.region.geo.xz(e));
        (0..n.docks.len())
            .min_by_key(|d| {
                let far = me.map_or(0.0, |m| gap(m, n.docks[*d].pos));
                let crates = lies.iter().filter(|x| x.1 == *d).count();
                usize::from(n.docks[*d].taken.is_some()) * 1000 + crates * 60 + far as usize
            })
            .unwrap_or(0)
    }

    // ----- the market -----

    /// The node of the market terminal in reach.
    fn trade_market(&self, a: &Value) -> Res<usize> {
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal_within(p, "market", REACH)?;
        let id = self.node_of_place(&place).ok_or("здесь не торгуют")?;
        let i = self.region.net.index(&id).ok_or("здесь не торгуют")?;
        if self.region.net.nodes[i].docks.is_empty() {
            return Err("двор закрыт".into());
        }
        let org = &self.region.data.nodes[i].org;
        if self.law_rep_of(org) <= -300 && org != "rust" {
            return Err("с вами здесь не торгуют".into());
        }
        Ok(i)
    }

    /// `net_buy {good, units, load?}` at a market.
    fn a_net_buy(&mut self, a: &Value) -> Res<Value> {
        let n = self.trade_market(a)?;
        let net = &self.region.net;
        let g = a["good"]
            .as_str()
            .and_then(|g| net.good(g))
            .ok_or("нет такого товара")?;
        let units = a["units"].as_u64().unwrap_or(1).clamp(1, 12) as usize;
        if net.nodes[n].cap[g] == 0 {
            return Err("этим здесь не торгуют".into());
        }
        if net.nodes[n].stock[g] < units as i64 * U {
            return Err(format!(
                "на складе только {}",
                crates((net.nodes[n].stock[g] / U).max(0) as usize)
            ));
        }
        let sum: i64 = (0..units as i64).map(|i| net.ask(n, g, i)).sum();
        // The player's vehicle in a dock takes what it has room for.
        let car = (a["load"].as_bool() == Some(true))
            .then(|| {
                self.trade_parked()
                    .into_iter()
                    .find(|x| x.0 == n && self.trade_cell(x.2).is_some())
            })
            .flatten();
        let free = car.map_or(0, |c| {
            let coming: usize = self
                .region
                .net
                .trade
                .ops
                .iter()
                .filter(|o| o.car == Some(c.2) && o.to == At::Car)
                .map(|o| o.left)
                .sum();
            self.fleet_cells(c.2)
                .iter()
                .filter(|x| x.is_none())
                .count()
                .saturating_sub(coming)
        });
        let in_car = units.min(free);
        let fee = FEE * in_car as i64;
        let node = self.region.net.nodes[n].id.clone();
        let name = self.region.data.goods[&self.region.net.goods[g]]
            .short
            .clone();
        self.pay_node(&node, sum + fee, &format!("куплено: {name} × {units}"))?;
        let net = &mut self.region.net;
        net.nodes[n].stock[g] -= units as i64 * U;
        net.ledger.taken[g] += units as i64 * U;
        if in_car > 0
            && let Some((_, dock, car)) = car
        {
            self.trade_op(Op {
                node: n,
                dock,
                car: Some(car),
                from: At::Store,
                to: At::Car,
                good: g,
                left: in_car,
                ..Op::default()
            });
        }
        let rest = units - in_car;
        let mut yard = Value::Null;
        if rest > 0 {
            let dock = self.trade_yard_dock(n);
            yard = json!(self.region.net.nodes[n].docks[dock].id);
            self.trade_op(Op {
                node: n,
                dock,
                from: At::Store,
                to: At::Yard,
                good: g,
                left: rest,
                ..Op::default()
            });
        }
        let gid = self.region.net.goods[g].clone();
        self.fact(
            "net_bought",
            json!({"node": node, "good": gid, "units": units, "credits": sum, "fee": fee}),
        );
        Ok(
            json!({"node": node, "good": gid, "units": units, "credits": sum + fee,
            "car": in_car, "yard": rest, "dock": yard}),
        )
    }

    /// The player's crates of a node: in vehicles in its docks, then in its
    /// yard. `(item, dock, vehicle)`.
    fn trade_mine(
        &self,
        n: usize,
        take: impl Fn(&str, &Option<String>) -> bool,
    ) -> Vec<(String, usize, Option<usize>)> {
        let mut out = Vec::new();
        for (node, d, car) in self.trade_parked() {
            if node != n {
                continue;
            }
            for id in self.fleet_cells(car).into_iter().flatten() {
                out.push((id, d, Some(car)));
            }
        }
        for (id, d) in self.trade_on_yard(n) {
            out.push((id, d, None));
        }
        out.retain(|x| {
            self.econ.item(&x.0).is_ok_and(|i| {
                i.kind == ItemKind::Goods
                    && take(&i.owner, &i.contract)
                    && !self
                        .region
                        .net
                        .trade
                        .ops
                        .iter()
                        .any(|o| o.items.contains(&i.id))
            })
        });
        out
    }

    /// `net_sell {good, units}` at a market: from the vehicle in a dock and
    /// from the yard. Every crate is paid when the loader takes it.
    fn a_net_sell(&mut self, a: &Value) -> Res<Value> {
        let n = self.trade_market(a)?;
        let net = &self.region.net;
        let g = a["good"]
            .as_str()
            .and_then(|g| net.good(g))
            .ok_or("нет такого товара")?;
        if net.nodes[n].cap[g] == 0 {
            return Err("этот товар здесь не берут".into());
        }
        let gid = net.goods[g].clone();
        let units = a["units"].as_u64().unwrap_or(1).clamp(1, 12) as usize;
        let black = self.trade_black(n);
        let mut mine: Vec<_> = self
            .trade_mine(n, |owner, c| self.trade_sells(black, owner, c))
            .into_iter()
            .filter(|x| {
                self.econ
                    .item(&x.0)
                    .is_ok_and(|i| i.good.as_ref() == Some(&gid))
            })
            .collect();
        if mine.is_empty() {
            return Err("ваших ящиков с этим товаром во дворе нет".into());
        }
        mine.truncate(units);
        let pay: Vec<i64> = (mine.iter().zip(0i64..))
            .map(|(x, i)| self.trade_worth(&x.0, self.region.net.bid(n, g, i), black))
            .collect();
        let sum: i64 = pay.iter().sum();
        let count = mine.len();
        self.trade_take_in(n, g, mine, &pay, Why::Sell);
        Ok(
            json!({"node": self.region.net.nodes[n].id, "good": gid, "units": count, "credits": sum}),
        )
    }

    /// The market of those who ask no questions.
    fn trade_black(&self, n: usize) -> bool {
        self.region.data.nodes[n].org == self.region.tare.data.seal.black_org
    }

    /// May the player sell this crate here: his own; at the black market
    /// somebody's too.
    fn trade_sells(&self, black: bool, owner: &str, c: &Option<String>) -> bool {
        match c.as_deref() {
            None => owner == "player" || black,
            Some(YARD_MARK) => black,
            _ => false,
        }
    }

    /// What a store pays for a crate at a price for a whole one.
    fn trade_worth(&self, id: &str, bid: i64, black: bool) -> i64 {
        let mut p = bid * self.tare_share(id, black);
        if self.econ.item(id).is_ok_and(|i| i.owner != "player") {
            p = p * self.region.tare.data.seal.black_pct / 100;
        }
        (p + 500) / 1000
    }

    /// Loaders take these things into the store, a loader for every dock.
    fn trade_take_in(
        &mut self,
        n: usize,
        g: usize,
        mine: Vec<(String, usize, Option<usize>)>,
        pay: &[i64],
        why: Why,
    ) {
        let mut sets: Vec<Op> = Vec::new();
        for ((id, dock, car), p) in mine.into_iter().zip(pay) {
            match sets.iter_mut().find(|o| o.dock == dock && o.car == car) {
                Some(o) => {
                    o.items.push(id);
                    o.pay.push(*p);
                }
                None => sets.push(Op {
                    node: n,
                    dock,
                    car,
                    from: if car.is_some() { At::Car } else { At::Yard },
                    to: At::Store,
                    why,
                    good: g,
                    items: vec![id],
                    pay: vec![*p],
                    ..Op::default()
                }),
            }
        }
        for o in sets {
            self.trade_op(o);
        }
    }

    /// `net_return {}` at a market: somebody else's crates (from a wreck, of
    /// a job that failed) back into the network, for a reward.
    fn a_net_return(&mut self, a: &Value) -> Res<Value> {
        let n = self.trade_market(a)?;
        let mine = self.trade_mine(n, |owner, c| {
            owner.starts_with("n:")
                && !c.as_deref().is_some_and(|c| {
                    c == COUNCIL_MARK
                        || c == YARD_MARK
                        || self.region.net.trade.jobs.iter().any(|j| {
                            j.state == JobState::Taken && c.strip_prefix("net:") == Some(&j.id)
                        })
                })
        });
        if mine.is_empty() {
            return Err("чужих ящиков во дворе нет".into());
        }
        let pay: Vec<i64> = mine
            .iter()
            .map(|x| {
                let g = self
                    .econ
                    .item(&x.0)
                    .ok()
                    .and_then(|i| i.good.clone())
                    .and_then(|g| self.region.net.good(&g));
                g.map_or(0, |g| self.trade_back(&x.0, self.region.net.base[g] / 4))
            })
            .collect();
        let sum: i64 = pay.iter().sum();
        let count = mine.len();
        self.trade_take_in(n, 0, mine, &pay, Why::Return);
        Ok(json!({"units": count, "credits": sum}))
    }

    /// The reward for a crate brought back: what is left in it counts.
    fn trade_back(&self, id: &str, whole: i64) -> i64 {
        (whole * self.tare_share(id, false) + 500) / 1000
    }

    /// May the player load this crate: his own, of a job he took, the
    /// council's water.
    fn trade_ours(&self, id: &str) -> bool {
        self.econ
            .item(id)
            .is_ok_and(|i| match i.contract.as_deref() {
                None => i.owner == "player",
                Some(COUNCIL_MARK) => true,
                Some(c) => c.strip_prefix("net:").is_some_and(|j| {
                    self.region
                        .net
                        .trade
                        .jobs
                        .iter()
                        .any(|x| x.id == j && x.state == JobState::Taken)
                }),
            })
    }

    /// The loader's panel within reach: the named dock's (two panels may stand
    /// on one island), or the nearest one.
    fn trade_panel(&self, p: V3, dock: Option<&str>) -> Res<(String, Value, V3)> {
        let Some(dock) = dock else {
            return self.at_spot(p, "loader", 3.2);
        };
        self.spots_of("loader")
            .into_iter()
            .filter(|s| s.1["dock"].as_str() == Some(dock))
            .map(|s| (dist(s.2, p), s))
            .filter(|x| x.0 <= 3.2)
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1)
            .ok_or_else(|| "до пульта погрузчика не дотянуться".into())
    }

    /// `net_loader {dock?}` at a loader's panel: the player's crates
    /// from the yard into the vehicle in the dock, or, when there are none,
    /// from the vehicle into the yard.
    fn a_net_loader(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (place, s, _) = self.trade_panel(p, a["dock"].as_str())?;
        let node = self.node_of_place(&place).ok_or("погрузчик не отвечает")?;
        let n = self
            .region
            .net
            .index(&node)
            .ok_or("погрузчик не отвечает")?;
        let dock_id = s["dock"].as_str().unwrap_or("");
        let d = self.region.net.nodes[n]
            .docks
            .iter()
            .position(|x| x.id == dock_id)
            .ok_or("погрузчик не отвечает")?;
        if self
            .region
            .net
            .trade
            .ops
            .iter()
            .any(|o| o.node == n && o.dock == d)
        {
            return Err("погрузчик занят".into());
        }
        let car = self
            .trade_parked()
            .into_iter()
            .find(|x| x.0 == n && x.1 == d)
            .map(|x| x.2)
            .ok_or("в доке нет вашей машины")?;
        if let Some(errand) = self.trade_council(n, car) {
            let left = errand?;
            self.trade_op(Op {
                node: n,
                dock: d,
                car: Some(car),
                from: At::Store,
                to: At::Car,
                why: Why::Council,
                good: self.region.net.water,
                left,
                ..Op::default()
            });
            return Ok(json!({"units": left, "credits": 0, "to": "car"}));
        }
        let free = self.fleet_cells(car).iter().filter(|c| c.is_none()).count();
        let lies: Vec<String> = self
            .trade_on_yard(n)
            .into_iter()
            .filter(|x| x.1 == d)
            .filter(|x| self.trade_ours(&x.0))
            .map(|x| x.0)
            .take(free)
            .collect();
        let (from, to, items) = if lies.is_empty() {
            let inside: Vec<String> = self
                .fleet_cells(car)
                .into_iter()
                .flatten()
                .filter(|x| {
                    self.econ.item(x).is_ok_and(|i| {
                        i.kind == ItemKind::Goods && i.owner == "player" && i.contract.is_none()
                    })
                })
                .collect();
            (At::Car, At::Yard, inside)
        } else {
            (At::Yard, At::Car, lies)
        };
        if items.is_empty() {
            return Err("грузить нечего: ни ящиков у дока, ни в машине".into());
        }
        let fee = FEE * items.len() as i64;
        self.pay_node(&node, fee, &format!("погрузчик: {}", crates(items.len())))?;
        let count = items.len();
        self.trade_op(Op {
            node: n,
            dock: d,
            car: Some(car),
            from,
            to,
            why: Why::Shift,
            items,
            ..Op::default()
        });
        Ok(json!({"units": count, "credits": fee, "to": to.id()}))
    }

    pub(super) fn trade_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "net_buy" => self.a_net_buy(a),
            "net_sell" => self.a_net_sell(a),
            "net_return" => self.a_net_return(a),
            "net_loader" => self.a_net_loader(a),
            "net_job_take" => self.a_job_take(a),
            "net_job_drop" => self.a_job_drop(a),
            "net_job_out" => self.a_job_out(a),
            _ => return None,
        })
    }

    // ----- the page's side -----

    fn trade_job_json(&self, j: &Job) -> Value {
        let net = &self.region.net;
        let d = &self.region.data;
        let (from, to) = (&net.nodes[j.from], &net.nodes[j.to]);
        let good = &d.goods[&net.goods[j.good]];
        let n = j.units;
        let aboard = j
            .items
            .iter()
            .filter(|id| {
                self.econ
                    .item(id)
                    .is_ok_and(|i| matches!(i.loc, Loc::Car { .. } | Loc::Beam))
            })
            .count()
            + j.home;
        let ready =
            aboard >= n || (j.wreck.is_none() && j.items.len() >= n && aboard + j.home >= n);
        let taken = j.state == JobState::Taken;
        let status = match j.state {
            JobState::Open => "open",
            JobState::Taken => "taken",
            JobState::Done => "done",
            JobState::Failed => "failed",
        };
        let step = |text: String, done: bool, now: bool| json!({"text": text, "done": done, "now": now && taken});
        let (a, b) = (&d.nodes[j.from].short, &d.nodes[j.to].short);
        let (steps, target) = if let Some(w) = j.wreck {
            let s = vec![
                step(
                    format!("Собрать ящики у разбитого грузовика: {aboard} из {n}"),
                    ready,
                    !ready,
                ),
                step(
                    format!("Сдать в любом доке «{b}»: {} из {n}", j.home),
                    j.home >= n,
                    ready,
                ),
            ];
            let t = if ready {
                self.trade_dock_target(j.to, format!("Сдать груз: «{b}»"))
            } else {
                json!({"x": w[0].round(), "z": w[1].round(), "label": "Ящики у обломков"})
            };
            (s, t)
        } else {
            let s = vec![
                step(
                    format!("Встать в док «{a}»: погрузчик поставит {}", crates(n)),
                    ready,
                    !ready && j.items.is_empty(),
                ),
                step(
                    format!("Погрузка: {} из {n}", aboard.min(n)),
                    ready,
                    !ready && !j.items.is_empty(),
                ),
                step(
                    format!("Довезти и встать в док «{b}»"),
                    j.home > 0,
                    ready && j.home == 0,
                ),
                step(format!("Сдано: {} из {n}", j.home), j.home >= n, j.home > 0),
            ];
            let t = if ready {
                self.trade_dock_target(j.to, format!("Сдать груз: «{b}»"))
            } else {
                self.trade_dock_target(j.from, format!("Взять груз: «{a}»"))
            };
            (s, t)
        };
        let text = if j.wreck.is_some() {
            "Грузовик сети не дошёл. Ящики лежат у обломков; вернуть их может любой.".to_string()
        } else {
            let road = match j.danger {
                0 => "Дорога тихая.",
                1 => "Дорога обычная.",
                2 => "На дороге бывают «Ржавые».",
                _ => "Дорога опасная: нападения каждый день.",
            };
            let load = if n == 1 {
                "Хватит вездехода."
            } else {
                "Нужен грузовик."
            };
            format!("{road} {load}")
        };
        // The worst of its crates now, and what would be paid for them.
        let care = self.tare_care(&net.goods[j.good]);
        let live: Vec<&String> = (j.items.iter())
            .filter(|i| self.econ.item(i).is_ok_and(|x| x.loc != Loc::Gone))
            .collect();
        let cond = (live.iter().map(|i| self.tare(i).cond))
            .chain((j.home > 0).then_some(j.cond))
            .min()
            .unwrap_or(100);
        let rest = n.saturating_sub(j.home + j.lost + live.len()) as i64 * 1000;
        let worth = j.worth + rest + live.iter().map(|i| self.tare_freight(i)).sum::<i64>();
        let pay_now = (j.pay * worth + 500) / (n.max(1) as i64 * 1000);
        let temp = (live.iter().map(|i| self.tare(i)))
            .filter(|c| c.pack == "cold")
            .map(|c| c.temp)
            .max();
        json!({"id": j.id, "kind": if j.wreck.is_some() {"salvage"} else {"freight"},
            "care": care, "cond": cond, "pay_now": pay_now, "lost": j.lost, "temp": temp,
            "pack": self.tare_pack(&net.goods[j.good]),
            "title": self.trade_job_title(j), "org": d.nodes[j.to].org,
            "from": from.id, "to": to.id, "good": net.goods[j.good], "units": n,
            "kg": good.unit_kg * n as i64, "pay": j.pay, "rep": j.rep, "danger": j.danger,
            "urgent": j.urgent, "minutes": j.minutes.round(), "text": text, "status": status,
            "steps": steps, "target": target, "until": j.until, "home": j.home, "aboard": aboard})
    }

    /// A free dock of a node as a target of the map.
    fn trade_dock_target(&self, node: usize, label: String) -> Value {
        let n = &self.region.net.nodes[node];
        let d = n
            .docks
            .iter()
            .find(|d| d.taken.is_none())
            .or(n.docks.first());
        json!({"place": n.place, "spot": d.map(|d| d.id.clone()), "label": label})
    }

    /// The node whose yard or terminals the person is at, and what of the
    /// player's lies there.
    fn trade_here(&self) -> Value {
        let Some(e) = self.person_at() else {
            return Value::Null;
        };
        let xz = self.region.geo.xz(e);
        let net = &self.region.net;
        let near = net
            .nodes
            .iter()
            .enumerate()
            .filter_map(|(i, n)| {
                let far = n
                    .docks
                    .iter()
                    .map(|d| gap(d.pos, xz))
                    .min_by(f64::total_cmp)?;
                (far < 170.0).then_some((far, i))
            })
            .min_by(|a, b| a.0.total_cmp(&b.0));
        let Some((_, i)) = near else {
            return Value::Null;
        };
        let car = self.trade_parked().into_iter().find(|x| x.0 == i);
        let free = car.map_or(0, |c| {
            self.fleet_cells(c.2).iter().filter(|x| x.is_none()).count()
        });
        let mut mine: Map<String, Value> = Map::new();
        // What is not whole among them: the crates of a good in their order.
        let mut worn: Map<String, Value> = Map::new();
        let mut each: BTreeMap<String, Vec<String>> = BTreeMap::new();
        let black = self.trade_black(i);
        for (id, ..) in self.trade_mine(i, |o, c| self.trade_sells(black, o, c)) {
            if let Ok(it) = self.econ.item(&id)
                && let Some(g) = &it.good
            {
                let n = mine.get(g).and_then(Value::as_i64).unwrap_or(0);
                mine.insert(g.clone(), json!(n + 1));
                each.entry(g.clone()).or_default().push(id.clone());
                let (c, full) = (self.tare(&id), self.tare_full(g));
                if c.cond < 100 || c.cut || it.mass_g < full || it.owner != "player" {
                    let w = json!({"cond": c.cond, "cut": c.cut, "g": it.mass_g, "full_g": full,
                        "share": self.tare_share(&id, black), "foreign": it.owner != "player"});
                    let l = worn.entry(g.clone()).or_insert_with(|| json!([]));
                    if let Some(l) = l.as_array_mut() {
                        l.push(w);
                    }
                }
            }
        }
        let foreign = self
            .trade_mine(i, |o, c| {
                o.starts_with("n:")
                    && !c.as_deref().is_some_and(|c| {
                        c == COUNCIL_MARK
                            || c == YARD_MARK
                            || net.trade.jobs.iter().any(|j| {
                                j.state == JobState::Taken && c.strip_prefix("net:") == Some(&j.id)
                            })
                    })
            })
            .len();
        // What 1, 3 and 6 crates cost here now, and what the player's bring.
        let n = &net.nodes[i];
        let mut offers = Map::new();
        for g in (0..net.goods.len()).filter(|g| n.cap[*g] > 0) {
            let sum = |k: i64| (0..k).map(|x| net.ask(i, g, x)).sum::<i64>();
            let sell: Vec<i64> = (each.get(&net.goods[g]).into_iter().flatten().zip(0i64..))
                .map(|(id, x)| self.trade_worth(id, net.bid(i, g, x), black))
                .collect();
            // Where it is worth carrying it, the best first.
            let mut to: Vec<(i64, i64, i64, usize)> = net
                .nodes
                .iter()
                .enumerate()
                .filter(|(b, x)| {
                    *b != i && x.trades && x.known && !x.captured && x.cap[g] - x.stock[g] >= U
                })
                .map(|(b, _)| {
                    let (n, gain) = net.run(i, b, g);
                    (gain, net.bid(b, g, 0), n, b)
                })
                .collect();
            to.sort_by_key(|x| std::cmp::Reverse((x.0, x.1)));
            let to: Vec<Value> = to
                .iter()
                .take(2)
                .map(|x| json!({"node": net.nodes[x.3].id, "buy": x.1, "n": x.2, "gain": x.0}))
                .collect();
            offers.insert(
                net.goods[g].clone(),
                json!({"n": (n.stock[g] / U).max(0), "buy": [sum(1), sum(3), sum(6)],
                    "sell": sell.iter().sum::<i64>(), "sell1": sell.first(), "to": to}),
            );
        }
        // What the loader's panel of a dock can do: crates to load, crates to
        // take off.
        let mut lies: Map<String, Value> = Map::new();
        for (id, d) in self.trade_on_yard(i) {
            if self.trade_ours(&id) {
                let k = &n.docks[d].id;
                let c = lies.get(k).and_then(Value::as_i64).unwrap_or(0);
                lies.insert(k.clone(), json!(c + 1));
            }
        }
        let aboard = car.map_or(0, |c| {
            self.fleet_cells(c.2)
                .iter()
                .flatten()
                .filter(|x| {
                    self.econ.item(x).is_ok_and(|i| {
                        i.kind == ItemKind::Goods && i.owner == "player" && i.contract.is_none()
                    })
                })
                .count()
        });
        let council = car
            .and_then(|c| self.trade_council(i, c.2))
            .map(|r| match r {
                Ok(k) => json!({"n": k}),
                Err(why) => json!({"n": 0, "why": why}),
            });
        json!({"node": n.id, "place": n.place, "council": council,
            "dock": car.map(|c| n.docks[c.1].id.clone()),
            "car": car.map(|c| self.region.fleet.cars[c.2].id.clone()),
            "free": free, "mine": mine, "worn": worn, "black": black,
            "foreign": foreign, "fee": FEE,
            "offers": offers, "lies": lies, "aboard": aboard})
    }

    pub(super) fn trade_json(&self, v: &mut Value) {
        let net = &self.region.net;
        let ops: Vec<Value> = net
            .trade
            .ops
            .iter()
            .map(|o| {
                let n = &net.nodes[o.node];
                let item = o.items.first().and_then(|i| self.econ.item(i).ok());
                let good = item
                    .and_then(|i| i.good.clone())
                    .unwrap_or_else(|| net.goods[o.good].clone());
                let cell = match (o.from, item.map(|i| &i.loc)) {
                    (At::Car, Some(Loc::Car { cell, .. })) => *cell,
                    _ => o.cell,
                };
                json!({"id": o.id, "node": n.id, "place": n.place, "dock": n.docks[o.dock].id,
                "car": o.car.map(|c| self.region.fleet.cars[c].id.clone()),
                "from": o.from.id(), "to": o.to.id(), "good": good, "cell": cell,
                "spot": o.spot, "item": o.items.first(), "holds": o.holds,
                "k": (o.k * 100.0).round() / 100.0, "crate_s": CRATE_S, "left": o.left, "all": o.all,
                "why": match o.why {
                    Why::Buy => "buy", Why::Sell => "sell", Why::Job => "job",
                    Why::Council => "council", Why::Shift => "shift", Why::Return => "return",
                }})
            })
            .collect();
        v["ops"] = json!(ops);
        v["jobs"] = json!(
            net.trade
                .jobs
                .iter()
                .map(|j| self.trade_job_json(j))
                .collect::<Vec<_>>()
        );
        v["here"] = self.trade_here();
        v["receipt"] = json!(net.trade.receipt);
        v["council"] = json!({"home": net.trade.council_home, "all": COUNCIL});
    }

    // ----- the debugger's starts -----

    /// `trade`: `market` (money and a truck in a dock of the hub), `filler`
    /// (the tanker under the filler, the pump runs), `tanker` (the council's
    /// water at the settlement's dock).
    pub(super) fn trade_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "trade" {
            return None;
        }
        if !self.region.net.placed {
            self.net_place_trucks();
        }
        Some(self.trade_start(stage))
    }

    /// A vehicle of the player in a dock of a node; a truck of the network
    /// that has it leaves the world for a while.
    pub(crate) fn trade_stand(&mut self, car: &str, node: &str, dock: &str) -> Res<usize> {
        if !self.region.net.placed {
            self.net_place_trucks(); // the docks are known from then on
        }
        let i = self.fleet_index(car).ok_or("нет такой машины")?;
        let n = self.region.net.index(node).ok_or("нет такого узла")?;
        let d = self.region.net.nodes[n]
            .docks
            .iter()
            .position(|d| d.id == dock)
            .ok_or("нет такого дока")?;
        if let Some(k) = self.region.net.nodes[n].docks[d].taken {
            // Its driver takes the next dock.
            self.region.net.nodes[n].docks[d].taken = None;
            let other = (0..self.region.net.nodes[n].docks.len())
                .find(|x| *x != d && self.region.net.nodes[n].docks[*x].taken.is_none());
            let car = self.region.net.trucks[k].car;
            if let (Some(o), Some(car)) = (other, car) {
                let (p, yaw) = {
                    let q = &self.region.net.nodes[n].docks[o];
                    (q.pos, q.yaw)
                };
                self.region.net.nodes[n].docks[o].taken = Some(k);
                self.region.net.trucks[k].dock = Some(o);
                self.fleet_place(car, p[0], p[1], yaw);
            }
        }
        let (p, yaw) = {
            let q = &self.region.net.nodes[n].docks[d];
            (q.pos, q.yaw)
        };
        self.fleet_place(i, p[0], p[1], yaw);
        let hull = self.fleet_def(i).map_or(100, |d| d.hull);
        let c = &mut self.region.fleet.cars[i];
        // A whole one, whatever the last try has done to it.
        c.hull = hull;
        c.parts.clear();
        c.wreck = false;
        c.rented = true;
        c.locked = false;
        c.hidden = false;
        c.energy = 100.0;
        Ok(i)
    }

    fn trade_story_at(&mut self, step: &str) {
        let _ = self.story_begin("water");
        let s = &mut self.region.story;
        if let Some(i) = s.index("water")
            && let Some(k) = s.defs[i].steps.iter().position(|x| x.id == step)
        {
            s.runs[i].step = k;
            s.runs[i].keys.insert("take:water".into());
            s.runs[i].keys.insert("tap_dry".into());
        }
    }

    fn trade_start(&mut self, stage: &str) -> Res<Value> {
        match stage {
            "market" => {
                let have = self.econ.accounts.get("player").copied().unwrap_or(0);
                if have < 900 {
                    self.pay("contracts", "player", 900 - have, "отладчик: деньги")?;
                }
                let i = self.trade_stand("v_truck2", "hub", "dock_1")?;
                Ok(json!({"car": "v_truck2", "idx": i}))
            }
            "filler" => {
                self.pump_sound();
                self.trade_story_at("fill");
                self.region.net.trade.council_home = 0;
                self.region.net.trade.waited = 0.0;
                let i = self.trade_stand("v_truck1", "icework", "dock_1")?;
                self.region.net.trade.ops.retain(|o| o.car != Some(i));
                // The tanker is empty: what a start before left in it goes back.
                let (ice, water) = (self.region.net.index("icework"), self.region.net.water);
                for id in self.fleet_cells(i).into_iter().flatten() {
                    self.move_item(&id, Loc::Gone);
                    if let Some(n) = ice {
                        self.region.net.nodes[n].stock[water] += U;
                        self.region.net.ledger.given[water] += U;
                    }
                }
                Ok(json!({"car": "v_truck1", "idx": i}))
            }
            "tanker" => {
                self.pump_sound();
                self.trade_story_at("back");
                self.region.net.trade.council_home = 0;
                self.region.net.trade.waited = 0.0;
                let i = self.trade_stand("v_truck1", "settlement", "dock_2")?;
                let water = self.region.net.water;
                let have: Vec<Option<String>> = self.fleet_cells(i);
                for (cell, x) in have.iter().enumerate() {
                    if x.is_none() {
                        let net = &mut self.region.net;
                        let ice = net.index("icework").unwrap_or(0);
                        if net.nodes[ice].stock[water] >= U {
                            net.nodes[ice].stock[water] -= U;
                            net.ledger.taken[water] += U;
                        }
                        self.trade_crate(
                            water,
                            "n:settlement",
                            Some(COUNCIL_MARK.into()),
                            Loc::Car {
                                car: "v_truck1".into(),
                                cell,
                            },
                        );
                    }
                }
                Ok(json!({"car": "v_truck1", "idx": i}))
            }
            _ => Err(format!("нет начала trade · {stage}")),
        }
    }
}
