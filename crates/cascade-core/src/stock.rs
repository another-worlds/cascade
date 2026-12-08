//! Conserved quantities: dry mass, water and energy.

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// A conserved quantity. Collapse and expand never make or destroy it.
#[derive(
    Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, JsonSchema,
)]
#[serde(rename_all = "snake_case")]
pub enum Quantity {
    /// Dry mass: all mass that is not water.
    Dry,
    /// Water.
    Water,
    /// Stored energy.
    Energy,
}

impl Quantity {
    /// All quantities, in a fixed order.
    pub const ALL: [Quantity; 3] = [Quantity::Dry, Quantity::Water, Quantity::Energy];

    /// Position in [`Quantity::ALL`].
    pub const fn index(self) -> usize {
        match self {
            Quantity::Dry => 0,
            Quantity::Water => 1,
            Quantity::Energy => 2,
        }
    }
}

/// Amounts of the conserved quantities, as whole numbers in base units.
///
/// The same type holds a stock (no field is negative) and a change of stock
/// (fields may be negative). Whole numbers keep sums exact: there is no
/// rounding drift, however many times the world collapses and expands.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash, Serialize, Deserialize, JsonSchema)]
pub struct Stock {
    /// Dry mass, in grams.
    pub dry_g: i64,
    /// Water, in grams (1 g of water is 1 mL).
    pub water_g: i64,
    /// Stored energy, in joules (1 kWh is 3 600 000 J).
    pub energy_j: i64,
}

impl Stock {
    /// Nothing.
    pub const ZERO: Stock = Stock::new(0, 0, 0);

    /// A stock from its three amounts.
    pub const fn new(dry_g: i64, water_g: i64, energy_j: i64) -> Self {
        Stock {
            dry_g,
            water_g,
            energy_j,
        }
    }

    /// A stock of one quantity only.
    pub fn of(quantity: Quantity, amount: i64) -> Self {
        let mut stock = Stock::ZERO;
        stock.set(quantity, amount);
        stock
    }

    /// The amount of one quantity.
    pub const fn get(&self, quantity: Quantity) -> i64 {
        match quantity {
            Quantity::Dry => self.dry_g,
            Quantity::Water => self.water_g,
            Quantity::Energy => self.energy_j,
        }
    }

    /// Set the amount of one quantity.
    pub fn set(&mut self, quantity: Quantity, amount: i64) {
        match quantity {
            Quantity::Dry => self.dry_g = amount,
            Quantity::Water => self.water_g = amount,
            Quantity::Energy => self.energy_j = amount,
        }
    }

    /// Total mass in grams: dry mass plus water.
    pub fn mass_g(&self) -> i128 {
        i128::from(self.dry_g) + i128::from(self.water_g)
    }

    /// `self + other`, or `None` on overflow.
    pub fn checked_add(self, other: Stock) -> Option<Stock> {
        Some(Stock::new(
            self.dry_g.checked_add(other.dry_g)?,
            self.water_g.checked_add(other.water_g)?,
            self.energy_j.checked_add(other.energy_j)?,
        ))
    }

    /// `-self`, or `None` on overflow.
    pub fn checked_neg(self) -> Option<Stock> {
        Some(Stock::new(
            self.dry_g.checked_neg()?,
            self.water_g.checked_neg()?,
            self.energy_j.checked_neg()?,
        ))
    }

    /// True if no amount is below zero.
    pub fn is_non_negative(&self) -> bool {
        Quantity::ALL.iter().all(|&q| self.get(q) >= 0)
    }

    /// True if all amounts are zero.
    pub fn is_zero(&self) -> bool {
        *self == Stock::ZERO
    }
}
