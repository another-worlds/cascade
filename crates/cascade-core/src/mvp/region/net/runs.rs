//! The runs worth driving for the player: what to buy where and where to
//! carry it, counted crate by crate, for every crate moves both prices. The
//! wristband shows this list (`net.runs` of the region's state).
use super::super::super::World;
use super::{BAY, Net, U};
use serde_json::{Value, json};

/// Seconds a run costs besides the road: the docks at both ends.
const DOCKS_S: f64 = 90.0;
/// Runs in the list.
const LIST: usize = 10;

/// A run: from, to, good, crates, what they cost, what is left after the sale.
struct Run {
    a: usize,
    b: usize,
    g: usize,
    n: i64,
    cost: i64,
    gain: i64,
}

impl Net {
    /// The best batch from `a` to `b` that `purse` pays for; with an empty
    /// purse the gain of the first crate, with no crate counted.
    fn batch(&self, a: usize, b: usize, g: usize, purse: i64) -> Option<Run> {
        let (from, to) = (&self.nodes[a], &self.nodes[b]);
        let most = (from.stock[g] / U).min((to.cap[g] - to.stock[g]) / U);
        let (mut cost, mut gain) = (0, 0);
        let mut best: Option<Run> = None;
        for i in 0..most.min(BAY as i64) {
            let ask = self.ask(a, g, i);
            let left = self.bid(b, g, i) - ask;
            if i == 0 && left <= 0 {
                return None;
            }
            if cost + ask > purse {
                break;
            }
            cost += ask;
            gain += left;
            if best.as_ref().is_none_or(|r| gain > r.gain) {
                let n = i + 1;
                best = Some(Run {
                    a,
                    b,
                    g,
                    n,
                    cost,
                    gain,
                });
            }
        }
        best.or_else(|| {
            (most > 0).then(|| {
                let cost = self.ask(a, g, 0);
                let gain = self.bid(b, g, 0) - cost;
                Run {
                    a,
                    b,
                    g,
                    n: 0,
                    cost,
                    gain,
                }
            })
        })
    }

    /// The best runs for a purse, the most money an hour first; a good goes
    /// to a node in the list once, from its best source.
    fn best_runs(&self, purse: i64) -> Vec<Run> {
        let open = |i: usize| {
            let n = &self.nodes[i];
            n.trades && n.known && !n.captured
        };
        let all: Vec<usize> = (0..self.nodes.len()).filter(|i| open(*i)).collect();
        let hour = |r: &Run| r.gain as f64 / (self.way[r.a][r.b] / self.speed + DOCKS_S);
        let mut out: Vec<Run> = Vec::new();
        for g in 0..self.goods.len() {
            for &b in &all {
                let best = all
                    .iter()
                    .filter(|a| **a != b)
                    .filter_map(|a| self.batch(*a, b, g, purse))
                    .max_by(|x, y| (x.n > 0, hour(x)).partial_cmp(&(y.n > 0, hour(y))).unwrap());
                out.extend(best);
            }
        }
        out.sort_by(|x, y| (y.n > 0, hour(y)).partial_cmp(&(x.n > 0, hour(x))).unwrap());
        out.truncate(LIST);
        out
    }
}

impl World {
    pub(super) fn trade_runs(&self) -> Value {
        let net = &self.region.net;
        let purse = *self.econ.accounts.get("player").unwrap_or(&0);
        let list: Vec<Value> = net
            .best_runs(purse)
            .iter()
            .map(|r| {
                json!({"good": net.goods[r.g], "from": net.nodes[r.a].id, "to": net.nodes[r.b].id,
                    "n": r.n, "cost": r.cost, "gain": r.gain, "way": net.way[r.a][r.b].round(),
                    "price": net.ask(r.a, r.g, 0), "buy": net.bid(r.b, r.g, 0)})
            })
            .collect();
        json!(list)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A run of the list brings what it promises: the crates one by one at
    /// the prices of the two stores, and the purse is never overdrawn.
    #[test]
    fn a_run_is_counted_crate_by_crate() {
        let mut w = World::new(1);
        w.net_find_docks(); // who has a market is read from the places
        let net = &w.region.net;
        for purse in [0, 60, 200, 5_000] {
            for r in net.best_runs(purse) {
                let cost: i64 = (0..r.n).map(|i| net.ask(r.a, r.g, i)).sum();
                let back: i64 = (0..r.n).map(|i| net.bid(r.b, r.g, i)).sum();
                assert!(cost <= purse, "{purse}: {cost}");
                if r.n > 0 {
                    assert_eq!((r.cost, r.gain), (cost, back - cost));
                }
                assert!(r.gain > 0 && r.n <= BAY as i64);
                assert!(net.nodes[r.a].trades && net.nodes[r.b].trades);
            }
        }
        let rich = net.best_runs(5_000);
        assert!(!rich.is_empty(), "the morning's shortages are worth a run");
        assert!(rich.iter().all(|r| r.n > 0));
    }
}
