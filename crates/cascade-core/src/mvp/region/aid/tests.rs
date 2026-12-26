//! The whole call: from the price to the man's way home; the money and the
//! shelf to the last piece; why he does not come.
use super::*;

struct Road {
    w: World,
    car: usize,
    truck: usize,
}

impl Road {
    fn at(stage: &str) -> Road {
        let mut w = World::new(1);
        w.aid_tick(0.0);
        let r = w.aid_setup("aid", stage).unwrap().unwrap();
        let car = w.fleet_index(r["car"].as_str().unwrap()).unwrap();
        let truck = w.fleet_index("v_aid").unwrap();
        let mut r = Road { w, car, truck };
        r.by_car();
        r
    }
    /// The player stands by his vehicle.
    fn by_car(&mut self) {
        let e = self.w.region.fleet.cars[self.car].to_system([-3.4, 1.6, 3.4]);
        self.w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
    }
    fn run(&mut self, s: f64) {
        for _ in 0..(s * 20.0).ceil() as usize {
            self.w.t += 0.05;
            self.w.vehicle_tick(0.05);
            self.w.forge_tick(0.05);
            self.w.aid_tick(0.05);
        }
    }
    fn until(&mut self, what: &str, most: f64, f: impl Fn(&World) -> bool) -> f64 {
        let t = self.w.t;
        while !f(&self.w) {
            assert!(
                self.w.t - t < most,
                "{what}: {:?} after {most} s, {} m, {:?}",
                self.w.region.aid.phase,
                self.far(),
                self.w.facts.iter().rev().take(4).collect::<Vec<_>>()
            );
            self.run(0.5);
        }
        self.w.t - t
    }
    fn far(&self) -> f64 {
        gap(self.w.fleet_at(self.truck).0, self.w.fleet_at(self.car).0)
    }
    fn me(&self) -> i64 {
        self.w.econ.accounts["player"]
    }
    fn no(&mut self) -> String {
        self.w.a_aid_ask().unwrap()["no"].as_str().unwrap().into()
    }
    fn cells(&self) -> i64 {
        self.w.region.aid.shelf.cells.values().sum()
    }
}

