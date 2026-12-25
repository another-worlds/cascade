"""The flat 7-120, its corridor and the lift's car, built and lit in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_home.py -- [grey|draft|final]

The first room of the game: 8.6 by 4.2 m, a bed in a niche at the window, a
kitchen, a desk, a suit on its rack, 120 m over the port. As Star Citizen's
habs: everything one needs within three steps, the big city behind the
glass. The plan is home.json, the colliders are made from it too. Writes
home_parts.bin, home_parts.json and home_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side, grid  # noqa: E402
import soft  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'home.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q['box'] for q in PLAN['rooms']}
CAR = [66.2, 0, -69.2, 69.4, 2.6, -66.2]  # as LIFT in gen-places.mjs

# Stage 9: the same dark paint and lamps with shades as the port under it
# (make_hub.py); the flat keeps its wood and warm light, the city's haze is outside.
PAINT = {
    'wall': (.185, .172, .152), 'pale': (.400, .368, .318), 'dark': (.042, .044, .047), 'plate': (.066, .066, .067), 'concrete': (.170, .163, .150), 'teal': (.032, .115, .122),
    'warm': (1, .66, .34), 'cold': (.68, .87, 1),
}
GLOW = {'warm': 14, 'cold': 12, 'amber': 9, 'red': 7, 'window': 1.1, 'cyan': 3}


class Home(Dress):
    """The things of a flat. In a thing's front, d runs into the thing."""

    def fronts(self, w, t0, t1, y0, y1, d, n, mats, grip='top'):
        """Doors and drawers side by side, a shadow gap round each, a brass grip."""
        for i in range(n):
            a, b = t0 + (t1 - t0) * i / n + .004, t0 + (t1 - t0) * (i + 1) / n - .004
            w.box(a, b, y0 + .004, y1 - .004, d, d + .022, mats[i % len(mats)], .004)
            if grip == 'top':
                w.box(a + .05, b - .05, y1 - .035, y1 - .022, d - .016, d + .002, 'brass', .003)
            elif grip == 'low':
                w.box(a + .05, b - .05, y0 + .022, y0 + .035, d - .016, d + .002, 'brass', .003)
            else:
                t = b - .06 if i % 2 == 0 else a + .06
                w.box(t - .008, t + .008, (y0 + y1) / 2 - .16, (y0 + y1) / 2 + .16, d - .022, d - .006, 'brass', .004)

    def t_fridge(self, b, face):
        w = self.front(b, face)
        a, c, y0, y1 = w.t0, w.t1, b[1], b[4]
        w.box(a, c, y0 + .08, y1, .03, w.D, 'dark', .015)
        w.box(a + .02, c - .02, y0, y0 + .08, .08, w.D, 'rubber', 0)
        w.box(a + .01, c - .01, y0 + .1, y0 + .72, .0, .035, 'pale', .012)
        w.box(a + .01, c - .01, y0 + .735, y1 - .02, .0, .035, 'pale', .012)
        for y, h in ((y0 + .56, .12), (y0 + .82, .5)):
            w.box(c - .09, c - .065, y, y + h, -.035, .0, 'steel', .006)
        w.box(a + .12, a + .34, y1 - .42, y1 - .3, -.004, .01, 'black', .004)
        w.box(a + .14, a + .24, y1 - .375, y1 - .345, -.006, .0, 'cyan', 0)
        # Notes and a card held by magnets.
        for t, y, dw, dh, m in ((.16, 1.24, .1, .13, 'white'), (.3, 1.32, .08, .1, 'orange'), (.2, 1.06, .13, .09, 'linen')):
            w.box(a + t, a + t + dw, y0 + y, y0 + y + dh, -.003, .001, m, 0)
            w.tube((a + t + dw / 2, y0 + y + dh - .015, -.008), (a + t + dw / 2, y0 + y + dh - .015, .0), .009, 'dark', n=8)

    def t_kitchen(self, b, face):
        w = self.front(b, face)
        a, c, y0, y1, D, r = w.t0, w.t1, b[1], b[4], w.D, self.r
        w.box(a, c, y0, y0 + .1, .07, D, 'rubber', 0)
        w.box(a, c, y0 + .1, y1 - .06, .045, D, 'dark', 0)
        n = 4
        for i in range(n):
            u, v = a + (c - a) * i / n, a + (c - a) * (i + 1) / n
            if i == 1:  # the oven
                w.box(u + .01, v - .01, y0 + .12, y1 - .08, .02, .05, 'black', .008)
                w.box(u + .06, v - .06, y0 + .2, y0 + .58, .012, .022, 'dark', .006)
                w.box(u + .05, v - .05, y0 + .64, y0 + .655, -.02, .02, 'steel', .005)
                w.box(u + .08, u + .2, y0 + .74, y0 + .77, .014, .022, 'amber', 0)
            elif i == 2:
                self.fronts(w, u, v, y0 + .11, y0 + .47, .022, 1, ['wood'])
                self.fronts(w, u, v, y0 + .47, y1 - .07, .022, 1, ['wood'])
            else:
                self.fronts(w, u, v, y0 + .11, y1 - .07, .022, 1, ['wood'])
        w.box(a, c + .01, y1 - .055, y1, .0, D + .02, 'stone', .008)
        # Hob, sink, tap.
        w.box(a + .9, a + 1.3, y1, y1 + .006, .12, .5, 'black', .003)
        for t, d in ((1.0, .22), (1.2, .22), (1.0, .4), (1.2, .4)):
            w.tube((a + t, y1 + .006, d), (a + t, y1 + .009, d), .07, 'dark', n=20)
        w.tube((a + 1.2, y1 + .009, .4), (a + 1.2, y1 + .14, .4), .085, 'steel', n=20)
        w.tube((a + 1.2, y1 + .14, .4), (a + 1.2, y1 + .152, .4), .088, 'steel', n=20)
        w.tube((a + 1.2, y1 + .152, .4), (a + 1.2, y1 + .175, .4), .015, 'dark', n=10)
        w.tube((a + 1.1, y1 + .11, .33), (a + .98, y1 + .13, .2), .011, 'dark', n=8)
        s0, s1 = a + 1.68, a + 2.16
        w.box(s0, s1, y1 - .001, y1 + .004, .1, .5, 'steel', .002)
        w.box(s0 + .03, s1 - .03, y1 + .003, y1 + .006, .13, .47, 'black', 0)
        w.tube((s0 + .24, y1, .54), (s0 + .24, y1 + .26, .54), .013, 'brass', n=10)
        w.tube((s0 + .24, y1 + .26, .545), (s0 + .24, y1 + .24, .36), .011, 'brass', n=10)
        w.tube((s0 + .24, y1 + .245, .365), (s0 + .24, y1 + .2, .365), .012, 'brass', n=10)
        # Back panel, a rail with hooks, a shelf with jars, the lit cupboards.
        w.box(a - .02, c + .02, y1, y0 + 1.56, D - .01, D + .03, 'pale', 0)
        for i in range(1, 6):
            t = a + (c - a) * i / 6
            w.box(t - .002, t + .002, y1, y0 + 1.56, D - .013, D, 'dark', 0)
        w.box(a, c, y0 + 1.56, y0 + 2.28, D - .33, D + .1, 'dark', 0)
        self.fronts(w, a, c, y0 + 1.57, y0 + 2.27, D - .352, 4, ['wood', 'wood', 'pale', 'wood'], 'low')
        w.box(a + .04, c - .04, y0 + 1.547, y0 + 1.56, D - .12, D - .09, 'warm', 0)
        w.box(a, c, y0 + 1.535, y0 + 1.56, D - .335, D - .31, 'dark', 0)
        w.tube((a + .95, y0 + 1.38, D - .04), (c - .1, y0 + 1.38, D - .04), .007, 'brass', n=8)
        for t, h, m in ((1.02, .2, 'steel'), (1.12, .24, 'steel'), (1.22, .18, 'dark')):
            w.tube((a + t, y0 + 1.37, D - .045), (a + t, y0 + 1.37 - h, D - .045), .006, m, n=6)
            w.tube((a + t, y0 + 1.37 - h, D - .05), (a + t, y0 + 1.37 - h, D - .035), .035, m, n=14)
        for t, m in ((1.62, 'white'), (1.74, 'orange'), (1.86, 'teal')):
            w.tube((a + t, y0 + 1.35, D - .075), (a + t, y0 + 1.26, D - .075), .036, m, n=14)
        for t, h, m, rr in ((2.24, .16, 'white', .04), (2.34, .2, 'brass', .035), (2.44, .13, 'teal', .045)):
            w.tube((a + t, y1, D - .1), (a + t, y1 + h, D - .1), rr, m, n=14)
            w.tube((a + t, y1 + h, D - .1), (a + t, y1 + h + .02, D - .1), rr * .9, 'wood', n=14)
        w.box(a + 1.42, a + 1.6, y1, y1 + .24, D - .06, D - .042, 'wood', .006)
        for t, rr, d in ((2.3, .045, .24), (2.4, .04, .2), (2.35, .042, .31)):
            self.ball(w.p(a + t, y1 + rr + .012, d), rr, 'orange', n=12)
        w.tube((a + 2.35, y1, .25), (a + 2.35, y1 + .02, .25), .12, 'dark', n=20)
        # The coffee machine stands where the plan says.
        self.coffee(w, PLAN['coffee'][0], y1)

    def coffee(self, w, t, y):
        """A machine of the port's own make: a base with a grid, a back with the works, a head with the spout."""
        w.box(t - .15, t + .15, y, y + .05, .1, .52, 'dark', .012)
        w.box(t - .11, t + .11, y + .05, y + .056, .12, .3, 'grate', 0)
        w.box(t - .15, t + .15, y + .05, y + .42, .33, .52, 'steel', .015)
        w.box(t - .15, t + .15, y + .27, y + .42, .1, .4, 'dark', .02)
        w.box(t - .152, t + .152, y + .37, y + .385, .098, .5, 'brass', 0)
        w.tube((t, y + .27, .2), (t, y + .235, .2), .036, 'steel', n=16)
        w.tube((t, y + .238, .19), (t, y + .23, .07), .012, 'dark', n=8)
        w.tube((t - .025, y + .235, .2), (t - .025, y + .2, .2), .009, 'brass', n=8)
        w.tube((t + .025, y + .235, .2), (t + .025, y + .2, .2), .009, 'brass', n=8)
        w.tube((t - .12, y + .33, .1), (t - .12, y + .33, .08), .02, 'brass', n=14)
        w.box(t - .06, t + .02, y + .31, y + .35, .094, .102, 'black', .002)
        w.box(t - .05, t + .01, y + .322, y + .338, .091, .096, 'cyan', 0)
        for i, m in enumerate(('white', 'white', 'orange')):
            w.tube((t - .09 + i * .09, y + .42, .3), (t - .09 + i * .09, y + .5, .3), .036, m, n=14, r2=.04)

    def t_wardrobe(self, b, face):
        w = self.front(b, face)
        a, c, y0, y1, D = w.t0, w.t1, b[1], b[4], w.D
        m = (a + c) / 2
        w.box(a, c, y0, y0 + .08, .05, D + .3, 'rubber', 0)
        for t in (a, m - .012, c - .024):
            w.box(t, t + .024, y0 + .08, y1, .02, D + .3, 'dark', .004)
        w.box(a, c, y1 - .03, y1, .02, D + .3, 'dark', .004)
        w.box(a, c, y0 + .08, y1, D + .28, D + .32, 'wood', 0)
        # One door shut, the other half slid away: clothes on a rail, boots, a bag.
        w.box(a + .006, m + .1, y0 + .09, y1 - .01, .0, .022, 'wood', .005)
        w.box(m + .03, m + .05, y0 + .95, y0 + 1.35, -.022, .0, 'brass', .005)
        w.box(m + .02, c - .03, y1 - .05, y1 - .035, .06, .08, 'warm', 0)
        w.tube((m, y1 - .16, D * .5 + .12), (c, y1 - .16, D * .5 + .12), .012, 'steel', n=8)
        t = m + .15
        for mat, wd, h in (('teal', .06, .98), ('linen', .045, .82), ('cloth', .07, 1.05), ('blanket', .055, .9), ('linen', .045, .8)):
            self.sheet(soft.spin(soft.garment(D * .5 + .24, wd * 1.25, h, int(t * 100) % 97), w.p(t + wd / 2, y1 - .19, D * .5 + .12)), mat)
            w.tube((t + wd / 2, y1 - .2, D * .5 + .12), (t + wd / 2, y1 - .15, D * .5 + .12), .004, 'steel', n=6)
            t += wd + .028
        w.box(m + .06, c - .06, y0 + .48, y0 + .5, .05, D + .26, 'wood', 0)
        for t in (m + .12, m + .26):
            w.box(t, t + .1, y0 + .08, y0 + .12, .06, .34, 'rubber', .012)
            w.box(t + .005, t + .095, y0 + .12, y0 + .3, .18, .34, 'dark', .03)
            w.box(t + .008, t + .092, y0 + .12, y0 + .19, .07, .2, 'dark', .03)
        w.box(m + .42, c - .07, y0 + .08, y0 + .32, .07, .3, 'orange', .05)
        w.box(m + .08, m + .4, y0 + .5, y0 + .62, .08, .32, 'pale', .02)

    def t_table(self, b, face):
        """The desk: a wooden top on a steel frame, drawers, the small things of a day."""
        w = self.front(b, face)
        a, c, y0, y1, D, r = w.t0, w.t1, b[1], b[4], w.D, self.r
        w.box(a, c, y1 - .04, y1, .0, D, 'wood', .006)
        for t in (a + .04, c - .08):
            for d in (.04, D - .08):
                w.box(t, t + .04, y0, y1 - .04, d, d + .04, 'dark', .005)
            w.box(t, t + .04, y0 + .06, y0 + .1, .04, D - .04, 'dark', .005)
        w.box(c - .56, c - .06, y0 + .16, y1 - .05, .06, D - .02, 'dark', .008)
        for i in range(3):
            self.fronts(w, c - .55, c - .07, y0 + .17 + i * .18, y0 + .35 + i * .18, .04, 1, ['pale' if i else 'orange'])
        # A lamp on an arm, a tablet, a mug, tools, a model of the ship.
        t = a + .22
        w.tube((t, y1, D - .16), (t, y1 + .025, D - .16), .075, 'dark', n=20)
        w.tube((t, y1 + .02, D - .16), (t + .05, y1 + .3, D - .12), .009, 'brass', n=8)
        w.tube((t + .05, y1 + .3, D - .12), (t + .22, y1 + .4, D - .26), .009, 'brass', n=8)
        w.tube((t + .22, y1 + .42, D - .26), (t + .235, y1 + .33, D - .265), .03, 'dark', n=16, r2=.075)
        w.tube((t + .2335, y1 + .336, D - .2645), (t + .235, y1 + .328, D - .265), .06, 'warm', n=16)
        w.box(a + .62, a + .9, y1, y1 + .012, .14, .34, 'black', .004)
        w.box(a + .635, a + .885, y1 + .0125, y1 + .013, .155, .325, 'cyan', 0)
        w.tube((a + 1.02, y1, .2), (a + 1.02, y1 + .09, .2), .04, 'orange', n=16)
        w.box(a + .5, a + .58, y1, y1 + .012, .08, .3, 'linen', .003)
        for i, (m, h) in enumerate((('teal', .2), ('dark', .24), ('orange', .19), ('linen', .22), ('wood', .25), ('blanket', .2))):
            w.box(c - .5 + i * .046, c - .462 + i * .046, y1, y1 + h, D - .19, D - .02, m, .004)
        s, y, d = c - .32, y1 + .1, .22
        w.tube((s, y1, d), (s, y1 + .012, d), .06, 'dark', n=16)
        w.tube((s, y1 + .01, d), (s, y - .01, d), .005, 'steel', n=6)
        w.box(s - .13, s + .12, y - .02, y + .035, d - .035, d + .035, 'pale', .016)
        w.box(s - .17, s - .12, y - .012, y + .02, d - .02, d + .02, 'orange', .01)
        w.box(s - .02, s + .09, y - .012, y + .008, d - .12, d + .12, 'steel', .006)
        for q in (-.1, .1):
            w.tube((s + .02, y, d + q), (s + .13, y, d + q), .018, 'dark', n=12)
        # A pinboard's worth on the wall: a shelf with boxes over the screen.
        w.box(a, c, y0 + 2.2, y0 + 2.225, D - .22, D + .02, 'wood', .004)
        w.box(a + .1, c - .1, y0 + 2.185, y0 + 2.2, D - .05, D - .02, 'warm', 0)
        t = a + .06
        for wd, h, m in ((.3, .2, 'pale'), (.22, .26, 'teal'), (.05, .24, 'orange'), (.05, .22, 'linen'), (.06, .25, 'dark'), (.34, .18, 'wood'), (.2, .28, 'dark'), (.26, .15, 'orange'), (.2, .22, 'pale')):
            if t + wd > c - .04:
                break
            w.box(t, t + wd, y0 + 2.225, y0 + 2.225 + h, D - .2, D - .02, m, .01)
            t += wd + .02
        # The screen's housing; the page draws its picture.
        q = PLAN['screen']
        x, sw, sh = q['pos'][0], q['w'] / 2, q['h'] / 2
        w.box(x - sw - .035, x + sw + .035, q['pos'][1] - sh - .035, q['pos'][1] + sh + .035, D - .05, D, 'black', .008)
        w.box(x - .3, x + .3, q['pos'][1] - sh - .06, q['pos'][1] - sh - .035, D - .03, D, 'dark', 0)

    def t_stool(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        x, z = (x0 + x1) / 2, (z0 + z1) / 2
        self.sheet(soft.spin(soft.cushion((.35, .08, .35), .8, seed=4, dent=.2), (x, y1 - .035, z)), 'cloth')
        self.tube((x, y1 - .08, z), (x, y1 - .06, z), .175, 'brass', n=24)
        self.tube((x, y0 + .03, z), (x, y1 - .08, z), .025, 'steel', n=12)
        self.tube((x, y0, z), (x, y0 + .03, z), .17, 'dark', n=24, r2=.15)

    def t_armchair(self, b, face):
        """A low chair by the window: a shell, three cushions, turned a little to the glass."""
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0 + .04, y0 + .1, z0 + .06), (x1 - .04, y0 + .26, z1 - .02), 'wood', .03)
        for x in (x0 + .1, x1 - .14):
            for z in (z0 + .12, z1 - .14):
                self.box((x, y0, z), (x + .04, y0 + .1, z + .04), 'dark', .006)
        xm = (x0 + x1) / 2
        self.sheet(soft.spin(soft.cushion((x1 - x0 - .26, .2, z1 - z0 - .14), .3, dent=.25, seed=1), (xm, y0 + .36, (z0 + z1) / 2 - .07)), 'blanket')
        for x in (x0 + .07, x1 - .07):
            self.sheet(soft.spin(soft.cushion((.15, .4, z1 - z0 - .04), .4, seed=2), (x, y0 + .4, (z0 + z1) / 2)), 'cloth')
        self.sheet(soft.spin(soft.cushion((x1 - x0 - .22, .58, .18), .34, seed=3), (xm, y0 + .62, z1 - .12), rx=.2), 'blanket')
        for P in soft.pillow((.38, .13, .36), 9):
            self.sheet(soft.spin(P, (x0 + .32, y0 + .6, z1 - .3), rx=-1.15, ry=.2, rz=.12), 'linen')

    def t_bed(self, b, face):
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0, y0, z0), (x1, y0 + .06, z1 - .06), 'rubber', 0)
        self.box((x0, y0 + .06, z0), (x1, y0 + .33, z1 - .02), 'dark', .008)
        w = Side(self, b, '+z')
        self.fronts(w, x0 + .02, x1 - .02, y0 + .07, y0 + .32, -.0, 3, ['wood'])
        self.box((x0 + .02, y0 + .325, z0 + .02), (x1 - .02, y0 + .34, z1 - .005), 'amber', 0)
        self.box((x0 + .01, y0 + .34, z0 + .02), (x1 - .02, y0 + .52, z1 - .04), 'linen', .05)
        # Two pillows, thumped; the sheet, and the blanket thrown back as someone just got up.
        zm = (z0 + z1) / 2
        for c, size, turn_, m, n in (((x0 + .33, y0 + .585, zm - .03), (.46, .17, .74), (.05, .06, -.1), 'linen', 3), ((x0 + .24, y0 + .68, zm + .06), (.4, .15, .62), (-.06, -.16, -.42), 'white', 4)):
            for P in soft.pillow(size, n):
                self.sheet(soft.spin(P, c, *turn_), m)
        bed = [[x0, y0, z0, x1, y0 + .515, z1 - .04], [x0 - .3, y0, z0 - .2, x1 + .3, 2, z0], [x1, y0, z0 - .1, x1 + .2, 1.2, z1 + .3], [x0, y0 + .5, z0, x0 + .62, y0 + .66, z1 - .05]]
        self.sheet(soft.drape((x0 + .74, y0 + .55, z1 + .16), (.62, 0, 0), (0, 0, -(z1 - z0) - .15), 10, 22, bed, seed=5, slack=.05, stiff=1, pins=[(22, i) for i in range(0, 11, 5)]), 'linen')
        lump = [x0 + 1.4, y0 + .5, zm - .2, x0 + 1.75, y0 + .6, zm + .12]
        self.sheet(soft.drape((x0 + .98, y0 + .7, z1 + .3), (x1 - x0 - 1.0, 0, 0), (.1, 0, -(z1 - z0) - .28), 26, 30, [[x0, y0, z0, x1, y0 + .55, z1 - .0]] + bed[1:] + [lump], seed=11, slack=.1, stiff=1, pins=[(30, i) for i in range(0, 27, 5)]), 'blanket', dens=60)


