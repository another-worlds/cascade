use super::*;

fn run(w: &mut World, s: f64) {
    for _ in 0..(s * 10.0) as usize {
        w.t += 0.1;
        w.vehicle_tick(0.1);
        w.net_tick(0.1);
        w.forge_tick(0.1);
        w.law_tick(0.1);
        w.squads_tick(0.1);
        w.calls_tick(0.1);
        w.oust_tick(0.1);
    }
}

/// A loaded truck of the network that stands on the road, the player at its
/// driver's door.
fn at_the_door() -> (World, usize) {
    let mut w = World::new(1);
    let p = w.places.get("garage").unwrap().frame.origin;
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    run(&mut w, 1.0);
    let t = w
        .net_trucks()
        .into_iter()
        .find(|t| t.units > 2 && !t.road.is_empty())
        .unwrap();
    w.net_truck_stop(&t.id, true);
    door(&mut w, t.idx);
    run(&mut w, 12.0);
    door(&mut w, t.idx);
    (w, t.idx)
}

fn door(w: &mut World, i: usize) -> V3 {
    let e = w.fleet_def(i).unwrap().seats[0].exit;
    let p = w.region.fleet.cars[i].to_system([e[0], e[1] + 1.6, e[2]]);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    p
}

fn oust(w: &mut World, i: usize, armed: bool) -> Value {
    let p = door(w, i);
    let id = w.region.fleet.cars[i].id.clone();
    w.act(&json!({"kind": "vehicle_oust", "actor_pos": p, "car": id, "armed": armed}))
}

/// He gets out, stands there, and tells of it; the truck stays with its load,
/// the player drives it away, and the network misses it.
#[test]
fn a_driver_is_put_out_and_the_truck_is_the_players() {
    for armed in [false, true] {
        let (mut w, i) = at_the_door();
        let id = w.region.fleet.cars[i].id.clone();
        let goods = w.region.fleet.cars[i].load.iter().flatten().count();
        assert!(goods > 2);
        let r = oust(&mut w, i, armed);
        assert_eq!(r["ok"], true, "{r}");
        run(&mut w, 11.0);
        let o = w.region.oust.men[0].clone();
        assert_eq!(o.man.act, "stand");
        let away = dist(o.man.pos, w.region.fleet.cars[i].pos);
        assert!((3.0..14.0).contains(&away), "{away:.1} m from it");
        // Off the lane, where nobody drives.
        let xz = w.region.geo.xz(o.man.pos);
        let (road, _, side) = w.region.roads.nearest(xz[0], xz[1]).unwrap();
        assert!(
            side.abs() > w.region.roads.list[road].width * 0.5,
            "{side:.1} m"
        );
        let crime = if armed { "threat" } else { "assault" };
        let deed = w.facts.iter().find(|f| f.kind == "crime").unwrap();
        assert_eq!(deed.data["crime"], crime);
        assert!(
            w.facts
                .iter()
                .any(|f| f.kind == "witness_calls" || f.kind == "crime_reported")
                || !w.region.law.deeds.is_empty()
                || !w.region.law.records.is_empty()
        );
        // Its crates are things now, one in every cell, and not the player's.
        let cells = w.fleet_cells(i);
        assert_eq!(cells.iter().flatten().count(), goods);
        assert!(w.facts.iter().any(|f| f.kind == "truck_lost"));
        // He sits down and drives off.
        let p = door(&mut w, i);
        let r = w.act(&json!({"kind": "vehicle_enter", "actor_pos": p, "car": id, "seat": 0}));
        assert_eq!(r["ok"], true, "{r}");
        assert!(
            w.facts
                .iter()
                .any(|f| f.kind == "crime" && f.data["crime"] == "car_theft")
        );
        let from = w.fleet_at(i).0;
        // Straight ahead off a bend the ground is rough: it needs its time.
        for _ in 0..200 {
            w.drive(&[1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
            run(&mut w, 0.1);
        }
        let to = w.fleet_at(i).0;
        assert!((from[0] - to[0]).hypot(from[1] - to[1]) > 25.0);
        assert_eq!(w.econ.money_sum(), 0);
    }
}

/// Not from afar, not while it drives, not a soldier, not twice.
#[test]
fn not_everybody_is_put_out() {
    let (mut w, i) = at_the_door();
    let id = w.region.fleet.cars[i].id.clone();
    let far = w.region.fleet.cars[i].to_system([9.0, 1.6, 0.0]);
    w.set_person(&[far[0], far[1], far[2], 0.0, 0.0, 0.0, 0.0]);
    let r = w.act(&json!({"kind": "vehicle_oust", "actor_pos": far, "car": id}));
    assert!(r["reason"].as_str().unwrap().contains("далеко"), "{r}");
    assert_eq!(oust(&mut w, i, true)["ok"], true);
    let r = oust(&mut w, i, true);
    assert!(r["reason"].as_str().unwrap().contains("никого"), "{r}");
    let at = w.fleet_at(i).0;
    let g = w.squad_spawn("garrison", "apc", 3, [at[0] + 30.0, at[1]], 0.0, false);
    let k = w
        .region
        .squads
        .groups
        .iter()
        .find(|x| x.id == g)
        .unwrap()
        .car
        .unwrap();
    let r = oust(&mut w, k, true);
    assert!(r["reason"].as_str().unwrap().contains("вооружённый"), "{r}");
}

/// Left alone for long, with nothing on it, it comes back to its owner; and he
/// who was put out can be hurt like everybody.
#[test]
fn it_comes_back_when_nobody_looks() {
    let (mut w, i) = at_the_door();
    assert_eq!(oust(&mut w, i, false)["ok"], true);
    run(&mut w, 5.0);
    let m = w.region.oust.men[0].clone();
    let ax = w.region.geo.axes(m.man.at[0], m.man.at[1]);
    let o = [0, 1, 2].map(|k| m.man.pos[k] + ax.1[k] * 1.2 + ax.0[k] * 4.0);
    let (_, target) = w.oust_ray(o, [0, 1, 2].map(|k| -ax.0[k]), 20.0).unwrap();
    assert_eq!(target, m.id);
    w.region_hit(&target, 100, m.man.pos, "player");
    assert!(w.oust_lies(&target));
    let far = w.region.geo.point(&w.terrain, 4700.0, 3650.0, 1.6);
    w.set_person(&[far[0], far[1], far[2], 0.0, 0.0, 0.0, 0.0]);
    run(&mut w, 30.0);
    assert!(w.region.oust.men.is_empty());
    // Its load is still the reason to leave it there.
    run(&mut w, 700.0);
    let id = w.region.fleet.cars[i].id.clone();
    assert!(!w.net_trucks().iter().any(|t| t.id == id));
    let on: Vec<String> = w.fleet_cells(i).into_iter().flatten().collect();
    for x in on {
        w.move_item(&x, Loc::Gone);
    }
    run(&mut w, 60.0);
    assert!(w.net_trucks().iter().any(|t| t.id == id), "it drives again");
}
