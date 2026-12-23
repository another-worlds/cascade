// How the air and the picture look in each place (showcase stage 9, ADR 0070):
// what the dust of a room is lit by, how much the lamps glow in it, how thick
// the smog of the city is, and the last touches of the picture. Numbers for the
// eye, chosen by pictures; the world itself is in the core.
//
//   room      the light of a closed room's dust [r, g, b] and its scattering per metre
//   lampAir   how much of a lamp's light the air scatters, per metre
//   sun       how much the marched sun adds (shafts between the blocks)
//   sunlight  how much stronger the sun on things is than the page's softened one (view.mjs)
//   bloom, exposure, vignette, contrast, shade (the tint of the darks)

import {CITY_ROOMS} from '../city/kits.mjs';

const NONE = {level: false, height: 350, density: 0, sky: [0, 0, 0], sun: [0, 0, 0]};
const SPACE = {exposure: 1, bloom: 0.05, vignette: 0.12, contrast: 1, shade: [1, 1, 1], room: [0, 0, 0, 0], lampAir: 0.004, sun: 0};

/** Closed rooms by kit: how dusty, how the lamps glow. */
const ROOMS = {
  hub: {dust: 0.009, lampAir: 0.030, bloom: 0.10, shade: [0.82, 0.97, 1.12], contrast: 1.12, vignette: 0.30, exposure: 1.0},
  home: {dust: 0.008, lampAir: 0.03, bloom: 0.09, shade: [0.92, 0.98, 1.06], contrast: 1.03, vignette: 0.25, exposure: 0.95},
  stop: {dust: 0.009, lampAir: 0.030, bloom: 0.10, shade: [0.82, 0.97, 1.12], contrast: 1.10, vignette: 0.28, exposure: 1.0},
  halt: {dust: 0.008, lampAir: 0.028, bloom: 0.11, shade: [0.86, 0.97, 1.10], contrast: 1.10, vignette: 0.28, exposure: 1.0},
  quarter: {dust: 0.010, lampAir: 0.032, bloom: 0.14, shade: [0.90, 0.94, 1.12], contrast: 1.10, vignette: 0.28, exposure: 1.0},
  tram: {dust: 0.002, lampAir: 0.010, bloom: 0.10, shade: [0.96, 0.98, 1.0], contrast: 1.04, vignette: 0.22, exposure: 1.12},
  mine: {dust: 0.004, lampAir: 0.012, bloom: 0.10, shade: [0.92, 0.98, 1.05], contrast: 1.04, vignette: 0.25},
  dock: {dust: 0.008, lampAir: 0.026, bloom: 0.10, shade: [0.84, 0.97, 1.11], contrast: 1.10, vignette: 0.28, exposure: 1.0},
  belt: {dust: 0.005, lampAir: 0.009, bloom: 0.10, shade: [0.92, 0.98, 1.06], contrast: 1.04, vignette: 0.25},
  bay: {dust: 0.005, lampAir: 0.010, bloom: 0.09, shade: [0.92, 0.98, 1.06], contrast: 1.03, vignette: 0.2},
  post: {dust: 0.005, lampAir: 0.010, bloom: 0.09, shade: [0.94, 0.98, 1.04], contrast: 1.03, vignette: 0.2},
  cabin: {dust: 0.002, lampAir: 0.010, bloom: 0.07, shade: [0.96, 0.99, 1.03], contrast: 1.02, vignette: 0.18},
  ...CITY_ROOMS,
};

/** Inside the station's ring: always night, a violet haze lit warm from the streets below (view.mjs turns the "sun" of it down). */
const RING = {exposure: 1.08, bloom: 0.13, vignette: 0.24, contrast: 1.08, shade: [0.90, 0.95, 1.12], room: [0, 0, 0, 0], lampAir: 0.012, sun: 0,
  smog: {level: false, height: 1e6, density: 1 / 520, sky: [0.046, 0.034, 0.078], sun: [0.16, 0.066, 0.058]}};

export function lookOf({place, room, day, smog}) {
  if (place === 'ring') { smog = 0; day = 0; }
  const k = 0.12 + 0.88 * day;
  // The city: thick warm smog that glows toward the low sun, darker and colder overhead.
  const S = smog > 0 ? {level: true, height: 360, density: smog / 1500, sky: [0.150 * k, 0.118 * k, 0.092 * k], sun: [0.62 * k, 0.36 * k, 0.17 * k]} : NONE;
  const look = place === 'ring' ? {...RING} : {...SPACE, smog: S};
  if (smog > 0) Object.assign(look, {exposure: 1 - 0.1 * smog, bloom: 0.05 + 0.05 * smog, vignette: 0.12 + 0.1 * smog, contrast: 1 + 0.06 * smog, shade: [1 - 0.07 * smog, 1 - 0.02 * smog, 1 + 0.05 * smog], lampAir: 0.004 + 0.02 * smog, sun: smog, sunlight: 1 + 1.1 * smog});
  const r = room && !room.sun && (ROOMS[`${room.kit}/${room.name}`] ?? ROOMS[room.kit]);
  if (r) {
    // air: the colour of the dust, where the light at the eyes would say it wrong (a cold patch in a warm place).
    const {dust, air, ...rest} = r, c = air ?? room.light?.c ?? [0.2, 0.18, 0.15];
    // The dust takes the light of the room round it, held within reason.
    const l = Math.max(0.02, 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]), g = Math.min(0.30, Math.max(0.05, l)) / l * 0.8;
    Object.assign(look, rest, {room: [c[0] * g, c[1] * g, c[2] * g, dust]});
  }
  return look;
}
