# ПВ-005. Handing a repository to a new agent session (Передача репозитория новой сессии агента)

Status: draft, 2026-12-15; copied into the repository 2026-12-20. Source: the Claude project folder, `cascade/handoff/research/2026-12-15-handoff-practices.md`. The text below is the full Russian text, unchanged except that nothing was changed. Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

| Field | Value |
| --- | --- |
| ID | ПВ-005 |
| Created | 2026-12-15 |
| Domain | process |
| Also | — |
| Tags | process-and-agents |
| In one line | What to leave so that a new agent session can pick a repository up; text in English |

---

## Handing an existing repo to a fresh coding-agent session: current practice (2025–2026) (полный текст)

Research date: 2026-12-15. Scope: a solo-developer game repo (Rust core, three.js browser greybox, docs/ADRs, CI) handed to a new local Claude Code session, with an earlier agent's work being rolled back and Codex kept as a PR reviewer only.

Method: every source below was fetched and read through a fetch tool, not judged from search snippets. Some pages came back as the tool's stored copy. Where that copy differed from the live docs, it is noted. Quotes are short and exact as returned. Dates are given when the page shows one.

---

## 1. CLAUDE.md / AGENTS.md conventions

### 1.1 Best practices for Claude Code (official docs)
- URL: https://code.claude.com/docs/en/best-practices (read as .md). No date shown; current version (it refers to Opus 5.5 defaults and auto mode).
- It sorts every instruction into two kinds. Non-deterministic: the prompt, CLAUDE.md and skills, which the model reads and may judge not to apply. Deterministic: hooks, deny rules, CI and branch protection, which always run. Quote: "If something has to happen every time, make it a hook, a deny rule, or a managed setting. `CLAUDE.md` is for guidelines."
- What belongs in CLAUDE.md: "Only write down what Claude can't find by reading the repo, or what it would otherwise spend time rediscovering every session." Its test: (1) could it find this by reading the code, and (2) would it actually go and look? If both are yes, leave it out. Good content: exact test, typecheck and lint commands, including how to run a single test; places where the code misleads ("an old pattern that's everywhere but that new code must not copy"); decisions that aren't in the repo; "anything you've had to correct twice already".
- Stop doing: "Describe your architecture and file layout in `CLAUDE.md`. Claude reads the repo itself." Also drop ALL-CAPS or IMPORTANT emphasis ("piling on emphasis mostly makes Claude over-apply the rule") and "keep going / don't be lazy" lines.
- Specific prompts: name the file, describe the symptom, say what "fixed" looks like. "be ambitious" still helps when you want the fuller scope. Interview-to-SPEC.md pattern: "Interview me until you could write the spec, then write it to SPEC.md", then "start a fresh session to build from it, so the build begins with a clean context and a written definition of done."

### 1.2 How Claude remembers your project (memory docs)
- URL: https://code.claude.com/docs/en/memory (read as .md). No date shown.
- Size: "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence." `@path` imports organize a file "but don't reduce its context cost, because imported files load together with the CLAUDE.md that imports them." Imports resolve relative to the importing file and nest at most four hops deep. A path in backticks is not imported.
- Nested files: CLAUDE.md files above the working directory load at launch. Files in subdirectories load on demand when Claude touches a file there. `.claude/rules/*.md` with `paths:` frontmatter load only for matching files. Use skills for long procedures that are needed only sometimes.
- AGENTS.md interop: Claude Code reads AGENTS.md when no CLAUDE.md or CLAUDE.local.md exists. If both exist, it reads only CLAUDE.md unless CLAUDE.md imports AGENTS.md (`@AGENTS.md`) or the `claude-md-and-agents-md` setting is on. Adding a `CLAUDE.local.md` silently stops AGENTS.md from loading.
- Compaction: the project-root CLAUDE.md "survives compaction" (it is re-read from disk). Instructions given only in conversation do not, so anything that must persist belongs in the file. `/doctor prompt-audit` finds stale, contradictory or outdated instructions.

