"""The night city inside the main station's ring, built and lit in Blender (stage 11).

    blender --background --factory-startup --python apps/mvp/models/make_ringcity.py -- [grey|draft|final]

Alex, 22.12: «станция снаружи как в Star Citizen, а внутри колец закольцованный
киберпанк-город… но я бы сделал там ночь». The ring (ring.json) is 60 sectors
of 6 degrees; here are six of them, each a slice of the city 280 m wide, 63 m
long and 160 m high: towers in two rows, terraces on the side walls, low roofs
under the trains, a ceiling with its works. The page (src/ringcity.mjs) sets
them round the drum, turned about, so none has its twin next to it.

A sector's metres: x across, y up from its floor, z along the ring. The walls
of a sector lean in by 3 degrees on each side: `room(h)` says how far along z
one may build at the height h. Texels are set thin: this is seen from a train
and from a lookout, never from the street.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress  # noqa: E402

RING = json.load(open(os.path.join(HERE, 'ring.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
HALF, TOP = RING['half'], RING['floor'] - RING['ceiling']
TAN = math.tan(math.radians(RING['sector'] / 2))
L = RING['floor'] * TAN          # half of the floor's length
PAINT = {
    'wall': (.105, .100, .110), 'pale': (.235, .225, .225), 'dark': (.028, .029, .036), 'plate': (.045, .046, .052), 'concrete': (.125, .120, .125), 'teal': (.024, .080, .098),
    'warm': (1, .62, .30), 'cold': (.62, .82, 1), 'pink': (1, .08, .42), 'cyan': (.12, .80, 1),
}
GLOW = {'warm': 9, 'cold': 8, 'amber': 8, 'red': 6, 'cyan': 7, 'pink': 8, 'green': 5, 'blue': 8, 'window': 1.15, 'furnace': 10}
NEON = ('pink', 'cyan', 'blue', 'amber', 'pink', 'cyan', 'green')
RGB = {'pink': 0xff2e7e, 'cyan': 0x38d0ff, 'blue': 0x4a6cff, 'amber': 0xff8a2c, 'green': 0x4cff8c, 'warm': 0xffb46a, 'cold': 0xbfe0ff, 'red': 0xff3a22}
WALLS = ('wall', 'dark', 'concrete', 'wall', 'teal', 'pale', 'dark')
STEP = 2.7                       # a storey: the panes of the page have rooms of this height


def room(h):
    """Half of the length one may build at this height."""
    return (RING['floor'] - h) * TAN


class City(Dress):
    def begin(self, name, i):
        self.off = i * 2 * L
        lanes = [(x, y, self.off + z) for x in (-54, -28, 0, 28, 54) for y in (79, 84) for z in range(-190, 191, 38)]
        near = [(x, 82, self.off + z) for x in (-22, 0, 22) for z in (-34, 34)]
        self.room(name, 1.0, eyes=lanes + near)

    def b(self, x0, y0, z0, x1, y1, z1, mat, cut=0.0, **o):
        self.box((x0, y0, z0 + self.off), (x1, y1, z1 + self.off), mat, cut, **o)

    def t(self, p, q, r, mat, **o):
        self.tube((p[0], p[1], p[2] + self.off), (q[0], q[1], q[2] + self.off), r, mat, **o)

    def glowing(self, p, facing, w, h, color, power, spread=180):
        self.area((p[0], p[1], p[2] + self.off), facing, w, h, color, power, spread=spread)

    # ---- a face of a house: t along it, y up, d out of it

    def face(self, x0, z0, x1, z1, side):
        """(t0, t1, put): put(t0, t1, y0, y1, d0, d1, mat) sets a box on the face, d outward."""
        def put(t0, t1, y0, y1, d0, d1, mat, cut=0.0, **o):
            if side == '+x':
                self.b(x1 + d0, y0, t0, x1 + d1, y1, t1, mat, cut, **o)
            elif side == '-x':
                self.b(x0 - d1, y0, t0, x0 - d0, y1, t1, mat, cut, **o)
            elif side == '+z':
                self.b(t0, y0, z1 + d0, t1, y1, z1 + d1, mat, cut, **o)
            else:
                self.b(t0, y0, z0 - d1, t1, y1, z0 - d0, mat, cut, **o)
        return (z0, z1, put) if 'x' in side else (x0, x1, put)

    def windows(self, put, t0, t1, y0, y1, kind):
        """Storeys of lit rooms: 'grid' panes from floor to floor, 'strip' long slots, 'slot' tall slits, 'bay' boxes hung out."""
        r = self.r
        n = max(1, round((y1 - y0) / STEP))
        if kind == 'grid':
            y0, y1 = round(y0 / STEP) * STEP, round(y1 / STEP) * STEP
            put(t0, t1, y0, y1, .02, .06, 'window')
            for i in range(0, round((y1 - y0) / STEP) + 1):
                put(t0 - .3, t1 + .3, y0 + i * STEP - .28, y0 + i * STEP + .28, 0, .5 if i % 3 else .95, 'dark')
            m = max(1, round((t1 - t0) / 4.6))
            for i in range(m + 1):
                t = t0 + (t1 - t0) * i / m
                put(t - .22, t + .22, y0, y1, 0, .7, 'wall')
        elif kind == 'strip':
            for i in range(0, n, 2):
                y = y0 + i * STEP
                a, b = t0, t1
                if r.random() < .5:
                    a, b = sorted((r.uniform(t0, t1), r.uniform(t0, t1)))
                    if b - a < 4:
                        a, b = t0, t1
                put(a, b, y + .8, y + 2.2, .02, .06, 'window')
                put(t0 - .2, t1 + .2, y + .35, y + .8, 0, .45, 'pale' if i % 4 else 'dark')
        elif kind == 'slot':
            m = max(1, round((t1 - t0) / 6))
            for i in range(m):
                t = t0 + (t1 - t0) * (i + .5) / m
                put(t - .7, t + .7, y0, y1, .02, .06, 'window')
                for s in (-1, 1):
                    put(t + s * 1.0 - .3, t + s * 1.0 + .3, y0 - .5, y1 + .5, 0, .8, 'dark')
        elif kind == 'bay':
            m = max(1, round((t1 - t0) / 7))
            w = (t1 - t0) / m
            for i in range(m):
                for j in range(0, n - 1, 2):
                    if r.random() < .34:
                        continue
                    a, y = t0 + w * i + .6, y0 + j * STEP
                    put(a, a + w - 1.2, y + .2, y + STEP * 1.6, 0, 1.6, r.choice(WALLS))
                    put(a + .5, a + w - 1.7, y + .9, y + STEP * 1.6 - .5, 1.6, 1.66, 'window')
                    if r.random() < .3:
                        put(a, a + w - 1.2, y, y + .16, 1.3, 1.62, r.choice(('warm', 'cold', 'amber')))
        else:
            # Blind: ribs, a vent, pipes down the wall, one lamp.
            m = max(2, round((t1 - t0) / 5))
            for i in range(m + 1):
                t = t0 + (t1 - t0) * i / m
                put(t - .35, t + .35, y0, y1, 0, .6, 'dark')
            for _ in range(2):
                t = r.uniform(t0 + 1, t1 - 1)
                put(t - .3, t + .3, y0, y1, .1, .9, r.choice(('steel', 'brass', 'teal')))
            y = r.uniform(y0, max(y0 + .1, y1 - 3))
            t = r.uniform(t0 + 2, max(t0 + 2.1, t1 - 4))
            put(t, t + 2.6, y, y + 1.8, .1, 1.3, 'dark')
            put(t + .3, t + 2.3, y + 1.8, y + 1.92, 1.0, 1.3, 'warm')

    def plate(self, box, side, t, y, w, h, tone, cell, out=.9):
        """A sign on the side of a house: box is the house (x0, z0, x1, z1)."""
        t0, t1, put = self.face(*box, side)
        put(t - w / 2 - .25, t + w / 2 + .25, y - h / 2 - .25, y + h / 2 + .25, 0, out, 'dark')
        x0, z0, x1, z1 = box
        d = out + .06
        p, f = {'+x': ((x1 + d, y, t), (1, 0, 0)), '-x': ((x0 - d, y, t), (-1, 0, 0)), '+z': ((t, y, z1 + d), (0, 0, 1)), '-z': ((t, y, z0 - d), (0, 0, -1))}[side]
        self.boards.append([len(self.rooms) - 1, *[round(v, 2) for v in p], f[0], f[2], w, h, cell])
        self.glowing([a + b * .5 for a, b in zip(p, f)], f, w, h, RGB[tone], 1.6 * w * h)

    def flag(self, box, side, t, y, w, h, tone, cell):
        """A tall sign that stands out of the wall edge on, read from both ways along the ring."""
        x0, z0, x1, z1 = box
        s = 1 if side == '+x' else -1
        x = (x1 if s > 0 else x0) + s * (w / 2 + .8)
        self.b(x - w / 2 - .2, y - h / 2 - .2, t - .3, x + w / 2 + .2, y + h / 2 + .2, t + .3, 'dark')
        for q in (-.35, .35):
            self.b(min(x, x - s * (w / 2 + .9)), y + q * h - .12, t - .12, max(x, x - s * (w / 2 + .9)), y + q * h + .12, t + .12, 'steel')
        for f in (1, -1):
            self.boards.append([len(self.rooms) - 1, round(x, 2), round(y, 2), round(t + f * .36, 2), 0, f, w, h, cell])
            self.glowing((x, y, t + f * .8), (0, 0, f), w, h, RGB[tone], 1.5 * w * h)

    # ---- the houses

    def roof(self, x0, z0, x1, z1, y, rich=True):
        """What stands on a roof: a rim, boxes of the air works, tanks, a lit skylight, masts."""
        r = self.r
        self.b(x0 - .4, y - .5, z0 - .4, x1 + .4, y + .5, z1 + .4, 'dark')
        W, D = x1 - x0, z1 - z0
        if W < 6 or D < 6:
            return
        for _ in range(r.randint(3, 6) if rich else 2):
            w, d, h = r.uniform(2, min(9, W * .4)), r.uniform(2, min(9, D * .4)), r.uniform(1.2, 4.2)
            x, z = r.uniform(x0 + 1, x1 - w - 1), r.uniform(z0 + 1, z1 - d - 1)
            k = r.random()
            if k < .45:
                self.b(x, y + .5, z, x + w, y + .5 + h, z + d, r.choice(('wall', 'pale', 'dark', 'steel')))
                self.b(x + .3, y + .5 + h, z + .3, x + w - .3, y + .8 + h, z + d - .3, 'dark')
            elif k < .62:
                self.t((x + w / 2, y + .5, z + w / 2), (x + w / 2, y + .5 + h * 1.6, z + w / 2), min(w, d) / 2, r.choice(('steel', 'pale', 'teal')), n=12)
            elif k < .8:
                self.b(x, y + .5, z, x + w, y + 1.1, z + d, 'dark')
                self.b(x + .3, y + 1.1, z + .3, x + w - .3, y + 1.16, z + d - .3, r.choice(('window', 'warm', 'cyan')) if min(w, d) < 5 else 'window')
            else:
                for i in range(5):
                    self.b(x + i * w / 5, y + .5, z, x + (i + .55) * w / 5, y + .5 + h * .7, z + d, 'steel')
        if rich and r.random() < .6:
            x, z = r.uniform(x0 + 2, x1 - 2), r.uniform(z0 + 2, z1 - 2)
            h = r.uniform(5, 13)
            self.t((x, y, z), (x, y + h, z), .16, 'steel', n=6, r2=.06, caps=False)
            self.b(x - .25, y + h, z - .25, x + .25, y + h + .5, z + .25, 'red')

    def tower(self, x0, z0, x1, z1, h, sides, mat=None, neon=None, seed=0):
        """A tower of two or three set-backs, a face of its own on each side that is seen."""
        r = self.r
        mat = mat or r.choice(WALLS)
        cuts = [0, h] if h < 60 else [0, h * r.uniform(.45, .62), h]
        g = 0.0
        for i, (a, c) in enumerate(zip(cuts, cuts[1:])):
            q = (x0 + g, z0 + g, x1 - g, z1 - g)
            self.b(q[0], a - .1, q[1], q[2], c, q[3], mat)
            for s in sides:
                t0, t1, put = self.face(*q, s)
                y, W = a + (7.5 if i == 0 else 2.6), t1 - t0
                while y < c - 5:
                    H = min(r.choice((10.8, 16.2, 21.6, 27.0)), c - 2.4 - y)
                    if H < 5:
                        break
                    kind = r.choice(('grid', 'grid', 'strip', 'slot', 'bay', 'blind'))
                    m = 1 if W < 16 or r.random() < .5 else 2
                    for j in range(m):
                        self.windows(put, t0 + W * j / m + 1, t0 + W * (j + 1) / m - 1, y, y + H, kind if j == 0 else r.choice(('grid', 'strip', 'blind')))
                    y += H + 1.5
                    if y < c - 4 and r.random() < .55:
                        put(t0 - .3, t1 + .3, y - 1.2, y - .3, 0, 1.0, 'dark')
                        if r.random() < .5:
                            put(t0, t1, y - 1.3, y - 1.2, .7, 1.0, r.choice(('warm', 'cold', 'warm', neon or 'cyan')))
                if i == 0:
                    # The street's storey: open fronts, awnings, their light on the paving.
                    n = max(1, round(W / 7))
                    for j in range(n):
                        a0, a1 = t0 + W * j / n + .6, t0 + W * (j + 1) / n - .6
                        put(a0, a1, .4, 4.4, .05, .1, r.choice(('window', 'window', 'warm', 'cold', 'pink')) if r.random() < .8 else 'dark')
                        put(a0 - .3, a1 + .3, 4.6, 5.1, 0, r.uniform(1, 2.4), r.choice(('dark', 'teal', 'orange', 'wall')))
                if neon and r.random() < .8:
                    for t in (t0, t1):
                        put(t - .18, t + .18, a + 6, c - 1, .1, .5, neon)
            g += r.uniform(1.6, 3.2)
        self.roof(x0 + g - 1.6, z0 + g - 1.6, x1 - g + 1.6, z1 - g + 1.6, h)
        return (x0, z0, x1, z1)

    def bridge(self, x0, x1, y, z, neon='warm'):
        """A closed walk between two houses across a street."""
        self.b(x0, y, z - 1.8, x1, y + 3.4, z + 1.8, 'dark')
        for s in (-1, 1):
            self.b(x0 + .5, y + .9, z + s * 1.8 - .03, x1 - .5, y + 2.6, z + s * 1.8 + .03, 'window')
        self.b(x0, y - .2, z - .3, x1, y - .06, z + .3, neon)

    def street(self, x, z0, z1, w, tone):
        """A street along the ring: its lamps, a line of light at each kerb, stalls."""
        r = self.r
        for s in (-1, 1):
            self.b(x + s * (w / 2 - .5) - .12, 0, z0, x + s * (w / 2 - .5) + .12, .12, z1, tone)
        n = 4
        for i in range(n):
            z = z0 + (z1 - z0) * (i + .5) / n
            s = 1 if i % 2 else -1
            self.t((x + s * (w / 2 - 1), 0, z), (x + s * (w / 2 - 1), 7, z), .12, 'dark', n=6, caps=False)
            self.b(x + s * (w / 2 - 1) - (1.6 if s > 0 else 0), 6.9, z - .25, x + s * (w / 2 - 1) + (1.6 if s < 0 else 0), 7.05, z + .25, 'warm' if i % 3 else 'cold')
            self.glowing((x + s * (w / 2 - 1.8), 6.8, z), (0, -1, 0), 1.6, .6, RGB['warm' if i % 3 else 'cold'], 150)
        for _ in range(5):
            z = r.uniform(z0, z1 - 3)
            self.b(x - 1.4, 0, z, x + 1.4, 2.4, z + 2.4, r.choice(('dark', 'orange', 'teal')))
            self.b(x - 1.9, 2.4, z - .4, x + 1.9, 2.6, z + 2.8, r.choice(('warm', 'pink', 'cyan', 'amber')))


def shell(k, slot=False):
    """The floor, the side walls and the ceiling of a sector."""
    r = k.r
    # The floor in plates; under the way of the trains the portal's sector has a slot.
    S = RING['tube']['half'] + .5
    for x0, x1 in (((-HALF, -S), (S, HALF)) if slot else ((-HALF, HALF),)):
        k.b(x0, -1.2, -L - .1, x1, 0, L + .1, 'plate')
    # The side walls: storeys of galleries between piers. The seam of two sectors stands behind a pier.
    for s in (-1, 1):
        w = s * HALF
        y = 0
        while y < TOP - 1:
            h = min(20, TOP - y)
            q = room(y + h)
            k.b(min(w, w + s * 3), y, -room(y) - .2, max(w, w + s * 3), y + h, room(y) + .2, 'dark')
            k.b(min(w, w - s * 1.6), y + h - 1.4, -q, max(w, w - s * 1.6), y + h, q, 'wall')
            k.b(min(w - s * 1.6, w - s * 1.3), y + h - 1.6, -q + 2, max(w - s * 1.6, w - s * 1.3), y + h - 1.4, q - 2, 'warm' if y % 40 else 'cold')
            y += h
    # The ceiling: a dark deck, two long lights of the night, girders, mains, a crane's rail.
    q = room(TOP)
    k.b(-HALF, TOP, -q - .3, HALF, TOP + 2, q + .3, 'dark')
    for x in (-104, -36, 36, 104):
        k.b(x - 2.6, TOP - 1.2, -q, x + 2.6, TOP, q, 'dark')
        k.b(x - 1.0, TOP - 1.32, -q + 1.5, x + 1.0, TOP - 1.2, q - 1.5, 'blue' if abs(x) > 50 else 'cold')
        k.glowing((x, TOP - 2, 0), (0, -1, 0), 2, 2 * q, 0x6f8cff if abs(x) > 50 else 0x9fc4ff, 2600)
    for z in (-q + 1.2, 0, q - 1.2):
        k.b(-HALF, TOP - 5, z - .8, HALF, TOP, z + .8, 'wall')
        k.b(-HALF, TOP - 5.4, z - 1.3, HALF, TOP - 4.8, z + 1.3, 'dark')
    for x, rr, m in ((-128, 3.2, 'steel'), (-121, 2, 'brass'), (-78, 2.6, 'pale'), (-70, 1.4, 'teal'), (-14, 2.2, 'steel'), (-8, 1.2, 'orange'), (12, 2.6, 'pale'), (72, 3.0, 'steel'), (80, 1.6, 'brass'), (120, 2.6, 'pale'), (127, 1.8, 'teal')):
        k.t((x, TOP - 7 - rr, -q - .5), (x, TOP - 7 - rr, q + .5), rr, m, n=10, caps=False)
        for z in (-q * .5, q * .5):
            k.t((x, TOP - 7 - rr, z - .5), (x, TOP - 7 - rr, z + .5), rr * 1.12, 'dark', n=10)
    for _ in range(10):
        x, z = r.uniform(-HALF + 6, HALF - 12), r.uniform(-q + 2, q - 8)
        k.b(x, TOP - r.uniform(6, 13), z, x + r.uniform(3, 9), TOP - 4, z + r.uniform(3, 7), r.choice(('wall', 'dark', 'pale')))
    for _ in range(14):
        x, z, h = r.uniform(-HALF + 4, HALF - 4), r.uniform(-q + 1, q - 1), r.uniform(9, 26)
        k.t((x, TOP - 4, z), (x, TOP - h, z), .08, 'rubber', n=4, caps=False)
        k.b(x - .5, TOP - h - .3, z - .5, x + .5, TOP - h, z + .5, r.choice(('warm', 'cold', 'red', 'cold')))


def terraces(k, s, cells):
    """Homes that climb the side wall: steps of rooms with balconies, up to the ceiling's works."""
    r = k.r
    w, y = s * HALF, 0
    out = [28, 25, 21, 24, 18, 14]
    for i, d in enumerate(out):
        h = (21.6, 18.9, 24.3, 21.6, 24.3, 18.9)[i]
        q = room(y + h) - .6
        x0, x1 = sorted((w, w - s * d))
        side = '-x' if s > 0 else '+x'
        n = r.choice((2, 3))
        for j in range(n):
            a, b = -q + 2 * q * j / n + .5, -q + 2 * q * (j + 1) / n - .5
            p = r.uniform(0, 3.5)
            x0_, x1_ = (x0 + p, x1) if s > 0 else (x0, x1 - p)
            k.b(x0_, y, a, x1_, y + h - 1.6, b, r.choice(WALLS))
            t0, t1, put = k.face(x0_, a, x1_, b, side)
            k.windows(put, t0 + 1, t1 - 1, y + (6 if i == 0 else 1.6), y + h - 3, r.choice(('grid', 'bay', 'strip', 'bay', 'grid')))
            if i == 0:
                put(t0 + 1, t1 - 1, .4, 4.4, .05, .1, r.choice(('window', 'warm', 'cyan')))
            # The step's edge: a rail, plants, washing lamps.
            put(t0, t1, y + h - 1.6, y + h - .4, -.4, .3, 'dark')
            if r.random() < .5:
                put(t0 + 1, t1 - 1, y + h - .4, y + h + .5, -1.4, -.5, 'leaf')
            if r.random() < .4:
                put(t0 + .5, t1 - .5, y + h - 1.8, y + h - 1.62, .1, .34, r.choice(NEON))
            if cells and r.random() < .5 and i in (1, 2, 3):
                c, tone = cells.pop()
                k.plate((x0_, a, x1_, b), side, (t0 + t1) / 2, y + h * .5, 9, 4.5, tone, c, 1.4)
        y += h
    return y


