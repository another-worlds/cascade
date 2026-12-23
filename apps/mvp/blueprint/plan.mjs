// The drawing's solids for Blender: node plan.mjs → build/<name>.json
import {mkdirSync, writeFileSync} from 'node:fs';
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
