//! The district's roads: a smooth line through the control points of the
//! data, graded over the natural ground (a bounded slope, level where it
//! meets a node), cut and banked into the moon's terrain so that wheels,
//! feet and the picture all meet the same ground, and the way between any
//! two nodes along them.
use super::super::math::{lerp, smoothstep};
use super::super::terrain::{MOON, Terrain};
use super::data::RegionData;
use super::geo::Geo;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::Arc;

/// The distance between the points of a graded road, metres.
pub const STEP: f64 = 4.0;
/// The side of a cell of the terrain's lookup grid, metres.
const CELL: f64 = 32.0;

/// A graded road.
#[derive(Clone, Debug, Default)]
pub struct Road {
    pub id: String,
    pub name: String,
    pub a: String,
    pub b: String,
    pub class: String,
    pub width: f64,
    pub danger: i64,
    pub hidden: bool,
    /// [x, z, height above the moon's radius] every [`STEP`] metres (the
    /// last step is shorter).
    pub pts: Vec<[f64; 3]>,
    /// The distance along the road at each point.
    pub s: Vec<f64>,
    pub len: f64,
}

/// A point on a road or a route.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Pose {
    pub x: f64,
    pub z: f64,
    /// Height above the moon's radius.
    pub h: f64,
    /// The way of travel as a body's yaw (0 north, + left).
    pub yaw: f64,
    /// The slope along the way (rise over run).
    pub grade: f64,
}

impl Road {
    /// The point `s` metres along the road, looking toward its end.
    pub fn pose(&self, s: f64) -> Pose {
        let s = s.clamp(0.0, self.len);
        let i = match self.s.binary_search_by(|v| v.total_cmp(&s)) {
            Ok(i) => i.min(self.pts.len() - 2),
            Err(i) => i.saturating_sub(1).min(self.pts.len() - 2),
        };
        let (a, b) = (self.pts[i], self.pts[i + 1]);
        let run = (self.s[i + 1] - self.s[i]).max(1e-9);
        let t = ((s - self.s[i]) / run).clamp(0.0, 1.0);
        // The heading turns smoothly between the middles of the segments.
        let yaw_of = |k: usize| {
            let (p, q) = (self.pts[k], self.pts[k + 1]);
            (-(q[0] - p[0])).atan2(-(q[1] - p[1]))
        };
        let here = yaw_of(i);
        let yaw = if t < 0.5 && i > 0 {
            lerp_angle(yaw_of(i - 1), here, 0.5 + t)
        } else if t >= 0.5 && i + 2 < self.pts.len() {
            lerp_angle(here, yaw_of(i + 1), t - 0.5)
        } else {
            here
        };
        Pose {
            x: lerp(a[0], b[0], t),
            z: lerp(a[1], b[1], t),
            h: lerp(a[2], b[2], t),
            yaw,
            grade: (b[2] - a[2]) / run,
        }
    }

    /// The closest point of the road to (x, z): (distance along it, metres
    /// aside; positive to the right of the way to its end).
    pub fn closest(&self, x: f64, z: f64) -> (f64, f64) {
        let mut best = (0.0, f64::INFINITY);
        let mut bd = f64::INFINITY;
        for i in 0..self.pts.len() - 1 {
            let (d, t, side) = seg(self.pts[i], self.pts[i + 1], x, z);
            if d < bd {
                bd = d;
                best = (lerp(self.s[i], self.s[i + 1], t), d * side);
            }
        }
        best
    }
}

/// From angle `a` to `b` the short way round.
pub fn lerp_angle(a: f64, b: f64, t: f64) -> f64 {
    let d = (b - a + std::f64::consts::PI).rem_euclid(std::f64::consts::TAU) - std::f64::consts::PI;
    a + d * t
}

