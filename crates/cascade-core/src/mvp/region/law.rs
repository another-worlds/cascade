//! Law and reputation. A crime counts only when somebody SEES it: the people
//! of the places, guards, drivers and patrols look 35 m in light and 12 m in
//! the dark, and through no wall. A witness who saw enough reports by radio.
//! The report takes seconds and can be stopped (hush money, a threat, or out
//! of their sight before they know the face); without a link it goes nowhere.
//! Only a report makes a record. A record has a fine and a term; the heaviest
//! one is the wanted level: 1 pay, 2 arrest, 3 fire at sight. At level 2 the
//! garrison sends a patrol by road: an order to stop, a chase, the arrest and
//! the ride to «Тишина», where [`World::prison_begin`] takes over.
//!
//! The numbers and the lines are in `data/mvp-law.json`. The patrol's part is
//! `law/patrol.rs`.
use super::super::World;
use super::super::economy::{Loc, Res};
use super::super::impact::DEFENCE_S;
use super::super::math::{V3, dist, dot, len, mad, norm, scale, sub};
use super::super::terrain::{MOON, MOON_CENTER, R_M};
use super::Region;
use super::local3;
use super::person::in_box;
use super::squads::Side;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::BTreeMap;

mod amends;
mod patrol;
#[cfg(test)]
mod tests;
pub use amends::{Amends, AmendsDef};
pub use patrol::{Officer, Patrol, PatrolDef};

/// The law's data compiled into the core.
pub const LAW_JSON: &str = include_str!("../../../data/mvp-law.json");

/// The debugger's starts of this part, all of the story `prison`: beside a
/// rover that is not yours, at the law's desk with two records, the patrol's
/// order to stop, in the patrol car before the prison's gate; and, before
/// these two, at a board that takes work instead of a fine.
pub const STAGES: &[&str] = &["start", "records", "amends", "arrest", "ride"];

/// Toward the sun, system frame (the page's sky has the same).
const SUN: V3 = [0.55, 0.42, 0.72];
/// Seconds between two looks of everybody who watches.
const LOOK: f64 = 0.2;
/// Somebody of a town hit by the player sits on their heels that long, seconds.
const HURT_S: f64 = 90.0;

// ---------------------------------------------------------------- the data

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CrimeDef {
    pub name: String,
    pub short: String,
    pub level: i64,
    /// Credits; 0: not to be paid off.
    pub fine: i64,
    pub rep: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SeeDef {
    pub light_m: f64,
    pub dark_m: f64,
    pub angle_deg: f64,
    /// Seconds in sight before a witness minds the deed.
    pub notice_s: f64,
    /// Seconds after the deed in which it may still be noticed.
    pub window_s: f64,
    /// Seconds in sight before a witness knows the face.
    pub name_s: f64,
    /// Seconds out of sight that lose one who is not known yet.
    pub lost_s: f64,
    /// A vehicle is seen so many times farther.
    pub car_k: f64,
    pub camera_m: f64,
    pub camera_deg: f64,
    /// The light of a yard's mast reaches so far.
    pub mast_m: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct LinkDef {
    pub relay: String,
    pub relay_m: f64,
    pub own_m: f64,
    pub own: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SentenceDef {
    pub two: i64,
    pub three: i64,
    pub extra: i64,
    pub cap: i64,
    /// What a ride to the prison takes over so many seconds counts as served,
    /// as long as so much of the sentence is left at the gate.
    pub road_s: f64,
    pub least: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RankGives {
    pub from: i64,
    pub price: f64,
    pub gives: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RideLine {
    pub at: f64,
    pub who: String,
    pub text: String,
}

/// `data/mvp-law.json`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct LawData {
    pub see: SeeDef,
    pub report: BTreeMap<String, f64>,
    pub link: LinkDef,
    pub crimes: BTreeMap<String, CrimeDef>,
    pub due_s: f64,
    pub late_k: i64,
    pub small_for_2: usize,
    pub hush_pct: i64,
    pub talk_m: f64,
    pub threat_m: f64,
    pub threat_rep: i64,
    /// A first careless hit within this time is only a warning.
    pub warn_s: f64,
    pub zone_step_s: f64,
    /// With this reputation the service rooms are open.
    pub zone_free_rep: i64,
    pub surrender_pct: i64,
    pub sentence: SentenceDef,
    pub patrol: PatrolDef,
    pub amends: AmendsDef,
    pub links: BTreeMap<String, BTreeMap<String, i64>>,
    pub accounts: BTreeMap<String, String>,
    pub ranks: Vec<RankGives>,
    pub witness: BTreeMap<String, Vec<String>>,
    pub ride: Vec<RideLine>,
}

// ---------------------------------------------------------------- the state

/// A record of the register.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Record {
    pub id: String,
    pub kind: String,
    pub name: String,
    pub org: String,
    pub t: f64,
    pub place: String,
    pub place_name: String,
    pub how: String,
    pub witness: String,
    pub level: i64,
    /// Credits; 0: only a sentence closes it.
    pub fine: i64,
    /// World time; after it the fine is doubled once.
    pub due_t: Option<f64>,
    /// `open`, `late`, `paid`, `served`, `erased`, `worked`.
    pub status: String,
    /// It is worked off now: it does not grow and calls nobody (amends.rs).
    pub work: bool,
    /// Seconds to pay that were left when that began.
    #[serde(skip)]
    pub rest_s: f64,
}

impl Record {
    pub fn open(&self) -> bool {
        matches!(self.status.as_str(), "open" | "late")
    }

    /// Open, and nobody works it off: the law wants something.
    pub fn counts(&self) -> bool {
        self.open() && !self.work
    }
}

/// Somebody (or a camera) who may have seen a deed.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Witness {
    /// The spot's or the vehicle's id.
    pub id: String,
    pub place: String,
    /// `npc`, `guard`, `driver`, `squad`, `camera`.
    pub kind: String,
    pub name: String,
    /// The eyes, system frame.
    pub pos: V3,
    #[serde(skip)]
    pub look: V3,
    /// `look` (has not noticed), `call` (reports), `wait` (no link), `quiet`.
    pub state: String,
    /// Seconds they have seen the one who did it.
    #[serde(skip)]
    pub seen: f64,
    #[serde(skip)]
    pub gone: f64,
    pub left_s: f64,
    pub total_s: f64,
}

/// Something forbidden that was done and may still be reported.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Deed {
    pub id: String,
    /// A key of the data's `crimes`, or `seen`: a wanted face was seen.
    pub kind: String,
    pub org: String,
    pub how: String,
    pub at: V3,
    pub t: f64,
    /// The fine when it depends on what was taken.
    pub fine: Option<i64>,
    pub wits: Vec<Witness>,
}

/// The last thing the law said to the player: two short lines.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Said {
    pub n: u64,
    pub t: f64,
    pub who: String,
    pub a: String,
    pub b: String,
    /// `ok`, `warn`, `alarm`.
    pub tone: String,
    pub at: Option<V3>,
}

/// A stay in a closed zone.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Stay {
    pub key: String,
    pub t: f64,
    pub told: u8,
}

#[derive(Clone, Debug, Default)]
pub struct Law {
    pub data: LawData,
    /// Reputation by organisation, −1000…1000.
    pub rep: BTreeMap<String, i64>,
    /// What moved each reputation last: (points, why, when).
    pub moved: BTreeMap<String, (i64, String, f64)>,
    pub records: Vec<Record>,
    pub deeds: Vec<Deed>,
    /// For whom the player works a guilt off, by organisation.
    pub amends: BTreeMap<String, Amends>,
    /// `free`, `wanted`, `arrest`, `transport`, `prison`, `escaped`.
    pub status: String,
    pub level: i64,
    pub sentence_s: i64,
    /// Gave themselves up: the sentence is shorter.
    pub gave_up: bool,
    pub patrol: Patrol,
    pub said: Said,
    /// Where the player was seen last by anyone who reports.
    pub last_seen: Option<V3>,
    /// The relay is broken until then, world time.
    pub relay_off: f64,
    pub stay: Stay,
    /// Warnings given: what → when.
    warned: BTreeMap<String, f64>,
    /// Witnesses who were frightened: who → until when they mind nothing.
    scared: BTreeMap<String, f64>,
    /// People the player hit: who → until when they sit on their heels.
    hurt: BTreeMap<String, f64>,
    next: u64,
    /// The lights of the yards, system frame.
    lamps: Option<Vec<V3>>,
    /// Seconds since everybody looked.
    look_t: f64,
    /// The facts read so far.
    read: usize,
    /// How fast the person goes, m/s, and where they were.
    pub(crate) pace: f64,
    was: Option<(V3, f64)>,
    /// What the garrison's squads were told last: "war", "wanted", "held"
    /// or "free".
    war: &'static str,
    /// Wanted away from the moon: the story of the arrest begins there.
    pub(crate) later: bool,
}

impl Law {
    pub fn new(r: &Region) -> Law {
        Law {
            data: serde_json::from_str(LAW_JSON).expect("data/mvp-law.json parses"),
            rep: r
                .data
                .orgs
                .iter()
                .map(|(k, o)| (k.clone(), o.start))
                .collect(),
            status: "free".into(),
            ..Law::default()
        }
    }
}

/// The part's own data for the page (`region().law`).
pub fn fixed() -> Value {
    serde_json::from_str(LAW_JSON).unwrap_or(Value::Null)
}

