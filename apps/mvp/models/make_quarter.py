"""The quarter «Полночь» in the station's ring, built and lit in Blender (stage 11).

    blender --background --factory-startup --python apps/mvp/models/make_quarter.py -- [grey|draft|final]

Alex, 22.12: inside the station's rings «закольцованный киберпанк-город… я бы
сделал там ночь». A deck on four legs over the roofs of the night city: two
platforms, between them a block of houses with a lane one can span with both
arms, a noodle bar, a bar, a small square, two lookouts where the city climbs
overhead. The plan is quarter.json (its colliders: tools/gen-places.mjs).
Always night: each room is lit by its own lamps and signs. Metres; y 0 the
quarter's floor, x across the ring, the trains run along z.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import POOL, SPILL, Dress, Side, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'quarter.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in PLAN['rooms']}
PAINT = {
    'wall': (.120, .112, .118), 'pale': (.285, .265, .250), 'dark': (.030, .031, .037), 'plate': (.042, .042, .047), 'concrete': (.130, .124, .126), 'teal': (.026, .092, .106),
    'cloth': (.34, .045, .07), 'blanket': (.46, .085, .028), 'warm': (1, .62, .30), 'cold': (.62, .82, 1), 'pink': (1, .08, .42), 'cyan': (.12, .80, 1), 'wood': (.20, .098, .045),
}
GLOW = {'warm': 14, 'cold': 11, 'amber': 11, 'red': 8, 'cyan': 9, 'pink': 10, 'green': 8, 'blue': 10, 'window': 1.0, 'furnace': 14}
NEON = {'npink': 0xff3d8f, 'ncyan': 0x46dcff, 'namber': 0xffa03c, 'ngreen': 0x5cffa0, 'nblue': 0x6a8cff}
SPILL.update(NEON)
LAMP, ROSE, COLD = 0xffa45a, 0xff5a9a, 0x9fd0ff
DOORS, DW, DH = PLAN['doors'], PLAN['door_w'], PLAN['door_h']
# Where the quarter is seen from: the trains on both sides, high and far along the ring.
FAR = [(s * (27.7 + d), y, z) for s in (-1, 1) for d, y in ((0, 1.7), (14, 12)) for z in range(-150, 151, 15)]


class Quarter(Dress):
    # ---- things of its own

    def t_stool(self, b, face):
        x, z = (b[0] + b[3]) / 2, (b[2] + b[5]) / 2
        self.tube((x, 0, z), (x, .03, z), .18, 'dark', n=16)
        self.tube((x, 0, z), (x, .64, z), .03, 'steel', n=10, caps=False)
        self.tube((x, .64, z), (x, .72, z), .185, 'cloth', n=18)
        self.tube((x, .26, z), (x, .28, z), .14, 'brass', n=16)

    def t_tree(self, b, face):
        """A round bed with a small red tree, a bench of light round it: what one meets at."""
        r = self.r
        self.tube((0, 0, 0), (0, .42, 0), 1.28, 'concrete', n=32)
        self.tube((0, .42, 0), (0, .5, 0), 1.3, 'wood', n=32)
        self.tube((0, .06, 0), (0, .1, 0), 1.31, 'warm', n=32)
        self.tube((0, .5, 0), (0, .54, 0), .8, 'dark', n=28)
        p, q = (0, .5, 0), (.12, 1.5, -.06)
        self.tube(p, q, .10, 'wood', n=10, r2=.075)
        # A maple: branches that fork twice, small leaves in flat layers round their ends.
        for i in range(8):
            a = math.tau * i / 8 + r.uniform(-.25, .25)
            u, v = r.uniform(.45, .8), r.uniform(.45, 1.15)
            e = (q[0] + math.cos(a) * u, q[1] + v, q[2] + math.sin(a) * u)
            self.tube(q, e, .042, 'wood', n=6, r2=.022)
            for j in range(3):
                g = a + (j - 1) * .75 + r.uniform(-.2, .2)
                l = r.uniform(.35, .7)
                t = (e[0] + math.cos(g) * l, e[1] + r.uniform(.1, .5), e[2] + math.sin(g) * l)
                self.tube(e, t, .02, 'wood', n=5, r2=.007, caps=False)
                for _ in range(20):
                    h, d = r.uniform(0, math.tau), .42 * math.sqrt(r.random())
                    m = r.random()
                    self.obox((t[0] + math.cos(h) * d, t[1] + r.uniform(-.13, .13), t[2] + math.sin(h) * d), (r.uniform(.07, .13), .006, r.uniform(.06, .11)), 'blanket' if m < .62 else 'orange' if m < .8 else 'cloth', rx=r.uniform(-.7, .7), ry=r.uniform(0, 3.1), rz=r.uniform(-.7, .7), cut=0)
        for s in (-1, 1):
            self.spot((s * .9, .6, .5), (0, 2.5, 0), LAMP if s > 0 else ROSE, 20, angle=84)

    def t_range(self, b, face):
        """The kitchen of the noodle bar: hobs with steam, a hood, shelves of bowls."""
        w = self.front(b, face)
        a, c, D, r = w.t0, w.t1, w.D, self.r
        w.box(a, c, .1, .92, .06, D, 'steel', .02)
        w.box(a, c, .92, .96, .02, D, 'steel', .01)
        w.box(a, c, .96, 2.9, D - .06, D, 'pale', 0)
        n = max(3, round((c - a) / .95))
        for i in range(n):
            t = a + (c - a) * (i + .5) / n
            w.box(t - .4, t + .4, .2, .82, .04, .08, 'dark', .015)
            w.box(t - .3, t + .3, .74, .77, .01, .04, 'brass', .005)
            if i % 3 != 2:
                w.tube((t, .96, .45), (t, .99, .45), .26, 'furnace', n=18)
                w.tube((t, .99, .45), (t, r.uniform(1.2, 1.36), .45), r.uniform(.2, .27), r.choice(['steel', 'steel', 'brass', 'dark']), n=18)
                if i % 3 == 0:
                    p = w.p(t, 1.34, .45)
                    self.jet(p, (0, 1.5, 0), .16, .42, (.42, .32, .26), 1.3, speed=.7)
            for y in (1.72, 2.06):
                w.box(t - (c - a) / n / 2, t + (c - a) / n / 2, y - .03, y, D - .36, D - .06, 'steel', 0)
                for j in range(4):
                    q = t - .34 + j * .22
                    w.tube((q, y, D - .2), (q, y + r.uniform(.06, .2), D - .2), .07, r.choice(['white', 'teal', 'orange', 'white']), n=12, r2=.09)
        w.box(a, c, 2.4, 2.9, .0, D, 'dark', .04)
        w.box(a, c, 2.36, 2.41, -.02, .06, 'orange', .01)
        w.box(a + .2, c - .2, 2.385, 2.4, .3, .4, 'warm', 0)
        for i in range(4):
            t = a + (c - a) * (i + .5) / 4
            self.spot(w.p(t, 2.36, .3), w.p(t, .9, .2), LAMP, 22, angle=100)

    def t_counter(self, b, face):
        """The food counter and the bar are laid by hand (noodle, bar); the shop's is as full as any."""
        self.tidy = b[0] < 6
        super().t_counter(b, face)

    def t_bottles(self, b, face):
        """Shelves of bottles with light behind them."""
        w = self.front(b, face)
        a, c, D, r = w.t0, w.t1, w.D, self.r
        w.box(a, c, 0, .95, .04, D, 'wood', .02)
        w.box(a, c, .95, .99, .0, D, 'dark', .01)
        w.box(a, c, .99, b[4], D - .05, D, 'dark', 0)
        n = max(2, round((c - a) / 1.5))
        for i in range(n):
            t0, t1 = a + (c - a) * i / n + .05, a + (c - a) * (i + 1) / n - .05
            w.box(t0 - .08, t0 + .02, .99, b[4], .04, D, 'wood', .01)
            w.box(t0 + .06, t1 - .06, 1.1, b[4] - .2, D - .07, D - .05, 'amber' if i % 2 else 'pink', 0)
            for y in (1.36, 1.78, 2.2):
                w.box(t0, t1, y - .03, y, .1, D - .06, 'steel', 0)
                t = t0 + .1
                while t < t1 - .08:
                    rr, h = r.uniform(.03, .05), r.uniform(.2, .32)
                    m = r.choice(['teal', 'orange', 'white', 'brass', 'black', 'cloth'])
                    w.tube((t, y, .22), (t, y + h * .7, .22), rr, m, n=10)
                    w.tube((t, y + h * .7, .22), (t, y + h, .22), rr * .4, m, n=8)
                    t += 2 * rr + r.uniform(.02, .09)
        w.box(a, c, b[4] - .12, b[4], .0, D, 'dark', .02)

    def t_arcade(self, b, face):
        """A row of game cabinets, their pictures lit."""
        w = self.front(b, face)
        a, c, r = w.t0, w.t1, self.r
        n = max(1, round((c - a) / .82))
        tones = ['pink', 'cyan', 'amber', 'blue', 'green']
        for i in range(n):
            t0, t1, m = a + (c - a) * i / n + .03, a + (c - a) * (i + 1) / n - .03, r.choice(['dark', 'teal', 'dark', 'cloth'])
            g = tones[(i * 3 + int(b[2])) % 5]
            w.box(t0, t1, 0, .92, .12, w.D, m, .02)
            w.box(t0, t1, .92, 1.0, -.02, w.D, 'dark', .02)
            w.box(t0, t1, 1.0, 2.0, .4, w.D, m, .02)
            for q in (t0, t1 - .04):
                w.box(q, q + .04, .9, 2.0, .06, .5, m, .01)
                w.box(q + .012, q + .028, .3, 1.96, .045, .062, g, 0)
            w.box(t0 + .08, t1 - .08, 1.1, 1.62, .37, .4, g, 0)
            w.box(t0 + .06, t1 - .06, 1.06, 1.1, .3, .4, 'black', 0)
            w.box(t0 + .05, t1 - .05, 1.72, 1.95, .1, .42, 'dark', .02)
            w.box(t0 + .08, t1 - .08, 1.76, 1.91, .085, .1, tones[(i + 2) % 5], 0)
            m0 = (t0 + t1) / 2
            w.tube((m0 - .16, 1.0, .12), (m0 - .16, 1.1, .12), .014, 'steel', n=6)
            w.tube((m0 - .16, 1.1, .12), (m0 - .16, 1.14, .12), .03, 'red', n=10)
            for j in range(3):
                w.tube((m0 + .04 + j * .09, 1.0, .12), (m0 + .04 + j * .09, 1.02, .12), .026, r.choice(['amber', 'cyan', 'pink']), n=10)
            self.area(w.p(m0, 1.4, .1), w.inward(), .6, .5, POOL[g], 3.2)

    # ---- the houses over the lane

    def neon(self, w, t, y, text, tone, h=2.6, wide=.62, out=.95):
        """A tall sign on an arm, edge on to who walks in the lane: letters one under another on both of its faces."""
        m = {'npink': 'pink', 'ncyan': 'cyan', 'namber': 'amber', 'ngreen': 'green', 'nblue': 'blue'}[tone]
        w.box(t - .07, t + .07, y - h / 2, y + h / 2, -out, -out + wide, 'dark', .02)
        for q in (y - h / 2 + .3, y + h / 2 - .3):
            w.box(t - .025, t + .025, q - .025, q + .025, -out + wide, .1, 'steel', 0)
        for d in (-out - .015, -out + wide - .005):
            w.box(t - .078, t + .078, y - h / 2 + .04, y + h / 2 - .04, d, d + .02, m, 0)
        c, f = w.p(t, y, -out + wide / 2), (0, 0, 1) if 'x' in w.s else (1, 0, 0)
        for s in (-1, 1):
            F = [s * v for v in f]
            self.signs.append({'pos': [round(c[i] + F[i] * .075, 3) for i in range(3)], 'facing': F, 'w': wide - .06, 'h': h - .12, 'text': text, 'style': tone, 'tall': True})
            self.area([c[i] + F[i] * .2 for i in range(3)], (F[0], -.35, F[2]), wide, h, NEON[tone], 13 * h / 2.6)

    def hang(self, w, t, y, width, height, text, style, sub=None, tint=None, out=.86):
        """A sign on arms before the storeys that lean out: nothing of them covers it."""
        w.box(t - width / 2 - .05, t + width / 2 + .05, y - height / 2 - .05, y + height / 2 + .05, -out + .02, -out + .14, 'dark', .02)
        for q in (t - width * .36, t + width * .36):
            w.box(q - .03, q + .03, y - .03, y + .03, -out + .14, .1, 'steel', 0)
        self.sign(w, t, y, -out, width, height, text, style, sub, tint)

    def awning(self, w, t0, t1, y, mat, out=.85):
        """A cloth roof over a shop's front, its bulbs under the edge."""
        n = max(2, round((t1 - t0) / .7))
        for i in range(n):
            a, c = t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n
            P = [[w.p(a + (c - a) * u, y + .5 * (1 - v) + .02 * math.sin(math.pi * u), .05 - out * v) for u in (0, .5, 1)] for v in (0, .5, 1)]
            self.sheet(P, mat if i % 2 else 'white')
        w.box(t0, t1, y - .02, y + .02, -out - .02, -out + .02, 'dark', 0)
        for i in range(n * 2):
            t = t0 + (t1 - t0) * (i + .5) / n / 2
            self.ball(w.p(t, y - .07, -out), .035, 'warm', 8)

    def upper(self, w, t0, t1, y0, top):
        """The storeys over the shops: windows, balconies, cooling boxes, pipes; they lean out over the lane."""
        r = self.r
        n = max(1, round((t1 - t0) / 3.9))
        w.box(t0, t1, y0, top, .5, .62, 'wall', 0)
        for i in range(n):
            a, c = t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n
            for t, rr in ((a + .12, .07), (a + .3, .045)):
                w.tube((t, y0 - .4, -.02), (t, top + .4, -.02), rr, r.choice(['steel', 'brass', 'teal', 'dark']), n=8, caps=False)
            a += .42
            y = y0 + .1
            while y < top - 1.6:
                h, q = min(2.9, top - y - .1), r.random()
                mat = r.choice(['wall', 'pale', 'concrete', 'wall', 'teal'])
                if q < .34:
                    self.home_window(w, a, c, y, h, mat)
                elif q < .62:
                    self.balcony(w, a, c, y, h, mat)
                elif q < .84:
                    self.coolers(w, a, c, y, h, mat)
                else:
                    # A room that hangs out over the lane.
                    w.box(a + .1, c - .1, y, y + h - .1, -.62, .5, mat, .05)
                    w.box(a + .4, c - .4, y + .7, y + h - .6, -.64, -.60, 'window', 0)
                    for t in (a + .34, (a + c) / 2 - .03, c - .4):
                        w.box(t, t + .06, y + .6, y + h - .5, -.68, -.6, 'dark', .01)
                    w.box(a + .1, c - .1, y - .05, y, -.6, .4, 'dark', .01)
                    w.box(a + .3, c - .3, y - .065, y - .05, -.45, -.38, 'cyan' if r.random() < .5 else 'warm', 0)
                y += h + .1
        w.box(t0, t1, top - .15, top + .35, -.12, .62, 'dark', .04)

    def home_window(self, w, a, c, y, h, mat):
        """The windows of a home, a sill with a box of plants."""
        r = self.r
        k = r.choice((1, 2))
        for j in range(k):
            u, v = a + (c - a) * j / k + .12, a + (c - a) * (j + 1) / k - .12
            w.box(u - .1, v + .1, y + .1, y + h - .05, .12, .5, mat, .03)
            w.box(u + .12, v - .12, y + .8, y + h - .5, .09, .13, 'window', 0)
            for e in (u + .06, v - .12):
                w.box(e, e + .06, y + .74, y + h - .44, .03, .13, 'dark', .008)
            w.box(u + .04, v - .04, y + .7, y + .78, -.16, .13, 'dark', .012)
            w.box(u + .04, v - .04, y + h - .5, y + h - .42, -.05, .13, 'dark', .012)
            if r.random() < .5:
                w.box(u + .16, v - .16, y + .78, y + .94, -.14, .02, 'orange', .02)
                for _ in range(5):
                    self.ball(w.p(r.uniform(u + .2, v - .2), y + 1.0, -.06), (.1, .09, .1), 'leaf', 7)

    def balcony(self, w, a, c, y, h, mat):
        """A balcony with a door of light and washing on a line."""
        r = self.r
        w.box(a, c, y + .05, y + h, .14, .5, mat, .03)
        w.box(a + .15, c - .15, y + .1, y + 2.15, .11, .15, 'window', 0)
        m = (a + c) / 2
        w.box(m - .04, m + .04, y + .1, y + 2.15, .06, .13, 'dark', .01)
        w.box(a, c, y - .06, y + .06, -.8, .14, 'dark', .015)
        w.box(a + .1, c - .1, y - .075, y - .06, -.5, -.4, r.choice(['warm', 'pink', 'warm']), 0)
        w.tube((a, y + 1.02, -.78), (c, y + 1.02, -.78), .022, 'brass', n=8)
        n = max(4, round((c - a) / .28))
        for j in range(n + 1):
            t = a + (c - a) * j / n
            w.box(t - .009, t + .009, y + .06, y + 1.02, -.79, -.77, 'dark', 0)
        if r.random() < .6:
            w.tube((a, y + 1.95, -.6), (c, y + 1.95, -.6), .006, 'rubber', n=5, caps=False)
            t = a + .2
            while t < c - .5:
                l, z = r.uniform(.3, .5), r.uniform(.5, .85)
                self.sheet([[w.p(t + l * u, y + 1.95 - z * v, -.6 + .03 * math.sin(5 * u + 3 * v)) for u in (0, .33, .66, 1)] for v in (0, .5, 1)], r.choice(['white', 'cloth', 'teal', 'orange', 'blanket']))
                t += l + r.uniform(.05, .3)

    def coolers(self, w, a, c, y, h, mat):
        """Cooling boxes and what feeds them."""
        r = self.r
        w.box(a, c, y + .05, y + h, .2, .5, mat, .03)
        for j in range(r.randint(1, 3)):
            t, u = r.uniform(a + .1, c - 1.0), y + .2 + j * .85
            if u + .7 > y + h:
                break
            w.box(t, t + .85, u, u + .62, -.32, .2, r.choice(['pale', 'steel', 'pale']), .03)
            w.tube((t + .34, u + .31, -.33), (t + .34, u + .31, -.30), .25, 'black', n=18)
            w.tube((t + .34, u + .31, -.35), (t + .34, u + .31, -.33), .07, 'steel', n=10)
            w.box(t + .68, t + .78, u + .44, u + .5, -.33, -.31, r.choice(['green', 'amber', 'cyan']), 0)
            w.tube((t + .75, u, -.1), (t + .75, y - .5, -.1), .025, 'rubber', n=6, caps=False)

    def over(self, x0, x1, z, y, lamps, sag=.5, mat='warm'):
        """A cord across the lane with its lamps."""
        n = 8
        P = [(x0 + (x1 - x0) * i / n, y - sag * math.sin(math.pi * i / n), z) for i in range(n + 1)]
        for a, c in zip(P, P[1:]):
            self.tube(a, c, .009, 'rubber', n=5, caps=False)
        for i in range(lamps):
            u = (i + 1) / (lamps + 1)
            x, h = x0 + (x1 - x0) * u, y - sag * math.sin(math.pi * u)
            self.ball((x, h - .16, z), (.11, .14, .11), mat, 22)
            self.tube((x, h - .05, z), (x, h, z), .03, 'dark', n=8)


