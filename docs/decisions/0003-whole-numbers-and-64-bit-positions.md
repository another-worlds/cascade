# 0003. Conserved quantities are whole numbers; positions are 64-bit floats

Status: accepted, 2026-12-08. Positions are not in the code yet.

## Decision

- Conserved quantities (dry mass, water and energy; later money and
  materials) are whole numbers in base units: grams and joules, as `i64`.
  Arithmetic is checked: an overflow refuses the action.
- Splits use the largest remainder method, so the parts always add up
  exactly.
- Positions, when they come, are `f64` in world space. A view moves its
  origin to the camera and draws in `f32`.

## Why

- Floats drift: after many collapse and expand cycles, a float sum stops
  matching. Whole numbers do not drift. The 10 000-cycle test shows it on the
  demo farm.
- `i64` grams hold up to 9.2 trillion tonnes. Larger stocks can move to
  `i128`.
- 64-bit positions are how Star Citizen reached the size of a star system
  (ADR 0001). Unreal Engine 5 (Large World Coordinates) and Godot 4
  (double-precision builds) support the same idea.
