# 0002. Rust for the core

Status: accepted, 2026-12-08.

## Context

The core must run inside servers for many years. It must be exact and
deterministic. It must run in a browser for the 2D view and for showings, and
it must connect to a 3D engine later.

## Decision

Write the core in Rust.

## Why

- No garbage collector, so server ticks stay steady.
- Exact whole numbers and 64-bit floats are built in.
- It compiles to WebAssembly, so the 2D view can run in a browser from a link.
- Engines can call it: Godot through godot-rust (GDExtension), Unreal through
  a C interface.
- Strong types and property tests make large changes safe.

## Options not taken

- TypeScript: the fastest way to show something in a browser, but a weak base
  for servers at scale. It can still draw the 2D view.
- C++: the language of Star Engine and Unreal, but slower to change safely.
- Python: quick to write, but too slow for a server tick.

## Consequences

Other languages talk to the core through the JSON contracts in `schema/`
(ADR 0005).
