//! Raids on the supply roads: raiders lie at a dangerous place, stop a truck
//! and carry its crates away; a patrol is called and comes in time or not.
//!
//! Every raid is made of the same people and vehicles near and far. Within a
//! kilometre and a half of the player they fight in full (`ai.rs`); farther
//! away the fight is counted: a throw of the dice every few seconds takes one
//! of them, by how many stand on each side. The outcome is real either way: a
//! crate that was carried off does not arrive, and the price at the end of
//! the road feels it.
use super::super::super::World;
use super::super::super::math::{V3, dist};
use super::super::roads::{Leg, Route};
use super::convoy::WHEEL;
use super::{Phase, SiteDef, SquadOrder, d2, round1};
use serde_json::{Value, json};

/// A raid, from the first dust on the horizon to the empty road.
#[derive(Clone, Debug, Default)]
pub struct Raid {
    pub id: u32,
    pub site: SiteDef,
    pub at: [f64; 2],
    /// `warn`, `fight`, `rob`, `leave`, `over`.
    pub phase: String,
    pub born: f64,
    pub since: f64,
    pub until: f64,
    /// The truck: its fleet number and its id in the network ("" our own).
    pub truck: usize,
    pub net: String,
    pub to: String,
    pub foes: Vec<String>,
    /// The groups that came to help.
    pub help: Vec<String>,
    pub called: bool,
    pub turn: f64,
    pub taken: i64,
    pub loot_t: f64,
    /// `saved`, `robbed`, `lost`.
    pub outcome: String,
    pub text: String,
    /// The player's hits when it began: did he take part?
    pub hits: u64,
    pub fixed: bool,
    /// The crates on the truck when it began.
    pub had: i64,
}

/// A truck on a road that raiders may stop.
pub(super) struct Prey {
    pub car: usize,
    pub net: String,
    pub road: String,
    pub s: f64,
    pub to: String,
    pub units: i64,
}

impl World {
    /// The trucks that are on the roads now. The network's own trucks come
    /// from the part `net`; ours fill the gap when none is near a place.
    pub(super) fn raid_prey(&self) -> Vec<Prey> {
        self.net_trucks()
            .into_iter()
            .filter(|t| !t.road.is_empty() && t.units > 0)
            .filter(|t| self.squad_drives(t.idx))
            .map(|t| Prey {
                car: t.idx,
                net: t.id,
                road: t.road,
                s: t.s,
                to: t.to,
                units: t.units,
            })
            .collect()
    }

    /// Metres that a truck still has to a place on its road; `None`: it
    /// drives the other way.
    pub(super) fn raid_ahead(&self, p: &Prey, at: f64) -> Option<f64> {
        let road = self.squad_on_road(&p.road, p.s, 0.0)?;
        let on = (self.fleet_at(p.car).1 - road[2]).cos() > 0.0;
        let gap = if on { at - p.s } else { p.s - at };
        (gap > 0.0).then_some(gap)
    }

    /// Stand (true) or go on, whoever runs the truck.
    fn raid_hold(&mut self, r: &Raid, on: bool) {
        if r.net.is_empty() {
            self.fleet_halt(r.truck, on);
        } else {
            self.net_truck_stop(&r.net, on);
        }
    }

    /// What the raiders took out of a truck of the network is gone from its
    /// load too: (good, crates) that go to their store.
    fn raid_net_load(&mut self, id: &str, car: usize) -> Vec<String> {
        let left = self.region.fleet.cars[car].load.clone();
        let net = &mut self.region.net;
        let Some(k) = net.trucks.iter().position(|t| t.id == id) else {
            return Vec::new();
        };
        let mut gone = Vec::new();
        for (cell, now) in net.trucks[k].load.iter_mut().zip(left) {
            if now.is_none()
                && let Some(g) = cell.take()
            {
                net.ledger.lost[g] += super::super::net::U;
                gone.push(net.goods[g].clone());
            }
        }
        gone
    }

    pub(super) fn raids_tick(&mut self, _dt: f64) {
        let t = self.t;
        let mut list = std::mem::take(&mut self.region.squads.raids);
        for r in list.iter_mut() {
            self.raid_step(r);
        }
        list.retain(|r| !(r.phase == "over" && t > r.until));
        list.append(&mut self.region.squads.raids);
        self.region.squads.raids = list;
        // The next one: never two at once, never during the story's convoy.
        let busy = !self.region.squads.raids.is_empty()
            || !matches!(self.region.squads.convoy.phase.as_str(), "" | "home")
            || self.region.person.eyes.is_none();
        if t < self.region.squads.raid_next || busy {
            return;
        }
        let every = self.region.squads.cfg.raids.every_s;
        self.region.squads.raid_next = t + self.squad_between(every);
        self.raid_begin();
    }

