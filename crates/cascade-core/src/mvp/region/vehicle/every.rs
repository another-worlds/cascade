//! Every machine of every vehicle, one after another: its current off, a unit
//! out, broken by blows, dead. For somebody of the world at the wheel and for
//! the player. Alex, 25 December: «я у NPC-шной машины вытаскиваю ее
//! предохранитель из батареи, и она дальше с ней поехала».
use super::super::super::World;
use super::super::forge::repair::Repair;
use super::*;

const KINDS: [&str; 4] = ["rover", "truck", "apc", "buggy"];

fn on_road(kind: &str, owner: &str) -> (World, usize) {
    let mut w = World::new(1);
    let route = w.region.roads.route("settlement", "hub").unwrap();
    // Where the road is level: downhill it would roll without its motor too.
    let high = |s: f64| {
        let p = w.region.roads.along(&route, s, 2.25);
        let p = w.region.geo.point(&w.terrain, p.x, p.z, 0.0);
        w.region.geo.height_of(p)
    };
    let steep = |s: f64| {
        (0..6)
            .map(|k| (high(s + 25.0 * f64::from(k)) - high(s)).abs())
            .sum::<f64>()
    };
    let level = (8..60)
        .map(|k| f64::from(k) * 40.0)
        .min_by(|a, b| steep(*a).total_cmp(&steep(*b)));
    let p = w.region.roads.along(&route, level.unwrap(), 2.25);
    let i = w.fleet_spawn(kind, "civil", owner, p.x, p.z, p.yaw);
    let e = w.region.fleet.cars[i].to_system([30.0, 1.7, 0.0]);
    w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
    let c = &mut w.region.fleet.cars[i];
    (c.engine, c.energy) = (true, 90.0);
    (w, i)
}

fn sends(w: &mut World, i: usize) {
    let route = w.region.roads.route("settlement", "hub").unwrap();
    let lane = w.fleet_lane(&route);
    let at = w.fleet_at(i).0;
    let gap = |p: &[f64; 2]| (p[0] - at[0]).hypot(p[1] - at[1]);
    let k = (0..lane.len()).min_by(|a, b| gap(&lane[*a]).total_cmp(&gap(&lane[*b])));
    w.fleet_go(i, &lane[k.unwrap() + 2..], 15.0);
}

fn run(w: &mut World, s: f64) {
    for _ in 0..(s * 30.0) as usize {
        w.t += 1.0 / 30.0;
        w.vehicle_tick(1.0 / 30.0);
        w.forge_tick(1.0 / 30.0);
    }
}

/// The record of a machine that somebody has opened: its current off, or on
/// with a seat empty.
fn opened(w: &mut World, i: usize, part: &str, live: bool) {
    let machine = super::super::nodes::machine_of(part).to_string();
    let unit = w.region.forge.data.machines[&machine].units[0].id.clone();
    let n = w.region.forge.data.nodes.node(&machine).steps.len();
    let car = w.region.fleet.cars[i].id.clone();
    w.region.forge.repairs.push(Repair {
        id: format!("{car}/{part}"),
        machine,
        car,
        part: part.into(),
        seen: true,
        live,
        steps: vec![1; n],
        units: if live {
            [(unit, "out".to_string())].into()
        } else {
            Default::default()
        },
        ..Repair::default()
    });
}

fn parts(kind: &str) -> Vec<&'static str> {
    let w = World::new(1);
    part_names(&w.region.data.vehicles[kind])
}

/// Who drives himself: without its battery, motor or steering, or two wheels,
/// it stands; without one wheel, its computer or its cooling it goes slower.
/// The driver mends what he can when nobody is at it, and drives on.
#[test]
fn every_machine_matters_to_a_driver_of_the_world() {
    for kind in KINDS {
        let (mut w, i) = on_road(kind, "pereval");
        sends(&mut w, i);
        run(&mut w, 14.0);
        let whole = w.region.fleet.cars[i].v;
        assert!(whole > 8.0, "{kind}: {whole:.1} m/s");
        for part in parts(kind) {
            for live in [false, true] {
                let (mut w, i) = on_road(kind, "pereval");
                sends(&mut w, i);
                run(&mut w, 6.0);
                opened(&mut w, i, part, live);
                run(&mut w, 8.0);
                let v = w.region.fleet.cars[i].v;
                let what = format!("{kind}/{part}, current {live}: {v:.1} of {whole:.1} m/s");
                match super::super::nodes::machine_of(part) {
                    "battery" | "motor" | "steer" => {
                        assert!(v < 0.1, "it stands: {what}");
                        assert!(w.fleet_stuck(i));
                        // Somebody holds it so: it stands on; nobody is there:
                        // the driver puts it back.
                        run(&mut w, 26.0);
                        let v = w.region.fleet.cars[i].v;
                        assert!(v > 1.0, "he puts it back: {what}, now {v:.1}");
                    }
                    "computer" => assert!(v > 1.0 && v < whole * 0.75, "by hand: {what}"),
                    "wheel" => assert!(v > 1.0, "on the others: {what}"),
                    "cooler" => {
                        run(&mut w, 60.0);
                        let c = &w.region.fleet.cars[i];
                        assert!(c.v < whole * 0.6, "it overheats: {what}, {:.0}", c.temp);
                        assert!(w.facts.iter().any(|f| f.kind == "vehicle_hot"), "{what}");
                    }
                    "gun" => {
                        assert_eq!(w.fleet_able(i).gun, 0.0);
                        let was = w.region.fleet.cars[i].turret;
                        let d = w.region.fleet.cars[i].right();
                        w.squad_aim_turret(i, d, 1.0);
                        assert_eq!(w.region.fleet.cars[i].turret, was, "{what}");
                    }
                    m => panic!("nobody has said what {m} does"),
                }
            }
        }
    }
}

