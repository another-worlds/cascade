//! The mechanisms: the data, then every kind of unit opened, mended and shut
//! by the acts that a player's hand makes.
use super::super::data::RegionData;
use super::super::forge::data::ForgeData;
use super::super::vehicle::part_names;
use super::*;
use crate::mvp::math::dist;

/// Two to five motions, no two mechanisms with the same ones, plain words for
/// each; every machine of the table has a mechanism, every unit a seat.
#[test]
fn every_mechanism_opens_its_own_way() {
    let (n, f) = (NodesData::load(), ForgeData::load());
    let mut seen: Vec<Vec<&str>> = Vec::new();
    for (id, k) in &n.kinds {
        let m = f
            .machines
            .get(id)
            .unwrap_or_else(|| panic!("{id}: no machine"));
        let motions: usize = k.steps.iter().map(|s| s.n).sum();
        assert!((2..=5).contains(&motions), "{id}: {motions} motions");
        let way: Vec<&str> = k.steps.iter().map(|s| s.id.as_str()).collect();
        for old in &seen {
            assert!(
                way.iter().all(|w| !old.contains(w)),
                "{id}: a step of another mechanism in {way:?}"
            );
        }
        seen.push(way);
        for s in &k.steps {
            assert!(s.n >= 1 && s.s > 0.2 && s.s < 2.5, "{id}/{}", s.id);
            assert!(!s.name.is_empty() && !s.open.is_empty() && !s.shut.is_empty());
            assert_eq!(s.power != Power::Any, !s.why.is_empty(), "{id}/{}", s.id);
        }
        assert!(
            k.steps.iter().any(|s| s.power != Power::Any),
            "{id}: the power means nothing to it"
        );
        assert!(!k.power.open.is_empty() && !k.power.shut.is_empty() && k.power.s > 0.0);
        assert!(!k.lock.name.is_empty() && !k.lock.open.is_empty() && k.lock.s > 0.0);
        for at in ["a", "b"] {
            assert!(
                k.reads.get(at).is_some_and(|d| *d <= k.steps.len()),
                "{id}/{at}"
            );
        }
        for u in &m.units {
            assert!(
                k.units.get(&u.id).is_some_and(|x| x.open <= k.steps.len()),
                "{id}: {}",
                u.id
            );
        }
        // The reading is possible before the power must go.
        let dead = k.steps.iter().position(|s| s.power == Power::Off);
        for (at, d) in &k.reads {
            assert!(
                dead.is_none_or(|i| *d <= i),
                "{id}/{at}: only behind a dead step"
            );
        }
    }
    assert!(n.kinds.len() >= 7);
}

/// The eyes of a person who stands before a part, vehicle-local.
fn before(n: &NodesData, kind: &str, d: &VehicleDef, part: &str) -> V3 {
    let a = n.at(kind, d, part).unwrap();
    let yaw = match wheel_of(d.wheels.len(), part) {
        Some(k) => -90.0 * d.wheels[k][0].signum(),
        None => n.places[kind][part].yaw,
    }
    .to_radians();
    [a[0] - yaw.sin() * 1.3, 1.65, a[2] - yaw.cos() * 1.3]
}

/// Every part of every vehicle has its place on the outside of the body, apart
/// from the others, and a standing person reaches it from the ground.
#[test]
fn every_part_has_a_place_of_its_own_within_reach() {
    let (n, r) = (NodesData::load(), RegionData::load());
    for (kind, d) in &r.vehicles {
        let names = part_names(d);
        let at: Vec<(&str, V3)> = names
            .iter()
            .map(|p| {
                let a = n.at(kind, d, p);
                (*p, a.unwrap_or_else(|| panic!("{kind}: no place for {p}")))
            })
            .collect();
        for (i, (p, a)) in at.iter().enumerate() {
            assert!(a[0].abs() <= d.wid * 0.5 + 0.25, "{kind}/{p}: {a:?}");
            assert!(a[2].abs() <= d.len * 0.5 + 0.25, "{kind}/{p}: {a:?}");
            assert!((0.2..2.3).contains(&a[1]), "{kind}/{p}: {a:?}");
            for (q, b) in &at[..i] {
                let gap = dist(*a, *b);
                assert!(gap > 0.45, "{kind}: {p} and {q} are {gap:.2} m apart");
            }
            let eye = before(&n, kind, d, p);
            let far = dist(*a, eye);
            assert!(
                far < super::super::forge::repair::REACH,
                "{kind}/{p}: {far:.1} m"
            );
            let out = |k: usize, half: f64| eye[k].abs() > half + 0.2;
            assert!(
                out(0, d.wid * 0.5) || out(2, d.len * 0.5),
                "{kind}/{p}: one would stand inside the body at {eye:?}"
            );
        }
    }
}

