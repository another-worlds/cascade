//! Bullets, rockets, blasts, and the gun of the player's vehicle.
//!
//! A bullet is a thing that flies: every tick it moves on and the first
//! thing on that piece of its way stops it. So a shot can be led, dodged and
//! seen, and the picture shows the same bullet that hits. A bullet passes the
//! shooter's own people: they do not shoot when a friend stands in the way,
//! and a stray one does them no harm.
use super::super::super::World;
use super::super::super::math::{V3, add, cross, dist, dot, len, mad, norm, scale, sub};
use super::{Foe, MAN_R, Pose, Side, up_at};
use serde_json::json;

/// What an event shows (the page's flash, dust, sparks …).
pub const FLASH: u8 = 1;
pub const DUST: u8 = 2;
pub const SPARK: u8 = 3;
pub const BODY: u8 = 4;
pub const BLAST: u8 = 5;
pub const WRECK: u8 = 6;
pub const STONE: u8 = 7;

/// The guns' numbers for the page. 0, what a bullet has by default, is the
/// carbine of the people on foot; then a launcher, a light and a heavy turret.
pub const G_ROCKET: u8 = 1;
pub const G_LIGHT: u8 = 2;
pub const G_HEAVY: u8 = 3;

/// Who fired and with what.
#[derive(Clone, Debug, Default)]
pub struct Shooter {
    pub by: String,
    pub side: Side,
    pub player: bool,
    /// The target name of the shooter himself or his vehicle.
    pub skip: String,
    pub gun: u8,
    pub dmg: i64,
    pub range: f64,
    pub speed: f64,
    /// The blast's radius of a rocket, metres.
    pub radius: f64,
    /// May it hurt the player?
    pub hostile: bool,
}

/// A bullet or a rocket in flight.
#[derive(Clone, Debug, Default)]
pub struct Bullet {
    pub id: u32,
    pub gun: u8,
    pub pos: V3,
    pub dir: V3,
    pub speed: f64,
    pub flown: f64,
    pub range: f64,
    pub dmg: i64,
    pub radius: f64,
    pub side: Side,
    pub by: String,
    pub skip: String,
    pub player: bool,
    pub hostile: bool,
}

/// Something that flashed, for the page: kept a second and a half.
#[derive(Clone, Debug, Default)]
pub struct Event {
    pub id: u32,
    pub kind: u8,
    pub at: V3,
    pub n: V3,
    pub gun: u8,
    pub side: Side,
    pub player: bool,
    pub t: f64,
}

/// The local direction of a turret's angles (yaw + left, pitch + up).
pub fn turret_dir(a: [f64; 2]) -> V3 {
    [
        -a[0].sin() * a[1].cos(),
        a[1].sin(),
        -a[0].cos() * a[1].cos(),
    ]
}

/// The angles of a local direction.
pub fn turret_angles(d: V3) -> [f64; 2] {
    let l = len(d).max(1e-9);
    [(-d[0]).atan2(-d[2]), (d[1] / l).clamp(-1.0, 1.0).asin()]
}

/// What stops a bullet.
enum Stop {
    Player,
    Thing(String),
    Wall(V3),
}

impl World {
    pub(super) fn squad_event(
        &mut self,
        kind: u8,
        at: V3,
        n: V3,
        gun: u8,
        side: Side,
        player: bool,
    ) {
        let t = self.t;
        let s = &mut self.region.squads;
        s.next_event += 1;
        s.events.push(Event {
            id: s.next_event,
            kind,
            at,
            n,
            gun,
            side,
            player,
            t,
        });
        if s.events.len() > 160 {
            s.events.drain(..40);
        }
    }

    /// Turn a direction by a random angle of the given spread (degrees, one
    /// sigma).
    fn squad_scatter(&mut self, d: V3, spread: f64) -> V3 {
        if spread <= 0.0 {
            return d;
        }
        let (a, b) = (self.squad_roll().max(1e-9), self.squad_roll());
        let r = (-2.0 * a.ln()).sqrt().min(3.0) * spread.to_radians();
        let turn = b * std::f64::consts::TAU;
        let u = if d[1].abs() < 0.9 {
            [0.0, 1.0, 0.0]
        } else {
            [1.0, 0.0, 0.0]
        };
        let x = norm(cross(d, u));
        let y = cross(x, d);
        norm(add(
            d,
            add(scale(x, r * turn.cos()), scale(y, r * turn.sin())),
        ))
    }