def lane(k, name, plan, top):
    """A lane: shops below, homes above, light from the signs."""
    b = R[name]['box']
    north = name == 'lane_n'
    holes = k.holes(PLAN['rooms'], R[name])
    k.room(name, 13, sun=1, eyes=k.eyes(name, step=1.4) + k.eyes('square', 'look_n' if north else 'look_s', 'noodle' if north else 'shop', step=3))
    k.floor(b, 'z', .45)
    out = {}
    for s in ('-x', '+x'):
        w = out[s] = k.wall(b, s, holes[s], plan[s], 3.7, light=3, top=3.15)
        k.upper(w, b[2] + .1, b[5] - .1, 3.3, top)
        w.box(b[2], b[5], 3.12, 3.32, -.1, .5, 'dark', .03)
    return b, out


def lane_north(k):
    b, w = lane(k, 'lane_n', {'-x': ('shutter', 'glass', 'pipes', 'door', 'glass', 'cabinet', 'shutter'), '+x': ('door', 'glass', 'shutter', 'pipes')}, 10.4)
    k.awning(w['+x'], -17.5, -9.5, 2.72, 'cloth')
    k.hang(w['+x'], -13.5, 3.72, 5.2, .8, 'КИМ И ДОЧЕРИ', 'npink', 'лапша с 2391 года', tint='pink')
    k.neon(w['+x'], -9.1, 5.0, 'ЛАПША', 'npink', 3.0)
    k.sign(w['-x'], -19.5, 3.05, -.12, 2.6, .5, 'ВТОРОЙ ПИЛОТ', 'ncyan', tint='cyan')
    k.neon(w['-x'], -22.2, 4.6, 'БАР', 'ncyan', 2.2)
    k.neon(w['-x'], -13.9, 5.4, 'СОН 8 Ч', 'nblue', 3.0)
    k.neon(w['+x'], -21.0, 5.8, 'РЕМОНТ', 'namber', 3.0)
    k.sign(w['+x'], -23.6, 2.75, -.05, 2.2, .5, 'Замки · ключи · линзы', 'namber')
    k.neon(w['-x'], -27.4, 5.2, 'БАНИ', 'ngreen', 2.6)
    for i, z in enumerate((-8.4, -11.6, -15.2, -18.8, -22.6, -26.4)):
        k.over(-2.4, 2.4, z, 4.5 + (i % 2) * .7, 3, mat='warm' if i % 3 else 'pink')
        k.spot(((-1) ** i * .5, 4.1, z), ((-1) ** i * .3, 0, z), LAMP if i % 3 else ROSE, 34, angle=82)
    for z, x in ((-6.9, -2.2), (-24.6, 2.2), (-19.2, 2.25)):
        k.jet((x, .02, z), (-.3 if x > 0 else .3, 2.4, .1), .14, .62, (.30, .16, .24), 1.2, speed=.9)
    for s in (-1, 1):
        k.box((s * 1.98 - .02, -.01, b[2]), (s * 1.98 + .02, .004, b[5]), 'pink', 0)


