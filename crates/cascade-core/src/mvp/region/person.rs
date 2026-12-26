//! The person: things in hand, on the belt and in the pack, water and air.
//!
//! A hand-size thing ([`Thing`]) is always in exactly one place ([`TLoc`]):
//! in a hand, in both hands, on the belt, in the pack, on one of the two
//! mounts beside the pack, at the hip, on the back, lying in the world, in a
//! locker, in a box, at a spot of a machine, or gone. Its kind comes from the
//! data (`things`), its mass is whole grams, its water whole millilitres.
//! Every take, put, drink and fill is an act with the eyes' position (BODY-2)
//! and a fact.
//!
//! The carbine and the multitool are things like any other (ADR 0090): the
//! one fires and the other lifts only when it is in the hand. How long a
//! thing is decides where it goes: a long one hangs on a mount, where it is
//! seen, or lies in a weapon backpack, a case or a crate.
//!
//! Water is the body's need (Star Citizen's hydration, simpler: only water):
//! it falls with time, faster at a run; below a fifth the body runs only in
//! short bursts, at zero it walks and health does not come back. A seat or a
//! bed heals at once (a bed twice as fast), a meal helps. A sip is 125 ml. The taps
//! of a place run while its node has water enough (`net`), so a dry node is
//! dry at the tap. The suit holds air for `suit_air_min` minutes outside a
//! pressurised room; without air health falls.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, add, dist, mad, norm, scale, sub};
use super::super::places::Places;
use super::super::terrain::{MOON_CENTER, R_M};
use super::data::ThingDef;
use super::{Region, local3};
use serde::Serialize;
use serde_json::{Value, json};

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];
/// The debugger's starts of things: scenario `hands`.
pub const HANDS: &[&str] = &["pack", "locker"];
/// Hands, metres from the eyes (HAND_REACH and a little for the lean).
pub const REACH: f64 = 2.6;
/// Places on the belt.
pub const BELT: usize = 4;
/// Millilitres a second from a tap into a bottle.
pub const TAP_ML_S: f64 = 420.0;
/// A tap runs while its node holds at least this part of its water tank.
pub const TAP_MIN: f64 = 0.15;
/// Seconds of air a full bottle of air gives back.
pub const AIR_BOTTLE_S: f64 = 1_800.0;
/// With more than this on the body (grams) it only walks.
pub const RUN_G: i64 = 40_000;
/// Below this much water (0…100) the body runs only in short bursts, slower.
pub const DRY: f64 = 20.0;
/// How fast a thrown thing may start, m/s.
pub const THROW: f64 = 9.0;
/// Litres in a locker.
pub const LOCKER_L: f64 = 120.0;
/// Litres of hand things in the bed of a vehicle (one cargo cell).
pub(crate) const BED_L: f64 = 480.0;
/// The longest thing that goes into such a bed, centimetres.
const BED_CM: i64 = 200;
/// The two mounts for long things, on the back beside the pack.
pub(crate) const MOUNTS: [TLoc; 2] = [TLoc::Sling, TLoc::Sling2];
/// A meal keeps the body fed for this long, seconds: health comes back faster.
pub const FED_S: f64 = 2_400.0;

/// The part's own numbers (what the vends sell).
pub(super) fn own() -> &'static Value {
    static OWN: std::sync::OnceLock<Value> = std::sync::OnceLock::new();
    OWN.get_or_init(|| {
        serde_json::from_str(include_str!("../../../data/mvp-hands.json")).unwrap_or(Value::Null)
    })
}

/// Where a thing is: exactly one of these.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "at", rename_all = "snake_case")]
pub enum TLoc {
    /// In the right hand.
    Hand,
    /// Carried in both hands.
    Hands,
    Belt {
        slot: usize,
    },
    Pack,
    /// On the mount at the right of the back (a carbine, a drill).
    Sling,
    /// On the mount at the left.
    Sling2,
    /// At the hip (a pistol).
    Hip,
    /// On the back (the pack itself).
    Back,
    /// Lying in the world, system position of its lowest point.
    World {
        pos: V3,
        yaw: f64,
    },
    /// Lying in the ship, in its own frame: it flies with it (hab.rs).
    Aboard {
        pos: V3,
        yaw: f64,
    },
    /// In a locker of a place.
    Locker {
        place: String,
        id: String,
    },
    /// In a box or a bag that lies or is carried.
    Box {
        id: String,
    },
    /// At a spot of a machine or a bench (its owner is that part).
    Spot {
        place: String,
        id: String,
    },
    /// In the trunk of a vehicle.
    Car {
        car: String,
    },
    /// In a place of a vehicle's cab (cabin.rs).
    Hold {
        car: String,
        hold: String,
    },
    /// On the outside of a vehicle, in its own metres: it goes where the
    /// vehicle goes (the case of diag.rs). `turn`: w, x, y, z.
    On {
        car: String,
        pos: V3,
        turn: [f64; 4],
    },
    /// In the person's own store at a place, behind its hatches (store.rs).
    Store {
        place: String,
    },
    Gone,
}

/// A hand-size thing.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Thing {
    pub id: String,
    pub kind: String,
    pub name: String,
    /// Whole grams without the water in it.
    pub empty_g: i64,
    /// Millilitres of water in it (1 g each).
    pub ml: i64,
    /// Percent: an air bottle, a battery.
    pub charge: i64,
    /// What a chunk or an ingot is of.
    pub good: Option<String>,
    /// 0…1000.
    pub quality: Option<i64>,
    /// What the forge knows of a module, a weapon or a part.
    pub module: Option<Value>,
    /// Whose it is, when not the player's.
    pub owner: Option<String>,
    /// Taken from its owner without right.
    pub stolen: bool,
    /// Hot until this time of the world (off a stove, out of a kettle).
    pub hot_until: f64,
    /// What is in the vessel is tea.
    pub tea: bool,
    /// It fell and lies on its side (toss.rs).
    pub tip: bool,
    /// Its stock and barrel are folded: shorter, and it does not fire.
    pub folded: bool,
    pub loc: TLoc,
}

impl Thing {
    /// Whole grams with the water in it.
    pub fn g(&self) -> i64 {
        self.empty_g + self.ml
    }
    pub fn carried(&self) -> bool {
        matches!(
            self.loc,
            TLoc::Hand
                | TLoc::Hands
                | TLoc::Belt { .. }
                | TLoc::Pack
                | TLoc::Sling
                | TLoc::Sling2
                | TLoc::Hip
                | TLoc::Back
        )
    }
}

/// The person's state.
#[derive(Clone, Debug)]
pub struct Person {
    pub things: Vec<Thing>,
    pub next: u64,
    /// 0…100.
    pub water: f64,
    pub air_s: f64,
    pub air_max_s: f64,
    /// Breathing the air of a room (or the ship, or a cabin).
    pub room: bool,
    /// The eyes this frame (system), when the page has told them.
    pub eyes: Option<V3>,
    /// 0 on foot, 1 in the pilot's seat, 2 in a vehicle, 3 sitting, 4 lying,
    /// 5 leaning on something.
    pub mode: u8,
    pub run: bool,
    pub crouch: bool,
    /// Inside the ship.
    pub aboard: bool,
    /// In a wagon: its nearest stop. What is let go there would lie on the track.
    pub stop: Option<V3>,
    pub lamp: bool,
    /// The last time a tap gave water, and what it owes its node, by node.
    pub tap_t: f64,
    pub tap_ml: std::collections::BTreeMap<String, i64>,
    /// Parts of a health point that hunger for air took.
    pub choke: f64,
    /// The needs do not run (debugger's old stages keep them still).
    pub still: bool,
    /// Fed until this time of the world.
    pub fed_until: f64,
    warned: u8,
}

impl Default for Person {
    fn default() -> Self {
        Person {
            things: Vec::new(),
            next: 0,
            water: 72.0,
            air_s: 2_700.0,
            air_max_s: 2_700.0,
            room: true,
            eyes: None,
            mode: 0,
            run: false,
            crouch: false,
            aboard: false,
            stop: None,
            lamp: false,
            tap_t: -1e9,
            tap_ml: Default::default(),
            choke: 0.0,
            still: false,
            fed_until: -1.0,
            warned: 0,
        }
    }
}

impl Person {
    pub fn new(_seed: u64, r: &Region, places: &Places) -> Person {
        let max = r.data.needs.suit_air_min * 60.0;
        let mut p = Person {
            air_s: max,
            air_max_s: max,
            ..Person::default()
        };
        let mut put = |r: &Region, kind: &str, extra: &Value, loc: TLoc| {
            let t = make(r, &mut p.next, kind, extra, loc);
            if let Some(t) = t {
                p.things.push(t);
            }
        };
        // What the player carries at the start.
        put(r, "backpack", &Value::Null, TLoc::Back);
        put(r, "carbine", &Value::Null, TLoc::Sling);
        put(r, "canteen", &json!({"ml": 250}), TLoc::Belt { slot: 0 });
        put(r, "medpen", &Value::Null, TLoc::Belt { slot: 1 });
        put(r, "multitool", &Value::Null, TLoc::Belt { slot: 2 });
        // What lies on tables, shelves and in lockers.
        for (pid, pl) in &places.list {
            for s in &pl.spots {
                let Some(list) = s["things"].as_array() else {
                    continue;
                };
                let Some(at) = local3(&s["pos"]) else {
                    continue;
                };
                let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians();
                let (sn, cs) = yaw.sin_cos();
                for (i, t) in list.iter().enumerate() {
                    let kind = t["kind"].as_str().unwrap_or("");
                    let mut extra = t.clone();
                    if extra["owner"].is_null() && !s["owner"].is_null() {
                        extra["owner"] = s["owner"].clone();
                    }
                    if super::daily::litres_of(s).is_some() {
                        let id = s["id"].as_str().unwrap_or("").to_string();
                        put(
                            r,
                            kind,
                            &extra,
                            TLoc::Locker {
                                place: pid.clone(),
                                id,
                            },
                        );
                        continue;
                    }
                    let q = t["at"].as_array();
                    let (dx, dz) = match q {
                        Some(q) if q.len() >= 2 => {
                            (q[0].as_f64().unwrap_or(0.0), q[1].as_f64().unwrap_or(0.0))
                        }
                        _ => (0.22 * (i as f64 - (list.len() as f64 - 1.0) * 0.5), 0.0),
                    };
                    // The offset turns with the spot (yaw + to the left).
                    let l = add(at, [dx * cs + dz * sn, 0.0, -dx * sn + dz * cs]);
                    let turn = t["yaw"].as_f64().unwrap_or(0.0).to_radians() + yaw;
                    put(
                        r,
                        kind,
                        &extra,
                        TLoc::World {
                            pos: pl.frame.to_system(l),
                            yaw: turn,
                        },
                    );
                }
            }
        }
        // What lies in the ship.
        for (kind, loc) in super::super::hab::first_things() {
            put(r, &kind, &Value::Null, loc);
        }
        p
    }

    pub fn get(&self, id: &str) -> Option<&Thing> {
        self.things.iter().find(|t| t.id == id)
    }
    pub fn get_mut(&mut self, id: &str) -> Option<&mut Thing> {
        self.things.iter_mut().find(|t| t.id == id)
    }
    /// What the hand (or both hands) holds.
    pub fn in_hand(&self) -> Option<&Thing> {
        self.things
            .iter()
            .find(|t| matches!(t.loc, TLoc::Hand | TLoc::Hands))
    }
    pub fn back(&self) -> Option<&Thing> {
        self.things.iter().find(|t| t.loc == TLoc::Back)
    }
}

