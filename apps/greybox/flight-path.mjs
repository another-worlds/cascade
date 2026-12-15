// The flight of «Первый день» between the hangar of the spaceport and station ST-400, in the one
// world of the scene (WORLD-4): real distances, 64-bit positions drawn relative to the camera, no
// loading screen (WORLD-1) and no jump (WORLD-2). The flight is assisted: the pilot chooses where to
// go, the ship flies legs; free flight is a later stage. Decision: docs/decisions/0031-the-flight-to-the-station.md.

// With the quantum drive spooled, m/s. The core checks the eyes of a seated pilot against the same number.
export const V_SHIP = 25000;
// Station ST-400 (already in the sky of the scene): the hub, a sphere of 5 km, 400 km over the city.
export const STATION = {x: 3000, y: 400000, z: 22000, hub: 5000};
// The landing pad on top of the hub; the ship's origin rests on it. Down is towards the planet.
export const DOCK = {x: STATION.x, y: STATION.y + STATION.hub + 1, z: STATION.z};
// The climb passes the station at 12 km from the hub, halfway between two spokes of the ring (they run
// every 60° from the hub at the height of its centre), and ends 1.5 km above the top of the hub.
export const WAY = {x: STATION.x + 12000 * Math.cos(Math.PI / 6), y: DOCK.y + 1500, z: STATION.z - 12000 * Math.sin(Math.PI / 6)};
// Where the ship waits for clearance: 300 m over the pad.
export const APPROACH = {x: DOCK.x, y: DOCK.y + 300, z: DOCK.z};
// The hall of the station is built when the ship comes this close, m (Object Container Streaming).
export const BUILD_AT = 80000;
// The planet under the city, a sphere; the city is a flat patch on its tangent plane (a greybox
// simplification, marked as such in ADR 0031).
export const PLANET_R = 6371000;

const smooth5 = u => u * u * u * (u * (u * 6 - 15) + 10);   // speed and acceleration start and end at zero

// A straight leg from a to b in T seconds; its top speed is 1.875 · |b − a| / T.
export function line(a, b, T) { return {a, b, T}; }
export function along(leg, t, out) {
  const u = smooth5(Math.min(1, Math.max(0, t / leg.T)));
  return out.set(leg.a.x + (leg.b.x - leg.a.x) * u, leg.a.y + (leg.b.y - leg.a.y) * u, leg.a.z + (leg.b.z - leg.a.z) * u);
}
export function topSpeed(leg) {
  return 1.875 * Math.hypot(leg.b.x - leg.a.x, leg.b.y - leg.a.y, leg.b.z - leg.a.z) / leg.T;
}
