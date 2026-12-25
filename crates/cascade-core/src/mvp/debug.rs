//! The developer debugger (ADR 0038, for development only): teleports and
//! prepared stages, so a stage can be tested without replaying the day.
//!
//! The core takes them only as two named acts, and counts each in
//! [`World::warps`]; a real play has none (the route bots check it):
//!
//! - `debug_warp {place, pad}` stands the ship on a pad, with `home: true` in
//!   the pilot's own hangar; `debug_warp {pos, forward, up}` puts it at rest in
//!   flight; `debug_warp {}` moves only the body (the page's), and the core
//!   just counts it.
//! - `debug_setup {scenario}` sets the world so a stage plays at once (one of
//!   [`SCENARIOS`]); it places the ship too.
//!
//! Both are facts (`debug_warp`, `debug_setup`), so the day still replays.
//! Money a stage needs comes from the named account `debug` (it goes
//! negative), so the sum of all accounts stays 0; things a stage needs are
//! made with the source `debug`, and things a stage clears go to `Gone` with
//! a `debug_cleared` fact.
use super::World;
use super::economy::{
    CELLS, Contract, ItemKind, Job, Laser, Loc, POWER_BLOCK_G, Passport, Res, SCU,
};
use super::flight::{FUEL_TANK_G, Mode};
use super::math::{V3, add, cross, dist, mad, norm, sub};
use super::rocks::RockKind;
use super::terrain::MOON_CENTER;
use serde_json::{Value, json};

/// The stages the debugger prepares.
pub const SCENARIOS: [&str; 11] = [
    "freight",
    "freight_loaded",
    "freight_deliver",
    "mining",
    "refining",
    "refining_done",
    "craft",
    "repair",
    "risk",
    "outpost",
    "pirate_fight",
];
/// Risk: the ship waits this far before the emitter on the short line, m.
pub const RISK_LEAD_M: f64 = 3_000_000.0;
/// Risk: calibration seconds already held (of 5): the jump starts 2 s later.
pub const RISK_CALIB_S: f64 = 3.0;
/// Mining: the ship's centre this far from the ore rock's surface, m.
pub const MINING_STANDOFF: f64 = 60.0;
/// Refining: the ore and the ice in the belt station's storage, grams.
pub const REFINING_ORE_G: i64 = 800_000;
pub const REFINING_ICE_G: i64 = 600_000;
/// Crafting: metal in the belt station's storage (a power block 26 kg and a
/// drive Б 54 kg), grams.
pub const CRAFT_METAL_G: i64 = 90_000;
/// Repair: the worn power block's health.
pub const REPAIR_HEALTH: i64 = 55;

fn v3(v: &Value) -> Option<V3> {
    let a = v.as_array()?;
    if a.len() != 3 {
        return None;
    }
    Some([a[0].as_f64()?, a[1].as_f64()?, a[2].as_f64()?])
}

impl World {
    /// `debug_warp`: a teleport of the ship, or of the body alone.
    pub(crate) fn a_debug_warp(&mut self, a: &Value) -> Res<Value> {
        let name = a["name"].clone();
        self.systems.wake();
        let to = if let Some(place) = a["place"].as_str() {
            let pad = a["pad"].as_str().ok_or("нет pad")?;
            self.pad_exists(place, pad)?;
            self.debug_ship_moves();
            self.put_on_pad(place, pad);
            let home = a["home"] == true && self.hangar_home();
            if home && a["crates"] == true {
                self.debug_lift_crates();
            }
            if let Some(at) = a["car"].as_str() {
                self.debug_own_car(at);
            }
            json!({"place": place, "pad": pad, "home": home})
        } else if let Some(pos) = v3(&a["pos"]) {
            let fwd = v3(&a["forward"]).unwrap_or([0.0, 0.0, -1.0]);
            let up = v3(&a["up"]).unwrap_or_else(|| norm(pos));
            self.debug_ship_moves();
            self.put_in_space(pos, fwd, up);
            json!({"pos": pos})
        } else {
            json!({"body": true})
        };
        self.law_before_warp();
        self.region.daily.off.clear(); // every room is lit
        self.warps += 1;
        self.fact(
            "debug_warp",
            json!({"warp": self.warps, "name": name, "to": to}),
        );
        Ok(json!({"warps": self.warps, "to": to}))
    }

