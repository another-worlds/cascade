//! The repairman on call (ADR 0106).
//!
//! Who stands somewhere with a broken machine asks the garage «Колесо»: the
//! price is told before one agrees, in its parts, and the money waits in the
//! till until the work is done. Then a vehicle of the garage drives there by
//! the road, as every other one does; the man gets out, walks round to the
//! machine with his case and mends it by the same motions and the same record as
//! a player (forge/repair.rs, diag.rs): the eyes, two probes, the unit, the
//! test. He takes the three spares of each machine off the shelf (shelf.rs) and
//! brings back what he did not use. He does not come far from a road, where one
//! shoots, to the raiders, for who has wronged the settlement, or without the
//! spares, and says why at once.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist};
use super::nodes::machine_of;
use super::person::TLoc;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::BTreeMap;

mod drill;
pub mod shelf;
pub mod walk;

use shelf::{Shelf, ShelfDef, WorksDef};

type P2 = [f64; 2];

pub const AID_JSON: &str = include_str!("../../../data/mvp-aid.json");
pub use drill::STAGES;

/// The account where the money of a call waits, and who sits at the wheel.
const TILL: &str = "aid";
/// A broken vehicle that a truck has shoved aside is still the same call, metres.
const SHOVED_M: f64 = 15.0;

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CallDef {
    pub org: String,
    pub node: String,
    pub place: String,
    pub car: String,
    pub car_name: String,
    /// Where it waits before the garage, metres of the place, and its yaw.
    pub stand: [f64; 3],
    pub out: Vec<P2>,
    #[serde(rename = "in")]
    pub back: Vec<P2>,
    pub who: String,
    pub near: f64,
    pub road: f64,
    pub speed: f64,
    /// What the time is counted by, m/s.
    pub pace: f64,
    pub base: i64,
    pub per_km: i64,
    pub work: i64,
    pub quote_s: f64,
    pub short: f64,
    pub walk: f64,
    pub beat_s: f64,
    pub look_s: f64,
    pub stuck_s: f64,
    pub shots_s: f64,
    pub shots_m: f64,
    pub raiders_m: f64,
    pub hp: i64,
    pub lines: BTreeMap<String, String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct AidData {
    pub shelf: ShelfDef,
    pub works: WorksDef,
    pub call: CallDef,
}

/// What a call costs, told before one agrees.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Quote {
    pub car: String,
    pub name: String,
    pub parts: Vec<String>,
    pub base: i64,
    pub road: i64,
    pub work: i64,
    /// The dearest spare of every machine: it cannot be more.
    pub spare: i64,
    pub most: i64,
    pub metres: i64,
    pub eta_s: i64,
    #[serde(skip)]
    pub until: f64,
}

/// The man on his feet.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Man {
    #[serde(skip)]
    pub at: P2,
    /// The feet, system frame.
    pub pos: V3,
    /// The district's yaw (0 north, + left).
    pub yaw: f64,
    /// `walk`, `work`, `down`.
    pub act: String,
    /// His case is in his hand.
    pub case: bool,
    #[serde(skip)]
    pub hp: i64,
    #[serde(skip)]
    pub path: Vec<P2>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    /// Before the garage.
    #[default]
    Idle,
    Ride,
    Walk,
    Work,
    Back,
    Home,
    /// Nobody can drive it: another man comes when nobody looks.
    Lost,
}

impl Phase {
    fn id(self) -> &'static str {
        match self {
            Phase::Idle => "idle",
            Phase::Ride => "ride",
            Phase::Walk => "walk",
            Phase::Work => "work",
            Phase::Back => "back",
            Phase::Home => "home",
            Phase::Lost => "lost",
        }
    }
}

/// The part's state.
#[derive(Clone, Debug, Default)]
pub struct Aid {
    pub data: AidData,
    pub shelf: Shelf,
    ready: bool,
    pub phase: Phase,
    pub quote: Option<Quote>,
    /// Why there is no price: the last answer.
    pub no: String,
    /// What the running call was agreed for, and whose money it is.
    pub job: Quote,
    payer: String,
    /// He has mended something on this call.
    did: bool,
    /// The machines that are left, the one at hand first.
    left: Vec<String>,
    /// Spares he has with him: `<machine>/<unit>`.
    bag: Vec<String>,
    /// Credits for the spares that were used.
    used: i64,
    pub man: Option<Man>,
    /// His case.
    pub(super) kit: String,
    next: f64,
    since: f64,
    /// Where the broken vehicle was when the way was made.
    goal: P2,
    said: Vec<String>,
    /// Who breaks down for the first time hears that there is a repairman.
    told: bool,
    look: f64,
}

impl Aid {
    pub fn load() -> Aid {
        Aid {
            data: serde_json::from_str(AID_JSON).expect("data/mvp-aid.json parses"),
            ..Aid::default()
        }
    }
}

