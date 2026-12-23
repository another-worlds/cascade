//! The chambers between the air and the vacuum (ADR 0088): pumps that take the
//! air out and let it in, two doors of which never both are open, and the
//! curtains of air in the gates that vehicles and loads pass.
//!
//! A chamber works by itself. Who comes to a door calls it to that side; who
//! steps in and leaves the doorway is taken to the other one, with whoever
//! comes right behind. The panel by each door and the one inside do the same at
//! once or turn it round; the lever beside a panel opens the shut door by hand,
//! and the air pays for it. Everybody who walks is a body here, the player and
//! the guards of «Тишина» alike: a shut leaf stops a guard as the page's leaf
//! stops the player. Breathing follows the pressure: `air_at` (person.rs) asks
//! [`Locks::air`].
//!
//! Where they stand is `data/mvp-locks.json`, written by
//! `apps/mvp/tools/gen-locks.mjs` out of the places' own doors.
//! Decided by the agent after Star Citizen's stations, Лёша не смотрел: the
//! seconds of a cycle, the reach of the call, what the lever costs.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, dist, scale, sub};
use super::super::places::Places;
use super::person::REACH;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::OnceLock;

const LOCKS_JSON: &str = include_str!("../../../data/mvp-locks.json");

/// The two sides of a chamber, and its two doors: to the rooms with air, and
/// to the vacuum.
pub const ROOM: usize = 0;
pub const VOID: usize = 1;

/// Grams of air in a cubic metre of a room.
const AIR_G: f64 = 1_200.0;
/// Below this share of the room's pressure one breathes from the suit.
const BREATHE: f64 = 0.5;
/// A door that may open does it for who is this near to its leaf.
const NEAR: f64 = 2.3;
/// A guard waits so far before a shut leaf (an arm does not reach through it);
/// who leads somebody goes up to it and leaves him room behind.
const STOP: f64 = 1.25;
const STOP_LED: f64 = 0.6;
/// Nearer than this to a leaf one stands in its doorway: it does not shut.
const WAY: f64 = 0.55;
/// The one behind is waited for so long; the one who is led, longer.
const AFTER_S: f64 = 3.0;
const LED_S: f64 = 14.0;
/// The state goes to the page from chambers this near.
const SEEN: f64 = 70.0;

// ----- the data -----

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Cfg {
    cycle: Cycle,
    at: BTreeMap<String, Vec<Def>>,
    curtains: Vec<Curtain>,
}

/// How long the pumps work: `base_s` + `per_m3` a cubic metre, within limits.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Cycle {
    base_s: f64,
    per_m3: f64,
    min_s: f64,
    max_s: f64,
    /// The garrison's key, on the run.
    guard_s: f64,
    /// So much longer without the air that was pumped out before.
    refill_k: f64,
    /// The air rushes out through a door that the lever opened.
    dump_s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Def {
    pub id: String,
    pub name: String,
    leaf_s: f64,
    /// The axis that one walks along: 0 is x, 2 is z.
    axis: usize,
    min: V3,
    max: V3,
    vol: f64,
    doors: Vec<Leaf>,
    panels: Vec<Panel>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Leaf {
    id: String,
    min: V3,
    max: V3,
    faces: [f64; 2],
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Panel {
    /// `room`, `in` (in the chamber) or `out`.
    at: String,
    pos: V3,
}

/// A curtain of air: `hold` is air up to it that no zone of the place has.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Curtain {
    place: String,
    hold: Option<Hold>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
struct Hold {
    min: V3,
    max: V3,
}

fn cfg() -> &'static Cfg {
    static CFG: OnceLock<Cfg> = OnceLock::new();
    CFG.get_or_init(|| serde_json::from_str(LOCKS_JSON).unwrap_or_default())
}

/// The part's own data for the page (`region().locks`).
pub fn fixed() -> Value {
    serde_json::from_str(LOCKS_JSON).unwrap_or(Value::Null)
}

fn goal(side: usize) -> f64 {
    if side == ROOM { 1.0 } else { 0.0 }
}
fn name_of(side: usize) -> &'static str {
    if side == ROOM { "in" } else { "out" }
}

