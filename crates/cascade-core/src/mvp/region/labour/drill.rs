//! The hand drill at a face of ore.
//!
//! A face (a spot `face`) shows six lumps that stick out of the rock. Each
//! has its own hardness, its own purity and one crack, all from the world's
//! seed. The bit's load follows the ship's laser (`economy::laser_tick`):
//! `push · pressure · (1 − hardness) − cool + jerks`. In the green the crack
//! grows, above it the crack grows faster and the ore spoils, at the burst
//! the lump shatters into a shard. In the crack the rock is softer and gives
//! sooner; the layers of a lump differ, so the needle never stands still.
//! What breaks off is a real thing that falls to the ground, or into a box
//! that stands under it. What was drilled stays drilled when the hand leaves.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::super::math::{V3, add, cross, dist, mad, norm};
use super::super::super::noise::{hash3, unit};
use super::super::local3;
use super::super::person::TLoc;
use super::{DrillDef, OreDef};
use serde_json::{Value, json};
use std::f64::consts::PI;

/// Lumps in a face: three columns, two rows.
pub const LUMPS: usize = 6;
/// The trigger is let go when the page says nothing for this long, s.
pub const DEAD_S: f64 = 0.35;

/// A lump of ore in a face: what one chunk comes out of.
#[derive(Clone, Debug, PartialEq)]
pub struct Lump {
    /// Its centre from the face's centre: metres to the right (as one who
    /// looks at the face sees it) and up.
    pub u: f64,
    pub v: f64,
    pub r: f64,
    /// Harder or softer than its ore.
    pub res: f64,
    /// The crack: its angle from the right, and how far it passes from the centre.
    pub seam_a: f64,
    pub seam_o: f64,
    pub grams: i64,
    /// Purity, 0…1000, that a careful hand keeps.
    pub quality: i64,
    /// Where the layers of the depth begin.
    pub phase: f64,
}

/// What has been done to a face.
#[derive(Clone, Debug, Default)]
pub struct Vein {
    pub turn: [u32; LUMPS],
    pub gone: [Option<f64>; LUMPS],
    /// Green seconds a lump has had, and the quality it has lost and won.
    pub prog: [f64; LUMPS],
    pub lost: [f64; LUMPS],
    pub even: [f64; LUMPS],
    /// Changes whenever the lumps do: the page asks for them again.
    pub rev: u32,
}

/// The drill in the hands.
#[derive(Clone, Debug, Default)]
pub struct Drill {
    pub place: String,
    pub spot: String,
    pub good: String,
    pub u: f64,
    pub v: f64,
    pub lump: Option<usize>,
    pub power: f64,
    pub on: bool,
    pub seen: f64,
    pub energy: f64,
    pub osc: f64,
    pub res: f64,
    pub seam: f64,
    /// Whose hole it is and where: for the thing that breaks off.
    at: V3,
    out: V3,
    pub events: Vec<Value>,
    pub count: u64,
}

/// A lump from the seed alone: the same face always shows the same rock.
pub fn lump(
    seed: u64,
    key: &str,
    i: usize,
    turn: u32,
    size: [f64; 2],
    d: &DrillDef,
    rich: bool,
) -> Lump {
    let mut k = seed ^ 0x5EED_0D81;
    for b in key.bytes() {
        k = hash3(k, i64::from(b), 7, 3);
    }
    let h = hash3(k, i as i64, i64::from(turn), 11);
    let r = |s: u64| unit(h, s);
    let (cw, ch) = (size[0] / 3.0, size[1] / 2.0);
    let (c, row) = ((i % 3) as f64, (i / 3) as f64);
    let quality = 470 + (r(8) * 330.0) as i64 + if rich { 130 } else { 0 };
    Lump {
        u: (c + 0.5) * cw - size[0] * 0.5 + (r(1) - 0.5) * cw * 0.34,
        v: (row + 0.5) * ch - size[1] * 0.5 + (r(2) - 0.5) * ch * 0.26,
        r: 0.2 + 0.05 * r(3),
        res: (r(4) - 0.5) * 2.0 * d.own,
        seam_a: PI * (0.12 + 0.76 * r(5)),
        seam_o: (r(6) - 0.5) * 0.12,
        grams: 8_300 + (r(7) * 15.0) as i64 * 100,
        quality,
        phase: r(9) * 6.0,
    }
}

