//! The world of «Первый день» in the core (stage А, ADR 0030).
//!
//! Things with mass sit in places, money sits in accounts, and bodies have
//! eyes: the player's and the mechanic's of Б-16. The page draws this world
//! and sends commands. Every command names the body that does it, its eyes
//! and the world time, and the core checks reach (BODY-2), continuity
//! (WORLD-2) and conservation before it changes anything. A command is tried
//! on a copy: a refusal changes neither the world nor the journal, and the
//! journal replays to the same world (ADR 0004).
//!
//! Places are local to a frame that carries them: the still world, the floor
//! of booth Б-12 (it goes down to the hangar with the ship S-12), S-12, and
//! «Стриж», the ship of Hangar Т-3 that the day flies (ADR 0042). The page
//! reports where a frame is; the core checks that it moved continuously.
//! Frames only move, they do not turn: «Стриж» turns only in flight, when
//! nothing is handled, and rests nose to +z wherever it lands. Coordinates are those of the scene «Первый день»,
//! metres, y up (ADR 0003: 64-bit floats).
//!
//! All numbers are design placeholders for the greybox.
use std::collections::BTreeMap;
use std::sync::Arc;

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::service;
use crate::{Error, Result};

/// How far a hand reaches a place from the eyes, metres.
pub const REACH: f64 = 3.5;
/// The fastest the eyes move on foot or carried by a lift, the metro car or
/// the booth floor, m/s.
pub const V_FOOT: f64 = 60.0;
/// The fastest the eyes move seated in a flying ship, m/s: with the quantum drive
/// spooled, between the city and station ST-400 (ADR 0031).
pub const V_SHIP: f64 = 25_000.0;
/// The fastest the booth floor moves, m/s.
pub const V_FLOOR: f64 = 10.0;
/// Slack for rounding in the continuity checks, metres.
const SLACK: f64 = 0.01;
/// The heaviest thing two hands carry, grams.
pub const HANDS_G: i64 = 40_000;
/// A new power module from the supplier, credits.
pub const MODULE_PRICE: i64 = 320;
/// A new module СМ-4 for «Стриж» from the supplier, up the freight lift of Т-3, credits.
pub const HALL_MODULE_PRICE: i64 = 320;
/// What the scrapyard pays for a burnt module, credits.
pub const SCRAP_PAY: i64 = 40;
/// The mechanic of Б-16 for the whole job: his work and a new module.
pub const MECHANIC_PRICE: i64 = 450;
/// The workshop's fee for the scrap in the empty booth Б-15, credits.
pub const PERMIT_FEE: i64 = 20;
/// A crate of spare parts for station ST-400 at the spaceport's parts shop.
pub const CRATE_PRICE: i64 = 60;
/// What station ST-400 pays when the crate is delivered to its cargo desk.
pub const DELIVERY_PAY: i64 = 140;
/// How long the city conveyor takes from the supplier to the port of Б-12.
pub const CONVEYOR_MS: u64 = 8_000;

/// Who acts: every change is done by a body (BODY-2).
#[derive(
    Clone,
    Copy,
    Debug,
    Default,
    PartialEq,
    Eq,
    PartialOrd,
    Ord,
    Hash,
    Serialize,
    Deserialize,
    JsonSchema,
)]
#[serde(rename_all = "snake_case")]
pub enum Who {
    #[default]
    Player,
    /// The mechanic of booth Б-16, when the player hires him.
    Mechanic,
}

pub const BODIES: [Who; 2] = [Who::Player, Who::Mechanic];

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
    /// The mechanic of Б-16.
    Mechanic,
    /// The repair workshop of the spaceport: its fees.
    Workshop,
    /// The parts shop of the spaceport, on the repair floor.
    Market,
    /// Station ST-400, which pays for what is delivered to it.
    Station,
}

