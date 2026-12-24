//! The jack at the roadside (ADR 0097): the wheel that the raiders shot to
//! pieces comes off only when the truck's corner hangs on it. A hand takes it
//! out of the armoured car's tool box, stands it before the bracket at the
//! corner, pushes it under, pumps, and after the work lets it down and pulls
//! it out again. Nobody does it for the player.
//!
//! The truck leans for real: on the wheel in rags its corner hangs low, every
//! quarter of a stroke raises it a little, the opened valve lets it sink.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{Quat, V3, dist, mad};
use super::super::person::TLoc;
use super::super::vehicle::Rot;
use super::convoy::{BOX_REACH, WHEEL};
use serde::Deserialize;
use serde_json::{Value, json};

/// The place of the jack at the truck ([`TLoc::Hold`]).
const PLACE: &str = "jack";

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct JackDef {
    /// The kind of the thing.
    pub thing: String,
    /// The middle of the bracket's lower side, the truck's metres.
    pub pad: V3,
    /// How far before the bracket a hand stands it, metres to the side.
    pub out: f64,
    /// How low the corner hangs on the wheel in rags, and how high a good
    /// wheel hangs over the ground when the jack is all the way up, metres.
    pub sag: f64,
    pub clear: f64,
    /// Quarters of a stroke until the head touches, and under the load.
    pub free: u32,
    pub load: u32,
    /// The least time for a quarter, s; how fast the corner rises and sinks,
    /// m/s.
    pub quarter_s: f64,
    pub rise: f64,
    pub fall: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Jack {
    /// The thing, since a hand took it out of the box.
    pub id: String,
    /// It stands under the bracket, not before it.
    pub under: bool,
    /// Quarters of a stroke that are pumped.
    pub n: u32,
    /// When a hand was last on it.
    pub t: f64,
    /// How the truck stood before it leaned: its place, its turn, its springs.
    pub base: Option<(V3, Rot, Vec<f64>)>,
    /// How high the corner is over that place now; how high it is on the
    /// wheel in rags, and on a good one.
    pub h: f64,
    pub low: f64,
    pub level: f64,
}

/// Where the jack is.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum At {
    Box,
    Hand,
    Truck,
    /// Somewhere in the world, or lost.
    Away,
}

impl At {
    fn word(self) -> &'static str {
        match self {
            At::Box => "box",
            At::Hand => "hand",
            At::Truck => "truck",
            At::Away => "away",
        }
    }
}

impl World {
    fn jack_def(&self) -> &JackDef {
        &self.region.squads.cfg.convoy.jack
    }

    /// The truck whose wheel is changed.
    fn jack_truck(&self) -> Option<usize> {
        let c = &self.region.squads.convoy;
        (c.phase == "mend").then(|| c.trucks.get(c.hurt).copied())?
    }

    pub(super) fn jack_at(&self) -> At {
        let j = &self.region.squads.convoy.jack;
        if j.id.is_empty() {
            return At::Box;
        }
        match self.thing(&j.id).map(|t| (t.carried(), t.loc)) {
            Some((true, _)) => At::Hand,
            Some((_, TLoc::Hold { hold, .. })) if hold == PLACE => At::Truck,
            _ => At::Away,
        }
    }

    /// Where a hand works with it, system frame.
    fn jack_pad(&self) -> Option<V3> {
        let i = self.jack_truck()?;
        let p = self.jack_def().pad;
        Some(self.region.fleet.cars[i].to_system([p[0], 0.35, p[2]]))
    }

    /// Does the truck hang on it, so that the wheel is free?
    pub(super) fn jack_holds(&self) -> bool {
        let (d, j) = (self.jack_def(), &self.region.squads.convoy.jack);
        j.under && j.n >= d.free + d.load && j.h > j.level + d.clear - 0.004
    }

    /// Somebody took it away from the truck, and the truck stands on its
    /// wheels: it can drive off.
    pub(super) fn jack_away(&self) -> bool {
        let j = &self.region.squads.convoy.jack;
        self.jack_at() != At::Truck && (j.base.is_none() || (j.h - j.level).abs() < 0.004)
    }

