"""The fitters' room of the works «Север», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_fitters.py -- [cull|grey|draft|final]

Where things are made by hand and by machine: a high bay on steel frames with a
yellow crane, a hauler's thruster on its cradle with the nozzle still hot, two
milling cells with lit windows, a welding booth behind orange strips, a wall of
tools, a wall of finished weapons, a printer of parts, the big bench under a
white lamp at the far end. Dark green enamel, cream covers, yellow steel, a red
sign. The look follows the shops Conscientious Objects, Cubby Blast and Skutters,
the RediMake fabricator, the workbench and the engine rooms of the Ironclad and
of the Hull-C of Star Citizen (links in docs/plans/showcase/README.md). The plan
is fitters.json; doors, glass, the bench, the test stand, terminals, lockers,
small things and people are drawn by src/region/. Writes fitters_parts.bin,
fitters_parts.json, fitters_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit as kitlib  # noqa: E402
from dress import grid  # noqa: E402
from gear import helmet, hose  # noqa: E402
from hard import LOW, SLOT, Face, Hard  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'fitters.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, Y0, Z0, X1, TOP, Z1 = ROOM = PLAN['room']
BODY = PLAN['bodies']
FRAMES, (ZN, ZS) = PLAN['frames'], PLAN['rows']
WARM, COLD, HOT, SEA, AMBER = 0xffc88e, 0xe6f4ea, 0xff6a24, 0x54d8b4, 0xff8a2c
# How deep the low ceiling comes in from each wall.
DN, DW, DE = 2.75, 2.2, 2.4
RAIL, CN, CS = 5.02, -46.0, -36.42      # the rails of the crane: their underside, where they lie


class Works(Hard):
    """Walls only this room has."""

    def b_bins(self, w, t0, t1, y0, y1, n):
        """Two shelves of small boxes on a lit back."""
        r = self.r
        w.box(t0, t1, y0 - .02, y1, .18, .2, 'pale', 0)
        for y, h in ((1.50, .15), (1.87, .16)):
            w.box(t0 + .03, t1 - .03, y - .025, y, -.17, .19, 'steel', .004)
            t = t0 + .06
            while True:
                s = r.choice([.17, .17, .24, .30])
                if t + s > t1 - .05:
                    break
                m = r.choice(['yell', 'enam', 'red2', 'yell', 'dark', 'teal'])
                if r.random() < .9:
                    w.box(t + .005, t + s - .005, y, y + h * .55, -.16, -.148, m, .003)
                    for u in (t + .005, t + s - .015):
                        w.box(u, u + .010, y, y + h, -.148, .10, m, 0)
                    w.box(t + .015, t + s - .015, y, y + h * r.uniform(.28, .5), -.148, .10, r.choice(['steel', 'brass', 'dark', 'steel']), 0)
                    w.box(t + s / 2 - .035, t + s / 2 + .035, y + h * .14, y + h * .38, -.163, -.155, 'white2', 0)
                t += s + .010

    def b_tools(self, w, t0, t1, y0, y1, n):
        """Tools on a pale board, each on its hook."""
        r = self.r
        w.box(t0 + .01, t1 - .01, y0 + .02, y1, .03, .2, 'pale', .012)
        for i in range(1, 4):
            t = t0 + (t1 - t0) * i / 4
            w.box(t - .006, t + .006, y0 + .04, y1 - .02, .024, .04, 'dark', 0)
        d = .012

        def spanner(t, y, L, ring=True):
            u = L * .085
            w.box(t - u * .42, t + u * .42, y - L / 2 + u, y + L / 2 - u, d - .012, d + .004, 'steel', .002)
            w.tube((t, y - L / 2 + u, d - .014), (t, y - L / 2 + u, d + .006), u, 'steel', n=12)
            if ring:
                w.tube((t, y - L / 2 + u, d - .016), (t, y - L / 2 + u, d), u * .55, 'dark', n=10)
            for s in (-1, 1):
                w.box(t + s * u * .30, t + s * u * .95, y + L / 2 - u * 2.2, y + L / 2, d - .014, d + .006, 'steel', .002)

        def hammer(t, y, m):
            w.tube((t, y - .15, d - .008), (t, y + .12, d - .008), .013, m, n=8)
            w.box(t - .062, t + .062, y + .11, y + .16, d - .034, d + .018, 'dark', .008)

        def driver(t, y, m):
            w.tube((t, y, d - .006), (t, y + .11, d - .006), .015, m, n=8)
            w.tube((t, y - .13, d - .006), (t, y, d - .006), .0045, 'steel', n=6, caps=False)

        def pliers(t, y, m):
            for s in (-1, 1):
                w.box(t + s * .020 - .010, t + s * .020 + .010, y - .13, y + .01, d - .014, d + .006, m, .004)
            w.box(t - .020, t + .020, y, y + .085, d - .016, d + .008, 'steel', .008)

        def caliper(t, y):
            w.box(t - .16, t + .16, y - .010, y + .010, d - .008, d + .004, 'steel', 0)
            for q in (-.13, -.02):
                w.box(t + q - .014, t + q + .014, y - .065, y + .02, d - .012, d + .004, 'steel', .003)
            w.box(t - .01, t + .06, y - .022, y + .022, d - .02, d + .004, 'dark', .003)

        def drill(t, y, m):
            w.box(t - .10, t + .07, y + .02, y + .09, d - .05, d + .01, m, .014)
            w.tube((t + .07, y + .055, d - .02), (t + .13, y + .055, d - .02), .018, 'dark', n=10)
            w.tube((t + .13, y + .055, d - .02), (t + .20, y + .055, d - .02), .005, 'steel', n=6)
            w.box(t - .085, t - .035, y - .10, y + .03, d - .04, d + .008, 'dark', .012)
            w.box(t - .105, t - .015, y - .135, y - .095, d - .05, d + .012, m, .008)

        q = t0 + .12
        for i in range(13):
            spanner(q, 2.02 - i * .004, .34 - i * .014)
            q += .082 - i * .0012
        for i in range(5):
            hammer(q + .10 + i * .17, 1.98, r.choice(['board', 'yell', 'red2']))
        q += .98
        while q < t1 - .18:
            pliers(q, 2.02, r.choice(['red2', 'yell', 'enam']))
            q += .115
        q = t0 + .11
        for i in range(12):
            driver(q, 1.60, r.choice(['yell', 'red2', 'enam', 'dark']))
            q += .068
        for i in range(3):
            drill(q + .19 + i * .37, 1.60, ('yell', 'enam', 'yell')[i])
        q += 1.18
        for i in range(3):
            caliper(q + .22, 1.71 - i * .11)
        q += .50
        while q < t1 - .16:
            w.tube((q, 1.60, d - .02), (q, 1.60, d + .01), r.choice([.055, .07, .045]), r.choice(['steel', 'brass', 'dark']), n=16)
            w.tube((q, 1.60, d - .024), (q, 1.60, d - .01), .016, 'dark', n=8)
            q += .165
        w.box(t0 + .06, t1 - .06, 1.16, 1.18, -.13, .05, 'steel', .003)
        q = t0 + .14
        while q < t1 - .3:
            s = r.uniform(.10, .30)
            m = r.choice(['red2', 'dark', 'enam', 'yell', 'steel'])
            w.box(q, q + s, 1.18, 1.18 + r.uniform(.07, .17), -.12, .02, m, .010)
            q += s + r.uniform(.03, .16)

    def b_guns(self, w, t0, t1, y0, y1, n):
        """Finished weapons on pegs before a lit back."""
        r = self.r
        w.box(t0 + .01, t1 - .01, y0, y1, .16, .2, 'pale', 0)
        for i in range(9):
            y = y0 + .08 + i * .128
            w.box(t0 + .02, t1 - .02, y, y + .012, .150, .165, 'upper', 0)
        F = lambda u, v: Face(self, w.p(u, v, .06), {'+z': math.pi, '-z': 0, '+x': -math.pi / 2, '-x': math.pi / 2}[w.s])
        c = (t0 + t1) / 2
        for j, y in enumerate((2.05, 1.73, 1.41)):
            a = c + r.uniform(-.06, .06)
            weapon(self, F(a - .52, y), r.choice(['long', 'carbine', 'carbine']), r.choice(['pale', 'enam', 'dark']))
            weapon(self, F(a + .56, y), r.choice(['carbine', 'short', 'long']) if j < 2 else 'short', r.choice(['pale', 'dark', 'ora']))


def weapon(k, F, kind, m):
    """A firearm lying on the plate F, its muzzle to the right, its grip in the middle."""
    L = {'long': 1.0, 'carbine': .78, 'short': .50}[kind]
    a = -L * .42
    F.box(a + .20, a + .52, -.030, .050, -.030, .030, m, .010)                       # the receiver
    F.box(a + .24, a + .50, .050, .066, -.012, .012, 'dark', .003)                   # the rail
    F.box(a + .30, a + .345, -.135, -.02, -.020, .020, 'dark', .010)                 # the grip
    F.box(a + .40, a + .47, -.155, -.02, -.016, .016, 'dark' if m != 'dark' else 'upper', .008)
    if kind != 'short':
        F.box(a, a + .20, -.055, .035, -.022, .022, 'dark', .014)                    # the stock
        F.box(a + .02, a + .16, -.012, .042, -.026, .026, m, .010)
    end = a + L
    F.box(a + .52, end - .14, -.018, .040, -.024, .024, 'dark', .010)                # the handguard
    for i in range(3):
        F.box(a + .54 + i * .045, a + .56 + i * .045, -.021, .043, -.027, .027, m, 0)
    p, q = F.p(end - .16, .014, 0), F.p(end, .014, 0)
    k.tube(p, q, .011, 'steel', n=8)
    k.tube(F.p(end - .06, .014, 0), q, .017, 'dark', n=8)
    if kind != 'short':
        F.box(a + .27, a + .43, .072, .116, -.020, .020, 'dark', .012)               # the sight
        F.box(a + .425, a + .433, .080, .108, -.014, .014, 'cyan', 0)
    F.box(a + .47, a + .50, .000, .020, .029, .033, 'amber', 0)
    for u in (a + .22, a + .60):                                                     # its two pegs
        F.box(u - .008, u + .008, -.052, -.034, -.12, .040, 'steel', 0)


# ---- the walls

def shelf(k, w, a, b):
    """The place's shelf: two rows of drawers, a steel top at 1.05 where the place lays its things."""
    r, n = k.r, 5
    w.box(a - .02, b + .02, 0, .11, -.52, .2, 'dark', .01)
    w.box(a - .02, b + .02, .11, 1.0, -.565, .2, 'dark', .012)
    for i in range(n):
        p, q = a + (b - a) * i / n + .008, a + (b - a) * (i + 1) / n - .008
        rows = r.choice([(.16, .16, .24, .29), (.12, .12, .12, .22, .27), (.28, .28, .29)])
        y = .13
        for h in reversed(rows):
            w.box(p, q, y, y + h - .010, -.590, -.45, 'enam', .010)
            w.box((p + q) / 2 - .10, (p + q) / 2 + .10, y + h - .052, y + h - .034, -.612, -.585, 'steel', .003)
            w.box(p + .03, p + .11, y + h - .062, y + h - .026, -.594, -.585, 'white2', 0)
            y += h
    w.box(a - .03, b + .03, 1.0, 1.05, -.60, .2, 'steel', .006)


