// Bodies that only the look draws (rocks, tyres, panels, legs of a mast): the
// boxes of bodies.json, found by tools/check-bodies.mjs --write, become hidden
// solids, so that nobody walks or shoots through them.
//
// [x0, y0, z0, x1, y1, z1, the mesh it was found in] in the place's frame.
import {readFileSync, existsSync} from 'node:fs';

const FILE = new URL('./bodies.json', import.meta.url);
const BOOK = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

export function bodies(P, id) {
  for (const [i, [x0, y0, z0, x1, y1, z1]] of (BOOK[id] ?? []).entries()) P.solid('body', [x0, y0, z0], [x1, y1, z1], {id: `body_${i + 1}`, style: 'none', hidden: true});
}
