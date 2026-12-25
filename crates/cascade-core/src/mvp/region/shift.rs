//! Work at machines: the pump of «Ледник» and the sorting line of «Перевал».
//!
//! **The pump** is a small machine of three nodes behind three hatches (a
//! filter cassette, a valve, a coupling) with a mains switch, an inlet valve,
//! a start lever, five gauges and a protection that stops a sick pump after a
//! few seconds. Nothing is scripted: the pump works when every node is in its
//! place and sound and every hatch is shut; the gauges follow from the bad
//! node; the tester's reading comes from the node behind the hatch it touches.
//! The nodes are things (`person`), so the broken one can be carried away and
//! the spare comes from the shelf by hand. It breaks from work done (ADR 0049).
//!
//! **The sorting line** moves real parcels: each takes goods out of the hub's
//! own stock, rides the belt under the scanner, and leaves by one of three
//! belts (the roads) or by hand. What left the right way lies in the outbound
//! ledger until the mail car brings it to the node's stock; nothing appears
//! and nothing is lost ([`Line::held`] counts what is on the way).
//!
//! The numbers and the controls' points are data (`data/mvp-shift.json`).
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist};
use super::super::places::Places;
use super::person::{REACH, TLoc, Thing};
use super::{Region, local3};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

/// The debugger's starts of this part (scenario `story_shift`).
pub const STAGES: &[&str] = &[
    "start",
    "pump_filter",
    "pump_valve",
    "pump_coupling",
    "pump_paid",
    "sorter",
    "sorter_work",
    "sorter_done",
    "sorter_paid",
    "prize",
];

/// The part's data compiled into the core.
pub const SHIFT_JSON: &str = include_str!("../../../data/mvp-shift.json");

// ---------------------------------------------------------------- the data

/// What the tester shows at a node's hatch.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ProbeDef {
    pub name: String,
    pub unit: String,
    pub norm: [f64; 2],
    pub ok: f64,
    pub bad: f64,
}

/// A node of the pump behind its hatch.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct NodePart {
    pub id: String,
    pub hatch: String,
    pub title: String,
    pub name: String,
    pub g: i64,
    /// The five gauges at full speed when this node is bad.
    pub read: [f64; 5],
    pub damage: String,
    pub probe: ProbeDef,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct GaugeDef {
    pub id: String,
    pub name: String,
    pub norm: [f64; 2],
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Controls {
    pub main: V3,
    pub marks: [V3; 3],
    pub lever: V3,
    pub wheel: V3,
    pub bypass: V3,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PumpDef {
    pub place: String,
    pub node: String,
    pub machine: String,
    pub shelf: String,
    pub org: String,
    /// Bar in the pump with the inlet open, and seconds to rise and to fall.
    pub supply: f64,
    pub rise_s: f64,
    pub fall_s: f64,
    pub spin_s: f64,
    pub stop_s: f64,
    /// A sick pump runs this long before the protection stops it.
    pub test_s: f64,
    pub shock: i64,
    pub bypass_hold_s: f64,
    pub bypass_rate: f64,
    pub bypass_life_s: f64,
    /// Seconds of full work until something wears out: from, to.
    pub life_s: [f64; 2],
    pub spare_s: f64,
    pub restart_s: f64,
    pub angle_ok: f64,
    pub mark_wait_s: f64,
    pub tank_s: f64,
    pub pay: i64,
    pub pay_bypass: i64,
    pub rep: i64,
    pub controls: Controls,
    pub gauges: Vec<GaugeDef>,
    pub ok: [f64; 5],
    pub nodes: Vec<NodePart>,
    pub shelf_at: Vec<V3>,
}

/// A belt: where it starts, its way and length, metres in the hub's frame.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct BeltDef {
    pub from: V3,
    pub dir: V3,
    pub len: f64,
    pub to: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PrizeDef {
    pub name: String,
    pub good: String,
    pub milli: i64,
    pub rep: i64,
    pub credits: i64,
    pub fence: i64,
    pub rust: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct LineDef {
    pub place: String,
    pub node: String,
    pub org: String,
    pub norm: i64,
    pub pay: i64,
    pub pay_hand: i64,
    pub clean: i64,
    pub rep: i64,
    pub speed: [f64; 2],
    pub every: [f64; 2],
    pub out_speed: f64,
    pub gap: f64,
    pub scan: f64,
    pub stop: f64,
    /// Where the reader of an outgoing belt stands.
    pub reader: f64,
    pub back_s: f64,
    pub table_s: f64,
    /// How long one lies on the floor before the storekeeper picks it up.
    pub floor_s: f64,
    /// What rode off a belt is back on the table after this, s.
    pub lost_s: f64,
    /// Heavier than this only the belt moves it.
    pub hand_g: i64,
    pub idle_every_s: f64,
    pub belts: BTreeMap<String, BeltDef>,
    pub turn: V3,
    pub console: V3,
    pub table: V3,
    pub hall: [V3; 2],
    pub goods: BTreeMap<String, Vec<String>>,
    pub travel_s: BTreeMap<String, f64>,
    pub odd: Vec<String>,
    pub prize: PrizeDef,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ShiftDef {
    pub pump: PumpDef,
    pub line: LineDef,
}

// ---------------------------------------------------------------- the state

/// A hatch: which bolts are out, and whether the lid is open.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Hatch {
    pub bolts: [bool; 4],
    pub open: bool,
}

/// The tester's last reading.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Reading {
    pub hatch: usize,
    pub value: Option<f64>,
    pub ok: bool,
    pub t: f64,
}

/// A paid job: nothing, `open`, `taken` or `done`.
pub type JobState = String;

#[derive(Clone, Debug, Default)]
pub struct Pump {
    /// The mains switch, the inlet valve and the lever.
    pub main: bool,
    pub valve: bool,
    pub lever: bool,
    /// Runs round the bad node at a part of its power.
    pub bypass: bool,
    pub bypass_s: f64,
    bypass_t: f64,
    /// 0…1 of full speed.
    pub spin: f64,
    /// Bar left in the body.
    pub press: f64,
    pub run_s: f64,
    /// The protection stopped it.
    pub trip: bool,
    pub shock_t: f64,
    /// The gauges' drag hands: the last test run.
    pub peak: Option<[f64; 5]>,
    pub hatches: [Hatch; 3],
    pub reading: Option<Reading>,
    pub mark: Option<(usize, bool)>,
    mark_t: f64,
    pub found: bool,
    /// What the network was told: the line works.
    pub works: bool,
    told: Option<bool>,
    /// Seconds of full work since the last repair, and the life of it.
    pub work: f64,
    pub life: f64,
    pub breaks: u64,
    /// The machine's own tank, 0…1.
    pub tank: f64,
    pub job: JobState,
    job_half: bool,
    spare_t: BTreeMap<usize, f64>,
    idle_t: f64,
}

/// Where a parcel is on the line.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum At {
    #[default]
    In,
    Turn,
    A,
    B,
    C,
    /// Taken into the hands (the thing's id is with the parcel).
    Hands,
    Table,
    /// Went the wrong way and rides back under the floor.
    Back,
}

impl At {
    fn key(self) -> &'static str {
        match self {
            At::In => "in",
            At::Turn => "turn",
            At::A => "a",
            At::B => "b",
            At::C => "c",
            At::Hands => "hands",
            At::Table => "table",
            At::Back => "back",
        }
    }
    fn out(k: &str) -> Option<At> {
        Some(match k {
            "a" => At::A,
            "b" => At::B,
            "c" => At::C,
            _ => return None,
        })
    }
}

/// A parcel of the line.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Parcel {
    pub id: u64,
    pub to: String,
    pub good: String,
    pub milli: i64,
    /// What the label says and what the scales say, grams.
    pub label_g: i64,
    pub g: i64,
    /// `ok`, `torn`, `mass` or `leak`.
    pub kind: String,
    pub at: At,
    /// Metres along the belt, or seconds in `Back` and on the table.
    pub s: f64,
    pub dest: Option<At>,
    /// It came back after a mistake.
    pub back: bool,
    /// The scanner has read it.
    pub scanned: bool,
    pub verdict: Option<bool>,
    pub by_hand: bool,
    /// A parcel of the shift counts; the idle line's does not.
    pub counts: bool,
    pub thing: Option<String>,
}

/// Goods that left the hub and are on the road.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Sent {
    pub to: String,
    pub good: String,
    pub milli: i64,
    pub due: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Line {
    /// `free`, `taken`, `work` or `done`.
    pub stage: String,
    pub parcels: Vec<Parcel>,
    pub next: u64,
    pub runs: u64,
    pub ok: i64,
    pub bad: i64,
    pub hand: i64,
    /// Parcels made in this shift.
    pub made: i64,
    spawn_in: f64,
    pub started: f64,
    pub ended: f64,
    pub sent: Vec<Sent>,
    /// The last verdict: (parcel, right, seconds).
    pub last: Option<(u64, bool, f64, String)>,
    /// The parcel without a label.
    pub prize: Option<String>,
    pub prize_end: String,
    stolen: Vec<String>,
    /// The parcel taken off the scales: the line waits for it.
    kept: Option<u64>,
    /// Other things on the running belts, and how they go (the hub's frame, m/s).
    rides: Vec<(String, V3)>,
    /// What rode off the end of a belt, and when it comes to the table.
    away: Vec<(String, f64)>,
    /// A person stands in the scanner's gate: the line stands too.
    halt: bool,
    halt_t: f64,
}

impl Line {
    /// Thousandths of units by good that are neither in a stock nor gone: on
    /// the belts, in hands, on the table, on the road.
    pub fn held(&self) -> BTreeMap<String, i64> {
        let mut m: BTreeMap<String, i64> = BTreeMap::new();
        for p in &self.parcels {
            *m.entry(p.good.clone()).or_default() += p.milli;
        }
        for s in &self.sent {
            *m.entry(s.good.clone()).or_default() += s.milli;
        }
        m
    }
}

#[derive(Clone, Debug, Default)]
pub struct Shift {
    pub d: ShiftDef,
    pub seed: u64,
    pub pump: Pump,
    pub line: Line,
    ready: bool,
}

impl Shift {
    pub fn new(seed: u64, _r: &Region, _places: &Places) -> Shift {
        Shift {
            d: serde_json::from_str(SHIFT_JSON).expect("data/mvp-shift.json parses"),
            seed,
            ..Shift::default()
        }
    }
}

/// The part's own data for the page (`region().shift`).
pub fn fixed() -> Value {
    serde_json::from_str(SHIFT_JSON).unwrap_or(Value::Null)
}

/// A number from two others (splitmix64): the part's own dice.
fn dice(a: u64, b: u64) -> u64 {
    let mut z = a
        .wrapping_add(0x9e37_79b9_7f4a_7c15)
        .wrapping_add(b.wrapping_mul(0xbf58_476d_1ce4_e5b9));
    z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    z ^ (z >> 31)
}

fn lerp(a: f64, b: f64, k: f64) -> f64 {
    a + (b - a) * k
}

fn inside(v: f64, norm: [f64; 2]) -> bool {
    v >= norm[0] - 1e-9 && v <= norm[1] + 1e-9
}

impl World {
    // ------------------------------------------------------------ the pump

    /// The first tick: the nodes stand in their hatches, the spares lie on the
    /// shelf under their names, one node is bad.
    fn shift_begin(&mut self) {
        self.region.shift.ready = true;
        let d = self.region.shift.d.pump.clone();
        if self.spot(&d.place, &d.shelf).is_none() {
            return;
        }
        let bad = (dice(self.region.shift.seed, 7) % 3) as usize;
        self.pump_reset(Some(bad));
        self.prize_find();
        self.region.shift.line.stage = "free".into();
    }

    /// Put the pump into a known state: closed, sound but for one node.
    fn pump_reset(&mut self, bad: Option<usize>) {
        let d = self.region.shift.d.pump.clone();
        let life = self.pump_life(self.region.shift.pump.breaks);
        self.region.shift.pump = Pump {
            valve: true,
            press: d.supply,
            main: true,
            trip: true,
            shock_t: -1e9,
            mark_t: -1e9,
            bypass_t: -1e9,
            tank: 0.08,
            life,
            breaks: self.region.shift.pump.breaks,
            ..Pump::default()
        };
        for (i, n) in d.nodes.iter().enumerate() {
            for t in self.things_at_spot(&d.place, &n.hatch) {
                self.thing_gone(&t.id, "разобрано");
            }
            self.pump_node(
                i,
                bad == Some(i),
                TLoc::Spot {
                    place: d.place.clone(),
                    id: n.hatch.clone(),
                },
            );
        }
        self.pump_shelf_set();
        self.pump_tell(false);
    }

    /// A start of the debugger that needs water: the pump whole, at its speed.
    pub(crate) fn pump_sound(&mut self) {
        if !self.region.shift.ready {
            self.shift_begin();
        }
        self.pump_reset(None);
        let p = &mut self.region.shift.pump;
        (p.trip, p.lever, p.spin, p.works) = (false, true, 1.0, true);
        self.pump_tell(true);
    }

    fn pump_life(&self, k: u64) -> f64 {
        let l = self.region.shift.d.pump.life_s;
        let u = (dice(self.region.shift.seed, 100 + k) % 1000) as f64 / 1000.0;
        lerp(l[0], l[1], u)
    }

    /// Make a node of the pump, sound or bad.
    fn pump_node(&mut self, i: usize, bad: bool, loc: TLoc) -> String {
        let n = self.region.shift.d.pump.nodes[i].clone();
        self.thing_make(
            "part",
            json!({"name": n.name, "g": n.g, "module": {"pump": n.id, "bad": bad}}),
            loc,
        )
    }

    /// Which node of the pump a thing is, and whether it is bad.
    fn pump_kind(&self, t: &Thing) -> Option<(usize, bool)> {
        let m = t.module.as_ref()?;
        let k = m["pump"].as_str()?;
        let i = self
            .region
            .shift
            .d
            .pump
            .nodes
            .iter()
            .position(|n| n.id == k)?;
        Some((i, m["bad"].as_bool().unwrap_or(false)))
    }

    /// The node that stands behind a hatch.
    fn pump_in(&self, hatch: usize) -> Option<(Thing, bool)> {
        let d = &self.region.shift.d.pump;
        self.things_at_spot(&d.place, &d.nodes[hatch].hatch)
            .into_iter()
            .find_map(|t| self.pump_kind(&t).map(|(_, bad)| (t.clone(), bad)))
    }

    /// The first node that is bad (or missing).
    pub(crate) fn pump_bad(&self) -> Option<usize> {
        (0..3).find(|i| self.pump_in(*i).is_none_or(|n| n.1))
    }

    /// The spares, the wrench and the tester on the shelf, each at its place:
    /// the nameless parts of the place's data get their names here.
    fn pump_shelf_set(&mut self) {
        let d = self.region.shift.d.pump.clone();
        let Some((_, at)) = self.spot(&d.place, &d.shelf) else {
            return;
        };
        let near: Vec<Thing> = self
            .region
            .person
            .things
            .iter()
            .filter(|t| matches!(&t.loc, TLoc::World { pos, .. } if dist(*pos, at) < 2.6))
            .cloned()
            .collect();
        // The nameless parts go: the named ones take their places.
        for t in near.iter().filter(|t| t.kind == "part") {
            self.thing_gone(&t.id, "в ячейку");
        }
        for i in 0..3 {
            let have = self.region.person.things.iter().any(|t| {
                self.pump_kind(t) == Some((i, false)) && !matches!(t.loc, TLoc::Spot { .. })
            });
            if !have {
                let loc = self.pump_shelf_loc(i);
                self.pump_node(i, false, loc);
            }
        }
        for (k, kind) in [(3, "wrench"), (4, "tester")] {
            let loc = self.pump_shelf_loc(k);
            match near.iter().find(|t| t.kind == kind) {
                Some(t) => self.thing_move(&t.id.clone(), loc),
                None => {
                    let have = self
                        .region
                        .person
                        .things
                        .iter()
                        .any(|t| t.kind == kind && t.carried());
                    if !have {
                        self.thing_make(kind, json!({}), loc);
                    }
                }
            }
        }
    }

