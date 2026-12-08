//! The world: one tree of nodes, the catalog, the journal of facts, and the
//! ledger of what crossed the world border.

use crate::catalog::Catalog;
use crate::fact::Fact;
use crate::node::{Node, State, add_checked, derive_ratings};
use crate::passport::Passport;
use crate::path::{join, segments};
use crate::rating::Rating;
use crate::stock::{Quantity, Stock};
use crate::{Error, Result};

/// A world.
///
/// Every change goes through [`World::apply`] as a [`Fact`]. Expand and
/// collapse only change how much of the world is in memory, never the world
/// itself.
#[derive(Clone, Debug)]
pub struct World {
    catalog: Catalog,
    root: Node,
    border: Stock,
    journal: Vec<Fact>,
}

impl World {
    /// A new world: a root of `kind` with stock `base`, made from `seed`.
    pub fn new(catalog: Catalog, kind: &str, seed: u64, base: Stock) -> Result<World> {
        for quantity in Quantity::ALL {
            if base.get(quantity) < 0 {
                return Err(Error::Insufficient {
                    path: String::new(),
                    quantity,
                });
            }
            if base.get(quantity) > 0 && !catalog.holds(kind, quantity)? {
                return Err(Error::CannotHold {
                    path: String::new(),
                    quantity,
                });
            }
        }
        let root = Node::generate(&catalog, kind, "", seed, base)?;
        Ok(World {
            catalog,
            root,
            border: Stock::ZERO,
            journal: Vec::new(),
        })
    }

    /// The catalog of kinds.
    pub fn catalog(&self) -> &Catalog {
        &self.catalog
    }

    /// The root node.
    pub fn root(&self) -> &Node {
        &self.root
    }

    /// Net stock that crossed the world border: imports minus exports.
    pub fn border(&self) -> Stock {
        self.border
    }

    /// Every accepted fact, in order.
    pub fn journal(&self) -> &[Fact] {
        &self.journal
    }

    /// The node at `path`. Its parents must be expanded.
    pub fn node(&self, path: &str) -> Result<&Node> {
        let mut node = &self.root;
        for key in segments(path) {
            if !node.is_expanded() {
                return Err(Error::NotVisible(path.to_owned()));
            }
            node = node
                .child(key)
                .ok_or_else(|| Error::UnknownPath(path.to_owned()))?;
        }
        Ok(node)
    }

    /// The passport of the node at `path`.
    pub fn passport(&self, path: &str) -> Result<Passport> {
        let node = self.node(path)?;
        let kind = self.catalog.kind(&node.kind)?;
        Ok(Passport {
            kind: kind.id.clone(),
            name: kind.name.clone(),
            design: kind.design.clone(),
            axis: kind.level.axis(),
            level: kind.level,
            stock: node.stock,
            ratings: node.ratings.clone(),
        })
    }

    /// Expand the node at `path`.
    pub fn expand(&mut self, path: &str) -> Result<()> {
        let node = node_mut(&mut self.root, path)?;
        node.expand(&self.catalog, path)
    }

    /// Collapse the node at `path`, and everything inside it, into passports.
    pub fn collapse(&mut self, path: &str) -> Result<()> {
        let node = node_mut(&mut self.root, path)?;
        match node.state {
            State::Leaf => return Err(Error::Leaf(path.to_owned())),
            State::Collapsed { .. } => return Err(Error::AlreadyCollapsed(path.to_owned())),
            State::Expanded { .. } => {}
        }
        *node = node.collapsed(&self.catalog, path)?;
        Ok(())
    }

    /// Expand every parent of `path`, so that the node at `path` is visible.
    pub fn reveal(&mut self, path: &str) -> Result<()> {
        let mut prefix = String::new();
        for key in segments(path) {
            if self.node(&prefix)?.is_collapsed() {
                self.expand(&prefix)?;
            }
            prefix = join(&prefix, key);
        }
        self.node(path).map(|_| ())
    }

    /// Expand everything. A fully expanded world is the canonical form: two
    /// worlds are the same world if their fully expanded trees are equal.
    pub fn expand_all(&mut self) -> Result<()> {
        self.expand_all_at(String::new())
    }

    fn expand_all_at(&mut self, path: String) -> Result<()> {
        if self.node(&path)?.is_collapsed() {
            self.expand(&path)?;
        }
        let keys: Vec<String> = self
            .node(&path)?
            .children()
            .iter()
            .map(|c| c.key.clone())
            .collect();
        for key in keys {
            self.expand_all_at(join(&path, &key))?;
        }
        Ok(())
    }

    /// Collapse the whole world into the root passport.
    pub fn collapse_all(&mut self) -> Result<()> {
        if self.root.is_expanded() {
            self.collapse("")?;
        }
        Ok(())
    }