    /// Choose a place that has rested and a truck for it.
    fn raid_begin(&mut self) {
        let t = self.t;
        let cfg = self.region.squads.cfg.raids.clone();
        let mut open: Vec<SiteDef> = self
            .region
            .squads
            .sites
            .iter()
            .filter(|s| cfg.roads.contains(&s.def.id))
            .filter(|s| {
                self.region
                    .squads
                    .site_rest
                    .get(&s.def.id)
                    .is_none_or(|v| *v <= t)
            })
            .filter(|s| self.squad_far_from_player(s.frame.origin) > 260.0)
            .map(|s| s.def.clone())
            .collect();
        if open.is_empty() {
            return;
        }
        let k = (self.squad_roll() * open.len() as f64) as usize;
        let site = open.swap_remove(k.min(open.len() - 1));
        self.raid_make(&site, 620.0);
    }

    /// A raid at a place: `before`: the truck is so many metres before it.
    pub(super) fn raid_make(&mut self, site: &SiteDef, before: f64) -> bool {
        let t = self.t;
        let cfg = self.region.squads.cfg.raids.clone();
        let Some(road) = self.region.roads.index(&site.road) else {
            return false;
        };
        // A truck of the network that comes to the place, or our own one.
        let found = self
            .raid_prey()
            .into_iter()
            .filter(|p| p.road == site.road)
            .find(|p| {
                self.raid_ahead(p, site.at)
                    .is_some_and(|g| (before.min(150.0)..1300.0).contains(&g))
            });
        let (truck, net, to, had) = match found {
            Some(p) => (p.car, p.net, p.to, p.units),
            None => {
                let l = &self.region.roads.list[road];
                let (len, a, to) = (l.len, l.a.clone(), l.b.clone());
                let from = (site.at - before).max(20.0);
                let r = Route {
                    legs: vec![Leg {
                        road,
                        from,
                        to: len,
                    }],
                    len: len - from,
                };
                let p = self.region.roads.along(&r, 0.0, l.width * 0.25);
                let i = self.fleet_spawn("truck", "cargo", "pereval", p.x, p.z, p.yaw);
                let lane = self.fleet_lane(&r);
                // What the end of this road waits for, out of the start's stock.
                let good = self.raid_good(&to);
                let c = &mut self.region.fleet.cars[i];
                c.engine = true;
                c.locked = true;
                c.name = "Вол".into();
                if let Some(s) = c.seats.first_mut() {
                    *s = "водитель".into();
                }
                for x in c.load.iter_mut() {
                    *x = Some(good.clone());
                }
                let n = c.load.len() as f64;
                let _ = self.net_take(&a, &good, n, "грузовик ушёл");
                self.fleet_go(i, &lane, 15.0);
                let had = self.region.fleet.cars[i].load.len() as i64;
                (i, String::new(), to, had)
            }
        };
        let foes = self.squad_ambush(site, 3, 1);
        let at = self.squad_site_at(site);
        self.region.squads.next += 1;
        let id = self.region.squads.next;
        let hits = self.region.squads.hits;
        self.region
            .squads
            .site_rest
            .insert(site.id.clone(), t + cfg.rest_s);
        let text = format!("{}: замечены «Ржавые»", site.name);
        self.region.squads.raids.push(Raid {
            id,
            site: site.clone(),
            at,
            phase: "warn".into(),
            born: t,
            since: t,
            until: t + cfg.warn_s + cfg.fight_s,
            truck,
            net,
            to,
            had,
            foes,
            text,
            hits,
            loot_t: 0.0,
            ..Raid::default()
        });
        self.fact(
            "raid",
            json!({"id": id, "road": site.road, "site": site.id, "x": at[0], "z": at[1], "phase": "warn"}),
        );
        self.message(
            "Кордон",
            &format!(
                "«{}»: видели багги «Ржавых». Грузовик уже в пути, патруль поднят.",
                site.name
            ),
            "",
        );
        true
    }

