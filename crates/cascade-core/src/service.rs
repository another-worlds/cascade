//! Hangar T-3: servicing a ship and its modules by hand and with tools.
//!
//! The world of one maintenance hall. Every physical thing has one place at
//! every step: a part sits in a slot of an assembly, in the hand, on the
//! cart, on the bench, on the exploded-view stand, on a shelf, on the rack or
//! in the scrap bin. Every change names its executor (BODY-2): the body with
//! the tool in its hand, or the cart the body pushes. Every command carries
//! the eye position and the world time at which it was made, so the core
//! checks reach and so a journal of accepted commands replays exactly.
//!
//! Disassembly follows a graph of what holds what: a slot is reachable only
//! when every slot that covers it is empty, and a part comes out only when
//! every fastener of its slot is out. The parts that can come out right now
//! are the visible layer (decision 5 in `docs/vision.md`: a module is opened
//! at the bench, one layer at a time).
//!
//! All numbers are design placeholders for the greybox.
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Where the hall stands in the shared world: the frame of the scene
/// «Первый день» (metres, y up), west of its hangar on the same floor level
/// (`HG = -90`). The hall is not yet joined to that hangar by a walkable
/// passage; the coordinates and the scale are already shared (WORLD-4).
pub const ANCHOR: [f64; 3] = [-80.0, -90.0, -40.0];
/// The hall: 56 × 40 m of floor, 14 m clear under the roof truss, a door of
/// 34 × 12 m on the south side. A 3 m clearance around a ship of 28 × 15 m,
/// as in US Air Force hangar criteria (see the research note).
pub const HALL: [f64; 3] = [56.0, 14.0, 40.0];
/// How far a hand reaches a working point from the eye, metres.
pub const REACH: f64 = 2.6;
/// How far the body is from the cart while it pushes it, metres.
pub const PUSH: f64 = 2.2;
/// The longest roll of the cart in one command, metres: the view reports the
/// cart as it goes, so the core sees it move continuously (WORLD-2).
pub const ROLL: f64 = 1.5;
/// How close to a dock the cart must stand to hand things over, metres.
pub const DOCKED: f64 = 0.6;
/// The heaviest thing the body carries alone, grams.
pub const HAND_G: i64 = 25_000;
/// Below this voltage, millivolts, a capacitor bank is safe to touch.
pub const SAFE_MV: i64 = 50_000;
/// The DC bus of the ship, millivolts.
pub const BUS_MV: i64 = 600_000;
/// The rollers from the cart at the hatch into the bed of the bay (ADR 0043): the travel of the
/// module's centre from the middle of the cart's table to its seat, millimetres.
pub const RUN_MM: i32 = 1450;
/// Where the module's front meets the guides at the mouth of the bay, millimetres of travel.
pub const GUIDE_MM: i32 = 700;
/// The longest push of the hands in one command, millimetres: the view reports the module as it
/// goes, so the core sees it move continuously (WORLD-2); nothing rolls by itself (BODY-2).
pub const PUSH_MM: i32 = 300;
/// The guides of the bed catch a miss up to this (the tactile slice): millimetres off the axis and
/// thousandths of a degree of turn.
pub const CATCH_MM: i32 = 35;
pub const CATCH_MDEG: i32 = 3_500;
/// How far the module floats on the cart's rollers between their side rails.
pub const FLOAT_MM: i32 = 120;
pub const FLOAT_MDEG: i32 = 8_000;
/// How a module goes into a bay (vision, decision 10.3, ADR 0050). Each bay has one, as data; hard conditions —
/// a non-standard module, a damaged bay, no gravity — raise it a step.
#[derive(
    Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, JsonSchema,
)]
#[serde(rename_all = "snake_case")]
pub enum Profile {
    /// A hub: a tractor beam or «out and in», an automatic latch, seconds.
    Hub,
    /// An ordinary port: the cart on its latch, a guide, a magnetic pull-in over the last 15 cm, automatic
    /// fixing and a connector that mates by itself, no bolts; the bay's power goes off while its hatch is open.
    Port,
    /// The frontier: the bolts, the breaker, the fixator and the connector by hand, the exact tolerance of the
    /// guides (a crane where there is one): here the work is hard.
    Frontier,
}

impl Profile {
    pub fn raised(self) -> Profile {
        match self {
            Profile::Hub => Profile::Port,
            Profile::Port | Profile::Frontier => Profile::Frontier,
        }
    }
    pub fn name(self) -> &'static str {
        match self {
            Profile::Hub => "центр",
            Profile::Port => "обычный порт",
            Profile::Frontier => "фронтир",
        }
    }
}

/// The install profile of each bay: the kind of the assembly, the slot, the profile. «Стриж» in Hangar Т-3 is
/// serviced as at an ordinary port (the first day).
pub const BAY_PROFILES: [(Kind, u8, Profile); 1] = [(Kind::Ship, SHIP_BAY, Profile::Port)];
/// The magnetic pull-in of a port takes the module over its last stretch into the bed, millimetres.
pub const PULL_MM: i32 = 150;

/// The axis of the bay runs along x at this z; the cart latched at the hatch has its centre at this x.
const BAY_Z: f64 = 1.0;
const CART_AT_BAY_X: f64 = -5.0;
/// A module ordered from the supplier comes up the freight lift this long after the order: about 5 s,
/// as the freight elevators of Star Citizen (vision, decision 10.4).
pub const LIFT_MS: u64 = 5_000;

/// The tools on the shadow board.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Tool {
    /// Socket wrench, 8 mm.
    Socket8,
    /// Socket wrench, 10 mm.
    Socket10,
    /// Socket wrench, 13 mm.
    Socket13,
    /// Torx T20 driver.
    TorxT20,
    /// Tester: measures a part.
    Tester,
    /// Discharge probe with a bleed resistor.
    Probe,
}

pub const TOOLS: [Tool; 6] = [
    Tool::Socket8,
    Tool::Socket10,
    Tool::Socket13,
    Tool::TorxT20,
    Tool::Tester,
    Tool::Probe,
];

impl Tool {
    pub fn name(self) -> &'static str {
        match self {
            Tool::Socket8 => "Ключ 8",
            Tool::Socket10 => "Ключ 10",
            Tool::Socket13 => "Ключ 13",
            Tool::TorxT20 => "Отвёртка T20",
            Tool::Tester => "Тестер",
            Tool::Probe => "Разрядный щуп",
        }
    }
    /// What the head of a fastener for this tool is, for a refusal.
    fn head(self) -> &'static str {
        match self {
            Tool::Socket8 => "головка 8 мм",
            Tool::Socket10 => "головка 10 мм",
            Tool::Socket13 => "головка 13 мм",
            Tool::TorxT20 => "шлиц T20",
            Tool::Tester | Tool::Probe => "не крепёж",
        }
    }
}

/// Where a tool is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum ToolAt {
    Board,
    Belt,
    Hand,
}

/// What kind of thing a part is. A slot accepts one kind.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    Ship,
    HatchPanel,
    PowerModule,
    Cover,
    GateDriver,
    Busbar,
    PowerStage,
    CapBank,
    CurrentSensor,
    ColdPlate,
}

/// A danger that sets the order of work.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Hazard {
    None,
    /// The slot is on the ship's live DC bus.
    Bus,
    /// The slot touches the module's capacitor bank.
    Charge,
}

/// One slot of an assembly: what it takes, how it is held, what covers it.
#[derive(Debug, Serialize, JsonSchema)]
pub struct SlotSpec {
    pub key: &'static str,
    pub name: &'static str,
    pub fits: Kind,
    pub fastener: Option<Tool>,
    pub fasteners: u8,
    /// Slots of the same assembly that cover this one.
    pub under: &'static [u8],
    /// Layer: 1 is the outside.
    pub depth: u8,
    pub hazard: Hazard,
}

#[allow(clippy::too_many_arguments)]
const fn slot(
    key: &'static str,
    name: &'static str,
    fits: Kind,
    fastener: Option<Tool>,
    fasteners: u8,
    under: &'static [u8],
    depth: u8,
    hazard: Hazard,
) -> SlotSpec {
    SlotSpec {
        key,
        name,
        fits,
        fastener,
        fasteners,
        under,
        depth,
        hazard,
    }
}

use Kind::*;
use Tool::*;

pub const SHIP_SLOTS: [SlotSpec; 2] = [
    slot(
        "hatch",
        "Сервисный люк",
        HatchPanel,
        Some(Socket8),
        6,
        &[],
        1,
        Hazard::None,
    ),
    // no clamps: the module rolls into the bed, the fixator holds it and the connector feeds it
    slot(
        "bay",
        "Отсек силового модуля",
        PowerModule,
        None,
        0,
        &[0],
        2,
        Hazard::Bus,
    ),
];
pub const SHIP_BAY: u8 = 1;
pub const SHIP_HATCH: u8 = 0;

pub const MODULE_SLOTS: [SlotSpec; 9] = [
    slot(
        "cover",
        "Крышка",
        Cover,
        Some(TorxT20),
        8,
        &[],
        1,
        Hazard::None,
    ),
    slot(
        "driver",
        "Плата драйверов",
        GateDriver,
        None,
        0,
        &[0],
        2,
        Hazard::None,
    ),
    slot(
        "busbar",
        "Шина постоянного тока",
        Busbar,
        Some(Socket10),
        4,
        &[0],
        2,
        Hazard::Charge,
    ),
    slot(
        "stage_a",
        "Силовой ключ A",
        PowerStage,
        Some(TorxT20),
        2,
        &[1, 2],
        3,
        Hazard::None,
    ),
    slot(
        "stage_b",
        "Силовой ключ B",
        PowerStage,
        Some(TorxT20),
        2,
        &[1, 2],
        3,
        Hazard::None,
    ),
    slot(
        "stage_c",
        "Силовой ключ C",
        PowerStage,
        Some(TorxT20),
        2,
        &[1, 2],
        3,
        Hazard::None,
    ),
    slot(
        "caps",
        "Конденсаторная батарея",
        CapBank,
        Some(Socket13),
        2,
        &[2],
        3,
        Hazard::None,
    ),
    slot(
        "sensor",
        "Датчик тока",
        CurrentSensor,
        Some(TorxT20),
        1,
        &[2],
        3,
        Hazard::None,
    ),
    slot(
        "plate",
        "Плита охлаждения",
        ColdPlate,
        Some(Socket10),
        4,
        &[3, 4, 5, 6],
        4,
        Hazard::None,
    ),
];

impl Kind {
    pub fn slots(self) -> &'static [SlotSpec] {
        match self {
            Ship => &SHIP_SLOTS,
            PowerModule => &MODULE_SLOTS,
            _ => &[],
        }
    }
    /// Own mass without what is installed in it, grams.
    pub fn own_g(self) -> i64 {
        match self {
            Ship => 46_000_000,
            HatchPanel => 9_400,
            PowerModule => 18_000,
            Cover => 3_200,
            GateDriver => 400,
            Busbar => 2_600,
            PowerStage => 1_100,
            CapBank => 6_500,
            CurrentSensor => 300,
            ColdPlate => 9_000,
        }
    }
    /// The row on the exploded-view stand: the layer this kind comes from.
    pub fn depth(self) -> u8 {
        for s in MODULE_SLOTS.iter().chain(SHIP_SLOTS.iter()) {
            if s.fits == self {
                return s.depth;
            }
        }
        0
    }
}

pub type PartId = u16;

/// Where a part is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "at", rename_all = "snake_case")]
pub enum Place {
    /// Installed in slot `slot` of assembly `asm`.
    Slot {
        asm: PartId,
        slot: u8,
    },
    Hand,
    Cart,
    Bench,
    /// On the exploded-view stand by the bench, in the row of its layer.
    Stand,
    /// Spare parts shelf.
    Shelf,
    /// Module rack.
    Rack,
    /// Scrap bin by the bench.
    Bin,
    /// On the hall floor: the ship stands here.
    Floor,
    /// At the supplier, not in the hall yet: ordered, it comes up the freight lift.
    Supplier,
    /// On the platform of the freight lift.
    Lift,
    /// On the shelf of big scrap: used units the shop gives away.
    Scrap,
}

