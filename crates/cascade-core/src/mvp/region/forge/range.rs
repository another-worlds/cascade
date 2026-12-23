//! The shooting range of the works: targets at 8, 16 and 28 metres in the
//! hall, at 50, 100 and 150 on the open ground behind it. A target is paper:
//! a bolt marks it and flies on into the bullet wall. The series on a target
//! says how a weapon and the hands do; the widest pair of its holes is the
//! group.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, dist, mad, norm, sub};
use super::super::local3;
use super::super::person::in_box;
use super::Range;
use super::data::TargetDef;
use serde_json::{Value, json};

/// A series is over after so many seconds without a shot.
const REST_S: f64 = 40.0;
/// Shots of one series: of a weapon that fires one by one, of a burst.
const SERIES: usize = 12;
const BURST: usize = 36;

/// Where people shoot from: the zone itself, or its `stand` at one end.
fn range_from(z: &Value, p: V3) -> bool {
    if z["stand"].is_object() {
        in_box(&z["stand"], p)
    } else {
        in_box(z, p)
    }
}

/// Is the ray a → b (its end) held by the zone: a bullet wall, the ground
/// behind the last target.
fn range_keeps(z: &Value, b: V3) -> bool {
    in_box(z, b)
}

fn is_range(z: &Value) -> bool {
    z["kind"].as_str() == Some("range")
}

impl World {
    /// `forge_target {}`: clean targets, from the counter of the hall or the
    /// bench of the open range.
    pub(super) fn a_forge_target(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let d = self.fdata();
        let near = [&d.range, &d.lane]
            .into_iter()
            .filter_map(|id| self.spot(&d.place, id))
            .map(|(_, at)| dist(at, p))
            .fold(f64::MAX, f64::min);
        if near > d.reach + 0.6 {
            return Err("подойдите к стойке".into());
        }
        self.region.forge.range = Range::default();
        self.region.forge.faces.clear();
        self.fact("range_clean", json!({}));
        Ok(json!({}))
    }

    /// A shot that leaves and ends inside a shooting range troubles nobody:
    /// no alarm, no crime.
    pub(crate) fn forge_at_range(&self, from: V3, to: V3) -> bool {
        let Some(pl) = self.places.get(&self.region.forge.data.place) else {
            return false;
        };
        if dist(pl.frame.origin, from) > pl.radius + 60.0 {
            return false;
        }
        let (a, b) = (pl.frame.to_local(from), pl.frame.to_local(to));
        // The bullet wall is the zone's edge: a point behind its face is in.
        let b = mad(b, norm(sub(a, b)), 0.6);
        pl.zones
            .iter()
            .any(|z| is_range(z) && range_from(z, a) && range_keeps(z, b))
    }

    /// The player's shots from a stand of the range meet its targets.
    pub(super) fn forge_shots(&mut self) {
        let from = std::mem::replace(&mut self.region.forge.seen, self.facts.len());
        let shots: Vec<Value> = self.facts[from.min(self.facts.len())..]
            .iter()
            .filter(|f| f.kind == "shot" && f.data["by"].as_str() == Some("player"))
            .map(|f| f.data.clone())
            .collect();
        if shots.is_empty() {
            return;
        }
        let d = self.fdata();
        let Some(pl) = self.places.get(&d.place) else {
            return;
        };
        let frame = pl.frame.clone();
        let zones: Vec<Value> = pl.zones.iter().filter(|z| is_range(z)).cloned().collect();
        for s in shots {
            let (Some(o), Some(to)) = (local3(&s["from"]), local3(&s["to"])) else {
                continue;
            };
            let a = frame.to_local(o);
            if !zones.iter().any(|z| range_from(z, a)) {
                continue;
            }
            let ends: Vec<V3> = match s["ends"].as_array() {
                Some(v) => v.iter().filter_map(local3).collect(),
                None => vec![to],
            };
            let aim = local3(&s["aim"]).map_or_else(
                || norm(sub(frame.to_local(to), a)),
                |v| frame.dir_to_local(v),
            );
            let kind = s["weapon"].as_str().unwrap_or("carbine").to_string();
            let ends: Vec<V3> = ends.into_iter().map(|e| frame.to_local(e)).collect();
            self.range_shot(&d.targets, &kind, a, aim, &ends);
        }
    }

