//! The frames at the entrances (ADR 0094). A metal arch feels what goes through
//! it: weapons, blasts, too many batteries, stolen and forbidden things, in the
//! pack and in the bags too. It is a machine: `accuracy` of what is there it
//! feels, and now and then it rings at nothing (`false_alarm`). It only rings;
//! the guard at the post asks. Then the player shows the bag, goes back through
//! the frame (no record), pays where somebody takes it, or runs. No guard at
//! the post: it rings and nobody asks. Who goes round the frame is minded only
//! when the guard or a camera sees it.
use super::*;

/// Who asks at a frame: a spot of the place, somebody of its picture, or a man
/// on duty (`duty`), who may be away.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PostDef {
    pub spot: String,
    pub at: Option<V3>,
    pub yaw: f64,
    pub duty: String,
    pub name: String,
}

impl PostDef {
    /// Is it this one of a picture who stands at the post?
    pub(super) fn is(&self, s: &Stand) -> bool {
        self.at
            .is_some_and(|q| (q[0] - s.at[0]).hypot(q[2] - s.at[2]) < 0.6)
    }
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct FrameDef {
    pub id: String,
    pub place: String,
    pub name: String,
    /// The middle of the passage on the floor; `yaw` is the way in.
    pub at: V3,
    pub yaw: f64,
    /// Coverage: metres between the posts, what it minds, and how far to the
    /// left and to the right of it is still past it.
    pub w: f64,
    pub minds: Vec<String>,
    pub line: [f64; 2],
    /// It measures who goes out as well.
    pub both: bool,
    /// A solid of the place's own model that is this arch already.
    pub model: String,
    pub accuracy: f64,
    pub false_alarm: f64,
    /// Seconds until it rings.
    pub delay: f64,
    /// 1: nobody takes money here; `price`: what is asked.
    pub honesty: f64,
    pub price: i64,
    pub guard: PostDef,
    /// Where weapons are kept beside it.
    pub locker: String,
    /// Belts that lead to it: `[x0, z0, x1, z1]`.
    pub belts: Vec<[f64; 4]>,
}

/// What a frame feels on somebody: (what kind of thing, its id, its name).
/// Kinds: `open` a weapon on view, `cased` in a weapon's own bag, `weapon` and
/// `blast` hidden, `ammo` more than anybody needs, `stolen`, `contraband`.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Found(pub Vec<(&'static str, String, String)>);

impl Found {
    fn of(&self, kinds: &[&str]) -> Vec<(String, String)> {
        (self.0.iter().filter(|x| kinds.contains(&x.0)))
            .map(|x| (x.1.clone(), x.2.clone()))
            .collect()
    }

    fn only(&self, kind: &str) -> bool {
        !self.0.is_empty() && self.0.iter().all(|x| x.0 == kind)
    }
}

/// A frame now.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Gate {
    /// How many it has measured: the luck of the next one.
    pub passes: u64,
    /// "" quiet; `clean` its green light; `pass` it is about to ring; `alone`
    /// it rings and nobody is at the post; `ask` the bag; `open` a weapon on
    /// view; `round` come back and go through.
    pub state: &'static str,
    pub since: f64,
    pub until: f64,
    pub found: Found,
    /// The player came from outside.
    pub into: bool,
    /// They do not take money.
    pub refused: bool,
    pub says: String,
}

impl FrameDef {
    /// Metres along the way in, to the right of it, and up from its floor.
    pub fn axes(&self, l: V3) -> V3 {
        let (s, c) = self.yaw.to_radians().sin_cos();
        let d = sub(l, self.at);
        [-d[0] * s - d[2] * c, d[0] * c - d[2] * s, d[1]]
    }

    /// The system point over the middle of the passage.
    fn eye(&self, pl: &Place) -> V3 {
        pl.frame.to_system(add(self.at, [0.0, 1.5, 0.0]))
    }
}

