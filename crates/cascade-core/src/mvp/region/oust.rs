//! A driver put out of his cab (ADR 0109). `vehicle_oust {car, armed?}` at the
//! driver's door of a vehicle that stands: with a weapon in the hand he obeys at
//! once and it is a threat, with bare hands he is pulled out and it is an
//! assault. He steps aside, says what he thinks of it, and he is a witness like
//! everybody else: he reports, can be paid to keep quiet or frightened
//! (law.rs). Taking the wheel after that is the theft it always was.
//!
//! Soldiers, raiders and guards do not get out: they have weapons too. The
//! vehicle stays in the world with its load: a truck of the network is missed
//! by it, and comes back to its owner when nobody has looked at it for long.
use super::super::World;
use super::super::economy::{Loc, Res};
use super::super::math::{V3, dist, mad, scale};
use super::aid::{Man, walk};
use super::law::Witness;
use serde::Serialize;
use serde_json::{Value, json};

/// Reach to the door, metres, and the speed at which one still can, m/s.
const REACH: f64 = 2.6;
const SLOW: f64 = 1.0;
/// Farther than this from the player he may leave the world, metres.
const UNSEEN: f64 = 320.0;

/// A driver on his feet beside the road.
#[derive(Clone, Debug, Default, Serialize)]
pub struct Ousted {
    pub id: String,
    pub car: String,
    pub name: String,
    pub org: String,
    #[serde(skip)]
    pub man: Man,
    #[serde(skip)]
    pub t: f64,
    /// He was put out with a weapon before his eyes.
    pub armed: bool,
    #[serde(skip)]
    said: usize,
}

#[derive(Clone, Debug, Default)]
pub struct Oust {
    pub men: Vec<Ousted>,
    n: u64,
}

impl World {
    /// Why nobody gets the driver out of this vehicle; `Ok`: who he is.
    fn oust_who(&self, i: usize) -> Res<String> {
        let c = &self.region.fleet.cars[i];
        if c.wreck || c.hidden {
            return Err("в ней никого".into());
        }
        if self.region.fleet.player.is_some_and(|p| p.0 == i) {
            return Err("за рулём вы сами".into());
        }
        if self.calls_out(&c.id) || !self.fleet_minded(i) {
            return Err("за рулём никого".into());
        }
        let groups = &self.region.squads.groups;
        let crew = groups.iter().any(|g| g.car == Some(i) && g.alive() > 0);
        let guards = matches!(c.owner.as_str(), "garrison" | "raiders" | "prison");
        if crew || guards || self.region.law.patrol.cars.contains(&i) {
            return Err("за рулём вооружённый: он не выйдет".into());
        }
        if self.region.squads.convoy.trucks.contains(&i)
            && !self.region.squads.convoy.phase.is_empty()
        {
            return Err("водитель колонны заперся: рядом охрана".into());
        }
        if c.id == self.region.aid.data.call.car {
            return Err("ремонтник заперся изнутри".into());
        }
        Ok(format!("Водитель, «{}»", c.name))
    }