### 1.3 AGENTS.md open format
- URL: https://agents.md/ . Now stewarded by the Agentic AI Foundation (Linux Foundation). The page says over 60k projects use it.
- "A simple, open format for guiding coding agents": a README for agents that keeps the human README short. Suggested sections: overview, build and test commands, code style, testing instructions, security, PR and commit rules. No required fields.
- Nested files: "the closest one takes precedence". Explicit chat prompts override every AGENTS.md.
- If you list checks, "The agent will attempt to execute relevant programmatic checks and fix failures before finishing the task."

### 1.4 OpenAI Codex: Custom instructions with AGENTS.md
- URL: https://developers.openai.com/codex/guides/agents-md (redirects to https://learn.chatgpt.com/docs/agent-configuration/agents-md). No date shown.
- Discovery order: a global `~/.codex/AGENTS.md`, then one file per directory from the repo root down to the cwd (`AGENTS.override.md` wins over `AGENTS.md` in each). Files are joined in order, so nearer files override broader ones.
- `project_doc_max_bytes` defaults to 32 KiB. Content past that is not loaded, which is a hard reason to stay short.
- Code-review rules go in a `## Code Review Rules` section of the nearest AGENTS.md. Keep them concise and leave lint and formatting to CI.

### 1.5 Codex best practices
- URL: https://developers.openai.com/codex/learn/best-practices (redirects to https://learn.chatgpt.com/guides/best-practices). No date shown.
- Prompt skeleton: Goal, Context, Constraints, Done when ("What should be true before the task is complete").
- "A short, accurate AGENTS.md is more useful than a long file full of vague rules." Add rules only after you see repeated mistakes. Move planning, review and architecture guidance into separate files and reference them.
- Long work: use a PLANS.md execution-plan template and keep one chat per coherent unit of work. Worktrees for parallel tasks.

### 1.6 Harness engineering: leveraging Codex in an agent-first world (OpenAI)
- URL: https://openai.com/index/harness-engineering/ . 11 Feb 2026, Ryan Lopopolo.
- One big AGENTS.md failed. They replaced it with a roughly 100-line map: "give Codex a map, not a 1,000-page instruction manual." `docs/` is the system of record (design docs, specs, architecture notes, quality grades).
- Execution plans are checked into the repo, so agents never depend on outside context.
- Rules are enforced mechanically: custom lints whose error messages tell the agent how to fix the problem, CI checks that docs stay fresh and cross-linked, and a recurring "doc-gardening" agent.

### 1.7 Writing a good CLAUDE.md (HumanLayer, community)
- URL: https://www.humanlayer.dev/blog/writing-a-good-claude-md . 25 Nov 2025.
- Structure: WHY (purpose), WHAT (stack, map), HOW (build, verify). Their root file is "less than sixty lines". The author's own ceiling is "< 300 lines".
- Instruction budget: frontier models follow roughly "150-200 instructions with reasonable consistency", and the harness already uses some of that. Progressive disclosure: an `agent_docs/` folder plus one-line pointers from CLAUDE.md. Prefer `file:line` pointers to pasted snippets, which go stale.
- "Never send an LLM to do a linter's job."
- Caveat: it advises hand-writing CLAUDE.md rather than using `/init`. The official docs say to run `/init`, then mostly delete lines. Both agree that every line must be reviewed.

---

## 2. Context engineering, long-running agents, session handoff

### 2.1 Effective context engineering for AI agents (Anthropic)
- URL: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents . 29 Sep 2025.
- Context is a finite "attention budget". Recall degrades as context grows ("context rot"). Goal: the fewest high-signal tokens that produce the desired behaviour.
- System prompts should sit at the "right altitude": neither brittle if-else rules nor vague exhortation.
- Hybrid retrieval: CLAUDE.md is loaded up front, and everything else comes "just in time" through lightweight identifiers (paths, queries) that the agent opens with tools. So point to docs rather than inlining them.
- Long-horizon techniques: compaction, structured note-taking (to-do lists, NOTES.md that persist outside the window), and sub-agents that return "a condensed, distilled summary".