/// The player at the wheel: the same machines, the same loss.
#[test]
fn every_machine_matters_to_the_player() {
    let drive = |kind: &str, set: &dyn Fn(&mut World, usize), s: f64| {
        let (mut w, i) = on_road(kind, "player");
        let door = {
            let d = w.fleet_def(i).unwrap();
            let e = d.seats[0].exit;
            w.region.fleet.cars[i].to_system([e[0], e[1] + 1.2, e[2]])
        };
        let id = w.region.fleet.cars[i].id.clone();
        let r = w.act(&json!({"kind": "vehicle_enter", "actor_pos": door, "car": id, "seat": 0}));
        assert_eq!(r["ok"], true, "{r}");
        set(&mut w, i);
        let mut turned: f64 = 0.0;
        for k in 0..(s * 30.0) as usize {
            // A turn of the wheel at first, then straight on.
            let steer = if k < 24 { 0.3 } else { 0.0 };
            w.drive(&[1.0, steer, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
            w.t += 1.0 / 30.0;
            w.vehicle_tick(1.0 / 30.0);
            turned = turned.max(w.region.fleet.cars[i].steer.abs());
        }
        let c = &w.region.fleet.cars[i];
        (c.speed(), turned, c.temp, w.fleet_able(i))
    };
    for kind in KINDS {
        let (v0, s0, t0, _) = drive(kind, &|_, _| {}, 12.0);
        assert!(
            v0 > 2.0 && s0 > 0.005 && t0 < 1.0,
            "{kind}: {v0:.1} m/s {s0:.3} {t0:.0}"
        );
        for part in parts(kind) {
            let (v, s, t, able) = drive(kind, &|w, i| opened(w, i, part, false), 12.0);
            let what = format!("{kind}/{part}: {v:.1} of {v0:.1} m/s, {s:.3} of {s0:.3}, {t:.0}");
            match super::super::nodes::machine_of(part) {
                "battery" => assert!(v.abs() < v0 * 0.25 && !able.power, "{what}"),
                "motor" => assert!(v.abs() < v0 * 0.25 && able.power, "{what}"),
                "steer" => assert!(s < 1e-6 && v > 0.8, "{what}"),
                "computer" => assert!(!able.brain && v < v0 * 0.95, "{what}"),
                "wheel" => assert!(v < v0 * 0.97 && v > 0.8, "{what}"),
                "cooler" => assert!(t > 4.0, "{what}"),
                "gun" => assert_eq!(able.gun, 0.0, "{what}"),
                m => panic!("nobody has said what {m} does"),
            }
        }
    }
}

/// A blow lands in the machine that sits there, and enough of them stop it.
#[test]
fn a_blow_lands_in_the_machine_that_sits_there() {
    for kind in KINDS {
        for part in parts(kind) {
            let (mut w, i) = on_road(kind, "pereval");
            let d = w.fleet_def(i).unwrap().clone();
            let at =
                super::super::forge::repair::part_at(&w.region.forge.data.nodes, kind, &d, part);
            let p = w.region.fleet.cars[i].to_system(at);
            let was = w.fleet_able(i);
            w.fleet_hit(i, 14 + d.armour, p, "player");
            let hit = w
                .facts
                .iter()
                .rev()
                .find(|f| f.kind == "vehicle_hit")
                .unwrap();
            let took = hit.data["part"].as_str().unwrap().to_string();
            assert_eq!(took, part, "{kind}: the blow at {part} went into {took}");
            // Its hull holds, the machine does not.
            w.region.fleet.cars[i].hull = 10_000;
            w.region.fleet.cars[i].parts.insert(part.into(), 20);
            assert_ne!(
                w.fleet_able(i),
                was,
                "{kind}/{part}: broken and nothing changed"
            );
            w.region.fleet.cars[i].parts.insert(part.into(), 0);
            let able = w.fleet_able(i);
            assert_eq!(w.fleet_gives(i, part), 0.0);
            assert_ne!(able, was, "{kind}/{part}");
        }
    }
}
