// What is heard on the city's main walk (city stage 1, ADR 0090). ПВ-050: in
// Lorville a place is known by ear before it is seen: a kitchen hisses, a
// machine breathes in the wall, the loudspeaker says something behind the
// corner. Here are the voices of such things and the points they stand at;
// audio/director.mjs asks once a frame and keeps the levels in its own table.
//
// Everything is made of oscillators and noise, as the rest of the sound
// (decided by the agent, Лёша не смотрел).
import {VOICES, kit} from '../audio/voices.mjs';

Object.assign(VOICES, {
  /** A kitchen: fat hisses in the pans, the hood draws the air. */
  kitchen: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), hiss = k.gain(0.34), am = k.gain(0.8);
    k.chain(k.noise('white'), k.filt('highpass', 2300), k.filt('bandpass', 5200, 0.55), hiss, am, g);
    k.lfo(0.31, 0.20, hiss.gain); k.lfo(0.83, 0.10, hiss.gain); k.lfo(9.7, 0.10, am.gain);
    k.chain(k.noise('brown'), k.filt('lowpass', 330), k.gain(0.55), g);
    k.chain(k.osc('triangle', 117), k.filt('lowpass', 300), k.gain(0.10), g);
    return {sources: k.sources};
  }},
  /** People at the tables: a murmur without words. */
  murmur: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), am = k.gain(0.45);
    k.chain(k.noise('pink'), k.filt('bandpass', 560, 1.3), am, g);
    k.lfo(3.4, 0.17, am.gain); k.lfo(5.2, 0.11, am.gain); k.lfo(0.29, 0.14, am.gain);
    k.chain(k.noise('pink'), k.filt('bandpass', 1450, 2.8), k.gain(0.10), g);
    return {sources: k.sources};
  }},
  /** Washing drums: they turn slowly, the water falls inside. */
  drums: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), water = k.gain(0.30), thump = k.gain(0.5);
    k.chain(k.noise('pink'), k.filt('bandpass', 430, 1.1), water, g);
    k.chain(k.noise('brown'), k.filt('lowpass', 95), thump, g);
    k.lfo(0.86, 0.24, water.gain); k.lfo(0.86, 0.42, thump.gain); k.lfo(1.09, 0.16, thump.gain);
    k.chain(k.osc('sawtooth', 97), k.filt('lowpass', 230, 1.1), k.gain(0.10), g);
    return {sources: k.sources};
  }},
  /** Big slow fans in a wall: the building breathes. */
  fans: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), air = k.gain(0.42);
    k.chain(k.noise('pink'), k.filt('bandpass', 290, 0.8), air, g);
    k.lfo(3.1, 0.15, air.gain); k.lfo(0.17, 0.08, air.gain);
    k.chain(k.noise('brown'), k.filt('lowpass', 170), k.gain(0.7), g);
    for (const [f, a] of [[46.5, 0.16], [47.1, 0.12], [139, 0.03]]) k.chain(k.osc('sine', f), k.gain(a), g);
    return {sources: k.sources};
  }},
  /** Three pumps, each at its own pace: a soft thud, the water in the pipes. */
  pumps: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), water = k.gain(0.20);
    for (const [f, hz, a] of [[58, 1.31, 0.30], [66, 1.07, 0.24], [51, 1.58, 0.20]]) {
      const am = k.gain(a * 0.55);
      k.chain(k.osc('triangle', f), k.filt('lowpass', 190), am, g);
      k.lfo(hz, a * 0.5, am.gain);
    }
    k.chain(k.noise('pink'), k.filt('bandpass', 760, 0.9), water, g);
    k.lfo(1.31, 0.10, water.gain); k.lfo(0.23, 0.05, water.gain);
    return {sources: k.sources};
  }},
  /** Transformers: the hum of the mains and its even harmonics, a breath of the cooling fins. */
  transformers: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), am = k.gain(0.8);
    for (const [f, a] of [[100, 0.30], [200, 0.12], [300.6, 0.05], [100.7, 0.16]]) k.chain(k.osc('sine', f), k.gain(a), am);
    k.chain(am, g);
    k.lfo(0.31, 0.16, am.gain);
    k.chain(k.noise('pink'), k.filt('bandpass', 520, 1.1), k.gain(0.05), g);
    return {sources: k.sources};
  }},
  /** A winding engine: the motor's drone, the teeth of the gear, the rope on the drum. */
  winch: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), teeth = k.gain(0.10), rope = k.gain(0.05);
    k.chain(k.osc('sawtooth', 61.5), k.filt('lowpass', 250, 1.2), k.gain(0.26), g);
    k.chain(k.osc('sine', 123.4), k.gain(0.07), g);
    k.chain(k.noise('pink'), k.filt('bandpass', 980, 2.4), teeth, g);
    k.lfo(8.6, 0.08, teeth.gain);
    k.chain(k.noise('white'), k.filt('bandpass', 2900, 5), rope, g);
    k.lfo(0.47, 0.04, rope.gain);
    return {sources: k.sources};
  }},
});

