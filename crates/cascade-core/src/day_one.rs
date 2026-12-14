//! The assisted route for Day One, in metres and seconds in the city's frame.
use serde::{Deserialize, Serialize};

use crate::workshop::{Action, Id, Place, Port, Result, Workshop};

type Point = [f64; 3];

pub const YARD: Point = [19.6, -89.9, -19.9];
pub const RELAY: Point = [35100.0, 400000.0, 22000.0];
pub const RIDGE: Point = [204000.0, -4458.0, -110000.0];
const AMBUSH: Point = [92400.0, 61000.0, -54000.0];
const ENEMY_OFFSET: Point = [118.0, 6.0, -8.0];
const RIDGE_ASCENT: Point = [204000.0, 4200.0, -110000.0];
const RELAY_EXIT: Point = [35100.0, 400000.0, 24000.0];
const RIDGE_FROM_RELAY: [Point; 6] = [
    RELAY,
    RELAY_EXIT,
    [36000.0, 400000.0, 24000.0],
    [204000.0, 21000.0, -110000.0],
    RIDGE_ASCENT,
    RIDGE,
];
const RIDGE_RETURN: [Point; 7] = [
    RIDGE,
    RIDGE_ASCENT,
    AMBUSH,
    [19.6, 1500.0, 180.0],
    [19.6, -85.9, 180.0],
    [19.6, -85.9, -19.9],
    YARD,
];
const RIDGE_LIMITS: [f64; 5] = [150.0, 180.0, 24500.0, 2250.0, 800.0];
const RETURN_LIMITS: [f64; 6] = [800.0, 14500.0, 24500.0, 180.0, 28.0, 2.0];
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
    Suit,
    Outpost,
    StationRig,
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
    origin: Port,
    leg: usize,
    distance: f64,
    reading: Voyage,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Shipment {
    pub position: Point,
    pub fraction: f64,
}

#[derive(Debug, Serialize)]
pub struct Encounter {
    pub enemy: Point,
    pub integrity: i64,
    pub player_integrity: i64,
    pub sentry: bool,
    pub disabled: bool,
    pub blackout: bool,
    pub drone: Option<Point>,
    pub drone_loaded: bool,
    pub last_flash: Option<Point>,
}

