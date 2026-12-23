//! What a place sees and minds (ADR 0094). Alex, 2026-12-23: «нет ограничений
//! на ношение, доставание и прицеливание оружия на публике. Пусть система
//! безопасности также живёт за счёт детекторов и камер».
//!
//! - A place has a rule about weapons: `free`, `carried` (worn openly, never in
//!   the hand) or `packed` (not on view). A weapon in the hand that somebody
//!   SEES is minded: a warning, five seconds to put it away, then a deed of the
//!   law ([`World::law_deed`]) and the guard's drone. Whom one aims at for a
//!   second is threatened.
//! - A camera is a thing on a wall that turns, reports after a delay, now and
//!   then does not make it out, and can be bought; a cover, a shot or its box
//!   put it out, and somebody on duty comes to look (`watch/duty.rs`).
//! - A frame at an entrance feels weapons, blasts, stolen and forbidden things
//!   in the bags of who walks through it (`watch/frames.rs`).
//!
//! What nobody and nothing sees is not known: every deed goes through the
//! witnesses of the law. The numbers, the places and the lines are in
//! `data/mvp-watch.json`; each camera and each frame has four knobs there:
//! coverage, delay, accuracy, honesty. Decided by the agent, Лёша не смотрел.
use super::super::World;
use super::super::economy::Res;
use super::super::flight::{LandedOn, Mode};
use super::super::impact::DEFENCE_S;
use super::super::math::{V3, add, dist, dot, len, mad, norm, scale, sub};
use super::super::noise::{hash3, unit};
use super::super::places::{Place, Places};
use super::super::terrain::{MOON_CENTER, R_M};
use super::law::Witness;
use super::local3;
use super::person::{TLoc, in_box};
use super::squads::Side;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

mod duty;
mod frames;
#[cfg(test)]
mod tests;
pub use duty::{Duty, DutyDef};
pub use frames::{Found, FrameDef, Gate, PostDef};

/// The part's data compiled into the core.
pub const WATCH_JSON: &str = include_str!("../../../data/mvp-watch.json");

/// The debugger's starts of the scenario `watch`: with the carbine in the
/// city's court; before the frame of «Перевал» with a pistol in the pack; at
/// the box of its cameras round the corner; at the city's inspection with a
/// forbidden key; at the box of the court's cameras; in the station's lobby; at
/// the door of the prison's gate room.
pub const STAGES: &[&str] = &[
    "court", "frame", "round", "gate", "blind", "station", "prison",
];

/// Seconds between two looks of everything that watches.
const LOOK: f64 = 0.2;
/// How far the lens stands out of the wall and hangs under its bracket.
const LENS: (f64, f64) = (0.36, 0.14);
/// The page tells of the hand several times a second; older news is no news.
const HAND_S: f64 = 1.2;
/// A camera follows somebody so fast, radians a second, and turns so much
/// farther for it than on its round, degrees.
const FOLLOW: f64 = 1.1;
const FARTHER: f64 = 22.0;
/// After a fight with raiders nobody asks for so long why the weapon is out.
const AFTER_RAID_S: f64 = 30.0;

// ---------------------------------------------------------------- the data

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Numbers {
    /// Seconds to put a weapon away, and for who was told a short while ago.
    pub putaway_s: f64,
    pub patience_s: f64,
    /// Seconds to hide what is worn on view where that is not allowed; one
    /// record in so long.
    pub open_s: f64,
    pub open_every_s: f64,
    pub notice_s: f64,
    /// Seconds out of sight in which the count goes on.
    pub calm_s: f64,
    pub forget_s: f64,
    /// Aiming at somebody over the sights, or pointing at them from near by.
    pub aim_s: f64,
    pub aim_m: f64,
    pub point_s: f64,
    pub point_m: f64,
    pub aim_again_s: f64,
    /// How far a hand reaches from the eyes.
    pub reach: f64,
    /// To the frame, to show the bag there; seconds that are given for it.
    pub bag_m: f64,
    pub bag_s: f64,
    pub open_ask_s: f64,
    /// Who is so far behind the frame has run.
    pub run_m: f64,
    pub round_s: f64,
    /// When a covered and a shot camera is noticed, and when a shot one is
    /// changed at the latest; without anybody on duty the box is switched on
    /// from afar.
    pub cover_notice_s: f64,
    pub shot_notice_s: f64,
    pub shot_back_s: f64,
    pub far_fix_s: f64,
    /// The hands' own time, for the page.
    pub cut_s: f64,
    pub cover_s: f64,
    /// So many batteries may lie in a bag.
    pub ammo_max: usize,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RuleDef {
    pub name: String,
    /// A weapon in the hand is minded; a weapon on view is minded.
    pub drawn: bool,
    pub open: bool,
}

/// A place that minds something.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SiteDef {
    pub name: String,
    pub org: String,
    pub rule: String,
    pub radius: f64,
    /// Who speaks for its loudspeakers.
    pub voice: String,
}

/// A part of a place with a rule of its own.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ZoneDef {
    pub id: String,
    pub place: String,
    pub name: String,
    pub rule: String,
    /// Rooms of the place's data by their ids, and boxes `[x0, y0, z0, x1, y1, z1]`.
    pub rooms: Vec<String>,
    pub boxes: Vec<[f64; 6]>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CameraDef {
    pub id: String,
    pub place: String,
    pub name: String,
    /// Its bracket on the wall, and the way out of that wall, degrees.
    pub at: V3,
    pub wall: f64,
    /// Coverage: where it looks, how far it turns to each side in how many
    /// seconds, how far and how wide it sees.
    pub yaw: f64,
    pub pitch: f64,
    pub sweep: f64,
    pub period: f64,
    pub phase: f64,
    pub reach: f64,
    pub fov: f64,
    /// Seconds until the one on duty has the report.
    pub delay: f64,
    /// How often it makes out what it sees.
    pub accuracy: f64,
    /// 1: what it saw is reported; 0: somebody pays for silence.
    pub honesty: f64,
    /// The box that feeds it.
    #[serde(rename = "box")]
    pub feed: String,
    /// Where who comes to look stands (a point of `duty`).
    pub near: String,
}

