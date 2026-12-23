# 0087. The map of a city and of a station is made from the place itself, and any district opens from anywhere (Карта города и станции строится из самого места, а любой округ открывается откуда угодно)

Date: 2026-12-24. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gp3-map`), Alex has not looked at it. It adds the middle scale of
ADR 0067 (one map from the system to the room) to the places that have no roads.

The code is `apps/mvp/src/wrist/map/town.mjs`, `walk.mjs`, `town-view.mjs`, `volume.mjs`
and `route.mjs`; its contract is the section "The wristband" of
[GAMEPLAY.md](../../apps/mvp/GAMEPLAY.md).

## Context

Alex, after playing on 23 December: «Нету карты округа для города как минимум. Карта
округа отличная у луны, но открывается только у луны». In the city the map showed one
grey plan of the level under the feet; "Округ" opened the moon from everywhere, without
a word that the reader is not there; the way to a target was a straight line through
houses, and to a target in another place there was none.

A city is harder to draw than open ground. Its floors lie over each other, and the way
between two points goes by a lift or a train. What others learned from it:

- Cyberpunk 2077: the city is so vertical that the best way to a mark is hard to guess
  from the map ([ComingSoon](https://www.comingsoon.net/?p=1214705)); the small map saw
  too little ahead, and its zoom had to be repaired
  ([GameGrin](https://www.gamegrin.com/articles/minimaps-the-good-the-okay-and-the-cyberpunk),
  [PC Gamer](https://www.pcgamer.com/8-months-after-launch-cyberpunk-2077s-minimap-is-getting-fixed)).
  Kotaku wrote that the city could not be read under its icons until patch 1.5 gave them
  filters ([seen only in a search result](https://kotaku.com/cyberpunk-2077-xbox-series-x-ps5-patch-1-5-map-side-que-1848558365)).
- Star Citizen: since 3.23 one map goes from the stars into the rooms; the notes of its
  test builds speak of a path of several points between zones, made ahead of routes by
  the transit system, and of a camera that flies out between the two scales
  ([3.23](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.23.0),
  [notes of the test build](https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-3-23-0-eptu-patch-notes)).
- Deus Ex: Mankind Divided: Prague is three areas joined by a metro, and each has a
  map of its own ([80 Level](https://80.lv/articles/deus-ex-mankind-divided-building-prague-city-hub/),
  [Gamepressure](https://www.gamepressure.com/deusexmankinddivided/southern-prague-m2/ze90d1)).
- Transit planners cut a way into stretches: on foot, a ride, on foot
  ([a patent of it](https://patents.google.com/patent/US10094675),
  [survey of metro maps](https://www.ac.tuwien.ac.at/files/pub/metromapsurvey-2020.pdf)).

- The Sims 4 looks into a house from above. Its cutaway view hides the outer walls that
  would stand before the camera and leaves the others
  ([a player's words, seen only in a search result](https://forums.ea.com/discussions/the-sims-4-feedback-en/suggestion-new-walls-view-mode/13103932)).

I found no source on how the map of a whole city does it. The rule below is ours.

## Decision

1. **The map knows no place by its coordinates.** Everything is read from the data the
   world is built from: floors, solids, rooms, doors, terminals, pads, the home, the
   lift, the line and its timetable. A rebuilt city gives another map without a line of
   code. Only words the data has no room for stand in `town.mjs` (the short name on a
   tab, which word of a room means food or a view), and nothing breaks when an id is gone.
2. **A place is cut into parts by its own floors:** those of one height that lie close
   together are one part. The city comes out as the port, the tier of the home over it
   and the gate at the far end of the line; the station as the port and the quarter in
   the ring. The list follows them, the reader's part first, each with «на 120 м ниже».
3. **The model opens to the eye.** A block stands in its full height unless it would hide
   ground one can walk there. Then it is cut to the height that hides none, a low wall
   at the least, and what stood on it goes too. So the houses behind a street stand, the
   ones before it are cut, and they change places as the model turns. Another part opens
   in half a second. A part that is small from afar is one mark; its points come when it
   is wide enough, so the marks never cover the city.
4. **The way is one the legs can go.** Cells of half a metre on the floors, without what
   the body itself would run into, joined by steps, lifts and trains. A lift costs its
   ride, a train its wait by the timetable and its ride. So the train is taken when it is
   quicker, and only then. The route is the one of ADR 0067 (`wrist.route`) with its
   stretches in `legs`; the signs, the visor and the small map read it as before.
5. **A target elsewhere leads to the ship first.** The band says where to and how, the
   line goes to the ship, and its drive takes the destination, as if chosen on its own
   screen. The jump stays the pilot's (WORLD-2).
6. **Any district opens from anywhere** by the tabs beside the scales; the points of the
   system open the same models. By default it is the one the reader is in, and from
   space the nearest. «Вы здесь» and the reader's arrow stand only where he is.
7. **It is prepared in slices** of a few milliseconds a frame, the reader's own place
   first, as the relief of the moon is.

Decided by the agent after Star Citizen's example, Alex has not looked: the tabs instead
of a list of districts; the city opens at the port with the home's tier over it, not
whole; cargo lifts and vending machines are only on the plan, not on the model.

## Consequences

- A part of the page that puts something new into a place names it for the map with
  `mapPoints` (GAMEPLAY.md); what stands in the data needs nothing.
- The solids must be honest. A block that no body meets but the data calls a wall is a
  wall on the map, and a door narrower than 0.9 m is not found.
- A room with no floor that joins it to the rest is drawn but gets no way, and the band
  says so («пешком отсюда не пройти»). Two hangars of the belt station are such now: one
  reaches them only by ship.
- A place costs about 0.3 s of work, spread over the first seconds in slices of a few
  milliseconds. While its map is open the card draws the ground, a picture for each part
  and, of the city's 2800 blocks, only those in sight: about 150 near, under a thousand
  from afar.

## How it was checked

- `apps/mvp/tools/route-map.mjs` plays it in Node with the keys, the gaze and the legs, and
  goes by nothing but the line of the band: from the flat through the door and down the
  lift to the terminal, over the platform and by the train to the gate, to the ship for a
  node of the moon, on the moon for a shop of the city. It opens every district from the
  city and from orbit.
- Sight lines were counted: 24 random eyes for each part, about 13,000 rays in the real
  places and as many in a dense city made up for the test. Nothing higher than the low
  walls hides ground one walks. The low walls hide 2 to 3 % of it, on the narrow tier of
  the home 12 %. Of the city's tall blocks 97 % stand.
- The same made-up city, which the code had not seen, came out in its parts, with a way
  by its lift and one down its stairs.
- `apps/mvp/tools/wrist-check.mjs` has 13 new states of the towns: no text under 22 px, no
  weak contrast, nothing out of its field.
- The agent looked at Full HD pictures of the city, both stations and the moon in the
  game, and of the last cut of the blocks in a bare page with the same code and data.
  Alex has not looked.