/** Where it sounds, in the city's metres: the voice, the point, the metres of full level and of silence, the level; room: the kind of room it stands in (a yard if not said, 'open' under the sky). */
const POINTS = [
  // The house: the fan in the gable, the voices on the benches, the screen of the common room, the pumps of the water works.
  {voice: 'fans', at: [59.7, 143.0, -72.0], ref: 1.6, far: 11, gain: 0.05, room: 'apartment'},
  {voice: 'pumps', at: [48.6, 140.8, -69.0], ref: 1.8, far: 12, gain: 0.04, room: 'home_corridor'},
  {voice: 'fans', at: [44.6, 27.1, -67.0], ref: 5, far: 30, gain: 0.08, room: 'home_lobby'},
  {voice: 'murmur', at: [52.6, 21.3, -62.0], ref: 3.5, far: 20, gain: 0.045, room: 'home_lobby'},
  {voice: 'murmur', at: [42.6, 21.6, -55.4], ref: 1.6, far: 11, gain: 0.05, room: 'home_lobby'},
  {voice: 'pumps', at: [56.0, 20.8, -83.0], ref: 4, far: 26, gain: 0.12, room: 'passage'},
  // «Двор 7»: the noodle bar, its tables, the laundry, the intakes of the tower.
  {voice: 'kitchen', at: [50.9, 22.1, -33.6], ref: 2.2, far: 24, gain: 0.085},
  {voice: 'murmur', at: [45.6, 22.0, -34.4], ref: 3, far: 18, gain: 0.05},
  {voice: 'drums', at: [40.3, 21.0, -31.2], ref: 2, far: 17, gain: 0.10},
  {voice: 'fans', at: [45.5, 30.0, -47.6], ref: 7, far: 44, gain: 0.085},
  // «Проход 1»: the pumps behind the window, the air in the trench over the head.
  {voice: 'pumps', at: [27.5, 21.0, -46.0], ref: 2.5, far: 22, gain: 0.11, room: 'passage'},
  {voice: 'fans', at: [30.0, 25.6, -41.5], ref: 4, far: 22, gain: 0.045, room: 'passage'},
  // «Колодец»: the winding engine in the wall, the works at the bottom of the shaft.
  {voice: 'winch', at: [-1.2, 22.1, -34.0], ref: 3, far: 28, gain: 0.10, room: 'works'},
  {voice: 'fans', at: [8.5, 13.0, -34.0], ref: 8, far: 36, gain: 0.11, room: 'works'},
  // «Проход 2»: the tea stall, the voices of the shop, the water in the great main.
  {voice: 'kitchen', at: [-14.8, 21.3, -28.6], ref: 1.8, far: 14, gain: 0.05, room: 'passage'},
  {voice: 'murmur', at: [-8.5, 21.4, -17.5], ref: 3, far: 18, gain: 0.05, room: 'passage'},
  {voice: 'pumps', at: [-20.0, 24.6, -26.3], ref: 4, far: 20, gain: 0.05, room: 'passage'},
  // «Развилка»: the fan overhead, the transformers behind the mesh.
  {voice: 'fans', at: [-29.1, 27.6, -20.0], ref: 5, far: 30, gain: 0.12, room: 'works'},
  {voice: 'transformers', at: [-25.2, 21.2, -18.7], ref: 2, far: 16, gain: 0.07, room: 'works'},
  // «Терминал 1»: the engine behind the glass, the voices at the desk, the claw under the ridge.
  {voice: 'fans', at: [-57.0, 21.0, -28.0], ref: 9, far: 50, gain: 0.12, room: 'hall'},
  {voice: 'murmur', at: [-43.0, 21.4, -12.5], ref: 4, far: 24, gain: 0.06, room: 'hall'},
  {voice: 'murmur', at: [-66.0, 21.4, -19.0], ref: 4, far: 22, gain: 0.04, room: 'hall'},
  {voice: 'winch', at: [-63.0, 28.0, -16.0], ref: 5, far: 26, gain: 0.05, room: 'hall'},
  // «Досмотр»: the scanner hums, the air runs in the black ducts.
  {voice: 'transformers', at: [-84.9, 22.4, -16.9], ref: 2, far: 15, gain: 0.08, room: 'passage'},
  {voice: 'pumps', at: [-85.0, 20.9, -11.8], ref: 2, far: 14, gain: 0.05, room: 'passage'},
  // «Площадка 1»: the fans of the engine hall, the pumps under the gallery and in the works, the trolley on the girder.
  {voice: 'fans', at: [-100.6, 28.0, -2.2], ref: 8, far: 50, gain: 0.12, room: 'open'},
  {voice: 'pumps', at: [-128.0, 21.0, -23.0], ref: 2.5, far: 20, gain: 0.07, room: 'open'},
  {voice: 'pumps', at: [-136.0, 21.2, 28.0], ref: 3, far: 26, gain: 0.10, room: 'open'},
  {voice: 'winch', at: [-131.0, 38.4, 23.5], ref: 8, far: 46, gain: 0.05, room: 'open'},
];
/** What is heard now and then: a one-shot, where, the seconds between two of them. */
const NOW_AND_THEN = [
  // The doors of the parcels' lockers; the voice of the house over the lift.
  {shot: 'clunk', at: [50.2, 21.1, -61.0], ref: 3, far: 20, gain: 0.12, every: [12, 28], room: 'home_lobby'},
  {shot: 'pa', at: [62.0, 24.6, -67.0], ref: 5, far: 30, gain: 0.16, every: [58, 95], then: ['announce', 2.0, 0.12], room: 'home_lobby'},
  {shot: 'clink', at: [50.4, 21.9, -33.4], ref: 2.5, far: 20, gain: 0.5, every: [3.5, 8]},
  {shot: 'clunk', at: [45.5, 26.6, -37.7], ref: 5, far: 40, gain: 0.16, every: [11, 26]},
  {shot: 'clunk', at: [9.3, 19.0, -34.0], ref: 6, far: 40, gain: 0.20, every: [9, 21], room: 'works'},
  // The dispatcher over the stair.
  {shot: 'pa', at: [52.2, 27.4, -40.3], ref: 6, far: 34, gain: 0.20, every: [42, 70], then: ['announce', 2.0, 0.15]},
  // The dispatcher over the portals of «Терминал 1».
  {shot: 'pa', at: [-78.6, 27.6, -16.0], ref: 9, far: 60, gain: 0.22, every: [46, 78], then: ['announce', 2.0, 0.17], room: 'hall'},
  {shot: 'clunk', at: [-67.0, 21.4, -9.0], ref: 4, far: 26, gain: 0.14, every: [8, 19], room: 'hall'},
  // The workshop of the berth, the trolley at the end of its rails, the dispatcher in the strip window.
  {shot: 'clink', at: [-111.0, 21.2, 29.0], ref: 3, far: 28, gain: 0.45, every: [4, 11], room: 'open'},
  {shot: 'clunk', at: [-150.0, 33.0, 23.5], ref: 9, far: 60, gain: 0.20, every: [14, 30], room: 'open'},
  {shot: 'pa', at: [-111.6, 26.5, -23.6], ref: 10, far: 70, gain: 0.20, every: [52, 88], then: ['announce', 2.0, 0.16], room: 'open'},
];

