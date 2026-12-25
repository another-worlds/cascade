//! The people of the places: what hurts them, what is left of them, who comes
//! after them.
use super::super::super::World;
use super::super::super::math::{V3, dist, mad, norm, sub};
use super::super::person::TLoc;
use super::{ASIDE, Stand};
use serde_json::{Value, json};
use std::collections::BTreeSet;

/// In the farm's yard, ten metres before the loader (law/tests.rs).
const YARD: V3 = [14.0, 0.16, 27.0];
const LOADER: &str = "farm/farm_loader";

fn stand(w: &mut World, place: &str, l: V3) -> V3 {
    let f = &w.places.get(place).unwrap().frame;
    let p = f.to_system([l[0], l[1] + 1.65, l[2]]);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    p
}

/// Run the people, the vehicles and the law for some seconds.
fn run(w: &mut World, s: f64) {
    let dt = 1.0 / 30.0;
    for _ in 0..(s / dt).round() as usize {
        w.t += dt;
        w.vehicle_tick(dt);
        w.folk_tick();
        w.law_tick(dt);
    }
}

fn act(w: &mut World, a: Value) -> Value {
    w.act(&a)
}

fn kinds(w: &World, kind: &str) -> usize {
    w.facts.iter().filter(|f| f.kind == kind).count()
}

fn who(w: &World, key: &str) -> Stand {
    let f = &w.region.folk;
    f.list[f.find(key).unwrap_or_else(|| panic!("no {key}"))].clone()
}

/// A point of somebody's body, so high over the feet, system frame.
fn over(w: &World, key: &str, high: f64) -> V3 {
    let s = who(w, key);
    let f = &w.places.get(&s.place).unwrap().frame;
    f.to_system([s.at[0], s.at[1] + high, s.at[2]])
}

fn draw(w: &mut World, p: V3) {
    let r = act(
        w,
        json!({"kind": "thing_draw", "actor_pos": p, "from": "sling"}),
    );
    assert_eq!(r["ok"], true, "{r}");
}

fn fire(w: &mut World, p: V3, to: V3) {
    round(w, p, to);
    run(w, 0.4);
}

/// One round of a burst: the next one a tenth of a second later.
fn round(w: &mut World, p: V3, to: V3) {
    let r = act(
        w,
        json!({"kind": "carbine_fire", "actor_pos": p, "dir": norm(sub(to, p))}),
    );
    assert_eq!(r["ok"], true, "{r}");
    run(w, 0.1);
}

/// What lies in a body: the kinds.
fn inside(w: &World, body: &str) -> Vec<String> {
    let l = TLoc::Box { id: body.into() };
    let all = w.region.person.things.iter().filter(|t| t.loc == l);
    all.map(|t| t.kind.clone()).collect()
}

#[test]
fn everybody_whom_the_pictures_show_is_known() {
    let w = World::new(205);
    let f = &w.region.folk;
    let keys: BTreeSet<&str> = f.list.iter().map(|s| s.key.as_str()).collect();
    assert_eq!(keys.len(), f.list.len(), "every one has a key of their own");
    let of = |p: &str| f.list.iter().filter(|s| s.place == p).count();
    // The crowds of the first places, the spots of the district.
    assert!(of("city") > 60 && of("station") > 90, "{}", of("city"));
    assert!(of("hub") >= 22 && of("settlement") > 25, "{}", of("hub"));
    assert!(of("raiders") >= 8 && of("prison") >= 12);
    for s in &f.list {
        assert!(!s.name.is_empty() && !s.role.is_empty(), "{s:?}");
        assert!(f.data.sets.contains_key(&s.set), "{s:?}");
    }
    for r in &f.data.roles {
        assert!(f.data.sets.contains_key(&r.set), "{}", r.set);
    }
    // Everything that they may have is a thing that the hands know.
    for d in f.data.sets.values().flatten() {
        assert!(w.region.data.things.contains_key(&d.k), "{}", d.k);
        assert!((0.0..=1.0).contains(&d.p) && d.n > 0);
    }
}

