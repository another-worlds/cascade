//! One breakdown of the rover from the box to the green strip, as a player's
//! hands do it: the case is carried, nothing works without it, the adviser
//! weighs what it is told, and a healthy machine opens like a broken one.
use super::*;

/// A person at the left side of a rover far from every workshop.
struct Man {
    w: World,
    car: usize,
    id: String,
    eye: V3,
}

impl Man {
    fn at(health: i64) -> Man {
        let mut w = World::new(1);
        let i = w.fleet_spawn("rover", "civil", "player", 0.0, 900.0, 0.0);
        let c = &mut w.region.fleet.cars[i];
        c.locked = false;
        c.parts.insert("cooler".into(), health);
        let (id, eye) = (c.id.clone(), c.to_system([-2.0, 1.5, 1.0]));
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        Man { w, car: i, id, eye }
    }
    fn act(&mut self, kind: &str, mut a: Value) -> Value {
        a["kind"] = json!(kind);
        a["actor_pos"] = json!(self.eye);
        self.w.act(&a)
    }
    fn yes(&mut self, kind: &str, a: Value) -> Value {
        let r = self.act(kind, a.clone());
        assert_eq!(r["ok"], true, "{kind} {a}: {r}");
        r
    }
    fn no(&mut self, kind: &str, a: Value) -> String {
        let r = self.act(kind, a.clone());
        assert_eq!(r["ok"], false, "{kind} {a}: {r}");
        r["reason"].as_str().unwrap().to_string()
    }
    fn part(&self) -> String {
        format!("{}/cooler", self.id)
    }
    fn fix(&mut self, kind: &str, mut a: Value) -> Value {
        a["id"] = json!(self.part());
        self.yes(&format!("forge_repair_{kind}"), a)
    }
    fn fix_no(&mut self, kind: &str, mut a: Value) -> String {
        a["id"] = json!(self.part());
        self.no(&format!("forge_repair_{kind}"), a)
    }
    fn run(&mut self, s: f64) {
        for _ in 0..(s / 0.25).ceil() as usize {
            self.w.t += 0.25;
            self.w.forge_tick(0.25);
        }
    }
    fn case(&self) -> Option<Value> {
        let id = self.part();
        let l = self.w.repair_json();
        l.as_array()
            .unwrap()
            .iter()
            .find(|r| r["id"] == json!(id))
            .cloned()
    }
    fn health(&self) -> i64 {
        self.w.region.fleet.cars[self.car].part("cooler")
    }
    /// Out of the box, down on the ground beside the machine, unfolded.
    fn kit(&mut self) -> String {
        let car = json!({"car": self.id});
        let r = self.yes("diag_box", car);
        let kit = r["kit"].as_str().unwrap().to_string();
        self.yes("thing_take", json!({"thing": kit}));
        let at = self.w.region.fleet.cars[self.car].to_system([-1.6, 0.2, 1.3]);
        self.yes("thing_drop", json!({"pos": at, "yaw": 0.0}));
        self.yes("diag_open", json!({"kit": kit, "on": true}));
        kit
    }
    fn open(&mut self) {
        self.fix("power", json!({"on": false}));
        for _ in 0..3 {
            self.fix("step", json!({}));
        }
    }
    fn shut(&mut self) {
        for _ in 0..3 {
            self.fix("step", json!({"back": true}));
        }
        self.fix("power", json!({"on": true}));
    }
}

#[test]
fn the_data_fits_the_machines_and_the_vehicles() {
    let (g, f) = (Diag::load(), super::super::forge::data::ForgeData::load());
    let r = super::super::data::RegionData::load();
    let kit = &r.things[&g.data.kit.thing];
    for (kind, b) in &g.data.boxes {
        let d = &r.vehicles[kind];
        assert!(b.p[0].abs() <= d.wid / 2.0 + 0.1 && b.p[2].abs() <= d.len / 2.0 + 0.1);
        assert!(b.size[0] * 100.0 > kit.cm as f64, "{kind}: the case fits");
    }
    // A machine under a cover is on a vehicle with a box, and has a code.
    for (kind, parts) in &f.nodes.places {
        for (part, _) in parts.iter().filter(|(_, p)| p.house) {
            assert!(g.data.boxes.contains_key(kind), "{kind}");
            assert!(g.data.codes.contains_key(part), "{part}");
        }
    }
    for (id, c) in &g.data.codes {
        let m = &f.machines[id];
        assert!(!c.code.is_empty() && !c.sign.is_empty() && !c.drive.is_empty());
        assert_eq!(c.causes.values().map(|o| o.prior).sum::<i64>(), 100, "{id}");
        for x in &m.causes {
            let o = &c.causes[&x.id];
            assert!(!o.why.is_empty());
            for a in &c.ask.answers {
                assert!(o.eye.contains_key(&a.id), "{id}/{}: {}", x.id, a.id);
            }
            assert_eq!(o.eye.values().sum::<i64>(), 100, "{id}/{}", x.id);
            // The code is no answer: it names no unit.
            let sign = c.sign.to_lowercase();
            assert!(
                !m.units
                    .iter()
                    .any(|u| sign.contains(&u.name.to_lowercase()))
            );
        }
    }
    assert_eq!(shares(&[1, 1, 1]), vec![34, 33, 33]);
    assert_eq!(shares(&[0, 0]), vec![0, 0]);
}

