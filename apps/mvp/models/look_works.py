"""The works a stop of a local line stands in: its roof, a glass collar round the mast, the hall under it.

One comes down by the lift through the roof onto a gallery and sees what is made
here: a section of a ship's hull on its cradle, a crane over it, a row of
machines, the desk where the city's boxes are taken in (docs/design/city-update/
local.md, «Приёмная ящика»). From above, through the glass, one sees the work;
from below, the cars. The same metres as look_isle.py: y 0 is the island.

    y -26   roof ====\\ glass /|mast|\\ glass /====      x -28 .. 20, z -17 .. 17
      -30     crane  ---------
      -36     hull section    gallery ---- bridge -- stair
      -46   ================ floor ================
      -48   the works' body goes down into the haze: no foot is seen (Г-2, Г-11)
"""
import math
import random

import numpy as np

import look_leg
import look_lift
from city import City
from look_berth import rollers
from look_parts import Extra, wall_at
from look_raft import Outside
from look_rooms import citybox, facet
from look_shell import faces, field, giant, part, plate, ring8, size, under
from look_train import gain, pierced

PAINT = {**look_leg.PAINT, 'white': (.56, .525, .46), 'pale': (.33, .305, .265), 'cloth': (.36, .335, .29), 'concrete': (.17, .16, .145)}
TOP, UNDER, FLOOR, GAL = -26.0, -27.5, -46.0, -36.0
XA, XB, ZW = -28.0, 20.0, 17.0       # the body
A, B, Z = -25.0, 17.5, 14.5          # the hall inside
COL = ring8(0, 11.2, 8.6, 8.6, 5.8)  # the glass collar's outer edge
SKY = (-22.5, -14.0, -8.0, 8.0)      # the other skylight
GATE = (-21.0, -10.0, -45.9, -34.5)  # the way a section leaves by


def mast(k, x):
    """The thick leg inside the hall: pale plates, the lifts' landings on the gallery."""
    R = [ring8(y, 4.9, 3.6, 3.6, 2.6) for y in (FLOOR, GAL - .3, GAL + 3.2, -26.6)]
    c = (0, -36, 0)
    for lo, hi, rows in ((R[0], R[1], 3), (R[2], R[3], 2)):
        for n, Q in faces(lo, hi).items():
            under(k, Q, c, dens=3, back=None)
            field(k, Q, c, [5, 1.1, 3] if n in ('+z', '-z') else 1, rows, ('cloth', '', 'white') if n in ('+z', '-z') else ('pale', 'cloth'), (.12, 0, .18), gap=.03, cut=.06, dens=7)
    for n, Q in faces(R[1], R[2]).items():
        if n in ('+z', '-z'):
            continue
        under(k, Q, c, dens=3, back=None)
        field(k, Q, c, 1, 1, 'slate' if 'z' in n else 'white', (.10,), cut=.05, dens=9)
    for s in (-1, 1):
        w = wall_at(k, (0, GAL - .3, s * 3.6), (1, 0, 0), (0, 0, -s))
        LX, LW = look_lift.LX, look_lift.LW
        k.box((-3.6, GAL - .30, min(s * 2.3, s * 3.6)), (3.6, GAL, max(s * 2.3, s * 3.6)), 'plate', .01)
        # A lit porch before the lift: the mast steps back here.
        v = wall_at(k, (0, GAL, s * 2.50), (1, 0, 0), (0, 0, -s))
        pierced(k, v, -4.3, 4.3, 0, 3.2, [(LX - LW, LX + LW, 0, 2.16)], .0, .16, 'white', .22, 'dark')
        v.box(LX - 1.2, LX + 1.2, 2.34, 2.74, -.05, .02, 'soot', .015)
        k.word(v, LX, 2.43, .20, 'К ВАГОНАМ', 'warm', -.058)
        v.box(LX - LW, LX + LW, 2.12, 2.15, .02, .10, 'cold', 0)
        v.box(LX + LW + .14, LX + LW + .30, 1.0, 1.24, -.03, .02, 'dark', .015)
        v.box(LX + LW + .19, LX + LW + .25, 1.09, 1.15, -.045, -.02, 'amber', 0)
        v.box(-1.2, 1.6, .9, 2.3, -.07, .01, 'dark', .04)
        v.box(-1.1, 1.5, 1.0, 2.2, -.085, -.06, 'soot', 0)
        k.word(v, .2, 1.88, .15, 'СМЕНА 2', 'warm', -.092)
        for i in range(5):
            v.box(-.95, .35 - .12 * (i % 3), 1.12 + i * .13, 1.17 + i * .13, -.092, -.08, 'pale' if i % 2 else 'orange', 0)
        v.box(2.0, 2.9, .2, 2.0, -.30, .01, 'orange', .04)
        k.word(v, 2.45, 1.5, .11, 'ПОЖАР', 'white', -.306)
        k.box((-3.6, GAL + 3.05, min(s * 2.4, s * 3.7)), (3.6, GAL + 3.25, max(s * 2.4, s * 3.7)), 'cloth', .04)
        for a in (LX, .2, 2.6):
            k.box((a - .6, GAL + 3.0, s * 3.1 - .07), (a + .6, GAL + 3.05, s * 3.1 + .07), 'cold', 0)
        k.spot((-1.2, GAL + 2.95, s * 3.1), (-1.2, GAL, s * 3.3), 0xe6eef2, 70, angle=150, soft=.9, radius=.3, air=.2)
        k.room('lift+' if s > 0 else 'lift-', 12, sun=1, eyes=GALLERY, seen=300)
        look_lift.leaves(k, x, s, GAL, 'lift+' if s > 0 else 'lift-')
        k.room('mast', 9, sun=1, eyes=GALLERY + LOW + HIGH, seen=900) if s < 0 else None


