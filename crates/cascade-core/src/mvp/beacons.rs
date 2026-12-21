//! Quantum destinations: six beacons around each body and the arrival
//! points of the places, and the rule of a clear path.
//!
//! As the quantum beacons of Star Citizen (the MVP call, 2026-12-20): a jump
//! goes in a straight line to a known point, so every body gets six fixed
//! points on its axes, far enough out to be clear of its ground.
use super::math::{V3, dist, len, mad, norm, scale, segment_closest, sub};
use super::places::Places;
use super::terrain::{MAX_HEIGHT, PLANET, R_P, Terrain, bodies};
use serde::Serialize;

/// Beacon distance from the planet's centre, metres.
pub const PLANET_BEACON_R: f64 = 1_500_000.0;
/// Beacon distance from the moon's centre, metres.
pub const MOON_BEACON_R: f64 = 600_000.0;
/// A jump's line must stay this far above a body's radius, metres…
pub const CLEARANCE: f64 = 5_000.0;
/// …except this close to its own start and end, metres, where it must only
/// stay above the ground.
pub const END_ZONE: f64 = 150_000.0;
/// Near its ends a line must clear the ground by this much, metres.
pub const GROUND_CLEARANCE: f64 = 300.0;
/// A ship closer than this to a solid of a place cannot jump, metres.
pub const SOLID_CLEARANCE: f64 = 2_000.0;
/// A ship lower than this over the ground cannot jump, metres.
pub const MIN_ALTITUDE: f64 = 3_000.0;
/// A destination closer than this is where the ship already is, metres.
pub const MIN_JUMP: f64 = 1_000.0;

/// A quantum destination.
#[derive(Clone, Debug, Serialize)]
pub struct Destination {
    pub id: String,
    pub name: String,
    /// "beacon" or "place".
    pub kind: &'static str,
    /// The body a beacon belongs to.
    pub body: Option<usize>,
    /// The place an arrival point belongs to.
    pub place: Option<String>,
    /// The end of a jump, system frame.
    pub pos: V3,
}

const AXES: [(&str, V3); 6] = [
    ("py", [0.0, 1.0, 0.0]),
    ("ny", [0.0, -1.0, 0.0]),
    ("px", [1.0, 0.0, 0.0]),
    ("nx", [-1.0, 0.0, 0.0]),
    ("pz", [0.0, 0.0, 1.0]),
    ("nz", [0.0, 0.0, -1.0]),
];

fn beacon_name(body: usize, axis: &str) -> String {
    match (body, axis) {
        (PLANET, "py") => "Планета · северный маяк (над городом)".into(),
        (PLANET, "ny") => "Планета · южный маяк".into(),
        (PLANET, "px") => "Планета · экваториальный маяк «Восток»".into(),
        (PLANET, "nx") => "Планета · экваториальный маяк «Запад»".into(),
        (PLANET, "pz") => "Планета · экваториальный маяк «Юг»".into(),
        (PLANET, _) => "Планета · экваториальный маяк «Север»".into(),
        (_, "ny") => "Луна · ближний маяк (к планете)".into(),
        (_, "py") => "Луна · дальний маяк".into(),
        (_, "px") => "Луна · маяк «Восток»".into(),
        (_, "nx") => "Луна · маяк «Запад»".into(),
        (_, "pz") => "Луна · маяк «Юг»".into(),
        _ => "Луна · маяк «Север»".into(),
    }
}

/// Every destination: twelve beacons, then the places' arrival points.
pub fn destinations(places: &Places) -> Vec<Destination> {
    let mut out = Vec::new();
    for b in bodies() {
        let r = if b.id == PLANET {
            PLANET_BEACON_R
        } else {
            MOON_BEACON_R
        };
        for (axis, d) in AXES {
            out.push(Destination {
                id: format!("{}_{axis}", b.key),
                name: beacon_name(b.id, axis),
                kind: "beacon",
                body: Some(b.id),
                place: None,
                pos: mad(b.center, d, r),
            });
        }
    }
    let mut has_city = false;
    for (id, p) in &places.list {
        let (did, name, pos) = if id == "city" {
            has_city = true;
            let local = p.qt_arrival.unwrap_or([0.0, 30_000.0, 0.0]);
            (
                "city_approach".to_string(),
                format!("{} · подход", p.name),
                p.frame.to_system(local),
            )
        } else if let Some(a) = p.qt_arrival {
            (id.clone(), p.name.clone(), p.frame.to_system(a))
        } else {
            continue;
        };
        out.push(Destination {
            id: did,
            name,
            kind: "place",
            body: None,
            place: Some(id.clone()),
            pos,
        });
    }
    if !has_city {
        out.push(Destination {
            id: "city_approach".into(),
            name: "Город · подход".into(),
            kind: "place",
            body: None,
            place: Some("city".into()),
            pos: [0.0, R_P + 30_000.0, 0.0],
        });
    }
    out
}

