"""The main station's outside, built by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_station.py -- apps/mvp/models

Writes station.glb: `front` is the cargo district's face behind the berths
(the hangars' gates and the recess of berth Д1 stay free), the rest are
modules the page puts on the station's volumes, stretched to them
(tools/gen-places.mjs, `shell`). A station is a machine, not a town: tanks,
radiators, racks of containers, pipes, hangar mouths, rare warm slots of
light, never a grid of windows. No outside assets, no picture textures.
Metres, x right, y up, the front to +z.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_models as kit  # noqa: E402
from make_models import save, start  # noqa: E402
from make_masses import Mass, roof  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FACE = json.load(open(os.path.join(HERE, 'dock.json'), encoding='utf8'))['face']

kit.MATS.update({
    'm_bronze': (0x8A6A4C, 0.42, 0.55), 'm_paint': (0xC25E28, 0.6, 0.05), 'm_blue': (0x35556E, 0.6, 0.05),
})
BOXES = ['m_paint', 'm_blue', 'm_pale', 'm_hull', 'm_dark', 'm_pale']


class Works(Mass):
    """Bays of a machine's front. A bay is x0…x1, y0…y1; `z` is its back, `d` how far it may come out."""
    post = 3   # metres between a railing's posts

    def grow(self, k):
        """The whole mass k times larger: what is seen only from afar is built from fewer, bigger parts."""
        for mat, (v, f) in self.by.items():
            self.by[mat] = ([tuple(c * k for c in p) for p in v], f)

    def beams(self, x0, x1, y0, y1, z, d, mat='m_dark'):
        """A frame of posts with crosses: the bay's open front."""
        n = max(1, round((x1 - x0) / 9))
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            self.box((x - .4, y0, z + d - .9), (x + .4, y1, z + d), mat)
        w = (x1 - x0) / n
        y = y0
        while y < y1 - 4:
            h = min(9, y1 - y)
            self.box((x0, y - .3, z + d - .9), (x1, y + .3, z + d), mat)
            for i in range(n):
                if (i + int(y / 9)) % 2 == 0:
                    a, b = x0 + w * i, x0 + w * (i + 1)
                    self.tube((a, y, z + d - .45), (b, y + h, z + d - .45), .16, mat, 5)
                    self.tube((b, y, z + d - .45), (a, y + h, z + d - .45), .16, mat, 5)
            y += h

    def walk(self, x0, x1, y, z0, z1, lamps=True):
        """A catwalk with a railing a person holds: the measure of everything round it."""
        self.box((x0, y - .3, z0), (x1, y, z1), 'm_steel')
        n = max(1, round((x1 - x0) / self.post))
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            self.box((x - .05, y, z1 - .1), (x + .05, y + 1.1, z1), 'm_dark')
        for h in (.55, 1.1):
            self.box((x0, y + h - .04, z1 - .09), (x1, y + h + .04, z1 - .01), 'm_bronze' if h > 1 else 'm_dark')
        if lamps:
            for i in range(max(1, round((x1 - x0) / 14))):
                x = x0 + 5 + i * 14
                if x < x1 - 1:
                    self.box((x, y - .45, z1 - .7), (x + 1.8, y - .3, z1 - .4), 'm_lamp' if self.r.random() < .7 else 'm_cold')

    def tanks(self, x0, x1, y0, y1, z, d):
        W, r = x1 - x0, self.r
        n = max(1, round(W / min(d * 1.05, 14)))
        R = min(W / n, d) / 2 - .5
        for i in range(n):
            x, zc = x0 + W * (i + .5) / n, z + R + .3
            top = y1 - r.choice([1.5, 1.5, (y1 - y0) * .18])
            self.tube((x, y0, zc), (x, top - R * .5, zc), R, 'm_pale', 20)
            self.tube((x, top - R * .5, zc), (x, top, zc), R, 'm_pale', 20, r2=R * .4)
            y = y0 + 3
            while y < top - R * .6:
                self.tube((x, y, zc), (x, y + .5, zc), R + .22, 'm_dark', 20)
                y += r.choice([5, 7, 9])
            self.tube((x, y0 + (top - y0) * .55, zc), (x, y0 + (top - y0) * .55 + 1.4, zc), R + .25, 'm_paint' if i % 2 else 'm_bronze', 20)
            q = x + R + .5
            for k in range(2):
                self.tube((q, y0, z + 1 + k * 1.5), (q, y1 - 2, z + 1 + k * 1.5), .34, 'm_steel', 7)
        self.walk(x0, x1, y0 + (y1 - y0) * .36, z + d - 1.4, z + d + .2)

    def fins(self, x0, x1, y0, y1, z, d):
        """A radiator bank."""
        self.box((x0, y0, z), (x1, y1, z + d * .3), 'm_dark')
        n = max(1, round((x1 - x0) / 11))
        w = (x1 - x0) / n
        for i in range(n):
            a, b = x0 + w * i + .6, x0 + w * (i + 1) - .6
            y = y0 + 1
            while y < y1 - 1.2:
                self.box((a, y, z), (b, y + .35, z + d * .62), 'm_steel')
                y += 1.5
            for x in (a, b):
                self.box((x - .3, y0, z), (x + .3, y1, z + d * .72), 'm_hull')
        self.tube((x0, y0 + .8, z + d * .8), (x1, y0 + .8, z + d * .8), .6, 'm_bronze', 8)
        self.tube((x0, y1 - .8, z + d * .8), (x1, y1 - .8, z + d * .8), .6, 'm_steel', 8)

    def racks(self, x0, x1, y0, y1, z, d):
        """An open rack: containers of 12 × 2.6 m on its shelves, some places empty."""
        r = self.r
        self.box((x0, y0, z), (x1, y1, z + .6), 'm_dark')
        y = y0
        while y < y1 - 5.8:
            self.box((x0, y, z), (x1, y + .5, z + d), 'm_steel')
            x = x0 + .8
            while x + 6.2 < x1:
                w = 12.2 if x + 12.6 < x1 and r.random() < .7 else 6.1
                if r.random() < .84:
                    for k in range(r.choice([1, 2, 2])):
                        self.box((x, y + .5 + k * 2.6, z + d - 3.4 - (d > 9) * 1.5), (x + w, y + 3.06 + k * 2.6, z + d - .8), r.choice(BOXES))
                x += w + .4
            if r.random() < .5:
                q = r.uniform(x0 + 1, x1 - 5)
                self.box((q, y - .25, z + d - .5), (q + 3.4, y, z + d - .2), 'm_lamp')
            y += 6.2
        self.box((x0, y, z), (x1, y1, z + d), 'm_hull')
        n = max(1, round((x1 - x0) / 13))
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            self.box((x - .35, y0, z), (x + .35, y1, z + d + .2), 'm_dark')

    def pipes(self, x0, x1, y0, y1, z, d):
        r = self.r
        self.box((x0, y0, z), (x1, y1, z + .8), 'm_dark')
        x = x0 + 1
        while x < x1 - 1:
            R = r.choice([.35, .5, .8, 1.3])
            if x + 2 * R > x1 - .4:
                break
            a = y0 if r.random() < .75 else y0 + (y1 - y0) * r.uniform(.1, .5)
            b = y1 if r.random() < .7 else y0 + (y1 - y0) * r.uniform(.6, .9)
            zc = z + .9 + R + r.uniform(0, max(.1, d - 2.4 * R - 1.4))
            m = r.choice(['m_steel', 'm_steel', 'm_bronze', 'm_pale', 'm_hull'])
            self.tube((x + R, a, zc), (x + R, b, zc), R, m, 9)
            for q in ([a] if a > y0 else []) + ([b] if b < y1 else []):
                self.tube((x + R, q, z), (x + R, q, zc + R), R * 1.04, m, 9)
            x += 2 * R + r.choice([.2, .5, 1.1])
        y = y0 + 4
        while y < y1 - 2:
            self.box((x0, y, z), (x1, y + .5, z + d), 'm_hull')
            y += 11

    def throat(self, x0, x1, y0, y1, z, d):
        """A hangar mouth: lit, deep, a deck in front, a hoist over it."""
        w = min(x1 - x0 - 5, 44)
        a, b = (x0 + x1 - w) / 2, (x0 + x1 + w) / 2
        h = min(16, (y1 - y0) * .5)
        y = y0 + 3
        self.box((x0, y0, z), (a - 1, y1, z + d * .7), 'm_hull')
        self.box((b + 1, y0, z), (x1, y1, z + d * .7), 'm_hull')
        self.box((x0, y + h + 1, z), (x1, y1, z + d * .7), 'm_hull')
        self.box((a, y, z), (b, y + h, z + .2), 'm_mouth')
        for x in (a - 1.6, b):
            self.box((x, y - 1, z - 6), (x + 1.6, y + h + 1, z + d + .8), 'm_dark')
            for q in range(3):
                self.box((x + .5, y + 1.5 + q * h / 3, z + d + .8), (x + 1.1, y + 3.4 + q * h / 3, z + d + .95), 'm_cold')
        self.box((a - 1.6, y + h, z - 6), (b + 1.6, y + h + 1.8, z + d + .8), 'm_dark')
        self.box((a - 3, y - 1.4, z - 6), (b + 3, y, z + d + 7), 'm_deck')
        self.box((a - 3, y - 1.5, z + d + 7), (b + 3, y - .1, z + d + 7.2), 'm_lamp')
        # Inside: the ribs of the hall and a ship's shape under cover.
        for i in range(1, 6):
            x = a + (b - a) * i / 6
            self.box((x - .4, y, z), (x + .4, y + h, z + min(1.2, d * .2)), 'm_dark')
        self.box((a, y + h * .8, z), (b, y + h * .8 + .7, z + min(1.6, d * .25)), 'm_dark')
        self.box((a + w * .2, y + 1.2, z + .3), (a + w * .62, y + h * .42, z + d * .55), 'm_steel', 2)
        self.box((a + w * .3, y + h * .42, z + .3), (a + w * .5, y + h * .56, z + d * .42), 'm_dark', 1)
        for i in range(max(1, int((x1 - x0) / 9))):
            x = x0 + 4 + i * 9
            self.box((x, y + h + 4, z + d * .7), (x + 5, y + h + 4.5, z + d * .7 + .3), 'm_dark')
        self.walk(x0, x1, y + h + 3.4, z + d * .7, z + d * .7 + 1.4, False)

    def plates(self, x0, x1, y0, y1, z, d):
        """Closed housings of different depth with a service ledge between them."""
        r = self.r
        y = y0
        while y < y1 - 1:
            h = min(y1 - y, r.choice([9, 14, 20, 26]))
            if y1 - y - h < 5:
                h = y1 - y
            x = x0
            while x < x1 - .5:
                w = min(x1 - x, r.choice([10, 16, 24]))
                if x1 - x - w < 6:
                    w = x1 - x
                q = d * r.uniform(.45, .95)
                m = r.choice(['m_hull', 'm_hull', 'm_hull', 'm_pale', 'm_dark'])
                self.box((x + .3, y + .3, z), (x + w - .3, y + h - 1, z + q), m, .8)
                k = r.random()
                if k < .3 and h > 8:
                    for i in range(int((h - 4) / 1.1)):
                        self.box((x + 1.6, y + 2 + i * 1.1, z + q), (x + w - 1.6, y + 2.5 + i * 1.1, z + q + .35), 'm_steel')
                elif k < .55:
                    self.box((x + 1.4, y + h * .5, z + q), (x + min(w - 1.4, 1.4 + r.choice([2, 4, 7])), y + h * .5 + .7, z + q + .2), 'm_lamp' if r.random() < .8 else 'm_cold')
                    self.box((x + 1, y + h * .5 + .7, z + q), (x + w - 1, y + h * .5 + 1.1, z + q + .8), 'm_dark')
                elif k < .75:
                    for i in range(r.randint(2, 4)):
                        u = r.uniform(x + 1.5, x + w - 1.5)
                        self.tube((u, y + .5, z + q + .35), (u, y + h - 1.5, z + q + .35), .22, 'm_bronze', 6)
                elif w > 12 and h > 10:
                    R = min(w, h) * .26
                    c = (x + w / 2, y + h / 2)
                    self.tube((*c, z + q), (*c, z + q + .7), R + .4, 'm_dark', 20)
                    self.tube((*c, z + q + .7), (*c, z + q + .8), R, 'm_steel', 20)
                    for i in range(3):
                        t = math.pi * i / 3
                        self.box((c[0] - R * abs(math.cos(t)) - .1, c[1] - R * abs(math.sin(t)) - .1, z + q + .8), (c[0] + R * abs(math.cos(t)) + .1, c[1] + R * abs(math.sin(t)) + .1, z + q + .95), 'm_dark')
                x += w
            y += h
            if y < y1 - 6:
                self.walk(x0, x1, y - .4, z, z + d + .6)


