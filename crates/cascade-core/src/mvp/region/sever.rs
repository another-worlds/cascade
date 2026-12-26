//! The chain of the workshop «Север»: one thing goes round on hooks from the
//! bar to the stand (docs/design/workshop-sever of the art session, 2026-12-26).
//!
//! The number of a hook and the time say where it is and what hangs on it, so
//! nothing is kept for the thousands that nobody touches: how far off the middle
//! the thing was laid under the press comes out of the dice. What the player has
//! pressed is kept, with its grams, till the stand: the press says nothing, the
//! stand spins it and decides. The page draws the same count
//! (apps/mvp/src/region/sever.mjs).
use super::super::World;
use super::super::noise::hash3;
use serde_json::{Value, json};

/// A hook comes by in so many seconds: quicker than on the drawing (35), for
/// the demo, so that one can wait for the verdict at the stand.
pub const EVERY_S: f64 = 10.0;
/// Between two hooks, and all the way round, metres.
const STEP: f64 = 1.6;
/// Metres along the chain at which it passes the first press and the stand.
const PRESS: f64 = 21.1;
const STAND: f64 = 93.4;
/// What the lathe still takes away, millimetres off the middle.
pub const TAKES: f64 = 6.0;

/// A thing of the player's on the chain.
#[derive(Clone, Debug)]
pub struct Hung {
    /// The number of its hook.
    pub n: i64,
    pub off: f64,
    pub part_g: i64,
    pub pay: i64,
    pub node: String,
}

#[derive(Clone, Debug, Default)]
pub struct Sever {
    pub mine: Vec<Hung>,
    /// The last verdicts on the player's things: (hook, off, good).
    pub last: Option<(i64, f64, bool, f64)>,
    /// The last hook the stand has looked at; `None`: not yet.
    seen: Option<i64>,
    /// How many the stand let pass and how many it did not, since the world began.
    pub good: i64,
    pub bad: i64,
}

/// Which hook is at so many metres of the chain now: the one that comes there next.
fn hook_at(t: f64, s: f64) -> i64 {
    (t / EVERY_S - s / STEP).ceil() as i64
}

impl World {
    /// How far off the middle the shift laid this one: most well, one in
    /// fourteen badly. It is the number of the hook that decides.
    pub fn sever_off(&self, n: i64) -> f64 {
        if let Some(h) = self.region.sever.mine.iter().find(|h| h.n == n) {
            return h.off;
        }
        let d = |k: i64| hash3(self.seed ^ 0x5E7E, n, k, 3) % 1000;
        if d(1) < 72 {
            7.0 + d(2) as f64 / 200.0
        } else {
            d(2) as f64 / 220.0
        }
    }

    /// The player's thing goes onto the next hook that comes by the press.
    pub(crate) fn sever_hang(&mut self, node: &str, off: f64, part_g: i64, pay: i64) -> i64 {
        let mut n = hook_at(self.t, PRESS);
        while self.region.sever.mine.iter().any(|h| h.n == n) {
            n += 1;
        }
        self.region.sever.mine.push(Hung {
            n,
            off: off.abs(),
            part_g,
            pay,
            node: node.into(),
        });
        self.fact("sever_hung", json!({"hook": n, "off_mm": off, "g": part_g}));
        n
    }

    pub(crate) fn sever_tick(&mut self) {
        // The hooks that have come to the stand since the last look.
        let now = hook_at(self.t, STAND) - 1;
        // The first look counts what hangs there already as passed; what the
        // player hung is never left out, however long the world went on alone.
        let from = self.region.sever.seen.unwrap_or(now);
        self.region.sever.seen = Some(now);
        for n in from + 1..=now {
            let off = self.sever_off(n);
            let ok = off <= TAKES;
            if ok {
                self.region.sever.good += 1;
            } else {
                self.region.sever.bad += 1;
            }
            let Some(k) = self.region.sever.mine.iter().position(|h| h.n == n) else {
                continue;
            };
            let h = self.region.sever.mine.remove(k);
            self.region.sever.last = Some((n, h.off, ok, self.t));
            let who = "Стенд «Севера»";
            if ok {
                self.grams_to_net(&h.node, "parts", h.part_g, "ступица со стенда");
                let paid = self.pay(&format!("n:{}", h.node), "player", h.pay, "ступица");
                self.labour_did("part", &h.node, "", 1);
                let sum = if paid.is_ok() { h.pay } else { 0 };
                let text = format!("Ваша ступица идёт ровно, стрелка стоит. {sum} кр.");
                self.message(who, &text, "");
            } else {
                self.grams_to_net(&h.node, "metal", h.part_g, "брак со стенда");
                let text = format!(
                    "Ваша ступица бьёт: под прессом она легла на {:.0} мм в сторону. Дальше её точили, мотали и собирали шестеро. На плиту брака.",
                    h.off
                );
                self.message(who, &text, "");
            }
            self.fact(
                "sever_stand",
                json!({"hook": n, "off_mm": h.off, "ok": ok, "g": h.part_g}),
            );
        }
    }

