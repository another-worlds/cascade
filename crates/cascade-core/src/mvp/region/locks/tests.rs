//! The chambers: never two doors open, breathing by the pressure, nobody shut
//! in, a runaway and a guard behind him.
use super::super::super::World;
use super::super::prison::{Duty, Phase};
use super::*;

const DT: f64 = 0.05;
const EYE: f64 = 1.65;

/// A body that shut leaves stop, as the page's body is stopped.
struct Walker {
    place: String,
    feet: V3,
    run: bool,
}

impl Walker {
    fn new(place: &str, feet: V3) -> Walker {
        Walker {
            place: place.into(),
            feet,
            run: false,
        }
    }
    fn stand(&self, w: &mut World) {
        let f = [self.feet[0], self.feet[1] + EYE, self.feet[2]];
        let e = w.places.get(&self.place).unwrap().frame.to_system(f);
        w.set_person(&[
            e[0],
            e[1],
            e[2],
            0.0,
            f64::from(u8::from(self.run)),
            0.0,
            0.0,
        ]);
    }
    /// One step towards a point; false when a leaf is in the way.
    fn go(&mut self, w: &mut World, to: V3, v: f64) -> bool {
        self.run = v > 3.0;
        let way = sub(to, self.feet);
        let l = way[0].hypot(way[2]);
        let k = if l > 1e-9 { (v * DT / l).min(1.0) } else { 0.0 };
        let next = [self.feet[0] + way[0] * k, to[1], self.feet[2] + way[2] * k];
        let shut = w.region.locks.list.iter().any(|x| {
            x.place == self.place
                && (0..2).any(|i| {
                    let (a, b) = (x.def.from_door(i, self.feet), x.def.from_door(i, next));
                    let on = b.0 * a.0.signum();
                    x.k[i] < 0.62 && b.1 < 0.3 && on < 0.36 && on < a.0.abs()
                })
        });
        if !shut {
            self.feet = next;
        }
        self.stand(w);
        !shut
    }
}

fn tick(w: &mut World) {
    w.t += DT;
    w.person_tick(DT);
    w.prison_tick(DT);
    let was: Vec<Lock> = w.region.locks.list.clone();
    w.locks_tick(DT);
    for (a, b) in was.iter().zip(&w.region.locks.list) {
        never_both(a, b);
    }
}

/// What holds at every moment of every chamber.
fn never_both(a: &Lock, b: &Lock) {
    let name = format!("{}/{} {:?} p {}", b.place, b.def.id, b.k, b.p);
    assert!(b.k[0] == 0.0 || b.k[1] == 0.0, "two doors open: {name}");
    assert!((0.0..=1.0).contains(&b.p), "{name}");
    for i in 0..2 {
        // A leaf moves off its stop only with the air level behind it, or by hand.
        if a.k[i] == 0.0 && b.k[i] > 0.0 {
            let level = a.p == goal(i) && a.side == i;
            assert!(level || a.dump == Some(i), "{name}: door {i} at {}", a.p);
        }
        // The pumps never work into an open door.
        if b.k[i] > 0.0 && b.dump.is_none() && a.dump.is_none() {
            assert_eq!(a.p, b.p, "{name}");
        }
    }
}

fn world() -> World {
    World::new(1)
}
fn lock(w: &World, place: &str, id: &str) -> usize {
    let l = &w.region.locks.list;
    l.iter()
        .position(|x| x.place == place && x.def.id == id)
        .unwrap()
}
/// A point of the chamber's floor `m` metres outside of its door `i`.
fn before(l: &Lock, i: usize, m: f64) -> V3 {
    let (d, u) = (l.def, 2 - l.def.axis);
    let q = &d.doors[i];
    let mut p = [0.0, d.min[1], 0.0];
    p[d.axis] = d.plane(i) + d.way_out(i) * m;
    p[u] = (q.min[u] + q.max[u]) * 0.5;
    p
}
fn act(w: &mut World, kind: &str, i: usize, eye: V3) -> Value {
    let l = &w.region.locks.list[i];
    let (place, id) = (l.place.clone(), l.def.id.clone());
    let eye = w.places.get(&place).unwrap().frame.to_system(eye);
    w.act(&json!({"kind": kind, "actor_pos": eye, "place": place, "lock": id}))
}
/// The eyes before the panel of a chamber: `room`, `in`, `out`.
fn at_panel(l: &Lock, at: &str) -> V3 {
    l.def.panels.iter().find(|p| p.at == at).unwrap().pos
}

