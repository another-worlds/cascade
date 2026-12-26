//! The prison «Тишина»: the intake, the sentence that work shortens, the old
//! tunnel out, the chase and the stash of «Ржавые» where a record is erased.
//!
//! The numbers are in `data/mvp-prison.json`, the walls and spots in
//! `data/mvp-region-places.json` (`tools/region/prison.mjs`). One prisoner,
//! the player ([`Phase`]): led to the cell on foot (WORLD-2), the clock runs
//! while the player is where a convict may be, a merit is a second. Every
//! step of the way out is an act of the hands within reach (BODY-2) or the
//! body's own walk: the core knows only where the eyes are. The guards
//! ([`guards`]) walk known circles, see in a cone and hear a run; who is
//! caught walks back. Outside begins the chase ([`chase`]).
mod chase;
mod day;
mod guards;
mod next;

use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist, len, norm, sub};
use super::super::places::Solid;
use super::person::{REACH, TLoc, Thing};
use super::{Region, local3};
pub(super) use guards::Duty;
use guards::Guard;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::Arc;

/// The debugger's starts of this story: `start` is the law's (a crime that
/// is about to be seen), the others are the prison's.
pub const STAGES: &[&str] = &[
    "start", "intake", "cell", "grate", "tunnel", "office", "yard", "caught", "day", "chase",
    "stash", "served",
];

const PRISON_JSON: &str = include_str!("../../../data/mvp-prison.json");
/// Seconds that one call of a held act can add at most.
const HOLD_MAX: f64 = 0.3;
/// The eyes over the feet of a standing body.
const EYE: f64 = 1.65;