def lane_south(k):
    b, w = lane(k, 'lane_s', {'-x': ('pipes', 'shutter', 'glass', 'door', 'cabinet'), '+x': ('shutter', 'door', 'glass', 'pipes', 'panel')}, 10.0)
    k.awning(w['+x'], 9.7, 16.3, 2.72, 'teal')
    k.hang(w['+x'], 13.0, 3.7, 4.6, .74, 'СТАРЫЕ ВЕЩИ', 'namber', 'куплю · продам · расскажу', tint='amber')
    k.sign(w['-x'], 17.5, 3.1, -.12, 2.5, .56, 'РИНГ', 'npink', tint='pink')
    k.neon(w['-x'], 14.8, 5.2, 'АРКАДА', 'npink', 3.0)
    k.neon(w['+x'], 8.7, 5.4, 'ЛОМБАРД', 'namber', 3.2)
    k.neon(w['+x'], 21.4, 5.0, 'АПТЕКА', 'ngreen', 2.8)
    k.neon(w['-x'], 24.0, 5.6, 'ОРБИТА', 'ncyan', 2.8)
    for i, z in enumerate((8.4, 12.2, 16.2, 20.2, 24.4, 28.2)):
        k.over(-2.2, 2.2, z, 4.4 + (i % 2) * .8, 3 if i % 2 else 2, mat='warm' if i % 2 else 'cyan')
        k.spot(((-1) ** i * .5, 4.0, z), ((-1) ** i * .3, 0, z), LAMP if i % 2 else COLD, 30, angle=82)
    k.jet((2.0, .02, 18.6), (-.3, 2.4, .1), .14, .6, (.20, .24, .32), 1.1, speed=.9)
    k.jet((-2.0, .02, 23.2), (.3, 2.2, .1), .14, .55, (.30, .16, .24), 1.1, speed=.8)
    for s in (-1, 1):
        k.box((s * 1.78 - .02, -.01, b[2]), (s * 1.78 + .02, .004, b[5]), 'cyan', 0)