/// The Russian form of a count.
pub(crate) fn many(n: i64, one: &str, few: &str, lots: &str) -> String {
    let (d, h) = (n % 10, n % 100);
    let w = if d == 1 && h != 11 {
        one
    } else if (2..=4).contains(&d) && !(12..=14).contains(&h) {
        few
    } else {
        lots
    };
    format!("{n} {w}")
}

impl World {
    // ----- calls of the other parts -----

    /// Something forbidden was done to `org` (an organisation, or an owner's
    /// name) at a system point: the law looks for witnesses. Kinds: the keys
    /// of `data/mvp-law.json` `crimes`.
    pub(crate) fn law_crime(&mut self, kind: &str, org: &str, at: V3, how: &str) {
        self.law_deed(kind, org, at, how, None);
    }

    /// The same with a fine of its own (twice the price of what was taken).
    pub(crate) fn law_deed(&mut self, kind: &str, org: &str, at: V3, how: &str, fine: Option<i64>) {
        // A shot among people is one crime, whoever tells of it.
        let kind = if kind == "shooting" { "gunfire" } else { kind };
        let org = self.org_of_owner(org);
        self.fact(
            "crime",
            json!({"crime": kind, "org": org, "at": at, "how": how}),
        );
        let Some(def) = self.region.law.data.crimes.get(kind).cloned() else {
            return;
        };
        if kind == "escape" {
            self.law_escape(how, at);
            return;
        }
        // A prisoner's deeds are the prison's own business.
        if self.law_holds() || self.prison_holds() {
            return;
        }
        // Raiders call nobody: they only remember.
        if org == "rust" {
            self.law_rep(&org, def.rep / 2, &def.name.to_lowercase());
            return;
        }
        let now = self.t;
        // A first careless hit is only a warning, if anybody minds it.
        if kind == "damage" {
            let l = &mut self.region.law;
            let was = l.warned.insert(format!("{kind}/{org}"), now);
            if was.is_none_or(|t| now - t > l.data.warn_s) {
                if !self.law_watchers(at).is_empty() {
                    self.law_say("", "«Осторожнее! Ещё раз, и доложу»", "", "warn", Some(at));
                }
                return;
            }
        }
        // One deed goes on: a burst of shots, a crate after a crate.
        if let Some(d) = self
            .region
            .law
            .deeds
            .iter_mut()
            .find(|d| d.kind == kind && d.org == org && now - d.t < 20.0)
        {
            if let Some(f) = fine {
                d.fine = Some(d.fine.unwrap_or(0) + f);
            }
            return;
        }
        if self
            .region
            .law
            .records
            .iter()
            .any(|r| r.open() && r.kind == kind && r.org == org && now - r.t < 20.0)
        {
            return;
        }
        let wits = self.law_watchers(at);
        let id = self.law_id("d");
        self.region.law.deeds.push(Deed {
            id,
            kind: kind.into(),
            org,
            how: how.into(),
            at,
            t: now,
            fine,
            wits,
        });
        // Who looks at it now sees it now.
        self.law_look(LOOK);
    }

    /// Change the reputation with an organisation; the ones that are close to
    /// it (or against it) hear of it too.
    pub(crate) fn law_rep(&mut self, org: &str, delta: i64, why: &str) {
        self.law_rep_one(org, delta, why);
        let links = self
            .region
            .law
            .data
            .links
            .get(org)
            .cloned()
            .unwrap_or_default();
        for (o, pct) in links {
            self.law_rep_one(&o, delta * pct / 100, why);
        }
    }

    fn law_rep_one(&mut self, org: &str, delta: i64, why: &str) {
        let t = self.t;
        let l = &mut self.region.law;
        let Some(r) = l.rep.get_mut(org) else {
            return;
        };
        let was = *r;
        *r = (*r + delta).clamp(-1000, 1000);
        let now = *r;
        if now == was {
            return;
        }
        l.moved
            .insert(org.to_string(), (now - was, why.to_string(), t));
        let (a, b) = (self.law_rank(was), self.law_rank(now));
        self.fact(
            "rep",
            json!({"org": org, "delta": now - was, "rep": now, "why": why}),
        );
        if a != b {
            let name = self
                .region
                .data
                .orgs
                .get(org)
                .map_or_else(String::new, |o| o.name.clone());
            self.fact("rank", json!({"org": org, "rank": b, "up": now > was}));
            self.message(&name, &format!("Вы для нас теперь {b}."), "");
        }
    }

    pub(crate) fn law_rep_of(&self, org: &str) -> i64 {
        self.region.law.rep.get(org).copied().unwrap_or(0)
    }

    /// The name of the rank that a reputation gives.
    pub(crate) fn law_rank(&self, rep: i64) -> String {
        self.region
            .data
            .ranks
            .iter()
            .rfind(|r| r.from <= rep)
            .map_or_else(String::new, |r| r.name.clone())
    }

    /// What an organisation multiplies its prices by for this player.
    pub(crate) fn law_price_k(&self, org: &str) -> f64 {
        let rep = self.law_rep_of(org);
        self.region
            .law
            .data
            .ranks
            .iter()
            .rfind(|r| r.from <= rep)
            .map_or(1.0, |r| r.price)
    }

    /// What a shop or a garage of a node asks this player for something.
    pub(crate) fn law_fair(&self, node: &str, price: i64) -> i64 {
        if price <= 0 {
            return price;
        }
        let k = (self.region.data.node(node)).map_or(1.0, |n| self.law_price_k(&n.org));
        ((price as f64 * k).round() as i64).max(1)
    }

    /// Why a garage does not lend its vehicle, if so: nobody deals with the
    /// player, or their name is under suspicion.
    pub(crate) fn law_no_lend(&self, org: &str) -> Option<String> {
        if let Some(no) = self.law_refuses(org) {
            return Some(no);
        }
        let (l, rep) = (&self.region.law, self.law_rep_of(org));
        // Who works for them gets a car for it.
        (rep < l.data.amends.below && !l.amends.contains_key(org)).then(|| {
            let n = -rep;
            format!("не дадут: доверие −{n}. Отработать — на доске")
        })
    }

    /// The market's terms with this player, node by node. The best name takes
    /// away the trader's own part, never more: what is bought here is not
    /// sold back here with a profit.
    fn law_prices(&mut self) {
        for i in 0..self.region.net.nodes.len() {
            let org = (self.region.data.node(&self.region.net.nodes[i].id))
                .map_or_else(String::new, |n| n.org.clone());
            let k = self.law_price_k(&org);
            self.region.net.nodes[i].terms = ((k - 1.0) * 10_000.0).round() as i64;
        }
    }

    /// Why an organisation does not deal with the player at all, if so: a
    /// shop, a board or a door asks this first.
    pub(crate) fn law_refuses(&self, org: &str) -> Option<String> {
        (self.law_rep_of(org) <= amends::REFUSED).then(|| {
            let o = self.region.data.orgs.get(org);
            let name = o.map_or("Здесь", |o| o.short.as_str());
            format!("«{name}» отказывает. Отработать — на их доске")
        })
    }

    /// Is the player in the patrol's hands (cuffed, or in their car)?
    pub(crate) fn law_holds(&self) -> bool {
        matches!(self.region.law.status.as_str(), "arrest" | "transport")
    }

    /// Is the player locked in the patrol car on its way?
    pub(crate) fn law_locked(&self) -> bool {
        self.region.law.status == "transport"
    }

    /// Hands in cuffs do nothing: the reason to refuse an act, or nothing.
    /// Called for every act of the district before the parts see it.
    pub(crate) fn law_cuffs(&self, kind: &str, a: &Value) -> Option<String> {
        let forced = a["force"].as_bool() == Some(true);
        let cuffed = matches!(self.region.law.patrol.state.as_str(), "board" | "ride");
        if !cuffed {
            let aimed = self.region.law.status == "arrest";
            return (aimed && kind == "vehicle_enter" && !forced)
                .then(|| "патруль держит вас на прицеле".into());
        }
        if kind.starts_with("law_") || kind.starts_with("story_") {
            return None;
        }
        match kind {
            "vehicle_enter" | "vehicle_leave" if forced => None,
            "vehicle_leave" | "vehicle_seat" => Some("дверь заперта: вы задержаны".into()),
            _ => Some("руки в наручниках".into()),
        }
    }

    /// The prison's own guards have the player again: nobody else looks for
    /// them (a chase that ends in the yard, a hand on the shoulder).
    pub(crate) fn law_back(&mut self) {
        if self.region.law.status == "prison" {
            return;
        }
        self.region.law.status = "prison".into();
        self.region.law.deeds.clear();
        if self.region.law.patrol.busy() {
            self.law_stand_down();
        }
        self.fact("law_back", json!({}));
    }

