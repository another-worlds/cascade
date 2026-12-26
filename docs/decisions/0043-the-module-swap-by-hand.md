# 0043. The module swap of «Стриж» by hand (Замена модуля «Стрижа» руками)

Status: accepted, 2026-12-16. Author: Claude. Product basis: the review of the
«Стриж» loop, https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP, item 3 («Замена
модуля руками: люк правой гондолы, рубильник в два движения, тележка по
защёлке, модуль по роликам, призрак, допуск 3,5 см и 3,5°, фиксатор, потом
разъём. Три способа: заказ лифтом, механик за 450 кр, полка лома»), with the
numbers of the tactile slice (`docs/design/tactile-slice.md`): the cart up to
1.2 m/s loaded and 1.6 m/s empty, accelerating at 1.8 and 2.8 m/s², a response
within 0.1 s.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

The field swap of Hangar Т-3 (ADR 0027) moved the 43 kg module between the cart
and the bay in one act (`Haul`), held it with four clamps on a 13 mm key and
threw the breaker with one press. The spare lay ready on the rack. The slice
showed what the hands should feel instead, and three of its parts may not come
over: a pause on Esc (WORLD-3), a hint over the screen (BODY-3) and a module
that rolls in by itself (BODY-2).

## Decision

1. **The breaker in two movements.** The lever is under a hinged cover: the
   hall's core has `guard_open`, an act `Guard`, and `Breaker` is refused while
   the cover is down.
2. **The cart on a latch.** `cart_latched`; an act `Latch`. Closing it pulls the
   cart onto the mark of the dock it stands at and holds it; a latched cart does
   not roll, and heavy loads change hands only from a latched cart. The hands
   lift the latch when they take the handle and close it at the mark. Pushing,
   the body goes up to 1.2 m/s with a load and 1.6 m/s empty, picking up speed
   at 1.8 and 2.8 m/s².
3. **The module along the rollers, by hand.** Between the cart latched at the
   hatch and the bed of the bay the module moves only by `Push { part, s_mm,
   yaw_mdeg }`: 0 on the cart, 1 450 mm in the bed, at most 300 mm a command,
   the hands within reach of its near handle. The view holds E: 0.35 m/s, a
   report every 15 cm, a last one when E is let go. Before the guides the
   module is as far off the axis as the eyes behind it and turned as the body
   faces (the yaw is the body's, as the page reports its eyes); the guides at
   700 mm catch a miss up to 35 mm and 3.5° and centre it, or refuse with the
   miss in numbers. The ghost of a seated module is drawn over the bed: blue
   while it waits, red when the body is off, yellow in the guides, green in
   the bed.
4. **The fixator, then the connector.** The bay has no clamps any more. In the
   bed a module is held by the fixator and fed by the connector: `Fix` and
   `Plug`, by hand, behind the open hatch. The connector goes in only over a
   closed fixator, and is touched only with the bus off; the refusal names
   where «Отключить» is. The bus goes on and the hatch closes only over a
   fixed, plugged module; the check wants both.
5. **Three ways to a working module.** The spare is not lying ready. The new
   No. 31 is at the supplier: `Order` at the bench terminal brings it up the
   freight lift in 30 s; in the day the player pays 320 кр from the day's
   account (the module was in the hall's books all along, so mass does not
   change). A used No. 8, sound, lies on the shelf of big scrap, free. The
   mechanic for 450 кр, who does the same steps with his own hands, is not in
   this step: the hall's core has one pair of hands; a second body in it is
   its own task, next after the preflight and the radio.

The route bot and the hall's own check play this swap by input from
`hall-route.mjs` (ADR 0042), squaring the body behind the module with side
steps before it pushes.

## Later

2026-12-16, Alex (vision, decision 10.4): the freight lift brings the module in about 5 s, as the freight
elevators of Star Citizen: `LIFT_MS` is 5 000, and the platform goes down at the order and comes back up with
the module over its last 1.5 s.

## Evidence

Hall tests: the connector under power is refused and names «Отключить»; the
breaker under its cover is refused; the fixator holds while the connector is
in; a latched cart does not roll; the bay takes the module only along the
rollers; 6 cm off the axis or 5° turned it stops at the guides, 1 cm and 2° it
goes in; the order comes up the lift after 30 s and not twice; the used module
from the scrap shelf clears the ship; mass and the journal replay hold. Day
test: the order is paid from the player's account only when the hall accepts
it. The route bot plays the day with this swap and the frame budget holds.
