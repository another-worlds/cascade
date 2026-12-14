//! The assisted route for Day One, in metres and seconds in the city's frame.
use serde::{Deserialize, Serialize};

use crate::workshop::{Action, Id, Place, Port, Result, Workshop};

type Point = [f64; 3];

pub const YARD: Point = [19.6, -89.9, -19.9];
pub const RELAY: Point = [35100.0, 400000.0, 22000.0];
pub const PLANET_RADIUS: f64 = 6_371_000.0;
pub const PLANET: Point = [0.0, -240.0 - PLANET_RADIUS, 0.0];

const CORRIDOR: [Point; 6] = [
    YARD,
    [19.6, -85.9, -19.9],
    [19.6, -85.9, 180.0],
    [19.6, 1500.0, 180.0],
    [35100.0, 400000.0, 24000.0],
    RELAY,
];
const LEG_LIMITS: [f64; 5] = [2.0, 28.0, 180.0, 24500.0, 150.0];
const SEAT: Point = [3.55, 2.65, 0.0];
const HAND_REACH: f64 = 2.25;

#[derive(Clone, Copy, Debug, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Device {
    Bench,
    Market,
    Rack,
    Hold,
    Freight,
    Helm,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Voyage {
    pub position: Point,
    pub speed: f64,
    pub destination: Port,
    pub waiting: bool,
}

struct Transit {
    pilot_offset: Point,
    leg: usize,
    distance: f64,
    reading: Voyage,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Shipment {
    pub position: Point,
    pub fraction: f64,
}

pub struct DayOne {
    workshop: Workshop,
    head: Point,
    yard_height: f64,
    transit: Option<Transit>,
    shipment: Option<Shipment>,
    pub elapsed: f64,
}

impl Default for DayOne {
    fn default() -> Self {
        Self {
            workshop: Workshop::default(),
            head: [0.0; 3],
            yard_height: -60.0,
            transit: None,
            shipment: None,
            elapsed: 0.0,
        }
    }
}

fn distance(a: Point, b: Point) -> f64 {
    (a[0] - b[0]).hypot((a[1] - b[1]).hypot(a[2] - b[2]))
}

pub fn offset(a: Point, b: Point) -> Point {
    std::array::from_fn(|i| a[i] + b[i])
}

impl DayOne {
    pub fn workshop(&self) -> &Workshop {
        &self.workshop
    }

    pub fn voyage(&self) -> Option<Voyage> {
        self.transit.as_ref().map(|t| t.reading)
    }

    pub fn head(&self) -> Point {
        self.transit
            .as_ref()
            .map_or(self.head, |t| offset(t.reading.position, t.pilot_offset))
    }

    pub fn berth(&self) -> Point {
        match self.workshop.state().port {
            Port::Relay => RELAY,
            _ => [YARD[0], self.yard_height, YARD[2]],
        }
    }

    pub fn device(&self, device: Device) -> Point {
        let relay = self.workshop.state().port == Port::Relay;
        match device {
            Device::Bench => [27.5, -58.9, -15.2],
            Device::Market if relay => offset(RELAY, [-24.5, 1.2, -3.0]),
            Device::Market => [28.8, -58.7, -24.5],
            Device::Rack => [27.8, -58.9, -21.5],
            Device::Freight if relay => offset(RELAY, [-24.5, 1.2, 3.0]),
            Device::Freight => [27.3, -58.9, -17.5],
            Device::Hold => offset(self.berth(), [-4.1, 2.33, -1.3]),
            Device::Helm => offset(self.berth(), SEAT),
        }
    }

    pub fn observe_walker(&mut self, head: Point, yard_height: f64) {
        if self.transit.is_none() && head.iter().all(|value| value.is_finite()) {
            self.head = head;
            if yard_height.is_finite() {
                self.yard_height = yard_height.clamp(YARD[1], -60.0);
            }
        }
    }

    pub fn held(&self) -> Option<Id> {
        self.workshop
            .state()
            .items
            .iter()
            .find(|item| item.at == Place::Hands)
            .map(|item| item.id)
    }

    pub fn shipment(&self) -> Option<Shipment> {
        self.shipment
    }