/// Distance from (x, z) to a segment, the closest point's parameter, and the
/// side (+1 right of the way a → b, −1 left).
fn seg(a: [f64; 3], b: [f64; 3], x: f64, z: f64) -> (f64, f64, f64) {
    let (dx, dz) = (b[0] - a[0], b[1] - a[1]);
    let l2 = dx * dx + dz * dz;
    let t = if l2 > 0.0 {
        (((x - a[0]) * dx + (z - a[1]) * dz) / l2).clamp(0.0, 1.0)
    } else {
        0.0
    };
    let (px, pz) = (x - (a[0] + dx * t), z - (a[1] + dz * t));
    // Right of the way (x east, z south): (−dz, dx).
    let side = if -dz * px + dx * pz >= 0.0 { 1.0 } else { -1.0 };
    ((px * px + pz * pz).sqrt(), t, side)
}

/// A piece of road for the terrain.
#[derive(Clone, Copy, Debug)]
struct Piece {
    a: [f64; 3],
    b: [f64; 3],
    half: f32,
    /// The width of the bank at each end.
    bank: [f32; 2],
}

/// The roads as the terrain reads them: pieces in a grid over the district.
#[derive(Clone, Debug, Default)]
pub struct RoadField {
    geo: Geo,
    pieces: Vec<Piece>,
    min: [f64; 2],
    n: [usize; 2],
    /// Cell `i` holds `index[start[i]..start[i + 1]]`.
    start: Vec<u32>,
    index: Vec<u32>,
    cos_reach: f64,
    mid: super::super::math::V3,
}

impl RoadField {
    /// The unit direction from the moon's centre to the middle of the field
    /// and the cosine of its reach: a quick test for a sample far away.
    pub fn near(&self, dir: super::super::math::V3) -> bool {
        super::super::math::dot(dir, self.mid) > self.cos_reach
    }

    /// The ground at `dir` with natural height `h`: (height, 0 off the road …
    /// 1 on its bed).
    pub fn shape(&self, dir: super::super::math::V3, h: f64) -> (f64, f64) {
        let p = self.geo.xz(super::super::math::mad(
            super::super::terrain::MOON_CENTER,
            dir,
            self.geo.r0,
        ));
        let (cx, cz) = (
            ((p[0] - self.min[0]) / CELL).floor(),
            ((p[1] - self.min[1]) / CELL).floor(),
        );
        if cx < 0.0 || cz < 0.0 || cx >= self.n[0] as f64 || cz >= self.n[1] as f64 {
            return (h, 0.0);
        }
        let c = cz as usize * self.n[0] + cx as usize;
        let (i0, i1) = (self.start[c] as usize, self.start[c + 1] as usize);
        let mut best: Option<(f64, f64, f64)> = None; // (k 0..1 natural, road height, distance)
        for &i in &self.index[i0..i1] {
            let q = &self.pieces[i as usize];
            let (d, t, _) = seg(q.a, q.b, p[0], p[1]);
            let bank = f64::from(q.bank[0]) + (f64::from(q.bank[1]) - f64::from(q.bank[0])) * t;
            let half = f64::from(q.half);
            if d >= half + bank {
                continue;
            }
            let k = smoothstep(half, half + bank, d);
            if best.is_none_or(|b| (k, d) < (b.0, b.2)) {
                best = Some((k, lerp(q.a[2], q.b[2], t), d));
            }
        }
        match best {
            Some((k, road, _)) => (lerp(road, h, k), 1.0 - k),
            None => (h, 0.0),
        }
    }
}

/// One leg of a route: a road from `from` to `to` metres along it (backwards
/// when `to` is less).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Leg {
    pub road: usize,
    pub from: f64,
    pub to: f64,
}

/// A way along the roads.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Route {
    pub legs: Vec<Leg>,
    pub len: f64,
}

/// A vertex of the road graph: a node's gate or a junction.
#[derive(Clone, Debug)]
struct Vertex {
    /// The node or subplace whose gate it is, if any.
    names: Vec<String>,
    x: f64,
    z: f64,
}

#[derive(Clone, Debug, Default)]
pub struct Roads {
    pub list: Vec<Road>,
    vertices: Vec<Vertex>,
    /// (vertex, vertex, leg from the first to the second).
    edges: Vec<(usize, usize, Leg)>,
}