/// How hard the rock is at a point of a lump, `k` (0…1) deep: (hardness,
/// how well the bit sits in the crack 0…1).
pub fn hardness(d: &DrillDef, o: &OreDef, l: &Lump, u: f64, v: f64, k: f64) -> (f64, f64) {
    let (s, c) = l.seam_a.sin_cos();
    let off = -(u - l.u) * s + (v - l.v) * c - l.seam_o;
    let seam = (-(off / d.seam_w).powi(2)).exp();
    let layer =
        d.layer * ((l.phase + k * 9.0).sin() + 0.6 * (l.phase * 1.7 + k * 17.0).sin()) / 1.3;
    let res = o.res + l.res + layer - d.seam_soft * seam;
    (res.clamp(d.res_min, d.res_max), seam)
}

/// What a moment of drilling does to a lump.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Bite {
    pub energy: f64,
    pub prog: f64,
    pub lost: f64,
    pub even: f64,
}

/// One small step `h` of the bit in a lump: the load, the crack, the ore.
#[allow(clippy::too_many_arguments)]
pub fn bite(
    d: &DrillDef,
    o: &OreDef,
    res: f64,
    seam: f64,
    power: f64,
    osc: f64,
    b: Bite,
    h: f64,
) -> Bite {
    let [lo, hi] = o.green;
    let de = d.push * power * (1.0 - res) - d.cool + d.jerk * o.jerk * (PI * osc).sin();
    let energy = (b.energy + de * h).max(0.0);
    let rate = 1.0 + d.seam_rate * seam;
    let mut n = Bite { energy, ..b };
    if energy > hi {
        n.prog += h * rate * d.hot_rate;
        n.lost += h * d.hot_loss;
    } else if energy >= lo {
        n.prog += h * rate;
        // The middle third of the green keeps the crystal of the ore whole.
        let mid = ((energy - lo) / (hi - lo) - 0.5).abs();
        if mid < 0.22 {
            n.even += h * d.even_gain;
        }
    }
    n
}

impl World {
    /// A face within reach of the drill: (its data, its key, centre, right, up, out).
    fn face(&self, place: &str, spot: &str) -> Res<(Value, String, [V3; 4])> {
        let pl = self.places.get(place).ok_or("нет такого места")?;
        let (s, at) = self.spot(place, spot).ok_or("нет такой жилы")?;
        if s["kind"].as_str() != Some("face") {
            return Err("это не жила".into());
        }
        let n = local3(&s["normal"]).unwrap_or([0.0, 0.0, 1.0]);
        let right = norm(cross([0.0, 1.0, 0.0], n));
        Ok((
            s,
            format!("{place}/{spot}"),
            [
                at,
                pl.frame.dir_to_system(right),
                pl.frame.y,
                pl.frame.dir_to_system(n),
            ],
        ))
    }

    /// The six lumps of a face as they are now.
    fn lumps(&self, key: &str, s: &Value) -> Vec<Lump> {
        let l = &self.region.labour;
        let size = [
            s["size"][0].as_f64().unwrap_or(2.4),
            s["size"][1].as_f64().unwrap_or(1.8),
        ];
        let rich = s["rich"].as_bool().unwrap_or(false);
        let turn = l.veins.get(key).map_or([0; LUMPS], |v| v.turn);
        (0..LUMPS)
            .map(|i| lump(l.seed, key, i, turn[i], size, &l.data.drill, rich))
            .collect()
    }

    /// `labour_look {place, spot}`: the lumps of a face for the page.
    pub(super) fn a_labour_look(&mut self, a: &Value) -> Res<Value> {
        let (place, spot) = (
            a["place"].as_str().ok_or("нет place")?,
            a["spot"].as_str().ok_or("нет spot")?,
        );
        let (s, key, _) = self.face(place, spot)?;
        let v = self
            .region
            .labour
            .veins
            .get(&key)
            .cloned()
            .unwrap_or_default();
        let hold = self
            .region
            .labour
            .data
            .ores
            .get(s["good"].as_str().unwrap_or(""))
            .map_or(1.0, |o| o.hold.max(0.1));
        let list: Vec<Value> = self
            .lumps(&key, &s)
            .iter()
            .enumerate()
            .map(|(i, l)| {
                json!({"u": l.u, "v": l.v, "r": l.r, "res": l.res, "a": l.seam_a, "o": l.seam_o,
                    "g": l.grams, "q": l.quality, "phase": l.phase,
                    "gone": v.gone[i].is_some(), "k": (v.prog[i] / hold).min(1.0)})
            })
            .collect();
        Ok(json!({"place": place, "spot": spot, "rev": v.rev, "lumps": list}))
    }

