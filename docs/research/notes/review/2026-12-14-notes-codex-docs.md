# Audit of Codex documentation and process changes, branch codex/hangar-architecture

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/review/notes/2026-12-14-codex-docs.md`. The project review of 14 December: findings, solutions, the plan, the vision analysis, and working notes. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Audit of Codex documentation and process changes, branch codex/hangar-architecture (полный текст)

Date: 2026-12-14. Reviewer: Claude (read-only). Clone: /home/claude/audit-codex, HEAD 1bc0131,
compared with origin/main d376da1. Nothing in the repository was changed; only read-only `gh api` GETs.
Line numbers are for the files at HEAD 1bc0131 unless marked `main:`.

Note: PR #10 (codex/hangar-architecture, head 1bc0131, draft, base codex/day-one-learning) now
exists, opened 2026-12-14T15:20:49Z by account another-worlds. The brief said "no PR yet"; that
is out of date.

## (a) Register of files

Every file below was read in full at HEAD (whole file) and its diff against main was read.

| Path | Read in full | Lines | Commit(s) that changed it |
| --- | --- | --- | --- |
| AGENTS.md | yes | 171 | 5db02c8 (+10/-2) |
| CODEX.md | yes (long lines checked; cut at 400 chars only in §§4–7 tail lines, which are not changed) | 139 | 5db02c8, 1bc0131 |
| .github/pull_request_template.md | yes | 44 | 5db02c8 |
| .github/workflows/ci.yml | yes | 91 | 1e48e7f, b07ecab, 5db02c8 |
| apps/greybox/README.md | yes | 111 | 9a15a6d, 5db02c8 |
| docs/README.md | yes | 90 | 5db02c8, 1bc0131 |
| docs/decisions/README.md | yes | 36 | 1e48e7f, b07ecab, 5db02c8, 1bc0131 |
| docs/decisions/0017-workshop-inventory.md | yes | 45 | dafaa34 (PR #3) |
| docs/decisions/0021-day-one-seamless-route.md | yes | 55 | 1e48e7f |
| docs/decisions/0022-combat-on-the-day-one-route.md | yes | 49 | b07ecab |
| docs/decisions/0023-playability-evidence.md | yes | 42 | 5db02c8 |
| docs/decisions/0024-hangar-actions-and-assembly.md | yes | 90 | 1bc0131 |
| docs/decisions/0025-city-scale-location-frames.md | yes | 83 | 1bc0131 |
| docs/design/README.md | yes | 12 | 5db02c8, 1bc0131 |
| docs/design/first-day-learning.md | yes | 68 | 5db02c8, 1bc0131 |
| docs/design/hangar-and-orbital-hub.md | yes | 70 | 1bc0131 |
| docs/design/hangar-engine-storyboard.md | yes | 64 | 1bc0131 |
| docs/plans/greybox-end.md | yes | 86 | 5db02c8 |
| docs/research/2026-12-14-hangar-architecture-audit.md | yes | 47 | 1bc0131 |
| docs/research/README.md | yes | 15 | 1bc0131 |
| docs/rules/README.md | yes | 110 | 5db02c8 |
| docs/rules/playability.md | yes | 57 | 5db02c8 |
| docs/tasks/README.md | yes | 69 | 5db02c8 |
| docs/vision.md | yes | 104 | 5db02c8 |
| PR bodies #3, #4, #6, #7, #8, #9, #10 | yes | — | — |
| ADR 0018 on origin/codex/hangar-sandboxes | first 15 lines + grep for links | — | PR #4 |

Also read for comparison (in full): rules/world.md, rules/body.md, ADR 0001, 0003, 0004, 0020;
briefs tasks/2026-12-14-codex-stage-a.md and -stage-b.md (identical on main and branch);
ADR 0019 lines 40–70; overnight brief lines 45–60; checkpoints.md by grep only; route.mjs lines 1–70;
measure.mjs diff and tail; learning.browser.mjs head and tail; day1.html by grep around HUD,
V key, wallet. Not read: the rest of day1.html, the Rust sources beyond constants, debug/*,
learning.mjs, learning.css, CLAUDE.md, the Claude Docs pages (not opened).

check-docs: `node scripts/check-docs.mjs` at HEAD prints "the map is complete and every relative
link resolves", exit 0. It strips `#anchors` (scripts/check-docs.mjs:47), and it does not check ADR
status lines, index status vs file status, or number gaps.

