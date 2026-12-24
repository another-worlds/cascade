"""The way of the third look: a calm girder and a leg on one side of it.

Alex on the second look (24.12): very bad from outside. There a ring stood round
the way every 72 m, and the train ran through a row of equal frames. A train
that hangs needs a hand from one side only, so the other side is open to the
rift. The hand is as deep as its force: 8 m at the leg, 1.3 at the girder. In
the leg there are a lift and stairs: the way out when a train stops
(docs/design/city-update/transit.md).

The section through a leg, z across, y 0 the upper train's deck:

     14.5   |####\\___________
     12.6   |####|  the hand  \\__ 10.6
      8.9   |####|      ____--| girder |
      6.6   |####|__---  /----^^^^-----\\
            |####|      |  upper train  |
     -2.6   |####|       \\_____________/
     -3     |####|\\_____________| girder |
     -8     |####|__---- /-----^^^^-----\\
            |####|      |  lower train  |
    -14.6   |####|       \\_____________/
    -20      \\####\\
    -42         \\####|  under the load, down into the haze
           -15.8 -9.6      0
"""
import numpy as np

from city import City
from look_parts import PITCH, SPAN, Extra, wall_at
from look_raft import Outside

LO, HI = 5.9, 8.9
# The page draws no seams of its own on 'cloth': here it is the smooth body of a leg, its joints are the gaps between the blocks.
PAINT = {'cloth': (.235, .217, .189), 'wall': (.200, .184, .160), 'pale': (.33, .305, .268), 'slate': (.072, .073, .076), 'white': (.56, .53, .47)}
UPPER = ([(1.75, 10.6), (-1.75, 10.75), (-9.7, 12.7)], [(1.75, 8.95), (-1.75, 8.95), (-3.8, 8.35), (-6.65, 7.05), (-9.7, 4.5)])
LOWER = ([(1.75, -2.98), (-9.7, -2.98)], [(1.75, -4.2), (-3.8, -4.28), (-6.65, -5.2), (-9.7, -8.4)])


def at(line, z):
    """The height of a broken line at z (it runs from +z to -z)."""
    for (z0, y0), (z1, y1) in zip(line, line[1:]):
        if z1 <= z <= z0:
            return y0 + (y1 - y0) * (z0 - z) / (z0 - z1)
    return line[-1][1]


def prism(k, x0, x1, top, bot, mat, dens=None):
    """A web between two broken lines (z, y), flat on both sides, closed above and below."""
    zs = sorted({z for z, _ in top} | {z for z, _ in bot}, reverse=True)
    for a, b in zip(zs, zs[1:]):
        A, B = (at(top, a), at(bot, a)), (at(top, b), at(bot, b))
        k.sheet([[(x1, B[1], b), (x1, A[1], a)], [(x1, B[0], b), (x1, A[0], a)]][::-1], mat, dens)
        k.sheet([[(x0, A[1], a), (x0, B[1], b)], [(x0, A[0], a), (x0, B[0], b)]][::-1], mat, dens)


def girder(k, x0, x1, y=0.0, mat='wall'):
    """A box girder 3 m deep: long plates, a dark throat with the mains, a flange the wheels run on. No rails, no yellow."""
    lo, hi = y + LO, y + HI
    n = max(1, round((x1 - x0) / 12))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        k.box((a + .03, hi - .50, -1.75), (b - .03, hi, 1.75), mat, .18)
        k.box((a + .03, hi - 1.05, -1.66), (b - .03, hi - .53, 1.66), mat, .06)
        k.box((a + .03, lo + .26, -.95), (b - .03, hi - .9, .95), 'slate', .05)
        for s in (-1, 1):
            # The web's lower half stands out: a second long plate, in three pieces.
            for j in range(3):
                u, v = a + (b - a) * j / 3, a + (b - a) * (j + 1) / 3
                k.box((u + .05, lo + .34, s * .90), (v - .05, lo + 1.32, s * 1.16), 'slate', .06)
            k.box((a + 5.6, hi - .72, s * 1.74), (a + 6.4, hi - .60, s * 1.79), 'amber' if i % 2 else 'dark', 0)
    k.box((x0, lo, -1.55), (x1, lo + .26, 1.55), 'dark', .04)
    for s in (-1, 1):
        k.box((x0, lo + .26, s * 1.30), (x1, lo + .31, s * 1.50), 'steel', .01)
        k.tube((x0, hi - 1.24, s * 1.14), (x1, hi - 1.24, s * 1.14), .13, 'rust', n=11, caps=False)
        k.tube((x0, hi - 1.50, s * 1.08), (x1, hi - 1.50, s * 1.08), .08, 'steel', n=9, caps=False)


