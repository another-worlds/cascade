"""«Ступени»: the square of the ring, inside a building and open to the rift.

A stair of fourteen broad rows goes down from the halls to the platform's
doors: a place to meet, to sit and look at the way and at the rift, a stage
where the platform is the play. Five great ribs with cut corners hold the roof
and both rails; between their outer legs stand windows eighteen metres wide.
A column of light on the terrace is the sign to meet at.

z 0 the axis of the way; the apron -6.45…-11.5, the rows up to -24.8 at 6.3 m,
the terrace to -34. The sun comes from +z, over the platform, on to the rows.
"""
import math
import random

import numpy as np

from city import City, grid
from look_parts import BAYS, FIRE, GOLD, PITCH, RAIL, WARMW, Extra, rail, tapered, tower, wall_at, SKIN

A0, A1, RISE, RUN, ROWS = 6.45, 11.5, .45, .95, 14
TOP, ZT, WALL = RISE * ROWS, A1 + RUN * ROWS, 34.0
RIBX = [-36, -18, 0, 18, 36]
SECT = [(-37, -23.2), (-19.8, -5), (5, 19.8), (23.2, 37)]
STAIRS = [(-23, -20), (-4.8, 4.8), (20, 23)]
HX = 39.0


def apron(k):
    f = k.ground(0, '+z')
    k.plates([-39 + 3 * i for i in range(27)], [-A1, -8.9, -A0 - .62])
    for a in range(-39, 39, 3):
        k.box((a + .01, -.08, -A0 - .60), (a + 2.99, .004, -A0 - .30), 'mustard', .006)
        k.box((a + .01, -.08, -A0 - .29), (a + 2.99, 0, -A0), 'dark', .01)
    for c in BAYS:
        for e in (-1, 1):
            k.hatch(f, -c + (-1.5 if e < 0 else .5), -c + (-.5 if e < 0 else 1.5), -8.4, -7.15, 'mustard', .46, lean=e)
        for j in range(3):
            k.chevron(f, -c, -7.35 - j * .36, .34, 'ink' if j else 'mustard')
        k.word(f, -c, -9.4, .72, str(BAYS.index(c) + 1), 'ink')
        for t in (-1.72, 1.72):
            k.box((c + t - .16, 0, -A0 - .42), (c + t + .16, 1.25, -A0 - .10), 'dark', .04)
            k.box((c + t - .17, .10, -A0 - .43), (c + t + .17, .62, -A0 - .09), 'hazard', .01)
            k.box((c + t - .17, 1.14, -A0 - .43), (c + t + .17, 1.30, -A0 - .09), 'mustard', .03)
            k.box((c + t - .06, .72, -A0 - .43), (c + t + .06, 1.08, -A0 - .415), 'amber', 0)
    b = [-39, *[v for c in BAYS for v in (c - 1.9, c + 1.9)], 39]
    for a, c in zip(b[::2], b[1::2]):
        k.rail((a, 0, -A0 - .26), (c, 0, -A0 - .26), 'panel', step=1.6)
    k.stripe(f, -39, 39, -9.02, -8.95, 'ink')
    e = wall_at(k, (0, 0, -A0), (1, 0, 0), (0, 0, -1))
    for i in range(13):
        e.box(-39 + i * 6 + .03, -33 + i * 6 - .03, -1.6, -.10, -.06, .5, ('slate', 'dark', 'wall')[i % 3], .05)
    e.box(-38.8, 38.8, -.62, -.52, -.09, .0, 'warm', 0)
    k.hatch(e, -38.5, 38.5, -.42, -.16, 'mustard', .8, -.065)


