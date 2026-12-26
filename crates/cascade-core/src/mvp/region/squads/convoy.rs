//! The story «Конвой»: two trucks from the garrison to the works, an ambush
//! at the bend, a wheel changed at the roadside.
//!
//! The player takes the wheel or the gun of the armoured car, soldiers take
//! the rest. The trucks keep together and wait for the player. At the bend a
//! burnt truck shuts the lane, the leading truck loses a wheel, and the
//! raiders stand up from behind the stones; whoever of them gets to a truck
//! carries a crate away. When they are beaten or gone, the wheel is changed
//! by hand (or by the driver, if nobody helps), and the column goes on. The
//! pay is for every crate that arrived. Every phase has a way out: a player
//! who left or died gets a small pay and the story is open again.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, dist};
use super::super::roads::{Leg, Route};
use super::super::vehicle::pulls_off;
use super::jack::At;
use super::{Gun, Phase, Pose, Side, SquadOrder, d2, dir2, fire, round1};
use serde_json::{Value, json};

/// The wheel of the leading truck that is shot through.
pub const WHEEL: &str = "wheel_fr";
/// From the eyes to the tool box, the wheel and the jack, metres.
pub(super) const BOX_REACH: f64 = 2.9;
/// The jobs at the wheel are the motions of `jobs.tire` in
/// `data/mvp-nodes.json` (ADR 0093). A quick hand makes one in this share of
/// its time.
const QUICK: f64 = 0.25;
/// How long the column waits for the player after the stop, s.
const BOARD_S: f64 = 90.0;
/// The docks of the works where the two trucks unload.
const DOCKS: [&str; 2] = ["dock_2", "dock_3"];

/// The convoy of the story.
#[derive(Clone, Debug, Default)]
pub struct Convoy {
    /// `""`, `line` (waits for the player), `road`, `fight`, `mend`, `on`,
    /// `home` (the story is over, the vehicles go away).
    pub phase: String,
    pub since: f64,
    /// The two trucks and the armoured car, by fleet number.
    pub trucks: Vec<usize>,
    pub apc: usize,
    /// The soldiers' group, the raiders' groups.
    pub crew: String,
    pub foes: Vec<String>,
    pub wreck: Option<usize>,
    /// What each truck was loaded with.
    pub load: Vec<Vec<Option<String>>>,
    /// Which truck was wounded (0, 1).
    pub hurt: usize,
    /// The jobs done at its wheel, and when the last one was.
    pub mend: u8,
    pub mend_t: f64,
    pub kit: bool,
    pub jack: super::jack::Jack,
    /// The trucks wait for the player.
    pub wait: bool,
    pub waited: f64,
    /// Seconds the player has been away.
    pub away: f64,
    /// Seconds without a living raider near.
    pub quiet: f64,
    /// Crates carried away, and the ones that arrived.
    pub taken: i64,
    pub came: i64,
    pub docked: [bool; 2],
    pub told: u8,
    /// Not before this time a driver complains again about the player's shots.
    pub scold: f64,
    /// After the stop: the player sits again (or was waited for long enough).
    pub aboard: bool,
    pub loot_t: f64,
    pub paid: i64,
    pub seat: Option<usize>,
}

impl World {
    /// The road of the convoy as a route from `from` to `to` metres along it.
    fn convoy_route(&self, road: &str, from: f64, to: f64) -> Option<Route> {
        let i = self.region.roads.index(road)?;
        let l = self.region.roads.list[i].len;
        let fix = |s: f64| if s < 0.0 { l + s } else { s.min(l) };
        let (from, to) = (fix(from), fix(to));
        Some(Route {
            legs: vec![Leg { road: i, from, to }],
            len: (to - from).abs(),
        })
    }

    /// Metres along the convoy's road of a point.
    pub(super) fn convoy_s(&self, xz: [f64; 2]) -> f64 {
        let road = &self.region.squads.cfg.convoy.road;
        self.region
            .roads
            .index(road)
            .map_or(0.0, |i| self.region.roads.list[i].closest(xz[0], xz[1]).0)
    }

    /// The way from `from` metres to the works: the right lane, past the
    /// burnt truck by the left one, then to the dock `dock`.
    fn convoy_way(&self, from: f64, dock: Option<&str>) -> Vec<[f64; 2]> {
        let cfg = &self.region.squads.cfg.convoy;
        let Some(r) = self.convoy_route(&cfg.road, 0.0, 1e9) else {
            return Vec::new();
        };
        let bend = self
            .region
            .squads
            .sites
            .iter()
            .find(|s| s.def.id == cfg.site)
            .map_or(0.0, |s| s.def.at);
        let wide = self
            .region
            .roads
            .index(&cfg.road)
            .map_or(8.0, |i| self.region.roads.list[i].width);
        let shut = self.region.squads.convoy.wreck.is_some();
        let lane = wide * 0.25;
        let left = -(wide * 0.5 - 1.35);
        let mut out = Vec::new();
        let mut s = from;
        while s < r.len - 2.0 {
            let k = s - bend;
            let side = if !shut || !(-31.0..=34.0).contains(&k) {
                lane
            } else if k < -12.0 {
                let t = (k + 31.0) / 19.0;
                lane + (left - lane) * t * t * (3.0 - 2.0 * t)
            } else if k > 15.0 {
                let t = (k - 15.0) / 19.0;
                left + (lane - left) * t * t * (3.0 - 2.0 * t)
            } else {
                left
            };
            let p = self.region.roads.along(&r, s, side);
            out.push([p.x, p.z]);
            s += if (-40.0..=40.0).contains(&k) {
                4.0
            } else {
                8.0
            };
        }
        if let Some(d) = dock {
            out.extend(self.squad_spot_way(&cfg.to, d, "path"));
        }
        out
    }

    /// A spot's own line (`path`, `out`) in district points.
    pub(super) fn squad_spot_way(&self, node: &str, spot: &str, key: &str) -> Vec<[f64; 2]> {
        let place = self
            .region
            .data
            .node(node)
            .map_or_else(|| node.to_string(), |n| n.place.clone());
        let Some(pl) = self.places.get(&place) else {
            return Vec::new();
        };
        let Some(s) = pl.spots.iter().find(|s| s["id"].as_str() == Some(spot)) else {
            return Vec::new();
        };
        s[key]
            .as_array()
            .map(|a| {
                a.iter()
                    .filter_map(|p| Some([p[0].as_f64()?, p[1].as_f64()?]))
                    .map(|p| self.region.geo.xz(pl.frame.to_system([p[0], 0.0, p[1]])))
                    .collect()
            })
            .unwrap_or_default()
    }

    fn convoy_say(&mut self, who: &str, text: &str) {
        self.message(who, text, "convoy");
    }

    /// Something that cannot wait: a shout over the radio.
    fn convoy_shout(&mut self, who: &str, text: &str) {
        self.message_now(who, text, "convoy");
    }

    /// The wheel that the convoy changes by hand (`a_squad_mend`) is nobody
    /// else's job.
    pub(crate) fn squad_minds(&self, i: usize, part: &str) -> bool {
        let c = &self.region.squads.convoy;
        part == WHEEL && matches!(c.phase.as_str(), "fight" | "mend") && c.trucks.contains(&i)
    }

    /// Is it the armoured car whose crew rides with the player?
    pub(crate) fn squad_mates(&self, i: usize) -> bool {
        let c = &self.region.squads.convoy;
        c.apc == i
            && matches!(c.phase.as_str(), "road" | "fight" | "mend" | "on")
            && self.region.squads.group(&c.crew).is_some()
    }

