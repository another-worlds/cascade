// The kits of the city's main walk (city stage 1, ADR 0090): each main place
// is a kit of its own, with its own baked light, so one place is changed and
// baked without the others. kit.mjs spreads CITY_FILES into its list, looks.mjs
// CITY_ROOMS into its looks.
import homeParts from '../../models/home_parts.bin';
import homeLight from '../../models/home_light.webp';
import homeHead from '../../models/home_parts.json';
import houseParts from '../../models/house_parts.bin';
import houseLight from '../../models/house_light.webp';
import houseHead from '../../models/house_parts.json';
import courtParts from '../../models/court_parts.bin';
import courtLight from '../../models/court_light.webp';
import courtHead from '../../models/court_parts.json';
import laneParts from '../../models/lane_parts.bin';
import laneLight from '../../models/lane_light.webp';
import laneHead from '../../models/lane_parts.json';
import wellParts from '../../models/well_parts.bin';
import wellLight from '../../models/well_light.webp';
import wellHead from '../../models/well_parts.json';
import marketParts from '../../models/market_parts.bin';
import marketLight from '../../models/market_light.webp';
import marketHead from '../../models/market_parts.json';
import crossParts from '../../models/cross_parts.bin';
import crossLight from '../../models/cross_light.webp';
import crossHead from '../../models/cross_parts.json';
import terminalParts from '../../models/terminal_parts.bin';
import terminalLight from '../../models/terminal_light.webp';
import terminalHead from '../../models/terminal_parts.json';
import customsParts from '../../models/customs_parts.bin';
import customsLight from '../../models/customs_light.webp';
import customsHead from '../../models/customs_parts.json';
import padParts from '../../models/pad_parts.bin';
import padLight from '../../models/pad_light.webp';
import padHead from '../../models/pad_parts.json';
import perronParts from '../../models/perron_parts.bin';
import perronLight from '../../models/perron_light.webp';
import perronHead from '../../models/perron_parts.json';
import tramParts from '../../models/tram_parts.bin';
import tramLight from '../../models/tram_light.webp';
import tramHead from '../../models/tram_parts.json';

export const CITY_FILES = {
  home: [homeParts, homeLight, homeHead],
  house: [houseParts, houseLight, houseHead],
  court: [courtParts, courtLight, courtHead],
  lane: [laneParts, laneLight, laneHead],
  well: [wellParts, wellLight, wellHead],
  market: [marketParts, marketLight, marketHead],
  cross: [crossParts, crossLight, crossHead],
  terminal: [terminalParts, terminalLight, terminalHead],
  customs: [customsParts, customsLight, customsHead],
  pad: [padParts, padLight, padHead],
  perron: [perronParts, perronLight, perronHead],
  tram: [tramParts, tramLight, tramHead],
};

/** How the air and the picture look in these places (game/looks.mjs says what the numbers are); 'kit/room': one room of a kit has an air of its own. */
export const CITY_ROOMS = {
  // The flat: cold lamps on the leaning wall, the bed's cabin and the city behind the glass are warm.
  'home/flat': {dust: 0.010, air: [0.092, 0.104, 0.118], lampAir: 0.028, bloom: 0.11, shade: [0.98, 0.99, 1.02], contrast: 1.12, vignette: 0.28, exposure: 1.05},
  // Its corridor is the house's.
  home: {dust: 0.016, air: [0.165, 0.126, 0.066], lampAir: 0.030, bloom: 0.12, shade: [1.0, 0.99, 0.96], contrast: 1.12, vignette: 0.30, exposure: 1.05},
  // The house: olive gold from the lamps of the flats' numbers, the day in one window.
  house: {dust: 0.017, air: [0.165, 0.126, 0.066], lampAir: 0.030, bloom: 0.12, shade: [1.0, 0.99, 0.96], contrast: 1.12, vignette: 0.30, exposure: 1.05},
  // The way to the trains: the light of the water.
  'house/to_train': {dust: 0.020, air: [0.062, 0.128, 0.122], lampAir: 0.030, bloom: 0.12, shade: [0.98, 1.0, 1.0], contrast: 1.12, vignette: 0.30, exposure: 1.05},
  // The stop: green daylight through the slats, the lamps at the doors' feet burn orange in it.
  perron: {dust: 0.016, air: [0.040, 0.104, 0.106], lampAir: 0.030, bloom: 0.14, shade: [0.97, 1.0, 1.01], contrast: 1.12, vignette: 0.30, exposure: 1.05},
  // The car, on both lines: thin air, for the city is behind its panes.
  tram: {dust: 0.003, lampAir: 0.012, bloom: 0.12, shade: [0.98, 0.99, 1.0], contrast: 1.10, vignette: 0.26, exposure: 1.12},
  court: {dust: 0.012, air: [0.17, 0.118, 0.076], lampAir: 0.030, bloom: 0.11, shade: [0.98, 0.985, 1.02], contrast: 1.12, vignette: 0.28, exposure: 1.05},
  // «Проход 1»: two orange pools in brown-grey air, the mouths at both ends are pale in it.
  lane: {dust: 0.009, air: [0.170, 0.108, 0.078], lampAir: 0.028, bloom: 0.12, shade: [1.0, 0.985, 0.99], contrast: 1.12, vignette: 0.32, exposure: 1.05},
  // «Проход 2» and the shop: the colours are in the lit signs, the air between them is thin and nearly grey.
  market: {dust: 0.008, air: [0.118, 0.108, 0.086], lampAir: 0.026, bloom: 0.12, shade: [1.0, 0.99, 0.98], contrast: 1.12, vignette: 0.28, exposure: 1.05},
  // The gameplay's shops: thin cold air, or the goods on the walls drown in it.
  'market/rezba': {dust: 0.004, air: [0.088, 0.100, 0.108], lampAir: 0.018, bloom: 0.10, shade: [0.99, 1.0, 1.01], contrast: 1.10, vignette: 0.24, exposure: 1.05},
  'well/kalibr': {dust: 0.005, air: [0.104, 0.094, 0.086], lampAir: 0.018, bloom: 0.10, shade: [1.0, 0.995, 0.99], contrast: 1.12, vignette: 0.26, exposure: 1.05},
  // «Развилка»: green daylight under the fan.
  cross: {dust: 0.012, air: [0.062, 0.112, 0.104], lampAir: 0.028, bloom: 0.12, shade: [0.98, 1.0, 1.0], contrast: 1.12, vignette: 0.28, exposure: 1.05},
  // «Терминал 1»: the engine's fire in the air on one side, cold light at the end.
  terminal: {dust: 0.010, air: [0.135, 0.084, 0.056], lampAir: 0.030, bloom: 0.13, shade: [1.0, 0.985, 0.98], contrast: 1.12, vignette: 0.30, exposure: 1.05},
  // «Досмотр» and the sleeve to the ship: a cold haze.
  customs: {dust: 0.011, air: [0.046, 0.080, 0.090], lampAir: 0.030, bloom: 0.14, shade: [0.98, 1.0, 1.01], contrast: 1.12, vignette: 0.30, exposure: 1.05},
  // «Колодец»: the day's grey haze from the hatch, warmer near the works below.
  well: {dust: 0.013, air: [0.105, 0.115, 0.115], lampAir: 0.028, bloom: 0.11, shade: [0.99, 0.99, 1.01], contrast: 1.12, vignette: 0.28, exposure: 1.05},
};
