//! The player's ship in the hangars: the pilot's requests, the way down and
//! back, and the hooks into the world (`World::hangar_tick`).
use super::super::World;
use super::super::economy::Res;
use super::super::flight::{HULL_HALF, HULL_SOLID_BOTTOM, LandedOn, Mode, obb_aabb};
use super::super::math::{add, dot, norm, scale, sub};
use super::super::places::Frame;
use super::*;

/// The dispatcher hears a ship from this far, metres.
pub const R_ASK: f64 = 15_000.0;
/// The wristband reaches the port from this far, metres.
pub const R_CALL: f64 = 1_500.0;

/// The heading of a turn in the place frame.
fn heading(q: Quat) -> f64 {
    let f = q.rotate([0.0, 0.0, -1.0]);
    (-f[0]).atan2(-f[2])
}

impl Hangars {
    /// The stand of the pilot's own hangar is taken before the floor moves:
    /// both gates lead there.
    fn guest_box(&mut self) {
        let c = self.stand();
        self.cells[c] = Some(PLAYER);
        let h = &mut self.hulls[PLAYER];
        (h.cell, h.leaving) = (Some(c), false);
    }

    /// The player's ship lands, takes off, waits for its gate.
    pub(super) fn guest_tick(&mut self, env: &Env, news: &mut Vec<News>) {
        if self.ask.is_some() {
            let free = |g: &usize| self.gates[*g].coming.is_none();
            let soon = |g: &usize| (self.ready_in(*g) * 10.0) as i64;
            if let Some(g) = (0..self.gates.len()).filter(free).min_by_key(soon) {
                self.gates[g].coming = Some(PLAYER);
                self.ask = None;
            }
        }
        let g = self.hulls[PLAYER].gate;
        match (self.hulls[PLAYER].at, env.on_gate) {
            (At::Away, Some(g)) => {
                let stage = self.gates[g].stage;
                if matches!(stage, Stage::Top | Stage::Land) && self.gates[g].on.is_none() {
                    self.land(g, env, news);
                } else if self.tick % (10 * HZ) == 0
                    && matches!(stage, Stage::Down | Stage::Swap | Stage::Up)
                {
                    news.push(News::Say(
                        "Вы стоите на крышке шахты".into(),
                        "взлетите: подъёмник ждёт под вами".into(),
                        "warn",
                    ));
                }
            }
            (At::Pallet, None) if matches!(self.gates[g].stage, Stage::Clamp | Stage::Keep) => {
                // Taken off again.
                let h = &mut self.hulls[PLAYER];
                h.at = At::Away;
                if let Some(c) = h.cell.take() {
                    self.cells[c] = None;
                }
                (self.call, self.down, self.vault.order) = (false, false, None);
                self.gates[g].on = None;
                self.gates[g].gone = Some(PLAYER);
                self.stage(g, Stage::Launch);
                news.push(News::Fact(
                    "port_player",
                    json!({"gate": self.plan.gates[g].name, "at": "sky"}),
                ));
            }
            _ => {}
        }
        // The gate that waits for the pilot has just become ready.
        for g in 0..self.gates.len() {
            let gate = &self.gates[g];
            if gate.coming == Some(PLAYER)
                && gate.stage == Stage::Land
                && gate.since == self.tick - 1
            {
                let name = self.plan.gates[g].name.clone();
                news.push(News::Say(
                    format!("Ангар {name} открыт: посадка разрешена"),
                    format!("пол ждёт {} минуты", self.plan.times.land / 60),
                    "ok",
                ));
            }
        }
    }