    /// The player has taken this seat of the armoured car: the soldiers have
    /// the others, the wheel and the gun first. Who is outside comes back to
    /// his own.
    pub(crate) fn squad_make_room(&mut self, seat: usize) {
        let crew = self.region.squads.convoy.crew.clone();
        self.region.squads.convoy.seat = Some(seat);
        let Some(k) = self.region.squads.group(&crew) else {
            return;
        };
        let men = self.region.squads.groups[k].men.iter_mut();
        let left = [0usize, 1, 2].into_iter().filter(|s| *s != seat);
        for (m, s) in men.filter(|m| m.fights()).zip(left) {
            m.home = Some(s);
            m.seat = m.seat.map(|_| s);
        }
        self.squad_seats(k);
    }

    fn convoy_phase(&mut self, to: &str) {
        let t = self.t;
        let c = &mut self.region.squads.convoy;
        c.phase = to.into();
        c.since = t;
        // From here on the works keep two docks for the column.
        if matches!(to, "fight" | "on") {
            let trucks = c.trucks.clone();
            let node = self.region.squads.cfg.convoy.to.clone();
            for (i, dock) in trucks.into_iter().zip(DOCKS) {
                self.guest_keep(i, &node, dock);
            }
        }
        self.fact("convoy", json!({"phase": to}));
    }

    pub(super) fn convoy_tick(&mut self, dt: f64) {
        let taken = {
            let s = &self.region.story;
            s.index("convoy").is_some_and(|i| {
                s.runs[i].status == "active" && s.runs[i].keys.contains("take:convoy")
            })
        };
        match self.region.squads.convoy.phase.as_str() {
            "" => {
                if taken {
                    self.convoy_line();
                }
            }
            "line" => self.convoy_wait_seat(),
            "road" | "fight" | "mend" | "on" => {
                self.convoy_keep(dt);
                self.jack_tick(dt);
                self.convoy_step(dt);
            }
            "home" => self.convoy_home(taken),
            _ => {}
        }
    }

    // ----- the start -----

    /// The column stands ready: trucks with crates, soldiers at the car.
    pub(super) fn convoy_line(&mut self) {
        let cfg = self.region.squads.cfg.convoy.clone();
        let Some(apc) = self.fleet_index(&cfg.car) else {
            return;
        };
        self.region.squads.convoy = Convoy {
            apc,
            ..Convoy::default()
        };
        // The armoured car where it is parked, whole and charged.
        let c = &mut self.region.fleet.cars[apc];
        c.rented = true;
        c.locked = false;
        c.energy = 100.0;
        if !c.wreck && c.hull < 300 {
            c.hull = 420;
        }
        for (road, at, k) in [(&cfg.road, cfg.a_at, 0usize), (&cfg.b_road, cfg.b_at, 1)] {
            let end = if at < 0.0 { 1e9 } else { at + 40.0 };
            let Some(r) = self.convoy_route(road, at, end) else {
                continue;
            };
            let p = self.region.roads.along(&r, 0.0, 2.0);
            let i = self.fleet_spawn("truck", "cargo", "pereval", p.x, p.z, p.yaw);
            let c = &mut self.region.fleet.cars[i];
            c.name = ["«Вол-1»", "«Вол-2»"][k].into();
            c.engine = true;
            c.locked = true;
            if let Some(s) = c.seats.first_mut() {
                *s = ["водитель Санчес", "водительница Ким"][k].into();
            }
            for (cell, good) in cfg.load.get(k).into_iter().flatten().enumerate() {
                if cell < self.region.fleet.cars[i].load.len() {
                    let x = self.convoy_crate(good, &cfg);
                    self.region.fleet.cars[i].load[cell] = x;
                }
            }
            let load = self.region.fleet.cars[i].load.clone();
            self.region.squads.convoy.load.push(load);
            self.region.squads.convoy.trucks.push(i);
        }
        // Two soldiers in the car's rear: they take what the player leaves.
        let (at, yaw) = self.fleet_at(apc);
        let id = self.squad_make(Side::Garrison, Some(apc), 2, at, yaw, false);
        if let Some(k) = self.region.squads.group(&id) {
            let g = &mut self.region.squads.groups[k];
            g.what = "convoy".into();
            g.keep = true;
            for (n, m) in g.men.iter_mut().enumerate() {
                m.seat = Some(2 + n);
                m.home = Some(2 + n);
            }
            self.squad_seats(k);
        }
        self.region.squads.convoy.crew = id;
        self.convoy_phase("line");
    }

    /// A crate for the column out of the store of «Горн», from where the
    /// trucks come, or of the garrison; what is short is another good that
    /// they can spare. An empty cell when they have nothing.
    fn convoy_crate(&mut self, good: &str, cfg: &super::ConvoyDef) -> Option<String> {
        for node in &cfg.stores {
            if self.net_take(node, good, 1.0, "конвой").is_ok() {
                return Some(good.into());
            }
        }
        for node in &cfg.stores {
            if let Some((other, _)) = self.squad_spare(node, &cfg.to).into_iter().next()
                && self.net_take(node, &other, 1.0, "конвой").is_ok()
            {
                return Some(other);
            }
        }
        None
    }

    /// The raiders lie in wait while the player is far from the bend.
    pub(super) fn convoy_ambush_set(&mut self) {
        if !self.region.squads.convoy.foes.is_empty() {
            return;
        }
        let id = self.region.squads.cfg.convoy.site.clone();
        let Some(k) = self.region.squads.sites.iter().position(|s| s.def.id == id) else {
            return;
        };
        let def = self.region.squads.sites[k].def.clone();
        let foes = self.squad_ambush(&def, 5, 2);
        self.region.squads.convoy.foes = foes;
        if let Some(w) = def.wreck {
            let i = self.fleet_spawn("truck", "cargo", "", w[0], w[1], w[2]);
            let c = &mut self.region.fleet.cars[i];
            c.name = "Сгоревший «Вол»".into();
            c.hull = 0;
            c.wreck = true;
            c.engine = false;
            c.locked = true;
            for v in c.parts.values_mut() {
                *v = 0;
            }
            self.region.squads.convoy.wreck = Some(i);
        }
    }

    /// Raiders at an ambush place: `n` on foot behind the stones (one with a
    /// launcher), `cars` buggies. They wait without a move. The groups' ids.
    pub(super) fn squad_ambush(
        &mut self,
        def: &super::SiteDef,
        n: usize,
        cars: usize,
    ) -> Vec<String> {
        let mut out = Vec::new();
        let mut band = 0;
        for c in def.cars.iter().take(cars) {
            let id = self.squad_spawn("rust", "buggy", 2, [c[0], c[1]], c[2], false);
            out.push(id);
        }
        let first = def
            .posts
            .first()
            .copied()
            .unwrap_or(self.squad_site_at(def));
        let id = self.squad_make(Side::Rust, None, n, first, 0.0, false);
        out.push(id);
        for id in &out {
            let Some(k) = self.region.squads.group(id) else {
                continue;
            };
            if band == 0 {
                band = self.region.squads.groups[k].n;
            }
            let ground: Vec<([f64; 2], V3)> = def
                .posts
                .iter()
                .map(|p| (*p, self.squad_ground(*p)))
                .collect();
            let road = self.squad_site_at(def);
            let g = &mut self.region.squads.groups[k];
            g.band = band;
            g.what = "ambush".into();
            g.quiet = true;
            if g.car.is_none() {
                for (j, m) in g.men.iter_mut().enumerate() {
                    if let Some((xz, pos)) = ground.get(j) {
                        m.at = *xz;
                        m.pos = *pos;
                    }
                    m.pose = Pose::Crouch;
                    m.yaw = super::yaw_to(m.at, road);
                    if j == 1 {
                        m.gun = Gun::Launcher;
                    }
                }
            }
        }
        out
    }

