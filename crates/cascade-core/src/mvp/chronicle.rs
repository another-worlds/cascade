//! The chronicle of the world: what happened, where, from what and to whom.
//!
//! It makes nothing happen. It watches the district (`region/net.rs`,
//! `region/life.rs`) and the ports (`lanes.rs`) once a second and writes down
//! a change with its cause: a dry tap goes back to the pump that stands, a
//! robbed boat goes on to the shop that has no metal. The cause is another
//! entry, so a chain can be followed from both ends. The debugger's screen
//! «Мир» shows it, `examples/mvp_chronicle.rs` prints it.
use super::World;
use super::region::net::{LineState, Phase, U};
use serde::Serialize;
use serde_json::{Map, Value, json};
use std::collections::{BTreeMap, VecDeque};

/// Entries that are kept.
const KEEP: usize = 1_000;
/// A stop shorter than this is a stutter, not an event, seconds.
const STOP_S: f64 = 50.0;
/// A lost load is felt so long after it, seconds.
const FELT_S: f64 = 1_800.0;
/// Under this share of a store it is a shortage, over the other one it is
/// over, percent.
const LOW: i64 = 12;
const FINE: i64 = 30;

/// One event.
#[derive(Clone, Debug, Default, Serialize)]
pub struct Entry {
    pub id: u64,
    /// World time, seconds; below zero: before the day began.
    pub t: f64,
    pub kind: String,
    /// `node`: a node of the district, `port`: a port, `road`: on a road.
    pub level: &'static str,
    pub place: String,
    /// Its short name.
    pub name: String,
    pub good: String,
    pub text: String,
    /// The entry that it came from.
    pub why: Option<u64>,
    /// How many live and work there.
    pub people: i64,
    /// Where it is on the ground, district metres.
    pub at: Option<[f64; 2]>,
    /// When it was over.
    pub over: Option<f64>,
    /// 0 a trip that came in, 1 an event, 2 one that many feel.
    pub weight: u8,
}

/// A line as it was seen last.
#[derive(Clone, Debug, Default)]
struct Seen {
    stands: bool,
    since: f64,
    told: bool,
}

#[derive(Clone, Debug, Default)]
pub struct Chronicle {
    pub list: VecDeque<Entry>,
    next: u64,
    /// What goes on now: the key of a state and its entry.
    open: BTreeMap<String, u64>,
    /// Loads that did not come: (time, the receiver's key, the entry).
    lost: VecDeque<(f64, String, u64)>,
    lines: BTreeMap<(usize, usize), Seen>,
    /// Stores that have just turned: the key and since when.
    near: BTreeMap<String, f64>,
    /// Who was on his way with a load: the trucks, then the boats.
    away: Vec<bool>,
    facts: usize,
    trips: f64,
    acc: f64,
    begun: bool,
    /// The last sign of life, and the longest silence so far.
    pub last: f64,
    pub silence: f64,
}