    /// `labour_drill {place, spot, u, v, power, on}`: the page reports the
    /// bit about fifteen times a second; the core drills in its own tick.
    /// Answers what the drill's gauge shows, and what broke off.
    pub(super) fn a_labour_drill(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let place = a["place"].as_str().ok_or("нет place")?.to_string();
        let spot = a["spot"].as_str().ok_or("нет spot")?.to_string();
        if self.thing_in_hand().is_none_or(|t| t.kind != "drill") {
            return Err("возьмите бур в руки".into());
        }
        let (s, key, [at, right, up, out]) = self.face(&place, &spot)?;
        let num = |k: &str| a[k].as_f64().unwrap_or(0.0);
        let (u, v) = (num("u"), num("v"));
        let hit = mad(mad(at, right, u), up, v);
        let d = dist(hit, p);
        let def = self.region.labour.data.drill.clone();
        if d > def.reach + 0.1 {
            return Err(format!("далеко: {d:.1} м, нужно {} м", def.reach));
        }
        let good = s["good"].as_str().unwrap_or("").to_string();
        let ore = self
            .region
            .labour
            .data
            .ores
            .get(&good)
            .cloned()
            .ok_or("это не добыть буром")?;
        let list = self.lumps(&key, &s);
        let vein = self.region.labour.veins.entry(key).or_default();
        let near = list
            .iter()
            .enumerate()
            .filter(|(i, _)| vein.gone[*i].is_none())
            .map(|(i, l)| ((l.u - u).hypot(l.v - v) / (l.r * 1.12), i))
            .filter(|x| x.0 <= 1.0)
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|x| x.1);
        let (mut res, mut seam, mut k) = (0.62, 0.0, 0.0);
        if let Some(i) = near {
            k = (vein.prog[i] / ore.hold).min(1.0);
            (res, seam) = hardness(&def, &ore, &list[i], u, v, k);
        }
        let t = self.t;
        let dr = &mut self.region.labour.drill;
        if dr.lump != near || dr.spot != spot || dr.place != place {
            dr.energy *= 0.5;
        }
        dr.place = place;
        dr.spot = spot;
        dr.good = good;
        dr.u = u;
        dr.v = v;
        dr.lump = near;
        dr.power = num("power").clamp(0.0, 1.0);
        dr.on = a["on"].as_bool().unwrap_or(false);
        dr.seen = t;
        dr.at = hit;
        dr.out = out;
        let events = std::mem::take(&mut dr.events);
        Ok(
            json!({"energy": dr.energy, "green": ore.green, "burst": ore.burst, "k": k,
            "res": res, "seam": seam, "lump": near, "count": dr.count, "events": events}),
        )
    }

    /// The bit works while the trigger is held.
    pub(super) fn drill_tick(&mut self, dt: f64) {
        let t = self.t;
        self.veins_tick();
        let mut d = std::mem::take(&mut self.region.labour.drill);
        let on = d.on && t - d.seen < DEAD_S;
        let def = &self.region.labour.data.drill;
        if !on || d.power <= 0.0 {
            d.on = on;
            d.energy = (d.energy - def.cool * 1.6 * dt).max(0.0);
            self.region.labour.drill = d;
            return;
        }
        let Some(i) = d.lump else {
            // Bare rock: the bit grinds and wins nothing.
            let to = 30.0 * d.power;
            d.energy += (to - d.energy) * (dt * 2.0).min(1.0);
            d.osc += dt;
            self.region.labour.drill = d;
            return;
        };
        let def = def.clone();
        let Some(ore) = self.region.labour.data.ores.get(&d.good).cloned() else {
            self.region.labour.drill = d;
            return;
        };
        let Ok((s, key, _)) = self.face(&d.place, &d.spot) else {
            self.region.labour.drill = d;
            return;
        };
        let l = self.lumps(&key, &s)[i].clone();
        let v = self.region.labour.veins.entry(key.clone()).or_default();
        if v.gone[i].is_some() {
            self.region.labour.drill = d;
            return;
        }
        let mut b = Bite {
            energy: d.energy,
            prog: v.prog[i],
            lost: v.lost[i],
            even: v.even[i],
        };
        let n = (dt / 0.02).ceil().max(1.0);
        let h = dt / n;
        let mut end = 0;
        for _ in 0..n as usize {
            d.osc += h;
            let (res, seam) = hardness(&def, &ore, &l, d.u, d.v, (b.prog / ore.hold).min(1.0));
            d.res = res;
            d.seam = seam;
            b = bite(&def, &ore, res, seam, d.power, d.osc, b, h);
            if b.energy >= ore.burst {
                end = 1;
                break;
            }
            if b.prog >= ore.hold {
                end = 2;
                break;
            }
        }
        d.energy = b.energy;
        v.prog[i] = b.prog;
        v.lost[i] = b.lost;
        v.even[i] = b.even;
        if end > 0 {
            v.gone[i] = Some(t);
            v.rev += 1;
            d.energy = if end == 1 { 10.0 } else { d.energy * 0.45 };
            d.lump = None;
            let q = quality(&def, &l, &b, end == 2);
            self.drill_break(&mut d, &ore, &l, i, end == 2, q, s["rich"] == json!(true));
        }
        self.region.labour.drill = d;
    }

    /// A lump comes off: a chunk (or a shard) falls to the ground or into a
    /// box that stands under it; the rest is dust. Its grams are the lump's.
    #[allow(clippy::too_many_arguments)]
    fn drill_break(
        &mut self,
        d: &mut Drill,
        ore: &OreDef,
        l: &Lump,
        i: usize,
        whole: bool,
        q: i64,
        rich: bool,
    ) {
        let crystal = ore.thing == "crystal";
        let all = if crystal { 2_000 } else { l.grams };
        let g = if whole { all } else { all / 2 };
        let vein = format!("{}/{}", d.place, d.spot);
        // The lower row falls close, the upper row a step farther.
        let away = if i >= 3 { 0.72 } else { 0.46 };
        let side = 0.12 * ((d.count % 3) as f64 - 1.0);
        let up = self
            .places
            .get(&d.place)
            .map_or([0.0, 1.0, 0.0], |p| p.frame.y);
        let right = norm(cross(up, d.out));
        let aim = add(mad(d.at, d.out, away), mad([0.0; 3], right, side));
        let s = self.surface_under(aim, 0.05);
        let boxed = self
            .region
            .person
            .things
            .iter()
            .filter(|t| t.kind == "handbox")
            .filter_map(|t| match &t.loc {
                TLoc::World { pos, .. } if dist(*pos, s.pos) < 0.95 => Some(t.id.clone()),
                _ => None,
            })
            .find(|id| self.box_room(id, &ore.thing));
        let loc = match &boxed {
            Some(id) => TLoc::Box { id: id.clone() },
            None => TLoc::World {
                pos: s.pos,
                yaw: d.osc * 1.7,
            },
        };
        let shard = if whole { "" } else { " (осколок)" };
        let mut extra = json!({"g": g, "good": d.good, "quality": q,
            "module": {"vein": vein, "by": "player", "whole": whole, "rich": rich}});
        if !whole || crystal {
            extra["name"] = json!(format!(
                "{}{shard}",
                if crystal {
                    ore.name.clone()
                } else {
                    format!("Кусок руды: {}", self.good_short(&d.good))
                }
            ));
        }
        let id = self.thing_make(&ore.thing, extra, loc);
        self.fact(
            "mined",
            json!({"place": d.place, "spot": d.spot, "good": d.good, "from": "жила",
                "grams": g, "dust": all - g, "quality": q, "whole": whole, "thing": id}),
        );
        d.count += 1;
        d.events.push(
            json!({"n": d.count, "what": if whole { "chunk" } else { "shard" },
            "thing": id, "good": d.good, "g": g, "q": q, "lump": i, "u": l.u, "v": l.v,
            "to": s.pos, "box": boxed}),
        );
    }

    /// New rock behind the taken lumps, when nobody stands before the face.
    fn veins_tick(&mut self) {
        let l = &self.region.labour;
        let (wait, far) = (l.data.drill.regrow_s, l.data.drill.regrow_far);
        let t = self.t;
        let old: Vec<String> = l
            .veins
            .iter()
            .filter(|(_, v)| v.gone.iter().flatten().any(|g| t - g > wait))
            .map(|(k, _)| k.clone())
            .collect();
        for k in old {
            let near = k
                .split_once('/')
                .and_then(|(p, s)| self.spot(p, s))
                .is_some_and(|s| self.person_at().is_some_and(|e| dist(e, s.1) < far));
            if near {
                continue;
            }
            if let Some(v) = self.region.labour.veins.get_mut(&k) {
                for i in 0..LUMPS {
                    if v.gone[i].is_some_and(|g| t - g > wait) {
                        v.gone[i] = None;
                        v.turn[i] += 1;
                        v.prog[i] = 0.0;
                        v.lost[i] = 0.0;
                        v.even[i] = 0.0;
                    }
                }
                v.rev += 1;
            }
        }
    }
}

