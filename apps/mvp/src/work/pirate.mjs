// The NPC pirate of ТЗ 10, drawn from the core's `pirates()`: an interceptor
// 24 × 16 × 8 m (a flat graphite hull, two side pods, the interdictor dish on
// its back, red running lights), its bolts in flight, and the news on the
// devices: the drop-out, the hail on the right MFD, the hits on the visor,
// the contact on the radar. The fight itself lives in the core.
import * as THREE from 'three';
import {sub, dist, norm, qrot, qunrot} from '../game/math.mjs';
import {MODE} from '../game/frames.mjs';
import {EYE} from '../ship.mjs';

const PART_RU = {shield: 'щит', power_block: 'силовой блок', hull: 'корпус'};

/** The interceptor, −z forward, 24 m long, 16 m wide, 8 m tall. */
export function buildPirateShip() {
  const g = new THREE.Group();
  g.name = 'pirate-interceptor';
  const hull = new THREE.MeshStandardMaterial({color: 0x3a3f46, roughness: 0.5, metalness: 0.35});
  const dark = new THREE.MeshStandardMaterial({color: 0x1d2024, roughness: 0.45, metalness: 0.4});
  const red = new THREE.MeshStandardMaterial({color: 0x8a1c1c, roughness: 0.5, metalness: 0.2});
  const glass = new THREE.MeshStandardMaterial({color: 0x101820, roughness: 0.1, metalness: 0.6, emissive: 0x401010, emissiveIntensity: 0.6});
  // Fuselage: a wedge from the blunt tail to a narrow nose.
  const shape = new THREE.Shape([new THREE.Vector2(-4, -12), new THREE.Vector2(4, -12), new THREE.Vector2(5, 6), new THREE.Vector2(4, 12), new THREE.Vector2(-4, 12), new THREE.Vector2(-5, 6)].map((v) => new THREE.Vector2(v.x * 0.9, v.y)));
  const fus = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: 4.2, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 1}), hull);
  fus.rotation.x = Math.PI / 2;
  fus.position.y = 2.1;
  g.add(fus);
  // Nose cap and canopy.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5, 6), dark);
  nose.rotation.x = -Math.PI / 2; nose.position.set(0, 0, -13.5); g.add(nose);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 4), glass);
  canopy.position.set(0, 2.6, -6); g.add(canopy);
  // Side pods with engines; the red band.
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 16), hull);
    pod.position.set(s * 6.4, -0.6, 2.5); g.add(pod);
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.6, 16.05), red);
    band.position.set(s * 6.4, 0.5, 2.5); g.add(band);
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.2, 16), dark);
    eng.rotation.x = Math.PI / 2; eng.position.set(s * 6.4, -0.6, 11); g.add(eng);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), new THREE.MeshBasicMaterial({color: new THREE.Color(0xff5a3a).multiplyScalar(3)}));
    glow.position.set(s * 6.4, -0.6, 11.62); g.add(glow);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 10), dark);
    gun.rotation.x = Math.PI / 2; gun.position.set(s * 4.4, -1.6, -9); g.add(gun);
  }
  // The interdictor: a dish on a mast on the back.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.6, 10), dark);
  mast.position.set(0, 3.9, 4); g.add(mast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.2, 0.6, 24), red);
  dish.position.set(0, 4.6, 4); g.add(dish);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 32), new THREE.MeshBasicMaterial({color: new THREE.Color(0xff3b30).multiplyScalar(3)}));
  ring.rotation.x = Math.PI / 2; ring.position.set(0, 4.95, 4); g.add(ring);
  // Running lights: sprites that stay a few pixels wide far away.
  const lights = [];
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,120,100,0.9)'); gr.addColorStop(1, 'rgba(255,40,30,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  for (const p of [[-8, -0.6, -5.5], [8, -0.6, -5.5], [0, 5.0, 4], [0, -1, 12]]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, color: 0xff4a3a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    s.position.set(...p);
    g.add(s);
    lights.push(s);
  }
  return {group: g, lights, ring};
}

/**
 * The contact marker: a device element drawn on the canopy glass, like the
 * quantum diamond (1 m in front of the eye, ship-local): four red corner
 * brackets round the hostile contact and its distance in small text beside
 * them (digits about 21 px tall on a 1080-line frame at fov 75°). At the edge of
 * the glass (more than 24° off the nose) the brackets stop at the edge.
 */