impl Chronicle {
    fn put(&mut self, mut e: Entry) -> u64 {
        self.next += 1;
        e.id = self.next;
        self.silence = self.silence.max(e.t - self.last);
        self.last = self.last.max(e.t);
        self.list.push_back(e);
        if self.list.len() > KEEP {
            // What still goes on stays: its followers point at it.
            let open: Vec<u64> = self.open.values().copied().collect();
            if let Some(i) = self.list.iter().position(|e| !open.contains(&e.id)) {
                self.list.remove(i);
            }
        }
        self.next
    }
    fn begin(&mut self, key: &str, e: Entry) -> u64 {
        let id = self.put(e);
        self.open.insert(key.into(), id);
        id
    }
    /// The state is over; the entry that began it.
    fn end(&mut self, key: &str, t: f64) -> Option<u64> {
        let id = self.open.remove(key)?;
        if let Some(e) = self.list.iter_mut().find(|e| e.id == id) {
            e.over = Some(t);
        }
        Some(id)
    }
    /// What goes on under this key: `line:NODE:LINE`, `short:NODE:GOOD`,
    /// `short:p:PORT:GOOD`, `slow:NODE`, `mine`, `hunger`.
    pub fn is_open(&self, key: &str) -> Option<u64> {
        self.open.get(key).copied()
    }
    pub fn get(&self, id: u64) -> Option<&Entry> {
        self.list.iter().find(|e| e.id == id)
    }
    /// From an event back to where it began.
    pub fn chain(&self, id: u64) -> Vec<&Entry> {
        let mut out: Vec<&Entry> = Vec::new();
        let mut at = Some(id);
        while let Some(e) = at.and_then(|i| self.get(i)) {
            if out.iter().any(|x| x.id == e.id) || out.len() > 24 {
                break;
            }
            out.push(e);
            at = e.why;
        }
        out
    }
    /// Would `why` as the cause of an entry under `key` close a ring?
    fn free(&self, why: Option<u64>, key: &str) -> Option<u64> {
        let mine = self.is_open(key);
        why.filter(|w| mine.is_none_or(|m| !self.chain(*w).iter().any(|e| e.id == m)))
    }
    fn missed(&self, key: &str, t: f64) -> Option<u64> {
        (self.lost.iter().rev())
            .find(|x| x.1 == key && t - x.0 < FELT_S)
            .map(|x| x.2)
    }
}

impl World {
    /// An entry about a node of the district.
    fn at_node(&self, kind: &str, node: &str, good: &str, text: String, why: Option<u64>) -> Entry {
        let n = self.region.data.nodes.iter().find(|n| n.id == node);
        Entry {
            t: self.t,
            kind: kind.into(),
            level: "node",
            place: node.into(),
            name: n.map_or(node.into(), |n| n.short.clone()),
            good: good.into(),
            text,
            why,
            people: n.map_or(0, |n| n.people),
            at: n.map(|n| n.gate),
            weight: 1,
            ..Entry::default()
        }
    }
    fn at_port(&self, kind: &str, port: &str, good: &str, text: String, why: Option<u64>) -> Entry {
        let p = self.lanes.port(port);
        Entry {
            t: self.t,
            kind: kind.into(),
            level: "port",
            place: port.into(),
            name: p.map_or(port.into(), |p| self.lanes.ports[p].name.clone()),
            good: good.into(),
            text,
            why,
            weight: 1,
            ..Entry::default()
        }
    }
    fn good_name(&self, good: &str) -> String {
        let g = self.region.data.goods.get(good);
        g.map_or(good.into(), |g| g.short.to_lowercase())
    }
    fn node_short(&self, id: &str) -> String {
        let n = self.region.data.nodes.iter().find(|n| n.id == id);
        n.map_or(id.into(), |n| n.short.clone())
    }
    fn road_name(&self, id: &str) -> String {
        let r = self.region.data.roads.iter().find(|r| r.id == id);
        r.map_or_else(|| "во дворе".into(), |r| r.name.clone())
    }
    fn port_short(&self, id: &str) -> String {
        let p = self.lanes.port(id);
        p.map_or(id.into(), |p| self.lanes.ports[p].short.clone())
    }

    pub(crate) fn chronicle_tick(&mut self, dt: f64) {
        self.chronicle.acc += dt;
        if self.chronicle.acc < 1.0 || !self.region.on {
            return;
        }
        self.chronicle.acc = 0.0;
        if !self.chronicle.begun {
            self.chronicle.begun = true;
            self.chronicle_opens();
        }
        self.chronicle_facts();
        self.chronicle_trips();
        self.chronicle_deeds();
        self.chronicle_lines();
        self.chronicle_stores();
        self.chronicle_ports();
        self.chronicle_hunger();
        let t = self.t;
        let c = &mut self.chronicle;
        while c.lost.front().is_some_and(|x| t - x.0 > FELT_S) {
            c.lost.pop_front();
        }
        c.silence = c.silence.max(t - c.last);
    }