    /// The player's ship is on the floor of this gate.
    fn land(&mut self, g: usize, env: &Env, news: &mut Vec<News>) {
        for gate in &mut self.gates {
            gate.coming = gate.coming.filter(|i| *i != PLAYER);
        }
        self.ask = None;
        if let Some(i) = self.gates[g].coming {
            // The one that was coming waits where it is.
            self.hulls[i].go = false;
        }
        let at = &self.plan.gates[g];
        let base = if env.yaw.abs() > PI * 0.5 { PI } else { 0.0 };
        let off = [env.ship[0] - at.x, env.ship[2] - at.z, wrap(env.yaw - base)];
        let h = &mut self.hulls[PLAYER];
        (h.at, h.gate, h.yaw, h.off) = (At::Pallet, g, base, off);
        self.guest_box();
        (self.call, self.down, self.vault.order) = (false, false, None);
        let gate = &mut self.gates[g];
        (gate.on, gate.guest, gate.came) = (Some(PLAYER), true, true);
        self.stage(g, Stage::Clamp);
        news.push(News::Say(
            format!("Пол уйдёт вниз через {} с", self.plan.times.clamp),
            "едем в личный ангар · взлёт отменит спуск".into(),
            "ok",
        ));
        news.push(News::Fact(
            "port_player",
            json!({"gate": self.plan.gates[g].name, "at": "floor"}),
        ));
    }

    /// The pilot's ship on top and going down for its box again, or up.
    pub(super) fn guest_top(&mut self) {
        self.guest_box();
    }

    /// The debugger put the ship somewhere: what it had here is free again.
    /// On a gate it stands with the floor up, and no clock runs.
    pub fn placed(&mut self, gate: Option<usize>) {
        if !self.on {
            return;
        }
        let was = self.hulls[PLAYER].at;
        for c in &mut self.cells {
            *c = c.filter(|i| *i != PLAYER);
        }
        // Its pallet goes back to a magazine that has room.
        if matches!(was, At::Roll | At::Wait | At::Box | At::Stow)
            && let Some(g) = (0..self.gates.len()).min_by_key(|g| self.gates[*g].store)
        {
            self.gates[g].store += 1;
        }
        for g in 0..self.gates.len() {
            let gate = &mut self.gates[g];
            gate.next = gate.next.filter(|i| *i != PLAYER);
            gate.off = gate.off.filter(|i| *i != PLAYER);
            gate.gone = gate.gone.filter(|i| *i != PLAYER);
            gate.coming = gate.coming.filter(|i| *i != PLAYER);
            if gate.on == Some(PLAYER) {
                gate.on = None;
                if matches!(gate.stage, Stage::Clamp | Stage::Keep) {
                    self.stage(g, Stage::Top);
                }
            }
        }
        (self.ask, self.call, self.down) = (None, false, false);
        self.vault.order = None;
        let h = &mut self.hulls[PLAYER];
        (h.at, h.cell, h.leaving) = (At::Away, None, false);
        let Some(g) = gate else {
            return;
        };
        // Whoever has this gate now gives it up: the debugger's word.
        self.clear_gate(g);
        let h = &mut self.hulls[PLAYER];
        (h.at, h.gate, h.yaw, h.off) = (At::Pallet, g, 0.0, [0.0; 3]);
        self.guest_box();
        let gate = &mut self.gates[g];
        (gate.on, gate.guest, gate.keep) = (Some(PLAYER), true, NEVER);
        self.stage(g, Stage::Keep);
    }

    /// The floor is up and empty at once; the ship that was on it is away.
    fn clear_gate(&mut self, g: usize) {
        for i in 1..self.hulls.len() {
            let h = &self.hulls[i];
            let here = self.gates[g].on == Some(i)
                || self.gates[g].gone == Some(i)
                || (self.gates[g].coming == Some(i) && h.go);
            if here {
                if let Some(c) = h.cell {
                    self.cells[c] = None;
                }
                self.gates[g].coming = self.gates[g].coming.filter(|x| *x != i);
                self.hulls[i].cell = None;
                self.gone(i);
            }
        }
        // One that is just rolling onto the floor leaves its pallet below.
        if let Some(i) = self.gates[g].next
            && self.hulls[i].cell == Some(self.lift_cell(g))
        {
            for c in &mut self.cells {
                *c = c.filter(|x| *x != i);
            }
            self.gates[g].next = None;
            self.gates[g].store += 1;
            self.hulls[i].cell = None;
            self.gone(i);
        }
        if !self.gates[g].pallet && self.gates[g].shelf.is_none() {
            // The pallet of the empty floor: from the magazine that has more.
            let from = (0..self.gates.len()).max_by_key(|k| self.gates[*k].store);
            self.gates[from.unwrap_or(g)].store -= 1;
        }
        let gate = &mut self.gates[g];
        gate.shelf = None;
        gate.pallet = true;
        (gate.on, gate.off, gate.gone) = (None, None, None);
        gate.lift = Drive::put(self.plan.deck);
        (gate.turn, gate.lid, gate.bar) = (Drive::default(), Drive::default(), Drive::default());
        self.stage(g, Stage::Top);
    }

