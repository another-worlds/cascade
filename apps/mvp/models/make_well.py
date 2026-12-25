"""The ring shaft under the port and the room that rides in it, built and lit in Blender (ADR 0104).

    blender --background --factory-startup --python apps/mvp/models/make_well.py -- [grey|draft|final]

Every part stands by itself, far from the others, and src/hangars/deep.mjs puts
it where it belongs: one tier of the ring (repeated down the shaft, turned each
time), the tier with the openings of the deep hangar, the vault, one length of
the masts with their racks, the cradle under the room, one side of the carriage
with its two drives (the other side is the same, turned), a counterweight, the
bridge into the hangar, and the room itself. `AT` in the head of the model says
where each of them was built. Metres; y 0 is the floor of each part.
Writes well_parts.bin, well_parts.json and well_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side  # noqa: E402
from hangar_dress import lamp, plates  # noqa: E402

PORT = json.load(open(os.path.join(HERE, '../../../crates/cascade-core/data/mvp-hangars.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'deep.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
PAINT = {'wall': (.30, .32, .33), 'pale': (.60, .61, .60), 'dark': (.062, .066, .074), 'plate': (.17, .175, .182), 'teal': (.05, .115, .17)}
ROOM, WELL, GRID = PORT['private']['room'], PLAN['well'], PORT['grid']
HW, HL = ROOM['half']
RH = ROOM['h']
STAND = PORT['private']['stand']
SX, SZ = GRID['x0'] + (STAND[0] - GRID['col0']) * GRID['pitch'], GRID['rows'][STAND[1]]
CX, CZ = WELL['at']
R, H, N = WELL['r'], WELL['tier'], WELL['facets']
W = 2 * R * math.tan(math.pi / N)
FLOOR = PLAN['floor']
SHAFT = PLAN['shaft']['half']
# Where each part is built, x; far enough that none lights or shades another.
AT = {'ring': 0, 'dock': 400, 'vault': 800, 'mast': 1100, 'cradle': 1300, 'weight': 1500, 'bridge': 1700, 'cell': 1900, 'drive': 2100}


class Facet:
    """One flat side of the ring seen from its middle: t along it to the right, y up, d into the wall."""

    def __init__(self, k, ox, i):
        self.k, self.a, self.ox = k, 2 * math.pi * i / N, ox

    def p(self, t, y, d):
        r, c, s = R + d, math.cos(self.a), math.sin(self.a)
        return (self.ox + s * r + c * t, y, -c * r + s * t)

    def box(self, t0, t1, y0, y1, d0, d1, mat, cut=.03, **o):
        self.k.obox(self.p((t0 + t1) / 2, (y0 + y1) / 2, (d0 + d1) / 2), (abs(t1 - t0), abs(y1 - y0), abs(d1 - d0)), mat, ry=-self.a, cut=cut, **o)

    def tube(self, a, b, r, mat, **o):
        self.k.tube(self.p(*a), self.p(*b), r, mat, **o)

    def spot(self, a, b, color, power, angle=80):
        self.k.spot(self.p(*a), self.p(*b), color, power, angle, reach=30)


def bone(f, r, lit):
    """What every side of the ring has: the pylons, the deck to walk on with its rail, the beam above."""
    e = W / 2
    for s in (-1, 1):
        f.box(s * e - s * 1.1, s * e, 0, H, -1.5, 1.2, 'dark', .08)
        f.box(s * e - s * .8, s * e - s * .5, 1.4, H - 2, -1.56, -1.5, lit if s > 0 else 'steel', 0)
        f.box(s * e - s * 1.3, s * e, 0, 1.5, -1.7, 1.2, 'hazard', .05)
    f.box(-e, e, -1.1, -.1, -3.1, 1.2, 'dark', .06)
    f.box(-e, e, -.1, 0, -3.1, 1.2, 'plate', .02)
    f.box(-e, e, -.75, -.45, -3.16, -3.1, 'orange', 0)
    for y, rr in ((1.1, .05), (.6, .03)):
        f.tube((-e, y, -3.0), (e, y, -3.0), rr, 'orange' if y > 1 else 'steel', n=8, caps=False)
    for i in range(9):
        t = -e + W * (i + .5) / 9
        f.box(t - .04, t + .04, 0, 1.1, -3.04, -2.96, 'dark', 0)
    f.box(-e, e, H - 3.4, H - 1.1, -.9, 1.2, 'wall', .06)
    f.box(-e, e, H - 3.0, H - 2.7, -.96, -.9, 'steel', 0)
    for j, (rr, m) in enumerate(((.22, 'steel'), (.14, 'brass'), (.18, 'teal'))):
        f.tube((-e, H - 1.6, -1.4 - j * .5), (e, H - 1.6, -1.4 - j * .5), rr, m, n=10, caps=False)
    for t in (-6.4, 0, 6.4):
        f.box(t - 1.3, t + 1.3, -1.2, -1.1, -2.2, -1.7, 'warm' if lit == 'warm' else 'cold', 0)


def shut(f, r, tone='wall'):
    """A box with its gate down."""
    f.box(-9.6, 9.6, 0, 14.6, .5, 1.2, 'dark', 0)
    for s in (-1, 1):
        f.box(s * 8.6, s * 9.7, 0, 14.6, -.4, .8, 'wall', .08)
    f.box(-9.7, 9.7, 12.8, 14.6, -.5, .8, 'wall', .08)
    for i in range(5):
        y = .1 + i * 2.52
        f.box(-8.5, 8.5, y, y + 2.44, .1 + .04 * i, .5, tone if i else 'dark', .05)
        for j in range(7):
            t = -7.6 + j * 15.2 / 6
            f.box(t - .1, t + .1, y + .1, y + 2.34, .0 + .04 * i, .2, 'steel', .01)
    f.box(-8.5, 8.5, .1, .7, -.02, .1, 'hazard', 0)
    for s in (-1, 1):
        f.box(s * 5.2 - .8, s * 5.2 + .8, 13.4, 13.7, -.56, -.5, 'amber', 0)


def ship(f, r):
    """A hull on its pallet: long body, cabin, pods, feet."""
    f.box(-5.3, 5.3, .02, .3, 2.0, 20.6, 'plate', .02)
    f.box(-2.1, 2.1, 2.2, 5.4, 3.4, 18.4, 'pale', .5)
    f.box(-1.6, 1.6, 3.2, 5.0, 2.2, 5.0, 'black', .4)
    for s in (-1, 1):
        f.box(s * 2.0, s * 4.6, 2.6, 4.6, 8.2, 17.6, r.choice(['wall', 'steel', 'orange']), .35)
        f.tube((s * 3.3, 3.6, 17.4), (s * 3.3, 3.6, 19.2), .9, 'dark', n=16)
        for d in (6, 15):
            f.box(s * 2.4 - .2, s * 2.4 + .2, .3, 2.6, d - .2, d + .2, 'dark', .04)
    f.box(-.2, .2, 5.3, 7.2, 14.6, 18.0, 'orange', .1)


def crates(f, r):
    for d in (4, 9, 14):
        for t in (-6.6, -2.2, 2.2, 6.6):
            if r.random() < .75:
                h = r.choice([2.4, 2.4, 4.9, 7.4])
                for q in range(round(h / 2.45)):
                    f.box(t - 2.0, t + 2.0, .02 + q * 2.45, 2.4 + q * 2.45, d, d + 4.6, r.choice(['teal', 'wall', 'orange', 'pale', 'steel']), .06)


def opened(f, r, what):
    """A box with its gate up: one looks into it."""
    warm = r.random() < .6
    for s in (-1, 1):
        f.box(s * 8.6, s * 9.7, 0, 14.6, -.4, 23, 'wall', .08)
        for i in range(4):
            f.box(s * 8.5, s * 8.62, .4, 8.6, 2 + i * 5.2, 6.4 + i * 5.2, 'pale' if i % 2 else 'dark', .02)
        f.box(s * 8.44, s * 8.6, 9.2, 9.6, 1, 22, 'warm' if warm else 'cold', 0)
    f.box(-9.7, 9.7, 12.8, 14.6, -.5, .8, 'wall', .08)
    f.box(-8.6, 8.6, 12.6, 13.2, .8, 23, 'dark', .02)
    f.box(-8.6, 8.6, -.1, .01, -.1, 23, 'plate', 0)
    f.box(-8.6, 8.6, 0, 12.7, 22.4, 23, 'wall', 0)
    f.box(-7, 7, 1, 8.4, 22.2, 22.4, 'pale', .05)
    f.box(-8.6, 8.6, 0, .012, .1, .6, 'hazard', 0)
    f.box(-8.5, 8.5, 11.4, 12.8, .1, .4, 'steel', .05)
    for d in (4, 12, 19):
        f.box(-5.6, 5.6, 12.4, 12.6, d - .3, d + .3, 'warm' if warm else 'cold', 0)
    if what:
        what(f, r)


def works(f, r):
    """Machines of the shaft: pipes as thick as a person is tall, a fan behind its grate."""
    f.box(-9.7, 9.7, 0, 14.6, 1.6, 2.2, 'dark', 0)
    f.tube((0, 7.4, -.3), (0, 7.4, 1.8), 5.0, 'steel', n=32)
    f.tube((0, 7.4, -.36), (0, 7.4, -.3), 4.5, 'black', n=32)
    f.tube((0, 7.4, -.6), (0, 7.4, -.3), 1.0, 'orange', n=20)
    for i in range(8):
        a = i * math.pi / 4
        f.k.obox(f.p(2.7 * math.cos(a), 7.4 + 2.7 * math.sin(a), -.42), (3.5, .75, .08), 'steel', ry=-f.a, rz=a, cut=.02)
    for t, rr, m in ((-8.2, .95, 'wall'), (-6.2, .6, 'teal'), (6.3, .7, 'brass'), (8.3, .9, 'steel')):
        f.tube((t, 0, .6), (t, 14.6, .6), rr, m, n=18, caps=False)
        for y in (2, 7.4, 12.6):
            f.tube((t, y - .2, .6), (t, y + .2, .6), rr + .16, 'dark', n=18)
    f.box(-3.4, 3.4, 13.4, 13.6, -.4, -.3, 'red', 0)


def plain(f, r):
    """A blind wall in three heights, with a ladder of lamps."""
    f.box(-9.7, 9.7, 0, 14.6, .9, 1.2, 'dark', 0)
    for i in range(4):
        a = -9.6 + i * 4.8
        for y0, y1, m in ((.1, 1.4, 'dark'), (1.6, 7.2, r.choice(['wall', 'wall', 'pale'])), (7.6, 14.4, r.choice(['wall', 'wall', 'dark']))):
            f.box(a + .06, a + 4.74, y0, y1, r.choice([.1, .3]), .9, m, .07)
    f.box(-9.6, 9.6, 7.24, 7.56, -.06, .9, 'dark', .02)
    for t in (-7.2, 2.4):
        f.box(t - .9, t + .9, 7.34, 7.46, -.1, -.06, 'cold', 0)


SIDES = ['shut', 'ship', 'works', 'shut', 'crates', 'plain', 'shut', 'pale', 'ship', 'works', 'shut', 'empty', 'plain', 'shut', 'crates', 'shut', 'works', 'ship']


def side(f, kind, r):
    if kind == 'shut':
        shut(f, r)
    elif kind == 'pale':
        shut(f, r, 'pale')
    elif kind == 'works':
        works(f, r)
    elif kind == 'plain':
        plain(f, r)
    else:
        opened(f, r, {'ship': ship, 'crates': crates, 'empty': None}[kind])


def tier(k, name, special=()):
    ox = AT[name]
    eyes = [(ox + q * math.sin(a), y, -q * math.cos(a)) for q in (12, 30, 46) for a in [i * math.pi / 5 for i in range(10)] for y in (-26, -8, 4, 10, 26, 44)]
    k.room(name, 4.2, eyes=eyes)
    r = k.r
    for i in range(N):
        f = Facet(k, ox, i)
        lit = 'warm' if i % 3 else 'cold'
        if i in special:
            special[i](k, f, r)
            continue
        bone(f, r, lit)
        side(f, SIDES[i], r)
        # The lamps under the deck above throw their light down the wall.
        for t in (-6.4, 6.4):
            f.spot((t, H - 1.4, -2.4), (t * .8, 0, .4), 0xffb46a if lit == 'warm' else 0xb4dcff, 520, 95)


def dock_side(k, f, r):
    """The side with the way of the room into the deep hangar."""
    e, up = W / 2, FLOOR - (WELL['top'] - H * (WELL['dock'] + 1))
    a, top = HW + .75, up + RH + .7
    for s in (-1, 1):
        f.box(s * a, s * e, 0, H, -1.5, 3.4, 'dark', .1)
        f.box(s * (a + .02), s * (a - .06), up - 1.4, top, -1.3, 3.2, 'hazard', 0)
        f.box(s * (a + .5), s * (a + .8), 1, H - 1, -1.58, -1.5, 'amber', 0)
    f.box(-a, a, top, H, -1.5, 3.4, 'wall', .1)
    f.box(-a, a, top, top + .5, -1.7, 3.4, 'hazard', .04)
    f.box(-e, e, -1.1, up - 1.6, -1.6, 3.4, 'dark', .06)
    for i in range(6):
        t = -7.5 + i * 3
        f.box(t - .9, t + .9, top + 1.0, top + 1.3, -1.6, -1.5, 'warm', 0)
    for t in (-7, 7):
        f.spot((t, H - 1.2, -3), (t * .6, 0, -6), 0xffb46a, 900, 100)


def balcony_side(k, f, r):
    """The side with the balcony of the deep hangar: a wide opening."""
    ox, e = AT['dock'], W / 2
    up = FLOOR - (WELL['top'] - H * (WELL['dock'] + 1))
    x0, _, x1, _ = PLAN['balcony']
    h = PLAN['balcony_h']
    # The opening is square to the city, the side is not: the cheeks are wider than it.
    t0, t1 = (x0 - CX - R * math.sin(f.a)) / math.cos(f.a) + .4, (x1 - CX - R * math.sin(f.a)) / math.cos(f.a) - .4
    for a, b in ((-e, t0 - 1.2), (t1 + 1.2, e)):
        f.box(a, b, 0, H, -.4, 1.4, 'dark', .08)
    for a, b in ((t0 - 1.2, t0), (t1, t1 + 1.2)):
        f.box(a, b, 0, H, -.9, 2.6, 'wall', .08)
    f.box(t0, t1, up + h, H - 1.1, -.4, 2.6, 'wall', .08)
    f.box(t0, t1, up + h, up + h + .4, -.7, 2.6, 'orange', .03)
    f.box(t0, t1, -1.1, up - .5, -.4, 2.6, 'dark', .06)
    f.box(-e, e, H - 3.4, H - 1.1, -.9, 1.2, 'wall', .06)
    for i in range(3):
        t = t0 + (t1 - t0) * (i + .5) / 3
        f.box(t - 1.2, t + 1.2, up + h - .06, up + h, .2, .6, 'warm', 0)
    # The deck itself on its brackets, its lamps below.
    bx0, bz1, bx1, bz0 = PLAN['balcony']
    X = [x - CX + ox for x in (bx0, bx1)]
    Z = [z - CZ for z in (bz1 + 4.5, bz0)]
    k.box((X[0], up - .5, Z[0]), (X[1], up - .12, Z[1]), 'dark', .04)
    k.box((X[0], up - .12, Z[0]), (X[1], up, Z[1]), 'plate', .02)
    k.box((X[0], up - .42, Z[1]), (X[1], up - .22, Z[1] + .06), 'orange', 0)
    for i in range(4):
        x = X[0] + .5 + (X[1] - X[0] - 1) * i / 3
        k.obox((x, up - 2.4, Z[1] - 3.2), (.5, .6, 7.4), 'steel', rx=.55, cut=.03)


def vault(k):
    """The vault over the shaft with the mouths of the room's way and of the people's lift."""
    ox = AT['vault']
    eyes = [(ox + q * math.sin(a), y, -q * math.cos(a)) for q in (4, 25, 50) for a in [i * math.pi / 4 for i in range(8)] for y in (-60, -30, -12)]
    k.room('vault', 3.6, eyes=eyes)
    c = PLAN['lift']['car']
    mouths = [[SX - SHAFT[0], SZ - SHAFT[1], SX + SHAFT[0], SZ + SHAFT[1]], [c[0] - .5, c[1] - .5, c[2] + .5, c[3] + .5]]
    mouths = [[m[0] - CX, m[1] - CZ, m[2] - CX, m[3] - CZ] for m in mouths]
    step = 6.0
    n = int(R // step) + 1
    for i in range(-n, n):
        z0, z1 = i * step, (i + 1) * step
        far = max(abs(z0), abs(z1))
        if min(abs(z0), abs(z1)) > R:
            continue
        e = math.sqrt(max(0, (R + 2) ** 2 - min(abs(z0), abs(z1)) ** 2))
        # The row is cut where a mouth lies in it.
        rows = [(z0, z1, [(-e, e)])]
        for m in mouths:
            out = []
            for a, b, xs in rows:
                if b <= m[1] or a >= m[3]:
                    out.append((a, b, xs))
                    continue
                for p, q, hole in ((a, max(a, m[1]), 0), (max(a, m[1]), min(b, m[3]), 1), (min(b, m[3]), b, 0)):
                    if q - p < .01:
                        continue
                    cut = [w for x0, x1 in xs for w in (((x0, min(x1, m[0])), (max(x0, m[2]), x1)) if hole else ((x0, x1),)) if w[1] - w[0] > .05]
                    out.append((p, q, cut))
            rows = out
        for a, b, xs in rows:
            for x0, x1 in xs:
                q = max(1, round((x1 - x0) / 9))
                for j in range(q):
                    k.box((ox + x0 + (x1 - x0) * j / q + .04, -.2 - .3 * ((i + j) % 2), a + .04), (ox + x0 + (x1 - x0) * (j + 1) / q - .04, 1, b - .04), 'wall' if (i * 3 + j) % 5 else 'dark', .05)
    # Girders like the spokes of a wheel, from the ring to the frame of the great mouth.
    for i in range(12):
        a = math.pi * 2 * (i + .5) / 12
        s, c0 = math.sin(a), -math.cos(a)
        q0 = 14
        while q0 < 40 and any(m[0] - 1.5 < q0 * s < m[2] + 1.5 and m[1] - 1.5 < q0 * c0 < m[3] + 1.5 for m in mouths[:1]):
            q0 += 2
        if any(m[0] - 1.5 < q * s < m[2] + 1.5 and m[1] - 1.5 < q * c0 < m[3] + 1.5 for m in mouths for q in range(int(q0), int(R), 2)):
            continue
        k.obox((ox + s * (q0 + R) / 2, -1.5, c0 * (q0 + R) / 2), (1.6, 2.6, R - q0), 'dark', ry=-a, cut=.08)
        k.obox((ox + s * (q0 + R) / 2, -2.9, c0 * (q0 + R) / 2), (2.2, .2, R - q0), 'steel', ry=-a, cut=.02)
        for q in (q0 + 8, q0 + 22):
            if q < R - 4:
                p = (ox + s * q, -3.1, c0 * q)
                k.obox(p, (1.0, .14, 4.0), 'cold' if i % 2 else 'warm', ry=-a, cut=0)
                k.spot((p[0], p[1] - .3, p[2]), (p[0], -60, p[2]), 0xb4dcff if i % 2 else 0xffb46a, 2600, 110, reach=60)
    for m in mouths:
        for x0, x1, z0, z1 in ((m[0] - 1.2, m[2] + 1.2, m[1] - 1.2, m[1]), (m[0] - 1.2, m[2] + 1.2, m[3], m[3] + 1.2), (m[0] - 1.2, m[0], m[1], m[3]), (m[2], m[2] + 1.2, m[1], m[3])):
            k.box((ox + x0, -3.2, z0), (ox + x1, 1, z1), 'dark', .06)
            k.box((ox + x0 + .1, -3.26, z0 + .1), (ox + x1 - .1, -3.2, z1 - .1), 'hazard', 0)


# The middle of a mast's inner posts from the room's middle, x and z; the rack's teeth; the gears' radius and height.
MX, MZ = HW + 4.2, 11.0
RACK = MX - .37
GEAR, GY = PLAN['gear']['r'], PLAN['gear']['y']


def mast(k):
    """One tier of the four masts: corner posts, braces, the rack that the gears climb, lamps to count by."""
    ox = AT['mast']
    k.room('mast', 5, eyes=[(ox + x, y, z) for x in (-30, -8, 8, 30) for z in (-30, 0, 30) for y in (-8, 4, 9, 14, 26)] + [(ox + s * 9, y, z) for s in (-1, 1) for z in (-8, 0, 8) for y in (3, 9, 15)])
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = ox + sx * (MX + .7), sz * MZ
            for a in (-.7, .7):
                for b in (-.7, .7):
                    k.box((x + a - .16, 0, z + b - .16), (x + a + .16, H, z + b + .16), 'steel', .03)
            for i in range(6):
                y = i * H / 6
                for b in (-.7, .7):
                    k.box((x - .7, y, z + b - .08), (x + .7, y + .2, z + b + .08), 'dark', .02)
                k.box((x + sx * .7 - .08, y, z - .7), (x + sx * .7 + .08, y + .2, z + .7), 'dark', .02)
                k.tube((x + sx * .7, y + .1, z - .7 if i % 2 else z + .7), (x + sx * .7, y + H / 6 + .1, z + .7 if i % 2 else z - .7), .06, 'steel', n=6, caps=False)
                k.tube((x - .7, y + .1, z + sz * .7), (x + .7, y + H / 6 + .1, z + sz * .7), .06, 'steel', n=6, caps=False)
            # The rack on the face to the room: a bar with teeth.
            f = x - sx * .86
            k.box((f - .1, 0, z - .34), (f + .1, H, z + .34), 'dark', .02)
            for i in range(60):
                y = (i + .5) * H / 60
                k.box((f - sx * .1 - .11, y - .075, z - .3), (f - sx * .1 + .11, y + .075, z + .3), 'brass', .02)
            k.box((x - .3, H / 2 - .5, z + sz * .84), (x + .3, H / 2 + .5, z + sz * .9), 'amber' if sz > 0 else 'cold', 0)
        # The two masts of a side hold each other.
        x = ox + sx * (MX + 1.5)
        for y in (0, H / 2):
            k.box((x - .3, y, -MZ), (x + .3, y + .7, MZ), 'dark', .04)
        for a, b in ((0, H / 2), (H / 2, H)):
            k.tube((x, a + .3, -MZ), (x, b + .3, MZ), .16, 'steel', n=8, caps=False)
            k.tube((x, b + .3, -MZ), (x, a + .3, MZ), .16, 'steel', n=8, caps=False)
        k.box((x - .36, H / 2 + .1, -1.6), (x + .36, H / 2 + .5, 1.6), 'orange', .02)
        k.spot((x - sx * .6, H / 2 - .3, 0), (ox + sx * 6, 0, 0), 0xffb46a, 700, 100, reach=20)


def cradle(k):
    """What lies under the room and carries it: two girders with rails, cross beams, shoes that slide on the masts. y 0: the room's floor."""
    ox = AT['cradle']
    k.room('cradle', 6, eyes=[(ox + x, y, z) for x in (-34, -14, 0, 14, 34) for z in (-36, -14, 0, 14, 36) for y in (-30, -9, 2, 8, 24)])
    for s in (-1, 1):
        x = ox + s * 7.5
        k.box((x - .9, -3.9, -HL - 1.2), (x + .9, -1.5, HL + 1.2), 'orange', .08)
        k.box((x - 1.2, -1.5, -HL - 1.2), (x + 1.2, -1.34, HL + 1.2), 'steel', .03)
        k.box((x - 1.2, -4.0, -HL - 1.2), (x + 1.2, -3.86, HL + 1.2), 'steel', .03)
        for i in range(9):
            z = -HL + (2 * HL) * i / 8
            k.box((x + s * .9, -3.8, z - .1), (x + s * 1.1, -1.5, z + .1), 'dark', .02)
        k.box((x - .12, -1.34, -HL - 1.2), (x + .12, -1.12, HL + 1.2), 'steel', .02)
    for z in (-MZ, 0, MZ):
        k.box((ox - 9.6, -3.6, z - .8), (ox + 9.6, -1.9, z + .8), 'dark', .08)
    for z in (-6, 6):
        k.box((ox - 7, -3.0, z - .4), (ox + 7, -2.2, z + .4), 'steel', .04)
        k.box((ox - 3, -4.12, z - .3), (ox + 3, -4.0, z + .3), 'cold', 0)
        k.spot((ox, -4.4, z), (ox, -40, z), 0xb4dcff, 1500, 100, reach=60)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = ox + sx * RACK, sz * MZ
            a, b = sorted((ox + sx * 8, x - sx * .1))
            k.box((a, -4.1, z - 1.5), (b, -1.8, z + 1.5), 'dark', .1)
            for t in (-1, 1):
                k.box((x - .3, -5.2, z + t * .5), (x + .5, -1.0, z + t * 1.1), 'steel', .05)
                for y in (-4.7, -1.5):
                    k.tube((x - .2, y, z + t * .36), (x - .2, y, z + t * .5), .42, 'brass', n=18)
            k.box((min(a, b) + .2, -4.24, z - 1.2), (max(a, b) - .2, -4.1, z + 1.2), 'hazard', 0)
            k.box((x - sx * 1.2 - .2, -1.8, z - .5), (x - sx * 1.2 + .2, -1.66, z + .5), 'amber', 0)