/// A hand at one broken unit of a vehicle.
struct Hand {
    w: World,
    id: String,
    car: usize,
    part: String,
    eye: V3,
    machine: String,
}

impl Hand {
    /// A vehicle far from every workshop with that part broken.
    fn at(kind: &str, livery: &str, part: &str) -> Hand {
        let mut w = World::new(1);
        let i = w.fleet_spawn(kind, livery, "pereval", 0.0, 900.0, 0.0);
        w.region.fleet.cars[i].parts.insert(part.into(), 18);
        let d = w.fleet_def(i).cloned().unwrap();
        let l = before(&w.region.forge.data.nodes, kind, &d, part);
        let eye = w.region.fleet.cars[i].to_system(l);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let machine = if part.starts_with("wheel") {
            "wheel"
        } else {
            part
        };
        Hand {
            id: format!("{}/{part}", w.region.fleet.cars[i].id),
            car: i,
            part: part.into(),
            eye,
            machine: machine.into(),
            w,
        }
    }
    fn go(&mut self, kind: &str, mut a: Value) -> Value {
        a["kind"] = json!(format!("forge_repair_{kind}"));
        a["id"] = json!(self.id);
        a["actor_pos"] = json!(self.eye);
        self.w.act(&a)
    }
    fn yes(&mut self, kind: &str, a: Value) -> Value {
        let r = self.go(kind, a.clone());
        assert_eq!(r["ok"], true, "{} {kind} {a}: {r}", self.id);
        r
    }
    /// Refused, with a word for the player, and nothing has moved.
    fn no(&mut self, kind: &str, a: Value) -> String {
        let was = self.case();
        let r = self.go(kind, a.clone());
        assert_eq!(r["ok"], false, "{} {kind} {a}: {r}", self.id);
        assert_eq!(self.case(), was, "{} {kind} {a} moved something", self.id);
        let why = r["reason"].as_str().unwrap_or_default().to_string();
        assert!(!why.is_empty(), "{r}");
        why
    }
    fn case(&self) -> super::super::forge::repair::Repair {
        let all = &self.w.region.forge.repairs;
        all.iter().find(|r| r.id == self.id).cloned().unwrap()
    }
    fn node(&self) -> NodeDef {
        self.w.region.forge.data.nodes.node(&self.machine).clone()
    }
    /// The next motion, with the power as it asks.
    fn motion(&mut self, back: bool) {
        let (n, r) = (self.node(), self.case());
        let s = &n.steps[n.next(&r.steps, back).unwrap()];
        let live = match s.power {
            Power::Any => r.live,
            Power::Off => false,
            Power::On => true,
        };
        if live != r.live {
            // The other way round it does not yield, and says why.
            assert_eq!(self.no("step", json!({"back": back})), s.why);
            self.yes("power", json!({"on": live}));
        }
        self.yes("step", json!({"step": s.id, "back": back}));
    }
    fn deep(&mut self, steps: usize) {
        while self.node().done(&self.case().steps) < steps {
            self.motion(false);
        }
    }
    /// Shut to the last motion, the power on.
    fn shut(&mut self) {
        while !self.node().shut(&self.case().steps) {
            self.motion(true);
        }
        if !self.case().live {
            self.yes("power", json!({"on": true}));
        }
    }
    /// The cause that the two instruments and the printed table name.
    fn read(&mut self) -> String {
        let mut v = [0; 2];
        for (k, at) in ["a", "b"].into_iter().enumerate() {
            let need = self.node().reads[at];
            if need > 0 && self.node().done(&self.case().steps) < need {
                self.no("measure", json!({"at": at}));
            }
            self.deep(need);
            v[k] = self.yes("measure", json!({"at": at}))["value"]
                .as_i64()
                .unwrap();
        }
        let m = &self.w.region.forge.data.machines[&self.machine];
        let c = m.causes.iter().find(|c| (c.a, c.b) == (v[0], v[1]));
        c.unwrap().id.clone()
    }
    /// A unit out of its seat, its lock turned first.
    fn pull(&mut self, unit: &str) -> bool {
        let seat = self.node().seat(unit);
        if self.node().done(&self.case().steps) < seat {
            self.no("pull", json!({"unit": unit}));
        }
        self.deep(seat);
        if self.case().live {
            self.no("pull", json!({"unit": unit}));
            self.yes("power", json!({"on": false}));
        }
        let m = &self.w.region.forge.data.machines[&self.machine];
        let turns = m.units.iter().find(|u| u.id == unit).unwrap().bolts;
        for _ in self.case().bolts..turns {
            self.no("pull", json!({"unit": unit}));
            self.yes("bolt", json!({}));
        }
        self.yes("pull", json!({"unit": unit}))["bad"] == true
    }
    fn run(&mut self, s: f64) {
        for _ in 0..(s / 0.5).ceil() as usize {
            self.w.t += 0.5;
            self.w.forge_tick(0.5);
        }
    }
    fn health(&self) -> i64 {
        self.w.region.fleet.cars[self.car].part(&self.part)
    }
    fn kit(&self) -> i64 {
        let car = &self.w.region.fleet.cars[self.car];
        let f = &self.w.region.forge;
        let full = f.data.repair.kit[&car.kind];
        f.kits.get(&car.id).copied().unwrap_or(full)
    }
    fn money(&self) -> i64 {
        self.w.econ.accounts.values().sum()
    }
}

