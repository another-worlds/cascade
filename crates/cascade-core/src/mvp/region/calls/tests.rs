//! The trucks that break down: how often, who mends them, what it costs and
//! whom; and a player who does not go the straight way.
use super::*;

/// The world's clock for `s` seconds.
fn run(w: &mut World, s: f64, dt: f64) {
    for _ in 0..(s / dt).ceil() as usize {
        w.t += dt;
        w.vehicle_tick(dt);
        w.net_tick(dt);
        w.forge_tick(dt);
        w.squads_tick(dt);
        w.aid_tick(dt);
        w.calls_tick(dt);
        w.story_tick(dt);
    }
}

fn at_home(w: &mut World) {
    let f = &w.places.get("settlement").unwrap().frame;
    let p = f.to_system([-14.8, 1.7, 336.6]);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}

fn count(w: &World, kind: &str) -> usize {
    w.facts.iter().filter(|f| f.kind == kind).count()
}

/// Two hours without the player: trucks break now and then, never for good.
#[test]
fn the_district_lives_with_it() {
    for seed in [1, 6] {
        two_hours(seed);
    }
}

fn two_hours(seed: u64) {
    let mut w = World::new(seed);
    at_home(&mut w);
    let mut open: BTreeMap<String, (f64, String)> = BTreeMap::new();
    let mut log = Vec::new();
    let (mut n, mut offered) = (0, 0);
    for _ in 0..7200 {
        run(&mut w, 1.0, 0.25);
        for c in w.region.calls.list.iter().filter(|c| c.leaves.is_none()) {
            let at = w.fleet_at(w.fleet_index(&c.truck).unwrap()).0;
            assert!(c.man.is_none() || gap(at, c.at) < 1.0, "it drives: {c:?}");
            assert!(w.t - c.t < 2100.0, "nobody comes: {c:?}");
        }
        let jobs = w.calls_json()["jobs"].as_array().unwrap().len();
        offered += usize::from(jobs > 0);
        for c in &w.region.calls.list {
            if !open.contains_key(&c.id) {
                n += 1;
                let what = format!("{} {} {} on {} for {}", c.id, c.truck, c.part, c.road, c.to);
                open.insert(c.id.clone(), (w.t, what));
            }
        }
        let l = &w.region.calls.list;
        let gone: Vec<String> = (open.keys())
            .filter(|k| !l.iter().any(|c| c.id == **k))
            .cloned()
            .collect();
        for k in gone {
            let (t, what) = open.remove(&k).unwrap();
            log.push(format!("{:.0} +{:.0} {what}", t, w.t - t));
        }
    }
    eprintln!("{n} calls\n{}\nleft {open:?}", log.join("\n"));
    eprintln!(
        "trips {}, aid {}, home {}",
        count(&w, "net_trip"),
        count(&w, "aid_call"),
        count(&w, "aid_done")
    );
    assert_eq!(w.econ.money_sum(), 0);
    assert!((10..=36).contains(&n), "{n}");
    // The boards have work more often than not, even in the first hours (over a day 88 to 92 %
    // of the time, in the first three hours of eight worlds 70 to 88 %). It was more with 0.03
    // breaks per kilometre, but the district stood without iron and titanium then.
    eprintln!("a job for {offered} s of 7200");
    assert!(offered > 3600, "{offered} s of 7200");
}

/// A player on the road with a case, by a truck that stands.
struct Hand {
    w: World,
    car: usize,
    truck: String,
    part: String,
    kit: String,
    eye: V3,
}