def flat(k):
    b, n, H = R['flat'], R['niche'], 2.72
    x0, _, z0, x1, _, z1 = b
    look = k.eyes('flat', step=.8) + [tuple(PLAN['wake'][q]) for q in ('lie', 'sit', 'stand')] + grid(R['door'], .8)
    k.room('flat', 44, eyes=look)
    r = k.r
    # The floor: boards in the living part, a tread plate and a grate by the door.
    k.box((x0 - .6, -.3, n[2] - .5), (x1 + .4, -.1, z1 + .6), 'dark', 0)
    step = 58.96
    for j in range(8):
        w = (z1 - z0) / 8
        a = step - (.0 if j % 2 else .7)
        while a < x1:
            c = min(x1 + .02, a + 1.4)
            if c > step:
                k.box((max(a, step) + .002, -.04, z0 + j * w + .002), (c - .002, 0, z0 + (j + 1) * w - .002), 'wood', .003)
            a += 1.4
    for i in range(2):
        for j in range(4):
            u, v, du, dv = x0 + i * .98, z0 + j * (z1 - z0) / 4, .98, (z1 - z0) / 4
            k.box((u + .003, -.05, v + .003), (u + du - .003, 0, v + dv - .003), 'plate', .006)
    k.box((step - .012, -.05, z0), (step + .012, .003, z1), 'brass', .002)
    k.box((61.1, 0, -73.75), (64.2, .016, -71.75), 'cloth', .006)
    for z in (-73.62, -71.9):
        k.box((61.15, .012, z), (64.15, .0175, z + .05), 'blanket', 0)
    # North: the splash of the kitchen, the bathroom's door, the niche.
    w = Side(k, b, '-z')
    w.box(x0 - .4, n[0], 0, H + .7, .56, .62, 'dark', 0)
    for t, lit in ((57.16, 0), (60.47, 1), (62.66, 0)):
        k.rib(w, t, 0, H, 'dark', lit)
    w.box(57.3, 60.3, 0, H, .1, .2, 'wall', 0)
    for i in range(2):
        w.tube((57.2, 2.42 + i * .13, .02), (60.4, 2.42 + i * .13, .02), .045, ('steel', 'teal')[i], n=12, caps=False)
    m = 61.6
    w.box(60.64, m - .44, .0, H, .1, .3, 'wall', .02)
    w.box(m + .44, 62.5, .0, H, .1, .3, 'wall', .02)
    w.box(m - .44, m + .44, 2.12, H, .1, .3, 'wall', .02)
    for s in (-1, 1):
        w.box(m + s * .44, m + s * .37, 0, 2.12, .02, .4, 'dark', .015)
    w.box(m - .44, m + .44, 2.05, 2.12, .02, .4, 'dark', .015)
    w.box(m - .37, m + .37, 0, 2.05, .22, .26, 'pale', .008)
    w.box(m - .22, m + .22, .35, 1.9, .212, .23, 'window', .004)
    for y in (.72, 1.1, 1.48):
        w.box(m - .22, m + .22, y, y + .02, .2, .23, 'pale', 0)
    w.box(m + .28, m + .3, .95, 1.25, .18, .2, 'brass', .005)
    w.box(m - .3, m + .3, 2.075, 2.09, .01, .03, 'cold', 0)
    w.box(62.34, 62.42, 1.55, 1.57, .02, .1, 'brass', .004)
    k.sheet(soft.spin(soft.hanging(.17, .72, 3), w.p(62.38, 1.565, .045)), 'linen', dens=60)
    k.sheet(soft.spin(soft.hanging(.2, .5, 5, deep=.012), w.p(58.72, .655, -.645)), 'blanket', dens=60)
    # The niche: wooden walls, lockers over the bed, a shelf, a reading light, a line of light.
    c = [n[0], 0, n[2], n[3], H, z0]
    for s in ('-z', '-x'):
        v = Side(k, c, s)
        q = 6 if s == '-z' else 3
        for i in range(q):
            p, e = v.t0 + (v.t1 - v.t0) * i / q, v.t0 + (v.t1 - v.t0) * (i + 1) / q
            v.box(p + .003, e - .003, .3, 2.2, .0, .05, 'wood', .006)
        v.box(v.t0, v.t1, 0, H, .05, .3, 'dark', 0)
    k.box((n[0], 2.16, n[2]), (n[3], 2.2, z0 + .04), 'dark', .01)
    k.box((n[0], 2.2, n[2]), (n[3], H + .3, z0 - .02), 'dark', 0)
    v = Side(k, [n[0], 0, z0, n[3], H, z0], '-z')
    k.fronts(v, n[0] + .02, n[3] - .02, 2.2, 2.66, -.02, 3, ['pale'], 'low')
    k.box((n[0] + .05, 2.147, z0 - .06), (n[3] - .3, 2.16, z0 - .03), 'warm', 0)
    v = Side(k, c, '-z')
    v.box(63.0, 64.9, 1.24, 1.265, -.2, .0, 'wood', .005)
    for t, h, m2, wd in ((63.1, .19, 'orange', .035), (63.14, .22, 'linen', .04), (63.185, .2, 'teal', .03), (63.22, .23, 'dark', .045), (63.27, .18, 'blanket', .03)):
        v.box(t, t + wd, 1.265, 1.265 + h, -.16, -.02, m2, .004)
    v.box(63.55, 63.78, 1.265, 1.45, -.03, -.01, 'black', .005)  # a framed picture
    v.box(63.565, 63.765, 1.28, 1.435, -.032, -.029, 'amber', 0)
    v.tube((64.05, 1.265, -.1), (64.05, 1.35, -.1), .05, 'white', n=16, r2=.06)
    for i in range(16):
        a, h = r.uniform(0, 6.28), r.uniform(.1, .26)
        k.obox(v.p(64.05 + math.cos(a) * .05, 1.35 + h * .42, -.1 + math.sin(a) * .04), (r.uniform(.02, .04), h, .005), 'leaf', rz=-math.cos(a) * .5, rx=math.sin(a) * .5, cut=0)
    v.tube((64.4, 1.265, -.1), (64.4, 1.33, -.1), .035, 'orange', n=16)
    v = Side(k, c, '-x')
    v.box(-75.4, -75.0, .98, 1.12, -.05, .0, 'dark', .015)
    v.box(-75.37, -75.03, .97, .985, -.045, -.015, 'warm', 0)
    v.box(-74.82, -74.7, 1.0, 1.18, -.012, .0, 'black', .004)
    v.box(-74.81, -74.71, 1.08, 1.17, -.014, -.01, 'cyan', 0)
    # South: the door's collar, the panel, the wall over the wardrobe and the desk.
    w = Side(k, b, '+z')
    k.portal('z', -70.06, 57.5, 58.7, 2.2, .5, strip='warm', kerb=False)
    w.box(x0 - .4, 57.4, 0, H + .7, .5, .56, 'dark', 0)
    w.box(58.8, x1, 0, H + .7, .5, .56, 'dark', 0)
    w.box(x0, 59.4, 2.55, H + .3, .1, .3, 'wall', .02)
    w.box(59.04, 59.4, 0, 2.55, .02, .3, 'wall', .02)
    w.box(59.12, 59.36, 1.06, 1.44, -.03, .05, 'dark', .012)
    k.rib(w, 60.9, 0, H, 'dark')
    k.rib(w, 63.2, 0, H, 'dark', True)
    k.rib(w, 65.42, 0, H, 'dark')
    w.box(59.42, 60.74, 2.32, H, .02, .3, 'wall', .02)
    w.box(61.06, 63.04, 0, .8, .06, .2, 'dark', .01)
    for i in range(2):
        w.box(61.07 + i * .99, 62.05 + i * .99, .82, H - .02, .02, .2, 'wall', .02)
    for i in range(2):
        a = 63.38 + i * .95
        w.box(a, a + .93, .24, 1.0, .06, .3, 'dark', .02)
        w.box(a, a + .93, 1.03, H - .03, .08, .3, 'wall', .03)
    w.box(63.36, 65.26, .0, .24, .08, .5, 'dark', .01)
    w.tube((63.36, 1.015, .03), (65.26, 1.015, .03), .016, 'brass', n=8, caps=False)
    w.box(63.75, 64.95, 1.28, 2.14, .055, .085, 'black', .008)  # the picture's frame; the page hangs the picture
    w.box(63.95, 64.75, 2.19, 2.215, .0, .08, 'dark', .005)
    w.box(63.98, 64.72, 2.183, 2.19, .02, .05, 'warm', 0)
    # West: the suit on its rack, a cabinet, hooks by the door.
    w = Side(k, b, '-x')
    w.box(z0 - .3, z1 + .3, 0, H + .7, .56, .62, 'dark', 0)
    k.rib(w, -73.7, 0, H, 'dark')
    k.rib(w, -72.1, 0, H, 'dark')
    k.rib(w, z1 - .16, 0, H, 'dark')
    k.bay(w, 'cabinet', -71.92, -70.64, 0, H)
    suit(k, w, -72.9)
    # The window: a sill with what lives on it, posts, a rolled blind; the page puts in the glass.
    o = PLAN['openings']['window']
    w = Side(k, [x0, 0, n[2], x1, H, z1], '+x')
    w.box(w.t0, w.t1, 0, o[1] - .05, .06, .41, 'wall', 0)
    w.box(w.t0, w.t1, o[1] - .05, o[1], -.1, .41, 'dark', .012)
    w.box(w.t0, w.t1, o[4], H + .7, .0, .41, 'dark', .012)
    for i in range(22):
        t = w.t0 + 1.45 + i * .12
        w.box(t, t + .06, .08, o[1] - .09, -.03, .06, 'pale', .012)
    for t in (o[2] - .04, -74.42, -73.08, -71.74, o[5] - .04):
        w.box(t - .05, t + .1, o[1], o[4], .1, .41, 'dark', .012)
        w.box(t - .02, t + .07, o[1], o[4], .07, .1, 'steel', .004)
    w.box(o[2], o[5], o[1] + .62, o[1] + .66, .16, .34, 'dark', .006)
    w.tube((w.t0 + .05, o[4] - .07, .03), (w.t1 - .05, o[4] - .07, .03), .055, 'linen', n=16)
    w.box(w.t0 + .05, w.t1 - .05, o[4] - .34, o[4] - .07, .076, .08, 'linen', 0)
    w.box(w.t0 + .05, w.t1 - .05, o[4] - .36, o[4] - .335, .065, .09, 'steel', .006)
    for t, s in ((-73.9, 1.0), (-70.72, 1.25)):
        w.tube((t, o[1], .0), (t, o[1] + .13 * s, .0), .055 * s, 'orange' if s == 1 else 'concrete', n=18, r2=.07 * s)
        for i in range(22):
            a, h = r.uniform(0, 6.28), r.uniform(.16, .42) * s
            e = r.uniform(.2, .75)
            k.obox(w.p(t + math.cos(a) * h * .3 * e, o[1] + .13 * s + h * .42, math.sin(a) * h * .3 * e), (r.uniform(.025, .05), h, .006), 'leaf', rx=math.cos(a) * e, rz=-math.sin(a) * e, cut=0)
    w.box(-72.75, -72.4, o[1], o[1] + .03, -.06, .1, 'teal', .006)
    w.box(-72.72, -72.42, o[1] + .03, o[1] + .055, -.05, .08, 'linen', .006)
    w.tube((-71.95, o[1], .0), (-71.95, o[1] + .1, .0), .042, 'white', n=16)
    # Overhead: beams, a duct, trays; two warm lamps and a cold one over the kitchen.
    k.ceiling([x0, 0, z0, x1, H, z1], 'x', 2.87, lamps='warm', power=0, every=9)
    k.box((x0 - .3, H + .55, z0 - .5), (x1 + .3, H + .6, z1 + .5), 'dark', 0)
    for x, z in ((59.4, -72.3), (62.6, -72.6)):
        k.tube((x, H + .3, z), (x, H - .02, z), .02, 'rubber', n=8, caps=False)
        k.tube((x, H - .16, z), (x, H - .02, z), .2, 'brass', n=28, r2=.05)
        k.tube((x, H - .162, z), (x, H - .17, z), .165, 'warm', n=20)
        k.spot((x, H - .18, z), (x, 0, z), 0xffb066, 1.15 * math.pi * 2.5 ** 2, angle=104, soft=.9, air=.5)
    k.spot((58.9, 1.5, -74.2), (58.9, .9, -74.45), 0xffc890, 1.6, angle=130, soft=1, air=0)
    k.spot((64.35, 2.17, -70.4), (64.35, .8, -70.75), 0xffb878, 3.4, angle=110, soft=1, air=.3)
    k.spot((64.2, 2.13, -74.7), (64.2, .5, -75.1), 0xff9c50, 3.2, angle=120, soft=1, air=.3)
    # The sky over the port and its low sun, in the dust of the room.
    k.area((65.35, 1.5, -72.9), (-1, -.25, 0), 4.6, 1.9, (.62, .74, .86), 1.5)
    for z in (-73.75, -72.41, -71.07):
        k.beam((62.7, 0, z - 2.7, 64.3, 2.4, z - 1.65), 0xffb878, .030, slant=(1.31, 1.71), soft=.25, foot=.7)
    for t in PLAN['things'][:8]:
        k.dens = 56
        k.thing(t)


