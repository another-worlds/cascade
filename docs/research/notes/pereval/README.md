# Notes behind the dispatcher of «Перевал» (Записки к диспетчеру)

Status: working notes, 2026-12-26, by Claude. The result is in [whom first](../../../design/pereval/dispatcher.md).

| File | What it is |
| --- | --- |
| [crews.rs](crews.rs) | the count: the network of the core as it runs while nobody sees it, but the docks of the hub are served by a given number of crews |

To repeat it: take a copy of the core at `d36fed84` (`git archive d36fed84 Cargo.toml Cargo.lock crates`), add `crews.rs` to the end of
`crates/cascade-core/src/mvp/region/net/tests.rs` and run `cargo test --release -p cascade-core --lib NAME -- --nocapture`. It is not a part
of the game and must not be merged into it.

| NAME | What it gives |
| --- | --- |
| `the_table_on_eight_days` | the table of the page: every number of crews and seconds, eight days in a row, mean, least and most |
| `a_crew_is_lent` | the hour without a crew, 192 starts, three orders of service |
| `a_moment` with `SNAP=1` | the minute on the sheet: start 5700, minute 20 |
| `a_truck_vanishes` | one loaded truck is lost: the same network twice from the same second, 192 times ([ladder](../../../design/things/ladder.md)) |
| `a_share_of_trucks_vanishes` | a share of all loaded trips is lost, 0 to 40 %, eight days, four runs of luck: where the settlements begin to notice |
| `crews_at_the_hub`, `three_rules` | the first counts, one run each; do not quote them |

**What went wrong the first time.** The network takes no seed, so eight worlds are one and the same world; only days differ. Its first day is
harder than the others (a queue 42 % of the time, then 32 to 38), and 24 starts of that day gave a difference that was chance. Count over
many days, and compare with the same starts without the order.
