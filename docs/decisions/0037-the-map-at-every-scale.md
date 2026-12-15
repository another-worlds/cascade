# 0037. The map at every scale, from the room to the star system (Карта всех масштабов)

Status: accepted, 2026-12-15. Author: Claude. Product basis: Alex, 15
December, passed on by the vision session: «Есть еще у игрока будет карта его
локального хаба и карта… чтобы StarMap был на уровне, условно, от корабля, до
окружающего пространства и до космоса». It grows the star map of ADR 0034
(the wrist device, tab 3).

## Context

The wrist's map was one picture: the planet, the city and station ST-400,
drawn out of scale. It could not show where the body is in a room or in its
district, the city's tiers, or anything past the station. A player in a city
of tiers needs the local map most, and the vision asks for a world of
systems joined by gates.

## Decision

1. **One map, one camera, one zoom, across eleven orders of magnitude.**
   Six stops: «Здесь» (the room, or «Корабль» in the seat; 40 m), «Ярус»
   (250 m), «Район» (the tower, the metro and the spaceport, the local hub;
   2.8 km), «Город» (32 km), «Орбита» (2000 km) and «Система» (17 AU). The
   width of the map is a power of ten that eases toward the chosen stop, so
   the zoom is smooth from metres to astronomical units.
2. **Near scales are a hologram of the real world.** A second camera over
   the body draws the scene into a small texture (760 × 441) that the wrist
   shows. Every solid thing is drawn with one material:
   - it is coloured by height, with a contour line at every level of the
     city (3.5 m, ADR 0035), every 10 levels, and every 100 levels further
     out;
   - it is cut to a slab around the body's floor, so a room reads from
     inside, and the slab widens with the scale until it holds whole towers;
   - glass, the sky, haze and beams of light are left out.
   The map is drawn from the world itself, so every place has a map at once:
   the hab, the hub, the repair floor, the hangars, the ship and the station.
3. **Far scales are drawn on a canvas with the same camera** (semantic zoom):
   the planet's limb with parallels and meridians and the air over it, the
   station and its ring, the day's route in magenta, and then the star, the
   orbits, an asteroid belt, the planets and the gate to the next system. The
   hologram fades out as the planet fades in. The planet and the station are
   true to scale (ADR 0031); the system's names are working names (the lore
   has none yet), and the map says so.
4. **Each scale labels its own places**: the flat, the hub (level 91), the
   metro line, the spaceport, booths Б-12 and Б-15, hangar 12, Hangar Т-3,
   the ship and the giant freighter. A label that would cover another tries
   the other side, and is left out if that side is taken too. A ruler at the
   side shows the city's three tiers (ADR 0035), the levels that matter and
   the body's level.
5. **The scale follows what the body does**, as a «zoom by context»: the room
   on foot, the city on the climb, the orbit above 3 km. The wheel or `−` and
   `=` choose a stop, and the choice holds until the wrist goes down.
6. **Cost.** The map draws only while it is open, and the hologram only
   at near scales: 15 times a second up close, 7.5 times a second from «Район»
   out, and every other frame while the scale moves. What would be smaller
   than a pixel or two at the scale, and what lies wholly above or below the
   slab, is not drawn at all. The map pass is not counted in the frame budget
   of `measure.mjs`, which measures the view; its own count is given in the
   pull request.

The map only reads positions; it moves nothing (ADR 0001). It is a module
beside the page, `apps/greybox/map.mjs` (ADR 0030).

Not yet: the map in Hangar Т-3 (the hall still uses its own wrist), markers
for the task's goal, rotating and panning the map by hand, the map on the
ship's MFD, and a sound for the zoom.

## Sources

- Star Citizen Alpha 3.23: the star map became the Maps app, with an
  interior map of the place you are in, a minimap and a zoom out to the
  system: https://starcitizen.tools/Update:Star_Citizen_Alpha_3.23.0 and
  https://survivortohero.com/inside-star-citizen-maps-and-apps/
- Zooming user interfaces and semantic zoom (each scale shows its own
  detail): https://www.wikipedia.org/wiki/ZUI
- Exponential zoom for scales from planets to galaxies (Fu et al., «Scale
  Wim», the Celestia approach):
  https://webarchive.lib.cuhk.edu.hk/20210324165217mp_/http:/www.cse.cuhk.edu.hk/~cwfu/papers/scalewim/paper/scalewim_conf.pdf
- A map that zooms to the scale of what the player does:
  https://kwikrick.itch.io/amazing-space-adventure/devlog/518842/a-frame-around-the-universe