/// The fixed working points of the hall. Positions are in the hall frame:
/// metres from the centre of the floor, y up, the ship's nose to +z.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Site {
    /// The service hatch on the starboard pod of the ship.
    Hatch,
    Bench,
    Stand,
    Shelf,
    Rack,
    Board,
    /// The breaker panel inside the ship, by the engineering bay.
    Breaker,
    /// The status screen in the cockpit.
    Cockpit,
    Bin,
    /// The platform of the freight lift by the west wall.
    Lift,
    /// The shelf of big scrap by the west wall.
    Scrap,
    /// The terminal of the bench: the work order and orders to the supplier.
    Terminal,
}

pub const SITES: [Site; 12] = [
    Site::Hatch,
    Site::Bench,
    Site::Stand,
    Site::Shelf,
    Site::Rack,
    Site::Board,
    Site::Breaker,
    Site::Cockpit,
    Site::Bin,
    Site::Lift,
    Site::Scrap,
    Site::Terminal,
];

impl Site {
    pub fn local(self) -> [f64; 3] {
        match self {
            Site::Hatch => [-4.05, 1.45, 1.0],
            Site::Bench => [-17.0, 1.0, -8.0],
            Site::Stand => [-18.9, 1.4, -7.9],
            Site::Shelf => [-19.6, 1.3, -4.2],
            Site::Rack => [-19.4, 0.9, 0.6],
            Site::Board => [-21.0, 1.5, -8.0],
            Site::Breaker => [-1.95, 3.35, 1.2],
            Site::Cockpit => [0.0, 3.4, 6.6],
            Site::Bin => [-15.3, 0.6, -7.1],
            Site::Lift => [-26.6, 1.0, 6.0],
            Site::Scrap => [-26.6, 1.0, 11.0],
            Site::Terminal => [-15.95, 1.38, -8.43],
        }
    }
}

/// Where the cart can stand and hand a heavy thing over.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Dock {
    /// Beside the service hatch of the ship.
    Bay,
    /// Against the bench.
    Bench,
    /// In front of the module rack.
    Rack,
    /// Beside the platform of the freight lift.
    Lift,
    /// In front of the shelf of big scrap.
    Scrap,
}

pub const DOCKS: [Dock; 5] = [Dock::Bay, Dock::Bench, Dock::Rack, Dock::Lift, Dock::Scrap];

impl Dock {
    pub fn local(self) -> [f64; 3] {
        match self {
            Dock::Bay => [-5.0, 0.0, 1.0],
            Dock::Bench => [-17.0, 0.0, -6.6],
            Dock::Rack => [-17.8, 0.0, 0.6],
            Dock::Lift => [-24.6, 0.0, 6.0],
            Dock::Scrap => [-24.6, 0.0, 11.0],
        }
    }
    /// The site the cart hands over to at this dock.
    pub fn site(self) -> Site {
        match self {
            Dock::Bay => Site::Hatch,
            Dock::Bench => Site::Bench,
            Dock::Rack => Site::Rack,
            Dock::Lift => Site::Lift,
            Dock::Scrap => Site::Scrap,
        }
    }
}

/// One physical part.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, JsonSchema)]
pub struct Part {
    pub id: PartId,
    pub kind: Kind,
    pub name: String,
    pub place: Place,
    /// Fastener state of each slot, if the part is an assembly: true is
    /// tight. Fasteners that are out lie in the magnetic tray.
    pub tight: Vec<Vec<bool>>,
    #[serde(skip)]
    pub damaged: bool,
    /// The tester has read this part.
    pub measured: bool,
    /// Voltage of the capacitor bank, millivolts (modules only).
    pub charge_mv: i64,
    /// Passed the bench test since its last change (modules only).
    pub certified: bool,
    /// What has happened to the part: its wear is the sum of these, and nothing else (vision 10.2, ADR 0049).
    pub history: Vec<WearEvent>,
    /// Built to the standard: a non-standard part raises the install profile of its bay a step (ADR 0050).
    pub standard: bool,
}

/// An event in a part's history that wore it: an overheat, a hit, a hard landing (vision, decision 10.2).
/// Parts do not age with time; a new standard part has none.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, JsonSchema)]
pub struct WearEvent {
    /// What happened, where and when, as the inspection reads it.
    pub what: String,
    /// The wear it left, per cent.
    pub wear_pct: u8,
}

/// One line of the preflight check on the screen of «Стриж» (ADR 0044): what is checked and its
/// health, per cent, coloured on the screen as in Star Citizen (green 100–50, yellow 50–20, red
/// under 20, white at 0) and always shown with the number.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, JsonSchema)]
pub struct CheckLine {
    pub name: String,
    pub health: u8,
}

/// Something in the hand.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "what", rename_all = "snake_case")]
pub enum Held {
    Tool { tool: Tool },
    Part { part: PartId },
}

/// What the body does. Each act names its executor by what it needs: the
/// hand with a tool, the free hand, or the cart.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
pub enum Act {
    /// Take a tool off the shadow board into the hand.
    TakeTool { tool: Tool },
    /// Hang the tool in the hand back in its outline on the board.
    ReturnTool,
    /// Put the tool in the hand on the belt.
    Holster,
    /// Take a tool from the belt into the hand.
    Draw { tool: Tool },
    /// Turn fastener `n` of a slot with the tool in the hand: out if tight,
    /// in if out.
    Turn { asm: PartId, slot: u8, n: u8 },
    /// Take a part into the free hand.
    Pick { part: PartId },
    /// Put the part in the hand somewhere.
    Put { to: Place },
    /// Move a heavy part between the cart and the place at its dock.
    Haul { part: PartId, to: Place },
    /// Roll the cart, pushing it by its handle, to a point of the floor.
    Roll { x: f64, z: f64 },
    /// Close or open the latch that holds the cart at a dock.
    Latch { on: bool },
    /// Push a module along the rollers between the cart latched at the hatch and the bed of the bay,
    /// with both hands, to `s_mm` of travel (0 on the cart, `RUN_MM` in the bed). The body stands
    /// behind it: the module goes as far off the axis as the eyes are and turns as the body faces
    /// (`yaw_mdeg`, thousandths of a degree from the axis).
    Push {
        part: PartId,
        s_mm: i32,
        yaw_mdeg: i32,
    },
    /// The fixator of the bed: lock the module in it, or let it go.
    Fix { on: bool },
    /// The power connector of the bay: plug it into the module, or pull it.
    Plug { on: bool },
    /// Lift or lower the cover over the breaker: the first of its two movements.
    Guard { open: bool },
    /// Switch the ship's DC bus at the breaker panel.
    Breaker { on: bool },
    /// Order a new power module from the supplier at the bench terminal; it comes up the freight lift.
    Order,
    /// Call the mechanic at the bench terminal: he does the same swap with his own hands and his own
    /// kit, and orders the module himself (ADR 0046).
    Hire,
    /// Bleed a module's capacitor bank with the probe.
    Discharge { part: PartId },
    /// Read a part with the tester.
    Measure { part: PartId },
    /// Run the bench test on the module on the bench.
    BenchTest,
    /// Run the readiness check of the ship.
    ShipCheck,
}

/// A module on the rollers: how far along, and how far off the axis and turned while it is not yet
/// in the guides.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct Slide {
    pub part: PartId,
    pub s_mm: i32,
    pub dx_mm: i32,
    pub yaw_mdeg: i32,
}

/// Who acts in the hall: the player, or the mechanic the player called (ADR 0046).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Body {
    #[default]
    Player,
    Mechanic,
}

/// One accepted command: when, from where, what, and by whom.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Command {
    /// World time, milliseconds since the shift began.
    pub at_ms: u64,
    /// The eye of the body, in the hall frame.
    pub eye: [f64; 3],
    pub act: Act,
    /// The body that acts; the player if not given.
    #[serde(default)]
    pub by: Body,
}

/// The state of the hall.
#[derive(Clone, Debug, PartialEq, Serialize, JsonSchema)]
pub struct Hall {
    pub parts: Vec<Part>,
    pub tools: Vec<(Tool, ToolAt)>,
    pub hand: Option<Held>,
    /// The cart on the floor, x and z in the hall frame.
    pub cart: [f64; 2],
    /// The cart is held at its dock by the latch.
    pub cart_latched: bool,
    /// A module on the rollers between the cart and the bed.
    pub slide: Option<Slide>,
    /// The fixator of the bed holds the module, and the connector feeds it.
    pub fixed: bool,
    pub plugged: bool,
    /// The cover over the breaker is up.
    pub guard_open: bool,
    /// When the ordered module comes up the freight lift, ms of world time.
    pub order_at: Option<u64>,
    /// Hands have worked in the bay since the shift began: the check then runs its five lines.
    pub bay_worked: bool,
    /// The lines of the last preflight check, as the screen of «Стриж» shows them.
    pub checked: Vec<CheckLine>,
    /// The install profile of the bay, from `BAY_PROFILES`; hard conditions raise it a step (ADR 0050).
    pub bay_profile: Profile,
    pub bay_damaged: bool,
    pub zero_g: bool,
    /// The mechanic is called and has not finished; what his hand holds.
    pub mech_hired: bool,
    pub mech_hand: Option<Held>,
    /// While the mechanic acts: his own kit has the key a fastener needs.
    #[serde(skip)]
    kit: bool,
    pub bus_on: bool,
    pub ship_ready: bool,
    pub time_ms: u64,
    /// What the body last learned: a reading, a result or why it could not.
    pub log: Vec<String>,
    #[serde(skip)]
    journal: Vec<Command>,
}

pub type Result<T> = std::result::Result<T, String>;

/// The id of the ship, the module in it, the spare module and the spare
/// power stage at the start of the shift.
pub const SHIP: PartId = 0;

impl Default for Hall {
    fn default() -> Self {
        Self::new()
    }
}

impl Hall {
    /// The start of the shift: ship «Стриж» СТ-20 in the hall, its power module
    /// No. 17 dead (one power stage burnt), fixed and plugged in its bed; a new
    /// module No. 31 at the supplier, to be ordered; a used one, No. 8, on the
    /// shelf of big scrap; a spare power stage on the shelf; the tools on the
    /// board; the cart latched at the rack.
    pub fn new() -> Self {
        let mut hall = Hall {
            parts: vec![],
            tools: TOOLS.iter().map(|&t| (t, ToolAt::Board)).collect(),
            hand: None,
            cart: [Dock::Rack.local()[0], Dock::Rack.local()[2]],
            cart_latched: true,
            slide: None,
            fixed: true,
            plugged: true,
            guard_open: false,
            order_at: None,
            bay_worked: false,
            checked: vec![],
            bay_profile: BAY_PROFILES
                .iter()
                .find(|(k, s, _)| *k == Kind::Ship && *s == SHIP_BAY)
                .map_or(Profile::Frontier, |b| b.2),
            bay_damaged: false,
            zero_g: false,
            mech_hired: false,
            mech_hand: None,
            kit: false,
            bus_on: true,
            ship_ready: false,
            time_ms: 0,
            log: vec![],
            journal: vec![],
        };
        let ship = hall.add(Ship, "Корабль «Стриж»", Place::Floor);
        let hatch = hall.add(HatchPanel, "Панель сервисного люка", Place::Rack);
        hall.install(ship, SHIP_HATCH, hatch);
        let m17 = hall.module("Силовой модуль СМ-4 №17", Place::Rack);
        hall.install(ship, SHIP_BAY, m17);
        hall.parts[m17 as usize].charge_mv = BUS_MV;
        let stage_b = hall.occupant(m17, 4).expect("stage B");
        hall.parts[stage_b as usize].damaged = true;
        // the spare is not lying ready: it is ordered and comes up the freight lift; a used one, sound
        // but worn, lies on the shelf of big scrap (the review of the «Стриж» loop)
        hall.module("Силовой модуль СМ-4 №31", Place::Supplier);
        // its wear is its history: three events, 62 % in all, health 38
        let m8 = hall.module("Силовой модуль СМ-4 №8, б/у", Place::Scrap);
        for (what, pct) in [
            ("перегрев шины, рейс 2290", 22),
            ("жёсткая посадка, Кольцо-9", 25),
            ("осколок в корпус, рейс 3104", 15),
        ] {
            hall.record(m8, what, pct);
        }
        hall.add(PowerStage, "Силовой ключ, запасной", Place::Shelf);
        hall.say("Наряд: «Стриж» не готов — нет выхода силового модуля.");
        hall
    }