    /// `debug_setup`: a stage ready to play.
    pub(crate) fn a_debug_setup(&mut self, a: &Value) -> Res<Value> {
        let sc = a["scenario"].as_str().ok_or("нет scenario")?.to_string();
        // The district's starts (stories): each part prepares its own.
        let stage = a["stage"].as_str().unwrap_or("start").to_string();
        self.region.daily.off.clear(); // every room is lit
        if let Some(r) = self.region_setup(&sc, &stage) {
            let mut v = r?;
            self.warps += 1;
            self.fact(
                "debug_setup",
                json!({"warp": self.warps, "scenario": sc, "stage": stage, "result": v.clone()}),
            );
            v["warps"] = json!(self.warps);
            v["scenario"] = json!(sc);
            return Ok(v);
        }
        if !SCENARIOS.contains(&sc.as_str()) {
            return Err(format!("нет такого этапа: {sc}"));
        }
        self.debug_needs(&sc)?;
        self.law_before_warp();
        if self.region.on {
            for kind in ["carbine", "multitool"] {
                self.person_has(kind);
            }
        }
        let out = match sc.as_str() {
            "freight" => self.setup_freight(0),
            "freight_loaded" => self.setup_freight(1),
            "freight_deliver" => self.setup_freight(2),
            "mining" => self.setup_mining(),
            "refining" => self.setup_refining(),
            "refining_done" => self.setup_refining_done(),
            "craft" => self.setup_craft(),
            "repair" => self.setup_repair(),
            "outpost" => self.setup_outpost(a["stage"].as_str().unwrap_or("pad")),
            "pirate_fight" => self.setup_pirate_fight(),
            _ => self.setup_risk(),
        };
        self.warps += 1;
        self.fact(
            "debug_setup",
            json!({"warp": self.warps, "scenario": sc, "result": out.clone()}),
        );
        let mut v = out;
        v["warps"] = json!(self.warps);
        v["scenario"] = json!(sc);
        Ok(v)
    }

    // ----- checks first: a refused act changes nothing -----

    fn pad_exists(&self, place: &str, pad: &str) -> Res<()> {
        let p = self
            .places
            .get(place)
            .ok_or_else(|| format!("нет места {place}"))?;
        if p.pads.iter().any(|x| x.id == pad) {
            Ok(())
        } else {
            Err(format!("нет площадки {pad}"))
        }
    }

    /// The debugger: four crates of the pilot on the freight lift of the deep
    /// hangar, for the crane; those of an earlier jump are used again.
    fn debug_lift_crates(&mut self) {
        const NAME: &str = "Ящик пробный";
        let place = self.hangar.plan.place.clone();
        let Some((pl, term)) = self.places.get(&place).and_then(|p| {
            let low = |t: &&super::places::Terminal| t.kind == "cargo" && t.pos[1] < -60.0;
            Some((p.clone(), p.terminals.iter().find(low)?.clone()))
        }) else {
            return;
        };
        self.hangar.crane = Default::default();
        self.econ.items.retain(|i| i.name != NAME);
        for (x, z) in [(-0.7, -0.7), (0.7, -0.7), (-0.7, 0.7), (0.7, 0.7)] {
            let pos = pl.frame.to_system(add(term.pos, [x, SCU * 0.5, z]));
            let loc = Loc::Place {
                place: place.clone(),
                pos,
            };
            let id = self.add_item(ItemKind::Crate, NAME.into(), 400_000, loc, "debug");
            if let Some(it) = self.econ.item_mut(&id) {
                it.owner = "player".into();
            }
        }
    }