/// The box on a wall that feeds cameras.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct BoxDef {
    pub id: String,
    pub place: String,
    pub name: String,
    pub at: V3,
    pub yaw: f64,
    pub notice_s: f64,
    pub near: String,
}

/// A cupboard for weapons at an entrance.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct LockerDef {
    pub id: String,
    pub place: String,
    pub name: String,
    pub at: V3,
    pub yaw: f64,
    pub w: f64,
    pub h: f64,
    pub d: f64,
}

/// `data/mvp-watch.json`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct WatchData {
    pub numbers: Numbers,
    pub rules: BTreeMap<String, RuleDef>,
    pub sites: BTreeMap<String, SiteDef>,
    pub zones: Vec<ZoneDef>,
    pub cameras: Vec<CameraDef>,
    pub boxes: Vec<BoxDef>,
    pub frames: Vec<FrameDef>,
    pub lockers: Vec<LockerDef>,
    pub duty: Vec<DutyDef>,
    /// Bags in which a weapon travels as it should.
    pub cases: Vec<String>,
    pub contraband: Vec<String>,
    pub folk: BTreeMap<String, String>,
    pub lines: BTreeMap<String, Vec<String>>,
}

// ---------------------------------------------------------------- the state

/// A camera now. Angles of its place, radians.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Cam {
    pub yaw: f64,
    pub pitch: f64,
    /// 0 nobody it knows of, 1 the player, 2 the player does what is not allowed.
    pub see: u8,
    /// "" whole, `cover`, `shot`.
    pub off: &'static str,
    pub off_t: f64,
    /// It has looked since the start.
    on: bool,
}

/// Somebody of a place's own picture who stands or sits there for good.
#[derive(Clone, Debug, Default, PartialEq)]
struct Folk {
    id: String,
    place: String,
    name: String,
    eye: V3,
    /// Radians, 0 looks along −z.
    yaw: f64,
}

/// What the page says of the hand.
#[derive(Clone, Debug, Default, PartialEq)]
struct Hand {
    t: f64,
    aim: bool,
    dir: V3,
    /// Somebody that only the page knows of (who walks there): (id, name, where).
    on: Option<(String, String, V3)>,
}

/// Something about the player that is minded now.
#[derive(Clone, Debug, Default, PartialEq)]
struct Breach {
    /// "", `drawn` (a weapon in the hand) or `open` (on view).
    kind: &'static str,
    /// The weapon.
    what: String,
    left: f64,
    total: f64,
    seen: f64,
    gone: f64,
    told: bool,
    /// The deed is done: the law has it now.
    done: bool,
    /// Who spoke: their kind, their name, their eyes.
    by: (String, String, V3),
    says: String,
}

/// Whom the player aims at.
#[derive(Clone, Debug, Default, PartialEq)]
struct Aim {
    id: String,
    name: String,
    s: f64,
    need: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Watch {
    pub data: WatchData,
    pub cams: Vec<Cam>,
    /// When each box was opened, by its number.
    pub cut: Vec<Option<f64>>,
    pub gates: Vec<Gate>,
    pub duty: Vec<Duty>,
    folk: Vec<Folk>,
    /// The boxes of the zones, and the named rooms of the places.
    zones: Vec<Vec<Value>>,
    rooms: BTreeMap<String, Vec<(String, Value)>>,
    hand: Hand,
    breach: Breach,
    aim: Aim,
    /// Who was threatened, until when it is one threat.
    aimed: BTreeMap<String, f64>,
    /// The last warning; the last record for a weapon on view; the last fight
    /// with raiders near the player.
    told_t: Option<f64>,
    open_t: Option<f64>,
    raid_t: Option<f64>,
    look_t: f64,
    read: usize,
    was: Option<V3>,
    /// Lines said so far: the next one is another.
    said: u64,
}

impl Watch {
    pub fn new(places: &Places) -> Watch {
        let data: WatchData = serde_json::from_str(WATCH_JSON).expect("data/mvp-watch.json parses");
        let rooms: BTreeMap<String, Vec<(String, Value)>> = (data.sites.keys())
            .map(|id| {
                let l = places.raw[id.as_str()]["rooms"].as_array();
                let of = |r: &Value| Some((r["id"].as_str()?.to_string(), r.clone()));
                (id.clone(), l.into_iter().flatten().filter_map(of).collect())
            })
            .collect();
        let zones = (data.zones.iter())
            .map(|z| {
                let room = |id: &String| {
                    let l = rooms.get(&z.place)?;
                    l.iter().find(|r| r.0 == *id).map(|r| r.1.clone())
                };
                let own =
                    |b: &[f64; 6]| json!({"min": [b[0], b[1], b[2]], "max": [b[3], b[4], b[5]]});
                (z.rooms.iter().filter_map(room))
                    .chain(z.boxes.iter().map(own))
                    .collect()
            })
            .collect();
        Watch {
            cams: vec![Cam::default(); data.cameras.len()],
            cut: vec![None; data.boxes.len()],
            gates: vec![Gate::default(); data.frames.len()],
            duty: data.duty.iter().map(Duty::at_home).collect(),
            folk: folk(&data, places),
            zones,
            rooms,
            data,
            ..Watch::default()
        }
    }

    fn camera(&self, id: &str) -> Option<usize> {
        self.data.cameras.iter().position(|c| c.id == id)
    }

    /// Whole, and its box gives it power.
    fn alive(&self, i: usize) -> bool {
        let feed = &self.data.cameras[i].feed;
        let dark =
            (self.data.boxes.iter().zip(&self.cut)).any(|(b, c)| b.id == *feed && c.is_some());
        self.cams[i].off.is_empty() && !dark
    }

