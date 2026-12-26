//! The garrison's patrols: an armoured car with four people goes round the
//! nodes, stands a while at each gate, greets who stands by the road, and
//! leaves its round when a raid is called.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::dist;
use super::{Phase, SquadOrder, d2, round1};
use serde_json::{Value, json};

/// A patrol stands so far before a gate, and its middle so far outside the
/// edge of the road, metres.
const BEFORE: f64 = 16.0;
const OUTSIDE: f64 = 1.7;
/// Over so many metres it leaves the lane for the shoulder.
const DRIFT: f64 = 26.0;

/// A patrol and its round.
#[derive(Clone, Debug, Default)]
pub struct Patrol {
    pub id: String,
    pub name: String,
    pub group: String,
    /// The node it goes to, a number in its round.
    pub to: usize,
    /// `off`, `drive`, `stop`, `call`.
    pub phase: String,
    pub until: f64,
    pub greeted: f64,
}

impl World {
    pub(super) fn patrols_tick(&mut self, _dt: f64) {
        // They drive whether anybody looks or not, as the trucks do.
        if !self.region.net.placed {
            return;
        }
        self.patrols_make();
        for k in 0..self.region.squads.patrols.len() {
            let mut p = self.region.squads.patrols[k].clone();
            self.patrol_step(k, &mut p);
            self.region.squads.patrols[k] = p;
        }
    }

    /// The patrols of the data, not on the road yet.
    fn patrols_make(&mut self) {
        let t = self.t;
        if self.region.squads.patrols.is_empty() {
            let list = self
                .region
                .squads
                .cfg
                .patrols
                .iter()
                .enumerate()
                .map(|(k, d)| Patrol {
                    id: d.id.clone(),
                    name: d.name.clone(),
                    phase: "off".into(),
                    until: t + 6.0 + 9.0 * k as f64,
                    ..Patrol::default()
                })
                .collect();
            self.region.squads.patrols = list;
        }
    }

    fn patrol_gate(&self, k: usize, to: usize) -> Option<[f64; 2]> {
        let d = &self.region.squads.cfg.patrols[k];
        let id = d.nodes.get(to % d.nodes.len().max(1))?;
        Some(self.region.data.node(id)?.gate)
    }

    /// A point of the road just before a gate: here a patrol comes into the
    /// world when nobody looks.
    fn patrol_post(&self, k: usize, to: usize) -> Option<[f64; 2]> {
        let g = self.patrol_gate(k, to)?;
        let (r, s, _) = self.region.roads.nearest(g[0], g[1])?;
        let road = &self.region.roads.list[r];
        let s = if s < road.len * 0.5 {
            s + BEFORE
        } else {
            s - BEFORE
        };
        let p = road.pose(s);
        Some([p.x, p.z])
    }

    /// The way to a gate of the round. It ends before the gate on the
    /// shoulder: who drives in, and who waits there for a dock, has the lane.
    fn patrol_way(&self, from: [f64; 2], k: usize, to: usize) -> Option<Vec<[f64; 2]>> {
        let gate = self.patrol_gate(k, to)?;
        let mut way = self.squad_way(from, gate);
        let mut left = BEFORE;
        while way.len() > 3 && left > 0.0 {
            let p = way.pop()?;
            left -= d2(p, way[way.len() - 1]);
        }
        let last = *way.last()?;
        let (r, _, _) = self.region.roads.nearest(last[0], last[1])?;
        let side = self.region.roads.list[r].width * 0.25 + OUTSIDE;
        let lane = way.clone();
        let mut back = 0.0;
        for i in (1..lane.len()).rev() {
            let (a, b) = (lane[i - 1], lane[i]);
            let l = d2(a, b).max(1e-6);
            let t = (1.0 - back / DRIFT).clamp(0.0, 1.0);
            let off = side * t * t * (3.0 - 2.0 * t) / l;
            way[i] = [b[0] - (b[1] - a[1]) * off, b[1] + (b[0] - a[0]) * off];
            back += l;
        }
        Some(way)
    }

