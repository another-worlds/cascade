# 0117. What was on the body stays where it fell (Вещи остаются там, где ты погиб)

Date: 2026-12-26. Status: built by Claude in the gameplay branch, Alex has not looked.

## Context

The vision says it: «вещи остаются там, где ты погиб» (`docs/vision.md`). Alex on 2026-12-24: «смерть - да». Until now the player woke in the
inn with everything that was on them, the cell of the carbine full and three more in the pocket, so a road had no price and a death paid.

Star Citizen, our reference for small decisions, leaves the body with its belongings where the player died, and one goes back for them
([Alpha 3.15](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.15.0)).

## Decision

1. **Everything carried is laid down where the player fell** (`region/fell.rs`): what was in the hands, on the belt, at the hip, on the back, and
   the pack with what is in it. They are the same things, moved; nothing is made and nothing is lost, gram for gram.
2. **The suit, the band and the account stay with the person.** *Decided by the agent.* Without a suit one could not go back over the moon, and
   without the band one would not know where.
3. **No body lies there.** *Decided by the agent.* The player is found and brought to a bed (EX-4), so only the things are left. A resident who dies
   stays dead and leaves a body (ADR 0095).
4. **Where exactly.** On foot: round the feet, on a floor that a hand reaches, never in a wall or over a ledge. From a vehicle: on the ground at the
   door of that seat, not in the cab, for a rented rover drives home and takes its cab along. In the ship: on its deck, round the
   seat or the place where they stood, and they go with it when the insurance brings it back. In a train: on the platform of the nearest stop, for
   a wagon is not a place of the core and the track is not one for a hand. In the open sky: they hang where they were let go.
5. **A death charges nothing.** The cell is as empty as it was, the spare cells are as many as they were.
6. **The band leads back.** A task «Ваши вещи» with the way, by the map in the cab too, and a mark on the map of the district, the town
   and the place, also when another job is followed. It names the place, on another moon's side or in a station as well. It goes out by itself when the last thing is taken from there,
   or when the player gives it up; what he left lies on. Five such points at most, the things of an older one lie on as well.
7. **«Тишина» keeps its own rule:** who dies within its walls, or with its rovers behind, wakes in the cell, and the guards see to the things.
   When the key of the register was lost on the way, the story leads to wherever it lies, not to an empty box. The work bag of the prison is handed in
   without what the player has put into it, and one that was left outside stays there with all that is in it.

## Consequences

- One wakes with no carbine, no tool, no water. The way back on the high road, 1.3 km: on foot to the garage, a rover for rent, everything taken again
  in five minutes of the game. A robot walks it.
- What lies there lies for as long as the world runs. Raiders and residents do not take it yet; that would be the next price of the road.
- Found on the way and mended: the floor under a point was looked for in one place only, and a thing in the hall of the port fell six centimetres under
  the floor; a thing that lies at the foot of a vehicle's door is taken first, not the seat; «G — в рюкзак» was said of everything; one's own things in the work bag
  vanished with it when the pack was given back at the gate.
- Checks: `region::fell` in the core (a road, a vehicle, the ship, the open sky, 216 spots of all the places, any order of acts), `demo:fell`,
  `route-fell`.