#[test]
fn every_place_with_a_porch_has_its_chamber() {
    let w = world();
    let l = &w.region.locks.list;
    assert_eq!(l.len(), 16);
    // The district's doors that name each other are all here, but the riddle of the old lock.
    for (pid, p) in &w.places.list {
        for s in p.spots.iter().filter(|s| s["pair"].is_string()) {
            let id = s["id"].as_str().unwrap();
            let known = l
                .iter()
                .any(|x| x.place == *pid && x.def.doors.iter().any(|d| d.id == id));
            assert!(known || id.starts_with("old_lock"), "{pid}/{id}");
        }
    }
    // Air behind the one door of each, none behind the other.
    for x in l {
        let fr = &w.places.get(&x.place).unwrap().frame;
        let at = |i: usize| {
            let p = before(x, i, 1.4);
            w.air_at(fr.to_system([p[0], p[1] + EYE, p[2]]))
        };
        assert!(at(ROOM), "{}/{}: no air in the room", x.place, x.def.id);
        assert!(!at(VOID), "{}/{}: air outside", x.place, x.def.id);
        let s = x.def.seconds();
        assert!((4.0..=6.0).contains(&s), "{}: {s} s", x.def.id);
    }
}

#[test]
fn who_comes_goes_through_by_himself() {
    let mut w = world();
    for i in 0..w.region.locks.list.len() {
        for from in [VOID, ROOM] {
            for v in [1.6, 5.0] {
                let l = w.region.locks.list[i].clone();
                let name = format!("{}/{} from {from} at {v}", l.place, l.def.id);
                w.region.locks.list[i] = Lock::new(&l.place, l.def);
                let (a, b) = (before(&l, from, 14.0), before(&l, 1 - from, 4.0));
                let mut me = Walker::new(&l.place, a);
                me.stand(&mut w);
                let (mut t, mut stood) = (0.0, 0.0);
                while dist(me.feet, b) > 0.2 {
                    let moved = me.go(&mut w, b, v);
                    // One breathes by the pressure of the moment before.
                    let p = w.region.locks.list[i].p;
                    tick(&mut w);
                    t += DT;
                    if !moved {
                        stood += DT;
                    }
                    // Breathing is as the pressure is.
                    let x = &w.region.locks.list[i];
                    let q = [me.feet[0], me.feet[1] + EYE, me.feet[2]];
                    if x.def.holds(q) {
                        assert_eq!(w.region.person.room, p >= BREATHE, "{name}");
                    }
                    assert!(t < 60.0, "{name}: stuck at {:?}", me.feet);
                }
                assert_eq!(w.region.person.room, from == VOID, "{name}");
                // It stands open to the vacuum: from there one waits once, inside.
                let whole = l.def.seconds();
                let most = if from == VOID {
                    whole + 1.5
                } else {
                    2.0 * whole + 2.0
                };
                assert!(stood < most, "{name}: stood {stood:.1} s");
                // The town's is so long that the pumps are done before he is across.
                let long = l.def.vol > 60.0;
                assert!(
                    long || stood > whole * 0.3,
                    "{name}: no cycle, {stood:.1} s"
                );
            }
        }
    }
}

/// Small numbers that look like chance and are the same every time.
fn dice(n: &mut u64) -> f64 {
    *n = n
        .wrapping_mul(6_364_136_223_846_793_005)
        .wrapping_add(1_442_695_040_888_963_407);
    ((*n >> 33) % 10_000) as f64 / 10_000.0
}

#[test]
fn never_two_doors_and_nobody_shut_in() {
    let mut w = world();
    let mut n = 7;
    // The chamber of the town, a small one, the prison's with guards about.
    for (place, id) in [
        ("settlement", "town_lock"),
        ("camp", "mess_lock"),
        ("prison", "main_lock"),
    ] {
        let i = lock(&w, place, id);
        let l = w.region.locks.list[i].clone();
        let mut me = Walker::new(place, before(&l, VOID, 3.0));
        me.stand(&mut w);
        for _ in 0..90 {
            // Somewhere near or in it, at some speed, with a panel or a lever.
            let m = -12.0 + dice(&mut n) * 18.0;
            let to = before(&l, if dice(&mut n) < 0.5 { ROOM } else { VOID }, m);
            let v = if dice(&mut n) < 0.4 { 5.0 } else { 1.6 };
            for _ in 0..(20.0 + dice(&mut n) * 120.0) as usize {
                me.go(&mut w, to, v);
                tick(&mut w);
            }
            let at = ["room", "in", "out"][(dice(&mut n) * 2.99) as usize];
            match (dice(&mut n) * 4.0) as usize {
                0 => drop(act(&mut w, "lock_call", i, at_panel(&l, at))),
                1 => drop(act(&mut w, "lock_lever", i, at_panel(&l, at))),
                _ => {}
            }
        }
        // Whatever was done to it: who stands in it now gets out by himself.
        let mid = [0, 1, 2].map(|k| (l.def.min[k] + l.def.max[k]) * 0.5);
        me.feet = [mid[0], l.def.min[1], mid[2]];
        me.stand(&mut w);
        let mut t = 0.0;
        while !w.region.locks.list[i].k.contains(&1.0) {
            tick(&mut w);
            t += DT;
            assert!(t < 2.0 * l.def.seconds() + 2.0, "{place}/{id}: shut in");
        }
    }
}

