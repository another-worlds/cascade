# ПВ-002. Architecture: one simulation, the page as a shell (Архитектура: одна симуляция, страница как оболочка)

Status: draft, 2026-12-14; copied into the repository 2026-12-20. Source: the Claude project folder, `cascade/review/notes/2026-12-14-practices-arch.md`. The text below is the full Russian text, unchanged except that nothing was changed. Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

| Field | Value |
| --- | --- |
| ID | ПВ-002 |
| Created | 2026-12-14 |
| Domain | tech |
| Also | — |
| Tags | tech |
| In one line | Why the world lives in one simulation core and a web page is only its shell; text in English |

---

## Architecture practices: research notes (2026-12-14) (полный текст)

Context: browser game, three.js page (JS) + deterministic Rust core in WASM. Problems: page JS owns much state (player body, wallet, lifts, repair); two wallets; core trusts positions sent by page; per-frame variable dt drives simulation; one part's state cannot be rebuilt from the fact journal; localStorage saves have no version.

All sources below were opened ("read") unless marked "snippet only". Dates as shown on the page.

---

## 1. One authoritative simulation; presentation is a shell; client sends intents

Sources
- Gary Bernhardt, "Functional Core, Imperative Shell" (Destroy All Software screencast), 2012-07-12, https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell (read: description page, not the video). Pure core computes from values; the shell does I/O, acts on values the core returns, and has few conditionals; pure core is testable without doubles.
- Gary Bernhardt, "Boundaries" talk, SCNA 2012, https://www.destroyallsoftware.com/talks/boundaries (read: description). Simple values as the boundaries between subsystems.
- Gabriel Gambetta, "Fast-Paced Multiplayer (Part I): Client-Server Game Architecture", undated, https://www.gabrielgambetta.com/client-server-game-architecture.html (read). Server alone holds game state; clients are viewers that send "inputs (key presses, commands)", e.g. "I want to move one square to the right"; "don't trust the player"; "you don't trust the client with the health of the player".
- Gambetta, Part II "Client-Side Prediction and Server Reconciliation", undated, https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html (read). With a deterministic sim the client may predict locally, but inputs carry sequence numbers and the authority's state wins; client replays unacknowledged inputs.
- Robert Nystrom, Game Programming Patterns, "Command" chapter (© 2009-2021), mirror at https://aghardeshir.github.io/game-programming-patterns/html/command.html (read). Input handling returns command objects instead of calling actions; same commands from AI/demo; serializable commands enable networking and replay.
- Timothy Ford, "'Overwatch' Gameplay Architecture and Netcode", GDC 2017, https://gdcvault.com/play/1024001 (read: abstract only). ECS to curb complexity; networked simulation uses determinism for responsiveness/precision. The talk body was not read.
- Bevy example "Run physics in a fixed timestep", https://bevy.org/examples/movement/physics-in-fixed-timestep/ (read, current Bevy site). Separate the physics position from the visual Transform ("merely a visual representation"); accumulate input before the fixed loop; interpolate rendered transform after it.

