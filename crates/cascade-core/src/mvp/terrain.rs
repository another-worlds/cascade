//! The planet and the moon: their size and the height of their ground.
//!
//! Heights come from hashed gradient noise sampled on the unit sphere in 3D
//! (see [`super::noise`]), so they are continuous everywhere and have no
//! seams at the faces of a cube-sphere. The places shape the ground near
//! them: the city's land is held flat at 20 m within its flatten radius, dry
//! rifts cut through it far below the level of the sea, a forest stands
//! north-east of it; the moon settlement sits on a flat floor round a shaft.
//!
//! Heights are metres above the body's radius (sea level on the planet).
//! The planet's ground below 0 is under water, except in a dry rift: the
//! surface class tells ([`class`], [`Terrain::solid_height`]).
use super::math::{V3, dot, len, lerp, norm, scale, smoothstep, sub};
use super::noise::{fbm, hash3, ridged, unit};
use super::places::{Built, Flatten, Pit, Places, Rim};
use super::region::roads::RoadField;
use serde::Serialize;
use std::sync::Arc;

/// Planet radius, metres.
pub const R_P: f64 = 1_000_000.0;
/// Moon radius, metres.
pub const R_M: f64 = 300_000.0;
/// The top of the planet's atmosphere above its radius, metres.
pub const ATMOSPHERE: f64 = 100_000.0;
/// The moon's centre in the system frame (the planet's centre is the origin).
pub const MOON_CENTER: V3 = [0.0, 60_000_000.0, 0.0];
/// Body index of the planet.
pub const PLANET: usize = 0;
/// Body index of the moon.
pub const MOON: usize = 1;
/// The highest ground of each body above its radius (a bound for culling).
pub const MAX_HEIGHT: [f64; 2] = [5_000.0, 2_500.0];

/// Surface classes, as the page colours them.
pub mod class {
    pub const WATER: u8 = 0;
    pub const SAND: u8 = 1;
    pub const GRASS: u8 = 2;
    pub const FOREST: u8 = 3;
    pub const ROCK: u8 = 4;
    pub const SNOW: u8 = 5;
    pub const CITY: u8 = 6;
    pub const REGOLITH: u8 = 7;
    pub const ICE: u8 = 8;
}

/// A body of the system.
#[derive(Clone, Debug, Serialize)]
pub struct Body {
    pub id: usize,
    pub key: &'static str,
    pub name: &'static str,
    pub center: V3,
    pub radius: f64,
    /// Height of the top of the atmosphere above the radius; 0 for none.
    pub atmosphere: f64,
    /// Surface gravity, m/s².
    pub g: f64,
}

/// The planet and the moon.
pub fn bodies() -> [Body; 2] {
    [
        Body {
            id: PLANET,
            key: "planet",
            name: "Планета",
            center: [0.0; 3],
            radius: R_P,
            atmosphere: ATMOSPHERE,
            g: 9.81,
        },
        Body {
            id: MOON,
            key: "moon",
            name: "Луна",
            center: MOON_CENTER,
            radius: R_M,
            atmosphere: 0.0,
            g: 1.62,
        },
    ]
}

/// The surface of the planet below this continental value is sea. Tuned so
/// that about 55 % of the surface is water (see the test `ocean_share`).
const OCEAN_BIAS: f64 = 0.02;
/// Around the city the ground is land within this radius and blends back to
/// the natural ground by `REGION_OUT`, metres.
const REGION_IN: f64 = 25_000.0;
const REGION_OUT: f64 = 70_000.0;

/// A crater: centre direction, radius and depth (metres), ice on its floor.
#[derive(Clone, Debug)]
struct Crater {
    dir: V3,
    radius: f64,
    depth: f64,
    ice: bool,
}

#[derive(Clone, Debug)]
struct RiverShape {
    points: Vec<[f64; 2]>,
    width: f64,
    bed: f64,
    bank: f64,
    dry: bool,
    min: [f64; 2],
    max: [f64; 2],
}

/// How a place shapes the ground around it.
#[derive(Clone, Debug)]
struct Feature {
    body: usize,
    origin: V3,
    fx: V3,
    fz: V3,
    centre_dir: V3,
    cos_reach: f64,
    flatten: Option<Flatten>,
    rivers: Vec<RiverShape>,
    pit: Option<Pit>,
    /// The city: land around it, a built-up area, fields and a forest.
    city: Option<Built>,
}

