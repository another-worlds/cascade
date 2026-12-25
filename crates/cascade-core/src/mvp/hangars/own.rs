//! The pilot's ships as the world has them (ADR 0099): one lives in
//! `World::ship`, the others stand ([`Moored`]) with everything that is
//! theirs: fuel, wear, shield, water, cargo and the things in their lockers.
//!
//! - [`World::own_swap`] puts one away and brings another to life. Both stand
//!   still or roll on a pallet then, and nobody is aboard.
//! - A ship that was left on a pad stays there. When its pilot comes near, it
//!   is the one that lives again; the port first puts the other one away.
//! - The ship terminal is a device in the world: an order needs a hand at one
//!   of its screens (BODY-2, BODY-3).
use super::super::World;
use super::super::economy::{Loc, Res};
use super::super::flight::{FUEL_TANK_G, LandedOn, Mode, Ship, WearEvent};
use super::super::hab::{self, Hab};
use super::super::math::len;
use super::super::places::{Frame, Places};
use super::super::region::person::TLoc;
use super::super::systems::Systems;
use super::super::{economy, near, pirate};
use super::*;

/// The hand reaches a screen from this far, metres.
pub const R_POST: f64 = 2.6;
/// A ship left on a pad wakes when its pilot is this near, metres, and the
/// port starts to put the other one away at this distance.
pub const R_WAKE: f64 = 60.0;
pub const R_CLEAR: f64 = 260.0;

/// A ship of the pilot that stands, with everything that is its own.
#[derive(Clone, Debug)]
pub struct Moored {
    pub ship: Ship,
    pub systems: Systems,
    pub hab: Hab,
    pub guns: pirate::Guns,
    pub laser: economy::Laser,
}

/// The pilot's ships as the world begins: all but the first one stand in the
/// store. A world without the port has only the first.
pub fn first(h: &Hangars, places: &Places) -> Vec<Option<Moored>> {
    let Some(frame) = places.get(&h.plan.place).map(|p| &p.frame) else {
        return Vec::new();
    };
    let one = |k: usize| {
        if k == h.vault.active {
            return None;
        }
        let o = &h.plan.private.own[k];
        let mut ship = Ship::new();
        ship.fuel_g = o.fuel_g.clamp(0, FUEL_TANK_G);
        stand(&mut ship, h, frame, h.pose(h.vault.own[k], 1.0));
        for (part, amount, cause) in &o.wear {
            if let Some(c) = ship.component_mut(part) {
                c.history.push(WearEvent {
                    cause: cause.clone(),
                    amount: *amount,
                    t: 0.0,
                    at: [0.0; 3],
                });
            }
        }
        let mut systems = Systems::default();
        for (to, from) in systems.hull.iter_mut().zip(&o.sectors) {
            *to = (*from).clamp(0, 100);
        }
        Some(Moored {
            ship,
            systems,
            hab: Hab::default(),
            guns: pirate::Guns::default(),
            laser: economy::Laser::default(),
        })
    };
    (0..h.vault.own.len()).map(one).collect()
}

/// A ship stands on its pallet: the pose of its hull in the storey.
fn stand(ship: &mut Ship, h: &Hangars, frame: &Frame, p: Pose) {
    ship.mode = Mode::Landed;
    ship.landed = LandedOn::Pad {
        place: h.plan.place.clone(),
        pad: h.plan.gates[0].pad.clone(),
        local: p.pos,
        local_q: p.q().0,
    };
    ship.pos = frame.to_system(p.pos);
    ship.q = (Quat::from_basis(frame.x, frame.y, frame.z).compose(p.q())).normalized();
    ship.vel = [0.0; 3];
}

impl World {
    /// What lies in the lockers of the ships that stand when a world begins.
    pub(crate) fn own_begin(&mut self) {
        for k in 0..self.moored.len() {
            if self.moored[k].is_none() {
                continue;
            }
            for (kind, loc) in hab::first_things() {
                let was = Box::new(loc);
                self.thing_make(&kind, Value::Null, TLoc::Own { ship: k, was });
            }
        }
    }

