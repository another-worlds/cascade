//! What the machines of a vehicle still give it (ADR 0108). One rule for the
//! player's vehicle and for everybody else's: a machine whose current is off or
//! whose unit is out gives nothing, a broken one a part, a whole one all of it.
//! The physics, the drivers, the gunners and the page read it here and nowhere
//! else.
//!
//! - battery: no current, nothing at all: no drive, no light, no gun, no dash;
//! - motor: the push and the top speed; - wheel: its share of the push;
//! - steer: the front wheels; - computer: without it by hand, slowly;
//! - cooler: without it the drive heats up while it works, at a hundred it
//!   saves itself and gives a third until it has cooled down;
//! - gun: the drive of the turret and the trigger.
use super::super::super::World;
use super::super::super::math::{V3, dist};
use super::part_names;
use serde_json::json;

/// Under this health a machine is dead.
const DEAD: i64 = 6;
/// Degrees of a hundred a second at full work without any cooling, and what the
/// cooling and the bare body carry off.
const WARMS: f64 = 3.3;
const COOLS: f64 = 2.4;
const BODY: f64 = 0.35;
/// The drive that has saved itself comes back at this heat.
const BACK: f64 = 65.0;
/// The driver puts back what somebody has taken out after so long, winds a tape
/// round what is broken after so long, seconds.
const PUTS_BACK_S: f64 = 25.0;
const TAPES_S: f64 = 80.0;

/// The state of a vehicle's machines, 0…1 each.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Able {
    pub drive: f64,
    /// Of its top speed.
    pub pace: f64,
    pub helm: f64,
    pub cool: f64,
    pub gun: f64,
    pub power: bool,
    pub brain: bool,
    /// The machine without which it does not go.
    pub dead: Option<&'static str>,
}

const WHOLE: Able = Able {
    drive: 1.0,
    pace: 1.0,
    helm: 1.0,
    cool: 1.0,
    gun: 1.0,
    power: true,
    brain: true,
    dead: None,
};

impl World {
    /// What one machine gives: nothing without its current or with an empty
    /// seat inside, a part when it is broken.
    pub(crate) fn fleet_gives(&self, i: usize, part: &str) -> f64 {
        let c = &self.region.fleet.cars[i];
        let h = c.part(part);
        let mut repairs = self.region.forge.repairs.iter();
        let off = repairs.any(|r| {
            r.car == c.id && r.part == part && (!r.live || r.units.values().any(|u| u == "out"))
        });
        if off || h <= DEAD {
            0.0
        } else {
            h as f64 / 100.0
        }
    }

    /// What all of them give the vehicle now.
    pub(crate) fn fleet_able(&self, i: usize) -> Able {
        let c = &self.region.fleet.cars[i];
        let whole = !c.hot
            && c.parts.values().all(|h| *h >= 100)
            && !self.region.forge.repairs.iter().any(|r| r.car == c.id);
        let Some(d) = self.fleet_def(i).filter(|_| !whole) else {
            return WHOLE;
        };
        let from = self.region.forge.data.repair.from as f64 / 100.0;
        // A broken machine gives less than its health says, a scratched one all.
        let part = |id: &str, low: f64| match self.fleet_gives(i, id) {
            g if g <= 0.0 => 0.0,
            g if g >= from => 1.0,
            g => low + (1.0 - low) * 0.8 * g / from,
        };
        let motor = match self.fleet_gives(i, "motor") {
            g if g <= 0.0 => 0.0,
            g => 0.25 + 0.75 * g,
        };
        let battery = part("battery", 0.45);
        let wheels = d.wheels.len().max(1);
        // A dead one rolls along, a broken one pulls by half and drags.
        let each = |k: usize| match self.fleet_gives(i, super::wheel_part(wheels, k)) {
            g if g <= 0.0 => 0.0,
            g if g >= from => 1.0,
            _ => 0.5,
        };
        let turns: f64 = (0..wheels).map(each).sum();
        let lame = (0..wheels).filter(|k| each(*k) <= 0.0).count();
        let share = turns / wheels as f64;
        let helm = self.fleet_gives(i, "steer");
        let brain = part("computer", 0.6);
        let hot = if c.hot { 0.33 } else { 1.0 };
        let power = battery > 0.0;
        let gun = if d.turret.is_some() && power {
            self.fleet_gives(i, "gun")
        } else {
            0.0
        };
        let dead = match () {
            () if !power => Some("battery"),
            () if motor <= 0.0 => Some("motor"),
            () if helm <= 0.0 => Some("steer"),
            () if lame > 1 => Some("wheel"),
            () => None,
        };
        Able {
            drive: motor * battery * hot * share,
            pace: (0.45 + 0.55 * motor * battery)
                * hot.max(0.4)
                * brain.max(0.4)
                * (0.4 + 0.6 * share),
            helm: if power { helm } else { 0.0 },
            cool: part("cooler", 0.3),
            gun,
            power,
            brain: brain > 0.0 && power,
            dead,
        }
    }