/// The ground of both bodies for one seed and one set of places.
#[derive(Clone, Debug)]
pub struct Terrain {
    seed: u64,
    features: Vec<Feature>,
    craters: Vec<Crater>,
    /// The roads of the moon's district, cut and banked into its ground.
    roads: Option<Arc<RoadField>>,
}

/// A smooth maximum (polynomial, Quilez) with blend width `k`.
fn smax(a: f64, b: f64, k: f64) -> f64 {
    let h = (0.5 + 0.5 * (a - b) / k).clamp(0.0, 1.0);
    lerp(b, a, h) + k * h * (1.0 - h)
}

/// A crater's shape at `d` crater radii from its centre, in units of its
/// depth: a bowl with a flat floor and a raised rim.
fn crater_profile(d: f64) -> f64 {
    let cavity = if d < 1.0 {
        smax(d * d - 1.0, -0.72, 0.15)
    } else {
        0.0
    };
    let rim = 0.28 * (-((d - 1.0) / 0.32).powi(2)).exp();
    cavity + rim
}

/// The distance from a point to a polyline in 2D.
fn polyline_distance(points: &[[f64; 2]], x: f64, z: f64) -> f64 {
    let mut best = f64::INFINITY;
    for w in points.windows(2) {
        let (ax, az, bx, bz) = (w[0][0], w[0][1], w[1][0], w[1][1]);
        let (dx, dz) = (bx - ax, bz - az);
        let l2 = dx * dx + dz * dz;
        let t = if l2 > 0.0 {
            (((x - ax) * dx + (z - az) * dz) / l2).clamp(0.0, 1.0)
        } else {
            0.0
        };
        let (px, pz) = (ax + dx * t - x, az + dz * t - z);
        best = best.min((px * px + pz * pz).sqrt());
    }
    if points.len() == 1 {
        let (px, pz) = (points[0][0] - x, points[0][1] - z);
        best = (px * px + pz * pz).sqrt();
    }
    best
}

/// The height of a crater's wall over the ground at (x, z) of its place,
/// whose flat floor ends at `floor`. `rough` is −1 … 1 and changes from place
/// to place: the foot of the wall wanders outward by up to 10 m, the crest up
/// and down.
fn rim_height(r: &Rim, floor: f64, x: f64, z: f64, rough: f64) -> f64 {
    let d = x.hypot(z) - 5.0 * (1.0 + rough);
    if d <= floor || d > r.reach() {
        return 0.0;
    }
    let shape = if d < r.crest {
        smoothstep(floor, r.crest, d)
    } else {
        (-((d - r.crest) / r.fall.max(1.0)).powi(2)).exp()
    };
    let pass = r
        .ways
        .iter()
        .map(|w| smoothstep(r.pass, r.pass * 2.5, polyline_distance(w, x, z)))
        .fold(1.0, f64::min);
    r.height * (1.0 + 0.33 * rough) * shape * pass
}

