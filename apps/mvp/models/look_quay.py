"""«Порт»: the station of the ring at the port's house. Today's stop stays as
it is and opens on a new apron; beside it a hall of lifts and a well down to
the lower way. Arms come out of the house, deep at the wall and thin at the
tips, and hold both rails: nothing stands between the apron and the rift.

z 0 the axis of the way, the apron from 6.45 to 10.9, today's stop behind it
(its edge at 10.9, x -31…3), the house's wall at 19.6.
"""
import math
import random

import numpy as np

from city import City, grid
from look_parts import BAYS, FIRE, GOLD, PITCH, RAIL, TEAL, WARMW, Extra, light_word, rail, tapered, tower, wall_at, SKIN
from look_raft import Outside

A0, A1, HALL, WALL = 6.45, 10.9, 3.4, 19.6
ARMS = [-36, -18, 0, 18, 36]
WELL = (19.1, 12.9, 35.0, 17.3)      # x0 z0 x1 z1: the opening down to the lower way


def apron(k):
    """The floor before the doors: a number and arrows at each door's place, a yellow strip, a lamp line under the edge."""
    f = k.ground(0, '-z')
    k.plates([-39 + 3 * i for i in range(27)], [A0 + .62, 8.9, A1])
    for a in range(-39, 39, 3):
        k.box((a + .01, -.08, A0 + .30), (a + 2.99, .004, A0 + .60), 'mustard', .006)
        k.box((a + .01, -.08, A0), (a + 2.99, 0, A0 + .29), 'dark', .01)
    k.box((-39, -.55, A0 + .02), (42, -.08, A1), 'dark', .02)
    for c in BAYS:
        for e in (-1, 1):
            k.hatch(f, c + (-1.5 if e < 0 else .5), c + (-.5 if e < 0 else 1.5), -8.4, -7.15, 'mustard', .46, lean=e)
        for j in range(3):
            k.chevron(f, c, -7.35 - j * .36, .34, 'ink' if j else 'mustard')
        k.word(f, c, -9.4, .72, str(BAYS.index(c) + 1), 'ink')
        for t in (-1.72, 1.72):
            k.box((c + t - .16, 0, A0 + .10), (c + t + .16, 1.25, A0 + .42), 'dark', .04)
            k.box((c + t - .17, .10, A0 + .09), (c + t + .17, .62, A0 + .43), 'hazard', .01)
            k.box((c + t - .17, 1.14, A0 + .09), (c + t + .17, 1.30, A0 + .43), 'mustard', .03)
            k.box((c + t - .06, .72, A0 + .415), (c + t + .06, 1.08, A0 + .43), 'amber', 0)
            k.spot((c + t, 1.0, A0 + .5), (c + t, 0, A0 + 1.6), FIRE, 2.0, angle=140, soft=.9, radius=.1, air=0)
    b = [-39, *[v for c in BAYS for v in (c - 1.9, c + 1.9)], 39]
    for a, c in zip(b[::2], b[1::2]):
        k.rail((a, 0, A0 + .26), (c, 0, A0 + .26), 'panel', step=1.6)
    k.stripe(f, -39, 39, -9.02, -8.95, 'ink')
    # The edge that is seen from the rift and from the deck: hatching, the warm line.
    e = k.side([0, 0, A0, 0, 0, 0], '-z')
    e = wall_at(k, (0, 0, A0), (1, 0, 0), (0, 0, 1))
    for i in range(26):
        e.box(-39 + i * 3 + .03, -36 + i * 3 - .03, -.95, -.10, -.06, .3, ('slate', 'dark')[i % 2], .04)
    e.box(-38.8, 38.8, -.62, -.52, -.09, .0, 'warm', 0)
    k.hatch(e, -38.5, 38.5, -.42, -.16, 'mustard', .8, -.065)