fn gap(a: P2, b: P2) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}

impl World {
    /// A point of the garage's yard, district metres.
    fn aid_yard(&self, p: P2) -> P2 {
        let at = &self.region.aid.data.call.place;
        self.places.get(at).map_or([0.0; 2], |pl| {
            self.region.geo.xz(pl.frame.to_system([p[0], 0.0, p[1]]))
        })
    }

    /// The first second of the world: a full shelf, the vehicle before it.
    fn aid_ready(&mut self) {
        self.region.aid.ready = true;
        self.shelf_fill();
        self.aid_park();
    }

    /// The vehicle of the garage stands before it with the man in it and his
    /// case between the seats.
    fn aid_park(&mut self) {
        let d = self.region.aid.data.call.clone();
        let Some(i) = self.fleet_index(&d.car) else {
            return;
        };
        let [x, z, yaw] = d.stand;
        let (s, c) = yaw.to_radians().sin_cos();
        let (at, to) = (self.aid_yard([x, z]), self.aid_yard([x - s, z - c]));
        let turn = (at[0] - to[0]).atan2(at[1] - to[1]);
        let c = &mut self.region.fleet.cars[i];
        (c.hidden, c.wreck, c.locked, c.go) = (false, false, true, None);
        c.name = d.car_name.clone();
        c.parts.clear();
        c.seats[0] = TILL.into();
        self.fleet_place(i, at[0], at[1], turn);
        self.region.cabin.given.insert(format!("{}/dock", d.car));
        let kit = std::mem::take(&mut self.region.aid.kit);
        self.region.person.things.retain(|t| t.id != kit);
        let kind = self.region.diag.data.kit.thing.clone();
        let m = json!({"type": "diagkit", "open": false, "nests": ["", "", ""], "car": d.car});
        let org = self.org_of_owner(&d.node);
        let extra = json!({"module": m, "owner": org, "name": "Кейс ремонтника"});
        self.region.aid.kit = self.thing_make(&kind, extra, self.aid_dock());
        self.region.aid.man = None;
    }

    fn aid_dock(&self) -> TLoc {
        TLoc::Hold {
            car: self.region.aid.data.call.car.clone(),
            hold: "dock".into(),
        }
    }

    /// The machines of a vehicle that are broken, the worst first.
    fn aid_ill(&self, car: usize) -> Vec<String> {
        let c = &self.region.fleet.cars[car];
        let from = self.region.forge.data.repair.from;
        let names = self
            .fleet_def(car)
            .map_or(Vec::new(), super::vehicle::part_names);
        // Broken, or somebody has taken something out of it.
        let mut out: Vec<(&str, i64)> = (names.into_iter())
            .map(|p| (p, c.part(p)))
            .filter(|(p, h)| *h < from || self.fleet_gives(car, p) <= 0.0)
            .filter(|(p, _)| self.diag_house(&c.id, p))
            .collect();
        out.sort_by_key(|x| x.1);
        out.into_iter().map(|x| x.0.to_string()).collect()
    }

    /// The player's vehicle near by that has something to mend.
    fn aid_car(&self) -> Option<usize> {
        let e = self.region.person.eyes?;
        let near = self.region.aid.data.call.near;
        let far = |i: &usize| dist(self.region.fleet.cars[*i].pos, e);
        (0..self.region.fleet.cars.len())
            .filter(|i| {
                let c = &self.region.fleet.cars[*i];
                let mine = c.rented || c.owner == "player";
                mine && !c.hidden && !c.wreck && far(i) < near
            })
            .filter(|i| !self.aid_ill(*i).is_empty())
            .min_by(|a, b| far(a).total_cmp(&far(b)))
    }

    /// Was there a shot near a point a moment ago?
    fn aid_shots(&self, p: V3, s: f64, m: f64) -> bool {
        (self.facts.iter().rev())
            .take_while(|f| self.t - f.t < s)
            .filter(|f| matches!(f.kind.as_str(), "shot" | "turret_shot" | "arms_boom"))
            .any(|f| {
                let v = &f.data;
                let at = super::local3(&v["from"]).or_else(|| super::local3(&v["at"]));
                at.is_some_and(|q| dist(q, p) < m)
            })
    }

    /// The way from where his vehicle stands to a point of the district.
    fn aid_way(&self, i: usize, to: P2) -> Vec<P2> {
        let d = &self.region.aid.data.call;
        let at = self.fleet_at(i).0;
        let home = self.aid_yard([d.stand[0], d.stand[1]]);
        let mut way = Vec::new();
        let mut from = at;
        if gap(at, home) < 25.0 {
            way.extend(d.out.iter().map(|p| self.aid_yard(*p)));
            from = way.last().copied().unwrap_or(at);
        }
        way.extend(self.law_way(from, to).into_iter().skip(1));
        way
    }

