# The game in grey 3D (track 2)

Engine: Godot 4 (ADR 0006). Not started; the next checkpoint is 2.1.

This is the main project. It starts as a greybox: no art, real scale, and the
real core under it (ADR 0009). The scene reads passports and sends facts; the
world itself lives in the core (ADR 0001). First the examples in
`schema/examples/`, then the live core through godot-rust.

The order:

1. A metrics gym: human scale, doors, stairs, walk and jump speeds. Godot is
   built with double precision (large world coordinates).
2. A kit of grey standard modules on one grid. Each module is a kind in the
   core's catalog, with a passport.
3. A port assembled from the kit.
4. A seamless zoom from first person to the settlement view and back.
5. The first minute: wake up, take apart the first thing.

Art comes after the grey works.
