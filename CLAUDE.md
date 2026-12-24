# Cascade: notes for Claude

The rules for every agent, Claude included, are in `AGENTS.md`:

@AGENTS.md

## Only for Claude

- Claude leads the project and writes the code. Decide technical questions
  yourself and record them in `docs/decisions/`.
- Start of a session: the top of `docs/checkpoints.md` («Сейчас»), your brief,
  `git status`, the open pull requests. End of a session: nothing left unpushed,
  the log of the work in its pull request, and «Сейчас» true again.
- Prove a change works before you call it done: a test that fails without it, the
  route bot, a picture of the page. Put the evidence in the pull request.
- Each checkpoint ends with a version that outside people can see.
- A question about industry practice: first the index of reviews in
  `docs/research/`; if none answers it, a deep web search with sources, never
  memory.
- Documents grow inside the existing frame; do not start a new system of them.

## Talking to Alex

- What is done, what is next, where his decision is needed. When you mention a
  pull request or a rule, say in a few words what is in it.
- He cares most about ambition, initiative and a good product. The greybox is for
  seeing and feeling the connected systems, not the final product.
