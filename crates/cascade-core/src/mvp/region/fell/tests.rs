//! A death leaves everything where it happened: on the road, at a vehicle, in
//! the ship and in the open sky; the same things, gram for gram, and a hand can
//! take each of them back.
use super::*;
use crate::mvp::region::person::REACH;
use crate::mvp::terrain::MOON_CENTER;

fn stand(w: &mut World, p: V3) {
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
}

/// Everything there is: how many things and grams.
fn all(w: &World) -> (usize, i64) {
    let t = &w.region.person.things;
    (t.len(), t.iter().map(|t| t.g()).sum())
}

fn carried(w: &World) -> Vec<String> {
    let t = w.region.person.things.iter().filter(|t| t.carried());
    t.map(|t| t.id.clone()).collect()
}

/// On the road by the garage with a full pack and a wrench in the hand.
fn loaded() -> (World, V3) {
    let mut w = World::new(7);
    let r = w.fell_setup("fell", "air").unwrap().unwrap();
    let xz = r["xz"].as_array().unwrap();
    let q = [xz[0].as_f64().unwrap(), xz[1].as_f64().unwrap()];
    let eye = w.region.geo.point(&w.terrain, q[0], q[1], 1.65);
    let id = w.thing_make("wrench", Value::Null, TLoc::Hand);
    assert_eq!(w.thing_in_hand().unwrap().id, id);
    w.person_has("pistol");
    assert!(carried(&w).len() >= 8, "{:?}", carried(&w));
    (w, eye)
}

fn die(w: &mut World, at: V3) {
    let n = w.fight.fighter.deaths;
    w.hurt_player("проверка", 10_000, at);
    assert_eq!(w.fight.fighter.deaths, n + 1);
}

/// Take everything that the newest mark has, as a hand does it.
fn take_all(w: &mut World) {
    let ids: Vec<String> = (w.region.fell.list.last().unwrap().things.iter())
        .map(|x| x.0.clone())
        .collect();
    for id in ids {
        let at = w.thing_pos(&w.thing(&id).unwrap()).unwrap();
        let up = norm(sub(at, MOON_CENTER));
        let me = mad(at, up, 1.6);
        stand(w, me);
        let r = w.act(&json!({"kind": "thing_take", "thing": id, "actor_pos": me}));
        assert_eq!(r["ok"], true, "{r}");
        let r = w.act(&json!({"kind": "thing_stow", "thing": id, "actor_pos": me}));
        assert_eq!(r["ok"], true, "{r}");
    }
}

#[test]
fn on_the_road_everything_lies_where_the_player_fell() {
    let (mut w, eye) = loaded();
    let (was, had) = (all(&w), carried(&w));
    let inside: Vec<String> = (w.region.person.things.iter())
        .filter(|t| t.loc == TLoc::Pack)
        .map(|t| t.id.clone())
        .collect();
    assert!(!inside.is_empty());
    (w.fight.fighter.battery, w.fight.fighter.spares) = (5, 1);
    die(&mut w, eye);
    assert_eq!(all(&w), was, "the same things, gram for gram");
    assert!(carried(&w).is_empty(), "the bed gives nothing back");
    let pack = w.region.fell.list[0].things[0].0.clone();
    for id in &had {
        let t = w.thing(id).unwrap();
        let at = w.thing_pos(&t).unwrap();
        assert!(dist(at, eye) < REACH, "{}: {:.1} m", t.name, dist(at, eye));
        if inside.contains(id) {
            assert_eq!(t.loc, TLoc::Box { id: pack.clone() }, "{}", t.name);
        }
    }
    // The fuel of the weapons is what it was: a death charges nothing.
    let f = &w.fight.fighter;
    assert_eq!((f.battery, f.spares, f.health), (5, 1, 100));
    // The band knows where, and says it.
    let m = w.fell_json()[0].clone();
    assert!(dist(local(&m["at"]), eye) < 3.0, "{m}");
    assert!(m["names"].as_array().unwrap().len() >= 5, "{m}");
    let said = w.region.story.says.last().unwrap()["text"].to_string();
    assert!(said.contains("остались там, где вы упали"), "{said}");
    let d = w.facts.iter().rfind(|f| f.kind == "death").unwrap();
    assert_eq!(d.data["bed"]["place"], "hostel");
    assert_eq!(d.data["left"], had.len());
    // One that a foot has pushed a metre aside still lies there.
    let (id, loc) = w.region.fell.list[0].things[1].clone();
    let TLoc::World { pos, yaw } = loc else {
        panic!("{loc:?}")
    };
    let pos = add(pos, [1.1, 0.0, 0.0]);
    w.thing_move(&id, TLoc::World { pos, yaw });
    let n = m["names"].as_array().unwrap().len();
    assert_eq!(w.fell_json()[0]["names"].as_array().unwrap().len(), n);
    // One comes back and has it all again; the point goes out.
    take_all(&mut w);
    let mut now = carried(&w);
    let mut had = had;
    now.sort();
    had.sort();
    assert_eq!(now, had);
    assert_eq!(all(&w), was);
    w.t += 1.0;
    w.fell_tick();
    assert!(w.region.fell.list.is_empty());
    assert_eq!(w.fell_json(), json!([]));
}