impl Hand {
    fn at(stage: &str) -> Hand {
        let mut w = World::new(1);
        w.aid_tick(0.0);
        let r = w.calls_setup("calls", stage).unwrap().unwrap();
        let truck = r["truck"].as_str().unwrap().to_string();
        let mut h = Hand {
            car: w.fleet_index(&truck).unwrap(),
            part: w.region.calls.list[0].part.clone(),
            kit: r["kit"].as_str().unwrap_or("").into(),
            eye: [0.0; 3],
            truck,
            w,
        };
        h.away();
        h
    }
    fn stand(&mut self, eye: V3) {
        self.eye = eye;
        (self.w).set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        self.run(0.5);
    }
    /// Beside the truck, but not at the machine.
    fn away(&mut self) {
        let e = self.w.region.fleet.cars[self.car].to_system([-5.0, 1.6, 7.0]);
        self.stand(e);
    }
    fn go(&mut self) {
        let p = walk::before(&self.w, self.car, &self.part);
        let e = self.w.region.geo.point(&self.w.terrain, p[0], p[1], 1.6);
        self.stand(e);
    }
    fn run(&mut self, s: f64) {
        run(&mut self.w, s, 0.25);
    }
    fn act(&mut self, kind: &str, mut a: Value) -> Value {
        a["kind"] = json!(kind);
        a["actor_pos"] = json!(self.eye);
        let r = self.w.act(&a);
        self.run(0.75);
        r
    }
    fn yes(&mut self, kind: &str, a: Value) -> Value {
        let r = self.act(kind, a.clone());
        assert_eq!(r["ok"], true, "{kind} {a}: {r}");
        r
    }
    fn call(&self) -> Option<&Call> {
        self.w
            .region
            .calls
            .list
            .iter()
            .find(|c| c.truck == self.truck)
    }
    fn mark(&self) -> &'static str {
        self.w
            .calls_stands(self.w.region.calls.of(&self.truck).unwrap())
    }
    fn todo(&self) -> String {
        self.w
            .calls_next(self.w.region.calls.of(&self.truck).unwrap())
            .0
    }
    fn me(&self) -> i64 {
        self.w.econ.accounts["player"]
    }
    fn hub(&self) -> i64 {
        self.w.econ.accounts.get("n:hub").copied().unwrap_or(0)
    }
    /// The case, unfolded where its cables reach the machine.
    fn set_case(&mut self) {
        let def = self.w.fleet_def(self.car).unwrap().clone();
        let c = &self.w.region.fleet.cars[self.car];
        let nodes = &self.w.region.forge.data.nodes;
        let (at, _) = nodes.desk(&c.kind, &def, &self.part).unwrap();
        let pos = c.to_system(at);
        self.w.thing_move(&self.kit, TLoc::World { pos, yaw: 0.0 });
        self.w.diag_write(&self.kit, |m| m["open"] = json!(true));
        self.go();
    }
    fn fill(&mut self) {
        let m = machine_of(&self.part).to_string();
        let units = self.w.region.forge.data.machines[&m].units.clone();
        let l: Vec<String> = units
            .iter()
            .take(3)
            .map(|u| format!("{m}/{}", u.id))
            .collect();
        self.w.diag_write(&self.kit, |m| m["nests"] = json!(l));
    }
    /// Mended by hands that know what to do.
    fn mend(&mut self) {
        let id = format!("{}/{}", self.truck, self.part);
        let d = self.w.region.aid.data.call.clone();
        for _ in 0..90 {
            let _ = self.w.aid_hand(&id, self.eye, &d);
            self.run(1.0);
            if self.w.region.fleet.cars[self.car].part(&self.part) >= 60 {
                return;
            }
        }
        panic!("{id}: {:?}", self.w.repair_json());
    }
    fn heard(&self, id: &str) -> bool {
        // His words up to the first thing that they fill in.
        let words = &self.w.region.calls.data.lines[id];
        let head: String = words.chars().take_while(|c| *c != '{').collect();
        (self.w.facts.iter()).any(|f| {
            f.kind == "message"
                && f.data["text"]
                    .as_str()
                    .is_some_and(|t| t.starts_with(&head))
        })
    }
}

/// The straight way: the case at the machine, mended, paid as told, it drives
/// on, the load comes and he says so.
#[test]
fn it_is_mended_and_the_load_comes() {
    let mut h = Hand::at("road");
    let (was, hub) = (h.me(), h.hub());
    let c = h.call().unwrap().clone();
    assert!(c.units > 0, "{c:?}");
    assert_eq!(h.mark(), "case");
    // Its seat is empty, but nobody drives it away.
    let door = h.w.region.fleet.cars[h.car].to_system([-2.2, 1.6, -2.6]);
    let no =
        h.w.act(&json!({"kind": "vehicle_enter", "actor_pos": door, "car": h.truck, "seat": 0}));
    assert!(
        no["reason"].as_str().unwrap().contains("водитель ждёт"),
        "{no}"
    );
    h.run(8.0);
    assert!(h.heard("hello"));
    h.set_case();
    assert_eq!(h.mark(), "work");
    h.mend();
    h.run(1.0);
    assert_eq!(h.me(), was + c.pay);
    assert_eq!(h.hub(), hub - c.pay);
    assert!(h.heard("done"));
    let at = h.w.fleet_at(h.car).0;
    h.away();
    h.run(40.0);
    assert!(h.call().is_none());
    assert!(gap(at, h.w.fleet_at(h.car).0) > 60.0, "it drives on");
    let t = h.w.t;
    while !h.heard("thanks") {
        h.run(5.0);
        assert!(h.w.t - t < 900.0, "the load never came");
    }
    assert_eq!(h.w.econ.money_sum(), 0);
}