    /// What stood before the day began.
    fn chronicle_opens(&mut self) {
        let t = self.t;
        self.chronicle.trips = t;
        for (i, n) in self.region.net.nodes.iter().enumerate() {
            for k in 0..n.lines.len() {
                let seen = Seen {
                    since: t,
                    ..Seen::default()
                };
                self.chronicle.lines.insert((i, k), seen);
            }
        }
        let held = (self.fight.outposts.iter()).any(|o| o.place == "outpost" && !o.cleared);
        if held {
            let text = "рудник держат «Ржавые», руду не везут".to_string();
            let mut e = self.at_node("taken", "outpost", "", text, None);
            (e.t, e.weight) = (-7_200.0, 2);
            self.chronicle.begin("mine", e);
        }
        if !self.region.shift.pump.works && self.pump_bad().is_some() {
            let text = "встал насос: воды округу не дают".to_string();
            let mut e = self.at_node("broke", "icework", "water", text, None);
            (e.t, e.weight) = (-1_500.0, 2);
            self.chronicle.begin("line:icework:melt", e);
        }
        (self.chronicle.last, self.chronicle.silence) = (t, 0.0);
    }

    // ----- what the other parts have said -----

    fn chronicle_facts(&mut self) {
        const KINDS: [&str; 9] = [
            "truck_broken",
            "raid",
            "lane_robbed",
            "lane_landed",
            "patrol_stays",
            "truck_lost",
            "pump_broke",
            "pump_runs",
            "outpost_cleared",
        ];
        let from = self.chronicle.facts.min(self.facts.len());
        let new: Vec<(String, Value)> = (self.facts[from..].iter())
            .filter(|f| KINDS.contains(&f.kind.as_str()))
            .map(|f| (f.kind.clone(), f.data.clone()))
            .collect();
        self.chronicle.facts = self.facts.len();
        for (kind, d) in new {
            self.chronicle_fact(&kind, &d);
        }
    }

    fn chronicle_fact(&mut self, kind: &str, d: &Value) {
        let t = self.t;
        let s = |k: &str| d[k].as_str().unwrap_or("").to_string();
        let units = d["units"].as_i64().unwrap_or(0);
        match kind {
            "truck_broken" => self.chronicle_stuck(&s("call")),
            "raid" => self.chronicle_raid(d),
            "truck_lost" => {
                let road = self.road_name(&s("road"));
                let text = format!("«Вол» не дошёл, {road}: {}", s("why"));
                let mut e = self.at_node("lost", "hub", "", text, None);
                e.level = "road";
                e.at = (d["at"][0].as_f64().zip(d["at"][1].as_f64())).map(|p| [p.0, p.1]);
                self.chronicle.put(e);
            }
            "patrol_stays" => {
                let why = self.chronicle.is_open("short:garrison:ammo");
                let text = "патруль не вышел на вызов: нет зарядов".to_string();
                let e = self.at_node("stays", "garrison", "ammo", text, why);
                self.chronicle.put(e);
            }
            "pump_broke" => {
                let text = "насос встал: со льдом пошла порода".to_string();
                let e = self.at_node("broke", "icework", "water", text, None);
                self.chronicle
                    .begin("line:icework:melt", Entry { weight: 2, ..e });
            }
            "pump_runs" if d["crew"] != true => {
                let why = self.chronicle.end("line:icework:melt", t);
                let text = "насос пущен, вода пошла".to_string();
                let e = self.at_node("fixed", "icework", "water", text, why);
                self.chronicle.put(Entry { weight: 2, ..e });
            }
            "outpost_cleared"
                if self.chronicle.is_open("mine").is_some()
                    && !self.region.life.news.iter().any(|n| n.kind == "freed") =>
            {
                let why = self.chronicle.end("mine", t);
                let text = "рудник свободен, смена спускается в забой".to_string();
                let e = self.at_node("freed", "outpost", "", text, why);
                self.chronicle.put(Entry { weight: 2, ..e });
            }
            "lane_robbed" => {
                let (to, good) = (s("to"), s("good"));
                let text = format!(
                    "рейс «{}» ограблен: {} × {units}, {} → {}",
                    s("boat"),
                    self.good_name(&good),
                    self.port_short(&s("from")),
                    self.port_short(&to)
                );
                let e = self.at_port("robbed", &to, &good, text, None);
                let n = self.chronicle.put(e);
                let key = format!("p:{to}:{good}");
                self.chronicle.lost.push_back((t, key, n));
            }
            "lane_landed" => {
                let (to, good) = (s("to"), s("good"));
                let text = format!(
                    "пришёл рейс «{}»: {} × {units}, {} → {}",
                    s("boat"),
                    self.good_name(&good),
                    self.port_short(&s("from")),
                    self.port_short(&to)
                );
                let why = self.chronicle.is_open(&format!("short:p:{to}:{good}"));
                let e = self.at_port("landed", &to, &good, text, why);
                self.chronicle.put(Entry { weight: 0, ..e });
            }
            _ => {}
        }
    }

