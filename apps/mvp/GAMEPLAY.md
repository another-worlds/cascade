# The district «Купол»: contract of the gameplay build

How the gameplay of `apps/mvp` is put together: the moon's district with its
nodes, roads, trade, vehicles, things in hand, law and stories. For agents
that change it. What the player does is in
[docs/plans/gameplay](../../docs/plans/gameplay/README.md) (Russian); the rest
of the page is in [ARCHITECTURE.md](ARCHITECTURE.md). Decided by the agent on
23 December 2026, Alex has not looked.

## Principles

1. **The world lives in the core** (ADR 0001). The page sends intents
   (`act`, `drive`, `set_person`) and draws the answers. A timer, a price, a
   count or a permission that lives only in the page is a mistake.
2. **Every action has an executor within reach** (BODY-2): the eyes' position
   goes with the act, the core checks the distance. Hands 2.5 m.
3. **Every interface is on a device** (BODY-3): a terminal's screen, a panel
   of a machine, a dashboard, the wristband. Over the view only the dot and at
   most two visor lines (`prompt()`), 20–24 px, never a window.
4. **No teleport, no pause, no loading** (WORLD-1…3). A story moves the player
   by legs, wheels or the ship. EX-4: a death ends in a bed.
5. **Money is whole credits, masses whole grams** (ADR 0003): `self.pay(from,
   to, amount, why)` moves money, the sum of the accounts stays 0.
6. **Every change is a fact** (ADR 0004): `self.fact(kind, json)`.
7. **Everyday work is fast, depth is a choice**: the quick way is one or two
   actions; the deep way gives more (quality, price, reputation).
8. Clean surfaces, no dirty metal textures. Text on a device at least 20 px on
   the 1920 × 1080 frame from where the player stands. Russian, plain words.
9. Nothing is a stub in the player's view: a machine that cannot be used is
   not shown as usable.

## Coordinates

District coordinates `[x, z]`: metres on the plane that touches the
settlement's ground (x east, z south), the same as the settlement's frame.
`region/geo.rs` (core) and `src/region/geo.mjs` (page) convert: `dir(x, z)`,
`xz(sys)`, `point(x, z, above)`, `level(x, z, yaw)`. Heights are above the
moon's radius. Yaw as the body's: 0 looks north (−z), + turns left.

Every place has its own frame: origin on its ground, y up, turned by the
node's `yaw`. On foot the body stands in a place's frame inside its `radius`,
else in the district's moving ground frame (`src/region/ground.mjs`), a level
frame that is re-laid under the feet every 150 m. Riding, sitting and lying
are poses in the frame of the vehicle or the place.

## Files and who owns them

| Files | Part |
| --- | --- |
| `crates/cascade-core/data/mvp-region.json` | goods, nodes, roads, vehicles, things, organisations. Hand-written. A part may add its own top key |
| `crates/cascade-core/data/mvp-region-places.json` | places' solids, floors, terminals, spots, zones. **Generated** by `tools/gen-region.mjs` |
| `crates/cascade-core/src/mvp/region/mod.rs` | the hub: `Region`, tick, acts, JSON, setups |
| `…/region/geo.rs`, `roads.rs` | coordinates, graded roads, routes |
| `…/region/net.rs` | stocks, production lines, prices, trucks, market, freight jobs |
| `crates/cascade-core/src/mvp/lanes.rs`, `data/mvp-lanes.json` | the level over the district: the four ports, eight freight goods, ten boats, urgent loads, one's own trade (ADR 0086) |
| `…/region/tare.rs`, `tare/hand.rs` | containers: condition, cold, seals, racks, charges that go off; the canister, the thermal bag, the hard case (ADR 0069) |
| `…/region/vehicle.rs` | ground vehicles |
| `…/region/person.rs` | things, hands, belt, pack, water, air |
| `…/region/store.rs`, `data/mvp-stores.json` | the person's own stores: hatches, the belt under the floor, the post between the places (ADR 0089) |
| `…/region/folk.rs`, `data/mvp-folk.json` | the people of all places, the crowds of the city and the station too: health, death, the body with what they had on them, who comes after them (ADR 0095) |
| `…/region/daily.rs`, `toss.rs`, `data/mvp-daily.json` | the everyday things of the rooms (switches, sinks, tea, stoves, drawers, notes, foam); what falls, rolls and is knocked |
| `…/region/locks.rs`, `data/mvp-locks.json` | the chambers between the air and the vacuum: pressure, pumps, two doors, the lever; the curtains of air (ADR 0088). The data is **generated** by `tools/gen-locks.mjs` |
| `…/region/labour.rs` | work of the chain: mine face, intake, furnace, press, planter |
| `…/region/shift.rs` | the pump at «Ледник» (find, mend, run) and the sorting shift at «Перевал» |
| `…/region/forge.rs` | the big bench, modules, weapons, deep repair |
| `…/region/nodes.rs`, `data/mvp-nodes.json` | the mechanisms of broken units: their motions in order, what each needs, where they sit on every vehicle (ADR 0093) |
| `…/region/diag.rs`, `data/mvp-diag.json` | the diagnostic case, the codes of machines, the adviser on the laptop (ADR 0097) |
| `…/region/cabin.rs`, `data/mvp-cabin.json` | the places of a vehicle's cab where a thing rides: the case, a long weapon, a bottle (ADR 0097) |
| `…/region/helper.rs`, `data/mvp-helper.json` | «Помощник на день»: the mechanic who teaches by questions, her words, the vehicle that waits and drives home (ADR 0103); the page: `region/helper.mjs`, `diag/lid.mjs` |
| `…/region/aid.rs`, `aid/*.rs`, `data/mvp-aid.json` | the repairman on call and the shelf of spares in the garage (ADR 0106); the page: `region/aid.mjs`, `wrist/apps/ships.mjs` |
| `…/region/vehicle/able.rs`, `vehicle/manners.rs` | what the machines give a vehicle, the same for everybody (ADR 0108); how vehicles meet without driving through each other (ADR 0110) |
| `…/region/oust.rs` | a driver put out of his cab (ADR 0109); the page: the door in `region/vehicles.mjs`, the man in `region/calls.mjs` |
| `…/region/calls.rs`, `data/mvp-calls.json` | the trucks that break down on the road, their drivers, the jobs and who mends them without the player (ADR 0107); the page: `region/calls.mjs`, `region/walker.mjs` (a person on foot whom the core leads) |
| `…/region/life.rs`, `data/mvp-life.json` | who acts without the player: the crews, the garrison and the raiders at the mine, hungry shifts, the port as the store of the settlement (ADR 0111); the page: `region/crew.mjs` |
| `…/mvp/chronicle.rs` | what happened, where, from what and to whom; the debugger's screen «Мир» (F8): `src/world-screen.mjs`; printed by `cargo run --release -p cascade-core --example mvp_chronicle -- 26 1 home` |
| `…/region/arms.rs`, `arms/*.rs`, `data/mvp-arms.json` | weapons as things: cells, heat, the racks and the desks, what is thrown, what the fallen leave (ADR 0082) |
| `…/region/shops.rs`, `data/mvp-shops.json` | the shops of the city, of the main station and of the ring: shelves out of the port's store, tills, theft, one's own sold; their walls lie over `mvp-places.json` (ADR 0092) |
| `…/region/gunkit.rs`, `data/mvp-gunkit.json` | the length of a weapon by its parts, folding, a weapon in units and the portable micro-bench (ADR 0091) |
| `…/region/law.rs` | reputation, crimes, witnesses, records, fines, wanted, arrest; `law/amends.rs`: work instead of a fine, the way back to a good name |
| `…/region/watch.rs`, `watch/frames.rs`, `watch/duty.rs`, `data/mvp-watch.json` | what a place sees and minds: its rule about weapons, cameras and their boxes, frames at the entrances, cupboards for weapons, the men on duty (ADR 0094) |
| `…/region/prison.rs` | the sentence and the work in «Тишина», the way out, the register's hack; `prison/next.rs`: the next step that is true now, what a capture takes and leaves; `prison/day.rs`: the meal, the count, the guard who looks away |
| `…/region/squads.rs`, `squads/jack.rs` | raids, patrols, convoys; the jack under the convoy's truck |
| `…/region/story.rs`, `crates/cascade-core/data/mvp-stories.json` | the stories' steps |
| `crates/cascade-core/src/mvp/atc.rs` | ship: the dispatcher of Д1, corridors, warnings, fines, bans, the shuttles |
| `…/mvp/impact.rs` | ship: where a shot lands and what it does: marks, crates, screens, lamps, people who duck |
| `…/mvp/guard.rs` | ship: the guards of a place: the warning, the drone, the bolts |
| `…/mvp/systems.rs` | ship: the ship's boost, heat, pips, shield by sectors, hull, the start of the cockpit |
| `…/mvp/assist.rs` | ship: the landing help |
| `…/mvp/near.rs` | ship: what stands near the hull: the help that keeps off walls, the six free distances, the contacts (ADR 0080) |
| `…/mvp/hab.rs`, `data/mvp-hab.json` | ship: its inside as the place `ship`: water, oxygen, suits, what is put down aboard |
| `apps/mvp/src/region/index.mjs` | the page's hub: static data, state at 5 Hz, hooks of the parts |
| `…/src/region/places.mjs`, `look.mjs` | building the places of the district |
| `…/src/region/look2.mjs`, `looks/*.mjs`, `models/looks_light.*` | the inn, «Кордон», «Семь ветров», «Ржавая», «Колесо» and the relay: parts built in code (`looks/build.mjs`), their light baked into the corners. After a change of a look run `node apps/mvp/tools/bake-looks.mjs --only=<place>` (`--check` says what is out of date) |
| `…/src/region/seen.mjs` | which rooms of a place the eyes can see: through doors, gaps and glass, from room to room; the rest is not drawn |
| `…/src/region/place-sounds.mjs` | the sounds of the places: doors, the air of the rooms and their echo, the things of a look (`B.sounds`) |
| `…/src/region/roads.mjs` | the ribbons, signs and posts of the roads |
| `…/src/region/ground.mjs`, `geo.mjs` | the ground frame, coordinates |
| `…/src/region/vehicles.mjs` | placing and driving vehicles |
| `…/src/region/vehicle-models.mjs` | the models: `buildVehicle(kind, livery)` |
| `…/src/region/hands.mjs`, `things.mjs` | taking, carrying, drinking; the things' meshes |
| `…/src/region/stores.mjs`, `stores/*.mjs` | the cabinet «Хранилище» at every hatch, its screen, the hand that lays a thing on the rollers |
| `…/src/region/tare.mjs`, `tare/*.mjs`, `net/crates.mjs` | the seven containers: bodies and doors, displays, what lies in them, the blast; the models of the canister, the bag and the case |
| `…/src/region/rest.mjs`, `lean.mjs` | sit, lie, stand up; lean on an edge or against a wall |
| `…/src/region/daily.mjs`, `daily/*.mjs` | the everyday things under the hand |
| `…/src/region/folk.mjs`, `folk/wear.mjs`, `src/people.mjs` | the people of the places as they stand, sit on their heels, fall and lie; those of the district stop the body; clothes as things |
| `…/src/region/folk/cars.mjs`, `folk/way.mjs` | the people of the yards wait for what drives, step out of its way and turn back before what stands there; `wayFree(frame, y, a, b)`: is the floor free for a step, vehicles included |
| `apps/mvp/tools/region/daily.mjs`, `bodies.mjs`, `bodies.json` | the generator's side: where an everyday thing hangs, hidden solids for what only the look draws |
| `…/src/region/locks.mjs`, `locks/look.mjs`, `locks/sounds.mjs` | the chambers on the page: who opens a leaf, lamps, panels, vents, the hiss that dies with the air; the curtains of air |
| `…/src/region/net.mjs`, `labour.mjs`, `shift.mjs`, `forge.mjs`, `law.mjs`, `prison.mjs`, `squads.mjs`, `story.mjs` | the page's half of each core part |
| `…/src/region/arms.mjs`, `arms/*.mjs`, `forge/long.mjs`, `forge/targets.mjs` | the shotgun, the submachine gun and the rifle in the hands, throws, racks, the desk; their shapes; the targets of both lanes |
| `…/src/region/shops.mjs`, `shops/*.mjs` | the shops' rooms, shelves, plates, tills, signs and sellers; noodles, buns and cups in the hands |
| `…/src/region/nodes.mjs`, `nodes/*.mjs`, `forge/repair.mjs` | the seven machines of a vehicle and the convoy's wheel at the roadside, their signs from outside, their sounds; `repair.mjs`: the hands at that wheel |
| `…/src/region/diag.mjs`, `diag/*.mjs` | repair by hand: the case and its screen, the hand that the mouse leads, the lamp and the line on the cover |
| `…/src/region/cabin.mjs` | the cab for who sits in it: its things, the buttons of the dash, the toggles |
| `…/src/region/hands/lead.mjs`, `hands/free.mjs` | a motion that the mouse leads and the hand that goes there; the free mouse at a machine |
| `…/src/region/squads/jack.mjs`, `squads/wheel.mjs` | the jack, the tool box of the armoured car, the wheel at the roadside |
| `…/src/region/watch.mjs`, `watch/*.mjs` | the cameras on the walls, the boxes that feed them, the frames, the cupboards, the boards with the rule, who is on duty, who steps back from a weapon |
| `…/src/region/gunkit.mjs`, `gunkit/*.mjs` | folding in the hands, the case that is a bench, units off and on; every weapon as it is now, with its true box, wherever it lies |
| `…/src/region/dust.mjs`, `cars/driver.mjs`, `cars/sounds.mjs` | dust, smoke, steam and sparks for everybody; the bots' driver; the vehicles' sounds |
| `…/src/wrist/*` | the wristband's apps and the star map |
| `apps/mvp/src/cockpit/index.mjs` | ship: the cockpit's half of the page: keys in the seat, the flight as the pilot feels it |
| `…/cockpit/hud.mjs`, `vector.mjs` | ship: the display on the combiner glass, its strokes and letters |
| `…/cockpit/screens.mjs`, `pages.mjs`, `alerts.mjs` | ship: the four screens' pages, the warnings by priority |
| `…/cockpit/controls.mjs`, `harm.mjs`, `plume.mjs` | ship: stick, throttle, pedals, the head, the legs; what hits do in the cockpit; the dust under the engines |
| `…/cockpit/impacts.mjs`, `marks.mjs`, `particles.mjs`, `drone.mjs`, `noises.mjs` | ship: what shots do to the world, for everybody: `W.impacts.burst(i, t)`, `.particles` |
| `…/cockpit/atc.mjs`, `traffic.mjs`, `geo.mjs` | ship: the dispatcher's calls and lights, the shuttles and turrets, painted pieces in one mesh |
| `…/cockpit/near.mjs` | ship: the walls on the glass, on the landing page, in the ear and in words |
| `…/src/region/aboard.mjs` | ship: its inside under the hand (`R.aboard`) |

