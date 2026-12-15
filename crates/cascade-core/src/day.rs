//! The world of «Первый день» in the core (stage А, ADR 0030).
//!
//! Things with mass sit in places, money sits in accounts, and the body has
//! eyes. The page draws this world and sends commands. Every command carries
//! the eyes of the body that does it and the world time, and the core checks
//! reach (BODY-2), continuity (WORLD-2) and conservation before it changes
//! anything. A command is tried on a copy: a refusal changes neither the
//! world nor the journal, and the journal replays to the same world
//! (ADR 0004).
//!
//! Places are local to a frame that carries them: the still world, the floor
//! of booth Б-12 (it goes down to the hangar with the ship) and the ship. The
//! page reports where a frame is; the core checks that it moved continuously.
//! Frames only move, they do not turn: the ship turns only in flight, when
//! nothing is handled. Coordinates are those of the scene «Первый день»,
//! metres, y up (ADR 0003: 64-bit floats).
//!
//! All numbers are design placeholders for the greybox.
use std::collections::BTreeMap;

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::{Error, Result};

/// How far a hand reaches a place from the eyes, metres.
pub const REACH: f64 = 3.5;
/// The fastest the eyes move on foot or carried by a lift, the metro car or
/// the booth floor, m/s.
pub const V_FOOT: f64 = 60.0;
/// The fastest the eyes move seated in a flying ship, m/s.
pub const V_SHIP: f64 = 1500.0;
/// The fastest the booth floor moves, m/s.
pub const V_FLOOR: f64 = 10.0;
/// Slack for rounding in the continuity checks, metres.
const SLACK: f64 = 0.01;
/// The heaviest thing two hands carry, grams.
pub const HANDS_G: i64 = 40_000;
/// A new power module from the supplier, credits.
pub const MODULE_PRICE: i64 = 320;
/// What the scrapyard pays for a burnt module, credits.
pub const SCRAP_PAY: i64 = 40;
/// How long the city conveyor takes from the supplier to the port of Б-12.
pub const CONVEYOR_MS: u64 = 8_000;

/// Who holds money. Money only moves between accounts: the sum never
/// changes.
#[derive(
    Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, JsonSchema,
)]
#[serde(rename_all = "snake_case")]
pub enum Account {
    Player,
    /// The module supplier of the spaceport, behind the terminal of Б-12.
    Supplier,
    /// The scrapyard that takes burnt modules back for their metal.
    Scrapyard,
}

pub const ACCOUNTS: [Account; 3] = [Account::Player, Account::Supplier, Account::Scrapyard];

/// What carries a place.
#[derive(
    Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, JsonSchema,
)]
#[serde(rename_all = "snake_case")]
pub enum Frame {
    /// The still world.
    World,
    /// The floor of booth Б-12, with the terminal and the bench on it.
    Floor,
    /// The ship S-12.
    Ship,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    PowerModule,
    Fuse,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Condition {
    Sound,
    Burnt,
}

/// A fixed place that holds things.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Spot {
    /// The slot of the power module, behind the service hatch.
    ShipSlot,
    /// The fuse holder in the power panel inside the ship.
    ShipPanel,
    /// The spare-parts locker inside the ship.
    ShipLocker,
    /// The port of the city conveyor at the back wall of Б-12.
    BoothPort,
    /// The supplier's store, far down the conveyor shaft.
    SupplierStock,
    /// The scrapyard, past the conveyor.
    Scrapyard,
}

pub const SPOTS: [Spot; 6] = [
    Spot::ShipSlot,
    Spot::ShipPanel,
    Spot::ShipLocker,
    Spot::BoothPort,
    Spot::SupplierStock,
    Spot::Scrapyard,
];

impl Spot {
    pub fn frame(self) -> Frame {
        match self {
            Spot::ShipSlot | Spot::ShipPanel | Spot::ShipLocker => Frame::Ship,
            _ => Frame::World,
        }
    }

    /// Where the spot is in its frame.
    pub fn local(self) -> [f64; 3] {
        match self {
            Spot::ShipSlot => [-2.0, 1.9, -2.22],
            Spot::ShipPanel => [2.2, 2.1, -1.73],
            Spot::ShipLocker => [2.1, 1.99, 1.5],
            Spot::BoothPort => [27.5, -58.95, -14.2],
            Spot::SupplierStock => [-32.0, -110.0, -29.0],
            Spot::Scrapyard => [-32.0, -125.0, -29.0],
        }
    }