/// The quality of what came off: the rock's own, less what the heat took,
/// more for an even hand. A shattered lump is worth little.
pub fn quality(d: &DrillDef, l: &Lump, b: &Bite, whole: bool) -> i64 {
    let q = l.quality as f64 - b.lost + b.even.min(d.even_max);
    if whole {
        q.clamp(60.0, 1_000.0).round() as i64
    } else {
        (q * 0.4).clamp(20.0, 200.0).round() as i64
    }
}

#[cfg(test)]
mod tests {
    use super::super::LabourData;
    use super::*;

    /// A hand on the wheel: sees the needle `lag` seconds late, turns the
    /// pressure by its error. Answers (seconds, quality, whole).
    fn hand(
        good: &str,
        seed: u64,
        goal: f64,
        lag: f64,
        in_seam: bool,
        hot: bool,
    ) -> (f64, i64, bool) {
        let data = LabourData::load();
        let (d, o) = (&data.drill, &data.ores[good]);
        let l = lump(
            seed,
            "camp/face_5",
            (seed % 6) as usize,
            0,
            [2.4, 1.8],
            d,
            false,
        );
        let (s, c) = l.seam_a.sin_cos();
        // In the crack, or a hand's width beside it.
        let off = if in_seam { 0.0 } else { 0.13 };
        let (u, v) = (l.u - s * (l.seam_o + off), l.v + c * (l.seam_o + off));
        let (mut b, mut power, mut t, mut osc) = (Bite::default(), 1.0, 0.0, seed as f64 * 0.37);
        let mut past = vec![0.0; (lag / 0.02) as usize + 1];
        let want = o.green[0] + (o.green[1] - o.green[0]) * goal;
        while t < 60.0 {
            let (res, seam) = hardness(d, o, &l, u, v, (b.prog / o.hold).min(1.0));
            b = bite(d, o, res, seam, power, osc, b, 0.02);
            t += 0.02;
            osc += 0.02;
            past.push(b.energy);
            let see = past[past.len() - 1 - (lag / 0.02) as usize];
            let rise = see - past[past.len().saturating_sub(2 + (lag / 0.02) as usize)];
            if !hot {
                let k = 0.5 + (want - see) * 0.05 - rise * 0.6;
                // The wheel moves by its steps, not at once.
                let to = (k.clamp(0.0, 1.0) * 20.0).round() / 20.0;
                power += (to - power).clamp(-0.05, 0.05);
            }
            if b.energy >= o.burst {
                return (t, quality(d, &l, &b, false), false);
            }
            if b.prog >= o.hold {
                return (t, quality(d, &l, &b, true), true);
            }
        }
        (t, 0, false)
    }

