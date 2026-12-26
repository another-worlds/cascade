# 0085. Drivers have manners, and a truck of others is a guest at the docks (У водителей есть манеры: объехать, сдать назад, уступить; чужой грузовик не стоит в воротах, а разгружается в доке)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The core is `crates/cascade-core/src/mvp/region/vehicle/manners.rs` (how one who drives
himself behaves) and `region/net/guests.rs` (trucks that are not the network's own). The
page only shows it: the reverse lamps, the dock's machine, the panels of the docks.

## Context

The bots that drive the freight job got stuck, and each time the reason was a fault of
the world that a player would meet too:

- the truck of a raid that had been beaten off drove to its node and stood in the gate
  for ever, so nobody could drive in or out;
- a patrol that was called turned on the spot in front of the player's truck, and the
  blow killed him;
- two trucks met in the settlement's gate nose to nose and stood there, and behind them
  a queue grew;
- whoever stood in a lane for more than nine seconds was driven *through*, in full view.

Other games show both ends. In Cyberpunk 2077 the traffic waited and was then deleted.
In a report about GTA 6 a parked truck held a highway for an hour. Police Chase
Simulator lets the cars back up and try to go round when they have waited long. Craig
Reynolds' steering behaviours name the same two things that we use: keep the space
ahead free, and foresee where the other one will be (all seen in search extracts only,
the links are below).

## Decision

1. **A driver looks along its own line**, round the bends too, as far as its brakes
   need. A long vehicle that stands askew is a row of round things.
2. **Round one who stands**, at a walk, 0.55 m clear, when the side is free: nobody
   stands there, nobody comes, nobody overtakes, and the road or its shoulder is there.
   Just before it pulls out it looks once more.
3. **Too near for that, it backs up first**, with the reverse lamps on, at a walk, and
   only while nobody and no wall is behind it.
4. **Where there is no way round it waits and sounds the horn** every eight seconds. It
   never drives through anybody whom the player sees. Farther than 140 m from him it
   may, so that the goods never stop. A wreck that nobody clears is passed after forty
   seconds in any case.
5. **It turns back only when nobody comes**: it slows down, takes to the shoulder and
   comes round in a half circle that its wheels can follow. When somebody stands there
   it takes the other side, or backs up first. Who has a siren does not wait.
6. **Where ways cross, the player goes first.** A driver foresees three seconds of his
   way and stops short of it. Nose to nose with him at the wheel it is the other one
   who backs up after five seconds, and it then stands for nine.
7. **Who is driven by the world is not an obstacle but a queue**: a truck before a gate,
   a patrol, a column. Behind them one stands close and does not sound the horn.
8. **Who hunts the player has no manners.** Raiders and a patrol that chases him come
   close and make no room. A raiders' buggy with somebody before its nose backs up and
   tries another way.
9. **A truck that is not the network's own is a guest.** It waits before the gate, takes
   a free dock, the dock's machine takes its crates off one by one, and it drives back
   to where it came from, until nobody sees it. The column of the story «Конвой» comes
   the same way: its two docks are kept for it from the fight on, and its crates are
   paid when it arrives and carried off after that. A patrol stops on the shoulder
   before a gate, not in the road.

## Consequences

- Every order of a vehicle goes through `fleet_go`, so whoever sends one gets the turn
  and the manners without asking.
- The burnt truck of the bend stands a metre farther to the right: before, the column
  drove through its corner by half a metre and nobody saw it, because nobody measured.
- Two that drive themselves still pass through each other after nine seconds when their
  lines cross in a yard and neither can go on. It is rare, because the docks and the
  gates are given out one at a time.
- A driver does not see walls when it goes round somebody, only the width of the road.
  On a yard it therefore waits.
- The tests lay the exact boxes of the vehicles over each other and allow no touch:
  `region::vehicle`, `region::net`, `region::squads`.

Links: [Reynolds 1999](https://ics-websites.science.uu.nl/docs/vakken/mcrws/papers_new/Reynolds%20-%201999%20-%20Steering%20behaviors%20for%20autonomous%20characters.pdf),
[Police Chase Simulator 0025](https://gamesalutes.itch.io/police-chase-simulator/devlog/489150/version-0025-released),
[Cyberpunk deletes idling cars](https://www.tomshardware.com/news/cyberpunk-deletes-idling-cars-scared-crowds),
[a parked truck in GTA 6](https://www.notebookcheck.net/GTA-6-s-NPC-drivers-stay-suspiciously-chill-as-parked-truck-blocks-a-highway-for-over-an-hour.1468876.0.html).