    /// Where the corner of the truck wants to be: on what is under it.
    fn jack_wants(&self) -> f64 {
        let (d, c) = (self.jack_def(), &self.region.squads.convoy);
        let j = &c.jack;
        let top = j.level + d.clear;
        let wheel = match c.mend {
            0 | 1 => j.low,
            // No wheel on the axle: only the jack holds it.
            2 | 3 => top,
            _ => j.level,
        };
        let up = f64::from(j.n.saturating_sub(d.free)) / f64::from(d.load.max(1));
        let head = if j.under { up.min(1.0) } else { 0.0 };
        wheel.max(j.low + (top - j.low) * head)
    }

    /// The truck leans on its wheels and on the jack.
    pub(super) fn jack_tick(&mut self, dt: f64) {
        let Some(i) = self.jack_truck() else {
            return;
        };
        let c = &self.region.fleet.cars[i];
        // It sleeps (`fleet_stand`, `fleet_physics`): nothing else moves it now.
        let own = c.go.is_none();
        let sleeps = c.v.abs() < 0.05 && c.still > if own { 1.2 } else { 0.6 };
        if !sleeps {
            self.region.squads.convoy.jack.base = None;
            return;
        }
        if self.region.squads.convoy.jack.base.is_none() {
            let base = (c.pos, c.q, c.wheels.iter().map(|w| w.x).collect());
            // On its springs it hangs on the bad wheel already
            // (`fleet_physics`); one that drives itself does not yet.
            let (sag, r) = (
                self.jack_def().sag,
                self.fleet_def(i).map_or(0.6, |d| d.radius),
            );
            let j = &mut self.region.squads.convoy.jack;
            j.base = Some(base);
            (j.low, j.level) = if own { (0.0, r * 0.22) } else { (-sag, 0.0) };
            j.h = 0.0;
        }
        let (to, d) = (self.jack_wants(), self.jack_def());
        let (rise, fall) = (d.rise * dt, d.fall * dt);
        let j = &mut self.region.squads.convoy.jack;
        if (to - j.h).abs() > 1e-6 {
            j.h += (to - j.h).clamp(-fall, rise);
            self.jack_pose(i);
        }
    }

    /// The truck with its right front corner `h` metres over the place where
    /// it stood: the body goes along with a part of it, the springs of the
    /// other corners with the rest.
    fn jack_pose(&mut self, i: usize) {
        let Some(d) = self.fleet_def(i) else { return };
        let (Some(a), Some(z)) = (d.wheels.get(1), d.wheels.last()) else {
            return;
        };
        let (hw, hl, mid) = (a[0].abs(), (z[1] - a[1]) * 0.5, (z[1] + a[1]) * 0.5);
        let j = &self.region.squads.convoy.jack;
        let Some((pos, q, springs)) = j.base.clone() else {
            return;
        };
        let k = j.h * 0.25;
        let body = |x: f64, z: f64| k * (1.0 + x / hw - (z - mid) / hl);
        let turned = (q.0)
            .compose(Quat::axis_angle([1.0, 0.0, 0.0], (k / hl).atan()))
            .compose(Quat::axis_angle([0.0, 0.0, 1.0], (k / hw).atan()));
        let way: Vec<f64> = (d.wheels.iter().enumerate())
            .map(|(n, w)| if n == 1 { j.h } else { 0.0 } - body(w[0], w[1]))
            .collect();
        let c = &mut self.region.fleet.cars[i];
        c.pos = mad(pos, q.0.rotate([0.0, 1.0, 0.0]), body(0.0, 0.0));
        c.q = Rot(turned);
        for ((w, x0), x) in c.wheels.iter_mut().zip(springs).zip(way) {
            w.x = x0 + x;
        }
    }