    /// A truck stands on the road with somebody's load.
    fn chronicle_stuck(&mut self, id: &str) {
        let Some(c) = self.region.calls.list.iter().find(|c| c.id == id).cloned() else {
            return;
        };
        let road = self.road_name(&c.road);
        let load = if c.units > 0 {
            format!("{} × {}", self.good_name(&c.good), c.units)
        } else {
            "пустой".into()
        };
        let text = format!("«Вол» ({load}) встал, {road}: {}", c.why);
        let mut e = self.at_node("stuck", &c.to, &c.good, text, None);
        (e.level, e.at) = ("road", Some(c.at));
        let n = self.chronicle.begin(&format!("call:{id}"), e);
        if c.units > 0 {
            let key = format!("{}:{}", c.to, c.good);
            self.chronicle.lost.push_back((self.t, key, n));
        }
    }

    /// The trips of the district that came in, and the trucks that stood and
    /// drive again.
    fn chronicle_trips(&mut self) {
        let t = self.t;
        let last = self.chronicle.trips;
        let net = &self.region.net;
        let new: Vec<_> = net.trips.iter().filter(|x| x.t > last).copied().collect();
        for x in new {
            self.chronicle.trips = self.chronicle.trips.max(x.t);
            let net = &self.region.net;
            let (a, b, g) = (
                net.nodes[x.from].id.clone(),
                net.nodes[x.to].id.clone(),
                net.goods[x.good].clone(),
            );
            let text = format!(
                "пришёл «Вол»: {} × {}, {} → {}",
                self.good_name(&g),
                x.n,
                self.node_short(&a),
                self.node_short(&b)
            );
            let why = self.chronicle.is_open(&format!("short:{b}:{g}"));
            let e = self.at_node("landed", &b, &g, text, why);
            self.chronicle.put(Entry { weight: 0, ..e });
        }
        self.chronicle_leaves();
        let stood: Vec<String> = (self.chronicle.open.keys())
            .filter_map(|k| k.strip_prefix("call:"))
            .filter(|id| !self.region.calls.list.iter().any(|c| c.id == **id))
            .map(str::to_string)
            .collect();
        for id in stood {
            let was = self.chronicle.end(&format!("call:{id}"), t);
            let Some(w) = was.and_then(|i| self.chronicle.get(i).cloned()) else {
                continue;
            };
            let min = ((t - w.t) / 60.0).round().max(1.0);
            let text = format!("«Вол» поехал дальше, простоял {min:.0} мин");
            let mut e = self.at_node("goes", &w.place, &w.good, text, Some(w.id));
            (e.level, e.at) = ("road", w.at);
            self.chronicle.put(e);
        }
    }

