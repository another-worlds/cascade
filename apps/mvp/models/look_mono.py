"""The way of a local line: two light box girders side by side on thin legs.

The rings have two ways one under the other, a local line has them side by side:
from afar one sees at once which is which, and a car that stands is emptied into
the car of the other way (docs/design/city-update/local.md). The girder is that
of Dortmund's H-Bahn: the car hangs in its slot, ribs stand at an even step.

    y   7.9   ____/=====\\____      the head, as deep as its force
        6.4  |girder|   |girder|    1.8 m, a leg every 48 m
        4.6   -slot-  |  -slot-
        0      car    |leg|   car   z -5 .. 5; at a stop the ways part to 10.14
"""
import math

import numpy as np

from city import City
from look_leg import PAINT, prism
from look_parts import Extra, wall_at

LO, HI, HALF = 4.55, 6.40, .70
STEP, SPAN = 2.4, 48.0
AWAY, STOP = 5.0, 10.14              # half the distance between the ways: on the way, at a stop
FAN = 72.0


def spread(u):
    """Where a way runs u metres after the straight piece of a stop."""
    f = min(1.0, max(0.0, u / FAN))
    return AWAY + (STOP - AWAY) * (1 - f * f * (3 - 2 * f))


def girder(k, x0, x1, z, lamps=True):
    """One girder from x0 to x1; z: a number, or where it runs at x."""
    Z = z if callable(z) else (lambda _x: z)
    n = max(1, round((x1 - x0) / STEP))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        P, Q = np.array((a, 0, Z(a))), np.array((b, 0, Z(b)))
        T = (Q - P) / np.linalg.norm(Q - P)
        S = np.array((-T[2], 0, T[0]))
        up = lambda y: np.array((0, y, 0))  # noqa: E731
        for s in (-1, 1):
            o = S * s * (HALF - .05)
            k.bar(P + o + up((LO + HI) / 2) + T * .02, Q + o + up((LO + HI) / 2) - T * .02, .10, HI - LO - .06, 'wall', cut=.02)
            # The rib that stands out, the lip the wheels run on, the dark slot between two lips.
            r = P + S * s * (HALF + .07)
            k.bar(r + up(LO - .02) - T * .06, r + up(LO - .02) + T * .06, .16, .01, 'cloth', cut=0)
            k.bar(r + up(LO + .02), r + up(HI + .02), .12, .16, 'cloth', up=S, cut=.02)
            o = S * s * (HALF - .22)
            k.bar(P + o + up(LO), Q + o + up(LO), .44, .10, 'dark', cut=.015)
        k.bar(P + up(HI), Q + up(HI), 1.52, .10, 'cloth', cut=.03)
        k.bar(P + up(HI - .4), Q + up(HI - .4), 1.2, .04, 'soot', cut=0)
        s = 1 if Z((a + b) / 2) > 0 else -1
        for d, m, y in ((.055, 'rust', LO + .42), (.035, 'steel', LO + .56)):
            o = S * s * (HALF + .16)
            k.tube(P + o + up(y), Q + o + up(y), d, m, n=9, caps=False)
        k.bar(P + up(HI + .10), Q + up(HI + .10), .34, .09, 'slate', cut=.02)
        if lamps and i % 5 == 2:
            m = (P + Q) / 2 + S * s * (HALF + .005) + up(HI - .34)
            k.bar(m - T * .30, m + T * .30, .05, .07, 'amber', cut=0)