    /// The own ship `from` is put away with all that is in it, `to` lives.
    pub(super) fn own_swap(&mut self, from: usize, to: usize, frame: &Frame, pose: Pose) {
        let Some(new) = self.moored.get_mut(to).and_then(Option::take) else {
            return;
        };
        let old = Moored {
            ship: std::mem::replace(&mut self.ship, new.ship),
            systems: std::mem::replace(&mut self.systems, new.systems),
            hab: std::mem::replace(&mut self.hab, new.hab),
            guns: std::mem::replace(&mut self.guns, new.guns),
            laser: std::mem::replace(&mut self.laser, new.laser),
        };
        self.moored[from] = Some(old);
        // Every ship stands there with its cargo door shut.
        self.stern = super::super::stern::Stern::default();
        // A ship of the storey stands where its hull is now.
        if pose != Pose::default() {
            let (p, q) = (frame.to_system(pose.pos), pose.q());
            let fq = Quat::from_basis(frame.x, frame.y, frame.z);
            (self.ship.pos, self.ship.q) = (p, fq.compose(q).normalized());
        }
        for i in &mut self.econ.items {
            let was = std::mem::replace(&mut i.loc, Loc::Gone);
            i.loc = match was {
                Loc::Own { ship, was } if ship == to => *was,
                x @ (Loc::Cell { .. } | Loc::ShipStorage | Loc::Installed) => Loc::Own {
                    ship: from,
                    was: Box::new(x),
                },
                x => x,
            };
        }
        for t in &mut self.region.person.things {
            let was = std::mem::replace(&mut t.loc, TLoc::Gone);
            t.loc = match was {
                TLoc::Own { ship, was } if ship == to => *was,
                TLoc::Locker { place, id } if place == hab::SHIP => TLoc::Own {
                    ship: from,
                    was: Box::new(TLoc::Locker { place, id }),
                },
                x @ TLoc::Aboard { .. } => TLoc::Own {
                    ship: from,
                    was: Box::new(x),
                },
                x => x,
            };
        }
        self.qt.selected = None;
        self.near = near::Near::default();
        self.assist = None;
        self.atc.placed();
    }

    /// The debugger: the ship that lives stands in the own hangar at once.
    pub(crate) fn hangar_home(&mut self) -> bool {
        let Some(frame) = (self.places.get(&self.hangar.plan.place)).map(|p| p.frame.clone())
        else {
            return false;
        };
        if !self.hangar.on {
            return false;
        }
        self.hangar.placed_home();
        let pose = self.hangar.pose(PLAYER, 1.0);
        stand(&mut self.ship, &self.hangar, &frame, pose);
        true
    }

    /// Once in a second: is the pilot on foot by a ship that was left on a
    /// pad? Then that one lives, as soon as the other one stands still
    /// outside or in the store.
    pub(super) fn own_near(&mut self, ticked: bool) {
        if !ticked || self.hangar.tick % HZ != 0 || self.moored.is_empty() {
            return;
        }
        let person = &self.region.person;
        let Some(eyes) = (person.eyes).filter(|_| person.mode != 1 && !person.aboard) else {
            return;
        };
        let left = (self.moored.iter().enumerate())
            .filter(|(k, _)| self.hangar.hulls[self.hangar.vault.own[*k]].at == At::Away)
            .filter_map(|(k, m)| Some((dist(m.as_ref()?.ship.pos, eyes), k)))
            .min_by(|a, b| a.0.total_cmp(&b.0));
        let Some((d, k)) = left.filter(|x| x.0 < R_CLEAR) else {
            return;
        };
        if self.ship.mode != Mode::Landed || dist(self.ship.pos, eyes) < d + 5.0 {
            return;
        }
        let me = &self.hangar.hulls[PLAYER];
        let on_top = me.at == At::Pallet && self.hangar.gates[me.gate].stage == Stage::Keep;
        if d < R_WAKE && (me.at == At::Stow || (me.at == At::Away && !self.on_gate())) {
            let from = self.hangar.vault.active;
            self.hangar.exchange(k);
            let Some(frame) = (self.places.get(&self.hangar.plan.place)).map(|p| p.frame.clone())
            else {
                return;
            };
            self.own_swap(from, k, &frame, Pose::default());
            let own = &self.hangar.plan.private.own;
            let data = json!({"from": own[from].name, "to": own[k].name});
            self.fact("own_ship", data);
        } else if self.hangar.vault.order.is_none() && (me.at == At::Box || on_top) {
            self.hangar.vault.order = Some(Order {
                ship: self.hangar.vault.active,
                goal: Goal::Store,
                since: self.hangar.tick,
            });
        }
    }

    /// The player's ship stands on the pad of one of the gates.
    fn on_gate(&self) -> bool {
        match &self.ship.landed {
            LandedOn::Pad { place, pad, .. } => {
                *place == self.hangar.plan.place
                    && self.hangar.plan.gates.iter().any(|g| g.pad == *pad)
            }
            _ => false,
        }
    }

