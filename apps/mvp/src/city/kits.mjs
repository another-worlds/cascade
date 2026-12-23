// The kits of the city's main walk (city stage 1, ADR 0090): each main place
// is a kit of its own, with its own baked light, so one place is changed and
// baked without the others. kit.mjs spreads CITY_FILES into its list, looks.mjs
// CITY_ROOMS into its looks.
import courtParts from '../../models/court_parts.bin';
import courtLight from '../../models/court_light.webp';
import courtHead from '../../models/court_parts.json';
import laneParts from '../../models/lane_parts.bin';
import laneLight from '../../models/lane_light.webp';
import laneHead from '../../models/lane_parts.json';
import wellParts from '../../models/well_parts.bin';
import wellLight from '../../models/well_light.webp';
import wellHead from '../../models/well_parts.json';

export const CITY_FILES = {
  court: [courtParts, courtLight, courtHead],
  lane: [laneParts, laneLight, laneHead],
  well: [wellParts, wellLight, wellHead],
};

/** How the air and the picture look in these places (game/looks.mjs says what the numbers are). */
export const CITY_ROOMS = {
  court: {dust: 0.012, air: [0.17, 0.118, 0.076], lampAir: 0.030, bloom: 0.11, shade: [0.98, 0.985, 1.02], contrast: 1.12, vignette: 0.28, exposure: 1.05},
  // «Проход 1»: two orange pools in brown-grey air, the mouths at both ends are pale in it.
  lane: {dust: 0.009, air: [0.170, 0.108, 0.078], lampAir: 0.028, bloom: 0.12, shade: [1.0, 0.985, 0.99], contrast: 1.12, vignette: 0.32, exposure: 1.05},
  // «Колодец»: the day's grey haze from the hatch, warmer near the works below.
  well: {dust: 0.013, air: [0.105, 0.115, 0.115], lampAir: 0.028, bloom: 0.11, shade: [0.99, 0.99, 1.01], contrast: 1.12, vignette: 0.28, exposure: 1.05},
};
