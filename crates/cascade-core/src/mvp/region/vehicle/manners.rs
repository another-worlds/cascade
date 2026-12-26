//! The manners of a vehicle that drives itself: what it sees ahead, how it
//! makes room for one who comes head-on, goes round one who stands in its
//! lane, backs up when it stands too near for that, waits and sounds the horn
//! where there is no way round, and turns back only when nobody comes. Where
//! ways cross the player goes first, and nose to nose with him it is the other
//! one who backs up. It never drives through anybody whom the player sees.
use super::super::super::World;
use super::super::super::math::{V3, dist, dot, len, mad};
use super::super::data::VehicleDef;
use super::super::net::Phase as Trip;
use super::{Go, HEAD_ON, P2, wheelbase};
use serde_json::json;
use std::f64::consts::PI;

/// Speed past one who stands, m/s.
pub(super) const ROUND_V: f64 = 6.0;
/// Metres aside for every metre of way when it goes round somebody.
pub(super) const DRIFT: f64 = 0.45;
/// Between two sides in passing, metres.
const CLEAR: f64 = 0.55;
/// It stops so far behind what drives itself, and behind one who stands on
/// the road, so that it still has room to go round, metres.
const STOP: f64 = 3.0;
const STOP_ROUND: f64 = 9.0;
/// The front wheels' angle when it turns back, radians.
const LOCK: f64 = 0.55;
/// Farther than this from the player nobody sees how somebody turns, metres.
const SEEN: f64 = 140.0;
/// Who shoves another one off the road goes so quick, m/s.
pub(super) const SHOVE_V: f64 = 1.1;
/// It has waited so long and sounded the horn before that, seconds: for a
/// vehicle that somebody has left there, for a wreck.
const SHOVE_AFTER: [f64; 2] = [34.0, 12.0];
/// A crossing is so wide round the point where the roads meet, metres.
const CROSSING: f64 = 24.0;
/// Who has waited so long in a ring of those who wait for each other is in a
/// knot, and pushes for so long, seconds.
const KNOT_S: f64 = 120.0;
const PUSH_S: f64 = 20.0;
/// So deep corners may scrape when there is no other way, metres.
const SCRAPE: f64 = 0.14;
/// Backwards it goes at a walk, m/s.
const BACK_V: f64 = 1.9;
/// So much must stay free behind it, metres.
const TAIL: f64 = 1.2;
/// A long vehicle is at most so many round things in a row.
const ROW: usize = 6;

/// The nearest thing in a vehicle's way.
#[derive(Clone, Copy, Debug)]
pub(super) struct Ahead {
    pub gap: f64,
    /// It stops so far from it.
    pub stop: f64,
    /// A vehicle, by fleet number; `None`: the player on foot.
    pub who: Option<usize>,
    /// Only somebody's hand can clear the way: it waits and sounds the horn.
    pub asks: bool,
}

/// Round one who stands in the lane.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Round {
    /// Whom, by fleet number.
    pub who: usize,
    /// Metres to the right of its line (left: below zero) where it passes.
    pub side: f64,
    /// To this metre of its line.
    pub until: f64,
}

/// The way back past a vehicle begins with a half circle.
pub(super) struct Turn {
    pub line: Vec<P2>,
    /// Metres along the line to the half circle.
    pub at: f64,
    /// Metres it first goes backwards: the line begins there.
    pub back: f64,
}

/// Metres along a line at each of its points.
pub(super) fn marks(line: &[P2]) -> Vec<f64> {
    let mut s = vec![0.0];
    for w in line.windows(2) {
        let l = (w[1][0] - w[0][0]).hypot(w[1][1] - w[0][1]);
        s.push(s[s.len() - 1] + l);
    }
    s
}

/// From a point to a stretch between two others, metres.
fn off(p: P2, a: P2, b: P2) -> f64 {
    let (l, q) = ([b[0] - a[0], b[1] - a[1]], [p[0] - a[0], p[1] - a[1]]);
    let n = (l[0] * l[0] + l[1] * l[1]).max(1e-9);
    let t = ((q[0] * l[0] + q[1] * l[1]) / n).clamp(0.0, 1.0);
    (q[0] - l[0] * t).hypot(q[1] - l[1] * t)
}

/// The point of a line that is nearest to `p`, between two marks of it:
/// metres along the line, metres of `p` to the right of it, the line's way.
/// Behind the first mark and beyond the line's end it goes on straight.
fn along(g: &Go, p: P2, from: f64, to: f64) -> Option<(f64, f64, P2)> {
    let mut best: Option<(f64, f64, f64, P2)> = None;
    let first = g.s.partition_point(|s| *s < from).max(1);
    for k in first..g.pts.len() {
        if g.s[k - 1] > to {
            break;
        }
        let (a, b) = (g.pts[k - 1], g.pts[k]);
        let l = [b[0] - a[0], b[1] - a[1]];
        let n = l[0].hypot(l[1]).max(1e-9);
        let w = [l[0] / n, l[1] / n];
        let q = [p[0] - a[0], p[1] - a[1]];
        let lo = if k == first { f64::MIN } else { 0.0 };
        let hi = if k + 1 == g.pts.len() { f64::MAX } else { n };
        let t = (q[0] * w[0] + q[1] * w[1]).clamp(lo, hi);
        let far = (q[0] - w[0] * t).hypot(q[1] - w[1] * t);
        if best.is_none_or(|b| far < b.0) {
            best = Some((far, g.s[k - 1] + t, q[1] * w[0] - q[0] * w[1], w));
        }
    }
    best.map(|b| (b.1, b.2, b.3))
}

