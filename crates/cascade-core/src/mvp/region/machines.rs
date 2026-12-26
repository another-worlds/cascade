//! The vending machines outside the district: in the port, on the stations, in
//! the night city of the ring, in the moon town, at the outpost (ADR 0084).
//!
//! They are furniture of the showcase's models. `apps/mvp/tools/gen-furniture.mjs`
//! finds them there, proves on the built page that each is drawn and can be stood
//! before, and writes `data/mvp-machines.json`. What they sell is `machine` of
//! `data/mvp-hands.json`, one drink a shelf, the uppermost first. One looks at a
//! shelf and presses E: the can falls into the tray, the hand takes it.
//!
//! The money goes to the wide world (the account `world`), and what is in the can
//! comes from there: these machines stand in no node of the district's network.
//! Decided by the agent, Лёша не смотрел: the drinks and their prices.
use super::super::World;
use super::super::economy::Res;
use super::super::math::{V3, add, dist, scale};
use super::person::{REACH, TLoc};
use serde_json::{Value, json};
use std::collections::BTreeMap;

/// A hot can stays hot this long, seconds.
pub(crate) const HOT_S: f64 = 420.0;
/// So many cans lie in a tray at once.
const TRAY: usize = 3;

/// One machine in the metres of its place.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Machine {
    /// The foot of its front's middle.
    pub pos: V3,
    /// Out of its front, degrees (0 looks along −z, + left).
    pub yaw: f64,
    pub width: f64,
    /// 1: the shelves are to the right of who stands before it, −1: to the left.
    pub side: f64,
}

/// Every machine: x, y, z, yaw, width, side, and where a body can stand before it: x, z.
fn all() -> &'static BTreeMap<String, Vec<[f64; 8]>> {
    static ALL: std::sync::OnceLock<BTreeMap<String, Vec<[f64; 8]>>> = std::sync::OnceLock::new();
    ALL.get_or_init(|| {
        serde_json::from_str(include_str!("../../../data/mvp-machines.json")).unwrap_or_default()
    })
}

/// What a machine sells, the uppermost shelf first.
fn goods() -> &'static Value {
    &super::person::own()["machine"]
}

/// The part's own data for the page (`region().machines`).
pub fn fixed() -> Value {
    json!({"at": all(), "goods": goods(), "tray": TRAY})
}

/// The n-th machine of a place.
pub(crate) fn machine(place: &str, n: usize) -> Option<Machine> {
    let m = all().get(place)?.get(n)?;
    Some(Machine {
        pos: [m[0], m[1], m[2]],
        yaw: m[3],
        width: m[4],
        side: m[5],
    })
}

impl Machine {
    /// Out of the front, and the right hand of who looks at it.
    fn axes(&self) -> (V3, V3) {
        let y = self.yaw.to_radians();
        let f = [-y.sin(), 0.0, -y.cos()];
        (f, [f[2], 0.0, -f[0]])
    }

    /// Where the k-th can lies in the tray, in the place's metres, and its yaw
    /// (the page draws the tray there: `apps/mvp/src/region/vending.mjs`).
    fn tray(&self, k: usize) -> (V3, f64) {
        let (f, r) = self.axes();
        let mid = self.side * (0.16 * self.width - 0.02);
        let at = add(
            add(self.pos, scale(r, mid + [0.0, -0.2, 0.2][k % 3])),
            add(scale(f, 0.02), [0.0, 0.185, 0.0]),
        );
        (at, f[0].atan2(f[2]))
    }
}