impl Terrain {
    /// The ground for `seed`, shaped by `places`.
    pub fn new(seed: u64, places: &Places) -> Terrain {
        let mut features = Vec::new();
        for (id, p) in &places.list {
            let o = p.frame.origin;
            let body = if len(o) < R_P + 50_000.0 {
                PLANET
            } else if len(sub(o, MOON_CENTER)) < R_M + 50_000.0 {
                MOON
            } else {
                continue;
            };
            let b = &bodies()[body];
            let city = if id == "city" || !p.river.is_empty() || p.built.is_some() {
                Some(p.built.clone().unwrap_or_default())
            } else {
                None
            };
            if p.flatten.is_none() && p.river.is_empty() && p.pit.is_none() && city.is_none() {
                continue;
            }
            let mut reach: f64 = 0.0;
            if let Some(f) = &p.flatten {
                reach = reach.max(f.radius + f.blend);
                reach = reach.max(f.rim.as_ref().map_or(0.0, Rim::reach));
            }
            if let Some(q) = &p.pit {
                reach = reach.max((q.cx * q.cx + q.cz * q.cz).sqrt() + q.radius + q.bank);
            }
            let rivers: Vec<RiverShape> = p
                .river
                .iter()
                .filter(|r| !r.points.is_empty())
                .map(|r| {
                    let mut min = [f64::INFINITY; 2];
                    let mut max = [f64::NEG_INFINITY; 2];
                    for q in &r.points {
                        for a in 0..2 {
                            min[a] = min[a].min(q[a]);
                            max[a] = max[a].max(q[a]);
                        }
                    }
                    let width = r.width.max(1.0);
                    let bank = r.bank.unwrap_or(width).max(1.0);
                    let pad = width * 0.5 + bank + 1.0;
                    RiverShape {
                        points: r.points.clone(),
                        width,
                        bed: r.bed.unwrap_or(-4.0),
                        bank,
                        dry: r.dry,
                        min: [min[0] - pad, min[1] - pad],
                        max: [max[0] + pad, max[1] + pad],
                    }
                })
                .collect();
            for r in &rivers {
                for c in [r.min, r.max, [r.min[0], r.max[1]], [r.max[0], r.min[1]]] {
                    reach = reach.max((c[0] * c[0] + c[1] * c[1]).sqrt());
                }
            }
            if city.is_some() {
                reach = reach.max(REGION_OUT);
            }
            let centre_dir = norm(sub(o, b.center));
            let ang = (reach / b.radius + 0.01).min(3.0);
            features.push(Feature {
                body,
                origin: o,
                fx: p.frame.x,
                fz: p.frame.z,
                centre_dir,
                cos_reach: ang.cos(),
                flatten: p.flatten.clone(),
                rivers,
                pit: p.pit.clone(),
                city,
            });
        }
        // Wide flats first: a small place keeps its own level where a wide one
        // fades out (the district's farm stands in the settlement's slope).
        let flat = |f: &Feature| f.flatten.as_ref().map_or(f64::INFINITY, |q| q.radius);
        features.sort_by(|a, b| flat(b).total_cmp(&flat(a)));
        // The big craters of the moon: six on the side that faces the planet
        // (−Y), so they show from the planet and the station, and eight
        // elsewhere. A third of them hold ice on their floors.
        let mut craters = Vec::new();
        let mut i = 0u64;
        while craters.len() < 14 {
            let h = hash3(seed ^ 0xC4A7_E125, i as i64, 7, 11);
            i += 1;
            let near = craters.len() < 6;
            let z = if near {
                -(0.45 + 0.5 * unit(h, 1))
            } else {
                unit(h, 1) * 2.0 - 1.0
            };
            let a = unit(h, 2) * std::f64::consts::TAU;
            let r = (1.0 - z * z).sqrt();
            // `z` here is the component along Y.
            let dir = [r * a.cos(), z, r * a.sin()];
            let radius = 20_000.0 + 60_000.0 * unit(h, 3);
            let depth = radius * (0.025 + 0.012 * unit(h, 4));
            craters.push(Crater {
                dir,
                radius,
                depth,
                ice: unit(h, 5) < 0.34,
            });
        }
        Terrain {
            seed,
            features,
            craters,
            roads: None,
        }
    }

    /// Lay the district's roads into the moon's ground.
    pub fn set_roads(&mut self, roads: Arc<RoadField>) {
        self.roads = Some(roads);
    }

    /// Height above the radius and surface class at the unit direction `dir`
    /// from the centre of `body`.
    pub fn sample(&self, body: usize, dir: V3) -> (f64, u8) {
        if body == MOON {
            self.moon(dir)
        } else {
            self.planet(dir)
        }
    }

    /// Height above the radius at the unit direction `dir` from the centre of
    /// `body` (the core's own collision uses this).
    pub fn surface_height(&self, body: usize, dir: V3) -> f64 {
        self.sample(body, dir).0
    }

    /// Height above the radius of what a body or a ship meets there: the
    /// ground, or the level of the sea where water covers it. A dry rift
    /// below the sea's level is ground.
    pub fn solid_height(&self, body: usize, dir: V3) -> f64 {
        let (h, c) = self.sample(body, dir);
        if c == class::WATER { h.max(0.0) } else { h }
    }

