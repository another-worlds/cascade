//! Nodes of the world tree, and the two moves of the cascade: collapse and
//! expand.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::catalog::{Catalog, Kind, RatingSource, Share};
use crate::path::join;
use crate::rating::{Label, Rating, Ratings};
use crate::rng::{child_seed, stream};
use crate::split::split_exact;
use crate::stock::{Quantity, Stock};
use crate::{Error, Result};

/// One thing in the world tree.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Node {
    /// Slot key in the parent. Empty for the root.
    pub key: String,
    /// Kind id in the catalog.
    pub kind: String,
    /// Seed of this node. Its children come from it.
    pub seed: u64,
    /// Stock when the node was made. The children split this.
    pub base: Stock,
    /// Stock now: `base` plus every change that crossed this node's border.
    pub stock: Stock,
    /// Ratings now. A leaf keeps its own; a parent takes them from its
    /// children.
    pub ratings: Ratings,
    /// Leaf, collapsed or expanded.
    pub state: State,
}

/// How much of a node is in memory.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum State {
    /// The finest level. It has no children.
    Leaf,
    /// Only the passport is in memory.
    Collapsed {
        /// Changes that reached this node while it was collapsed, in order.
        /// They are split among the children when the node expands.
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        pending: Vec<Stock>,
        /// Children that differ from what the seed gives. The seed makes the
        /// others again.
        #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
        saved: BTreeMap<String, Node>,
    },
    /// The children are in memory, in the order of the kind's slots.
    Expanded {
        /// The children.
        children: Vec<Node>,
    },
}

impl Node {
    /// Make a node from its seed and stock. Its children are not kept: the
    /// same seed makes them again at any time.
    pub(crate) fn generate(
        catalog: &Catalog,
        kind_id: &str,
        key: &str,
        seed: u64,
        base: Stock,
    ) -> Result<Node> {
        let kind = catalog.kind(kind_id)?;
        let (ratings, state) = if kind.is_leaf() {
            (leaf_ratings(kind, seed), State::Leaf)
        } else {
            let children = generate_children(catalog, kind, seed, base)?;
            let collapsed = State::Collapsed {
                pending: Vec::new(),
                saved: BTreeMap::new(),
            };
            (derive_ratings(kind, &children)?, collapsed)
        };
        Ok(Node {
            key: key.to_owned(),
            kind: kind_id.to_owned(),
            seed,
            base,
            stock: base,
            ratings,
            state,
        })
    }

    /// True if the node has no children.
    pub fn is_leaf(&self) -> bool {
        matches!(self.state, State::Leaf)
    }

    /// True if the children are in memory.
    pub fn is_expanded(&self) -> bool {
        matches!(self.state, State::Expanded { .. })
    }

    /// True if the node has children, but they are not in memory.
    pub fn is_collapsed(&self) -> bool {
        matches!(self.state, State::Collapsed { .. })
    }

    /// The children in memory. Empty for a leaf or a collapsed node.
    pub fn children(&self) -> &[Node] {
        match &self.state {
            State::Expanded { children } => children,
            _ => &[],
        }
    }

    /// The child in memory with this key.
    pub fn child(&self, key: &str) -> Option<&Node> {
        self.children().iter().find(|c| c.key == key)
    }

    pub(crate) fn child_mut(&mut self, key: &str) -> Option<&mut Node> {
        match &mut self.state {
            State::Expanded { children } => children.iter_mut().find(|c| c.key == key),
            _ => None,
        }
    }

    /// True if the seed alone gives this node, so it need not be saved.
    fn is_pristine(&self, catalog: &Catalog) -> Result<bool> {
        Ok(match &self.state {
            State::Leaf => {
                let kind = catalog.kind(&self.kind)?;
                self.stock == self.base && self.ratings == leaf_ratings(kind, self.seed)
            }
            State::Collapsed { pending, saved } => {
                pending.is_empty() && saved.is_empty() && self.stock == self.base
            }
            State::Expanded { .. } => false,
        })
    }