pub struct DayOne {
    workshop: Workshop,
    head: Point,
    yard_height: f64,
    transit: Option<Transit>,
    shipment: Option<Shipment>,
    pub elapsed: f64,
    last_player_shot: f64,
    last_enemy_shot: f64,
    blackout_since: Option<f64>,
    drone_since: Option<f64>,
    flash: Option<(Point, f64)>,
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
            last_player_shot: -10.0,
            last_enemy_shot: -10.0,
            blackout_since: None,
            drone_since: None,
            flash: None,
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
            Port::Ridge => RIDGE,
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
            Device::Suit => self.head(),
            Device::Outpost => offset(RIDGE, [-23.0, 1.35, 0.0]),
            Device::StationRig => offset(RELAY, [-27.2, 1.20, -5.2]),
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
            Place::Bench if state.port == Port::Yard => {
                let slot = match id {
                    Wide => -0.65,
                    Heavy => -0.30,
                    Wrong => 0.05,
                    Surge => 0.40,
                    Rotor => 0.73,
                    Quiet => -0.9,
                    Sprint => 0.95,
                    Salvage => 1.20,
                    InterceptorRotor => 1.48,
                    Emitter => 0.44,
                    _ => -1.15,
                };
                offset(self.device(Bench), [slot, 0.10, 0.0])
            }
            Place::Rack if state.port == Port::Yard => offset(
                self.device(Rack),
                [if id == Pack { 0.4 } else { -0.4 }, 0.07, 0.0],
            ),
            Place::Market | Place::Counter if state.port == Port::Yard => {
                let shelf = match id {
                    Sprint => -0.45,
                    Quiet => 0.0,
                    Seal => 0.9,
                    Emitter => 0.68,
                    _ => 0.45,
                };
                offset(self.device(Market), [0.0, 0.12, shelf])
            }
            Place::Inside(Drive) if state.port == Port::Yard => {
                offset(self.device(Bench), [-0.10, 0.32, 0.4])
            }
            Place::Inside(Hull) if state.get(id).plug == "cargo" || id == InterceptorRotor => {
                let hold = offset(
                    self.voyage().map_or(self.berth(), |v| v.position),
                    [-4.1, 1.38, -1.3],
                );
                if id == Parcel {
                    hold
                } else {
                    offset(
                        hold,
                        [
                            match id {
                                Case => 0.7,
                                Pack => 1.15,
                                _ => 1.75,
                            },
                            0.0,
                            0.0,
                        ],
                    )
                }
            }
            Place::Inside(Id::Suit) if id == Pack => self.head,
            Place::Inside(EnemyPack) if state.port == Port::Ridge && state.disabled(Sentry) => {
                offset(self.device(Outpost), [-0.3, -0.46, 0.2])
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
        if self.held().is_some() || self.blackout_since.is_some() {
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
            (Bench, Place::Bench | Place::Inside(Id::Drive | Id::Carbine)) => {
                self.workshop.state().port == Port::Yard
            }
            (Rack, Place::Rack | Place::Inside(Id::Case | Id::Pack)) => {
                self.workshop.state().port == Port::Yard
            }
            (Hold, Place::Inside(Id::Hull)) => true,
            (Suit, Place::Inside(Id::Suit)) => item == Id::Pack,
            (Outpost, Place::Inside(Id::Pack)) => {
                self.workshop.state().get(Id::Pack).at == Place::Inside(Id::Suit)
            }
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
        self.transit.is_none()
            && self.blackout_since.is_none()
            && distance(self.head, self.device(device)) <= HAND_REACH
    }

    pub fn operate(&mut self, device: Device, action: Action) -> Result<()> {
        if !self.can_reach(device) {
            return Err("Подойдите к устройству");
        }
        match (device, action) {
            (Device::Bench, Action::Test | Action::Service | Action::Repair)
            | (Device::Market, Action::BuyAtCounter { .. })
            | (Device::StationRig, Action::StationTest) => self.workshop.apply(action),
            (
                Device::Bench,
                Action::TuneRotor { .. } | Action::ToggleDuct | Action::RepairRotor { .. },
            ) => {
                if self.workshop.state().port != Port::Yard {
                    return Err("Верстак Б-12 доступен только в ангаре");
                }
                self.workshop.apply(action)
            }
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
        let target = match self.workshop.state().port {
            Port::Yard => Port::Relay,
            Port::Ridge | Port::Relay => Port::Yard,
        };
        self.depart_to(target)
    }

    pub fn depart_to(&mut self, target: Port) -> Result<()> {
        if self.transit.is_some()
            || distance(self.head, self.device(Device::Helm)) > 0.80
            || (self.workshop.state().port == Port::Yard && self.yard_height != YARD[1])
        {
            return Err("Подойдите к месту пилота");
        }
        let origin = self.workshop.state().port;
        if !matches!(
            (origin, target),
            (Port::Yard, Port::Relay)
                | (Port::Relay, Port::Yard | Port::Ridge)
                | (Port::Ridge, Port::Yard)
        ) {
            return Err("Маршрут недоступен");
        }
        if target == Port::Ridge && self.workshop.state().weapon_range(Id::Suit) == 0 {
            return Err("Установите излучатель импульсника в Б-12");
        }
        if self.shipment.is_some() {
            return Err("Дождитесь грузового подъёмника");
        }
        self.workshop.apply(Action::VoyageStart { target })?;
        let berth = self.berth();
        self.transit = Some(Transit {
            pilot_offset: std::array::from_fn(|i| self.head[i] - berth[i]),
            origin,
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

    fn engagement(&self) -> Option<(Id, Id, Point)> {
        if self
            .transit
            .as_ref()
            .is_some_and(|t| t.origin == Port::Ridge && t.leg == 2 && t.distance == 0.0)
        {
            Some((Id::Hull, Id::Interceptor, offset(AMBUSH, ENEMY_OFFSET)))
        } else if self.workshop.state().port == Port::Ridge && self.transit.is_none() {
            Some((Id::Suit, Id::Sentry, offset(RIDGE, [-23.0, 1.45, 0.0])))
        } else {
            None
        }
    }

    pub fn encounter(&self) -> Option<Encounter> {
        let (player, actor, enemy) = self.engagement()?;
        let state = self.workshop.state();
        let drone_fraction = self
            .drone_since
            .map(|start| ((self.elapsed - start) / 8.0).clamp(0.0, 1.0));
        Some(Encounter {
            enemy,
            integrity: state.integrity(actor),
            player_integrity: state.integrity(player),
            sentry: actor == Id::Sentry,
            disabled: state.disabled(actor),
            blackout: self.blackout_since.is_some(),
            drone: drone_fraction.map(|f| {
                let origin = offset(AMBUSH, [6.0, 2.0, 0.0]);
                let distance = if f < 0.5 { f * 2.0 } else { (1.0 - f) * 2.0 };
                std::array::from_fn(|i| origin[i] + (enemy[i] - origin[i]) * distance)
            }),
            drone_loaded: drone_fraction.is_some_and(|f| f >= 0.5),
            last_flash: self
                .flash
                .filter(|(_, time)| self.elapsed - time < 0.15)
                .map(|(point, _)| point),
        })
    }

    pub fn fire(&mut self, direction: Point) -> Result<()> {
        let (actor, target, enemy) = self.engagement().ok_or("Нет контакта")?;
        if self.elapsed - self.last_player_shot < 0.42 || self.blackout_since.is_some() {
            return Err("Излучатель ещё не готов");
        }
        let origin = self.head();
        let norm = distance(direction, [0.0; 3]);
        if !norm.is_finite() || norm < 0.01 {
            return Err("Нет направления");
        }
        let delta: Point = std::array::from_fn(|i| enemy[i] - origin[i]);
        let range = distance(origin, enemy);
        let dot: f64 = direction.iter().zip(delta).map(|(a, b)| a * b).sum();
        // A shot is a pulse from the player's weapon even if it misses its target.
        let hit = range > 0.01
            && range <= self.workshop.state().weapon_range(actor) as f64
            && dot / (norm * range) > (if actor == Id::Suit { 0.998 } else { 0.999 });
        self.workshop.apply(Action::Fire {
            actor,
            target: hit.then_some(target),
        })?;
        self.last_player_shot = self.elapsed;
        self.flash = Some((
            if hit {
                enemy
            } else {
                offset(origin, direction.map(|v| v / norm * 24.0))
            },
            self.elapsed,
        ));
        Ok(())
    }

    pub fn recover_rotor(&mut self) -> Result<()> {
        let encounter = self.encounter().ok_or("Поблизости нет перехватчика")?;
        if encounter.sentry
            || !encounter.disabled
            || encounter.blackout
            || self.drone_since.is_some()
            || self.workshop.state().get(Id::InterceptorRotor).at == Place::Inside(Id::Hull)
        {
            return Err("Остановите перехватчик и дождитесь манипулятора");
        }
        self.workshop.clone().apply(Action::RecoverRotor)?;
        self.drone_since = Some(self.elapsed);
        Ok(())
    }

    fn tick_encounter(&mut self) {
        let Some((player, enemy, position)) = self.engagement() else {
            return;
        };
        if self
            .drone_since
            .is_some_and(|start| self.elapsed - start >= 8.0)
        {
            self.workshop
                .apply(Action::RecoverRotor)
                .expect("the cradle is reserved while recovering");
            self.drone_since = None;
        }
        if let Some(since) = self.blackout_since {
            if self.elapsed - since >= 2.5 {
                self.workshop
                    .apply(Action::RecoverConsciousness { actor: player })
                    .expect("pilot recovery follows disablement");
                self.blackout_since = None;
                self.last_enemy_shot = self.elapsed;
            }
            return;
        }
        if distance(self.head(), position) > self.workshop.state().weapon_range(enemy) as f64
            || self.elapsed - self.last_enemy_shot < 2.5
            || self.workshop.state().disabled(enemy)
        {
            return;
        }
        self.last_enemy_shot = self.elapsed;
        if self
            .workshop
            .apply(Action::Fire {
                actor: enemy,
                target: Some(player),
            })
            .is_ok()
            && self.workshop.state().disabled(player)
        {
            self.blackout_since = Some(self.elapsed);
        }
    }

    pub fn tick(&mut self, dt: f64, dock_ready: bool) {
        if !dt.is_finite() || !(0.0..=0.05).contains(&dt) {
            return;
        }
        self.elapsed += dt;
        self.tick_encounter();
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
        let (route, limits, reverse): (&[Point], &[f64], bool) =
            match (transit.origin, reading.destination) {
                (Port::Relay, Port::Ridge) => (&RIDGE_FROM_RELAY, &RIDGE_LIMITS, false),
                (Port::Ridge, Port::Yard) => (&RIDGE_RETURN, &RETURN_LIMITS, false),
                (Port::Relay, Port::Yard) => (&CORRIDOR, &LEG_LIMITS, true),
                _ => (&CORRIDOR, &LEG_LIMITS, false),
            };
        let last = route.len() - 2;
        let index = if reverse {
            last - transit.leg
        } else {
            transit.leg
        };
        let (a, b) = if reverse {
            (route[index + 1], route[index])
        } else {
            (route[index], route[index + 1])
        };
        let length = distance(a, b);
        // Ambush and loading signals are physical stops. The next leg starts at the same point.
        let ambush = transit.origin == Port::Ridge
            && transit.leg == 2
            && transit.distance == 0.0
            && self.workshop.state().get(Id::InterceptorRotor).at != Place::Inside(Id::Hull);
        reading.waiting = ambush || (transit.leg == last && transit.distance == 0.0 && !dock_ready);
        if reading.waiting {
            return;
        }
        let limit = limits[index];
        let accel = if limit > 2000.0 {
            acceleration * 180.0
        } else {
            acceleration
        };
        let remaining = length - transit.distance;
        reading.speed = (reading.speed + accel * dt)
            .min((2.0 * accel * remaining).sqrt())
            .min(limit);
        transit.distance += (reading.speed * dt).min(remaining);
        if length - transit.distance <= 1e-8 {
            reading.position = b;
            reading.speed = 0.0;
            transit.distance = 0.0;
            if transit.leg == last {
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