# The atlas of the page (src/ringcity.mjs): 0..7 stand tall, 8..23 lie wide; with the light each one throws.
TALL = [(0, 'pink'), (1, 'cyan'), (2, 'amber'), (3, 'blue'), (4, 'pink'), (5, 'green'), (6, 'amber'), (7, 'cyan')]
WIDE = [(8, 'cyan'), (9, 'pink'), (10, 'amber'), (11, 'blue'), (12, 'pink'), (13, 'cyan'), (14, 'amber'), (15, 'green'), (16, 'blue'), (17, 'pink'), (18, 'cyan'), (19, 'amber'), (20, 'pink'), (21, 'cyan'), (22, 'blue'), (23, 'amber')]


def low(k, x0, z0, x1, z1, h):
    """A low house under the trains: its roof is what one sees, so the light is there."""
    r = k.r
    k.tower(x0, z0, x1, z1, h, ('-x', '+x', '-z', '+z'), neon=r.choice(NEON) if r.random() < .3 else None)


def sector(k, name, i, kind='city'):
    r = k.r
    k.begin(name, i)
    shell(k, kind == 'portal')
    tall, wide = TALL[:], WIDE[:]
    r.shuffle(tall)
    r.shuffle(wide)
    for s in (-1, 1):
        terraces(k, s, wide)
        # The great towers on both sides of the way: a canyon for the trains.
        x0, x1 = (72, 101) if s > 0 else (-101, -72)
        n = r.choice((1, 2, 2))
        for j in range(n):
            h = r.uniform(84, 143) if kind != 'quarter' else r.uniform(96, 143)
            q = room(h) - 1.2
            a, b = -q + 2 * q * j / n + (1.6 if j else 0), -q + 2 * q * (j + 1) / n - (1.6 if j < n - 1 else 0)
            pad = r.uniform(0, 4)
            box = (x0 + (pad if s > 0 else 0), a, x1 - (0 if s > 0 else pad), b)
            neon = r.choice(NEON) if r.random() < .55 else None
            box = k.tower(*box, h, ('-x', '+x', '-z', '+z'), neon=neon)
            side = '-x' if s > 0 else '+x'
            # A tall sign edge on to the trains, a wide one on the face.
            c, tone = tall.pop()
            hs = r.uniform(20, 30)
            k.flag(box, side, r.uniform(box[1] + 3, box[3] - 3), r.uniform(74, min(h - 18, 108)), hs / 4, hs, tone, c)
            if wide and r.random() < .75:
                c, tone = wide.pop()
                w = min(box[3] - box[1] - 6, 18)
                k.plate(box, side, (box[1] + box[3]) / 2, r.uniform(44, 62), w, w / 2, tone, c, 1.6)
            if r.random() < .6:
                y = r.uniform(24, 110)
                k.bridge(*sorted((s * 101, s * 126)), y, (box[1] + box[3]) / 2, r.choice(('warm', 'cyan', 'pink')))
        k.street(s * 107, -L + 2, L - 2, 9, r.choice(('warm', 'cyan')))
        k.street(s * 67, -L + 2, L - 2, 8, r.choice(('pink', 'warm', 'cold')))
    # The low town between them.
    if kind == 'city':
        for x0, x1 in ((-62, -36), (-31, -4), (1, 28), (33, 62)):
            if r.random() < .3:
                h = r.uniform(14, 50)
                low(k, x0, -room(h) + 5, x1, room(h) - 5, h)
            else:
                z = r.uniform(-7, 7)
                h1, h2 = r.uniform(12, 52), r.uniform(12, 52)
                low(k, x0, -room(h1) + 5, x1, z - 2, h1)
                low(k, x0, z + 2, x1, room(h2) - 5, h2)
    elif kind == 'portal':
        portal(k)
    elif kind == 'ramp':
        # Where the trains still climb: their way is free, the piers of it are the page's.
        for x0, x1 in ((-62, -36), (-33, -17), (17, 33), (36, 62)):
            h = r.uniform(16, 48)
            low(k, x0, -room(h) + 5, x1, room(h) - 5, h)
        k.street(0, -L + 2, L - 2, 20, 'cyan')
    else:
        # Under the quarter: its four legs, low roofs between them.
        for x0, x1 in ((-62, -33), (33, 62)):
            h = r.uniform(18, 50)
            low(k, x0, -room(h) + 5, x1, room(h) - 5, h)
        for x0, x1 in ((-14, 14),):
            low(k, x0, -L + 7, x1, L - 7, r.uniform(28, 40))
        for x in (-22, 22):
            for z in (-9, 9):
                k.b(x - 3, 0, z - 3, x + 3, RING['level'] - 8, z + 3, 'concrete')
                for y in range(8, RING['level'] - 10, 9):
                    k.b(x - 3.5, y, z - 3.5, x + 3.5, y + .8, z + 3.5, 'dark')
                k.b(x - .3, 4, z - 3.6, x + .3, RING['level'] - 10, z + 3.6, 'amber')


