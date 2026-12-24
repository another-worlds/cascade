# BODY: the body (Тело)

Status: **accepted**, 2026-12-14. Index: [README.md](README.md).
Examples: [examples/body.md](examples/body.md). Industry practice behind it:
[research/2026-12-14-two-rules.md](../research/2026-12-14-two-rules.md).

**Principle. The player reaches the world only through the body of their
character.** They see with the body's eyes, act with the body's hands or with
tools that exist in the world, and every interface is carried by the world or
by the body. Anything that breaks this link (a separate screen-world, a free
camera, telekinesis) breaks the principle.

## BODY-1. Eyes (Глаза)

**Rule.** The player's camera MUST always be in the eyes of their character's
body in the shared world. There MUST NOT be a camera apart from the body.

**Check.** In every frame the camera position equals the head position of the
body in the core. Only gaze stabilisation and head tilt may move it off. The
code has no free camera and no third-person camera.

**Exceptions.** EX-1, EX-2, EX-3, EX-4.

## BODY-2. Action: done by a body or a tool (Действие)

**Rule.** Every change the player makes to the world (take, carry, install,
remove, repair, load) MUST be done by an executor in the world: the
character's body, or a tool, machine, drone, crane or cart. The action obeys
physics: reach, mass, volume, connectors. A thing MUST NOT change place
without an executor. Comfort and less routine come from tools in the world
(a drone, a crane, a cargo lift, warehouse automation), never from teleport.

**Check.** Every action in the core names an executor entity, and the thing is
within its reach. Test: the position of a thing does not change while nobody
holds, carries or pulls it.

**Exceptions.** A planning interface (blueprints, an assembly scheme) changes
only the plan. The plan itself is carried out by a body or a machine under
BODY-2.

## BODY-3. Interface: a device in the world or on the body (Интерфейс)

**Rule.** Every interface MUST have a carrier in the world: an object in the
world (a terminal, a panel, a ship screen) or a device on the body (a visor,
an implant, a bracelet, a retinal projection). An open interface MUST NOT move
the camera; the body stays in the world and can be hurt. "Getting closer to a
screen" means a narrower field of view or a tilted head, not a moved camera.

**Check.** Every interface screen in the code refers to a carrier entity in
the core. Opening an interface does not change the camera position.

**Carriers so far** (Alex, 2026-12-15; ADR 0034): the visor (the lens
line, the task, messages, one label by gaze), the wrist device (its apps and
the map) and the screens of the ship (MFDs). This list is an example, not a
limit: a table, a panel or a hologram of a post in the world is a carrier too. The core knows whether the
visor is worn and the wrist is up. In CI, `LAYERS_STRICT=1` fails on any
HTML over the view of «Первый день» but the crosshair and the menus.

**Exceptions.** EX-1, EX-2.