    /// The good that the end of a road uses.
    fn raid_good(&self, to: &str) -> String {
        let uses = self
            .region
            .data
            .node(to)
            .map(|n| n.uses.keys().cloned().collect::<Vec<_>>())
            .unwrap_or_default();
        uses.first().cloned().unwrap_or_else(|| "metal".into())
    }

    fn raid_phase(&mut self, r: &mut Raid, to: &str) {
        r.phase = to.into();
        r.since = self.t;
        self.fact(
            "raid",
            json!({"id": r.id, "road": r.site.road, "site": r.site.id, "x": r.at[0], "z": r.at[1],
                "phase": to, "outcome": r.outcome}),
        );
    }

    /// How many of these groups can still fight.
    fn raid_up(&self, ids: &[String]) -> usize {
        ids.iter()
            .filter_map(|id| self.region.squads.group(id))
            .map(|k| self.region.squads.groups[k].alive())
            .sum()
    }

    fn raid_step(&mut self, r: &mut Raid) {
        let t = self.t;
        let cfg = self.region.squads.cfg.raids.clone();
        let truck = self.region.fleet.cars[r.truck].clone();
        let (xz, _) = self.fleet_at(r.truck);
        let far = self.squad_far_from_player(truck.pos) > cfg.near;
        match r.phase.as_str() {
            "warn" => {
                let gap = d2(xz, r.at);
                let woken = self.raid_woken(r);
                if gap < 46.0 || woken {
                    let at = truck.pos;
                    self.squad_blow_wheel(r.truck);
                    self.raid_hold(r, true);
                    self.squad_wake(&r.foes, woken, at);
                    r.text = format!("{}: нападение на грузовик", r.site.name);
                    r.until = t + cfg.fight_s;
                    r.turn = t + cfg.turn_s;
                    r.loot_t = t + 16.0;
                    self.region.squads.prey = vec![];
                    self.raid_call(r);
                    self.raid_phase(r, "fight");
                } else if t - r.born > 200.0 {
                    // It never came: the raiders give up waiting.
                    r.outcome = "saved".into();
                    self.raid_leave(r);
                }
            }
            "fight" => {
                self.raid_mood(r);
                let foes = self.raid_up(&r.foes);
                let here = self.raid_help_near(r);
                if far {
                    self.raid_turn(r, foes, here);
                } else {
                    // Whoever has a quiet moment goes for the crates.
                    for id in r.foes.clone() {
                        if let Some(k) = self.region.squads.group(&id) {
                            self.squad_loot_step(k, r.truck);
                        }
                    }
                    if t > r.loot_t && here == 0 {
                        r.loot_t = t + 7.0;
                        self.squad_send_loot(&r.foes, r.truck);
                    }
                }
                self.raid_count(r);
                let left = self.region.fleet.cars[r.truck]
                    .load
                    .iter()
                    .flatten()
                    .count();
                if truck.wreck {
                    r.outcome = "lost".into();
                    self.raid_leave(r);
                } else if foes == 0 || self.raid_fled(r) {
                    r.outcome = if r.taken > 0 { "robbed" } else { "saved" }.into();
                    self.raid_leave(r);
                } else if r.taken >= cfg.crates || left == 0 || t > r.until {
                    r.outcome = if r.taken > 0 { "robbed" } else { "saved" }.into();
                    self.raid_leave(r);
                }
            }
            "leave" => {
                // The driver changes the wheel and goes on; the patrol too.
                if !r.fixed && t - r.since > 45.0 && !truck.wreck {
                    r.fixed = true;
                    if self.region.fleet.cars[r.truck].part(WHEEL) < 60 {
                        self.fleet_fix(r.truck, WHEEL, 80);
                    }
                    self.raid_hold(r, false);
                }
                let gone = self.raid_up(&r.foes) == 0;
                let done = truck.wreck
                    || if r.net.is_empty() {
                        self.region.fleet.cars[r.truck].go.is_none()
                    } else {
                        r.fixed
                    };
                if done && r.fixed && r.net.is_empty() && !truck.wreck {
                    self.raid_arrive(r);
                }
                if (gone && done && t - r.since > 60.0) || t - r.since > 420.0 {
                    if r.net.is_empty() {
                        if !self.region.fleet.cars[r.truck].hidden
                            && self.squad_far_from_player(truck.pos) < 330.0
                        {
                            // Somebody looks at it: later.
                            if t - r.since < 900.0 {
                                return;
                            }
                        }
                        self.squad_free_car(r.truck);
                    }
                    r.until = t + 45.0;
                    self.raid_phase(r, "over");
                }
            }
            _ => {}
        }
    }

