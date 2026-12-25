//! Trucks that are not the network's own (a raid's, the convoy's on its way
//! home) come to a node like its trucks do: before the gate they wait for a
//! free dock, a loader empties them there, and they drive back where they
//! came from until nobody sees them. Nobody is left standing in a gate.
use super::super::super::World;
use super::{ASK_DOCK, GATE_STOP, LEAD_S, P2, cut_end, join, length};
use serde_json::json;

/// A loader takes the next crate off so many seconds after the last one.
pub const CRATE_S: f64 = 3.6;
/// The empty truck still stands in the dock so long, seconds.
const REST_S: f64 = 6.0;
/// Farther than this from the player it may leave the world, metres.
const UNSEEN: f64 = 330.0;

/// Where a guest is.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Stage {
    /// On the road, or before the gate without a dock.
    #[default]
    Road,
    /// In the yard, on its way into the dock.
    In,
    /// In the dock.
    Stand,
}

/// A truck that visits the nodes until nobody looks.
#[derive(Clone, Debug, Default)]
pub struct Guest {
    /// Its number in the fleet.
    pub car: usize,
    /// The nodes it drives between.
    pub from: usize,
    pub to: usize,
    pub stage: Stage,
    /// The last metres of its lane: from where it stops to the gate.
    tail: Vec<P2>,
    dock: Option<usize>,
    /// The dock it drives out of, until it is clear of it: node, dock.
    leaving: Option<(usize, usize)>,
    /// Seconds to the next thing it does in the dock.
    left: f64,
    /// What it brought is in the store.
    done: bool,
    /// What the store writes down beside its crates.
    why: &'static str,
}

impl Guest {
    /// How far the loader is with the next crate, 0…1; `None`: it does not
    /// stand in a dock, or it is empty.
    pub fn crate_k(&self) -> Option<f64> {
        (self.stage == Stage::Stand && !self.done).then_some(1.0 - self.left / CRATE_S)
    }
}

impl World {
    /// Send truck `car` from one node along `lane` to the gate of another, and
    /// in there with its load.
    pub(crate) fn guest_send(
        &mut self,
        car: usize,
        (from, to): (&str, &str),
        mut lane: Vec<P2>,
        v: f64,
    ) {
        let ids = (self.region.net.index(from), self.region.net.index(to));
        let (Some(from), Some(to)) = ids else {
            self.fleet_go(car, &lane, v);
            return;
        };
        let tail = cut_end(&mut lane, GATE_STOP);
        self.fleet_go(car, &lane, v);
        self.guest_drop(car);
        self.region.net.guests.push(Guest {
            car,
            from,
            to,
            tail,
            why: "грузовик дошёл",
            ..Guest::default()
        });
    }

    /// Dock `dock` of a node is kept for a vehicle that comes there.
    pub(crate) fn guest_keep(&mut self, car: usize, node: &str, dock: &str) {
        if let Some(n) = self.region.net.index(node)
            && let Some(d) = self.region.net.nodes[n]
                .docks
                .iter_mut()
                .find(|d| d.id == dock)
        {
            d.guest = Some(car);
        }
    }

    /// Truck `car` stands in a dock with its load: the loader empties it, then
    /// it drives to another node, `to`.
    pub(crate) fn guest_stand(
        &mut self,
        car: usize,
        (node, dock): (&str, &str),
        to: &str,
        why: &'static str,
    ) {
        let net = &self.region.net;
        let (Some(from), Some(to)) = (net.index(node), net.index(to)) else {
            return;
        };
        let Some(d) = net.nodes[from].docks.iter().position(|d| d.id == dock) else {
            return;
        };
        self.guest_drop(car);
        self.region.net.nodes[from].docks[d].guest = Some(car);
        self.region.net.guests.push(Guest {
            car,
            from: to,
            to: from,
            stage: Stage::Stand,
            dock: Some(d),
            left: LEAD_S,
            why,
            ..Guest::default()
        });
    }

    /// A vehicle is no guest any more: its docks are free.
    pub(crate) fn guest_drop(&mut self, car: usize) {
        let net = &mut self.region.net;
        net.guests.retain(|g| g.car != car);
        for d in net.nodes.iter_mut().flat_map(|n| n.docks.iter_mut()) {
            if d.guest == Some(car) {
                d.guest = None;
            }
        }
    }

