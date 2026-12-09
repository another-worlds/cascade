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
        let state = if kind.is_leaf() {
            State::Leaf
        } else {
            State::Collapsed {
                pending: Vec::new(),
                saved: BTreeMap::new(),
            }
        };
        let ratings = pristine_ratings(catalog, kind_id, seed)?;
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

    /// True if this node, or anything inside it, differs from what its seed
    /// gives: a part a player changed, or stock that moved.
    pub fn is_changed(&self, catalog: &Catalog) -> Result<bool> {
        if self.stock != self.base {
            return Ok(true);
        }
        match &self.state {
            State::Leaf => Ok(self.ratings != pristine_ratings(catalog, &self.kind, self.seed)?),
            State::Collapsed { pending, saved } => Ok(!pending.is_empty() || !saved.is_empty()),
            State::Expanded { children } => {
                for child in children {
                    if child.is_changed(catalog)? {
                        return Ok(true);
                    }
                }
                Ok(false)
            }
        }
    }

    /// True if the seed alone gives this node, so it need not be saved.
    fn is_pristine(&self, catalog: &Catalog) -> Result<bool> {
        Ok(match &self.state {
            State::Leaf => {
                self.stock == self.base
                    && self.ratings == pristine_ratings(catalog, &self.kind, self.seed)?
            }
            State::Collapsed { pending, saved } => {
                pending.is_empty() && saved.is_empty() && self.stock == self.base
            }
            State::Expanded { .. } => false,
        })
    }

    /// Expand: make the children from the seed, put back the saved ones, and
    /// split the pending changes among them, in order.
    ///
    /// Every step that can fail runs first, on copies of the stocks only, so
    /// a refused expand changes nothing and nothing large is copied.
    pub(crate) fn expand(&mut self, catalog: &Catalog, path: &str) -> Result<()> {
        let State::Collapsed { pending, saved } = &self.state else {
            return Err(match self.state {
                State::Leaf => Error::Leaf(path.to_owned()),
                _ => Error::AlreadyExpanded(path.to_owned()),
            });
        };
        let kind = catalog.kind(&self.kind)?;
        if saved.keys().any(|key| kind.slot(key).is_none()) {
            return Err(Error::Internal(format!(
                "`{path}` has saved children that its kind does not have"
            )));
        }
        let weights = slot_weights(kind, self.seed);
        let parts = split_stock(self.base, &weights, &kind.id)?;
        let mut fresh = Vec::with_capacity(kind.slots.len());
        for (slot, part) in kind.slots.iter().zip(&parts) {
            fresh.push(match saved.contains_key(&slot.key) {
                true => None,
                false => Some(Node::generate(
                    catalog,
                    &slot.kind,
                    &slot.key,
                    child_seed(self.seed, &slot.key),
                    *part,
                )?),
            });
        }
        let child_ratings: Vec<(&str, &Ratings)> = kind
            .slots
            .iter()
            .zip(&fresh)
            .map(|(slot, node)| {
                let node = node.as_ref().or_else(|| saved.get(&slot.key));
                (slot.key.as_str(), &node.expect("checked above").ratings)
            })
            .collect();
        if derive_from(kind, &child_ratings)? != self.ratings {
            return Err(Error::Internal(format!(
                "ratings of `{path}` changed on expand"
            )));
        }
        // A dry run of the pending changes on the children's stocks.
        let mut stocks: Vec<Stock> = kind
            .slots
            .iter()
            .zip(&fresh)
            .map(|(slot, node)| node.as_ref().or_else(|| saved.get(&slot.key)))
            .map(|node| node.expect("checked above").stock)
            .collect();
        let mut planned = Vec::with_capacity(pending.len());
        for delta in pending {
            let shares = split_delta(&stocks, &weights, *delta, path)?;
            for (stock, share) in stocks.iter_mut().zip(&shares) {
                *stock = add_checked(*stock, *share, path)?;
            }
            planned.push(shares);
        }
        // Nothing below can fail.
        let State::Collapsed { mut saved, .. } = std::mem::replace(&mut self.state, State::Leaf)
        else {
            unreachable!("checked above");
        };
        let mut children: Vec<Node> = kind
            .slots
            .iter()
            .zip(fresh)
            .map(|(slot, node)| node.or_else(|| saved.remove(&slot.key)))
            .map(|node| node.expect("checked above"))
            .collect();
        for shares in planned {
            for (child, share) in children.iter_mut().zip(shares) {
                child.take_planned(share);
            }
        }
        self.state = State::Expanded { children };
        Ok(())
    }

    /// Add a change that a dry run has already checked to a collapsed node or
    /// a leaf, and keep it as pending if the node has children.
    fn take_planned(&mut self, share: Stock) {
        if share.is_zero() {
            return;
        }
        let next = self.stock.checked_add(share);
        debug_assert!(next.is_some(), "the dry run checked this change");
        self.stock = next.unwrap_or(self.stock);
        if let State::Collapsed { pending, .. } = &mut self.state {
            pending.push(share);
        }
    }

    /// Collapse this node and everything inside it into passports. The checks
    /// run first, so a refused collapse changes nothing.
    pub(crate) fn collapse(&mut self, catalog: &Catalog, path: &str) -> Result<()> {
        match self.state {
            State::Leaf => return Err(Error::Leaf(path.to_owned())),
            State::Collapsed { .. } => return Err(Error::AlreadyCollapsed(path.to_owned())),
            State::Expanded { .. } => {}
        }
        self.check_fold(catalog, path)?;
        self.fold(catalog);
        Ok(())
    }

    /// Check that `fold` will keep the sums and the ratings of every expanded
    /// node inside this one.
    fn check_fold(&self, catalog: &Catalog, path: &str) -> Result<()> {
        let State::Expanded { children } = &self.state else {
            return Ok(());
        };
        let mut sum = Stock::ZERO;
        for child in children {
            child.check_fold(catalog, &join(path, &child.key))?;
            sum = sum.checked_add(child.stock).ok_or(Error::Overflow)?;
        }
        if sum != self.stock {
            return Err(Error::Internal(format!(
                "children of `{path}` do not add up"
            )));
        }
        if derive_ratings(catalog.kind(&self.kind)?, children)? != self.ratings {
            return Err(Error::Internal(format!(
                "ratings of `{path}` are out of date"
            )));
        }
        Ok(())
    }

    /// Collapse without copies. Children that differ from their seed are
    /// saved; when in doubt, a child is saved, so nothing is ever lost.
    fn fold(&mut self, catalog: &Catalog) {
        if !self.is_expanded() {
            return;
        }
        let State::Expanded { mut children } = std::mem::replace(&mut self.state, State::Leaf)
        else {
            unreachable!("checked above");
        };
        let mut saved = BTreeMap::new();
        for mut child in children.drain(..) {
            child.fold(catalog);
            if !child.is_pristine(catalog).unwrap_or(false) {
                saved.insert(child.key.clone(), child);
            }
        }
        self.state = State::Collapsed {
            pending: Vec::new(),
            saved,
        };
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

/// The ratings that a seed gives a kind: a leaf's from its ranges, a parent's
/// from the pristine ratings of its children. The catalog remembers them, so
/// each subtree is made only once.
pub(crate) fn pristine_ratings(catalog: &Catalog, kind_id: &str, seed: u64) -> Result<Ratings> {
    if let Some(ratings) = catalog.remembered(kind_id, seed) {
        return Ok(ratings);
    }
    let kind = catalog.kind(kind_id)?;
    let ratings = if kind.is_leaf() {
        leaf_ratings(kind, seed)
    } else {
        let mut children = Vec::with_capacity(kind.slots.len());
        for slot in &kind.slots {
            let ratings = pristine_ratings(catalog, &slot.kind, child_seed(seed, &slot.key))?;
            children.push((slot.key.as_str(), ratings));
        }
        let inputs: Vec<(&str, &Ratings)> = children.iter().map(|(k, r)| (*k, r)).collect();
        derive_from(kind, &inputs)?
    };
    catalog.remember(kind_id, seed, &ratings);
    Ok(ratings)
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
    let stocks: Vec<Stock> = children.iter().map(|c| c.stock).collect();
    let shares = split_delta(&stocks, weights, delta, path)?;
    for (child, share) in children.iter_mut().zip(shares) {
        if !share.is_zero() {
            let child_path = join(path, &child.key);
            child.receive(catalog, share, &child_path)?;
        }
    }
    Ok(())
}

/// The part of a change of stock that each child takes, from the children's
/// stocks and the slot weights. It changes nothing.
fn split_delta(
    stocks: &[Stock],
    weights: &[Share],
    delta: Stock,
    path: &str,
) -> Result<Vec<Stock>> {
    let mut shares = vec![Stock::ZERO; stocks.len()];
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
            let held: Vec<u64> = stocks
                .iter()
                .map(|s| u64::try_from(s.get(quantity)).unwrap_or(0))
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
    Ok(shares)
}

/// A parent's ratings, from its children's ratings.
pub(crate) fn derive_ratings(kind: &Kind, children: &[Node]) -> Result<Ratings> {
    let inputs: Vec<(&str, &Ratings)> = children
        .iter()
        .map(|c| (c.key.as_str(), &c.ratings))
        .collect();
    derive_from(kind, &inputs)
}

/// A parent's ratings, from its children's ratings by slot key, in the order
/// of the kind's list, so a formula can use the ratings before it.
///
/// The label of a sum, a minimum or a formula is the weakest label among its
/// inputs.
fn derive_from(kind: &Kind, children: &[(&str, &Ratings)]) -> Result<Ratings> {
    let mut ratings = Ratings::new();
    for spec in &kind.ratings {
        let own = |name: &str, ratings: &Ratings| -> Result<Rating> {
            ratings.get(name).cloned().ok_or_else(|| {
                Error::Internal(format!(
                    "rating `{}` of `{}` needs `{name}` first",
                    spec.name, kind.id
                ))
            })
        };
        let rating = match &spec.source {
            RatingSource::Range { .. } => {
                return Err(Error::Internal(format!(
                    "parent kind `{}` has a range rating",
                    kind.id
                )));
            }
            RatingSource::Lost { of, efficiency } => {
                let (of, efficiency) = (own(of, &ratings)?, own(efficiency, &ratings)?);
                let kept = i128::from(10_000 - efficiency.value.clamp(0, 10_000));
                let value = i64::try_from(i128::from(of.value) * kept / 10_000)
                    .map_err(|_| Error::Overflow)?;
                Rating {
                    value,
                    unit: spec.unit.clone(),
                    label: of.label.min(efficiency.label),
                }
            }
            RatingSource::Ratio { of, to, times } => {
                let (of, to) = (own(of, &ratings)?, own(to, &ratings)?);
                if to.value == 0 {
                    return Err(Error::DivideByZero {
                        kind: kind.id.clone(),
                        name: spec.name.clone(),
                    });
                }
                let value = i128::from(*times) * i128::from(of.value) / i128::from(to.value);
                Rating {
                    value: i64::try_from(value).map_err(|_| Error::Overflow)?,
                    unit: spec.unit.clone(),
                    label: of.label.min(to.label),
                }
            }
            RatingSource::Sum | RatingSource::Min => {
                let is_sum = matches!(spec.source, RatingSource::Sum);
                let mut total: Option<(i64, Label)> = None;
                for input in children.iter().filter_map(|(_, r)| r.get(&spec.name)) {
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
                    .find(|(key, _)| *key == slot.as_str())
                    .and_then(|(_, r)| r.get(&spec.name))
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
