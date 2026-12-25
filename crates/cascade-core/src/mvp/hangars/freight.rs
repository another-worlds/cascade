//! The freight lift of the deep hangar (ADR 0105): a plate in the floor that
//! goes down for the pilot's own vehicle and brings it up, as the freight
//! elevators of Star Citizen's hangars.
//!
//! The rails rise, the plate sinks, two leaves shut over it, under them the
//! store puts a vehicle on it or takes one off, the leaves open and the plate
//! comes up. It waits for a person on it and takes no vehicle on top of a crate.
use super::super::World;
use super::super::economy::{Loc, Res};
use super::super::math::{Quat, V3, dist};
use super::super::region::vehicle::{Near, Rot, Wheel};
use super::Hangars;
use serde::Deserialize;
use serde_json::{Value, json};

/// The plan of the lift: `data/mvp-hangars.json`, `private.freight`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct FreightPlan {
    /// The cargo terminal it belongs to, the middle of the plate.
    pub terminal: String,
    pub at: V3,
    /// Its screen, where a hand works it.
    pub post: V3,
    /// Half the plate, x and z.
    pub half: [f64; 2],
    /// How deep it goes, and how fast.
    pub down: f64,
    pub v: f64,
    pub a: f64,
    /// Seconds of the rails, of the leaves, of the change under them.
    pub rail_s: f64,
    pub lid_s: f64,
    pub swap_s: f64,
}

/// The hand reaches the screen from this far, metres.
const R_HAND: f64 = 2.6;

/// The port's crew: credits for a whole vehicle and for a wreck, seconds, and
/// how far its pilot has to be from it, metres.
const TOW: i64 = 60;
const TOW_WRECK: i64 = 140;
const TOW_S: f64 = 180.0;
const TOW_FAR: f64 = 120.0;

/// What the plate does.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum Job {
    #[default]
    Idle,
    /// It brings this vehicle.
    Fetch(String),
    /// It takes what stands on it into the store.
    Store,
}

#[derive(Clone, Debug, Default)]
pub struct Freight {
    pub job: Job,
    /// 0 rails up, 1 down, 2 leaves shut, 3 the change, 4 leaves open, 5 up,
    /// 6 rails down.
    pub step: usize,
    /// How deep the plate is, and its speed.
    pub y: f64,
    v: f64,
    /// The rails, the leaves: 0 away, 1 there.
    pub rail: f64,
    pub lid: f64,
    wait: f64,
    pub why: Option<&'static str>,
}

impl Freight {
    /// The plate moves or is about to: what stands on it is held.
    pub fn goes(&self) -> bool {
        self.job != Job::Idle && self.step > 0 && self.step < 6
    }
}

/// Toward `to` with a start and a stop.
fn glide(x: &mut f64, v: &mut f64, to: f64, (top, a): (f64, f64), dt: f64) -> bool {
    let left = to - *x;
    let want = left.signum() * (2.0 * a * left.abs()).sqrt().min(top);
    *v += (want - *v).clamp(-a * dt * 1.5, a * dt * 1.5);
    let by = *v * dt;
    if left.abs() < 1e-3 || by.abs() >= left.abs() {
        (*x, *v) = (to, 0.0);
        return true;
    }
    *x += by;
    false
}
fn slide(x: &mut f64, to: f64, s: f64, dt: f64) -> bool {
    *x += (to - *x).clamp(-dt / s.max(0.1), dt / s.max(0.1));
    *x == to
}

impl World {
    /// Does a point of the place stand on the plate, or in the air over it?
    pub(crate) fn on_plate(&self, l: V3) -> bool {
        let p = &self.hangar.plan.private.freight;
        !p.terminal.is_empty()
            && (l[0] - p.at[0]).abs() < p.half[0] + 0.2
            && (l[2] - p.at[2]).abs() < p.half[1] + 0.2
            && (-0.6..3.5).contains(&(l[1] - p.at[1] + self.freight.y))
    }