def drive(k):
    """The east side of the carriage: a beam as long as the room, two drives that climb the racks, a walkway. y 0: the room's floor."""
    ox = AT['drive']
    k.room('drive', 7, eyes=[(ox + x, y, z) for x in (-8, 3, 8.6) for z in (-13, -6, 0, 6, 13) for y in (1.7, 4.5)] + [(ox + x, y, z) for x in (-30, 14, 34) for z in (-30, 0, 30) for y in (-24, 4, 26)])
    x0, x1 = HW + .5, RACK - .55
    cx = RACK - GEAR
    # The beam lies under the floor of the room: who rides standing looks over it.
    k.box((ox + x0, -1.3, -14.6), (ox + x1, -.2, 14.6), 'orange', .08)
    k.box((ox + x0, 7.0, -14.6), (ox + x1, 7.7, 14.6), 'dark', .06)
    k.box((ox + x0 + .1, -.2, -14.6), (ox + x0 + 1.2, -.14, 14.6), 'grate', 0)
    for i in range(13):
        z = -14 + 28 * i / 12
        k.box((ox + x0 + .04, -1.2, z - .08), (ox + x0 - .04, -.3, z + .08), 'dark', .01)
    for z in (-5.6, 0, 5.6):
        k.box((ox + x1 - .5, -.2, z - .25), (ox + x1, 7.0, z + .25), 'dark', .04)
    for sz in (-1, 1):
        z = sz * MZ
        # The cheeks of the gear, a window cut between them: the gear itself turns in the page.
        for t in (-1, 1):
            a, b = sorted((z + t * .55, z + t * 1.0))
            k.box((ox + cx - GEAR * .62, GY - 2.5, a), (ox + x1 + .1, GY + 2.5, b), 'wall', .1)
            k.tube((ox + cx, GY, z + t * 1.0), (ox + cx, GY, z + t * 1.3), .8, 'brass', n=26)
        for y in (GY - 2.5, GY + 2.2):
            k.box((ox + cx - GEAR * .62, y, z - .55), (ox + x1 + .1, y + .3, z + .55), 'dark', .04)
        # The motor with its fins, on the side of the middle; its brake on the other.
        a = z - sz * 1.3
        k.tube((ox + cx, GY, a), (ox + cx, GY, a - sz * 4.0), 1.15, 'steel', n=30)
        for i in range(8):
            q = a - sz * (.5 + i * .42)
            k.tube((ox + cx, GY, q - .08), (ox + cx, GY, q + .08), 1.32, 'dark', n=30)
        k.tube((ox + cx, GY, a - sz * 4.0), (ox + cx, GY, a - sz * 4.5), .8, 'orange', n=26)
        for q in (.7, 3.2):
            k.box((ox + cx - .7, -.2, a - sz * q - .22), (ox + cx + .7, GY - .9, a - sz * q + .22), 'dark', .06)
        k.box((ox + cx - .9, -.2, z - .95), (ox + x1, GY - 2.5, z - .6), 'dark', .05)
        k.box((ox + cx - .9, -.2, z + .6), (ox + x1, GY - 2.5, z + .95), 'dark', .05)
        k.tube((ox + cx, GY, z + sz * 1.3), (ox + cx, GY, z + sz * 2.4), .95, 'dark', n=26)
        k.tube((ox + cx, GY, z + sz * 2.4), (ox + cx, GY, z + sz * 2.6), .7, 'orange', n=26)
        for j in range(3):
            k.tube((ox + cx - .5 + j * .3, GY + 1.2, a - sz * 1), (ox + cx - .5 + j * .3, 7.1, a - sz * 1.6), .07, 'rubber', n=8, caps=False)
        # An arm round the mast with rollers on its back.
        for y in (GY - 2.2, GY + 1.6):
            for t in (-1, 1):
                k.box((ox + x1 - .2, y, z + t * 1.15), (ox + MX + 2.3, y + .5, z + t * 1.5), 'orange', .04)
            k.tube((ox + MX + 1.75, y + .25, z - 1.1), (ox + MX + 1.75, y + .25, z + 1.1), .3, 'steel', n=16)
        k.box((ox + cx - 1.2, 7.7, z - .3), (ox + cx + 1.2, 7.84, z + .3), 'amber', 0)
        k.box((ox + x0 - .02, -.8, z - sz * 1.9 - .8), (ox + x0 + .04, -.66, z - sz * 1.9 + .8), 'warm', 0)
        k.box((ox + x0 + .2, 6.86, z - 1.6), (ox + x0 + .8, 7.0, z + 1.6), 'warm', 0)
        k.spot((ox + x0 + .5, 6.8, z), (ox + cx + .6, GY - 1.6, z), 0xffb46a, 160, 110, reach=12)
        k.spot((ox + cx, 8.0, z), (ox + MX + .6, 40, z), 0xffb46a, 700, 70, reach=40)
    k.box((ox + x0 + .2, 6.86, -2.4), (ox + x0 + .8, 7.0, 2.4), 'cold', 0)
    k.spot((ox + x0 + .5, 6.8, 0), (ox + cx + .4, 2, 0), 0xdcebff, 90, 120, reach=10)