    /// A line of this kind, another one every time.
    fn line(&mut self, key: &str) -> String {
        self.said += 1;
        let l = self.data.lines.get(key);
        l.and_then(|l| l.get(self.said as usize % l.len().max(1)))
            .cloned()
            .unwrap_or_default()
    }
}

/// The people whom the places' pictures show standing or sitting. The district
/// has its people as spots, so only the first places are asked.
fn folk(data: &WatchData, places: &Places) -> Vec<Folk> {
    let mut out = Vec::new();
    for id in data.sites.keys() {
        if places.get(id).is_none_or(|p| p.region) {
            continue;
        }
        let list = places.raw[id.as_str()]["decor"].as_array();
        let crowds = list.into_iter().flatten().enumerate();
        for (i, d) in crowds.filter(|x| x.1["kind"] == "people") {
            let y = d["y"].as_f64().unwrap_or(0.0);
            for (k, s) in d["stand"].as_array().into_iter().flatten().enumerate() {
                let n = |j: usize| s[j].as_f64().unwrap_or(0.0);
                let tall = if s[3] == "sit" { 1.25 } else { 1.62 };
                let who = s[4].as_str().unwrap_or("").trim_end_matches("+suit");
                out.push(Folk {
                    id: format!("{id}/{i}/{k}"),
                    place: id.clone(),
                    name: (data.folk.get(who)).map_or_else(|| "Прохожий".into(), String::clone),
                    eye: [n(0), y + tall, n(1)],
                    yaw: n(2),
                });
            }
        }
    }
    out
}

impl CameraDef {
    /// The lens in the metres of the place.
    pub fn lens(&self) -> V3 {
        let w = self.wall.to_radians();
        add(self.at, [-w.sin() * LENS.0, -LENS.1, -w.cos() * LENS.0])
    }

    /// Where its round has brought it, radians: it stands a while at the ends.
    pub fn round(&self, t: f64) -> f64 {
        let turn = std::f64::consts::TAU * (t / self.period.max(1.0) + self.phase);
        let k = (turn.sin() * 1.25).clamp(-1.0, 1.0);
        (self.yaw + self.sweep * k).to_radians()
    }
}

impl LockerDef {
    /// Where the hand opens it.
    pub fn hand(&self) -> V3 {
        let y = self.yaw.to_radians();
        let h = (self.h * 0.62).clamp(0.8, 1.25);
        add(self.at, [-y.sin() * self.d, h, -y.cos() * self.d])
    }

    fn loc(&self) -> TLoc {
        TLoc::Locker {
            place: self.place.clone(),
            id: format!("watch:{}", self.id),
        }
    }
}

/// The way something looks, in the metres of its place.
fn way(yaw: f64, pitch: f64) -> V3 {
    let (c, p) = (pitch.cos(), pitch.sin());
    [-yaw.sin() * c, p, -yaw.cos() * c]
}

/// The shorter turn from one angle to another.
fn turn(from: f64, to: f64) -> f64 {
    let d = (to - from).rem_euclid(std::f64::consts::TAU);
    if d > std::f64::consts::PI {
        d - std::f64::consts::TAU
    } else {
        d
    }
}

/// Is a weapon that is carried like this seen by others?
fn on_view(l: &TLoc) -> bool {
    matches!(
        l,
        TLoc::Hand | TLoc::Hands | TLoc::Sling | TLoc::Sling2 | TLoc::Hip
    )
}

/// The part's own data for the page (`region().watch`).
pub fn fixed() -> Value {
    serde_json::from_str(WATCH_JSON).unwrap_or(Value::Null)
}

/// The rule that is in force at a point.
#[derive(Clone, Debug, Default, PartialEq)]
pub(crate) struct Here {
    pub place: String,
    pub org: String,
    pub rule: String,
    /// The room, or the place itself.
    pub name: String,
    pub voice: String,
}

impl World {
    // ----- where one is -----

    /// Is a point on the moon or over it? There the garrison's patrol comes by
    /// road; elsewhere the port's own guards are the hands of the law.
    pub(crate) fn on_moon(p: V3) -> bool {
        len(sub(p, MOON_CENTER)) < R_M + 6_000.0
    }

    /// The place round a point that minds something: the nearest one.
    fn watch_site(&self, p: V3) -> Option<(&str, &SiteDef, &Place)> {
        let sites = &self.region.watch.data.sites;
        (self.places.list.iter())
            .filter_map(|(id, pl)| {
                let s = sites.get(id)?;
                let d = dist(pl.frame.origin, p);
                (d <= s.radius).then_some((d, id.as_str(), s, pl))
            })
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| (x.1, x.2, x.3))
    }

    /// The way up in the place round a point.
    pub(crate) fn watch_up(&self, p: V3) -> Option<V3> {
        self.watch_site(p).map(|s| s.2.frame.y)
    }

    /// The rule at a point: the place's own, or of a part of it.
    pub(crate) fn watch_here(&self, p: V3) -> Option<Here> {
        let (id, site, pl) = self.watch_site(p)?;
        let w = &self.region.watch;
        let l = pl.frame.to_local(p);
        let zone = (w.data.zones.iter().zip(&w.zones))
            .find(|(z, b)| z.place == id && b.iter().any(|b| in_box(b, l)))
            .map(|x| x.0);
        let room = (w.rooms.get(id).into_iter().flatten())
            .find(|r| in_box(&r.1, l))
            .and_then(|r| r.1["name"].as_str())
            .filter(|n| !n.is_empty());
        Some(Here {
            place: id.into(),
            org: site.org.clone(),
            rule: zone.map_or(&site.rule, |z| &z.rule).clone(),
            name: match (zone, room) {
                (Some(z), None) => z.name.clone(),
                (_, Some(r)) => r.into(),
                _ => site.name.clone(),
            },
            voice: site.voice.clone(),
        })
    }

    // ----- who looks -----