    fn add(&mut self, kind: Kind, name: &str, place: Place) -> PartId {
        let id = self.parts.len() as PartId;
        let tight = kind
            .slots()
            .iter()
            .map(|s| vec![false; s.fasteners as usize])
            .collect();
        self.parts.push(Part {
            id,
            kind,
            name: name.to_string(),
            place,
            tight,
            damaged: false,
            measured: false,
            charge_mv: 0,
            certified: false,
            history: vec![],
            standard: true,
        });
        id
    }

    fn install(&mut self, asm: PartId, slot: u8, part: PartId) {
        self.parts[part as usize].place = Place::Slot { asm, slot };
        self.parts[asm as usize].tight[slot as usize].fill(true);
    }

    fn module(&mut self, name: &str, place: Place) -> PartId {
        let m = self.add(PowerModule, name, place);
        for (i, s) in MODULE_SLOTS.iter().enumerate() {
            let short = name.rsplit(' ').next().unwrap_or("");
            let p = self.add(s.fits, &format!("{} ({short})", s.name), Place::Rack);
            self.install(m, i as u8, p);
        }
        m
    }

    pub fn journal(&self) -> &[Command] {
        &self.journal
    }

    pub fn replay(commands: &[Command]) -> Result<Self> {
        Self::replay_from(Self::new(), commands)
    }

    /// Replay a journal from a hall set up otherwise (hard conditions of its bay, ADR 0050).
    pub fn replay_from(start: Hall, commands: &[Command]) -> Result<Self> {
        let mut hall = start;
        for (i, c) in commands.iter().enumerate() {
            hall.apply(*c)
                .map_err(|e| format!("команда {i} не повторилась: {e}"))?;
        }
        Ok(hall)
    }

    fn say(&mut self, line: impl Into<String>) {
        self.log.push(line.into());
        if self.log.len() > 12 {
            self.log.remove(0);
        }
    }

    pub fn part(&self, id: PartId) -> Result<&Part> {
        self.parts
            .get(id as usize)
            .ok_or_else(|| format!("нет детали {id}"))
    }

    /// The part in a slot.
    pub fn occupant(&self, asm: PartId, slot: u8) -> Option<PartId> {
        self.parts
            .iter()
            .find(|p| p.place == Place::Slot { asm, slot })
            .map(|p| p.id)
    }

    /// Mass with everything installed in it, grams.
    pub fn mass_g(&self, id: PartId) -> i64 {
        let own = self.parts[id as usize].kind.own_g();
        own + self
            .parts
            .iter()
            .filter(|p| matches!(p.place, Place::Slot { asm, .. } if asm == id))
            .map(|p| self.mass_g(p.id))
            .sum::<i64>()
    }

    /// Mass of every part in the hall, grams. It never changes.
    pub fn total_g(&self) -> i64 {
        self.parts.iter().map(|p| p.kind.own_g()).sum()
    }

    /// The outermost assembly that holds this part (itself if loose).
    pub fn root(&self, id: PartId) -> PartId {
        match self.parts[id as usize].place {
            Place::Slot { asm, .. } => self.root(asm),
            _ => id,
        }
    }

    /// The working point where a part is reached, in the hall frame.
    pub fn site_of(&self, id: PartId) -> [f64; 3] {
        let root = self.root(id);
        let p = &self.parts[root as usize];
        if p.kind == Ship {
            return Site::Hatch.local();
        }
        self.place_point(p.place)
    }

    fn place_point(&self, place: Place) -> [f64; 3] {
        match place {
            Place::Slot { asm, .. } => self.site_of(asm),
            Place::Hand => [f64::NAN; 3],
            Place::Cart => self.cart_point(),
            Place::Bench => Site::Bench.local(),
            Place::Stand => Site::Stand.local(),
            Place::Shelf => Site::Shelf.local(),
            Place::Rack => Site::Rack.local(),
            Place::Bin => Site::Bin.local(),
            Place::Floor => Site::Hatch.local(),
            Place::Supplier => [f64::NAN; 3],
            Place::Lift => Site::Lift.local(),
            Place::Scrap => Site::Scrap.local(),
        }
    }

    /// Is a slot covered by another part?
    pub fn covered(&self, asm: PartId, slot: u8) -> Option<String> {
        let spec = &self.parts[asm as usize].kind.slots()[slot as usize];
        spec.under.iter().find_map(|&u| {
            self.occupant(asm, u)
                .map(|p| format!("сначала снимите: {}", self.parts[p as usize].name))
        })
    }

    /// The parts that can come out right now: every fastener out, nothing on
    /// top. These are the visible layer.
    pub fn free(&self, id: PartId) -> bool {
        match self.parts[id as usize].place {
            Place::Slot { asm, slot } => {
                self.covered(asm, slot).is_none()
                    && (!self.bolted(asm, slot)
                        || self.parts[asm as usize].tight[slot as usize]
                            .iter()
                            .all(|t| !t))
            }
            _ => true,
        }
    }

    fn holding_tool(&self) -> Option<Tool> {
        match self.hand {
            Some(Held::Tool { tool }) => Some(tool),
            _ => None,
        }
    }

    fn reach(eye: [f64; 3], point: [f64; 3], limit: f64, what: &str) -> Result<()> {
        let d = ((eye[0] - point[0]).powi(2)
            + (eye[1] - point[1]).powi(2)
            + (eye[2] - point[2]).powi(2))
        .sqrt();
        if d.is_finite() && d <= limit {
            Ok(())
        } else {
            Err(format!("не дотянуться: {what}"))
        }
    }

    fn reach_part(&self, eye: [f64; 3], id: PartId) -> Result<()> {
        if self.parts[id as usize].place == Place::Hand {
            return Ok(());
        }
        Self::reach(eye, self.site_of(id), REACH, &self.parts[id as usize].name)
    }

    /// The install profile of the bay now: its own, a step higher under a hard condition — a damaged bay, no
    /// gravity, a non-standard module in the bed or on the cart at its hatch.
    pub fn profile(&self) -> Profile {
        let base = self.bay_profile;
        let at_bay = |p: &Part| {
            p.kind == PowerModule
                && (p.place
                    == (Place::Slot {
                        asm: SHIP,
                        slot: SHIP_BAY,
                    })
                    || (p.place == Place::Cart && self.dock() == Some(Dock::Bay)))
        };
        let odd = self.parts.iter().any(|p| at_bay(p) && !p.standard);
        if self.bay_damaged || self.zero_g || odd {
            base.raised()
        } else {
            base
        }
    }

    /// The bay has power: the bus is on and, below the frontier, the hatch is closed — opening it cuts the
    /// power by itself (ADR 0050).
    pub fn powered(&self) -> bool {
        self.bus_on
            && (self.profile() == Profile::Frontier || self.occupant(SHIP, SHIP_HATCH).is_some())
    }

    /// The bolts of the hatch count only at the frontier: below it the panel sits on quick latches.
    fn bolted(&self, asm: PartId, slot: u8) -> bool {
        !(asm == SHIP && slot == SHIP_HATCH && self.profile() != Profile::Frontier)
    }

    /// The slot is on the ship's live bus.
    fn live(&self, asm: PartId, slot: u8) -> bool {
        let spec = &self.parts[asm as usize].kind.slots()[slot as usize];
        spec.hazard == Hazard::Bus && self.powered()
    }

    /// Is a module wired to the live bus?
    fn on_live_bus(&self, module: PartId) -> bool {
        self.parts[module as usize].place
            == (Place::Slot {
                asm: SHIP,
                slot: SHIP_BAY,
            })
            && self.powered()
            && self.plugged
    }

    /// Move the world clock on. Capacitor banks on the live bus stay
    /// charged; the others bleed through their resistors (half-life about
    /// 40 s). The world never pauses (WORLD-3).
    pub fn advance(&mut self, to_ms: u64) {
        while self.time_ms + 100 <= to_ms {
            self.time_ms += 100;
            // the ordered module comes up the freight lift
            if self.order_at.is_some_and(|t| t <= self.time_ms) {
                self.order_at = None;
                if let Some(i) = self.parts.iter().position(|p| p.place == Place::Supplier) {
                    self.parts[i].place = Place::Lift;
                    let line = format!("Грузовой лифт: {} поднят в ангар.", self.parts[i].name);
                    self.say(line);
                }
            }
            for i in 0..self.parts.len() {
                if self.parts[i].kind != PowerModule {
                    continue;
                }
                if self.on_live_bus(i as PartId) {
                    self.parts[i].charge_mv = BUS_MV;
                } else {
                    let v = self.parts[i].charge_mv;
                    self.parts[i].charge_mv = v - (v * 173 / 100_000).max(1).min(v);
                }
            }
        }
    }

    /// Check a command without changing the hall.
    pub fn check(&self, command: Command) -> Result<()> {
        let mut copy = self.clone();
        copy.journal.clear();
        copy.apply(command)
    }

    /// Apply a command. A refused command changes nothing but the clock and
    /// the log line that says why.
    pub fn apply(&mut self, command: Command) -> Result<()> {
        if command.at_ms < self.time_ms {
            return Err("время команды раньше времени мира".into());
        }
        if command.eye.iter().any(|v| !v.is_finite()) {
            return Err("нет положения глаз".into());
        }
        self.advance(command.at_ms);
        let before = self.clone();
        match self.act_by(command.by, command.eye, command.act) {
            Ok(()) => {
                self.journal.push(command);
                Ok(())
            }
            Err(e) => {
                let log = before.log.clone();
                *self = before;
                self.log = log;
                Err(e)
            }
        }
    }

    fn touch_ship(&mut self, id: PartId) {
        if self.root(id) == SHIP {
            self.ship_ready = false;
            self.bay_worked = true;
        }
        let root = self.root(id);
        if self.parts[root as usize].kind == PowerModule {
            self.parts[root as usize].certified = false;
        }
        if self.parts[id as usize].kind == PowerModule {
            self.parts[id as usize].certified = false;
        }
    }

    /// An act by the player, or by the mechanic with his own hand and kit: the same rules, the same
    /// order of work; he does not take the hall's tools, and his job ends when the check passes.
    fn act_by(&mut self, by: Body, eye: [f64; 3], act: Act) -> Result<()> {
        if by == Body::Player {
            return self.act(eye, act);
        }
        if !self.mech_hired {
            return Err("механика не вызывали".into());
        }
        if matches!(
            act,
            Act::TakeTool { .. }
                | Act::ReturnTool
                | Act::Holster
                | Act::Draw { .. }
                | Act::Hire
                | Act::BenchTest
                | Act::Measure { .. }
                | Act::Discharge { .. }
        ) {
            return Err("у механика свой инструмент и одна работа: замена модуля".into());
        }
        std::mem::swap(&mut self.hand, &mut self.mech_hand);
        self.kit = true;
        let r = self.act(eye, act);
        self.kit = false;
        std::mem::swap(&mut self.hand, &mut self.mech_hand);
        if r.is_ok() && act == Act::ShipCheck && self.ship_ready {
            self.mech_hired = false;
            self.say("Механик: «Готово, модуль новый. Работа оплачена».");
        }
        r
    }

