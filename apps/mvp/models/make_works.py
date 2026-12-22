"""The belt station's outside, built by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_works.py -- apps/mvp/models

Writes works.glb: an ice works 950 m long in the station's own frame, y 0 =
the working level, the hangars' gates to +z. It reads from left to right:
the mouth with a block of ice on its rails and the headframe over it, the
tanks, the refinery's columns, the radiators. A machine, not a house: no
rows of windows. `works_hull` is the hull with its bays, `works_top` what
stands on it and behind it. The colliders are the plain volumes of
tools/gen-places.mjs (`buildBelt`); what is drawn keeps to them within a few
metres. No outside assets, no picture textures.
"""
import json
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_models import save, start  # noqa: E402
from make_masses import roof  # noqa: E402
from make_station import Works as Bays  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(HERE, 'belt.json'), encoding='utf8'))
GATES, GW, GH = (-380, -310, -240), 15.7, 12.7
EAST = -200          # west of it the hull is hollow: the rooms of the walk and the hangars


class Works(Bays):
    def turned(self, yaw, make):
        """What `make` builds facing +z, turned about the origin."""
        was = {m: len(v) for m, (v, _) in self.by.items()}
        make()
        c, s = round(math.cos(yaw), 6), round(math.sin(yaw), 6)
        for m, (v, _) in self.by.items():
            for i in range(was.get(m, 0), len(v)):
                x, y, z = v[i]
                v[i] = (x * c + z * s, y, -x * s + z * c)

    def ball(self, c, R, mat, n=24, rough=0.0, squash=1.0):
        """A sphere; `rough` moves its points along the radius: a block of ice."""
        r = random.Random(17)
        rows = n // 2
        verts = [(c[0], c[1] - R * squash, c[2])]
        for i in range(1, rows):
            t = math.pi * i / rows - math.pi / 2
            for j in range(n):
                a = math.tau * (j + (i % 2) * .5 * (rough > 0)) / n
                q = R * (1 + r.uniform(-rough, rough))
                verts.append((c[0] + math.cos(t) * math.cos(a) * q, c[1] + math.sin(t) * q * squash, c[2] + math.cos(t) * math.sin(a) * q))
        verts.append((c[0], c[1] + R * squash, c[2]))
        at = lambda i, j: 1 + (i - 1) * n + j % n
        f = [(0, at(1, j), at(1, j + 1)) for j in range(n)] + [(len(verts) - 1, at(rows - 1, j + 1), at(rows - 1, j)) for j in range(n)]
        f += [(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)) for i in range(1, rows - 1) for j in range(n)]
        self.put(mat, verts, f)

    def row(self, y0, y1, bays, z, d, post='m_hull', big=1.0):
        """A row of bays with posts between them. bays: [(x0, x1, kind)…]. `big`: built from parts that many times larger, for what is never near."""
        if big != 1:
            was = {m: len(v) for m, (v, _) in self.by.items()}
            self.row(y0 / big, y1 / big, [(a / big, b / big, k) for a, b, k in bays], z / big, d / big, post)
            for m, (v, _) in self.by.items():
                v[was.get(m, 0):] = [tuple(c * big for c in p) for p in v[was.get(m, 0):]]
            return
        kinds = {'t': self.tanks, 'f': self.fins, 'r': self.racks, 'p': self.pipes, 'o': self.throat, 'h': self.plates}
        for a, b, k in bays:
            kinds[k](a + 1.6, b - 1.6, y0, y1, z, d)
            for x in (a - 1.4, b - 1.4):
                self.box((x, y0 - 1.6, z), (x + 2.8, y1 + 1.6, z + d + .8), post if self.r.random() < .75 else 'm_pale', .5)

    def ledge(self, x0, x1, y, h, z, d, lamps=.5):
        self.box((x0, y, z), (x1, y + h, z + d), 'm_dark')
        for i in range(int((x1 - x0) / 22)):
            if self.r.random() < lamps:
                x = x0 + 5 + i * 22
                self.box((x, y - .25, z + d - .9), (x + self.r.choice([3, 5, 9]), y, z + d - .4), 'm_lamp' if self.r.random() < .7 else 'm_cold')

    def lattice(self, a, b, w, mat='m_steel', step=None, rod=.35):
        """A square lattice mast or boom from a to b (along one axis), w wide."""
        k = max(range(3), key=lambda i: abs(b[i] - a[i]))
        i, j = [q for q in range(3) if q != k]
        L, n = b[k] - a[k], max(1, round(abs(b[k] - a[k]) / (step or w * 1.4)))

        def p(t, u, v):
            q = [0, 0, 0]
            q[k], q[i], q[j] = a[k] + L * t, a[i] + (b[i] - a[i]) * t + u * w / 2, a[j] + (b[j] - a[j]) * t + v * w / 2
            return tuple(q)
        ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        for u, v in ring:
            self.tube(p(0, u, v), p(1, u, v), rod, mat, 5)
        for s in range(n):
            for q in range(4):
                c, e = ring[q], ring[(q + 1) % 4]
                self.tube(p(s / n, *c), p(s / n, *e), rod * .7, mat, 4)
                c, e = (c, e) if (s + q) % 2 else (e, c)
                self.tube(p(s / n, *c), p((s + 1) / n, *e), rod * .6, mat, 4)

    def deck(self, x, z, R, y, lamps=2):
        """A round platform on a column with its rail."""
        self.tube((x, y - .5, z), (x, y, z), R, 'm_steel', 16)
        n = 16
        P = [(x + math.cos(math.tau * i / n) * (R - .15), z + math.sin(math.tau * i / n) * (R - .15)) for i in range(n)]
        for i in range(n):
            (a, b), (c, d) = P[i], P[(i + 1) % n]
            self.tube((a, y, b), (a, y + 1.1, b), .07, 'm_dark', 4)
            self.tube((a, y + 1.1, b), (c, y + 1.1, d), .07, 'm_pale', 4)
        for i in range(lamps):
            t = self.r.uniform(0, math.tau)
            c = (x + math.cos(t) * (R - .8), z + math.sin(t) * (R - .8))
            self.tube((c[0], y - .8, c[1]), (c[0], y - .5, c[1]), .7, 'm_lamp', 8)


