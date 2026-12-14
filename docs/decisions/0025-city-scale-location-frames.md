# 0025. Stable location frames and city-scale arrival (Координаты и прибытие)

Status: proposed, 2026-12-14. Author: Codex. Applies Alex's direction for a
city-scale station, coherent planet and stable facades. Findings:
[architecture audit](../research/2026-12-14-hangar-architecture-audit.md).
Extends [ADR 0012](0012-the-greybox-city-is-procedural-and-cheap.md) and
[ADR 0021](0021-day-one-seamless-route.md).

## Context

The planet and ring already have large-scale coordinates. The dock is a
small exterior section without a proved walking route into a ring
district. The ground patches and sphere are separate render treatments
with a visibility threshold. The facade material samples a model matrix
that includes the camera-relative render translation.

## Decision

1. **One spatial model with explicit frames.** Keep positions in the
   common f64 world frame. A planet, a ring sector, a moving craft and a
   fixture may define local frames with a documented transform into that
   world frame. Draw near a floating origin. The view converts only for
   rendering; collision, picking, placement and identity are expressed in
   the world or its declared stable frames. A renderer need not own the
   simulated resources of a far district.
2. **Anchor facade patterns.** Use stable mesh/instance-local coordinates
   for a pattern that travels with a building or vehicle, and a stable
   world or tile datum for regions that share a pattern. Keep stable seeds
   for variation. Separate world-relative height and lighting inputs from
   camera-relative draw transforms. A camera move changes projection and
   distant detail, while the sampled pattern stays on its surface.
3. **Model a district as part of the station.** Keep stable berth,
   connector and district identifiers and shared entry/exit coordinates.
   Author one walkable arrival chain from ramp to dock, district service
   and return. Other districts begin as navigational landmarks with a
   plausible role. Grow geometry by sector with screen-space detail,
   reuse and culling. Build geometry before the route needs it. Test
   delayed loading while the ship advances or holds at a real approach
   point. Visual residency and world state are separate; a sector unload
   cannot remove cargo, cancel a work order or clone a fixture.
4. **Use a single planetary datum.** Derive approach height and the
   tangent orientation of the landing area from the planet, rather than
   using the starting city's vertical axis as the only height. Register
   the landing patch to the orbital representation and blend or overlap
   their detail ranges. Check safe ground clearance, local up and
   recognizable landmarks through descent and return. Full terrain data
   can follow after the single-site proof.

## Alternatives and trade-offs

Art-only enlargement provides an impressive arrival quickly and leaves
district reachability unproved. Loading the whole detailed ring at once
might simplify initial construction, with high frame and memory cost.
An inhabited sector attached to the shell gives a measurable route and
retains the larger layout for later growth. A stable shader datum keeps
the procedural facade and also works with camera-relative rendering.

## Acceptance

- At the same projected surface point, the facade pattern remains
  attached when walking sideways, rising in a lift or changing the render
  origin. Cover a fixed instance and a moving/rotated asset. Across LOD,
  track identity and expected fading. Measure actual rendered behavior on
  representative hardware as well as shader/coordinate invariance.
- Walk or ride from the berth to one usable service and back without
  changing page. Verify shared endpoints, continuous movement, collision
  and preserved fixture/cargo state after unload and return.
- Run a synthetic delayed-geometry traversal. Check frame outliers and
  control during arrival. Report frame-time distribution and asset peaks
  from approach, district and descent on named hardware. Agree the budget
  before growing content.
- Inspect the globe, descent and the landing site for consistent scale,
  clearance, horizon and local orientation. Reuse the A/B route
  tests and add automated new-location checks once the fixture exists.

## Basis

[ADR 0003](0003-whole-numbers-and-64-bit-positions.md),
[ADR 0012](0012-the-greybox-city-is-procedural-and-cheap.md),
[ADR 0014](0014-keep-the-greybox-frame-light.md),
[ADR 0015](0015-hide-what-is-behind-the-room-walls.md),
[WORLD](../rules/world.md).
[Camera-relative rendering example](https://frozenfractal.com/blog/2024/4/11/around-the-world-14-floating-the-origin/).