def rows(k, x):
    """Broad rows to sit on, no two sectors alike; stairs between them; a warm line under every second edge."""
    for n, (a, b) in enumerate(SECT):
        lounge = n == 2
        for i in range(ROWS):
            z, y = -(A1 + RUN * i), RISE * (i + 1)
            m = max(2, round((b - a) / (4.6 if n % 2 else 3.4)))
            for j in range(m):
                p, q = a + (b - a) * j / m, a + (b - a) * (j + 1) / m
                k.box((p + .012, y - .10, z - RUN - .04), (q - .012, y, z + .05), 'plate' if (i + j) % 5 else 'wall', .015)
            k.box((a, y - RISE, z - .30), (b, y - .09, z), 'slate' if i % 2 else 'dark', .01)
            if i % 2 == 0:
                k.box((a + .15, y - .135, z - .01), (b - .15, y - .10, z + .03), 'warm', 0)
            # Boards to sit on: here and there, long and short.
            if (i * 5 + n * 3) % 4 == 1 or (lounge and i % 3 == 0):
                u = (i * 7 + n * 11) % 5 / 5
                p = a + .6 + (b - a - 8.5) * u
                for s in range(4):
                    k.box((p, y, z - .62 + s * .15), (p + 7.2, y + .045, z - .50 + s * .15), 'sand', .008)
            x.floor(a, z - RUN, b, z, y)
        for e, t in ((-1, a), (1, b)):
            # The cheek of a sector: a thick plate that follows the slope, a lamp in it.
            k.bar((t - e * .10, .28, -A1 + .12), (t - e * .10, TOP + .30, -ZT + .1), .20, .62, 'dark', cut=.03)
    for a, b in STAIRS:
        k.flight((a, 0, -ZT, b, TOP, -A1), '-z', ROWS * 3, lit=None)
        for t in ((a + .1, b - .1) if b - a < 5 else (a + .1, -.0, b - .1)):
            k.rail((t, .02, -A1 - .2), (t, TOP, -ZT - .05), 'bars' if False else 'panel', step=1.9)
        x.floor(a + .15, -ZT, b - .15, -A1, TOP, 0, 'z')
    # Numbers on the cheeks of the middle stair, as big as a man.
    for t, w in ((-4.8, 'А'), (4.8, 'Б')):
        W = wall_at(k, (0, 0, -A1), (1, 0, 0), (0, 0, -1))
        k.box((t - .7, 0, -A1 - .1), (t + .7, 2.3, -A1 + .22), 'dark', .06)
        k.box((t - .74, 2.2, -A1 - .12), (t + .74, 2.34, -A1 + .26), 'mustard', .03)
        F = wall_at(k, (0, 0, -A1 + .22), (1, 0, 0), (0, 0, -1))
        k.word(F, t, .55, 1.25, w, 'ink', -.02)
        k.box((t - .5, 2.05, -A1 + .22), (t + .5, 2.10, -A1 + .26), 'warm', 0)