    fn debug_needs(&self, sc: &str) -> Res<()> {
        let need: &[(&str, &str)] = match sc {
            "freight" | "freight_loaded" => &[("station", "cargo"), ("city", "cargo")],
            "freight_deliver" => &[("city", "cargo"), ("station", "cargo")],
            "refining" | "refining_done" => &[("belt_station", "refinery")],
            "craft" => &[("belt_station", "bench")],
            "repair" => &[("station", "repair")],
            "risk" => &[("belt_station", "cargo"), ("station", "cargo")],
            "outpost" => &[("settlement", "contracts")],
            _ => &[],
        };
        for (place, kind) in need {
            if self.places.terminal(place, kind).is_none() {
                return Err(format!("нет терминала {kind} в {place}"));
            }
            if self.places.get(place).is_none_or(|p| p.pads.is_empty()) {
                return Err(format!("нет площадки в {place}"));
            }
        }
        let field =
            self.field_rock(RockKind::Ore).is_some() && self.field_rock(RockKind::Ice).is_some();
        if sc == "mining" && !field {
            return Err("нет поля добычи".into());
        }
        let line = !self.pirates.is_empty() && self.destinations.iter().any(|d| d.id == "station");
        if sc == "risk" && !line {
            return Err("нет короткой линии".into());
        }
        Ok(())
    }

    // ----- small pieces -----

    /// The ship is about to move: no jump, no laser, no fight left behind,
    /// fuel for the next jumps.
    fn debug_ship_moves(&mut self) {
        self.qt_reset();
        self.laser = Laser::default();
        self.atc.forget();
        self.systems.wake();
        self.debug_pirates_home();
        if self.ship.fuel_g < FUEL_TANK_G / 4 {
            self.ship.fuel_g = FUEL_TANK_G;
            self.fact("debug_refuel", json!({"fuel_g": FUEL_TANK_G}));
        }
    }

    /// The pirates back home and quiet, their magazines full.
    fn debug_pirates_home(&mut self) {
        let t = self.t;
        let mut quieted = Vec::new();
        for p in self.pirates.iter_mut() {
            if p.state != "idle" {
                quieted.push(p.id);
            }
            p.state = "idle".into();
            p.pos = p.home;
            p.vel = [0.0; 3];
            p.shots = 0;
            p.bolts.clear();
            p.since = t;
            p.shield = super::pirate::PIRATE_SHIELD;
            p.hull = super::pirate::PIRATE_HULL;
            p.wreck = None;
        }
        self.guns.bolts.clear();
        self.guns.energy = super::pirate::GUN_CAP;
        if !quieted.is_empty() {
            self.fact(
                "pirate",
                json!({"pirates": quieted, "state": "idle", "why": "отладка"}),
            );
        }
    }

    pub(crate) fn debug_land(&mut self, place: &str) {
        let pad = self.places.get(place).map(|p| p.pads[0].id.clone());
        self.debug_ship_moves();
        if let Some(pad) = pad {
            self.put_on_pad(place, &pad);
        }
    }

    /// The player's wallet at least `min` credits, topped up from `debug`.
    pub(crate) fn debug_credits(&mut self, min: i64) {
        let have = self.econ.accounts.get("player").copied().unwrap_or(0);
        if have < min {
            let _ = self.pay("debug", "player", min - have, "отладка");
        }
    }

    /// Clear the cassette and the beam; contracts in progress end as failed.
    fn debug_clear_cargo(&mut self) {
        let mut gone = Vec::new();
        let open: Vec<String> = self
            .econ
            .contracts
            .iter()
            .filter(|c| c.status == "accepted")
            .map(|c| c.id.clone())
            .collect();
        for cid in &open {
            if let Some(c) = self.econ.contracts.iter_mut().find(|c| &c.id == cid) {
                c.status = "failed".into();
            }
            self.fact(
                "contract",
                json!({"contract": cid, "status": "failed", "why": "отладка"}),
            );
        }
        let ids: Vec<String> = self
            .econ
            .items
            .iter()
            .filter(|i| {
                matches!(i.loc, Loc::Cell { .. } | Loc::Beam)
                    || (i.contract.as_ref().is_some_and(|c| open.contains(c))
                        && !matches!(i.loc, Loc::Delivered { .. } | Loc::Gone))
            })
            .map(|i| i.id.clone())
            .collect();
        for id in ids {
            self.move_item(&id, Loc::Gone);
            gone.push(id);
        }
        if !gone.is_empty() {
            self.fact("debug_cleared", json!({"items": gone}));
        }
    }

