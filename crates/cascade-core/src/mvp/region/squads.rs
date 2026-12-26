//! The war for the roads: raiders, patrols, convoys and their fights.
//!
//! A group is a vehicle of the fleet with its crew, or people on foot, or
//! both. Everybody has a side (`garrison`, `rust`) and fights only whom his
//! side fights; `hostile` says whether the group fights the player. The
//! parts of the module:
//!
//! - `squads.rs`: the groups, the calls of the other parts, rays and hits,
//!   what the page reads;
//! - `squads/ai.rs`: what people and crews do (cover, bursts, circling,
//!   falling back, giving up);
//! - `squads/fire.rs`: bullets and rockets in flight, blasts, the player's
//!   turret;
//! - `squads/convoy.rs`: the story «Конвой»;
//! - `squads/raid.rs`: ambushes on the network's trucks, far and near;
//! - `squads/patrol.rs`: the garrison's rounds;
//! - `squads/setup.rs`: the debugger's starts.
//!
//! The numbers are in `data/mvp-squads.json`. Shots fly and hit here
//! (ADR 0001): the page draws bullets, flashes and dust from
//! [`World::squads_array`]. Decided by the agent, Лёша не смотрел.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, add, dist, dot, mad, norm, scale, sub};
use super::super::noise::{hash3, unit};
use super::super::places::{Frame, Solid};
use super::super::terrain::MOON_CENTER;
use super::Region;
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

mod ai;
mod convoy;
mod fire;
mod jack;
mod patrol;
mod raid;
mod setup;

pub use fire::{Bullet, Event};
pub(crate) use raid::boxes;

/// The debugger's starts of this part: at the garrison's board; in the
/// armoured car before the ambush (gunner, driver); after the fight at the
/// wounded truck; a raid on a truck that is going on; a patrol that comes by.
pub const STAGES: &[&str] = &["start", "ambush", "driver", "mend", "raid", "patrol"];

/// The part's data compiled into the core.
pub const SQUADS_JSON: &str = include_str!("../../../data/mvp-squads.json");

/// Numbers of one person and of one bullet in [`World::squads_array`].
pub const MAN: usize = 16;
pub const SHOT: usize = 12;
pub const EVENT: usize = 12;

/// The radius of a person for a shot, metres.
pub const MAN_R: f64 = 0.36;