def suit(k, w, t):
    """The work suit on its rack: what tells at the first look who lives here."""
    w.box(t - .66, t + .66, 0, 2.72, .5, .56, 'wall', 0)
    for s in (-1, 1):
        w.box(t + s * .62, t + s * .66, .05, 2.6, .05, .5, 'dark', 0)
        w.box(t + s * .6, t + s * .62, .3, 2.2, .1, .13, 'cold', 0)
    w.box(t - .66, t + .66, 2.36, 2.72, .06, .5, 'dark', .015)
    w.box(t - .66, t + .66, 0, .12, .0, .5, 'dark', .015)
    w.box(t - .5, t + .5, .12, .125, .06, .46, 'hazard', 0)
    y = .125
    w.box(t - .03, t + .03, y, 1.62, .42, .48, 'steel', .008)
    w.box(t - .3, t + .3, 1.42, 1.47, .38, .44, 'steel', .01)
    d = .28
    for s in (-1, 1):
        q = t + s * .11
        w.box(q - .07, q + .07, y, y + .11, d - .18, d + .1, 'dark', .035)
        w.tube((q, y + .1, d), (q, y + .46, d), .072, 'orange', n=16, r2=.08)
        w.tube((q, y + .42, d - .02), (q, y + .52, d - .02), .088, 'dark', n=16)
        w.tube((q, y + .5, d), (q - s * .01, y + .86, d), .085, 'orange', n=16, r2=.1)
        a = t + s * .27
        w.tube((t + s * .2, 1.4, d), (a, 1.12, d), .062, 'orange', n=14)
        w.tube((a, 1.14, d), (a, 1.06, d), .066, 'dark', n=14)
        w.tube((a, 1.1, d), (a - s * .01, .84, d - .04), .055, 'orange', n=14)
        k.ball(w.p(a - s * .01, .79, d - .05), (.05, .07, .05), 'dark', n=12)
        w.tube((t + s * .16, 1.44, d), (t + s * .25, 1.36, d), .085, 'pale', n=16)
    w.box(t - .19, t + .19, .96, 1.44, d - .13, d + .1, 'orange', .06)
    w.box(t - .15, t + .15, 1.08, 1.38, d - .16, d - .1, 'pale', .03)
    w.box(t - .08, t - .0, 1.2, 1.28, d - .17, d - .155, 'cyan', .004)
    w.box(t + .04, t + .11, 1.2, 1.23, d - .17, d - .155, 'amber', .002)
    w.box(t - .2, t + .2, .92, 1.0, d - .13, d + .11, 'dark', .03)
    w.box(t - .15, t + .15, 1.0, 1.46, d + .08, d + .2, 'dark', .04)
    w.tube((t, 1.43, d), (t, 1.5, d), .12, 'steel', n=20)
    k.ball(w.p(t, 1.66, d), (.155, .175, .165), 'pale', n=20)
    k.ball(w.p(t, 1.67, d - .04), (.142, .1, .15), 'black', n=24)
    w.box(t - .1, t + .1, 1.785, 1.81, d - .15, d - .05, 'orange', .008)
    # A shelf over it: gloves, a case.
    w.box(t - .6, t + .6, 1.98, 2.0, .1, .5, 'steel', .004)
    k.case(w.p(0, 0, .46)[0], 2.0, t - .5, w.p(0, 0, .14)[0], 2.24, t + .02)
    w.box(t + .12, t + .26, 2.0, 2.06, .14, .34, 'dark', .025)
    w.box(t + .3, t + .44, 2.0, 2.06, .16, .36, 'dark', .025)