GALLERY = [(a, GAL + 1.65, z) for a in (-7, -3, 1, 5, 7) for z in (-5.2, 5.2)] + [(a, GAL + 1.65, z) for a in (-7.4, 7.4, 10, 14) for z in (-1, 1)] + [(15.3, GAL + 1.65, -1), (15.3, -39, -9.5), (12.7, -40, -10), (12.7, -43, -4)]
LOW = [(a, FLOOR + 1.65, z) for a in (-23, -17, -8, 0, 8, 14) for z in (-12, -5.5, 5.5, 12.5)]
HIGH = [(a, y, z) for a in (-18, -7, 7) for y in (-28.4, -31) for z in (-6, 6)]


def gallery(k, x):
    """A ring round the mast and a bridge to the stair; the stair goes down along the machines."""
    y = GAL
    ring = ring8(y, 8.3, 6.4, 6.6, 4.0)
    inner = ring8(y, 4.9, 3.6, 3.6, 2.6)
    for i in range(8):
        j = (i + 1) % 8
        Q = [p - (0, .06, 0) for p in (ring[i], ring[j], inner[j], inner[i])]
        facet(k, Q, 'dark', (0, 1, 0))
        wide = 3 if size(Q)[0] > 5 else 2 if size(Q)[0] > 2.6 else 1
        field(k, part(Q, 0, 1, .13, 1), (0, y - 60, 0), wide, (1.2, 1), ('concrete', 'pale', 'concrete'), (.06,), .02, .012)
        plate(k, part(Q, 0, 1, .06, .10), (0, y - 60, 0), .0, .06, 'sand', .0, .006)
        facet(k, [p - (0, .34, 0) for p in (ring[i], ring[j], inner[j], inner[i])], 'cloth', (0, -1, 0), 4)
        w = wall_at(k, tuple(ring[i]), tuple(ring[j] - ring[i]), tuple((ring[i] + ring[j]) / 2 * (1, 0, 1)))
        L = float(np.linalg.norm(ring[j] - ring[i]))
        w.box(-.02, L + .02, -.40, .06, -.10, .08, 'orange' if i in (0, 4) else 'dark', .02)
        if i == 2:                                              # the bridge leaves here
            continue
        k.rail(tuple(ring[i] * (.985, 1, .985)), tuple(ring[j] * (.985, 1, .985)), kind='bars', top='orange', step=1.7)
    for s in (-1, 1):
        k.rail((8.2, y, s * 1.5), (8.2, y, s * 3.9), kind='bars', top='orange')
        k.rail((8.3, y, s * 1.42), (14.0, y, s * 1.42) if s < 0 else (16.6, y, s * 1.42), kind='bars', top='orange')
        for e in (-1, 1):
            k.bar((e * 6.4, y - .3, s * 4.6), (e * 4.0, y - 4.2, s * 2.8), .30, .36, 'cloth', cut=.05)
    k.box((8.2, y - .10, -1.4), (16.6, y - .05, 1.4), 'dark', .0)
    for X in range(6):
        k.box((8.2 + X * 1.4 + .015, y - .05, -1.38), (9.6 + X * 1.4 - .015, y, 1.38), 'grate' if X % 2 else 'concrete', .008)
    k.box((8.2, y - .42, -1.45), (16.6, y - .11, -1.20), 'orange', .03)
    k.box((8.2, y - .42, 1.20), (16.6, y - .11, 1.45), 'orange', .03)
    k.box((8.2, y - .30, -1.2), (16.6, y - .11, 1.2), 'cloth', .02)
    # Lamps under the gallery: the desk of the boxes stands there.
    for X, z in ((7.0, 0), (11.5, 0), (0, 5.2), (0, -5.2)):
        k.box((X - .7, y - .42, z - .10), (X + .7, y - .36, z + .10), 'cold', 0)
        k.spot((X, y - .5, z), (X, FLOOR, z), 0xe6eef2, 190, angle=130, soft=.8, radius=.3, air=.25)
    k.rail((16.55, y, 1.4), (16.55, y, -1.4), kind='bars', top='orange')
    # Two flights beside each other.
    m = (GAL + FLOOR) / 2
    k.flight((14.3, m, -9.0, 16.5, GAL, -1.4), '+z', 28, lit='cold')
    k.flight((11.7, FLOOR, -9.0, 13.9, m, -1.4), '-z', 28, lit='cold')
    k.box((11.6, m - .30, -11.4), (16.6, m, -8.96), 'plate', .02)
    for X, p, q in ((14.2, (m, -9.0), (GAL, -1.4)), (16.6, (m, -9.0), (GAL, -1.4)), (11.6, (m, -9.0), (FLOOR, -1.4)), (14.0, (m, -9.0), (FLOOR, -1.4))):
        a, b = (X, p[0], p[1]), (X, q[0], q[1])
        k.bar(np.array(a) - (0, .18, 0), np.array(b) - (0, .18, 0), .07, .42, 'slate', cut=.02)
        k.rail(a, b, kind='bars', top='orange', step=1.8, up0=.0)
    k.rail((11.6, m, -11.35), (16.6, m, -11.35), kind='bars', top='orange')
    k.rail((11.65, m, -11.3), (11.65, m, -9.0), kind='bars', top='orange')
    for X in (11.8, 16.4):
        k.box((X - .14, FLOOR, -11.2), (X + .14, m - .3, -10.9), 'cloth', .03)