def leg(k, x, away=AWAY, foot=-430.0, no=None):
    """A thin leg with a head: two pale cheeks on a dark core, arms that grow thin towards the girders."""
    top = 8.35
    for s in (-1, 1):
        A = [(s * (away + .78), 7.25), (s * 1.0, top)]
        B = [(s * (away + .78), 6.52), (s * 2.1, 6.52), (s * 1.0, 5.7)]
        A, B = [sorted(q, key=lambda v: -v[0]) for q in (A, B)]
        prism(k, x - .55, x + .55, A, B, 'cloth')
        k.bar((x, 7.22, s * (away + .78)), (x, top - .02, s * .9), 1.42, .16, 'cloth', cut=.04, more=.03)
        k.bar((x, 6.55, s * (away + .78)), (x, 6.55, s * 2.1), 1.30, .12, 'cloth', cut=.03)
        k.bar((x, 6.55, s * 2.1), (x, 5.62, s * .95), 1.30, .12, 'cloth', cut=.03, more=.04)
        for e in (-1, 1):
            # The saddle on the girder.
            k.box((x + e * .72 - .10, 5.7, s * away - .92), (x + e * .72 + .10, 6.62, s * away + .92), 'slate', .03)
            k.tube((x + e * .84, 6.1, s * away - .8), (x + e * .84, 6.1, s * away - .6), .05, 'steel', n=8)
        k.box((x - .95, 6.42, s * away - .95), (x + .95, 6.60, s * away + .95), 'slate', .04)
    ys = [top + .1, 3.4, -2.4, -9, -17, -27, -40, -60, -90, -130, -180, -240, -320, foot]
    for i, (a, b) in enumerate(zip(ys, ys[1:])):
        w, d = 1.0 + .05 * i, .92 + .05 * i
        dens = 4 if b > -20 else 2 if b > -100 else 1
        for s in (-1, 1):
            p, q = sorted((x + s * .30, x + s * w))
            k.box((p, b + .03, -d), (q, a - .03, d), 'cloth', .14, dens=dens)
        k.box((x - w + .15, b, -d + .16), (x + w - .15, a, d - .16), 'slate', .02, dens=dens)
        if b > -230 and i > 1:
            for z in (-d - .02, d + .02):
                k.box((x - .09, (a + b) / 2 - .8, z - .03), (x + .09, (a + b) / 2 + .8, z + .03), 'amber', 0)
    k.box((x - 1.15, top - .1, -1.1), (x + 1.15, top + .35, 1.1), 'slate', .08)
    k.tube((x, top + .3, 0), (x, top + 1.5, 0), .04, 'dark', n=8)
    k.box((x - .07, top + 1.5, -.07), (x + .07, top + 1.68, .07), 'red', 0)
    if no:
        for s in (-1, 1):
            w = wall_at(k, (x + s * 1.10, 0, 0), (0, 0, 1), (-s, 0, 0))
            k.word(w, 0, .9, .62, no, 'ink', -.02)
            w.box(-.42, .42, .68, .75, -.03, .02, 'orange', .008)


def eyes(L):
    near = [(a, y, z) for a in np.arange(-L / 2, L / 2 + 1, 12) for y, z in ((1.65, 1.6), (1.65, -1.6), (1.65, 12), (1.65, -12), (9.5, 0))]
    return near + [(a, y, z) for a in (-90, -30, 30, 90) for y in (-90, -20, 4, 30) for z in (-50, 50)]


def make(finish, mode, fan=False):
    k, x = City('look-fan' if fan else 'look-mono', 161, [], paint=PAINT), Extra()
    k.signs = []
    if fan:
        k.room('rail', 7, sun=1, eyes=[(q[0] + 36, *q[1:]) for q in eyes(72)], seen=6000)
        for s in (-1, 1):
            girder(k, 0, FAN, lambda u, s=s: s * spread(u))
        k.room('leg', 5, sun=1, eyes=[(q[0] + 36, *q[1:]) for q in eyes(72)], seen=9000)
        for u in (12.0, 60.0):
            leg(k, u, spread(u), no='61' if u < 20 else None)
    else:
        k.room('rail', 7, sun=1, eyes=eyes(48), seen=6000)
        for s in (-1, 1):
            girder(k, -SPAN / 2, SPAN / 2, s * AWAY)
        k.room('leg', 5, sun=1, eyes=eyes(48), seen=9000)
        leg(k, 0)
    finish(k, x, 'fan' if fan else 'mono')