def terrace(k, x):
    k.plates([-39 + 3 * i for i in range(27)], [-WALL + .1, -31, -28, -ZT - .06], y=TOP)
    f = k.ground(TOP, '+z')
    k.box((-39, TOP - 1.0, -WALL), (39, TOP - .08, -ZT), 'dark', .02)
    for a, b in SECT:
        k.rail((a, TOP, -ZT - .16), (b, TOP, -ZT - .16), 'panel', step=1.6)
    W = wall_at(k, (0, TOP, -WALL), (1, 0, 0), (0, 0, -1))
    # Three halls: portals as in the port, one language.
    for i, (c, r) in enumerate(((-13.5, 2.3), (0, 3.6), (13.5, 2.3))):
        top = 4.4 if i != 1 else 5.6
        k.gate(W, c - r, c + r, top, corner=1.1, jamb=.6, d0=-.7, d1=3.0, lit='warm')
        W.box(c - r, c + r, 0, top, 3.0, 3.2, 'soot', 0)
        for j in range(4):
            W.box(c - r + .2, c + r - .2, .9 + j * 1.05, 1.0 + j * 1.05, 2.9, 3.0, 'warm', 0)
        k.area(W.p(c, top - .3, 1.4), (0, -1, 0), r * 1.6, 1.4, GOLD, 170)
        k.area(W.p(c, top * .5, .3), (0, -.25, 1), r * 1.6, 1.6, GOLD, 90)
        for j in range(3):
            k.chevron(f, -c, WALL - 4.6 + j * .62, 1.1, 'mustard' if j == 2 else 'ink')
    k.word(W, 0, 6.65, .62, 'ЖИЛАЯ · ТОРГОВЫЙ · СКЛАД', 'warm', -.10)
    k.cladding(W, -29, -16.6, 0, 5.4, 4, [3, 2.4], ('dark', 'slate', 'wall'), .02, .4, dens=6)
    k.cladding(W, 16.6, 29, 0, 5.4, 4, [3, 2.4], ('slate', 'dark', 'wall'), .02, .4, dens=6)
    k.cladding(W, -10.4, -4.4, 0, 5.4, 2, [3, 2.4], ('slate', 'dark'), .02, .4, dens=6)
    k.cladding(W, 4.4, 10.4, 0, 5.4, 2, [3, 2.4], ('dark', 'slate'), .02, .4, dens=6)
    k.cladding(W, -29, 29, 5.7, 15.6, [7, 5, 9, 5, 7], [3.4, 6.5], ('slate', 'dark', 'slate'), .05, .5, gap=.06, cut=.06, dens=4)
    # The name twice: on the slope over the halls, and on the roof's edge for who looks from over the rift.
    U = k.slope((0, 15.9, -WALL + .2), (0, 22.4, -27.4), (1, 0, 0))
    k.word(U, -9, 3.4, 2.3, 'СТУПЕНИ', 'pale', -.02, deep=.22, wide=1.0)
    k.word(U, 9, 3.4, 2.3, 'КОЛЬЦО 1', 'pale', -.02, deep=.22, wide=.86)
    W.box(-29, 29, 8.45, 8.75, -.9, .0, 'dark', .06)
    W.box(-28.8, 28.8, 8.73, 8.76, -.75, -.45, 'warm', 0)
    k.area(W.p(0, 8.85, -.9), (0, 1, -.15), 52, .3, WARMW, 1500)
    F = wall_at(k, (0, 0, 4.4), (1, 0, 0), (0, 0, -1))
    k.word(F, 0, 22.2, 4.2, 'СТУПЕНИ', 'pale', -.02, deep=.40, wide=1.3, space=1.3)
    F.box(-19, 19, 21.75, 22.0, -.1, .5, 'dark', .05)
    for t in range(-18, 19, 3):
        k.bar((t, 21.6, 3.2), (t, 26.0, 4.75), .14, .14, 'dark', cut=.02)
    k.area((0, 21.9, 5.6), (0, 1, -.35), 36, .3, WARMW, 420)
    # The hall's ends: the line's number as high as two floors, a slot of light, plates.
    for s in (-1, 1):
        N = wall_at(k, (s * 39.6, 0, 0), (0, 0, -s), (s, 0, 0))
        zc = lambda z: -s * z  # noqa: E731
        a, b = sorted((zc(-ZT + 1), zc(-12.2)))
        k.cladding(N, *sorted((zc(-WALL + 3.6), zc(-9.6))), .0, 21.0, [3, 5, 4, 3], [3.2, 4.4, 6, 4], ('slate', 'dark', 'slate', 'slate', 'wall'), .0, .8, gap=.10, cut=.08, dens=4)
        k.word(N, (a + b) / 2, 8.6, 6.0, 'К1', 'pale', -.02, deep=.2, wide=1.1)
        N.box(a, b, 7.75, 8.05, -.8, .0, 'dark', .05)
        N.box(a + .2, b - .2, 8.03, 8.06, -.65, -.35, 'warm', 0)
        k.area(N.p((a + b) / 2, 8.15, -.8), (-s * .15, 1, 0), 11, .3, WARMW, 420)
    # Lifts: two shafts from the lower way to the roof, arrows as big as a floor.
    for s in (-1, 1):
        a, b = sorted((s * 29.3, s * 36.3))
        c = (a + b) / 2
        k.box((a, -PITCH, -WALL - .2), (b, 21.5, -WALL + 3.4), 'slate', .35, dens=4)
        F = wall_at(k, (0, TOP, -WALL + 3.4), (1, 0, 0), (0, 0, -1))
        k.gate(F, c - 1.9, c + 1.9, 3.6, corner=.9, jamb=.5, d0=-.45, d1=.2, lit='warm')
        for e in (-1, 1):
            p, q = sorted((c + e * .03, c + e * 1.9))
            F.box(p, q, 0, 3.6, -.10, .02, 'mustard', .04)
            F.box((p + q) / 2 - .06, (p + q) / 2 + .06, .8, 2.9, -.13, -.09, 'warm', 0)
        k.area(F.p(c, 4.1, -.7), (0, -1, -.2), 3.4, .3, GOLD, 90)
        for j in range(3):
            k.chevron(F, c, 5.6 + j * 1.5, 2.3, 'mustard' if j == 2 else 'ink', d=-.05, thick=.40)
        for e in (-1, 1):
            F.box(c + e * 3.0 - .1, c + e * 3.0 + .1, 4.6, 14.4, -.06, .0, 'warm' if e * s < 0 else 'amber', 0)
    x.floor(-38.5, -WALL + 3.9, 38.5, -ZT, TOP)
    x.floor(-28.8, -WALL + .9, 28.8, -WALL + 3.9, TOP)