impl World {
    /// The nearest thing in the way of a vehicle that drives itself: it looks
    /// along its own line, round the bends too.
    pub(super) fn fleet_way(&self, i: usize, d: &VehicleDef, near: bool) -> Option<Ahead> {
        let c = &self.region.fleet.cars[i];
        let g = c.go.as_ref()?;
        let look = 14.0 + c.v * c.v / (2.0 * d.brake * 0.35);
        // The front axle is on the line, the bumper so far before it.
        let bumper = g.at + (d.len - wheelbase(d)) * 0.5;
        let on = g.round.map_or(g.aside, |r| r.side);
        // Metres to a round thing on the line.
        let see = |p: V3, r: f64| {
            if c.to_local(p)[1].abs() > 4.0 {
                return None;
            }
            let xz = self.region.geo.xz(p);
            let (s, lat, _) = along(g, xz, g.at, bumper + look + 12.0)?;
            let gap = s - r - bumper;
            let beside = (lat - on).abs() > d.wid * 0.5 + r + 0.35;
            (!beside && gap > -r - 1.0 && gap < look).then_some(gap.max(0.0))
        };
        let mut best: Option<(f64, Option<usize>)> = None;
        for (j, o) in self.region.fleet.cars.iter().enumerate() {
            if j == i || o.hidden || dist(o.pos, c.pos) > look + 20.0 {
                continue;
            }
            // Of two that wait for each other the lower number goes.
            if o.go.is_some() && o.v < 0.4 && c.v < 0.4 && i < j {
                continue;
            }
            if g.round.is_some_and(|r| r.who == j) || g.shoves == Some(j) {
                continue;
            }
            let (row, n, r) = self.fleet_row(j);
            for p in &row[..n] {
                if let Some(gap) = see(*p, r)
                    && best.is_none_or(|b| gap < b.0)
                {
                    best = Some((gap, Some(j)));
                }
            }
        }
        if near
            && self.fleet_feet().is_some()
            && let Some(e) = self.region.person.eyes
            && let Some(gap) = see(mad(e, c.up(), -1.6), 0.4)
            && best.is_none_or(|b| gap < b.0)
        {
            best = Some((gap, None));
        }
        // The others on foot by the road: a repairman, a driver out of his cab.
        for p in self
            .fleet_walkers()
            .filter(|p| dist(*p, c.pos) < look + 20.0)
        {
            if let Some(gap) = see(p, 0.4)
                && best.is_none_or(|b| gap < b.0)
            {
                best = Some((gap, None));
            }
        }
        if let Some((gap, j)) = self.fleet_crossed(i, d)
            && best.is_none_or(|b| gap < b.0)
        {
            return Some(Ahead {
                gap,
                stop: STOP,
                who: Some(j),
                asks: false,
            });
        }
        // A corner that has touched somebody: the row of round things does not
        // see him, but he is in the way.
        let touched = g.touch.filter(|(j, there, own)| {
            let still = |p: P2, q: P2| (p[0] - q[0]).hypot(p[1] - q[1]) < 0.25;
            g.jam < 40.0
                && g.shoves != Some(*j)
                && still(self.fleet_at(*j).0, *there)
                && still(self.fleet_at(i).0, *own)
        });
        let best = best.or(touched.map(|t| (0.0, Some(t.0))));
        let (gap, who) = best?;
        let Some(j) = who else {
            return Some(Ahead {
                gap,
                stop: STOP,
                who,
                asks: true,
            });
        };
        let o = &self.region.fleet.cars[j];
        // Who hunts comes close; in a queue one stands close too, and before
        // what is behind the line's end.
        let held = self.fleet_held(j);
        let stands = (held || !self.fleet_minded(j)) && !self.fleet_hunts(i);
        let rest = g.s.last().copied().unwrap_or(0.0) - g.at;
        let stop = match () {
            () if !stands => STOP,
            () if gap + 2.0 < rest => STOP_ROUND,
            () => (gap - rest).clamp(STOP, STOP_ROUND),
        };
        let through = o.go.is_some() && !held;
        Some(Ahead {
            gap,
            stop,
            who,
            asks: stands && !through,
        })
    }

    /// Does somebody of the world drive a vehicle, though it may stand now: a
    /// truck of the network at a gate, a patrol? It goes on by itself.
    pub(crate) fn fleet_minded(&self, j: usize) -> bool {
        let r = &self.region;
        let c = &r.fleet.cars[j];
        let some = Some(j);
        let convoy = &r.squads.convoy;
        let column = matches!(
            convoy.phase.as_str(),
            "line" | "road" | "fight" | "mend" | "on"
        );
        !c.wreck
            && r.fleet.player.is_none_or(|p| p != (j, 0))
            && (c.go.is_some()
                || (r.net.trucks.iter()).any(|t| t.car == some && t.phase != Trip::Lost)
                || r.net.guests.iter().any(|g| g.car == j)
                || r.law.patrol.cars.contains(&j)
                || r.squads
                    .groups
                    .iter()
                    .any(|s| s.car == some && s.alive() > 0)
                || (column && convoy.trucks.contains(&j)))
    }

    /// Does a vehicle stand on the road for a reason of its own, for long: a
    /// truck that broke down, one that a raid has stopped? One goes round it.
    fn fleet_held(&self, j: usize) -> bool {
        let c = &self.region.fleet.cars[j];
        c.still > 2.0 && c.go.as_ref().is_some_and(|g| g.hold || c.ails > 0.0)
    }

    /// The body of a vehicle at a place: its middle, its axes, half its sides.
    fn fleet_body(d: &VehicleDef, (at, yaw): (P2, f64)) -> (P2, [P2; 2], P2) {
        let (s, c) = yaw.sin_cos();
        (at, [[c, -s], [-s, -c]], [d.wid * 0.5, d.len * 0.5])
    }

    /// Does nobody stand where this body would be?
    pub(super) fn fleet_free_at(&self, i: usize, d: &VehicleDef, to: (P2, f64)) -> bool {
        let body = Self::fleet_body(d, to);
        !self.region.fleet.cars.iter().enumerate().any(|(j, o)| {
            j != i
                && !o.hidden
                && self.fleet_def(j).is_some_and(|od| {
                    let at = self.fleet_at(j);
                    let near = (at.0[0] - to.0[0]).hypot(at.0[1] - to.0[1]) < 18.0;
                    near && super::overlap(body, Self::fleet_body(od, at)).is_some()
                })
        })
    }

    /// The next point where roads meet on its line, and the metres to the edge
    /// of that crossing.
    fn fleet_meets(&self, i: usize, d: &VehicleDef) -> Option<(P2, f64)> {
        let g = self.region.fleet.cars[i].go.as_ref()?;
        let bumper = g.at + (d.len - wheelbase(d)) * 0.5;
        let k = g.s.partition_point(|s| *s < g.at);
        // Most of the time there is none near.
        let at = self.fleet_at(i).0;
        let far = |p: P2, q: P2| (q[0] - p[0]).hypot(q[1] - p[1]);
        let list = self.region.roads.list.iter();
        let near: Vec<P2> = list
            .flat_map(|r| [r.pts[0], r.pts[r.pts.len() - 1]])
            .map(|q| [q[0], q[1]])
            .filter(|q| far(at, *q) < 75.0 + CROSSING + d.len)
            .collect();
        if near.is_empty() {
            return None;
        }
        let ends = |p: P2| near.iter().copied().find(|q| far(p, *q) < CROSSING);
        for n in k..g.pts.len() {
            if g.s[n] > g.at + 75.0 {
                return None;
            }
            if let Some(m) = ends(g.pts[n]) {
                return Some((m, (g.s[n] - bumper).max(0.0)));
            }
        }
        None
    }

