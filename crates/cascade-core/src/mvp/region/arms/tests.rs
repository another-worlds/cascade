//! Weapons as things: needles, cells, heat, the racks, the desks, what one
//! throws and what the fallen leave.
use super::super::super::World;
use super::super::super::math::{V3, dist, mad, norm, scale, sub};
use super::super::person::{TLoc, Thing};
use super::*;

/// The player's eyes at a point of a place, on foot.
fn stand(w: &mut World, place: &str, l: V3) -> V3 {
    let p = w.places.get(place).unwrap().frame.to_system(l);
    w.set_person(&[p[0], p[1], p[2], 0.0, 0.0, 0.0, 0.0]);
    p
}

fn at(w: &World, place: &str, l: V3) -> V3 {
    w.places.get(place).unwrap().frame.to_system(l)
}

fn act(w: &mut World, eye: V3, mut a: Value) -> Value {
    a["actor_pos"] = json!(eye);
    w.act(&a)
}

fn run(w: &mut World, s: f64) {
    let n = (s / 0.05).round() as usize;
    for _ in 0..n {
        w.t += 0.05;
        w.arms_tick(0.05);
    }
}

fn money(w: &World) -> i64 {
    w.econ.accounts.values().sum()
}

fn purse(w: &World) -> i64 {
    w.econ.accounts["player"]
}

fn aim(from: V3, to: V3) -> V3 {
    norm(sub(to, from))
}

fn fire(w: &mut World, eye: V3, kind: &str, to: V3, charged: bool) -> Value {
    act(
        w,
        eye,
        json!({"kind": "carbine_fire", "weapon": kind, "dir": aim(eye, to), "charged": charged}),
    )
}

const LANE: V3 = [-9.9, 1.66, -71.0];
const HALL: V3 = [39.35, 1.66, -58.2];

#[test]
fn a_fan_of_needles_is_deadly_close_and_nothing_far() {
    let mut w = World::new(1);
    let eye = stand(&mut w, "works", HALL);
    w.arms_give("shotgun", Value::Null, 500, true);
    let g = w.forge_gun("shotgun");
    let one = g.shot(false).1;
    assert!(g.pellets >= 7 && one * g.pellets >= 90, "{g:?}");
    assert_eq!(g.hurts(one, 8.0), one, "whole at eight metres");
    assert!(g.hurts(one, 22.0) < one * 2 / 3, "weak at twenty two");
    assert!(g.hurts(one, 40.0) * g.pellets <= 9, "a push at forty");
    // The same trigger, the same fan: only its turn differs.
    let m8 = at(&w, "works", [48.6, 1.42, -59.75]);
    let r = fire(&mut w, eye, "shotgun", m8, false);
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(r["pellets"].as_array().unwrap().len(), g.pellets as usize);
    w.forge_tick(0.05);
    let range = &w.region.forge.range;
    assert_eq!(range.target, "m8");
    assert!(
        range.hits >= 6,
        "most needles in the near target: {range:?}"
    );
    // At fifty metres of the open range nothing arrives.
    let eye = stand(&mut w, "works", LANE);
    w.t += 3.0;
    let l50 = at(&w, "works", [40.6, 1.6, -72.6]);
    let r = fire(&mut w, eye, "shotgun", l50, false);
    assert_eq!(r["ok"], true, "{r}");
    w.forge_tick(0.05);
    let range = &w.region.forge.range;
    assert_eq!((range.target.as_str(), range.hits), ("l50", 0));
}

#[test]
fn the_rifle_is_charged_and_reaches_the_far_target_alone() {
    let mut w = World::new(1);
    let eye = stand(&mut w, "works", LANE);
    w.arms_give("smg", Value::Null, 500, true);
    let far = at(&w, "works", [140.6, 1.9, -71.0]);
    let r = fire(&mut w, eye, "smg", far, false);
    assert_eq!(r["ok"], true, "{r}");
    w.forge_tick(0.05);
    let miss = w.facts.iter().rev().find(|f| f.kind == "range_miss");
    assert_eq!(
        miss.unwrap().data["short"],
        true,
        "it does not carry so far"
    );
    w.t += 1.0;
    let smg = w.thing_in_hand().unwrap().id;
    w.thing_gone(&smg, "");
    w.arms_give("rifle", Value::Null, 560, true);
    let r = fire(&mut w, eye, "rifle", far, false);
    assert_eq!(r["ok"], false, "it fires only charged: {r}");
    for _ in 0..3 {
        w.t += 3.0;
        let r = fire(&mut w, eye, "rifle", far, true);
        assert_eq!(r["ok"], true, "{r}");
        w.forge_tick(0.05);
    }
    let range = &w.region.forge.range;
    assert_eq!(
        (range.target.as_str(), range.hits),
        ("l150", 3),
        "{range:?}"
    );
    // Nobody is troubled by the open range, and the shots are no crime.
    assert!(!w.facts.iter().any(|f| f.kind == "crime"));
}