def column(k):
    """The sign to meet at: a column of light in a cage of dark blades, seen from the platform and from over the rift."""
    c, r, y0, y1 = (0, -28.6), .72, TOP, 20.6
    k.tube((c[0], y0 + 1.5, c[1]), (c[0], y1 - .4, c[1]), r, 'warm', n=24)
    for i in range(12):
        a = i / 12 * math.tau
        d = np.array((math.cos(a), 0, math.sin(a)))
        k.bar(np.array((c[0], y0 + .4, c[1])) + d * 1.12, np.array((c[0], y1, c[1])) + d * 1.12, .07, .42, 'dark', up=d, cut=.015)
    for y in np.arange(y0 + 1.4, y1 - .5, 2.9):
        k.tube((c[0], y, c[1]), (c[0], y + .14, c[1]), 1.38, 'mustard' if y < y0 + 2 else 'dark', n=24)
    k.tube((c[0], y0, c[1]), (c[0], y0 + .46, c[1]), 2.3, 'dark', n=24)
    k.tube((c[0], y0 + .46, c[1]), (c[0], y0 + .52, c[1]), 2.35, 'sand', n=24)
    k.tube((c[0], y0 + .06, c[1]), (c[0], y0 + .12, c[1]), 2.33, 'warm', n=24)
    for a in range(6):
        d = np.array((math.cos(a * math.tau / 6), 0, math.sin(a * math.tau / 6)))
        for y, p in ((y0 + 3.4, 210), (y0 + 9, 260)):
            k.spot(np.array((c[0], y, c[1])) + d * 1.6, np.array((c[0], y - 2.4, c[1])) + d * 9, GOLD, p, angle=120, soft=.9, radius=.5, air=.3)


FRAME = [(-WALL - 1, 15.5, 3.2), (-27.5, 22.6, 3.0), (3.6, 20.8, 2.1), (10.9, 14.2, 1.7), (10.9, -14.6, 1.5), (5.4, -21.5, 2.2), (-9.0, -36.0, 3.6)]


def frames(k):
    """The great ribs: thick at the wall, slender over the rift, closed under the lower way; both rails hang in them."""
    for x in RIBX:
        for (z0, y0, h0), (z1, y1, h1) in zip(FRAME, FRAME[1:]):
            p, q = np.array((x, y0, z0), float), np.array((x, y1, z1), float)
            A = (q - p) / np.linalg.norm(q - p)
            out = np.cross(A, (1, 0, 0))
            out = out if out @ np.array((0, (y0 + y1) / 2 - 2, (z0 + z1) / 2 + 9)) > 0 else -out
            n = max(1, round(np.linalg.norm(q - p) / 8))
            for i in range(n):
                a, b = i / n, (i + 1) / n
                h = h0 + (h1 - h0) * (a + b) / 2
                P, Q = p + (q - p) * a, p + (q - p) * b
                k.bar(P + out * h / 2, Q + out * h / 2, 1.5, h, 'slate' if i % 2 else 'dark', up=out, cut=.16, more=h * .24 if n == 1 or i in (0, n - 1) else .04)
            for e in (-1, 1):
                o = np.array((e * .52, 0, 0))
                k.bar(p + o - out * .02, q + o - out * .02, .20, .20, 'mustard', up=out, cut=.03, more=.05)
            k.bar(p - out * .04, q - out * .04, .24, .08, 'warm', up=out, cut=0, more=-.35)
        # The V that holds the upper rail, the arm that holds the lower one.
        for s in (-1, 1):
            k.bar((x, 21.0 if s < 0 else 20.4, s * 4.6), (x, RAIL[1] + .5, s * .9), .7, .55, 'dark', up=(1, 0, 0), cut=.08)
            k.bar((x, 20.4, s * 4.2), (x, RAIL[1] + 1.0, s * .72), .3, .62, 'mustard', up=(1, 0, 0), cut=.03)
            k.box((x - .85, RAIL[1] - .8, s * 1.16), (x + .85, RAIL[1] + .7, s * 1.45), 'mustard', .04)
            k.box((x - .85, RAIL[1] - PITCH - .8, s * 1.16), (x + .85, RAIL[1] - PITCH + .3, s * 1.45), 'mustard', .04)
        k.box((x - .75, RAIL[1], -1.5), (x + .75, RAIL[1] + 1.0, 1.5), 'dark', .12)
        k.box((x - .5, -3.65, -A0 - .3), (x + .5, -2.45, 11.2), 'dark', .10)
        k.box((x - .54, -3.2, 1.6), (x + .54, -3.05, 10.6), 'mustard', .02)
        k.box((x - .12, 14.6, 12.5), (x + .12, 14.9, 12.75), 'red', 0)


