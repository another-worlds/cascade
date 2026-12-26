//! Trucks that break down on the road, and who mends them (ADR 0107).
//!
//! A truck of the supply network breaks by an event: a stone, a rut under a
//! load, a raid. It stands where it broke, its load waits with it, the
//! receiver's store runs down and the price there goes up: nothing of that is
//! made for the job, it is the network's own life (net.rs). The job is on the
//! boards of the garage, of the works and of the hub, and on the wristband. Who
//! mends the machine is paid by the network, with a job or without one. If
//! nobody comes the garage sends its own man (aid.rs), who needs the same
//! spares off the same shelf; and at last the driver winds a tape round it and
//! limps on.
//!
//! The driver is there: he gets out, says what happened, sees whether one has
//! a case, whether it stands at the right side and what spares are in it, and
//! the task on the wristband says the same step.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist};
use super::super::noise::hash3;
use super::aid::{Man, walk};
use super::net::Phase as Trip;
use super::nodes::machine_of;
use super::person::{TLoc, Thing};
use super::vehicle::part_names;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

type P2 = [f64; 2];

pub const CALLS_JSON: &str = include_str!("../../../data/mvp-calls.json");
/// The debugger's starts: at the board of the garage with a truck broken down
/// on the road; beside it with the right spares; with the wrong ones; beside
/// one that is whole and only waits a while.
pub const STAGES: &[&str] = &["board", "road", "wrong", "stands"];
/// A whole truck of a start stands so long before it drives on, seconds.
const STANDS_S: f64 = 75.0;

