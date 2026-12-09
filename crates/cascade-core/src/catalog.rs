//! The catalog: every kind of thing, how it splits into children, and where
//! its ratings come from.

use std::cell::RefCell;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fmt;

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::rating::Ratings;
use crate::stock::Quantity;
use crate::{Error, Result};

/// The three axes of the cascade.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Axis {
    /// Things: what it is made of.
    Things,
    /// Places: where it is.
    Places,
    /// People and power: who decides.
    People,
}

/// Levels of the cascade, from small to large on each axis.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Level {
    /// Things: alloy, ceramic, fuel.
    Material,
    /// Things: membrane, blade, board.
    Part,
    /// Things: pump, nozzle, valve, shield.
    Component,
    /// Things: engine, reactor, purifier.
    Module,
    /// Things: ship, rover, station.
    Platform,
    /// Places: cabin, hold, workshop.
    Room,
    /// Places: a ship, a station or a farm as a place.
    Object,
    /// Places: city, port, large station.
    Settlement,
    /// Places: a planet or a moon.
    Body,
    /// Places: a star system.
    StarSystem,
    /// Places: jump nodes and the routes between systems.
    JumpNetwork,
    /// Places: all settled space.
    Space,
    /// People: one person, a player or not.
    Person,
    /// People: a ship's crew or a work team.
    Crew,
    /// People: the power in one settlement.
    Authority,
    /// People: companies and guilds.
    Company,
    /// People: factions and fleets.
    Faction,
    /// People: the empire and the other states.
    Empire,
    /// People: the whole civilization, and the aliens.
    Civilization,
}

impl Level {
    /// The axis of this level.
    pub const fn axis(self) -> Axis {
        use Level::*;
        match self {
            Material | Part | Component | Module | Platform => Axis::Things,
            Room | Object | Settlement | Body | StarSystem | JumpNetwork | Space => Axis::Places,
            Person | Crew | Authority | Company | Faction | Empire | Civilization => Axis::People,
        }
    }
}

/// Relative weights: how a parent's stock splits among its slots.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct Share {
    /// Weight for dry mass.
    pub dry: u64,
    /// Weight for water.
    pub water: u64,
    /// Weight for stored energy.
    pub energy: u64,
}

impl Share {
    /// Weights for dry mass, water and energy.
    pub const fn new(dry: u64, water: u64, energy: u64) -> Self {
        Share { dry, water, energy }
    }

    /// The weight for one quantity.
    pub const fn get(&self, quantity: Quantity) -> u64 {
        match quantity {
            Quantity::Dry => self.dry,
            Quantity::Water => self.water,
            Quantity::Energy => self.energy,
        }
    }
}

/// A place for a child inside a kind.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct Slot {
    /// Unique inside the kind. It becomes part of the child's path.
    pub key: String,
    /// Kind of the child.
    pub kind: String,
    /// Weights for the child's part of the parent's stock.
    pub share: Share,
}

/// Where a rating comes from.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum RatingSource {
    /// Leaves only: a whole number in `lo..=hi`, from the seed. Its label is
    /// `estimate`.
    Range { lo: i64, hi: i64 },
    /// Parents only: the sum over the children that have this rating.
    Sum,
    /// Parents only: the smallest value among the children that have this
    /// rating (a bottleneck).
    Min,
    /// Parents only: the value of one child.
    From { slot: String },
    /// Parents only: the part of `of` that is not recovered,
    /// `of × (1 − efficiency / 10 000)`. Both inputs are this kind's own
    /// ratings, listed before this one. Example: water lost per day is the
    /// throughput times the share the purifier does not return.
    Lost { of: String, efficiency: String },
    /// Parents only: `times × of / to`. Both inputs are this kind's own
    /// ratings, listed before this one. Example: a price that follows demand
    /// over supply.
    Ratio { of: String, to: String, times: i64 },
}

/// One rating of a kind.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct RatingSpec {
    /// Name, for example "power_w".
    pub name: String,
    /// Unit, for example "W".
    pub unit: String,
    /// Where the value comes from.
    pub source: RatingSource,
}

/// A kind of thing: its design, its children and its ratings.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct Kind {
    /// Stable id, for example "water_purifier".
    pub id: String,
    /// Name for people, for example "Water purifier".
    pub name: String,
    /// Design (project) and version, for example "WP-1 v1".
    pub design: String,
    /// Level in the cascade. The level also gives the axis.
    pub level: Level,
    /// Children. A kind without slots is a leaf.
    #[serde(default)]
    pub slots: Vec<Slot>,
    /// Ratings.
    #[serde(default)]
    pub ratings: Vec<RatingSpec>,
    /// How far generation may move each share, in per mille: 100 means 10%
    /// up or down.
    #[serde(default)]
    pub jitter_permille: u16,
}

