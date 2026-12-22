# 0052. The planet, moon, belt and station in colour, at Star Citizen's scale (Планета в цвете, масштаб как в Star Citizen)

Status: accepted, 2026-12-20, on Alex's word; merged to `main` only with the
verbal OK of Alex and Misha (CONTRIBUTING.md). Author: Claude. Point 1 is
Alex's own decision. Point 2 was decided by Claude on Alex's instruction,
with Star Citizen as the reference. Point 3 is Claude's technical direction.
Alex has not read this file. Changes point 6 of
[ADR 0031](0031-the-flight-to-the-station.md) (the radius of the planet) and,
for these bodies only, «art comes after the grey works» of
[ADR 0009](0009-scale-and-tests-from-day-one.md), point 6.

## Context

On the call of 20 Dec 2026 Alex asked for a beautiful starry sky and sun,
glare, light and the scattering of the atmosphere, the shape of the planet,
clouds, trees, oceans outside the city, «чтобы планета смотрелась как
планета красиво с орбиты», and the same for the moon, its asteroid belt and
the station. He lifted the greybox rule for them: «давай даже для спутника,
для планеты мы отключим необходимость грейбокса … цвета там разрешим»
(voice; speech recognition may have misheard words). The research is
[ПВ-038](../research/2026-12-20-planet-rendering.md) (about 300 sources).

Asked whether to keep honest distances, so that the moon is a small disc in
the sky, or to move it closer, Alex said: «делай так, как это обычно делают
под Star Citizen и так далее». Asked whether to write this ADR: «Да,
подготовь все и запуш» (both 20 Dec 2026, voice).

Today the greybox draws a sphere of 6 371 km under a flat city (ADR 0031,
point 6; `PLANET_R` in `apps/greybox/flight-path.mjs`), and the MVP minimum
(version 3, [../plans/mvp-minimum.md](../plans/mvp-minimum.md)) asks for one
planet, one moon with a belt, a station over the city and a quantum jump of
10–20 s to the moon, at most 30 s for the whole quantum leg.

## Decision

1. **Colour for the planet, the moon, the belt and the station.** These
   bodies are drawn with colour, light and atmosphere from now on: the sky,
   the sun, the planet's surface, clouds, oceans, forests and city lights as
   seen from flight and from orbit, the moon, the belt and the station
   against them. The exception covers only these bodies; for everything
   else ADR 0009 stands as it is. [Alex, 2026-12-20]
2. **The scale of the system follows Star Citizen** (numbers from
   [ПВ-037](../research/2026-12-20-sc-world-scale.md), sections 3–4, which
   cite the Star Citizen wiki and game data):

   | | Cascade | Star Citizen reference |
   | --- | --- | --- |
   | Planet | radius 1 000 km, atmosphere about 100 km | Hurston and microTech: radius 1 000 km, atmosphere 100 km (planets shrunk 5–6 times from the lore) |
   | Moon | radius 300 km, no atmosphere | Yela: 313 km |
   | Planet to moon | 60 000 km | moons stand 50 000–117 000 km from their planets (Hurston → Arial about 52 000 km, Crusader → Yela about 79 000 km) |
   | Belt | around the moon | Yela's belt, with Grim HEX in it |
   | Quantum drive | accelerates at 7.9 Mm/s², spool about 7 s, calibration about 5 s | Huracan: 303.5 Mm/s top speed, 7.9 Mm/s² first stage, spool 7.2 s, calibration 5–10 s |
   | Station over the city | stays at 405 km (ADR 0031) | Everus Harbor over Lorville, Port Tressler over New Babbage |

   What the player gets (Claude's estimate, camera 60° vertical at 1080p):
   the flight to the moon is about 5.5 s, the whole jump about 17–18 s,
   inside the 30 s limit; from the city the moon is a disc of about 0.57°,
   about 10 px, close to how Earth's Moon looks (0.52°); from the moon the
   planet is about 1.9°, about 34 px; from the station the planet fills
   90–100° of the view. Sizes in the sky are not faked, as in Star Citizen:
   the sense of scale comes from the approach, when a body grows in the
   window.
3. **How it is drawn: one planet, one set of maps** (ПВ-038). The core
   computes the planet's maps in 64 bits (height, biome, forest, city mask,
   lights, weather), and every level of detail reads the same maps, so
   nothing changes colour or density on the way from the ground to orbit:
   tree → impostor → canopy in the ground shader → colour of the planet;
   building → merged tile → city lights; wave → normal → sun glint. The
   renderer stays on three.js and WebGL2 (ADR 0010); new materials are
   written so that a later move to WebGPU is a change of renderer. The
   order of work is the plan of ПВ-038: the planet and sky from orbit first,
   then the take-off from the city, then the moon and the belt up close.