    pub fn item_position(&self, id: Id) -> Option<Point> {
        use Device::*;
        use Id::*;
        let state = self.workshop.state();
        let relay = state.port == Port::Relay;
        let p = match state.get(id).at {
            Place::Bench if !relay => {
                let slot = match id {
                    Wide => -0.65,
                    Heavy => -0.30,
                    Wrong => 0.05,
                    Surge => 0.40,
                    Rotor => 0.73,
                    Quiet => -0.9,
                    Sprint => 0.95,
                    Salvage => 1.20,
                    _ => -1.15,
                };
                offset(self.device(Bench), [slot, 0.10, 0.0])
            }
            Place::Rack if !relay => offset(
                self.device(Rack),
                [if id == Pack { 0.4 } else { -0.4 }, 0.07, 0.0],
            ),
            Place::Market | Place::Counter if !relay => {
                let shelf = match id {
                    Sprint => -0.45,
                    Quiet => 0.0,
                    Seal => 0.9,
                    _ => 0.45,
                };
                offset(self.device(Market), [0.0, 0.12, shelf])
            }
            Place::Inside(Drive) if !relay => offset(self.device(Bench), [-0.10, 0.32, 0.4]),
            Place::Inside(Hull) if state.get(id).plug == "cargo" => {
                let hold = offset(
                    self.voyage().map_or(self.berth(), |v| v.position),
                    [-4.1, 1.38, -1.3],
                );
                if id == Parcel {
                    hold
                } else {
                    offset(hold, [if id == Case { 0.7 } else { 1.15 }, 0.0, 0.0])
                }
            }
            Place::Inside(Case | Pack) => {
                return self.item_position(match state.get(id).at {
                    Place::Inside(parent) => parent,
                    _ => unreachable!(),
                });
            }
            Place::Depot if relay => self
                .shipment
                .map_or(offset(self.device(Freight), [-1.0, -0.44, 1.2]), |s| {
                    s.position
                }),
            Place::Wreck if relay && state.get(Parcel).at == Place::Inside(Hull) => {
                offset(self.device(Freight), [-0.9, -0.13, -0.6])
            }
            _ => return None,
        };
        Some(p)
    }

    pub fn take(&mut self, item: Id) -> Result<()> {
        if self.held().is_some() {
            return Err("Руки заняты");
        }
        let state = self.workshop.state();
        if matches!(state.get(item).at, Place::Depot | Place::Market)
            || self
                .item_position(item)
                .is_none_or(|p| distance(self.head, p) > HAND_REACH)
        {
            return Err("Предмет недоступен рукам");
        }
        self.workshop.apply(Action::Move {
            item,
            to: Place::Hands,
            lift: false,
        })
    }

    pub fn put(&mut self, device: Device, to: Place) -> Result<()> {
        use Device::*;
        let item = self.held().ok_or("Сначала возьмите предмет")?;
        let valid = match (device, to) {
            (Bench, Place::Bench | Place::Inside(Id::Drive)) => {
                self.workshop.state().port == Port::Yard
            }
            (Rack, Place::Rack | Place::Inside(Id::Case | Id::Pack)) => {
                self.workshop.state().port == Port::Yard
            }
            (Hold, Place::Inside(Id::Hull)) => true,
            (Hold, Place::Inside(container @ (Id::Case | Id::Pack))) => {
                self.workshop.state().get(container).at == Place::Inside(Id::Hull)
            }
            _ => false,
        };
        if !valid || !self.can_reach(device) || (device == Hold && self.shipment.is_some()) {
            return Err("Подойдите к подходящему креплению");
        }
        if let Place::Inside(container @ (Id::Case | Id::Pack)) = to {
            if self
                .item_position(container)
                .is_none_or(|p| distance(self.head, p) > HAND_REACH)
            {
                return Err("Контейнер вне досягаемости");
            }
        }
        self.workshop.apply(Action::Move {
            item,
            to,
            lift: false,
        })
    }

    fn can_reach(&self, device: Device) -> bool {
        self.transit.is_none() && distance(self.head, self.device(device)) <= HAND_REACH
    }

    pub fn operate(&mut self, device: Device, action: Action) -> Result<()> {
        if !self.can_reach(device) {
            return Err("Подойдите к устройству");
        }
        match (device, action) {
            (Device::Bench, Action::Test | Action::Service | Action::Repair)
            | (Device::Market, Action::BuyAtCounter { .. }) => self.workshop.apply(action),
            _ => Err("На этом устройстве действие недоступно"),
        }
    }

