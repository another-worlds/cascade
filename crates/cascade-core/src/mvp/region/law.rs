//! Law and reputation: crimes, witnesses, wanted levels, prison and escape.
use super::super::World;
use super::super::economy::Res;
use super::super::math::V3;
use super::Region;
use serde_json::{Value, json};
use std::collections::BTreeMap;

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Law {
    /// Reputation by organisation, −1000…1000.
    pub rep: BTreeMap<String, i64>,
}

impl Law {
    pub fn new(r: &Region) -> Law {
        Law {
            rep: r
                .data
                .orgs
                .iter()
                .map(|(k, o)| (k.clone(), o.start))
                .collect(),
        }
    }
}

/// The part's own data for the page (`region().law`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    /// Something forbidden was done to `org` (an organisation, or an owner's
    /// name) at a system point: the law looks for witnesses. Kinds: `theft`,
    /// `car_theft`, `assault`, `murder`, `trespass`, `damage`, `escape`.
    pub(crate) fn law_crime(&mut self, kind: &str, org: &str, at: V3, how: &str) {
        self.fact(
            "crime",
            json!({"crime": kind, "org": org, "at": at, "how": how}),
        );
    }

    /// Change the reputation with an organisation.
    pub(crate) fn law_rep(&mut self, org: &str, delta: i64, why: &str) {
        let Some(r) = self.region.law.rep.get_mut(org) else {
            return;
        };
        let was = *r;
        *r = (*r + delta).clamp(-1000, 1000);
        let now = *r;
        if now != was {
            self.fact(
                "rep",
                json!({"org": org, "delta": now - was, "rep": now, "why": why}),
            );
        }
    }

    pub(crate) fn law_rep_of(&self, org: &str) -> i64 {
        self.region.law.rep.get(org).copied().unwrap_or(0)
    }

    /// Work in the prison takes seconds off the sentence.
    pub(crate) fn law_merit(&mut self, _seconds: i64, _why: &str) {}

    /// The bed a prisoner wakes in, when the player is one: (place, spot).
    pub(crate) fn law_wake(&self) -> Option<(String, String)> {
        None
    }

    /// The guard (or another person of the law's part) that a ray meets
    /// first: (metres, `guard:<id>`).
    pub(crate) fn law_ray(&self, _o: V3, _d: V3, _max: f64, _skip: &str) -> Option<(f64, String)> {
        None
    }

    pub(crate) fn law_hit(&mut self, _target: &str, _dmg: i64, _at: V3, _by: &str) {}

    pub(crate) fn law_tick(&mut self, _dt: f64) {}

    pub(crate) fn law_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn law_json(&self) -> Value {
        json!({"rep": self.region.law.rep})
    }

    pub(crate) fn law_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