    fn debug_clear_mining_storage(&mut self) {
        let ids: Vec<String> = self
            .econ
            .items
            .iter()
            .filter(|i| i.loc == Loc::ShipStorage)
            .map(|i| i.id.clone())
            .collect();
        for id in &ids {
            self.move_item(id, Loc::Gone);
        }
        if !ids.is_empty() {
            self.fact("debug_cleared", json!({"items": ids}));
        }
    }

    /// The power block in and the power on (a stage that flies needs both).
    fn debug_ship_ready(&mut self) {
        let installed = self
            .ship
            .component("power_block")
            .is_some_and(|c| c.installed);
        if !installed {
            let id = self.add_item(
                ItemKind::PowerBlock,
                "Силовой блок".into(),
                POWER_BLOCK_G,
                Loc::Installed,
                "debug",
            );
            if let Some(c) = self.ship.component_mut("power_block") {
                c.installed = true;
                c.history.clear();
                c.item = Some(id);
            }
        }
        if !self.ship.power_on {
            self.ship.power_on = true;
            self.fact("power", json!({"on": true, "why": "отладка"}));
        }
    }

    /// A new accepted contract like `template` (its route, crates and pay).
    fn debug_contract(&mut self, template: &str, from: &str, to: &str) -> String {
        let t = self
            .econ
            .contracts
            .iter()
            .find(|c| c.id == template)
            .cloned();
        let id = self.econ.new_id("dbg");
        let crates = t.as_ref().map_or_else(
            || vec![("X1".to_string(), 120_000), ("X2".to_string(), 120_000)],
            |c| c.crates.clone(),
        );
        let labels: Vec<&str> = crates.iter().map(|c| c.0.as_str()).collect();
        let c = Contract {
            id: id.clone(),
            title: format!("Отладка: ящики {} ({from} → {to})", labels.join("/")),
            from: from.into(),
            to: to.into(),
            crates,
            load_pay: t.as_ref().map_or(20, |c| c.load_pay),
            deliver_pay: t.as_ref().map_or(50, |c| c.deliver_pay),
            deadline_s: t
                .as_ref()
                .map_or(super::economy::DEADLINE_S, |c| c.deadline_s),
            status: "accepted".into(),
            // Accepted 2.5 s ago: the lift has brought the crates up already.
            accepted_at: Some(self.t - 2.5),
            ..Contract::default()
        };
        self.econ.contracts.push(c);
        self.fact(
            "contract",
            json!({"contract": id, "status": "accepted", "source": "debug"}),
        );
        id
    }

    /// The contract's crates, at `where_`: on the sender's lift (None) or in
    /// the cassette cells 0, 1, …; `loaded` marks the hold accepted.
    fn debug_crates(&mut self, cid: &str, in_cells: bool, loaded: bool) -> Vec<String> {
        let Some(c) = self.econ.contracts.iter().find(|c| c.id == cid).cloned() else {
            return Vec::new();
        };
        let place = self.places.get(&c.from).cloned();
        let term = place
            .as_ref()
            .and_then(|p| p.terminals.iter().find(|t| t.kind == "cargo").cloned());
        let n = c.crates.len() as f64;
        let mut ids = Vec::new();
        for (i, (label, g)) in c.crates.iter().enumerate() {
            let loc = match (&place, &term) {
                (Some(pl), Some(t)) if !in_cells => Loc::Place {
                    place: c.from.clone(),
                    pos: pl.frame.to_system(add(
                        t.pos,
                        [(i as f64 - (n - 1.0) * 0.5) * 1.4, SCU * 0.5, 0.0],
                    )),
                },
                _ => Loc::Cell {
                    cell: i.min(CELLS.len() - 1),
                },
            };
            let id = self.add_item(ItemKind::Crate, format!("Ящик {label}"), *g, loc, "debug");
            if let Some(it) = self.econ.item_mut(&id) {
                it.contract = Some(cid.to_string());
                it.owner = "contracts".into();
            }
            ids.push(id);
        }
        if let Some(cm) = self.econ.contracts.iter_mut().find(|x| x.id == cid) {
            cm.items = ids.clone();
            if loaded {
                cm.loaded = ids.clone();
            }
        }
        ids
    }