def bays(r, a, b, n, kinds):
    """n bays of uneven width between a and b."""
    w = [r.uniform(.8, 1.25) for _ in range(n)]
    x, out = a, []
    for i, q in enumerate(w):
        e = b if i == n - 1 else x + (b - a) * q / sum(w)
        out.append((x, e, kinds[i % len(kinds)]))
        x = e
    return out


def hull():
    m = Works('works_hull', 51)
    r = m.r
    IN, D = 137, 13
    # The body: solid in the east and below; round the rooms and hangars only its skin.
    m.box((EAST, -108, -IN), (474, 29.4, IN), 'm_hull')
    m.box((-474, -108, -IN), (EAST, -31, IN), 'm_hull')
    m.box((-475, 29.3, -IN), (EAST, 30, 149.9), 'm_hull')
    m.box((EAST, 28.6, -IN), (475, 30, IN), 'm_hull')
    m.box((-475, -31, -IN), (EAST, -30, 149.9), 'm_dark')
    m.box((-475, -30, -IN), (EAST, 29.3, -IN + 1), 'm_hull')
    # The front skin with the gates in it. The numbers and names of the hangars lie on it: it is flat.
    F0, F1 = 148.9, 149.9
    edges = [-475] + [e for g in GATES for e in (g - GW, g + GW)] + [EAST]
    m.box((-475, -30, F0), (EAST, -1, F1), 'm_hull')
    m.box((-475, GH, F0), (EAST, 29.3, F1), 'm_hull')
    for a, b in zip(edges[::2], edges[1::2]):
        m.box((a, -1, F0), (b, GH, F1), 'm_dark')
        n = max(1, round((b - a) / 9))
        for i in range(n):
            u, v = a + (b - a) * i / n + .4, a + (b - a) * (i + 1) / n - .4
            m.box((u, .2, F1 - .1), (v, 3.2, F1 + .05), 'm_hull')
            for q in range(4):
                if r.random() < .3:
                    m.box((u + 1, .8 + q * .5, F1), (v - 1, 1.05 + q * .5, F1 + .25), 'm_steel')
        for x in (a + .9, b - .9):
            if a > -470 or x > -470:
                m.box((x - .8, -2, F1 - .4), (x + .8, GH + 1.6, F1 + 1.4), 'm_dark')
                for q in range(4):
                    m.box((x - .18, 1.4 + q * 2.8, F1 + 1.4), (x + .18, 3.0 + q * 2.8, F1 + 1.5), 'm_lamp')
    m.box((-475, GH + .9, F1 - .2), (EAST, GH + 2, F1 + 1.6), 'm_dark')
    for g in GATES:
        for i in range(5):
            m.box((g - 12 + i * 5.4, GH + .7, F1 + .4), (g - 9.4 + i * 5.4, GH + .9, F1 + 1.2), 'm_cold')
        # A lip under each gate: a deck with a line of light, brackets.
        m.box((g - 17, -2.6, F1 - 1), (g + 17, -.9, F1 + 3), 'm_deck')
        m.box((g - 16.4, -2.2, F1 + 3), (g + 16.4, -1.9, F1 + 3.1), 'm_lamp')
        for x in (g - 13, g, g + 13):
            m.prism([(F1 - .5, -2.6), (F1 + 2.8, -2.6), (F1 - .5, -9)], 'x', x - .5, x + .5, 'm_dark')
    # The name's board and the lamps over it.
    m.box((-374, 15, F1 - .5), (-246, 26, F1 + .05), 'm_dark')
    for i in range(7):
        x = -368 + i * 19.4
        m.tube((x, 26.6, F1), (x, 27.4, F1 + 3), .14, 'm_dark', 5)
        m.box((x - 1.2, 27.1, F1 + 2.4), (x + 1.2, 27.5, F1 + 3.2), 'm_cold')
    m.post = 5
    m.row(15.4, 27.6, [(-474, -424, 'h'), (-424, -376, 'p')], F1 - .3, 2.2)
    m.row(15.4, 27.6, [(-244, -202, 'f')], F1 - .3, 2.2)
    m.row(-27.4, -10.4, bays(r, -474, EAST, 8, 'hphfhpfh'), F1 - .3, 2.4)
    # The front of the rest: bays 13 m deep. Bigger parts than on the main station, more tanks and pipes.
    m.post = 6
    m.row(-107, -72, bays(r, -474, 474, 13, 'pthrofthprtoh'), IN, D, big=2)
    m.row(-68, -34, bays(r, -474, 474, 14, 'horpftohrtphof'), IN, D, big=1.7)
    m.row(-30, -4, bays(r, EAST + 2, 474, 9, 'orhtpfohr'), IN, D, big=1.5)
    m.row(1, 26, bays(r, EAST + 2, 474, 10, 'tphrfothpr'), IN, D, big=1.5)
    for y, h, d in ((-71, 2.4, D + 1.6), (-32.6, 2, D + 1), (27.4, 2.4, D + 2)):
        x0 = EAST if y > -34 else -475
        m.ledge(x0, 475, y, h, IN, d)
    m.ledge(EAST, 475, -3.4, 2.4, IN, D + 1.4)
    m.box((EAST - 2, -31, IN), (EAST + 2, 30, 150.6), 'm_pale', .6)
    m.box((-475, -110, -IN), (475, -107.6, 150), 'm_dark')
    # The back: the same, sparser; the ice spheres stand before it.

    def back():
        m.post = 12
        m.row(-107, -72, bays(r, -474, 474, 8, 'htohrhfh'), IN, D, big=2.6)
        m.row(-68, 0, bays(r, -474, 474, 8, 'hhphfhhp'), IN, D * .7, big=2.6)
        m.row(4, 27, bays(r, -474, 474, 9, 'rfhprohtf'), IN, D, big=2)
        for y in (-71, 1, 27.6):
            m.ledge(-475, 475, y, 2.4, IN, D + 1.2, .3)
    m.turned(math.pi, back)

    # The west end: the mouth in it, its jaws, the lamps round it, the rails that bring the ice.
    X, my0, mz0, _, my1, mz1 = PLAN['mouth']
    m.box((-475, -30, -IN), (-474.2, 29.4, mz0), 'm_hull')
    m.box((-475, -30, mz1), (-474.2, 29.4, 149.9), 'm_hull')
    m.box((-475, -30, mz0), (-474.2, my0, mz1), 'm_hull')
    m.box((-475, my1, mz0), (-474.2, 29.4, mz1), 'm_hull')

    def west():
        m.post = 6
        m.row(-107, -72, bays(r, -IN, IN, 4, 'pthr'), 474, 4, big=1.8)
        m.row(-68, -34, bays(r, -IN, IN, 4, 'htfh'), 474, 4, big=1.8)
        m.row(-28, -2, bays(r, -IN, mz0 - 9, 3, 'fhp'), 474.6, 4)
        m.row(2, 26, bays(r, -IN, mz0 - 9, 3, 'hrh'), 474.6, 4)
        m.row(-28, 26, bays(r, mz1 + 9, IN, 1, 'h'), 474.6, 4)
        for y in (-71, -32.6, 27.2):
            m.ledge(-IN, IN, y, 2.2, 474, 6)
    m.turned(-math.pi / 2, west)
    o = 1.2
    for a, b in (((my1, mz0 - 6), (my1 + 5, mz1 + 6)), ((my0 - 5, mz0 - 6), (my0, mz1 + 6)), ((my0, mz0 - 6), (my1, mz0)), ((my0, mz1), (my1, mz1 + 6))):
        m.box((-483, a[0], a[1]), (-474.4, b[0], b[1]), 'm_paint', .8)
    for a, b in (((my1 + o, mz0 - 4), (my1 + 3.8, mz1 + 4)), ((my0 - 3.8, mz0 - 4), (my0 - o, mz1 + 4)), ((my0, mz0 - 4.6), (my1, mz0 - 1.6)), ((my0, mz1 + 1.6), (my1, mz1 + 4.6))):
        m.box((-484, a[0], a[1]), (-483, b[0], b[1]), 'm_dark')
    for i in range(5):
        z = mz0 + 3 + i * (mz1 - mz0 - 6) / 4
        m.box((-485, my1 + 2, z - 1.4), (-484, my1 + 3.2, z + 1.4), 'm_cold')
        if i % 2 == 0:
            m.box((-485, my0 - 3, z - 1.4), (-484, my0 - 2, z + 1.4), 'm_lamp')
    for z in (mz0 - 3, mz1 + 3):
        m.lattice((-590, my0 - 2, z), (-483, my0 - 2, z), 4, 'm_steel', 8)
        m.box((-592, my0 - 5, z - 3), (-588, my0 + 1, z + 3), 'm_paint', .4)
        m.box((-592.3, my0 - 3, z - 1), (-592, my0 - 1, z + 1), 'm_lamp')
    cz = (mz0 + mz1) / 2
    for x in (-572, -540):
        m.box((x - 2, my0 - 1, mz0 - 5), (x + 2, my0 + 1, mz1 + 5), 'm_dark', .3)
        for s, z in ((-1, mz0 - 3), (1, mz1 + 3)):
            m.tube((x, my0 + 1, z), (x, 6, cz + s * 17), .9, 'm_pale', 10)
            m.ball((x, 6, cz + s * 17), 1.6, 'm_paint', 12)
    m.ball((-556, 5.5, cz), 17, 'm_ice', 18, .11, .82)

    def east():
        m.post = 12
        m.row(-107, -72, bays(r, -IN, IN, 4, 'hfth'), 474, 4, big=2.4)
        m.row(-68, -34, bays(r, -IN, IN, 4, 'rhph'), 474, 4, big=2.4)
        m.row(-28, 26, bays(r, -IN, IN, 4, 'ffff'), 474, 4, big=2.4)
        for y in (-71, -32.6, 27.2):
            m.ledge(-IN, IN, y, 2.2, 474, 6)
    m.turned(math.pi / 2, east)

    # The keel: hoppers, tanks along it, mains.
    for x, w in ((-420, 60), (-300, 44), (-170, 70), (10, 52), (150, 70), (330, 60)):
        m.box((x - w / 2, -118, -70), (x + w / 2, -110, 70), 'm_hull', 3)
        for z in (-38, 38):
            m.prism([(x - w / 2 + 4, -118), (x + w / 2 - 4, -118), (x + 5, -118 - w * .4), (x - 5, -118 - w * .4)], 'z', z - 20, z + 20, 'm_steel')
            m.box((x - 6, -122 - w * .4, z - 16), (x + 6, -118 - w * .4, z + 16), 'm_dark', 1)
            m.box((x - 3, -122.4 - w * .4, z - 10), (x + 3, -122 - w * .4, z + 10), 'm_lamp')
    for z, R, k in ((-104, 9, 'm_pale'), (104, 9, 'm_pale'), (-86, 2.2, 'm_steel'), (84, 3, 'm_paint')):
        m.tube((-440, -122 if R > 5 else -114, z), (440, -122 if R > 5 else -114, z), R, k, 18 if R > 5 else 10)
        for i in range(12):
            x = -430 + i * 78
            y = -122 if R > 5 else -114
            m.tube((x, y, z), (x + 2, y, z), R + .5, 'm_dark', 18 if R > 5 else 10)
            m.box((x - .6, y, z - 1), (x + 2.6, -108, z + 1), 'm_dark')
    m.done()


