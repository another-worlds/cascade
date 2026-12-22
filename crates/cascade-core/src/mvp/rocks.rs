//! The belt around the moon: rocks made from the seed, cell by cell, and the
//! few that a player touched (ADR 0004: only touched detail is stored).
//!
//! The belt is a ring in the moon's XY plane, 560–660 km from its centre,
//! 16 km thick. Space is cut into cubic cells of [`CELL`] metres; each cell
//! inside the ring holds a few rocks drawn from its own hash, so any part of
//! the belt can be made again, the same, at any time.
use super::math::{V3, add, cross, dist, len, mad, norm, sub};
use super::noise::{hash3, unit};
use super::terrain::MOON_CENTER;
use serde::Serialize;
use std::collections::BTreeMap;

/// Inner and outer radius of the belt from the moon's centre, metres.
pub const BELT_IN: f64 = 560_000.0;
pub const BELT_OUT: f64 = 660_000.0;
/// Half the belt's thickness, metres.
pub const BELT_HALF: f64 = 8_000.0;
/// The side of a belt cell, metres.
pub const CELL: f64 = 4_000.0;
/// No made rock comes this close to a beacon, an arrival point or a place, metres.
pub const KEEP_CLEAR: f64 = 1_500.0;
/// The largest radius of `rocks_near`, metres.
pub const MAX_QUERY: f64 = 40_000.0;

/// What a rock is made of.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RockKind {
    Ice,
    Ore,
    Stone,
}

impl RockKind {
    /// Density, kg/m³.
    pub fn density(self) -> f64 {
        match self {
            RockKind::Ice => 920.0,
            RockKind::Ore => 3_500.0,
            RockKind::Stone => 2_700.0,
        }
    }
    /// Useful share in thousandths, resistance and instability for the laser.
    pub fn mining(self) -> (i64, f64, f64) {
        match self {
            RockKind::Ice => (700, 0.2, 0.0),
            RockKind::Ore => (600, 0.4, 0.1),
            RockKind::Stone => (100, 0.5, 0.05),
        }
    }
    pub fn name(self) -> &'static str {
        match self {
            RockKind::Ice => "лёд",
            RockKind::Ore => "руда",
            RockKind::Stone => "камень",
        }
    }
}

/// A piece of a fractured rock that the ship can draw in.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Fragment {
    pub id: String,
    pub center: V3,
    pub radius: f64,
    pub mass_g: i64,
}

/// A rock as the page and the actions see it.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Rock {
    pub id: String,
    pub name: String,
    pub center: V3,
    pub radius: f64,
    pub kind: RockKind,
    /// Mass of the whole rock, kilograms, as it was made.
    pub mass_kg: i64,
    /// Quality of its material, 0..1000.
    pub quality: i64,
    pub marked: bool,
    pub scanned: bool,
    /// "intact", "fractured" or "burst".
    pub state: String,
    /// Grams drawn out of its fragments so far.
    pub mined_g: i64,
    pub fragments: Vec<Fragment>,
}

/// What a player changed on a rock: the only rock detail that is stored.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Touched {
    pub marked: bool,
    pub scanned: bool,
    pub state: Option<String>,
    pub mined_g: i64,
    pub fragments: Vec<Fragment>,
}

/// A rock as made from the seed, before touches.
#[derive(Clone, Debug)]
struct Made {
    id: String,
    name: String,
    center: V3,
    radius: f64,
    kind: RockKind,
    quality: i64,
}

/// The belt.
#[derive(Clone, Debug)]
pub struct Belt {
    seed: u64,
    special: Vec<Made>,
    keep_clear: Vec<V3>,
    pub touched: BTreeMap<String, Touched>,
}

fn mass_kg(kind: RockKind, r: f64) -> i64 {
    (4.0 / 3.0 * std::f64::consts::PI * r * r * r * kind.density()).round() as i64
}

/// Is a point (system frame) inside the belt?
pub fn in_belt(p: V3) -> bool {
    let rel = sub(p, MOON_CENTER);
    let rho = (rel[0] * rel[0] + rel[1] * rel[1]).sqrt();
    (BELT_IN..=BELT_OUT).contains(&rho) && rel[2].abs() <= BELT_HALF
}

impl Belt {
    /// The belt for `seed`. `marker_at` is the moon's near beacon (the
    /// «контрольный камень» stands 3 km off it along +X, off the arrival
    /// line); `field_at` is the belt station's arrival point (the mining
    /// field lies 8 km from it along the ring); `keep_clear` are points no
    /// made rock comes near.
    pub fn new(seed: u64, marker_at: V3, field_at: Option<V3>, keep_clear: Vec<V3>) -> Belt {
        let mut special = vec![Made {
            id: "marker".into(),
            name: "Контрольный камень".into(),
            center: add(marker_at, [3_000.0, 0.0, 0.0]),
            radius: 18.0,
            kind: RockKind::Ice,
            quality: 640,
        }];
        if let Some(a) = field_at {
            let radial = norm(sub(a, MOON_CENTER));
            let tangent = norm(cross([0.0, 0.0, 1.0], radial));
            let centre = mad(a, tangent, 8_000.0);
            let kinds = [
                (RockKind::Ice, 6.0),
                (RockKind::Ore, 4.5),
                (RockKind::Ice, 5.0),
                (RockKind::Stone, 6.0),
                (RockKind::Ore, 5.0),
                (RockKind::Ice, 7.0),
            ];
            for (i, (kind, r)) in kinds.into_iter().enumerate() {
                let a = i as f64 / 6.0 * std::f64::consts::TAU;
                let off = add(
                    mad([0.0; 3], tangent, 600.0 * a.cos()),
                    mad([0.0; 3], radial, 600.0 * a.sin()),
                );
                let h = hash3(seed ^ 0xF1E1D, i as i64, 0, 0);
                special.push(Made {
                    id: format!("field_{i}"),
                    name: format!("Поле · {} {}", kind.name(), i + 1),
                    center: add(add(centre, off), [0.0, 0.0, (i as f64 - 2.5) * 60.0]),
                    radius: r,
                    kind,
                    quality: 350 + (unit(h, 1) * 400.0) as i64,
                });
            }
        }
        Belt {
            seed,
            special,
            keep_clear,
            touched: BTreeMap::new(),
        }
    }