    /// The prison let the player go (`served`) or lost them (`escaped`).
    pub(crate) fn law_release(&mut self, how: &str) {
        let l = &mut self.region.law;
        l.gave_up = false;
        l.sentence_s = 0;
        l.deeds.clear();
        if how == "served" {
            let mut back: BTreeMap<String, i64> = BTreeMap::new();
            for r in l.records.iter_mut().filter(|r| r.open()) {
                r.status = "served".into();
                r.due_t = None;
                let lost = l.data.crimes.get(&r.kind).map_or(0, |d| -d.rep);
                *back.entry(r.org.clone()).or_default() += lost / 2;
            }
            l.status = "free".into();
            l.level = 0;
            // Who answered for it gets half of the good name back; who fled
            // is remembered (the story's last line).
            for (org, n) in back {
                self.law_rep(&org, n, "срок отбыт");
            }
            self.law_stand_down();
            self.fact("released", json!({"how": how}));
            self.law_say(
                "Реестр",
                "Срок отбыт. Записи закрыты",
                "вы свободны",
                "ok",
                None,
            );
            return;
        }
        // The prison's own guards run after them first (prison/chase.rs); the
        // patrol comes later, when somebody sees the wanted face.
        l.status = "escaped".into();
        self.fact("released", json!({"how": how}));
        let at = self.person_at().unwrap_or([0.0; 3]);
        self.region.law.last_seen = Some(at);
        self.law_escape("ушёл из «Тишины»", at);
        self.law_weigh();
    }

    /// An escape, or an attempt, is on record at once: the guards saw it.
    fn law_escape(&mut self, how: &str, at: V3) {
        let l = &mut self.region.law;
        if let Some(r) = l
            .records
            .iter_mut()
            .find(|r| r.open() && r.kind == "escape")
        {
            r.how = how.into();
            return;
        }
        self.law_record("escape", "garrison", how, at, "караул", None);
    }

    /// Open records: (id, what). An escape and every crime that was reported.
    pub(crate) fn law_records(&self) -> Vec<(String, String)> {
        self.region
            .law
            .records
            .iter()
            .filter(|r| r.open())
            .map(|r| (r.id.clone(), r.name.clone()))
            .collect()
    }

    /// A record is erased from the register (the hack).
    pub(crate) fn law_erase(&mut self, id: &str) {
        let Some(r) = self
            .region
            .law
            .records
            .iter_mut()
            .find(|r| r.id == id && r.open())
        else {
            return;
        };
        r.status = "erased".into();
        r.due_t = None;
        let name = r.name.clone();
        self.fact("record_erased", json!({"record": id, "name": name}));
        self.law_weigh();
    }

    // ----- eyes and light -----

    /// What others see of the player: a point, and their vehicle.
    pub(crate) fn law_shape(&self) -> Option<(V3, Option<usize>)> {
        if let Some((i, _)) = self.region.fleet.player {
            let c = &self.region.fleet.cars[i];
            return Some((mad(c.pos, c.up(), 1.3), Some(i)));
        }
        if self.region.person.aboard || self.person_mode() == 1 {
            return None;
        }
        let e = self.person_at()?;
        if !World::on_moon(e) {
            // In the city and on the stations: where something watches at all.
            return self.watch_up(e).map(|up| (mad(e, up, -0.25), None));
        }
        Some((mad(e, norm(sub(e, MOON_CENTER)), -0.25), None))
    }

    /// Is the way between two points free of walls, floors and ground? Glass
    /// and rails stop nobody's eyes.
    pub(crate) fn law_clear(&self, a: V3, b: V3) -> bool {
        let d = sub(b, a);
        let l = len(d);
        if l < 0.4 {
            return true;
        }
        if self.smoke_between(a, b) {
            return false;
        }
        let u = scale(d, 1.0 / l);
        for (_, pl) in &self.places.list {
            let r = if pl.region {
                pl.radius.max(60.0)
            } else {
                1_600.0
            };
            if dist(pl.frame.origin, a) > r + l {
                continue;
            }
            let (lo, ld) = (pl.frame.to_local(a), pl.frame.dir_to_local(u));
            for s in &pl.solids {
                if matches!(s.kind.as_str(), "glass" | "rail") {
                    continue;
                }
                let (mut t0, mut t1) = (0.0f64, l);
                for k in 0..3 {
                    if ld[k].abs() < 1e-12 {
                        if lo[k] < s.min[k] || lo[k] > s.max[k] {
                            t0 = l + 1.0;
                        }
                        continue;
                    }
                    let (p, q) = ((s.min[k] - lo[k]) / ld[k], (s.max[k] - lo[k]) / ld[k]);
                    t0 = t0.max(p.min(q));
                    t1 = t1.min(p.max(q));
                }
                // Not the counter they lean on, nor the wall behind the other.
                if t0 <= t1 && t0 > 0.35 && t0 < l - 0.35 {
                    return false;
                }
            }
            if ld[1].abs() > 1e-9 {
                for f in &pl.floors {
                    let t = (f.y - lo[1]) / ld[1];
                    if t < 0.35 || t > l - 0.35 {
                        continue;
                    }
                    let (x, z) = (lo[0] + ld[0] * t, lo[2] + ld[2] * t);
                    if x > f.min[0] && x < f.max[0] && z > f.min[1] && z < f.max[1] {
                        return false;
                    }
                }
            }
        }
        let n = (l / 9.0).ceil() as usize;
        (1..n).all(|k| {
            let r = sub(mad(a, u, l * k as f64 / n as f64), MOON_CENTER);
            len(r) - R_M > self.terrain.surface_height(MOON, norm(r)) - 0.05
        })
    }

    /// Is a point lit: a room, a yard's mast, the sun, the person's own lamp?
    pub(crate) fn law_lit(&self, p: V3) -> bool {
        if self.region.person.lamp {
            return true;
        }
        // A room whose light somebody put out is dark (daily.rs).
        if self.air_at(p) {
            return !self.daily_dark(p);
        }
        if let Some((i, _)) = self.region.fleet.player
            && self.region.fleet.cars[i].lights
        {
            return true;
        }
        let far = self.region.law.data.see.mast_m;
        if let Some(l) = &self.region.law.lamps
            && l.iter().any(|q| dist(*q, p) < far)
        {
            return true;
        }
        let sun = norm(SUN);
        let up = norm(sub(p, MOON_CENTER));
        dot(sun, up) > 0.0 && self.law_clear(mad(p, up, 0.3), mad(p, sun, 160.0))
    }

    /// Everybody whose eyes may reach a point, the nearest first: every guard
    /// and camera, and six of the others.
    pub(crate) fn law_watchers(&self, at: V3) -> Vec<Witness> {
        self.law_eyes(at, 6)
    }

    /// The same with so many of the others.
    pub(crate) fn law_eyes(&self, at: V3, others: usize) -> Vec<Witness> {
        let see = &self.region.law.data.see;
        let max = see.light_m * see.car_k + 4.0;
        let mut out: Vec<(f64, Witness)> = Vec::new();
        for (pid, pl) in &self.places.list {
            if pid == "raiders" || dist(pl.frame.origin, at) > pl.radius.max(700.0) + max {
                continue;
            }
            for s in &pl.spots {
                let kind = s["kind"].as_str().unwrap_or("");
                if !matches!(kind, "npc" | "guard" | "camera") || s["convict"].is_boolean() {
                    continue;
                }
                let Some(q) = local3(&s["pos"]) else { continue };
                let tall = match (kind, s["pose"].as_str()) {
                    ("camera", _) => 0.0,
                    (_, Some("sit")) => 1.25,
                    _ => 1.62,
                };
                let eye = pl.frame.to_system([q[0], q[1] + tall, q[2]]);
                let d = dist(eye, at);
                if d > max {
                    continue;
                }
                let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians();
                out.push((
                    d,
                    Witness {
                        id: s["id"].as_str().unwrap_or("").into(),
                        place: pid.clone(),
                        kind: kind.into(),
                        name: s["name"].as_str().unwrap_or("Прохожий").into(),
                        pos: eye,
                        look: pl.frame.dir_to_system([-yaw.sin(), 0.0, -yaw.cos()]),
                        state: "look".into(),
                        ..Witness::default()
                    },
                ));
            }
        }
        for (i, c) in self.region.fleet.cars.iter().enumerate() {
            let mine = self.region.fleet.player.is_some_and(|p| p.0 == i);
            if c.hidden || mine || c.owner == "raiders" || c.wreck {
                continue;
            }
            let driven =
                c.go.is_some() || !matches!(c.driver(), "" | "player") || self.law_squad_car(i);
            if !driven {
                continue;
            }
            let eye = self
                .fleet_def(i)
                .and_then(|d| d.seats.first())
                .map_or(c.pos, |s| c.to_system(s.eye));
            let d = dist(eye, at);
            if d > max {
                continue;
            }
            let patrol = self.region.law.patrol.cars.contains(&i) || self.law_squad_car(i);
            out.push((
                d,
                Witness {
                    id: c.id.clone(),
                    kind: if patrol { "squad" } else { "driver" }.into(),
                    name: if patrol {
                        if c.name.starts_with("Патруль") {
                            c.name.clone()
                        } else {
                            "Патруль".into()
                        }
                    } else {
                        format!("Водитель, «{}»", c.name)
                    },
                    pos: eye,
                    look: c.fwd(),
                    state: "look".into(),
                    ..Witness::default()
                },
            ));
        }
        // The garrison's soldiers on foot.
        for g in &self.region.squads.groups {
            for (n, m) in g.men.iter().enumerate() {
                let on_foot = g.side == Side::Garrison && m.fights() && m.seat.is_none();
                let eye = mad(m.pos, norm(sub(m.pos, MOON_CENTER)), m.eye());
                let d = dist(eye, at);
                if !on_foot || d > max {
                    continue;
                }
                let f = self.region.geo.axes(m.at[0], m.at[1]);
                out.push((
                    d,
                    Witness {
                        id: format!("{}/{n}", g.id),
                        kind: "squad".into(),
                        name: m.name.clone(),
                        pos: eye,
                        look: mad(scale(f.0, -m.yaw.sin()), f.2, -m.yaw.cos()),
                        state: "look".into(),
                        ..Witness::default()
                    },
                ));
            }
        }
        // Cameras, the people of the first places, who is on duty (watch.rs).
        out.extend(self.watch_eyes(at, max));
        let scared = &self.region.law.scared;
        out.retain(|(_, w)| scared.get(&w.id).is_none_or(|t| *t < self.t));
        out.sort_by(|a, b| a.0.total_cmp(&b.0));
        let mut n = 0;
        out.retain(|(_, w)| {
            let own = matches!(w.kind.as_str(), "guard" | "squad" | "camera");
            n += usize::from(!own);
            own || n <= others
        });
        out.into_iter().map(|x| x.1).collect()
    }