A part's own numbers live in its own file `crates/cascade-core/data/mvp-<part>.json`
(`include_str!`), and `<part>::fixed()` gives them to the page as
`region().<part>`. `mvp-region.json` belongs to the trade network's owner; others
change it by a line and say so.

`mod.rs`, `mvp.rs`, `main.mjs`, `play.mjs`, `work/index.mjs`, `debug.mjs`
are the integrator's: a helper who needs a hook there says so in the report
and keeps the change to a line or two.

## The core's side of a part

```rust
#[derive(Clone, Debug, Default)]
pub struct Law { … }                       // the state, inside World.region.law
impl Law { pub fn new(r: &Region) -> Law } // r has data, geo, roads
impl World {
    pub(crate) fn law_tick(&mut self, dt: f64)          // every frame, dt ≤ 1 s
    pub(crate) fn law_act(&mut self, kind: &str, a: &Value) -> Option<Res<Value>>
                                                        // None: not my kind
    pub(crate) fn law_json(&self) -> Value              // region_state().law
    pub(crate) fn law_setup(&mut self, scenario: &str, stage: &str) -> Option<Res<Value>>
}
```

Helpers of the hub: `self.actor_pos(a)?` (the eyes, system frame),
`self.at_spot(p, kind, reach)?`, `self.spot(place, id)`, `self.spots_of(kind)`,
`self.at_terminal_within(p, kind, reach)?`, `self.pay(…)`, `self.fact(…)`,
`self.node_of_place(place)`, `self.region.geo`, `self.region.roads.route(a, b)`,
`self.region.roads.along(&route, s, right)`, `self.t` (world seconds).
A refused act returns `Err("причина по-русски")`; the page shows it.
Acts are named by their part: `law_…`, `forge_…`, `net_…`, `labour_…`,
`vehicle_…`, `thing_…`, `person_…`, `shop_…`, `squad_…`, `story_…`, `use_…` (the everyday things).

Other parts talk through these calls (each owner keeps the signature):

| Call | Owner | Meaning |
| --- | --- | --- |
| `net_stock(node, good) -> f64`, `net_take(node, good, units, why) -> Res<()>`, `net_give(node, good, units, why) -> f64` | net | units in a node's stock (whole thousandths inside) |
| `net_price(node, good) -> i64` | net | the price of a unit there now |
| `net_machine(node, machine, ok: bool)` | net | a line's machine broke or works again |
| `net_truck_lost(truck, why)`, `net_captured(node, bool)` | net | a truck is destroyed; a node changes hands |
| `net_trucks() -> Vec<NetTruck {id, idx, road, s, from, to, good, units}>`, `net_truck_stop(id, bool)` | net | the trucks on the roads now; one stands at gunpoint or goes on |
| `tare(item) -> Can`, `tare_share(item, black) -> n`, `tare_freight(item) -> n`, `tare_care(good) -> Option<id>` | tare | the state of a container; thousandths of the price that a market and a freight pay for it; what care a freight of this good asks for |
| `tare_fell(item, metres)`, `tare_jolt(car, v)`, `tare_shot(item, dmg, by) -> gone`, `tare_car_shot(i, dmg, at, by)`, `tare_into_store(item) -> thousandths` | tare | a fall, a crash, a shot, a shot at the side of a vehicle where a cell is; a store takes what is left of a container |
| `law_crime(kind, org, at: V3, how: &str)` | law | something forbidden was done; law looks for witnesses |
| `law_rep(org, delta, why)`, `law_rep_of(org) -> i64` | law | reputation −1000…1000 |
| `law_fair(node, price)`, `law_price_k(org)`, `law_refuses(org)`, `law_no_lend(org)` | law | what a name costs: the price for this player, who does not trade, who does not lend a vehicle |
| `law_shut(kind, act) -> Option<reason>` | law | asked before every act: an organisation that is an enemy (−300 and lower) deals with the player in nothing but work under an agreement |
| `law_meets(car) -> bool` | law | a passing patrol of the garrison: it knew the player and has said its own word |
| `prison_begin(sentence_s)`, `prison_merit(seconds, why)`, `prison_holds() -> bool` | prison | the law hands the player over; work shortens the sentence |
| `prison_next() -> Option<Next {text, target, at}>` | prison | the next step of a prisoner or a fugitive by what is true now; `story_json` puts it into the current step |
| `law_release(how)` (`served`, `escaped`), `law_records() -> [(id, what)]`, `law_erase(id)` | law | what the prison and the hack do to the law |
| `thing_make(kind, extra: Value, loc) -> String`, `thing_in_hand() -> Option<Thing>`, `thing_drop_all_to(…)` | person | things |
| `thing_cm(&thing) -> cm`, `thing_vol(&thing) -> litres` | person | how long a thing is and how much it takes as it is now; a weapon by its parts, folded or not |
| `gunkit_ready(&thing) -> Res<()>`, `gunkit_whole(&thing) -> Res<()>` | gunkit | why a weapon does not fire (folded, on its way, a unit off, not checked); why nobody buys it and no big bench takes it |
| `person_at() -> Option<V3>`, `person_mode() -> u8` | person | the eyes and the pose |
| `fleet_index(id)`, `fleet_at(i) -> ([x, z], yaw)`, `fleet_spawn(kind, livery, owner, x, z, yaw) -> usize`, `fleet_hide(i)`, `fleet_place(i, x, z, yaw)` | vehicle | vehicles; the network's trucks are `tr1…`, spares `sp_…` are hidden until spawned |
| `fleet_lane(&route)`, `fleet_go(i, &points, v_max)`, `fleet_halt(i, bool)`, `fleet_left(i) -> Option<metres>` | vehicle | a vehicle that drives itself along a line; `None`: arrived. It turns round where it must, goes round one who stands, backs up, waits and sounds the horn by itself (`vehicle/manners.rs`, ADR 0085) |
| `fleet_go_back(i, &points, v_max, metres)` | vehicle | the same, but it backs up so far first, while nobody is behind it |
| `guest_send(car, (from, to), &lane, v)`, `guest_keep(car, node, dock)`, `guest_stand(car, (node, dock), to, why)`, `guest_drop(car)` | net | a truck that is not the network's own comes to a node: it waits before the gate, takes a free dock, its crates go off one by one, it drives back until nobody sees it. A dock kept for a car; a car that stands in its dock already; no guest any more |
| `fleet_hit(i, damage, at, by)`, `fleet_fix(i, part, points) -> health`, `fleet_player_out()` | vehicle | damage and repair by parts |
| `region_ray(o, d, max, skip)`, `region_hit(target, dmg, at, by)`, `wall_ray(o, d, max)`, `player_hit(by, dmg, at)`, `hurt_player(by, dmg, at)` | hub, fight | shots: targets are `car:<id>`, `squad:<group>/<n>`, `guard:<id>` |
| `shot_trace(o, d, max, by_ship) -> Option<Trace>`, `shot_lands(&trace, arms, dmg, by) -> number` | impact | where a bolt meets something, and what it does there (mark, damage, fear, the report of a shot) |
| `shot_reported(at, how)`, `startle(at)` | impact | somebody fired at a peopled place: guards, law and people hear it |
| `ship_struck(from, wear, cause) -> part` | systems | a hit on the player's ship: the shield's sector, then the hull and a part |
| `squad_spawn(side, car, n, at, yaw, hostile) -> id`, `squad_order(id, SquadOrder)`, `squad_hostile(id, bool)` | squads | groups of armed people, also for the law's patrols |
| `raid_join(car?)` | squads | the player fired at a truck under a raid: for the raiders he is one of theirs |
| `story_back(id, step, keys)`, `story_off(id)` | story | a story goes back to a step (a capture), or is on offer again (the fine was settled before the patrol came) |
| `story_done(key: &str)`, `story_begin(id)`, `story_active(id)`, `message(who, text, story)`, `message_now(…)` | story | a part reports what happened; a message on the wristband; one that does not wait for the others |

## `region()`: the fixed part

The data file as it is, with `roads` replaced by the graded ones: `[{id, name,
a, b, class, width, danger, hidden, len, pts: [[x, z, height], …]}]` (a point
every 8 m), `origin`, and `fleet: [{id, idx, kind, livery, owner, name}]`.

`store: {litres, cm, size, open, stores: {id: {name, short, port?, node?}}, hatches: [{id,
store, place, name, pos, yaw, way, sys, s}]}`: the person's stores and every hatch of
them, in the district and outside it; `s`: so many seconds a thing is on the belt.

## `region_state()`: the changing part, about 5 Hz