    /// The hangar has the player's ship: it cannot take off.
    pub fn holds_ship(&self) -> bool {
        let Some(h) = self.hulls.first() else {
            return false;
        };
        match h.at {
            At::Roll | At::Wait | At::Box | At::Stow => true,
            At::Pallet => !matches!(self.gates[h.gate].stage, Stage::Clamp | Stage::Keep),
            _ => false,
        }
    }

    /// What the gate is busy with, in words.
    fn busy(&self, g: usize) -> String {
        let gate = &self.gates[g];
        let name = |i: Option<usize>| match i {
            Some(PLAYER) => "ваше судно".to_string(),
            Some(i) => format!("«{}»", self.hulls[i].name),
            None => "пустую паллету".to_string(),
        };
        let what = match gate.stage {
            Stage::Top if gate.coming.is_some() => format!("ждёт {}", name(gate.coming)),
            Stage::Top => "свободна".into(),
            Stage::Land => format!("принимает {}", name(gate.coming)),
            Stage::Clamp | Stage::Down => format!("опускает {}", name(gate.on)),
            Stage::Swap => "меняет суда внизу".into(),
            Stage::Up => format!("поднимает {}", name(gate.on)),
            Stage::Launch => format!("выпускает {}", name(gate.gone)),
            Stage::Clear => "проветривает ворота".into(),
            Stage::Keep => format!("держит {}", name(gate.on)),
        };
        format!("{} {what}", self.plan.gates[g].name)
    }

    /// The fixed part for the page.
    pub fn info_json(&self) -> Value {
        let boxes: Vec<Value> = (0..self.cells.len())
            .filter(|c| self.on && self.is_box(*c))
            .map(|c| {
                let at = self.at_cell(c);
                json!({"name": self.box_name(c), "cell": at, "at": self.plan.cell(at)})
            })
            .collect();
        let hulls: Vec<Value> = (self.hulls.iter())
            .map(|h| json!({"name": h.name, "kind": h.kind, "half": h.half}))
            .collect();
        json!({"on": self.on, "boxes": boxes, "hulls": hulls,
            "gate_len": GATE_LEN, "hull_len": HULL_LEN})
    }