    /// Raiders of the raid that were hit or saw somebody before the truck.
    fn raid_woken(&self, r: &Raid) -> bool {
        r.foes.iter().any(|id| {
            self.region
                .squads
                .group(id)
                .is_some_and(|k| !self.region.squads.groups[k].quiet)
        })
    }

    fn raid_fled(&self, r: &Raid) -> bool {
        r.foes
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .any(|k| self.region.squads.groups[k].state == "flee")
    }

    /// The raiders let a passer-by pass, but not one who comes to them.
    fn raid_mood(&mut self, r: &Raid) {
        let Some(e) = self.squad_player() else { return };
        for id in &r.foes {
            let Some(k) = self.region.squads.group(id) else {
                continue;
            };
            let g = &self.region.squads.groups[k];
            if !g.hostile && g.men.iter().any(|m| m.fights() && dist(m.pos, e) < 105.0) {
                self.region.squads.groups[k].hostile = true;
            }
        }
    }

    /// Crates that reached the raiders' stones count as theirs.
    fn raid_count(&mut self, r: &mut Raid) {
        let had = r.had;
        let left = self.region.fleet.cars[r.truck]
            .load
            .iter()
            .flatten()
            .count() as i64;
        let hands = r
            .foes
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .flat_map(|k| &self.region.squads.groups[k].men)
            .filter(|m| m.crate_of.is_some())
            .count() as i64;
        r.taken = (had - left - hands).max(r.taken);
    }

    /// The living soldiers beside the truck.
    fn raid_help_near(&self, r: &Raid) -> usize {
        let at = self.region.fleet.cars[r.truck].pos;
        r.help
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .map(|k| &self.region.squads.groups[k])
            .filter(|g| dist(self.squad_centre(g), at) < 190.0)
            .map(super::Squad::alive)
            .sum()
    }

    /// The nearest patrol gets the call.
    fn raid_call(&mut self, r: &mut Raid) {
        if r.called {
            return;
        }
        r.called = true;
        let v = self.region.squads.cfg.raids.patrol_v;
        if let Some(id) = self.patrol_call(r.at, v) {
            r.help.push(id);
        }
    }

    /// A turn of a fight that nobody sees.
    fn raid_turn(&mut self, r: &mut Raid, foes: usize, here: usize) {
        let t = self.t;
        if t < r.turn {
            return;
        }
        r.turn = t + self.region.squads.cfg.raids.turn_s;
        if here == 0 {
            // Nobody defends it: a crate every now and then.
            if t > r.loot_t {
                r.loot_t = t + self.region.squads.cfg.raids.rob_s;
                let c = &mut self.region.fleet.cars[r.truck];
                if let Some(x) = c.load.iter_mut().find(|x| x.is_some()) {
                    x.take();
                }
            }
            return;
        }
        // Soldiers shoot better, raiders lie behind stones.
        if self.squad_roll() < (here as f64 * 0.17).min(0.75) {
            self.raid_fall(&r.foes.clone(), "патруль");
        }
        if self.squad_roll() < (foes as f64 * 0.085).min(0.5) {
            self.raid_fall(&r.help.clone(), "«Ржавые»");
        }
        let all: usize = r
            .foes
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .map(|k| self.region.squads.groups[k].men.len())
            .sum();
        if self.raid_up(&r.foes) * 2 <= all
            && let Some(k) = r.foes.iter().find_map(|id| self.region.squads.group(id))
        {
            let band = self.region.squads.groups[k].band;
            self.squads_retreat(band);
        }
    }

    /// One of these groups falls.
    fn raid_fall(&mut self, ids: &[String], by: &str) {
        let list: Vec<(usize, usize)> = ids
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .flat_map(|k| {
                (0..self.region.squads.groups[k].men.len())
                    .filter(move |_| true)
                    .map(move |n| (k, n))
            })
            .filter(|(k, n)| self.region.squads.groups[*k].men[*n].fights())
            .collect();
        if list.is_empty() {
            return;
        }
        let i = ((self.squad_roll() * list.len() as f64) as usize).min(list.len() - 1);
        let (k, n) = list[i];
        let at: V3 = self.region.squads.groups[k].men[n].pos;
        self.squad_wound(k, n, 999, at, by);
        self.squad_seats(k);
    }

