//! The debugger's starts of the repairman: broken down on the road, he is
//! nearly there, he is before the machine; the shelf of the garage, full and
//! empty, and a broken vehicle with the case open before it.
use super::super::super::World;
use super::super::super::economy::Res;
use super::{Aid, Phase};
use serde_json::{Value, json};

pub const STAGES: &[&str] = &["road", "near", "work", "shelf", "empty", "shop", "bare"];
/// What the vehicle of a start is called: the next start takes it away.
const STAND: &str = "Вездеход на обочине";
/// So far along the road from the settlement's gate it stands, metres.
const ALONG: f64 = 900.0;

impl World {
    pub(crate) fn aid_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        (scenario == "aid" && STAGES.contains(&stage)).then(|| self.aid_stage(stage))
    }

    /// The player's rover before the garage, its battery broken, the case open
    /// beside it with what the factory lays into it: the spares of the cooling.
    fn aid_shop(&mut self) -> Res<Value> {
        let at = self.aid_yard([4.0, 15.0]);
        let to = self.aid_yard([4.0, 14.0]);
        let yaw = (at[0] - to[0]).atan2(at[1] - to[1]);
        let i = self.fleet_spawn("rover", "civil", "player", at[0], at[1], yaw);
        let c = &mut self.region.fleet.cars[i];
        c.name = STAND.into();
        (c.rented, c.locked, c.energy) = (true, false, 80.0);
        c.parts.insert("battery".into(), 18);
        let id = c.id.clone();
        self.cabin_forget(&id);
        self.region.cabin.given.insert(format!("{id}/dock"));
        let kind = self.region.diag.data.kit.thing.clone();
        let its = json!(id);
        let mine = |m: &Value| m["car"] == its;
        let things = &mut self.region.person.things;
        things.retain(|t| t.kind != kind || !t.module.as_ref().is_some_and(mine));
        let kit = self.diag_beside(i, "battery").ok_or("нет места кейсу")?;
        let nests = self.diag_full("")["nests"].clone();
        self.diag_write(&kit, |m| m["nests"] = nests.clone());
        let c = &self.region.fleet.cars[i];
        let xz = self.region.geo.xz(c.to_system([2.7, 0.0, 0.9]));
        let look = self.region.geo.xz(c.to_system([0.8, 0.0, 0.64]));
        Ok(json!({"car": id, "kit": kit, "xz": xz, "look": [look[0], look[1], 0.7]}))
    }

    /// The garage as in the morning, the player's rover broken down on the
    /// road.
    fn aid_stage(&mut self, stage: &str) -> Res<Value> {
        self.aid_settle(0);
        let (kit, data) = (self.region.aid.kit.clone(), Aid::load());
        self.region.aid = data;
        self.region.aid.kit = kit;
        self.region.aid.payer = "player".into();
        self.aid_ready();
        let d = self.region.aid.data.call.clone();
        for i in 0..self.region.fleet.cars.len() {
            if self.region.fleet.cars[i].name == STAND {
                let of = format!("{}/", self.region.fleet.cars[i].id);
                self.region.forge.repairs.retain(|r| !r.id.starts_with(&of));
                self.fleet_hide(i);
            }
        }
        let shop = matches!(stage, "shop" | "bare");
        if shop || matches!(stage, "shelf" | "empty") {
            if matches!(stage, "empty" | "bare") {
                self.region
                    .aid
                    .shelf
                    .cells
                    .values_mut()
                    .for_each(|n| *n = 0);
                let s = self.region.aid.data.shelf.clone();
                let have = self.net_stock(&s.node, &s.good);
                self.net_take(&s.node, &s.good, have, "отладка: пустой склад")?;
            }
            if shop {
                return self.aid_shop();
            }
            return Ok(json!({"place": d.place}));
        }
        let route = (self.region.roads.route("settlement", "works")).ok_or("нет дороги")?;
        let p = self.region.roads.along(&route, ALONG, 3.2);
        let i = self.fleet_spawn("rover", "civil", "player", p.x, p.z, p.yaw);
        let id = self.region.fleet.cars[i].id.clone();
        self.cabin_forget(&id);
        self.region.cabin.given.insert(format!("{id}/dock"));
        let c = &mut self.region.fleet.cars[i];
        c.name = STAND.into();
        (c.rented, c.locked, c.energy) = (true, false, 80.0);
        c.parts.insert("cooler".into(), 18);
        let e = c.to_system([-3.2, 1.6, 2.6]);
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < 200 {
            let from = format!("n:{}", d.node);
            self.pay(&from, "player", 200 - have, "отладка: на вызов")?;
        }
        if stage != "road" {
            self.set_person(&[e[0], e[1], e[2], 0.0, 0.0, 0.0, 0.0]);
            self.a_aid_ask()?;
            self.a_aid_call()?;
            let far = if stage == "near" { 170.0 } else { 16.0 };
            let q = self.region.roads.along(&route, ALONG - far, 3.2);
            let k = self.fleet_index(&d.car).ok_or("нет техпомощи")?;
            self.fleet_place(k, q.x, q.z, q.yaw);
            self.aid_drive();
            debug_assert!(self.region.aid.phase == Phase::Ride);
        }
        // Where one stands to see both, and where the vehicle is.
        let c = &self.region.fleet.cars[i];
        let at = self.region.geo.xz(c.to_system([-4.6, 0.0, 4.4]));
        Ok(json!({"car": id, "truck": d.car, "xz": at, "look": [p.x, p.z, 0.9]}))
    }
}
