//! What a vehicle stands on and meets: the moon, the floors and walls of a
//! place, a ship that stands there with its ramp down (ADR 0105).
//!
//! A vehicle is the same everywhere; only "down" and the ground differ. On the
//! moon the wheels' hubs pull it down, in the city its own weight does.
use super::super::super::World;
use super::super::super::economy::{CELLS, Loc, SCU};
use super::super::super::flight::Mode;
use super::super::super::hangars::PLAYER;
use super::super::super::math::{Quat, V3, dist, dot, len, mad, norm, scale, sub};
use super::super::super::places::Frame;
use super::super::super::stern::{BAY, DECK, DOOR_TOP, DOOR_X, RAMP_L, RAMP_X, SILL_Z};
use super::super::super::terrain::{MOON, MOON_CENTER, PLANET, R_M, R_P};
use super::{CLAMP, G};

/// Which way is down for a vehicle, and how strongly.
#[derive(Clone, Copy, Debug)]
pub(crate) enum Sky {
    Moon,
    /// A place with its own weight: its up, its origin, its gravity.
    Place(V3, V3, f64),
}

impl Sky {
    pub fn up(&self, p: V3) -> V3 {
        match self {
            Sky::Moon => norm(sub(p, MOON_CENTER)),
            Sky::Place(up, ..) => *up,
        }
    }
    /// Metres over the moon's mean level, or over the origin of the place.
    pub fn high(&self, p: V3) -> f64 {
        match self {
            Sky::Moon => len(sub(p, MOON_CENTER)) - R_M,
            Sky::Place(up, at, _) => dot(sub(p, *at), *up),
        }
    }
    pub fn weight(&self) -> f64 {
        match self {
            Sky::Moon => G,
            Sky::Place(.., g) => *g,
        }
    }
    /// The pull of the hubs: only where the weight alone would not hold it.
    pub fn clamp(&self) -> f64 {
        match self {
            Sky::Moon => CLAMP,
            Sky::Place(..) => 0.0,
        }
    }
}

/// Is this point near the moon?
pub(crate) fn on_moon(p: V3) -> bool {
    dist(p, MOON_CENTER) < R_M + 60_000.0
}

/// What a vehicle can touch near it this tick.
#[derive(Clone, Debug, Default)]
pub(crate) struct Near {
    pub frame: Frame,
    /// Floors: min x, min z, max x, max z, y.
    pub floors: Vec<[f64; 5]>,
    /// Ramps along z: min x, min z, max x, max z, y at min z, y at max z.
    pub slopes: Vec<[f64; 6]>,
    /// Boxes: min, max.
    pub solids: Vec<(V3, V3)>,
}

/// A frame of a body that stands somewhere: its origin and its turn.
pub(crate) fn frame_of(pos: V3, q: Quat) -> Frame {
    Frame {
        origin: pos,
        x: q.rotate([1.0, 0.0, 0.0]),
        y: q.rotate([0.0, 1.0, 0.0]),
        z: q.rotate([0.0, 0.0, 1.0]),
    }
}

impl World {
    pub(crate) fn fleet_sky(&self, p: V3) -> Sky {
        if on_moon(p) {
            return Sky::Moon;
        }
        let near = (self.places.list.iter())
            .map(|(_, pl)| (dist(pl.frame.origin, p), pl))
            .min_by(|a, b| a.0.total_cmp(&b.0));
        near.map_or(Sky::Moon, |(_, pl)| {
            Sky::Place(pl.frame.y, pl.frame.origin, pl.gravity)
        })
    }

    /// The floors and boxes round a point of the ground.
    pub(super) fn fleet_near(&self, p: V3, r: f64) -> Vec<Near> {
        let mut out = self.near_places(p, r);
        // The stones of the ambush places (`squads.rs`).
        if let Some((frame, solids)) = self.squads_solids(p, r) {
            out.push(Near {
                frame,
                solids,
                ..Near::default()
            });
        }
        self.near_ships(p, &mut out);
        out
    }