    fn pump_shelf_loc(&self, i: usize) -> TLoc {
        let d = &self.region.shift.d.pump;
        let l = d.shelf_at.get(i).copied().unwrap_or_default();
        let (pos, yaw) = self.places.get(&d.place).map_or((l, 0.0), |p| {
            (p.frame.to_system(l), -std::f64::consts::FRAC_PI_2)
        });
        TLoc::World { pos, yaw }
    }

    /// The shift's own fitter has the pump in hand (life.rs): the job is off
    /// the board.
    pub(crate) fn pump_job_closed(&mut self) {
        let p = &mut self.region.shift.pump;
        if p.job == "open" {
            p.job = String::new();
        }
    }

    /// One move of the fitter, the same moves as the player's: mains off, the
    /// lid, the bad node out, a sound one in, the lid, mains on, the lever.
    pub(crate) fn pump_crew_step(&mut self, life_k: f64) {
        let d = self.region.shift.d.pump.clone();
        let Some(i) = self.pump_bad() else {
            let life = self.pump_life(self.region.shift.pump.breaks) * life_k.max(1.0);
            let p = &mut self.region.shift.pump;
            p.main = true;
            p.valve = true;
            p.bypass = false;
            p.trip = false;
            // Mended as it should be, whoever pulls the lever: the operator
            // may be quicker (`pump_care`).
            p.work = 0.0;
            p.life = life;
            if let Some(h) = p.hatches.iter_mut().find(|h| h.open) {
                *h = Hatch::default();
                self.fact("pump_crew", json!({"place": d.place, "life": life.round()}));
            } else if p.press > 2.0 && !p.lever {
                p.lever = true;
            }
            return;
        };
        let p = &mut self.region.shift.pump;
        if !p.hatches[i].open {
            p.main = false;
            p.valve = false;
            p.lever = false;
            if p.press < 0.2 {
                p.hatches[i].bolts = [true; 4];
                p.hatches[i].open = true;
                self.fact(
                    "pump_lid",
                    json!({"node": d.nodes[i].id, "open": true, "by": "crew"}),
                );
            }
            return;
        }
        if let Some((t, _)) = self.pump_in(i) {
            self.thing_gone(&t.id, "в ремонт");
            return;
        }
        // The sound one off the shelf; without one `pump_care` brings it.
        let at = self.spot(&d.place, &d.shelf).map(|s| s.1);
        let spare = (self.region.person.things.iter())
            .find(|x| {
                self.pump_kind(x) == Some((i, false))
                    && matches!((&x.loc, at), (TLoc::World { pos, .. }, Some(s)) if dist(s, *pos) < 60.0)
            })
            .map(|x| x.id.clone());
        if let Some(id) = spare {
            let to = TLoc::Spot {
                place: d.place.clone(),
                id: d.nodes[i].hatch.clone(),
            };
            self.thing_move(&id, to);
        }
    }

    /// Tell the network whether the line «Насос и очистка» has its machine.
    fn pump_tell(&mut self, ok: bool) {
        if self.region.shift.pump.told == Some(ok) {
            return;
        }
        self.region.shift.pump.told = Some(ok);
        let (node, machine) = {
            let d = &self.region.shift.d.pump;
            (d.node.clone(), d.machine.clone())
        };
        self.net_machine(&node, &machine, ok);
    }

    /// The five gauges now.
    fn pump_gauges(&self) -> [f64; 5] {
        let d = &self.region.shift.d.pump;
        let p = &self.region.shift.pump;
        let still = [
            p.press,
            p.press,
            if p.lever { 100.0 } else { 0.0 },
            0.0,
            0.0,
        ];
        let full = match self.pump_bad() {
            Some(i) if !p.bypass => d.nodes[i].read,
            Some(_) => [3.0, 2.0, 40.0, 3.1, 4.2],
            None => d.ok,
        };
        let mut v = [0.0; 5];
        for i in 0..5 {
            v[i] = lerp(still[i], full[i], p.spin);
        }
        v
    }

    /// The power of the pump now, 0…1 (the network's line may run by it).
    pub(crate) fn pump_rate(&self) -> f64 {
        let p = &self.region.shift.pump;
        if !p.works {
            0.0
        } else if p.bypass {
            self.region.shift.d.pump.bypass_rate
        } else {
            1.0
        }
    }

    fn pump_tick(&mut self, dt: f64) {
        let d = self.region.shift.d.pump.clone();
        if d.nodes.len() < 3 || self.region.shift.pump.told.is_none() {
            return;
        }
        let bad = self.pump_bad();
        let shut = self.region.shift.pump.hatches.iter().all(|h| !h.open);
        let t = self.t;
        let p = &mut self.region.shift.pump;
        // The pressure left in the body.
        let (to, rate) = if p.valve {
            (d.supply, d.supply / d.rise_s)
        } else {
            (0.0, d.supply / d.fall_s)
        };
        p.press += (to - p.press).clamp(-rate * dt, rate * dt);
        // The rotor.
        if p.lever && !(p.main && p.valve && shut) {
            p.lever = false;
        }
        if p.lever {
            p.spin = (p.spin + dt / d.spin_s).min(1.0);
            p.run_s += dt;
        } else {
            p.spin = (p.spin - dt / d.stop_s).max(0.0);
            p.run_s = 0.0;
        }
        let sick = bad.is_some() && !p.bypass;
        let tripped = p.lever && sick && p.run_s >= d.test_s;
        let works = p.lever && !sick && p.spin >= 0.95;
        let rate = if p.bypass { d.bypass_rate } else { 1.0 };
        p.tank = if works || (p.lever && !sick) {
            (p.tank + dt * p.spin * rate / d.tank_s).min(1.0)
        } else {
            (p.tank - dt / 240.0).max(0.08)
        };
        let began = works && !p.works;
        let ended = !works && p.works;
        p.works = works;
        if tripped {
            let g = self.pump_gauges();
            let p = &mut self.region.shift.pump;
            p.peak = Some(g);
            p.lever = false;
            p.trip = true;
            self.fact(
                "pump_trip",
                json!({"place": d.place, "gauges": g.map(|v| (v * 100.0).round() / 100.0)}),
            );
        }
        if began {
            self.pump_began();
        }
        if ended {
            self.pump_tell(false);
            self.region.shift.pump.idle_t = t;
            self.fact("pump_stop", json!({"place": d.place}));
        }
        if works {
            if self.region.shift.pump.bypass {
                // The network knows a machine only as working or not: a part of
                // the power is a part of every minute.
                self.pump_tell(t.rem_euclid(DUTY) < DUTY * d.bypass_rate);
            }
            self.pump_wear(dt * rate, &d);
        }
        self.pump_care(&d);
    }

    /// The pump has come to its speed.
    fn pump_began(&mut self) {
        let d = self.region.shift.d.pump.clone();
        let half = self.region.shift.pump.bypass;
        self.pump_tell(true);
        self.fact(
            "pump_runs",
            json!({"place": d.place, "power": self.pump_rate(), "crew": self.region.life.pump_crew}),
        );
        for k in ["pump_found", "pump_fixed", "pump_runs"] {
            self.story_done(k);
        }
        let p = &mut self.region.shift.pump;
        p.trip = false;
        if p.job == "open" || p.job == "taken" {
            p.job = "done".into();
            p.job_half = half;
        }
        let text = if half {
            "Пошла по обводу, вполсилы. Надолго его не хватит, но вода есть."
        } else {
            "Пошла вода. Стрелки в зелёном, бак наливается. Спасибо."
        };
        if !self.region.life.pump_crew {
            self.message("Инга Соль, оператор", text, "water");
        }
    }

    /// Wear comes only from work done (ADR 0049): after its life something
    /// gives way, sooner on the bypass.
    fn pump_wear(&mut self, work: f64, d: &PumpDef) {
        let seed = self.region.shift.seed;
        let p = &mut self.region.shift.pump;
        p.work += work;
        let life = if p.bypass {
            d.bypass_life_s * d.bypass_rate
        } else {
            p.life
        };
        if p.work < life {
            return;
        }
        p.breaks += 1;
        let half = std::mem::take(&mut p.bypass);
        p.bypass_s = 0.0;
        p.work = 0.0;
        p.lever = false;
        p.trip = true;
        p.found = false;
        p.mark = None;
        p.peak = None;
        p.reading = None;
        p.job = "open".into();
        let k = p.breaks;
        self.region.shift.pump.life = self.pump_life(k);
        if !half {
            // One node of the three, by the machine's own dice.
            let i = (dice(seed, 7 + k) % 3) as usize;
            if let Some((t, _)) = self.pump_in(i)
                && let Some(x) = self.region.person.get_mut(&t.id)
            {
                x.module = Some(json!({"pump": d.nodes[i].id, "bad": true}));
            }
        }
        self.fact("pump_broke", json!({"place": d.place, "times": k}));
        let text = if half {
            "Обвод не выдержал, насос снова стоит. За ремонт платим, наряд на доске."
        } else {
            "Насос снова встал. За ремонт платим, наряд на доске."
        };
        self.message("Инга Соль, оператор", text, "");
    }

    /// What the people of the hall do by themselves: the fitter brings a spare
    /// that is needed and gone, the operator starts a sound pump again.
    fn pump_care(&mut self, d: &PumpDef) {
        let t = self.t;
        for i in 0..3 {
            let need = self.pump_in(i).is_none_or(|n| n.1);
            let have = self.region.person.things.iter().any(|x| {
                self.pump_kind(x) == Some((i, false))
                    && match &x.loc {
                        TLoc::World { pos, .. } => self
                            .spot(&d.place, &d.shelf)
                            .is_some_and(|s| dist(s.1, *pos) < 60.0),
                        _ => x.carried(),
                    }
            });
            let due = &mut self.region.shift.pump.spare_t;
            if !need || have {
                due.remove(&i);
                continue;
            }
            let at = *due.entry(i).or_insert(t + d.spare_s);
            if t >= at {
                due.remove(&i);
                let loc = self.pump_shelf_loc(i);
                self.pump_node(i, false, loc);
                let name = d.nodes[i].name.to_lowercase();
                self.message(
                    "Борис Кант, слесарь",
                    &format!("Принёс со склада ещё: {name}. Лежит на полке."),
                    "",
                );
            }
        }
        // Stopped by hand though everything is sound.
        let p = &self.region.shift.pump;
        let sound = !p.lever && !p.works && p.hatches.iter().all(|h| !h.open);
        if sound && p.idle_t > 0.0 && t - p.idle_t > d.restart_s && self.pump_bad().is_none() {
            let p = &mut self.region.shift.pump;
            p.main = true;
            p.valve = true;
            p.trip = false;
            if p.press > 2.0 {
                p.lever = true;
                p.idle_t = 0.0;
            }
        }
    }

    /// Are the eyes within an arm of a point of the pump?
    fn pump_reach(&self, a: &Value, l: V3) -> Res<V3> {
        let p = self.actor_pos(a)?;
        let d = &self.region.shift.d.pump;
        let at = self
            .places
            .get(&d.place)
            .map(|x| x.frame.to_system(l))
            .ok_or("насоса здесь нет")?;
        let m = dist(at, p);
        if m > REACH + 0.2 {
            return Err(format!("далеко: {m:.1} м, нужно {REACH} м"));
        }
        Ok(at)
    }

    /// `shift_pump {do, …}`: one touch of the pump. `main`, `valve`, `lever`,
    /// `mark {node}`, `probe {hatch}`, `bolt {hatch, bolt}`, `lid {hatch}`,
    /// `take {hatch}`, `put {hatch, angle}`, `bypass` (held).
    fn a_pump(&mut self, a: &Value) -> Res<Value> {
        let what = a["do"].as_str().ok_or("нет do")?.to_string();
        let d = self.region.shift.d.pump.clone();
        let c = &d.controls;
        match what.as_str() {
            "main" => {
                self.pump_reach(a, c.main)?;
                let p = &mut self.region.shift.pump;
                p.main = a["on"].as_bool().unwrap_or(!p.main);
                if p.main {
                    p.trip = false;
                } else {
                    p.lever = false;
                }
                let on = p.main;
                self.fact("pump_main", json!({"on": on}));
                Ok(json!({"on": on}))
            }
            "valve" => {
                self.pump_reach(a, c.wheel)?;
                let p = &mut self.region.shift.pump;
                if p.hatches.iter().any(|h| h.open) && !p.valve {
                    return Err("люк открыт: вода пойдёт на пол, сначала закройте".into());
                }
                p.valve = a["open"].as_bool().unwrap_or(!p.valve);
                let open = p.valve;
                self.fact("pump_valve", json!({"open": open}));
                Ok(json!({"open": open}))
            }
            "lever" => {
                self.pump_reach(a, c.lever)?;
                self.pump_lever(&d)
            }
            "mark" => self.pump_mark(a, &d),
            "probe" => self.pump_probe(a, &d),
            "bolt" => self.pump_bolt(a, &d),
            "lid" => self.pump_lid(a, &d),
            "take" => self.pump_take(a, &d),
            "put" => self.pump_put(a, &d),
            "bypass" => self.pump_bypass(a, &d),
            _ => Err("у насоса такого нет".into()),
        }
    }

    fn pump_lever(&mut self, d: &PumpDef) -> Res<Value> {
        let missing = (0..3).find(|i| self.pump_in(*i).is_none());
        let p = &mut self.region.shift.pump;
        if p.lever {
            p.lever = false;
            self.fact("pump_lever", json!({"on": false}));
            return Ok(json!({"on": false}));
        }
        if !p.main {
            return Err("питания нет: включите рубильник слева".into());
        }
        if let Some(i) = p.hatches.iter().position(|h| h.open) {
            return Err(format!(
                "блокировка: открыт люк «{}»",
                d.nodes[i].title.to_lowercase()
            ));
        }
        if let Some(i) = missing {
            return Err(format!(
                "блокировка: пусто за люком «{}»",
                d.nodes[i].title.to_lowercase()
            ));
        }
        if !p.valve || p.press < d.supply * 0.6 {
            return Err("насос без воды не пускают: откройте вентиль подачи".into());
        }
        if p.bypass_s < d.bypass_hold_s {
            p.bypass = false;
        }
        p.lever = true;
        p.trip = false;
        p.run_s = 0.0;
        p.mark = p.mark.filter(|m| m.1);
        self.fact("pump_lever", json!({"on": true}));
        Ok(json!({"on": true}))
    }

    /// The cause marked on the desk after a test run. A wrong one is checked
    /// and refused: it costs the time of the check.
    fn pump_mark(&mut self, a: &Value, d: &PumpDef) -> Res<Value> {
        let k = a["node"].as_str().ok_or("нет node")?;
        let i = d
            .nodes
            .iter()
            .position(|n| n.id == k)
            .ok_or("такого узла нет")?;
        self.pump_reach(a, d.controls.marks[i])?;
        let right = self.pump_bad() == Some(i);
        let t = self.t;
        let p = &mut self.region.shift.pump;
        if p.peak.is_none() {
            return Err("сначала пробный пуск: рычаг справа".into());
        }
        if t - p.mark_t < d.mark_wait_s {
            return Err("идёт проверка линии".into());
        }
        p.mark = Some((i, right));
        p.mark_t = if right { -1e9 } else { t };
        self.fact("pump_mark", json!({"node": k, "right": right}));
        if right {
            self.pump_found(i, "по приборам");
        }
        Ok(json!({"node": k, "right": right}))
    }