    /// Fire from a muzzle along a direction with this spread.
    pub(super) fn squad_fire(&mut self, from: V3, dir: V3, spread: f64, s: &Shooter) {
        self.squad_volley(from, dir, spread, s, 1, 0.0);
    }

    /// The same with `n` needles in a fan `fan` degrees wide.
    pub(super) fn squad_volley(
        &mut self,
        from: V3,
        dir: V3,
        spread: f64,
        s: &Shooter,
        n: u32,
        fan: f64,
    ) {
        let dir = self.squad_scatter(norm(dir), spread);
        for _ in 1..n {
            let d = self.squad_scatter(dir, fan);
            self.squad_bullet(from, d, s);
        }
        self.squad_bullet(from, dir, s);
        self.squad_event(FLASH, from, dir, s.gun, s.side, s.player);
        // Everybody near hears it.
        let (t, side) = (self.t, s.side);
        for g in self.region.squads.groups.iter_mut() {
            if g.side == side && !(s.player && g.hostile) {
                continue;
            }
            let near = g.men.first().is_some_and(|m| dist(m.pos, from) < 230.0);
            if near && t - g.alarm_t > 1.0 {
                g.alarm_t = t;
                g.alarm_at = from;
            }
        }
    }

    fn squad_bullet(&mut self, from: V3, dir: V3, s: &Shooter) {
        let q = &mut self.region.squads;
        q.next += 1;
        q.bullets.push(Bullet {
            id: q.next,
            gun: s.gun,
            pos: from,
            dir,
            speed: s.speed,
            flown: 0.0,
            range: s.range,
            dmg: s.dmg,
            radius: s.radius,
            side: s.side,
            by: s.by.clone(),
            skip: s.skip.clone(),
            player: s.player,
            hostile: s.hostile,
        });
    }

    /// Is this vehicle one of that side's (its bullets pass it)?
    fn squad_friend_car(&self, i: usize, side: Side) -> bool {
        let s = &self.region.squads;
        if s.groups
            .iter()
            .any(|g| g.car == Some(i) && g.side == side && g.men.iter().any(|m| m.seat.is_some()))
        {
            return true;
        }
        let c = &self.region.fleet.cars[i];
        let owner = c.owner.as_str();
        match side {
            // The garrison spares its own, the trucks and the player's.
            Side::Garrison => owner != "raiders" || c.driver() == "player",
            Side::Rust => owner == "raiders" && c.driver() != "player",
        }
    }

    pub(super) fn squads_fly(&mut self, dt: f64) {
        let t = self.t;
        self.region.squads.events.retain(|e| t - e.t < 1.5);
        if self.region.squads.bullets.is_empty() {
            return;
        }
        let list = std::mem::take(&mut self.region.squads.bullets);
        let mut left = Vec::with_capacity(list.len());
        for mut b in list {
            let step = b.speed * dt;
            match self.squad_meet(&b, step) {
                None => {
                    b.pos = mad(b.pos, b.dir, step);
                    b.flown += step;
                    if b.flown < b.range {
                        left.push(b);
                    } else if b.radius > 0.0 {
                        self.squad_blast(&b);
                    }
                }
                Some((at, stop)) => {
                    b.pos = mad(b.pos, b.dir, at);
                    self.squad_land(&b, stop);
                }
            }
        }
        // Shots fired by what they set off come after them.
        left.append(&mut self.region.squads.bullets);
        self.region.squads.bullets = left;
    }