/// A new thing of a known kind.
fn make(r: &Region, next: &mut u64, kind: &str, extra: &Value, loc: TLoc) -> Option<Thing> {
    let d = r.data.things.get(kind)?;
    *next += 1;
    let good = extra["good"].as_str().map(str::to_string);
    let name = extra["name"].as_str().map_or_else(
        || match good.as_ref().and_then(|g| r.data.goods.get(g)) {
            Some(g) => format!("{}: {}", d.name, g.short),
            None => d.name.clone(),
        },
        str::to_string,
    );
    Some(Thing {
        id: format!("t{next}"),
        kind: kind.to_string(),
        name,
        empty_g: extra["g"].as_i64().unwrap_or(d.g),
        ml: extra["ml"].as_i64().unwrap_or(d.ml).clamp(0, d.ml.max(0)),
        charge: extra["charge"].as_i64().unwrap_or(100).clamp(0, 100),
        good,
        quality: extra["quality"].as_i64(),
        module: (!extra["module"].is_null()).then(|| extra["module"].clone()),
        owner: extra["owner"].as_str().map(str::to_string),
        stolen: extra["stolen"].as_bool().unwrap_or(false),
        hot_until: 0.0,
        tea: false,
        tip: false,
        folded: extra["folded"].as_bool().unwrap_or(false) && d.fold_cm > 0,
        loc,
    })
}

/// The surface under a point: where a thing put down comes to rest.
#[derive(Clone, Debug, PartialEq)]
pub struct Surface {
    /// The place it belongs to, or "moon".
    pub place: String,
    pub pos: V3,
    pub up: V3,
}

impl World {
    // ----- calls of the other parts -----

    pub(crate) fn thing_def(&self, kind: &str) -> Option<&ThingDef> {
        self.region.data.things.get(kind)
    }

    /// Make a thing of `kind` (a key of the data's `things`). `extra`: `name`,
    /// `g`, `ml`, `charge`, `good`, `quality`, `module`, `owner`, `stolen`.
    /// The id, or an empty string when the kind is unknown.
    pub(crate) fn thing_make(&mut self, kind: &str, extra: Value, loc: TLoc) -> String {
        let mut next = self.region.person.next;
        let Some(t) = make(&self.region, &mut next, kind, &extra, loc) else {
            return String::new();
        };
        self.region.person.next = next;
        let id = t.id.clone();
        self.fact(
            "thing",
            json!({"thing": id, "kind": kind, "grams": t.g(), "at": t.loc}),
        );
        self.region.person.things.push(t);
        id
    }

    /// A thing as it would be made, for a place that only says what is in it.
    pub(crate) fn thing_blank(&self, kind: &str, extra: &Value) -> Option<Thing> {
        make(&self.region, &mut 0, kind, extra, TLoc::Gone)
    }

    /// What the hand (or both hands) holds.
    pub(crate) fn thing_in_hand(&self) -> Option<Thing> {
        self.region.person.in_hand().cloned()
    }

    pub(crate) fn thing(&self, id: &str) -> Option<Thing> {
        self.region.person.get(id).cloned()
    }

    /// Move a thing (a fact). Reach and room are the caller's to check.
    ///
    /// The pack is a bag: off the back it keeps what is in it ([`TLoc::Box`]),
    /// on the back that is the person's pack again.
    pub(crate) fn thing_move(&mut self, id: &str, to: TLoc) {
        let p = &mut self.region.person;
        let Some(t) = p.get_mut(id) else {
            return;
        };
        t.tip = false;
        let from = std::mem::replace(&mut t.loc, to.clone());
        let bag = TLoc::Box { id: id.to_string() };
        let (was, now) = match (&from, &to) {
            (TLoc::Back, x) if *x != TLoc::Back => (TLoc::Pack, bag),
            (x, TLoc::Back) if *x != TLoc::Back => (bag, TLoc::Pack),
            _ => (TLoc::Gone, TLoc::Gone),
        };
        if was != TLoc::Gone {
            for x in p.things.iter_mut().filter(|x| x.loc == was) {
                x.loc = now.clone();
            }
        }
        self.fact("thing_moved", json!({"thing": id, "from": from, "to": to}));
    }

    /// Litres in a box or a bag, and what it holds.
    pub(crate) fn box_volume(&self, id: &str) -> (f64, f64) {
        let used: f64 = self
            .region
            .person
            .things
            .iter()
            .filter(|x| matches!(&x.loc, TLoc::Box { id: b } if b == id))
            .map(|x| self.thing_vol(x))
            .sum();
        let cap = self
            .thing(id)
            .and_then(|b| self.thing_def(&b.kind))
            .map_or(0.0, |d| d.cap);
        (used, cap)
    }

    /// Use a thing up: it is gone (into a machine, into the body).
    pub(crate) fn thing_gone(&mut self, id: &str, why: &str) {
        self.thing_move(id, TLoc::Gone);
        self.fact("thing_gone", json!({"thing": id, "why": why}));
        self.region.person.things.retain(|t| t.id != id);
    }

    /// Every thing at a spot of a place (put there by the spot's part).
    pub(crate) fn things_at_spot(&self, place: &str, id: &str) -> Vec<Thing> {
        self.region
            .person
            .things
            .iter()
            .filter(|t| matches!(&t.loc, TLoc::Spot { place: p, id: s } if p == place && s == id))
            .cloned()
            .collect()
    }

    /// Every thing the person carries goes into a locker (the prison keeps
    /// it). Answers how many.
    pub(crate) fn thing_drop_all_to(&mut self, place: &str, locker: &str) -> usize {
        let ids: Vec<String> = self
            .region
            .person
            .things
            .iter()
            .filter(|t| t.carried())
            .map(|t| t.id.clone())
            .collect();
        for id in &ids {
            self.thing_move(
                id,
                TLoc::Locker {
                    place: place.into(),
                    id: locker.into(),
                },
            );
        }
        ids.len()
    }

    /// Everything of a locker back onto the person where it was worn: the
    /// pack on the back, the sling, the hip, the belt, the rest in the pack.
    pub(crate) fn thing_take_all_from(&mut self, place: &str, locker: &str) -> usize {
        let mut list: Vec<Thing> = self
            .region
            .person
            .things
            .iter()
            .filter(
                |t| matches!(&t.loc, TLoc::Locker { place: p, id } if p == place && id == locker),
            )
            .cloned()
            .collect();
        // The pack first, so that the rest has where to go; then what has a
        // place of its own on the body.
        list.sort_by_key(|t| {
            let slot = self.thing_def(&t.kind).map(|d| d.slot.clone());
            match slot.as_deref() {
                Some("back") => 0,
                Some("sling" | "hip" | "belt") => 1,
                _ => 2,
            }
        });
        let mut n = 0;
        for t in &list {
            if let Some(to) = self.stow_place(t) {
                self.thing_move(&t.id, to);
                n += 1;
            }
        }
        n
    }

    /// The person's eyes (system), when known.
    pub(crate) fn person_at(&self) -> Option<V3> {
        self.region.person.eyes
    }

    /// 0 on foot, 1 in the pilot's seat, 2 in a vehicle, 3 sitting, 4 lying,
    /// 5 leaning on something.
    pub(crate) fn person_mode(&self) -> u8 {
        self.region.person.mode
    }

    /// The person's own account pays a node (a tap, a shop); a node's account
    /// is `n:<node>`.
    pub(crate) fn pay_node(&mut self, node: &str, amount: i64, why: &str) -> Res<()> {
        self.pay("player", &format!("n:{node}"), amount, why)
    }

    /// Litres in the pack and what it holds.
    pub(crate) fn pack_volume(&self) -> (f64, f64) {
        let p = &self.region.person;
        let used: f64 = p
            .things
            .iter()
            .filter(|t| t.loc == TLoc::Pack)
            .map(|t| self.thing_vol(t))
            .sum();
        let cap = p
            .back()
            .and_then(|b| self.thing_def(&b.kind))
            .map_or(0.0, |d| d.cap);
        (used, cap * self.forge_bonus("suit", "pack"))
    }

    /// The longest side of a thing as it is now, centimetres.
    pub(crate) fn thing_cm(&self, t: &Thing) -> i64 {
        // A weapon is as long as its parts make it (gunkit.rs).
        if let Some(cm) = self.gunkit_cm(t) {
            return cm;
        }
        self.thing_def(&t.kind).map_or(0, |d| match t.folded {
            true if d.fold_cm > 0 => d.fold_cm,
            _ => d.cm,
        })
    }

    /// The litres that a thing takes as it is now.
    pub(crate) fn thing_vol(&self, t: &Thing) -> f64 {
        let table = || self.thing_def(&t.kind).map_or(0.0, |d| d.vol);
        self.gunkit_vol(t).unwrap_or_else(table)
    }

    /// Why a bag or a box of this kind does not take a thing, whatever is in it
    /// already: by its class or by its length.
    pub(crate) fn takes_not(&self, bag: &str, t: &Thing) -> Option<String> {
        let b = self.thing_def(bag)?;
        let class = self.thing_def(&t.kind).map_or("", |d| d.class.as_str());
        if !b.only.is_empty() && !b.only.iter().any(|c| c == class) {
            return Some("сюда кладут только оружие и то, что к нему".into());
        }
        too_long(self.thing_cm(t), b.cap_cm)
    }

    /// The same of the pack that is on the back.
    fn pack_takes_not(&self, t: &Thing) -> Option<String> {
        let b = self.region.person.back()?.kind.clone();
        self.takes_not(&b, t)
    }

    /// Does a thing go into the pack on the back as it is now?
    pub(crate) fn pack_takes(&self, t: &Thing) -> bool {
        let (used, cap) = self.pack_volume();
        cap > 0.0 && used + self.thing_vol(t) <= cap + 1e-9 && self.pack_takes_not(t).is_none()
    }

    /// Whole grams on the person.
    pub(crate) fn carried_g(&self) -> i64 {
        let p = &self.region.person;
        let mut g: i64 = p.things.iter().filter(|t| t.carried()).map(Thing::g).sum();
        // What is in a carried box.
        for b in p.things.iter().filter(|t| t.carried()) {
            g += p
                .things
                .iter()
                .filter(|t| matches!(&t.loc, TLoc::Box { id } if *id == b.id))
                .map(Thing::g)
                .sum::<i64>();
        }
        g
    }

    /// Where a thing goes when it is put away, or `None` when there is no room.
    pub(crate) fn stow_place(&self, t: &Thing) -> Option<TLoc> {
        let d = self.thing_def(&t.kind)?;
        let p = &self.region.person;
        let free = |l: &TLoc| !p.things.iter().any(|x| x.loc == *l);
        let pack = || self.pack_takes(t).then_some(TLoc::Pack);
        match d.slot.as_str() {
            "back" => free(&TLoc::Back).then_some(TLoc::Back),
            // Folded or taken apart to be hidden: the pack before the mounts.
            "sling" if t.folded || self.gunkit_whole(t).is_err() => {
                pack().or_else(|| MOUNTS.into_iter().find(free))
            }
            "sling" => MOUNTS.into_iter().find(free).or_else(pack),
            "hip" if free(&TLoc::Hip) => Some(TLoc::Hip),
            "belt" => (0..BELT)
                .map(|slot| TLoc::Belt { slot })
                .find(|l| free(l))
                .or_else(pack),
            "hands" => None,
            _ => pack(),
        }
    }

    /// Take a thing into the hand (both hands for a big one). What the hand
    /// holds is put away first; refuses when it has nowhere to go.
    pub(crate) fn thing_to_hand(&mut self, id: &str) -> Res<Value> {
        let t = self.thing(id).ok_or("нет такой вещи")?;
        let two = self.thing_def(&t.kind).is_some_and(|d| d.slot == "hands");
        let (mut away, mut swap) = (Value::Null, None);
        if let Some(h) = self.thing_in_hand() {
            if h.id == t.id {
                return Ok(json!({"thing": id}));
            }
            if let Some(to) = self.stow_place(&h) {
                self.thing_move(&h.id, to);
            } else {
                let to = self.stow_instead(&h, &t);
                let to = to.ok_or("руки заняты: положите то, что несёте (X)")?;
                swap = Some((h.id.clone(), to));
            }
            away = json!(h.id);
        }
        self.thing_move(id, if two { TLoc::Hands } else { TLoc::Hand });
        if let Some((h, to)) = swap {
            self.thing_move(&h, to);
        }
        Ok(json!({"thing": id, "away": away}))
    }

    /// Where `h` out of the hand goes when `t`, which is taken now, leaves its
    /// own place for it: the two change places (both mounts are full).
    fn stow_instead(&mut self, h: &Thing, t: &Thing) -> Option<TLoc> {
        self.region.person.get_mut(&t.id)?.loc = TLoc::Gone;
        let to = self.stow_place(h);
        self.region.person.get_mut(&t.id)?.loc = t.loc.clone();
        to
    }