/// The whole way: nothing is measured with bare hands, the case is a thing
/// with one place, the right spare mends, the machine checks itself.
#[test]
fn a_hot_rover_is_mended_with_the_case_from_its_box() {
    let mut m = Man::at(18);
    assert_eq!(m.case().unwrap()["code"], "О-21");
    // Before anybody touched it the glass shows what is wrong, and the program
    // has its first opinion.
    let first = m.case().unwrap();
    assert!(!first["cause"].as_str().unwrap().is_empty());
    assert_eq!(first["advice"].as_array().unwrap().len(), 3);
    assert!(m.fix_no("measure", json!({"at": "a"})).contains("кейс"));
    assert!(m.fix_no("patch", json!({})).contains("кейс"));
    let kit = m.kit();
    assert_eq!(m.case().unwrap()["desk"], json!(kit));
    assert_eq!(m.case().unwrap()["cause"], first["cause"]);
    // Unfolded it does not leave its place, and there is one case in the car.
    assert!(
        m.no("thing_take", json!({"thing": kit}))
            .contains("сложите")
    );
    let id = m.id.clone();
    m.yes("diag_box", json!({"car": id, "on": false}));
    assert_eq!(
        m.yes("diag_box", json!({"car": id, "on": true}))["kit"],
        Value::Null
    );
    let grams = |m: &Man| m.w.thing(&kit).unwrap().g();
    let was = grams(&m);
    // What the probes read points at one cause.
    m.fix("measure", json!({"at": "a"}));
    m.fix("measure", json!({"at": "b"}));
    let v = m.case().unwrap();
    let best = v["advice"][0].clone();
    assert!(best["share"].as_i64().unwrap() >= 90, "{v}");
    assert_eq!(best["unit"], v["cause"]);
    assert_eq!(
        v["advice"]
            .as_array()
            .unwrap()
            .iter()
            .map(|x| x["share"].as_i64().unwrap())
            .sum::<i64>(),
        100
    );
    let unit = best["unit"].as_str().unwrap().to_string();
    m.open();
    while m.act("forge_repair_pull", json!({"id": m.part(), "unit": unit}))["ok"] == false {
        m.fix("bolt", json!({}));
    }
    assert_eq!(m.fix("put", json!({"unit": unit}))["from"], "kit");
    assert_eq!(m.w.thing(&kit).unwrap().module.unwrap()["spares"][&unit], 0);
    // The current comes back over the shut cover: it checks itself.
    m.shut();
    assert!(m.case().unwrap()["test"].is_number());
    m.run(3.5);
    assert_eq!(m.health(), 100);
    assert!(m.case().is_none());
    assert_eq!(m.w.diag_json()["cleared"][&id]["code"], "О-21");
    m.run(61.0);
    assert!(m.w.diag_json()["cleared"][&id].is_null());
    // Home again.
    m.yes("diag_open", json!({"kit": kit, "on": false}));
    m.yes("thing_take", json!({"thing": kit}));
    m.yes("diag_stow", json!({"car": id}));
    assert_eq!(grams(&m), was);
    m.yes("diag_box", json!({"car": id, "on": false}));
    assert!(m.no("thing_take", json!({"thing": kit})).contains("ящик"));
}