    /// The vehicles whose middle is on the plate.
    fn plate_cars(&self) -> Vec<usize> {
        let Some(pl) = self.places.get(&self.hangar.plan.place) else {
            return Vec::new();
        };
        let f = &self.region.fleet;
        (0..f.cars.len())
            .filter(|i| !f.cars[*i].hidden && dist(f.cars[*i].pos, pl.frame.origin) < 1000.0)
            .filter(|i| self.on_plate(pl.frame.to_local(f.cars[*i].pos)))
            .collect()
    }

    /// The eyes of a person who is not in a vehicle or a seat stand over it.
    fn plate_person(&self) -> bool {
        let p = &self.region.person;
        let on = |e: V3| {
            self.places
                .get(&self.hangar.plan.place)
                .is_some_and(|pl| self.on_plate(pl.frame.to_local(e)))
        };
        p.mode != 1 && !p.aboard && p.eyes.is_some_and(on)
    }

    /// A crate stands on the plate.
    fn plate_crate(&self) -> bool {
        let place = &self.hangar.plan.place;
        let Some(pl) = self.places.get(place) else {
            return false;
        };
        (self.econ.items.iter()).any(|i| {
            matches!(&i.loc, Loc::Place { place: q, pos } if q == place
                && self.on_plate(pl.frame.to_local(*pos)))
        })
    }

    /// The floor, the leaves and the rails of the lift for a wheel.
    pub(crate) fn freight_near(&self, n: &mut Near) {
        let (p, f) = (&self.hangar.plan.private.freight, &self.freight);
        if p.terminal.is_empty() {
            return;
        }
        let ([x, y, z], [w, d]) = (p.at, p.half);
        n.floors.push([x - w, z - d, x + w, z + d, y - f.y]);
        if f.rail > 0.05 || f.y > 0.0 {
            let t = 0.12;
            for (a, b, c, e) in [
                (x - w - t, z - d - t, x + w + t, z - d + t),
                (x - w - t, z + d - t, x + w + t, z + d + t),
                (x - w - t, z - d, x - w + t, z + d),
                (x + w - t, z - d, x + w + t, z + d),
            ] {
                n.solids.push(([a, y, b], [c, y + 1.1, e]));
            }
        }
    }

    /// Everything that moves in the hangars, the lift after the rest.
    pub fn hangar_poses(&self) -> Vec<f64> {
        let (mut out, f) = (self.hangar.poses(), &self.freight);
        out.extend([f.y, f.rail, f.lid]);
        out
    }

    /// The debugger: the pilot's own rover in the store, on the plate, in the
    /// hall behind the ship, in its bay.
    pub(crate) fn debug_own_car(&mut self, at: &str) {
        self.freight = Freight::default();
        let p = self.hangar.plan.private.freight.clone();
        let Some(i) = self.fleet_index("own_rover") else {
            return;
        };
        if self.region.fleet.player.is_some_and(|x| x.0 == i) {
            self.fleet_player_out();
        }
        self.plate_put(i, &p, 0.0);
        self.region.fleet.cars[i].energy = 100.0;
        if at == "store" {
            let c = &mut self.region.fleet.cars[i];
            (c.stored, c.hidden) = (true, true);
        } else if at == "hall" || at == "bay" {
            let z = if at == "bay" { 5.7 } else { 17.5 };
            let pos = [0.0, if at == "bay" { -2.5 } else { -3.7 }, z];
            let (pos, q) = (self.ship.to_system(pos), self.ship.q);
            let c = &mut self.region.fleet.cars[i];
            (c.pos, c.q) = (pos, Rot(q));
        }
    }

