# Decisions (ADR)

Status: index, kept by hand; CI checks that every ADR file is listed here.
Format: Michael Nygard's ADR; a superseded ADR is not edited or deleted, it
points to the newer one ([ADR 0019](0019-docs-architecture.md)).

To take a number: the next free one after your rebase on `main`, and a look at
the open pull requests. Numbers 0024 to 0026 were taken by Codex pull requests
#10 and #14, closed unmerged on 2026-12-15; they stay unused.

**In force** binds every agent. **History** explains how the project got here:
do not build from it and do not cite it as a rule.

## In force (Действуют)

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-the-world-lives-in-its-own-core.md) | The world lives in its own core; engines only draw | accepted, 2026-12-08 |
| [0002](0002-rust-for-the-core.md) | Rust for the core | accepted, 2026-12-08 |
| [0003](0003-whole-numbers-and-64-bit-positions.md) | Conserved quantities are whole numbers; positions are 64-bit floats | accepted, 2026-12-08 |
| [0004](0004-facts-seeds-and-saved-detail.md) | Facts, seeds and saved detail | accepted, 2026-12-08 |
| [0005](0005-the-passport-is-the-contract.md) | The passport is the contract between the tracks | accepted, 2026-12-08 |
| [0006](0006-godot-for-the-3d-scene.md) | Godot 4 for the 3D tutorial scene | accepted, 2026-12-09; the greybox moved to the browser (0010) |
| [0007](0007-ratings-by-formula.md) | Ratings by formula, and the price of water | accepted, 2026-12-09 |
| [0008](0008-time-haulage-and-a-market-with-inertia.md) | Time, haulage, and a market with inertia | accepted, 2026-12-10 |
| [0009](0009-scale-and-tests-from-day-one.md) | Scale and tests from day one; grey 3D as the main window | accepted, 2026-12-11 |
| [0010](0010-the-greybox-runs-in-the-browser.md) | The greybox runs in the browser | accepted, 2026-12-11 |
| [0011](0011-one-cost-map-for-balance.md) | One cost map for outer and inner paths, as a balance tool | accepted as a plan, 2026-12-11 |
| [0012](0012-the-greybox-city-is-procedural-and-cheap.md) | The greybox city is procedural and cheap | accepted, 2026-12-11 |
| [0014](0014-keep-the-greybox-frame-light.md) | Keep the greybox frame light | accepted, 2026-12-12; in `main` the same day |
| [0015](0015-hide-what-is-behind-the-room-walls.md) | Hide what is behind the walls of the room you are in | accepted, 2026-12-12; in `main` the same day |
| [0016](0016-several-agents-in-one-repository.md) | Several agents in one repository | accepted, 2026-12-12 |
| [0019](0019-docs-architecture.md) | One map of the documents, nine fixed sections | accepted, 2026-12-14 |
| [0020](0020-game-rules-in-the-repository.md) | The game rules live in the repository, apart from their examples | accepted, 2026-12-14; DEPTH is a draft |
| [0028](0028-roll-back-the-codex-chain.md) | Roll back the Codex chain and keep what is worth keeping | accepted, 2026-12-15 |
| [0029](0029-the-route-bot.md) | The route bot checks the rules on every step | accepted, 2026-12-15 |
| [0030](0030-the-day-lives-in-the-core.md) | The world of the day lives in the core: things, money, the body | accepted, 2026-12-15 |
| [0034](0034-interface-on-devices.md) | The interface lives on devices: visor, wrist, MFDs | accepted, 2026-12-15 |
| [0036](0036-sound-in-layers.md) | Sound in layers, made in the browser | accepted, 2026-12-15 |
| [0037](0037-a-light-test-mode.md) | A light test mode: a draw distance and nothing outside the view | accepted, 2026-12-15 |
| [0038](0038-a-debug-teleport.md) | A debug teleport for development | accepted, 2026-12-15; development only |
| [0039](0039-the-map-at-every-scale.md) | The map at every scale, from the room to the star system | accepted, 2026-12-15 |
| [0040](0040-the-interaction-mode-on-f.md) | The interaction mode on F, and a pointer lock that is not given up | accepted, 2026-12-15 |
| [0047](0047-flying-without-a-check-when-all-is-well.md) | «Стриж» flies without a check when all is well | accepted, 2026-12-16 |
| [0048](0048-a-living-library-of-practices.md) | A living library of practices in research/ | accepted, 2026-12-16 |
| [0049](0049-wear-is-the-history-of-events.md) | Wear is the history of events, never time | accepted, 2026-12-16 |
| [0050](0050-install-profiles-per-bay.md) | Install profiles per bay: hub, port, frontier | accepted, 2026-12-16 |
| [0051](0051-every-document-in-the-repository.md) | Every Cascade document lives in the repository, in full | accepted, 2026-12-20 |
| [0052](0052-the-planet-in-colour-at-star-citizen-scale.md) | The planet, moon, belt and station in colour, at Star Citizen's scale | accepted, 2026-12-20, on Alex's word |
| [0055](0055-closed-documents-live-in-git.md) | Closed documents live in git history; DEPTH and PLAY are closed | accepted, 2026-12-22 |

