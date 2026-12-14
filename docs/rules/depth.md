# DEPTH: depth (Глубина)

Status: **frozen draft**, 2026-12-14. Frozen until the three layers of booth
Б-12 are played in the greybox; then Alex settles the wording. Do not extend
it before that. Follow it as a strong recommendation, not yet as a hard rule,
and flag a conflict instead of breaking it silently.
Index: [README.md](README.md). Examples: [examples/depth.md](examples/depth.md).
Industry practice behind it:
[research/2026-12-14-depth-in-layers.md](../research/2026-12-14-depth-in-layers.md).
A worked scheme of three layers for the greybox:
[design/module-depth.md](../design/module-depth.md).

Note, 2026-12-14: repair depth in booth Б-12 is now decided in
[docs/vision.md](../vision.md), decision 5: a routine repair swaps the replaceable unit
and checks readiness; opening the unit is optional, at the bench, one layer.
When this document is unfrozen, bring it in line with that decision.

**Principle. The depth of systems is open to everyone but unfolds in layers.**
A newcomer completes the base profession through the simple layer and does not
drown in settings; an experienced player does not hit a ceiling. The world,
not the player's level, explains the limits of depth.

**Reasoning.** The simplicity of the first layer is a property of the world,
not a concession to newcomers: rescuing people and the compatibility of
modules rest on this standard. The lore is in
[lore/standard-modules.md](../lore/standard-modules.md).

## DEPTH-1. Simple layer by default (Простой слой по умолчанию), draft

**Rule.** Every device or module MUST have a default layer through which the
base profession can be done end to end, from the order to the pay. No more
than two layers are visible at once. Any state that affects the result is
visible in the default layer.

**Check.** Playtest: a newcomer with no outside material finishes the first
job of a base profession up to the pay using only the default layer, within a
time limit the team sets. Device review: no more than two layers; the state
reads without going deeper.

**Exceptions.** EX-2: the first-launch tutorial may hide the deep layer for a
while. A device the base profession does not need (for example, an industrial
reactor) may have no simple layer.

## DEPTH-2. Automation by default (Автоматика по умолчанию), draft

**Rule.** Every parameter of a deep layer MUST have an automatic value: with no
input from the player the device works sensibly. Hints fade as the player
masters the device.

**Check.** The device's parameter table: each parameter has an auto value.
Hint test: after several successful repeats the hint is no longer shown.

**Exceptions.** Group role: on large machines the deep layer may be the main
one for a separate profession (for example, an engineer), as long as a solo
player has automation.

## DEPTH-3. Depth without level locks (Глубина без замков по уровню игрока), draft

**Rule.** Access to depth MUST NOT depend on the level of the player or the
account. A limit is allowed only as a property of the world, the same for
everyone: the class of a device, a seal, a safety guard, a licence. Going into
a deep layer is the player's choice with a visible consequence in the world.

**Check.** Negative test: the code and data have no condition on the player's
level for access to a device function. Every limit has a carrier in the world.

**Exceptions.** None.