impl Def {
    fn plane(&self, i: usize) -> f64 {
        let d = &self.doors[i];
        (d.min[self.axis] + d.max[self.axis]) * 0.5
    }
    /// The way out through door `i`, along the axis: +1 or −1.
    fn way_out(&self, i: usize) -> f64 {
        (self.plane(i) - self.plane(1 - i)).signum()
    }
    /// Metres of a point outside of the leaf `i` (less than 0: towards the
    /// chamber), and metres beside its opening.
    fn off_door(&self, i: usize, p: V3) -> (f64, f64) {
        let (d, u) = (&self.doors[i], 2 - self.axis);
        let half = (d.max[u] - d.min[u]) * 0.5;
        (
            (p[self.axis] - self.plane(i)) * self.way_out(i),
            ((p[u] - (d.max[u] + d.min[u]) * 0.5).abs() - half).max(0.0),
        )
    }
    /// Are eyes at `p` those of somebody on its floor?
    fn level(&self, p: V3) -> bool {
        p[1] > self.min[1] + 0.2 && p[1] < self.max[1] + 0.4
    }
    /// Is `p` between the leaves and between the side walls?
    fn holds(&self, p: V3) -> bool {
        let u = 2 - self.axis;
        p[u] > self.min[u] - 0.1
            && p[u] < self.max[u] + 0.1
            && self.off_door(ROOM, p).0 <= 0.0
            && self.off_door(VOID, p).0 <= 0.0
    }
    /// Seconds of a whole cycle.
    fn seconds(&self) -> f64 {
        let c = &cfg().cycle;
        (c.base_s + c.per_m3 * self.vol).clamp(c.min_s, c.max_s)
    }
    fn grams(&self) -> i64 {
        (self.vol * AIR_G).round() as i64
    }
}

// ----- the state -----

/// Somebody who walks near a chamber, in the metres of its place.
struct Body {
    /// 0 the player, then the guards.
    id: usize,
    eyes: V3,
    /// Metres a second, wanted: a shut leaf holds a guard, not his wish.
    v: V3,
    guard: bool,
    /// Runs on duty with the garrison's key.
    key: bool,
    /// Leads somebody who comes behind.
    leads: bool,
    /// Has air round him now, when that is known.
    air: Option<bool>,
}

#[derive(Clone, Debug)]
pub struct Lock {
    pub place: String,
    def: &'static Def,
    /// The air in it: 0 nothing … 1 as in the rooms.
    p: f64,
    /// The side it is level with, or is on its way to.
    side: usize,
    /// How far each door is open, 0…1.
    k: [f64; 2],
    /// Grams that the lever let out: the bottles lack them until it is filled
    /// again (what is pumped out waits there for the way back).
    lack_g: i64,
    /// The door that the lever opens now.
    dump: Option<usize>,
    /// The air rushes (the fact is written once).
    rushes: bool,
    /// Somebody came in: where to, and how long ago.
    turn: Option<(usize, f64)>,
    /// A panel was pressed: where to, and who may have to leave first.
    call: Option<usize>,
    /// Seconds that it stands level with its side.
    rest: f64,
    /// Outside of which door each body was last.
    marks: Vec<Option<usize>>,
    /// Who is inside went away from the shut door and came back to it.
    armed: bool,
    push: f64,
    /// Who started this cycle, whether its fact is written, its speed-up.
    by: &'static str,
    told: bool,
    key: bool,
    ask: [bool; 2],
    busy: bool,
    blown: Option<f64>,
}

/// What a step of a chamber tells the world.
enum News {
    Cycle { to: usize, by: &'static str, s: f64 },
    Blown { door: usize, grams: i64 },
}

impl Lock {
    /// Empty and open to the vacuum: who arrives from outside walks straight in.
    fn new(place: &str, def: &'static Def) -> Lock {
        Lock {
            place: place.into(),
            def,
            p: 0.0,
            side: VOID,
            k: [0.0; 2],
            lack_g: 0,
            dump: None,
            rushes: false,
            turn: None,
            call: None,
            rest: 60.0,
            marks: Vec::new(),
            armed: false,
            push: 0.0,
            by: "",
            told: true,
            key: false,
            ask: [false; 2],
            busy: false,
            blown: None,
        }
    }