export function makeContactMarker() {
  const group = new THREE.Group();
  group.name = 'contact-marker';
  const red = new THREE.Color(0xff4b4b);
  const mat = new THREE.MeshBasicMaterial({color: red, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false});
  // Brackets: a 44 mm square (≈ 31 px at 1 m), arms 12 mm, 2.6 mm thick.
  const h = 0.022, arm = 0.012, w = 0.0026;
  const bar = (bw, bh, x, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat);
    m.position.set(x, y, 0);
    m.renderOrder = 6; m.frustumCulled = false;
    group.add(m);
  };
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    bar(arm, w, sx * (h - arm / 2), sy * (h - w / 2));
    bar(w, arm, sx * (h - w / 2), sy * (h - arm / 2));
  }
  // The distance: a canvas on a small plane right of the brackets.
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.0475), new THREE.MeshBasicMaterial({map: tex, toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide}));
  label.position.set(h + 0.008 + 0.095, 0, 0);
  label.renderOrder = 6; label.frustumCulled = false;
  group.add(label);
  let shown = '';
  const write = (t) => {
    if (t === shown) return;
    shown = t;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    c.font = '700 44px Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
    c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = 'rgba(10,4,4,0.75)'; c.lineJoin = 'round';
    c.strokeText(t, 6, 34);
    c.fillStyle = '#ff6a5e';
    c.fillText(t, 6, 34);
    tex.needsUpdate = true;
  };
  const z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4();
  group.visible = false;
  return {
    group,
    /** Show toward ship-local direction `dir` from the eye; `text` beside it. */
    show(dir, text) {
      const max = 24 * Math.PI / 180;
      let d = norm(dir);
      const ang = Math.acos(Math.max(-1, Math.min(1, -d[2])));
      let edge = false;
      if (ang > max) {
        const side = norm([d[0], d[1], 1e-9]);
        d = [Math.sin(max) * side[0], Math.sin(max) * side[1], -Math.cos(max)];
        edge = true;
      }
      group.position.set(EYE[0] + d[0], EYE[1] + d[1], EYE[2] + d[2]);
      z.set(-d[0], -d[1], -d[2]);
      x.crossVectors(up, z).normalize();
      y.crossVectors(z, x);
      group.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z));
      mat.opacity = edge ? 0.65 : 0.95;
      write(text);
      group.visible = true;
    },
    hide() { group.visible = false; },
    get text() { return shown; },
  };
}