def hall(k, x):
    """East of the stop: a deep hall under the same roof, three lifts in the wall with arrows as big as they are, the well, the board."""
    W = wall_at(k, (0, 0, WALL), (1, 0, 0), (0, 0, 1))
    x0, z0, x1, z1 = WELL
    k.plates([HALL, 6.4, 9.6, 12.8, 16, x0], [A1, 13.6, 16.4, WALL - .1])
    k.plates([x1, 37, 39], [A1, 13.6, 16.4, WALL - .1])
    k.plates([x0 + (x1 - x0) * i / 6 for i in range(7)], [A1, z0])
    k.plates([x0 + (x1 - x0) * i / 6 for i in range(7)], [z1, WALL - .1])
    for a, b in (((x0, z0), (x1, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1))):
        k.rail((a[0], 0, a[1]), (b[0], 0, b[1]), 'panel', step=1.6)
    for p, q in (((x0 - .2, -.7, z0 - .2), (x1 + .2, -.02, z0)), ((x0 - .2, -.7, z1), (x1 + .2, -.02, z1 + .2)), ((x0 - .2, -.7, z0), (x0, -.02, z1)), ((x1, -.7, z0), (x1 + .2, -.02, z1))):
        k.box(p, q, 'dark', .03)
    k.box((x0, -.36, z0 - .01), (x1, -.28, z0 + .015), 'warm', 0)
    k.box((x0, -.36, z1 - .015), (x1, -.28, z1 + .01), 'warm', 0)
    # Two stairs side by side go down in it.
    for a, b in ((z0 + .25, z0 + 1.95), (z1 - 1.95, z1 - .25)):
        k.flight((x0 + .6, -PITCH, a, x1 - .2, 0, b), '+x', 48, lit=None)
        for z in (a, b):
            k.rail((x0 + .6, -PITCH, z), (x1 - .2, -.1, z), 'panel', step=1.6)
    # The lifts.
    for i, c in enumerate((8.6, 17.8, 27.0)):
        k.gate(W, c - 2.1, c + 2.1, 4.5, corner=1.0, jamb=.55, d0=-.55, d1=.4, lit='warm')
        for e in (-1, 1):
            p, q = sorted((c + e * .03, c + e * 2.08))
            W.box(p, q, 0, 4.5, .12, .24, 'mustard', .04)
            W.box(p + .30, q - .30, .5, 3.7, .09, .14, 'slate', .03)
            W.box((p + q) / 2 - .07, (p + q) / 2 + .07, .9, 3.4, .06, .10, 'warm', 0)
        for j in range(3):
            k.chevron(W, c, 6.3 + j * .95, 1.5, 'ink' if i < 2 else 'mustard', way=1, d=-.07, thick=.40)
        W.box(c - 2.4, c + 2.4, 5.05, 5.30, -.40, .0, 'dark', .05)
        W.box(c - 2.2, c + 2.2, 5.02, 5.06, -.32, -.12, 'warm', 0)
        k.area(W.p(c, 5.0, -.6), (0, -1, -.2), 4, .3, GOLD, 95)
        k.area(W.p(c, 5.35, -.5), (0, 1, .35), 4, .3, WARMW, 80)
    for i, c in enumerate((13.2, 22.4, 32.2)):
        k.number(W, c, 1.0, 2.6, 'АБВ'[i], 'ink', -.07)
    for a in (31.5, 37.4):
        k.spot((a, 9.2, 15.4), (a, 0, 15.2), GOLD, 420, angle=80, soft=.85, radius=.3, air=.3)
    # The line's board, as wide as the wall between the lifts and the roof.
    B = wall_at(k, (0, 0, A1 + .9), (1, 0, 0), (0, 0, 1))
    a, b, y0, y1 = 5.0, 30.0, 4.9, 7.1
    B.box(a, b, y0, y1, 0, .35, 'soot', .05)
    for v in (y0 - .04, y1 - .06):
        B.box(a - .1, b + .1, v, v + .10, -.05, .38, 'mustard', .02)
    k.word(B, a + 2.0, y0 + .5, 1.25, 'К2', 'amber', -.02)
    k.word(B, a + 4.6, y0 + 1.18, .50, 'ТОРГОВЫЙ', 'warm', -.02, at='left')
    k.word(B, a + 4.6, y0 + .42, .42, 'ЖИЛАЯ · СКЛАД · СТУПЕНИ', 'warm', -.02, at='left')
    k.word(B, b - .6, y0 + 1.10, .66, '1 МИН', 'amber', -.02, at='right')
    k.word(B, b - .6, y0 + .42, .42, 'ДВЕРИ 1-6', 'warm', -.02, at='right')
    for t in (a + 2, (a + b) / 2, b - 2):
        k.tube((t, y1, A1 + 1.05), (t, 9.6, A1 + 1.05), .07, 'dark', n=10)
    # Behind the stop: the house's own plates over its roof.
    k.cladding(W, -39, HALL, 6.6, 11.8, 7, [1, 1.6], ('slate', 'dark', 'wall', 'dark', 'slate'), .02, .35, dens=6)
    k.cladding(W, HALL, 39, 9.4, 11.8, 6, 1, ('slate', 'dark'), .02, .35, dens=6)
    k.cladding(W, HALL, 39, 0, 9.4, 12, [1.2, 2, 2], ('dark', 'slate', 'dark', 'wall', 'slate'), .10, .35, dens=10)


