//! The box of spares as a player's hands use it: bought and filled at the
//! workshop, taken from at the roadside, and nothing in it is made of nothing.
use super::*;
use crate::mvp::region::person::TLoc;

/// At the bed of the rover of the debugger's start, before the workshop.
fn at_works() -> (World, String, String, V3) {
    let mut w = World::new(3);
    let r = w.diag_setup("diag", "rover_battery").unwrap().unwrap();
    let car = r["car"].as_str().unwrap().to_string();
    let kit = r["kit"].as_str().unwrap().to_string();
    let i = w.fleet_index(&car).unwrap();
    // Enough for a whole set, out of the world as every pay is.
    w.pay("world", "player", 400, "тест").unwrap();
    let eye = w.region.fleet.cars[i].to_system([0.0, 1.6, 3.1]);
    w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    (w, car, kit, eye)
}

fn act(w: &mut World, eye: V3, kind: &str, mut a: Value) -> Value {
    a["kind"] = json!(kind);
    a["actor_pos"] = json!(eye);
    w.act(&a)
}

fn all(w: &World, car: &str, kit: &str) -> usize {
    let t = w.region.person.things.iter().find(|t| t.id == kit).unwrap();
    let nests = w.diag_nests(t);
    w.region.bay.on[car].len() + nests.iter().filter(|n| !n.is_empty()).count()
}

#[test]
fn a_box_is_bought_filled_and_feeds_the_case_on_the_road() {
    let (mut w, car, kit, eye) = at_works();
    let me = json!({"car": car});
    let money = w.econ.accounts["player"];
    let no = act(&mut w, eye, "bay_fill", me.clone());
    assert!(no["reason"].as_str().unwrap().contains("отсека"), "{no}");
    let r = act(&mut w, eye, "bay_fit", me.clone());
    assert_eq!(
        (r["ok"].clone(), r["paid"].clone()),
        (json!(true), json!(45))
    );
    let one = json!({"car": car, "unit": "battery/fuse"});
    let first = act(&mut w, eye, "bay_fill", one);
    assert_eq!(
        (first["n"].clone(), first["paid"].clone()),
        (json!(1), json!(8))
    );
    let r = act(&mut w, eye, "bay_fill", me.clone());
    assert_eq!(r["n"], 17, "{r}");
    let paid = r["paid"].as_i64().unwrap() + 45 + 8;
    assert_eq!(w.econ.accounts["player"], money - paid);
    assert_eq!(w.econ.accounts.values().sum::<i64>(), 0, "money is whole");
    // Far from the workshop: one spare for the case, what lay there goes back.
    let i = w.fleet_index(&car).unwrap();
    let nests = json!(["cooler/fuse", "", ""]);
    w.region
        .bay
        .on
        .get_mut(&car)
        .unwrap()
        .retain(|k| k != "cooler/fuse");
    w.diag_write(&kit, |m| m["nests"] = nests.clone());
    let n = all(&w, &car, &kit);
    let take = |u: &str| json!({"car": car, "unit": u});
    let far = add_xz(&mut w, i, &kit);
    let r = act(&mut w, far, "bay_take", take("battery/fuse"));
    assert_eq!(
        (r["ok"].clone(), r["out"].clone()),
        (json!(true), json!(true)),
        "{r}"
    );
    assert!(w.region.bay.on[&car].contains(&"cooler/fuse".to_string()));
    assert_eq!(all(&w, &car, &kit), n, "a spare is one thing");
    // The empty nest takes it back.
    let r = act(&mut w, far, "bay_take", take("battery/fuse"));
    assert_eq!(r["out"], false, "{r}");
    assert_eq!(all(&w, &car, &kit), n);
    // A case full of others gives them back: what has no free nest lies on the
    // lid, and the same again comes out of the drawer.
    let set = json!(["cooler/fuse", "cooler/filter", "cooler/sensor"]);
    w.diag_write(&kit, |m| m["nests"] = set.clone());
    let n = all(&w, &car, &kit);
    for u in ["motor/fuse", "motor/contact", "motor/key"] {
        let r = act(&mut w, far, "bay_take", take(u));
        assert_eq!(r["ok"], true, "{u}: {r}");
        assert_eq!(all(&w, &car, &kit), n);
    }
    let back = act(&mut w, far, "bay_take", take("motor/key"));
    assert_eq!(back["out"], false, "{back}");
    let no = act(&mut w, far, "bay_fill", me.clone());
    assert!(
        no["reason"].as_str().unwrap().contains("мастерской"),
        "{no}"
    );
    let no = act(&mut w, far, "bay_fit", json!({"car": car, "on": false}));
    assert!(
        no["reason"].as_str().unwrap().contains("мастерской"),
        "{no}"
    );
}

