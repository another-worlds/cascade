# 0046. The mechanic of Hangar Т-3 (Механик Ангара Т-3)

Status: accepted, 2026-12-16. Author: Claude. Product basis: the review of the
«Стриж» loop, https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP, item 3, the
second of its three ways («механик за 450 кр»), and the review's note that the
mechanic does the same steps.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

ADR 0043 gave the module swap to the player's hands and left the mechanic out:
the hall's core had one pair of hands. The day already has a mechanic of booth
Б-16 for S-12, a body with its own eyes in the day's core.

## Decision

1. **A second body in the hall's core.** A command names who acts (`by`:
   the player, or the mechanic; the player when not given, so old journals
   replay). The mechanic acts only after the player called him (`Hire` at the
   bench terminal, `mech_hired`); he has his own hand (`mech_hand`) and his own
   kit, so a fastener turns with the key it needs and he never takes the hall's
   tools. Every other rule is the player's: reach from his eyes, the cover of
   the breaker, the connector only with the bus off, the cart on its latch, the
   module only along the rollers, the guides. His job ends when the check passes.
2. **Money in the day.** Calling him moves 450 кр from the player to the
   mechanic; the module he orders is paid from his account, 320 кр to the
   supplier. His eyes pass the day's WORLD-2 check like any body's.
3. **A figure on a path.** In the hall a figure walks in by the east door and
   works through the steps of the work order: the order, the hatch, the
   breaker, the connector and the fixator, the cart to the hatch, the dead
   module out and to the bench, the new one from the freight lift, rolled in
   square, the fixator, the connector, the hatch, the bus, the check; then he
   leaves. Each act goes to the core with his eyes; the cart and the module
   move only as he pushes them. A refusal stops him, he says why and tries again
   after a while. The figure does not collide (a greybox simplification), and it
   works on while the player is outside the hall (WORLD-3).
4. The route bot's `MECHANIC=1` run, which CI plays, calls him and waits by the
   work order; it checks the 450 кр.

## Evidence

Hall test: before he is called he is refused; he may not take the hall's tools;
with his own kit he does the whole swap, his hand carries the hatch panel while
the player's stays free, the check passes and his job ends; mass and the replay
hold. Day test: 450 кр to him, 320 кр from him to the supplier, totals kept. The
route bot with `MECHANIC=1` plays the day with him: the player ends with 230 кр,
the mechanic with 130 кр.