    /// Give the person a new or found thing: put away if it can be, else into
    /// the hand, else at the feet.
    pub(crate) fn thing_give(&mut self, id: &str) {
        let Some(t) = self.thing(id) else { return };
        if self.region.person.in_hand().is_none() {
            let _ = self.thing_to_hand(id);
        } else if let Some(to) = self.stow_place(&t) {
            self.thing_move(id, to);
        } else if let Some(e) = self.region.person.eyes {
            let s = self.surface_under(e, 0.3);
            self.thing_move(
                id,
                TLoc::World {
                    pos: s.pos,
                    yaw: 0.0,
                },
            );
        }
    }

    /// Who is in the patrol's hands holds nothing: what the hand had goes to its
    /// place on the body, or falls at the feet.
    fn held_hand_opens(&mut self) {
        if !self.law_holds() {
            return;
        }
        let Some(t) = self.thing_in_hand() else {
            return;
        };
        let to = self.stow_place(&t).or_else(|| {
            let e = self.region.person.eyes?;
            let pos = self.surface_under(e, 0.3).pos;
            Some(TLoc::World { pos, yaw: 0.0 })
        });
        if let Some(to) = to {
            self.thing_move(&t.id, to);
        }
    }

    /// The person carries such a thing, for a start of the debugger that needs
    /// it: a new one when there is none on them and it has a place.
    pub(crate) fn person_has(&mut self, kind: &str) {
        let mut own = self.region.person.things.iter();
        if own.any(|t| t.kind == kind && t.carried()) {
            return;
        }
        let id = self.thing_make(kind, Value::Null, TLoc::Gone);
        let to = self.thing(&id).and_then(|t| self.stow_place(&t));
        match to {
            Some(to) => self.thing_move(&id, to),
            None => self.thing_gone(&id, "нет места"),
        }
    }

    /// The system position of a thing that lies somewhere.
    pub(crate) fn thing_pos(&self, t: &Thing) -> Option<V3> {
        match &t.loc {
            TLoc::World { pos, .. } => Some(*pos),
            TLoc::Aboard { pos, .. } => Some(self.ship.to_system(*pos)),
            TLoc::Locker { place, id } | TLoc::Spot { place, id } => {
                self.spot(place, id).map(|s| s.1)
            }
            TLoc::Box { id } => self.thing(id).and_then(|b| self.thing_pos(&b)),
            TLoc::Car { car } => self.fleet_index(car).map(|i| {
                (self.car_bed(i).and_then(|c| self.fleet_cell(i, c)))
                    .unwrap_or(self.region.fleet.cars[i].pos)
            }),
            TLoc::Hold { car, hold } => self.cabin_pos(car, hold),
            TLoc::On { car, pos, .. } => {
                (self.fleet_index(car)).map(|i| self.region.fleet.cars[i].to_system(*pos))
            }
            _ if t.carried() => self.region.person.eyes,
            _ => None,
        }
    }

    /// The cargo cell of a vehicle where hand things lie: its last one. A
    /// tanker has tanks, a fighting vehicle has no room.
    pub(crate) fn car_bed(&self, i: usize) -> Option<usize> {
        let n = self.fleet_def(i)?.cells.len();
        (n > 0 && self.region.fleet.cars[i].livery != "water").then(|| n - 1)
    }

    /// Litres of hand things in the bed of a vehicle.
    pub(crate) fn car_bed_used(&self, car: &str) -> f64 {
        (self.region.person.things.iter())
            .filter(|x| matches!(&x.loc, TLoc::Car { car: c } if c == car))
            .map(|x| self.thing_vol(x))
            .sum()
    }

    /// Do hand things lie in this cell of this vehicle, or the box of spares?
    pub(crate) fn car_bed_busy(&self, i: usize, cell: usize) -> bool {
        let id = &self.region.fleet.cars[i].id;
        self.car_bed(i) == Some(cell)
            && (self.region.bay.on.contains_key(id)
                || (self.region.person.things.iter())
                    .any(|t| matches!(&t.loc, TLoc::Car { car } if car == id)))
    }

    /// The highest surface under `p` (its floors, solids and pads up to
    /// `step` metres above `p`), else the moon's ground, else `p` itself.
    pub(crate) fn surface_under(&self, p: V3, step: f64) -> Surface {
        // The places that this point can belong to, the nearest first: one may
        // stand in the yard of another.
        let mut near: Vec<(f64, usize)> = Vec::new();
        for (i, (_, pl)) in self.places.list.iter().enumerate() {
            let d = dist(pl.frame.origin, p);
            let r = if pl.region {
                pl.radius.max(30.0)
            } else {
                30_000.0
            };
            if d <= r {
                near.push((d, i));
            }
        }
        near.sort_by(|a, b| a.0.total_cmp(&b.0));
        let best = near.first().copied();
        // How far under the point the surface is, and it.
        let mut found: Option<(f64, Surface)> = None;
        for (_, i) in near {
            let (pid, pl) = &self.places.list[i];
            let l = pl.frame.to_local(p);
            let mut top: Option<f64> = None;
            let mut up_to = |y: f64| {
                if y <= l[1] + step && top.is_none_or(|t| y > t) {
                    top = Some(y);
                }
            };
            for f in &pl.floors {
                if l[0] >= f.min[0] && l[0] <= f.max[0] && l[2] >= f.min[1] && l[2] <= f.max[1] {
                    up_to(f.y);
                }
            }
            for s in &pl.solids {
                if l[0] >= s.min[0] && l[0] <= s.max[0] && l[2] >= s.min[2] && l[2] <= s.max[2] {
                    up_to(s.max[1]);
                }
            }
            for pd in &pl.pads {
                if (l[0] - pd.center[0]).abs() <= pd.size[0] * 0.5
                    && (l[2] - pd.center[2]).abs() <= pd.size[1] * 0.5
                {
                    up_to(pd.center[1]);
                }
            }
            // The yard covers what is built under it; only its stairs are open.
            let covered = |y: f64| {
                let c = |c: &[f64; 4]| l[0] > c[0] && l[0] < c[2] && l[2] > c[1] && l[2] < c[3];
                if !pl.region || y > -1.0 || pl.cuts.iter().any(c) {
                    return false;
                }
                let r = sub(p, MOON_CENTER);
                let h = super::super::math::len(r) - R_M;
                let g = self
                    .terrain
                    .surface_height(super::super::terrain::MOON, norm(r));
                g <= h + step && h - g < l[1] - y
            };
            let Some(y) = top.filter(|y| !covered(*y)) else {
                continue;
            };
            let down = l[1] - y;
            if found.as_ref().is_none_or(|f| down < f.0 - 1e-6) {
                let s = Surface {
                    place: pid.clone(),
                    pos: pl.frame.to_system([l[0], y, l[2]]),
                    up: pl.frame.y,
                };
                found = Some((down, s));
            }
        }
        if let Some((_, s)) = found {
            return s;
        }
        // The moon's own ground.
        let r = sub(p, MOON_CENTER);
        let h = super::super::math::len(r) - R_M;
        if h < 20_000.0 {
            let up = norm(r);
            let g = self.terrain.surface_height(super::super::terrain::MOON, up);
            let place = best.map_or("moon".to_string(), |b| self.places.list[b.1].0.clone());
            return Surface {
                place,
                pos: mad(MOON_CENTER, up, R_M + g),
                up,
            };
        }
        Surface {
            place: best.map_or("space".to_string(), |b| self.places.list[b.1].0.clone()),
            pos: p,
            up: [0.0, 1.0, 0.0],
        }
    }

    /// Is there air to breathe at `p` (a pressurised room)?
    pub(crate) fn air_at(&self, p: V3) -> bool {
        for (pid, pl) in &self.places.list {
            let d = dist(pl.frame.origin, p);
            if d > if pl.region { 600.0 } else { 30_000.0 } {
                continue;
            }
            let l = pl.frame.to_local(p);
            if let Some(b) = self.region.locks.air(pid, l) {
                return b; // a chamber breathes by its pressure (locks.rs)
            }
            for z in &pl.zones {
                if z["kind"].as_str() == Some("air") && in_box(z, l) {
                    return true;
                }
            }
            match pid.as_str() {
                "city" | "station" | "belt_station" => return true,
                // The town hangs in a closed shaft: the drum over it, the rooms
                // on its rim, the lock and the port's halls (models/mine.json).
                "settlement"
                    if ((l[0] + 12.0).hypot(l[2] - 248.5) < 114.0 && l[1] < 48.0)
                        || (l[0].abs() < 90.0 && l[2] > 350.0 && l[2] < 442.0 && l[1] < 14.0) =>
                {
                    return true;
                }
                "outpost" if l[0].abs() < 8.0 && l[2] > -23.0 && l[2] < -9.0 && l[1] < 3.6 => {
                    return true;
                }
                _ => {}
            }
        }
        false
    }

    // ----- the clock -----

    pub(crate) fn person_tick(&mut self, dt: f64) {
        self.held_hand_opens();
        if self.region.person.still {
            return;
        }
        let needs = self.region.data.needs.clone();
        let room = match (self.region.person.aboard, self.region.person.mode) {
            (true, _) | (_, 1) => true,
            (_, 2) => self.fleet_cabin_air(),
            _ => self.region.person.eyes.is_none_or(|e| self.air_at(e)),
        };
        let thirst = self.forge_bonus("suit", "thirst") * self.daily_thirst();
        let care = self.daily_heal();
        let p = &mut self.region.person;
        if p.eyes.is_none() {
            return;
        }
        // Water: from full to dry in `thirst_min` minutes at a walk.
        let rate = 100.0 / (needs.thirst_min.max(1.0) * 60.0) * thirst;
        let k = match p.mode {
            0 if p.run => needs.thirst_run,
            0 => 1.0,
            4 => 0.5,
            _ => 0.75,
        };
        p.water = (p.water - rate * k * dt).max(0.0);
        // Air: the suit's bottle outside, filled again in a room; in the ship
        // only at its rack, out of the ship's own oxygen (hab.rs).
        p.room = room;
        let mut choke = 0;
        if room {
            if !p.aboard {
                p.air_s = (p.air_s + dt * 60.0).min(p.air_max_s);
            }
            p.choke = 0.0;
        } else {
            let k = if p.run { 1.6 } else { 1.0 };
            p.air_s = (p.air_s - dt * k).max(0.0);
            if p.air_s <= 0.0 {
                p.choke += dt * 5.0;
                choke = p.choke.floor() as i64;
                p.choke -= choke as f64;
            }
        }
        let level = if p.water <= 0.0 {
            3
        } else if p.water < DRY {
            2
        } else if p.water < 40.0 {
            1
        } else {
            0
        };
        let news = (level > p.warned).then_some(level);
        p.warned = level;
        let at = p.eyes.unwrap_or_default();
        let (mode, fed) = (p.mode, p.fed_until);
        if let Some(l) = news {
            self.fact("thirst", json!({"level": l}));
        }
        // Without water health does not come back.
        if level == 3 {
            self.fight.fighter.regen = 0.0;
            self.fight.fighter.last_hit_t = self.fight.fighter.last_hit_t.max(self.t - 2.0);
        }
        if choke > 0 {
            self.hurt_player("нет воздуха", choke, at);
        } else if level < 3 {
            // Rest heals: sitting or lying it starts at once, lying twice as
            // fast; a fed body heals half as fast again.
            use super::super::fight::{HEALTH, REGEN, REGEN_AFTER};
            let now = self.t;
            let f = &mut self.fight.fighter;
            if f.health > 0 && f.health < HEALTH {
                if matches!(mode, 3 | 4) {
                    f.last_hit_t = f.last_hit_t.min(now - REGEN_AFTER);
                }
                if now - f.last_hit_t >= REGEN_AFTER {
                    let k = if mode == 4 { 1.0 } else { 0.0 }
                        + if now < fed { 0.5 } else { 0.0 }
                        + care;
                    f.regen += REGEN * k * dt;
                }
            }
        }
    }

    // ----- acts -----

