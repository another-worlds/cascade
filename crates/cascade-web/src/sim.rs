//! What the page shows, and what the player does, on top of the core.
//!
//! Plain Rust, so that tests run it without a browser. The page calls it
//! through [`crate::Demo`].

use cascade_core::path::{join, segments};
use cascade_core::{
    Catalog, Error, Fact, Label, Node, Passport, Rating, Result, State, World, demo,
};
use serde::Serialize;

/// Water recovery of the new membrane, in basis points: 98 %, as the Brine
/// Processor Assembly reached on the ISS.
pub const NEW_RECOVERY_BP: i64 = 9_800;

/// The demo settlement, the player's actions and the fold test.
pub struct Sim {
    world: World,
    farms: Vec<String>,
    total: usize,
    run: Option<Run>,
}

/// A fold test in progress.
struct Run {
    cycles: u64,
    passport: Passport,
    tree: Node,
}

/// One zoom level: a node, the path to it, and its children.
#[derive(Debug, Serialize)]
pub struct View {
    /// Path of the node in focus.
    pub path: String,
    /// From the settlement down to the node in focus, the node included.
    pub crumbs: Vec<Item>,
    /// The children of the node in focus. Empty for a part.
    pub children: Vec<Item>,
    /// How much of the world is in memory now.
    pub memory: Memory,
}

/// A node as the page draws it.
#[derive(Debug, Serialize)]
pub struct Item {
    /// Path in the world.
    pub path: String,
    /// Slot key in the parent.
    pub key: String,
    /// True for a part with no children.
    pub leaf: bool,
    /// True if the node, or anything inside it, differs from its seed.
    pub changed: bool,
    /// What the level above sees.
    pub passport: Passport,
}

/// How much of the world is in memory.
#[derive(Debug, Serialize)]
pub struct Memory {
    /// Nodes in memory now.
    pub in_memory: usize,
    /// Of those, nodes kept inside a collapsed node because they differ from
    /// their seed.
    pub saved: usize,
    /// Nodes in the fully expanded world.
    pub total: usize,
}

/// The water market of the settlement.
#[derive(Debug, Serialize)]
pub struct Market {
    /// Water price, in credits per 10 000 L.
    pub price: Rating,
    /// Water the settlement must buy, in L per day.
    pub demand: Rating,
    /// Water the ice haulers bring, in L per day.
    pub supply: Rating,
    /// Water the player's farm must buy, in L per day.
    pub home_demand: Rating,
    /// Farms in the settlement.
    pub farms: usize,
    /// Farms with the new membrane, tested, in both purifiers.
    pub adopted: usize,
}

/// The result of a fold test.
#[derive(Debug, Serialize)]
pub struct Report {
    /// Collapse and expand cycles done.
    pub cycles: u64,
    /// Nodes compared in the fully expanded world.
    pub nodes: usize,
    /// Of those, parts with no children.
    pub leaves: usize,
    /// Nodes that differ from the world before the test.
    pub differ: usize,
    /// True if the whole world is the same as before the test.
    pub identical: bool,
    /// True if the settlement passport is the same as before the test.
    pub same_passport: bool,
    /// Sum of all parts before the test minus after, in grams.
    pub lost_dry_g: i64,
    /// The same, in grams of water.
    pub lost_water_g: i64,
    /// The same, in joules.
    pub lost_energy_j: i64,
}

impl Sim {
    /// The demo settlement made from `seed`.
    pub fn new(seed: u64) -> Sim {
        let world = demo::settlement_world(seed);
        let total = size(world.catalog(), &world.root().kind).expect("the demo catalog is valid");
        Sim {
            world,
            farms: demo::farm_keys(demo::SETTLEMENT_FARMS),
            total,
            run: None,
        }
    }

    /// The world, to read.
    pub fn world(&self) -> &World {
        &self.world
    }

    /// The world, to change through facts.
    pub(crate) fn world_mut(&mut self) -> &mut World {
        &mut self.world
    }