// ---------------------------------------------------------------- the data

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct MenDef {
    pub hp: BTreeMap<String, i64>,
    pub run: f64,
    pub walk: f64,
    pub see: f64,
    pub hear: f64,
    /// Seconds a lost enemy is remembered.
    pub memory: f64,
    pub rise: f64,
    pub aim: [f64; 2],
    pub hide: [f64; 2],
    pub peeks: u32,
    pub cover_r: f64,
    pub ideal: f64,
    /// The part of a bullet's damage that the player on foot takes: he is
    /// alone against five.
    pub hurt: f64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
#[serde(default)]
pub struct GunDef {
    pub dmg: i64,
    pub rate: f64,
    pub burst: [u32; 2],
    pub range: f64,
    pub speed: f64,
    /// Degrees.
    pub spread: f64,
    pub radius: f64,
    pub reload: f64,
    /// Needles of one shot and how wide they fan, degrees.
    pub pellets: u32,
    pub fan: f64,
    /// The distance that its owner likes, and the farthest he fires from
    /// (0: the group's own, any).
    pub ideal: f64,
    pub near: f64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
#[serde(default)]
pub struct TurretAi {
    pub slew: f64,
    pub burst: [u32; 2],
    pub pause: [f64; 2],
    pub spread: f64,
    pub lead: f64,
    /// Bullets fly so many times faster than the vehicle's data says.
    pub k_speed: f64,
    /// Metres added to people for the player's own turret.
    pub k_player_r: f64,
    /// A gunner shoots so many times wider at a man on foot: a small mark
    /// from a car that never stands.
    pub foot: f64,
    pub hot: f64,
    pub cool: f64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
#[serde(default)]
pub struct CarAi {
    pub ring: [f64; 2],
    pub v: f64,
    pub chase_v: f64,
    pub flee_v: f64,
    pub stand: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ConvoyDef {
    pub car: String,
    pub site: String,
    pub from: String,
    pub to: String,
    pub road: String,
    pub speed: f64,
    pub a_at: f64,
    pub b_road: String,
    pub b_at: f64,
    pub trigger: f64,
    pub far: f64,
    pub near: f64,
    pub alone_s: f64,
    pub fight_s: f64,
    /// The stores that load the trucks, and what they ask of them.
    pub stores: Vec<String>,
    pub load: Vec<Vec<String>>,
    pub pay_crate: i64,
    pub pay_lost: i64,
    pub apc_out: Vec<[f64; 2]>,
    /// And back from the gate to its place.
    #[serde(default)]
    pub apc_in: Vec<[f64; 2]>,
    #[serde(default)]
    pub jack: jack::JackDef,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RaidDef {
    pub first_s: f64,
    pub every_s: [f64; 2],
    pub rest_s: f64,
    pub near: f64,
    pub warn_s: f64,
    pub roads: Vec<String>,
    pub rob_s: f64,
    pub crates: i64,
    pub fight_s: f64,
    pub turn_s: f64,
    pub patrol_v: f64,
    pub rep_help: i64,
    pub rep_save: i64,
    /// What the garrison pays the one who beat a raid off: for the fight and
    /// for every crate that stayed on the truck.
    pub pay_save: i64,
    pub pay_crate: i64,
    /// What the raiders give their helper for a crate.
    pub share: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct PatrolDef {
    pub id: String,
    pub name: String,
    pub nodes: Vec<String>,
    pub v: f64,
    pub stop_s: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct SiteDef {
    pub id: String,
    pub road: String,
    pub name: String,
    /// Metres along the road, and the raiders' side of it (+1 right).
    pub at: f64,
    pub side: f64,
    /// x, z, size along x, size along z, height.
    pub rocks: Vec<[f64; 5]>,
    pub posts: Vec<[f64; 2]>,
    pub cars: Vec<[f64; 3]>,
    pub wreck: Option<[f64; 3]>,
}

/// The whole file.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Cfg {
    pub men: MenDef,
    pub guns: BTreeMap<String, GunDef>,
    /// What the sides carry: side → gun → its share.
    pub arms: BTreeMap<String, BTreeMap<String, f64>>,
    pub turret: TurretAi,
    pub car: CarAi,
    pub names: BTreeMap<String, Vec<String>>,
    pub convoy: ConvoyDef,
    pub raids: RaidDef,
    pub patrols: Vec<PatrolDef>,
    pub sites: Vec<SiteDef>,
}

// ---------------------------------------------------------------- the state

/// Whose people they are.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord)]
pub enum Side {
    #[default]
    Garrison,
    Rust,
}

impl Side {
    pub fn key(self) -> &'static str {
        match self {
            Side::Garrison => "garrison",
            Side::Rust => "rust",
        }
    }
}

/// What a group is told to do.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum SquadOrder {
    /// Stay where they are and fight what they see.
    #[default]
    Hold,
    /// Along a line of district points at most at this speed (m/s), by their
    /// vehicle or on foot; then stay.
    Go(Vec<[f64; 2]>, f64),
    /// After the player until told otherwise.
    Chase,
    /// Out of the world when nobody looks.
    Leave,
}

#[cfg(test)]
/// What the other parts may know of a group.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct SquadView {
    pub pos: V3,
    pub alive: usize,
    /// Somebody of the group sees the player now.
    pub sees: bool,
    /// Metres to the player.
    pub dist: f64,
    /// The number of the group's vehicle in the fleet.
    pub car: Option<usize>,
}

/// How a person stands (the number the page gets).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Pose {
    /// Inside a closed vehicle.
    #[default]
    Inside = 0,
    Stand = 1,
    Walk = 2,
    Run = 3,
    Crouch = 4,
    Aim = 5,
    AimLow = 6,
    Down = 7,
    GiveUp = 8,
    /// In an open vehicle's seat, and at its gun.
    Sit = 9,
    Gunner = 10,
    Carry = 11,
}

/// What a person is busy with.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    /// In a seat.
    Seat,
    #[default]
    Idle,
    /// On the way along his path.
    Move,
    Hide,
    Rise,
    Aim,
    Burst,
    /// Back behind the cover.
    Duck,
    /// Away from the fight.
    Flee,
    /// To a vehicle's door.
    Board,
    /// To the truck's crates, taking one, back with it.
    Loot,
    GiveUp,
    Down,
    /// Out of the world (fled).
    Gone,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Gun {
    #[default]
    Carbine,
    Launcher,
    Shotgun,
    Smg,
    Rifle,
}

impl Gun {
    pub fn key(self) -> &'static str {
        match self {
            Gun::Carbine => "carbine",
            Gun::Launcher => "launcher",
            Gun::Shotgun => "shotgun",
            Gun::Smg => "smg",
            Gun::Rifle => "rifle",
        }
    }
    pub fn of(key: &str) -> Gun {
        match key {
            "launcher" => Gun::Launcher,
            "shotgun" => Gun::Shotgun,
            "smg" => Gun::Smg,
            "rifle" => Gun::Rifle,
            _ => Gun::Carbine,
        }
    }
    /// What its bullet is for the page: 0 carbine, 1 rocket, 2 and 3 are the
    /// turrets', 4 shotgun, 5 submachine gun, 6 rifle.
    pub fn bullet(self) -> u8 {
        match self {
            Gun::Carbine => 0,
            Gun::Launcher => 1,
            Gun::Shotgun => 4,
            Gun::Smg => 5,
            Gun::Rifle => 6,
        }
    }
}

/// Whom somebody fights.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Foe {
    Player,
    /// A group's number and the person's in it.
    Man(u32, usize),
    /// A vehicle's number in the fleet.
    Car(usize),
}

/// A place to hide and a place to shoot from beside it.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Cover {
    pub hide: [f64; 2],
    pub fire: [f64; 2],
    /// Low enough to shoot over it: rise instead of a step aside.
    pub low: bool,
}

/// A person of a group.
#[derive(Clone, Debug, Default)]
pub struct Man {
    pub name: String,
    pub hp: i64,
    pub hp_max: i64,
    pub gun: Gun,
    /// The feet: district point and system position.
    pub at: [f64; 2],
    pub pos: V3,
    pub vel: V3,
    pub yaw: f64,
    pub pitch: f64,
    pub pose: Pose,
    pub phase: Phase,
    pub until: f64,
    /// The seat he rides in; past the vehicle's own seats he is inside.
    pub seat: Option<usize>,
    pub path: Vec<[f64; 2]>,
    pub cover: Option<Cover>,
    pub foe: Option<Foe>,
    pub seen_t: f64,
    pub seen_at: V3,
    pub sees: bool,
    pub next_look: f64,
    pub next_shot: f64,
    pub burst: u32,
    pub peeks: u32,
    /// The launcher is loaded again at this time.
    pub loaded: f64,
    pub hit_t: f64,
    pub down_t: f64,
    /// A crate on his hands.
    pub crate_of: Option<String>,
    /// When he noticed the enemy he fights now.
    pub fresh: f64,
    /// Seconds his cover has not covered him.
    pub bare: f64,
    /// His gun is not on him: handed over, or it lies beside him.
    pub disarmed: bool,
    /// Blind and deaf until then (a flash).
    pub stun: f64,
    /// The seat he came in.
    pub home: Option<usize>,
}

