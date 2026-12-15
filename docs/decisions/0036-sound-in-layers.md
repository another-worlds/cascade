# 0036. Sound in layers, made in the browser (Звук слоями)

Status: accepted, 2026-12-15. Author: Claude. Product basis: Alex's
assignment «Каскад: задание сессии на доводку этапа А», proposal 1 («Звук.
Объёмный звук ангара, города и инструментов по схеме среза: слои, гул от
питания, звуковые события мира»), approved with «доделай всё остальное».

## Decision

1. **Synthesised with Web Audio, no files**: noise beds (white and brown)
   through filters, oscillators for hums and engines, short noise bursts
   with a falling tone for events. Nothing to download, nothing to license.
2. **Layers by place**: the city bed outdoors (dimmer under a roof, dimmest
   in the hall); the hum of the hangars and of Hangar T-3, whole when the
   ship has power and broken without (the slice: «гул ангара зависит от
   питания»); the metro car on its rail; the ship's drive rising with speed
   and the quantum drive; the low end of the giant freighter by distance.
3. **Events**: footsteps every 0.7 m; the hand's click when the core accepts
   an act and a dull knock when it refuses (sound before the screen); the
   visor's boot chirp; the wrist's shimmer.
4. **It starts on the first click** (the browser's autoplay rule); tests and
   Node run without it.

Next: positional sound (HRTF panners), the visor's and the station's voices,
the tools of the hall.

## Later

2026-12-15, the first wave of the tactile slice after stage А (the plan,
«After stage А»): **sounds of things
have a place.** The ear is the eyes (the listener at the camera, turned with
it). The giant freighter and the metro car are heard through a binaural
(HRTF) panner from where they are; their loudness keeps its own law (the
giant by distance up to 4.5 km, the car by distance up to 400 m while it
moves), the panner gives only the direction. Sources are placed relative to
the ear, so the 400 km to the station never cost the precision of Web
Audio's numbers. Checked in headless Chromium: turning from east to west moves
the giant and the car from the right to the left.

2026-12-16: **the hand and the hall.** The click and the body of an act the
core accepts, and the dull knock of one it refuses, come from the place of the
thing, through a one-shot HRTF panner (the slice: «щелчок и тело идут из
точки предмета»). In the hangars, the repair floor and the hall a far clank of
metal sounds every 9–21 s from a random side 25–60 m away, duller with
distance. While the hands work (the interaction mode on F, the parts of a
module), the city and the hum step back to about half. A value that is not a
number is skipped, so a sound never stops the frame.

## Sources

- Hardspace: Shipbreaker sound systems, https://www.audiokinetic.com/en/sound-in-the-silence-of-space-the-systems-of-hardspace-shipbreaker
- Half-Life: Alyx VR sound (layers: transient, body, low end, tail), https://asoundeffect.com/half-life-alyx-vr-sound/
- MDN, Web Audio spatialization basics, https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Web_audio_spatialization_basics
