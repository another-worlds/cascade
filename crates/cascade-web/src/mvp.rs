//! The MVP world for the page `apps/mvp` (`apps/mvp/ARCHITECTURE.md`).
//!
//! A thin wrapper of [`cascade_core::mvp::World`]: rare calls take and return
//! JSON strings; per-frame calls take and return `Float64Array`s. Every
//! position is metres in the system frame (origin at the planet's centre,
//! +Y through the city to the moon), `f64` until the page subtracts its
//! camera (ADR 0003).
//!
//! ## `step(input, dt)`: the input array
//!
//! | index | value |
//! | --- | --- |
//! | 0, 1, 2 | thrust x, y, z in the ship frame, −1..1 (−z is forward, +y up, +x starboard) |
//! | 3 | pitch rate, −1..1 (+ nose up; 60°/s at 1) |
//! | 4 | yaw rate, −1..1 (+ nose right; 60°/s at 1) |
//! | 5 | roll rate, −1..1 (+ right wing down; 90°/s at 1) |
//! | 6 | boost, 0 or 1 |
//! | 7 | coupled, 0 or 1 (1 when missing) |
//! | 8 | the pilot's speed limit, m/s (0: none) |
//! | 9 | mining laser power, 0..1 (optional) |
//! | 10 | space brake held, 0 or 1 (optional): rest in the local frame with full thrust, coupled or decoupled |
//! | 11 | landing mode, 0 or 1 (optional; the gear is out): finer speeds, «down» along the pad's down, levelling to the pad |
//!
//! `dt` is the frame's real time in seconds (at most 1 s is used per call);
//! world time moves by the same amount and the core substeps internally.
//!
//! ## `ship()`: the output array (58 numbers)
//!
//! | index | value |
//! | --- | --- |
//! | 0, 1, 2 | position, system frame, m |
//! | 3, 4, 5, 6 | orientation quaternion w, x, y, z (ship-local → system) |
//! | 7, 8, 9 | velocity, system frame, m/s |
//! | 10, 11, 12 | angular velocity, ship frame, rad/s |
//! | 13 | mode: 0 landed, 1 flight, 2 quantum spool, 3 calibration, 4 quantum travel, 5 quantum exit |
//! | 14 | seconds spooled |
//! | 15 | spool length, s (7, or 10 with a weak power block) |
//! | 16 | calibration seconds held (of 5) |
//! | 17 | nose on the selected target within 3°: 1 or 0 |
//! | 18 | jump progress, 0..1 |
//! | 19 | quantum speed, m/s |
//! | 20 | quantum fuel, grams (tank 160 000) |
//! | 21 | body under the ship: 0 planet, 1 moon |
//! | 22 | altitude over that body's ground (sea level over water), m |
//! | 23 | speed, m/s |
//! | 24 | NAV speeds open: 1 or 0 |
//! | 25 | index of the place whose pad the ship stands on (key order of `places()`, sorted), −1 for none |
//! | 26 | power block health, 0..100 |
//! | 27 | thrust factor (1, 0.75 with a weak power block, 0 with the power off) |
//! | 28 | mining laser energy of the rock under the laser (green 45–65, burst at 85) |
//! | 29 | seconds held in the green zone (of 4) |
//! | 30 | world time, s |
//! | 31 | real clock (sum of `dt`), s |
//! | 32 | mining storage used, grams (of 1 000 000) |
//! | 33 | ship power on: 1 or 0 |
//! | 34, 35, 36 | the thrusters' push in the ship frame, m/s² (without the lift that holds gravity off) |
//! | 37, 38 | the speed limits now: forward, other axes, m/s |
//! | 39 | height of the gear over the pad or the ground under the ship, m |
//! | 40 | the pad under the ship: place index × 100 + pad index, −1 for none |
//! | 41 | the boost's store, 0..100 |
//! | 42 | heat of the engines and guns, 0..100 |
//! | 43 | flags: 1 the boost pushes now, 2 its store is spent (it answers again from 15), 4 too hot (no boost, no guns), 8 the cockpit is on, 16 the landing help flies |
//! | 44 | seconds to the end of the cockpit's start (0 ready, −1 off) |
//! | 45 | the power's six pips: engines × 100 + weapons × 10 + systems |
//! | 46 | the guns' energy, 0..100 |
//! | 47 | the engines' share by the pips and the cargo's weight, 1 at two pips and an empty hold |
//! | 48–53 | the free way of the hull, m: right, left, up, down (of the gear), back, ahead; 999: nothing within 60 m |
//! | 54, 55 | the strike ahead on this line that the ship cannot stop before: seconds until then (−1: none), m/s |
//! | 56 | near solids: 1 the help brakes, 2 held between two solids, 4 the asked side has no room, 8…256 the sides that touch, from 512 on the asked side's number + 1 |
//! | 57 | the nearest solid from the hull, m |
//!
//! ## `terrain(body, dirs)`
//!
//! `body` 0 is the planet, 1 the moon. `dirs` holds 3n numbers: n unit
//! directions from the body's centre. The answer holds 2n numbers: height
//! above the radius in metres (sea level 0, water below 0 on the planet) and
//! the surface class: 0 water, 1 sand, 2 grass, 3 forest, 4 rock, 5 snow,
//! 6 city, 7 regolith, 8 ice.
//!
//! ## `act(json)`
//!
//! `{kind, actor_pos: [x,y,z], actor_frame?: place id, op?: key, ...}`; with
//! `actor_frame` the positions are in that place's frame. Answers `{ok,
//! reason?, effects: [facts], ...}`. Kinds: `mark_toggle {rock}`,
//! `contract_accept {contract}`, `beam_grab {item}`, `beam_release {pos,
//! rot?: [w,x,y,z]}`, `hold_accept`, `lift_up {item}`, `lift_down {item}`
//! (worked from the lift's post: eyes within 7 m of the plate's centre),
//! `mining_ping`, `mining_scan {rock}`, `scan_stop`,
//! `laser_target {rock}`, `laser_off`, `collect {fragment}`, `collect_stop`,
//! `unload`, `refine_start {batch, method: fast|careful}`, `refine_collect
//! {job}`, `craft_start {recipe: drive_a|drive_b|power_block}`, `craft_step
//! {craft}`, `sell {item}`, `buy {product: power_block}`, `repair_diagnose`,
//! `power_off`, `power_on`, `remove_power_block`, `install_power_block
//! {item | buy: true}`, `repair_test`; development only (ADR 0038, counted in
//! `state().warps`): `debug_warp {place, pad} | {pos, forward, up} | {}`,
//! `debug_setup {scenario}` (`cascade_core::mvp::debug::SCENARIOS`). The ship's cassette cells are
//! `cascade_core::mvp::economy::CELLS` (ship-local crate centres) and its
//! service hatch is at ship-local (4.6, 0, 1.0).
//!
//! Also: `mission_accept {mission}` (at the contract board of its place),
//! `carbine_fire {dir}` (from the eyes; the core traces it 160 m against
//! people, vehicles, things, walls and the ground), `carbine_reload`,
//! `guns_fire` (actor: the ship; the nose guns, in flight).
//!
//! From the pilot's seat (actor: the ship; `cascade_core::mvp::{atc, systems,
//! assist}`): `atc_request`, `atc_cancel` (the dispatcher and the pad),
//! `power_pip {to: engines|weapons|systems}`, `power_balance`,
//! `cockpit_power {on, quick?}`, `autoland {on}` (the landing help). At a
//! repair terminal of the place where the ship stands: `ship_service`.
//!
//! ## The rotating hangars (ADR 0098, `cascade_core::mvp::hangars`)
//!
//! Acts: `hangar_request` (the pilot in flight; `{granted, gate, box}` or
//! `{granted: false, why, wait_s, wait_at, instead, text}`), `hangar_cancel`,
//! `hangar_down` (now, without the pause), `hangar_call` (from the cockpit, a
//! post or the wristband within 1.5 km of the gates: the ship comes up),
//! `hangar_info` (the boxes and the ships, fixed). `hangars()` is the changing
//! part for the boards, `hangar_poses()` the frame's numbers, in metres of the
//! place `city`: gates, hulls, then 12 numbers a gate, then 14 a hull.
//!
//! | gate | value |
//! | --- | --- |
//! | 0, 1 | the pallet's top on the lift, y; the turn of its disc, rad |
//! | 2, 3 | the lid over the shaft, 0 open to 1 closed; the barriers, 0 down to 1 up |
//! | 4, 5 | a pallet lies on the lift: 1 or 0; one between lift and magazine, 0 below to 1 on the lift, −1 none |
//! | 6, 7 | stage: 0 top, 1 land, 2 clamp, 3 down, 4 swap, 5 up, 6 launch, 7 clear, 8 keep; its seconds |
//! | 8, 9, 10 | the hull on the lift, the one that comes, the one that waits below, −1 none |
//! | 11 | something holds it (`hangars().gates[i].why`): 1 or 0 |
//!
//! | hull (0 is the player's) | value |
//! | --- | --- |
//! | 0 | 0 away, 1 on its way in, 2 on the lift, 3 rolls, 4 waits before the lift, 5 in a box, 6 on its way out, 7 in its berth of the store |
//! | 1–3, 4–7 | origin, m (3.5 over its pallet); quaternion w, x, y, z |
//! | 8, 9, 10 | speed, m/s; the engines run: 1 or 0; the gear, 0 in to 1 out |
//! | 11, 12, 13 | on a pallet of its own: 1 or 0; its gate; on its way out: 1 or 0 |
//!
//! After the hulls: the gate of the storey to the room, the walls of the room
//! in the deep hangar, 0 shut to 1 open; the number of the own ship that lives;
//! the room (ADR 0104): metres down, metres along the bridge, its door to the
//! hall of the stairs; the crane's gripper, x, y, z, and how many crates it holds;
//! the freight lift (ADR 0105): how deep its plate is, metres, its rails and the
//! leaves over it, 0 away to 1 there.
//!
//! Acts of the room, at a ship terminal, its panel or its door: `hangar_room
//! {to: top|dock}`. Of the crane, at its stand (2.2 m): `crane_drive {v}` for
//! half a second, `crane_grip`; `crane()` says what it holds. Of the freight
//! lift, at its terminal: `freight_call {car}`, `freight_store`; `freight()` says
//! what it does and where the pilot's vehicles are.
//!
//! `stern(want)`: the cargo door of the ship and its ramp: 0 shut it, 1 open it,
//! 2 and 3 the same at once (the debugger), −1 only look. Its four numbers: it is
//! to be open, how far it is (0…1: the leaf, then the ramp), how deep the ramp's
//! end lies under the deck, metres, how many vehicles the deck holds.
//!
//! ## The pilot's ships (ADR 0099, `mvp::hangars::{vault, own}`)
//!
//! Acts, at the screen of a ship terminal (2.6 m): `hangar_order {ship, goal:
//! stand|top|store}` (`{wait_s}`), `hangar_stop`. `own_ships()` is what the
//! terminal shows, `own_poses()` the frame's numbers: how many ships, then by
//! ship: its state as above, 1 for the one that lives in `ship()`, position
//! in the system, quaternion w, x, y, z.
//!
//! ## `pirates()`
//!
//! `{t, pirates: [{id, name, field, home, pos, vel, q, state: idle|hail|attack|leave,
//! since, shots, hits, magazine, bolts: [{id, from, to, t0, t1}], distance_m,
//! emitter_m, field_active, hail, shield, hull, shield_pct, hull_pct, wreck}],
//! guns: {energy, next_shot, shots, hits, bolts: [{id, from, to, t0, t1, target}]}}`
//! (states also `dogfight` once hit, `destroyed`): the NPC pirate of ТЗ 10 on the short
//! line belt station → main station (`cascade_core::mvp::pirate`). Its field
//! is active while the ship carries cargo; the spool is refused within 12 km
//! of an active emitter; hits are wear events (shield, then hull and power
//! block). Cheap enough to read every frame.
//!
//! ## The district (`apps/mvp/GAMEPLAY.md`)
//!
//! `region()` the fixed part (data, graded roads, the fleet), `region_state()`
//! the changing part (read about five times a second), `vehicles()` every
//! ground vehicle as 24 numbers for the frame, `drive(input)` the driver's
//! input, `set_person([x, y, z, mode, running, crouched, aboard])` where the
//! person's eyes are.
//!
//! `vehicles()`, 24 numbers each, in the order of `region().fleet`:
//!
//! | index | value |
//! | --- | --- |
//! | 0, 1, 2 | position of the local origin (the middle of the wheels' ground), system frame, m |
//! | 3, 4, 5, 6 | orientation quaternion w, x, y, z (−z forward, +y up) |
//! | 7 | speed forward, m/s |
//! | 8 | steering angle of the front wheels, rad (+ left) |
//! | 9 | wheels' turn, rad |
//! | 10, 11, 12, 13 | travel of the springs at the first four wheels, m (+ up, into the body) |
//! | 14 | energy, 0..100 |
//! | 15 | hull, 0..1 |
//! | 16 | flags: 1 motor on, 2 lights, 4 braking, 8 destroyed, 16 the player drives, 32 on a road, 64 siren, 128 locked, 256 wheels slip, 512 out of the world, 1024 in the air, 2048 horn |
//! | 17, 18 | turret yaw (+ left) and pitch, rad |
//! | 19 | driver: 0 nobody, 1 an NPC, 2 the player |
//! | 20 | crates aboard |
//! | 21, 22, 23 | velocity, system frame, m/s |
use cascade_core::mvp::World;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct MvpWorld(World);