impl World {
    /// Did the player go through a frame, or past it, since the last frame of
    /// the clock? A jump of the debugger is no step.
    pub(super) fn watch_cross(&mut self) {
        let Some(p) = self.person_at() else { return };
        let was = self.region.watch.was.replace(p);
        let free = self.person_mode() == 0 && !self.region.person.aboard;
        let Some(q) = was.filter(|q| free && dist(*q, p) < 1.6 && *q != p) else {
            return;
        };
        let mut met = None;
        for (i, f) in self.region.watch.data.frames.iter().enumerate() {
            let Some(pl) = self.places.get(&f.place) else {
                continue;
            };
            if dist(pl.frame.to_system(f.at), p) > 14.0 {
                continue;
            }
            let (a, b) = (f.axes(pl.frame.to_local(q)), f.axes(pl.frame.to_local(p)));
            if !(0.3..3.0).contains(&b[2]) || (a[0] < 0.0) == (b[0] < 0.0) {
                continue;
            }
            let side = a[1] + (b[1] - a[1]) * a[0] / (a[0] - b[0]);
            let into = b[0] >= 0.0;
            if side.abs() <= f.w * 0.5 {
                met = Some((i, into, true));
            } else if side > -f.line[0] && side < f.line[1] {
                met = Some((i, into, false));
            }
        }
        if self.law_holds() || self.prison_holds() {
            return;
        }
        match met {
            Some((i, into, true)) => self.watch_through(i, into),
            Some((i, into, false)) => self.watch_round(i, into),
            None => {}
        }
    }

    fn watch_gate(&mut self, i: usize, state: &'static str, s: f64) {
        let now = self.t;
        let g = &mut self.region.watch.gates[i];
        g.state = state;
        g.since = now;
        g.until = now + s;
        if matches!(state, "" | "clean" | "alone") {
            g.found = Found::default();
            g.says.clear();
        }
    }

    /// Through the arch: it measures.
    fn watch_through(&mut self, i: usize, into: bool) {
        let f = self.region.watch.data.frames[i].clone();
        let g = &self.region.watch.gates[i];
        // Whom it asks something goes back: that ends it (watch_waits).
        if matches!(g.state, "ask" | "open" | "round" | "pass") && into != g.into {
            return;
        }
        if !into && !f.both {
            return;
        }
        let found = self.watch_feels(&f.minds);
        let bad = !found.0.is_empty();
        let g = &mut self.region.watch.gates[i];
        g.passes += 1;
        g.into = into;
        g.refused = false;
        let n = g.passes;
        let rings = self.watch_rings(i, n, bad);
        self.watch_gate(
            i,
            if rings { "pass" } else { "clean" },
            if rings { f.delay } else { 2.2 },
        );
        if rings {
            self.region.watch.gates[i].found = found;
        }
        self.fact(
            "watch_pass",
            json!({"frame": f.id, "place": f.place, "rings": rings, "missed": bad && !rings}),
        );
    }

    /// The luck of the n-th one who goes through a frame.
    fn watch_rings(&self, i: usize, n: u64, bad: bool) -> bool {
        let f = &self.region.watch.data.frames[i];
        let h = hash3(self.seed ^ 0xF4A3, i as i64, n as i64, 1);
        unit(h, 0) < if bad { f.accuracy } else { f.false_alarm }
    }

    /// The debugger's start: the next one with something in the bag is felt.
    pub(super) fn watch_will_ring(&mut self, id: &str) {
        let Some(i) = (self.region.watch.data.frames.iter()).position(|f| f.id == id) else {
            return;
        };
        let n = self.region.watch.gates[i].passes;
        if let Some(k) = (n..n + 99).find(|k| self.watch_rings(i, k + 1, true)) {
            self.region.watch.gates[i].passes = k;
        }
    }