impl Man {
    pub fn up(&self) -> bool {
        self.phase != Phase::Down
    }
    /// Able and willing to fight.
    pub fn fights(&self) -> bool {
        !matches!(self.phase, Phase::Down | Phase::GiveUp | Phase::Gone)
    }
    pub fn low(&self) -> bool {
        matches!(
            self.pose,
            Pose::Crouch | Pose::AimLow | Pose::Down | Pose::GiveUp
        )
    }
    pub fn tall(&self) -> f64 {
        match self.pose {
            Pose::Down => 0.45,
            Pose::Crouch | Pose::AimLow | Pose::GiveUp => 1.12,
            _ => 1.8,
        }
    }
    pub fn eye(&self) -> f64 {
        if self.low() { 1.0 } else { 1.58 }
    }
}

/// What the crew does with its vehicle in a fight.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Wheel {
    /// Round the enemy: +1 or −1.
    pub dir: f64,
    pub ring: f64,
    pub plan: f64,
    pub stuck: f64,
}

/// A group.
#[derive(Clone, Debug, Default)]
pub struct Squad {
    pub n: u32,
    pub id: String,
    pub side: Side,
    pub hostile: bool,
    /// Groups of one band share their courage.
    pub band: u32,
    pub what: String,
    pub car: Option<usize>,
    pub men: Vec<Man>,
    pub order: SquadOrder,
    /// `calm`, `fight`, `flee`, `down`.
    pub state: String,
    pub since: f64,
    /// Last time somebody saw or heard an enemy.
    pub alarm_t: f64,
    pub alarm_at: V3,
    pub wheel: Wheel,
    pub wrecked: bool,
    pub loot: Vec<String>,
    pub born: f64,
    /// When the order was last put into the vehicle's hands.
    pub sent: bool,
    pub lost_t: f64,
    /// The crew does not drive by itself in a fight (a convoy, the player's
    /// own vehicle).
    pub keep: bool,
    /// They lie in wait: no move, no shot, until somebody finds them.
    pub quiet: bool,
}

impl Squad {
    pub fn alive(&self) -> usize {
        self.men.iter().filter(|m| m.fights()).count()
    }
    pub fn seated(&self, seat: usize) -> Option<usize> {
        self.men
            .iter()
            .position(|m| m.fights() && m.seat == Some(seat))
    }
    pub fn on_foot(&self) -> usize {
        self.men
            .iter()
            .filter(|m| m.fights() && m.seat.is_none())
            .count()
    }
}

/// An ambush place with its rocks as boxes in a level frame.
#[derive(Clone, Debug, Default)]
pub struct Site {
    pub def: SiteDef,
    pub centre: [f64; 2],
    pub frame: Frame,
    pub rocks: Vec<Solid>,
    pub r: f64,
}

/// Everything of the war for the roads.
#[derive(Clone, Debug, Default)]
pub struct Squads {
    pub cfg: Cfg,
    pub sites: Vec<Site>,
    pub groups: Vec<Squad>,
    pub bullets: Vec<Bullet>,
    pub events: Vec<Event>,
    pub next: u32,
    pub next_event: u32,
    pub dice: i64,
    /// Trucks that raiders shoot at and rob, by fleet number.
    pub prey: Vec<usize>,
    /// The player's gun is too hot until it cools down.
    pub hot: bool,
    pub convoy: convoy::Convoy,
    pub raids: Vec<raid::Raid>,
    pub raid_next: f64,
    /// When the rested band looks at the roads again.
    pub raid_look: f64,
    pub site_rest: BTreeMap<String, f64>,
    pub patrols: Vec<patrol::Patrol>,
    pub hits: u64,
    /// The player's speed on foot.
    pub eye_v: V3,
    pub eye_was: Option<V3>,
}

impl Squads {
    pub fn new(_seed: u64, r: &Region) -> Squads {
        let cfg: Cfg = serde_json::from_str(SQUADS_JSON).expect("data/mvp-squads.json parses");
        let mut s = Squads {
            raid_next: cfg.raids.first_s,
            ..Squads::default()
        };
        for d in &cfg.sites {
            let Some(i) = r.roads.index(&d.road) else {
                continue;
            };
            let p = r.roads.list[i].pose(d.at);
            let h = p.h;
            let frame = r.geo.frame_at(p.x, p.z, h, 0.0);
            s.sites.push(Site {
                centre: [p.x, p.z],
                frame,
                r: 90.0,
                rocks: Vec::new(),
                def: d.clone(),
            });
        }
        s.cfg = cfg;
        s
    }

    pub(crate) fn group(&self, id: &str) -> Option<usize> {
        self.groups.iter().position(|g| g.id == id)
    }
    pub(crate) fn by_n(&self, n: u32) -> Option<usize> {
        self.groups.iter().position(|g| g.n == n)
    }
}

/// The part's own data for the page (`region().squads`).
pub fn fixed() -> Value {
    serde_json::from_str(SQUADS_JSON).unwrap_or(Value::Null)
}

/// `squad:<group>/<member>` as its two numbers.
fn man_of(target: &str) -> Option<(&str, usize)> {
    let (g, m) = target.strip_prefix("squad:")?.split_once('/')?;
    Some((g, m.parse().ok()?))
}