def square(k):
    b = R['square']['box']
    k.room('square', 14, sun=1, eyes=k.eyes('square', step=1.4) + k.eyes('lane_n', 'lane_s', 'ce', 'cw', step=3))
    k.floor(b, 'x', .8)
    holes = k.holes(PLAN['rooms'], R['square'])
    w = {}
    for s, bays in (('-x', ('glass', 'door')), ('+x', ('shutter', 'glass')), ('-z', ('glass', 'cabinet')), ('+z', ('panel', 'vent'))):
        w[s] = k.wall(b, s, holes[s], bays, 3.4, light=0, top=3.15)
        w[s].box(w[s].t0, w[s].t1, 3.3, 3.5, -.12, .5, 'dark', .03)
        k.upper(w[s], w[s].t0 + .1, w[s].t1 - .1, 3.5, 12.4)
    k.box((-5.7, 5.2, -2.6), (-5.04, 7.2, 3.4), 'dark', .04)
    k.sign(w['-x'], .4, 6.2, -.98, 5.6, 1.7, 'ПОЛНОЧЬ', 'npink', 'здесь всегда столько', tint='pink')
    k.neon(w['+x'], 3.4, 6.6, 'РЫНОК', 'namber', 3.0)
    k.neon(w['+x'], -4.4, 6.0, 'ВЕКТОР', 'ncyan', 3.0)
    k.hang(w['-z'], 0, 3.72, 4.2, .62, 'ЛАПШИЧНЫЙ ПЕРЕУЛОК', 'place', 'смотровая «Подъём» · бар')
    k.hang(w['+z'], 0, 3.72, 4.0, .62, 'ТИХИЙ ПЕРЕУЛОК', 'place', 'смотровая «Спуск» · аркада')
    k.hang(w['+x'], -.5, 3.74, 3.2, .5, 'ПОЕЗДА', 'door', 'сюда прибывают')
    k.hang(w['-x'], .5, 3.74, 3.2, .5, 'К ПРИЧАЛУ Д1', 'door', '«Виток» · 1 минута')
    for i, z in enumerate((-4.2, -1.6, 1.6, 4.2)):
        k.over(-6, 6, z, 5.0 + (i % 2) * .8, 6, sag=.9, mat=('warm', 'pink', 'warm', 'cyan')[i])
    for x, z, c in ((-3.6, -3.2, LAMP), (3.8, -2.9, ROSE), (-3.8, 3.2, COLD), (3.6, 3.0, LAMP)):
        k.tube((x, 4.0, z), (x, 3.72, z), .06, 'dark', n=12, r2=.26)
        k.tube((x, 3.74, z), (x, 3.7, z), .22, {LAMP: 'warm', ROSE: 'pink', COLD: 'cold'}[c], n=16)
        k.tube((x, 4.0, z), (x, 5.0, z), .012, 'rubber', n=5, caps=False)
        k.spot((x, 3.66, z), (x, 0, z), c, 44, angle=92)
    k.jet((-5.6, .02, -4.8), (.4, 2.6, .3), .15, .7, (.30, .16, .24), 1.1, speed=.8)