    pub(crate) fn person_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "thing_take" => self.a_thing_take(a),
            "thing_stow" => self.a_thing_stow(a),
            "thing_draw" => self.a_thing_draw(a),
            "thing_drop" => self.a_thing_drop(a),
            "thing_throw" => self.a_thing_throw(a),
            "thing_use" => self.a_thing_use(a),
            "thing_fill" => self.a_thing_fill(a),
            "thing_put" => self.a_thing_put(a),
            "person_sip" => self.a_person_sip(a),
            "person_lamp" => {
                self.region.person.lamp = a["on"].as_bool().unwrap_or(!self.region.person.lamp);
                Ok(json!({"on": self.region.person.lamp}))
            }
            "vend_buy" => self.a_vend_buy(a),
            _ => return None,
        })
    }

    fn thing_of(&self, a: &Value) -> Res<Thing> {
        let id = a["thing"].as_str().ok_or("нет thing")?;
        self.thing(id).ok_or_else(|| "нет такой вещи".into())
    }

    /// `thing_take {thing}`: from the world, a locker, a box or a spot into
    /// the hand.
    fn a_thing_take(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = self.thing_of(a)?;
        if t.carried() {
            return self.thing_to_hand(&t.id);
        }
        if let TLoc::Spot { .. } = t.loc {
            return Err("эта вещь стоит на месте: снимите её там".into());
        }
        if self.thing_def(&t.kind).is_some_and(|d| d.class == "body") {
            return Err("тело остаётся здесь: возьмите вещи".into());
        }
        let held = self.prison_locks(&t.loc).or_else(|| self.gunkit_holds(&t));
        if let Some(why) = held.or_else(|| self.diag_holds(&t)) {
            return Err(why);
        }
        let at = self.thing_pos(&t).ok_or("этой вещи здесь нет")?;
        let d = dist(at, p);
        if d > REACH {
            return Err(format!("далеко: {d:.1} м, нужно {REACH} м"));
        }
        let r = self.thing_to_hand(&t.id)?;
        self.took(&t);
        Ok(r)
    }

    /// A thing was taken from where it lay: somebody else's is a theft (not
    /// the medicine that a hurt person takes from a cabinet).
    fn took(&mut self, t: &Thing) {
        if self.daily_may(t) {
            if let Some(x) = self.region.person.get_mut(&t.id) {
                x.owner = None;
            }
            return;
        }
        let Some(o) = t.owner.clone().filter(|o| o != "player" && !t.stolen) else {
            return;
        };
        let at = self.thing_pos(t).unwrap_or_default();
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.stolen = true;
        }
        let how = format!("взята чужая вещь: {}", t.name.to_lowercase());
        self.law_crime("theft", &o, at, &how);
    }

    /// Why a thing cannot be put away, in the player's words.
    fn no_room(&self, t: &Thing) -> String {
        let d = self.thing_def(&t.kind);
        let (used, cap) = self.pack_volume();
        match d {
            Some(d) if d.slot == "hands" => "это носят в руках: положите (X)".into(),
            Some(d) if cap > 0.0 && self.pack_takes_not(t).is_some() => format!(
                "{}{}",
                self.pack_takes_not(t).unwrap_or_default(),
                if d.slot == "sling" {
                    " · оба крепления на спине заняты"
                } else {
                    ""
                }
            ),
            Some(_) if cap > 0.0 => format!(
                "в рюкзаке нет места: нужно {} л, свободно {} л",
                litres(self.thing_vol(t)),
                litres((cap - used).max(0.0))
            ),
            _ => "рюкзака на спине нет".into(),
        }
    }

    /// `thing_stow {thing?, to?: "pack" | "back", slot?}`: put away what the
    /// hand holds (or this thing): where such things go, into the pack or on
    /// a named place of the belt. A thing within reach goes there straight.
    fn a_thing_stow(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self.thing(id).ok_or("нет такой вещи")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        if !t.carried() {
            let at = self.thing_pos(&t).ok_or("этой вещи здесь нет")?;
            if matches!(t.loc, TLoc::Spot { .. }) || dist(at, p) > REACH {
                return Err("это не у вас".into());
            }
        }
        let d = self.thing_def(&t.kind).cloned().ok_or("нет такой вещи")?;
        let free = |l: &TLoc| !self.region.person.things.iter().any(|x| x.loc == *l);
        let to = match (a["to"].as_str(), a["slot"].as_u64()) {
            (_, Some(n)) => {
                let l = TLoc::Belt { slot: n as usize };
                if d.slot != "belt" || n as usize >= BELT {
                    return Err("на пояс это не повесить".into());
                }
                if !free(&l) {
                    return Err("это место на поясе занято".into());
                }
                l
            }
            (Some("pack"), _) => {
                let (used, cap) = self.pack_volume();
                let big = matches!(d.slot.as_str(), "hands" | "back");
                let why = self.pack_takes_not(&t);
                if big || why.is_some() || cap <= 0.0 || used + self.thing_vol(&t) > cap + 1e-9 {
                    return Err(match d.slot.as_str() {
                        "back" => "рюкзак в рюкзак не положить".into(),
                        "sling" if why.is_some() && MOUNTS.iter().any(free) => format!(
                            "{} · на спину: G",
                            why.unwrap_or_else(|| "в рюкзак не лезет".into())
                        ),
                        _ => self.no_room(&t),
                    });
                }
                TLoc::Pack
            }
            _ => self.stow_place(&t).ok_or_else(|| self.no_room(&t))?,
        };
        if !t.carried() {
            self.took(&t);
        }
        self.thing_move(&t.id, to.clone());
        Ok(json!({"thing": t.id, "to": to}))
    }

    /// `thing_draw {slot}` (0…3 the belt) or `{thing}` or `{from: "hip" |
    /// "sling" | "sling2" | "back"}`: into the hand. The same thing again is
    /// put away.
    fn a_thing_draw(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let want = if let Some(id) = a["thing"].as_str() {
            self.thing(id).filter(Thing::carried)
        } else {
            let loc = match (a["slot"].as_u64(), a["from"].as_str()) {
                (Some(s), _) => TLoc::Belt { slot: s as usize },
                (_, Some("hip")) => TLoc::Hip,
                (_, Some("sling")) => TLoc::Sling,
                (_, Some("sling2")) => TLoc::Sling2,
                (_, Some("back")) => TLoc::Back,
                _ => return Err("нет slot".into()),
            };
            self.region
                .person
                .things
                .iter()
                .find(|t| t.loc == loc)
                .cloned()
        };
        let t = want.ok_or("там ничего нет")?;
        self.thing_to_hand(&t.id)
    }

    /// `thing_drop {pos}`: put what the hand holds down at the point under
    /// the gaze (at most an arm away), else at the feet.
    fn a_thing_drop(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let aim = local3(&a["pos"]).unwrap_or(p);
        let d = dist(aim, p);
        let aim = if d > REACH {
            mad(p, norm(sub(aim, p)), 1.2)
        } else {
            aim
        };
        let yaw = a["yaw"].as_f64().unwrap_or(0.0);
        if let Some(loc) = self.hab_rest(aim, yaw) {
            self.thing_move(&t.id, loc);
            return Ok(json!({"thing": t.id, "place": super::super::hab::SHIP}));
        }
        let s = self.surface_under(aim, 0.12);
        self.thing_move(&t.id, TLoc::World { pos: s.pos, yaw });
        Ok(json!({"thing": t.id, "pos": s.pos, "place": s.place}))
    }

    /// `thing_throw {vel, pos?}`: let go of what the hand holds with this
    /// speed (system frame, m/s): it flies its own arc at the gravity here,
    /// bounces off a wall once or twice and comes to rest. Answers the way it
    /// went: `path` every `dt` seconds.
    fn a_thing_throw(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        let mut v = local3(&a["vel"]).ok_or("нет vel")?;
        let l = super::super::math::len(v);
        // Heavy things do not fly far.
        let kg = (t.g() as f64 / 1000.0).max(0.05);
        let top = THROW * (6.0 / (kg + 5.0)).min(1.0);
        if l > top {
            v = scale(v, top / l);
        }
        let x = local3(&a["pos"])
            .filter(|q| dist(*q, p) < 1.2)
            .unwrap_or_else(|| mad(p, norm(v), 0.4));
        let dt = super::toss::DT;
        if let Some((path, pos)) = self.hab_toss(x, v, dt) {
            let yaw = a["yaw"].as_f64().unwrap_or(0.0);
            self.thing_move(&t.id, TLoc::Aboard { pos, yaw });
            let ml = self.toss_tumbled(&t.id, path.len());
            let place = super::super::hab::SHIP;
            return Ok(
                json!({"thing": t.id, "path": path, "dt": dt, "place": place, "spilled_ml": ml}),
            );
        }
        // The way it goes: an arc, a bounce, a roll (toss.rs).
        let super::toss::Flight { path, rest, blow } = self.toss(x, v, &t.kind);
        let yaw = a["yaw"].as_f64().unwrap_or(0.0);
        self.thing_move(&t.id, TLoc::World { pos: rest.pos, yaw });
        self.hand_fell(&t.id, blow);
        let ml = self.toss_tumbled(&t.id, path.len());
        self.toss_among(&t, &path);
        Ok(
            json!({"thing": t.id, "path": path, "dt": dt, "pos": rest.pos, "place": rest.place, "spilled_ml": ml}),
        )
    }

    /// `thing_put {into: thing id of a box | place + spot of a locker | car}`.
    fn a_thing_put(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        if let Some(b) = a["into"].as_str() {
            let b = self.thing(b).ok_or("нет такого ящика")?;
            let at = self.thing_pos(&b).ok_or("ящика здесь нет")?;
            if dist(at, p) > REACH {
                return Err("далеко до ящика".into());
            }
            let (used, cap) = self.box_volume(&b.id);
            let vol = self.thing_vol(&t);
            let nest = self.thing_def(&t.kind).is_some_and(|d| d.cap > 0.0);
            if cap <= 0.0 || b.id == t.id || nest || b.kind == "body" {
                return Err("сюда это не положить".into());
            }
            if let Some(why) = self.takes_not(&b.kind, &t) {
                return Err(why);
            }
            if used + vol > cap + 1e-9 {
                return Err(full_box(vol, cap - used));
            }
            self.thing_move(&t.id, TLoc::Box { id: b.id.clone() });
            return Ok(json!({"thing": t.id, "into": b.id}));
        }
        if let Some(car) = a["car"].as_str() {
            let i = self.fleet_index(car).ok_or("нет такой машины")?;
            let cell = self.car_bed(i).ok_or("в этой машине нет места для вещей")?;
            let at = self.fleet_cell(i, cell).ok_or("нет такой машины")?;
            if dist(at, p) > REACH + 0.6 {
                return Err("далеко до кузова".into());
            }
            if self.fleet_cells(i).get(cell).is_some_and(Option::is_some) {
                return Err("кузов занят грузом".into());
            }
            if let Some(why) = too_long(self.thing_cm(&t), BED_CM) {
                return Err(why);
            }
            let vol = self.thing_vol(&t);
            let (used, room) = (self.car_bed_used(car), BED_L - self.bay_litres(car));
            if used + vol > room + 1e-9 {
                return Err(full_box(vol, room - used));
            }
            self.thing_move(&t.id, TLoc::Car { car: car.into() });
            return Ok(json!({"thing": t.id, "car": car}));
        }
        let place = a["place"].as_str().ok_or("нет place")?;
        let id = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self.spot(place, id).ok_or("нет такого шкафа")?;
        let litres = super::daily::litres_of(&s).ok_or("это не шкаф")?;
        if let Some(no) = super::daily::not_here(&s, &t) {
            return Err(no);
        }
        if dist(at, p) > REACH {
            return Err("далеко до шкафа".into());
        }
        if let Some(why) = too_long(self.thing_cm(&t), super::daily::cm_of(&s)) {
            return Err(why);
        }
        let vol = self.thing_vol(&t);
        let used: f64 = (self.region.person.things.iter())
            .filter(|x| matches!(&x.loc, TLoc::Locker { place: q, id: i } if q == place && i == id))
            .map(|x| self.thing_vol(x))
            .sum();
        if used + vol > litres + 1e-9 {
            return Err(full_box(vol, litres - used));
        }
        self.thing_move(
            &t.id,
            TLoc::Locker {
                place: place.into(),
                id: id.into(),
            },
        );
        Ok(json!({"thing": t.id, "locker": id}))
    }

    /// `thing_use {thing?}`: drink, eat, heal, breathe, reload with it.
    fn a_thing_use(&mut self, a: &Value) -> Res<Value> {
        let _ = self.actor_pos(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let class = self
            .thing_def(&t.kind)
            .map(|d| d.class.clone())
            .unwrap_or_default();
        let needs = &self.region.data.needs;
        // What has spoiled helps less (tare/hand.rs); of a machine it is whole.
        let fresh = t.quality.unwrap_or(1000).clamp(200, 1000);
        match class.as_str() {
            "drink" => {
                if t.ml <= 0 {
                    return Err("пусто: наполните из крана".into());
                }
                if self.region.person.water > 99.0 {
                    return Err("пить не хочется".into());
                }
                let sip = needs.sip_ml.min(t.ml);
                let up = sip as f64 / needs.ml_per_point.max(1) as f64;
                let p = &mut self.region.person;
                p.water = (p.water + up).min(100.0);
                let water = p.water;
                let left = t.ml - sip;
                if let Some(x) = p.get_mut(&t.id) {
                    x.ml = left;
                    if left <= 0 && x.tea {
                        x.tea = false;
                        x.name = x.name.replace("Кружка чая", "Кружка");
                    }
                    if left <= 0 && x.kind == "can" {
                        x.name = "Банка".into();
                    }
                }
                self.daily_sip(&t);
                self.fact("drink", json!({"thing": t.id, "ml": sip, "water": water}));
                Ok(json!({"used": "drink", "ml": sip, "left": left, "water": water}))
            }
            "food" => {
                let (gives, more) = self.daily_meal(&t);
                let h = &mut self.fight.fighter;
                h.health = (h.health + gives * fresh / 1000).min(super::super::fight::HEALTH);
                let health = h.health;
                self.region.person.fed_until = self.t + (FED_S + more) * fresh as f64 / 1000.0;
                self.thing_gone(&t.id, "съедено");
                Ok(json!({"used": "food", "health": health}))
            }
            "med" => {
                let h = &mut self.fight.fighter;
                if h.health >= super::super::fight::HEALTH {
                    return Err("вы здоровы".into());
                }
                h.health = (h.health + 60 * fresh / 1000).min(super::super::fight::HEALTH);
                let health = h.health;
                self.thing_gone(&t.id, "введено");
                Ok(json!({"used": "med", "health": health}))
            }
            "air" => {
                let p = &mut self.region.person;
                if p.air_s >= p.air_max_s - 30.0 {
                    return Err("воздуха в скафандре достаточно".into());
                }
                p.air_s = (p.air_s + AIR_BOTTLE_S).min(p.air_max_s);
                let air = p.air_s;
                self.thing_gone(&t.id, "воздух в скафандр");
                Ok(json!({"used": "air", "air_s": air}))
            }
            "ammo" => {
                self.fight.fighter.spares += 1;
                let spares = self.fight.fighter.spares;
                self.thing_gone(&t.id, "запасная батарея к карабину");
                Ok(json!({"used": "ammo", "spares": spares}))
            }
            "tool" | "weapon" => Err("наведите и нажмите левую кнопку".into()),
            "throw" => Err("держите левую кнопку и отпустите, чтобы бросить".into()),
            _ => Err("этим нечего делать здесь".into()),
        }
    }

    /// Does the tap of a place run now? The node's name for a refusal.
    pub(crate) fn tap_runs(&self, place: &str) -> Res<String> {
        if place == super::super::hab::SHIP {
            return self.hab_runs();
        }
        let node = self.node_of_place(place).ok_or("здесь нет воды")?;
        let cap = self
            .region
            .data
            .node(&node)
            .and_then(|n| n.cap.get("water"))
            .copied()
            .unwrap_or(0.0);
        let have = self.net_stock(&node, "water");
        if cap <= 0.0 || have / cap < TAP_MIN {
            return Err("кран сухой: воды в посёлке почти нет".into());
        }
        Ok(node)
    }

    /// Water out of a node's tank, millilitres; the tank counts thousandths
    /// of a unit, the rest is owed until it makes one.
    pub(crate) fn tap_take(&mut self, node: &str, ml: i64) {
        if node == super::super::hab::SHIP {
            return self.hab_take(ml);
        }
        // A thousandth of a unit is unit_kg grams of water (1 g = 1 ml).
        let per = self
            .region
            .data
            .goods
            .get("water")
            .map_or(800, |g| g.unit_kg)
            .max(1);
        let owe = self
            .region
            .person
            .tap_ml
            .entry(node.to_string())
            .or_default();
        *owe += ml;
        let n = *owe / per;
        *owe -= n * per;
        if n > 0 {
            let _ = self.net_take(node, "water", n as f64 / 1000.0, "краны");
        }
    }

    /// The tap spot named by `place` and `spot`, within reach.
    fn tap_of(&self, a: &Value) -> Res<(String, String, i64)> {
        let p = self.actor_pos(a)?;
        let place = a["place"].as_str().ok_or("нет place")?;
        let id = a["spot"].as_str().ok_or("нет spot")?;
        let (s, at) = self.spot(place, id).ok_or("нет такого крана")?;
        if s["kind"].as_str() != Some("tap") {
            return Err("это не кран".into());
        }
        if dist(at, p) > REACH {
            return Err("далеко до крана".into());
        }
        let node = self.tap_runs(place)?;
        let price = if s["free"].as_bool() == Some(true) {
            0
        } else {
            s["price"].as_i64().unwrap_or(1)
        };
        Ok((node, id.to_string(), price))
    }

    /// A dry tap answers with a dry sound: `{dry: true}`, and that is a fact.
    fn tap_dry(&mut self, a: &Value) -> Option<Value> {
        let place = a["place"].as_str()?.to_string();
        let id = a["spot"].as_str()?.to_string();
        let p = self.actor_pos(a).ok()?;
        let (s, at) = self.spot(&place, &id)?;
        if s["kind"].as_str() != Some("tap") || dist(at, p) > REACH {
            return None;
        }
        let town = place != super::super::hab::SHIP;
        if town {
            self.node_of_place(&place)?;
        }
        let reason = self.tap_runs(&place).err()?;
        self.fact("tap_dry", json!({"place": place, "tap": id}));
        if town {
            self.story_done("tap_dry");
        }
        Some(json!({"dry": true, "text": reason}))
    }

    /// `thing_fill {place, spot, thing?}`: hold it under a running tap: the
    /// water that ran since the last call goes in.
    fn a_thing_fill(&mut self, a: &Value) -> Res<Value> {
        if let Some(v) = self.tap_dry(a) {
            return Ok(v);
        }
        let (node, tap, price) = self.tap_of(a)?;
        let t = match a["thing"].as_str() {
            Some(id) => self
                .thing(id)
                .filter(Thing::carried)
                .ok_or("это не у вас")?,
            None => self.thing_in_hand().ok_or("в руке ничего нет")?,
        };
        let max = self.thing_def(&t.kind).map_or(0, |d| d.ml);
        if max <= 0 {
            return Err("сюда воду не нальёшь".into());
        }
        if t.ml >= max {
            return Err("полная".into());
        }
        // The tap runs while it is held open: at most half a second a call.
        let run = (self.t - self.region.person.tap_t).clamp(0.05, 0.5);
        self.region.person.tap_t = self.t;
        let ml = ((TAP_ML_S * run) as i64).min(max - t.ml).max(1);
        // The price is for every started 250 ml of this filling.
        let q = |v: i64| (v + 249) / 250;
        let due = (q(t.ml + ml) - q(t.ml)) * price;
        if due > 0 {
            self.pay_node(&node, due, "вода из крана")?;
        }
        self.tap_take(&node, ml);
        if let Some(x) = self.region.person.get_mut(&t.id) {
            x.ml += ml;
        }
        let full = t.ml + ml >= max;
        if full {
            self.fact("filled", json!({"thing": t.id, "tap": tap, "ml": max}));
            if node != super::super::hab::SHIP {
                self.story_done("tap_runs");
            }
        }
        Ok(json!({"thing": t.id, "ml": t.ml + ml, "max": max, "full": full}))
    }

    /// `person_sip {place, spot}`: drink from the tap.
    fn a_person_sip(&mut self, a: &Value) -> Res<Value> {
        if let Some(v) = self.tap_dry(a) {
            return Ok(v);
        }
        let (node, tap, price) = self.tap_of(a)?;
        if self.region.person.water > 99.0 {
            return Err("пить не хочется".into());
        }
        if price > 0 {
            self.pay_node(&node, price, "глоток из крана")?;
        }
        let needs = &self.region.data.needs;
        let (sip, per) = (needs.sip_ml, needs.ml_per_point.max(1));
        self.tap_take(&node, sip);
        let p = &mut self.region.person;
        p.water = (p.water + sip as f64 / per as f64).min(100.0);
        let water = p.water;
        self.fact("drink", json!({"tap": tap, "ml": sip, "water": water}));
        if node != super::super::hab::SHIP {
            self.story_done("tap_runs");
        }
        Ok(json!({"water": water, "ml": sip}))
    }

    /// The kinds that the vend of a place sells, in the order of its cards.
    fn vend_kinds(&self, place: &str) -> Vec<String> {
        let o = own();
        (o["vend"][place].as_array().or(o["vend_other"].as_array()))
            .into_iter()
            .flatten()
            .filter_map(|k| k.as_str().map(str::to_string))
            .collect()
    }

    /// Where the vend's tray holds its n-th thing: under the screen, before
    /// the housing (the page draws the tray there).
    fn vend_tray(&self, place: &str, n: usize) -> Option<(V3, f64)> {
        let (_, t, _) =
            (self.places.terminals_of("vend").into_iter()).find(|(pid, _, _)| pid == place)?;
        let fr = &self.places.get(place)?.frame;
        let f = t.facing;
        let u = [f[2], 0.0, -f[0]];
        let l = add(
            add(t.pos, scale(f, 0.17)),
            add(scale(u, [0.0, -0.17, 0.17][n % 3]), [0.0, -0.74, 0.0]),
        );
        Some((fr.to_system(l), f[0].atan2(f[2])))
    }

    /// `vend_buy {thing: kind}` at a vend: the thing falls into its tray.
    /// With `machine` it is one of those outside the district (machines.rs).
    fn a_vend_buy(&mut self, a: &Value) -> Res<Value> {
        if a["machine"].is_array() {
            return self.a_machine_buy(a);
        }
        let p = self.actor_pos(a)?;
        let (place, _) = self.at_terminal_within(p, "vend", 2.8)?;
        let kind = a["thing"].as_str().ok_or("нет thing")?.to_string();
        if !self.vend_kinds(&place).contains(&kind) {
            return Err("такого здесь не продают".into());
        }
        // The tray holds three; big things stand on the floor before it.
        let big = self
            .thing_def(&kind)
            .is_some_and(|d| matches!(d.slot.as_str(), "hands" | "back"));
        let lies = |q: V3, r: f64| {
            (self.region.person.things.iter())
                .any(|t| matches!(&t.loc, TLoc::World { pos, .. } if dist(*pos, q) < r))
        };
        let tray = if big {
            self.vend_tray(&place, 0).map(|(q, yaw)| {
                let fr = &self.places.get(&place).expect("a vend's place").frame;
                let f = fr.dir_to_system([yaw.sin(), 0.0, yaw.cos()]);
                (self.surface_under(mad(q, f, 0.35), 0.1).pos, yaw)
            })
        } else {
            let n = (0..3).find(|n| {
                self.vend_tray(&place, *n)
                    .is_some_and(|(q, _)| !lies(q, 0.08))
            });
            match n {
                Some(n) => self.vend_tray(&place, n),
                None => return Err("лоток полон: заберите купленное".into()),
            }
        };
        let d = self
            .thing_def(&kind)
            .cloned()
            .ok_or("такого здесь не продают")?;
        if d.price <= 0 {
            return Err("такого здесь не продают".into());
        }
        let node = self
            .node_of_place(&place)
            .unwrap_or_else(|| "settlement".into());
        let price = self.vend_price(&node, &kind);
        self.pay_node(&node, price, &format!("автомат: {}", d.name.to_lowercase()))?;
        if d.ml > 0 {
            self.tap_take(&node, d.ml);
        }
        let id = self.thing_make(&kind, Value::Null, TLoc::Gone);
        match tray {
            Some((pos, yaw)) => self.thing_move(&id, TLoc::World { pos, yaw }),
            None => self.thing_give(&id),
        }
        Ok(json!({"thing": id, "price": price, "tray": !big}))
    }

    /// What the vends near the person sell now: `{place: {node, full, cards:
    /// [{kind, name, price, base, class, ml, vol, g}]}}`; `full` is how much of
    /// its water and food the node holds, 0…1.
    fn vends_json(&self, e: V3) -> Value {
        let mut out = serde_json::Map::new();
        for (place, _, at) in self.places.terminals_of("vend") {
            if dist(at, e) > 40.0 {
                continue;
            }
            let node = (self.node_of_place(&place)).unwrap_or_else(|| "settlement".into());
            let part = |good: &str| {
                let cap = (self.region.data.node(&node))
                    .and_then(|n| n.cap.get(good))
                    .copied()
                    .unwrap_or(0.0);
                if cap > 0.0 {
                    json!((self.net_stock(&node, good) / cap).clamp(0.0, 1.0))
                } else {
                    Value::Null
                }
            };
            let cards: Vec<Value> = (self.vend_kinds(&place).iter())
                .filter_map(|k| self.thing_def(k).map(|d| (k, d)))
                .map(|(k, d)| {
                    json!({"kind": k, "name": d.name, "class": d.class, "price": self.vend_price(&node, k),
                        "base": d.price, "ml": d.ml, "vol": d.vol, "g": d.g + d.ml, "cap": d.cap})
                })
                .collect();
            let full = json!({"water": part("water"), "food": part("food")});
            out.insert(place, json!({"node": node, "full": full, "cards": cards}));
        }
        Value::Object(out)
    }

    /// What a vend of a node asks this player for a thing (the name they have
    /// there: `law_fair`).
    pub(crate) fn vend_price(&self, node: &str, kind: &str) -> i64 {
        self.law_fair(node, self.vend_base(node, kind))
    }

    /// … and anybody: water and food follow the node's own shortage.
    fn vend_base(&self, node: &str, kind: &str) -> i64 {
        let Some(d) = self.thing_def(kind) else {
            return 0;
        };
        let good = match d.class.as_str() {
            "drink" => "water",
            "food" => "food",
            _ => return d.price,
        };
        let base = self
            .region
            .data
            .goods
            .get(good)
            .map_or(1, |g| g.base)
            .max(1);
        let now = self.net_price(node, good);
        if now <= 0 {
            return d.price;
        }
        ((d.price * now + base / 2) / base).max(1)
    }

    /// Damage to the player's body from anything but a gunman (no air, a
    /// crash, an explosion); the suit's armour takes part of a hit.
    pub(crate) fn hurt_player(&mut self, by: &str, dmg: i64, at: V3) {
        if dmg <= 0 {
            return;
        }
        self.player_hit(by, dmg, at);
    }

    // ----- the page's side -----

    /// A thing as the page knows it.
    pub(crate) fn thing_public(&self, t: &Thing) -> Value {
        self.thing_json(t)
    }

    fn thing_json(&self, t: &Thing) -> Value {
        let mut v = json!(t);
        v["g"] = json!(t.g());
        v["hot"] = json!(t.hot_until > self.t);
        if let Some(d) = self.thing_def(&t.kind) {
            v["class"] = json!(d.class);
            v["vol"] = json!(self.thing_vol(t));
            v["cm"] = json!(self.thing_cm(t));
            if d.fold_cm > 0 {
                v["fold_cm"] = json!(d.fold_cm);
            }
            v["slot"] = json!(d.slot);
            if d.ml > 0 {
                v["ml_max"] = json!(d.ml);
            }
            if d.cap > 0.0 {
                v["cap"] = json!(d.cap);
                v["cap_cm"] = json!(d.cap_cm);
                if !d.only.is_empty() {
                    v["only"] = json!(d.only);
                }
            }
        }
        if let TLoc::World { pos, yaw } = &t.loc {
            v["pos"] = json!(pos);
            v["yaw"] = json!(yaw);
        }
        if let TLoc::On { car, pos, turn } = &t.loc {
            v["pos"] = json!(self.thing_pos(t));
            v["yaw"] = json!(0.0);
            v["on"] = json!({"car": car, "pos": pos, "turn": turn});
        }
        self.hab_mark(t, &mut v);
        v
    }

    /// The passport of what [`World::thing_make`] would make: a thing that is
    /// seen and not yet taken (tare.rs).
    pub(crate) fn thing_preview(&self, kind: &str, extra: &Value) -> Value {
        make(&self.region, &mut 0, kind, extra, TLoc::Gone)
            .map_or(Value::Null, |t| self.thing_json(&t))
    }

    pub(crate) fn person_json(&self) -> Value {
        let p = &self.region.person;
        let one = |l: TLoc| {
            p.things
                .iter()
                .find(|t| t.loc == l)
                .map_or(Value::Null, |t| self.thing_json(t))
        };
        let of = |f: &dyn Fn(&TLoc) -> bool| -> Vec<Value> {
            p.things
                .iter()
                .filter(|t| f(&t.loc))
                .map(|t| self.thing_json(t))
                .collect()
        };
        let mut back = one(TLoc::Back);
        if back.is_object() {
            back["items"] = Value::from(of(&|l| *l == TLoc::Pack));
        }
        // The lockers and drawers of the places near and of the ship: nobody
        // looks into the far ones.
        let near = |place: &str| {
            let (Some(e), Some(pl)) = (p.eyes, self.places.get(place)) else {
                return true;
            };
            dist(pl.frame.to_system([0.0; 3]), e) < pl.radius + 100.0
        };
        let mut lockers = serde_json::Map::new();
        for t in &p.things {
            if let TLoc::Locker { place, id } = &t.loc
                && near(place)
            {
                let e = lockers
                    .entry(format!("{place}/{id}"))
                    .or_insert_with(|| json!([]));
                if let Some(l) = e.as_array_mut() {
                    l.push(self.thing_json(t));
                }
            }
        }
        // What lies within 70 m (and what is in the boxes among it).
        let mut world: Vec<Value> = Vec::new();
        if let Some(e) = p.eyes {
            for t in &p.things {
                let at = match &t.loc {
                    TLoc::World { pos, .. } => Some(*pos),
                    TLoc::Aboard { .. } | TLoc::On { .. } => self.thing_pos(t),
                    _ => None,
                };
                if at.is_some_and(|q| dist(q, e) < 70.0) {
                    let mut v = self.thing_json(t);
                    if v["cap"].is_number() {
                        v["items"] =
                            Value::from(of(&|l| matches!(l, TLoc::Box { id } if *id == t.id)));
                    }
                    world.push(v);
                }
            }
        }
        // What lies in the beds of the vehicles near.
        let mut cars = serde_json::Map::new();
        for t in &p.things {
            let TLoc::Car { car } = &t.loc else { continue };
            if !(p.eyes).is_some_and(|e| self.thing_pos(t).is_some_and(|q| dist(q, e) < 70.0)) {
                continue;
            }
            let mut v = self.thing_json(t);
            if v["cap"].is_number() {
                v["items"] = Value::from(of(&|l| matches!(l, TLoc::Box { id } if *id == t.id)));
            }
            let e = cars.entry(car.clone()).or_insert_with(|| json!([]));
            if let Some(l) = e.as_array_mut() {
                l.push(v);
            }
        }
        // Do the taps near run?
        let mut taps = serde_json::Map::new();
        let vends = p.eyes.map_or(json!({}), |e| self.vends_json(e));
        for (place, _, at) in self.spots_of("tap") {
            if p.eyes.is_some_and(|e| dist(at, e) < 60.0) {
                let runs = self.tap_runs(&place).is_ok();
                taps.insert(place, json!(runs));
            }
        }
        if p.aboard {
            taps.insert(
                super::super::hab::SHIP.into(),
                json!(self.hab_runs().is_ok()),
            );
        }
        let mut hands = one(TLoc::Hands);
        if hands.is_object() && hands["cap"].is_number() {
            let id = hands["id"].as_str().unwrap_or("").to_string();
            hands["items"] = Value::from(of(&|l| matches!(l, TLoc::Box { id: b } if *b == id)));
        }
        let (vol, vol_max) = self.pack_volume();
        let g = self.carried_g();
        // Load and thirst slow the body (the page walks it).
        let heavy = ((g as f64 / 1000.0 - 18.0) / 150.0).clamp(0.0, 0.35);
        let belt: Vec<Value> = (0..BELT).map(|slot| one(TLoc::Belt { slot })).collect();
        let can_run = p.water > 0.0 && !hands.is_object() && g <= RUN_G;
        obj!({
            "water": p.water, "air_s": p.air_s, "air_max_s": p.air_max_s,
            "breathing": if p.room { "room" } else { "suit" },
            "health": self.fight.fighter.health,
            "hand": one(TLoc::Hand), "hands": hands,
            "belt": belt, "sling": one(TLoc::Sling), "sling2": one(TLoc::Sling2),
            "hip": one(TLoc::Hip), "back": back,
            "mass_g": g, "vol": vol, "vol_max": vol_max, "lamp": p.lamp,
            "world": world, "lockers": lockers, "cars": cars,
            "slow": 1.0 - heavy, "can_run": can_run,
            // Below a fifth the body runs in bursts of eight seconds, slower.
            "dry_run": p.water < DRY, "fed_s": (p.fed_until - self.t).max(0.0),
            "taps": taps, "vends": vends,
        })
    }

    pub(crate) fn person_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        match (scenario, stage) {
            ("story_water", _) => {
                self.region.person.water = 18.0;
                let _ = self.story_begin("water");
                Some(Ok(json!({"place": "hostel", "bed": "hostel_bed_1"})))
            }
            // The pack with ten different things in it.
            ("hands", "pack") => {
                self.region
                    .person
                    .things
                    .retain(|t| !matches!(t.loc, TLoc::Pack | TLoc::Hand | TLoc::Hands));
                for (kind, extra) in PACK_OF_TEN {
                    let extra = serde_json::from_str(extra).unwrap_or(Value::Null);
                    self.thing_make(kind, extra, TLoc::Pack);
                }
                Some(Ok(json!({"things": PACK_OF_TEN.len()})))
            }
            // The player's locker in the hub with something on every shelf.
            ("hands", _) => {
                for kind in [
                    "ration", "bottle", "bottle", "battery", "wrench", "air", "tester",
                ] {
                    let (place, id) = ("hub".to_string(), "hub_locker_1".to_string());
                    self.thing_make(kind, Value::Null, TLoc::Locker { place, id });
                }
                Some(Ok(json!({"place": "hub", "locker": "hub_locker_1"})))
            }
            _ => None,
        }
    }

    /// Where the person is this frame: eyes (system frame), mode (0 on foot,
    /// 1 in the pilot's seat, 2 in a vehicle, 3 sitting, 4 lying, 5 leaning), running,
    /// crouching, aboard the ship; three more in a wagon: the point of its
    /// nearest stop (system frame).
    pub fn set_person(&mut self, v: &[f64]) {
        if v.len() < 7 || !v.iter().all(|x| x.is_finite()) {
            return;
        }
        let p = &mut self.region.person;
        p.eyes = Some([v[0], v[1], v[2]]);
        p.mode = v[3].clamp(0.0, 5.0) as u8;
        p.run = v[4] > 0.5;
        p.crouch = v[5] > 0.5;
        p.aboard = v[6] > 0.5;
        p.stop = (v.len() >= 10).then(|| [v[7], v[8], v[9]]);
    }
}