#[test]
fn a_burst_kills_and_the_body_has_what_the_person_had() {
    let mut w = World::new(205);
    let p = stand(&mut w, "farm", YARD);
    run(&mut w, 0.3);
    draw(&mut w, p);
    let chest = over(&w, LOADER, 1.2);
    fire(&mut w, p, chest);
    let i = w.region.folk.find(LOADER).unwrap();
    assert_eq!(w.region.folk.who[&i].hp, 52);
    assert_eq!((kinds(&w, "person_hit"), kinds(&w, "person_down")), (1, 0));
    // Low on the heels now: the same line goes over the head.
    fire(&mut w, p, chest);
    assert_eq!(w.region.folk.who[&i].hp, 52);
    // Seven more of these light rounds, less than a second of a burst.
    let low = over(&w, LOADER, 0.5);
    for _ in 0..7 {
        assert_eq!(kinds(&w, "person_down"), 0);
        round(&mut w, p, low);
    }
    assert_eq!(kinds(&w, "person_down"), 1);
    let o = w.region.folk.who[&i].clone();
    assert!(o.dead.is_some() && !o.body.is_empty());
    let deed = &w.region.law.deeds[0];
    assert_eq!(
        (w.region.law.deeds.len(), deed.kind.as_str()),
        (1, "murder")
    );
    assert_eq!(deed.org, "kupol");
    // A shot goes through where nobody stands any more.
    fire(&mut w, p, low);
    assert_eq!(kinds(&w, "person_down"), 1);

    let body = w.thing(&o.body).unwrap();
    assert_eq!(
        (body.kind.as_str(), body.name.as_str()),
        ("body", "Бен Ортега, грузчик")
    );
    let has = inside(&w, &o.body);
    assert!(has.contains(&"overalls".to_string()), "{has:?}");
    // It is the farm's: taken out by hand, before eyes that is a theft.
    let at = w.thing_pos(&body).unwrap();
    assert!(dist(at, over(&w, LOADER, 0.0)) < 1.0);
    let near = mad(at, w.places.get("farm").unwrap().frame.y, 1.2);
    w.set_person(&[near[0], near[1], near[2], 0.0, 0.0, 0.0, 0.0]);
    let r = act(
        &mut w,
        json!({"kind": "thing_take", "actor_pos": near, "thing": o.body}),
    );
    assert_eq!(r["ok"], false, "nobody carries it off: {r}");
    let l = TLoc::Box { id: o.body.clone() };
    let one = w.region.person.things.iter().find(|t| t.loc == l).unwrap();
    let (id, was) = (one.id.clone(), kinds(&w, "crime"));
    assert_eq!(one.owner.as_deref(), Some("kupol"));
    let r = act(
        &mut w,
        json!({"kind": "thing_stow", "actor_pos": near, "thing": id, "to": "pack"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(kinds(&w, "crime"), was + 1);
    assert_eq!(w.thing(&id).unwrap().loc, TLoc::Pack);
}

#[test]
fn a_bolt_into_the_head_is_enough_and_a_guard_bears_more() {
    let mut w = World::new(205);
    let p = stand(&mut w, "farm", YARD);
    run(&mut w, 0.3);
    draw(&mut w, p);
    let head = over(&w, LOADER, 1.62);
    fire(&mut w, p, head);
    assert_eq!(kinds(&w, "person_down"), 1);
    // At the hub's gate: a guard lives through the same.
    let mut w = World::new(205);
    let s = who(&w, "hub/hub_guard_2");
    assert!(s.guard && s.set == "guard");
    w.folk_hit(
        "folk:hub/hub_guard_2",
        25,
        over(&w, "hub/hub_guard_2", 1.62),
        "player",
    );
    let i = w.region.folk.find("hub/hub_guard_2").unwrap();
    assert_eq!(w.region.folk.who[&i].hp, 110 - 65);
    w.folk_hit(
        "folk:hub/hub_guard_2",
        60,
        over(&w, "hub/hub_guard_2", 0.5),
        "player",
    );
    let o = &w.region.folk.who[&i];
    let has = inside(&w, &o.body);
    assert!(
        has.contains(&"pistol".into()) && has.contains(&"vest".into()),
        "{has:?}"
    );
    let l = TLoc::Box { id: o.body.clone() };
    let mut all = w.region.person.things.iter().filter(|t| t.loc == l);
    let gun = all.find(|t| t.kind == "pistol").unwrap();
    assert!(gun.module.is_some(), "with its passport");
    assert!(w.region.arms.cells[&gun.id] > 0);
}

#[test]
fn the_dead_report_nothing() {
    let mut w = World::new(205);
    stand(&mut w, "farm", YARD);
    run(&mut w, 0.3);
    w.law_crime("theft", "farm", over(&w, LOADER, 1.0), "взят чужой ящик");
    run(&mut w, 1.0);
    assert_eq!(w.law_json()["report"]["witness"], "Бен Ортега");
    // Nobody else sees the yard: who called falls, and the call with them.
    w.region.law.deeds[0].wits.retain(|x| x.id == "farm_loader");
    let i = w.region.folk.find(LOADER).unwrap();
    let at = over(&w, LOADER, 1.0);
    w.folk_wound(i, 500, [0.0, 0.0, 1.0], at, "Ржавые", "");
    assert!(
        w.region.law.deeds[0]
            .wits
            .iter()
            .all(|x| x.state == "quiet")
    );
    run(&mut w, 20.0);
    assert!(w.law_records().is_empty(), "{:?}", w.region.law.records);
    let eyes = w.law_watchers(at);
    assert!(eyes.iter().all(|x| x.id != "farm_loader"));
    assert!(!w.folk_there("farm", "farm_loader") && w.folk_there("farm", "farm_packer"));
}

#[test]
fn a_body_goes_when_nobody_looks_and_somebody_else_comes() {
    let mut w = World::new(205);
    stand(&mut w, "farm", YARD);
    let i = w.region.folk.find(LOADER).unwrap();
    let at = over(&w, LOADER, 1.0);
    w.folk_wound(i, 500, [0.0, 0.0, 1.0], at, "Ржавые", "");
    let body = w.region.folk.who[&i].body.clone();
    let n = w.region.person.things.len();
    w.t += 1_000.0;
    run(&mut w, 1.0);
    assert!(w.thing(&body).is_some(), "it lies while somebody is near");
    stand(&mut w, "farm", [14.0, 0.16, 180.0]);
    run(&mut w, 1.2);
    assert!(w.thing(&body).is_none());
    assert!(w.region.person.things.len() < n - 1, "and what was on them");
    let o = &w.region.folk.who[&i];
    assert!(o.dead.is_none() && o.no == 1 && o.hp == 60);
    assert_ne!(w.folk_name(i), "Бен Ортега");
    let seen = w.law_watchers(at);
    assert!(
        seen.iter().any(|x| x.id == "farm_loader"),
        "with eyes again"
    );
    // The new one is remembered: the same face at the next look.
    let name = w.folk_name(i);
    run(&mut w, 2.0);
    assert_eq!(w.folk_name(i), name);
}

#[test]
fn who_walks_is_where_the_page_saw_them_and_nowhere_else() {
    let mut w = World::new(205);
    let key = "farm/farm_gardener_3";
    let s = who(&w, key);
    let way = s.way.expect("she walks");
    let p = stand(&mut w, "farm", [s.at[0], s.at[1], s.at[2] + 6.0]);
    let chest = |w: &World, at: V3| {
        let f = &w.places.get("farm").unwrap().frame;
        f.to_system([at[0], at[1] + 1.2, at[2]])
    };
    let mid = [
        (way[0][0] + way[1][0]) * 0.5,
        s.at[1],
        (way[0][1] + way[1][1]) * 0.5,
    ];
    let to = chest(&w, mid);
    let d = norm(sub(to, p));
    let met = |w: &World| w.folk_ray(p, d, 40.0).map(|x| x.1);
    let there = met(&w);
    assert_ne!(
        there.as_deref(),
        Some("folk:farm/farm_gardener_3"),
        "nobody told where"
    );
    let say = |w: &mut World, at: V3| {
        act(
            w,
            json!({"kind": "folk_here", "actor_pos": p, "list": [[key, at[0], at[1], at[2], 0.4, 1.74]]}),
        )
    };
    // Far off her way: nobody believes it.
    let r = say(&mut w, [mid[0] + ASIDE + 6.0, mid[1], mid[2] + ASIDE + 6.0]);
    assert_eq!(r["seen"], 0, "{r}");
    let r = say(&mut w, mid);
    assert_eq!(r["seen"], 1, "{r}");
    assert_eq!(met(&w).as_deref(), Some("folk:farm/farm_gardener_3"));
    w.t += 1.0;
    assert_ne!(
        met(&w).as_deref(),
        Some("folk:farm/farm_gardener_3"),
        "old news"
    );
}

#[test]
fn a_burst_reaches_everybody_near_and_a_wall_stops_it() {
    let mut w = World::new(205);
    stand(&mut w, "farm", YARD);
    let near = over(&w, LOADER, 0.2);
    w.folk_blast(near, 9.0, 130, "player", "гранатой");
    assert_eq!(kinds(&w, "person_down"), 1);
    let mut w = World::new(205);
    let s = who(&w, LOADER);
    let i = w.places.index("farm").unwrap();
    w.places.list[i]
        .1
        .solids
        .push(super::super::super::places::Solid {
            id: "test".into(),
            kind: "wall".into(),
            min: [s.at[0] - 3.0, 0.0, s.at[2] + 1.0],
            max: [s.at[0] + 3.0, 4.0, s.at[2] + 1.3],
        });
    let f = w.places.get("farm").unwrap().frame.clone();
    w.folk_blast(
        f.to_system([s.at[0], s.at[1] + 0.2, s.at[2] + 2.0]),
        9.0,
        130,
        "player",
        "гранатой",
    );
    assert_eq!(kinds(&w, "person_down") + kinds(&w, "person_hit"), 0);
}

#[test]
fn wheels_hurt_who_stands_in_the_way() {
    let mut w = World::new(205);
    stand(&mut w, "farm", YARD);
    let at = over(&w, LOADER, 0.0);
    let n = w.region.fleet.cars.iter().position(|c| !c.hidden).unwrap();
    w.region.fleet.player = Some((n, 0));
    let slow = w.region.fleet.cars[n].fwd();
    w.region.fleet.cars[n].pos = at;
    w.region.fleet.cars[n].vel = super::scale(slow, 1.5);
    w.folk_tick();
    assert_eq!(kinds(&w, "run_over"), 0, "at a walk it only pushes");
    w.region.fleet.cars[n].vel = super::scale(slow, 12.0);
    w.folk_tick();
    w.folk_tick();
    assert_eq!((kinds(&w, "run_over"), kinds(&w, "person_down")), (1, 1));
    let deed = &w.region.law.deeds[0];
    assert!(
        deed.kind == "murder" && deed.how.contains("машиной"),
        "{deed:?}"
    );
}

#[test]
fn the_fallen_of_a_squad_and_a_guard_of_the_prison_have_a_body() {
    let mut w = World::new(205);
    let p = stand(&mut w, "farm", YARD);
    run(&mut w, 0.3);
    let at = w.region.geo.xz(p);
    let id = w.squad_spawn("rust", "buggy", 2, [at[0] + 40.0, at[1]], 0.0, false);
    run(&mut w, 0.2);
    let of = format!("squad:{id}/1");
    let k = w.region.squads.group(&id).unwrap();
    let chest = w.region.squads.groups[k].men[1].pos;
    w.region_hit(&of, 1_000, chest, "Гарнизон");
    let b = w
        .region
        .folk
        .bodies
        .iter()
        .find(|b| b.of == of)
        .unwrap()
        .clone();
    let has = inside(&w, &b.thing);
    assert!(has.contains(&"battery".into()), "{has:?}");
    let l = TLoc::Box {
        id: b.thing.clone(),
    };
    assert!(
        (w.region.person.things.iter())
            .filter(|t| t.loc == l)
            .all(|t| t.owner.is_none())
    );
    // The group is gone: so are they.
    w.region.squads.groups.clear();
    w.region.folk.look_t = -9.0;
    w.folk_tick();
    assert!(w.thing(&b.thing).is_none());

    // The guard's own card opens the prison's doors, a clerk's pass does not.
    stand(&mut w, "prison", [24.6, 0.2, 0.2]);
    w.prison_tick(0.1);
    assert_eq!(w.prison_json()["card"], false);
    w.thing_make(
        "keycard",
        json!({"name": "Служебный пропуск"}),
        TLoc::Belt { slot: 2 },
    );
    assert_eq!(w.prison_json()["card"], false);
    let g = w.region.prison.guards[0].id.clone();
    w.prison_hit(&format!("guard:{g}"), 9_000, chest, "player");
    let of = format!("guard:{g}");
    let b = w
        .region
        .folk
        .bodies
        .iter()
        .find(|b| b.of == of)
        .unwrap()
        .clone();
    let l = TLoc::Box { id: b.thing };
    let card = w
        .region
        .person
        .things
        .iter()
        .find(|t| t.loc == l && t.kind == "keycard");
    let card = card.expect("every guard has one").id.clone();
    w.thing_move(&card, TLoc::Belt { slot: 3 });
    assert_eq!(w.prison_json()["card"], true);
}

#[test]
fn a_start_of_the_debugger_puts_everybody_back() {
    let mut w = World::new(205);
    let r = w.region_setup("folk", "body").unwrap().unwrap();
    assert_eq!(r["place"], "hub");
    assert_eq!(
        (kinds(&w, "person_down"), w.region.folk.bodies.len()),
        (1, 1)
    );
    assert_eq!(w.region.law.deeds.len(), 0, "nobody is blamed");
    let v = w.folk_json();
    assert_eq!(v["who"][0]["key"], "hub/hub_changer");
    assert!(v["who"][0]["dead"].is_number() && v["who"][0]["yaw"].is_number());
    w.region_setup("folk", "hall").unwrap().unwrap();
    assert!(w.region.folk.who.is_empty() && w.region.folk.bodies.is_empty());
    assert!(w.region.person.things.iter().all(|t| t.kind != "body"));
}
