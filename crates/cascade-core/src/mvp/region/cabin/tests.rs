//! From a seat of the rover: what rides in the cab is taken by the hand and
//! put back, a thing has one place, nobody reaches it from outside.
use super::*;

struct Man {
    w: World,
    car: usize,
    id: String,
}

impl Man {
    /// In the driver's seat of a rover of his own.
    fn new() -> Man {
        let mut w = World::new(1);
        let i = w.fleet_spawn("rover", "civil", "player", 0.0, 900.0, 0.0);
        w.region.fleet.cars[i].locked = false;
        let id = w.region.fleet.cars[i].id.clone();
        let mut m = Man { w, car: i, id };
        m.eyes([-1.4, 1.5, -0.1]);
        m
    }
    fn eyes(&mut self, p: V3) {
        let e = self.w.region.fleet.cars[self.car].to_system(p);
        self.w.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
    }
    fn act(&mut self, kind: &str, hold: &str) -> Value {
        let at = self.w.region.person.eyes;
        let a = json!({"kind": kind, "car": self.id, "seat": 0, "hold": hold, "actor_pos": at});
        self.w.act(&a)
    }
    fn yes(&mut self, kind: &str, hold: &str) -> Value {
        let r = self.act(kind, hold);
        assert_eq!(r["ok"], true, "{kind} {hold}: {r}");
        r
    }
    fn no(&mut self, kind: &str, hold: &str) -> String {
        let r = self.act(kind, hold);
        assert_eq!(r["ok"], false, "{kind} {hold}: {r}");
        r["reason"].as_str().unwrap().to_string()
    }
    fn sit(&mut self) {
        self.yes("vehicle_enter", "");
        self.eyes([-0.42, 1.42, -0.12]);
    }
    fn at(&self, hold: &str) -> Value {
        self.w.cabin_json()["cars"][&self.id][hold].clone()
    }
}

#[test]
fn the_places_fit_the_vehicles_and_the_things() {
    let (c, r) = (Cabin::load().data, super::super::data::RegionData::load());
    for (kind, holds) in &c.holds {
        let d = &r.vehicles[kind];
        for (id, h) in holds {
            assert!(h.p[0].abs() < d.wid / 2.0 && h.p[1] < d.hei, "{kind}/{id}");
            // Everybody in the front reaches it without leaving the seat.
            for s in d.seats.iter().take(2) {
                assert!(dist(s.eye, h.p) < c.reach, "{kind}/{id} from {}", s.id);
            }
            assert!(!h.kinds.is_empty() || !h.slots.is_empty());
            for k in h.kinds.iter().chain([&h.gives]).filter(|k| !k.is_empty()) {
                assert!(r.things.contains_key(k), "{kind}/{id}: {k}");
            }
            assert!(h.gives.is_empty() || h.takes(&h.gives, &r.things[&h.gives]));
        }
    }
}

#[test]
fn what_rides_in_the_cab_is_taken_from_the_seat_and_put_back() {
    let mut m = Man::new();
    // The rover left the factory with a case and a bottle, and no thing is
    // made for them before a hand comes.
    let n = m.w.region.person.things.len();
    assert_eq!(m.at("dock")["kind"], "diagkit");
    assert_eq!(m.at("ring")["kind"], "bottle");
    assert!(m.at("rack").is_null());
    assert_eq!(m.w.region.person.things.len(), n);
    // The bottle by the seat only from the seat; the case through the open door
    // too, but not from afar, not out of a shut vehicle and not on the move.
    assert!(m.no("cabin_take", "ring").contains("сядьте"));
    m.eyes([-3.2, 1.6, 0.0]);
    assert!(m.no("cabin_take", "dock").contains("далеко"));
    m.eyes([-1.75, 1.6, 0.1]);
    m.w.region.fleet.cars[m.car].locked = true;
    assert!(m.no("cabin_take", "dock").contains("сядьте"));
    m.w.region.fleet.cars[m.car].locked = false;
    m.yes("cabin_take", "dock");
    m.yes("cabin_put", "dock");
    m.eyes([-1.4, 1.5, -0.1]);
    m.sit();
    let kit = m.yes("cabin_take", "dock")["thing"].clone();
    let t = m.w.thing(kit.as_str().unwrap()).unwrap();
    assert_eq!(t.loc, TLoc::Hand);
    let nests = ["cooler/fuse", "cooler/filter", "cooler/sensor"];
    assert_eq!(t.module.as_ref().unwrap()["nests"], json!(nests));
    assert!(m.at("dock").is_null(), "there is one case");
    assert!(m.no("cabin_take", "dock").contains("пусто"));
    // Every place takes its own.
    assert!(m.no("cabin_put", "ring").contains("не встанет"));
    assert!(m.no("cabin_put", "rack").contains("не встанет"));
    m.yes("cabin_put", "dock");
    assert_eq!(m.at("dock")["id"], kit);
    assert!(m.no("cabin_put", "dock").contains("ничего нет"));
    // The case leaves the vehicle in the hand, too.
    m.yes("cabin_take", "dock");
    m.yes("vehicle_leave", "");
    assert!(m.at("dock").is_null());
    // Back into it through the door, but not while it drives.
    m.w.region.fleet.cars[m.car].vel = [3.0, 0.0, 0.0];
    assert!(m.no("cabin_put", "dock").contains("сядьте"));
    m.w.region.fleet.cars[m.car].vel = [0.0; 3];
    m.eyes([-1.75, 1.6, 0.1]);
    m.yes("cabin_put", "dock");
}

#[test]
fn a_long_weapon_rides_under_the_ceiling() {
    let mut m = Man::new();
    m.sit();
    for kind in ["carbine", "rifle"] {
        let gun = m.w.thing_make(kind, Value::Null, TLoc::Hand);
        m.yes("cabin_put", "rack");
        assert_eq!(m.at("rack")["id"], json!(gun));
        // The place is taken: a second one stays in the hand.
        let more = m.w.thing_make("smg", Value::Null, TLoc::Hand);
        assert!(m.no("cabin_put", "rack").contains("занято"));
        m.w.region.person.things.retain(|t| t.id != more);
        m.yes("cabin_take", "rack");
        assert_eq!(m.w.thing_in_hand().unwrap().id, gun);
        m.w.region.person.things.retain(|t| t.id != gun);
    }
}