    fn act(&mut self, eye: [f64; 3], act: Act) -> Result<()> {
        match act {
            Act::TakeTool { tool } => {
                Self::reach(eye, Site::Board.local(), REACH, "щит инструмента")?;
                self.hand_free()?;
                self.tool_at(tool, ToolAt::Board)?;
                self.set_tool(tool, ToolAt::Hand);
                self.hand = Some(Held::Tool { tool });
            }
            Act::ReturnTool => {
                Self::reach(eye, Site::Board.local(), REACH, "щит инструмента")?;
                let tool = self.holding_tool().ok_or("в руке нет инструмента")?;
                self.set_tool(tool, ToolAt::Board);
                self.hand = None;
            }
            Act::Holster => {
                let tool = self.holding_tool().ok_or("в руке нет инструмента")?;
                let worn = self.tools.iter().filter(|t| t.1 == ToolAt::Belt).count();
                if worn >= 4 {
                    return Err("на поясе нет места: четыре инструмента".into());
                }
                self.set_tool(tool, ToolAt::Belt);
                self.hand = None;
            }
            Act::Draw { tool } => {
                self.hand_free()?;
                self.tool_at(tool, ToolAt::Belt)?;
                self.set_tool(tool, ToolAt::Hand);
                self.hand = Some(Held::Tool { tool });
            }
            Act::Turn { asm, slot, n } => self.turn(eye, asm, slot, n)?,
            Act::Pick { part } => {
                self.hand_free()?;
                self.part(part)?;
                self.reach_part(eye, part)?;
                if self.mass_g(part) > HAND_G {
                    return Err(format!(
                        "{}: {} кг, одному не поднять — нужна тележка",
                        self.parts[part as usize].name,
                        self.mass_g(part) / 1000
                    ));
                }
                let hatch = self.parts[part as usize].place
                    == (Place::Slot {
                        asm: SHIP,
                        slot: SHIP_HATCH,
                    });
                self.take_out(part)?;
                self.touch_ship(part);
                self.parts[part as usize].place = Place::Hand;
                self.hand = Some(Held::Part { part });
                if hatch && self.profile() != Profile::Frontier && self.bus_on {
                    self.say("Люк открыт: питание отсека отключено автоматически.");
                }
            }
            Act::Put { to } => {
                let part = match self.hand {
                    Some(Held::Part { part }) => part,
                    _ => return Err("в руке нет детали".into()),
                };
                match to {
                    Place::Hand | Place::Floor => return Err("туда не положить".into()),
                    Place::Cart => Self::reach(eye, self.cart_point(), REACH, "тележка")?,
                    Place::Slot { .. } => {}
                    other => Self::reach(eye, self.place_point(other), REACH, "место")?,
                }
                if to == Place::Stand && self.parts[part as usize].kind.depth() == 0 {
                    return Err("на стенд вешают детали модуля".into());
                }
                self.put_in(part, to, eye)?;
                self.hand = None;
                self.touch_ship(part);
                let hatch = to
                    == (Place::Slot {
                        asm: SHIP,
                        slot: SHIP_HATCH,
                    });
                if hatch && self.profile() != Profile::Frontier && self.bus_on {
                    self.say("Люк закрыт: питание отсека снова включено.");
                }
            }
            Act::Haul { part, to } => self.haul(eye, part, to)?,
            Act::Roll { x, z } => {
                if !x.is_finite() || !z.is_finite() {
                    return Err("нет точки".into());
                }
                if self.cart_latched {
                    return Err("тележка на защёлке: откиньте защёлку (E на ручке)".into());
                }
                let step = ((x - self.cart[0]).powi(2) + (z - self.cart[1]).powi(2)).sqrt();
                if step > ROLL {
                    return Err("тележка не прыгает: катите её".into());
                }
                let half = [HALL[0] / 2.0 - 0.5, HALL[2] / 2.0 - 0.5];
                if x.abs() > half[0] || z.abs() > half[1] {
                    return Err("дальше стена ангара".into());
                }
                Self::reach(eye, [x, eye[1], z], PUSH, "ручка тележки")?;
                Self::reach(
                    eye,
                    [self.cart[0], eye[1], self.cart[1]],
                    PUSH + ROLL,
                    "ручка тележки",
                )?;
                self.cart = [x, z];
            }
            Act::Latch { on } => self.latch(eye, on)?,
            Act::Push {
                part,
                s_mm,
                yaw_mdeg,
            } => self.push(eye, part, s_mm, yaw_mdeg)?,
            Act::Fix { on } => {
                Self::reach(eye, Site::Hatch.local(), REACH, "фиксатор ложа")?;
                self.by_hand_here("фиксатор")?;
                self.hand_free()?;
                let m = self.module_in_ship().ok_or("в ложе нет модуля")?;
                if self.fixed == on {
                    return Err(if on {
                        "фиксатор уже закрыт"
                    } else {
                        "фиксатор уже открыт"
                    }
                    .into());
                }
                if !on && self.plugged {
                    return Err("сначала отключите разъём модуля".into());
                }
                self.fixed = on;
                self.touch_ship(m);
                self.say(if on {
                    "Фиксатор закрыт: модуль держится в ложе. Теперь разъём."
                } else {
                    "Фиксатор открыт: модуль можно выкатить на тележку."
                });
            }
            Act::Plug { on } => {
                Self::reach(eye, Site::Hatch.local(), REACH, "разъём отсека")?;
                self.by_hand_here("разъём")?;
                self.hand_free()?;
                let m = self.module_in_ship().ok_or("в ложе нет модуля")?;
                if self.plugged == on {
                    return Err(if on {
                        "разъём уже подключён"
                    } else {
                        "разъём уже отключён"
                    }
                    .into());
                }
                if on && !self.fixed {
                    return Err("сначала фиксатор: модуль не держится в ложе".into());
                }
                // every dangerous state has a safe way out, and the refusal says where it is
                if self.powered() {
                    return Err("разъём под напряжением не трогают: «Отключить» — рубильник шины в отсеке систем, в корабле".into());
                }
                self.plugged = on;
                self.touch_ship(m);
                self.say(if on {
                    "Разъём подключён."
                } else {
                    "Разъём отключён: фиксатор теперь можно открыть."
                });
            }
            Act::Guard { open } => {
                Self::reach(eye, Site::Breaker.local(), REACH, "крышка рубильника")?;
                if self.guard_open == open {
                    return Err(if open {
                        "крышка уже откинута"
                    } else {
                        "крышка уже закрыта"
                    }
                    .into());
                }
                self.guard_open = open;
            }
            Act::Hire => {
                Self::reach(eye, Site::Terminal.local(), REACH, "терминал верстака")?;
                if self.mech_hired {
                    return Err("механик уже идёт".into());
                }
                if self.ship_ready {
                    return Err("«Стриж» уже готов".into());
                }
                self.mech_hired = true;
                self.say("Механик вызван: придёт, сменит модуль и проверит корабль.");
            }
            Act::Order => {
                Self::reach(eye, Site::Terminal.local(), REACH, "терминал верстака")?;
                if self.order_at.is_some() {
                    return Err("заказ уже в пути: модуль придёт грузовым лифтом".into());
                }
                if !self.parts.iter().any(|p| p.place == Place::Supplier) {
                    return Err("у поставщика больше нет модулей".into());
                }
                self.order_at = Some(self.time_ms + LIFT_MS);
                self.say(format!(
                    "Заказ принят: новый модуль поднимут грузовым лифтом через {} с.",
                    LIFT_MS / 1000
                ));
            }
            Act::Breaker { on } => {
                Self::reach(eye, Site::Breaker.local(), REACH, "щиток питания")?;
                // two movements: the cover up, then the lever
                if !self.guard_open {
                    return Err("рубильник под крышкой: сначала откиньте её".into());
                }
                if on && self.slide.is_some() {
                    return Err("модуль на роликах, не в ложе: шину не включить".into());
                }
                if on && self.module_in_ship().is_some() && !self.fixed {
                    return Err("модуль не на фиксаторе: шину не включить".into());
                }
                self.bus_on = on;
                self.ship_ready = false;
                self.say(if on {
                    "Шина постоянного тока включена: 600 В."
                } else {
                    "Шина отключена. Конденсаторы модуля разряжаются сами."
                });
            }
            Act::Discharge { part } => {
                if self.holding_tool() != Some(Probe) {
                    return Err("нужен разрядный щуп в руке".into());
                }
                let p = self.part(part)?;
                if p.kind != PowerModule {
                    return Err("щуп ставят на клеммы шины модуля".into());
                }
                self.reach_part(eye, part)?;
                if self.on_live_bus(part) {
                    return Err("модуль на живой шине — сначала отключите щиток".into());
                }
                if self.occupant(part, 0).is_some() {
                    return Err("клеммы шины под крышкой — снимите крышку".into());
                }
                let v = self.parts[part as usize].charge_mv;
                self.parts[part as usize].charge_mv = 0;
                self.say(format!(
                    "Щуп: {} В → 0 В. Конденсаторы разряжены.",
                    v / 1000
                ));
            }
            Act::Measure { part } => {
                if self.holding_tool() != Some(Tester) {
                    return Err("нужен тестер в руке".into());
                }
                self.part(part)?;
                self.reach_part(eye, part)?;
                if let Place::Slot { asm, slot } = self.parts[part as usize].place
                    && let Some(why) = self.covered(asm, slot)
                {
                    return Err(format!("щупы не достают: {why}"));
                }
                let root = self.root(part);
                if self.parts[root as usize].kind == Ship && self.bus_on && part != SHIP {
                    let m = self.module_in_ship();
                    if m == Some(part) {
                        // A module is read in place through its service port.
                    } else {
                        return Err("цепь под напряжением — отключите щиток".into());
                    }
                }
                let line = self.reading(part);
                self.parts[part as usize].measured = true;
                self.say(line);
            }
            Act::BenchTest => {
                Self::reach(eye, Site::Bench.local(), REACH, "верстак")?;
                let m = self
                    .parts
                    .iter()
                    .find(|p| p.kind == PowerModule && p.place == Place::Bench)
                    .map(|p| p.id)
                    .ok_or("на верстаке нет модуля")?;
                let problems = self.module_problems(m);
                if problems.is_empty() {
                    self.parts[m as usize].certified = true;
                    self.say(format!(
                        "Стенд верстака: {} — выход 100 %, годен.",
                        self.parts[m as usize].name
                    ));
                } else {
                    self.say(format!(
                        "Стенд верстака: не годен — {}",
                        problems.join("; ")
                    ));
                }
            }
            Act::ShipCheck => {
                let near = Self::reach(eye, Site::Breaker.local(), REACH, "")
                    .or_else(|_| Self::reach(eye, Site::Cockpit.local(), REACH, ""));
                near.map_err(|_| "проверку запускают со щитка или из кабины".to_string())?;
                let problems = self.ship_problems();
                let lines = self.preflight();
                // five lines only after work in the bay; otherwise one: ready, or not
                self.checked = if self.bay_worked {
                    lines
                } else {
                    vec![lines[4].clone()]
                };
                if problems.is_empty() {
                    self.ship_ready = true;
                    self.say("«Стриж»: все линии в норме. Готов к вылету.");
                } else {
                    self.ship_ready = false;
                    self.say(format!("«Стриж» не готов: {}", problems.join("; ")));
                }
            }
        }
        Ok(())
    }

    fn hand_free(&self) -> Result<()> {
        match self.hand {
            None => Ok(()),
            Some(Held::Tool { tool }) => Err(format!(
                "рука занята: {} — повесьте на пояс или на щит",
                tool.name()
            )),
            Some(Held::Part { part }) => {
                Err(format!("рука занята: {}", self.parts[part as usize].name))
            }
        }
    }

    fn tool_at(&self, tool: Tool, at: ToolAt) -> Result<()> {
        let now = self.tools.iter().find(|t| t.0 == tool).map(|t| t.1);
        if now == Some(at) {
            Ok(())
        } else {
            Err(format!(
                "{} не {}",
                tool.name(),
                match at {
                    ToolAt::Board => "на щите",
                    ToolAt::Belt => "на поясе",
                    ToolAt::Hand => "в руке",
                }
            ))
        }
    }

    fn set_tool(&mut self, tool: Tool, at: ToolAt) {
        for t in &mut self.tools {
            if t.0 == tool {
                t.1 = at;
            }
        }
    }

    /// The cart as a point at the height of its table.
    pub fn cart_point(&self) -> [f64; 3] {
        [self.cart[0], 1.0, self.cart[1]]
    }

    /// The dock the cart stands at, if any.
    pub fn dock(&self) -> Option<Dock> {
        DOCKS.into_iter().find(|d| {
            let p = d.local();
            ((p[0] - self.cart[0]).powi(2) + (p[2] - self.cart[1]).powi(2)).sqrt() <= DOCKED
        })
    }

    fn module_in_ship(&self) -> Option<PartId> {
        self.occupant(SHIP, SHIP_BAY)
    }