def arms(k):
    """What holds it all: an arm from the wall every 18 m, over the roof of the stop, over the platform, to a thin tip."""
    for x in ARMS:
        tapered(k, (x, 14.4, WALL + .5), (x, 12.4, -8.8), 1.15, 6.4, 1.1, 'slate', n=9, cut=.10)
        tapered(k, (x, 14.50, WALL + .5), (x, 12.50, -8.9), .34, 6.7, 1.35, 'dark', n=9, cut=.03)
        k.bar((x, 14.5, WALL), (x, 12.5, -8.9), 1.30, .10, 'mustard', cut=.02)
        for s in (-1, 1):
            k.bar((x + s * .6, 8.35, WALL - .4), (x + s * .6, 11.2, -8.6), .05, .14, 'mustard', cut=.01)
        k.box((x - .75, RAIL[1], -1.5), (x + .75, 11.2, 1.5), 'dark', .12)
        for s in (-1, 1):
            k.box((x - .85, RAIL[1] - .8, s * 1.16), (x + .85, RAIL[1] + .7, s * 1.45), 'mustard', .04)
        k.box((x - .6, 11.0, -9.3), (x + .6, 12.7, -8.9), 'hazard', .05)
        k.box((x - .12, 12.7, -9.2), (x + .12, 12.95, -8.96), 'red', 0)
        # The lower arm carries the apron and holds the lower rail.
        tapered(k, (x, -.55, WALL + .5), (x, -.55, A0 + .1), 1.0, 3.6, 2.2, 'dark', n=4, cut=.08)
        k.box((x - .5, -3.65, -1.8), (x + .5, -2.45, A0 + .3), 'dark', .08)
        for s in (-1, 1):
            k.box((x - .85, RAIL[1] - PITCH - .8, s * 1.16), (x + .85, RAIL[1] - PITCH + .3, s * 1.45), 'mustard', .04)


def roof(k):
    """Pale blades between the arms, higher to the rift, washed with light from a slot at their root; the station's name on their edge."""
    p, q = np.array((0, 9.3, 18.6)), np.array((0, 11.35, -6.6))
    d = (q - p) / np.linalg.norm(q - p)
    up = np.cross(d, (1, 0, 0))
    up = up if up[1] > 0 else -up
    L = float(np.linalg.norm(q - p))
    for a, b in zip(ARMS, ARMS[1:]):
        for i in range(5):
            x0, x1 = a + .75 + i * 3.32, a + .75 + (i + 1) * 3.32 - .22
            m = (x0 + x1) / 2
            for u, v in ((.0, .46), (.48, .985)):
                o = np.array((m, 0, 0))
                k.bar(o + p + d * L * u, o + p + d * L * v, x1 - x0, .08, 'pale', up=up, cut=.02)
                k.bar(o + p + d * L * u + up * .12, o + p + d * L * v + up * .12, x1 - x0 + .1, .16, 'dark', up=up, cut=.03)
            k.box((x1 + .06, 9.6, 6.0), (x1 + .16, 10.6, 6.3), 'dark', .01)
        k.box((a + .7, 8.55, WALL - 1.5), (b - .7, 8.95, WALL - .8), 'dark', .04)
        k.box((a + .9, 8.93, WALL - 1.35), (b - .9, 8.96, WALL - .95), 'warm', 0)
        k.area(((a + b) / 2, 9.0, WALL - 1.2), (0, .30, -1), 16, .3, WARMW, 620)
        k.area(((a + b) / 2, 8.4, 3.2), (0, 1, -.25), 15, .4, WARMW, 190)
        for m in (a + 5.4, a + 12.6):
            k.spot((m, 9.9, 8.6), (m, 0, 8.4), GOLD, 760, angle=84, soft=.85, radius=.3, air=.35)
            k.tube((m, 9.75, 8.6), (m, 10.2, 8.6), .26, 'dark', n=16)
            k.tube((m, 9.72, 8.6), (m, 9.76, 8.6), .21, 'warm', n=16)
        # A beam ties the tips; it carries the name.
        k.box((a + .6, 11.35, -7.0), (b - .6, 12.15, -6.5), 'dark', .06)
        k.box((a + .6, 11.42, -7.04), (b - .6, 11.50, -6.98), 'warm', 0)
    F = Outside(wall_at(k, (0, 0, -7.0), (1, 0, 0), (0, 0, 1)))
    F = wall_at(k, (0, 0, -7.0), (1, 0, 0), (0, 0, 1))
    k.word(F, 9, 12.35, 3.0, 'ПОРТ', 'ink', -.02, deep=.28, wide=1.1)
    for t in (4.5, 7.5, 10.5, 13.5):
        k.box((t - .1, 12.1, -6.95), (t + .1, 15.2, -6.75), 'dark', .02)
    k.area((9, 12.1, -8.4), (0, 1, .45), 12, .3, WARMW, 50)
    rail(k, -39, 39, 0)