    fn pump_found(&mut self, i: usize, how: &str) {
        if self.region.shift.pump.found {
            return;
        }
        self.region.shift.pump.found = true;
        let n = &self.region.shift.d.pump.nodes[i];
        let v = json!({"node": n.id, "what": n.damage, "how": how});
        self.fact("pump_found", v);
        self.story_done("pump_found");
    }

    fn pump_hatch(&self, a: &Value, d: &PumpDef) -> Res<(usize, V3)> {
        let h = a["hatch"].as_u64().ok_or("нет hatch")? as usize;
        let n = d.nodes.get(h).ok_or("такого люка нет")?;
        let (s, _) = self.spot(&d.place, &n.hatch).ok_or("такого люка нет")?;
        let l = local3(&s["pos"]).ok_or("такого люка нет")?;
        let at = self.pump_reach(a, l)?;
        Ok((h, at))
    }

    /// The tester at a hatch's socket: a number of the node behind it.
    fn pump_probe(&mut self, a: &Value, d: &PumpDef) -> Res<Value> {
        let (h, _) = self.pump_hatch(a, d)?;
        if !self.thing_in_hand().is_some_and(|t| t.kind == "tester") {
            return Err("нужен тестер: он лежит на полке с запчастями".into());
        }
        let node = self.pump_in(h);
        let n = &d.nodes[h];
        let value = node
            .as_ref()
            .map(|x| if x.1 { n.probe.bad } else { n.probe.ok });
        let ok = value.is_some_and(|v| inside(v, n.probe.norm));
        let r = Reading {
            hatch: h,
            value,
            ok,
            t: self.t,
        };
        self.region.shift.pump.reading = Some(r);
        self.fact(
            "pump_probe",
            json!({"node": n.id, "value": value, "ok": ok}),
        );
        Ok(
            json!({"node": n.id, "name": n.probe.name, "value": value, "unit": n.probe.unit,
            "norm": n.probe.norm, "fits": ok}),
        )
    }

    /// One bolt with the wrench. Under voltage it bites, under pressure it
    /// does not give.
    fn pump_bolt(&mut self, a: &Value, d: &PumpDef) -> Res<Value> {
        let (h, at) = self.pump_hatch(a, d)?;
        let b = a["bolt"].as_u64().ok_or("нет bolt")? as usize;
        if b > 3 {
            return Err("болтов четыре".into());
        }
        if !self.thing_in_hand().is_some_and(|t| t.kind == "wrench") {
            return Err("нужен силовой ключ: он лежит на полке с запчастями".into());
        }
        let t = self.t;
        let p = &mut self.region.shift.pump;
        if p.main {
            p.main = false;
            p.lever = false;
            p.trip = true;
            p.shock_t = t;
            self.fact("pump_shock", json!({"node": d.nodes[h].id}));
            self.hurt_player("удар током", d.shock, at);
            return Ok(json!({"shock": true, "text": "Питание не снято: защита отключила насос"}));
        }
        if p.press > 0.2 {
            return Err(format!(
                "под давлением {:.1} бар люк не откроют: закройте вентиль подачи",
                p.press
            ));
        }
        if p.hatches[h].bolts[b] {
            return Err("этот болт уже вывернут".into());
        }
        p.hatches[h].bolts[b] = true;
        let left = p.hatches[h].bolts.iter().filter(|x| !**x).count();
        self.fact("pump_bolt", json!({"node": d.nodes[h].id, "left": left}));
        Ok(json!({"left": left}))
    }

    fn pump_lid(&mut self, a: &Value, d: &PumpDef) -> Res<Value> {
        let (h, _) = self.pump_hatch(a, d)?;
        let bad = self.pump_in(h).is_some_and(|n| n.1);
        let p = &mut self.region.shift.pump;
        let x = &mut p.hatches[h];
        if x.open {
            // Shut: the catches snap and the bolts run in by themselves.
            x.open = false;
            x.bolts = [false; 4];
            self.fact("pump_lid", json!({"node": d.nodes[h].id, "open": false}));
            let shut = self.region.shift.pump.hatches.iter().all(|h| !h.open);
            let sound = shut && self.pump_bad().is_none();
            if sound {
                self.region.shift.pump.trip = false;
                self.fact("pump_fixed", json!({"node": d.nodes[h].id}));
                self.story_done("pump_found");
                self.story_done("pump_fixed");
            }
            return Ok(json!({"open": false, "fixed": sound}));
        }
        let left = x.bolts.iter().filter(|b| !**b).count();
        if left > 0 {
            return Err(format!("держат болты: осталось {left}"));
        }
        x.open = true;
        self.fact("pump_lid", json!({"node": d.nodes[h].id, "open": true}));
        if bad {
            self.pump_found(h, "увидели своими глазами");
        }
        Ok(json!({"open": true, "bad": bad}))
    }

    fn pump_take(&mut self, a: &Value, d: &PumpDef) -> Res<Value> {
        let (h, _) = self.pump_hatch(a, d)?;
        if !self.region.shift.pump.hatches[h].open {
            return Err("люк закрыт".into());
        }
        let (t, bad) = self.pump_in(h).ok_or("место пустое")?;
        let r = self.thing_to_hand(&t.id)?;
        self.fact(
            "pump_out",
            json!({"node": d.nodes[h].id, "thing": t.id, "bad": bad}),
        );
        Ok(json!({"thing": t.id, "bad": bad, "away": r["away"]}))
    }

    fn pump_put(&mut self, a: &Value, d: &PumpDef) -> Res<Value> {
        let (h, _) = self.pump_hatch(a, d)?;
        if !self.region.shift.pump.hatches[h].open {
            return Err("люк закрыт".into());
        }
        if self.pump_in(h).is_some() {
            return Err("место занято: сначала снимите старый узел".into());
        }
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        let Some((k, bad)) = self.pump_kind(&t) else {
            return Err("это сюда не подходит".into());
        };
        if k != h {
            return Err(format!(
                "{}: посадочное место другое",
                d.nodes[k].name.to_lowercase()
            ));
        }
        // The key of the seat: the marks meet within a few degrees.
        let off = a["angle"].as_f64().unwrap_or(180.0).rem_euclid(360.0);
        let off = off.min(360.0 - off);
        if off > d.angle_ok {
            return Err("не садится: совместите метки (колесо мыши)".into());
        }
        self.thing_move(
            &t.id,
            TLoc::Spot {
                place: d.place.clone(),
                id: d.nodes[h].hatch.clone(),
            },
        );
        self.fact(
            "pump_in",
            json!({"node": d.nodes[h].id, "thing": t.id, "bad": bad}),
        );
        Ok(json!({"thing": t.id, "bad": bad}))
    }

    /// The emergency bypass is wound open by hand: twenty seconds in all, in
    /// as many pulls as one likes. Then the pump runs at a part of its power.
    fn pump_bypass(&mut self, a: &Value, d: &PumpDef) -> Res<Value> {
        self.pump_reach(a, d.controls.bypass)?;
        if self.pump_bad().is_none() {
            return Err("насос исправен, обвод не нужен".into());
        }
        if self.region.shift.pump.hatches.iter().any(|h| h.open) {
            return Err("закройте люк: вода пойдёт на пол".into());
        }
        let t = self.t;
        let p = &mut self.region.shift.pump;
        if p.bypass {
            return Err("обвод уже открыт".into());
        }
        // The time since the last pull, no more than half a second a call.
        let run = (t - p.bypass_t).clamp(0.05, 0.5);
        p.bypass_t = t;
        p.bypass_s = (p.bypass_s + run).min(d.bypass_hold_s);
        let s = p.bypass_s;
        let open = s >= d.bypass_hold_s - 1e-9;
        if open {
            p.bypass = true;
            p.main = true;
            p.valve = true;
            p.press = p.press.max(d.supply * 0.7);
            p.lever = true;
            p.trip = false;
            p.work = 0.0;
            self.fact("pump_bypass", json!({"power": d.bypass_rate}));
        }
        Ok(json!({"s": s, "of": d.bypass_hold_s, "open": open}))
    }

    /// What the desk's screen tells to do next, in plain words.
    fn pump_next(&self, bad: Option<usize>) -> (&'static str, String) {
        let d = &self.region.shift.d.pump;
        let p = &self.region.shift.pump;
        let opened = p.hatches.iter().position(|h| h.open);
        if p.works {
            return if p.bypass {
                ("run", "Работает по обводу, 40 % мощности".into())
            } else {
                ("run", "Вода идёт в район".into())
            };
        }
        if p.lever {
            return ("spin", "Разгон: следите за стрелками".into());
        }
        if let Some(h) = opened {
            let title = d.nodes[h].title.to_lowercase();
            return match self.pump_in(h) {
                None => ("put", format!("Люк «{title}»: поставить узел с полки")),
                Some((_, true)) => ("take", format!("Люк «{title}»: снять сломанный узел")),
                Some(_) => ("shut", format!("Люк «{title}»: узел исправен, закрыть")),
            };
        }
        if bad.is_none() {
            return if !p.valve {
                ("valve", "Открыть вентиль подачи у насоса".into())
            } else if !p.main {
                ("main", "Включить рубильник".into())
            } else {
                ("start", "Узлы в порядке: рычаг на пуск".into())
            };
        }
        if p.found {
            return if p.main {
                ("off", "Причина найдена: снять питание".into())
            } else if p.valve || p.press > 0.2 {
                ("bleed", "Закрыть вентиль подачи, сбросить давление".into())
            } else {
                ("open", "Открыть люк: силовой ключ, четыре болта".into())
            };
        }
        if p.peak.is_none() {
            if !p.main {
                return ("main", "Включить рубильник для пробного пуска".into());
            }
            if !p.valve {
                return ("valve", "Открыть вентиль подачи у насоса".into());
            }
            return ("test", "Пробный пуск: рычаг справа, 8 секунд".into());
        }
        (
            "find",
            "Сверьте стрелки с таблицей, причину проверьте тестером".into(),
        )
    }

    fn pump_json(&self) -> Value {
        let s = &self.region.shift;
        let (d, p) = (&s.d.pump, &s.pump);
        let g = self.pump_gauges();
        let bad = if d.nodes.len() == 3 {
            self.pump_bad()
        } else {
            None
        };
        let (step, next) = self.pump_next(bad);
        let hatches: Vec<Value> = d
            .nodes
            .iter()
            .enumerate()
            .map(|(i, n)| {
                let node = self.pump_in(i);
                let h = &p.hatches[i];
                // What is behind a closed lid nobody sees.
                let seen = h.open.then(|| {
                    node.as_ref()
                        .map(|(t, bad)| json!({"thing": t.id, "bad": bad}))
                });
                json!({"id": n.id, "bolts": h.bolts, "open": h.open, "node": seen, "empty": node.is_none()})
            })
            .collect();
        let hold = self
            .thing_in_hand()
            .and_then(|t| self.pump_kind(&t).map(|k| (t.id.clone(), k)));
        json!({
            "main": p.main, "valve": p.valve, "lever": p.lever, "spin": p.spin, "press": p.press,
            "works": p.works, "bypass": p.bypass, "bypass_s": p.bypass_s, "power": self.pump_rate(),
            "trip": p.trip, "shock": self.t - p.shock_t < 1.2, "gauges": g, "peak": p.peak,
            "test_left": if p.lever && bad.is_some() && !p.bypass { json!((d.test_s - p.run_s).max(0.0)) } else { Value::Null },
            "hatches": hatches, "tank": p.tank, "found": p.found,
            "mark": p.mark.map(|(i, right)| json!({"node": d.nodes[i].id, "right": right,
                "wait": (d.mark_wait_s - (self.t - p.mark_t)).max(0.0)})),
            "reading": p.reading.as_ref().map(|r| json!({"hatch": r.hatch, "value": r.value, "ok": r.ok, "t": r.t})),
            "hold": hold.map(|(id, (i, bad))| json!({"thing": id, "node": d.nodes[i].id, "bad": bad})),
            "step": step, "next": next, "work": if p.life > 0.0 { p.work / p.life } else { 0.0 },
            "breaks": p.breaks,
        })
    }
}

// -------------------------------------------------------- the sorting line

impl World {
    /// Where a parcel is on the line, metres in the hub's frame (its foot).
    fn parcel_local(&self, p: &Parcel) -> Option<V3> {
        let d = &self.region.shift.d.line;
        let on = |k: &str, s: f64| {
            d.belts.get(k).map(|b| {
                [
                    b.from[0] + b.dir[0] * s,
                    b.from[1],
                    b.from[2] + b.dir[2] * s,
                ]
            })
        };
        match p.at {
            At::In => on("in", p.s),
            At::A => on("a", p.s),
            At::B => on("b", p.s),
            At::C => on("c", p.s),
            At::Turn => {
                let from = on("in", d.stop)?;
                let k = (p.s / TURN_IN).min(1.0);
                let c = [d.turn[0], from[1], lerp(from[2], d.turn[2], k)];
                let k2 = ((p.s - TURN_IN) / TURN_OUT).clamp(0.0, 1.0);
                let to = on(p.dest.unwrap_or(At::B).key(), 0.3)?;
                Some([lerp(c[0], to[0], k2), c[1], lerp(c[2], to[2], k2)])
            }
            At::Table => Some([d.table[0], d.table[1], d.table[2]]),
            At::Hands | At::Back => None,
        }
    }

    /// Which way a parcel must go.
    fn parcel_right(&self, p: &Parcel) -> At {
        if p.kind == "mass" || p.kind == "leak" {
            return At::Table;
        }
        for k in ["a", "b", "c"] {
            let to = &self.region.shift.d.line.belts.get(k).map(|b| &b.to);
            if to.is_some_and(|l| l.contains(&p.to)) {
                return At::out(k).unwrap_or(At::B);
            }
        }
        At::B
    }

    /// How far the shift is, 0…1: the belt's speed grows with it.
    fn line_pace(&self) -> f64 {
        let s = &self.region.shift;
        if s.line.stage != "work" {
            return 0.0;
        }
        (s.line.ok as f64 / s.d.line.norm.max(1) as f64).clamp(0.0, 1.0)
    }

    fn line_speed(&self) -> f64 {
        let v = self.region.shift.d.line.speed;
        lerp(v[0], v[1], self.line_pace())
    }