    /// The changing part for the boards (a few times a second).
    pub fn state_json(&self) -> Value {
        if !self.on {
            return json!({"on": false});
        }
        let port = |i: usize| match self.hulls[i].port.as_str() {
            "station" => "Главная станция",
            "belt_station" => "Станция пояса",
            "settlement" => "Поселение",
            _ => "",
        };
        let ship = |i: Option<usize>| {
            i.map(|i| {
                let h = &self.hulls[i];
                let kind = self.plan.kinds.get(&h.kind).map_or("", |k| k.name.as_str());
                json!({"name": h.name, "kind": kind, "port": port(i),
                    "eta_s": (h.at == At::In).then(|| self.line(i).left(h.run.x).round())})
            })
        };
        let gates: Vec<Value> = (0..self.gates.len())
            .map(|g| {
                let x = &self.gates[g];
                let left =
                    (x.stage == Stage::Keep && x.keep != NEVER).then(|| (x.keep - self.tick) / HZ);
                json!({"name": self.plan.gates[g].name, "stage": x.stage, "for_s": self.lasts(g),
                    "text": self.busy(g), "why": x.why, "on": ship(x.on), "coming": ship(x.coming),
                    "next": ship(x.next), "store": x.store, "ready_s": self.ready_in(g).round(),
                    "keep_s": left})
            })
            .collect();
        let hulls: Vec<Value> = (0..self.hulls.len())
            .map(|i| {
                let h = &self.hulls[i];
                let named = |c: &usize| self.is_box(*c) || self.is_own(*c);
                let cell = h.cell.filter(named).map(|c| self.box_name(c));
                let left = (h.at == At::Box && h.until != NEVER)
                    .then(|| ((h.until - self.tick) / HZ).max(0));
                json!({"name": h.name, "at": h.at, "box": cell, "port": port(i),
                    "leaving": h.leaving, "left_s": left})
            })
            .collect();
        let watch: BTreeMap<&str, Value> = (self.watch.iter())
            .map(|(k, s)| {
                let r = |x: f64| (x * 10.0).round() / 10.0;
                (
                    *k,
                    json!({"n": s.n, "mean": r(s.mean_s()), "p95": r(s.p95_s()),
                    "max": r(s.max as f64 * H), "plan": self.planned(k)}),
                )
            })
            .collect();
        let me = &self.hulls[PLAYER];
        let mine = (0..self.gates.len()).find(|g| self.gates[*g].coming == Some(PLAYER));
        json!({
            "on": true, "gates": gates, "hulls": hulls, "watch": watch, "said": self.said,
            "sky": {"now": self.flying(), "max": self.plan.sky_max, "peak": self.peak},
            "pallets": {"now": self.pallets(), "all": self.pallets_all()},
            "elsewhere": self.elsewhere,
            "room": self.room_json(),
            "player": {
                "at": me.at,
                "gate": matches!(me.at, At::Pallet | At::Wait)
                    .then(|| self.plan.gates[me.gate].name.clone()),
                "box": me.cell.filter(|c| self.is_own(*c)).map(|c| self.box_name(c)),
                "held": self.holds_ship(),
                "called": self.call,
                "up_s": self.call.then(|| self.soonest(0.0).1.round()),
                "asked": self.ask.is_some() || mine.is_some(),
                "granted": mine.filter(|g| self.gates[*g].stage == Stage::Land)
                    .map(|g| self.plan.gates[g].name.clone()),
                "wait_s": mine.map(|g| self.ready_in(g).round()),
                "wait_at": self.plan.wait,
            },
        })
    }

    /// The planned length of a phase; a whole cycle is the sum of them.
    pub fn planned(&self, phase: &str) -> f64 {
        match phase {
            "cycle" => self.plan.plan.values().sum(),
            p => self.plan.plan.get(p).copied().unwrap_or(0.0),
        }
    }

    pub(super) fn say(&mut self, t: f64, a: &str, b: &str, tone: &str) {
        self.said.n += 1;
        self.said.t = t;
        (self.said.a, self.said.b, self.said.tone) = (a.into(), b.into(), tone.into());
    }
}

impl World {
    fn hangar_env(&self, frame: &Frame) -> Env {
        self.hangar_env_of(&self.hangar.plan, frame)
    }

    /// The same while the hangars are out of the world for a tick.
    fn hangar_env_of(&self, plan: &Plan, frame: &Frame) -> Env {
        let person = &self.region.person;
        let on_foot = person.mode != 1 && !person.aboard;
        let landed = self.ship.mode == Mode::Landed;
        let q = Quat::from_basis(frame.x, frame.y, frame.z).conj();
        let on_gate = match &self.ship.landed {
            LandedOn::Pad { place, pad, .. } if landed && *place == plan.place => {
                (plan.gates.iter()).position(|g| g.pad == *pad)
            }
            _ => None,
        };
        Env {
            eyes: person.eyes.filter(|_| on_foot).map(|e| frame.to_local(e)),
            ship: frame.to_local(self.ship.pos),
            yaw: heading(q.compose(self.ship.q)),
            landed,
            on_gate,
            pilot: person.mode == 1,
            aboard: !on_foot,
            cars: self.cars_about(),
            open: self.stern.x > 0.0,
            boats: Vec::new(),
        }
    }