    /// How many things fit; `usize::MAX` for a store.
    pub fn capacity(self) -> usize {
        match self {
            Spot::SupplierStock | Spot::Scrapyard => usize::MAX,
            Spot::ShipLocker => 4,
            _ => 1,
        }
    }

    pub fn accepts(self, kind: Kind) -> bool {
        match self {
            Spot::ShipSlot => kind == Kind::PowerModule,
            Spot::ShipPanel => kind == Kind::Fuse,
            Spot::ShipLocker => kind == Kind::Fuse,
            Spot::BoothPort => kind == Kind::PowerModule,
            Spot::SupplierStock | Spot::Scrapyard => false,
        }
    }

    /// The cover that must be open to reach in.
    pub fn cover(self) -> Option<Cover> {
        match self {
            Spot::ShipSlot => Some(Cover::Hatch),
            Spot::ShipPanel => Some(Cover::PanelDoor),
            Spot::ShipLocker => Some(Cover::LockerDoor),
            _ => None,
        }
    }

    pub fn name(self) -> &'static str {
        match self {
            Spot::ShipSlot => "слот силового модуля",
            Spot::ShipPanel => "гнездо предохранителя",
            Spot::ShipLocker => "шкафчик корабля",
            Spot::BoothPort => "приёмный порт",
            Spot::SupplierStock => "склад поставщика",
            Spot::Scrapyard => "приёмка лома",
        }
    }
}

/// A hatch or a door in front of a spot.
#[derive(
    Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, JsonSchema,
)]
#[serde(rename_all = "snake_case")]
pub enum Cover {
    /// The service hatch on the port side of the ship.
    Hatch,
    /// The door of the power panel.
    PanelDoor,
    /// The door of the spare-parts locker.
    LockerDoor,
}

pub const COVERS: [Cover; 3] = [Cover::Hatch, Cover::PanelDoor, Cover::LockerDoor];

impl Cover {
    /// Every cover is on the ship.
    pub fn local(self) -> [f64; 3] {
        match self {
            Cover::Hatch => [-2.0, 1.9, -2.48],
            Cover::PanelDoor => [2.2, 2.1, -1.66],
            Cover::LockerDoor => [2.1, 2.0, 1.18],
        }
    }
}

/// The terminal of Б-12, on the booth floor.
pub const TERMINAL: [f64; 3] = [28.98, 1.27, -26.0];
/// The pilot's seat, in the ship.
pub const SEAT: [f64; 3] = [3.95, 1.87, 0.0];

pub type ThingId = u16;

/// Where a thing is. Every thing is in exactly one place.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "at", rename_all = "snake_case")]
pub enum Place {
    /// In the hands of the body.
    Hands,
    /// In a fixed spot.
    Spot { spot: Spot },
    /// On the city conveyor, to arrive at the port of Б-12.
    Conveyor { until_ms: u64 },
    /// Put down, in a frame.
    Loose { frame: Frame, local: [f64; 3] },
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
pub struct Thing {
    pub id: ThingId,
    pub kind: Kind,
    /// Design and version, as on its passport.
    pub design: String,
    pub condition: Condition,
    pub mass_g: i64,
    pub place: Place,
}

/// What the body does.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "act", rename_all = "snake_case")]
pub enum Act {
    /// Only the eyes moved.
    Look,
    /// A carrier frame is now at `at` (its origin in the world).
    Carry {
        frame: Frame,
        at: [f64; 3],
    },
    Open {
        cover: Cover,
    },
    Close {
        cover: Cover,
    },
    Take {
        thing: ThingId,
    },
    Put {
        spot: Spot,
    },
    /// Put what the hands hold down at a point in a frame.
    PutDown {
        frame: Frame,
        local: [f64; 3],
    },
    /// At the terminal: buy a new power module; the conveyor brings it.
    Order,
    /// At the port: give a burnt module to the scrapyard for its metal.
    Return,
    /// Sit down in the pilot's seat, or stand up.
    Sit {
        seated: bool,
    },
}

/// A command: what the body did, when, and where its eyes were.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
pub struct Command {
    pub t_ms: u64,
    pub eye: [f64; 3],
    #[serde(flatten)]
    pub act: Act,
}

#[derive(Clone, Debug, PartialEq, Serialize, JsonSchema)]
pub struct Day {
    pub t_ms: u64,
    pub eye: [f64; 3],
    pub seated: bool,
    pub frames: BTreeMap<Frame, [f64; 3]>,
    pub open: BTreeMap<Cover, bool>,
    pub things: Vec<Thing>,
    pub money: BTreeMap<Account, i64>,
    #[serde(skip)]
    journal: Vec<Command>,
}

fn refuse<T>(text: impl Into<String>) -> Result<T> {
    Err(Error::Refused(text.into()))
}

fn add(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

fn dist(a: [f64; 3], b: [f64; 3]) -> f64 {
    ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)).sqrt()
}