    /// The same without the ships.
    pub(crate) fn near_places(&self, p: V3, r: f64) -> Vec<Near> {
        let mut out = Vec::new();
        for (id, pl) in &self.places.list {
            if dist(pl.frame.origin, p) > pl.radius.max(700.0) + 60.0 {
                continue;
            }
            let l = pl.frame.to_local(p);
            // The hangars under the port go deep: only what is at this height counts.
            let deep = self.hangar.on && *id == self.hangar.plan.place;
            if !deep && l[1].abs() > 60.0 {
                continue;
            }
            let level = |y: f64| !deep || (y - l[1]).abs() < 20.0;
            let hit = |a: [f64; 2], b: [f64; 2]| {
                b[0] > l[0] - r && a[0] < l[0] + r && b[1] > l[2] - r && a[1] < l[2] + r
            };
            let mut n = Near {
                frame: pl.frame.clone(),
                ..Near::default()
            };
            for f in (pl.floors.iter()).filter(|f| hit(f.min, f.max) && level(f.y)) {
                n.floors.push([f.min[0], f.min[1], f.max[0], f.max[1], f.y]);
            }
            for pd in &pl.pads {
                let (hx, hz) = (pd.size[0] * 0.5, pd.size[1] * 0.5);
                let a = [pd.center[0] - hx, pd.center[2] - hz];
                let b = [pd.center[0] + hx, pd.center[2] + hz];
                if hit(a, b) && level(pd.center[1]) {
                    n.floors.push([a[0], a[1], b[0], b[1], pd.center[1]]);
                }
            }
            n.solids = (pl.solids.iter())
                .filter(|s| {
                    hit([s.min[0], s.min[2]], [s.max[0], s.max[2]])
                        && s.min[1] < l[1] + 5.0
                        && s.max[1] > l[1] - 2.0
                })
                .map(|s| (s.min, s.max))
                .collect();
            if deep {
                self.hangar.near(l, &mut n);
                self.freight_near(&mut n);
                let h = SCU * 0.5;
                for i in &self.econ.items {
                    if let Loc::Place { place, pos } = &i.loc
                        && place == id
                        && dist(*pos, p) < r
                    {
                        let c = pl.frame.to_local(*pos);
                        n.solids
                            .push(([0, 1, 2].map(|k| c[k] - h), [0, 1, 2].map(|k| c[k] + h)));
                    }
                }
            }
            if !n.floors.is_empty() || !n.solids.is_empty() {
                out.push(n);
            }
        }
        out
    }

    /// Ships that stand near: the hull, and the bay with its ramp when the
    /// door in the stern is open.
    fn near_ships(&self, p: V3, out: &mut Vec<Near>) {
        const FAR: f64 = 28.0;
        if self.ship.mode == Mode::Landed && dist(self.ship.pos, p) < FAR {
            out.push(self.near_own());
        }
        for k in 0..self.moored.len() {
            if let Some((pos, q)) = self.own_pose(k).filter(|x| dist(x.0, p) < FAR)
                && self.moored[k].is_some()
            {
                let mut n = Near {
                    frame: frame_of(pos, q),
                    ..Near::default()
                };
                hull(&mut n, false);
                n.floors.push(PALLET);
                n.solids.push(([-2.2, -3.3, BAY[0]], [2.2, 0.6, SILL_Z]));
                out.push(n);
            }
        }
    }

    /// The ship that lives, as it stands.
    fn near_own(&self) -> Near {
        let mut n = Near {
            frame: frame_of(self.ship.pos, self.ship.q),
            ..Near::default()
        };
        // Under the port it stands on a pallet.
        if self.hangar.on && self.hangar.hulls[PLAYER].on_pallet() {
            n.floors.push(PALLET);
        }
        let s = &self.stern;
        let open = s.x >= 1.0;
        hull(&mut n, open);
        n.floors.push([-2.2, BAY[0], 2.2, SILL_Z, DECK]);
        if open {
            n.slopes.push([
                -RAMP_X,
                SILL_Z,
                RAMP_X,
                SILL_Z + RAMP_L,
                DECK,
                DECK - s.drop,
            ]);
        } else {
            // The sill and the leaf shut the way.
            n.solids
                .push(([-2.2, -3.3, SILL_Z - 0.15], [2.2, 0.6, SILL_Z]));
        }
        let h = SCU * 0.5;
        for i in &self.econ.items {
            if let Loc::Cell { cell } = i.loc {
                let c = CELLS[cell];
                n.solids
                    .push(([0, 1, 2].map(|k| c[k] - h), [0, 1, 2].map(|k| c[k] + h)));
            }
        }
        n
    }

