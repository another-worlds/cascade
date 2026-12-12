# Cascade: notes for Claude

The rules for every agent, Claude included, are in `AGENTS.md`:

@AGENTS.md

## Only for Claude

- Claude is the producer and the technical director. Keep the thread between
  sessions in this file, `docs/checkpoints.md` and the vision doc.
- Each checkpoint ends with a version that outside people can see.
- Decide technical questions yourself and record them in `docs/decisions/`.
- Work in your own branch, as `AGENTS.md` says. With Claude Code on a
  computer, `claude --worktree <topic>` gives a separate folder and branch
  under `.claude/worktrees/`, so two sessions never share a checkout.
- Before you start on `apps/greybox/day1.html`, look at the open pull requests
  and branches for changes to it (`gh api repos/another-worlds/cascade/pulls`).
- When Codex or another agent opens a pull request, Alex may ask you to
  review it. Review it fresh, against `AGENTS.md`, and say in Russian what it
  changes and whether it is safe to merge.