    /// Does somebody of a place sit on their heels, hit by the player?
    pub(crate) fn law_hurt(&self, id: &str) -> bool {
        (self.region.law.hurt.get(id)).is_some_and(|t| self.t < *t)
    }

    /// A car of the garrison's own squads (squads.rs) with people in it.
    fn law_squad_car(&self, i: usize) -> bool {
        self.region
            .squads
            .groups
            .iter()
            .any(|g| g.side == Side::Garrison && g.car == Some(i) && g.alive() > 0)
    }

    /// Does this witness see a point now? One who is alarmed turns after it.
    pub(crate) fn law_sees(&self, w: &Witness, p: V3, lit: bool, car: bool) -> bool {
        let see = &self.region.law.data.see;
        let (reach, deg) = if w.kind == "camera" {
            // Each camera has its own coverage (watch.rs).
            let own = self.watch_reach(&w.id);
            let (m, deg) = own.unwrap_or((see.camera_m, see.camera_deg));
            (if lit { m } else { m * 0.6 }, deg)
        } else {
            (if lit { see.light_m } else { see.dark_m }, see.angle_deg)
        };
        let reach = if car { reach * see.car_k } else { reach };
        let d = sub(p, w.pos);
        let l = len(d);
        if l > reach {
            return false;
        }
        if w.state == "look" || w.kind == "camera" {
            let c = dot(scale(d, 1.0 / l.max(1e-6)), norm(w.look));
            if c < (deg * 0.5).to_radians().cos() {
                return false;
            }
        }
        self.law_clear(w.pos, p)
    }

    /// Does a radio at this point reach the register: the relay, or a node
    /// with a link of its own?
    pub(crate) fn law_link(&self, p: V3) -> bool {
        // The city and the stations have the register in the house.
        if !World::on_moon(p) {
            return true;
        }
        let link = &self.region.law.data.link;
        let q = self.region.geo.xz(p);
        let far = |c: [f64; 2]| (c[0] - q[0]).hypot(c[1] - q[1]);
        let d = &self.region.data;
        let pos = |id: &str| {
            d.node(id)
                .map(|n| n.pos)
                .or_else(|| d.subplaces.iter().find(|s| s.id == id).map(|s| s.pos))
        };
        let relay = self.t >= self.region.law.relay_off
            && pos(&link.relay).is_none_or(|c| far(c) < link.relay_m);
        relay
            || link
                .own
                .iter()
                .any(|id| pos(id).is_some_and(|c| far(c) < link.own_m))
    }

    /// The name of the place (or the road) round a point: (id, name).
    pub(crate) fn law_where(&self, p: V3) -> (String, String) {
        if !World::on_moon(p) {
            let h = self.watch_here(p);
            return h.map_or_else(|| (String::new(), "Рейс".into()), |h| (h.place, h.name));
        }
        let q = self.region.geo.xz(p);
        let d = &self.region.data;
        // A place of the first file has its flat ground there.
        let flat = |id: &str, f: f64| {
            if f > 0.0 {
                return f;
            }
            let p = self.places.get(id).and_then(|p| p.flatten.as_ref());
            p.map_or(0.0, |f| f.radius)
        };
        let nodes = d
            .nodes
            .iter()
            .map(|n| (&n.place, &n.name, n.pos, flat(&n.place, n.flat)));
        let parts = d.subplaces.iter().map(|s| (&s.id, &s.name, s.pos, s.flat));
        let best = nodes
            .chain(parts)
            .filter(|(_, _, c, f)| (c[0] - q[0]).hypot(c[1] - q[1]) < f.max(40.0) + 15.0)
            .min_by(|a, b| a.3.total_cmp(&b.3));
        if let Some((id, name, _, _)) = best {
            return (id.clone(), name.clone());
        }
        match self.region.roads.nearest(q[0], q[1]) {
            Some((i, _, side)) if side.abs() < 60.0 => {
                (String::new(), self.region.roads.list[i].name.clone())
            }
            _ => (String::new(), "Открытый грунт".into()),
        }
    }

    // ----- reports -----

    fn law_id(&mut self, prefix: &str) -> String {
        self.region.law.next += 1;
        format!("{prefix}{}", self.region.law.next)
    }

    /// Two short lines for the visor, said by somebody.
    pub(crate) fn law_say(&mut self, who: &str, a: &str, b: &str, tone: &str, at: Option<V3>) {
        let t = self.t;
        let s = &mut self.region.law.said;
        *s = Said {
            n: s.n + 1,
            t,
            who: who.into(),
            a: a.into(),
            b: b.into(),
            tone: tone.into(),
            at,
        };
    }

    /// A line that this kind of witness says of this deed.
    fn law_words(&self, kind: &str, deed: &str) -> String {
        let l = &self.region.law;
        let own = l.data.witness.get(&format!("{kind}/{deed}"));
        own.or_else(|| l.data.witness.get(kind))
            .and_then(|v| v.get(l.next as usize % v.len().max(1)))
            .cloned()
            .unwrap_or_default()
    }

    /// Everybody looks: who notices, who reports, who lost them.
    fn law_look(&mut self, dt: f64) {
        if self.region.law.deeds.is_empty() {
            return;
        }
        let now = self.t;
        let see = self.region.law.data.see.clone();
        let shape = self.law_shape();
        let lit = shape.is_some_and(|s| self.law_lit(s.0));
        let mut deeds = std::mem::take(&mut self.region.law.deeds);
        let mut done: Vec<(Deed, Witness)> = Vec::new();
        for d in deeds.iter_mut() {
            let loud = matches!(d.kind.as_str(), "gunfire" | "wound" | "murder");
            for k in 0..d.wits.len() {
                let mut w = d.wits[k].clone();
                // A driver's eyes move with the vehicle.
                if let Some(i) = self.fleet_index(&w.id)
                    && let Some(s) = self.fleet_def(i).and_then(|x| x.seats.first())
                {
                    let c = &self.region.fleet.cars[i];
                    w.pos = c.to_system(s.eye);
                    w.look = c.fwd();
                }
                // A shot turns every head, and a driver looks round when it is
                // his own load that somebody takes.
                let own = d.kind == "theft" && w.kind == "driver" && dist(w.pos, d.at) < 10.0;
                if (loud || own)
                    && w.kind != "camera"
                    && let Some((p, _)) = shape
                {
                    w.look = sub(p, w.pos);
                }
                // A camera that was put out has seen nothing that anybody reads.
                if !self.watch_moves(&mut w) && w.state != "quiet" {
                    let told = w.state == "call";
                    w.state = "quiet".into();
                    if told {
                        let (a, b) = ("Доклад не прошёл: камера погасла", "записи не будет");
                        self.law_no_report(d, &w, "dark", a, b);
                    }
                }
                let sees = shape.is_some_and(|(p, car)| self.law_sees(&w, p, lit, car.is_some()));
                match w.state.as_str() {
                    "look" => {
                        if sees {
                            w.seen += dt;
                        }
                        if w.seen >= see.notice_s {
                            self.law_minds(d, &mut w);
                        } else if now - d.t > see.window_s {
                            w.state = "quiet".into();
                        }
                    }
                    "call" | "wait" => {
                        if sees {
                            w.seen += dt;
                            w.gone = 0.0;
                        } else {
                            w.gone += dt;
                        }
                        w.left_s = (w.left_s - dt).max(0.0);
                        // A guard and a camera know the face at once.
                        let slow = matches!(w.kind.as_str(), "npc" | "driver");
                        let known = !slow || w.seen >= see.name_s;
                        if !known && (w.gone >= see.lost_s || w.left_s <= 0.0) {
                            w.state = "quiet".into();
                            self.law_no_report(
                                d,
                                &w,
                                "face",
                                "Вас не разглядели",
                                "доклада не будет",
                            );
                        } else if w.left_s <= 0.0 && self.law_link(w.pos) {
                            w.state = "quiet".into();
                            done.push((d.clone(), w.clone()));
                        } else if w.left_s <= 0.0 && w.state == "call" {
                            // A driver reports when the link is back.
                            let later = w.kind == "driver";
                            w.state = if later { "wait" } else { "quiet" }.into();
                            let b = if later {
                                "скажет, когда выедет к связи"
                            } else {
                                "записи не будет"
                            };
                            self.law_no_report(d, &w, "link", "Доклад не прошёл: нет связи", b);
                        }
                    }
                    _ => {}
                }
                d.wits[k] = w;
                if done.last().is_some_and(|x| x.0.id == d.id) {
                    break;
                }
            }
        }
        // A deed that nobody can report any more is forgotten.
        let mut unseen: Vec<(String, String)> = Vec::new();
        deeds.retain(|d| {
            if done.iter().any(|x| x.0.id == d.id) {
                return false;
            }
            let alive = d.wits.iter().any(|w| w.state != "quiet") || now - d.t <= see.window_s;
            if !alive && d.kind != "seen" && d.wits.iter().all(|w| w.total_s == 0.0) {
                unseen.push((d.id.clone(), d.kind.clone()));
            }
            alive
        });
        self.region.law.deeds = deeds;
        for (id, kind) in unseen {
            self.fact("crime_unseen", json!({"deed": id, "crime": kind}));
        }
        for (d, w) in done {
            if let Some((p, _)) = shape {
                self.region.law.last_seen = Some(p);
            }
            if d.kind == "seen" {
                let who = if World::on_moon(d.at) {
                    "патруль едет сюда"
                } else {
                    "сюда идёт охрана"
                };
                self.law_say(
                    &w.name,
                    &format!("{}: «Вижу разыскиваемого»", w.name),
                    who,
                    "alarm",
                    Some(w.pos),
                );
                self.law_call(d.at);
                continue;
            }
            self.fact("crime_reported", json!({"deed": d.id, "witness": w.id}));
            self.law_record(&d.kind, &d.org, &d.how, d.at, &w.name, d.fine);
        }
    }