/// The same minutes, nobody mends: the receiver has less and asks more.
#[test]
fn an_unmended_truck_is_felt_by_the_receiver() {
    let day = |mend: bool| {
        let mut h = Hand::at("road");
        h.w.region.calls.data.wait_s = 1e9;
        h.w.region.calls.data.self_s = 1e9;
        // No other truck breaks meanwhile.
        h.w.region.calls.data.per_km = 0.0;
        let c = h.call().unwrap().clone();
        if mend {
            h.set_case();
            h.mend();
        }
        h.away();
        let t = 700.0 - h.w.t;
        h.run(t);
        let (have, price) = (h.w.net_stock(&c.to, &c.good), h.w.net_price(&c.to, &c.good));
        (c, have, price)
    };
    let (c, have, price) = day(true);
    let (_, less, more) = day(false);
    eprintln!(
        "{} x{} to {}: {have:.1} at {price}, without {less:.1} at {more}",
        c.good, c.units, c.to
    );
    assert!(less < have - c.units as f64 * 0.5, "{less} {have}");
    assert!(more > price, "{more} {price}");
}

/// The network pays the garage's man out of its own account, and what he did
/// not need goes back there.
#[test]
fn nobody_comes_and_the_garage_does() {
    let mut h = Hand::at("board");
    at_home(&mut h.w);
    let me = h.me();
    let t = h.w.t;
    while count(&h.w, "aid_done") == 0 {
        h.run(1.0);
        assert!(h.w.t - t < 900.0, "{:?}", h.call());
    }
    assert!(h.w.t - t > h.w.region.calls.data.wait_s);
    h.run(60.0);
    assert!(h.call().is_none());
    assert_eq!(h.me(), me);
    assert_eq!(count(&h.w, "call_paid"), 0);
    assert_eq!(h.w.econ.money_sum(), 0);
}

/// Not even the garage: the driver winds a tape round it, limps to the dock
/// and is mended there for the network's money.
#[test]
fn not_even_the_garage() {
    let mut h = Hand::at("board");
    at_home(&mut h.w);
    h.w.region.aid.shelf.cells.values_mut().for_each(|n| *n = 0);
    h.w.region.aid.data.shelf.gives = 0;
    let t = h.w.t;
    while !h.w.region.calls.limps.contains(&h.truck) {
        h.run(1.0);
        assert!(h.w.t - t < 1200.0, "{:?}", h.call());
    }
    assert!(h.w.t - t >= h.w.region.calls.data.self_s);
    let mut top: f64 = 0.0;
    while h.w.region.calls.limps.contains(&h.truck) {
        h.run(1.0);
        top = top.max(h.w.region.fleet.cars[h.car].v.abs());
        assert!(h.w.t - t < 3600.0);
    }
    assert!(top < h.w.region.calls.data.limp + 0.5, "{top}");
    assert_eq!(h.w.region.fleet.cars[h.car].part(&h.part), 100);
    assert_eq!(h.w.econ.money_sum(), 0);
}

