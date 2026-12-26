# 0042. The day flies «Стриж» from Hangar Т-3 (День летит на «Стриже» из Ангара Т-3)

Status: accepted, 2026-12-16. Author: Claude. Product basis: the review of the
«Стриж» loop, https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP, item 2 («День
ведёт к «Стрижу» в Т-3: метро, ангар 12, коридор, Т-3, наряд, вылет через
ворота, полёт на СТ-400 как сейчас. Б-12 остаётся без починки»), passed on by
the vision session for Alex.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

After ADR 0041 the hall of «Стриж» is part of the day's core, but the day still
led to booth Б-12: the player repaired S-12 there, lowered it into hangar 12 and
flew it. «Стриж» stood in Hangar Т-3 and never left it. Hangar 12 could be
reached only on the lowered floor of Б-12.

## Decision

1. **The way down.** The spaceport lift gets a third stop, the hangars at −90 m
   (E goes down a stop, F up). A corridor of 5.6 m leads from its landing to a
   door in the east wall of hangar 12; the corridor of ADR 0033 leads on west
   to Hangar Т-3. The crate for ST-400 is bought at the parts shop by the lift
   on the way and carried by hand into the hold of «Стриж», up its ramp.
2. **«Стриж» is the day's ship.** The core gets a frame `Strizh`, at the hall's
   anchor at the start; the hold (`Spot::ShipHold`) and the pilot's seat
   (`SEAT`) are in it. The pilot sits only when the hall has cleared the ship
   (`hall.ship_ready`: its check passed). S-12 keeps its frame and its booth;
   it stays unrepaired by default, and its seat says that the day flies
   «Стриж».
3. **The hall's ship leaves the hall.** The meshes of «Стриж» and its devices
   (the breaker panel, the cockpit screen) are one group in the hall's scene. At
   take-off the day moves that group into a craft of the world; the flight of
   ADR 0031 flies the craft as before. The flight is written for a nose to +x,
   so «Стриж» sits in the craft turned a quarter. At rest the craft faces south,
   so «Стриж» stands as it was built in the hall and on the pad of ST-400; the
   core's frame only moves (ADR 0030: frames do not turn). While it is away the
   hall hides the parts that sit in it. It lifts 3 m off the floor and goes out
   through the gate (34 × 12 m) and the field of the apron; it lands back in the
   hall, and the hall walks the body on its deck again.
4. **On the pad of ST-400 the day walks the body** in «Стриж»: 47 boxes (the
   deck, the walls and doors, the cockpit, the hold's containers, the pod and
   the gear, the ramp in steps of 10 cm), placed where it stands. The hold and
   the seat are things of the day in the ship's group; the three MFDs move to
   its console, beside the hall's cockpit screen, which goes lower on the
   console so the windscreen is clear.
5. **One swap for both checks.** The field swap of the power module is played
   by input from one script, `apps/greybox/hall-route.mjs`: the hall's own
   check (`hangar-check.mjs`) and the route bot of the day (`route.mjs`) run the
   same steps.

Fixed on the way, found by the route bot in the hall: a part in the hand was
drawn in the world's frame inside the hall's group (140 m off as a guest); the
size culling of ADR 0014 measured from the page's camera, not from the eyes in
the hall, and hid its bolts; the day sent the eyes to the core before the body
moved in a step, so a cart roll in the same step looked like a jump (WORLD-2).

Not done here, by the review's order: the module swap by hand through the right
nacelle (Стриж 3/6), the preflight lines on the ship's screen (4/6), the port
dispatcher's radio (5/6), the bench (6/6). The mechanic's way returns with 3/6;
until then the route's MECHANIC run plays the day by hand.

## Evidence

Core tests: the pilot sits only in a «Стриж» that the field swap of the hall
cleared, not at S-12's old seat; «Стриж» carries the crate out of the hall in
its frame; money and mass keep and the day replays. The route bot plays the
whole day by input: metro, the lift to −60 m and the crate, the lift to −90 m,
hangar 12, the corridor, the crate into the hold, the work order, the field
swap, the seat, out through the gate, ST-400 and the delivery, home into
Hangar Т-3; the frame budget holds at every checkpoint. Headless pictures of
each step are in the pull request.