def north(k):
    n = k.side('-z')
    k.bay(n, X0 - .2, 36.95, 'tall', None)
    a, b = PLAN['doors']['range']
    k.doorway(n, a, b, 'ПРИСТРЕЛКА', 'signo', 'warm', deep=.6, trim=(1, 0))
    k.flat(n, b + .235, 40.42)
    k.rib(n, 40.6)
    k.bay(n, 40.78, 43.02, 'cabinet', 'cold')
    k.rib(n, 43.14, half=.10)
    for i, (p, q) in enumerate(PLAN['shelves']):
        k.bay(n, p - .14, q + .14, 'bins', 'cold')
        shelf(k, n, p, q)
        k.area(n.p((p + q) / 2, SLOT - .05, -.10), (0, -1, -.55), q - p - .3, .05, COLD, 7, 150)
        k.cone(n.p((p + q) / 2, SLOT - .10, -.16), n.p((p + q) / 2, .9, -.55), COLD, 7, 140, reach=4)
    k.rib(n, 47.2, half=.38)
    k.bay(n, 51.32, 53.86, 'pipes', None)
    k.rib(n, 51.22, half=.08)
    k.rib(n, 54.0)
    # The stand of the place: a plain wall behind it, a hood with lamps over it.
    p, q = PLAN['stand']
    k.flat(n, 54.15, 57.85, rail=False, top=2.44)
    k.head(n, p - .3, q + .3, 2.44, .62, None)
    n.box(p, q, 2.405, 2.45, -.52, -.44, 'cold', 0)
    k.area(n.p((p + q) / 2, 2.39, -.48), (0, -1, -.25), q - p, .07, COLD, 8, 150)
    k.cone(n.p((p + q) / 2, 2.32, -.60), n.p((p + q) / 2, .9, -.65), COLD, 8, 140, reach=4)
    for t in (p - .38, q + .38):
        n.box(t - .07, t + .07, 0, 2.46, -.60, .2, 'dark', .02)
        n.box(t - .074, t + .074, .04, .30, -.606, -.2, 'hazard', 0)
        n.box(t - .012, t + .012, .55, 2.2, -.606, -.59, 'dim', 0)
    k.rib(n, 57.98, half=.10)
    k.bay(n, 58.10, 59.86, 'cabinet', 'cold')
    k.rib(n, 60.0)
    k.rib(n, 63.86, half=.10)
    k.bay(n, 63.98, X1 + .2, 'panel', 'warm')


def south(k):
    s = k.side('+z')
    q = PLAN['lockers']
    doors = [q['first'] + q['step'] * i for i in range(q['n'])]
    a, b = doors[0] - .38, doors[-1] + .38
    k.bay(s, X0 - .2, a - .13, 'tall', None)
    hood(k, s, a, b, doors)
    k.flat(s, b + .13, 42.24)
    # The printer of parts, the fire post, a board of orders.
    maker(k, s, BODY['fit_maker'][0], BODY['fit_maker'][3])
    k.flat(s, 45.96, 47.02)
    k.rib(s, 47.2)
    k.bay(s, 47.38, 49.15, 'cabinet', 'cold')
    k.rib(s, 49.27, half=.10)
    k.bay(s, 49.39, 50.90, 'vent', 'warm')
    c, d = PLAN['doors']['crew']
    k.doorway(s, c, d, 'БЫТОВКА', 'signw', 'cold', deep=.6, trim=(1, 0))
    k.flat(s, d + .235, 53.82)
    k.rib(s, 54.0)
    # Finished weapons over a counter.
    x0, _, _, x1, _, _ = BODY['fit_arms']
    m = 3
    for i in range(m):
        p, r = x0 + (x1 - x0) * i / m, x0 + (x1 - x0) * (i + 1) / m
        k.bay(s, p + (.0 if i == 0 else .09), r - (.0 if i == m - 1 else .09), 'guns', 'cold', shoulder=True)
        if i:
            k.rib(s, p, half=.09, hazard=False)
        k.area(s.p((p + r) / 2, SLOT - .05, -.10), (0, -1, .75), r - p - .4, .05, COLD, 7.5, 150)
    k.cone(s.p((x0 + x1) / 2, SLOT - .10, -.2), s.p((x0 + x1) / 2, .9, -.5), COLD, 8, 150, reach=4.5)
    s.box(x0, x1, 0, .11, -.40, .2, 'dark', .01)
    s.box(x0, x1, .11, .93, -.435, .2, 'dark', .012)
    for i in range(9):
        p, r = x0 + (x1 - x0) * i / 9 + .01, x0 + (x1 - x0) * (i + 1) / 9 - .01
        s.box(p, r, .13, .915, -.455, -.30, 'upper' if i % 3 else 'enam', .02)
        s.box((p + r) / 2 - .11, (p + r) / 2 + .11, .80, .83, -.478, -.45, 'ora', .006)
    s.box(x0 - .03, x1 + .03, .93, 1.0, -.46, .2, 'dark', .016)
    s.box(x0 + .1, x1 - .1, .955, .975, -.468, -.45, 'dim', 0)
    r = k.r
    for t in (55.0, 56.6, 58.5, 60.2):
        g = r.choice(['pale', 'enam', 'yell'])
        w = r.uniform(.34, .52)
        s.box(t, t + w, 1.0, 1.12, -.36, -.06, g, .02)
        s.box(t + .04, t + w - .04, 1.115, 1.13, -.32, -.10, 'dark', .004)
    k.flat(s, x1 + .12, 62.96)
    k.rib(s, 63.1)
    k.bay(s, 63.28, 66.02, 'pipes', None)
    k.rib(s, 66.2)
    k.bay(s, 66.38, X1 + .2, 'panel', 'warm')


def hood(k, w, a, b, doors):
    """The frame round the lockers of the place: cheeks, a beam with a number over each door, the lamp under its lip."""
    w.box(a - .02, b + .02, 0, 2.08, .004, .2, 'dark', 0)
    for s, t in ((-1, a), (1, b)):
        p, q = sorted((t, t + s * .11))
        w.box(p, q, 0, 2.46, -.70, .2, 'dark', .03)
        w.box(p - .004, q + .004, .02, .30, -.706, -.3, 'hazard', 0)
    w.box(a, b, 2.07, 2.44, -.68, .2, 'dark', .02)
    w.box(a - .11, b + .11, 2.03, 2.09, -.73, -.655, 'yell', .012)
    w.box(a + .03, b - .03, 2.036, 2.072, -.635, -.585, 'cold', 0)
    for i, t in enumerate(doors):
        w.box(t - .335, t + .335, 2.115, 2.425, -.705, -.62, 'upper', .02)
        k.word(str(i + 1), w.p(t, 2.268, -.710), w.inward(), .19, .36, '#f0e6c8', 1.2)
    c, L = (a + b) / 2, b - a
    k.area(w.p(c, 2.03, -.61), (0, -1, 0), L - .1, .05, COLD, 1.8 * L, 160)
    k.cone(w.p(c, 2.0, -.75), w.p(c, 0, -.8), COLD, 6, 150, reach=3.6)


def west(k):
    w = k.side('-x')
    k.bay(w, Z0 - .2, -51.62, 'pipes', None)
    k.rib(w, -51.5, half=.10)
    k.flat(w, -51.38, -50.22)
    k.rib(w, -50.08, half=.12)
    k.bay(w, -49.94, -45.42, 'tools', 'cold')
    k.area(w.p(-47.7, SLOT - .05, -.10), (-.62, -1, 0), .05, 4.1, COLD, 11, 150)
    k.cone(w.p(-47.7, SLOT - .10, -.16), w.p(-47.7, .9, -.6), COLD, 9, 150, reach=4.5)
    a, b = PLAN['doors']['hall']
    k.doorway(w, a, b, 'СТАНОЧНЫЙ ЗАЛ', 'signw', 'cold', deep=1.0, trim=(1, 0))
    k.flat(w, b + .235, -41.50)
    rods(k, w)
    k.rib(w, -37.40, half=.12)
    k.bay(w, -37.26, -35.70, 'vent', None)
    k.rib(w, -35.58, half=.10)
    k.bay(w, -35.46, Z1 + .2, 'tall', None)


def rods(k, w):
    """Bars and tubes standing in a rack by their kinds."""
    r = k.r
    x0, _, z0, x1, h, z1 = BODY['fit_rods']
    w.box(z0 - .02, z1 + .02, 0, LOW + .02, .16, .2, 'upper', 0)
    w.box(z0, z1, 0, .14, -.62, .2, 'dark', .02)
    w.box(z0 - .02, z1 + .02, .03, .11, -.626, -.4, 'hazard', 0)
    n = 5
    for i in range(n + 1):
        t = z0 + .04 + (z1 - z0 - .08) * i / n
        w.box(t - .035, t + .035, .14, 2.30, -.05, .2, 'dark', .01)
        for y in (.95, 1.95):
            w.box(t - .025, t + .025, y, y + .05, -.62, .0, 'yell', .008)
            w.box(t - .025, t + .025, y, y + .13, -.63, -.60, 'yell', .006)
    for y in (.95, 1.95):
        w.box(z0, z1, y - .01, y + .06, -.02, .04, 'dark', .008)
    for i in range(n):
        a, b = z0 + .10 + (z1 - z0 - .08) * i / n, z0 - .02 + (z1 - z0 - .08) * (i + 1) / n
        m, rr = [('steel', .034), ('brass', .024), ('steel', .055), ('pale', .043), ('ora', .030)][i]
        for row in range(3):
            t = a + rr
            while t < b - rr:
                if r.random() < .82:
                    L = r.uniform(1.7, 2.62)
                    d = -.12 - row * .16 + r.uniform(-.02, .02)
                    w.tube((t, .14, d), (t + r.uniform(-.012, .012), .14 + L, d + .10), rr, m, n=10)
                t += rr * 2.35
        w.box(a + .04, b - .02, 2.36, 2.56, .06, .10, 'pale', .008)
        k.word(('СТ', 'ЛАТУНЬ', 'ТР', 'АЛ', 'МЕДЬ')[i], w.p((a + b) / 2 + .01, 2.46, .055), w.inward(), .10, .42, '#22302c')


def east(k):
    e = k.side('+x')
    a, b = PLAN['bench']
    k.bay(e, Z0 - .2, -50.72, 'cabinet', 'warm')
    k.rib(e, -50.58, half=.12)
    k.bay(e, -50.44, a - .40, 'vent', 'cold')
    k.rib(e, a - .24)
    # Behind the big bench of the place a plain wall, over it a white lamp as long as the bench.
    k.flat(e, a - .08, b + .10, rail=False)
    c = (a + b) / 2
    e.box(a - .1, b + .1, LOW - .16, LOW + .04, -1.36, -.06, 'dark', .03)
    e.box(a + .06, b - .06, LOW - .185, LOW - .15, -1.10, -.42, 'cold', 0)
    e.box(a - .12, b + .12, LOW - .175, LOW - .115, -1.40, -1.33, 'yell', .010)
    k.area(e.p(c, LOW - .20, -.76), (0, -1, 0), .6, b - a - .2, COLD, 26, 150)
    for z in (a + .9, b - .9):
        k.cone(e.p(z, LOW - .24, -.80), e.p(z, 0, -.95), COLD, 15, 124, reach=5)
    k.rib(e, b + .24)
    t = PLAN['terminal']
    k.niche(e, t - .82, t + .82, 'amber')
    k.rib(e, t + .98, half=.12)
    k.bay(e, t + 1.12, -38.30, 'panel', 'cold')
    window(k, e)
    k.flat(e, -33.88, Z1 + .2)