def corridor(k):
    b, _, w = k.lined('corridor', 'x', {
        '-z': ('door', 'pipes', 'door', 'cabinet', 'panel', 'door'), '+z': ('panel', 'door', 'pipes', 'door', 'vent'), '-x': ('door',),
    }, ('warm', 'warm', 'cold', 'warm', 'cold', 'warm'), dens=28, near=('hall', 'lift_pass', 'door'), step=3.9, side=.42, skip=('+x',), power=.8)
    doors = {'-z': [(43.94, '7-116'), (51.69, '7-118')], '+z': [(47.37, '7-117'), (54.53, '7-119')]}
    for s, list_ in doors.items():
        for t, n in list_:
            k.sign(w[s], t, 2.51, .135, .62, .2, n, 'door')
    k.sign(w['-z'], 63.8, 2.51, .135, .62, .2, '7-122', 'door')
    k.portal('z', -69.24, 57.5, 58.7, 2.2, .5, strip='warm', kerb=False)
    k.sign(w['-z'], 58.1, 2.4, -.012, .8, .26, '7-120', 'house')
    k.sign(w['-x'], -67.7, 2.51, .135, .9, .2, 'ЛЕСТНИЦА', 'door', tint='green')
    # Steam from a joint of the pipes, where the way is darkest; the city's light at its far end.
    k.jet((50.6, .35, -68.86), (.25, 1.5, .55), .05, .42, color=(.16, .13, .10), density=.55, speed=.9)
    k.area((65.35, 1.45, -67.7), (-1, -.12, 0), 2.4, 2.2, (.55, .70, .86), 2.6)
    k.beam((61.2, 0, -69, 63.6, 2.5, -66.5), 0xffc48c, .020, slant=(1.31, 1.71), soft=.3, foot=.6)
    k.portal('x', 52.6, -69, -66.4, 2.7, .4, strip='amber')
    k.portal('x', 65.72, -69, -66.4, 2.6, .46, strip='cold')
    b, _, w = k.lined('hall', 'x', {'+z': ('panel', 'vent'), '-x': ('panel',)}, 'warm', dens=28, near=('corridor',), step=2.8, side=0, skip=('+x', '-z'), power=.8, every=2)
    k.sign(w['+z'], 61.35, 1.9, .03, 2.2, .5, 'ЯРУС 7 · 120 М', 'place', 'Лифт · двор 7 внизу')
    # The hall's window by the lift.
    o = PLAN['openings']['hall_window']
    v = Side(k, b, '+x')
    v.box(v.t0, v.t1, 0, o[1], .04, .5, 'wall', .02)
    v.box(v.t0, v.t1, o[1] - .04, o[1], -.06, .5, 'dark', .01)
    v.box(v.t0, v.t1, o[4], 3.1, .04, .5, 'dark', .02)
    for t0, t1 in ((v.t0, o[2]), (o[5], v.t1)):
        v.box(t0, t1, o[1], o[4], .04, .5, 'wall', .01)
    v.box((o[2] + o[5]) / 2 - .03, (o[2] + o[5]) / 2 + .03, o[1], o[4], .2, .4, 'dark', .008)
    v.tube((v.t0 + .1, 1.02, -.07), (v.t1 - .1, 1.02, -.07), .02, 'brass', n=10)
    for t in PLAN['things'][8:10]:
        k.thing(t)
    k.group = next(i for i, q in enumerate(k.rooms) if q['name'] == 'corridor')
    k.thing(PLAN['things'][10])