    /// The first thing on a bullet's next metres: (how far, what).
    fn squad_meet(&self, b: &Bullet, step: f64) -> Option<(f64, Stop)> {
        let mut best: Option<(f64, Stop)> = None;
        if let Some((d, n)) = self.wall_ray(b.pos, b.dir, step) {
            best = Some((d, Stop::Wall(n)));
        }
        let lim = |x: &Option<(f64, Stop)>| x.as_ref().map_or(step, |v| v.0);
        if let Some((d, target)) = self.region_ray(b.pos, b.dir, step, &b.skip)
            && d <= lim(&best)
            && !self.squad_spares(b, &target)
        {
            best = Some((d, Stop::Thing(target)));
        }
        // The player's own turret forgives a hand's width beside a person.
        let wide = self.region.squads.cfg.turret.k_player_r;
        if b.player && wide > 0.0 && best.is_none() {
            for g in self
                .region
                .squads
                .groups
                .iter()
                .filter(|g| g.side != b.side)
            {
                for (n, m) in g.men.iter().enumerate() {
                    if m.seat.is_some() || !m.fights() {
                        continue;
                    }
                    let up = up_at(m.pos);
                    if let Some(d) =
                        super::ray_man(b.pos, b.dir, m.pos, up, m.tall() + 0.1, MAN_R + wide, step)
                        && d <= lim(&best)
                    {
                        best = Some((d, Stop::Thing(format!("squad:{}/{n}", g.id))));
                    }
                }
            }
        }
        // The player on foot.
        if b.hostile
            && !b.player
            && self.region.person.mode != 2
            && let Some(e) = self.squad_player()
            && dist(e, b.pos) < step + 4.0
        {
            let up = up_at(e);
            let h = if self.region.person.crouch {
                1.15
            } else {
                1.72
            };
            let feet = mad(e, up, -h);
            if let Some(d) = super::ray_man(b.pos, b.dir, feet, up, h + 0.12, 0.34, step)
                && d <= lim(&best)
            {
                best = Some((d, Stop::Player));
            }
        }
        best
    }

    /// Does a bullet pass this target (the shooter's own side)?
    fn squad_spares(&self, b: &Bullet, target: &str) -> bool {
        if let Some((g, _)) = super::man_of(target) {
            // The crew of the player's own convoy keeps out of his line.
            return self.region.squads.group(g).is_some_and(|k| {
                let g = &self.region.squads.groups[k];
                if b.player {
                    g.what == "convoy" && !g.hostile
                } else {
                    g.side == b.side
                }
            });
        }
        if let Some(id) = target.strip_prefix("car:") {
            return !b.player
                && self
                    .fleet_index(id)
                    .is_some_and(|i| self.squad_friend_car(i, b.side));
        }
        false
    }

    /// A bullet has met something.
    fn squad_land(&mut self, b: &Bullet, stop: Stop) {
        let back = scale(b.dir, -1.0);
        if b.radius > 0.0 {
            self.squad_blast(b);
            return;
        }
        match stop {
            Stop::Wall(n) => self.squad_event(DUST, b.pos, n, b.gun, b.side, b.player),
            Stop::Player => {
                self.squad_event(BODY, b.pos, back, b.gun, b.side, false);
                let dmg = b.dmg as f64 * self.region.squads.cfg.men.hurt;
                self.hurt_player(&b.by, dmg.ceil() as i64, b.pos);
            }
            Stop::Thing(target) => {
                if target.starts_with("rock:") {
                    self.squad_event(STONE, b.pos, back, b.gun, b.side, b.player);
                } else if target.starts_with("car:") {
                    self.squad_event(SPARK, b.pos, back, b.gun, b.side, b.player);
                    self.squad_riders(&target, b);
                    // A gunner who catches his own trucks scratches them and hears about it.
                    let own = b.player && self.convoy_own(&target);
                    let dmg = if own {
                        (b.dmg / 10).max(1)
                    } else {
                        self.squad_spare_prey(&target, b)
                    };
                    if dmg > 0 {
                        self.region_hit(&target, dmg, b.pos, &b.by);
                    }
                } else {
                    self.squad_event(BODY, b.pos, back, b.gun, b.side, b.player);
                    self.region_hit(&target, b.dmg, b.pos, &b.by);
                }
            }
        }
        self.squad_scare(
            b.pos,
            b.side,
            if matches!(b.gun, G_LIGHT | G_HEAVY) {
                3.0
            } else {
                1.8
            },
        );
    }

    /// Raiders came for the crates: they aim off the truck that they want
    /// to rob, and what hits it all the same does little. A raid's truck that
    /// smokes already they do not burn with the loot on it, even when somebody
    /// fires from behind it.
    fn squad_spare_prey(&self, target: &str, b: &Bullet) -> i64 {
        let Some(i) = target
            .strip_prefix("car:")
            .and_then(|id| self.fleet_index(id))
            .filter(|i| b.side == Side::Rust && self.squad_prey(*i))
        else {
            return b.dmg;
        };
        let max = self.fleet_def(i).map_or(1, |d| d.hull);
        let raid = self.region.squads.raids.iter().any(|r| r.truck == i);
        if raid && self.region.fleet.cars[i].hull * 5 < max * 2 {
            return 0;
        }
        (b.dmg / 6).max(1)
    }