/// The largest slope of a road by its class.
fn max_grade(class: &str) -> f64 {
    match class {
        "main" => 0.085,
        "side" => 0.11,
        _ => 0.15,
    }
}

/// A line through the control points with rounded turns, a point every
/// `step` metres.
pub(crate) fn smooth_line(ctrl: &[[f64; 2]], step: f64) -> Vec<[f64; 2]> {
    // Centripetal Catmull–Rom, sampled finely, then evenly spaced.
    let n = ctrl.len();
    let get = |i: i64| -> [f64; 2] {
        if i < 0 {
            [2.0 * ctrl[0][0] - ctrl[1][0], 2.0 * ctrl[0][1] - ctrl[1][1]]
        } else if i as usize >= n {
            [
                2.0 * ctrl[n - 1][0] - ctrl[n - 2][0],
                2.0 * ctrl[n - 1][1] - ctrl[n - 2][1],
            ]
        } else {
            ctrl[i as usize]
        }
    };
    let mut fine: Vec<[f64; 2]> = vec![ctrl[0]];
    for i in 0..n - 1 {
        let (p0, p1, p2, p3) = (
            get(i as i64 - 1),
            get(i as i64),
            get(i as i64 + 1),
            get(i as i64 + 2),
        );
        let d = |a: [f64; 2], b: [f64; 2]| ((a[0] - b[0]).hypot(a[1] - b[1])).sqrt().max(1e-6);
        let (t0, t1) = (0.0, d(p0, p1));
        let t2 = t1 + d(p1, p2);
        let t3 = t2 + d(p2, p3);
        let len = (p2[0] - p1[0]).hypot(p2[1] - p1[1]);
        let m = (len / 1.0).ceil().max(2.0) as usize;
        for k in 1..=m {
            let t = t1 + (t2 - t1) * k as f64 / m as f64;
            let mut q = [0.0; 2];
            for (a, v) in q.iter_mut().enumerate() {
                let a1 = (t1 - t) / (t1 - t0) * p0[a] + (t - t0) / (t1 - t0) * p1[a];
                let a2 = (t2 - t) / (t2 - t1) * p1[a] + (t - t1) / (t2 - t1) * p2[a];
                let a3 = (t3 - t) / (t3 - t2) * p2[a] + (t - t2) / (t3 - t2) * p3[a];
                let b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2;
                let b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3;
                *v = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2;
            }
            fine.push(q);
        }
    }
    let mut out = vec![fine[0]];
    let mut left = step;
    for w in fine.windows(2) {
        let (a, b) = (w[0], w[1]);
        let l = (b[0] - a[0]).hypot(b[1] - a[1]);
        let mut at = 0.0;
        while l - at >= left {
            at += left;
            out.push([lerp(a[0], b[0], at / l), lerp(a[1], b[1], at / l)]);
            left = step;
        }
        left -= l - at;
    }
    let last = fine[fine.len() - 1];
    let tail = out[out.len() - 1];
    if (last[0] - tail[0]).hypot(last[1] - tail[1]) < step * 0.4 && out.len() > 2 {
        out.pop();
    }
    out.push(last);
    out
}

