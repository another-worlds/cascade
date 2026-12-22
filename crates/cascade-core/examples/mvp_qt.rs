//! The reference quantum jump of the MVP: from the planet's north beacon to
//! the moon's near beacon (57 900 km), with the phase log А/Б/В/Г, then the
//! same jump through an interdiction field half way.
//!
//! ```sh
//! cargo run -p cascade-core --example mvp_qt
//! ```
use cascade_core::mvp::World;
use cascade_core::mvp::quantum::FIELD_RADIUS;

fn jump(field: Option<[f64; 3]>) -> World {
    let mut w = World::new(1);
    w.put_in_space([0.0, 1.5e6, 0.0], [0.0, 1.0, 0.0], [1.0, 0.0, 0.0]);
    if let Some(c) = field {
        w.add_interdictor(c, FIELD_RADIUS);
    }
    println!("select: {}", w.qt_select("moon_ny"));
    println!("engage: {}", w.qt_engage());
    let idle = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
    for _ in 0..(40 * 60) {
        w.step(&idle, 1.0 / 60.0);
        if w.qt.log.iter().any(|l| l.phase == "Г") {
            break;
        }
    }
    w
}

fn print(w: &World) {
    let a =
        w.qt.log
            .iter()
            .find(|l| l.phase == "А")
            .map_or(0.0, |l| l.t_world);
    for l in &w.qt.log {
        println!(
            "  {:<2} world {:>8.3} s  real {:>8.3} s  (+{:.3} s from А) {}",
            l.phase,
            l.t_world,
            l.t_real,
            l.t_world - a,
            l.note
        );
    }
    let p = w.ship.pos;
    println!(
        "  ship at ({:.1}, {:.1}, {:.1}), fuel {} g",
        p[0], p[1], p[2], w.ship.fuel_g
    );
}

fn main() {
    println!("Reference jump: планета · северный маяк → Луна · ближний маяк");
    let w = jump(None);
    print(&w);
    println!("\nThe same jump with a field 28 950 km out:");
    let w = jump(Some([0.0, 1.5e6 + 28_950_000.0, 0.0]));
    print(&w);
    for i in &w.qt.interruptions {
        println!(
            "  interrupted by field {}: entry {:.1} km, stop {:.1} km along the line, {:.0} km/s at entry",
            i.field,
            i.s_entry / 1000.0,
            i.s_exit / 1000.0,
            i.v_entry / 1000.0
        );
    }
}