    pub(crate) fn freight_tick(&mut self, dt: f64) {
        let p = self.hangar.plan.private.freight.clone();
        self.tow_tick();
        if !self.hangar.on || self.freight.job == Job::Idle || dt <= 0.0 {
            return;
        }
        let mut f = std::mem::take(&mut self.freight);
        f.why = None;
        let pace = (p.v, p.a);
        let done = match f.step {
            0 => {
                // Nothing moves before the plate is free of people.
                if self.freight_person(&f) {
                    f.why = Some("на плите человек: сойдите с неё");
                    false
                } else {
                    slide(&mut f.rail, 1.0, p.rail_s, dt)
                }
            }
            1 => glide(&mut f.y, &mut f.v, p.down, pace, dt),
            2 => slide(&mut f.lid, 1.0, p.lid_s, dt),
            3 => {
                f.wait += dt;
                f.wait >= p.swap_s
            }
            4 => slide(&mut f.lid, 0.0, p.lid_s, dt),
            5 => glide(&mut f.y, &mut f.v, 0.0, pace, dt),
            _ => slide(&mut f.rail, 0.0, p.rail_s, dt),
        };
        let was = f.step;
        if done {
            (f.step, f.wait) = (f.step + 1, 0.0);
        }
        let job = f.job.clone();
        if f.step > 6 {
            f = Freight::default();
        }
        self.freight = f;
        if done && was == 3 {
            self.freight_change(&job, &p);
        }
        if done && was == 6 {
            self.fact("freight", json!({"did": "ready"}));
        }
    }

    /// What the port's crew has fetched is in the store: not while its pilot
    /// looks on from near by.
    fn tow_tick(&mut self) {
        let (t, eyes) = (self.t, self.region.person.eyes);
        for i in 0..self.region.fleet.cars.len() {
            let max = self.fleet_def(i).map_or(100, |d| d.hull);
            let c = &mut self.region.fleet.cars[i];
            if c.tow.is_none_or(|x| t < x) || eyes.is_some_and(|e| dist(e, c.pos) < TOW_FAR) {
                continue;
            }
            (c.stored, c.hidden, c.held, c.tow) = (true, true, None, None);
            (c.engine, c.vel, c.w, c.v) = (false, [0.0; 3], [0.0; 3], 0.0);
            if c.wreck {
                // On its wheels again, no more: the rest is mended by hand.
                (c.wreck, c.hull) = (false, max / 2);
                for x in c.parts.values_mut() {
                    *x = (*x).max(40);
                }
            }
            let id = c.id.clone();
            self.fact("freight", json!({"did": "towed", "vehicle": id}));
        }
    }

    /// The price of the crew for this vehicle, or none when it is at hand.
    fn tow_cost(&self, i: usize) -> Option<i64> {
        let c = &self.region.fleet.cars[i];
        let at = self.freight_where(i).0;
        let here = at != "away" && !(c.wreck && at == "hall");
        (!here && c.tow.is_none()).then_some(if c.wreck { TOW_WRECK } else { TOW })
    }

    /// `freight_tow {car}`: the port's crew brings a vehicle home that was left
    /// outside or is broken.
    pub(super) fn freight_tow(&mut self, a: &Value) -> Res<Value> {
        self.freight_hand(a)?;
        let id = a["car"].as_str().ok_or("нет car")?.to_string();
        let i = self.fleet_index(&id).ok_or("нет такой машины")?;
        let c = &self.region.fleet.cars[i];
        if c.owner != "player" {
            return Err("это не ваша машина".into());
        }
        if c.tow.is_some() {
            return Err("за машиной уже едут".into());
        }
        let cost = self.tow_cost(i).ok_or("машина и так под рукой")?;
        let name = self.region.fleet.cars[i].name.clone();
        self.pay("player", "repair", cost, &format!("эвакуация: {name}"))?;
        self.region.fleet.cars[i].tow = Some(self.t + TOW_S);
        self.fact(
            "freight",
            json!({"did": "tow", "vehicle": id, "cost": cost}),
        );
        Ok(json!({"car": id, "cost": cost, "s": TOW_S}))
    }

    /// The person's test while the lift is out of the world for a tick.
    fn freight_person(&self, f: &Freight) -> bool {
        f.y == 0.0 && self.plate_person()
    }

    /// Under the shut leaves: what stood there goes into the store, what was
    /// called stands on the plate.
    fn freight_change(&mut self, job: &Job, p: &FreightPlan) {
        for i in self.plate_cars() {
            let c = &mut self.region.fleet.cars[i];
            (c.stored, c.hidden, c.held, c.engine) = (true, true, None, false);
            let id = c.id.clone();
            self.fact("freight", json!({"did": "stored", "vehicle": id}));
        }
        let Job::Fetch(id) = job else {
            return;
        };
        let Some(i) = self.fleet_index(id) else {
            return;
        };
        self.region.fleet.cars[i].stored = false;
        self.plate_put(i, p, self.freight.y);
        self.fact("freight", json!({"did": "brought", "vehicle": id}));
    }

