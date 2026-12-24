// How the mechanisms sound: every motion has its own voice. A latch jumps
// over its centre, a cassette rumbles on rollers, petals whisper, a strut
// breathes out, a drum sings with its motor, a crimp goes by teeth. `CUES`
// tells the hands (diag/module.mjs) what is heard at which share of a motion.
import {SHOTS} from '../../audio/shots.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {ramp} from '../../audio/engine.mjs';
import {out, tone, hiss, ping} from '../forge/sounds.mjs';

Object.assign(SHOTS, {
  /** The glove takes hold. */
  nodeGrip(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 900, 500, 1, 0.05, 0.28); tone(E, d, t, 'sine', 150, 90, 0.05, 0.16); },
  /** Over the centre: a spring lets go, the lever slaps home. */
  nodeSnap(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 4200, 2200, 2.4, 0.02, 0.8); tone(E, d, t, 'square', 420, 150, 0.03, 0.2); ping(E, d, t + 0.012, 1850, 0.16, 0.3); hiss(E, d, t + 0.055, 'bandpass', 2100, 900, 1.6, 0.04, 0.6); tone(E, d, t + 0.055, 'sine', 210, 80, 0.09, 0.5); },
  /** Stuck metal comes free. */
  nodeFree(E, t, o) { const d = out(E, o); tone(E, d, t, 'sawtooth', 95, 60, 0.07, 0.24, 0.01); hiss(E, d, t, 'bandpass', 700, 1500, 2, 0.06, 0.35); tone(E, d, t + 0.05, 'sine', 130, 55, 0.12, 0.5); },
  /** The end of the way: heavy, in two steps. */
  nodeStop(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 120, 46, 0.2, 0.85); ping(E, d, t, 520, 0.12, 0.4); hiss(E, d, t, 'lowpass', 1400, 300, 0.8, 0.09, 0.5); hiss(E, d, t + 0.07, 'bandpass', 1700, 900, 1.4, 0.04, 0.42); tone(E, d, t + 0.07, 'sine', 170, 70, 0.08, 0.34); },
  /** A spring is pressed in. */
  nodePress(E, t, o) { const d = out(E, o); tone(E, d, t, 'triangle', 260, 520, 0.09, 0.16); hiss(E, d, t, 'bandpass', 1600, 2600, 2, 0.08, 0.2); },
  /** A round lock comes to its stop. */
  nodeLock(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 2600, 1500, 2, 0.03, 0.6); tone(E, d, t, 'sine', 260, 105, 0.08, 0.5); ping(E, d, t + 0.006, 1240, 0.13, 0.42); },
  /** A pin is drawn: a scrape and a clear ring. */
  nodePin(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 1900, 5200, 3, 0.13, 0.34, 0.03); ping(E, d, t + 0.13, 3100, 0.2, 0.7); ping(E, d, t + 0.24, 2700, 0.07, 0.35); },
  /** One tooth of a ratchet. */
  nodeTooth(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 3300, 2400, 3, 0.014, 0.5); tone(E, d, t, 'square', 240, 170, 0.014, 0.09); },
  /** Petals slide over one another. */
  nodePetals(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', o.back ? 6200 : 3200, o.back ? 3000 : 6400, 1.4, 0.34, 0.3, 0.08); for (let i = 0; i < 5; i++) ping(E, d, t + 0.05 * i, 2600 + i * 240, 0.035, 0.2); },
  /** Voltage on bare metal: the hand is thrown back. */
  nodeArc(E, t, o) { const d = out(E, o); for (let i = 0; i < 5; i++) { hiss(E, d, t + i * 0.035, 'bandpass', 5200, 1800, 0.8, 0.022, 0.75 - i * 0.1); tone(E, d, t + i * 0.035, 'square', 100, 96, 0.02, 0.2); } tone(E, d, t, 'sine', 90, 50, 0.16, 0.5); },
  /** A plug leaves its seat, a current dies with it. */
  nodeOff(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 2400, 900, 1.6, 0.04, 0.6); tone(E, d, t, 'sine', 240, 70, 0.12, 0.45); tone(E, d, t + 0.03, 'sawtooth', 210, 38, 0.55, 0.07, 0.01); tone(E, d, t + 0.03, 'sine', 420, 76, 0.5, 0.06, 0.01); },
  /** The current comes back: a relay and a tone that climbs. */
  nodeOn(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 2900, 1500, 1.8, 0.03, 0.6); tone(E, d, t, 'sine', 190, 90, 0.08, 0.5); tone(E, d, t + 0.05, 'sawtooth', 44, 200, 0.5, 0.06, 0.12); tone(E, d, t + 0.05, 'sine', 88, 400, 0.45, 0.05, 0.12); },
  /** A strut breathes out. */
  nodeGas(E, t, o) { const d = out(E, o); hiss(E, d, t, 'highpass', 2400, 5400, 0.7, 0.55, 0.22, 0.06); },
  /** Pressure looks for a way out. */
  nodeSteam(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 5200, 2600, 0.7, 0.5, 0.6, 0.02); tone(E, d, t, 'sine', 170, 90, 0.08, 0.3); },
  /** Oil under pressure: a short wet squirt. */
  nodeOil(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 900, 2400, 3, 0.16, 0.55, 0.02, 'pink'); tone(E, d, t, 'sine', 260, 120, 0.1, 0.24); hiss(E, d, t + 0.14, 'lowpass', 900, 400, 1, 0.08, 0.3, 0.01, 'pink'); },
  /** The drive strikes back. */
  nodeKick(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 105, 40, 0.24, 1); ping(E, d, t, 410, 0.24, 0.5); hiss(E, d, t, 'bandpass', 1300, 600, 1, 0.07, 0.6); },
  /** A magnet lets nothing by: a hum and a dull touch. */
  nodeMagnet(E, t, o) { const d = out(E, o); tone(E, d, t, 'sawtooth', 100, 100, 0.4, 0.12, 0.05); tone(E, d, t, 'sine', 50, 50, 0.4, 0.4, 0.05); tone(E, d, t, 'sine', 180, 90, 0.05, 0.3); },
  /** A dead key: nothing answers. */
  nodeDead(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 140, 90, 0.05, 0.3); hiss(E, d, t, 'bandpass', 1200, 800, 2, 0.02, 0.4); hiss(E, d, t + 0.09, 'bandpass', 1000, 700, 2, 0.02, 0.25); },
  /** A unit on the magnet of the shelf. */
  nodeShelf(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 190, 80, 0.07, 0.4); hiss(E, d, t, 'bandpass', 2300, 1300, 1.8, 0.03, 0.5); ping(E, d, t, 980, 0.08, 0.24); },
  /** A wheel falls over into the dust: heavy, then its rim once more. */
  nodeThump(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 78, 34, 0.34, 1.1); hiss(E, d, t, 'lowpass', 900, 220, 0.8, 0.22, 0.75, 0.004, 'pink'); ping(E, d, t + 0.01, 196, 0.3, 0.28); tone(E, d, t + 0.17, 'sine', 92, 48, 0.16, 0.5); hiss(E, d, t + 0.17, 'lowpass', 1300, 400, 0.8, 0.12, 0.35, 0.004, 'pink'); },
  /** The key clicks: the pull is right. */
  nodeTorque(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 3000, 1700, 2.2, 0.02, 0.9); tone(E, d, t, 'square', 330, 120, 0.035, 0.3); ping(E, d, t + 0.008, 1480, 0.18, 0.5); hiss(E, d, t + 0.09, 'bandpass', 2400, 1500, 2, 0.02, 0.6); ping(E, d, t + 0.1, 1960, 0.26, 0.42); },
  /** Tape: a long tear in three. */
  nodeTape(E, t, o) { const d = out(E, o); for (let i = 0; i < 3; i++) hiss(E, d, t + i * 0.24, 'bandpass', 2200 + i * 300, 4200, 1.6, 0.19, 0.42, 0.02); },
});

