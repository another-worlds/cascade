// The sheets of the slit from the numbers of plan.mjs: node draw.mjs OUT_DIR
import {mkdirSync, writeFileSync} from 'node:fs';
import {sheets} from './draw-common.mjs';
import whole from './draw-whole.mjs';
import parts from './draw-parts.mjs';
import mech from './draw-mech.mjs';
import ports from './draw-ports.mjs';
import decks from './draw-decks.mjs';

const OUT = process.argv[2] ?? '.', NAMES = ['whole', 'across', 'flows', 'wall', 'lifts', 'neck', 'hall', 'sizes', 'great-lift', 'mast', 'freighter', 'krechet', 'marks', 'gates', 'deck', 'edge', 'arms', 'platform'];
whole(); parts(); mech(); ports(); decks(); mkdirSync(OUT, {recursive: true});
sheets.forEach((s, i) => writeFileSync(`${OUT}/${s.n}-${NAMES[i]}.svg`, s.svg())); console.log('sheets', sheets.length);