/// A ray against a person: a cylinder of radius `r` and height `h` that
/// stands on `feet` along `up`.
pub(crate) fn ray_man(o: V3, d: V3, feet: V3, up: V3, h: f64, r: f64, max: f64) -> Option<f64> {
    let rel = sub(o, feet);
    let (ou, du) = (dot(rel, up), dot(d, up));
    let op = mad(rel, up, -ou);
    let dp = mad(d, up, -du);
    let a = dot(dp, dp);
    if a < 1e-9 {
        return None;
    }
    let (b, c) = (dot(op, dp), dot(op, op) - r * r);
    let disc = b * b - a * c;
    if disc < 0.0 {
        return None;
    }
    let s = disc.sqrt();
    for t in [(-b - s) / a, (-b + s) / a] {
        if t < 0.0 || t > max {
            continue;
        }
        let y = ou + du * t;
        if (0.0..=h).contains(&y) {
            return Some(t);
        }
    }
    None
}

/// Up at a point of the moon.
fn up_at(p: V3) -> V3 {
    norm(sub(p, MOON_CENTER))
}

fn d2(a: [f64; 2], b: [f64; 2]) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}

/// The yaw of the way from `a` to `b` (0 north, + left).
fn yaw_to(a: [f64; 2], b: [f64; 2]) -> f64 {
    (-(b[0] - a[0])).atan2(-(b[1] - a[1]))
}

/// The unit vector of a yaw.
fn dir2(yaw: f64) -> [f64; 2] {
    [-yaw.sin(), -yaw.cos()]
}

fn wrap(a: f64) -> f64 {
    use std::f64::consts::{PI, TAU};
    (a + PI).rem_euclid(TAU) - PI
}

impl World {
    // ----- small helpers -----

    /// A number in 0..1: the next throw of the part's own dice.
    fn squad_roll(&mut self) -> f64 {
        let s = &mut self.region.squads;
        s.dice += 1;
        unit(hash3(self.seed ^ 0x5A0A_D511, s.dice, 7, 3), 1)
    }
    fn squad_between(&mut self, r: [f64; 2]) -> f64 {
        r[0] + (r[1] - r[0]) * self.squad_roll()
    }

    /// The system point of a district point on the ground.
    fn squad_ground(&self, at: [f64; 2]) -> V3 {
        self.region.geo.point(&self.terrain, at[0], at[1], 0.0)
    }

    /// The rocks stand on the ground: done once, when the terrain has its
    /// roads (the first tick).
    fn squads_rocks(&mut self) {
        if self
            .region
            .squads
            .sites
            .first()
            .is_none_or(|s| !s.rocks.is_empty())
        {
            return;
        }
        for k in 0..self.region.squads.sites.len() {
            let s = self.region.squads.sites[k].clone();
            let mut rocks = Vec::new();
            for (i, q) in s.def.rocks.iter().enumerate() {
                let p = s.frame.to_local(self.squad_ground([q[0], q[1]]));
                rocks.push(Solid {
                    id: format!("{}/{i}", s.def.id),
                    kind: "rock".into(),
                    min: [p[0] - q[2] * 0.5, p[1] - 0.6, p[2] - q[3] * 0.5],
                    max: [p[0] + q[2] * 0.5, p[1] + q[4], p[2] + q[3] * 0.5],
                });
            }
            self.region.squads.sites[k].rocks = rocks;
        }
    }

    /// The rocks near a point as boxes in a level frame, for the wheels
    /// (`vehicle.rs`, `fleet_near`).
    pub(crate) fn squads_solids(&self, p: V3, r: f64) -> Option<(Frame, Vec<(V3, V3)>)> {
        let s = self
            .region
            .squads
            .sites
            .iter()
            .find(|s| dist(s.frame.origin, p) < s.r + r)?;
        let l = s.frame.to_local(p);
        let list: Vec<(V3, V3)> = s
            .rocks
            .iter()
            .filter(|b| {
                b.max[0] > l[0] - r
                    && b.min[0] < l[0] + r
                    && b.max[2] > l[2] - r
                    && b.min[2] < l[2] + r
            })
            .map(|b| (b.min, b.max))
            .collect();
        (!list.is_empty()).then(|| (s.frame.clone(), list))
    }

    /// Where the player is for a fight: the eyes, or `None` when he is not in
    /// the open world (in the ship, asleep, no body yet).
    fn squad_player(&self) -> Option<V3> {
        let p = &self.region.person;
        if p.aboard || p.mode == 1 || self.fight.fighter.health <= 0 {
            return None;
        }
        p.eyes
    }

    /// Metres from a point to the player (far away when there is none).
    fn squad_far_from_player(&self, p: V3) -> f64 {
        self.region.person.eyes.map_or(1e9, |e| dist(e, p))
    }

    // ----- calls of the other parts -----

    /// Bring a group of `n` armed people into the world at a district point:
    /// `side` is `garrison` or `rust`, `car` the kind of vehicle they ride
    /// in, or "" on foot. The group's id. It fights only who its side fights;
    /// `hostile`: it fights the player from the start.
    pub(crate) fn squad_spawn(
        &mut self,
        side: &str,
        car: &str,
        n: usize,
        at: [f64; 2],
        yaw: f64,
        hostile: bool,
    ) -> String {
        let garrison = side != "rust";
        let i = (!car.is_empty()).then(|| {
            let (livery, owner) = match (garrison, car) {
                (false, _) => ("rust", "raiders"),
                (true, "rover") => ("guard", "garrison"),
                (true, _) => ("patrol", "garrison"),
            };
            let i = self.fleet_spawn(car, livery, owner, at[0], at[1], yaw);
            let c = &mut self.region.fleet.cars[i];
            c.engine = true;
            c.locked = garrison;
            i
        });
        self.squad_make(
            if garrison { Side::Garrison } else { Side::Rust },
            i,
            n,
            at,
            yaw,
            hostile,
        )
    }