## In the gameplay and showcase branches, not in `main` yet (В рабочих ветках)

These bind the work inside the branch they were written in; they come into
«In force» when the code gets into `main`. The gameplay branch took 0080 to
0084 at once, so that the showcase branch, which grows beside it, may go on
from 0072; what is left between them stays free for the next ones.

| # | Decision | Status |
| --- | --- | --- |
| [0054](0054-the-mvp-duet-build.md) | The MVP Duet build: a fresh app `apps/mvp` and a fresh core module | proposed, 2026-12-21 |
| [0056](0056-models-by-script-and-the-sun-shadows.md) | Models written by a Blender script, sun shadows and a generated ground for the showcase | proposed, 2026-12-22 |
| [0057](0057-a-fixed-set-of-lights-and-the-warm-up.md) | A fixed set of lights and a warm-up before the first frame | proposed, 2026-12-22 |
| [0058](0058-dense-rooms-baked-in-blender.md) | Dense rooms inside a machine, their light baked in Blender | proposed, 2026-12-23 |
| [0059](0059-the-district-is-data.md) | The district is data, with one core module for each part | proposed, 2026-12-23 |
| [0060](0060-the-supply-network.md) | The supply network: whole crates, a price that follows the stock, real trucks | proposed, 2026-12-23 |
| [0061](0061-roads-are-part-of-the-ground.md) | Roads and yards are part of the moon's ground, not meshes laid over it | proposed, 2026-12-23 |
| [0062](0062-ground-vehicles.md) | Ground vehicles: a body on springs that its wheels pull to the ground | proposed, 2026-12-23 |
| [0063](0063-law-prison-and-the-way-out.md) | Law and prison: a deed counts when somebody saw it, and nobody is teleported | proposed, 2026-12-23 |
| [0064](0064-stories-are-data.md) | Stories are data that lead through the systems | proposed, 2026-12-23 |
| [0065](0065-bots-play-the-page-in-node.md) | Bots play the page in Node, without a browser | proposed, 2026-12-23 |
| [0066](0066-the-big-bench-and-one-engine-of-repair.md) | The big bench and one engine of repair: a thing is its parts, a fault is a pair of readings | proposed, 2026-12-23 |
| [0067](0067-the-wristband-is-one-device.md) | The wristband: one device of eight pages, one map from the system to the room | proposed, 2026-12-23 |
| [0068](0068-work-by-hand-in-grams.md) | Work by hand: every gram comes from a face or a stock, and the gauge is on the machine | proposed, 2026-12-23 |
| [0069](0069-containers-with-character.md) | Containers with character: one size, seven ways to handle it | proposed, 2026-12-23 |
| [0070](0070-the-air-and-the-picture.md) | The air has light in it, and the picture is made last | proposed, 2026-12-23 |
| [0071](0071-the-train-is-the-clock.md) | The train is a function of the clock, and a car is a frame like the ship | proposed, 2026-12-23 |
| [0072](0072-the-ring-is-a-closed-world.md) | The ring of the station is a closed world of its own, entered by the train | proposed, 2026-12-23 |
| [0080](0080-the-ship-keeps-off-walls-and-one-lives-in-it.md) | The ship keeps off walls by itself, a ship at rest never wears, and one lives in it | proposed, 2026-12-23 |
| [0081](0081-rooms-that-no-opening-shows.md) | Rooms that no opening shows are not drawn | proposed, 2026-12-23 |
| [0082](0082-weapons-of-the-hands.md) | Weapons of the hands: a class is what the hands do, a shop is a real rack, a price forgets | proposed, 2026-12-23 |
| [0083](0083-the-start-at-once-and-panels-that-paint-what-changed.md) | The start screen is there at once, and a panel paints only what changed | proposed, 2026-12-23 |
| [0084](0084-everyday-things-and-a-found-edge.md) | Everyday things live in the core, and an edge to lean on is found, not placed | proposed, 2026-12-23 |
| [0085](0085-drivers-have-manners.md) | Drivers have manners, and a truck of others is a guest at the docks | proposed, 2026-12-23 |
| [0086](0086-an-estimate-between-the-ports.md) | Between the ports the trade is an estimate, and every number of it leaves a trace that a player meets | proposed, 2026-12-23 |
| [0087](0087-a-city-is-read-from-its-own-data.md) | The map of a city and of a station is made from the place itself, and any district opens from anywhere | proposed, 2026-12-24 |
| [0088](0088-a-chamber-between-the-air-and-the-vacuum.md) | A chamber stands between the air and the vacuum, and it works by itself; curtains of air in the gates | proposed, 2026-12-24 |
| [0089](0089-a-store-of-ones-own-at-every-large-place.md) | A store of one's own at every large place: a hatch, a belt to the vault, and a post that really travels | proposed, 2026-12-24 |
| [0090](0090-nothing-is-part-of-the-player.md) | Nothing is part of the player: the carbine and the multitool are things, and a length decides where a thing goes | built, the scheme agreed with Alex, 2026-12-24 |
| [0091](0091-a-long-weapon-is-its-joints-and-its-units.md) | A long weapon is its joints and its units: what folds is folded by hand, the rest goes together on a case that is a bench | built, Alex has not looked, 2026-12-24 |
| [0092](0092-a-shop-is-a-room-with-things.md) | A shop is a room with real things on its shelves, and the shelves are the port's store | proposed, 2026-12-24 |
| [0093](0093-every-unit-opens-in-its-own-way.md) | Every kind of broken unit opens in its own way: data in the core, a shape on the page, a motion of the hand | proposed, 2026-12-24; its points 3 and 4 are replaced by 0097 for the machines moved over |
| [0094](0094-a-place-sees-with-things.md) | A place sees with things: rules about weapons, cameras, frames, and what each of them misses | proposed, 2026-12-24 |
| [0095](0095-nobody-is-immortal.md) | Nobody is immortal: everyone in a place has health, belongings and somebody who comes after them | built, the numbers not seen by Alex, 2026-12-24 |
| [0096](0096-the-mine-lies-in-a-crater.md) | The mining outpost lies on the floor of a small crater: a place may have a wall of ground round it | built, not seen by Alex, 2026-12-24 |
| [0097](0097-the-machine-says-and-the-hands-mend.md) | The machine says what is wrong, the program on a carried laptop advises, the hands mend; replaces 0093 in three points, for the cooling of the rover first; the hands in the cab, the jack, the free mouse, one judge for the key E | built for one machine; Alex played the first build, his corrections are in and not played yet, 2026-12-24 |
| [0102](0102-a-machine-lies-in-a-bay-of-the-body.md) | A machine lies in a bay of the body and wears the vehicle's own paint; the check sees where a body cuts through it and where it stands out | built; Alex agreed to the two moves and has not played it yet, 2026-12-24 |
| [0103](0103-a-person-teaches-by-questions.md) | A person in the world teaches to mend, by questions about what the hands have done; she never names the dead unit; the card and the sticker in the lid of the case | built for the quest «Помощник на день»; the lines and the pay are the agent's, Alex has not played it, 2026-12-24 |
| [0106](0106-a-repairman-on-call-and-a-shelf-that-empties.md) | A repairman on call drives by the road, tells the price before, mends by the same motions; the garage's shelf is counted by pieces and is filled out of the store | built; Alex said «Запускай ремонтника», the numbers are the agent's, he has not played it, 2026-12-25 |
| [0107](0107-trucks-break-down-and-the-player-mends-them.md) | The trucks of the network break down by events on the road; whoever mends one is paid, and without the player the garage or the driver does it; the receiver's price feels the delay | built; Alex said «С грузовиков», the numbers are the agent's, he has not played it, 2026-12-25 |
| [0108](0108-what-a-machine-gives-its-vehicle.md) | A machine without its current or with a unit out gives nothing, a broken one a part: one rule for the player and for every driver of the world | built after Alex's play; the numbers are the agent's, 2026-12-25 |
| [0109](0109-a-driver-put-out-of-his-cab.md) | E held at the door puts a driver out: an assault, or a threat with a weapon; he is a witness, the vehicle stays with its load | built; Alex asked for it, how strict is the agent's, he has not played it, 2026-12-25 |
| [0110](0110-nobody-drives-through-anybody.md) | No step into another body; whoever waits goes round, backs up, or shoves what was left there; one waits before a crossing | built after Alex's play; adds to 0085, 2026-12-25 |
| [0111](0111-the-world-has-hands.md) | Shifts, crews, the garrison and the raiders act without the player, each from a cause and out of a real store; the port and the settlement are one store; a chronicle writes every change with its cause | built after a day of the world without a player; Alex has not looked, 2026-12-25 |
| [0112](0112-names-on-the-air-and-a-map-in-the-cab.md) | The driver's own screen has a map with the way ahead up; on it are only those who say their names on the air: a transponder tells who, never where to; the raiders keep silent; a hill hides a name | built by Claude on 2026-12-26, Alex has not looked |
| [0113](0113-a-day-is-two-hours.md) | The clock, the light and the shifts go twelve times quicker, trips and hands do not; the sun goes round the horizon of the district; the mine changes hands oftener than in the model, for the demo | built by Claude on 2026-12-26, Alex has not looked |
| [0114](0114-one-thing-goes-round-the-workshop.md) | The hall of «Север» by groups of one work; a hub goes round on a chain and looks as each machine left it; the press is silent, the stand finds the mistake; the untouched hooks come out of the seed | built by Claude on 2026-12-26, Alex has not looked |
| [0115](0115-a-box-of-spares-in-the-bed.md) | A box of spares in the bed of the rover: eighteen nests, put in at a workshop, it feeds the diagnostic case | built by Claude on 2026-12-26, Alex has not looked |
| [0116](0116-the-bots-share-a-page.md) | The bots of a push share a page whose world is put back to its first second between them; patience is counted by the processor; every unit of every machine is pulled out, and today's gaps stand in lists that may only grow shorter | built, 2026-12-25 |
| [0117](0117-what-was-on-the-body-stays-where-it-fell.md) | A death leaves everything that was carried where the player fell; the suit, the band and the account stay; the band leads back | built by Claude on 2026-12-26, Alex has not looked |

