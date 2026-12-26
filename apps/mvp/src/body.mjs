// The body on foot: walking, running, jumping, stairs and collisions in the
// frame it stands in (a place frame or the ship frame). Positions are the
// feet in that frame's local metres, y up along the frame's gravity.
//
// Colliders (ARCHITECTURE.md): {type: 'box', min, max} and {type: 'floor',
// min: [x, z], max: [x, z], y}. The body is an upright box ±0.3 m wide and
// 1.8 m tall (the capsule of the rules, tested as its square footprint): it
// steps up to 0.36 m, a step lifts the feet at a bounded speed (no jump of
// the eyes, WORLD-2), and it falls with the frame's gravity.
//
// Things that turn (vehicles) give {type: 'obb', x, z, hx, hz, cos, sin, y0,
// y1}: a box turned about the vertical by a yaw (0 looks −z, + left). The
// body slides along it and gives way when it moves. Crouched (`crouch` in
// the intent) the body is 1.2 m tall and slower; it stays down while
// something is overhead.

export const BODY = {
  eye: 1.65, radius: 0.3, height: 1.8, step: 0.36,
  walk: 2.0, run: 4.6, jump: 3.6, lift: 6.0, fallMax: 20,
  /** Crouched: height, eyes, speed. */
  low: 1.2, lowEye: 1.05, sneak: 1.15,
  /** The largest speed of the body in its own frame, m/s (the WORLD-2 bound). */
  vMax: 21,
};

/** A body standing at `feet` in some frame, looking along yaw/pitch (radians). */
export function createBody(feet = [0, 0, 0], yaw = 0, pitch = 0) {
  return {pos: feet.slice(), vel: [0, 0, 0], yaw, pitch, grounded: false, air: 0, lastSupport: null, crouch: 0};
}
/** How tall the body stands now. */
const tall = (b) => BODY.height + (BODY.low - BODY.height) * (b.crouch ?? 0);

const R = BODY.radius;

function boxRect(c) {
  return c.type === 'box' ? [c.min[0], c.min[2], c.max[0], c.max[2]] : [c.min[0], c.min[1], c.max[0], c.max[1]];
}
function overlaps(c, x, z, r = R) {
  if (c.type === 'obb') {
    const dx = x - c.x, dz = z - c.z;
    return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r;
  }
  const [x0, z0, x1, z1] = boxRect(c);
  return x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1;
}
const topOf = (c) => (c.type === 'box' ? c.max[1] : c.type === 'obb' ? c.y1 : c.y);

/** A box blocks the body at (x, z) with feet at `feet`. */
function blocking(cols, x, z, feet, height = BODY.height) {
  for (const c of cols) {
    if (c.type !== 'box' || !overlaps(c, x, z)) continue;
    if (c.max[1] <= feet + BODY.step + 1e-6) continue; // a step
    if (c.min[1] >= feet + height - 0.02) continue; // overhead
    return c;
  }
  return null;
}

/** The highest surface under the footprint that the feet can reach from `feet`. */
function supportAt(cols, x, z, feet, ground) {
  let best = -Infinity;
  for (const c of cols) {
    if (!overlaps(c, x, z, R - 0.05)) continue;
    const t = topOf(c);
    if (t <= feet + BODY.step + 1e-6 && t > best) best = t;
  }
  const g = ground ? ground(x, z) : -Infinity;
  if (g <= feet + BODY.step + 1e-6 && g > best) best = g;
  return best;
}

/**
 * Advance the body by dt seconds.
 * intent: {fwd −1..1, right −1..1, run bool, jump bool}
 * env: {colliders(x0, z0, x1, z1) → list, ground(x, z) → y or −Infinity, g (m/s², along −y)}
 */
export function stepBody(b, dt, intent, env) {
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / n;
  for (let i = 0; i < n; i++) substep(b, h, intent, env, i === 0);
}

/** Out of the turned boxes: along the shallow side, at a bounded speed. */
function giveWay(b, cols, h, height) {
  for (const c of cols) {
    if (c.type !== 'obb') continue;
    const feet = b.pos[1];
    if (c.y1 <= feet + BODY.step + 1e-6 || c.y0 >= feet + height - 0.02) continue;
    const dx = b.pos[0] - c.x, dz = b.pos[2] - c.z;
    const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
    const px = c.hx + R - Math.abs(lx), pz = c.hz + R - Math.abs(lz);
    if (px <= 0 || pz <= 0) continue;
    const ox = px < pz ? Math.sign(lx || 1) * px : 0, oz = px < pz ? 0 : Math.sign(lz || 1) * pz;
    const L = Math.hypot(ox, oz), k = Math.min(1, (0.02 + 9 * h) / L);
    const wx = ox * c.cos + oz * c.sin, wz = -ox * c.sin + oz * c.cos;
    const x = b.pos[0] + wx * k, z = b.pos[2] + wz * k;
    if (!blocking(cols, x, z, feet, height)) { b.pos[0] = x; b.pos[2] = z; }
    const vn = (b.vel[0] * wx + b.vel[2] * wz) / L;
    if (vn < 0) { b.vel[0] -= vn * wx / L; b.vel[2] -= vn * wz / L; }
  }
}