    /// Slot keys of the farms. The player's farm is first.
    pub fn farms(&self) -> &[String] {
        &self.farms
    }

    /// Fold the whole world, then show the node at `path` and its children.
    ///
    /// Each zoom folds everything first, so the page always shows what the
    /// core keeps after a fold.
    pub fn view(&mut self, path: &str) -> Result<View> {
        self.world.collapse_all()?;
        self.world.reveal(path)?;
        if self.world.node(path)?.is_collapsed() {
            self.world.expand(path)?;
        }
        let mut crumbs = vec![self.item("")?];
        let mut prefix = String::new();
        for key in segments(path) {
            prefix = join(&prefix, key);
            crumbs.push(self.item(&prefix)?);
        }
        let children = self
            .world
            .node(path)?
            .children()
            .iter()
            .map(|child| self.item(&join(path, &child.key)))
            .collect::<Result<Vec<_>>>()?;
        Ok(View {
            path: path.to_owned(),
            crumbs,
            children,
            memory: self.memory(),
        })
    }

    /// The water market now.
    pub fn market(&mut self) -> Result<Market> {
        let home = self.farms[0].clone();
        self.world.reveal(&home)?;
        let settlement = self.world.passport("")?;
        let farm = self.world.passport(&home)?;
        let adopted = self
            .world
            .root()
            .children()
            .iter()
            .filter(|node| self.farms.contains(&node.key))
            .filter(|node| {
                node.ratings
                    .get("recovery_bp")
                    .is_some_and(|r| r.value >= NEW_RECOVERY_BP && r.label == Label::Measured)
            })
            .count();
        Ok(Market {
            price: rating(&settlement, "water_price")?,
            demand: rating(&settlement, "water_demand_l_day")?,
            supply: rating(&settlement, "water_supply_l_day")?,
            home_demand: rating(&farm, "water_demand_l_day")?,
            farms: self.farms.len(),
            adopted,
        })
    }

    /// Fit the new membrane at `membrane` and prove it on a test stand.
    pub fn fit_membrane(&mut self, membrane: &str) -> Result<()> {
        self.world.reveal(membrane)?;
        self.world.apply(Fact::SetRating {
            at: membrane.to_owned(),
            name: "recovery_bp".into(),
            value: NEW_RECOVERY_BP,
            label: Label::Measured,
        })
    }

    /// The farms from `from` (counting the player's farm as 0) buy the
    /// design: `count` of them fit the new membrane in both purifiers.
    /// Returns the index of the next farm.
    pub fn adopt(&mut self, from: usize, count: usize) -> Result<usize> {
        let end = from.saturating_add(count).min(self.farms.len());
        for index in from..end {
            let farm = self.farms[index].clone();
            for purifier in ["purifier_a", "purifier_b"] {
                self.fit_membrane(&format!("{farm}/{purifier}/brine/membrane"))?;
            }
            self.world.collapse(&farm)?;
        }
        Ok(end.max(from))
    }

    /// Start a fold test: remember the world as it is.
    pub fn begin_cycles(&mut self) -> Result<()> {
        self.world.collapse_all()?;
        self.run = Some(Run {
            cycles: 0,
            passport: self.world.passport("")?,
            tree: self.canonical()?,
        });
        Ok(())
    }

    /// Zoom to a membrane and fold the whole world, `count` times. Each
    /// cycle goes to the next farm, through purifier A, then purifier B.
    /// Returns the cycles done since [`Sim::begin_cycles`].
    pub fn cycles(&mut self, count: u32) -> Result<u64> {
        let Some(run) = self.run.as_mut() else {
            return Err(Error::Internal("no fold test is running".into()));
        };
        let farms = self.farms.len() as u64;
        for _ in 0..count {
            let farm = &self.farms[(run.cycles % farms) as usize];
            let purifier = ["purifier_a", "purifier_b"][(run.cycles / farms % 2) as usize];
            self.world
                .reveal(&format!("{farm}/{purifier}/brine/membrane"))?;
            self.world.collapse_all()?;
            run.cycles += 1;
        }
        Ok(run.cycles)
    }