Object.assign(VOICES, {
  /** Rollers on a rail; `k`: how fast. */
  nodeRoll: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), f = k.filt('bandpass', 260, 0.9), am = k.gain(0.7);
    k.chain(k.noise('brown'), k.filt('lowpass', 520), k.gain(0.8), am); k.chain(k.noise('pink'), f, k.gain(0.5), am, g);
    const l = k.lfo(17, 0.28, am.gain);
    return {sources: k.sources, set(p, t, last) { ramp(f.frequency, 220 + 620 * (p.k ?? 0), t, 0.04, last, 'f'); void l; }};
  }},
  /** A small strong motor that lifts. */
  nodeServo: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), a = k.osc('sawtooth', 190), b = k.osc('triangle', 382), lp = k.filt('lowpass', 1500, 0.8);
    k.chain(a, k.gain(0.12), lp); k.chain(b, k.gain(0.22), lp); k.chain(k.noise('pink'), k.filt('bandpass', 2600, 2), k.gain(0.10), lp); lp.connect(g); k.lfo(23, 6, a.frequency);
    return {sources: k.sources, set(p, t, last) { ramp(a.frequency, 120 + 110 * (p.k ?? 0), t, 0.05, last, 'a'); ramp(b.frequency, 242 + 220 * (p.k ?? 0), t, 0.05, last, 'b'); }};
  }},
  /** A thread turns in its nut. */
  nodeScrew: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), f = k.filt('bandpass', 1500, 3.2), am = k.gain(0.6);
    k.chain(k.noise('white'), f, am, g); k.lfo(9, 0.5, am.gain); k.lfo(4.5, 380, f.frequency);
    return {sources: k.sources};
  }},
  /** What runs in the pipes; `k`: how strong. */
  nodeFlow: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), f = k.filt('bandpass', 480, 1.4);
    k.chain(k.noise('pink'), f, k.gain(0.5), g); k.chain(k.osc('sine', 96), k.gain(0.14), g); k.lfo(5.1, 120, f.frequency); k.lfo(1.7, 90, f.frequency);
    return {sources: k.sources, set(p, t, last) { ramp(f.frequency, 300 + 420 * (p.k ?? 0), t, 0.1, last, 'f'); }};
  }},
  /** A machine that is alive and not well: mains and a crackle. */
  nodeIll: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), am = k.gain(0.45);
    k.chain(k.osc('sine', 100), am, g); k.chain(k.osc('sawtooth', 50), k.filt('lowpass', 420), k.gain(0.16), am); k.chain(k.noise('white'), k.filt('bandpass', 3400, 4), k.gain(0.05), g);
    k.lfo(2.3, 0.3, am.gain); k.lfo(13.7, 0.12, am.gain);
    return {sources: k.sources};
  }},
});