    /// `vehicle_oust {car, armed?}`.
    pub(crate) fn oust_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        (kind == "vehicle_oust").then(|| self.a_oust(a))
    }

    fn a_oust(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        if self.region.fleet.player.is_some() {
            return Err("сначала выйдите сами".into());
        }
        let car = a["car"].as_str().ok_or("нет car")?;
        let i = self.fleet_index(car).ok_or("нет такой машины")?;
        let d = self.fleet_def(i).cloned().ok_or("нет такой машины")?;
        let e = d.seats.first().ok_or("нет такого места")?.exit;
        let door = self.region.fleet.cars[i].to_system([e[0], e[1] + 1.2, e[2]]);
        let far = dist(door, p);
        if far > REACH {
            return Err(format!("далеко до двери: {far:.1} м"));
        }
        if self.region.fleet.cars[i].speed().abs() > SLOW {
            return Err("машина едет".into());
        }
        let name = self.oust_who(i)?;
        let armed = a["armed"].as_bool() == Some(true);
        let owner = self.region.fleet.cars[i].owner.clone();
        let org = self.org_of_owner(&owner);
        // He is seen by the others before he is out, and sees it himself after.
        let at = self.region.fleet.cars[i].pos;
        self.region.oust.n += 1;
        let id = format!("out:{}", self.region.oust.n);
        let mut man = Man {
            at: walk::door(self, i),
            act: "walk".into(),
            hp: 60,
            ..Man::default()
        };
        // Off the road: round the vehicle to the side where the shoulder is.
        let c = &self.region.fleet.cars[i];
        let aside = [d.wid * 0.5 + 2.6, 0.0, d.len * 0.5 - 0.5];
        let to = self.region.geo.xz(c.to_system(aside));
        man.path = walk::round(self, man.at, to);
        walk::feet(self, &mut man);
        self.region.oust.men.push(Ousted {
            id: id.clone(),
            car: car.into(),
            name: name.clone(),
            org: org.clone(),
            man,
            t: self.t,
            armed,
            said: 0,
        });
        self.oust_free(i);
        self.fact(
            "driver_ousted",
            json!({"id": id, "car": car, "armed": armed}),
        );
        let (kind, how) = if armed {
            ("threat", "выгнал водителя под оружием")
        } else {
            ("assault", "вытащил водителя из кабины")
        };
        self.law_crime(kind, &org, at, how);
        Ok(json!({"car": car, "id": id, "name": name}))
    }

    /// Nobody drives it now: its line, its place in the network and the dock.
    fn oust_free(&mut self, i: usize) {
        let id = self.region.fleet.cars[i].id.clone();
        let c = &mut self.region.fleet.cars[i];
        c.go = None;
        c.seats[0].clear();
        c.locked = false;
        let load = std::mem::take(&mut c.load);
        c.load = vec![None; load.len()];
        // What it carried stays on it, a crate in every cell, and still belongs
        // to the network.
        let goods: Vec<(usize, usize)> = (load.iter().enumerate())
            .filter_map(|(cell, g)| {
                let g = g.as_ref()?;
                let k = self.region.net.goods.iter().position(|x| x == g)?;
                Some((cell, k))
            })
            .collect();
        self.net_truck_taken(&id);
        self.guest_drop(i);
        let owner = format!("n:{}", self.region.net.nodes[self.region.net.hub].id);
        for (cell, g) in goods {
            let loc = Loc::Car {
                car: id.clone(),
                cell,
            };
            self.trade_crate(g, &owner, None, loc);
        }
    }

    pub(crate) fn oust_tick(&mut self, dt: f64) {
        let eyes = self.region.person.eyes;
        for k in 0..self.region.oust.men.len() {
            let mut o = std::mem::take(&mut self.region.oust.men[k]);
            if o.man.act != "down" {
                let done = walk::go(self, &mut o.man, 2.2 * dt);
                o.man.act = if done { "stand" } else { "walk" }.into();
                if done && let Some(e) = eyes.filter(|e| dist(*e, o.man.pos) < 30.0) {
                    let to = self.region.geo.xz(e);
                    o.man.yaw = (o.man.at[0] - to[0]).atan2(o.man.at[1] - to[1]);
                }
                self.oust_says(&mut o);
            }
            self.region.oust.men[k] = o;
        }
        let far = |p: V3| eyes.is_none_or(|e| dist(e, p) > UNSEEN);
        let gone = |o: &Ousted| far(o.man.pos);
        self.region.oust.men.retain(|o| !gone(o));
    }

    fn oust_says(&mut self, o: &mut Ousted) {
        let words = if o.armed {
            [
                "Тихо, тихо! Выхожу. Только не стреляйте.",
                "Забирайте. Но я всё видел.",
            ]
        } else {
            [
                "Эй! Руки убрал! Это моя машина!",
                "Сейчас патруль вызову, далеко не уедешь.",
            ]
        };
        let after = [0.4, 6.0];
        if o.said < 2 && self.t - o.t > after[o.said] {
            let near = self
                .region
                .person
                .eyes
                .is_some_and(|e| dist(e, o.man.pos) < 40.0);
            if near {
                self.message_voice("Водитель", words[o.said], "");
            }
            o.said += 1;
        }
    }

    /// Those on foot by the road who see what is done (law.rs, `law_eyes`).
    pub(crate) fn oust_eyes(&self) -> Vec<Witness> {
        let men = self.region.oust.men.iter();
        men.filter(|o| o.man.act != "down")
            .map(|o| {
                let f = self.region.geo.axes(o.man.at[0], o.man.at[1]);
                Witness {
                    id: o.id.clone(),
                    kind: "npc".into(),
                    name: o.name.clone(),
                    pos: mad(o.man.pos, f.1, 1.62),
                    look: mad(scale(f.0, -o.man.yaw.sin()), f.2, -o.man.yaw.cos()),
                    state: "look".into(),
                    ..Witness::default()
                }
            })
            .collect()
    }

    pub(crate) fn oust_ray(&self, o: V3, d: V3, max: f64) -> Option<(f64, String)> {
        let men = self.region.oust.men.iter();
        men.filter(|x| x.man.act != "down")
            .filter_map(|x| {
                let up = self.region.geo.axes(x.man.at[0], x.man.at[1]).1;
                let t = super::squads::ray_man(o, d, x.man.pos, up, 1.8, 0.32, max)?;
                Some((t, x.id.clone()))
            })
            .min_by(|a, b| a.0.total_cmp(&b.0))
    }

    pub(crate) fn oust_hit(&mut self, target: &str, dmg: i64, at: V3, by: &str) {
        let men = &mut self.region.oust.men;
        let Some(o) = men
            .iter_mut()
            .find(|o| o.id == target && o.man.act != "down")
        else {
            return;
        };
        o.man.hp -= dmg;
        let down = o.man.hp <= 0;
        if down {
            o.man.act = "down".into();
            o.man.path.clear();
        }
        let (org, pos, yaw) = (o.org.clone(), o.man.pos, o.man.yaw);
        self.fact(
            "driver_hit",
            json!({"call": target, "damage": dmg, "down": down, "by": by}),
        );
        if by == "player" {
            let kind = if down { "murder" } else { "wound" };
            self.law_crime(kind, &org, at, "нападение на водителя");
        }
        if down {
            self.folk_fallen(target, "Водитель", "hand", pos, yaw);
        }
    }

    pub(crate) fn oust_lies(&self, target: &str) -> bool {
        let mut men = self.region.oust.men.iter();
        men.any(|o| o.id == target && o.man.act == "down")
    }

    /// The men as the page draws them, with those of the calls (calls.rs).
    pub(crate) fn oust_men(&self) -> Vec<Value> {
        let men = self.region.oust.men.iter();
        men.map(|o| {
            json!({"id": o.id, "car": o.car, "pos": o.man.pos, "yaw": o.man.yaw, "act": o.man.act,
                   "status": "out", "pay": 0, "gone": true})
        })
        .collect()
    }
}

#[cfg(test)]
mod tests;
