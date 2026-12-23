//! Outside the walls: the guard's rovers after the player, the ride back for
//! who gives up, and the register at the stash where a record is erased.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, dist, mad, norm, sub};
use super::super::super::terrain::MOON_CENTER;
use super::guards::{wrap, yaw_of};
use super::{Phase, line};
use serde_json::{Value, json};

/// The chase over the moon.
#[derive(Clone, Debug, Default)]
pub(super) struct Chase {
    /// Seconds since it began; before zero the patrol gets ready.
    t: f64,
    pub(super) cars: Vec<usize>,
    /// Seconds out of sight, seconds far away, seconds beside a player who
    /// stopped.
    lost: f64,
    far: f64,
    near: f64,
    next: f64,
    dist: f64,
    seen: bool,
    /// The player's vehicle shows its lights.
    lit: bool,
    /// They stand beside the player and wait for the surrender.
    stop: bool,
    /// The vehicle that takes the player back, and whether it is on its way.
    pub(super) ride: Option<usize>,
    sent: bool,
}

impl Chase {
    /// Do they drive the player back now?
    pub(super) fn rides(&self) -> bool {
        self.ride.is_some()
    }

    /// A chase that begins after so many seconds.
    pub(super) fn after(s: f64) -> Chase {
        Chase {
            t: -s,
            dist: 9_999.0,
            ..Chase::default()
        }
    }
}

/// The hack at the register.
#[derive(Clone, Debug, Default)]
pub(super) struct Hack {
    id: String,
    what: String,
    began: f64,
    /// When the knob was held last, and where.
    fed: f64,
    knob: f64,
    k: f64,
    /// How many records were erased before: each is a little harder.
    n: usize,
}

impl World {
    /// Two rovers of the guard after the player until they lose the trail.
    pub(super) fn prison_chase(&mut self, dt: f64) {
        let Some(eyes) = self.region.person.eyes else {
            return;
        };
        let Some(mut c) = self.region.prison.chase.take() else {
            return;
        };
        let cfg = self.region.prison.cfg.clone();
        let cc = &cfg.chase;
        let was = c.t;
        c.t += dt;
        if c.t < 0.0 {
            self.region.prison.chase = Some(c);
            return;
        }
        // The first car goes, the second a little after it.
        if was < 0.0 || (was < cc.second_s && c.t >= cc.second_s) {
            if let Some(i) = self.prison_chaser(&c.cars) {
                c.cars.push(i);
            }
            if was < 0.0 {
                self.prison_alarm("погоня");
            }
        }
        let mine = self.region.fleet.player.map(|p| p.0);
        if let Some(i) = c.ride {
            self.prison_ride(c, i, mine == Some(i));
            return;
        }
        let at = |w: &World, i: usize| w.region.fleet.cars[i].pos;
        let near = c.cars.iter().map(|i| dist(at(self, *i), eyes));
        c.dist = near.fold(9_999.0, f64::min);
        // Lights are seen from far away, a dark vehicle only from near.
        c.lit = mine.is_some_and(|i| self.region.fleet.cars[i].lights);
        let far = if c.lit { cc.see_m } else { cc.dark_m };
        c.next -= dt;
        if c.next <= 0.0 {
            c.next = 0.8;
            let sees = |i: &usize| self.prison_sees(at(self, *i), eyes, far);
            c.seen = c.cars.iter().any(sees);
            if !c.stop {
                let to = self.region.geo.xz(eyes);
                for (k, i) in c.cars.clone().into_iter().enumerate() {
                    self.prison_steer(i, to, k);
                }
            }
        }
        // Lost: far enough, out of sight long enough, or so far from the
        // prison that the guards turn round.
        c.far = if c.dist > cc.away_m { c.far + dt } else { 0.0 };
        // At first they know where the player went, though the wall hides him.
        let hot = c.seen || c.t < cc.hot_s;
        c.lost = if hot { 0.0 } else { c.lost + dt };
        let blind = c.lost > cc.blind_s && c.dist > cc.blind_m;
        let home = self.places.get(&cfg.place).map(|p| p.frame.origin);
        let leash = home.is_some_and(|h| dist(h, eyes) > cc.leash_m) && c.dist > 60.0;
        if c.t > cc.second_s + 3.0 && (c.far > cc.away_s || blind || leash) {
            self.prison_away(&c);
            return;
        }
        // They stand beside a player who stopped, and wait.
        let v = mine.map_or(0.0, |i| self.region.fleet.cars[i].v.abs());
        c.near = if c.dist < cc.stop_m && v < 2.0 {
            c.near + dt
        } else {
            0.0
        };
        if !c.stop && c.near > cc.stop_s {
            c.stop = true;
            for i in c.cars.clone() {
                let car = &mut self.region.fleet.cars[i];
                car.go = None;
                car.locked = false;
            }
            self.prison_say("stop");
        }
        if c.stop {
            if let Some(i) = mine.filter(|i| c.cars.contains(i)) {
                c.ride = Some(i);
            } else if c.dist > cc.stop_m + 6.0 {
                c.stop = false;
                c.near = 0.0;
                c.next = 0.0;
            }
        }
        self.region.prison.chase = Some(c);
    }