    /// A truck that raiders are robbing now: of the convoy or of a raid.
    pub(super) fn squad_prey(&self, i: usize) -> bool {
        let c = &self.region.squads.convoy;
        let convoy = !matches!(c.phase.as_str(), "" | "home") && c.trucks.contains(&i);
        convoy
            || self
                .region
                .squads
                .raids
                .iter()
                .any(|r| r.truck == i && r.phase != "over")
    }

    /// A shot that comes in over the side of an open vehicle finds a rider.
    fn squad_riders(&mut self, target: &str, b: &Bullet) {
        let Some(i) = target
            .strip_prefix("car:")
            .and_then(|id| self.fleet_index(id))
        else {
            return;
        };
        if self.region.fleet.cars[i].kind != "buggy" {
            return;
        }
        let l = self.region.fleet.cars[i].to_local(b.pos);
        if l[1] < 0.9 || self.squad_roll() > 0.55 {
            return;
        }
        let Some(k) = self
            .region
            .squads
            .groups
            .iter()
            .position(|g| g.car == Some(i) && g.alive() > 0)
        else {
            return;
        };
        let g = &self.region.squads.groups[k];
        let near = g
            .men
            .iter()
            .enumerate()
            .filter(|(_, m)| m.seat.is_some() && m.fights())
            .min_by(|a, c| dist(a.1.pos, b.pos).total_cmp(&dist(c.1.pos, b.pos)))
            .map(|(n, _)| n);
        if let Some(n) = near {
            self.squad_wound(k, n, b.dmg, b.pos, &b.by);
        }
    }

    /// People near a hit keep their heads down a little longer.
    fn squad_scare(&mut self, at: V3, side: Side, r: f64) {
        let t = self.t;
        for k in 0..self.region.squads.groups.len() {
            if self.region.squads.groups[k].side == side {
                continue;
            }
            for n in 0..self.region.squads.groups[k].men.len() {
                let m = &self.region.squads.groups[k].men[n];
                if m.seat.is_some() || !m.fights() || dist(m.pos, at) > r {
                    continue;
                }
                let more = 0.5 + 0.9 * self.squad_roll();
                let duck = self.squad_roll() < 0.4;
                let m = &mut self.region.squads.groups[k].men[n];
                match m.phase {
                    super::Phase::Hide => m.until = (m.until + more).min(t + 3.5),
                    super::Phase::Aim if duck => {
                        m.phase = super::Phase::Duck;
                        m.until = t + 0.3;
                    }
                    _ => {}
                }
            }
        }
    }

    /// A rocket goes off: everything near it but the shooter's own side.
    fn squad_blast(&mut self, b: &Bullet) {
        let at = b.pos;
        let up = up_at(at);
        self.squad_event(BLAST, mad(at, up, 0.2), up, b.gun, b.side, b.player);
        self.fact("blast", json!({"at": at, "by": b.by, "r": b.radius}));
        let part = |d: f64| ((1.0 - d / b.radius).max(0.0) * 1.35).min(1.0);
        for i in 0..self.region.fleet.cars.len() {
            let c = &self.region.fleet.cars[i];
            if c.hidden || c.wreck || dist(c.pos, at) > b.radius + 5.0 {
                continue;
            }
            if !b.player && self.squad_friend_car(i, b.side) {
                continue;
            }
            let Some(d) = self.fleet_def(i) else { continue };
            let l = self.region.fleet.cars[i].to_local(at);
            let q = [
                l[0].clamp(-d.wid * 0.5, d.wid * 0.5),
                l[1].clamp(0.2, d.hei),
                l[2].clamp(-d.len * 0.5, d.len * 0.5),
            ];
            let k = part(dist(l, q));
            if k > 0.0 {
                let c = &self.region.fleet.cars[i];
                let (p, id) = (c.to_system(q), format!("car:{}", c.id));
                let dmg = self.squad_spare_prey(&id, b);
                self.region_hit(&id, (dmg as f64 * k) as i64, p, &b.by);
            }
        }
        for k in 0..self.region.squads.groups.len() {
            if self.region.squads.groups[k].side == b.side && !b.player {
                continue;
            }
            for n in 0..self.region.squads.groups[k].men.len() {
                let m = &self.region.squads.groups[k].men[n];
                if m.seat.is_some() || m.phase == super::Phase::Down {
                    continue;
                }
                let chest = mad(m.pos, up_at(m.pos), 1.0);
                let w = part(dist(chest, at));
                if w > 0.0 {
                    self.squad_wound(k, n, (b.dmg as f64 * w) as i64, m.pos, &b.by);
                }
            }
        }
        if b.hostile
            && self.region.person.mode != 2
            && let Some(e) = self.squad_player()
        {
            let w = part(dist(mad(e, up, -0.6), at));
            if w > 0.0 {
                self.hurt_player(&b.by, (b.dmg as f64 * w * 0.6) as i64, at);
            }
        }
        self.squad_scare(at, b.side, b.radius * 1.6);
    }

