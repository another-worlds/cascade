//! New ambush places out of the measured ones: the stones, the posts and the
//! buggies of a place are laid along another road, in another order and a
//! little moved, and stand on the ground there. Prints `sites` for
//! `data/mvp-squads.json`, and on stderr what the ground does under them.
//!
//! ```sh
//! cargo run --release -p cascade-core --example mvp_ambushes -- \
//!   "amb5 r2 amb2 2900 1 Название" …
//! ```
//! The id, the road, the sample, metres along the road, the raiders' side.
use cascade_core::mvp::World;
use serde_json::{Value, json};

fn main() {
    let mut w = World::new(1);
    w.step(&[0.0; 10], 0.05);
    let cfg: Value = serde_json::from_str(include_str!("../data/mvp-squads.json")).unwrap();
    let mut out = Vec::new();
    for a in std::env::args().skip(1) {
        let f: Vec<&str> = a.splitn(6, ' ').collect();
        let (id, road, from) = (f[0], f[1], f[2]);
        let (at, side): (f64, f64) = (f[3].parse().unwrap(), f[4].parse().unwrap());
        let sites = cfg["sites"].as_array().unwrap();
        let old = sites.iter().find(|s| s["id"] == from).unwrap();
        let roads = &w.region.roads;
        let get = |id: &str| &roads.list[roads.index(id).unwrap()];
        let (r0, r1) = (get(old["road"].as_str().unwrap()), get(road));
        let (at0, side0) = (old["at"].as_f64().unwrap(), old["side"].as_f64().unwrap());
        let mut dice = 7 + (at * 13.0) as i64;
        let mut roll = move |a: f64, b: f64| {
            dice = dice * 16_807 % 2_147_483_647;
            a + (b - a) * (dice as f64 / 2_147_483_647.0)
        };
        let turn = if roll(0.0, 1.0) < 0.5 { -1.0 } else { 1.0 };
        let r = |v: f64, k: f64| (v * k).round() / k;
        // A point of the sample as metres along its road and to the raiders'
        // side, then the same at the new place.
        let lay = |x: f64, z: f64, ds: f64, da: f64| {
            let (s, aside) = r0.closest(x, z);
            let (s, aside) = (at + (s - at0) * turn + ds, (aside * side0 + da) * side);
            let p = r1.pose(s);
            [
                r(p.x + p.yaw.cos() * aside, 10.0),
                r(p.z - p.yaw.sin() * aside, 10.0),
                p.yaw,
            ]
        };
        let num = |v: &Value, i: usize| v[i].as_f64().unwrap();
        let mut stones: Vec<([f64; 2], [f64; 2])> = Vec::new();
        let mut rocks = Vec::new();
        for q in old["rocks"].as_array().unwrap() {
            let (ds, da, k) = (roll(-2.0, 2.0), roll(0.0, 1.6), roll(0.88, 1.18));
            let p = lay(num(q, 0), num(q, 1), ds, da);
            stones.push(([num(q, 0), num(q, 1)], [p[0], p[1]]));
            let high = if num(q, 4) < 1.3 { 1.0 } else { k };
            rocks.push(json!([
                p[0],
                p[1],
                r(num(q, 2) * k, 10.0),
                r(num(q, 3) * k, 10.0),
                r(num(q, 4) * high, 20.0)
            ]));
        }
        // A post stays behind the stone it was behind.
        let posts: Vec<Value> = (old["posts"].as_array().unwrap().iter())
            .map(|q| {
                let near =
                    |s: &&([f64; 2], [f64; 2])| (s.0[0] - num(q, 0)).hypot(s.0[1] - num(q, 1));
                let s = (stones.iter())
                    .min_by(|a, b| near(a).total_cmp(&near(b)))
                    .unwrap();
                let (a, b) = (
                    lay(s.0[0], s.0[1], 0.0, 0.0),
                    lay(num(q, 0), num(q, 1), 0.0, 0.0),
                );
                json!([r(s.1[0] + b[0] - a[0], 10.0), r(s.1[1] + b[1] - a[1], 10.0)])
            })
            .collect();
        let cars: Vec<Value> = (old["cars"].as_array().unwrap().iter())
            .map(|q| {
                let p = lay(num(q, 0), num(q, 1), 0.0, 0.0);
                let (s, _) = r0.closest(num(q, 0), num(q, 1));
                let nose = num(q, 2) - r0.pose(s).yaw;
                let flip = side * side0 * turn;
                let yaw = if turn > 0.0 {
                    p[2]
                } else {
                    p[2] + std::f64::consts::PI
                };
                json!([p[0], p[1], r(yaw + nose * flip, 100.0)])
            })
            .collect();
        // The ground: how far each thing is above or under the road there.
        let geo = &w.region.geo;
        let high = |x: f64, z: f64| {
            let (s, _) = r1.closest(x, z);
            geo.height(&w.terrain, x, z) - r1.pose(s).h
        };
        let all = |v: &[Value]| {
            let l: Vec<f64> = v.iter().map(|q| high(num(q, 0), num(q, 1))).collect();
            let f = |a: f64, b: f64| (a, b);
            l.iter()
                .fold(f(1e9, -1e9), |m, x| (m.0.min(*x), m.1.max(*x)))
        };
        let c = r1.pose(at);
        eprintln!(
            "{id} {road} {at:.0} of {:.0} m at {:.0} {:.0}: stones {:.1?}, posts {:.1?}, cars {:.1?}",
            r1.len,
            c.x,
            c.z,
            all(&rocks),
            all(&posts),
            all(&cars)
        );
        out.push(
            json!({"id": id, "road": road, "name": f[5], "at": at, "side": side,
            "rocks": rocks, "posts": posts, "cars": cars, "wreck": null}),
        );
    }
    for s in out {
        println!("    {s},");
    }
}