impl Kind {
    /// True if the kind has no children.
    pub fn is_leaf(&self) -> bool {
        self.slots.is_empty()
    }

    /// The rating with this name.
    pub fn rating(&self, name: &str) -> Option<&RatingSpec> {
        self.ratings.iter().find(|r| r.name == name)
    }

    /// The slot with this key.
    pub fn slot(&self, key: &str) -> Option<&Slot> {
        self.slots.iter().find(|s| s.key == key)
    }
}

/// Every kind the world knows. It is checked once, when it is made.
#[derive(Clone, Debug)]
pub struct Catalog {
    kinds: BTreeMap<String, Kind>,
    holds: BTreeMap<String, [bool; 3]>,
    memo: Memo,
}

/// The ratings that a seed gives a kind, kept so that the subtree is made
/// only once. A seed always gives the same ratings, so the memo never goes
/// stale; it is cleared when it grows too large.
#[derive(Clone, Default)]
struct Memo(RefCell<HashMap<String, HashMap<u64, Ratings>>>);

const MEMO_LIMIT: usize = 200_000;

impl fmt::Debug for Memo {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let entries: usize = self.0.borrow().values().map(HashMap::len).sum();
        write!(f, "Memo({entries} entries)")
    }
}

impl Catalog {
    /// Check the kinds and make a catalog.
    pub fn new(kinds: Vec<Kind>) -> Result<Self> {
        let mut map = BTreeMap::new();
        for kind in kinds {
            if kind.id.is_empty() {
                return Err(invalid("a kind has an empty id"));
            }
            let id = kind.id.clone();
            if map.insert(id.clone(), kind).is_some() {
                return Err(invalid(format!("kind `{id}` is defined twice")));
            }
        }
        for kind in map.values() {
            check_kind(&map, kind)?;
        }
        let mut holds = BTreeMap::new();
        let mut open = BTreeSet::new();
        for id in map.keys() {
            holds_of(&map, id, &mut holds, &mut open)?;
        }
        for kind in map.values() {
            for slot in &kind.slots {
                for q in Quantity::ALL {
                    if slot.share.get(q) > 0 && !holds[&slot.kind][q.index()] {
                        return Err(invalid(format!(
                            "slot `{}` of `{}` gets {q:?}, but kind `{}` cannot hold it",
                            slot.key, kind.id, slot.kind
                        )));
                    }
                }
            }
        }
        Ok(Catalog {
            kinds: map,
            holds,
            memo: Memo::default(),
        })
    }

    /// The remembered ratings of a kind made from a seed.
    pub(crate) fn remembered(&self, kind: &str, seed: u64) -> Option<Ratings> {
        self.memo.0.borrow().get(kind)?.get(&seed).cloned()
    }

    /// Remember the ratings of a kind made from a seed.
    pub(crate) fn remember(&self, kind: &str, seed: u64, ratings: &Ratings) {
        let mut memo = self.memo.0.borrow_mut();
        if memo.values().map(HashMap::len).sum::<usize>() >= MEMO_LIMIT {
            memo.clear();
        }
        match memo.get_mut(kind) {
            Some(seeds) => {
                seeds.insert(seed, ratings.clone());
            }
            None => {
                memo.insert(kind.to_owned(), HashMap::from([(seed, ratings.clone())]));
            }
        }
    }

    /// The kind with this id.
    pub fn kind(&self, id: &str) -> Result<&Kind> {
        self.kinds
            .get(id)
            .ok_or_else(|| Error::UnknownKind(id.to_owned()))
    }

    /// True if a node of this kind can hold the quantity. A leaf holds
    /// anything. A parent holds what at least one of its slots takes and can
    /// hold.
    pub fn holds(&self, kind: &str, quantity: Quantity) -> Result<bool> {
        self.holds
            .get(kind)
            .map(|h| h[quantity.index()])
            .ok_or_else(|| Error::UnknownKind(kind.to_owned()))
    }

    /// All kinds, sorted by id.
    pub fn kinds(&self) -> impl Iterator<Item = &Kind> {
        self.kinds.values()
    }
}

fn invalid(message: impl Into<String>) -> Error {
    Error::InvalidCatalog(message.into())
}