def column(m, x, z, R, h, top):
    """A refinery column: vessels one on another, decks between them, pipes down its side, a frame at its foot."""
    r = m.r
    y0 = 30
    m.tube((x, y0, z), (x, y0 + 5, z), R * 1.12, 'm_dark', 24)
    n = max(3, round(h / 42))
    y, q = y0 + 5, R
    cuts = sorted(r.uniform(.12, .92) for _ in range(n - 1))
    ys = [y0 + 5] + [y0 + 5 + (h - 5) * ((i + 1) / n * .7 + cuts[i] * .3) for i in range(n - 1)] + [y0 + h]
    for i in range(n):
        a, b = ys[i], ys[i + 1]
        last = i == n - 1
        k = 'm_pale' if i % 2 == 0 else 'm_steel'
        e = min(q * .3, (b - a) * .3)
        m.tube((x, a, z), (x, b - e, z), q, k, 24)
        m.tube((x, b - e, z), (x, b, z), q, k, 24, r2=q * (.45 if last else .86))
        for j in range(1, max(2, int((b - a) / 13))):
            w = a + j * 13
            if w < b - e - 2:
                m.tube((x, w, z), (x, w + .9, z), q + .3, 'm_paint' if j == 1 and i % 2 == 0 else 'm_dark', 24)
        if not last:
            m.deck(x, z, q + 3.2, b - e * .5, 2)
        q *= .88
    for i in range(6):
        t = math.tau * (i + r.uniform(-.2, .2)) / 6
        g = r.choice([.7, 1.0, 1.5])
        c, s = math.cos(t), math.sin(t)
        e = y0 + h * r.uniform(.35, .85)
        d = R + g + .7
        m.tube((x + c * d, y0, z + s * d), (x + c * d, e, z + s * d), g, r.choice(['m_steel', 'm_bronze', 'm_pale']), 9)
        m.tube((x + c * d, e, z + s * d), (x + c * R * .5, e + 2, z + s * R * .5), g, 'm_steel', 9)
    # The frame round the foot.
    f, H = R + 6, min(h * .3, 44)
    for u in (-1, 1):
        for v in (-1, 1):
            m.box((x + u * f - .9, y0, z + v * f - .9), (x + u * f + .9, y0 + H, z + v * f + .9), 'm_dark')
    for i in range(int(H / 11) + 1):
        w = y0 + i * 11
        for s in (-1, 1):
            m.box((x - f, w, z + s * f - .5), (x + f, w + 1, z + s * f + .5), 'm_dark')
            m.box((x + s * f - .5, w, z - f), (x + s * f + .5, w + 1, z + f), 'm_dark')
            if w + 11 < y0 + H + 1:
                m.tube((x - f, w, z + s * f), (x + f, w + 11, z + s * f), .4, 'm_dark', 5)
                m.tube((x + s * f, w, z + f), (x + s * f, w + 11, z - f), .4, 'm_dark', 5)
    if top:
        m.lattice((x, y0 + h - 2, z), (x, y0 + h + 24, z), 3, 'm_dark', 5, .2)