def front():
    """The district's face: 660 × 126 m over the terrace, 600 × 20 m over the ledge, the keel under it."""
    m = Works('front', 41)
    r = m.r
    kinds = {'t': m.tanks, 'f': m.fins, 'r': m.racks, 'p': m.pipes, 'o': m.throat, 'h': m.plates}
    # ---- the block over the terrace: its body stands 14 m behind the face, the bays fill the depth
    Z, D = -112, 13
    m.box((-330, 24, -270), (330, 150, Z), 'm_hull')
    # Three storeys of bays; the ledges between them run the whole width at uneven heights.
    rows = [
        (25.5, 40, [(-330, -262, 'r'), (-256, -214, 'o'), (-208, -160, 'h'), (-154, -122, 't'), (-116, -62, 'r'), (-56, -14, 'h'), (-10, 34, 'o'), (40, 78, 'p'), (84, 136, 'r'), (142, 186, 't'), (192, 234, 'o'), (240, 330, 'h')]),
        (76, 98, [(-330, -286, 't'), (-280, -226, 'f'), (-220, -178, 'p'), (-172, -122, 'h'), (122, 160, 'h'), (166, 222, 'f'), (228, 262, 't'), (268, 330, 'r')]),
        (103, 147, [(-330, -250, 'h'), (-244, -196, 'r'), (-190, -150, 'f'), (-144, -84, 'h'), (-78, -36, 'o'), (-30, 26, 'h'), (32, 66, 't'), (72, 128, 'f'), (134, 206, 'h'), (212, 250, 'p'), (256, 330, 'h')]),
    ]
    for y0, y1, bays in rows:
        m.post = 3 if y0 < 40 else 9
        for a, b, k in bays:
            kinds[k](a, b, y0, y1, Z, D)
            # The posts between the bays.
            for x in (a - 3, b):
                m.box((max(-333, x), y0 - 2, Z), (min(333, x + 3), y1 + 1.5, Z + D + 2), 'm_hull' if r.random() < .7 else 'm_bronze', .6)
    for y, h, d in ((23.6, 1.9, 14), (40, 2, 15.5), (73.4, 3, 17), (98, 4, 15), (147, 4, 18)):
        m.box((-334, y, Z - 1), (334, y + h, Z + d), 'm_dark')
        for i in range(34):
            if r.random() < .55:
                x = -322 + i * 19.4
                m.box((x, y - .25, Z + d - .9), (x + r.choice([3, 5, 9]), y, Z + d - .5), 'm_lamp' if r.random() < .75 else 'm_cold')
        if h < 4:
            m.walk(-333, 333, y + h, Z + d - 2, Z + d, False)
    # The name's own field: a quiet plate on a truss, the lamps over it.
    m.box((-330, 42, Z), (-122, 73, Z + 7), 'm_hull')
    m.box((122, 42, Z), (330, 73, Z + 7), 'm_hull')
    m.plates(-330, -124, 43, 73, Z + 7, 7)
    m.plates(124, 330, 43, 73, Z + 7, 7)
    m.box((-118, 42, Z), (118, 98, Z + 8), 'm_dark')
    m.beams(-118, 118, 42, 98, Z + 8, 3.4, 'm_steel')
    m.box((-116, 52, Z + 11.2), (116, 74, Z + 12), 'm_dark', .5)
    for x in range(-104, 110, 26):
        m.tube((x, 75.6, Z + 12), (x, 76.6, Z + 17), .2, 'm_dark', 6)
        m.box((x - 2, 76.2, Z + 16), (x + 2, 76.7, Z + 17.2), 'm_cold')
    m.pipes(-116, 116, 43, 51, Z + 8, 3)
    m.racks(-114, -62, 78, 97, Z + 8, 7)
    m.tanks(-56, 0, 78, 97, Z + 6, 8)
    m.racks(6, 58, 78, 97, Z + 8, 7)
    m.pipes(64, 116, 78, 97, Z + 8, 5)
    # Its other sides and the roof.
    m.k = .5
    m.clad((-330, 24, -270, 330, 150, Z), ('-x', '+x', '-z'), ribs=30, band=36, lamps=9, y0=24)
    m.k = 1
    m.box((-338, 150, -278), (338, 157.8, -92), 'm_bronze', 4)
    roof(m, -334, -276, 334, -94, 157.8, [(mx - 4, -194, mx + 4, -183) for mx in (-300, -120, 120, 300)], 46)
    # ---- the terrace: plant on the district's roof between the block and the edge
    busy = [(-32, -112, 30, -62)]
    m.box((-300, 23.4, -112), (300, 24.4, -60), 'm_hull')
    m.post = 3
    roof(m, -298, -98, 298, -61, 24.4, busy, 76)
    roof(m, -30, -98, 30, -62, 24.4, [], 14)
    # ---- the face over the ledge, x -300…300, y 0…24; the gates and berth Д1's recess stay free
    holes = [(cx - 17.5, cx + 17.5, 13.5) for cx in (-172, -92, 92, 172)] + [(FACE[0] - .5, FACE[3] + .5, FACE[4] + .4)]
    edges = sorted({-300, 300} | {e for h in holes for e in h[:2]})
    for a, b in zip(edges, edges[1:]):
        hole = next((h for h in holes if h[0] <= a and h[1] >= b), None)
        base = hole[2] if hole else 0
        if not hole:
            # At a person's height: closed panels, a rail, doors, a line of light. Nothing stands out of the wall.
            n = max(1, round((b - a) / 6))
            for i in range(n):
                x0, x1 = a + (b - a) * i / n + .1, a + (b - a) * (i + 1) / n - .1
                m.box((x0, .1, -60.3), (x1, 3.1, -59.86 + r.choice([0, .06, .12])), r.choice(['m_hull', 'm_hull', 'm_pale', 'm_dark']))
                k = r.random()
                if k < .3:
                    m.box((x0 + 1.2, .5, -60), (x0 + 3.4, 2.6, -59.7), 'm_steel')
                    m.box((x0 + 1.2, 2.7, -60), (x0 + 3.4, 2.8, -59.66), 'm_lamp')
                elif k < .55:
                    for q in range(5):
                        m.box((x0 + .5, .7 + q * .4, -60), (x1 - .5, .9 + q * .4, -59.68), 'm_steel')
            base = 3.2
        # Over the heads: housings and mains, a gallery, the canopy with its lamps.
        n = max(1, round((b - a) / 38))
        for i in range(n):
            x0, x1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            lo = max(base + .6, 4)
            k = r.choice(['h', 'p', 'f', 'h'])
            kinds[k](x0 + .8, x1 - .8, lo, 20.4, -60.4, 3.6)
            m.box((x0 - .8, lo - .6, -60.4), (x0 + .8, 22, -55.6), 'm_bronze' if i % 2 else 'm_hull', .3)
        for y, R in ((21.2, .55), (22.3, .35)):
            m.tube((a, y, -56.6), (b, y, -56.6), R, 'm_steel', 8)
    m.box((-7.6, 13.3, -60.4), (7.6, 21.9, -55.2), 'm_dark', .3)  # berth Д1's number stands on it (src/dock.mjs)
    m.box((-300, 22.6, -61), (300, 24.6, -54.4), 'm_dark', .4)
    for i in range(38):
        x = -296 + i * 15.8
        m.box((x, 22.4, -55.6), (x + 6, 22.6, -55), 'm_cold' if i % 3 else 'm_lamp')
    for cx in (-172, -92, 92, 172):
        for s in (-1, 1):
            m.box((cx + s * 17.8 - .9, 0, -60.4), (cx + s * 17.8 + .9, 14.4, -58.6), 'm_dark')
            for q in range(4):
                m.box((cx + s * 17.8 - .2, 2 + q * 3, -58.6), (cx + s * 17.8 + .2, 3.6 + q * 3, -58.5), 'm_lamp')
        m.box((cx - 18.7, 13.2, -60.4), (cx + 18.7, 15, -57.6), 'm_dark')
    # ---- the keel: what hangs under the ledge and the district
    for x in range(-296, 300, 16):
        m.prism([(-60, -3.05), (-41, -3.05), (-41.5, -4.4), (-60, -13)], 'x', x - .5, x + .5, 'm_dark')
    for y, z, R, mt in ((-4.6, -44, .7, 'm_steel'), (-5, -46.4, .5, 'm_bronze'), (-5.4, -49, .9, 'm_pale')):
        m.tube((-299, y, z), (299, y, z), R, mt, 9)
    x = -296
    while x < 280:
        w = r.choice([14, 22, 34, 46])
        if not (x < 24 and x + w > -24):
            h = r.choice([5, 9, 16, 24])
            z0 = r.uniform(-150, -90)
            m.box((x, -14 - h, z0), (x + w - 3, -13.9, -62 - r.uniform(0, 10)), r.choice(['m_hull', 'm_dark', 'm_pale', 'm_hull']), 1.5)
            if r.random() < .5:
                m.box((x + 3, -13 - h * .5, -61), (x + 3 + r.choice([3, 6]), -12.4 - h * .5, -60), 'm_lamp')
            if h < 10:
                m.tube((x + w / 2, -14 - h - 5, z0 + 4), (x + w / 2, -14 - h - 5, -66), 4.2, 'm_pale', 14)
                for q in range(4):
                    zz = z0 + 6 + q * (-72 - z0) / 4
                    m.tube((x + w / 2, -14 - h - 5, zz), (x + w / 2, -14 - h - 5, zz + 1), 4.5, 'm_dark', 14)
        x += w
    m.done()