    /// A new parcel at the head of the belt, out of the hub's own stock.
    fn line_make(&mut self, s: f64, counts: bool) -> bool {
        let d = self.region.shift.d.line.clone();
        let l = &self.region.shift.line;
        let k = l.next;
        let seed = self.region.shift.seed ^ (l.runs << 20);
        let made = l.made;
        let kind = if counts {
            d.odd
                .get(made as usize % d.odd.len().max(1))
                .cloned()
                .unwrap_or_else(|| "ok".into())
        } else {
            "ok".into()
        };
        let to: Vec<&String> = d.goods.keys().collect();
        if to.is_empty() {
            return false;
        }
        // Not the same road twice running: the hand has something to do.
        let dest = to[(dice(seed, k * 5 + 1) % to.len() as u64) as usize].clone();
        let goods = &d.goods[&dest];
        let hand = kind != "ok";
        for j in 0..goods.len() as u64 {
            let good = goods[((dice(seed, k * 5 + 2) + j) % goods.len() as u64) as usize].clone();
            let per = self.region.data.goods.get(&good).map_or(250, |g| g.unit_kg);
            // Grams of goods: a small parcel for the hands, or a heavier crate.
            let u = dice(seed, k * 5 + 3) % 1000;
            let g = if hand {
                5_000 + (u as i64) * 9
            } else if u % 3 == 0 {
                30_000 + (u as i64) * 26
            } else {
                4_000 + (u as i64) * 17
            };
            let g = if counts { g } else { g.min(9_000) };
            let milli = (g / per).max(1);
            // The people of the hub live on the same stock: a tenth stays.
            let cap = self
                .region
                .data
                .node(&d.node)
                .and_then(|n| n.cap.get(&good))
                .copied()
                .unwrap_or(0.0);
            if self.net_stock(&d.node, &good) - milli as f64 / 1000.0 < cap * 0.05 {
                continue;
            }
            if self
                .net_take(
                    &d.node,
                    &good,
                    milli as f64 / 1000.0,
                    "сортировка: на ленту",
                )
                .is_err()
            {
                continue;
            }
            // The box itself weighs a little; the label says the whole.
            let whole = milli * per + 600;
            let more = 2_300 + (dice(seed, k * 5 + 4) % 5_000) as i64;
            let l = &mut self.region.shift.line;
            l.next += 1;
            if counts {
                l.made += 1;
            }
            l.parcels.push(Parcel {
                id: k,
                to: dest,
                good,
                milli,
                label_g: whole,
                g: if kind == "mass" { whole + more } else { whole },
                kind,
                s,
                counts,
                ..Parcel::default()
            });
            return true;
        }
        false
    }

    /// The shift taken as a story (`story_take`) is the same shift.
    fn line_story(&mut self) {
        let s = &self.region.story;
        let taken = s.index("shift").is_some_and(|i| {
            let r = &s.runs[i];
            r.status == "active" && r.keys.contains("take:shift") && !r.keys.contains("shift_start")
        });
        if taken && self.region.shift.line.stage == "free" {
            self.region.shift.line.stage = "taken".into();
        }
    }

    fn line_tick(&mut self, dt: f64) {
        if self.region.shift.d.line.belts.len() < 4 {
            return;
        }
        let d = self.region.shift.d.line.clone();
        let work = self.region.shift.line.stage == "work";
        // The hall works by itself while somebody is near to see it.
        let near = match (self.region.person.eyes, self.places.get(&d.place)) {
            (Some(e), Some(p)) => dist(p.frame.to_system(d.console), e) < 260.0,
            _ => false,
        };
        self.line_sent();
        self.line_brings(&d);
        if !near {
            self.region.shift.line.rides.clear();
            return;
        }
        if self.line_halt(&d) {
            self.region.shift.line.rides.clear();
            return;
        }
        let v = self.line_speed();
        self.line_spawn(dt, work, &d);
        self.line_loose(dt, &d);
        self.line_move(dt, v, work, &d);
        self.line_rides(dt, v, &d);
        self.line_judge(dt, &d);
        self.line_guard(&d);
        // The norm is done: the last ones leave by the line's own hand.
        if work && self.region.shift.line.ok >= d.norm {
            let t = self.t;
            let l = &mut self.region.shift.line;
            l.stage = "done".into();
            l.ended = t;
            for p in l.parcels.iter_mut() {
                p.counts = false;
            }
            let (ok, bad) = (l.ok, l.bad);
            self.fact("shift_done", json!({"ok": ok, "bad": bad}));
            self.story_done("shift_done");
            self.message(
                "Гай Мерц, старший",
                "Норма сделана. Расчёт на доске нарядов в проходной.",
                "shift",
            );
        }
    }

    /// Whoever rides the rollers into the scanner's gate stops the line, as
    /// the light curtain of a real conveyor does, until they step off.
    fn line_halt(&mut self, d: &LineDef) -> bool {
        let at = match (self.region.person.eyes, self.places.get(&d.place)) {
            (Some(e), Some(p)) if self.region.person.mode == 0 => p.frame.to_local(e),
            _ => [0.0, -9.0, 0.0],
        };
        let z = d.belts["in"].from[2] - d.scan;
        // The eyes of somebody who stands on the belt, not beside it.
        let halt = (1.75..4.0).contains(&at[1])
            && (at[0] - d.turn[0]).abs() < 0.75
            && (at[2] - z).abs() < 0.55;
        let t = self.t;
        let l = &mut self.region.shift.line;
        let began = halt && !l.halt;
        l.halt = halt;
        if began {
            let say = t - l.halt_t > 40.0 || l.halt_t <= 0.0;
            l.halt_t = t;
            self.fact("shift_halt", json!({"place": d.place}));
            if say {
                self.message(
                    "Гай Мерц, старший",
                    "Сканер вас не узнал, линия встала. Слезайте с ленты, вы не посылка.",
                    "",
                );
            }
        }
        halt
    }

    fn line_spawn(&mut self, dt: f64, work: bool, d: &LineDef) {
        let every = if work {
            lerp(d.every[0], d.every[1], self.line_pace())
        } else {
            d.idle_every_s
        };
        let l = &mut self.region.shift.line;
        l.spawn_in -= dt;
        let tail = l
            .parcels
            .iter()
            .filter(|p| p.at == At::In)
            .map(|p| p.s)
            .fold(f64::MAX, f64::min);
        if l.spawn_in > 0.0 || tail < d.gap * 1.2 {
            return;
        }
        // Enough on the way for the norm (and what came back rides again).
        if work {
            let way = l
                .parcels
                .iter()
                .filter(|p| p.counts && p.verdict != Some(true))
                .count() as i64;
            if l.ok + way > d.norm {
                l.spawn_in = 1.0;
                return;
            }
        }
        l.spawn_in = every;
        self.line_make(0.0, work);
    }

    /// A parcel let go of by the hands (put with X, thrown): on a belt or on
    /// the table it goes on as if it was put there, on the floor it waits for
    /// a hand, then the storekeeper sets it on the belt again.
    fn line_loose(&mut self, dt: f64, d: &LineDef) {
        let hand = self.thing_in_hand().map(|t| t.id);
        let Some(f) = self.places.get(&d.place).map(|p| p.frame.clone()) else {
            return;
        };
        {
            let l = &mut self.region.shift.line;
            let mine = |id: u64| {
                l.parcels
                    .iter()
                    .any(|p| p.id == id && p.at == At::Hands && p.thing == hand)
            };
            if l.kept.is_some_and(|id| !mine(id)) {
                l.kept = None;
            }
        }
        for i in 0..self.region.shift.line.parcels.len() {
            let p = self.region.shift.line.parcels[i].clone();
            let (At::Hands, Some(id)) = (p.at, p.thing.clone()) else {
                continue;
            };
            let lies = match self.thing(&id).map(|t| t.loc) {
                Some(TLoc::World { pos, .. }) => Some(pos),
                _ => None,
            };
            let lay = if lies.is_some() { p.s + dt } else { 0.0 };
            self.region.shift.line.parcels[i].s = lay;
            let Some(pos) = lies else { continue };
            // One thrown from afar flies first.
            let near = self.region.person.eyes.is_none_or(|e| dist(e, pos) < 2.4);
            if lay < if near { 0.35 } else { 1.5 } {
                continue;
            }
            if let Some((at, s)) = line_under(f.to_local(pos), d) {
                let set = match at {
                    At::In => self.line_squeeze(i, s, d).ok().map(|s| (at, s)),
                    At::Table => Some((at, 0.0)),
                    _ => Some((at, self.line_free(at, s, d))),
                };
                self.line_set(i, &id, set.unwrap_or((At::Back, 0.0)), d);
            } else if lay > d.floor_s {
                self.line_set(i, &id, (At::Back, 0.0), d);
            }
        }
    }

    /// Whatever else lies on a running belt rides with it, a cup or a whole
    /// backpack; behind a parcel that waits at the light it waits too.
    fn line_rides(&mut self, dt: f64, v: f64, d: &LineDef) {
        let Some(f) = self.places.get(&d.place).map(|p| p.frame.clone()) else {
            return;
        };
        let mid = f.to_system(d.turn);
        let l = &self.region.shift.line;
        let row: Vec<f64> = l
            .parcels
            .iter()
            .filter(|p| p.at == At::In)
            .map(|p| p.s)
            .collect();
        let mut rides = Vec::new();
        let mut moved = Vec::new();
        for th in &self.region.person.things {
            let TLoc::World { pos, yaw } = &th.loc else {
                continue;
            };
            if dist(*pos, mid) > 40.0 || l.parcels.iter().any(|p| p.thing.as_ref() == Some(&th.id))
            {
                continue;
            }
            let at = f.to_local(*pos);
            let Some((go, left)) = line_ride(at, v, d) else {
                continue;
            };
            let s = d.belts["in"].from[2] - at[2];
            if s < d.stop + 0.4 && row.iter().any(|q| *q > s && *q - s < 0.65) {
                continue;
            }
            let off = left <= d.out_speed * dt;
            let to = if off {
                [at[0], -6.0, at[2]]
            } else {
                rides.push((th.id.clone(), go));
                [at[0] + go[0] * dt, at[1], at[2] + go[2] * dt]
            };
            let name = if off { th.name.clone() } else { String::new() };
            moved.push((th.id.clone(), f.to_system(to), *yaw, name));
        }
        let t = self.t;
        for (id, pos, yaw, name) in moved {
            if let Some(th) = self.region.person.get_mut(&id) {
                th.loc = TLoc::World { pos, yaw };
            }
            if !name.is_empty() {
                self.region.shift.line.away.push((id.clone(), t + d.lost_s));
                self.fact("shift_lost", json!({"thing": id, "name": name}));
            }
        }
        self.region.shift.line.rides = rides;
    }

    /// What rode away comes back by hand, onto the table of returns.
    fn line_brings(&mut self, d: &LineDef) {
        let t = self.t;
        let l = &mut self.region.shift.line;
        if l.away.iter().all(|x| x.1 > t) {
            return;
        }
        let due: Vec<String> = l
            .away
            .iter()
            .filter(|x| x.1 <= t)
            .map(|x| x.0.clone())
            .collect();
        l.away.retain(|x| x.1 > t);
        let Some(f) = self.places.get(&d.place).map(|p| p.frame.clone()) else {
            return;
        };
        for id in due {
            let Some(th) = self.thing(&id) else {
                continue;
            };
            // Still where the belt left it.
            if !matches!(th.loc, TLoc::World { pos, .. } if f.to_local(pos)[1] < -3.0) {
                continue;
            }
            let n = self
                .region
                .person
                .things
                .iter()
                .filter(|x| matches!(x.loc, TLoc::World { pos, .. } if dist(pos, f.to_system(d.table)) < 1.4))
                .count();
            let at = [
                d.table[0] + 0.95 - 0.42 * (n % 5) as f64,
                d.table[1],
                d.table[2] + 0.4,
            ];
            let pos = f.to_system(at);
            self.thing_move(&id, TLoc::World { pos, yaw: 0.5 });
            self.message(
                "Гай Мерц, старший",
                &format!(
                    "По ленте уехало не наше: {}. Лежит на столе возврата.",
                    th.name.to_lowercase()
                ),
                "shift",
            );
        }
    }

    /// Room for one more on an outgoing belt at `s` or a little before it.
    fn line_free(&self, at: At, s: f64, d: &LineDef) -> f64 {
        let l = &self.region.shift.line;
        let mut s = d.belts.get(at.key()).map_or(s, |b| s.min(len_ok(b, d)));
        while s > 0.3
            && l.parcels
                .iter()
                .any(|p| p.at == at && (p.s - s).abs() < 0.7)
        {
            s -= 0.2;
        }
        s.max(0.3)
    }

    /// Parcel `i` leaves the hands for the line; is it where it belongs?
    fn line_set(&mut self, i: usize, thing: &str, (at, s): (At, f64), d: &LineDef) -> bool {
        self.thing_gone(thing, "на ленту");
        let right = {
            let p = &self.region.shift.line.parcels[i];
            self.parcel_right(p) == at
        };
        let p = &mut self.region.shift.line.parcels[i];
        let id = p.id;
        p.at = at;
        p.s = s;
        p.thing = None;
        p.dest = None;
        p.by_hand = !matches!(at, At::In | At::Back);
        p.verdict = None;
        self.fact("shift_place", json!({"parcel": id, "to": at.key()}));
        if at == At::Table {
            self.line_verdict(i, right, d);
            if !right {
                let t = self.t;
                let l = &mut self.region.shift.line;
                l.bad += 1;
                l.last = Some((id, false, t, "годная посылка: вернётся на ленту".into()));
            }
        }
        right
    }

    /// The belts carry; the first parcel waits at the light for its road.
    fn line_move(&mut self, dt: f64, v: f64, work: bool, d: &LineDef) {
        let rights: BTreeMap<u64, At> = self
            .region
            .shift
            .line
            .parcels
            .iter()
            .map(|p| (p.id, self.parcel_right(p)))
            .collect();
        let l = &mut self.region.shift.line;
        // The scales stay free for the one just taken off them (`line_loose`).
        let kept = l.kept.is_some();
        let mut turn_free = !l.parcels.iter().any(|p| p.at == At::Turn);
        let mut order: Vec<usize> = (0..l.parcels.len())
            .filter(|i| l.parcels[*i].at == At::In)
            .collect();
        order.sort_by(|a, b| l.parcels[*b].s.total_cmp(&l.parcels[*a].s));
        let mut ahead = f64::MAX;
        for i in order {
            let p = &mut l.parcels[i];
            if !p.counts && p.scanned && p.dest.is_none() {
                // The line's own hand: the idle hours, and the last of a shift.
                p.dest = Some(match rights.get(&p.id) {
                    Some(At::Table) | None => At::B,
                    Some(x) => *x,
                });
            }
            let go = p.dest.is_some() && turn_free;
            let stop = if kept && !go { d.stop - d.gap } else { d.stop };
            let lim = (ahead - d.gap).min(if go { d.stop + 1.0 } else { stop });
            if p.s < lim {
                p.s = (p.s + v * dt).min(lim);
            }
            if p.s >= d.scan {
                p.scanned = true;
            }
            ahead = p.s;
            if p.s >= d.stop && go {
                p.at = At::Turn;
                p.s = 0.0;
                turn_free = false;
                ahead = f64::MAX;
            }
        }
        for p in l.parcels.iter_mut() {
            match p.at {
                At::Turn => {
                    let v = if p.s < TURN_IN { v.max(1.6) } else { 2.5 };
                    p.s += v * dt;
                    if p.s >= TURN_IN + TURN_OUT {
                        p.at = p.dest.unwrap_or(At::B);
                        p.s = 0.3;
                    }
                }
                At::A | At::B | At::C => p.s += d.out_speed * dt,
                At::Back | At::Table => p.s += dt,
                _ => {}
            }
        }
        let _ = work;
    }

