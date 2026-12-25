//! The stern of the pilot's ship: the cargo door, its ramp, and what carries a
//! vehicle (ADR 0105).
//!
//! - The leaf swings up, then a ramp of two tracks comes out from under the
//!   sill and lies down on what is there: a pad, the moon, the floor of the
//!   riding room. A vehicle drives in over it, people walk.
//! - The door does not close on a vehicle or a person on the ramp, and a ship
//!   does not take off before it is shut: the pilot who pulls up shuts it.
//! - A vehicle that stands is held ([`Held`]) by what moves under it: the
//!   locks of a ship's deck, of the room that rides, of a lift's plate. Nothing
//!   jumps: it keeps its place on that floor.
use super::World;
use super::flight::{Input, Mode};
use super::hangars::{At, PLAYER};
use super::math::{Quat, V3, dist, len, scale, sub};
use super::region::vehicle::Near;

/// The bay, ship-local: from its front wall to the inside of the stern.
pub const BAY: [f64; 2] = [1.55, 8.75];
/// The main deck, ship-local y.
pub const DECK: f64 = -2.5;
/// The doorway: half its width, its top.
pub const DOOR_X: f64 = 1.45;
pub const DOOR_TOP: f64 = -0.3;
/// The sill, the ramp's length along the ship and half its width.
pub const SILL_Z: f64 = 8.9;
pub const RAMP_L: f64 = 3.4;
pub const RAMP_X: f64 = 1.35;
/// How far the ramp's end can lie under the deck.
const DROP: [f64; 2] = [0.6, 1.5];
/// Seconds of the whole way: the leaf, then the ramp.
const OPEN_S: f64 = 4.0;
/// The locks take a vehicle that stood for so long.
const LOCK_S: f64 = 0.7;

#[derive(Clone, Debug)]
pub struct Stern {
    pub want: bool,
    /// 0 shut, 1 open with the ramp down.
    pub x: f64,
    /// How far under the deck the ramp's end lies.
    pub drop: f64,
    pub why: Option<&'static str>,
}

impl Default for Stern {
    fn default() -> Self {
        Stern {
            want: false,
            x: 0.0,
            drop: 1.0,
            why: None,
        }
    }
}

/// What carries a vehicle.
#[derive(Clone, Debug, PartialEq)]
pub enum Deck {
    /// The pilot's ship by its number.
    Ship(usize),
    /// The room that rides with the ship.
    Room,
    /// The plate of the freight lift.
    Plate,
}

/// A vehicle in the locks of a floor that moves: its place and turn there.
#[derive(Clone, Debug, PartialEq)]
pub struct Held {
    pub by: Deck,
    pub pos: V3,
    pub q: Quat,
}

impl World {
    /// The door in the stern: 0 shut it, 1 open it, 2 and 3 the same at once
    /// (the debugger), else only look. What it wants, how far it is, how deep
    /// the ramp lies, the number of vehicles in the locks of this ship.
    pub fn stern(&mut self, want: i32) -> Vec<f64> {
        if (0..=3).contains(&want) {
            self.stern.want = want % 2 == 1;
        }
        if want == 2 || want == 3 {
            self.stern.drop = self.ramp_drop();
            self.stern.x = f64::from(want - 2);
        }
        let k = self.hangar.vault.active;
        let held = (self.region.fleet.cars.iter())
            .filter(|c| c.held.as_ref().is_some_and(|h| h.by == Deck::Ship(k)))
            .count();
        let s = &self.stern;
        vec![f64::from(u8::from(s.want)), s.x, s.drop, held as f64]
    }