```
{ t,
  person: { water, air_s, air_max_s, breathing: 'suit'|'room', health,
            hand, hands, belt: [4], sling, sling2, hip, back: {…thing, items: [thing]},
            mass_g, vol, vol_max, lamp, world: [thing with pos], lockers: {id: [thing]}, cars: {id: [thing]} },
  vehicles: [{ id, idx, kind, livery, owner, name, place?, locked, energy, hull, hull_max,
               cells: [item id|null], parts: {wheel_fl: 0…100, …}, wreck, rented }],
  net: { nodes: { id: { status: 'ok'|'short'|'stopped'|'captured', why, known,
                        stock: {good: units}, cap: {good: units}, price: {good: cr}, buy: {good: cr},
                        lines: [{id, name, state: 'run'|'no_input'|'full'|'broken'|'captured', k, need: [good]}] } },
         trucks: [{id, idx, from, to, good, units, state: 'load'|'drive'|'unload'|'idle'|'lost'|'stopped', eta_s, road, s, x, z}],
         flows: [{from, to, good, per_h}],
         runs: [{good, from, to, n, cost, gain, way, price, buy}], // the best batches for the player's purse
         events: [{id, kind: 'raid'|'shortage'|'lost'|'found'|…, t, node?, road?, x?, z?, text, until}],
         jobs: [{id, kind: 'freight'|'escort'|'work'|…, title, org, from?, to?, good?, units?, pay, rep, text,
                 status: 'open'|'taken'|'done'|'failed', steps: [{text, done, now}], target?: {place?, spot?, x?, z?, label}, until?}] },
  daily:  { off: ['place/room'], open: ['place/spot'], cups: {'place/spot': left on the rack}, stove: {'place/spot': [{thing, s}]},
            radio: {'place/spot': {station: 1…3, name, line}}, plants: {'place/spot': 0…1}, read: [note],
            fires: [{car, heat: 0…1, out, left_s}], mug, clean_s, warm_s },   // what is in a drawer: person.lockers
  locks:  [{ place, id, p: 0…1, phase: 'air'|'vacuum'|'up'|'down', side: 0 rooms | 1 vacuum, k: [0…1, 0…1],   // chambers within 70 m; k: the two leaves
             left, s, busy, ask: [bool, bool], call, dump, rush, blown, lack, waits }],   // seconds to go; dump: the door the lever opens; lack: the air it cost; waits: somebody in it is ready, the door waits for the one behind
  tare:   { list: {<item id>: {pack, good, cond, why, g, full_g, n, open, side, share, mine, owner, next?,   // near ones and the player's own; n pieces, next: the one a hand takes
                               temp?, power_s?, fed?,  seal?, cut?,  juice?, car?,  fuse?}},   // cold (tenths of a degree) · sealed · rack · charge
            hand: {bags: {<thing id>: seconds of cold}, warm, short: {<place>: {k, pay}}} },   // short: whose taps want a canister of water
  labour: { stations: [{place, spot, kind: 'intake'|'furnace'|'press'|'planter', state, …}],
            jobs: [{id, node, board, org, title, text, pay, rep, status: 'open'|'active'|'done', have, need, unit, steps, act, drop}],
            veins: {'place/spot': {rev, gone: [lump]}}, mined, held },   // rev: the face changed, ask `labour_look`
  forge:  { bench: {order: {recipe, kind, phase, parts, need, job}, stock, prices, spares, result, gauge},
            stand, range: {target, fired, shots, hits, group_cm, weapon}, faces: {target: the same}, gun: {range, every, damage, …}, pistol, fitted, bonus,
            items: [{id, kind: 'module'|'weapon', rows, module}], jobs: […], 
            repairs: [{id: '<car>/<part>', machine, a, b, live, steps: [n], open, bolts, units: {unit: 'new'|'out'}, health, kit, shop, …}] },   // steps: how many times each motion is made; open: all of them; a unit not named is the old one
  arms:   { guns: {kind: {gun, left, name, parts, heat, hot_until}}, cells: {thing: units}, unpaid: {thing: {shop, slot, price, name}},
            shops: [{id, place, name, shut, goods: [{i, rack, id, kind, name, price, q}]}], sell: {shop, items: [{id, name, price, next} | {…, why}]},
            flying: [{id, kind, t0, boom, at, from}], clouds: [{id, at, r, t0, t1, grow}], cook, stun: {t0, until, k, at} | null, loot: [thing] },
  shops:  { unpaid: {thing: {shop, f, i, price, name, left}},                      // f: the id of a shelf, i: its place
            list: [{id, shut, alone, who, goods: [{f, i, id, kind, name, price, g, ml, tea, module, q, hot, used}], empty: {'<f>#<i>': why},
                    sell: [{id, name, kind, q, price, next} | {…, why}] | null, store: {good, n, cap, k} | null}] },   // within 70 m; sell: at the till; who: the seller's name; alone: they are dead, the till is locked
  gunkit: { turn: {thing, folded, t0, t1} | null,          // a weapon that folds in the hand now; `folded`: what it will be
            benches: {<thing id>: {open, gun: thing | null, cell: [left, holds] | null, missing: name | null}} },   // within 70 m; what the clamps hold, its charge, the unit without which it does not fire
  diag:   { cleared: {<car>: {code, name}} },   // the code that has just gone
  cabin:  { cars: {<car>: {<hold>: thing | null}} },   // within 40 m; `new:<car>/<hold>`: from the factory, no hand has taken it yet
  law:    { rep: {org: n}, rank: {org: name}, wanted: {org: 0…3}, fine, crimes: […],
            status: 'free'|'wanted'|'arrest'|'transport'|'prison'|'escaped', sentence_s, left_s,
            price: {org: k}, moved: {org: {d, why, t}}, link, relay_off,       // k: the shops' price for this name
            report: {witness, id, kind, place, pos, left_s, total_s, price, talk, others} | null,   // the one that comes through first
            calling: [{id, place, left_s}], said: {n, who, a, b, tone, at},   // who speaks into the wristband; the last word of the law
            way: {org: {shut: [text], fine, need, on, back, no, no_here} | null},   // what a bad name shuts and what opens it again; why not here
            amends: {org: {t, until, left_s, jobs, paid, fine, left, need, last, steps}},   // work instead of a fine, now; a record: `work: true`, then `worked`
            jobs: [{id: 'amends_<org>', node, org, title, text, button?, act, drop, …}],   // rows of the boards
            patrol: {state: 'call'|'search'|'order'|'chase'|'arrest'|'board'|'ride'|'gate'|'leave', cars: [id], dist, sees, eta_s, left_s, yield, officer, door, way_left_m} | null },
  watch:  { rule: {id: 'free'|'carried'|'packed', text, place, name, org} | null, drawn: name|null, open: name|null,   // a weapon in the hand; one on view
            breach: {kind: 'drawn'|'open', what, left_s, total_s, fine, by, name, says, seen, done} | null,
            aim: {id, name, k: 0…1} | null,
            ask: {frame, what: 'ask'|'open'|'round', name, says, left_s, total_s, price, locker} | null,
            cams: [[id, yaw, pitch, see: 0|1|2, off: ''|'cover'|'shot'|'power']],   // of this place, nearer than 90 m; radians
            frames: {id: ''|'clean'|'pass'|'alone'|'ask'|'open'|'round'}, off: [box], lockers: {id: [kind]},
            duty: [{id, pos, yaw, st: ''|'go'|'fix'|'back', job}] },
  store:  { n: {<store>: [things, litres]},   // what lies where
            gates: {<hatch>: {lies, moves: {thing, out, t0, t1} | null, queue: [{thing, s}]}},   // only the busy ones
            way: [{id, from, to, things: [{id, kind, name}], by, late, s, k, credits}],   // by: who carries it now, in words
            items?: {<store>: [thing]}, inside?: {<bag>: [{id, kind, name, g}]} },   // only within 14 m of a hatch
  prison: { phase: 'none'|'intake'|'held'|'served'|'escaped'|'escort', section, left_s, grate: {open, k}, screws: [0…1], lever: {k, open}, pump: {loud, left_s},
            guards: [{id, pos, yaw, v, duty, meter}], guide, alarm, light, card, hinted, note, caught, tries, chase, hack, locked: [door], …,
            next: {text, target, at} | null,       // the step that is true now
            peek: {now, in_s, off_s} | null,       // after a first try: when the guard looks into the showers; off_s: so long he does not
            day: {now: 'meal'|'count'|'', left_s, meal_s, count_s, food, counted, stood, away_s, under} | null },   // the term's own clock (prison/day.rs)
  hab:    { water_g, oxy_g, line: {place, price} | {why}, got_g },   // the ship's tank and oxygen; the pad's line: a price for ten litres, or why there is none
  squads: { groups: [{id, side, kind, x, z, state, alive, members}], convoy?,
            raids: [{id, name, road, x, z, phase: 'warn'|'fight'|'leave'|'over', outcome, foes, help, to, text, since, until,
                     truck, crates, taken, ally, robbed, pay}],  // the player with the raiders, his crates, what he was paid
            patrols: [{id, name, group, phase, car, x, z}] },
  story:  { active, list: [{id, title, text, status, reward, steps: [{id, text, done, now, target?}]}] } }
```

Trade adds to `net` (acts: `net_buy {good, units, load?}`, `net_sell {good,
units}`, `net_return {}` at a `market`; `net_loader {dock?}` at the panel of a
dock's loader, without `dock` the nearest one; `net_job_take`, `net_job_drop`,
`net_job_out {job}` at a board):

```
  trucks: [{…, node, dock, load: [good|null ×6], all, k}],  // at a dock: k, how far the crate in the clamp is, 0…1; all, crates of the trip
  ops: [{id, node, place, dock, car?, from: 'store'|'yard'|'car', to, good, cell, spot?, item?, holds, k, crate_s, left, all,
         why: 'buy'|'sell'|'job'|'council'|'shift'|'return'}],   // the loaders at work for the player; k < 0: the first crate is on its way
  here: {node, place, dock?, car?, free, mine: {good: n}, foreign, fee, aboard, lies: {dock: n}, council: {n, why?}|null,
         offers: {good: {n, buy: [for 1, 3, 6], sell, to: [{node, buy, n, gain}]}}} | null,   // the yard one stands in
  trips: [[t, from, to, good, n]], receipt, council: {home, all}
```

A dock (`nodes.<id>.docks`) also says `guest`, the id of a truck that is not the
network's own (a convoy, a truck saved from a raid), and while its crates go off
`guest_k`, how far the crate in the clamp is, 0…1, and `guest_s`, the seconds of one
crate. Nobody else is sent into a dock with a guest.

The state of a container goes through trade (ADR 0069): a job has `care: 'cold'|
'fragile'|'danger'|null, cond, temp?, lost, pay_now`; `here.worn: {good: [{cond, cut,
g, full_g, share, foreign}]}` are the crates in the yard that are not whole,
`here.black` is a market that asks no questions about seals, `offers.<good>.sell1`
what it pays for the next one of them.

A line's `k` is the share of the last hour it worked. The council's water of
«Сухой кран»: E at the filler's panel of `icework`, or by itself for the
driver in the cab; it is taken off by itself in dock 2 of the settlement.

A hidden place (`hidden` of a node or of a place inside one) comes onto the map
once: when the player is within 900 m of it on the ground or in a car, or, for
the raiders' stash, with the prison's note in his hands. The fact is `net_known
{node}`, the state is `nodes.<id>.known`; the stash stands there as a node with
empty stocks. `net_reveal(id)` does it from another part.

Work by hand (`labour`): every gram comes from a face or from a node's stock
and goes into a thing, a stock or the shop's floor.

| Act | What the hands do |
| --- | --- |
| `labour_look {place, spot}` | the six lumps of a `face`, their seams and how far each is drilled |
| `labour_drill {place, spot, u, v, power, on}` | the bit on the rock, about 15 times a second; answers the drill's gauge and what broke off |
| `labour_pick {thing, box?}` | a chunk into the pack or an ore box, the drill stays in the hand |
| `labour_weigh {place, spot, thing?, all?}`, `labour_unweigh`, `labour_sell` | on the scale of an `intake`, back, sold: a receipt `{n, t, lines, g, pay, merit_s}`; in prison time off the sentence, not money |
| `labour_load`, `labour_unload`, `labour_melt {do: 'start'\|'set'\|'tilt'\|'take'}` | the small crucible at a furnace's desk: own chunks or the shop's ore, `heat` and `blow`, the pour, the ingots |
| `labour_press {do: 'take'\|'set'\|'move'\|'lift'\|'program'\|'guard'\|'push'}` | the hand press of «Север»; `push {left, right}` are the two buttons |
| `labour_plant {do: 'take'\|'bench'\|'valve'\|'lift'\|'rack'}` | the planting post of «Оранжереи» |
| `labour_job {job, quit?, wrist?}` | a norm of a node, taken at its board; what is done counts by itself, a full one pays and opens again after 7 minutes |

A chunk and an ingot remember their origin: `module: {vein, by: 'player', …}`.

The law's acts: `law_pay {record?}` at a `law` terminal, on the wristband or to
the patrol; `law_talk {how: 'pay'|'threat', armed?}` beside a witness who
reports; `law_surrender {}` while the patrol sees the player; `law_relay {}` at
the box of the relay: no reports for ten minutes; `law_amends {org, quit?,
wrist?}` at a `law` terminal or at a board of theirs (on the wristband only
while nobody looks for the player): work instead of the fine, or for a good
name. A crime that nobody saw or
reported leaves no record. The way from the first look at «Оранжереи» to the
cell of «Тишина» is one function for every bot: `storyToCell(bot)` of
`tools/law-way.mjs`. A bolt of the player that goes through somebody of a
town hurts them: they sit on their heels for a while, or die (`region/folk.rs`,
«What the people of the places give» below). It is a crime `wound` or `murder`; shots, a
wound and a death within 20 seconds are one deed under its gravest name. In a
fight for one's own life nobody asks about a stray bolt.

### What a place sees and minds (`watch`, ADR 0094)

A place has a rule about weapons (`mvp-watch.json`, `sites` and `zones`):
`free`, `shop` (a weapon in the hand is what one comes for, aiming at people is
not), `carried` (on the back or at the hip, not in the hand), `packed` (not on
view at all). A weapon is on view in the hand, on both mounts of the back and at
the hip; in a pack, a case or a crate only a frame feels it. The multitool and
the drill are no weapons. `watch_here(p)` says which rule holds at a point.