    /// The readers over the outgoing belts, the ends of the belts, the way back.
    fn line_judge(&mut self, dt: f64, d: &LineDef) {
        let _ = dt;
        let t = self.t;
        let n = self.region.shift.line.parcels.len();
        let mut gone: Vec<u64> = Vec::new();
        for i in 0..n {
            let p = self.region.shift.line.parcels[i].clone();
            match p.at {
                At::A | At::B | At::C => {
                    if p.verdict.is_none() && p.s >= d.reader {
                        let right = self.parcel_right(&p) == p.at;
                        self.line_verdict(i, right || !p.counts, d);
                    }
                    let len = d.belts.get(p.at.key()).map_or(10.0, |b| b.len);
                    if p.s >= len {
                        let p = self.region.shift.line.parcels[i].clone();
                        if p.verdict == Some(true) {
                            let due = t + d.travel_s.get(&p.to).copied().unwrap_or(200.0);
                            self.region.shift.line.sent.push(Sent {
                                to: p.to.clone(),
                                good: p.good.clone(),
                                milli: p.milli,
                                due,
                            });
                            self.fact(
                                "parcel_out",
                                json!({"parcel": p.id, "to": p.to, "good": p.good, "milli": p.milli,
                                    "shift": p.counts}),
                            );
                            gone.push(p.id);
                        } else {
                            // Too late to catch it: a mistake, and it comes back.
                            let l = &mut self.region.shift.line;
                            l.bad += 1;
                            l.last = Some((p.id, false, t, "ушла не туда, вернётся".into()));
                            let x = &mut l.parcels[i];
                            x.at = At::Back;
                            x.s = 0.0;
                            x.back = true;
                            x.dest = None;
                            x.verdict = None;
                            x.scanned = false;
                            self.fact("parcel_wrong", json!({"parcel": p.id, "to": p.to}));
                        }
                    }
                }
                At::Back => {
                    let tail = self
                        .region
                        .shift
                        .line
                        .parcels
                        .iter()
                        .filter(|x| x.at == At::In)
                        .map(|x| x.s)
                        .fold(f64::MAX, f64::min);
                    if p.s >= d.back_s && tail > d.gap * 1.2 {
                        let x = &mut self.region.shift.line.parcels[i];
                        x.at = At::In;
                        x.s = 0.0;
                    }
                }
                At::Table => {
                    if p.verdict == Some(true) && p.s >= d.table_s {
                        // The storekeeper takes it: the goods go back to stock.
                        self.line_home(&p, "возврат на склад");
                        gone.push(p.id);
                    } else if p.verdict == Some(false) && p.s >= 3.0 {
                        let x = &mut self.region.shift.line.parcels[i];
                        x.at = At::Back;
                        x.s = 0.0;
                        x.back = true;
                        x.verdict = None;
                        x.scanned = false;
                        x.dest = None;
                    }
                }
                _ => {}
            }
        }
        self.region
            .shift
            .line
            .parcels
            .retain(|p| !gone.contains(&p.id));
    }

    /// Goods of a parcel back into the hub's stock; what does not fit waits.
    fn line_home(&mut self, p: &Parcel, why: &str) {
        let node = self.region.shift.d.line.node.clone();
        let put = self.net_give(&node, &p.good, p.milli as f64 / 1000.0, why);
        let left = p.milli - (put * 1000.0).round() as i64;
        if left > 0 {
            let due = self.t + 120.0;
            self.region.shift.line.sent.push(Sent {
                to: node,
                good: p.good.clone(),
                milli: left,
                due,
            });
        }
    }

    fn line_verdict(&mut self, i: usize, right: bool, d: &LineDef) {
        let t = self.t;
        let l = &mut self.region.shift.line;
        let p = &mut l.parcels[i];
        p.verdict = Some(right);
        if !p.counts {
            return;
        }
        let id = p.id;
        if right {
            l.ok += 1;
            if p.by_hand {
                l.hand += 1;
            }
            let pay = if p.by_hand { d.pay_hand } else { d.pay };
            l.last = Some((id, true, t, format!("верно, +{pay} кр")));
        } else {
            l.last = Some((id, false, t, "не туда: снимите с ленты".into()));
        }
    }

    /// What is on the road arrives; what does not fit comes home.
    fn line_sent(&mut self) {
        let t = self.t;
        let due: Vec<Sent> = {
            let l = &mut self.region.shift.line;
            let (a, b): (Vec<Sent>, Vec<Sent>) = l.sent.drain(..).partition(|s| s.due <= t);
            l.sent = b;
            a
        };
        let node = self.region.shift.d.line.node.clone();
        for s in due {
            let put = self.net_give(&s.to, &s.good, s.milli as f64 / 1000.0, "посылки");
            let mut left = s.milli - (put * 1000.0).round() as i64;
            if left > 0 && s.to != node {
                let put = self.net_give(&node, &s.good, left as f64 / 1000.0, "посылки назад");
                left -= (put * 1000.0).round() as i64;
            }
            if left > 0 {
                self.region.shift.line.sent.push(Sent {
                    milli: left,
                    due: t + 120.0,
                    ..s
                });
            }
        }
    }