#[test]
fn the_panel_turns_it_round_and_the_lever_costs_the_air() {
    let mut w = world();
    let i = lock(&w, "hub", "lobby_lock");
    let l = w.region.locks.list[i].clone();
    let inside = at_panel(&l, "in");
    let mid = before(&l, VOID, -1.7);
    let mut me = Walker::new("hub", before(&l, VOID, 5.0));
    let mut t = 0.0;
    while dist(me.feet, mid) > 0.05 {
        me.go(&mut w, mid, 1.6);
        tick(&mut w);
        t += DT;
        assert!(t < 10.0, "{:?} {:?}", me.feet, w.region.locks.list[i]);
    }
    // The door behind shuts, the air comes in.
    for _ in 0..50 {
        tick(&mut w);
    }
    let p = w.region.locks.list[i].p;
    assert!(p > 0.3 && p < 1.0, "{p}");
    // The panel turns it round in the middle, without a jump of the pressure.
    let r = act(&mut w, "lock_call", i, inside);
    assert_eq!((&r["ok"], &r["to"]), (&json!(true), &json!("out")), "{r}");
    tick(&mut w);
    let q = w.region.locks.list[i].p;
    assert!(q < p && p - q < 0.1, "{p} → {q}");
    // Too far for the hand.
    let r = act(&mut w, "lock_call", i, before(&l, ROOM, 9.0));
    assert_eq!(r["ok"], false, "{r}");
    // In again; when it is full, the lever opens the outer door at once.
    let r = act(&mut w, "lock_call", i, inside);
    assert_eq!(r["to"], "in", "{r}");
    for _ in 0..120 {
        tick(&mut w);
    }
    assert_eq!(w.region.locks.list[i].p, 1.0);
    assert!(w.region.person.room);
    let facts = w.facts.len();
    let r = act(&mut w, "lock_lever", i, inside);
    assert_eq!((&r["ok"], &r["door"]), (&json!(true), &json!("out")), "{r}");
    let (mut t, air) = (0.0, l.def.grams());
    while w.region.locks.list[i].k[VOID] < 1.0 {
        tick(&mut w);
        t += DT;
        assert!(t < 1.6, "the lever is not quicker than the pumps");
    }
    let f = w.facts[facts..].iter().find(|f| f.kind == "lock_blown");
    assert_eq!(f.unwrap().data["lost_g"], json!(air));
    tick(&mut w);
    assert!(!w.region.person.room, "the air is out");
    while w.region.locks.list[i].dump.is_some() {
        tick(&mut w);
        t += DT;
        assert!(t < 2.0, "{:?}", w.region.locks.list[i]);
    }
    // Without that air the next filling takes nearly twice as long.
    let whole = l.def.seconds();
    let r = act(&mut w, "lock_call", i, inside);
    assert_eq!(r["to"], "in", "{r}");
    let mut t = 0.0;
    while w.region.locks.list[i].p < 1.0 {
        tick(&mut w);
        t += DT;
        assert!(t < 20.0, "{:?}", w.region.locks.list[i]);
    }
    assert!(t > whole * 1.6 && t < whole * 1.8 + 1.0, "{t}");
    assert_eq!(w.region.locks.list[i].lack_g, 0);
}

/// The player is held and in the yard; the yard's guard has seen him.
fn chased(gap: f64) -> (World, Walker, usize, usize) {
    let mut w = world();
    let mut me = Walker::new("prison", [16.0, 0.0, -9.0]);
    me.stand(&mut w);
    let r = w.act(&json!({"kind": "debug_setup", "scenario": "story_prison", "stage": "yard"}));
    assert_eq!(r["ok"], true, "{r}");
    me.stand(&mut w);
    let g = (w.region.prison.guards.iter())
        .position(|g| g.id == "guard_yard")
        .unwrap();
    w.region.prison.guards[g].pos = [16.0, 0.0, -9.0 + gap];
    w.region.prison.guards[g].duty = Duty::Chase;
    w.region.prison.guards[g].meter = 1.0;
    let i = lock(&w, "prison", "main_lock");
    me.run = true;
    (w, me, i, g)
}