def section(k):
    """What they make: a piece of a ship's hull, five ribs of eleven metres, half in plates, on a cradle."""
    cx, cy, r = -15.5, -39.2, 5.4
    P = [(math.cos(a), math.sin(a)) for a in np.radians(np.arange(22.5, 383, 45))]
    xs = [cx - 6 + 3 * i for i in range(5)]
    for i, X in enumerate(xs):
        for (a0, b0), (a1, b1) in zip(P, P[1:]):
            p, q = np.array((X, cy + b0 * r, a0 * r * 1.12)), np.array((X, cy + b1 * r, a1 * r * 1.12))
            u = (p + q) / 2 - np.array((X, cy, 0))
            k.bar(p, q, .34, .52, 'cloth', up=u, cut=.05, more=.10)
            k.bar(p - u * .075, q - u * .075, .12, .30, 'dark', up=u, cut=.02, more=.02)
    for (a0, b0) in P[:-1]:
        k.bar((xs[0], cy + b0 * r * .97, a0 * r * 1.12 * .97), (xs[-1], cy + b0 * r * .97, a0 * r * 1.12 * .97), .22, .22, 'slate', cut=.03)
    # The plates that are on already: all below, fewer above.
    for i, (X0, X1) in enumerate(zip(xs, xs[1:])):
        for j, ((a0, b0), (a1, b1)) in enumerate(zip(P, P[1:])):
            low = (b0 + b1) / 2 < -.2
            if not low and (i, j) not in ((0, 7), (0, 0), (1, 7), (0, 3), (1, 3), (0, 1)):
                continue
            Q = [np.array(p, float) for p in ((X0, cy + b0 * r * 1.05, a0 * r * 1.176), (X1, cy + b0 * r * 1.05, a0 * r * 1.176), (X1, cy + b1 * r * 1.05, a1 * r * 1.176), (X0, cy + b1 * r * 1.05, a1 * r * 1.176))]
            under(k, Q, (cx, cy, 0), 'dark', .05, dens=5)
            field(k, Q, (cx, cy, 0), 2, 1, ('white', 'pale') if (i + j) % 3 else ('pale', 'white'), (.06,), gap=.02, cut=.03, dens=9)
    # The floors inside it, and the cradle.
    for y in (cy - 2.4, cy + .6):
        k.box((xs[0], y - .12, -4.4), (xs[-1], y, 4.4), 'grate', 0)
        for z in (-4.3, 0, 4.3):
            k.box((xs[0], y - .30, z - .10), (xs[-1], y - .12, z + .10), 'slate', .02)
    for X in (xs[0] + 1.5, xs[-1] - 1.5):
        k.box((X - .5, FLOOR, -4.6), (X + .5, FLOOR + .7, 4.6), 'orange', .06)
        for s in (-1, 1):
            k.bar((X, FLOOR + .6, s * 4.2), (X, cy - r * .62, s * 5.3), .8, .5, 'orange', up=(0, 0, s), cut=.05)
            k.bar((X, FLOOR + .6, s * 1.4), (X, cy - r * .98, s * 1.6), .7, .5, 'orange', up=(0, 0, s), cut=.05)
    # Scaffolds on both sides, two decks high.
    for s in (-1, 1):
        z = s * 8.0
        for y in (-42.6, -39.2):
            k.box((xs[0] - .4, y - .10, z - .75), (xs[-1] + .4, y, z + .75), 'grate', 0)
            k.box((xs[0] - .4, y - .16, z - .80), (xs[-1] + .4, y - .04, z - .72), 'mustard', .01)
            k.box((xs[0] - .4, y - .16, z + .72), (xs[-1] + .4, y - .04, z + .80), 'mustard', .01)
            k.rail((xs[0] - .4, y, z + s * .74), (xs[-1] + .4, y, z + s * .74), kind='bars', top='orange', step=3)
        for X in np.linspace(xs[0] - .4, xs[-1] + .4, 5):
            for o in (-.74, .74):
                k.box((X - .05, FLOOR, z + o - .05), (X + .05, -38.0, z + o + .05), 'steel', .01, dens=6)
    # Where they weld now.
    for X, y, z in ((xs[2] + .2, cy + .9, 5.75), (xs[3], -41.3, -6.5)):
        k.ball((X, y, z), .09, 'cold')
        k.spot((X, y + .3, z * 1.12), (X, y - 3, z * .8), 0xbfe0ff, 60, angle=170, soft=1, radius=.1, air=.2)


def bell(k, x, y, z, color, power, size=.55):
    """A lamp of a hall: a wide shade on two thin ropes."""
    k.tube((x, y, z), (x, y + .42, z), size, 'white', n=24, r2=size * .35)
    k.tube((x, y - .02, z), (x, y + .02, z), size * .86, 'cold' if color == 0xe6eef2 else 'warm', n=24)
    k.tube((x, y + .4, z), (x, y + .7, z), size * .28, 'dark', n=14)
    for o in (-.12, .12):
        k.tube((x + o, y + .7, z), (x + o, UNDER, z), .018, 'steel', n=6, caps=False)
    k.spot((x, y - .06, z), (x, FLOOR, z), color, power, angle=138, soft=.8, radius=.4, air=.25)


