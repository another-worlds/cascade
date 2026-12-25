//! The room that rides with the pilot's ship (ADR 0104).
//!
//! The stand of the own hangar is not a place in the storey but the floor of a
//! room. On top it is one of the storey's boxes, with a gate to the lanes and a
//! door to the hall of the stairs. A machine takes it down through a ring shaft
//! and along a bridge into the deep hangar, where its walls go up and it is a
//! part of the hall. Alex, 24 December: «Комната должна ехать с кораблем».
//!
//! - The cells, the ways and the gates of the pallets are one flat plan, as
//!   before. Where a thing really is comes from [`Hangars::shift`]: what stands
//!   on the stand goes with the room, the lane and the berths of the store lie
//!   in the deep.
//! - The room goes where it is needed and else waits in the deep: up when the
//!   ship is called, when it comes home, or when somebody asked for the room.
//! - It moves only with all its doors shut, and stops for a person in the bay
//!   it is about to fill.
use super::super::World;
use super::super::economy::Loc;
use super::super::region::person::TLoc;
use super::wait::{leg, rest};
use super::*;

/// Where the room is on its way.
#[derive(Clone, Debug, Default)]
pub struct Room {
    /// Metres down the shaft and metres along the bridge.
    pub y: Drive,
    pub z: Drive,
    /// The door to the hall of the stairs: 0 shut, 1 open.
    pub side: Drive,
    /// It came to a stop at this tick.
    pub since: i64,
    /// Asked for on top until this tick.
    pub hold: i64,
    pub why: Option<&'static str>,
}

impl World {
    /// Crates and small things that lie in the room go where it goes.
    pub(super) fn room_carry(&mut self) {
        let h = &self.hangar;
        let (was, now) = (h.room_was, h.room_at(h.part()));
        let by = [0, 1, 2].map(|k| now[k] - was[k]);
        self.hangar.room_was = now;
        // A jump of the debugger is not a ride.
        let ride = by != [0.0; 3] && dist(was, now) < 20.0;
        let place = self.hangar.plan.place.clone();
        let Some(frame) = (self.places.get(&place))
            .map(|p| p.frame.clone())
            .filter(|_| ride)
        else {
            return;
        };
        let plan = &self.hangar.plan;
        let ([w, d], floor) = (plan.private.room.half, plan.floor);
        let c = plan.cell(plan.private.stand);
        let goes = |pos: V3| -> Option<V3> {
            let l = frame.to_local(pos);
            let y = l[1] - was[1] - floor;
            ((l[0] - was[0] - c[0]).abs() <= w
                && (l[2] - was[2] - c[1]).abs() <= d
                && (-0.1..9.0).contains(&y))
            .then(|| frame.to_system([0, 1, 2].map(|k| l[k] + by[k])))
        };
        for i in &mut self.econ.items {
            if let Loc::Place { place: q, pos } = &mut i.loc
                && *q == place
                && let Some(p) = goes(*pos)
            {
                *pos = p;
            }
        }
        for t in &mut self.region.person.things {
            if let TLoc::World { pos, .. } = &mut t.loc
                && let Some(p) = goes(*pos)
            {
                *pos = p;
            }
        }
    }
}

impl Hangars {
    pub fn room_on_top(&self) -> bool {
        self.room.y.x == 0.0 && self.room.z.x == 0.0
    }
    pub fn room_docked(&self) -> bool {
        let p = &self.plan.private.room;
        self.room.y.x == p.down && self.room.z.x == p.along
    }
    /// The room stands in the deep hangar when a world begins.
    pub(super) fn dock(&mut self) {
        let p = &self.plan.private.room;
        (self.room.y, self.room.z) = (Drive::put(p.down), Drive::put(p.along));
        (self.room.side, self.room.since, self.room.hold) = (Drive::put(0.0), 0, 0);
        (self.vault.front, self.vault.back) = (Drive::put(0.0), Drive::put(1.0));
        self.room_was = self.deep();
    }

