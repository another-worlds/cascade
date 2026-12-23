// The city round the hall: the game's own (src/lorville.mjs, the branch of the
// city), drawn by the game's own code. The hall stands where the city has its
// Ангар А1: the gate opens over the south arm of the rift. Nothing of the city
// is copied or changed here; what the plan adds to it is in city/.
import * as THREE from 'three';
import {buildPlace, setDusk} from '../src/places.mjs';
import {lookOf} from '../src/game/looks.mjs';
import data from './town.json';
import {createCityShow} from './city/show.mjs';

export const HALL_AT = data.hall;
/** The city's metres to the hall's and back. */
export const toHall = ([x, y, z]) => [x - HALL_AT[0], y - HALL_AT[1], z - HALL_AT[2]];
export const toCity = ([x, y, z]) => [x + HALL_AT[0], y + HALL_AT[1], z + HALL_AT[2]];
/** What load() has to bring before createTown(). */
export const MODELS = ['city'], KITS = ['stop', 'tram', 'bay'];

export function createTown({world, env, weak = false}) {
  setDusk(0.3);
  const b = buildPlace('city', data.place), root = new THREE.Group();
  root.name = 'town'; root.position.set(...HALL_AT).negate(); root.add(b.group);
  // The plan of the city (city/): uses, streets, lights, trade, all in the city's metres.
  const show = createCityShow({place: data.place, weak}); show.tint(b.group); root.add(show.root); show.count();
  world.add(root);
  const kits = [...b.anchors.kits ?? [], b.anchors.line].filter(Boolean), light = (t) => { for (const k of kits) k.material.envMap = t; };
  light(env);
  const eyeAt = [0, 0, 0];
  return {
    root, show, place: b, light, edge: 37.1,
    smog: lookOf({place: 'city', room: null, day: 1, smog: 1}),
    update(dt, eye, t, still) { eye.forEach((v, i) => { eyeAt[i] = v + HALL_AT[i]; }); b.update(dt, eyeAt); show.update(dt, t, eyeAt, still); },
    at: eyeAt,
  };
}