Recommendation for this project
- The Rust core is the only owner of game state (body, wallet, lifts, repair, items, flight, combat). The page is the imperative shell: it reads input, turns it into intents (Move{dir}, Buy{item}, UseLift{id}, Repair{part}), sends them to the core, and renders the core's returned snapshot.
- The core never accepts a position/state from the page, only intents; it validates them (reach, cost, cooldown) and is the one place rules live.
- Good: page JS calls `core.apply(intent)` and draws `core.snapshot()`; tests run the core headless.
- Bad: page computes `player.pos += v*dt` and calls `core.setPosition(pos)`; core takes it as truth (exactly Gambetta's "trust the client with health" anti-pattern).

## 2. Determinism, fixed timestep, replay from inputs + seed, event sourcing

Sources
- Glenn Fiedler, "Fix Your Timestep!", 2004-06-10, https://gafferongames.com/post/fix_your_timestep/ (read). Sim behaviour depends on dt passed in; "the renderer produces time and the simulation consumes it in discrete dt sized steps"; accumulator; render interpolates by alpha = remainder/dt; only fully fixed dt gives "exact reproducibility ... given the same inputs"; clamp steps per frame to avoid spiral of death.
- Glenn Fiedler, "Deterministic Lockstep", 2014-11-29, https://gafferongames.com/post/deterministic_lockstep/ (read). Send only inputs; determinism = same initial condition + same inputs -> bit-identical result; fixed dt is a precondition; seed RNG deterministically; floats can differ across compilers/builds.
- Riot (Rick Hoskinson), "Determinism in League of Legends: Introduction", undated (project milestones 2016-2017), https://technology.riotgames.com/node/67 (read). Recording = "complete record of the inputs, match settings, and configurations"; replay restores exact earlier state (Chronobreak); origin was a tool needing "fast, repeatable tests driven from a set of recordable inputs".
- Riot, "Determinism in League of Legends: Implementation", undated, https://technology.riotgames.com/node/68 (read). Record inputs per frame in arrival order; unify six clocks into one; one seeded PRNG with seed in the recording; end-of-frame validation for nondeterministic values. Note: they kept variable dt for delivery reasons and hoped to move to fixed step later.
- Factorio, "Friday Facts #47 - CRC fun", 2014-08-15, https://cf-www.factorio.com/blog/post/fff-47 (read). Debug mode CRCs the whole map every tick during replay; mismatch identifies the first desync tick; binary-diff saves from that tick.
- Factorio, "Friday Facts #340 - Deep desyncs", 2020-03-27, https://factorio.com/blog/post/fff-340 (read). Desync from a cached value that was not saved: state not in the save diverges after reload.
- Martin Fowler, "Event Sourcing", 2005-12-12, https://martinfowler.com/eaaDev/EventSourcing.html (read). Capture all changes as events; complete rebuild, temporal query, event replay; snapshots as cache ("purely derivable from the event log"); gateways disabled during replay; log external query responses.

Recommendation
- Core advances only in fixed ticks (e.g. 60 Hz) with an accumulator in the page; render interpolates. dt never enters the core as a free variable.
- Journal = seed + core version + ordered (tick, intent) list. Every piece of game state must be derivable from it; anything cached must be either saved or recomputable (FFF #340 lesson).
- Test: replay a recorded journal and compare a state hash per tick (Factorio CRC approach) and the final hash against a golden value.
- Good: `for each tick: core.step(intents_for_tick)`; `hash(state)` checked in CI from recorded journals.
- Bad: `core.update(performance.now() - last)`; part of state mutated by page code outside the journal, so replay reproduces only half the world.

## 3. Save versioning and migration

Sources
- pret/pokeemerald wiki, "How to Support Savefile Backwards Compatibility" (Feb 2023, edited 2024-01-24), https://github.com/pret/pokeemerald/wiki/How-to-Support-Savefile-Backwards-Compatibility (read). Version field at start; freeze old structs as `_v0` snapshots; detect "outdated" rather than "corrupt"; migration function per version step; ID remap tables; "make a new save version at least every time you release with any changes".
- Factorio Lua API docs, "Migrations" (docs v2.1.27), https://lua-api.factorio.com/latest/auxiliary/migrations.html (read). Migration files sorted by name; each save records which migrations were applied; data renames vs state-fix scripts.
- version-migrate crate docs (0.20.0), https://docs.rs/crate/version-migrate/0.20.0 (read). Envelope `{"version":..., "data":...}`; one type per version; chain V1 -> V2 -> Domain; "All schema changes and migration logic must be explicitly coded and testable"; domain unaware of persistence versions.
- Unity Manual, script serialization best practices (6000.7), https://docs.unity.com/en-us/engine/6000.7/manual/programming-environment/code-reload-serialization/script-serialization/best-practices (read). Serialize the smallest set of data; "Never have Unity serialize duplicate data or cached data"; rename with FormerlySerializedAs. No version-field guidance on that page.

Recommendation
- Save = `{schema: N, coreVersion, seed, journal or snapshot}`; the core (Rust, serde) owns (de)serialization; loader runs migrations N->N+1 in order; unknown/newer version -> refuse with message, never silently reset.
- Keep a fixture save per released schema and a test that loads each through the migration chain.
- Good: frozen `SaveV1` type + `fn v1_to_v2`; fixtures in repo.
- Bad: `JSON.parse(localStorage.x)` then `obj.wallet ?? 0` defaults scattered in page code; saving derived/cached values (two wallets) that can disagree on load.

## 4. Incremental migration of logic from page into core

Sources
- Martin Fowler, "Strangler Fig", 2024-08-22, https://www.martinfowler.com/bliki/StranglerFigApplication.html (read). Gradual modernization over rewrite; transitional architecture is worth its cost; find seams; full rewrites "go down in flames most of the time".
- Martin Fowler, "Branch By Abstraction", 2014-01-07, https://www.martinfowler.com/bliki/BranchByAbstraction.html (read). Add abstraction over current implementation, move callers to it, build new implementation behind it, switch per caller, delete the old one; "Ensure that the system builds and runs correctly at all times".
- Danilo Sato (martinfowler.com), "Parallel Change", 2014-05-13, https://www.martinfowler.com/bliki/ParallelChange.html (read). Expand -> migrate -> contract; skipping contract leaves you "worse ... than you started".

Recommendation
- One subsystem per step (wallet first: it is a conservation invariant and has two copies; then lifts, repair, player body). For each: (1) put a JS facade (`Wallet`) in front of the page's current code; (2) implement it in the core behind the same facade; (3) run both in shadow and assert equality in dev; (4) switch; (5) delete the JS copy and the facade's old branch (contract). Track remaining JS-owned state as a list in the architecture doc so "done" is checkable.
- Good: each PR moves one subsystem and deletes its JS state in the same or next PR.
- Bad: core wallet added while JS wallet stays "for now" (current state: two wallets) — an expand with no contract.

## 5. Money/resource conservation as a tested invariant

Sources
- Modern Treasury (Lucas Rocha), "Accounting for Developers, Part I", updated 2025-08-13, https://www.moderntreasury.com/journal/accounting-for-developers-part-i (read). Every transaction records where money came from and where it went; record immutable entries and derive balances instead of mutating balances; imbalance means "the system created or lost money out of nothing".
- Google Android Developers Blog (Damien Mabin), "Virtual currency sources and sinks", 2015-10-23, https://android-developers.googleblog.com/2015/10/virtual-currency-sources-and-sinks.html?hl=en (read). Model the economy as sources (earn) and sinks (spend); track both curves; avoid inflation.
- proptest book, https://proptest-rs.github.io/proptest/print.html (read first 100k chars). Properties over generated inputs; shrinking to minimal failing case; commit `proptest-regressions`; `proptest-state-machine` runs random transition sequences against a reference model with `check_invariants` after every transition.

Recommendation
- One ledger in the core: every credit/debit is a posting between named accounts (player, shop, world:source:<kind>, world:sink:<kind>); balance = sum of postings. Invariant: sum over all accounts = 0 after every tick; player balance never negative; only listed sources mint.
- proptest state-machine test: random intent sequences (buy, sell, repair, lift fare, loot) -> check invariants each step; regression seeds committed.
- Good: `ledger.transfer(from, to, amount, reason)` only.
- Bad: `wallet += reward` in page JS and `core.money -= price` in Rust with no common record.

## 6. Single source for constants / metrics

Sources
- Kevin Gabeci, "Tune Data, Not Code: Keeping Game Balance in JSON", SoloDevStack, 2026-08-10, https://solodevstack.com/blog/tuning-data-not-code-game-balance-json (read). Balance values in data files loaded at runtime; the game and a headless test harness load the same file; a validator that loads every file and fails loudly is "not optional".
- Joel Davis, "Tweakable Constants", GameDev.net, 2010-01-19, https://gamedev.net/tutorials/programming/general-and-gameplay-programming/tweakable-constants-r2731 (read). Counterpoint: for coder-only values, keep them in code with hot reload; external data files pay off when designers/modders tune.
- Unity serialization best practices (above): never store duplicate or cached data; share data rather than copying it.
- UMBC course notes "Data Driven Design", https://userpages.cs.umbc.edu/olano/class/493-25-2/ddd.md.html (read; undated, unsigned). Tuning is driven by logged metrics and spreadsheet models; stat changes ripple. Weak on the "single file" point.

Recommendation
- Constants (prices, speeds, lift costs, repair rates, tick rate) live once: either a Rust `const`/config module exported to JS via wasm-bindgen, or a data file (TOML/JSON) loaded by the core and read by tests. The page never redefines a gameplay number; it asks the core.
- A validation test loads the config and checks ranges and references; docs cite constants by name, not by value.
- Good: `core.config().lift_fare` used by page, tests, and docs generator.
- Bad: `const LIFT_FARE = 5` in JS and `LIFT_FARE: u32 = 5` in Rust and "5 credits" in a markdown doc.

---

## Gaps / caveats
- Overwatch talk: only the GDC Vault abstract was read; claims about its ECS details are not sourced here.
- Bernhardt: only the screencast/talk description pages were read, not the videos.
- Floating point: Fiedler warns cross-compiler/platform float differences break bit-exactness; for a WASM core this is narrower (WASM float semantics are mostly specified) but this was NOT researched here; treat as an open question (check NaN handling and any use of f32 transcendental functions from different libm builds).
- No source found/opened that applies double-entry specifically inside a game client; the ledger recommendation combines fintech practice with game sources/sinks.