/// The distance from a system point to the nearest solid of any place, metres.
pub fn nearest_solid(places: &Places, p: V3) -> f64 {
    let mut best = f64::INFINITY;
    for (_, place) in &places.list {
        let l = place.frame.to_local(p);
        for s in &place.solids {
            let d2: f64 = l
                .iter()
                .zip(s.min.iter().zip(&s.max))
                .map(|(x, (a, b))| {
                    let e = (a.min(*b) - x).max(0.0).max(x - a.max(*b));
                    e * e
                })
                .sum();
            best = best.min(d2.sqrt());
        }
    }
    best
}

/// The body whose surface is nearest to `p`, and the altitude above its radius.
pub fn nearest_body(p: V3) -> (usize, f64) {
    let bs = bodies();
    let mut best = (PLANET, f64::INFINITY);
    for b in &bs {
        let a = dist(p, b.center) - b.radius;
        if a < best.1 {
            best = (b.id, a);
        }
    }
    best
}

/// Why a jump from `from` to `to` is not allowed, in Russian, or `None`.
pub fn path_blocked(terrain: &Terrain, from: V3, to: V3) -> Option<String> {
    let l = dist(from, to);
    let dir = if l > 0.0 {
        norm(sub(to, from))
    } else {
        [0.0; 3]
    };
    for b in bodies() {
        let blocked = format!("путь проходит через тело: {}", b.name);
        // The middle of the line: well clear of the body.
        if l > 2.0 * END_ZONE {
            let a = mad(from, dir, END_ZONE);
            let c = mad(from, dir, l - END_ZONE);
            let (d, _) = segment_closest(a, c, b.center);
            if d < b.radius + CLEARANCE {
                return Some(blocked);
            }
        }
        // The ends: only above the ground, sampled every 500 m where the line
        // is low enough to touch it.
        let (d, _) = segment_closest(from, to, b.center);
        if d > b.radius + MAX_HEIGHT[b.id] + GROUND_CLEARANCE {
            continue;
        }
        let zones: Vec<(f64, f64)> = if l > 2.0 * END_ZONE {
            vec![(0.0, END_ZONE), (l - END_ZONE, l)]
        } else {
            vec![(0.0, l)]
        };
        for (s0, s1) in zones {
            let n = ((s1 - s0) / 500.0).ceil().max(1.0) as usize;
            for i in 0..=n {
                let p = mad(from, dir, s0 + (s1 - s0) * i as f64 / n as f64);
                let rel = sub(p, b.center);
                let r = len(rel);
                if r > b.radius + MAX_HEIGHT[b.id] + GROUND_CLEARANCE {
                    continue;
                }
                let ground = terrain.surface_height(b.id, scale(rel, 1.0 / r));
                let surface = if b.id == PLANET {
                    ground.max(0.0)
                } else {
                    ground
                };
                if r - b.radius - surface < GROUND_CLEARANCE {
                    return Some(blocked);
                }
            }
        }
    }
    None
}

/// Why a ship at `p` cannot jump now, in Russian, or `None`.
pub fn start_blocked(terrain: &Terrain, places: &Places, p: V3) -> Option<String> {
    if nearest_solid(places, p) < SOLID_CLEARANCE {
        return Some("слишком близко к постройке".into());
    }
    let (body, _) = nearest_body(p);
    let (_, alt) = terrain.altitude(body, p);
    if alt < MIN_ALTITUDE {
        return Some("слишком близко к поверхности".into());
    }
    None
}