pub const ACCOUNTS: [Account; 7] = [
    Account::Player,
    Account::Supplier,
    Account::Scrapyard,
    Account::Mechanic,
    Account::Workshop,
    Account::Market,
    Account::Station,
];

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
    /// The ship S-12, in booth Б-12.
    Ship,
    /// The ship «Стриж» СТ-20 that the day flies: in Hangar Т-3 at the start, its origin at the
    /// hall's (`service::ANCHOR`). It rests with its nose to +z, so its axes are the world's at rest
    /// in the hall and on the pad of ST-400 (ADR 0042).
    Strizh,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    PowerModule,
    Fuse,
    /// A crate of goods.
    Crate,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Condition {
    Sound,
    /// Works, but near the end of its life: the module from the scrap.
    Worn,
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
    /// The bench of Б-12, on the booth floor: a module is opened here.
    Bench,
    /// The scrap on the floor of the empty booth Б-15, behind its locked door.
    ScrapBooth,
    /// The counter of the parts shop in the corridor of the repair floor.
    MarketCounter,
    /// The hold of «Стриж», at the top of its ramp.
    ShipHold,
    /// The cargo desk in the hub of station ST-400, 405 km up.
    StationDesk,
}

pub const SPOTS: [Spot; 11] = [
    Spot::ShipSlot,
    Spot::ShipPanel,
    Spot::ShipLocker,
    Spot::BoothPort,
    Spot::SupplierStock,
    Spot::Scrapyard,
    Spot::Bench,
    Spot::ScrapBooth,
    Spot::MarketCounter,
    Spot::ShipHold,
    Spot::StationDesk,
];

impl Spot {
    pub fn frame(self) -> Frame {
        match self {
            Spot::ShipSlot | Spot::ShipPanel | Spot::ShipLocker => Frame::Ship,
            Spot::ShipHold => Frame::Strizh,
            Spot::Bench => Frame::Floor,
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
            Spot::Bench => [10.75, 1.15, -24.5],
            Spot::ScrapBooth => [19.5, -59.6, -38.3],
            Spot::MarketCounter => [51.5, -58.85, -27.35],
            Spot::ShipHold => [0.0, 2.1, -6.9],
            Spot::StationDesk => [2971.0, 405_002.15, 22_008.7],
        }
    }

    /// How many things fit; `usize::MAX` for a store.
    pub fn capacity(self) -> usize {
        match self {
            Spot::SupplierStock | Spot::Scrapyard => usize::MAX,
            Spot::ShipLocker | Spot::ScrapBooth | Spot::MarketCounter | Spot::StationDesk => 4,
            Spot::ShipHold => 2,
            _ => 1,
        }
    }

    pub fn accepts(self, kind: Kind) -> bool {
        match self {
            Spot::ShipSlot | Spot::BoothPort | Spot::Bench | Spot::ScrapBooth => {
                kind == Kind::PowerModule
            }
            Spot::ShipPanel | Spot::ShipLocker => kind == Kind::Fuse,
            Spot::MarketCounter | Spot::ShipHold | Spot::StationDesk => kind == Kind::Crate,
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
            Spot::Bench => "верстак",
            Spot::ScrapBooth => "лом в боксе Б-15",
            Spot::MarketCounter => "прилавок",
            Spot::ShipHold => "грузовой отсек",
            Spot::StationDesk => "приёмка грузов ST-400",
        }
    }
}

/// A hatch or a door in front of a spot. Every cover is on the ship.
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
/// The pilot's seat of «Стриж», in its frame.
pub const SEAT: [f64; 3] = [0.0, 2.4, 4.9];
/// The door of the empty booth Б-15, in the still world.
pub const SCRAP_DOOR: [f64; 3] = [29.95, -58.85, -31.05];

pub type ThingId = u16;