def car(k):
    """The lift's car: a glass cage of the port's own steel, its works over the roof and under the floor."""
    x0, _, z0, x1, h, z1 = CAR
    out = [(64.9, 1.65, -73.4), (65.2, 1.65, -65.5), (60, -60, -67.7), (74, -60, -72), (60, 40, -67.7), (80, 0, -90), (90, 6, -50), (67.8, -9, -64), (67.8, 9, -72)]
    k.room('car', 30, sun=1, eyes=grid(CAR, .8, (1.65, .9), .3) + k.eyes('lift_pass', step=1) + [(64.5, 1.65, z) for z in (-68.4, -67.7, -67)] + out)
    w, d = x1 - x0, z1 - z0
    k.box((x0, -.06, z0), (x1, -.03, z1), 'dark', 0)
    for i in range(2):
        for j in range(2):
            k.box((x0 + .14 + i * (w - .28) / 2 + .004, -.04, z0 + .14 + j * (d - .28) / 2 + .004), (x0 + .14 + (i + 1) * (w - .28) / 2 - .004, 0, z0 + .14 + (j + 1) * (d - .28) / 2 - .004), 'plate', .006)
    for p, q in (((x0, z0), (x1, z0 + .13)), ((x0, z1 - .13), (x1, z1)), ((x1 - .13, z0 + .13), (x1, z1 - .13))):
        k.box((p[0], -.05, p[1]), (q[0], .12, q[1]), 'dark', .01)
        k.box((p[0], .12, p[1]), (q[0], .135, q[1]), 'brass', .003)
    k.box((x0, -.05, z0 + .13), (x0 + .13, .002, z1 - .13), 'hazard', .004)
    # Underneath: the frame, two cylinders, the lamps that show the car from below.
    for z in (z0 + .2, z1 - .5):
        k.box((x0 + .1, -.34, z), (x1 - .1, -.06, z + .3), 'orange', .03)
    k.box((x0 + 1.2, -.3, z0 + .5), (x0 + 2, -.06, z1 - .5), 'dark', .03)
    k.box((x0 + .5, -.35, z0 + .3), (x1 - .5, -.34, z0 + .4), 'warm', 0)
    k.box((x0 + .5, -.35, z1 - .4), (x1 - .5, -.34, z1 - .3), 'warm', 0)
    # Corners, the middle posts, the rail at hand's height, the kick panels.
    for x, z in ((x0, z0), (x0, z1 - .12), (x1 - .12, z0), (x1 - .12, z1 - .12)):
        k.box((x, 0, z), (x + .12, h, z + .12), 'dark', .02)
        k.box((x + .052, .5, z - .006 if z > z0 + 1 else z + .108), (x + .068, h - .5, z + .012 if z > z0 + 1 else z + .126), 'amber', 0)
    for z in (z0, z1 - .06):
        k.box((x0 + w / 2 - .03, .12, z), (x0 + w / 2 + .03, h - .1, z + .06), 'steel', .008)
    for z in (z0 + d * .24, z1 - d * .24):
        k.box((x1 - .06, .12, z - .025), (x1, h - .1, z + .025), 'steel', .008)
    for z in (z0 + .14, z1 - .14):
        k.tube((x0 + .12, 1.0, z), (x1 - .14, 1.0, z), .022, 'brass', n=12)
    k.tube((x1 - .14, 1.0, z0 + .14), (x1 - .14, 1.0, z1 - .14), .022, 'brass', n=12)
    for s, z in ((1, z0), (-1, z1)):
        k.box((x0 + .12, .135, z + s * .03 - .012), (x1 - .12, .52, z + s * .03 + .012), 'wall', .008)
    k.box((x1 - .042, .135, z0 + .12), (x1 - .018, .52, z1 - .12), 'wall', .008)
    # The panel's post by the north side; the page draws its screen.
    k.box((x0 + .36, .13, z0 + .05), (x0 + .84, 1.62, z0 + .11), 'dark', .012)
    for i, m in enumerate(('amber', 'cyan', 'red')):
        k.tube((x0 + .5 + i * .1, 1.16, z0 + .108), (x0 + .5 + i * .1, 1.16, z0 + .122), .022, m, n=14)
    # Overhead: a frame with a lit ceiling, a hatch, the sheaves and cables on the roof.
    k.box((x0, h - .1, z0), (x1, h + .04, z0 + .16), 'dark', .015)
    k.box((x0, h - .1, z1 - .16), (x1, h + .04, z1), 'dark', .015)
    k.box((x1 - .16, h - .1, z0 + .16), (x1, h + .04, z1 - .16), 'dark', .015)
    k.box((x0, h - .16, z0 + .12), (x0 + .16, h + .04, z1 - .12), 'dark', .015)
    k.box((x0 + .1, h, z0 + .1), (x1 - .1, h + .1, z1 - .1), 'dark', 0)
    for i in range(3):
        a = z0 + .3 + i * (d - .6) / 3
        k.box((x0 + .3, h - .03, a + .04), (x1 - .3, h, a + (d - .6) / 3 - .04), 'pale', .01)
        k.box((x0 + .4, h - .036, a + .32), (x1 - .4, h - .03, a + .44), 'warm', 0)
    k.box((x0 + .2, h + .1, z0 + .3), (x1 - .2, h + .32, z0 + .55), 'orange', .03)
    k.box((x0 + .2, h + .1, z1 - .55), (x1 - .2, h + .32, z1 - .3), 'orange', .03)
    k.box((x0 + 1, h + .1, z0 + .6), (x0 + 2.2, h + .42, z1 - .6), 'dark', .04)
    for z in (z0 + 1.05, z1 - 1.05):
        k.tube((x0 + 1.6, h + .6, z - .05), (x0 + 1.6, h + .6, z + .05), .3, 'steel', n=24)
        k.tube((x0 + 1.6, h + .6, z - .07), (x0 + 1.6, h + .6, z + .07), .08, 'dark', n=16)
    k.spot((x0 + w / 2, h - .06, (z0 + z1) / 2), (x0 + w / 2, 0, (z0 + z1) / 2), 0xffb872, 1.2 * math.pi * 2.5 ** 2, angle=112, soft=.9, air=.35)


