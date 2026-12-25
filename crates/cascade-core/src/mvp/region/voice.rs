//! Who says his name on the air, and who of them is heard in a cab (ADR 0112).
//!
//! A transponder says who drives, his name and his class, and where he is. It
//! never says where he goes or what he carries: the dispatcher knows that. The
//! raiders keep silent. A name is heard along a straight line: a hill hides it.
//! Whom one does not hear any more leaves a mark where he was heard last and
//! when; it is not where he is now. Once a second, only for the player's cab.
use super::super::World;
use super::super::math::{V3, dist};
use serde_json::{Value, json};

/// A name is heard so far, metres.
pub const FAR: f64 = 4_000.0;
/// The aerial over the ground: on a machine, metres.
const AERIAL: f64 = 3.4;
/// A look along the line at the ground in so many metres.
const STEP: f64 = 45.0;
/// Whoever is not heard for so long is lost, and is forgotten after so long.
const LOST_S: f64 = 6.0;
const FORGET_S: f64 = 600.0;

/// A name on the air.
#[derive(Clone, Debug, Default)]
pub struct Heard {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub at: [f64; 2],
    pub yaw: f64,
    pub v: f64,
    /// When he was heard last.
    pub t: f64,
}

/// The part's state.
#[derive(Clone, Debug, Default)]
pub struct Voice {
    pub list: Vec<Heard>,
    acc: f64,
}

impl World {
    /// Does this machine say its name now? A raider never does; a parked one,
    /// or a wreck, has nobody to say it.
    pub(crate) fn voice_on(&self, i: usize) -> bool {
        let c = &self.region.fleet.cars[i];
        let there = c.engine || self.fleet_minded(i);
        !c.hidden && !c.wreck && !c.silent && c.owner != "raiders" && there
    }

    /// How it calls itself: its kind and its number, or its own name.
    pub(crate) fn voice_name(&self, i: usize) -> String {
        let c = &self.region.fleet.cars[i];
        let n: String = c.id.chars().filter(char::is_ascii_digit).collect();
        if c.id.starts_with("tr") && !n.is_empty() {
            format!("Вол {n}")
        } else {
            c.name.clone()
        }
    }

    /// Is there no hill between two aerials?
    pub(crate) fn voice_clear(&self, a: V3, b: V3) -> bool {
        let g = &self.region.geo;
        let (p, q) = (g.xz(a), g.xz(b));
        let (ha, hb) = (g.height_of(a) + AERIAL, g.height_of(b) + AERIAL);
        let n = ((q[0] - p[0]).hypot(q[1] - p[1]) / STEP).ceil().max(1.0) as usize;
        (1..n).all(|k| {
            let t = k as f64 / n as f64;
            let at = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
            g.height(&self.terrain, at[0], at[1]) < ha + (hb - ha) * t
        })
    }

    pub(crate) fn voice_tick(&mut self, dt: f64) {
        self.region.voice.acc += dt;
        if self.region.voice.acc < 1.0 {
            return;
        }
        self.region.voice.acc = 0.0;
        // The aerial is the machine's own: without a cab nobody listens.
        let Some((own, _)) = self.region.fleet.player else {
            self.region.voice.list.clear();
            return;
        };
        let (t, me) = (self.t, self.region.fleet.cars[own].pos);
        let now: Vec<Heard> = (0..self.region.fleet.cars.len())
            .filter(|i| *i != own && dist(self.region.fleet.cars[*i].pos, me) < FAR)
            .filter(|i| self.voice_on(*i))
            .filter(|i| self.voice_clear(me, self.region.fleet.cars[*i].pos))
            .map(|i| {
                let (at, yaw) = self.fleet_at(i);
                let c = &self.region.fleet.cars[i];
                Heard {
                    id: c.id.clone(),
                    name: self.voice_name(i),
                    kind: c.kind.clone(),
                    at,
                    yaw,
                    v: c.v,
                    t,
                }
            })
            .collect();
        let list = &mut self.region.voice.list;
        list.retain(|h| t - h.t < FORGET_S && !now.iter().any(|n| n.id == h.id));
        list.extend(now);
    }

    pub(crate) fn voice_json(&self) -> Value {
        let r = |v: f64| (v * 10.0).round() / 10.0;
        let list = &self.region.voice.list;
        let one = |h: &Heard| {
            json!({"id": h.id, "name": h.name, "kind": h.kind, "x": r(h.at[0]), "z": r(h.at[1]),
                "yaw": (h.yaw * 100.0).round() / 100.0, "v": r(h.v), "t": h.t.round()})
        };
        let (on, lost): (Vec<&Heard>, Vec<&Heard>) =
            list.iter().partition(|h| self.t - h.t < LOST_S);
        json!({"heard": on.into_iter().map(one).collect::<Vec<_>>(),
            "lost": lost.into_iter().map(one).collect::<Vec<_>>()})
    }
}

#[cfg(test)]
mod tests;
