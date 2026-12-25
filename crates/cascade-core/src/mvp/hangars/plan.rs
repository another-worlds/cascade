//! The fixed part of the rotating hangars: sizes, times, the fleet and the
//! flight lines (`data/mvp-hangars.json`), read by the core, by the
//! generator of the places and by the page.
use super::super::math::{Quat, V3, add, dist, lerp, scale, sub};
use serde::Deserialize;
use std::collections::BTreeMap;
use std::f64::consts::PI;

pub const HANGARS_JSON: &str = include_str!("../../../data/mvp-hangars.json");
/// The ship's origin over the ground it stands on, metres.
pub const STAND: f64 = 3.5;
/// Samples of a flight line are no farther apart than this, metres.
const GAP: f64 = 6.0;

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Plan {
    pub place: String,
    /// The deck, the floor of the storey, the pallet's top on it, its ceiling.
    pub deck: f64,
    pub floor: f64,
    pub top: f64,
    pub ceiling: f64,
    pub pallet: Slab,
    pub platform: Slab,
    pub disc: f64,
    pub gates: Vec<GatePlan>,
    pub grid: Grid,
    /// The pilot's own hangar and the store of ships behind it (ADR 0099).
    pub private: Private,
    /// Places for empty pallets under each gate.
    pub magazine: i64,
    pub lift: Pace,
    pub roll: Pace,
    pub lid_s: f64,
    pub times: Times,
    /// The planned length of every phase, seconds: the stopwatch's other side.
    pub plan: BTreeMap<String, f64>,
    pub sky_max: usize,
    /// A gate rests this long before a freight boat may have it, seconds.
    pub breath_s: f64,
    /// How hard a ship slows down for its waiting point, m/s².
    pub brake: f64,
    /// The waiting point on the lines `in` and `steep`: the index of a point.
    pub hold: usize,
    pub hold_steep: usize,
    /// A ship this far out has left the gate, metres.
    pub clear_m: f64,
    /// Where the pilot waits for a gate.
    pub wait: V3,
    pub lines: Lines,
    pub kinds: BTreeMap<String, KindPlan>,
    pub fleet: Vec<Regular>,
    pub stay: [i64; 2],
    pub trip: BTreeMap<String, [i64; 2]>,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
pub struct Slab {
    pub w: f64,
    pub l: f64,
    pub h: f64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
pub struct Pace {
    pub v: f64,
    pub a: f64,
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct GatePlan {
    pub id: String,
    pub name: String,
    pub pad: String,
    pub x: f64,
    pub z: f64,
    pub col: usize,
}

/// The pilot's own hangar: `data/mvp-hangars.json`, `private`.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Private {
    pub name: String,
    /// The cells of the stand and of the half to live in, (column, row).
    pub stand: [usize; 2],
    pub hall: [usize; 2],
    pub gate: Shutter,
    /// The lines of the two gates, place-local z.
    pub front: f64,
    pub back: f64,
    pub vault: VaultPlan,
    pub room: RoomPlan,
    pub crane: super::crane::CranePlan,
    pub freight: super::freight::FreightPlan,
    pub posts: Vec<Post>,
    pub own: Vec<OwnPlan>,
}

#[derive(Clone, Copy, Debug, Default, Deserialize)]
pub struct Shutter {
    pub w: f64,
    pub h: f64,
    /// Seconds to open.
    pub s: f64,
}

/// The store of ships in the deep hangar: a lane along its back and a row of
/// berths. In the flat plan of the storey: `room` says how far away it is.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct VaultPlan {
    pub name: String,
    /// The middles of the berths, x, the one nearest to the stand first.
    pub berths: Vec<f64>,
    pub lane: f64,
    pub row: f64,
    pub roll: Pace,
}

/// The room that carries the ship between the storey and the deep hangar.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct RoomPlan {
    /// Half its floor, x and z, round the stand, and its height.
    pub half: [f64; 2],
    pub h: f64,
    /// Metres down the shaft, then metres to the north along the bridge.
    pub down: f64,
    pub along: f64,
    pub pace_y: Pace,
    pub pace_z: Pace,
    /// Seconds: the locks at both ends, the walls, the door to the stairs.
    pub lock_s: i64,
    pub wall_s: f64,
    pub side_s: f64,
    /// How long an empty room waits on top for whoever called it.
    pub stay_s: i64,
    /// Where one stands at its door in the hall of the stairs, eyes.
    pub landing: V3,
}

/// A ship terminal: the middle of its screen.
#[derive(Clone, Debug, Default, Deserialize)]
pub struct Post {
    pub id: String,
    pub name: String,
    pub pos: V3,
    pub face: V3,
}