def leaves(k):
    """The doors that slide, each a mesh of its own: the page moves them."""
    x0, y0, z0, x1, y1, z1 = PLAN['door']['leaf']
    k.room('door', 40)
    k.box((x0 - .02, .004, z0), (x1 + .02, y1, z1), 'dark', .01)
    for z, s in ((z0, -1), (z1, 1)):
        k.box((x0 + .05, .16, z + s * .012), (x1 - .16, 1.02, z), 'wood', .012)
        k.box((x0 + .05, 1.06, z + s * .012), (x1 - .16, y1 - .1, z), 'wood', .012)
        k.box((x1 - .12, .3, z + s * .014), (x1 - .08, y1 - .3, z), 'warm', 0)
        k.box((x0 + .4, 1.5, z + s * .016), (x1 - .5, 1.8, z + s * .01), 'black', .004)
        k.box((x1 - .26, .95, z + s * .035), (x1 - .235, 1.25, z + s * .012), 'brass', .005)
    # The lift's leaves in their open places: one a side at the floor's shaft, two a side at the car.
    zm = (R['lift_pass'][2] + R['lift_pass'][5]) / 2
    for name, x, lo, w in (('shaft', 65.92, 1.24, 1.3), ('car', CAR[0] + .1, .84, .66), ('car-far', CAR[0] + .04, .84, .66)):
        for s in (-1, 1):
            k.room(f'{name}-leaf{"-n" if s < 0 else "-s"}', 30, sun=0 if name == 'shaft' else 1)
            a, c = sorted((zm + s * lo, zm + s * (lo + w)))
            k.box((x - .02, .01, a), (x + .02, 2.4, c), 'steel', .006)
            for e in (-1, 1):
                k.box((x + e * .02, .1, a + .08), (x + e * .032, .9, c - .08), 'wall', .01)
                k.box((x + e * .02, 1.0, a + .08), (x + e * .032, 2.3, c - .08), 'wall', .01)
                q = a if s > 0 else c
                k.box((x + e * .02, .02, q - .03 if s < 0 else q), (x + e * .036, 2.38, q if s < 0 else q + .03), 'hazard', 0)
    for q in k.rooms:
        if q['name'] == 'door' or 'leaf' in q['name']:
            q['moving'] = True


