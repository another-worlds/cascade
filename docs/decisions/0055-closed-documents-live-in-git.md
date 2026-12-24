# 0055. Closed documents live in git history; DEPTH and PLAY are closed (Закрытое живёт в истории git)

Date: 2026-12-22. Status: accepted by Alex, 2026-12-22, in his answer to the
review of the documents (questions 4 to 10 and the list to close); merged to
`main` only with the verbal OK of Alex and Misha. Author: Claude. Amends
[ADR 0019](0019-docs-architecture.md) (point 4) and
[ADR 0020](0020-game-rules-in-the-repository.md) (points 1 and 3). Numbers
0053 and 0054 are held by open pull requests #125 and #126.

## Context

The review of 2026-12-22, https://claude.ai/artifact/JPxUFbirHfqdExn5MjB2a7,
asked of every document who reads it, which decision it changes and what
breaks without it. ADR 0019 keeps every superseded document in the tree, so
closed briefs, replaced summaries and drafts nobody accepted stood beside the
documents in force. An agent that searches the repository cannot tell them
apart, and some of them argue with the vision:

- DEPTH was a draft, frozen until the three layers of booth Б-12 are played.
  Alex takes that scene down, so the condition can never be met; and three
  layers differ from the vision, where a routine repair is a swap.
- PLAY was a proposal that binds nobody, yet it stood among the rules with
  MUST in its text. Its prototype was rolled back (ADR 0028).

## Decision

1. **A document that is closed leaves the tree.** The pull request that closes
   it says what stays and where. The full text is in git; a link to it is a
   permanent link to a commit.
2. **What stays as it was.** ADRs are never deleted; their index tells the ones
   in force from history. Reviews ПВ-NNN are only added to (ADR 0048). A
   number of an accepted rule is never reused, and a retired accepted rule
   stays in its file, marked.
3. **DEPTH is closed.** What it protected is one principle of
   [the vision](../vision.md): depth by the player's choice, never locked by
   level, the ordinary work whole in the simple layer, deep settings with an
   automatic value. Closed with it: `design/module-depth.md` and the examples.
4. **PLAY is closed.** What it protected is the question of the third pillar,
   «Что игрок понял и что это ему дало?».
5. **The codes DEPTH and PLAY are not used again.**
6. **The vision is one page that every agent reads before a game task.** It
   holds the promise, the pillars with a question each, the principles and
   what is being built. Numbers of a scene live in ADRs and briefs.

## Options considered

- **An `archive/` folder.** No: a search still finds the old text, and git
  already keeps it.
- **Leave the files with the status «closed».** It was so until now; the brief
  of 15 December, whose stage was closed, was still the first thing Claude
  read.

## Consequences

- Links from ADRs and reviews to closed files now point to commit `3f82f92`.
- To read a closed document, follow its permanent link or
  `git show 3f82f92:<path>`.

## Sources

- Google, documentation best practices, «Dead docs are bad», «Default to
  delete»: https://google.github.io/styleguide/docguide/best_practices.html
- OpenAI, «Harness engineering», on «a graveyard of stale rules»:
  https://openai.com/index/harness-engineering/
- Claude Code docs on instructions that contradict each other:
  https://code.claude.com/docs/en/memory