const both = (a, b = a, voice = null) => ({there: a, back: b, voice});
/** machine → motion → what is heard: [share of the way, sound, its loudness]; `dust`: how many puffs. */
export const CUES = {
  tire: {
    nut: both([[0.12, 'nodeLock', 0.6], [0.31, 'nodeFree', 1], [0.92, 'nodePin', 0.35]], undefined, 'nodeScrew'), off: both([[0.04, 'nodeFree', 0.9], [0.33, 'nodeStop', 0.5], [0.34, 'dust', 4], [0.9, 'nodeThump', 1], [0.9, 'dust', 18]], undefined, 'nodeRoll'),
    roll: both([[0.03, 'nodeGrip', 0.6], [0.16, 'nodeStop', 0.35], [0.93, 'dust', 4]], undefined, 'nodeRoll'), on: both([[0.3, 'nodeGrip', 0.5], [0.9, 'nodeStop', 1]]),
    tight: both([[0.12, 'nodeLock', 0.6], [0.68, 'nodeTooth', 0.6], [0.74, 'nodeTooth', 0.7], [0.8, 'nodeTooth', 0.8], [0.86, 'nodeTooth', 0.9], [0.9, 'nodeTorque', 1]], undefined, 'nodeScrew'),
  },
  battery: {latch: both([[0.02, 'nodeGrip', 0.5], [0.58, 'nodeSnap', 0.8]]), drawer: both([[0.10, 'nodeFree', 0.8], [0.92, 'nodeStop', 0.8]], [[0.06, 'nodeGrip', 0.6], [0.94, 'nodeStop', 1]], 'nodeRoll'), power: both([[0.4, 'nodeOff', 0.8]], [[0.6, 'nodeOn', 0.8]]), lock: both([[0.02, 'nodeGrip', 0.4], [0.85, 'nodeLock', 0.6]])},
  wheel: {cap: both([[0.02, 'nodeGrip', 0.5], [0.42, 'nodeLock', 0.8], [0.95, 'nodeStop', 0.35]], [[0.5, 'nodeStop', 0.4], [0.95, 'nodeLock', 0.9]]), iris: both([[0.05, 'nodePetals', 0.7], [0.5, 'nodePetals', 0.5]]), power: both([[0.5, 'nodeLock', 0.5], [0.85, 'nodeOff', 0.7]], [[0.4, 'nodeLock', 0.5], [0.9, 'nodeOn', 0.7]], 'nodeScrew'), lock: both([[0.9, 'nodeLock', 0.6]])},
  motor: {flap: both([[0.02, 'nodeGrip', 0.4], [0.58, 'nodeSnap', 0.5]], [[0.02, 'nodeGrip', 0.4], [0.9, 'nodeStop', 0.6]]), breech: both([[0.2, 'nodeFree', 0.8], [0.95, 'nodeLock', 0.9]]), block: both([[0.08, 'nodeFree', 0.5], [0.45, 'nodeStop', 0.5], [0.95, 'nodeStop', 0.4]], [[0.5, 'nodeStop', 0.4], [0.95, 'nodeStop', 1]], 'nodeRoll'), power: both([[0.45, 'nodeArc', 0.5], [0.62, 'nodeOff', 0.9]], [[0.6, 'nodeSnap', 0.8], [0.7, 'nodeOn', 0.8]]), lock: both([[0.02, 'nodeGrip', 0.4], [0.8, 'nodeSnap', 0.5]])},
  cooler: {valve: both([[0.05, 'nodePress', 0.6], [0.9, 'nodeLock', 0.6]], undefined, 'nodeScrew'), wing: both([[0.12, 'nodeFree', 0.6], [0.32, 'nodeGas', 0.7], [0.95, 'nodeStop', 0.35]], [[0.1, 'nodeGrip', 0.5], [0.5, 'nodeGas', 0.4], [0.95, 'nodeStop', 0.9]]), power: both([[0.3, 'nodeGrip', 0.4], [0.9, 'nodeOff', 0.6]], [[0.9, 'nodeOn', 0.6]]), lock: both([[0.9, 'nodeLock', 0.5]])},
  computer: {handle: both([[0.05, 'nodePress', 0.5], [0.4, 'nodeGrip', 0.5], [0.95, 'nodeLock', 0.7]]), drum: both([[0.02, 'nodeSnap', 0.4], [0.97, 'nodeStop', 0.5]], [[0.02, 'nodeSnap', 0.4], [0.97, 'nodeStop', 0.7]], 'nodeServo'), power: both([[0.5, 'nodeOff', 0.8]], [[0.5, 'nodeLock', 0.4], [0.9, 'nodeOn', 0.7]]), lock: both([[0.85, 'nodeLock', 0.6]])},
  gun: {door: both([[0.02, 'nodeGrip', 0.4], [0.58, 'nodeSnap', 0.5]], [[0.02, 'nodeGrip', 0.4], [0.9, 'nodeStop', 0.6]]), pin: both([[0.3, 'nodePin', 0.8]], [[0.8, 'nodeSnap', 0.5]]), claw: both([[0.02, 'nodeGrip', 0.5], [0.58, 'nodeSnap', 1]]), clam: both([[0.1, 'nodeFree', 0.7], [0.93, 'nodeStop', 0.5]], [[0.93, 'nodeStop', 0.9]], 'nodeRoll'), power: both([[0.25, 'nodePress', 0.4], [0.7, 'nodeOff', 0.8]], [[0.4, 'nodeOn', 0.8], [0.9, 'nodeSnap', 0.4]]), lock: both([[0.02, 'nodeGrip', 0.4], [0.85, 'nodeSnap', 0.5]])},
  steer: {hatch: both([[0.02, 'nodeGrip', 0.4], [0.58, 'nodeSnap', 0.5]], [[0.02, 'nodeGrip', 0.4], [0.9, 'nodeStop', 0.6]]), stud: both([[0.3, 'nodePin', 0.7]], [[0.8, 'nodeLock', 0.6]]), sleeve: both([[0.1, 'nodeFree', 0.6], [0.4, 'nodeOil', 0.25], [0.95, 'nodeStop', 0.5]], [[0.95, 'nodeStop', 0.8]], 'nodeRoll'), power: both([[0.62, 'nodeOff', 0.7]], [[0.4, 'nodeGrip', 0.4], [0.95, 'nodeOn', 0.7]], 'nodeScrew'), lock: both([[0.9, 'nodeLock', 0.5]])},
};
/** What the hand meets when the power is not as the mechanism asks. */
export const KICK = {battery: 'nodeArc', wheel: 'nodeMagnet', motor: 'nodeArc', cooler: 'nodeSteam', computer: 'nodeDead', gun: 'nodeKick', steer: 'nodeOil', tire: 'nodeKick'};
