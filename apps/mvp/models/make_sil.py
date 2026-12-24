"""Three silhouettes of the city to choose from, built by script in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_sil.py -- apps/mvp/models

Writes sil.glb for the page of the samples (dev/look.html), not for the game:
docs/design/city-update/silhouette.md. A body here is a stack of strata, each
a block whose top is another rectangle than its foot, so walls may lean; every
wall gets the dress of the city's masses (make_masses.py): piers, plates,
ledges, slats, a rare light. Metres, x right, y up, z towards us, y 0 = the
city's ground.

    a_lead   «Каскад»: steps climb from the port, a cliff behind, a throat for ships
    b_lead   «Раскол»: a mountain cleft by the rift, bridges across the cleft
    c_lead, c_two, c_three   «Горны»: radiators that stand out of the rift
    mid_*    a store, homes, a plant, an office: up to half of the leader
    field_*, bit_*  the carpet: low works wall to wall, 600 m tiles
"""
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_masses  # noqa: E402  (adds the masses' materials)
from make_masses import Mass  # noqa: E402
from make_models import save, start  # noqa: E402


def lerp(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(a, b))


class Big(Mass):
    """A mass whose walls may lean."""

    def hexa(self, lo, hi, mat):
        """Eight corners: a foot and a head of four points each, in the same order."""
        self.put(mat, list(lo) + list(hi), [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)])

    def beam(self, a, b, w, h, mat):
        """A box along the line from a to b, w wide (level) and h high."""
        d = [q - p for p, q in zip(a, b)]
        L = math.hypot(d[0], d[2]) or 1
        s = (-d[2] / L * w / 2, 0, d[0] / L * w / 2) if math.hypot(d[0], d[2]) > 1e-6 else (w / 2, 0, 0)
        q = lambda p, e, y: (p[0] + e * s[0], p[1] + y, p[2] + e * s[2])
        self.hexa([q(a, -1, -h / 2), q(a, 1, -h / 2), q(b, 1, -h / 2), q(b, -1, -h / 2)], [q(a, -1, h / 2), q(a, 1, h / 2), q(b, 1, h / 2), q(b, -1, h / 2)], mat)

    # ---- a wall: Q = (a, b, c, d), a-b its foot, d-c its head, n outward

    @staticmethod
    def at(Q, u, v):
        return lerp(lerp(Q[0], Q[1], u), lerp(Q[3], Q[2], u), v)

    def plate(self, Q, n, u0, u1, v0, v1, d, mat, sink=2.0, cut=0.0):
        """A plate d proud of the wall; cut: how far its face is drawn in, metres."""
        W, H = math.dist(Q[0], Q[1]), math.dist(Q[0], Q[3])
        cu, cv = min(cut / max(W, 1), (u1 - u0) / 2.2), min(cut / max(H, 1), (v1 - v0) / 2.2)
        lo = [self.at(Q, u, v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        hi = [self.at(Q, u, v) for u, v in ((u0 + cu, v0 + cv), (u1 - cu, v0 + cv), (u1 - cu, v1 - cv), (u0 + cu, v1 - cv))]
        self.hexa([tuple(p[i] - n[i] * sink for i in range(3)) for p in lo], [tuple(p[i] + n[i] * d for i in range(3)) for p in hi], mat)

    def dress(self, Q, n, bay=135, mouths=0, lamps=2, slats=.16, belt=True, rows=(70, 130, 210, 320)):
        R, W, H = self.r, math.dist(Q[0], Q[1]), math.dist(Q[0], Q[3])
        if W < 26 or H < 24:
            return
        k = max(1, round(W / bay))
        T = [i / k + (R.uniform(-.24, .24) / k if 0 < i < k else 0) for i in range(k + 1)]
        # Piers: they carry; some stop short.
        for i, t in enumerate(T):
            w = R.uniform(5, 11) / W
            top = 1 if i in (0, k) or R.random() < .6 else R.uniform(.45, .9)
            self.plate(Q, n, max(0, t - w), min(1, t + w), 0, top, R.uniform(8, 17), 'm_pale' if R.random() < .3 else 'm_hull', cut=3)
        for a, b in zip(T, T[1:]):
            p, q = a + 13 / W, b - 13 / W
            if (q - p) * W < 14:
                continue
            v = R.uniform(.03, .10)
            while v < .94:
                h = min(R.choice(rows) / H, .97 - v)
                if h * H < 14:
                    break
                r = R.random()
                if r < slats and h * H > 30:
                    self.plate(Q, n, p, q, v, v + h, .8, 'm_dark')
                    m = max(2, min(8, int(h * H / 16)))
                    for j in range(m):
                        o = v + h * (j + .2) / m
                        self.plate(Q, n, p, q, o, o + h * .42 / m, 4.5, 'm_steel')
                elif r < slats + .13:
                    self.plate(Q, n, p, q, v, v + h, R.uniform(14, 26), 'm_pale' if R.random() < .45 else 'm_hull', cut=5)
                    if R.random() < .5:
                        self.plate(Q, n, p + 3 / W, q - 3 / W, v + h * .45, v + h * .45 + 2.4 / H, 27, 'm_lamp' if R.random() < .55 else 'm_dark', sink=-12)
                else:
                    self.plate(Q, n, p, q, v, v + h, R.uniform(2, 6), 'm_hull' if R.random() < .7 else 'm_dark', cut=1.5)
                v += h + R.uniform(5, 13) / H
        # Ledges at uneven heights, a cornice.
        if belt:
            y = R.uniform(.3, .6)
            while y < .88:
                self.plate(Q, n, 0, 1, y, y + R.choice((5, 9, 14)) / H, 19, 'm_dark' if R.random() < .7 else 'm_steel')
                y += R.uniform(200, 380) / H
        self.plate(Q, n, 0, 1, 1 - 9 / H, 1, 15, 'm_dark')
        for _ in range(lamps):
            u, v = R.uniform(.05, .9), R.uniform(.06, .95)
            self.plate(Q, n, u, min(.98, u + R.choice((8, 16, 30)) / W), v, v + 2.2 / H, 19.5, 'm_lamp' if R.random() < .8 else 'm_cold', sink=-15)
        # Docks: a row of small mouths over one deck. A single great mouth would read as a window and shrink the wall.
        for _ in range(mouths):
            w, h = R.choice(((30, 13), (38, 16), (24, 11)))
            k = min(R.choice((3, 5, 7)), int((W - 50) / (w + 12)))
            if k < 1 or h + 40 > H:
                continue
            L = k * (w + 12)
            u, v = R.uniform(16, W - L - 16) / W, R.uniform(.12, .8)
            self.plate(Q, n, u - 6 / W, u + (L - 6) / W, v - 3 / H, v + (h + 5) / H, 20, 'm_dark')
            for i in range(k):
                self.plate(Q, n, u + i * (w + 12) / W, u + (i * (w + 12) + w) / W, v, v + h / H, 22, 'm_mouth')
            self.plate(Q, n, u - 9 / W, u + (L - 3) / W, v - 5 / H, v, 46, 'm_deck')

    def stratum(self, lo, hi, y0, y1, walls='NSEW', roof=3, mat='m_hull', **o):
        """A block between two level rectangles (x0, z0, x1, z1): lo at y0, hi at y1. walls: which sides are dressed."""
        P = lambda r, y: [(r[0], y, r[1]), (r[2], y, r[1]), (r[2], y, r[3]), (r[0], y, r[3])]
        a, b = P(lo, y0), P(hi, y1)
        self.hexa(a, b, mat)
        c = [sum(p[i] for p in a + b) / 8 for i in range(3)]
        for s, (i, j) in {'N': (1, 0), 'E': (2, 1), 'S': (3, 2), 'W': (0, 3)}.items():
            if s not in walls:
                continue
            Q = (a[i], a[j], b[j], b[i])
            u, v = [Q[1][k] - Q[0][k] for k in range(3)], [Q[3][k] - Q[0][k] for k in range(3)]
            n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
            L = math.sqrt(sum(q * q for q in n)) or 1
            m = [sum(p[k] for p in Q) / 4 - c[k] for k in range(3)]
            g = 1 if sum(p * q for p, q in zip(n, m)) > 0 else -1
            self.dress(Q, tuple(g * q / L for q in n), **{**{k: v for k, v in o.items() if k != 'at'}, **o.get('at', {}).get(s, {})})
        self.plant(hi, y1, roof)

    def plant(self, r, y, n):
        """What stands on a roof or a terrace."""
        R = self.r
        w, d = r[2] - r[0], r[3] - r[1]
        if w < 40 or d < 40:
            return
        for _ in range(n):
            a, b, h = R.uniform(.08, .30) * w, R.uniform(.08, .30) * d, R.uniform(8, 30)
            x, z = R.uniform(r[0] + 8, r[2] - a - 8), R.uniform(r[1] + 8, r[3] - b - 8)
            self.box((x, y - 1, z), (x + a, y + h, z + b), R.choice(('m_dark', 'm_hull', 'm_steel')), 3)

    def mast(self, x, y, z, h, w=7):
        self.box((x - w, y - 4, z - w), (x + w, y + h, z + w), 'm_dark', top=(w * .7, w * .7))
        self.box((x - 2, y + h, z - 2), (x + 2, y + h + 3, z + 2), 'm_lamp')


# ------------------------------------------------------------------ «Каскад»

def a_lead():
    """Five decks climb from the port to the megadock; behind them a cliff. Ships go in on top, cargo comes down by steps."""
    m = Big('a_lead', 41)
    R = m.r
    X, H = [1560, 1960, 2330, 2720, 3110], [330, 690, 1080, 1500, 1980]
    slices = [(-905, -655, 3, 330), (-635, -405, 4, 110), (-385, -172, 5, -30), (172, 372, 5, 40), (392, 640, 4, 0), (660, 900, 3, 420)]
    for k, (z0, z1, n, late) in enumerate(slices):
        y = -60
        for i in range(n):
            x = X[i] + late + R.uniform(-45, 45)
            if i and x < X[0] + late + 120:
                x = X[0] + late + 120
            y1 = H[i] * (1 if n == 5 else .97 if n == 4 else .93) + R.uniform(-22, 22)
            step = (0, 150, 40, 90, 210, 60)[k]
            back0, back1 = 3660 - step + (46 - 20 * (k % 3)) * i, 3690 - step + (46 - 20 * (k % 3)) * i
            lean = .30 * (y1 - max(y, 0))
            m.stratum((x, z0, back0, z1), (x + lean, z0 + 5, back1, z1 - 5), y, y1, walls='WE' + ('N' if k in (0, 1, 2, 3) else '') + ('S' if k in (2, 3, 4, 5) else ''),
                      roof=0, at={'W': {'mouths': 2 if i < 4 else 1, 'lamps': 5}, 'E': {'mouths': 1, 'slats': .1}, 'N': {'bay': 110}, 'S': {'bay': 110}}, rows=(45, 80, 130, 210))
            # The deck that is left in front of the next step: it works, its lip is lit.
            nx = (X[i + 1] + late if i + 1 < n else back1) - 40
            m.plant((x + lean + 60, z0 + 10, nx, z1 - 10), y1, 5)
            m.box((x + lean - 4, y1 - 3, z0 + 6), (x + lean + 2, y1 + 3, z1 - 6), 'm_lamp')
            y = y1
    # The lintel over the throat, and the throat's two lit edges.
    m.stratum((2380, -180, 3600, 180), (2470, -180, 3600, 180), 640, 1080, walls='WE', roof=2, at={'W': {'mouths': 1, 'lamps': 6}})
    m.stratum((2760, -180, 3640, 180), (2880, -180, 3640, 180), 1080, 1490, walls='WE', roof=2)
    m.stratum((3150, -180, 3680, 180), (3290, -180, 3680, 180), 1490, 1930, walls='WE', roof=3)
    for z in (-168, 168):
        m.box((1700, 632, z - 4), (3600, 640, z + 4), 'm_cold')
        for x in range(1750, 3560, 180):
            m.box((x, 30, z - 5), (x + 9, 600, z + 5), 'm_dark')
    # The great falls: cargo goes down the steps in closed runs, one straight line from the top to the port.
    for z, w in ((-282, 46), (282, 40)):
        m.beam((3260, 1990, z), (1420, 60, z), w, 44, 'm_pale')
        for e in (-1, 1):
            m.beam((3260, 2004, z + e * w * .52), (1420, 74, z + e * w * .52), 5, 30, 'm_dark')
        m.beam((3240, 1996, z), (1460, 126, z), 6, 6, 'm_lamp')
    # The crown: a dock's crane over the cliff's edge.
    for z in (-250, 120):
        m.beam((3180, 2030, z), (3930, 2030, z), 34, 40, 'm_steel')
        m.stratum((3300, z - 40, 3420, z + 40), (3320, z - 30, 3400, z + 30), 1960, 2010, walls='', roof=0, mat='m_dark')
    m.mast(3500, 1975, -60, 110)
    m.done()


# ------------------------------------------------------------------ «Раскол»

GAP = 200  # from the rift's middle to the foot of a cliff


def half(m, side, slices, seed):
    """One bank of the cleft: slices along the rift, each a stack of strata with its cliff over the drop and its steps to the city."""
    R = random.Random(seed)
    for k, (x0, x1, H, fat) in enumerate(slices):
        n = 2 if H < 620 else 3 if H < 1000 else 4 if H < 1500 else 5
        F = {2: (0, .52, 1), 3: (0, .33, .68, 1), 4: (0, .24, .50, .77, 1), 5: (0, .18, .38, .59, .80, 1)}[n]
        out = GAP + fat
        for i in range(n):
            y0, y1 = F[i] * H - (60 if i == 0 else 0), F[i + 1] * H
            inn0, inn1 = GAP + max(0, y0 - 420) * .105, GAP + max(0, y1 - 420) * .105
            lean = (.26 + R.uniform(-.05, .10)) * (y1 - max(y0, 0))
            o1 = max(inn1 + 130, out - lean)
            tip = 8 + 16 * i
            z = lambda a, b: (min(side * a, side * b), max(side * a, side * b))
            (za, zb), (zc, zd) = z(inn0, out), z(inn1, o1)
            cliff, back = ('S', 'N') if side < 0 else ('N', 'S')
            # A side wall is dressed only where it looks out over the neighbour.
            seen = ''.join(w for w, j in (('W', k - 1), ('E', k + 1)) if not 0 <= j < len(slices) or y1 > .8 * slices[j][2])
            m.stratum((x0 + tip * .6, za, x1 - tip * .6, zb), (x0 + tip, zc, x1 - tip, zd), y0, y1, walls='NS' + seen, roof=0,
                      at={cliff: {'mouths': 1 if 100 < y1 < 1300 else 0, 'lamps': 5, 'bay': 76}, back: {'lamps': 3, 'mouths': 1 if i == 0 else 0}, 'E': {'bay': 110}, 'W': {'bay': 110}}, rows=(45, 80, 130, 210), bay=115)
            # The terrace towards the city: plant on it, its lip is lit now and then.
            step = R.uniform(.06, .115) * fat
            if i + 1 < n:
                a, b = z(o1 - step, o1)
                m.plant((x0 + tip + 6, a, x1 - tip - 6, b), y1, 3)
                if (i + k) % 2:
                    m.box((x0 + tip + 20, y1 - 3, side * o1 - 3), (x1 - tip - 20, y1 + 2, side * o1 + 3), 'm_lamp')
            else:
                a, b = z(inn1, o1)
                m.plant((x0 + tip + 6, a + 6, x1 - tip - 6, b - 6), y1, 5)
                # The cleft's edge: one line of light from end to end, broken only where the crest steps.
                m.box((x0 + tip, y1 - 7, side * inn1 - 5), (x1 - tip, y1 + 1, side * inn1 + 5), 'm_lamp')
            out = o1 - step


def b_lead():
    """Two unequal halves of one mountain on the banks of the main rift; ships fly through the cleft to the port."""
    m = Big('b_lead', 52)
    north = [(0, 300, 700, 420), (318, 700, 1180, 640), (720, 1150, 1610, 860), (1170, 1620, 1960, 1040), (1640, 2030, 1790, 980), (2050, 2500, 1380, 860), (2520, 2990, 930, 700), (3010, 3560, 520, 560)]
    south = [(330, 700, 400, 380), (720, 1080, 660, 470), (1100, 1540, 930, 560), (1560, 1960, 1200, 660), (1980, 2430, 1420, 740), (2450, 2880, 1240, 690), (2900, 3330, 820, 580), (3350, 3860, 440, 470)]
    half(m, 1, north, 7)
    half(m, -1, south, 9)
    # Horizontal towers across the cleft: closed bodies, few lights, no arches.
    for x0, x1, y0, y1 in ((430, 560, 300, 352), (905, 1035, 560, 640), (1330, 1545, 880, 1060), (1800, 1900, 640, 700), (2210, 2370, 960, 1070), (2700, 2790, 420, 474)):
        w = GAP + 40 + max(0, y1 - 420) * .105
        m.stratum((x0, -w, x1, w), (x0 + 8, -w, x1 - 8, w), y0, y1, walls='EW', roof=4, bay=170, lamps=2, slats=.08, belt=False)
        for x in (x0 + 12, x1 - 12):
            m.box((x - 2, y0 - 2, -GAP + 10), (x + 2, y0 + .5, GAP - 10), 'm_lamp')
        for z in (-120, 0, 120):
            m.box((x0 + 10, y0 - 12, z - 9), (x1 - 10, y0, z + 9), 'm_dark')
    # The head: the tall half leans out over the cleft. From here they watch the road of ships and swing the cranes over it.
    a, b = 1186, 1604
    lo = [(a, 1380, 420), (a, 1730, -250), (b, 1730, -250), (b, 1380, 420)]
    hi = [(a, 2008, 420), (a, 1885, -250), (b, 1885, -250), (b, 2008, 420)]
    m.hexa(lo, hi, 'm_hull')
    c = [sum(p[i] for p in lo + hi) / 8 for i in range(3)]
    for Q, n, o in (((lo[0], lo[1], hi[1], hi[0]), (-1, 0, 0), {'lamps': 6}), ((lo[2], lo[3], hi[3], hi[2]), (1, 0, 0), {'lamps': 6}),
                    ((lo[1], lo[2], hi[2], hi[1]), (0, 0, -1), {'lamps': 2}), ((lo[0], lo[3], lo[2], lo[1]), (0, -.886, -.463), {'lamps': 3, 'slats': .3})):
        m.dress(Q, n, **{'bay': 90, 'rows': (45, 80, 130, 210), 'belt': False, **o})
    m.box((a + 14, 1800, -272), (b - 14, 1809, -240), 'm_lamp')
    for x in (a + 90, b - 110):
        m.box((x, 1690, -210), (x + 26, 1760, -170), 'm_steel')
        m.box((x + 10, 1250, -193), (x + 16, 1700, -187), 'm_dark')
        m.box((x - 14, 1244, -204), (x + 40, 1262, -176), 'm_pale')
    # What hangs on them: the hull of a barge 380 m long. It says what the head is for.
    m.prism([(-225, 1212), (-206, 1186), (-174, 1186), (-155, 1212), (-160, 1246), (-220, 1246)], 'x', 1206, 1560, 'm_pale')
    m.hexa([(1560, 1212, -225), (1560, 1212, -155), (1560, 1246, -160), (1560, 1246, -220)], [(1592, 1220, -205), (1592, 1220, -175), (1592, 1238, -175), (1592, 1238, -205)], 'm_steel')
    for x in range(1230, 1540, 62):
        m.box((x, 1244, -218), (x + 48, 1262, -162), 'm_dark')
    m.box((1212, 1226, -227), (1556, 1229, -153), 'm_lamp')
    # One edge is lit from the foot to the head: the line by which the mountain is known through the haze.
    for x in (1168, 1622):
        for (y0, z0), (y1, z1) in (((30, 193), (420, 193)), ((420, 193), (1960, 355))):
            P = lambda y, z: [(x - 4, y, z - 4), (x + 4, y, z - 4), (x + 4, y, z + 4), (x - 4, y, z + 4)]
            m.hexa(P(y0, z0), P(y1, z1), 'm_lamp')
    # The long run of cargo up the back of the tall half: a slope of three kilometres.
    for z, y in ((1010, 0), (1074, -22)):
        m.beam((3700, 40 + y, z + 60), (1560, 1420 + y, z - 560), 44, 40, 'm_pale')
        m.beam((3690, 64 + y, z + 60), (1570, 1443 + y, z - 560), 6, 6, 'm_lamp')
    for i in range(8):
        t = (i + .5) / 8
        x, y, z = 3700 - 2140 * t, 40 + 1380 * t, 1100 - 620 * t
        if t < .55:
            m.box((x - 13, -20, z - 40), (x + 13, y - 18, z + 20), 'm_dark', 3)
    m.mast(1300, 1955, 470, 120, 9)
    m.mast(1540, 1955, 490, 70)
    m.mast(2180, 1415, -360, 84)
    m.done()


# ------------------------------------------------------------------ «Горны»

def forge(name, seed, H, r, fins):
    """A radiator over the rift: a core that narrows and opens again, blades round it that carry the heat away."""
    m = Big(name, seed)
    R = m.r
    prof = [(-60, 1.12), (.10, 1.0), (.30, .80), (.55, .64), (.78, .66), (.93, .80), (1.0, .92)]
    Y = [p[0] if p[0] < 0 else p[0] * H for p in prof]
    ring = lambda y, q, k=16, o=0: [(q * math.cos(math.tau * (i + o) / k), y, q * math.sin(math.tau * (i + o) / k)) for i in range(k)]
    for (y0, (_, a)), (y1, (_, b)) in zip(zip(Y, prof), zip(Y[1:], prof[1:])):
        lo, hi = ring(y0, a * r * .62), ring(y1, b * r * .62)
        m.put('m_dark', lo + hi, [tuple(range(15, -1, -1)), tuple(range(16, 32))] + [(i, (i + 1) % 16, 16 + (i + 1) % 16, 16 + i) for i in range(16)])
    for f in range(fins):
        a = math.tau * f / fins
        c, s = math.cos(a), math.sin(a)
        tall = 1 if f % 2 == 0 else R.uniform(.80, .90)
        for (y0, (_, p)), (y1, (_, q)) in zip(zip(Y, prof), zip(Y[1:], prof[1:])):
            if y0 / H >= tall:
                break
            y1 = min(y1, tall * H)
            w0, w1 = r * .115, r * .10
            P = lambda q_, w, y: [(c * q_[0] - s * w, y, s * q_[0] + c * w), (c * q_[0] + s * w, y, s * q_[0] - c * w), (c * q_[1] + s * w, y, s * q_[1] - c * w), (c * q_[1] - s * w, y, s * q_[1] + c * w)]
            foot = 1.32 if y0 < 0 else 1.0
            m.hexa(P((p * r * .5, p * r * foot), w0, y0), P((q * r * .5, q * r), w1, y1), 'm_hull' if f % 3 else 'm_pale')
            # The blade's edge: a dark shoe and slats that run across it.
            m.hexa(P((p * r * foot - 3, p * r * foot + 9), w0 * .45, y0), P((q * r - 3, q * r + 9), w1 * .45, y1), 'm_dark')
        n = int(tall * H / 95)
        for j in range(1, n):
            y = j * tall * H / n
            t = next(i for i in range(len(Y) - 1) if Y[i] <= y <= Y[i + 1] + 1)
            q = prof[t][1] + (prof[t + 1][1] - prof[t][1]) * (y - Y[t]) / (Y[t + 1] - Y[t])
            P = lambda a_, b_, w: [(c * a_ - s * w, 0, s * a_ + c * w), (c * a_ + s * w, 0, s * a_ - c * w), (c * b_ + s * w, 0, s * b_ - c * w), (c * b_ - s * w, 0, s * b_ + c * w)]
            L = P(q * r * .62, q * r + 5, r * .13)
            m.hexa([(x, y, z) for x, _, z in L], [(x, y + 9, z) for x, _, z in L], 'm_steel' if j % 3 else 'm_dark')
    # Collars that tie the blades, with a light under each; the throat glows.
    for v, q, h in ((.135, 1.10, 26), (.40, .84, 18), (.665, .74, 18), (.90, .88, 30)):
        y = v * H
        for A, B, mat, hh in ((q * r * 1.05, q * r * 1.05, 'm_hull', h),):
            lo, hi, l2, h2 = ring(y, A, 24), ring(y + hh, B, 24), ring(y, A * .80, 24), ring(y + hh, B * .80, 24)
            V = lo + hi + l2 + h2
            m.put(mat, V, [f for i in range(24) for f in ((i, (i + 1) % 24, 24 + (i + 1) % 24, 24 + i), (24 + i, 24 + (i + 1) % 24, 72 + (i + 1) % 24, 72 + i), (72 + i, 72 + (i + 1) % 24, 48 + (i + 1) % 24, 48 + i), (48 + i, 48 + (i + 1) % 24, (i + 1) % 24, i))])
        for i in range(0, 24, 2):
            a = math.tau * (i + .5) / 24
            x, z = q * r * 1.055 * math.cos(a), q * r * 1.055 * math.sin(a)
            m.box((x - 5, y + h * .3, z - 5), (x + 5, y + h * .3 + 3, z + 5), 'm_lamp')
    T = ring(H - 14, prof[-1][1] * r * .60)
    m.put('m_mouth', T + ring(H + 1, prof[-1][1] * r * .58), [tuple(range(15, -1, -1)), tuple(range(16, 32))] + [(i, (i + 1) % 16, 16 + (i + 1) % 16, 16 + i) for i in range(16)])
    m.done()


# ------------------------------------------------------------------ what stands under half of the leader

def mid_store():
    """A store: long, blind, gates at the foot, a crane's rail on its back."""
    m = Big('mid_store', 61)
    for x0, x1, h, w in ((-470, -190, 300, 210), (-172, 120, 470, 230), (138, 300, 390, 215), (318, 480, 210, 190)):
        m.stratum((x0, -w, x1, w), (x0 + 14, -w + 74, x1 - 14, w - 50), -60, h * .62, roof=0, at={'S': {'mouths': 1}, 'N': {'mouths': 1}}, slats=.12)
        m.stratum((x0 + 26, -w + 104, x1 - 26, w - 92), (x0 + 60, -w + 128, x1 - 34, w - 110), h * .62, h, roof=3, slats=.15)
    for x in (-330, -30, 220):
        m.box((x - 20, 180, -262), (x + 20, 204, 262), 'm_steel', 3)
    m.done()


def mid_homes():
    """Homes: five leaning sails side by side, lifts on their edges, halls between their feet."""
    m = Big('mid_homes', 62)
    m.stratum((-430, -190, 430, 190), (-400, -160, 400, 150), -60, 130, roof=6, at={'S': {'mouths': 1}})
    for i, (x, h, w) in enumerate(((-350, 430, 74), (-185, 640, 84), (0, 800, 92), (190, 560, 80), (352, 360, 70))):
        lean = .20 * h
        m.stratum((x - w, -150, x + w, 90), (x - w + 12, -150 + lean * .55, x + w - 12, 60 + lean * .55), 120, h * .60, roof=0, bay=74, lamps=5, slats=.2)
        m.stratum((x - w + 18, -138 + lean * .55, x + w - 18, 40 + lean * .55), (x - w + 34, -90 + lean, x + w - 34, 10 + lean), h * .60, h, roof=2, bay=74, lamps=4, slats=.2)
        for e in (-1, 1):
            m.beam((x + e * (w + 6), 110, -40), (x + e * (w - 26), h * .97, -40 + lean), 12, 26, 'm_pale')
    m.done()


def mid_plant():
    """A plant: a low hall on a slope, drums of water, four flues of different height that lean together."""
    m = Big('mid_plant', 63)
    m.stratum((-420, -240, 430, 240), (-330, -190, 410, 200), -60, 170, roof=8, at={'S': {'mouths': 2}, 'W': {'lamps': 4}})
    m.stratum((-120, -150, 390, 130), (-20, -120, 370, 100), 170, 300, roof=4)
    for x, z, h, r in ((90, -40, 640, 34), (180, 20, 760, 38), (265, -50, 560, 32), (335, 30, 470, 30)):
        m.tube((x, 250, z), (x - (h - 250) * .07, h, z), r, 'm_pale', 12, r * .72)
        for v in (.45, .72, .97):
            m.tube((x - (h * v - 250) * .07, h * v, z), (x - (h * v - 238) * .07, h * v + 12, z), r * 1.22, 'm_dark', 12)
    for x, z in ((-250, -90), (-250, 80), (-90, 180)):
        m.tube((x, 160, z), (x, 262, z), 62, 'm_hull', 18, 56)
        m.tube((x, 262, z), (x, 270, z), 60, 'm_dark', 18)
    m.done()


def mid_office():
    """An office: a low long wedge with one deep notch, its big halls to the port."""
    m = Big('mid_office', 64)
    m.stratum((-460, -170, -70, 170), (-380, -130, -80, 140), -60, 360, roof=3, at={'S': {'mouths': 1}, 'W': {'lamps': 6}}, slats=.12)
    m.stratum((-40, -170, 470, 170), (-28, -120, 420, 130), -60, 250, roof=3, slats=.12)
    m.stratum((-10, -110, 390, 120), (0, -84, 280, 96), 250, 560, roof=4, slats=.12, lamps=5)
    m.stratum((-330, -110, -84, 110), (-250, -80, -92, 84), 360, 480, roof=3)
    m.stratum((-100, -90, 10, 90), (-100, -80, 10, 80), 300, 352, walls='NS', roof=1)
    m.done()


FLUES = ((-280, 430), (-140, 560), (0, 500), (140, 610), (280, 390))


def mid_stacks():
    """Five flues in a row on one long table: they smoke, the only thin things in the city."""
    m = Big('mid_stacks', 65)
    m.stratum((-370, -110, 370, 110), (-350, -70, 350, 90), -60, 120, roof=6, bay=180, belt=False, at={'S': {'mouths': 1}})
    for x, h in FLUES:
        m.tube((x, 100, 0), (x, h, 0), 30, 'm_pale', 10, 19)
        for v in (.6, .97):
            m.tube((x, h * v, 0), (x, h * v + 10, 0), 30, 'm_dark', 10)
        m.box((x - 2, h + 12, -28), (x + 2, h + 15, -24), 'm_lamp')
    m.done()


# ------------------------------------------------------------------ the carpet

def works(m, x0, z0, x1, z1, h, fine):
    """One works of the carpet between two trenches: a hall, sheds, tanks, a slope, a stack of two; never a plain slab."""
    R = m.r
    w, d = x1 - x0, z1 - z0
    skin = R.choice(('m_hull', 'm_hull', 'm_hull', 'm_pale', 'm_dark'))
    P = lambda a, b, c, e, y: [(a, y, b), (c, y, b), (c, y, e), (a, y, e)]
    kind = R.random()
    if min(w, d) < 34:
        kind = .5
    if kind < .24:  # sheds: a saw of long roofs, their steep sides lit now and then
        n = max(2, min(5, round(max(w, d) / 48)))
        for i in range(n):
            if w > d:
                a, c = x0 + w * i / n, x0 + w * (i + 1) / n - 3
                m.hexa(P(a, z0, c, z1, 0), P(a, z0 + 4, a + (c - a) * .3, z1 - 4, 10 + h * (.75 if i % 2 else .9)), skin)
            else:
                a, c = z0 + d * i / n, z0 + d * (i + 1) / n - 3
                m.hexa(P(x0, a, x1, c, 0), P(x0 + 4, a, x1 - 4, a + (c - a) * .3, 10 + h * (.75 if i % 2 else .9)), skin)
        return
    if kind < .38:  # tanks on a low table
        m.hexa(P(x0, z0, x1, z1, 0), P(x0 + 3, z0 + 3, x1 - 3, z1 - 3, 10 + h * .22), 'm_dark')
        r = min(w, d) * .40
        n = max(1, min(3, int(max(w, d) / (2.2 * r))))
        for i in range(n):
            t = (i + .5) / n
            c = (x0 + w * t, (z0 + z1) / 2) if w > d else ((x0 + x1) / 2, z0 + d * t)
            m.tube((c[0], 8, c[1]), (c[0], 10 + h * R.uniform(.55, 1.05), c[1]), r, R.choice(('m_pale', 'm_hull')), 9, r * .9)
        return
    if kind < .56:  # a slope: what comes in on top goes out at the foot
        y = 10 + h * R.uniform(.9, 1.5)
        k = R.uniform(.25, .4)
        top = R.choice(((x0, z0, x0 + w * k, z1), (x1 - w * k, z0, x1, z1))) if w > d else R.choice(((x0, z0, x1, z0 + d * k), (x0, z1 - d * k, x1, z1)))
        m.hexa(P(x0, z0, x1, z1, 0), P(top[0] + 2, top[1] + 2, top[2] - 2, top[3] - 2, y), skin)
        m.box((top[0] + 6, y - 1, top[1] + 6), ((top[0] + top[2]) / 2, y + h * .16 + 4, top[3] - 6), 'm_steel')
        return
    y = 10 + h * R.uniform(.45, 1.0)
    lean = R.uniform(.04, .2) * h
    t = (x0 + lean * R.random(), z0 + lean * R.random(), x1 - lean * R.random(), z1 - lean * R.random())
    m.hexa(P(x0, z0, x1, z1, 0), P(*t, y), skin)
    if kind < .78 and min(w, d) > 40:  # a stack of two
        a, c = R.uniform(.05, .4), R.uniform(.05, .4)
        q = (t[0] + (t[2] - t[0]) * a, t[1] + (t[3] - t[1]) * c, t[2] - (t[2] - t[0]) * R.uniform(.05, .3), t[3] - (t[3] - t[1]) * R.uniform(.05, .3))
        y1 = y + h * R.uniform(.35, 1.1)
        m.hexa(P(*q, y - 1), P(q[0] + lean, q[1] + 3, q[2] - 3, q[3] - lean, y1), R.choice(('m_hull', 'm_dark', 'm_pale')))
        t, y = (q[0] + lean, q[1] + 3, q[2] - 3, q[3] - lean), y1
    m.plant(t, y, 2 if fine else 1)
    if fine:
        v = 10 + h * R.uniform(.15, .4)
        m.box((x0 - 2, v, z0 - 2), (x1 + 2, v + R.choice((2, 4)), z1 + 2), 'm_dark')
    if R.random() < .16:
        x, z = (t[0] + t[2]) / 2, (t[1] + t[3]) / 2
        m.tube((x, y, z), (x, y + R.uniform(.6, 1.5) * h, z), R.uniform(6, 12), 'm_pale', 7, 6)


def field(name, seed, high, deep, fine=False):
    """600 m of low works from edge to edge: works side by side, lit streets deep between them; nobody sees a ground."""
    m = Big(name, seed)
    R = m.r
    m.box((-300, -60, -300), (300, 10, 300), 'm_dark')

    def street(x0, z0, x1, z1):
        """Lamps down in a street, in runs of uneven length."""
        along, L = (0, x1 - x0) if x1 - x0 > z1 - z0 else (1, z1 - z0)
        t = R.uniform(0, 60)
        while t < L - 20:
            u = min(L, t + R.uniform(30, 120))
            a, c = (x0 + t, x0 + u) if along == 0 else (z0 + t, z0 + u)
            e = (z0 + z1) / 2 if along == 0 else (x0 + x1) / 2
            V = [(a, 10.6, e - 1.7), (c, 10.6, e - 1.7), (c, 10.6, e + 1.7), (a, 10.6, e + 1.7)] if along == 0 else [(e - 1.7, 10.6, a), (e + 1.7, 10.6, a), (e + 1.7, 10.6, c), (e - 1.7, 10.6, c)]
            m.put('m_lamp', V, [(3, 2, 1, 0)])
            t = u + R.uniform(20, 160)

    def cut(x0, z0, x1, z1, left):
        w, d = x1 - x0, z1 - z0
        if left == 0 or (left < deep - 2 and max(w, d) < 190 and R.random() < .35):
            g = R.choice((2, 3, 5))
            works(m, x0 + g, z0 + g, x1 - g, z1 - g, high * R.choice((.6, .8, 1, 1.2, 1.7)), fine)
            return
        half_ = {deep: 11, deep - 1: 8}.get(left, 0)
        if w > d:
            c = x0 + w * R.uniform(.36, .64)
            if half_:
                street(c - half_, z0, c + half_, z1)
            cut(x0, z0, c - half_, z1, left - 1), cut(c + half_, z0, x1, z1, left - 1)
        else:
            c = z0 + d * R.uniform(.36, .64)
            if half_:
                street(x0, c - half_, x1, c + half_)
            cut(x0, z0, x1, c - half_, left - 1), cut(x0, c + half_, x1, z1, left - 1)
    cut(-300, -300, 300, 300, deep)
    if deep >= 3:
        # A main crosses the tile from side to side: tiles laid side by side go on with each other's.
        y = high * .8 + 16
        m.prism([(-9, y), (-5, y - 6), (5, y - 6), (9, y), (9, y + 12), (5, y + 17), (-5, y + 17), (-9, y + 12)], 'x', -300, 300, 'm_steel')
        for x in range(-270, 300, 90 if fine else 270):
            m.box((x - 4, 0, -4), (x + 4, y, 4), 'm_dark')
    m.done()


def bit(name, seed, high):
    """The smallest tile, 75 or 150 m: two or three works on one table."""
    m = Big(name, seed)
    R = m.r
    m.box((-300, -60, -300), (300, 10, 300), 'm_dark')
    c = R.uniform(-90, 90)
    for r in ((-292, -292, 292, c - 10), (-292, c + 10, 292, 292)) if seed % 2 else ((-292, -292, c - 10, 292), (c + 10, -292, 292, 60), (c + 10, 76, 292, 292)):
        h = high * R.uniform(.5, 1.6)
        k = R.uniform(.02, .3) * min(r[2] - r[0], r[3] - r[1])
        m.hexa([(r[0], 0, r[1]), (r[2], 0, r[1]), (r[2], 0, r[3]), (r[0], 0, r[3])], [(r[0] + k, 10 + h, r[1] + 8), (r[2] - 8, 10 + h, r[1] + 8), (r[2] - 8, 10 + h, r[3] - 8), (r[0] + k, 10 + h, r[3] - 8)], R.choice(('m_hull', 'm_hull', 'm_pale', 'm_dark')))
    m.done()


def bit_near(name, seed, high):
    """The smallest tile where a person stands close to it: the same works with bays, plates and docks on the two long sides, that look to the rift."""
    m = Big(name, seed)
    R = m.r
    m.box((-300, -60, -300), (300, 10, 300), 'm_dark')
    c = R.uniform(-60, 60)
    for i, r in enumerate(((-292, -292, 292, c - 14), (-292, c + 14, 292, 292))):
        h = high * (1.25 if i == seed % 2 else .7)
        k = R.uniform(.04, .16) * 300
        m.stratum(r, (r[0] + k, r[1] + 10, r[2] - 10, r[3] - 10), 0, 10 + h, walls='NS', roof=2, bay=290, lamps=1, slats=.06, belt=False, at={'S': {'mouths': 1}})
    m.done()


if __name__ == '__main__':
    start()
    a_lead()
    b_lead()
    forge('c_lead', 71, 1985, 330, 12)
    forge('c_two', 72, 1080, 230, 10)
    forge('c_three', 73, 830, 190, 10)
    mid_store()
    mid_homes()
    mid_plant()
    mid_office()
    mid_stacks()
    for i, (s, h) in enumerate(((81, 85), (82, 115))):
        field(f'field_{"ab"[i]}', s, h, 5, True)
    for i, (s, h) in enumerate(((91, 90), (92, 120))):
        field(f'field_far_{"ab"[i]}', s, h, 4 - i)
    for i, (s, h) in enumerate(((95, 95), (96, 120))):
        field(f'field_big_{"ab"[i]}', s, h, 5)
    for i, (s, h) in enumerate(((101, 150), (102, 210))):
        bit(f'bit_{"ab"[i]}', s, h)
    bit_near('bit_near_a', 111, 170)
    bit_near('bit_near_b', 112, 215)
    save('sil', normals=False)