    /// Expand: make the children from the seed, put back the saved ones, and
    /// split the pending changes among them, in order.
    pub(crate) fn expand(&mut self, catalog: &Catalog, path: &str) -> Result<()> {
        let (pending, saved) = match &self.state {
            State::Leaf => return Err(Error::Leaf(path.to_owned())),
            State::Expanded { .. } => return Err(Error::AlreadyExpanded(path.to_owned())),
            State::Collapsed { pending, saved } => (pending, saved),
        };
        let kind = catalog.kind(&self.kind)?;
        let mut children = generate_children(catalog, kind, self.seed, self.base)?;
        let mut restored = 0;
        for child in &mut children {
            if let Some(saved_child) = saved.get(&child.key) {
                *child = saved_child.clone();
                restored += 1;
            }
        }
        if restored != saved.len() {
            return Err(Error::Internal(format!(
                "`{path}` has saved children that its kind does not have"
            )));
        }
        let weights = slot_weights(kind, self.seed);
        for delta in pending {
            distribute(catalog, &mut children, &weights, *delta, path)?;
        }
        if derive_ratings(kind, &children)? != self.ratings {
            return Err(Error::Internal(format!(
                "ratings of `{path}` changed on expand"
            )));
        }
        self.state = State::Expanded { children };
        Ok(())
    }

    /// The collapsed form of this node. `self` does not change, so a failure
    /// leaves the world as it was.
    pub(crate) fn collapsed(&self, catalog: &Catalog, path: &str) -> Result<Node> {
        let State::Expanded { children } = &self.state else {
            return Ok(self.clone());
        };
        let kind = catalog.kind(&self.kind)?;
        let mut folded = Vec::with_capacity(children.len());
        let mut sum = Stock::ZERO;
        for child in children {
            let child = child.collapsed(catalog, &join(path, &child.key))?;
            sum = sum.checked_add(child.stock).ok_or(Error::Overflow)?;
            folded.push(child);
        }
        if sum != self.stock {
            return Err(Error::Internal(format!(
                "children of `{path}` do not add up"
            )));
        }
        let ratings = derive_ratings(kind, &folded)?;
        let mut saved = BTreeMap::new();
        for child in folded {
            if !child.is_pristine(catalog)? {
                saved.insert(child.key.clone(), child);
            }
        }
        Ok(Node {
            key: self.key.clone(),
            kind: self.kind.clone(),
            seed: self.seed,
            base: self.base,
            stock: self.stock,
            ratings,
            state: State::Collapsed {
                pending: Vec::new(),
                saved,
            },
        })
    }

    /// Take a change of stock and pass it down to the children in memory.
    pub(crate) fn receive(&mut self, catalog: &Catalog, delta: Stock, path: &str) -> Result<()> {
        self.stock = add_checked(self.stock, delta, path)?;
        match &mut self.state {
            State::Leaf => Ok(()),
            State::Collapsed { pending, .. } => {
                pending.push(delta);
                Ok(())
            }
            State::Expanded { children } => {
                let kind = catalog.kind(&self.kind)?;
                let weights = slot_weights(kind, self.seed);
                distribute(catalog, children, &weights, delta, path)
            }
        }
    }