impl Roads {
    /// Grade every road of the data over the ground (which has none yet).
    /// `flats`: the level grounds of the nodes (x, z, radius).
    pub fn new(data: &RegionData, geo: &Geo, terrain: &Terrain, flats: &[[f64; 3]]) -> Roads {
        let mut list: Vec<Road> = Vec::new();
        for def in &data.roads {
            if def.pts.len() < 2 {
                continue;
            }
            let line = smooth_line(&def.pts, STEP);
            let natural: Vec<f64> = line
                .iter()
                .map(|p| terrain.surface_height(MOON, geo.dir(p[0], p[1])))
                .collect();
            let mut pin: Vec<Option<f64>> = line
                .iter()
                .zip(&natural)
                .map(|(p, h)| {
                    flats
                        .iter()
                        .any(|f| (p[0] - f[0]).hypot(p[1] - f[1]) < f[2])
                        .then_some(*h)
                })
                .collect();
            // An end on an earlier road takes its height there.
            for (i, p) in [(0, line[0]), (line.len() - 1, line[line.len() - 1])] {
                for r in &list {
                    let (s, d) = r.closest(p[0], p[1]);
                    if d.abs() < 3.0 {
                        pin[i] = Some(r.pose(s).h);
                    }
                }
            }
            let h = grade(&natural, &pin, max_grade(&def.class));
            let mut pts = Vec::with_capacity(line.len());
            let mut s = Vec::with_capacity(line.len());
            let mut len = 0.0;
            for (i, p) in line.iter().enumerate() {
                if i > 0 {
                    len += (p[0] - line[i - 1][0]).hypot(p[1] - line[i - 1][1]);
                }
                pts.push([p[0], p[1], h[i]]);
                s.push(len);
            }
            list.push(Road {
                id: def.id.clone(),
                name: def.name.clone(),
                a: def.a.clone(),
                b: def.b.clone(),
                class: def.class.clone(),
                width: def.width,
                danger: def.danger,
                hidden: def.hidden,
                pts,
                s,
                len,
            });
        }
        let mut r = Roads {
            list,
            vertices: Vec::new(),
            edges: Vec::new(),
        };
        r.link();
        r
    }

    /// The graph: every end of a road is a vertex, and a road is cut where
    /// another one ends on it.
    fn link(&mut self) {
        let mut cuts: Vec<Vec<(f64, usize)>> = vec![Vec::new(); self.list.len()];
        let mut verts: Vec<Vertex> = Vec::new();
        for r in &self.list {
            for (name, p) in [(&r.a, r.pts[0]), (&r.b, r.pts[r.pts.len() - 1])] {
                let v = verts
                    .iter()
                    .position(|v| (v.x - p[0]).hypot(v.z - p[1]) < 3.0)
                    .unwrap_or_else(|| {
                        verts.push(Vertex {
                            names: Vec::new(),
                            x: p[0],
                            z: p[1],
                        });
                        verts.len() - 1
                    });
                verts[v].names.push(name.clone());
            }
        }
        for (i, r) in self.list.iter().enumerate() {
            for (k, v) in verts.iter().enumerate() {
                let (s, d) = r.closest(v.x, v.z);
                if d.abs() < 3.0 {
                    cuts[i].push((s, k));
                }
            }
            cuts[i].sort_by(|a, b| a.0.total_cmp(&b.0));
        }
        let mut edges = Vec::new();
        for (road, c) in cuts.iter().enumerate() {
            for w in c.windows(2) {
                edges.push((
                    w[0].1,
                    w[1].1,
                    Leg {
                        road,
                        from: w[0].0,
                        to: w[1].0,
                    },
                ));
            }
        }
        self.vertices = verts;
        self.edges = edges;
    }

    fn vertex_of(&self, name: &str) -> Option<usize> {
        // A gate's own vertex first: a junction may carry the name of the
        // node its road belongs to (the raiders' track).
        self.vertices
            .iter()
            .enumerate()
            .filter(|(_, v)| v.names.iter().any(|n| n == name))
            .max_by_key(|(_, v)| v.names.iter().filter(|n| *n == name).count())
            .map(|(i, _)| i)
    }