    /// Is he on a call?
    pub(crate) fn aid_busy(&self) -> bool {
        !matches!(
            self.region.aid.phase,
            Phase::Idle | Phase::Home | Phase::Lost
        )
    }

    /// Was it his hands that mended on this call?
    pub(crate) fn aid_mended(&self) -> bool {
        self.region.aid.did && self.aid_busy()
    }

    /// The network sends him to a truck of its own, for its own money.
    pub(crate) fn aid_send(&mut self, car: usize, payer: &str) -> bool {
        let Ok(q) = self.aid_quote(car, payer) else {
            return false;
        };
        self.aid_agree(&q, payer).is_ok()
    }

    /// What a call would cost the player now, or why he does not come.
    fn aid_price(&self) -> Result<Quote, String> {
        let org = &self.region.aid.data.call.org;
        if self.region.aid.phase == Phase::Idle && self.aid_car().is_some() {
            if let Some(why) = self.law_no_lend(org) {
                return Err(why);
            }
        }
        self.aid_quote(self.aid_car().unwrap_or(usize::MAX), "player")
    }

    fn aid_quote(&self, i: usize, payer: &str) -> Result<Quote, String> {
        let a = &self.region.aid;
        let d = &a.data.call;
        if a.phase != Phase::Idle {
            return Err("ремонтник на выезде: позвоните, когда вернётся".into());
        }
        let ready = |i: &usize| {
            let c = &self.region.fleet.cars[*i];
            !c.wreck && !c.hidden && c.seats[0] == TILL
        };
        let truck = (self.fleet_index(&d.car).filter(ready))
            .ok_or("машина техпомощи не на ходу: ехать не на чем")?;
        let c = (self.region.fleet.cars.get(i)).ok_or("рядом нет вашей сломанной техники")?;
        let at = self.fleet_at(i).0;
        if self.aid_shots(c.pos, d.shots_s, d.shots_m) {
            return Err("у вас стреляют: приеду, когда стихнет".into());
        }
        let foes = (self.region.data.nodes.iter())
            .filter(|n| n.kind == "raiders" || n.captured)
            .any(|n| gap(n.pos, at) < d.raiders_m);
        if foes {
            return Err("к «Ржавым» не езжу".into());
        }
        let off = (self.region.roads.nearest(at[0], at[1])).map_or(f64::MAX, |r| r.2.abs());
        if off > d.road {
            return Err(format!(
                "до вас {off:.0} м от дороги, а я съезжаю не дальше {:.0} м",
                d.road
            ));
        }
        let parts = self.aid_ill(i);
        let mut spare = 0;
        for p in &parts {
            let m = machine_of(p);
            let units = (self.region.forge.data.machines.get(m)).map_or(&[][..], |m| &m.units);
            let want = parts.iter().filter(|q| machine_of(q) == m).count() as i64;
            for u in units {
                let key = format!("{m}/{}", u.id);
                if self.shelf_have(&d.place, &key) < want {
                    return Err(self.shelf_none(&d.place, &key));
                }
            }
            spare += units.iter().map(|u| u.price).max().unwrap_or(0);
        }
        let mut way = vec![self.fleet_at(truck).0];
        way.extend(self.aid_way(truck, at));
        let metres: f64 = way.windows(2).map(|w| gap(w[0], w[1])).sum();
        let road = ((metres / 1000.0).ceil() as i64).max(1) * d.per_km;
        let work = d.work * parts.len() as i64;
        let most = d.base + road + work + spare;
        let have = self.econ.accounts.get(payer).copied().unwrap_or(0);
        if payer == "player" && have < most {
            return Err(format!("это до {most} кр, а у вас {have} кр"));
        }
        Ok(Quote {
            car: c.id.clone(),
            name: c.name.clone(),
            parts,
            base: d.base,
            road,
            work,
            spare,
            most,
            metres: metres.round() as i64,
            eta_s: (metres / d.pace).round() as i64,
            until: self.t + d.quote_s,
        })
    }