/// What is paid for what: a tape, a mending without the job, one's own shots.
#[test]
fn the_pay_is_for_what_was_done() {
    let d = Calls::load().data;
    let mut h = Hand::at("road");
    let (was, pay) = (h.me(), h.call().unwrap().pay);
    h.set_case();
    let id = json!(format!("{}/{}", h.truck, h.part));
    let mut n = 0;
    while h.act("forge_repair_patch", json!({"id": id}))["ok"] == false {
        h.act("forge_repair_step", json!({"id": id}));
        n += 1;
        assert!(n < 12);
    }
    h.run(h.w.region.forge.data.repair.patch_s + 3.0);
    assert_eq!(h.me(), was + pay * d.pay.tape / 100);
    assert!(h.heard("tape"));

    let mut h = Hand::at("road");
    h.w.region.calls.list[0].status = "open".into();
    let was = h.me();
    h.set_case();
    h.mend();
    h.run(1.0);
    assert_eq!(h.me(), was + d.pay.helped + pay / 2);
    assert!(h.heard("helped"));

    let mut h = Hand::at("road");
    h.w.region.calls.list[0].blame = true;
    let was = h.me();
    h.set_case();
    h.mend();
    h.run(1.0);
    assert_eq!(h.me(), was);
    assert!(h.heard("blame"));
}

/// Taken at the garage with its rover: the mechanic lays the right spares into
/// the case, off the shelf and for their price, and it is ready in seconds.
#[test]
fn the_garage_makes_a_rover_ready() {
    let mut h = Hand::at("board");
    let id = h.call().unwrap().id.clone();
    let p =
        h.w.places
            .get("garage")
            .unwrap()
            .frame
            .to_system([-10.5, 1.6, -7.6]);
    h.stand(p);
    let price = h.w.calls_json()["jobs"][0]["ready"].as_i64().unwrap();
    let cells = |h: &Hand| h.w.region.aid.shelf.cells.values().sum::<i64>();
    let (was, shelf) = (h.me(), cells(&h));
    let r = h.act("call_take", json!({"id": id, "ready": true, "wrist": true}));
    assert_eq!(r["ok"], false, "not over the wristband: {r}");
    h.yes("call_take", json!({"id": id, "ready": true}));
    assert_eq!(h.me(), was - price);
    assert_eq!(h.mark(), "kit", "not at once");
    h.run(h.w.region.calls.data.ready_s + 1.0);
    assert_eq!(h.mark(), "go");
    assert!(h.heard("ready"));
    assert_eq!(
        cells(&h),
        shelf - 3 + 3,
        "three off it, the cooling's back onto it"
    );
    let i = h.w.fleet_index("v_rover1").unwrap();
    assert!(h.w.region.fleet.cars[i].rented);
    assert_eq!(h.w.econ.money_sum(), 0);
    // Out of the cab through the open door, without sitting down.
    let c = &h.w.region.fleet.cars[i];
    let eye = c.to_system([-1.75, 1.65, 0.1]);
    h.stand(eye);
    h.yes("cabin_take", json!({"car": "v_rover1", "hold": "dock"}));
    assert_eq!(h.w.thing_in_hand().unwrap().kind, "diagkit");
}

/// Where the player stands changes no chance: neither of a break nor of a raid
/// (Alex, 2026-12-25 and 26). The road, the load and the past of a truck do.
#[test]
fn where_the_player_is_counts_for_nothing() {
    let mut w = World::new(1);
    at_home(&mut w);
    let mut seen = 0;
    for _ in 0..40 {
        run(&mut w, 30.0, 0.25);
        for t in w.net_trucks() {
            let far = w.calls_chance(&t);
            if far <= 0.0 {
                continue;
            }
            let at = w.region.fleet.cars[t.idx].pos;
            w.set_person(&[at[0], at[1], at[2], 0.0, 0.0, 0.0, 0.0]);
            assert_eq!(w.calls_chance(&t), far, "beside {}", t.id);
            w.region.person.eyes = None;
            assert_eq!(w.calls_chance(&t), far, "nobody at {}", t.id);
            at_home(&mut w);
            seen += 1;
        }
    }
    assert!(seen > 100, "{seen} looks");
    // The causes: an empty truck, half a load, a truck that has been through
    // much, a lonely road.
    let mut t = (w.net_trucks().into_iter())
        .find(|t| w.calls_chance(t) > 0.0)
        .unwrap();
    (t.road, t.s, t.units) = ("r1".into(), 1_000.0, 6);
    let full = w.calls_chance(&t);
    t.units = 3;
    let half = w.calls_chance(&t);
    t.units = 0;
    assert!(full > half && half > w.calls_chance(&t));
    t.units = 6;
    t.road = "r5".into();
    assert!(w.calls_chance(&t) > full * 1.5, "a lonely side road");
    t.road = "r1".into();
    w.calls_worn(&t.id);
    let worn = w.calls_chance(&t);
    assert!(worn > full);
    for _ in 0..50 {
        w.calls_worn(&t.id);
    }
    assert!(w.calls_chance(&t) < full * 3.0, "it has a bound");
}

