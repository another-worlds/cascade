// How the main pump and the sorting line sound (region/pump.mjs, sorter.mjs),
// synthesized like everything here. The pump's voice tells its trouble before
// the needles do: a clogged filter whistles and pulls air, a stuck valve
// makes the motor groan, a torn coupling knocks at every turn.
import {ramp} from '../audio/engine.mjs';
import {VOICES, kit} from '../audio/voices.mjs';
import {SHOTS, out, tone, burst, beep, metal} from '../audio/shots.mjs';

export function addMachineSounds() {
  if (VOICES.pump_run) return;
  Object.assign(VOICES, {
    /** The pump: spin 0…1, strain (the motor pushes a shut line), air (it sucks at a clog), knock (a torn coupling). */
    pump_run: {bus: 'sfx', spatial: true, make(E, g) {
      const k = kit(E), lp = k.filt('lowpass', 1700, 0.6); lp.connect(g);
      // The motor and its beat; the impeller's blades above.
      const h1 = k.osc('sawtooth', 48), h2 = k.osc('sawtooth', 48.7), body = k.filt('lowpass', 210, 1.2), bg = k.gain(0.6);
      h1.connect(body); h2.connect(body); k.chain(body, bg, lp);
      const w = k.osc('triangle', 250), wg = k.gain(0.1); k.chain(w, wg, lp);
      const rush = k.filt('bandpass', 620, 0.8), rg = k.gain(0.25); k.chain(k.noise('pink'), rush, rg, lp);
      // The groan of a motor that cannot turn what it must.
      const s1 = k.osc('sawtooth', 92), sf = k.filt('bandpass', 310, 4), sg = k.gain(0); k.chain(s1, sf, sg, lp); k.lfo(6.3, 5, s1.frequency); k.lfo(0.7, 70, sf.frequency);
      // Air through a clog: a thin whistle with a flutter.
      const a = k.filt('bandpass', 1500, 9), am = k.gain(0.6), ag = k.gain(0); k.chain(k.noise('white'), a, am, ag, lp); k.lfo(11, 0.4, am.gain); k.lfo(0.4, 260, a.frequency);
      // The knock: a gate opened once a turn.
      const kb = k.filt('bandpass', 330, 1.6), gate = k.gain(0), kg = k.gain(0); k.chain(k.noise('brown'), kb, gate, kg, lp); const beat = k.lfo(5, 1, gate.gain, 'square');
      return {sources: k.sources, set(p, t, last) {
        const v = p.spin ?? 0, l = p.strain ?? 0;
        ramp(h1.frequency, 18 + 34 * v - 9 * l, t, 0.12, last, 'h1'); ramp(h2.frequency, 18.3 + 34.6 * v - 8 * l, t, 0.12, last, 'h2');
        ramp(body.frequency, 110 + 170 * v + 120 * l, t, 0.12, last, 'b'); ramp(bg.gain, 0.35 + 0.4 * v + 0.3 * l, t, 0.1, last, 'bg');
        ramp(w.frequency, 70 + 230 * v * (1 - 0.3 * l), t, 0.12, last, 'w'); ramp(wg.gain, 0.10 * v, t, 0.1, last, 'wg');
        ramp(rush.frequency, 300 + 520 * v, t, 0.15, last, 'r'); ramp(rg.gain, 0.32 * v * (p.flow ?? 1), t, 0.15, last, 'rg');
        ramp(sg.gain, 0.8 * l * v, t, 0.15, last, 'sg'); ramp(ag.gain, 1.1 * (p.air ?? 0) * v, t, 0.2, last, 'ag');
        ramp(kg.gain, 1.7 * (p.knock ?? 0) * v, t, 0.1, last, 'kg'); ramp(beat.o.frequency, 2 + 7 * v, t, 0.12, last, 'bt');
        ramp(lp.frequency, p.lp ?? 1700, t, 0.15, last, 'lp');
      }};
    }},
    /** Water in the pipes and in the tank. */
    pump_flow: {bus: 'sfx', spatial: true, make(E, g) {
      const k = kit(E), b = k.filt('bandpass', 760, 0.9), m = k.gain(0.7);
      k.chain(k.noise('pink'), b, m, g); k.lfo(0.31, 190, b.frequency); k.lfo(2.3, 0.16, m.gain); k.lfo(3.9, 0.1, m.gain);
      k.chain(k.noise('brown'), k.filt('lowpass', 190), k.gain(0.7), g);
      return {sources: k.sources};
    }},
    /** Pressure let out: the inlet is being shut, a lid is let go. */
    pump_hiss: {bus: 'sfx', spatial: true, make(E, g) {
      const k = kit(E), h = k.filt('highpass', 2600, 0.7); k.chain(k.noise('white'), h, k.gain(0.5), g); k.chain(k.noise('pink'), k.filt('bandpass', 1500, 1.2), k.gain(0.4), g);
      return {sources: k.sources, set(p, t, last) { ramp(h.frequency, 1700 + 2600 * (p.press ?? 1), t, 0.1, last, 'h'); }};
    }},
    /** The rollers and the belts of the line. */
    line_run: {bus: 'sfx', spatial: true, make(E, g) {
      const k = kit(E), roll = k.filt('lowpass', 420, 0.8), am = k.gain(0.7);
      k.chain(k.noise('brown'), roll, am, g); const beat = k.lfo(9, 0.25, am.gain, 'triangle');
      const h = k.osc('triangle', 98); k.chain(h, k.filt('lowpass', 300), k.gain(0.10), g);
      k.chain(k.noise('pink'), k.filt('bandpass', 2100, 1.4), k.gain(0.05), g);
      return {sources: k.sources, set(p, t, last) { const v = p.speed ?? 1.2; ramp(beat.o.frequency, 5 * v, t, 0.3, last, 'b'); ramp(h.frequency, 70 + 26 * v, t, 0.3, last, 'h'); ramp(roll.frequency, 260 + 140 * v, t, 0.3, last, 'r'); }};
    }},
  });
  Object.assign(SHOTS, {
    /** One tooth of the ratchet. */
    ratchet(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'highpass', 3400, 2600, 0.9, 0.012, 0.5, 0.001); metal(E, d, t, 1480 + 180 * (o.k ?? 0.5), 0.03, 0.09, [1, 1.7]); tone(E, d, t, 'sine', 240, 160, 0.02, 0.2, 0.001); },
    /** The bolt breaks loose, the washer rings. */
    bolt_free(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 2200, 900, 1.6, 0.05, 0.6, 0.001); tone(E, d, t, 'sine', 190, 80, 0.09, 0.6, 0.002); metal(E, d, t + 0.05, 1120, 0.5, 0.17, [1, 2.32, 3.9, 5.6]); metal(E, d, t + 0.14, 1310, 0.3, 0.07, [1, 2.32, 3.9]); },
    /** The lid on its hinges: a short creak, or a heavy shut and four snaps. */
    lid_open(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'highpass', 2600, 4200, 0.7, 0.25, 0.22, 0.01); tone(E, d, t + 0.03, 'sawtooth', 210, 330, 0.28, 0.045, 0.06); tone(E, d, t + 0.2, 'sawtooth', 300, 240, 0.22, 0.03, 0.05); tone(E, d, t + 0.5, 'sine', 84, 60, 0.12, 0.35, 0.004); metal(E, d, t + 0.5, 260, 0.3, 0.07, [1, 2.1, 3.4]); },
    lid_shut(E, t, o) { const d = out(E, t, {...o, wet: 0.15}); burst(E, d, t, 'pink', 'bandpass', 700, 400, 1, 0.22, 0.12, 0.08); tone(E, d, t + 0.28, 'sine', 96, 40, 0.28, 1.0, 0.002); burst(E, d, t + 0.28, 'brown', 'lowpass', 1100, 240, 0.7, 0.16, 0.9, 0.002); metal(E, d, t + 0.285, 230, 0.4, 0.13, [1, 1.83, 2.9, 4.2]); for (let i = 0; i < 4; i++) { burst(E, d, t + 0.46 + i * 0.075, 'white', 'highpass', 2800, 2200, 0.8, 0.018, 0.4, 0.001); tone(E, d, t + 0.46 + i * 0.075, 'sine', 230, 140, 0.04, 0.35, 0.001); } },
    /** One drop of a leaking parcel. */
    drip(E, t, o) { const d = out(E, t, o), f = 780 + 520 * Math.random(); tone(E, d, t, 'sine', f, f * 1.9, 0.045, 0.5, 0.002); burst(E, d, t + 0.01, 'white', 'bandpass', 3200, 2200, 2, 0.012, 0.18, 0.001); },
    /** Knuckles on a glass pipe: a dull one is full, a ringing one is empty. */
    knock(E, t, o) {
      const d = out(E, t, o), f = o.full ?? 0;
      for (const [x, k] of [[0, 1], [0.17, 0.8]]) {
        tone(E, d, t + x, 'sine', 210 - 70 * f, 120 - 40 * f, 0.05 + 0.05 * f, 0.7 * k, 0.001); burst(E, d, t + x, 'white', 'bandpass', 2100 - 900 * f, 1200, 1.4, 0.02, 0.4 * k, 0.001);
        metal(E, d, t + x, 1180 - 320 * f, 0.75 - 0.6 * f, (0.2 - 0.16 * f) * k, [1, 2.31, 3.87]);
      }
    },
    /** A box shaken six times: what is in it has its own voice (`good`; `leak`: water in it; `load` −1 half empty, 1 packed tight). */
    shake(E, t, o) {
      const d = out(E, t, o), g = o.good, load = o.load ?? 0, r = () => 0.8 + 0.4 * Math.random();
      for (let i = 0; i < 6; i++) {
        const a = t + 0.075 + i * 0.15, v = Math.sqrt(Math.sin(Math.PI * (i + 0.5) / 6)) * (load < 0 ? 1.25 : load > 0 ? 0.25 : 1), n = (k) => (load > 0 ? 0 : load < 0 ? k + 2 : k);
        tone(E, d, a, 'sine', 128, 74, 0.07, load > 0 ? 0.6 : 0.24, 0.003);
        if (g === 'parts') for (let j = 0; j < n(3); j++) { metal(E, d, a + j * 0.026 * r(), 850 + 800 * Math.random(), 0.09, 0.15 * v, [1, 2.2, 3.7]); burst(E, d, a + j * 0.028, 'white', 'highpass', 3000, 2400, 0.9, 0.012, 0.3 * v, 0.001); }
        else if (g === 'meds') for (let j = 0; j < n(3); j++) metal(E, d, a + j * 0.034 * r(), 2500 + 900 * Math.random(), 0.16, 0.085 * v, [1, 1.51, 2.7]);
        else if (g === 'cells') { tone(E, d, a, 'sine', 92, 46, 0.12, 0.75 * v, 0.002); burst(E, d, a, 'brown', 'lowpass', 720, 240, 0.8, 0.08, 0.6 * v, 0.002); metal(E, d, a + 0.012, 430, 0.12, 0.06 * v, [1, 2.7]); }
        else if (g === 'ammo') for (let j = 0; j < n(5); j++) burst(E, d, a + j * 0.016 * r(), 'white', 'bandpass', 1500 + 900 * Math.random(), 1100, 2.2, 0.02, 0.36 * v, 0.001);
        else if (g === 'modules') burst(E, d, a, 'pink', 'bandpass', 720, 500, 1.2, 0.05, 0.4 * v, 0.003);
        else { burst(E, d, a, 'pink', 'bandpass', 1500, 700, 0.9, 0.12, 0.42 * v, 0.02); tone(E, d, a + 0.02, 'sine', 112, 60, 0.08, 0.35 * v, 0.003); }
        if (o.leak) { burst(E, d, a + 0.02, 'pink', 'bandpass', 480, 1500, 2.4, 0.16, 0.7 * v, 0.03); tone(E, d, a + 0.06, 'sine', 300, 640, 0.08, 0.10 * v, 0.02); }
      }
      // A ship module under a seal wakes up and answers.
      if (g === 'modules') { beep(E, d, t + 1.05, 1568, 0.05, 0.10); beep(E, d, t + 1.17, 2093, 0.09, 0.11); }
    },
    /** The node slides into its seat and locks; or out of it. */
    node_in(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'pink', 'bandpass', 900, 1700, 1.5, 0.2, 0.28, 0.05); tone(E, d, t + 0.2, 'sine', 130, 58, 0.16, 0.9, 0.002); burst(E, d, t + 0.2, 'white', 'bandpass', 1700, 800, 1.2, 0.05, 0.6, 0.001); metal(E, d, t + 0.21, 640, 0.35, 0.12, [1, 2.4, 3.7]); burst(E, d, t + 0.33, 'white', 'highpass', 3000, 3000, 0.8, 0.014, 0.6, 0.001); tone(E, d, t + 0.33, 'sine', 310, 200, 0.04, 0.4, 0.001); beep(E, d, t + 0.42, 988, 0.06, 0.05); beep(E, d, t + 0.51, 1318, 0.09, 0.05); },
    node_out(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'highpass', 2600, 2000, 0.8, 0.016, 0.5, 0.001); tone(E, d, t, 'sine', 180, 110, 0.06, 0.4, 0.002); burst(E, d, t + 0.06, 'pink', 'bandpass', 1500, 700, 1.4, 0.28, 0.3, 0.04); metal(E, d, t + 0.1, 420, 0.3, 0.07, [1, 2.2, 3.6]); if (o.broken) for (let i = 0; i < 5; i++) burst(E, d, t + 0.18 + i * 0.07 * (0.7 + 0.6 * Math.random()), 'white', 'bandpass', 2600 + 900 * Math.random(), 1600, 3, 0.03, 0.16, 0.001); },
    /** A hand's width of a big wheel on its thread. */
    wheel_turn(E, t, o) { const d = out(E, t, o), f = 300 + 80 * (o.k ?? 0.5); tone(E, d, t, 'sawtooth', f, f * 1.14, 0.14, 0.035, 0.05); burst(E, d, t, 'pink', 'bandpass', 1300, 900, 2.4, 0.17, 0.13, 0.05); },
    /** The knife switch of the mains: a heavy throw; on, the desk wakes. */
    mains(E, t, o) { const d = out(E, t, {...o, wet: 0.12}); burst(E, d, t, 'white', 'bandpass', 1500, 1000, 1.4, 0.04, 0.5, 0.001); tone(E, d, t + 0.05, 'sine', 120, 46, 0.2, 1.0, 0.002); burst(E, d, t + 0.05, 'white', 'highpass', 2200, 1500, 0.8, 0.05, 0.55, 0.001); metal(E, d, t + 0.055, 480, 0.25, 0.10, [1, 2.1, 3.3]); if (o.on) { tone(E, d, t + 0.12, 'sawtooth', 50, 100, 0.5, 0.05, 0.2); beep(E, d, t + 0.45, 740, 0.05, 0.05); beep(E, d, t + 0.55, 988, 0.08, 0.05); } else tone(E, d, t + 0.1, 'sawtooth', 104, 42, 0.6, 0.06, 0.02); },
    /** The start lever goes over its notch; the contactors pull in behind it. */
    start_lever(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 2400, 1300, 1.8, 0.03, 0.45, 0.001); tone(E, d, t + 0.09, 'sine', 160, 74, 0.1, 0.7, 0.002); burst(E, d, t + 0.09, 'white', 'highpass', 2700, 2200, 0.8, 0.02, 0.45, 0.001); if (o.on) for (const x of [0.2, 0.31]) { tone(E, d, t + x, 'sine', 105, 52, 0.1, 0.7, 0.002); burst(E, d, t + x, 'white', 'bandpass', 1900, 1100, 1.4, 0.03, 0.4, 0.001); } },
    /** A shock: an arc's crackle and the breaker behind it. */
    arc(E, t, o) { const d = out(E, t, o, 0.02); for (let i = 0; i < 9; i++) burst(E, d, t + i * 0.022 * (0.6 + 0.8 * Math.random()), 'white', 'highpass', 2600, 5200, 0.7, 0.02, 0.8 - i * 0.06, 0.001); tone(E, d, t, 'sawtooth', 100, 98, 0.24, 0.35, 0.002); tone(E, d, t, 'square', 1200, 260, 0.1, 0.10, 0.001); tone(E, d, t + 0.27, 'sine', 120, 44, 0.24, 1.0, 0.002); burst(E, d, t + 0.27, 'brown', 'lowpass', 1500, 300, 0.7, 0.12, 0.9, 0.002); },
    /** The protection stops the machine: two contactors drop, a low tone. */
    trip(E, t, o) { const d = out(E, t, o); for (const x of [0, 0.08]) { tone(E, d, t + x, 'sine', 130, 50, 0.12, 0.8, 0.002); burst(E, d, t + x, 'white', 'bandpass', 1700, 900, 1.3, 0.04, 0.5, 0.001); } beep(E, d, t + 0.22, 392, 0.16, 0.08, 'triangle'); beep(E, d, t + 0.44, 311, 0.26, 0.08, 'triangle'); },
    /** Water reaches the pipes: knocks far, then near, a rush. */
    pipes_fill(E, t, o) { const d = out(E, t, {...o, wet: 0.35}); for (const [x, f, k] of [[0, 70, 0.6], [0.35, 84, 0.5], [0.62, 64, 0.8], [1.1, 92, 0.4]]) { tone(E, d, t + x, 'sine', f * 1.5, f, 0.22, k, 0.004); metal(E, d, t + x, f * 4.1, 0.5, 0.06 * k, [1, 1.9, 2.8]); } burst(E, d, t + 0.4, 'pink', 'bandpass', 320, 900, 0.9, 1.8, 0.35, 0.7); },
    /** The arm of the line: air into a cylinder, a soft stop. */
    pusher(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'highpass', 3800, 2600, 0.7, 0.16, 0.16, 0.01); tone(E, d, t, 'sine', 150, 96, 0.12, 0.3, 0.01); burst(E, d, t + 0.16, 'white', 'bandpass', 2200, 1500, 1.6, 0.03, 0.2, 0.002); },
    /** The scanner read it; `bad`: something is wrong with the label. */
    scanned(E, t, o) { const d = out(E, t, o); if (o.bad) { beep(E, d, t, 523, 0.09, 0.09, 'triangle'); beep(E, d, t + 0.13, 440, 0.14, 0.09, 'triangle'); } else beep(E, d, t, 1760, 0.045, 0.07); },
    /** The reader's word: right, or a wrong road. */
    lane_right(E, t, o) { const d = out(E, t, o); beep(E, d, t, 1046, 0.05, 0.07); beep(E, d, t + 0.075, 1568, 0.10, 0.06); },
    lane_wrong(E, t, o) { const d = out(E, t, o); for (const x of [0, 0.2, 0.4]) { beep(E, d, t + x, 233, 0.12, 0.16, 'sawtooth'); beep(E, d, t + x, 294, 0.12, 0.10, 'square'); } },
    /** A box set on rollers, on a belt or on the table. */
    box_down(E, t, o) { const d = out(E, t, o), h = o.heavy ? 1 : 0.7; tone(E, d, t, 'sine', 118, 52, 0.14, 0.9 * h, 0.002); burst(E, d, t, 'pink', 'lowpass', 1500, 380, 0.7, 0.08, 0.6 * h, 0.002); if (!o.table) for (let i = 0; i < 4; i++) metal(E, d, t + 0.03 + i * 0.035, 560 + 70 * i, 0.09, 0.05, [1, 2.2]); },
    big_button(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 1900, 1200, 1.6, 0.025, 0.4, 0.001); tone(E, d, t, 'sine', 210, 120, 0.06, 0.5, 0.002); burst(E, d, t + 0.085, 'white', 'highpass', 3000, 2600, 0.8, 0.012, 0.22, 0.001); },
    /** The whole line starts: a warning tone, the motors, the rollers. */
    line_start(E, t, o) { const d = out(E, t, {...o, wet: 0.3}); beep(E, d, t, 660, 0.18, 0.10, 'triangle'); beep(E, d, t + 0.3, 660, 0.18, 0.10, 'triangle'); tone(E, d, t + 0.55, 'sawtooth', 30, 92, 1.1, 0.10, 0.3); burst(E, d, t + 0.6, 'brown', 'lowpass', 200, 620, 0.8, 1.2, 0.5, 0.5); },
    shift_over(E, t, o) { const d = out(E, t, {...o, wet: 0.35}); for (const [x, f] of [[0, 523], [0.16, 659], [0.32, 784], [0.52, 1046]]) beep(E, d, t + x, f, x === 0.52 ? 0.4 : 0.13, 0.10, 'triangle'); },
  });
}
