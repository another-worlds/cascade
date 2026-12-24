// The boards of the rotating hangars (ADR 0098): what the lift does now and
// for how long, against the plan; the mean of each phase and of the whole
// round; who comes next; how many ships are in the sky. The numbers are the
// core's (`hangars()`), the clock of the running phase too: the times of the
// plan are guesses, so the board is a stopwatch in the first place.
import * as THREE from 'three';
import {FONT} from '../places.mjs';
import PORT from '../../../../crates/cascade-core/data/mvp-hangars.json';

/** The planned seconds of a phase; of the round, their sum. */
const PLAN = {...PORT.plan, cycle: Object.values(PORT.plan).reduce((s, v) => s + v, 0)};

export const mmss = (s) => { const n = Math.max(0, Math.round(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const PHASES = [['land', 'посадка'], ['clamp', 'захват'], ['down', 'вниз'], ['swap', 'обмен'], ['up', 'вверх'], ['launch', 'взлёт'], ['clear', 'ворота']];
export const STAGES = ['top', 'land', 'clamp', 'down', 'swap', 'up', 'launch', 'clear', 'keep'];
const SAYS = {top: 'СВОБОДЕН', land: 'ПОСАДКА', clamp: 'ЗАХВАТ', down: 'СПУСК', swap: 'ОБМЕН ВНИЗУ', up: 'ПОДЪЁМ', launch: 'ВЗЛЁТ', clear: 'ВОРОТА ОСТЫВАЮТ', keep: 'ЖДЁТ ПИЛОТА'};
const INK = '#eef4f6', DIM = '#8fa3ad', ORANGE = '#ff9a4a', GREEN = '#7fe0a4', LINE = '#28353d';

/** A lit panel of w × h metres with `px` dots across; `draw(g, W, H)` paints it, `show(key, draw)` only when the key is new. */
export function makeBoard({at, facing, w, h, px, name}) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * h / w / 4) * 4;
  const g = c.getContext('2d', {willReadFrequently: true}); // drawn by the processor (work/terminals.mjs)
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, toneMapped: false, color: new THREE.Color(0.92, 0.92, 0.92)}));
  mesh.position.set(at[0], at[1], at[2]);
  mesh.rotation.y = Math.atan2(facing[0], facing[2]);
  mesh.name = name; mesh.userData.keep = true;
  let last = null;
  return {
    mesh, at,
    show(key, draw) { if (key === last) return false; last = key; g.setTransform(1, 0, 0, 1, 0, 0); draw(g, c.width, c.height); tex.needsUpdate = true; return true; },
  };
}

function put(g, s, x, y, size, color = INK, {weight = 700, align = 'left', max = 1e9} = {}) {
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.font = `${weight} ${size}px ${FONT}`;
  const m = g.measureText(s).width;
  if (m > max) g.font = `${weight} ${size * max / m}px ${FONT}`;
  g.fillText(s, x, y);
  return Math.min(m, max);
}
const ship = (q) => (q ? `«${q.name}»` : '');

/** The words of a gate: what goes on, with whom. */
function line(gate) {
  if (gate.why) return `СТОИТ: ${gate.why}`;
  if (gate.stage === 'land') return gate.coming ? `${ship(gate.coming)} на посадке` : 'ворота открыты';
  if (gate.stage === 'swap') return gate.next ? `следом наверх ${ship(gate.next)}` : 'паллета едет в магазин';
  if (gate.stage === 'launch') return 'судно уходит';
  if (gate.on) return `${ship(gate.on)}${gate.on.kind ? `, ${gate.on.kind}` : ''}`;
  if (gate.coming) return `летит ${ship(gate.coming)}${gate.coming.eta_s != null ? `, через ${mmss(gate.coming.eta_s)}` : ''}`;
  return gate.stage === 'top' ? 'пол наверху, ворота открыты' : 'пустая паллета';
}