    /// One shot from a stand: the target nearest to the line of the aim is
    /// the one it was meant for.
    fn range_shot(&mut self, targets: &[TargetDef], kind: &str, a: V3, aim: V3, ends: &[V3]) {
        // How far along a direction the plane of a target is.
        let plane = |t: &TargetDef, d: V3| {
            (d[0] * t.nx < -0.05)
                .then(|| (t.c[0] - a[0]) / d[0])
                .filter(|m| *m > 1.0)
        };
        let off = |t: &TargetDef, d: V3, m: f64| {
            let p = mad(a, d, m);
            (p[1] - t.c[1], p[2] - t.c[2])
        };
        let aimed = targets
            .iter()
            .filter_map(|t| {
                let m = plane(t, aim)?;
                let (y, z) = off(t, aim, m);
                Some(((y.hypot(z) - t.r).max(0.0) / m, t))
            })
            .min_by(|p, q| p.0.total_cmp(&q.0));
        let Some((_, t)) = aimed.filter(|x| x.0 < 0.5) else {
            return;
        };
        let gun = self.forge_gun(kind);
        let most = ends.len() * if gun.auto { BURST } else { SERIES };
        {
            let now = self.t;
            let f = &mut self.region.forge;
            let r = &f.range;
            if r.target != t.id
                || r.weapon != gun.thing
                || now - r.last_t > REST_S
                || r.fired + ends.len() > most
            {
                let fresh = Range {
                    target: t.id.clone(),
                    weapon: gun.thing.clone(),
                    ..Range::default()
                };
                let was = std::mem::replace(&mut f.range, fresh);
                if !was.target.is_empty() {
                    f.faces.insert(was.target.clone(), was);
                }
                f.faces.remove(&t.id);
            }
            f.range.fired += ends.len();
            f.range.last_t = now;
        }
        for b in ends {
            let d = norm(sub(*b, a));
            let Some(m) = plane(t, d) else {
                self.fact("range_miss", json!({"target": t.id, "short": false}));
                continue;
            };
            if m > gun.range {
                self.fact(
                    "range_miss",
                    json!({"target": t.id, "short": true, "range": gun.range, "m": m.min(999.0)}),
                );
                continue;
            }
            let (y, z) = off(t, d, m);
            let away = y.hypot(z);
            // Something stopped it before the target, or it went past.
            if away > t.r || m > dist(a, *b) + 0.7 {
                self.fact(
                    "range_miss",
                    json!({"target": t.id, "short": false, "y": y, "z": z}),
                );
                continue;
            }
            let ring = (10.0 - (away / t.r * 10.0).floor()).max(1.0) as i64;
            let hit = json!({"target": t.id, "y": y, "z": z, "r": away, "ring": ring, "t": self.t});
            let r = &mut self.region.forge.range;
            r.shots.push(hit.clone());
            r.hits += 1;
            r.group_cm = widest(&r.shots);
            self.fact("range_hit", hit);
        }
        let r = &self.region.forge.range;
        let (hits, group) = (r.hits, r.group_cm);
        if hits >= t.need && !gun.thing.is_empty() {
            self.forge_tested(
                &gun.thing,
                json!({"group_cm": group, "hits": hits, "target": t.id}),
            );
        }
    }
}

/// The widest pair of a series, centimetres.
fn widest(shots: &[Value]) -> f64 {
    let at = |s: &Value, k: &str| s[k].as_f64().unwrap_or(0.0);
    let p: Vec<(f64, f64)> = shots.iter().map(|s| (at(s, "y"), at(s, "z"))).collect();
    let mut wide: f64 = 0.0;
    for (i, a) in p.iter().enumerate() {
        for b in &p[i + 1..] {
            wide = wide.max((a.0 - b.0).hypot(a.1 - b.1));
        }
    }
    (wide * 1000.0).round() / 10.0
}