/// Where a thing is. Every thing is in exactly one place.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "at", rename_all = "snake_case")]
pub enum Place {
    /// In the hands of a body.
    Hands { who: Who },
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

/// What a body does.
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
    /// At the terminal: hire the mechanic of Б-16. He pays the supplier for
    /// a new module, which comes by the conveyor; then he does the job.
    Hire,
    /// At the door of Б-15: pay the workshop's fee for its scrap.
    Permit,
    /// At the door of Б-15: break its lock. The workshop's guard records it.
    Hack,
    /// At a counter: pay for a thing on it and take it into the hands.
    Buy {
        thing: ThingId,
    },
    /// At the cargo desk of ST-400: hand over the crate the station ordered.
    Deliver,
    /// Put the visor on, or take it off: it carries the lens line, the task,
    /// the label by gaze and the messages (BODY-3).
    Wear {
        visor: bool,
    },
    /// Raise the wrist device to the eyes, or lower it: it carries the apps
    /// and the star map (BODY-3).
    Wrist {
        up: bool,
    },
    /// A debug teleport, only for development (ADR 0038): the player's eyes go
    /// to `eye` at once, past the WORLD-2 check of continuous movement. Not in
    /// the seat. The day counts it in `warps`, so a real route can show none.
    Warp,
    /// An act in Hangar Т-3, the hall of «Стриж» (ADR 0027): the same body, the
    /// same journal and the same clock as the rest of the day. The eyes pass
    /// the day's WORLD-2 check and then the hall's own checks in its frame.
    Hall {
        op: service::Act,
    },
}

/// A command: what a body did, when, and where its eyes were.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
pub struct Command {
    pub t_ms: u64,
    /// The body that acts; the player if not given.
    #[serde(default)]
    pub by: Who,
    pub eye: [f64; 3],
    #[serde(flatten)]
    pub act: Act,
}