def portal(k):
    """Where the trains come up through the floor: a mouth of steel in a square of lamps."""
    r = k.r
    w = RING['tube']['half']
    # The way climbs by half a metre for each metre along (30 degrees); -z is where it goes.
    for s in (-1, 1):
        x0, x1 = sorted((s * w, s * (w + 3)))
        k.b(x0, -14, -L, x1, 7, L, 'concrete')
        for z in range(-30, 31, 6):
            k.b(min(x0, x0 - .4), -14, z - .5, max(x1, x1 + .4), 8.4, z + .5, 'dark')
            k.b(s * w - .1, 1, z + 2.6, s * w + .1, 1.3, z + 4.0, 'warm')
        k.b(x0, 7, -L, x1, 7.5, L, 'hazard')
    for z in (2, 14, 26):
        k.b(-w - 4, 9 + (26 - z) * .1, z, w + 4, 12, z + 3, 'dark')
        k.b(-w, 9 + (26 - z) * .1 - .15, z + 1.2, w, 9 + (26 - z) * .1, z + 1.8, 'amber')
        k.glowing((0, 8.6, z + 1.5), (0, -1, 0), 2 * w, 1, RGB['amber'], 900)
    k.b(-w - 5, 11, -1, w + 5, 18, 2, 'dark')
    k.boards.append([len(k.rooms) - 1, 0, 14.5, -1.1, 0, -1, 14, 7, 21])
    k.glowing((0, 14.5, -2), (0, 0, -1), 14, 7, RGB['cyan'], 220)
    for x0, x1 in ((-62, -36), (-33, -16), (16, 33), (36, 62)):
        h = r.uniform(12, 26)
        low(k, x0, -L + 6, x1, L - 6, h)


ORDER = [('a', 'city'), ('b', 'city'), ('quarter', 'quarter'), ('c', 'city'), ('portal', 'portal'), ('ramp', 'ramp'), ('d', 'city')]


def main():
    k = City('ringcity', 47, (), paint=PAINT, glow=GLOW)
    k.boards = []
    for i, (name, kind) in enumerate(ORDER):
        sector(k, name, i, kind)
    n = {}
    for p in k.prims:
        n[int(p[2])] = n.get(int(p[2]), 0) + 1
    print('parts of the sectors', n, flush=True)
    k.cull()
    n = {}
    for p in k.prims:
        n[int(p[2])] = n.get(int(p[2]), 0) + (2 * bin(int(p[15])).count('1') if p[0] == 0 else 4 * int(p[14]))
    print('triangles', n, flush=True)
    k.signs = {'boards': k.boards, 'step': 2 * L}
    k.pack(4096, 2048)
    k.bake(samples={'grey': 32, 'draft': 128}.get(MODE, 700), sky=(.012, .013, .022), sun=0)
    k.write(HERE, quality=88)


main()