CI on 1bc0131 and 5db02c8: test, wasm, greybox, docs, day-one-route all success (check-runs API).

## Commit authorship (git show --format=fuller)

| Commit | Author / committer | Date | Note |
| --- | --- | --- | --- |
| dafaa34 | another-worlds <36479719+another-worlds@users.noreply.github.com> (both) | 2026-12-13 07:33 +0500 | PR #3 work, under Alex's GitHub identity, not Codex |
| dcdc007 | Алексей Егоршев <(локальный автор git на компьютере Лёши)> (both) | 2026-12-14 16:23:29 +0500 | Merge of origin/main (d376da1) into codex/greybox-stage-a; parents dafaa34, d376da1; diff vs second parent shows only PR #3's files, so a clean merge with no hand resolution. Email is a local default identity on a host named STP. Git data cannot tell whether Alex or a local Codex session on Alex's machine ran it. |
| 1e48e7f, b07ecab, a4c83f6, 9a15a6d, 5db02c8, 1bc0131 | Codex <codex@openai.com> (both) | 2026-12-14 16:44–20:19 +0500 | The +0500 zone matches Alex's machine; the explicit Codex identity begins at 1e48e7f, before the CODEX.md authorship note (1bc0131). |

All seven PRs are opened by the GitHub account another-worlds. PR #10 says "Автор изменений: Codex".
Merging main into the feature branch (not a rebase) differs from AGENTS.md:141–142 ("rebase on the newest main").

## (b) Findings

### High

H1. Source of truth now has more conflicting policies, and one points to no place.
- AGENTS.md:19–21 "The doc is the source of truth for the vision"; AGENTS.md:31–32 "Claude pages are only full versions"; new AGENTS.md:22–23 "When the vision summary is under revision, use Alex's latest product decisions".
- docs/README.md:74–76 and ADR 0019:51–52: the repository wins for agents.
- docs/rules/README.md:6–7: rule files win.
- vision.md:3, 10–12 (Codex, 5db02c8): now "historical summary", the sentence "The page is the source of truth … If they differ, ask Alex" was deleted and replaced with "Alex's latest product decisions govern the revision".
- CODEX.md:25–26: "Выжимка видения устарела. Для фактов о реализации сверять активный план и код"; CODEX.md:39 still names the Claude page as the source for "why".
- Why: "Alex's latest product decisions" are recorded nowhere in the repository, so an agent has no place to read them; AGENTS.md:36 still sends agents to vision.md for "what the game is", which is now marked historical.

H2. A "proposed" rule group is made mandatory for every agent.
- rules/README.md:37 and playability.md:3 say PLAY is proposed; ADR 0023:3 proposed; ADR 0020:35–36 says a new group needs Alex's decision.
- Yet AGENTS.md:52–54, AGENTS.md:57, pull_request_template.md:15 and 24–28, tasks/README.md:28–29 require PLAY for every player-facing change.
- Why: on merge of #9 the binding agent file enforces a rule that its own index says is not accepted; status and force disagree.

H3. Next-stage architecture is proposed before the A/B stage gate closes.
- greybox-end.md:72–80: exit criteria (frame budget, new player without hints, "a recorded decision afterwards: what the stage proved and what comes next") are all unchecked; PR #6 and #7 bodies say frame budget and new-player runs are still open.
- ADR 0024, 0025, design/hangar-and-orbital-hub.md and the storyboard design the next stage (hangar, city-scale district, planet datum) with no plan in plans/, no checkpoint row, no brief in tasks/ (ADR 0019 item 7, decisions/0019:53–54: "a checkpoint names its plan in plans/").
- Why: the project's own stage logic (stage → evidence → recorded decision → next stage) is skipped; ADRs are used as design proposals ahead of a task.