/// A ship of the pilot as the world begins.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct OwnPlan {
    pub name: String,
    pub note: String,
    pub hull: String,
    pub accent: String,
    pub fuel_g: i64,
    /// (part, amount, cause).
    pub wear: Vec<(String, i64, String)>,
    /// The hull by sectors, 0…100; empty: whole.
    pub sectors: Vec<i64>,
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct Grid {
    pub x0: f64,
    pub col0: usize,
    pub pitch: f64,
    pub cols: usize,
    pub rows: Vec<f64>,
    pub edges: Vec<f64>,
    pub wall: f64,
    /// Cells of the rock, as (column, row).
    pub solid: Vec<[usize; 2]>,
}

/// Whole seconds.
#[derive(Clone, Copy, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Times {
    pub clamp: i64,
    pub out: i64,
    pub store: i64,
    pub clear: i64,
    pub hold: i64,
    pub land: i64,
    pub warn: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
pub struct Lines {
    #[serde(rename = "in")]
    pub come: Vec<Vec<[f64; 4]>>,
    pub steep: Vec<Vec<[f64; 4]>>,
    pub out: Vec<Vec<[f64; 4]>>,
    pub high: Vec<Vec<[f64; 4]>>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct KindPlan {
    pub name: String,
    pub half: V3,
    pub seats: i64,
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct Regular {
    pub name: String,
    pub kind: String,
    pub port: String,
}

impl Plan {
    pub fn load() -> Plan {
        serde_json::from_str(HANGARS_JSON).unwrap_or_default()
    }

    /// The middle of a cell of the storey, place-local x and z.
    pub fn cell(&self, c: [usize; 2]) -> [f64; 2] {
        let g = &self.grid;
        [g.x0 + (c[0] as f64 - g.col0 as f64) * g.pitch, g.rows[c[1]]]
    }
}

/// A pose on a line: where, the heading (0 looks along −z, + to the left),
/// the nose over the horizon and the bank, radians, and the line's speed.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Pose {
    pub pos: V3,
    pub yaw: f64,
    pub pitch: f64,
    pub bank: f64,
    pub speed: f64,
}

impl Pose {
    pub fn q(&self) -> Quat {
        Quat::axis_angle([0.0, 1.0, 0.0], self.yaw)
            .compose(Quat::axis_angle([1.0, 0.0, 0.0], self.pitch))
            .compose(Quat::axis_angle([0.0, 0.0, 1.0], self.bank))
    }
}

/// A flight line: a smooth curve through its points. The squares of the
/// speeds are joined by straight lines, so every piece has one acceleration.
#[derive(Clone, Debug, Default)]
pub struct Line {
    s: Vec<f64>,
    at: Vec<Pose>,
    /// Seconds from the start of a run at the line's own speeds.
    t: Vec<f64>,
    /// Metres from the start to each of the points that made it.
    pub marks: Vec<f64>,
}

impl Line {
    pub fn new(points: &[[f64; 4]]) -> Line {
        let p: Vec<V3> = points.iter().map(|a| [a[0], a[1], a[2]]).collect();
        let last = p.len() - 1;
        let unit = |i: usize| scale(sub(p[i + 1], p[i]), 1.0 / dist(p[i], p[i + 1]).max(1e-9));
        // The way through a point is between the ways to it and from it.
        let slope = |i: usize, own: V3| match i {
            0 => own,
            i if i >= last => own,
            i => scale(add(unit(i - 1), unit(i)), 0.5),
        };
        let mut line = Line::default();
        let (mut at, mut speed2): (Vec<V3>, Vec<(usize, f64)>) = (Vec::new(), Vec::new());
        for i in 0..last {
            let l = dist(p[i], p[i + 1]).max(1e-9);
            let n = (l / GAP).ceil().max(2.0) as usize;
            let (a, b) = (slope(i, unit(i)), slope(i + 1, unit(i)));
            for j in 0..n {
                let t = j as f64 / n as f64;
                let (t2, t3) = (t * t, t * t * t);
                let k = [
                    2.0 * t3 - 3.0 * t2 + 1.0,
                    (t3 - 2.0 * t2 + t) * l,
                    3.0 * t2 - 2.0 * t3,
                    (t3 - t2) * l,
                ];
                at.push(
                    [0, 1, 2]
                        .map(|c| k[0] * p[i][c] + k[1] * a[c] + k[2] * p[i + 1][c] + k[3] * b[c]),
                );
                speed2.push((i, t));
            }
        }
        at.push(p[last]);
        speed2.push((last, 0.0));
        let n = at.len();
        line.s = vec![0.0; n];
        for i in 1..n {
            line.s[i] = line.s[i - 1] + dist(at[i - 1], at[i]);
        }
        for (i, (_, t)) in speed2.iter().enumerate() {
            if *t == 0.0 {
                line.marks.push(line.s[i]);
            }
        }
        let v = |i: usize| {
            let (k, _) = speed2[i];
            if k >= last {
                return points[last][3];
            }
            let (a, b) = (points[k][3], points[k + 1][3]);
            let f = (line.s[i] - line.marks[k]) / (line.marks[k + 1] - line.marks[k]).max(1e-9);
            lerp(a * a, b * b, f).max(0.0).sqrt()
        };
        // The heading is that of the way over the ground; a ship that goes
        // straight up or down keeps the one it had.
        let mut poses: Vec<Pose> = Vec::with_capacity(n);
        for i in 0..n {
            let (a, b) = (at[i.saturating_sub(1)], at[(i + 1).min(n - 1)]);
            let d = scale(sub(b, a), 1.0 / dist(a, b).max(1e-9));
            let flat = d[0].hypot(d[2]);
            let speed = v(i);
            let yaw = if flat < 0.35 {
                f64::NAN
            } else {
                (-d[0]).atan2(-d[2])
            };
            let k = ((speed - 15.0) / 45.0).clamp(0.0, 1.0);
            poses.push(Pose {
                pos: at[i],
                yaw,
                pitch: d[1].asin().clamp(-0.45, 0.45) * k,
                bank: 0.0,
                speed,
            });
        }
        let first = poses.iter().map(|p| p.yaw).find(|y| !y.is_nan());
        let mut yaw = first.unwrap_or(0.0);
        for p in &mut poses {
            if !p.yaw.is_nan() {
                yaw += wrap(p.yaw - yaw);
            }
            p.yaw = yaw;
        }
        // The gates look along +z: a ship comes in nose to −z and goes out
        // nose to +z, whatever the last metres of the way do.
        for (i, p) in poses.iter_mut().enumerate() {
            let near = |z: V3| dist(p.pos, z) < 45.0;
            if (i > n / 2 && near(at[n - 1])) || (i < n / 2 && near(at[0])) {
                p.yaw = (p.yaw / PI).round() * PI;
            }
        }
        for i in 1..n - 1 {
            let turn =
                (poses[i + 1].yaw - poses[i - 1].yaw) / (line.s[i + 1] - line.s[i - 1]).max(1e-9);
            poses[i].bank = (turn * poses[i].speed.powi(2) / 9.8)
                .atan()
                .clamp(-0.5, 0.5);
        }
        for _ in 0..12 {
            let was = poses.clone();
            for i in 1..n - 1 {
                let mean = |f: fn(&Pose) -> f64| {
                    (f(&was[i - 1]) + 2.0 * f(&was[i]) + f(&was[i + 1])) * 0.25
                };
                poses[i].yaw = mean(|p| p.yaw);
                poses[i].pitch = mean(|p| p.pitch);
                poses[i].bank = mean(|p| p.bank);
            }
        }
        line.t = vec![0.0; n];
        for i in 1..n {
            let mean = (poses[i - 1].speed + poses[i].speed) * 0.5;
            line.t[i] = line.t[i - 1] + (line.s[i] - line.s[i - 1]) / mean.max(0.2);
        }
        line.at = poses;
        line
    }