    /// The hangars live on their own ticks; the player's ship goes with its
    /// pallet.
    pub(crate) fn hangar_tick(&mut self, dt: f64) {
        if !self.hangar.on {
            return;
        }
        let place = &self.hangar.plan.place;
        let Some(frame) = self.places.get(place).map(|p| p.frame.clone()) else {
            return;
        };
        let mut env = self.hangar_env(&frame);
        let mut h = std::mem::take(&mut self.hangar);
        h.rest += dt;
        let n = (h.rest * HZ as f64 + 1e-6).floor() as i64;
        let mut news = Vec::new();
        for _ in 0..n {
            h.rest -= H;
            env.boats = Hangars::boats(&self.lanes, &h.plan.place);
            for x in h.step(&env) {
                if let News::Swap(from, to) = x {
                    self.own_swap(from, to, &frame, h.pose(PLAYER, 0.0));
                    let boats = std::mem::take(&mut env.boats);
                    env = Env {
                        boats,
                        ..self.hangar_env_of(&h.plan, &frame)
                    };
                } else {
                    news.push(x);
                }
            }
            if h.tick.rem_euclid(HZ) == 0 {
                self.lanes.hold = (env.boats.iter().enumerate())
                    .map(|(k, b)| h.holds(k, b))
                    .collect();
            }
        }
        h.rest = h.rest.max(0.0);
        for x in news {
            match x {
                News::Fact(kind, data) => self.fact(kind, data),
                News::Say(a, b, tone) => h.say(self.t, &a, &b, tone),
                News::Swap(..) => {}
            }
        }
        if matches!(
            h.hulls[PLAYER].at,
            At::Pallet | At::Roll | At::Wait | At::Box | At::Stow
        ) && let LandedOn::Pad { local, local_q, .. } = &mut self.ship.landed
        {
            let p = h.pose(PLAYER, h.part());
            (*local, *local_q) = (p.pos, p.q().0);
            let at = frame.to_system(p.pos);
            if dt > 0.0 {
                self.ship.vel = scale(sub(at, self.ship.pos), 1.0 / dt);
            }
            self.ship.pos = at;
            let fq = Quat::from_basis(frame.x, frame.y, frame.z);
            self.ship.q = fq.compose(p.q()).normalized();
        }
        self.hangar = h;
        self.room_carry();
        self.crane_tick(dt);
        self.own_near(n > 0);
    }

    /// The pilot pulls up while the hangar holds the ship.
    pub(crate) fn hangar_refuses(&mut self) {
        let h = &self.hangar;
        if self.t - h.said.t < 4.0 {
            return;
        }
        let b = match h.hulls[PLAYER].at {
            At::Box => "судно в личном ангаре · наверх: T",
            _ => "подождите: пол движется",
        };
        let t = self.t;
        self.hangar
            .say(t, "Взлёт закрыт: судно в ангаре под палубой", b, "warn");
    }

    /// The debugger or the start of a game has put the ship on a pad or into
    /// space.
    pub(crate) fn hangar_placed(&mut self) {
        let gate = match &self.ship.landed {
            LandedOn::Pad { place, pad, .. } if *place == self.hangar.plan.place => {
                (self.hangar.plan.gates.iter()).position(|g| g.pad == *pad)
            }
            _ => None,
        };
        self.hangar.placed(gate);
    }