    /// The drive warms with its work, `push` 0…1 of what it can, and the cooler
    /// carries it off.
    pub(super) fn fleet_warms(&mut self, i: usize, able: &Able, push: f64, dt: f64) {
        let c = &mut self.region.fleet.cars[i];
        if able.cool >= 1.0 && c.temp <= 0.0 {
            return;
        }
        let up = push.clamp(0.0, 1.0) * WARMS * (1.0 - able.cool);
        let down = (BODY + COOLS * able.cool) * (0.25 + c.temp / 100.0);
        c.temp = (c.temp + (up - down) * dt).clamp(0.0, 100.0);
        let (was, id) = (c.hot, c.id.clone());
        c.hot = if was { c.temp > BACK } else { c.temp >= 100.0 };
        if c.hot && !was {
            self.fact("vehicle_hot", json!({"vehicle": id}));
        }
    }

    /// Does it stand because of a machine of its own, whoever drives it?
    pub(crate) fn fleet_stuck(&self, i: usize) -> bool {
        self.fleet_able(i).dead.is_some()
    }

    /// Somebody of the world sits at the wheel of a vehicle that does not go:
    /// he puts back what was taken out, and winds a tape round what is broken.
    /// The trucks of the network have their own way (calls.rs).
    pub(super) fn fleet_crew(&mut self, i: usize, able: &Able, dt: f64) {
        let c = &mut self.region.fleet.cars[i];
        if able.dead.is_none() {
            c.ails = 0.0;
            return;
        }
        let fresh = c.ails <= 0.0;
        c.ails += dt;
        let (id, ails) = (c.id.clone(), c.ails);
        if fresh {
            self.fact("vehicle_stuck", json!({"vehicle": id, "part": able.dead}));
        }
        if self.region.net.trucks.iter().any(|t| t.car == Some(i)) || ails < PUTS_BACK_S {
            return;
        }
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        for part in part_names(&d) {
            if self.fleet_hands_at(i, part) {
                continue;
            }
            if self.region.fleet.cars[i].part(part) > DEAD {
                self.fleet_restore(i, part);
            } else if ails > TAPES_S {
                let to = self.region.forge.data.repair.patch_to;
                self.fleet_restore(i, part);
                self.fleet_fix(i, part, to);
            }
        }
    }

    /// Is the player at a machine now, near enough to work at it?
    pub(crate) fn fleet_hands_at(&self, i: usize, part: &str) -> bool {
        let at: Option<V3> = self.repair_pos(&self.region.fleet.cars[i].id, part);
        let eyes = self.region.person.eyes;
        at.zip(eyes).is_some_and(|(a, e)| dist(a, e) < 4.5)
    }

    /// Every unit of a machine is back in its seat, it is shut and has its
    /// current. What is broken stays broken.
    pub(crate) fn fleet_restore(&mut self, i: usize, part: &str) {
        let id = format!("{}/{part}", self.region.fleet.cars[i].id);
        let list = &mut self.region.forge.repairs;
        if let Some(r) = list.iter_mut().find(|r| r.id == id) {
            r.units.retain(|_, u| u != "out");
            r.steps.iter_mut().for_each(|n| *n = 0);
            (r.live, r.open, r.bolts) = (true, false, 0);
        }
    }
}
