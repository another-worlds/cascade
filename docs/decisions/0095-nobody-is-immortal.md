# 0095. Nobody is immortal: everyone in a place has health, belongings and somebody who comes after them (Бессмертных нет: у каждого есть здоровье, вещи при себе и тот, кто придёт на его место)

Date: 2026-12-24. Status: built in the gameplay build (branch
`claude/2026-12-23-gameplay`). Alex named the problem on 2026-12-23; the numbers and the
belongings are the agent's, he has not looked.

The core is `crates/cascade-core/src/mvp/region/folk.rs`, the data
`crates/cascade-core/data/mvp-folk.json`, the page `apps/mvp/src/people.mjs`,
`src/region/folk.mjs`, `folk/wear.mjs` and `hands/box.mjs`.

## Context

Alex played on 2026-12-23 and wrote: «нпц не убиваются», «я про обычных нпц, охранники и
бандиты убиваются», and «НПЦ не имеют собственного лута: боеприпасов, одежды, рабочих
предметов и прочего».

It was so. A bolt through a worker of the district made them sit down for a while; the
crowds of the city and the station were a picture that the core did not know at all. And
the fallen of the squads left at most one weapon beside them.

What Star Citizen does, since it is our reference for small decisions. Its law counts the
people of the places like players: «Murder (Killing player or NPC characters)» and
«Aggravated Assault (Harming player or NPC characters)», and nothing is registered where
the communication array is off ([CrimeStat](https://starcitizen.tools/CrimeStat)). A dead
player is searched thing by thing: «players will be able to choose to loot an individual
item by removing just a weapon, armor, container, undersuit, or magazine», and the body
stays for two hours ([Alpha 3.15](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.15.0)).
The page says nothing about the bodies of NPCs; here they work the same way.

## Decision

1. **Whoever is drawn can be hurt.** The core reads the people from the places' data: the
   spots `npc` and `guard`, and the crowds that the first places have as decor. No story
   protects anybody. There is no list of important people: a terminal, not a person,
   holds the work, so a death stops no story for good.
2. **Only who was touched is kept** (ADR 0004). A name, a role, a figure and what one has
   on them follow from the seed and the place's data. Hurt, dead and «the third one who
   stands here» are the saved detail.
3. **The page tells where walkers are, the core believes it within bounds.** People stroll
   on the page only. Before a shot, a throw and while the player drives, `folk_here` gives
   the places of those near, and the core takes a place only near that one's own way.
4. **A shot is a shot.** A carbine takes three hits or one in the head; who is hurt goes
   down on their heels and gets well in a minute and a half. A grenade, a container that
   blows up and the wheels of the player's vehicle do the same by the same rule.
5. **A body is a thing.** It lies where the person fell, in the direction of the shot if
   there is room, and what they had on them is in it: clothes, gloves, a helmet, food and
   water, tools, cells, a pass; of a guard or a raider also the weapon with a used cell.
   E searches it: the things come out and lie in a row on the floor, each is taken by the
   hand (BODY-1, BODY-2). The body itself is not carried. The fallen of the squads, of the
   outposts and of the prison have a body of the same kind.
6. **It is a deed like the others.** `wound` and `murder` go through the witnesses, the
   arrest and the sentence that exist (ADR 0063). Shots, a wound and a death within twenty
   seconds are one deed under its gravest name. Things on a dead one belong to the
   organisation of the place, so taking them is a theft if somebody sees it. In a fight
   for one's own life nobody asks about a stray bolt. The dead report nothing.
7. **They mind the wheels.** Who strolls through a yard waits until a moving vehicle has
   gone by and turns back before one that stands on the way; who stands where it goes gets
   out of its way and comes back. They look two and a half seconds ahead of it, not
   through walls. It is a step for the eyes (`src/region/folk/cars.mjs`), the core hears of
   it as of every walker. Who turns the wheel at somebody late still meets them.
8. **The place does not stay empty.** A body goes when nobody looks and after three
   minutes at the earliest; after four and a half somebody else stands there, with another
   name and other colours. No list of names grows: the number of the person is in the seed.

## Consequences

- A shot across a hall has a price now: whoever stands in its line is hit.
- The convoy's bot of the tests ran over a worker in a yard, which is a murder now; its way
  ends before the yard. Drivers of trucks brake for people as before (ADR 0085). The bot
  of the freights was arrested at «Кордон» for the guard on his round, who walked under
  its truck: that is what point 7 is for.
- A death of a seller leaves the counter without an answer for some minutes. Who sells or
  serves by a person asks `folk_there(place, id)`.
- Clothes can be taken, stored and sold, not worn: the player has one suit. Wearing them
  (and being taken for a worker) is a next step.
- People in the train are a picture and cannot be hit; nor can those whom only the page
  puts somewhere.
- Nobody comes for the body, nobody mourns: medics, a covered place, a funeral are not
  there.