    /// A group in a vehicle that is already there (or on foot).
    fn squad_make(
        &mut self,
        side: Side,
        car: Option<usize>,
        n: usize,
        at: [f64; 2],
        yaw: f64,
        hostile: bool,
    ) -> String {
        self.region.squads.next += 1;
        let num = self.region.squads.next;
        let id = format!("g{num}");
        let hp = self
            .region
            .squads
            .cfg
            .men
            .hp
            .get(side.key())
            .copied()
            .unwrap_or(60);
        let names = self
            .region
            .squads
            .cfg
            .names
            .get(side.key())
            .cloned()
            .unwrap_or_default();
        let t = self.t;
        let mut men = Vec::new();
        for k in 0..n {
            let pick = (self.squad_roll() * names.len().max(1) as f64) as usize;
            let name = names
                .get((pick + k) % names.len().max(1))
                .cloned()
                .unwrap_or_default();
            // On foot in two short rows behind the point.
            let (f, r) = (dir2(yaw), dir2(yaw - std::f64::consts::FRAC_PI_2));
            let (a, b) = ((k % 3) as f64 * 1.5 - 1.5, (k / 3) as f64 * -1.6);
            let p = [at[0] + r[0] * a + f[0] * b, at[1] + r[1] * a + f[1] * b];
            men.push(Man {
                name,
                gun: self.squad_arm(side, num, k),
                hp,
                hp_max: hp,
                at: p,
                pos: self.squad_ground(p),
                yaw,
                pose: Pose::Stand,
                phase: if car.is_some() {
                    Phase::Seat
                } else {
                    Phase::Idle
                },
                seat: car.map(|_| k),
                home: car.map(|_| k),
                hit_t: -1e9,
                seen_t: -1e9,
                next_look: t + 0.05 * k as f64,
                ..Man::default()
            });
        }
        let g = Squad {
            n: num,
            id: id.clone(),
            side,
            hostile,
            band: num,
            car,
            men,
            state: "calm".into(),
            since: t,
            born: t,
            alarm_t: -1e9,
            sent: true,
            wheel: Wheel {
                dir: if num % 2 == 0 { 1.0 } else { -1.0 },
                ring: 58.0,
                ..Wheel::default()
            },
            ..Squad::default()
        };
        self.region.squads.groups.push(g);
        self.squad_seats(self.region.squads.groups.len() - 1);
        self.fact(
            "squad_spawn",
            json!({"group": id, "side": side.key(), "n": n, "x": at[0], "z": at[1],
                "car": car.map(|i| self.region.fleet.cars[i].id.clone())}),
        );
        id
    }

    /// What a person of a side carries: by the shares of the data, the same
    /// for the same person of the same world.
    fn squad_arm(&self, side: Side, group: u32, n: usize) -> Gun {
        let Some(list) = self.region.squads.cfg.arms.get(side.key()) else {
            return Gun::Carbine;
        };
        let all: f64 = list.values().sum();
        let h = super::super::noise::hash3(self.seed ^ 0x6A15, i64::from(group), n as i64, 3);
        let mut x = super::super::noise::unit(h, 1) * all;
        for (k, w) in list {
            x -= w;
            if x < 0.0 {
                return Gun::of(k);
            }
        }
        Gun::Carbine
    }

    /// Somebody's gun falls beside him.
    fn squad_drop(&mut self, k: usize, n: usize) {
        let (gun, side, pos, num) = {
            let g = &mut self.region.squads.groups[k];
            let Some(m) = g.men.get_mut(n).filter(|m| !m.disarmed) else {
                return;
            };
            m.disarmed = true;
            (m.gun, g.side, m.pos, g.n)
        };
        // A tube is empty after its rocket: nobody bends for it.
        if gun != Gun::Launcher {
            let seed = u64::from(num) * 31 + n as u64;
            self.arms_drop(gun.key(), side.key(), pos, seed);
        }
    }

    /// A flash took somebody's sight.
    pub(crate) fn squad_stun(&mut self, target: &str, until: f64) {
        let Some((g, n)) = man_of(target) else { return };
        let Some(k) = self.region.squads.group(g) else {
            return;
        };
        if let Some(m) = self.region.squads.groups[k].men.get_mut(n) {
            m.stun = until;
            m.sees = false;
            m.crate_of = None;
        }
    }

    /// A shot of the player that these people hear: they know where from.
    pub(crate) fn squads_hear(&mut self, p: V3, heard: f64) {
        let t = self.t;
        for g in self.region.squads.groups.iter_mut() {
            if g.quiet || (g.side == Side::Garrison && !g.hostile) || t - g.alarm_t < 1.0 {
                continue;
            }
            if g.men.iter().any(|m| m.fights() && dist(m.pos, p) < heard) {
                g.alarm_t = t;
                g.alarm_at = p;
            }
        }
    }