def window(k, e):
    """The glass to the street: a deep dark frame, a lamp under its lintel, a bench before it."""
    a, b, y0, y1 = PLAN['window']
    e.box(a - .3, b + .3, 0, .14, .03, .24, 'dark', 0)
    for i in range(3):
        p, q = a - .3 + (b - a + .6) * i / 3 + .006, a - .3 + (b - a + .6) * (i + 1) / 3 - .006
        e.box(p, q, .15, y0 - .22, .0, .24, 'upper', .02)
    e.box(a - .3, b + .3, y0 - .21, y0 + .001, -.16, .24, 'dark', .02)
    e.box(a - .28, b + .28, y0 - .13, y0 - .09, -.168, -.14, 'ora', .004)
    e.box(a - .3, b + .3, y1 - .06, LOW + .10, -.16, .24, 'dark', .02)
    for p, q in ((a - .3, a), (b, b + .3)):
        e.box(p, q, y0, y1 - .06, -.12, .24, 'dark', .02)
        e.box((p + q) / 2 - .03, (p + q) / 2 + .03, y0 + .15, y1 - .2, -.136, -.11, 'upper', .008)
    for p, q in ((a - .03, a + .012), (b - .012, b + .03)):
        e.box(p, q, y0 - .02, y1 + .02, -.115, 1.03, 'upper', 0)
    e.box(a, b, y0 - .03, y0 + .014, -.03, 1.03, 'steel', 0)
    e.box(a, b, y1 - .072, y1 + .03, -.03, 1.03, 'dark', 0)
    k.area(e.p((a + b) / 2, (y0 + y1) / 2, -.02), (-1, -.2, 0), b - a - .2, y1 - y0 - .2, (.80, .88, 1), 9, 140)
    # Two low plants' height: boxes with finished parts wait for the van.
    r = k.r
    for t, L, h, m in ((-37.5, .9, .42, 'enam'), (-36.45, .7, .30, 'pale'), (-35.6, .95, .46, 'yell')):
        e.box(t, t + L, .0, h, -.66, -.14, m, .03)
        e.box(t - .01, t + L + .01, h - .04, h + .01, -.67, -.13, 'dark', .01)
        for q in (t + .16, t + L - .2):
            e.box(q, q + .05, h - .14, h - .02, -.685, -.65, 'steel', .006)


# ---- the frames, the crane

def frames(k):
    """Five steel frames: columns with a plate at the foot, a beam between them, arms that carry the rails."""
    for i, x in enumerate(FRAMES):
        for z, s in ((ZN, 1), (ZS, -1)):
            for u in (-1, 1):
                k.box((x - .19, 0, z + u * .15 - .02), (x + .19, TOP - .5, z + u * .15 + .02), 'enam', .006)
            k.box((x - .02, 0, z - .14), (x + .02, TOP - .5, z + .14), 'dark', 0)
            k.box((x - .26, 0, z - .24), (x + .26, .05, z + .24), 'steel', .01)
            for u in (-1, 1):
                k.box((x - .196, .05, z + u * .178 - .008), (x + .196, 1.05, z + u * .178 + .008), 'hazard', 0)
                k.box((x - .10, 1.62, z + u * .176 - .008), (x + .10, 1.86, z + u * .176 + .008), 'dark', .004)
            k.word(('С' if z == ZN else 'Ю') + str(i + 1), (x, 1.74, z + s * .186), (0, 0, s), .17, .18, '#f0e6c8')
            # A socket box and its cable on the side of the way.
            k.box((x + .03, 1.10, z - .09), (x + .13, 1.42, z + .09), 'yell', .015)
            k.box((x + .125, 1.20, z - .05), (x + .14, 1.33, z + .05), 'dark', .004)
            k.tube((x + .06, 1.42, z), (x + .06, TOP - .6, z), .016, 'ora', n=6, caps=False)
        a, b = ZN - .2, ZS + .2
        k.box((x - .16, TOP - .62, a), (x + .16, TOP - .56, b), 'enam', .006)
        k.box((x - .16, TOP - .16, a), (x + .16, TOP - .10, b), 'enam', .006)
        k.box((x - .02, TOP - .57, a), (x + .02, TOP - .15, b), 'dark', 0)
        n = 8
        for j in range(n):
            z = a + (b - a) * (j + .5) / n
            k.box((x - .15, TOP - .57, z - .015), (x + .15, TOP - .15, z + .015), 'dark', 0)
    for z in (CN, CS):
        p, q = X0 + DW + .1, X1 - DE - .1
        k.box((p, RAIL, z - .11), (q, RAIL + .035, z + .11), 'steel', .004)
        k.box((p, RAIL + .25, z - .11), (q, RAIL + .285, z + .11), 'enam', .004)
        k.box((p, RAIL + .03, z - .015), (q, RAIL + .255, z + .015), 'enam', 0)
        for x in FRAMES:
            k.box((x - .07, RAIL + .28, z - .07), (x + .07, TOP - .60, z + .07), 'enam', .012)
            for s in (-1, 1):
                k.bar((x, TOP - .64, z + s * .75), (x, RAIL + .34, z + s * .06), .07, .07, 'enam', .008)
        for x in (p, q):
            k.box((x - .06, RAIL - .10, z - .13), (x + .06, RAIL + .30, z + .13), 'hazard', 0)


def crane(k):
    """A bridge of two yellow beams, the trolley with its drum, the hook that holds the engine."""
    x = PLAN['crane']
    a, b = CN - .34, CS + .34
    y = RAIL - .62
    for s in (-1, 1):
        k.box((x + s * .62 - .11, y, a), (x + s * .62 + .11, y + .52, b), 'yell', .02)
        k.box((x + s * .62 - .16, y + .50, a), (x + s * .62 + .16, y + .55, b), 'yell', .006)
        k.box((x + s * .62 - .15, y - .02, a), (x + s * .62 + .15, y + .02, b), 'yell', .006)
        k.word('СЕВЕР   ·   5 т', (x + s * .735, y + .26, -44.6), (s, 0, 0), .30, 3.0, '#15191a')
        for z in (CN, CS):
            for u in (-1, 1):
                k.box((x + s * .62 - .24, y + .50, z + u * .17 - .025), (x + s * .62 + .24, RAIL + .18, z + u * .17 + .025), 'dark', .02)
                for q in (-.13, .13):
                    k.tube((x + s * .62 + q, RAIL + .09, z + u * .05), (x + s * .62 + q, RAIL + .09, z + u * .15), .055, 'steel', n=14)
        k.box((x + s * .62 - .115, y + .06, a + .8), (x + s * .62 + .115, y + .14, a + 2.0), 'hazard', 0)
        k.box((x + s * .62 - .115, y + .06, b - 2.0), (x + s * .62 + .115, y + .14, b - .8), 'hazard', 0)
    # The trolley over the engine.
    z = (BODY['fit_engine'][2] + BODY['fit_engine'][5]) / 2
    t = y + .55
    k.box((x - .86, t + .06, z - .62), (x + .86, t + .16, z + .62), 'dark', .02)
    for s in (-1, 1):
        for q in (-.45, .45):
            k.tube((x + s * .62 - .05, t + .06, z + q), (x + s * .62 + .05, t + .06, z + q), .09, 'steel', n=12)
    k.tube((x - .42, t + .28, z), (x + .30, t + .28, z), .17, 'steel', n=18)
    for q in (-.44, .28):
        k.tube((x + q, t + .28, z), (x + q + .05, t + .28, z), .22, 'enam', n=18)
    k.box((x + .36, t + .16, z - .26), (x + .80, t + .50, z + .26), 'enam', .04)
    k.box((x - .80, t + .16, z - .30), (x - .52, t + .46, z + .30), 'yell', .03)
    k.box((x - .81, t + .24, z - .10), (x - .79, t + .34, z + .10), 'amber', 0)
    h = 3.72
    for q in (-.09, .09):
        k.tube((x + q, h + .30, z), (x + q, t + .3, z), .011, 'steel', n=6, caps=False)
    k.box((x - .17, h, z - .09), (x + .17, h + .34, z + .09), 'yell', .04)
    k.box((x - .172, h + .10, z - .092), (x + .172, h + .20, z + .092), 'hazard', 0)
    k.tube((x, h - .22, z), (x, h, z), .035, 'dark', n=10)
    k.ball((x, h - .24, z), (.075, .075, .05), 'dark', 12)
    # Its pendant: a box of buttons on a cable by the aisle.
    px, pz = x + 1.9, -41.35
    k.tube((px, 1.34, pz), (px, y, pz), .012, 'rubber', n=6, caps=False)
    k.box((px - .05, 1.02, pz - .045), (px + .05, 1.34, pz + .045), 'yell', .015)
    for i, m in enumerate(('red', 'green', 'dark', 'dark')):
        k.tube((px, 1.29 - i * .07, pz - .05), (px, 1.29 - i * .07, pz - .04), .016, m, n=10)


# ---- the engine