#[test]
fn every_weapon_keeps_its_own_cell() {
    let mut w = World::new(1);
    let eye = stand(&mut w, "works", LANE);
    let a = w.arms_give("shotgun", Value::Null, 500, true);
    let full = w.arms_cell("shotgun");
    let to = at(&w, "works", [40.6, 1.6, -72.6]);
    assert_eq!(fire(&mut w, eye, "shotgun", to, false)["ok"], true);
    let cost = w.forge_gun("shotgun").shot(false).0;
    assert_eq!(w.arms_cell_of(&a, "shotgun"), full - cost);
    // Another one is full: what was fired out of the first stays with it.
    w.thing_gone(&a, "");
    let b = w.arms_give("shotgun", Value::Null, 500, true);
    assert_eq!(w.arms_cell_of(&b, "shotgun"), full);
    // A dry cell says so, a spare battery fills it, and it takes its time.
    w.arms_set_cell("shotgun", 1);
    w.t += 5.0;
    let r = fire(&mut w, eye, "shotgun", to, false);
    assert_eq!(r["ok"], false);
    assert!(
        r["reason"].as_str().unwrap().contains("R"),
        "it says what to do: {r}"
    );
    let spares = w.fight.fighter.spares;
    let r = act(
        &mut w,
        eye,
        json!({"kind": "carbine_reload", "weapon": "shotgun"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.fight.fighter.spares, spares - 1);
    assert_eq!(w.arms_cell("shotgun"), 1, "not yet");
    for _ in 0..90 {
        w.t += 0.05;
        w.fight_tick(0.05);
    }
    assert_eq!(w.arms_cell("shotgun"), full);
}

#[test]
fn a_burst_heats_the_smg_until_it_stops() {
    let mut w = World::new(1);
    let eye = stand(&mut w, "works", LANE);
    w.arms_give("smg", Value::Null, 500, true);
    let to = at(&w, "works", [40.6, 1.6, -72.6]);
    let mut n = 0;
    let why = loop {
        w.t += 0.056;
        let r = fire(&mut w, eye, "smg", to, false);
        if r["ok"] != true {
            break r["reason"].as_str().unwrap().to_string();
        }
        n += 1;
        assert!(n < 60, "it never stops");
    };
    assert!(n >= 14, "a burst of {n}");
    assert!(why.contains("перегрет"), "{why}");
    w.t += 3.0;
    assert_eq!(fire(&mut w, eye, "smg", to, false)["ok"], true);
}

#[test]
fn a_weapon_is_taken_off_the_rack_looked_at_paid_or_hung_back() {
    let mut w = World::new(1);
    let eye = stand(&mut w, "garrison", [18.1, 1.65, -30.4]);
    run(&mut w, 0.2);
    let take = |i: usize| json!({"kind": "arms_take", "rack": "armoury_rack", "i": i});
    // A stranger gets nothing, and is told why.
    let r = act(&mut w, eye, take(2));
    assert_eq!(r["ok"], false);
    assert!(r["reason"].as_str().unwrap().contains("знакомый"), "{r}");
    w.law_rep("garrison", 80, "");
    let (sum, had) = (money(&w), purse(&w));
    let _ = w.pay("n:works", "player", 2_000, "аванс");
    let had = had + 2_000;
    // Out of reach is out of reach (BODY-2).
    let far = at(&w, "garrison", [14.0, 1.65, -34.0]);
    assert_eq!(act(&mut w, far, take(2))["ok"], false);
    let r = act(&mut w, eye, take(2));
    assert_eq!(r["ok"], true, "{r}");
    let (id, price) = (
        r["thing"].as_str().unwrap().to_string(),
        r["price"].as_i64().unwrap(),
    );
    assert!(price > 90, "{price}");
    assert_eq!(w.thing_in_hand().unwrap().id, id);
    assert_eq!(purse(&w), had, "looking costs nothing");
    // Back on its hook.
    let r = act(
        &mut w,
        eye,
        json!({"kind": "arms_put", "rack": "armoury_rack"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    assert!(w.region.arms.unpaid.is_empty());
    // Taken again, with a grenade, and paid at the desk.
    assert_eq!(act(&mut w, eye, take(2))["ok"], true);
    let near = stand(&mut w, "garrison", [18.1, 1.65, -30.4]);
    let r = act(&mut w, near, take(10));
    assert_eq!(r["ok"], true, "{r}");
    let frag = r["price"].as_i64().unwrap();
    let desk = stand(&mut w, "garrison", [16.6, 1.65, -26.2]);
    let r = act(&mut w, desk, json!({"kind": "arms_pay"}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(r["price"], price + frag);
    assert_eq!(purse(&w), had - price - frag);
    assert_eq!(money(&w), sum, "money only changes hands");
    let t = w.thing(&id).unwrap();
    assert!(t.owner.is_none() && !t.stolen && t.carried());
    // Out of the door with it: nobody minds.
    stand(&mut w, "garrison", [12.0, 1.65, -37.0]);
    run(&mut w, 0.5);
    assert!(!w.facts.iter().any(|f| f.kind == "arms_stolen"));
    // The empty hook fills again after a while, out of the node's stock.
    stand(&mut w, "garrison", [12.0, 1.65, -30.0]);
    let before = w.net_stock("garrison", "ammo");
    w.t += w.region.arms.data.restock_s + 1.0;
    run(&mut w, 0.1);
    assert!(w.net_stock("garrison", "ammo") < before);
}

#[test]
fn who_walks_out_without_paying_has_stolen_it() {
    let mut w = World::new(1);
    w.law_rep("garrison", 80, "");
    let eye = stand(&mut w, "garrison", [18.1, 1.65, -30.4]);
    run(&mut w, 0.2);
    let r = act(
        &mut w,
        eye,
        json!({"kind": "arms_take", "rack": "armoury_rack", "i": 3}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let id = r["thing"].as_str().unwrap().to_string();
    // Dropped on the floor of the shop it goes back by itself.
    stand(&mut w, "garrison", [12.0, 1.65, -37.0]);
    run(&mut w, 0.2);
    let f = w.facts.iter().find(|f| f.kind == "arms_stolen");
    assert_eq!(f.expect("a theft").data["thing"], id);
    assert!(
        w.facts
            .iter()
            .any(|f| f.kind == "crime" && f.data["crime"] == "theft")
    );
    let t = w.thing(&id).unwrap();
    assert!(t.stolen && t.owner.as_deref() == Some("garrison"));
    assert!(w.law_rep_of("garrison") < 80);
    // No desk of the law's side buys it, the black market does, for less.
    let d = w.adata();
    let (north, black) = (d.shop("north").unwrap(), d.shop("black").unwrap());
    assert!(w.sale_price(north, &t).is_err());
    let (cheap, _) = w.sale_price(black, &t).unwrap();
    let mut clean = t.clone();
    clean.stolen = false;
    clean.owner = None;
    let (full, _) = w.sale_price(black, &clean).unwrap();
    assert!(cheap * 3 < full * 2, "{cheap} of {full}");
}

#[test]
fn an_unpaid_weapon_does_not_fire_and_hangs_again_after_a_death() {
    let mut w = World::new(1);
    w.law_rep("garrison", 80, "");
    let eye = stand(&mut w, "garrison", [18.1, 1.65, -30.4]);
    run(&mut w, 0.2);
    let take = |i: usize| json!({"kind": "arms_take", "rack": "armoury_rack", "i": i});
    // A grenade neither: not its lever, not the throw.
    let r = act(&mut w, eye, take(10));
    assert_eq!(r["ok"], true, "{r}");
    for a in [
        json!({"kind": "arms_cook"}),
        json!({"kind": "arms_throw", "vel": [0.0, 1.0, 5.0]}),
    ] {
        let r = act(&mut w, eye, a);
        assert!(r["reason"].as_str().unwrap().contains("оплатите"), "{r}");
    }
    let r = act(
        &mut w,
        eye,
        json!({"kind": "arms_put", "rack": "armoury_rack"}),
    );
    assert_eq!(r["ok"], true, "{r}");
    let r = act(&mut w, eye, take(2));
    assert_eq!(r["ok"], true, "{r}");
    let t = w.thing_in_hand().unwrap();
    let to = mad(eye, aim(eye, at(&w, "garrison", [12.0, 1.65, -30.0])), 5.0);
    let r = fire(&mut w, eye, &t.kind, to, false);
    assert_eq!(r["ok"], false, "{r}");
    assert!(r["reason"].as_str().unwrap().contains("оплатите"), "{r}");
    // Killed with it in the hands: he wakes elsewhere and is no thief.
    w.region_wake(None);
    assert!(w.region.arms.unpaid.is_empty());
    stand(&mut w, "hostel", [0.0, 1.65, 0.0]);
    run(&mut w, 0.5);
    assert!(!w.facts.iter().any(|f| f.kind == "arms_stolen"));
    assert!(!w.thing(&t.id).unwrap().carried(), "it hangs on its hook");
}

/// A weapon of the factory's or better parts, not in the world.
fn built(w: &mut World, kind: &str, q: i64) -> Thing {
    let parts = w.region.forge.data.weapons[kind].start.clone();
    let id = w.arms_make(kind, &parts, q, "вы", None, TLoc::Hand);
    let t = w.thing(&id).unwrap();
    w.thing_gone(&id, "");
    t
}

#[test]
fn a_desk_pays_for_quality_less_for_every_next_one_and_forgets() {
    let mut w = World::new(1);
    let d = w.adata();
    let north = d.shop("north").unwrap();
    for kind in ["carbine", "pistol", "shotgun", "smg", "rifle"] {
        let price = |w: &mut World, q: i64| {
            let t = built(w, kind, q);
            w.sale_price(north, &t).unwrap().0
        };
        let (bad, mid, good) = (price(&mut w, 300), price(&mut w, 500), price(&mut w, 800));
        assert!(bad < mid && mid < good, "{kind}: {bad} {mid} {good}");
    }
    let desk = stand(&mut w, "works", [62.6, 1.65, -31.2]);
    let sum = money(&w);
    let mut prices = Vec::new();
    for _ in 0..3 {
        let had = purse(&w);
        let id = w.arms_give("smg", Value::Null, 600, true);
        let r = act(&mut w, desk, json!({"kind": "arms_sell", "thing": id}));
        assert_eq!(r["ok"], true, "{r}");
        let p = r["price"].as_i64().unwrap();
        assert_eq!(purse(&w), had + p);
        assert!(w.thing(&id).is_none(), "it is in the stock");
        prices.push(p);
    }
    assert!(prices[0] > prices[1] && prices[1] > prices[2], "{prices:?}");
    assert_eq!(money(&w), sum);
    // A quarter of an hour forgets one piece.
    let t = built(&mut w, "smg", 600);
    let (now, _) = w.sale_price(north, &t).unwrap();
    w.t += d.glut.s;
    let (later, _) = w.sale_price(north, &t).unwrap();
    assert!(later > now, "{now} → {later}");
    w.t += 3.0 * d.glut.s;
    assert_eq!(w.sale_price(north, &t).unwrap().0, prices[0]);
}

#[test]
fn nothing_is_bought_at_a_rack_to_be_sold_at_a_desk() {
    let mut w = World::new(1);
    w.law_rep("garrison", 1_000, "");
    w.law_rep("rust", 1_000, "");
    let d = w.adata();
    for (place, l) in [
        ("garrison", [18.1, 1.65, -30.4]),
        ("raiders", [-20.8, 1.65, -31.9]),
    ] {
        stand(&mut w, place, l);
        run(&mut w, 0.2);
    }
    let on: Vec<Thing> = (w.region.person.things.iter())
        .filter(|t| matches!(&t.loc, TLoc::Spot { id, .. } if id.contains('#')))
        .cloned()
        .collect();
    assert!(on.len() >= 20, "both racks hang: {}", on.len());
    for t in on {
        let asks = d
            .shops
            .iter()
            .filter(|s| s.ask > 0.0)
            .map(|s| w.shop_price(s, &t))
            .min()
            .unwrap();
        let mut mine = t.clone();
        mine.owner = None;
        for s in &d.shops {
            if let Ok((pays, _)) = w.sale_price(s, &mine) {
                assert!(pays < asks, "{}: bought {asks}, sold {pays}", t.name);
            }
        }
    }
}

#[test]
fn a_weapon_of_own_metal_pays_better_than_the_metal() {
    let mut w = World::new(1);
    let d = w.adata();
    let f = w.fdata();
    let north = d.shop("north").unwrap();
    for (kind, def) in &f.weapons {
        // What the metal of its parts brings at the works' market, and what
        // the ready parts cost there.
        let (mut metal, mut ready) = (0.0, 0);
        for p in def.start.values().map(|p| &f.parts[p]) {
            if let Some(m) = &p.make {
                let per = w.arms_unit_g(&m.good);
                metal += w.net_price("works", &m.good) as f64 * m.g as f64 / per;
            }
            ready += p.ready.as_ref().map_or(0, |r| r.price);
        }
        let t = built(&mut w, kind, 560);
        let (pays, _) = w.sale_price(north, &t).unwrap();
        let work = pays as f64 - ready as f64 - metal;
        assert!(work > 25.0, "{kind}: {pays} − {ready} − {metal:.1}");
    }
}

fn thrown(w: &mut World, eye: V3, kind: &str, vel: V3) -> Value {
    let id = w.thing_make(kind, Value::Null, TLoc::Gone);
    w.thing_give(&id);
    w.thing_to_hand(&id).unwrap();
    act(w, eye, json!({"kind": "arms_throw", "vel": vel}))
}

#[test]
fn a_throw_goes_where_the_ring_of_the_aim_was() {
    let mut w = World::new(1);
    let eye = stand(&mut w, "works", [20.0, 1.66, -80.0]);
    let id = w.thing_make("frag", Value::Null, TLoc::Gone);
    w.thing_give(&id);
    w.thing_to_hand(&id).unwrap();
    let f = w.places.get("works").unwrap().frame.clone();
    let vel = scale(norm(f.dir_to_system([0.8, 0.02, -0.5])), 11.0);
    let a = act(&mut w, eye, json!({"kind": "arms_aim", "vel": vel}));
    assert_eq!(a["ok"], true, "{a}");
    let r = act(&mut w, eye, json!({"kind": "arms_throw", "vel": vel}));
    assert_eq!(r["ok"], true, "{r}");
    let p = |v: &Value| super::super::local3(v).unwrap();
    assert!(dist(p(&a["at"]), p(&r["at"])) < 0.01);
    let to = f.to_local(p(&r["at"]));
    assert!(to[1] > -0.4 && to[1] < 0.6, "it lies on the ground: {to:?}");
    let far = dist(p(&r["at"]), eye);
    assert!((8.0..60.0).contains(&far), "{far}");
    assert!(w.thing(&id).is_none());
    // It goes off after its fuse, not before.
    run(&mut w, 3.8);
    assert!(!w.facts.iter().any(|f| f.kind == "arms_boom"));
    run(&mut w, 0.4);
    assert!(w.facts.iter().any(|f| f.kind == "arms_boom"));
}

/// A group of raiders on open ground before the player.
fn raiders(w: &mut World, xz: [f64; 2], n: usize) -> String {
    w.squad_spawn("rust", "", n, xz, 0.0, false)
}

#[test]
fn fragments_hurt_by_distance_and_a_wall_shields() {
    let mut w = World::new(1);
    let c = w.region.geo.xz(at(&w, "works", [20.0, 0.0, -110.0]));
    let id = raiders(&mut w, c, 2);
    let k = w
        .region
        .squads
        .groups
        .iter()
        .position(|g| g.id == id)
        .unwrap();
    let man = w.region.squads.groups[k].men[0].pos;
    let up = norm(sub(man, MOON));
    let hp = w.region.squads.groups[k].men[0].hp;
    let far = mad(
        man,
        norm(super::super::super::math::cross(up, [0.3, 0.1, 0.9])),
        6.0,
    );
    w.set_person(&[0.0; 7]);
    w.region.person.eyes = Some(mad(man, up, 60.0));
    w.throw_boom("frag", mad(far, up, 0.1), far);
    let m = &w.region.squads.groups[k].men[0];
    let hurt = hp - m.hp;
    assert!(hurt > 0 && m.up(), "six metres wound: {hurt}");
    let near = m.pos;
    w.throw_boom("frag", mad(near, up, 0.1), near);
    assert!(
        !w.region.squads.groups[k].men[0].up(),
        "at the feet it kills"
    );
    // His weapon lies beside him with a part of its charge.
    let loot = w.region.arms.dropped.first().cloned();
    if let Some((id, _)) = loot {
        let t = w.thing(&id).unwrap();
        assert!(t.owner.is_none() && dist(w.thing_pos(&t).unwrap(), near) < 3.0);
    }
    // Behind the hall's wall nobody is hurt.
    let eye = stand(&mut w, "works", [6.0, 1.66, -64.0]);
    let hp = w.fight.fighter.health;
    let inside = at(&w, "works", [6.0, 0.1, -60.2]);
    w.throw_boom("frag", inside, inside);
    assert_eq!(w.fight.fighter.health, hp, "the wall is between");
    // His own at his feet does hurt the player.
    let feet = mad(eye, norm(sub(eye, MOON)), -1.5);
    w.throw_boom("frag", feet, eye);
    let f = &w.fight.fighter;
    assert!(f.health < hp || f.deaths > 0, "danger to oneself");
}

const MOON: V3 = super::super::super::terrain::MOON_CENTER;

#[test]
fn smoke_hides_people_from_squads_gunmen_and_the_law() {
    let mut w = World::new(1);
    let a = at(&w, "works", [20.0, 1.6, -90.0]);
    let b = at(&w, "works", [60.0, 1.6, -90.0]);
    let mid = at(&w, "works", [40.0, 0.1, -90.0]);
    stand(&mut w, "works", [20.0, 1.6, -90.0]);
    assert!(w.law_clear(a, b) && !w.smoke_between(a, b));
    w.throw_boom("smoke", mid, mid);
    assert!(!w.smoke_between(a, b), "it needs a moment to grow");
    run(&mut w, 2.5);
    assert!(w.smoke_between(a, b) && !w.law_clear(a, b));
    // Past the cloud the way is clear.
    let c = at(&w, "works", [60.0, 1.6, -120.0]);
    assert!(!w.smoke_between(a, c));
    run(&mut w, 26.0);
    assert!(!w.smoke_between(a, b), "it is gone");
}

#[test]
fn a_flash_blinds_who_sees_it_and_a_held_one_goes_off_in_the_hand() {
    let mut w = World::new(1);
    let c = w.region.geo.xz(at(&w, "works", [20.0, 0.0, -110.0]));
    let id = raiders(&mut w, c, 2);
    let k = w
        .region
        .squads
        .groups
        .iter()
        .position(|g| g.id == id)
        .unwrap();
    let man = w.region.squads.groups[k].men[0].pos;
    let eye = stand(&mut w, "works", [20.0, 1.66, -72.0]);
    w.throw_boom("stun", man, man);
    let m = &w.region.squads.groups[k].men[0];
    assert!(m.stun > w.t + 2.0 && m.up());
    assert!(w.region.arms.stun.is_none(), "forty metres are far enough");
    // The lever goes in the hand and the player waits too long.
    let deaths = w.fight.fighter.deaths;
    let id = w.thing_make("frag", Value::Null, TLoc::Gone);
    w.thing_give(&id);
    w.thing_to_hand(&id).unwrap();
    let r = act(&mut w, eye, json!({"kind": "arms_cook"}));
    assert_eq!(r["left"], 4.0, "{r}");
    run(&mut w, 4.2);
    assert!(w.thing(&id).is_none());
    assert_eq!(w.fight.fighter.deaths, deaths + 1, "nobody survives that");
    // A smoke canister is not held back, it opens where it falls.
    let r = thrown(&mut w, eye, "smoke", [0.0, 0.0, 0.0]);
    assert_eq!(r["ok"], false, "no direction: {r}");
}

#[test]
fn a_fallen_soldiers_weapon_is_the_garrisons() {
    let mut w = World::new(1);
    let p = at(&w, "works", [20.0, 0.0, -100.0]);
    let eye = stand(&mut w, "works", [20.0, 1.6, -100.6]);
    let ours = w.arms_drop("smg", "garrison", p, 5);
    let theirs = w.arms_drop("shotgun", "rust", p, 6);
    let (a, b) = (w.thing(&ours).unwrap(), w.thing(&theirs).unwrap());
    assert_eq!(a.owner.as_deref(), Some("garrison"));
    assert!(b.owner.is_none());
    let full = w.arms_worth(&a);
    assert!(full > 60.0);
    let left = w.arms_cell_of(&theirs, "shotgun");
    let r = act(&mut w, eye, json!({"kind": "thing_take", "thing": theirs}));
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(w.arms_cell("shotgun"), left, "with what was left in it");
    assert!(!w.thing(&theirs).unwrap().stolen);
    let r = act(&mut w, eye, json!({"kind": "thing_take", "thing": ours}));
    assert_eq!(r["ok"], true, "{r}");
    assert!(w.thing(&ours).unwrap().stolen, "the garrison's is a theft");
}
