// The places of the district drawn from crates/cascade-core/data/
// mvp-region-places.json (tools/gen-region.mjs): the same answer as
// places.mjs's buildPlace, {group, colliders, anchors, update, dispose}.
import * as THREE from 'three';
import {std, glow, C, Batch, consoleAt, kioskAt, mergeStatic, signTexture, wallDecal} from '../places.mjs';
import {LOOKS2, buildLook2} from './look2.mjs';

const LISTS = ['solids', 'floors', 'terminals', 'pads', 'rooms', 'decor'];
/**
 * Any place of the world: the district's own by buildRegionPlace, the others
 * by the old builder. What the district adds to an old place (the freight
 * yard of the settlement, the bays of the outpost) is marked `r` and drawn here.
 */
export function buildAnyPlace(id, P, buildPlace) {
  if (P.region) return buildRegionPlace(id, P);
  const ours = {...P}, theirs = {...P};
  for (const k of LISTS) if (P[k]) { ours[k] = P[k].filter((o) => o.r); theirs[k] = P[k].filter((o) => !o.r); }
  const b = buildPlace(id, theirs);
  if (!LISTS.some((k) => ours[k]?.length)) return b;
  const more = buildRegionPlace(`${id}:yard`, ours), was = b.update;
  b.group.add(more.group);
  b.colliders.push(...more.colliders);
  for (const [k, list] of Object.entries(more.anchors)) (b.anchors[k] ??= []).push(...list);
  b.update = (dt, cameraLocal, ...a) => { was?.(dt, cameraLocal, ...a); more.update(dt, cameraLocal); };
  return b;
}

export function buildRegionPlace(id, P) {
  if (LOOKS2[id]) return buildLook2(id, P);
  const group = new THREE.Group();
  group.name = `place:${id}`;
  const detail = new THREE.Group();
  detail.name = 'detail';
  group.add(detail);
  const batch = new Batch(), detailBatch = new Batch();
  const colliders = [], kiosks = [];
  const anchors = {terminals: [], pads: [], waysigns: []};
  const panel = std('region_panel', C.panel, 0.55, 0.05);
  for (const s of P.solids ?? []) {
    if (!s.ghost) colliders.push({type: 'box', min: s.min.slice(), max: s.max.slice(), id: s.id});
    if (!s.hidden) batch.box('panel', panel, s.min, s.max);
  }
  for (const f of P.floors ?? []) {
    colliders.push({type: 'floor', min: f.min.slice(), max: f.max.slice(), y: f.y, id: f.id});
    if (!f.hidden) detailBatch.box('floor', std('region_floor', 0x5c636b, 0.85, 0.05), [f.min[0], f.y - 0.05, f.min[1]], [f.max[0], f.y + 0.012, f.max[1]]);
  }
  for (const p of P.pads ?? []) {
    anchors.pads.push({id: p.id, name: p.name, number: p.number, center: p.center.slice(), size: p.size.slice(), hangar: null});
    colliders.push({type: 'floor', min: [p.center[0] - p.size[0] / 2, p.center[2] - p.size[1] / 2], max: [p.center[0] + p.size[0] / 2, p.center[2] + p.size[1] / 2], y: p.center[1], id: p.id});
    batch.box('padplate', std('padplate', 0x4f565e, 0.85, 0.1), [p.center[0] - p.size[0] / 2, p.center[1] - 0.06, p.center[2] - p.size[1] / 2], [p.center[0] + p.size[0] / 2, p.center[1] + 0.02, p.center[2] + p.size[1] / 2]);
  }
  for (const t of P.terminals ?? []) {
    const f = t.facing, yaw = Math.atan2(f[0], f[2]);
    const screen = consoleAt(detail, detailBatch, t, t.pos, yaw, !!t.wall);
    const kiosk = kioskAt(detail, colliders, t, {pos: t.pos, floor: t.floor ?? 0, f, onWall: !!t.wall});
    kiosks.push(kiosk);
    anchors.terminals.push({id: t.id, kind: t.kind, name: t.name, pos: t.pos.slice(), facing: f.slice(), screen, kiosk});
  }
  for (const d of P.decor ?? []) {
    if (d.kind === 'sign') {
      const tex = signTexture(d.text, d.big, d.w, d.h);
      group.add(wallDecal(tex, d.pos, d.facing, d.w, d.h, d.big ? {emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.9, emissiveMap: tex} : {}));
    }
  }
  batch.build(group, id);
  detailBatch.build(detail, id + ':detail');
  mergeStatic(detail, id);
  void glow;
  const update = (dt, cameraLocal) => { if (cameraLocal) detail.visible = Math.hypot(...cameraLocal) < 900; };
  return {group, colliders, anchors, update, dispose() {}};
}