def roof(k):
    """Thin ribs close together from the wall to the rift, pale panels over them, a strip of sky over the rows."""
    line = lambda z: 22.35 + (z + 27.5) * (20.55 - 22.35) / 31.1  # noqa: E731
    for a, b in zip(RIBX, RIBX[1:]):
        for i in range(1, 6):
            m = a + 18 * i / 6
            for z0, z1 in ((-27.0, 4.0),):
                tapered(k, (m, line(z0) + .5, z0), (m, line(z1) + .5, z1), .22, 1.35, .55, 'dark', n=4, cut=.03)
            k.bar((m, line(-26.8) - .92, -26.8), (m, line(3.8) - .10, 3.8), .10, .06, 'mustard', cut=.01)
        for i in range(6):
            p, q = a + 18 * i / 6 + .16, a + 18 * (i + 1) / 6 - .16
            for z0, z1 in ((-27.0, -22.2), (-22.0, -17.4), (-4.4, 3.8)):
                c = np.array(((p + q) / 2, 0, 0))
                k.bar(c + (0, line(z0) + .62, z0), c + (0, line(z1) + .62, z1), q - p, .10, 'pale', cut=.02)
                k.bar(c + (0, line(z0) + .80, z0), c + (0, line(z1) + .80, z1), q - p + .3, .22, 'dark', cut=.03)
        # The cut corner over the terrace: louvres; the one over the rift: a visor.
        w = k.slope((0, 15.9, -WALL + .2), (0, 22.4, -27.4), (1, 0, 0))
        k.cladding(w, a + .8, b - .8, .2, 9.0, 3, [4, 4.6], ('slate', 'dark', 'slate'), .1, .5, gap=.10, cut=.08, dens=4)
        v = [np.array(((a + b) / 2, 20.9, 3.9)), np.array(((a + b) / 2, 15.6, 9.9))]
        k.bar(v[0], v[1], 16.4, .30, 'dark', up=(0, .75, .66), cut=.05)
        for i in range(5):
            c = np.array((a + 1.0 + 3.2 * (i + .5) + .0, 0, 0))
            k.bar(c + (0, 20.55, 3.75), c + (0, 15.7, 9.2), 3.04, .10, 'pale', up=(0, .75, .66), cut=.02)
        k.area(((a + b) / 2, 15.6, 8.6), (0, 1, -.35), 15, .4, WARMW, 130)
        k.box((a + .8, 15.0, 9.7), (b - .8, 15.7, 10.5), 'mustard', .06)
        k.box((a + .9, 14.92, 9.9), (b - .9, 14.99, 10.2), 'warm', 0)
        k.area(((a + b) / 2, 20.2, -13), (0, 1, -.6), 16, .5, WARMW, 520)
        k.area(((a + b) / 2, 19.5, -7), (0, 1, .5), 16, .5, WARMW, 320)
        for m in (a + 4.5, a + 13.5):
            k.spot((m, 20.2, -17.0), (m, 3, -19), GOLD, 1500, angle=64, soft=.85, radius=.3, air=.30)
            k.spot((m, 19.8, -8.5), (m, 0, -9.4), GOLD, 1100, angle=58, soft=.85, radius=.3, air=.30)
            for y, z in ((20.1, -17.0), (19.7, -8.5)):
                k.tube((m, y, z), (m, y + .7, z), .30, 'dark', n=16)
                k.tube((m, y - .03, z), (m, y + .02, z), .25, 'warm', n=16)
    rail(k, -39, 39, 0)