    /// The shortest way between two nodes (or subplaces) along the roads.
    /// `closed(road index)`: roads that may not be used.
    pub fn route_by(&self, a: &str, b: &str, closed: impl Fn(usize) -> bool) -> Option<Route> {
        let (from, to) = (self.vertex_of(a)?, self.vertex_of(b)?);
        let n = self.vertices.len();
        let mut dist = vec![f64::INFINITY; n];
        let mut prev: Vec<Option<(usize, Leg)>> = vec![None; n];
        let mut done = vec![false; n];
        dist[from] = 0.0;
        loop {
            let u = (0..n)
                .filter(|i| !done[*i] && dist[*i].is_finite())
                .min_by(|a, b| dist[*a].total_cmp(&dist[*b]))?;
            if u == to {
                break;
            }
            done[u] = true;
            for (p, q, leg) in &self.edges {
                if closed(leg.road) {
                    continue;
                }
                let (v, leg) = if *p == u {
                    (*q, *leg)
                } else if *q == u {
                    (
                        *p,
                        Leg {
                            road: leg.road,
                            from: leg.to,
                            to: leg.from,
                        },
                    )
                } else {
                    continue;
                };
                let d = dist[u] + (leg.to - leg.from).abs();
                if d < dist[v] {
                    dist[v] = d;
                    prev[v] = Some((u, leg));
                }
            }
        }
        let mut legs = Vec::new();
        let mut at = to;
        while let Some((u, leg)) = prev[at] {
            legs.push(leg);
            at = u;
        }
        legs.reverse();
        Some(Route {
            len: legs.iter().map(|l| (l.to - l.from).abs()).sum(),
            legs,
        })
    }

    pub fn route(&self, a: &str, b: &str) -> Option<Route> {
        self.route_by(a, b, |_| false)
    }

    /// The point `s` metres along a route, `right` metres to the right of
    /// its middle (the lane: a quarter of the width).
    pub fn along(&self, route: &Route, s: f64, right: f64) -> Pose {
        let mut left = s.max(0.0);
        let mut out = Pose::default();
        for (i, leg) in route.legs.iter().enumerate() {
            let l = (leg.to - leg.from).abs();
            if left > l && i + 1 < route.legs.len() {
                left -= l;
                continue;
            }
            let fwd = leg.to >= leg.from;
            let at = if fwd {
                leg.from + left.min(l)
            } else {
                leg.from - left.min(l)
            };
            out = self.list[leg.road].pose(at);
            if !fwd {
                out.yaw += std::f64::consts::PI;
                out.grade = -out.grade;
            }
            break;
        }
        // The lane: right of the way.
        out.x += out.yaw.cos() * right;
        out.z -= out.yaw.sin() * right;
        out.yaw = lerp_angle(0.0, out.yaw, 1.0);
        out
    }

    /// The lane of a route as points for a vehicle that drives itself: right
    /// of the middle by a quarter of the road's width, every 8 m, with the
    /// corners at the junctions left open for a rounded turn.
    pub fn lane(&self, route: &Route) -> Vec<[f64; 2]> {
        let mut out: Vec<[f64; 2]> = Vec::new();
        // Where the way changes to another road, metres from the start.
        let mut joints = Vec::new();
        let mut at = 0.0;
        for (i, l) in route.legs.iter().enumerate() {
            if i > 0 && l.road != route.legs[i - 1].road {
                joints.push(at);
            }
            at += (l.to - l.from).abs();
        }
        let n = (route.len / 8.0).ceil().max(1.0) as usize;
        for k in 0..=n {
            let s = route.len * k as f64 / n as f64;
            if joints.iter().any(|j| (s - j).abs() < 9.0) && k > 0 && k < n {
                continue;
            }
            let w = self
                .road_at(route, s)
                .map_or(8.0, |(r, _)| self.list[r].width);
            let p = self.along(route, s, w * 0.25);
            out.push([p.x, p.z]);
        }
        out
    }

    /// The road under (or beside) a route's point: (road index, metres along).
    pub fn road_at(&self, route: &Route, s: f64) -> Option<(usize, f64)> {
        let mut left = s.max(0.0);
        for (i, leg) in route.legs.iter().enumerate() {
            let l = (leg.to - leg.from).abs();
            if left > l && i + 1 < route.legs.len() {
                left -= l;
                continue;
            }
            let k = left.min(l);
            return Some((
                leg.road,
                if leg.to >= leg.from {
                    leg.from + k
                } else {
                    leg.from - k
                },
            ));
        }
        None
    }

    /// The nearest road to (x, z): (index, metres along it, metres aside).
    pub fn nearest(&self, x: f64, z: f64) -> Option<(usize, f64, f64)> {
        self.list
            .iter()
            .enumerate()
            .map(|(i, r)| {
                let (s, d) = r.closest(x, z);
                (i, s, d)
            })
            .min_by(|a, b| a.2.abs().total_cmp(&b.2.abs()))
    }

