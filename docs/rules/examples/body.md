# Examples: BODY

Status: informative. Rules: [../body.md](../body.md). Every example is an
example, not a spec.

## Good

- **Engineering screen, as in Star Citizen (BODY-3, BODY-2).** Example, not a
  spec. The player walks to a set place in the ship, presses the screen and
  sees an X-ray 3D model of the ship. The idea: the interface is tied to a
  place in the world, and you reach it with your body.
- **Picture in picture on the retina (BODY-1, BODY-3).** Example, not a spec.
  An interface window hangs before the eyes like a visor projection and does
  not cover the whole view. The body stays in the world; the surroundings are
  visible. The idea: the body carries the interface.
- **Leaning in to a screen (BODY-1, BODY-3).** Example, not a spec. To read a
  terminal the player leans in and the field of view narrows. The camera stays
  in the head. The idea: "zoom" is a movement of the body or the eyes, not a
  jump of the camera.
- **A map from the cockpit to the star system (BODY-3).** Example, not a spec.
  The pilot sits in the seat; the map is a projection before the eyes that
  zooms out to the scale of the system. The idea: the scale of the projection
  changes, not the place of the body.
- **Carrying cargo (BODY-2).** Example, not a spec. A crate is carried in the
  hands, a heavy module on a cart, an engine is lifted by a crane, and a drone
  unloads the warehouse. The idea: the bigger the thing, the bigger the tool,
  but the process is always physical.

## Bad

- **A separate "workshop universe" (breaks WORLD-4, BODY-1).** Example, not a
  spec. Modules are handled on a separate screen-world where they are placed
  schematically. How to fix: the scheme is an interface on the workbench or a
  workshop screen (BODY-3); the modules lie in the workshop of the same world;
  hands or a crane install them (BODY-2).
- **Telekinesis (breaks BODY-2).** Example, not a spec. The player holds the
  left mouse button and a thing slides after the crosshair. How to fix: in
  first person a thing is taken by the hands (with reach and mass), moved on a
  cart, lifted by a crane or a drone. Dragging with the mouse is allowed only
  for the plan in a blueprint interface.