    fn turn(&mut self, eye: [f64; 3], asm: PartId, slot: u8, n: u8) -> Result<()> {
        let held = self.holding_tool();
        let a = self.part(asm)?;
        let spec = a
            .kind
            .slots()
            .get(slot as usize)
            .ok_or("у детали нет такого места")?;
        if n >= spec.fasteners {
            return Err("нет такого крепежа".into());
        }
        let need = spec.fastener.ok_or("тут нет винтов — защёлки")?;
        if !self.bolted(asm, slot) {
            return Err(format!(
                "{}: панель люка на быстрых защёлках, болтов нет — снимите её рукой",
                self.profile().name()
            ));
        }
        // the mechanic's own kit has the key that fits
        let tool = if self.kit {
            need
        } else {
            held.ok_or("нужен инструмент в руке")?
        };
        if tool != need {
            return Err(format!("{} не садится: тут {}", tool.name(), need.head()));
        }
        self.reach_part(eye, asm)?;
        if a.kind == PowerModule && a.place != Place::Bench {
            return Err("модуль вскрывают только на верстаке".into());
        }
        if self.occupant(asm, slot).is_none() {
            return Err(format!("в месте «{}» пусто", spec.name));
        }
        if let Some(why) = self.covered(asm, slot) {
            return Err(why);
        }
        if self.live(asm, slot) {
            return Err("удар током: шина под напряжением — отключите щиток в корабле".into());
        }
        if spec.hazard == Hazard::Charge && self.parts[asm as usize].charge_mv > SAFE_MV {
            return Err(format!(
                "на шине {} В — разрядите щупом или подождите",
                self.parts[asm as usize].charge_mv / 1000
            ));
        }
        let t = &mut self.parts[asm as usize].tight[slot as usize][n as usize];
        *t = !*t;
        self.touch_ship(asm);
        Ok(())
    }

    /// Check that a part can leave its place and free its slot.
    fn take_out(&mut self, part: PartId) -> Result<()> {
        if let Place::Slot { asm, slot } = self.parts[part as usize].place {
            if let Some(why) = self.covered(asm, slot) {
                return Err(why);
            }
            if self.bolted(asm, slot)
                && self.parts[asm as usize].tight[slot as usize]
                    .iter()
                    .any(|t| *t)
            {
                let left = self.parts[asm as usize].tight[slot as usize]
                    .iter()
                    .filter(|t| **t)
                    .count();
                return Err(format!("держит крепёж: ещё {left}"));
            }
            if self.live(asm, slot) {
                return Err("удар током: шина под напряжением — отключите щиток в корабле".into());
            }
            let root = self.root(asm);
            if self.parts[asm as usize].kind == PowerModule
                && self.parts[root as usize].place != Place::Bench
            {
                return Err("модуль вскрывают только на верстаке".into());
            }
        }
        if self.parts[part as usize].kind == Ship {
            return Err("корабль не поднять".into());
        }
        Ok(())
    }

    fn put_in(&mut self, part: PartId, to: Place, eye: [f64; 3]) -> Result<()> {
        if let Place::Slot { asm, slot } = to {
            let a = self.part(asm)?;
            let spec = a
                .kind
                .slots()
                .get(slot as usize)
                .ok_or("у детали нет такого места")?;
            if spec.fits != self.parts[part as usize].kind {
                return Err(format!("сюда не встаёт: место «{}»", spec.name));
            }
            if a.kind == PowerModule && a.place != Place::Bench {
                return Err("модуль собирают на верстаке".into());
            }
            self.reach_part(eye, asm)?;
            if self.occupant(asm, slot).is_some() {
                return Err(format!("место «{}» занято", spec.name));
            }
            if let Some(why) = self.covered(asm, slot) {
                return Err(why.replace("сначала снимите", "мешает"));
            }
            if asm == part || self.root(asm) == part {
                return Err("деталь не встаёт сама в себя".into());
            }
            if asm == SHIP && slot == SHIP_HATCH {
                if self.slide.is_some() {
                    return Err("модуль на роликах: люк не закрыть".into());
                }
                if self.module_in_ship().is_some() && !(self.fixed && self.plugged) {
                    return Err(
                        "люк закрывают, когда модуль на фиксаторе и разъём подключён".into(),
                    );
                }
            }
        }
        self.parts[part as usize].place = to;
        Ok(())
    }

    fn haul(&mut self, eye: [f64; 3], part: PartId, to: Place) -> Result<()> {
        self.part(part)?;
        Self::reach(eye, self.cart_point(), REACH + 0.6, "тележка")?;
        let from = self.parts[part as usize].place;
        let site = self
            .dock()
            .ok_or(
                "тележка не у места: подкатите её к люку, верстаку, стеллажу, лифту или полке лома",
            )?
            .site();
        if !self.cart_latched {
            return Err(
                "тележка не на защёлке: груз передают с тележки, стоящей на защёлке".into(),
            );
        }
        if site == Site::Hatch {
            let bed = Place::Slot {
                asm: SHIP,
                slot: SHIP_BAY,
            };
            if self.profile() != Profile::Hub {
                return Err(
                    "в отсек модуль не переносят: его вкатывают по роликам руками (E на модуле)"
                        .into(),
                );
            }
            // a hub: the beam takes it in or out at once, and the bed fixes and connects it by itself
            if let Some(why) = self.covered(SHIP, SHIP_BAY) {
                return Err(why);
            }
            if self.powered() {
                return Err("модуль под напряжением: сначала отключите питание".into());
            }
            let ok = (from == Place::Cart && to == bed && self.module_in_ship().is_none())
                || (from == bed
                    && to == Place::Cart
                    && !self.parts.iter().any(|p| p.place == Place::Cart));
            if !ok {
                return Err("центр: модуль переходит только между тележкой и ложем".into());
            }
            self.parts[part as usize].place = to;
            self.fixed = to == bed;
            self.plugged = to == bed;
            self.touch_ship(part);
            return Ok(());
        }
        let at_dock = |place: Place| match place {
            Place::Bench => site == Site::Bench,
            Place::Rack => site == Site::Rack,
            Place::Lift => site == Site::Lift,
            Place::Scrap => site == Site::Scrap,
            _ => false,
        };
        let ok = (from == Place::Cart && at_dock(to)) || (to == Place::Cart && at_dock(from));
        if !ok {
            return Err(match site {
                Site::Bench => "тележка у верстака: она передаёт только на верстак".into(),
                Site::Lift => "тележка у грузового лифта: она берёт только с его платформы".into(),
                Site::Scrap => "тележка у полки лома: она передаёт только на полку".into(),
                _ => "тележка у стеллажа: она передаёт только на стеллаж".into(),
            });
        }
        if to == Place::Lift {
            return Err("грузовой лифт только привозит".into());
        }
        if to == Place::Cart && self.parts.iter().any(|p| p.place == Place::Cart) {
            return Err("на тележке уже лежит груз".into());
        }
        self.take_out(part)?;
        self.put_in(part, to, eye)?;
        self.touch_ship(part);
        Ok(())
    }

    /// The fixator and the connector are worked by hand only at the frontier; below it they work themselves.
    fn by_hand_here(&self, what: &str) -> Result<()> {
        if self.profile() == Profile::Frontier {
            Ok(())
        } else {
            Err(format!(
                "{}: {what} срабатывает сам, когда модуль встаёт в ложе или выходит из него",
                self.profile().name()
            ))
        }
    }

    /// The latch of a dock: closing it pulls the cart onto its mark and holds it there.
    fn latch(&mut self, eye: [f64; 3], on: bool) -> Result<()> {
        Self::reach(eye, self.cart_point(), PUSH + 0.6, "защёлка тележки")?;
        if self.cart_latched == on {
            return Err(if on {
                "тележка уже на защёлке"
            } else {
                "защёлка уже открыта"
            }
            .into());
        }
        if on {
            let d = self
                .dock()
                .ok_or("защёлки тут нет: подкатите тележку к отметке у места")?;
            let p = d.local();
            self.cart = [p[0], p[2]];
        } else if self.slide.is_some() {
            return Err("модуль на роликах: докатите его в ложе или обратно на тележку".into());
        }
        self.cart_latched = on;
        Ok(())
    }

    /// The module along the rollers, pushed or pulled by both hands, a step at a time.
    fn push(&mut self, eye: [f64; 3], part: PartId, s_mm: i32, yaw_mdeg: i32) -> Result<()> {
        let p = self.part(part)?;
        if p.kind != PowerModule {
            return Err("по роликам катят силовой модуль".into());
        }
        if !(self.cart_latched && self.dock() == Some(Dock::Bay)) {
            return Err("ролики работают с тележки на защёлке у люка".into());
        }
        self.hand_free()
            .map_err(|e| format!("модуль катят двумя руками: {e}"))?;
        let bed = Place::Slot {
            asm: SHIP,
            slot: SHIP_BAY,
        };
        let from = match self.slide {
            Some(sl) if sl.part == part => sl.s_mm,
            Some(_) => return Err("на роликах уже другой модуль".into()),
            None if p.place == bed => RUN_MM,
            None if p.place == Place::Cart => 0,
            None => return Err("модуль не на тележке и не в ложе".into()),
        };
        if !(0..=RUN_MM).contains(&s_mm) || s_mm == from {
            return Err("ролики так не катят".into());
        }
        if (s_mm - from).abs() > PUSH_MM {
            return Err("модуль не прыгает: катите его".into());
        }
        // the hands are on the module's near handle
        let handle = [CART_AT_BAY_X + f64::from(from) / 1000.0 - 0.35, 1.2, BAY_Z];
        Self::reach(eye, handle, REACH, "ручка модуля")?;
        let profile = self.profile();
        let manual = profile == Profile::Frontier;
        if from == RUN_MM {
            // out of the bed: the hatch off; at the frontier the connector out and the fixator open by hand,
            // below it the bed lets go by itself (the power is off with the hatch open)
            if let Some(why) = self.covered(SHIP, SHIP_BAY) {
                return Err(why);
            }
            if self.powered() {
                return Err("модуль под напряжением: сначала отключите питание".into());
            }
            if manual && self.plugged {
                return Err("разъём подключён: сначала отключите его".into());
            }
            if manual && self.fixed {
                return Err("модуль держит фиксатор: откройте его".into());
            }
            self.fixed = false;
            self.plugged = false;
            self.parts[part as usize].place = Place::Cart;
            self.touch_ship(part);
        }
        let (mut dx, mut yaw) = (0, 0);
        if s_mm < GUIDE_MM || from < GUIDE_MM {
            // before the guides the module goes where the body behind it is, and turns as it faces
            dx = (((eye[2] - BAY_Z) * 1000.0).round() as i32).clamp(-FLOAT_MM, FLOAT_MM);
            yaw = yaw_mdeg.clamp(-FLOAT_MDEG, FLOAT_MDEG);
        }
        if from < GUIDE_MM && s_mm >= GUIDE_MM {
            if let Some(why) = self.covered(SHIP, SHIP_BAY) {
                return Err(format!("люк закрыт панелью — {why}"));
            }
            if self.module_in_ship().is_some() {
                return Err("ложе занято".into());
            }
            // the exact tolerance is the frontier's; a port's guide funnels whatever the rollers let float
            if manual && (dx.abs() > CATCH_MM || yaw.abs() > CATCH_MDEG) {
                return Err(format!(
                    "модуль упёрся в направляющие: смещение {} мм, поворот {:.1}° — они ловят до {} мм и {:.1}°; встаньте ровно за модулем",
                    dx.abs(),
                    f64::from(yaw.abs()) / 1000.0,
                    CATCH_MM,
                    f64::from(CATCH_MDEG) / 1000.0
                ));
            }
            // the guides take it: from here they hold it on the axis
            dx = 0;
            yaw = 0;
        }
        if s_mm >= GUIDE_MM {
            dx = 0;
            yaw = 0;
        }
        // below the frontier the bay's magnets take the module over its last 15 cm, fix it and mate its connector
        let pulled = !manual && s_mm > from && s_mm >= RUN_MM - PULL_MM;
        if s_mm == RUN_MM || pulled {
            self.slide = None;
            self.parts[part as usize].place = bed;
            self.fixed = !manual;
            self.plugged = !manual;
            self.touch_ship(part);
            self.say(if manual {
                "Модуль в ложе. Теперь фиксатор, потом разъём."
            } else {
                "Магнитный довод: модуль в ложе, автофиксация, разъём состыкован."
            });
        } else if s_mm == 0 {
            self.slide = None;
        } else {
            self.slide = Some(Slide {
                part,
                s_mm,
                dx_mm: dx,
                yaw_mdeg: yaw,
            });
        }
        Ok(())
    }