    /// The work is over: the truck stands as it stood, and what of the jack is
    /// still at it lies on the ground beside it.
    pub(super) fn jack_release(&mut self) {
        let Some(i) = self.jack_truck() else {
            return;
        };
        let level = self.region.squads.convoy.jack.level;
        if self.region.squads.convoy.jack.base.is_some() {
            self.region.squads.convoy.jack.h = level;
            self.jack_pose(i);
            if level > 0.0 {
                self.region.fleet.cars[i].still = 0.0;
            }
        }
        if self.jack_at() == At::Truck {
            let (d, c) = (self.jack_def(), &self.region.fleet.cars[i]);
            let p = c.to_system([d.pad[0] + d.out, 0.4, d.pad[2]]);
            let yaw = self.fleet_at(i).1 + std::f64::consts::FRAC_PI_2;
            let pos = self.surface_under(p, 0.3).pos;
            let id = self.region.squads.convoy.jack.id.clone();
            self.thing_move(&id, TLoc::World { pos, yaw });
        }
        let j = &mut self.region.squads.convoy.jack;
        j.base = None;
        j.under = false;
        j.n = 0;
    }

    /// Back in the box, by whoever put it there.
    pub(super) fn jack_home(&mut self) {
        let id = std::mem::take(&mut self.region.squads.convoy.jack.id);
        self.region.person.things.retain(|t| t.id != id);
        let j = &mut self.region.squads.convoy.jack;
        j.under = false;
        j.n = 0;
    }

    // ----- the acts -----