def engine(k):
    """A hauler's thruster on its cradle: the hot nozzle to the door, the wheel of the intake to the table."""
    x0, _, z0, x1, _, z1 = BODY['fit_engine']
    cz, y = (z0 + z1) / 2, 1.72
    ring = lambda a, b, r, m, r2=None, n=40, caps=False, **o: k.tube((a, y, cz), (b, y, cz), r, m, n=n, r2=r2, caps=caps, **o)

    def inner(xs, rs, m, n=36):
        """The inside of a bell."""
        k.sheet([[(x, y + math.sin(math.tau * j / n) * r, cz + math.cos(math.tau * j / n) * r) for j in range(n + 1)] for x, r in zip(xs, rs)], m)

    X = [x0, x0 + .42, x0 + .90, x0 + 1.42, x0 + 1.92, x0 + 2.35]
    R = [1.30, 1.23, 1.09, .89, .67, .50]
    for a, b, p, q in zip(X, X[1:], R, R[1:]):
        ring(a, b, p, 'steel', q)
    for i in range(1, 11):
        f = i / 11 * (len(X) - 1)
        j, g = int(f), f % 1
        ring(X[j] + (X[j + 1] - X[j]) * g - .022, X[j] + (X[j + 1] - X[j]) * g + .022, R[j] + (R[j + 1] - R[j]) * g + .022, 'dark' if i % 3 else 'brass')
    inner(X, [r - .035 for r in R], 'heat')
    inner([x0 - .001, x0], [R[0] + .02, R[0] - .035], 'ora')
    ring(x0, x0 + .07, R[0] + .02, 'ora')
    # The bottom of the bell: rings of small hot points.
    c = X[-1]
    ring(c - .03, c + .02, .49, 'dark', caps=True)
    ring(c - .045, c - .02, .15, 'furnace', n=24, caps=True)
    for r, n in ((.27, 10), (.40, 16)):
        for j in range(n):
            a = math.tau * (j + .5 * (n > 10)) / n
            k.tube((c - .045, y + math.sin(a) * r, cz + math.cos(a) * r), (c - .025, y + math.sin(a) * r, cz + math.cos(a) * r), .034, 'furnace', n=10)
    k.area((c - .10, y, cz), (-1, 0, 0), .8, .8, HOT, 34, 165)
    k.cone((x0 + .2, y, cz), (x0 - 2, .8, cz), HOT, 9, 120, reach=4.5)
    # The chamber, the body with its covers, the casing of the turbine.
    ring(c, c + .50, .56, 'dark', .78)
    for i in range(4):
        ring(c + .08 + i * .11, c + .12 + i * .11, .62 + i * .05, 'brass', .64 + i * .05)
    b0, b1 = c + .50, c + 2.15
    ring(b0, b1, .94, 'dark')
    for i in range(3):
        p, q = b0 + .04 + i * .54, b0 + .55 + i * .54
        for j in range(8):
            a = math.tau * (j + .5) / 8
            if (i, j) in ((1, 1), (2, 6)):
                continue            # an open cover: the pipes under it
            k.obox(((p + q) / 2, y + math.sin(a) * .97, cz + math.cos(a) * .97), (q - p, .06, .72), 'pale' if (i + j) % 4 else 'enam', rx=math.pi / 2 - a, cut=.012)
    for q in (b0, b0 + .54, b0 + 1.08, b1 - .02):
        ring(q - .02, q + .03, 1.045, 'ora' if q == b0 + 1.08 else 'dark')
    for j, (a, rr, m) in enumerate(((.35, .055, 'brass'), (.62, .035, 'steel'), (2.35, .06, 'steel'), (2.62, .035, 'ora'), (3.5, .045, 'brass'), (5.6, .05, 'steel'), (5.9, .03, 'ora'))):
        u, v = y + math.sin(a) * 1.13, cz + math.cos(a) * 1.13
        k.run((c + .30, u, v), (b1 + .12, u, v), rr, m, .5, 'dark', n=12, dens=16)
        g, h = y + math.sin(a) * .66, cz + math.cos(a) * .66
        k.ball((c + .30, u, v), rr * 1.05, m, 10)
        k.tube((c + .30, u, v), (c + .22, g, h), rr, m, n=12, caps=False)
    t0, t1 = b1, b1 + 1.0
    ring(t0, t0 + .18, 1.02, 'dark', 1.18)
    ring(t0 + .18, t1, 1.18, 'enam')
    for q in (t0 + .18, t0 + .58, t1 - .04):
        ring(q - .03, q + .05, 1.26, 'dark', caps=False)
        inner([q - .031, q - .03], [1.18, 1.26][::-1], 'dark')
        for j in range(20):
            a = math.tau * j / 20
            k.tube((q - .055, y + math.sin(a) * 1.22, cz + math.cos(a) * 1.22), (q + .075, y + math.sin(a) * 1.22, cz + math.cos(a) * 1.22), .016, 'steel', n=6)
    for a in (.8, 2.3):
        k.obox((t0 + .38, y + math.sin(a) * 1.27, cz + math.cos(a) * 1.27), (.34, .20, .50), 'dark', rx=math.pi / 2 - a, cut=.02)
        k.obox((t0 + .38, y + math.sin(a) * 1.38, cz + math.cos(a) * 1.38), (.22, .03, .30), 'yell', rx=math.pi / 2 - a, cut=.01)
    # The intake: a lip, a smooth throat, the wheel in it (its blades turn, `wheel`).
    e0, e1 = t1, x1 - .05
    ring(e0, e1, 1.20, 'pale', 1.27)
    ring(e1 - .06, e1, 1.285, 'ora')
    inner([e0 - .10, e0 + .3, e1], [1.08, 1.13, 1.20], 'steel')
    P = [[(e1, y + math.sin(math.tau * j / 36) * r, cz + math.cos(math.tau * j / 36) * r) for j in range(37)] for r in (1.20, 1.285)]
    k.sheet(P, 'ora')
    ring(e0 - .16, e0 - .12, 1.10, 'dark', caps=True)
    for r in (.55, .86):
        for j in range(24):
            a = math.tau * j / 24
            k.tube((e0 - .12, y + math.sin(a) * r, cz + math.cos(a) * r), (e0 - .10, y + math.sin(a) * r, cz + math.cos(a) * r), .028, 'dim', n=8)
    k.area((e0 - .06, y, cz), (1, 0, 0), 1.5, 1.5, SEA, 9, 170)
    # Boxes and cables on its back, two eyes, the slings to the hook.
    for q, L, h, m in ((b0 + .10, .46, .20, 'dark'), (b0 + .66, .60, .26, 'yell'), (b0 + 1.36, .30, .16, 'dark')):
        k.box((q, y + .98, cz - .24), (q + L, y + 1.02 + h, cz + .24), m, .025)
        k.box((q + .05, y + 1.02 + h * .3, cz - .246), (q + .16, y + 1.02 + h * .6, cz - .235), 'amber' if m == 'dark' else 'green', 0)
    X5 = PLAN['crane']
    for q in (c + .62, t0 + .38):
        k.box((q - .05, y + (1.02 if q < b1 else 1.24), cz - .03), (q + .05, y + (1.30 if q < b1 else 1.40), cz + .03), 'yell', .012)
        for d in (-.02, .02):
            k.tube((q, y + (1.28 if q < b1 else 1.38), cz + d), (X5, 3.50, cz), .017, 'ora' if d < 0 else 'yell', n=6, caps=False)
    # The cradle: two yokes with rollers on a frame of yellow steel.
    for q in (b0 + .27, b0 + 1.35):
        k.box((q - .15, 0, cz - 1.72), (q + .15, .20, cz + 1.72), 'yell', .02)
        for s in (-1, 1):
            k.box((q - .11, .18, cz + s * 1.50 - .11), (q + .11, 1.30, cz + s * 1.50 + .11), 'yell', .02)
            k.box((q - .114, .24, cz + s * 1.50 - .114), (q + .114, .52, cz + s * 1.50 + .114), 'hazard', 0)
            k.bar((q, .22, cz + s * .70), (q, .98, cz + s * 1.42), .16, .13, 'yell', .015)
            a = math.radians(-90 + s * 34)
            u, v = y + math.sin(a) * 1.19, cz + math.cos(a) * 1.19
            k.tube((q - .16, u, v), (q + .16, u, v), .13, 'dark', n=18)
            k.tube((q - .19, u, v), (q + .19, u, v), .05, 'steel', n=12)
            k.bar((q, .20, v), (q, u, v), .20, .10, 'yell', .015)
        n = 9
        for i in range(n):
            a = math.radians(-90 + (i - (n - 1) / 2) * 15.5)
            k.obox((q, y + math.sin(a) * 1.46, cz + math.cos(a) * 1.46), (.20, .10, .42), 'yell', rx=math.pi / 2 - a, cut=.01)
    for s in (-1, 1):
        k.box((b0 - .5, .03, cz + s * 1.60 - .09), (b0 + 2.1, .17, cz + s * 1.60 + .09), 'yell', .015)
    # Lines from the chamber to a cabinet on wheels under the bell.
    bx = x0 + .55
    k.box((bx, .10, cz + .55), (bx + 1.05, .78, cz + 1.25), 'enam', .04)
    k.box((bx + .06, .16, cz + .54), (bx + .99, .60, cz + .56), 'dark', .01)
    k.box((bx - .004, .26, cz + .70), (bx + .01, .62, cz + 1.10), 'dull', 0)
    for i, m in enumerate(('amber', 'amber', 'green')):
        k.box((bx - .012, .52 - i * .09, cz + .76), (bx, .56 - i * .09, cz + .90 + .05 * i), m, 0)
    for u in (bx + .14, bx + .90):
        for s in (.62, 1.18):
            k.tube((u, .07, cz + s - .03), (u, .07, cz + s + .03), .07, 'dark', n=12)
    for i, m in enumerate(('ora', 'rubber', 'rubber')):
        s = cz + .74 + i * .17
        hose(k, [(bx + .8, .78, s), (bx + 1.0, 1.35 - i * .08, s + .1), (c + .1 + i * .08, .55, s + .25), (c + .36 + i * .10, y - .62, cz + .40 + i * .08)], .030 if i else .040, m, 14)


def pitch(rx, ry):
    """A turn about y first, then about x, as a quaternion."""
    ax, ay, az, aw = math.sin(rx / 2), 0, 0, math.cos(rx / 2)
    bx, by, bz, bw = 0, math.sin(ry / 2), 0, math.cos(ry / 2)
    return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)


def wheel(k):
    """The blades of the intake: a room of its own, for they turn."""
    x0, _, z0, x1, _, z1 = BODY['fit_engine']
    cz, y = (z0 + z1) / 2, 1.72
    x = x0 + 2.35 + 2.15 + 1.0 + .10
    me = len(k.rooms)
    k.room('wheel', 18, sun=0, eyes=k.rooms[0]['eyes'])
    n = 20
    for j in range(n):
        a = math.tau * j / n
        # Round its own length by 35 degrees, then to its place on the wheel.
        k._add(kitlib.BOX, 'steel', (x + .06, y + math.sin(a) * .70, cz + math.cos(a) * .70), (.006, .40, .12), pitch(math.pi / 2 - a, .61), 0)
    k.tube((x - .02, y, cz), (x + .14, y, cz), .30, 'upper', n=28)
    k.tube((x + .14, y, cz), (x + .42, y, cz), .30, 'pale', n=28, r2=.08)
    k.box((x + .20, y + .16, cz - .03), (x + .30, y + .26, cz + .03), 'ora', .01)
    k.rooms[me]['moving'] = True
    k.moving.append({'room': me, 'kind': 'spin', 'at': [round(x, 3), y, round(cz, 3)], 'axis': [1, 0, 0], 'speed': .35})


# ---- the machines