def lower(k):
    """The lower way's apron, plainer: seen down the well and from the platform."""
    y = -PITCH
    k.plates([-39 + 6 * i for i in range(14)], [A0 + .6, A1, 15.2, WALL - .1], y=y)
    k.box((-39, y - .9, A0), (39, y - .08, WALL), 'dark', .04)
    k.box((-39, y - .08, A0), (39, y + .004, A0 + .58), 'mustard', .01)
    b = [-39, *[v for c in BAYS for v in (c - 1.9, c + 1.9)], 39]
    for a, c in zip(b[::2], b[1::2]):
        k.rail((a, y, A0 + .26), (c, y, A0 + .26), 'panel', step=2.2)
    W = wall_at(k, (0, y, WALL), (1, 0, 0), (0, 0, 1))
    k.cladding(W, -39, 39, 0, 8.4, 13, [1.2, 1.6, 1.4], ('dark', 'slate', 'wall', 'slate'), .02, .3, dens=6)
    for i, c in enumerate((-27, -13.5, 0)):
        k.gate(W, c - 2.0, c + 2.0, 4.2, corner=.9, jamb=.5, d0=-.5, d1=.4, lit='warm')
        for e in (-1, 1):
            p, q = sorted((c + e * .03, c + e * 1.98))
            W.box(p, q, 0, 4.2, .20, .32, 'slate', .04)
            W.box((p + q) / 2 - .07, (p + q) / 2 + .07, .9, 3.3, .17, .21, 'warm', 0)
    k.word(W, 14.5, 4.6, 1.9, 'К2 · ВНИЗ ПО ТЕЧЕНИЮ', 'ink', -.02) if False else k.word(W, -20.2, 5.2, 1.5, 'К2 · ОБРАТНО', 'ink', -.02)
    for a in range(-36, 37, 9):
        k.box((a - 3.4, y + 8.0, 8.2), (a + 3.4, y + 8.2, 8.5), 'dark', .03)
        k.box((a - 3.2, y + 7.98, 8.24), (a + 3.2, y + 8.0, 8.46), 'warm', 0)
        k.area((a, y + 7.9, 8.4), (0, -1, 0), 6.4, .3, GOLD, 210)
    rail(k, -39, 39, y)