    fn patrol_step(&mut self, k: usize, p: &mut Patrol) {
        let t = self.t;
        let def = self.region.squads.cfg.patrols[k].clone();
        let alive = self
            .region
            .squads
            .group(&p.group)
            .map_or(0, |g| self.region.squads.groups[g].alive());
        if p.phase != "off" && alive == 0 {
            // Beaten: another one leaves the garrison later.
            p.phase = "off".into();
            p.until = t + 480.0;
            p.group.clear();
            return;
        }
        match p.phase.as_str() {
            "off" => {
                if t < p.until {
                    return;
                }
                // Out of sight, on the way to its first node.
                let Some(from) = self.patrol_post(k, p.to) else {
                    return;
                };
                let at = self.squad_ground(from);
                if self.squad_far_from_player(at) < 420.0 {
                    p.to = (p.to + 1) % def.nodes.len().max(1);
                    p.until = t + 4.0;
                    return;
                }
                let next = (p.to + 1) % def.nodes.len().max(1);
                let Some(way) = self.patrol_way(from, k, next) else {
                    return;
                };
                let yaw = way
                    .iter()
                    .find(|q| d2(**q, from) > 12.0)
                    .map_or(0.0, |q| super::yaw_to(from, *q));
                let id = self.squad_spawn("garrison", "apc", 4, from, yaw, false);
                if let Some(g) = self.region.squads.group(&id) {
                    self.region.squads.groups[g].what = "patrol".into();
                    if let Some(i) = self.region.squads.groups[g].car {
                        self.region.fleet.cars[i].name = def.name.clone();
                    }
                }
                p.group = id;
                p.to = next;
                p.phase = "drive".into();
                self.squad_order(&p.group.clone(), SquadOrder::Go(way, def.v));
            }
            "drive" => {
                self.patrol_greet(p);
                let Some(i) = self.patrol_car(p) else { return };
                let Some(g) = self.region.squads.group(&p.group) else {
                    return;
                };
                let g = &self.region.squads.groups[g];
                if g.state == "calm" && g.sent && self.region.fleet.cars[i].go.is_none() {
                    p.phase = "stop".into();
                    p.until = t + def.stop_s;
                }
            }
            "stop" => {
                self.patrol_greet(p);
                if t >= p.until {
                    let next = (p.to + 1) % def.nodes.len().max(1);
                    if let Some(i) = self.patrol_car(p)
                        && let Some(way) = self.patrol_way(self.fleet_at(i).0, k, next)
                    {
                        self.squad_order(&p.group.clone(), SquadOrder::Go(way, def.v));
                    }
                    p.to = next;
                    p.phase = "drive".into();
                }
            }
            "call" if t > p.until => {
                let id = p.group.clone();
                self.patrol_free(&id);
                p.phase = "stop".into();
                p.until = t + 20.0;
            }
            _ => {}
        }
    }

    fn patrol_car(&self, p: &Patrol) -> Option<usize> {
        let g = self.region.squads.group(&p.group)?;
        self.region.squads.groups[g].car
    }

    /// A short horn and a word to the one who stands by the road.
    fn patrol_greet(&mut self, p: &mut Patrol) {
        let t = self.t;
        if t < p.greeted {
            return;
        }
        let (Some(i), Some(e)) = (self.patrol_car(p), self.squad_player()) else {
            return;
        };
        let c = &self.region.fleet.cars[i];
        if dist(c.pos, e) > 24.0 {
            return;
        }
        p.greeted = t + 240.0;
        let id = c.id.clone();
        if self.law_meets(i) {
            return;
        }
        self.region.fleet.cars[i].horn_until = t + 0.32;
        let who = p.name.clone();
        let line = if self.law_rep_of("garrison") <= -100 {
            "Мы вас помним. Держите руки на виду."
        } else {
            "Доброй смены. На дорогах неспокойно, у камней не задерживайтесь."
        };
        self.fact("patrol_greet", json!({"car": id, "who": who}));
        self.message(&who, line, "");
    }

    /// The nearest free patrol leaves for a district point: its group.
    pub(super) fn patrol_call(&mut self, to: [f64; 2], v: f64) -> Option<String> {
        let t = self.t;
        let best = self
            .region
            .squads
            .patrols
            .iter()
            .enumerate()
            .filter(|(_, p)| matches!(p.phase.as_str(), "drive" | "stop"))
            .filter_map(|(k, p)| Some((d2(self.fleet_at(self.patrol_car(p)?).0, to), k)))
            .min_by(|a, b| a.0.total_cmp(&b.0));
        let (far, k) = best?;
        if far > 4200.0 {
            return None;
        }
        let id = self.region.squads.patrols[k].group.clone();
        let p = &mut self.region.squads.patrols[k];
        p.phase = "call".into();
        p.until = t + 420.0;
        if let Some(i) = self.patrol_car(&self.region.squads.patrols[k].clone()) {
            self.region.fleet.cars[i].siren = true;
        }
        self.squad_go_to(&id, to, v);
        let name = self.region.squads.patrols[k].name.clone();
        self.fact(
            "patrol_call",
            json!({"group": id, "name": name, "far": far.round()}),
        );
        Some(id)
    }