/// A wrong guess costs its spare, the code stays, the measured values too.
#[test]
fn a_guess_costs_a_spare_and_the_code_stays() {
    let mut m = Man::at(18);
    let kit = m.kit();
    let cause = m.case().map(|v| v["cause"].clone());
    m.open();
    let cause = m.case().map(|v| v["cause"].clone()).or(cause).unwrap();
    let wrong = if cause == "fuse" { "filter" } else { "fuse" };
    assert_eq!(m.fix("pull", json!({"unit": wrong}))["bad"], false);
    m.fix("put", json!({"unit": wrong}));
    m.shut();
    m.run(3.5);
    let v = m.case().unwrap();
    assert_eq!(
        (v["passed"].clone(), v["code"].clone()),
        (json!(false), json!("О-21"))
    );
    assert_eq!((v["a"].clone(), v["b"].clone()), (Value::Null, Value::Null));
    assert_eq!(m.health(), 18);
    // The program takes note: the unit that was changed in vain is out of question.
    let list = v["advice"].as_array().unwrap();
    let vain = list.iter().find(|x| x["unit"] == wrong).unwrap();
    assert!(vain["share"].as_i64().unwrap() <= 2, "{vain}");
    m.open();
    m.fix("pull", json!({"unit": wrong}));
    assert!(
        m.fix_no("put", json!({"unit": wrong}))
            .contains("пополните")
    );
    m.fix("put", json!({"unit": wrong, "how": "old"}));
    assert!(
        m.no("diag_fill", json!({"kit": kit, "unit": wrong}))
            .contains("мастерской")
    );
}

/// The program believes what it is told: a wrong answer leads it astray, the
/// probes bring it back.
#[test]
fn the_adviser_weighs_what_it_is_told() {
    let mut m = Man::at(18);
    let id = m.part();
    assert!(
        m.no("diag_answer", json!({"id": id, "answer": "runs"}))
            .contains("кейс")
    );
    m.kit();
    m.yes("diag_answer", json!({"id": id, "answer": "runs"}));
    let first = |m: &Man| m.case().unwrap()["advice"][0].clone();
    assert_eq!(first(&m)["unit"], "sensor");
    m.yes("diag_answer", json!({"id": id, "answer": "stands"}));
    assert_eq!(first(&m)["unit"], "fuse");
    let k =
        m.w.region
            .forge
            .repairs
            .iter()
            .position(|r| r.id == id)
            .unwrap();
    m.w.region.forge.repairs[k].cause = "filter".into();
    m.fix("measure", json!({"at": "a"}));
    m.fix("measure", json!({"at": "b"}));
    assert_eq!(first(&m)["unit"], "filter", "the probes outweigh the eyes");
}

/// A machine that is well opens in the same way; shut and live again nothing
/// is left of it, and nobody is told that something was mended.
#[test]
fn a_healthy_machine_opens_when_one_wants() {
    let mut m = Man::at(100);
    assert!(m.case().is_none());
    m.open();
    let v = m.case().unwrap();
    assert_eq!(
        (v["code"].clone(), v["cause"].clone()),
        (json!(""), json!(""))
    );
    assert_eq!(v["advice"], json!([]));
    m.run(5.0);
    assert!(m.case().is_some(), "an open cover stays open");
    // It breaks while it stands open.
    m.w.region.fleet.cars[m.car]
        .parts
        .insert("cooler".into(), 20);
    m.run(0.5);
    assert_ne!(m.case().unwrap()["cause"], "");
    m.w.fleet_fix(m.car, "cooler", 80);
    m.run(0.5);
    assert_eq!(m.case().unwrap()["cause"], "");
    m.shut();
    m.run(3.5);
    assert!(m.case().is_none());
    assert!(!m.w.facts.iter().any(|f| f.kind == "repair_done"));
}

/// The other mechanisms of the same rover are as they were.
#[test]
fn the_other_machines_do_not_ask_for_the_case() {
    let mut m = Man::at(100);
    let id = format!("{}/wheel_rl", m.id);
    assert!(
        m.no("forge_repair_look", json!({"id": id}))
            .contains("исправно")
    );
    m.w.region.fleet.cars[m.car]
        .parts
        .insert("wheel_rl".into(), 18);
    m.yes("forge_repair_look", json!({"id": id}));
}

/// A locked car keeps its box, and the starts of the debugger stand.
#[test]
fn a_locked_car_keeps_its_box_and_the_starts_stand() {
    let mut m = Man::at(18);
    m.w.region.fleet.cars[m.car].locked = true;
    let car = json!({"car": m.id});
    assert!(m.no("diag_box", car).contains("заперт"));
    for _ in 0..2 {
        for stage in STAGES {
            let r = m.w.diag_setup("diag", stage).unwrap().unwrap();
            let id = r["car"].as_str().unwrap();
            let i = m.w.fleet_index(id).unwrap();
            assert_eq!(m.w.region.fleet.cars[i].part("cooler"), 18);
            let kits =
                m.w.region
                    .person
                    .things
                    .iter()
                    .filter(|t| t.kind == "diagkit");
            assert_eq!(kits.count(), usize::from(*stage == "rover_cooler_kit"));
            if *stage == "rover_cooler_kit" {
                let at = m.w.repair_pos(id, "cooler").unwrap();
                assert!(m.w.diag_desk(at).is_some(), "the cables reach");
            }
        }
    }
}