    /// How far the room is from its place in the storey, between the last tick
    /// (0) and this one (1).
    pub fn room_at(&self, f: f64) -> V3 {
        [0.0, -self.room.y.at(f), -self.room.z.at(f)]
    }
    /// The way from the flat plan into the deep.
    pub(super) fn deep(&self) -> V3 {
        let p = &self.plan.private.room;
        [0.0, -p.down, -p.along]
    }
    /// Does a hull roll or stand in the deep hangar, outside the room?
    pub(super) fn is_deep(&self, i: usize) -> bool {
        let h = &self.hulls[i];
        h.at == At::Stow || h.at == At::Roll && h.legs.iter().any(|q| q[1] < self.plan.private.back)
    }
    /// From the flat plan to where the hull really is.
    pub(super) fn shift(&self, i: usize, f: f64) -> V3 {
        if self.is_deep(i) {
            self.deep()
        } else if self.hulls[i].at == At::Box && self.hulls[i].cell == Some(self.stand()) {
            self.room_at(f)
        } else {
            [0.0; 3]
        }
    }

    /// The eyes in the metres of the room at this place, or none when they are
    /// not at the height of a person on its floor.
    fn eyes_in(&self, env: &Env, at: V3) -> Option<[f64; 2]> {
        let x = self.mid(self.stand());
        let e = env.eyes?;
        let y = e[1] - at[1] - self.plan.floor;
        (0.0..4.0)
            .contains(&y)
            .then_some([e[0] - at[0] - x[0], e[2] - at[2] - x[1]])
    }
    /// A person stands or walks in the room.
    pub fn in_room(&self, env: &Env) -> bool {
        let [w, l] = self.plan.private.room.half;
        self.eyes_in(env, self.room_at(1.0))
            .is_some_and(|e| e[0].abs() < w && e[1].abs() < l)
    }
    /// A person or a vehicle where a wall or a gate of the room comes down.
    fn on_edge(&self, env: &Env) -> bool {
        let [w, l] = self.plan.private.room.half;
        let (at, x) = (self.room_at(1.0), self.mid(self.stand()));
        let car = env.cars.iter().any(|(c, r)| {
            let (dx, dz) = (
                (c[0] - at[0] - x[0]).abs() - w,
                (c[2] - at[2] - x[1]).abs() - l,
            );
            (c[1] - at[1] - self.plan.floor).abs() < 3.0
                && dx < *r
                && dz < *r
                && (dx > -r || dz > -r)
        });
        if car {
            return true;
        }
        self.eyes_in(env, self.room_at(1.0)).is_some_and(|e| {
            let (dx, dz) = (e[0].abs() - w, e[1].abs() - l);
            dx < 0.6 && dz < 0.6 && (dx > -0.6 || dz > -0.6)
        })
    }
    /// A person in the empty bay of the deep hangar that the room will fill.
    fn in_bay(&self, env: &Env) -> bool {
        let [w, l] = self.plan.private.room.half;
        !self.in_room(env)
            && self
                .eyes_in(env, self.deep())
                .is_some_and(|e| e[0].abs() < w + 0.6 && e[1].abs() < l + 0.6)
    }

    /// The floor of the room under a point of the place, if it is over it.
    pub(crate) fn room_floor(&self, l: V3) -> Option<f64> {
        let ([w, d], c) = (self.plan.private.room.half, self.mid(self.stand()));
        let at = self.room_at(self.part());
        (self.on && (l[0] - at[0] - c[0]).abs() <= w && (l[2] - at[2] - c[1]).abs() <= d)
            .then_some(self.plan.floor + at[1])
    }

    /// The pilot's ship is on its way down to the storey: the room has to be
    /// there before it.
    pub(super) fn comes_home(&self) -> bool {
        let me = &self.hulls[PLAYER];
        me.at == At::Pallet
            && !me.leaving
            && match self.gates[me.gate].stage {
                Stage::Clamp | Stage::Down | Stage::Swap => true,
                Stage::Keep => self.down,
                _ => false,
            }
    }