    /// Everything on the person that a frame minds, in the bags too.
    pub(super) fn watch_feels(&self, minds: &[String]) -> Found {
        let p = &self.region.person;
        let w = &self.region.watch.data;
        let is = |k: &str| minds.iter().any(|m| m == k);
        let gunbag = |k: &str| w.cases.iter().any(|c| c == k);
        let mut out = Vec::new();
        let mut ammo = Vec::new();
        for t in &p.things {
            // Through the bags to the body: is it on them, hidden, in a
            // weapon's own bag?
            let (mut at, mut hidden, mut cased, mut depth) = (&t.loc, false, false, 0);
            let on = loop {
                match at {
                    TLoc::Pack => {
                        hidden = true;
                        cased |= p.back().is_some_and(|b| gunbag(&b.kind));
                        break true;
                    }
                    TLoc::Box { id } if depth < 4 => {
                        let Some(b) = p.get(id) else { break false };
                        hidden = true;
                        cased |= gunbag(&b.kind);
                        at = &b.loc;
                        depth += 1;
                    }
                    l => break on_view(l) || matches!(l, TLoc::Belt { .. } | TLoc::Back),
                }
            };
            if !on {
                continue;
            }
            let class = self.thing_def(&t.kind).map_or("", |d| d.class.as_str());
            let mut put = |k: &'static str| out.push((k, t.id.clone(), t.name.clone()));
            if t.stolen && is("stolen") {
                put("stolen");
            } else if w.contraband.contains(&t.kind) && is("contraband") {
                put("contraband");
            } else if class == "weapon" || (class == "throw" && t.kind != "smoke") {
                if !hidden {
                    if is("open") {
                        put("open");
                    }
                } else if class == "throw" && !cased {
                    if is("blast") {
                        put("blast");
                    }
                } else if is("weapon") {
                    put(if cased { "cased" } else { "weapon" });
                }
            } else if class == "ammo" && hidden && !cased && is("ammo") {
                ammo.push(("ammo", t.id.clone(), t.name.clone()));
            }
        }
        out.extend(ammo.into_iter().skip(w.numbers.ammo_max));
        Found(out)
    }

    /// The guard of a frame at the post now, if there is one.
    pub(super) fn watch_post(&self, f: &FrameDef) -> Option<Witness> {
        let pl = self.places.get(&f.place)?;
        let (id, eye, yaw) = if !f.guard.spot.is_empty() {
            let (s, _) = self.spot(&f.place, &f.guard.spot)?;
            let q = local3(&s["pos"])?;
            (
                f.guard.spot.clone(),
                add(q, [0.0, 1.62, 0.0]),
                s["yaw"].as_f64().unwrap_or(0.0).to_radians(),
            )
        } else if let Some(q) = f.guard.at {
            let him = (self.region.folk.list.iter())
                .find(|s| s.place == f.place && s.id == s.key && f.guard.is(s))?;
            (
                him.id.clone(),
                add(q, [0.0, 1.62, 0.0]),
                f.guard.yaw.to_radians(),
            )
        } else {
            let w = &self.region.watch;
            let (d, s) = (w.data.duty.iter().zip(&w.duty)).find(|(d, _)| d.id == f.guard.duty)?;
            if !s.state.is_empty() {
                return None; // gone to look at something
            }
            (d.id.clone(), [s.at[0], d.y + 1.62, s.at[1]], s.yaw)
        };
        if self.law_hurt(&id) || !self.folk_there(&f.place, &id) {
            return None;
        }
        Some(Witness {
            id,
            place: f.place.clone(),
            kind: "guard".into(),
            name: f.guard.name.clone(),
            pos: pl.frame.to_system(eye),
            look: pl.frame.dir_to_system(way(yaw, 0.0)),
            state: "look".into(),
            ..Witness::default()
        })
    }

    /// It rings: whoever is at the post asks.
    fn watch_ring(&mut self, i: usize) {
        let f = self.region.watch.data.frames[i].clone();
        let n = self.region.watch.data.numbers.clone();
        let Some(at) = self.places.get(&f.place).map(|pl| f.eye(pl)) else {
            return;
        };
        let post = self.watch_post(&f);
        self.fact(
            "watch_ring",
            json!({"frame": f.id, "place": f.place, "at": at, "by": post.as_ref().map(|w| w.name.clone())}),
        );
        let Some(w) = post else {
            self.watch_gate(i, "alone", 5.0);
            self.law_say("", "Рамка звенит, а у поста никого", "", "ok", Some(at));
            return;
        };
        let found = self.region.watch.gates[i].found.clone();
        let (key, state, s, b) = if found.0.is_empty() {
            ("guard/false", "clean", 3.0, "")
        } else if found.only("cased") {
            ("guard/case", "clean", 3.0, "")
        } else if found.only("open") {
            ("guard/openask", "open", n.open_ask_s, "")
        } else {
            ("guard/bag", "ask", n.bag_s, "")
        };
        let says = self.region.watch.line(key);
        self.watch_gate(i, state, s);
        self.region.watch.gates[i].says = says.clone();
        self.fact(
            "watch_ask",
            json!({"frame": f.id, "place": f.place, "what": state, "name": w.name, "id": w.id, "at": w.pos, "says": says, "s": s}),
        );
        let tone = if state == "clean" { "ok" } else { "warn" };
        self.law_say(
            &w.name,
            &format!("{}: «{says}»", w.name),
            b,
            tone,
            Some(w.pos),
        );
    }

