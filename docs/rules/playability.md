# PLAY: learnability and readability (Обучение и читаемость)

Status: proposed, **not binding**, 2026-12-14 (Alex, Q6). The Codex prototype
it came with was rolled back on 2026-12-15 ([ADR 0028](../decisions/0028-roll-back-the-codex-chain.md)).
Proposed for adoption through the project review, 2026-12-14.
Author: Codex, from Alex's request to turn tutorial and visual reviews into
permanent rules. Decision: [ADR 0023](../decisions/0023-playability-evidence.md).

A player can discover an action, understand its purpose, and see its result.

## PLAY-1. Test the intended lesson

Each new or substantially revised player-facing system MUST have a brief
that names the player's goal, first available cue, intended action, visible
result, and a likely error with a recovery path. A connecting scene names
the real system or world state that consumes its result.

**Check.** Give a newcomer the in-world objective and observe the first
attempt. Ask them afterwards to explain what changed. A scripted sequence
checks reachability and outcomes. Record external prompts separately.

## PLAY-2. Put help where players can find it

Required controls and recovery MUST be discoverable from the normal
entry point. Show the next relevant objective first and let the player
reopen help and inspect details. Guidance for physical actions follows
BODY-2 and BODY-3. Input references are available through the system menu
(EX-1). The menu releases control, clears accumulated input, offers a
keyboard and pointer return, and obeys WORLD-3.

**Check.** Use keyboard and touch or pointer paths. Verify that help opens
and closes from play, carries the right objective and controls, and leaves
world time running.

## PLAY-3. Establish a visual language

Units, connections, carrying aids, actionable states and results MUST have
recognizable cues at their working distance. Pair critical color with a
shape, label, or state symbol. Attach surface markings to the surface or
its owner. Give each change an observable result in the scene or its
device. Expose only the information necessary for the current operation by
default. Design detail levels in context of the frozen DEPTH draft.

**Check.** Walk past a surface marker with a moving camera. Inspect the
same interaction from the expected distances and in keyboard and touch
layouts. Check that controls and critical text are reachable and readable.
On first exposure, ask players to identify the affordance before acting.

## PLAY-4. Report machine evidence and playtest evidence

Each newly introduced or substantially revised player-facing system MUST
have a proposed evaluation before implementation and a recorded result in
the PR. Use automation for reproducible paths, input, layout, visual
regressions and state. Use first-time player observation for discoverability
and comprehension. Declared playtest targets are local to the brief.

**Check.** The PR names the test conditions, observed results and gaps.
If the prototype awaits a playtest, its status is explicit. When available,
include an opt-in debugger checkpoint and reproducible logs for failures.
