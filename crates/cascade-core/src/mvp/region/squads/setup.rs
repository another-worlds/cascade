//! The debugger's starts of the war for the roads: every one is a state of
//! the same systems, never a scene of its own.
use super::super::super::World;
use super::super::super::economy::Res;
use super::super::roads::{Leg, Route};
use super::{Phase, SquadOrder, convoy::WHEEL};
use serde_json::{Value, json};

impl World {
    /// The point `s` metres along a road, `right` metres right of its middle:
    /// (x, z, the yaw of the way to its end).
    pub(super) fn squad_on_road(&self, road: &str, s: f64, right: f64) -> Option<[f64; 3]> {
        let i = self.region.roads.index(road)?;
        let l = self.region.roads.list[i].len;
        let r = Route {
            legs: vec![Leg {
                road: i,
                from: s.clamp(0.0, l - 1.0),
                to: l,
            }],
            len: l - s,
        };
        let p = self.region.roads.along(&r, 0.0, right);
        Some([p.x, p.z, p.yaw])
    }

    /// Nobody of the part is in the world.
    fn squads_none(&mut self) {
        if !self.region.squads.convoy.phase.is_empty() {
            self.convoy_over();
        }
        self.convoy_open();
        self.region.squads.bullets.clear();
        self.region.squads.events.clear();
        self.region.squads.raids.clear();
        self.region.squads.patrols.clear();
        self.region.squads.site_rest.clear();
        let cars: Vec<usize> = self
            .region
            .squads
            .groups
            .iter()
            .filter_map(|g| g.car)
            .collect();
        self.region.squads.groups.clear();
        for i in cars {
            self.squad_free_car(i);
        }
        for i in 0..self.region.fleet.cars.len() {
            let c = &self.region.fleet.cars[i];
            if c.id.starts_with("sp_") && !c.hidden {
                self.squad_free_car(i);
            }
        }
        self.region.squads.raid_next = self.t + self.region.squads.cfg.raids.first_s;
    }

    /// A start of the debugger finds goods in the stores, however long it was
    /// played before: what the column and a raid's truck will ask for is
    /// brought there from outside, by name.
    fn squads_fill(&mut self) {
        let cfg = self.region.squads.cfg.convoy.clone();
        let mut need: std::collections::BTreeMap<&str, f64> = std::collections::BTreeMap::new();
        for good in cfg.load.iter().flatten() {
            *need.entry(good).or_default() += 1.0;
        }
        for (good, n) in need {
            let have = |w: &World, s: &String| w.net_stock(s, good).floor();
            let mut miss = n - cfg.stores.iter().map(|s| have(self, s)).sum::<f64>();
            for s in &cfg.stores {
                if miss > 0.0 {
                    miss -= self.net_give(s, good, miss, "отладчик: склад");
                }
            }
        }
    }

    /// The convoy on its road, the leading truck `before` metres before the
    /// bend.
    fn convoy_at(&mut self, before: f64) -> Option<()> {
        self.squads_rocks();
        self.squads_none();
        self.squads_fill();
        self.story_begin("convoy").ok()?;
        self.story_done("take:convoy");
        let cfg = self.region.squads.cfg.convoy.clone();
        let bend = self
            .region
            .squads
            .sites
            .iter()
            .find(|s| s.def.id == cfg.site)?
            .def
            .at;
        let apc = self.fleet_index(&cfg.car)?;
        let p = self.squad_on_road(&cfg.road, bend - before - 23.0, 2.0)?;
        self.fleet_player_out();
        self.fleet_place(apc, p[0], p[1], p[2]);
        self.fleet_fix(apc, "hull", 9999);
        self.convoy_line();
        for (k, back) in [(0usize, 0.0), (1, 50.0)] {
            let i = *self.region.squads.convoy.trucks.get(k)?;
            let q = self.squad_on_road(&cfg.road, bend - before - back, 2.0)?;
            self.fleet_place(i, q[0], q[1], q[2]);
        }
        self.convoy_ambush_set();
        // What was said on the way is not said again.
        self.region.squads.convoy.told = 3;
        Some(())
    }