/// The vehicle and the case are far from every workshop; the eyes at its bed.
fn add_xz(w: &mut World, i: usize, kit: &str) -> V3 {
    w.fleet_place(i, 0.0, 900.0, 0.0);
    let c = &w.region.fleet.cars[i];
    let (eye, at) = (c.to_system([0.0, 1.6, 3.1]), c.to_system([1.6, 0.1, 2.2]));
    w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
    w.thing_move(kit, TLoc::World { pos: at, yaw: 0.0 });
    eye
}

#[test]
fn with_a_box_no_crate_stands_in_the_bed_and_less_goes_in() {
    let (mut w, car, _, eye) = at_works();
    let i = w.fleet_index(&car).unwrap();
    let cell = w.car_bed(i).unwrap();
    assert!(!w.car_bed_busy(i, cell));
    assert_eq!(act(&mut w, eye, "bay_fit", json!({"car": car}))["ok"], true);
    assert!(w.car_bed_busy(i, cell), "the bed is taken");
    assert!(w.fleet_free(i).is_empty(), "no loader puts a crate there");
    assert_eq!(w.bay_litres(&car), 66.0);
    // Out of the vehicle it waits as it was, and the next time costs nothing.
    act(&mut w, eye, "bay_fill", json!({"car": car}));
    let out = act(&mut w, eye, "bay_fit", json!({"car": car, "on": false}));
    assert_eq!(out["ok"], true);
    assert_eq!(w.bay_litres(&car), 0.0);
    let back = act(&mut w, eye, "bay_fit", json!({"car": car}));
    assert_eq!(back["paid"], 0);
    assert_eq!(w.region.bay.on[&car].len(), 18);
    // A vehicle that is not his any more gives the box back.
    let c = &mut w.region.fleet.cars[i];
    (c.rented, c.owner) = (false, "garage".into());
    w.bay_tick();
    assert_eq!((w.region.bay.on.len(), w.region.bay.kept.len()), (0, 1));
    assert_eq!(
        w.region.bay.kept[0].0, "garage",
        "it waits where it was rented"
    );
}

#[test]
fn a_poor_store_of_parts_sells_what_it_has_and_no_more() {
    let (mut w, car, _, eye) = at_works();
    assert_eq!(act(&mut w, eye, "bay_fit", json!({"car": car}))["ok"], true);
    let d = w.region.aid.data.works.clone();
    let have = w.net_stock(&d.node, &d.good);
    let gone = have - d.per * 3.5;
    w.net_take(&d.node, &d.good, gone, "тест").unwrap();
    let money = w.econ.accounts["player"];
    let r = act(&mut w, eye, "bay_fill", json!({"car": car}));
    assert_eq!(
        (r["n"].clone(), r["none"].clone()),
        (json!(3), json!(15)),
        "{r}"
    );
    assert_eq!(w.region.bay.on[&car].len(), 3);
    assert_eq!(
        w.econ.accounts["player"],
        money - r["paid"].as_i64().unwrap()
    );
    let no = act(&mut w, eye, "bay_fill", json!({"car": car}));
    assert_eq!(no["ok"], false, "{no}");
    assert_eq!(
        w.econ.accounts["player"],
        money - r["paid"].as_i64().unwrap()
    );
}

#[test]
fn the_repairmans_case_and_one_in_the_cab_are_not_taken_for_it() {
    let (mut w, car, kit, eye) = at_works();
    act(&mut w, eye, "bay_fit", json!({"car": car}));
    act(&mut w, eye, "bay_fill", json!({"car": car}));
    let take = json!({"car": car, "unit": "motor/fuse"});
    let hold = TLoc::Hold {
        car: car.clone(),
        hold: "dock".into(),
    };
    let was = w.thing(&kit).unwrap().loc.clone();
    w.thing_move(&kit, hold);
    let no = act(&mut w, eye, "bay_take", take.clone());
    assert!(no["reason"].as_str().unwrap().contains("кейс"), "{no}");
    w.thing_move(&kit, was);
    let his = std::mem::replace(&mut w.region.aid.kit, kit.clone());
    let no = act(&mut w, eye, "bay_take", take.clone());
    assert!(no["reason"].as_str().unwrap().contains("кейс"), "{no}");
    w.region.aid.kit = his;
    assert_eq!(act(&mut w, eye, "bay_take", take)["ok"], true);
}
