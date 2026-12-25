//! Names on the air: who is heard, who keeps silent, what a hill hides.
use super::*;

/// The player at the wheel of a rover on a road.
fn drive(road: &str, s: f64) -> (World, usize) {
    let mut w = World::new(1);
    let p = w.region.roads.list[w.region.roads.index(road).unwrap()].pose(s);
    let i = w.fleet_spawn("rover", "civil", "player", p.x, p.z, p.yaw);
    w.region.fleet.cars[i].rented = true;
    w.region.fleet.cars[i].locked = false;
    let e = w.region.geo.point(&w.terrain, p.x, p.z, 1.7);
    w.set_person(&[e[0], e[1], e[2], 2.0, 0.0, 0.0, 0.0]);
    w.net_tick(0.0);
    w.region.fleet.player = Some((i, 0));
    (w, i)
}

fn listen(w: &mut World) -> Value {
    w.t += 1.0;
    w.voice_tick(1.0);
    w.voice_json()
}

fn names(v: &Value, key: &str) -> Vec<String> {
    let l = v[key].as_array().unwrap().iter();
    l.map(|h| h["id"].as_str().unwrap().to_string()).collect()
}

#[test]
fn a_truck_says_who_it_is_and_never_where_it_goes() {
    let (mut w, me) = drive("r2", 1_500.0);
    let at = w.region.roads.list[w.region.roads.index("r2").unwrap()].pose(1_760.0);
    let i = w.fleet_spawn("truck", "cargo", "pereval", at.x, at.z, at.yaw);
    w.region.fleet.cars[i].engine = true;
    let bad = w.fleet_spawn("buggy", "raiders", "raiders", at.x + 30.0, at.z, 0.0);
    w.region.fleet.cars[bad].engine = true;
    let v = listen(&mut w);
    let (id, foe, own) = (
        w.region.fleet.cars[i].id.clone(),
        w.region.fleet.cars[bad].id.clone(),
        w.region.fleet.cars[me].id.clone(),
    );
    let heard = names(&v, "heard");
    assert!(heard.contains(&id), "{v}");
    assert!(!heard.contains(&foe) && !heard.contains(&own), "{v}");
    // The silent one is warm: the glass of the second seat has him, nameless.
    let spot = |v: &Value, n: usize| {
        let l = v["warm"].as_array().unwrap();
        l.iter().find(|x| x["n"] == n).cloned()
    };
    assert_eq!(spot(&v, bad).unwrap()["named"], false);
    assert_eq!(spot(&v, i).unwrap()["named"], true);
    let text = v.to_string();
    for word in ["to\"", "goal", "good", "load", "raiders"] {
        assert!(!text.contains(word), "{word} in {text}");
    }
    // He keeps silent: his name stays where it was heard last, and is lost.
    w.region.fleet.cars[i].silent = true;
    let there = w.region.voice.list.iter().find(|h| h.id == id).unwrap().at;
    w.fleet_place(i, at.x + 200.0, at.z, 0.0);
    for _ in 0..8 {
        listen(&mut w);
    }
    let v = w.voice_json();
    assert!(!names(&v, "heard").contains(&id) && names(&v, "lost").contains(&id));
    let now = w.region.voice.list.iter().find(|h| h.id == id).unwrap().at;
    assert_eq!(there, now, "where he was heard, not where he is");
    for _ in 0..610 {
        listen(&mut w);
    }
    assert!(!names(&w.voice_json(), "lost").contains(&id), "forgotten");
    // Its motor off, it is seen for a while and then no more.
    w.region.fleet.cars[bad].engine = false;
    w.region.fleet.cars[bad].v = 0.0;
    for _ in 0..240 {
        listen(&mut w);
    }
    assert!(
        spot(&w.voice_json(), bad).is_some(),
        "four minutes: warm yet"
    );
    for _ in 0..1_800 {
        listen(&mut w);
    }
    assert!(spot(&w.voice_json(), bad).is_none(), "half an hour: cold");
    // Out of the cab nobody listens.
    w.region.fleet.player = None;
    assert_eq!(listen(&mut w)["heard"].as_array().unwrap().len(), 0);
}

#[test]
fn a_hill_hides_a_name() {
    let (w, _) = drive("r2", 1_500.0);
    let g = &w.region.geo;
    let ground = |x: f64, z: f64| g.point(&w.terrain, x, z, 0.0);
    // Over the whole district some pairs of road points see each other and
    // some do not; near ones mostly do.
    let mut pts = Vec::new();
    for r in w.region.roads.list.iter().filter(|r| !r.hidden) {
        let n = (r.len / 400.0) as usize;
        pts.extend((1..n).map(|k| r.pose(k as f64 * 400.0)).map(|p| [p.x, p.z]));
    }
    let (mut near, mut far) = ((0, 0), (0, 0));
    for (k, a) in pts.iter().enumerate() {
        for b in &pts[k + 1..] {
            let d = (a[0] - b[0]).hypot(a[1] - b[1]);
            let (pa, pb) = (ground(a[0], a[1]), ground(b[0], b[1]));
            let ok = w.voice_clear(pa, pb);
            assert_eq!(ok, w.voice_clear(pb, pa), "both ways the same");
            let c = if d < 700.0 { &mut near } else { &mut far };
            *c = (c.0 + i32::from(ok), c.1 + 1);
        }
    }
    println!("near {near:?}, far {far:?}");
    assert!(near.0 * 10 > near.1 * 4, "{near:?}");
    assert!(far.0 > 0 && far.0 * 10 < far.1 * 8, "{far:?}");
}
