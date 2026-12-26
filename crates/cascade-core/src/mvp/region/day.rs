//! The day of the demo: two hours long (Alex, 2026-12-25; docs/world/day.md).
//!
//! The clock, the light and the shifts go twelve times quicker; tonnes, trips
//! and hands go as in life, so the stores stay as they are: they last twenty
//! minutes to an hour already. The page counts the same clock and moves the sun
//! (apps/mvp/src/game/day.mjs).
use super::super::World;
use serde::Deserialize;
use serde_json::{Value, json};

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct DayDef {
    /// How long a day is, seconds of the player.
    pub len_s: f64,
    /// The hour of the clock when the world begins.
    pub start_h: f64,
    /// The hours when a shift takes over, and how the shifts are called.
    pub shifts: Vec<f64>,
    pub names: Vec<String>,
    /// While one shift gives over to the next the lines stand, seconds.
    pub handover_s: f64,
}

impl DayDef {
    /// Hours since the midnight before the world began.
    pub fn hours(&self, t: f64) -> f64 {
        self.start_h + t / self.len_s.max(1.0) * 24.0
    }
    /// The number of the shift since the world began, and the hour when it took
    /// over, on the same count as `hours`.
    pub fn shift(&self, t: f64) -> (i64, f64) {
        let (h, n) = (self.hours(t), self.shifts.len().max(1) as i64);
        let day = (h / 24.0).floor();
        let mut best = (-n, f64::NEG_INFINITY);
        for d in [-1.0, 0.0] {
            for (i, s) in self.shifts.iter().enumerate() {
                let at = (day + d) * 24.0 + s;
                if at <= h && at > best.1 {
                    best = ((day + d) as i64 * n + i as i64, at);
                }
            }
        }
        best
    }
    pub fn name(&self, shift: i64) -> &str {
        let n = self.names.len().max(1) as i64;
        let i = shift.rem_euclid(n) as usize;
        self.names.get(i).map_or("", String::as_str)
    }
}

/// `7.5` → `07:30`.
fn clock(h: f64) -> String {
    let m = (h.rem_euclid(24.0) * 60.0).round() as i64 % 1440;
    format!("{:02}:{:02}", m / 60, m % 60)
}

impl World {
    /// The shifts take over by the clock: for a minute the lines stand.
    pub(super) fn day_tick(&mut self) {
        let d = &self.region.life.d.day;
        if d.shifts.is_empty() {
            return;
        }
        let (now, at) = d.shift(self.t);
        let since = (d.hours(self.t) - at) / 24.0 * d.len_s;
        // The first shift of the world has been there for half an hour.
        let over = since < d.handover_s && self.t > d.handover_s;
        self.region.net.rest = if over { 0.0 } else { 1.0 };
        let was = self.region.life.shift.replace(now);
        if was.is_some_and(|w| w != now) {
            let d = &self.region.life.d.day;
            let text = format!(
                "{}, заступила {} смена: минуту станки стоят",
                clock(at),
                d.name(now)
            );
            self.region.life.say("shift", "hub", "", text, "");
            self.fact("shift_over", json!({"shift": now}));
        }
    }

    pub(crate) fn clock_json(&self) -> Value {
        let d = &self.region.life.d.day;
        let (n, at) = d.shift(self.t);
        json!({"hour": (d.hours(self.t).rem_euclid(24.0) * 1e4).round() / 1e4, "len_s": d.len_s,
            "shift": d.name(n), "since": clock(at), "rest": self.region.net.rest < 1.0})
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::World;

    #[test]
    fn a_day_is_two_hours_and_has_three_shifts() {
        let w = World::new(1);
        let d = &w.region.life.d.day;
        assert_eq!(d.len_s, 7_200.0);
        assert_eq!(d.hours(0.0), 7.5);
        assert_eq!(d.hours(7_200.0), 31.5);
        // 07:30 is the first shift, the second takes over after 2 250 s, at 15:00.
        assert_eq!(d.name(d.shift(0.0).0), "первая");
        assert_eq!(d.name(d.shift(2_249.0).0), "первая");
        assert_eq!(d.name(d.shift(2_251.0).0), "вторая");
        assert_eq!(d.name(d.shift(4_651.0).0), "ночная");
        assert_eq!(d.name(d.shift(7_051.0).0), "первая");
        let mut last = d.shift(0.0).0;
        let mut n = 0;
        for k in 0..36_000 {
            let s = d.shift(f64::from(k)).0;
            assert!(s == last || s == last + 1, "one after the other");
            n += i32::from(s != last);
            last = s;
        }
        assert_eq!(n, 15, "three a day, five days");
    }

    /// The lines stand for a minute, and nothing is lost by it.
    #[test]
    fn while_a_shift_gives_over_the_lines_stand() {
        let mut w = World::new(1);
        let made = |w: &World| {
            let l = &w.region.net.ledger;
            l.made.iter().sum::<i64>() + l.dug.iter().sum::<i64>()
        };
        let mut stood = 0;
        let mut before = made(&w);
        for _ in 0..3_000 {
            w.t += 1.0;
            w.net_tick(1.0);
            w.life_tick(1.0);
            let now = made(&w);
            if w.region.net.rest == 0.0 {
                stood += 1;
                assert!(stood < 3 || now == before, "it works in the handover");
            }
            before = now;
        }
        assert!((55..=65).contains(&stood), "{stood} s");
        let said = w.facts.iter().filter(|f| f.kind == "shift_over").count();
        assert_eq!(said, 1);
        for g in 0..w.region.net.goods.len() {
            assert_eq!(w.region.net.leak(g), 0);
        }
    }
}