def passages(k):
    for name, s in (('ce', 1), ('cw', -1)):
        b, holes, w = k.lined(name, 'x', ('panel', 'pipes', 'light', 'cabinet'), lamps=('warm', 'cold'), dens=14, near=('square', 'pa' if s > 0 else 'pw'), power=.8, step=3.6, side=.5, light=2)
        x = b[0] if s > 0 else b[3]
        k.portal('x', x + s * .1, b[2] + .05, b[5] - .05, b[4] - .2, .5, strip='pink' if s > 0 else 'cyan')
        x = b[3] if s > 0 else b[0]
        k.portal('x', x - s * .1, b[2] + .05, b[5] - .05, b[4] - .2, .5, strip='amber')
        k.sign(w['-z'], (b[0] + b[3]) / 2, 2.5, -.04, 3.0, .56, 'ПОЛНОЧЬ' if s > 0 else 'ПОЕЗД «ВИТОК»', 'npink' if s > 0 else 'ncyan', tint='pink' if s > 0 else 'cyan')


def platform(k, name):
    """A platform of the line: the glass and the leaves are the page's (src/tram.mjs)."""
    b = R[name]['box']
    e = 1 if b[3] > 0 else -1
    k.room(name, 14, eyes=k.eyes(name) + k.eyes('ce' if e > 0 else 'cw', step=3) + [(e * 27.7, 1.65, z) for z in range(-16, 17, 2)])
    holes = k.holes(PLAN['rooms'], R[name])
    side = '-x' if e > 0 else '+x'
    w = {side: k.wall(b, side, holes[side], ('panel', 'cabinet', 'light', 'panel', 'vent', 'pipes', 'panel'), 3.7, light=2),
         '-z': k.wall(b, '-z', (), ('cabinet', 'vpipes'), 3.2, light=0), '+z': k.wall(b, '+z', (), ('panel', 'vpipes'), 3.2, light=0)}
    k.floor(b, 'z', 0)
    X = e * 26

    def bar(d0, d1, y0, y1, z0, z1, m, cut=0):
        """d: metres from the edge into the platform."""
        k.box((X - e * d0, y0, z0), (X - e * d1, y1, z1), m, cut)
    bar(0, .09, -.05, .003, b[2], b[5], 'steel')
    bar(.10, .15, -.05, .004, b[2], b[5], 'pink' if e > 0 else 'cyan')
    n = 34
    for i in range(n):
        z = b[2] + (b[5] - b[2]) * i / n
        bar(.52, .82, 0, .006, z + .02, z + (b[5] - b[2]) / n - .02, 'hazard')
    bar(-.05, .34, DH, 3.02, b[2] - .3, b[5] + .3, 'dark', .04)
    bar(.335, .35, DH + .1, DH + .16, b[2] - .3, b[5] + .3, 'orange')
    bar(-.05, .12, 4.42, 5.3, b[2] - .3, b[5] + .3, 'dark', .03)
    f = Side(k, b, '+x' if e > 0 else '-x')
    for i, z in enumerate(DOORS):
        for s in (-1, 1):
            q = z + s * (DW / 2 + .07)
            bar(-.05, .15, 0, 4.5, q - .07, q + .07, 'dark', .02)
            bar(.145, .16, .5, 2.1, q - .02, q + .02, 'warm')
            bar(.86, 2.3, 0, .004, z + s * .95 - .03, z + s * .95 + .03, 'white')
        bar(.04, .12, DH - .02, DH + .005, z - .8, z + .8, 'cold')
        k.sign(f, z, 2.74, -.345, 1.5, .34, f'ДВЕРЬ {i + 1}', 'door')
        k.area((X - e * .3, 2.26, z), (-e * .25, -1, 0), .1, 1.6, 0xb4dcff, 5)
    ends = [b[2]] + [q for z in DOORS for q in (z - DW / 2 - .14, z + DW / 2 + .14)] + [b[5]]
    for a, c in zip(ends[::2], ends[1::2]):
        bar(-.05, .1, 0, .16, a, c, 'dark', .01)
        bar(-.02, .05, 1.02, 1.07, a, c, 'steel', .01)
        m = max(1, round((c - a) / 2.1))
        for i in range(1, m):
            t = a + (c - a) * i / m
            bar(-.04, .08, 0, 4.5, t - .04, t + .04, 'dark', .01)
    k.ceiling(b, 'z', 3.4, lamps=('warm', 'pink', 'cold', 'warm') if e > 0 else ('cold', 'warm', 'cyan', 'warm'), power=.9, every=2)
    for z in (-13.2, -5.6, 1.8, 8.6, 14.2):
        x = X - e * 4.4
        k.tube((x, 4.7, z), (x, 3.6, z), .02, 'rubber', n=6, caps=False)
        k.tube((x, 3.6, z), (x, 3.36, z), .1, 'dark', n=16, r2=.3)
        k.tube((x, 3.38, z), (x, 3.34, z), .25, 'warm', n=16)
        k.spot((x, 3.3, z), (x, 0, z), LAMP, 1.3 * math.pi * 3.3 ** 2, angle=84)
    for z in PLAN['boards']:
        bar(1.7, 3.9, 2.98, 3.56, z - .07, z + .07, 'black', .02)
        bar(1.66, 3.94, 3.56, 3.62, z - .09, z + .09, 'orange', .01)
        for d in (2.0, 3.6):
            k.tube((X - e * d, 3.6, z), (X - e * d, 4.7, z), .025, 'steel', n=8, caps=False)
    # The map hangs on the back wall; the page draws it. The stop's own x runs with +z on the east side, with -z on the west.
    m0, y0, m1, y1 = PLAN['map']
    z0, z1 = sorted((m0 * e, m1 * e))
    bar(6.36, 6.46, y0 - .06, y1 + .06, z0 - .06, z1 + .06, 'dark', .02)
    k.area((X - e * 6.3, 1.75, (z0 + z1) / 2), (e, -.3, 0), 1.2, 2.2, 0x9fd6ff, 6)
    k.sign(w[side], 8.4 if e > 0 else -10.6, 3.0, -.03, 5.4, .74, 'КВАРТАЛ «ПОЛНОЧЬ»', 'place', '«Виток» · прибытие' if e > 0 else '«Виток» · к причалу Д1')
    h = holes[side][0]
    k.sign(w[side], (h[0] + h[1]) / 2, 3.72, -.03, 3.2, .5, 'В ГОРОД' if e > 0 else 'ПЛОЩАДЬ «ПОЛНОЧЬ»', 'npink' if e > 0 else 'door')