    /// The player's ship against the port's ships in the air: a blow by the
    /// closing speed. They hold their line; the player's ship gives way.
    pub(crate) fn collide_hulls(&mut self) {
        if !self.hangar.on {
            return;
        }
        let Some(frame) = (self.places.get(&self.hangar.plan.place)).map(|p| p.frame.clone())
        else {
            return;
        };
        if dist(self.ship.pos, frame.origin) > 14_000.0 {
            return;
        }
        let ea = [
            HULL_HALF[0],
            (HULL_HALF[1] - HULL_SOLID_BOTTOM) * 0.5,
            HULL_HALF[2],
        ];
        let mid = (self.ship).to_system([0.0, (HULL_HALF[1] + HULL_SOLID_BOTTOM) * 0.5, 0.0]);
        let at = frame.to_local(mid);
        for (i, p, q, half, vel) in self.hangar.aloft() {
            if dist(p, at) > 26.0 {
                continue;
            }
            let own = |v: V3| q.unrotate(v);
            let axis = |v: V3| own(frame.dir_to_local(self.ship.q.rotate(v)));
            let ua = [
                axis([1.0, 0.0, 0.0]),
                axis([0.0, 1.0, 0.0]),
                axis([0.0, 0.0, 1.0]),
            ];
            let Some((n, depth)) = obb_aabb(own(sub(at, p)), ua, ea, [0.0; 3], half) else {
                continue;
            };
            let (n, v) = (
                norm(frame.dir_to_system(q.rotate(n))),
                frame.dir_to_system(vel),
            );
            self.ship.vel = sub(self.ship.vel, v);
            let hard = -dot(self.ship.vel, n);
            self.bounce(n, depth, false);
            self.ship.vel = add(self.ship.vel, v);
            if hard > 2.0 && self.t - self.hangar.said.t > 3.0 {
                let name = self.hangar.hulls[i].name.clone();
                self.fact(
                    "hull_hit",
                    json!({"ship": name, "speed": hard.round(), "at": self.ship.pos}),
                );
                let t = self.t;
                self.hangar.say(
                    t,
                    &format!("Столкновение: «{name}»"),
                    "держитесь в стороне от линий порта",
                    "alarm",
                );
            }
        }
    }