def tank(m, x0, x1, y, z, R):
    """A lying tank on saddles."""
    e = R * .32
    m.tube((x0 + e, y, z), (x1 - e, y, z), R, 'm_pale', 28)
    m.tube((x0 + e, y, z), (x0, y, z), R, 'm_pale', 28, r2=R * .55)
    m.tube((x1 - e, y, z), (x1, y, z), R, 'm_pale', 28, r2=R * .55)
    n = round((x1 - x0) / 24)
    for i in range(n + 1):
        x = x0 + e + (x1 - x0 - 2 * e) * i / n
        m.tube((x - .8, y, z), (x + .8, y, z), R + .5, 'm_paint' if i in (1, n - 1) else 'm_dark', 28)
        m.box((x - 1.4, 30, z - R * .8), (x + 1.4, y - R * .45, z + R * .8), 'm_dark')
    m.box((x0 + e, y + R - .2, z - 2), (x1 - e, y + R + .7, z + 2), 'm_steel')
    for i in range(24):
        x = x0 + e + 2 + (x1 - x0 - 2 * e - 4) * i / 23
        for s in (-1, 1):
            m.box((x - .08, y + R + .7, z + s * 1.9 - .08), (x + .08, y + R + 1.9, z + s * 1.9 + .08), 'm_dark')
    for s in (-1, 1):
        m.box((x0 + e, y + R + 1.8, z + s * 1.9 - .08), (x1 - e, y + R + 1.95, z + s * 1.9 + .08), 'm_pale')