def lower(k, x):
    y = -PITCH
    k.plates([-39 + 6 * i for i in range(14)], [-16.4, -A1, -A0 - .6], y=y)
    k.box((-39, y - .9, -17), (39, y - .08, -A0), 'dark', .04)
    k.box((-39, y - .08, -A0 - .58), (39, y + .004, -A0), 'mustard', .01)
    b = [-39, *[v for c in BAYS for v in (c - 1.9, c + 1.9)], 39]
    for a, c in zip(b[::2], b[1::2]):
        k.rail((a, y, -A0 - .26), (c, y, -A0 - .26), 'panel', step=2.2)
    W = wall_at(k, (0, y, -16.5), (1, 0, 0), (0, 0, -1))
    k.cladding(W, -39, 39, 0, 10.0, 13, [1.2, 1.6, 1.4, 1.6], ('dark', 'slate', 'wall', 'slate'), .02, .3, dens=6)
    for i, c in enumerate((-24, 0, 24)):
        k.gate(W, c - 2.2, c + 2.2, 4.4, corner=.9, jamb=.5, d0=-.5, d1=.4, lit='warm')
        for e in (-1, 1):
            p, q = sorted((c + e * .03, c + e * 2.18))
            W.box(p, q, 0, 4.4, .20, .32, 'slate', .04)
            W.box((p + q) / 2 - .07, (p + q) / 2 + .07, .9, 3.4, .17, .21, 'warm', 0)
    k.word(W, -12, 5.2, 1.7, 'СТУПЕНИ', 'ink', -.02)
    k.word(W, 12, 5.2, 1.7, 'К1 · ОБРАТНО', 'ink', -.02)
    for a in range(-36, 37, 9):
        k.box((a - 3.4, y + 9.6, -9.2), (a + 3.4, y + 9.8, -8.9), 'dark', .03)
        k.box((a - 3.2, y + 9.58, -9.16), (a + 3.2, y + 9.6, -8.94), 'warm', 0)
        k.area((a, y + 9.5, -9.05), (0, -1, 0), 6.4, .3, GOLD, 210)
    k.box((-39, -1.7, -17), (39, -1.0, -A0 - .2), 'dark', .05)
    rail(k, -39, 39, y)
    x.floor(-38.5, -16.0, 38.5, -A0 - .5, y)


def giant(k):
    """The house round the square: it leans out over the roof, goes out as a dam under the lower way; towers of two heights."""
    X = 41.0
    front = k.slope((0, 23.0, -WALL + 5.5), (0, 86, -WALL + 11), (1, 0, 0))
    k.cladding(front, -X, X, 0, 63, [14, 9, 18, 9, 14], [12, 14, 21, 16], SKIN, .0, 5.0, gap=.35, cut=.25, dens=.9)
    for t, y, w, h in ((-20, 17, 10, 1.6), (14, 31, 13, 1.6), (28, 12, 7, 1.5), (-5, 46, 9, 1.5)):
        front.box(t - w / 2 - .6, t + w / 2 + .6, y - .6, y + h + .6, -.9, .2, 'dark', .2, dens=2)
        front.box(t - w / 2, t + w / 2, y, y + h, -.93, -.85, 'window', 0)
        front.box(t - w / 2 - 1, t + w / 2 + 1, y - 1.0, y - .6, -2.6, .2, 'slate', .1, dens=2)
    dam = k.slope((0, -150, 4.0), (0, -13.2, -A0 - 1.0), (1, 0, 0))
    H = math.hypot(136.8, 11.5)
    k.cladding(dam, -X, X, 0, H, [14, 9, 18, 9, 14], [34, 24, 30, 26, 20], SKIN, .0, 3.0, gap=.35, cut=.25, dens=.9)
    for t, y, w, h in ((-10, H - 40, 9, 1.4), (24, H - 58, 8, 1.4), (-27, H - 82, 7, 1.4)):
        dam.box(t - w / 2 - .6, t + w / 2 + .6, y - .6, y + h + .6, -.9, .2, 'dark', .2, dens=2)
        dam.box(t - w / 2, t + w / 2, y, y + h, -.93, -.85, 'window', 0)
    tower(k, -X - 19, -X + .9, [(-150, -1.0, -88), (-88, -4.5, -40), (-40, -8.6, 26), (26, -15, 48), (48, -20, 70)], -WALL - 14, 1, 5)
    tower(k, X - .9, X + 25, [(-150, -1.0, -96), (-96, -3.5, -52), (-52, -6.4, -14), (-14, -8.6, 30), (30, -13, 66), (66, -10, 116)], -WALL - 14, 1, 6)