def weight(k):
    """A counterweight: plates of iron in a frame."""
    ox = AT['weight']
    k.room('weight', 5, eyes=[(ox + x, y, z) for x in (-20, 0, 20) for z in (-20, 0, 20) for y in (-12, 5, 22)])
    for i in range(9):
        k.box((ox - 1.1, .5 + i * 1.05, -4), (ox + 1.1, 1.45 + i * 1.05, 4), 'steel' if i % 3 else 'dark', .06)
    for z in (-4.3, 4.3):
        k.box((ox - 1.3, 0, z - .3), (ox + 1.3, 11, z + .3), 'orange', .06)
    k.box((ox - 1.3, 0, -4.6), (ox + 1.3, .5, 4.6), 'orange', .06)
    k.box((ox - 1.3, 10.2, -4.6), (ox + 1.3, 11, 4.6), 'orange', .06)
    for z in (-2.4, 2.4):
        k.tube((ox, 10.8, z), (ox, 12, z), .4, 'dark', n=14)
    k.box((ox - 1.0, 5, -4.66), (ox + 1.0, 5.3, -4.6), 'amber', 0)
    k.box((ox - 1.0, 5, 4.6), (ox + 1.0, 5.3, 4.66), 'amber', 0)


def bridge(k):
    """The way from the masts into the hangar: two girders with rails on brackets. z 0: the middle of the cradle, north is −z."""
    ox = AT['bridge']
    z0, z1 = PLAN['bay'][3] - SZ - 1.5, -HL - 1.4
    k.room('bridge', 5, eyes=[(ox + x, y, z) for x in (-30, -10, 0, 10, 30) for z in (-50, -36, -24, -12, 0) for y in (-24, -9, 1.7, 9)])
    for s in (-1, 1):
        x = ox + s * 7.5
        k.box((x - .9, -3.9, z0), (x + .9, -1.5, z1), 'wall', .08)
        k.box((x - 1.2, -1.5, z0), (x + 1.2, -1.34, z1), 'steel', .03)
        k.box((x - .12, -1.34, z0), (x + .12, -1.12, z1), 'steel', .02)
        k.obox((x, -7.6, z0 + 6.2), (1.0, 1.2, 15), 'dark', rx=.62, cut=.05)
        k.box((x + s * 1.2, -1.5, z0), (x + s * 2.4, -1.4, z1), 'grate', 0)
        for y in (-.9, -.4):
            k.tube((x + s * 2.4, y, z0), (x + s * 2.4, y, z1), .04, 'orange', n=8, caps=False)
        n = 6
        for i in range(n):
            z = z0 + (z1 - z0) * (i + .5) / n
            k.box((x + s * 2.36, -1.4, z - .04), (x + s * 2.44, -.4, z + .04), 'dark', 0)
            k.box((x + s * .92, -2.9, z - .7), (x + s * .98, -2.7, z + .7), 'amber' if i % 2 else 'warm', 0)
    for i in range(4):
        z = z0 + (z1 - z0) * (i + .5) / 4
        k.box((ox - 6.6, -3.4, z - .4), (ox + 6.6, -2.4, z + .4), 'dark', .05)
        k.spot((ox, -3.6, z), (ox, -30, z - 6), 0xffb46a, 500, 100, reach=30)