/**
 * Put the voices of the places near the ears into the director's table.
 * @param T the table @param o eye (the place's metres), room (its kind), t, rnd, toEar(p) from the place's metres, fall(d, ref, far), fire(name, o)
 */
export function cityVoices(T, {eye, room, t, rnd, toEar, fall, fire}) {
  // Through a doorway a place is heard fainter.
  const near = (q) => ((room ?? 'open') === (q.room ?? 'yard') ? 1 : 0.4) * fall(Math.hypot(q.at[0] - eye[0], q.at[1] - eye[1], q.at[2] - eye[2]), q.ref, q.far);
  for (const q of POINTS) {
    const k = near(q);
    if (k > 0.004 && k * q.gain > (T[q.voice]?.gain ?? 0)) T[q.voice] = {gain: q.gain * k, pos: toEar(q.at), tc: 0.15};
  }
  for (const q of NOW_AND_THEN) {
    const k = near(q), [a, b] = q.every;
    if (k < 0.03) { q.next = null; continue; }
    if (q.next == null || q.next - t > b) q.next = t + a * (0.4 + 0.6 * rnd());
    if (t < q.next) continue;
    fire(q.shot, {gain: q.gain * k, pos: toEar(q.at), wet: 0.4});
    if (q.then) fire(q.then[0], {gain: q.then[2] * k, pos: toEar(q.at), wet: 0.5, delay: q.then[1]});
    q.next = t + a + (b - a) * rnd();
  }
}