### 2.2 Effective harnesses for long-running agents (Anthropic)
- URL: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents . 26 Nov 2025, Justin Young.
- Two failure modes: the agent tries to do too much at once and leaves half-built, undocumented work, and a later agent sees progress and declares the project finished.
- Fix: an initializer session creates `init.sh`, a `claude-progress.txt` log, a JSON feature list where every entry starts failing, and an initial commit. Every later session makes "incremental progress, then leave structured updates", one feature per session.
- The feature list is JSON because "the model is less likely to inappropriately change or overwrite JSON files compared to Markdown files". Agents may only flip `passes`: "It is unacceptable to remove or edit tests."
- Session-start routine: `pwd`, read git log and progress file, pick the top unfinished feature, run `init.sh` plus a basic end-to-end check before building anything new. End-to-end browser testing "as a human user would" (Puppeteer MCP) greatly cut false "done" claims.

### 2.3 Harness design for long-running application development (Anthropic)
- URL: https://www.anthropic.com/engineering/harness-design-long-running-apps . 24 Mar 2026, Prithvi Rajasekaran.
- Planner, generator and evaluator agents. "Separating the agent doing the work from the agent judging it proves to be a strong lever." "Out of the box, Claude is a poor QA agent", so the evaluator needed tuning toward skepticism.
- Sprint contracts: before coding, the generator and evaluator agree on what "done" means. Each criterion had a hard threshold, and the sprint failed if any one fell below it. The evaluator clicked through the running app with Playwright.
- Game-maker example: a solo run took 20 minutes and $9, and "the actual game was broken". The full harness took 6 hours and $200 and produced a playable game.
- Context resets mattered for older models. With newer models, automatic compaction was enough. Agents handed work to each other through files. Principle: "find the simplest solution possible, and only increase complexity when needed."

### 2.4 Claude Code best practices: the anthropic.com engineering post
- URL: https://www.anthropic.com/engineering/claude-code-best-practices . The fetch returned a stored copy with no author or date. Its content differs from the live docs page in 1.1.
- Explore, then Plan, then Implement, then Commit: use plan mode to read without editing, ask for a detailed plan, implement while checking against the plan, then "commit with a descriptive message and open a PR". Skip planning for small, clearly scoped changes.
- Visual iteration: give a target screenshot, implement, screenshot the result, compare, fix.
- Course-correct early. After two failed corrections, run `/clear` and write a better prompt. Use a fresh second session as reviewer ("isn't biased toward code it just wrote").
- Conflict: this copy says emphasis words "can improve adherence". The live docs (1.1) now say to drop emphasis. Follow the live docs.

### 2.5 Plan mode and common workflows (official docs)
- URLs: https://code.claude.com/docs/en/permission-modes , https://code.claude.com/docs/en/common-workflows . No dates shown.
- Plan mode (Shift+Tab, `/plan`, or `claude --permission-mode plan`): "Claude reads files, runs shell commands to explore, and writes a plan". Edits wait for your approval. Ctrl+G edits the plan before approval. Caveat: a shell command run during planning can still change files.
- New codebase: start with broad overview questions, then narrow. `claude --continue` and `--resume` for multi-day work. `/rename` names a session so you can resume it. Use worktrees for parallel sessions.

### 2.6 Using PLANS.md for multi-hour problem solving (OpenAI cookbook)
- URL: https://developers.openai.com/cookbook/articles/codex_exec_plans . No date or author shown.
- An ExecPlan must be "fully self-contained", so a novice can finish the work from the file alone. It is "a living document" with mandatory sections: Progress (timestamped checkboxes), Surprises & Discoveries, Decision Log, Outcomes & Retrospective.
- Acceptance is described as observable behaviour with concrete inputs and outputs, and tests that fail before and pass after. "Each milestone must be independently verifiable." Steps must be idempotent and include recovery instructions.