    /// The labels of the crew in the vehicle's seats, and where the riders are.
    fn squad_seats(&mut self, k: usize) {
        let g = &self.region.squads.groups[k];
        let Some(i) = g.car else { return };
        let Some(d) = self.fleet_def(i).cloned() else {
            return;
        };
        let (yaw, c) = (self.fleet_at(i).1, &self.region.fleet.cars[i]);
        let open = c.kind == "buggy";
        let (vel, turret) = (c.vel, c.turret);
        let mut seat_at = Vec::new();
        for m in &g.men {
            let l = m
                .seat
                .and_then(|s| d.seats.get(s))
                .map_or([0.0, 0.5, 1.0], |s| [s.eye[0], s.eye[1] - 0.72, s.eye[2]]);
            seat_at.push(c.to_system(l));
        }
        let geo = self.region.geo.clone();
        let g = &mut self.region.squads.groups[k];
        let mut labels: Vec<(usize, String)> = Vec::new();
        for (m, p) in g.men.iter_mut().zip(seat_at) {
            let Some(s) = m
                .seat
                .filter(|_| !matches!(m.phase, Phase::Down | Phase::Gone))
            else {
                continue;
            };
            if s < d.seats.len() {
                labels.push((s, m.name.clone()));
            }
            m.pos = p;
            m.at = geo.xz(p);
            m.vel = vel;
            m.pose = match (open, s) {
                (true, 1) => Pose::Gunner,
                (true, 0) => Pose::Sit,
                _ => Pose::Inside,
            };
            m.yaw = if s == 1 { yaw + turret[0] } else { yaw };
            m.pitch = if s == 1 { turret[1] } else { 0.0 };
        }
        let c = &mut self.region.fleet.cars[i];
        for (s, x) in c.seats.iter_mut().enumerate() {
            if x == "player" {
                continue;
            }
            *x = labels
                .iter()
                .find(|l| l.0 == s)
                .map_or(String::new(), |l| l.1.clone());
        }
    }

    pub(crate) fn squad_order(&mut self, id: &str, order: SquadOrder) {
        if let Some(k) = self.region.squads.group(id) {
            let g = &mut self.region.squads.groups[k];
            g.order = order;
            g.sent = false;
        }
    }

    /// Does the group fight the player (true), or hold its fire?
    pub(crate) fn squad_hostile(&mut self, id: &str, on: bool) {
        if let Some(k) = self.region.squads.group(id) {
            let t = self.t;
            let g = &mut self.region.squads.groups[k];
            g.hostile = on;
            if !on {
                for m in g.men.iter_mut().filter(|m| m.foe == Some(Foe::Player)) {
                    m.foe = None;
                    m.next_look = t;
                }
            }
        }
    }

    #[cfg(test)]
    pub(crate) fn squad_view(&self, id: &str) -> Option<SquadView> {
        let g = &self.region.squads.groups[self.region.squads.group(id)?];
        let pos = self.squad_centre(g);
        Some(SquadView {
            pos,
            alive: g.alive(),
            sees: g.alive() > 0 && self.squad_sees_player(g),
            dist: self.squad_far_from_player(pos),
            car: g.car,
        })
    }

    /// The middle of a group: its vehicle, or its people.
    fn squad_centre(&self, g: &Squad) -> V3 {
        if let Some(i) = g.car.filter(|_| g.men.iter().any(|m| m.seat.is_some())) {
            return self.region.fleet.cars[i].pos;
        }
        let up: Vec<&Man> = g.men.iter().filter(|m| m.fights()).collect();
        let list: Vec<&Man> = if up.is_empty() {
            g.men.iter().collect()
        } else {
            up
        };
        let Some(first) = list.first() else {
            return g.car.map_or([0.0; 3], |i| self.region.fleet.cars[i].pos);
        };
        let n = list.len() as f64;
        let s = list
            .iter()
            .fold([0.0; 3], |a, m| add(a, sub(m.pos, first.pos)));
        mad(first.pos, s, 1.0 / n)
    }

    #[cfg(test)]
    fn squad_sees_player(&self, g: &Squad) -> bool {
        let Some(e) = self.squad_player() else {
            return false;
        };
        let from = match g.car.filter(|_| g.men.iter().any(|m| m.seat.is_some())) {
            Some(i) => {
                let c = &self.region.fleet.cars[i];
                mad(c.pos, c.up(), 2.2)
            }
            None => match g.men.iter().find(|m| m.fights()) {
                Some(m) => mad(m.pos, up_at(m.pos), 1.6),
                None => return false,
            },
        };
        let d = sub(e, from);
        let l = super::super::math::len(d);
        l < self.region.squads.cfg.men.see
            && self
                .wall_ray(from, scale(d, 1.0 / l.max(1e-9)), (l - 0.8).max(0.1))
                .is_none()
    }

    /// The person (or a rock) that a ray meets first: (metres,
    /// `squad:<group>/<member>` or `rock:<site>/<n>`).
    pub(crate) fn squads_ray(&self, o: V3, d: V3, max: f64, skip: &str) -> Option<(f64, String)> {
        let sq = &self.region.squads;
        let mut best = max;
        let mut hit: Option<(u32, usize)> = None;
        let own = man_of(skip);
        for g in &sq.groups {
            for (n, m) in g.men.iter().enumerate() {
                if m.seat.is_some() || matches!(m.phase, Phase::Down | Phase::Gone) {
                    continue;
                }
                if own.is_some_and(|(a, b)| a == g.id && b == n) {
                    continue;
                }
                let rel = sub(m.pos, o);
                let along = dot(rel, d);
                if along < -3.0 || along > best + 3.0 {
                    continue;
                }
                let up = up_at(m.pos);
                if let Some(t) = ray_man(o, d, m.pos, up, m.tall(), MAN_R, best) {
                    best = t;
                    hit = Some((g.n, n));
                }
            }
        }
        let mut out = hit.map(|(g, n)| (best, format!("squad:g{g}/{n}")));
        for s in &sq.sites {
            if dist(s.frame.origin, o) > s.r + best {
                continue;
            }
            let (lo, ld) = (s.frame.to_local(o), s.frame.dir_to_local(d));
            if let Some(t) = super::super::fight::ray_solids(&s.rocks, lo, ld, best)
                && t > 1e-6
                && t < best
            {
                best = t;
                out = Some((t, format!("rock:{}", s.def.id)));
            }
        }
        out
    }