impl Default for Day {
    fn default() -> Self {
        Self::new()
    }
}

impl Day {
    /// The evening the day starts: the eyes at the bed of the hab, the ship
    /// in Б-12 with a burnt power module and a burnt fuse, a spare fuse in
    /// its locker, two new modules at the supplier.
    pub fn new() -> Self {
        let thing = |id, kind, design: &str, condition, mass_g, spot| Thing {
            id,
            kind,
            design: design.into(),
            condition,
            mass_g,
            place: Place::Spot { spot },
        };
        use Condition::*;
        use Kind::*;
        Day {
            t_ms: 0,
            eye: [43.6, 321.65, -2004.6],
            seated: false,
            frames: BTreeMap::from([
                (Frame::World, [0.0; 3]),
                (Frame::Floor, [0.0, -60.0, 0.0]),
                (Frame::Ship, [19.6, -60.0, -19.9]),
            ]),
            open: COVERS.iter().map(|&c| (c, false)).collect(),
            things: vec![
                thing(0, PowerModule, "PM-3 v1", Burnt, 38_000, Spot::ShipSlot),
                thing(1, Fuse, "FU-40", Burnt, 120, Spot::ShipPanel),
                thing(2, Fuse, "FU-40", Sound, 120, Spot::ShipLocker),
                thing(
                    3,
                    PowerModule,
                    "PM-3 v2",
                    Sound,
                    36_000,
                    Spot::SupplierStock,
                ),
                thing(
                    4,
                    PowerModule,
                    "PM-3 v2",
                    Sound,
                    36_000,
                    Spot::SupplierStock,
                ),
            ],
            money: BTreeMap::from([
                (Account::Player, 600),
                (Account::Supplier, 0),
                (Account::Scrapyard, 1_000),
            ]),
            journal: Vec::new(),
        }
    }

    pub fn journal(&self) -> &[Command] {
        &self.journal
    }

    /// The day after a journal of accepted commands.
    pub fn replay(commands: &[Command]) -> Result<Self> {
        let mut day = Day::new();
        for &c in commands {
            day.apply(c)?;
        }
        Ok(day)
    }

    /// Where a point of a frame is in the world.
    pub fn world(&self, frame: Frame, local: [f64; 3]) -> [f64; 3] {
        add(self.frames[&frame], local)
    }

    /// Where a thing is in the world now. In the hands it is at the eyes.
    pub fn position(&self, id: ThingId) -> Result<[f64; 3]> {
        let t = self.thing(id)?;
        Ok(match t.place {
            Place::Hands => self.eye,
            Place::Spot { spot } => self.world(spot.frame(), spot.local()),
            Place::Conveyor { .. } => self.world(Frame::World, Spot::BoothPort.local()),
            Place::Loose { frame, local } => self.world(frame, local),
        })
    }

    pub fn thing(&self, id: ThingId) -> Result<&Thing> {
        match self.things.iter().find(|t| t.id == id) {
            Some(t) => Ok(t),
            None => refuse(format!("нет вещи №{id}")),
        }
    }

    pub fn held(&self) -> Option<&Thing> {
        self.things.iter().find(|t| t.place == Place::Hands)
    }

    pub fn in_spot(&self, spot: Spot) -> Vec<&Thing> {
        self.things
            .iter()
            .filter(|t| t.place == Place::Spot { spot })
            .collect()
    }

    /// The ship has power: a sound module in its slot and a sound fuse in
    /// its panel.
    pub fn ready(&self) -> bool {
        let sound = |spot, kind| {
            self.in_spot(spot)
                .iter()
                .any(|t| t.kind == kind && t.condition == Condition::Sound)
        };
        sound(Spot::ShipSlot, Kind::PowerModule) && sound(Spot::ShipPanel, Kind::Fuse)
    }