    /// Does a driver at `from` see the player: nothing but the vacuum between?
    pub(super) fn prison_sees(&self, from: V3, eyes: V3, far: f64) -> bool {
        let a = mad(from, norm(sub(from, MOON_CENTER)), 1.7);
        let (d, l) = line(a, eyes);
        l < far && !self.smoke_between(a, eyes) && self.wall_ray(a, d, l - 2.5).is_none()
    }

    /// A vehicle for the chase: a guards' rover left in the yard, else one
    /// more out of the garage behind the wall.
    fn prison_chaser(&mut self, have: &[usize]) -> Option<usize> {
        let place = self.region.prison.cfg.place.clone();
        let mine = self.region.fleet.player.map(|p| p.0);
        let home = self.places.get(&place)?.frame.origin;
        let i = self
            .region
            .fleet
            .cars
            .iter()
            .enumerate()
            .find(|(i, c)| {
                c.owner == place
                    && !c.hidden
                    && !c.wreck
                    && Some(*i) != mine
                    && !have.contains(i)
                    && dist(c.pos, home) < 90.0
            })
            .map(|x| x.0);
        let i = match i {
            Some(i) => i,
            None => {
                let (_, at) = self.spot(&place, "park_1")?;
                let xz = self.region.geo.xz(at);
                let yaw = self.prison_yaw(180.0);
                self.fleet_spawn("rover", "guard", &place, xz[0], xz[1], yaw)
            }
        };
        let c = &mut self.region.fleet.cars[i];
        c.siren = true;
        c.lights = true;
        c.engine = true;
        c.energy = 100.0;
        if let Some(s) = c.seats.first_mut() {
            *s = "guard".into();
        }
        Some(i)
    }

    /// Two points of an arc for a vehicle whose goal is behind it.
    fn arc(at: [f64; 2], yaw: f64, goal: [f64; 2]) -> Vec<[f64; 2]> {
        let turn = wrap(yaw_of(goal[0] - at[0], goal[1] - at[1]) - yaw);
        if turn.abs() < 1.1 {
            return Vec::new();
        }
        [0.45, 0.95]
            .iter()
            .map(|a| {
                let y = yaw + turn.signum() * a;
                let r = 11.0 * a / 0.45;
                [at[0] - y.sin() * r, at[1] - y.cos() * r]
            })
            .collect()
    }

    /// Point a chaser at the player: through the gate first, round when the
    /// player is behind it.
    fn prison_steer(&mut self, i: usize, to: [f64; 2], k: usize) {
        let cfg = self.region.prison.cfg.clone();
        let (at, yaw) = self.fleet_at(i);
        let Some(f) = self.places.get(&cfg.place).map(|p| p.frame.clone()) else {
            return;
        };
        let l = f.to_local(self.region.fleet.cars[i].pos);
        let mut pts: Vec<[f64; 2]> = Vec::new();
        if l[0].abs() < 52.0 && l[2] < 50.0 && l[2] > -56.0 {
            for q in [
                [-10.5, 0.0, 32.5],
                [-4.5, 0.0, 37.5],
                [-1.0, 0.0, 46.0],
                [0.0, 0.0, 58.0],
            ] {
                if q[2] > l[2] + 3.0 {
                    pts.push(self.region.geo.xz(f.to_system(q)));
                }
            }
        }
        // The second keeps to one side.
        let d = (to[0] - at[0]).hypot(to[1] - at[1]);
        let mut goal = to;
        if k > 0 && d > 40.0 {
            let n = [-(to[1] - at[1]) / d, (to[0] - at[0]) / d];
            goal = [to[0] + n[0] * 14.0, to[1] + n[1] * 14.0];
        }
        if pts.is_empty() {
            pts = World::arc(at, yaw, goal);
        }
        pts.push(goal);
        let v = if d > cfg.chase.far_m {
            cfg.chase.v_far
        } else {
            cfg.chase.v
        };
        self.fleet_go(i, &pts, v);
    }