#[wasm_bindgen]
impl MvpWorld {
    /// A new world from `seed`; the ship stands on the city's first pad.
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> MvpWorld {
        MvpWorld(World::new(u64::from(seed)))
    }

    /// `[{id, key, name, center, radius, atmosphere, g}]`.
    pub fn bodies(&self) -> String {
        self.0.bodies_json().to_string()
    }

    /// Heights and classes for 3n direction numbers: 2n numbers back.
    pub fn terrain(&self, body: u32, dirs: &[f64]) -> Vec<f64> {
        self.0.terrain.sample_many(body as usize, dirs)
    }

    /// The place data (`data/mvp-places.json`) as the core read it.
    pub fn places(&self) -> String {
        self.0.places_json().to_string()
    }

    /// Quantum destinations: `[{id, name, kind, body, place, pos, distance_m}]`.
    pub fn beacons(&self) -> String {
        self.0.beacons_json().to_string()
    }

    /// The ship and the drive as 58 numbers (layout above).
    pub fn ship(&self) -> Vec<f64> {
        self.0.ship_array()
    }

    /// Fly and run the world for `dt` seconds (input layout above).
    pub fn step(&mut self, input: &[f64], dt: f64) {
        self.0.step(input, dt);
    }

    /// Choose a destination: `{ok, reason?, dest, name, distance_m, eta_s, fuel_g}`.
    pub fn qt_select(&mut self, dest: &str) -> String {
        self.0.qt_select(dest).to_string()
    }

