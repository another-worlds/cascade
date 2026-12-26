//! The hands of the world: what the district does by itself when the player
//! is somewhere else.
//!
//! The network (net.rs) carries a shortage down the chain by its own rules,
//! but nobody in it mended a pump or took a mine back: without the player the
//! district stopped for good in four hours. Here are those who act, and each
//! of them needs a cause and something out of a real store:
//!
//! * the shift of the icework mends its pump with a part of its own store;
//! * a line that stands dry breaks (a cold furnace, dead seedlings) and is
//!   mended by a crew with a part of the nearest shop that has one;
//! * people without water or food work slower;
//! * the garrison takes the mine back when it has rounds for it, and hungry
//!   raiders take it again; they go for the road that carries what they need;
//! * the port of the settlement and its market are one store: alloy leaves
//!   through it, and what the district lacks comes in through it.
use super::super::World;
use super::net::{LineState, U};
use serde::Deserialize;
use std::collections::BTreeMap;

pub const LIFE_JSON: &str = include_str!("../../../data/mvp-life.json");

#[derive(Clone, Debug, Default, Deserialize)]
pub(super) struct LifeData {
    #[serde(default)]
    pub(super) day: super::day::DayDef,
    pump: PumpCrew,
    faults: Vec<Fault>,
    parts_from: Vec<String>,
    hungry: Hungry,
    mine: MineData,
    raids: RaidsData,
    fights: FightsData,
    port: PortLink,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct PumpCrew {
    first_s: f64,
    wait_s: f64,
    /// The player has the job: so much longer.
    taken_s: f64,
    step_s: f64,
    good: String,
    units: i64,
    /// A person this near has it in hand: the crew does not begin.
    near: f64,
    /// It is mended as it should be: so many lives.
    life_k: f64,
}

/// What a line's machine suffers when it stands without a good.
#[derive(Clone, Debug, Default, Deserialize)]
struct Fault {
    node: String,
    line: String,
    good: String,
    after_s: f64,
    pct: u64,
    part: bool,
    fix_s: f64,
    late_s: f64,
    broke: String,
    wait: String,
    fixed: String,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct Hungry {
    after_s: f64,
    k: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct MineData {
    place: String,
    node: String,
    from: String,
    first_s: f64,
    again_s: f64,
    back_s: f64,
    min_ammo: i64,
    ammo: i64,
    way_s: f64,
    fight_s: f64,
    far: f64,
    win_pct: u64,
    loot: Vec<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct RaidsData {
    needs: Vec<String>,
    empty_k: f64,
    full_k: f64,
    low: f64,
    /// A load worth this much draws them as any other; a dearer one more.
    rich: f64,
    /// What they cannot use goes to a dealer after so long, at this node.
    sell_s: f64,
    fence: String,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
struct FightsData {
    ammo: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct PortLink {
    node: String,
    port: String,
    out: Vec<String>,
    fetch_pct: i64,
    every_s: f64,
    water_dry_s: f64,
    water_ok_pct: i64,
}

/// A line that broke and who mends it.
#[derive(Clone, Debug, Default)]
struct Broken {
    since: f64,
    /// The part is there (the node it came from) and the work ends then.
    until: Option<f64>,
    told: bool,
}

/// A trip of the garrison to the mine, or of the raiders.
#[derive(Clone, Debug, Default)]
struct March {
    /// "", "go", "fight".
    phase: &'static str,
    until: f64,
    /// Not before.
    next: f64,
    raiders: bool,
}

#[derive(Clone, Debug, Default)]
pub struct Life {
    /// Nobody acts: for the tests of one part alone.
    pub off: bool,
    pub(super) d: LifeData,
    /// The shift that is on, counted since the world began (day.rs).
    pub(super) shift: Option<i64>,
    acc: f64,
    dice: u64,
    /// The pump stands since then; the crew's next move.
    pump_t: Option<f64>,
    pump_next: f64,
    pub pump_crew: bool,
    pump_waits: bool,
    /// (node, line) and how long it has been dry.
    dry: BTreeMap<(usize, usize), f64>,
    broken: BTreeMap<(usize, usize), Broken>,
    /// Seconds without water and without food, by node.
    thirst: Vec<[f64; 2]>,
    march: March,
    /// The mine changed hands then.
    held_t: f64,
    link: f64,
    /// Loot that waits for a dealer: (when, the good, crates).
    loot: Vec<(f64, String, f64)>,
    facts: usize,
    /// The council of the settlement has asked for water from the belt.
    pub water_asked: bool,
    pub news: Vec<Deed>,
}

/// What somebody did, for the chronicle: (kind, node, good, text, over).
#[derive(Clone, Debug, Default)]
pub struct Deed {
    pub kind: &'static str,
    pub node: String,
    pub good: String,
    pub text: String,
    /// The key of the event that this one ends or follows.
    pub after: String,
}

impl Life {
    pub fn new() -> Life {
        Life {
            d: serde_json::from_str(LIFE_JSON).unwrap_or_default(),
            ..Life::default()
        }
    }
    pub(super) fn say(
        &mut self,
        kind: &'static str,
        node: &str,
        good: &str,
        text: String,
        after: &str,
    ) {
        self.news.push(Deed {
            kind,
            node: node.into(),
            good: good.into(),
            text,
            after: after.into(),
        });
    }
    /// Is this line broken by a drought?
    pub fn cracked(&self, node: usize, line: usize) -> bool {
        self.broken.contains_key(&(node, line))
    }
}

impl World {
    fn life_roll(&mut self) -> u64 {
        let l = &mut self.region.life;
        l.dice += 1;
        super::super::noise::hash3(self.seed ^ 0x11FE_0001, l.dice as i64, 5, 9) % 100
    }

    /// Metres from the player to a node; far when nobody is there.
    fn life_far(&self, node: &str) -> f64 {
        let Some(e) = self.person_at() else {
            return 1e9;
        };
        let xz = self.region.geo.xz(e);
        (self.region.data.nodes.iter())
            .find(|n| n.id == node)
            .map_or(1e9, |n| (n.pos[0] - xz[0]).hypot(n.pos[1] - xz[1]))
    }

    pub(crate) fn life_tick(&mut self, dt: f64) {
        let l = &mut self.region.life;
        l.acc += dt;
        if l.acc < 1.0 || l.off {
            return;
        }
        let dt = std::mem::take(&mut l.acc);
        if l.thirst.is_empty() {
            l.thirst = vec![[0.0; 2]; self.region.net.nodes.len()];
        }
        self.day_tick();
        self.life_pump();
        self.life_faults(dt);
        self.life_people(dt);
        self.life_mine();
        self.life_port(dt);
        self.life_fence();
    }

    // ----- the pump of the icework -----

    /// The shift's own fitter: he waits a while (somebody may take the job),
    /// takes a part out of the store, and does the same moves as the player.
    fn life_pump(&mut self) {
        let t = self.t;
        let p = &self.region.shift.pump;
        let (works, bad, breaks, taken) = (
            p.works,
            self.pump_bad(),
            p.breaks,
            p.job == "taken" || self.story_active("water"),
        );
        let node = self.region.shift.d.pump.node.clone();
        let d = self.region.life.d.pump.clone();
        let far = self.life_far(&node);
        let l = &mut self.region.life;
        if works {
            if l.pump_crew {
                l.pump_crew = false;
                l.say(
                    "fixed",
                    &node,
                    "water",
                    "Борис Кант сменил узел, насос пошёл".into(),
                    "pump",
                );
            }
            l.pump_t = None;
            l.pump_waits = false;
            return;
        }
        if bad.is_none() && !l.pump_crew {
            return; // sound: the operator starts it (`pump_care`)
        }
        let since = *l.pump_t.get_or_insert(t);
        let wait = if breaks == 0 { d.first_s } else { d.wait_s };
        let wait = if taken { wait.max(d.taken_s) } else { wait };
        if !l.pump_crew {
            if t - since < wait || far < d.near {
                return;
            }
            if self
                .net_take(&node, &d.good, d.units as f64, "ремонт насоса")
                .is_err()
            {
                let l = &mut self.region.life;
                if !l.pump_waits {
                    l.pump_waits = true;
                    l.say(
                        "waits",
                        &node,
                        &d.good,
                        "Слесарь готов чинить насос, но деталей на складе нет".into(),
                        "pump",
                    );
                }
                // The tape and somebody else's part: an hour more.
                if t - since < wait + 3600.0 {
                    return;
                }
            }
            let l = &mut self.region.life;
            l.pump_crew = true;
            l.pump_next = t + d.step_s;
            l.say(
                "crew",
                &node,
                &d.good,
                "Борис Кант взял деталь со склада и вскрывает насос".into(),
                "pump",
            );
            self.pump_job_closed();
            return;
        }
        if t < self.region.life.pump_next {
            return;
        }
        self.region.life.pump_next = t + d.step_s;
        self.pump_crew_step(d.life_k);
    }

    // ----- lines that break when they stand dry -----

    fn life_faults(&mut self, dt: f64) {
        let t = self.t;
        let list = self.region.life.d.faults.clone();
        for f in &list {
            let net = &self.region.net;
            let Some(n) = net.index(&f.node) else {
                continue;
            };
            let (Some(k), Some(g)) = (
                net.nodes[n].lines.iter().position(|l| l.id == f.line),
                net.good(&f.good),
            ) else {
                continue;
            };
            let l = &net.nodes[n].lines[k];
            let key = (n, k);
            let after = format!("line:{}:{}", f.node, f.line);
            if !self.region.life.broken.contains_key(&key) {
                let dry = l.state == LineState::NoInput && l.need.contains(&g);
                let was = self.region.life.dry.entry(key).or_insert(0.0);
                *was = if dry { *was + dt.min(2.0) } else { 0.0 };
                // Once for a drought: the dice fall when the time is out.
                if *was < f.after_s || *was - dt.min(2.0) >= f.after_s {
                    continue;
                }
                if self.life_roll() >= f.pct {
                    continue;
                }
                self.region.net.nodes[n].lines[k].ok = false;
                let l = &mut self.region.life;
                l.broken.insert(
                    key,
                    Broken {
                        since: t,
                        ..Broken::default()
                    },
                );
                l.say("broke", &f.node, &f.good, f.broke.clone(), &after);
                continue;
            }
            // The water has to be back first: nobody lights a dry furnace.
            if self.region.net.nodes[n].stock[g] < U {
                continue;
            }
            let b = self.region.life.broken[&key].clone();
            match b.until {
                None => {
                    let from = if f.part {
                        let mut from = self.region.life.d.parts_from.clone();
                        from.insert(0, f.node.clone());
                        from.into_iter()
                            .find(|x| self.net_take(x, "parts", 1.0, "ремонт линии").is_ok())
                    } else {
                        Some(f.node.clone())
                    };
                    let late = t - b.since > f.late_s;
                    let l = &mut self.region.life;
                    let Some(b) = l.broken.get_mut(&key) else {
                        continue;
                    };
                    if from.is_some() || late {
                        b.until = Some(t + f.fix_s * if from.is_some() { 1.0 } else { 1.5 });
                        if let (true, Some(x)) = (f.part, &from) {
                            let short = |id: &str| {
                                (self.region.data.nodes.iter())
                                    .find(|n| n.id == id)
                                    .map_or(id.to_string(), |n| n.short.clone())
                            };
                            let text = format!("бригада едет с деталью: {}", short(x));
                            self.region.life.say("crew", &f.node, "parts", text, &after);
                        }
                    } else if !b.told {
                        b.told = true;
                        l.say("waits", &f.node, "parts", f.wait.clone(), &after);
                    }
                }
                Some(u) if t >= u => {
                    let line = &mut self.region.net.nodes[n].lines[k];
                    line.ok = true;
                    line.state = LineState::Run;
                    let l = &mut self.region.life;
                    l.broken.remove(&key);
                    l.dry.insert(key, 0.0);
                    l.say("fixed", &f.node, &f.good, f.fixed.clone(), &after);
                }
                Some(_) => {}
            }
        }
    }

    // ----- the people -----

    /// Without water or food for a while a shift works slower.
    fn life_people(&mut self, dt: f64) {
        let h = self.region.life.d.hungry;
        let net = &self.region.net;
        let goods = ["water", "food"].map(|g| net.good(g));
        for n in 0..self.region.net.nodes.len() {
            let mut k = 1.0;
            for (i, g) in goods.iter().enumerate() {
                let Some(g) = *g else { continue };
                let node = &self.region.net.nodes[n];
                let none = node.cap[g] > 0 && node.stock[g] < U / 5;
                let w = &mut self.region.life.thirst[n][i];
                *w = if none {
                    *w + dt
                } else {
                    (*w - 4.0 * dt).max(0.0)
                };
                if *w > h.after_s {
                    *w = w.min(h.after_s * 1.5);
                    k *= h.k;
                }
            }
            let was = self.region.net.nodes[n].hands;
            if (was - k).abs() < 1e-9 {
                continue;
            }
            self.region.net.nodes[n].hands = k;
            let id = self.region.net.nodes[n].id.clone();
            if self.region.net.nodes[n].lines.is_empty() {
                continue;
            }
            let l = &mut self.region.life;
            let good = if l.thirst[n][0] > h.after_s {
                "water"
            } else {
                "food"
            };
            if k < was {
                let text = format!("смена работает в {} % силы", (k * 100.0).round());
                l.say("slow", &id, good, text, &format!("short:{id}:{good}"));
            } else if k == 1.0 {
                l.say(
                    "fast",
                    &id,
                    "",
                    "смена снова работает в полную силу".into(),
                    &format!("slow:{id}"),
                );
            }
        }
    }

    // ----- the mine -----

    fn life_mine(&mut self) {
        let t = self.t;
        let d = self.region.life.d.mine.clone();
        let Some(o) = self.fight.outposts.iter().position(|o| o.place == d.place) else {
            return;
        };
        let held = !self.fight.outposts[o].cleared;
        let far = self.life_far(&d.node);
        let taken =
            (self.fight.missions.iter()).any(|m| m.target == d.place && m.status == "accepted");
        let m = self.region.life.march.clone();
        match m.phase {
            "" => {
                if t < m.next || far < d.far || taken {
                    return;
                }
                let since = t - self.region.life.held_t;
                if held {
                    let first = self.region.life.held_t == 0.0;
                    let ripe = since > if first { d.first_s } else { d.again_s };
                    if !ripe {
                        return;
                    }
                    if self.net_stock(&d.from, "ammo") < d.min_ammo as f64 {
                        let text = "Рудник отбить нечем: в казарме почти нет зарядов".to_string();
                        self.region.life.say("waits", &d.from, "ammo", text, "mine");
                        self.region.life.march.next = t + 1800.0;
                        return;
                    }
                    let _ = self.net_take(&d.from, "ammo", d.ammo as f64, "на рудник");
                } else if since < d.back_s || self.life_hunger().0 > self.region.life.d.raids.low {
                    return;
                }
                let raiders = !held;
                let l = &mut self.region.life;
                l.march = March {
                    phase: "go",
                    until: t + d.way_s,
                    next: 0.0,
                    raiders,
                };
                if raiders {
                    l.say(
                        "march",
                        &d.node,
                        "",
                        "«Ржавые» идут на рудник: у них пустой склад".into(),
                        "hunger",
                    );
                } else {
                    l.say(
                        "march",
                        &d.node,
                        "",
                        "Отделение «Кордона» выехало отбивать рудник".into(),
                        "mine",
                    );
                }
            }
            "go" if t >= m.until => {
                if far < d.far {
                    // The player got there first: it is his fight.
                    self.region.life.march = March {
                        next: t + 900.0,
                        ..March::default()
                    };
                    return;
                }
                let l = &mut self.region.life;
                l.march.phase = "fight";
                l.march.until = t + d.fight_s;
                l.say("fight", &d.node, "", "Стрельба на руднике".into(), "mine");
            }
            "fight" if t >= m.until => {
                let win = self.life_roll() < d.win_pct;
                self.region.life.march = March {
                    next: t + 600.0,
                    ..March::default()
                };
                if m.raiders && !held {
                    self.life_mine_falls(o, &d);
                } else if held && win {
                    self.region.life.held_t = t;
                    self.fight_free(o);
                    self.region.life.say(
                        "freed",
                        &d.node,
                        "",
                        "Рудник отбит, смена спускается в забой".into(),
                        "mine",
                    );
                } else if held {
                    self.region.life.held_t = t;
                    self.region.life.say(
                        "beaten",
                        &d.node,
                        "",
                        "Отделение отошло от рудника с ранеными".into(),
                        "mine",
                    );
                }
            }
            _ => {}
        }
    }

    /// The raiders hold it again, and what the shift lived on goes to them.
    fn life_mine_falls(&mut self, o: usize, d: &MineData) {
        self.region.life.held_t = self.t;
        self.fight_falls(o);
        let mut got = 0.0;
        for g in &d.loot {
            let have = self.net_stock(&d.node, g).floor();
            if have >= 1.0 && self.net_take(&d.node, g, have, "«Ржавые»").is_ok() {
                got += self.net_give("raiders", g, have, "добыча с рудника");
            }
        }
        let text = format!(
            "«Ржавые» снова держат рудник и забрали припасы смены: {}",
            super::squads::boxes(got as i64)
        );
        self.region.life.say("taken", &d.node, "", text, "mine");
    }

    // ----- the raiders -----

    /// How full the raiders' store is of what they live on (0…1, the mean of
    /// those goods), and the emptiest of them.
    pub(crate) fn life_hunger(&self) -> (f64, String) {
        let list: Vec<(f64, &String)> = (self.region.life.d.raids.needs.iter())
            .map(|g| {
                let (have, cap) = self.region.net.store("raiders", g);
                (have as f64 / cap.max(1) as f64, g)
            })
            .collect();
        let mean = list.iter().map(|x| x.0).sum::<f64>() / list.len().max(1) as f64;
        (list.iter().min_by(|a, b| a.0.total_cmp(&b.0)))
            .map_or((1.0, String::new()), |x| (mean, x.1.clone()))
    }

    /// What the raiders have too little of now.
    pub(crate) fn life_wants(&self) -> Vec<String> {
        let d = &self.region.life.d.raids;
        (d.needs.iter())
            .filter(|g| {
                let (have, cap) = self.region.net.store("raiders", g);
                (have as f64) < d.low * cap as f64
            })
            .cloned()
            .collect()
    }

    /// The rest between two raids is short for the hungry, long for the fed.
    pub(crate) fn life_raid_k(&self) -> f64 {
        let d = &self.region.life.d.raids;
        let share = self.life_hunger().0.clamp(0.0, 1.0);
        d.empty_k + (d.full_k - d.empty_k) * share
    }

    /// How much a load draws them: what it is worth, up to three times.
    pub(crate) fn life_greed(&self, good: &str, units: i64) -> f64 {
        let rich = self.region.life.d.raids.rich.max(1.0);
        let worth = (self.region.net.usual(good).0 * units) as f64 / rich;
        let need = if self.life_wants().iter().any(|g| g == good) {
            1.5
        } else {
            0.0
        };
        worth.min(3.0) + need
    }

    /// The shadow trade: what the raiders took and cannot use comes to the
    /// market through a dealer, at half its price, and for that money they
    /// take rounds. Every crate is the one that was robbed.
    fn life_fence(&mut self) {
        let t = self.t;
        let d = self.region.life.d.raids.clone();
        let from = self.region.life.facts.min(self.facts.len());
        let new: Vec<(String, f64)> = (self.facts[from..].iter())
            .filter(|f| f.kind == "cargo_lost" && f.data["by"] == "добыча")
            .filter_map(|f| {
                Some((
                    f.data["good"].as_str()?.to_string(),
                    f.data["units"].as_f64()?,
                ))
            })
            .collect();
        self.region.life.facts = self.facts.len();
        for (good, n) in new {
            let loot = &mut self.region.life.loot;
            match loot.iter_mut().find(|x| x.1 == good && x.0 > t) {
                Some(x) => x.2 += n,
                None => loot.push((t + d.sell_s, good, n)),
            }
        }
        let Some(i) = self.region.life.loot.iter().position(|x| x.0 <= t) else {
            return;
        };
        let (_, good, n) = self.region.life.loot.remove(i);
        let sold = self.net_give(&d.fence, &good, n, "скупщик");
        if sold < 0.5 {
            return;
        }
        let sum = (self.region.net.usual(&good).0 as f64 * sold / 2.0).round() as i64;
        let _ = self.pay(&format!("n:{}", d.fence), "n:raiders", sum, "скупщик");
        let one = self.region.net.usual("ammo").0.max(1);
        let rounds = (sum / one).min(self.net_stock(&d.fence, "ammo") as i64);
        let name =
            (self.region.data.goods.get(&good)).map_or(good.clone(), |g| g.short.to_lowercase());
        let mut text = format!("скупщик выложил добычу «Ржавых» за полцены: {name} × {sold:.0}");
        if rounds > 0
            && self
                .net_take(&d.fence, "ammo", rounds as f64, "скупщик")
                .is_ok()
        {
            let got = self.net_give("raiders", "ammo", rounds as f64, "скупщик");
            let back = rounds as f64 - got;
            if back > 0.0 {
                self.net_give(&d.fence, "ammo", back, "скупщик");
            }
            let cost = (got * one as f64).round() as i64;
            let _ = self.pay("n:raiders", &format!("n:{}", d.fence), cost, "заряды");
            text.push_str(&format!(", на выручку им ушло зарядов: {got:.0}"));
        }
        self.region.life.say("sells", &d.fence, &good, text, "");
    }

    /// A patrol spends rounds in a fight; false: it has none and stays.
    pub(crate) fn life_rounds(&mut self) -> bool {
        let n = self.region.life.d.fights.ammo;
        n <= 0.0
            || self
                .net_take("garrison", "ammo", n, "бой на дороге")
                .is_ok()
    }

    // ----- the port and the settlement are one store -----

    fn life_port(&mut self, dt: f64) {
        let t = self.t;
        let l = &mut self.region.life;
        l.link += dt;
        if l.link < l.d.port.every_s {
            return;
        }
        l.link = 0.0;
        let d = l.d.port.clone();
        for g in &d.out {
            // Alloy of the district leaves through the port.
            let have = self.region.net.store(&d.node, g).0 / U;
            let n = have.min(self.lanes.room(&d.port, g)).min(2);
            if n > 0 && self.net_take(&d.node, g, n as f64, "в порт").is_ok() {
                self.lanes.dock_in(&d.port, g, n);
            }
        }
        // Water is dear to carry by boat: the council asks for it only when
        // the taps have stood dry for long.
        let (have, cap) = self.region.net.store(&d.node, "water");
        let i = self.region.net.index(&d.node);
        let dry = i.is_some_and(|i| self.region.life.thirst[i][0] > 0.0) || have * 100 < cap * 15;
        let l = &mut self.region.life;
        let since = l.dry.entry((usize::MAX, 0)).or_insert(0.0);
        *since = if dry { *since + d.every_s } else { 0.0 };
        if !l.water_asked && *since >= d.water_dry_s {
            l.water_asked = true;
            l.say(
                "asks",
                &d.node,
                "water",
                "Совет Купола заказал воду с пояса: краны сухие больше часа".into(),
                &format!("short:{}:water", d.node),
            );
            self.lanes.wants(&d.port, "water", true);
        } else if l.water_asked && have * 100 > cap * d.water_ok_pct {
            l.water_asked = false;
            self.lanes.wants(&d.port, "water", false);
        }
        let _ = t;
        for (g, n) in self.lanes.dock_has(&d.port) {
            if d.out.contains(&g) {
                continue;
            }
            let (have, cap) = self.region.net.store(&d.node, &g);
            if cap > 0 && have * 100 < cap * d.fetch_pct && n >= 1 {
                let went = (self.net_give(&d.node, &g, 1.0, "со склада порта") * U as f64).round();
                self.lanes.dock_out(&d.port, &g, went as i64);
            }
        }
    }
}

impl World {
    /// Who works where now, for the page: the fitter at the pump, and at
    /// which hatch.
    pub(crate) fn life_json(&self) -> serde_json::Value {
        let l = &self.region.life;
        let p = &self.region.shift.pump;
        let hatch = (p.hatches.iter().position(|h| h.open)).or_else(|| self.pump_bad());
        serde_json::json!({"pump": {"crew": l.pump_crew, "hatch": hatch}, "water_asked": l.water_asked,
            "march": l.march.phase, "raiders": l.march.raiders})
    }
}

#[cfg(test)]
mod tests;
