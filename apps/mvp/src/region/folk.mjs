// Nobody walks through the people of the places either: whoever stands, sits
// or strolls there (look2.mjs, pieces.mjs) stops the body, as the squads and
// the guards of the prison do for themselves. Who is hidden, because another
// part draws him, stops nobody here.
export function createFolk(R) {
  const {g, view} = R, all = {};
  for (const [id, b] of Object.entries(view.built)) { const l = Object.values(b?.people?.byId ?? {}).filter((p) => p.person); if (l.length) all[id] = l; }
  const out = [];
  R.ground.addColliders((x0, z0, x1, z1, f) => {
    const list = all[f.id], b = g.body.pos;
    if (!list) return null;
    out.length = 0;
    for (const p of list) {
      const {x, z} = p.person, y = p.spot.pos[1];
      if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1) continue;
      // One who is in it already gets out.
      if (g.frame === f && Math.abs(x - b[0]) < 0.52 && Math.abs(z - b[2]) < 0.52 && Math.abs(y - b[1]) < 2) continue;
      const r = p.spot.pose === 'sit' ? 0.2 : 0.22;
      out.push({type: 'box', min: [x - r, y, z - r], max: [x + r, y + (p.spot.pose === 'sit' ? 1.3 : 1.78), z + r], id: 'folk'});
    }
    return out;
  });
  return {all};
}
