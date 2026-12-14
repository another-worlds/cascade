# Hangar and orbital route storyboard (Визуализации в движке)

Status: discussion proposal, 2026-12-14. Author: Codex. This is an
in-engine staging brief for review. See [design](hangar-and-orbital-hub.md),
[architecture audit](../research/2026-12-14-hangar-architecture-audit.md),
and the proposals [0024](../decisions/0024-hangar-actions-and-assembly.md)
and [0025](../decisions/0025-city-scale-location-frames.md).

## Layout and key views

The existing hab-to-port route remains the entry. The first view from the
bay threshold lets the player identify the locker, lit bench, freight route
and ramp before walking up to a control. This is a top-down layout proposal;
the playable view remains in the character's eyes.

~~~text
Repair corridor → B-12 threshold
                    │
       [Locker + terminal]    [Lit bench + tool wall]
                    │                    │
       [Cargo waiting bay] → [Lift track / restraint] → [Ramp and cockpit]
                                                          │
                                      takeoff / dock / revisit the same bay

Orbital approach → dock collar → connector / concourse → service district
                                                        └→ view of transit and other districts
~~~

| Scene | Suggested in-engine view | What it proves or lets us critique |
| --- | --- | --- |
| Hab, lift and metro | Hab window frames the port beacon; lift landing repeats the port symbol; metro door frames the exit sign. Walk laterally past one facade bay. | The route reads in first person and the marked window stays on its facade as the view changes. |
| B-12 arrival | Wide view from the doorway at eye height. Dim general bay lighting, a working light at the bench and physical striping on the freight route. Keep the ramp in the same view. | Someone can indicate where to prepare, where to move a heavy object, and where to board. |
| B-12 in the lowered position | View across the platform lip from the player, followed by the same view on return. Show stops and path to the ramp. | Tools, cargo and fixtures visibly stay with their declared mounting location. |
| Launch and climb | Draw the city behind the ship from the seat. Atmospheric depth gives way gradually to the horizon arc and the first recognizable coastal or terrain feature. | The view communicates departure and change of scale during an actual flight. |
| Orbital approach | Show the planetary limb, station ring and rim districts at once. A spine of lights leads to the one detailed berth. Keep the same district marker through the approach. | The station feels inhabited at city scale. The arrival point stays part of the exterior. |
| Dock and station district | Ramp faces a physical collar and concourse. Use successive door frames to reveal the service bay, a transit line and activity behind glazing. One district is accessible. | The player can walk to a useful location, see where the rest of the station goes and find the way back. |
| Near the surface | Through the cockpit and then from the landing patch, look toward the same ridge or shoreline. Show foreground terrain, distant haze, sky and the grounded craft together. | Ground and orbit read as the same planet. A fixed surface point retains its identity through the detail transition. |
| Return | View from the ramp toward the familiar cargo track, bench light and personal locker. Reuse the same signage and service points. | The return path feels familiar. A stored object and an unfinished operation can be found at the expected place. |

## In-world presentation of mechanics

| Mechanic | What the player sees and does | Negative example for the engine review |
| --- | --- | --- |
| Personal storage and access | Locker door shows its owner and opening state. Terminal lists the item with its physical location and offers the actions available there. Remote stock shows a named location and the means to request it. | An item on another deck appears in the player's hands from a terminal interaction. |
| Cargo loading and unloading | Empty restraints show an outline and size marking. A heavy case has lifting points and sits in a visible queue position. The carrier closes on it, moves along the track and settles into the restraint. The hold panel changes from reserved to secured. Reverse the sequence on unload. | A blocked target still accepts the case, shows the new mass early, or loses the object during recovery. |
| Basic tools and visual disassembly | Put the module into a bench cradle. Use a visible latch, a seam and a component-shaped rest. Open the housing in place; expose one replaceable part at a time. Show the same part in the hand, on the rest and after refit. | Pieces fan out in a mouse-controlled inspection view, or appear in storage without a physical action. |
| Compatibility | Repeat a profile and code on compatible mounts. Use distinct family forms for controls, power, cooling or structure. A mismatch stays outside the socket and the bench gives one actionable reason, for example that the seat is occupied. | Completion depends on color alone or a visually similar part silently installs. |
| Fictional equipment assemblies | Show two personal game profiles on the same bench at eye height, one compact and one long. Show a ship assembly in a larger cradle with a handling aid. Reuse the same visual vocabulary for compatible parts and show the resulting game statistics on the test fixture. | An assembly has a new name in the UI while its outline, mounting and measured game behavior remain indistinguishable. |
| Advanced service (DEPTH) | Show a sealed plate or a marked test socket on the ordinary bench. The station has a different fixture with the matching socket, a loaded measurement and a stability reading. The bench explains the specific operation that fixture provides. | A generic upgrade label or rank gate is the only explanation for why the next operation is unavailable. |
| Cockpit and departure | The ship panel exposes the results of the bench and freight actions: readiness, secured mass and next berth. A port wait has a visible cause, such as the collar or transfer gear occupying its path. | The craft silently becomes ready, ignores the cargo change, or leaves while a carrier has a reservation. |
| Service in the orbital district | Put the service in view from the concourse. Its name and indicator match the requirement noticed in B-12. Finish with a status at the fixture and show the changed property when the same item returns to the ship. | The new room looks larger but gives the player no recognizable reason to go there. |
| Recovery and help | Read a rejection on the fixture and see where the object remained. Use reopened control help for bindings. On return, the bench and hold show the real item and operation states. | Guidance reports success after a refused action or clears the operation when help opens. |
| Windows and surface cues | Capture the same marked facade bay while walking sideways and vertically and while the render origin changes. Match a window corner to a seam in the geometry; repeat on an instanced panel. | The window pattern or light seed shifts relative to that seam as the viewing position changes. |

## First discussion pass

Start by comparing three views in grey geometry: the doorway to B-12, the
bench before and after one removal, and the berth-to-district corridor.
Add the orbit and surface pair to check their common landmarks. For each,
review what a player reads before touching the first control, what happens
after an error, and whether the same cue works when moving. The location
frames and physical item state supply the test data. Color and labels
reinforce the geometry. This proposal leaves the first district's service
theme and final visual style for Alex's review.