    /// A vehicle stands in the middle of the plate, its nose to the hall.
    pub(crate) fn plate_put(&mut self, i: usize, p: &FreightPlan, deep: f64) {
        let Some(f) = (self.places.get(&self.hangar.plan.place)).map(|p| p.frame.clone()) else {
            return;
        };
        let q = Quat::from_basis(f.x, f.y, f.z).compose(Quat::axis_angle(
            [0.0, 1.0, 0.0],
            std::f64::consts::FRAC_PI_2,
        ));
        let c = &mut self.region.fleet.cars[i];
        c.pos = f.to_system([p.at[0], p.at[1] - deep, p.at[2]]);
        c.q = Rot(q.normalized());
        (c.vel, c.w, c.v, c.steer) = ([0.0; 3], [0.0; 3], 0.0, 0.0);
        (c.hidden, c.stored, c.held, c.go) = (false, false, None, None);
        (c.still, c.idle, c.hold) = (0.0, 0.0, 1.0);
        for w in &mut c.wheels {
            *w = Wheel {
                contact: true,
                ..Wheel::default()
            };
        }
    }

    /// Where an own vehicle is: a word for the program, one for people.
    fn freight_where(&self, i: usize) -> (&'static str, String) {
        use super::super::stern::Deck;
        let c = &self.region.fleet.cars[i];
        if c.stored {
            return ("store", "в хранилище под залом".into());
        }
        if self.freight.job == Job::Fetch(c.id.clone()) {
            return ("lift", "едет на плите".into());
        }
        if let Some(Deck::Ship(k)) = c.held.as_ref().map(|h| &h.by) {
            let name = self.hangar.plan.private.own.get(*k).map_or("", |o| &o.name);
            return ("ship", format!("в трюме, «{name}»"));
        }
        if self.plate_cars().contains(&i) {
            return ("plate", "на плите".into());
        }
        let near = (self.places.list.iter())
            .map(|(id, pl)| (dist(pl.frame.origin, c.pos), id, pl))
            .min_by(|a, b| a.0.total_cmp(&b.0));
        match near {
            Some((d, id, _)) if *id == self.hangar.plan.place && d < 1000.0 => {
                ("hall", "в личном ангаре".into())
            }
            Some((d, _, pl)) if d < 3000.0 => ("away", format!("снаружи: {}", pl.name)),
            _ => ("away", "снаружи".into()),
        }
    }

    /// Seconds until the job is done.
    fn freight_s(&self) -> f64 {
        let (p, f) = (&self.hangar.plan.private.freight, &self.freight);
        if f.job == Job::Idle {
            return 0.0;
        }
        let way = |l: f64| l / p.v.max(0.1) + p.v / p.a.max(0.1);
        let whole = [
            p.rail_s,
            way(p.down),
            p.lid_s,
            p.swap_s,
            p.lid_s,
            way(p.down),
            p.rail_s,
        ];
        let part = match f.step {
            0 => 1.0 - f.rail,
            1 => 1.0 - f.y / p.down.max(0.1),
            2 => 1.0 - f.lid,
            3 => 1.0 - f.wait / p.swap_s.max(0.1),
            4 => f.lid,
            5 => f.y / p.down.max(0.1),
            _ => f.rail,
        };
        whole.iter().skip(f.step + 1).sum::<f64>() + whole[f.step.min(6)] * part
    }