    /// The middle of an ambush place on its road.
    pub(super) fn squad_site_at(&self, def: &super::SiteDef) -> [f64; 2] {
        self.region
            .squads
            .sites
            .iter()
            .find(|s| s.def.id == def.id)
            .map_or([0.0, 0.0], |s| s.centre)
    }

    /// Is it a truck of the convoy that the player guards now? (And its
    /// driver says what he thinks of being shot at.)
    pub(super) fn convoy_own(&mut self, target: &str) -> bool {
        let c = &self.region.squads.convoy;
        if c.phase.is_empty() || c.phase == "home" {
            return false;
        }
        let Some(k) = c.trucks.iter().position(|i| {
            target.strip_prefix("car:") == Some(self.region.fleet.cars[*i].id.as_str())
        }) else {
            return false;
        };
        if self.t > c.scold {
            self.region.squads.convoy.scold = self.t + 25.0;
            let (who, text) = if k == 0 {
                ("Водитель Санчес", "Эй, наводчик! По своим бьёте!")
            } else {
                (
                    "Водительница Ким",
                    "Это мой грузовик! Стреляйте мимо, а не по мне!",
                )
            };
            self.convoy_shout(who, text);
        }
        true
    }

    /// Those who lie in wait stand up and fight.
    pub(super) fn squad_wake(&mut self, ids: &[String], hostile: bool, at: V3) {
        let t = self.t;
        for id in ids {
            if let Some(k) = self.region.squads.group(id) {
                let g = &mut self.region.squads.groups[k];
                g.quiet = false;
                g.hostile |= hostile;
                g.alarm_t = t;
                g.alarm_at = at;
                for (n, m) in g.men.iter_mut().enumerate() {
                    m.next_look = t + 0.1 * n as f64;
                    if m.gun == Gun::Launcher {
                        // The first rocket comes when everybody has understood.
                        m.loaded = t + 7.0;
                    }
                }
            }
        }
    }

    fn convoy_wait_seat(&mut self) {
        let c = &self.region.squads.convoy;
        let (apc, crew, since) = (c.apc, c.crew.clone(), c.since);
        // The ambush is set while nobody can see the bend.
        if c.foes.is_empty() {
            let site = self.region.squads.cfg.convoy.site.clone();
            let at = self
                .region
                .squads
                .sites
                .iter()
                .find(|s| s.def.id == site)
                .map(|s| s.frame.origin);
            if at.is_some_and(|p| self.squad_far_from_player(p) > 330.0) {
                self.convoy_ambush_set();
            }
        }
        if !self.story_active("convoy") {
            self.convoy_over();
            return;
        }
        let Some((_, seat)) = self.region.fleet.player.filter(|p| p.0 == apc) else {
            let told = self.region.squads.convoy.told;
            if told == 0 && self.t - since > 75.0 {
                self.region.squads.convoy.told = 1;
                self.convoy_say(
                    "Капитан заставы",
                    "Колонна у ворот, моторы работают. «Рысь» во дворе, под навесом. Ждём вас.",
                );
            }
            return;
        };
        // The soldiers take the other seats: the wheel and the gun first.
        self.region.squads.convoy.seat = Some(seat);
        let list: Vec<usize> = [0usize, 1, 2].into_iter().filter(|s| *s != seat).collect();
        if let Some(k) = self.region.squads.group(&crew) {
            for (m, s) in self.region.squads.groups[k].men.iter_mut().zip(list) {
                m.home = Some(s);
                m.seat = Some(s);
            }
            self.squad_seats(k);
        }
        self.region.squads.convoy.told = 0;
        self.convoy_say(
            "Капитан заставы",
            "Колонна пошла. Патрульная дорога, сорок пять. Грузовики сами подождут, если отстанете. У Излучины смотрите по сторонам.",
        );
        self.convoy_phase("road");
        self.convoy_send(0, false);
    }

    /// Everybody of a group on foot goes to the vehicle.
    pub(super) fn squad_call_in(&mut self, id: &str) {
        let Some(k) = self.region.squads.group(id) else {
            return;
        };
        let Some(i) = self.region.squads.groups[k].car else {
            return;
        };
        let (at, _) = self.fleet_at(i);
        let blocks = self.squad_blocks(at, 60.0);
        for n in 0..self.region.squads.groups[k].men.len() {
            let m = &self.region.squads.groups[k].men[n];
            if !m.fights() || m.seat.is_some() || m.phase == Phase::Board {
                continue;
            }
            let to = self.squad_door(i, m.home.unwrap_or(n));
            let path = super::ai::walk(m.at, to, &blocks);
            let m = &mut self.region.squads.groups[k].men[n];
            m.path = path;
            m.phase = Phase::Board;
            m.cover = None;
            m.foe = None;
        }
    }

    /// Send a truck (0, 1) along the way; `dock`: to the end of it.
    fn convoy_send(&mut self, k: usize, dock: bool) {
        let Some(i) = self.region.squads.convoy.trucks.get(k).copied() else {
            return;
        };
        let (at, yaw) = self.fleet_at(i);
        let v = self.region.squads.cfg.convoy.speed;
        let road = self.region.squads.cfg.convoy.road.clone();
        let mut pts = Vec::new();
        let mut s = self.convoy_s(at) + 9.0;
        // The second one comes from the other road, through the gate's square.
        let on = self
            .region
            .roads
            .nearest(at[0], at[1])
            .is_some_and(|(r, _, _)| self.region.roads.list[r].id == road);
        if !on {
            let f = dir2(yaw);
            pts.push([at[0] + f[0] * 12.0, at[1] + f[1] * 12.0]);
            s = 14.0;
        }
        pts.extend(self.convoy_way(s, dock.then_some(DOCKS[k.min(1)])));
        self.fleet_go(i, &pts, v);
    }

    // ----- on the way -----

