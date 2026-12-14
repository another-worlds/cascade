// The meshes are disposable views. No inventory or flight rules live here.
import * as THREE from './three.min.js';

const navy = 0x172836,
  slate = 0x38515e,
  ivory = 0xcad8d6,
  orange = 0xff7436,
  gold = 0xefa348;
const teal = 0x53f7dc,
  blue = 0x83cffa;
const TAU = Math.PI * 2;
export function stage(canvas, select) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(39, 1, 0.03, 180);
  const materials = new Map(),
    geometry = new Map();
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  function mesh(parent, shape, args, c, x, y, z, lit = false) {
    const key = shape.name + args.join(',');
    if (!geometry.has(key)) geometry.set(key, new shape(...args));
    const m = lit ? -c - 1 : c;
    if (!materials.has(m))
      materials.set(
        m,
        lit
          ? new THREE.MeshBasicMaterial({ color: c })
          : new THREE.MeshStandardMaterial({ color: c, roughness: 0.49, metalness: 0.48 }),
      );
    const p = new THREE.Mesh(geometry.get(key), materials.get(m));
    p.position.set(x, y, z);
    parent.add(p);
    return p;
  }
  const box = (p, x, y, z, w, h, d, c, l = false) =>
    mesh(p, THREE.BoxGeometry, [w, h, d], c, x, y, z, l);
  function disc(p, x, r, length, c, light = false) {
    const a = mesh(p, THREE.CylinderGeometry, [r, r, length, 48], c, x, 0, 0, light);
    a.rotation.z = Math.PI / 2;
    return a;
  }
  const around = (g, n, fn) => {
    for (let i = 0; i < n; i++) {
      const p = group(g);
      p.rotation.x = (i * TAU) / n;
      fn(p, i);
    }
  };
  scene.add(new THREE.HemisphereLight(0xe1f6ff, 0x5b8191, 1.7));
  for (const [x, y, z, c, k] of [
    [3, 6, 4, 0xffeed2, 3.6],
    [-3, 3, -3, 0x9fd8ff, 5],
    [-2, 1, 3, 0xafd5ff, 1],
  ]) {
    const a = new THREE.DirectionalLight(c, k);
    a.position.set(x, y, z);
    scene.add(a);
  }
  const env = group(scene),
    model = group(scene);
  let mode,
    rotor,
    plumes = [],
    yaw = 0.43,
    pitch = 0.32,
    range = 1,
    drag,
    spin = 0,
    flash = 0,
    dirty = true;
  const ray = new THREE.Raycaster();
  canvas.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    yaw = drag.yaw - (e.clientX - drag.x) * 0.008;
    pitch = Math.max(-0.6, Math.min(1.35, drag.pitch + (e.clientY - drag.y) * 0.007));
    dirty = true;
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 5) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          (2 * (e.clientX - r.left)) / r.width - 1,
          1 - (2 * (e.clientY - r.top)) / r.height,
        ),
        camera,
      );
      let p = ray.intersectObjects(model.children, true)[0]?.object;
      while (p && !p.userData.id) p = p.parent;
      if (p) select(p.userData.id);
    }
    drag = null;
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    range = Math.min(1.7, Math.max(0.55, range + e.deltaY * 0.0008));
    dirty = true;
  };
  const reset = () => {
    yaw = mode === 'flight' ? -1.16 : 0.43;
    pitch = 0.32;
    range = 1;
    dirty = true;
  };
  function room() {
    box(env, 0, -1.3, 0, 36, 0.12, 34, navy);
    for (let j = -9; j <= 9; j++) {
      box(env, j * 1.5, -1.236, 0, 0.016, 0.01, 32, slate);
      box(env, 0, -1.236, j * 1.5, 32, 0.01, 0.016, slate);
    }
    for (let i = -4; i <= 4; i++) {
      const wall = group(env);
      wall.rotation.y = (i * TAU) / 9;
      box(wall, 0, 2, -9, 6.6, 7, 0.35, 0x0f212e);
      for (let side of [-1, 1]) {
        box(wall, side * 2.9, 2, -8.6, 0.38, 7, 0.7, slate);
        box(wall, side * 2.9, 2, -8.23, 0.08, 4, 0.03, blue, true);
        box(wall, side * 2.9, -0.35, -8.2, 0.32, 0.5, 0.2, orange);
      }
      for (let j = 0; j < 12; j++) box(wall, 0, 0.22 * j, -8.7, 4.6, 0.19, 0.13, 0x263947);
      box(wall, 0, 3.3, -8.7, 4.8, 0.09, 0.1, ivory, true);
    }
    box(env, 0, -0.78, 0, 4, 0.15, 1.6, slate);
    box(env, 0, -0.69, 0, 3.91, 0.04, 1.51, 0x13232a);
    for (let x of [-1.6, 1.6]) box(env, x, -1, 0, 0.19, 0.48, 1.46, navy);
    for (let z of [-0.68, 0.68]) {
      box(env, 0, -0.659, z, 3.8, 0.008, 0.017, teal, true);
      for (let i = -30; i <= 30; i++)
        box(env, i * 0.06, -0.655, z * 0.9, 0.006, 0.01, i % 5 ? 0.035 : 0.072, ivory);
    }
  }
  function motor(items, open, selected) {
    const shell = group(model, open ? -0.98 : -0.36);
    shell.userData.id = 'drive';
    disc(shell, 0, 0.46, 0.82, slate);
    for (let j = -3; j < 4; j++) disc(shell, j * 0.113, 0.493, 0.065, j === -2 ? orange : navy);
    for (let j of [-1, 1]) disc(shell, j * 0.44, 0.51, 0.055, ivory);
    disc(shell, 0.473, 0.4, 0.036, navy);
    disc(shell, 0.495, 0.28, 0.025, 0x070f1b);
    around(shell, 12, (p) => {
      box(p, 0, 0.465, 0, 0.87, 0.068, 0.056, slate);
      const bolt = disc(p, 0.48, 0.025, 0.075, slate);
      bolt.position.y = 0.446;
    });
    const candidate = items.find((i) => i.id === selected && i.plug === 'R');
    const core = (open && candidate) || items.find((i) => i.at.inside === 'drive');
    if (core) {
      rotor = group(model, open ? 0.05 : 0);
      rotor.userData.id = core.id;
      rotor.scale.x = core.length_mm / 240;
      if (core.at.inside !== 'drive') {
        // A stationary gauge shows the slot envelope during a dry fit.
        for (const side of [-1, 1])
          box(env, 0.05 + side * 0.6625, -0.47, 0, 0.018, 0.24, 0.44, orange, true);
      }
      disc(rotor, 0, 0.081, 1.06, ivory);
      const tint = { sprint: orange, quiet: teal, salvage: blue }[core.id] || gold;
      disc(rotor, 0, 0.2, 0.66, navy);
      around(rotor, core.id === 'quiet' ? 8 : 12, (p, j) => {
        box(p, 0, 0.21, 0, 0.54, 0.085, 0.085, j % 2 ? 0xb95323 : tint);
        for (let k = -4; k <= 4; k++) box(p, k * 0.059, 0.257, 0, 0.038, 0.018, 0.087, tint);
      });
      for (let x of [-0.31, 0.31]) {
        disc(rotor, x, 0.286, 0.055, slate);
        disc(rotor, x * 1.15, 0.175, 0.065, ivory);
      }
    }
    const cap = group(model, open ? 1.16 : 0.31);
    cap.userData.id = 'drive';
    for (const [x, r, l, c] of [
      [-0.16, 0.47, 0.05, ivory],
      [-0.08, 0.45, 0.12, slate],
      [0, 0.45, 0.05, orange],
      [0.08, 0.43, 0.12, navy],
      [0.16, 0.35, 0.09, ivory],
      [0.22, 0.28, 0.05, slate],
      [0.252, 0.16, 0.05, 0x132936],
      [0.28, 0.095, 0.035, core ? teal : orange],
    ])
      disc(cap, x, r, l, c);
    around(cap, 12, (p) => {
      box(p, 0.03, 0.4, 0, 0.27, 0.1, 0.061, slate);
      let b = disc(p, 0.185, 0.026, 0.064, navy);
      b.position.y = 0.31;
    });
    for (const x of [-1.18, -0.73, 1.18]) {
      box(env, x, -0.58, 0, 0.09, 0.2, 0.53, 0x26343b);
      box(env, x, -0.5, 0, 0.115, 0.04, 0.55, orange);
    }
  }
  function crate(p, x, y, z, w, h, d, c, id) {
    const a = group(p, x, y, z);
    a.userData.id = id;
    box(a, 0, 0, 0, w, h, d, c);
    for (const side of [-1, 1]) {
      box(a, w * side * 0.34, 0, 0, 0.064, h + 0.025, d + 0.02, navy);
      box(a, 0, h * side * 0.46, 0, w + 0.04, 0.045, d + 0.04, slate);
    }
    box(a, 0, 0.03, d * 0.51, w * 0.34, 0.1, 0.02, ivory);
  }
  function space(state) {
    const positions = [];
    for (let i = 0; i < 2700; i++) {
      const a = i * 2.3999,
        z = (i * 2) / 2700 - 1,
        r = Math.sqrt(1 - z * z);
      positions.push(60 * r * Math.cos(a), 60 * z, 60 * r * Math.sin(a));
    }
    const stars = new THREE.BufferGeometry();
    stars.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const sky = new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xbcd9fa, size: 0.105 }));
    sky.userData.sky = true;
    env.add(sky);
    const planet = mesh(
      env,
      THREE.SphereGeometry,
      [11, 64, 40],
      state.flight?.target === 'ridge' ? 0xa2603e : 0x24598a,
      17,
      -11,
      -20,
    );
    planet.rotation.z = 0.32;
    const ship = group(model);
    box(ship, 0, 0, 0, 2.45, 0.56, 0.78, ivory);
    box(ship, 0.58, 0.32, 0, 0.78, 0.26, 0.73, navy);
    box(ship, 0.81, 0.37, 0, 0.41, 0.22, 0.75, 0x276487).rotation.z = -0.24;
    box(ship, -0.65, 0.36, 0, 0.69, 0.24, 0.64, orange);
    for (const side of [-1, 1]) {
      box(ship, -0.23, 0, 0.7 * side, 1.21, 0.13, 0.84, slate).rotation.y = -0.36 * side;
      const nacelle = group(ship, -0.61, 0, 0.99 * side);
      disc(nacelle, 0, 0.235, 1.24, ivory);
      disc(nacelle, -0.44, 0.26, 0.17, orange);
      disc(nacelle, -0.68, 0.21, 0.23, slate);
      disc(nacelle, -0.8, 0.147, 0.02, teal, true);
      plumes.push(disc(nacelle, -0.82, 0.111, 0.018, teal, true));
      box(nacelle, -0.44, 0.29, 0, 0.35, 0.36, 0.06, navy).rotation.z = 0.36;
    }
    if (state.items.find((i) => i.id === 'parcel').at.inside === 'hull')
      crate(ship, -0.27, -0.44, 0, 1.34, 0.38, 0.75, orange, 'parcel');
    const d = state.flight ? (120000 - state.flight.position_mm) / 7000 : 9;
    for (let j = 0; j < 3; j++) {
      const g = group(env, d + j * 1.7, 0, 0);
      const ring = mesh(g, THREE.TorusGeometry, [1.94, 0.092, 8, 32], slate, 0, 0, 0);
      ring.rotation.y = Math.PI / 2;
      around(g, 12, (p) => box(p, 0, 1.92, 0, 0.18, 0.13, 0.34, j === 0 ? teal : blue, true));
    }
  }
  function draw(page, state, open, selected) {
    if (mode !== page) {
      mode = page;
      reset();
    }
    for (const a of env.children)
      if (a.userData.sky) {
        a.geometry.dispose();
        a.material.dispose();
      }
    env.clear();
    model.clear();
    rotor = null;
    plumes = [];
    scene.background = new THREE.Color(page === 'flight' ? 0x040d1a : navy);
    scene.fog = page === 'flight' ? null : new THREE.FogExp2(0x142536, 0.098);
    if (page === 'flight') space(state);
    else {
      room();
      if (page === 'workshop') motor(state.items, open, selected);
      else {
        const byId = (id) => state.items.find((i) => i.id === id);
        ['pack', 'case', 'sample', 'parcel'].forEach((id, k) => {
          const i = byId(id);
          let root = i;
          while (root.at.inside) root = byId(root.at.inside);
          if (root.at === 'delivered' || (root.at === 'depot' && state.port !== 'relay')) return;
          if (root.id !== 'hull' && root.at !== 'depot' && state.port !== 'yard') return;
          const h = [0.77, 0.44, 0.25, 0.95][k];
          crate(
            model,
            [-1.2, -0.48, -0.39, 0.77][k],
            h / 2 - 0.65,
            k === 2 ? 0.49 : 0,
            [0.54, 0.6, 0.27, 1.27][k],
            h,
            [0.52, 0.52, 0.26, 0.91][k],
            i.id === selected ? 0x34ad9f : [0xb76831, ivory, gold, orange][k],
            i.id,
          );
        });
        const part = byId(selected);
        if (part.plug === 'R') {
          const rack = group(model, 0.14, 0.35, 0.43);
          rack.userData.id = part.id;
          disc(rack, 0, 0.06, 0.79, ivory);
          disc(rack, 0, 0.18, 0.55, part.damaged ? orange : teal);
          for (const x of [-0.27, 0.27]) disc(rack, x, 0.21, 0.05, slate);
        }
      }
    }
    dirty = true;
  }
  const resize = new ResizeObserver(() => (dirty = true));
  resize.observe(canvas);
  let last = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (!dirty && t > flash + 40) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (dirty) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const r = range * Math.max(4.6, 5.65 / camera.aspect);
      camera.position.set(
        r * Math.cos(pitch) * Math.sin(yaw),
        r * Math.sin(pitch),
        r * Math.cos(pitch) * Math.cos(yaw),
      );
      camera.lookAt(0, 0, 0);
      dirty = false;
    }
    if (rotor) {
      spin += Math.min(48, t - last) * 0.025;
      rotor.rotation.x = spin;
    }
    last = t;
    for (const p of plumes) {
      p.scale.y = 1 + Math.max(0, flash - t) * 0.035;
      p.position.x = -0.82 - 0.009 * p.scale.y;
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  return {
    draw,
    reset,
    pulse() {
      flash = performance.now() + 1150;
      dirty = true;
    },
  };
}