def machines(k, x):
    """The other half of the floor: three heavy machines, an oven with a line of fire, racks, the desk of the boxes."""
    r = random.Random(8)
    for i, z in enumerate((-11.3, -11.3, -11.3)):
        X = -3.6 + i * 5.0
        k.box((X - 2.0, FLOOR, z - 1.6), (X + 2.0, FLOOR + 1.2, z + 1.6), 'slate', .08)
        for e in (-1, 1):
            k.box((X + e * 1.55 - .4, FLOOR + 1.2, z - 1.3), (X + e * 1.55 + .4, FLOOR + 4.4, z + .9), 'cloth' if i % 2 else 'white', .10)
        k.box((X - 2.05, FLOOR + 4.3, z - 1.5), (X + 2.05, FLOOR + 5.5, z + 1.2), 'cloth' if i % 2 else 'white', .12)
        k.box((X - .55, FLOOR + 2.4, z - .7), (X + .55, FLOOR + 4.3, z + .5), 'dark', .08)
        k.tube((X, FLOOR + 1.95, z), (X, FLOOR + 2.5, z), .20, 'steel', n=18)
        k.box((X - 1.1, FLOOR + 1.2, z - 1.0), (X + 1.1, FLOOR + 1.36, z + 1.0), 'steel', .02)
        k.box((X - .7, FLOOR + 1.36, z - .6), (X + .7, FLOOR + 1.7, z + .6), ('white', 'rust', 'pale')[i], .04)
        w = Outside(wall_at(k, (0, 0, z + 1.6), (1, 0, 0), (0, 0, 1)))
        w.box(X - 1.9, X + 1.9, FLOOR + .1, FLOOR + .28, -.02, .02, 'hazard', 0)
        v = Outside(wall_at(k, (0, 0, z + 1.2), (1, 0, 0), (0, 0, 1)))
        k.word(v, X - 1.3, FLOOR + 4.62, .55, str(3 + i), 'ink')
        k.louvre(v, X - .2, X + 1.8, FLOOR + 4.55, FLOOR + 5.25, d=-.05, deep=.08, pitch=.15, rim='dark')
        k.box((X + 1.2, FLOOR + 1.6, z + .92), (X + 1.9, FLOOR + 2.3, z + 1.0), 'soot', .01)
        k.box((X + 1.28, FLOOR + 1.7, z + 1.0), (X + 1.82, FLOOR + 2.2, z + 1.012), 'cyan', 0)
        k.spot((X, FLOOR + 4.25, z + .9), (X, FLOOR + 1.3, z + .1), 0xe6eef2, 50, angle=120, soft=.8, radius=.15, air=.2)
    # The oven on the east wall, under the bridge.
    k.box((13.6, FLOOR, 5.2), (17.4, FLOOR + 5.6, 11.8), 'rust', .12)
    k.box((13.3, FLOOR, 5.6), (13.7, FLOOR + 4.4, 11.4), 'dark', .06)
    for y in (1.0, 2.1, 3.2):
        k.box((13.26, FLOOR + y, 6.0), (13.32, FLOOR + y + .16, 11.0), 'furnace', 0)
        k.box((13.18, FLOOR + y + .16, 5.9), (13.34, FLOOR + y + .24, 11.1), 'slate', .01)
    k.area((13.0, FLOOR + 2.0, 8.5), (-1, -.3, 0), 5, 2.4, 0xff7a2c, 90)
    for z in (6.4, 10.4):
        k.tube((15.4, FLOOR + 5.5, z), (15.4, UNDER, z), .42, 'steel', n=18, dens=4)
        for y in (-39, -34, -30):
            k.tube((15.4, y - .1, z), (15.4, y + .1, z), .50, 'dark', n=18)
    # Racks of plates and bars along the front wall.
    for i in range(3):
        a = -7.6 + i * 5.2
        for t in (a, a + 4.6):
            for z in (11.2, 13.2):
                k.box((t - .09, FLOOR, z - .09), (t + .09, FLOOR + 5.4, z + .09), 'orange', .02)
        for y in (.5, 2.1, 3.7, 5.2):
            k.box((a, FLOOR + y - .12, 11.2), (a + 4.6, FLOOR + y, 13.2), 'dark', .02)
            t = a + .2
            while t < a + 4.0 and y < 5:
                l = min(r.uniform(.8, 1.7), a + 4.45 - t)
                k.box((t, FLOOR + y, 11.35 + r.uniform(0, .2)), (t + l, FLOOR + y + r.uniform(.4, 1.2), 13.0), r.choice(('teal', 'rust', 'slate', 'pale', 'white', 'cloth')), .04)
                t += l + r.uniform(.06, .3)
    # The city's boxes: out of the mast on rollers, onto the scale, to the man at the desk.
    y = FLOOR + .55
    rollers(k, 4.9, 10.6, -1.36, 1.36, y, along='x', legs=FLOOR)
    citybox(k, 6.4, 0, 'teal', 14, 'ЦЕХ 14', y0=y + .02, faces=(1, -1))
    citybox(k, 9.2, 0, 'rust', 27, 'ЦЕХ 14', y0=y + .02, faces=(1, -1))
    k.box((4.78, FLOOR, -1.7), (5.0, FLOOR + 2.6, 1.7), 'dark', .02)
    k.box((4.98, FLOOR + 2.0, -1.5), (5.04, FLOOR + 2.25, 1.5), 'hazard', 0)
    k.box((5.6, FLOOR, 2.6), (8.2, FLOOR + .92, 3.4), 'slate', .03)
    k.box((5.55, FLOOR + .92, 2.55), (8.25, FLOOR + .97, 3.45), 'steel', .012)
    k.box((5.8, FLOOR + .97, 3.1), (6.7, FLOOR + 1.5, 3.17), 'dark', .02)
    k.box((5.85, FLOOR + 1.02, 3.085), (6.65, FLOOR + 1.45, 3.10), 'cyan', 0)
    k.box((7.4, FLOOR + .97, 2.7), (7.9, FLOOR + 1.2, 3.1), 'orange', .03)
    # Light over the racks and the desk, where hands work.
    for X, z in ((-5, 9.4), (1, 9.4), (7, 6.0), (7, -6.6)):
        bell(k, X, FLOOR + 7.0, z, 0xffd9a0, 260, .34)
    # Marks of the ways over the floor.
    for z in (-7.4, 7.0):
        k.box((-7.5, FLOOR + .0, z - .05), (13.0, FLOOR + .012, z + .05), 'mustard', 0)


def crane(k):
    """A bridge of two beams under the roof, the trolley, the hook with a plate for the hull."""
    X = -11.6
    for s in (-1, 1):
        k.box((A, -30.9, s * 13.4 - .3), (7.0, -30.2, s * 13.4 + .3), 'slate', .05, dens=5)
        k.box((A, -30.2, s * 13.4 - .08), (7.0, -30.05, s * 13.4 + .08), 'steel', .01, dens=5)
        for t in (-22, -14, -6, 2):
            k.bar((t, -30.9, s * 13.5), (t, -33.0, s * 14.4), .5, .4, 'slate', cut=.04)
    for o in (-.9, .9):
        k.box((X + o - .22, -30.0, -13.6), (X + o + .22, -28.8, 13.6), 'orange', .05)
    for s in (-1, 1):
        k.box((X - 1.5, -30.1, s * 13.4 - .4), (X + 1.5, -29.5, s * 13.4 + .4), 'dark', .05)
    w = Outside(wall_at(k, (X + 1.12, 0, 0), (0, 0, 1), (1, 0, 0)))
    k.word(w, 6.0, -29.7, .6, '40 Т', 'ink')
    w = wall_at(k, (X - 1.12, 0, 0), (0, 0, 1), (1, 0, 0))
    k.word(w, -6.0, -29.7, .6, '40 Т', 'ink')
    z = 3.4
    k.box((X - 1.3, -28.8, z - 1.0), (X + 1.3, -28.2, z + 1.0), 'slate', .06)
    k.tube((X - .7, -28.35, z), (X + .7, -28.35, z), .42, 'steel', n=20)
    for o in (-.3, .3):
        k.tube((X + o, -28.7, z), (X + o * .4, -31.6, z), .025, 'steel', n=6, caps=False)
    k.box((X - .35, -32.2, z - .25), (X + .35, -31.5, z + .25), 'orange', .06)
    for o in (-1.3, 1.3):
        for q in (-.9, .9):
            k.tube((X, -32.2, z), (X + o, -33.5, z + q), .018, 'steel', n=6, caps=False)
    k.box((X - 1.5, -33.62, z - 1.15), (X + 1.5, -33.50, z + 1.15), 'white', .02)