#[derive(Clone, Debug, PartialEq, Serialize, JsonSchema)]
pub struct Day {
    pub t_ms: u64,
    /// The eyes of each body, and when that body last acted.
    pub eyes: BTreeMap<Who, [f64; 3]>,
    pub seen: BTreeMap<Who, u64>,
    pub seated: bool,
    /// The lock of the empty booth Б-15, and whether it was broken.
    pub locked: bool,
    pub hacked: bool,
    /// The mechanic is hired and has not finished.
    pub hired: bool,
    /// The devices on the body that carry every interface (BODY-3): the
    /// visor before the eyes, and the wrist device raised to them.
    pub visor: bool,
    pub wrist_up: bool,
    /// Debug teleports in this day (`Act::Warp`): 0 in a real play of the day.
    pub warps: u32,
    pub frames: BTreeMap<Frame, [f64; 3]>,
    pub open: BTreeMap<Cover, bool>,
    pub things: Vec<Thing>,
    pub money: BTreeMap<Account, i64>,
    /// Hangar Т-3 with «Стриж» in it: one core with the day (ADR 0027 in ADR 0030).
    pub hall: service::Hall,
    /// Shared, not copied: every command is tried on a copy of the day, and a
    /// copied journal made a long day cost the square of its length.
    #[serde(skip)]
    journal: Arc<Vec<Command>>,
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
    /// The evening the day starts: the player's eyes at the bed of the hab,
    /// the mechanic at his booth Б-16, S-12 in Б-12 with a burnt power module
    /// and a burnt fuse (it stays so: the day flies «Стриж»), a spare fuse in
    /// its locker, two new modules at the supplier, a worn module in the scrap
    /// of Б-15, and «Стриж» in Hangar Т-3 with a dead module (`service`).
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
            eyes: BTreeMap::from([
                (Who::Player, [43.6, 321.65, -2004.6]),
                (Who::Mechanic, [0.0, -58.35, -38.5]),
            ]),
            seen: BODIES.iter().map(|&w| (w, 0)).collect(),
            seated: false,
            locked: true,
            hacked: false,
            hired: false,
            visor: false,
            wrist_up: false,
            warps: 0,
            frames: BTreeMap::from([
                (Frame::World, [0.0; 3]),
                (Frame::Floor, [0.0, -60.0, 0.0]),
                (Frame::Ship, [19.6, -60.0, -19.9]),
                (Frame::Strizh, service::ANCHOR),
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
                thing(5, PowerModule, "PM-3 v1", Worn, 38_000, Spot::ScrapBooth),
                thing(
                    6,
                    Crate,
                    "Ящик запчастей ST-400",
                    Sound,
                    18_000,
                    Spot::MarketCounter,
                ),
            ],
            money: BTreeMap::from([
                (Account::Player, 600),
                (Account::Supplier, 0),
                (Account::Scrapyard, 1_000),
                (Account::Mechanic, 0),
                (Account::Workshop, 0),
                (Account::Market, 0),
                (Account::Station, 500),
            ]),
            hall: service::Hall::new(),
            journal: Arc::default(),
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

    /// The player's eyes.
    pub fn eye(&self) -> [f64; 3] {
        self.eyes[&Who::Player]
    }

    /// Where a point of a frame is in the world.
    pub fn world(&self, frame: Frame, local: [f64; 3]) -> [f64; 3] {
        add(self.frames[&frame], local)
    }

    /// Where a thing is in the world now. In the hands it is at the eyes.
    pub fn position(&self, id: ThingId) -> Result<[f64; 3]> {
        let t = self.thing(id)?;
        Ok(match t.place {
            Place::Hands { who } => self.eyes[&who],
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

    /// What a body holds.
    pub fn held(&self, who: Who) -> Option<&Thing> {
        self.things.iter().find(|t| t.place == Place::Hands { who })
    }

    pub fn in_spot(&self, spot: Spot) -> Vec<&Thing> {
        self.things
            .iter()
            .filter(|t| t.place == Place::Spot { spot })
            .collect()
    }

    /// The ship has power: a working module in its slot and a sound fuse in
    /// its panel.
    pub fn ready(&self) -> bool {
        let module = self
            .in_spot(Spot::ShipSlot)
            .iter()
            .any(|t| t.kind == Kind::PowerModule && t.condition != Condition::Burnt);
        let fuse = self
            .in_spot(Spot::ShipPanel)
            .iter()
            .any(|t| t.kind == Kind::Fuse && t.condition == Condition::Sound);
        module && fuse
    }

    /// All the money; it never changes.
    pub fn money_total(&self) -> i64 {
        self.money.values().sum()
    }

    /// All the mass of things, grams, Hangar Т-3 with «Стриж» included; it never changes.
    pub fn mass_total(&self) -> i64 {
        self.things.iter().map(|t| t.mass_g).sum::<i64>() + self.hall.total_g()
    }

    /// Move the clock on: the conveyor delivers what has arrived, if the
    /// port is free.
    pub fn advance(&mut self, to_ms: u64) {
        if to_ms <= self.t_ms {
            return;
        }
        self.t_ms = to_ms;
        // the hall keeps the day's clock: capacitor banks bleed down as the day goes
        self.hall.advance(to_ms);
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
        *self = next;
        Arc::make_mut(&mut self.journal).push(command);
        Ok(())
    }

    fn step(&mut self, c: Command) -> Result<()> {
        if c.eye.iter().any(|v| !v.is_finite()) {
            return refuse("нет положения глаз");
        }
        if c.t_ms < self.t_ms {
            return refuse("время команды раньше времени мира");
        }
        // each body moves on its own: the jump is measured since it last acted
        let dt = (c.t_ms - self.seen[&c.by]) as f64 / 1000.0;
        let v = if c.by == Who::Player && self.seated {
            V_SHIP
        } else {
            V_FOOT
        };
        let jump = dist(c.eye, self.eyes[&c.by]);
        // the one way past WORLD-2: a debug teleport, counted in `warps` (ADR 0038)
        if jump > v * dt + SLACK && c.act != Act::Warp {
            return refuse(format!(
                "WORLD-2: глаза прыгнули на {jump:.1} м за {dt:.3} с (не больше {:.1} м)",
                v * dt
            ));
        }
        let since = (c.t_ms - self.t_ms) as f64 / 1000.0;
        self.advance(c.t_ms);
        self.eyes.insert(c.by, c.eye);
        self.seen.insert(c.by, c.t_ms);
        let player = || {
            if c.by == Who::Player {
                Ok(())
            } else {
                refuse("это делает только игрок")
            }
        };
        self.act(c, since, player)?;
        // the mechanic's job ends when the ship works and his hands are free
        if self.hired && self.ready() && self.held(Who::Mechanic).is_none() {
            self.hired = false;
        }
        Ok(())
    }

    fn act(&mut self, c: Command, since: f64, player: impl Fn() -> Result<()>) -> Result<()> {
        match c.act {
            Act::Look => Ok(()),
            Act::Carry { frame, at } => self.carry(frame, at, since),
            Act::Open { cover } => self.cover(c.by, cover, true),
            Act::Close { cover } => self.cover(c.by, cover, false),
            Act::Take { thing } => self.take(c.by, thing),
            Act::Put { spot } => self.put(c.by, spot),
            Act::PutDown { frame, local } => self.put_down(c.by, frame, local),
            Act::Order => player().and_then(|_| self.order(Account::Player, MODULE_PRICE)),
            Act::Return => player().and_then(|_| self.give_back()),
            Act::Sit { seated } => player().and_then(|_| self.sit(seated)),
            Act::Hire => player().and_then(|_| self.hire()),
            Act::Permit => player().and_then(|_| self.unlock(true)),
            Act::Hack => player().and_then(|_| self.unlock(false)),
            Act::Buy { thing } => player().and_then(|_| self.buy(thing)),
            Act::Deliver => player().and_then(|_| self.deliver()),
            Act::Wear { visor } => player().map(|_| self.visor = visor),
            Act::Wrist { up } => player().and_then(|_| {
                if up && !self.visor {
                    return refuse("браслет проецирует на визор: сначала наденьте визор");
                }
                self.wrist_up = up;
                Ok(())
            }),
            Act::Warp => player().and_then(|_| {
                if self.seated {
                    return refuse(
                        "отладочный телепорт — только пешком: сначала встаньте из кресла",
                    );
                }
                self.warps += 1;
                Ok(())
            }),
            Act::Hall { op } => {
                // the player, or the mechanic the player called to Т-3 (ADR 0046); the hall checks who may act
                let by = match c.by {
                    Who::Player => service::Body::Player,
                    Who::Mechanic => service::Body::Mechanic,
                };
                let a = service::ANCHOR;
                let eye = [c.eye[0] - a[0], c.eye[1] - a[1], c.eye[2] - a[2]];
                self.hall
                    .apply(service::Command {
                        at_ms: c.t_ms,
                        eye,
                        act: op,
                        by,
                    })
                    .map_err(Error::Refused)?;
                // the money of the hall's acts moves in the day, on the same copy (ADR 0043, 0046): an order to
                // the supplier is paid by whoever orders, the mechanic by the player
                if op == service::Act::Order {
                    let payer = if c.by == Who::Mechanic {
                        Account::Mechanic
                    } else {
                        Account::Player
                    };
                    self.pay(payer, Account::Supplier, HALL_MODULE_PRICE)?;
                }
                if op == service::Act::Hire {
                    self.pay(Account::Player, Account::Mechanic, MECHANIC_PRICE)?;
                }
                Ok(())
            }
        }
    }

    fn near(&self, who: Who, point: [f64; 3], what: &str) -> Result<()> {
        let d = dist(self.eyes[&who], point);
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
            Frame::Ship | Frame::Strizh => V_SHIP,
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

    fn cover(&mut self, who: Who, cover: Cover, open: bool) -> Result<()> {
        self.near(who, self.world(Frame::Ship, cover.local()), "крышка")?;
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

    fn take(&mut self, who: Who, id: ThingId) -> Result<()> {
        if self.held(who).is_some() {
            return refuse("руки заняты");
        }
        let t = self.thing(id)?.clone();
        match t.place {
            Place::Hands { .. } => return refuse("уже в руках"),
            Place::Conveyor { .. } => return refuse("модуль ещё едет по конвейеру"),
            Place::Spot { spot } => {
                if let Some(cover) = spot.cover()
                    && !self.open[&cover]
                {
                    return refuse(format!("{} закрыт", spot.name()));
                }
                if spot == Spot::ScrapBooth && self.locked {
                    return refuse("бокс Б-15 заперт");
                }
                if spot == Spot::MarketCounter {
                    return refuse("это товар: сначала купить");
                }
                if spot == Spot::StationDesk {
                    return refuse("груз сдан станции");
                }
            }
            Place::Loose { .. } => {}
        }
        self.near(who, self.position(id)?, &t.design)?;
        if t.mass_g > HANDS_G {
            return refuse(format!(
                "{} весит {} кг: руками не поднять",
                t.design,
                t.mass_g / 1000
            ));
        }
        self.set_place(id, Place::Hands { who });
        Ok(())
    }

    fn put(&mut self, who: Who, spot: Spot) -> Result<()> {
        let Some(t) = self.held(who).cloned() else {
            return refuse("руки пусты");
        };
        self.near(who, self.world(spot.frame(), spot.local()), spot.name())?;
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

    fn put_down(&mut self, who: Who, frame: Frame, local: [f64; 3]) -> Result<()> {
        let Some(t) = self.held(who).cloned() else {
            return refuse("руки пусты");
        };
        if local.iter().any(|x| !x.is_finite()) {
            return refuse("нет положения");
        }
        self.near(who, self.world(frame, local), "место")?;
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

    /// Buy a new module from the supplier; the conveyor brings it to the port.
    fn order(&mut self, payer: Account, price: i64) -> Result<()> {
        self.near(Who::Player, self.world(Frame::Floor, TERMINAL), "терминал")?;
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
        self.pay(payer, Account::Supplier, price)?;
        self.set_place(
            id,
            Place::Conveyor {
                until_ms: self.t_ms + CONVEYOR_MS,
            },
        );
        Ok(())
    }

    /// The player pays the mechanic; the mechanic pays the supplier for the
    /// module he will fit. The rest is his work.
    fn hire(&mut self) -> Result<()> {
        if self.hired {
            return refuse("механик уже нанят");
        }
        if self.ready() {
            return refuse("корабль уже исправен");
        }
        self.pay(Account::Player, Account::Mechanic, MECHANIC_PRICE)?;
        self.order(Account::Mechanic, MODULE_PRICE)?;
        self.hired = true;
        Ok(())
    }

    fn unlock(&mut self, permit: bool) -> Result<()> {
        self.near(Who::Player, SCRAP_DOOR, "дверь бокса Б-15")?;
        if !self.locked {
            return refuse("бокс Б-15 уже открыт");
        }
        if permit {
            self.pay(Account::Player, Account::Workshop, PERMIT_FEE)?;
        } else {
            self.hacked = true;
        }
        self.locked = false;
        Ok(())
    }

    /// Pay for a thing on the counter and take it.
    fn buy(&mut self, id: ThingId) -> Result<()> {
        let counter = Spot::MarketCounter;
        self.near(
            Who::Player,
            self.world(counter.frame(), counter.local()),
            counter.name(),
        )?;
        let t = self.thing(id)?.clone();
        if t.place != (Place::Spot { spot: counter }) {
            return refuse("этого нет на прилавке");
        }
        if self.held(Who::Player).is_some() {
            return refuse("руки заняты");
        }
        self.pay(Account::Player, Account::Market, CRATE_PRICE)?;
        self.set_place(id, Place::Hands { who: Who::Player });
        Ok(())
    }

    /// Hand the crate to the station's cargo desk; the station pays.
    fn deliver(&mut self) -> Result<()> {
        let desk = Spot::StationDesk;
        self.near(
            Who::Player,
            self.world(desk.frame(), desk.local()),
            desk.name(),
        )?;
        let Some(t) = self.held(Who::Player).cloned() else {
            return refuse("руки пусты");
        };
        if t.kind != Kind::Crate {
            return refuse("станция ждёт ящик запчастей");
        }
        self.pay(Account::Station, Account::Player, DELIVERY_PAY)?;
        self.set_place(t.id, Place::Spot { spot: desk });
        Ok(())
    }

    fn give_back(&mut self) -> Result<()> {
        self.near(
            Who::Player,
            self.world(Frame::World, Spot::BoothPort.local()),
            "порт",
        )?;
        let Some(t) = self.held(Who::Player).cloned() else {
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
            self.near(
                Who::Player,
                self.world(Frame::Strizh, SEAT),
                "кресло пилота",
            )?;
            // all is well, or the check passed: only when something is not so is the check wanted (vision 10.1)
            if !self.hall.cleared() {
                let problems = self.hall.ship_problems();
                return refuse(if problems.is_empty() {
                    "«Стриж»: модуль не в норме — нужна проверка: кнопка «Проверка» в кабине или на щитке"
                        .to_string()
                } else {
                    format!("«Стриж» не допущен к вылету: {}", problems.join("; "))
                });
            }
            if self.held(Who::Player).is_some() {
                return refuse("руки заняты");
            }
        }
        self.seated = seated;
        Ok(())
    }
}