    /// Trucks and boats that have just left with a load.
    fn chronicle_leaves(&mut self) {
        let net = &self.region.net;
        let trucks = net.trucks.iter().map(|t| {
            let h = t.haul.filter(|_| t.phase == Phase::ToDrop)?;
            let id = |n: usize| net.nodes[n].id.clone();
            Some((
                false,
                id(h.from),
                id(h.to),
                net.goods[h.good].clone(),
                h.n as i64,
            ))
        });
        let l = &self.lanes;
        let boats = l.boats.iter().map(|b| {
            let h = b.haul.filter(|_| b.phase == super::lanes::Phase::Fly)?;
            let id = |p: usize| l.ports[p].id.clone();
            Some((true, id(h.from), id(h.to), l.goods[h.good].clone(), h.n))
        });
        let now: Vec<_> = trucks.chain(boats).collect();
        let was = std::mem::take(&mut self.chronicle.away);
        self.chronicle.away = now.iter().map(Option::is_some).collect();
        if was.len() != now.len() {
            return;
        }
        let new = now.into_iter().zip(was).filter(|x| !x.1);
        for (port, from, to, good, n) in new.filter_map(|x| x.0) {
            let what = self.good_name(&good);
            let e = if port {
                let (a, b) = (self.port_short(&from), self.port_short(&to));
                self.at_port(
                    "leaves",
                    &from,
                    &good,
                    format!("вышла лодка: {what} × {n}, {a} → {b}"),
                    None,
                )
            } else {
                let (a, b) = (self.node_short(&from), self.node_short(&to));
                self.at_node(
                    "leaves",
                    &from,
                    &good,
                    format!("вышел «Вол»: {what} × {n}, {a} → {b}"),
                    None,
                )
            };
            self.chronicle.put(Entry { weight: 0, ..e });
        }
    }

    fn chronicle_raid(&mut self, d: &Value) {
        let t = self.t;
        let id = d["id"].as_u64().unwrap_or(0);
        let key = format!("raid:{id}");
        let Some((site, to, mut good, mut units)) = self.raid_seen(id) else {
            return;
        };
        // By the end the bed is empty: the beginning knows what was on it.
        if let Some(e) = self
            .chronicle
            .is_open(&key)
            .and_then(|i| self.chronicle.get(i))
        {
            good.clone_from(&e.good);
            units = units.max(1);
        }
        let at = d["x"].as_f64().zip(d["z"].as_f64()).map(|x| [x.0, x.1]);
        let what = if good.is_empty() {
            "груз".to_string()
        } else {
            format!("{} × {units}", self.good_name(&good))
        };
        match d["phase"].as_str().unwrap_or("") {
            "warn" => {
                let why = self.chronicle.is_open("hunger");
                let need: Vec<String> = (self.life_wants().iter())
                    .map(|g| self.good_name(g))
                    .collect();
                let need = if need.is_empty() {
                    String::new()
                } else {
                    format!(", у них кончается: {}", need.join(", "))
                };
                let text = format!("«{site}»: «Ржавые» ждут «Вола» ({what}){need}");
                let mut e = self.at_node("ambush", &to, &good, text, why);
                (e.level, e.at) = ("road", at);
                self.chronicle.begin(&key, e);
            }
            "leave" => {
                let how = d["outcome"].as_str().unwrap_or("");
                let robbed = how != "saved";
                let why = self.chronicle.end(&key, t);
                let whose = self.node_short(&to);
                let text = match how {
                    "saved" => format!("«{site}»: грузовик отбит ({what})"),
                    "robbed" => format!("«{site}»: груз унесли ({what}), его ждали: {whose}"),
                    _ => format!("«{site}»: грузовик сгорел ({what}), его ждали: {whose}"),
                };
                let kind = if robbed { "robbed" } else { "saved" };
                let mut e = self.at_node(kind, &to, &good, text, why);
                (e.level, e.at) = ("road", at);
                let n = self.chronicle.put(e);
                if robbed {
                    self.chronicle
                        .lost
                        .push_back((t, format!("{to}:{good}"), n));
                }
            }
            _ => {}
        }
    }