    /// Past the arch, not through it.
    fn watch_round(&mut self, i: usize, into: bool) {
        let f = self.region.watch.data.frames[i].clone();
        if !into && !f.both {
            return;
        }
        let g = &self.region.watch.gates[i];
        if matches!(g.state, "ask" | "open" | "round" | "pass") {
            return; // back again, or on: watch_waits minds it
        }
        let Some((p, _)) = self.law_shape() else {
            return;
        };
        let lit = self.law_lit(p);
        let n = self.region.watch.gates[i].passes;
        let post = self.watch_post(&f);
        let seen = post
            .as_ref()
            .is_some_and(|w| self.law_sees(w, p, lit, false))
            || (self.watch_eyes(p, 0.0).into_iter()).any(|(_, w)| {
                w.kind == "camera"
                    && w.place == f.place
                    && self.law_sees(&w, p, lit, false)
                    && matches!(self.watch_report(&w.id, &format!("g{n}")), Some(Ok(_)))
            });
        self.fact(
            "watch_round",
            json!({"frame": f.id, "place": f.place, "seen": seen && post.is_some()}),
        );
        let Some(w) = post.filter(|_| seen) else {
            self.law_say("", "Мимо рамки. Никто не видел", "", "ok", None);
            return;
        };
        let says = self.region.watch.line("guard/round");
        let s = self.region.watch.data.numbers.round_s;
        self.region.watch.gates[i].into = into;
        self.watch_gate(i, "round", s);
        self.region.watch.gates[i].says = says.clone();
        self.fact(
            "watch_ask",
            json!({"frame": f.id, "place": f.place, "what": "round", "name": w.name, "id": w.id, "at": w.pos, "says": says, "s": s}),
        );
        self.law_say(
            &w.name,
            &format!("{}: «{says}»", w.name),
            &format!("вернитесь за {s:.0} с, или будет запись"),
            "warn",
            Some(w.pos),
        );
    }

    /// The clocks of the frames, and what the player does about them.
    pub(super) fn watch_asked(&mut self) {
        for i in 0..self.region.watch.gates.len() {
            let (state, until) = {
                let g = &self.region.watch.gates[i];
                (g.state, g.until)
            };
            match state {
                "" => {}
                "pass" if self.t >= until => self.watch_ring(i),
                "clean" | "alone" if self.t >= until => self.watch_gate(i, "", 0.0),
                "ask" | "open" | "round" => self.watch_waits(i),
                _ => {}
            }
        }
    }

    fn watch_waits(&mut self, i: usize) {
        let now = self.t;
        let f = self.region.watch.data.frames[i].clone();
        let n = self.region.watch.data.numbers.clone();
        let l = (self.person_at().zip(self.places.get(&f.place)))
            .map(|(p, pl)| f.axes(pl.frame.to_local(p)));
        // In a seat, in cuffs, far away by a jump, or whoever asked is hurt or
        // left the post: nobody waits any more.
        let gone = l.is_none_or(|l| len(l) > 90.0)
            || self.law_holds()
            || self.person_mode() == 1
            || self.watch_post(&f).is_none();
        let Some(l) = l.filter(|_| !gone) else {
            self.watch_gate(i, "", 0.0);
            return;
        };
        let g = self.region.watch.gates[i].clone();
        let far = l[0].hypot(l[1]);
        let name = f.guard.name.clone();
        if (l[0] >= 0.0) != g.into && l[0].abs() > 0.25 {
            // Back where they came from: that is no offence.
            let says = self.region.watch.line("guard/back");
            self.watch_gate(i, "", 0.0);
            self.fact("watch_back", json!({"frame": f.id, "says": says}));
            if g.state == "ask" {
                self.law_say(
                    &name,
                    &format!("{name}: «{says}»"),
                    "записи нет",
                    "ok",
                    None,
                );
            }
            return;
        }
        match g.state {
            // The rooms behind have their own count for it (watch_minds).
            "open" => {
                let on = self.watch_feels(&["open".to_string()]).0.is_empty();
                if on || now >= g.until || far > n.run_m * 2.0 {
                    self.watch_gate(i, "", 0.0);
                }
            }
            "ask" if far > n.run_m => self.watch_dodged(i, "ушёл с непроверенной сумкой"),
            "ask" if now >= g.until => {
                if far <= n.bag_m {
                    self.watch_search(i);
                } else {
                    self.watch_dodged(i, "не дал проверить сумку");
                }
            }
            "round" if now >= g.until => self.watch_dodged(i, "прошёл мимо рамки"),
            _ => {}
        }
    }