/// The breaks are over the whole district, the player at the garage or not,
/// and nobody has to be in the world at all.
#[test]
fn they_break_all_over_the_district() {
    for nobody in [false, true] {
        let mut w = World::new(1);
        let g = w.places.get("garage").unwrap().frame.clone();
        let p = g.to_system([-10.5, 1.6, -7.6]);
        w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
        run(&mut w, 1.0, 0.25);
        if nobody {
            w.region.person.eyes = None;
        }
        let home = w.region.geo.xz(g.origin);
        let (mut ids, mut roads, mut near) = (BTreeSet::new(), BTreeSet::new(), 0);
        for _ in 0..14_400 {
            run(&mut w, 1.0, 0.25);
            for c in &w.region.calls.list {
                if ids.insert(c.id.clone()) {
                    roads.insert(c.road.clone());
                    near += usize::from(gap(c.at, home) < 2_300.0);
                }
            }
        }
        let n = ids.len();
        eprintln!("nobody {nobody}: {n} breaks, {near} near the garage, on {roads:?}");
        // Chance: 22 and 24 on one computer, 19 and 21 on another (the last
        // digits of the sums differ). The least goes with `per_km`: 12 for 0.018.
        assert!((12..=60).contains(&n), "{n}");
        assert!(roads.len() >= 6, "{roads:?}");
        assert!(near * 2 < n, "{near} of {n} near the garage");
    }
}

/// The boards say where it stands, what waits on it, how long and how far.
#[test]
fn the_boards_have_the_whole_district() {
    let mut w = World::new(1);
    at_home(&mut w);
    let (mut jobs, mut busy) = (0, 0);
    for _ in 0..720 {
        run(&mut w, 10.0, 0.25);
        let v = w.calls_json();
        for j in v["jobs"].as_array().unwrap() {
            let r = &j["road"];
            if r["road"] == "во дворе" {
                continue;
            }
            jobs += 1;
            let since = r["since"].as_f64().unwrap();
            assert!((0.0..2_100.0).contains(&(w.t - since)), "{r}");
            for b in ["garage", "works", "hub"] {
                let (m, x) = (r["ways"][b].as_f64().unwrap(), j["x"].as_f64().unwrap());
                let at = [x, j["z"].as_f64().unwrap()];
                let from = (w.region.data.node(b)).map_or_else(
                    || w.region.geo.xz(w.places.get(b).unwrap().frame.origin),
                    |n| n.gate,
                );
                let line = gap(from, at);
                assert!(
                    m > line * 0.95 && m < line * 3.0 + 900.0,
                    "{b}: {m} by road, {line} straight"
                );
            }
        }
        busy += v["busy"].as_array().unwrap().len();
    }
    assert!(
        jobs > 300 && busy > 0,
        "{jobs} jobs, {busy} with a man on the way"
    );
    assert_eq!(w.econ.money_sum(), 0);
}

/// Taken with the driver himself: he says what is to be done, and says it
/// again to who asks.
#[test]
fn the_driver_gives_the_job_too() {
    let mut h = Hand::at("road");
    h.w.region.calls.list[0].status = "open".into();
    h.run(9.0);
    assert!(h.heard("wait") && !h.heard("hello"));
    let id = h.call().unwrap().id.clone();
    let far = h.act("call_talk", json!({"id": id}));
    assert_eq!(far["ok"], false);
    let m = h.call().unwrap().man.clone().unwrap();
    let up = h.w.region.geo.axes(m.at[0], m.at[1]);
    h.stand([0, 1, 2].map(|k| m.pos[k] + up.1[k] * 1.6 + up.0[k] * 1.5));
    h.yes("call_talk", json!({"id": id}));
    assert_eq!(h.call().unwrap().status, "taken");
    assert!(h.heard("hello"));
    h.set_case();
    h.stand([0, 1, 2].map(|k| m.pos[k] + up.1[k] * 1.6 + up.0[k] * 1.5));
    assert_eq!(h.yes("call_talk", json!({"id": id}))["word"], "work");
}