    /// The ground under a point: the moon's, or a floor, a ramp or a low box
    /// above it.
    pub(crate) fn ground_under(&self, sky: &Sky, near: &[Near], p: V3, rough: f64) -> V3 {
        let up = sky.up(p);
        let (mut best, mut top) = match sky {
            Sky::Moon => {
                let mut h = self.terrain.surface_height(MOON, up);
                if rough > 0.0 {
                    // Small stones and ruts that the picture does not show, the hands do.
                    let q = scale(up, R_M);
                    let n = (q[0] * 1.9 + q[2] * 1.3).sin() * (q[2] * 2.3 - q[1] * 0.9).sin()
                        + 0.6 * (q[0] * 4.1 - q[2] * 3.7).sin();
                    h += rough * n;
                }
                (mad(MOON_CENTER, up, R_M + h), h)
            }
            // The planet under a town; over nothing at all: far below.
            Sky::Place(..) => {
                let (d, void) = (norm(p), mad(p, up, -60.0));
                let land = scale(d, R_P + self.terrain.surface_height(PLANET, d));
                let under = len(p) < R_P + 60_000.0 && sky.high(land) <= sky.high(p) + 0.12;
                let g = if under { land } else { void };
                (g, sky.high(g))
            }
        };
        for n in near {
            let l = n.frame.to_local(p);
            let mut put = |y: f64| {
                if y <= l[1] + 0.12 {
                    let g = n.frame.to_system([l[0], y, l[2]]);
                    let hh = sky.high(g);
                    if hh > top {
                        top = hh;
                        best = g;
                    }
                }
            };
            let over =
                |a: f64, b: f64, c: f64, d: f64| l[0] >= a && l[0] <= c && l[2] >= b && l[2] <= d;
            for f in &n.floors {
                if over(f[0], f[1], f[2], f[3]) {
                    put(f[4]);
                }
            }
            for f in &n.slopes {
                if over(f[0], f[1], f[2], f[3]) {
                    put(f[4] + (f[5] - f[4]) * (l[2] - f[1]) / (f[3] - f[1]).max(0.1));
                }
            }
            for (a, b) in &n.solids {
                if over(a[0], a[2], b[0], b[2]) {
                    put(b[1]);
                }
            }
        }
        best
    }

    /// Where the pilot's ship number `k` is: the one that lives, or a hull of
    /// the port, or one left on a pad.
    pub fn own_pose(&self, k: usize) -> Option<(V3, Quat)> {
        if self.moored.is_empty() || k == self.hangar.vault.active {
            return Some((self.ship.pos, self.ship.q));
        }
        let m = self.moored.get(k)?.as_ref()?;
        let i = *self.hangar.vault.own.get(k)?;
        let h = &self.hangar;
        if i != PLAYER && !h.away(i) {
            let f = &self.places.get(&h.plan.place)?.frame;
            let p = h.pose(i, h.part());
            let q = Quat::from_basis(f.x, f.y, f.z).compose(p.q()).normalized();
            return Some((f.to_system(p.pos), q));
        }
        Some((m.ship.pos, m.ship.q))
    }
}

/// The top of a pallet of the port under a ship, ship-local.
const PALLET: [f64; 5] = [-5.3, -9.3, 5.3, 9.3, -3.5];

/// The hull of a «Кречет» as a vehicle meets it: the body before the bay, the
/// walls of the bay with the pods' legs, the frame of its door, the racks.
fn hull(n: &mut Near, open: bool) {
    let (z0, x) = (BAY[0], 2.2);
    n.solids.extend([
        ([-3.9, -3.5, -8.6], [3.9, 1.6, z0]),
        ([-2.45, -3.3, z0], [-x, 1.6, SILL_Z]),
        ([x, -3.3, z0], [2.45, 1.6, SILL_Z]),
    ]);
    for s in [-1.0, 1.0] {
        // The rear legs.
        n.solids
            .push(([s * 3.5 - 0.4, -3.5, 5.0], [s * 3.5 + 0.4, -1.45, 6.0]));
    }
    if open {
        n.solids.extend([
            ([-x, -3.3, SILL_Z - 0.15], [-DOOR_X, 0.6, SILL_Z]),
            ([DOOR_X, -3.3, SILL_Z - 0.15], [x, 0.6, SILL_Z]),
            ([-DOOR_X, DOOR_TOP, SILL_Z - 0.15], [DOOR_X, 0.6, SILL_Z]),
        ]);
        for s in [-1.0, 1.0] {
            for r in 0..4 {
                let z = 2.375 + f64::from(r) * SCU;
                n.solids.push((
                    [s * 1.35 - 0.04, DECK, z - 0.04],
                    [s * 1.35 + 0.04, -0.9, z + 0.04],
                ));
            }
        }
    }
}