### 2.7 Cline Memory Bank (community pattern)
- URL: https://docs.cline.bot/features/memory-bank . No date shown.
- Files: projectbrief, productContext, activeContext (current focus and next steps, changes most often), systemPatterns, techContext, progress (what works, what's left, known issues).
- The agent "MUST read ALL memory bank files at the start of EVERY task". Update activeContext after each session.
- Assessment: useful as a checklist of what a handoff should cover, but heavier than what Anthropic and OpenAI now recommend: a short map plus just-in-time docs.

### 2.8 Handoff documents (claude-project-discipline, community)
- URL: https://robtaylor.github.io/claude-project-discipline/handoffs.html . No date shown.
- A handoff is short-lived. It holds branch and tree state, commits done, the goal and the very next action, open follow-ups in priority order, and non-obvious gotchas. It includes verification commands with "Expect: <what success looks like>".
- Decisions do not go in the handoff: write the ADR first. When the work resolves, move load-bearing items to their permanent home and delete the handoff in the same commit. Write one only when work is partial or the next session needs context it can't get from the repo.

---

## 3. First task, acceptance criteria, vertical slice and greybox

### 3.1 Give Claude a check to run (official best-practices page, section)
- URL: https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run
- "Claude stops when the work looks done." Give it something that returns pass or fail: a test, a build's exit code, a lint, a fixture diff, "a browser screenshot next to the mockup".
- Ask for evidence: "the command it ran and its output, or the screenshot. 'All tests pass' on its own tells you very little."
- Ways to enforce: say it in the prompt; set `/goal <condition>`, which a separate model checks after every turn; use a Stop hook that exits 2 until a script passes; or get a fresh-context review with `/code-review`. Review against the spec with "skip style" ("A reviewer that's asked to find problems will always find *something*").
- Before running unattended, answer five questions: does it know what done looks like; can it check its own work; what may it touch; what stops it (`--max-turns`, budget); where does the result go and who signs off.

### 3.2 Your job is to deliver code you have proven to work (Simon Willison)
- URL: https://simonwillison.net/2025/Dec/18/code-proven-to-work . 18 Dec 2025.
- Proof means a manual test (set up a state, exercise the change, check the result, paste the output or a screen capture) plus an automated test that "should fail if you revert the implementation".
- Agents should be told to "manually test their changes as they work". "A computer can never be held accountable", so the human owns the evidence.

### 3.3 Small CLs (Google engineering practices)
- URL: https://google.github.io/eng-practices/review/developer/small-cls.html . No date shown.
- One change = "one self-contained change". Roughly 100 lines is usually fine and about 1000 usually too large. Refactors go in separate CLs. "CLs should include related test code." Small CLs are "Simpler to roll back".

### 3.4 Vertical slice (Unity Learn) and pre-production (Game Developer)
- Unity Learn, "Your first milestone: vertical slice": https://learn.unity.com/tutorial/your-first-milestone-vertical-slice . No date shown. A vertical slice is "a small slice of gameplay that captures the core of your game across all the parts of development". It uses a prioritized feature and asset list (P1, P2, P3), and the deliverables are a playable build plus screenshots or video showing each listed feature. Includes a "reality check" on how many features are actually visible.
- Harry Florencio, "What you should take out of Pre-Production", Game Developer, 4 Feb 2022: https://gamedeveloper.com/blogs/what-you-should-take-out-of-pre-production . The prototype or vertical slice is "the gameplay validation". Timebox it, with "clear outcomes". "You should NOT start by simply creating the actual game from the get-go": prototype the core systems first. Make documentation part of the Definition of Done.

### 3.5 Greyboxing / blockout
- Epic (UEFN docs): https://dev.epicgames.com/documentation/en-us/fortnite/greyboxing-in-unreal-editor-for-fortnite . No date shown. "making a playable rough draft of a level to get a sense of its gameplay before polishing its look". "Add props and art once you are happy with how the level plays."
- Robert Yang, "How to Graybox / Blockout a 3D Video Game Level", 15 Sep 2017: https://www.blog.radiator.debacle.us/2017/09/how-to-graybox-blockout-3d-video-game.html . Get a player controller walking in the space as soon as possible. Use scale references. Stay fast and loose. Expect to discard work. Document intent ("no one can read your mind"). "there's no point in grayboxing if you don't even know what the player should be doing."
- Takeaway for exit criteria: neither source gives a formal exit gate. Practitioners define one themselves: the core loop is playable end to end, a person has playtested it, and the layout and scale questions are answered. In an agent setting, turn each of these into a scripted check: a headless run, a screenshot of named states, a Playwright click-through.

---

## 4. Rolling back another agent's work

### 4.1 git revert (official git docs)
- URL: https://git-scm.com/docs/git-revert
- revert records new commits that undo earlier ones, so history is kept. reset discards. Revert a range as one commit with `git revert -n A..B`, then commit.
- Merges: `git revert -m 1 <merge>`. Warning: "Reverting a merge commit declares that you will never want the tree changes brought in by the merge." Re-merging that branch later will not bring the changes back; see the revert-a-faulty-merge how-to. This matters if you might later cherry-pick salvaged pieces: take them as new commits, not as a re-merge.

### 4.2 Archiving git branches as tags (octavore, plus HN discussion)
- Article: https://etc.octavore.com/2025/12/archiving-git-branches-as-tags/ . 22 Dec 2025. Discussion: https://hn.nuxt.dev/item/46357362 (mirror of HN item 46357362).
- Technique: `git tag archive/<branch> <branch>` then `git branch -D <branch>`. The history stays recoverable and branch lists stay clean.
- HN points: "Branches are expected to change, tags are not". Tags can still be deleted, so protect `archive/*` with a tag ruleset on the forge. Alternatives include an `archive/` branch prefix or pushing to a backup remote.

### 4.3 ADRs: superseding, not deleting
- Michael Nygard, "Documenting Architecture Decisions", 15 Nov 2011: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions . Each ADR has Title, Context, Decision, Status, Consequences. "Numbers will not be reused." "If a decision is reversed, we will keep the old one around, but mark it as superseded", with a link to the record that replaces it.
- Martin Fowler, "Architecture Decision Record", page dated 24 Mar 2026: https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html . An accepted ADR "should never be reopened or changed - instead it should be superseded". Keep ADRs in the repo (for example `doc/adr`) as Markdown.

### 4.4 Code review in the age of AI (Addy Osmani)
- URL: https://addyosmani.com/blog/code-review-in-the-age-of-ai/ . 5 Jan 2026.
- "Insist on proof, not promises". "No PR goes up without either new tests or a demo of the change working." Break agent output into small or stacked PRs.
- "Use AI as first-pass reviewer, not final arbiter". "a human must take responsibility". Each PR states a risk tier and which parts were AI-generated.

Synthesis for rollback: the sources agree on a sequence, though none states it end to end. (1) Tag the abandoned state (`archive/codex-<date>`) before touching main, so nothing is lost. (2) Return main to the chosen baseline with a single, explained revert commit (or `git revert -n` over a range), never a force-push. (3) Salvage tests, fixtures, data or docs as separate new commits, each reviewed as if new. (4) Record the reason in an ADR. If the rolled-back work had its own decision records, mark them Superseded by the new one rather than deleting them.

---

## 5. Autonomy: agent merges to main when CI is green

### 5.1 GitHub: automatically merging a pull request
- URL: https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/automatically-merging-a-pull-request
- "Auto-merge merges a pull request automatically after all required reviews and status checks pass." It needs branch protection or a ruleset with unmet requirements, and the repo setting turned on. "Auto-merge is disabled if someone without write permissions pushes new changes to the head branch."

### 5.2 GitHub: about protected branches
- URL: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Available guards: require a PR (with optional approvals and dismissal of stale approvals); required status checks, where strict mode means "must be up to date with the base branch"; required conversation resolution; required linear history; "Do not allow bypassing the above settings" (otherwise admins skip them); force pushes and deletions blocked by default. Rulesets can stack, while only one branch protection rule applies at a time.

### 5.3 Codex code review in GitHub
- URL: https://developers.openai.com/codex/integrations/github (redirects to https://learn.chatgpt.com/docs/third-party/github). No date shown.
- Comment `@codex review` (optionally with a focus) on a PR, or turn on automatic reviews. "Codex flags only P0 and P1 issues". Custom rules go in a `## Code Review Rules` section of the nearest AGENTS.md.
- "Code review rules guide Codex; they don't replace tests, branch protections, or required approvals." The page does not say whether Codex can approve or merge.

### 5.4 Claude Code docs on unattended runs
- From 1.1: "Who has the last word": deterministic answer "Branch protection, a person who approves the merge". Before leaving a scheduled cloud task running: "protect `main` with a GitHub branch rule the task can't bypass", and "watch the first few runs of anything new before trusting it unattended."
- Deny and ask rules hold in every mode. The docs' example puts `Bash(git push *)` under "ask".

### 5.5 OpenAI harness engineering (merge philosophy)
- From 1.6: minimal blocking gates and short-lived PRs. Review is "pushed almost all ... agent-to-agent". Cleanup PRs are often auto-merged. The authors say this "would be irresponsible in a low-throughput environment". It is their high-throughput setup, not a default.

Synthesis for autonomy: auto-merge on green CI is a standard, supported pattern if three things hold. The gates must be deterministic (required checks in a ruleset or protection rule with no bypass, linear history, no force push). PRs must be small. The checks must actually cover behaviour (tests plus the end-to-end greybox check), not just build and lint. Codex as reviewer fits as an advisory, non-required first pass (P0/P1 only). Whether its review is a required gate is the owner's choice. The documented position from both vendors is that it does not replace tests or branch protection. Two things stay human per the Claude Code docs: deciding what "done" means and the irreversible sign-offs. For a solo project, a practical compromise is to auto-merge only PRs that touch no protected paths (CI config, ADRs, CLAUDE.md, the rules themselves) and leave those for a human merge.

---

## Pages not opened or only partly read
- The anthropic.com `claude-code-best-practices` engineering post came back only as a stored copy without date or author. Its content differs from the live docs page (see 2.4).
- The permission-modes page was read for its first 100k of 120k characters. The plan-mode section was inside what was read.
- The Game Developer pre-production post does not cover greybox. The Unity vertical-slice page has no formal exit checklist. Exit criteria in 3.5 are therefore a synthesis, not a quote.
- I did not find an authoritative (vendor or well-known engineer) source specifically on "rolling back another AI agent's work". Section 4 combines the git, ADR and AI code-review sources.

---

## Synthesis: recommendations for the opening prompt and CLAUDE.md / handoff doc

1. **Keep CLAUDE.md short and make it a map.** Aim for about 60–150 lines (hard ceiling 200). It should hold the exact build, test, lint and single-test commands for both the Rust core and the three.js greybox, the misleading spots in the code, and decisions not visible in the code. Leave out architecture prose and file layout. Sources: 1.1, 1.2, 1.6, 1.7.
2. **Point to docs instead of inlining them.** Add one line per doc (`docs/vision.md`, `docs/adr/`, the plan), each with a short note on when to read it. Don't `@import` long docs, because imports load in full every session. Use `@` only for the one or two files needed on every task. Sources: 1.2, 2.1, 1.6.
3. **Choose one canonical instruction file.** If Codex (reviewer) also reads the repo, keep `AGENTS.md` as the shared core and make `CLAUDE.md` a thin file starting with `@AGENTS.md` plus Claude-specific lines. Otherwise Claude silently ignores AGENTS.md when both exist. Put Codex's review rules in a `## Code Review Rules` section. Sources: 1.2, 1.4, 5.3.
4. **Move the "never" rules out of prose and into hooks, deny rules and branch protection.** Examples: never edit `docs/adr/` without a new ADR, never push to main, never touch CI config. Keep CLAUDE.md for guidelines, write plainly, no CAPS. Sources: 1.1, 5.2, 5.4.
5. **Write a short-lived HANDOFF.md, separate from CLAUDE.md.** It should give the current state (branch, last good commit, what was rolled back and its tag), the goal, the very next action, known gotchas, and verification commands with expected output. Move decisions into ADRs before writing it, and delete the file once its contents have permanent homes. Sources: 2.8, 2.2, 2.7.
6. **Record the Codex rollback as an ADR, not in the prompt.** Write a new ADR saying why the work was rolled back and what was salvaged. Mark any ADRs from that work "Superseded by ADR-N" instead of deleting them, and never reuse numbers. The prompt then links that ADR. Sources: 4.3, 2.8.
7. **Do the rollback before the session starts, or make it the agent's first small PR.** Tag `archive/codex-<date>` (protect the tag), then revert to the baseline in one explained commit (no force-push). Salvage tests, data or docs as separate new commits, each reviewed. If merges are involved, remember a reverted merge cannot be re-merged. Sources: 4.1, 4.2, 4.4.
8. **Start the session explore-first.** Ask Claude to read CLAUDE.md, HANDOFF.md, the vision docs and ADRs, and to run every check once (build, tests, the greybox in a browser), all in plan mode. It should report back its understanding, contradictions it found, and a proposed plan before any edit. Sources: 2.4, 2.5, 2.2.
9. **Use the interview pattern for open questions.** Before planning, tell it to ask about anything the documents leave unclear. Write the agreed answers to a spec or plan file, then build from a fresh or cleared context. Sources: 1.1, 1.5.
10. **Make the first task one thin vertical slice of the greybox.** It should be the smallest playable core loop from Rust core to browser, with gray boxes, no art and no extra systems. Timebox it and list P1, P2, P3 features explicitly. Sources: 3.4, 3.5, 2.2.
11. **Write acceptance criteria as observable, machine-checkable behaviour.** Example: "`cargo test` green; `npm run e2e` (Playwright) loads the page, performs action X, sees state Y; screenshot of states A/B saved under `artifacts/`". Require evidence in each PR (command plus output, screenshots), and tests that fail if the change is reverted. Sources: 3.1, 3.2, 2.6, 2.3.
12. **Keep a durable feature/progress ledger.** Use a JSON feature list where the agent may only flip `passes`, plus an ExecPlan-style plan file (Progress, Surprises, Decision Log, Outcomes) updated at every stopping point, so the next session starts from files, not memory. Sources: 2.2, 2.6.
13. **Work in small PRs: one self-contained change each, tests included, refactors separate.** Commit often so a bad step is a cheap revert. Sources: 3.3, 2.2, 4.4.
14. **Guard autonomy with settings, not prompt text.** Use a ruleset on main with required checks (Rust tests, web build, e2e), strict up-to-date, linear history, no bypass, no force push. Then the agent may enable auto-merge on its own PRs. Keep protected paths (CI, ADRs, CLAUDE.md, rules) human-merged, and watch the first few runs. Sources: 5.1, 5.2, 5.4.
15. **Use Codex as an advisory reviewer with a clear charter, and add a fresh-context Claude review against the spec.** Codex runs `@codex review` (P0/P1 only); Claude reviews with "skip style". Neither replaces tests or branch protection, so findings feed back as fixes, not as gates, unless the owner decides otherwise. Sources: 5.3, 1.1, 2.3, 4.4.
