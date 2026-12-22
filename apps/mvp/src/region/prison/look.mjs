// How the rooms of «Тишина» and of the stash look: colours, walls, floors and
// lamps by the room (pieces.mjs, `register`), and the pieces only they have.
import {register, PAT} from '../pieces.mjs';

const ROCK = {c: 0x6d675f, r: 0.95, p: PAT.rock};
const dark = {level: 0.012, amb: 1, lamps: [], skip: true};

register({
  themes: {
    prison: {
      shell: 0x8f979d, shell2: 0x596168, trim: 0x252a2f, accent: 0xd9812e, second: 0xe0b43a, wall: 0xaeb6bb, wall2: 0x6d7880, floor: 0x5a6066, ceil: 0x6f777d, screen: 0x0e2a34,
      shells: {under: {skip: true}, old: {skip: true}, up: {skip: true}, hut_under: {skip: true}, stairwell: {skip: true}},
      rooms: {
        old_way_1: dark, old_pit: dark, old_way_2: dark, old_ledge: dark, old_way_3: dark, old_dead_end: dark, old_way_4: dark,
      },
    },
    stash: {shell: 0x8c7a6a, shell2: 0x5b4c41, trim: 0x2b2622, accent: 0xc05a2a, second: 0xe0b43a, wall: 0xb3a797, wall2: 0x7d6a5a, floor: 0x5c544c, ceil: 0x6e645a},
  },
});
void ROCK;