    /// Start the spool: `{ok, reason?, spool_s}`.
    pub fn qt_engage(&mut self) -> String {
        self.0.qt_engage().to_string()
    }

    /// Stop a spool or a calibration: `{ok, reason?}`.
    pub fn qt_cancel(&mut self) -> String {
        self.0.qt_cancel().to_string()
    }

    /// `{log: [{trip, phase: А|Б|В|Г|отмена, t_world, t_real, dest, note}],
    /// interruptions, fields, selected}`.
    pub fn log(&self) -> String {
        self.0.log_json().to_string()
    }

    /// Belt rocks whose surface is within `r` metres (at most 40 km) of a point.
    pub fn rocks_near(&self, x: f64, y: f64, z: f64, r: f64) -> String {
        self.0.rocks_near_json([x, y, z], r).to_string()
    }

    /// Run one action (see above). Bad JSON answers `{ok: false, reason}`.
    pub fn act(&mut self, json: &str) -> String {
        match serde_json::from_str::<serde_json::Value>(json) {
            Ok(a) => self.0.act(&a).to_string(),
            Err(e) => {
                serde_json::json!({"ok": false, "reason": format!("bad JSON: {e}"), "effects": []})
                    .to_string()
            }
        }
    }

    /// Money, the ship's parts and cargo, contracts, jobs, things, the last 50 facts.
    pub fn state(&self) -> String {
        self.0.state_json().to_string()
    }