def noodle(k):
    b, _, w = k.lined('noodle', 'z', {'-z': ('cabinet', 'panel'), '+z': ('panel', 'pipes'), '+x': ('plain',), '-x': ('plain',)}, lamps=('warm',), dens=17, near=('lane_n',), power=.5, step=3.2, side=.4)
    for i in range(5):
        z = -16.5 + i * 1.3
        k.tube((3.95, 3.3, z), (3.95, 2.22, z), .01, 'rubber', n=5, caps=False)
        k.ball((3.95, 2.06, z), (.17, .2, .17), 'warm' if i % 2 else 'pink', 30)
        k.spot((3.95, 1.92, z), (3.9, .8, z), LAMP, 9, angle=110)
        for d in (0, .28):
            k.tube((4.0 + d * .4, 1.1, z + .2 + d), (4.0 + d * .4, 1.19, z + .2 + d), .06, 'white' if d else 'teal', n=20, r2=.1)
            k.tube((4.0 + d * .4, 1.165, z + .2 + d), (4.0 + d * .4, 1.17, z + .2 + d), .088, 'orange', n=20)
        if i == 4:
            continue  # the counter ends here
        # A jar of chopsticks, two sauces, a pile of clean bowls.
        k.tube((4.12, 1.1, z + .82), (4.12, 1.21, z + .82), .042, 'dark', n=16)
        for q in range(6):
            a = q * 1.05
            k.tube((4.12 + math.cos(a) * .015, 1.12, z + .82 + math.sin(a) * .015), (4.12 + math.cos(a) * .045, 1.33, z + .82 + math.sin(a) * .045), .004, 'wood', n=5)
        for q, m in enumerate(('orange', 'black')):
            k.tube((4.02, 1.1, z + .94 + q * .07), (4.02, 1.2, z + .94 + q * .07), .024, m, n=12)
            k.tube((4.02, 1.2, z + .94 + q * .07), (4.02, 1.24, z + .94 + q * .07), .02, 'white', n=12, r2=.008)
        if i % 2:
            for q in range(5):
                k.tube((4.32, 1.1 + q * .03, z + .5), (4.32, 1.16 + q * .03, z + .5), .062, 'white' if q % 2 else 'teal', n=20, r2=.1)
    k.sign(w['+z'], 5.6, 2.35, -.04, 2.6, .9, 'Острая 9 · Тихая 7', 'food', 'добавка бесплатно')


def bar(k):
    k.lined('bar', 'z', {'-x': ('plain',), '+x': ('panel', 'light', 'panel'), '-z': ('panel', 'cabinet'), '+z': ('panel', 'vent')}, lamps=('pink', 'warm', 'blue'), dens=16, near=('lane_n',), power=.35, step=3.3, side=.4)
    w = Side(k, R['bar']['box'], '-z')
    k.portal('x', -3.3, -20.55, -18.45, 2.6, 1.6, strip='cyan')
    k.floor(R['bar_door']['box'], 'x', 0)
    for i in range(5):
        z = -23 + i * 1.7
        k.tube((-12, 3.6, z), (-12, 2.3, z), .01, 'rubber', n=5, caps=False)
        k.tube((-12, 2.3, z), (-12, 2.08, z), .05, 'brass', n=14, r2=.18)
        k.tube((-12, 2.1, z), (-12, 2.07, z), .15, 'warm', n=14)
        k.spot((-12, 2.04, z), (-12, 1.0, z), LAMP, 9, angle=96)
        # Glasses on their mats, a bottle left open.
        for q, m in ((-.22, 'white'), (.2, 'brass')):
            k.tube((-11.86, 1.1, z + q), (-11.86, 1.106, z + q), .06, 'dark', n=18)
            k.tube((-11.86, 1.106, z + q), (-11.86, 1.2, z + q), .033, m, n=16, r2=.04)
        if i % 2 == 0:
            k.tube((-12.05, 1.1, z + .5), (-12.05, 1.27, z + .5), .038, 'black', n=16)
            k.tube((-12.05, 1.27, z + .5), (-12.05, 1.37, z + .5), .034, 'black', n=16, r2=.013)
    for x, z in ((-7.6, -23.8), (-5.4, -22.1), (-7.4, -16.2)):
        k.tube((x, 3.6, z), (x, 2.2, z), .01, 'rubber', n=5, caps=False)
        k.tube((x, 2.2, z), (x, 1.98, z), .05, 'dark', n=14, r2=.22)
        k.tube((x, 2.0, z), (x, 1.97, z), .18, 'pink', n=14)
        k.spot((x, 1.94, z), (x, .9, z), ROSE, 8, angle=100)
    k.sign(w, -9.4, 2.5, -.04, 3.6, .8, 'ВТОРОЙ ПИЛОТ', 'npink', 'первый за рулём, второй за стойкой', tint='pink')
    # The nose of an old ship over the bottles.
    k.tube((-14.3, 3.0, -20), (-13.0, 3.0, -20), .55, 'pale', n=26, r2=.12)
    k.tube((-13.7, 3.0, -20), (-13.6, 3.0, -20), .43, 'orange', n=26)


