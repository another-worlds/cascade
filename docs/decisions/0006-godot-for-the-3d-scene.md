# 0006. Godot 4 for the 3D tutorial scene

Status: accepted, 2026-12-09. Alex chose it. Since 2026-12-11 the greybox
stage runs in the browser instead; Godot stays an option for the full client
(ADR 0010).

## Context

Track 2 needs a first-person scene with much content and little
architecture. It must show the modular world, be easy to show to outside
people, and connect to the core later.

## Decision

Godot 4.

## Why

- The core can plug in directly: godot-rust (GDExtension) lets Godot call
  Rust code.
- A double-precision build of Godot holds large coordinates, the same idea as
  the 64-bit positions of the core (ADR 0003).
- It is light and open: a small editor, the MIT license, no royalties.

## Cost

- Out of the box, the picture is simpler than in Unreal Engine 5, so the art
  style must carry the look.
- A double-precision build needs its own export templates. The tutorial city
  is small, so the scene starts on the standard build.

## Consequences

`apps/scene3d` becomes a Godot 4 project. It reads the example passports in
`schema/examples/` first, and talks to the core through godot-rust later.