/// The price is told in its parts, he comes by the road from the garage
/// itself, mends with his own hands, takes no more than told, and brings the
/// spares back that he did not need.
#[test]
fn he_comes_by_the_road_and_mends() {
    let mut r = Road::at("road");
    let q = r.w.a_aid_ask().unwrap()["quote"].clone();
    let n = |k: &str| q[k].as_i64().unwrap();
    assert_eq!(n("most"), n("base") + n("road") + n("work") + n("spare"));
    assert_eq!(q["parts"], json!(["cooler"]));
    let (was, shelf) = (r.me(), r.cells());
    r.w.a_aid_call().unwrap();
    assert_eq!(r.me(), was - n("most"));
    assert_eq!(r.cells(), shelf - 3);
    assert!(r.no().contains("на выезде"));
    // Never a jump: from step to step no farther than he can drive.
    let mut last = r.w.fleet_at(r.truck).0;
    let start = last;
    let t = r.w.t;
    while r.w.region.aid.phase == Phase::Ride {
        r.run(0.5);
        let at = r.w.fleet_at(r.truck).0;
        let most = r.w.region.aid.data.call.speed * 0.6 + 1.0;
        assert!(gap(last, at) < most, "{last:?} {at:?}");
        last = at;
        assert!(r.w.t - t < 400.0, "{} m left", r.far());
    }
    assert!(gap(start, last) > 500.0);
    let took = r.w.t - t;
    let told = n("eta_s") as f64;
    assert!(
        (took - told).abs() < told * 0.5 + 15.0,
        "{took} s, told {told}"
    );
    assert!(r.far() > 3.5 && r.far() < 28.0, "{} m", r.far());
    // He walks round the vehicles, not through them.
    while r.w.region.aid.phase == Phase::Walk {
        r.run(0.1);
        let m = r.w.region.aid.man.clone().unwrap();
        for i in [r.car, r.truck] {
            let l = r.w.region.fleet.cars[i].to_local(m.pos);
            let d = r.w.fleet_def(i).unwrap();
            assert!(
                l[0].abs() > d.wid * 0.5 || l[2].abs() > d.len * 0.5,
                "{l:?}"
            );
        }
    }
    let s = r.until("mended", 120.0, |w| {
        w.region.aid.phase == Phase::Back && w.facts.iter().any(|f| f.kind == "aid_done")
    });
    assert!(s > 15.0, "not quicker than hands: {s} s");
    assert_eq!(r.w.region.fleet.cars[r.car].part("cooler"), 100);
    let done = r.w.facts.iter().find(|f| f.kind == "aid_done").unwrap();
    let (paid, spares) = (done.data["paid"].clone(), done.data["spares"].clone());
    assert!(spares.as_i64().unwrap() > 0);
    assert!(paid.as_i64().unwrap() <= n("most"));
    assert_eq!(r.me(), was - paid.as_i64().unwrap());
    assert_eq!(r.w.econ.accounts[TILL], 0);
    assert_eq!(r.w.econ.money_sum(), 0);
    r.until("he is home", 400.0, |w| w.region.aid.phase == Phase::Idle);
    // One spare is gone; a crate that was opened meanwhile is counted too.
    let crates = r.w.facts.iter().filter(|f| f.kind == "shelf_crate").count() as i64;
    let gives = r.w.region.aid.data.shelf.gives;
    assert_eq!(r.cells(), shelf - 1 + crates * gives);
    let kit = r.w.region.aid.kit.clone();
    assert_eq!(r.w.thing(&kit).unwrap().loc, r.w.aid_dock());
    // And again from there.
    r.w.region.fleet.cars[r.car]
        .parts
        .insert("battery".into(), 10);
    r.by_car();
    assert!(r.w.a_aid_ask().unwrap()["quote"].is_object());
    r.w.a_aid_call().unwrap();
    r.until("he comes again", 400.0, |w| {
        w.region.aid.phase == Phase::Work
    });
}

/// Every machine of a rover is one he can mend, and two in one call.
#[test]
fn he_mends_every_machine() {
    for part in ["battery", "motor", "computer", "steer", "wheel_rl"] {
        let mut r = Road::at("road");
        let c = &mut r.w.region.fleet.cars[r.car];
        c.parts.insert("cooler".into(), 100);
        c.parts.insert(part.into(), 20);
        if part == "battery" {
            c.parts.insert("steer".into(), 30);
        }
        r.w.econ.accounts.insert("player".into(), 600);
        r.w.a_aid_ask().unwrap();
        r.w.a_aid_call().unwrap();
        // He need not drive for this: he stands behind it already.
        let (at, yaw) = r.w.fleet_at(r.car);
        let q = [at[0] + yaw.sin() * 14.0, at[1] + yaw.cos() * 14.0];
        r.w.fleet_place(r.truck, q[0], q[1], yaw);
        r.w.aid_drive();
        r.until(part, 260.0, |w| w.region.aid.phase == Phase::Home);
        assert_eq!(r.w.region.fleet.cars[r.car].part(part), 100, "{part}");
        if part == "battery" {
            assert_eq!(r.w.region.fleet.cars[r.car].part("steer"), 100);
        }
        assert!(!r.w.facts.iter().any(|f| f.kind == "aid_stuck"), "{part}");
    }
}