    /// A person was hit.
    pub(crate) fn squads_hit(&mut self, target: &str, dmg: i64, at: V3, by: &str) {
        let Some((g, n)) = man_of(target) else { return };
        let Some(k) = self.region.squads.group(g) else {
            return;
        };
        self.squad_wound(k, n, dmg, at, by);
    }

    /// Damage to one person; `by` is `player` or somebody's name.
    fn squad_wound(&mut self, k: usize, n: usize, dmg: i64, at: V3, by: &str) {
        let t = self.t;
        let Some(m) = self.region.squads.groups[k].men.get(n) else {
            return;
        };
        if matches!(m.phase, Phase::Down | Phase::Gone) {
            return;
        }
        // A shot into the helmet does more.
        let high = dot(sub(at, m.pos), up_at(m.pos)) / m.tall().max(0.5);
        let dmg = if high > 0.86 { dmg * 2 } else { dmg }.max(1);
        let (side, id) = {
            let g = &self.region.squads.groups[k];
            (g.side, g.id.clone())
        };
        let m = &mut self.region.squads.groups[k].men[n];
        let gave_up = m.phase == Phase::GiveUp;
        m.hp = (m.hp - dmg).max(0);
        m.hit_t = t;
        let (hp, name, pos) = (m.hp, m.name.clone(), m.pos);
        let down = hp == 0;
        if down {
            m.phase = Phase::Down;
            m.down_t = t;
            m.vel = [0.0; 3];
            m.path.clear();
            m.pose = Pose::Down;
            if m.seat.take().is_some() {
                // Out of the seat, beside the vehicle.
                m.at = self.region.geo.xz(m.pos);
            }
        }
        if by == "player" && side == Side::Rust {
            self.region.squads.hits += 1;
        }
        self.fact(
            "npc_hit",
            json!({"npc": format!("{id}/{n}"), "name": name, "damage": dmg, "health": hp, "at": at, "by": by}),
        );
        {
            let g = &mut self.region.squads.groups[k];
            g.alarm_t = t;
            if by == "player" && side == Side::Rust {
                g.hostile = true;
            }
        }
        if down {
            let xz = self.region.geo.xz(pos);
            let p = self.squad_ground(xz);
            self.region.squads.groups[k].men[n].pos = p;
            self.squad_drop(k, n);
            let (what, set) = match side {
                Side::Rust => ("налётчик", "raider"),
                Side::Garrison => ("боец гарнизона", "soldier"),
            };
            let yaw = self.region.squads.groups[k].men[n].yaw;
            self.folk_fallen(
                &format!("squad:{id}/{n}"),
                &format!("{name}, {what}"),
                set,
                p,
                yaw,
            );
            self.squad_event(fire::BODY, at, up_at(at), 0, side, by == "player");
            self.fact(
                "squad_down",
                json!({"group": id, "n": n, "name": name, "side": side.key(), "by": by}),
            );
        }
        if by == "player" {
            self.squad_blame(k, side, down, gave_up, at);
        }
    }

    /// What the sides think of the player's shot.
    fn squad_blame(&mut self, k: usize, side: Side, down: bool, gave_up: bool, at: V3) {
        match side {
            Side::Rust => {
                if gave_up {
                    if down {
                        self.law_crime("murder", "garrison", at, "застрелен сдавшийся");
                    }
                } else if down {
                    let n = self.region.squads.cfg.raids.rep_help;
                    self.law_rep("garrison", n, "сбит налётчик");
                    self.law_rep("rust", -n * 2, "застрелен свой");
                }
            }
            Side::Garrison => {
                let kind = if down { "murder" } else { "wound" };
                self.law_crime(kind, "garrison", at, "стрельба по гарнизону");
                self.raid_join(None);
                let band = self.region.squads.groups[k].band;
                for g in self.region.squads.groups.iter_mut() {
                    if g.band == band {
                        g.hostile = true;
                    }
                }
            }
        }
    }

    // ----- the clock -----

    pub(crate) fn squads_tick(&mut self, dt: f64) {
        self.squads_rocks();
        // The player's own speed on foot: shots lead it.
        let e = self.region.person.eyes;
        let s = &mut self.region.squads;
        if let (Some(a), Some(b)) = (s.eye_was, e) {
            let v = scale(sub(b, a), 1.0 / dt.max(1e-3));
            let v = if super::super::math::len(v) < 14.0 {
                v
            } else {
                [0.0; 3]
            };
            s.eye_v = add(scale(s.eye_v, 0.8), scale(v, 0.2));
        }
        s.eye_was = e;
        self.squad_player_gun();
        self.convoy_tick(dt);
        self.raids_tick(dt);
        self.patrols_tick(dt);
        self.squads_think(dt);
        self.squads_fly(dt);
        self.squads_sweep();
    }

    /// Bodies stay a while, then go when nobody looks; empty groups too.
    fn squads_sweep(&mut self) {
        let t = self.t;
        let mut k = 0;
        while k < self.region.squads.groups.len() {
            let g = &self.region.squads.groups[k];
            let over = !g.men.iter().any(Man::fights);
            let since = g
                .men
                .iter()
                .map(|m| m.down_t)
                .fold(g.since, f64::max)
                .max(g.born);
            let far = g
                .men
                .iter()
                .map(|m| self.squad_far_from_player(m.pos))
                .fold(1e9, f64::min);
            let old = over && ((t - since > 150.0 && far > 140.0) || t - since > 900.0);
            if old {
                let g = self.region.squads.groups.remove(k);
                if let Some(i) = g.car
                    && self.squad_far_from_player(self.region.fleet.cars[i].pos) > 140.0
                {
                    self.squad_free_car(i);
                }
                continue;
            }
            k += 1;
        }
    }

