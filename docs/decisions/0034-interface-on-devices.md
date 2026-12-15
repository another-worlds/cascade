# 0034. The interface lives on devices: visor, wrist, MFDs (Интерфейс на устройствах)

Status: accepted, 2026-12-15. Author: Claude. Product basis: Alex, 15
December: «подумай над лучше интерфейс по прототипу Star Citizen, также
корабельный интерфейс MFD. Сделай карту, которая будет вот как Star Map». It
answers question 2 of the [vision review](../research/2026-12-15-vision-review.md)
(the carrier of hints and state) with its first option, as in Star Citizen,
and closes step А9 of [the plan](../plans/greybox-end.md): BODY-3.

## Context

Until now «Первый день» drew its interface as HTML over the view: the task,
the wallet line, the passport card of a thing, the action hint, messages,
the call, the key help and the end card, 10–14 layers in three places of the
route (ADR 0029). BODY-3 says every interface has a carrier in the world or
on the body.

## Decision

1. **Two devices on the body, known to the core.** The day's core has a
   visor (worn or not) and a wrist device (raised or not), with `Wear` and
   `Wrist` acts; the wrist projects only with the visor on. The page draws
   them only as the core says.
2. **The visor** (Star Citizen's visor and lens): a line at the bottom of
   sight (wallet, height, speed, time), the task at the top left, messages
   one at a time, the incoming call, corner brackets, and a boot of 0.9 s when
   it is put on at the start of the day. **One label by gaze**, beside the
   thing, only within reach, the action key on it (SC 3.23: about 2 m, one at
   a time). They are planes in the 3D scene that follow the eyes, drawn over
   the world (no depth test), never culled.
3. **The wrist device** (Star Citizen's mobiGlas): Tab raises the forearm and
   a holo screen over it; keys 1–5 choose its apps: the task and journal, the
   accounts of the world (money only moves between them), **the star map**,
   the cargo, the controls. The end of the day is shown on it.
4. **The star map**: the system as a hologram in perspective — the planet in
   meridians and parallels, the city, station ST-400 with its ring, the route
   in magenta, the ship blinking where it is. The heights are drawn larger
   than true, and the map says so.
5. **The ship's MFDs**: three screens on the console of S-12 before the pilot,
   live in flight — NAV (the star map, speed, height, distance), SYS (the
   power module, the fuse, the drive, the cargo), ST-400 (landing clearance,
   arrival). Page keys down the right side of the bezel, the lit one is the
   page (F-16 option keys, SC 4.x MFD). In the seat the head turns with the
   mouse, to look down at them; the eyes stay in the seat (BODY-1).
6. **Colours** (FAA AC 25-11B and the dark cockpit): white data, green normal,
   cyan selectable, amber caution, red warning, magenta only the active route;
   a calm panel is dim. Screens have scan lines and a little noise.
7. **BODY-3 is strict.** The only HTML over the view is the crosshair and the
   menus of EX-1 and EX-2; `layers.browser.mjs` runs with `LAYERS_STRICT=1`
   in CI. The system menu offers «Начать сначала» after the day.

## Evidence

Pictures in Chromium (headless): the visor booting in the hab, the label by
gaze at the terminal of Б-12, the wrist with the star map and the accounts,
the MFDs during the climb and over the pad, the end of the day on the wrist.
The layer count is 0 in the hab, booth Б-12 and the hangar. The route bot
plays both days with the visor worn. Core test
`the_wrist_projects_only_with_the_visor_on`; the property test plays both
acts.

## Sources

- RSI, «Design Notes: MobiGlas»: a device of the character, two outputs (AR
  lens and the holo over the forearm),
  https://robertsspaceindustries.com/en/comm-link/engineering/14466-Design-Notes-MobiGlas
- Star Citizen 3.23: interaction labels within about 2 m, one at a time,
  https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0
- Star Citizen 3.24.2: MFDs replace the old HUD, pages chosen by keys,
  https://starcitizen.tools/Update:Star_Citizen_Alpha_3.24.2
- FAA AC 25-11B, Electronic Flight Displays, colour sets,
  https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_25-11B.pdf
- F-16 MFD option keys (simulator wiki), https://wiki.hoggitworld.com/view/MFDs_(Typical)
- The dark cockpit, https://www.lean.org/the-lean-post/articles/the-dark-cockpit-what-aviation-can-teach-lean-leaders/