    fn debug_batch(&mut self, kind: RockKind, grams: i64, loc: Loc) -> String {
        let (useful_pm, _, _) = kind.mining();
        let useful = grams * useful_pm / 1000;
        let id = self.add_item(
            ItemKind::Batch,
            format!("Партия: {} (отладка)", kind.name()),
            grams,
            loc,
            "debug",
        );
        if let Some(it) = self.econ.item_mut(&id) {
            it.passport = Some(Passport {
                rock: "debug".into(),
                kind,
                raw_g: grams,
                useful_g: useful,
                impurity_g: grams - useful,
                quality: 600,
            });
        }
        id
    }

    /// The first rock of the mining field of a kind.
    fn field_rock(&self, kind: RockKind) -> Option<super::rocks::Rock> {
        (0..12)
            .filter_map(|i| self.belt.get(&format!("field_{i}")))
            .find(|r| r.kind == kind)
    }

    // ----- the stages -----

    /// Freight from the main station to the city. `step` 0: the crates on
    /// the station's lift; 1: locked in the cassette, the hold not yet
    /// accepted; 2: landed in the city with them, the hold accepted.
    fn setup_freight(&mut self, step: u8) -> Value {
        self.debug_clear_cargo();
        self.debug_ship_ready();
        self.debug_land(if step == 2 { "city" } else { "station" });
        let cid = self.debug_contract("c1", "station", "city");
        let crates = self.debug_crates(&cid, step > 0, step == 2);
        json!({"contract": cid, "crates": crates})
    }

    /// In the seat at the belt station's mining field: a fresh ore rock in
    /// front, a fresh ice rock behind it a little aside, the storage empty.
    fn setup_mining(&mut self) -> Value {
        let (Some(ore), Some(ice)) = (
            self.field_rock(RockKind::Ore),
            self.field_rock(RockKind::Ice),
        ) else {
            return json!({});
        };
        self.debug_clear_mining_storage();
        self.debug_ship_ready();
        for id in [&ore.id, &ice.id] {
            if self.belt.touched.remove(id.as_str()).is_some() {
                self.fact("debug_rock_reset", json!({"rock": id}));
            }
        }
        let up = norm(sub(ore.center, MOON_CENTER));
        let u = norm(sub(ore.center, ice.center));
        let side = norm(cross(u, up));
        let pos = mad(mad(ore.center, u, ore.radius + MINING_STANDOFF), side, 20.0);
        self.debug_ship_moves();
        self.put_in_space(pos, norm(sub(ore.center, pos)), up);
        json!({"ore": ore.id, "ice": ice.id, "pos": pos,
               "ore_surface_m": dist(pos, ore.center) - ore.radius})
    }

    /// Landed in the belt station's Ангар 1; ore and ice in its storage.
    fn setup_refining(&mut self) -> Value {
        self.debug_clear_mining_storage();
        self.debug_ship_ready();
        self.debug_land("belt_station");
        let here = Loc::Storage {
            place: "belt_station".into(),
        };
        let ore = self.debug_batch(RockKind::Ore, REFINING_ORE_G, here.clone());
        let ice = self.debug_batch(RockKind::Ice, REFINING_ICE_G, here);
        self.debug_credits(400);
        json!({"ore": ore, "ice": ice})
    }