    pub(crate) fn aid_act(&mut self, kind: &str, _a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "aid_ask" => self.a_aid_ask(),
            "aid_call" => self.a_aid_call(),
            "aid_cancel" => self.a_aid_cancel(),
            _ => return None,
        })
    }

    /// `aid_ask {}`: a word with the garage by the wristband: the price in its
    /// parts and the time, or why he does not come.
    fn a_aid_ask(&mut self) -> Res<Value> {
        let r = self.aid_price();
        let a = &mut self.region.aid;
        a.no = r.as_ref().err().cloned().unwrap_or_default();
        a.quote = r.ok();
        Ok(json!({"quote": a.quote, "no": a.no}))
    }

    /// `aid_call {}`: agreed. The money waits in the till, he takes the spares
    /// and drives.
    fn a_aid_call(&mut self) -> Res<Value> {
        let told = (self.region.aid.quote.clone()).ok_or("сначала узнайте цену")?;
        if self.t > told.until {
            self.region.aid.quote = None;
            return Err("цена устарела: спросите ещё раз".into());
        }
        let q = self.aid_price()?;
        if q.car != told.car || q.most > told.most {
            self.region.aid.quote = Some(q);
            return Err("цена изменилась: посмотрите ещё раз".into());
        }
        self.aid_agree(&told, "player")?;
        self.aid_say("ride", &[]);
        Ok(json!({"eta_s": told.eta_s, "paid": told.most}))
    }

    /// The money into the till, the spares into his bag, and he drives.
    fn aid_agree(&mut self, told: &Quote, payer: &str) -> Res<()> {
        let place = self.region.aid.data.call.place.clone();
        self.pay(payer, TILL, told.most, "вызов ремонтника: залог")?;
        let mut bag = Vec::new();
        for p in &told.parts {
            let m = machine_of(p);
            let machine = self.region.forge.data.machines.get(m);
            let keys: Vec<String> = machine.map_or(Vec::new(), |x| {
                x.units.iter().map(|u| format!("{m}/{}", u.id)).collect()
            });
            for key in keys {
                self.shelf_take(&place, &key, "ремонтник взял с собой")?;
                bag.push(key);
            }
        }
        let a = &mut self.region.aid;
        a.quote = None;
        a.left.clone_from(&told.parts);
        a.bag = bag;
        a.used = 0;
        a.did = false;
        a.payer = payer.into();
        a.said.clear();
        a.job = told.clone();
        self.aid_phase(Phase::Ride);
        self.aid_drive();
        let fact = json!({"car": told.car, "most": told.most, "payer": payer});
        self.fact("aid_call", fact);
        Ok(())
    }

    /// `aid_cancel {}`: he turns back; the call-out stays paid.
    fn a_aid_cancel(&mut self) -> Res<Value> {
        if self.region.aid.phase != Phase::Ride || self.region.aid.payer != "player" {
            return Err("отменить можно свой вызов, пока он едет".into());
        }
        let kept = self.region.aid.data.call.base;
        self.aid_leave("cancel", kept);
        Ok(json!({"kept": kept}))
    }

    fn aid_phase(&mut self, p: Phase) {
        self.fact("aid", json!({"phase": p.id()}));
        let a = &mut self.region.aid;
        a.phase = p;
        a.since = self.t;
        a.next = self.t + 0.2;
    }

    /// Each word once in a call.
    fn aid_say(&mut self, id: &str, with: &[(&str, String)]) {
        if self.region.aid.said.iter().any(|x| x == id) {
            return;
        }
        // For somebody else he speaks only to who stands by.
        let man = self.region.aid.man.as_ref().map(|m| m.pos);
        let by = (man.zip(self.region.person.eyes)).is_some_and(|(a, b)| dist(a, b) < 25.0);
        if self.region.aid.payer != "player" && !by {
            return;
        }
        self.region.aid.said.push(id.into());
        let d = &self.region.aid.data.call;
        let mut text = d.lines.get(id).cloned().unwrap_or_default();
        for (k, v) in with {
            text = text.replace(&format!("{{{k}}}"), v);
        }
        let who = d.who.clone();
        self.message_voice(&who, &text, "");
    }

    /// What was agreed is paid, the rest goes back.
    fn aid_settle(&mut self, due: i64) -> i64 {
        let held = self.econ.accounts.get(TILL).copied().unwrap_or(0);
        let due = due.clamp(0, held.max(0));
        let to = format!("n:{}", self.region.aid.data.call.node);
        if due > 0 {
            let _ = self.pay(TILL, &to, due, "ремонтник: выезд и работа");
        }
        if held > due {
            let payer = self.region.aid.payer.clone();
            let _ = self.pay(TILL, &payer, held - due, "ремонтник: лишнее обратно");
        }
        due
    }

    /// His vehicle goes to the broken one, to stop some metres before it.
    fn aid_drive(&mut self) {
        let a = &self.region.aid;
        let (short, speed) = (a.data.call.short, a.data.call.speed);
        let ids = (
            self.fleet_index(&a.data.call.car),
            self.fleet_index(&a.job.car),
        );
        let (Some(i), Some(k)) = ids else { return };
        let to = self.fleet_at(k).0;
        let way = walk::shorter(&self.aid_way(i, to), short);
        self.region.aid.goal = to;
        self.fleet_go(i, &way, speed);
    }

    /// At the wheel again and the way back to the garage.
    fn aid_home(&mut self) {
        let d = self.region.aid.data.call.clone();
        self.region.aid.man = None;
        self.region.aid.left.clear();
        self.aid_phase(Phase::Home);
        let Some(i) = self.fleet_index(&d.car) else {
            return;
        };
        self.region.fleet.cars[i].seats[0] = TILL.into();
        let gate: Vec<P2> = d.back.iter().map(|p| self.aid_yard(*p)).collect();
        let at = self.fleet_at(i).0;
        let first = gate.first().copied().unwrap_or(at);
        let mut way: Vec<P2> = self.law_way(at, first).into_iter().skip(1).collect();
        way.extend(gate.into_iter().skip(1));
        way.push(self.aid_yard([d.stand[0], d.stand[1]]));
        self.fleet_go(i, &way, d.speed);
    }

    pub(crate) fn aid_tick(&mut self, dt: f64) {
        if !self.region.aid.ready {
            self.aid_ready();
        }
        self.shelf_tick();
        let phase = self.region.aid.phase;
        if phase == Phase::Idle {
            return self.aid_offer();
        }
        let d = self.region.aid.data.call.clone();
        let drives = |i: &usize| {
            let c = &self.region.fleet.cars[*i];
            !c.wreck && !c.hidden
        };
        let truck = self.fleet_index(&d.car).filter(drives);
        if phase == Phase::Lost {
            return self.aid_again();
        }
        let Some(i) = truck else {
            // His vehicle is gone: nobody comes, the money goes back.
            self.aid_settle(0);
            return self.aid_phase(Phase::Lost);
        };
        match phase {
            Phase::Ride => self.aid_ride(i, &d),
            Phase::Walk | Phase::Back => self.aid_walk(&d, dt),
            Phase::Work => self.aid_work(&d),
            Phase::Home => self.aid_arrive(i, &d),
            Phase::Idle | Phase::Lost => {}
        }
    }

    /// The garage writes once to who stands broken down far from a workshop.
    fn aid_offer(&mut self) {
        if self.region.aid.told || self.t < self.region.aid.look {
            return;
        }
        self.region.aid.look = self.t + 6.0;
        let far = |p: V3| self.shelf_near(p).is_none();
        let stands = self.region.person.eyes.is_some_and(far) && !self.story_active("convoy");
        if !stands || self.aid_car().is_none() {
            return;
        }
        self.region.aid.told = true;
        let text = self.region.aid.data.call.lines.get("offer").cloned();
        self.message("Гараж «Колесо»", &text.unwrap_or_default(), "");
    }

    fn aid_ride(&mut self, i: usize, d: &CallDef) {
        if self.t < self.region.aid.next {
            return;
        }
        self.region.aid.next = self.t + 0.5;
        let Some(k) = self.fleet_index(&self.region.aid.job.car) else {
            return self.aid_leave("away", d.base);
        };
        let (at, to) = (self.fleet_at(i).0, self.fleet_at(k).0);
        let far = gap(at, to);
        if far < d.shots_m && self.aid_shots(self.region.fleet.cars[k].pos, 20.0, 200.0) {
            return self.aid_leave("shots", d.base);
        }
        if gap(to, self.region.aid.goal) > 25.0 {
            // It was driven on: he follows while it is not too far from a road.
            let off = (self.region.roads.nearest(to[0], to[1])).map_or(f64::MAX, |r| r.2.abs());
            if off > d.road {
                return self.aid_leave("away", d.base);
            }
            self.aid_drive();
        }
        let moves = |c: &super::vehicle::Car| c.v.abs() > 0.3;
        if moves(&self.region.fleet.cars[i]) {
            self.region.aid.since = self.t;
        }
        let still = self.t - self.region.aid.since;
        let there = self.fleet_left(i).is_none_or(|l| l < 1.5) && still > 0.4;
        let waits = !moves(&self.region.fleet.cars[k]);
        if waits && ((there && far < 45.0) || (still > 6.0 && far < 28.0)) {
            let c = &mut self.region.fleet.cars[i];
            c.go = None;
            c.seats[0] = String::new();
            let mut man = Man {
                at: walk::door(self, i),
                act: "walk".into(),
                case: true,
                hp: d.hp,
                ..Man::default()
            };
            walk::feet(self, &mut man);
            self.region.aid.man = Some(man);
            let kit = self.region.aid.kit.clone();
            self.thing_move(&kit, TLoc::Gone);
            self.aid_say("here", &[]);
            self.aid_phase(Phase::Walk);
            self.aid_to_machine();
        } else if still > d.stuck_s {
            self.aid_leave("lost", d.base);
        }
    }

    /// He gives it up on the way: a word, the money, the way home.
    fn aid_leave(&mut self, why: &str, due: i64) {
        let paid = self.aid_settle(due);
        self.aid_say(why, &[("paid", paid.to_string())]);
        self.aid_home();
    }

    /// The path round the vehicles to the machine at hand.
    fn aid_to_machine(&mut self) {
        let a = &self.region.aid;
        let part = a.left.first().cloned();
        let (Some(part), Some(k)) = (part, self.fleet_index(&a.job.car)) else {
            return;
        };
        // Where it stands now: a truck may have shoved it off the road since the call (ADR 0110).
        self.region.aid.goal = self.fleet_at(k).0;
        let to = walk::before(self, k, &part);
        self.aid_path(to);
    }

    fn aid_path(&mut self, to: P2) {
        let Some(from) = self.region.aid.man.as_ref().map(|m| m.at) else {
            return;
        };
        let path = walk::round(self, from, to);
        if let Some(m) = self.region.aid.man.as_mut() {
            m.path = path;
            m.act = "walk".into();
        }
    }

    fn aid_walk(&mut self, d: &CallDef, dt: f64) {
        if !walk::step(self, d.walk * dt) {
            return;
        }
        if self.region.aid.phase == Phase::Back {
            let (kit, dock) = (self.region.aid.kit.clone(), self.aid_dock());
            if self.thing(&kit).is_some_and(|t| t.loc == TLoc::Gone) {
                self.thing_move(&kit, dock);
            }
            return self.aid_home();
        }
        self.aid_phase(Phase::Work);
        self.region.aid.next = self.t + 1.0;
        if let Some(m) = self.region.aid.man.as_mut() {
            m.act = "work".into();
        }
        walk::face(self);
    }

    /// He is back before the garage: what he did not use goes onto the shelf.
    fn aid_arrive(&mut self, i: usize, d: &CallDef) {
        if self.region.fleet.cars[i].v.abs() > 0.3 {
            self.region.aid.since = self.t;
            return;
        }
        let home = self.aid_yard([d.stand[0], d.stand[1]]);
        let still = self.t - self.region.aid.since;
        if gap(self.fleet_at(i).0, home) > 10.0 {
            // Something stands in the way for long: he makes the way anew.
            if still > d.stuck_s {
                self.aid_home();
            }
            return;
        }
        if still < 1.0 {
            return;
        }
        self.region.fleet.cars[i].go = None;
        for key in std::mem::take(&mut self.region.aid.bag) {
            self.shelf_back(&d.place, &key);
        }
        self.aid_phase(Phase::Idle);
    }

    /// Nobody is at the wheel any more. The garage finds another man and
    /// another vehicle, when some time went by and nobody looks.
    fn aid_again(&mut self) {
        let d = &self.region.aid.data.call;
        let far = |p: V3| (self.region.person.eyes).is_none_or(|e| dist(e, p) > 330.0);
        let truck = self.fleet_index(&d.car);
        let old = truck.is_none_or(|i| far(self.region.fleet.cars[i].pos));
        let yard = (self.places.get(&d.place)).is_none_or(|pl| far(pl.frame.origin));
        if self.t - self.region.aid.since > 260.0 && old && yard {
            self.region.aid.bag.clear();
            self.aid_park();
            self.aid_phase(Phase::Idle);
        }
    }

    /// One motion of his hands, by the record of the machine: what a player
    /// would do next. He is never quicker than a hand.
    fn aid_work(&mut self, d: &CallDef) {
        if self.t < self.region.aid.next {
            return;
        }
        self.region.aid.next = self.t + d.beat_s;
        let job = self.region.aid.job.clone();
        let Some(part) = self.region.aid.left.first().cloned() else {
            return self.aid_done(d, &job);
        };
        let Some(k) = self.fleet_index(&job.car) else {
            return self.aid_away(d, "away");
        };
        let moved = gap(self.fleet_at(k).0, self.region.aid.goal);
        if moved > 1.5 && moved < SHOVED_M && self.region.fleet.cars[k].v.abs() < 0.2 {
            // Shoved a few metres while he worked: he folds his case and goes after it.
            self.aid_fold();
            self.aid_phase(Phase::Walk);
            return self.aid_to_machine();
        }
        if moved > 4.0 {
            return self.aid_away(d, "away");
        }
        let well = self.region.fleet.cars[k].part(&part) >= self.region.forge.data.repair.from;
        if well && self.fleet_gives(k, &part) > 0.0 {
            self.region.aid.left.remove(0);
            self.aid_fold();
            if !self.region.aid.left.is_empty() {
                self.aid_phase(Phase::Walk);
                self.aid_to_machine();
            }
            return;
        }
        if !self.aid_unfold(k, &part) {
            return self.aid_away(d, "kit");
        }
        let feet = self.region.aid.man.as_ref().map_or([0.0; 3], |m| m.pos);
        let xz = self.region.geo.xz(feet);
        let up = self.region.geo.axes(xz[0], xz[1]).1;
        let eye = [0, 1, 2].map(|n| feet[n] + up[n] * 1.2);
        let id = format!("{}/{part}", job.car);
        if let Err(why) = self.aid_hand(&id, eye, d) {
            self.fact("aid_stuck", json!({"id": id, "why": why}));
            if self.t - self.region.aid.since > 240.0 {
                self.aid_away(d, "lost");
            }
        }
    }

    /// An act of his hands at a machine: the same as a player's.
    fn aid_do(&mut self, id: &str, eye: V3, kind: &str, mut v: Value) -> Res<Value> {
        v["id"] = json!(id);
        v["actor_pos"] = json!(eye);
        let r = self.repair_act(kind, &v);
        r.or_else(|| self.diag_act(kind, &v))
            .unwrap_or_else(|| Err("нет такого действия".into()))
    }

    /// A motion of the mechanism; the handle of the current first when the
    /// machine wants it otherwise.
    fn aid_move(&mut self, id: &str, eye: V3, back: bool, live: bool) -> Res<Value> {
        self.aid_do(id, eye, "forge_repair_step", json!({"back": back}))
            .or_else(|_| self.aid_do(id, eye, "forge_repair_power", json!({"on": !live})))
    }

    /// The next motion at a machine.
    pub(super) fn aid_hand(&mut self, id: &str, eye: V3, d: &CallDef) -> Res<Value> {
        let i = self.repair_at(&json!({"id": id, "actor_pos": eye}))?;
        let r = self.region.forge.repairs[i].clone();
        if r.test.is_some() {
            return Ok(Value::Null);
        }
        let state = |u: &str| r.units.get(u).map_or("", String::as_str);
        let unit = (self.region.forge.data.machines.get(&r.machine))
            .and_then(|m| m.units.iter().find(|u| u.id == r.cause))
            .cloned();
        // A good unit that somebody left out goes back first.
        let good = r.units.iter().find(|(u, s)| *s == "out" && **u != r.cause);
        if let Some((u, _)) = good {
            let v = json!({"unit": u, "how": "old"});
            return self.aid_do(id, eye, "forge_repair_put", v);
        }
        if r.cause.is_empty() || state(&r.cause) == "new" {
            self.aid_say("test", &[]);
            let shut = r.steps.iter().all(|n| *n == 0);
            if shut {
                return self.aid_do(id, eye, "forge_repair_power", json!({"on": true}));
            }
            return self.aid_move(id, eye, true, r.live);
        }
        if state(&r.cause) == "out" {
            let v = self.aid_do(id, eye, "forge_repair_put", json!({"unit": r.cause}))?;
            let key = format!("{}/{}", r.machine, r.cause);
            let bag = &mut self.region.aid.bag;
            if let Some(n) = bag.iter().position(|b| *b == key) {
                bag.remove(n);
            }
            self.region.aid.used += unit.map_or(0, |u| u.price);
            self.region.aid.did = true;
            return Ok(v);
        }
        if r.eye.is_none() && r.live {
            let code = self.region.diag.data.codes.get(&r.machine);
            let code = code.map(|c| c.code.clone()).unwrap_or_default();
            self.aid_say("look", &[("code", code)]);
            self.region.aid.next = self.t + d.look_s;
            let sign = self.diag_sign(&r.machine, &r.cause);
            return self.aid_do(id, eye, "diag_answer", json!({"answer": sign}));
        }
        let probe = [("a", r.a), ("b", r.b)].into_iter().find(|x| x.1.is_none());
        if let Some((w, _)) = probe.filter(|_| r.live) {
            return self
                .aid_do(id, eye, "forge_repair_measure", json!({"at": w}))
                .or_else(|_| self.aid_move(id, eye, false, r.live));
        }
        let v = self.aid_do(id, eye, "forge_repair_pull", json!({"unit": r.cause}));
        if v.is_ok() {
            let name = unit.map(|u| u.name.to_lowercase()).unwrap_or_default();
            self.aid_say("found", &[("unit", name)]);
            return v;
        }
        let node = self.region.forge.data.nodes.node(&r.machine);
        if node.done(&r.steps) < node.seat(&r.cause) {
            return self.aid_move(id, eye, false, r.live);
        }
        if r.live {
            return self.aid_do(id, eye, "forge_repair_power", json!({"on": false}));
        }
        self.aid_do(id, eye, "forge_repair_bolt", json!({}))
    }

    /// His case stands unfolded at the machine, in its nests the spares of it.
    fn aid_unfold(&mut self, k: usize, part: &str) -> bool {
        let kit = self.region.aid.kit.clone();
        let Some(t) = self.thing(&kit) else {
            return false;
        };
        let open = t.module.as_ref().is_some_and(|m| m["open"] == true);
        if open && matches!(t.loc, TLoc::World { .. }) {
            return true;
        }
        let Some(def) = self.fleet_def(k).filter(|_| t.loc == TLoc::Gone).cloned() else {
            return false;
        };
        let c = &self.region.fleet.cars[k];
        let Some((at, yaw)) = self.region.forge.data.nodes.desk(&c.kind, &def, part) else {
            return false;
        };
        let pos = self.surface_under(c.to_system(at), 0.4).pos;
        let of = format!("{}/", machine_of(part));
        let mut nests: Vec<String> = Vec::new();
        for b in &self.region.aid.bag {
            if b.starts_with(&of) && !nests.contains(b) {
                nests.push(b.clone());
            }
        }
        self.diag_write(&kit, |x| {
            x["open"] = json!(true);
            x["legs"] = json!(true);
            x["nests"] = json!(nests);
        });
        let yaw = yaw.to_radians();
        self.thing_move(&kit, TLoc::World { pos, yaw });
        if let Some(m) = self.region.aid.man.as_mut() {
            m.case = false;
        }
        self.region.aid.next = self.t + 2.0;
        true
    }

    /// The case is folded and in his hand again.
    fn aid_fold(&mut self) {
        let kit = self.region.aid.kit.clone();
        let there = |t: super::person::Thing| matches!(t.loc, TLoc::World { .. });
        if !self.thing(&kit).is_some_and(there) {
            return;
        }
        self.diag_write(&kit, |x| {
            x["open"] = json!(false);
            x["nests"] = json!(["", "", ""]);
        });
        self.thing_move(&kit, TLoc::Gone);
        if let Some(m) = self.region.aid.man.as_mut() {
            m.case = true;
        }
    }

    /// All is mended: the price that was told, never more.
    fn aid_done(&mut self, d: &CallDef, job: &Quote) {
        let used = self.region.aid.used;
        let work = if used > 0 { job.work } else { 0 };
        let paid = self.aid_settle((d.base + job.road + work + used).min(job.most));
        let id = if used > 0 { "done" } else { "well" };
        self.aid_say(id, &[("paid", paid.to_string())]);
        self.fact(
            "aid_done",
            json!({"car": job.car, "paid": paid, "spares": used}),
        );
        self.aid_back();
    }

    /// He stops in the middle: the way is paid, nothing else.
    fn aid_away(&mut self, d: &CallDef, why: &str) {
        self.aid_settle(d.base);
        self.aid_say(why, &[]);
        self.aid_fold();
        self.aid_back();
    }

    /// Round the vehicles back to his door.
    fn aid_back(&mut self) {
        self.region.aid.left.clear();
        self.aid_phase(Phase::Back);
        if let Some(i) = self.fleet_index(&self.region.aid.data.call.car) {
            let to = walk::door(self, i);
            self.aid_path(to);
        }
    }

    // ----- he can be hurt as everybody -----

    pub(crate) fn aid_ray(&self, o: V3, d: V3, max: f64) -> Option<(f64, String)> {
        let m = (self.region.aid.man.as_ref()).filter(|m| m.act != "down")?;
        let xz = self.region.geo.xz(m.pos);
        let up = self.region.geo.axes(xz[0], xz[1]).1;
        super::squads::ray_man(o, d, m.pos, up, 1.8, 0.32, max).map(|t| (t, "aid:man".to_string()))
    }

    pub(crate) fn aid_hit(&mut self, dmg: i64, at: V3, by: &str) {
        let Some(m) = self.region.aid.man.as_mut().filter(|m| m.act != "down") else {
            return;
        };
        m.hp -= dmg;
        let (down, pos, yaw) = (m.hp <= 0, m.pos, m.yaw);
        if down {
            m.act = "down".into();
            m.path.clear();
        }
        let d = &self.region.aid.data.call;
        let (who, org) = (format!("{}, ремонтник", d.who), d.org.clone());
        self.fact("aid_hit", json!({"damage": dmg, "down": down, "by": by}));
        if by == "player" {
            let kind = if down { "murder" } else { "wound" };
            self.law_crime(kind, &org, at, "нападение на ремонтника");
        }
        if down {
            self.folk_fallen("aid:man", &who, "fitter", pos, yaw);
            self.aid_settle(0);
            self.region.aid.left.clear();
            self.aid_phase(Phase::Lost);
        }
    }

    /// Does he lie there still?
    pub(crate) fn aid_lies(&self) -> bool {
        (self.region.aid.man.as_ref()).is_some_and(|m| m.act == "down")
    }

    pub(crate) fn aid_json(&self) -> Value {
        let a = &self.region.aid;
        let d = &a.data.call;
        let left = (a.phase == Phase::Ride)
            .then(|| self.fleet_index(&d.car).and_then(|i| self.fleet_left(i)))
            .flatten();
        let fresh = |q: &&Quote| self.t <= q.until;
        json!({"phase": a.phase.id(), "who": d.who, "truck": d.car, "man": a.man,
            "quote": a.quote.as_ref().filter(fresh), "no": a.no,
            "job": (a.phase != Phase::Idle).then_some(&a.job),
            "part": a.left.first(), "left_m": left.map(f64::round),
            "eta_s": left.map(|l| (l / d.pace).round()), "shelf": self.shelf_json()})
    }
}

#[cfg(test)]
mod tests;