    /// The ship terminal within reach of a hand.
    fn own_post(&self, a: &Value) -> Res<String> {
        let p = self.actor_pos(a)?;
        let h = &self.hangar.plan;
        let at = (self.places.get(&h.place)).ok_or("здесь нет терминала кораблей")?;
        let e = at.frame.to_local(p);
        let near = (h.private.posts.iter())
            .map(|x| (dist(x.pos, e), x))
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .ok_or("здесь нет терминала кораблей")?;
        if near.0 > R_POST {
            return Err(format!(
                "далеко до терминала кораблей: {:.1} м, нужно {R_POST} м",
                near.0
            ));
        }
        Ok(near.1.id.clone())
    }

    /// Why the port cannot do this now, or none.
    fn own_refusal(&self, ship: usize, goal: Goal) -> Option<String> {
        let h = &self.hangar;
        let (v, own) = (&h.vault, &h.plan.private.own);
        let name = |k: usize| format!("«{}»", own[k].name);
        let lives = ship == v.active;
        let me = &h.hulls[PLAYER];
        let flies = self.ship.mode != Mode::Landed;
        if me.at == At::Away && (flies || self.region.person.aboard) {
            let what = if flies {
                "в полёте"
            } else {
                "снаружи, в нём человек"
            };
            return Some(format!("{} {what}", name(v.active)));
        }
        if h.hulls[v.own[ship]].at == At::Away {
            return Some(format!(
                "стоит снаружи: {}. Своим ходом: в А1 или А2",
                self.own_where(ship)
            ));
        }
        let top = me.at == At::Pallet && h.gates[me.gate].stage == Stage::Keep;
        match goal {
            Goal::Stand if lives && me.at == At::Box => Some("уже в личном ангаре".into()),
            Goal::Top if lives && top => Some("уже наверху".into()),
            Goal::Store if !lives || me.at == At::Stow => Some("уже в хранилище".into()),
            _ => None,
        }
    }

    /// Where an own ship is, in words.
    fn own_where(&self, k: usize) -> String {
        let h = &self.hangar;
        let hull = &h.hulls[h.vault.own[k]];
        let gate = || h.plan.gates[hull.gate].name.clone();
        match hull.at {
            At::Stow => format!("хранилище, место {}", h.box_name(hull.cell.unwrap_or(0))),
            At::Box if h.room_docked() => "личный ангар".into(),
            At::Box if h.room_on_top() => "на платформе, этаж боксов".into(),
            At::Box => "едет на платформе".into(),
            At::Wait => format!("у подъёмника {}", gate()),
            At::Roll => match hull.cell {
                Some(c) if h.is_berth(c).is_some() => "едет в хранилище".into(),
                Some(c) if c == h.stand() => "едет в личный ангар".into(),
                _ => format!("едет к подъёмнику {}", gate()),
            },
            At::Pallet => match h.gates[hull.gate].stage {
                Stage::Down => format!("спускается из {}", gate()),
                Stage::Up => format!("поднимается в {}", gate()),
                Stage::Swap => format!("внизу, подъёмник {}", gate()),
                _ => format!("наверху, ангар {}", gate()),
            },
            _ => {
                let ship = self.moored.get(k).and_then(Option::as_ref);
                let ship = ship.map_or(&self.ship, |m| &m.ship);
                match (&ship.landed, ship.mode) {
                    (LandedOn::Pad { place, pad, .. }, Mode::Landed) => {
                        self.places.get(place).map_or_else(String::new, |p| {
                            let pad = p.pads.iter().find(|x| x.id == *pad);
                            let pad = pad.map_or("", |x| x.name.as_str());
                            format!("{}, {pad}", p.name)
                        })
                    }
                    (_, Mode::Landed) => "на грунте".into(),
                    _ => "в полёте".into(),
                }
            }
        }
    }

    /// `hangar_order {ship, goal}`: a ship to the stand, to the deck or into
    /// the store.
    pub(super) fn own_order(&mut self, a: &Value) -> Res<Value> {
        let post = self.own_post(a)?;
        let k = a["ship"].as_u64().ok_or("нет ship")? as usize;
        let goal = (a["goal"].as_str())
            .and_then(Goal::parse)
            .ok_or("нет goal: stand, top или store")?;
        if k >= self.hangar.vault.own.len() {
            return Err("у вас нет такого судна".into());
        }
        if let Some(why) = self.own_refusal(k, goal) {
            return Err(why);
        }
        let h = &mut self.hangar;
        let wait = h.order_s(k, goal);
        let since = h.tick;
        h.vault.order = Some(Order {
            ship: k,
            goal,
            since,
        });
        if goal != Goal::Top {
            h.call = false;
        }
        let name = h.plan.private.own[k].name.clone();
        let to = match goal {
            Goal::Stand => "подаём в личный ангар",
            Goal::Top => "подаём наверх",
            Goal::Store => "убираем в хранилище",
        };
        let t = self.t;
        self.hangar.say(
            t,
            &format!("«{name}»: {to}"),
            &format!("примерно {}", clock(wait)),
            "ok",
        );
        self.fact(
            "own_order",
            json!({"ship": name, "goal": goal, "post": post}),
        );
        Ok(json!({"wait_s": wait.round(), "post": post}))
    }

