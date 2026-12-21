//! Statistics of the MVP terrain: ocean share, height range, time per sample.
use cascade_core::mvp::places::Places;
use cascade_core::mvp::terrain::{MOON, PLANET, Terrain};
use std::time::Instant;

fn fib(i: usize, n: usize) -> [f64; 3] {
    let y = 1.0 - 2.0 * (i as f64 + 0.5) / n as f64;
    let r = (1.0 - y * y).sqrt();
    let a = i as f64 * 2.399_963_229_728_653;
    [r * a.cos(), y, r * a.sin()]
}

fn main() {
    let places = Places::load();
    for seed in [1u64, 2, 3, 7] {
        let t = Terrain::new(seed, &places);
        let n = 40_000;
        let start = Instant::now();
        let (mut water, mut lo, mut hi) = (0, f64::MAX, f64::MIN);
        let mut classes = [0usize; 9];
        for i in 0..n {
            let (h, c) = t.sample(PLANET, fib(i, n));
            if h < 0.0 {
                water += 1;
            }
            lo = lo.min(h);
            hi = hi.max(h);
            classes[c as usize] += 1;
        }
        let el = start.elapsed().as_secs_f64() / n as f64 * 1e6;
        let start = Instant::now();
        let (mut mlo, mut mhi, mut ice) = (f64::MAX, f64::MIN, 0);
        for i in 0..n {
            let (h, c) = t.sample(MOON, fib(i, n));
            mlo = mlo.min(h);
            mhi = mhi.max(h);
            if c == 8 {
                ice += 1;
            }
        }
        let em = start.elapsed().as_secs_f64() / n as f64 * 1e6;
        println!(
            "seed {seed}: ocean {:.1}% h {lo:.0}..{hi:.0} classes {classes:?} {el:.2} µs | moon {mlo:.0}..{mhi:.0} ice {:.2}% {em:.2} µs",
            100.0 * water as f64 / n as f64,
            100.0 * ice as f64 / n as f64
        );
    }
}