def cell(k):
    """The room that rides: floor with the pallet's place, posts, end walls with their gates' frames, a roof with lamps."""
    ox = AT['cell']
    G, gh = PORT['private']['gate']['w'] / 2, PORT['private']['gate']['h']
    P = PORT['pallet']
    ins = [(ox + x, y, z) for x in (-8.4, -5, 0, 5, 8.4) for z in (-14, -9, -3, 3, 9, 14) for y in (1.65, 5)]
    out = [(ox + x, y, z) for x in (-40, -20, 20, 40) for z in (-24, 0, 24) for y in (-20, 2, 9, 30)] + [(ox + x, y, z) for x in (-6, 6) for z in (-40, 40) for y in (2, 12)]
    k.room('cell', 9, eyes=ins * 2 + out)
    r = k.r
    plates(k, ox - HW, -HL, ox + HW, HL, 3.9)
    k.box((ox - HW, -.55, -HL), (ox + HW, -.2, HL), 'dark', .05)
    for s in (-1, 1):
        # The edge of the floor, the wheels under it.
        k.box((ox + s * (HW - .3), -.55, -HL), (ox + s * (HW + .02), .004, HL), 'hazard', .01)
        for z in (-12.4, -5, 5, 12.4):
            k.box((ox + s * 7.5 - .55, -1.0, z - 1.3), (ox + s * 7.5 + .55, -.5, z + 1.3), 'orange', .06)
            for t in (-.7, .7):
                k.tube((ox + s * 7.5 - .3, -.78, z + t), (ox + s * 7.5 + .3, -.78, z + t), .36, 'steel', n=18)
        for z in (-HL + .35, -5, 5, HL - .35):
            k.box((ox + s * (HW - .62), 0, z - .35), (ox + s * HW, 9.6, z + .35), 'dark', .06)
            k.box((ox + s * (HW - .68), 0, z - .39), (ox + s * (HW + .02), 1.3, z + .39), 'hazard', 0)
            k.box((ox + s * (HW - .66), 2.2, z - .06), (ox + s * (HW - .62), 7.6, z + .06), 'warm', 0)
        # The beam over the walls: they go up behind it.
        k.box((ox + s * (HW - .75), 9.6, -HL), (ox + s * (HW - .62), 12.2, HL), 'wall', .04)
        k.box((ox + s * (HW - .05), 9.6, -HL), (ox + s * (HW + .1), 12.2, HL), 'pale', .04)
        k.box((ox + s * (HW - .8), 9.5, -HL), (ox + s * (HW - .56), 9.72, HL), 'orange', .02)
        k.box((ox + s * (HW - .1), 9.5, -HL), (ox + s * (HW + .14), 9.72, HL), 'orange', .02)
        for i in range(6):
            z = -HL + 2 * HL * (i + .5) / 6
            k.box((ox + s * (HW + .1), 10.6, z - 1.0), (ox + s * (HW + .14), 10.75, z + 1.0), 'cold', 0)
    for s, sq in ((-1, '-z'), (1, '+z')):
        z = s * HL
        # The end walls beside the gates: lockers and gear inside, plain plates outside.
        for t in (-1, 1):
            a, b = sorted((ox + t * (G + .5), ox + t * (HW - .6)))
            k.box((a, 0, z - s * .5), (b, 9.6, z), 'dark', .02)
            k.box((a + .04, .15, z - s * .62), (b - .04, 1.1, z - s * .5), 'dark', .03)
            k.box((a + .04, 1.2, z - s * .62), (b - .04, 4.3, z - s * .5), 'pale' if t * s > 0 else 'wall', .04)
            k.box((a + .04, 4.6, z - s * .62), (b - .04, 9.5, z - s * .5), 'wall', .04)
            k.box((a + .04, .2, z), (b - .04, 9.4, z + s * .12), 'wall', .05)
            for y in (4.36, 4.5):
                k.tube((a, y, z - s * .66), (b, y, z - s * .66), .05, 'brass', n=8, caps=False)
            k.box((ox + t * (G + .02), 0, z - s * .72), (ox + t * (G + .5), gh + .5, z + s * .16), 'dark', .05)
            k.box((ox + t * G, 0, z - s * .76), (ox + t * (G + .08), 2.6, z + s * .2), 'hazard', .01)
            k.box((ox + t * (G + .2), 2.9, z - s * .75), (ox + t * (G + .32), 8.6, z - s * .72), 'amber', 0)
        k.box((ox - HW + .6, gh, z - s * .72), (ox + HW - .6, gh + .6, z + s * .16), 'dark', .05)
        k.box((ox - HW + .6, gh + .6, z - s * .5), (ox + HW - .6, 12.2, z + s * .05), 'wall', .05)
        k.box((ox - 6, gh + .75, z + s * .05), (ox + 6, gh + 2.35, z + s * .14), 'dark', .03)
        v = Side(k, [ox - HW, 0, -HL, ox + HW, RH, HL], sq)
        k.sign(v, ox, 11.1, .42, 6.6, 1.0, 'К ПОДЪЁМНИКАМ' if s > 0 else 'ГЛУБОКИЙ АНГАР', 'box')
    # The place of the pallet and the ways to both gates.
    w, l = P['w'] / 2 + .25, P['l'] / 2 + .25
    k.bay_paint(ox - w, -l, ox + w, l, .18)
    for a, b in ((l + .2, HL - .3), (-HL + .3, -l - .2)):
        k.box((ox - .06, -.01, a), (ox + .06, .012, b), 'cyan', 0)
        for s in (-1, 1):
            k.box((ox + s * 6.3 - .06, -.01, a), (ox + s * 6.3 + .06, .01, b), 'orange', 0)
    # The roof: girders, ducts, two rows of lamps over the ship, hoses on reels at the posts.
    k.box((ox - HW, RH - .3, -HL), (ox + HW, RH, HL), 'dark', .04)
    for i in range(7):
        z = -HL + 2 * HL * i / 6
        k.box((ox - HW + .6, RH - 1.1, max(-HL, z - .22)), (ox + HW - .6, RH - .3, min(HL, z + .22)), 'dark', .04)
    for t, m in ((-2.6, 'steel'), (2.4, 'wall')):
        k.box((ox + t - .55, RH - .85, -HL + .5), (ox + t + .55, RH - .3, HL - .5), m, .05)
    for t in (-1.0, -.5, .5, 1.0):
        k.tube((ox + t, RH - .6, -HL + .5), (ox + t, RH - .6, HL - .5), .1, 'teal' if t > 0 else 'brass', n=10, caps=False)
    for s in (-1, 1):
        for i in range(3):
            z = -HL + 2 * HL * (i + .5) / 3
            lamp(k, ox + s * 6.2, z, 10.4, 'warm' if s < 0 or i == 1 else 'cold', 4.2, 'z', .2, power=46, reach=22)
            k.tube((ox + s * 6.2, 10.7, z), (ox + s * 6.2, RH - .3, z), .03, 'steel', n=6, caps=False)
        for z in (-HL + 1.6, HL - 1.6):
            x = ox + s * (HW - 1.0)
            k.tube((x, 2.0, z - .18), (x, 2.0, z + .18), .42, 'orange', n=20)
            k.tube((x, 2.0, z - .22), (x, 2.0, z + .22), .16, 'dark', n=14)
    for s in (-1, 1):
        k.tube((ox + s * (HW - .3), RH + 1, -HL + .3), (ox + s * (HW - .3), RH + 1, HL - .3), .05, 'orange', n=8, caps=False)

