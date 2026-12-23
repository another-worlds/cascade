// The general plan of the city as a drawing: uses, gaps, street classes with
// red lines, bridges, stops with their reach on foot, lights, districts. It is
// drawn from city.json and from the hour, nothing is placed by hand.
import * as THREE from 'three';
import {USE} from './ground.mjs';

const SPAN = 23600, FONT = 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif';
const INK = '#9fd0f2', PAPER = '#06182a';

export function createGeneral(city, {stops = [], weak = false} = {}) {
  const px = weak ? 2560 : 4096, M = px / 4096, k = 4096 / SPAN, X = (v) => (v + SPAN / 2) * k, c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false}), mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2), mat);
  mesh.position.y = 2400; mesh.renderOrder = 50; mesh.visible = false; mesh.userData.noCast = true; mesh.name = 'city:general';
  { const m = new THREE.MeshBasicMaterial({color: PAPER, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false}), q = new THREE.Mesh(new THREE.PlaneGeometry(200000, 200000).rotateX(-Math.PI / 2), m); q.position.y = -60; q.renderOrder = 49; q.userData.noCast = true; mesh.add(q); }
  const hatch = (col, step, w, turn) => { const q = document.createElement('canvas'); q.width = q.height = step; const h = q.getContext('2d'); h.strokeStyle = col; h.lineWidth = w; for (const o of [-step, 0, step]) { h.beginPath(); if (turn) { h.moveTo(o, 0); h.lineTo(o + step, step); } else { h.moveTo(o, step); h.lineTo(o + step, 0); } h.stroke(); } return g.createPattern(q, 'repeat'); };
  const line = (P, w, col, dash = []) => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1])))); g.lineWidth = w; g.strokeStyle = col; g.setLineDash(dash); g.stroke(); g.setLineDash([]); };
  const text = (s, x, y, size, col = '#e8f4ff', align = 'center', weight = 600) => { g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineWidth = size * 0.28; g.strokeStyle = PAPER; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
  const GRADE = (u) => (u < 0.55 ? '#46c98a' : u < 0.85 ? '#d8c83c' : u < 0.98 ? '#f08a2c' : '#f0402c');
  function paint(hour, {layer = 'zones', districts = [], price = null} = {}) {
    c.width = c.height = px; g.setTransform(M, 0, 0, M, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, 4096, 4096); const plan = city.plan;
    // The grid of the sheet, a kilometre a square.
    for (let v = -11; v <= 11; v++) { line([[v * 1000, -SPAN / 2], [v * 1000, SPAN / 2]], 1, 'rgba(120,170,210,.14)'); line([[-SPAN / 2, v * 1000], [SPAN / 2, v * 1000]], 1, 'rgba(120,170,210,.14)'); }
    // Gaps, the works, the bodies by their use.
    const gapInk = hatch('rgba(226,92,60,.34)', 14, 1.4, true); g.fillStyle = gapInk;
    g.beginPath(); for (const p of plan.parcels) if (p.dirty) g.roundRect(X(p.box[0] - 325), X(p.box[1] - 425), (p.box[2] - p.box[0] + 1000) * k, (p.box[3] - p.box[1] + 975) * k, 500 * k); g.fill();
    for (const [x, z, h, heavy] of plan.tiles) { g.fillStyle = heavy ? 'rgba(138,111,176,.42)' : 'rgba(138,111,176,.24)'; g.fillRect(X(x - h) + 0.6, X(z - h) + 0.6, 2 * h * k - 1.2, 2 * h * k - 1.2); }
    for (const [half, P] of plan.rift) { line(P, 2 * half * k + 6, INK); line(P, 2 * half * k + 2, '#020b14'); }
    for (const p of plan.parcels) { const [a, b, d, e] = p.box, x = X(a), y = X(b), w = (d - a) * k, h = (e - b) * k; g.globalAlpha = layer === 'zones' ? (p.use === 'works' ? 0.35 : 0.92) : 0.28; g.fillStyle = USE[p.use].c; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.strokeStyle = p.use === 'works' ? 'rgba(159,208,242,.45)' : INK; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); }
    // Streets: the class is the width; the busy ones carry the colour of the hour.
    const wide = [12, 8, 4.4, 2.6];
    for (const pass of [0, 1]) for (const l of city.links) { const P = l.pts.map((p) => [p[0], p[2]]); P.unshift([city.N[l.a].x, city.N[l.a].z]); P.push([city.N[l.b].x, city.N[l.b].z]); const w = wide[l.cls]; if (!pass) line(P, w + 3.4, PAPER); else { const u = hour ? Math.max(...hour.links[l.i].map((r) => r.use + (r.away > 60 ? 0.4 : 0))) : 0; line(P, w, layer === 'flow' && !l.spur ? GRADE(u) : l.cls === 0 ? '#ffffff' : l.cls === 1 ? '#d4e8f7' : 'rgba(170,208,235,.75)'); } }
    for (const l of city.links) if (l.bridge && !l.spur) { const q = l.pts[l.pts.length >> 1], a = l.turn[l.turn.length >> 1]; g.save(); g.translate(X(q[0]), X(q[2])); g.rotate(a); g.strokeStyle = '#ffb038'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-26, s * 9 + s * 5); g.lineTo(-20, s * 9); g.lineTo(20, s * 9); g.lineTo(26, s * 9 + s * 5); g.stroke(); } g.restore(); }
    // The ring and its stops: 500 m is a good walk, 1000 m is the most.
    if (stops.line) line([...stops.line, stops.line[0]], 3.5, '#ff5f52', [14, 7]);
    for (const s of stops) { g.beginPath(); g.arc(X(s.x), X(s.z), 500 * k, 0, 7); g.strokeStyle = 'rgba(255,95,82,.9)'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(X(s.x), X(s.z), 1000 * k, 0, 7); g.setLineDash([8, 8]); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(X(s.x), X(s.z), 8, 0, 7); g.fillStyle = '#ff5f52'; g.fill(); }
    if (hour && layer !== 'zones') for (const s of hour.lights.values()) { g.beginPath(); g.arc(X(s.j.x), X(s.j.z), 6.5, 0, 7); g.fillStyle = {A: '#46c98a', B: '#46c98a', C: '#a8d048', D: '#f0c03c', E: '#f08a2c', F: '#f0402c'}[s.grade]; g.fill(); g.lineWidth = 2; g.strokeStyle = PAPER; g.stroke(); }
    for (const d of districts) { text(d.name.toUpperCase(), X(d.x), X(d.z) - 40, 70, '#ffffff', 'center', 700); text(price ? price(d) : `${Math.round(d.people / 1000)} тыс. жителей · ${Math.round(d.jobs / 1000)} тыс. работ`, X(d.x), X(d.z) + 32, 50, '#bfe0f7'); }
    text('РАСКОЛ', X(-6400), X(1900) + 60, 46, INK); text('ПОРТ', X(60), X(-10) - 44, 40, '#7fe3ec');
    // Scale and north.
    line([[-11000, 11200], [-9000, 11200]], 4, '#e8f4ff'); for (const v of [-11000, -10000, -9000]) line([[v, 11120], [v, 11280]], 3, '#e8f4ff'); text('0', X(-11000), X(10980), 44); text('2 км', X(-9000), X(10980), 44);
    tex.needsUpdate = true;
  }
  // The sheet is painted when somebody looks at it, and its canvas goes when the card has the picture.
  let todo = null; tex.onUpdate = () => { if (c.width > 1) c.width = c.height = 1; };
  const now = () => { if (todo && mesh.visible) { const [h, o] = todo; todo = null; tex.dispose(); paint(h, o); } };
  return {mesh, draw(hour, o) { todo = [hour, o]; now(); }, set(v) { mesh.visible = v > 0.01; now(); mat.opacity = v; mesh.children[0].material.opacity = v; }};
}