    /// Apply a fact and record it in the journal. If the fact is refused,
    /// nothing changes and nothing is recorded.
    pub fn apply(&mut self, fact: Fact) -> Result<()> {
        // Work on a copy, so that a refused fact leaves no trace. The copy
        // costs time in proportion to the part of the world in memory; this
        // is fine for now.
        let mut root = self.root.clone();
        let mut border = self.border;
        match &fact {
            Fact::Flow { at, delta } => {
                move_stock(&self.catalog, &mut root, at, *delta)?;
                border = border.checked_add(*delta).ok_or(Error::Overflow)?;
            }
            Fact::Transfer { from, to, amount } => {
                if !amount.is_non_negative() {
                    return Err(Error::NegativeAmount);
                }
                let taken = amount.checked_neg().ok_or(Error::Overflow)?;
                move_stock(&self.catalog, &mut root, from, taken)?;
                move_stock(&self.catalog, &mut root, to, *amount)?;
            }
            Fact::SetRating {
                at,
                name,
                value,
                label,
            } => {
                let keys: Vec<&str> = segments(at).collect();
                let rating = Rating {
                    value: *value,
                    unit: String::new(),
                    label: *label,
                };
                set_rating(&self.catalog, &mut root, &keys, at, name, rating)?;
            }
        }
        self.root = root;
        self.border = border;
        self.journal.push(fact);
        Ok(())
    }

    /// Check every invariant. It is slow; use it in tests and to debug.
    pub fn check(&self) -> Result<()> {
        let expected = self
            .root
            .base
            .checked_add(self.border)
            .ok_or(Error::Overflow)?;
        if self.root.stock != expected {
            return Err(Error::Internal(
                "the root stock is not its base plus the border flows".into(),
            ));
        }
        self.root.check(&self.catalog, "")
    }
}

fn node_mut<'a>(root: &'a mut Node, path: &str) -> Result<&'a mut Node> {
    let mut node = root;
    for key in segments(path) {
        if !node.is_expanded() {
            return Err(Error::NotVisible(path.to_owned()));
        }
        node = node
            .child_mut(key)
            .ok_or_else(|| Error::UnknownPath(path.to_owned()))?;
    }
    Ok(node)
}

/// Add `delta` to the node at `path` and to all its parents, then pass it
/// down inside the node.
fn move_stock(catalog: &Catalog, root: &mut Node, path: &str, delta: Stock) -> Result<()> {
    let mut node = root;
    for key in segments(path) {
        if !node.is_expanded() {
            return Err(Error::NotVisible(path.to_owned()));
        }
        node.stock = add_checked(node.stock, delta, path)?;
        node = node
            .child_mut(key)
            .ok_or_else(|| Error::UnknownPath(path.to_owned()))?;
    }
    for quantity in Quantity::ALL {
        if delta.get(quantity) > 0 && !catalog.holds(&node.kind, quantity)? {
            return Err(Error::CannotHold {
                path: path.to_owned(),
                quantity,
            });
        }
    }
    node.receive(catalog, delta, path)
}

/// Set a rating on the leaf at the end of `keys`, then update the ratings of
/// every parent on the way back up: the wave upward.
fn set_rating(
    catalog: &Catalog,
    node: &mut Node,
    keys: &[&str],
    path: &str,
    name: &str,
    mut rating: Rating,
) -> Result<()> {
    let Some((first, rest)) = keys.split_first() else {
        if !node.is_leaf() {
            return Err(Error::NotLeaf(path.to_owned()));
        }
        let kind = catalog.kind(&node.kind)?;
        let spec = kind.rating(name).ok_or_else(|| Error::UnknownRating {
            kind: kind.id.clone(),
            name: name.to_owned(),
        })?;
        rating.unit = spec.unit.clone();
        node.ratings.insert(name.to_owned(), rating);
        return Ok(());
    };
    if !node.is_expanded() {
        return Err(Error::NotVisible(path.to_owned()));
    }
    let child = node
        .child_mut(first)
        .ok_or_else(|| Error::UnknownPath(path.to_owned()))?;
    set_rating(catalog, child, rest, path, name, rating)?;
    let kind = catalog.kind(&node.kind)?;
    node.ratings = derive_ratings(kind, node.children())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use crate::{Label, demo};

    #[test]
    fn labels_order_from_weak_to_strong() {
        assert!(Label::Vision < Label::Estimate && Label::Estimate < Label::Measured);
    }

    #[test]
    fn the_demo_farm_is_valid() {
        let world = demo::farm_world(1);
        world.check().unwrap();
        assert_eq!(world.root().stock, demo::FARM_STOCK);
    }
}