    /// Away from the frame with whatever is in the bag: the guard writes it
    /// down and sends the drone.
    fn watch_dodged(&mut self, i: usize, how: &str) {
        let f = self.region.watch.data.frames[i].clone();
        let Some(p) = self.person_at() else { return };
        let org = self.watch_org(&f.place);
        let says = self.region.watch.line("guard/run");
        self.watch_gate(i, "", 0.0);
        self.fact("watch_run", json!({"frame": f.id, "says": says}));
        self.law_record("dodge", &org, how, p, &f.guard.name, None);
        self.guard_called(&f.place, "search");
    }

    fn watch_org(&self, place: &str) -> String {
        (self.region.watch.data.sites.get(place)).map_or_else(|| "kupol".into(), |s| s.org.clone())
    }

    /// The bag is open on the desk: what may not be hidden is worn on view or
    /// goes into the post's cupboard (always, where nothing may be on view),
    /// what may not be here at all stays here.
    fn watch_search(&mut self, i: usize) {
        let f = self.region.watch.data.frames[i].clone();
        let found = self.watch_feels(&f.minds);
        let name = f.guard.name.clone();
        let Some(p) = self.person_at() else { return };
        let cupboard = |id: &str| TLoc::Locker {
            place: f.place.clone(),
            id: format!("watch:{id}"),
        };
        let store = if f.locker.is_empty() {
            "post".to_string()
        } else {
            f.locker.clone()
        };
        let taken = found.of(&["stolen", "contraband"]);
        let arms = found.of(&["weapon", "blast"]);
        let more = found.of(&["ammo"]);
        let open = found.of(&["open"]);
        let strict = f.minds.iter().any(|m| m == "open");
        for (id, _) in &taken {
            self.thing_move(id, cupboard("seized"));
        }
        let mut worn = false;
        for (id, _) in arms.iter().chain(&more).chain(&open) {
            let on = (self.thing(id))
                .filter(|t| !strict && self.is_weapon(&t.kind))
                .and_then(|t| self.watch_on_body(&t));
            worn |= on.is_some();
            self.thing_move(id, on.unwrap_or_else(|| cupboard(&store)));
        }
        let list = |l: &[(String, String)]| {
            let l: Vec<String> = l.iter().map(|x| x.1.to_lowercase()).collect();
            l.join(", ")
        };
        self.watch_gate(i, "clean", 3.0);
        self.fact(
            "watch_shown",
            json!({"frame": f.id, "arms": list(&arms), "ammo": more.len(), "taken": list(&taken), "worn": worn}),
        );
        if taken.is_empty() && arms.is_empty() {
            let says = self.region.watch.line("guard/clean");
            let b = if more.is_empty() {
                ""
            } else {
                "лишние заряды — в шкафу поста"
            };
            self.law_say(&name, &format!("{name}: «{says}»"), b, "ok", None);
            return;
        }
        let org = self.watch_org(&f.place);
        let (kind, how) = if taken.is_empty() {
            ("hidden_arms", format!("в сумке: {}", list(&arms)))
        } else {
            ("smuggle", format!("в сумке: {}", list(&taken)))
        };
        self.law_record(kind, &org, &how, p, &name, None);
        let fine = (self.region.law.data.crimes.get(kind)).map_or(0, |c| c.fine);
        let b = match (taken.is_empty(), worn) {
            (false, _) => "изъято",
            (_, true) => "теперь оно на виду: так можно",
            _ => "оно в шкафу поста: заберёте на выходе",
        };
        self.law_say(
            &name,
            &format!("Записано: {how}, {fine} кр"),
            b,
            "warn",
            None,
        );
    }