def giant(k):
    """The house the station hangs on. The station lies in a slot between two towers; the wall over it leans out, the wall
    under it goes out as a dam, and the arms stand on knees that run down it: all the load can be followed by eye."""
    X = 41.0
    back = wall_at(k, (0, 0, WALL + .4), (1, 0, 0), (0, 0, 1))
    k.cladding(back, -X, X, 14.8, 27, 9, [5, 4], ('slate', 'dark', 'slate'), .0, 1.2, gap=.12, cut=.10, dens=2)
    k.cladding(back, -X, X, -20, -14.5, 9, 1, ('dark', 'slate'), .0, 1.2, gap=.12, cut=.10, dens=2)
    # Over it: a sloping belly that the station lights, then the blind front.
    belly = k.slope((0, 27, WALL + .4), (0, 39, 7.0), (1, 0, 0))
    k.cladding(belly, -X, X, .1, 17.0, 9, [6, 5, 6], SKIN, .0, 1.4, gap=.16, cut=.14, dens=2)
    for x in ARMS:
        belly.box(x - .55, x + .55, .0, 17.6, -.8, .3, 'dark', .12, dens=2)
        belly.box(x - .10, x + .10, 1.2, 16.6, -.86, -.78, 'amber', 0)
    front = wall_at(k, (0, 39, 7.0), (1, 0, 0), (0, 0, 1))
    k.cladding(front, -X, X, 0, 62, [14, 9, 18, 9, 14], [15, 11, 20, 16], SKIN, .0, 3.0, gap=.35, cut=.25, dens=.9)
    front.box(-X, X, -.6, .9, -.9, .6, 'dark', .2, dens=2)
    k.hatch(front, -X + 1, X - 1, -.35, .65, 'mustard', 2.4, -.92)
    for t, y, w, h in ((-19, 19, 9, 1.5), (12, 8, 14, 1.5), (27, 34, 6, 1.4), (-6, 41, 8, 1.4)):
        front.box(t - w / 2 - .6, t + w / 2 + .6, y - .6, y + h + .6, -.9, .2, 'dark', .2, dens=2)
        front.box(t - w / 2, t + w / 2, y, y + h, -.93, -.85, 'window', 0)
        front.box(t - w / 2 - 1, t + w / 2 + 1, y - 1.0, y - .6, -2.6, .2, 'slate', .1, dens=2)
    # Under it: the dam.
    dam = k.slope((0, -150, -3.0), (0, -20, WALL + .4), (1, 0, 0))
    H = math.hypot(130, WALL + 3.4)
    k.cladding(dam, -X, X, 0, H, [14, 9, 18, 9, 14], [34, 24, 30, 22, 20], SKIN, .0, 3.0, gap=.35, cut=.25, dens=.9)
    for t, y, w, h in ((-14, H - 44, 8, 1.4), (18, H - 62, 10, 1.4), (-24, H - 88, 7, 1.4)):
        dam.box(t - w / 2 - .6, t + w / 2 + .6, y - .6, y + h + .6, -.9, .2, 'dark', .2, dens=2)
        dam.box(t - w / 2, t + w / 2, y, y + h, -.93, -.85, 'window', 0)
    # The knees: deep under the lower apron, nothing at the foot.
    for x in ARMS:
        tapered(k, (x, -PITCH - 1.0, WALL + 1.0), (x, -56, 14.5), 1.5, 12.6, 1.2, 'slate', up=(0, 0, 1), n=9, cut=.14)
        k.bar((x, -PITCH - 1.4, 6.5), (x, -55, 13.0), .5, .16, 'mustard', up=(0, 0, 1), cut=.03)
        for j in range(4):
            y = -PITCH - 6 - j * 9.5
            k.box((x - .80, y, 9.4 + j * 1.35), (x + .80, y + 1.6, 9.9 + j * 1.35), 'amber' if j == 0 else 'dark', 0 if j == 0 else .05)
    # Two towers of two heights, plates and ledges.
    tower(k, -X - 25, -X - .3, [(-150, 3.4, -96), (-96, 5.6, -58), (-58, 7.6, -24), (-24, 9.4, 30), (30, 7.0, 62), (62, 10.0, 104)], WALL + 10, -1, 3)
    tower(k, X + .3, X + 18, [(-150, 2.4, -84), (-84, 6.0, -40), (-40, 9.4, 16), (16, 7.0, 44), (44, 9.4, 78)], WALL + 10, -1, 4)
    for s in (-1, 1):
        # A door a man high with a landing and a rail: the ruler.
        a = s * (X + 4.5)
        k.box((a - 3.4, 5.6, 7.6), (a + 3.4, 6.0, 9.6), 'dark', .06)
        k.box((a - .6, 6.0, 9.30), (a + .6, 8.1, 9.44), 'mustard', .02)
        k.box((a - .45, 6.05, 9.27), (a + .45, 8.0, 9.32), 'dark', .02)
        k.box((a - .5, 8.3, 9.0), (a + .5, 8.42, 9.4), 'warm', 0)
        k.rail((a - 3.3, 6.0, 7.75), (a + 3.3, 6.0, 7.75), 'panel', step=1.6)