    /// Why the door stands still, or nothing.
    pub fn stern_why(&self) -> &'static str {
        self.stern.why.unwrap_or("")
    }

    /// The pilot pulls up with the door open: it shuts first.
    pub(super) fn stern_gate(&mut self, i: &mut Input) {
        if self.ship.mode == Mode::Landed && self.stern.x > 0.0 && i.thrust[1] > 0.0 {
            i.thrust[1] = 0.0;
            self.stern.want = false;
        }
    }

    pub(super) fn stern_tick(&mut self, dt: f64) {
        let landed = self.ship.mode == Mode::Landed;
        // Under way, or on a pallet that goes: shut.
        let goes = self.hangar.on
            && matches!(self.hangar.hulls[PLAYER].at, At::Roll | At::Wait | At::Stow);
        if !landed || goes {
            self.stern.want = false;
        }
        self.stern.why = None;
        let to = f64::from(u8::from(self.stern.want));
        if self.stern.x == to || dt <= 0.0 {
            return;
        }
        if !self.stern.want && landed && self.stern.x > 0.3 {
            self.stern.why = self.ramp_busy();
            if self.stern.why.is_some() {
                return;
            }
        }
        let was = self.stern.x;
        let by = (to - was).clamp(-dt / OPEN_S, dt / OPEN_S);
        self.stern.x = (was + by).clamp(0.0, 1.0);
        if was < 0.5 && self.stern.x >= 0.5 {
            self.stern.drop = self.ramp_drop();
        }
        if self.stern.x == to {
            self.fact("stern_door", serde_json::json!({"open": self.stern.want}));
        }
    }

    /// Who is on the ramp or in the doorway.
    fn ramp_busy(&self) -> Option<&'static str> {
        let local = |p: V3| self.ship.q.unrotate(sub(p, self.ship.pos));
        let end = SILL_Z + RAMP_L;
        for (i, c) in self.region.fleet.cars.iter().enumerate() {
            if c.hidden || dist(c.pos, self.ship.pos) > 20.0 {
                continue;
            }
            let (l, [w, z]) = (local(c.pos), self.car_half(i, self.ship.q));
            if l[0].abs() < RAMP_X + w
                && l[2] - z < end
                && l[2] + z > BAY[1] - 0.1
                && (-6.0..1.0).contains(&l[1])
            {
                return Some("на рампе машина");
            }
        }
        let e = self
            .region
            .person
            .eyes
            .filter(|_| self.region.person.mode == 0)?;
        let l = local(e);
        (l[0].abs() < RAMP_X + 0.3
            && (BAY[1] - 0.3..end + 0.3).contains(&l[2])
            && (-4.0..0.0).contains(&l[1]))
        .then_some("на рампе человек")
    }

    /// Half the width and the length of a vehicle in the axes of a turn.
    fn car_half(&self, i: usize, q: Quat) -> [f64; 2] {
        let c = &self.region.fleet.cars[i];
        let Some(d) = self.region.data.vehicles.get(&c.kind) else {
            return [1.0, 2.0];
        };
        let (f, r) = (q.unrotate(c.fwd()), q.unrotate(c.right()));
        [0, 2].map(|k| f[k].abs() * d.len * 0.5 + r[k].abs() * d.wid * 0.5)
    }

    /// How far under the deck the ground lies where the ramp ends.
    fn ramp_drop(&self) -> f64 {
        let at = |x: f64| self.ship.to_system([x, DECK - 0.2, SILL_Z + RAMP_L - 0.1]);
        let sky = self.fleet_sky(self.ship.pos);
        let near: Vec<Near> = self.near_places(self.ship.pos, 16.0);
        let deep = |x: f64| {
            let g = self.ground_under(&sky, &near, at(x), 0.0);
            DECK - self.ship.q.unrotate(sub(g, self.ship.pos))[1]
        };
        deep(-1.1).min(deep(1.1)).clamp(DROP[0], DROP[1])
    }

    // ----- the bay -----

    /// Does the middle of a vehicle stand in the bay of the ship that lives?
    pub(crate) fn in_bay(&self, i: usize) -> bool {
        let c = &self.region.fleet.cars[i];
        if c.hidden || self.ship.mode != Mode::Landed && c.held.is_none() {
            return false;
        }
        let l = self.ship.q.unrotate(sub(c.pos, self.ship.pos));
        l[0].abs() < 2.2 && (BAY[0]..SILL_Z).contains(&l[2]) && (l[1] - DECK).abs() < 0.8
    }

    /// Does a vehicle stand over this cargo cell?
    pub(crate) fn cell_under_car(&self, cell: usize) -> bool {
        let (c, h) = (super::economy::CELLS[cell], super::economy::SCU * 0.5);
        (0..self.region.fleet.cars.len()).any(|i| {
            self.in_bay(i) && {
                let l = (self.ship.q).unrotate(sub(self.region.fleet.cars[i].pos, self.ship.pos));
                let [x, z] = self.car_half(i, self.ship.q);
                (l[0] - c[0]).abs() < x + h && (l[2] - c[2]).abs() < z + h
            }
        })
    }

    /// Is there room for a crate over this cell, as far as vehicles go?
    pub fn cell_free(&self, cell: usize) -> bool {
        !self.cell_under_car(cell)
    }

    /// Kilograms of the vehicles in the locks of the ship, with their load.
    pub(crate) fn bay_kg(&self) -> f64 {
        let k = self.hangar.vault.active;
        let f = &self.region.fleet;
        (0..f.cars.len())
            .filter(|i| {
                f.cars[*i]
                    .held
                    .as_ref()
                    .is_some_and(|h| h.by == Deck::Ship(k))
            })
            .map(|i| {
                self.fleet_def(i).map_or(0.0, |d| d.mass) + self.fleet_load_g(i) as f64 / 1000.0
            })
            .sum()
    }

    /// A free spot of the bay's floor beside a vehicle: `tries` in its metres.
    pub(crate) fn bay_step(&self, i: usize, tries: &[V3]) -> Option<V3> {
        const R: f64 = 0.32;
        let c = &self.region.fleet.cars[i];
        let to = |p: V3| self.ship.q.unrotate(sub(p, self.ship.pos));
        let half = self.car_half(i, self.ship.q);
        let mid = to(c.pos);
        let cells: Vec<V3> = (self.econ.items.iter())
            .filter_map(|x| match x.loc {
                super::economy::Loc::Cell { cell } => Some(super::economy::CELLS[cell]),
                _ => None,
            })
            .collect();
        let free = |l: V3| {
            let h = super::economy::SCU * 0.5 + R;
            l[0].abs() <= 2.2 - R
                && l[2] >= BAY[0] + 0.1 + R
                && l[2] <= BAY[1] - R
                && ((l[0] - mid[0]).abs() > half[0] + R - 0.05
                    || (l[2] - mid[2]).abs() > half[1] + R - 0.05)
                && (0..4).all(|r| {
                    let z = 2.375 + f64::from(r) * super::economy::SCU;
                    (l[0].abs() - 1.35).abs() > R + 0.02 || (l[2] - z).abs() > R + 0.02
                })
                && (cells.iter()).all(|c| (l[0] - c[0]).abs() > h || (l[2] - c[2]).abs() > h)
        };
        // The seat's own sides first, behind the posts of the racks: along the
        // wall one can walk.
        let mut spots: Vec<V3> = (tries.iter()).map(|t| to(c.to_system(*t))).collect();
        for s in &mut spots {
            if (s[2] - mid[2]).abs() < half[1] {
                s[0] = 1.78 * (s[0] - mid[0]).signum();
            }
        }
        spots.push([mid[0], 0.0, mid[2] - half[1] - R]);
        spots.push([mid[0], 0.0, mid[2] + half[1] + R]);
        (spots.into_iter())
            .find(|l| free(*l))
            .map(|l| self.ship.to_system([l[0], DECK, l[2]]))
    }

    // ----- what carries a vehicle -----

    /// The origin and the turn of a floor that carries.
    fn deck_pose(&self, d: &Deck) -> Option<(V3, Quat)> {
        if let Deck::Ship(k) = d {
            return self.own_pose(*k);
        }
        let f = &self.places.get(&self.hangar.plan.place)?.frame;
        let at = match d {
            Deck::Room => self.hangar.room_at(self.hangar.part()),
            _ => [0.0, -self.freight.y, 0.0],
        };
        Some((f.to_system(at), Quat::from_basis(f.x, f.y, f.z)))
    }

    /// Which floor would hold this vehicle now.
    fn deck_for(&self, i: usize) -> Option<Deck> {
        let c = &self.region.fleet.cars[i];
        if c.go.is_some() {
            return None;
        }
        if self.in_bay(i) {
            let shuts = !self.stern.want || self.stern.x < 1.0;
            let stands = c.idle > LOCK_S;
            return (shuts || stands).then_some(Deck::Ship(self.hangar.vault.active));
        }
        if !self.hangar.on {
            return None;
        }
        let pl = self.places.get(&self.hangar.plan.place)?;
        if dist(pl.frame.origin, c.pos) > 1000.0 {
            return None;
        }
        let l = pl.frame.to_local(c.pos);
        if !self.hangar.room_docked()
            && (self.hangar.room_floor(l)).is_some_and(|y| (-0.6..3.0).contains(&(l[1] - y)))
        {
            return Some(Deck::Room);
        }
        (self.freight.goes() && self.on_plate(l)).then_some(Deck::Plate)
    }

    /// May the driver take it out of the locks?
    fn lets_go(&self, i: usize, by: &Deck) -> bool {
        match by {
            Deck::Ship(k) => {
                let drives = self.region.fleet.player == Some((i, 0))
                    && self.region.fleet.drive.throttle != 0.0
                    && self.region.fleet.cars[i].engine;
                *k == self.hangar.vault.active
                    && self.ship.mode == Mode::Landed
                    && self.stern.want
                    && self.stern.x >= 1.0
                    && drives
            }
            Deck::Room => self.hangar.room_docked(),
            Deck::Plate => !self.freight.goes(),
        }
    }

    /// After everything that carries has moved: its vehicles are where they
    /// stood on it.
    pub(super) fn fleet_carry(&mut self, dt: f64) {
        for i in 0..self.region.fleet.cars.len() {
            let c = &self.region.fleet.cars[i];
            if c.hidden {
                continue;
            }
            let Some(h) = c.held.clone() else {
                let Some(by) = self.deck_for(i) else {
                    continue;
                };
                let Some((o, q)) = self.deck_pose(&by) else {
                    continue;
                };
                let c = &mut self.region.fleet.cars[i];
                let held = Held {
                    pos: q.unrotate(sub(c.pos, o)),
                    q: q.conj().compose(c.q.0).normalized(),
                    by,
                };
                (c.vel, c.w, c.v, c.steer) = ([0.0; 3], [0.0; 3], 0.0, 0.0);
                let aboard = matches!(held.by, Deck::Ship(_));
                c.held = Some(held);
                if aboard {
                    let id = c.id.clone();
                    self.fact("vehicle_locked", serde_json::json!({"vehicle": id}));
                }
                continue;
            };
            let free = self.lets_go(i, &h.by);
            let Some((o, q)) = self.deck_pose(&h.by) else {
                continue;
            };
            let c = &mut self.region.fleet.cars[i];
            let was = c.pos;
            c.pos = super::math::add(o, q.rotate(h.pos));
            c.q = super::region::vehicle::Rot(q.compose(h.q).normalized());
            let by = sub(c.pos, was);
            // A jump of the debugger is no ride.
            let far = matches!(h.by, Deck::Ship(_)) && self.ship.mode != Mode::Landed;
            c.vel = if dt > 0.0 && (far || len(by) < 5.0) {
                scale(by, 1.0 / dt)
            } else {
                [0.0; 3]
            };
            c.still = 0.0;
            for w in &mut c.wheels {
                (w.contact, w.slip) = (true, false);
            }
            if free {
                (c.held, c.idle, c.vel) = (None, 0.0, [0.0; 3]);
            }
        }
    }

    /// The middles of the vehicles that nothing carries, in the metres of the
    /// hangars' place, with half their length: a pallet stops for them.
    pub(super) fn cars_about(&self) -> Vec<(V3, f64)> {
        let Some(pl) = self.places.get(&self.hangar.plan.place) else {
            return Vec::new();
        };
        (self.region.fleet.cars.iter())
            .filter(|c| !c.hidden && !matches!(&c.held, Some(h) if h.by != Deck::Room))
            .filter(|c| dist(pl.frame.origin, c.pos) < 1000.0)
            .map(|c| {
                let d = self.region.data.vehicles.get(&c.kind);
                (pl.frame.to_local(c.pos), d.map_or(2.0, |d| d.len * 0.5))
            })
            .collect()
    }
}
