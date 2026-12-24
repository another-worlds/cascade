# 0102. A machine lies in a bay of the body and wears the vehicle's own paint (Узел лежит в проёме кузова и носит краску машины)

Date: 2026-12-24. Status: built by the art session; Alex agreed to the two moves (below), he has not
played it yet. It changes
the look and the places of [ADR 0097](0097-the-machine-says-and-the-hands-mend.md) and
none of its rules: the order of the motions, the codes and the hints stay.

The page: `apps/mvp/vehicles/*.mjs` (the bays), `apps/mvp/src/region/diag-look/*.mjs`
(the look), `nodes/*.mjs` (the motion), `nodes/common.mjs` (`COAT`, `coated`),
`cars/surfaces.mjs` (`coatOf`). The places: `places` of
`crates/cascade-core/data/mvp-nodes.json`. The check: `apps/mvp/tools/check-nodes.mjs`.

## Context

Alex played the build with all twenty-six machines and said (by voice): «они не попадают
в один стиль с объектом. Где-то они коллизятся с ним, где-то выступают за его границы… Они
не были целостно рассмотрены и не были использованы нормальные референсы».

The machines were drawn alone, white, and hung on finished bodies. The bodies had been
drawn before them and carried their own painted battery, radiator and vents in the same
places. `check-nodes` asked only whether a hand and an eye reach a handle, so it was green.

## Decision

1. **The body has a bay for every machine.** An opening cut to the machine's frame with a
   seam of a few millimetres, walls behind it. What the body had drawn of the same machine is
   gone: there is one battery on a vehicle, and it works.
2. **The face of a shut machine lies in the plane of the skin.** Only what a hand takes
   stands out, 6 cm at most. A drive in a wheel lies behind the plane of the tyre.
3. **A cover wears the vehicle's paint.** In the shape a colour may be a slot of the
   livery (`COAT`: paint, dark paint, accent, rims), and `coated` fills it for the vehicle
   that carries the machine. Only the colours are copied, the shape is one for all liveries. What is
   not a cover is made of the body's own materials: dark casting, iron, alloy.
4. **Colours that mean something stay few:** red cuts the power, orange is taken by the
   hand, pale green is what is open, petrol blue is where the probes go.
5. **The check knows what a player sees.** `check-nodes` is red when the body cuts through a
   machine in a place that one sees, shut, half way or open, and when a shut machine stands
   out before the body round it by more than 6 cm.

## What it costs

- A change of a machine's frame is a change of four bodies. The frames are written down as
  `FRAME` in `diag-look/`.
- The bodies are baked: after a change `node apps/mvp/vehicles/make.mjs` runs for about ten
  minutes, `--near` for seconds while one works.
- Two machines moved: the control unit of the truck lies in the deck at its tail, the drive
  block of the armoured car over its port rear wheel. Alex, 2026-12-24, asked whether both stay: «Да, оба».

## Rejected

- **Only new colours.** The boxes would still cut through the cab and hang before the bumper.
- **Covers as parts of the baked body.** They would take its light and dust for nothing, but
  each moving cover would need a bone of the vehicle and a second owner of its motion.