    /// The lift and the pilot's vehicles for the page.
    pub fn freight_json(&self) -> Value {
        let f = &self.region.fleet;
        let cars: Vec<Value> = (0..f.cars.len())
            .filter(|i| f.cars[*i].owner == "player")
            .map(|i| {
                let (c, d) = (&f.cars[i], self.fleet_def(i));
                let (at, says) = self.freight_where(i);
                json!({"id": c.id, "name": c.name, "short": d.map_or("", |d| &d.short), "kind": c.kind, "at": at, "says": says,
                    "energy": c.energy.round(), "hull": c.hull, "hull_max": d.map_or(100, |d| d.hull),
                    "wreck": c.wreck, "cells": d.map_or(0, |d| d.cells.len()),
                    "cargo": self.fleet_cells(i).iter().flatten().count(),
                    "mass": d.map_or(0.0, |d| d.mass), "tow": self.tow_cost(i),
                    "tow_s": c.tow.map(|x| (x - self.t).max(0.0).ceil())})
            })
            .collect();
        let job = match self.freight.job {
            Job::Idle => "",
            Job::Fetch(_) => "fetch",
            Job::Store => "store",
        };
        json!({"terminal": self.hangar.plan.private.freight.terminal, "job": job, "step": self.freight.step,
            "left_s": self.freight_s().ceil(), "why": self.freight.why, "cars": cars})
    }

    /// Metres from a point to the screen of the lift.
    fn freight_reach(&self, p: V3) -> f64 {
        (self.places.get(&self.hangar.plan.place)).map_or(f64::MAX, |x| {
            dist(x.frame.to_local(p), self.hangar.plan.private.freight.post)
        })
    }
    /// A hand is at its screen: the plate is wide, its middle is out of reach.
    pub(crate) fn freight_at_hand(&self, p: V3) -> bool {
        self.hangar.on
            && !self.hangar.plan.private.freight.terminal.is_empty()
            && self.freight_reach(p) <= R_HAND
    }

    /// A hand at the terminal of the lift.
    fn freight_hand(&self, a: &Value) -> Res<FreightPlan> {
        let p = self.hangar.plan.private.freight.clone();
        if !self.hangar.on || p.terminal.is_empty() {
            return Err("здесь нет лифта для техники".into());
        }
        let at = self.actor_pos(a)?;
        let d = self.freight_reach(at);
        if d > R_HAND {
            return Err(format!(
                "далеко до экрана грузового лифта: {d:.1} м, нужно {R_HAND} м"
            ));
        }
        if self.freight.job != Job::Idle {
            return Err("плита занята: дождитесь её".into());
        }
        Ok(p)
    }

    /// `freight_call {car}`: bring an own vehicle up.
    pub(super) fn freight_call(&mut self, a: &Value) -> Res<Value> {
        self.freight_hand(a)?;
        let id = a["car"].as_str().ok_or("нет car")?.to_string();
        let i = self.fleet_index(&id).ok_or("нет такой машины")?;
        let c = &self.region.fleet.cars[i];
        if c.owner != "player" {
            return Err("это не ваша машина".into());
        }
        if !c.stored {
            return Err(format!(
                "машина не в хранилище: {}",
                self.freight_where(i).1
            ));
        }
        self.plate_clear()?;
        self.freight.job = Job::Fetch(id.clone());
        self.fact("freight", json!({"did": "called", "vehicle": id}));
        Ok(json!({"car": id, "left_s": self.freight_s().ceil()}))
    }

    /// `freight_store`: what stands on the plate goes into the store.
    pub(super) fn freight_store(&mut self, a: &Value) -> Res<Value> {
        self.freight_hand(a)?;
        let on = self.plate_cars();
        let i = *on.first().ok_or("на плите нет машины: заедьте на неё")?;
        let c = &self.region.fleet.cars[i];
        if on.len() > 1 {
            return Err("на плите две машины: одна должна съехать".into());
        }
        if c.owner != "player" {
            return Err("чужую машину сюда не ставят".into());
        }
        if c.seats.iter().any(|s| !s.is_empty()) {
            return Err("в машине человек: выйдите из неё".into());
        }
        if !self.car_whole_on_plate(i) {
            return Err("машина стоит за краем плиты: заедьте глубже".into());
        }
        if self.plate_crate() {
            return Err("на плите ящики: уберите их".into());
        }
        self.freight.job = Job::Store;
        let id = self.region.fleet.cars[i].id.clone();
        Ok(json!({"car": id, "left_s": self.freight_s().ceil()}))
    }