def crowd(x):
    r = random.Random(21)
    for c in BAYS:
        for i in range(r.choice((3, 4, 5, 6))):
            x.man(c + r.uniform(-3.4, 3.4), r.uniform(8.0, 10.2), math.pi * 0 + r.uniform(-.5, .5), r.choice(('stand', 'folded', 'tablet', 'stand', 'talk')))
    for i in range(9):
        x.man(r.uniform(4.5, 38), r.uniform(11.6, 12.4), r.uniform(0, 6.28), r.choice(('stand', 'tablet', 'talk', 'folded')))
    for c in (8.6, 17.8, 27.0):
        for i in range(3):
            x.man(c + r.uniform(-1.8, 1.8), 18.2 + r.uniform(-.3, .3), math.pi + r.uniform(-.4, .4), r.choice(('stand', 'folded')))
    for a in (-1, 6.5, 13, 29.5):
        x.man(a - .4, 11.2, -math.pi / 2, 'talk')
        x.man(a + .4, 11.3, math.pi / 2, 'stand')
    x.stroll([-36, 10.3], [36, 10.3], 5)
    x.stroll([36, 9.9], [-30, 9.9], 4)
    x.stroll([5, 18.3], [36, 18.3], 3)
    for c in BAYS[::2]:
        for i in range(3):
            x.man(c + r.uniform(-3, 3), r.uniform(8.2, 13.5), r.uniform(-.5, .5), r.choice(('stand', 'folded')), None, -PITCH)


def make(finish, mode):
    k, x = City('look-quay', 95, []), Extra()
    k.signs = []
    E = [(a, 1.65, z) for a in np.arange(-37, 38, 5) for z in (7.6, 9.8)] + [(a, 1.65, z) for a in (5, 10, 16, 28, 36.5) for z in (12, 18.3)]
    deckE = [(a, 1.65, z) for a in np.arange(-26, 27, 6.5) for z in (-4.5, 0, 4.5)]
    low = [(a, 1.65 - PITCH, z) for a in np.arange(-34, 35, 8.5) for z in (0, 9, 14)]
    out = [(a, y, z) for a in (-90, -40, 0, 40, 90) for y, z in ((2, -22), (-12, -40), (20, -60), (50, -110), (-60, -90))]
    k.room('apron', 16, sun=1, eyes=E + deckE, seen=700)
    apron(k)
    k.room('hall', 14, sun=1, eyes=E + deckE + low[::3], seen=900)
    hall(k, x)
    k.room('roof', 9, sun=1, eyes=E + deckE + out, seen=6000)
    arms(k)
    roof(k)
    k.room('lower', 8, sun=1, eyes=low + deckE + E[::3] + out, seen=1500)
    lower(k)
    k.room('giant', 2, sun=1, eyes=deckE[::4] + out, seen=9000)
    giant(k)
    crowd(x)
    x0, z0, x1, z1 = WELL
    x.floor(-38.5, A0 + .5, 38.5, A1 - .2)
    x.floor(HALL + .3, A1 - .3, x0 - .3, WALL - .9)
    x.floor(x1 + .3, A1 - .3, 38.5, WALL - .9)
    x.floor(x0 - .4, A1 - .3, x1 + .4, z0 - .35)
    x.floor(x0 - .4, z1 + .35, x1 + .4, WALL - .9)
    x.floor(x0 + .6, z0 + .4, x1 + .5, z0 + 1.8, -PITCH, 0)
    x.floor(x0 + .6, z1 - 1.8, x1 + .5, z1 - .4, -PITCH, 0)
    x.floor(-38.5, A0 + .5, 38.5, WALL - .9, -PITCH)
    k.group = 0
    for p in grid([-38, 0, 7, 38, 4, 10.6], 3.0, (1.15,), .4) + grid([4, 0, 11.4, 38, 4, 18.6], 3.2, (1.15,), .4) + grid([-38, 0, 7, 38, 4, 18.6], 6.5, (1.15 - PITCH,), .4):
        k.probe(p)
    # The stop itself and the platform shade the place in the bake.
    finish(k, x, 'quay', blocks=[[-31, -.6, A1 + .3, 3, 5.7, WALL]], sky=(.44, .39, .33), sun=1.6)