fn local(v: &Value) -> V3 {
    [0, 1, 2].map(|k| v[k].as_f64().unwrap())
}

#[test]
fn from_a_vehicle_they_lie_at_its_door() {
    for (n, speed) in [(0, 0.0), (1, 14.0)] {
        let (mut w, _) = loaded();
        let i = w.fleet_index("v_rover1").unwrap();
        w.region.fleet.cars[i].seats[n] = "player".into();
        w.region.fleet.player = Some((i, n));
        let (pos, f) = {
            let c = &mut w.region.fleet.cars[i];
            c.v = speed;
            (c.pos, c.to_system([0.0, 1.5, 0.0]))
        };
        w.set_person(&[f[0], f[1], f[2], 2.0, 0.0, 0.0, 0.0]);
        let was = all(&w);
        die(&mut w, f);
        assert_eq!(all(&w), was);
        assert!(carried(&w).is_empty());
        assert!(w.region.fleet.player.is_none());
        let d = w.fleet_def(i).unwrap().clone();
        for (id, _) in w.region.fell.list[0].things.clone() {
            let at = w.thing_pos(&w.thing(&id).unwrap()).unwrap();
            let l = w.region.fleet.cars[i].to_local(at);
            assert!(dist(at, pos) < 6.0, "{l:?}");
            let under = l[0].abs() < d.wid * 0.5 - 0.1 && l[2].abs() < d.len * 0.5 - 0.1;
            assert!(!under, "under the wheels: {l:?}");
        }
        assert!(!w.region.fell.list[0].car.is_empty());
    }
}

#[test]
fn in_the_ship_they_lie_on_its_deck_and_go_with_it() {
    let (mut w, _) = loaded();
    // In the middle of the ship on one's feet, and in the pilot's seat. The
    // insurance takes the ship home from the station and from the outpost.
    for (place, mode, l) in [
        ("station", 0.0, [0.4, 1.45, -0.5]),
        ("outpost", 0.0, [0.4, 1.45, -3.0]),
        ("outpost", 1.0, [0.68, 1.3, -5.6]),
    ] {
        let pad = w.places.get(place).unwrap().pads[0].id.clone();
        assert!(w.put_on_pad(place, &pad));
        for kind in ["backpack", "canteen", "wrench"] {
            w.person_has(kind);
        }
        let e = w.ship.to_system(l);
        w.set_person(&[e[0], e[1], e[2], mode, 0.0, 0.0, 1.0]);
        let was = all(&w);
        die(&mut w, e);
        assert_eq!(w.ship_pad_place().as_deref(), Some("settlement"));
        assert_eq!(all(&w), was);
        assert!(carried(&w).is_empty());
        for (id, loc) in &w.region.fell.list.last().unwrap().things {
            let TLoc::Aboard { pos, .. } = loc else {
                panic!("{loc:?}")
            };
            let off = (pos[0] - l[0]).hypot(pos[2] - l[2]);
            assert!(off < 1.6, "{place}: {pos:?} from {l:?}");
            let at = w.thing_pos(&w.thing(id).unwrap()).unwrap();
            assert!(dist(at, w.ship.to_system(l)) < 4.0, "it went with the ship");
        }
        let m = &w.fell_json()[0];
        assert_eq!(m["name"], "на борту вашего судна", "{m}");
    }
}

