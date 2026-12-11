# A Godot client (track 2, later)

Engine: Godot 4 (ADR 0006). Not started. The greybox stage runs in the
browser instead, in `apps/greybox` (ADR 0010). This Godot client is an option
for later, when the scene needs more than a browser gives: heavy art,
streaming of large content, consoles.

If it starts, it keeps the rules of the greybox: the world lives in the core
(ADR 0001), the scene reads passports and sends facts, the player metrics and
their tests stay the same, and positions are 64-bit (a double-precision
Godot build, ADR 0003). First the examples in `schema/examples/`, then the
live core through godot-rust.