    /// The deeds of those who act without the player (life.rs).
    fn chronicle_deeds(&mut self) {
        let t = self.t;
        for d in std::mem::take(&mut self.region.life.news) {
            let key = match d.after.as_str() {
                "pump" => "line:icework:melt",
                k => k,
            };
            let why = self.chronicle.is_open(key);
            let e = self.at_node(d.kind, &d.node, &d.good, d.text, why);
            match d.kind {
                // The line stood already: now for a worse reason.
                "broke" => {
                    let why = why.or_else(|| self.why_short(&d.node, &d.good));
                    self.chronicle.end(key, t);
                    self.chronicle.begin(
                        key,
                        Entry {
                            why,
                            weight: 2,
                            ..e
                        },
                    );
                }
                "fixed" | "freed" => {
                    self.chronicle.end(key, t);
                    self.chronicle.put(Entry { weight: 2, ..e });
                }
                "taken" => {
                    let why = self.chronicle.is_open("hunger");
                    self.chronicle.begin(
                        "mine",
                        Entry {
                            why,
                            weight: 2,
                            ..e
                        },
                    );
                }
                "slow" => {
                    self.chronicle.begin(&format!("slow:{}", d.node), e);
                }
                "fast" => {
                    self.chronicle.end(key, t);
                    self.chronicle.put(e);
                }
                // The dealer's goods came off somebody's truck.
                "sells" => {
                    let from = self.chronicle.list.iter().rev();
                    let why = from.filter(|x| x.kind == "robbed" && x.level == "road");
                    let why = why.filter(|x| x.good == d.good).map(|x| x.id).next();
                    self.chronicle.put(Entry { why, ..e });
                }
                _ => {
                    self.chronicle.put(e);
                }
            }
        }
    }

    // ----- what stands and what runs out -----

    fn chronicle_lines(&mut self) {
        for i in 0..self.region.net.nodes.len() {
            if self.region.net.nodes[i].captured {
                continue;
            }
            for k in 0..self.region.net.nodes[i].lines.len() {
                self.chronicle_line(i, k);
            }
        }
    }

    fn chronicle_line(&mut self, i: usize, k: usize) {
        let t = self.t;
        let net = &self.region.net;
        let l = &net.nodes[i].lines[k];
        let id = net.nodes[i].id.clone();
        let key = format!("line:{id}:{}", l.id);
        let (state, name) = (l.state, l.name.clone());
        let need: Vec<String> = l.need.iter().map(|g| net.goods[*g].clone()).collect();
        let stands = matches!(state, LineState::NoInput | LineState::Full);
        let s = self.chronicle.lines.entry((i, k)).or_default();
        if state == LineState::Broken {
            // Who broke it and who mends it say so themselves.
            (s.stands, s.told, s.since) = (false, false, t);
            return;
        }
        if s.stands != stands {
            (s.stands, s.since) = (stands, t);
        }
        if t - s.since < STOP_S || stands == s.told {
            return;
        }
        s.told = stands;
        if !stands {
            let Some(why) = self.chronicle.end(&key, t) else {
                return;
            };
            let was = self.chronicle.get(why).cloned().unwrap_or_default();
            let min = (t - was.t) / 60.0;
            let text = format!("{name}: снова в работе, простой {min:.0} мин");
            let mut e = self.at_node("runs", &id, "", text, Some(why));
            e.weight = was.weight;
            self.chronicle.put(e);
            return;
        }
        if state == LineState::Full {
            // A full store is rest, not trouble.
            let e = self.at_node("full", &id, "", format!("{name}: склад полон, ждут"), None);
            self.chronicle.begin(&key, Entry { weight: 0, ..e });
            return;
        }
        let good = need.first().cloned().unwrap_or_default();
        let why = (self.chronicle.is_open(&format!("short:{id}:{good}")))
            .or_else(|| self.why_short(&id, &good));
        let list: Vec<String> = need.iter().map(|g| self.good_name(g)).collect();
        let text = format!("{name}: простой, нет: {}", list.join(", "));
        let e = self.at_node("stands", &id, &good, text, why);
        self.chronicle.begin(&key, e);
    }