/// What the debugger's full pack holds: every kind of small thing once.
const PACK_OF_TEN: [(&str, &str); 11] = [
    ("bottle", "null"),
    ("ration", "null"),
    ("cup", "null"),
    ("air", "null"),
    ("battery", "{\"charge\": 100}"),
    ("medpen", "null"),
    ("tester", "null"),
    ("wrench", "null"),
    ("ingot", "{\"good\": \"alloy\", \"quality\": 640}"),
    ("part", "{\"quality\": 580}"),
    ("keycard", "null"),
];

/// Is a place-local point in a zone's box?
pub(crate) fn in_box(z: &Value, l: V3) -> bool {
    let (Some(a), Some(b)) = (local3(&z["min"]), local3(&z["max"])) else {
        return false;
    };
    (0..3).all(|i| l[i] >= a[i] - 1e-6 && l[i] <= b[i] + 1e-6)
}

/// Litres in words: «1,5», «4».
fn litres(v: f64) -> String {
    let t = format!("{:.1}", v);
    t.strip_suffix(".0").unwrap_or(&t).replace('.', ",")
}
/// Why a thing does not go in by its length, if it does not (`cap`: the longest
/// that does, centimetres; 0: no limit).
pub(crate) fn too_long(cm: i64, cap: i64) -> Option<String> {
    (cap > 0 && cm > cap).then(|| format!("не лезет по длине: {cm} см, а места {cap} см"))
}
fn full_box(need: f64, left: f64) -> String {
    format!(
        "не помещается: нужно {} л, свободно {} л",
        litres(need),
        litres(left.max(0.0))
    )
}