    /// All the money; it never changes.
    pub fn money_total(&self) -> i64 {
        self.money.values().sum()
    }

    /// All the mass of things, grams; it never changes.
    pub fn mass_total(&self) -> i64 {
        self.things.iter().map(|t| t.mass_g).sum()
    }

    /// Move the clock on: the conveyor delivers what has arrived, if the
    /// port is free.
    pub fn advance(&mut self, to_ms: u64) {
        if to_ms <= self.t_ms {
            return;
        }
        self.t_ms = to_ms;
        let port_free = self.in_spot(Spot::BoothPort).is_empty();
        let arrived = self
            .things
            .iter()
            .filter(|t| matches!(t.place, Place::Conveyor { until_ms } if until_ms <= to_ms))
            .map(|t| t.id)
            .min();
        if let (true, Some(id)) = (port_free, arrived) {
            self.set_place(
                id,
                Place::Spot {
                    spot: Spot::BoothPort,
                },
            );
        }
    }

    /// Would the command be accepted? Changes nothing.
    pub fn check(&self, command: Command) -> Result<()> {
        self.clone().apply(command)
    }

    /// Apply a command, or refuse it and change nothing.
    pub fn apply(&mut self, command: Command) -> Result<()> {
        let mut next = self.clone();
        next.step(command)?;
        next.journal.push(command);
        *self = next;
        Ok(())
    }

    fn step(&mut self, c: Command) -> Result<()> {
        if c.eye.iter().any(|v| !v.is_finite()) {
            return refuse("нет положения глаз");
        }
        if c.t_ms < self.t_ms {
            return refuse("время команды раньше времени мира");
        }
        let dt = (c.t_ms - self.t_ms) as f64 / 1000.0;
        let v = if self.seated { V_SHIP } else { V_FOOT };
        let jump = dist(c.eye, self.eye);
        if jump > v * dt + SLACK {
            return refuse(format!(
                "WORLD-2: глаза прыгнули на {jump:.1} м за {dt:.3} с (не больше {:.1} м)",
                v * dt
            ));
        }
        self.advance(c.t_ms);
        self.eye = c.eye;
        match c.act {
            Act::Look => Ok(()),
            Act::Carry { frame, at } => self.carry(frame, at, dt),
            Act::Open { cover } => self.cover(cover, true),
            Act::Close { cover } => self.cover(cover, false),
            Act::Take { thing } => self.take(thing),
            Act::Put { spot } => self.put(spot),
            Act::PutDown { frame, local } => self.put_down(frame, local),
            Act::Order => self.order(),
            Act::Return => self.give_back(),
            Act::Sit { seated } => self.sit(seated),
        }
    }

    fn near(&self, point: [f64; 3], what: &str) -> Result<()> {
        let d = dist(self.eye, point);
        if d > REACH {
            return refuse(format!(
                "BODY-2: {what} в {d:.1} м, рука достаёт на {REACH} м"
            ));
        }
        Ok(())
    }

    fn set_place(&mut self, id: ThingId, place: Place) {
        if let Some(t) = self.things.iter_mut().find(|t| t.id == id) {
            t.place = place;
        }
    }

    fn carry(&mut self, frame: Frame, at: [f64; 3], dt: f64) -> Result<()> {
        let v = match frame {
            Frame::World => return refuse("неподвижный мир не переносят"),
            Frame::Floor => V_FLOOR,
            Frame::Ship => V_SHIP,
        };
        if at.iter().any(|x| !x.is_finite()) {
            return refuse("нет положения");
        }
        let jump = dist(at, self.frames[&frame]);
        if jump > v * dt + SLACK {
            return refuse(format!(
                "WORLD-2: {frame:?} прыгнул на {jump:.1} м за {dt:.3} с"
            ));
        }
        self.frames.insert(frame, at);
        Ok(())
    }

    fn cover(&mut self, cover: Cover, open: bool) -> Result<()> {
        self.near(self.world(Frame::Ship, cover.local()), "крышка")?;
        if self.open[&cover] == open {
            return refuse(if open {
                "уже открыто"
            } else {
                "уже закрыто"
            });
        }
        self.open.insert(cover, open);
        Ok(())
    }