    fn planet(&self, dir: V3) -> (f64, u8) {
        let s = self.seed;
        let c = fbm(s ^ 0x11, scale(dir, 1.2), 6) - OCEAN_BIAS;
        let base = if c < 0.0 {
            (c * 14_000.0).max(-5_000.0)
        } else {
            c * 2_600.0
        };
        let land = smoothstep(0.0, 0.1, c);
        let mmask =
            smoothstep(0.03, 0.22, c) * smoothstep(-0.1, 0.25, fbm(s ^ 0x22, scale(dir, 2.2), 3));
        let m = ridged(s ^ 0x33, scale(dir, 3.5), 7);
        let mountains = m * m * 3_900.0 * mmask;
        let detail = fbm(s ^ 0x44, scale(dir, 400.0), 7);
        let mut h = base + mountains + detail * (25.0 + 90.0 * land);
        let wet = fbm(s ^ 0x55, scale(dir, 6.0), 4);
        let jitter = fbm(s ^ 0x66, scale(dir, 900.0), 2);
        // Natural classes.
        let natural = |h: f64| -> u8 {
            if h < 0.0 {
                class::WATER
            } else if h < 4.0 + 6.0 * jitter {
                class::SAND
            } else if h > 2_700.0 + 500.0 * jitter {
                class::SNOW
            } else if h > 1_700.0 + 400.0 * jitter || mountains > 700.0 {
                class::ROCK
            } else if wet > 0.02 {
                class::FOREST
            } else {
                class::GRASS
            }
        };
        let mut zone: Option<u8> = None;
        let mut dry = false;
        for f in &self.features {
            if f.body != PLANET || dot(dir, f.centre_dir) < f.cos_reach {
                continue;
            }
            let p = scale(dir, R_P);
            let rel = sub(p, f.origin);
            let (x, z) = (dot(rel, f.fx), dot(rel, f.fz));
            let d = (x * x + z * z).sqrt();
            if let Some(built) = &f.city {
                // Land around the city: gentle hills that never reach the sea.
                let w = 1.0 - smoothstep(REGION_IN, REGION_OUT, d);
                if w > 0.0 {
                    let hills =
                        34.0 + 22.0 * fbm(s ^ 0x77, scale(dir, 700.0), 4) + 0.3 * detail * 25.0;
                    h = lerp(h, hills.max(8.0), w);
                }
                if d < REGION_IN {
                    let e = (((x - built.cx) / built.rx).powi(2)
                        + ((z - built.cz) / built.rz).powi(2))
                    .sqrt()
                        + 0.06 * jitter;
                    // North-east is +x and −z (z points south).
                    let along = (x - z) * std::f64::consts::FRAC_1_SQRT_2;
                    zone = Some(if e < 1.0 {
                        class::CITY
                    } else if d < built.arid + 600.0 * jitter {
                        class::SAND
                    } else if along > 3_000.0 + 400.0 * jitter && e > 1.12 {
                        class::FOREST
                    } else if d < 18_000.0 {
                        class::GRASS
                    } else {
                        u8::MAX
                    });
                }
            }
            if let Some(fl) = &f.flatten {
                let t = 1.0 - smoothstep(fl.radius, fl.radius + fl.blend.max(1.0), d);
                if t > 0.0 {
                    h = lerp(h, fl.height, t);
                }
            }
            for r in &f.rivers {
                if x < r.min[0] || x > r.max[0] || z < r.min[1] || z > r.max[1] {
                    continue;
                }
                let dr = polyline_distance(&r.points, x, z);
                let half = r.width * 0.5;
                if dr < half + r.bank {
                    let t = smoothstep(half, half + r.bank, dr);
                    h = lerp(r.bed, h, t);
                    dry |= r.dry;
                }
            }
        }
        let cls = if dry {
            class::CITY
        } else if h < 0.0 {
            class::WATER
        } else {
            match zone {
                Some(class::CITY) => class::CITY,
                Some(_) if h < 1.5 => class::SAND,
                Some(z) if z != u8::MAX => z,
                _ => natural(h),
            }
        };
        (h, cls)
    }