#[cfg(test)]
mod tests {
    use super::super::super::World;
    use super::*;

    /// The eyes of somebody in the drill hall of the moon town.
    const HALL: V3 = [-5.0, 1.7, 372.0];
    /// And on its landing field.
    const FIELD: V3 = [70.0, 1.7, 530.0];

    fn at(w: &World, l: V3) -> V3 {
        w.places.get("settlement").unwrap().frame.to_system(l)
    }

    #[test]
    fn a_thing_is_in_one_place_and_water_is_counted() {
        let mut w = World::new(1);
        let eye = at(&w, HALL);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let act = |w: &mut World, mut a: Value| {
            a["actor_pos"] = json!(eye);
            w.act(&a)
        };
        // The canteen of the belt into the hand, a sip, back on the belt.
        let r = act(&mut w, json!({"kind": "thing_draw", "slot": 0}));
        assert_eq!(r["ok"], true, "{r}");
        let t = w.thing_in_hand().unwrap();
        assert_eq!(t.kind, "canteen");
        assert_eq!(t.ml, 250);
        let before = w.region.person.water;
        let r = act(&mut w, json!({"kind": "thing_use"}));
        assert_eq!(r["ml"], 125, "{r}");
        assert!(w.region.person.water > before + 9.0);
        assert_eq!(w.thing_in_hand().unwrap().g(), 300 + 125);
        let r = act(&mut w, json!({"kind": "thing_stow"}));
        assert_eq!(r["to"]["at"], "belt", "{r}");
        assert!(w.thing_in_hand().is_none());
        // A thing put down lies on the floor under the aim, and comes back.
        act(&mut w, json!({"kind": "thing_draw", "slot": 0}));
        let aim = at(&w, [HALL[0] + 0.6, 0.4, HALL[2] - 1.0]);
        let r = act(&mut w, json!({"kind": "thing_drop", "pos": aim}));
        assert_eq!(r["ok"], true, "{r}");
        let id = r["thing"].as_str().unwrap().to_string();
        let l = w
            .places
            .get("settlement")
            .unwrap()
            .frame
            .to_local(w.thing_pos(&w.thing(&id).unwrap()).unwrap());
        assert!(l[1].abs() < 1e-3, "on the floor: {l:?}");
        let far = at(&w, [HALL[0], 1.7, HALL[2] - 6.0]);
        let r = w.act(&json!({"kind": "thing_take", "thing": id, "actor_pos": far}));
        assert_eq!(r["ok"], false);
        let r = act(&mut w, json!({"kind": "thing_take", "thing": id}));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(w.econ.money_sum(), 0);
    }