Everybody who sees is one list, `law_eyes(at, max)`: the people of the places
(`folk.rs`, ADR 0095), guards, soldiers, drivers, cameras (`cam:<id>`). `law_sees` asks one of them, `law_crime` tells
the law, off the moon too: there the hands of the law are `guard.rs`
(`guard_called(place, why)`), and the patrol and the prison wait on the moon.

The two men on duty (`duty` of the data) are people of the same list with a key
`<place>/<id>`: they can be hit. Dead: `down` in `watch.duty`, nobody asks at
the frame, a dark camera is switched on from afar. A part that draws a person of
its own gives him to the others by `R.folk.add(place, key, p, y, null, crowd)`.

A camera and a frame have four knobs in the data: coverage, delay, accuracy,
honesty. `everything_hangs_on_a_wall_that_is_there` (Rust) says which camera,
box, board or frame hangs in the air, looks into a wall or cannot be reached:
run it after a change of the places.

| Act | What the hands do |
| --- | --- |
| `watch_hand {aim, dir}` | the page's news of a weapon in the hand, five times a second: over the sights or not, where it points. No act of the player: it is not logged |
| `watch_show {}` | the bag on the desk of the frame that asks: a small record for a hidden weapon, stolen and forbidden things stay there |
| `watch_pay {}` | a word and money, where somebody takes it → `{taken, credits?}` |
| `watch_locker {id}` | the weapons into the cupboard; with none on the person, back → `{in, things}` |
| `watch_cut {id}` | the lever of a camera box, down or up → `{on}` |
| `watch_cover {id}` | a cloth on a lens, or off → `{on}` |

The facts: `watch_warn {place, kind, what, by, name, id, at, voice, says, s}`,
`watch_ok {place, kind, done}`, `watch_aimed {place, id, name, at, how:
'hands'|'run'|'guard', says, s}`, `watch_pass {frame, place, rings, missed}`,
`watch_ring`, `watch_ask {frame, place, what, name, id, at, says, s}`,
`watch_round {frame, place, seen}`, `watch_back`, `watch_run`, `watch_shown
{frame, arms, ammo, taken, worn}`, `watch_refused`, `watch_bribe`,
`watch_locker {locker, in, things}`, `camera_off {id, how: 'power'|'cover'|
'shot', at}`, `camera_on {id}`, `camera_silent {deed, id, place, why}`,
`watch_duty {id, place, job, what, says, at}`. The starts are the scenario
`watch`: `court`, `frame`, `round`, `gate`, `blind`, `station`, `prison`.

The crimes of it (`mvp-law.json`): `brandish`, `open_arms`, `threat`,
`hidden_arms`, `smuggle`, `dodge`, `blind`.

Work instead of a fine (`law/amends.rs`, ADR 0063) knows no other part: a wage
is a fact `money` from a node to the player whose `why` begins with a word of
`amends.wages` (`mvp-law.json`), a job is `norm`, `shift_paid`, `job_done` or
`net_job` with the status done. Who adds paid work gives its `pay` a reason
that begins with such a word, or adds the word. The facts: `amends {org, on,
how?}`, `amends_work {org, what, credits, off, left, need, rep}`,
`fine_worked {record}`.

A capture on the way out of «Тишина» is one function (`prison_taken`),
wherever it happens: the facts are `prison_caught {first, left_s, taken, in}`,
`prison_found` (a death on the way), `prison_strays` (ran from the escort).

The day of the prison (`prison/day.rs`, data `day`): `prison_meal {}` takes the
pack of the meal at the line of the mess; `prison_talk` and `prison_give {npc:
'guard_corridor'}` are a word with the guard who walks there, and a pack or a
medpen for two minutes of his eyes; `prison_under {}` buys the wrench of the
stall for seconds. The facts: `prison_day {what, s}`, `prison_meal`,
`prison_friend {thing, s}`. Of a ride to the prison what is over two minutes
counts as served (`law.patrol.road_s`).

A `thing`: `{id, kind, name, class, vol, cm, fold_cm?, folded?, only?, g, ml?,
ml_max?, charge?, good?, quality?, module?,
loc: {at: 'hand'|'hands'|'belt'|'pack'|'sling'|'sling2'|'hip'|'back'|'world'|'locker'|'box'|'car'|'spot', …}, pos?}`.

What goes where (ADR 0090). A kind says how long it is (`cm`), how short it folds
(`fold_cm`, 0: it does not) and, for a bag or a box, the longest thing that it
takes (`cap_cm`) and the classes (`only`, none: any). `cm` of a thing is the length
as it is now, folded or not. The person carries: one thing in the hand, two long
ones on the mounts beside the pack (`sling` right, `sling2` left), a pistol at the
hip, four small ones on the belt, a pack or a weapon backpack (`gunpack`) on the
back. A long weapon whole goes on a mount, into a weapon backpack, a case
(`guncase`) or a crate (`guncrate`); into an ordinary pack it goes folded or taken
apart. **Nothing is part of the player:** the carbine and the multitool are things
too, a carbine fires and the beam lifts only when they are in the hand, and a
folded weapon does not fire. A weapon is seen in the hand, on the mounts and at the
hip; in a pack, a case or a crate eyes and cameras do not see it, a detector does.

Things by hand (`person`), everything within 2.5 m of the eyes:

| Act | What the hands do |
| --- | --- |
| `thing_take {thing}` | from the world, a tray, a locker, a box or a car's bed into the hand, a big one into both |
| `thing_draw {slot}`, `{thing}`, `{from: 'hip'\|'sling'\|'sling2'\|'back'}` | from the belt (0…3), the pack or the body into the hand; the same again puts it away |
| `thing_stow {thing?, to?: 'pack', slot?}` | away: where such things go, into the pack, on a place of the belt |
| `thing_drop {pos?}`, `thing_throw {vel, pos?}` | down at the point under the gaze, else at the feet; a throw answers its `path` every `dt` seconds |
| `thing_put {into: box id}`, `{place, spot}`, `{car}` | into a hand box that stands near, a locker, the last cell of a rover or a truck (480 l; no crate goes there then) |
| `thing_use {thing?}` | a sip of 125 ml, a meal, the air bottle, the medpen, a battery for the carbine |
| `thing_fill {place, spot, thing?}`, `person_sip {place, spot}` | under the tap while E is held; a sip from the hand. A dry tap answers `{dry: true, text}` |
| `vend_buy {thing: kind}` | at a `vend`: it falls into the tray, the price is the node's |
| `vend_buy {machine: [place, n], row}` | at a machine outside the district (`region().machines`): the can of this shelf, the uppermost is 0, falls into its tray; three lie there at most |
| `person_lamp {on}` | the helmet's lamp |
| `hab_water {spot}` | the toggle of the ship's tank, sent while it is held: water and oxygen run out of the pad's line; each started ten litres is paid to the place |
| `hab_suit {spot}` | at a suit's rack of the ship: air out of the ship's oxygen, a gram a minute. Aboard the suit does not fill by itself |

The everyday things (`daily`): a spot of kind `use`, everything with `{place,
spot}` and the eyes within 2.6 m. A dry tank answers `{dry: true, text}`.

| Act | What the hands do |
| --- | --- |
| `use_switch` | the light of the switch's `room`: `{on}`. In the dark witnesses see 12 m, a person of the room calls it back on after 25 s |
| `use_wash` | a sink, or a portion of a shower (four within 20 s are a wash): `{ml, n, done, clean_s}` |
| `use_tea` | a full cup into the hand, or the vessel in the hand is filled: `{thing, ml, price, cups}`; `use_rack` puts the cup back |
| `use_stove {thing?}` | the ration in the hand onto a plate, or this one off it: `{thing, laid, cook_s}`, `{thing, hot}`. A hot one heals more, most at a table; one that is forgotten burns |
| `use_open {open?}` | `fridge`, `chest`, `medkit`, `stone`: open or shut; the things go by `thing_put {place, spot, thing}` and `thing_take {thing}` |
| `use_radio`, `use_note`, `use_bell`, `use_dice`, `use_plant` | the next station; a note was read; whoever serves here answers; a throw against who sits there; a drink for a pot |
| `fire_spray {dir, s ≤ 0.5}` | foam out of the extinguisher in the hand: `{charge, hit: null \| {car, heat}}` |

A thing that is knocked by a throw, a shot or a foot tells its way: the fact
`thing_fly {thing, path, dt, wait, by, spilled_ml}`; a holed one `thing_shot`. What
came to rest on its side has `tip: true`.

A chamber works by itself (`locks`, ADR 0088): who comes to a door calls it, who
steps in is taken to the other side. By hand, with the eyes within 2.6 m of one of its
three panels (`region().locks.at[place][].panels`):

| Act | What the hands do |
| --- | --- |
| `lock_call {place, lock}` | the panel by a door brings the chamber to it (`wait: true`: somebody has to leave it first), the one inside sends it to the other side or turns it round: `{to: 'in'\|'out', s, wait}` |
| `lock_lever {place, lock}` | the shut door opens at once, the air goes through it: `{door, air_g}` |

Facts: `lock_cycle {place, lock, to, by, s}`, `lock_blown {place, lock, door, by,
lost_g, drawn_g}`. `World::air_at` asks a chamber first: from half the pressure on one
breathes the room's air.

Containers by hand (`tare`, ADR 0069), within 2.6 m. A good names its container
(`goods.<id>.pack`): `crate`, `bin`, `tank`, `cold`, `sealed`, `rack`, `charge`. It
opens on the side of the eyes, on the ground, in a stack or in a bed; a bin is
taken from the top, on the ground only.

| Act | What the hands do |
| --- | --- |
| `tare_open {item}`, `tare_shut {item}` | the two leaves of a side; at a `sealed` one the seal is cut: −40 % of the price, of a foreign one a theft |
| `tare_take {item}`, `tare_put {item, thing?}` | a piece out into the hand, and back; its grams leave the container |
| `tare_fill {item, thing?}` | a flask or the canister under a tank's tap, while E is held |
| `tare_charge {item}`, `{item, gun: true}` | the socket of a rack: the vehicle within 5.5 m, while E is held; a battery for the carbine out of an open one |
| `tare_pour {from, thing?}` | out of a canister that stands in reach, or of the one in both hands, into a flask |
| `tare_give {place, spot, thing?}` | a canister into the tank behind the tap of a place where water is short: pay and thanks |
| `tare_cool {item, thing?}` | the thermal bag at an open thermal container: its cold is back |

Facts: `tare_open {item, side, cut, seal, at}`, `tare_shut`, `tare_take`,
`tare_worse {item, cond, lost, why}`, `tare_fuse {item, at, s}`, `tare_blast {item,
good, lost_g, at, r, by}`, `tare_swept {item, good, g}`, `tare_charged`, `tare_gun`,
`tare_give`, `tare_cool`, `filled {thing, tank, ml}`, `thing_worse {thing, name,
quality, lost, why}`. The debugger's scenario is `cargo`: `yard`, `truck`, `warm`,
`charge`, `seal`, `hand`.

The person's own stores (`store`, ADR 0089), the eyes within 2.6 m of the hatch's
mouth. One store a place, reached from every hatch of it: a cubic metre, a thing up to
1,5 m long, free. A thing there has `loc: {at: 'store', place}`; a death and an arrest do
not touch it. Food does not age there.

| Act | What the hands do |
| --- | --- |
| `store_put {hatch, thing?}` | what the hand holds onto the rollers: the door shuts, the belt takes it. A bag or a box goes with all that is in it. What was not paid for does not go in |
| `store_call {hatch, thing}`, `store_cancel` | the thing comes up to this hatch: `{s}`; up to eight, one after another. Called at another hatch, it goes there. What nobody takes goes back after 90 s with nobody near |
| `store_take {hatch, thing?, to?: 'stow'}` | off the rollers into the hand; `stow`: past a busy hand to its place on the body |
| `store_unpack {hatch, thing}` | everything out of a bag or a box onto the shelves: `{things}` |
| `store_quote {hatch, thing}` | what the post asks: `{from, to: [{store, short, credits, s, joins, why}]}`, for a thing that lies elsewhere only this place |
| `store_send {hatch, thing, to?}` | paid and on its way; a thing that lies in another store comes here |