    /// The cameras, the people of the first places and who is on duty, near
    /// enough to see a point: (metres, the witness). A camera has its own reach.
    pub(crate) fn watch_eyes(&self, at: V3, max: f64) -> Vec<(f64, Witness)> {
        let w = &self.region.watch;
        let mut out = Vec::new();
        let mut put = |place: &str, reach: f64, eye: V3, dir: V3, x: Witness| {
            let Some(pl) = self.places.get(place) else {
                return;
            };
            let pos = pl.frame.to_system(eye);
            let d = dist(pos, at);
            if d <= reach {
                let x = Witness {
                    place: place.into(),
                    pos,
                    look: pl.frame.dir_to_system(dir),
                    state: "look".into(),
                    ..x
                };
                out.push((d, x));
            }
        };
        for (i, c) in w.data.cameras.iter().enumerate() {
            if w.alive(i) {
                let x = Witness {
                    id: format!("cam:{}", c.id),
                    kind: "camera".into(),
                    name: format!("Камера «{}»", c.name),
                    ..Witness::default()
                };
                let dir = way(w.cams[i].yaw, w.cams[i].pitch);
                put(&c.place, c.reach, c.lens(), dir, x);
            }
        }
        for f in &w.folk {
            // Who stands at a frame is its guard.
            let post = (w.data.frames.iter()).find(|g| {
                let at = g.guard.at.filter(|_| g.place == f.place);
                at.is_some_and(|q| (q[0] - f.eye[0]).hypot(q[2] - f.eye[2]) < 0.6)
            });
            let x = Witness {
                id: f.id.clone(),
                kind: if post.is_some() { "guard" } else { "npc" }.into(),
                name: post.map_or(&f.name, |g| &g.guard.name).clone(),
                ..Witness::default()
            };
            put(&f.place, max, f.eye, way(f.yaw, 0.0), x);
        }
        for (d, s) in w.data.duty.iter().zip(&w.duty) {
            let x = Witness {
                id: d.id.clone(),
                kind: "guard".into(),
                name: d.name.clone(),
                ..Witness::default()
            };
            let eye = [s.at[0], d.y + 1.62, s.at[1]];
            put(&d.place, max, eye, way(s.yaw, 0.0), x);
        }
        out
    }

    /// How far and how wide one of these cameras sees: (metres, degrees).
    pub(crate) fn watch_reach(&self, id: &str) -> Option<(f64, f64)> {
        let w = &self.region.watch;
        let i = w.camera(id.strip_prefix("cam:")?)?;
        Some((w.data.cameras[i].reach, w.data.cameras[i].fov))
    }

    /// Where a witness of this part looks now, and whether it still can: a
    /// camera that turned or went dark, a guard who walked on.
    pub(crate) fn watch_moves(&self, x: &mut Witness) -> bool {
        let w = &self.region.watch;
        if let Some(i) = x.id.strip_prefix("cam:").and_then(|id| w.camera(id)) {
            if let Some(pl) = self.places.get(&w.data.cameras[i].place) {
                x.look = (pl.frame).dir_to_system(way(w.cams[i].yaw, w.cams[i].pitch));
            }
            return w.alive(i);
        }
        if let Some((d, s)) = (w.data.duty.iter().zip(&w.duty)).find(|(d, _)| d.id == x.id)
            && let Some(pl) = self.places.get(&d.place)
        {
            x.pos = pl.frame.to_system([s.at[0], d.y + 1.62, s.at[1]]);
            x.look = pl.frame.dir_to_system(way(s.yaw, 0.0));
        }
        true
    }