    #[test]
    fn the_suit_holds_air_outside_and_the_dome_fills_it() {
        let mut w = World::new(1);
        let inside = at(&w, HALL);
        let outside = at(&w, [0.0, 1.7, 700.0]);
        assert!(w.air_at(inside));
        assert!(!w.air_at(outside));
        w.set_person(&[outside[0], outside[1], outside[2], 0.0, 0.0, 0.0, 0.0]);
        let a0 = w.region.person.air_s;
        for _ in 0..600 {
            w.person_tick(0.1);
        }
        assert!((a0 - w.region.person.air_s - 60.0).abs() < 1e-6);
        w.set_person(&[inside[0], inside[1], inside[2], 0.0, 0.0, 0.0, 0.0]);
        w.person_tick(1.0);
        assert!(w.region.person.air_s > a0 - 1.0);
        // Without air health falls.
        w.set_person(&[outside[0], outside[1], outside[2], 0.0, 0.0, 0.0, 0.0]);
        w.region.person.air_s = 0.0;
        for _ in 0..50 {
            w.person_tick(0.1);
        }
        assert!(w.fight.fighter.health < 100 || w.fight.fighter.armour < 20);
    }

    fn person(l: V3, mode: f64) -> (World, V3) {
        let mut w = World::new(1);
        let eye = at(&w, l);
        w.set_person(&[eye[0], eye[1], eye[2], mode, 0.0, 0.0, 0.0]);
        (w, eye)
    }
    fn do_act(w: &mut World, eye: V3, mut a: Value) -> Value {
        a["actor_pos"] = json!(eye);
        w.act(&a)
    }

    #[test]
    fn the_pack_off_the_back_keeps_what_is_in_it() {
        let (mut w, eye) = person(HALL, 0.0);
        let bottle = w.thing_make("bottle", Value::Null, TLoc::Pack);
        let (used, cap) = w.pack_volume();
        assert!((used - 0.7).abs() < 1e-9 && cap == 32.0);
        let r = do_act(&mut w, eye, json!({"kind": "thing_draw", "from": "back"}));
        assert_eq!(r["ok"], true, "{r}");
        let bag = w.thing_in_hand().unwrap().id;
        assert_eq!(w.thing(&bottle).unwrap().loc, TLoc::Box { id: bag.clone() });
        assert_eq!(w.pack_volume(), (0.0, 0.0));
        assert!((w.box_volume(&bag).0 - 0.7).abs() < 1e-9);
        // Its weight stays on the person while the hand holds it.
        let g = w.carried_g();
        assert!(g >= 1_400 + 620, "{g}");
        let r = do_act(&mut w, eye, json!({"kind": "thing_stow"}));
        assert_eq!(r["to"]["at"], "back", "{r}");
        assert_eq!(w.thing(&bottle).unwrap().loc, TLoc::Pack);
        assert_eq!(w.carried_g(), g);
    }

    #[test]
    fn a_thing_goes_where_the_player_says_or_the_answer_has_litres() {
        let (mut w, eye) = person(HALL, 0.0);
        let id = w.thing_make("wrench", Value::Null, TLoc::Hand);
        let r = do_act(&mut w, eye, json!({"kind": "thing_stow", "slot": 0}));
        assert_eq!(r["reason"], "это место на поясе занято");
        let r = do_act(&mut w, eye, json!({"kind": "thing_stow", "slot": 3}));
        assert_eq!(r["to"]["slot"], 3, "{r}");
        let r = do_act(
            &mut w,
            eye,
            json!({"kind": "thing_stow", "thing": id, "to": "pack"}),
        );
        assert_eq!(r["to"]["at"], "pack", "{r}");
        // Fill it up: the last one does not go in, and the answer says how much is missing.
        for _ in 0..7 {
            w.thing_make("chunk", json!({"good": "ore_fe"}), TLoc::Pack);
        }
        let c = w.thing_make("chunk", json!({"good": "ore_fe"}), TLoc::Hand);
        let r = do_act(&mut w, eye, json!({"kind": "thing_stow", "thing": c}));
        assert_eq!(
            r["reason"],
            "в рюкзаке нет места: нужно 4 л, свободно 2,5 л"
        );
    }

    #[test]
    fn long_things_hang_on_two_mounts_and_a_folded_one_goes_into_the_pack() {
        let mut w = World::new(1);
        let eye = at(&w, HALL);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let act = |w: &mut World, mut a: Value| {
            a["actor_pos"] = json!(eye);
            w.act(&a)
        };
        let of = |w: &World, kind: &str| {
            let p = &w.region.person.things;
            p.iter().find(|t| t.kind == kind).cloned().unwrap()
        };
        // The start: the carbine on the right mount, the multitool on the belt.
        assert_eq!(of(&w, "carbine").loc, TLoc::Sling);
        assert_eq!(of(&w, "multitool").loc, TLoc::Belt { slot: 2 });
        // It fires only out of the hand.
        let up = json!({"kind": "carbine_fire", "dir": [0.0, 1.0, 0.0]});
        let r = act(&mut w, up.clone());
        assert_eq!(r["reason"], "карабин не в руке", "{r}");
        // A second long one hangs on the left mount, a third has no place.
        w.thing_make("rifle", Value::Null, TLoc::Hand);
        let r = act(&mut w, json!({"kind": "thing_stow"}));
        assert_eq!(r["to"]["at"], "sling2", "{r}");
        let third = w.thing_make("smg", Value::Null, TLoc::Hand);
        let r = act(&mut w, json!({"kind": "thing_stow"}));
        assert_eq!(r["ok"], false, "{r}");
        let why = r["reason"].as_str().unwrap();
        assert!(why.contains("75 см") && why.contains("крепления"), "{why}");
        // But it changes places with one that hangs there, and back again.
        let r = act(&mut w, json!({"kind": "thing_draw", "from": "sling"}));
        assert_eq!(r["away"], json!(third), "{r}");
        assert_eq!(w.thing_in_hand().unwrap().kind, "carbine");
        assert_eq!(w.thing(&third).unwrap().loc, TLoc::Sling);
        let r = act(&mut w, json!({"kind": "thing_draw", "from": "sling"}));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(of(&w, "carbine").loc, TLoc::Sling);
        assert_eq!(w.thing_in_hand().unwrap().id, third);
        // Folded it is short enough for the pack, and does not fire.
        w.region.person.get_mut(&third).unwrap().folded = true;
        assert_eq!(w.thing_cm(&w.thing(&third).unwrap()), 51);
        let r = act(
            &mut w,
            json!({"kind": "carbine_fire", "weapon": "smg", "dir": [0.0, 1.0, 0.0]}),
        );
        assert_eq!(r["ok"], false, "{r}");
        assert!(r["reason"].as_str().unwrap().contains("сложено"), "{r}");
        let r = act(&mut w, json!({"kind": "thing_stow"}));
        assert_eq!(r["to"]["at"], "pack", "{r}");
        // The left one into the hand; the guards take everything, in one go.
        let r = act(&mut w, json!({"kind": "thing_draw", "from": "sling2"}));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(w.thing_in_hand().unwrap().kind, "rifle");
        w.thing_drop_all_to("prison", "locker");
        assert!(!w.region.person.things.iter().any(Thing::carried));
        // And everything comes back to where it is worn.
        w.thing_take_all_from("prison", "locker");
        assert!(of(&w, "carbine").carried() && of(&w, "rifle").carried());
        assert!(matches!(of(&w, "multitool").loc, TLoc::Belt { .. }));
        assert_eq!(w.thing(&third).unwrap().loc, TLoc::Pack);
    }

    #[test]
    fn whoever_is_arrested_holds_nothing() {
        let mut w = World::new(1);
        let eye = at(&w, HALL);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        // Three long ones: two hang, the third is in the hand.
        w.thing_make("shotgun", Value::Null, TLoc::Sling2);
        let held = w.thing_make("rifle", Value::Null, TLoc::Hand);
        w.region.law.status = "arrest".into();
        w.person_tick(0.1);
        assert!(w.thing_in_hand().is_none());
        assert!(matches!(w.thing(&held).unwrap().loc, TLoc::World { .. }));
        // What has a place on the body goes there.
        w.region.law.status = "free".into();
        let r = do_act(&mut w, eye, json!({"kind": "thing_draw", "from": "sling"}));
        assert_eq!(r["ok"], true, "{r}");
        w.region.law.status = "arrest".into();
        w.person_tick(0.1);
        assert_eq!(w.thing(&held).unwrap().kind, "rifle");
        let hung = (w.region.person.things.iter()).find(|t| t.loc == TLoc::Sling);
        assert_eq!(hung.unwrap().kind, "carbine");
        // A start of the debugger gives back what the first morning had.
        w.region.person.things.retain(|t| t.kind != "carbine");
        w.person_has("carbine");
        w.person_has("carbine");
        let n = |w: &World| {
            (w.region
                .person
                .things
                .iter()
                .filter(|t| t.kind == "carbine"))
            .count()
        };
        assert_eq!(n(&w), 1);
    }