def shop(k):
    k.lined('shop', 'z', {'-z': ('plain',), '+z': ('panel', 'cabinet'), '+x': ('plain',), '-x': ('plain',)}, lamps=('warm',), dens=16, near=('lane_s',), power=.6, step=3.3, side=.4)
    r = k.r
    # What hangs from the ceiling: old helmets, a wheel.
    for i in range(6):
        x, z = 3.4 + (i % 3) * 1.1, 10.8 + i * .9
        k.tube((x, 3.3, z), (x, 2.7, z), .008, 'rubber', n=5, caps=False)
        if i % 2:
            k.ball((x, 2.55, z), .17, r.choice(['white', 'orange', 'pale']), 16)
            k.ball((x - .06, 2.55, z), (.14, .1, .13), 'black', 14)
        else:
            k.tube((x, 2.55, z - .03), (x, 2.55, z + .03), .24, 'brass', n=20)
            k.tube((x, 2.55, z - .04), (x, 2.55, z + .04), .08, 'dark', n=14)
    k.spot((6.0, 2.9, 13), (5.6, .6, 13), LAMP, 30, angle=100)


def arcade(k):
    b, _, w = k.lined('arcade', 'z', {'-x': ('plain',), '+x': ('panel', 'light'), '-z': ('plain',), '+z': ('plain',)}, lamps=('blue', 'pink'), dens=15, near=('lane_s',), power=.35, step=3.0, side=.4)
    k.portal('x', -3.05, 16.45, 18.55, 2.6, 1.6, strip='pink')
    k.floor(R['arcade_door']['box'], 'x', 0)
    k.sign(w['+x'], 14.8, 2.45, -.04, 2.4, .6, 'РЕКОРД 9 412 700', 'namber', 'Юна, 11 лет')
    for z in (14.4, 17.4, 20.6):
        k.box((-8.6, 3.04, z - .03), (-5.0, 3.08, z + .03), 'pink' if z != 17.4 else 'cyan', 0)


def lookout(k, name):
    """A terrace at the end of a lane: a rail, two binoculars, the city that climbs overhead."""
    b = R[name]['box']
    e = -1 if name == 'look_n' else 1
    k.room(name, 13, sun=1, eyes=k.eyes(name) + k.eyes('lane_n' if e < 0 else 'lane_s', step=4) + FAR[::3])
    x0, x1, z0, z1 = b[0], b[3], b[2], b[5]
    n = 11
    for i in range(n):
        a = x0 + (x1 - x0) * i / n
        for j in range(3):
            z, solid = z0 + (z1 - z0) * j / 3, (j if e > 0 else 2 - j) < 2
            k.box((a + .01, -.05, z + .01), (a + (x1 - x0) / n - .01, 0, z + (z1 - z0) / 3 - .01), 'plate' if solid else 'grate', .008 if solid else 0)
        k.box((a - .05, -.5, z0), (a + .05, -.05, z1), 'dark', .01)
    k.box((x0, -.9, z0), (x1, -.5, z1), 'dark', .03)
    E = z0 if e < 0 else z1
    k.box((x0 - .1, -.5, E - .06), (x1 + .1, .03, E + .06), 'dark', .02)
    k.box((x0, -.02, E - e * .2 - .02), (x1, .005, E - e * .2 + .02), 'pink' if e < 0 else 'cyan', 0)
    s = '+z' if e < 0 else '-z'
    holes = k.holes(PLAN['rooms'], R[name])[s]
    w = k.wall(b, s, holes, ('glass', 'panel', 'vent', 'glass'), 3.2, light=2, top=3.15)
    k.upper(w, w.t0 + .1, w.t1 - .1, 3.4, 9.4)
    k.sign(w, 0, 3.7, -.1, 4.2, .7, 'ЛАПШИЧНЫЙ ПЕРЕУЛОК' if e < 0 else 'ТИХИЙ ПЕРЕУЛОК', 'npink' if e < 0 else 'ncyan', tint='pink' if e < 0 else 'cyan')
    k.neon(w, -7.4, 6.2, 'ПОЛНОЧЬ', 'npink' if e < 0 else 'nblue', 3.6, .74)
    k.neon(w, 7.4, 6.2, 'ВОДА', 'ncyan', 2.4)
    for x in (-8.6, -2.6, 3.4, 9.2):
        k.box((x - .06, 0, E - e * .5 - .06), (x + .06, 3.0, E - e * .5 + .06), 'dark', .015)
        k.box((x - .3, 3.0, E - e * 1.2 - .1), (x + .3, 3.08, E - e * .4 + .1), 'dark', .02)
        k.box((x - .22, 2.98, E - e * 1.1 - .06), (x + .22, 3.0, E - e * .9 + .06), 'warm', 0)
        k.spot((x, 2.94, E - e * 1.0), (x, 0, E - e * 1.5), LAMP, 20, angle=88)
    for x in (-5.4, 1.2):
        z = E - e * .42
        k.tube((x, 0, z), (x, 1.18, z), .05, 'steel', n=12, r2=.035)
        k.tube((x, 0, z), (x, .04, z), .16, 'dark', n=16)
        k.box((x - .18, 1.18, z - .16), (x + .18, 1.42, z + .16), 'teal', .05)
        for q in (-.09, .09):
            k.tube((x + q, 1.31, z + e * .14), (x + q, 1.31, z + e * .34), .062, 'dark', n=14, r2=.075)
            k.tube((x + q, 1.31, z - e * .14), (x + q, 1.31, z - e * .22), .045, 'rubber', n=12)


