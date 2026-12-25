//! Writes the ground of the moon's district as a grid for signal-bake.mjs: x, z in metres of the district, heights above the moon's radius, f32.
//! Copy into crates/cascade-core/examples of a tree that has `mvp::region`, then: cargo run --release -p cascade-core --example district_heights -- OUT.bin
use cascade_core::mvp::{World, terrain::MOON};
use std::io::Write;
fn main() {
    let out = std::env::args().nth(1).expect("where to write");
    let w = World::new(205);
    let (x0, z0, step, nx, nz) = (-6200.0, -1200.0, 10.0, 1221usize, 921usize);
    let mut b = Vec::with_capacity(nx * nz * 4);
    let (mut lo, mut hi) = (f64::MAX, f64::MIN);
    for j in 0..nz {
        for i in 0..nx {
            let h = w.terrain.surface_height(MOON, w.region.geo.dir(x0 + i as f64 * step, z0 + j as f64 * step));
            lo = lo.min(h);
            hi = hi.max(h);
            b.extend_from_slice(&(h as f32).to_le_bytes());
        }
    }
    std::fs::File::create(&out).unwrap().write_all(&b).unwrap();
    println!("{{\"x0\":{x0},\"z0\":{z0},\"step\":{step},\"nx\":{nx},\"nz\":{nz},\"lo\":{lo:.1},\"hi\":{hi:.1}}}");
}
