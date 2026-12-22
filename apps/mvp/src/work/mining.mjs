// Mining from the seat (ТЗ 05; SC 5.0: ping → scan → green zone → fracture →
// collect). M switches the mining mode; R sends a ping (rocks become radar
// blips); keeping the nose on a rock 2 s scans it; the left mouse button
// fires the laser along the nose, the wheel sets its power; 4 s in the green
// zone 45–65 fractures the rock into four fragments; holding G draws the
// fragment under the nose into the ship's storage (1 000 kg). The core runs
// the energy, the fracture and the masses; the page shows them.
import * as THREE from 'three';
import {sub, add, mad, dot, dist, norm, qrot, qunrot, len} from '../game/math.mjs';
import {MODE} from '../game/frames.mjs';
import {EYE} from '../ship.mjs';
import {groups} from '../mfd.mjs';

const mass = (kg) => (kg >= 10_000 ? `${groups(Math.round(kg / 1000))} т` : `${groups(kg)} кг`);

/** The laser's emitter under the nose, ship-local. */
export const EMITTER = [0, -1.35, -9.1];
const KIND_RU = {ice: 'лёд', ore: 'руда', stone: 'камень'};
const KIND_COL = {ice: 0xdfe9f0, ore: 0x9a6a52, stone: 0x8e9196};