    /// Where roads meet nobody drives in while somebody is there whose way
    /// crosses his own: he waits before the crossing. Those who are in it never
    /// have to wait for each other then.
    pub(super) fn fleet_crossing(
        &mut self,
        i: usize,
        d: &VehicleDef,
        ahead: Option<Ahead>,
    ) -> Option<Ahead> {
        let at = self.fleet_at(i).0;
        let far = |a: P2, b: P2| (a[0] - b[0]).hypot(a[1] - b[1]);
        let zone = self.region.fleet.cars[i].go.as_ref()?.zone;
        if let Some(m) = zone {
            if far(at, m) > CROSSING + d.len
                && let Some(g) = self.region.fleet.cars[i].go.as_mut()
                && far(
                    g.pts[g.s.partition_point(|s| *s < g.at).min(g.pts.len() - 1)],
                    m,
                ) > CROSSING
            {
                g.zone = None;
            }
            return ahead;
        }
        let Some((m, gap)) = self.fleet_meets(i, d).filter(|_| !self.fleet_hunts(i)) else {
            return ahead;
        };
        let v = self.region.fleet.cars[i].v;
        if gap > 8.0 + v * v / (2.0 * d.brake * 0.35) {
            return ahead;
        }
        // The stretch of a line that lies in the crossing, from its tail on.
        let stretch = |k: usize| -> Vec<P2> {
            let Some(g) = self.region.fleet.cars[k].go.as_ref() else {
                return Vec::new();
            };
            let mut out = vec![self.fleet_at(k).0];
            let from = g.s.partition_point(|s| *s < g.at);
            let near = g.pts[from..].iter().take_while(|p| far(**p, at) < 120.0);
            out.extend(near.filter(|p| far(**p, m) < CROSSING + 6.0));
            out
        };
        let own = stretch(i);
        let crosses = |k: usize| {
            let (other, od) = (stretch(k), self.fleet_def(k));
            let wide = od.map_or(2.6, |x| x.wid) * 0.5 + d.wid * 0.5 + 0.5;
            own.windows(2).any(|a| {
                let u = super::unit2([a[1][0] - a[0][0], a[1][1] - a[0][1]]);
                other.windows(2).any(|b| {
                    let w = super::unit2([b[1][0] - b[0][0], b[1][1] - b[0][1]]);
                    let same = u[0] * w[0] + u[1] * w[1] > 0.75;
                    !same && (off(a[1], b[0], b[1]) < wide || off(b[1], a[0], a[1]) < wide)
                })
            })
        };
        let cars = &self.region.fleet.cars;
        let who = (cars.iter().enumerate())
            .filter(|(k, o)| *k != i && !o.hidden && dist(o.pos, cars[i].pos) < 130.0)
            .filter(|(k, o)| {
                let inside = far(self.fleet_at(*k).0, m) < CROSSING + 2.0;
                let g = o.go.as_ref();
                g.is_some_and(|g| !g.hold && (inside || g.zone == Some(m)))
            })
            .find(|(k, _)| crosses(*k))
            .map(|x| x.0);
        let Some(j) = who else {
            if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
                g.zone = Some(m);
            }
            return ahead;
        };
        // In it already, without having asked: it has to get out.
        if gap <= 0.0 && far(at, m) < CROSSING - 4.0 {
            return ahead;
        }
        let waits = Ahead {
            gap,
            stop: 1.0,
            who: Some(j),
            asks: false,
        };
        match ahead {
            Some(a) if a.gap - a.stop <= gap - 1.0 => Some(a),
            _ => Some(waits),
        }
    }

    /// It stands on the shoulder: is anybody between it and its lane, on foot or
    /// in a vehicle, along its side or right before that?
    pub(super) fn fleet_beside(&self, i: usize, d: &VehicleDef) -> bool {
        let c = &self.region.fleet.cars[i];
        if c.go.as_ref().is_none_or(|g| g.aside < 0.4) {
            return false;
        }
        let strip = |p: V3, r: f64| {
            let l = c.to_local(p);
            let side = -l[0] - d.wid * 0.5 - r;
            side > -0.4 && side < 3.0 && l[2].abs() < d.len * 0.5 + r + 4.0 && l[1].abs() < 4.0
        };
        let foot = self
            .region
            .person
            .eyes
            .filter(|_| self.fleet_feet().is_some());
        foot.is_some_and(|e| strip(mad(e, c.up(), -1.6), 0.4))
            || self.fleet_walkers().any(|p| strip(p, 0.4))
            || (self.region.fleet.cars.iter().enumerate()).any(|(j, o)| {
                j != i && !o.hidden && o.v.abs() < 0.5 && dist(o.pos, c.pos) < 24.0 && {
                    let (row, n, r) = self.fleet_row(j);
                    row[..n].iter().any(|p| strip(*p, r))
                }
            })
    }

    /// Is there somebody in its way whom nobody drives, for long, and no way
    /// round? Then it may shove him; until it is past him.
    pub(super) fn fleet_may_shove(&mut self, i: usize, ahead: Option<Ahead>) {
        let cars = &self.region.fleet.cars;
        let Some(g) = cars[i].go.as_ref() else { return };
        let shoves = match g.shoves {
            Some(j) => {
                let near = dist(cars[j].pos, cars[i].pos) < 26.0;
                let may = g.pushes > 0.0 || self.fleet_left_there(j);
                (near && !cars[j].hidden && may).then_some(j)
            }
            None => ahead
                .filter(|a| a.asks && !g.hold && g.round.is_none())
                .and_then(|a| a.who)
                .filter(|j| {
                    let after = SHOVE_AFTER[usize::from(cars[*j].wreck)];
                    self.fleet_left_there(*j) && g.blocked > after
                }),
        };
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.shoves = shoves;
        }
    }

    /// Does nobody sit in a vehicle and nobody drive it?
    fn fleet_left_there(&self, j: usize) -> bool {
        self.region.fleet.player.is_none_or(|p| p.0 != j) && !self.fleet_minded(j)
    }

    /// The step of `i` brings it into `j`: `j` gives by as much, along the
    /// shortest way out, when there is room for it. False: it stands fast.
    pub(super) fn fleet_shove(
        &mut self,
        i: usize,
        j: usize,
        d: &VehicleDef,
        to: (P2, f64),
    ) -> bool {
        let goes = self.region.fleet.cars[i].go.as_ref();
        if goes.and_then(|g| g.shoves) != Some(j) {
            return false;
        }
        let Some(od) = self.fleet_def(j).cloned() else {
            return false;
        };
        let (at, yaw) = self.fleet_at(j);
        let body = Self::fleet_body(&od, (at, yaw));
        let Some((n, deep)) = super::overlap(body, Self::fleet_body(d, to)) else {
            return true;
        };
        // Off the road rather than along it: to the side where it is already.
        let f = [-to.1.sin(), -to.1.cos()];
        let r = [-f[1], f[0]];
        let side = (at[0] - to.0[0]) * r[0] + (at[1] - to.0[1]) * r[1];
        let side = if side >= 0.0 { 1.0 } else { -1.0 };
        let q = [
            at[0] + n[0] * (deep + 0.01) + r[0] * side * deep * 0.8,
            at[1] + n[1] * (deep + 0.01) + r[1] * side * deep * 0.8,
        ];
        let feet = self.fleet_feet();
        let close = |p: P2| (p[0] - q[0]).hypot(p[1] - q[1]) < od.len * 0.5 + 0.8;
        let foot =
            feet.is_some_and(close) || (self.fleet_walkers()).any(|p| close(self.region.geo.xz(p)));
        // A wall beside its middle, its nose or its tail.
        let wall = [-0.45, 0.0, 0.45].iter().any(|k| {
            let end = [-yaw.sin() * od.len * k, -yaw.cos() * od.len * k];
            let a = [at[0] + end[0], at[1] + end[1]];
            let b = [
                q[0] + end[0] + n[0] * od.wid * 0.5,
                q[1] + end[1] + n[1] * od.wid * 0.5,
            ];
            self.law_free(a, b) < (b[0] - a[0]).hypot(b[1] - a[1]) - 0.05
        });
        let free = (self.region.fleet.cars.iter().enumerate()).all(|(k, o)| {
            k == j || k == i || o.hidden || dist(o.pos, self.region.fleet.cars[j].pos) > 30.0 || {
                let Some(kd) = self.fleet_def(k) else {
                    return true;
                };
                let other = Self::fleet_body(kd, self.fleet_at(k));
                super::overlap(Self::fleet_body(&od, (q, yaw)), other).is_none()
            }
        });
        if foot || wall || !free {
            return false;
        }
        let geo = self.region.geo.clone();
        let g = geo.point(&self.terrain, q[0], q[1], 1.2);
        let s = self.surface_under(g, 0.3);
        let c = &mut self.region.fleet.cars[j];
        c.pos = s.pos;
        (c.vel, c.w, c.v) = ([0.0; 3], [0.0; 3], 0.0);
        if let Some(g) = c.go.as_mut() {
            // He who drives is beside his line now and comes back to it.
            let by = [q[0] - at[0], q[1] - at[1]];
            g.aside += by[0] * yaw.cos() - by[1] * yaw.sin();
            g.at = (g.at - by[0] * yaw.sin() - by[1] * yaw.cos()).max(0.0);
        }
        true
    }

    /// Who does not let it make this step: one that it does not shove, or that
    /// has no room to give, or another one behind him.
    pub(super) fn fleet_stopped_by(
        &mut self,
        i: usize,
        d: &VehicleDef,
        to: (P2, f64),
    ) -> Option<usize> {
        let who = self.fleet_deeper(i, d, to)?;
        if !self.fleet_shove(i, who, d, to) {
            return Some(who);
        }
        self.fleet_deeper(i, d, to)
    }

    /// Into whose body this step would bring it, or deeper into one that it
    /// stands in already.
    pub(super) fn fleet_deeper(&self, i: usize, d: &VehicleDef, to: (P2, f64)) -> Option<usize> {
        let cars = &self.region.fleet.cars;
        let from = self.fleet_at(i);
        // Two that have stood side by side for long, corner at corner: they may
        // scrape past each other by a palm.
        let jam = cars[i].go.as_ref().map_or(0.0, |g| g.jam);
        let palm = |j: usize| jam > 40.0 && self.fleet_minded(j) && cars[j].v.abs() < 0.1;
        (cars.iter().enumerate()).position(|(j, o)| {
            // Over the ground, not through the air: a road may be steep.
            if j == i || o.hidden || dist(o.pos, cars[i].pos) > 60.0 {
                return false;
            }
            let (Some(od), there) = (self.fleet_def(j), self.fleet_at(j)) else {
                return false;
            };
            if (there.0[0] - to.0[0]).hypot(there.0[1] - to.0[1]) > 14.0 {
                return false;
            }
            let other = Self::fleet_body(od, there);
            let deep = |p| super::overlap(Self::fleet_body(d, p), other).map_or(0.0, |x| x.1);
            let now = deep(to);
            let least = if palm(j) { SCRAPE } else { 0.004 };
            now > least && now > deep(from) + 1e-4
        })
    }

    /// Two nose to nose in one lane: the way past the other one, to the right of
    /// him if nobody is there, else to the left.
    fn fleet_past(&self, i: usize, ring: &[usize]) -> Option<Round> {
        let &[a, b] = ring else { return None };
        let j = if a == i { b } else { a };
        let cars = &self.region.fleet.cars;
        if (a != i && b != i) || dot(cars[i].fwd(), cars[j].fwd()) > -0.5 {
            return None;
        }
        let (d, od) = (self.fleet_def(i)?, self.fleet_def(j)?);
        let g = cars[i].go.as_ref()?;
        let (s, lat, _) = along(g, self.fleet_at(j).0, g.at - 6.0, g.at + 40.0)?;
        let need = (d.wid + od.wid) * 0.5 + CLEAR + 0.2;
        let until = s + (od.len + d.len + wheelbase(d)) * 0.5 + 2.0;
        let side = [lat + need, lat - need]
            .into_iter()
            .find(|x| x.abs() < 5.5 && self.fleet_side_free((i, j), d, *x, until))?;
        Some(Round {
            who: j,
            side,
            until,
        })
    }

    /// On its way round somebody a corner has touched: a little back, and wider.
    fn fleet_wider(&mut self, i: usize) -> bool {
        let g = self.region.fleet.cars[i].go.as_ref();
        let Some((r, jam)) = g.and_then(|g| Some((g.round?, g.jam))) else {
            return false;
        };
        if jam < 1.5 {
            return true;
        }
        let Some(d) = self.fleet_def(i) else {
            return false;
        };
        let more = (self.fleet_behind(i, d, 6.0) - TAIL).min(4.5);
        if more < 1.0 || r.side.abs() > 7.0 {
            return false;
        }
        let side = r.side + 0.7 * r.side.signum();
        self.fleet_back_up(i, more, Some(Round { side, ..r }));
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.jam = 0.0;
        }
        true
    }

    /// From one who waits to him whom he waits for, and on, until it closes: the
    /// chain and where its ring begins. `None`: it is only a queue.
    /// `all`: those too who are about to back up or to turn.
    fn fleet_ring(&self, i: usize, all: bool) -> Option<(Vec<usize>, usize)> {
        let link = |k: usize| {
            let g = self.region.fleet.cars.get(k)?.go.as_ref()?;
            let still = g.back <= 0.0 && g.at >= g.turn;
            (g.jam.max(g.blocked) > 4.0 && !g.hold && (all || still))
                .then_some(g.by)
                .flatten()
        };
        let mut chain = vec![i];
        loop {
            let j = link(*chain.last()?)?;
            if let Some(k) = chain.iter().position(|x| *x == j) {
                return Some((chain, k));
            }
            if chain.len() > 12 {
                return None;
            }
            chain.push(j);
        }
    }

    /// A knot of many at a gate may have nobody with room to back up, and then
    /// the whole district stands behind it for good. Who has waited in the ring
    /// for minutes pushes the one before him aside, side against side, at a
    /// walk: the other one gives as far as there is room (`fleet_shove`).
    pub(super) fn fleet_unties(&mut self, i: usize, dt: f64) {
        let Some(g) = self.region.fleet.cars[i].go.as_ref() else {
            return;
        };
        let (left, by) = (g.pushes, g.by);
        if left > 0.0 {
            if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
                g.pushes = (left - dt).max(0.0);
            }
            return;
        }
        let Some(j) = by.filter(|_| g.jam.max(g.blocked) > KNOT_S) else {
            return;
        };
        let ring = self.fleet_ring(i, true);
        let mine = ring.is_some_and(|(chain, from)| chain[from..].contains(&i));
        if !mine || self.region.fleet.player.is_some_and(|p| p.0 == j) {
            return;
        }
        let (id, other) = (&self.region.fleet.cars[i].id, &self.region.fleet.cars[j].id);
        let data = json!({"car": id, "by": other});
        self.fact("knot_pushed", data);
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            (g.pushes, g.shoves, g.jam, g.blocked) = (PUSH_S, Some(j), 0.0, 0.0);
            g.touch = None;
        }
    }

    /// Those who drive themselves and wait for each other in a ring: the one of
    /// the highest number that has room behind it backs up and lets the others
    /// go. When nobody in the ring has room enough, everybody gives what he has,
    /// those who have queued up behind it too. A queue without a ring just waits.
    pub(super) fn fleet_parts(&mut self, i: usize) {
        if self.fleet_wider(i) {
            return;
        }
        let cars = &self.region.fleet.cars;
        let long = (cars[i].go.as_ref()).is_some_and(|g| g.jam.max(g.blocked) > 40.0);
        let Some((chain, from)) = self.fleet_ring(i, long) else {
            return;
        };
        let room = |k: usize| {
            let d = self.fleet_def(k)?;
            let more = (self.fleet_behind(k, d, 10.5) - TAIL).min(9.0);
            (more > 1.2).then_some(more)
        };
        let ring = &chain[from..];
        let wide = |k: &&usize| room(**k).is_some_and(|m| m > 5.0);
        let mine = match ring.iter().filter(wide).max() {
            Some(k) => *k == i,
            // Nobody has room enough: everybody in turn gives what he has, the
            // ones behind first, until somebody has.
            None => {
                let jam = cars[i].go.as_ref().map_or(0.0, |g| g.jam.max(g.blocked));
                jam > 6.0 + (i % 6) as f64 * 2.5
            }
        };
        let Some(more) = room(i).filter(|_| mine) else {
            return;
        };
        let past = self.fleet_past(i, ring);
        self.fleet_back_up(i, more, past);
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            // Who goes round him at once need not wait for him.
            let gives = if past.is_some() { 1.0 } else { 9.0 };
            (g.gives, g.jam) = (gives + (i % 4) as f64 * 2.0, 0.0);
        }
    }

    /// The player drives across the way of a vehicle that drives itself, at a
    /// gate or where roads meet: metres to where he will cross it, and his
    /// vehicle. He goes first; who is in the middle already drives on.
    fn fleet_crossed(&self, i: usize, d: &VehicleDef) -> Option<(f64, usize)> {
        let (j, _) = self.region.fleet.player?;
        let (c, o) = (&self.region.fleet.cars[i], self.region.fleet.cars.get(j)?);
        let (g, v) = (c.go.as_ref()?, len(o.vel));
        if j == i || o.go.is_some() || !(1.5..9.0).contains(&v) || dist(o.pos, c.pos) > 45.0 {
            return None;
        }
        if self.fleet_hunts(i) {
            return None;
        }
        let od = self.fleet_def(j)?;
        let at = self.fleet_at(j).0;
        let (e, _, z) = self.region.geo.axes(at[0], at[1]);
        let u = [dot(o.vel, e), dot(o.vel, z)];
        let bumper = g.at + (d.len - wheelbase(d)) * 0.5;
        let near = (1..=6)
            .filter_map(|k| {
                let t = f64::from(k) * 0.5;
                let q = [at[0] + u[0] * t, at[1] + u[1] * t];
                let (s, lat, w) = along(g, q, g.at, bumper + 32.0)?;
                // Along the same way he is followed, head-on he is met.
                let cs = (u[0] * w[0] + u[1] * w[1]) / v;
                let across = (-0.85..0.7).contains(&cs);
                (across && lat.abs() < (d.wid + od.wid) * 0.5 + 0.5).then_some(s)
            })
            .min_by(f64::total_cmp)?;
        let gap = near - od.wid * 0.5 - 1.0 - bumper;
        (gap > 0.0).then_some((gap, j))
    }

    /// Nose to nose with the player at the wheel for some seconds: it backs up
    /// to give him room. True when it has begun to.
    pub(super) fn fleet_gives_way(&mut self, i: usize, d: &VehicleDef, ahead: Ahead) -> bool {
        let cars = &self.region.fleet.cars;
        let (c, Some(j)) = (&cars[i], ahead.who) else {
            return false;
        };
        let meets = self.region.fleet.player == Some((j, 0))
            && cars[j].v.abs() < 0.6
            && dot(cars[j].fwd(), c.fwd()) < -0.3;
        if !meets || ahead.gap > 5.0 || c.v > 0.3 || self.fleet_waits(i) < 5.0 {
            return false;
        }
        let more = (self.fleet_behind(i, d, 10.5) - TAIL).min(9.0);
        if more < 3.0 {
            return false;
        }
        self.fleet_back_up(i, more, None);
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.rest = 9.0;
        }
        true
    }

    /// A vehicle as a row of round things, for it may stand askew: their
    /// middles, how many, their radius.
    fn fleet_row(&self, j: usize) -> ([V3; ROW], usize, f64) {
        let o = &self.region.fleet.cars[j];
        let (l, w) = self.fleet_def(j).map_or((4.0, 2.0), |d| (d.len, d.wid));
        let n = ((l / w).ceil() as usize).clamp(2, ROW);
        let (f, mut row) = (o.fwd(), [o.pos; ROW]);
        for (k, p) in row.iter_mut().enumerate().take(n) {
            let t = (k as f64 / (n - 1) as f64 - 0.5) * (l - w);
            *p = mad(o.pos, f, t);
        }
        (row, n, w * 0.5)
    }

    /// Those of the world who are on foot on the roads and still stand.
    fn fleet_walkers(&self) -> impl Iterator<Item = V3> + '_ {
        let r = &self.region;
        let calls = r.calls.list.iter().filter_map(|c| c.man.as_ref());
        let out = r.oust.men.iter().map(|o| &o.man);
        let all = calls.chain(out).chain(r.aid.man.as_ref());
        all.filter(|m| m.act != "down").map(|m| m.pos)
    }

    /// Where the player stands on foot, in the district.
    fn fleet_feet(&self) -> Option<P2> {
        let p = &self.region.person;
        let sits = p.mode != 0 || p.aboard || self.region.fleet.player.is_some();
        let e = p.eyes.filter(|_| !sits)?;
        Some(self.region.geo.xz(e))
    }

    /// Does a vehicle chase the player? Such a one makes no room for anybody
    /// and comes close. A patrol on a call has a siren too, but it does not
    /// look for him, nor does the one that takes him to prison.
    fn fleet_hunts(&self, i: usize) -> bool {
        let c = &self.region.fleet.cars[i];
        let mut squads = self.region.squads.groups.iter();
        c.owner == "raiders"
            || (c.siren
                && self.region.law.status != "transport"
                && !squads.any(|s| s.car == Some(i) && s.what == "patrol"))
    }

    /// Is the player near enough to see how a vehicle drives?
    fn fleet_seen(&self, i: usize) -> bool {
        self.region
            .person
            .eyes
            .is_some_and(|e| dist(e, self.region.fleet.cars[i].pos) < SEEN)
    }

    /// Seconds that a vehicle has waited for what is in its way.
    pub(super) fn fleet_waits(&self, i: usize) -> f64 {
        let c = &self.region.fleet.cars[i];
        c.go.as_ref().map_or(0.0, |g| g.blocked)
    }

    /// The horn, not oftener than every so many seconds.
    pub(super) fn fleet_horn(&mut self, i: usize, every: f64) {
        let t = self.t;
        let c = &mut self.region.fleet.cars[i];
        if c.horn_until + every >= t || c.siren {
            return;
        }
        c.horn_until = t + 0.6;
        let id = c.id.clone();
        self.fact("horn", json!({"vehicle": id}));
    }

    /// Somebody at the wheel comes head-on in the lane of a vehicle that drives
    /// itself: (metres between the two along its line, how fast they close).
    /// Two that drive themselves never meet so: both keep to the right. Who
    /// chases the player, and the raiders, make no room for anybody.
    pub(super) fn fleet_head_on(&self, i: usize, d: &VehicleDef) -> Option<(f64, f64)> {
        let (j, _) = self.region.fleet.player?;
        let (c, o) = (&self.region.fleet.cars[i], self.region.fleet.cars.get(j)?);
        let g = c.go.as_ref()?;
        let toward = -dot(o.vel, c.fwd());
        if j == i || o.go.is_some() || toward < 2.0 || dist(o.pos, c.pos) > HEAD_ON {
            return None;
        }
        if self.fleet_hunts(i) {
            return None;
        }
        let od = self.region.data.vehicles.get(&o.kind)?;
        // The point of the line ahead that is nearest to the other's middle.
        let (s, side, _) = along(g, self.fleet_at(j).0, g.at, g.at + HEAD_ON)?;
        if side.abs() > (d.wid + od.wid) * 0.5 + 0.3 {
            return None;
        }
        let gap = s - g.at - (d.len - wheelbase(d) + od.len) * 0.5;
        Some((gap.max(0.0), c.v.max(0.0) + toward))
    }

    /// Round whom a vehicle goes now: the one it has begun to pass, or the
    /// one who stands in its lane on a road, when one side is free; and the
    /// metres it must back up before that.
    pub(super) fn fleet_round(
        &self,
        i: usize,
        d: &VehicleDef,
        ahead: Option<Ahead>,
    ) -> Option<(Round, f64)> {
        let cars = &self.region.fleet.cars;
        let c = &cars[i];
        let g = c.go.as_ref()?;
        if let Some(r) = g.round {
            let o = &cars[r.who];
            // Just before it begins it looks once more.
            let goes = g.aside.abs() > 0.1 || self.fleet_side_free((i, r.who), d, r.side, r.until);
            let on = goes && g.at < r.until && !o.hidden && o.v.abs() < 1.5;
            return on.then_some((r, 0.0));
        }
        let ahead = ahead?;
        let j = ahead.who?;
        let o = &cars[j];
        if self.fleet_hunts(i) || g.hold || g.at < g.turn || o.v.abs() > 0.3 {
            return None;
        }
        // One whom nobody drives is passed at once; a driver may go on soon.
        let minded = self.fleet_minded(j) && !self.fleet_held(j);
        let wait = match (minded, o.still > 1.5 || o.wreck) {
            (true, _) => 14.0,
            (false, false) => 3.0,
            (false, true) => 0.0,
        };
        if g.blocked < wait || self.region.squads.prey.contains(&j) {
            return None;
        }
        let od = self.region.data.vehicles.get(&o.kind)?;
        let (s, lat, w) = along(g, self.fleet_at(j).0, g.at, g.at + 80.0)?;
        // How long and how wide it stands on the line.
        let yaw = self.fleet_at(j).1;
        let cs = (yaw.sin() * w[0] + yaw.cos() * w[1]).abs().min(1.0);
        let sn = (1.0 - cs * cs).sqrt();
        let half_l = (od.len * cs + od.wid * sn) * 0.5;
        let half_w = (od.len * sn + od.wid * cs) * 0.5;
        let until = s + half_l + (d.len + wheelbase(d)) * 0.5 + 1.5;
        if until + 14.0 > g.s.last().copied().unwrap_or(0.0) {
            return None; // a gate, a dock: there it is a queue
        }
        // Where its line runs on the road, from the middle, + to the right.
        let k = g.s.partition_point(|x| *x < s).min(g.pts.len() - 1);
        let q = g.pts[k];
        let (r, m, _) = self.region.roads.nearest(q[0], q[1])?;
        let road = &self.region.roads.list[r];
        let mid = road.pose(m);
        let off = (q[1] - mid.z) * w[0] - (q[0] - mid.x) * w[1];
        if off.abs() > road.width {
            return None; // a yard
        }
        let need = half_w + d.wid * 0.5 + CLEAR;
        let mut sides = [lat - need, lat + need];
        sides.sort_by(|a, b| a.abs().total_cmp(&b.abs()));
        let side = sides
            .into_iter()
            .filter(|x| (off + x).abs() + d.wid * 0.5 < road.width * 0.5 + 1.2)
            .find(|x| self.fleet_side_free((i, j), d, *x, until))?;
        // The way aside takes room.
        let room = ((side - g.aside).abs() - 0.3) / DRIFT;
        let more = if ahead.gap + 0.4 < room {
            room - ahead.gap + 0.6
        } else {
            0.0
        };
        let round = Round {
            who: j,
            side,
            until,
        };
        (more <= 0.0 || (c.v < 0.4 && self.fleet_behind(i, d, more + TAIL + 0.3) > more + TAIL))
            .then_some((round, more))
    }

    /// Is the line `side` metres beside the way free till a mark of it: nobody
    /// stands there, nobody comes?
    fn fleet_side_free(
        &self,
        (i, but): (usize, usize),
        d: &VehicleDef,
        side: f64,
        until: f64,
    ) -> bool {
        let c = &self.region.fleet.cars[i];
        let Some(g) = c.go.as_ref() else { return false };
        let on = |p: P2, half: f64| {
            let (s, lat, w) = along(g, p, g.at - 40.0, until + 120.0)?;
            ((lat - side).abs() < half + d.wid * 0.5 + 0.4).then_some((s, w))
        };
        for (k, o) in self.region.fleet.cars.iter().enumerate() {
            if k == i || k == but || o.hidden || dist(o.pos, c.pos) > 220.0 {
                continue;
            }
            let Some(od) = self.region.data.vehicles.get(&o.kind) else {
                continue;
            };
            let Some((s, w)) = on(self.fleet_at(k).0, od.wid * 0.5) else {
                continue;
            };
            let v = {
                let (e, _, z) = {
                    let p = self.fleet_at(k).0;
                    self.region.geo.axes(p[0], p[1])
                };
                dot(o.vel, e) * w[0] + dot(o.vel, z) * w[1]
            };
            let there = s > g.at && s < until + 8.0;
            let comes = v < -1.0 && s > g.at && s < until + 110.0;
            let overtakes = v > c.v + 2.0 && s <= g.at && s > g.at - 38.0;
            if there || comes || overtakes {
                return false;
            }
        }
        self.fleet_feet()
            .and_then(|p| on(p, 0.6))
            .is_none_or(|(s, _)| s < g.at || s > until + 4.0)
    }

    /// Metres that are free behind a vehicle, up to `upto`: nobody stands
    /// there, no wall.
    fn fleet_behind(&self, i: usize, d: &VehicleDef, upto: f64) -> f64 {
        let (at, yaw) = self.fleet_at(i);
        let (f, r) = ([-yaw.sin(), -yaw.cos()], [yaw.cos(), -yaw.sin()]);
        let behind = |m: f64| [at[0] - f[0] * m, at[1] - f[1] * m];
        let tail = d.len * 0.5;
        let mut free = self.law_free(behind(tail - 1.0), behind(tail + upto)) - 1.0;
        let mut put = |p: P2, w: f64| {
            let q = [p[0] - at[0], p[1] - at[1]];
            let back = -(q[0] * f[0] + q[1] * f[1]);
            let side = (q[0] * r[0] + q[1] * r[1]).abs();
            if back > 0.0 && side < d.wid * 0.5 + w + 0.3 {
                free = free.min((back - tail - w).max(0.0));
            }
        };
        let cars = &self.region.fleet.cars;
        for (j, o) in cars.iter().enumerate() {
            if j == i || o.hidden || dist(o.pos, cars[i].pos) > d.len + upto + 10.0 {
                continue;
            }
            let (row, n, w) = self.fleet_row(j);
            for p in &row[..n] {
                put(self.region.geo.xz(*p), w);
            }
        }
        if let Some(p) = self.fleet_feet() {
            put(p, 0.5);
        }
        free.min(upto)
    }

    /// First backwards by so many metres, then on along the rest of the line,
    /// round somebody.
    pub(super) fn fleet_back_up(&mut self, i: usize, more: f64, round: Option<Round>) {
        let Some(half) = self.fleet_def(i).map(|d| wheelbase(d) * 0.5) else {
            return;
        };
        let (at, yaw) = self.fleet_at(i);
        let nose = |a: f64| {
            [
                at[0] - yaw.sin() * (half + a),
                at[1] - yaw.cos() * (half + a),
            ]
        };
        let Some(g) = self.region.fleet.cars[i].go.as_mut() else {
            return;
        };
        let k = g.s.partition_point(|s| *s < g.at + 5.0);
        let k = k.min(g.pts.len() - 1);
        let mut pts = vec![nose(-more), nose(0.0)];
        pts.extend_from_slice(&g.pts[k..]);
        let mut v = vec![g.v[k].max(1.0); 2];
        v.extend_from_slice(&g.v[k..]);
        let s = marks(&pts);
        let later = s[2] - g.s[k];
        g.turn = if g.at < g.turn { g.turn + later } else { 0.0 };
        (g.pts, g.s, g.v) = (pts, s, v);
        (g.at, g.aside, g.blocked, g.back) = (0.0, 0.0, 0.0, more);
        g.round = round.map(|r| Round {
            until: r.until + later,
            ..r
        });
    }

    /// A step backwards along its own heading, at a walk, while nobody is
    /// behind it. `false`: it does not go backwards now.
    pub(super) fn fleet_backs(&mut self, i: usize, d: &VehicleDef, near: bool, dt: f64) -> bool {
        let c = &self.region.fleet.cars[i];
        let more = c.go.as_ref().map_or(0.0, |g| g.back);
        if more <= 0.0 || c.wreck {
            return false;
        }
        let shut = self.fleet_behind(i, d, TAIL * 2.0) < TAIL;
        let (at, yaw) = self.fleet_at(i);
        let c = &mut self.region.fleet.cars[i];
        let Some(g) = c.go.as_mut() else { return false };
        g.blocked = if shut { g.blocked + dt } else { 0.0 };
        if g.blocked > 6.0 {
            // Nobody lets it: on along the line from where it stands.
            (g.at, g.back, g.blocked) = (more, 0.0, 0.0);
            return false;
        }
        let want = if shut || g.hold {
            0.0
        } else {
            -(1.6 * more).sqrt().min(BACK_V)
        };
        let step = dt
            * if c.v > 0.0 || shut {
                d.brake * 0.4
            } else {
                1.6
            };
        c.v += (want - c.v).clamp(-step, step);
        let ds = c.v * dt;
        g.back = more + ds;
        if g.back < 0.03 {
            (g.back, c.v) = (0.0, 0.0);
        }
        c.steer -= c.steer * (dt * 6.0).min(1.0);
        c.last_a -= c.last_a * (dt * 5.0).min(1.0);
        c.braking = c.v.abs() < 0.05;
        let mid = [at[0] - yaw.sin() * ds, at[1] - yaw.cos() * ds];
        if ds < 0.0 && self.fleet_deeper(i, d, (mid, yaw)).is_some() {
            // A corner of it would touch somebody: that is all the room.
            let c = &mut self.region.fleet.cars[i];
            c.v = 0.0;
            if let Some(g) = c.go.as_mut() {
                (g.at, g.back, g.blocked) = (more, 0.0, 0.0);
            }
            self.fleet_stand(i, d, (at, yaw, 0.0), 0.0, near, dt);
            return true;
        }
        self.fleet_stand(i, d, (mid, yaw, 0.0), ds, near, dt);
        true
    }

    /// Does a vehicle wait before it turns back, because somebody comes?
    pub(super) fn fleet_lets(&self, i: usize) -> bool {
        let c = &self.region.fleet.cars[i];
        let Some(g) = c.go.as_ref() else { return false };
        if g.at >= g.turn || g.lets > 20.0 {
            return false;
        }
        let cars = self.region.fleet.cars.iter().enumerate();
        cars.filter(|(j, o)| *j != i && !o.hidden && o.v.abs() > 2.0)
            .any(|(_, o)| {
                let far = dist(o.pos, c.pos);
                let to = [0, 1, 2].map(|k| (c.pos[k] - o.pos[k]) / far.max(1e-6));
                let close = dot(o.vel, to);
                far < 14.0 || (close > 2.0 && far / close < 5.0)
            })
    }

    /// It waits where its half circle begins, for one who stands in the way:
    /// every four seconds it looks for another way to turn back.
    pub(super) fn fleet_turn_again(&mut self, i: usize, dt: f64) -> bool {
        let Some(d) = self.fleet_def(i) else {
            return false;
        };
        let long = PI * (wheelbase(d) / LOCK.sin()).max(5.5) + 4.0;
        let Some(g) = self.region.fleet.cars[i].go.as_ref() else {
            return false;
        };
        let (was, now) = (g.blocked, g.blocked + dt);
        if g.at >= g.turn || (was / 4.0).floor() >= (now / 4.0).floor() {
            return false;
        }
        let (from, v) = (g.turn + long, g.v_max);
        let k = g.s.partition_point(|s| *s < from).min(g.pts.len() - 1);
        let rest = g.pts[k..].to_vec();
        self.fleet_go(i, &rest, v);
        if let Some(g) = self.region.fleet.cars[i].go.as_mut() {
            g.blocked = now;
        }
        true
    }

    /// May the nose of a vehicle go along these points: does nobody stand
    /// there?
    fn fleet_nose_free(&self, i: usize, d: &VehicleDef, line: &[P2]) -> bool {
        let own = ((d.len - wheelbase(d)) * 0.5).hypot(d.wid * 0.5) + 0.2;
        let clear = |p: P2, r: f64| line.windows(2).all(|w| off(p, w[0], w[1]) > own + r);
        let cars = &self.region.fleet.cars;
        for (j, o) in cars.iter().enumerate() {
            if j == i || o.hidden || len(o.vel) > 1.0 || dist(o.pos, cars[i].pos) > 60.0 {
                continue;
            }
            let (row, n, r) = self.fleet_row(j);
            if row[..n].iter().any(|p| !clear(self.region.geo.xz(*p), r)) {
                return false;
            }
        }
        self.fleet_feet().is_none_or(|p| clear(p, 0.5))
    }

    /// The way of a vehicle goes back past it: it slows down, takes to the
    /// shoulder and comes round in a half circle as wide as its wheels need;
    /// when somebody stands there, to the other side, or it backs up first.
    /// `None` when the way goes on ahead. Who has a siren turns at once.
    pub(super) fn fleet_turn(&self, i: usize, pts: &[P2]) -> Option<Turn> {
        let c = &self.region.fleet.cars[i];
        let d = self.fleet_def(i)?;
        let (at, yaw) = self.fleet_at(i);
        let (f, r) = ([-yaw.sin(), -yaw.cos()], [yaw.cos(), -yaw.sin()]);
        let half = wheelbase(d) * 0.5;
        let nose = [at[0] + f[0] * half, at[1] + f[1] * half];
        let gap = |p: &P2| (p[0] - nose[0]).hypot(p[1] - nose[1]);
        let to = pts.iter().find(|p| gap(p) > 16.0).or(pts.last())?;
        let l = gap(to);
        let on = |p: &P2, w: P2| (p[0] - nose[0]) * w[0] + (p[1] - nose[1]) * w[1];
        if l < 8.0 || on(to, f) / l > -0.35 {
            return None;
        }
        let side = if on(to, r) >= 0.0 { 1.0 } else { -1.0 };
        let radius = (wheelbase(d) / LOCK.sin()).max(5.5);
        let calm = !c.siren && c.owner != "raiders";
        let brake = (d.brake * 0.4).min(3.0);
        let v = c.v.max(0.0);
        // Metres to slow down in, to the shoulder and on to the half circle;
        // short: at once, on the spot where it stands.
        let short = (0.0, 0.0, 2.0);
        let lead = if calm {
            let slow = ((v * v - 16.0) / (2.0 * brake)).max(0.0) + 1.0;
            (slow, 2.4, 9.0)
        } else {
            short
        };
        // Backwards by `back` metres, then a half circle to one side.
        let round = |(back, side, (slow, out, run)): (f64, f64, (f64, f64, f64))| {
            // So far ahead, so far away from the side it turns to.
            let p = |a: f64, b: f64| {
                [
                    nose[0] + f[0] * (a - back) - r[0] * side * b,
                    nose[1] + f[1] * (a - back) - r[1] * side * b,
                ]
            };
            let mut line: Vec<P2> = (1..)
                .map(|k| f64::from(k) * 6.0)
                .take_while(|a| *a < slow - 2.0)
                .map(|a| p(a, 0.0))
                .collect();
            line.extend((0..=4).map(|k| {
                let t = f64::from(k) * 0.25;
                p(slow + run * t, out * t * t * (3.0 - 2.0 * t))
            }));
            line.extend((1..=8).map(|k| {
                let (sn, cs) = (f64::from(k) * 22.5).to_radians().sin_cos();
                p(slow + run + radius * sn, out - radius * (1.0 - cs))
            }));
            line
        };
        let mut way = (0.0, side, lead);
        if self.fleet_seen(i) && !self.fleet_nose_free(i, d, &round(way)) {
            let room = if v < 1.0 {
                self.fleet_behind(i, d, 17.0) - TAIL
            } else {
                0.0
            };
            let mut ways = [0.0, 3.0, 6.0, 9.0, 12.0, 15.0]
                .into_iter()
                .filter(|b| *b == 0.0 || *b < room)
                .flat_map(|b| {
                    [(lead, side), (lead, -side), (short, side), (short, -side)]
                        .map(|w| (b, w.1, w.0))
                })
                .filter(|w| w.2 == lead || v < 4.0);
            if let Some(w) = ways.find(|w| self.fleet_nose_free(i, d, &round(*w))) {
                way = w;
            }
        }
        let mut line = round(way);
        let (back, _, (slow, _, run)) = way;
        // On along the way from the first of its points that is ahead now.
        let end = line[line.len() - 1];
        let ahead = |q: &P2| -((q[0] - end[0]) * f[0] + (q[1] - end[1]) * f[1]);
        let from = pts.iter().position(|q| ahead(q) > 6.0);
        line.extend_from_slice(&pts[from.unwrap_or(pts.len() - 1)..]);
        Some(Turn {
            line,
            at: slow + run * 0.6,
            back,
        })
    }
}
