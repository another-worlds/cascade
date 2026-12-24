# 0016. Several agents in one repository

Date: 2026-12-12. Status: accepted after Alex's go, 2026-12-12.

**Amended** on 2026-12-22, on Alex's yes to the documents review: the list of hot
spots (item 3) and the steps before a merge moved from `AGENTS.md` to
[CONTRIBUTING.md](../../CONTRIBUTING.md), «Горячие места».

## Context

Alex wants ChatGPT Codex to work in this repository in parallel with Claude.
Until now one agent at a time worked here, and Claude's branches went into
`main` after Alex's yes. The rules lived in `CLAUDE.md`, which Codex does not
read, and CI checked only the Rust core: a branch that broke the greybox
build passed CI and broke only after the merge (commit 32affd6 fixed one such
case).

What the tools and teams that do this say:

- Codex reads `AGENTS.md`, from the repository root down to the working
  folder; the nearest file wins; the files together are capped at 32 KiB by
  default. `CLAUDE.md` is not on its list unless someone adds it
  (https://learn.chatgpt.com/docs/agent-configuration/agents-md.md,
  https://learn.chatgpt.com/docs/config-file/config-sample.md).
- Claude Code reads `CLAUDE.md`. The shared way is a `CLAUDE.md` that imports
  `@AGENTS.md` and adds Claude's own notes below it; keep each file under
  about 200 lines (https://code.claude.com/docs/en/memory.md).
- `AGENTS.md` is an open format with no required fields; the usual sections
  are overview, build and test commands, code style, tests, and pull request
  rules (https://agents.md/).
- A `## Code Review Rules` section in `AGENTS.md` guides Codex's reviews on
  GitHub; leave lint to CI
  (https://learn.chatgpt.com/docs/third-party/github.md).
- Parallel work needs a separate checkout per task: worktrees in Claude Code
  and in Codex, a fresh container per task in Codex cloud
  (https://code.claude.com/docs/en/worktrees.md,
  https://learn.chatgpt.com/docs/environments/git-worktrees.md,
  https://learn.chatgpt.com/docs/environments/cloud-environment.md).
- Conflicts come from shared files: lock files, registries, files every task
  appends to. Give each task its own paths, regenerate lock files instead of
  merging them, keep pull requests small, and test the merged tree, because a
  green check on an old `main` proves little
  (https://flaviocopes.com/parallel-agent-conflicts/,
  https://circleci.com/blog/parallel-coding-agents/).
- OpenAI keeps its `AGENTS.md` at about 100 lines, a map into `docs/`, and
  enforces rules with checks rather than prose
  (https://www.openai.com/index/harness-engineering). Size a task to about an
  hour of work or a few hundred lines
  (https://cdn.openai.com/pdf/6a2631dc-783e-479b-b1a4-af0cfbd38630/how-openai-uses-codex.pdf).
- The bottleneck is how fast the owner can review the results
  (https://simonwillison.net/2025/Oct/5/parallel-coding-agents/).
- GitHub rulesets can require a pull request and passing status checks before
  a merge into `main`, block force pushes and deletions, and let the owner
  bypass them
  (https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets).

## Decision

1. **`AGENTS.md` is the one set of rules** for every agent: the map of the
   repository, who decides, the principles, setup, checks, what done means,
   the rules of parallel work, and the review rules. `CLAUDE.md` imports it
   and keeps only Claude's role and habits.
2. **One task, one branch, one pull request,** named for the agent
   (`claude/…`, `codex/…`), from the newest `main`, rebased before the merge.
   Nobody pushes to `main` or `web-build`.
3. **Hot spots are named** in `AGENTS.md`: `day1.html` (one task at a time),
   the status rows, ADR numbers, lock files and `schema/`, the workflows.
4. **CI checks everything a branch can break,** on every push and pull
   request: the core (fmt, clippy, tests), the core for WebAssembly, the
   greybox bundle, and the scene loading in Node.
5. **A pull request template** asks for the change in plain words, the checks,
   and the hot spots touched.
6. **Settings that belong to Alex's account are left to him:** a ruleset on
   `main` (require a pull request and the CI checks, block force pushes and
   deletions, Alex on the bypass list), connecting Codex to the repository,
   and Codex review on pull requests.

## Consequences

- Codex and Claude read the same rules, and a branch that breaks the 3D build
  fails before Alex is asked to merge it.
- `day1.html` stays the main risk: it is one file of about 215 KB, so two
  tasks on the scene still have to take turns. Splitting it into modules
  would let them work side by side; that is a separate task.
- Claude's branches now merge through a pull request too, once the ruleset is
  on.
- 2026-12-12, after Codex's first pull request: Codex keeps its own notes in
  `CODEX.md`. Codex loads only `AGENTS.md`, so `AGENTS.md` points it there.
  A section on handing work over between Claude and Codex was added to
  `AGENTS.md`.