/** The big board on the wall across from the lift, and the smaller one in the hangar. */
export function drawBoard(g, W, H, gate, st, small) {
  const u = W / 1536, w = st.watch, now = gate.stage, plan = PLAN[now], secs = gate.for_s;
  g.fillStyle = '#0a1116'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8752a'; g.fillRect(0, 0, W, 10 * u);
  const L = 44 * u, R = W - 44 * u;
  if (small) {
    put(g, gate.name, L, 158 * u, 150 * u, INK, {weight: 800});
    put(g, SAYS[now], 300 * u, 112 * u, 84 * u, ORANGE, {max: 780 * u});
    put(g, line(gate), 300 * u, 190 * u, 58 * u, DIM, {weight: 600, max: R - 300 * u});
    put(g, mmss(secs), L - 8 * u, 470 * u, 290 * u, plan && secs > plan * 1.5 ? ORANGE : INK, {weight: 800});
    if (plan && !['top', 'keep'].includes(now)) put(g, `план ${mmss(plan)}`, R, 300 * u, 70 * u, DIM, {weight: 600, align: 'right'});
    const c = w.cycle;
    put(g, 'круг ворот', R, 390 * u, 58 * u, DIM, {weight: 600, align: 'right'});
    put(g, c?.n ? mmss(c.mean) : '—:—', R, 490 * u, 110 * u, INK, {weight: 800, align: 'right'});
    g.fillStyle = LINE; g.fillRect(L, 540 * u, R - L, 4 * u);
    put(g, `план ${mmss(PLAN.cycle)} · замеров ${c?.n ?? 0}`, R, 625 * u, 56 * u, DIM, {weight: 600, align: 'right'});
    put(g, `в небе ${st.sky.now} из ${st.sky.max}`, L, 625 * u, 56 * u, INK, {weight: 600});
    const p = st.player, mine = p.box && p.at !== 'pallet' ? `ваше судно: ${p.box}` : p.at === 'pallet' && p.gate === gate.name ? 'ваше судно здесь' : gate.next ? `следом ${ship(gate.next)}` : `паллет в магазине ${gate.store}`;
    put(g, mine, L, 730 * u, 66 * u, p.box ? GREEN : INK, {weight: 700, max: R - L});
    put(g, 'пост вызова — у выхода', L, 815 * u, 50 * u, DIM, {weight: 600});
    return;
  }
  put(g, `ПОДЪЁМНИК ${gate.name}`, L, 92 * u, 78 * u, INK, {weight: 800});
  put(g, SAYS[now], R, 92 * u, 78 * u, gate.why ? '#ff6a5a' : ORANGE, {weight: 800, align: 'right', max: 800 * u});
  put(g, mmss(secs), L - 6 * u, 330 * u, 260 * u, plan && secs > plan * 1.5 ? ORANGE : INK, {weight: 800});
  const x = 640 * u;
  put(g, line(gate), x, 182 * u, 62 * u, gate.why ? '#ff6a5a' : INK, {weight: 600, max: R - x});
  put(g, plan && !['top', 'keep'].includes(now) ? `по плану ${mmss(plan)}` : 'без часов', x, 256 * u, 56 * u, DIM, {weight: 600});
  put(g, `в небе ${st.sky.now} из ${st.sky.max} · в магазине ${gate.store}`, x, 330 * u, 56 * u, DIM, {weight: 600, max: R - x});
  // The round as a row of phases; the measured mean is written and drawn under each, the plan is the mark on its bar.
  const step = (R - L) / PHASES.length;
  PHASES.forEach(([k, word], i) => {
    const q = w[k], a = L + i * step, on = k === now, wide = step - 14 * u, p = PLAN[k], m = q?.n ? q.mean : null, top = Math.max(60, p * 1.1);
    g.fillStyle = on ? '#e8752a' : LINE; g.fillRect(a, 372 * u, wide, 70 * u);
    put(g, word, a + wide / 2, 423 * u, 46 * u, on ? '#15100b' : INK, {weight: 700, align: 'center', max: wide - 12 * u});
    put(g, m === null ? '—' : `${m.toFixed(0)} с`, a + wide / 2, 512 * u, 64 * u, m !== null && p && m > p * 1.25 ? ORANGE : m === null ? DIM : GREEN, {weight: 800, align: 'center'});
    put(g, `план ${p.toFixed(0)}`, a + wide / 2, 562 * u, 40 * u, DIM, {weight: 600, align: 'center'});
    if (m !== null) { g.fillStyle = LINE; g.fillRect(a, 576 * u, wide, 10 * u); g.fillStyle = m > p * 1.25 ? ORANGE : GREEN; g.fillRect(a, 576 * u, wide * Math.min(1, m / top), 10 * u); g.fillStyle = INK; g.fillRect(a + wide * Math.min(1, p / top) - 2 * u, 571 * u, 4 * u, 20 * u); }
  });
  const c = w.cycle;
  put(g, `КРУГ ВОРОТ ${c?.n ? mmss(c.mean) : '—:—'}`, L, 672 * u, 68 * u, INK, {weight: 800});
  put(g, c?.n ? `план ${mmss(PLAN.cycle)} · дольше всех ${mmss(c.max)} · замеров ${c.n}` : `план ${mmss(PLAN.cycle)} · замеров ещё нет`, R, 670 * u, 52 * u, DIM, {weight: 600, align: 'right', max: 880 * u});
}

/** The face of a call post: where the pilot's ship is, what the button does. */
export function drawPost(g, W, H, p) {
  g.fillStyle = '#0c1820'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8752a'; g.fillRect(0, 0, W, 8);
  put(g, 'ВАШЕ СУДНО', W / 2, 56, 34, DIM, {weight: 700, align: 'center'});
  const [a, b, c] = postWords(p);
  put(g, a, W / 2, 128, 60, INK, {weight: 800, align: 'center', max: W - 24});
  put(g, b, W / 2, 186, 38, DIM, {weight: 600, align: 'center', max: W - 24});
  g.fillStyle = c ? '#e8752a' : '#24313a'; g.fillRect(24, 220, W - 48, 76);
  put(g, c ?? '—', W / 2, 272, 42, c ? '#15100b' : DIM, {weight: 800, align: 'center', max: W - 64});
}
export function postWords(p) {
  if (p.at === 'away' || p.at === 'in' || p.at === 'out') return ['не здесь', 'в ангарах его нет', null];
  if (p.called) return [p.box ?? 'едет', p.wait_s != null ? `наверху через ${mmss(p.wait_s)}` : 'поднимается', null];
  if (p.at === 'pallet') return [p.gate ? `ангар ${p.gate}` : 'подъёмник', p.held ? 'в пути' : 'наверху', null];
  if (p.at === 'box') return [`бокс ${p.box}`, 'стоит', 'E — НАВЕРХ'];
  return [p.box ?? '', p.at === 'wait' ? 'ждёт подъёмник' : 'едет', null];
}
