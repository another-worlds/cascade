// The places whose look is built of parts (build.mjs): id → dress(B, P).
// Plain JavaScript: the page and the light's baker run the same code.
import {Build} from './build.mjs';
import {hostel} from './hostel.mjs';
import {garrison} from './garrison.mjs';
import {camp} from './camp.mjs';
import {raiders} from './raiders.mjs';
import {garage} from './garage.mjs';
import {relay} from './relay.mjs';

export const LOOKS = {hostel, garrison, camp, raiders, garage, relay};

/** A place built from its data: its parts, lamps, texts, doors. */
export function dressed(id, P) {
  const B = new Build(id);
  LOOKS[id](B, P);
  return B;
}
