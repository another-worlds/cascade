//! The whole day by the hands of a player: from the word with the mechanic to
//! the card in the lid, with one mistake at each machine, and what she never
//! says.

use super::*;

struct Day {
    w: World,
    car: usize,
    eye: V3,
}

impl Day {
    fn new() -> Day {
        let mut w = World::new(1);
        w.helper_tick(0.0);
        let car = w.fleet_index("v_helper").expect("it waits in the yard");
        let mut d = Day {
            w,
            car,
            eye: [0.0; 3],
        };
        d.go_her();
        d
    }
    fn at(&mut self, eye: V3) {
        self.eye = eye;
        (self.w).set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        self.run(0.5);
    }
    fn go_her(&mut self) {
        let p = self.w.spot("works", "works_teacher").unwrap().1;
        let q = self.w.places.get("works").unwrap().frame.y;
        self.at([0, 1, 2].map(|i| p[i] + q[i] * 1.6));
    }
    /// Before a machine, with her case unfolded beside it.
    fn go_part(&mut self, part: &str) {
        let kit = self.w.region.helper.kit.clone();
        self.w.diag_write(&kit, |m| m["open"] = json!(false));
        let def = self.w.fleet_def(self.car).unwrap().clone();
        let c = &self.w.region.fleet.cars[self.car];
        let (at, _) = (self.w.region.forge.data.nodes.desk(&c.kind, &def, part)).unwrap();
        let side = if part == "cooler" { -2.0 } else { 2.0 };
        let (pos, eye) = (c.to_system(at), c.to_system([side, 1.4, 0.7]));
        self.w.thing_move(&kit, TLoc::World { pos, yaw: 0.0 });
        self.at(eye);
        self.yes("diag_open", json!({"kit": kit, "on": true}));
        self.run(1.5);
    }
    fn run(&mut self, s: f64) {
        for _ in 0..(s / 0.25).ceil() as usize {
            self.w.t += 0.25;
            self.w.forge_tick(0.25);
            self.w.helper_tick(0.25);
            self.w.story_tick(0.25);
        }
    }
    fn act(&mut self, kind: &str, mut a: Value) -> Value {
        a["kind"] = json!(kind);
        a["actor_pos"] = json!(self.eye);
        let r = self.w.act(&a);
        self.run(1.25);
        self.hear();
        r
    }
    /// Until her words are read and the next ones said.
    fn hear(&mut self) {
        while self.w.t < self.w.region.helper.hush {
            self.run(1.0);
        }
        self.run(1.25);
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
    fn fix(&mut self, part: &str, kind: &str, mut a: Value) -> Value {
        a["id"] = json!(format!("v_helper/{part}"));
        self.yes(&format!("forge_repair_{kind}"), a)
    }
    fn case(&self, part: &str) -> Value {
        let id = json!(format!("v_helper/{part}"));
        let l = self.w.repair_json();
        let one = l.as_array().unwrap().iter().find(|r| r["id"] == id);
        one.cloned().unwrap_or_default()
    }
    /// A motion, with the current as it wants it.
    fn step(&mut self, part: &str, back: bool) {
        let id = json!(format!("v_helper/{part}"));
        let a = json!({"id": id, "back": back});
        if self.act("forge_repair_step", a.clone())["ok"] == true {
            return;
        }
        let live = self.case(part)["live"] == true;
        self.fix(part, "power", json!({"on": !live}));
        self.yes("forge_repair_step", a);
    }
    fn measure(&mut self, part: &str, at: &str) {
        let a = json!({"id": format!("v_helper/{part}"), "at": at});
        while self.act("forge_repair_measure", a.clone())["ok"] == false {
            self.step(part, false);
        }
    }
    /// Open, change one unit, shut: it tests itself.
    fn change(&mut self, part: &str, unit: &str) {
        while self.case(part)["open"] != true {
            self.step(part, false);
        }
        if self.case(part)["live"] == true {
            self.fix(part, "power", json!({"on": false}));
        }
        let a = json!({"id": format!("v_helper/{part}"), "unit": unit});
        while self.act("forge_repair_pull", a.clone())["ok"] == false {
            self.fix(part, "bolt", json!({}));
        }
        self.fix(part, "put", json!({"unit": unit}));
        let n = self.w.region.forge.data.nodes.node(part).steps.len();
        while (self.case(part)["steps"].as_array().unwrap().iter())
            .any(|n| n.as_u64().unwrap_or(0) > 0)
        {
            self.step(part, true);
        }
        assert!(n > 0);
        if self.case(part)["live"] == false {
            self.fix(part, "power", json!({"on": true}));
        }
        self.run(5.0);
    }
    /// What she has said, the last one last.
    fn said(&self) -> Vec<String> {
        (self.w.facts.iter())
            .filter(|f| f.kind == "message" && f.data["voice"] == true)
            .map(|f| f.data["text"].as_str().unwrap().to_string())
            .collect()
    }
    fn last(&self) -> String {
        self.said().last().cloned().unwrap_or_default()
    }
    fn words(&self, task: usize, id: &str) -> String {
        let w = self.w.helper_words(task, id);
        assert!(!w.is_empty(), "{task}/{id}");
        w
    }
    fn step_id(&self) -> String {
        let s = &self.w.region.story;
        let i = s.index("helper").unwrap();
        let r = &s.runs[i];
        if r.status != "active" {
            return r.status.clone();
        }
        s.defs[i].steps[r.step].id.clone()
    }
}

/// Every word of hers has its unit, its sign and its place; none of them
/// names what is dead.
#[test]
fn she_never_names_the_dead_unit() {
    let w = World::new(1);
    let d = &w.region.helper.data;
    assert!(w.spot(&d.place, &d.npc).is_some() && w.spot(&d.place, &d.kit_spot).is_some());
    assert!(w.region.data.things.contains_key(&d.card));
    let story = &w.region.story.defs[w.region.story.index(&d.story).unwrap()];
    assert_eq!(story.reward.early, d.advance);
    assert!(story.reward.credits > d.advance);
    for (k, t) in d.tasks.iter().enumerate() {
        let m = &w.region.forge.data.machines[&t.part];
        assert!(m.causes.iter().any(|c| c.id == t.cause));
        assert!(!w.helper_sign(k).is_empty());
        assert!(story.steps.iter().any(|s| s.when["key"] == json!(t.key)));
        let dead = m.units.iter().find(|u| u.id == t.cause).unwrap();
        // The first letters of every long word of its name.
        let stems: Vec<String> = (dead.name.to_lowercase().split(' '))
            .filter(|s| s.chars().count() > 4)
            .map(|s| s.chars().take(5).collect())
            .filter(|s| *s != "батар")
            .collect();
        assert!(!stems.is_empty());
        for x in t.lines.values().chain(t.miss.values()) {
            let low = x.to_lowercase();
            assert!(!stems.iter().any(|s| low.contains(s)), "{x}");
            assert!(x.chars().count() <= 125, "{} {x}", x.chars().count());
        }
        for u in m.units.iter().filter(|u| u.id != t.cause) {
            assert!(t.miss.contains_key(&u.id), "{}/{}", t.part, u.id);
        }
    }
}

#[test]
fn a_day_from_the_first_word_to_the_card_in_the_lid() {
    let mut d = Day::new();
    let me = |d: &Day| d.w.econ.accounts["player"];
    // It waits before anybody came, shut, with both troubles.
    assert_eq!(d.step_id(), "open");
    assert!(d.w.region.fleet.cars[d.car].locked);
    assert_eq!(d.case("cooler")["code"], "О-21");
    assert_eq!(d.case("battery")["code"], "Б-11");
    // Who comes near is called once, and her case is nobody's bait.
    assert_eq!(d.said(), vec![d.w.helper_line("call")]);
    let kit = d.w.region.helper.kit.clone();
    assert!(d.w.thing(&kit).unwrap().owner.is_none());

    let r = d.yes("helper_talk", json!({}));
    assert_eq!(r["step"], "take");
    assert_eq!(d.step_id(), "first");
    assert_eq!(d.last(), d.words(0, "come"));

    // The first machine together: every find brings the next question.
    d.go_part("cooler");
    assert_eq!(d.last(), d.words(0, "kit"));
    assert_eq!(d.case("cooler")["mute"], true);
    let id = json!("v_helper/cooler");
    d.yes("diag_answer", json!({"id": id, "answer": "stands"}));
    assert_eq!(d.last(), d.words(0, "eye_wrong"));
    d.yes("diag_answer", json!({"id": id, "answer": "crawls"}));
    assert_eq!(d.last(), d.words(0, "eye"));
    d.measure("cooler", "a");
    assert_eq!(d.last(), d.words(0, "a"));
    d.measure("cooler", "b");
    assert_eq!(d.last(), d.words(0, "b"));
    // The wrong unit all the same: the test fails, back to the sign.
    d.change("cooler", "fuse");
    assert_eq!(d.last(), d.words(0, "miss:fuse"));
    assert_eq!(d.step_id(), "first");
    let was = me(&d);
    d.change("cooler", "filter");
    assert!(d.said().contains(&d.words(0, "right")));
    assert!(d.said().contains(&d.words(0, "done")));
    assert_eq!(me(&d), was + 40);
    assert_eq!(d.step_id(), "second");

    // The second one alone: she says where, and then only answers the test.
    d.go_part("battery");
    assert_eq!(d.last(), d.words(1, "start"));
    let ask = d.w.helper_line("ask");
    let spoke = |d: &Day| d.said().iter().filter(|x| **x != ask).count();
    let n = spoke(&d);
    let id = json!("v_helper/battery");
    d.yes("diag_answer", json!({"id": id, "answer": "dark"}));
    d.measure("battery", "a");
    d.measure("battery", "b");
    d.run(60.0);
    assert_eq!(spoke(&d), n, "{:?}", d.last());
    for nest in 0..3 {
        d.yes(
            "diag_fill",
            json!({"kit": kit, "machine": "battery", "nest": nest}),
        );
    }
    d.change("battery", "fuse");
    assert_eq!(d.last(), d.words(1, "miss:fuse"));
    d.change("battery", "cell");
    assert_eq!(d.last(), d.words(1, "done"));
    assert_eq!(d.step_id(), "card");

    // The card is a thing: into the hand, then under the clip of the lid.
    assert!(d.no("diag_card", json!({"kit": kit})).contains("карточки"));
    d.go_her();
    let was = me(&d);
    d.yes("helper_talk", json!({}));
    assert_eq!(d.step_id(), "lid");
    let card = d.w.helper_card().unwrap().id.clone();
    let c = &d.w.region.fleet.cars[d.car];
    let eye = c.to_system([2.0, 1.4, 0.7]);
    d.at(eye);
    assert_eq!(d.yes("diag_card", json!({"kit": kit}))["on"], true);
    assert_eq!(d.step_id(), "done");
    assert_eq!(me(&d), was + 80);
    assert_eq!(d.w.econ.money_sum(), 0);
    let t = d.w.thing(&kit).unwrap();
    assert_eq!(t.module.unwrap()["card"], json!(card));
    assert_eq!(d.w.thing(&card).unwrap().loc, TLoc::Box { id: kit.clone() });
    // Out again and back: it is one card.
    assert_eq!(d.yes("diag_card", json!({"kit": kit}))["on"], false);
    assert!(d.w.helper_card().is_some());
    assert_eq!(d.yes("diag_card", json!({"kit": kit}))["on"], true);

    // The vehicle goes home by itself.
    d.run(12.0);
    let c = &d.w.region.fleet.cars[d.car];
    assert!(c.go.is_some() && !c.rented && !c.hidden);
    assert_eq!(d.last(), d.w.helper_line("bye"));
    assert_eq!(d.w.helper_step(), "done");
}

/// A guess is allowed, the second machine may come first, a whole new unit is
/// a repair too; the steps count what was done.
#[test]
fn the_order_is_the_players() {
    let mut d = Day::new();
    d.yes("helper_talk", json!({}));
    d.go_part("cooler");
    while d.case("cooler")["open"] != true {
        d.step("cooler", false);
    }
    if d.case("cooler")["live"] == true {
        d.fix("cooler", "power", json!({"on": false}));
    }
    d.fix("cooler", "pull", json!({"unit": "fuse"}));
    assert_eq!(d.last(), d.words(0, "guess"));
    d.fix("cooler", "put", json!({"unit": "fuse", "how": "old"}));
    let before = d.w.econ.accounts["player"];
    d.w.econ.accounts.insert("player".into(), before + 500);
    d.w.econ
        .accounts
        .entry("bank".into())
        .and_modify(|x| *x -= 500);
    d.go_part("battery");
    d.fix("battery", "swap", json!({}));
    d.run(1.0);
    assert!(d.said().contains(&d.w.helper_line("swap")));
    // The story still waits for the first; then both are done.
    assert_eq!(d.step_id(), "first");
    d.go_part("cooler");
    d.fix("cooler", "swap", json!({}));
    d.run(1.0);
    assert_eq!(d.step_id(), "card");
}

/// Who walks away finds everything as it was; the starts of the debugger
/// begin the day anew.
#[test]
fn the_day_waits_and_starts_anew() {
    let mut d = Day::new();
    d.yes("helper_talk", json!({}));
    d.go_part("cooler");
    let far = d.w.region.data.node("farm").unwrap().pos;
    let far = d.w.region.geo.point(&d.w.terrain, far[0], far[1], 1.6);
    let n = d.said().len();
    d.at(far);
    d.run(120.0);
    assert_eq!(d.said().len(), n);
    assert_eq!(d.step_id(), "first");
    assert!(!d.w.region.fleet.cars[d.car].hidden);
    for stage in STAGES {
        let r = d.w.helper_setup("helper", stage).unwrap().unwrap();
        assert_eq!(r["car"], "v_helper");
        let step = d.w.helper_step();
        let want = match *stage {
            "start" => "take",
            "second" => "alone",
            "card" => "card",
            _ => "done",
        };
        assert_eq!(step, want, "{stage}");
        let kits = d.w.region.person.things.iter();
        assert_eq!(kits.filter(|t| t.name == "Кейс механика").count(), 1);
        assert_eq!(d.w.econ.money_sum(), 0);
    }
}

// ----- how a living player goes: not the straight way -----

impl Day {
    fn todo(&self) -> String {
        self.w.helper_next().map(|x| x.0).unwrap_or_default()
    }
    fn mark(&self) -> String {
        self.w.helper_stands(self.w.helper_task().unwrap())
    }
    /// She speaks to who stands so, soon, and the task says the same step.
    fn hears(&mut self, mark: &str, within: f64) {
        assert_eq!(self.mark(), mark, "{}", self.todo());
        let k = self.w.helper_task().unwrap();
        let kind = mark.split(':').next().unwrap();
        let d = &self.w.region.helper.data;
        let todo = self.w.helper_fill(k, d.todo.get(kind));
        assert!(!todo.is_empty() && !todo.contains('{'), "{mark}: {todo}");
        assert_eq!(self.todo(), todo);
        let words = self.words(k, if mark == "alone" { "ask" } else { mark });
        assert!(!words.contains('{'), "{words}");
        let t = self.w.t;
        while self.last() != words {
            self.run(0.5);
            assert!(
                self.w.t - t < within,
                "{mark}: silent, last «{}»",
                self.last()
            );
        }
    }
    fn sit(&mut self) {
        let c = &self.w.region.fleet.cars[self.car];
        let (door, seat) = (
            c.to_system([-1.6, 1.4, -0.1]),
            c.to_system([-0.42, 1.42, -0.12]),
        );
        self.at(door);
        self.yes("vehicle_enter", json!({"car": "v_helper", "seat": 0}));
        self.eye = seat;
        (self.w).set_person(&[seat[0], seat[1], seat[2], 2.0, 0.0, 0.0, 0.0]);
        self.run(0.5);
    }
    fn out(&mut self) {
        self.yes("vehicle_leave", json!({}));
        let c = &self.w.region.fleet.cars[self.car];
        let eye = c.to_system([-2.0, 1.4, 0.0]);
        self.at(eye);
    }
    /// What the hand holds is put down at a point of the vehicle's metres.
    fn lay(&mut self, at: [f64; 3], open: bool) {
        let t = self.w.thing_in_hand().expect("a case in the hand");
        let c = &self.w.region.fleet.cars[self.car];
        let pos = self.w.surface_under(c.to_system(at), 0.4).pos;
        self.w.thing_move(&t.id, TLoc::World { pos, yaw: 0.0 });
        self.w.diag_write(&t.id, |m| m["open"] = json!(open));
        self.run(0.5);
    }
}

/// Alex, 25 December: he got into the vehicle, took the case out of its cab,
/// and nothing happened. Every place where a case can be has its own words.
#[test]
fn the_case_out_of_the_cab_is_as_good_as_hers() {
    let mut d = Day::new();
    d.yes("helper_talk", json!({}));
    d.hears("come", 12.0);
    d.sit();
    d.hears("cab", 12.0);
    d.yes("cabin_take", json!({"car": "v_helper", "hold": "dock"}));
    d.hears("cab_has", 12.0);
    // Back into its place and out again: she follows.
    d.yes("cabin_put", json!({"car": "v_helper", "hold": "dock"}));
    d.run(25.0);
    d.hears("cab", 12.0);
    d.yes("cabin_take", json!({"car": "v_helper", "hold": "dock"}));
    d.run(25.0);
    d.hears("cab_has", 12.0);
    d.out();
    d.hears("carry", 12.0);
    // Open in the middle of the yard, then folded beside the machine.
    d.lay([-6.0, 0.4, -6.0], true);
    d.hears("far", 12.0);
    let kit = (d.w.region.person.things.iter())
        .find(|t| {
            t.kind == "diagkit" && t.id != d.w.region.helper.kit && t.name != "Кейс ремонтника"
        })
        .unwrap()
        .id
        .clone();
    d.w.diag_write(&kit, |m| m["open"] = json!(false));
    d.w.thing_move(&kit, TLoc::Hand);
    d.lay([-1.7, 0.4, 0.2], false);
    d.hears("folded", 12.0);
    d.w.diag_write(&kit, |m| m["open"] = json!(true));
    d.go_eye("cooler");
    d.hears("kit", 12.0);
    // Without the current nobody sees anything.
    d.fix("cooler", "power", json!({"on": false}));
    d.hears("dark", 12.0);
    d.fix("cooler", "power", json!({"on": true}));
    // The tape is no repair here.
    d.yes(
        "diag_answer",
        json!({"id": "v_helper/cooler", "answer": "crawls"}),
    );
    d.hears("eye", 14.0);
    // The case is folded half way and carried off: she sees it.
    d.w.diag_write(&kit, |m| m["open"] = json!(false));
    d.w.thing_move(&kit, TLoc::Hand);
    d.run(25.0);
    d.hears("carry", 12.0);
    d.lay([-1.7, 0.4, 0.2], true);
    d.mend("cooler");
    assert_eq!(d.step_id(), "second");
    // The first machine is done, the case stands at the wrong side now.
    d.hears("far", 60.0);
    d.w.diag_write(&kit, |m| m["open"] = json!(false));
    d.w.thing_move(&kit, TLoc::Hand);
    d.lay([1.7, 0.4, 0.2], true);
    d.go_eye("battery");
    d.hears("alone", 100.0);
    d.mend("battery");
    assert_eq!(d.step_id(), "card");
}

impl Day {
    /// Before a machine, whatever stands there.
    fn go_eye(&mut self, part: &str) {
        let side = if part == "cooler" { -2.0 } else { 2.0 };
        let c = &self.w.region.fleet.cars[self.car];
        let eye = c.to_system([side, 1.4, 0.7]);
        self.at(eye);
    }
    /// From where it is to the end, by hands that know what to do.
    fn mend(&mut self, part: &str) {
        self.go_eye(part);
        let id = format!("v_helper/{part}");
        let call = self.w.region.aid.data.call.clone();
        for _ in 0..80 {
            let at = self.w.repair_pos("v_helper", part).unwrap();
            let kit = self
                .w
                .diag_desk(at)
                .expect("a case at the machine")
                .id
                .clone();
            let cause = if part == "cooler" {
                "cooler/filter"
            } else {
                "battery/cell"
            };
            let nests = self.w.thing(&kit).unwrap().module.unwrap()["nests"].clone();
            let new = self.case(part)["units"][cause.split('/').nth(1).unwrap()] == "new";
            if !new && !nests.as_array().unwrap().contains(&json!(cause)) {
                let nest = if part == "cooler" { 1 } else { 2 };
                self.yes(
                    "diag_fill",
                    json!({"kit": kit, "machine": part, "nest": nest}),
                );
            }
            let _ = self.w.aid_hand(&id, self.eye, &call);
            self.run(1.0);
            if self.w.region.fleet.cars[self.car].part(part) >= 60 {
                self.run(1.0);
                return;
            }
        }
        panic!("{part} does not come to an end: {}", self.case(part));
    }
}

/// A player who does whatever comes to his mind, a hundred things in a row.
/// Never is there nothing to do and never a silence of two minutes, and from
/// wherever he is the day can be brought to its end.
#[test]
fn from_every_turn_there_is_a_way_to_the_end() {
    for seed in 1..=16u64 {
        let mut d = Day::new();
        let mut x = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1;
        let mut dice = |n: u64| {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            x % n
        };
        let mut log: Vec<String> = Vec::new();
        d.yes("helper_talk", json!({}));
        let units = |p: &str| match p {
            "cooler" => ["fuse", "filter", "sensor"],
            _ => ["fuse", "contact", "cell"],
        };
        for _ in 0..90 {
            if d.w.helper_task().is_none() {
                break;
            }
            let part = ["cooler", "battery"][dice(2) as usize];
            let id = json!(format!("v_helper/{part}"));
            let unit = units(part)[dice(3) as usize];
            let what = dice(17);
            let inside = d.w.region.fleet.player.is_some();
            log.push(format!("{what}:{part}/{unit}"));
            match what {
                0 if inside => d.out(),
                0 => d.sit(),
                1 => drop(d.act("cabin_take", json!({"car": "v_helper", "hold": "dock"}))),
                2 => drop(d.act("cabin_put", json!({"car": "v_helper", "hold": "dock"}))),
                _ if inside => {}
                3 | 4 => d.go_eye(part),
                5 | 6 if d.w.thing_in_hand().is_some_and(|t| t.kind == "diagkit") => {
                    let side = if part == "cooler" { -1.7 } else { 1.7 };
                    let far = dice(4) == 0;
                    d.lay([if far { side * 4.0 } else { side }, 0.4, 0.2], dice(3) > 0);
                }
                5 | 6 => {
                    // Some case that lies about, folded and taken.
                    let lies =
                        |t: &&Thing| t.kind == "diagkit" && matches!(t.loc, TLoc::World { .. });
                    let kit = (d.w.region.person.things.iter())
                        .find(lies)
                        .map(|t| t.id.clone());
                    if let Some(kit) = kit.filter(|_| d.w.thing_in_hand().is_none()) {
                        d.w.diag_write(&kit, |m| m["open"] = json!(false));
                        d.w.thing_move(&kit, TLoc::Hand);
                    }
                }
                7 => {
                    let words = &d.w.region.diag.data.codes[part].ask.answers;
                    let a = words[dice(3) as usize].id.clone();
                    drop(d.act("diag_answer", json!({"id": id, "answer": a})));
                }
                8 => drop(d.act("forge_repair_measure", json!({"id": id, "at": "a"}))),
                9 => drop(d.act("forge_repair_measure", json!({"id": id, "at": "b"}))),
                10 => drop(d.act("forge_repair_step", json!({"id": id}))),
                11 => drop(d.act("forge_repair_step", json!({"id": id, "back": true}))),
                12 => {
                    let on = dice(2) == 0;
                    drop(d.act("forge_repair_power", json!({"id": id, "on": on})));
                }
                13 => drop(d.act("forge_repair_pull", json!({"id": id, "unit": unit}))),
                14 => {
                    let how = ["old", "new"][dice(2) as usize];
                    let a = json!({"id": id, "unit": unit, "how": how});
                    drop(d.act("forge_repair_put", a));
                }
                15 => drop(d.act("forge_repair_patch", json!({"id": id}))),
                _ => d.run(12.0),
            }
            assert!(!d.todo().is_empty(), "{seed}: {log:?}");
            assert!(!d.todo().contains('{'), "{seed}: {}", d.todo());
        }
        // Whoever stands there for long hears a word, whatever he has done.
        if d.w.helper_task().is_some() {
            let n = d.said().len();
            d.run(130.0);
            assert!(
                d.said().len() > n,
                "{seed}: silent at {}: {log:?}",
                d.mark()
            );
        }
        if d.w.region.fleet.player.is_some() {
            d.out();
        }
        if let Some(t) = d.w.thing_in_hand() {
            let pos = d.w.surface_under(d.eye, 0.3).pos;
            d.w.thing_move(&t.id, TLoc::World { pos, yaw: 0.0 });
        }
        let have = d.w.econ.accounts["player"];
        d.w.econ.accounts.insert("player".into(), have.max(80));
        for part in ["cooler", "battery"] {
            if d.w.region.fleet.cars[d.car].part(part) < 60 {
                d.go_part(part);
                d.mend(part);
            }
        }
        assert_eq!(d.step_id(), "card", "{seed}: {log:?}");
        d.go_her();
        d.yes("helper_talk", json!({}));
        assert_eq!(d.step_id(), "lid", "{seed}");
        assert!(d.todo().contains("кейс механика"));
    }
}

/// Nothing of the data is missing: each mark has words and a task.
#[test]
fn every_mark_has_words_and_a_task() {
    let w = World::new(1);
    let d = &w.region.helper.data;
    let marks = "come cab cab_has carry folded far dark tape kit eye_wrong eye a b guess wrong right shut test";
    for id in marks.split(' ') {
        assert!(!w.helper_words(0, id).is_empty(), "{id}");
        assert!(!w.helper_words(0, id).contains('{'), "{id}");
        assert!(d.todo.contains_key(id), "{id}");
    }
    for id in ["miss", "alone", "card", "lid"] {
        assert!(d.todo.contains_key(id), "{id}");
    }
    for x in d.todo.values().chain(d.lines.values()) {
        assert!(x.chars().count() <= 125, "{x}");
    }
}