# The modules below are made in a nominal size and stretched to a volume by the page.
POD, HAB = (150, 130, 190), (80, 300, 230)


def pods():
    """A cargo pod: a frame of ribs, the bays between them; its long sides look along z."""
    G = 2
    W, H, L = (c / G for c in POD)
    for name, seed, mix in (('pod_a', 5, 'hrf'), ('pod_b', 15, 'rtp'), ('pod_c', 27, 'hoh')):
        m = Works(name, seed)
        r = m.r
        m.post = 6
        m.box((-W / 2 + 2, 0, -L / 2 + 5), (W / 2 - 2, H, L / 2 - 5), 'm_hull')
        kinds = {'t': m.tanks, 'f': m.fins, 'r': m.racks, 'p': m.pipes, 'o': m.throat, 'h': m.plates}
        xs = [-W / 2 + 3, -W / 2 + 3 + (W - 6) * r.uniform(.28, .4), -W / 2 + 3 + (W - 6) * r.uniform(.62, .74), W / 2 - 3]
        cut = H * r.uniform(.42, .58)
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            k = mix[i]
            if k == 'o':
                m.throat(a + .8, b - .8, cut + .6, H - 2, L / 2 - 5, 4.4)
                m.plates(a + .8, b - .8, 2, cut - 1, L / 2 - 5, 4.4)
            else:
                kinds[k](a + .8, b - .8, 2, cut - 1, L / 2 - 5, 4.4)
                kinds[mix[(i + 1) % 3] if mix[(i + 1) % 3] != 'o' else 'f'](a + .8, b - .8, cut + .6, H - 2, L / 2 - 5, 4.4)
        m.box((-W / 2 + 2, cut - 1, L / 2 - 5), (W / 2 - 2, cut + .5, L / 2 + .5), 'm_dark')
        for x in xs:
            m.box((x - .8, -1, -L / 2 - .5), (x + .8, H + 1, L / 2 + .5), 'm_bronze')
        m.k = .3
        m.clad((-W / 2 + 2, 0, -L / 2 + 5, W / 2 - 2, H, L / 2 - 5), ('-x', '+x', '-z'), ribs=20, band=26, lamps=2)
        m.k = 1
        roof(m, -W / 2 + 1, -L / 2 + 3, W / 2 - 1, L / 2 - 3, H, [], 14)
        for x in (-W * .28, W * .28):
            m.box((x - 7, -8, -L * .36), (x + 7, 0, L * .4), 'm_dark', 2)
            m.tube((x, -11, -L * .4), (x, -11, L * .42), 3.5, 'm_pale', 14)
            for q in range(5):
                z = -L * .36 + q * L * .18
                m.tube((x, -11, z), (x, -11, z + .8), 3.8, 'm_dark', 14)
        m.grow(G)
        m.done()