/// A truck shoves the broken rover off the road (ADR 0110) while he drives, and
/// once more while he works: he goes after it and mends it.
#[test]
fn a_rover_that_was_shoved_aside_is_mended_too() {
    let mut r = Road::at("road");
    r.w.econ.accounts.insert("player".into(), 600);
    let sum = r.w.econ.money_sum();
    r.w.a_aid_ask().unwrap();
    r.w.a_aid_call().unwrap();
    let shove = |r: &mut Road, m: f64| {
        let (at, yaw) = r.w.fleet_at(r.car);
        let q = [at[0] + yaw.cos() * m, at[1] - yaw.sin() * m];
        r.w.fleet_place(r.car, q[0], q[1], yaw);
    };
    shove(&mut r, 4.3);
    let (at, yaw) = r.w.fleet_at(r.car);
    let q = [at[0] + yaw.sin() * 14.0, at[1] + yaw.cos() * 14.0];
    r.w.fleet_place(r.truck, q[0], q[1], yaw);
    r.w.aid_drive();
    r.until("works", 260.0, |w| w.region.aid.phase == Phase::Work);
    r.run(4.0);
    shove(&mut r, 3.0);
    r.until("mended", 260.0, |w| w.region.aid.phase == Phase::Home);
    assert_eq!(r.w.region.fleet.cars[r.car].part("cooler"), 100);
    assert_eq!(r.w.econ.money_sum(), sum);
}

/// He says why he does not come, at once and for nothing.
#[test]
fn he_does_not_come_everywhere() {
    let mut r = Road::at("road");
    let was = r.me();
    let (at, yaw) = r.w.fleet_at(r.car);
    // Far from every road.
    let far = (1..60)
        .map(|k| [at[0] - 90.0 * f64::from(k), at[1] - 40.0 * f64::from(k)])
        .find(|p| r.w.region.roads.nearest(p[0], p[1]).unwrap().2.abs() > 340.0)
        .unwrap();
    r.w.fleet_place(r.car, far[0], far[1], yaw);
    r.by_car();
    assert!(r.no().contains("от дороги"));
    // At the raiders' own place.
    let gate = r.w.region.data.node("raiders").unwrap().gate;
    r.w.fleet_place(r.car, gate[0], gate[1], yaw);
    r.by_car();
    assert!(r.no().contains("Ржавым"));
    r.w.fleet_place(r.car, at[0], at[1], yaw);
    r.by_car();
    // Where one shoots.
    let p = r.w.region.fleet.cars[r.car].pos;
    r.w.fact("shot", json!({"by": "player", "from": p}));
    assert!(r.no().contains("стреляют"));
    r.w.t += 200.0;
    // Without the spare.
    let n = r.w.region.aid.shelf.cells.insert("cooler/filter".into(), 0);
    assert!(r.no().contains("фильтр"));
    r.w.region
        .aid
        .shelf
        .cells
        .insert("cooler/filter".into(), n.unwrap());
    // Without money, and with nothing broken.
    r.w.econ.accounts.insert("player".into(), 3);
    assert!(r.no().contains("кр"));
    r.w.econ.accounts.insert("player".into(), was);
    r.w.region.fleet.cars[r.car].parts.clear();
    assert!(r.no().contains("нет вашей сломанной"));
    assert_eq!(r.me(), was);
    assert_eq!(r.w.region.aid.phase, Phase::Idle);
}

/// Cancelled on the way, shot at on the way, mended before he came: the money
/// that was not earned goes back, and he goes home.
#[test]
fn what_was_not_earned_goes_back() {
    let base = Aid::load().data.call.base;
    let mut r = Road::at("near");
    let held = r.w.econ.accounts[TILL];
    let was = r.me() + held;
    r.w.a_aid_cancel().unwrap();
    assert_eq!(r.me(), was - base);
    assert_eq!(r.w.region.aid.phase, Phase::Home);
    assert!(r.w.a_aid_cancel().is_err());

    let mut r = Road::at("near");
    let was = r.me() + r.w.econ.accounts[TILL];
    let p = r.w.region.fleet.cars[r.car].pos;
    r.w.fact("shot", json!({"by": "raider", "from": p}));
    r.run(1.0);
    assert_eq!(r.w.region.aid.phase, Phase::Home);
    assert_eq!(r.me(), was - base);

    let mut r = Road::at("near");
    let was = r.me() + r.w.econ.accounts[TILL];
    r.w.region.fleet.cars[r.car].parts.clear();
    let job = r.w.region.aid.job.clone();
    r.until("he looks and leaves", 90.0, |w| {
        w.region.aid.phase == Phase::Back
    });
    assert_eq!(r.me(), was - base - job.road);
    assert_eq!(r.w.econ.money_sum(), 0);
}