    /// Landed in the belt station's Ангар 1; a finished refinery job.
    fn setup_refining_done(&mut self) -> Value {
        self.debug_ship_ready();
        self.debug_land("belt_station");
        self.econ.next_id += 1;
        let job = self.econ.next_id;
        let batch = self.debug_batch(RockKind::Ore, REFINING_ORE_G, Loc::Refinery { job });
        let raw = REFINING_ORE_G;
        let out_g = raw * 45 / 100;
        let cost = 12 * ((raw + 99_999) / 100_000);
        let _ = self.pay("debug", "refinery", cost, "переработка (отладка)");
        let now = self.t;
        self.econ.jobs.push(Job {
            id: job,
            place: "belt_station".into(),
            batch: batch.clone(),
            method: "fast".into(),
            input_g: raw,
            output: ItemKind::Metal,
            output_g: out_g,
            slag_g: raw - out_g,
            cost,
            duration_s: 60.0,
            status: "done".into(),
            started: Some(now - 60.0),
            ends: Some(now),
        });
        self.fact(
            "refine_job",
            json!({"job": job, "batch": batch, "method": "fast", "output_g": out_g, "cost": cost, "source": "debug"}),
        );
        self.fact("refine_done", json!({"job": job}));
        self.debug_credits(200);
        json!({"job": job, "batch": batch, "output_g": out_g})
    }

    /// Landed in the belt station's Ангар 1; metal in its storage.
    fn setup_craft(&mut self) -> Value {
        self.debug_ship_ready();
        self.debug_land("belt_station");
        let metal = self.add_item(
            ItemKind::Metal,
            ItemKind::Metal.name().to_string(),
            CRAFT_METAL_G,
            Loc::Storage {
                place: "belt_station".into(),
            },
            "debug",
        );
        json!({"metal": metal, "grams": CRAFT_METAL_G})
    }

    /// Landed on the main station's Д1: the power block worn to 55 (its
    /// symptom on), a spare block in the station's storage.
    fn setup_repair(&mut self) -> Value {
        self.debug_land("station");
        let health = self.ship.power_health();
        let installed = self
            .ship
            .component("power_block")
            .is_some_and(|c| c.installed);
        if !installed || health < REPAIR_HEALTH {
            // A fresh block in place of the old one (gone), then the wear.
            let old = self
                .ship
                .component("power_block")
                .and_then(|c| c.item.clone());
            if let Some(old) = old.filter(|_| installed) {
                self.move_item(&old, Loc::Gone);
            }
            if let Some(c) = self.ship.component_mut("power_block") {
                c.installed = false;
                c.history.clear();
                c.item = None;
            }
            self.debug_ship_ready();
        }
        self.ship.power_on = true;
        let at = self.ship.pos;
        let wear = self.ship.power_health() - REPAIR_HEALTH;
        if wear > 0 {
            self.record_wear("power_block", wear, "отладка: износ", at);
        }
        let spare = self.add_item(
            ItemKind::PowerBlock,
            "Силовой блок".into(),
            POWER_BLOCK_G,
            Loc::Storage {
                place: "station".into(),
            },
            "debug",
        );
        self.econ.diagnosed = false;
        self.debug_credits(200);
        json!({"power_block": self.ship.power_health(), "spare": spare})
    }