    fn made_in_cell(&self, c: [i64; 3]) -> Vec<Made> {
        let mut out = Vec::new();
        let corner = [
            MOON_CENTER[0] + c[0] as f64 * CELL,
            MOON_CENTER[1] + c[1] as f64 * CELL,
            MOON_CENTER[2] + c[2] as f64 * CELL,
        ];
        // Quick reject: the cell's centre far from the ring.
        let mid = add(corner, [CELL * 0.5; 3]);
        let rel = sub(mid, MOON_CENTER);
        let rho = (rel[0] * rel[0] + rel[1] * rel[1]).sqrt();
        if !(BELT_IN - CELL..=BELT_OUT + CELL).contains(&rho) || rel[2].abs() > BELT_HALF + CELL {
            return out;
        }
        let h = hash3(self.seed ^ 0xB317, c[0], c[1], c[2]);
        let n = (unit(h, 0) * 4.0) as usize;
        for k in 0..n {
            let salt = 10 + k as u64 * 8;
            let center = [
                corner[0] + unit(h, salt) * CELL,
                corner[1] + unit(h, salt + 1) * CELL,
                corner[2] + unit(h, salt + 2) * CELL,
            ];
            if !in_belt(center)
                || self
                    .keep_clear
                    .iter()
                    .any(|p| dist(*p, center) < KEEP_CLEAR)
            {
                continue;
            }
            let u = unit(h, salt + 3);
            let radius = 2.0 + 58.0 * u.powi(4);
            let kr = unit(h, salt + 4);
            let kind = if kr < 0.35 {
                RockKind::Ice
            } else if kr < 0.6 {
                RockKind::Ore
            } else {
                RockKind::Stone
            };
            out.push(Made {
                id: format!("r{}_{}_{}_{k}", c[0], c[1], c[2]),
                name: format!("Камень · {}", kind.name()),
                center,
                radius,
                kind,
                quality: (unit(h, salt + 5) * 1000.0) as i64,
            });
        }
        out
    }

    fn finish(&self, m: Made) -> Rock {
        let t = self.touched.get(&m.id).cloned().unwrap_or_default();
        Rock {
            mass_kg: mass_kg(m.kind, m.radius),
            id: m.id,
            name: m.name,
            center: m.center,
            radius: m.radius,
            kind: m.kind,
            quality: m.quality,
            marked: t.marked,
            scanned: t.scanned,
            state: t.state.unwrap_or_else(|| "intact".into()),
            mined_g: t.mined_g,
            fragments: t.fragments,
        }
    }

    /// Rocks whose surface is within `r` metres of `p` (r at most [`MAX_QUERY`]),
    /// nearest first.
    pub fn near(&self, p: V3, r: f64) -> Vec<Rock> {
        let r = r.clamp(0.0, MAX_QUERY);
        let mut out: Vec<Rock> = Vec::new();
        for m in &self.special {
            if dist(m.center, p) - m.radius <= r {
                out.push(self.finish(m.clone()));
            }
        }
        let rel = sub(p, MOON_CENTER);
        let rho = (rel[0] * rel[0] + rel[1] * rel[1]).sqrt();
        if rho + r + 60.0 >= BELT_IN
            && rho - r - 60.0 <= BELT_OUT
            && rel[2].abs() - r - 60.0 <= BELT_HALF
        {
            let lo = |a: usize| ((rel[a] - r - 60.0) / CELL).floor() as i64;
            let hi = |a: usize| ((rel[a] + r + 60.0) / CELL).floor() as i64;
            for x in lo(0)..=hi(0) {
                for y in lo(1)..=hi(1) {
                    for z in lo(2)..=hi(2) {
                        for m in self.made_in_cell([x, y, z]) {
                            if dist(m.center, p) - m.radius <= r {
                                out.push(self.finish(m));
                            }
                        }
                    }
                }
            }
        }
        out.sort_by(|a, b| {
            (dist(a.center, p) - a.radius).total_cmp(&(dist(b.center, p) - b.radius))
        });
        out
    }

    /// One rock by id, made again from the seed with its touches.
    pub fn get(&self, id: &str) -> Option<Rock> {
        if let Some(m) = self.special.iter().find(|m| m.id == id) {
            return Some(self.finish(m.clone()));
        }
        let rest = id.strip_prefix('r')?;
        let parts: Vec<&str> = rest.split('_').collect();
        if parts.len() != 4 {
            return None;
        }
        let c = [
            parts[0].parse().ok()?,
            parts[1].parse().ok()?,
            parts[2].parse().ok()?,
        ];
        self.made_in_cell(c)
            .into_iter()
            .find(|m| m.id == id)
            .map(|m| self.finish(m))
    }

    /// The stored touches of a rock, made on first touch.
    pub fn touch(&mut self, id: &str) -> &mut Touched {
        self.touched.entry(id.to_string()).or_default()
    }

    /// Distance from `p` to the surface of a rock.
    pub fn surface_distance(rock: &Rock, p: V3) -> f64 {
        (len(sub(rock.center, p)) - rock.radius).max(0.0)
    }
}
