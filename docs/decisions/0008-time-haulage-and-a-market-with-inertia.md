# 0008. Time, haulage, and a market with inertia

Status: accepted in branch `claude/2026-12-10-time-and-haulage`, 2026-12-10.

## Context

Until now the price followed the passports at once: a better membrane changed
the water price in the same call. In a living first-person MMO a repair must
be a real but small push on the world, and the world must answer late.
Alex asked for this before the investor showing of 11 Dec: take things apart
and put them together by hand, a small visible tick in the price, and higher
actors who change their goals when the price changes. For now, transport
cost and transport time stand in for the inertia of the whole network.

## Decision

- A world clock in whole ticks. One tick is one game hour. The economy lives
  in the core (`cascade_core::economy`, ADR 0001); the page only draws it.
- The world stays the only owner of stock. The economy only adds facts
  (ADR 0004):
  - ice loaded at the ice field, outside the settlement: `Flow` into
    `haulers`;
  - a load reaches the depot after the travel time: `Transfer` from
    `haulers` to `city`;
  - the settlement uses water: `Flow` out of `city`;
  - the haulers' plan: `SetRating` of their `water_supply_l_day`.
  So water on the road is part of the haulers' stock. `World::check`, the
  fold tests and the new property test count it, in whole grams (ADR 0003).
- Three delays make the inertia:
  - the farms and the city order once a day, at 06:00 (an information delay);
  - the price closes 1/24 of the gap to the clearing price each hour (partial
    adjustment). The clearing price is the formula of ADR 0007 on the last
    orders and the last 24 hours of deliveries;
  - loads take 9 hours on the road (a material delay, a pipeline).
- Two higher actors with simple goals:
  - the ice haulers review their plan once a day. They cut one trip a day if
    the day's average price and the price their own plan would give are both
    below 0.35 cr/L, and add one if both are above 0.45 cr/L. Looking at the
    plan (the supply line) stops them from cutting again before the last cut
    arrives;
  - the city water office reviews its goal every 6 hours: it buys for a
    reserve when water is 10 % below the normal price, and rations the city
    when it is 10 % above, with a band so that it does not flip each hour.
  Each actor has a one-line intent, and each change of goal is an event.
- The route, the travel time, the freight cost (0.30 cr/L) and the actors'
  thresholds are game numbers: label `vision` («заявлено»). The market price
  is `estimate` («рассчитано»).
- In the browser, `cascade-web::Live` adds the workbench: the player takes
  parts out one by one, swaps the membrane, tests it on the stand, and puts it
  back. Only putting it back changes the world (`SetRating`, label
  `measured` after the stand, `vision` without it). The workbench is a view:
  in the core the part stays in its slot, so the masses always add up.
- The page `apps/sim2d/time.html` sits beside `index.html`. The demo on main
  does not change.

## What it gives (demo settlement, seed 42)

- One farm with two 98 % membranes: the market learns at the next 06:00
  order, and the price moves from 0.4014 to 0.4000 cr/L over about two days
  (−0.35 %). Nobody changes plans.
- Ten neighbours a day buy the design: the price falls by about 16 %. The
  haulers cut from 12 to 8 trips a day, one cut a day; each cut reaches the
  depot only 9 hours later. The price comes back to about 7 % below where it
  started. The city office buys for its reserve while water is cheap.

## How we know it is right

- `tests/economy.rs`: nothing new keeps the price steady; one membrane is a
  small late tick and no actor reacts; the whole settlement moves the price,
  the haulers cut after a delay and the price comes partly back; water on the
  road is never more than the haulers hold; folding in the middle of a run
  changes nothing; a property test runs any history (ticks, part changes,
  folds) in a settlement of three farms and checks the water, gram by gram,
  and that folding never changes the run.
- `crates/cascade-web/tests/live.rs`: the workbench flow, and selling the
  design over days.
- `cargo run --release --example water_time` prints the whole story.

## Proven by

- Information and material delays, and first-order smoothing of what
  decision makers see: Sterman, *Business Dynamics* (Irwin/McGraw-Hill, 2000),
  ch. 11 "Delays"
  ([book page](https://mitmgmtfaculty.mit.edu/jsterman/business-dynamics)).
- The supply line: managers who ignore orders already on the way overshoot
  and oscillate (the stock management problem, the beer game): ch. 17
  "Supply Chains and the Origin of Oscillations". Without the supply line our
  haulers cut from 12 to 6 trips and the price swung up to 0.45 cr/L; with it
  they stop at 8.
- A price that moves part of the way toward balance each period, with
  capacity that answers late: the generic commodity model, ch. 20 "The
  Invisible Hand Sometimes Shakes: Commodity Cycles".
- Transport as a cost that grows with distance and limits trade, in a game:
  Victoria 3 shipping lanes and convoys
  ([dev diary 39](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-39-shipping-lanes)).

## Not yet

- Real routes on the map, more than one route, and the time of travel from
  real distances (track 1 and the star system view).
- Farms that buy from their own cistern first, so that each farm has its own
  stock and its own order rhythm.
- Neighbours who copy the design because it pays, not on a fixed schedule.
- Events in the fact journal for the clock itself, so that a whole run can be
  replayed from the journal alone; today it is replayed from the seed and the
  player's actions.