    /// A parcel carried out of the building is a theft.
    fn line_guard(&mut self, d: &LineDef) {
        let Some(t) = self.thing_in_hand() else {
            return;
        };
        if t.kind != "parcel" || self.region.shift.line.stolen.contains(&t.id) {
            return;
        }
        let m = t.module.clone().unwrap_or(Value::Null);
        if m["line"].is_null() && m["prize"].is_null() {
            return;
        }
        let (Some(e), Some(p)) = (self.region.person.eyes, self.places.get(&d.place)) else {
            return;
        };
        let l = p.frame.to_local(e);
        let [a, b] = d.hall;
        if (0..3).all(|k| l[k] >= a[k] && l[k] <= b[k]) {
            return;
        }
        self.region.shift.line.stolen.push(t.id.clone());
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.stolen = true;
        }
        let org = d.org.clone();
        self.law_crime("theft", &org, e, "вынесена посылка с «Перевала»");
    }

    /// The place's own parcel on the table of returns gets its name.
    fn prize_find(&mut self) {
        let d = self.region.shift.d.line.clone();
        let Some((_, at)) = self.spot(&d.place, "hub_wrong") else {
            return;
        };
        let id = self
            .region
            .person
            .things
            .iter()
            .find(|t| {
                t.kind == "parcel"
                    && matches!(&t.loc, TLoc::World { pos, .. } if dist(*pos, at) < 1.6)
            })
            .map(|t| t.id.clone());
        let id = match id {
            Some(i) => i,
            None => {
                let loc = TLoc::World { pos: at, yaw: 0.3 };
                self.thing_make("parcel", json!({}), loc)
            }
        };
        let per = self
            .region
            .data
            .goods
            .get(&d.prize.good)
            .map_or(200, |g| g.unit_kg);
        if let Some(t) = self.region.person.get_mut(&id) {
            t.name = d.prize.name.clone();
            t.empty_g = d.prize.milli * per;
            t.module = Some(json!({"prize": true, "good": d.prize.good, "milli": d.prize.milli}));
        }
        self.region.shift.line.prize = Some(id);
        self.region.shift.line.prize_end = String::new();
    }

    fn line_reach(&self, a: &Value, l: V3, more: f64) -> Res<V3> {
        let p = self.actor_pos(a)?;
        let d = &self.region.shift.d.line;
        let at = self
            .places
            .get(&d.place)
            .map(|x| x.frame.to_system(l))
            .ok_or("ленты здесь нет")?;
        let m = dist(at, p);
        if m > REACH + more {
            return Err(format!("далеко: {m:.1} м, нужно {REACH} м"));
        }
        Ok(at)
    }

    /// `shift_start` at the sorter's console: the belt is yours.
    fn a_shift_start(&mut self, a: &Value) -> Res<Value> {
        let d = self.region.shift.d.line.clone();
        self.line_reach(a, d.console, 0.4)?;
        let t = self.t;
        let l = &mut self.region.shift.line;
        if l.stage == "work" {
            return Err("смена уже идёт".into());
        }
        if l.stage == "done" {
            return Err("смена закрыта: расчёт на доске нарядов".into());
        }
        l.stage = "work".into();
        l.runs += 1;
        l.ok = 0;
        l.bad = 0;
        l.hand = 0;
        l.made = 0;
        l.last = None;
        l.started = t;
        l.spawn_in = d.every[0];
        // The belt is full from the first second: what rode it idle goes on.
        let rest: Vec<Parcel> = l
            .parcels
            .iter()
            .filter(|p| p.at == At::In)
            .cloned()
            .collect();
        l.parcels.retain(|p| p.at != At::In);
        for p in &rest {
            self.line_home(p, "снято с ленты");
        }
        for k in 0..4 {
            self.line_make(16.6 - 4.2 * k as f64, true);
        }
        self.fact("shift_start", json!({"norm": d.norm}));
        self.story_done("shift_start");
        Ok(json!({"norm": d.norm}))
    }

    /// `shift_send {to}`: a button of the console for the first parcel read.
    fn a_shift_send(&mut self, a: &Value) -> Res<Value> {
        let d = self.region.shift.d.line.clone();
        self.line_reach(a, d.console, 0.4)?;
        let to = a["to"].as_str().and_then(At::out).ok_or("нет to")?;
        let l = &mut self.region.shift.line;
        if l.stage != "work" {
            return Err("смена не начата".into());
        }
        let first = l
            .parcels
            .iter_mut()
            .filter(|p| p.at == At::In && p.dest.is_none())
            .max_by(|x, y| x.s.total_cmp(&y.s));
        let p = first.ok_or("на ленте пусто")?;
        if !p.scanned {
            return Err("сканер её ещё не прочитал".into());
        }
        p.dest = Some(to);
        p.by_hand = false;
        let id = p.id;
        self.fact("shift_send", json!({"parcel": id, "to": to.key()}));
        Ok(json!({"parcel": id, "to": to.key()}))
    }

    /// `shift_grab {parcel}`: off the belt into both hands.
    fn a_shift_grab(&mut self, a: &Value) -> Res<Value> {
        let id = a["parcel"].as_u64().ok_or("нет parcel")?;
        let d = self.region.shift.d.line.clone();
        let p = self
            .region
            .shift
            .line
            .parcels
            .iter()
            .find(|p| p.id == id)
            .cloned()
            .ok_or("такой посылки на ленте нет")?;
        let l = self.parcel_local(&p).ok_or("её здесь нет")?;
        self.line_reach(a, [l[0], l[1] + 0.2, l[2]], 0.3)?;
        if self.region.shift.line.stage != "work" {
            return Err("линия работает сама: чтобы брать, встаньте на смену".into());
        }
        if p.at == At::Turn {
            return Err("её уже ведёт стрелка".into());
        }
        if p.verdict == Some(true) {
            return Err("эта ушла верно".into());
        }
        if p.g > d.hand_g {
            return Err(format!(
                "тяжёлая, {} кг: такую двигает только лента",
                p.g / 1000
            ));
        }
        if let Some(h) = self.thing_in_hand()
            && self.stow_place(&h).is_none()
        {
            return Err("руки заняты: положите то, что несёте (X)".into());
        }
        let name = self.parcel_name(&p);
        let t = self.thing_make(
            "parcel",
            json!({"name": name, "g": p.g, "module": {"line": p.id, "to": p.to, "kind": p.kind}}),
            TLoc::Gone,
        );
        if let Err(e) = self.thing_to_hand(&t) {
            self.thing_gone(&t, "назад на ленту");
            return Err(e);
        }
        let l = &mut self.region.shift.line;
        if let Some(x) = l.parcels.iter_mut().find(|x| x.id == id) {
            if x.at == At::In && x.s > d.stop - 0.5 {
                l.kept = Some(id);
            }
            x.at = At::Hands;
            x.s = 0.0;
            x.dest = None;
            x.verdict = None;
            x.by_hand = true;
            x.scanned = true;
            x.thing = Some(t.clone());
        }
        self.fact("shift_grab", json!({"parcel": id, "thing": t}));
        Ok(json!({"parcel": id, "thing": t, "to": p.to, "right": self.parcel_right(&p).key()}))
    }

    fn parcel_name(&self, p: &Parcel) -> String {
        let node = self
            .region
            .data
            .node(&p.to)
            .map_or(p.to.clone(), |n| n.short.clone());
        format!("Посылка: {node}")
    }

    /// `shift_place {to: a | b | c | in | table, pos?}`: the parcel in the hands
    /// onto a belt (at the point under the gaze) or onto the table of returns.
    fn a_shift_place(&mut self, a: &Value) -> Res<Value> {
        let d = self.region.shift.d.line.clone();
        let to = a["to"].as_str().ok_or("нет to")?.to_string();
        let t = self.thing_in_hand().ok_or("в руках ничего нет")?;
        let m = t.module.clone().unwrap_or(Value::Null);
        let id = m["line"].as_u64().ok_or("это не с ленты")?;
        let i = self
            .region
            .shift
            .line
            .parcels
            .iter()
            .position(|p| p.id == id)
            .ok_or("эта посылка уже не с ленты")?;
        let (at, s) = if to == "table" {
            self.line_reach(a, d.table, 0.6)?;
            (At::Table, 0.0)
        } else {
            let b = d.belts.get(&to).ok_or("такой ленты нет")?;
            let eye = self.actor_pos(a)?;
            let f = self
                .places
                .get(&d.place)
                .map(|p| p.frame.clone())
                .ok_or("ленты здесь нет")?;
            let aim = local3(&a["pos"]).map_or_else(|| f.to_local(eye), |p| f.to_local(p));
            let along = (0..3).map(|k| (aim[k] - b.from[k]) * b.dir[k]).sum::<f64>();
            let s = along.clamp(0.4, b.len - 0.6);
            let l = [
                b.from[0] + b.dir[0] * s,
                b.from[1] + 0.2,
                b.from[2] + b.dir[2] * s,
            ];
            self.line_reach(a, l, 0.3)?;
            let at = if to == "in" {
                At::In
            } else {
                At::out(&to).ok_or("такой ленты нет")?
            };
            if at == At::In {
                (at, self.line_squeeze(i, s, &d)?)
            } else {
                let busy = |p: &Parcel| p.at == at && (p.s - s).abs() < 0.7;
                if self.region.shift.line.parcels.iter().any(busy) {
                    return Err("здесь уже лежит посылка".into());
                }
                // Past the reader it would leave unread.
                (at, s.min(len_ok(b, &d)))
            }
        };
        let right = self.line_set(i, &t.id, (at, s), &d);
        Ok(json!({"parcel": id, "to": to, "right": right}))
    }

    /// Room on the rollers for parcel `i` near `s`: it goes in behind the one
    /// ahead and shoves back those that stand too close behind it.
    fn line_squeeze(&mut self, i: usize, s: f64, d: &LineDef) -> Res<f64> {
        let half = |p: &Parcel| match p.g {
            g if g > d.hand_g => 0.51,
            g if g > 9_000 => 0.4,
            _ => 0.31,
        };
        let l = &mut self.region.shift.line;
        let mine = half(&l.parcels[i]) + 0.04;
        let ahead = l
            .parcels
            .iter()
            .filter(|p| p.at == At::In && p.s >= s - 0.1)
            .map(|p| p.s - half(p) - mine)
            .fold(d.stop, f64::min);
        let s = s.min(ahead);
        if s < 0.6 {
            return Err("на роликах нет места".into());
        }
        let mut behind: Vec<usize> = (0..l.parcels.len())
            .filter(|k| l.parcels[*k].at == At::In && l.parcels[*k].s < s + 0.1)
            .collect();
        behind.sort_by(|a, b| l.parcels[*b].s.total_cmp(&l.parcels[*a].s));
        let mut edge = s - mine;
        for k in behind {
            let h = half(&l.parcels[k]);
            let p = &mut l.parcels[k];
            p.s = p.s.min(edge - h).max(0.0);
            edge = p.s - h - 0.04;
        }
        Ok(s)
    }

    /// `shift_take {job?}`: take a job of the board: the shift, or the repair.
    fn a_shift_take(&mut self, a: &Value) -> Res<Value> {
        let job = a["job"].as_str().unwrap_or("sort").to_string();
        let p = self.actor_pos(a)?;
        if a["wrist"].as_bool() != Some(true) {
            self.at_terminal_within(p, "jobs", 2.8)?;
        }
        if job == "pump" {
            if self.region.shift.pump.job != "open" {
                return Err("этого наряда сейчас нет".into());
            }
            self.region.shift.pump.job = "taken".into();
        } else {
            match self.region.shift.line.stage.as_str() {
                "free" => self.region.shift.line.stage = "taken".into(),
                "done" => return Err("сначала закройте прошлую смену".into()),
                _ => return Err("смена уже ваша".into()),
            }
            self.story_done("take:shift");
        }
        self.fact("shift_take", json!({"job": job}));
        Ok(json!({"job": job}))
    }

    /// `shift_drop {job?}`: give a job back. A shift broken off closes with
    /// what was sorted so far: that much is paid, no bonus.
    fn a_shift_drop(&mut self, a: &Value) -> Res<Value> {
        let job = a["job"].as_str().unwrap_or("sort").to_string();
        let p = self.actor_pos(a)?;
        if a["wrist"].as_bool() != Some(true) {
            self.at_terminal_within(p, "jobs", 2.8)?;
        }
        if job == "pump" {
            if self.region.shift.pump.job != "taken" {
                return Err("этот наряд не у вас".into());
            }
            self.region.shift.pump.job = "open".into();
        } else {
            if self.story_active("shift") {
                return Err("эту смену вы обещали отработать".into());
            }
            let t = self.t;
            let l = &mut self.region.shift.line;
            match l.stage.as_str() {
                "taken" => l.stage = "free".into(),
                "work" => {
                    l.stage = if l.ok > 0 { "done" } else { "free" }.into();
                    l.ended = t;
                    for p in l.parcels.iter_mut() {
                        p.counts = false;
                    }
                }
                _ => return Err("этот наряд не у вас".into()),
            }
        }
        self.fact("shift_drop", json!({"job": job}));
        Ok(json!({"job": job}))
    }

    /// `shift_pay {job?}`: the money for work done, at a board, beside the
    /// clerk or on the wristband.
    fn a_shift_pay(&mut self, a: &Value) -> Res<Value> {
        let job = a["job"].as_str().unwrap_or("sort").to_string();
        let p = self.actor_pos(a)?;
        if a["wrist"].as_bool() != Some(true) && self.at_terminal_within(p, "jobs", 2.8).is_err() {
            let by = self
                .spot(&self.region.shift.d.line.place, "hub_clerk")
                .is_some_and(|s| dist(s.1, p) < 3.6);
            if !by {
                return Err("расчёт на доске нарядов или у нарядчицы".into());
            }
        }
        if job == "pump" {
            let d = self.region.shift.d.pump.clone();
            if self.region.shift.pump.job != "done" {
                return Err("насос ещё не пущен".into());
            }
            let pay = if self.region.shift.pump.job_half {
                d.pay_bypass
            } else {
                d.pay
            };
            self.pay(&format!("n:{}", d.node), "player", pay, "ремонт насоса")?;
            self.law_rep(&d.org, d.rep, "ремонт насоса");
            self.region.shift.pump.job = String::new();
            self.fact("shift_paid", json!({"job": "pump", "credits": pay}));
            return Ok(
                json!({"job": "pump", "credits": pay, "text": format!("Получено {pay} кр")}),
            );
        }
        let d = self.region.shift.d.line.clone();
        let l = &self.region.shift.line;
        if l.stage != "done" {
            return Err("норма ещё не сделана".into());
        }
        let (pay, clean) = self.line_due(&d);
        let (ok, bad) = (l.ok, l.bad);
        self.pay(
            &format!("n:{}", d.node),
            "player",
            pay,
            &format!("смена на сортировке: {ok} посылок"),
        )?;
        self.law_rep(
            &d.org,
            if clean { d.rep * 2 } else { d.rep },
            "смена на сортировке",
        );
        self.region.shift.line.stage = "free".into();
        self.fact(
            "shift_paid",
            json!({"job": "sort", "credits": pay, "ok": ok, "bad": bad, "clean": clean}),
        );
        self.story_done("shift_paid");
        Ok(
            json!({"job": "sort", "credits": pay, "clean": clean, "text": format!("Получено {pay} кр")}),
        )
    }

    /// What the shift has earned: credits, and whether it is clean.
    fn line_due(&self, d: &LineDef) -> (i64, bool) {
        let l = &self.region.shift.line;
        let clean = l.bad == 0 && l.ok >= d.norm;
        let pay = (l.ok - l.hand) * d.pay + l.hand * d.pay_hand + if clean { d.clean } else { 0 };
        (pay, clean)
    }

    /// `shift_return`: the parcel without a label to the storekeeper of
    /// parcels. `shift_fence`: to the raiders' dealer.
    fn a_prize(&mut self, a: &Value, honest: bool) -> Res<Value> {
        let d = self.region.shift.d.line.clone();
        let t = self.thing_in_hand().ok_or("в руках ничего нет")?;
        if t.module.as_ref().is_none_or(|m| m["prize"].is_null()) {
            return Err("эту посылку здесь не ждут".into());
        }
        let p = self.actor_pos(a)?;
        let (place, spot) = if honest {
            (d.place.as_str(), "hub_parcel_man")
        } else {
            ("raiders", "raiders_fence")
        };
        let near = self
            .spot(place, spot)
            .is_some_and(|s| dist(s.1, p) < REACH + 1.2)
            || (!honest
                && self
                    .at_terminal_within(p, "market", 2.8)
                    .is_ok_and(|x| x.0 == "raiders"));
        if !near {
            return Err(if honest {
                "далеко до кладовщика посылок"
            } else {
                "далеко до барыги"
            }
            .into());
        }
        let node = if honest { d.node.as_str() } else { "raiders" };
        let units = d.prize.milli as f64 / 1000.0;
        self.thing_gone(
            &t.id,
            if honest {
                "сдана"
            } else {
                "продана"
            },
        );
        let put = self.net_give(node, &d.prize.good, units, "посылка без ярлыка");
        let left = d.prize.milli - (put * 1000.0).round() as i64;
        if left > 0 {
            let due = self.t + 120.0;
            self.region.shift.line.sent.push(Sent {
                to: node.into(),
                good: d.prize.good.clone(),
                milli: left,
                due,
            });
        }
        let pay = if honest {
            d.prize.credits
        } else {
            d.prize.fence
        };
        self.pay(
            &format!("n:{node}"),
            "player",
            pay,
            if honest {
                "за найденную посылку"
            } else {
                "посылка без ярлыка"
            },
        )?;
        if honest {
            self.law_rep(&d.org, d.prize.rep, "вернули посылку");
            self.message(
                "Тим Рохо, кладовщик",
                "Силовые модули, три месяца искали. Записал, кто принёс.",
                "",
            );
        } else {
            self.law_rep("rust", d.prize.rust, "продали посылку");
        }
        self.region.shift.line.prize = None;
        self.region.shift.line.prize_end = if honest { "back" } else { "sold" }.into();
        self.fact("prize", json!({"honest": honest, "credits": pay}));
        Ok(json!({"honest": honest, "credits": pay}))
    }

    fn line_json(&self) -> Value {
        let s = &self.region.shift;
        let (d, l) = (&s.d.line, &s.line);
        let parcels: Vec<Value> = l
            .parcels
            .iter()
            .map(|p| {
                let node = self.region.data.node(&p.to);
                let torn = p.kind == "torn" && p.at != At::Hands;
                let v = match p.at {
                    At::A | At::B | At::C => d.out_speed,
                    _ => 0.0,
                };
                json!({"id": p.id, "at": p.at.key(), "s": p.s, "v": v, "kind": p.kind,
                    "to": if torn { Value::Null } else { json!(node.map(|n| n.short.clone())) },
                    "good": self.region.data.goods.get(&p.good).map(|g| g.name.clone()),
                    "color": self.region.data.goods.get(&p.good).map(|g| g.color.clone()),
                    "label_g": p.label_g, "g": p.g, "dest": p.dest.map(At::key), "back": p.back,
                    "scanned": p.scanned, "verdict": p.verdict, "thing": p.thing,
                    "heavy": p.g > d.hand_g})
            })
            .collect();
        let (due, clean) = self.line_due(d);
        json!({"stage": l.stage, "norm": d.norm, "ok": l.ok, "bad": l.bad, "hand": l.hand,
            "speed": self.line_speed(), "parcels": parcels, "due": due, "clean": clean,
            "time": match l.stage.as_str() { "work" => self.t - l.started, "done" => l.ended - l.started, _ => 0.0 },
            "last": l.last.as_ref().map(|(id, ok, t, why)| json!({"parcel": id, "ok": ok, "t": t, "text": why})),
            "road": l.sent.len(), "prize": l.prize, "prize_end": l.prize_end, "halt": l.halt,
            "rides": l.rides.iter().map(|(id, v)| json!({"thing": id, "v": v})).collect::<Vec<_>>()})
    }

    /// The board's entries of this part (net/board.mjs draws them): `status`
    /// open or taken, `act` for the button, `steps` for what is taken.
    fn shift_jobs(&self) -> Value {
        let (d, s) = (&self.region.shift.d, &self.region.shift);
        let mut out: Vec<Value> = Vec::new();
        let (l, p) = (&d.line, &d.pump);
        let (due, _) = self.line_due(l);
        let stage = s.line.stage.as_str();
        // The story hands the first shift out itself.
        let story = {
            let r = &self.region.story;
            r.index("shift").is_some_and(|i| r.runs[i].status != "done")
        };
        if stage == "done" {
            out.push(json!({"id": "shift_sort", "node": l.node, "org": l.org,
                "title": "Расчёт за смену", "pay": due, "rep": l.rep, "status": "open",
                "text": format!("Верных посылок {}, ошибок {}. Деньги у нарядчицы или здесь.", s.line.ok, s.line.bad),
                "button": "Получить", "act": {"kind": "shift_pay", "job": "sort"},
                "target": {"place": l.place, "terminal": "hub_jobs"}}));
        } else if self.story_active("shift") {
            // The story's own row on the board tells its steps.
        } else if stage == "taken" || stage == "work" {
            let work = stage == "work";
            out.push(json!({"id": "shift_sort", "node": l.node, "org": l.org,
                "title": "Смена на сортировке", "pay": l.norm * l.pay + l.clean, "rep": l.rep,
                "status": "taken", "minutes": 5, "text": "",
                "drop": {"kind": "shift_drop", "job": "sort"},
                "steps": [
                    {"text": "Встать за пост в большом зале: по жёлтой линии на полу", "done": work, "now": !work},
                    {"text": format!("Отправить {} посылок: {} готово", l.norm, s.line.ok), "done": false, "now": work},
                    {"text": "Получить расчёт на этой доске", "done": false, "now": false}],
                "target": {"place": l.place, "spot": "hub_sorter"}}));
        } else if !story {
            out.push(json!({"id": "shift_sort", "node": l.node, "org": l.org,
                "title": "Смена на сортировке", "pay": l.norm * l.pay + l.clean, "rep": l.rep,
                "status": "open", "minutes": 5,
                "text": format!("Норма {} посылок: {} кр за каждую верную, {} за поданную руками, чистая смена ещё {} кр.", l.norm, l.pay, l.pay_hand, l.clean),
                "act": {"kind": "shift_take", "job": "sort"},
                "target": {"place": l.place, "spot": "hub_sorter"}}));
        }
        let half = s.pump.job_half;
        match s.pump.job.as_str() {
            "open" => out.push(json!({"id": "shift_pump", "node": p.node, "org": p.org,
                "title": "Ремонт насоса", "pay": p.pay, "rep": p.rep, "status": "open", "minutes": 3,
                "text": "Главный насос встал, вода кончается. Найти причину, заменить узел, пустить.",
                "act": {"kind": "shift_take", "job": "pump"},
                "target": {"place": p.place, "spot": "icework_pump"}})),
            "taken" => {
                let (_, next) = self.pump_next(self.pump_bad());
                out.push(json!({"id": "shift_pump", "node": p.node, "org": p.org,
                    "title": "Ремонт насоса", "pay": p.pay, "rep": p.rep, "status": "taken",
                    "text": "", "steps": [{"text": next, "done": false, "now": true}],
                    "drop": {"kind": "shift_drop", "job": "pump"},
                    "target": {"place": p.place, "spot": "icework_pump"}}));
            }
            "done" => out.push(json!({"id": "shift_pump", "node": p.node, "org": p.org,
                "title": "Расчёт за насос", "pay": if half { p.pay_bypass } else { p.pay }, "rep": p.rep,
                "status": "open", "button": "Получить",
                "text": if half { "Насос идёт по обводу: заплатят меньше." } else { "Насос пущен, вода пошла." },
                "act": {"kind": "shift_pay", "job": "pump"},
                "target": {"place": p.place, "terminal": "ice_jobs"}})),
            _ => {}
        }
        Value::Array(out)
    }
}

/// Seconds over which the bypass's part of the power is shared out.
const DUTY: f64 = 60.0;
/// Metres on the turntable: to its middle, and from it onto a belt.
const TURN_IN: f64 = 2.3;
const TURN_OUT: f64 = 1.9;

/// The last point of an outgoing belt where a parcel put by hand still passes
/// the reader's judgement before the end.
fn len_ok(b: &BeltDef, d: &LineDef) -> f64 {
    (b.len - d.reader).max(0.4)
}

/// How a thing at this point of the place is carried: metres a second, and
/// the metres left to the end of the belt. The turntable without a word sends
/// it straight on, to belt Б.
fn line_ride(l: V3, v: f64, d: &LineDef) -> Option<(V3, f64)> {
    let x = [l[0] - d.turn[0], l[1] - d.turn[1], l[2] - d.turn[2]];
    if x[0].abs() < 1.5 && x[1].abs() < 0.35 && x[2].abs() < 1.62 {
        return Some(([0.0, 0.0, -1.6], f64::MAX));
    }
    d.belts.iter().find_map(|(k, b)| {
        let v0 = [l[0] - b.from[0], l[1] - b.from[1], l[2] - b.from[2]];
        let s = v0[0] * b.dir[0] + v0[2] * b.dir[2];
        let side = (v0[0] * b.dir[2]).abs() + (v0[2] * b.dir[0]).abs();
        if side > 0.75 || v0[1].abs() > 0.35 || !(-0.25..=b.len).contains(&s) {
            return None;
        }
        let own = k == "in";
        let go = if own { v } else { d.out_speed };
        let left = if own { f64::MAX } else { b.len - 0.5 - s };
        Some(([b.dir[0] * go, 0.0, b.dir[2] * go], left))
    })
}

/// What a thing at rest at this point of the place lies on: a belt (and how
/// far along it), the turntable (then it is at the light) or the table.
fn line_under(l: V3, d: &LineDef) -> Option<(At, f64)> {
    let on = |c: V3, x: f64, z: f64| {
        (l[0] - c[0]).abs() < x && (l[1] - c[1]).abs() < 0.35 && (l[2] - c[2]).abs() < z
    };
    if on(d.table, 1.35, 0.75) {
        return Some((At::Table, 0.0));
    }
    if on(d.turn, 1.5, 1.5) {
        return Some((At::In, d.stop));
    }
    d.belts.iter().find_map(|(k, b)| {
        let v = [l[0] - b.from[0], l[1] - b.from[1], l[2] - b.from[2]];
        let s = v[0] * b.dir[0] + v[1] * b.dir[1] + v[2] * b.dir[2];
        let side = (v[0] * b.dir[2]).abs() + (v[2] * b.dir[0]).abs();
        if side > 0.8 || v[1].abs() > 0.35 || !(-0.2..=b.len).contains(&s) {
            return None;
        }
        let at = if k == "in" { At::In } else { At::out(k)? };
        Some((at, s.clamp(0.4, b.len - 0.6)))
    })
}