    pub(crate) fn squads_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>> {
        if scenario != "story_convoy" {
            return None;
        }
        let car = self.region.squads.cfg.convoy.car.clone();
        let ok = match stage {
            // Before the garrison's board: the story has begun, its job waits to be taken.
            "start" => {
                self.squads_none();
                self.squads_fill();
                let _ = self.story_begin("convoy");
                Some(json!({"car": car}))
            }
            "ambush" | "driver" => self.convoy_at(200.0).map(|()| {
                let seat = i32::from(stage == "ambush");
                json!({"car": car, "seat": seat})
            }),
            "mend" => self.squads_mend_setup(),
            "raid" => self.squads_raid_setup(),
            "patrol" => {
                self.squads_none();
                self.patrol_near("r1", 900.0)
                    .map(|p| json!({"x": p[0], "z": p[1]}))
            }
            _ => None,
        };
        Some(ok.ok_or_else(|| format!("нет начала {stage}")))
    }

    /// After the fight: the raiders lie at their stones, the wheel is off.
    fn squads_mend_setup(&mut self) -> Option<Value> {
        self.convoy_at(34.0)?;
        let c = self.region.squads.convoy.clone();
        // The soldiers sit in the car, the player walks.
        if let Some(k) = self.region.squads.group(&c.crew) {
            for (n, m) in self.region.squads.groups[k].men.iter_mut().enumerate() {
                m.seat = Some(n);
                m.home = Some(n);
                m.phase = Phase::Seat;
            }
            self.squad_seats(k);
        }
        for (j, id) in c.foes.iter().enumerate() {
            let Some(k) = self.region.squads.group(id) else {
                continue;
            };
            self.region.squads.groups[k].quiet = false;
            for n in 0..self.region.squads.groups[k].men.len() {
                let at = self.region.squads.groups[k].men[n].pos;
                if n % 2 == 0 {
                    self.squad_wound(k, n, 999, at, "бой");
                } else {
                    self.region.squads.groups[k].men[n].phase = Phase::Gone;
                }
            }
            if let Some(i) = self.region.squads.groups[k].car {
                self.region.squads.groups[k].wrecked = true;
                if j == 0 {
                    // One buggy burnt on the raiders' side of the road.
                    let bend = self.region.squads.cfg.convoy.site.clone();
                    let at = self
                        .region
                        .squads
                        .sites
                        .iter()
                        .find(|s| s.def.id == bend)?
                        .def
                        .at;
                    let p = self.squad_on_road("r10", at - 12.0, 21.0)?;
                    self.fleet_place(i, p[0], p[1], p[2] + 0.9);
                    let v = &mut self.region.fleet.cars[i];
                    v.hull = 0;
                    v.wreck = true;
                    v.engine = false;
                } else {
                    self.squad_free_car(i);
                }
            }
        }
        let a = *c.trucks.first()?;
        self.region.fleet.cars[a].parts.insert(WHEEL.into(), 0);
        let t = self.t;
        let v = &mut self.region.squads.convoy;
        v.phase = "mend".into();
        v.since = t;
        v.mend_t = t - 10.0;
        v.seat = Some(1);
        if let Some(i) = self.region.story.index("convoy") {
            let r = &mut self.region.story.runs[i];
            r.keys.insert("convoy_ambush".into());
            r.keys.insert("convoy_clear".into());
            r.step = 4;
        }
        let at = self.convoy_wheel()?;
        Some(json!({"at": at, "kit": self.squad_box(c.apc)}))
    }

    /// A raid that goes on: the truck comes to the stones, a patrol is two
    /// minutes away.
    fn squads_raid_setup(&mut self) -> Option<Value> {
        self.squads_rocks();
        self.squads_none();
        let site = "amb2";
        let def = self
            .region
            .squads
            .sites
            .iter()
            .find(|s| s.def.id == site)?
            .def
            .clone();
        // Two kilometres away: the first minutes are the player's.
        self.patrol_near("r4", 1870.0);
        if let Some(p) = self
            .region
            .squads
            .patrols
            .iter()
            .find(|p| !p.group.is_empty())
        {
            let id = p.group.clone();
            self.squad_order(&id, SquadOrder::Hold);
        }
        self.squads_fill();
        let at = self.raid_now(site)?;
        Some(json!({"x": at[0], "z": at[1]}))
    }
}