    /// End a fold test: expand the whole world and compare it, node by
    /// node, with the world before the test.
    pub fn end_cycles(&mut self) -> Result<Report> {
        let run = self
            .run
            .take()
            .ok_or_else(|| Error::Internal("no fold test is running".into()))?;
        self.world.collapse_all()?;
        let same_passport = self.world.passport("")? == run.passport;
        let tree = self.canonical()?;
        let mut tally = Tally::default();
        tally.compare(&run.tree, &tree);
        let (before, after) = (leaf_sum(&run.tree), leaf_sum(&tree));
        self.world.check()?;
        Ok(Report {
            cycles: run.cycles,
            nodes: tally.nodes,
            leaves: tally.leaves,
            differ: tally.differ,
            identical: run.tree == tree,
            same_passport,
            lost_dry_g: before[0] - after[0],
            lost_water_g: before[1] - after[1],
            lost_energy_j: before[2] - after[2],
        })
    }

    fn item(&self, path: &str) -> Result<Item> {
        let node = self.world.node(path)?;
        Ok(Item {
            path: path.to_owned(),
            key: node.key.clone(),
            leaf: node.is_leaf(),
            changed: node.is_changed(self.world.catalog())?,
            passport: self.world.passport(path)?,
        })
    }

    fn memory(&self) -> Memory {
        let mut memory = Memory {
            in_memory: 0,
            saved: 0,
            total: self.total,
        };
        count(self.world.root(), false, &mut memory);
        memory
    }

    /// The fully expanded world: the canonical form.
    fn canonical(&self) -> Result<Node> {
        let mut world = self.world.clone();
        world.expand_all()?;
        Ok(world.root().clone())
    }
}

fn rating(passport: &Passport, name: &str) -> Result<Rating> {
    passport
        .ratings
        .get(name)
        .cloned()
        .ok_or_else(|| Error::UnknownRating {
            kind: passport.kind.clone(),
            name: name.to_owned(),
        })
}

/// Nodes in the fully expanded tree of `kind`.
fn size(catalog: &Catalog, kind: &str) -> Result<usize> {
    let mut nodes = 1;
    for slot in &catalog.kind(kind)?.slots {
        nodes += size(catalog, &slot.kind)?;
    }
    Ok(nodes)
}

fn count(node: &Node, saved: bool, memory: &mut Memory) {
    memory.in_memory += 1;
    memory.saved += usize::from(saved);
    match &node.state {
        State::Leaf => {}
        State::Collapsed { saved, .. } => {
            for child in saved.values() {
                count(child, true, memory);
            }
        }
        State::Expanded { children } => {
            for child in children {
                count(child, saved, memory);
            }
        }
    }
}

/// Sums of dry mass, water and energy over the parts of a fully expanded
/// tree.
fn leaf_sum(node: &Node) -> [i64; 3] {
    if node.children().is_empty() {
        return [node.stock.dry_g, node.stock.water_g, node.stock.energy_j];
    }
    node.children()
        .iter()
        .map(leaf_sum)
        .fold([0; 3], |a, b| [a[0] + b[0], a[1] + b[1], a[2] + b[2]])
}

#[derive(Default)]
struct Tally {
    nodes: usize,
    leaves: usize,
    differ: usize,
}

impl Tally {
    /// Compare two fully expanded trees node by node.
    fn compare(&mut self, a: &Node, b: &Node) {
        self.nodes += 1;
        self.leaves += usize::from(a.is_leaf());
        let same = a.key == b.key
            && a.kind == b.kind
            && a.seed == b.seed
            && a.base == b.base
            && a.stock == b.stock
            && a.ratings == b.ratings
            && a.children().len() == b.children().len();
        self.differ += usize::from(!same);
        for (x, y) in a.children().iter().zip(b.children()) {
            self.compare(x, y);
        }
    }
}
