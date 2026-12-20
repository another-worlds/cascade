# Audit of Codex code on branch codex/hangar-architecture (head 1bc0131, base origin/main d376da1)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/review/notes/2026-12-14-codex-code.md`. The project review of 14 December: findings, solutions, the plan, the vision analysis, and working notes. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Audit of Codex code on branch codex/hangar-architecture (head 1bc0131, base origin/main d376da1) (полный текст)

Read-only audit, 2026-12-14. Clone: /home/claude/audit-codex. Nothing in the repo was changed or pushed.
Probe tests were written only in a throwaway clone at /tmp/scratch/repo (not the audited clone).

Stack: dafaa34 (PR #3 workshop core), merge dcdc007, 1e48e7f (#6 stage A), b07ecab (#7 stage B),
a4c83f6 (small fix), 9a15a6d (#8 debugger), 5db02c8 (#9 help/PLAY rules), 1bc0131 (hangar docs).
42 files, +4319 / -145.

## (a) File register

| Path | Read in full | Lines |
| --- | --- | --- |
| crates/cascade-core/src/day_one.rs | yes | 645 |
| crates/cascade-core/src/workshop.rs | yes | 819 |
| crates/cascade-core/src/lib.rs | yes (+3) | 50 |
| crates/cascade-core/tests/day_one.rs | yes | 226 |
| crates/cascade-core/tests/workshop.rs | yes | 140 |
| crates/cascade-web/src/lib.rs | diff only (+2) | 151 |
| crates/cascade-web/src/workshop.rs | yes | 142 |
| apps/greybox/route.mjs | yes | 338 |
| apps/greybox/learning.mjs | yes | 160 |
| apps/greybox/learning.browser.mjs | yes | 152 |
| apps/greybox/learning.css | yes | 47 |
| apps/greybox/debug/debug.mjs, frame.js, index.html, serve.mjs | yes | 170/69/45/58 |
| apps/greybox/measure.mjs | diff in full + error paths | 278 (+41) |
| apps/greybox/build.sh | yes | 61 (+5) |
| apps/greybox/day1.html | all 20 diff hunks in full (+462/-119) + context: termUse/termAct/lowerShip/updateMechanic (2410-2495), moduleUse/pickUp/drop/install (2286-2330), HUD markup (76-82). NOT the other ~2800 lines. | 3581 |
| .github/workflows/ci.yml | diff in full | +31 |
| docs: ADR 0003, 0004, 0017, 0024 (full), rules body.md/world.md (full), rules README EX list, playability.md head, research audit (full), AGENTS.md (full) | — | — |
| Other docs (ADR 0021/22/23/25, design docs, vision) | status lines only | — |

## Runs

- `cargo fmt --all --check`: OK.
- `cargo clippy --all-targets -- -D warnings` (offline): OK, no warnings.
- `cargo test --all` (offline): 41 tests pass, 0 fail: core unit 4, day_one 3, economy 6, fold 10, market 5, workshop 5, schema up_to_date 1, web live 2, web sim 5.
- `node scripts/check-docs.mjs`: OK.
- `node measure.mjs day1.html <three>` (default mode, no core), run in a scratch clone with an existing three 0.186.1 from another local clone (version matches package.json, nothing installed): exit 0.
- NOT run: measure.mjs in CASCADE_ROUTE mode (route A/B), learning.browser.mjs, debugger, the wasm build. They need the wasm32 target, wasm-bindgen-cli and playwright-core, none installed; installing was out of scope.
- Probe tests (scratch clone only), all confirmed:
  1. `observe_walker` accepts a 10 km jump of the head in one call (core has no body movement model).
  2. Rotor installed in Drive is placed 0.52 m from the bench and 9.43 m from the ship berth.
  3. Soft-lock at the ambush (see H1).
  4. Yard-to-relay voyage takes 111.01 / 110.85 / 110.63 / 110.40 s at dt 1/144, 1/60, 1/30, 1/20; a tick with dt 0.051 is silently ignored.

## Q1. Where does the world live?

Split. The core (DayOne + Workshop) owns: items and their places (incl. Hands), core credits, ship port, voyage position/speed/legs, freight-lift shipment, combat (integrity, cooldowns, blackout, drone), and reach checks. day1.html really drives it through WASM for those.

JS still owns (day1.html `S` at line 487, plus `P`, `held`, `mech`, movers):
- the walking body: position, velocity, collisions, falling (`P`, updatePlayer). Core only mirrors it: `yard.observe(P.pos.x, P.pos.y+EYE, P.pos.z, plat.at)` every frame (day1.html:3316) and before every action (2639). day_one.rs:176-183 accepts any finite head, so all core reach checks trust the JS pose.
- platform/lift/train/doors (`S.plat`, `sendMover`), and the platform height fed into the core as `yard_height`.
- the power repair (S.slot, S.fuse, S.order, S.belt, mech, S.scrap, S.hacked, S.way) and the `fixed()` gate for take-off (day1.html:2937-2941). The core's depart does not know about it.
- a second wallet: `S.wallet = 600` (JS, shown on the HUD, spent at 2429-2430, 2473, 3034) vs core `credits: 125` (workshop.rs:321, shown as "На рынке").
- a second pair of hands: JS `held` (pickUp, 2305-2315) does not check core Hands, so the player can hold a legacy module and a core rotor at once.
- story marks, S.clock, phone calls, `S.flight` flag mirrored from voyage.
- dock readiness: `yard.tick(dt, dock_ready)` where dock_ready = whether the view has streamed the station/ridge (3308-3309). The view gates core motion (the WORLD-1 check example sanctions "transition waits", but it is per-client).

Every core call from day1.html: `new FirstDay()` 3563; `layout` 3565; `view` 2636 (refreshYard); `device` 2635; `position` 2753; `observe` 2639, 3316; `command` 2648 (bench test/service/repair, market buy_at_counter); `put` 2650, 2695; `take` 2687, 2694, 2734, 2740; `load_freight` 2816; `depart_to`/`depart` 2943-2944; `recover_rotor` 3182; `fire` 3199; `tick` 3308; `combat` 2851; `travel` 2961, 3318; `head` 2962. Also the separate `Demo(42)` world (3562) for the purifier.

## Q2. Determinism and project rules

- Floats: day_one.rs is all f64 (positions, speed, elapsed, timers, cooldowns, hit cone). Positions in f64 are allowed by ADR 0003 (AGENTS.md principle 3). Time, speed and cooldowns in f64 are not positions; the older Workshop flight uses integer mm and 1 s ticks (workshop.rs:224-229, 764-781), so there are now two flight models, the integer one unused by the page.
- Conserved quantities in workshop.rs are i64, but no checked arithmetic anywhere in workshop.rs or day_one.rs (grep: 0 `checked_`). ADR 0003: "Arithmetic is checked: an overflow refuses the action." e.g. workshop.rs:581-583, 627-628, 690-691, 722-724, 805.
- Money is not conserved: Buy destroys credits (workshop.rs:690-691, no seller), Deliver creates 110 (799-806). `totals()` (389-402) excludes credits, so tests never see it.
- RNG: none used in the new core; no HashMap (Ratings is BTreeMap). Deterministic for a given input and dt sequence.
- Fixed timestep: no. Page dt = min(0.05, wall delta) (day1.html frame()), core tick takes any dt in [0, 0.05] and drops bigger ones (day_one.rs:556-558). Route duration depends on frame rate (probe 4).
- Facts/replay (ADR 0004): Workshop journals each accepted Action and replays (workshop.rs:344-360); tests check replay equality. Combat outcomes are journaled as facts (Fire with target Some/None), which is the right shape. BUT DayOne itself is not replayable or saveable: head, transit (leg, distance, speed), shipment, elapsed, cooldowns, blackout, drone are session state with no journal and no Serialize on DayOne (day_one.rs:97-109); FirstDay has no save(). Replaying the Workshop journal mid-voyage gives `voyage = Some` with no transit, a state from which no action except VoyageEnd is accepted (workshop.rs:641-648). The research audit admits this (shipment progress is session state).
- Panics in WASM: `expect` in tick (day_one.rs:520-523, 527-529, 571-577, 630-634). Guarded by dry runs and by refusing Hold puts during a shipment; I found no reachable panic, but a WASM panic would kill the session.

## Q3. Workshop vs core types — earlier findings

| Earlier finding | Status | Evidence |
| --- | --- | --- |
| Own Id enum (17 items) | Not fixed, grew to 33 | workshop.rs:8-42 |
| Passport.kind = format!("{id:?}") not in Catalog | Not fixed | workshop.rs:210-211; ratings all Label::Vision 190-197 |
| Own Result type | Not fixed; DayOne uses it too | workshop.rs:273; day_one.rs:4 |
| Deliver creates +110 credits from nothing | Not fixed in core; unreachable from FirstDay (DayOne never sends Deliver), still reachable through the exported `Hangar.act` | workshop.rs:799-806; cascade-web/src/workshop.rs:18-21 |
| Lift check skipped when lift:true | Partly fixed: core unchanged (workshop.rs:451), but DayOne only sends lift:true from the freight lift (day_one.rs:356-375, 571-577); take/put always lift:false. `Hangar.act` still accepts raw `{"op":"move",...,"lift":true}` | |
| Parallel world (not World/Fact/Catalog) | By design now: ADR 0024 §1 "The real World and Workshop contracts stay distinct until a dedicated integration decision". Reuses Passport, Stock, Ratings, Level, Axis, Label only. ADRs 0017/0021-0025 all "proposed" | workshop.rs:3 |

## Q4. BODY / WORLD rules

| Earlier finding | Status | Evidence |
| --- | --- | --- |
| Outside camera in flight (V, toggleView) | Fixed | toggleView now cycles HUD map scale (day1.html:2991-2993); updateFlight sets camera = yard.head() (2961-2964); route.mjs:112-114 asserts g.view() leaves the camera; mouse look allowed in flight |
| Install through hull | Not fixed | Rotor in Drive is placed at the bench at the yard, 9.4 m from the ship (day_one.rs:234-236; probe 2); bench Test/Service run on the ship's drive and Cell inside Hull and recharge SuitCell wherever the suit is (workshop.rs:698-726). No line-of-sight in core reach (sphere 2.25 m, day_one.rs:47, 339-343) |
| Mechanic spawns modules | Not fixed (unchanged), and the route now depends on it | day1.html:2468-2471 makeModule; route.mjs:142-144 |
| Fall teleport P.pos.copy(safe) | Fixed (removed); fall speed clamped to 60 m/s, no recovery, "railings protect routes" | diff of updatePlayer (day1.html:3088ff) |
| Held item deleted on takeoff | Fixed | startFlight refuses when `held` (2937-2941); core VoyageStart refuses Hands (workshop.rs:667) |
| HTML overlays | Not fixed, worse | new full-screen `#blackout` div (day1.html:96); flight and combat readouts with `<meter>` in the HTML HUD instead of a visor carrier (combatReadout/flightReadout, day1.html:3495-3511); new help button and dialog (learning.mjs:75-89) with objectives, arguably beyond EX-1 (settings/keys/quit). Toast, hover card, crosshair unchanged |

New BODY/WORLD observations:
- BODY-2/WORLD-4: places are keyed to the ship's port. Bench/Rack/Market items exist only while `state.port == Yard` (day_one.rs:204-233); Market and Freight devices move to the relay when the ship docks there (164, 167). The world location of fixed fixtures depends on where the ship is.
- Good BODY-2: freight lift carries the parcel over 11 s (561-580); manipulator drone carries the interceptor rotor over 8 s (512-524), drawn in the page.
- WORLD-2 for the body is not enforced in the core (probe 1); route.mjs checks it only on yard.head(), which on foot is a copy of the JS pose, so BODY-1 on foot is tautological (route.mjs:65-67). It is meaningful in flight.
- EX-4: blackout regenerates in place (body_generation += 1, same head; workshop.rs:659-665, test day_one.rs:170-179). Acceptable reading of EX-4.
- WORLD-3: help menu does not stop the world (learning.browser.mjs:84-85 checks S.clock advances). The debugger pauses rAF, but it is a dev tool.

## Q5. Tests and CI

- Counts above. Rust tests do not name rule IDs; route.mjs does (BODY-1, WORLD-2, WORLD-4, WORLD-1, BODY-2 at route.mjs:18-21, 57) and self-tests the audit with negative frames (47-53).
- Exit codes: route.mjs throws via assert, so measure.mjs (top-level await) exits non-zero; learning.browser.mjs throws inside try/finally → non-zero; serve.mjs fails at startup on missing files; debug.mjs is interactive (shows the error, no exit code).
- CI job day-one-route (ci.yml +31): installs wasm32 target, downloads wasm-bindgen 0.2.130 by curl without checksum, builds sim2d pkg, builds greybox with PKG, runs measure with CASCADE_ROUTE (real core) for route A and with CASCADE_COMBAT for B, then playwright-core 1.66.0 (npm, no lockfile) in Chromium. The old greybox job still runs measure without a core (init throws, page catches).
- Gaps: no Rust test for BODY-2 executor/visual continuity of items; no test that money is conserved; tests use observe_walker to teleport the walker.

## Q6. Frame / time

Variable dt per frame, no fixed step (page frame(), core tick). simulate() steps 1/60 for tests only. Math.random: 4 uses, all pre-existing spark cosmetics (day1.html:2601-2608), same count as main. Clocks: S.clock (JS story/HUD, only when started), DayOne.elapsed f64 (combat, shipment, drone; ticks even before Start), Workshop.state.elapsed_s u64 (counts 1 s pulses only on Test/VoyageStart/Step), wall time for animation. A voyage of ~111 s draws one second of battery (VoyageStart pulse only).

## Q7. Size vs ADR 0016

ADR 0016: one hour of work or a few hundred lines. Commits: 839, 1299/-135, 899/-71, 2, 401/-20, 606/-17, 372. Only #8 is near the norm. Hot spots touched: day1.html in 4 commits of stacked PRs; ci.yml in 3 (AGENTS.md says workflows "only in a task about them"); AGENTS.md in 5db02c8 (adds PLAY rule family, proposed).

## Q8. Security / hygiene

- serve.mjs: allowlist Map of fixed paths (no traversal possible), GET/HEAD only, binds 127.0.0.1, port arg (0 in tests). Serves dist day1.html (as game.html and scene.html with frame.js injected), three.min.js, pkg, route.mjs, learning.*. Fine.
- window.__greybox (day1.html:3553-3558) ships in the published page and exposes S, P, camera, yard (FirstDay: observe lets anyone move the head and bypass reach), plus test hooks. Acceptable for a single-player greybox; must not survive into anything authoritative.
- WASM exports `Hangar` with raw `act` (any Action, incl. Deliver and lift moves) — unused by pages, bypasses all spatial checks.
- No secrets found in the diff.
- CI: wasm-bindgen tarball and playwright-core fetched without integrity check.

## (b) Findings ranked

High
- H1. Soft-lock at the ambush. With a full but legal hold (pack with Surge + Sample, case with bought Seal, parcel from the relay: 504,900 g of 520,000), recover_rotor fails on capacity ("Превышена грузоподъёмность контейнера"), and the voyage waits at the ambush forever because `ambush` waits until InterceptorRotor is in Hull (day_one.rs:606-613). Player cannot reach the hold from the seat (~7.8 m), cannot put in transit. Confirmed by probe (still waiting after 120 s).
- H2. Day One is not replayable/saveable (ADR 0004): DayOne session state has no journal/serialization; Workshop journal alone cannot rebuild it (day_one.rs:97-109, cascade-web workshop.rs:43-136 has no save).
- H3. World split between JS and core: body, platform, power repair, second wallet (600 vs 125), second hands (`held`), take-off gate `fixed()` live in JS (day1.html:487, 2429-2473, 2305-2315, 2938-2941). ADR 0001 "the world lives in the core" not met; ADR 0024 records the power repair as a "compatibility dependency".
- H4. Install through hull / remote service not fixed: rotor in Drive drawn and serviced at the bench 9.4 m from the ship; Test/Service act on ship and suit remotely (day_one.rs:234-236, 350-351; workshop.rs:698-726).

Medium
- M1. No fixed timestep; float time; outcomes and route length depend on frame rate; dt > 0.05 silently dropped (day_one.rs:556-558).
- M2. No checked arithmetic; money not conserved (Buy burns, Deliver mints) and not covered by totals() (workshop.rs:389-402, 690-691, 799-806).
- M3. HTML overlays grew: #blackout, HUD flight/combat readouts, help button/dialog (BODY-3; only EX-1/EX-2 exempt).
- M4. Fixture/item locations keyed to ship port (day_one.rs:160-174, 204-233).
- M5. Mechanic still conjures modules and the scripted route depends on it (day1.html:2468-2471; route.mjs:142-144).
- M6. Core trusts JS pose: observe_walker accepts teleports (probe 1); BODY-1 on-foot check in route.mjs is tautological.
- M7. PR size far above ADR 0016; hot spots ci.yml/AGENTS.md changed in feature PRs.
- M8. Parallel model retained: own Id (33), own Result, kind not in Catalog, unused integer flight model (Launch/Step/Guide/Dock/Tow) and Deliver as dead code.

Low
- L1. `Hangar.act` export bypasses every spatial check (cascade-web workshop.rs:18-21).
- L2. Float equality gates: `self.yard_height != YARD[1]` (day_one.rs:388), `t.distance == 0.0` (428, 607-610). Works today because values are assigned exactly.
- L3. `depart_to` does not check blackout; if it ever happened during a sentry blackout, `blackout_since` would never clear (tick_encounter returns early without engagement). Not reachable through the page (inputs blocked).
- L4. Stale key hint "V вид в полёте" in day1.html:78 (learning.mjs rewrites only the last text node).
- L5. DayOne.elapsed advances before Start while S.clock does not.
- L6. One voyage of ~111 s costs one second of battery draw.
- L7. CI downloads without checksums; playwright installed without lockfile.

## (c) Earlier findings table

| Finding | Status |
| --- | --- |
| Outside camera in flight (V, toggleView) | Fixed |
| Install through hull | Not fixed |
| Mechanic spawns modules | Not fixed (now load-bearing for the route) |
| Fall teleport P.pos.copy(safe) | Fixed |
| Held item deleted on takeoff | Fixed |
| HTML overlays | Not fixed, worse |
| Own Id enum | Not fixed, grew 17 → 33 |
| Passport.kind not in catalog | Not fixed |
| Own Result type | Not fixed |
| Deliver +110 credits | Not fixed in core; unreachable from page, reachable via Hangar |
| Lift check skipped when lift:true | Partly fixed (gated in DayOne, open in Workshop/Hangar) |

## (d) What is good

- Atomic apply with candidate validation and rollback; refused actions leave state and journal untouched; property tests for stock conservation and replay (tests/workshop.rs:108-125, tests/day_one.rs:67-105, 146-225).
- Spatial gating in DayOne: reach, helm seat, platform down, empty hands for departure, refusal tests for remote actions (tests/day_one.rs:40-65; route.mjs:54-57).
- Executors for long moves: freight lift and manipulator drone, with continuous motion.
- Flight in one coordinate frame with real distances (relay 400 km up, planet radius 6,371 km), camera-relative rendering (drawWorld), streamed station and ridge without loading screens.
- Combat results journaled as facts; no RNG; BTreeMap ratings.
- route.mjs is a real scripted playthrough with rule-named assertions and self-tests of the auditor; CI now runs it with the real core; Chromium test for help, focus and touch layout; debugger bound to localhost with an allowlist.
- Codex's own audit (docs/research/2026-12-14-hangar-architecture-audit.md) and ADR 0024 are candid about the open gaps (JS power state, no line of sight, session-only shipment).