    pub fn index(&self, id: &str) -> Option<usize> {
        self.list.iter().position(|r| r.id == id)
    }

    /// The roads as the terrain reads them.
    pub fn field(&self, geo: &Geo, terrain: &Terrain) -> Arc<RoadField> {
        let mut pieces = Vec::new();
        for r in &self.list {
            let banks: Vec<f32> = r
                .pts
                .iter()
                .map(|p| {
                    let natural = terrain.surface_height(MOON, geo.dir(p[0], p[1]));
                    ((p[2] - natural).abs() * 2.4).clamp(5.0, 70.0) as f32
                })
                .collect();
            // A bank does not change its width by jumps.
            let smooth: Vec<f32> = (0..banks.len())
                .map(|i| {
                    let (a, b) = (i.saturating_sub(6), (i + 7).min(banks.len()));
                    banks[a..b].iter().sum::<f32>() / (b - a) as f32
                })
                .collect();
            for i in 0..r.pts.len() - 1 {
                pieces.push(Piece {
                    a: r.pts[i],
                    b: r.pts[i + 1],
                    half: (r.width * 0.5 + 0.8) as f32,
                    bank: [smooth[i].max(banks[i]), smooth[i + 1].max(banks[i + 1])],
                });
            }
        }
        if pieces.is_empty() {
            return Arc::new(RoadField {
                cos_reach: 2.0,
                ..RoadField::default()
            });
        }
        let mut min = [f64::INFINITY; 2];
        let mut max = [f64::NEG_INFINITY; 2];
        let span = |p: &Piece| {
            let pad = f64::from(p.half) + f64::from(p.bank[0].max(p.bank[1]));
            [
                p.a[0].min(p.b[0]) - pad,
                p.a[1].min(p.b[1]) - pad,
                p.a[0].max(p.b[0]) + pad,
                p.a[1].max(p.b[1]) + pad,
            ]
        };
        for p in &pieces {
            let s = span(p);
            min = [min[0].min(s[0]), min[1].min(s[1])];
            max = [max[0].max(s[2]), max[1].max(s[3])];
        }
        let n = [
            ((max[0] - min[0]) / CELL).ceil() as usize + 1,
            ((max[1] - min[1]) / CELL).ceil() as usize + 1,
        ];
        let mut cells: BTreeMap<usize, Vec<u32>> = BTreeMap::new();
        for (i, p) in pieces.iter().enumerate() {
            let s = span(p);
            let c = |v: f64, a: usize| ((v - min[a]) / CELL).floor().max(0.0) as usize;
            for z in c(s[1], 1)..=c(s[3], 1).min(n[1] - 1) {
                for x in c(s[0], 0)..=c(s[2], 0).min(n[0] - 1) {
                    cells.entry(z * n[0] + x).or_default().push(i as u32);
                }
            }
        }
        let mut start = Vec::with_capacity(n[0] * n[1] + 1);
        let mut index = Vec::new();
        for c in 0..n[0] * n[1] {
            start.push(index.len() as u32);
            if let Some(v) = cells.get(&c) {
                index.extend_from_slice(v);
            }
        }
        start.push(index.len() as u32);
        let mid = [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5];
        let reach = ((max[0] - min[0]).hypot(max[1] - min[1])) * 0.5 + 50.0;
        Arc::new(RoadField {
            geo: geo.clone(),
            pieces,
            min,
            n,
            start,
            index,
            mid: geo.dir(mid[0], mid[1]),
            cos_reach: (reach / geo.r0).cos(),
        })
    }

    /// The roads for the page: a point every 8 m.
    pub fn json(&self) -> Value {
        Value::Array(
            self.list
                .iter()
                .map(|r| {
                    let last = r.pts.len() - 1;
                    let pts: Vec<Value> = r
                        .pts
                        .iter()
                        .enumerate()
                        .filter(|(i, _)| i % 2 == 0 || *i == last)
                        .map(|(_, p)| json!([r2(p[0]), r2(p[1]), r2(p[2])]))
                        .collect();
                    json!({"id": r.id, "name": r.name, "a": r.a, "b": r.b, "class": r.class,
                        "width": r.width, "danger": r.danger, "hidden": r.hidden,
                        "len": r2(r.len), "pts": pts})
                })
                .collect(),
        )
    }
}