    /// A blast that is nobody's shot (a box of charges): everybody on foot
    /// near it, whatever his side.
    pub(crate) fn squads_blast(&mut self, at: V3, r: f64, dmg: i64, by: &str) {
        let up = up_at(at);
        self.squad_event(
            BLAST,
            mad(at, up, 0.2),
            up,
            G_HEAVY,
            Side::Rust,
            by == "player",
        );
        for k in 0..self.region.squads.groups.len() {
            for n in 0..self.region.squads.groups[k].men.len() {
                let m = &self.region.squads.groups[k].men[n];
                if m.seat.is_some() || m.phase == super::Phase::Down {
                    continue;
                }
                let chest = mad(m.pos, up_at(m.pos), 1.0);
                let w = ((1.0 - dist(chest, at) / r).max(0.0) * 1.35).min(1.0);
                if w > 0.0 {
                    self.squad_wound(k, n, (dmg as f64 * w) as i64, m.pos, by);
                }
            }
        }
    }

    /// The muzzle of a vehicle's turret and the way it points.
    pub(super) fn squad_muzzle(&self, i: usize) -> Option<(V3, V3)> {
        let c = &self.region.fleet.cars[i];
        let td = self.fleet_def(i)?.turret.clone()?;
        let l = turret_dir(c.turret);
        Some((c.to_system(mad(td.pivot, l, td.muzzle)), c.q.0.rotate(l)))
    }

    /// Who fires from a vehicle's turret.
    pub(super) fn squad_turret(&self, i: usize, by: &str, side: Side) -> Option<Shooter> {
        let c = &self.region.fleet.cars[i];
        let td = self.fleet_def(i)?.turret.clone()?;
        Some(Shooter {
            by: by.into(),
            side,
            player: by == "player",
            skip: format!("car:{}", c.id),
            gun: if td.damage >= 25 { G_HEAVY } else { G_LIGHT },
            dmg: td.damage,
            range: td.range,
            speed: td.speed * self.region.squads.cfg.turret.k_speed.max(0.1),
            radius: 0.0,
            hostile: false,
        })
    }

    /// The player at a turret holds the trigger: bullets go where the dot
    /// points, from the barrel.
    pub(super) fn squad_player_gun(&mut self) {
        let cool = self.region.squads.cfg.turret.cool;
        let Some((i, seat)) = self.region.fleet.player else {
            self.region.squads.hot = false;
            return;
        };
        let Some(d) = self.fleet_def(i) else { return };
        let Some(td) = d.turret.clone() else { return };
        if d.seats.get(seat).is_none_or(|s| s.id != "gunner") {
            return;
        }
        let eye_l = d.seats[seat].eye;
        let t = self.t;
        let c = &self.region.fleet.cars[i];
        if self.region.squads.hot && c.heat <= cool {
            self.region.squads.hot = false;
            self.fact("turret_cool", json!({"car": self.region.fleet.cars[i].id}));
        }
        if !self.region.fleet.drive.fire || self.region.squads.hot {
            return;
        }
        let c = &self.region.fleet.cars[i];
        if c.wreck || t + 1e-9 < c.next_shot || self.fleet_able(i).gun <= 0.0 {
            return;
        }
        let Some(mut s) = self.squad_turret(i, "player", Side::Garrison) else {
            return;
        };
        s.hostile = false;
        let (muzzle, ahead) = self.squad_muzzle(i).unwrap_or_default();
        // The line of the eyes and the barrel meet where the dot rests.
        let eye = self.region.fleet.cars[i].to_system(eye_l);
        let skip = s.skip.clone();
        let far = self
            .region_ray(eye, ahead, td.range, &skip)
            .map(|h| h.0)
            .into_iter()
            .chain(self.wall_ray(eye, ahead, td.range).map(|h| h.0))
            .fold(td.range, f64::min)
            .max(12.0);
        let dir = norm(sub(mad(eye, ahead, far), muzzle));
        self.squad_fire(muzzle, dir, 0.12, &s);
        let hot = self.region.squads.cfg.turret.hot;
        let c = &mut self.region.fleet.cars[i];
        let every = 1.0 / td.rate.max(0.1);
        let held = t - c.next_shot < every;
        c.next_shot = if held { c.next_shot } else { t } + every;
        c.heat += td.heat;
        c.shots += 1;
        let (id, heat, shots) = (c.id.clone(), c.heat, c.shots);
        self.fact(
            "turret_shot",
            json!({"car": id, "from": muzzle, "dir": dir, "heat": heat.round(), "shot": shots}),
        );
        if heat >= hot {
            self.region.squads.hot = true;
            self.fact("turret_hot", json!({"car": id}));
        }
        // Firing at the raiders makes them enemies, and wakes everybody.
        for g in self.region.squads.groups.iter_mut() {
            if g.side == Side::Rust && g.men.iter().any(|m| dist(m.pos, muzzle) < 400.0) {
                g.hostile = true;
            }
        }
    }