    /// Given up: they drive the player back to the yard.
    fn prison_ride(&mut self, mut c: Chase, i: usize, aboard: bool) {
        let cfg = self.region.prison.cfg.clone();
        let Some(f) = self.places.get(&cfg.place).map(|p| p.frame.clone()) else {
            return;
        };
        if aboard {
            if !c.sent {
                c.sent = true;
                let (at, yaw) = self.fleet_at(i);
                let gate = self.region.geo.xz(f.to_system([2.3, 0.0, 84.0]));
                let mut pts = World::arc(at, yaw, gate);
                pts.push(gate);
                for q in [[2.3, 0.0, 60.0], [3.0, 0.0, 44.0], [4.6, 0.0, 29.0]] {
                    pts.push(self.region.geo.xz(f.to_system(q)));
                }
                self.region.fleet.cars[i].siren = false;
                self.fleet_go(i, &pts, 17.0);
            }
            self.region.prison.chase = Some(c);
            return;
        }
        // Out of the vehicle: before the gate the chase goes on.
        let home = dist(f.origin, self.region.fleet.cars[i].pos) < 90.0;
        if !home {
            c.ride = None;
            c.sent = false;
            c.stop = false;
            c.near = 0.0;
            self.region.prison.chase = Some(c);
            return;
        }
        for k in c.cars {
            if k != i {
                self.prison_car_home(k);
            } else if let Some(s) = self.region.fleet.cars[k].seats.first_mut() {
                s.clear();
            }
        }
        let s = &mut self.region.prison;
        s.left_s = s.left_s.max(60.0);
        let g = s.guards.iter().position(|g| g.id == "guard_gate");
        self.prison_caught(g.unwrap_or(0));
    }

    /// The trail is cold: the patrol goes home, the way to the stash is open.
    fn prison_away(&mut self, c: &Chase) {
        for i in &c.cars {
            self.region.fleet.cars[*i].siren = false;
            if let Some(s) = self.region.fleet.cars[*i].seats.first_mut() {
                s.clear();
            }
            self.prison_car_home(*i);
        }
        let s = &mut self.region.prison;
        s.alarm = None;
        s.note = true;
        self.fact("prison_away", json!({"seconds": c.t}));
        self.story_done("law_away");
        self.prison_say("away");
    }

    /// A guards' vehicle back on its bay, one more of the chase out of the
    /// world (nobody looks).
    pub(super) fn prison_car_home(&mut self, i: usize) {
        if self.region.fleet.player.is_some_and(|p| p.0 == i) {
            return;
        }
        let Some(c) = self.region.fleet.cars.get(i) else {
            return;
        };
        let spot = match c.id.as_str() {
            "v_rover3" => "park_1",
            "v_rover4" => "park_2",
            _ => {
                self.fleet_hide(i);
                return;
            }
        };
        let place = self.region.prison.cfg.place.clone();
        if let Some((s, at)) = self.spot(&place, spot) {
            let xz = self.region.geo.xz(at);
            let yaw = self.prison_yaw(s["yaw"].as_f64().unwrap_or(0.0));
            self.fleet_place(i, xz[0], xz[1], yaw);
            let c = &mut self.region.fleet.cars[i];
            c.engine = false;
            c.siren = false;
            c.lights = false;
            c.locked = true;
        }
    }

    pub(super) fn chase_json(&self) -> Value {
        let Some(c) = &self.region.prison.chase else {
            return Value::Null;
        };
        let name = |i: &usize| self.region.fleet.cars[*i].id.clone();
        let cars: Vec<String> = c.cars.iter().map(name).collect();
        json!({"t": c.t, "cars": cars, "dist": c.dist, "seen": c.seen, "lost": c.lost,
               "lit": c.lit, "stop": c.stop, "ride": c.ride.is_some()})
    }