    /// A free place on the body where a weapon is on view.
    fn watch_on_body(&self, t: &super::super::person::Thing) -> Option<TLoc> {
        let slot = self.thing_def(&t.kind)?.slot.clone();
        let free = |l: &TLoc| !self.region.person.things.iter().any(|x| x.loc == *l);
        let all: &[TLoc] = match slot.as_str() {
            "hip" => &[TLoc::Hip],
            "sling" => &[TLoc::Sling, TLoc::Sling2],
            _ => &[],
        };
        all.iter().find(|l| free(l)).cloned()
    }

    /// The frame that waits for a bag within reach of who acts.
    fn watch_asking(&self, a: &Value) -> Res<usize> {
        let p = self.actor_pos(a)?;
        let w = &self.region.watch;
        let i = (w.gates.iter().position(|g| g.state == "ask")).ok_or("сумку никто не просит")?;
        let f = &w.data.frames[i];
        let pl = self.places.get(&f.place).ok_or("такого места нет")?;
        let near = dist(f.eye(pl), p).min(self.watch_post(f).map_or(99.0, |g| dist(g.pos, p)));
        let max = w.data.numbers.bag_m;
        if near > max {
            return Err(format!("далеко до поста: {near:.1} м, нужно {max} м"));
        }
        Ok(i)
    }

    /// `watch_show {}`: the bag on the desk.
    pub(super) fn a_watch_show(&mut self, a: &Value) -> Res<Value> {
        let i = self.watch_asking(a)?;
        self.watch_search(i);
        Ok(json!({}))
    }

    /// `watch_pay {}`: a word with who looks into the bags, where they take it.
    pub(super) fn a_watch_pay(&mut self, a: &Value) -> Res<Value> {
        let i = self.watch_asking(a)?;
        let f = self.region.watch.data.frames[i].clone();
        if f.price <= 0 || f.honesty >= 1.0 {
            return Err("здесь не берут".into());
        }
        let g = &self.region.watch.gates[i];
        if g.refused {
            return Err("он уже отказал".into());
        }
        let name = f.guard.name.clone();
        let h = hash3(self.seed ^ 0xB41B, i as i64, g.passes as i64, 2);
        if unit(h, 0) < f.honesty {
            let says = self.region.watch.line("guard/refuse");
            let g = &mut self.region.watch.gates[i];
            g.refused = true;
            g.until = g.until.max(self.t + 8.0);
            g.says = says.clone();
            self.fact("watch_refused", json!({"frame": f.id, "says": says}));
            self.law_say(&name, &format!("{name}: «{says}»"), "", "warn", None);
            return Ok(json!({"taken": false}));
        }
        self.pay("player", "world", f.price, "посту за молчание")?;
        let says = self.region.watch.line("guard/take");
        self.watch_gate(i, "clean", 3.0);
        self.fact(
            "watch_bribe",
            json!({"frame": f.id, "credits": f.price, "says": says}),
        );
        self.law_say(&name, &format!("{name}: «{says}»"), "", "ok", None);
        Ok(json!({"taken": true, "credits": f.price}))
    }

    /// What a frame asks of the player now, for the visor's line.
    pub(super) fn watch_ask_json(&self) -> Value {
        let w = &self.region.watch;
        let Some(i) = (w.gates.iter()).position(|g| matches!(g.state, "ask" | "open" | "round"))
        else {
            return Value::Null;
        };
        let (f, g) = (&w.data.frames[i], &w.gates[i]);
        json!({
            "frame": f.id, "what": g.state, "name": f.guard.name, "says": g.says,
            "left_s": (g.until - self.t).max(0.0), "total_s": g.until - g.since,
            "price": if f.honesty < 1.0 && !g.refused { f.price } else { 0 },
            "locker": f.locker,
        })
    }
}