    /// The fight is over: the raiders leave, the patrol goes back.
    fn raid_leave(&mut self, r: &mut Raid) {
        if let Some(k) = r.foes.iter().find_map(|id| self.region.squads.group(id)) {
            let band = self.region.squads.groups[k].band;
            self.squads_retreat(band);
        }
        for id in &r.help {
            self.patrol_free(id);
        }
        // Those who carried a crate drop it: the driver loads it again.
        for id in &r.foes {
            if let Some(k) = self.region.squads.group(id) {
                for m in self.region.squads.groups[k].men.iter_mut() {
                    m.crate_of = None;
                    if m.phase == Phase::Loot {
                        m.phase = Phase::Idle;
                    }
                }
            }
        }
        let helped = self.region.squads.hits > r.hits;
        let name = r.site.name.clone();
        let n = r.taken;
        if r.net.is_empty() {
            if n > 0 {
                let good = self.raid_good(&r.to);
                self.net_give("raiders", &good, n as f64, "добыча");
            }
        } else {
            for good in self.raid_net_load(&r.net.clone(), r.truck) {
                self.net_give("raiders", &good, 1.0, "добыча");
            }
            if r.outcome == "lost" {
                self.net_truck_lost(&r.net.clone(), "налёт");
            }
        }
        r.text = match r.outcome.as_str() {
            "saved" => format!("{name}: грузовик отбит"),
            "robbed" => format!("{name}: унесли ящиков: {n}"),
            _ => format!("{name}: грузовик сгорел"),
        };
        r.until = self.t + 240.0;
        if helped {
            let rep = self.region.squads.cfg.raids.rep_save;
            if r.outcome == "saved" {
                self.law_rep("garrison", rep, "отбит грузовик");
                self.law_rep("pereval", rep / 2, "отбит грузовик");
                self.message(
                    "Кордон",
                    &format!("«{name}» чиста, грузовик цел. Видели, кто помог. Спасибо."),
                    "",
                );
            } else {
                self.message(
                    "Кордон",
                    &format!("{}. Но вы были рядом, мы это помним.", r.text),
                    "",
                );
            }
        } else {
            let line = r.text.clone();
            self.message("Кордон", &format!("{line}."), "");
        }
        self.raid_phase(r, "leave");
    }

    /// Our own truck at the end of its road: the rest of the load goes in.
    fn raid_arrive(&mut self, r: &mut Raid) {
        let load: Vec<String> = self.region.fleet.cars[r.truck]
            .load
            .iter_mut()
            .filter_map(Option::take)
            .collect();
        if load.is_empty() {
            return;
        }
        for good in &load {
            self.net_give(&r.to, good, 1.0, "грузовик дошёл");
        }
        self.fact(
            "raid_arrived",
            json!({"id": r.id, "to": r.to, "crates": load.len()}),
        );
    }

    pub(super) fn raids_json(&self) -> Value {
        let list: Vec<Value> = self
            .region
            .squads
            .raids
            .iter()
            .map(|r| {
                let c = &self.region.fleet.cars[r.truck];
                json!({"kind": "raid", "id": r.id, "road": r.site.road, "site": r.site.id,
                    "name": r.site.name, "x": round1(r.at[0]), "z": round1(r.at[1]), "t": r.born,
                    "until": r.until, "text": r.text, "phase": r.phase, "outcome": r.outcome,
                    "truck": c.id, "crates": c.load.iter().flatten().count(), "taken": r.taken,
                    "foes": self.raid_up(&r.foes), "help": self.raid_help_near(r), "to": r.to})
            })
            .collect();
        json!(list)
    }

    /// What the debugger needs: a raid that goes on now at a place.
    pub(super) fn raid_now(&mut self, site: &str) -> Option<[f64; 2]> {
        let def = self
            .region
            .squads
            .sites
            .iter()
            .find(|s| s.def.id == site)?
            .def
            .clone();
        self.raid_make(&def, 90.0).then(|| self.squad_site_at(&def))
    }

    /// Send a group along the roads to a district point.
    pub(super) fn squad_go_to(&mut self, id: &str, to: [f64; 2], v: f64) {
        let Some(k) = self.region.squads.group(id) else {
            return;
        };
        let at = self
            .region
            .geo
            .xz(self.squad_centre(&self.region.squads.groups[k]));
        let pts = self.squad_way(at, to);
        self.squad_order(id, SquadOrder::Go(pts, v));
    }
}