    /// A witness minds what they saw: they turn, say a line and call.
    fn law_minds(&mut self, d: &Deed, w: &mut Witness) {
        w.state = "call".into();
        w.total_s = self
            .region
            .law
            .data
            .report
            .get(&w.kind)
            .copied()
            .unwrap_or(12.0);
        // A camera has its own delay; now and then it does not make it out, and
        // some of them somebody pays for (watch.rs).
        match self.watch_report(&w.id, &d.id) {
            Some(Ok(s)) => w.total_s = s,
            Some(Err(why)) => {
                w.state = "quiet".into();
                self.fact(
                    "camera_silent",
                    json!({"deed": d.id, "id": w.id, "place": w.place, "why": why}),
                );
                let more = |x: &Witness| matches!(x.state.as_str(), "call" | "wait");
                if d.kind != "seen" && !d.wits.iter().any(more) {
                    let (a, b) = if why == "bought" {
                        ("Камера видела вас и молчит", "эту запись никто не смотрит")
                    } else {
                        ("Камера вас не разглядела", "записи не будет")
                    };
                    self.law_say("", a, b, "ok", Some(w.pos));
                }
                return;
            }
            None => {}
        }
        w.left_s = w.total_s;
        if d.kind == "seen" {
            return;
        }
        let hurt = self.region.law.hurt.contains_key(&w.id);
        let words = self.law_words(&w.kind, if hurt { "hurt" } else { &d.kind });
        self.fact(
            "crime_seen",
            json!({"deed": d.id, "witness": w.id, "place": w.place, "name": w.name, "at": w.pos, "says": words, "s": w.total_s}),
        );
        // The visor tells of the report that comes through first, not of every voice.
        let earlier = |x: &Witness| x.state == "call" && x.left_s <= w.left_s;
        if d.wits.iter().any(earlier) {
            return;
        }
        self.law_say(
            &w.name,
            &format!("{}: «{words}»", w.name),
            &format!("доложит через {:.0} с", w.total_s),
            "warn",
            Some(w.pos),
        );
    }

    fn law_no_report(&mut self, d: &Deed, w: &Witness, why: &str, a: &str, b: &str) {
        self.fact(
            "report_lost",
            json!({"deed": d.id, "witness": w.id, "why": why}),
        );
        // While another voice still reports there is nothing to be glad of.
        let more = |x: &Witness| x.id != w.id && matches!(x.state.as_str(), "call" | "wait");
        if d.kind != "seen" && !d.wits.iter().any(more) {
            self.law_say("", a, b, "ok", Some(w.pos));
        }
    }

    /// A record in the register: the reputation falls, the level is weighed.
    pub(crate) fn law_record(
        &mut self,
        kind: &str,
        org: &str,
        how: &str,
        at: V3,
        witness: &str,
        fine: Option<i64>,
    ) -> String {
        let Some(def) = self.region.law.data.crimes.get(kind).cloned() else {
            return String::new();
        };
        let id = self.law_id("r");
        let (place, place_name) = self.law_where(at);
        let fine = fine.map_or(def.fine, |f| f.max(def.fine));
        let due_s = self.region.law.data.due_s;
        let r = Record {
            id: id.clone(),
            kind: kind.into(),
            name: def.name.clone(),
            org: org.into(),
            t: self.t,
            place,
            place_name,
            how: how.into(),
            witness: witness.into(),
            level: def.level,
            fine,
            due_t: (fine > 0).then_some(self.t + due_s),
            status: "open".into(),
            ..Record::default()
        };
        self.fact("crime_recorded", json!(r));
        self.region.law.records.push(r);
        self.region.law.last_seen.get_or_insert(at);
        self.law_rep(org, def.rep, &def.name.to_lowercase());
        let min = many((due_s / 60.0).round() as i64, "минуту", "минуты", "минут");
        let a = if fine > 0 {
            format!("Записано: {}, {fine} кр", def.short)
        } else {
            format!("Записано: {}", def.short)
        };
        let b = if def.level > 1 && !World::on_moon(at) {
            "вас ищет охрана порта".to_string()
        } else if def.level > 1 {
            "гарнизон высылает патруль".to_string()
        } else {
            format!("оплатить за {min}: Tab — Допуск")
        };
        let tone = if def.level > 1 { "alarm" } else { "warn" };
        self.law_say("Реестр", &a, &b, tone, None);
        self.law_weigh();
        id
    }

    /// The wanted level over every record that is not settled: the heaviest
    /// one; three small ones together make a second level.
    pub(crate) fn law_level(&self) -> i64 {
        let l = &self.region.law;
        let open = || l.records.iter().filter(|r| r.counts());
        let top = open().map(|r| r.level).max().unwrap_or(0);
        if top == 1 && open().count() >= l.data.small_for_2.max(1) {
            2
        } else {
            top
        }
    }

    /// After any change of the records: the level, the story, the patrol.
    pub(crate) fn law_weigh(&mut self) {
        let level = self.law_level();
        let was = std::mem::replace(&mut self.region.law.level, level);
        if level != was {
            self.fact("wanted", json!({"level": level, "was": was}));
        }
        if self.law_holds() || self.region.law.status == "prison" {
            return;
        }
        if level < 2 {
            if self.region.law.status != "free" {
                self.region.law.status = "free".into();
                self.law_stand_down();
                self.law_say("Реестр", "Розыск снят", "", "ok", None);
                // Nobody comes any more: no step may send to meet a patrol.
                if self.story_step_is("prison", "arrest") {
                    self.story_off("prison");
                }
            }
            return;
        }
        if self.region.law.status == "free" {
            self.region.law.status = "wanted".into();
        }
        if was < 2 {
            // In the city nobody drives to the prison: that waits for the moon.
            let moon = self.person_at().is_none_or(World::on_moon);
            self.region.law.later = !moon;
            if moon && !self.story_active("prison") {
                let _ = self.story_begin("prison");
            }
            self.story_done("law_wanted");
        }
        // Who fled from the prison is hunted by its own guards first.
        if self.region.law.status == "wanted"
            && let Some(at) = self.region.law.last_seen
        {
            self.law_call(at);
        }
    }

    // ----- the clock -----

    pub(crate) fn law_tick(&mut self, dt: f64) {
        if self.region.law.lamps.is_none() {
            self.region.law.lamps = Some(self.law_masts());
        }
        self.law_pace();
        self.law_read();
        let l = &mut self.region.law;
        l.look_t += dt;
        if l.look_t > LOOK - 1e-6 {
            let step = std::mem::take(&mut l.look_t);
            self.law_look(step);
            self.law_zone(step);
            self.law_terms();
            self.amends_tick();
            self.law_face();
            self.law_prices();
            self.law_war();
        }
        self.law_patrol(dt);
    }

    /// The third level: every squad of the garrison fires at sight. Taken or
    /// free again, the player is nobody's enemy, whoever began it.
    fn law_war(&mut self) {
        let l = &self.region.law;
        let now = match l.status.as_str() {
            "wanted" | "escaped" if l.level >= 3 => "war",
            "wanted" | "escaped" => "wanted",
            "arrest" | "transport" | "prison" => "held",
            _ => "free",
        };
        let was = std::mem::replace(&mut self.region.law.war, now);
        let on = now == "war";
        if on || was == "war" || (now != was && now != "wanted") {
            let ids: Vec<String> = (self.region.squads.groups.iter())
                .filter(|g| g.side == Side::Garrison && g.hostile != on)
                .map(|g| g.id.clone())
                .collect();
            for id in ids {
                self.squad_hostile(&id, on);
            }
        }
    }