    pub(super) fn jack_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "jack_take" => self.a_jack_take(a),
            "jack_stow" => self.a_jack_stow(a),
            "jack_set" => self.a_jack_set(a),
            "jack_slide" => self.a_jack_slide(a),
            "jack_pump" => self.a_jack_pump(a),
            "jack_down" => self.a_jack_down(a),
            _ => return None,
        })
    }

    fn jack_near(&self, a: &Value, at: Option<V3>, far: &str) -> Res<()> {
        let p = self.actor_pos(a)?;
        let at = at.ok_or("колёса целы")?;
        if dist(at, p) > BOX_REACH {
            return Err(far.into());
        }
        Ok(())
    }

    /// The jack stands at the truck, and the actor beside it.
    fn jack_here(&self, a: &Value) -> Res<()> {
        self.jack_near(a, self.jack_pad(), "далеко до домкрата")?;
        if self.jack_at() != At::Truck {
            return Err("домкрат не у машины".into());
        }
        Ok(())
    }

    /// `jack_take {}`: out of the tool box, or from its place before the
    /// bracket, into the hand.
    fn a_jack_take(&mut self, a: &Value) -> Res<Value> {
        let c = &self.region.squads.convoy;
        let (under, kind) = (c.jack.under, self.jack_def().thing.clone());
        match self.jack_at() {
            At::Box if c.phase == "mend" => {
                self.jack_near(a, Some(self.squad_box(c.apc)), "он в ящике «Рыси», справа")?;
                let id = self.thing_make(&kind, Value::Null, TLoc::Gone);
                let r = self.thing_to_hand(&id);
                if r.is_ok() {
                    self.region.squads.convoy.jack.id = id;
                } else {
                    self.region.person.things.retain(|t| t.id != id);
                }
                r
            }
            At::Truck if under => Err("он под машиной: сначала вытяните".into()),
            At::Truck => {
                self.jack_here(a)?;
                let id = self.region.squads.convoy.jack.id.clone();
                self.thing_to_hand(&id)
            }
            _ => Err("домкрата здесь нет".into()),
        }
    }

    /// `jack_stow {}`: out of the hand into the armoured car's tool box.
    fn a_jack_stow(&mut self, a: &Value) -> Res<Value> {
        let c = &self.region.squads.convoy;
        if !matches!(c.phase.as_str(), "mend" | "on") {
            return Err("ящик закрыт".into());
        }
        self.jack_near(a, Some(self.squad_box(c.apc)), "далеко до ящика")?;
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        if t.kind != self.jack_def().thing {
            return Err("это не из ящика".into());
        }
        self.region.squads.convoy.jack.id = t.id;
        self.jack_home();
        Ok(json!({"stowed": true}))
    }

    /// `jack_set {}`: out of the hand to the ground before the bracket.
    fn a_jack_set(&mut self, a: &Value) -> Res<Value> {
        self.jack_near(a, self.jack_pad(), "далеко до угла машины")?;
        let t = self.thing_in_hand().ok_or("в руке ничего нет")?;
        if t.kind != self.jack_def().thing {
            return Err("нужен домкрат".into());
        }
        let i = self.jack_truck().ok_or("колёса целы")?;
        if self.region.squads.convoy.jack.base.is_none() {
            return Err("машина ещё качается".into());
        }
        let to = TLoc::Hold {
            car: self.region.fleet.cars[i].id.clone(),
            hold: PLACE.into(),
        };
        self.thing_move(&t.id, to);
        let now = self.t;
        let j = &mut self.region.squads.convoy.jack;
        (j.id, j.under, j.n, j.t) = (t.id, false, 0, now);
        Ok(json!({"thing": j.id}))
    }

    /// `jack_slide {on}`: under the bracket, or out from under it.
    fn a_jack_slide(&mut self, a: &Value) -> Res<Value> {
        self.jack_here(a)?;
        let on = a["on"].as_bool().unwrap_or(true);
        if !on && (self.region.squads.convoy.jack.n > 0 || self.jack_sinks()) {
            return Err("он держит машину: сначала откройте клапан".into());
        }
        let now = self.t;
        let j = &mut self.region.squads.convoy.jack;
        (j.under, j.t) = (on, now);
        Ok(json!({"under": on}))
    }

    /// Is the truck still on its way down?
    fn jack_sinks(&self) -> bool {
        self.region.squads.convoy.jack.h > self.jack_wants() + 0.004
    }

    /// `jack_pump {}`: a quarter of a stroke of the handle.
    fn a_jack_pump(&mut self, a: &Value) -> Res<Value> {
        self.jack_here(a)?;
        let (d, now) = (self.jack_def(), self.t);
        let (all, free, least) = (d.free + d.load, d.free, d.quarter_s);
        let j = &mut self.region.squads.convoy.jack;
        if !j.under {
            return Err("сначала задвиньте его под скобу".into());
        }
        if j.n >= all {
            return Err("выше не нужно: колесо висит".into());
        }
        if j.n > 0 && now - j.t < least {
            return Err("масло не успевает".into());
        }
        j.n += 1;
        j.t = now;
        let n = j.n;
        if n == all {
            self.fact("convoy_jack", json!({"up": true}));
        }
        Ok(json!({"n": n, "touch": n == free, "up": n == all}))
    }

    /// `jack_down {}`: the valve is open, the truck sinks onto its wheels.
    fn a_jack_down(&mut self, a: &Value) -> Res<Value> {
        self.jack_here(a)?;
        let now = self.t;
        let c = &mut self.region.squads.convoy;
        if c.jack.n == 0 {
            return Err("он уже внизу".into());
        }
        if matches!(c.mend, 2 | 3) {
            return Err("колеса на оси нет: машина ляжет на бок".into());
        }
        c.jack.n = 0;
        c.jack.t = now;
        self.fact("convoy_jack", json!({"up": false}));
        Ok(json!({"n": 0}))
    }

    /// What the page draws and says of it.
    pub(super) fn jack_json(&self) -> Value {
        let c = &self.region.squads.convoy;
        if !matches!(c.phase.as_str(), "mend" | "on") {
            return Value::Null;
        }
        let (d, j) = (self.jack_def(), &c.jack);
        let thing = match self.thing(&j.id) {
            Some(t) => Some(self.thing_public(&t)),
            None => self.thing_blank(&d.thing, &Value::Null).map(|mut t| {
                t.id = "new:jack".into();
                self.thing_public(&t)
            }),
        };
        let fixed =
            (c.trucks.get(c.hurt)).is_some_and(|i| self.region.fleet.cars[*i].part(WHEEL) >= 60);
        json!({"at": self.jack_at().word(), "thing": thing, "box": self.squad_box(c.apc),
            "pad": d.pad, "out": d.out, "under": j.under, "n": j.n, "free": d.free,
            "all": d.free + d.load, "holds": self.jack_holds(), "sinks": self.jack_sinks(),
            "fixed": fixed})
    }
}