    /// Where a foe is now: (the point to aim at, its velocity), or `None`
    /// when it is no longer one.
    pub(super) fn squad_foe(&self, f: Foe) -> Option<(V3, V3)> {
        match f {
            Foe::Player => {
                let e = self.squad_player()?;
                if self.region.person.mode == 2 {
                    let (i, _) = self.region.fleet.player?;
                    let c = &self.region.fleet.cars[i];
                    return Some((mad(c.pos, c.up(), 1.2), c.vel));
                }
                Some((mad(e, up_at(e), -0.35), [0.0; 3]))
            }
            Foe::Man(g, n) => {
                let g = &self.region.squads.groups[self.region.squads.by_n(g)?];
                let m = g.men.get(n).filter(|m| m.fights() && m.seat.is_none())?;
                Some((mad(m.pos, up_at(m.pos), m.tall() * 0.66), m.vel))
            }
            Foe::Car(i) => {
                let c = self
                    .region
                    .fleet
                    .cars
                    .get(i)
                    .filter(|c| !c.hidden && !c.wreck)?;
                let h = self.fleet_def(i).map_or(1.2, |d| d.hei * 0.5);
                Some((mad(c.pos, c.up(), h), c.vel))
            }
        }
    }

    /// Turn a vehicle's turret toward a system direction at most so fast;
    /// the angle that is left, radians.
    pub(crate) fn squad_aim_turret(&mut self, i: usize, dir: V3, dt: f64) -> f64 {
        // A worn drive of the ring turns the gun slower, a dead one not at all.
        let gun = self.fleet_able(i).gun;
        let gun = if gun > 0.0 { 0.35 + 0.65 * gun } else { 0.0 };
        let slew = self.region.squads.cfg.turret.slew * gun;
        let c = &mut self.region.fleet.cars[i];
        let want = turret_angles(c.q.0.unrotate(dir));
        let dy = super::wrap(want[0] - c.turret[0]);
        let dp = want[1].clamp(-0.35, 0.9) - c.turret[1];
        let k = slew * dt;
        c.turret[0] = super::wrap(c.turret[0] + dy.clamp(-k, k));
        c.turret[1] += dp.clamp(-k, k);
        let now = turret_dir(c.turret);
        let to = turret_dir(want);
        dot(now, to).clamp(-1.0, 1.0).acos()
    }

    /// The wreck of a vehicle bursts (once): a flash for the page, a blow for
    /// those who stand beside it.
    pub(super) fn squad_wreck(&mut self, i: usize) {
        let c = &self.region.fleet.cars[i];
        let (at, up) = (mad(c.pos, c.up(), 1.0), c.up());
        self.squad_event(WRECK, at, up, 0, Side::Rust, false);
        for k in 0..self.region.squads.groups.len() {
            for n in 0..self.region.squads.groups[k].men.len() {
                let m = &self.region.squads.groups[k].men[n];
                if m.seat.is_none() && m.pose != Pose::Down && dist(m.pos, at) < 4.0 {
                    let p = m.pos;
                    self.squad_wound(k, n, 45, p, "взрыв");
                }
            }
        }
    }
}