/// The band can lead to it wherever it is: in the towns by their own metres, on
/// the open ground by the map; in a wagon it lies at the stop.
#[test]
fn the_band_knows_the_place_everywhere() {
    for (id, l) in [
        ("belt_station", None),
        ("station", None),
        ("city", None),
        ("settlement", Some([-29.4, 1.6, 361.4])),
        ("settlement", Some([0.0, 1.6, 448.5])),
        ("hub", None),
    ] {
        let (mut w, _) = loaded();
        let p = w.places.get(id).unwrap().clone();
        let eye = p.frame.to_system(l.unwrap_or(p.spawn));
        stand(&mut w, eye);
        die(&mut w, eye);
        let m = w.fell_json()[0].clone();
        assert_eq!(m["place"]["id"], id, "{m}");
        let q = local(&m["place"]["pos"]);
        assert!(dist(p.frame.to_system(q), eye) < 3.0, "{m}");
    }
    let (mut w, eye) = loaded();
    die(&mut w, eye);
    assert_eq!(w.fell_json()[0]["place"], Value::Null, "the open road");
    // In a wagon between two stops.
    let (mut w, _) = loaded();
    let c = w.places.get("city").unwrap().clone();
    let (eye, stop) = (add(c.spawn, [300.0, 20.0, 0.0]), c.spawn);
    let (eye, stop) = (c.frame.to_system(eye), c.frame.to_system(stop));
    let v = [
        eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0, stop[0], stop[1], stop[2],
    ];
    w.set_person(&v);
    die(&mut w, eye);
    assert!(dist(local(&w.fell_json()[0]["at"]), stop) < 3.0);
    stand(&mut w, eye);
    assert!(w.region.person.stop.is_none(), "out of the wagon");
}

#[test]
fn in_the_open_sky_they_hang_where_they_were_let_go() {
    let (mut w, _) = loaded();
    let g = w.places.get("station").unwrap().frame.origin;
    let eye = add(g, [90_000.0, 60_000.0, 0.0]);
    stand(&mut w, eye);
    let was = all(&w);
    die(&mut w, eye);
    assert_eq!(all(&w), was);
    assert!(carried(&w).is_empty());
    for (id, _) in &w.region.fell.list[0].things {
        let at = w.thing_pos(&w.thing(id).unwrap()).unwrap();
        assert!(dist(at, eye) < REACH, "{:.1} m", dist(at, eye));
    }
    assert_eq!(w.fell_json()[0]["name"], "открытый космос");
}