    fn plate_clear(&self) -> Res<()> {
        if !self.plate_cars().is_empty() {
            return Err("на плите стоит машина: отгоните её".into());
        }
        if self.plate_crate() {
            return Err("на плите ящики: уберите их".into());
        }
        Ok(())
    }

    /// All its corners over the plate.
    fn car_whole_on_plate(&self, i: usize) -> bool {
        let p = &self.hangar.plan.private.freight;
        let (Some(pl), Some(d)) = (self.places.get(&self.hangar.plan.place), self.fleet_def(i))
        else {
            return false;
        };
        let c = &self.region.fleet.cars[i];
        [-0.5, 0.5].iter().all(|x| {
            [-0.5, 0.5].iter().all(|z| {
                let l = pl.frame.to_local(c.to_system([x * d.wid, 0.0, z * d.len]));
                (l[0] - p.at[0]).abs() < p.half[0] && (l[2] - p.at[2]).abs() < p.half[1]
            })
        })
    }

    /// Why no crate can come up on this lift now.
    pub(crate) fn freight_busy(&self, terminal: &str) -> Option<&'static str> {
        if terminal != self.hangar.plan.private.freight.terminal || !self.hangar.on {
            return None;
        }
        if self.freight.job != Job::Idle {
            return Some("плита занята: дождитесь её");
        }
        (!self.plate_cars().is_empty()).then_some("на плите стоит машина: отгоните её")
    }
}

impl super::Hull {
    /// It stands or rolls on a pallet of the port.
    pub(crate) fn on_pallet(&self) -> bool {
        use super::At;
        matches!(
            self.at,
            At::Pallet | At::Roll | At::Wait | At::Box | At::Stow
        )
    }
}

impl Hangars {
    /// What moves in the deep hangar and stops a wheel: the walls and the gates
    /// of the room, the pit it leaves.
    pub(crate) fn near(&self, l: V3, n: &mut Near) {
        const H: f64 = 9.6;
        let [w, d] = self.plan.private.room.half;
        let c = self.mid(self.stand());
        let at = self.room_at(self.part());
        let (x, y, z) = (c[0] + at[0], self.plan.floor + at[1], c[1] + at[2]);
        if (l[1] - y).abs() < 20.0 {
            n.floors.push([x - w, z - d, x + w, z + d, y]);
            let g = self.plan.private.gate.w * 0.5;
            let mut wall = |a: V3, b: V3| n.solids.push((a, b));
            let up = self.vault.back.x;
            if up < 0.97 {
                for s in [-1.0, 1.0] {
                    let m = x + s * (w - 0.34);
                    wall([m - 0.26, y + up * H, z - d], [m + 0.26, y + H, z + d]);
                }
            }
            for (s, k) in [(1.0, self.vault.front.x), (-1.0, up)] {
                let m = z + s * (d - 0.3);
                if k < 0.97 {
                    wall([x - g, y + k * 9.3, m - 0.3], [x + g, y + 9.3, m + 0.3]);
                }
                wall([x - w, y, m - 0.4], [x - g, y + H, m + 0.4]);
                wall([x + g, y, m - 0.4], [x + w, y + H, m + 0.4]);
            }
            for s in [-1.0, 1.0] {
                for q in [-5.0, 5.0] {
                    let m = x + s * (w - 0.3);
                    wall([m - 0.36, y, z + q - 0.4], [m + 0.36, y + H, z + q + 0.4]);
                }
            }
            let (px, pz) = (x + w - 1.05, z - d + 10.9);
            wall([px - 0.12, y, pz - 0.2], [px + 0.12, y + 1.5, pz + 0.2]);
        }
        // The pit without the room: its rails stop a vehicle.
        let deep = self.deep();
        let (y, z) = (self.plan.floor + deep[1], c[1] + deep[2]);
        if !self.room_docked() && (l[1] - y).abs() < 20.0 {
            n.solids.push((
                [c[0] - w - 0.3, y - 1.5, z - d - 0.3],
                [c[0] + w + 0.3, y + 1.1, z + d + 1.0],
            ));
        }
    }

    /// Is this hull outside, on a pad of its own?
    pub(crate) fn away(&self, i: usize) -> bool {
        self.hulls[i].at == super::At::Away
    }
}
