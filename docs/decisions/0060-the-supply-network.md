# 0060. The supply network: whole crates, a price that follows the stock, real trucks (Сеть снабжения: целые ящики, цена от запаса, настоящие грузовики)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The code is `crates/cascade-core/src/mvp/region/net.rs` with `net/trade.rs` and
`net/runs.rs`, the raids are in `region/squads/raid.rs`.

## Context

[The plan](../plans/gameplay/README.md) asks for chains in which every stop is
felt further on: no ice, no water, no food, no metal, dry taps. Amounts that are
conserved must be whole numbers (ADR 0003). In ADR 0008 the price moves late on
purpose, because the delay stood in for a transport network that did not exist
yet. The review [ПВ-049](../research/2026-12-23-gameplay-layer.md) compares how
other games do it.

## Decision

1. **Goods are whole thousandths of a crate, credits are whole.** A crate is
   1 SCU, a truck carries six. The network takes a step every 0.5 s. A production
   line moves in tenths of a batch, so nothing is rounded away. A line that stands
   says why: no input, full store, broken, captured.
2. **Every good has a ledger.** What was there at the start, was dug, made or
   given in, less what lines ate, people used, was taken out or lost, is what lies
   in the stores and on the trucks (`Net::leak` is 0). Money only moves between
   accounts, their sum is 0. The receiver pays the sender when a trip arrives.
3. **The price follows the stock at once:** up to 80 % both ways for water, 40 %
   for other needs, 25 % for the rest. A carriage is added for the receiver and
   taken off for the maker, so a haul pays; water is carried at cost. The player
   buys 5 % over the price and sells 5 % under it, and every crate moves the price.
   The delay of ADR 0008 is not needed here, the trucks on the road are the delay.
4. **A free truck takes the most urgent haul.** The score sets the minutes until
   the receiver runs dry against the time of the trip. Water and food for people
   count three times when they run short. Crates that are promised or on their way
   are booked, and a node takes no more trucks than it has docks (the hub nine).
   A tanker leaves while the receiver has water for 45 minutes. While the player
   carries the council's water, the network sends none to the settlement, at most
   for 30 minutes after the pump runs again: nobody races him home.
5. **The twelve trucks are real vehicles.** They drive in the lane, wait for a
   dock, are loaded crate by crate, can be stopped, robbed and shot (ADR 0062).
   Until a person looks for the first time the same trips run as timers. Then
   every truck is put where its trip is.
6. **A raid takes real crates.** The first comes after 4 minutes, then one in 8 to
   10. Within 1.5 km of the player it is fought in full, farther away it is
   counted by dice every 5 s. A robbed crate does not arrive.
7. **The day begins in the middle.** The network runs for 90 minutes before it in
   quick steps, the pump of «Ледник» stands for the last 25. So the first look
   finds trucks on the roads. Then the stores get the amounts of the data and the
   ledgers begin.

## Consequences

- Without the player the taps of the settlement stay dry for over an hour. Six
  crates of water open them, and the taps then run on for at least an hour. A
  bottle that cost 9 credits or more costs 7 or less.
- Only the player's account cannot go below zero. A node buys on credit without
  end, so nobody goes bankrupt.
- **The ledger does not ask where a crate comes from that another part gives in.**
  Two such sources were open, both are closed. The 12 crates of the convoy and the
  load of the truck that a raid makes of its own now come out of the sender's store
  through `net_take` (`convoy_crate` in `squads/convoy.rs`, `raid_load` in
  `squads/raid.rs`). What is short is another good that the store can spare, or the
  cell stays empty; when the sender has nothing to send, there is no raid at that
  place. What nobody can keep, and what burns with a truck, is the fact
  `cargo_lost`. A start of the debugger fills the stores by name, never the trucks.
- A lost truck comes back after 8 minutes: the same vehicle, whole again, in a dock
  of the hub, when nobody is within 350 m of the wreck and of the dock. The hub pays
  the garage of the settlement a tenth of the truck's price for the repair. By the
  letter of WORLD-2 a thing must not jump.

## How it was checked

In the run of 06:19 all of these passed. In the run of 05:42 (ADR 0059) one had
failed: `six_tanks_of_water_open_the_taps_and_the_network_goes_on` found a bottle
too cheap, because the network's tanker had come before the player. The network
now waits for him, and the test compares the price with the price before.

- `net/tests.rs`: `goods_are_conserved_and_prices_stay_in_bounds_for_three_hours`
  (the ledgers of all 15 goods exact, the prices in their bounds),
  `real_trucks_drive_load_and_unload_for_three_hours` (more than 170 trips, the sum
  of money 0),
  `without_the_player_the_taps_stay_dry_for_over_an_hour`,
  `six_tanks_of_water_open_the_taps_and_the_network_goes_on`,
  `the_player_buys_loads_and_sells_crates`, `a_freight_job_is_loaded_carried_and_paid`,
  `a_lost_truck_leaves_its_crates_and_a_new_one_comes`.
- `squads/tests.rs`: `a_truck_of_the_network_is_stopped_robbed_and_goes_on` (the
  ledger exact after a robbery), `a_raid_far_away_costs_crates_and_a_patrol_saves_them`,
  `the_crates_of_our_own_trucks_are_somebodys`, `an_empty_store_loads_no_truck`.
- The page's bots are `apps/mvp/tools/route-trade.mjs` and `story-water.mjs`
  (ADR 0065).
