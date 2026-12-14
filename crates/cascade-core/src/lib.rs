//! # Cascade core
//!
//! The world lives here. Views (2D now, 3D later) only draw it and send
//! player actions as [`Fact`]s.
//!
//! Every thing is a short signature, a [`Passport`], for the level above and
//! a whole system for the level below. A node is collapsed (only its passport
//! is in memory) or expanded (its children are in memory too). Collapse and
//! expand never change the world: dry mass, water and energy stay exact, and
//! every change a player made survives.
//!
//! How:
//! - A node's children come from its seed, so untouched detail is not
//!   stored: each expand makes it again, the same.
//! - Detail that differs from its seed (a part a player changed, water that
//!   moved) is saved when its parent collapses.
//! - Changes that reach a collapsed node wait in its `pending` list. When the
//!   node expands, they are split among its children, in order.
//! - Splits use whole numbers (largest remainder), so sums stay exact.

pub mod catalog;
pub mod demo;
pub mod economy;
mod error;
mod fact;
mod node;
mod passport;
pub mod path;
mod rating;
mod rng;
pub mod service;
mod split;
mod stock;
pub mod workshop;
mod world;

pub use catalog::{Axis, Catalog, Kind, Level, RatingSource, RatingSpec, Share, Slot};
pub use error::Error;
pub use fact::Fact;
pub use node::{Node, State};
pub use passport::Passport;
pub use rating::{Label, Rating, Ratings};
pub use rng::SplitMix64;
pub use split::split_exact;
pub use stock::{Quantity, Stock};
pub use world::World;

/// Result type of the core.
pub type Result<T> = std::result::Result<T, Error>;

pub mod day_one;