def fill(k, name, x, y, z, power):
    """What hangs in the shaft gets the light of the shaft: soft, from the sides, warm from one and cold from the other."""
    ox = AT[name]
    for s, c in ((-1, 0xffb890), (1, 0xb8d4ff)):
        k.area((ox + s * (x + 16), y, 0), (-s, -.1, 0), 26, 30, c, power)
        k.area((ox, y, s * (z + 16)), (0, -.1, -s), 26, 30, c, power * .8)
    k.area((ox, y + 34, 0), (0, -1, 0), 30, 30, 0xffe2c4, power * .7)
    k.area((ox, y - 34, 0), (0, 1, 0), 30, 30, 0xff9a5a, power * .5)


def main():
    k = Dress('well', 103, [], PAINT)
    tier(k, 'ring')
    tier(k, 'dock', {0: dock_side, 1: balcony_side})
    vault(k)
    mast(k)
    cradle(k)
    drive(k)
    weight(k)
    bridge(k)
    cell(k)
    fill(k, 'cell', HW, 6, HL, 260)
    fill(k, 'cradle', 14, 0, HL, 240)
    fill(k, 'drive', 14, 5, HL, 240)
    fill(k, 'weight', 2, 6, 5, 240)
    fill(k, 'mast', 15, 9, 12, 420)
    fill(k, 'bridge', 10, 0, 28, 240)
    k.cull()
    k.pack(4096, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.004, .004, .005), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