def crowd(x):
    r = random.Random(33)
    seats = []
    for i in range(1, ROWS - 1):
        for a, b in SECT:
            t = a + r.uniform(.8, 5)
            while t < b - .6:
                for _ in range(r.choice((1, 1, 2, 2, 3))):
                    if t < b - .5:
                        seats.append((t, -(A1 + RUN * i) - .15, RISE * i))
                    t += r.uniform(.72, .95)
                t += r.uniform(3.0, 11.0)
    r.shuffle(seats)
    for t, z, h in seats[:78]:
        x.man(t, z, math.pi + r.uniform(-.25, .25), 'sit', None, h)
    for c in BAYS:
        for i in range(r.choice((2, 3, 4))):
            x.man(c + r.uniform(-3.2, 3.2), -r.uniform(8.2, 10.6), math.pi + r.uniform(-.5, .5), r.choice(('stand', 'folded', 'tablet', 'talk')))
    for i in range(16):
        x.man(r.uniform(-27, 27), -r.uniform(26.0, 31.5), r.uniform(0, 6.28), r.choice(('stand', 'talk', 'folded', 'tablet')), None, TOP)
    for i in range(7):
        a = i / 7 * math.tau
        x.man(math.cos(a) * 3.0, -28.6 + math.sin(a) * 3.0, r.uniform(0, 6.28), r.choice(('stand', 'talk', 'folded')), None, TOP)
    for i in range(6):
        x.man(-34 + i * 1.2, -ZT - .62, math.pi, 'lean' if i % 3 else 'stand', None, TOP)
    x.stroll([-36, -10.9], [36, -10.9], 5)
    x.stroll([36, -10.2], [-34, -10.2], 4)
    x.stroll([-28, -26.2], [28, -26.2], 4, 1.2, TOP)


def make(finish, mode):
    k, x = City('look-steps', 96, []), Extra()
    k.signs = []
    E = [(a, 1.65, z) for a in np.arange(-37, 38, 6) for z in (-7.6, -10.4)]
    deckE = [(a, 1.65, z) for a in np.arange(-26, 27, 6.5) for z in (-4.5, 0, 4.5)]
    up = [(a, TOP + 1.65, z) for a in np.arange(-36, 37, 8) for z in (-26, -31)] + [(a, 4.2, -17) for a in np.arange(-36, 37, 9)]
    low = [(a, 1.65 - PITCH, z) for a in np.arange(-34, 35, 8.5) for z in (0, -9, -14)]
    out = [(a, y, z) for a in (-90, -40, 0, 40, 90) for y, z in ((2, 22), (-12, 40), (20, 60), (50, 110), (-60, 90))]
    k.room('apron', 14, sun=1, eyes=E + deckE + up, seen=700)
    apron(k)
    k.room('rows', 13, sun=1, eyes=E + deckE + up + out[:10], seen=900)
    rows(k, x)
    k.room('terrace', 11, sun=1, eyes=E + deckE + up + low[::3] + out, seen=2500)
    terrace(k, x)
    column(k)
    k.room('roof', 6, sun=1, eyes=E + deckE + up + low + out, seen=6000)
    frames(k)
    roof(k)
    k.room('lower', 7, sun=1, eyes=low + deckE + out, seen=1500)
    lower(k, x)
    k.room('giant', 1.6, sun=1, eyes=deckE[::4] + out, seen=9000)
    giant(k)
    crowd(x)
    x.floor(-38.5, -A1, 38.5, -A0 - .5)
    k.group = 0
    for p in grid([-38, 0, -11.3, 38, 4, -7], 3.6, (1.15,), .4) + grid([-38, 0, -16, 38, 4, -7], 7, (1.15 - PITCH,), .4) + grid([-38, 0, -33, 38, 4, -25.5], 3.6, (TOP + 1.15,), .4):
        k.probe(p)
    for i in range(1, ROWS, 3):
        for a in range(-36, 37, 4):
            k.probe((a, RISE * i + 1.0, -(A1 + RUN * i)))
    finish(k, x, 'steps', sky=(.44, .39, .33), sun=2.0)