    #[test]
    fn a_careful_hand_takes_a_chunk_in_ten_to_sixteen_seconds() {
        for good in ["ice", "ore_fe", "ore_ti", "ore_cu", "ore_li", "crystal"] {
            let (mut sum, mut qs, mut whole) = (0.0, 0, 0);
            let n = 60;
            for seed in 0..n {
                let (t, q, w) = hand(good, seed, 0.5, 0.3, false, false);
                sum += t;
                qs += q;
                whole += i64::from(w);
                assert!((0..=1_000).contains(&q));
            }
            let mean = sum / n as f64;
            println!(
                "{good}: {mean:.1} s, quality {}, whole {whole}/{n}",
                qs / n as i64
            );
            assert!((9.0..=16.5).contains(&mean), "{good}: {mean}");
            assert!(whole * 100 >= n as i64 * 85, "{good}: whole {whole} of {n}");
        }
    }

    #[test]
    fn a_careless_hand_is_worse_and_the_crack_is_quicker() {
        for good in ["ore_fe", "ore_ti", "ore_cu", "ore_li", "crystal"] {
            let run = |goal: f64, seam: bool, hot: bool| {
                let (mut t, mut q) = (0.0, 0);
                for seed in 0..40 {
                    let r = hand(good, seed, goal, 0.3, seam, hot);
                    t += r.0;
                    q += r.1;
                }
                (t / 40.0, q / 40)
            };
            let careful = run(0.5, false, false);
            let full = run(0.5, false, true);
            let seam = run(0.5, true, false);
            println!("{good}: careful {careful:?}, full push {full:?}, in the crack {seam:?}");
            assert!(
                full.1 + 150 < careful.1,
                "{good}: {full:?} against {careful:?}"
            );
            assert!(
                seam.0 < careful.0 - 0.8,
                "{good}: {seam:?} against {careful:?}"
            );
        }
    }
}