def hall(k):
    """The walls: a pale foot, dark plates over it, columns that carry the crane, the big gate to the rift."""
    k.box((A, FLOOR - .30, -Z), (B, FLOOR, Z), 'concrete', .01)
    k.plates(list(np.linspace(A, B, 11)), list(np.linspace(-Z, Z, 8)), y=FLOOR + .012, mat='wall', gap=.02, deep=.02)
    k.box((A, UNDER, -Z), (SKY[0], UNDER + .2, Z), 'cloth', .01)
    k.box((SKY[1], UNDER, -Z), (-11.2, UNDER + .2, Z), 'cloth', .01)
    k.box((11.2, UNDER, -Z), (B, UNDER + .2, Z), 'cloth', .01)
    for s in (-1, 1):
        p, q = sorted((s * 8.6, s * Z))
        k.box((-11.2, UNDER, p), (11.2, UNDER + .2, q), 'cloth', .01)
        p, q = sorted((s * SKY[3], s * Z))
        k.box((SKY[0], UNDER, p), (SKY[1], UNDER + .2, q), 'cloth', .01)
    for t in np.linspace(A + 3, B - 3, 6):
        if abs(t) > 11.5 and not SKY[0] < t < SKY[1]:
            k.box((t - .25, UNDER - 1.1, -Z), (t + .25, UNDER, Z), 'dark', .05, dens=4)
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * Z), (1, 0, 0), (0, 0, s))
        holes = [GATE] if s > 0 else []
        spans = [(A, GATE[0]), (GATE[1], B)] if s > 0 else [(A, B)]
        for a, b in spans:
            n = max(1, round((b - a) / 4.6))
            k.cladding(w, a, b, FLOOR, FLOOR + 3.0, n, [1, 2], ('pale', 'cloth'), .0, .3, gap=.04, cut=.03)
            k.cladding(w, a, b, FLOOR + 3.0, UNDER, max(1, n // 2), [3, 4, 3, 5], ('wall', 'concrete', 'wall', 'pale'), .10, .3, gap=.05, cut=.04, dens=6)
            w.box(a, b, FLOOR, UNDER, .42, .50, 'dark', .0, dens=1.5)
            w.box(a, b, FLOOR + 3.0, FLOOR + 3.16, -.04, .10, 'orange', .01)
        if s > 0:
            w.box(GATE[0], GATE[1], GATE[3], UNDER, .10, .5, 'slate', .04, dens=6)
        for t in (A + 1.2, -22 if s < 0 else GATE[0] - .5, -6 if s < 0 else GATE[1] + .5, 2, 9.4, B - .6):
            w.box(t - .45, t + .45, FLOOR, UNDER, -.75, .1, 'cloth', .10, dens=8)
            w.box(t - .46, t + .46, FLOOR, FLOOR + 1.3, -.77, .05, 'hazard', .02, dens=8)
    for e, X in ((-1, A), (1, B)):
        w = wall_at(k, (X, 0, 0), (0, 0, 1), (e, 0, 0))
        k.cladding(w, -Z, Z, FLOOR, FLOOR + 3.0, 6, [1, 2], ('pale', 'cloth'), .0, .3, gap=.04, cut=.03)
        k.cladding(w, -Z, Z, FLOOR + 3.0, UNDER, 3, [3, 4, 3, 5], ('wall', 'concrete', 'wall', 'pale'), .10, .3, gap=.05, cut=.04, dens=6)
        w.box(-Z, Z, FLOOR, UNDER, .42, .50, 'dark', 0, dens=1.5)
        w.box(-Z, Z, FLOOR + 3.0, FLOOR + 3.16, -.04, .10, 'orange', .01)
        if e < 0:
            w.box(-3.2, 3.2, FLOOR, FLOOR + 5.4, -.10, .05, 'dark', .06)
            k.shutter(w, -2.9, 2.9, FLOOR + .05, FLOOR + 5.0, 'slate', d=-.14)
            k.word(w, 0, FLOOR + 6.2, 2.6, '14', 'pale', .04)
        else:
            k.word(w, 0, -33.6, 3.0, '14', 'pale', .04)
    # The big gate: a dark throat with a light on its edge, a rail to the rift, the way out over the haze.
    a, b, y0, y1 = GATE
    for X, o in ((a, -1), (b, 1)):
        k.box((min(X, X + o * .5), y0, Z - .1), (max(X, X + o * .5), y1 + .5, ZW + .6), 'dark', .06)
        k.box((X - o * .10 - .05, y0 + .3, Z + .6), (X - o * .10 + .05, y1 - .3, Z + .8), 'cold', 0)
    k.box((a - .5, y1, Z - .1), (b + .5, y1 + .6, ZW + .6), 'dark', .06)
    k.box((a, y1 - .06, Z + .3), (b, y1, Z + 1.0), 'hazard', 0)
    k.box((a - .4, FLOOR - .30, Z), (b + .4, FLOOR, ZW + 3.2), 'concrete', .02)
    k.box((a - .4, FLOOR - .9, ZW), (b + .4, FLOOR - .3, ZW + 3.3), 'dark', .05)
    k.box((a - .4, FLOOR, ZW + 2.6), (b + .4, FLOOR + .02, ZW + 3.1), 'hazard', 0)
    k.rail((a - .3, FLOOR, ZW + 3.1), (b + .3, FLOOR, ZW + 3.1), kind='bars', top='orange')
    for X, z in ((-20, -4), (-20, 9), (-8.5, -9.5), (-8.5, 9.5), (4, -9), (4, 9.5), (13.2, 3)):
        bell(k, X, -31.4, z, 0xe6eef2, 620)
    # Two long lamps on the crane's rails wash the walls and the roof.
    for s in (-1, 1):
        for a, b in ((-23.5, -15), (-13.5, -6.5), (-4.5, 1.5), (9.8, 16.5)):
            k.box((a, -29.75, s * 12.9 - .10), (b, -29.6, s * 12.9 + .10), 'cold', 0)
            k.box((a - .1, -29.95, s * 12.9 - .16), (b + .1, -29.76, s * 12.9 + .16), 'dark', .02)
            k.area(((a + b) / 2, -29.5, s * 12.8), (0, .5, s), b - a, .3, 0xe6eef2, 70)
            k.area(((a + b) / 2, -30.0, s * 12.8), (0, -1, -s * .5), b - a, .3, 0xe6eef2, 110)


def roof(k, x):
    """The roof: plates, the glass round the mast, a second skylight, what the works breathes with, its name for who flies over."""
    def flat(a, b, c, d, cols, rows, mats, y=TOP):
        g = k.ground(y, '-z')
        k.box((a, y - 1.3, c), (b, y - .16, d), 'dark', .02, dens=1.5)
        k.cladding(g, a, b, -d, -c, cols, rows, mats, .0, .16, gap=.05, cut=.04, dens=5)
    M = ('pale', 'cloth', 'pale', 'concrete', 'cloth')
    flat(XA, SKY[0], -ZW, ZW, 1, [3, 4, 2, 4], M)
    flat(SKY[1], -11.2, -ZW, ZW, 1, [4, 3, 4], M[1:])
    flat(11.2, XB, -ZW, ZW, 2, [3, 2, 4, 2], M)
    for s in (-1, 1):
        p, q = sorted((s * 8.6, s * ZW))
        flat(-11.2, 11.2, p, q, [3, 2, 3], [2, 1] if s > 0 else [1, 2], M[2:] + M[:2])
        p, q = sorted((s * SKY[3], s * ZW))
        flat(SKY[0], SKY[1], p, q, 2, 2, M)
    # The collar: corners, a light kerb, ribs up to the mast, glass between them.
    y = TOP
    inner = ring8(y + 2.0, 5.3, 4.0, 3.9, 2.9)
    outer = [p + (0, y + .55, 0) for p in COL]
    for i in range(8):
        j = (i + 1) % 8
        if i % 2:
            c = np.array((math.copysign(11.2, COL[i][0] + COL[j][0]), y, math.copysign(8.6, COL[i][2] + COL[j][2])))
            facet(k, [COL[i] + (0, y, 0), COL[j] + (0, y, 0), c], 'cloth', (0, 1, 0), 5)
            facet(k, [COL[i] + (0, UNDER, 0), COL[j] + (0, UNDER, 0), c - (0, 1.5, 0)], 'slate', (0, -1, 0), 5)
        w = wall_at(k, tuple(COL[i] + (0, y, 0)), tuple(COL[j] - COL[i]), tuple((COL[i] + COL[j]) / 2))
        L = float(np.linalg.norm(COL[j] - COL[i]))
        w.box(-.15, L + .15, -1.5, .60, -.16, .22, 'white', .06, dens=6)
        w.box(.2, L - .2, .20, .30, .20, .235, 'amber' if i in (0, 4) else 'dark', 0)
        n = max(1, round(L / 2.2))
        for m in range(n + 1):
            u = m / n
            p, q = outer[i] * (1 - u) + outer[j] * u, inner[i] * (1 - u) + inner[j] * u
            k.bar(p, q, .14 if m % n else .26, .26, 'cloth', cut=.03)
        for m in range(n):
            u, v = m / n, (m + 1) / n
            a, b = outer[i] * (1 - u) + outer[j] * u, outer[i] * (1 - v) + outer[j] * v
            c, d = inner[i] * (1 - v) + inner[j] * v, inner[i] * (1 - u) + inner[j] * u
            x.pane(a, b, c, d)
        k.bar(inner[i], inner[j], .5, .34, 'white', cut=.05, more=.1)
    # The other skylight.
    a, b, c, d = SKY
    for p, q, u, v in ((a - .3, b + .3, c - .3, c), (a - .3, b + .3, d, d + .3), (a - .3, a, c, d), (b, b + .3, c, d)):
        k.box((p, y - 1.5, u), (q, y + .5, v), 'white', .05, dens=6)
    for t in np.linspace(c, d, 8)[1:-1]:
        k.box((a, y + .1, t - .09), (b, y + .4, t + .09), 'cloth', .03)
    k.box(((a + b) / 2 - .12, y + .1, c), ((a + b) / 2 + .12, y + .45, d), 'cloth', .03)
    x.pane((a, y + .35, d), (b, y + .35, d), (b, y + .35, c), (a, y + .35, c))
    # What stands on it.
    r = random.Random(6)
    for X, z, w, l, h, m in ((-26, -12, 2.2, 5, 2.4, 'cloth'), (-26, -4, 2.0, 3.4, 1.5, 'slate'), (14.5, -12, 4.5, 5, 2.8, 'white'), (15.5, -4, 3.0, 4.4, 1.6, 'slate'), (16, 10.5, 4.2, 6, 3.6, 'cloth'), (-12.9, -13.2, 2.4, 4.5, 1.2, 'slate'), (0, -14, 7, 3, 1.8, 'pale'), (-24.6, 13.2, 3.4, 4.6, 1.5, 'slate')):
        k.box((X - w / 2, y, z - l / 2), (X + w / 2, y + h, z + l / 2), m, .10)
        k.box((X - w / 2 - .08, y + h * .55, z - l / 2 - .08), (X + w / 2 + .08, y + h * .68, z + l / 2 + .08), 'dark', .02)
        if w > 2.1:
            W = Outside(wall_at(k, (0, 0, z + l / 2), (1, 0, 0), (0, 0, 1)))
            k.louvre(W, X - w / 2 + .2, X + w / 2 - .2, y + .2, y + h * .5, d=-.06, deep=.1, pitch=.16, rim='dark')
        k.box((X - .12, y + h, z - .12), (X + .12, y + h + .5, z + .12), r.choice(('amber', 'red', 'dark')), 0)
    for z in (6.4, 10.4):
        k.tube((15.4, y, z), (15.4, y + 7.5, z), .55, 'steel', n=20)
        k.tube((15.4, y + 7.0, z), (15.4, y + 7.7, z), .68, 'dark', n=20)
    for z, q, m in ((-15.6, .22, 'rust'), (-15.0, .14, 'steel'), (15.7, .18, 'rust')):
        k.tube((XA + 1, y + .4, z), (XB - 1, y + .4, z), q, m, n=12)
    g = k.ground(y - .0, '-z')
    k.word(g, 1.4, -14.6, 3.6, 'ЦЕХ 14', 'ink')
    # The parapet.
    for s in (-1, 1):
        w = wall_at(k, (0, y, s * ZW), (1, 0, 0), (0, 0, s))
        for p, q in zip(np.linspace(XA, XB, 7), np.linspace(XA, XB, 7)[1:]):
            w.box(p + .04, q - .04, -1.6, 1.15, -.05, .55, 'cloth', .10, dens=5)
    for X, o in ((XA, -1), (XB, 1)):
        w = wall_at(k, (X, y, 0), (0, 0, 1), (o, 0, 0))
        for p, q in zip(np.linspace(-ZW, ZW, 5), np.linspace(-ZW, ZW, 5)[1:]):
            w.box(p + .04, q - .04, -1.6, 1.15, -.05, .55, 'cloth', .10, dens=5)


def front(k):
    """The top storey from outside: ribs where the columns stand inside, a belt of slats under the roof, a dark foot; then the giant's body."""
    y0, y1 = -47.4, TOP - 1.6
    r = random.Random(4)
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * ZW), (1, 0, 0), (0, 0, -s))
        runs = [(XA, GATE[0] - .6), (GATE[1] + .6, XB)] if s > 0 else [(XA, XB)]
        for a, b in runs:
            side(k, w, a, b, y0, y1, r)
        if s > 0:
            a, b, _, g1 = GATE
            k.cladding(w, a - .6, b + .6, g1 + .7, y1, 2, [2, 1], ('pale', 'cloth'), -.35, .8, gap=.08, cut=.08, dens=5)
            k.word(w, (a + b) / 2, g1 + 1.7, 2.3, '14', 'ink', -.36)
    for X, o in ((XA, -1), (XB, 1)):
        side(k, wall_at(k, (X, 0, 0), (0, 0, 1), (-o, 0, 0)), -ZW, ZW, y0, y1, r)
    # The way out of the gate: two beams with a trolley reach over the haze, the ready section goes out under them.
    for t in (-18.4, -12.6):
        k.box((t - .30, -35.9, 9.0), (t + .30, -34.8, 27.5), 'orange', .06, dens=6)
        k.bar((t, -34.9, 26.0), (t, -29.0, ZW + .9), .34, .34, 'orange', cut=.04)
        k.box((t - .5, -29.6, ZW + .3), (t + .5, -28.4, ZW + 1.3), 'dark', .08)
        k.box((t - .10, -36.1, 27.2), (t + .10, -35.9, 27.6), 'red', 0)
    k.box((-18.9, -36.0, 26.6), (-12.1, -35.4, 27.4), 'orange', .06, dens=6)
    k.box((-18.6, -34.8, 21.2), (-12.4, -34.0, 23.4), 'slate', .10, dens=6)
    for t in (-17.0, -14.0):
        k.tube((t, -34.8, 22.3), (t, -39.4, 22.3), .06, 'steel', n=8)
        k.box((t - .3, -40.1, 22.0), (t + .3, -39.3, 22.6), 'orange', .06)
    # A room for who runs the gate hangs beside it, with a window on the work.
    k.box((-8.4, -37.6, ZW - .2), (-3.0, -33.6, ZW + 2.6), 'cloth', .14, dens=6)
    k.box((-8.55, -33.7, ZW - .2), (-2.85, -33.2, ZW + 2.8), 'dark', .06, dens=6)
    k.box((-8.0, -36.2, ZW + 2.55), (-3.4, -34.6, ZW + 2.64), 'window', 0)
    for t in (-8.05, -5.7, -3.35):
        k.box((t - .09, -36.3, ZW + 2.5), (t + .09, -34.5, ZW + 2.72), 'dark', .02)
    k.box((-8.47, -36.2, ZW + .4), (-8.38, -34.6, ZW + 2.2), 'window', 0)
    # Tanks and mains on the east side.
    for z in (-9.0, -4.4, .2):
        k.tube((XB + 2.6, -46.8, z), (XB + 2.6, -33.5, z), 1.75, 'white', n=30, dens=5)
        k.tube((XB + 2.6, -33.5, z), (XB + 2.6, -32.6, z), 1.75, 'white', n=30, r2=1.0, dens=5)
        for y in (-44, -39, -35):
            k.tube((XB + 2.6, y - .15, z), (XB + 2.6, y + .15, z), 1.82, 'dark', n=30, dens=5)
    k.box((XB, -47.4, -11.4), (XB + 5.0, -46.7, 2.6), 'dark', .10, dens=5)
    for d, m, q in ((0, 'rust', .34), (.95, 'steel', .22)):
        k.tube((XB + 1.0, -47, 5.6 + d), (XB + 1.0, y1 + .6, 5.6 + d), q, m, n=16, dens=5)
    giant(k, XA, XB, -ZW, ZW, [(-47.6, -112, 1.6), (-112, -215, 4.4), (-215, -430, 8.0)], seed=3)


