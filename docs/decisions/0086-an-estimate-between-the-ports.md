# 0086. Between the ports the trade is an estimate, and every number of it leaves a trace that a player meets (Торговля между портами считается прикидочно, но каждая цифра оставляет след, который видно за один заход)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The core is `crates/cascade-core/src/mvp/lanes.rs`, the numbers are in
`crates/cascade-core/data/mvp-lanes.json`, the page shows them on the ports' terminals
(`src/work/terminals.mjs`) and on the wristband (`src/wrist/apps/ports.mjs`, the star
map).

## Context

Alex asked whether the build has an economic and transport simulation of large and
middle objects, and gave the rule for it (2026-12-23): «либо прикидочно, либо полностью
симулятивные элементы стоит добавлять на всех уровнях. Желательно, конечно, для тех, где
это ощущается быстрее, потому что иначе для такого среза мы не будем в нем
фокусироваться геймплейно».

The district of the moon had it (stores, lines, trucks that drive, prices, raids).
Between the city, the station, the belt and the settlement there was nothing: four
contracts that never changed and shops with fixed prices.

Star Citizen described the same idea in 2013 and has not built it yet: production nodes,
a shortage that makes missions, and haulers of the world that close the run when no
player does ([cargo loop](../research/2026-12-16-cargo-loop.md)).

## Decision

1. **What one visit can feel is computed in full, what is slow or far is an estimate.**

   | Level | How | When a player sees it |
   | --- | --- | --- |
   | A crate, a tool, a wound, a machine | in full: mass, place, condition | at once |
   | The district: stores, lines, trucks, raids | in full: every truck drives, every crate is in one place | the price at once, a truck in one to three minutes |
   | The ports and the boats between them | an estimate: a port is one store with steady makers and users, a boat is a timer with a hold of six crates, nobody sees it fly | the price at once, a boat in three to six minutes, an urgent load within minutes |
   | People, wages, other systems, years | not computed | a visit is too short for it |

2. **The numbers are counted, though they are an estimate.** Goods are whole thousandths
   of a crate, a book says what was made, used, eaten, robbed and carried by hand, and a
   test checks that nothing is lost. Money between the ports is not counted; what the
   player earns and pays goes through the accounts, as everywhere.
3. **The levels are joined in both directions.** A boat's load for the settlement goes
   on into the district's market. The settlement's port has as much alloy to send as the
   furnace of «Горн» makes. Raiders take one load in five on the short way between the
   station and the belt; whoever shoots them down makes it safe for twenty minutes.
4. **A shortage is work.** When a store falls under half of its room and nobody is on
   the way, the port that makes the good hangs an urgent load on its board: two crates,
   dearer when the store is emptier or the way is dangerous. It is taken off when the
   need is over. While somebody stands at a board nothing on it changes.
5. **One may trade on one's own account.** The port's shop sells what is made there by
   the crate and buys what it waits for. The price answers each crate at once.
6. **The player sees it on devices** (BODY-3): the flights and the store on the port's
   terminals, «Сеть → Порты» and the star map on the wristband. All of them read one
   answer of the core, `lanes()`.

## Consequences

- The four contracts of the slice stay as they are: the bots and the stories need them.
- Half an hour of the world is enough to see a port run dry and be filled again. In a
  printed run of four hours there were one to six urgent loads open at any time.
- Alloy is short everywhere while the furnace of the district stands idle. That is meant:
  it gives a reason to work there.
- The boats are not drawn. A board of flights on the wall and ships that come and leave
  at the berths can be made from the same `lanes()`, and that is the next step, after
  the look of the stations and the city is settled.
- The numbers are the agent's; `cargo test -p cascade-core --test mvp_lanes -- --ignored
  --nocapture` prints how the stores stand over four hours for whoever tunes them.