    /// What becomes of a deed that a camera has seen: `Ok(seconds)` until it is
    /// reported, or why it never is: `missed` (it did not make it out) or
    /// `bought`. The same deed has the same answer.
    pub(crate) fn watch_report(&self, id: &str, deed: &str) -> Option<Result<f64, &'static str>> {
        let w = &self.region.watch;
        let i = w.camera(id.strip_prefix("cam:")?)?;
        let c = &w.data.cameras[i];
        let n = deed.trim_start_matches(|c: char| !c.is_ascii_digit());
        let n = n.parse::<i64>().unwrap_or(0);
        let h = hash3(self.seed ^ 0xCA3E, i as i64, n, 1);
        Some(if unit(h, 0) >= c.accuracy {
            Err("missed")
        } else if unit(h, 1) >= c.honesty {
            Err("bought")
        } else {
            Ok(c.delay)
        })
    }

    /// Is somebody fighting for their life here? Then nobody asks why the
    /// weapon is in the hand, and for a while after it.
    fn watch_defends(&self) -> bool {
        let raid = (self.region.watch.raid_t).is_some_and(|t| self.t - t < AFTER_RAID_S);
        let shot_at =
            self.guard.state.is_empty() && self.t - self.fight.fighter.last_hit_t < DEFENCE_S;
        raid || shot_at
    }

    fn watch_raid(&mut self, p: V3) {
        let near = (self.region.squads.groups.iter())
            .filter(|g| g.side == Side::Rust)
            .flat_map(|g| &g.men)
            .any(|m| m.fights() && dist(m.pos, p) < 150.0);
        if near {
            self.region.watch.raid_t = Some(self.t);
        }
    }

    // ----- the weapon -----

    fn is_weapon(&self, kind: &str) -> bool {
        self.thing_def(kind).is_some_and(|d| d.class == "weapon")
    }

    /// The weapon in the hand, by its name. A folded one is only on view.
    pub(crate) fn watch_drawn(&self) -> Option<String> {
        let t = self.thing_in_hand()?;
        (self.is_weapon(&t.kind) && !t.folded).then_some(t.name)
    }

    /// A weapon on view: in the hand, on the back, at the hip.
    pub(crate) fn watch_open(&self) -> Option<String> {
        (self.region.person.things.iter())
            .find(|t| on_view(&t.loc) && self.is_weapon(&t.kind))
            .map(|t| t.name.clone())
    }

    // ----- the clock -----

    pub(crate) fn watch_tick(&mut self, dt: f64) {
        self.watch_cross();
        let w = &mut self.region.watch;
        w.look_t += dt;
        if w.look_t < LOOK - 1e-6 {
            return;
        }
        let step = std::mem::take(&mut w.look_t);
        self.watch_shot();
        self.watch_turn(step);
        self.watch_minds(step);
        self.watch_aims(step);
        self.watch_asked();
        self.watch_duty(step);
    }

    /// The cameras go their round; one that sees something not allowed follows it.
    fn watch_turn(&mut self, dt: f64) {
        let shape = self.law_shape();
        let lit = shape.is_some_and(|s| self.law_lit(s.0));
        let bad = self.region.watch.breach.told || self.region.law.level > 1;
        let calls: Vec<String> = (self.region.law.deeds.iter())
            .flat_map(|d| &d.wits)
            .filter(|x| x.kind == "camera" && x.state == "call")
            .map(|x| x.id.clone())
            .collect();
        for i in 0..self.region.watch.cams.len() {
            let w = &self.region.watch;
            let c = &w.data.cameras[i];
            let (home, pitch) = (c.round(self.t), c.pitch.to_radians());
            let alive = w.alive(i);
            let mut see = 0;
            let mut to = (home, pitch);
            if alive
                && let Some((p, car)) = shape
                && let Some(pl) = self.places.get(&c.place)
                && dist(pl.frame.origin, p) < 3_000.0
            {
                let x = Witness {
                    id: format!("cam:{}", c.id),
                    kind: "camera".into(),
                    pos: pl.frame.to_system(c.lens()),
                    look: (pl.frame).dir_to_system(way(w.cams[i].yaw, w.cams[i].pitch)),
                    state: "look".into(),
                    ..Witness::default()
                };
                if self.law_sees(&x, p, lit, car.is_some()) {
                    see = if bad || calls.contains(&x.id) { 2 } else { 1 };
                }
                if see == 2 {
                    // It follows, as far as its joint lets it.
                    let v = pl.frame.dir_to_local(norm(sub(p, x.pos)));
                    let far = (c.sweep + FARTHER).to_radians();
                    let mid = c.yaw.to_radians();
                    let yaw = mid + turn(mid, (-v[0]).atan2(-v[2])).clamp(-far, far);
                    to = (yaw, v[1].asin().clamp(-1.0, 0.3));
                }
            }
            let cam = &mut self.region.watch.cams[i];
            cam.see = see;
            if !alive {
                continue; // it hangs as it stopped
            }
            if !std::mem::replace(&mut cam.on, true) {
                (cam.yaw, cam.pitch) = to;
                continue;
            }
            let most = FOLLOW * dt;
            cam.yaw += turn(cam.yaw, to.0).clamp(-most, most);
            cam.pitch += (to.1 - cam.pitch).clamp(-most, most);
        }
    }

    /// The cameras that a shot of the player has just put out.
    fn watch_shot(&mut self) {
        let from = self.region.watch.read.min(self.facts.len());
        self.region.watch.read = self.facts.len();
        let shots: Vec<(V3, V3)> = (self.facts[from..].iter())
            .filter(|f| f.kind == "shot" && f.data["by"] == "player")
            .filter_map(|f| local3(&f.data["from"]).zip(local3(&f.data["to"])))
            .collect();
        for (a, b) in shots {
            let l = dist(a, b);
            let u = scale(sub(b, a), 1.0 / l.max(1e-6));
            for i in 0..self.region.watch.cams.len() {
                let c = &self.region.watch.data.cameras[i];
                let Some(pl) = self.places.get(&c.place) else {
                    continue;
                };
                let q = pl.frame.to_system(c.lens());
                let k = dot(sub(q, a), u);
                let hit = k > 0.0 && k < l + 0.5 && dist(mad(a, u, k), q) < 0.24;
                if hit && self.region.watch.cams[i].off != "shot" {
                    let id = c.id.clone();
                    let cam = &mut self.region.watch.cams[i];
                    cam.off = "shot";
                    cam.off_t = self.t;
                    self.fact("camera_off", json!({"id": id, "how": "shot", "at": q}));
                }
            }
        }
    }

    // ----- what is minded -----

    /// A weapon in the hand among people, or on view where it may not be.
    fn watch_minds(&mut self, dt: f64) {
        let n = self.region.watch.data.numbers.clone();
        let at = self.person_at();
        if let Some(p) = at {
            self.watch_raid(p);
        }
        let held = self.law_holds() || self.prison_holds();
        let free = matches!(self.person_mode(), 0 | 3 | 5) && !held && !self.region.person.aboard;
        let Some((p, here)) =
            (at.filter(|_| free)).map(|p| (p, self.watch_here(p).unwrap_or_default()))
        else {
            self.region.watch.breach = Breach::default();
            return;
        };
        let rule = (self.region.watch.data.rules.get(&here.rule).cloned()).unwrap_or_default();
        // Who runs from the prison has its own guards behind them.
        let flees = here.place == "prison" && self.region.law.status == "escaped";
        let drawn = self.watch_drawn().filter(|_| rule.drawn);
        let (kind, what) = match (drawn, self.watch_open().filter(|_| rule.open)) {
            _ if flees => ("", String::new()),
            (Some(x), _) => ("drawn", x),
            (None, Some(x)) => ("open", x),
            _ => ("", String::new()),
        };
        if kind.is_empty() || self.watch_defends() {
            let b = std::mem::take(&mut self.region.watch.breach);
            // Put away in time: thanked for, nothing is written.
            if b.told && kind.is_empty() && !flees {
                self.fact(
                    "watch_ok",
                    json!({"place": here.place, "kind": b.kind, "done": b.done}),
                );
                if !b.done {
                    let says = self.region.watch.line("guard/thanks");
                    let who = if b.by.0 == "npc" || here.voice.is_empty() {
                        b.by.1.clone()
                    } else {
                        here.voice.clone()
                    };
                    self.law_say(&who, &format!("{who}: «{says}»"), "", "ok", Some(b.by.2));
                }
            }
            return;
        }
        if self.region.watch.breach.kind != kind {
            self.region.watch.breach = Breach {
                kind,
                ..Breach::default()
            };
        }
        self.region.watch.breach.what = what.clone();
        let lit = self.law_lit(p);
        let body = self.law_shape().map_or(p, |s| s.0);
        // A guard speaks before a camera, a camera before the others. Only the
        // place's own eyes mind what hangs on the shoulder.
        let who = (self.law_watchers(body).into_iter())
            .filter(|w| kind == "drawn" || matches!(w.kind.as_str(), "guard" | "camera"))
            .filter(|w| self.law_sees(w, body, lit, false))
            .min_by_key(|w| match w.kind.as_str() {
                "guard" | "squad" => 0,
                "camera" => 1,
                _ => 2,
            });
        let now = self.t;
        let b = &mut self.region.watch.breach;
        match &who {
            Some(w) => {
                b.seen += dt;
                b.gone = 0.0;
                b.by = (w.kind.clone(), w.name.clone(), w.pos);
            }
            None => b.gone += dt,
        }
        if !b.told {
            if b.gone > n.calm_s {
                b.seen = 0.0;
            }
            let seen = b.seen;
            let Some(w) = who.filter(|_| seen >= n.notice_s) else {
                return;
            };
            let before = (self.region.watch.told_t).is_some_and(|t| now - t < n.forget_s);
            // What was written down lately is not written down again.
            let done = kind == "open"
                && (self.region.watch.open_t).is_some_and(|t| now - t < n.open_every_s);
            let total = match kind {
                "open" => n.open_s,
                _ if before => n.patience_s,
                _ => n.putaway_s,
            };
            let voice = match w.kind.as_str() {
                "driver" => "npc",
                "squad" => "guard",
                k => k,
            };
            let says = self.region.watch.line(&format!("{voice}/{kind}"));
            let b = &mut self.region.watch.breach;
            b.told = true;
            b.done = done;
            b.total = total;
            b.left = total;
            b.says = says.clone();
            self.region.watch.told_t = Some(now);
            self.fact(
                "watch_warn",
                json!({"place": here.place, "kind": kind, "what": what, "by": w.kind, "name": w.name, "id": w.id, "at": w.pos, "voice": here.voice, "says": says, "s": total}),
            );
            return;
        }
        if b.gone > n.calm_s {
            // Out of sight: nobody counts, and after a while it is over.
            if b.gone > 8.0 {
                self.region.watch.breach = Breach::default();
            }
            return;
        }
        if b.done {
            return;
        }
        b.left -= dt;
        if b.left > 0.0 || who.is_none() {
            return;
        }
        b.done = true;
        b.left = 0.0;
        self.region.watch.told_t = Some(now);
        let what = what.to_lowercase();
        if kind == "open" {
            self.region.watch.open_t = Some(now);
            let how = format!("оружие на виду: {what}");
            self.law_deed("open_arms", &here.org, body, &how, None);
        } else {
            let how = format!("оружие в руке: {what}");
            self.law_deed("brandish", &here.org, body, &how, None);
            self.guard_called(&here.place, "weapon");
        }
    }

    /// Somebody on the line of a weapon: the witness and the metres to them.
    fn watch_target(&self, o: V3, d: V3, max: f64) -> Option<(Witness, f64)> {
        let mut best: Option<(Witness, f64)> = None;
        for w in self.law_eyes(o, usize::MAX) {
            if !matches!(w.kind.as_str(), "npc" | "guard" | "squad") {
                continue;
            }
            // From the head to the hips.
            let up = (self.watch_up(w.pos)).unwrap_or_else(|| norm(sub(w.pos, MOON_CENTER)));
            let k = dot(sub(mad(w.pos, up, -0.35), o), d);
            if k < 0.6 || k > max || best.as_ref().is_some_and(|b| b.1 < k) {
                continue;
            }
            let v = sub(mad(o, d, k), w.pos);
            let h = dot(v, up);
            let off = len(sub(v, scale(up, h)));
            if h < 0.22 && h > -0.95 && off < 0.3 + k * 0.006 && self.law_clear(o, w.pos) {
                best = Some((w, k));
            }
        }
        best
    }

    /// Aiming at a person for about a second is a threat, whoever they are.
    fn watch_aims(&mut self, dt: f64) {
        let now = self.t;
        let h = self.region.watch.hand.clone();
        let n = self.region.watch.data.numbers.clone();
        let armed = self.watch_drawn().is_some() && now - h.t < HAND_S && len(h.dir) > 0.5;
        let free = armed && self.person_mode() == 0 && !self.region.person.aboard;
        let held = self.law_holds() || self.prison_holds() || self.watch_defends();
        let here = (self.person_at().filter(|_| free && !held))
            .and_then(|p| Some((p, self.watch_here(p)?)))
            .filter(|(_, x)| {
                let r = self.region.watch.data.rules.get(&x.rule);
                r.is_some_and(|r| r.drawn)
            });
        let Some((p, here)) = here else {
            self.region.watch.aim = Aim::default();
            return;
        };
        let (max, need) = if h.aim {
            (n.aim_m, n.aim_s)
        } else {
            (n.point_m, n.point_s)
        };
        let dir = norm(h.dir);
        let on = self.watch_target(p, dir, max).or_else(|| {
            // Who walks there only the page knows.
            let (id, name, pos) = h.on.clone()?;
            let v = sub(pos, p);
            let l = len(v);
            let near = l < max && dot(scale(v, 1.0 / l.max(0.1)), dir) > 0.97;
            let w = Witness {
                id,
                name,
                pos,
                kind: "npc".into(),
                ..Witness::default()
            };
            (near && self.law_clear(p, pos)).then_some((w, l))
        });
        let Some((w, l)) = on else {
            self.region.watch.aim = Aim::default();
            return;
        };
        let a = &mut self.region.watch.aim;
        if a.id != w.id {
            *a = Aim {
                id: w.id.clone(),
                name: w.name.clone(),
                ..Aim::default()
            };
        }
        a.s += dt;
        a.need = need;
        let again = self.region.watch.aimed.get(&w.id);
        if self.region.watch.aim.s < need || again.is_some_and(|t| now < *t) {
            return;
        }
        (self.region.watch.aimed).insert(w.id.clone(), now + n.aim_again_s);
        // Near ones freeze with their hands up, the others run.
        let how = match w.kind.as_str() {
            "npc" if l < 11.0 => "hands",
            "npc" => "run",
            _ => "guard",
        };
        let says = self.region.watch.line(&format!("victim/{how}"));
        self.fact(
            "watch_aimed",
            json!({"place": here.place, "id": w.id, "name": w.name, "at": w.pos, "how": how, "says": says, "s": n.aim_again_s}),
        );
        let deed = format!("целился в человека: {}", w.name);
        self.law_deed("threat", &here.org, p, &deed, None);
        self.guard_called(&here.place, "weapon");
    }

    // ----- acts -----

    pub(crate) fn watch_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "watch_hand" => self.a_watch_hand(a),
            "watch_show" => self.a_watch_show(a),
            "watch_pay" => self.a_watch_pay(a),
            "watch_locker" => self.a_watch_locker(a),
            "watch_cut" => self.a_watch_cut(a),
            "watch_cover" => self.a_watch_cover(a),
            _ => return None,
        })
    }

    /// `watch_hand {aim, dir, on?}`: the page's news of the hand, some times a
    /// second while a weapon is in it: over the sights or from the hip, and the
    /// way it points (system). `on {id, name, at}`: somebody under the sights
    /// whom only the page knows (who walks there).
    fn a_watch_hand(&mut self, a: &Value) -> Res<Value> {
        let on = (a["on"]["id"].as_str()).and_then(|id| {
            let name = a["on"]["name"].as_str().unwrap_or("Прохожий");
            Some((id.to_string(), name.to_string(), local3(&a["on"]["at"])?))
        });
        self.region.watch.hand = Hand {
            t: self.t,
            aim: a["aim"].as_bool() == Some(true),
            dir: local3(&a["dir"]).unwrap_or([0.0; 3]),
            on,
        };
        Ok(json!({}))
    }

    /// The eyes of who acts and a point of a place within their reach.
    fn watch_near(&self, a: &Value, place: &str, at: V3, what: &str) -> Res<(V3, V3)> {
        let p = self.actor_pos(a)?;
        let pl = self.places.get(place).ok_or("такого места нет")?;
        let q = pl.frame.to_system(at);
        let (d, reach) = (dist(p, q), self.region.watch.data.numbers.reach);
        if d > reach {
            return Err(format!("далеко до {what}: {d:.1} м, нужно {reach} м"));
        }
        Ok((p, q))
    }

    /// `watch_locker {id}`: the weapons go into the cupboard, or back onto the
    /// person when there is none on them.
    fn a_watch_locker(&mut self, a: &Value) -> Res<Value> {
        let id = a["id"].as_str().ok_or("нет id")?;
        let l = (self.region.watch.data.lockers.iter())
            .find(|l| l.id == id)
            .cloned()
            .ok_or("такого шкафа нет")?;
        self.watch_near(a, &l.place, l.hand(), "шкафа")?;
        let to = l.loc();
        let things = &self.region.person.things;
        let worn: Vec<_> = (things.iter())
            .filter(|t| (on_view(&t.loc) || t.loc == TLoc::Pack) && self.is_weapon(&t.kind))
            .cloned()
            .collect();
        let kept: Vec<_> = things.iter().filter(|t| t.loc == to).cloned().collect();
        let mut names = Vec::new();
        for t in &worn {
            self.thing_move(&t.id, to.clone());
            names.push(t.name.clone());
        }
        if worn.is_empty() {
            if kept.is_empty() {
                return Err("сдавать нечего: оружия у вас нет".into());
            }
            for t in &kept {
                let hand = (self.thing_in_hand().is_none()).then_some(TLoc::Hand);
                let Some(on) = self.stow_place(t).or(hand) else {
                    break;
                };
                self.thing_move(&t.id, on);
                names.push(t.name.clone());
            }
            if names.is_empty() {
                return Err("некуда повесить: освободите спину или руку".into());
            }
        }
        let put = !worn.is_empty();
        self.fact(
            "watch_locker",
            json!({"locker": id, "in": put, "things": names}),
        );
        Ok(json!({"in": put, "things": names}))
    }

    /// `watch_cut {id}`: a box is opened and its cameras go dark; the same
    /// again puts it right.
    fn a_watch_cut(&mut self, a: &Value) -> Res<Value> {
        let id = a["id"].as_str().ok_or("нет id")?;
        let i = (self.region.watch.data.boxes.iter())
            .position(|b| b.id == id)
            .ok_or("такого щита нет")?;
        let b = self.region.watch.data.boxes[i].clone();
        let (p, at) = self.watch_near(a, &b.place, b.at, "щита")?;
        if self.region.watch.cut[i].is_some() {
            self.watch_restore(&b.id);
            return Ok(json!({"on": true}));
        }
        // Who sees the hand in the box minds it; its own cameras are dark by then.
        self.region.watch.cut[i] = Some(self.t);
        self.fact("camera_off", json!({"id": id, "how": "power", "at": at}));
        if let Some(h) = self.watch_here(p) {
            self.law_crime("blind", &h.org, p, "обесточены камеры");
        }
        Ok(json!({"on": false}))
    }

    /// `watch_cover {id}`: a cover on the lens, or off it.
    fn a_watch_cover(&mut self, a: &Value) -> Res<Value> {
        let id = a["id"].as_str().ok_or("нет id")?;
        let i = self.region.watch.camera(id).ok_or("такой камеры нет")?;
        let c = self.region.watch.data.cameras[i].clone();
        let (p, at) = self.watch_near(a, &c.place, c.lens(), "камеры")?;
        match self.region.watch.cams[i].off {
            "shot" => return Err("объектив разбит".into()),
            "cover" => {
                self.watch_restore(id);
                return Ok(json!({"on": true}));
            }
            _ => {}
        }
        let cam = &mut self.region.watch.cams[i];
        cam.off = "cover";
        cam.off_t = self.t;
        self.fact("camera_off", json!({"id": id, "how": "cover", "at": at}));
        if let Some(h) = self.watch_here(p) {
            self.law_crime("blind", &h.org, p, "закрыт объектив камеры");
        }
        Ok(json!({"on": false}))
    }

    // ----- the page's side -----

    pub(crate) fn watch_json(&self) -> Value {
        let w = &self.region.watch;
        let p = self.person_at();
        let here = p.and_then(|p| self.watch_here(p));
        let place = here.as_ref().map_or("", |h| h.place.as_str());
        let r3 = |x: f64| (x * 1000.0).round() / 1000.0;
        let near = |place: &str, at: V3| {
            p.zip(self.places.get(place))
                .is_some_and(|(p, pl)| dist(pl.frame.to_system(at), p) < 90.0)
        };
        let cams: Vec<Value> = (w.data.cameras.iter().zip(&w.cams).enumerate())
            .filter(|(_, (c, _))| c.place == place && near(&c.place, c.at))
            .map(|(i, (c, s))| {
                let off = match (s.off, w.alive(i)) {
                    ("", false) => "power",
                    (x, _) => x,
                };
                json!([c.id, r3(s.yaw), r3(s.pitch), s.see, off])
            })
            .collect();
        let gates: BTreeMap<&str, &str> = (w.data.frames.iter().zip(&w.gates))
            .map(|(f, g)| (f.id.as_str(), g.state))
            .collect();
        let lockers: BTreeMap<&str, Vec<&str>> = (w.data.lockers.iter())
            .map(|l| {
                let to = l.loc();
                let of = self.region.person.things.iter().filter(|t| t.loc == to);
                (l.id.as_str(), of.map(|t| t.kind.as_str()).collect())
            })
            .collect();
        let off: Vec<&str> = (w.data.boxes.iter().zip(&w.cut))
            .filter(|x| x.1.is_some())
            .map(|x| x.0.id.as_str())
            .collect();
        let b = &w.breach;
        let breach = b.told.then(|| {
            let crime = if b.kind == "open" {
                "open_arms"
            } else {
                "brandish"
            };
            let fine = (self.region.law.data.crimes.get(crime)).map_or(0, |c| c.fine);
            json!({"kind": b.kind, "what": b.what, "left_s": b.left.max(0.0), "total_s": b.total, "fine": fine,
                   "by": b.by.0, "name": b.by.1, "says": b.says, "seen": b.gone < 0.3, "done": b.done})
        });
        let aim = (!w.aim.id.is_empty()).then(|| {
            json!({"id": w.aim.id, "name": w.aim.name, "k": (w.aim.s / w.aim.need.max(0.1)).min(1.0)})
        });
        json!({
            "rule": here.map(|h| {
                let r = w.data.rules.get(&h.rule);
                json!({"id": h.rule, "text": r.map_or("", |r| r.name.as_str()), "place": h.place, "name": h.name, "org": h.org})
            }),
            "drawn": self.watch_drawn(), "open": self.watch_open(),
            "breach": breach, "aim": aim, "ask": self.watch_ask_json(),
            "cams": cams, "frames": gates, "off": off, "lockers": lockers,
            "duty": self.watch_duty_json(),
        })
    }

    // ----- the debugger's starts -----

    /// Everything whole, nobody asked, nobody warned.
    pub(crate) fn watch_calm(&mut self) {
        let read = self.facts.len();
        let w = &mut self.region.watch;
        for c in &mut w.cams {
            (c.off, c.see) = ("", 0);
        }
        w.cut.fill(None);
        for g in &mut w.gates {
            *g = Gate {
                passes: g.passes,
                ..Gate::default()
            };
        }
        w.duty = w.data.duty.iter().map(Duty::at_home).collect();
        w.hand = Hand::default();
        w.breach = Breach::default();
        w.aim = Aim::default();
        w.aimed.clear();
        (w.told_t, w.open_t, w.raid_t) = (None, None, None);
        w.was = None;
        w.read = read;
    }

    pub(crate) fn watch_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "watch" || !STAGES.contains(&stage) {
            return None;
        }
        self.law_clean();
        self.guard_calm();
        self.debug_credits(300);
        // Free hands and no other weapon than the one of this start.
        if let Some(t) = self.thing_in_hand() {
            let to = self.stow_place(&t).unwrap_or(TLoc::Gone);
            self.thing_move(&t.id, to);
        }
        let own = |t: &super::person::Thing| {
            let kept = matches!(&t.loc, TLoc::Locker { id, .. } if id.starts_with("watch:"));
            (t.carried() && (self.is_weapon(&t.kind) || t.kind == "chip")) || kept
        };
        let ids: Vec<String> = (self.region.person.things.iter())
            .filter(|t| own(t))
            .map(|t| t.id.clone())
            .collect();
        for id in ids {
            self.thing_gone(&id, "отладка");
        }
        let (kind, loc, frame) = match stage {
            "frame" | "round" => ("pistol", TLoc::Pack, "hub_gate"),
            "gate" => ("chip", TLoc::Pack, "city_gate"),
            "station" => ("carbine", TLoc::Sling, "station_gate"),
            "prison" => ("carbine", TLoc::Sling, "prison_gate"),
            _ => ("carbine", TLoc::Sling, ""),
        };
        self.thing_make(kind, json!({}), loc);
        // The ship waits in the port of that place.
        let port = match stage {
            "court" | "gate" | "blind" => "city",
            "station" => "station",
            _ => "",
        };
        let at = (&self.ship.mode, &self.ship.landed);
        let there = matches!(at, (Mode::Landed, LandedOn::Pad { place, .. }) if place == port);
        if !port.is_empty() && !there {
            self.debug_land(port);
        }
        self.watch_will_ring(frame);
        Some(Ok(json!({})))
    }
}
