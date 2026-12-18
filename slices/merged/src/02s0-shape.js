// ================= the ships' shapes as data: cross-sections along the length (the skeleton) =================
// One file for the shape of each ship. The game lofts the skin from it (02s5 for the K-12, 06j for the pirates) and tools/skeleton.html draws the
// same numbers as frames and stringers in four views, so a section can be checked before the hull is dressed.
// Ship frame: metres, nose toward -z, up +y, starboard +x; the floor of the hold is y 1.2.
// A station is a half-section at one z: { z, w, yb, yt, cb, ct, ym, s, open?, lip? }
//   w half width, yb bottom, yt top, cb belly chamfer, ct top chamfer, ym the crease at the deck line, s the strake that
//   stands out there, open: no roof (the lip at x = lip carries the canopy or the roof doors).
// Plain data only: the file also loads on its own in tools/skeleton.html.
const SHAPE = (() => {
  return {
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
    // «Жадный», the pirates' boarding ship after the Drake Cutlass Black (37.5 x 26.5 x 11.5 m, SC Wiki): a long cockpit nose, a
    // boxy body with the hold aft and a ramp under the tail, two booms carrying the engines and the fins, swept wings. Ours,
    // not a copy: no names or markings of theirs. Its own frame: nose toward +z (the pirates' convention in 06j), the body's
    // centre at the origin. The body's cross-section: { z, w half width, yb, yt, cb belly chamfer, ym the side's top, ct roof
    // chamfer, glass: the roof is the cockpit's glass }. The rooms inside (06l BRD_INT, x ±4.0, y -1.9..0.9, z -7.9..7.2 in
    // this frame) fit in the body, the boarding hatch is on its flat side at x 4.05, z -4.4..-3.25.
    cutlass: {
      body: [
        { z: 18.5, w: .45, yb: -.7, yt: .3, cb: .2, ym: -.1, ct: .25, glass: 1 }, { z: 16.4, w: 1.7, yb: -1.5, yt: 1.4, cb: .5, ym: .1, ct: .9, glass: 1 },
        { z: 13.0, w: 3.2, yb: -2.2, yt: 2.5, cb: .5, ym: .6, ct: 1.3, glass: 1 }, { z: 9.0, w: 4.05, yb: -2.5, yt: 3.0, cb: .5, ym: .9, ct: 1.2 },
        { z: -9.0, w: 4.05, yb: -2.5, yt: 3.0, cb: .5, ym: .9, ct: 1.1 }, { z: -12.5, w: 3.4, yb: -1.9, yt: 2.3, cb: .5, ym: .6, ct: .9 }],
      booms: { x: 6.6, st: [{ z: 2.5, w: .5, yb: -.2, yt: .9, cb: .2, ym: .4, ct: .2 }, { z: -1.5, w: 1.3, yb: -1.1, yt: 1.9, cb: .3, ym: .9, ct: .4 },
        { z: -16.5, w: 1.3, yb: -1.1, yt: 1.9, cb: .3, ym: .9, ct: .4 }, { z: -19.0, w: 1.1, yb: -.9, yt: 1.7, cb: .3, ym: .8, ct: .35 }] },
      fin: [[-12.5, 1.8], [-18.6, 1.8], [-19.2, 7.6], [-16.8, 7.6]],                 // [z, y] on each boom's top
      wing: [[4.0, 2.0], [4.0, -8.5], [13.25, -10.2], [13.25, -6.6]], wingY: -.3,   // [x, z] of one wing, its plane's height
      engines: [[6.6, 1.15, 1.0], [6.6, -.25, .8]],                                  // [x, y, r] of each boom's two nozzles at z -19
      emitter: [-1.8, 3.0, -2.5], size: [37.5, 26.5, 11.5] },
    // the two fighters that fly with it: a short body, one engine aft, stub wings; the pirates bolt their own junk on (06j)
    raider: {
      body: [{ z: 8.2, w: .35, yb: -.4, yt: .2, cb: .15, ym: 0, ct: .1, glass: 1 }, { z: 5.0, w: 1.3, yb: -1.0, yt: 1.1, cb: .35, ym: .2, ct: .6, glass: 1 },
        { z: 1.5, w: 1.9, yb: -1.2, yt: 1.4, cb: .4, ym: .3, ct: .7 }, { z: -5.5, w: 1.8, yb: -1.2, yt: 1.3, cb: .4, ym: .3, ct: .6 },
        { z: -8.0, w: 1.3, yb: -.9, yt: .9, cb: .3, ym: .2, ct: .4 }],
      wing: [[1.8, 1.0], [1.8, -5.0], [7.2, -6.2], [7.2, -3.6]], wingY: -.2, size: [16.2, 14.4, 2.6] },
  };
})();
if (typeof window !== 'undefined') window.SHAPE = SHAPE;