def side(k, w, a, b, y0, y1, r):
    """A wall of the top storey: ribs every five metres, two tall plates between them, slats under the roof."""
    n = max(1, round((b - a) / 5.2))
    T = np.linspace(a, b, n + 1)
    w.box(a, b, y0, y1, .75, .85, 'dark', 0, dens=1)
    for i, (p, q) in enumerate(zip(T, T[1:])):
        w.box(p + .3, q - .3, y0, y0 + 2.6, -.25, .7, 'slate', .08, dens=5)
        w.box(p + .3, q - .3, y0 + 2.75, y1 - 5.2, .0, .7, 'pale', .07, dens=5)
        w.box(p + .9, q - .9, y0 + 3.6, y1 - 6.4, -.10, .2, 'cloth' if i % 3 else 'pale', .06, dens=5)
        w.box(p + .3, q - .3, y1 - 1.0, y1, -.1, .7, 'cloth', .07, dens=5)
        for j in range(5):
            w.box(p + .35, q - .35, y1 - 4.9 + j * .78, y1 - 4.5 + j * .78, .05, .55, 'slate', .03, dens=5)
        if i % 3 == 1:
            w.box(p + 1.2, q - 1.2, y0 + 5.0, y0 + 5.5, -.16, -.08, 'warm', 0)
    for t in T:
        w.box(t - .36, t + .36, y0, y1 + .2, -.65, .5, 'cloth', .10, dens=5)
        w.box(t - .40, t + .40, y0, y0 + 2.7, -.75, .3, 'dark', .06, dens=5)