#[test]
fn a_runaway_shuts_the_chamber_behind_him() {
    let (mut w, mut me, i, g) = chased(7.0);
    let l = w.region.locks.list[i].clone();
    let to = before(&l, ROOM, 5.0);
    let (mut t, mut through) = (0.0, None);
    let mut nearest = f64::MAX;
    while t < 40.0 {
        me.go(&mut w, to, 5.0);
        tick(&mut w);
        t += DT;
        let (x, p) = (&w.region.locks.list[i], w.region.prison.guards[g].pos);
        // A shut leaf is between them: an arm does not reach.
        if through.is_none() && x.def.holds([me.feet[0], EYE, me.feet[2]]) {
            nearest = nearest.min(dist(p, me.feet));
        }
        if through.is_none() && x.def.from_door(ROOM, me.feet).0 > 0.4 {
            through = Some(t);
        }
        // The guard's own cycle, with his key.
        if through.is_some() && x.def.from_door(ROOM, p).0 > 1.0 {
            break;
        }
    }
    let out = through.expect("the runaway is not through");
    assert_eq!(w.region.prison.phase, Phase::Held, "caught in the chamber");
    assert!(nearest > 1.5, "{nearest}");
    assert!(t < 39.0, "the guard stands before the door for ever");
    assert!(t - out > 3.0, "the chamber gives no lead: {:.1} s", t - out);
}

#[test]
fn a_guard_close_behind_comes_in_with_the_runaway() {
    let (mut w, mut me, i, _) = chased(2.6);
    let l = w.region.locks.list[i].clone();
    let to = before(&l, ROOM, 5.0);
    for _ in 0..200 {
        me.go(&mut w, to, 4.0);
        tick(&mut w);
        if w.region.prison.phase != Phase::Held {
            return;
        }
    }
    panic!("the door shut before a guard who was at his heels");
}

#[test]
fn a_guard_on_his_round_does_not_call_it() {
    // The round of the gallery turns three metres before the chamber of the face.
    let mut w = world();
    let i = lock(&w, "prison", "far_lock");
    let me = Walker::new("prison", before(&w.region.locks.list[i], VOID, 6.0));
    let mut near = f64::MAX;
    for _ in 0..(90.0 / DT) as usize {
        me.stand(&mut w);
        tick(&mut w);
        let l = &w.region.locks.list[i];
        for g in &w.region.prison.guards {
            near = near.min(dist(g.pos, before(l, ROOM, 0.0)));
        }
        assert_eq!((l.side, l.p), (VOID, 0.0), "a guard called it");
    }
    assert!(near < 4.0, "nobody came near: {near:.1} m");
}

#[test]
fn a_guard_waits_for_the_one_he_leads() {
    // Caught in the yard, led back to the cell through the main chamber.
    let (mut w, mut me, i, g) = chased(1.0);
    let mut t = 0.0;
    while w.region.prison.phase != Phase::Escort {
        me.stand(&mut w);
        tick(&mut w);
        t += DT;
        assert!(t < 10.0, "not caught: {:?}", w.region.prison.guards[g]);
    }
    assert_eq!(w.region.prison.guards[g].duty, Duty::Lead);
    // He walks some metres behind and stands still when the guard does, that is
    // in the doorway: the visor's «come in» (`waits`) brings him nearer.
    let (mut t, mut both, mut asked) = (0.0, false, false);
    while w.region.locks.list[i].def.from_door(ROOM, me.feet).0 < 1.5 {
        let to = w.region.prison.guards[g].pos;
        let waits = w.region.locks.list[i].json()["waits"] == true;
        asked |= waits;
        if dist(to, me.feet) > if waits { 1.7 } else { 3.2 } {
            me.go(&mut w, to, 2.4);
        } else {
            me.stand(&mut w);
        }
        tick(&mut w);
        t += DT;
        let d = w.region.locks.list[i].def;
        let eye = |p: V3| [p[0], p[1] + EYE, p[2]];
        both |= d.holds(eye(me.feet)) && d.holds(eye(w.region.prison.guards[g].pos));
        assert!(
            t < 60.0,
            "they did not get through: {:?} {:?} {:?}",
            me.feet,
            w.region.prison.guards[g].pos,
            w.region.locks.list[i]
        );
    }
    assert!(both && asked, "one cycle for the two of them");
}