function substep(b, h, intent, env, first) {
  const speed = ((b.crouch ?? 0) > 0.5 ? BODY.sneak : intent.run ? BODY.run : BODY.walk) * (intent.slow ?? 1);
  // Desired horizontal velocity in the frame, from the body's yaw.
  let f = intent.fwd ?? 0, s = intent.right ?? 0;
  const l = Math.hypot(f, s);
  if (l > 1) { f /= l; s /= l; }
  const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw);
  // Forward is (−sin yaw, −cos yaw); right is (cos yaw, −sin yaw).
  const vx = (-sy * f + cy * s) * speed, vz = (-cy * f - sy * s) * speed;
  const k = b.grounded ? Math.min(1, h * 14) : Math.min(1, h * 1.5);
  b.vel[0] += (vx - b.vel[0]) * k;
  b.vel[2] += (vz - b.vel[2]) * k;

  const [x, feet, z] = b.pos;
  const pad = 1.5;
  const cols = env.colliders(x - pad, z - pad, x + pad, z + pad);

  // Down on the haunches and up again, if there is room overhead.
  let cr = b.crouch ?? 0;
  if (intent.crouch) cr = Math.min(1, cr + h * 5.5);
  else if (cr > 0) {
    const up = Math.max(0, cr - h * 5.5);
    const need = BODY.height + (BODY.low - BODY.height) * up;
    const hit = cols.some((c) => c.type !== 'floor' && overlaps(c, x, z, R - 0.02) && (c.type === 'obb' ? c.y0 : c.min[1]) < feet + need && (c.type === 'obb' ? c.y0 : c.min[1]) > feet + BODY.step);
    if (!hit) cr = up;
  }
  b.crouch = cr;
  const height = tall(b);

  // Horizontal: one axis at a time, so the body slides along walls.
  let nx = x + b.vel[0] * h;
  if (blocking(cols, nx, z, feet, height)) { nx = x; b.vel[0] = 0; }
  let nz = z + b.vel[2] * h;
  if (blocking(cols, nx, nz, feet, height)) { nz = z; b.vel[2] = 0; }
  b.pos[0] = nx; b.pos[2] = nz;
  giveWay(b, cols, h, height);
  nx = b.pos[0]; nz = b.pos[2];

  // Vertical: lift onto a step at a bounded speed, fall with gravity.
  const g = env.g ?? 9.81;
  const sup = supportAt(cols, nx, nz, b.pos[1], env.ground);
  b.lastSupport = sup;
  if (first && intent.jump && (b.grounded || b.air < 0.12) && b.vel[1] <= 0.01) {
    b.vel[1] = g > 0 ? Math.min(BODY.jump, Math.sqrt(2 * g * 1.0)) : 0;
    b.grounded = false;
  }
  if (b.grounded && sup > b.pos[1] + 1e-4) {
    b.pos[1] = Math.min(sup, b.pos[1] + BODY.lift * h);
    b.vel[1] = 0;
  } else {
    b.vel[1] = Math.max(-BODY.fallMax, b.vel[1] - g * h);
    let ny = b.pos[1] + b.vel[1] * h;
    if (b.vel[1] > 0) {
      // Head against a ceiling.
      for (const c of cols) {
        if (c.type === 'box' && overlaps(c, nx, nz) && c.min[1] >= b.pos[1] + height - 0.02 && c.min[1] < ny + height) {
          ny = b.pos[1]; b.vel[1] = 0; break;
        }
      }
    }
    if (ny <= sup) {
      ny = sup; b.vel[1] = 0; b.grounded = true; b.air = 0;
    } else {
      b.grounded = sup > -Infinity && ny - sup < 0.02;
      if (!b.grounded) b.air += h;
    }
    b.pos[1] = ny;
  }
}

/** The eyes in the body's frame. */
export function eyeOf(b) {
  const k = b.crouch ?? 0, s = k * k * (3 - 2 * k);
  return [b.pos[0], b.pos[1] + BODY.eye + (BODY.lowEye - BODY.eye) * s, b.pos[2]];
}