def crowd(x):
    r = random.Random(12)
    for a, z, yaw, h, pose in ((-19.5, 8.0, 3.1, -42.6, 'stand'), (-13.2, 8.0, 3.0, -42.6, 'stand'), (-15.0, -8.0, .1, -39.2, 'stand'), (-17.5, 1.5, .8, -41.6, 'talk'), (-16.2, 2.2, -2.2, -41.6, 'stand'), (-3.4, -8.6, 3.1, FLOOR, 'stand'), (6.3, -8.7, 3.1, FLOOR, 'tablet'), (6.6, 4.1, 3.0, FLOOR, 'stand'), (9.0, 2.3, 3.1, FLOOR, 'tablet'), (11.8, 9.0, -1.5, FLOOR, 'stand'), (-1.0, 9.8, 0, FLOOR, 'stand'), (2.6, 4.9, 2.6, GAL, 'tablet'), (-5.6, -4.9, .3, GAL, 'stand'), (15.8, .7, 2.0, GAL, 'stand')):
        x.man(a, z, yaw + r.uniform(-.1, .1), pose, h=h)
    x.stroll([-6.0, 8.6], [11.5, 8.6], n=2, v=1.2, up=FLOOR)


def floors(x):
    g = GAL
    LX = look_lift.LX
    for s in (-1, 1):
        a, b = sorted((s * 2.2, s * 4.0))
        x.floor(LX - .75, a, LX + .75, b, y0=g)
        a, b = sorted((s * 2.75, s * 6.0))
        x.floor(-6.2, a, 6.2, b, y0=g)
        a, b = sorted((s * 1.0, s * 4.4))
        x.floor(5.2, a, 7.8, b, y0=g)
        x.floor(-7.8, a, -5.2, b, y0=g)
    x.floor(-7.8, -1.2, -5.2, 1.2, y0=g)
    x.floor(5.2, -1.2, 16.3, 1.2, y0=g)
    m = (GAL + FLOOR) / 2
    x.floor(14.5, -9.0, 16.3, -1.1, y0=m, y1=GAL, way='z')
    x.floor(11.9, -9.0, 13.7, -1.2, y0=m, y1=FLOOR, way='z')
    x.floor(11.8, -11.1, 16.4, -8.9, y0=m)
    x.floor(-8.4, -9.2, 11.3, -3.9, y0=FLOOR)
    x.floor(-8.4, 3.9, 12.8, 10.9, y0=FLOOR)
    x.floor(11.0, -4.0, 13.2, 10.9, y0=FLOOR)
    x.floor(11.9, -1.3, 13.7, 4.5, y0=FLOOR)
    x.floor(-8.4, -9.2, -5.2, 10.9, y0=FLOOR)
    x.floor(-24.0, 9.2, -5.2, 13.6, y0=FLOOR)
    x.floor(-20.6, 9.2, -10.4, 19.8, y0=FLOOR)