    /// Speeds and distances of the column; does the player keep up?
    fn convoy_keep(&mut self, dt: f64) {
        let c = self.region.squads.convoy.clone();
        let cfg = self.region.squads.cfg.convoy.clone();
        let Some(a) = c.trucks.first().copied() else {
            return;
        };
        let live = |w: &World, i: usize| w.squad_drives(i) && !w.region.fleet.cars[i].hidden;
        let lead = c
            .trucks
            .iter()
            .copied()
            .enumerate()
            .find(|(k, i)| live(self, *i) && !c.docked[*k])
            .map_or(a, |x| x.1);
        let (la, _) = self.fleet_at(lead);
        let (pa, _) = self.fleet_at(c.apc);
        let gap = d2(la, pa);
        let behind = self.convoy_s(pa) < self.convoy_s(la) + 4.0;
        let wreck = self.region.fleet.cars[c.apc].wreck;
        // Who drives the armoured car: the player or a soldier.
        let npc = self
            .region
            .squads
            .group(&c.crew)
            .is_some_and(|k| self.region.squads.groups[k].seated(0).is_some());
        let mut wait = c.wait;
        if behind && gap > cfg.far {
            wait = true;
        }
        if !behind || gap < cfg.near || wreck {
            wait = false;
        }
        let waited = if wait { c.waited + dt } else { 0.0 };
        // After the stop nobody leaves before the player sits down again.
        let boards = c.phase == "on" && !c.aboard;
        if boards {
            let late = self.t - c.since;
            if self.region.fleet.player.is_some() || wreck || late > BOARD_S {
                self.region.squads.convoy.aboard = true;
            } else if late > 32.0 && c.told & 64 == 0 {
                self.region.squads.convoy.told |= 64;
                self.convoy_say(
                    "Водитель Санчес",
                    "Садитесь в «Рысь», ждём вас. Одни через минуту поедем.",
                );
            }
            for i in c.trucks.iter().copied().chain([c.apc]) {
                self.fleet_halt(i, true);
            }
        }
        let rolls = !boards && matches!(c.phase.as_str(), "road" | "on");
        if matches!(c.phase.as_str(), "fight" | "mend") {
            if c.phase == "fight" && npc && !wreck && c.told & 32 == 0 {
                self.region.squads.convoy.told |= 32;
                self.convoy_cover(&c, a);
            }
            // The second truck stands behind the first one, whatever has
            // become of the armoured car.
            if let Some(b) = c.trucks.get(1).copied() {
                if c.phase == "mend" && c.hurt == 1 {
                    self.fleet_halt(b, true);
                } else {
                    self.convoy_gap(b, a, 34.0, cfg.speed);
                }
            }
        }
        if waited > cfg.alone_s {
            wait = false;
        }
        if rolls && waited > 22.0 && c.told & 4 == 0 {
            self.region.squads.convoy.told |= 4;
            self.convoy_say(
                "Водитель Санчес",
                "Стоим, ждём «Рысь». Без вас дальше не поедем.",
            );
        }
        {
            let c = &mut self.region.squads.convoy;
            c.wait = wait && rolls;
            c.waited = waited;
        }
        if rolls {
            self.fleet_halt(lead, wait);
            // The soldier at the wheel follows the leading truck, the second
            // truck follows them both.
            let mut ahead = lead;
            if npc && !wreck {
                self.convoy_apc(c.apc);
                self.convoy_gap(c.apc, ahead, 24.0, 16.5);
                ahead = c.apc;
            }
            if let Some(b) = c.trucks.get(1).copied().filter(|b| *b != lead) {
                if self.region.fleet.cars[b].go.is_none()
                    && live(self, b)
                    && !c.docked[1]
                    && d2(self.fleet_at(b).0, la) > 58.0
                    && self.fleet_left(lead).is_some()
                {
                    self.convoy_send(1, c.phase == "on");
                }
                // The player drives as he likes: the truck minds the truck.
                // Near the docks each goes to its own.
                let front = if npc { ahead } else { lead };
                if self.fleet_left(lead).is_some_and(|l| l > 190.0) {
                    self.convoy_gap(b, front, if npc { 26.0 } else { 40.0 }, cfg.speed + 2.0);
                } else if let Some(g) = self.region.fleet.cars[b].go.as_mut() {
                    g.v_max = cfg.speed;
                    g.hold = false;
                }
            }
        }
        // The player's absence.
        let eye = self.squad_player();
        let here = eye.is_some_and(|e| {
            c.trucks
                .iter()
                .chain([&c.apc])
                .any(|i| dist(self.region.fleet.cars[*i].pos, e) < 420.0)
        });
        let c = &mut self.region.squads.convoy;
        c.away = if here { 0.0 } else { c.away + dt };
        if c.away > cfg.alone_s {
            self.convoy_fail(
                "Колонну довели без вас. Половина оплаты осталась в кассе, наряд снова на доске.",
            );
        }
    }

    /// The soldier brings the armoured car up to the leading truck, on the
    /// raiders' side of the road: it stands between them.
    fn convoy_cover(&mut self, c: &Convoy, a: usize) {
        let cfg = self.region.squads.cfg.convoy.clone();
        let Some(site) = self
            .region
            .squads
            .sites
            .iter()
            .find(|s| s.def.id == cfg.site)
            .map(|s| s.def.clone())
        else {
            return;
        };
        let stop = (site.at - cfg.trigger).max(self.convoy_s(self.fleet_at(a).0)) - 15.0;
        let here = self.convoy_s(self.fleet_at(c.apc).0);
        if here > stop - 10.0 {
            self.fleet_halt(c.apc, true);
            return;
        }
        let mut pts = Vec::new();
        let mut s = here + 9.0;
        while s < stop {
            let k = ((s - stop + 45.0) / 30.0).clamp(0.0, 1.0);
            let side = 2.0 + (5.6 * site.side - 2.0) * k * k * (3.0 - 2.0 * k);
            if let Some(p) = self.squad_on_road(&cfg.road, s, side) {
                pts.push([p[0], p[1]]);
            }
            s += 7.0;
        }
        if let Some(p) = self.squad_on_road(&cfg.road, stop, 5.6 * site.side) {
            pts.push([p[0], p[1]]);
        }
        self.fleet_go(c.apc, &pts, 15.0);
    }

