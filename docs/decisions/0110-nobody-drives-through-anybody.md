# 0110. Nobody drives through anybody (Никто не проезжает сквозь другого)

Date: 2026-12-25. Status: built by Claude. Alex, 25 December: «при долгом ожидании машина может проехать сквозь другую машину».
It adds to [ADR 0085](0085-drivers-have-manners.md) and takes back its last resort, that two who wait long pass through each other.

The core: `crates/cascade-core/src/mvp/region/vehicle/manners.rs`, `vehicle.rs`. The test: `vehicle/through.rs`.

## Context

Measured before the change: in an hour of the district 10 to 18 pairs of vehicles stood in each other, up to their whole width.
A timer let them: after nine seconds of waiting a vehicle did not mind the others for eight.

## Decision

1. **No step into another body.** Every move is checked against the bodies of the others. There is no timer that lifts this.
2. **There is a real way out of every meeting:**
   - who stands for long is gone round;
   - two nose to nose: one backs up and passes the other on the right;
   - vehicles that wait for each other in a ring: whoever has room backs up; a queue only waits;
   - a corner that has touched: a little back, and wider;
   - what somebody has left in the way, and wrecks: the horn for half a minute, then it is shoved off the road, slowly;
   - where roads meet nobody drives in while somebody is there whose way crosses his own.
3. **A truck that breaks down rolls onto the shoulder,** and only out on the road, not in a gate.
4. **Everybody on foot stops a vehicle,** not only the player: the repairman, the drivers.
5. **After forty seconds corner at corner** two may scrape past each other by 14 centimetres.
6. **A knot comes loose** (added on 26 December). In one day of the world out of three, eight to twelve trucks tied themselves up at a gate and
   half the network stood for good: who was about to turn back was not counted in the ring, so nobody backed up; and sometimes nobody had room.
   After forty seconds those who turn count too. After two minutes who waits in the ring pushes the one before him aside, side against
   side, at a walk, as far as there is room there, never into a wall, a person or a third one; the other one drives back into his lane. It is point 2's shoving, for one who sits in his cab.
   Twelve days of the world on four seeds after it: not one truck stands for forty minutes; the push was needed once. `examples/mvp_chronicle.rs` prints such trucks («JAM»).

## What was weighed

| Option | Why not |
| --- | --- |
| Through each other only when nobody looks | he comes back and finds two trucks in one another; and a rule with a hole is no rule. Tried again for the knot on 26 December and taken back |
| Full physics for everybody | thirty bodies on springs for what is mostly driving along a lane |
| A tow for what stands in the way | the garage's man is one, and it would come too late |

## Consequences

- An hour of two worlds is a test that always runs; a dozen worlds run by hand after a change of the manners (`--include-ignored`).
- The network carries as much as before: 46 to 53 trips an hour. The core's step takes 0.4 ms, as before.
- Old tests that leaned on passing through were told what happens now: a left vehicle is shoved, a column's escort parks beside the road.
