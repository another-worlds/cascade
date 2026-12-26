# 0084. Everyday things live in the core, and an edge to lean on is found, not placed (Осязаемость: быт живёт в ядре, а край, на который можно опереться, игра находит сама)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gp2-touch`), Alex has not read it. The number 0071 is the
showcase's train.

The core is `crates/cascade-core/src/mvp/region/daily.rs` (what stands in the rooms)
and `region/toss.rs` (what falls and rolls), the numbers and the texts are in
`data/mvp-daily.json`. The page is `apps/mvp/src/region/daily.mjs` with `daily/*`,
`lean.mjs`, `folk.mjs`, `rest.mjs` and `hands/pack.mjs`. The generator hangs the
things on the walls: `apps/mvp/tools/region/daily.mjs`, `bodies.mjs`.

## Context

Alex asked for touch: «взаимодействие с окружением; садиться, ложиться, брать вещи.
Все физическое». One could sit, lie, take, throw and drink. One could not lean on
anything, and most of what stood in the rooms was a picture. Games known for touch
teach two opposite things. Half-Life: Alyx gives nearly every object its own sound and
hides the arms' small lies. Red Dead Redemption 2 shows every movement, and its players
ask for a way to make looting faster.

## Decision

1. **Everything everyday is optional and quick.** One press, less than a second and a
   half for the hand, and no work waits for it. What it gives is small and real: tea
   warms, a hot ration heals more than a cold one, clean hands and a shower calm the
   thirst, a watered plant is a good word with the community.
2. **What a hand changes is a fact of the core.** The light that is off, the door that
   stands open, the ration on the plate, the station of a radio: `region_state().daily`.
   Another player would see the same. The page sends `use_… {place, spot}` with the
   eyes, the core checks the reach of 2.6 m as for a thing.
3. **An everyday thing is tied to what the district has.** The sink and the kettle take
   water from the place's tank and stay dry when it is dry. A drawer of somebody else
   is a theft. In a dark room a witness sees 12 m and not 35, until somebody calls the
   light back on. The radio tells the district's own news. A burning vehicle can be put
   out while it burns; the extinguisher fills again on its hook in 40 s, as in Star
   Citizen since 4.5 (seen in a search extract only).
4. **They find their walls themselves.** The generator walks a place as a player does,
   and puts a switch by a door, a sink on a free wall, an extinguisher beside the way
   out. A thing that nobody can come to stops the generator.
5. **An edge to lean on is found in what stops the body.** The top of a face 0.70 to
   1.26 m over the feet, free air over it, nobody's button under the dot. Under 0.96 m
   the palms lie on it, over it the forearms. So a new counter or a crate that a loader
   has just put down can be leaned on without a line of data. Only the places with a
   view are named (spots `lean`).
6. **Nobody is pestered.** The words come after 0.7 s of standing still with the eyes on
   the edge, a few times in all. Any step ends the pose.
7. **The pack never refuses at a seat or on a bed.** On the table if half a metre is
   free, else on the lap or beside, on a bed over the knees. A ration and a bottle on
   the table of the hostel had made it refuse.
8. **A knocked thing has its way worked out once, in the core.** The way is a list of
   points (a hop, a bounce, a roll, over the edge of the table), so everybody sees the
   same flight and nothing is simulated afterwards. What is round comes to rest on its
   side, an open cup is empty then. At most three things are knocked by one.
9. **Whatever one sees stops the body.** `tools/check-bodies.mjs` lays the drawn
   triangles of a place into a grid and names every body over half a metre that no
   collider covers. Its boxes go into `tools/region/bodies.json`, the generator makes
   hidden solids of them and proves again that every spot can be walked to. The people
   of the places stop the body too (`folk.mjs`). Leaves and cables give way.
   The other half of the same rule: **whatever one is told to use is seen and lies on
   something.** The data puts a thing on a wall or a shelf, the look puts the furniture
   round it, so `tools/check-seen.mjs` draws lines from the eyes at every free floor near
   the thing, through the drawn triangles.
10. **In a dark room only what burns gives light.** The light of the places is baked, so
   the surfaces, the people and the small things ask one function how much of it is left
   at their point (`daily/dark.mjs`), and the sun, which no wall stops for a small thing,
   goes with it.
11. **Outside the district a seat is found in the models and proved, not placed.** The
   furniture of the port, the stations, the ring's city, the moon town and the outpost
   is the showcase's and is only drawn. `tools/gen-furniture.mjs` reads the models' own lists
   (a bench, a row of seats, a round table, capsules), works out the single seats the
   way the models lay them, and keeps only what it can prove on the built page: a drawn
   top under the body, room for the body, free floor beside it, none of the people of
   the place there. So a new model gets its seats with one command. The train's benches
   are worked out the same way from the wagon's list, and one keeps the seat while the
   train goes, because a seat belongs to a frame and not to the world (WORLD-2).
12. **A vending machine outside the district is found the same way, and the core sells.**
   The tool writes the front of each of the 27 machines into `data/mvp-machines.json`,
   `region/machines.rs` checks the reach and the money, the page (`vending.mjs`) draws
   the tray, the words on the screen and the cans as they are sold. There is no menu: a
   shelf is a drink, the dot chooses it, the can falls into the tray and the hand takes
   it from there (BODY-2, BODY-3). The money goes to the wide world and the drink comes
   from it, because these machines stand in no node of the district's supply.

## Consequences

- A new everyday thing is a kind in the generator, a branch in `daily.rs`, a model and a
  line in the table `DOES` of `daily.mjs`.
- After a change of what a place looks like, run `check-bodies.mjs` again. A body that
  moves is named in its list `MAY` with the reason.
- After `gen-places.mjs` or a new model of the showcase run `gen-furniture.mjs`; `--check`
  says if its file is due.
- After the same change run `check-seen.mjs`. What the looks draw on a wall and a switch
  must not hide under is named in `RIBS` of `tools/region/daily.mjs`.
- Such a box can stand where only a thin thing is drawn (a handrail over a stair, the
  readout beside a range) and shut a way or a line of fire. The ways of the prison's
  guards are tested for it in the core; elsewhere the bots find it, because they walk
  and shoot.
- The physics of small things is not a simulation: two things in the air do not meet,
  a stack does not topple. It costs nothing while nothing flies.
- The numbers are the agent's own; Alex has not looked at them.

## How it was checked

- Tests in `region/daily.rs` and `region/toss.rs`: water and money are the same before and
  after, a hot ration heals more than a cold one, foam puts out a rover, a shot empties
  a bottle and throws it off a table, a foot kicks a cup and leaves a box.
- `apps/mvp/tools/route-touch.mjs` does it with the keys and the gaze: thirteen parts
  from the light switch to the last bed, every seat and every bed of the district.
- `apps/mvp/tools/check-bodies.mjs` finds nothing one walks through.
- `apps/mvp/tools/route-seats.mjs` sits and lies on every seat outside the district and
  buys a can at every machine by the body; `region/machines.rs` tests that each can can
  be taken, that a full tray sells nothing and that the money sums to zero.