    /// One tick of the room and of all its doors. `back`: an order needs the
    /// way to the store.
    pub(super) fn room_tick(&mut self, back: bool, env: &Env) {
        let (zf, zb) = (self.plan.private.front, self.plan.private.back);
        let p = self.plan.private.room.clone();
        let stand = self.stand();
        let own: Vec<usize> = self.vault.own.clone();
        let rolls = |i: &&usize| self.hulls[**i].at == At::Roll;
        let lanes = (own.iter().filter(rolls)).any(|i| {
            !self.is_deep(*i) && (self.hulls[*i].cell == Some(stand) || self.through(*i, zf))
        });
        let store = (own.iter().filter(rolls)).any(|i| {
            self.is_deep(*i) && (self.hulls[*i].cell == Some(stand) || self.through(*i, zb))
        });
        let called = self.call && self.hulls[PLAYER].at == At::Box;
        let up =
            lanes || !store && !back && (called || self.comes_home() || self.room.hold > self.tick);
        let (top, docked) = (self.room_on_top(), self.room_docked());
        // A moment for the locks before a door opens.
        let still = self.tick - self.room.since >= p.lock_s * HZ;
        let edge = self.on_edge(env);

        let gate = self.plan.private.gate.s;
        let pace = |s: f64| plan::Pace {
            v: 1.0 / s.max(0.5),
            a: 1.0,
        };
        let on = |x: bool| f64::from(u8::from(x));
        let stays = |d: &Drive| d.x > 0.0 && edge;
        let front = top && still && (called || lanes || stays(&self.vault.front));
        let side = top && still && (up || stays(&self.room.side));
        let open = docked && still && (!up || stays(&self.vault.back));
        self.vault.front.to(on(front), pace(gate), true);
        self.room.side.to(on(side), pace(p.side_s), true);
        self.vault.back.to(on(open), pace(p.wall_s), true);

        self.room.why = None;
        let shut = self.vault.front.x == 0.0 && self.room.side.x == 0.0 && self.vault.back.x == 0.0;
        if (up && top) || (!up && docked) {
            if edge && !shut && (up != top || !up && !docked) {
                self.room.why = Some("человек или машина в дверях платформы");
            }
            return;
        }
        if !shut {
            if edge {
                self.room.why = Some("человек или машина в дверях платформы");
            }
            return;
        }
        if up {
            if self.room.z.x > 0.0 {
                self.room.z.to(0.0, p.pace_z, true);
            } else {
                self.room.y.to(0.0, p.pace_y, true);
            }
        } else if self.room.y.x < p.down {
            self.room.y.to(p.down, p.pace_y, true);
        } else {
            let clear = !self.in_bay(env);
            if !clear {
                self.room.why = Some("человек в проёме, куда встаёт платформа");
            }
            self.room.z.to(p.along, p.pace_z, clear);
        }
        if self.room_on_top() || self.room_docked() {
            self.room.since = self.tick;
        }
    }

    /// Where the room is and what it does, for the screens.
    pub fn room_json(&self) -> Value {
        let (r, p) = (&self.room, &self.plan.private.room);
        let at = if self.room_on_top() {
            "top"
        } else if self.room_docked() {
            "dock"
        } else if r.y.v < 0.0 || r.z.v < 0.0 {
            "up"
        } else {
            "down"
        };
        json!({"at": at, "why": r.why, "busy": self.vault.order.is_some(), "way": (r.y.x + r.z.x) / (p.down + p.along).max(1.0),
            "down_s": self.room_down_s().round()})
    }

    // ----- times -----

    /// Seconds until the pilot's pallet could leave the room for the lanes.
    pub(super) fn room_up_s(&self) -> f64 {
        let (p, r) = (&self.plan.private.room, &self.room);
        let gate = self.plan.private.gate.s;
        if self.room_on_top() {
            return (1.0 - self.vault.front.x) * gate;
        }
        self.vault.back.x * p.wall_s
            + rest(r.z.x, -r.z.v, p.pace_z)
            + rest(r.y.x, -r.y.v, p.pace_y)
            + p.lock_s as f64
            + gate
    }
    /// The same from the deep hangar, whole.
    pub(super) fn room_trip_s(&self) -> f64 {
        let p = &self.plan.private.room;
        p.wall_s
            + leg(p.along, p.pace_z)
            + leg(p.down, p.pace_y)
            + p.lock_s as f64
            + self.plan.private.gate.s
    }
    /// From the shut gate to the lanes to the walls up in the deep.
    pub(super) fn room_fall_s(&self) -> f64 {
        self.room_trip_s()
    }
    /// Seconds until the room stands in the deep hangar with its walls up.
    pub(super) fn room_down_s(&self) -> f64 {
        let (p, r) = (&self.plan.private.room, &self.room);
        if self.room_docked() {
            return (1.0 - self.vault.back.x) * p.wall_s;
        }
        self.vault.front.x * self.plan.private.gate.s
            + rest(p.down - r.y.x, r.y.v, p.pace_y)
            + rest(p.along - r.z.x, r.z.v, p.pace_z)
            + p.lock_s as f64
            + p.wall_s
    }
}