Facts: `store_put`, `store_called`, `store_ready {hatch, thing}`, `store_back`,
`store_cancelled`, `store_taken`, `store_unpacked`, `store_sent {parcel, from, to, credits,
s}`, `store_rides {parcel, by}`, `store_late`, `store_arrived {parcel, store, short,
things, names}`. The post rides with what leaves anyway: a truck of the network from node
to node, a boat of the lanes from port to port; if nothing leaves for a minute, its own
van or boat goes. A wreck makes a parcel late, never lost. The debugger's scenario is
`stores`, its stage a store: `city`, `station`, `belt_station`, `settlement`, `hub`,
`works`, `garrison`, `farm`, `camp`.

## `lanes()`: the ports and the boats between them

An estimate over the district (ADR 0086), asked for at most once a second and only while
a board or the wristband shows it (`W.lanes()` in `src/work/index.mjs`):

```
{ on, goods: [good], safe_s,                                       // so long the short way is free of raiders
  ports: [{id, name, short, stock: {good: crates}, cap, price, ask, bid,   // ask: the player pays, bid: the port pays
           makes: [good], needs: [good], sell: {<item id>: credits}}],     // the player's own crates on its lifts
  boats: [{name, phase: 'rest'|'come'|'load'|'fly'|'unload', at, goal, from, to, good, n, left_s, of_s, danger, robbed}],
  lanes: [{a, b, s, danger}],
  log: [{ago_s, kind: 'landed'|'robbed'|'yours', boat, from, to, good, n}] }
```

An urgent load is a contract like the others with `good` and `until` and an id `f…`:
`contract_accept` takes its crates out of the port's store onto the freight lift, the
delivery puts them into the other store and pays by the state of the container. One's own
trade: `buy {product: 'good:<good>'}` and `sell {item}` at a port's shop, the crate stands
on the lift. Facts: `lane_offer`, `lane_robbed`, `lane_in`, `lane_safe`.

## Places of the district

`mvp-region-places.json`: `{version, <place id>: {name, region: true, frame,
gravity, spawn, ground, radius, flatten, pads, solids, floors, terminals,
rooms, zones, spots, decor, cuts?, paved?, lanes?}}`. A place id that exists in
`mvp-places.json` (the settlement, the outpost) only adds its lists. Frames,
flattening and heights are written by the generator: for a new place it asks the
wasm core for the ground (`--pkg=`), so a place sits level on the natural
ground; without `--pkg` (and so with a plain `--check`) the heights stay.
`flatten.rim` makes the place the floor of a small crater (ADR 0096): `{height,
crest, fall, ways: [[[x, z], …], …], pass}`, the wall begins where the flat
ground ends, along `ways` it is open for `pass` metres to each side.
`paved` (rectangles) and `lanes` (`{w, pts}`) are slabs: painted by the page,
driven on by the core as a road.

A **spot** is a point of use, place-local: `{id, kind, pos: [x, y, z], yaw?,
name?, …}`. Kinds and their fields:

| Kind | Meaning |
| --- | --- |
| `gate` | where the road enters: `pos`, `yaw` |
| `dock` | a truck's stop: `pos`, `yaw` (nose), `path: [[x, z], …]` from the gate, `out: [[x, z], …]` back to it |
| `loader` | the loading arm of a dock: `dock` |
| `park` | a parked vehicle: `pos`, `yaw` |
| `npc` | a person: `pos`, `yaw`, `pose` (stand, walk, folded, sit, talk, lean, work, tablet), `role`, `name`, `look` |
| `guard` | an armed person: as `npc`, `post` |
| `seat` | `pos` the seat's top centre, `yaw` the way the sitter looks, `exit` the feet after standing up |
| `bed` | `pos` the mattress' top centre, `yaw` from the feet to the head, `exit` |
| `tap` | a water tap: `pos` its mouth, `yaw` out of the wall; `free: true` or a price per litre |
| `shelf`, `table` | a surface for things: `pos` centre, `size: [w, d]`; `things: [{kind, at: [x, z], …}]` that lie there at the start |
| `locker` | storage for the person: `pos`, `yaw`, `owner` |
| `store` | a hatch of the person's store (the generator: `P.store(…)`): `pos` the middle of its face, `foot` the foot of the wall behind it, `yaw` out of the wall, `name`, `store`, `way` metres of belt to the vault. The cabinet is 1,6 m wide, 2,16 m high, 0,74 m deep; outside the district they stand in `data/mvp-stores.json` |
| `face` | ore to mine by hand: `pos`, `normal`, `good`, `size: [w, h]` |
| `intake` | a hopper that takes chunks and ingots: `goods: […]` |
| `machine` | a machine with work: `machine` (its id in the recipe), `type` (pump, furnace, press, saw, sorter, filler, planter), `panel: [x, y, z]`, `in`, `out` |
| `stand` | the test stand: `pos` of the module's cradle; `target` for weapons |
| `rack` | a rack of weapons on a wall; what hangs there is in `data/mvp-arms.json` |
| `hatch` | a hatch, grate or service lid that opens: `pos`, `normal`, `size`, `key?`, `tool?`, `leads?` |
| `door` | a sliding door: `min`, `max` of the leaf, `axis`, `lock?` |
| `ladder` | `pos` the foot, `top`, `yaw` |
| `use` | an everyday thing: `use` its kind (switch, sink, shower, tea, stove, fridge, chest, medkit, stone, radio, note, bell, dice, plant, fire), `foot` the point on the wall or the table, `yaw` out of it, `room?`, `note?`, `npc?` who answers, `store?` its litres with `things` and `owner?` |
| `lean` | an edge with a view: `pos` a point of the edge, `yaw` where one looks, `name` the words for it. Any other edge is found by itself |

`zones`: `{id, kind: 'air'|'restricted'|'cell'|'mine'|'range', min, max, org?}`.
`air`: a pressurised room (the suit rests). `restricted`: the guards act.

`cuts`: rectangles `[x0, z0, x1, z1]` where the moon's drawn ground is open
(the way down into a mine). Under them the body needs floors.

**The ship is a place too**: `ship`, with its spots in `region().hab.spots` in the
ship's own metres (−z forward, +x starboard, the decks at −2.5 and −0.2). The acts
of a spot (`thing_fill`, `person_sip`, `thing_put`, `thing_take`, `use_tea`,
`use_stove`) work there as anywhere, at rest and in flight. Three fields of a spot
are new and work in the district as well: `rack` (how many cups hang there), `holds`
(the one kind of thing a clamp takes) and `store` (its litres). A thing that lies
aboard has `aboard: [x, y, z]` instead of a place. A point of the ship moves with it:
keep ship metres and ask for the system point (`g.shipFrame.toSys`) anew each frame.