def mill(k, b, no, part):
    """A milling cell: green enamel, a cream door half open, a lit chamber with the spindle at work."""
    r = k.r
    x0, _, z0, x1, h, z1 = b
    f = z1                                          # its face, to the aisle
    k.box((x0 + .05, 0, z0 + .05), (x1 - .05, .13, f - .10), 'dark', .01)
    a, c = x0 + .42, x1 - 1.22                      # the window
    lo, hi = .92, 1.98
    k.box((x0, .13, z0), (x1, lo, f), 'enam', .05)
    k.box((x0, hi, z0), (x1, h - .08, f), 'enam', .06)
    k.box((x0, lo - .02, z0), (a, hi + .02, f), 'enam', .03)
    k.box((c, lo - .02, z0), (x1, hi + .02, f), 'enam', .03)
    k.box((x0 + .10, h - .10, z0 + .12), (x1 - .10, h, f - .16), 'dark', .02)
    k.box((x0 + .02, .30, f - .004), (x1 - .02, .36, f + .008), 'ora', 0)
    # The chamber.
    zb = z0 + .55
    k.box((a - .01, lo, zb - .02), (c + .01, hi, zb), 'steel', 0)
    for u in (a, c):
        k.box((u - .006, lo, zb), (u + .006, hi, f - .03), 'upper', 0)
    k.obox(((a + c) / 2, lo + .05, (zb + f) / 2), (c - a, .02, f - zb), 'steel', rx=.10, cut=0)
    k.box((a + .10, hi - .05, f - .30), (c - .10, hi - .03, f - .22), 'cold', 0)
    k.area(((a + c) / 2, hi - .07, f - .26), (0, -1, -.25), c - a - .3, .10, (.80, .95, 1), 9, 165)
    m = (a + c) / 2 + .12
    k.box((m - .52, lo + .10, zb + .45), (m + .52, lo + .22, zb + 1.05), 'dark', .01)         # the table with its slots
    for i in range(4):
        k.box((m - .52, lo + .215, zb + .53 + i * .13), (m + .52, lo + .224, zb + .56 + i * .13), 'steel', 0)
    k.box((m - .20, lo + .22, zb + .56), (m + .20, lo + .30, zb + .94), 'steel', .01)
    if part == 'wheel':
        k.tube((m, lo + .30, zb + .75), (m, lo + .40, zb + .75), .17, 'brass', n=28)
        k.tube((m, lo + .40, zb + .75), (m, lo + .46, zb + .75), .09, 'brass', n=20)
    else:
        k.box((m - .16, lo + .30, zb + .63), (m + .16, lo + .44, zb + .87), 'steel', .012)
        k.box((m - .10, lo + .44, zb + .68), (m + .02, lo + .50, zb + .82), 'steel', .01)
    k.box((m - .16, hi - .34, zb + .02), (m + .16, hi + .04, zb + .95), 'pale', .03)              # the head
    k.tube((m, hi - .48, zb + .75), (m, hi - .30, zb + .75), .085, 'dark', n=18)
    k.tube((m, hi - .56, zb + .75), (m, hi - .47, zb + .75), .045, 'steel', n=14)
    k.tube((m, lo + .50, zb + .75), (m, hi - .55, zb + .75), .012, 'steel', n=8)
    for s in (-1, 1):
        hose(k, [(m + s * .15, hi - .06, zb + .8), (m + s * .26, hi - .25, zb + .92), (m + s * .18, lo + .62, zb + .95), (m + s * .06, lo + .54, zb + .80)], .012, 'teal', 8)
    # The door: a cream frame round dark glass, pushed half aside; its rail.
    k.box((a - .10, hi + .02, f), (c + .10, hi + .09, f + .05), 'dark', .01)
    k.box((a - .10, lo - .09, f), (c + .10, lo - .02, f + .05), 'dark', .01)
    d0, d1 = a - .16, a + (c - a) * .36
    for p, q, u, v in ((d0, d1, lo - .02, lo + .10), (d0, d1, hi - .10, hi + .02), (d0, d0 + .12, lo + .10, hi - .10), (d1 - .12, d1, lo + .10, hi - .10)):
        k.box((p, u, f + .012), (q, v, f + .062), 'pale', .012)
    k.box((d0 + .11, lo + .09, f + .022), (d1 - .11, hi - .09, f + .036), 'dull', 0)
    k.tube((d1 - .06, lo + .28, f + .10), (d1 - .06, hi - .30, f + .10), .016, 'ora', n=10)
    for v in (lo + .30, hi - .32):
        k.box((d1 - .075, v - .015, f + .055), (d1 - .045, v + .015, f + .10), 'dark', .004)
    # The desk of the operator: a screen, keys, a red button, a lamp tower on the roof.
    F = Face(k, ((c + x1) / 2 + .02, 1.52, f + .055), 0, .12)
    F.box(-.46, .46, -.42, .40, -.05, .0, 'dark', .02)
    F.box(-.40, .40, -.02, .34, -.002, .006, 'scr', 0)
    for i in range(5):
        F.box(-.36, -.36 + r.uniform(.15, .42), .27 - i * .055, .295 - i * .055, .004, .009, 'cyan' if i else 'amber', 0)
    F.box(.12, .36, .05, .25, .004, .009, 'scr2', 0)
    for i in range(7):
        for j in range(3):
            F.box(-.38 + i * .075, -.32 + i * .075, -.12 - j * .075, -.065 - j * .075, .0, .012, r.choice(['steel', 'steel', 'pale', 'amber', 'green']), .003)
    F.box(.20, .36, -.30, -.10, -.002, .004, 'yell', 0)
    k.tube(F.p(.28, -.20, .0), F.p(.28, -.20, .04), .045, 'red2', n=16)
    k.box((c + .12, .98, f), (x1 - .10, 1.03, f + .20), 'dark', .012)
    k.word(f'СТАНОК {no}', ((a + c) / 2 + .35, hi + .24, f + .004), (0, 0, 1), .17, 1.3, '#f0e6c8')
    tx, tz = x1 - .30, f - .30
    k.tube((tx, h, tz), (tx, h + .16, tz), .016, 'steel', n=8, caps=False)
    for i, q in enumerate(('green', 'dark', 'dark') if no == 1 else ('dark', 'amber', 'dark')):
        k.tube((tx, h + .16 + i * .085, tz), (tx, h + .235 + i * .085, tz), .042, q, n=14)
    # On the roof the drum of tools and the box of the drive; ribbons of cable go up.
    k.tube((x0 + .75, h + .34, z0 + .70), (x0 + .75, h + .34, z0 + 1.02), .40, 'dark', n=28)
    for i in range(14):
        q = math.tau * i / 14
        k.tube((x0 + .75 + math.sin(q) * .33, h + .34 + math.cos(q) * .33, z0 + .98), (x0 + .75 + math.sin(q) * .33, h + .34 + math.cos(q) * .33, z0 + 1.10), .035, 'steel', n=8)
    k.box((x0 + 1.45, h, z0 + .40), (x0 + 2.45, h + .42, z0 + 1.35), 'enam', .05)
    for i in range(4):
        k.box((x0 + 1.55, h + .08 + i * .075, z0 + 1.345), (x0 + 2.35, h + .11 + i * .075, z0 + 1.362), 'dark', 0)
    k.box((x1 - 1.1, h, z0 + .30), (x1 - .85, LOW + 1.0, z0 + .42), 'dark', .02)
    # Behind: doors with louvres, where the shelves are.
    for i in range(3):
        p, q = x0 + .12 + (x1 - x0 - .24) * i / 3 + .01, x0 + .12 + (x1 - x0 - .24) * (i + 1) / 3 - .01
        k.box((p, .22, z0 - .022), (q, 1.90, z0 + .01), 'upper', .015)
        for j in range(6):
            k.box((p + .12, 1.42 + j * .06, z0 - .030), (q - .12, 1.455 + j * .06, z0 - .018), 'dark', 0)
        k.box((q - .10, .92, z0 - .045), (q - .06, 1.12, z0 - .02), 'ora', .006)
    # Chips fall out at the side into a cart.
    k.box((x0 - .20, .30, z0 + 1.35), (x0 + .02, .72, z0 + 2.05), 'dark', .03)


def booth(k):
    """A welding booth: orange strips before a white light, an arm at work inside, a hood that breathes in."""
    r = k.r
    x0, _, z0, x1, h, z1 = BODY['fit_booth']
    p = .12
    for x in (x0, x1 - p):
        for z in (z0, z1 - p):
            k.box((x, 0, z), (x + p, h - .30, z + p), 'yell', .012)
            k.box((x - .004, .02, z - .004), (x + p + .004, .34, z + p + .004), 'hazard', 0)
    k.box((x0 - .04, h - .34, z0 - .04), (x1 + .04, h - .18, z1 + .04), 'yell', .02)
    k.box((x0 + .10, h - .20, z0 + .10), (x1 - .10, h - .10, z1 - .10), 'dark', .02)
    k.box((x0 + .75, h - .12, z0 + .60), (x1 - .75, h + .16, z1 - .60), 'enam', .05)
    # Back and east side: panels with a dark pane.
    for i in range(3):
        a, b = x0 + p + (x1 - x0 - 2 * p) * i / 3 + .01, x0 + p + (x1 - x0 - 2 * p) * (i + 1) / 3 - .01
        k.box((a, .12, z0 + .03), (b, h - .36, z0 + .09), 'enam', .015)
        k.box((a + .16, 1.25, z0 + .015), (b - .16, 1.85, z0 + .032), 'dull', 0)
    for i in range(2):
        a, b = z0 + p + (z1 - z0 - 2 * p) * i / 2 + .01, z0 + p + (z1 - z0 - 2 * p) * (i + 1) / 2 - .01
        k.box((x1 - .09, .12, a), (x1 - .03, h - .36, b), 'enam', .015)
        k.box((x1 - .032, 1.25, a + .2), (x1 - .015, 1.85, b - .2), 'dull', 0)
    # The strips: a rail, bands of thick red film; on the south two of five steps stand open.
    def strips(axis, c, a, b):
        t, w = a, .19
        while t < b - .05:
            e = min(b, t + w)
            j = r.uniform(-.012, .012)
            q0, q1 = (c + j, c + j + .006)
            lo = .20 + r.uniform(0, .05)
            if axis == 'x':
                k.box((t, lo, q0), (e, h - .42, q1), 'film', 0)
            else:
                k.box((q0, lo, t), (q1, h - .42, e), 'film', 0)
            t += w - .022
        if axis == 'x':
            k.box((a, h - .44, c - .03), (b, h - .38, c + .03), 'dark', .006)
        else:
            k.box((c - .03, h - .44, a), (c + .03, h - .38, b), 'dark', .006)
    g0, g1 = PLAN['weld']['gap']
    strips('x', z1 - .06, x0 + p, g0)
    strips('x', z1 - .06, g1, x1 - p)
    strips('z', x0 + .06, z0 + p, z1 - p)
    k.box((x0 + p, h - .44, z1 - .09), (x1 - p, h - .38, z1 - .03), 'dark', .006)
    for i in range(6):
        k.box((g0 + .02 + i * .036, .22, z1 - .09), (g0 + .032 + i * .036, h - .43, z1 - .015), 'film', 0)
        k.box((g1 - .03 - i * .036, .22, z1 - .09), (g1 - .018 - i * .036, h - .43, z1 - .015), 'film', 0)
    # Inside: a turntable with a frame on it, the arm.
    cx, cz = (x0 + x1) / 2 + .10, (z0 + z1) / 2 - .10
    k.tube((cx, 0, cz), (cx, .62, cz), .34, 'dark', n=24)
    k.tube((cx, .62, cz), (cx, .70, cz), .72, 'steel', n=32)
    for a, b, c, d in ((-.5, -.3, .5, -.24), (-.5, .24, .5, .3), (-.5, -.3, -.44, .3), (.44, -.3, .5, .3)):
        k.box((cx + a, .70, cz + b), (cx + c, .78, cz + d), 'steel', .008)
    for a in (-.47, .47):
        for b in (-.27, .27):
            k.box((cx + a - .03, .78, cz + b - .03), (cx + a + .03, 1.12, cz + b + .03), 'steel', .006)
    k.box((cx - .5, 1.10, cz + .24), (cx + .5, 1.16, cz + .30), 'steel', .006)
    P = [(cx - 1.35, .55, cz - .55), (cx - 1.15, 1.45, cz - .45), (cx - .42, 1.78, cz - .02), (cx - .05, 1.42, cz + .20)]
    k.tube((P[0][0], 0, P[0][2]), P[0], .22, 'dark', n=20)
    k.ball(P[0], .20, 'yell', 16)
    for a, b, w in ((P[0], P[1], .20), (P[1], P[2], .15), (P[2], P[3], .10)):
        k.bar(a, b, w, w * .9, 'yell', .03)
    for q, rr in ((P[1], .15), (P[2], .11)):
        k.tube((q[0], q[1], q[2] - rr), (q[0], q[1], q[2] + rr), rr, 'dark', n=16)
    tip = tuple(PLAN['weld']['tip'])
    k.tube(P[3], tip, .022, 'brass', n=10)
    k.ball(tip, .028, 'cyan', 10)
    hose(k, [P[0], (cx - 1.5, 1.6, cz - .3), (cx - .7, 2.2, cz - .1), P[3]], .022, 'rubber', 14)
    k.area((cx + .05, 1.26, cz + .28), (0, 1, .4), .25, .25, (.70, .88, 1), 10, 178)
    k.area((cx, h - .24, cz), (0, -1, 0), 1.6, 1.2, (1, .86, .66), 24, 165)
    k.cone((cx, h - .40, cz), (cx, 0, cz + .5), 0xffb070, 10, 150, reach=4)
    # Its name on the beam.
    k.box((cx - .95, h - .33, z1 + .04), (cx + .95, h - .06, z1 + .10), 'dark', .02)
    k.word('СВАРКА', (cx, h - .195, z1 + .105), (0, 0, 1), .19, 1.7, '#ffb060', 1.4)
    k.box((x1 - .24, 2.02, z1 + .001), (x1 - .02, 2.24, z1 + .04), 'dark', .01)
    k.box((x1 - .20, 2.06, z1 + .036), (x1 - .06, 2.20, z1 + .046), 'duty', 0)


