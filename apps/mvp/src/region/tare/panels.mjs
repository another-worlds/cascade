// The displays in the headers of the containers (ADR 0069): the condition in
// per cent and the one number that this kind lives by — the cold, the seal,
// the charge, the litres. The dozen nearest are alive, the rest are dark
// glass. One panel for all (ui/panel.mjs): only the words that have changed
// are painted and sent to the card, at most eight times a second.
import * as THREE from 'three';
import {PANEL, sheets} from '../net/crates.mjs';
import {FONT} from '../../places.mjs';
import {createPanel} from '../../ui/panel.mjs';

const CW = 448, CH = 104, COLS = 2, ROWS = 6, N = COLS * ROWS;
const OK = '#e8f1f5', DIM = '#8fa3ad', AMBER = '#ffc15a', RED = '#ff6f61', GREEN = '#7be8a0', ICE = '#8fdcff';

export function createPanels(scene) {
  const panel = createPanel({w: CW * COLS, h: CH * ROWS, bg: '#0b1013'}), tex = new THREE.CanvasTexture(panel.canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const geo = sheets([0, 1, 2, 3].map((q) => ({q})), PANEL), cell = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  geo.setAttribute('cell', cell);
  const mat = new THREE.MeshBasicMaterial({map: tex, toneMapped: false});
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = ( cell + uv ) / vec2( ${COLS}.0, ${ROWS}.0 );\n#endif`); };
  mat.customProgramCacheKey = () => 'tare-panel';
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.name = 'tare:panels'; mesh.frustumCulled = false; mesh.userData.noCast = true; mesh.userData.keep = true; mesh.count = 0;
  panel.onto(mesh, tex);
  scene.add(mesh);
  const slots = Array.from({length: N}, () => ({id: null, key: '', used: false, words: null}));
  const near = []; // this frame: {id, info, m, d}
  let clock = 0, dirty = false;

  function paint(x, i, w) {
    const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH, t = (s, px, py, size, col, al = 'left', weight = 700, max = 0) => { x.font = `${weight} ${size}px ${FONT}`; if (max && x.measureText(s).width > max) x.font = `${weight} ${Math.floor(size * max / x.measureText(s).width)}px ${FONT}`; x.fillStyle = col; x.textAlign = al; x.fillText(s, x0 + px, y0 + py); };
    x.textBaseline = 'middle';
    x.fillStyle = w.alarm ? '#5a1210' : '#0b1013'; x.fillRect(x0, y0, CW, CH);
    if (w.alarm) { t(w.a, CW / 2, 36, 46, '#ffffff', 'center', 800, CW - 24); t(w.b, CW / 2, 80, 34, '#ffd0c9', 'center', 700, CW - 24); return; }
    const c = w.cond, col = c >= 90 ? OK : c >= 50 ? AMBER : RED;
    t(`${c} %`, 14, 44, 66, col, 'left', 800);
    x.fillStyle = '#26323a'; x.fillRect(x0 + 16, y0 + 84, 158, 9); x.fillStyle = c >= 90 ? GREEN : col; x.fillRect(x0 + 16, y0 + 84, 158 * c / 100, 9);
    t(w.a, CW - 14, 34, 44, w.ac ?? OK, 'right', 700, 236); t(w.b, CW - 14, 78, 32, w.bc ?? DIM, 'right', 600, 236);
  }
  const page = (ui) => slots.forEach((s, i) => { if (s.words) paint(ui.ctx, i, s.words); });
  panel.draw(page);

  return {
    mesh, COLORS: {OK, DIM, AMBER, RED, GREEN, ICE},
    begin() { near.length = 0; },
    /** A container near the eyes: `words` = {cond, a, b, ac?, bc?, alarm?}. */
    add(id, words, matrix, d) { near.push({id, words, m: matrix.clone(), d}); },
    end(dt) {
      if (near.length > N) { near.sort((a, b) => a.d - b.d); near.length = N; }
      for (const s of slots) s.used = false;
      const want = [];
      for (const n of near) { const s = slots.find((q) => q.id === n.id); if (s) { s.used = true; n.s = s; } else want.push(n); }
      for (const n of want) { const s = slots.find((q) => !q.used); if (!s) continue; Object.assign(s, {id: n.id, key: '', used: true}); n.s = s; }
      clock += dt;
      let k = 0;
      for (const n of near) {
        if (!n.s) continue;
        const i = slots.indexOf(n.s), key = Object.values(n.words).join('|');
        if (key !== n.s.key) { if (n.s.key === '' || clock > 0.12) { n.s.key = key; n.s.words = {...n.words}; dirty = true; } }
        mesh.setMatrixAt(k, n.m); cell.setXY(k, i % COLS, ROWS - 1 - Math.floor(i / COLS)); k++;
      }
      if (dirty) { panel.draw(page); dirty = false; clock = 0; }
      mesh.count = k; mesh.visible = k > 0;
      if (k) { mesh.instanceMatrix.needsUpdate = true; cell.needsUpdate = true; }
    },
    /** What the display of a container says, for the bots. */
    says: (id) => slots.find((s) => s.id === id && s.used)?.key ?? null,
  };
}