    /// The call is over: back to the round when everybody sits.
    pub(super) fn patrol_free(&mut self, id: &str) {
        let t = self.t;
        for p in self.region.squads.patrols.iter_mut() {
            if p.group == id && p.phase == "call" {
                p.phase = "stop".into();
                p.until = t + 25.0;
            }
        }
        if let Some(k) = self.region.squads.group(id)
            && let Some(i) = self.region.squads.groups[k].car
        {
            self.region.fleet.cars[i].siren = false;
        }
        self.squad_order(id, SquadOrder::Hold);
    }

    /// `squad_disarm {group, n}`: take the gun of somebody who gave up.
    pub(super) fn a_squad_disarm(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["group"].as_str().ok_or("нет group")?.to_string();
        let n = a["n"].as_u64().unwrap_or(0) as usize;
        let k = self.region.squads.group(&id).ok_or("никого нет")?;
        let m = self.region.squads.groups[k]
            .men
            .get(n)
            .ok_or("никого нет")?;
        if m.phase != Phase::GiveUp {
            return Err("он ещё не сдался".into());
        }
        if m.disarmed {
            return Err("он уже без оружия".into());
        }
        let far = dist(m.pos, p);
        if far > 2.8 {
            return Err(format!("далеко: {far:.1} м"));
        }
        let name = m.name.clone();
        let side = self.region.squads.groups[k].side;
        // He stays where he kneels: the patrol picks him up when nobody looks.
        self.squad_drop(k, n);
        self.fact("squad_disarm", json!({"group": id, "n": n, "name": name}));
        if side == super::Side::Rust {
            self.law_rep("garrison", 12, "сдан живым");
            let _ = self.pay("n:garrison", "player", 20, "сдан живым");
            self.message(
                "Кордон",
                &format!("{name}: заберём с дороги сами. Живой стоит двадцать кредитов."),
                "",
            );
        }
        Ok(json!({"name": name}))
    }

    pub(super) fn patrols_json(&self) -> Value {
        let list: Vec<Value> = self
            .region
            .squads
            .patrols
            .iter()
            .filter_map(|p| {
                let i = self.patrol_car(p)?;
                let (xz, _) = self.fleet_at(i);
                Some(
                    json!({"id": p.id, "name": p.name, "group": p.group, "phase": p.phase,
                    "car": self.region.fleet.cars[i].id, "x": round1(xz[0]), "z": round1(xz[1])}),
                )
            })
            .collect();
        json!(list)
    }

    /// The debugger: a patrol that comes to the player along his road.
    pub(super) fn patrol_near(&mut self, road: &str, at: f64) -> Option<[f64; 2]> {
        self.region.squads.patrols.clear();
        self.patrols_make();
        let i = self.region.roads.index(road)?;
        let r = &self.region.roads.list[i];
        let (from, to) = (r.pose(at - 230.0), r.pose(at));
        let end = r.b.clone();
        let k = self
            .region
            .squads
            .cfg
            .patrols
            .iter()
            .position(|p| p.nodes.contains(&end))
            .unwrap_or(0);
        let next = self.region.squads.cfg.patrols[k]
            .nodes
            .iter()
            .position(|n| *n == end)
            .unwrap_or(0);
        let id = self.squad_spawn("garrison", "apc", 4, [from.x, from.z], from.yaw, false);
        if let Some(g) = self.region.squads.group(&id) {
            self.region.squads.groups[g].what = "patrol".into();
        }
        let def = self.region.squads.cfg.patrols[k].clone();
        let way = self.patrol_way([from.x, from.z], k, next)?;
        self.squad_order(&id, SquadOrder::Go(way, def.v));
        let p = &mut self.region.squads.patrols[k];
        p.group = id;
        p.to = next;
        p.phase = "drive".into();
        Some([to.x, to.z])
    }
}