export function createMining(W) {
  const {view, game, core} = W;
  const g = game.g;
  const M = {on: false, power: 0.5, pinged: [], pingT: -1e9, rocks: [], rocksT: -1, aim: null, scan: null, firing: false, collecting: null, lastFracture: null, scanT: 0};
  W.mining = M;

  // ---- the laser and the tractor beams (scene root, placed each frame)
  const laserMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0xff6a2a).multiplyScalar(3), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending});
  const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 1, 10, 1, true), laserMat);
  const laserCore = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1, 8, 1, true), new THREE.MeshBasicMaterial({color: new THREE.Color(0xfff0d0).multiplyScalar(3), depthWrite: false}));
  laser.add(laserCore);
  laser.visible = false;
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(0xff8a3a).multiplyScalar(3), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending}));
  spot.visible = false;
  const tractorMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0x4fd6ff).multiplyScalar(2), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending});
  const tractor = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.6, 1, 14, 1, true), tractorMat);
  tractor.visible = false;
  view.scene.add(laser, spot, tractor);

  // ---- fragments of fractured rocks
  const fragRoot = new THREE.Group();
  view.scene.add(fragRoot);
  const fragGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const p = fragGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.82 + 0.25 * Math.abs(Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 - x * 2.1));
      p.setXYZ(i, x * k, y * k * 0.8, z * k);
    }
    fragGeo.computeVertexNormals();
  }
  const fragMeshes = new Map();

  const ship = () => game.ship;
  const fwd = () => qrot(ship().q, [0, 0, -1]);
  const emitter = () => add(ship().pos, qrot(ship().q, EMITTER));

  function refreshRocks(force) {
    if (!force && g.t - M.rocksT < 0.25) return;
    M.rocksT = g.t;
    const S = ship();
    if (S.mode === MODE.travel) { M.rocks = []; return; }
    try { M.rocks = JSON.parse(core.rocks_near(S.pos[0], S.pos[1], S.pos[2], 2500)); } catch { M.rocks = []; }
  }

  /** The rock (or fragment) on the nose line within `reach`. */
  function onNose(reach, wantFragment) {
    const S = ship();
    const o = S.pos, d = fwd();
    let best = null;
    for (const r of M.rocks) {
      const items = wantFragment ? (r.fragments ?? []).filter((f) => f.mass_g > 0).map((f) => ({...f, rock: r})) : [r];
      for (const x of items) {
        const v = sub(x.center, o);
        const along = dot(v, d);
        if (along < 0) continue;
        const perp = dist(x.center, mad(o, d, along));
        const rad = x.radius * (wantFragment ? 1.8 : 1.15) + 2;
        if (perp > rad) continue;
        const surf = Math.max(0, dist(x.center, o) - x.radius);
        if (surf > reach) continue;
        if (!best || surf < best.surf) best = {x, surf};
      }
    }
    return best;
  }

  function toggle() {
    if (!g.seated) return false;
    M.on = !M.on;
    if (M.on) { g.qtMode = false; refreshRocks(true); }
    else stopAll();
    W.toast(M.on ? 'Режим добычи' : 'Режим добычи выключен', M.on ? 'R — импульс · ЛКМ — лазер · колесо — мощность' : '');
    return true;
  }
  function stopAll() {
    if (M.firing) { M.firing = false; }
    if (M.collecting) { W.act('collect_stop', {}, ship().pos, 0, 'ship'); M.collecting = null; }
    g.flight[9] = 0;
  }

  function ping() {
    if (!M.on) return false;
    const r = W.act('mining_ping', {}, ship().pos, 0, 'ship');
    if (r.ok) {
      M.pinged = r.rocks ?? [];
      M.pingT = g.t;
      const near = M.pinged.filter((x) => x.state !== 'burst').sort((a, b) => a.distance - b.distance)[0];
      W.toast(`Импульс: камней ${M.pinged.length}`, near ? `ближний: ${KIND_RU[near.kind]} · ${W.fmtDist(near.distance)} · на радаре` : '');
    }
    return r;
  }

  function wheel(d) {
    if (!M.on || !g.seated) return false;
    M.power = Math.max(0.05, Math.min(1, Math.round((M.power - d * 0.05) * 100) / 100));
    return true;
  }

  function step(dt) {
    const S = ship();
    if (!g.seated || S.mode === MODE.travel) { if (M.on && !g.seated) { M.on = false; stopAll(); } }
    if (!M.on) { g.flight[9] = 0; return; }
    refreshRocks();
    const hitRock = onNose(1300, false);
    M.aim = hitRock ? hitRock.x : null;
    // Scan: the nose held on an unscanned rock for 2 s.
    if (M.aim && !M.aim.scanned && M.aim.state === 'intact' && hitRock.surf <= 1200) {
      if (!M.scan || M.scan.rock !== M.aim.id) {
        const r = W.act('mining_scan', {rock: M.aim.id}, S.pos, 0, 'ship');
        M.scan = r.ok ? {rock: M.aim.id, t0: g.t} : null;
      }
    } else if (M.scan && (!M.aim || M.aim.id !== M.scan.rock)) {
      const was = M.rocks.find((r) => r.id === M.scan.rock);
      if (!was?.scanned) { W.act('scan_stop', {}, S.pos, 0, 'ship'); W.toast('Скан прерван: держите нос на камне'); }
      M.scan = null;
    }
    if (M.scan && M.aim?.scanned) M.scan = null;
    // Fracture and burst news.
    for (const f of W.newFacts) {
      if (f.kind === 'fractured') { M.lastFracture = {rock: f.data.rock, t: g.t}; W.toast('Камень расколот: 4 осколка', 'G (держать) — собрать осколок'); refreshRocks(true); view.belt.refresh(); }
      if (f.kind === 'rock_burst') { W.toast('Камень разорвало: энергия выше 85', 'лазер изношен'); refreshRocks(true); view.belt.refresh(); }
      if (f.kind === 'scanned') { const r = M.rocks.find((x) => x.id === f.data.rock); W.toast(`Скан: ${KIND_RU[f.data.kind] ?? ''} · ${f.data.mass_kg} кг`, `качество ${f.data.quality} · ЛКМ — лазер`); if (r) r.scanned = true; refreshRocks(true); }
      if (f.kind === 'collect_stopped' && M.collecting) { M.collecting = null; if (f.data.full) W.toast('Хранилище добычи полно: 1 000 кг'); }
    }
    // The laser: the left mouse button on a scanned, whole rock within 120 m.
    const lmb = g.keys.has('Mouse0') || W.autoLaser;
    if (M.aim) M.aim = M.rocks.find((r) => r.id === M.aim.id) ?? M.aim;
    const canFire = M.aim && M.aim.scanned && M.aim.state === 'intact';
    if (lmb && canFire) {
      const st = W.st.laser ?? {};
      if (st.target !== M.aim.id) { W.act('laser_target', {rock: M.aim.id}, S.pos, 0, 'ship'); W.refresh(); }
      M.firing = true;
      g.flight[9] = W.autoLaser ? W.autoLaser(S) : M.power;
    } else {
      if (M.firing && lmb && M.aim && !M.aim.scanned) W.toast('Сначала скан: держите нос на камне 2 с');
      M.firing = false;
      g.flight[9] = 0;
    }
    // Collect: hold G with the nose on a fragment within 120 m.
    const gKey = g.keys.has('KeyG');
    if (gKey && !M.collecting) {
      const fr = onNose(120, true);
      if (fr) {
        const r = W.act('collect', {fragment: fr.x.id}, S.pos, 120 + fr.x.radius, 'ship', fr.x.center);
        if (r.ok) M.collecting = fr.x.id;
      } else if (!M.collectWarned) { W.toast('Сбор: наведите нос на осколок ближе 120 м'); M.collectWarned = true; }
    }
    if (!gKey) { M.collectWarned = false; if (M.collecting) { W.act('collect_stop', {}, S.pos, 0, 'ship'); M.collecting = null; } }
  }

  function draw(camEye) {
    const S = ship();
    const on = M.on && g.seated;
    // Laser beam.
    const st = W.st.laser ?? {};
    laser.visible = spot.visible = false;
    if (on && M.firing && M.aim) {
      const a = emitter();
      const toC = sub(M.aim.center, a);
      const b = mad(a, norm(toC), Math.max(1, len(toC) - M.aim.radius * 0.95));
      const mid = [(a[0] + b[0]) / 2 - camEye[0], (a[1] + b[1]) / 2 - camEye[1], (a[2] + b[2]) / 2 - camEye[2]];
      laser.position.set(...mid);
      laser.scale.set(1, dist(a, b), 1);
      laser.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...norm(sub(b, a))));
      laser.visible = true;
      const e = S.laserEnergy;
      laserMat.color.set(e >= 85 ? 0xff3030 : e >= 45 && e <= 65 ? 0xff9a3a : 0xff6a2a).multiplyScalar(3);
      laserMat.opacity = 0.7 + 0.2 * Math.sin(g.t * 40);
      spot.position.set(b[0] - camEye[0], b[1] - camEye[1], b[2] - camEye[2]);
      spot.scale.setScalar(0.8 + 0.5 * Math.min(1, e / 65) + 0.15 * Math.sin(g.t * 30));
      spot.visible = true;
    }
    void st;
    // Tractor beam while collecting.
    tractor.visible = false;
    if (on && M.collecting) {
      const rock = M.rocks.find((r) => (r.fragments ?? []).some((f) => f.id === M.collecting));
      const fr = rock?.fragments.find((f) => f.id === M.collecting);
      if (fr) {
        const a = add(S.pos, qrot(S.q, [0, -2.2, -6]));
        const b = fr.center;
        tractor.position.set((a[0] + b[0]) / 2 - camEye[0], (a[1] + b[1]) / 2 - camEye[1], (a[2] + b[2]) / 2 - camEye[2]);
        tractor.scale.set(1, dist(a, b), 1);
        tractor.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...norm(sub(b, a))));
        tractorMat.opacity = 0.3 + 0.15 * Math.sin(g.t * 10);
        tractor.visible = true;
      }
    }
    // Fragments of fractured rocks near the camera.
    const seen = new Set();
    if (dist(S.pos, camEye) < 5000) {
      if (!M.on) refreshRocks();
      for (const r of M.rocks) {
        if (r.state !== 'fractured') continue;
        for (const f of r.fragments ?? []) {
          seen.add(f.id);
          let m = fragMeshes.get(f.id);
          if (!m) {
            m = new THREE.Mesh(fragGeo, new THREE.MeshStandardMaterial({color: KIND_COL[r.kind] ?? 0x8e9196, roughness: 0.85, metalness: 0.05, flatShading: true}));
            m.userData.m0 = Math.max(1, f.mass_g);
            m.rotation.set(f.center[0] % 3, f.center[1] % 3, f.center[2] % 3);
            fragRoot.add(m);
            fragMeshes.set(f.id, m);
          }
          const k = Math.cbrt(Math.max(0, f.mass_g) / m.userData.m0);
          m.visible = f.mass_g > 0;
          m.scale.setScalar(Math.max(0.05, f.radius * k));
          m.position.set(f.center[0] - camEye[0], f.center[1] - camEye[1], f.center[2] - camEye[2]);
          if (m.userData.collecting = f.id === M.collecting) m.rotation.y += 0.02;
        }
      }
    }
    for (const [id, m] of fragMeshes) if (!seen.has(id)) { fragRoot.remove(m); fragMeshes.delete(id); }
  }

  /** Data for the devices. */
  function devices() {
    const S = ship();
    const out = {};
    const st = W.st.laser ?? {};
    out.bottom = {mining: M.on, laser: {on: M.on && M.firing, energy: (S.laserEnergy ?? 0) / 100, power: M.on ? (W.autoLaser && M.firing ? g.flight[9] : M.power) : null, green: S.laserGreen}};
    if (M.on) {
      const a = M.aim;
      if (a) {
        const scanning = M.scan && M.scan.rock === a.id;
        out.scan = {from: a.name, text: a.scanned ? `${KIND_RU[a.kind]} · ${mass(a.mass_kg)} · кач ${a.quality}` : 'не изучен',
          state: a.state === 'fractured' ? 'расколот · G — собрать' : a.scanned ? 'ЛКМ — лазер' : scanning ? `скан ${Math.min(100, Math.round((g.t - M.scan.t0) / 2 * 100))} %` : 'держите нос: скан',
          distance: Math.max(0, dist(a.center, S.pos) - a.radius), line: a.state === 'fractured' ? `в хранилище ${groups(Math.round(S.storage / 1000))} из 1 000 кг` : 'колесо — мощность лазера'};
      } else {
        const near = targetRock();
        out.scan = {from: 'ДОБЫЧА', text: near ? `${near.name}` : 'R — импульс: найти камни', state: near ? 'наведите нос' : '', distance: near ? Math.max(0, dist(near.center, S.pos) - near.radius) : null, line: 'метка на стекле — ближний камень'};
      }
      // Pinged rocks on the radar for a minute.
      if (g.t - M.pingT < 180) out.blips = M.pinged.filter((r) => r.state !== 'burst').map((r) => ({center: r.center, kind: 'rock'}));
      const nearest = M.rocks.reduce((m, r) => Math.min(m, dist(r.center, S.pos)), Infinity);
      out.range = nearest < 1500 ? 2000 : null;
    }
    out.marker = M.on && !M.aim ? targetRock() : null;
    return out;
  }

  /** The nearest pinged rock that can still be worked. */
  function targetRock() {
    const S = ship();
    if (g.t - M.pingT > 120) return null;
    let best = null;
    for (const r of M.pinged) {
      const now = M.rocks.find((x) => x.id === r.id) ?? r;
      if (now.state === 'burst') continue;
      if (now.state === 'fractured' && !(now.fragments ?? []).some((f) => f.mass_g > 0)) continue;
      const d = dist(r.center, S.pos);
      if (!best || d < best.d) best = {...now, d};
    }
    return best;
  }

  return {M, toggle, ping, wheel, step, draw, devices, onNose, targetRock, refreshRocks, EYE};
}

export {qunrot};
