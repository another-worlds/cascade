// How things lie side by side in the pack, on a shelf of a locker, in a box:
// each keeps its place while it is there, a new one takes the first free one.
// Nothing overlaps on a layer; the next layer lies on the lower one.
import * as THREE from 'three';
import {thingSize} from '../things.mjs';

/** Things that lie on their side in a low bag (they stand taller than this part of it). */
const LIES = new Set(['bottle', 'canteen', 'can', 'air']);

/** Footprint of a thing: {w, d, h, turn} — `turn` lays it on its side, `spin` turns it by a quarter. */
function foot(kind, data, low, spin) {
  const [w, h, d] = thingSize(kind, data);
  const flat = low && LIES.has(kind);
  const a = flat ? h : w, b = d, c = flat ? w : h;
  return {w: spin ? b : a, d: spin ? a : b, h: c, flat, spin, half: flat ? w / 2 : 0};
}

/**
 * A tray w × d (metres). `sync(items)` keeps what is there and finds a place
 * for the new; `at(id)` → {x, y, z, q}: the thing's origin in the tray's
 * frame (its middle at floor level, +z toward the viewer).
 */
export function createLay(w, d, {low = false, gap = 0.008, layers = 3, layerH = 0.085, far = false} = {}) {
  const at = new Map();
  const hit = (a, x, z, f) => Math.abs(a.x - x) < (a.f.w + f.w) / 2 + gap && Math.abs(a.z - z) < (a.f.d + f.d) / 2 + gap;
  function find(kind, data) {
    let least = null;
    for (let layer = 0; layer < layers; layer++) {
      const here = [...at.values()].filter((a) => a.layer === layer);
      for (const spin of [false, true]) {
        const f = foot(kind, data, low, spin);
        const fw = Math.min(f.w, w), fd = Math.min(f.d, d);
        for (let near = d / 2 - fd / 2; near >= -d / 2 + fd / 2 - 1e-6; near -= 0.015) {
          const z = far ? -near : near; // a deep box is filled from the far wall: the near one hides what lies at it
          for (let x = -w / 2 + fw / 2; x <= w / 2 - fw / 2 + 1e-6; x += 0.015) {
            if (here.every((a) => !hit(a, x, z, f))) return {x, z, layer, f};
          }
        }
        least ??= {x: 0, z: 0, layer: layers - 1, f};
      }
    }
    return least;
  }
  const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  return {
    w, d, at,
    sync(items) {
      const ids = new Set(items.map((t) => t.id));
      for (const id of at.keys()) if (!ids.has(id)) at.delete(id);
      // The big ones first find room.
      const fresh = items.filter((t) => !at.has(t.id)).sort((a, b) => { const A = foot(a.kind, a, low, false), B = foot(b.kind, b, low, false); return B.w * B.d - A.w * A.d; });
      for (const t of fresh) at.set(t.id, {...find(t.kind, t), kind: t.kind});
      // Each layer stands on what is below it.
      for (const a of at.values()) {
        let y = 0;
        for (const b of at.values()) if (b.layer < a.layer && hit(b, a.x, a.z, {w: a.f.w * 0.7, d: a.f.d * 0.7})) y = Math.max(y, (b.y ?? 0) + b.f.h);
        a.y = a.layer ? Math.max(y, 0) : 0;
      }
    },
    /** Would all of these have a place of their own here? What lies here stays. */
    free(items) {
      const was = new Map(at), ok = items.every((t) => {
        if (at.has(t.id)) return true;
        const f0 = foot(t.kind, t, low, false), f1 = foot(t.kind, t, low, true);
        if (!((f0.w <= w && f0.d <= d) || (f1.w <= w && f1.d <= d))) return false;
        const p = find(t.kind, t), here = [...at.values()].filter((a) => a.layer === p.layer);
        if (p.f.w > w || p.f.d > d || p.layer > 1 || here.some((a) => hit(a, p.x, p.z, p.f))) return false;
        at.set(t.id, {...p, kind: t.kind});
        return true;
      });
      at.clear(); for (const [k, a] of was) at.set(k, a);
      return ok;
    },
    /** The thing's origin and turn in the tray. */
    pose(id, out = {p: new THREE.Vector3(), q: new THREE.Quaternion(), h: 0}) {
      const a = at.get(id);
      if (!a) return null;
      q.identity();
      if (a.f.spin) q.multiply(qy.setFromAxisAngle(Y, Math.PI / 2));
      if (a.f.flat) {
        // On its side: the way up of the thing points along the tray.
        q.multiply(qy.setFromAxisAngle(Z, Math.PI / 2));
        const len = a.f.spin ? a.f.d : a.f.w;
        out.p.set(a.x + (a.f.spin ? 0 : len / 2), a.y + a.f.half, a.z - (a.f.spin ? len / 2 : 0));
      } else out.p.set(a.x, a.y, a.z);
      out.q.copy(q); out.h = a.f.h;
      out.mid ??= new THREE.Vector3();
      out.mid.set(a.x, a.y + a.f.h * 0.6, a.z);
      out.r = Math.max(0.035, Math.min(a.f.w, a.f.d) * 0.5 + 0.02);
      return out;
    },
    layerH,
  };
}