    fn level(&self) -> bool {
        self.p == goal(self.side) && self.dump.is_none()
    }

    /// Seconds of a whole cycle as it goes now.
    fn seconds(&self) -> f64 {
        let c = &cfg().cycle;
        if self.key {
            return c.guard_s;
        }
        let lack = self.lack_g as f64 / self.def.grams().max(1) as f64;
        let slow = if self.side == ROOM { lack } else { 0.0 };
        self.def.seconds() * (1.0 + (c.refill_k - 1.0) * slow)
    }

    /// How far the cycle is, 0…1, and back: thin air goes slowly.
    fn part(&self) -> f64 {
        let d = (self.p - goal(self.side)).abs().clamp(0.0, 1.0);
        1.0 - d.powf(2.0 / 3.0)
    }
    fn at_part(side: usize, u: f64) -> f64 {
        if u >= 1.0 {
            return goal(side);
        }
        let d = (1.0 - u.max(0.0)).powf(1.5);
        if side == ROOM { 1.0 - d } else { d }
    }

    /// Seconds until the door of its side opens.
    fn left(&self) -> f64 {
        if self.level() {
            return 0.0;
        }
        (1.0 - self.part()) * self.seconds() + self.k[0].max(self.k[1]) * self.def.leaf_s
    }

    fn go(&mut self, side: usize, by: &'static str) {
        self.turn = None;
        self.call = None;
        if side == self.side {
            return;
        }
        self.side = side;
        self.by = by;
        self.told = false;
        self.key = false;
        self.rest = 0.0;
        self.armed = false;
        self.push = 0.0;
    }

