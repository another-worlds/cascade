//! The weapon of the fallen. It lies beside him with what is left in its
//! cell and can be taken like any thing. A raider's belongs to nobody; a
//! soldier's is the garrison's: taking it is a theft, and a soldier who sees
//! it in the hands later knows it by its number.
use super::super::super::World;
use super::super::super::math::{V3, dist, mad, norm, sub};
use super::super::super::noise::{hash3, unit};
use super::super::super::terrain::MOON_CENTER;
use super::super::person::TLoc;
use serde_json::json;
use std::collections::BTreeMap;

/// A soldier reads a number from this close, metres.
const READS: f64 = 9.0;

impl World {
    /// A weapon of a kind falls at `pos` out of somebody's hands. `side`:
    /// `garrison` or `rust`; `seed` makes its quality and its charge.
    pub(crate) fn arms_drop(&mut self, kind: &str, side: &str, pos: V3, seed: u64) -> String {
        let d = self.fdata();
        let Some(w) = d.weapons.get(kind) else {
            return String::new();
        };
        let h = hash3(self.seed ^ 0xA2E5, seed as i64, kind.len() as i64, 7);
        let soldier = side == "garrison";
        // Soldiers' weapons are kept well, raiders' are what they are.
        let q = if soldier {
            520 + (unit(h, 1) * 90.0) as i64
        } else {
            360 + (unit(h, 1) * 210.0) as i64
        };
        // Some carry a better part than the factory's.
        let mut parts: BTreeMap<String, String> = w.factory.clone();
        for s in &w.slots {
            if unit(h, 11 + s.slot.len() as u64) < if soldier { 0.2 } else { 0.35 } {
                let n = s.opts.len() as f64;
                let id = &s.opts[(unit(h, 23 + s.slot.len() as u64) * n) as usize % s.opts.len()];
                if id.is_empty() {
                    parts.remove(&s.slot);
                } else {
                    parts.insert(s.slot.clone(), id.clone());
                }
            }
        }
        let up = norm(sub(pos, MOON_CENTER));
        let a = unit(h, 2) * std::f64::consts::TAU;
        let side_v = norm(super::super::super::math::cross(
            up,
            [a.cos(), 0.3, a.sin()],
        ));
        let at = self
            .surface_under(mad(mad(pos, side_v, 0.75), up, 0.6), 0.2)
            .pos;
        let owner = soldier.then_some("garrison");
        let by = if soldier {
            "гарнизон"
        } else {
            "Ржавые"
        };
        let id = self.arms_make(kind, &parts, q, by, owner, TLoc::World { pos: at, yaw: a });
        if id.is_empty() {
            return id;
        }
        let ld = &self.region.arms.data.loot;
        let share = ld.left[0] + (ld.left[1] - ld.left[0]) * unit(h, 3);
        let full = self.arms_cell_of(&id, kind);
        let left = (full as f64 * share).floor() as i64;
        self.region.arms.cells.insert(id.clone(), left);
        self.region.arms.dropped.push((id.clone(), self.t));
        self.fact(
            "arms_dropped",
            json!({"thing": id, "kind": kind, "side": side, "at": at, "left": left}),
        );
        id
    }

    /// Weapons that nobody took go when nobody looks; a soldier knows a
    /// stolen one.
    pub(super) fn loot_tick(&mut self) {
        self.loot_known();
        if self.region.arms.dropped.is_empty() {
            return;
        }
        let ld = self.region.arms.data.loot.clone();
        let e = self.region.person.eyes;
        let list = std::mem::take(&mut self.region.arms.dropped);
        let over = list.len().saturating_sub(ld.most);
        let mut left = Vec::with_capacity(list.len());
        for (i, (id, t)) in list.into_iter().enumerate() {
            let Some(x) = self.thing(&id) else { continue };
            // Taken by somebody: it is a thing like the others.
            let TLoc::World { pos, .. } = x.loc else {
                continue;
            };
            let away = e.is_none_or(|e| dist(e, pos) > ld.far);
            if i < over || (self.t - t > ld.s && away) {
                self.region.arms.cells.remove(&id);
                self.thing_gone(&id, "убрано");
                continue;
            }
            left.push((id, t));
        }
        self.region.arms.dropped = left;
    }

    /// A stolen weapon of the garrison in the hands before a soldier.
    fn loot_known(&mut self) {
        if self.law_holds() || self.prison_holds() || self.region.person.mode == 2 {
            return;
        }
        let Some(e) = self.region.person.eyes else {
            return;
        };
        let Some(t) = self.thing_in_hand().filter(|t| {
            t.stolen
                && t.owner.as_deref() == Some("garrison")
                && self.region.forge.data.weapons.contains_key(&t.kind)
                && !self.region.arms.known.contains(&t.id)
        }) else {
            return;
        };
        let seen = self.region.squads.groups.iter().any(|g| {
            g.side == super::super::squads::Side::Garrison
                && g.men.iter().any(|m| {
                    m.fights()
                        && dist(m.pos, e) < READS
                        && self.law_clear(mad(m.pos, norm(sub(m.pos, MOON_CENTER)), 1.6), e)
                })
        });
        if seen {
            self.region.arms.known.push(t.id.clone());
            let how = format!("в руках оружие гарнизона: {}", t.name.to_lowercase());
            self.law_crime("theft", "garrison", e, &how);
        }
    }
}