/// Taken at the board of the garage, one at a time; given back; let go by.
#[test]
fn the_job_is_taken_and_given_back() {
    let mut h = Hand::at("board");
    let id = h.call().unwrap().id.clone();
    let no = h.act("call_take", json!({"id": id}));
    assert_eq!(no["ok"], false, "far from every board: {no}");
    let p =
        h.w.places
            .get("garage")
            .unwrap()
            .frame
            .to_system([-10.5, 1.6, -7.6]);
    h.stand(p);
    h.yes("call_take", json!({"id": id}));
    assert_eq!(h.act("call_take", json!({"id": id}))["ok"], false);
    let j = h.w.calls_json()["jobs"][0].clone();
    assert_eq!(j["status"], "taken");
    // He has no case at all; then a rover with the one in its cab.
    assert_eq!(h.mark(), "kit");
    let i = h.w.fleet_index("v_rover1").unwrap();
    h.w.region.fleet.cars[i].rented = true;
    assert_eq!(h.mark(), "spares");
    h.w.region.calls.list[0].part = "cooler".into();
    assert_eq!(h.mark(), "go", "the factory lays the cooling's into it");
    h.w.region.calls.list[0].part = "battery".into();
    let rep = h.w.law_rep_of(&h.w.region.calls.data.org);
    h.yes("call_drop", json!({"id": id}));
    assert!(h.w.law_rep_of(&h.w.region.calls.data.org) < rep);
    h.yes("call_take", json!({"id": id, "wrist": true}));
    h.run(h.w.region.calls.data.hold_s + 2.0);
    assert!(h.call().is_none_or(|c| c.status != "taken"));
}

/// Every place where he can be with a case has its task and its word.
#[test]
fn from_every_place_there_is_a_word() {
    let mut h = Hand::at("wrong");
    let says = |h: &mut Hand, mark: &str, line: &str| {
        assert_eq!(h.mark(), mark, "{}", h.todo());
        let head = h.w.region.calls.data.todo[mark].clone();
        let head: String = head.chars().take_while(|c| *c != '{').collect();
        assert!(h.todo().starts_with(&head), "{}", h.todo());
        assert!(!h.todo().contains('{'));
        let t = h.w.t;
        while !h.heard(line) {
            h.run(0.5);
            assert!(h.w.t - t < 40.0, "{mark}: silent");
        }
    };
    says(&mut h, "case", "hello");
    h.w.thing_move(&h.kit.clone(), TLoc::Hand);
    says(&mut h, "carry", "carry");
    // Put down at the other side.
    let c = &h.w.region.fleet.cars[h.car];
    let pos = c.to_system([2.2, 0.1, 6.0]);
    h.w.thing_move(&h.kit.clone(), TLoc::World { pos, yaw: 0.0 });
    says(&mut h, "far", "far");
    h.set_case();
    says(&mut h, "wrong", "spares");
    h.fill();
    says(&mut h, "work", "work");
    // Far from there, with the right spares and without.
    h.w.diag_write(&h.kit.clone(), |m| m["open"] = json!(false));
    h.w.thing_move(&h.kit.clone(), TLoc::Hand);
    at_home(&mut h.w);
    assert_eq!(h.mark(), "go");
    h.w.diag_write(&h.kit.clone(), |m| m["nests"] = json!(["", "", ""]));
    assert_eq!(h.mark(), "spares");
    let d = Calls::load().data;
    let known: BTreeSet<&str> = [
        "kit", "case", "carry", "far", "wrong", "work", "go", "spares",
    ]
    .into();
    assert_eq!(
        d.todo.keys().map(String::as_str).collect::<BTreeSet<_>>(),
        known
    );
    for k in &d.knocks {
        assert!(d.sides.contains_key(&k.part), "{}", k.part);
        let def = h.w.fleet_def(h.car).unwrap();
        let nodes = &h.w.region.forge.data.nodes;
        assert!(nodes.desk("truck", def, &k.part).is_some(), "{}", k.part);
    }
}