Terminals of the district (as `terminals` of any place: `{id, kind, pos,
facing, name}`): `market` (trade), `jobs` (the board), `vend` (water, food,
small things), `garage` (rent, charge), `forge` (the big bench's screen),
`arms` (the desk of an armoury: pay what was taken off the rack, sell one's own),
`law` (fines, reputation), `prison` (the inmate's desk), `plant` (a node's
control desk), and the old `contracts`, `cargo`, `repair`, `shop`.

## The page's side of a part

```js
export function createLaw(R) {          // R: the hub (region/index.mjs)
  return {
    step(dt),                           // before drawing; R.st is fresh to 0.2 s
    draw(eye, camQ, dt),                // place your meshes relative to the eyes
    press(code), release(code), wheel(d), // true: taken
    prompt(),                           // [line1, line2] | null — on foot or riding
    animate(dt),                        // moving parts, drawn or not
    fact(f),                            // every new fact of the core {seq, t, kind, data}
    voices(T, ear),                     // sound: continuous voices of this frame, T.name = {gain, pos: ear.toEar(sys), …}
    jumps: [{id, label, group, scenario, stage, at, after}], // starts for the debugger (or a function)
  };
}
```

Sounds: a one-shot is `R.sfx(name, {gain, at: sys})`; add your own recipes with
`Object.assign(SHOTS, {name(E, t0, o) {…}})` (`audio/shots.mjs`) and voices with
`Object.assign(VOICES, {name: {bus, make(E, g) {…}}})` (`audio/voices.mjs`) at the
top of your module: synthesized, no files.

`at` of a jump: `{place, terminal}`, `{place, spot, d?, look?}`, `{place, x, z,
look: [x, y, z], hint?, pitch?}` (place-local), `{car, seat?}` (in a vehicle's
seat), `{xz: [x, z], yaw?}` (the open ground), `{lie: [place, bed]}`, `{aboard:
[x, y, z], look: [x, y, z], pad: [place, pad]}` (in the ship on a pad); or a function
of the setup's answer. Groups: `stories`, `district`, `roads`. A function may stand the
body itself and answer `{done: {frame, pos, seated}}`: a wagon on its way is no place.
`pad: [place, pad]` of a jump sends the ship there first, so that a start in the port or
on a station finds it at its berth. A start takes the player out of any vehicle, also
one that drives (`vehicle_leave {force: true}`: it stands where he left it).

`R` gives: `R.data` (`region()`), `R.st` (`region_state()`), `R.act(kind, extra,
target, reach)` (as `W.act`), `R.W` (the work hub), `R.game`, `R.g`, `R.view`,
`R.geo`, `R.frameOf(place)`, `R.spots(kind)` (with `sys` positions), `R.gaze(
cands)` (picks the candidate `{p, r, reach}` under the dot), `R.hold(id, need,
run, tap)` (holding E), `R.toast(a, b, s)`, `R.sfx(name, o)`,
`R.screen(kind, {title, build(t, ui)})` (a new kind of terminal).

What no opening shows is not drawn (`view.seen`, `region/seen.mjs`, ADR 0081).
A place is cut by its rooms once, from `decor` `building` (`rooms`, `opens`)
and the doors. A part that adds meshes to a place's group gets this for
nothing: set `userData.rooms = 'still'` on a group whose children stay where
they are, `'moving'` when they walk; a child may name its room itself
(`userData.room = <index>`). Without it a mesh is always drawn. A wall that
lets the eyes through (glass, a grid) must be an opening of the building with
`as: 'glass'`, or be named in `CLEAR` of `seen.mjs`. `view.seen.on = false`
draws everything, `view.seen.info` says what was left out;
`tools/same-picture.mjs` compares both, pixel by pixel.

New meshes must exist before `view.warm()` (hidden), or the first frame that
shows them stops (ADR 0057). After it a still mesh needs no numbers in the page
and a sheet painted once no canvas: `slimGeometry(g)` and `slimTexture(t)`
(`region/slim.mjs`) let them go. Only for what nobody reads, paints again or
hits with a ray later: the meshes of the places are such (`attributes.*.array`
is null), but rock and ice keep their numbers for the work at a face. A tool
that draws without a card sets `globalThis.keepPageCopies` before the page. Lights: `PointLight`/`SpotLight` objects are only
sources for the fixed pool (`game/lights.mjs`).

### What the hands and the seats give (`R.hands`, `R.rest`)

| Call | Meaning |
| --- | --- |
| `R.hands.held()`, `.full` | `{id, kind, group, data}` of what the hand holds, or null; both hands carry a big thing |
| `R.hands.play(clip, {target, s, at, run, end, two})`, `.busy` | the hand goes to a system point and back: `reach`, `take`, `put`, `press`, `turn`, `pull`, `lever`, `insert`, `hold`; `run` at the share `at` of `s` seconds |
| `R.hands.show(on)`, `.empty()`, `.quiet` | no arms (a seat, a turret, handcuffs); free hands (to the belt, the pack or the feet); the eyes work with a device, nothing idle may cover it |
| `R.hands.addFocus((eye, out) => out.push({kind, id, p, r, reach, lines(), press(code), keys?}))` | something of a part for the dot and E, chosen together with the things |
| `R.hands.pack`, `.lockers`, `.boxes`, `.beds`, `.taps`, `.vend` | the parts of `hands/*.mjs`: `pack.open()`, `pack.on` |
| `R.rest.sit(place, spot)`, `.lie(…)`, `.up()`, `.state` | down and up with the body's movement; `'sit'`, `'lie'`, `'moving'` or null |
| `R.rest.wakeIn(place, bed)`, `.sitIn(place, seat)` | at once and with free hands: a waking, a start |
| `R.rest.from(fn)`, `R.lean.from(fn)` | seats, beds and edges of another frame (a ship): `fn() → [{place: 'ship' \| id \| frame, spot}]` |
| `R.rest.exit()` | the feet after standing up: free floor, nobody there, no wall between |
| `R.seats` | the benches, chairs and capsules outside the district and the benches of the wagons (`region/seats.mjs`). The places are in `region/seats.json`, written by `tools/gen-furniture.mjs`, never by hand |
| `R.vending` | the vending machines outside the district (`region/vending.mjs`): `list`, `goods`, `pointOf(machine, row)` for a bot's eyes. Where they stand is in the core's `data/mvp-machines.json`, written by the same tool; what they sell is `machine` in `mvp-hands.json` |
| `R.lean.at()`, `.on(edge)`, `.off()`, `.state` | the edge before the player or null; down and up; `'edge'`, `'wall'` or null (person mode 5). `.find(frame, feet, yaw)` asks for any place |
| `R.hands.pack.where()` | how the pack would open on this seat: `{how: 'table' \| 'lap' \| 'side' \| 'tight' \| 'bed', …}`; it never refuses |
| `R.hands.rig.brace = (side) => {w, q, k, pose, s?, pole?}` | holds a hand on something of the world, in the camera's frame, whatever the head does |
| `R.hands.store.fly(id, path, dt, end, {wait, spin, stay})` | a thing goes along the core's points |
| `R.daily.byId('place/spot')`, `.use(x)`, `.stand(place, spot, d)`, `.dark(place, room)` | an everyday thing; what E does with it; where to stand before it (for a jump); how dark a room is, 0…1 |
| `thingMesh(kind, data)`, `thingShell(group)` (`things.mjs`) | the model of a thing; one geometry of it for an outline |
| `store.place(tag, [{d, p, q, f?, mid?, may?}])` (`R.hands.ctx.store`) | draws the things of a shelf, a locker or a clamp; with `f`, a frame, `p` and `q` are its own and fly with it |

### What the stores give (`R.stores`)

| Call | Meaning |
| --- | --- |
| `R.stores.list`, `.byId(id)` | the hatches: `{id, store, place, name, pos, n, f, far, mouth(), t}`; `far` metres from the eyes, `t` its screen, one of `R.screens` under the hatch's id |
| `R.stores.brief()` | what lies where, for a list: `{rows: [{id, short, name, n}], way: {n, s} \| null}`, the fullest first |
| `R.stores.gate(h)`, `.phase(h, thing)` | what the hatch does now; where a thing is on its way: `{is: 'lies'\|'up'\|'down'\|'comes', s, k}` or null |
| `R.stores.X.items(store)`, `.inside(thing)`, `.way()` | the things of a store (near a hatch), of a bag in it, what is under way |
| `R.stores.mapPoints` | every hatch as a mark «Хранилище» of the wristband's map (kind `store`) |

### What the chambers give (`R.locks`)

| Call | Meaning |
| --- | --- |
| `R.locks.airAt(place, pos)` | the pressure 0…1 at a point of a place, if a chamber or a curtain knows it, else null: what a sound is carried by |
| `R.locks.of('hub/lobby_lock')`, `.chambers`, `.curtains` | one chamber: `p`, `phase`, `side`, `left`, `doors`; all of them; the fields of air |
| `R.locks.target(c, 'room' \| 'in' \| 'out')`, `.handle(c, at)` | the system point of a panel's button and of its lever, for a bot's eyes |
| `R.locks.word()` | one line about the chamber that the player is in or holds up, or null: for a part that has the visor now (a guard leads, `prison.mjs`) |
| `R.locks.minds(door)` | does this part order that leaf? It alone sets `d.hold` and `d.tone` (0 red, 1 green, 2 amber, 3 dark) of a chamber's doors |
| `g.waits` | the body stands before a leaf that is coming: a bot's walk is not stuck |

A new building with `porch()` (`tools/region/kit.mjs`) gets its chamber by
`node tools/gen-locks.mjs`; `node tools/check-air.mjs` floods every place of the moon from
outside and names each room that is open to the vacuum and each door without a second one;
`node tools/check-plates.mjs BUILD_DIR` names what of a place's look covers a panel. Where a wall
becomes a model of its own (`models/hard.py`), the light of the door goes on its jambs and its beam:
`TRIM` in `gen-locks.mjs`, a plate over a post stands on a bracket: `OFF`.

### What the ship gives (`R.aboard`, `cockpit.near`, `game.ship`)

| Call | Meaning |
| --- | --- |
| `game.ship.free` | metres to the nearest solid on the six sides: right, left, up, down, back, ahead; 999 when nothing stands within 60 m. `game.ship` is a new object after every step: never keep it |
| `game.ship.gap`, `.holds`, `.blocked`, `.wedged`, `.touch` | the nearest solid; the help brakes now; the side that was asked for and has no room (−1: none); solids press from both sides; the sides that touch, as bits |
| `game.ship.strikeT`, `.strikeV` | the seconds to a blow the ship no longer stops before (−1: none) and its speed |
| `cockpit.near.way()` | the key to the side with the most room, in words |
| `R.aboard.points`, `.at(id)`, `.use(id)` | the points of the inside, the system point of one now, what E does there |
| `R.aboard.panel()` | the words of the wall screen in the galley: water, oxygen, the line of the pad |

In the core: `World::near` (`free`, `strike`, `wedged()`), and every solid of
`mvp-places.json` and of the district is kept off by itself.

### What the containers give (`R.tare`)

| Call | Meaning |
| --- | --- |
| `R.tare.title(s)`, `.note(id)`, `.words(s)` | a container's name with its state; one short line about it; what its display says |
| `R.tare.care(job)` | `{name, line, icon, col, now, bad, pay}` of a freight with character, or null: the board, the wristband |
| `R.tare.cargo()` | the player's containers and those of his freight, the nearest first: `{id, name, good, cond, note, bad, d}` |
| `R.tare.put(item, p, q, eye)` | draws a container where `work/items.mjs` says it stands |
| `packOf(goods, good)`, `containers(goods, n, name)`, `openCase(goods, good, cut)` (`net/crates.mjs`) | the kind; many shut ones in a few draws; one that opens |

### What the big bench gives (`R.forge`, the acts `forge_…`)

| Call | Meaning |
| --- | --- |
| `R.forge.bench.next()` | the next move at the bench in at most eight words: `{say, here, sub, at, slot}`; its wall, its screen and the lamps show the same |
| `R.forge.bench.pointOf(what, slot, i)`, `.range.pointOf(…)`, `.fit.pointOf(…)` | the system point of what a hand touches there: the bots look at it |
| `R.forge.busy()` | the dot is on a broken unit or a module's place: E belongs to it |
| `forge_choose {recipe, opts, job?}`, `_buy {good}`, `_load`, `_start`, `_place {slot, off, turn}`, `_fasten {slot, k}`, `_arm`, `_check`, `_take`, `_cancel` | from the choice to the thing in the hand |
| `forge_open`, `_strip {slot}`, `_spare {part}`, `_insert {thing?}` | a weapon in the cradle: a unit off, another one on |
| `forge_fit {thing, car?}`, `_unfit {thing}`, `_stand`, `_stand_take`, `_target` | a module on the suit, a vehicle or the ship; the test stand; a clean target |
| `forge_repair_look`, `_measure {at}`, `_power {on}`, `_step {step?, back?}`, `_open {open}`, `_bolt`, `_pull {unit}`, `_put {unit, how}`, `_test`, `_patch`, `_swap`, all with `{id}` | the deep repair of a vehicle's part (ADR 0066, 0093) |
| `forge_job_take {id}`, `_job_hand {id}`, `_job_drop {id}` | the paid jobs of the bench; `kind`: `repair`, `module`, `weapon` |

In the core others ask `forge_bonus(target, what)` (a factor, 1.0 without a module),
`forge_gun(kind)` (the numbers of the player's weapon) and `forge_at_range(from, to)`
(a shot inside the lane troubles nobody).

### What the machines of a vehicle are, and the wheel at the roadside (`R.forge.repair`)

A part of a vehicle (`battery`, `motor`, `cooler`, `computer`, `steer`, `gun`,
`wheel_*`) is a machine of its own on the body, whole or broken. Its motions are data:
`region().forge.nodes` = `{kinds: {kind: {name, power, steps: [{id, name, n, s, power:
'any'|'off'|'on', why, open, shut}], lock, reads: {a, b}, units: {unit: {open}}}},
places: {vehicle: {kind: {p, yaw, pitch?, s, desk?}}}, jobs: {tire: {name, steps}}}`.
`reads` and `units.open` count steps. `p` is on the outer face of the body, and for `wheel`
metres from the wheel's middle outward, clear of the vehicle's own hub; `desk`: where the
diagnostic case stands beside it, `[to the person's right, out from its face, its turn in degrees]`.
The hands at the machines are `R.diag` (below); `R.forge.repair` has only the convoy's wheel.

| Call | Meaning |
| --- | --- |
| `forge_repair_step {id, step?, back?}` | the next motion, or the last one back. The answer and the fact `repair_step`: `{step, n, of, back, open, shut}`. It refuses with the reason: under power, without it, out of order, over an empty seat |
| `forge_repair_open {id, open}` | all the motions that are left, at once: for the bots and the workshop's men |
| `squad_mend {}` | the convoy's wheel: the next of the five motions of `jobs.tire` is done, with the key in the hands; from the second on the truck must hang on the jack. State: `squads.convoy.mend = {at, kit_at, job, of, kit}`; the page's case is `R.squads.mendCase()`, id `convoy/wheel` |
| `.placed(id, o)` | where a piece of a mechanism is now, `{p, q}` in the system: for the one who keeps it after the work |
| `.knee`, `.act`, `.cur`, `.cases` | on one knee before the wheel; what the hand works now; the wheel in reach; the one there is |

At the wheel E held works a motion, and E that stays down goes on with the next one; the
mouse along the handle's way makes it quicker. A step stands up. A new machine: a record in
`mvp-nodes.json`, a code in `mvp-diag.json`, a file in `region/nodes/` with `build(B)`, its pose
and its `strip` (the line of print), a row in `nodes/sounds.mjs` and in `KINDS` of `nodes.mjs`;
work with no instruments goes to `jobs` and `JOBS`. Pictures of the mechanisms without the game: `tools/nodes-shots.mjs` over `dev/nodes-bench.html`.

### What the weapons give (`R.arms`, the acts `arms_…`)

| Call | Meaning |
| --- | --- |
| `R.arms.armed`, `.zoom`, `.held.S` | a weapon or a throw keeps both hands busy; how many times the sight brings nearer; what the hands do: `aim`, `charge`, `pump`, `reload`, `heat` |
| `R.arms.racks.pointOf(shop, i)`, `R.forge.range.boards` | the system point of a place of a rack; the targets with their series, for the bots |
| `R.arms.throws.S`, `.flying` | the throw now: `on`, `k` (its strength 0…1), `aim` (the core's answer), `cook` |
| `carbine_fire {weapon?, dir, charged?}`, `carbine_reload {weapon?}` | a shot and a new cell of the weapon in the hand; without `weapon` the carbine of key 2. A fan answers `pellets: [{to, impact, on, mat, normal}]` |
| `arms_take {rack, i}`, `arms_put {rack}`, `arms_pay {}`, `arms_sell {thing}` | off the rack into the hand, back, paid at the desk, sold at a desk |
| `arms_aim {vel, pos}`, `arms_cook {}`, `arms_throw {vel, pos}` | where a throw would lie (`path`, `ground`, `boom_s`); the lever goes in the hand; the throw |

Facts: `arms_taken`, `arms_back`, `arms_paid`, `arms_stolen`, `arms_sold`, `arms_thrown`,
`arms_boom {kind, at, r}`, `arms_hot`, `arms_dropped {thing, kind, side, at, left}`,
`player_stun`, `npc_stun`, `range_hit`, `range_miss`. In the core others ask
`smoke_between(a, b)` before they see something, `arms_drop` leaves a weapon of a
fallen one. The gun of a man of the squads is a code in the people's array: 0
carbine, 1 launcher, 2 shotgun, 3 submachine gun, 4 rifle; the shares of a side are
`arms` of `data/mvp-squads.json`.

### What the shops give (`R.shops`, the acts `shop_…`)

| Call | Meaning |
| --- | --- |
| `shop_take {shop, f, i}`, `shop_put {}` | off a shelf into the hand, back to its place: `{thing, price, name}` |
| `shop_pay {shop, send?}` | at the till, everything unpaid of this shop that one carries: `{price, things, store}`; `send`: into the person's own store of the place, fact `shop_sent` |
| `shop_sell {shop, thing}` | at the till, one's own: `{price, next, shown, name}`; `shown`: it stands on a shelf now |
| `R.shops.pointOf(shop, f, i)`, `.all` | the system point of a place of a shelf; the shops that are built, for the bots |
| `R.shops.eating` | noodles, buns and cups: how they are held, eaten and drunk |

Facts: `shop_taken`, `shop_back`, `shop_paid`, `shop_stolen`, `shop_sold`. `thing_use` and
`forge_fit` ask `shops_guard`: what is not paid for is refused. A new shop is an entry of
`mvp-shops.json`: `kind` (`arms`, `modules`, `food`), `till`, `seller` (`name`; `role`, which gives
what they have on them, `roles` of `mvp-folk.json`; `at`: a new one, `old`: who stands there
already), `fixtures` (`rack`, `pair`, `case`, `packs`, `stand`, `bench`,
`tray`, `pass`) with `goods`, and its walls in `places` (`look`: `wall`, `window`, `front`,
`roof`, `counter`; without it a collider under a shelf). A till is a terminal of kind
`shop-till` or `shop-cash` with the id `till:<shop>`. The debugger's scenario is `shops`,
a stage a shop and `sell`.

### What folding and the micro-bench give (`R.gunkit`, the acts `gunkit_…`)

The length of a weapon is a sum: the ends of its body, the reach of its barrel, what is on
the muzzle (`data/mvp-gunkit.json`, millimetres from the grip). A folded one, one without
its units and one with a long barrel have their own `cm`, and the drawing is made of the
same parts. The table's `cm` and `fold_cm` are those of the factory parts (a test
compares). A weapon in the clamps lies in the box of the bench
(`loc: {at: 'box', id: <bench>}`) and is in `gunkit.benches`, not in `person.world`.

| Act | What the hands do |
| --- | --- |
| `gunkit_fold {thing?, on?}` | the weapon in the hand folds or unfolds in `s` seconds, if it is still held then: `{thing, folded, s}` |
| `gunkit_open {bench}`, `gunkit_shut {bench}` | the case that stands is unfolded; folded again, empty |
| `gunkit_clamp {bench, thing?}`, `gunkit_take {bench}` | a weapon, whole or in parts, into the clamps; what they hold into the hand. A whole one only after the check |
| `gunkit_off {bench, slot}`, `gunkit_on {bench, thing?}` | a unit off into the hand (`stock` is the butt), one from the hand or the pack on: the coil only without the cell, what `needs` a unit after it |
| `gunkit_check {bench}` | the test: from here on it fires |

Facts: `gunkit_fold`, `gunkit_folded {thing, folded, cm}`, `gunkit_open {bench, on}`,
`gunkit_clamp`, `gunkit_off {bench, gun, slot, thing}`, `gunkit_on`, `gunkit_check`,
`gunkit_take`. In a passport (`module`): `off: ['stock']` the butt is off, `loose: true` put
together and not checked; a butt alone is `{type: 'piece', piece: 'stock', of: <body>}`; a
cell off a weapon has `left`, its charge, and brings it to the next one. The debugger's
scenario is `gunkit`: `start`, `open`, `fold`.

| Call | Meaning |
| --- | --- |
| `R.gunkit.odd(held)` | the weapon is folded, moving in its joints or in parts: nobody aims or fires it, it is drawn as a thing |
| `R.gunkit.word(thing)` | what a line about a weapon says of it: «сложен», «в разборе» or nothing |
| `R.gunkit.bench.next()` | what the bench asks for now: `{do: 'clamp'\|'off'\|'on'\|'none'\|'check'\|'take', unit?, say, sub}`; its screen, the visor and the bot read this one answer |
| `R.gunkit.bench.targets()` | the places under the dot: `{what: 'unit'\|'seat'\|'body'\|'test'\|'clamps'\|'case', slot?, p}` |
| `boxThing(kind, fn)`, `thingBox(kind, data)` (`things.mjs`) | the true box of a thing by its passport: `{size, mid}`; `mid` is the middle of its underside from its own zero. A thing lies by its middle everywhere: on the ground, in a pack, in a case |
| `addHold(kind, {…, fit(data)})` (`hands/rig.mjs`) | `fit` changes the hold for this very thing when the hand goes to it: a unit of a weapon is held in the fist as it is worked with, any other part lies on the palm |

### What the diagnostic case gives (`R.diag`, the acts `diag_…`)

Every machine of the rover, the truck, the armoured car and the buggy is mended by hand
([ADR 0097](../../docs/decisions/0097-the-machine-says-and-the-hands-mend.md)). Fixed data: `R.data.diag`:
`codes` by the kind of machine, `stock` (whose units lie in a new case), `hints.unit` (does the
program name the unit to take out: one switch for all). The debugger's scenario is `diag`, its stages
are `drive` and `<vehicle>_<machine>`; the points are `diag_drive` and `diag_<vehicle>_<machine>`.
Bot: `route-diag.mjs --only=each [--cars=apc] [--machines=gun]`.

| Call | Meaning |
| --- | --- |
| `cabin_take {car, hold}`, `cabin_put {car, hold}` | from the seat: what rides in `dock` (the case), `rack` (a long weapon) or `ring` (a bottle), into the hand and back. A thing there has `loc: {at: 'hold', car, hold}` |
| `diag_open {kit, on?, legs?}` | the case that was put down opens on its tripod (`legs: false`: where it lies), or is folded |
| `diag_stand {car, pos, turn}` | the case out of the hand onto the outside of a vehicle that stands, its metres and its turn (w, x, y, z). The thing has `loc: {at: 'on', car, pos, turn}` and in `person.world` the key `on`; `R.vehicles.asFrame(id)` carries it |
| `R.diag.spotFor(d, turn)`, `.outline(d)` | where the case in the hand would stand on a vehicle (null: on none, hands.mjs asks the ground) and the shape of its outline |
| `diag_answer {id, answer}` | what the eyes saw, told to the program |
| `diag_fill {kit, machine, nest}` | near a workshop: nest 0…2 gets the machine's unit of that number for the difference in price; returns `{unit, paid}`. What lies there: `module.nests` of the case, `cooler/fuse` or an empty line |
| `diag_card {kit}` | the card «sign → cause» (`faultcard`) from the person under the clip of an open lid, or out of it into the hand → `{on}`. The thing lies in the case (`TLoc::Box`), `module.card` is its id |
| `helper_talk {}` | a word with the mechanic within 3.2 m → `{who, text, step}`: takes the work, repeats the question that is true now, gives the card. State `region_state().helper`: `{step: take, teach, alone, card, lid or done, npc, name, there, car, kit, asks, gone, todo}` (`asks`: the mark of where the player stands, `todo`: the task from there, also the text of the story's step, `live: true`); a case on her vehicle has `mute: true`: the program names no unit there. Her words are facts `message` with `voice: true`: they take the first line of the visor, the key of the hands keeps the second. Starts: scenario `helper`, stages `start`, `second`, `card`, `after` |
| `aid_ask {}`, `aid_call {}`, `aid_cancel {}` | the garage by the wristband: → `{quote: {car, parts, base, road, work, spare, most, metres, eta_s} or null, no}`; agreed: `most` goes into the till `aid`; back on the way: `base` is kept. State `region_state().aid`: `{phase: idle, ride, walk, work, back, home or lost, man: {pos, yaw, act, case} or null, quote, no, job, left_m, eta_s, truck, shelf: {cells: {'cooler/fuse': n}, cap, waits}}`. A machine near a workshop has `shelf: [n, n, n]` by its units. He is hit as `aid:man`. In the core others ask `shelf_have(place, key)`, `shelf_take`, `shelf_back`. Starts: scenario `aid`, stages `road`, `near`, `work`, `shelf`, `empty`, `shop`, `bare` |
| `R.diag.busy()` | the hands are at work or at the case: doors do not take E. A machine that is only looked at shares the dot with the door, the nearer one has it (`.nearer(door)`), and one that is well and shut is asked last of all parts (`R.diag.last`) |
| `R.diag.engine.next(id)` | the next move at the machine: the visor and the bot read this one answer |

### What takes the key E, the free mouse, the jack

| Call | Meaning |
| --- | --- |
| `R.gaze(cands, who)`, `R.mine(who)` | a part that wants E at a point names its candidates and itself; the nearest to the dot of all parts wins this step. It answers the key and writes the prompt only while `R.mine(who)`. Names in use: `diag`, `repair`, `fit`, `jack` |
| `faces(mat, flat, p)` (`nodes.mjs`) | is the point before the face of a mechanism: from behind or through the vehicle it is not taken |
| `forge.nodes.fits[vehicle][slot]` | where a finished module sits on a vehicle: `{p, yaw, up?}`; `up`: it lies on its back |
| `R.free.frame({key, home, pts}, dt)` | whoever is on a knee calls it every step: `pts` is all that must stay on the picture (`outline(roots, base)` finds it). `R.free.on`, `.hint`; the right button turns it on and off |
| `createKnee(R)` (`gunkit/knee.mjs`) | one knee for all who work low: `.down(id, at, aim)`, `.up()`, `.shift(id, at, aim)` to the thing beside, `.step(dt, walk)`: W A S D move it unless the hands are at a motion. Whoever kneels takes `STEPS` as done and stands up by `RISE` |
| `createLead(R)`, `createReach(R)` (`hands/lead.mjs`) | a handle led by the mouse along its way while E is held; the hand that goes to a point and closes there |
| `jack_take`, `jack_stow`, `jack_set`, `jack_slide {on}`, `jack_pump`, `jack_down` | the convoy's jack: out of the box or from the ground into the hand, back into the box, before the bracket, under it or out, a quarter of a stroke, the valve. State: `squads.convoy.jack = {at: 'box'\|'hand'\|'truck'\|'away', thing, box, pad, out, under, n, free, all, holds, sinks, fixed}` |
| `R.squads.jack.next()` | the next move with it, for the bots: `box`, `set`, `in`, `pump`, `holds`, `down`, `sinks`, `out`, `take`, `stow`, `away`, `done` |


### What the people of the places give (`R.folk`, the act `folk_here`)

Whoever stands, sits or walks in a place is a person with health: the spots `npc` and
`guard` and the crowds of `decor` (kind `people`). The key is `<place>/<spot id>`, in a
crowd `<place>/<decor index>/<n>` for one who stands and `<place>/<decor index>/w<k>` for
one who walks. Only who was touched is in the state.

| Call | Meaning |
| --- | --- |
| `R.folk.find(key)`, `.find(place, id)` | `{key, place, p, y, spot, sit, hurt, …}`: `p` is the drawn person of `people.mjs` (`x`, `z`, `yaw`, `pose`, `duck`, `dead`, `gone`) |
| `R.folk.hold(r, why)`, `.free(r, why)` | one who walks stops for a reason of yours, and goes on when no reason is left; never touch `p.way` |
| `R.folk.add(place, key, p, y, null, crowds.at(-1))` | one more person, whom a later part has just made with `makePeople` (a seller of a shop) |
| `R.folk.road.acts` | who waits for a vehicle now or has stepped aside (`why` has `road`) |
| `R.folk.tell()` | the core hears where those are who walk or stepped aside: call it before an act that shoots or bursts |
| `R.folk.lying(thing)` | how the one lies whose body the thing is: `{feet, to, up?, sit?}` in the system frame. A part that draws its own fallen gives `lying(name)` (the squads, the guards of the prison, the men of the outpost) |
| `folk_here {list: [[key, x, y, z, yaw, tall], …]}` | what `tell()` sends; the core checks it against their way, it is true for 0.7 s |
| `thing_take {thing}` | what lies in a body is taken like out of a box; it belongs to the organisation of the place, so it is a theft. The body itself stays |

State `region_state().folk`: `who: [{key, hp, no, name, role, hurt?, dead?, at?, yaw?, face?,
sit?, body?}]` (`no`: how many people have had this place; `body` empty: he is gone, nobody
stands there) and `bodies: [[thing, of], …]`, `of` a key or `squad:<group>/<n>`, `npc:<id>`,
`guard:<id>`. Facts: `person_hit {place, spot, key, name, at, s, health, by}`,
`person_down {place, spot, key, name, at, thing, by}`, `person_gone {key}`,
`person_new {key, place, name}`, `run_over {at, v}`. In the core others ask
`folk_there(place, id)` before somebody answers, sells or serves, and call
`folk_fallen(of, name, set, pos, yaw)` when one of theirs falls. What a role has on it is
`roles` and `sets` of `data/mvp-folk.json`; the starts of the debugger are `folk_hall`,
`folk_court`, `folk_body`.

### What the vehicles, the roads and the dust give (`R.vehicles`, `R.roads`, `R.dust`)

| Call | Meaning |
| --- | --- |
| `R.vehicles.cars[idx]` | `{id, i, kind, def, pos, q, v, vel, flags, hull, energy, d}` of every vehicle, fresh each frame; `FLAG` names the bits |
| `R.vehicles.byId(id)`, `.st(id)` | the same by id; its JSON from `region_state().vehicles` |
| `R.vehicles.riding` | `{i, seat, car, kind}` or null |
| `R.vehicles.near(sys, r)` | vehicles around a point, the nearest first |
| `R.vehicles.toSys(id, [x, y, z])` | a point of the vehicle in the system frame |
| `R.vehicles.cellPos(id, cell)`, `.partPoint(id, part)` | a cargo cell's centre; a part's `{pos, normal, local}` for the tester and the wrench |
| `R.vehicles.door(id, 'hood', 0…1)` | open or shut a door, the bonnet, a truck's side, the ramp |
| `R.vehicles.autoTo(target, {speed, stop, via, safe})`, `.auto`, `.autoStop()` | the bots' driver: `{node}`, `{place, spot}` or `{x, z}`; `auto.done`, `auto.left` |
| `R.vehicles.enter(id, seat)`, `.leave()`, `.changeSeat()`, `.drop()` | what the keys do; `drop()` is the debugger's: out at any speed |
| `R.roads.nearest(x, z)`, `.here` | `{i, road, s, d, side, edge}`: the nearest road, under the eyes |
| `R.roads.pointAt(i, s)` | `{x, z, yaw}` on a road's middle |
| `R.dust.emit({p, v, n, spread, size, life, kind, jitter})` | `kind`: `dust`, `smoke`, `steam`, `water`, `spark`, `ember`; `p`, `v` in the system frame; it flies in an arc at 1.62 m/s² |

## Keys

| On foot | |
| --- | --- |
| E | act: take, put, press, sit, lie, board; hold E: work, fill, drag |
| F | use what is in the hand (drink, eat, drill, tester); fold or unfold a weapon in the hand; open or shut a hand box or the micro-bench under the dot |
| G | put away: hand → pack; with nothing in the hand: take off the last thing |
| X | put down where the outline shows (the wheel turns it); hold X: throw |
| Q | the last thing put away, back into the hand |
| I | the pack, opened in front of you |
| 1, 2 | the multitool from wherever it is on the person, again puts it back; the long weapon used last, again the other mount, again free hands; 3–6 the belt |
| Left, right button, R | a weapon: fire (hold: a burst, or the rifle's charge), aim, a new cell. A canister or a grenade: hold and let go is the throw, the right button lets the lever go in the hand, G puts it away |
| C | crouch; Z lie prone is not used |
| H (hold) | hands up: surrender |
| L | the helmet's lamp |
| Tab, M | the wristband; its map. While it is up the mouse moves its cursor, the left button or E presses, the right one goes back, 1–8 open its pages, the wheel scrolls or zooms, R leads to what the page is about, F on the map shows where you are; the legs keep walking, slowly |

| Riding | |
| --- | --- |
| W S A D | throttle, brake and reverse, steer; Space the hand brake; Shift boost |
| Mouse | look; in the turret aim, left button fires |
| L lights, H horn, R engine | Y leave; V changes the seat |

## The wristband

`src/wrist/`: `index.mjs` the device (keys, cursor, frame, footer), `model.mjs`
the band, the arm and the curved glass, `state.mjs` one plain model of the
core's answers for every page, `apps/*` the eight pages, `map/*` relief, plans,
routes, `holo.mjs` figures of light over the glass, `ui/panel.mjs` the shared
canvas kit. It only reads the core and sends acts with `wrist: true`.

From afar the map of the district is a model: `map/volume.mjs` draws the ground
and the buildings under the panel's canvas with the flat map's own camera, the
canvas keeps roads, marks and names. The left button held turns it, the right
one held slides it, close to a place it lies down into the plan. The map of the
system is a scheme seen at an angle (`map/system.mjs`): the bodies stand on one
plane of circles, what is off the plane stands on a stem, real distances are in
the list and on the cards.

A place without roads (the city, both stations) has a district of its own, made
from the place's data and nothing else (ADR 0087): `map/walk.mjs` finds the ground
one can walk and the way over it, by lifts and by the line; `map/town.mjs` cuts the
place into parts by its floors, gives the points, the rooms' names, the trains and
the blocks of the model, each as high as it hides no ground one walks from the eye
over the glass; `map/town-view.mjs` draws and lists them; the model is in
`map/volume.mjs`. No name and no number of a place stands there except the short
words `WORDS` and `ROOMS` in `town.mjs`. The tabs beside the scales open any
district from anywhere. A target in another place leads to the ship first, and
its drive takes the destination.

A part of the page that puts something of its own into such a place names it for
the map: `mapPoints: () => [{id, place, kind, name, pos: [x, y, z], where?}]` on the part
(as `jumps`), `pos` where one stands to use it. Kinds: `shop`, `stall`, `eat`, `sleep`,
`fun`, `view`, `arms`, `bench`, `rent`, `repair`, `contracts` and the others of `POINT` in
`map/surface.mjs`. Terminals, pads, rooms, the home, the lift, the line and the
vending machines are found without it.

| For other parts (`devices.wrist`) | |
| --- | --- |
| `route` | `{base, to, pts, len, eta, danger, off, legs, via}` or null. `base` `'district'`: `pts` are `[x, z]` along the roads, `legs` null. `base` a place: `pts` are `[x, z, y]` of its frame, `legs` `[{kind: 'walk' \| 'lift' \| 'ride', i0, i1, len, s, …}]`, a lift's with `car: [i, j]`, the points where the car stands on its two floors. `via: 'ship'`: the target is elsewhere, the way ends at the ship |
| `guide()` | for a dashboard: `{name, dist, turn: {dir, in, angle}, at: [x, z], eta, road}` or null |
| `map.setTarget(t)`, `map.clearTarget()` | lead to `model.resolve({place, spot} \| {place, terminal} \| {node} \| {car} \| {x, z}, label)` |
| `setPage(PAGE.map, {target})`, `X.go('tasks', {id})` | open a page on something |
| `map.mini(ui, box, {at, k, mark, me})` | a small live map on any panel |
| `map.openBase(id)` | the district of a place: `'district'` (the moon), `'city'`, `'station'`, `'belt_station'` |
| `X.rest()` | what is left of the route: `{len, s, leg, near, stay, next}`; `stay`: seconds till the train one waits for |
| `peek(true)` | the band blinks at the edge of the view |

`tools/wrist-check.mjs` presses through it as a player does and measures every
text of every page: at least 22 px, contrast 4.5, nothing outside its field.
With `--node` it runs without a browser: the presses and the drawing only.
`tools/route-map.mjs` goes by the line of the map alone: from the flat down the lift
to a terminal, by train to the far stop, to the ship for a target on the moon.

## Panels: a page is a list, only what changed is painted

Every screen of a device is a canvas of `createPanel()` (`ui/panel.mjs`). A page
draws itself whole each time; the panel compares its calls with the last ones,
paints the boxes that differ and sends only them to the card (ADR 0083).

| Rule | Why |
| --- | --- |
| `panel.onto(mesh, texture)` once, no `texture.needsUpdate` | the mesh sends the painted boxes just before it is drawn |
| a shape kept between draws is `new Shape()` (`ui/sheet.mjs`), from an SVG string with its box told | it knows its box and number; a `Path2D` counts as new every time |
| a canvas drawn on a page raises its own `canvas.version` when it changes | without a version it is painted again every time |
| `panel.draw(build, {lazy: true})`, then `panel.paint(ms)` while `panel.waits` | a large change is spread over frames |
| a canvas of your own that becomes a texture: `getContext('2d', {willReadFrequently: true})` | it stays with the processor and does not go to the card and back |

A new kind of terminal is compared by `tools/wrist-check.mjs` by itself: painted
by parts and painted whole it must look the same.

## Light: what a material of yours must know

The scene is drawn in light, and the last pass brings it to the screen (ADR 0070).

| What you draw | How |
| --- | --- |
| a surface | an ordinary material, colours as light; nothing to do |
| a screen, a sign, a mark painted in the colours of the screen | `toneMapped: false`; an own shader ends with `#include <tonemapping_fragment>`. The page turns it into the light that comes back as the same colour |
| a glow that is added (`AdditiveBlending`) | the same, and the material passes `markAdditive` (every tree that goes through `prepare` or `view.warm` does) |
| a soft glow with ordinary blending | plain light: leave `toneMapped` on |
| a thing, a hand, a person in a room whose light can go out | `dimAll(sh)` for a standard material, `withDark(sh)` and `roomLight(-vViewPosition)` where the light is baked (`region/daily/dark.mjs`); `solidMaterial()` of `things.mjs` has it |
| a dark see-through plate | blending is in light now, so `opacity` is `1 - (1 - a) ** 2.2` for the look of `a`; a bright faint plate needs a tenth of it |
| an own shader without `colorspace_fragment` | its colours were those of the screen: `pow(c, vec3(2.2))` first |
| a picture drawn into a target of your own | `target.isXRRenderTarget = true; target.texture.internalFormat = 'RGBA8'` keeps its colours as they are |
| an own depth (`gl_FragDepth`, a shift of `gl_Position.z`) | the depth is reversed: near is 1, far is 0, `?depth=log` is the old one; see `wrist/holo.mjs` and `cockpit/marks.mjs`. Never `depthFunc: AlwaysDepth`: three.js turns it into «never» there |
| a varying that fades to 0 or 1 at an edge | `pow(max(v, 0.0), n)`: at the rim it runs a hair past the end, `pow` of a number below 0 is not a number, and in this frame a black dotted line stays there |

What is nearer than 12 cm to the eye is read, not looked at: no bloom, no mirror
and no dark corners there (`game/air.mjs`).

## Stories

`data/mvp-stories.json` names the steps and the keys that complete them. The
parts report the keys with `story_done`:

| Story | Keys and who reports them |
| --- | --- |
| `water` | `tap_dry`, `tap_runs` person · `take:water` story · `pump_found`, `pump_fixed`, `pump_runs` shift · `water_loaded`, `water_home` net |
| `forge` | `take:forge` story · `chunks_ready`, `own_melt` labour · `own_made`, `own_tested` forge |
| `convoy` | `take:convoy` story · `convoy_ambush`, `convoy_clear`, `convoy_fixed`, `convoy_done` squads |
| `prison` | `law_wanted`, `law_arrest` law · `law_cell`, `law_free`, `law_grate`, `law_out`, `law_away`, `law_clean` prison |
| `shift` | `take:shift` story · `shift_start`, `shift_done`, `shift_paid` shift |

A story is taken at a `jobs` terminal or on the wristband
(`story_take {story, wrist?}`). What was done early counts.

The steps of `prison` are a line, a prison is not: while the player is held or
hunted, the words and the mark of the current step come from `prison.next`, by
the room, the grate, the lock and the card. A capture takes the story back to
the step `choice`, a new term to `cell`.

## Checks

`node scripts/check-docs.mjs`, `cargo fmt`, `clippy`, `cargo test`, the bots of
`apps/mvp/tools/route-*.mjs` (each story has its own: `story-water.mjs`,
`story-forge.mjs`, `story-convoy.mjs`, `story-prison.mjs`, `story-shift.mjs`; the
containers have `route-cargo.mjs`, by parts: `--only=yard,cold`; the weapons
`route-arms.mjs`; the shops `route-shops.mjs`; folding and the micro-bench
`route-gunkit.mjs`; the stores `route-stores.mjs`; what one touches `route-touch.mjs`; the ship beside walls, from
every pad, `route-near.mjs`; living in it `route-aboard.mjs`), `jumps.mjs` (every
debugger entry). `check-seen.mjs BUILD_DIR` finds what one is told to use and cannot see.
`gen-furniture.mjs BUILD_DIR` finds where one can sit and lie in the places of the showcase
and where its vending machines stand, and proves each on the built page (`--check`: are
`seats.json` and `mvp-machines.json` still true); `route-seats.mjs` sits down on every
seat, buys a can at every machine and rides the train on a seat.
`check-nodes.mjs` hangs every broken unit on every vehicle and looks at its handles from
the eyes: none may be under the paint. Nor may the body cut through a machine where one sees it, nor a
shut one stand out before the body by more than 6 cm (ADR 0102). `check-bodies.mjs BUILD_DIR` finds what one walks through; run it
after a change of a place's look (`--write`, then `gen-region.mjs`, a build of the
core, and it again). `route-caught.mjs`: a capture or a death at every step of the
escape and the true next step after it (`story-prison.mjs --way=again`: the second
way out, to a clean register). `route-amends.mjs`: a fine and a bad name are worked
off. `route-locks.mjs`: through every chamber both ways, the panel, the lever, the
curtains of air; `gen-locks.mjs --check` and `check-air.mjs`: is every room of the moon shut.
`same-picture.mjs`: a place drawn whole and by what the openings show, compared.
