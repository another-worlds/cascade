//! What a workshop has on its shelf (ADR 0106). The garage has a cell for every
//! unit of every machine and a few spares in each; a sold one leaves a hole,
//! and a crate of parts out of the settlement's store fills the holes while
//! there is one. The plant sells out of its own store. Nothing on a shelf comes
//! from nowhere: no crate, no spare.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, dist};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct ShelfDef {
    pub place: String,
    pub node: String,
    pub good: String,
    pub start: i64,
    pub cap: i64,
    /// Units of the good in a crate that is opened, and the spares in it.
    pub units: f64,
    pub gives: i64,
    pub every_s: f64,
    pub keep: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct WorksDef {
    pub place: String,
    pub node: String,
    pub good: String,
    pub per: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Shelf {
    /// `<machine>/<unit>` → how many lie there.
    pub cells: BTreeMap<String, i64>,
    /// Spares of an opened crate that found no room yet.
    pub rest: i64,
    pub next: f64,
}

impl World {
    /// The workshop near a point: the plant or the garage.
    pub(crate) fn shelf_near(&self, p: V3) -> Option<&'static str> {
        ["works", "garage"].into_iter().find(|id| {
            (self.places.get(id)).is_some_and(|pl| dist(pl.frame.origin, p) < pl.radius.max(70.0))
        })
    }

    /// Every unit that the machines of vehicles have.
    fn shelf_units(&self) -> Vec<String> {
        let codes = &self.region.diag.data.codes;
        (self.region.forge.data.machines.iter())
            .filter(|(id, _)| codes.contains_key(*id))
            .flat_map(|(id, m)| m.units.iter().map(move |u| format!("{id}/{}", u.id)))
            .collect()
    }

    /// The shelf as it is on the first morning.
    pub(crate) fn shelf_fill(&mut self) {
        let start = self.region.aid.data.shelf.start;
        let cells = self.shelf_units().into_iter().map(|key| (key, start));
        self.region.aid.shelf.cells = cells.collect();
    }

    /// How many spares of a unit a workshop has now.
    pub(crate) fn shelf_have(&self, place: &str, key: &str) -> i64 {
        let d = &self.region.aid.data;
        if place == d.works.place {
            let have = self.net_stock(&d.works.node, &d.works.good);
            return (have / d.works.per.max(1e-6)).floor() as i64;
        }
        self.region.aid.shelf.cells.get(key).copied().unwrap_or(0)
    }

    /// Why a spare is not there, in the words of who sells it.
    pub(crate) fn shelf_none(&self, place: &str, key: &str) -> String {
        let (m, u) = key.split_once('/').unwrap_or(("", ""));
        let name = (self.region.forge.data.machines.get(m))
            .and_then(|m| m.units.iter().find(|x| x.id == u))
            .map_or_else(String::new, |u| u.name.to_lowercase());
        if place == self.region.aid.data.works.place {
            return format!("{name}: в цеху кончились детали, ждут металл");
        }
        format!("{name}: на полке пусто, ждут ящик деталей")
    }

    /// Take one spare off a shelf; a word when it is empty.
    pub(crate) fn shelf_take(&mut self, place: &str, key: &str, why: &str) -> Res<()> {
        if self.shelf_have(place, key) < 1 {
            return Err(self.shelf_none(place, key));
        }
        let w = self.region.aid.data.works.clone();
        if place == w.place {
            return self.net_take(&w.node, &w.good, w.per, why);
        }
        if let Some(n) = self.region.aid.shelf.cells.get_mut(key) {
            *n -= 1;
        }
        let left = self.shelf_have(place, key);
        self.fact("shelf_out", json!({"unit": key, "left": left, "why": why}));
        Ok(())
    }

    /// A good spare back onto the shelf.
    pub(crate) fn shelf_back(&mut self, place: &str, key: &str) {
        if key.is_empty() {
            return;
        }
        let w = self.region.aid.data.works.clone();
        if place == w.place {
            self.net_give(&w.node, &w.good, w.per, "запасной обратно");
        } else if let Some(n) = self.region.aid.shelf.cells.get_mut(key) {
            *n += 1;
        }
    }

    /// The garage opens a crate when there is room for what is in it, or a
    /// cell is empty, and lays the spares where fewest are left.
    pub(crate) fn shelf_tick(&mut self) {
        if self.t < self.region.aid.shelf.next {
            return;
        }
        let d = self.region.aid.data.shelf.clone();
        self.region.aid.shelf.next = self.t + d.every_s;
        let s = &self.region.aid.shelf;
        let room: i64 = s.cells.values().map(|n| (d.cap - n).max(0)).sum();
        // On the first morning nothing is short yet: a crate waits for a hole.
        let sold = s.cells.values().any(|n| *n < d.start);
        let hole = s.cells.values().any(|n| *n < 1);
        let stock = self.net_stock(&d.node, &d.good);
        let wants = hole || (sold && room >= d.gives);
        if s.rest == 0 && wants && stock >= d.keep + d.units {
            let why = "ящик деталей на полку гаража";
            if self.net_take(&d.node, &d.good, d.units, why).is_ok() {
                self.region.aid.shelf.rest += d.gives;
                self.fact("shelf_crate", json!({"place": d.place, "gives": d.gives}));
            }
        }
        let s = &mut self.region.aid.shelf;
        while s.rest > 0 {
            let least = (s.cells.iter_mut())
                .filter(|(_, n)| **n < d.cap)
                .min_by_key(|(_, n)| **n);
            let Some((_, n)) = least else { break };
            *n += 1;
            s.rest -= 1;
        }
    }

    /// What the page draws on the shelf of the garage; `waits`: the store has
    /// no crate for it.
    pub(crate) fn shelf_json(&self) -> Value {
        let d = &self.region.aid.data.shelf;
        let s = &self.region.aid.shelf;
        let stock = self.net_stock(&d.node, &d.good);
        json!({"cells": s.cells, "cap": d.cap,
            "waits": stock < d.keep + d.units && s.rest == 0})
    }
}