export function createPirates(W) {
  const {view, game, core} = W;
  const g = game.g;
  const root = new THREE.Group();
  view.scene.add(root);
  const ships = new Map();
  const boltGeo = new THREE.CylinderGeometry(0.5, 0.5, 14, 8);
  const boltMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0xff3a6a).multiplyScalar(4)});
  const bolts = new Map();
  const P = {list: [], interruptions: 0, lastHit: null, caught: false, hits: 0, contact: null};
  W.pirates = P;
  const contact = makeContactMarker();
  view.ship.group.add(contact.group);

  function step() {
    try { const all = JSON.parse(core.pirates()); P.list = all.pirates ?? []; P.guns = all.guns ?? null; } catch { P.list = []; }
    // A new interruption: the drop-out.
    const S = game.ship;
    const log = W.qtLog;
    const n = log?.interruptions?.length ?? 0;
    if (n > P.interruptions) {
      P.interruptions = n;
      P.caught = true;
      const p = P.list[0];
      W.toast('Выход из кванта: перехват', p ? `источник ${W.fmtDist(p.emitter_m)} · уйдите на 12 км` : 'уйдите от излучателя на 12 км', 4);
      W.ambushKnown = true;
    }
    for (const f of W.newFacts) {
      if (f.kind === 'hit') {
        P.hits++;
        const part = W.part(f.data.part);
        P.lastHit = {t: g.t, part: f.data.part};
        W.toast(f.data.absorbed ? `Попадание: щит ${part?.health ?? ''}` : `Попадание: ${PART_RU[f.data.part] ?? f.data.part} ${part?.health ?? ''}`,
          f.data.absorbed ? 'меняйте курс и скорость' : 'тяга ×0,75 · раскрутка +3 с', 3);
      }
      if (f.kind === 'pirate' && f.data.state === 'leave') W.toast('Перехватчик отходит', 'квант снова доступен дальше 12 км', 5);
    }
    void S;
  }

  function draw(camEye) {
    const seen = new Set();
    const now = game.ship.t;
    const fov = view.camera.fov * Math.PI / 180;
    for (const p of P.list) {
      const show = p.state !== 'idle' && p.state !== 'destroyed' && dist(p.pos, camEye) < 60_000;
      let s = ships.get(p.id);
      if (!s) { s = buildPirateShip(); root.add(s.group); ships.set(p.id, s); }
      s.group.visible = show;
      if (show) {
        s.group.position.set(p.pos[0] - camEye[0], p.pos[1] - camEye[1], p.pos[2] - camEye[2]);
        s.group.quaternion.set(p.q[1], p.q[2], p.q[3], p.q[0]);
        // Lights: at least ~7 px on a 1080-line frame.
        const d = dist(p.pos, camEye);
        const px = 2 * d * Math.tan(fov / 2) / 1080;
        const blink = 0.75 + 0.25 * Math.sin(g.t * 6);
        for (const l of s.lights) l.scale.setScalar(Math.max(1.6, 9 * px) * blink);
      }
      for (const b of p.bolts ?? []) {
        const id = `${p.id}:${b.id}`;
        seen.add(id);
        let m = bolts.get(id);
        if (!m) { m = new THREE.Mesh(boltGeo, boltMat); root.add(m); bolts.set(id, m); }
        const k = Math.max(0, Math.min(1, (now - b.t0) / Math.max(1e-3, b.t1 - b.t0)));
        const pos = [b.from[0] + (b.to[0] - b.from[0]) * k, b.from[1] + (b.to[1] - b.from[1]) * k, b.from[2] + (b.to[2] - b.from[2]) * k];
        m.position.set(pos[0] - camEye[0], pos[1] - camEye[1], pos[2] - camEye[2]);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...norm(sub(b.to, b.from))));
        const d = dist(pos, camEye);
        m.scale.setScalar(Math.max(1, d * 0.0015));
      }
    }
    for (const [id, m] of bolts) if (!seen.has(id)) { root.remove(m); bolts.delete(id); }
    // The contact marker on the canopy for the pilot in the seat.
    const S = game.ship;
    const p = P.list.find((x) => x.state !== 'idle' && x.state !== 'destroyed');
    if (p && g.seated && S.mode !== MODE.travel && dist(p.pos, S.pos) < 60_000) {
      const eyeSys = [S.pos[0], S.pos[1], S.pos[2]];
      const e = qrot(S.q, EYE);
      eyeSys[0] += e[0]; eyeSys[1] += e[1]; eyeSys[2] += e[2];
      const d = dist(p.pos, eyeSys);
      contact.show(qunrot(S.q, sub(p.pos, eyeSys)), W.fmtDist(d));
      P.contact = {distance: d, text: contact.text};
    } else {
      contact.hide();
      P.contact = null;
    }
  }

  /** Data for the devices: the hail, the radar contact. */
  function devices() {
    const S = game.ship;
    const p = P.list.find((x) => x.state !== 'idle' && x.state !== 'destroyed');
    if (!p || S.mode === MODE.travel) return {};
    const stateRu = {hail: 'ВЫЗОВ', attack: 'ОГОНЬ', leave: 'ОТХОДИТ', dogfight: 'БОЙ'}[p.state] ?? '';
    const fightLine = `щит ${p.shield_pct} · корпус ${p.hull_pct} · орудия ${Math.round(P.guns?.energy ?? 100)} %`;
    return {
      hail: {from: p.name, text: p.state === 'dogfight' ? fightLine : `«${p.hail}»`, state: stateRu, distance: p.distance_m,
        line: p.state === 'dogfight' ? 'ЛКМ — орудия · нос на кольцо' : p.field_active ? `помеха: ${W.fmtDist(p.emitter_m)} из 12 км · ЛКМ — орудия` : 'излучатель выключен'},
      blips: [{center: p.pos, kind: 'hostile'}],
    };
  }

  return {P, step, draw, devices};
}

export {qrot};