    /// The pirates and their bolts (layout above).
    pub fn pirates(&self) -> String {
        self.0.pirates_json().to_string()
    }

    /// The fight on foot (`cascade_core::mvp::fight`): `{t, fighter: {health,
    /// armour, battery, spares, reload_until, deaths, ...}, missions,
    /// outposts: [{place, cleared, alarm, left, npcs: [{id, post, face, health,
    /// state: idle|alert|down, phase: hide|rise|aim|hold, phase_k, standing,
    /// aim, muzzle, ...}], bolts: [{id, npc, from, to, t0, t1, blocked}]}],
    /// body}`. Cheap enough to read every frame.
    pub fn fight(&self) -> String {
        self.0.fight_json().to_string()
    }

    /// The body's eyes this frame, system frame (three numbers), or an empty
    /// array when the body is not on its feet. The gunmen see and shoot at it.
    pub fn set_body(&mut self, eyes: &[f64]) {
        let p = (eyes.len() == 3).then(|| [eyes[0], eyes[1], eyes[2]]);
        self.0.set_body(p);
    }

    /// The district's fixed part: the data, the graded roads, the fleet.
    pub fn region(&self) -> String {
        self.0.region_json().to_string()
    }

    /// The district's changing part (about five times a second).
    pub fn region_state(&self) -> String {
        self.0.region_state_json().to_string()
    }