// ----- the data -----

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Cfg {
    place: String,
    bed: String,
    locker: String,
    cap_s: f64,
    caught_s: f64,
    air_s: f64,
    pump: PumpCfg,
    grate: GrateCfg,
    peek: PeekCfg,
    lever: HoldCfg,
    mend: HoldCfg,
    kiosk: Vec<Ware>,
    sections: Vec<Section>,
    nodes: BTreeMap<String, V3>,
    links: Vec<[String; 2]>,
    guards: BTreeMap<String, GuardCfg>,
    guard: GuardsCfg,
    light: LightCfg,
    chase: ChaseCfg,
    hack: HackCfg,
    rep: BTreeMap<String, i64>,
    free: FreeCfg,
    say: BTreeMap<String, [String; 2]>,
    talk: Vec<Talk>,
    note: Note,
    stash: StashCfg,
    day: day::DayCfg,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct PumpCfg {
    cycle_s: f64,
    loud_s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct GrateCfg {
    spot: String,
    screws: usize,
    screw_s: f64,
    wrench_s: f64,
    off_s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct HoldCfg {
    spot: String,
    hold_s: f64,
    merit_s: i64,
    every_s: f64,
}

/// The guard who looks into the showers when the pump falls silent, once
/// somebody has tried the grate.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct PeekCfg {
    guard: String,
    /// Where he stands then, the seconds he looks, his step.
    at: V3,
    s: f64,
    v: f64,
    /// So far from there the door opens before him.
    door_m: f64,
    /// Who is this near to the grate then is caught at it.
    near_m: f64,
}

/// Something the stall sells for seconds of the sentence.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Ware {
    thing: String,
    name: String,
    s: f64,
}

/// A named part of the place; the first box that holds the eyes counts.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Section {
    id: String,
    name: String,
    min: V3,
    max: V3,
    /// A convict has nothing to do there: the guards act.
    watch: bool,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct GuardCfg {
    see: f64,
    cone: f64,
    hear: f64,
    cycle_s: f64,
    walk: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct GuardsCfg {
    run: f64,
    catch_m: f64,
    lost_s: f64,
    search_s: f64,
    calm_s: f64,
    health: i64,
    back_s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct LightCfg {
    from: V3,
    r: f64,
    cycle_s: f64,
    fill_s: f64,
    path: Vec<[f64; 2]>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct ChaseCfg {
    motor_s: f64,
    v: f64,
    v_far: f64,
    far_m: f64,
    away_m: f64,
    away_s: f64,
    blind_m: f64,
    blind_s: f64,
    stop_m: f64,
    stop_s: f64,
    second_s: f64,
    /// How far from the prison they go after somebody who is not caught yet.
    leash_m: f64,
    /// How far they see a vehicle with its lights on, and in the dark.
    see_m: f64,
    dark_m: f64,
    /// Seconds from the start when they need not see to know.
    hot_s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct HackCfg {
    reach: f64,
    need_s: f64,
    band: f64,
    band_step: f64,
    chip: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct FreeCfg {
    spot: String,
    kind: String,
    livery: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Talk {
    npc: String,
    lines: Vec<String>,
    /// What the person tells for a mug of water or a chunk.
    give: String,
    after: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Note {
    spot: String,
    text: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct StashCfg {
    place: String,
    terminal: String,
    suit: String,
    /// The box with a key of the register.
    keys: String,
}

// ----- the state -----

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    /// Not a prisoner.
    #[default]
    None,
    /// From the gate to the cell, a guard ahead.
    Intake,
    /// Serving.
    Held,
    /// Caught: back to the cell with a guard.
    Escort,
    /// The time is out: the things, the way out.
    Served,
    /// Out by the old way, wanted.
    Escaped,
}

impl Phase {
    fn name(self) -> &'static str {
        match self {
            Phase::None => "none",
            Phase::Intake => "intake",
            Phase::Held => "held",
            Phase::Escort => "escort",
            Phase::Served => "served",
            Phase::Escaped => "escaped",
        }
    }
}

#[derive(Clone, Debug, Default)]
struct Door {
    id: String,
    solid: Solid,
    mid: V3,
    lock: String,
    open: bool,
}

#[derive(Clone, Debug, Default)]
pub struct Prison {
    cfg: Arc<Cfg>,
    on: bool,
    pub phase: Phase,
    pub sentence_s: f64,
    pub left_s: f64,
    /// Whole minutes served: the convicts of «Тишина» call them days.
    pub days: u32,
    served_s: f64,
    /// Seconds that work took off.
    pub merits: i64,
    pub caught: u32,
    /// The section of the player's eyes.
    pub here: String,
    /// The screws of the grate, 0…1 each.
    pub screws: Vec<f64>,
    /// The grate out of its frame, 0…1.
    pub off: f64,
    pub grate_open: bool,
    /// What the hands hold and when they did it last.
    hold: (String, f64),
    /// The old airlock: 0 pressed, 1 empty.
    pub lever: f64,
    pub lock_open: bool,
    mend: f64,
    /// The air machine runs until then.
    mend_until: f64,
    pub guards: Vec<Guard>,
    doors: Vec<Door>,
    light_m: f64,
    /// When the alarm was heard last and why.
    alarm: Option<(f64, String)>,
    guide: Option<usize>,
    pub hinted: bool,
    pub note: bool,
    /// How often the player was caught on the way out or got out, and whether
    /// they know the way: both outlive a term.
    pub tries: u32,
    known: bool,
    /// Seconds that the one who is led back runs from the one who leads.
    stray: f64,
    /// Where the staff's card and the register's keys lie at first.
    homes: BTreeMap<String, TLoc>,
    things_back: bool,
    /// The keycard and where it lies when nobody has it.
    card: Option<(String, TLoc)>,
    /// When the motor of a guards' vehicle started under the player.
    motor: Option<f64>,
    chase: Option<chase::Chase>,
    hack: Option<chase::Hack>,
    /// Records of the prison's own, while the law keeps none.
    own: Vec<(String, String)>,
    /// How many records the player erased.
    pub erased: usize,
    /// A start of the debugger in the middle: the officer keeps silent.
    quiet: bool,
    /// The body was within the walls since the sentence began: only then can
    /// it be out of them.
    within: bool,
    free_car: Option<usize>,
    /// Things given at the intake: a bag, a mug.
    kit: Vec<String>,
    said: BTreeMap<String, usize>,
    /// The meal, the count, the guard who looks away.
    day: day::Day,
    /// The last change of the sentence: {t, s, why}.
    last: Value,
    /// Free to walk the prison until the player leaves it.
    guest: bool,
}

impl Prison {
    pub fn new(_seed: u64, _r: &Region, places: &super::super::places::Places) -> Prison {
        let cfg: Cfg = serde_json::from_str(PRISON_JSON).expect("data/mvp-prison.json parses");
        let Some(pl) = places.get(&cfg.place) else {
            return Prison::default();
        };
        let mut p = Prison {
            on: true,
            screws: vec![0.0; cfg.grate.screws],
            ..Prison::default()
        };
        for s in &pl.spots {
            let id = s["id"].as_str().unwrap_or("").to_string();
            let Some(at) = local3(&s["pos"]) else {
                continue;
            };
            match s["kind"].as_str() {
                Some("guard") => p.guards.push(Guard::new(&id, s, at, &cfg)),
                Some("door") => {
                    let (Some(min), Some(max)) = (local3(&s["min"]), local3(&s["max"])) else {
                        continue;
                    };
                    let lock = match id.as_str() {
                        "old_lock_in" => "pressed",
                        "old_lock_out" => "empty",
                        _ => s["lock"].as_str().unwrap_or(""),
                    };
                    p.doors.push(Door {
                        solid: Solid {
                            id: id.clone(),
                            kind: "door".into(),
                            min,
                            max,
                        },
                        id,
                        mid: at,
                        lock: lock.into(),
                        open: false,
                    });
                }
                _ => {}
            }
        }
        p.cfg = Arc::new(cfg);
        p
    }

    /// Is the pump loud at `t`, and for how many seconds more (or until it is)?
    fn pump(&self, t: f64) -> (bool, f64) {
        let c = &self.cfg.pump;
        let s = t.rem_euclid(c.cycle_s.max(1.0));
        if s < c.loud_s {
            (true, c.loud_s - s)
        } else {
            (false, c.cycle_s - s)
        }
    }

    /// The grate in its frame, screwed on: once somebody tried it, with a
    /// screw in the fourth hole too.
    fn grate_shut(&mut self) {
        let n = self.cfg.grate.screws + usize::from(self.tries > 0);
        self.screws = vec![0.0; n];
        self.off = 0.0;
        self.grate_open = false;
    }

    fn section(&self, l: V3) -> Option<&Section> {
        self.cfg
            .sections
            .iter()
            .find(|s| (0..3).all(|i| l[i] >= s.min[i] && l[i] <= s.max[i]))
    }

    /// May the player open this door now?
    fn may(&self, lock: &str, card: bool) -> bool {
        let led = matches!(self.phase, Phase::Intake | Phase::Escort | Phase::Served);
        match lock {
            "" => true,
            "garrison" => led || self.guest,
            "keycard" => led || self.guest || card,
            "pressed" => self.lever < 0.02,
            "empty" => self.lock_open,
            _ => false,
        }
    }
}

/// The part's own data for the page (`region().prison`).
pub fn fixed() -> Value {
    serde_json::from_str(PRISON_JSON).unwrap_or(Value::Null)
}

/// Is this room one where a convict may be (the sentence runs there)?
fn inside(here: &str) -> bool {
    matches!(
        here,
        "cell" | "corridor" | "mess" | "wash" | "gallery" | "far_lock" | "far"
    )
}

/// Is a place-local point outside the walls of the yard?
fn outside(p: V3) -> bool {
    let over = p[1] > -1.0 && (p[0].abs() > 52.0 || p[2] < -56.0 || p[2] > 50.0);
    // The old workings end at 80 m; past them the plain may lie lower.
    over || p[0].hypot(p[2]) > 130.0
}

impl World {
    // ----- calls of the other parts -----

    /// The law hands the player over at the prison's gate with a sentence,
    /// seconds.
    pub(crate) fn prison_begin(&mut self, sentence_s: i64) {
        if !self.region.prison.on {
            return;
        }
        let cfg = self.region.prison.cfg.clone();
        // Into the locker first: what is in the bag of an earlier term, too.
        let n = self.thing_drop_all_to(&cfg.place, &cfg.locker);
        self.prison_calm();
        self.prison_search();
        self.prison_again();
        // The robe's helmet holds minutes, not an hour.
        let p = &mut self.region.person;
        p.air_max_s = cfg.air_s;
        p.air_s = p.air_s.min(cfg.air_s);
        let bag = json!({"name": "Рабочая сумка", "g": 700});
        let bag = self.thing_make("backpack", bag, TLoc::Back);
        let mug = json!({"name": "Кружка", "ml": 0});
        let mug = self.thing_make("cup", mug, TLoc::Pack);
        let left = (sentence_s as f64).clamp(1.0, cfg.cap_s);
        let s = &mut self.region.prison;
        s.phase = Phase::Intake;
        s.sentence_s = left;
        s.left_s = left;
        s.served_s = 0.0;
        s.days = 0;
        s.merits = 0;
        s.caught = 0;
        s.things_back = false;
        s.guest = false;
        s.kit = vec![bag, mug];
        s.within = false;
        s.guide = s.guards.iter().position(|g| g.id == "guard_gate");
        s.last = Value::Null;
        s.own.clear();
        if let Some(i) = s.guide {
            s.guards[i].lead();
        }
        let again = s.tries > 0;
        self.folk_manned(&cfg.place);
        self.fact(
            "prison_begin",
            json!({"sentence_s": left, "things": n, "locker": cfg.locker, "again": again}),
        );
        self.prison_say(if again { "begin_again" } else { "begin" });
    }

    /// Work in the prison takes seconds off the sentence.
    pub(crate) fn prison_merit(&mut self, seconds: i64, why: &str) {
        let t = self.t;
        let s = &mut self.region.prison;
        if s.phase != Phase::Held || seconds <= 0 {
            return;
        }
        s.merits += seconds;
        s.left_s = (s.left_s - seconds as f64).max(0.0);
        s.last = json!({"t": t, "s": -seconds, "why": why});
        let left = s.left_s;
        self.fact(
            "merit",
            json!({"seconds": seconds, "why": why, "left_s": left}),
        );
    }

    /// Is the player a prisoner now?
    pub(crate) fn prison_holds(&self) -> bool {
        matches!(
            self.region.prison.phase,
            Phase::Intake | Phase::Held | Phase::Escort
        )
    }

    /// Why the things at the intake are not given out now.
    fn prison_keeps(&self) -> Option<String> {
        let left = self.region.prison.left_s.ceil() as i64;
        let (m, s) = (left / 60, left % 60);
        self.prison_holds()
            .then(|| format!("вещи отдадут, когда выйдет срок: {m}:{s:02}"))
    }

    /// The same for one thing (`thing_take`): what lies in the intake's locker
    /// is not taken out by a prisoner's own hand.
    pub(crate) fn prison_locks(&self, at: &TLoc) -> Option<String> {
        let c = &self.region.prison.cfg;
        let there =
            matches!(at, TLoc::Locker { place, id } if *place == c.place && *id == c.locker);
        self.prison_keeps().filter(|_| there)
    }

    // ----- small helpers -----

    fn prison_say(&mut self, key: &str) {
        if self.region.prison.quiet {
            return;
        }
        let Some([who, text]) = self.region.prison.cfg.say.get(key).cloned() else {
            return;
        };
        self.message(&who, &text, "prison");
    }

    /// The work bag off the back, so that one's own pack has its place there;
    /// what is in it stays in it. Answers its id.
    fn prison_bag_off(&mut self) -> Option<String> {
        let on = |id: &&String| self.thing(id).is_some_and(|t| t.loc == TLoc::Back);
        let id = self.region.prison.kit.iter().find(on).cloned()?;
        self.thing_move(&id, TLoc::Gone);
        Some(id)
    }

    /// A thing of the prison's own is handed in. What somebody has put into it
    /// is not the prison's: it goes onto the person, or to the feet. One that
    /// was carried off and lies on the road stays there, with all that is in it.
    fn prison_kit_back(&mut self, id: &str) {
        let Some(t) = self.thing(id) else { return };
        let walls = self.places.get(&self.region.prison.cfg.place);
        let here = t.carried()
            || walls.is_some_and(|p| {
                let at = self.thing_pos(&t);
                at.is_none_or(|q| dist(p.frame.origin, q) < p.radius + 30.0)
            });
        if !here {
            return;
        }
        let lies = matches!(t.loc, TLoc::World { .. }).then(|| t.loc.clone());
        self.thing_move(id, TLoc::Gone);
        let bag = TLoc::Box { id: id.into() };
        let of = |t: &&Thing| t.loc == bag;
        let list: Vec<Thing> = (self.region.person.things.iter().filter(of).cloned()).collect();
        for x in list {
            let to = lies.clone().or_else(|| self.stow_place(&x)).or_else(|| {
                let pos = self.surface_under(self.region.person.eyes?, 0.3).pos;
                Some(TLoc::World { pos, yaw: 0.0 })
            });
            if let Some(to) = to {
                self.thing_move(&x.id, to);
            }
        }
        self.thing_gone(id, "сдано");
    }

    /// Everything as before anybody came: guards at their posts, the grate in
    /// its frame, no alarm, no chase.
    fn prison_calm(&mut self) {
        self.prison_card_back();
        if let Some(c) = self.region.prison.chase.take() {
            for i in c.cars {
                self.prison_car_home(i);
            }
        }
        for id in std::mem::take(&mut self.region.prison.kit) {
            self.prison_kit_back(&id);
        }
        let s = &mut self.region.prison;
        let health = s.cfg.guard.health;
        for g in s.guards.iter_mut() {
            g.reset(health);
        }
        s.grate_shut();
        s.lever = 0.0;
        s.lock_open = false;
        s.mend = 0.0;
        s.mend_until = 0.0;
        s.light_m = 0.0;
        s.alarm = None;
        s.guide = None;
        s.motor = None;
        s.hack = None;
        s.hinted = s.known;
        s.stray = 0.0;
        s.said.clear();
        s.day = day::Day::default();
        s.phase = Phase::None;
    }

    /// The debugger takes the player elsewhere in the middle of a term: the
    /// term ends without a word, the own things and the own air are back.
    /// Else the next look of the guards would call it an escape.
    pub(crate) fn prison_forget(&mut self) {
        let s = &mut self.region.prison;
        (s.tries, s.known, s.note) = (0, false, false);
        if s.phase == Phase::None {
            return;
        }
        self.prison_bag_off();
        for l in ["intake_locker", "gate_things"] {
            self.thing_take_all_from("prison", l);
        }
        self.prison_calm();
        let max = self.region.data.needs.suit_air_min * 60.0;
        let p = &mut self.region.person;
        p.air_max_s = max;
        p.air_s = max;
    }

    /// Does the person carry a card of these doors: the one off the desk, or
    /// a guard's own? A pass of another place opens nothing here.
    fn prison_card(&self) -> bool {
        let desk = self.region.prison.card.as_ref().map(|c| c.0.as_str());
        let mut cards =
            (self.region.person.things.iter()).filter(|t| t.kind == "keycard" && t.carried());
        cards.any(|t| {
            let own = t.module.as_ref().is_some_and(|m| m["place"] == "prison");
            own || desk == Some(t.id.as_str())
        })
    }

    /// The keycard lies on the guards' desk again.
    fn prison_card_back(&mut self) {
        let Some((id, home)) = self.region.prison.card.clone() else {
            return;
        };
        if self.thing(&id).is_some_and(|t| t.loc != home) {
            self.thing_move(&id, home);
        }
    }

    /// The player's eyes and feet in the prison's coordinates.
    fn prison_body(&self) -> Option<(V3, V3)> {
        let e = self.region.person.eyes?;
        let pl = self.places.get(&self.region.prison.cfg.place)?;
        let l = pl.frame.to_local(e);
        let h = if self.region.person.crouch { 1.0 } else { EYE };
        Some((l, [l[0], l[1] - h, l[2]]))
    }

    // ----- the clock -----

    pub(crate) fn prison_tick(&mut self, dt: f64) {
        if !self.region.prison.on {
            return;
        }
        let Some((eyes, feet)) = self.prison_body() else {
            return;
        };
        let far = len(eyes);
        let gone = outside(feet);
        let s = &mut self.region.prison;
        s.within |= !gone && far < 120.0;
        let out = gone && s.within;
        let sec = s.section(eyes).map(|x| (x.id.clone(), x.watch));
        // Between two boxes (in a wall's thickness) the last one still counts.
        if out {
            s.here.clear();
        } else if let Some((id, _)) = &sec
            && s.here != *id
        {
            s.here = id.clone();
        }
        let here = s.here.clone();
        // The old lock fills again behind who has left it: its inner door holds
        // against an empty chamber, and the second way out would end there.
        let by_lock = matches!(here.as_str(), "crawl" | "well" | "lock" | "tunnel");
        if s.lock_open && !by_lock {
            s.lock_open = false;
            s.lever = 0.0;
            self.fact("old_lock", json!({"open": false}));
        }
        let s = &mut self.region.prison;
        // The keycard's home is where it lies at first.
        if s.card.is_none() {
            let things = &self.region.person.things;
            let card = things
                .iter()
                .find(|t| t.kind == "keycard" && matches!(t.loc, TLoc::World { .. }))
                .map(|t| (t.id.clone(), t.loc.clone()));
            self.region.prison.card = card;
            self.prison_homes();
        }
        if far < 420.0 {
            let watch = !out && sec.is_some_and(|x| x.1);
            self.prison_doors(feet);
            self.prison_guards(dt, eyes, feet, watch);
            self.prison_light(dt, eyes, feet, &here);
            self.prison_cars(feet);
        }
        match self.region.prison.phase {
            Phase::Intake | Phase::Escort if out => {
                self.prison_alarm("ушёл из-под конвоя");
                self.prison_out();
            }
            Phase::Intake | Phase::Escort => self.prison_led(dt, &here, feet),
            Phase::Held => {
                self.prison_day(dt, &here, feet);
                self.prison_serve(dt, &here, out);
            }
            Phase::Served => {
                if out || matches!(here.as_str(), "yard" | "gatehouse") {
                    self.prison_let_go();
                }
            }
            Phase::Escaped => self.prison_chase(dt),
            Phase::None => {
                if self.region.prison.guest && far > 260.0 {
                    self.region.prison.guest = false;
                }
            }
        }
        self.prison_hack_run(dt);
        // The alarm goes quiet when nobody runs after anybody for a while.
        let t = self.t;
        let s = &mut self.region.prison;
        let calm = s.cfg.guard.calm_s;
        let busy = s.guards.iter().any(|g| g.duty == Duty::Chase);
        if let Some((t0, _)) = &mut s.alarm {
            if busy {
                *t0 = t;
            } else if t - *t0 > calm {
                s.alarm = None;
            }
        }
    }

    /// On the way to the cell with a guard ahead: it ends at the cell's own
    /// door, or where the one led went to work without the guard.
    fn prison_led(&mut self, dt: f64, here: &str, feet: V3) {
        if self.prison_strays(dt, feet) {
            return;
        }
        let cell = self.region.prison.cfg.nodes.get("corr_w");
        let door = cell.is_some_and(|c| (c[0] - feet[0]).hypot(c[2] - feet[2]) < 4.0);
        let first = self.region.prison.phase == Phase::Intake;
        // Who is caught in the showers is led out of them.
        if !(door || matches!(here, "cell" | "mess" | "gallery") || (first && here == "wash")) {
            return;
        }
        self.region.prison.phase = Phase::Held;
        self.fact("prison_cell", json!({"first": first}));
        if first {
            let again = self.region.prison.tries > 0;
            self.prison_say(if again { "rules_again" } else { "rules" });
        } else if self.region.prison.caught == 1 {
            // What is different now is told once, by the one who made it so.
            self.prison_say("back");
        }
        self.story_done("law_cell");
    }

    /// The sentence runs where a convict may be.
    fn prison_serve(&mut self, dt: f64, here: &str, out: bool) {
        if out {
            self.prison_out();
            return;
        }
        let cfg = self.region.prison.cfg.clone();
        let t = self.t;
        let inside = inside(here);
        let s = &mut self.region.prison;
        if inside {
            s.left_s = (s.left_s - dt).max(0.0);
            s.served_s += dt;
            s.days = (s.served_s / 60.0) as u32;
        }
        // The air machine stops again after its time.
        if s.mend >= 1.0 && t > s.mend_until {
            s.mend = 0.0;
            self.fact("air_machine", json!({"runs": false}));
        }
        // A guards' vehicle starts under the player: the alarm follows.
        let fleet = &self.region.fleet;
        let driving = fleet
            .player
            .is_some_and(|(i, seat)| seat == 0 && fleet.cars[i].owner == cfg.place);
        let s = &mut self.region.prison;
        if !driving {
            s.motor = None;
        } else if let Some(m) = s.motor {
            if s.alarm.is_none() && t - m > cfg.chase.motor_s {
                self.prison_alarm("пропал вездеход");
            }
        } else {
            s.motor = Some(t);
        }
        if inside && self.region.prison.left_s <= 0.0 {
            self.region.prison.phase = Phase::Served;
            let merits = self.region.prison.merits;
            self.fact("prison_served", json!({"merits": merits}));
            self.prison_say("served");
            self.prison_free_car();
        }
    }

    /// A rover to get home with, outside the gate, before the player is there.
    fn prison_free_car(&mut self) {
        let cfg = self.region.prison.cfg.clone();
        let Some((s, at)) = self.spot(&cfg.place, &cfg.free.spot) else {
            return;
        };
        let xz = self.region.geo.xz(at);
        let yaw = self.prison_yaw(s["yaw"].as_f64().unwrap_or(0.0));
        let old = self.region.prison.free_car.filter(|i| {
            let c = &self.region.fleet.cars[*i];
            c.rented && !c.wreck && self.region.fleet.player.is_none_or(|p| p.0 != *i)
        });
        let i = match old {
            Some(i) => {
                self.fleet_place(i, xz[0], xz[1], yaw);
                i
            }
            None => {
                let f = &cfg.free;
                self.fleet_spawn(&f.kind, &f.livery, "garage", xz[0], xz[1], yaw)
            }
        };
        let c = &mut self.region.fleet.cars[i];
        c.rented = true;
        c.locked = false;
        c.energy = 100.0;
        self.region.prison.free_car = Some(i);
    }

    /// A yaw of the place in degrees → the district's in radians.
    fn prison_yaw(&self, deg: f64) -> f64 {
        let base = self.region.data.node("prison").map_or(0.0, |n| n.yaw);
        (deg + base).to_radians()
    }

    /// Served, and out in the yard: free.
    fn prison_let_go(&mut self) {
        let cfg = self.region.prison.cfg.clone();
        let s = &mut self.region.prison;
        s.phase = Phase::None;
        s.guest = true;
        s.guide = None;
        let max = self.region.data.needs.suit_air_min * 60.0;
        let p = &mut self.region.person;
        p.air_max_s = max;
        p.air_s = max;
        self.fact("prison_free", json!({"how": "served"}));
        self.prison_say("free");
        // What was not taken waits at the gate.
        self.prison_things_to_gate(&cfg);
        self.law_release("served");
        self.story_done("law_free");
    }

    fn prison_things_to_gate(&mut self, cfg: &Cfg) {
        let mine = |l: &TLoc| matches!(l, TLoc::Locker { place, id } if *place == cfg.place && *id == cfg.locker);
        let list = &self.region.person.things;
        let ids: Vec<String> = list
            .iter()
            .filter(|t| mine(&t.loc))
            .map(|t| t.id.clone())
            .collect();
        for id in ids {
            let to = TLoc::Locker {
                place: cfg.place.clone(),
                id: "gate_things".into(),
            };
            self.thing_move(&id, to);
        }
    }

    /// The walls are behind: an escape, a record, a chase.
    fn prison_out(&mut self) {
        let cfg = self.region.prison.cfg.clone();
        let at = self.region.person.eyes.unwrap_or_default();
        let s = &mut self.region.prison;
        let quiet = s.alarm.is_none();
        // Who slips away at the gate has not been inside yet.
        let slipped = s.phase == Phase::Intake;
        s.phase = Phase::Escaped;
        s.guide = None;
        // Who left unseen has a head start.
        s.chase = Some(chase::Chase::after(if quiet {
            cfg.chase.motor_s
        } else {
            4.0
        }));
        self.fact("prison_free", json!({"how": "escaped"}));
        for (org, d) in &cfg.rep {
            self.law_rep(org, *d, "побег из «Тишины»");
        }
        self.law_crime("escape", "garrison", at, "побег из «Тишины»");
        self.law_release("escaped");
        if self.law_records().is_empty() {
            self.region.prison.own = vec![
                ("own:first".into(), "Нарушение, за которое был срок".into()),
                ("own:escape".into(), "Побег из «Тишины»".into()),
            ];
        }
        if !slipped {
            let s = &mut self.region.prison;
            s.tries += 1;
            s.known = true;
            self.story_done("law_out");
        }
        self.prison_say("out");
    }

    // ----- acts -----

    pub(crate) fn prison_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        if !self.region.prison.on {
            return None;
        }
        Some(match kind {
            "prison_hold" => self.a_prison_hold(a),
            "prison_talk" => self.a_prison_talk(a, false),
            "prison_give" => self.a_prison_talk(a, true),
            "prison_note" => self.a_prison_note(a),
            "prison_kiosk" => self.a_prison_kiosk(a),
            "prison_meal" => self.a_prison_meal(a),
            "prison_under" => self.a_prison_under(a),
            "prison_things" => self.a_prison_things(a),
            "prison_suit" => self.a_prison_suit(a),
            "prison_hack" => self.a_prison_hack(a),
            _ => return None,
        })
    }

    /// Is the actor within `reach` of a spot? Else why not.
    fn prison_reach(&self, a: &Value, place: &str, spot: &str, reach: f64) -> Res<V3> {
        let p = self.actor_pos(a)?;
        let (_, at) = self.spot(place, spot).ok_or("здесь такого нет")?;
        let d = dist(at, p);
        if d > reach {
            return Err(format!("далеко: {d:.1} м, нужно {reach} м"));
        }
        Ok(at)
    }

    /// `prison_hold {what}`: called again and again while E is held; the core
    /// counts the seconds. `screw` (the grate, only while the pump is loud),
    /// `lever` (the old airlock), `mend` (the air machine).
    fn a_prison_hold(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let what = a["what"].as_str().ok_or("нет what")?.to_string();
        let spot = match what.as_str() {
            "screw" => &cfg.grate.spot,
            "lever" => &cfg.lever.spot,
            "mend" => &cfg.mend.spot,
            _ => return Err("здесь нечего держать".into()),
        };
        self.prison_reach(a, &cfg.place, spot, REACH)?;
        let now = self.t;
        let (was, t0) = self.region.prison.hold.clone();
        let dt = if was == what {
            (now - t0).clamp(0.0, HOLD_MAX)
        } else {
            0.0
        };
        self.region.prison.hold = (what.clone(), now);
        match what.as_str() {
            "screw" => self.hold_screw(dt, &cfg),
            "lever" => {
                let s = &mut self.region.prison;
                if s.lock_open {
                    return Err("воздух стравлен, дверь открыта".into());
                }
                s.lever = (s.lever + dt / cfg.lever.hold_s).min(1.0);
                let k = s.lever;
                if k >= 1.0 {
                    s.lock_open = true;
                    self.fact("old_lock", json!({"open": true}));
                }
                Ok(json!({"k": k, "done": k >= 1.0}))
            }
            _ => {
                let s = &mut self.region.prison;
                if s.mend >= 1.0 {
                    return Err("машина работает".into());
                }
                s.mend = (s.mend + dt / cfg.mend.hold_s).min(1.0);
                let k = s.mend;
                if k >= 1.0 {
                    s.mend_until = now + cfg.mend.every_s;
                    self.fact("air_machine", json!({"runs": true}));
                    self.prison_merit(cfg.mend.merit_s, "починена воздушная машина");
                }
                Ok(json!({"k": k, "done": k >= 1.0}))
            }
        }
    }

    fn hold_screw(&mut self, dt: f64, cfg: &Cfg) -> Res<Value> {
        let (loud, wait) = self.region.prison.pump(self.t);
        let wrench = self.thing_in_hand().is_some_and(|t| t.kind == "wrench");
        let s = &mut self.region.prison;
        if s.grate_open {
            return Err("решётка снята".into());
        }
        if !loud {
            return Err(format!("тихо, услышат: насос заревёт через {wait:.0} с"));
        }
        let need = if wrench {
            cfg.grate.wrench_s
        } else {
            cfg.grate.screw_s
        };
        if let Some(k) = s.screws.iter_mut().find(|k| **k < 1.0) {
            *k = (*k + dt / need).min(1.0);
            let k = *k;
            let left = s.screws.iter().filter(|k| **k < 1.0).count();
            if k >= 1.0 {
                self.fact("screw_out", json!({"left": left}));
            }
            return Ok(json!({"k": k, "left": left, "done": false}));
        }
        s.off = (s.off + dt / cfg.grate.off_s).min(1.0);
        let k = s.off;
        if k >= 1.0 {
            s.grate_open = true;
            s.known = true;
            self.fact("grate_open", json!({}));
            self.story_done("law_grate");
        }
        Ok(json!({"k": k, "left": 0, "done": k >= 1.0}))
    }

    /// `prison_talk {npc}`, `prison_give {npc}`: a word with somebody within
    /// reach of a voice; a mug of water or a chunk for what they know.
    fn a_prison_talk(&mut self, a: &Value, give: bool) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let npc = a["npc"].as_str().ok_or("нет npc")?.to_string();
        if npc.starts_with("guard_") {
            return self.prison_guard_talk(a, give);
        }
        let t = cfg.talk.iter().find(|t| t.npc == npc).ok_or("молчит")?;
        let place = if npc.starts_with("stash") {
            &cfg.stash.place
        } else {
            &cfg.place
        };
        self.prison_reach(a, place, &npc, 3.2)?;
        if !self.folk_there(place, &npc) {
            return Err("ответить некому".into());
        }
        let who = self
            .spot(place, &npc)
            .and_then(|s| s.0["name"].as_str().map(str::to_string))
            .unwrap_or_default();
        let knows = !t.give.is_empty();
        if give && knows && !self.region.prison.hinted {
            let h = self.thing_in_hand().ok_or("в руке ничего нет")?;
            if h.ml >= 150 {
                if let Some(x) = self.region.person.get_mut(&h.id) {
                    x.ml = 0;
                }
                self.fact("gave", json!({"to": npc, "thing": h.id, "ml": h.ml}));
            } else if h.kind == "chunk" {
                self.thing_gone(&h.id, "отдано за разговор");
            } else {
                return Err("ему нужна вода или кусок руды".into());
            }
            self.region.prison.hinted = true;
            self.region.prison.known = true;
            self.message(&who, &t.give, "prison");
            return Ok(json!({"who": who, "text": t.give, "hint": true}));
        }
        let list = if knows && self.region.prison.hinted {
            &t.after
        } else {
            &t.lines
        };
        let n = self.region.prison.said.entry(npc).or_insert(0);
        let text = list
            .get(*n % list.len().max(1))
            .cloned()
            .unwrap_or_default();
        *n += 1;
        Ok(json!({"who": who, "text": text, "hint": false}))
    }

    /// `prison_note {}`: read what the old fugitive wrote.
    fn a_prison_note(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        self.prison_reach(a, &cfg.place, &cfg.note.spot, 3.0)?;
        if !self.region.prison.note {
            self.region.prison.note = true;
            self.message("Записка беглеца", &cfg.note.text.join(" "), "prison");
        }
        Ok(json!({"text": cfg.note.text}))
    }

    /// `prison_kiosk {thing}` at the convict's desk or the stall: paid in
    /// seconds of the sentence.
    fn a_prison_kiosk(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let p = self.actor_pos(a)?;
        self.at_terminal_within(p, "prison", 2.8)?;
        if self.region.prison.phase != Phase::Held {
            return Err("ларёк только для заключённых".into());
        }
        let kind = a["thing"].as_str().ok_or("нет thing")?;
        let w = cfg
            .kiosk
            .iter()
            .find(|w| w.thing == kind)
            .ok_or("такого здесь нет")?;
        if self.region.prison.left_s + w.s > cfg.cap_s {
            return Err("срок больше некуда".into());
        }
        let t = self.t;
        let s = &mut self.region.prison;
        s.left_s += w.s;
        s.last = json!({"t": t, "s": w.s, "why": w.name});
        let left = s.left_s;
        let id = self.thing_make(kind, Value::Null, TLoc::Gone);
        self.thing_give(&id);
        self.fact(
            "kiosk",
            json!({"thing": id, "kind": kind, "seconds": w.s, "left_s": left}),
        );
        Ok(json!({"thing": id, "seconds": w.s, "left_s": left}))
    }

    /// `prison_things {}`: one's own things back, at the intake after the
    /// sentence or at the gate when the register is clean.
    fn a_prison_things(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let near = |id: &str| self.prison_reach(a, &cfg.place, id, REACH).is_ok();
        let locker = if near(&cfg.locker) {
            cfg.locker.clone()
        } else if near("gate_things") {
            "gate_things".to_string()
        } else {
            return Err("вещи в шкафу приёмной".into());
        };
        if let Some(why) = self.prison_keeps() {
            return Err(why);
        }
        // The work bag stays here when there is a pack of one's own.
        let bag = self.prison_bag_off();
        let kit = std::mem::take(&mut self.region.prison.kit);
        let n = self.thing_take_all_from(&cfg.place, &locker);
        if let Some(id) = bag {
            if self.region.person.back().is_some() {
                // The mug that came with the bag goes with it.
                let at = TLoc::Box { id: id.clone() };
                for x in kit.iter().filter(|x| **x != id) {
                    if self.thing(x).is_some_and(|t| t.loc == at) {
                        self.thing_gone(x, "сдано");
                    }
                }
                self.prison_kit_back(&id);
            } else {
                self.thing_move(&id, TLoc::Back);
            }
        }
        self.region.prison.things_back = true;
        let max = self.region.data.needs.suit_air_min * 60.0;
        let p = &mut self.region.person;
        p.air_max_s = max;
        p.air_s = max;
        self.fact("things_back", json!({"things": n, "locker": locker}));
        Ok(json!({"things": n}))
    }

    /// `prison_suit {}` at the stash: a suit with air for an hour instead of
    /// the robe.
    fn a_prison_suit(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        self.prison_reach(a, &cfg.stash.place, &cfg.stash.suit, REACH)?;
        let max = self.region.data.needs.suit_air_min * 60.0;
        let p = &mut self.region.person;
        if p.air_max_s >= max {
            return Err("ваш скафандр не хуже".into());
        }
        p.air_max_s = max;
        p.air_s = max;
        self.fact("suit", json!({"air_s": max}));
        Ok(json!({"air_s": max}))
    }

    // ----- the page's side -----

    pub(crate) fn prison_json(&self) -> Value {
        let s = &self.region.prison;
        if !s.on {
            return json!({});
        }
        let (loud, wait) = s.pump(self.t);
        let section = s.cfg.sections.iter().find(|x| x.id == s.here);
        let p = &self.region.person;
        let card = self.prison_card();
        let guards: Vec<Value> = s.guards.iter().map(Guard::json).collect();
        let locked: Vec<&str> = s
            .doors
            .iter()
            .filter(|d| !s.may(&d.lock, card))
            .map(|d| d.id.as_str())
            .collect();
        let records: Vec<Value> = self
            .prison_records()
            .into_iter()
            .map(|(id, what)| json!({"id": id, "what": what}))
            .collect();
        let alarm = s.alarm.as_ref();
        json!({
            "phase": s.phase.name(), "held": self.prison_holds(),
            "sentence_s": s.sentence_s, "left_s": s.left_s, "merits": s.merits, "caught": s.caught,
            "day": s.days + 1,
            "section": s.here, "place_now": section.map_or("", |x| x.name.as_str()),
            "watched": section.is_some_and(|x| x.watch),
            "pump": {"loud": loud, "left_s": wait},
            "screws": s.screws, "grate": {"k": s.off, "open": s.grate_open},
            "lever": {"k": s.lever, "open": s.lock_open},
            "mend": {"k": s.mend, "runs": s.mend >= 1.0, "left_s": (s.mend_until - self.t).max(0.0)},
            "air_s": p.air_s, "air_max_s": p.air_max_s,
            "alarm": alarm.map(|a| json!({"t": self.t - a.0, "why": a.1})),
            "guards": guards, "guide": s.guide.map(|i| s.guards[i].id.clone()),
            "light": s.light_m, "locked": locked,
            "card": card, "hinted": s.hinted, "note": s.note, "things_back": s.things_back,
            "chase": self.chase_json(), "hack": self.hack_json(), "records": records, "erased": s.erased,
            "robe": self.prison_holds() || (s.on && p.air_max_s <= s.cfg.air_s + 1.0),
            "last": s.last, "next": self.next_json(), "tries": s.tries, "peek": self.peek_json(), "day": self.day_json(),
        })
    }

    // ----- the debugger -----

    pub(crate) fn prison_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "story_prison" || stage == "start" || !self.region.prison.on {
            return None;
        }
        self.fleet_player_out();
        self.prison_forget();
        self.prison_calm();
        for i in 0..self.region.fleet.cars.len() {
            if self.region.fleet.cars[i].owner == "prison" {
                self.prison_car_home(i);
            }
        }
        // Whatever an earlier start left in the lockers is worn again first.
        for l in ["intake_locker", "gate_things"] {
            self.thing_take_all_from("prison", l);
        }
        self.region.prison.erased = 0;
        self.prison_homes();
        if let Some(i) = self.region.story.index("prison") {
            self.region.story.runs[i].status = "open".into();
        }
        let _ = self.story_begin("prison");
        self.story_done("law_wanted");
        self.story_done("law_arrest");
        // A start in the middle does not hear the officer at the gate again.
        self.region.prison.quiet = stage != "intake";
        self.prison_begin(480);
        self.region.prison.quiet = false;
        if stage == "intake" {
            return Some(Ok(json!({"place": "prison", "spot": "gate_yard"})));
        }
        self.story_done("law_cell");
        let s = &mut self.region.prison;
        s.phase = Phase::Held;
        s.here = "cell".into();
        s.guide = None;
        let health = s.cfg.guard.health;
        for g in s.guards.iter_mut() {
            g.reset(health);
            g.at_post();
        }
        let p = &mut self.region.person;
        p.water = p.water.max(60.0);
        p.air_s = p.air_max_s;
        if matches!(
            stage,
            "tunnel" | "office" | "yard" | "caught" | "day" | "chase" | "stash"
        ) {
            p.air_s = 240.0;
            let s = &mut self.region.prison;
            s.here = "tunnel".into();
            s.hinted = true;
            s.known = true;
            s.screws = vec![1.0; s.cfg.grate.screws];
            s.off = 1.0;
            s.grate_open = true;
            if stage == "tunnel" {
                s.lever = 1.0;
                s.lock_open = true;
            }
            self.story_done("law_grate");
        }
        if matches!(stage, "yard" | "chase") {
            self.prison_find_card();
        }
        Some(self.prison_stage(stage))
    }

    fn prison_stage(&mut self, stage: &str) -> Res<Value> {
        match stage {
            "grate" => {
                self.region.prison.hinted = true;
                self.region.prison.known = true;
                Ok(json!({"place": "prison", "spot": "prison_grate"}))
            }
            "chase" => {
                let i = self.fleet_index("v_rover3").ok_or("нет вездехода")?;
                let pl = self.places.get("prison").ok_or("нет тюрьмы")?;
                let at = pl.frame.to_system([0.0, 0.0, 62.0]);
                let xz = self.region.geo.xz(at);
                let yaw = self.prison_yaw(180.0);
                self.fleet_place(i, xz[0], xz[1], yaw);
                let c = &mut self.region.fleet.cars[i];
                c.locked = false;
                self.region.prison.alarm = Some((self.t, "пропал вездеход".into()));
                self.region.prison.within = true;
                Ok(json!({"car": "v_rover3", "seat": 0, "idx": i}))
            }
            // As if the first try had ended in the yard: in the cell again.
            "caught" => {
                self.prison_find_card();
                self.prison_taken();
                let s = &mut self.region.prison;
                s.here = "cell".into();
                s.left_s = s.cfg.cap_s;
                Ok(json!({"place": "prison", "bed": "prison_bed_1"}))
            }
            // The same, a few seconds before the meal, in the mess.
            "day" => {
                self.prison_find_card();
                self.prison_taken();
                self.prison_day_at(8.0);
                let s = &mut self.region.prison;
                s.here = "mess".into();
                s.left_s = 600.0;
                Ok(json!({"place": "prison", "spot": "prison_desk"}))
            }
            "stash" => {
                self.prison_out();
                let s = &mut self.region.prison;
                s.chase = None;
                s.alarm = None;
                s.note = true;
                self.story_done("law_away");
                let id = self.thing_make("chip", Value::Null, TLoc::Belt { slot: 0 });
                self.region.prison.kit.push(id);
                Ok(json!({"place": "stash", "terminal": "stash_registry"}))
            }
            "served" => {
                self.region.prison.left_s = 6.0;
                self.region.prison.merits = 240;
                Ok(json!({"place": "prison", "bed": "prison_bed_1"}))
            }
            _ => Ok(json!({"place": "prison", "stage": stage})),
        }
    }

    /// The keycard from the desk into the pocket (the debugger).
    fn prison_find_card(&mut self) {
        let list = &self.region.person.things;
        let card = list
            .iter()
            .find(|t| t.kind == "keycard")
            .map(|t| (t.id.clone(), t.loc.clone()));
        if let Some((id, loc)) = card {
            if self.region.prison.card.is_none() {
                self.region.prison.card = Some((id.clone(), loc));
            }
            self.thing_move(&id, TLoc::Belt { slot: 0 });
        }
    }
}

/// The straight line from a to b: (its unit, its length).
fn line(a: V3, b: V3) -> (V3, f64) {
    let v = sub(b, a);
    (norm(v), len(v))
}

#[cfg(test)]
mod tests;