    pub fn load_freight(&mut self) -> Result<()> {
        let state = self.workshop.state();
        if !self.can_reach(Device::Freight)
            || state.port != Port::Relay
            || state.get(Id::Parcel).at != Place::Depot
            || self.shipment.is_some()
        {
            return Err("Подойдите к свободному грузовому подъёмнику станции");
        }
        self.workshop.clone().apply(Action::Move {
            item: Id::Parcel,
            to: Place::Inside(Id::Hull),
            lift: true,
        })?;
        self.shipment = self.item_position(Id::Parcel).map(|position| Shipment {
            position,
            fraction: 0.0,
        });
        Ok(())
    }

    pub fn depart(&mut self) -> Result<()> {
        if self.transit.is_some()
            || distance(self.head, self.device(Device::Helm)) > 0.80
            || (self.workshop.state().port == Port::Yard && self.yard_height != YARD[1])
        {
            return Err("Подойдите к месту пилота");
        }
        let target = if self.workshop.state().port == Port::Yard {
            Port::Relay
        } else {
            Port::Yard
        };
        if self.shipment.is_some() {
            return Err("Дождитесь грузового подъёмника");
        }
        self.workshop.apply(Action::VoyageStart { target })?;
        let berth = self.berth();
        self.transit = Some(Transit {
            pilot_offset: std::array::from_fn(|i| self.head[i] - berth[i]),
            leg: 0,
            distance: 0.0,
            reading: Voyage {
                position: berth,
                speed: 0.0,
                destination: target,
                waiting: false,
            },
        });
        Ok(())
    }

    pub fn tick(&mut self, dt: f64, dock_ready: bool) {
        if !dt.is_finite() || !(0.0..=0.05).contains(&dt) {
            return;
        }
        self.elapsed += dt;
        if let Some(shipment) = self.shipment {
            let from = offset(self.device(Device::Freight), [-1.0, -0.44, 1.2]);
            let to = offset(RELAY, [-4.1, 1.38, -1.3]);
            let fraction = (shipment.fraction + dt / 11.0).min(1.0);
            if fraction < 1.0 {
                self.shipment = Some(Shipment {
                    position: std::array::from_fn(|i| from[i] + (to[i] - from[i]) * fraction),
                    fraction,
                });
            } else {
                self.workshop
                    .apply(Action::Move {
                        item: Id::Parcel,
                        to: Place::Inside(Id::Hull),
                        lift: true,
                    })
                    .expect("capacity reserved by the freight lift");
                self.shipment = None;
            }
        }
        let acceleration = self.workshop.state().metrics().acceleration_mm_s2 as f64 / 1000.0;
        let Some(transit) = self.transit.as_mut() else {
            return;
        };
        let reading = &mut transit.reading;
        let index = if reading.destination == Port::Relay {
            transit.leg
        } else {
            4 - transit.leg
        };
        let (a, b) = if reading.destination == Port::Relay {
            (CORRIDOR[index], CORRIDOR[index + 1])
        } else {
            (CORRIDOR[index + 1], CORRIDOR[index])
        };
        let length = distance(a, b);
        // The destination waits at the preceding waypoint until the dock is resident.
        reading.waiting = transit.leg == 4 && transit.distance == 0.0 && !dock_ready;
        if reading.waiting {
            return;
        }
        // Assisted drive compression affects acceleration and speed, never distance.
        let accel = if index == 3 {
            acceleration * 180.0
        } else {
            acceleration
        };
        let remaining = length - transit.distance;
        reading.speed = (reading.speed + accel * dt)
            .min((2.0 * accel * remaining).sqrt())
            .min(LEG_LIMITS[index]);
        transit.distance += (reading.speed * dt).min(remaining);
        if length - transit.distance <= 1e-8 {
            reading.position = b;
            reading.speed = 0.0;
            transit.distance = 0.0;
            if transit.leg == 4 {
                self.workshop
                    .apply(Action::VoyageEnd {
                        target: reading.destination,
                    })
                    .expect("an active voyage has a matching accepted departure");
                self.head = offset(b, transit.pilot_offset);
                self.transit = None;
            } else {
                transit.leg += 1;
            }
        } else {
            reading.position =
                std::array::from_fn(|i| a[i] + (b[i] - a[i]) * transit.distance / length);
        }
    }
}
