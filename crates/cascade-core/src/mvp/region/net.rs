//! The trade network: stocks, production lines, prices, trucks on the roads.
use super::super::World;
use super::super::economy::Res;
use super::Region;
use serde_json::{Value, json};
use std::collections::BTreeMap;

/// The debugger's starts of this part.
pub const STAGES: &[&str] = &["start"];

#[derive(Clone, Debug, Default)]
pub struct Net {
    /// Whole thousandths of a unit, by node and good.
    pub stock: BTreeMap<String, BTreeMap<String, i64>>,
}

impl Net {
    pub fn new(_seed: u64, r: &Region) -> Net {
        let mut n = Net::default();
        for d in &r.data.nodes {
            let m = d
                .start
                .iter()
                .map(|(g, v)| (g.clone(), (v * 1000.0).round() as i64))
                .collect();
            n.stock.insert(d.id.clone(), m);
        }
        n
    }
}

/// The part's own data for the page (`region().net`).
pub fn fixed() -> Value {
    Value::Null
}

impl World {
    /// Units of a good in a node's stock.
    pub(crate) fn net_stock(&self, node: &str, good: &str) -> f64 {
        self.region
            .net
            .stock
            .get(node)
            .and_then(|m| m.get(good))
            .map_or(0.0, |v| *v as f64 / 1000.0)
    }

    /// Take units out of a node's stock; refuses when there are fewer.
    pub(crate) fn net_take(&mut self, node: &str, good: &str, units: f64, why: &str) -> Res<()> {
        let n = (units * 1000.0).round() as i64;
        let s = self
            .region
            .net
            .stock
            .get_mut(node)
            .and_then(|m| m.get_mut(good))
            .ok_or("этого здесь не держат")?;
        if *s < n {
            return Err("на складе столько нет".into());
        }
        *s -= n;
        self.fact(
            "net_out",
            json!({"node": node, "good": good, "milli": n, "why": why}),
        );
        Ok(())
    }

    /// Put units into a node's stock, up to its cap; how many went in.
    pub(crate) fn net_give(&mut self, node: &str, good: &str, units: f64, why: &str) -> f64 {
        let cap = self
            .region
            .data
            .node(node)
            .and_then(|n| n.cap.get(good))
            .map_or(0, |v| (v * 1000.0).round() as i64);
        let Some(m) = self.region.net.stock.get_mut(node) else {
            return 0.0;
        };
        let s = m.entry(good.into()).or_default();
        let n = ((units * 1000.0).round() as i64).min((cap - *s).max(0));
        *s += n;
        if n > 0 {
            self.fact(
                "net_in",
                json!({"node": node, "good": good, "milli": n, "why": why}),
            );
        }
        n as f64 / 1000.0
    }

    /// The price of a unit at a node now, credits.
    pub(crate) fn net_price(&self, _node: &str, good: &str) -> i64 {
        self.region.data.goods.get(good).map_or(0, |g| g.base)
    }

    /// A production line's machine broke or works again.
    pub(crate) fn net_machine(&mut self, _node: &str, _machine: &str, _ok: bool) {}

    /// A vehicle was destroyed: when it is a truck of the network, its load
    /// is lost.
    pub(crate) fn net_truck_lost(&mut self, _truck: &str, _why: &str) {}

    /// A node changes hands: captured (true) or free again.
    pub(crate) fn net_captured(&mut self, _node: &str, _captured: bool) {}

    pub(crate) fn net_tick(&mut self, _dt: f64) {}

    pub(crate) fn net_act(&mut self, _kind: &str, _a: &Value) -> Option<Res<Value>> {
        None
    }

    pub(crate) fn net_json(&self) -> Value {
        json!({})
    }

    pub(crate) fn net_setup(&mut self, _scenario: &str, _stage: &str) -> Option<Res<Value>> {
        None
    }
}