    pub(crate) fn sever_json(&self) -> Value {
        let s = &self.region.sever;
        let mine: Vec<Value> = (s.mine.iter())
            .map(|h| json!({"n": h.n, "off": h.off}))
            .collect();
        let last = (s.last.as_ref()).map(|l| json!({"n": l.0, "off": l.1, "ok": l.2, "t": l.3}));
        json!({"every_s": EVERY_S, "seed": (self.seed % 1_000_000), "mine": mine, "last": last,
            "good": s.good, "bad": s.bad, "off": self.sever_list()})
    }

    /// The bad ones on the chain now, for the drawing: (hook, off).
    fn sever_list(&self) -> Vec<Value> {
        let (a, b) = (hook_at(self.t, 118.0), hook_at(self.t, 0.0));
        (a..=b)
            .map(|n| (n, self.sever_off(n)))
            .filter(|x| x.1 > TAKES)
            .map(|x| json!([x.0, (x.1 * 10.0).round() / 10.0]))
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_mistake_at_the_press_is_seen_at_the_stand() {
        for (off, ok) in [(2.0, true), (-9.0, false)] {
            let mut w = World::new(1);
            w.t = 1_000.0;
            w.sever_tick();
            let grams = |w: &World| {
                ["metal", "parts"]
                    .iter()
                    .map(|g| (w.net_stock("works", g) * 1e3).round() as i64)
                    .sum::<i64>()
            };
            let (was, money) = (grams(&w), w.econ.accounts["player"]);
            let n = w.sever_hang("works", off, 1_600_000, 9);
            assert_eq!(w.sever_off(n), off.abs());
            assert!(w.region.sever.last.is_none(), "the press is silent");
            let t0 = w.t;
            while w.region.sever.last.is_none() {
                w.t += 1.0;
                w.sever_tick();
                assert!(w.t - t0 < 600.0, "it never comes to the stand");
            }
            // From the press to the stand: 72 metres, 45 hooks.
            assert!((430.0..480.0).contains(&(w.t - t0)), "{}", w.t - t0);
            assert_eq!(w.region.sever.last.as_ref().unwrap().2, ok);
            let paid = if ok { 9 } else { 0 };
            assert_eq!(w.econ.accounts["player"], money + paid);
            assert_eq!(w.econ.money_sum(), 0);
            assert!(grams(&w) >= was, "the grams come back as parts or metal");
            assert!(w.region.sever.mine.is_empty());
        }
    }

    /// Whenever it is hung, from the first second on, it comes to the stand.
    #[test]
    fn no_hub_is_lost_whenever_it_was_hung() {
        let mut w = World::new(1);
        let mut hung = 0;
        for k in 0..900 {
            w.t = f64::from(k);
            w.sever_tick();
            if k % 7 == 0 && k < 400 {
                w.sever_hang("works", 1.0, 1_000, 1);
                hung += 1;
            }
        }
        // Then the world goes on by itself for an hour in one step.
        w.t += 3_600.0;
        w.sever_tick();
        let said = w.facts.iter().filter(|f| f.kind == "sever_stand").count();
        assert_eq!((said, w.region.sever.mine.len()), (hung, 0));
    }

    #[test]
    fn the_shift_spoils_one_in_fourteen() {
        let w = World::new(3);
        let bad = (0..14_000).filter(|n| w.sever_off(*n) > TAKES).count();
        assert!((800..1_250).contains(&bad), "{bad}");
        assert!((0..500).all(|n| w.sever_off(n) < 12.1 && w.sever_off(n) >= 0.0));
    }
}