def main():
    k = Home('home', 5, PLAN['rooms'], paint=PAINT, glow=GLOW, pools=True)
    flat(k)
    corridor(k)
    car(k)
    leaves(k)
    for g, q in enumerate(k.rooms):
        if q['name'] in ('flat', 'corridor', 'hall', 'car'):
            k.group = g
            for p in grid(CAR if q['name'] == 'car' else R[q['name']], 1.8, (1.15,), .6):
                if not any(t['box'][0] - .04 < p[0] < t['box'][3] + .04 and t['box'][2] - .04 < p[2] < t['box'][5] + .04 and t['box'][4] > 1.1 for t in PLAN['things']):
                    k.probe(p)
    if MODE != 'nocull':
        k.cull()
    k.pack(2048, 2048)
    # The tower round the rooms, its face with the two windows and the lift's door.
    blocks = [[10, -120, -96, 66, -1.3, -48], [10, 3.6, -96, 66, 40, -48], [10, -1.3, -96, 40.9, 3.6, -48], [40.9, -1.3, -96, 66, 3.6, -77], [40.9, -1.3, -63.2, 66, 3.6, -48]]
    face, holes = [65.55, -1.3, -77, 66, 3.6, -63.2], sorted(PLAN['openings'].values(), key=lambda q: q[2])
    z = face[2]
    for o in holes:
        blocks += [[face[0], face[1], z, face[3], face[4], o[2]], [face[0], face[1], o[2], face[3], o[1] - .02, o[5]], [face[0], o[4] + .02, o[2], face[3], face[4], o[5]]]
        z = o[5]
    blocks.append([face[0], face[1], z, face[3], face[4], face[5]])
    k.bake(blocks, samples={'grey': 48, 'nocull': 32, 'draft': 256}.get(MODE, 1600), sky=(.18, .150, .120), sun=2.4)
    k.write(HERE)


main()