    fn step(&mut self, dt: f64, bodies: &[Body], news: &mut Vec<News>) {
        let d = self.def;
        let whole = d.seconds();
        let (mut near, mut way, mut ask) = ([false; 2], [false; 2], [false; 2]);
        let (mut inside, mut after, mut leads, mut key) = (false, false, false, false);
        let mut comes: [(&'static str, bool); 2] = [("", false); 2];
        // How near the ones inside are to the door that is shut.
        let mut to_shut: Option<f64> = None;
        let leads_in = bodies.iter().any(|b| b.leads && d.holds(b.eyes));
        for b in bodies {
            if self.marks.len() <= b.id {
                self.marks.resize(b.id + 1, None);
            }
            let q = [d.off_door(ROOM, b.eyes), d.off_door(VOID, b.eyes)];
            let on = d.level(b.eyes);
            let who = if b.guard { "guard" } else { "player" };
            if on && d.holds(b.eyes) {
                for i in 0..2 {
                    way[i] |= q[i].0 > -WAY && q[i].1 < 0.15;
                }
                if q[0].0 > -WAY || q[1].0 > -WAY {
                    continue;
                }
                inside = true;
                leads |= b.leads;
                key |= b.key;
                let shut = -q[1 - self.side].0;
                to_shut = Some(to_shut.map_or(shut, |x: f64| x.min(shut)));
                if let Some(i) = self.marks[b.id].take() {
                    self.turn = Some((1 - i, 0.0));
                    self.by = who;
                }
                continue;
            }
            let mut mark = None;
            for i in 0..2 {
                let (out, side) = q[i];
                if out <= 0.0 {
                    continue;
                }
                way[i] |= on && out < WAY && side < 0.15;
                near[i] |= on && out < NEAR && side < 1.1;
                if on && out < 6.0 && side < 2.5 {
                    mark = Some(i);
                }
                // Does he come to this door? By the time that is left to him.
                if b.air.is_some_and(|a| a != (i == ROOM)) || (b.eyes[1] - d.min[1]).abs() > 4.5 {
                    continue;
                }
                let u = 2 - d.axis;
                let mid = (d.doors[i].min[u] + d.doors[i].max[u]) * 0.5;
                let r = out.hypot(side).max(0.05);
                let sv = if side > 0.0 {
                    b.v[u] * (b.eyes[u] - mid).signum()
                } else {
                    0.0
                };
                let closing = -(out * b.v[d.axis] * d.way_out(i) + side * sv) / r;
                // A guard on his round calls it only when he stands before it.
                let means = !b.guard || b.key || b.leads;
                let here = on
                    && r < if means { NEAR + 0.3 } else { STOP + 0.35 }
                    && (!b.guard || closing > 0.2);
                let soon = means && closing > 0.6 && r < 45.0 && r / closing < whole + 1.2;
                if here || (soon && (!b.guard || side < 1.5)) {
                    ask[i] = true;
                    comes[i] = (who, comes[i].1 || b.key);
                }
                // The one behind: whoever comes on, or is led; no pursuer.
                if let Some((j, _)) = self.turn
                    && j != i
                    && side < 2.5
                    && !b.key
                {
                    after |= (out < 5.0 && closing > 0.3) || (leads_in && out < 14.0);
                }
            }
            self.marks[b.id] = mark;
        }
        let busy = inside || way[0] || way[1];
        self.ask = ask;
        self.busy = busy;
        // Who came in goes to the other side, with the one behind.
        if let Some((j, t)) = self.turn {
            let i = 1 - j;
            let t = t + dt;
            self.turn = Some((j, t));
            let wait = match (after, leads) {
                (false, _) => 0.15,
                (true, false) => AFTER_S,
                (true, true) => LED_S,
            };
            if !busy {
                self.turn = None;
            } else if !way[i] && t > wait {
                let by = self.by;
                self.go(j, by);
            }
        }
        if let Some(j) = self.call
            && !busy
        {
            self.go(j, "player");
        }
        let o = 1 - self.side;
        if self.turn.is_none() && self.dump.is_none() && ask[o] {
            let held = ask[self.side] && (!self.level() || self.rest < 4.0);
            if (!busy && !held) || (inside && !way[0] && !way[1] && self.level() && self.rest > 6.0)
            {
                self.go(o, comes[o].0);
                self.key = comes[o].1;
            }
        }
        // Who walks back to the shut door means it.
        if let Some(m) = to_shut
            && self.level()
            && self.turn.is_none()
        {
            self.armed |= m > 1.4;
            self.push = if self.armed && m < 0.9 {
                self.push + dt
            } else {
                0.0
            };
            if self.push > 0.7 {
                self.go(o, "player");
            }
        }
        self.key |= key;
        // The leaves. One moves off its stop only while the other is shut and
        // the air is as behind it, or the lever pulls it.
        let level = self.level();
        for i in 0..2 {
            let free = self.k[1 - i] == 0.0;
            let may = free && level && i == self.side && (near[i] || way[i] || inside);
            let hand = free && self.dump == Some(i);
            let stays = way[i] && self.k[i] > 0.0;
            let v = dt / d.leaf_s.max(0.1);
            self.k[i] = if may || hand || stays {
                (self.k[i] + v).min(1.0)
            } else {
                (self.k[i] - v).max(0.0)
            };
        }
        let shut = self.k == [0.0; 2];
        if let Some(j) = self.dump {
            // By hand: the difference of the pressures goes through the door.
            if self.k[1 - j] == 0.0 {
                if !self.rushes {
                    self.rushes = true;
                    let g = ((self.p - goal(j)).abs() * d.grams() as f64).round() as i64;
                    self.lack_g = if j == VOID { self.lack_g + g } else { 0 };
                    news.push(News::Blown { door: j, grams: g });
                    self.blown = Some(0.0);
                }
                let most = dt / cfg().cycle.dump_s.max(0.05);
                self.p += (goal(j) - self.p).clamp(-most, most);
                if self.p == goal(j) {
                    self.dump = None;
                    self.rushes = false;
                    self.side = j;
                    self.rest = 0.0;
                    self.told = true;
                }
            }
        } else if !self.level() && shut {
            if !self.told {
                self.told = true;
                news.push(News::Cycle {
                    to: self.side,
                    by: self.by,
                    s: (1.0 - self.part()) * self.seconds(),
                });
            }
            let u = self.part() + dt / self.seconds().max(0.2);
            self.p = Self::at_part(self.side, u);
            if self.level() {
                // What the bottles lacked the rooms' own plant has given.
                if self.side == ROOM {
                    self.lack_g = 0;
                }
                self.key = false;
            }
        }
        if self.level() {
            self.rest += dt;
        }
        self.blown = self.blown.map(|t| t + dt).filter(|t| *t < 30.0);
    }

    /// The pressure at a place-local point of the chamber or of its doorways.
    fn pressure(&self, l: V3) -> Option<f64> {
        let d = self.def;
        let u = 2 - d.axis;
        if l[1] < d.min[1] - 0.3 || l[1] > d.max[1] + 0.2 {
            return None;
        }
        for i in 0..2 {
            let (q, n) = (&d.doors[i], d.axis);
            let wall = l[n] > q.faces[0] - 1e-6 && l[n] < q.faces[1] + 1e-6;
            if wall && l[u] > q.min[u] && l[u] < q.max[u] {
                return Some(if d.off_door(i, l).0 > 0.0 {
                    goal(i)
                } else {
                    self.p
                });
            }
        }
        let e = 1e-6;
        (l[u] > d.min[u] - e && l[u] < d.max[u] + e && d.holds(l)).then_some(self.p)
    }

    fn json(&self) -> Value {
        let phase = match (self.level(), self.side) {
            (true, ROOM) => "air",
            (true, _) => "vacuum",
            (false, ROOM) => "up",
            (false, _) => "down",
        };
        json!({
            "place": self.place, "id": self.def.id, "p": (self.p * 1e4).round() / 1e4,
            "phase": phase, "side": self.side, "k": self.k, "left": (self.left() * 100.0).round() / 100.0,
            "s": self.seconds(), "busy": self.busy, "ask": self.ask, "call": self.call, "dump": self.dump,
            "rush": self.rushes, "blown": self.blown,
            // Somebody in it is ready to go: the door waits for the one behind.
            "waits": self.turn.is_some(),
            "lack": self.lack_g as f64 / self.def.grams().max(1) as f64,
        })
    }
}

/// The part of the district: its chambers and what it remembers of the bodies.
#[derive(Clone, Debug, Default)]
pub struct Locks {
    pub list: Vec<Lock>,
    eyes: Option<V3>,
    v: V3,
    guards: Vec<V3>,
}

impl Locks {
    pub fn new(places: &Places) -> Locks {
        let list = (cfg().at.iter())
            .filter(|(id, _)| places.get(id).is_some())
            .flat_map(|(id, l)| l.iter().map(|d| Lock::new(id, d)))
            .filter(|l| l.def.doors.len() == 2 && l.def.axis != 1 && l.def.axis < 3)
            .collect();
        Locks {
            list,
            ..Locks::default()
        }
    }

    /// Is there air at a place-local point? `None`: neither in a chamber nor
    /// before a curtain, the place's own zones know.
    pub fn air(&self, place: &str, l: V3) -> Option<bool> {
        let lock = (self.list.iter())
            .filter(|x| x.place == place)
            .find_map(|x| x.pressure(l));
        if let Some(p) = lock {
            return Some(p >= BREATHE);
        }
        (cfg().curtains.iter())
            .filter(|c| c.place == place)
            .filter_map(|c| c.hold.as_ref())
            .any(|h| (0..3).all(|i| l[i] >= h.min[i] - 1e-6 && l[i] <= h.max[i] + 1e-6))
            .then_some(true)
    }
}

impl World {
    /// Bodies walk, chambers work. Runs after the guards have taken their step.
    pub(crate) fn locks_tick(&mut self, dt: f64) {
        let p = &self.region.person;
        let foot = !p.aboard && !matches!(p.mode, 1 | 2);
        let me = p.eyes.filter(|_| foot);
        let mut s = std::mem::take(&mut self.region.locks);
        // The player's speed, smoothed over a quarter of a second.
        s.v = match (s.eyes, me) {
            (Some(a), Some(b)) if dist(a, b) < 1.0 + 12.0 * dt => {
                let (k, now) = ((dt / 0.25).min(1.0), scale(sub(b, a), 1.0 / dt));
                [0, 1, 2].map(|i| s.v[i] + (now[i] - s.v[i]) * k)
            }
            _ => [0.0; 3],
        };
        s.eyes = me;
        let mut names: Vec<String> = s.list.iter().map(|l| l.place.clone()).collect();
        names.dedup();
        let mut places: Vec<(String, Vec<Body>)> = Vec::new();
        for place in names {
            let mut bodies = Vec::new();
            if let (Some(e), Some(pl)) = (me, self.places.get(&place))
                && dist(pl.frame.origin, e) < 700.0
            {
                bodies.push(Body {
                    id: 0,
                    eyes: pl.frame.to_local(e),
                    v: pl.frame.dir_to_local(s.v),
                    guard: false,
                    key: false,
                    leads: false,
                    air: Some(self.region.person.room),
                });
            }
            if place == "prison" {
                self.locks_guards(&mut s, dt, &mut bodies);
            }
            places.push((place, bodies));
        }
        let mut told = Vec::new();
        for l in &mut s.list {
            let bodies = places.iter().find(|x| x.0 == l.place).map(|x| &x.1);
            let mut news = Vec::new();
            l.step(dt, bodies.map_or(&[], |b| b), &mut news);
            told.extend(news.into_iter().map(|n| (l.place.clone(), l.def, n)));
        }
        self.region.locks = s;
        for (place, d, n) in told {
            match n {
                News::Cycle { to, by, s } => self.fact(
                    "lock_cycle",
                    json!({"place": place, "lock": d.id, "to": name_of(to), "by": by, "s": s}),
                ),
                // Out of the chamber the air is lost; into it the rooms give theirs.
                News::Blown { door, grams } => self.fact(
                    "lock_blown",
                    json!({"place": place, "lock": d.id, "door": name_of(door), "by": "player",
                           "lost_g": if door == VOID { grams } else { 0 },
                           "drawn_g": if door == ROOM { grams } else { 0 }}),
                ),
            }
        }
    }

    /// The guards of «Тишина» as bodies; a shut leaf holds them before it.
    fn locks_guards(&mut self, s: &mut Locks, dt: f64, bodies: &mut Vec<Body>) {
        use super::prison::Duty;
        let list = &mut self.region.prison.guards;
        s.guards.resize(list.len(), [f64::NAN; 3]);
        for (i, g) in list.iter_mut().enumerate() {
            let was = std::mem::replace(&mut s.guards[i], g.pos);
            if g.duty == Duty::Down {
                continue;
            }
            let step = sub(g.pos, was);
            let walks = step.iter().all(|x| x.is_finite()) && dist(g.pos, was) < 1.0 + 8.0 * dt;
            let eyes = |p: V3| [p[0], p[1] + 1.6, p[2]];
            let stop = if g.duty == Duty::Lead { STOP_LED } else { STOP };
            if walks {
                for l in s.list.iter().filter(|l| l.place == "prison") {
                    let d = l.def;
                    if !d.level(eyes(g.pos)) {
                        continue;
                    }
                    for (j, k) in l.k.iter().enumerate() {
                        let (a, b) = (d.off_door(j, was), d.off_door(j, g.pos));
                        let before = a.0.signum();
                        // Nearer to a shut leaf than he was, and too near.
                        let on = b.0 * before;
                        if *k > 0.6 || b.1 > 0.3 || on >= stop || on >= a.0.abs() {
                            continue;
                        }
                        let keep = a.0.abs().min(stop) * before;
                        g.pos[d.axis] = d.plane(j) + keep * d.way_out(j);
                        g.v = 0.0;
                    }
                }
                s.guards[i] = g.pos;
            }
            bodies.push(Body {
                id: i + 1,
                eyes: eyes(g.pos),
                v: if walks {
                    scale(step, 1.0 / dt)
                } else {
                    [0.0; 3]
                },
                guard: true,
                key: g.duty == Duty::Chase,
                leads: g.duty == Duty::Lead,
                air: None,
            });
        }
    }

    // ----- acts -----

    pub(crate) fn locks_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "lock_call" => self.a_lock_call(a),
            "lock_lever" => self.a_lock_lever(a),
            _ => return None,
        })
    }