    /// What the tester shows for a part.
    fn reading(&self, id: PartId) -> String {
        let p = &self.parts[id as usize];
        match p.kind {
            PowerModule => {
                let bad = self.module_problems(id);
                if bad.is_empty() {
                    // the inspection reads the history: what wore it, and by how much
                    let history = if p.history.is_empty() {
                        "износа нет".to_string()
                    } else {
                        format!(
                            "износ {} %: {}",
                            self.wear(id),
                            p.history
                                .iter()
                                .map(|e| format!("{} −{} %", e.what, e.wear_pct))
                                .collect::<Vec<_>>()
                                .join("; ")
                        )
                    };
                    format!(
                        "Тестер, {}: выход {} %, конденсаторы {} В; {history}.",
                        p.name,
                        self.health(id),
                        p.charge_mv / 1000
                    )
                } else if self.deep_damage(id) {
                    format!(
                        "Тестер, {}: выход 0 %, ток утечки высокий — внутри пробой. Конденсаторы {} В.",
                        p.name,
                        p.charge_mv / 1000
                    )
                } else {
                    format!("Тестер, {}: не собран — {}", p.name, bad.join("; "))
                }
            }
            PowerStage if p.damaged => format!(
                "Тестер, {}: коллектор–эмиттер 0,2 Ом — пробит, на замену.",
                p.name
            ),
            PowerStage => format!("Тестер, {}: переход 0,45 В — исправен.", p.name),
            Ship => "Тестер: корабль проверяют со щитка или из кабины.".into(),
            _ if p.damaged => format!("Тестер, {}: неисправен.", p.name),
            _ => format!("Тестер, {}: исправен.", p.name),
        }
    }

    fn deep_damage(&self, id: PartId) -> bool {
        self.parts[id as usize].damaged
            || self
                .parts
                .iter()
                .filter(|p| matches!(p.place, Place::Slot { asm, .. } if asm == id))
                .any(|p| self.deep_damage(p.id))
    }

    /// What keeps a module from working.
    pub fn module_problems(&self, m: PartId) -> Vec<String> {
        let mut out = vec![];
        for (i, s) in MODULE_SLOTS.iter().enumerate() {
            match self.occupant(m, i as u8) {
                None => out.push(format!("нет: {}", s.name.to_lowercase())),
                Some(_) if self.parts[m as usize].tight[i].iter().any(|t| !t) => {
                    out.push(format!("не затянуто: {}", s.name.to_lowercase()))
                }
                _ => {}
            }
        }
        if out.is_empty() && self.deep_damage(m) {
            out.push("выход 0 %, внутри неисправность".into());
        }
        out
    }

    /// A module's health, per cent: 0 if it gives no output, else what wear has left of it.
    pub fn health(&self, m: PartId) -> u8 {
        if self.parts[m as usize].kind != PowerModule || !self.module_problems(m).is_empty() {
            return 0;
        }
        100 - self.wear(m)
    }

    /// A part's wear, per cent: the sum of the events in its history, at most 100.
    pub fn wear(&self, id: PartId) -> u8 {
        let sum: u32 = self.parts[id as usize]
            .history
            .iter()
            .map(|e| u32::from(e.wear_pct))
            .sum();
        sum.min(100) as u8
    }

    /// Write an event into a part's history: the only way a part wears (vision 10.2).
    pub fn record(&mut self, id: PartId, what: &str, wear_pct: u8) {
        self.parts[id as usize].history.push(WearEvent {
            what: what.into(),
            wear_pct,
        });
    }

    /// The five lines of the preflight check (the tactile slice): the module in its bed, the hatch
    /// closed, the bus powered, the diagnostics of the module, ready (the weakest of the four).
    pub fn preflight(&self) -> Vec<CheckLine> {
        let line = |name: &str, health: u8| CheckLine {
            name: name.into(),
            health,
        };
        let m = self.module_in_ship();
        let bed = match m {
            None => 0,
            Some(_) if self.fixed && self.plugged => 100,
            Some(_) => 40,
        };
        let ship = &self.parts[SHIP as usize];
        let hatch = match self.occupant(SHIP, SHIP_HATCH) {
            None => 0,
            Some(_) if !self.bolted(SHIP, SHIP_HATCH) => 100,
            Some(_) => {
                let t = &ship.tight[SHIP_HATCH as usize];
                (t.iter().filter(|x| **x).count() * 100 / t.len().max(1)) as u8
            }
        };
        let bus = if self.powered() { 100 } else { 0 };
        let diag = m.map_or(0, |m| self.health(m));
        let ready = bed.min(hatch).min(bus).min(diag);
        vec![
            line("СМ-4 в ложе", bed),
            line("Люк закрыт", hatch),
            line("Питание шины", bus),
            line("Диагностика", diag),
            line("Готов", ready),
        ]
    }

    /// All is well (vision, decision 10.1): no problem, a standard module fitted right and its health
    /// green. Then the ship flies without a check; the check is wanted only when something is not so.
    pub fn all_well(&self) -> bool {
        self.ship_problems().is_empty()
            && self
                .module_in_ship()
                .is_some_and(|m| self.parts[m as usize].standard && self.health(m) >= 50)
    }

    /// The ship may fly: all is well, or a check passed since the last change.
    pub fn cleared(&self) -> bool {
        self.ship_ready || self.all_well()
    }