/// He is a man like the others: he can be hurt, it is a crime, and nobody
/// comes for a while.
#[test]
fn he_can_be_hurt() {
    let mut r = Road::at("work");
    r.until("he is out", 60.0, |w| w.region.aid.man.is_some());
    let was = r.me() + r.w.econ.accounts[TILL];
    let m = r.w.region.aid.man.clone().unwrap();
    let up = r.w.region.geo.axes(m.at[0], m.at[1]);
    let o = [0, 1, 2].map(|k| m.pos[k] + up.1[k] * 1.2 + up.0[k] * 4.0);
    let d = [0, 1, 2].map(|k| -up.0[k]);
    let hit = r.w.aid_ray(o, d, 20.0).unwrap();
    assert_eq!(hit.1, "aid:man");
    r.w.region_hit("aid:man", 100, m.pos, "player");
    assert_eq!(r.w.region.aid.phase, Phase::Lost);
    assert!(r.w.aid_lies());
    assert_eq!(r.me(), was);
    assert!(r.w.facts.iter().any(|f| f.kind == "crime"));
    assert!(!r.no().is_empty());
    // Far from there and some minutes later there is another one.
    let far = r.w.region.geo.point(&r.w.terrain, 4700.0, 3650.0, 1.6);
    r.w.set_person(&[far[0], far[1], far[2], 0.0, 0.0, 0.0, 0.0]);
    r.run(270.0);
    assert_eq!(r.w.region.aid.phase, Phase::Idle);
    assert!(r.w.region.aid.man.is_none());
}

/// Nothing on the shelf comes from nowhere: a sold spare leaves a hole, a
/// crate out of the store fills the holes, without a crate they stay.
#[test]
fn the_shelf_lives_on_crates() {
    let mut w = World::new(1);
    w.aid_tick(0.0);
    let d = w.region.aid.data.shelf.clone();
    let sum = |w: &World| w.region.aid.shelf.cells.values().sum::<i64>();
    assert_eq!(sum(&w), 21 * d.start);
    let store = |w: &World| w.net_milli(&d.node, &d.good);
    let (full, had) = (sum(&w), store(&w));
    for _ in 0..d.start {
        w.shelf_take("garage", "wheel/fuse", "продано").unwrap();
    }
    let no = w.shelf_take("garage", "wheel/fuse", "продано").unwrap_err();
    assert!(
        no.contains("предохранитель") && no.contains("пусто"),
        "{no}"
    );
    w.t += d.every_s + 1.0;
    w.shelf_tick();
    assert_eq!(store(&w), had - (d.units * 1000.0) as i64);
    assert_eq!(sum(&w), full - d.start + d.gives);
    assert!(w.shelf_have("garage", "wheel/fuse") > 0);
    // The store is empty: the hole stays, and the shelf says that it waits.
    let left = w.net_stock(&d.node, &d.good);
    w.net_take(&d.node, &d.good, left, "нет металла").unwrap();
    while w.shelf_take("garage", "gun/worm", "продано").is_ok() {}
    w.t += 500.0;
    w.shelf_tick();
    assert_eq!(w.shelf_have("garage", "gun/worm"), 0);
    assert_eq!(w.shelf_json()["waits"], true);
    // The plant sells out of its own store.
    let parts = w.net_milli("works", "parts");
    w.shelf_take("works", "cooler/fuse", "продано").unwrap();
    assert_eq!(w.net_milli("works", "parts"), parts - 33);
}