## History (История)

The scene «Первый день» with «Стриж» and Hangar Т-3. Alex is tearing it down
(20–21 December); these ADRs explain its code while the code is still here.
What outlives the scene is in force above: the interface on devices (0034),
flying without a check (0047), wear as the history of events (0049), install
profiles (0050).

| # | Decision | Status |
| --- | --- | --- |
| [0013](0013-the-first-day-route.md) | The route of the first day: our tower, the metro, the spaceport | accepted, 2026-12-12 |
| [0031](0031-the-flight-to-the-station.md) | The flight to station ST-400 in the one world | accepted, 2026-12-15 |
| [0032](0032-the-players-ship.md) | The player's ship: «Стриж» СТ-20, of the Drake Cutter's class | accepted, 2026-12-15 |
| [0033](0033-hangar-t3-in-the-world.md) | Hangar T-3 in the world of «Первый день» | accepted, 2026-12-15 |
| [0035](0035-the-city-in-tiers.md) | The city in tiers, with level numbers and a giant overhead | accepted, 2026-12-15 |
| [0041](0041-one-core-for-the-day-and-the-hall.md) | One core for the day and Hangar Т-3 | accepted, 2026-12-16 |
| [0042](0042-the-day-flies-strizh-from-hangar-t3.md) | The day flies «Стриж» from Hangar Т-3 | accepted, 2026-12-16 |
| [0043](0043-the-module-swap-by-hand.md) | The module swap of «Стриж» by hand: rollers, latch, fixator, connector | accepted, 2026-12-16 |
| [0044](0044-the-preflight-check-on-the-ship-screen.md) | The preflight check on the screen of «Стриж», with the bay camera | accepted, 2026-12-16 |
| [0045](0045-the-port-dispatcher-on-the-radio.md) | The port dispatcher on the radio: the departure window | accepted, 2026-12-16 |
| [0046](0046-the-mechanic-of-hangar-t3.md) | The mechanic of Hangar Т-3: a second body in the hall, for 450 кр | accepted, 2026-12-16 |

Rolled back or replaced. The Codex chain (0017, 0018, 0021 to 0023) was rolled
back by [ADR 0028](0028-roll-back-the-codex-chain.md).

| # | Decision | Status |
| --- | --- | --- |
| [0017](0017-workshop-inventory.md) | A fixed inventory with replayable transfers | superseded by 0028 |
| [0018](0018-linked-hangar-pages.md) | One workshop journal across three independent greyboxes | replaced by 0021, then superseded by 0028 |
| [0021](0021-day-one-seamless-route.md) | Workshop, launch and station in Day One | superseded by 0028 |
| [0022](0022-combat-on-the-day-one-route.md) | Combat and recovery on the Day One route | superseded by 0028 |
| [0023](0023-playability-evidence.md) | Playability evidence from design to review | superseded by 0028 |
| [0027](0027-hangar-t3-service-hall.md) | Hangar T-3: a ship serviced by hand in a real hall | replaced by 0032 and 0033 |
