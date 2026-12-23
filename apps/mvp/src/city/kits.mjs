// The kits of the city's main walk (city stage 1, ADR 0090): each main place
// is a kit of its own, with its own baked light, so one place is changed and
// baked without the others. kit.mjs spreads CITY_FILES into its list, looks.mjs
// CITY_ROOMS into its looks.
import courtParts from '../../models/court_parts.bin';
import courtLight from '../../models/court_light.webp';
import courtHead from '../../models/court_parts.json';

export const CITY_FILES = {court: [courtParts, courtLight, courtHead]};

/** How the air and the picture look in these places (game/looks.mjs says what the numbers are). */
export const CITY_ROOMS = {
  court: {dust: 0.012, air: [0.17, 0.118, 0.076], lampAir: 0.030, bloom: 0.11, shade: [0.98, 0.985, 1.02], contrast: 1.12, vignette: 0.28, exposure: 1.05},
};