def make(finish, mode):
    k, x = City('look-works', 191, [], paint=PAINT), Extra()
    k.signs = []
    above = [(a, y, s * z) for a in (-30, -10, 8, 30) for s in (-1, 1) for y, z in ((1.65, 5.6), (-10, 14), (4, 40))]
    side = [(a, y, z) for a in (-60, -16, 40) for y in (-70, -34, -18) for z in (46, 70)]
    far = [(a, y, z) for a in (-110, 0, 110) for y in (-160, -60, 20) for z in (-110, 110)]
    see = GALLERY + LOW + HIGH
    k.room('mast', 9, sun=1, eyes=see + above[::3], seen=900)
    mast(k, x)
    k.room('gallery', 11, sun=1, eyes=see, seen=600)
    gallery(k, x)
    k.room('section', 9, sun=1, eyes=see + side[::3], seen=1500)
    section(k)
    k.room('machines', 10, sun=1, eyes=see, seen=600)
    machines(k, x)
    crane(k)
    k.room('hall', 7, sun=1, eyes=see + side[::2], seen=1500)
    hall(k)
    k.room('roof', 5, sun=1, eyes=above + side + far[::2], seen=9000)
    roof(k, x)
    k.room('front', 3, sun=1, eyes=side + far + above[::3], seen=20000)
    front(k)
    crowd(x)
    floors(x)
    k.group = 0
    for a in (-20, -10, 0, 9, 15):
        for z in (-10, -4, 4, 10):
            for y in (FLOOR + 1.2, GAL + 1.2):
                k.probe((a, y, z))
    finish(k, x, 'works')
