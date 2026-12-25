//! One breakdown of the rover from the cab to the green strip, as a player's
//! hands do it (the cooling; every other machine goes the same way in
//! nodes/tests.rs): the case is carried, nothing works without it, the adviser
//! weighs what it is told, and a healthy machine opens like a broken one.
use super::super::super::economy::Loc;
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
    /// In the seat (`true`) or beside the machine again, as the page tells it.
    fn sit(&mut self, on: bool) {
        let c = &self.w.region.fleet.cars[self.car];
        let (door, seat, side) = ([-1.4, 1.5, -0.1], [-0.42, 1.42, -0.12], [-2.0, 1.5, 1.0]);
        let (from, to) = if on { (door, seat) } else { (seat, side) };
        let (from, to) = (c.to_system(from), c.to_system(to));
        let see = |w: &mut World, e: V3| w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
        self.eye = from;
        see(&mut self.w, from);
        if on {
            let car = json!({"car": self.id, "seat": 0});
            self.yes("vehicle_enter", car);
        } else {
            self.yes("vehicle_leave", json!({}));
        }
        self.eye = to;
        see(&mut self.w, to);
    }
    /// From its place between the seats, down on the ground beside the
    /// machine, unfolded.
    fn kit(&mut self) -> String {
        self.sit(true);
        let r = self.yes("cabin_take", json!({"car": self.id, "hold": "dock"}));
        let kit = r["thing"].as_str().unwrap().to_string();
        self.sit(false);
        let at = self.w.region.fleet.cars[self.car].to_system([-1.6, 0.2, 1.3]);
        self.yes("thing_drop", json!({"pos": at, "yaw": 0.0}));
        self.yes("diag_open", json!({"kit": kit, "on": true}));
        kit
    }
    fn open(&mut self) {
        self.fix("power", json!({"on": false}));
        while self.case().is_none_or(|v| v["open"] == false) {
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
    assert!(r.things.contains_key(&g.data.kit.thing));
    let holds = super::super::cabin::Cabin::load().data.holds;
    // Every vehicle carries a case, every machine of it has a code of its own.
    for (kind, parts) in &f.nodes.places {
        let has = |h: &super::super::cabin::HoldDef| h.gives == g.data.kit.thing;
        assert!(holds[kind].values().any(has), "{kind}");
        for part in parts.keys() {
            assert!(g.data.codes.contains_key(part), "{part}");
        }
    }
    let codes: std::collections::BTreeSet<&str> =
        g.data.codes.values().map(|c| c.code.as_str()).collect();
    assert_eq!(codes.len(), g.data.codes.len());
    assert!(g.data.codes.contains_key(&g.data.stock));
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
fn a_hot_rover_is_mended_with_the_case_from_its_cab() {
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
    assert!(m.w.cabin_json()["cars"][&id]["dock"].is_null());
    let grams = |m: &Man| m.w.thing(&kit).unwrap().g();
    let was = grams(&m);
    // The sockets are under the wing; it goes up under current, the valves do
    // not. What the probes read points at one cause.
    assert!(m.fix_no("measure", json!({"at": "a"})).contains("крыло"));
    m.fix("step", json!({"step": "wing"}));
    assert!(m.fix_no("step", json!({})).contains("помпу"));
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
    let nests = |m: &Man| m.w.thing(&kit).unwrap().module.unwrap()["nests"].clone();
    let left = nests(&m);
    let left = left.as_array().unwrap();
    assert_eq!(left.iter().filter(|n| *n == "").count(), 1);
    assert!(!left.contains(&json!(format!("cooler/{unit}"))));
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
    m.sit(true);
    m.yes("cabin_put", json!({"car": id, "hold": "dock"}));
    assert_eq!(grams(&m), was);
    assert_eq!(m.w.cabin_json()["cars"][&id]["dock"]["id"], json!(kit));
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
            .contains("мастерской")
    );
    m.fix("put", json!({"unit": wrong, "how": "old"}));
    assert!(
        m.no(
            "diag_fill",
            json!({"kit": kit, "machine": "cooler", "nest": 0})
        )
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
    m.fix("step", json!({}));
    m.fix("measure", json!({"at": "a"}));
    m.fix("measure", json!({"at": "b"}));
    assert_eq!(first(&m)["unit"], "filter", "the probes outweigh the eyes");
}

/// The current may come back before the cover: the machine checks itself when
/// the last of the two is done, and only when something new is in it.
#[test]
fn it_checks_itself_when_the_cover_comes_down_over_a_new_unit() {
    let mut m = Man::at(18);
    m.kit();
    m.fix("step", json!({}));
    m.fix("step", json!({"back": true}));
    assert!(m.case().unwrap()["test"].is_null(), "nothing new is in it");
    m.fix("step", json!({}));
    m.fix("power", json!({"on": false}));
    // The dry unit comes out over open valves, the wet ones do not.
    assert!(
        m.fix_no("pull", json!({"unit": "filter"}))
            .contains("вентиль")
    );
    m.fix("pull", json!({"unit": "fuse"}));
    m.fix("put", json!({"unit": "fuse"}));
    m.fix("power", json!({"on": true}));
    assert!(m.case().unwrap()["test"].is_null(), "the cover is up");
    m.fix("step", json!({"back": true}));
    assert!(m.case().unwrap()["test"].is_number());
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

/// A spare is one thing: a fuse of the cooling does not mend the battery, and
/// far from a workshop there is only the tape. In a workshop the nest gets
/// the other machine's unit for what it costs more.
#[test]
fn the_nests_hold_the_units_of_one_machine() {
    let mut m = Man::at(100);
    m.w.region.fleet.cars[m.car]
        .parts
        .insert("battery".into(), 18);
    let c = &m.w.region.fleet.cars[m.car];
    let at = c.to_system([1.7, 0.3, 1.2]);
    m.eye = c.to_system([2.0, 1.5, 1.0]);
    let eye = m.eye;
    m.w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    let full = m.w.diag_full(&m.id);
    let loc = TLoc::World { pos: at, yaw: 0.0 };
    let kit = m.w.thing_make("diagkit", json!({"module": full}), loc);
    m.yes("diag_open", json!({"kit": kit, "on": true}));
    let id = format!("{}/battery", m.id);
    m.yes("forge_repair_power", json!({"id": id, "on": false}));
    m.yes("forge_repair_open", json!({"id": id, "open": true}));
    m.yes("forge_repair_pull", json!({"id": id, "unit": "fuse"}));
    let put = json!({"id": id, "unit": "fuse"});
    assert!(m.no("forge_repair_put", put).contains("мастерской"));
    let fill = |nest: usize| json!({"kit": kit, "machine": "battery", "nest": nest});
    assert!(m.no("diag_fill", fill(0)).contains("мастерской"));
    // The same vehicle before the gate of the works.
    let r = m.w.diag_setup("diag", "rover_battery").unwrap().unwrap();
    let (car, kit) = (r["car"].as_str().unwrap(), r["kit"].clone());
    let i = m.w.fleet_index(car).unwrap();
    m.eye = m.w.region.fleet.cars[i].to_system([2.0, 1.5, 1.0]);
    let eye = m.eye;
    m.w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    let have = m.w.econ.accounts["player"];
    let fill = |machine: &str, nest: usize| json!({"kit": kit, "machine": machine, "nest": nest});
    assert!(m.no("diag_fill", fill("battery", 0)).contains("на месте"));
    assert_eq!(m.yes("diag_fill", fill("cooler", 0))["paid"], 0, "8 for 5");
    assert_eq!(m.yes("diag_fill", fill("battery", 0))["paid"], 3, "5 for 8");
    assert_eq!(m.w.econ.accounts["player"], have - 3);
    assert_eq!(m.w.econ.accounts.values().sum::<i64>(), 0);
    m.no("diag_fill", fill("power_block", 0));
    m.no("diag_fill", fill("battery", 3));
}

/// The starts of the debugger stand, one after another: every machine of every
/// vehicle once, the cables of the case reach it and its spares are in the nests.
#[test]
fn the_starts_stand() {
    let mut m = Man::at(100);
    // The one from the roadside comes here at once: its wheel waits no more.
    m.w.squads_setup("story_convoy", "mend").unwrap().unwrap();
    let mut seen = std::collections::BTreeSet::new();
    for stage in STAGES.iter().chain(&STAGES[..2]) {
        let r = m.w.diag_setup("diag", stage).unwrap().unwrap();
        assert!(m.w.region.squads.convoy.phase.is_empty());
        let id = r["car"].as_str().unwrap();
        let i = m.w.fleet_index(id).unwrap();
        let named = m.w.region.fleet.cars.iter();
        let there = named.filter(|c| c.name == STAND && !c.hidden).count();
        assert_eq!(there, 1, "the last one is gone");
        let kits =
            m.w.region
                .person
                .things
                .iter()
                .filter(|t| t.kind == "diagkit");
        let drive = *stage == "drive";
        assert_eq!(kits.count(), usize::from(!drive));
        // What rides in a cab is told to who is near it.
        let e = m.w.region.fleet.cars[i].to_system([-1.4, 1.5, 0.0]);
        m.w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
        let cab = m.w.cabin_json()["cars"][id].clone();
        assert_eq!(cab["dock"].is_null(), !drive);
        let part = r["part"].as_str().unwrap_or("cooler");
        assert_eq!(m.w.region.fleet.cars[i].part(part), 18, "{stage}");
        if drive {
            assert_eq!(cab["rack"]["kind"], "carbine");
            continue;
        }
        let at = m.w.repair_pos(id, part).unwrap();
        let t =
            m.w.diag_desk(at)
                .unwrap_or_else(|| panic!("{stage}: the cables"));
        assert_eq!(
            t.module.as_ref().unwrap()["nests"],
            json!(m.w.diag_set(machine_of(part)))
        );
        let kind = &m.w.region.fleet.cars[i].kind;
        assert!(seen.insert((kind.clone(), machine_of(part).to_string())) || STAGES[1] == *stage);
    }
    let all: usize =
        m.w.region
            .forge
            .data
            .nodes
            .places
            .values()
            .map(|p| p.len())
            .sum();
    assert_eq!(seen.len(), all, "a start before every machine");
}

/// The case stands on the vehicle itself, with its tripod or without: it is
/// within reach of the machine, goes where the vehicle goes, keeps it from
/// being driven off and does not vanish with it.
#[test]
fn the_case_stands_on_the_vehicle() {
    let mut m = Man::at(18);
    m.sit(true);
    let r = m.yes("cabin_take", json!({"car": m.id, "hold": "dock"}));
    let kit = r["thing"].as_str().unwrap().to_string();
    m.sit(false);
    let level = json!([1.0, 0.0, 0.0, 0.0]);
    let on = |car: &str, pos: V3, turn: &Value| json!({"car": car, "pos": pos, "turn": turn});
    let bed = [-0.3, 0.82, 1.3];
    // Not in the air beside it, not on a slope, not from afar.
    m.no("diag_stand", on(&m.id.clone(), [-2.0, 0.8, 1.3], &level));
    let steep = json!([0.9, 0.0, 0.0, (1.0f64 - 0.81).sqrt()]);
    assert!(
        m.no("diag_stand", on(&m.id.clone(), bed, &steep))
            .contains("съедет")
    );
    m.no("diag_stand", on(&m.id.clone(), [0.0, 0.94, -1.9], &level));
    // Not into the crate in that cell; the crate goes to another vehicle.
    let cell = |car: &str| Loc::Car {
        car: car.into(),
        cell: 0,
    };
    let crate_ = m.w.tare_own("modules", cell(&m.id));
    assert!(
        m.no("diag_stand", on(&m.id.clone(), bed, &level))
            .contains("занято")
    );
    m.w.move_item(&crate_, cell("v_truck2"));
    m.yes("diag_stand", on(&m.id.clone(), bed, &level));
    m.yes("diag_open", json!({"kit": kit, "on": true, "legs": false}));
    let t = m.w.thing(&kit).unwrap();
    assert_eq!(t.module.as_ref().unwrap()["legs"], false);
    let j = m.w.person_json();
    let shown = (j["world"].as_array().unwrap().iter()).find(|t| t["id"] == json!(kit));
    assert_eq!(shown.unwrap()["on"]["car"], json!(m.id));
    // Its cables reach the machine, open it is not taken, folded it is.
    assert_eq!(m.case().unwrap()["desk"], json!(kit));
    m.fix("step", json!({}));
    m.fix("measure", json!({"at": "a"}));
    m.fix("step", json!({"back": true}));
    m.no("thing_take", json!({"thing": kit}));
    // It goes where the vehicle goes.
    let was = m.w.thing_pos(&m.w.thing(&kit).unwrap()).unwrap();
    m.w.region.fleet.cars[m.car].pos[0] += 3.0;
    let now = m.w.thing_pos(&m.w.thing(&kit).unwrap()).unwrap();
    assert!((dist(was, now) - 3.0).abs() < 1e-6);
    m.w.region.fleet.cars[m.car].pos[0] -= 3.0;
    assert!(m.w.diag_rides(&m.id));
    // The vehicle leaves the world: the case lies where it stood.
    m.w.fleet_hide(m.car);
    let t = m.w.thing(&kit).unwrap();
    assert!(matches!(t.loc, TLoc::World { .. }));
    assert!(!m.w.diag_rides(&m.id));
}