    pub(super) fn guests_tick(&mut self, dt: f64) {
        // A wreck comes to no dock.
        let cars = &self.region.fleet.cars;
        for d in (self.region.net.nodes.iter_mut()).flat_map(|n| n.docks.iter_mut()) {
            if d.guest.is_some_and(|i| cars[i].hidden || cars[i].wreck) {
                d.guest = None;
            }
        }
        let mut list = std::mem::take(&mut self.region.net.guests);
        list.retain_mut(|g| self.guest_step(g, dt));
        list.append(&mut self.region.net.guests);
        self.region.net.guests = list;
    }

    /// One guest for `dt` seconds; false when it is none any more.
    fn guest_step(&mut self, g: &mut Guest, dt: f64) -> bool {
        let c = &self.region.fleet.cars[g.car];
        let (hidden, wreck) = (c.hidden, c.wreck);
        if hidden {
            return false;
        }
        let alone = self.net_unseen(self.fleet_at(g.car).0, UNSEEN);
        if alone && (g.done || wreck) {
            self.squad_free_car(g.car);
            return false;
        }
        if wreck {
            return true;
        }
        if let Some((n, d)) = g.leaving
            && !self.net_car_in(g.car, n, d, 11.0)
        {
            self.region.net.nodes[n].docks[d].guest = None;
            g.leaving = None;
        }
        let left = self.fleet_left(g.car);
        match g.stage {
            Stage::Road => {
                if left.is_some_and(|l| l > ASK_DOCK) {
                    return true;
                }
                let docks = &self.region.net.nodes[g.to].docks;
                let free = self
                    .net_docks(g.to, Some(g.car))
                    .into_iter()
                    .min_by_key(|d| docks[*d].filler);
                if let Some(d) = free {
                    self.region.net.nodes[g.to].docks[d].guest = Some(g.car);
                    let tail = std::mem::take(&mut g.tail);
                    self.net_into(g.car, &tail, g.to, d);
                    g.dock = Some(d);
                    g.stage = Stage::In;
                } else if left.is_none() && alone {
                    // Nobody waits for a dock when nobody looks.
                    while self.guest_crate(g) {}
                    g.done = true;
                }
            }
            Stage::In if left.is_none() => {
                g.stage = Stage::Stand;
                g.left = LEAD_S;
            }
            Stage::In => {}
            Stage::Stand => {
                g.left -= dt;
                if g.left > 0.0 {
                    return true;
                }
                if self.guest_crate(g) {
                    g.left = CRATE_S;
                } else if !g.done {
                    g.done = true;
                    g.left = REST_S;
                } else {
                    self.guest_out(g);
                }
            }
        }
        true
    }

    /// The next crate goes off a guest's bed into the store; false when it
    /// has none.
    fn guest_crate(&mut self, g: &Guest) -> bool {
        let load = &mut self.region.fleet.cars[g.car].load;
        let Some(good) = load.iter_mut().rev().find_map(Option::take) else {
            return false;
        };
        let left = load.iter().flatten().count();
        let to = self.region.net.nodes[g.to].id.clone();
        self.squad_store(&to, &good, 1, g.why);
        let id = self.region.fleet.cars[g.car].id.clone();
        self.fact(
            "guest_crate",
            json!({"car": id, "to": to, "good": good, "left": left}),
        );
        true
    }

    /// Out of the dock and back to the other node.
    fn guest_out(&mut self, g: &mut Guest) {
        let Some(d) = g.dock.take() else { return };
        let net = &self.region.net;
        let yard = net.nodes[g.to].docks[d].out.clone();
        let ids = (net.nodes[g.to].id.clone(), net.nodes[g.from].id.clone());
        std::mem::swap(&mut g.from, &mut g.to);
        g.stage = Stage::Road;
        g.leaving = Some((g.from, d));
        let Some(route) = self.region.roads.route(&ids.0, &ids.1) else {
            return;
        };
        let mut lane = self.fleet_lane(&route);
        g.tail = cut_end(&mut lane, GATE_STOP);
        let first = length(&yard);
        let mut pts = yard;
        join(&mut pts, &lane);
        let speed = self.region.net.speed;
        self.fleet_go(g.car, &pts, speed);
        self.net_slow(g.car, first, f64::MAX);
    }
}