/// The spares off the shelf: paid by the difference, nothing from nowhere.
#[test]
fn the_shelf_fills_the_case() {
    let mut h = Hand::at("wrong");
    let at = h.w.spot("garage", "garage_spares").unwrap().1;
    let up = h.w.places.get("garage").unwrap().frame.y;
    let eye = [0, 1, 2].map(|i| at[i] + up[i] * 1.6);
    h.w.diag_write(&h.kit.clone(), |m| m["open"] = json!(false));
    let sum = |h: &Hand| {
        let kit = h.w.thing(&h.kit).unwrap();
        let nests =
            h.w.diag_nests(&kit)
                .iter()
                .filter(|n| !n.is_empty())
                .count() as i64;
        h.w.region.aid.shelf.cells.values().sum::<i64>() + nests
    };
    h.stand(eye);
    let no = h.act("shelf_buy", json!({"machine": "cooler"}));
    assert!(no["reason"].as_str().unwrap().contains("кейс"), "{no}");
    h.w.thing_move(&h.kit.clone(), TLoc::Hand);
    let (was, all) = (h.me(), sum(&h));
    let r = h.yes("shelf_buy", json!({"machine": "cooler"}));
    assert_eq!(r["n"], 3);
    assert_eq!(h.me(), was - r["paid"].as_i64().unwrap());
    assert_eq!(sum(&h), all);
    assert_eq!(h.mark(), "go");
    assert_eq!(
        h.act("shelf_buy", json!({"machine": "cooler"}))["ok"],
        false
    );
    // One of another machine, and an empty cell.
    h.yes("shelf_buy", json!({"machine": "battery", "unit": "cell"}));
    assert_eq!(sum(&h), all);
    h.w.region.aid.shelf.cells.insert("steer/fuse".into(), 0);
    let no = h.act("shelf_buy", json!({"machine": "steer"}));
    assert_eq!(no["ok"], false);
    assert_eq!(sum(&h), all - h.w.region.aid.data.shelf.start);
    assert_eq!(h.w.econ.money_sum(), 0);
}

/// He is a man like the others: he can be hurt, and nobody is paid then.
#[test]
fn the_driver_can_be_hurt() {
    let mut h = Hand::at("road");
    // One breakdown at a time: the same truck may meet another stone.
    h.w.region.calls.data.per_km = 0.0;
    let m = h.call().unwrap().man.clone().unwrap();
    let ax = h.w.region.geo.axes(m.at[0], m.at[1]);
    let o = [0, 1, 2].map(|k| m.pos[k] + ax.1[k] * 1.2 + ax.0[k] * 4.0);
    let d = [0, 1, 2].map(|k| -ax.0[k]);
    let (_, target) = h.w.calls_ray(o, d, 20.0).unwrap();
    h.w.region_hit(&target, 100, m.pos, "player");
    assert!(h.w.calls_lies(&target));
    assert!(count(&h.w, "crime") > 0);
    let was = h.me();
    h.set_case();
    h.mend();
    h.run(4.0);
    assert!(h.me() <= was);
    // It does not drive off by itself: it stands while he is there.
    let at = h.w.fleet_at(h.car).0;
    h.away();
    h.run(60.0);
    assert!(gap(at, h.w.fleet_at(h.car).0) < 1.0 && h.call().is_some());
    assert!(h.w.calls_json()["jobs"].as_array().unwrap().is_empty());
    at_home(&mut h.w);
    h.run(40.0);
    assert!(h.call().is_none() && gap(at, h.w.fleet_at(h.car).0) > 30.0);
    assert_eq!(h.w.econ.money_sum(), 0);
}