def maker(k, s, a, b):
    """The printer of parts: a cream column with a screen, a wide mouth lit from within, a tray that slides out."""
    r = k.r
    D = 1.0                                          # out of the wall
    m = a + 1.02
    s.box(a, b, 0, .16, -D + .06, .2, 'dark', .02)
    s.box(a, m, .16, 2.42, -D, .2, 'enam', .05)
    s.box(a + .07, m - .07, .95, 2.05, -D - .025, -D + .05, 'pale', .05)
    s.box(a + .14, m - .14, 1.42, 1.96, -D - .035, -D, 'dark', .02)
    s.box(a + .18, m - .18, 1.46, 1.92, -D - .040, -D - .01, 'scr', 0)
    for i in range(5):
        s.box(a + .22, a + .22 + r.uniform(.12, .38), 1.86 - i * .07, 1.885 - i * .07, -D - .044, -D - .03, 'cyan', 0)
    s.box(a + .22, a + .22 + .40, 1.49, 1.515, -D - .044, -D - .03, 'amber', 0)
    s.box(a + .16, m - .16, 1.10, 1.34, -D - .045, -D, 'ora', .025)
    for i in range(3):
        s.tube((a + .30 + i * .20, 1.22, -D - .06), (a + .30 + i * .20, 1.22, -D - .03), .045, ('green', 'dark', 'red2')[i], n=14)
    s.box(a + .1, m - .1, .30, .84, -D - .012, -D + .05, 'upper', .03)
    # The mouth: its frame, ribs inside, the light over the bed.
    s.box(m, b, 2.02, 2.42, -D, .2, 'enam', .05)
    s.box(m, b, .16, .72, -D, .2, 'enam', .04)
    s.box(b - .10, b, .70, 2.05, -D, .2, 'enam', .02)
    s.box(m, b - .1, .70, 2.05, .10, .14, 'dark', 0)
    s.box(m - .02, m + .05, .72, 2.02, -D + .02, .12, 'upper', 0)
    for i in range(9):
        t = m + .12 + (b - m - .3) * i / 8
        s.box(t - .025, t + .025, .74, 2.02, .02, .10, 'upper', .008)
    for t0, t1, y0, y1 in ((m - .02, b - .06, 1.96, 2.06), (m - .02, b - .06, .66, .76)):
        s.box(t0, t1, y0, y1, -D - .02, -D + .08, 'ora', .02)
    s.box(m + .12, b - .22, 1.985, 2.01, -.62, -.54, 'warm', 0)
    c = (m + b) / 2 - .03
    k.area(s.p(c, 1.97, -.56), (0, -1, 0), b - m - .4, .10, (1, .80, .50), 17, 165)
    k.cone(s.p(c, 1.9, -.7), s.p(c, .8, -1.3), WARM, 8, 130, reach=3.5)
    # The bed with its grid, out by two hands, a fence along its edge.
    s.box(m + .08, b - .14, .74, .80, -D - .0, .02, 'steel', .008)
    for i in range(8):
        t = m + .16 + (b - m - .38) * i / 7
        s.box(t - .004, t + .004, .80, .803, -D + .02, .0, 'dark', 0, faces=4)
    for i in range(4):
        s.box(m + .10, b - .16, .80, .803, -.86 + i * .24, -.852 + i * .24, 'dark', 0, faces=4)
    for i in range(7):
        t = m + .16 + (b - m - .38) * i / 7
        k.bar(s.p(t, .80, -D + .02), s.p(t + .28, .94, -D + .02), .020, .016, 'enam', .003)
        k.bar(s.p(t + .28, .80, -D + .02), s.p(t, .94, -D + .02), .020, .016, 'enam', .003)
    s.box(m + .10, b - .16, .935, .96, -D + .005, -D + .035, 'enam', .004)
    # What is being printed: a gear, a housing half done; the head on its beam.
    k.tube(s.p(c - .55, .80, -.42), s.p(c - .55, .92, -.42), .20, 'brass', n=30)
    for i in range(16):
        q = math.tau * i / 16
        x, _, z = s.p(c - .55, 0, -.42)
        k.obox((x + math.sin(q) * .215, .86, z + math.cos(q) * .215), (.035, .115, .05), 'brass', ry=q, cut=.004)
    k.tube(s.p(c - .55, .92, -.42), s.p(c - .55, .98, -.42), .08, 'brass', n=18)
    s.box(c + .18, c + .74, .80, .93, -.62, -.24, 'steel', .02)
    s.box(c + .26, c + .50, .93, 1.02, -.56, -.30, 'steel', .02)
    s.box(m + .05, b - .10, 1.66, 1.76, -.46, -.36, 'dark', .01)
    s.box(c + .30, c + .54, 1.40, 1.80, -.54, -.30, 'pale', .03)
    k.tube(s.p(c + .42, 1.10, -.42), s.p(c + .42, 1.42, -.42), .022, 'brass', n=10, r2=.05)
    k.ball(s.p(c + .42, 1.075, -.42), .018, 'furnace', 8)
    s.box(m + .15, b - .25, 2.13, 2.32, -D - .008, -D + .02, 'dark', .012)
    k.word('ПЕЧАТЬ ДЕТАЛЕЙ', s.p(c, 2.225, -D - .013), s.inward(), .15, 2.0, '#f0e6c8', .8)
    s.box(a + .14, a + .60, .40, .52, -D - .018, -D - .005, 'hazard', 0)


# ---- what stands on the floor

def table(k):
    """The fitters' table: a steel top the place lays its things on, two vices, drawers, boxes under it, tools on springs over it."""
    r = k.r
    x0, z0, x1, z1, h = PLAN['table']
    k.box((x0, h - .07, z0), (x1, h, z1), 'steel', .010)
    k.box((x0 - .012, h - .065, z0 - .012), (x1 + .012, h - .025, z1 + .012), 'ora', .006)
    for x in (x0 + .06, x1 - .16):
        for z in (z0 + .06, z1 - .16):
            k.box((x, 0, z), (x + .10, h - .07, z + .10), 'dark', .010)
    k.box((x0 + .08, .20, z0 + .08), (x1 - .08, .24, z1 - .08), 'dark', .006)
    for p, q in ((x0 + .20, x0 + .82), (x1 - .82, x1 - .20)):
        k.box((p, .30, z0 + .07), (q, h - .07, z1 - .07), 'enam', .012)
        for i in range(3):
            y = .32 + i * .17
            for z, s in ((z0 + .07, -1), (z1 - .07, 1)):
                k.box((p + .012, y, min(z, z + s * .018)), (q - .012, y + .155, max(z, z + s * .018)), 'pale', .006)
                k.box(((p + q) / 2 - .10, y + .105, min(z + s * .018, z + s * .034)), ((p + q) / 2 + .10, y + .125, max(z + s * .018, z + s * .034)), 'dark', .003)
    for x, L, y, m in ((x0 + .95, .42, .22, 'yell'), (x0 + 1.42, .36, .17, 'red2')):
        k.box((x, .24, z0 + .3), (x + L, .24 + y, z1 - .3), m, .02)
    # The vices: over the table's edge at two corners.
    for vx, vz, s in ((x0 + .24, z1 - .02, 1), (x1 - .26, z0 + .02, -1)):
        k.box((vx - .09, h, min(vz - s * .22, vz + s * .02)), (vx + .09, h + .05, max(vz - s * .22, vz + s * .02)), 'enam', .008)
        k.box((vx - .075, h + .05, min(vz - s * .10, vz - s * .02)), (vx + .075, h + .17, max(vz - s * .10, vz - s * .02)), 'enam', .012)
        k.box((vx - .075, h + .05, min(vz + s * .02, vz + s * .09)), (vx + .075, h + .17, max(vz + s * .02, vz + s * .09)), 'enam', .012)
        k.tube((vx, h + .09, vz + s * .09), (vx, h + .09, vz + s * .22), .016, 'steel', n=10)
        k.tube((vx - .10, h + .09, vz + s * .205), (vx + .10, h + .09, vz + s * .205), .007, 'steel', n=6)
    # A bar with lamps over it; tools hang on yellow coils.
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    y = 2.42
    k.box((x0 + .05, y, cz - .11), (x1 - .05, y + .07, cz + .11), 'enam', .015)
    k.box((x0 + .12, y - .018, cz - .07), (x1 - .12, y + .004, cz + .07), 'cold', 0)
    for x in (x0 + .3, x1 - .3):
        k.tube((x, y + .06, cz), (x, TOP - 1.2, cz), .014, 'steel', n=8, caps=False)
    k.area((cx, y - .03, cz), (0, -1, 0), x1 - x0 - .3, .12, COLD, 13, 150)
    for x in (x0 + .6, x1 - .6):
        k.cone((x, y - .06, cz), (x, 0, cz), COLD, 9, 130, reach=4)
    for i, (x, m) in enumerate(((x0 + .62, 'yell'), (cx + .10, 'ora'), (x1 - .5, 'yell'))):
        z = cz + (-.30, .32, -.30)[i]
        k.box((x - .05, y + .02, min(cz, z)), (x + .05, y + .06, max(cz, z)), 'dark', .005)
        n = 34
        q = [(x + math.sin(j * 1.05) * .035, y - .01 - j * .0125, z + math.cos(j * 1.05) * .035) for j in range(n)]
        for a, b in zip(q, q[1:]):
            k.tube(a, b, .0065, m, n=5, caps=False)
        e = q[-1]
        k.tube((x, e[1] - .24, z), (x, e[1], z), .028, ('dark', 'enam', 'dark')[i], n=12)
        k.box((x - .02, e[1] - .20, z - .02), (x + .10, e[1] - .15, z + .02), ('yell', 'dark', 'red2')[i], .008)
        k.tube((x, e[1] - .33, z), (x, e[1] - .24, z), .009, 'steel', n=6)
    # The stools.
    for x, z in PLAN['stools']:
        k.tube((x, .41, z), (x, .46, z), .19, 'seat', n=26)
        k.tube((x, .38, z), (x, .41, z), .15, 'dark', n=20)
        k.tube((x, .03, z), (x, .38, z), .028, 'steel', n=12, caps=False)
        for i in range(5):
            a = math.tau * i / 5
            k.bar((x, .07, z), (x + math.sin(a) * .21, .03, z + math.cos(a) * .21), .04, .025, 'dark', .006)
        k.loop(x, z, .16, .16, .07, .15, .17, .018, 'steel')


