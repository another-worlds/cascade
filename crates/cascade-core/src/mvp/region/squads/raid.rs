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
use super::super::super::economy::Res;
use super::super::super::math::{V3, dist};
use super::super::roads::{Leg, Route};
use super::convoy::WHEEL;
use super::{Phase, SiteDef, SquadOrder, d2, round1};
use serde_json::{Value, json};

/// Whoever stands beside a raid for this long, s, is a foe too.
const STOOD_S: f64 = 15.0;
/// The last word to him before that, s of standing.
const LAST_WORD_S: f64 = 7.0;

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
    /// The crates on the truck when it began, and what is in them by cells
    /// when the truck is our own.
    pub had: i64,
    pub load: Vec<Option<String>>,
    /// The player's bullets that struck the truck.
    pub stray: u32,
    /// The player took the raiders' side.
    pub ally: bool,
    /// Crates that the player took off the truck.
    pub robbed: i64,
    /// What the player was paid for it.
    pub pay: i64,
    /// The raiders have waved a passer-by on; how long he has stood beside
    /// them since, s, and when that was looked at last.
    pub waved: bool,
    pub stood: f64,
    pub seen_t: f64,
}

/// «1 ящик», «3 ящика», «6 ящиков».
pub(crate) fn boxes(n: i64) -> String {
    let (a, b) = (n % 10, n % 100);
    let w = if a == 1 && b != 11 {
        "ящик"
    } else if (2..5).contains(&a) && !(12..15).contains(&b) {
        "ящика"
    } else {
        "ящиков"
    };
    format!("{n} {w}")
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

/// How far a hand takes a crate off a truck's bed, m.
const ROB_REACH: f64 = 3.2;
/// Half a crate's side: it rests on the ground, m.
const ROB_HALF: f64 = 0.625;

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

    /// A raid for the chronicle: the place, who waits for the load, the good
    /// and how many crates.
    pub(crate) fn raid_seen(&self, id: u64) -> Option<(String, String, String, i64)> {
        let list = &self.region.squads.raids;
        let r = list.iter().find(|r| u64::from(r.id) == id)?;
        let load = &self.region.fleet.cars[r.truck].load;
        let good = load.iter().flatten().next().cloned().unwrap_or_default();
        Some((r.site.name.clone(), r.to.clone(), good, r.had))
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

    /// A crate of a truck of the network is gone from its load.
    fn raid_net_cell(&mut self, id: &str, cell: usize) {
        let net = &mut self.region.net;
        if let Some(t) = net.trucks.iter_mut().find(|t| t.id == id)
            && let Some(g) = t.load.get_mut(cell).and_then(Option::take)
        {
            net.ledger.lost[g] += super::super::net::U;
        }
    }

    /// Crates go into a store; what has no room there goes to the hub.
    /// Nothing vanishes without a word: what nobody keeps is written down.
    pub(crate) fn squad_store(&mut self, node: &str, good: &str, n: i64, why: &str) {
        let mut left = n as f64 - self.net_give(node, good, n as f64, why);
        if left > 1e-6 && node != "hub" && node != "raiders" {
            left -= self.net_give("hub", good, left, why);
        }
        if left > 1e-6 {
            self.fact(
                "cargo_lost",
                json!({"good": good, "units": left, "by": why}),
            );
        }
    }

    /// Crates that were dropped on the way are loaded again.
    fn raid_reload(&mut self, r: &Raid) {
        let net = &self.region.net;
        let was: Vec<Option<String>> = match net.trucks.iter().find(|t| t.id == r.net) {
            Some(t) => t
                .load
                .iter()
                .map(|g| g.map(|g| net.goods[g].clone()))
                .collect(),
            None => r.load.clone(),
        };
        let load = &mut self.region.fleet.cars[r.truck].load;
        let mut miss = r.had - load.iter().flatten().count() as i64 - r.taken;
        for (x, was) in load.iter_mut().zip(was) {
            if miss > 0 && x.is_none() && was.is_some() {
                *x = was;
                miss -= 1;
            }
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
        // Who drives past a place that is due meets it.
        let soon = self.region.fleet.player.is_some() && self.raid_open(420.0, 1_300.0).is_some();
        if t < self.region.squads.raid_next - if soon { 150.0 } else { 0.0 } || busy {
            return;
        }
        let every = self.region.squads.cfg.raids.every_s;
        self.region.squads.raid_next = t + self.squad_between(every) * self.life_raid_k();
        self.raid_begin();
    }

    /// The nearest rested place between two distances from the player.
    fn raid_open(&self, from: f64, to: f64) -> Option<SiteDef> {
        let s = &self.region.squads;
        s.sites
            .iter()
            .filter(|x| s.cfg.raids.roads.contains(&x.def.id))
            .filter(|x| s.site_rest.get(&x.def.id).is_none_or(|v| *v <= self.t))
            .map(|x| (self.squad_far_from_player(x.frame.origin), &x.def))
            .filter(|x| (from..to).contains(&x.0))
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1.clone())
    }

    /// The rested place that the load they want most comes to now: what they
    /// lack, and what is dear.
    fn raid_wanted(&self) -> Option<SiteDef> {
        let s = &self.region.squads;
        let net = &self.region.net;
        let prey = self.raid_prey();
        (s.sites.iter().map(|x| &x.def))
            .filter(|d| s.cfg.raids.roads.contains(&d.id))
            .filter(|d| s.site_rest.get(&d.id).is_none_or(|v| *v <= self.t))
            .filter_map(|d| {
                let worth = (prey.iter())
                    .filter(|p| p.road == d.road)
                    .filter(|p| {
                        self.raid_ahead(p, d.at)
                            .is_some_and(|g| (150.0..1300.0).contains(&g))
                    })
                    .filter_map(|p| {
                        let t = net.trucks.iter().find(|t| t.id == p.net)?;
                        let g = *t.load.iter().flatten().next()?;
                        Some(self.life_greed(&net.goods[g], p.units))
                    })
                    .fold(0.0, f64::max);
                (worth > 0.5).then_some((worth, d))
            })
            .max_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1.clone())
    }

    /// Choose a place that has rested and a truck for it: more often one that
    /// the player sees or can reach in time. A place whose sender has nothing
    /// to send is passed by.
    fn raid_begin(&mut self) {
        // Hungry raiders go where the thing they lack drives by.
        if let Some(d) = self.raid_wanted()
            && self.raid_make(&d, 620.0)
        {
            return;
        }
        let near = self.raid_open(260.0, 3_200.0);
        let site = if near.is_some() && self.squad_roll() < 0.7 {
            near
        } else {
            let k = self.squad_roll() * 1e4;
            self.raid_open(260.0 + k % 4_000.0, 1e12).or(near)
        };
        let Some(site) = site.or_else(|| self.raid_open(260.0, 1e12)) else {
            return;
        };
        if self.raid_make(&site, 620.0) {
            return;
        }
        let s = &self.region.squads;
        let rest: Vec<SiteDef> = s
            .sites
            .iter()
            .map(|x| &x.def)
            .filter(|d| d.id != site.id && s.cfg.raids.roads.contains(&d.id))
            .filter(|d| s.site_rest.get(&d.id).is_none_or(|v| *v <= self.t))
            .cloned()
            .collect();
        for d in rest {
            if self.raid_make(&d, 620.0) {
                return;
            }
        }
    }

    /// A raid at a place: `before`: the truck is so many metres before it.
    pub(super) fn raid_make(&mut self, site: &SiteDef, before: f64) -> bool {
        let t = self.t;
        let cfg = self.region.squads.cfg.raids.clone();
        let Some(road) = self.region.roads.index(&site.road) else {
            return false;
        };
        // A truck of the network that comes to the place, or our own one. The
        // debugger's raid is to happen at once: only a truck that is close.
        let reach = if before < 150.0 {
            40.0..before + 60.0
        } else {
            150.0..1300.0
        };
        let found = self
            .raid_prey()
            .into_iter()
            .filter(|p| p.road == site.road)
            .find(|p| {
                self.raid_ahead(p, site.at)
                    .is_some_and(|g| reach.contains(&g))
            });
        let (truck, net, to, had, load) = match found {
            Some(p) => (p.car, p.net, p.to, p.units, Vec::new()),
            None => {
                let l = &self.region.roads.list[road];
                let (len, a, to) = (l.len, l.a.clone(), l.b.clone());
                // Real crates out of the sender's store. With nothing to
                // send there is no truck, and no raid here this time.
                if self.squad_spare(&a, &to).is_empty() {
                    return false;
                }
                // It comes from where the player does not see it appear.
                let from = if before < 150.0 {
                    (site.at - before).max(20.0)
                } else {
                    [before, before + 300.0, before + 650.0]
                        .iter()
                        .map(|b| (site.at - b).max(20.0))
                        .find(|s| {
                            let p = self.region.roads.list[road].pose(*s);
                            self.squad_far_from_player(self.squad_ground([p.x, p.z])) > 480.0
                        })
                        .unwrap_or(20.0)
                };
                let l = &self.region.roads.list[road];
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
                let cells = self.region.fleet.cars[i].load.len();
                let load = self.raid_load(&a, &to, cells);
                let c = &mut self.region.fleet.cars[i];
                for (x, good) in c.load.iter_mut().zip(&load) {
                    x.clone_from(good);
                }
                c.engine = true;
                c.locked = true;
                c.name = "Вол".into();
                if let Some(s) = c.seats.first_mut() {
                    *s = "водитель".into();
                }
                // At the end of the road it is a guest of the node there.
                self.guest_send(i, (&a, &to), lane, 15.0);
                (i, String::new(), to, load.len() as i64, load)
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
            load,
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
                "«{}»: видели багги «Ржавых», а грузовик уже в пути. Кто отобьёт: {} кредитов и по {} за ящик.",
                site.name, cfg.pay_save, cfg.pay_crate
            ),
            "",
        );
        true
    }

    /// What one store can spare for another now, (good, crates): first what
    /// brings most on this way.
    pub(super) fn squad_spare(&self, from: &str, to: &str) -> Vec<(String, i64)> {
        let net = &self.region.net;
        let (Some(a), Some(b)) = (net.index(from), net.index(to)) else {
            return Vec::new();
        };
        let mut list: Vec<(i64, i64, usize)> = (0..net.goods.len())
            .filter(|g| !net.nodes[b].makes[*g])
            .map(|g| (net.run(a, b, g).1, net.spare(a, b, g), g))
            .filter(|x| x.1 > 0)
            .collect();
        list.sort_unstable_by(|x, y| y.cmp(x));
        let name = |(_, n, g): (i64, i64, usize)| (net.goods[g].clone(), n);
        list.into_iter().map(name).collect()
    }

    /// The load of a truck that leaves for `to` now: only what the sender's
    /// store really gives.
    fn raid_load(&mut self, from: &str, to: &str, cells: usize) -> Vec<Option<String>> {
        let mut load = Vec::new();
        for (good, n) in self.squad_spare(from, to) {
            for _ in 0..n {
                let full = load.len() == cells;
                if full || self.net_take(from, &good, 1.0, "грузовик ушёл").is_err() {
                    break;
                }
                load.push(Some(good.clone()));
            }
        }
        load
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
                    self.squad_mine(r.truck);
                    self.squad_blow_wheel(r.truck);
                    self.raid_hold(r, true);
                    self.squad_wake(&r.foes, woken, at);
                    r.text = format!("{}: нападение на грузовик", r.site.name);
                    r.until = t + cfg.fight_s;
                    r.turn = t + cfg.turn_s;
                    r.loot_t = t + 16.0;
                    // The first minute they fire at the cab: nobody drives on.
                    self.region.squads.prey = vec![r.truck];
                    self.raid_call(r);
                    self.message_now(
                        "Водитель «Вола»",
                        &format!(
                            "Налёт! {}: колесо в клочья, стою под огнём. Кто рядом, выручайте!",
                            r.site.name
                        ),
                        "",
                    );
                    self.raid_phase(r, "fight");
                } else if t - r.born > 200.0 {
                    // It never came: the raiders give up waiting.
                    r.outcome = "saved".into();
                    self.raid_leave(r);
                }
            }
            "fight" => {
                self.raid_mood(r);
                if t > r.loot_t {
                    self.region.squads.prey.clear();
                }
                let foes = self.raid_up(&r.foes);
                let here = self.raid_help_near(r);
                if far {
                    self.raid_turn(r, foes, here);
                } else {
                    // Whoever has a quiet moment goes for the crates.
                    for id in r.foes.clone() {
                        if let Some(k) = self.region.squads.group(&id) {
                            r.taken += self.squad_loot_step(k, r.truck).len() as i64;
                        }
                    }
                    if t > r.loot_t && here == 0 {
                        r.loot_t = t + 7.0;
                        self.squad_send_loot(&r.foes, r.truck);
                    }
                }
                let left = self.region.fleet.cars[r.truck]
                    .load
                    .iter()
                    .flatten()
                    .count();
                if truck.wreck {
                    r.outcome = "lost".into();
                    self.raid_leave(r);
                } else if foes == 0 || self.raid_fled(r) {
                    // Beaten off: the most of the load is still there; what
                    // the fallen dropped goes back on the truck.
                    let kept = (r.had - r.taken) * 2 > r.had;
                    r.outcome = if kept { "saved" } else { "robbed" }.into();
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
                let done = truck.wreck || r.fixed;
                if (gone && done && t - r.since > 60.0) || t - r.since > 420.0 {
                    // Our own truck goes its way as a guest of the network;
                    // its wreck stays while somebody looks at it.
                    if r.net.is_empty() && truck.wreck {
                        let seen = self.squad_far_from_player(truck.pos) < 330.0;
                        if seen && t - r.since < 900.0 {
                            return;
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

    /// The raiders let a passer-by pass, but not one who comes to them: on
    /// foot, with a gun on the roof, with freight, or who stands and looks.
    fn raid_mood(&mut self, r: &mut Raid) {
        let dt = (self.t - r.seen_t).clamp(0.0, 0.5);
        r.seen_t = self.t;
        let Some(e) = self.squad_player().filter(|_| !r.ally) else {
            return;
        };
        let near: Vec<usize> = r
            .foes
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .filter(|k| {
                let g = &self.region.squads.groups[*k];
                g.men.iter().any(|m| m.fights() && dist(m.pos, e) < 105.0)
            })
            .collect();
        if near.is_empty() {
            return;
        }
        if let Some(v) = self.squad_passer() {
            if !r.waved {
                r.waved = true;
                self.message_now(
                    "«Ржавые»",
                    "Пустой? Проезжай, это не твоё. Встанешь — пожалеешь.",
                    "",
                );
            }
            if v < 3.0 {
                let was = r.stood;
                r.stood += dt;
                if was < LAST_WORD_S && r.stood >= LAST_WORD_S {
                    self.message_now("«Ржавые»", "Чего встал? Последний раз: мимо, и быстро.", "");
                }
            }
            if r.stood < STOOD_S {
                return;
            }
        }
        for k in near {
            self.region.squads.groups[k].hostile = true;
        }
    }

    /// The speed of the player's vehicle, m/s, when it is nobody's prey: no
    /// gun and no crates on it.
    pub(super) fn squad_passer(&self) -> Option<f64> {
        let (i, _) = self
            .region
            .fleet
            .player
            .filter(|_| self.region.person.mode == 2)?;
        let c = &self.region.fleet.cars[i];
        (self.fleet_def(i)?.turret.is_none() && c.load.iter().all(Option::is_none))
            .then_some(c.v.abs())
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
        if !self.life_rounds() {
            self.fact("patrol_stays", json!({"site": r.site.id}));
            return;
        }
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
                    r.taken += 1;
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
        self.raid_reload(r);
        self.region.squads.prey.clear();
        let helped = self.region.squads.hits > r.hits;
        if helped {
            r.ally = false;
        }
        let name = r.site.name.clone();
        // What the player took off is his affair, not the raiders'.
        let n = (r.taken - r.robbed).max(0);
        if r.net.is_empty() {
            let cells = self.region.fleet.cars[r.truck].load.clone();
            let gone = r.load.iter_mut().zip(cells).filter(|x| x.1.is_none());
            let gone: Vec<String> = gone.filter_map(|x| x.0.take()).collect();
            for good in gone {
                self.squad_store("raiders", &good, 1, "добыча");
            }
        } else {
            for good in self.raid_net_load(&r.net.clone(), r.truck) {
                self.squad_store("raiders", &good, 1, "добыча");
            }
            if r.outcome == "lost" {
                self.net_truck_lost(&r.net.clone(), "налёт");
            }
        }
        r.text = match r.outcome.as_str() {
            "saved" if n > 0 => format!("{name}: грузовик отбит, унесли {}", boxes(n)),
            "saved" => format!("{name}: грузовик отбит"),
            "robbed" if n == 0 => format!("{name}: груз растащили"),
            "robbed" => format!("{name}: унесли {}", boxes(n)),
            _ => format!("{name}: грузовик сгорел"),
        };
        r.until = self.t + 240.0;
        if helped {
            let cfg = self.region.squads.cfg.raids.clone();
            let left = self.region.fleet.cars[r.truck]
                .load
                .iter()
                .flatten()
                .count() as i64;
            let left = if r.outcome == "lost" { 0 } else { left };
            let by_box = left * cfg.pay_crate;
            let fight = if r.outcome == "saved" {
                cfg.pay_save
            } else {
                0
            };
            r.pay = by_box + fight;
            if r.pay > 0 {
                let _ = self.pay("n:garrison", "player", r.pay, "отбит налёт");
            }
            if r.outcome == "saved" {
                self.law_rep("garrison", cfg.rep_save, "отбит грузовик");
                self.law_rep("pereval", cfg.rep_save / 2, "отбит грузовик");
                self.message(
                    "Кордон",
                    &format!(
                        "«{name}» чиста. {left} × {} = {by_box} кредитов за груз и {fight} за бой: всего {}. Спасибо.",
                        cfg.pay_crate, r.pay
                    ),
                    "",
                );
            } else if r.pay > 0 {
                self.message(
                    "Кордон",
                    &format!(
                        "{}. Остальное спасли вы: {left} × {} = {} кредитов.",
                        r.text, cfg.pay_crate, r.pay
                    ),
                    "",
                );
            } else {
                self.message(
                    "Кордон",
                    &format!("{}. Но вы были рядом, мы это помним.", r.text),
                    "",
                );
            }
        } else if r.ally {
            // The raiders share with the one who helped them.
            let share = n * self.region.squads.cfg.raids.share;
            let line = if share > 0
                && self
                    .pay("n:raiders", "player", share, "доля «Ржавых»")
                    .is_ok()
            {
                r.pay = share;
                format!("{name}: чисто взяли. Твоя доля {share} кредитов. Заезжай на «Ржавую».")
            } else {
                format!("{name}: пусто, уходим. За нами не ходи.")
            };
            self.law_rep("rust", 15, "был с ними на дороге");
            self.message("«Ржавые»", &line, "");
        } else {
            let line = r.text.clone();
            self.message("Кордон", &format!("{line}."), "");
        }
        self.raid_phase(r, "leave");
    }

    /// The player's bullet has struck this vehicle: is it a stray one? He
    /// fires from behind the truck that he defends, so two are forgiven; the
    /// third is meant.
    pub(crate) fn raid_stray(&mut self, i: usize) -> bool {
        let raids = &mut self.region.squads.raids;
        let r = raids
            .iter_mut()
            .find(|r| r.truck == i && r.phase == "fight" && !r.ally);
        r.is_some_and(|r| {
            r.stray += 1;
            r.stray < 3
        })
    }

    /// The player fired at a truck that is being robbed, at those who guard
    /// it, or took its crates: for the raiders he is one of theirs, unless he
    /// fired at them too.
    pub(crate) fn raid_join(&mut self, car: Option<usize>) {
        let hits = self.region.squads.hits;
        let Some(k) = self.region.squads.raids.iter().position(|r| {
            r.phase == "fight" && !r.ally && r.hits == hits && car.is_none_or(|i| r.truck == i)
        }) else {
            return;
        };
        let r = &mut self.region.squads.raids[k];
        r.ally = true;
        let (foes, name) = (r.foes.clone(), r.site.name.clone());
        for id in &foes {
            self.squad_hostile(id, false);
        }
        self.fact("raid_joined", json!({"site": name}));
        self.message_now(
            "«Ржавые»",
            &format!("{name}: свой? Тогда снимай ящики, пока «Кордон» не приехал."),
            "",
        );
    }

    /// `squad_rob {car, cell}`: a crate comes off a truck that stands under
    /// a raid, onto the ground beside it. It is somebody else's.
    pub(super) fn a_squad_rob(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let id = a["car"].as_str().ok_or("нет car")?;
        let i = self.fleet_index(id).ok_or("такой машины нет")?;
        let cell = a["cell"].as_u64().unwrap_or(0) as usize;
        let k = self
            .region
            .squads
            .raids
            .iter()
            .position(|r| r.truck == i && matches!(r.phase.as_str(), "fight" | "leave"))
            .ok_or("ящик закреплён")?;
        let c = &self.region.fleet.cars[i];
        if c.v.abs() > 0.4 {
            return Err("грузовик на ходу".into());
        }
        let at = self.fleet_cell(i, cell).ok_or("такой ячейки нет")?;
        let d = dist(at, p);
        if d > ROB_REACH {
            return Err(format!("далеко: {d:.1} м, нужно {ROB_REACH} м"));
        }
        let side = c.to_local(p)[0].signum();
        let wid = self.fleet_def(i).map_or(2.4, |d| d.wid);
        let l = self.region.fleet.cars[i].to_local(at);
        let good = self.region.fleet.cars[i]
            .load
            .get_mut(cell)
            .and_then(Option::take)
            .ok_or("ячейка пуста")?;
        let net = self.region.squads.raids[k].net.clone();
        if !net.is_empty() {
            self.raid_net_cell(&net, cell);
        } else if let Some(x) = self.region.squads.raids[k].load.get_mut(cell) {
            *x = None;
        }
        let to = self.region.squads.raids[k].to.clone();
        let q = self.region.fleet.cars[i].to_system([side * (wid * 0.5 + 1.0), 1.0, l[2]]);
        let s = self.surface_under(q, 1.5);
        let loc = super::super::super::economy::Loc::Place {
            place: s.place.clone(),
            pos: super::super::super::math::mad(s.pos, s.up, ROB_HALF),
        };
        let item = self.trade_crate_off(&good, &format!("n:{to}"), loc);
        self.region.squads.raids[k].robbed += 1;
        self.region.squads.raids[k].taken += 1;
        self.raid_join(Some(i));
        self.law_crime("theft", "pereval", p, "снят ящик с чужого грузовика");
        // The soldiers beside the truck do not look on.
        let help = self.region.squads.raids[k].help.clone();
        let near: Vec<String> = help
            .into_iter()
            .filter(|h| {
                self.region.squads.group(h).is_some_and(|g| {
                    let g = &self.region.squads.groups[g];
                    g.alive() > 0 && dist(self.squad_centre(g), p) < 90.0
                })
            })
            .collect();
        if !near.is_empty() {
            for h in &near {
                self.squad_hostile(h, true);
            }
            self.message_now("Патруль", "Отойти от грузовика! Огонь на поражение!", "");
        }
        self.fact(
            "raid_crate",
            json!({"car": id, "cell": cell, "good": good, "item": item}),
        );
        Ok(json!({"item": item, "good": good}))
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
                    "foes": self.raid_up(&r.foes), "help": self.raid_help_near(r), "to": r.to,
                    "since": r.since, "ally": r.ally, "robbed": r.robbed, "pay": r.pay})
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