    /// Hold a distance behind another vehicle by the speed's limit; behind one
    /// that stands it stands too.
    fn convoy_gap(&mut self, i: usize, ahead: usize, gap: f64, top: f64) {
        let d = d2(self.fleet_at(i).0, self.fleet_at(ahead).0);
        let v = self.region.fleet.cars[ahead].v.max(0.0);
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.v_max = (v + (d - gap) * 0.35).clamp(0.0, top);
            g.hold = d < gap * 0.45 || (v < 0.3 && d < gap);
        }
    }

    /// The soldier drives: out of the yard, then along the road.
    fn convoy_apc(&mut self, i: usize) {
        if self.region.fleet.cars[i].go.is_some() || self.region.fleet.cars[i].wreck {
            return;
        }
        let (at, _) = self.fleet_at(i);
        let cfg = self.region.squads.cfg.convoy.clone();
        let place = self
            .region
            .data
            .node(&cfg.from)
            .map(|n| n.place.clone())
            .unwrap_or_default();
        let mut pts: Vec<[f64; 2]> = Vec::new();
        let mut s = self.convoy_s(at) + 9.0;
        if let Some(pl) = self.places.get(&place) {
            let l = pl.frame.to_local(self.region.fleet.cars[i].pos);
            if l[0].abs() < 90.0 && l[2] < 66.0 && l[2] > -90.0 {
                // In the yard: from the nearest point of the way out.
                let near = cfg
                    .apc_out
                    .iter()
                    .enumerate()
                    .min_by(|a, b| d2(*a.1, [l[0], l[2]]).total_cmp(&d2(*b.1, [l[0], l[2]])))
                    .map_or(0, |x| x.0);
                for p in &cfg.apc_out[near..] {
                    pts.push(self.region.geo.xz(pl.frame.to_system([p[0], 0.0, p[1]])));
                }
                s = 12.0;
            }
        }
        // Before the works' gate it stops beside the road: the trucks go in.
        pts.extend(self.convoy_way(s, None));
        let pts = pulls_off(&pts, 30.0, 3.8);
        if let Some(e) = pts.last().copied()
            && d2(e, at) > 12.0
        {
            self.fleet_go(i, &pts, 16.5);
        }
    }

    fn convoy_step(&mut self, dt: f64) {
        let t = self.t;
        let c = self.region.squads.convoy.clone();
        let cfg = self.region.squads.cfg.convoy.clone();
        let Some(a) = c.trucks.first().copied() else {
            self.convoy_fail("Грузовиков нет. Наряд снят.");
            return;
        };
        let bend = self
            .region
            .squads
            .sites
            .iter()
            .find(|s| s.def.id == cfg.site)
            .map_or(0.0, |s| s.def.at);
        let sa = self.convoy_s(self.fleet_at(a).0);
        match c.phase.as_str() {
            "road" => {
                if c.foes.is_empty() {
                    self.convoy_ambush_set();
                }
                if c.told & 1 == 0 && sa > 240.0 {
                    self.region.squads.convoy.told |= 1;
                    self.convoy_say(
                        "Водитель Санчес",
                        "Держим сорок пять. Дорога чистая, пыль от нас одних.",
                    );
                }
                if c.told & 2 == 0 && sa > 470.0 {
                    self.region.squads.convoy.told |= 2;
                    self.convoy_say(
                        "Водительница Ким",
                        "Впереди Излучина. На прошлой неделе здесь сожгли «Вола», он так и стоит.",
                    );
                }
                let ps = self.convoy_s(self.fleet_at(c.apc).0);
                let woken = c.foes.iter().any(|id| {
                    self.region
                        .squads
                        .group(id)
                        .is_some_and(|k| !self.region.squads.groups[k].quiet)
                });
                if sa >= bend - cfg.trigger || ps > bend - 16.0 || woken {
                    self.convoy_fight();
                }
            }
            "fight" => {
                // The leading truck comes to the burnt one and loses a wheel.
                if self.region.fleet.cars[a].part(WHEEL) > 25
                    && !self.region.fleet.cars[a].wreck
                    && sa >= bend - cfg.trigger
                {
                    if let Some(a) = c.trucks.first() {
                        self.squad_mine(*a);
                    }
                    self.convoy_wound(0);
                }
                if t - c.since > 4.0 {
                    self.convoy_rear(&c, a);
                }
                self.convoy_loot(&c);
                let near = c.foes.iter().any(|id| {
                    self.region.squads.group(id).is_some_and(|k| {
                        let g = &self.region.squads.groups[k];
                        g.men.iter().any(|m| {
                            m.fights()
                                && dist(m.pos, self.region.fleet.cars[a].pos)
                                    < if g.state == "flee" { 120.0 } else { 230.0 }
                        })
                    })
                });
                let q = &mut self.region.squads.convoy;
                q.quiet = if near { 0.0 } else { q.quiet + dt };
                let quiet = q.quiet;
                if t - c.since > cfg.fight_s
                    && let Some(b) = c
                        .foes
                        .iter()
                        .find_map(|id| self.region.squads.group(id))
                        .map(|k| self.region.squads.groups[k].band)
                {
                    self.squads_retreat(b);
                }
                if quiet > 3.0 || t - c.since > cfg.fight_s + 45.0 {
                    self.convoy_clear();
                }
            }
            "mend" => {
                let k = c.hurt;
                let i = c.trucks[k.min(c.trucks.len() - 1)];
                if self.region.fleet.cars[i].wreck {
                    self.convoy_go_on(false);
                    return;
                }
                if self.region.fleet.cars[i].part(WHEEL) >= 60 && self.jack_away() {
                    self.convoy_go_on(true);
                    return;
                }
                // Nobody helps: the driver changes it himself, slowly.
                let late = t - c.since.max(c.mend_t).max(c.jack.t);
                if late > 170.0 {
                    if self.jack_at() == At::Truck {
                        self.jack_home();
                    }
                    let of = self.region.forge.data.nodes.job("tire").len();
                    self.region.squads.convoy.mend = of as u8;
                    self.fleet_fix(i, WHEEL, 70);
                    self.convoy_say("Водитель Санчес", "Сам управился. Колесо стоит, поехали.");
                }
            }
            "on" => {
                for k in 0..c.trucks.len() {
                    if c.docked[k] {
                        continue;
                    }
                    let i = c.trucks[k];
                    let there = self
                        .squad_spot_way(&cfg.to, DOCKS[k.min(1)], "path")
                        .last()
                        .is_some_and(|p| d2(*p, self.fleet_at(i).0) < 9.0);
                    if self.region.fleet.cars[i].wreck {
                        self.region.squads.convoy.docked[k] = true;
                    } else if there && self.region.fleet.cars[i].v < 0.3 {
                        self.convoy_unload(k);
                    } else if self.region.fleet.cars[i].go.is_none()
                        && self.squad_drives(i)
                        && k == 0
                    {
                        self.convoy_send(k, true);
                    }
                }
                let c = &self.region.squads.convoy;
                let all = (0..c.trucks.len()).all(|k| c.docked[k]);
                if all {
                    self.convoy_done();
                } else if t - c.since > 900.0 {
                    self.convoy_fail("Колонна не дошла. Наряд снова на доске.");
                }
            }
            _ => {}
        }
    }

    // ----- the ambush -----

    fn convoy_fight(&mut self) {
        let c = self.region.squads.convoy.clone();
        let Some(a) = c.trucks.first().copied() else {
            return;
        };
        let at = self.region.fleet.cars[a].pos;
        self.squad_wake(&c.foes, true, at);
        self.convoy_phase("fight");
        self.region.squads.convoy.loot_t = self.t + 40.0;
        self.story_done("convoy_ambush");
        self.convoy_shout(
            "Водитель Санчес",
            "Засада! Справа за камнями, и две багги! Дорога перекрыта!",
        );
        if let Some(k) = self.region.squads.group(&c.crew) {
            let g = &mut self.region.squads.groups[k];
            g.alarm_t = self.t;
            g.alarm_at = at;
        }
    }

    /// The soldier of the rear seat gets out and fights on foot when the car
    /// has come and stands.
    fn convoy_rear(&mut self, c: &Convoy, a: usize) {
        let v = &self.region.fleet.cars[c.apc];
        if v.v.abs() > 0.5 || dist(v.pos, self.region.fleet.cars[a].pos) > 70.0 {
            return;
        }
        let Some(k) = self.region.squads.group(&c.crew) else {
            return;
        };
        let g = &self.region.squads.groups[k];
        let Some(n) = g
            .men
            .iter()
            .position(|m| m.fights() && m.seat.is_some_and(|s| s > 1))
        else {
            return;
        };
        let mut g = g.clone();
        self.squad_out(&mut g, n);
        self.region.squads.groups[k] = g;
    }

    /// Bullets take the wheel of a truck: it stands.
    pub(super) fn convoy_wound(&mut self, k: usize) {
        let Some(i) = self.region.squads.convoy.trucks.get(k).copied() else {
            return;
        };
        self.region.squads.convoy.hurt = k;
        self.squad_blow_wheel(i);
        self.convoy_shout(
            "Водитель Санчес",
            "Колесо! Правое переднее, в лохмотья. Дальше не поеду.",
        );
    }

    /// The mine under the right front wheel: seen and heard far along the road.
    pub(super) fn squad_mine(&mut self, i: usize) {
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        let w = d.wheels.get(1).copied().unwrap_or([1.2, -3.0]);
        let c = &self.region.fleet.cars[i];
        let (p, up) = (c.to_system([w[0] + 0.4, 0.15, w[1]]), c.up());
        self.squad_event(fire::BLAST, p, up, fire::G_ROCKET, Side::Rust, false);
    }

    /// The right front wheel of a vehicle is shot to pieces.
    pub(super) fn squad_blow_wheel(&mut self, i: usize) {
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        let w = d.wheels.get(1).copied().unwrap_or([1.2, -3.0]);
        let c = &mut self.region.fleet.cars[i];
        c.parts.insert(WHEEL.into(), 0);
        let (p, r, id) = (
            c.to_system([w[0] + 0.25, d.radius, w[1]]),
            c.right(),
            c.id.clone(),
        );
        for _ in 0..3 {
            self.squad_event(fire::SPARK, p, r, fire::G_LIGHT, Side::Rust, false);
        }
        self.squad_event(fire::DUST, p, r, fire::G_LIGHT, Side::Rust, false);
        self.fact(
            "vehicle_hit",
            json!({"vehicle": id, "damage": 12, "part": WHEEL, "part_health": 0, "at": p, "by": "«Ржавые»"}),
        );
        self.fleet_halt(i, true);
    }

    /// Now and then a raider runs to the truck and carries a crate away.
    fn convoy_loot(&mut self, c: &Convoy) {
        let t = self.t;
        let Some(a) = c.trucks.get(c.hurt).copied() else {
            return;
        };
        for id in &c.foes {
            let Some(k) = self.region.squads.group(id) else {
                continue;
            };
            for good in self.squad_loot_step(k, a) {
                self.region.squads.convoy.taken += 1;
                self.squad_store("raiders", &good, 1, "добыча");
            }
        }
        if t < c.loot_t || self.region.fleet.cars[a].load.iter().all(Option::is_none) {
            return;
        }
        let at = self.region.fleet.cars[a].pos;
        let held = dist(self.region.fleet.cars[c.apc].pos, at) < 130.0
            || self.squad_player().is_some_and(|e| dist(e, at) < 90.0);
        self.region.squads.convoy.loot_t = t + if held { 24.0 } else { 6.0 };
        self.squad_send_loot(&c.foes, a);
    }

    /// One of these raiders goes for a crate of a truck.
    pub(super) fn squad_send_loot(&mut self, ids: &[String], a: usize) -> bool {
        let at = self.region.fleet.cars[a].pos;
        let best = ids
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .filter(|k| {
                let g = &self.region.squads.groups[*k];
                !g.quiet && matches!(g.state.as_str(), "fight" | "calm" | "")
            })
            .flat_map(|k| {
                self.region.squads.groups[k]
                    .men
                    .iter()
                    .enumerate()
                    .filter(|(_, m)| {
                        m.seat.is_none()
                            && m.gun != Gun::Launcher
                            && matches!(m.phase, Phase::Hide | Phase::Idle | Phase::Duck)
                    })
                    .map(move |(n, m)| (dist(m.pos, at), k, n))
                    .collect::<Vec<_>>()
            })
            .min_by(|x, y| x.0.total_cmp(&y.0));
        let Some((far, k, n)) = best else {
            return false;
        };
        if far > 95.0 {
            return false;
        }
        let to = self.squad_truck_side(a, self.region.squads.groups[k].men[n].at);
        let blocks = self.squad_blocks(to, 70.0);
        let m = &mut self.region.squads.groups[k].men[n];
        m.path = super::ai::walk(m.at, to, &blocks);
        m.phase = Phase::Loot;
        m.cover = None;
        m.until = f64::MAX;
        true
    }

    /// The point at a truck's cargo side that is nearer to somebody.
    pub(super) fn squad_truck_side(&self, a: usize, from: [f64; 2]) -> [f64; 2] {
        let c = &self.region.fleet.cars[a];
        let w = self.fleet_def(a).map_or(1.4, |d| d.wid * 0.5) + 0.75;
        let p = [-w, w].map(|x| self.region.geo.xz(c.to_system([x, 0.0, 1.6])));
        if d2(p[0], from) < d2(p[1], from) {
            p[0]
        } else {
            p[1]
        }
    }

    /// Those of a group who are at a truck for its crates; the crates that
    /// were carried off now.
    pub(super) fn squad_loot_step(&mut self, k: usize, a: usize) -> Vec<String> {
        let t = self.t;
        let mut off = Vec::new();
        for n in 0..self.region.squads.groups[k].men.len() {
            let m = &self.region.squads.groups[k].men[n];
            if m.phase != Phase::Loot {
                // Shot or driven off with a crate: it stays, the crew loads it.
                continue;
            }
            if !m.path.is_empty() {
                continue;
            }
            if m.crate_of.is_some() {
                // Behind the stones: the crate is gone.
                let m = &mut self.region.squads.groups[k].men[n];
                let good = m.crate_of.take().unwrap_or_default();
                m.phase = Phase::Idle;
                let by = m.name.clone();
                self.fact("crate_stolen", json!({"by": by, "good": good}));
                off.push(good);
                continue;
            }
            if m.until == f64::MAX {
                self.region.squads.groups[k].men[n].until = t + 4.5;
                continue;
            }
            if t < m.until {
                continue;
            }
            let cell = self.region.fleet.cars[a]
                .load
                .iter()
                .position(Option::is_some);
            let Some(cell) = cell else {
                self.region.squads.groups[k].men[n].phase = Phase::Idle;
                continue;
            };
            let good = self.region.fleet.cars[a].load[cell].take();
            let truck = self.region.fleet.cars[a].id.clone();
            let from = self.region.squads.groups[k].men[n].at;
            let (here, _) = self.fleet_at(a);
            // Straight off the road behind the stones, forty metres.
            let u = [from[0] - here[0], from[1] - here[1]];
            let l = u[0].hypot(u[1]).max(0.1);
            let to = [from[0] + u[0] / l * 44.0, from[1] + u[1] / l * 44.0];
            let blocks = self.squad_blocks(from, 70.0);
            let m = &mut self.region.squads.groups[k].men[n];
            m.path = super::ai::walk(from, to, &blocks);
            m.crate_of.clone_from(&good);
            self.fact(
                "crate_taken",
                json!({"truck": truck, "good": good, "cell": cell}),
            );
        }
        off
    }

    fn convoy_clear(&mut self) {
        let c = self.region.squads.convoy.clone();
        self.story_done("convoy_clear");
        // Crates that the raiders dropped on the way go back on the truck.
        let lost = c.taken;
        let a = c.trucks[0];
        let gone = self.region.fleet.cars[a].wreck;
        if gone {
            self.region.squads.convoy.hurt = 1;
            if c.trucks
                .get(1)
                .is_none_or(|b| self.region.fleet.cars[*b].wreck)
            {
                self.convoy_fail("Оба грузовика сгорели. Капитан платит за бой, не за груз.");
                return;
            }
            self.convoy_wound(1);
        } else if self.region.fleet.cars[a].part(WHEEL) > 25 {
            self.convoy_wound(0);
        }
        self.convoy_back(&c, lost);
        self.region.squads.convoy.mend_t = self.t;
        self.squad_call_in(&c.crew);
        self.convoy_phase("mend");
        let burnt = c.trucks.iter().any(|i| self.region.fleet.cars[*i].wreck);
        self.convoy_say(
            if gone {
                "Водительница Ким"
            } else {
                "Водитель Санчес"
            },
            if burnt {
                "Один грузовик сгорел, второй на ободе. Запасное колесо под кузовом, ключ в ящике «Рыси», справа. Поможете?"
            } else if c.taken > 0 {
                "Ушли. Часть ящиков унесли, остальное цело. Запасное колесо под кузовом, ключ в ящике «Рыси», справа."
            } else {
                "Отбились. Груз цел. Запасное колесо под кузовом, ключ в ящике «Рыси», справа. Поможете?"
            },
        );
    }

    /// Crates that nobody carried to the end are loaded again. When the truck
    /// has burnt they are the raiders'.
    fn convoy_back(&mut self, c: &Convoy, taken: i64) {
        let mut hands = Vec::new();
        for id in &c.foes {
            if let Some(k) = self.region.squads.group(id) {
                let men = self.region.squads.groups[k].men.iter_mut();
                hands.extend(men.filter_map(|m| m.crate_of.take()));
            }
        }
        // Only the leading truck is robbed.
        if c.hurt > 0 || self.region.squads.convoy.hurt > 0 {
            for good in hands {
                self.squad_store("raiders", &good, 1, "добыча");
            }
            return;
        }
        let want = c.load.first().cloned().unwrap_or_default();
        let load = &mut self.region.fleet.cars[c.trucks[0]].load;
        let had = want.iter().flatten().count() as i64;
        let mut miss = had - load.iter().flatten().count() as i64 - taken;
        for (x, good) in load.iter_mut().zip(want) {
            if miss > 0 && x.is_none() && good.is_some() {
                *x = good;
                miss -= 1;
            }
        }
    }

    // ----- the wheel -----

    /// `squad_kit {}`: the wheel wrench from the armoured car's tool box.
    pub(super) fn a_squad_kit(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let c = self.region.squads.convoy.clone();
        if c.phase != "mend" {
            return Err("колёса целы".into());
        }
        let box_at = self.squad_box(c.apc);
        if dist(box_at, p) > BOX_REACH {
            return Err("ключ в ящике «Рыси», справа".into());
        }
        self.region.squads.convoy.kit = true;
        let has = self
            .region
            .person
            .things
            .iter()
            .any(|t| t.kind == "wrench" && t.carried());
        if !has {
            let id = self.thing_make("wrench", json!({}), super::super::person::TLoc::Gone);
            // On the belt first: the jack beside it takes both hands.
            let belt = self.thing(&id).and_then(|t| self.stow_place(&t));
            if let Some(to) = belt {
                self.thing_move(&id, to);
            } else if !id.is_empty() {
                self.thing_give(&id);
            }
        }
        self.fact("convoy_kit", json!({}));
        Ok(json!({"kit": true}))
    }

    /// The box with tools on a vehicle's right side, behind the front door.
    pub(super) fn squad_box(&self, i: usize) -> V3 {
        let c = &self.region.fleet.cars[i];
        let w = self.fleet_def(i).map_or(1.3, |d| d.wid * 0.5);
        c.to_system([w + 0.13, 1.36, 0.35])
    }

    /// The wheel that waits for a pair of hands.
    pub(super) fn convoy_wheel(&self) -> Option<V3> {
        let c = &self.region.squads.convoy;
        if c.phase != "mend" {
            return None;
        }
        let i = *c.trucks.get(c.hurt)?;
        let d = self.fleet_def(i)?;
        let w = d.wheels.get(1)?;
        Some(self.region.fleet.cars[i].to_system([w[0] + 0.3, d.radius, w[1]]))
    }

    /// `squad_mend {}`: the next job at the wheel is done (the page leads the
    /// hand for its time).
    pub(super) fn a_squad_mend(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let at = self.convoy_wheel().ok_or("колёса целы")?;
        let far = dist(at, p);
        if far > BOX_REACH {
            return Err(format!("далеко до колеса: {far:.1} м"));
        }
        let c = &self.region.squads.convoy;
        let has = c.kit
            || self
                .region
                .person
                .things
                .iter()
                .any(|t| t.kind == "wrench" && t.carried());
        if !has {
            return Err("нужен ключ: он в ящике «Рыси», справа".into());
        }
        let jobs = self.region.forge.data.nodes.job("tire");
        let of = jobs.len();
        if usize::from(c.mend) >= of {
            return Err("колесо уже стоит".into());
        }
        let least = jobs.get(usize::from(c.mend)).map_or(0.0, |j| j.s * QUICK);
        if self.t - c.mend_t < least && c.mend > 0 {
            return Err("ещё не держится".into());
        }
        if jobs.get(usize::from(c.mend)).is_some_and(|j| j.up) && !self.jack_holds() {
            return Err("колесо под нагрузкой: сначала поднимите машину домкратом".into());
        }
        let i = c.trucks[c.hurt];
        let t = self.t;
        let c = &mut self.region.squads.convoy;
        c.mend += 1;
        c.mend_t = t;
        let n = c.mend;
        self.fact("convoy_mend", json!({"job": n, "of": of}));
        if usize::from(n) >= of {
            let have = self.region.fleet.cars[i].part(WHEEL);
            self.fleet_fix(i, WHEEL, 95 - have);
            if !self.jack_away() {
                self.convoy_say(
                    "Водитель Санчес",
                    "Затянуто! Теперь опустите машину и заберите домкрат.",
                );
            }
        }
        Ok(json!({"job": n, "of": of, "done": usize::from(n) >= of}))
    }

    /// The column goes on to the works.
    fn convoy_go_on(&mut self, fixed: bool) {
        self.jack_release();
        if fixed {
            self.story_done("convoy_fixed");
            self.convoy_say(
                "Водитель Санчес",
                "Держит! По машинам, ждём вас в «Рыси». До мехцеха меньше километра.",
            );
        } else {
            self.story_done("convoy_fixed");
            self.convoy_say(
                "Водительница Ким",
                "Первый не спасти. Идём со мной, до мехцеха немного.",
            );
        }
        let c = self.region.squads.convoy.clone();
        self.squad_call_in(&c.crew);
        self.convoy_phase("on");
        for (k, i) in c.trucks.iter().enumerate() {
            if self.region.fleet.cars[*i].wreck {
                self.region.squads.convoy.docked[k] = true;
            } else {
                self.region.fleet.cars[*i].go = None;
            }
        }
        self.region.fleet.cars[c.apc].go = None;
        let first = usize::from(self.region.fleet.cars[c.trucks[0]].wreck);
        self.convoy_send(first, true);
    }

    // ----- the end -----

    /// A truck stands at its dock: its crates are counted and paid; the loader
    /// takes them off one by one, then the truck drives home.
    fn convoy_unload(&mut self, k: usize) {
        let cfg = self.region.squads.cfg.convoy.clone();
        let i = self.region.squads.convoy.trucks[k];
        self.guest_stand(i, (&cfg.to, DOCKS[k.min(1)]), "hub", "конвой");
        let n = self.region.fleet.cars[i].load.iter().flatten().count() as i64;
        let sum = n * cfg.pay_crate;
        if sum > 0
            && self
                .pay("n:garrison", "player", sum, "конвой: ящики")
                .is_ok()
        {
            self.region.squads.convoy.paid += sum;
        }
        let c = &mut self.region.squads.convoy;
        c.came += n;
        c.docked[k] = true;
        let truck = self.region.fleet.cars[i].id.clone();
        self.fact(
            "convoy_unload",
            json!({"truck": truck, "crates": n, "pay": sum}),
        );
    }

    fn convoy_done(&mut self) {
        let c = self.region.squads.convoy.clone();
        if c.came == 0 {
            self.convoy_fail("Ни один ящик не дошёл. Капитан платит за бой, не за груз.");
            return;
        }
        let cfg = &self.region.squads.cfg.convoy;
        let (each, all) = (cfg.pay_crate, c.load.iter().flatten().flatten().count());
        let job = self
            .region
            .story
            .index("convoy")
            .map_or(0, |i| self.region.story.defs[i].reward.credits);
        self.convoy_say(
            "Капитан заставы",
            &format!(
                "Мехцех принял {} из {all}. {} × {each} = {} кредитов за ящики и {job} за наряд: всего {}. Спасибо, стрелок. С вами доехали.",
                super::raid::boxes(c.came),
                c.came,
                c.paid,
                c.paid + job
            ),
        );
        self.story_done("convoy_done");
        self.convoy_phase("home");
    }

    /// The convoy ends without its cargo: a small pay, the story is open.
    fn convoy_fail(&mut self, text: &str) {
        let pay = self.region.squads.cfg.convoy.pay_lost;
        let fought = self.region.squads.convoy.phase != "road";
        if fought && pay > 0 {
            let _ = self.pay("n:garrison", "player", pay, "конвой: за бой");
        }
        self.convoy_say("Капитан заставы", text);
        self.convoy_open();
        self.fact("story", json!({"story": "convoy", "status": "open"}));
        self.convoy_phase("home");
    }

    /// The story can be taken (again).
    pub(super) fn convoy_open(&mut self) {
        if let Some(i) = self.region.story.index("convoy") {
            let s = &mut self.region.story;
            s.runs[i] = super::super::story::Run {
                status: "open".into(),
                ..super::super::story::Run::default()
            };
            if s.active == Some(i) {
                s.active = None;
            }
        }
    }

    /// After the story: everybody goes home when nobody looks.
    fn convoy_home(&mut self, taken_again: bool) {
        let c = self.region.squads.convoy.clone();
        let t = self.t;
        let riding = self.region.fleet.player.is_some_and(|p| p.0 == c.apc);
        let old = t - c.since;
        // The raiders leave the bend; the trucks go when they are empty.
        if old > 20.0 && c.told & 8 == 0 {
            self.region.squads.convoy.told |= 8;
            let mut bands: Vec<u32> = c
                .foes
                .iter()
                .filter_map(|id| self.region.squads.group(id))
                .map(|k| self.region.squads.groups[k].band)
                .collect();
            bands.dedup();
            for b in bands {
                self.squads_retreat(b);
            }
        }
        let far = |w: &World, i: usize| w.squad_far_from_player(w.region.fleet.cars[i].pos);
        let mut left = 0;
        for i in c.trucks.iter().copied().chain(c.wreck) {
            if self.region.fleet.cars[i].hidden {
                continue;
            }
            let d = far(self, i);
            if d > 420.0 || (d > 160.0 && old > 300.0) {
                self.squad_free_car(i);
            } else {
                left += 1;
            }
        }
        // The soldiers drive the armoured car home when the player left it.
        if riding {
            left += 1;
        } else if let Some(k) = self.region.squads.group(&c.crew) {
            let g = &self.region.squads.groups[k];
            if g.alive() > 0 && c.told & 16 == 0 && old > 25.0 && far(self, c.apc) > 12.0 {
                self.region.squads.convoy.told |= 16;
                let list = [0usize, 1];
                let g = &mut self.region.squads.groups[k];
                g.keep = false;
                g.state = "calm".into();
                for (m, s) in g.men.iter_mut().zip(list) {
                    m.home = Some(s);
                    if m.seat.is_some() {
                        m.seat = Some(s);
                    }
                }
                let (at, _) = self.fleet_at(c.apc);
                let home = self
                    .region
                    .data
                    .node("garrison")
                    .map_or([650.0, 5180.0], |n| n.gate);
                let mut pts = self.squad_way(at, home);
                // On from the gate to its own place in the yard.
                let own = self.region.squads.cfg.convoy.clone();
                let place = self.region.data.node(&own.from).map(|n| n.place.clone());
                if let Some(pl) = place.and_then(|p| self.places.get(&p)) {
                    let yard = own.apc_in.iter();
                    pts.extend(
                        yard.map(|p| self.region.geo.xz(pl.frame.to_system([p[0], 0.0, p[1]]))),
                    );
                }
                let id = c.crew.clone();
                self.squad_order(&id, SquadOrder::Go(pts, 14.0));
                self.region.fleet.cars[c.apc].rented = false;
                self.region.fleet.cars[c.apc].locked = true;
            }
            left += 1;
            let arrived = c.told & 16 != 0 && self.region.fleet.cars[c.apc].go.is_none();
            if far(self, c.apc) > 300.0 && (arrived || old > 400.0) || g_dead(self, &c.crew) {
                self.region.squads.groups.retain(|g| g.id != c.crew);
                self.convoy_park();
            }
        } else if far(self, c.apc) > 150.0 && old > 60.0 {
            self.convoy_park();
        } else {
            left += 1;
        }
        let empty = c.foes.iter().all(|id| {
            self.region
                .squads
                .group(id)
                .is_none_or(|k| self.region.squads.groups[k].alive() == 0)
        });
        if (left == 0 && empty) || taken_again || old > 1200.0 {
            self.convoy_over();
        }
    }

    /// The armoured car stands in its place again.
    fn convoy_park(&mut self) {
        let i = self.region.squads.convoy.apc;
        let Some((s, p)) = self.spot("garrison", "park_1") else {
            return;
        };
        let xz = self.region.geo.xz(p);
        let yaw = s["yaw"].as_f64().unwrap_or(0.0).to_radians() + std::f64::consts::PI;
        self.fleet_place(i, xz[0], xz[1], yaw);
        for x in self.region.fleet.cars[i].seats.iter_mut() {
            x.clear();
        }
        self.fleet_fix(i, "hull", 9999);
        let parts: Vec<String> = self.region.fleet.cars[i].parts.keys().cloned().collect();
        for p in parts {
            self.fleet_fix(i, &p, 100);
        }
        let c = &mut self.region.fleet.cars[i];
        c.rented = false;
        c.locked = true;
        c.engine = false;
    }

    /// Everything of the convoy leaves the world at once.
    pub(super) fn convoy_over(&mut self) {
        self.jack_release();
        let c = std::mem::take(&mut self.region.squads.convoy);
        for id in c.foes.iter().chain([&c.crew]) {
            self.region.squads.groups.retain(|g| {
                // The dead stay where they are: `squads_sweep` takes them.
                g.id != *id || g.alive() == 0
            });
        }
        for i in c.trucks.iter().copied().chain(c.wreck) {
            self.squad_free_car(i);
        }
        for i in 0..self.region.fleet.cars.len() {
            let v = &self.region.fleet.cars[i];
            let used = self.region.squads.groups.iter().any(|g| g.car == Some(i));
            if v.kind == "buggy" && v.id.starts_with("sp_") && !v.hidden && !used {
                self.squad_free_car(i);
            }
        }
    }

    pub(super) fn convoy_json(&self) -> Value {
        let c = &self.region.squads.convoy;
        if c.phase.is_empty() {
            return Value::Null;
        }
        let trucks: Vec<Value> = c
            .trucks
            .iter()
            .enumerate()
            .map(|(k, i)| {
                let v = &self.region.fleet.cars[*i];
                let (xz, _) = self.fleet_at(*i);
                json!({"car": v.id, "name": v.name, "hull": v.hull, "wreck": v.wreck,
                    "crates": v.load.iter().flatten().count(), "x": round1(xz[0]), "z": round1(xz[1]),
                    "docked": c.docked[k], "hurt": k == c.hurt && c.phase == "mend"})
            })
            .collect();
        let foes: usize = c
            .foes
            .iter()
            .filter_map(|id| self.region.squads.group(id))
            .map(|k| self.region.squads.groups[k].alive())
            .sum();
        let mend = self.convoy_wheel().map(|p| {
            json!({"at": p, "kit_at": self.squad_box(c.apc), "job": c.mend,
                "of": self.region.forge.data.nodes.job("tire").len(),
                "kit": c.kit || self.region.person.things.iter().any(|t| t.kind == "wrench" && t.carried())})
        });
        json!({"phase": c.phase, "since": c.since, "trucks": trucks, "foes": foes, "wait": c.wait,
            "car": self.region.fleet.cars[c.apc].id, "taken": c.taken, "came": c.came, "paid": c.paid,
            "mend": mend, "jack": self.jack_json()})
    }
}

/// Is nobody of a group left?
fn g_dead(w: &World, id: &str) -> bool {
    w.region
        .squads
        .group(id)
        .is_none_or(|k| w.region.squads.groups[k].alive() == 0)
}