    /// The vehicle of a group that is no more: out of the world.
    pub(crate) fn squad_free_car(&mut self, i: usize) {
        self.guest_drop(i);
        for s in self.region.fleet.cars[i].seats.iter_mut() {
            if s != "player" {
                s.clear();
            }
        }
        let c = &mut self.region.fleet.cars[i];
        let ours = c.id.starts_with("sp_");
        if !ours && !c.id.starts_with("nv") {
            return;
        }
        // Crates that are still on our truck go back into a store, or they
        // burnt with it.
        if ours {
            let burnt = c.wreck;
            let load: Vec<String> = c.load.iter_mut().filter_map(Option::take).collect();
            for good in load {
                if burnt {
                    self.fact(
                        "cargo_lost",
                        json!({"good": good, "units": 1, "by": "сгорел с грузовиком"}),
                    );
                } else {
                    self.squad_store("hub", &good, 1, "грузовик вернулся");
                }
            }
        }
        self.fleet_hide(i);
    }

    pub(crate) fn squads_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>> {
        Some(match kind {
            "squad_kit" => self.a_squad_kit(a),
            "squad_mend" => self.a_squad_mend(a),
            "squad_disarm" => self.a_squad_disarm(a),
            "squad_rob" => self.a_squad_rob(a),
            _ => return self.jack_act(kind, a),
        })
    }

    // ----- the page's side -----

    pub(crate) fn squads_json(&self) -> Value {
        let s = &self.region.squads;
        let groups: Vec<Value> = s
            .groups
            .iter()
            .map(|g| {
                let xz = self.region.geo.xz(self.squad_centre(g));
                let men: Vec<Value> = g
                    .men
                    .iter()
                    .enumerate()
                    .map(|(n, m)| {
                        json!({"id": n, "name": m.name, "hp": m.hp, "hp_max": m.hp_max,
                            "pose": m.pose as u8, "seat": m.seat, "gun": m.gun.key(),
                            "x": round1(m.at[0]), "z": round1(m.at[1])})
                    })
                    .collect();
                json!({"id": g.id, "n": g.n, "side": g.side.key(), "kind": g.what, "hostile": g.hostile,
                    "car": g.car.map(|i| self.region.fleet.cars[i].id.clone()),
                    "x": round1(xz[0]), "z": round1(xz[1]), "state": g.state,
                    "alive": g.alive(), "members": men})
            })
            .collect();
        json!({
            "groups": groups,
            "convoy": self.convoy_json(),
            "raids": self.raids_json(),
            "patrols": self.patrols_json(),
            "turret": {"hot": s.hot, "hits": s.hits},
        })
    }

    /// Everything that moves fast, as numbers: `[people, their stride,
    /// bullets, their stride, events, their stride]`, then the three lists
    /// (layout in `cascade_web::MvpWorld::squads`).
    pub fn squads_array(&self) -> Vec<f64> {
        let s = &self.region.squads;
        let eye = self.region.person.eyes;
        let mut out = vec![0.0; 6];
        out[1] = MAN as f64;
        out[3] = SHOT as f64;
        out[5] = EVENT as f64;
        for g in &s.groups {
            for (n, m) in g.men.iter().enumerate() {
                if m.pose == Pose::Inside
                    || m.phase == Phase::Gone
                    || eye.is_some_and(|e| dist(e, m.pos) > 700.0)
                {
                    continue;
                }
                out[0] += 1.0;
                out.extend_from_slice(&[f64::from(g.n), n as f64]);
                out.push(if g.side == Side::Rust { 1.0 } else { 0.0 });
                out.extend_from_slice(&m.pos);
                let gun = f64::from(m.gun as u8);
                let aims = matches!(m.phase, Phase::Aim | Phase::Burst);
                let flags = f64::from(u8::from(aims))
                    + if self.t - m.hit_t < 0.15 { 2.0 } else { 0.0 }
                    + if m.crate_of.is_some() { 4.0 } else { 0.0 }
                    + if m.disarmed { 8.0 } else { 0.0 }
                    + if self.t < m.stun { 16.0 } else { 0.0 };
                out.extend_from_slice(&[
                    m.yaw,
                    m.pitch,
                    f64::from(m.pose as u8),
                    m.hp as f64 / m.hp_max.max(1) as f64,
                    super::super::math::len(m.vel),
                    gun,
                    flags,
                    self.t - m.down_t,
                    m.seat.map_or(-1.0, |v| v as f64),
                    g.car
                        .filter(|_| m.seat.is_some())
                        .map_or(-1.0, |i| i as f64),
                ]);
            }
        }
        for b in &s.bullets {
            out[2] += 1.0;
            out.extend_from_slice(&[f64::from(b.id), f64::from(b.gun)]);
            out.extend_from_slice(&b.pos);
            out.extend_from_slice(&b.dir);
            out.extend_from_slice(&[
                b.speed,
                if b.side == Side::Rust { 1.0 } else { 0.0 },
                f64::from(u8::from(b.player)),
                b.flown,
            ]);
        }
        for e in &s.events {
            out[4] += 1.0;
            out.extend_from_slice(&[f64::from(e.id), f64::from(e.kind)]);
            out.extend_from_slice(&e.at);
            out.extend_from_slice(&e.n);
            out.extend_from_slice(&[
                f64::from(e.gun),
                if e.side == Side::Rust { 1.0 } else { 0.0 },
                f64::from(u8::from(e.player)),
                e.t,
            ]);
        }
        out
    }
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

#[cfg(test)]
mod tests;