/// One unit of every kind on the vehicles that carry it.
const EACH: [(&str, &str, &str); 9] = [
    ("truck", "cargo", "battery"),
    ("truck", "water", "cooler"),
    ("rover", "civil", "wheel_fr"),
    ("rover", "civil", "steer"),
    ("buggy", "rust", "motor"),
    ("buggy", "rust", "gun"),
    ("apc", "army", "computer"),
    ("apc", "army", "gun"),
    ("truck", "cargo", "wheel_ml"),
];

/// The motions go in their order and no other way, back they go reversed;
/// nothing is reached through a shut mechanism, nothing shuts over an empty
/// seat, and it is tested and patched only shut.
#[test]
fn the_motions_go_in_their_order_and_back() {
    for (kind, livery, part) in EACH {
        let mut h = Hand::at(kind, livery, part);
        h.yes("look", json!({}));
        let n = h.node();
        let last = n.steps.last().unwrap().id.clone();
        let first = n.steps[0].id.clone();
        assert!(
            h.no("step", json!({"step": last}))
                .contains(&n.steps[0].open)
        );
        h.no("step", json!({"back": true}));
        h.no("bolt", json!({}));
        // In.
        let mut order: Vec<String> = Vec::new();
        while !h.case().open {
            let k = n.next(&h.case().steps, false).unwrap();
            order.push(n.steps[k].id.clone());
            h.motion(false);
            h.no("test", json!({}));
            h.no("patch", json!({}));
        }
        assert_eq!(order.len(), n.steps.iter().map(|s| s.n).sum::<usize>());
        h.no("step", json!({}));
        // An empty seat holds it open and keeps the current away.
        let deep = h.w.region.forge.data.machines[&h.machine]
            .units
            .iter()
            .max_by_key(|u| u.bolts)
            .unwrap()
            .id
            .clone();
        h.pull(&deep);
        h.no("pull", json!({"unit": deep}));
        h.no("step", json!({"back": true}));
        h.no("power", json!({"on": true}));
        h.yes("put", json!({"unit": deep, "how": "old"}));
        h.no("put", json!({"unit": deep, "how": "old"}));
        // Back, the last motion first.
        if first != last {
            h.no("step", json!({"step": first, "back": true}));
        }
        while !n.shut(&h.case().steps) {
            let k = n.next(&h.case().steps, true).unwrap();
            assert_eq!(Some(n.steps[k].id.clone()), order.pop());
            h.motion(true);
            assert_eq!(h.case().bolts, 0, "the lock falls to");
        }
        assert!(order.is_empty());
        assert_eq!(h.health(), 18, "it was only opened and shut");
        assert_eq!(h.money(), 0);
    }
}

/// Every kind is mended by its two readings: one spare leaves the vehicle's
/// kit, no money moves, a good unit that was looked at goes back, and a wrong
/// spare is spent for nothing.
#[test]
fn every_kind_is_mended_by_its_readings_and_no_part_is_lost() {
    for (kind, livery, part) in EACH {
        let mut h = Hand::at(kind, livery, part);
        let kit = h.kit();
        let things = h.w.region.person.things.len();
        let purse = h.w.econ.accounts["player"];
        h.yes("look", json!({}));
        let bad = h.read();
        let units: Vec<String> = h.w.region.forge.data.machines[&h.machine]
            .units
            .iter()
            .map(|u| u.id.clone())
            .collect();
        let good = units.iter().find(|u| **u != bad).unwrap().clone();
        assert!(!h.pull(&good), "{part}: {good} is whole");
        h.yes("put", json!({"unit": good}));
        assert_eq!(h.kit(), kit - 1);
        h.shut();
        h.yes("test", json!({}));
        h.no("step", json!({}));
        h.run(3.5);
        assert_eq!(h.health(), 18, "{part}: a wrong spare mends nothing");
        assert!(h.pull(&bad), "{part}: {bad} is the cause");
        h.yes("put", json!({"unit": bad}));
        assert_eq!(h.kit(), kit - 2);
        h.shut();
        h.yes("test", json!({}));
        h.run(3.5);
        assert_eq!(h.health(), 100, "{part}");
        assert!(h.w.region.forge.repairs.iter().all(|r| r.id != h.id));
        assert_eq!(h.w.region.person.things.len(), things);
        assert_eq!(h.w.econ.accounts["player"], purse);
        assert_eq!(h.money(), 0);
    }
}