    /// `hangar_stop`: the order is off; what rolls comes to its place.
    pub(super) fn own_stop(&mut self, a: &Value) -> Res<Value> {
        self.own_post(a)?;
        let h = &mut self.hangar;
        if h.vault.order.take().is_none() && !h.call {
            return Err("заказа нет".into());
        }
        if h.hulls[PLAYER].at == At::Box {
            h.call = false;
        }
        Ok(json!({}))
    }

    /// `hangar_room {to: top | dock}`: the room without a ship, or with whoever
    /// stands in it. From a ship terminal or from the panel in the room.
    pub(super) fn own_room(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let frame = (self.places.get(&self.hangar.plan.place))
            .map(|x| x.frame.clone())
            .ok_or("здесь нет ангаров")?;
        let env = Env {
            eyes: Some(frame.to_local(p)),
            ..Env::default()
        };
        let door = self.hangar.plan.private.room.landing;
        let at_door = env.eyes.is_some_and(|e| dist(e, door) < 4.0);
        if !at_door && !self.hangar.in_room(&env) {
            self.own_post(a)?;
        }
        let h = &mut self.hangar;
        let up = match a["to"].as_str() {
            Some("top") => true,
            Some("dock") => false,
            _ => return Err("нет to: top или dock".into()),
        };
        if h.vault.order.is_some() || h.call {
            return Err("платформа занята заказом: дождитесь его или отмените".into());
        }
        if up && h.room_on_top() || !up && h.room_docked() {
            return Err("платформа уже здесь".into());
        }
        let wait = if up {
            h.room_up_s() - h.plan.private.gate.s
        } else {
            h.room_down_s()
        };
        // On top it waits for whoever called it, then goes home by itself.
        h.room.hold = if up {
            h.tick + (wait as i64 + h.plan.private.room.stay_s) * HZ
        } else {
            0
        };
        Ok(json!({"wait_s": wait.round()}))
    }

    /// The pilot's ships for the terminal, a few times a second.
    pub fn own_json(&self) -> Value {
        let h = &self.hangar;
        if !h.on || self.moored.is_empty() {
            return json!({"ships": []});
        }
        let ships: Vec<Value> = (0..self.moored.len())
            .map(|k| self.own_ship_json(k))
            .collect();
        let v = &h.vault;
        let order = v.order.map(|o| {
            let s = h.order_s(o.ship, o.goal);
            json!({"ship": o.ship, "goal": o.goal, "for_s": (h.tick - o.since) / HZ, "wait_s": s.round()})
        });
        json!({
            "ships": ships, "active": v.active, "order": order, "why": v.why.or(h.room.why),
            "room": h.room_json(),
            "front": v.front.x, "back": v.back.x,
            "berths": (0..h.berths()).map(|b| h.cells[h.berth(b)].and_then(|i| {
                v.own.iter().position(|x| *x == i)
            })).collect::<Vec<_>>(),
        })
    }

