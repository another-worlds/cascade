//! What a prisoner does next, true for this very moment: the story's step on
//! the wristband, its mark and the visor's line read it.
//!
//! The steps of a story name one point each and are done one after another;
//! a capture shuts behind the player what stood open. So in the prison the
//! words and the mark come from the phase, the room, the grate, the lock and
//! the card, never from what was true a minute ago, and never lead to a door
//! that is shut now. This file also keeps what a capture takes and what it
//! leaves ([`World::prison_taken`]): the way itself is never lost.
use super::super::super::World;
use super::super::super::math::{V3, dist};
use super::super::law::many;
use super::super::person::TLoc;
use super::guards::flat;
use super::{Phase, inside};
use serde_json::{Value, json};

/// The next step: its words, the point it leads to as in a story's data
/// (`{place, spot | terminal}`, `{car}`, `{node}`, with an own `label`), and
/// the point itself when it walks.
pub(crate) struct Next {
    pub text: String,
    pub target: Value,
    pub at: Option<V3>,
}

/// What the story forgets when a new term begins.
const AGAIN: [&str; 6] = [
    "law_cell",
    "law_free",
    "law_grate",
    "law_out",
    "law_away",
    "law_clean",
];

impl World {
    /// The next step of a prisoner or of a fugitive; `None`: the story's own.
    pub(crate) fn prison_next(&self) -> Option<Next> {
        let s = &self.region.prison;
        // In the patrol's hands the story says where they drive.
        if !s.on || self.law_holds() {
            return None;
        }
        let c = &s.cfg;
        match s.phase {
            Phase::None => None,
            Phase::Intake | Phase::Escort => {
                let g = &s.guards[s.guide?];
                let f = &self.places.get(&c.place)?.frame;
                Some(Next {
                    text: if s.phase == Phase::Intake {
                        "Пройти за караульным в камеру".into()
                    } else {
                        "Вернуться в камеру за караульным".into()
                    },
                    target: json!({"place": c.place, "id": "prison:guide", "label": "Караульный"}),
                    at: Some(f.to_system([g.pos[0], g.pos[1] + 1.2, g.pos[2]])),
                })
            }
            Phase::Held => self.prison_next_held(),
            Phase::Served => {
                let mine = |l: &TLoc| matches!(l, TLoc::Locker { place, id } if *place == c.place && *id == c.locker);
                let left = self.region.person.things.iter().any(|t| mine(&t.loc));
                Some(if left {
                    self.prison_spot(&c.locker, "Срок вышел: забрать свои вещи в приёмной")
                } else {
                    self.prison_spot(&c.free.spot, "Срок вышел: пройти за ворота, там вездеход")
                })
            }
            Phase::Escaped => self.prison_next_out(),
        }
    }

    fn prison_spot(&self, spot: &str, text: &str) -> Next {
        Next {
            text: text.into(),
            target: json!({"place": self.region.prison.cfg.place, "spot": spot}),
            at: None,
        }
    }

    /// Within the walls: from room to room.
    fn prison_next_held(&self) -> Option<Next> {
        let s = &self.region.prison;
        let c = &s.cfg;
        let card = self.prison_card();
        let fleet = &self.region.fleet;
        if fleet
            .player
            .is_some_and(|(i, _)| fleet.cars[i].owner == c.place)
        {
            return Some(self.prison_spot("gate_yard", "Выехать за ворота"));
        }
        let next = |spot: &str, text: &str| Some(self.prison_spot(spot, text));
        match s.here.as_str() {
            "crawl" | "well" | "lock" if !s.lock_open => {
                next(&c.lever.spot, "Выпустить воздух из старого шлюза")
            }
            "crawl" | "well" | "lock" => {
                next("haulage_door", "Пройти старую выработку: дальше не дышат")
            }
            "tunnel" => next(
                "haulage_door",
                "Пройти старую выработку до двери в откаточный зал",
            ),
            "haulage" | "shaft" | "office" if !card => {
                next("office_desk", "Взять пропуск со стола в нижнем кабинете")
            }
            "haulage" | "shaft" | "office" | "hut" => {
                next("hut_door", "Выйти во двор через верхний тамбур")
            }
            "yard" | "gatehouse" | "hall" | "stairwell" | "intake" => {
                let car = self.prison_nearest_car().filter(|_| card);
                Some(match car {
                    Some(id) => Next {
                        text: "Дойти до вездехода караула: пропуск откроет дверь".into(),
                        target: json!({"car": id}),
                        at: None,
                    },
                    None => self.prison_spot("gate_yard", "Уйти за ворота, пока не хватились"),
                })
            }
            _ if s.grate_open => next(&c.grate.spot, "Уйти в лаз за решёткой: C — присесть"),
            _ if s.known || s.hinted || s.screws.iter().any(|k| *k > 0.0) => {
                let left = s.screws.iter().filter(|k| **k < 1.0).count() as i64;
                let what = if left > 0 {
                    format!("осталось {}", many(left, "винт", "винта", "винтов"))
                } else {
                    "винтов нет, снять её".into()
                };
                Some(self.prison_spot(
                    &c.grate.spot,
                    &format!("Отработать срок или снять решётку за насосом: {what}"),
                ))
            }
            // Nobody has told of the way yet: the story's own words and the desk.
            _ => None,
        }
    }