fn check_kind(map: &BTreeMap<String, Kind>, kind: &Kind) -> Result<()> {
    let id = &kind.id;
    if kind.jitter_permille > 500 {
        return Err(invalid(format!("`{id}`: jitter above 500 per mille")));
    }
    let mut keys = BTreeSet::new();
    for slot in &kind.slots {
        if slot.key.is_empty() || slot.key.contains('/') {
            return Err(invalid(format!(
                "`{id}`: a slot key must not be empty and must not contain '/'"
            )));
        }
        if !keys.insert(slot.key.as_str()) {
            return Err(invalid(format!(
                "`{id}`: slot `{}` is defined twice",
                slot.key
            )));
        }
        if !map.contains_key(&slot.kind) {
            return Err(invalid(format!(
                "`{id}`: slot `{}` has unknown kind `{}`",
                slot.key, slot.kind
            )));
        }
    }
    let mut names = BTreeSet::new();
    for spec in &kind.ratings {
        let name = &spec.name;
        if names.contains(name.as_str()) {
            return Err(invalid(format!("`{id}`: rating `{name}` is defined twice")));
        }
        let earlier = |input: &String| -> Result<()> {
            if names.contains(input.as_str()) {
                Ok(())
            } else {
                Err(invalid(format!(
                    "`{id}`: rating `{name}` uses `{input}`, which must come earlier in the list"
                )))
            }
        };
        match (&spec.source, kind.is_leaf()) {
            (RatingSource::Range { lo, hi }, true) => {
                if lo > hi {
                    return Err(invalid(format!("`{id}`: rating `{name}` has lo above hi")));
                }
            }
            (RatingSource::Range { .. }, false) => {
                return Err(invalid(format!(
                    "`{id}`: only a leaf takes a rating from a range; `{name}` must come from the children"
                )));
            }
            (_, true) => {
                return Err(invalid(format!(
                    "`{id}` is a leaf, so rating `{name}` must come from a range"
                )));
            }
            (RatingSource::Sum | RatingSource::Min, false) => {
                let mut found = 0;
                for slot in &kind.slots {
                    if let Some(child) = map[&slot.kind].rating(name) {
                        if child.unit != spec.unit {
                            return Err(unit_mismatch(id, name, &slot.key));
                        }
                        found += 1;
                    }
                }
                if found == 0 {
                    return Err(invalid(format!("`{id}`: no child has rating `{name}`")));
                }
            }
            (RatingSource::From { slot }, false) => {
                let child_kind = kind.slot(slot).map(|s| &map[&s.kind]).ok_or_else(|| {
                    invalid(format!(
                        "`{id}`: rating `{name}` comes from unknown slot `{slot}`"
                    ))
                })?;
                let child = child_kind.rating(name).ok_or_else(|| {
                    invalid(format!("`{id}`: slot `{slot}` has no rating `{name}`"))
                })?;
                if child.unit != spec.unit {
                    return Err(unit_mismatch(id, name, slot));
                }
            }
            (RatingSource::Lost { of, efficiency }, false) => {
                earlier(of)?;
                earlier(efficiency)?;
            }
            (RatingSource::Ratio { of, to, .. }, false) => {
                earlier(of)?;
                earlier(to)?;
            }
        }
        names.insert(name.as_str());
    }
    Ok(())
}

fn unit_mismatch(id: &str, name: &str, slot: &str) -> Error {
    invalid(format!(
        "`{id}`: rating `{name}` has a different unit in slot `{slot}`"
    ))
}

/// Which quantities a kind can hold. It also finds kinds that contain
/// themselves.
fn holds_of(
    map: &BTreeMap<String, Kind>,
    id: &str,
    memo: &mut BTreeMap<String, [bool; 3]>,
    open: &mut BTreeSet<String>,
) -> Result<[bool; 3]> {
    if let Some(holds) = memo.get(id) {
        return Ok(*holds);
    }
    if !open.insert(id.to_owned()) {
        return Err(invalid(format!("kind `{id}` contains itself")));
    }
    let kind = &map[id];
    let mut holds = [kind.is_leaf(); 3];
    for slot in &kind.slots {
        let child = holds_of(map, &slot.kind, memo, open)?;
        for q in Quantity::ALL {
            if slot.share.get(q) > 0 && child[q.index()] {
                holds[q.index()] = true;
            }
        }
    }
    open.remove(id);
    memo.insert(id.to_owned(), holds);
    Ok(holds)
}