def habs():
    """The far group's masses: tall, blind, ribbed; light only in deep slots."""
    W, H, L = HAB
    for name, seed in (('hab_a', 3), ('hab_b', 13), ('hab_c', 23)):
        m = Mass(name, seed)
        r = m.r
        m.box((-W / 2 + 3, 0, -L / 2 + 5), (W / 2 - 3, H, L / 2 - 5), 'm_hull', 5)
        v = (-W / 2 + 3, 0, -L / 2 + 5, W / 2 - 3, H, L / 2 - 5)
        m.clad(v, ('-z', '+z'), ribs=24, band=62, lamps=3, mouths=0)
        m.clad(v, ('-x', '+x'), ribs=46, band=70, lamps=3, fine=False)
        for q in range(2):
            u, y = r.uniform(-W / 2 + 10, 4), H * r.uniform(.2, .8)
            m.box((u, y, L / 2 - 6), (u + 24, y + 7, L / 2 - 4.6), 'm_mouth')
            m.box((u - 2, y + 7, L / 2 - 6), (u + 26, y + 9, L / 2 + 3), 'm_dark')
            m.box((u - 3, y - 2, L / 2 - 6), (u + 27, y, L / 2 + 9), 'm_steel')
        # A main up the front and a bronze keel: the group's own mark.
        m.tube((W * .3, 0, L / 2 + 2), (W * .3, H * .9, L / 2 + 2), 3.4, 'm_steel', 10)
        m.box((-W * .5, 0, -3), (W * .5, H + 6, 3), 'm_bronze')
        m.done()
    m = Mass('hab_top', 31)
    m.box((-32, 0, -70), (32, 60, 70), 'm_hull', 5)
    m.clad((-32, 0, -70, 32, 60, 70), ribs=24, band=26, lamps=1, fine=False)
    m.box((-36, 60, -74), (36, 66, 74), 'm_bronze', 4)
    m.roof((-34, 66, -70, 34, 66, 70), 4, 1)
    m.done()


