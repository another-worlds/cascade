# 0115. A box of spares in the bed (Отсек запасных в кузове)

Date: 2026-12-26. Status: built by Claude in the gameplay branch, Alex has not looked.

## Context

Alex decided on 2026-12-24 that spares are the player's choice: his own compartment in the bed, or a mechanic on call. The mechanic is there
(ADR 0106). The numbers of the compartment were set the same day ([task](../tasks/2026-12-24-field-diagnostics.md), «Запасные»), its model and
its eighteen nests were drawn ([list of parts](../tasks/2026-12-24-cooler-and-kit-parts.md), 6). The diagnostic case holds three spares, so on
the road one could mend one machine out of six.

## Decision

1. **The box is a thing of the core** (`region/bay.rs`): in which vehicle it stands and which spares lie in it, each one a thing. A spare is
   bought off the shelf of a workshop and is somewhere from then on: in a nest, on the lid, in the case, or in a machine.
2. **A workshop puts it in and takes it out**, for the rover only. The empty box costs 45 credits, the spares what they cost on the shelf. With it no
   crate of 1 SCU stands in the bed, and of loose things 414 litres go in, not 480. Taken out, it waits at that very workshop with all that
   lies in it; the box of a rented rover that went back waits at the garage.
3. **It feeds the case, the case feeds the machine.** A spare goes from the drawer into the nest of the case that is its own, and what lay there
   comes back into the drawer. When its nest is full, it lies on the lid, three at most. So the repair stays one and the same everywhere:
   by the case at the machine.
4. **By the hand** (BODY-2, BODY-3): one looks at the bar and pulls the drawer out, one looks at a part and takes it. How many are inside, what is
   missing and what it costs is seen on the drawer itself and in the line under the dot; there is no list over the view. The drawer shuts when the vehicle goes.

## Consequences

- One who takes no cargo can mend every machine of the rover far from a workshop. One who takes a crate calls the mechanic.
- Other vehicles: «Вол» has units of another size and would give one of its six cells; «Рысь» and the buggy have no bed. Not built.
- Checks: `region::bay` in the core (money and spares are whole, the crate, the litres), `route-diag:bay` by hands on the page.
