// Check the insides of the settlement on the manager bench, in Node, without a browser or a GPU: the flats of
// the house of the three posts, the training centre, the market row and the shuttle works. The page is played
// by the body, as in `manager-check.mjs`, which runs this file at its end; alone it takes a minute or two.
// Usage (from apps/greybox, after npm ci): node manager-check-inside.mjs [homes] [town] [shuttle]
// With no name every section runs. Each check names what it proves; the exit code is not 0 if one fails.
import { harness } from './check-kit.mjs';

const h = await harness();
const {check, REAL} = h;
const only = process.argv.slice(2);
const want = name => !only.length || only.includes(name);

// ---------- the flats: life in the house of the three posts ----------
if (want('homes')) {
  const A = h.open('?speed=1&post=worker&place=home');
  check(A.H.FLATS.worker.pieces.length >= 6 && h.at(127.6, 230.4, 1), 'homes: the bench starts in the lobby of block 4 and the three flats are furnished', `${A.H.FLATS.worker.pieces.length} pieces in the worker's flat`);
}



// ---------- the training centre and the market row, inside ----------
if (want('town')) {
  const A = h.open('?speed=1&post=mayor');
  check(/УЧЕБНЫЙ ЦЕНТР/.test(h.texts(A.T.panels.school)) && /ТОРГОВЫЙ РЯД/.test(h.texts(A.T.panels.market)), 'town: the training centre and the market row have their boards', h.texts(A.T.panels.school).slice(0, 80));
}



// ---------- the shuttle works, inside ----------
if (want('shuttle')) {
  const A = h.open('?speed=1&post=mayor');
  check(/ЦЕХ ЧЕЛНОКОВ/.test(h.texts(A.T.panels.works)) && A.T.hulls.length >= 1, 'shuttle: the works has its board and a hull in work', h.texts(A.T.panels.works).slice(0, 80));
}



console.log(`\ninside: ${h.stats.frames} frames, ${h.stats.draws} draws in the last`);
process.exit(h.failed ? 1 : 0);