def probe(k):
    """The measuring machine: a slab of stone, a cream bridge, a thin finger over the part."""
    x0, _, z0, x1, h, z1 = BODY['fit_probe']
    k.box((x0 + .15, 0, z0 + .15), (x1 - .15, .30, z1 - .15), 'dark', .02)
    for x in (x0 + .10, x1 - .50):
        k.box((x, .06, z0 + .10), (x + .40, .56, z1 - .10), 'enam', .03)
    k.box((x0, .56, z0), (x1, .86, z1), 'stone', .015)
    k.box((x0 + .02, .555, z0 - .006), (x1 - .02, .60, z1 + .006), 'dark', 0)
    gx = x0 + 1.75
    for z in (z0 + .02, z1 - .30):
        k.box((gx - .16, .86, z), (gx + .16, 1.92, z + .28), 'pale', .05)
        k.box((gx - .22, .86, z - .02), (gx + .22, .98, z + .30), 'dark', .02)
    k.box((gx - .15, 1.80, z0 - .02), (gx + .15, 2.10, z1 + .02), 'pale', .05)
    k.box((gx - .155, 1.86, z0 + .1), (gx - .145, 1.90, z1 - .1), 'dim', 0)
    m = (z0 + z1) / 2 + .15
    k.box((gx - .36, 1.62, m - .20), (gx - .12, 2.28, m + .20), 'pale', .05)
    k.box((gx - .365, 1.98, m - .10), (gx - .355, 2.10, m + .10), 'dark', 0)
    k.box((gx - .368, 2.02, m - .06), (gx - .36, 2.05, m + .03), 'green', 0)
    k.tube((gx - .24, 1.34, m), (gx - .24, 1.62, m), .045, 'dark', n=14)
    k.tube((gx - .24, 1.12, m), (gx - .24, 1.34, m), .007, 'steel', n=6)
    k.ball((gx - .24, 1.115, m), .014, 'red', 8)
    # The part: a housing on two parallels.
    for z in (m - .16, m + .10):
        k.box((gx - .62, .86, z), (gx + .06, .90, z + .05), 'steel', .004)
    k.box((gx - .58, .90, m - .20), (gx + .02, 1.02, m + .20), 'brass', .02)
    k.tube((gx - .42, 1.02, m), (gx - .42, 1.09, m), .10, 'brass', n=22)
    k.tube((gx - .12, 1.02, m), (gx - .12, 1.06, m), .07, 'brass', n=18)
    # Its screen on an arm.
    k.box((x0 + .12, .86, z1 - .34), (x0 + .28, .90, z1 - .10), 'dark', .01)
    k.tube((x0 + .20, .90, z1 - .22), (x0 + .20, 1.36, z1 - .22), .022, 'steel', n=10)
    F = Face(k, (x0 + .16, 1.50, z1 - .16), -math.pi / 2 + .5, .06)
    F.box(-.30, .30, -.19, .19, -.035, -.002, 'dark', .012)
    F.box(-.28, .28, -.17, .17, -.004, .002, 'scr', 0)
    for i in range(6):
        F.box(-.24, -.24 + (.30, .22, .34, .18, .27, .12)[i], .11 - i * .045, .13 - i * .045, .001, .005, 'green' if i != 3 else 'amber', 0)
    k.area((gx - .4, 2.40, m + .1), (0, -1, 0), 1.6, .5, COLD, 7, 140)


def things(k):
    """A red chest of drawers on wheels, gas bottles behind a chain, the cart for chips."""
    r = k.r
    x0, _, z0, x1, h, z1 = BODY['fit_chest']
    for x in (x0 + .10, x1 - .10):
        for z in (z0 + .14, z1 - .14):
            k.tube((x - .02, .07, z), (x + .02, .07, z), .07, 'dark', n=12)
    k.box((x0 + .02, .13, z0), (x1, .97, z1), 'red2', .025)
    for i, (a, b) in enumerate(((.16, .36), (.37, .54), (.55, .68), (.69, .79), (.80, .90))):
        o = .26 if i == 2 else 0                   # one stands open
        k.box((x0 - o, a, z0 + .04), (x0 + .03, b - .01, z1 - .04), 'red2', .010)
        k.box((x0 - o - .022, b - .055, z0 + .20), (x0 - o + .002, b - .035, z1 - .20), 'steel', .005)
        if o:
            k.box((x0 - o + .02, a + .01, z0 + .06), (x0 + .02, a + .06, z1 - .06), 'dark', 0)
            for j in range(9):
                k.box((x0 - .20, a + .06, z0 + .14 + j * .125), (x0 - .04, a + .085, z0 + .17 + j * .125), 'steel', .003)
    k.box((x0 + .03, .97, z0 + .02), (x1 - .02, 1.0, z1 - .02), 'dark', .008)
    for q, L, m, t in ((z0 + .10, .34, 'yell', .16), (z0 + .62, .20, 'dark', .09), (z0 + .92, .30, 'enam', .12)):
        k.box((x0 + .14, 1.0, q), (x1 - .16, 1.0 + t, q + L), m, .015)
    k.tube((x1 + .03, .80, z0 + .1), (x1 + .03, .80, z1 - .1), .015, 'steel', n=8)
    # Gas: seven bottles, a rail, a sign.
    x0, _, z0, x1, h, z1 = BODY['fit_gas']
    n = k.side('-z')
    k.box((x0, 0, z0), (x1, .10, z1), 'dark', .012)
    k.box((x0 - .004, .02, z1 - .02), (x1 + .004, .085, z1 + .006), 'hazard', 0)
    for i in range(7):
        x = x0 + .20 + i * .368
        m, H = (('enam', 1.42), ('enam', 1.42), ('red2', 1.30), ('pale', 1.46), ('pale', 1.46), ('yell', 1.22), ('red2', 1.30))[i]
        zz = z0 + .42 + r.uniform(-.03, .03)
        k.tube((x, .10, zz), (x, H, zz), .145, m, n=20)
        k.ball((x, H, zz), (.145, .12, .145), m, 18)
        k.tube((x, H + .08, zz), (x, H + .20, zz), .030, 'brass', n=10)
        k.tube((x - .06, H + .17, zz), (x + .06, H + .17, zz), .016, 'steel', n=8)
        k.tube((x, H - .36, zz), (x, H - .30, zz), .147, 'white2' if m != 'pale' else 'dark', n=20, caps=False)
    for y in (.62, 1.06):
        k.box((x0 + .02, y, z1 - .05), (x1 - .02, y + .05, z1 - .02), 'yell', .008)
        for x in (x0 + .02, x1 - .06):
            k.box((x, y, z0), (x + .04, y + .05, z1 - .02), 'yell', .006)
    for x in (x0 + .02, (x0 + x1) / 2 - .02, x1 - .06):
        k.box((x, .10, z1 - .052), (x + .04, 1.11, z1 - .018), 'yell', .006)
    # Chips: a tipping cart with curls of metal.
    x0, _, z0, x1, h, z1 = BODY['fit_bin']
    for x in (x0 + .18, x1 - .18):
        k.tube((x - .03, .10, z0 + .2), (x + .03, .10, z0 + .2), .10, 'dark', n=14)
        k.tube((x - .03, .10, z1 - .2), (x + .03, .10, z1 - .2), .10, 'dark', n=14)
    k.box((x0 + .04, .18, z0 + .04), (x1 - .04, .24, z1 - .04), 'dark', .01)
    for a, b in (((x0, .24, z0), (x0 + .04, .90, z1)), ((x1 - .04, .24, z0), (x1, .90, z1)), ((x0, .24, z0), (x1, .90, z0 + .04)), ((x0, .24, z1 - .04), (x1, .90, z1))):
        k.box(a, b, 'yell', .010)
    k.box((x0 + .03, .30, z0 + .03), (x1 - .03, .74, z1 - .03), 'dark', 0)
    for i in range(70):
        a, b = r.uniform(0, math.tau), r.uniform(.2, 1.2)
        p = (r.uniform(x0 + .10, x1 - .10), r.uniform(.74, .86), r.uniform(z0 + .10, z1 - .10))
        L = r.uniform(.08, .20)
        k.bar(p, (p[0] + math.cos(a) * L, p[1] + L * .3 * math.sin(b), p[2] + math.sin(a) * L), .018, .004, r.choice(['steel', 'steel', 'brass']), 0)


# ---- the floor, the roof, the lamps

def floor(k):
    k.box((X0 - .3, -.45, Z0 - .3), (X1 + .3, -.32, Z1 + .3), 'dark', 0, dens=2)
    holes = [(38.9, -46.62, 49.6, -46.34), (52.6, -46.62, 63.2, -46.34), (50.0, -41.5, 50.3, -36.5)]
    xs = sorted({X0 - .26, X1 + .26, 38.9, 49.6, 52.6, 63.2, 50.0, 50.3, *(FRAMES[0] + i * 3.2 for i in range(-1, 9))})
    zs = sorted({Z0 - .26, Z1 + .26, -46.62, -46.34, -41.5, -36.5, *(Z0 + 2.6 * i for i in range(1, 8))})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            m, n = (a + b) / 2, (c + d) / 2
            if any(h[0] < m < h[2] and h[1] < n < h[3] for h in holes) or b - a < .02 or d - c < .02:
                continue
            k.box((a + .004, -.05, c + .004), (b - .004, 0, d - .004), 'plate', 0)
    for h in holes:
        k.channel(h, 'dim', 3, SEA)
    # The way from the hall to the bench, painted; places for the machines.
    for z in (-46.05, -41.95):
        for a, b in ((36.2, 50.0), (50.6, 63.4)):
            k.box((a, -.01, z - .045), (b, .0035, z + .045), 'yell', 0, faces=4)
    for b, g in ((BODY['fit_engine'], .30), (BODY['fit_mill_1'], .22), (BODY['fit_mill_2'], .22), (BODY['fit_booth'], .22)):
        x0, _, z0, x1, _, z1 = b
        for p, q, u, v in ((x0 - g, x1 + g, z0 - g, z0 - g + .07), (x0 - g, x1 + g, z1 + g - .07, z1 + g), (x0 - g, x0 - g + .07, z0 - g + .07, z1 + g - .07), (x1 + g - .07, x1 + g, z0 - g + .07, z1 + g - .07)):
            k.box((p, -.01, u), (q, .0055, v), 'hazard' if b is BODY['fit_engine'] else 'line', 0, faces=4)
    k.word('СЛЕСАРНАЯ', (37.7, .010, -44.0), 'T', .62, 3.6, '#a79a63', yaw=90)
    k.word('НЕ СТОЯТЬ ПОД ГРУЗОМ', (45.6, .010, -42.55), 'T', .30, 4.4, '#8a8f78')
    # Rubber before the machines and the bench.
    for x0, z0, x1, z1 in ((42.0, -46.92, 45.0, -46.70), (48.8, -46.92, 51.8, -46.70), (66.5, -46.9, 67.75, -43.1), (55.0, -52.95, 57.0, -52.2)):
        k.box((x0, -.01, z0), (x1, .011, z1), 'mat', .004)