    /// The ports of the system, the freight boats between them and the last
    /// news (`cascade_core::mvp::lanes`): asked about once a second while a
    /// board or the wristband shows it.
    pub fn lanes(&self) -> String {
        self.0.lanes_json().to_string()
    }

    /// The rotating hangars for the boards: gates, ships, the stopwatch.
    pub fn hangars(&self) -> String {
        self.0.hangar.state_json().to_string()
    }

    /// Everything that moves in the rotating hangars; the layout is above.
    pub fn hangar_poses(&self) -> Vec<f64> {
        self.0.hangar_poses()
    }

    /// The pilot's ships for the ship terminal: a few times a second while a
    /// screen is near.
    pub fn own_ships(&self) -> String {
        self.0.own_json().to_string()
    }

    /// The bridge crane of the deep hangar: what it holds and why it stands.
    pub fn crane(&self) -> String {
        self.0.crane_json().to_string()
    }

    /// The freight lift of the deep hangar and the pilot's vehicles.
    pub fn freight(&self) -> String {
        self.0.freight_json().to_string()
    }

    /// The cargo door of the ship and its ramp; the layout is above.
    pub fn stern(&mut self, want: i32) -> Vec<f64> {
        self.0.stern(want)
    }

    /// Why that door stands still, or nothing.
    pub fn stern_why(&self) -> String {
        self.0.stern_why().into()
    }

    /// Where the pilot's ships are; the layout is above.
    pub fn own_poses(&self) -> Vec<f64> {
        self.0.own_poses()
    }

    /// Every ground vehicle as 24 numbers (layout above).
    pub fn vehicles(&self) -> Vec<f64> {
        self.0.vehicles_array()
    }