    fn moon(&self, dir: V3) -> (f64, u8) {
        let s = self.seed ^ 0x6D6F_6F6E;
        let mut h = fbm(s ^ 1, scale(dir, 3.0), 5) * 380.0 + fbm(s ^ 2, scale(dir, 90.0), 6) * 45.0;
        let mut ice = false;
        for c in &self.craters {
            let d = len(sub(dir, c.dir)) * R_M / c.radius;
            if d < 2.3 {
                h += crater_profile(d) * c.depth;
                if c.ice && d < 0.55 {
                    ice = true;
                }
            }
        }
        // Small craters: at most one per lattice cell, kept inside its cell
        // with its rim, so each sample reads one cell per scale.
        for (scale_n, salt) in [(14.0, 3u64), (60.0, 4), (260.0, 5)] {
            let p = scale(dir, scale_n);
            let cell = [p[0].floor(), p[1].floor(), p[2].floor()];
            let hc = hash3(s ^ salt, cell[0] as i64, cell[1] as i64, cell[2] as i64);
            if unit(hc, 0) > 0.55 {
                continue;
            }
            let centre = [
                cell[0] + 0.3 + 0.4 * unit(hc, 1),
                cell[1] + 0.3 + 0.4 * unit(hc, 2),
                cell[2] + 0.3 + 0.4 * unit(hc, 3),
            ];
            let rc = 0.04 + 0.09 * unit(hc, 4);
            let d = len(sub(p, centre)) / rc;
            if d < 2.3 {
                let radius_m = rc / scale_n * R_M;
                h += crater_profile(d) * radius_m * 0.32;
                if salt == 3 && unit(hc, 5) < 0.12 && d < 0.5 {
                    ice = true;
                }
            }
        }
        for f in &self.features {
            if f.body != MOON || dot(dir, f.centre_dir) < f.cos_reach {
                continue;
            }
            let p = scale(dir, R_M);
            let rel = sub(super::math::add(p, MOON_CENTER), f.origin);
            let (x, z) = (dot(rel, f.fx), dot(rel, f.fz));
            if let Some(fl) = &f.flatten {
                let d = (x * x + z * z).sqrt();
                let t = 1.0 - smoothstep(fl.radius, fl.radius + fl.blend.max(1.0), d);
                if t > 0.0 {
                    let level = if fl.plane {
                        let c = dot(dir, f.centre_dir).max((fl.radius / R_M).cos());
                        (R_M + fl.height) / c - R_M
                    } else {
                        fl.height
                    };
                    h = lerp(h, level, t);
                    if t > 0.5 {
                        ice = false;
                    }
                }
                if let Some(r) = &fl.rim
                    && d > fl.radius
                    && d < r.reach() + 10.0
                {
                    // A hump is some 70 m long, a notch in it 18 m.
                    let rough = (fbm(s ^ 9, scale(dir, 4_200.0), 3) * 1.6).clamp(-1.0, 1.0);
                    h += rim_height(r, fl.radius, x, z, rough);
                }
            }
            if let Some(q) = &f.pit {
                let d = ((x - q.cx).powi(2) + (z - q.cz).powi(2)).sqrt();
                let t = 1.0 - smoothstep(q.radius, q.radius + q.bank.max(1.0), d);
                if t > 0.0 {
                    h = lerp(h, q.floor, t);
                }
            }
        }
        if let Some(r) = &self.roads
            && r.near(dir)
        {
            h = r.shape(dir, h).0;
        }
        (h, if ice { class::ICE } else { class::REGOLITH })
    }

    /// The big craters of the moon: centre direction, radius and depth in
    /// metres, and whether ice lies on the floor.
    pub fn big_craters(&self) -> Vec<(V3, f64, f64, bool)> {
        self.craters
            .iter()
            .map(|c| (c.dir, c.radius, c.depth, c.ice))
            .collect()
    }

    /// Heights and classes for many directions: `dirs` holds 3n numbers,
    /// the answer 2n (height, class).
    pub fn sample_many(&self, body: usize, dirs: &[f64]) -> Vec<f64> {
        let mut out = Vec::with_capacity(dirs.len() / 3 * 2);
        for d in dirs.chunks_exact(3) {
            let (h, c) = self.sample(body, norm([d[0], d[1], d[2]]));
            out.push(h);
            out.push(f64::from(c));
        }
        out
    }

    /// The height of the ground under a system point `p` above `body`, and
    /// the point's altitude over it.
    pub fn altitude(&self, body: usize, p: V3) -> (f64, f64) {
        let b = &bodies()[body];
        let rel = sub(p, b.center);
        let r = len(rel);
        let (ground, c) = self.sample(body, norm(rel));
        let surface = if c == class::WATER {
            ground.max(0.0)
        } else {
            ground
        };
        (ground, r - b.radius - surface)
    }
}