/// The driver rolls so far off his lane before he stands, metres.
const SHOULDER: f64 = 3.7;
/// So far from both ends of a road nothing breaks, metres.
const OPEN: f64 = 140.0;
/// The garage's rover that is lent with a job.
const READY: &str = "v_rover1";
/// The dice are thrown once in so many metres.
const EVERY_M: f64 = 50.0;

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct KnockDef {
    pub part: String,
    pub w: i64,
    pub health: i64,
    pub why: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PayDef {
    pub base: i64,
    pub per_km: i64,
    /// Percent of it for a tape.
    pub tape: i64,
    pub helped: i64,
    pub rep: i64,
    pub rep_drop: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CallsData {
    pub payer: String,
    pub org: String,
    pub who: String,
    pub boards: Vec<String>,
    pub most: usize,
    pub gap_s: f64,
    pub first_s: f64,
    pub per_km: f64,
    /// What a truck has been through since it was looked after: every knock
    /// and every raid makes the next break so much likelier, up to `worn` of
    /// them; a dock tightens it up, and `dock` of it is left.
    pub wear: f64,
    pub worn: f64,
    pub dock: f64,
    /// How fast one gets there on the road, for the boards, m/s.
    pub ride: f64,
    /// The mechanic of the garage has the rover ready after so long, and who
    /// she is.
    pub ready_s: f64,
    pub ready_who: String,
    /// How quick the driver walks back to his door, m/s.
    pub walk: f64,
    pub side: f64,
    pub danger: f64,
    pub empty: f64,
    pub wait_s: f64,
    pub self_s: f64,
    pub hold_s: f64,
    pub limp: f64,
    pub near: f64,
    pub idle_s: f64,
    pub pay: PayDef,
    pub knocks: Vec<KnockDef>,
    pub raid: String,
    /// Why it stands when somebody has taken something out of it.
    pub pulled: String,
    /// The driver puts it back himself after so long.
    pub back_s: f64,
    pub lines: BTreeMap<String, String>,
    pub todo: BTreeMap<String, String>,
    pub sides: BTreeMap<String, String>,
}

/// A truck that stands broken on the road.
#[derive(Clone, Debug, Default)]
pub struct Call {
    pub id: String,
    /// The truck's id, in the network and in the fleet.
    pub truck: String,
    pub part: String,
    pub why: String,
    pub road: String,
    pub at: P2,
    /// `open`, `taken` (by the player), `garage` (its man is on the way).
    pub status: String,
    pub t: f64,
    /// Until when the player has it.
    pub until: f64,
    pub pay: i64,
    pub good: String,
    pub units: i64,
    pub to: String,
    pub man: Option<Man>,
    /// Whoever shot at it, or took it apart, is not paid for mending it.
    pub blame: bool,
    /// Nothing is broken: a unit is out, or the current is off.
    pub pulled: bool,
    /// The driver goes back to his door: then it drives.
    leaves: Option<bool>,
    next: f64,
    /// When the garage is asked again.
    ask: f64,
    /// Metres of road to it from every board that has it.
    pub ways: BTreeMap<String, f64>,
    mark: String,
    since: f64,
    said: BTreeMap<String, f64>,
}

/// The part's state.
#[derive(Clone, Debug, Default)]
pub struct Calls {
    pub data: CallsData,
    pub list: Vec<Call>,
    /// Trucks with a tape on: they limp to the next dock and are mended there.
    pub limps: BTreeSet<String>,
    /// Trucks that the player has helped: their drivers write when they are
    /// there, with (good, crates, receiver).
    thanks: BTreeMap<String, (String, i64, String)>,
    /// Metres driven by each truck, and the last throw of the dice.
    odo: BTreeMap<String, f64>,
    /// What each truck has been through (`CallsData::wear`).
    worn: BTreeMap<String, f64>,
    n: u64,
    last: Option<f64>,
    seen: usize,
    ready: bool,
    /// A whole truck that waits by the road at a start, and until when.
    stands: Option<(String, f64)>,
    /// The job whose rover the mechanic makes ready, and when it is.
    ready_at: Option<(String, f64)>,
    /// Seconds since the trucks were looked at.
    acc: f64,
}

impl Call {
    /// Is it on the boards for whoever wants it? Not when the garage's man
    /// drives there, not when it only waits for a part put out of it.
    pub fn offered(&self) -> bool {
        let up = self.man.as_ref().is_none_or(|m| m.act != "down");
        self.leaves.is_none() && self.status != "garage" && !self.pulled && up
    }
}

impl Calls {
    pub fn load() -> Calls {
        Calls {
            data: serde_json::from_str(CALLS_JSON).expect("data/mvp-calls.json parses"),
            ..Calls::default()
        }
    }
    fn of(&self, truck: &str) -> Option<usize> {
        self.list.iter().position(|c| c.truck == truck)
    }
}

fn gap(a: P2, b: P2) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}

impl World {
    /// Does this truck stand with its driver outside?
    pub(crate) fn calls_out(&self, car: &str) -> bool {
        let l = &self.region.calls.list;
        l.iter().any(|c| c.truck == car && c.man.is_some())
    }

    /// Does this truck stand broken already?
    pub(crate) fn calls_has(&self, truck: &str) -> bool {
        self.region.calls.of(truck).is_some()
    }

    /// Is a truck in the hands of raiders now?
    fn calls_raided(&self, car: usize) -> bool {
        let raids = &self.region.squads.raids;
        raids.iter().any(|r| r.truck == car && r.phase != "over")
    }

    /// The first machine of a truck that does not work: which, and whether it
    /// is whole and only taken apart.
    fn calls_ill(&self, car: usize) -> Option<(String, bool)> {
        let c = &self.region.fleet.cars[car];
        let from = self.region.forge.data.repair.from;
        let names = part_names(self.fleet_def(car)?).into_iter();
        names
            .filter(|p| self.diag_house(&c.id, p))
            .map(|p| (p, c.part(p), self.fleet_gives(car, p)))
            .filter(|(_, h, gives)| *h < from || *gives <= 0.0)
            .min_by_key(|x| x.1)
            .map(|(p, h, _)| (p.to_string(), h >= from))
    }

    pub(crate) fn calls_tick(&mut self, dt: f64) {
        if !self.region.net.placed || self.region.calls.data.most == 0 {
            return;
        }
        if !std::mem::replace(&mut self.region.calls.ready, true) {
            // The drivers of the network carry no diagnostic case: whoever had
            // one would not call for help.
            for t in self.net_trucks() {
                let dock = format!("{}/dock", t.id);
                self.region.cabin.given.insert(dock);
                // The day does not begin with new machines: each has a past.
                let id = t.id.bytes().map(i64::from).sum();
                let past = hash3(self.seed ^ 0x9A57, id, 0, 0) % 4;
                self.region.calls.worn.insert(t.id, past as f64);
            }
        }
        if let Some((id, until)) = self.region.calls.stands.clone() {
            let off = self.t > until;
            self.net_truck_stop(&id, !off);
            if off || self.region.calls.of(&id).is_some() {
                self.region.calls.stands = None;
            }
        }
        self.calls_ready_tick();
        self.region.calls.acc += dt;
        if self.region.calls.acc >= 0.25 {
            let dt = std::mem::take(&mut self.region.calls.acc);
            self.calls_roll(dt);
        }
        for k in 0..self.region.calls.list.len() {
            let c = &self.region.calls.list[k];
            if c.leaves.is_none() {
                // The network lays a new line now and then, a raid lets it go:
                // it is broken and stands all the same.
                let (id, c_road) = (c.truck.clone(), c.road.clone());
                self.net_truck_stop(&id, true);
                if let Some(i) = self.fleet_index(&id).filter(|_| !c_road.is_empty()) {
                    self.fleet_shoulder(i, SHOULDER);
                }
            }
            self.calls_man(k, dt);
        }
        let mut k = 0;
        while k < self.region.calls.list.len() {
            if self.t >= self.region.calls.list[k].next {
                self.region.calls.list[k].next = self.t + 0.5;
                if self.calls_step(k) {
                    self.region.calls.list.remove(k);
                    continue;
                }
                self.calls_talk(k);
            }
            k += 1;
        }
        self.calls_facts();
    }

    /// The trucks roll: stones and ruts, and what a raid has left broken.
    fn calls_roll(&mut self, dt: f64) {
        let trucks = self.net_trucks();
        for t in trucks {
            let c = &self.region.fleet.cars[t.idx];
            if c.wreck || c.hidden || self.region.calls.of(&t.id).is_some() {
                if c.wreck {
                    // The next one with this number is a new machine.
                    self.region.calls.worn.remove(&t.id);
                }
                continue;
            }
            if self.region.calls.limps.contains(&t.id) {
                continue;
            }
            let (v, id) = (c.v.abs(), t.id.clone());
            let raided = self.calls_raided(t.idx);
            // Whatever has broken a machine of it, it stands.
            if !raided && let Some((part, pulled)) = self.calls_ill(t.idx) {
                let d = &self.region.calls.data;
                let why = if pulled { &d.pulled } else { &d.raid }.clone();
                self.calls_new(&t, &part, &why);
                if let Some(c) = self.region.calls.list.last_mut() {
                    c.pulled = pulled;
                    c.blame |= pulled;
                }
                continue;
            }
            if v < 5.0 || t.road.is_empty() {
                continue;
            }
            let odo = self.region.calls.odo.entry(id).or_insert(0.0);
            let was = (*odo / EVERY_M).floor();
            *odo += v * dt;
            let now = (*odo / EVERY_M).floor();
            if now > was && !raided {
                self.calls_dice(&t, now as i64);
            }
        }
    }

    /// How likely this truck breaks on the next fifty metres. The road, the
    /// load and what the machine has been through: never where the player is.
    fn calls_chance(&self, t: &super::net::NetTruck) -> f64 {
        let g = &self.region.calls;
        let d = &g.data;
        let Some(r) = self.region.roads.index(&t.road) else {
            return 0.0;
        };
        let r = &self.region.roads.list[r];
        // Out on the road only: in a gate or where roads meet there is no
        // shoulder to roll onto.
        if t.s < OPEN || t.s > r.len - OPEN {
            return 0.0;
        }
        let side = if r.class == "main" { 1.0 } else { d.side };
        let danger = 1.0 + d.danger * r.danger as f64;
        let cells = self.region.fleet.cars[t.idx].load.len().max(1);
        let full = t.units as f64 / cells as f64;
        let load = d.empty + (1.0 - d.empty) * full.min(1.0);
        let worn = 1.0 + d.wear * g.worn.get(&t.id).copied().unwrap_or(0.0).min(d.worn);
        d.per_km * EVERY_M / 1000.0 * side * danger * load * worn
    }

    /// One throw for fifty metres of a truck.
    fn calls_dice(&mut self, t: &super::net::NetTruck, n: i64) {
        let g = &self.region.calls;
        let d = &g.data;
        let rest = g.last.is_none_or(|x| self.t - x > d.gap_s);
        if g.list.len() >= d.most || !rest || self.t < d.first_s {
            return;
        }
        let p = self.calls_chance(t);
        if p <= 0.0 {
            return;
        }
        let id =
            t.id.bytes()
                .fold(7i64, |h, b| h * 31 % 100_003 + i64::from(b));
        let dice = |k: i64| hash3(self.seed ^ 0xCA11, id, n, k) % 1_000_000;
        if dice(1) as f64 >= p * 1e6 {
            return;
        }
        let sum: i64 = d.knocks.iter().map(|k| k.w).sum();
        let mut at = (dice(2) as i64) % sum.max(1);
        let mut hit = None;
        for k in &d.knocks {
            at -= k.w;
            if at < 0 {
                hit = Some(k.clone());
                break;
            }
        }
        if let Some(k) = hit {
            let c = &mut self.region.fleet.cars[t.idx];
            c.parts.insert(k.part.clone(), k.health);
            let pos = c.pos;
            self.fact(
                "truck_knock",
                json!({"truck": t.id, "part": k.part, "road": t.road, "at": pos}),
            );
            self.calls_new(t, &k.part, &k.why);
        }
    }

    /// It stands: the news, the job, the load that waits.
    fn calls_new(&mut self, t: &super::net::NetTruck, part: &str, why: &str) {
        self.net_truck_stop(&t.id, true);
        if !t.road.is_empty() {
            self.fleet_shoulder(t.idx, SHOULDER);
        }
        let at = self.fleet_at(t.idx).0;
        let d = &self.region.calls.data;
        let machine = machine_of(part);
        let units = (self.region.forge.data.machines.get(machine)).map_or(&[][..], |m| &m.units);
        let spare = units.iter().map(|u| u.price).max().unwrap_or(0);
        let garage = self.places.get("garage");
        let far = garage.map_or(0.0, |p| gap(self.region.geo.xz(p.frame.origin), at));
        let pay = d.pay.base + d.pay.per_km * (far / 1000.0).ceil() as i64 + spare;
        let (shot, lasts) = (self.calls_shot(&t.id), d.self_s + 600.0);
        let ways = self.calls_ways(at);
        let g = &mut self.region.calls;
        if !t.road.is_empty() {
            *g.worn.entry(t.id.clone()).or_default() += 1.0;
        }
        g.n += 1;
        g.last = Some(self.t);
        let id = format!("call{}", g.n);
        g.list.push(Call {
            id: id.clone(),
            truck: t.id.clone(),
            part: part.into(),
            why: why.into(),
            road: t.road.clone(),
            at,
            status: "open".into(),
            t: self.t,
            pay,
            good: t.good.clone(),
            units: t.units,
            to: t.to.clone(),
            blame: shot,
            ways,
            ..Call::default()
        });
        let k = self.region.calls.list.len() - 1;
        let (road, code) = (self.calls_road(k), self.calls_code(part));
        let text = format!("{road}: «Вол» встал, на щитке {code}");
        (self.region.net).news("broken", None, None, &t.road, Some(at), text, lasts);
        self.fact(
            "truck_broken",
            json!({"call": id, "truck": t.id, "part": part, "road": t.road}),
        );
    }

    /// A raid has left its marks on a truck: the next break is nearer.
    pub(crate) fn calls_worn(&mut self, truck: &str) {
        *self.region.calls.worn.entry(truck.into()).or_default() += 1.0;
    }

    /// The way to a point from every board that has the jobs.
    fn calls_ways(&self, to: P2) -> BTreeMap<String, f64> {
        (self.region.calls.data.boards.iter())
            .filter_map(|b| Some((b.clone(), self.calls_way(b, to)?)))
            .collect()
    }

    /// Metres of road from a board's place to a point.
    fn calls_way(&self, board: &str, to: P2) -> Option<f64> {
        let node = self.region.data.node(board).map(|n| n.gate);
        let place = || Some(self.region.geo.xz(self.places.get(board)?.frame.origin));
        let from = node.or_else(place)?;
        let way = self.squad_way(from, to);
        let first = way.first().map_or(0.0, |p| gap(from, *p));
        Some(first + way.windows(2).map(|w| gap(w[0], w[1])).sum::<f64>())
    }

    /// Has the player shot at it lately?
    fn calls_shot(&self, car: &str) -> bool {
        (self.facts.iter().rev())
            .take_while(|f| self.t - f.t < 600.0)
            .any(|f| {
                f.kind == "vehicle_hit" && f.data["vehicle"] == car && f.data["by"] == "player"
            })
    }

    fn calls_code(&self, part: &str) -> String {
        let codes = &self.region.diag.data.codes;
        (codes.get(machine_of(part))).map_or_else(String::new, |c| c.code.clone())
    }

    fn calls_road(&self, k: usize) -> String {
        let id = &self.region.calls.list[k].road;
        (self.region.data.roads.iter().find(|r| r.id == *id))
            .map_or_else(|| "во дворе".into(), |r| r.name.clone())
    }

    fn calls_short(&self, node: &str) -> String {
        self.region
            .data
            .node(node)
            .map_or_else(String::new, |n| n.short.clone())
    }

    /// The words with what they speak of.
    fn calls_fill(&self, k: usize, words: &str) -> String {
        let c = &self.region.calls.list[k];
        let good = (self.region.data.goods.get(&c.good)).map_or("порожняк", |g| &g.short);
        let side = self.region.calls.data.sides.get(&c.part);
        let mut big = c.why.chars();
        let first = big.next().map(|x| x.to_uppercase().collect::<String>());
        words
            .replace("{why}", &c.why)
            .replace(
                "{Why}",
                &format!("{}{}", first.unwrap_or_default(), big.as_str()),
            )
            .replace("{code}", &self.calls_code(&c.part))
            .replace("{side}", side.map_or("", String::as_str))
            .replace("{road}", &self.calls_road(k))
            .replace("{to}", &self.calls_short(&c.to))
            .replace("{good}", good)
            .replace("{n}", &c.units.to_string())
            .replace("{pay}", &c.pay.to_string())
    }

    /// One call, twice a second; true when it is over.
    fn calls_step(&mut self, k: usize) -> bool {
        let d = self.region.calls.data.clone();
        let c = self.region.calls.list[k].clone();
        let Some(car) = self.fleet_index(&c.truck) else {
            return true;
        };
        let v = &self.region.fleet.cars[car];
        if v.wreck || v.hidden {
            return true;
        }
        if c.man.as_ref().is_some_and(|m| m.act == "down") {
            // Nobody to drive it: it stands there while anybody looks; then
            // another driver has come, and the machine is mended with him.
            let at = self.region.fleet.cars[car].pos;
            if (self.region.person.eyes).is_some_and(|e| dist(e, at) < 320.0) {
                return false;
            }
            self.calls_whole(car, "сменный водитель и починка");
            self.net_truck_stop(&c.truck, false);
            return true;
        }
        if let Some(limps) = c.leaves {
            // He is at his door again.
            let there = c.man.as_ref().is_none_or(|m| m.path.is_empty());
            if there {
                self.net_truck_stop(&c.truck, false);
                if limps {
                    self.region.calls.limps.insert(c.truck.clone());
                    self.calls_slow(car, d.limp);
                }
            }
            return there;
        }
        let still = v.v.abs() < 0.2;
        if c.man.is_none() && still {
            let there = self.fleet_at(car).0;
            self.region.calls.list[k].at = there;
            self.region.calls.list[k].ways = self.calls_ways(there);
            let at = walk::door(self, car);
            let mut m = Man {
                at,
                act: "stand".into(),
                hp: 60,
                ..Man::default()
            };
            // Before the nose, off the lane: he sees who comes.
            let half = self.fleet_def(car).map_or(4.0, |d| d.len * 0.5);
            let out = self.region.fleet.cars[car].to_system([-0.7, 0.0, -half - 1.6]);
            m.path = walk::round(self, at, self.region.geo.xz(out));
            walk::feet(self, &mut m);
            self.region.calls.list[k].man = Some(m);
        }
        let health = self.region.fleet.cars[car].part(&c.part);
        let from = self.region.forge.data.repair.from;
        let gives = self.fleet_gives(car, &c.part) > 0.0;
        if health >= from && gives {
            self.calls_mended(k, car);
            return false;
        }
        if c.pulled && health >= from {
            // He puts it back himself when nobody stands at it any more.
            if self.t - c.t > d.back_s && !self.fleet_hands_at(car, &c.part) {
                self.fleet_restore(car, &c.part);
                self.calls_say(k, "restored");
                self.calls_go(k, car, false);
            }
            return false;
        }
        let taped = self.calls_how(&c).is_some_and(|h| h == "patch");
        if taped {
            self.calls_taped(k, car);
            return false;
        }
        let aid = self.region.aid.job.car == c.truck && self.aid_busy();
        match c.status.as_str() {
            "taken" if self.t > c.until => {
                self.region.calls.list[k].status = "open".into();
                self.law_rep(&d.org, d.pay.rep_drop, "«Вол» не дождался");
                self.message(&d.who, "Не дождался вас. Зову техпомощь.", "");
            }
            "open" if self.t - c.t > d.self_s => {
                // Nobody came at all: a tape by his own hands.
                self.calls_say(k, "self");
                let to = self.region.forge.data.repair.patch_to;
                let up = (to - health).max(0);
                self.fleet_fix(car, &c.part, up);
                self.calls_go(k, car, true);
            }
            "open" if self.t - c.t > d.wait_s && self.t > c.ask => {
                let from = format!("n:{}", d.payer);
                if self.aid_send(car, &from) {
                    self.region.calls.list[k].status = "garage".into();
                } else {
                    // Busy, or without the spare: asked again a little later.
                    self.region.calls.list[k].ask = self.t + 15.0;
                }
            }
            "garage" if !aid => self.region.calls.list[k].status = "open".into(),
            _ => {}
        }
        false
    }

    /// How this machine was mended last, since it broke.
    fn calls_how(&self, c: &Call) -> Option<String> {
        let id = format!("{}/{}", c.truck, c.part);
        (self.facts.iter().rev())
            .take_while(|f| f.t >= c.t)
            .find(|f| f.kind == "repair_done" && f.data["id"].as_str() == Some(&id))
            .and_then(|f| f.data["how"].as_str().map(str::to_string))
    }

    /// It is well: whoever did it is paid, and it drives on.
    fn calls_mended(&mut self, k: usize, car: usize) {
        let d = self.region.calls.data.clone();
        let c = self.region.calls.list[k].clone();
        let garage = self.region.aid.job.car == c.truck && self.aid_mended();
        if c.pulled {
            self.calls_say(k, "blame");
        } else if !garage && self.calls_how(&c).is_some() {
            if c.blame {
                self.calls_say(k, "blame");
            } else {
                let took = c.status == "taken";
                let (pay, word) = match took || c.status == "garage" {
                    true => (c.pay, "done"),
                    false => (d.pay.helped + c.pay / 2, "helped"),
                };
                self.calls_pay(k, pay, word, d.pay.rep);
            }
        }
        // Another machine may be broken too: then it stands on, one more call.
        self.calls_go(k, car, false);
    }

    fn calls_taped(&mut self, k: usize, car: usize) {
        let d = self.region.calls.data.clone();
        let c = self.region.calls.list[k].clone();
        if c.blame {
            self.calls_say(k, "blame");
        } else {
            self.calls_pay(k, c.pay * d.pay.tape / 100, "tape", d.pay.rep / 3);
        }
        self.calls_go(k, car, true);
    }

    fn calls_pay(&mut self, k: usize, pay: i64, word: &str, rep: i64) {
        let d = self.region.calls.data.clone();
        let c = self.region.calls.list[k].clone();
        let from = format!("n:{}", d.payer);
        let paid = self.pay(&from, "player", pay, "починка на дороге").is_ok();
        self.region.calls.list[k].pay = if paid { pay } else { 0 };
        self.law_rep(&d.org, rep, "«Вол» снова едет");
        self.calls_say(k, word);
        let way = (c.good.clone(), c.units, c.to.clone());
        self.region.calls.thanks.insert(c.truck.clone(), way);
        self.fact(
            "call_paid",
            json!({"call": c.id, "truck": c.truck, "paid": pay, "how": word}),
        );
    }

    /// Back to his door and on.
    fn calls_go(&mut self, k: usize, car: usize, limps: bool) {
        let door = walk::door(self, car);
        let from = self.region.calls.list[k].man.as_ref().map(|m| m.at);
        let path = from.map_or(Vec::new(), |at| walk::round(self, at, door));
        let c = &mut self.region.calls.list[k];
        let (now, road, at) = (self.t, c.road.clone(), c.at);
        let news = self.region.net.events.iter_mut();
        news.filter(|e| e.kind == "broken" && e.road == road)
            .filter(|e| e.at.is_some_and(|p| gap(p, at) < 80.0))
            .for_each(|e| e.until = now);
        c.leaves = Some(limps);
        c.until = 0.0;
        if let Some(m) = c.man.as_mut().filter(|m| m.act != "down") {
            m.path = path;
        }
    }

    /// Everything of a truck is as new, for money of the network.
    fn calls_whole(&mut self, car: usize, why: &str) {
        let of = format!("{}/", self.region.fleet.cars[car].id);
        let ill: Vec<String> = self.region.fleet.cars[car].parts.keys().cloned().collect();
        for part in ill {
            let up = 100 - self.region.fleet.cars[car].part(&part);
            self.fleet_fix(car, &part, up.max(0));
        }
        self.region.forge.repairs.retain(|r| !r.id.starts_with(&of));
        let payer = format!("n:{}", self.region.calls.data.payer);
        let _ = self.pay(&payer, "n:settlement", 40, why);
    }

    /// What is left of its way it goes no quicker than this.
    fn calls_slow(&mut self, car: usize, v: f64) {
        if let Some(g) = self.region.fleet.cars[car].go.as_mut() {
            g.v.iter_mut().for_each(|x| *x = x.min(v));
            g.v_max = g.v_max.min(v);
        }
    }

    /// The driver on his feet.
    fn calls_man(&mut self, k: usize, dt: f64) {
        let Some(mut m) = self.region.calls.list[k].man.take() else {
            return;
        };
        if m.act != "down" {
            let done = walk::go(self, &mut m, self.region.calls.data.walk * dt);
            m.act = if done { "stand" } else { "walk" }.into();
            let eye = self.region.person.eyes.filter(|e| dist(*e, m.pos) < 24.0);
            if done && let Some(e) = eye {
                // He looks at who has come.
                let to = self.region.geo.xz(e);
                m.yaw = (m.at[0] - to[0]).atan2(m.at[1] - to[1]);
            }
        }
        self.region.calls.list[k].man = Some(m);
    }

    // ----- what he says, and what there is to do -----

    /// Where the player stands with a call: a mark that has words and a task.
    fn calls_stands(&self, k: usize) -> &'static str {
        let c = &self.region.calls.list[k];
        let part = self.repair_pos(&c.truck, &c.part);
        let eye = self.region.person.eyes;
        let near = (part.zip(eye)).is_some_and(|(p, e)| dist(p, e) < 40.0);
        let kind = &self.region.diag.data.kit.thing;
        let its = || self.region.person.things.iter().filter(|t| t.kind == *kind);
        let of = format!("{}/", machine_of(&c.part));
        let full = |nests: &[String]| nests.iter().filter(|n| n.starts_with(&of)).count() == 3;
        let fits = |t: &Thing| full(&self.diag_nests(t));
        let lies = |t: &&Thing| {
            let at = self.thing_pos(t).zip(part);
            matches!(t.loc, TLoc::World { .. } | TLoc::On { .. })
                && at.is_some_and(|(a, b)| dist(a, b) < 14.0)
        };
        // What he has with him: in the hand, in the pack, in his vehicle, or
        // by the truck already.
        let rides = self.region.fleet.player.map(|p| p.0);
        let mine = |id: &str| {
            self.fleet_index(id).is_some_and(|i| {
                let v = &self.region.fleet.cars[i];
                Some(i) == rides || ((v.rented || v.owner == "player") && !v.hidden)
            })
        };
        let with = |t: &&Thing| match &t.loc {
            TLoc::Hold { car, .. } => mine(car),
            _ => t.carried() || lies(t),
        };
        // And the case that no hand has taken out of his vehicle yet.
        let fresh = |v: &&super::vehicle::Car| mine(&v.id) && self.cabin_fresh(&v.id).is_some();
        let fresh = self.region.fleet.cars.iter().find(fresh);
        let fresh = fresh.and_then(|v| self.cabin_fresh(&v.id));
        if !near {
            return match (its().any(|t| with(&t)), &fresh) {
                (false, None) => "kit",
                (_, Some(n)) if full(n) => "go",
                _ if its().any(|t| with(&t) && fits(t)) => "go",
                _ => "spares",
            };
        }
        let desk = part.and_then(|p| self.diag_desk(p));
        let touched = |t: &Thing| {
            let r =
                (self.region.forge.repairs.iter()).find(|r| r.car == c.truck && r.part == c.part);
            fits(t) || r.is_some_and(|r| r.units.values().any(|u| u == "new"))
        };
        match desk {
            Some(t) if self.calls_across(c, t) => "far",
            Some(t) if touched(t) => "work",
            Some(_) => "wrong",
            None if its().any(Thing::carried) => "carry",
            None if its().any(|t| lies(&t)) => "far",
            None if fresh.is_some() || its().any(|t| with(&t)) => "case",
            None => "kit",
        }
    }

    /// The case stands at the other side of the truck: the cables may reach
    /// under it, the eyes do not.
    fn calls_across(&self, c: &Call, t: &Thing) -> bool {
        let car = self
            .fleet_index(&c.truck)
            .map(|i| &self.region.fleet.cars[i]);
        let x = |p: Option<V3>| car.zip(p).map_or(0.0, |(v, p)| v.to_local(p)[0]);
        let a = x(self.repair_pos(&c.truck, &c.part));
        let b = x(self.thing_pos(t));
        a.abs() > 0.5 && a * b < 0.0 && b.abs() > 0.8
    }

    /// The step from where the player stands, and where it is.
    fn calls_next(&self, k: usize) -> (String, Option<V3>) {
        let c = &self.region.calls.list[k];
        let mark = self.calls_stands(k);
        let words = self.region.calls.data.todo.get(mark);
        let text = self.calls_fill(k, words.map_or("", String::as_str));
        let shelf = || {
            self.places
                .get("garage")
                .map(|p| p.frame.to_system([-7.1, 1.0, -7.5]))
        };
        let desk = || {
            let t = self.places.terminal("garage", "garage")?;
            Some(self.places.get("garage")?.frame.to_system(t.pos))
        };
        let at = match mark {
            "spares" => shelf(),
            "kit" => desk(),
            _ => self.repair_pos(&c.truck, &c.part),
        };
        (text, at)
    }

    /// Which of his words fits who stands there now.
    fn calls_word(&self, k: usize) -> &'static str {
        let c = &self.region.calls.list[k];
        // Who has the job is waited for, anybody else is a passer-by.
        let greet = if c.status == "taken" { "hello" } else { "wait" };
        if c.pulled {
            return "pulled";
        }
        match self.calls_stands(k) {
            _ if !c.said.contains_key(greet) => greet,
            _ if c.status == "garage" && !c.said.contains_key("garage") => "garage",
            "wrong" => "spares",
            x @ ("carry" | "far" | "work") => x,
            _ => greet,
        }
    }

    /// The driver speaks to who is near, and again to who stands there long.
    fn calls_talk(&mut self, k: usize) {
        let c = &self.region.calls.list[k];
        let Some(m) = c.man.as_ref().filter(|m| m.act != "down") else {
            return;
        };
        let d = &self.region.calls.data;
        let eye = self.region.person.eyes;
        let near = eye.is_some_and(|e| dist(e, m.pos) < d.near) && c.leaves.is_none();
        if !near {
            return;
        }
        let mark = self.calls_word(k);
        let (t, idle) = (self.t, d.idle_s);
        if c.mark != mark {
            let c = &mut self.region.calls.list[k];
            c.mark = mark.into();
            c.since = t;
        }
        let c = &self.region.calls.list[k];
        let quiet = c.said.values().fold(f64::MIN, |a, b| a.max(*b));
        let last = c.said.get(mark).copied();
        let again = if mark == "work" { idle * 2.5 } else { idle };
        if t - quiet > 7.0 && t - c.since > 0.8 && last.is_none_or(|x| t - x > again) {
            self.calls_say(k, mark);
        }
    }

    fn calls_say(&mut self, k: usize, id: &str) {
        let d = &self.region.calls.data;
        let words = d.lines.get(id).cloned().unwrap_or_default();
        let who = d.who.clone();
        let text = self.calls_fill(k, &words);
        let t = self.t;
        let c = &mut self.region.calls.list[k];
        c.said.insert(id.into(), t);
        let pos = c.man.as_ref().map_or([0.0; 3], |m| m.pos);
        let near = (self.region.person.eyes).is_some_and(|e| dist(e, pos) < 60.0);
        let mine = c.status == "taken";
        if near && !text.is_empty() {
            self.message_voice(&who, &text, "");
        } else if mine && !text.is_empty() {
            self.message(&who, &text, "");
        }
    }

    /// The trucks that were helped come to their docks.
    fn calls_facts(&mut self) {
        let from = std::mem::replace(&mut self.region.calls.seen, self.facts.len());
        let trips: Vec<String> = self.facts[from.min(self.facts.len())..]
            .iter()
            .filter(|f| f.kind == "net_trip")
            .filter_map(|f| f.data["truck"].as_str().map(str::to_string))
            .collect();
        let d = self.region.calls.data.clone();
        for id in trips {
            if let Some(w) = self.region.calls.worn.get_mut(&id) {
                *w *= d.dock;
            }
            if let Some((good, n, to)) = self.region.calls.thanks.remove(&id)
                && n > 0
            {
                let good = (self.region.data.goods.get(&good)).map_or("груз", |g| &g.short);
                let text = d.lines["thanks"]
                    .replace("{good}", good)
                    .replace("{n}", &n.to_string())
                    .replace("{to}", &self.calls_short(&to));
                self.message(&d.who, &text, "");
            }
        }
        // Who limps is mended at the dock, for money of the network.
        for id in self.region.calls.limps.clone() {
            let docked = (self.region.net.trucks.iter())
                .find(|t| t.id == id)
                .is_none_or(|t| !matches!(t.phase, Trip::ToLoad | Trip::ToDrop | Trip::ToRest));
            let Some(i) = self.fleet_index(&id) else {
                self.region.calls.limps.remove(&id);
                continue;
            };
            if !docked {
                // Its line is laid anew on the way: into its dock.
                self.calls_slow(i, d.limp);
                continue;
            }
            self.calls_whole(i, "починка в доке после скрутки");
            self.region.calls.limps.remove(&id);
        }
    }

    // ----- the job -----

    pub(crate) fn calls_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "call_take" => self.a_call_take(a),
            "call_drop" => self.a_call_drop(a),
            "call_talk" => self.a_call_talk(a),
            "shelf_buy" => self.a_shelf_buy(a),
            _ => return None,
        })
    }

    /// `call_take {id, wrist?}`: at a board, or on the wristband.
    fn a_call_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let mut place = String::new();
        if a["wrist"].as_bool() != Some(true) {
            place = self.at_terminal_within(p, "jobs", 2.8)?.0;
        }
        let d = self.region.calls.data.clone();
        if let Some(why) = self.law_refuses(&d.org) {
            return Err(why);
        }
        let id = a["id"].as_str().ok_or("нет id")?;
        let ready = a["ready"].as_bool() == Some(true);
        if ready && place != "garage" {
            return Err("вездеход собирают в гараже «Колесо»".into());
        }
        if ready {
            self.calls_can_ready(id)?;
        }
        let g = &mut self.region.calls;
        if g.list.iter().any(|c| c.status == "taken") {
            return Err("сначала закончите тот, что взяли".into());
        }
        let c = (g.list.iter_mut().find(|c| c.id == id)).ok_or("машина уже уехала")?;
        if c.leaves.is_some() {
            return Err("машину уже починили".into());
        }
        if c.pulled {
            return Err("здесь ничего не сломано: верните деталь на место".into());
        }
        if c.status == "garage" {
            return Err("техпомощь уже едет. Почините раньше, и деньги ваши".into());
        }
        c.status = "taken".into();
        c.until = self.t + d.hold_s;
        let (truck, pay) = (c.truck.clone(), c.pay);
        self.fact(
            "call_taken",
            json!({"call": id, "truck": truck, "pay": pay}),
        );
        if ready {
            self.calls_ready(id)?;
        }
        Ok(json!({"call": id, "car": truck, "text": "Взято. Браслет ведёт к машине"}))
    }

    /// `call_talk {id}`: a word with the driver. The job is taken with him as
    /// with a board; who has it hears again what is to be done.
    fn a_call_talk(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["id"].as_str().ok_or("нет id")?;
        let list = &self.region.calls.list;
        let k = (list.iter().position(|c| c.id == id)).ok_or("машина уже уехала")?;
        let m = (list[k].man.as_ref()).filter(|m| m.act != "down" && list[k].leaves.is_none());
        if m.is_none_or(|m| dist(m.pos, p) > 3.6) {
            return Err("водитель далеко".into());
        }
        if list[k].status == "open" {
            let r = self.a_call_take(&json!({"id": id, "wrist": true, "actor_pos": p}))?;
            self.calls_say(k, "hello");
            return Ok(r);
        }
        let word = self.calls_word(k);
        self.calls_say(k, word);
        Ok(json!({"call": id, "word": word}))
    }

    /// What the garage asks for its rover with the case in it and the right
    /// spares in the case: (the rent, the spares), or why not.
    fn calls_ready_price(&self, k: usize) -> Res<(i64, i64)> {
        let c = &self.region.calls.list[k];
        let i = self.fleet_index(READY).ok_or("вездехода нет")?;
        let v = &self.region.fleet.cars[i];
        let home = self.places.get("garage").ok_or("нет гаража")?.frame.origin;
        if v.hidden || v.wreck || self.region.fleet.player.is_some_and(|p| p.0 == i) {
            return Err("вездеход гаража занят".into());
        }
        if dist(v.pos, home) > 90.0 || self.fleet_stuck(i) {
            return Err("вездехода у гаража нет".into());
        }
        let rent = self.fleet_def(i).map_or(0, |d| d.rent);
        let rent = if v.rented {
            0
        } else {
            self.law_fair("settlement", rent)
        };
        let machine = machine_of(&c.part);
        let units = &self.region.forge.data.machines[machine].units;
        let old = self.calls_dock_nests(i);
        let mut spares = 0;
        for (n, u) in units.iter().enumerate().take(3) {
            let key = format!("{machine}/{}", u.id);
            if old.get(n) == Some(&key) {
                continue;
            }
            if self.shelf_have("garage", &key) < 1 {
                return Err(self.shelf_none("garage", &key));
            }
            spares += u.price;
        }
        Ok((rent, spares))
    }

    fn calls_dock_nests(&self, i: usize) -> Vec<String> {
        let id = &self.region.fleet.cars[i].id;
        self.cabin_thing(id, "dock").map_or_else(
            || self.cabin_fresh(id).unwrap_or_default(),
            |t| self.diag_nests(t),
        )
    }

    fn calls_can_ready(&self, id: &str) -> Res<()> {
        let k = self.region.calls.list.iter().position(|c| c.id == id);
        let (rent, spares) = self.calls_ready_price(k.ok_or("машина уже уехала")?)?;
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < rent + spares {
            return Err(format!("не хватает: нужно {} кр", rent + spares));
        }
        Ok(())
    }

    /// The mechanic of the garage lays the spares into the case of the rover and
    /// brings the key: it is ready some seconds later.
    fn calls_ready(&mut self, id: &str) -> Res<()> {
        let k = self.region.calls.list.iter().position(|c| c.id == id);
        let k = k.ok_or("машина уже уехала")?;
        let (rent, spares) = self.calls_ready_price(k)?;
        self.pay_node("settlement", rent + spares, "вездеход и запасные: гараж")?;
        self.region.calls.ready_at = Some((id.into(), self.t + self.region.calls.data.ready_s));
        Ok(())
    }

    fn calls_ready_tick(&mut self) {
        let Some((id, _)) = self.region.calls.ready_at.clone().filter(|x| self.t >= x.1) else {
            return;
        };
        self.region.calls.ready_at = None;
        let list = &self.region.calls.list;
        let (Some(k), Some(i)) = (
            list.iter().position(|c| c.id == id),
            self.fleet_index(READY),
        ) else {
            return;
        };
        let machine = machine_of(&self.region.calls.list[k].part).to_string();
        let old = self.calls_dock_nests(i);
        let kind = self.region.diag.data.kit.thing.clone();
        let there = self.cabin_thing(READY, "dock").map(|t| t.id.clone());
        let kit = there.unwrap_or_else(|| {
            self.region.cabin.given.insert(format!("{READY}/dock"));
            self.cabin_load(READY, "dock", &kind)
        });
        let units: Vec<String> = (self.region.forge.data.machines[&machine].units.iter())
            .take(3)
            .map(|u| format!("{machine}/{}", u.id))
            .collect();
        for (n, key) in units.iter().enumerate() {
            let was = old.get(n).cloned().unwrap_or_default();
            if was != *key && self.shelf_take("garage", key, "продано").is_ok() {
                self.shelf_back("garage", &was);
            }
        }
        self.diag_write(&kit, |m| m["nests"] = json!(units));
        let c = &mut self.region.fleet.cars[i];
        (c.rented, c.locked) = (true, false);
        let d = &self.region.calls.data;
        let (who, words) = (d.ready_who.clone(), d.lines["ready"].clone());
        let text = self.calls_fill(k, &words);
        self.message(&who, &text, "");
        self.fact("call_ready", json!({"call": id, "car": READY, "kit": kit}));
    }

    /// `call_drop {id}`: he is told, and asks the garage.
    fn a_call_drop(&mut self, a: &Value) -> Res<Value> {
        let d = self.region.calls.data.clone();
        let id = a["id"].as_str().ok_or("нет id")?;
        let c = (self.region.calls.list.iter_mut())
            .find(|c| c.id == id && c.status == "taken")
            .ok_or("этот наряд не взят")?;
        c.status = "open".into();
        self.law_rep(&d.org, d.pay.rep_drop, "отказ от наряда");
        Ok(json!({"call": id}))
    }

    /// `shelf_buy {unit?, machine?}`: at the shelf of the garage, with a case
    /// in the hand or beside: one spare of a cell into its nest, or all three
    /// of a machine; what lay there goes onto the shelf and counts for its price.
    fn a_shelf_buy(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (_, at) = self
            .spot("garage", "garage_spares")
            .ok_or("здесь нет полки")?;
        if dist(at, p) > 4.2 {
            return Err("далеко от полки".into());
        }
        let machine = a["machine"].as_str().ok_or("нет machine")?.to_string();
        let kind = self.region.diag.data.kit.thing.clone();
        let near = |t: &&Thing| {
            t.kind == kind && (t.carried() || self.thing_pos(t).is_some_and(|q| dist(q, p) < 4.0))
        };
        let things = &self.region.person.things;
        let kit = (things.iter().filter(near))
            .find(|t| t.carried())
            .or_else(|| things.iter().find(near))
            .cloned()
            .ok_or("не во что положить: принесите диагностический кейс")?;
        let units = (self.region.forge.data.machines.get(&machine))
            .filter(|_| self.region.diag.data.codes.contains_key(&machine))
            .map(|m| m.units.clone())
            .ok_or("таких узлов здесь нет")?;
        let price = |key: &str| {
            let (m, u) = key.split_once('/')?;
            let m = self.region.forge.data.machines.get(m)?;
            m.units.iter().find(|x| x.id == u).map(|u| u.price)
        };
        let was = self.diag_nests(&kit);
        // What has to be changed: (nest, spare, what lay there, to pay).
        let one = a["unit"].as_str();
        let mut plan: Vec<(usize, String, String, i64)> = Vec::new();
        for (i, u) in units.iter().enumerate().take(3) {
            let key = format!("{machine}/{}", u.id);
            let old = was.get(i).cloned().unwrap_or_default();
            if one.is_some_and(|x| x != u.id) || old == key {
                continue;
            }
            if self.shelf_have("garage", &key) < 1 {
                return Err(self.shelf_none("garage", &key));
            }
            let cost = (u.price - price(&old).unwrap_or(0)).max(0);
            plan.push((i, key, old, cost));
        }
        if plan.is_empty() {
            return Err("такие запасные уже в кейсе".into());
        }
        let paid: i64 = plan.iter().map(|x| x.3).sum();
        if paid > 0 {
            self.pay_node("settlement", paid, "запасные с полки")?;
        }
        for (i, key, old, _) in &plan {
            self.shelf_take("garage", key, "продано")?;
            self.shelf_back("garage", old);
            self.diag_write(&kit.id, |m| {
                if m["nests"].as_array().is_none_or(|n| n.len() < 3) {
                    m["nests"] = json!(was);
                }
                m["nests"][*i] = json!(key);
            });
        }
        let n = plan.len();
        self.fact(
            "shelf_sold",
            json!({"machine": machine, "n": n, "paid": paid}),
        );
        Ok(json!({"paid": paid, "n": n, "kit": kit.id}))
    }

    // ----- he can be hurt as everybody -----

    pub(crate) fn calls_ray(&self, o: V3, d: V3, max: f64) -> Option<(f64, String)> {
        let l = self.region.calls.list.iter();
        l.filter_map(|c| {
            let m = c.man.as_ref().filter(|m| m.act != "down")?;
            let up = self.region.geo.axes(m.at[0], m.at[1]).1;
            let t = super::squads::ray_man(o, d, m.pos, up, 1.8, 0.32, max)?;
            Some((t, format!("road:{}", c.id)))
        })
        .min_by(|a, b| a.0.total_cmp(&b.0))
    }

    pub(crate) fn calls_hit(&mut self, target: &str, dmg: i64, at: V3, by: &str) {
        let id = target.strip_prefix("road:").unwrap_or(target);
        let Some(k) = self.region.calls.list.iter().position(|c| c.id == id) else {
            return;
        };
        let org = self.region.calls.data.org.clone();
        let c = &mut self.region.calls.list[k];
        let Some(m) = c.man.as_mut().filter(|m| m.act != "down") else {
            return;
        };
        m.hp -= dmg;
        let (down, pos, yaw) = (m.hp <= 0, m.pos, m.yaw);
        if down {
            m.act = "down".into();
            m.path.clear();
        }
        c.blame |= by == "player";
        self.fact(
            "driver_hit",
            json!({"call": id, "damage": dmg, "down": down, "by": by}),
        );
        if by == "player" {
            let kind = if down { "murder" } else { "wound" };
            self.law_crime(kind, &org, at, "нападение на водителя");
        }
        if down {
            self.folk_fallen(target, "Водитель «Вола»", "hand", pos, yaw);
        }
    }

    /// Does this driver lie there still?
    pub(crate) fn calls_lies(&self, target: &str) -> bool {
        let id = target.strip_prefix("road:").unwrap_or(target);
        let l = &self.region.calls.list;
        l.iter()
            .any(|c| c.id == id && c.man.as_ref().is_some_and(|m| m.act == "down"))
    }

    // ----- the page -----

    pub(crate) fn calls_json(&self) -> Value {
        let d = &self.region.calls.data;
        let list = &self.region.calls.list;
        // Where it stands, what waits on it, how long, and how far it is. The
        // board has cells for all of that, so its words are shorter.
        let facts = |k: usize| {
            let c = &list[k];
            let mut brief = self.calls_fill(k, "Водитель: {why}. На щитке {code}.");
            if c.units > 0 {
                let have = self.net_stock(&c.to, &c.good).round() as i64;
                brief += &self.calls_fill(k, " В «{to}» такого осталось ");
                brief += &format!("{have}.");
            }
            let ways: BTreeMap<&String, i64> =
                c.ways.iter().map(|(b, m)| (b, m.round() as i64)).collect();
            json!({"road": self.calls_road(k), "brief": brief, "since": c.t, "ways": ways, "ride": d.ride,
                "good": c.good, "units": c.units, "to": c.to})
        };
        // The garage's man is on the way: the board shows it, nobody takes it.
        let busy: Vec<Value> = (0..list.len())
            .filter(|k| list[*k].leaves.is_none() && list[*k].status == "garage")
            .map(|k| {
                let c = &list[k];
                json!({"id": c.id, "boards": d.boards, "org": d.org, "status": "garage",
                    "title": format!("«Вол» встал: {}", self.calls_code(&c.part)),
                    "text": self.calls_fill(k, "{road}. Водитель: {why}. На щитке {code}. Едет ремонтник гаража «Колесо»."),
                    "car": c.truck, "x": c.at[0], "z": c.at[1], "road": facts(k)})
            })
            .collect();
        let jobs: Vec<Value> = (0..list.len())
            .filter(|k| list[*k].offered())
            .map(|k| {
                let c = &list[k];
                let taken = c.status == "taken";
                let (text, at) = self.calls_next(k);
                let have = self.net_stock(&c.to, &c.good).round() as i64;
                let cargo = if c.units > 0 {
                    let words = "Груз: {good} × {n} для «{to}», ";
                    let left = format!("там осталось {have}.");
                    self.calls_fill(k, words) + &left
                } else {
                    "Идёт порожняком.".into()
                };
                let why = self.calls_fill(k, "{road}. Водитель: {why}. На щитке {code}.");
                json!({"id": c.id, "boards": d.boards, "node": d.payer, "org": d.org,
                    "title": format!("«Вол» встал: {}", self.calls_code(&c.part)),
                    "text": format!("{why} {cargo}"), "pay": c.pay, "rep": d.pay.rep,
                    "status": if taken { "taken" } else { "open" }, "kind": "call",
                    "until": taken.then_some(c.until), "car": c.truck, "part": c.part,
                    "machine": machine_of(&c.part), "x": c.at[0], "z": c.at[1], "road": facts(k),
                    "steps": [{"id": "do", "text": text, "now": taken, "live": true, "at": at, "done": false}],
                    "act": {"kind": "call_take", "id": c.id},
                    "ready": self.calls_ready_price(k).ok().map(|(a, b)| a + b),
                    "drop": taken.then(|| json!({"kind": "call_drop", "id": c.id}))})
            })
            .collect();
        let eye = self.region.person.eyes;
        let men: Vec<Value> = (list.iter())
            .filter_map(|c| {
                let m = c.man.as_ref()?;
                (eye.is_some_and(|e| dist(e, m.pos) < 320.0)).then(|| {
                    json!({"id": c.id, "car": c.truck, "pos": m.pos, "yaw": m.yaw, "act": m.act,
                        "status": c.status, "pay": c.pay, "gone": c.leaves.is_some()})
                })
            })
            .collect();
        let men: Vec<Value> = men.into_iter().chain(self.oust_men()).collect();
        json!({"jobs": jobs, "busy": busy, "men": men, "limps": self.region.calls.limps})
    }

    pub(crate) fn calls_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        (scenario == "calls" && STAGES.contains(&stage)).then(|| self.calls_stage(stage))
    }

    /// A loaded truck of the network breaks down on the road next to the
    /// garage; `road`: the player stands by it with the case of his rover, with
    /// the right spares; `wrong`: with those of another machine.
    fn calls_stage(&mut self, stage: &str) -> Res<Value> {
        if !self.region.net.placed {
            let p = self.places.get("garage").ok_or("нет гаража")?.frame.origin;
            self.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
            self.net_tick(0.0);
        }
        for c in std::mem::take(&mut self.region.calls.list) {
            if let Some(i) = self.fleet_index(&c.truck) {
                let up = 100 - self.region.fleet.cars[i].part(&c.part);
                self.fleet_fix(i, &c.part, up.max(0));
            }
            let of = format!("{}/", c.truck);
            self.region.forge.repairs.retain(|r| !r.id.starts_with(&of));
            self.net_truck_stop(&c.truck, false);
        }
        // The garage's rover is there again, not rented, its case in the cab.
        if stage == "board"
            && let Some(i) = self.fleet_index("v_rover1")
        {
            let first = super::vehicle::Fleet::new(&self.region, &self.places, &self.terrain);
            if let Some(c) = first.cars.into_iter().find(|c| c.id == READY) {
                self.region.fleet.cars[i] = c;
            }
            let of = format!("{READY}/");
            self.region.forge.repairs.retain(|r| !r.id.starts_with(&of));
            self.cabin_forget(READY);
        }
        self.region.calls.limps.clear();
        self.region.calls.stands = None;
        self.region.calls.last = Some(self.t);
        // The case of the start before this one is gone.
        let (kind, his) = (&self.region.diag.data.kit.thing, &self.region.aid.kit);
        let old = |t: &Thing| t.kind == *kind && t.id != *his;
        let gone = |t: &Thing| old(t) && (t.carried() || matches!(t.loc, TLoc::World { .. }));
        let ids = self.region.person.things.iter().filter(|t| gone(t));
        let ids: BTreeSet<String> = ids.map(|t| t.id.clone()).collect();
        self.region.person.things.retain(|t| !ids.contains(&t.id));
        // A loaded one near the garage: the roads go on until one comes by.
        let near = |w: &World, t: &super::net::NetTruck| {
            let g = w
                .places
                .get("garage")
                .map(|g| w.region.geo.xz(g.frame.origin));
            let at = w.fleet_at(t.idx).0;
            // Nobody close to it: the player's rover comes to stand behind it.
            let mut cars = w.region.fleet.cars.iter().enumerate();
            let alone =
                cars.all(|(i, c)| i == t.idx || c.hidden || gap(w.fleet_at(i).0, at) > 70.0);
            // And level ground there: on a bank the rover slides away.
            let c = &w.region.fleet.cars[t.idx];
            let high = |x: f64, z: f64| {
                let p = w.region.geo.xz(c.to_system([x, 0.0, z]));
                w.region.geo.height(&w.terrain, p[0], p[1])
            };
            let spots = [(1.0, 13.0), (7.0, 13.0), (1.0, 17.0), (7.0, 17.0)];
            let h = spots.map(|(x, z)| high(x, z));
            let flat = h.iter().fold(f64::MIN, |a, b| a.max(*b))
                - h.iter().fold(f64::MAX, |a, b| a.min(*b))
                < 0.45;
            flat && alone && t.units > 0 && g.is_some_and(|g| gap(at, g) < 2_200.0)
        };
        for _ in 0..1_600 {
            if self.calls_pick().is_some_and(|t| near(self, &t)) {
                break;
            }
            self.t += 0.25;
            self.vehicle_tick(0.25);
            self.net_tick(0.25);
        }
        let t = self.calls_pick().ok_or("ни один грузовик ещё не в пути")?;
        let part = if stage == "board" {
            "battery"
        } else {
            "cooler"
        };
        // It has rolled onto the shoulder already.
        let (at, yaw) = self.fleet_at(t.idx);
        let go = self.region.fleet.cars[t.idx].go.clone();
        let q = [at[0] + yaw.cos() * SHOULDER, at[1] - yaw.sin() * SHOULDER];
        self.fleet_place(t.idx, q[0], q[1], yaw);
        self.region.fleet.cars[t.idx].go = go;
        self.fleet_shoulder(t.idx, SHOULDER);
        if let Some(g) = self.region.fleet.cars[t.idx].go.as_mut() {
            g.aside += SHOULDER;
        }
        let whole = stage == "stands";
        let c = &mut self.region.fleet.cars[t.idx];
        // It has stood there for a while already.
        c.v = 0.0;
        let mut id = String::new();
        if whole {
            self.region.calls.stands = Some((t.id.clone(), self.t + STANDS_S));
        } else {
            c.parts.insert(part.into(), 24);
            let why = (self.region.calls.data.knocks.iter()).find(|k| k.part == part);
            let why = why.map(|k| k.why.clone()).unwrap_or_default();
            self.calls_new(&t, part, &why);
            id = self.region.calls.list[0].id.clone();
        }
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < 120 {
            self.pay("n:settlement", "player", 120 - have, "отладка: на дорогу")?;
        }
        if stage == "board" {
            return Ok(json!({"call": id, "truck": t.id}));
        }
        // The player's own rover behind it, the case in its dock.
        let c = &self.region.fleet.cars[t.idx];
        let (at, yaw) = self.fleet_at(t.idx);
        let back = self.region.geo.xz(c.to_system([0.4, 0.0, 15.0]));
        let name = "Вездеход на выезде";
        for i in 0..self.region.fleet.cars.len() {
            if self.region.fleet.cars[i].name == name {
                self.fleet_hide(i);
            }
        }
        let i = self.fleet_spawn("rover", "civil", "player", back[0], back[1], yaw);
        let v = &mut self.region.fleet.cars[i];
        v.name = name.into();
        (v.rented, v.locked, v.energy) = (true, false, 80.0);
        let car = v.id.clone();
        self.cabin_forget(&car);
        self.region.cabin.given.insert(format!("{car}/dock"));
        let kit = self.cabin_load(&car, "dock", &self.region.diag.data.kit.thing.clone());
        if stage == "wrong" {
            let nests = ["battery/fuse", "battery/contact", "battery/cell"];
            self.diag_write(&kit, |m| m["nests"] = json!(nests));
        }
        if let Some(c) = self.region.calls.list.first_mut() {
            c.status = "taken".into();
            c.until = self.t + self.region.calls.data.hold_s;
        }
        let c = &self.region.fleet.cars[t.idx];
        let xz = self.region.geo.xz(c.to_system([-4.5, 0.0, 9.0]));
        Ok(
            json!({"call": id, "truck": t.id, "car": car, "kit": kit, "xz": xz,
            "look": [at[0], at[1], 1.4]}),
        )
    }

    /// The loaded truck on a road that is nearest to the garage.
    fn calls_pick(&self) -> Option<super::net::NetTruck> {
        let g = self.places.get("garage")?;
        let home = self.region.geo.xz(g.frame.origin);
        (self.net_trucks().into_iter())
            .filter(|t| !t.road.is_empty() && !self.calls_raided(t.idx))
            .min_by(|a, b| {
                let far = |t: &super::net::NetTruck| {
                    // One with a load, wherever it is: somebody waits for it.
                    let empty = if t.units > 0 { 0.0 } else { 1e6 };
                    gap(self.fleet_at(t.idx).0, home) + empty
                };
                far(a).total_cmp(&far(b))
            })
    }
}

#[cfg(test)]
mod tests;