    /// A patrol on its round comes within a word of the player (squads):
    /// true when the law has something to say, so nobody wishes a good shift.
    pub(crate) fn law_meets(&mut self, car: usize) -> bool {
        let l = &self.region.law;
        if self.law_holds() || l.status == "prison" || l.patrol.busy() {
            return true;
        }
        let (at, level, now) = (self.region.fleet.cars[car].pos, self.law_level(), self.t);
        if level == 0 {
            return false;
        }
        if level > 1 {
            let Some((p, _)) = self.law_shape() else {
                return true;
            };
            self.law_say(
                "Патруль",
                "Патруль узнал вас",
                "стойте на месте: сюда едет конвой",
                "alarm",
                Some(at),
            );
            self.region.law.last_seen = Some(p);
            self.law_call(p);
            return true;
        }
        let open = || self.region.law.records.iter().filter(|r| r.open());
        let sum: i64 = open().map(|r| r.fine).sum();
        let left = (open().filter_map(|r| r.due_t))
            .fold(f64::MAX, f64::min)
            .min(now + 5_940.0)
            - now;
        let min = many((left / 60.0).ceil() as i64, "минута", "минуты", "минут");
        self.law_say(
            "Патруль",
            &format!("Патруль: за вами штраф, {sum} кр"),
            &format!("осталось {min}: Tab — Допуск"),
            "warn",
            Some(at),
        );
        true
    }

    /// The lights over the yards (the places' masts), system frame.
    fn law_masts(&self) -> Vec<V3> {
        let mut out = Vec::new();
        for (id, pl) in &self.places.list {
            if let Some(list) = self.places.raw[id.as_str()]["decor"].as_array() {
                for m in list.iter().filter(|m| m["kind"] == "mast") {
                    if let Some(p) = local3(&m["pos"]) {
                        out.push(pl.frame.to_system([p[0], p[1] + 1.5, p[2]]));
                    }
                }
            }
        }
        out
    }

    /// How fast the person goes (their eyes come once a frame).
    fn law_pace(&mut self) {
        let (now, eyes) = (self.t, self.person_at());
        let l = &mut self.region.law;
        let Some(e) = eyes else { return };
        match l.was {
            Some((p, t)) if now - t > 0.15 => {
                l.pace = dist(p, e) / (now - t);
                l.was = Some((e, now));
            }
            Some(_) => {}
            None => l.was = Some((e, now)),
        }
    }

    /// Deeds that the core's other parts tell only as facts: shots of the
    /// player among people, crates that are not theirs.
    fn law_read(&mut self) {
        let from = self.region.law.read.min(self.facts.len());
        self.region.law.read = self.facts.len();
        let mut deeds: Vec<(&str, String, V3, String, Option<i64>)> = Vec::new();
        let mut fines: Vec<(i64, String)> = Vec::new();
        let mut shots: Vec<(V3, V3)> = Vec::new();
        let mut works: Vec<amends::Work> = Vec::new();
        for f in &self.facts[from..] {
            match f.kind.as_str() {
                "shot" if f.data["by"] == "player" => {
                    shots.extend(local3(&f.data["from"]).zip(local3(&f.data["to"])));
                }
                // The port takes its fines at once: one register for all.
                "fine" => {
                    let why = f.data["why"].as_str().unwrap_or("нарушение посадки");
                    fines.push((f.data["credits"].as_i64().unwrap_or(0), why.into()));
                }
                "moved" => {
                    let Some(it) = f.data["item"]
                        .as_str()
                        .and_then(|id| self.econ.item(id).ok())
                    else {
                        continue;
                    };
                    if it.loc != Loc::Beam
                        || it.contract.is_some()
                        || matches!(it.owner.as_str(), "player" | "")
                    {
                        continue;
                    }
                    let Some(p) = self.person_at() else { continue };
                    let base = it
                        .good
                        .as_ref()
                        .and_then(|g| self.region.data.goods.get(g))
                        .map_or(30, |g| g.base);
                    let how = format!("взят чужой груз: {}", it.name.to_lowercase());
                    deeds.push(("theft", it.owner.clone(), p, how, Some(base * 2)));
                }
                kind => works.extend(self.amends_work_of(kind, &f.data)),
            }
        }
        for w in works {
            self.amends_did(w);
        }
        for (kind, org, at, how, fine) in deeds {
            self.law_deed(kind, &org, at, &how, fine);
        }
        for (a, b) in shots {
            self.law_wound(a, b);
        }
        for (fine, how) in fines {
            let id = self.law_id("r");
            let def = self.region.law.data.crimes.get("corridor").cloned();
            self.region.law.records.push(Record {
                id,
                kind: "corridor".into(),
                name: def.map_or_else(String::new, |d| d.name),
                org: "port".into(),
                t: self.t,
                place_name: "Д1".into(),
                how,
                witness: "диспетчер Д1".into(),
                level: 1,
                fine,
                status: "paid".into(),
                ..Record::default()
            });
        }
    }

    /// A bolt of the player goes through somebody of a town: a wound, worse
    /// than gunfire. In a fight with raiders nobody asks about a stray one.
    fn law_wound(&mut self, from: V3, to: V3) {
        let now = self.t;
        let l = dist(from, to);
        let raid = (self.region.squads.groups.iter())
            .filter(|g| g.side == Side::Rust)
            .flat_map(|g| &g.men)
            .any(|m| m.fights() && dist(m.pos, from) < 150.0);
        let fight = raid || now - self.fight.fighter.last_hit_t < DEFENCE_S;
        if l < 0.1 || fight || self.law_holds() || self.prison_holds() {
            return;
        }
        let dir = scale(sub(to, from), 1.0 / l);
        let mut best: Option<(f64, String, Value, V3)> = None;
        for (pid, pl) in &self.places.list {
            let near = dist(pl.frame.origin, from) < pl.radius.max(700.0) + l;
            if !near || matches!(pid.as_str(), "raiders" | "prison") {
                continue;
            }
            let up = pl.frame.dir_to_system([0.0, 1.0, 0.0]);
            for s in &pl.spots {
                if !matches!(s["kind"].as_str(), Some("npc" | "guard")) {
                    continue;
                }
                let Some(feet) = local3(&s["pos"]).map(|q| pl.frame.to_system(q)) else {
                    continue;
                };
                let tall = if s["pose"] == "sit" { 1.25 } else { 1.7 };
                let k = dot(sub(mad(feet, up, tall * 0.5), from), dir);
                if k <= 0.0 || k > l + 0.3 || best.as_ref().is_some_and(|b| b.0 < k) {
                    continue;
                }
                let p = mad(from, dir, k);
                let h = dot(sub(p, feet), up).clamp(0.2, tall - 0.12);
                if dist(p, mad(feet, up, h)) < 0.3 {
                    best = Some((k, pid.clone(), s.clone(), p));
                }
            }
        }
        let Some((_, place, spot, at)) = best else {
            return;
        };
        let id = spot["id"].as_str().unwrap_or("").to_string();
        let name = spot["name"].as_str().unwrap_or("прохожий").to_string();
        let hurt = &mut self.region.law.hurt;
        hurt.retain(|_, t| now < *t);
        if hurt.insert(id.clone(), now + HURT_S).is_some() {
            return;
        }
        self.fact(
            "person_hit",
            json!({"place": place, "spot": id, "name": name, "at": at, "s": HURT_S}),
        );
        let Some((_, org)) = self.peopled(at) else {
            return;
        };
        let how = format!("ранен человек: {name}");
        // The shots that were just heard are this very deed.
        let deeds = &mut self.region.law.deeds;
        if let Some(d) = deeds
            .iter_mut()
            .find(|d| d.kind == "gunfire" && d.org == org)
        {
            d.kind = "wound".into();
            d.how = how;
            return;
        }
        self.law_crime("wound", &org, at, &how);
    }

    /// Terms that ran out: the fine doubles once and the garrison looks for
    /// the debtor.
    fn law_terms(&mut self) {
        let now = self.t;
        let k = self.region.law.data.late_k;
        let mut late = Vec::new();
        for r in self.region.law.records.iter_mut() {
            if r.status == "open" && r.due_t.is_some_and(|t| t <= now) {
                r.status = "late".into();
                r.fine *= k;
                r.level = r.level.max(2);
                r.due_t = None;
                late.push((r.id.clone(), r.name.to_lowercase(), r.fine));
            }
        }
        for (id, name, fine) in late {
            self.fact("fine_doubled", json!({"record": id, "fine": fine}));
            self.law_say(
                "Реестр",
                &format!("Штраф просрочен: теперь {fine} кр"),
                &format!("{name}, вас ищет патруль"),
                "alarm",
                None,
            );
            if let Some((p, _)) = self.law_shape() {
                self.region.law.last_seen = Some(p);
            }
            self.law_weigh();
        }
    }

    /// A wanted face near a guard, a camera or a driver while no patrol is on
    /// its way: they call it.
    fn law_face(&mut self) {
        let l = &self.region.law;
        if l.level < 2
            || !matches!(l.status.as_str(), "wanted" | "escaped")
            || l.patrol.busy()
            || l.patrol.delay > 0.0
            || l.deeds.iter().any(|d| d.kind == "seen")
        {
            return;
        }
        if l.status == "escaped" && !self.prison_json()["chase"].is_null() {
            return;
        }
        let Some((p, car)) = self.law_shape() else {
            return;
        };
        let calm = self.guard.state.is_empty() && self.t - self.guard.since > 45.0;
        if !World::on_moon(p) && !calm {
            return;
        }
        let lit = self.law_lit(p);
        let wits: Vec<Witness> = self
            .law_watchers(p)
            .into_iter()
            .filter(|w| w.kind != "npc" && self.law_sees(w, p, lit, car.is_some()))
            .collect();
        if wits.is_empty() {
            return;
        }
        let id = self.law_id("d");
        let t = self.t;
        self.region.law.deeds.push(Deed {
            id,
            kind: "seen".into(),
            org: "garrison".into(),
            at: p,
            t,
            wits,
            ..Deed::default()
        });
    }