/// A player who does whatever comes to his mind: there is always a task, and
/// from wherever he is the truck can be mended.
#[test]
fn from_every_turn_it_can_be_mended() {
    for seed in 1..=12u64 {
        let stage = if seed % 2 == 0 { "wrong" } else { "road" };
        let mut h = Hand::at(stage);
        h.w.region.calls.data.wait_s = 1e9;
        h.w.region.calls.data.self_s = 1e9;
        // One breakdown at a time: the same truck may meet another stone.
        h.w.region.calls.data.per_km = 0.0;
        let mut x = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1;
        let mut dice = |n: u64| {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            x % n
        };
        let id = json!(format!("{}/{}", h.truck, h.part));
        let mut log: Vec<u64> = Vec::new();
        for _ in 0..70 {
            if h.call().is_none_or(|c| c.leaves.is_some()) {
                break;
            }
            let unit = ["fuse", "filter", "sensor"][dice(3) as usize];
            let what = dice(15);
            log.push(what);
            match what {
                0 => h.away(),
                1 => h.go(),
                2 => {
                    h.w.diag_write(&h.kit.clone(), |m| m["open"] = json!(false));
                    h.w.thing_move(&h.kit.clone(), TLoc::Hand);
                }
                3 => h.set_case(),
                4 => {
                    let c = &h.w.region.fleet.cars[h.car];
                    let pos = c.to_system([2.4, 0.1, -3.0]);
                    h.w.thing_move(&h.kit.clone(), TLoc::World { pos, yaw: 0.0 });
                }
                5 => drop(h.act("forge_repair_measure", json!({"id": id, "at": "a"}))),
                6 => drop(h.act("forge_repair_measure", json!({"id": id, "at": "b"}))),
                7 => drop(h.act("forge_repair_step", json!({"id": id}))),
                8 => drop(h.act("forge_repair_step", json!({"id": id, "back": true}))),
                9 => drop(h.act("forge_repair_power", json!({"id": id, "on": dice(2) == 0}))),
                10 => drop(h.act("forge_repair_pull", json!({"id": id, "unit": unit}))),
                11 => {
                    let how = ["old", "new"][dice(2) as usize];
                    drop(h.act(
                        "forge_repair_put",
                        json!({"id": id, "unit": unit, "how": how}),
                    ));
                }
                12 => {
                    let call = h.w.region.calls.list[0].id.clone();
                    let kind = ["call_drop", "call_take"][dice(2) as usize];
                    drop(h.act(kind, json!({"id": call, "wrist": true})));
                }
                13 => drop(h.act("forge_repair_bolt", json!({"id": id}))),
                _ => h.run(10.0),
            }
            if h.call().is_some_and(|c| c.leaves.is_none()) {
                let t = h.todo();
                assert!(!t.is_empty() && !t.contains('{'), "{seed}: {t} {log:?}");
            }
        }
        if h.call().is_some_and(|c| c.leaves.is_none()) {
            h.fill();
            h.set_case();
            h.mend();
        }
        h.away();
        h.run(45.0);
        assert!(h.call().is_none(), "{seed}: {:?} {log:?}", h.call());
        assert!(count(&h.w, "call_paid") == 1, "{seed}: {log:?}");
        assert_eq!(h.w.econ.money_sum(), 0);
    }
}

/// Alex, 25 December: he took the fuse out of the battery of somebody's truck,
/// and it drove on. Now it stands, the driver says so, it is damage to another's
/// property, and when nobody is at it any more he puts the fuse back himself.
#[test]
fn a_fuse_out_of_a_strangers_battery() {
    let mut h = Hand::at("board");
    h.w.region.calls.data.per_km = 0.0;
    // Mended first: a truck like any other, on its way.
    h.w.fleet_fix(h.car, &h.part.clone(), 100);
    h.w.region.calls.list.clear();
    h.w.net_truck_stop(&h.truck.clone(), true);
    h.part = "battery".into();
    h.run(4.0);
    assert!(h.call().is_none());
    h.go();
    let id = json!(format!("{}/battery", h.truck));
    let r = h.act("forge_repair_power", json!({"id": id, "on": false}));
    assert_eq!(r["ok"], true, "{r}");
    let k =
        h.w.region
            .forge
            .repairs
            .iter()
            .position(|r| r.car == h.truck)
            .unwrap();
    h.w.region.forge.repairs[k]
        .units
        .insert("fuse".into(), "out".into());
    let crimes = h.w.facts.iter().filter(|f| f.kind == "crime").count();
    assert!(crimes > 0, "it is seen: {:?}", h.w.region.law.status);
    h.w.net_truck_stop(&h.truck.clone(), false);
    let at = h.w.fleet_at(h.car).0;
    h.run(40.0);
    assert!(
        gap(at, h.w.fleet_at(h.car).0) < 0.5,
        "without its fuse it stands"
    );
    assert!(!h.w.fleet_able(h.car).power);
    assert!(h.heard("pulled"));
    assert!(
        h.w.calls_json()["jobs"].as_array().unwrap().is_empty(),
        "no job of it"
    );
    let was = h.me();
    h.away();
    h.run(45.0);
    assert!(h.heard("restored"));
    assert!(gap(at, h.w.fleet_at(h.car).0) > 20.0, "and on he goes");
    assert!(h.me() <= was, "nobody pays for that");
}