    /// On the short line belt station → main station, loaded (contract like
    /// D, the hold accepted), the drive spooled and calibrating with the nose
    /// on the main station: the jump starts in 2 s and the ambush's field
    /// stops it at once.
    fn setup_risk(&mut self) -> Value {
        self.debug_clear_cargo();
        self.debug_ship_ready();
        let pos = |id: &str| self.destinations.iter().find(|d| d.id == id).map(|d| d.pos);
        let (Some(to), from) = (pos("station"), pos("belt_station")) else {
            return json!({});
        };
        // The pirate back home, quiet; its field on.
        self.debug_pirates_home();
        let fields: Vec<u32> = self.pirates.iter().map(|p| p.field).collect();
        for f in fields {
            self.set_interdictor(f, true);
        }
        let home = self.pirates[0].home;
        let from = from.unwrap_or(add(home, [0.0, 1.0e7, 0.0]));
        let dir = norm(sub(to, from));
        let start = mad(home, dir, -RISK_LEAD_M);
        let cid = self.debug_contract("c4", "belt_station", "station");
        let crates = self.debug_crates(&cid, true, true);
        self.debug_ship_moves();
        let up = norm(cross(dir, [0.0, 0.0, 1.0]));
        self.put_in_space(start, dir, up);
        self.qt_select("station");
        let engaged = self.qt_engage();
        if engaged["ok"] == true {
            self.qt.spool_t = self.qt.spool_total;
            self.qt.calib = RISK_CALIB_S;
            self.ship.mode = Mode::QtCalibrate;
        }
        json!({"contract": cid, "crates": crates, "engaged": engaged,
               "emitter_m": dist(start, home)})
    }

    /// The outpost's fight (showcase stage 5): the contract taken, every
    /// gunman at his post, the suit full. `stage`: "approach" — the ship in
    /// flight 900 m south of the outpost, 150 m over the ground there, nose on it; "pad" — the
    /// ship on the outpost's pad; "fight" — on the pad, and the two gunmen of
    /// the yard already shooting at someone by the first concrete screen.
    fn setup_outpost(&mut self, stage: &str) -> Value {
        self.debug_ship_ready();
        self.debug_ship_moves();
        self.debug_outpost_fresh(true);
        let Some(p) = self.places.get("outpost").cloned() else {
            return json!({"outpost": false});
        };
        if stage == "approach" {
            let at = p.frame.to_system([0.0, 0.0, 900.0]);
            let up = norm(sub(at, MOON_CENTER));
            let ground = self.terrain.surface_height(super::terrain::MOON, up);
            let pos = mad(MOON_CENTER, up, super::terrain::R_M + ground + 150.0);
            let fwd = norm(sub(p.frame.to_system([0.0, 20.0, 0.0]), pos));
            self.put_in_space(pos, fwd, p.frame.y);
        } else {
            let pad = p.pads.first().map(|x| x.id.clone()).unwrap_or_default();
            self.put_on_pad("outpost", &pad);
        }
        if stage == "fight" {
            self.debug_outpost_alert(&[0, 1], [-6.5, 1.6, 41.0]);
        }
        let m = self.fight.missions.first().map(|m| m.id.clone());
        json!({"stage": stage, "mission": m, "npcs": self.fight.outposts.first().map_or(0, |o| o.npcs.len())})
    }

    /// The space fight: the ship 1.6 km from the interceptor, nose on it, at
    /// rest; the interceptor attacking (its first bolt in 3 s).
    fn setup_pirate_fight(&mut self) -> Value {
        self.debug_ship_ready();
        self.debug_ship_moves();
        let Some(p) = self.pirates.first().cloned() else {
            return json!({});
        };
        let pos = |id: &str| self.destinations.iter().find(|d| d.id == id).map(|d| d.pos);
        let dir = match (pos("belt_station"), pos("station")) {
            (Some(a), Some(b)) => norm(sub(b, a)),
            _ => [0.0, 1.0, 0.0],
        };
        let start = mad(p.home, dir, -1_600.0);
        let up = norm(cross(dir, [0.0, 0.0, 1.0]));
        self.put_in_space(start, dir, up);
        let t = self.t;
        let pr = &mut self.pirates[0];
        pr.state = "attack".into();
        pr.since = t;
        pr.next_shot = t + 3.0;
        pr.shots = 0;
        let field = pr.field;
        self.set_interdictor(field, true);
        self.fact(
            "pirate",
            json!({"pirate": p.id, "state": "attack", "why": "отладка"}),
        );
        json!({"pirate": p.id, "distance_m": dist(start, p.home), "pos": start})
    }
}
