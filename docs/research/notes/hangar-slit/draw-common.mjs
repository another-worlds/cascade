// What all sheets of the slit share: the numbers of plan.mjs, the game's hall and port, the way home.
import {readFileSync} from 'node:fs';
import {P, column, count, great, masts} from './plan.mjs';
import {C, Sheet} from './pen.mjs';

const root = new URL('../../../../', import.meta.url), json = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const PORT = json('crates/cascade-core/data/mvp-hangars.json').private, DEEP = json('apps/mvp/models/deep.json');
const H = P.slit.half, O = P.own, leg = (l, {v, a}) => (l = Math.abs(l), l < v * v / a ? 2 * Math.sqrt(l / a) : l / v + v / a);
const DZ = -(H + O.neck) - DEEP.hall[3];                                   // the game's hall moved to its place behind the neck
// The way home, as check.mjs counts it (Щ1).
export const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`, HOME = 115 - 45 + leg(O.y - P.storey.y, P.mast) + leg(P.room.l + 5.5, P.mast.slide) + leg(O.neck - 3, P.mast.slide) + O.locks[0] + O.locks[1];
const sheets = [], sheet = (...a) => { const s = new Sheet(...a); sheets.push(s); return s; };
const TONE = {S: '#9fb3c6', M: '#7894ad', hall: '#d9b56a', own: C.red, gate: C.air, L: '#5d7c98', XL: '#41617e'};

export {C, DEEP, DZ, H, O, P, PORT, TONE, column, count, great, leg, masts, sheet, sheets};
