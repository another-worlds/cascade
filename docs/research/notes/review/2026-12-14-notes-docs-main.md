# Cascade docs audit — origin/main d376da1 (read-only), 2026-12-14

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/review/notes/2026-12-14-docs-main.md`. The project review of 14 December: findings, solutions, the plan, the vision analysis, and working notes. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Cascade docs audit — origin/main d376da1 (read-only), 2026-12-14 (полный текст)

Scope: every .md on main (55 files), .github/pull_request_template.md, both workflows, scripts/check-docs.mjs, PR #3/#4 bodies. Not present on main: docs/decisions/template*, docs/codex/ (renamed to docs/tasks per ADR 0019:65), crates/*/README.md. Extra evidence (read-only GET): PR list, branch list, doc files touched by open PRs #6–#10, code greps in day1.html/index.html/measure.mjs/crates.

## (a) Register

| Path | Lines | Read in full |
| --- | --- | --- |
| .github/pull_request_template.md | 38 | yes |
| .github/workflows/ci.yml | 60 | yes |
| .github/workflows/web.yml | 66 | yes |
| AGENTS.md | 167 | yes |
| CLAUDE.md | 20 | yes |
| CODEX.md | 129 | yes |
| README.md | 86 | yes |
| apps/greybox/README.md | 85 | yes |
| apps/scene3d/README.md | 12 | yes |
| apps/sim2d/README.md | 38 | yes |
| docs/README.md | 86 | yes |
| docs/checkpoints.md | 102 | yes |
| docs/decisions/0001-the-world-lives-in-its-own-core.md | 34 | yes |
| docs/decisions/0002-rust-for-the-core.md | 34 | yes |
| docs/decisions/0003-whole-numbers-and-64-bit-positions.md | 24 | yes |
| docs/decisions/0004-facts-seeds-and-saved-detail.md | 45 | yes |
| docs/decisions/0005-the-passport-is-the-contract.md | 16 | yes |
| docs/decisions/0006-godot-for-the-3d-scene.md | 35 | yes |
| docs/decisions/0007-ratings-by-formula.md | 70 | yes |
| docs/decisions/0008-time-haulage-and-a-market-with-inertia.md | 106 | yes |
| docs/decisions/0009-scale-and-tests-from-day-one.md | 99 | yes |
| docs/decisions/0010-the-greybox-runs-in-the-browser.md | 90 | yes |
| docs/decisions/0011-one-cost-map-for-balance.md | 49 | yes |
| docs/decisions/0012-the-greybox-city-is-procedural-and-cheap.md | 71 | yes |
| docs/decisions/0013-the-first-day-route.md | 71 | yes |
| docs/decisions/0014-keep-the-greybox-frame-light.md | 81 | yes |
| docs/decisions/0015-hide-what-is-behind-the-room-walls.md | 73 | yes |
| docs/decisions/0016-several-agents-in-one-repository.md | 86 | yes |
| docs/decisions/0019-docs-architecture.md | 119 | yes |
| docs/decisions/0020-game-rules-in-the-repository.md | 68 | yes |
| docs/decisions/README.md | 30 | yes |
| docs/design/README.md | 9 | yes |
| docs/design/module-depth.md | 98 | yes |
| docs/glossary.md | 43 | yes |
| docs/lore/README.md | 8 | yes |
| docs/lore/standard-modules.md | 25 | yes |
| docs/plans/README.md | 10 | yes |
| docs/plans/backlog.md | 9 | yes |
| docs/plans/greybox-end.md | 77 | yes |
| docs/research/2026-12-12-ideas.md | 54 | yes |
| docs/research/2026-12-14-depth-in-layers.md | 73 | yes |
| docs/research/2026-12-14-docs-architecture.md | 58 | yes |
| docs/research/2026-12-14-rules-in-the-docs.md | 64 | yes |
| docs/research/2026-12-14-two-rules.md | 77 | yes |
| docs/research/README.md | 14 | yes |
| docs/rules/README.md | 106 | yes |
| docs/rules/body.md | 52 | yes |
| docs/rules/depth.md | 62 | yes |
| docs/rules/examples/README.md | 15 | yes |
| docs/rules/examples/body.md | 40 | yes |
| docs/rules/examples/depth.md | 26 | yes |
| docs/rules/examples/world.md | 35 | yes |
| docs/rules/world.md | 62 | yes |
| docs/tasks/2026-12-12-codex-overnight.md | 79 | yes |
| docs/tasks/2026-12-14-codex-stage-a.md | 75 | yes |
| docs/tasks/2026-12-14-codex-stage-b.md | 58 | yes |
| docs/tasks/README.md | 67 | yes |
| docs/vision.md | 99 | yes |
| scripts/check-docs.mjs | 134 | yes |
| PR #3 body (gh api) | 28 | yes |
| PR #4 body (gh api) | 33 | yes |

## (b) Findings

### A. Source of truth
- HIGH. Vision conflict. AGENTS.md:18-21 and vision.md:5-7 say the Claude page wins for the vision ("if they differ, ask Alex"). docs/README.md:70-72, ADR 0019:49-52 and rules/README.md:6-7 say the repository wins for agents. vision.md lives in the repo but defers to the page, so the two rules collide on exactly the vision file. ADR 0019:53-55 adds a third ordering (Alex > rules > decisions > rest) that does not place the vision at all.
- HIGH. "Show the difference to Alex" can't be done by the agent that needs it most: docs/README.md:86 says Codex does not open pages, and CODEX.md:29 records that the page did not open. The repo has no "synced on <date>/<page version>" field, so no one can detect drift.
- MED. 29 claude.ai links in 16 files point to 12 distinct pages (counts: docs/README 9, checkpoints 3, AGENTS 1, CODEX 1, vision 1, rules/README 1, ADR 0019 1, ADR 0020 1, design/module-depth 1, lore/standard-modules 1, apps/greybox/README 1, each research file 1). docs/README:74-84 lists only 9 pages. Missing: the three build pages in checkpoints:16/53/54 (sim2d, gym, day1); the «Каскад: метанарратив» doc cited in ADR 0011:8, which has no link at all. CLAUDE.md:10 keeps part of Claude's session "thread" in the off-repo vision doc.
- MED. Page/repo identity drift: the pages call ADR 0019 "0017" and ADR 0020 "0017, then 0018" (ADR 0019:6-8, ADR 0020:6-8).

### B. Ownership
- HIGH. checkpoints.md. AGENTS.md:63-64 gives Claude statuses and checkpoints. AGENTS.md:122 (Done means) and :143-144 let any agent change its own row. overnight:54 and stage-a:61 forbid Codex ("статусы ведёт Claude"). So a Codex task that moves a checkpoint cannot meet Done means. In practice, open PR #6 (Codex, stage A) modifies docs/checkpoints.md and AGENTS.md anyway.
- HIGH. Rules. ADR 0020:35-36 and rules/README:54-55,81 say a new group or exception needs Alex plus an ADR. stage-a:61 forbids docs/rules/. Open PR #9 (Codex) adds a PLAY group (status "proposed") and edits AGENTS.md, rules/README.md and vision.md. Ownership is prose only, and nothing (CODEOWNERS, CI) enforces it.
- MED. Who assigns tasks: AGENTS.md:65 "tasks Alex gives them" vs tasks/README:3 "Alex or Claude" (stage A/B briefs are authored by Claude). ADRs: AGENTS:63-64 (Claude) vs :65-67 and :121 (any agent proposes). No one owns syncing ADR status lines after merge; see C.
- LOW. Workflows: AGENTS.md:149 "only in a task about them" vs stage-a:62 "except new route checks".

### C. Lifecycle / status
- HIGH. No single status vocabulary. ADR 0019:46 defines draft/accepted/frozen/retired/superseded. In use: summary (vision:3), index (folder READMEs), "index and the formats" (tasks/README:3), informative (examples), research, "active plan", "living list", "frozen draft", "accepted as a plan" (0011), "accepted in branch" (0008), "accepted on the branch" (0014), "proposed on the branch" (0015), "see the file" (decisions/README:26-27), open/открыто/выполнено (briefs), and checkpoints' own done/next/later/decision needed (checkpoints:3). "superseded" is never used, even for 0006 and 0009 (Godot parts superseded by 0010).
- HIGH. Statuses false vs main. 0008:3 says "accepted in branch" though PR #1 merged on 2026-12-10, and checkpoints:18 says "in main". 0014:3 says "on the branch, waits for go", yet RENDER_HEIGHT and LOD are in day1.html:177,3024. 0015:3 says "proposed on the branch", yet ZONES is at day1.html:3133. The index dodges with "see the file". checkpoints:54 still says "on a branch: a lighter frame (ADR 0014)" and omits 0015. checkpoints:56 says stages "proposed" while plans/README:9 says "active plan". 1.0 is "next" (checkpoints:39) though the schedule at :28 put it in week 1.
- MED. "Never edit an accepted ADR" (decisions/README:4-5; research docs-architecture:34) is broken by 0006:3-5 (status rewritten), 0012:35 ("Update" section) and 0014:74 ("Was:" inline). ADR 0009 got no note even though 0010 changed its decisions 1, 5 and 6.
- MED. "Status line under each title" (ADR 0019:46; docs/README:56) does not hold. glossary.md and checkpoints.md have none. Briefs put status above the H1 (tasks/README:34 template; all 3 briefs line 1). The rule/brief formats don't match the ADR.
- MED. "Frozen" is overloaded. ADR 0019:74 defines it as an idea not yet tested. docs/README:51 uses it for the research archive. The DEPTH unfreeze condition is worded 4 ways (docs/README:49, design/README:9, module-depth:4-5, depth.md:3-4). DEPTH's force is given 3 ways: "strong recommendation, flag conflicts" (ADR 0020:55-56, depth.md:5-6); "do not rely on it" (stage-a:38); "(draft)" vs "frozen draft" (rules/README:48-50 vs :37).
- MED. Plans live outside plans/: checkpoints:68-102 holds the whole «Первый день» v3 plan. "Next steps for the core" (:59-66) duplicates ADR 0007:64-70. ADR 0019:56-57 says a checkpoint names its plan in plans/.

### D. Numbering / identity
- HIGH. ADR numbers have 4 competing rules: "next free after rebase", with 0017/0018 reserved for PRs #3/#4 (decisions/README:7-9); "next free after rebase, renumber if taken", with no reservations (AGENTS:145-146); "from 0017" (overnight:61); "replace ADR 0018 with the next free number" (stage-a:36-37), which releases a number the index still reserves. Reality: open Codex PRs already hold 0021 (#6), 0022 (#7), 0023 (#9), 0024–0025 (#10), none reserved. A Claude ADR on main now takes 0021 by the AGENTS rule and collides. The gap 0017/0018 also makes "next free on main" ambiguous. ADR 0019:93 still says "sixteen records" (there are 18).
- MED. Stage naming. "Stage 1" (checkpoints:20) is an investor schedule mixing tracks 1 and 2. "Stages А/Б" use Cyrillic letters inside English text (greybox-end:1,53,58; plans/README:9; checkpoints:56), while file names say stage-a/stage-b, so a Latin search for "Stage A" finds nothing in docs. "Track" numbers 1–3 vs "this stage" (этап) vs checkpoint numbers 2.x.
- MED. IDs. "EX-n" means exceptions, while examples (the source of "negative tests") carry no IDs (rules/examples/*), so bad examples can't be cited or mapped to tests. Old П/И numbers remain as a mapping table (rules/README:83-95). ADR 0019's title says "nine fixed sections", but decision 1 (:32-34) lists ten (3 files + 7 folders).
- LOW. Two ADR heading styles: "# 0013." vs "# ADR 0013:" (0013:1). Status lines are "Status:" vs "Date: … Status:".

### E. Rules ↔ checks
- HIGH. No rule has an implemented check. Each names a check whose subject doesn't exist:
  - BODY-1 (body.md:18-20): "head position of the body in the core". The core has no body or positions (ADR 0003:3).
  - BODY-2 (:33-35): "every action in the core names an executor entity". No such concept exists.
  - BODY-3 (:49-50): "carrier entity in the core". Doesn't exist.
  - WORLD-1 (world.md:17): "above the set threshold". No threshold anywhere; frame budgets "wait for Alex" (greybox-end:8,67).
  - WORLD-2 (:30-31): "a core test on Δpos ≤ v_max·Δt". v_max is undefined and positions are not in the core.
  - WORLD-3, WORLD-4: none. DEPTH-1: a "time limit the team sets", unset.
  - rules/README:75 says the IDs are used in tests, error messages and comments: grep finds 0 occurrences in crates/, apps/ and .github/.
  - AGENTS:123 "Done means: rules pass their checks" can't be satisfied or falsified. rules/README:105-106 admits this, but AGENTS doesn't.
  - The only existing walk check (measure.mjs CHECK=1, :160) is not run in CI (ci.yml:50 runs without CHECK).
  - The EX-n text check is "later" (research rules-in-the-docs:39).
- MED. No link from rule to test: no table of rule → test file → CI job, and no ID convention enforced. The ADR 0010:50-55 metric tests and greybox/README:82-85 run by hand with Playwright: "join CI with 1.0", which is not started.

### F. Briefs ↔ ADRs ↔ map
- HIGH. Stage A size vs ADR 0016:43-45 and AGENTS:133 ("keep the change small; split a big task"; "an hour or a few hundred lines"). stage-a is steps 1–9 plus route checks plus the PR #4 port plus a frame budget in one task, with a day1.html lock for its whole life (stage-a:64-65). stage-b:49-50 also claims an exclusive day1.html lock while stacked on A. Both briefs order stacking on unmerged branches (stage-a:69-70, stage-b:14) against AGENTS:131/137 ("from newest main", rebase). Reality: a 5-deep stack #3→#6→#7→#8→#9→#10.
- HIGH. DEPTH: stage-a:38 ("не опирайся") contradicts ADR 0020:55-56 and depth.md:5-6 ("strong recommendation, flag conflicts").
- MED. Exit criteria drift. greybox-end:65-71 has 5 criteria. stage-a:45-48 changes them: "budget holds on Alex's PC and a phone" → "measured and recorded"; "mass through loot and cargo" → "market and cargo"; drops "new player without hints"; lists BODY-3/WORLD-3 as applicable (:23-27) but not as checked. The plan has no criterion for BODY-3 or WORLD-3 either.
- MED. The overnight brief is only half-corrected. Rule 3 is fixed (overnight:55-56), but :66 still asks that "каждая открывается сама" with a sandbox index page, which is the separate-pages model that ADR 0020 says broke WORLD-4. It calls itself the "полный текст задания" (:5) yet is edited.
- MED. Brief format ≠ template. tasks/README:13-55 prescribes English headings and "Status: open"; all 3 briefs are Russian with different headings. The template has no hand-over or "hot spots" slots.
- LOW. ADR 0020:40-41 says the PR template has a "Rules touched" line; it has "## Rules and decisions" (template:13). Reachability: every docs/ file is reachable via folder READMEs (check-docs passes). The ADR README is complete. PR #3/#4 bodies link to docs/codex/overnight-2026-12-12.md, which is now a dead path (moved by ADR 0019:65).

### G. Duplication (normative content in several places)
- Hand-over format, 4 places on main plus PR bodies: AGENTS:154-158; tasks/README:57-67; CODEX.md:107-115 (different fields: "base and last verified revisions", "who accepts the remaining decision"); overnight:75. PRs #3/#4 add an ad-hoc "## Handoff" section because the template has none. ADR 0016:83-86 says hand-over was added to AGENTS; ADR 0019:65-66,99 says it moved out. AGENTS keeps a 4-line section with the field list (partial move: CONFIRMED as stale claim).
- Player metrics: ADR 0010:33-36 and greybox/README:76-78 say walk 2.0 and run 4.6, in index.html. glossary:34 points only to index.html. world.md:57-58 and overnight:49 ("real metrics from day1.html"). checkpoints:81 says "character walks faster" (v3). Code: day1.html:130 WALK=2.8, RUN=6.0 vs index.html:101 2.0/4.6. The faster walk has no ADR, and two pages carry different "real metrics", which bears on WORLD-4.
- Roles, 5 places: AGENTS:59-71, README.md:82-86, vision:98-99, CLAUDE:9, CODEX:35-37. CODEX records Alex wanting the agents to be interchangeable.
- Check list, 5 places: AGENTS:101-110, ci.yml, template:26-30 ("measure… if the greybox changed", vs always in AGENTS/CI), overnight:59, CODEX:45-54. ADR 0016:64-66 omits the docs job.
- Status, 2 places: README.md:13-25 is a partial copy of checkpoints (omits 2.3–2.5, 1.2–1.3, 3.4).
- Frozen conditions: 4 wordings (see C). Source-of-truth rule: 6+ places (see A).

### H. Project logic
- HIGH. "The world lives in the core" (AGENTS:75, ADR 0001, vision:37-38, README:6) vs what the docs themselves record. The player body, positions, colliders, doors, metro, lifts, zones and flight live in day1.html (ADR 0013:15-32, 0015:26-39). ADR 0003:3 says positions are not in code; ADR 0012:61-62 says the core doesn't know the city. ADR 0010:80-81 says "only drawing and input are in JavaScript", which is untrue by 0013. AGENTS:78-79 states 64-bit positions as a live principle. BODY and WORLD checks, two-rules:39 and greybox-end:38 assume core-side bodies and positions. The architectural boundary is undocumented: which state is authoritative in the page, and when it moves to the core.
- HIGH. Two roadmaps. ADR 0009:50-59, checkpoints:26-33 and 50-57 have 2.2 kit → 2.3 port → 2.4 zoom → 2.5 first minute → playtest. plans/greybox-end has stages A/B (overnight steps 1–9 / 1–13: market, flight, combat), linked only from 2.4 ("later") while it is the active plan. "Seamless" means cascade LOD zoom in 2.4 (ADR 0009:57-58) but travel streaming in greybox-end:27-43. Nothing says which sequence supersedes.
- HIGH. ADR 0009 still describes the Godot greybox. It says Godot reads passports (:31-34), double-precision Godot in 2.1 (:51-52), the Godot adapter tested against schema (:48-49), and "Godot adapter: checkpoint 2.1" (:96), yet 2.1 is done in the browser (checkpoints:53). CONFIRMED.
- MED. Promises with no implementation: budgets fail CI (ADR 0009:45-47, checkpoints:39); byte-for-byte replay of seed, facts and clock (0009:35-37), while the clock is not in the journal (0008:104-106, 0009:97-98); metric tests in CI (0010:55, 0010:89); a rule-named test failure (0020:42-45); a CI route bot (greybox-end:42-43). greybox-end:35-37 says "the lift and the metro already" stream by distance, but day1.html has no streaming or unloading code.

### I. check-docs.mjs
- Verifies: every folder under docs/ has a README.md (:73-77); every .md is linked from its folder README (:86-90); every subfolder is linked from its parent README (:80-84); relative links in docs/**/*.md, root *.md and the PR template resolve to existing paths (:52-58, :95-100). --pr-body checks 4 template sections but is not wired into CI (ci.yml:52-60), which matches ADR 0019:77-79.
- Misses: anchors (stripped at :47; e.g. stage-a:75 #handing-work-over happens to exist); external links, including all 29 claude.ai links; paths in backticks (stripped at :32; most references in AGENTS and the briefs are backticked); apps/*/README.md, crates and workflow files; status-line presence or vocabulary; index status vs file status (decisions/README "see the file" passes); ADR number uniqueness or reservation; file-name convention (ADR 0019:58-59); rule-ID uniqueness; README.md status vs checkpoints; non-.md files in docs/. "Listed" means any resolving link anywhere in the README. README.md:78 and docs/README:66 overstate it as "every link resolves".

### J. Other systemic
- MED. Language. ADR 0019:39-43 and docs/README:10-11 say everything except the map is English. All 3 briefs and CODEX.md are Russian, and the map is Russian with English documents. The policy cites "rule 7 of the overnight brief" as its source.
- MED. Stale agent notes loaded every task. AGENTS:9-10 makes Codex read CODEX.md each task. CODEX.md (base fb50775, 10 commits behind main, CODEX:121) never mentions docs/rules, docs/tasks, docs/README or ADR 0019/0020, and still routes "current stage" to checkpoints only (CODEX:32). CLAUDE.md doesn't mention them either. CONFIRMED.
- LOW. Human vs agent text mixed. AGENTS includes Alex-facing conversation rules (:69-71). CODEX.md mixes procedure with a personal error log. checkpoints mixes status, an investor schedule and a design plan.
- LOW. Time words drift: "until now" (0016:8), "Where we are" (greybox-end:13), "waits for Alex's review" (checkpoints:54), "the demo on main does not change" (0008:53-54), "shown to the investor on 11 Dec" (checkpoints:22, ambiguous).
- LOW. module-depth:56 says "Six things are new"; the table marks 5 **new**. The title says three layers; the table has four (0–3).
- LOW, unverified. AGENTS:88 says the checks need no internet, but build.sh:27 runs `npm ci` on each build.

## (c) Known findings
- Source of truth (AGENTS:18-21 / docs/README:70-72 / ADR 0019:51-52 / vision:6-7 / CODEX:29): CONFIRMED. Also rules/README:6-7, ADR 0019:53-55, CLAUDE:10.
- ADR 0009 still describes the Godot greybox: CONFIRMED (:8, :31-34, :48-52, :96).
- ADR status lines 0008/0014/0015 stale: CONFIRMED with code evidence (day1.html:177/3024/3133; PR #1 merged).
- Checkpoints 2.2/2.4/1.0 stale: CONFIRMED (2.2 says "on a branch" for merged work; 2.4 says "proposed" vs active; 1.0 says "next" past its week-1 slot).
- 0017/0018 reservation vs stage-a:36-37 vs AGENTS:145-146: CONFIRMED, and worse: open PRs already use 0021–0025.
- Checkpoints ownership AGENTS:122,143-144 vs overnight:54, stage-a:61: CONFIRMED. Also AGENTS:63-64; violated by PR #6.
- Rules say checks are "in core" but the core has no positions: CONFIRMED (body.md:18-20,33-35,49-50; world.md:30-31; ADR 0003:3), and WORLD-1 has no threshold.
- Hand-over format in 4 places: CONFIRMED (AGENTS, tasks/README, CODEX, overnight), plus PR "Handoff" sections.
- CODEX.md stale base fb50775: CONFIRMED (10 commits behind main).
- ADR 0019:99 claims hand-over left AGENTS but it remains: PARTLY CONFIRMED. The detailed text moved, but AGENTS:154-158 keeps a section with the five field names, and ADR 0016:83-86 still says it lives in AGENTS.