    /// Check the invariants of this node and of everything inside it.
    pub(crate) fn check(&self, catalog: &Catalog, path: &str) -> Result<()> {
        let fail = |what: &str| -> Result<()> { Err(Error::Internal(format!("`{path}`: {what}"))) };
        if !self.stock.is_non_negative() {
            return fail("negative stock");
        }
        let kind = catalog.kind(&self.kind)?;
        match &self.state {
            State::Leaf => Ok(()),
            State::Expanded { children } => {
                let mut sum = Stock::ZERO;
                for child in children {
                    child.check(catalog, &join(path, &child.key))?;
                    sum = sum.checked_add(child.stock).ok_or(Error::Overflow)?;
                }
                if sum != self.stock {
                    return fail("the children do not add up");
                }
                if derive_ratings(kind, children)? != self.ratings {
                    return fail("the ratings are out of date");
                }
                Ok(())
            }
            State::Collapsed { pending, saved } => {
                let mut children = generate_children(catalog, kind, self.seed, self.base)?;
                let mut restored = 0;
                for child in &mut children {
                    if let Some(saved_child) = saved.get(&child.key) {
                        saved_child.check(catalog, &join(path, &child.key))?;
                        *child = saved_child.clone();
                        restored += 1;
                    }
                }
                if restored != saved.len() {
                    return fail("saved children that the kind does not have");
                }
                let mut sum = Stock::ZERO;
                for child in &children {
                    sum = sum.checked_add(child.stock).ok_or(Error::Overflow)?;
                }
                for delta in pending {
                    sum = sum.checked_add(*delta).ok_or(Error::Overflow)?;
                }
                if sum != self.stock {
                    return fail("saved detail and pending changes do not add up");
                }
                if derive_ratings(kind, &children)? != self.ratings {
                    return fail("the ratings do not match the saved detail");
                }
                Ok(())
            }
        }
    }
}

/// `stock + delta`, or an error if an amount would go below zero.
pub(crate) fn add_checked(stock: Stock, delta: Stock, path: &str) -> Result<Stock> {
    let next = stock.checked_add(delta).ok_or(Error::Overflow)?;
    for quantity in Quantity::ALL {
        if next.get(quantity) < 0 {
            return Err(Error::Insufficient {
                path: path.to_owned(),
                quantity,
            });
        }
    }
    Ok(next)
}

/// Ratings of a leaf, from its seed. They are model values, so their label is
/// `estimate`.
fn leaf_ratings(kind: &Kind, seed: u64) -> Ratings {
    let mut rng = stream(seed, "ratings");
    let mut ratings = Ratings::new();
    for spec in &kind.ratings {
        if let RatingSource::Range { lo, hi } = spec.source {
            let rating = Rating {
                value: rng.range_i64(lo, hi),
                unit: spec.unit.clone(),
                label: Label::Estimate,
            };
            ratings.insert(spec.name.clone(), rating);
        }
    }
    ratings
}

/// The share weights of the slots, moved a little by the seed. Generation and
/// every later deposit use the same weights.
fn slot_weights(kind: &Kind, seed: u64) -> Vec<Share> {
    let mut rng = stream(seed, "shares");
    let spread = i64::from(kind.jitter_permille);
    let mut jitter = |weight: u64| -> u64 {
        // The catalog limits the spread to 500, so the factor is 500..=1500.
        let factor = (1000 + rng.range_i64(-spread, spread)) as u64;
        weight.saturating_mul(factor)
    };
    kind.slots
        .iter()
        .map(|slot| Share {
            dry: jitter(slot.share.dry),
            water: jitter(slot.share.water),
            energy: jitter(slot.share.energy),
        })
        .collect()
}

/// The children of a node, as its seed gives them.
fn generate_children(catalog: &Catalog, kind: &Kind, seed: u64, base: Stock) -> Result<Vec<Node>> {
    let weights = slot_weights(kind, seed);
    let parts = split_stock(base, &weights, &kind.id)?;
    kind.slots
        .iter()
        .zip(parts)
        .map(|(slot, part)| {
            Node::generate(
                catalog,
                &slot.kind,
                &slot.key,
                child_seed(seed, &slot.key),
                part,
            )
        })
        .collect()
}

/// Split a stock among slots by weight, exactly.
fn split_stock(total: Stock, weights: &[Share], at: &str) -> Result<Vec<Stock>> {
    let mut parts = vec![Stock::ZERO; weights.len()];
    for quantity in Quantity::ALL {
        let amount = u64::try_from(total.get(quantity))
            .map_err(|_| Error::Internal(format!("negative stock in `{at}`")))?;
        let column: Vec<u64> = weights.iter().map(|w| w.get(quantity)).collect();
        let split = split_exact(amount, &column).ok_or_else(|| Error::CannotHold {
            path: at.to_owned(),
            quantity,
        })?;
        for (part, value) in parts.iter_mut().zip(split) {
            part.set(quantity, i64::try_from(value).map_err(|_| Error::Overflow)?);
        }
    }
    Ok(parts)
}