fn r2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

/// The road's heights: the natural ones smoothed over ±40 m, held at the pins,
/// with a bounded slope.
fn grade(natural: &[f64], pin: &[Option<f64>], max: f64) -> Vec<f64> {
    let n = natural.len();
    let mut h: Vec<f64> = natural
        .iter()
        .zip(pin)
        .map(|(a, p)| p.unwrap_or(*a))
        .collect();
    let blur = |h: &mut Vec<f64>, w: usize| {
        let src = h.clone();
        for i in 0..n {
            if let Some(p) = pin[i] {
                h[i] = p;
                continue;
            }
            let k = w.min(i).min(n - 1 - i).max(1.min(i).min(n - 1 - i));
            let (a, b) = (i - k, i + k + 1);
            h[i] = src[a..b].iter().sum::<f64>() / (b - a) as f64;
        }
    };
    for _ in 0..4 {
        blur(&mut h, 10);
    }
    let lim = max * STEP;
    for round in 0..3 {
        for _ in 0..1200 {
            let mut worst: f64 = 0.0;
            for i in 0..n - 1 {
                let d = h[i + 1] - h[i];
                let over = d.abs() - lim;
                if over <= 0.0 {
                    continue;
                }
                worst = worst.max(over);
                let c = over * d.signum();
                match (pin[i].is_some(), pin[i + 1].is_some()) {
                    (false, false) => {
                        h[i] += c * 0.5;
                        h[i + 1] -= c * 0.5;
                    }
                    (true, false) => h[i + 1] -= c,
                    (false, true) => h[i] += c,
                    (true, true) => {}
                }
            }
            if worst < 0.002 {
                break;
            }
        }
        if round < 2 {
            blur(&mut h, 5);
        }
    }
    h
}

#[cfg(test)]
mod tests {
    use crate::mvp::World;
    use crate::mvp::terrain::MOON;

    #[test]
    fn roads_are_graded_cut_into_the_ground_and_join_every_node() {
        let w = World::new(205);
        let r = &w.region;
        assert_eq!(r.roads.list.len(), 14);
        for road in &r.roads.list {
            let max = super::max_grade(&road.class) + 0.02;
            for i in 1..road.pts.len() {
                let run = road.s[i] - road.s[i - 1];
                let g = (road.pts[i][2] - road.pts[i - 1][2]).abs() / run;
                assert!(g < max, "{} at {}: grade {g:.3}", road.id, road.s[i]);
            }
            // The ground under the middle and the lanes is the road.
            for k in 0..=20 {
                let p = road.pose(road.len * f64::from(k) / 20.0);
                for side in [-0.4, 0.0, 0.4] {
                    let (x, z) = (
                        p.x + p.yaw.cos() * side * road.width,
                        p.z - p.yaw.sin() * side * road.width,
                    );
                    let h = w.terrain.surface_height(MOON, r.geo.dir(x, z));
                    assert!(
                        (h - p.h).abs() < 0.6,
                        "{} {k}: {h:.2} / {:.2}",
                        road.id,
                        p.h
                    );
                }
            }
        }
        let ids: Vec<&str> = r.data.nodes.iter().map(|n| n.id.as_str()).collect();
        for a in &ids {
            for b in &ids {
                if a == b {
                    continue;
                }
                let route = r.roads.route(a, b).unwrap_or_else(|| panic!("{a} → {b}"));
                assert!(route.len > 500.0 && route.len < 20_000.0, "{a} → {b}");
                let end = r.roads.along(&route, route.len, 0.0);
                let gate = r.data.node(b).unwrap().gate;
                assert!((end.x - gate[0]).hypot(end.z - gate[1]) < 3.0, "{a} → {b}");
            }
        }
    }
}
