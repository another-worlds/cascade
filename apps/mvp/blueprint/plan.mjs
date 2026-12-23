// The drawing's solids for Blender: node plan.mjs → build/<name>.json
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {solve, drawing, cost, BY_EYE} from './hangar.mjs';
import {buildHall} from './hall.mjs';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, 'build');
mkdirSync(out, {recursive: true});
// hall: the places the solver found; eye: the same places set as the game's own hangar has them.
const best = solve();
// The page does not search again: it reads what was found.
writeFileSync(join(here, 'plan.json'), JSON.stringify(best) + '\n');
for (const [name, at] of [['hall', best.at], ['eye', BY_EYE]]) {
  const S = buildHall(drawing(at));
  writeFileSync(join(out, `${name}.json`), JSON.stringify(S));
  console.log(`${name}: ${S.ops.length} ops, ${S.inks.length} inks,`, S.count, cost(at).metres, 'm walked', at);
}

// The city round the hall is the game's own (src/lorville.mjs draws it): what the page needs of its place, without the thousands of bodies.
const city = JSON.parse(readFileSync(join(here, '../../../crates/cascade-core/data/mvp-places.json'), 'utf8')).city, A1 = city.hangars[0];
const OUT = new Set(['masses', 'gate', 'rift', 'steam', 'navlights', 'metro', 'traffic', 'line', 'billboards']);
// А1 is the hall itself: its frame and number are the drawing's, not the town's.
const decor = city.decor.filter((d) => OUT.has(d.kind) || d.kind === 'kit' && (d.name === 'stop' || d.name === 'bay' && d.at[0] !== A1.center[0]));
writeFileSync(join(here, 'town.json'), JSON.stringify({
  hall: [A1.center[0], A1.center[1], A1.center[2] - A1.size[1] / 2 + 2],       // where the zero of the drawing stands in the city's metres
  place: {name: city.name, solids: [], floors: [], rooms: [], terminals: [], pads: city.pads.filter((p) => p.open), hangars: city.hangars.slice(1), river: city.river, decor},
}) + '\n');
console.log('town:', decor.length, 'kinds of things');
