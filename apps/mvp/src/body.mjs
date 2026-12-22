// The body on foot: walking, running, jumping, stairs and collisions in the
// frame it stands in (a place frame or the ship frame). Positions are the
// feet in that frame's local metres, y up along the frame's gravity.
//
// Colliders (ARCHITECTURE.md): {type: 'box', min, max} and {type: 'floor',
// min: [x, z], max: [x, z], y}. The body is an upright box ±0.3 m wide and
// 1.8 m tall (the capsule of the rules, tested as its square footprint): it
// steps up to 0.36 m, a step lifts the feet at a bounded speed (no jump of
// the eyes, WORLD-2), and it falls with the frame's gravity.

export const BODY = {
  eye: 1.65, radius: 0.3, height: 1.8, step: 0.36,
  walk: 2.0, run: 4.6, jump: 3.6, lift: 6.0, fallMax: 20,
  /** The largest speed of the body in its own frame, m/s (the WORLD-2 bound). */
  vMax: 21,
};

/** A body standing at `feet` in some frame, looking along yaw/pitch (radians). */
export function createBody(feet = [0, 0, 0], yaw = 0, pitch = 0) {
  return {pos: feet.slice(), vel: [0, 0, 0], yaw, pitch, grounded: false, air: 0, lastSupport: null};
}

const R = BODY.radius;

function boxRect(c) {
  return c.type === 'box' ? [c.min[0], c.min[2], c.max[0], c.max[2]] : [c.min[0], c.min[1], c.max[0], c.max[1]];
}
function overlaps(c, x, z, r = R) {
  const [x0, z0, x1, z1] = boxRect(c);
  return x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1;
}
const topOf = (c) => (c.type === 'box' ? c.max[1] : c.y);

/** A box blocks the body at (x, z) with feet at `feet`. */
function blocking(cols, x, z, feet) {
  for (const c of cols) {
    if (c.type !== 'box' || !overlaps(c, x, z)) continue;
    if (c.max[1] <= feet + BODY.step + 1e-6) continue; // a step
    if (c.min[1] >= feet + BODY.height - 0.02) continue; // overhead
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

function substep(b, h, intent, env, first) {
  const speed = intent.run ? BODY.run : BODY.walk;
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

  // Horizontal: one axis at a time, so the body slides along walls.
  let nx = x + b.vel[0] * h;
  if (blocking(cols, nx, z, feet)) { nx = x; b.vel[0] = 0; }
  let nz = z + b.vel[2] * h;
  if (blocking(cols, nx, nz, feet)) { nz = z; b.vel[2] = 0; }
  b.pos[0] = nx; b.pos[2] = nz;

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
        if (c.type === 'box' && overlaps(c, nx, nz) && c.min[1] >= b.pos[1] + BODY.height - 0.02 && c.min[1] < ny + BODY.height) {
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
  return [b.pos[0], b.pos[1] + BODY.eye, b.pos[2]];
}