    /// The closed zone at a point: (key, its organisation, its name). Whom
    /// it lets in is the law's own number or the zone's (`rep`).
    fn law_zone_at(&self, p: V3) -> Option<(String, String, String)> {
        for (id, pl) in &self.places.list {
            if !pl.region || dist(pl.frame.origin, p) > pl.radius.max(60.0) {
                continue;
            }
            let l = pl.frame.to_local(p);
            let free = self.region.law.data.zone_free_rep;
            let shut = |z: &Value| {
                let org = z["org"].as_str().unwrap_or("garrison");
                self.law_rep_of(org) < z["rep"].as_i64().unwrap_or(free)
            };
            if let Some(z) = pl
                .zones
                .iter()
                .find(|z| z["kind"] == "restricted" && in_box(z, l) && shut(z))
            {
                return Some((
                    format!("{id}/{}", z["id"].as_str().unwrap_or("")),
                    z["org"].as_str().unwrap_or("garrison").into(),
                    z["name"].as_str().unwrap_or("Закрытая зона").into(),
                ));
            }
        }
        None
    }

    /// In a closed zone: three warnings, five seconds each, if anybody sees.
    fn law_zone(&mut self, dt: f64) {
        if self.law_holds() || self.prison_holds() || self.person_mode() == 2 {
            return;
        }
        let Some(p) = self.person_at() else { return };
        let zone = self.law_zone_at(p);
        let Some((key, org, name)) = zone else {
            self.region.law.stay = Stay::default();
            return;
        };
        if self.region.law.stay.key != key {
            self.region.law.stay = Stay {
                key,
                ..Stay::default()
            };
        }
        let lit = self.law_lit(p);
        let seen = self
            .law_watchers(p)
            .into_iter()
            .find(|w| self.law_sees(w, p, lit, false));
        let Some(w) = seen else { return };
        let step = self.region.law.data.zone_step_s;
        let s = &mut self.region.law.stay;
        s.t += dt;
        let n = (s.t / step) as u8;
        if n < 3 && s.told <= n {
            s.told = n + 1;
            let told = s.told;
            self.law_say(
                &w.name,
                &format!("{}: «Сюда нельзя. Выйдите»", w.name),
                &format!("{name} · предупреждение {told} из 3"),
                "warn",
                Some(w.pos),
            );
        } else if n >= 3 && s.told < 4 {
            s.told = 4;
            self.law_crime("trespass", &org, p, "остался в закрытой зоне");
        }
    }

    // ----- acts -----