    /// `hangar_info`, `hangar_request`, `hangar_cancel`, `hangar_call`,
    /// `hangar_down`, `hangar_order`, `hangar_stop`; `None` for other kinds.
    pub(crate) fn hangar_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        if !["hangar_", "crane_", "freight_"]
            .iter()
            .any(|p| kind.starts_with(p))
        {
            return None;
        }
        if !self.hangar.on {
            return Some(Err("здесь нет ангаров".into()));
        }
        Some(match kind {
            "hangar_info" => Ok(self.hangar.info_json()),
            "hangar_request" => self.hangar_request(),
            "hangar_cancel" => self.hangar_cancel(),
            "hangar_call" => self.hangar_call(a),
            "hangar_down" => self.hangar_down(),
            "hangar_order" => self.own_order(a),
            "hangar_stop" => self.own_stop(a),
            "hangar_room" => self.own_room(a),
            "crane_drive" => self.crane_drive(a),
            "crane_grip" => self.crane_grip(a),
            "freight_call" => self.freight_call(a),
            "freight_store" => self.freight_store(a),
            "freight_tow" => self.freight_tow(a),
            _ => Err(format!("нет действия {kind}")),
        })
    }

    /// A pilot asks for a hangar. The answer is a gate, or why not, until
    /// when, where to wait and what there is instead.
    fn hangar_request(&mut self) -> Res<Value> {
        let place = &self.hangar.plan.place;
        let (frame, pad) = (self.places.get(place))
            .map(|p| (p.frame.clone(), p.pads.first().map(|x| x.name.clone())))
            .ok_or("здесь нет ангаров")?;
        let t = self.t;
        let h = &mut self.hangar;
        if !self.ship.power_on {
            return Err("питание выключено".into());
        }
        if self.ship.mode == Mode::Landed {
            return Err("судно стоит на площадке".into());
        }
        if dist(frame.to_local(self.ship.pos), h.plan.wait) > R_ASK {
            return Err("порт не слышит: дальше 15 км".into());
        }
        if h.ask.is_some() || h.gates.iter().any(|g| g.coming == Some(PLAYER)) {
            return Err("ангар уже обещан вам: ждите ворота".into());
        }
        let g = (0..h.gates.len())
            .filter(|g| h.gates[*g].coming.is_none())
            .min_by_key(|g| (h.ready_in(*g) * 10.0) as i64);
        if let Some(g) = g.filter(|g| h.gates[*g].stage == Stage::Top) {
            h.gates[g].coming = Some(PLAYER);
            let name = h.plan.gates[g].name.clone();
            let to = h.box_name(h.stand());
            return Ok(json!({"gate": name, "granted": true, "wait_s": 0, "box": to}));
        }
        h.ask = Some(Ask { since: h.tick });
        let why: Vec<String> = (0..h.gates.len()).map(|g| h.busy(g)).collect();
        let wait = (0..h.gates.len())
            .map(|g| h.ready_in(g))
            .fold(f64::INFINITY, f64::min);
        let instead = pad.unwrap_or_else(|| "открытая площадка".into());
        let text = format!(
            "{}. Свободно через {}. Ждите у маяка ожидания: 400 м южнее ворот, 240 м над палубой. Вместо этого: {instead}, она открыта",
            why.join(", "),
            clock(wait)
        );
        h.say(
            t,
            &format!("{} · ждать {}", why.join(", "), clock(wait)),
            &format!("маяк ожидания в 400 м южнее ворот · или {instead}"),
            "warn",
        );
        Ok(json!({"granted": false, "why": why, "wait_s": wait.round(),
            "wait_at": h.plan.wait, "instead": instead, "text": text}))
    }

    fn hangar_cancel(&mut self) -> Res<Value> {
        let t = self.t;
        let h = &mut self.hangar;
        let mine = (h.gates.iter()).position(|g| g.coming == Some(PLAYER));
        if h.ask.take().is_none() && mine.is_none() {
            return Err("захода нет".into());
        }
        if let Some(g) = mine {
            h.gates[g].coming = None;
        }
        h.say(t, "Заход в ангар отменён", "T: попросить снова", "ok");
        Ok(json!({}))
    }

    /// The ship is called up from its box: from the cockpit, from the post by
    /// the lift or with the wristband near the port.
    fn hangar_call(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let frame = (self.places.get(&self.hangar.plan.place))
            .map(|p| p.frame.clone())
            .ok_or("здесь нет ангаров")?;
        let t = self.t;
        let h = &mut self.hangar;
        let at = &h.plan.gates[0];
        if dist(frame.to_local(p), [at.x, h.plan.deck, at.z]) > R_CALL {
            return Err("порт не слышит: дальше 1,5 км".into());
        }
        let me = &h.hulls[PLAYER];
        match me.at {
            At::Pallet if h.gates[me.gate].stage == Stage::Keep => {
                let name = &h.plan.gates[me.gate].name;
                return Err(format!("судно уже наверху: ангар {name}"));
            }
            At::Away | At::In | At::Out => return Err("вашего судна нет в ангарах".into()),
            At::Stow => return Err("судно в хранилище: подайте его с терминала кораблей".into()),
            _ if h.call => return Err("судно уже вызвано".into()),
            _ => {}
        }
        h.call = true;
        let wait = h.soonest(0.0).1;
        h.say(
            t,
            &format!("Судно вызвано: наверху через {}", clock(wait)),
            "ангар покажет табло у ворот",
            "ok",
        );
        Ok(json!({"wait_s": wait.round()}))
    }

    fn hangar_down(&mut self) -> Res<Value> {
        let h = &mut self.hangar;
        let me = &h.hulls[PLAYER];
        let ok =
            me.at == At::Pallet && matches!(h.gates[me.gate].stage, Stage::Clamp | Stage::Keep);
        if !ok {
            return Err("судно не стоит на полу ангара".into());
        }
        h.down = true;
        Ok(json!({}))
    }
}