def hand(k, x, top, bot, wide=3.0, mat='cloth'):
    """A web between two flanges, deeper toward the leg."""
    prism(k, x - wide / 2, x + wide / 2, top, bot, 'wall')
    for line, up, m in ((top, 1, mat), (bot, -1, mat)):
        for (z0, y0), (z1, y1) in zip(line, line[1:]):
            k.bar((x, y0 - up * .30, z0), (x, y1 - up * .30, z1), wide + .9, .62, m, up=(0, up, 0), cut=.12, more=.08)
    # Two ribs across the web, thicker near the leg: the seams the hand was welded of.
    for z in (-5.2, -8.0):
        a, b = at(top, z) - .4, at(bot, z) + .4
        k.box((x - wide / 2 - .28, b, z - .14), (x + wide / 2 + .28, a, z + .14), 'dark', .04)


def leg(k, x=0.0, foot=-430.0, no='14'):
    """The leg stands beside the way; under the lower train it bends in under the load and goes down into the haze."""
    Z0, Z1, HX = -9.7, -15.8, 3.5
    top = 14.5
    # The body: a dark core with two thick cheeks proud of it, in blocks of two storeys.
    k.box((x - HX + .5, -20.5, Z1 + .35), (x + HX - .5, top - .4, Z0 - .30), 'slate', .1, dens=2.5)
    ys = [top, 8.6, 2.4, -3.6, -9.6, -15.4, -21.0]
    for s in (-1, 1):
        for i, (a, b) in enumerate(zip(ys, ys[1:])):
            p, q = sorted((x + s * 1.75, x + s * HX))
            k.box((p, b + .04, Z1), (q, a - .04, Z0), 'cloth', .28, dens=3.5)
    k.box((x - HX - .12, top - .05, Z1 - .15), (x + HX + .12, top + .75, Z0 + .15), 'cloth', .30)
    k.box((x - 1.4, top + .7, Z1 + 1.2), (x + 1.4, top + 2.0, Z0 - 1.4), 'slate', .2)
    k.box((x - .10, top + 2.0, -12.8), (x + .10, top + 4.6, -12.6), 'dark', .02)
    k.box((x - .18, top + 4.6, -12.88), (x + .18, top + 5.0, -12.52), 'red', 0)
    # Between the cheeks, to the train: the lift behind glass, the doors of both decks, a folded gangway.
    w = wall_at(k, (0, 0, Z0 - .30), (1, 0, 0), (0, 0, -1))
    w.box(x - 1.72, x + 1.72, -20.4, top - .5, -.02, .2, 'dark', .02, dens=4)
    for i in range(7):
        y = 9.6 - i * 4.0
        if not (-9.0 < y < -4.5 or 4.4 < y < 14):
            w.box(x + .55, x + 1.40, y - 1.6, y + 1.6, -.06, .02, 'window', 0)
        w.box(x + .45, x + 1.50, y + 1.62, y + 1.86, -.10, .02, 'slate', .03)
    for y in (0.0, -PITCH):
        w.box(x - 1.55, x + 1.55, y - .30, y - .02, -1.10, .02, 'dark', .05)
        w.box(x - 1.45, x - .15, y, y + 2.15, -.08, .02, 'orange', .03)
        w.box(x - 1.45, x - .15, y + 2.25, y + 2.36, -.30, .02, 'warm', 0)
        w.box(x - .82, x - .78, y + .1, y + 2.1, -.10, -.06, 'dark', .004)
        # The gangway: four leaves folded up beside the door.
        for j in range(4):
            w.box(x + .10 + j * .12, x + .18 + j * .12, y - .02, y + 1.95, -1.0, -.12, ('orange', 'steel')[j % 2], .015)
        k.rail((x - 1.5, y - .02, Z0 + .72), (x + 1.5, y - .02, Z0 + .72), 'bars', step=1.5)
        k.area((x - .8, y + 2.2, Z0 + .1), (0, -1, .3), 1.2, .2, 0xffd49a, 12)
    # The other side: louvres of the machine rooms, the number of the leg, once.
    b = wall_at(k, (0, 0, Z1 + .35), (1, 0, 0), (0, 0, 1))
    for y0, y1 in ((9.4, 13.2), (-2.6, 1.4), (-14.6, -10.4)):
        k.louvre(b, x - 1.5, x + 1.5, y0, y1, d=-.10, deep=.16, pitch=.42, rim='slate')
    c = wall_at(k, (x + HX, 0, 0), (0, 0, 1), (-1, 0, 0))
    e = wall_at(k, (x - HX, 0, 0), (0, 0, 1), (1, 0, 0))
    for v in (c, e):
        k.word(v, -12.75, 4.4, 2.2, no, 'ink', -.006)
        v.box(-12.75 - 1.5, -12.75 + 1.5, 3.70, 3.86, -.03, .02, 'orange', .008)
    # On the blocks what a hand opens: hatches in thin rims, grilles, a small lit box; never two the same one over another.
    for v, sg in ((c, 1), (e, -1)):
        for i, (a, b2) in enumerate(zip(ys, ys[1:])):
            y0, y1 = b2 + .75, a - .75
            for j, z in enumerate((-14.35, -11.15)):
                kind = (i * 2 + j + (sg > 0)) % 4
                if b2 < 5 < a:
                    continue
                if kind == 0:
                    v.box(z - 1.0, z + 1.0, y0, y1, -.05, .04, 'wall', .03, dens=4)
                    v.box(z - .25, z + .25, (y0 + y1) / 2 - .04, (y0 + y1) / 2 + .04, -.13, -.04, 'steel', .012)
                elif kind == 2:
                    k.louvre(v, z - .9, z + .9, y1 - 1.7, y1 - .2, d=-.06, deep=.12, pitch=.24, rim='cloth')
                elif kind == 3:
                    v.box(z - .55, z + .55, y0 + .2, y0 + 1.3, -.05, .04, 'slate', .03, dens=4)
                    v.box(z - .30, z + .30, y0 + .95, y0 + 1.05, -.07, -.04, 'amber', 0)
    hand(k, x, *UPPER)
    hand(k, x, *LOWER)
    # Where a hand ends: a saddle over the girder, bolts as big as a fist.
    for y, h in ((HI, 1.9), (HI - PITCH, .0)):
        for s in (-1, 1):
            k.box((x - 2.0, y - 1.15, s * 1.72), (x + 2.0, y + .25, s * 2.02), 'wall', .10)
            for t in (-1.5, -.5, .5, 1.5):
                k.tube((x + t, y - .55, s * 2.0), (x + t, y - .55, s * 2.09), .11, 'steel', n=10)
    # The bend: the load comes back under the way.
    P, Q = np.array((x, -19.6, -12.75)), np.array((x, -43.0, -1.2))
    for i in range(3):
        a, b2 = P + (Q - P) * i / 3, P + (Q - P) * (i + 1) / 3
        d = (Q - P) / np.linalg.norm(Q - P)
        k.bar(a + d * .06, b2 - d * .06, 2 * HX, 6.3, 'cloth', up=(0, .44, .9), cut=.32, dens=2.5)
    k.bar(P, Q, 3.4, 6.7, 'slate', up=(0, .44, .9), cut=.1, dens=2)
    k.box((x - HX - .3, -21.6, Z1 - .25), (x + HX + .3, -19.4, Z0 + .25), 'cloth', .4, dens=3)
    k.box((x - HX - .35, -46.0, -5.0), (x + HX + .35, -41.5, 3.4), 'cloth', .5, dens=2.5)
    ys = [-46.0, -84, -130, -190, -260, foot]
    for i, (a, b) in enumerate(zip(ys, ys[1:])):
        m = max(1, round((a - b) / 28))
        for j in range(m):
            u, v = a + (b - a) * j / m, a + (b - a) * (j + 1) / m
            for s in (-1, 1):
                p, q = sorted((x + s * 1.5, x + s * (HX - .1 * i)))
                k.box((p, v + .12, -4.2 + .12 * i), (q, u - .12, 2.6 - .12 * i), 'cloth', .35, dens=1)
            if v > -235:
                for z in (-3.4, 1.8):
                    k.box((x - .30, v + 4, z), (x + .30, v + 7.2, z + (.0 if z < 0 else .12)), 'amber', 0)
    k.box((x - 1.6, foot, -3.4), (x + 1.6, -45.5, 1.8), 'slate', .1, dens=.8)


def make(finish, mode):
    k, x = City('look-leg', 131, [], paint=PAINT), Extra()
    k.signs = []
    h = SPAN / 2
    near = [(a, y, z) for a in np.arange(-33, 34, 11) for y, z in ((1.65, 5), (1.65, -5), (-PITCH + 1.65, 5), (-PITCH + 1.65, -5))]
    out = [(a, y, z) for a in (-110, -40, 0, 40, 110) for y in (-130, -30, 6, 34) for z in (-70, 70)] + [(a, y, z) for a in (-60, 60, -14, 14) for y in (2, -10, 30, -36) for z in (-9, 9, -30, 30)]
    k.room('rail', 6, sun=1, eyes=near + out, seen=6000)
    girder(k, -h, h, 0)
    girder(k, -h, h, -PITCH)
    k.room('gate', 5, sun=1, eyes=near + out, seen=9000)
    leg(k, 0)
    finish(k, x, 'leg')