    /// The groups' people and shots for smooth drawing (region/squads.rs):
    /// `[men, 16, shots, 12, events, 12]`, then per man `[group, number, side
    /// (1 raiders), x, y, z (feet, system), yaw, pitch, pose, health 0..1,
    /// speed, gun (1 launcher), flags (1 aims, 2 hit now, 4 carries a crate, 8 disarmed),
    /// seconds since he fell, seat or −1, vehicle or −1]`, per shot `[id, gun
    /// (0 rifle, 1 rocket, 2 light, 3 heavy), position 3, direction 3, speed,
    /// side, player's, metres flown]`, per event of the last 1.5 s `[id, kind
    /// (1 flash, 2 dust, 3 spark, 4 body, 5 blast, 6 wreck, 7 stone), at 3,
    /// normal 3, gun, side, player's, time]`.
    pub fn squads(&self) -> Vec<f64> {
        self.0.squads_array()
    }

    /// The driver's input: throttle −1..1, steer −1..1 (+ right), brake 0..1,
    /// boost 0 or 1, turret yaw and pitch (radians), hand brake 0 or 1, the
    /// gunner's trigger 0 or 1.
    pub fn drive(&mut self, input: &[f64]) {
        self.0.drive(input);
    }

    /// Where the person is: eyes (system frame), mode (0 on foot, 1 in the
    /// pilot's seat, 2 in a vehicle, 3 sitting, 4 lying), running, crouching,
    /// aboard the ship.
    pub fn set_person(&mut self, p: &[f64]) {
        self.0.set_person(p);
    }

    /// Add an interdiction field (radius 20 km when `radius` ≤ 0); its id.
    pub fn add_interdictor(&mut self, x: f64, y: f64, z: f64, radius: f64) -> u32 {
        self.0.add_interdictor([x, y, z], radius)
    }

    /// Switch a field on or off; false if there is no such field.
    pub fn set_interdictor(&mut self, id: u32, active: bool) -> bool {
        self.0.set_interdictor(id, active)
    }

    /// Debug teleport (ADR 0038): stand the ship on a pad. The act
    /// `debug_warp`, counted in `state().warps`.
    pub fn put_on_pad(&mut self, place: &str, pad: &str) -> bool {
        let a = serde_json::json!({"kind": "debug_warp", "place": place, "pad": pad});
        self.0.act(&a)["ok"] == true
    }

    /// Debug teleport (ADR 0038): the ship at rest in flight at `pos`, nose
    /// along `forward`, up near `up` (three numbers each). The act
    /// `debug_warp`, counted in `state().warps`.
    pub fn put_in_space(&mut self, pos: &[f64], forward: &[f64], up: &[f64]) {
        let v = |a: &[f64]| {
            [
                a.first().copied().unwrap_or(0.0),
                a.get(1).copied().unwrap_or(0.0),
                a.get(2).copied().unwrap_or(0.0),
            ]
        };
        let a = serde_json::json!({"kind": "debug_warp", "pos": v(pos), "forward": v(forward), "up": v(up)});
        self.0.act(&a);
    }
}

#[cfg(test)]
mod tests {
    use super::MvpWorld;

    #[test]
    fn the_wrapper_answers_in_its_documented_shapes() {
        let mut w = MvpWorld::new(1);
        assert_eq!(w.ship().len(), 58);
        assert_eq!(w.terrain(0, &[0.0, 1.0, 0.0, 1.0, 0.0, 0.0]).len(), 4);
        w.step(&[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0], 1.0 / 60.0);
        let bad: serde_json::Value = serde_json::from_str(&w.act("{")).unwrap();
        assert_eq!(bad["ok"], false);
        let s: serde_json::Value = serde_json::from_str(&w.state()).unwrap();
        assert_eq!(s["wallet"], 200);
        let b: serde_json::Value = serde_json::from_str(&w.beacons()).unwrap();
        assert!(b.as_array().unwrap().len() >= 16);
        let p: serde_json::Value = serde_json::from_str(&w.pirates()).unwrap();
        assert_eq!(p["pirates"][0]["state"], "idle");
    }
}