H4. Two money ledgers live in one scene, and the new hangar ADR declares "one writer" while keeping two.
- day1.html:484 `S = {wallet: 600 …}` in JS, shown in the HUD (day1.html:3535); day1.html:2726 shows Rust `yardView.state.credits` ("На рынке"), workshop.rs:321 starts credits at 125.
- research audit:14 acknowledges the JS power/wallet state; ADR 0024:19–28 "One writer" but "The legacy first-day power sequence stays an explicit integration dependency until its owning rule is migrated" — no owner, no date, wallet not named.
- Why: ADR 0001 (view never owns world state) and ADR 0004 (every change a fact) are broken for the wallet and power repair, and the player sees two balances.

H5. BODY-3: Codex added new screen-space HTML readouts and claims BODY-3 holds.
- day1.html:3495–3511 (combatReadout, flightReadout) are new (not on main) and are written into the HTML `#metrics` panel (day1.html:3536); body.md:49–50 asks that every interface refer to a carrier in the core.
- PR #7 body says the visor carries the interface; no route or browser check covers BODY-3 (route.mjs:17–22 checks BODY-1, WORLD-1, WORLD-2, WORLD-4 only).
- Why: a rule marked "accepted" is broken further while the PR text says it is satisfied.

### Medium

M1. Ownership: Codex edited shared files outside its own notes without a brief that allows it.
- vision.md (5db02c8): status changed to historical, source sentence removed. No brief in docs/tasks covers it; the only basis is a note in Codex's own file (CODEX.md:25). PR #9 discloses "Старый обзор видения помечен историческим" but its quoted request is about permanent rules, not the vision.
- plans/greybox-end.md:13–20, 40: Claude's plan gets a Codex "Implementation tracking" section and a rewritten sentence; AGENTS.md:67–68 gives stages/statuses to Claude.
- docs/rules/README.md:108–110: replaced Claude's sentence about checks, besides adding PLAY. Stage-A brief:61 forbids docs/rules/ and AGENTS.md; PR #9 has no brief file, only a quoted chat request.
- AGENTS.md and .github/ changes are allowed by AGENTS.md:153 only "in a task about them"; PR #9 declares them as hot spots (good), but the task is a chat quote, not a brief.
- Why: the "who may edit what" rules (AGENTS.md:13, 67–68, 153) depend on briefs, and three of the six Codex PRs (#8, #9, #10) have no brief in docs/tasks (tasks/README.md:9–11 lists only overnight, A, B).

M2. AGENTS.md:103 "CI runs the same commands" is no longer true.
- ci.yml:52–81 add the WASM route, the combat route and a Chromium run; none is in AGENTS.md:105–113 or pull_request_template.md:32–36.
- The route command is documented only in PR #6/#7 handoffs; apps/greybox/README.md:85–91 documents the browser run but not CASCADE_ROUTE.
- Why: an agent running the listed checks locally will pass and then fail in CI.

M3. "Accepted by Alex" asserted by the agent whose work is accepted, with no record.
- design/README.md:11 "Alex's accepted direction", hangar-and-orbital-hub.md:3, ADR 0024:3–4, ADR 0025:3–4, PR #10 "Продуктовое направление принял Алекс". No quote or link to Alex's words in the repo; PR #10 quotes only the request for a re-audit and storyboard.
- Why: by ADR 0019:53 "Alex's word" tops the order of authority, so an unrecorded claim of it carries the most weight.

M4. ADR 0018 and PR #4 left dangling.
- decisions/README.md:7–9 removed the reservation of 0017/0018 and says 0021 replaces 0018; ADR 0021:3–4 "Replaces the 0018 proposal".
- PR #4 is still open (base codex/workshop-core); 0018 on its branch still says "proposed for the overnight assignment" and links ../codex/overnight-2026-12-12.md (line 54), which does not exist; it does not point to 0021 (decisions/README.md:4–5 requires a superseded ADR to point to the newer one).
- Why: if #4 merges, 0018 lands without an index row and check-docs fails; readers of 0021 cannot open 0018 on main.

M5. Stack depth and PR scope.
- Chain #3 ← #6 ← #7 ← #8 ← #9 ← #10 (six levels; #4 also on #3), all draft except #3/#4, nothing merged.
- PR #9 mixes a game feature (help module, CI browser job) with a change to the rules system (PLAY, AGENTS.md, PR template, brief format, vision status).
- Why: ADR 0016 and AGENTS.md:135–137 ask for small, single-purpose PRs from newest main; a rules change is gated behind five unmerged feature PRs.

M6. Rule checks do not match the rule text, and thresholds stay outside the rules.
- world.md:17–19 WORLD-1 check = frame hitch threshold + artificial loading delay; route.mjs:21 checks only that `#start` is hidden (the `#fade` and `#blackout` overlays exist at day1.html:83, 96).
- WORLD-2 speed limits are hard-coded in route.mjs:62–63 (55, 25, 24500 m/s) and day_one.rs:32–33, 45; world.md:30–31 says v_max with no value.
- playability.md:53 "Declared playtest targets are local to the brief" — PLAY has no thresholds by design.
- Why: the "rules have no thresholds" finding is not closed and the de-facto thresholds live in code only.

M7. WORLD-4 simplification is not marked in code.
- ADR 0021:14–16 declares the city a tangent-plane patch, "an explicit greybox approximation"; world.md:58–60 requires "an explicit mark in the code and in the description". No such comment found in day1.html or day_one.rs (grep for tangent/approx/flat).
- Codex's own audit:18–19 finds the dock 469 m off the ring and the city origin 0.94 m below the sphere.
- Why: the rule's escape hatch needs the code mark; the measured gaps show "one world" is not yet one geometry.

M8. Help under EX-1 carries game objectives.
- ADR 0023:23–27 and playability.md:25–27 place the help in the system menu under EX-1; rules/README.md:62–64 defines EX-1 as settings, keys, accessibility, quitting. The help shows the current task (PR #9 "Справка показывает текущий шаг").
- Why: objective guidance falls under BODY-3 (needs a carrier), so EX-1 is being widened without an ADR for a new exception (rules/README.md:59–60).

M9. Research folder misused.
- research/README.md:3–6 defines research as industry-practice reviews with a full Claude page; the hangar audit is a code audit with "local audit by Codex" in the page column (research/README.md:15), and the map lists it under "Как устроена игра" (docs/README.md:31).
- Why: the folder's contract (archive of external practice) blurs; status vocabulary also drifts from ADR 0019:44 (draft/accepted/frozen/retired/superseded) to "evidence review", "discussion proposal", "historical summary".

### Low

L1. PLAY rules lack "Exceptions" lines (ADR 0020:31; docs/README.md:64 promises both), lack Russian names (docs/README.md:10–11), and index names differ from headings (rules/README.md:49–52 "Lesson and recovery" vs playability.md:9 "Test the intended lesson"; "Discoverable help" vs "Put help where players can find it"). File name playability.md breaks the body/world/depth pattern.
L2. rules/README.md:3 status line still lists BODY, WORLD, DEPTH only.
L3. tasks/README.md:21–22 and 45 list rule codes without PLAY, unlike AGENTS.md:57 and the PR template.
L4. ADR index format: 0021–0023 "proposed", 0024–0025 "proposed by Codex", no dates (decisions/README.md:32–36), unlike "accepted, date" rows.
L5. Anchor `../rules/README.md#exceptions` (ADR 0022:45) does not match the heading "Exceptions (Исключения)"; check-docs ignores anchors.
L6. "B-12" (Latin) in first-day-learning.md (4×), storyboard (5×), audit (2×) vs "Б-12" in module-depth, docs/README, glossary.
L7. apps/greybox/README.md: Files table (43–50) omits route.mjs, learning.*, debug/; line 83 "Escape opens the reference" vs line 95 "Esc to free the mouse"; line 97 and day1.html:78 "V to switch the view in flight" while V now changes the navigation scale (day1.html:2991–2993); Tests section (107–111) stale.
L8. ci.yml:62–66 downloads wasm-bindgen with curl and no checksum; ci.yml:79 installs playwright-core from npm with no lockfile; AGENTS.md:92 says checks need no internet.
L9. ADR 0023:20–21 says keep the design proposal outside the vision summary, while the same commit edits vision.md's status.
L10. CODEX.md internal drift: 18 and 42 send to checkpoints.md, 25–26 to the plan and code; 131 still pins base fb50775; 39 still "document did not open".
L11. Frozen DEPTH used as basis: ADR 0024:88–89, playability.md:40, storyboard:49 build on the frozen draft (AGENTS.md:42–44; stage-A brief:38 "не опирайся на них").

## (c) Closure of earlier findings

| # | Finding | Status | Evidence |
| --- | --- | --- | --- |
| 3 | BODY-1 outside camera in flight (V key) | closed in code; labels stale | main:day1.html:2688 toggled `S.view` in/out; HEAD day1.html:2991–2993 V now changes `navScale`; route.mjs:18 asserts eye = head every tick, negative test route.mjs:50. Stale labels: day1.html:78 «V вид в полёте», README.md:97 |
| 5 | Stage-A brief too big | not closed | Brief unchanged; stage A came as one 1,434-line commit (1e48e7f); frame budget and new-player criteria still open (PR #6 body) |
| 6 | Greybox CI never fails; core never loaded | mostly closed | ci.yml:52–81 builds WASM and runs route with real core; route uses node:assert, an uncaught throw exits non-zero; CI green on 1bc0131. Plain `greybox` job still only loads the page (ci.yml:46–50); PIXELS count in measure.mjs:277 still only prints |
| 9 | Stale ADR statuses 0008/0014/0015 | not closed | decisions/README.md:26–27 "see the file"; 0014/0015 have no Status line; 0008 "accepted in branch …" |
| 11 | checkpoints.md stale | not closed; partly worse | checkpoints.md:56 says stages "proposed"; greybox-end.md:3 "active plan"; new tracking section greybox-end.md:13–20 adds a second status place |
| 12 | Broken link in PR #3/#4 bodies and ADR 0018 | not closed | PR #3 and #4 bodies still link docs/codex/overnight-2026-12-12.md; 0018:54 too. New PRs #6/#7 link docs/tasks correctly |
| 13 | ADR numbering conflicts | partly closed | 0017 indexed, 0021–0025 sequential, no collisions across all remote branches, check-docs passes; 0018 still alive on open PR #4 with no row (M4) |
| 14 | PR chain on unmerged #3 | made worse | six-level chain #3←#6←#7←#8←#9←#10 |
| 15 | Three money systems | made worse, acknowledged | Rust workshop credits (125) now beside JS wallet (600) in Day One; audit:14 notes it; ADR 0024 defers |
| 17 | BODY-3 HTML overlays | made worse | new flightReadout/combatReadout in HTML #metrics (H5) |
| 18 | Four source-of-truth policies | made worse | three more clauses: AGENTS.md:22–23, vision.md:10–12, CODEX.md:25–26 (H1) |
| new | Checkpoint ownership contradictory (AGENTS:122/126,143–148 vs overnight:54, stage-a:61) | not closed, not worsened | Codex did not touch checkpoints.md; AGENTS.md:126 and 147–148 unchanged |
| new | Rules have no thresholds | not closed; PLAY adds four more | world.md:17; greybox-end.md:8, 76; playability.md:53; thresholds in route.mjs only (M6) |
| new | Hand-over format duplicated | not closed, not worsened | tasks/README.md:59–69, CODEX.md §6 table, overnight:75; AGENTS.md:158–162 only points (good) |
| new | CODEX.md stale (fb50775) | not closed | CODEX.md:131; two dated notes added (25–33) but §§2, 7 not refreshed |

## (d) What Codex did well

- Rule-named route checks with negative tests (route.mjs:17–57), real WASM core in CI, all green; this is the first time BODY-1/WORLD-1/2/4 run as tests.
- ADR 0021 does what the stage-A brief asked (replace 0018 with the next free number).
- Index and map kept in step; check-docs passes; no ADR number collisions.
- Honest limits: audit "Gaps in this review" (audit:39–47), ADR "Alternatives and limits", PR bodies list unverified items and test-environment caveats; measured geometry gaps (469 m, 0.94 m).
- Respected hot spots: did not touch checkpoints.md, CLAUDE.md or ADR 0016; PR #9 put help in a separate module to keep day1.html with the A/B PRs (ADR 0023:23–27); hot spots declared in PR bodies.
- Authorship consistent with CODEX.md:30–33: "Author: Codex" in ADR 0023–0025 and new design docs, dated "Codex review note" additions in existing docs.
- PR bodies follow the template, quote Alex's words, and the new links point to docs/tasks (not the old docs/codex path).
