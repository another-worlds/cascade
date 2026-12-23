"""The moon town «Купол» from outside, built by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_town.py -- apps/mvp/models

Writes town.glb in the settlement's own frame, y 0 = the ground, the field to
+z. The town itself hangs on the walls of a mine shaft; what stands over the
ground is the machine that serves it: `town_port` the hangars' front with the
lock, `town_cap` the drum of the shaft under its armoured cap with the drill's
derrick before it, `town_yard` the smelter, the tanks, the radiators and what
stands round the field. The volumes are `outside` in mine.json, the same that
gen-places.mjs makes the colliders from. No outside assets, no pictures.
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
from make_works import Works as Base, bays  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = json.load(open(os.path.join(HERE, 'mine.json'), encoding='utf8'))['outside']
GATES, GW, GH = (-62, 62), 15.7, 12.7
N = 12
TAN = math.tan(math.pi / N)


class Works(Base):
    def at(self, x, z, yaw, make, y=0.0):
        """What `make` builds round the origin facing +z, turned and set at (x, z)."""
        was = {m: len(v) for m, (v, _) in self.by.items()}
        c, s = math.cos(yaw), math.sin(yaw)
        make()
        for m, (v, _) in self.by.items():
            for i in range(was.get(m, 0), len(v)):
                a, b, d = v[i]
                v[i] = (a * c + d * s + x, b + y, -a * s + d * c + z)

    def facet(self, a0, y0, a1, y1, mat, t=1.0, gap=.8, u0=-1.0, u1=1.0):
        """A plate of the cap over one face of the twelve, from the ring a0, y0 up to a1, y1; u0…u1 its part of the face's width."""
        L = math.hypot(a0 - a1, y1 - y0)
        ny, nz = (a0 - a1) / L, (y1 - y0) / L
        v = []
        for d in (-1.0, t):
            for a, y in ((a0, y0), (a1, y1)):
                w = a * TAN - gap
                v += [(w * u0, y + ny * d, a + nz * d), (w * u1, y + ny * d, a + nz * d)]
        self.put(mat, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])

    def box8(self, c, w, d, h, mat, y=0.0, ch=.3):
        self.box((c[0] - w / 2, y, c[1] - d / 2), (c[0] + w / 2, y + h, c[1] + d / 2), mat, ch)

    def lid(self, a, b, mat):
        """A roof without its underside: from the rooms below one looks through it."""
        self.put(mat, [(x, y, z) for y in (a[1], b[1]) for x, z in ((a[0], a[2]), (b[0], a[2]), (b[0], b[2]), (a[0], b[2]))], [(4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])

    def container(self, x, y, z, L, axis, mat):
        """A freight box 2.5 × 2.6 m with its ribs."""
        a, b = (L, 2.5) if axis == 'x' else (2.5, L)
        self.box((x, y, z), (x + a, y + 2.6, z + b), mat)
        for i in range(1, int(L / 1.5)):
            u = i * 1.5
            if axis == 'x':
                self.box((x + u - .1, y + .2, z - .07), (x + u + .1, y + 2.4, z + b + .07), 'm_dark')
            else:
                self.box((x - .07, y + .2, z + u - .1), (x + a + .07, y + 2.4, z + u + .1), 'm_dark')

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


def port():
    m = Works('town_port', 91)
    r = m.r
    x0, _, z0, x1, H, z1 = OUT['front']
    F0, F1 = z1 - 1, z1
    # The skin round the hangars, the lock and the rooms: the front with its three ways in, the sides, the roof.
    holes = [(-62 - GW, -62 + GW, GH), (-3.4, 3.4, 3.7), (62 - GW, 62 + GW, GH)]
    at = x0
    for a, b, h in [*holes, (x1, x1, 0)]:
        m.box((at, -1, F0), (a, H, F1), 'm_hull')
        if b > a:
            m.box((a, h, F0), (b, H, F1), 'm_hull')
        # At a person's height: closed panels, louvres, a line of light.
        n = max(1, round((a - at) / 6)) if a - at > 3 else 0
        for i in range(n):
            u, v = at + (a - at) * i / n + .15, at + (a - at) * (i + 1) / n - .15
            m.box((u, .15, F1 - .1), (v, 3.3, F1 + r.choice([.04, .1, .16])), r.choice(['m_pale', 'm_hull', 'm_pale', 'm_dark']))
            k = r.random()
            if k < .35:
                for q in range(5):
                    m.box((u + .5, .7 + q * .42, F1), (v - .5, .92 + q * .42, F1 + .3), 'm_steel')
            elif k < .6:
                m.box((u + 1.1, .3, F1), (u + 3.3, 2.7, F1 + .28), 'm_steel')
                m.box((u + 1.1, 2.8, F1), (u + 3.3, 2.92, F1 + .34), 'm_lamp')
        at = b
    m.box((x0, -1, z0), (x0 + 1, H, z1), 'm_hull')
    m.box((x1 - 1, -1, z0), (x1, H, z1), 'm_hull')
    m.box((x0, H - 1, z0), (x1, H, z1), 'm_hull')
    m.box((x0, 12, z0), (x1, H, z0 + 1), 'm_hull')
    # The gates: posts with lamps, a lintel, a hoist beam; the numbers hang over them (the page draws them).
    for g in GATES:
        for s in (-1, 1):
            x = g + s * (GW + 1.1)
            m.box((x - 1.1, 0, F1 - .5), (x + 1.1, GH + 2.4, F1 + 2.2), 'm_paint', .2)
            for q in range(4):
                m.box((x - .2, 1.5 + q * 2.8, F1 + 2.2), (x + .2, 3.1 + q * 2.8, F1 + 2.3), 'm_lamp')
        m.box((g - GW - 2.2, GH, F1 - .5), (g + GW + 2.2, GH + 2.2, F1 + 2.4), 'm_dark', .3)
        for i in range(5):
            m.box((g - 12.4 + i * 5.4, GH - .15, F1 + .4), (g - 9.6 + i * 5.4, GH, F1 + 1.6), 'm_cold')
        # The hall's back over the roof: a vault of flat plates with ribs.
        P = [(g - 29, H), (g + 29, H), (g + 29, H + 3), (g + 21, H + 7), (g - 21, H + 7), (g - 29, H + 3)]
        m.prism(P, 'z', z0 + 2, z1 - 1, 'm_pale')
        for i in range(6):
            z = z0 + 3 + i * 6.8
            m.prism([(g - 30, H), (g + 30, H), (g + 30, H + 3.6), (g + 21.6, H + 8), (g - 21.6, H + 8), (g - 30, H + 3.6)], 'z', z, z + 1, 'm_dark')
        for i in range(5):
            m.box((g - 16 + i * 7, H + 7, z0 + 8), (g - 13 + i * 7, H + 8.6, z0 + 12), 'm_steel', .2)
    # Bays between and beside the gates, over the heads.
    m.post = 4
    for a, b, n, k in ((x0 + 1, -62 - GW - 3, 3, 'hpf'), (-62 + GW + 3, -25, 2, 'ph'), (25, 62 - GW - 3, 2, 'hf'), (62 + GW + 3, x1 - 1, 3, 'fhp')):
        m.row(4.6, H - 2, bays(r, a, b, n, k), F1 - .2, 2.6)
    for g in GATES:
        m.row(GH + 3, H - 1.4, bays(r, g - GW, g + GW, 2, 'hh'), F1 - .2, 1.6)
    # Over the lock: a deep dark portal with the town's name on its board.
    for s in (-1, 1):
        m.box((s * 3.4, 0, F1 - .4), (s * 6.2, 13, F1 + 3.4), 'm_paint', .3)
        m.box((s * 6.2, 0, F1 - .4), (s * 24, 13, F1 + 1.4), 'm_hull', .3)
        for q in range(3):
            m.box((s * 4.6, .8 + q * 1.1, F1 + 3.4), (s * 5, 1.5 + q * 1.1, F1 + 3.5), 'm_lamp')
        m.at(s * 15, F1 + 1.2, 0, lambda: m.pipes(-8.4, 8.4, 4.4, 12.6, 0, 1.8))
        m.at(s * 15.1, F1 + 1.4, 0, lambda: m.skin(8.8, 4.3, 'pplvdhs', 2.2, .7))
    m.box((-24.4, 13, F1 - .4), (24.4, 21, F1 + 3), 'm_dark', .3)
    m.box((-22, 13.8, F1 + 3), (22, 19.4, F1 + 3.15), 'm_dark')
    for i in range(6):
        x = -20 + i * 8
        m.tube((x, 20.4, F1 + 2.8), (x, 21, F1 + 5.6), .12, 'm_steel', 5)
        m.box((x - 1.1, 20.7, F1 + 5), (x + 1.1, 21.1, F1 + 5.8), 'm_cold')
    # A canopy over the first steps outside.
    c = OUT['canopy']
    m.box((c[0], c[1], c[2] - .4), (c[3], c[4], c[5]), 'm_dark', .1)
    m.box((c[0] - .2, c[1] - .2, c[5] - .1), (c[3] + .2, c[4] + .2, c[5] + .25), 'm_paint')
    for z in (445.6, 449.6):
        for s in (-1, 1):
            m.box((s * 3.9 - .16, 0, z - .16), (s * 3.9 + .16, c[1], z + .16), 'm_steel')
        m.box((-1.5, c[1] - .12, z - 1.2), (1.5, c[1], z - .8), 'm_cold')
    # Ledges the whole width, the roof with its plant.
    for y, h, d in ((GH + 2.4, .8, 2.2), (H - 1.2, 1.6, 3.2)):
        for a, b in ((x0, -24.4), (24.4, x1)):
            m.ledge(a, b, y, h, F1 - .5, d, .6)
    for s, x in ((-1, x0), (1, x1)):
        m.at(x, (z0 + z1) / 2, s * math.pi / 2, lambda: (m.row(1, 10, bays(r, -19, 19, 2, 'hp'), 0, 2.4), m.row(11.4, 20.6, bays(r, -19, 19, 2, 'fh'), 0, 2.4), m.ledge(-20, 20, 10.2, 1, 0, 3)))
    busy = [(g - 31, z0, g + 31, z1) for g in GATES]
    roof(m, x0, z0 + 1, x1, z1 - 1, H, busy, 46)
    for x, h in ((-22, 26), (118, 18), (-116, 20)):
        m.lattice((x, H, 420), (x, H + h, 420), 2, 'm_steel', 3, .12)
        m.box((x - .5, H + h, 419.5), (x + .5, H + h + .8, 420.5), 'm_lamp')
    # The rack beside the pad: hoses, pumps and tanks on two decks, a crane jib over them.
    for q, (a, _, c, b, h, d) in enumerate(OUT['racks']):
        s = 1 if a < 0 else -1
        L = (d - c) / 2

        def rack():
            D = b - a
            for y in (4, 8):
                m.box((-L, y, 0), (L, y + .35, D), 'm_steel')
                m.walk(-L, L, y + .35, D - 1.6, D, True)
            m.beams(-L, L, 0, h, 0, D, 'm_dark')
            m.beams(-L, L, 0, h, 0, .9, 'm_dark')
            m.box((-L, h, 0), (L, h + .5, D), 'm_dark')
            for i in range(4):
                x = -L + 5 + i * (2 * L - 10) / 3
                m.tube((x, .3, D * .42), (x, 3.7, D * .42), 1.5, 'm_pale' if i % 2 else 'm_paint', 18)
                m.box((x - 2.2, 4.4, 1), (x + 2.2, 6.6, 4), r.choice(['m_pale', 'm_steel', 'm_hull']), .2)
                m.box((x - 1.6, 5.2, 4), (x + .2, 5.8, 4.08), 'm_lamp')
                m.tube((x, 8.4, D * .4), (x, 10.6, D * .4), 1.1, 'm_steel', 14)
                m.box((x - .9, h + .1 - .3, D - .6), (x + .9, h, D - .2), 'm_cold')
            for i in range(3):
                m.tube((-L, 3.2 + i * .5, .6), (L, 3.2 + i * .5, .6), .2, ('m_bronze', 'm_steel', 'm_paint')[i], 8)
            m.lattice((L * .5, h, D / 2), (L * .5, h + 7, D / 2), 1.6, 'm_paint', 2.4, .1)
            m.lattice((L * .5, h + 6.4, D / 2 - 2), (L * .5, h + 6.4, D + 5), 1.2, 'm_paint', 2, .09)
        m.at(a if s > 0 else b, (c + d) / 2, s * math.pi / 2, rack)
    m.done()


def cap():
    m = Works('town_cap', 17)
    r = m.r
    cx, cz, A, Y0, Y1 = (OUT['drum'][k] for k in ('cx', 'cz', 'a', 'y0', 'y1'))
    p = OUT['podium']
    # The podium over the rooms: a skin, its sides in bays, its roof a yard of plant.
    m.lid((p[0], p[4] - 1, p[2]), (p[3], p[4], p[5]), 'm_hull')
    m.box((p[0], -2, p[2]), (p[0] + 1, p[4], p[5]), 'm_hull')
    m.box((p[3] - 1, -2, p[2]), (p[3], p[4], p[5]), 'm_hull')
    m.box((p[0], -2, p[2]), (p[3], p[4], p[2] + 1), 'm_hull')
    L = (p[5] - p[2]) / 2
    m.post = 6
    for s, x in ((-1, p[0]), (1, p[3])):
        m.at(x, (p[2] + p[5]) / 2, s * math.pi / 2, lambda: (m.row(.6, 11.4, bays(r, -L, L, 9, 'hprhtfohp'), 0, 4), m.ledge(-L, L, 12, 2.2, 0, 5, .6)))
    m.at((p[0] + p[3]) / 2, p[2], math.pi, lambda: (m.row(.6, 11.4, bays(r, -120, 120, 8, 'phrhtphf'), 0, 4), m.ledge(-122, 122, 12, 2.2, 0, 5, .5)))
    # The drum: a body and two storeys of bays on each of its twelve sides.
    w = A * TAN
    # The body is a shell: the shaft's own roof stands inside it.
    ring = [(cx + math.sin(math.tau * (i + .5) / N) * A / math.cos(math.pi / N), cz + math.cos(math.tau * (i + .5) / N) * A / math.cos(math.pi / N)) for i in range(N)]
    m.put('m_hull', [(x, y, z) for y in (Y0 - .5, Y1) for x, z in ring], [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)])
    kinds = 'hpfhtrhohpfh'
    for i in range(N):
        a = math.tau * i / N

        def side():
            k = kinds[i:] + kinds[:i]
            m.row(Y0 + 2, Y0 + 15, bays(r, -w + 2, w - 2, 4, k), A - .4, 5, big=1.3)
            m.row(Y0 + 18, Y1 - 3, bays(r, -w + 2, w - 2, 3, k[5:]), A - .4, 5, big=1.3)
            for y, h, d in ((Y0 + 15.6, 1.8, 6.5), (Y1 - 2, 3, 8)):
                u = (A + d) * TAN
                m.box((-u, y, A - 1), (u, y + h, A + d), 'm_dark')
                for q in range(6):
                    if r.random() < .6:
                        x = -u + 5 + q * 2 * u / 6
                        m.box((x, y - .3, A + d - 1), (x + r.choice([2, 4, 7]), y, A + d - .4), 'm_lamp' if r.random() < .7 else 'm_cold')
        m.at(cx, cz, a, side)
        # The buttress between two sides runs up over the cap.
        c, s = math.sin(a + math.pi / N), math.cos(a + math.pi / N)
        k = 1 / math.cos(math.pi / N)
        q = lambda d, y: (cx + c * d * k, y, cz + s * d * k)
        m.at(cx, cz, a + math.pi / N, lambda: m.box((-2.6, Y0, A * k - 3), (2.6, Y1 + 1, A * k + 5), 'm_pale' if i % 3 else 'm_paint', .8))
        rib = [q(A + 1, Y1 + 1), q(A - 40, Y1 + 15), q(27, Y1 + 24)]
        for e, f in zip(rib, rib[1:]):
            m.tube(e, f, 2.0, 'm_dark', 6)
        m.tube(q(A - 40, Y1 + 13), q(A - 40, Y1 + 19), 2.8, 'm_paint', 10)
        # The armour: two plates to a side, hatches and louvres on them.

        def plates():
            lo, hi = (A - .5, Y1 + .5, A - 40, Y1 + 14), (A - 40, Y1 + 14, 27, Y1 + 23)
            m.facet(*lo, 'm_pale' if i % 4 else 'm_hull', .8, 1.2)
            m.facet(*hi, 'm_hull' if i % 3 else 'm_pale', .8, 1.2)
            for g in (lo, hi):
                n = r.randint(2, 4)
                for j in range(n):
                    t0 = (j + r.uniform(.08, .2)) / n
                    t1 = (j + r.uniform(.6, .9)) / n
                    e = lambda t: (g[0] + (g[2] - g[0]) * t, g[1] + (g[3] - g[1]) * t)
                    u0 = r.uniform(-.86, .1)
                    u1 = min(.86, u0 + r.uniform(.4, 1.1))
                    m.facet(*e(t0), *e(t1), r.choice(['m_hull', 'm_dark', 'm_steel', 'm_pale']), r.uniform(1.3, 2.6), 1.2, u0, u1)
                    if r.random() < .5:
                        z = t1 + .02
                        m.facet(*e(z), *e(z + .012), 'm_lamp', 1.5, 1.2, u0, min(u1, u0 + .25))
        m.at(cx, cz, a, plates)
    # The lantern: a lit ring, a small cap, the mast.
    y = Y1 + 23
    m.tube((cx, y - 3, cz), (cx, y + 7, cz), 25, 'm_dark', 24)
    m.tube((cx, y + 2, cz), (cx, y + 4.6, cz), 25.3, 'm_cold', 24)
    for i in range(24):
        t = math.tau * i / 24
        m.box8((cx + math.sin(t) * 25.4, cz + math.cos(t) * 25.4), 1.2, 1.2, 11, 'm_steel', y - 3)
    m.tube((cx, y + 7, cz), (cx, y + 8.4, cz), 27.5, 'm_hull', 24)
    m.tube((cx, y + 8.4, cz), (cx, y + 13, cz), 24, 'm_pale', 24, r2=9)
    m.lattice((cx, y + 12, cz), (cx, y + 44, cz), 4, 'm_steel', 5, .22)
    m.box8((cx, cz), 1.6, 1.6, 1.4, 'm_lamp', y + 44)
    # Mains from the cap down to the podium.
    for t, R_ in ((.6, 2.2), (2.3, 1.6), (3.9, 2.4), (5.2, 1.6)):
        c, s = math.sin(t), math.cos(t)
        g = lambda d, h: (cx + c * d, h, cz + s * d)
        m.tube(g(44, Y1 + 24), g(A + 10, Y1 + 4), R_, 'm_bronze', 12)
        m.tube(g(A + 10, Y1 + 5), g(A + 10, 2), R_, 'm_bronze', 12)
        for h in (4, 18, 32):
            m.tube(g(A + 10, Y0 + h), g(A + 10, Y0 + h + 1), R_ + .5, 'm_dark', 12)
    # The derrick of the drill, right over the hall one walks through; its winch house behind it.
    b = OUT['derrick']
    x, z, H = (b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[4]
    m.box((x - 9, p[4], z - 3), (x + 9, p[4] + 5, z + 9), 'm_hull', .6)
    m.lattice((x, p[4], z), (x, H - 8, z), 9, 'm_paint', 7, .42)
    m.box((x - 6, H - 8, z - 6), (x + 6, H - 6.8, z + 6), 'm_dark')
    m.lattice((x, H - 7, z), (x, H, z), 5, 'm_dark', 4, .3)
    for q in (-1.4, 1.4):
        m.tube((x + q - .3, H - 1.6, z), (x + q + .3, H - 1.6, z), 2.6, 'm_steel', 20)
    for h in range(int(p[4]) + 9, int(H) - 10, 12):
        m.box((x - 5.4, h, z - 5.4), (x + 5.4, h + .4, z + 5.4), 'm_steel')
        m.box((x - 5.5, h + .4, z + 5.1), (x - 2, h + .8, z + 5.5), 'm_cold')
        m.box((x + 2, h + .4, z + 5.1), (x + 5.5, h + .8, z + 5.5), 'm_lamp')
    m.tube((x, p[4], z), (x, H - 9, z), .8, 'm_steel', 12)
    m.box((x + 14, p[4], z + 8), (x + 34, p[4] + 9, z + 22), 'm_pale', .8)
    m.box((x + 16, p[4] + 5, z + 22), (x + 30, p[4] + 5.7, z + 22.2), 'm_lamp')
    for q in (-1, 1):
        m.tube((x + q * 1.4, H - 1.6, z), (x + 22 + q * 3, p[4] + 9, z + 14), .1, 'm_dark', 5)
    busy = [(x - 10, z - 6, x + 36, z + 24), (cx - w - 6, p[2], cx + w + 6, cz + A + 9)]
    for i in range(N):
        t = math.tau * (i + .5) / N
        busy.append((cx + math.sin(t) * 95 - 34, cz + math.cos(t) * 95 - 34, cx + math.sin(t) * 95 + 34, cz + math.cos(t) * 95 + 34))
    roof(m, p[0] + 1, cz + 60, p[3] - 1, p[5], p[4], busy, 60)
    roof(m, p[0] + 1, p[2] + 1, p[3] - 1, cz - 60, p[4], busy, 24)
    m.done()


def heap(m, x, z, R, h, seed):
    """A heap of ore: a rough cone."""
    r = random.Random(seed)
    n, rows = 22, 5
    v = [(x + r.uniform(-1, 1), h, z + r.uniform(-1, 1))]
    for i in range(1, rows + 1):
        for j in range(n):
            t = math.tau * (j + (i % 2) * .5) / n
            q = R * i / rows * (1 + r.uniform(-.07, .07))
            v.append((x + math.cos(t) * q, h * (1 - i / rows) ** 1.12 + (r.uniform(-.5, .5) if i < rows else -.4), z + math.sin(t) * q))
    f = [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
    for i in range(rows - 1):
        a, b = 1 + i * n, 1 + (i + 1) * n
        f += [(a + j, a + (j + 1) % n, b + (j + 1) % n, b + j) for j in range(n)]
    m.put('m_ore', v, f)


def yard():
    m = Works('town_yard', 29)
    r = m.r
    # The smelter: a hall in bays on every side, two glowing mouths to the field.
    a, _, c, b, H, d = OUT['smelter']
    x, z, W, D = (a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2
    m.box((a + 4, -1, c + 4), (b - 4, H, d - 4), 'm_hull')
    m.post = 5
    for yaw, L, E, kinds in ((0, W, D, 'ohho'), (math.pi / 2, D, W, 'phtrh'), (math.pi, W, D, 'hprh'), (-math.pi / 2, D, W, 'hftph')):
        m.at(x, z, yaw, lambda: (m.row(1, 20, bays(r, -L + 5, L - 5, len(kinds), kinds), E - 4.4, 4), m.row(23, H - 4, bays(r, -L + 5, L - 5, len(kinds) - 1, kinds[::-1]), E - 4.4, 3.4),
                                 m.ledge(-L, L, 20.6, 1.8, E - 5, 6, .6), m.ledge(-L, L, H - 3, 2.6, E - 5, 6, .4)))
    roof(m, a + 4, c + 4, b - 4, d - 4, H, [], 40)
    for i in range(3):
        m.prism([(c + 20 + i * 30, H), (c + 38 + i * 30, H), (c + 38 + i * 30, H + 4), (c + 20 + i * 30, H + 10)], 'x', a + 14, b - 14, 'm_dark')
        m.box((a + 16, H + 2, c + 38 + i * 30), (b - 16, H + 3, c + 38.2 + i * 30), 'm_mouth')
    for q in OUT['stacks']:
        x, z, R, h = q
        m.tube((x, 0, z), (x, 8, z), R + 2, 'm_dark', 20)
        m.tube((x, 0, z), (x, h, z), R, 'm_pale', 20, r2=R * .7)
        for i, t in enumerate((.3, .55, .8, .93)):
            m.tube((x, h * t, z), (x, h * t + 3, z), R * (1 - .3 * t) + .3, 'm_paint' if i % 2 else 'm_dark', 20)
        m.deck(x, z, R + 3, h * .8, 3)
        m.tube((x, h - .4, z), (x, h + .5, z), R * .5, 'm_mouth', 14)
    # The gallery that brings the ore from the shaft.
    g = OUT['gallery']
    m.box(g[:3], g[3:], 'm_hull', .8)
    z = (g[2] + g[5]) / 2
    n = round((g[3] - g[0]) / 7)
    for i in range(n + 1):
        u = g[0] + (g[3] - g[0] - .8) * i / n
        m.box((u, g[1] - .4, g[2] - .5), (u + .8, g[4] + .5, g[5] + .5), 'm_paint' if i % 4 == 0 else 'm_dark')
        if i % 3 == 1:
            m.box((u + 1.6, g[1] + 3, g[5]), (u + 5.4, g[1] + 3.8, g[5] + .3), 'm_lamp')
            for s in (-1, 1):
                m.tube((u, 0, z + s * 8), (u, g[1], z + s * 3), .7, 'm_dark', 7)
    # Silos.
    for i, (x, z, R, h) in enumerate(OUT['silos']):
        m.tube((x, 5, z), (x, h - 4, z), R, 'm_pale' if i % 2 else 'm_steel', 28)
        m.tube((x, h - 4, z), (x, h, z), R, 'm_hull', 28, r2=R * .4)
        for t in (5, h * .4, h - 5.4):
            m.tube((x, t, z), (x, t + 1.2, z), R + .4, 'm_dark' if t != h * .4 else 'm_paint', 28)
        for q in range(8):
            t = math.tau * q / 8
            m.box8((x + math.cos(t) * (R - 1), z + math.sin(t) * (R - 1)), 1.6, 1.6, 5.4, 'm_dark')
        m.lattice((x, 0, z + R + 1.6), (x, h + 2, z + R + 1.6), 1.8, 'm_steel', 3.4, .1)
        m.box((x - .5, h * .62, z + R + .3), (x + .5, h * .62 + 7, z + R + .5), 'm_lamp' if i % 2 else 'm_cold')
        if i:
            q = OUT['silos'][i - 1]
            m.box((min(x, q[0]), h - 1, z - 2), (max(x, q[0]), h + 2.4, z + 2), 'm_hull', .4)
    # The spheres of water and air, the tall tanks behind them.
    for i, (x, y, z, R) in enumerate(OUT['spheres']):
        m.ball((x, y, z), R, 'm_pale' if i % 3 else 'm_steel', 26)
        m.tube((x, y - .7, z), (x, y + .7, z), R + .8, 'm_paint' if i == 1 else 'm_dark', 30)
        for q in range(8):
            t = math.tau * (q + .5) / 8
            m.tube((x + math.cos(t) * R, 0, z + math.sin(t) * R), (x + math.cos(t) * (R - .4), y, z + math.sin(t) * (R - .4)), .7, 'm_dark', 8)
        m.box((x - 1.5, y + R - .3, z - 1.5), (x + 1.5, y + R + 1.6, z + 1.5), 'm_steel')
        m.box((x - 4, 1, z + R - 1), (x + 4, 4.4, z + R + 2), 'm_hull', .3)
        m.box((x - 2.6, 3, z + R + 2), (x + .6, 3.5, z + R + 2.1), 'm_lamp')
    for i, (x, z, R, h) in enumerate(OUT['tanks']):
        m.tube((x, 0, z), (x, h - 3, z), R, 'm_pale' if i % 2 == 0 else 'm_hull', 28)
        m.tube((x, h - 3, z), (x, h, z), R, 'm_pale', 28, r2=R * .55)
        for t in (.25, .5, .75):
            m.tube((x, h * t, z), (x, h * t + .8, z), R + .35, 'm_dark' if t != .75 else 'm_paint', 28)
        m.tube((x + R + 1.2, 0, z), (x + R + 1.2, h * .9, z), .7, 'm_bronze', 8)
    x0, x1 = OUT['tanks'][0][0], OUT['tanks'][-1][0]
    z = OUT['tanks'][0][1] + OUT['tanks'][0][2] + 5
    for y, dz, R, k in ((6, 0, 1.1, 'm_bronze'), (6, 2.6, .8, 'm_steel'), (9.4, 1.2, 1.3, 'm_pale')):
        m.tube((x0 - 20, y, z + dz), (x1 + 20, y, z + dz), R, k, 10)
    for i in range(12):
        x = x0 - 18 + i * (x1 - x0 + 36) / 11
        m.box((x - .4, 0, z - 1.6), (x + .4, 11, z - .8), 'm_dark')
        m.box((x - .4, 0, z + 3.6), (x + .4, 11, z + 4.4), 'm_dark')
        for y in (4.4, 7.8, 10.8):
            m.box((x - .35, y, z - 1.6), (x + .35, y + .5, z + 4.4), 'm_dark')
    # The power house and its radiators.
    a, _, c, b, H, d = OUT['power']
    x, z, W, D = (a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2
    m.box((a + 3, -1, c + 3), (b - 3, H, d - 3), 'm_hull')
    for yaw, L, E, kinds in ((0, W, D, 'fhp'), (math.pi / 2, D, W, 'hfthp'), (math.pi, W, D, 'hph'), (-math.pi / 2, D, W, 'phfht')):
        m.at(x, z, yaw, lambda: (m.row(1, H - 4, bays(r, -L + 4, L - 4, len(kinds), kinds), E - 3.4, 3), m.ledge(-L, L, H - 3, 2.4, E - 4, 5, .5)))
    roof(m, a + 3, c + 3, b - 3, d - 3, H, [], 24)
    for x0, _, z0, x1, h, z1 in OUT['radiators']:
        x = (x0 + x1) / 2
        n = 4
        for i in range(n):
            u, v = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
            m.box((x - .3, 6, u + .8), (x + .3, h - 1, v - .8), 'm_pale' if i % 3 else 'm_steel')
            for q in range(1, 7):
                y = 6 + (h - 7) * q / 7
                m.box((x - .55, y - .25, u + .8), (x + .55, y + .25, v - .8), 'm_steel')
            m.box((x - 1, 0, u - .8), (x + 1, h, u + .8), 'm_dark')
        m.box((x - 1, 0, z1 - .8), (x + 1, h, z1 + .8), 'm_dark')
        m.box((x - 1.2, h - 1.4, z0), (x + 1.2, h, z1), 'm_paint')
        m.tube((x, 4, z0), (x, 4, z1), 1.5, 'm_bronze', 10)
    # Heaps and the boom that feeds them.
    for i, (x, z, R, h) in enumerate(OUT['heaps']):
        heap(m, x, z, R, h, 5 + i)
    x, z = OUT['heaps'][0][0], OUT['heaps'][0][1]
    sx = OUT['smelter'][0] + 30
    m.lattice((sx, 34, OUT['smelter'][5]), (sx, 34, z), 4.4, 'm_paint', 6, .24)
    m.box((sx - 1.4, 34.6, OUT['smelter'][5]), (sx + 1.4, 35.4, z), 'm_dark')
    m.lattice((sx, 0, z - 30), (sx, 34, z - 30), 5, 'm_steel', 6, .3)
    m.lattice((sx, 34, z), (x, 34, z), 4.4, 'm_paint', 6, .24)
    m.box((x - 2, 31, z - 2), (x + 2, 36, z + 2), 'm_dark', .4)
    # The mast.
    x, z, h = OUT['mast']
    m.lattice((x, 0, z), (x, h, z), 5, 'm_steel', 8, .3)
    for y in (h * .45, h * .7, h * .88):
        m.tube((x, y, z), (x, y + 1, z + 5), .3, 'm_dark', 6)
        m.tube((x, y + 1, z + 5), (x, y + 1.6, z + 7.4), 3.4, 'm_pale', 16, r2=2)
    # Round the field: walls against the engines' dust, freight in stacks, lamp masts.
    for x0, _, z0, x1, h, z1 in OUT['walls']:
        s = 1 if x0 < 0 else -1           # the side that looks at the field
        x = x1 if s > 0 else x0
        prof = [(x, 0), (x - s * 1.6, h), (x - s * 3, h), (x - s * 6, 0)]
        m.prism(prof, 'z', z0, z1, 'm_pale')
        n = round((z1 - z0) / 11)
        for i in range(n + 1):
            z = z0 + (z1 - z0 - 1) * i / n
            m.prism([(x + s * .5, 0), (x - s * 1.2, h + .6), (x - s * 3.4, h + .6), (x - s * 6.6, 0)], 'z', z, z + 1, 'm_dark' if i % 4 else 'm_paint')
            if i % 2:
                m.box((x - s * 1.0, h * .62, z + 3), (x - s * .5, h * .62 + .5, z + 7), 'm_lamp')
    # The deflector behind the pad: a leaning wall on struts, it takes the engines' blast.
    x0, _, z0, x1, h, z1 = OUT['deflector']
    m.prism([(z0, 0), (z0 + 2.6, h), (z0 + 3.2, h), (z0 + 1, 0)], 'x', x0, x1, 'm_steel')
    for i in range(9):
        x = x0 + (x1 - x0 - .6) * i / 8
        m.prism([(z0 + .8, 0), (z0 + 3, h - .3), (z0 + 3.4, h - .3), (z1, 0)], 'x', x, x + .6, 'm_dark')
        m.prism([(z0 - .25, 0), (z0 + 2.4, h + .15), (z0 + 2.9, h + .15), (z0 + .6, 0)], 'x', x, x + .3, 'm_paint' if i % 4 == 0 else 'm_dark')
    for q in range(1, 6):
        y = h * q / 6
        m.box((x0, y - .12, z0 + 2.6 * y / h - .22), (x1, y + .12, z0 + 2.6 * y / h + .1), 'm_dark')
    m.box((x0, h, z0 + 2.4), (x1, h + .3, z0 + 3.4), 'm_paint')
    for x0, _, z0, x1, h, z1 in OUT['freight']:
        tiers, rows = round(h / 2.7), int((z1 - z0) / 2.9)
        for i in range(rows):
            top = tiers - (r.random() < .4) - (r.random() < .25)
            for q in range(max(1, top)):
                m.container(x0 + .2 + r.uniform(0, .3), q * 2.7, z0 + i * 2.9, x1 - x0 - .6, 'x', r.choice(['m_paint', 'm_blue', 'm_pale', 'm_pale', 'm_steel', 'm_hull']))
    for x, z in OUT['lamps']:
        m.lattice((x, 0, z), (x, 17, z), 1.2, 'm_steel', 2, .08)
        m.box((x - 2.6, 17, z - .5), (x + 2.6, 18, z + .5), 'm_dark')
        for i in range(3):
            m.box((x - 2.2 + i * 1.6, 17.1, z - .62), (x - 1.0 + i * 1.6, 17.8, z + .62), 'm_cold')
    m.done()


if __name__ == '__main__':
    import make_models as kit
    kit.MATS['m_ore'] = (0x4A413A, 0.95, 0.0)
    start()
    port()
    cap()
    yard()
    save('town', normals=False)