    /// Behind the walls: away from the chase, then to the register.
    fn prison_next_out(&self) -> Option<Next> {
        let s = &self.region.prison;
        let c = &s.cfg;
        let stash = |kind: &str, id: &str, text: &str| Next {
            text: text.into(),
            target: json!({"place": c.stash.place, kind: id}),
            at: None,
        };
        if let Some(chase) = &s.chase {
            if chase.rides() {
                return Some(Next {
                    text: "Вас везут назад в «Тишину»".into(),
                    target: json!({"place": c.place, "spot": "gate_yard"}),
                    at: None,
                });
            }
            return Some(stash(
                "terminal",
                &c.stash.terminal,
                "Уйти от погони: дальше 600 метров или из виду",
            ));
        }
        let things = &self.region.person.things;
        let chip = things.iter().any(|t| t.kind == c.hack.chip && t.carried());
        Some(if chip {
            stash(
                "terminal",
                &c.stash.terminal,
                "Стереть запись в реестре схрона",
            )
        } else if let Some(at) = self.prison_key_strays() {
            Next {
                text: "Забрать «Ключ реестра» там, где он остался".into(),
                target: json!({"label": "Ключ реестра"}),
                at: Some(at),
            }
        } else {
            stash("spot", &c.stash.keys, "Взять «Ключ реестра» в ящике схрона")
        })
    }

    /// The register's key lies somewhere on the way (where the player fell with
    /// it, fell.rs) and no other is in its box: where.
    fn prison_key_strays(&self) -> Option<V3> {
        let c = &self.region.prison.cfg;
        let home = self.spot(&c.stash.place, &c.stash.keys)?.1;
        let mut all = Vec::new();
        for t in &self.region.person.things {
            if t.kind == c.hack.chip
                && let Some(at) = self.thing_pos(t)
            {
                all.push((dist(at, home), at));
            }
        }
        if all.iter().any(|x| x.0 < 3.0) {
            return None;
        }
        (all.into_iter().min_by(|a, b| a.0.total_cmp(&b.0))).map(|x| x.1)
    }

