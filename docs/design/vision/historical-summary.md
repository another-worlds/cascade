# The vision of the game, in one page (Видение)

Status: **superseded**, 2026-12-14, by the current vision
([../../vision.md](../../vision.md)). Kept as history; do not follow it.
Previously: historical summary, revision requested by Alex, 2026-12-14.
Review note by Codex. The opening experience below predates A/B. See the
[active A/B plan](../../plans/greybox-end.md) for implementation and the
[current design proposal](../../design/first-day-learning.md) for onboarding.

Original summary of the Claude page «Каскад: общая картина игры»
(Russian, updated by Alex and Claude since 2026-12-08),
https://claude.ai/artifact/1TLaWxoMBNrJPoYhJp7v6o. The source page holds
the reasoning behind the historical summary. Alex's latest product
decisions govern the revision. See the [glossary](../../glossary.md) and
[game rules](../../rules/README.md).

## The decision

A first-person MMO in a living interstellar civilization of the 25th century,
where every level is real and interactive. The player appears in the middle,
in a safe city of a young system between the core and the frontier, and
chooses whether to go down, into the parts of any object, or up, into the
economy and politics of the whole civilization. The demo is the first day in
the starting city, and it is also the tutorial.

- **The hero.** No role is imposed. The player is an immortal person, like a
  capsuleer in EVE or a citizen in Star Citizen; death is waking in a new body
  (EX-4 in the rules). Freedom is limited only by physics and the cost of the
  road.
- **Standard and modules.** Everything is built from standard modules with
  standard connectors, so any object comes apart into parts, and parts fit
  across the whole civilization ([lore/standard-modules.md](../../lore/standard-modules.md)).
- **The cascade: three axes.** Things (material → part → component → module →
  platform), places (compartment → object → settlement → planet → star system
  → jump network → settled space), and people and power (person → crew →
  settlement power → companies and guilds → factions and fleets → empires →
  civilization and aliens). The player starts in the middle, in a settlement.
- **Each level has its own object.** A gunsmith works with weapons, a ship
  mechanic with the hull, a commander with the tactical panel, a station owner
  with the station panel. The role comes from the objects you work with.
  Players of different levels affect each other through the same aggregates.
- **Architecture.** The world is cut along two axes: by space, a dynamic
  server mesh; by detail, the cascade (collapse and expand). Full physics runs
  only near players. The world lives in its own core; the engine only draws
  ([ADR 0001](../../decisions/0001-the-world-lives-in-its-own-core.md)).

## The world

The 25th century, technology roughly as in Star Citizen. Dozens of star
systems linked by jump nodes. A strong empire holds the core; further out lie
young worlds, independent systems and, past a long chain of jumps, the lawless
frontier, with alien contact at the edges. Fast in-system drives and jumps are
explicit assumptions with a cost (fuel, energy, preparation time); everything
else is honest physics: mass, heat, consumption, strength. Jumps are possible
only at nodes and are expensive, so nodes make the geography: towns, tolls
and pirates grow at the bottlenecks.

The world generates the work (loading, repair, component swaps); in the core
expensive automation does it, at the edges people do. Reputation is counted
from real consequences: how long a repaired thing lasted, whether the cargo
arrived. Influence starts small and local and travels up through aggregates
slowly but for real. Growth is the right to change higher nodes and the range
of travel.

## Patterns it rests on (Лекала)

Black and white box (MBSE, SysML); FMI/FMU model exchange; multi-resolution
modelling; population synthesis (IPF); a replication layer with single write
authority (Star Citizen); time dilation (EVE); the passport and tests (labels
measured / estimate / vision, in Russian «испытано», «рассчитано»,
«заявлено»); Spore as the anti-example of a game that fell apart into shallow
stages.

## Historical demo proposal (starting city)

10–15 minutes in first person, which is also the tutorial:

1. **Waking** in a new body in the city clinic.
2. **Everything comes apart:** the first object at hand opens into parts and
   goes back together.
3. **The work of the world:** an order board with jobs the simulation makes.
4. **By hand:** the player rebuilds a water purifier; water return rises from
   94 to 98 %, and the unit collapses into a card with labels.
5. **The wave upward:** the farm needs less bought water; the city's water
   price drops a little; the player's reputation as a master grows.
6. **Looking up:** with no loading, the view rises from first person to the
   city, the planet, the system, the jump network.
7. **Roads:** the departures board shows where the player can go now and where
   only with their own ship, Δv and money.
8. **An answer from above:** a patrol asks about a licence for the new water
   technology; register it, sell it, or hide it.

Playtest thresholds (proposed): 4 of 5 players open an object without a hint;
at least three different activities among five players in the first 10
minutes; 4 of 5 name three numbers of their card; 4 of 5 notice their trace
from above; 2 of 5 ask to save or share the card.

## Historical prototype scope

Combat and other star systems are not in the prototype; they stay a final shot
marked vision. The plan has three tracks: 1, the foundation (the core, a
server mesh); 2, the tutorial scene in 3D (now the greybox in the browser);
3, the simulation in 2D. Status: [checkpoints.md](../../checkpoints.md).

Alex is the creative director and the client: the vision, the choice at forks,
showings. Claude is the producer and technical director.