    // ----- the register -----

    /// The records that the register holds of the player: the law's, or the
    /// prison's own while the law keeps none.
    pub(super) fn prison_records(&self) -> Vec<(String, String)> {
        let law = self.law_records();
        if law.is_empty() {
            self.region.prison.own.clone()
        } else {
            law
        }
    }

    /// The band of the signal now: (its middle, its width), 0…1.
    fn hack_band(&self, h: &Hack) -> (f64, f64) {
        let c = &self.region.prison.cfg.hack;
        let t = self.t - h.began;
        let n = h.n as f64;
        let k = 0.75 + 0.12 * n;
        let slow = (t * 0.62 * k + n * 2.1).sin();
        let fast = (t * 1.47 * k + 0.8 + n).sin();
        (
            0.5 + 0.27 * slow + 0.09 * fast,
            (c.band - c.band_step * n).max(0.09),
        )
    }

    pub(super) fn hack_json(&self) -> Value {
        let Some(h) = &self.region.prison.hack else {
            return Value::Null;
        };
        let (m, w) = self.hack_band(h);
        json!({"id": h.id, "what": h.what, "band": [m, w], "knob": h.knob, "k": h.k, "n": h.n})
    }

    pub(super) fn prison_hack_run(&mut self, dt: f64) {
        let Some(mut h) = self.region.prison.hack.take() else {
            return;
        };
        let cfg = self.region.prison.cfg.clone();
        let reach = cfg.hack.reach + 0.6;
        let eyes = self.region.person.eyes;
        if !eyes.is_some_and(|e| self.at_terminal_within(e, "registry", reach).is_ok()) {
            return;
        }
        let (m, w) = self.hack_band(&h);
        let held = self.t - h.fed < 0.4 && (h.knob - m).abs() < w * 0.5;
        let k = dt / cfg.hack.need_s.max(0.1);
        h.k = (h.k + if held { k } else { -0.35 * k }).clamp(0.0, 1.0);
        if h.k < 1.0 {
            self.region.prison.hack = Some(h);
            return;
        }
        self.region.prison.erased += 1;
        self.region.prison.own.retain(|r| r.0 != h.id);
        self.law_erase(&h.id);
        self.fact("record_erased", json!({"record": h.id, "what": h.what}));
        if self.prison_records().is_empty() {
            // Nobody looks for the player: the things wait at the gate.
            self.region.prison.phase = Phase::None;
            self.region.prison.chase = None;
            self.prison_things_to_gate(&cfg);
            self.fact("prison_clean", json!({"records": 0}));
            self.story_done("law_clean");
            self.prison_say("clean");
        }
    }

    /// `prison_hack {id?, knob?}` at a register's desk with its key: begin on
    /// a record, then hold the knob in the moving band.
    pub(super) fn a_prison_hack(&mut self, a: &Value) -> Res<Value> {
        let cfg = self.region.prison.cfg.clone();
        let p = self.actor_pos(a)?;
        self.at_terminal_within(p, "registry", cfg.hack.reach)?;
        let list = &self.region.person.things;
        if !list.iter().any(|t| t.kind == cfg.hack.chip && t.carried()) {
            return Err("нужен «Ключ реестра»".into());
        }
        let now = self.t;
        if let Some(id) = a["id"].as_str() {
            let (id, what) = self
                .prison_records()
                .into_iter()
                .find(|r| r.0 == id)
                .ok_or("такой записи нет")?;
            self.region.prison.hack = Some(Hack {
                n: self.region.prison.erased.min(4),
                id: id.clone(),
                what,
                began: now,
                fed: now - 1.0,
                knob: 0.5,
                k: 0.0,
            });
            self.fact("hack", json!({"record": id}));
        }
        let hack = &mut self.region.prison.hack;
        let h = hack.as_mut().ok_or("выберите запись")?;
        if let Some(k) = a["knob"].as_f64() {
            h.knob = k.clamp(0.0, 1.0);
            h.fed = now;
        }
        Ok(json!({"id": h.id, "k": h.k}))
    }
}