    fn take(&mut self, id: ThingId) -> Result<()> {
        if self.held().is_some() {
            return refuse("руки заняты");
        }
        let t = self.thing(id)?.clone();
        match t.place {
            Place::Hands => return refuse("уже в руках"),
            Place::Conveyor { .. } => return refuse("модуль ещё едет по конвейеру"),
            Place::Spot { spot } => {
                if let Some(cover) = spot.cover()
                    && !self.open[&cover]
                {
                    return refuse(format!("{} закрыт", spot.name()));
                }
            }
            Place::Loose { .. } => {}
        }
        self.near(self.position(id)?, &t.design)?;
        if t.mass_g > HANDS_G {
            return refuse(format!(
                "{} весит {} кг: руками не поднять",
                t.design,
                t.mass_g / 1000
            ));
        }
        self.set_place(id, Place::Hands);
        Ok(())
    }

    fn put(&mut self, spot: Spot) -> Result<()> {
        let Some(t) = self.held().cloned() else {
            return refuse("руки пусты");
        };
        self.near(self.world(spot.frame(), spot.local()), spot.name())?;
        if let Some(cover) = spot.cover()
            && !self.open[&cover]
        {
            return refuse(format!("{} закрыт", spot.name()));
        }
        if !spot.accepts(t.kind) {
            return refuse(format!("{} сюда не встанет", t.design));
        }
        if self.in_spot(spot).len() >= spot.capacity() {
            return refuse(format!("{} занят", spot.name()));
        }
        self.set_place(t.id, Place::Spot { spot });
        Ok(())
    }

    fn put_down(&mut self, frame: Frame, local: [f64; 3]) -> Result<()> {
        let Some(t) = self.held().cloned() else {
            return refuse("руки пусты");
        };
        if local.iter().any(|x| !x.is_finite()) {
            return refuse("нет положения");
        }
        self.near(self.world(frame, local), "место")?;
        self.set_place(t.id, Place::Loose { frame, local });
        Ok(())
    }

    fn pay(&mut self, from: Account, to: Account, amount: i64) -> Result<()> {
        let have = self.money[&from];
        if amount < 0 || have < amount {
            return refuse("на счету не хватает кредитов");
        }
        let got = self.money[&to].checked_add(amount).ok_or(Error::Overflow)?;
        self.money.insert(from, have - amount);
        self.money.insert(to, got);
        Ok(())
    }

    fn order(&mut self) -> Result<()> {
        self.near(self.world(Frame::Floor, TERMINAL), "терминал")?;
        if self
            .things
            .iter()
            .any(|t| matches!(t.place, Place::Conveyor { .. }))
        {
            return refuse("модуль уже едет");
        }
        let Some(id) = self
            .in_spot(Spot::SupplierStock)
            .iter()
            .find(|t| t.kind == Kind::PowerModule && t.condition == Condition::Sound)
            .map(|t| t.id)
        else {
            return refuse("у поставщика нет модулей");
        };
        self.pay(Account::Player, Account::Supplier, MODULE_PRICE)?;
        self.set_place(
            id,
            Place::Conveyor {
                until_ms: self.t_ms + CONVEYOR_MS,
            },
        );
        Ok(())
    }

    fn give_back(&mut self) -> Result<()> {
        self.near(self.world(Frame::World, Spot::BoothPort.local()), "порт")?;
        let Some(t) = self.held().cloned() else {
            return refuse("руки пусты");
        };
        if t.kind != Kind::PowerModule || t.condition != Condition::Burnt {
            return refuse("в возврат берут только сгоревшие модули");
        }
        self.pay(Account::Scrapyard, Account::Player, SCRAP_PAY)?;
        self.set_place(
            t.id,
            Place::Spot {
                spot: Spot::Scrapyard,
            },
        );
        Ok(())
    }

    fn sit(&mut self, seated: bool) -> Result<()> {
        if seated == self.seated {
            return refuse(if seated {
                "уже в кресле"
            } else {
                "уже стоите"
            });
        }
        if seated {
            self.near(self.world(Frame::Ship, SEAT), "кресло пилота")?;
            if !self.ready() {
                return refuse("нет питания: корабль не готов");
            }
            if self.held().is_some() {
                return refuse("руки заняты");
            }
        }
        self.seated = seated;
        Ok(())
    }
}