    fn own_ship_json(&self, k: usize) -> Value {
        let h = &self.hangar;
        let plan = &h.plan.private.own[k];
        let away = self.moored[k].as_ref();
        let ship = away.map_or(&self.ship, |m| &m.ship);
        let systems = away.map_or(&self.systems, |m| &m.systems);
        let hab = away.map_or(&self.hab, |m| &m.hab);
        // Its cargo: in the cells when it lives, else packed under its number.
        let mine = |l: &Loc| -> Option<Loc> {
            match l {
                Loc::Own { ship, was } if *ship == k => Some((**was).clone()),
                x if away.is_none() => Some(x.clone()),
                _ => None,
            }
        };
        let (mut cargo, mut ore) = (Vec::new(), 0);
        for i in &self.econ.items {
            match mine(&i.loc) {
                Some(Loc::Cell { cell }) => {
                    cargo.push(json!({"cell": cell, "name": i.name, "g": i.mass_g}));
                }
                Some(Loc::ShipStorage) => ore += i.mass_g,
                _ => {}
            }
        }
        let parts: Vec<Value> = (ship.components.iter())
            .map(|c| json!({"key": c.key, "name": c.name, "health": if c.installed { c.health() } else { 0 },
                "cause": c.history.last().map(|x| x.cause.clone())}))
            .collect();
        let worst = systems.hull.iter().min().copied().unwrap_or(100);
        let mut care: Vec<String> = (ship.components.iter())
            .filter(|c| !c.installed || c.health() < 70)
            .map(|c| c.name.to_lowercase())
            .collect();
        if worst < 75 && !care.iter().any(|c| c == "корпус") {
            care.push("обшивка".into());
        }
        let fuel = ship.fuel_g as f64 / FUEL_TANK_G as f64;
        if fuel < 0.25 {
            care.push("топливо".into());
        }
        let hull = &h.hulls[h.vault.own[k]];
        let can = |goal: Goal| {
            let why = self.own_refusal(k, goal);
            let s = why.is_none().then(|| h.order_s(k, goal).round());
            json!({"why": why, "s": s})
        };
        json!({
            "name": plan.name, "note": plan.note, "hull": plan.hull, "accent": plan.accent,
            "active": away.is_none(), "at": hull.at, "where": self.own_where(k),
            "here": hull.at != At::Away, "berth": hull.cell.and_then(|c| h.is_berth(c)),
            "gate": h.plan.gates[hull.gate].name, "fuel": fuel, "fuel_kg": ship.fuel_g / 1000,
            "plating": systems.hull, "worst": worst, "power": ship.power_on,
            "water_l": hab.water_g / 1000, "cargo": cargo, "ore_kg": ore / 1000,
            "parts": parts, "care": care,
            "can": {"stand": can(Goal::Stand), "top": can(Goal::Top), "store": can(Goal::Store)},
        })
    }

    /// Where the pilot's ships are, for the frame: the number of ships and by
    /// ship its state (the number of [`At`]), whether it lives, the position
    /// in the system and the turn.
    pub fn own_poses(&self) -> Vec<f64> {
        let h = &self.hangar;
        let mut out = vec![self.moored.len() as f64];
        let Some(frame) = (self.places.get(&h.plan.place)).map(|p| &p.frame) else {
            return vec![0.0];
        };
        let fq = Quat::from_basis(frame.x, frame.y, frame.z);
        for (k, m) in self.moored.iter().enumerate() {
            let i = h.vault.own[k];
            let at = h.hulls[i].at;
            let (pos, q) = match m {
                None => (self.ship.pos, self.ship.q),
                Some(m) if at == At::Away => (m.ship.pos, m.ship.q),
                Some(_) => {
                    let p = h.pose(i, h.part());
                    (frame.to_system(p.pos), fq.compose(p.q()).normalized())
                }
            };
            out.extend([at as i32 as f64, f64::from(u8::from(m.is_none()))]);
            out.extend(pos);
            out.extend(q.0);
        }
        out
    }

    /// Ships of the pilot that were left outside are as hard as any other.
    pub(crate) fn collide_moored(&mut self) {
        let (half, low) = (
            super::super::flight::HULL_HALF,
            super::super::flight::HULL_SOLID_BOTTOM,
        );
        let mid = [0.0, (half[1] + low) * 0.5, 0.0];
        let ea = [half[0], (half[1] - low) * 0.5, half[2]];
        for k in 0..self.moored.len() {
            let Some(m) = &self.moored[k] else {
                continue;
            };
            let out = self.hangar.hulls[self.hangar.vault.own[k]].at == At::Away;
            if !out || dist(m.ship.pos, self.ship.pos) > 26.0 {
                continue;
            }
            let (p, q) = (m.ship.to_system(mid), m.ship.q);
            let axis = |v: V3| q.unrotate(self.ship.q.rotate(v));
            let ua = [
                axis([1.0, 0.0, 0.0]),
                axis([0.0, 1.0, 0.0]),
                axis([0.0, 0.0, 1.0]),
            ];
            let at = q.unrotate(super::super::math::sub(self.ship.to_system(mid), p));
            let Some((n, depth)) = super::super::flight::obb_aabb(at, ua, ea, [0.0; 3], ea) else {
                continue;
            };
            let hard = len(self.ship.vel);
            self.bounce(q.rotate(n), depth, false);
            if hard > 1.0 && self.t - self.hangar.said.t > 3.0 {
                let name = self.hangar.plan.private.own[k].name.clone();
                let t = self.t;
                self.hangar.say(
                    t,
                    &format!("Площадка занята: «{name}»"),
                    "здесь стоит ваше судно",
                    "warn",
                );
            }
        }
    }
}