/// Wherever one falls in the places: nothing goes into a wall or off a ledge.
#[test]
fn in_every_place_a_hand_reaches_all_of_it() {
    let (w, _) = loaded();
    let (mut spots, mut bad) = (0, Vec::new());
    for (id, pl) in w.places.list.clone() {
        let mut at = vec![pl.spawn];
        for s in &pl.spots {
            if let Some(e) = super::super::local3(&s["exit"]) {
                at.push([e[0], e[1] + 1.6, e[2]]);
            }
        }
        for l in at {
            let eyes = pl.frame.to_system(l);
            let fall = Fall {
                eyes,
                ride: None,
                aboard: None,
            };
            let feet = w.surface_under(eyes, 0.2).pos;
            // Nobody stands there: the place's own way out of a seat is shut.
            if !w.fleet_room(mad(feet, pl.frame.y, 0.8), 0.1) {
                continue;
            }
            let list = w.fell_spots(&fall, 9);
            for loc in list {
                let TLoc::World { pos, .. } = loc else {
                    panic!("{loc:?}")
                };
                let q = pl.frame.to_local(pos);
                assert!(
                    dist(pos, feet) < 1.0,
                    "{id} {l:?}: {:.2} m",
                    dist(pos, feet)
                );
                let within = |s: &&crate::mvp::places::Solid| {
                    (0..3).all(|k| q[k] > s.min[k] + 0.02 && q[k] < s.max[k] - 0.02)
                };
                if let Some(s) = pl.solids.iter().find(within) {
                    bad.push(format!("{id} {l:?}: {q:?} in {:?}…{:?}", s.min, s.max));
                }
            }
            spots += 1;
        }
    }
    assert!(spots > 60, "{spots}");
    assert!(bad.is_empty(), "of {spots}: {bad:#?}");
}

/// Whatever one does before going back: dies again on the way, takes half,
/// throws the pack away, gives the point up. Nothing is made, nothing is lost.
#[test]
fn in_any_order_nothing_is_made_and_nothing_is_lost() {
    for seed in 0..6_u64 {
        let (mut w, me) = loaded();
        let was = all(&w);
        let mut r = seed.wrapping_mul(0x9E37_79B9).wrapping_add(11);
        let mut dice = |n: usize| {
            r ^= r << 13;
            r ^= r >> 7;
            r ^= r << 17;
            (r % n as u64) as usize
        };
        let mut deaths = 0;
        for step in 0..120 {
            stand(&mut w, me);
            let here: Vec<String> = (w.region.person.things.iter())
                .filter(|t| w.thing_pos(t).is_some_and(|q| dist(q, me) < REACH))
                .map(|t| t.id.clone())
                .collect();
            let one = here.get(dice(here.len().max(1))).cloned();
            let mut act = |kind: &str, a: Value| {
                let mut a = a;
                (a["kind"], a["actor_pos"]) = (json!(kind), json!(me));
                w.act(&a);
            };
            match (dice(8), one) {
                (0, _) if deaths < 12 => {
                    deaths += 1;
                    die(&mut w, me);
                }
                (1, _) => {
                    let no = w.region.fell.list.first().map_or(99, |m| m.no);
                    w.a_fell_forget(&json!({"no": no})).ok();
                }
                (2..=4, Some(id)) => act("thing_take", json!({"thing": id})),
                (5, Some(id)) => act("thing_stow", json!({"thing": id})),
                (6, _) => act("thing_drop", json!({"pos": me})),
                (_, Some(id)) => act("thing_put", json!({"into": id})),
                _ => {}
            }
            w.t += 0.6;
            w.fell_tick();
            assert_eq!(all(&w), was, "seed {seed}, step {step}");
            for m in &w.region.fell.list {
                assert!(!w.fell_left(m).is_empty(), "a point with nothing at it");
            }
            assert!(w.region.fell.list.len() <= MOST);
        }
        assert!(deaths > 2, "seed {seed}: {deaths}");
    }
}

#[test]
fn a_start_of_the_debugger_gives_it_all_back() {
    let (mut w, eye) = loaded();
    let mut had = carried(&w);
    die(&mut w, eye);
    let _ = w.region_setup("hands", "locker").unwrap();
    let mut now = carried(&w);
    had.sort();
    now.sort();
    assert_eq!(now, had);
    assert!(w.region.fell.list.is_empty());
}

#[test]
fn who_had_nothing_leaves_no_point() {
    let (mut w, eye) = loaded();
    die(&mut w, eye);
    let says = w.region.story.says.len();
    stand(&mut w, eye);
    die(&mut w, eye);
    assert_eq!(w.region.fell.list.len(), 1, "only the first one");
    assert_eq!(w.region.story.says.len(), says);
}