// ------------------------------------------------------- the part's four calls

impl World {
    pub(crate) fn shift_tick(&mut self, dt: f64) {
        if !self.region.shift.ready {
            self.shift_begin();
        }
        self.pump_tick(dt);
        self.line_story();
        self.line_tick(dt);
    }

    pub(crate) fn shift_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        if !kind.starts_with("shift_") {
            return None;
        }
        if !self.region.shift.ready {
            self.shift_begin();
        }
        Some(match kind {
            "shift_pump" => self.a_pump(a),
            "shift_start" => self.a_shift_start(a),
            "shift_send" => self.a_shift_send(a),
            "shift_grab" => self.a_shift_grab(a),
            "shift_place" => self.a_shift_place(a),
            "shift_take" => self.a_shift_take(a),
            "shift_drop" => self.a_shift_drop(a),
            "shift_pay" => self.a_shift_pay(a),
            "shift_return" => self.a_prize(a, true),
            "shift_fence" => self.a_prize(a, false),
            _ => return None,
        })
    }

    pub(crate) fn shift_json(&self) -> Value {
        if !self.region.shift.ready {
            return json!({});
        }
        json!({"pump": self.pump_json(), "line": self.line_json(), "jobs": self.shift_jobs()})
    }

    /// The debugger's starts: the pump with a known fault, the sorter.
    pub(crate) fn shift_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "story_shift" {
            return None;
        }
        if !self.region.shift.ready {
            self.shift_begin();
        }
        if let Some(k) = stage.strip_prefix("pump_") {
            // `pump_paid`: long after the story it wore out again.
            let paid = k == "paid";
            let bad = if paid {
                Some((dice(self.region.shift.seed, 9) % 3) as usize)
            } else {
                let p = &self.region.shift.d.pump;
                p.nodes.iter().position(|n| n.id == k)
            };
            let Some(bad) = bad else {
                return Some(Err(format!("нет начала {stage}")));
            };
            // Nothing of the pump stays in the hands or the pack.
            let old: Vec<String> = self
                .region
                .person
                .things
                .iter()
                .filter(|t| self.pump_kind(t).is_some())
                .map(|t| t.id.clone())
                .collect();
            for id in old {
                self.thing_gone(&id, "отладчик");
            }
            self.region.shift.pump.told = None;
            self.pump_reset(Some(bad));
            if paid {
                self.story_over("water");
                self.region.shift.pump.job = "open".into();
            } else {
                self.story_at("water", "find", &["tap_dry", "take:water"]);
            }
            let p = &self.region.shift.d.pump;
            return Some(Ok(
                json!({"place": p.place, "spot": "icework_pump", "node": p.nodes[bad].id}),
            ));
        }
        let d = self.region.shift.d.line.clone();
        // A clean line: what rode it goes back to the stock.
        let old = std::mem::take(&mut self.region.shift.line.parcels);
        for p in &old {
            if let Some(t) = &p.thing {
                self.thing_gone(&t.clone(), "отладчик");
            }
            self.line_home(p, "отладчик: снято с ленты");
        }
        let l = &mut self.region.shift.line;
        l.stage = "taken".into();
        l.last = None;
        (l.ok, l.bad, l.hand, l.made) = (0, 0, 0, 0);
        match stage {
            // The story from its first step: the job still waits on the board.
            "start" => {
                l.stage = "free".into();
                self.story_at("shift", "take", &[]);
            }
            "sorter" => self.story_at("shift", "start", &["take:shift"]),
            "sorter_paid" => {
                l.stage = "free".into();
                self.story_over("shift");
            }
            "sorter_work" => {
                self.story_at("shift", "work", &["take:shift", "shift_start"]);
                let l = &mut self.region.shift.line;
                l.stage = "work".into();
                l.runs += 1;
                l.started = self.t;
                l.spawn_in = d.every[0];
                for k in 0..4 {
                    self.line_make(16.6 - 4.2 * k as f64, true);
                }
            }
            "sorter_done" => {
                self.story_at("shift", "pay", &["take:shift", "shift_start", "shift_done"]);
                let l = &mut self.region.shift.line;
                l.stage = "done".into();
                l.ok = d.norm;
                l.hand = 5;
                l.started = self.t - 214.0;
                l.ended = self.t;
            }
            "prize" => {
                self.region.shift.line.stage = "free".into();
                if self.region.shift.line.prize.is_none() {
                    self.prize_find();
                }
            }
            _ => return Some(Err(format!("нет начала {stage}"))),
        }
        Some(Ok(json!({"place": d.place, "spot": "hub_sorter"})))
    }

    /// A story as if it was lived through (the debugger).
    fn story_over(&mut self, id: &str) {
        let s = &mut self.region.story;
        if let Some(i) = s.index(id) {
            s.runs[i].status = "done".into();
            if s.active == Some(i) {
                s.active = None;
            }
        }
    }

    /// A story as it stands at one of its steps (the debugger).
    fn story_at(&mut self, id: &str, step: &str, keys: &[&str]) {
        let _ = self.story_begin(id);
        for k in keys {
            self.story_done(k);
        }
        let s = &mut self.region.story;
        if let Some(i) = s.index(id)
            && let Some(k) = s.defs[i].steps.iter().position(|x| x.id == step)
        {
            s.runs[i].step = k;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::World;
    use super::*;

    /// A world with the pump sick in a known way, and the eyes in its hall.
    fn world(bad: &str) -> World {
        let mut w = World::new(1);
        w.region.person.still = true;
        w.region_tick(0.1);
        let r = w.region_setup("story_shift", &format!("pump_{bad}"));
        assert!(r.unwrap().is_ok());
        w
    }

    fn eye(w: &World, place: &str, l: V3) -> V3 {
        w.places.get(place).unwrap().frame.to_system(l)
    }

    /// Stand at a place-local point and act.
    fn go(w: &mut World, place: &str, l: V3, mut a: Value) -> Value {
        let e = eye(w, place, l);
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
        a["actor_pos"] = json!(e);
        w.act(&a)
    }

    fn pump(w: &mut World, l: V3, what: &str, more: Value) -> Value {
        let mut a = json!({"kind": "shift_pump", "do": what});
        for (k, v) in more.as_object().unwrap() {
            a[k.as_str()] = v.clone();
        }
        go(w, "icework", l, a)
    }

    fn run(w: &mut World, s: f64) {
        let n = (s / 0.1).round() as usize;
        for _ in 0..n {
            w.t += 0.1;
            w.shift_tick(0.1);
            w.story_tick(0.1);
        }
    }

    const DESK: V3 = [-32.2, 1.7, -14.9];
    const FRONT: [V3; 3] = [
        [-41.0, 1.7, -16.3],
        [-37.4, 1.7, -16.3],
        [-38.5, 1.7, -25.7],
    ];
    const WHEEL: V3 = [-35.3, 1.7, -16.2];
    const SHELF: V3 = [-49.4, 1.7, -28.5];

    fn hold(w: &mut World, kind: &str, i: Option<usize>) {
        let shelf = eye(w, "icework", SHELF);
        let id = w
            .region
            .person
            .things
            .iter()
            .find(|t| {
                t.kind == kind
                    && !matches!(t.loc, TLoc::Spot { .. })
                    && w.thing_pos(t).is_some_and(|p| dist(p, shelf) < 60.0)
                    && i.is_none_or(|i| w.pump_kind(t) == Some((i, false)))
            })
            .map(|t| t.id.clone())
            .unwrap();
        let r = go(
            w,
            "icework",
            SHELF,
            json!({"kind": "thing_take", "thing": id}),
        );
        assert_eq!(r["ok"], true, "{r}");
    }

    #[test]
    fn each_cause_shows_in_its_own_two_readings() {
        let mut seen: Vec<Vec<i8>> = Vec::new();
        for (i, bad) in ["filter", "valve", "coupling"].iter().enumerate() {
            let mut w = world(bad);
            // Without a run the desk says nothing and a mark is refused.
            let r = pump(&mut w, DESK, "mark", json!({"node": bad}));
            assert_eq!(r["ok"], false, "{r}");
            let r = pump(&mut w, DESK, "lever", json!({}));
            assert_eq!(r["ok"], true, "{r}");
            run(&mut w, 8.5);
            assert!(!w.region.shift.pump.lever, "the protection stops it");
            let g = w.region.shift.pump.peak.unwrap();
            let d = w.region.shift.d.pump.clone();
            // Below the norm, in it, above it.
            let side = |k: usize| {
                let n = d.gauges[k].norm;
                i8::from(g[k] > n[1]) - i8::from(g[k] < n[0])
            };
            let print: Vec<i8> = (0..5).map(side).collect();
            // At the desk every fault leaves its own print.
            assert!(!seen.contains(&print), "{bad}: {g:?}");
            assert!(print.iter().filter(|x| **x != 0).count() >= 2, "{g:?}");
            seen.push(print);
            // The tester: this hatch out of the norm, the others in it.
            hold(&mut w, "tester", None);
            for (h, front) in FRONT.into_iter().enumerate() {
                let r = pump(&mut w, front, "probe", json!({"hatch": h}));
                assert_eq!(r["fits"], h != i, "{bad} {h}: {r}");
                assert!(r["value"].is_number());
            }
            // The wrong mark costs time, the right one finds it.
            let other = d.nodes[(i + 1) % 3].id.clone();
            let r = pump(&mut w, DESK, "mark", json!({"node": other}));
            assert_eq!(r["right"], false, "{r}");
            let r = pump(&mut w, DESK, "mark", json!({"node": bad}));
            assert_eq!(r["ok"], false, "the check runs: {r}");
            run(&mut w, 7.5);
            let r = pump(&mut w, DESK, "mark", json!({"node": bad}));
            assert_eq!(r["right"], true, "{r}");
            assert!(w.region.shift.pump.found);
        }
    }

    #[test]
    fn the_steps_of_the_repair_cannot_be_skipped() {
        for (i, bad) in ["filter", "valve", "coupling"].iter().enumerate() {
            let mut w = world(bad);
            let h = json!({"hatch": i});
            let at = FRONT[i];
            // Bare hands, then a closed lid, then voltage, then pressure.
            let r = pump(&mut w, at, "bolt", json!({"hatch": i, "bolt": 0}));
            assert_eq!(r["ok"], false, "no wrench: {r}");
            hold(&mut w, "wrench", None);
            let far = pump(&mut w, DESK, "bolt", json!({"hatch": 0, "bolt": 0}));
            assert_eq!(far["ok"], false, "{far}");
            assert_eq!(pump(&mut w, at, "lid", h.clone())["ok"], false);
            let health = w.fight.fighter.health + w.fight.fighter.armour;
            let r = pump(&mut w, at, "bolt", json!({"hatch": i, "bolt": 0}));
            assert_eq!(r["shock"], true, "{r}");
            assert!(w.fight.fighter.health + w.fight.fighter.armour < health);
            assert!(!w.region.shift.pump.main, "the safety stop");
            let r = pump(&mut w, at, "bolt", json!({"hatch": i, "bolt": 0}));
            assert_eq!(r["ok"], false, "under pressure: {r}");
            assert_eq!(pump(&mut w, WHEEL, "valve", json!({}))["ok"], true);
            run(&mut w, 3.2);
            for b in 0..4 {
                let r = pump(&mut w, at, "bolt", json!({"hatch": i, "bolt": b}));
                assert_eq!(r["ok"], true, "{r}");
            }
            let r = pump(&mut w, at, "lid", h.clone());
            assert_eq!(r["bad"], true, "{r}");
            assert!(w.region.shift.pump.found, "seen with one's own eyes");
            // The broken one out, a wrong spare refused, the right one in.
            assert_eq!(pump(&mut w, at, "take", h.clone())["ok"], true);
            assert_eq!(pump(&mut w, at, "take", h.clone())["ok"], false);
            hold(&mut w, "part", Some((i + 1) % 3));
            let r = pump(&mut w, at, "put", json!({"hatch": i, "angle": 0}));
            assert_eq!(r["ok"], false, "{r}");
            hold(&mut w, "part", Some(i));
            let r = pump(&mut w, at, "put", json!({"hatch": i, "angle": 90}));
            assert_eq!(r["ok"], false, "{r}");
            let r = pump(&mut w, at, "put", json!({"hatch": i, "angle": 352}));
            assert_eq!(r["ok"], true, "{r}");
            // Open hatch, no start.
            assert_eq!(pump(&mut w, DESK, "main", json!({"on": true}))["ok"], true);
            assert_eq!(pump(&mut w, DESK, "lever", json!({}))["ok"], false);
            let r = pump(&mut w, at, "lid", h.clone());
            assert_eq!(r["fixed"], true, "{r}");
            // No water, no start.
            assert_eq!(pump(&mut w, DESK, "lever", json!({}))["ok"], false);
            assert_eq!(pump(&mut w, WHEEL, "valve", json!({}))["ok"], true);
            run(&mut w, 2.0);
            assert_eq!(pump(&mut w, DESK, "lever", json!({}))["ok"], true);
            run(&mut w, 8.0);
            assert!(w.region.shift.pump.works);
            assert_eq!(w.pump_rate(), 1.0);
            let g = w.pump_gauges();
            let d = &w.region.shift.d.pump;
            assert!((0..5).all(|k| inside(g[k], d.gauges[k].norm)), "{g:?}");
            let keys = &w.region.story.runs[0].keys;
            for k in ["pump_found", "pump_fixed", "pump_runs"] {
                assert!(keys.contains(k), "{k}");
            }
            assert_eq!(w.econ.money_sum(), 0);
        }
    }

    #[test]
    fn the_bypass_gives_a_part_of_the_power_and_does_not_last() {
        let mut w = world("valve");
        let at = [-43.0, 1.7, -16.2];
        let mut n = 0;
        while !w.region.shift.pump.bypass {
            let r = pump(&mut w, at, "bypass", json!({}));
            assert_eq!(r["ok"], true, "{r}");
            run(&mut w, 0.3);
            n += 1;
            assert!(n < 90);
        }
        assert!(n as f64 * 0.3 >= 19.0, "twenty seconds by hand: {n}");
        run(&mut w, 7.0);
        assert!(w.region.shift.pump.works);
        assert_eq!(w.pump_rate(), 0.4);
        assert!(w.region.story.runs[0].keys.contains("pump_runs"));
        run(&mut w, 430.0);
        assert!(!w.region.shift.pump.works, "it gave way");
        assert_eq!(w.region.shift.pump.job, "open");
        assert_eq!(w.pump_bad(), Some(1), "the same bad node");
    }

    #[test]
    fn a_repair_is_paid_and_a_spent_spare_comes_again() {
        let mut w = world("filter");
        w.region.shift.pump.job = "open".into();
        // The spare is thrown out of the world: the fitter brings another.
        let id = w
            .region
            .person
            .things
            .iter()
            .find(|t| w.pump_kind(t) == Some((0, false)) && !matches!(t.loc, TLoc::Spot { .. }))
            .map(|t| t.id.clone())
            .unwrap();
        w.thing_gone(&id, "потеряна");
        run(&mut w, 46.0);
        assert!(
            w.region
                .person
                .things
                .iter()
                .any(|t| w.pump_kind(t) == Some((0, false)) && matches!(t.loc, TLoc::World { .. }))
        );
        // Repaired by any hand, paid once.
        for (i, n) in w.region.shift.d.pump.nodes.clone().iter().enumerate() {
            if let Some((t, true)) = w.pump_in(i) {
                w.region.person.get_mut(&t.id).unwrap().module =
                    Some(json!({"pump": n.id, "bad": false}));
            }
        }
        assert_eq!(pump(&mut w, DESK, "lever", json!({}))["ok"], true);
        run(&mut w, 8.0);
        assert_eq!(w.region.shift.pump.job, "done");
        let had = w.econ.accounts["player"];
        let jobs = [-54.4, 1.6, -18.2];
        let r = go(
            &mut w,
            "icework",
            jobs,
            json!({"kind": "shift_pay", "job": "pump"}),
        );
        assert_eq!(r["credits"], 180, "{r}");
        assert_eq!(w.econ.accounts["player"], had + 180);
        let r = go(
            &mut w,
            "icework",
            jobs,
            json!({"kind": "shift_pay", "job": "pump"}),
        );
        assert_eq!(r["ok"], false);
        assert_eq!(w.econ.money_sum(), 0);
    }

    /// The board's entry with this id.
    fn job(w: &World, id: &str) -> Value {
        let all = w.shift_json()["jobs"].clone();
        let one = all.as_array().unwrap().iter().find(|j| j["id"] == id);
        one.cloned().unwrap_or(Value::Null)
    }

    #[test]
    fn the_story_begins_at_the_board_and_a_job_can_be_given_back() {
        let mut w = World::new(1);
        w.region.person.still = true;
        w.region_tick(0.1);
        let board = [-59.6, 1.6, -20.0];
        // The story hands the first shift out itself: no second entry of it.
        w.region_setup("story_shift", "start").unwrap().unwrap();
        run(&mut w, 0.2);
        assert_eq!(w.region.shift.line.stage, "free");
        assert!(w.story_active("shift"));
        assert!(job(&w, "shift_sort").is_null());
        let r = go(
            &mut w,
            "hub",
            board,
            json!({"kind": "story_take", "story": "shift"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        run(&mut w, 0.2);
        assert_eq!(w.region.shift.line.stage, "taken");
        assert!(job(&w, "shift_sort").is_null());
        // After it the shift is plain paid work.
        w.region_setup("story_shift", "sorter_paid")
            .unwrap()
            .unwrap();
        assert_eq!(job(&w, "shift_sort")["status"], "open");
        let act = |w: &mut World, id: &str, key: &str| {
            let a = job(w, id)[key].clone();
            go(
                w,
                if id == "shift_pump" { "icework" } else { "hub" },
                if id == "shift_pump" {
                    [-54.4, 1.6, -18.2]
                } else {
                    board
                },
                a,
            )
        };
        assert_eq!(act(&mut w, "shift_sort", "act")["ok"], true);
        assert_eq!(act(&mut w, "shift_sort", "drop")["ok"], true);
        assert_eq!(job(&w, "shift_sort")["status"], "open");
        // Broken off in the middle: what was sorted is paid, without a bonus.
        assert_eq!(act(&mut w, "shift_sort", "act")["ok"], true);
        assert_eq!(
            go(&mut w, "hub", POST, json!({"kind": "shift_start"}))["ok"],
            true
        );
        w.region.shift.line.ok = 3;
        assert_eq!(act(&mut w, "shift_sort", "drop")["ok"], true);
        let had = w.econ.accounts["player"];
        let pay = 3 * w.region.shift.d.line.pay;
        assert_eq!(act(&mut w, "shift_sort", "act")["credits"], pay);
        assert_eq!(w.econ.accounts["player"], had + pay);
        // The pump, worn out again.
        w.region_setup("story_shift", "pump_paid").unwrap().unwrap();
        assert!(!w.story_active("water"));
        assert_eq!(act(&mut w, "shift_pump", "act")["ok"], true);
        assert_eq!(job(&w, "shift_pump")["status"], "taken");
        assert_eq!(act(&mut w, "shift_pump", "drop")["ok"], true);
        assert_eq!(job(&w, "shift_pump")["status"], "open");
        assert_eq!(w.econ.money_sum(), 0);
    }

    #[test]
    fn a_person_in_the_scanner_stops_the_line_until_they_step_off() {
        let mut w = World::new(1);
        w.region.person.still = true;
        w.region_tick(0.1);
        w.region_setup("story_shift", "sorter_work")
            .unwrap()
            .unwrap();
        let d = w.region.shift.d.line.clone();
        let gate = d.belts["in"].from[2] - d.scan;
        let stand = |w: &mut World, y: f64, z: f64| {
            let e = eye(w, "hub", [d.turn[0], y, z]);
            w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
        };
        let row = |w: &World| -> f64 { w.region.shift.line.parcels.iter().map(|p| p.s).sum() };
        // On the rollers before the gate one just rides.
        stand(&mut w, 2.55, gate + 4.0);
        let s = row(&w);
        run(&mut w, 1.0);
        assert!(row(&w) > s + 0.5);
        stand(&mut w, 2.55, gate);
        run(&mut w, 0.1);
        let s = row(&w);
        run(&mut w, 2.0);
        assert_eq!(row(&w), s, "the line stands");
        assert_eq!(w.shift_json()["line"]["halt"], true);
        stand(&mut w, 1.65, gate);
        run(&mut w, 1.0);
        assert_eq!(w.shift_json()["line"]["halt"], false);
        assert!(row(&w) > s, "it goes on");
    }

    const POST: V3 = [3.1, 1.7, -29.6];

    /// All thousandths of a good: every stock and the line.
    fn total(w: &World, good: &str) -> i64 {
        let net = &w.region.net;
        let g = net.goods.iter().position(|x| x == good).unwrap();
        let s: i64 = net.nodes.iter().map(|n| n.stock[g]).sum();
        s + w.region.shift.line.held().get(good).copied().unwrap_or(0)
    }

    fn goods(w: &World) -> Vec<i64> {
        w.region.data.goods.keys().map(|g| total(w, g)).collect()
    }

    #[test]
    fn a_whole_shift_is_sorted_paid_and_nothing_is_lost() {
        let mut w = World::new(1);
        w.region.person.still = true;
        w.region_tick(0.1);
        w.story_begin("shift").unwrap();
        let before = goods(&w);
        let r = go(
            &mut w,
            "hub",
            [-59.6, 1.6, -20.0],
            json!({"kind": "shift_take"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        let r = go(&mut w, "hub", POST, json!({"kind": "shift_pay"}));
        assert_eq!(r["ok"], false, "nothing done yet: {r}");
        let r = go(&mut w, "hub", POST, json!({"kind": "shift_start"}));
        assert_eq!(r["ok"], true, "{r}");
        let mut wrong_once = false;
        for _ in 0..4000 {
            run(&mut w, 0.1);
            if w.region.shift.line.stage == "done" {
                break;
            }
            // The first parcel that the scanner read and nobody sent.
            let next = w
                .region
                .shift
                .line
                .parcels
                .iter()
                .filter(|p| p.at == At::In && p.scanned && p.dest.is_none())
                .max_by(|a, b| a.s.total_cmp(&b.s))
                .cloned();
            let Some(p) = next else { continue };
            let right = w.parcel_right(&p);
            if p.kind == "ok" {
                let to = if wrong_once {
                    right.key()
                } else {
                    wrong_once = true;
                    if right == At::A { "b" } else { "a" }
                };
                let r = go(&mut w, "hub", POST, json!({"kind": "shift_send", "to": to}));
                assert_eq!(r["ok"], true, "{r}");
                continue;
            }
            // By hand: off the belt at the light, then where it belongs.
            if p.s < 21.6 {
                continue;
            }
            let a = json!({"kind": "shift_grab", "parcel": p.id});
            let r = go(&mut w, "hub", [4.6, 1.7, -30.4], a);
            assert_eq!(r["ok"], true, "{r}");
            assert_eq!(w.thing_in_hand().unwrap().g(), p.g);
            let (eye, to) = match right {
                At::Table => ([-0.6, 1.7, -28.0], "table"),
                At::A => ([1.0, 1.7, -31.9], "a"),
                At::B => ([4.6, 1.7, -36.5], "b"),
                _ => ([9.5, 1.7, -32.0], "c"),
            };
            // The place on the belt may be taken: wait for the next gap.
            let mut r = json!({"ok": false});
            for _ in 0..40 {
                r = go(&mut w, "hub", eye, json!({"kind": "shift_place", "to": to}));
                if r["ok"] == true {
                    break;
                }
                run(&mut w, 0.1);
            }
            assert_eq!(r["right"], true, "{r}");
            assert!(w.thing_in_hand().is_none());
        }
        let l = &w.region.shift.line;
        assert_eq!(l.stage, "done", "{} of 20, {} wrong", l.ok, l.bad);
        assert_eq!((l.ok, l.bad), (20, 1));
        assert!(l.hand >= 5, "{}", l.hand);
        assert_eq!(goods(&w), before, "every thousandth is somewhere");
        let had = w.econ.accounts["player"];
        let r = go(
            &mut w,
            "hub",
            [-59.6, 1.6, -20.0],
            json!({"kind": "shift_pay"}),
        );
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["clean"], false);
        let l = &w.region.shift.line;
        assert_eq!(
            w.econ.accounts["player"],
            had + (20 - l.hand) * 4 + l.hand * 7
        );
        assert_eq!(w.econ.money_sum(), 0);
        let r = go(
            &mut w,
            "hub",
            [-59.6, 1.6, -20.0],
            json!({"kind": "shift_pay"}),
        );
        assert_eq!(r["ok"], false, "paid once: {r}");
        // What left is in the stocks of the nodes when the mail car comes.
        run(&mut w, 400.0);
        assert_eq!(goods(&w), before);
        assert!(w.region.story.runs[4].keys.contains("shift_paid"));
    }

    #[test]
    fn a_parcel_let_go_by_the_hands_joins_the_line_again() {
        let mut w = World::new(1);
        w.region.person.still = true;
        w.region_tick(0.1);
        w.region_setup("story_shift", "sorter").unwrap().unwrap();
        let r = go(&mut w, "hub", POST, json!({"kind": "shift_start"}));
        assert_eq!(r["ok"], true, "{r}");
        let light = [4.6, 1.7, -30.4];
        let take = |w: &mut World| -> u64 {
            for _ in 0..200 {
                run(w, 0.1);
                let p = w.region.shift.line.parcels.iter();
                let p = p.filter(|p| p.at == At::In && p.s > 21.6 && p.g < 26_000);
                if let Some(id) = p.map(|p| p.id).next() {
                    let r = go(w, "hub", light, json!({"kind": "shift_grab", "parcel": id}));
                    assert_eq!(r["ok"], true, "{r}");
                    return id;
                }
            }
            panic!("no parcel came");
        };
        let at = |w: &World, id: u64| {
            let l = &w.region.shift.line;
            l.parcels.iter().find(|p| p.id == id).map(|p| p.at)
        };
        // Put on belt А with X, as any thing is put anywhere.
        let id = take(&mut w);
        let pos = eye(&w, "hub", [1.0, 1.2, -33.2]);
        let r = go(
            &mut w,
            "hub",
            [1.0, 1.7, -31.9],
            json!({"kind": "thing_drop", "pos": pos}),
        );
        assert_eq!(r["ok"], true, "{r}");
        run(&mut w, 0.6);
        assert_eq!(at(&w, id), Some(At::A));
        // Left on the floor: the line goes on, and in a minute it rides again.
        let id = take(&mut w);
        assert_eq!(w.region.shift.line.kept, Some(id));
        let pos = eye(&w, "hub", [3.6, 0.3, -28.6]);
        let r = go(
            &mut w,
            "hub",
            [3.6, 1.7, -28.9],
            json!({"kind": "thing_drop", "pos": pos}),
        );
        assert_eq!(r["ok"], true, "{r}");
        run(&mut w, 1.0);
        assert_eq!(
            (at(&w, id), w.region.shift.line.kept),
            (Some(At::Hands), None)
        );
        run(&mut w, 62.0);
        assert!(
            matches!(at(&w, id), Some(At::Back | At::In)),
            "{:?}",
            at(&w, id)
        );
        let n = w.region.person.things.iter().filter(|t| t.kind == "parcel");
        assert!(
            n.filter(|t| t.module.as_ref().is_some_and(|m| m["line"] == id))
                .count()
                == 0
        );
    }

    #[test]
    fn a_thing_put_on_a_belt_rides_away_and_comes_to_the_table() {
        let mut w = World::new(1);
        w.region.person.still = true;
        w.region_tick(0.1);
        w.region_setup("story_shift", "sorter").unwrap().unwrap();
        let at = |w: &World, id: &str| match w.thing(id).unwrap().loc {
            TLoc::World { pos, .. } => w.places.get("hub").unwrap().frame.to_local(pos),
            x => panic!("{x:?}"),
        };
        // By the rollers it goes straight over the turntable to belt Б.
        let pos = eye(&w, "hub", [6.0, 0.92, -29.0]);
        let cup = w.thing_make("cup", json!({}), TLoc::World { pos, yaw: 0.0 });
        go(&mut w, "hub", POST, json!({"kind": "look"}));
        let (mut far, mut over) = (0.0_f64, false);
        for _ in 0..600 {
            run(&mut w, 0.1);
            let l = at(&w, &cup);
            if l[1] < -3.0 {
                over = true;
                break;
            }
            assert!(
                (l[0] - 6.0).abs() < 0.01 && (l[1] - 0.92).abs() < 0.01,
                "{l:?}"
            );
            far = far.max(-29.0 - l[2]);
        }
        assert!(over && far > 24.0, "{far} {:?}", at(&w, &cup));
        let s = w.region.shift.d.line.lost_s + 1.0;
        run(&mut w, s);
        let l = at(&w, &cup);
        assert!(
            (l[1] - 0.8).abs() < 0.01 && (l[0] + 0.6).abs() < 1.3,
            "{l:?}"
        );
        // On the floor nothing moves.
        let pos = eye(&w, "hub", [3.0, 0.0, -27.0]);
        let can = w.thing_make("canteen", json!({}), TLoc::World { pos, yaw: 0.0 });
        run(&mut w, 2.0);
        assert!((at(&w, &can)[2] + 27.0).abs() < 0.01);
    }

    #[test]
    fn the_parcel_without_a_label_is_given_back_or_stolen() {
        let mut w = World::new(1);
        w.region.person.still = true;
        w.region_tick(0.1);
        let id = w.region.shift.line.prize.clone().unwrap();
        let table = [-0.6, 1.7, -28.0];
        let r = go(
            &mut w,
            "hub",
            table,
            json!({"kind": "thing_take", "thing": id}),
        );
        assert_eq!(r["ok"], true, "{r}");
        let r = go(&mut w, "hub", table, json!({"kind": "shift_return"}));
        assert_eq!(r["ok"], false, "too far: {r}");
        // Carried out of the hall it is a theft.
        let e = eye(&w, "hub", [0.0, 1.7, 20.0]);
        w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
        run(&mut w, 0.2);
        assert_eq!(w.facts.iter().filter(|f| f.kind == "crime").count(), 1);
        run(&mut w, 1.0);
        assert_eq!(w.facts.iter().filter(|f| f.kind == "crime").count(), 1);
        // Given back all the same.
        let rep = w.law_rep_of("pereval");
        let r = go(
            &mut w,
            "hub",
            [-60.4, 1.7, -11.6],
            json!({"kind": "shift_return"}),
        );
        assert_eq!(r["honest"], true, "{r}");
        assert_eq!(w.law_rep_of("pereval"), rep + 25);
        assert_eq!(w.econ.money_sum(), 0);
        assert!(w.thing(&id).is_none());
    }
}