    /// Why a node waits for a good: a load that did not come, a line that
    /// stands, a mine in other hands, an empty hub, an empty port.
    fn why_short(&self, node: &str, good: &str) -> Option<u64> {
        let c = &self.chronicle;
        if let Some(x) = c.missed(&format!("{node}:{good}"), self.t) {
            return Some(x);
        }
        let net = &self.region.net;
        let g = net.good(good)?;
        let mut worst = None;
        for n in net.nodes.iter().filter(|n| n.net && n.makes[g]) {
            if n.captured {
                worst = worst.or(c.is_open("mine"));
            }
            for l in n.lines.iter().filter(|l| l.output.iter().any(|o| o.0 == g)) {
                let x = c.is_open(&format!("line:{}:{}", n.id, l.id));
                if let Some(x) = x.filter(|x| c.get(*x).is_some_and(|e| e.kind != "full")) {
                    return Some(x);
                }
            }
            worst = worst.or(c.is_open(&format!("slow:{}", n.id)));
        }
        let hub = || {
            c.is_open(&format!("short:hub:{good}"))
                .filter(|_| node != "hub")
        };
        let port = || {
            c.is_open(&format!("short:p:settlement:{good}"))
                .filter(|_| node == "settlement")
        };
        worst.or_else(hub).or_else(port)
    }

    fn chronicle_stores(&mut self) {
        let hub = self.region.net.hub;
        for i in 0..self.region.net.nodes.len() {
            for g in 0..self.region.net.goods.len() {
                let n = &self.region.net.nodes[i];
                // The hub's empty shelf is felt by others, nobody lives by it.
                let lives =
                    n.uses_any(g) || n.lines.iter().any(|l| l.input.iter().any(|x| x.0 == g));
                if !n.net || n.captured || n.cap[g] <= 0 || n.makes[g] || !(lives || i == hub) {
                    continue;
                }
                let (id, stock, cap) = (n.id.clone(), n.stock[g], n.cap[g]);
                let good = self.region.net.goods[g].clone();
                let now = self.region.net.price(i, g);
                let key = format!("short:{id}:{good}");
                self.chronicle_store(&key, &id, &good, (stock, cap), now, LOW, lives);
            }
        }
    }

    /// One store: it runs out, or there is enough again.
    #[allow(clippy::too_many_arguments)]
    fn chronicle_store(
        &mut self,
        key: &str,
        id: &str,
        good: &str,
        (stock, cap): (i64, i64),
        now: i64,
        low: i64,
        lives: bool,
    ) {
        let port = key.starts_with("short:p:");
        let open = self.chronicle.is_open(key);
        let runs_out = stock * 100 < cap * low || stock < U / 2;
        let turns = if open.is_some() {
            stock * 100 >= cap * FINE
        } else {
            runs_out
        };
        // A shelf that is empty between two trucks is no shortage yet.
        if !turns {
            self.chronicle.near.remove(key);
            return;
        }
        let since = *self.chronicle.near.entry(key.into()).or_insert(self.t);
        if self.t > 5.0 && self.t - since < STOP_S {
            return;
        }
        self.chronicle.near.remove(key);
        let name = self.good_name(good);
        let cost = price(now, self.region.net.usual(good).0);
        let (kind, text, why) = if let Some(was) = open {
            let min = self
                .chronicle
                .get(was)
                .map_or(0.0, |e| (self.t - e.t) / 60.0);
            let text = format!("снова есть: {name}, не хватало {min:.0} мин, {cost}");
            ("enough", text, Some(was))
        } else {
            let why = if port {
                self.why_port(id, good)
            } else {
                self.why_short(id, good)
            };
            (
                "short",
                format!("кончается: {name}, {cost}"),
                self.chronicle.free(why, key),
            )
        };
        let mut e = if port {
            self.at_port(kind, id, good, text, why)
        } else {
            self.at_node(kind, id, good, text, why)
        };
        if !lives {
            e.weight = 0;
        } else if matches!(good, "water" | "food") && e.people > 100 {
            e.weight = 2;
        }
        if kind == "short" {
            self.chronicle.begin(key, e);
        } else {
            self.chronicle.end(key, self.t);
            self.chronicle.put(e);
        }
    }