/// Split a change of stock among the children and pass each part down.
///
/// A deposit splits by the slot weights. A withdrawal takes from each child
/// in proportion to what it holds, and never more than it holds.
fn distribute(
    catalog: &Catalog,
    children: &mut [Node],
    weights: &[Share],
    delta: Stock,
    path: &str,
) -> Result<()> {
    let mut shares = vec![Stock::ZERO; children.len()];
    for quantity in Quantity::ALL {
        let change = delta.get(quantity);
        if change == 0 {
            continue;
        }
        let amount = change.unsigned_abs();
        let split = if change > 0 {
            let column: Vec<u64> = weights.iter().map(|w| w.get(quantity)).collect();
            split_exact(amount, &column)
        } else {
            let held: Vec<u64> = children
                .iter()
                .map(|c| u64::try_from(c.stock.get(quantity)).unwrap_or(0))
                .collect();
            if held.iter().map(|&h| u128::from(h)).sum::<u128>() < u128::from(amount) {
                None
            } else {
                split_exact(amount, &held)
            }
        };
        let split = split.ok_or_else(|| {
            if change > 0 {
                Error::CannotHold {
                    path: path.to_owned(),
                    quantity,
                }
            } else {
                Error::Insufficient {
                    path: path.to_owned(),
                    quantity,
                }
            }
        })?;
        for (share, part) in shares.iter_mut().zip(split) {
            let part = i64::try_from(part).map_err(|_| Error::Overflow)?;
            share.set(quantity, if change > 0 { part } else { -part });
        }
    }
    for (child, share) in children.iter_mut().zip(shares) {
        if !share.is_zero() {
            let child_path = join(path, &child.key);
            child.receive(catalog, share, &child_path)?;
        }
    }
    Ok(())
}

/// A parent's ratings, from its children's ratings.
///
/// The label of a sum or a minimum is the weakest label among the inputs.
pub(crate) fn derive_ratings(kind: &Kind, children: &[Node]) -> Result<Ratings> {
    let mut ratings = Ratings::new();
    for spec in &kind.ratings {
        let rating = match &spec.source {
            RatingSource::Range { .. } => {
                return Err(Error::Internal(format!(
                    "parent kind `{}` has a range rating",
                    kind.id
                )));
            }
            RatingSource::Sum | RatingSource::Min => {
                let is_sum = matches!(spec.source, RatingSource::Sum);
                let mut total: Option<(i64, Label)> = None;
                for input in children.iter().filter_map(|c| c.ratings.get(&spec.name)) {
                    total = Some(match total {
                        None => (input.value, input.label),
                        Some((value, label)) => {
                            let value = if is_sum {
                                value.checked_add(input.value).ok_or(Error::Overflow)?
                            } else {
                                value.min(input.value)
                            };
                            (value, label.min(input.label))
                        }
                    });
                }
                let Some((value, label)) = total else {
                    continue;
                };
                Rating {
                    value,
                    unit: spec.unit.clone(),
                    label,
                }
            }
            RatingSource::From { slot } => {
                let input = children
                    .iter()
                    .find(|c| &c.key == slot)
                    .and_then(|c| c.ratings.get(&spec.name))
                    .ok_or_else(|| {
                        Error::Internal(format!(
                            "slot `{slot}` of `{}` has no rating `{}`",
                            kind.id, spec.name
                        ))
                    })?;
                Rating {
                    value: input.value,
                    unit: spec.unit.clone(),
                    label: input.label,
                }
            }
        };
        ratings.insert(spec.name.clone(), rating);
    }
    Ok(ratings)
}
