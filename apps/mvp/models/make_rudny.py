"""The mining outpost «Рудный-7» from outside, built by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_rudny.py -- apps/mvp/models

Writes rudny.glb in the outpost's own frame, y 0 = the ground, the pad to +z.
The yard one fights in is a slot between working machines: `rudny_yard` is
what stands within a few steps (the modules' fronts, the crusher and its bins,
the freight, the conveyor and the pipe bridge overhead, the crates that stop a
bolt), `rudny_far` the headframe, the ore galleries, the tanks and what stands
round the pad. The volumes are `outside` and `covers` in post.json, the same
that gen-places.mjs makes the colliders from: nothing here sticks out of them
at a person's height. No outside assets, no pictures.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_models import save, start  # noqa: E402
from make_masses import roof  # noqa: E402
from make_works import bays  # noqa: E402
from make_town import Works as Base, heap  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(HERE, 'post.json'), encoding='utf8'))
OUT = PLAN['outside']
HALF = math.pi / 2


class Works(Base):
    def sides(self, b, make, which='+x-x+z-z', skin=.35):
        """make(L, H) builds a wall facing +z round the origin, from -L to L; it is set on the sides of the box b, `skin` inside it."""
        x0, y0, z0, x1, y1, z1 = b
        cx, cz, W, D = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2
        for s, x, z, yaw, L in (('+z', cx, z1 - skin, 0, W), ('-z', cx, z0 + skin, math.pi, W), ('+x', x1 - skin, cz, HALF, D), ('-x', x0 + skin, cz, -HALF, D)):
            if s in which:
                self.at(x, z, yaw, lambda: make(L, y1 - y0), y0)

    def body(self, b, mat='m_hull', skin=.35, lid=True):
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0 + skin, y0, z0 + skin), (x1 - skin, y1 - .3, z1 - skin), mat)
        if lid:
            self.box((x0 + .05, y1 - .5, z0 + .05), (x1 - .05, y1 - .1, z1 - .05), 'm_dark', .1)

    def skin(self, L, H, pick='pplhvds', step=2.2, lamps=.5, foot='m_paint'):
        """A wall one walks along: a kerb, plates of two heights, louvres, pipes, hatches, meters, a line of light."""
        r = self.r
        self.box((-L + .06, 0, 0), (L - .06, .34, .3), foot)
        self.box((-L + .06, H - .62, 0), (L - .06, H - .5, .26), 'm_steel')
        n = max(1, round(2 * L / step))
        w = 2 * L / n
        for i in range(n):
            a, b = -L + i * w + .07, -L + (i + 1) * w - .07
            k = r.choice(pick)
            top = min(H - .68, 2.9)
            if k == 'p':
                self.box((a, .4, 0), (b, 1.36, r.choice([.14, .2, .26])), r.choice(['m_pale', 'm_hull', 'm_pale']), .04)
                self.box((a, 1.42, 0), (b, top, r.choice([.1, .16])), r.choice(['m_pale', 'm_pale', 'm_hull']), .04)
                self.box((a + .12, 1.5, 0), (a + .22, 1.9, .3), 'm_dark')
            elif k == 'l':
                self.box((a, .4, 0), (b, top, .06), 'm_dark')
                for q in range(int((top - .7) / .22)):
                    self.box((a + .1, .55 + q * .22, .04), (b - .1, .65 + q * .22, .24), 'm_steel')
                self.box((a, .4, 0), (a + .09, top, .28), 'm_hull')
                self.box((b - .09, .4, 0), (b, top, .28), 'm_hull')
            elif k == 'h':
                self.box((a, .4, 0), (b, top, .1), 'm_hull')
                self.box((a + .3, .45, 0), (b - .3, 2.35, .2), 'm_steel', .08)
                self.box((a + .5, 1.2, 0), (a + .62, 1.6, .3), 'm_paint')
                self.box((a + .5, 2.45, 0), (b - .5, 2.55, .24), 'm_lamp')
            elif k == 'v':
                self.box((a, .4, 0), (b, top, .05), 'm_dark')
                m = int((b - a) / .36)
                for q in range(m):
                    x = a + (q + .5) * (b - a) / m
                    self.tube((x, .4, .15), (x, top, .15), .1, ('m_bronze', 'm_steel', 'm_paint', 'm_steel', 'm_pale')[(q + i) % 5], 7)
                for y in (.9, 2.1):
                    self.box((a, y, 0), (b, y + .12, .28), 'm_dark')
            elif k == 'd':
                self.box((a, .4, 0), (b, top, .08), 'm_hull')
                self.box((a + .15, .8, 0), (a + (b - a) * .5, 2.0, .28), 'm_pale', .04)
                self.box((a + .28, 1.45, .28), (a + (b - a) * .5 - .13, 1.85, .3), 'm_cold')
                self.box((a + (b - a) * .56, .6, 0), (b - .12, 1.3, .24), 'm_dark', .03)
                self.box((a + (b - a) * .56, 1.4, 0), (b - .12, 2.2, .2), 'm_steel', .03)
            else:
                self.box((a, .4, 0), (b, top, .12), 'm_pale', .04)
                self.box((a + .1, 1.0, 0), (b - .1, 1.12, .3), 'm_dark')
                self.box((a + .1, 1.9, 0), (b - .1, 1.98, .2), 'm_steel')
            if r.random() < lamps:
                self.box((a + .1, top + .06, 0), (b - .1, top + .14, .22), 'm_lamp' if r.random() < .7 else 'm_cold')
        # Above a person: bigger parts.
        if H > 4.4:
            self.post = 1
            y = 3.3
            m = max(1, round(2 * L / 5))
            for i in range(m):
                a, b = -L + 2 * L * i / m + .1, -L + 2 * L * (i + 1) / m - .1
                k = r.random()
                if k < .4:
                    self.box((a, y, 0), (b, H - .7, r.choice([.1, .22])), r.choice(['m_pale', 'm_hull', 'm_hull']), .08)
                elif k < .7:
                    self.box((a, y, 0), (b, H - .7, .05), 'm_dark')
                    for q in range(int((H - 1 - y) / .5)):
                        self.box((a + .2, y + .15 + q * .5, .04), (b - .2, y + .4 + q * .5, .3), 'm_steel')
                else:
                    for q in range(max(1, int((H - 1 - y) / .7))):
                        self.tube((a, y + .4 + q * .7, .12), (b, y + .4 + q * .7, .12), .2, r.choice(['m_steel', 'm_bronze', 'm_pale', 'm_paint']), 9)
        for i in range(m0 := max(1, round(2 * L / 5)) + 1):
            x = -L + .16 + (2 * L - .32) * i / (m0 - 1)
            self.box((x - .16, 0, 0), (x + .16, H - .1, .34), 'm_dark')
            if i % 2 == 0 and H > 2.6:
                self.box((x - .04, .9, .34), (x + .04, 2.1, .35), 'm_cold')

    def ladder(self, x, z, h, y=0.0):
        for s in (-.25, .25):
            self.box((x + s - .03, y, z - .03), (x + s + .03, y + h, z + .03), 'm_steel')
        for i in range(int(h / .32)):
            self.box((x - .25, y + .2 + i * .32, z - .02), (x + .25, y + .24 + i * .32, z + .02), 'm_steel')

    def rail(self, a, b, y):
        """A handrail from a to b (x, z)."""
        L = math.dist(a, b)
        n = max(1, round(L / 1.8))
        for i in range(n + 1):
            x, z = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
            self.tube((x, y, z), (x, y + 1.05, z), .035, 'm_dark', 5)
        for h, r_ in ((1.05, .04), (.55, .025)):
            self.tube((a[0], y + h, a[1]), (b[0], y + h, b[1]), r_, 'm_paint' if h > 1 else 'm_steel', 5)

    def crate(self, b, mat):
        """A freight crate that stops a bolt: ribs, corners, straps, a lit label."""
        x0, y0, z0, x1, y1, z1 = b
        self.box((x0 + .05, y0 + .12, z0 + .05), (x1 - .05, y1 - .04, z1 - .05), mat, .06)
        for y in (y0, y1 - .12):
            self.box((x0, y, z0), (x1, y + .12, z1), 'm_dark')
        n = max(2, round((x1 - x0) / 1.25))
        for i in range(n + 1):
            x = x0 + (x1 - x0 - .12) * i / n
            self.box((x, y0, z0), (x + .12, y1, z1), 'm_dark')
        for i in range(n):
            a, c = x0 + (x1 - x0) * i / n + .26, x0 + (x1 - x0) * (i + 1) / n - .22
            q = self.r.random()
            if q < .4:
                for z, s in ((z1 - .05, 1), (z0 + .05, -1)):
                    self.box((a, y0 + .4, min(z, z + s * .04)), (c, y1 - .4, max(z, z + s * .04)), 'm_steel')
            elif q < .6:
                self.box((a, y1 - .5, z1 - .06), (a + .4, y1 - .3, z1 - .005), 'm_cold')
            if y1 - y0 > 2:
                self.box((x0 + .02, (y0 + y1) / 2 - .06, z0), (x1 - .02, (y0 + y1) / 2 + .06, z1), 'm_dark')


def house(m):
    """The modules: the command post, the store, the power house, what joins them."""
    r = m.r
    x0, _, z0, x1, H, z1 = OUT['command']
    # The command post: a shell round the room, the way in under a porch.
    for a, b in ((x0, -1.8), (1.8, x1)):
        c, L = (a + b) / 2, (b - a) / 2
        m.box((a + .35, 0, z1 - .8), (b - .35 * (b == x1) - .0, H - .3, z1 - .35), 'm_hull')
        m.at(c, z1 - .35, 0, lambda: m.skin(L, H, 'ppldvs'))
    m.box((-1.8, 2.7, z1 - .8), (1.8, H - .3, z1 - .1), 'm_dark')
    for s in (-1, 1):
        m.box((s * 1.24, 0, z1 - 1.4), (s * 1.8, 3, z1 - .02), 'm_paint', .06)
        m.box((s * 1.45, .5, z1 - .02), (s * 1.58, 2.4, z1 - .005), 'm_cold')
    for a, b in ((x0 + .35, x0 + .8), (x1 - .8, x1 - .35)):
        m.box((a, 0, z0 + .35), (b, H - .3, z1 - .35), 'm_hull')
    m.box((x0 + .35, 0, z0 + .35), (x1 - .35, H - .3, z0 + .8), 'm_hull')
    m.sides(OUT['command'], lambda L, h: m.skin(L, h, 'pplv'), '+x-x-z')
    m.lid((x0 + .05, H - .5, z0 + .05), (x1 - .05, H - .1, z1 - .05), 'm_dark')
    p = OUT['porch']
    m.box(p[:3], p[3:], 'm_dark', .1)
    m.box((p[0] - .1, p[1] - .05, p[5] - .12), (p[3] + .1, p[4] + .15, p[5] + .06), 'm_paint')
    m.box((-1.3, p[1] - .07, p[2] + .5), (1.3, p[1], p[2] + .8), 'm_lamp')
    m.box((-1.3, p[1] - .07, p[5] - .7), (1.3, p[1], p[5] - .4), 'm_cold')
    for s in (-1, 1):
        m.tube((s * 3.1, p[1], p[5] - .3), (s * 3.1, 4.6, z1 - .3), .05, 'm_steel', 6)
    m.rail((x0 + .4, z1 - .4), (x1 - .4, z1 - .4), H - .1)
    # The control post over it: a band of windows, a deck, dishes.
    t = OUT['tower']
    m.body(t, 'm_pale')
    y = t[1]

    def glass(L, h):
        m.box((-L + .1, 0, 0), (L - .1, 1.2, .2), 'm_hull', .05)
        m.box((-L + .1, 1.3, 0), (L - .1, 2.5, .06), 'm_dark')
        n = round(2 * L / 1.5)
        for i in range(n):
            a = -L + .2 + i * (2 * L - .4) / n
            if r.random() < .75:
                m.box((a + .1, 1.42, .06), (a + (2 * L - .4) / n - .1, 2.38, .08), 'm_lamp' if r.random() < .6 else 'm_cold')
            m.box((a - .06, 1.2, 0), (a + .06, 2.6, .26), 'm_steel')
        m.box((-L, 2.6, 0), (L, 3.0, .35), 'm_paint')
        m.box((-L + .1, 3.05, 0), (L - .1, h - .4, .16), 'm_hull', .05)
    m.sides(t, glass)
    roof(m, x0 + .6, z1 - 4.4, x1 - .6, z1 - .6, H - .1, [], 5)
    for x, z, h in ((-5, -20, 5), (3.4, -21, 7), (-1, -14, 3.4)):
        m.lattice((x, t[4] - .1, z), (x, t[4] + h, z), .7, 'm_steel', 1.2, .04)
        m.tube((x, t[4] + h * .8, z), (x + .2, t[4] + h * .8 + .3, z + .9), .8, 'm_pale', 14, r2=.3)
    m.box((-3.6, t[4] - .1, -20), (1.4, t[4] + 1.6, -15), 'm_steel', .3)
    # The store: roll doors, a loading shelf. The power house: louvres, a flue.
    for b, pick in ((OUT['store'], 'hhpds'), (OUT['power'], 'llvdh')):
        m.body(b, 'm_hull')
        m.sides(b, lambda L, h: m.skin(L, h, pick))
        roof(m, b[0] + .4, b[2] + .4, b[3] - .4, b[5] - .4, b[4] - .1, [], 9)
        m.rail((b[0] + .3, b[5] - .3), (b[3] - .3, b[5] - .3), b[4] - .1)
    b = OUT['power']
    for x in (-24, -20.4, -16.8):
        m.tube((x, b[4], -17), (x, b[4] + 4.4, -17), 1.1, 'm_steel', 14)
        m.tube((x, b[4] + 4.4, -17), (x, b[4] + 5, -17), 1.3, 'm_dark', 14)
        m.tube((x, b[4] + 4.9, -17), (x, b[4] + 5.1, -17), .9, 'm_mouth', 12)
    # The joints: thick pipes and a closed gallery between the modules.
    for b in OUT['links']:
        m.box((b[0], 0, b[2] + .8), (b[3], b[4], b[5] - .5), 'm_dark')
        for y, R_, k in ((.7, .42, 'm_bronze'), (1.7, .36, 'm_steel'), (2.6, .4, 'm_pale')):
            m.tube((b[0], y, b[5] - .45), (b[3], y, b[5] - .45), R_, k, 12)
        m.box((b[0], 3.3, b[2] + .4), (b[3], 5.4, b[5] - .1), 'm_hull', .3)
        m.box((b[0] + .4, 4.2, b[5] - .1), (b[3] - .4, 4.6, b[5]), 'm_lamp')


def machine(m):
    """What closes the yard: the crusher under its bins, the freight, the plant between, the conveyor and the bridge overhead."""
    r = m.r
    # The bins: four hoppers on legs over the crusher, a deck with a rail between.
    x0, _, z0, x1, H, z1 = OUT['bins']
    m.box((x0 + .5, 0, z0 + .5), (x1 - .4, 4.6, z1 - .5), 'm_dark')
    m.sides([x0, 0, z0, x1, 4.9, z1], lambda L, h: m.skin(L, h, 'lvhdvp', 2.4, .7), '+x+z-z')
    m.box((x0, 4.6, z0), (x1, 4.95, z1), 'm_steel')
    m.box((x1 - .1, 4.5, z0 + .2), (x1, 4.98, z1 - .2), 'm_paint')
    m.rail((x1 - .15, z0 + .3), (x1 - .15, z1 - .3), 4.95)
    n = 4
    for i in range(n):
        z = z0 + (z1 - z0) * (i + .5) / n
        c = (x0 + x1) / 2 - .4
        m.tube((c, 5.4, z), (c, 7.4, z), 1.5, 'm_dark', 20, r2=3.1)
        m.tube((c, 7.4, z), (c, H - .6, z), 3.1, 'm_pale' if i % 2 else 'm_steel', 22)
        m.tube((c, 9.8, z), (c, 10.3, z), 3.22, 'm_paint' if i % 2 else 'm_dark', 22)
        m.tube((c, H - .6, z), (c, H, z), 3.3, 'm_dark', 22, r2=2.4)
        for s in (-1, 1):
            for q in (-1, 1):
                m.box((c + s * 3.2 - .2, 4.9, z + q * 2.6 - .2), (c + s * 3.2 + .2, 8, z + q * 2.6 + .2), 'm_dark')
        m.box((c + 3.12, 8.2, z - .1), (c + 3.24, 11.6, z + .1), 'm_cold' if i % 2 else 'm_lamp')
        m.ladder(c, z, 0)
        m.at(c + 3.35, z + 1.4, HALF, lambda: m.ladder(0, 0, 7.4, 4.95))
        m.box((x1 - 2.2, 4.3, z - 1.6), (x1 - .5, 4.5, z + 1.6), 'm_cold')
    m.box((x0 + 2, H - .2, z0 + 1), (x0 + 5, H + 2, z1 - 1), 'm_hull', .3)
    # West of the mast: freight on end.
    b = OUT['west']
    m.box((b[0], 0, b[2]), (b[3] - .3, b[4], b[5]), 'm_hull')
    m.sides(b, lambda L, h: m.skin(L, h, 'psdl', 2.6), '+x')
    # The freight: rows of boxes with their doors to the yard.
    x0, _, z0, x1, H, z1 = OUT['stacks']
    rows = int((z1 - z0) / 2.66)
    for i in range(rows):
        z = z0 + i * (z1 - z0) / rows + .06
        for q in range(3):
            if q == 2 and r.random() < .3:
                continue
            x = x0 + (.02 if q == 0 else r.uniform(.05, .6))
            k = r.choice(['m_paint', 'm_blue', 'm_pale', 'm_steel', 'm_hull', 'm_pale'])
            m.container(x + .1, q * 2.7, z, 11.8, 'x', k)
            # The doors: bars, handles, a label.
            for s in (.35, .85, 1.62, 2.1):
                m.box((x + .02, q * 2.7 + .15, z + s), (x + .1, q * 2.7 + 2.45, z + s + .06), 'm_steel')
            m.box((x + .04, q * 2.7 + 1.0, z + .3), (x + .1, q * 2.7 + 1.1, z + 2.2), 'm_dark')
            if r.random() < .4:
                m.box((x + .06, q * 2.7 + 1.7, z + .5), (x + .1, q * 2.7 + 2.1, z + 1.1), 'm_cold')
        if i % 4 == 1:
            m.box((x0 + .5, 8.12, z), (x0 + 1.4, 8.5, z + 2.4), 'm_dark')
            m.box((x0 + .4, 8.2, z + .2), (x0 + .5, 8.4, z + 2.2), 'm_lamp')
    # The pump house and the cells: low plant that breaks the yard.
    b = OUT['pump']
    m.box((b[0] + .35, 0, b[2] + .35), (b[3] - .35, 2.6, b[5] - .35), 'm_hull')
    m.sides([*b[:4], 2.9, b[5]], lambda L, h: m.skin(L, h, 'vldv', 1.8, .8))
    m.box((b[0], 2.55, b[2]), (b[3], 2.8, b[5]), 'm_steel')
    for i in range(2):
        c = b[0] + 2 + i * 3.6
        m.tube((c, 3.8, b[2] + .5), (c, 3.8, b[5] - .5), .8, 'm_pale' if i else 'm_paint', 18)
        for z in (b[2] + 1.6, b[5] - 1.9):
            m.box((c - .95, 2.8, z), (c + .95, 3.9, z + .3), 'm_dark')
    b = OUT['cells']
    m.box((b[0] + .3, 0, b[2] + .3), (b[3] - .3, .5, b[5] - .3), 'm_dark')
    m.sides([*b[:4], 1.5, b[5]], lambda L, h: m.skin(L, h, 'l', 3.2, 0))
    n = 4
    for i in range(n):
        z = b[2] + (b[5] - b[2]) * (i + .5) / n
        m.tube((b[0] + .8, 2.1, z), (b[3] - .8, 2.1, z), 1.25, 'm_pale' if i % 2 else 'm_steel', 20)
        for x in (b[0] + .6, b[3] - .8):
            m.tube((x, 2.1, z), (x + .2, 2.1, z), 1.32, 'm_paint', 20)
        for x in (b[0] + 2.2, b[3] - 2.4):
            m.tube((x, 2.1, z), (x + .16, 2.1, z), 1.3, 'm_dark', 20)
        m.box((b[3] - .58, 1.9, z - .3), (b[3] - .5, 2.3, z + .3), 'm_cold')
    m.tube((b[3] - .5, .9, b[2] + .4), (b[3] - .5, .9, b[5] - .4), .16, 'm_bronze', 8)
    # Overhead: the conveyor from the bins to the freight, the pipe bridge before the modules.
    a = OUT['conveyor']
    m.box((a[0], a[1] + .5, a[2] + .3), (a[3], a[1] + .8, a[5] - .3), 'm_dark')
    for i in range(int((a[3] - a[0]) / 1.4)):
        x = a[0] + .7 + i * 1.4
        q = r.uniform(.2, .75)
        m.box((x - .5, a[1] + .8, a[2] + .6), (x + .5, a[1] + .8 + q, a[5] - .6), 'm_ore', .2)
        m.tube((x, a[1] + .4, a[2] + .3), (x, a[1] + .4, a[5] - .3), .1, 'm_steel', 6)
    truss(m, a)
    for x in range(int(a[0]) + 3, int(a[3]) - 1, 5):
        m.box((x, a[1] - .1, (a[2] + a[5]) / 2 - .2), (x + 2.2, a[1], (a[2] + a[5]) / 2 + .2), 'm_cold' if x % 2 else 'm_lamp')
    a = OUT['bridge']
    truss(m, a)
    for z, y, R_, k in ((a[2] + .6, .55, .34, 'm_bronze'), (a[2] + 1.4, .5, .28, 'm_steel'), (a[2] + 2.2, .55, .36, 'm_pale'), (a[2] + 1.0, 1.3, .3, 'm_paint'), (a[2] + 1.9, 1.3, .24, 'm_steel')):
        m.tube((a[0], a[1] + y, z), (a[3], a[1] + y, z), R_, k, 11)
    for x in range(int(a[0]) + 4, int(a[3]) - 2, 6):
        m.box((x, a[1] - .1, a[5] - .7), (x + 2.6, a[1], a[5] - .3), 'm_lamp')
    for b in OUT['conveyor_legs'] + OUT['bridge_legs']:
        for z in (b[2], b[5] - .3):
            m.box((b[0], 0, z), (b[3], b[4], z + .3), 'm_dark')
        for y in (.0, 1.8, 3.6):
            m.box((b[0] + .2, y + .3, b[2]), (b[3] - .2, y + .5, b[5]), 'm_steel')
        m.box((b[0] - .02, 0, b[2] - .02), (b[3] + .02, .9, b[5] + .02), 'm_paint', .06)
    # The wall toward the pad and the gate in it.
    for b in OUT['blast']:
        m.box((b[0], 0, b[2] + .35), (b[3], b[4] - .2, b[5] - .35), 'm_hull')
        m.sides(b, lambda L, h: m.skin(L, h, 'pspsdl', 2.8, .4), '+z-z')
        m.box((b[0], b[4] - .25, b[2]), (b[3], b[4], b[5]), 'm_dark')
    for b in OUT['gate_posts']:
        m.box(b[:3], b[3:], 'm_dark', .1)
        for z in (b[2] - .02, b[5] - .06):
            m.box((b[0] + .3, .3, z), (b[3] - .3, 4.8, z + .08), 'm_paint')
            m.box(((b[0] + b[3]) / 2 - .08, 1, z - .02), ((b[0] + b[3]) / 2 + .08, 4, z + .1), 'm_cold')
    b = OUT['gate_beam']
    m.box((b[0], b[1], b[2] + .2), (b[3], b[4], b[5] - .2), 'm_dark', .1)
    for z in (b[2], b[5] - .2):
        m.box((b[0] + 1.6, b[4] - .3, z), (b[3] - 1.6, b[4], z + .2), 'm_paint')
        m.box((b[0] + 1.6, b[1], z), (b[3] - 1.6, b[1] + .2, z + .2), 'm_steel')
    for i in range(6):
        x = b[0] + 2.4 + i * 3.7
        m.box((x, b[1] - .1, 35.1), (x + 1.8, b[1], 35.8), 'm_cold' if i % 2 else 'm_lamp')
    # The crates and the two concrete screens of the fight.
    K = {'outpost_crate_1': 'm_paint', 'outpost_crate_2': 'm_blue', 'outpost_crate_3': 'm_pale', 'outpost_crate_4': 'm_paint', 'outpost_crate_5': 'm_pale'}
    for n, *b in PLAN['covers']:
        if n in K:
            m.crate(b, K[n])
        else:
            m.prism([(b[2], 0), (b[2] + .3, b[4]), (b[5] - .3, b[4]), (b[5], 0)], 'x', b[0], b[3], 'm_pale')
            for x in (b[0], b[3] - .2):
                m.prism([(b[2] - .0, 0), (b[2] + .26, b[4] + .02), (b[5] - .26, b[4] + .02), (b[5], 0)], 'x', x, x + .2, 'm_dark')
            m.box((b[0] + .4, 1.5, b[2] + .12), (b[3] - .4, 1.66, b[5] - .12), 'm_paint')
    # On the ground: plates, trays with covers, lines one walks between.
    for x0, z0, x1, z1 in ((-8, -7, 8, 1), (-6.4, 4, 12.6, 12), (-6.4, 17, 14, 26), (-9, 27, 13, 34)):
        nx, nz = max(1, round((x1 - x0) / 2.6)), max(1, round((z1 - z0) / 2.6))
        for i in range(nx):
            for j in range(nz):
                u, v = x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz
                k = r.random()
                m.box((u + .03, 0, v + .03), (u + (x1 - x0) / nx - .03, .022 if k < .8 else .03, v + (z1 - z0) / nz - .03), 'm_deck' if k < .6 else 'm_hull' if k < .85 else 'm_steel')
    for x0, z0, x1, z1 in ((-6.9, -7, -6.5, 34), (13.0, 5, 13.3, 26), (-16.6, 14.6, -8, 15.0), (12.6, 2, 24, 2.3)):
        m.box((x0, 0, z0), (x1, .04, z1), 'm_dark')
    for x in (-9.2, 13.2):
        m.box((x, 0, 36.6), (x + .2, .03, 50), 'm_paint')
    for i in range(7):
        m.box((-8.6 + i * 3.1, 0, 34.9), (-7.2 + i * 3.1, .03, 36.1), 'm_paint')


def truss(m, a):
    """The sides of a bridge: chords, posts, diagonals."""
    n = max(2, round((a[3] - a[0]) / 2.2))
    w = (a[3] - a[0]) / n
    for z in (a[2], a[5] - .16):
        for y in (a[1], a[4] - .16):
            m.box((a[0], y, z), (a[3], y + .16, z + .16), 'm_paint')
        for i in range(n + 1):
            x = a[0] + i * w
            m.box((x - .06, a[1], z + .03), (x + .06, a[4], z + .13), 'm_dark')
            if i < n:
                p, q = ((x, a[1] + .1), (x + w, a[4] - .1)) if i % 2 else ((x, a[4] - .1), (x + w, a[1] + .1))
                m.tube((p[0], p[1], z + .08), (q[0], q[1], z + .08), .05, 'm_steel', 5)
    for i in range(n + 1):
        x = a[0] + i * w
        m.box((x - .06, a[1], a[2]), (x + .06, a[1] + .12, a[5]), 'm_dark')


def yard():
    m = Works('rudny_yard', 41)
    house(m)
    machine(m)
    m.done()


def far():
    m = Works('rudny_far', 7)
    r = m.r
    # The headframe over the mine and its hoist.
    b = OUT['headframe']
    x, z, H = (b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[4]
    m.box((b[0], 0, b[2]), (b[3], 7, b[5]), 'm_hull', .6)
    m.post = 1.4
    m.lattice((x, 7, z), (x, H - 8, z), 8, 'm_paint', 6, .34)
    m.box((x - 5.6, H - 8, z - 5.6), (x + 5.6, H - 7, z + 5.6), 'm_dark')
    m.lattice((x, H - 7, z), (x, H - 1, z), 5, 'm_dark', 3.4, .24)
    for q in (-1.5, 1.5):
        m.tube((x + q - .3, H - 2.4, z), (x + q + .3, H - 2.4, z), 2.5, 'm_steel', 22)
        m.tube((x + q, H - 2.4, z), (OUT['hoist'][0] + 6, 14, z + q), .09, 'm_dark', 5)
    for h in (15, 26, 37):
        m.box((x - 5, h, z - 5), (x + 5, h + .35, z + 5), 'm_steel')
        m.box((x - 5.1, h + .35, z + 4.7), (x - 1, h + .75, z + 5.1), 'm_cold')
        m.box((x + 1, h + .35, z + 4.7), (x + 5.1, h + .75, z + 5.1), 'm_lamp')
    m.box((x - .6, H, z - .6), (x + .6, H + .8, z + .6), 'm_lamp')
    b = OUT['hoist']
    m.body(b, 'm_hull')
    m.sides(b, lambda L, h: (m.row(1, h - 2, bays(r, -L + 1, L - 1, 2, 'hf'), -1.4, 1.6), m.ledge(-L, L, h - 1.4, .9, -.6, .9)))
    roof(m, b[0] + 1, b[2] + 1, b[3] - 1, b[5] - 1, b[4], [], 12)
    # The ore galleries: from the headframe west and south, over the power house, down into the bins.
    for b, ax in ((OUT['ore_west'], 0), (OUT['ore_south'], 2)):
        m.box((b[0] + .3, b[1] + .3, b[2] + .3), (b[3] - .3, b[4] - .2, b[5] - .3), 'm_hull', .3)
        L = b[ax + 3] - b[ax]
        n = round(L / 3.4)
        for i in range(n + 1):
            u = b[ax] + (L - .3) * i / n
            p, q = list(b[:3]), list(b[3:])
            p[ax], q[ax] = u, u + .3
            m.box(p, q, 'm_paint' if i % 4 == 0 else 'm_dark')
            if i % 2 and i < n:
                p, q = list(b[:3]), list(b[3:])
                p[ax], q[ax], p[1], q[1] = u + .8, u + 2.6, b[1] + 1.6, b[1] + 2.2
                t = 2 - ax
                p[t], q[t] = q[t] - .34, q[t] - .2
                m.box(p, q, 'm_lamp')
    c = OUT['ore_south']
    m.box((c[0] - .4, 10, c[5] - 3), (c[3] + .4, c[4] + 1, c[5] + 1.4), 'm_steel', .4)
    for b in OUT['ore_legs']:
        zc, d = (b[2] + b[5]) / 2, b[5] - b[2]
        m.lattice((-23, 0, zc), (-23, b[4], zc), 2.8, 'm_steel', 3, .14)
    # Tanks, spheres, radiators.
    for i, (x, z, R, h) in enumerate(OUT['tanks']):
        m.tube((x, 0, z), (x, h - 2, z), R, 'm_pale' if i % 2 else 'm_steel', 28)
        m.tube((x, h - 2, z), (x, h, z), R, 'm_hull', 28, r2=R * .5)
        for t, k in ((.05, 'm_dark'), (.45, 'm_paint'), (.8, 'm_dark')):
            m.tube((x, h * t, z), (x, h * t + .7, z), R + .25, k, 28)
        m.at(x + R + .3, z, HALF, lambda: m.ladder(0, 0, h))
        m.box((x + R, h * .55, z + 1.2), (x + R + .3, h * .55 + 4, z + 1.5), 'm_cold')
    for x, y, z, R in OUT['spheres']:
        m.ball((x, y, z), R, 'm_pale', 24)
        m.tube((x, y - .4, z), (x, y + .4, z), R + .4, 'm_paint', 28)
        for q in range(8):
            t = math.tau * (q + .5) / 8
            m.tube((x + math.cos(t) * R, 0, z + math.sin(t) * R), (x + math.cos(t) * R, y, z + math.sin(t) * R), .32, 'm_dark', 7)
    for b in OUT['radiators']:
        x, n = (b[0] + b[3]) / 2, 3
        for i in range(n):
            u, v = b[2] + (b[5] - b[2]) * i / n, b[2] + (b[5] - b[2]) * (i + 1) / n
            m.box((x - .14, 2, u + .4), (x + .14, b[4] - .6, v - .4), 'm_pale' if i % 2 else 'm_steel')
            for q in range(1, 6):
                y = 2 + (b[4] - 2.6) * q / 6
                m.box((x - .3, y - .12, u + .4), (x + .3, y + .12, v - .4), 'm_steel')
        for i in range(n + 1):
            u = b[2] + (b[5] - b[2] - .6) * i / n
            m.box((b[0], 0, u), (b[3], b[4], u + .6), 'm_dark')
        m.box((b[0], b[4] - .7, b[2]), (b[3], b[4], b[5]), 'm_paint')
    # Round the pad: racks of hoses and tanks, the wall that takes the engines' blast, freight.
    for a, _, c, b, h, d in OUT['racks']:
        s = 1 if a < 0 else -1
        L = (d - c) / 2

        def rack():
            D = b - a
            for y in (4, 8):
                m.box((-L, y, 0), (L, y + .3, D), 'm_steel')
                m.rail((-L, D - .1), (L, D - .1), y + .3)
            m.beams(-L, L, 0, h, 0, D, 'm_dark')
            m.beams(-L, L, 0, h, 0, .9, 'm_dark')
            m.box((-L, h - .4, 0), (L, h, D), 'm_dark')
            m.at(0, D - 2.4, 0, lambda: m.skin(L, 3.6, 'vldhs', 2.6, .7))
            m.box((-L, 0, .6), (L, 3.8, D - 2.4), 'm_hull')
            for i in range(4):
                x = -L + 5 + i * (2 * L - 10) / 3
                m.tube((x - 2.6, 5.5, D * .5), (x + 2.6, 5.5, D * .5), 1.1, 'm_pale' if i % 2 else 'm_paint', 18)
                m.box((x - 1.8, 8.4, 1), (x + 1.8, 10.4, 4), r.choice(['m_pale', 'm_steel', 'm_hull']), .2)
                m.box((x - .9, 7.86, D - .8), (x + .9, 8, D - .4), 'm_cold')
                m.box((x - .9, 3.86, D - .8), (x + .9, 4, D - .4), 'm_lamp')
            m.lattice((L * .5, h, D / 2), (L * .5, h + 6, D / 2), 1.4, 'm_paint', 2.2, .09)
            m.lattice((L * .5, h + 5.4, D / 2 - 2), (L * .5, h + 5.4, D + 4), 1.1, 'm_paint', 1.8, .08)
        m.at(a if s > 0 else b, (c + d) / 2, s * HALF, rack)
    x0, _, z0, x1, h, z1 = OUT['deflector']
    m.prism([(z0, 0), (z0 + 2.6, h), (z0 + 3.2, h), (z0 + 1, 0)], 'x', x0, x1, 'm_steel')
    for i in range(9):
        x = x0 + (x1 - x0 - .6) * i / 8
        m.prism([(z0 + .8, 0), (z0 + 3, h - .3), (z0 + 3.4, h - .3), (z1, 0)], 'x', x, x + .6, 'm_dark')
        m.prism([(z0 - .2, 0), (z0 + 2.4, h + .1), (z0 + 2.9, h + .1), (z0 + .6, 0)], 'x', x, x + .3, 'm_paint' if i % 4 == 0 else 'm_dark')
    m.box((x0, h, z0 + 2.4), (x1, h + .3, z0 + 3.4), 'm_paint')
    for x0, _, z0, x1, h, z1 in OUT['freight']:
        rows = int((z1 - z0) / 2.9)
        for i in range(rows):
            for q in range(max(1, round(h / 2.7) - (r.random() < .4) - (r.random() < .25))):
                m.container(x0 + .2 + r.uniform(0, .3), q * 2.7, z0 + i * 2.9, x1 - x0 - .6, 'x', r.choice(['m_paint', 'm_blue', 'm_pale', 'm_pale', 'm_steel', 'm_hull']))
    # The field of solar panels, the heaps.
    x0, z0, x1, z1 = OUT['solar']
    for i in range(int((x1 - x0) / 7)):
        for j in range(int((z1 - z0) / 8)):
            x, z = x0 + i * 7, z0 + j * 8
            m.prism([(z, .9), (z + 3.6, 3.1), (z + 3.6, 3.24), (z, 1.04)], 'x', x, x + 6.2, 'm_blue')
            m.box((x + 2.9, 0, z + 1.7), (x + 3.3, 2, z + 2.1), 'm_dark')
    for i, (x, z, R, h) in enumerate(OUT['heaps']):
        heap(m, x, z, R, h, 15 + i)
    m.done()


if __name__ == '__main__':
    import make_models as kit
    kit.MATS['m_ore'] = (0x4A413A, 0.95, 0.0)
    start()
    yard()
    far()
    save('rudny', normals=False)