## Options considered

- **Keep the 6 371 km planet.** No: Alex asked for Star Citizen's way, and
  Star Citizen shrinks its planets 5–6 times; a 1 000 km planet also shows
  its curve from a low flight, which helps the sense of scale.
- **Move the moon closer (20 000–30 000 km) so it is a large disc.** No:
  Star Citizen keeps its moons at 50 000–117 000 km and does not fake their
  size; the jump would also need a slower drive to last 10–20 s.
- **Keep everything grey until art.** No: Alex lifted the rule for these
  bodies; a planet without atmosphere and light reads as a plastic ball
  (ПВ-038), and their look is the sense of scale the MVP is about.

## Consequences

- **Code is not changed by this ADR.** `PLANET_R = 6371000` in
  `apps/greybox/flight-path.mjs` and the sphere of ADR 0031 stay until the
  pull request that builds the new planet; that pull request changes them,
  checks the route bot and the frame budget, and names this ADR.
- **The city stays flat** in its own local frame, with gravity −y inside it,
  as in ADR 0031; at R = 1 000 km the ground under a plane drops about
  4.5 m at 3 km and «down» turns by 0.17°, so the terrain is levelled under
  the city with a ring of 1–2 km and gravity points to the planet's centre
  outside it (ПВ-038, a proposal for the building pull request).
- *Note, 2026-12-22.* Alex asked for a city with no ground level that sinks into a
  rift («раскол»), and for a sense of scale ([visual-target.md](../design/visual-target.md),
  a draft). A flat plate levelled with a ring of 1–2 km does not fit that city:
  the building pull request cuts the rift into the terrain and picks a wider
  ring. The same day Alex was asked whether to make the city (Lorville is its reference) and
  the city inside the station's ring in colour, and answered «Да, в цвете». So point 1 now
  covers these two places as well; their shape is still checked on a grey model first,
  and everything else stays grey as before.
- **Navigation height is apart from the station's height.** At R = 1 000 km
  a straight line between neighbouring beacons clears the surface only above
  about 414 km (MVP minimum, Astra's review 2), close to the station's 405 km;
  routes check the whole arc around the body.
- **Speed and streaming.** With this drive the jump to the moon peaks near
  21 700 km/s, about 360 km a frame at 60 frames a second (Claude's
  estimate; the MVP minimum used 6 667 km/s and 111 km a frame). The
  conclusion stays: check interception and obstacles along the whole
  segment, and prepare the place of arrival from the moment the route is
  chosen.
- The atmosphere is a real scattering atmosphere, seen from the ground and
  from orbit, as Alex asked on 20 Dec («искажение атмосферы»); the MVP
  minimum's earlier line «атмосфера только облаками» is read in that light.

## Sources

- [ПВ-038](../research/2026-12-20-planet-rendering.md): rendering the planet,
  moon, belt and station from the ground to orbit; notes and about 300
  sources in [../research/notes/planets/](../research/notes/planets/README.md).
- [ПВ-037](../research/2026-12-20-sc-world-scale.md): Star Citizen world
  scale; its sources include https://starcitizen.tools/Hurston,
  https://starcitizen.tools/Crusader, https://api.star-citizen.wiki/items/huracan
  and https://starcitizen.tools/Guide:Quantum_travel_mechanics.
- [MVP minimum, version 3](../plans/mvp-minimum.md): the world, the 30 s
  limit, the technical risks.
