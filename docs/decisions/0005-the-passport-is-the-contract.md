# 0005. The passport is the contract between the tracks

Status: accepted, 2026-12-08.

## Decision

The Rust types are the source. `cargo run -p cascade-schema` writes the JSON
Schemas of the passport, the facts and the catalog into `schema/`, with
examples. A test fails if `schema/` is out of date. Views in any language
read passports and send facts in this format.

## Why

Track 2 (the 3D scene) and track 3 (the 2D simulation) move at different
speeds. One contract keeps them one game: the scene can draw the example
passports now and connect to the real core later.