    // ----- the ports -----

    fn chronicle_ports(&mut self) {
        for p in 0..self.lanes.ports.len() {
            for g in 0..self.lanes.goods.len() {
                let q = &self.lanes.ports[p];
                if q.cap[g] <= 0 || !(q.needs[g] || q.makes[g]) {
                    continue;
                }
                let (id, of) = (q.id.clone(), (q.stock[g], q.cap[g]));
                let good = self.lanes.goods[g].clone();
                let now = self.lanes.price(p, g);
                let key = format!("short:p:{id}:{good}");
                self.chronicle_store(&key, &id, &good, of, now, LOW / 2, true);
            }
        }
    }

    fn why_port(&self, port: &str, good: &str) -> Option<u64> {
        let c = &self.chronicle;
        if let Some(x) = c.missed(&format!("p:{port}:{good}"), self.t) {
            return Some(x);
        }
        // What leaves the district through its port waits for the district.
        if port == "settlement" && good == "alloy" {
            return (c.is_open("line:smelter:smelt_ti")).or_else(|| c.is_open("mine"));
        }
        let g = self.lanes.good(good)?;
        for (id, inputs) in self.lanes.sources(g) {
            for i in inputs {
                if let Some(x) = c.is_open(&format!("short:p:{id}:{i}")) {
                    return Some(x);
                }
            }
            let x = c.is_open(&format!("short:p:{id}:{good}"));
            if let Some(x) = x.filter(|_| id != port) {
                return Some(x);
            }
        }
        None
    }

    /// The raiders' own store: an empty one sends them to the road.
    fn chronicle_hunger(&mut self) {
        let (share, good) = self.life_hunger();
        match self.chronicle.is_open("hunger") {
            None if share < 0.2 => {
                let name = self.good_name(&good);
                let text = format!("у «Ржавых» кончается: {name}, выйдут на дорогу");
                let e = self.at_node("hunger", "raiders", &good, text, None);
                self.chronicle.begin("hunger", e);
            }
            Some(was) if share > 0.4 => {
                self.chronicle.end("hunger", self.t);
                let text = "«Ржавые» сыты: на дорогах станет тише".to_string();
                let e = self.at_node("fed", "raiders", "", text, Some(was));
                self.chronicle.put(e);
            }
            _ => {}
        }
    }

    // ----- for the page -----

    /// The chronicle after entry `from`, and what goes on now.
    pub fn chronicle_json(&self, from: u64) -> Value {
        let c = &self.chronicle;
        let list: Vec<&Entry> = c.list.iter().filter(|e| e.id > from).collect();
        let hands: Map<String, Value> = (self.region.net.nodes.iter())
            .map(|n| (n.id.clone(), json!(n.hands)))
            .collect();
        json!({"t": self.t, "list": list, "open": c.open.values().collect::<Vec<_>>(),
            "silence": c.silence.round(), "last": c.last, "hands": hands})
    }
}

/// «54 кр вместо 30».
fn price(now: i64, usual: i64) -> String {
    if (now - usual).abs() * 10 < usual {
        format!("{now} кр")
    } else {
        format!("{now} кр вместо {usual}")
    }
}