impl World {
    /// `vend_buy {machine: [place, n], row}`: the can of this shelf falls into
    /// the tray.
    pub(super) fn a_machine_buy(&mut self, a: &Value) -> Res<Value> {
        let p = self.actor_pos(a)?;
        let place = a["machine"][0].as_str().ok_or("нет machine")?.to_string();
        let n = a["machine"][1].as_u64().ok_or("нет machine")? as usize;
        let m = machine(&place, n).ok_or("такого автомата нет")?;
        let fr = &self.places.get(&place).ok_or("такого места нет")?.frame;
        let d = dist(fr.to_system(add(m.pos, [0.0, 1.2, 0.0])), p);
        if d > REACH {
            return Err(format!("далеко до автомата: {d:.1} м, нужно {REACH} м"));
        }
        let row = a["row"].as_u64().unwrap_or(0) as usize;
        let g = goods().get(row).ok_or("эта полка пуста")?;
        let lies = |q: V3| {
            (self.region.person.things.iter())
                .any(|t| matches!(&t.loc, TLoc::World { pos, .. } if dist(*pos, q) < 0.09))
        };
        let (pos, yaw) = (0..TRAY)
            .map(|k| m.tray(k))
            .map(|(q, yaw)| (fr.to_system(q), yaw))
            .find(|(q, _)| !lies(*q))
            .ok_or("лоток полон: заберите купленное")?;
        let name = g["name"].as_str().unwrap_or("Напиток");
        let price = g["price"].as_i64().unwrap_or(0).max(1);
        self.pay(
            "player",
            "world",
            price,
            &format!("автомат: {}", name.to_lowercase()),
        )?;
        let id = self.thing_make(
            "can",
            json!({"name": name, "good": g["id"]}),
            TLoc::World { pos, yaw },
        );
        let now = self.t;
        if let Some(t) = self.region.person.get_mut(&id) {
            t.tea = g["id"] != "water";
            if g["hot"].as_bool() == Some(true) {
                t.hot_until = now + HOT_S;
            }
        }
        Ok(json!({"thing": id, "name": name, "price": price, "row": row}))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn act(w: &mut World, eye: V3, mut a: Value) -> Value {
        a["actor_pos"] = json!(eye);
        w.act(&a)
    }
    /// The eyes of somebody who stands before a machine.
    fn before(w: &World, place: &str, n: usize) -> V3 {
        let (fr, m) = (&w.places.get(place).unwrap().frame, all()[place][n]);
        fr.to_system([m[6], m[1] + 1.65, m[7]])
    }

    #[test]
    fn every_machine_drops_a_can_that_the_hand_can_take() {
        let mut w = World::new(1);
        let n: usize = all().values().map(Vec::len).sum();
        assert!(n >= 20, "{n} machines");
        let rows = goods().as_array().unwrap().len();
        assert_eq!(rows, 5, "a machine has five shelves");
        w.econ.accounts.insert("player".into(), 1_000);
        w.econ.accounts.insert("world".into(), -1_000);
        for (place, list) in all() {
            for i in 0..list.len() {
                let m = machine(place, i).unwrap();
                let eye = before(&w, place, i);
                w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
                let had = w.econ.accounts["player"];
                let r = act(
                    &mut w,
                    eye,
                    json!({"kind": "vend_buy", "machine": [place, i], "row": i % rows}),
                );
                assert_eq!(r["ok"], true, "{place} {i}: {r}");
                let price = goods()[i % rows]["price"].as_i64().unwrap();
                assert_eq!(had - w.econ.accounts["player"], price);
                let id = r["thing"].as_str().unwrap().to_string();
                // It lies in the tray: before the front, over the floor.
                let fr = &w.places.get(place).unwrap().frame;
                let l = fr.to_local(w.thing_pos(&w.thing(&id).unwrap()).unwrap());
                let (f, right) = m.axes();
                let v = [l[0] - m.pos[0], l[1] - m.pos[1], l[2] - m.pos[2]];
                let (out, along) = (v[0] * f[0] + v[2] * f[2], v[0] * right[0] + v[2] * right[2]);
                assert!((0.0..0.09).contains(&out), "{place} {i}: {out} m out");
                assert!((0.15..0.25).contains(&v[1]), "{place} {i}: {} m high", v[1]);
                assert!(along * m.side > 0.0 && along.abs() < m.width / 2.0 - 0.1);
                let r = act(&mut w, eye, json!({"kind": "thing_take", "thing": id}));
                assert_eq!(r["ok"], true, "{place} {i}: {r}");
                let r = act(&mut w, eye, json!({"kind": "thing_drop"}));
                assert_eq!(r["ok"], true, "{place} {i}: {r}");
            }
        }
        assert_eq!(w.econ.money_sum(), 0);
    }

    #[test]
    fn hot_coffee_warms_an_empty_can_stays_a_can_and_a_full_tray_says_so() {
        let mut w = World::new(1);
        let eye = before(&w, "city", 0);
        w.set_person(&[eye[0], eye[1], eye[2], 0.0, 0.0, 0.0, 0.0]);
        w.region.person.water = 20.0;
        let row = (goods().as_array().unwrap().iter())
            .position(|g| g["hot"] == true)
            .expect("something hot");
        let buy = json!({"kind": "vend_buy", "machine": ["city", 0], "row": row});
        let ids: Vec<String> = (0..TRAY)
            .map(|_| {
                act(&mut w, eye, buy.clone())["thing"]
                    .as_str()
                    .unwrap()
                    .into()
            })
            .collect();
        let had = w.econ.accounts["player"];
        let r = act(&mut w, eye, buy.clone());
        assert_eq!(r["ok"], false, "{r}");
        assert_eq!(w.econ.accounts["player"], had, "a full tray sells nothing");
        act(&mut w, eye, json!({"kind": "thing_take", "thing": ids[0]}));
        for _ in 0..4 {
            let r = act(&mut w, eye, json!({"kind": "thing_use"}));
            assert_eq!(r["used"], "drink", "{r}");
        }
        assert!(w.region.daily.warm_until > w.t, "it warms");
        let t = w.thing_in_hand().unwrap();
        assert_eq!((t.name.as_str(), t.ml, t.tea), ("Банка", 0, false));
        // From across the hall one buys nothing.
        let far = [eye[0] + 4.0, eye[1], eye[2]];
        let r =
            w.act(&json!({"kind": "vend_buy", "machine": ["city", 0], "row": 0, "actor_pos": far}));
        assert_eq!(r["ok"], false, "{r}");
        assert_eq!(w.econ.money_sum(), 0);
    }
}