    /// The chamber that an action names, and the panel of it within reach:
    /// (its number, the side the panel stands on, `None` inside).
    fn lock_at(&self, a: &Value) -> Res<(usize, Option<usize>)> {
        let p = self.actor_pos(a)?;
        let (place, id) = (a["place"].as_str(), a["lock"].as_str());
        let i = (self.region.locks.list.iter())
            .position(|l| Some(l.place.as_str()) == place && Some(l.def.id.as_str()) == id)
            .ok_or("такого шлюза нет")?;
        let l = &self.region.locks.list[i];
        let fr = &self.places.get(&l.place).ok_or("такого места нет")?.frame;
        let eye = fr.to_local(p);
        let (d, panel) = (l.def.panels.iter())
            .map(|q| (dist(q.pos, eye), q))
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .ok_or("у шлюза нет пульта")?;
        if d > REACH {
            return Err(format!("далеко до пульта: {d:.1} м, нужно {REACH} м"));
        }
        let side = match panel.at.as_str() {
            "room" => Some(ROOM),
            "out" => Some(VOID),
            _ => None,
        };
        Ok((i, side))
    }

    /// `lock_call {place, lock}`: the panel by a door brings the chamber to
    /// it; the one inside sends it to the other side or turns it round.
    fn a_lock_call(&mut self, a: &Value) -> Res<Value> {
        let (i, side) = self.lock_at(a)?;
        let l = &mut self.region.locks.list[i];
        if l.dump.is_some() {
            return Err("рычаг сорван: ждите, пока дверь откроется".into());
        }
        let to = side.unwrap_or(1 - l.side);
        // Who stands in it is let out first.
        let wait = side.is_some() && l.busy && l.side != to;
        if wait {
            l.call = Some(to);
        } else {
            l.go(to, "player");
        }
        Ok(json!({"to": name_of(to), "s": l.left(), "wait": wait}))
    }