    /// What keeps the ship from flying.
    pub fn ship_problems(&self) -> Vec<String> {
        let mut out = vec![];
        let ship = &self.parts[SHIP as usize];
        match self.module_in_ship() {
            None => out.push("в отсеке нет силового модуля".into()),
            Some(m) => {
                if !self.fixed {
                    out.push("модуль не на фиксаторе".into());
                }
                if !self.plugged {
                    out.push("разъём модуля не подключён".into());
                }
                if !self.module_problems(m).is_empty() {
                    out.push("силовой модуль: нет выхода".into());
                }
            }
        }
        if self.occupant(SHIP, SHIP_HATCH).is_none()
            || (self.bolted(SHIP, SHIP_HATCH) && ship.tight[SHIP_HATCH as usize].iter().any(|t| !t))
        {
            out.push("сервисный люк открыт".into());
        }
        if !self.bus_on {
            out.push("шина отключена".into());
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Body {
        hall: Hall,
        t: u64,
        /// Who acts: the player, or the mechanic.
        who: Body_,
    }
    use super::Body as Body_;

    const BOARD: [f64; 3] = [-20.0, 1.65, -8.0];
    const BENCH: [f64; 3] = [-17.0, 1.65, -7.0];
    const HATCH: [f64; 3] = [-5.0, 1.65, 1.0];
    const BREAKER: [f64; 3] = [-1.6, 3.55, 1.5];
    const RACK: [f64; 3] = [-18.0, 1.65, 0.6];
    const TERMINAL: [f64; 3] = [-16.0, 1.65, -7.2];
    const LIFT: [f64; 3] = [-25.0, 1.65, 6.0];

    impl Body {
        fn new() -> Self {
            Body {
                hall: Hall::new(),
                t: 0,
                who: Body_::Player,
            }
        }
        fn try_do(&mut self, eye: [f64; 3], act: Act) -> Result<()> {
            self.t += 700;
            self.hall.apply(Command {
                at_ms: self.t,
                eye,
                act,
                by: self.who,
            })
        }
        fn go(&mut self, eye: [f64; 3], act: Act) {
            let r = self.try_do(eye, act);
            assert!(r.is_ok(), "{act:?}: {r:?}");
        }
        fn wait(&mut self, ms: u64) {
            self.t += ms;
        }
        /// Push the cart to a dock, step by step, walking behind it.
        fn roll_to(&mut self, dock: Dock) {
            let to = dock.local();
            loop {
                let [x, z] = self.hall.cart;
                let (dx, dz) = (to[0] - x, to[2] - z);
                let d = (dx * dx + dz * dz).sqrt();
                if d < 0.01 {
                    break;
                }
                let k = (1.4 / d).min(1.0);
                let (nx, nz) = (x + dx * k, z + dz * k);
                self.go([nx + 1.0, 1.65, nz], Act::Roll { x: nx, z: nz });
            }
        }
        fn latch(&mut self) {
            let [x, z] = self.hall.cart;
            self.go([x - 1.2, 1.65, z], Act::Latch { on: true });
        }
        fn unlatch(&mut self) {
            let [x, z] = self.hall.cart;
            self.go([x - 1.2, 1.65, z], Act::Latch { on: false });
        }
        /// Roll a module along the rollers to `to`, a hand's push at a time, the eyes behind it
        /// `off` metres off the bay's axis, the body turned `yaw` thousandths of a degree.
        fn push(&mut self, part: PartId, to: i32, off: f64, yaw: i32) {
            loop {
                let now = match self.hall.slide {
                    Some(s) => s.s_mm,
                    None if self.hall.module_in_ship() == Some(part) => RUN_MM,
                    None => 0,
                };
                if now == to {
                    break;
                }
                let s_mm = if to > now {
                    (now + PUSH_MM).min(to)
                } else {
                    (now - PUSH_MM).max(to)
                };
                let eye = [-6.3, 1.65, BAY_Z + off];
                self.go(
                    eye,
                    Act::Push {
                        part,
                        s_mm,
                        yaw_mdeg: yaw,
                    },
                );
            }
        }
        fn take(&mut self, tool: Tool) {
            if let Some(Held::Tool { .. }) = self.hall.hand {
                self.go(BOARD, Act::ReturnTool);
            }
            self.go(BOARD, Act::TakeTool { tool });
        }
        fn unbolt(&mut self, eye: [f64; 3], asm: PartId, slot: u8) {
            let spec = &self.hall.parts[asm as usize].kind.slots()[slot as usize];
            for n in 0..spec.fasteners {
                if self.hall.parts[asm as usize].tight[slot as usize][n as usize] {
                    self.go(eye, Act::Turn { asm, slot, n });
                }
            }
        }
        fn bolt(&mut self, eye: [f64; 3], asm: PartId, slot: u8) {
            let spec = &self.hall.parts[asm as usize].kind.slots()[slot as usize];
            for n in 0..spec.fasteners {
                if !self.hall.parts[asm as usize].tight[slot as usize][n as usize] {
                    self.go(eye, Act::Turn { asm, slot, n });
                }
            }
        }
    }

    fn invariants(h: &Hall, total: i64) {
        assert_eq!(h.total_g(), total);
        let in_hand = h.parts.iter().filter(|p| p.place == Place::Hand).count();
        let tool_hand = h.tools.iter().filter(|t| t.1 == ToolAt::Hand).count();
        assert!(in_hand + tool_hand <= 1);
        match h.hand {
            None => assert_eq!(in_hand + tool_hand, 0),
            Some(Held::Part { part }) => assert_eq!(h.parts[part as usize].place, Place::Hand),
            Some(Held::Tool { tool }) => assert_eq!(
                h.tools.iter().find(|t| t.0 == tool).unwrap().1,
                ToolAt::Hand
            ),
        }
        // Each slot has at most one part, and each part is in one place.
        for a in &h.parts {
            for s in 0..a.kind.slots().len() {
                let n = h
                    .parts
                    .iter()
                    .filter(|p| {
                        p.place
                            == Place::Slot {
                                asm: a.id,
                                slot: s as u8,
                            }
                    })
                    .count();
                assert!(n <= 1);
            }
        }
    }

    fn module_ids(h: &Hall) -> (PartId, PartId) {
        let m17 = h.parts.iter().find(|p| p.name.ends_with("№17")).unwrap().id;
        let m31 = h.parts.iter().find(|p| p.name.ends_with("№31")).unwrap().id;
        (m17, m31)
    }

    /// The frontier (ADR 0050): a damaged bay raises the port a step; the swap is the manual one of ADR 0043 —
    /// the bolts, the breaker in two movements, the connector and the fixator by hand, the exact tolerance.
    #[test]
    fn full_routes() {
        let mut b = Body::new();
        b.hall.bay_damaged = true;
        assert_eq!(b.hall.profile(), Profile::Frontier);
        let total = b.hall.total_g();
        let (m17, m31) = module_ids(&b.hall);

        // Hatch: 8 mm, the bus can stay on.
        b.take(Socket10);
        let err = b
            .try_do(
                HATCH,
                Act::Turn {
                    asm: SHIP,
                    slot: SHIP_HATCH,
                    n: 0,
                },
            )
            .unwrap_err();
        assert!(err.contains("не садится"), "{err}");
        b.take(Socket8);
        b.unbolt(HATCH, SHIP, SHIP_HATCH);
        b.go(BOARD, Act::ReturnTool);
        let hatch = b.hall.occupant(SHIP, SHIP_HATCH).unwrap();
        b.go(HATCH, Act::Pick { part: hatch });
        // Too far to put on the shelf from the hatch.
        assert!(b.try_do(HATCH, Act::Put { to: Place::Shelf }).is_err());
        b.go([-19.0, 1.65, -3.0], Act::Put { to: Place::Shelf });

        // The connector under power: refused, and the refusal says where «Отключить» is.
        let err = b.try_do(HATCH, Act::Plug { on: false }).unwrap_err();
        assert!(err.contains("Отключить"), "{err}");
        // The breaker in two movements: the cover, then the lever.
        let err = b.try_do(BREAKER, Act::Breaker { on: false }).unwrap_err();
        assert!(err.contains("крышк"), "{err}");
        b.go(BREAKER, Act::Guard { open: true });
        b.go(BREAKER, Act::Breaker { on: false });
        // The fixator holds while the connector is in; the connector first.
        let err = b.try_do(HATCH, Act::Fix { on: false }).unwrap_err();
        assert!(err.contains("разъём"), "{err}");
        b.go(HATCH, Act::Plug { on: false });
        b.go(HATCH, Act::Fix { on: false });

        // The module is too heavy for the hand.
        let err = b.try_do(HATCH, Act::Pick { part: m17 }).unwrap_err();
        assert!(err.contains("тележка"), "{err}");
        // The cart, latched at the rack, rolls only off the latch.
        let err = b.try_do(RACK, Act::Roll { x: -17.0, z: 0.6 }).unwrap_err();
        assert!(err.contains("защёлк"), "{err}");
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        // In and out of the bay only along the rollers, by hand.
        let err = b
            .try_do(
                HATCH,
                Act::Haul {
                    part: m17,
                    to: Place::Cart,
                },
            )
            .unwrap_err();
        assert!(err.contains("ролик"), "{err}");
        b.push(m17, 0, 0.0, 0);
        assert_eq!(b.hall.parts[m17 as usize].place, Place::Cart);
        b.unlatch();
        b.roll_to(Dock::Bench);
        b.latch();
        b.go(
            BENCH,
            Act::Haul {
                part: m17,
                to: Place::Bench,
            },
        );

        // The spare is not lying ready: ordered at the bench terminal, it comes up the freight lift.
        assert_eq!(b.hall.parts[m31 as usize].place, Place::Supplier);
        b.go(TERMINAL, Act::Order);
        let err = b.try_do(TERMINAL, Act::Order).unwrap_err();
        assert!(err.contains("в пути"), "{err}");
        b.wait(LIFT_MS);
        b.hall.advance(b.t);
        assert_eq!(b.hall.parts[m31 as usize].place, Place::Lift);
        b.unlatch();
        b.roll_to(Dock::Lift);
        b.latch();
        b.go(
            LIFT,
            Act::Haul {
                part: m31,
                to: Place::Cart,
            },
        );
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        // Off the axis by 6 cm the guides do not catch it; square behind it they do.
        b.push(m31, GUIDE_MM - 100, 0.06, 0);
        let err = b
            .try_do(
                [-6.3, 1.65, BAY_Z + 0.06],
                Act::Push {
                    part: m31,
                    s_mm: GUIDE_MM + 100,
                    yaw_mdeg: 0,
                },
            )
            .unwrap_err();
        assert!(err.contains("направляющие"), "{err}");
        let err = b
            .try_do(
                [-6.3, 1.65, BAY_Z],
                Act::Push {
                    part: m31,
                    s_mm: GUIDE_MM + 100,
                    yaw_mdeg: 5_000,
                },
            )
            .unwrap_err();
        assert!(err.contains("5,0°") || err.contains("5.0°"), "{err}");
        b.push(m31, RUN_MM, 0.01, 2_000);
        assert_eq!(b.hall.module_in_ship(), Some(m31));
        // The fixator, then the connector; the bus waits for the fixator.
        let err = b.try_do(HATCH, Act::Plug { on: true }).unwrap_err();
        assert!(err.contains("фиксатор"), "{err}");
        b.go(HATCH, Act::Fix { on: true });
        b.go(HATCH, Act::Plug { on: true });
        b.go([-19.0, 1.65, -3.0], Act::Pick { part: hatch });
        b.go(
            HATCH,
            Act::Put {
                to: Place::Slot {
                    asm: SHIP,
                    slot: SHIP_HATCH,
                },
            },
        );
        b.take(Socket8);
        b.bolt(HATCH, SHIP, SHIP_HATCH);
        b.go(BREAKER, Act::ShipCheck);
        assert!(!b.hall.ship_ready, "bus is off");
        // after work in the bay the check runs five lines; the bus line is out
        let h: Vec<u8> = b.hall.checked.iter().map(|l| l.health).collect();
        assert_eq!(h, vec![100, 100, 0, 100, 0], "{:?}", b.hall.checked);
        assert_eq!(b.hall.checked[2].name, "Питание шины");
        b.go(BREAKER, Act::Breaker { on: true });
        b.go(BREAKER, Act::Guard { open: false });
        // a new module, fitted right, health green: the ship may fly without a check (vision 10.1)
        assert!(b.hall.all_well() && b.hall.cleared() && !b.hall.ship_ready);
        b.go(BREAKER, Act::ShipCheck);
        assert!(b.hall.ship_ready, "{:?}", b.hall.log);
        let h: Vec<u8> = b.hall.checked.iter().map(|l| l.health).collect();
        assert_eq!(h, vec![100; 5], "a new module: all green");
        invariants(&b.hall, total);

        // The workshop route on the dead module: open at the bench.
        b.take(TorxT20);
        b.unbolt(BENCH, m17, 0);
        b.go(BOARD, Act::ReturnTool);
        let cover = b.hall.occupant(m17, 0).unwrap();
        b.go(BENCH, Act::Pick { part: cover });
        b.go(BENCH, Act::Put { to: Place::Stand });
        // The bank still holds a charge for a while after the bus went off.
        b.take(Socket10);
        let left = b.hall.parts[m17 as usize].charge_mv;
        if left > SAFE_MV {
            let err = b
                .try_do(
                    BENCH,
                    Act::Turn {
                        asm: m17,
                        slot: 2,
                        n: 0,
                    },
                )
                .unwrap_err();
            assert!(err.contains("разрядите"), "{err}");
        }
        b.take(Probe);
        b.go(BENCH, Act::Discharge { part: m17 });
        assert_eq!(b.hall.parts[m17 as usize].charge_mv, 0);
        b.take(Socket10);
        b.unbolt(BENCH, m17, 2);
        b.go(BOARD, Act::Holster);
        for slot in [2u8, 1] {
            let p = b.hall.occupant(m17, slot).unwrap();
            b.go(BENCH, Act::Pick { part: p });
            b.go(BENCH, Act::Put { to: Place::Stand });
        }
        // Read the three stages.
        b.take(Tester);
        let mut bad = None;
        for slot in 3..6u8 {
            let p = b.hall.occupant(m17, slot).unwrap();
            b.go(BENCH, Act::Measure { part: p });
            if b.hall.log.last().unwrap().contains("пробит") {
                bad = Some((slot, p));
            }
        }
        let (slot, burnt) = bad.expect("the tester finds the burnt stage");
        assert_eq!(slot, 4);
        b.take(TorxT20);
        b.unbolt(BENCH, m17, slot);
        b.go(BOARD, Act::Holster);
        b.go(BENCH, Act::Pick { part: burnt });
        b.go(BENCH, Act::Put { to: Place::Bin });
        let spare = b
            .hall
            .parts
            .iter()
            .find(|p| p.place == Place::Shelf && p.kind == PowerStage)
            .unwrap()
            .id;
        b.go([-19.0, 1.65, -5.0], Act::Pick { part: spare });
        // The cold plate is under the stages: it cannot go before them.
        b.go(
            BENCH,
            Act::Put {
                to: Place::Slot { asm: m17, slot },
            },
        );
        b.go(BENCH, Act::Draw { tool: TorxT20 });
        b.bolt(BENCH, m17, slot);
        b.go(BENCH, Act::Holster);
        // Close in reverse.
        for slot in [1u8, 2] {
            let p = b
                .hall
                .parts
                .iter()
                .find(|p| p.place == Place::Stand && p.kind == MODULE_SLOTS[slot as usize].fits)
                .unwrap()
                .id;
            b.go(BENCH, Act::Pick { part: p });
            b.go(
                BENCH,
                Act::Put {
                    to: Place::Slot { asm: m17, slot },
                },
            );
        }
        b.go(BENCH, Act::BenchTest);
        assert!(
            !b.hall.parts[m17 as usize].certified,
            "busbar and cover not done"
        );
        b.go(BENCH, Act::Draw { tool: Socket10 });
        b.bolt(BENCH, m17, 2);
        b.go(BENCH, Act::Holster);
        b.go(BENCH, Act::Pick { part: cover });
        b.go(
            BENCH,
            Act::Put {
                to: Place::Slot { asm: m17, slot: 0 },
            },
        );
        b.go(BENCH, Act::Draw { tool: TorxT20 });
        b.bolt(BENCH, m17, 0);
        b.go(BENCH, Act::BenchTest);
        assert!(b.hall.parts[m17 as usize].certified, "{:?}", b.hall.log);
        invariants(&b.hall, total);
        // Nothing was lost: the burnt stage is in the bin.
        assert_eq!(b.hall.parts[burnt as usize].place, Place::Bin);

        // The journal replays to the same hall, from the same damaged bay.
        let mut start = Hall::new();
        start.bay_damaged = true;
        let replay = Hall::replay_from(start, b.hall.journal()).unwrap();
        assert_eq!(replay.parts, b.hall.parts);
        assert_eq!(replay.time_ms, b.hall.time_ms);
        let _ = m31;
        b.wait(0);
    }

    /// The other ways to a working module (ADR 0043): the used one from the shelf of big scrap.
    #[test]
    fn the_used_module_from_the_scrap_shelf_clears_the_ship() {
        let mut b = Body::new();
        let total = b.hall.total_g();
        let (m17, _) = module_ids(&b.hall);
        let m8 = b
            .hall
            .parts
            .iter()
            .find(|p| p.name.contains("№8"))
            .unwrap()
            .id;
        assert_eq!(b.hall.parts[m8 as usize].place, Place::Scrap);
        let hatch = b.hall.occupant(SHIP, SHIP_HATCH).unwrap();
        b.go(HATCH, Act::Pick { part: hatch });
        b.go([-19.0, 1.65, -3.0], Act::Put { to: Place::Shelf });
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        b.push(m17, 0, 0.0, 0);
        b.unlatch();
        b.roll_to(Dock::Rack);
        b.latch();
        b.go(
            RACK,
            Act::Haul {
                part: m17,
                to: Place::Rack,
            },
        );
        b.unlatch();
        b.roll_to(Dock::Scrap);
        b.latch();
        b.go(
            [-25.0, 1.65, 11.0],
            Act::Haul {
                part: m8,
                to: Place::Cart,
            },
        );
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        b.push(m8, RUN_MM, 0.0, 0);
        b.go([-19.0, 1.65, -3.0], Act::Pick { part: hatch });
        b.go(
            HATCH,
            Act::Put {
                to: Place::Slot {
                    asm: SHIP,
                    slot: SHIP_HATCH,
                },
            },
        );
        // health 38 is not green: here the check is wanted before the ship may fly (vision 10.1)
        assert!(!b.hall.all_well() && !b.hall.cleared());
        b.go(BREAKER, Act::ShipCheck);
        assert!(b.hall.ship_ready && b.hall.cleared(), "{:?}", b.hall.log);
        // a used module flies, but its diagnostics and the ready line are yellow: 38 %
        assert_eq!(b.hall.checked[3].health, 38);
        assert_eq!(b.hall.checked[4].health, 38);
        invariants(&b.hall, total);
        assert_eq!(Hall::replay(b.hall.journal()).unwrap(), b.hall);
    }

    /// An ordinary port, the first day (vision 10.3, ADR 0050): no bolts and no breaker — the hatch opens on
    /// quick latches and cuts the bay's power by itself; the bed lets the dead module go by itself; the guide
    /// funnels a module 6 cm off and turned 5°, the magnets pull it in over the last 15 cm, fix and connect it.
    #[test]
    fn at_a_port_the_swap_has_no_bolts_no_breaker_and_a_pull_in() {
        let mut b = Body::new();
        let total = b.hall.total_g();
        let (m17, m31) = module_ids(&b.hall);
        assert_eq!(b.hall.profile(), Profile::Port);
        b.go(TERMINAL, Act::Order);
        b.take(Socket8);
        let err = b
            .try_do(
                HATCH,
                Act::Turn {
                    asm: SHIP,
                    slot: SHIP_HATCH,
                    n: 0,
                },
            )
            .unwrap_err();
        assert!(err.contains("защёлках"), "{err}");
        b.go(BOARD, Act::ReturnTool);
        let hatch = b.hall.occupant(SHIP, SHIP_HATCH).unwrap();
        assert!(b.hall.powered());
        b.go(HATCH, Act::Pick { part: hatch });
        assert!(
            !b.hall.powered() && b.hall.bus_on,
            "the hatch open cuts the power"
        );
        b.go([-19.0, 1.65, -3.0], Act::Put { to: Place::Shelf });
        let err = b.try_do(HATCH, Act::Fix { on: false }).unwrap_err();
        assert!(err.contains("сам"), "{err}");
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        b.push(m17, 0, 0.0, 0);
        assert_eq!(b.hall.parts[m17 as usize].place, Place::Cart);
        assert!(
            !b.hall.fixed && !b.hall.plugged,
            "the bed let it go by itself"
        );
        b.unlatch();
        b.roll_to(Dock::Bench);
        b.latch();
        b.go(
            BENCH,
            Act::Haul {
                part: m17,
                to: Place::Bench,
            },
        );
        b.wait(LIFT_MS);
        b.hall.advance(b.t);
        b.unlatch();
        b.roll_to(Dock::Lift);
        b.latch();
        b.go(
            LIFT,
            Act::Haul {
                part: m31,
                to: Place::Cart,
            },
        );
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        b.push(m31, RUN_MM - PULL_MM - 200, 0.06, 5_000);
        assert!(
            b.hall.slide.is_some(),
            "6 cm off and 5° turned, in the guide all the same"
        );
        b.go(
            [-6.3, 1.65, BAY_Z],
            Act::Push {
                part: m31,
                s_mm: RUN_MM - PULL_MM,
                yaw_mdeg: 0,
            },
        );
        assert_eq!(
            b.hall.module_in_ship(),
            Some(m31),
            "the magnets pulled it in"
        );
        assert!(
            b.hall.fixed && b.hall.plugged,
            "fixed and connected by itself"
        );
        b.go([-19.0, 1.65, -3.0], Act::Pick { part: hatch });
        b.go(
            HATCH,
            Act::Put {
                to: Place::Slot {
                    asm: SHIP,
                    slot: SHIP_HATCH,
                },
            },
        );
        assert!(b.hall.powered(), "the hatch closed: the power is back");
        assert!(
            b.hall.ship_problems().is_empty(),
            "{:?}",
            b.hall.ship_problems()
        );
        assert!(b.hall.all_well(), "a new standard module: no check needed");
        b.hall.parts[m31 as usize].standard = false;
        assert!(
            !b.hall.all_well() && !b.hall.cleared(),
            "a non-standard module asks for the check (vision 10.1)"
        );
        b.hall.parts[m31 as usize].standard = true;
        invariants(&b.hall, total);
        assert_eq!(Hall::replay(b.hall.journal()).unwrap(), b.hall);
    }

    /// Hard conditions raise the profile a step; a hub takes the module in and out at once (ADR 0050).
    #[test]
    fn conditions_raise_the_profile_and_a_hub_beams_the_module() {
        let mut h = Hall::new();
        assert_eq!(h.profile(), Profile::Port);
        h.zero_g = true;
        assert_eq!(h.profile(), Profile::Frontier, "no gravity");
        h.zero_g = false;
        let (m17, _) = module_ids(&h);
        h.parts[m17 as usize].standard = false;
        assert_eq!(
            h.profile(),
            Profile::Frontier,
            "a non-standard module in the bed"
        );
        h.parts[m17 as usize].standard = true;
        assert_eq!(Profile::Hub.raised(), Profile::Port);
        // a hub: the beam out onto the cart and back into the bed, fixed and connected at once
        let mut b = Body::new();
        b.hall.bay_profile = Profile::Hub;
        let hatch = b.hall.occupant(SHIP, SHIP_HATCH).unwrap();
        b.go(HATCH, Act::Pick { part: hatch });
        b.go([-19.0, 1.65, -3.0], Act::Put { to: Place::Shelf });
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        b.go(
            HATCH,
            Act::Haul {
                part: m17,
                to: Place::Cart,
            },
        );
        assert_eq!(b.hall.parts[m17 as usize].place, Place::Cart);
        let bed = Place::Slot {
            asm: SHIP,
            slot: SHIP_BAY,
        };
        b.go(HATCH, Act::Haul { part: m17, to: bed });
        assert!(b.hall.fixed && b.hall.plugged);
    }

    /// The mechanic for 450 кр (ADR 0046): called at the bench terminal, he does the same swap with his
    /// own hand and kit, orders the module himself, and is done when the check passes.
    #[test]
    fn the_mechanic_does_the_same_swap_with_his_own_kit() {
        let mut b = Body::new();
        let total = b.hall.total_g();
        let (m17, m31) = module_ids(&b.hall);
        b.who = Body_::Mechanic;
        let err = b.try_do(HATCH, Act::Plug { on: false }).unwrap_err();
        assert!(err.contains("не вызывали"), "{err}");
        b.who = Body_::Player;
        b.go(TERMINAL, Act::Hire);
        b.who = Body_::Mechanic;
        let err = b
            .try_do(BOARD, Act::TakeTool { tool: Socket8 })
            .unwrap_err();
        assert!(err.contains("свой инструмент"), "{err}");
        b.go(TERMINAL, Act::Order);
        let hatch = b.hall.occupant(SHIP, SHIP_HATCH).unwrap();
        b.go(HATCH, Act::Pick { part: hatch });
        assert_eq!(b.hall.hand, None, "the player's hand stays free");
        assert_eq!(b.hall.mech_hand, Some(Held::Part { part: hatch }));
        b.go([-19.0, 1.65, -3.0], Act::Put { to: Place::Shelf });
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        b.push(m17, 0, 0.0, 0);
        b.unlatch();
        b.roll_to(Dock::Bench);
        b.latch();
        b.go(
            BENCH,
            Act::Haul {
                part: m17,
                to: Place::Bench,
            },
        );
        b.wait(LIFT_MS);
        b.hall.advance(b.t);
        b.unlatch();
        b.roll_to(Dock::Lift);
        b.latch();
        b.go(
            LIFT,
            Act::Haul {
                part: m31,
                to: Place::Cart,
            },
        );
        b.unlatch();
        b.roll_to(Dock::Bay);
        b.latch();
        b.push(m31, RUN_MM, 0.0, 0);
        b.go([-19.0, 1.65, -3.0], Act::Pick { part: hatch });
        b.go(
            HATCH,
            Act::Put {
                to: Place::Slot {
                    asm: SHIP,
                    slot: SHIP_HATCH,
                },
            },
        );
        b.go(BREAKER, Act::ShipCheck);
        assert!(b.hall.ship_ready, "{:?}", b.hall.log);
        assert!(!b.hall.mech_hired, "the job is done");
        invariants(&b.hall, total);
        assert_eq!(Hall::replay(b.hall.journal()).unwrap(), b.hall);
        // done: he may not act any more (a refusal moves only the clock)
        let err = b.try_do(HATCH, Act::Fix { on: false }).unwrap_err();
        assert!(err.contains("не вызывали"), "{err}");
    }

    /// Wear is the sum of events in a module's history, never time (vision 10.2, ADR 0049).
    #[test]
    fn wear_is_the_sum_of_events_in_the_history() {
        let mut h = Hall::new();
        let (_, m31) = module_ids(&h);
        let m8 = h.parts.iter().find(|p| p.name.contains("№8")).unwrap().id;
        assert_eq!((h.wear(m31), h.health(m31)), (0, 100), "a new module");
        assert_eq!(
            h.parts[m8 as usize].history.len(),
            3,
            "the used one has a history"
        );
        assert_eq!((h.wear(m8), h.health(m8)), (62, 38));
        // a day, a year: time alone wears nothing
        h.advance(400_000_000);
        assert_eq!((h.wear(m31), h.wear(m8)), (0, 62));
        // an event does
        h.record(m31, "жёсткая посадка, ST-400", 10);
        assert_eq!((h.wear(m31), h.health(m31)), (10, 90));
        h.record(m31, "попадание", 200);
        assert_eq!((h.wear(m31), h.health(m31)), (100, 0), "wear stops at 100");
    }

    /// No work in the bay: the check is one line, ready or not (ADR 0044).
    #[test]
    fn without_work_in_the_bay_the_check_is_one_line() {
        let mut b = Body::new();
        b.go(BREAKER, Act::ShipCheck);
        assert!(!b.hall.ship_ready);
        assert_eq!(b.hall.checked.len(), 1);
        assert_eq!(b.hall.checked[0].name, "Готов");
        assert_eq!(
            b.hall.checked[0].health, 0,
            "the dead module gives no output"
        );
        assert!(!b.hall.bay_worked);
    }

    #[test]
    fn refusals_change_nothing() {
        let mut b = Body::new();
        let before = b.hall.parts.clone();
        let (m17, _) = module_ids(&b.hall);
        // Reach: the board from the ship.
        assert!(b.try_do(HATCH, Act::TakeTool { tool: Socket8 }).is_err());
        // The module cannot be opened in the ship.
        b.take(TorxT20);
        let err = b
            .try_do(
                HATCH,
                Act::Turn {
                    asm: m17,
                    slot: 0,
                    n: 0,
                },
            )
            .unwrap_err();
        assert!(err.contains("верстак"), "{err}");
        // A covered slot.
        b.take(Socket8);
        let err = b.try_do(HATCH, Act::Pick { part: m17 }).unwrap_err();
        assert!(err.contains("рука занята"), "{err}");
        assert_eq!(b.hall.parts, before);
        assert!(
            b.hall
                .journal()
                .iter()
                .all(|c| matches!(c.act, Act::TakeTool { .. } | Act::ReturnTool))
        );
    }

    #[test]
    fn the_bank_bleeds_down_in_world_time() {
        let mut b = Body::new();
        let (m17, _) = module_ids(&b.hall);
        b.go(BREAKER, Act::Guard { open: true });
        b.go(BREAKER, Act::Breaker { on: false });
        let start = b.hall.parts[m17 as usize].charge_mv;
        b.wait(40_000);
        b.go(BREAKER, Act::ShipCheck);
        let after = b.hall.parts[m17 as usize].charge_mv;
        assert!(
            after < start * 6 / 10 && after > start * 4 / 10,
            "{start} → {after}"
        );
        b.wait(200_000);
        b.go(BREAKER, Act::ShipCheck);
        assert!(b.hall.parts[m17 as usize].charge_mv < SAFE_MV);
    }

    #[test]
    fn layers_follow_what_holds_what() {
        let mut h = Hall::new();
        let (_, m31) = module_ids(&h);
        h.parts[m31 as usize].place = Place::Bench;
        let free: Vec<u8> = (0..9u8).filter(|&s| h.covered(m31, s).is_none()).collect();
        assert_eq!(free, vec![0]);
        let cover = h.occupant(m31, 0).unwrap();
        h.parts[cover as usize].place = Place::Stand;
        let free: Vec<u8> = (0..9u8).filter(|&s| h.covered(m31, s).is_none()).collect();
        assert_eq!(free, vec![0, 1, 2]);
        assert_eq!(Kind::ColdPlate.depth(), 4);
    }
}