/// \`open\` makes all that is left at once and stops where the machine does not
/// yield; a test ends when the power is cut.
#[test]
fn the_old_act_opens_everything_and_a_cut_ends_the_test() {
    let mut h = Hand::at("truck", "cargo", "battery");
    h.yes("look", json!({}));
    let r = h.go("open", json!({"open": true}));
    assert_eq!(r["ok"], false, "{r}");
    assert_eq!(h.case().steps, [2, 0], "both latches, then the current");
    h.yes("power", json!({"on": false}));
    h.yes("open", json!({"open": true}));
    assert!(h.case().open);
    h.yes("open", json!({"open": false}));
    assert_eq!(h.case().steps, [0, 0]);
    h.no("test", json!({}));
    h.yes("power", json!({"on": true}));
    h.yes("test", json!({}));
    h.yes("power", json!({"on": false}));
    assert_eq!(h.case().test, None);
}

/// The steering and the ring of the gun get worse with their drives, and a
/// blow finds them where they sit.
#[test]
fn a_blow_finds_the_drive_that_sits_there() {
    let mut w = World::new(1);
    let i = w.fleet_spawn("buggy", "rust", "raiders", 0.0, 900.0, 0.0);
    let d = w.fleet_def(i).cloned().unwrap();
    let mut hit = |l: V3| {
        let c = &mut w.region.fleet.cars[i];
        c.hull = d.hull;
        c.parts.values_mut().for_each(|p| *p = 100);
        let at = c.to_system(l);
        w.fleet_hit(i, d.armour + 20, at, "проверка");
        let c = &w.region.fleet.cars[i];
        let hurt = c.parts.iter().find(|(_, h)| **h < 100).unwrap();
        hurt.0.clone()
    };
    let pivot = d.turret.as_ref().unwrap().pivot;
    assert_eq!(hit([d.wid * 0.5, pivot[1], pivot[2]]), "gun");
    assert_eq!(hit([0.0, d.hei * 0.3, -d.len * 0.5]), "steer");
    assert_eq!(hit([0.0, d.hei * 0.6, -d.len * 0.5]), "cooler");
    assert_eq!(hit([0.0, d.hei * 0.4, d.len * 0.5]), "battery");
    assert_eq!(hit([d.wid * 0.5, d.hei * 0.5, 0.0]), "motor");
}

/// Before every kind of broken unit there is a start of the debugger.
#[test]
fn the_debugger_stands_one_before_every_kind() {
    let mut w = World::new(1);
    // The one from the roadside comes here at once: its wheel waits no more.
    w.squads_setup("story_convoy", "mend").unwrap().unwrap();
    let mut seen = Vec::new();
    for s in STAGES {
        let r = w.nodes_setup("story_forge", s).unwrap().unwrap();
        let (car, part) = (r["car"].as_str().unwrap(), r["part"].as_str().unwrap());
        let i = w.fleet_index(car).unwrap();
        assert_eq!(w.region.fleet.cars[i].part(part), 18);
        let d = w.fleet_def(i).cloned().unwrap();
        let kind = w.region.fleet.cars[i].kind.clone();
        let l = before(&w.region.forge.data.nodes, &kind, &d, part);
        let eye = w.region.fleet.cars[i].to_system(l);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        let id = format!("{car}/{part}");
        let r = w.act(&json!({"kind": "forge_repair_look", "id": id, "actor_pos": eye}));
        assert_eq!(r["ok"], true, "{s}: {r}");
        assert!(w.region.squads.convoy.phase.is_empty());
        assert_eq!(
            w.region
                .fleet
                .cars
                .iter()
                .filter(|c| c.name == STAND && !c.hidden)
                .count(),
            1,
            "the last one is gone"
        );
        seen.push(w.region.forge.repairs.last().unwrap().machine.clone());
    }
    seen.sort();
    seen.dedup();
    assert_eq!(seen.len(), w.region.forge.data.nodes.kinds.len());
    assert!(w.nodes_setup("story_prison", STAGES[0]).is_none());
}