    pub fn length(&self) -> f64 {
        self.s.last().copied().unwrap_or(0.0)
    }

    fn spot(&self, s: f64) -> (usize, f64) {
        let n = self.s.len();
        let i = self.s.partition_point(|x| *x <= s).clamp(1, n - 1);
        let f = (s - self.s[i - 1]) / (self.s[i] - self.s[i - 1]).max(1e-9);
        (i, f.clamp(0.0, 1.0))
    }

    pub fn at(&self, s: f64) -> Pose {
        let (i, f) = self.spot(s);
        let (a, b) = (&self.at[i - 1], &self.at[i]);
        let l = |x: f64, y: f64| lerp(x, y, f);
        Pose {
            pos: [0, 1, 2].map(|k| l(a.pos[k], b.pos[k])),
            yaw: l(a.yaw, b.yaw),
            pitch: l(a.pitch, b.pitch),
            bank: l(a.bank, b.bank),
            speed: l(a.speed.powi(2), b.speed.powi(2)).sqrt(),
        }
    }

    /// Seconds from here to the end at the line's own speeds.
    pub fn left(&self, s: f64) -> f64 {
        let (i, f) = self.spot(s);
        let t = lerp(self.t[i - 1], self.t[i], f);
        self.t.last().copied().unwrap_or(0.0) - t
    }
}

/// An angle between −π and π.
pub fn wrap(a: f64) -> f64 {
    let t = std::f64::consts::TAU;
    a - (a / t).round() * t
}
