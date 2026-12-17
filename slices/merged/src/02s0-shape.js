// ================= the ships' shapes as data: cross-sections along the length (the skeleton) =================
// One file for the shape of each ship. The game lofts the skin from it (02s4-skin.js) and tools/skeleton.html draws the
// same numbers as frames and stringers in four views, so a section can be checked before the hull is dressed.
// Ship frame: metres, nose toward -z, up +y, starboard +x; the floor of the hold is y 1.2.
// A station is a half-section at one z: { z, w, yb, yt, cb, ct, ym, s, open?, lip? }
//   w half width, yb bottom, yt top, cb belly chamfer, ct top chamfer, ym the crease at the deck line, s the strake that
//   stands out there, open: no roof (the lip at x = lip carries the canopy or the roof doors).
// Plain data only: the file also loads on its own in tools/skeleton.html.
const SHAPE = (() => {
  const body = (z, o = {}) => Object.assign({ z, w: 4.1, yb: .45, yt: 8.3, cb: .5, ct: .7, ym: 4.35, s: .32 }, o);
  const chin = (z, w, yb, yt, lip) => ({ z, w, yb, yt, cb: Math.min(.6, w * .3), ct: .35, ym: Math.min(yt - .5, yb + (yt - yb) * .6), s: .12, open: true, lip });
  const hold = (z, o = {}) => Object.assign({ z, w: 4.65, yb: .45, yt: 6.62, cb: .55, ct: .3, ym: 4.35, s: .3, open: true, lip: 4.3 }, o);
  const spine = (z, w, h) => ({ z, w, yb: 8.25, yt: 8.25 + h, cb: .01, ct: Math.min(.5, w * .4), ym: 8.27, s: 0 });
  return {
    k12: {
      // the bridge's chin under the canopy: the lip follows the canopy's sill (x 1.67 at its front, 2.7 at its back)
      chin: [chin(-38.6, 1.75, 2.55, 3.5, 1.55), chin(-37.2, 2.35, 1.55, 4.0, 1.67), chin(-35.6, 3.1, .95, 4.5, 2.0), chin(-33.2, 3.4, .65, 5.0, 2.35), chin(-31.4, 3.55, .5, 5.4, 2.7)],
      // both decks; on the port side the body breaks round the airlock's hatch (z -7.0..-5.35)
      body: [body(-31.0, { w: 3.95, yt: 8.0, ym: 4.6 }), body(-29.0), body(-7.0), body(-5.35), body(-2.3)],
      gap: [-7.0, -5.35],
      // the hold, open on top for the roof doors
      hold: [hold(-2.3), hold(12.45, { w: 4.6 })],
      spine: [spine(-28.5, .4, .35), spine(-22, 1.5, .9), spine(-8, 2.2, 1.2), spine(-2.6, 2.0, 1.0)],
      turrets: [-21, -10],
      // the engine pods: centre x (each side), y, and rings [z, radius] from the intake to the exhaust
      pods: { x: 10.4, y: 4.4, sides: 8, rings: [[-1.2, 1.5], [0, 2.35], [3, 2.75], [11, 2.75], [15.5, 2.5], [17.6, 2.05]] },
    },
    // K-12 v2, 90 x 60 x 20 m (Alex, 18.12), read off his two references with one scale each: the side cut-away (1565 px from
    // the nose to the tail = 90 m, 0.0575 m/px, the hull's bottom line at y 549) and the deck plan (1950 px = 90 m, 0.0462 m/px,
    // the centre line at x 588). Rows: [z from the nose, top, bottom, half width] in metres above the hull's bottom; the
    // ship frame puts the nose at z -50 and lifts the bottom 1 m off the ground (the gear). The section's chamfers, crease and
    // strake follow its height (secV2). Checked by drawing the rows back over both pictures (shots/k12v2-*-overlay.png).
    k12v2: (() => {
      const ROWS = [[0, 7.6, 7.0, .5], [2.3, 10.0, 6.2, 3.0], [6.0, 10.7, 5.1, 3.5], [9.5, 11.2, 4.3, 3.4], [11.8, 11.4, 2.7, 3.3], [15.2, 11.5, 1.7, 3.4],
        [18.7, 11.3, .9, 4.0], [22.1, 11.2, .25, 4.9], [25.5, 11.8, 0, 5.4], [28.5, 13.9, 0, 5.9], [34.2, 13.6, 0, 6.9], [39.7, 13.7, .4, 8.5],
        [42, 14.0, .6, 11.5], [50, 14.3, .6, 12.5], [57.5, 14.7, .6, 12.0], [64, 15.0, .6, 11.8], [66.5, 15.1, .6, 7.0], [71, 15.2, .8, 6.8],
        [72.7, 12.9, 1.2, 6.6], [78, 12.4, 2.0, 6.3], [84, 11.0, 1.8, 6.5], [89, 8.4, 5.2, 4.0]];
      // (the hold ends at z 34 = 84 m from the nose, where the ramp drops out of the open tail: 02s5 cuts the body there)
      const Z0 = -50, Y0 = 1.0;
      const secV2 = ([z, t, b, w]) => { const h = t - b; return { z: z + Z0, w, yb: b + Y0, yt: t + Y0, cb: Math.min(w * .5, h * .14), ct: Math.min(w * .45, h * .16), ym: b + Y0 + h * .42, s: Math.min(.5, w * .04) }; };
      // the side nacelles of the plan: 37..88 m from the nose, x 14.3..30 m, about 9 m tall around y 7 (the cut-away's aft engine)
      // (round in section, as the cut-away's aft engine and the reference views show: a thick cylinder with a round intake
      // forward and a big round exhaust aft; the plan's 60 m span is the nacelle plus a thin blade outboard of it)
      const nac = (z, r) => ({ z: z + Z0, x: 19, w: r, yb: 7.4 - r + Y0, yt: 7.4 + r + Y0 });
      return { rows: ROWS, body: ROWS.map(secV2), nacelle: [nac(37, 2.4), nac(39.5, 3.9), nac(44, 4.5), nac(80, 4.5), nac(85.5, 4.2), nac(88.5, 3.7)],
        blade: { x0: 23.3, x1: 30, z0: 46 + Z0, z1: 82 + Z0, sweep: 7, t: .6, y: 7.4 + Y0 },
        turrets: [34 + Z0, 61 + Z0], decks: { low: 1.7 + Y0, lowTop: 6.8 + Y0, up: 7.1 + Y0, upTop: 12.3 + Y0 }, size: [90, 60, 20] };
    })(),
  };
})();
if (typeof window !== 'undefined') window.SHAPE = SHAPE;
