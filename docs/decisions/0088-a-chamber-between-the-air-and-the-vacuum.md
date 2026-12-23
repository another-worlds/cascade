# 0088. A chamber stands between the air and the vacuum, and it works by itself (Шлюз: между воздухом и вакуумом стоит камера, и она работает сама)

Date: 2026-12-24. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gp3-locks`), Alex has not looked at it.

The core is `crates/cascade-core/src/mvp/region/locks.rs`, the numbers are in
`data/mvp-locks.json`, written by `apps/mvp/tools/gen-locks.mjs`. The page is
`apps/mvp/src/region/locks.mjs` with `locks/look.mjs` and `locks/sounds.mjs`.
`apps/mvp/tools/check-air.mjs` proves that no room of the moon is open to the vacuum.

## Context

Alex, after playing: «Нет камер цикла воздуха особенно заметно на луне.» The places of
the moon's district had the chamber as a room with two doors, but nothing happened with
the air: the doors opened one after the other. The moon town, the hangars of the ports
and the outpost stood open to the field.

What an airlock is, in reality and in the reference:

- Two doors «which do not open simultaneously»; the pressure of the chamber is made equal
  to that beyond the next door before it opens
  ([Airlock](https://en.wikipedia.org/wiki/Airlock)).
- On the station that flies now only the small crew lock goes to vacuum, a larger
  equipment lock stays behind it
  ([Quest](https://en.wikipedia.org/wiki/Quest_Joint_Airlock),
  [the design review of the lock](https://ntrs.nasa.gov/citations/20060023368)).
- The gas is pumped back, not thrown away: the lock planned for the station Freedom had to
  be empty within 10 minutes with 90 % of its gas recovered, had a nominal and an
  emergency rate, remote control and a manual override
  ([SAE 921378](https://saemobilus.sae.org/content/921378)); on today's station the
  recovery takes about 45 minutes of a man's time
  ([SAE 2008-01-2030](https://saemobilus.sae.org/content/2008-01-2030)).
- Every side of a hatch has a gauge of the pressure and a way to level it by hand that a
  person in a suit can use
  ([NASA, vehicle hatches](https://www.nasa.gov/wp-content/uploads/2023/12/ochmo-tb-028-vehicle-hatches.pdf),
  read in a search extract only).
- Star Citizen: a hangar or a ramp is closed by an airshield, «energy barriers that trap
  air while allowing other objects to pass through»
  ([Airshield](https://starcitizen.tools/Airshield)); an outpost has its own oxygen, the
  suit's tank drains outside and fills inside, doors and airlocks belong to the same system
  ([Alpha 3.0](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.0.0)); a ship's lock
  first shuts the doors to the rooms and then starts to pump
  ([Starfarer, EVA airlock](https://trevelyan.artstation.com/projects/8ZXGR), extract); a
  screen shows every room with its doors and its air, and «being able to move through a
  doorway is not proof that the space beyond it is safe»
  ([life support](https://theimpound.com/blogs/guides/star-citizen-life-support-ship-atmosphere-venting-and-fire-safety)).

Real minutes would kill the everyday walk; the doors of before had no chamber at all.

## Decision

1. **The pressure is a number of the core.** A chamber has the air in it (0…1), the side it
   is level with and two leaves. A leaf moves off its stop only while the other one is shut
   and the pressure is as behind it. Breathing asks the same number: under a half one
   breathes from the suit.
2. **It works by itself.** Who comes to a door calls the chamber to that side, early enough
   that a runner finds it open; who steps in and leaves the doorway is taken to the other
   side. The panel by each door and inside does the same at once or turns it round. One has
   never to press anything.
3. **4 to 6 seconds, by the volume.** 3.6 s and 0.045 s a cubic metre. Thin air goes slowly:
   the pressure falls quickly at first and creeps at the end, so the hiss dies as it should.
4. **It waits for the one behind, not for a pursuer.** Up to three seconds for somebody who
   comes on, longer for a prisoner whom a guard leads. A guard of «Тишина» on the run has a
   key and is through in 2.2 s; before that a shut leaf holds him as it holds the player.
   On his round he calls it only when he stands before it. No leaf shuts on a body: whoever
   the chamber waits for is called in on the visor.
5. **The lever costs the air.** Held for a moment, it opens the shut door at once. What air
   there is goes through it with a blow that carries a body along; the next filling takes up
   to 1.8 times as long, because the bottles lack that gas. The lever takes no money and
   breaks nothing: whoever flees must be able to pull it without a second thought.
6. **One sees it from afar and hears it with the air.** A bar of light over both faces of
   each door: green, go in; amber that blinks, it pumps; red, no way. The strips under the
   ceiling are white with air and blue without. The hiss, the seals and the two notes at the
   end are carried by the pressure at the ears; in the vacuum the pump comes through the
   boots and one hears one's own breath. The visor speaks only to who must wait or holds the
   chamber up.
7. **Where a vehicle or a load must pass, a curtain of air.** A thin lit field in the gates
   of the ports' hangars and in the ways that the main station has open to the berths, in
   the torn door of the outpost, before the two single doors of the prison on the runaway's
   way, and in the ship's own doors while they stand open to the vacuum. It holds the air,
   gives way to bodies and hums.
8. **A room without air is told by a script, not by the eyes.** `check-air.mjs` floods every
   place from outside through its walls; leaves and curtains stop the flood, whatever it
   still reaches is a hole. It must end with none.

## Options turned down

- **A button to press at every door**, as many games have it: true to life and a nuisance
  for who carries a crate in both hands.
- **A chamber for vehicles.** A truck would wait for a hall of 5 000 m³ to be pumped. The
  airshield is Star Citizen's own answer.
- **Real seconds.** Minutes; see above.
- **Chambers at the prison's hut and haulage door.** The escape runs through both with a
  guard behind; a curtain keeps its timing and closes the hole.

## Consequences

- A new building with a chamber (`porch()` of `tools/region/kit.mjs`) gets its pumps, its
  panels and its lamps from `gen-locks.mjs`; one with a single door to the vacuum is named by
  `check-air.mjs`.
- `d.hold` of a chamber's leaves belongs to this part alone; the prison's own orders for
  doors are overruled there.
- For the core the main station and the belt works still have air everywhere, on their open
  berths too (`air_at`, person.rs); their curtains are seen and heard, the breath does not
  change there until these places have zones of air in their data.
- The city has air outside, its doors need nothing. Garage and relay are not pressurised.
  The hostel hangs in the town's shaft, which has air. The old lock in the drift of
  «Тишина» stays a riddle.
- The seconds, the reach of the call, the lever's price and the places of the curtains are
  the agent's choice (решено агентом, Лёша не смотрел).
