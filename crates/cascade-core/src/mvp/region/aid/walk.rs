//! How the repairman goes on foot: round the vehicles that stand there, never
//! through them.
use super::super::super::World;
use super::{Man, P2, gap};

/// A person needs so much beside a body, metres.
const WIDE: f64 = 0.45;

/// A line without its last `cut` metres.
pub fn shorter(p: &[P2], cut: f64) -> Vec<P2> {
    let mut out = p.to_vec();
    let mut cut = cut;
    while out.len() > 1 && cut > 0.0 {
        let (a, b) = (out[out.len() - 2], out[out.len() - 1]);
        let l = gap(a, b);
        out.pop();
        if l > cut {
            let k = (l - cut) / l;
            out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
            break;
        }
        cut -= l;
    }
    out
}

/// A body on the ground: its middle, the way it looks, half its sides.
struct Body {
    at: P2,
    f: P2,
    half: P2,
}

impl Body {
    fn local(&self, p: P2) -> P2 {
        let d = [p[0] - self.at[0], p[1] - self.at[1]];
        let r = [-self.f[1], self.f[0]];
        [
            d[0] * r[0] + d[1] * r[1],
            d[0] * self.f[0] + d[1] * self.f[1],
        ]
    }

    fn world(&self, p: P2) -> P2 {
        let r = [-self.f[1], self.f[0]];
        [
            self.at[0] + r[0] * p[0] + self.f[0] * p[1],
            self.at[1] + r[1] * p[0] + self.f[1] * p[1],
        ]
    }

    /// Does a straight line go through it?
    fn stops(&self, a: P2, b: P2) -> bool {
        let (a, b) = (self.local(a), self.local(b));
        let (mut t0, mut t1) = (0.0f64, 1.0f64);
        for k in 0..2 {
            let (h, d) = (self.half[k] + WIDE * 0.7, b[k] - a[k]);
            if d.abs() < 1e-9 {
                if a[k].abs() > h {
                    return false;
                }
                continue;
            }
            let (p, q) = ((-h - a[k]) / d, (h - a[k]) / d);
            t0 = t0.max(p.min(q));
            t1 = t1.min(p.max(q));
        }
        t0 < t1
    }

    fn corners(&self) -> [P2; 4] {
        let (x, z) = (self.half[0] + WIDE, self.half[1] + WIDE);
        [[-x, -z], [x, -z], [x, z], [-x, z]].map(|p| self.world(p))
    }
}

fn bodies(w: &World, near: P2) -> Vec<Body> {
    let mut out = Vec::new();
    for i in 0..w.region.fleet.cars.len() {
        if w.region.fleet.cars[i].hidden {
            continue;
        }
        let (at, yaw) = w.fleet_at(i);
        let Some(d) = w.fleet_def(i).filter(|_| gap(at, near) < 60.0) else {
            continue;
        };
        out.push(Body {
            at,
            f: [-yaw.sin(), -yaw.cos()],
            half: [d.wid * 0.5, d.len * 0.5],
        });
    }
    out
}

/// The shortest way on foot past the corners of what stands there.
pub fn round(w: &World, from: P2, to: P2) -> Vec<P2> {
    let all = bodies(w, from);
    let mut pts = vec![from, to];
    pts.extend(all.iter().flat_map(Body::corners));
    let free = |a: P2, b: P2| !all.iter().any(|x| x.stops(a, b));
    let n = pts.len();
    let (mut far, mut by, mut seen) = (vec![f64::MAX; n], vec![0; n], vec![false; n]);
    far[0] = 0.0;
    while let Some(k) = (0..n)
        .filter(|k| !seen[*k] && far[*k] < f64::MAX)
        .min_by(|a, b| far[*a].total_cmp(&far[*b]))
    {
        seen[k] = true;
        for j in 0..n {
            let l = far[k] + gap(pts[k], pts[j]);
            if !seen[j] && l < far[j] && free(pts[k], pts[j]) {
                (far[j], by[j]) = (l, k);
            }
        }
    }
    if far[1] == f64::MAX {
        return vec![to];
    }
    let mut out = vec![to];
    let mut k = by[1];
    while k != 0 {
        out.push(pts[k]);
        k = by[k];
    }
    out.reverse();
    out
}

/// Beside the driver's door of a vehicle.
pub fn door(w: &World, i: usize) -> P2 {
    let seat = w.fleet_def(i).and_then(|d| d.seats.first());
    let e = seat.map_or([-1.7, 0.0, 0.0], |s| s.exit);
    let c = &w.region.fleet.cars[i];
    w.region.geo.xz(c.to_system([e[0] * 1.06, 0.0, e[2]]))
}

/// Where one stands before the face of a machine.
pub fn before(w: &World, i: usize, part: &str) -> P2 {
    let c = &w.region.fleet.cars[i];
    let nodes = &w.region.forge.data.nodes;
    let spot = w.fleet_def(i).and_then(|d| {
        let p = nodes.at(&c.kind, d, part)?;
        let (s, co) = nodes.yaw(&c.kind, d, part)?.to_radians().sin_cos();
        // Out of the body and an arm's length more.
        let out = if s.abs() > 0.7 {
            d.wid * 0.5 - p[0].abs()
        } else {
            d.len * 0.5 - p[2].abs()
        };
        let r = out.max(0.0) + 0.75;
        Some([p[0] - s * r, 0.0, p[2] - co * r])
    });
    let at = c.to_system(spot.unwrap_or([-1.9, 0.0, 0.0]));
    w.region.geo.xz(at)
}

/// The repairman some metres along his path; true at its end.
pub fn step(w: &mut World, metres: f64) -> bool {
    let Some(mut m) = w.region.aid.man.take() else {
        return false;
    };
    let done = go(w, &mut m, metres);
    w.region.aid.man = Some(m);
    done
}

/// A person some metres along his path; true at its end.
pub fn go(w: &World, m: &mut Man, metres: f64) -> bool {
    let mut left = metres;
    while let Some(&to) = m.path.first() {
        let l = gap(m.at, to);
        if l > 1e-6 {
            let d = [(to[0] - m.at[0]) / l, (to[1] - m.at[1]) / l];
            m.yaw = (-d[0]).atan2(-d[1]);
            let k = left.min(l);
            m.at = [m.at[0] + d[0] * k, m.at[1] + d[1] * k];
            left -= k;
            if l > k + 1e-9 {
                break;
            }
        }
        m.path.remove(0);
    }
    feet(w, m);
    m.path.is_empty()
}

/// His feet on what is under them.
pub fn feet(w: &World, m: &mut Man) {
    let high = w.region.geo.point(&w.terrain, m.at[0], m.at[1], 1.2);
    m.pos = w.surface_under(high, 0.3).pos;
}

/// He looks at the machine he works at.
pub fn face(w: &mut World) {
    let part = w.region.aid.left.first().cloned();
    let (Some(k), Some(part)) = (w.fleet_index(&w.region.aid.job.car), part) else {
        return;
    };
    let c = &w.region.fleet.cars[k];
    let nodes = &w.region.forge.data.nodes;
    let p = w.fleet_def(k).and_then(|d| nodes.at(&c.kind, d, &part));
    let to = w.region.geo.xz(c.to_system(p.unwrap_or_default()));
    if let Some(m) = w.region.aid.man.as_mut() {
        m.yaw = (m.at[0] - to[0]).atan2(m.at[1] - to[1]);
    }
}