def hull(k):
    """The deck from outside: its slab, the beams under it, the backs of the platforms, the roofs with their works."""
    r = k.r
    k.room('hull', 4, sun=1, eyes=FAR + k.eyes('look_n', 'look_s', step=5))
    X0, _, Z0, X1, _, Z1 = PLAN['block']
    k.box((X0, -2.6, Z0), (X1, -.62, Z1), 'dark', .1)
    for z in range(-28, 29, 8):
        k.box((X0 - .4, -5.4, z - .6), (X1 + .4, -2.4, z + .6), 'wall', .12)
    for x in (-20, -8, 8, 20):
        k.box((x - .8, -4.6, Z0 - 5.6), (x + .8, -2.4, Z1 + 5.6), 'dark', .12)
    for s in (-1, 1):
        k.box((s * 26.4 - .06, -.58, Z0), (s * 26.4 + .06, -.44, Z1), 'orange', .01)
        for i in range(15):
            z = Z0 + 60 * i / 15
            k.box((s * 26.44 - .1, -2.2, z + .15), (s * 26.44 + .1, -.7, z + 3.85), 'pale' if i % 4 == 1 else 'wall', .05)
            if i % 2:
                k.box((s * 26.5 - .08, -2.36, z + .8), (s * 26.5 + .08, -2.28, z + 3.2), 'warm', 0)
        # The houses beside the platforms, up to the roofs.
        for z0, z1 in ((Z0, -17.4), (17.4, Z1)):
            a, c = sorted((s * 26.4, s * 19.4))
            k.box((a, -.6, z0), (c, 9.6, z1), 'wall', .12)
            for y in (1.2, 4.2, 7.0):
                k.box((s * 26.42 - .05, y, z0 + 1), (s * 26.42 + .05, y + 1.5, z1 - 1), 'window', 0)
                for j in range(9):
                    z = z0 + 1 + (z1 - z0 - 2) * j / 8
                    k.box((s * 26.5 - .06, y - .1, z - .08), (s * 26.5 + .06, y + 1.6, z + .08), 'dark', .01)
            k.box((s * 26.6 - .1, 9.4, z0), (s * 26.6 + .1, 9.6, z1), 'pink' if s > 0 else 'cyan', 0)
        a, c = sorted((s * 26.5, s * 19.0))
        k.box((a, 5.32, -17.4), (c, 6.2, 17.4), 'dark', .1)
        for i in range(8):
            z = -15 + i * 4.2
            k.box((s * 22.6 - 1.4, 6.2, z), (s * 22.6 + 1.4, 6.2 + r.uniform(.6, 1.6), z + 2.6), r.choice(['pale', 'steel', 'dark', 'teal']), .08)
        k.box((s * 26.55 - .06, 5.6, -17), (s * 26.55 + .06, 5.72, 17), 'pink' if s > 0 else 'cyan', 0)
    # The roofs over the block.
    for x0, x1, z0, z1, y in ((3.4, 19.4, -30, -6.4, 10.6), (-19.4, -3.4, -30, -6.4, 10.9), (3.2, 19.4, 6.4, 30, 10.3), (-19.4, -3.2, 6.4, 30, 10.5)):
        k.box((x0, y - 1.2, z0), (x1, y, z1), 'dark', .12)
        k.box((x0, 5, z0 + .3), (x1, y - 1.2, z1 - .3), 'wall', .1)
        for _ in range(9):
            w, d, h = r.uniform(1.2, 3.6), r.uniform(1.2, 3.4), r.uniform(.6, 2.4)
            x, z = r.uniform(x0 + .5, x1 - w - .5), r.uniform(z0 + .5, z1 - d - .5)
            k.box((x, y, z), (x + w, y + h, z + d), r.choice(['pale', 'steel', 'wall', 'teal', 'dark']), .08)
            if r.random() < .4:
                k.box((x + .1, y + h, z + .1), (x + w - .1, y + h + .06, z + .2), r.choice(['pink', 'cyan', 'amber', 'red']), 0)
        for _ in range(2):
            x, z = r.uniform(x0 + 2, x1 - 2), r.uniform(z0 + 2, z1 - 2)
            k.tube((x, y, z), (x, y + 2.8, z), 1.1, r.choice(['pale', 'brass', 'teal']), n=20)


def main():
    k = Quarter('quarter', 57, PLAN['rooms'], paint=PAINT, glow=GLOW, pools=True)
    lane_north(k)
    lane_south(k)
    square(k)
    passages(k)
    for name in ('pa', 'pw'):
        platform(k, name)
    noodle(k)
    bar(k)
    shop(k)
    arcade(k)
    for name in ('look_n', 'look_s'):
        lookout(k, name)
    hull(k)
    # The things stand in the room they are in.
    ids = [q['name'] for q in k.rooms]
    for t in PLAN['things']:
        x, z = (t['box'][0] + t['box'][3]) / 2, (t['box'][2] + t['box'][5]) / 2
        name = next(q['id'] for q in PLAN['rooms'] if not q.get('door') and q['box'][0] - .1 < x < q['box'][3] + .1 and q['box'][2] - .1 < z < q['box'][5] + .1)
        k.group, k.dens = ids.index(name), 18
        k.thing(t)
    for q in PLAN['rooms']:
        if q.get('door'):
            continue
        k.group = ids.index(q['id'])
        for x, y, z in grid(q['box'], 2.2, (1.15,), .5):
            if not any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in PLAN['things']):
                k.probe((x, y, z))
    # The glow of the city, from below and from both ways along the ring (nobody sees these lights).
    for z, e in ((-44, 1), (44, -1)):
        k.area((0, -6, z), (0, .35, e), 60, 40, 0xc05a7c, 900)
        k.area((0, 40, z * 1.6), (0, -.6, e), 60, 30, 0x5a66c0, 700)
    k.cull()
    k.pack(4096, 2048)
    k.bake([[3.2, 4.4, -30, 19.4, 10, -6.4], [-19.4, 4.6, -30, -3.2, 10, -6.4], [3, 4.4, 6.4, 19.4, 10, 30], [-19.4, 4.4, 6.4, -3, 10, 30], [6.7, 4.6, -6.4, 19.4, 10, 6.4], [-19.4, 4.6, -6.4, -6.7, 10, 6.4],
            [19, 5.5, -17.4, 26.5, 6, 17.4], [-26.5, 5.5, -17.4, -19, 6, 17.4], [-26.4, -3, -30, 26.4, -.7, 30]],
           samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.034, .026, .050), sun=0)
    k.write(HERE)


if __name__ == '__main__':
    main()