    /// The guards' vehicle nearest to the player that stands in the yard.
    fn prison_nearest_car(&self) -> Option<String> {
        let place = &self.region.prison.cfg.place;
        let f = &self.places.get(place)?.frame;
        let me = f.to_local(self.region.person.eyes?);
        self.region
            .fleet
            .cars
            .iter()
            .filter(|c| c.owner == *place && !c.hidden && !c.wreck && !c.rented)
            .map(|c| (flat(f.to_local(c.pos), me), c.id.clone()))
            .filter(|x| x.0 < 120.0)
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1)
    }

    pub(super) fn next_json(&self) -> Value {
        self.prison_next().map_or(
            Value::Null,
            |n| json!({"text": n.text, "target": n.target, "at": n.at}),
        )
    }

    // ----- a capture -----

    /// A new term: the story is at the way to the cell again, whatever was
    /// done of it before.
    pub(crate) fn prison_again(&mut self) {
        self.story_back("prison", "cell", &AGAIN);
    }

    /// What a capture changes, wherever it happens: three minutes more, once;
    /// the grate stands in its frame again, with one screw more; the card and
    /// the register's key are taken. What the player has learnt stays, and so
    /// does the old lock that was opened. Answers whether it is the first
    /// time and the names of what was taken.
    pub(super) fn prison_taken(&mut self) -> (bool, Vec<String>) {
        let t = self.t;
        let s = &mut self.region.prison;
        let (cap, more) = (s.cfg.cap_s, s.cfg.caught_s);
        let first = s.caught == 0;
        s.caught += 1;
        s.tries += 1;
        s.known = true;
        s.hinted = true;
        s.alarm = None;
        s.light_m = 0.0;
        s.motor = None;
        s.stray = 0.0;
        s.hold = Default::default();
        s.grate_shut();
        if first {
            s.left_s = (s.left_s + more).min(cap);
            s.last = json!({"t": t, "s": more, "why": "попытка побега"});
        }
        let taken = self.prison_search();
        self.law_back();
        self.story_back("prison", "choice", &AGAIN[1..]);
        (first, taken)
    }

    /// The hands of the guard go over the robe: the staff's card back on its
    /// desk, a key of the register back where it was hidden, so that there is
    /// one to be found again. Answers their names.
    pub(super) fn prison_search(&mut self) -> Vec<String> {
        let c = self.region.prison.cfg.clone();
        let staffs = |k: &str| k == "keycard" || k == c.hack.chip;
        let theirs = |l: &TLoc| matches!(l, TLoc::Locker { place, id } if *place == c.place && *id == c.locker);
        let list: Vec<(String, String, bool)> = self
            .region
            .person
            .things
            .iter()
            .filter(|t| {
                (staffs(&t.kind) && (t.carried() || theirs(&t.loc)))
                    || (t.kind == c.day.under.thing && t.carried())
            })
            .map(|t| (t.id.clone(), t.name.clone(), t.carried()))
            .collect();
        let mut names = Vec::new();
        for (id, name, carried) in list {
            let home = self.region.prison.homes.get(&id).cloned();
            match home {
                Some(home) => self.thing_move(&id, home),
                None => self.thing_gone(&id, "изъято караулом"),
            }
            if carried {
                names.push(name);
            }
        }
        names
    }

    /// Where the keycard and the register's keys lie at first.
    pub(super) fn prison_homes(&mut self) {
        let chip = self.region.prison.cfg.hack.chip.clone();
        let news: Vec<(String, TLoc)> = self
            .region
            .person
            .things
            .iter()
            .filter(|t| t.kind == "keycard" || t.kind == chip)
            .filter(|t| matches!(t.loc, TLoc::World { .. } | TLoc::Spot { .. }))
            .filter(|t| !self.region.prison.homes.contains_key(&t.id))
            .map(|t| (t.id.clone(), t.loc.clone()))
            .collect();
        self.region.prison.homes.extend(news);
    }

    /// A death within the walls, or with the guards' rovers behind: they
    /// carry the body to its bed (EX-4). Where a convict has nothing to do it
    /// is a capture like any other.
    pub(crate) fn prison_wake(&mut self) -> Option<(String, String)> {
        let s = &self.region.prison;
        let hunted = s.phase == Phase::Escaped && s.chase.is_some();
        if !(self.prison_holds() || hunted) {
            return None;
        }
        let c = s.cfg.clone();
        if hunted || (s.phase == Phase::Held && !inside(&s.here)) || s.phase == Phase::Escort {
            if let Some(chase) = self.region.prison.chase.take() {
                for i in chase.cars {
                    self.prison_car_home(i);
                }
            }
            let (first, taken) = self.prison_taken();
            let s = &mut self.region.prison;
            s.phase = Phase::Held;
            s.guide = None;
            s.left_s = s.left_s.max(60.0);
            s.here = "cell".into();
            s.within = false;
            let health = s.cfg.guard.health;
            for g in s.guards.iter_mut() {
                g.reset(health);
                g.at_post();
            }
            let left = s.left_s;
            self.fact(
                "prison_found",
                json!({"first": first, "left_s": left, "taken": taken}),
            );
            self.prison_say_taken(if first { "found" } else { "found_again" }, &taken);
        }
        Some((c.place.clone(), c.bed.clone()))
    }

    /// A line of the prison and what was taken from the player, if anything.
    pub(super) fn prison_say_taken(&mut self, key: &str, taken: &[String]) {
        let Some([who, text]) = self.region.prison.cfg.say.get(key).cloned() else {
            return;
        };
        let more = if taken.is_empty() {
            String::new()
        } else {
            format!(" Изъято: {}.", taken.join(", ").to_lowercase())
        };
        self.message(&who, &format!("{text}{more}"), "prison");
    }
}