def above(k):
    n, s, w, e = (k.side(q) for q in ('-z', '+z', '-x', '+x'))
    k.ring(n, X0 + DW - .02, X1 - DE + .02, d1=-DN, cove=False)
    k.ring(s, X0 + DW - .02, X1 - DE + .02, d1=-DN, cove=False)
    k.ring(w, Z0 - .2, Z1 + .2, d1=-DW, cove=False)
    k.ring(e, Z0 - .2, Z1 + .2, d1=-DE, cove=False)
    for v, a, b in ((n, X0 - .35, PLAN['doors']['range'][0] - .02), (n, PLAN['doors']['range'][1] + .02, X1 + .35), (s, X0 - .35, PLAN['doors']['crew'][0] - .02), (s, PLAN['doors']['crew'][1] + .02, X1 + .35), (w, Z0 - .35, PLAN['doors']['hall'][0] - .02), (w, PLAN['doors']['hall'][1] + .02, Z1 + .35), (e, Z0 - .35, PLAN['window'][0] - .02), (e, PLAN['window'][1] + .02, Z1 + .35)):
        k.back(v, a, b)
    for v, (a, b) in ((n, PLAN['doors']['range']), (s, PLAN['doors']['crew']), (w, PLAN['doors']['hall'])):
        k.back(v, a - .1, b + .1, 2.62)
    a, b, y0, y1 = PLAN['window']
    k.back(e, a - .1, b + .1, -.05, y0 - .06)
    # The high walls stand on the edge of the low ceiling: pipes, panels, a band of frosted glass in the south.
    hi = 3.50
    x0, x1, z0, z1 = X0 + DW - .17, X1 - DE + .17, Z0 + DN - .17, Z1 - DN + .17
    xs = [x0 - .2, *FRAMES, x1 + .2]
    for v, d in ((n, -DN + .24), (s, -DN + .24)):
        v.box(x0 - .3, x1 + .3, hi - .1, TOP + .1, d + .10, d + .14, 'dark', 0, dens=.6)
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            if v is s and 1 <= i <= 3:
                glass(k, v, a + .22, b - .22, 3.72, 4.74, d)
                v.box(a + .03, b - .03, 4.86, 5.90, d - .02, d + .1, 'wall', .03)
                v.box(a + .03, b - .03, 5.93, TOP, d, d + .1, 'upper', .03)
                continue
            m = max(1, round((b - a) / 2.2))
            for j in range(m):
                p, q = a + (b - a) * j / m + .012, a + (b - a) * (j + 1) / m - .012
                v.box(p, q, hi, 4.40, d, d + .1, 'upper', .03)
                v.box(p, q, 4.43, 5.60, d - .02, d + .1, 'wall' if (i + j) % 3 else 'upper', .03)
                v.box(p, q, 5.63, TOP, d, d + .1, 'upper', .03)
    for v, a, b, D in ((w, z0, z1, DW), (e, z0, z1, DE)):
        d = -D + .24
        v.box(a - .3, b + .3, hi - .1, TOP + .1, d + .10, d + .14, 'dark', 0, dens=.6)
        m = 6
        for j in range(m):
            p, q = a + (b - a) * j / m + .012, a + (b - a) * (j + 1) / m - .012
            v.box(p, q, hi, 4.40, d, d + .1, 'upper', .03)
            v.box(p, q, 4.43, 5.60, d - .02, d + .1, 'wall' if j % 3 else 'upper', .03)
            v.box(p, q, 5.63, TOP, d, d + .1, 'upper', .03)
    # Letters on the far wall, a sign of red light on the north one.
    k.word('СЕВЕР', e.p(-43.6, 5.02, -DE + .205), e.inward(), .86, 6.0, '#e8dfc2')
    neon(k, n, 50.6, 3.98, -3.60)
    # The roof: plates between the frames, purlins, ducts.
    k.box((x0 - .3, TOP, z0 - .3), (x1 + .3, TOP + .1, z1 + .3), 'dark', 0, dens=3)
    for j in range(6):
        z = z0 + (z1 - z0) * (j + .5) / 6
        k.box((x0, TOP - .10, z - .05), (x1, TOP, z + .05), 'upper', .01)
    y = 5.52
    k.run((x0 - .2, y, z0 + 1.55), (x1 + .2, y, z0 + 1.55), .36, 'steel', 2.2, 'dark', n=26)
    k.run((x0 - .2, 3.86, z0 + .22), (x1 + .2, 3.86, z0 + .22), .11, 'pale', 2.2, 'dark', n=14)
    k.run((x0 - .2, 4.14, z0 + .18), (x1 + .2, 4.14, z0 + .18), .07, 'ora', 2.2, 'dark', n=12)
    k.run((x0 - .2, 5.62, z1 - .20), (x1 + .2, 5.62, z1 - .20), .13, 'steel', 2.2, 'dark', n=14)
    k.run((x0 - .2, 5.30, z1 - .16), (x1 + .2, 5.30, z1 - .16), .08, 'ora', 2.2, 'dark', n=12)
    k.tray('x', z0 + .70, x0, x1, 3.62, .20, 6)
    # Branches of the duct down to the machines and the booth.
    b = BODY['fit_booth']
    for x, z, h, r in (((b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[4] + .10, .26), (BODY['fit_mill_1'][0] + 1.95, BODY['fit_mill_1'][2] + .88, 2.86, .17), (BODY['fit_mill_2'][0] + 1.95, BODY['fit_mill_2'][2] + .88, 2.86, .17)):
        zz = z0 + 1.55
        k.run((x, h, z), (x, y - .05 if abs(z - zz) < .2 else y - .6, z), r, 'steel', 1.1, 'dark', n=18)
        if abs(z - zz) >= .2:
            k.ball((x, y - .6, z), r * 1.02, 'steel', 18)
            k.tube((x, y - .6, z), (x, y - .1, zz), r, 'steel', n=18, caps=False)
        k.tube((x, h - .10, z), (x, h + .04, z), r * 1.5, 'dark', n=18, r2=r * 1.05)


def glass(k, w, a, b, y0, y1, d):
    """A band of frosted panes, an office behind it."""
    w.box(a - .2, b + .2, y0 - .08, y0, d - .05, d + .1, 'dark', .01)
    w.box(a - .2, b + .2, y1, y1 + .08, d - .05, d + .1, 'dark', .01)
    for t in (a - .11, b + .11):
        w.box(t - .1, t + .1, y0, y1, d - .03, d + .1, 'dark', .01)
    n = 5
    for i in range(n):
        p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        w.box(p + .02, q - .02, y0, y1, d + .03, d + .05, 'back' if i != 3 else 'dull', 0)
        if i:
            w.box(p - .03, p + .03, y0, y1, d - .02, d + .06, 'dark', .006)
    k.area(w.p((a + b) / 2, (y0 + y1) / 2, d - .06), tuple(np.add(w.inward(), (0, -.55, 0))), b - a, y1 - y0, SEA, 15, 170)


def neon(k, w, t, y, d):
    """The mark of the works: a needle that points north in a hexagon, its name beside it."""
    P = [(t - 2.45 + math.sin(math.tau * i / 6) * .54, y + math.cos(math.tau * i / 6) * .54) for i in range(7)]
    for (a, b), (c, e) in zip(P, P[1:]):
        k.tube(w.p(a, b, d - .10), w.p(c, e, d - .10), .030, 'neon', n=10)
        k.tube(w.p(a, b, d - .10), w.p(a, b, d + .02), .014, 'dark', n=6, caps=False)
    x = t - 2.45
    for a, b, m in (((x, y + .37), (x - .13, y), 'neon'), ((x, y + .37), (x + .13, y), 'neon'), ((x - .13, y), (x, y - .37), 'signw'), ((x + .13, y), (x, y - .37), 'signw'), ((x - .13, y), (x + .13, y), 'neon')):
        k.tube(w.p(*a, d - .10), w.p(*b, d - .10), .022, m, n=10)
    w.box(t - 1.55, t + 2.95, y - .50, y - .445, d - .09, d - .03, 'neon', 0)
    w.box(t - 1.62, t + 3.02, y - .38, y + .50, d - .03, d + .02, 'dark', .02)
    w.box(t - 3.2, t + 3.02, y + .52, y + .60, d - .05, d + .05, 'enam', .01)
    for q in (t - 3.1, t - 1.0, t + 2.9):
        w.box(q - .03, q + .03, y + .58, 5.30, d - .03, d + .03, 'dark', .006)
    k.word('МЕХЦЕХ', w.p(t + .70, y + .06, d - .036), w.inward(), .70, 4.3, '#ff6a3c', 2.2)
    k.area(w.p(t - 2.45, y, d - .16), tuple(np.add(w.inward(), (0, -.2, 0))), .95, .95, (1, .20, .06), 11, 175)
    k.area(w.p(t + .70, y - .10, d - .16), tuple(np.add(w.inward(), (0, -.3, 0))), 4.2, .9, (1, .24, .08), 15, 175)
    # And back, on the pipes behind it.
    k.area(w.p(t - .2, y, d + .10), tuple(np.negative(w.inward())), 5.6, .7, (1, .22, .07), 7, 175)


def bell(k, x, z, y, power, color=WARM):
    """A works lamp: an enamel shade on a rod, a white disc under it."""
    k.tube((x, y + .42, z), (x, TOP - .1, z), .016, 'steel', n=8, caps=False)
    k.tube((x, y + .26, z), (x, y + .44, z), .10, 'dark', n=16)
    k.tube((x, y, z), (x, y + .28, z), .40, 'enam', n=28, r2=.13, caps=False)
    k.tube((x, y - .03, z), (x, y + .02, z), .415, 'yell', n=28, caps=False)
    k.tube((x, y + .02, z), (x, y + .05, z), .37, 'warm', n=28)
    k.spot((x, y - .04, z), (x, 0, z), color, power, angle=92, soft=.8, reach=9, air=.30)


def lamps(k):
    y = 5.72
    for x, z, p in ((43.7, -44.1, 78), (50.6, -44.1, 78), (57.2, -44.1, 74), (63.2, -44.4, 74), (57.0, -38.4, 70), (63.6, -49.0, 60)):
        bell(k, x, z, y, p)
    n, s = k.side('-z'), k.side('+z')
    k.down(n, 38.0, -1.5, WARM, 10, 'warm', angle=92)
    k.down(n, 52.4, -1.6, COLD, 9, 'cold', angle=92)
    k.down(n, 65.9, -1.7, WARM, 10, 'warm', angle=92)
    k.down(s, 52.0, -1.6, COLD, 10, 'cold', angle=92)
    k.down(s, 64.6, -1.5, WARM, 9, 'warm', angle=92)
    k.down(k.side('-x'), -44.0, -1.4, COLD, 10, 'cold', angle=92)


def main():
    k = Works('fitters', 61, ROOM, {'dark': (.030, .036, .036), 'upper': (.056, .082, .074), 'wall': (.155, .182, .168), 'pale': (.52, .485, .39), 'plate': (.068, .074, .071), 'ora': (.41, .110, .028),
                                    'cold': (.88, 1, .93), 'dim': (.30, .86, .66), 'back': (.20, .56, .46), 'steel': (.25, .26, .26), 'mat': (.020, .027, .025)})
    walk = grid(ROOM, 1.9, (1.65,), .5) + grid(ROOM, 3.3, (1.1,), .6)
    walk = [p for p in walk if not any(b[0] - .1 < p[0] < b[3] + .1 and p[1] < b[4] + .1 and b[2] - .1 < p[2] < b[5] + .1 for b in BODY.values())]
    walk += [(33.6, 1.65, -44.0), (31.0, 1.65, -43.6), (38.0, 1.65, -55.4), (52.0, 1.65, -31.6), (71.0, 1.65, -36.0), (72.5, 1.65, -37.5)]
    k.room('fitters', 30, sun=0, eyes=walk)
    floor(k)
    north(k)
    south(k)
    west(k)
    east(k)
    engine(k)
    mill(k, BODY['fit_mill_1'], 1, 'wheel')
    mill(k, BODY['fit_mill_2'], 2, 'block')
    booth(k)
    table(k)
    probe(k)
    things(k)
    lamps(k)
    x0, z0, x1, z1, _ = PLAN['table']
    flat = [[b[0], b[2], b[3], b[5]] for b in BODY.values()] + [[x0, z0, x1, z1], [67.9, -47.12, 69, -42.9], [54.6, -54, 57.4, -53.1], *([a, -54, b, -53.4] for a, b in PLAN['shelves']), [37.7, -33.52, 41.2, -33]]
    k.specks(ROOM, flat, step=2.2)
    q = PLAN['lockers']
    for p in ((68.4, 1.45, PLAN['terminal']), (68.5, 1.2, -46.5), (68.4, 1.15, -45.0), (68.4, 1.15, -43.6), (68.7, 1.8, -44.6), (67.7, .5, -45.0), (56.0, 1.15, -53.4), (56.0, 1.8, -53.55), (56.0, .5, -52.9), (35.4, 1.05, PLAN['sink']), (35.3, 1.45, PLAN['radio']), (PLAN['fire'], .95, -33.35), (PLAN['switches'][0], 1.23, -53.75), (PLAN['switches'][1], 1.23, -33.25), (PLAN['note'], 1.45, -33.2), (39.4, 1.2, -33.75), (39.4, 1.8, -33.8), (39.4, .4, -33.8), (52.0, 1.05, -44.0), (51.0, 1.05, -44.0), (53.0, 1.05, -44.0), *(((a + b) / 2 + d, 1.18, -53.7) for a, b in PLAN['shelves'] for d in (-1.0, 0, 1.0))):
        k.probe(p)
    k.room('over', 13, sun=0, eyes=walk)
    frames(k)
    crane(k)
    above(k)
    wheel(k)
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(3072, 3072)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