def concourse():
    """The heart of the station: three blunt steps, wide lit slots, the ring's spokes stand on it."""
    G = 5
    m = Works('concourse', 19)
    m.post = 9
    Z = -1266 / G
    X = 51.2
    m.box((-X, -16, -1876 / G), (X, 40, Z), 'm_hull', 1.6)
    m.k = .2
    m.clad((-X, -16, -1876 / G, X, 40, Z), ('-x', '+x', '-z'), ribs=14, band=15, lamps=6, y0=-16)
    for y0, y1, bays in ((-15.4, -1.8, 'hrpf'), (-.4, 15, 'ofht'), (16.4, 38.6, 'hrof')):
        n = len(bays)
        for i, k in enumerate(bays):
            a, b = -X + 2 * X * i / n + .8, -X + 2 * X * (i + 1) / n - .8
            {'t': m.tanks, 'f': m.fins, 'r': m.racks, 'p': m.pipes, 'o': m.throat, 'h': m.plates}[k](a, b, y0, y1, Z, 2.2)
            m.box((a - 1.1, y0 - .8, Z), (a - .3, y1 + 1.2, Z + 2.8), 'm_bronze' if i % 2 == 0 else 'm_hull')
        m.box((-X - .4, y1, Z), (X + .4, y1 + 1.4, Z + 3), 'm_dark')
        m.box((-X + 1, y1 - .14, Z + 2.5), (X - 1, y1 + .02, Z + 2.8), 'm_cold')
    for v, q in (((-190, 200, -1800, 190, 300, -1340), 8), ((-110, 300, -1680, 110, 360, -1460), 6)):
        v = tuple(c / G for c in v)
        m.box(v[:3], v[3:], 'm_hull', 1.2)
        m.clad(v, ribs=q, band=8, lamps=6, y0=v[1])
    m.k = 1
    m.box((-23.2, 72, -1686 / G), (23.2, 73.6, -1454 / G), 'm_bronze', 1)
    roof(m, -50, -1338 / G, 50, -1268 / G, 40, [], 26)
    roof(m, -37, -1450 / G, 37, -1342 / G, 60, [], 16)
    m.grow(G)
    m.done()


def station():
    start()
    front()
    pods()
    habs()
    concourse()
    save('station', normals=False)


if __name__ == '__main__':
    station()