def top():
    m = Works('works_top', 77)
    r = m.r
    busy = []
    cols = [(20, -30, 26, 190), (90, 40, 22, 150), (160, -45, 30, 230), (230, 35, 24, 170), (300, -30, 20, 140), (360, 45, 16, 110)]
    for i, (x, z, R, h) in enumerate(cols):
        column(m, x, z, R, h, i in (0, 2, 3))
        busy.append((x - R - 9, z - R - 9, x + R + 9, z + R + 9))
    # Mains from column to column, on two levels.
    for (x, z, R, h), (x2, z2, R2, h2) in zip(cols, cols[1:]):
        y = 30 + min(h, h2) * r.uniform(.45, .7)
        m.tube((x, y, z), (x2, y - 6, z2), 1.8, 'm_bronze', 10)
        m.tube((x, y - 26, z), (x2, y - 30, z2), 1.2, 'm_steel', 10)
    # The two lying tanks, the spheres of ice water behind the hull.
    for z in (-35, 35):
        tank(m, -260, -60, 55, z, 25)
        busy.append((-264, z - 27, -56, z + 27))
    for i in range(8):
        c = (-300 + i * 92, -30, -198)
        m.ball(c, 38, 'm_pale' if i % 3 else 'm_steel', 28)
        for y, R in ((-30, 39), (-12, 35), (-48, 35)):
            m.tube((c[0], y - .8, c[2]), (c[0], y + .8, c[2]), R, 'm_dark' if y != -30 else 'm_paint', 32)
        for u in (-1, 1):
            for v in (-1, 1):
                m.tube((c[0] + u * 22, c[1] + v * 18, -150), (c[0] + u * 25, c[1] + v * 18, -190), 1.5, 'm_dark', 7)
            m.tube((c[0] + u * 6, 8, c[2]), (c[0] + u * 6, 12, -150), 1.1, 'm_steel', 8)
    # The headframe over the mouth: it lifts what the crusher does not take.
    m.box((-466, 30, -8), (-434, 40, 8), 'm_hull', 1)
    for x in (-468, -432):
        for z in (-10, 10):
            m.tube((x, 30, z), (x * .4 + -450 * .6, 70, z * .5), 1.2, 'm_paint', 8)
    m.lattice((-450, 38, 0), (-450, 70, 0), 9, 'm_dark', 8, .5)
    for z in (-4, 4):
        m.tube((-450, 66, z - .6), (-450, 66, z + .6), 8, 'm_steel', 28)
        m.tube((-450, 66, z - .8), (-450, 66, z + .8), 6.6, 'm_dark', 28)
        m.tube((-450, 66, z - 1.4), (-450, 66, z + 1.4), 1.2, 'm_paint', 12)
    m.box((-453, 74.2, -1.5), (-447, 75, 1.5), 'm_cold')
    busy.append((-474, -14, -426, 14))
    # The gallery from the headframe to the first column: closed, ribbed, on legs.
    m.box((-436, 38, -4.4), (-4, 45, 4.4), 'm_hull', 1.4)
    for i in range(44):
        x = -434 + i * 10
        m.box((x, 37.6, -4.9), (x + .9, 45.5, 4.9), 'm_dark' if i % 4 else 'm_paint')
        if i % 3 == 0:
            for z in (-6, 6):
                m.tube((x + .4, 30, z), (x + .4, 38, z * .6), .6, 'm_dark', 6)
        if i % 5 == 2:
            for z in (-5, 4.6):
                m.box((x + 2, 41, z), (x + 7, 42, z + .4), 'm_lamp')
    busy.append((-440, -9, -2, 9))
    # Pipe racks along both sides of the columns.
    for s in (-1, 1):
        z = s * 77
        for i in range(24):
            x = -58 + i * 19.8
            for q in (-4.4, 4.4):
                m.box((x - .5, 30, z + q - .5), (x + .5, 47, z + q + .5), 'm_dark')
            for y in (38, 46):
                m.box((x - .4, y, z - 5), (x + .4, y + .8, z + 5), 'm_dark')
        for y, dz, R, k in ((40, -3, 1.2, 'm_pale'), (39.6, 0, .8, 'm_steel'), (40, 2.8, 1.1, 'm_bronze'), (48, -2.6, 1.5, 'm_steel'), (47.6, 1, .7, 'm_paint'), (47.8, 3.2, .9, 'm_pale')):
            m.tube((-60, y, z + dz), (400, y, z + dz), R, k, 9)
        busy.append((-62, z - 7, 402, z + 7))
    # The radiators: five wings, their panels hung in frames, a main along the foot.
    for i in range(5):
        x = 401 + i * 16
        for a in range(6):
            z0 = -148 + a * 49.6
            for y0, y1 in ((38, 98), (102, 166)):
                m.box((x - .35, y0, z0 + 1.2), (x + .35, y1, z0 + 47.6), 'm_pale' if (a + i) % 4 else 'm_dark')
                for q in range(1, 6):
                    y = y0 + (y1 - y0) * q / 6
                    m.box((x - .6, y - .3, z0 + 1.2), (x + .6, y + .3, z0 + 47.6), 'm_steel')
            m.box((x - 1, 30, z0 - .8), (x + 1, 170, z0 + .8), 'm_dark')
        m.box((x - 1, 30, 148.6), (x + 1, 170, 150.2), 'm_dark')
        for y in (36, 100, 168):
            m.box((x - 1.1, y - 1.2, -150), (x + 1.1, y + 1.2, 150), 'm_dark' if y != 168 else 'm_paint')
        m.tube((x, 33, -150), (x, 33, 150), 2, 'm_bronze', 10)
    busy.append((394, -150, 475, 150))
    # Two stacks and the mast.
    for x, z in ((420, -100), (440, 100)):
        m.lattice((x, 170, z), (x, 290, z), 7, 'm_steel', 11, .45)
        m.tube((x, 30, z), (x, 288, z), 1.5, 'm_pale', 10)
        m.tube((x, 286, z), (x, 292, z), 2.6, 'm_dark', 12)
    m.lattice((470, 30, 0), (470, 300, 0), 6, 'm_steel', 12, .4)
    for y in (120, 190, 250):
        m.tube((470, y, 0), (478, y + 3, 0), .4, 'm_dark', 6)
        m.tube((478, y + 3, 0), (481, y + 4, 0), 5, 'm_pale', 18, r2=3)
    # What a roof is covered with.
    roof(m, -472, -134, -204, 146, 30, busy, 70)
    roof(m, -198, -134, 392, 148, 30, busy, 120)
    for x, w, h in ((-400, 40, 12), (-330, 26, 18), (-20, 30, 10), (250, 44, 14)):
        for z in (-108, 108):
            if any(x - w / 2 < b[2] and x + w / 2 > b[0] and z - 12 < b[3] and z + 12 > b[1] for b in busy[:12]):
                continue
            m.box((x - w / 2, 30, z - 11), (x + w / 2, 30 + h, z + 11), r.choice(['m_hull', 'm_pale']), 2)
            m.box((x - w / 2 + 2, 30 + h * .6, z + 11), (x - w / 2 + 9, 30.8 + h * .6, z + 11.2), 'm_lamp')
    m.done()


if __name__ == '__main__':
    import make_models as kit
    kit.MATS['m_ice'] = (0xC9DCE6, 0.35, 0.0)
    start()
    hull()
    top()
    save('works', normals=False)