    #[test]
    fn a_weapon_bag_a_case_and_a_crate_take_long_weapons_whole() {
        let mut w = World::new(1);
        let made = |w: &mut World, kind: &str| {
            let id = w.thing_make(kind, Value::Null, TLoc::Gone);
            w.thing(&id).unwrap()
        };
        let list = ["carbine", "shotgun", "rifle", "battery", "ration"];
        let t: Vec<Thing> = list.iter().map(|k| made(&mut w, k)).collect();
        let takes = |bag: &str| -> Vec<bool> {
            let of = |t: &Thing| w.takes_not(bag, t).is_none();
            t.iter().map(of).collect()
        };
        assert_eq!(takes("backpack"), [false, false, false, true, true]);
        assert_eq!(takes("gunpack"), [true, true, false, true, false]);
        assert_eq!(takes("guncase"), [true, true, true, true, false]);
        assert_eq!(takes("guncrate"), [true, true, true, true, false]);
    }

    #[test]
    fn a_thrown_thing_flies_an_arc_and_comes_to_rest_on_a_floor() {
        let (mut w, eye) = person(FIELD, 0.0);
        let id = w.thing_make("bottle", Value::Null, TLoc::Hand);
        let fr = w.places.get("settlement").unwrap().frame.clone();
        // Where nothing stands in the way.
        let free = (0..16)
            .map(|k| k as f64 * std::f64::consts::PI / 8.0)
            .map(|a| [a.sin(), 0.0, a.cos()])
            .find(|d| w.wall_ray(eye, fr.dir_to_system(*d), 18.0).is_none())
            .expect("an open side");
        let vel = fr.dir_to_system([free[0] * 4.0, 2.0, free[2] * 4.0]);
        let r = do_act(&mut w, eye, json!({"kind": "thing_throw", "vel": vel}));
        assert_eq!(r["ok"], true, "{r}");
        let path = r["path"].as_array().unwrap();
        let rest = fr.to_local(w.thing_pos(&w.thing(&id).unwrap()).unwrap());
        assert!(rest[1].abs() < 1e-3, "on the floor: {rest:?}");
        let flew = (rest[0] - FIELD[0]).hypot(rest[2] - FIELD[2]);
        assert!((9.0..16.0).contains(&flew), "it flew: {rest:?}");
        // At 1.62 m/s² from 1.7 m with 2 m/s up it is three seconds, more
        // when it knocks against something on the way.
        let t = path.len() as f64 * r["dt"].as_f64().unwrap();
        assert!((2.5..5.5).contains(&t), "{t}");
        // A module of 14 kg does not fly like a bottle.
        w.thing_make("module", Value::Null, TLoc::Hands);
        let r = do_act(&mut w, eye, json!({"kind": "thing_throw", "vel": vel}));
        let far = local3(&r["pos"]).unwrap();
        assert!(dist(far, eye) < 10.0, "{}", dist(far, eye));
    }

    #[test]
    fn rest_heals_at_once_and_a_bed_twice_as_fast() {
        let heal = |mode: f64, fed: bool| {
            let (mut w, eye) = person(HALL, mode);
            w.fight.fighter.health = 40;
            w.fight.fighter.last_hit_t = w.t;
            if fed {
                let id = w.thing_make("ration", Value::Null, TLoc::Hand);
                let r = do_act(&mut w, eye, json!({"kind": "thing_use", "thing": id}));
                assert_eq!(r["used"], "food", "{r}");
                w.fight.fighter.health = 40;
            }
            let mut f = [0.0; 11];
            f[10] = 0.0;
            for _ in 0..60 {
                w.step(&f, 0.1);
                w.set_person(&[eye[0], eye[1], eye[2], mode, 0.0, 0.0, 0.0]);
            }
            w.fight.fighter.health - 40
        };
        let (stand, sit, lie, fed) = (
            heal(0.0, false),
            heal(3.0, false),
            heal(4.0, false),
            heal(4.0, true),
        );
        assert_eq!(stand, 0, "eight seconds have not passed");
        assert!((22..=25).contains(&sit), "{sit}");
        assert!((45..=49).contains(&lie), "{lie}");
        assert!(fed > lie + 8, "{fed}");
    }

    #[test]
    fn a_vend_drops_the_thing_into_its_tray_for_the_nodes_price() {
        let mut w = World::new(1);
        let (place, t, at) = (w.places.terminals_of("vend").into_iter())
            .find(|x| x.0 == "hostel")
            .expect("the hostel has a vend");
        let fr = w.places.get(&place).unwrap().frame.clone();
        let eye = add(
            at,
            fr.dir_to_system(add(scale(t.facing, 1.2), [0.0, 0.2, 0.0])),
        );
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let v = w.person_json();
        let cards = v["vends"]["hostel"]["cards"].as_array().unwrap().clone();
        assert!(cards.len() >= 4, "{v}");
        let bottle = cards.iter().find(|c| c["kind"] == "bottle").unwrap();
        let price = bottle["price"].as_i64().unwrap();
        // The price follows the node's own price of water, whatever it is now.
        let node = v["vends"]["hostel"]["node"].as_str().unwrap().to_string();
        let base = w.region.data.goods["water"].base.max(1);
        let list = bottle["base"].as_i64().unwrap();
        let want = ((list * w.net_price(&node, "water") + base / 2) / base).max(1);
        assert_eq!(price, want, "{bottle}");
        let sum = w.econ.money_sum();
        let before = w.econ.accounts["player"];
        for i in 0..3 {
            let r = do_act(&mut w, eye, json!({"kind": "vend_buy", "thing": "bottle"}));
            assert_eq!(r["ok"], true, "{i}: {r}");
            let t = w.thing(r["thing"].as_str().unwrap()).unwrap();
            let TLoc::World { pos, .. } = &t.loc else {
                panic!("in the tray: {t:?}")
            };
            assert!(dist(*pos, eye) < REACH, "within reach");
        }
        assert!(w.econ.accounts["player"] <= before - 3 * price);
        assert_eq!(w.econ.money_sum(), sum);
        let r = do_act(&mut w, eye, json!({"kind": "vend_buy", "thing": "bottle"}));
        assert_eq!(r["reason"], "лоток полон: заберите купленное");
        let r = do_act(&mut w, eye, json!({"kind": "vend_buy", "thing": "carbine"}));
        assert_eq!(r["ok"], false);
        // What is neither water nor food keeps its own price.
        let air = w.thing_def("air").unwrap().price;
        assert_eq!(w.vend_price(&node, "air"), air);
    }

    #[test]
    fn a_box_keeps_what_is_in_it_and_is_carried_with_it() {
        let (mut w, eye) = person(HALL, 0.0);
        let pos = at(&w, [HALL[0], 0.0, HALL[2] - 0.8]);
        let b = w.thing_make("handbox", Value::Null, TLoc::World { pos, yaw: 0.0 });
        let r = do_act(&mut w, eye, json!({"kind": "thing_draw", "slot": 0}));
        assert_eq!(r["ok"], true, "{r}");
        let canteen = w.thing_in_hand().unwrap().id;
        let r = do_act(&mut w, eye, json!({"kind": "thing_put", "into": b}));
        assert_eq!(r["ok"], true, "{r}");
        assert!(w.thing_in_hand().is_none());
        assert_eq!(w.thing(&canteen).unwrap().loc, TLoc::Box { id: b.clone() });
        // Both hands lift it with its contents: they weigh, nobody runs.
        let g = w.carried_g();
        let r = do_act(&mut w, eye, json!({"kind": "thing_take", "thing": b}));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(w.carried_g(), g + 3_000 + 550);
        let v = w.person_json();
        assert_eq!(v["hands"]["items"][0]["kind"], "canteen", "{}", v["hands"]);
        assert_eq!(v["can_run"], false);
        // Put down again, the canteen comes out of it; a box in a box does not go.
        let r = do_act(&mut w, eye, json!({"kind": "thing_drop", "pos": pos}));
        assert_eq!(r["ok"], true, "{r}");
        w.thing_make("backpack", Value::Null, TLoc::Hand);
        let r = do_act(&mut w, eye, json!({"kind": "thing_put", "into": b}));
        assert_eq!(r["ok"], false);
        let bag = w.thing_in_hand().unwrap().id;
        w.thing_gone(&bag, "test");
        let r = do_act(&mut w, eye, json!({"kind": "thing_take", "thing": canteen}));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(w.box_volume(&b).0, 0.0);
    }

    #[test]
    fn a_box_rides_in_the_bed_of_a_car() {
        let mut w = World::new(1);
        let i = w.fleet_index("v_rover1").unwrap();
        let cell = w.car_bed(i).unwrap();
        let bed = w.fleet_cell(i, cell).unwrap();
        let c = &w.region.fleet.cars[i];
        let eye = c.to_system([0.0, 1.7, 2.6]);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let b = w.thing_make("handbox", Value::Null, TLoc::Hands);
        w.thing_make("bottle", Value::Null, TLoc::Box { id: b.clone() });
        let r = do_act(&mut w, eye, json!({"kind": "thing_put", "car": "v_rover1"}));
        assert_eq!(r["ok"], true, "{r}");
        assert!(dist(w.thing_pos(&w.thing(&b).unwrap()).unwrap(), bed) < 1e-9);
        let v = w.person_json();
        assert_eq!(
            v["cars"]["v_rover1"][0]["items"][0]["kind"], "bottle",
            "{v}"
        );
        assert!(w.car_bed_busy(i, cell));
        // Eight of them fill it.
        for _ in 0..7 {
            w.thing_make("handbox", Value::Null, TLoc::Hands);
            let r = do_act(&mut w, eye, json!({"kind": "thing_put", "car": "v_rover1"}));
            assert_eq!(r["ok"], true, "{r}");
        }
        w.thing_make("handbox", Value::Null, TLoc::Hands);
        let r = do_act(&mut w, eye, json!({"kind": "thing_put", "car": "v_rover1"}));
        assert_eq!(r["ok"], false);
        let last = w.region.person.things.last().unwrap().id.clone();
        w.thing_gone(&last, "test");
        let r = do_act(&mut w, eye, json!({"kind": "thing_take", "thing": b}));
        assert_eq!(r["ok"], true, "{r}");
        // A tanker and an armoured car take none.
        for id in ["v_truck1", "v_apc1"] {
            let i = w.fleet_index(id).unwrap();
            assert!(w.car_bed(i).is_none(), "{id}");
        }
    }

    #[test]
    fn the_debuggers_starts_fill_the_pack_and_the_locker() {
        let (mut w, _) = person(HALL, 0.0);
        for stage in HANDS {
            assert!(w.person_setup("hands", stage).unwrap().is_ok(), "{stage}");
        }
        let v = w.person_json();
        let kinds: std::collections::BTreeSet<&str> = (v["back"]["items"].as_array().unwrap())
            .iter()
            .filter_map(|t| t["kind"].as_str())
            .collect();
        assert!(kinds.len() >= 10, "{kinds:?}");
        let (used, cap) = w.pack_volume();
        assert!(used < cap, "{used} of {cap}");
        // Its owner sees it from the hub, not from another place.
        assert!(v["lockers"]["hub/hub_locker_1"].is_null());
        let hub = w
            .places
            .get("hub")
            .unwrap()
            .frame
            .to_system([0.0, 1.6, 0.0]);
        w.region.person.eyes = Some(hub);
        let v = w.person_json();
        let locker = v["lockers"]["hub/hub_locker_1"].as_array().unwrap();
        assert_eq!(locker.len(), 7);
        assert_eq!(w.econ.money_sum(), 0);
    }
}