    /// `lock_lever {place, lock}`: the shut door opens by hand, at once; what
    /// air there is goes through it.
    fn a_lock_lever(&mut self, a: &Value) -> Res<Value> {
        let (i, side) = self.lock_at(a)?;
        let l = &mut self.region.locks.list[i];
        if l.dump.is_some() {
            return Err("рычаг уже сорван".into());
        }
        let j = side.unwrap_or(if l.level() { 1 - l.side } else { l.side });
        if l.level() && l.side == j {
            return Err("давление по обе стороны одно: дверь откроется и так".into());
        }
        l.turn = None;
        l.call = None;
        l.dump = Some(j);
        l.rushes = false;
        let g = ((l.p - goal(j)).abs() * l.def.grams() as f64).round() as i64;
        Ok(json!({"door": name_of(j), "air_g": g}))
    }

    // ----- the page -----

    /// The chambers near the eyes.
    pub(crate) fn locks_json(&self) -> Value {
        let Some(e) = self.region.person.eyes else {
            return json!([]);
        };
        let mut last: Option<(&str, V3)> = None;
        let mut out = Vec::new();
        for l in &self.region.locks.list {
            if last.is_none_or(|x| x.0 != l.place) {
                last = (self.places.get(&l.place)).map(|p| (l.place.as_str(), p.frame.to_local(e)));
            }
            let c = [0, 1, 2].map(|i| (l.def.min[i] + l.def.max[i]) * 0.5);
            if last.is_some_and(|x| dist(x.1, c) < SEEN) {
                out.push(l.json());
            }
        }
        Value::Array(out)
    }
}

#[cfg(test)]
mod tests;
