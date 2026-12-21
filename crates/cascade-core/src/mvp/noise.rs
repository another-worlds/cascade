//! Hashed gradient noise in `f64` and its fractal sums.
//!
//! Perlin's improved noise (SIGGRAPH 2002) on an integer lattice whose
//! gradients come from a 64-bit hash of the cell and the seed, so the noise
//! needs no table and every seed gives its own world. It is sampled on the
//! unit sphere in 3D, so a body has no seams at cube faces.
use super::math::V3;

/// Twelve gradients: the edges of a cube, as in Perlin (2002).
const GRADS: [[f64; 3]; 12] = [
    [1.0, 1.0, 0.0],
    [-1.0, 1.0, 0.0],
    [1.0, -1.0, 0.0],
    [-1.0, -1.0, 0.0],
    [1.0, 0.0, 1.0],
    [-1.0, 0.0, 1.0],
    [1.0, 0.0, -1.0],
    [-1.0, 0.0, -1.0],
    [0.0, 1.0, 1.0],
    [0.0, -1.0, 1.0],
    [0.0, 1.0, -1.0],
    [0.0, -1.0, -1.0],
];

/// A 64-bit hash of a lattice cell and a seed (a SplitMix64 finaliser).
pub fn hash3(seed: u64, x: i64, y: i64, z: i64) -> u64 {
    let mut h = seed
        ^ (x as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15)
        ^ (y as u64).wrapping_mul(0xC2B2_AE3D_27D4_EB4F)
        ^ (z as u64).wrapping_mul(0x1656_67B1_9E37_79F9);
    h = (h ^ (h >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    h = (h ^ (h >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    h ^ (h >> 31)
}

/// A number in `0..1` from a hash and a salt.
pub fn unit(h: u64, salt: u64) -> f64 {
    let mut z = h ^ salt.wrapping_mul(0x9E37_79B9_7F4A_7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
}

fn fade(t: f64) -> f64 {
    t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
}

fn corner(seed: u64, i: i64, j: i64, k: i64, x: f64, y: f64, z: f64) -> f64 {
    let g = GRADS[(hash3(seed, i, j, k) >> 40) as usize % 12];
    g[0] * x + g[1] * y + g[2] * z
}

/// Gradient noise at `p`, about −1..1, zero at lattice points.
pub fn gradient(seed: u64, p: V3) -> f64 {
    let (fx, fy, fz) = (p[0].floor(), p[1].floor(), p[2].floor());
    let (i, j, k) = (fx as i64, fy as i64, fz as i64);
    let (x, y, z) = (p[0] - fx, p[1] - fy, p[2] - fz);
    let (u, v, w) = (fade(x), fade(y), fade(z));
    let c000 = corner(seed, i, j, k, x, y, z);
    let c100 = corner(seed, i + 1, j, k, x - 1.0, y, z);
    let c010 = corner(seed, i, j + 1, k, x, y - 1.0, z);
    let c110 = corner(seed, i + 1, j + 1, k, x - 1.0, y - 1.0, z);
    let c001 = corner(seed, i, j, k + 1, x, y, z - 1.0);
    let c101 = corner(seed, i + 1, j, k + 1, x - 1.0, y, z - 1.0);
    let c011 = corner(seed, i, j + 1, k + 1, x, y - 1.0, z - 1.0);
    let c111 = corner(seed, i + 1, j + 1, k + 1, x - 1.0, y - 1.0, z - 1.0);
    let x00 = c000 + u * (c100 - c000);
    let x10 = c010 + u * (c110 - c010);
    let x01 = c001 + u * (c101 - c001);
    let x11 = c011 + u * (c111 - c011);
    let y0 = x00 + v * (x10 - x00);
    let y1 = x01 + v * (x11 - x01);
    y0 + w * (y1 - y0)
}

/// Fractal sum of `octaves` layers, each twice the frequency and half the
/// amplitude of the one before, normalised to about −1..1.
pub fn fbm(seed: u64, p: V3, octaves: u32) -> f64 {
    let (mut sum, mut amp, mut norm, mut f) = (0.0, 1.0, 0.0, 1.0);
    for o in 0..octaves {
        // A per-octave offset keeps the lattices of the layers apart.
        let off = 17.31 * f64::from(o);
        sum += amp
            * gradient(
                seed.wrapping_add(u64::from(o)),
                [p[0] * f + off, p[1] * f - off, p[2] * f + off * 0.5],
            );
        norm += amp;
        amp *= 0.5;
        f *= 2.0;
    }
    sum / norm
}

/// Ridged fractal noise, 0..1: sharp crests where the noise crosses zero
/// (Musgrave's ridged multifractal, simplified).
pub fn ridged(seed: u64, p: V3, octaves: u32) -> f64 {
    let (mut sum, mut amp, mut norm, mut f) = (0.0, 1.0, 0.0, 1.0);
    let mut weight = 1.0;
    for o in 0..octaves {
        let off = 11.7 * f64::from(o);
        let n = gradient(
            seed.wrapping_add(u64::from(o)),
            [p[0] * f - off, p[1] * f + off, p[2] * f + off],
        );
        let r = (1.0 - n.abs() * 1.4).max(0.0);
        let r = r * r * weight;
        weight = (r * 1.5).clamp(0.0, 1.0);
        sum += amp * r;
        norm += amp;
        amp *= 0.5;
        f *= 2.0;
    }
    sum / norm
}