    pub(crate) fn law_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "law_pay" => self.a_law_pay(a),
            "law_amends" => self.a_law_amends(a),
            "law_talk" => self.a_law_talk(a),
            "law_surrender" => self.a_law_surrender(),
            "law_relay" => self.a_law_relay(a),
            _ => return None,
        })
    }

    /// The account that takes an organisation's fines.
    fn law_account(&self, org: &str) -> String {
        self.region
            .law
            .data
            .accounts
            .get(org)
            .cloned()
            .unwrap_or_else(|| "n:garrison".into())
    }

    /// `law_pay {record?}`: one record, or every one that money closes. On
    /// the own wristband, at a law's desk or to the patrol.
    fn a_law_pay(&mut self, a: &Value) -> Res<Value> {
        if self.law_holds() || self.region.law.status == "prison" {
            return Err("поздно платить: вы задержаны".into());
        }
        let one = a["record"].as_str();
        let list: Vec<Record> = self
            .region
            .law
            .records
            .iter()
            .filter(|r| r.open() && one.is_none_or(|id| r.id == id))
            .cloned()
            .collect();
        if list.is_empty() {
            return Err("открытых записей нет".into());
        }
        let list: Vec<Record> = list.into_iter().filter(|r| r.fine > 0).collect();
        if list.is_empty() {
            return Err("деньгами это не закрыть: только срок".into());
        }
        let sum: i64 = list.iter().map(|r| r.fine).sum();
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < sum {
            return Err(format!("нужно {sum} кр, есть {have} кр"));
        }
        for r in &list {
            let to = self.law_account(&r.org);
            let why = format!("штраф: {}", r.name.to_lowercase());
            self.pay("player", &to, r.fine, &why)?;
            if let Some(x) = self.region.law.records.iter_mut().find(|x| x.id == r.id) {
                x.status = "paid".into();
                x.due_t = None;
                x.work = false;
            }
            self.fact("fine_paid", json!({"record": r.id, "credits": r.fine}));
            // Paid in time: a part of the good name comes back.
            let back = self
                .region
                .law
                .data
                .crimes
                .get(&r.kind)
                .map_or(0, |d| -d.rep / 3);
            if r.status == "open" {
                self.law_rep(&r.org, back, "штраф оплачен вовремя");
            }
        }
        self.law_say(
            "Реестр",
            &format!("Оплачено: {sum} кр"),
            "запись закрыта",
            "ok",
            None,
        );
        self.law_weigh();
        Ok(json!({"credits": sum, "closed": list.len()}))
    }

    /// `law_talk {how: "pay" | "threat", armed?}`: stop the report of the
    /// nearest witness.
    fn a_law_talk(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let how = a["how"].as_str().unwrap_or("pay");
        let reach = if how == "threat" {
            self.region.law.data.threat_m
        } else {
            self.region.law.data.talk_m
        };
        let mut best: Option<(f64, usize, usize)> = None;
        for (i, d) in self.region.law.deeds.iter().enumerate() {
            for (k, w) in d.wits.iter().enumerate() {
                if matches!(w.state.as_str(), "call" | "wait") {
                    let l = dist(w.pos, p);
                    if best.is_none_or(|b| l < b.0) {
                        best = Some((l, i, k));
                    }
                }
            }
        }
        let (l, i, k) = best.ok_or("никто не докладывает")?;
        if l > reach {
            return Err(format!("далеко до свидетеля: {l:.1} м, нужно {reach:.1} м"));
        }
        let d = self.region.law.deeds[i].clone();
        let w = d.wits[k].clone();
        if !matches!(w.kind.as_str(), "npc" | "driver") {
            return Err("с караулом не договориться".into());
        }
        if how == "threat" {
            let weapon = self
                .thing_in_hand()
                .and_then(|t| self.thing_def(&t.kind).map(|d| d.class == "weapon"));
            if weapon != Some(true) && a["armed"].as_bool() != Some(true) {
                return Err("нечем угрожать".into());
            }
            self.law_quiet(i, k, "scared");
            // Too frightened to tell of the threat itself.
            let until = self.t + 180.0;
            self.region.law.scared.insert(w.id.clone(), until);
            let rep = self.region.law.data.threat_rep;
            self.law_rep(&d.org, rep, "угроза свидетелю");
            // A worse deed, if anybody else sees it.
            self.law_crime("threat", &d.org, p, "угрожал свидетелю оружием");
            return Ok(json!({"witness": w.id, "credits": 0}));
        }
        let price = self.law_hush(&d);
        let to = self.law_account(&d.org);
        self.pay("player", &to, price, "за молчание")?;
        self.law_quiet(i, k, "paid");
        Ok(json!({"witness": w.id, "credits": price}))
    }

    /// The price of silence about a deed.
    fn law_hush(&self, d: &Deed) -> i64 {
        let l = &self.region.law.data;
        let def = l.crimes.get(&d.kind).map_or(30, |c| c.fine);
        let fine = d.fine.map_or(def, |f| f.max(def));
        (fine * l.hush_pct + 99) / 100
    }

    /// A witness says a last word and reports nothing.
    fn law_quiet(&mut self, i: usize, k: usize, how: &str) {
        let words = self.law_words(how, "");
        let d = &mut self.region.law.deeds[i];
        let w = &mut d.wits[k];
        w.state = "quiet".into();
        let (id, who, pos, deed) = (w.id.clone(), w.name.clone(), w.pos, d.id.clone());
        let more = d.wits.iter().any(|x| x.state == "call");
        self.fact(
            "report_stopped",
            json!({"deed": deed, "witness": id, "how": how}),
        );
        self.law_say(
            &who,
            &format!("{who}: «{words}»"),
            if more {
                "но докладывает ещё один"
            } else {
                "доклада не будет"
            },
            "ok",
            Some(pos),
        );
    }

    /// `law_relay {}` at the relay's box: no radio for ten minutes, unless
    /// somebody sees it.
    fn a_law_relay(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let (_, at) = self.spot("relay", "relay_box").ok_or("здесь нет щитка")?;
        let d = dist(at, p);
        if d > 2.8 {
            return Err(format!("далеко до щитка: {d:.1} м"));
        }
        if self.t < self.region.law.relay_off {
            return Err("ретранслятор уже молчит".into());
        }
        // Whoever sees it reports before the radio dies.
        self.law_crime("relay", "kupol", at, "отключён ретранслятор");
        let until = self.t + 600.0;
        self.region.law.relay_off = until;
        self.fact("relay_off", json!({"until": until}));
        self.law_say(
            "",
            "Ретранслятор молчит",
            "10 минут доклады не проходят",
            "ok",
            None,
        );
        Ok(json!({"until": until}))
    }

    // ----- the page's side -----

    pub(crate) fn law_json(&self) -> Value {
        let l = &self.region.law;
        let wanted: BTreeMap<&String, i64> = l
            .rep
            .keys()
            .map(|o| {
                let top = l
                    .records
                    .iter()
                    .filter(|r| r.counts() && r.org == *o)
                    .map(|r| r.level)
                    .max();
                (o, top.unwrap_or(0))
            })
            .collect();
        let rank: BTreeMap<&String, String> =
            l.rep.iter().map(|(o, v)| (o, self.law_rank(*v))).collect();
        let moved: BTreeMap<&String, Value> = l
            .moved
            .iter()
            .map(|(o, (d, why, t))| (o, json!({"d": d, "why": why, "t": t})))
            .collect();
        // The report that comes through first.
        let calls = || {
            l.deeds
                .iter()
                .flat_map(|d| d.wits.iter().map(move |w| (d, w)))
                .filter(|(_, w)| matches!(w.state.as_str(), "call" | "wait"))
        };
        let report = calls()
            .filter(|(d, w)| d.kind != "seen" && w.state == "call")
            .min_by(|a, b| a.1.left_s.total_cmp(&b.1.left_s))
            .map(|(d, w)| {
                json!({
                    "deed": d.id, "witness": w.name, "id": w.id, "kind": w.kind, "place": w.place,
                    "spot": w.id, "pos": w.pos, "left_s": w.left_s, "total_s": w.total_s,
                    "price": self.law_hush(d),
                    "talk": matches!(w.kind.as_str(), "npc" | "driver"),
                    "link": self.law_link(w.pos),
                    "others": d.wits.iter().filter(|x| x.state == "call").count() - 1,
                })
            });
        let calling: Vec<Value> = calls()
            .map(|(_, w)| json!({"id": w.id, "place": w.place, "left_s": w.left_s}))
            .collect();
        let fine: i64 = l.records.iter().filter(|r| r.open()).map(|r| r.fine).sum();
        let last = l.records.len().saturating_sub(24);
        let crimes: Vec<Value> = l.records[last..]
            .iter()
            .map(|r| {
                let mut v = json!(r);
                v["closed"] = json!(!r.open());
                v
            })
            .collect();
        // The prison counts the sentence down itself.
        let held = self.prison_holds();
        let status = if held { "prison" } else { l.status.as_str() };
        let left = if held {
            self.region.prison.left_s
        } else {
            l.sentence_s as f64
        };
        let price: BTreeMap<&String, f64> =
            l.rep.keys().map(|o| (o, self.law_price_k(o))).collect();
        let way: BTreeMap<&String, Value> = l.rep.keys().map(|o| (o, self.amends_way(o))).collect();
        json!({
            "rep": l.rep, "rank": rank, "moved": moved, "wanted": wanted, "level": l.level,
            "price": price, "way": way, "amends": self.amends_json(),
            "jobs": self.amends_jobs(),
            "fine": fine, "crimes": crimes, "status": status,
            "sentence_s": if held { self.region.prison.sentence_s } else { l.sentence_s as f64 },
            "left_s": left, "debt": self.atc.debt,
            "report": report, "calling": calling, "said": l.said,
            "patrol": self.law_patrol_json(),
            "link": self.person_at().map(|p| self.law_link(p)),
            "relay_off": (l.relay_off > self.t).then_some(l.relay_off - self.t),
        })
    }

    // ----- the debugger's starts -----

    /// The register as it was at the start, no patrol, nobody watching.
    pub(crate) fn law_clean(&mut self) {
        self.law_hide_all();
        let start: BTreeMap<String, i64> = self
            .region
            .data
            .orgs
            .iter()
            .map(|(k, o)| (k.clone(), o.start))
            .collect();
        let read = self.facts.len();
        let l = &mut self.region.law;
        *l = Law {
            data: l.data.clone(),
            rep: start,
            status: "free".into(),
            next: l.next,
            lamps: l.lamps.take(),
            said: Said {
                n: l.said.n,
                ..Said::default()
            },
            read,
            ..Law::default()
        };
    }

    /// Before any start of the debugger: no patrol, nobody is held. For the
    /// prison's own starts there is a record that brought the player there.
    pub(crate) fn law_before_setup(&mut self, scenario: &str, stage: &str) {
        self.prison_forget();
        self.watch_calm();
        let l = &self.region.law;
        if l.status != "free" || !l.patrol.state.is_empty() || !l.deeds.is_empty() {
            if self.law_holds() {
                self.fleet_player_out();
            }
            self.law_clean();
        }
        if scenario != "story_prison" || STAGES.contains(&stage) {
            return;
        }
        self.law_clean();
        self.region.law.status = "prison".into();
        self.region.law.sentence_s = self.region.law.data.sentence.two;
        let at = self.spot("farm", "park_1").map_or([0.0; 3], |s| s.1);
        let how = "угнана чужая машина";
        self.law_record("car_theft", "kupol", how, at, "Бен Ортега", None);
        self.region.law.said = Said {
            n: self.region.law.said.n,
            ..Said::default()
        };
    }

    /// Before any other jump of the debugger: who is held (the arrest, the
    /// ride, a term) is free first. Who is wanted stays wanted.
    pub(crate) fn law_before_warp(&mut self) {
        self.watch_calm();
        if self.law_holds() || self.prison_holds() {
            self.law_before_setup("", "");
        }
    }

    pub(crate) fn law_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "story_prison" || !STAGES.contains(&stage) {
            return None;
        }
        if self.region.fleet.player.is_some() {
            self.fleet_player_out();
        }
        self.law_clean();
        Some(match stage {
            "start" => self.law_setup_start(),
            "records" => self.law_setup_records(),
            "arrest" => self.law_setup_arrest(),
            "amends" => self.law_setup_amends(),
            _ => self.law_setup_ride(),
        })
    }

    /// At «Оранжереи» beside the farm's rover, the loader looks this way.
    fn law_setup_start(&mut self) -> Res<Value> {
        self.law_farm_rover()?;
        if let Some(i) = self.region.story.index("prison") {
            self.region.story.runs[i] = Default::default();
        }
        self.story_begin("prison")?;
        // «Сова» is the voice that meets the fugitive after the prison: the
        // story ends where it began.
        self.law_say(
            "Сова",
            "Сова: у «Оранжерей» вездеход, ключ в замке",
            "возьмите его, а попадётесь — найдите меня",
            "",
            None,
        );
        Ok(json!({"place": "farm", "car": FARM_CAR, "witness": "farm_loader"}))
    }

    /// The farm's own rover, whole, at its stand.
    fn law_farm_rover(&mut self) -> Res<usize> {
        let i = self.fleet_index(FARM_CAR).ok_or("нет машины фермы")?;
        let (s, at) = self.spot("farm", "park_1").ok_or("нет стоянки")?;
        let pl = self.places.get("farm").ok_or("нет фермы")?;
        let yaw = s["yaw"].as_f64().unwrap_or(180.0).to_radians();
        let f = pl.frame.dir_to_system([-yaw.sin(), 0.0, -yaw.cos()]);
        let xz = self.region.geo.xz(at);
        let (e, _, so) = self.region.geo.axes(xz[0], xz[1]);
        let yaw = (-dot(f, e)).atan2(-dot(f, so));
        self.fleet_fix(i, "hull", 1_000);
        for p in ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "motor"] {
            self.fleet_fix(i, p, 100);
        }
        self.fleet_place(i, xz[0], xz[1], yaw);
        let c = &mut self.region.fleet.cars[i];
        c.wreck = false;
        c.engine = false;
        c.energy = 100.0;
        c.rented = false;
        c.locked = false;
        Ok(i)
    }

    /// Two open records and the desk of the law in front.
    fn law_setup_records(&mut self) -> Res<Value> {
        let farm = self.spot("farm", "park_1").ok_or("нет стоянки")?.1;
        let hub = self.spot("hub", "gate").ok_or("нет ворот")?.1;
        let how = "взят ящик еды у причала";
        self.law_record("theft", "kupol", how, farm, "Бен Ортега", Some(48));
        self.law_record(
            "damage",
            "pereval",
            "помят грузовик «Вол»",
            hub,
            "Штефан Борн",
            None,
        );
        let l = &mut self.region.law;
        let r = &mut l.records[0];
        r.t -= 340.0;
        r.due_t = r.due_t.map(|t| t - 340.0);
        l.said = Said {
            n: l.said.n,
            ..Said::default()
        };
        self.law_rep("garrison", 70, "помощь посту");
        self.debug_credits(200);
        let desks = self.places.terminals_of("law");
        let desk = ["settlement", "garrison"]
            .iter()
            .find_map(|p| desks.iter().find(|d| d.0 == *p))
            .ok_or("нет стойки закона")?;
        Ok(json!({"place": desk.0, "terminal": desk.1.id}))
    }
}

/// The rover of «Оранжереи» that stands at its yard.
pub(crate) const FARM_CAR: &str = "v_farm1";
