"""The place a shuttle of the shift lands at: the roof of a far works.

There is no step and no stair to the door. The shuttle comes down into a pit over
a grate that lets its breath through, two piers lead to its two doors level with
its floor: one brigade goes in on one side, the other goes out on the other. The
brigade waits in its circle behind a line that burns while the shuttle lands
(docs/design/city-update/local.md, «Площадка челнока»). The metres of
look_ferry.py: y 0 its floor, x along it, the nose to +x.

    z  17  hut with the lifts, a roof over the benches
       12  the brigade's circle
       6.6 ---- line ----|pier|---- line ----
       0    grate -1.62   ferry    -> the way in, over the haze
      -6.6 --------------|pier|--------------
      -12  the way out, a row of the works' breath behind it
"""
import math
import random

import numpy as np

import look_leg
from city import COLD, City
from look_berth import rollers
from look_parts import Extra, wall_at
from look_raft import Outside
from look_rooms import citybox
from look_shell import giant
from look_train import gain, panes, pierced

PAINT = {**look_leg.PAINT, 'white': (.56, .525, .46), 'pale': (.33, .305, .265), 'cloth': (.36, .335, .29), 'concrete': (.20, .19, .17)}
XA, XB, ZA, ZB = -22.0, 13.0, -14.0, 18.0
PX, PZ, PY = (-9.6, 11.0), 6.6, -1.62           # the pit
P = 2.3                                          # half of a pier
DOOR = 3.62


def slab(k, a, b, c, d, cols, rows, mat='concrete', y=0.0):
    k.box((a, y - .60, c), (b, y - .08, d), 'dark', .02, dens=3)
    k.plates(list(np.linspace(a, b, cols + 1)), list(np.linspace(c, d, rows + 1)), y=y, mat=mat, gap=.015, deep=.07)


def deck(k, x):
    """The quay round the pit, the piers, the lines."""
    slab(k, XA, PX[0], ZA, ZB, 4, 10)
    slab(k, PX[0], XB, PZ, ZB, 8, 4)
    slab(k, PX[0], XB, ZA, -PZ, 8, 3)
    for s in (-1, 1):
        p, q = sorted((s * DOOR, s * PZ))
        k.box((-P, -.60, p), (P, -.08, q), 'dark', .03)
        k.plates([-P, 0, P], list(np.linspace(p, q, 3)), mat='plate', gap=.015, deep=.07)
        for e in (-1, 1):
            k.rail((e * (P - .06), 0, s * (DOOR + .5)), (e * (P - .06), 0, s * (PZ - .1)), kind='panel', top='orange', step=1.3)
            k.bar((e * (P - .3), -.6, s * (DOOR + .3)), (e * (P - .3), PY + .1, s * (PZ - .1)), .2, .26, 'slate', cut=.04)
        # The line that burns while it lands; a striped lip toward the pit.
        a, b = sorted((s * (PZ + .55), s * (PZ + .67)))
        k.box((PX[0], .0, a), (-P - .2, .012, b), 'amber', 0)
        k.box((P + .2, .0, a), (XB - .3, .012, b), 'amber', 0)
        k.box((-P + .1, .0, a), (P - .1, .012, b), 'green' if s > 0 else 'amber', 0)
        a, b = sorted((s * PZ, s * (PZ + .32)))
        for p0, p1 in ((PX[0], -P), (P, XB)):
            k.box((p0, .0, a), (p1, .010, b), 'hazard', 0)
        w = wall_at(k, (0, 0, s * PZ), (1, 0, 0), (0, 0, s))
        for p0, p1 in ((PX[0], -P), (P, PX[1])):
            n = max(1, round((p1 - p0) / 2.4))
            k.cladding(w, p0, p1, PY - .2, -.02, n, 1, ('slate', 'dark'), -.02, .3, gap=.04, cut=.04)
            w.box(p0 + .3, p1 - .3, -.34, -.26, -.06, -.02, 'cold', 0)
    w = wall_at(k, (PX[0], 0, 0), (0, 0, 1), (-1, 0, 0))
    k.cladding(w, -PZ, PZ, PY - .2, -.02, 5, 1, ('slate', 'dark'), -.02, .3, gap=.04, cut=.04)
    # The grate the shuttle stands on, the beams under it, the warm air of the works below.
    k.grating(PX[0], -PZ, PX[1], PZ, y=PY, along='x', pitch=.22, deep=.10, wide=.03, rib=1.2, dens=6)
    k.box((PX[0], PY - 1.6, -PZ), (PX[1], PY - 1.5, PZ), 'dark', 0, dens=3)
    for z in np.linspace(-PZ + .4, PZ - .4, 7):
        k.box((PX[0], PY - .62, z - .12), (PX[1], PY - .12, z + .12), 'dark', .02, dens=4)
    for X in (-7, -1.5, 4, 9):
        k.box((X - .10, PY - 1.45, -5.4), (X + .10, PY - 1.35, 5.4), 'warm', 0)
        k.area((X, PY - 1.3, 0), (0, 1, 0), .3, 10, 0xffb070, 90)
    # The marks one lands by.
    for a in (-8.6, 10.0):
        for s in (-1, 1):
            k.tube((a, PY, s * 5.9), (a, PY + .22, s * 5.9), .16, 'dark', n=16)
            k.tube((a, PY + .22, s * 5.9), (a, PY + .27, s * 5.9), .12, 'amber', n=16)
    for z in (-3.2, 3.2):
        k.box((PX[0] + .6, PY + .002, z - .09), (PX[1] - .4, PY + .012, z + .09), 'sand', 0)
    g = k.ground(0, '-z')
    k.word(g, 7.6, 8.0, 2.8, '3', 'ink')
    # The brigade's circle with its number, arrows to the pier.
    cx, cz, r = 0, 10.6, 2.5
    n = 28
    for i in range(n):
        a, b = 2 * math.pi * i / n + .03, 2 * math.pi * (i + 1) / n - .03
        k.sheet([[(cx + (r + .10) * math.cos(b), .008, cz + (r + .10) * math.sin(b)), (cx + (r + .10) * math.cos(a), .008, cz + (r + .10) * math.sin(a))], [(cx + r * math.cos(b), .008, cz + r * math.sin(b)), (cx + r * math.cos(a), .008, cz + r * math.sin(a))]], 'mustard')
    k.word(k.ground(0, '-z'), 0, -11.3, 1.5, '14', 'mustard')
    for j in range(2):
        k.chevron(k.ground(0, '-z'), 0, -7.95 + j * .4, .5, 'ink')


def freight(k):
    """Astern: rollers level with the shuttle's hold, a box ready to go, a scale."""
    for z in (-1.31, 1.31):
        rollers(k, -15.4, -9.3, z - 1.2, z + 1.2, .02, along='x', legs=-.05)
    citybox(k, -13.6, 1.31, 'rust', 27, 'ПУСТОЙ', y0=.09, faces=(1, -1))
    k.box((-16.2, 0, -2.8), (-15.6, 1.1, 2.8), 'slate', .05)
    k.box((-15.62, .7, -2.6), (-15.56, .95, 2.6), 'hazard', 0)
    for s in (-1, 1):
        k.bollard(-9.9, s * 3.1, h=1.0)
    k.box((-14.8, 0, 3.2), (-13.2, .95, 3.9), 'slate', .03)
    k.box((-14.85, .95, 3.15), (-13.15, 1.0, 3.95), 'steel', .012)
    k.box((-14.5, 1.0, 3.6), (-13.8, 1.42, 3.66), 'dark', .02)
    k.box((-14.46, 1.04, 3.585), (-13.84, 1.38, 3.60), 'cyan', 0)


def hut(k, x):
    """Where the brigade comes from: two lifts and a stair in a light house, benches under one roof with it."""
    Z0, Z1, Y = 13.6, 17.4, 3.0
    A, B = -8.6, 2.2
    w = wall_at(k, (0, 0, Z0), (1, 0, 0), (0, 0, 1))
    pierced(k, w, A, B, 0, Y, [(-7.6, -5.8, 0, 2.16), (-5.0, -3.2, 0, 2.16), (-2.0, 1.2, .9, 2.3)], .0, .30, 'white', .22, 'dark')
    panes(x, w, [(-2.0, 1.2, .9, 2.3)], .15)
    for t in (-6.7, -4.1):
        w.box(t - .9, t + .9, 0, 2.16, .16, .24, 'slate', .02)
        w.box(t - .02, t + .02, .1, 2.1, .13, .17, 'dark', .0)
        w.box(t - .30, t - .06, .9, 1.35, .13, .17, 'orange', .01)
        w.box(t - .9, t + .9, 2.12, 2.15, .02, .12, 'cold', 0)
    w.box(-7.6, -3.2, 2.34, 2.74, -.05, .02, 'soot', .015)
    k.word(w, -5.4, 2.43, .20, 'ПЛАВКА 3', 'warm', -.058)
    k.box((A, 0, Z0 + .32), (-2.2, Y, Z1), 'cloth', .05)
    k.box((-2.2, 0, Z1 - .4), (B, Y, Z1), 'cloth', .05)
    k.box((B - .3, 0, Z0 + .3), (B, Y, Z1), 'cloth', .05)
    k.box((-2.1, 0, 16.0), (1.8, .9, 16.6), 'teal', .04)
    k.box((-2.1, 2.7, 14.2), (1.8, 2.76, 14.3), 'warm', 0)
    k.spot((-.2, 2.6, 15), (-.2, 0, 15), 0xffd9a0, 40, angle=150, soft=.9, radius=.3, air=.2)
    # One thin roof over the house and the benches.
    k.box((A - .4, Y, Z0 - 2.6), (9.4, Y + .26, Z1 + .3), 'white', .06)
    k.box((A - .2, Y - .05, Z0 - 2.4), (9.2, Y, Z0 - .1), 'pale', .02)
    g = k.ground(Y + .32, '-z')
    k.cladding(g, 2.6, 9.2, -Z1 - .1, -Z0 + 2.4, [2, 3], [3, 2, 3], ('cloth', 'white', 'pale', 'white'), .0, .10, gap=.05, cut=.03)
    k.cladding(g, A - .2, 2.4, -Z0 - .1, -Z0 + 2.4, [3, 2, 3], 1, ('white', 'cloth', 'white'), .0, .10, gap=.05, cut=.03)
    k.box((2.42, Y + .2, Z0 - 2.4), (2.58, Y + .52, Z1 + .1), 'dark', .02)
    # The back of the house: ribs, slats, one long slit of light.
    v = wall_at(k, (0, 0, Z1), (1, 0, 0), (0, 0, -1))
    for t in np.linspace(A + .3, B - .3, 6):
        v.box(t - .14, t + .14, 0, Y, -.22, .1, 'dark', .04)
    for a, b in ((A + .6, A + 2.4), (A + 4.8, A + 6.6)):
        k.louvre(v, a, b, .4, 1.9, d=-.10, deep=.10, pitch=.16, rim='dark')
    v.box(A + .6, B - .6, 2.30, 2.46, -.06, .02, 'warm', 0)
    k.box((A - .3, Y + .26, Z0 + .3), (B - .2, Y + 1.2, Z1), 'slate', .10)
    k.louvre(wall_at(k, (0, 0, Z0 + .3), (1, 0, 0), (0, 0, 1)), -8.0, 1.2, Y + .38, Y + 1.05, d=-.06, deep=.1, pitch=.14, rim='dark')
    for a, b in ((-8.2, -5.0), (-4.4, -1.2), (2.6, 5.4), (5.9, 8.7)):
        k.box((a, Y - .085, Z0 - 1.35), (b, Y - .045, Z0 - 1.25), 'cold', 0)
        k.spot(((a + b) / 2, Y - .12, Z0 - 1.3), ((a + b) / 2, 0, Z0 - 1.5), 0xe6eef2, 20, angle=145, soft=.9, radius=.25, air=.2)
    for X in (3.0, 6.1, 9.0):
        k.box((X - .09, 0, 16.9), (X + .09, Y, 17.1), 'dark', .02)
        k.box((X - .08, 0, Z0 - 2.3), (X + .08, Y, Z0 - 2.14), 'white', .02)
    v = wall_at(k, (0, 0, 16.9), (1, 0, 0), (0, 0, 1))
    k.shells(v, 3.2, 8.8, 9, deep=.56, mat='teal', frame='steel')
    v.box(3.1, 8.9, 0, 1.0, .02, .12, 'white', .025)
    x.pane(v.p(3.2, 1.0, .07), v.p(8.8, 1.0, .07), v.p(8.8, 2.4, .07), v.p(3.2, 2.4, .07))
    v.box(3.1, 8.9, 2.4, 2.5, .0, .14, 'white', .02)
    k.box((4.4, .0, 14.9), (7.2, .42, 15.3), 'wood', .03)
    # The board: which works, in how many minutes, what is next.
    b = wall_at(k, (-5.3, 0, 8.25), (1, 0, 0), (0, 0, -1))
    for t in (-1.35, 1.35):
        b.box(t - .06, t + .06, 0, 2.95, .02, .14, 'dark', .02)
    b.box(-1.5, 1.5, 1.72, 2.86, .0, .12, 'dark', .04)
    b.box(-1.42, 1.42, 1.80, 2.78, -.015, .02, 'soot', 0)
    k.word(b, 0, 2.44, .22, 'ПЛАВКА 3', 'warm', -.022)
    k.word(b, 0, 2.12, .20, 'САДИТЕСЬ', 'green', -.022)
    k.word(b, 0, 1.88, .13, 'СЛЕДУЮЩИЙ ЧЕРЕЗ 25 МИН', 'pale', -.022)


def edges(k, x):
    """What keeps one from the edge and from the wind; the works' own things on the way out."""
    k.rail((XB - .2, 0, PZ + .6), (XB - .2, 0, ZB - .2), kind='panel', top='orange')
    k.rail((XB - .2, 0, -PZ - .6), (XB - .2, 0, ZA + .2), kind='panel', top='orange')
    k.rail((XA + 7, 0, ZA + .2), (XB - .2, 0, ZA + .2), kind='panel', top='orange')
    k.rail((9.6, 0, ZB - .2), (XB - .2, 0, ZB - .2), kind='panel', top='orange')
    for X in (PX[0] + .3, -P - .4, P + .4, 10.6):
        for s in (-1, 1):
            k.box((X - .07, 0, s * (PZ + .95) - .07), (X + .07, 1.05, s * (PZ + .95) + .07), 'dark', .02)
            k.box((X - .075, .85, s * (PZ + .95) - .075), (X + .075, .98, s * (PZ + .95) + .075), 'amber', 0)
    for X, z in ((-11.8, 9.6), (11.4, 9.0), (-11.8, -9.6), (11.4, -9.0)):
        k.tube((X, 0, z), (X, 5.4, z), .09, 'dark', n=14)
        k.box((X - .5, 5.3, z - .12), (X + .5, 5.46, z + .12), 'dark', .03)
        k.box((X - .44, 5.27, z - .09), (X + .44, 5.31, z + .09), 'cold', 0)
        k.spot((X, 5.2, z), (X * .8, 0, z * .8), COLD, 120, angle=120, soft=.8, radius=.3, air=.3)
    # The way out on the far side: a door in a dark house, lockers, a drinking tap.
    k.box((-6.0, 0, -13.6), (3.0, 3.1, -11.2), 'slate', .06)
    w = wall_at(k, (0, 0, -11.2), (1, 0, 0), (0, 0, -1))
    w.box(-2.4, .4, 0, 2.3, -.12, .02, 'white', .06)
    w.box(-2.2, .2, 0, 2.16, -.14, -.05, 'slate', .02)
    w.box(-1.04, -.96, .1, 2.1, -.16, -.12, 'orange', .01)
    w.box(-2.2, .2, 2.40, 2.78, -.06, .02, 'soot', .015)
    k.word(w, -1.0, 2.49, .19, 'ВЫХОД', 'cyan', -.066)
    k.louvre(w, 1.0, 2.7, .4, 2.6, d=-.06, deep=.1, pitch=.16, rim='dark')
    k.goods(w, -5.8, -2.8, (.4, 1.0, 1.6, 2.2), -.4, .0, mats=('teal', 'pale', 'slate'), wide=(.4, .5), high=(.42, .46), gap=(.02, .05))
    k.area(w.p(-1, 2.3, -.4), (0, -1, 0), 2.2, .2, 0xe6f0f4, 8)


def works(k):
    """The works under and beside it: three furnaces' heads with a line of fire each, chimneys, mains; the body goes down into the haze."""
    for i, z in enumerate((-9.5, 0.5, 10.5)):
        X0, X1, y = XA - 11.0, XA - .6, 8.5 + (i % 2) * 2.4
        k.box((X0, -8, z - 3.9), (X1, y - 2.2, z + 3.9), ('cloth', 'pale', 'cloth')[i], .20, dens=4)
        k.box((X0 + .8, y - 2.2, z - 3.1), (X1 - .8, y, z + 3.1), 'slate', .30, dens=4)
        w = Outside(wall_at(k, (X1, 0, 0), (0, 0, 1), (1, 0, 0)))
        w.box(z - 2.9, z + 2.9, 3.0, 4.6, -.10, .02, 'dark', .05)
        for j in range(3):
            w.box(z - 2.5, z + 2.5, 3.25 + j * .42, 3.38 + j * .42, -.13, -.09, 'furnace', 0)
        for t in (-3.2, 0, 3.2):
            w.box(z + t - .18, z + t + .18, 0, y - 2.3, -.24, .02, 'dark', .04)
        k.area((X1 + .3, 3.8, z), (1, -.2, 0), 5, 1.4, 0xff7a2c, 60)
        for o in (-1.5, 1.5):
            k.tube(((X0 + X1) / 2 + o, y - .2, z), ((X0 + X1) / 2 + o, y + 9 - abs(o) * i, z), .85, 'cloth', n=24, dens=4)
            k.tube(((X0 + X1) / 2 + o, y + 6.4, z), ((X0 + X1) / 2 + o, y + 7.0, z), 1.0, 'dark', n=24, dens=4)
        if i < 2:
            for d, m in ((.5, 'rust'), (1.4, 'steel')):
                k.tube((X1 - 2.5, 1 + d * 2, z + 3.7), (X1 - 2.5, 1 + d * 2, z + 6.3), .34, m, n=16, dens=6)
    for X, z, w_, l, h, m in ((-17.5, 15.2, 4.6, 3.6, 2.4, 'slate'), (-18.4, -11.4, 4.4, 3.4, 2.9, 'cloth'), (-13.2, -11.8, 3.4, 2.8, 1.8, 'slate'), (-19.6, 5.6, 2.2, 4.4, 1.6, 'pale')):
        k.box((X - w_ / 2, 0, z - l / 2), (X + w_ / 2, h, z + l / 2), m, .10)
        k.box((X - w_ / 2 - .06, h * .55, z - l / 2 - .06), (X + w_ / 2 + .06, h * .7, z + l / 2 + .06), 'dark', .02)
        k.box((X - .1, h, z - .1), (X + .1, h + .4, z + .1), 'amber', 0)
    for z, q, m in ((ZB - .6, .24, 'rust'), (ZB - 1.2, .15, 'steel')):
        k.tube((XA, .5, z), (-9.4, .5, z), q, m, n=14)
    giant(k, XA - 11.4, XB + .2, ZA, ZB, [(-.75, -66, .5), (-66, -170, 3.2), (-170, -430, 7.0)], seed=7, warm=True, lid=False)


def crowd(x):
    r = random.Random(5)
    # The brigade in its circle, the elder with the list at the line.
    for i in range(15):
        a = 2 * math.pi * (i + .5) / 15
        if 3.9 < a < 5.4:                                   # open toward the pier
            continue
        q = 1.75 + r.uniform(-.3, .35)
        x.man(q * math.cos(a), 10.6 + q * math.sin(a), math.atan2(math.cos(a), -math.sin(a)) + r.uniform(-.3, .3), r.choice(('stand', 'talk', 'folded', 'stand')))
    x.man(-1.7, 7.75, .7, 'tablet')
    x.man(.5, 6.9, math.pi, 'stand')
    x.man(-.5, 5.4, math.pi, 'stand')
    x.man(.7, -7.3, 3.0, 'stand')
    x.man(-1.4, -9.0, 3.2, 'stand')
    x.man(-14.0, 4.5, 3.1, 'tablet')
    for i in (1, 2, 6):
        x.man(3.2 + 5.6 * (i + .5) / 9, 16.9 - .31, math.pi, 'sit')


def floors(x):
    for s in (-1, 1):
        a, b = sorted((s * 3.4, s * (PZ + .3)))
        x.floor(-P + .35, a, P - .35, b)
    x.floor(PX[0] + .2, PZ + .3, XB - .6, 12.9)
    x.floor(-8.4, 12.8, 2.4, 13.35)
    x.floor(2.3, 12.8, 9.4, 16.1)
    x.floor(9.2, 12.8, XB - .6, ZB - .6)
    x.floor(PX[0] + .2, -10.8, XB - .6, -PZ - .3)
    x.floor(-12.6, -10.4, PX[0] + .3, -3.4)
    x.floor(-12.6, 4.2, PX[0] + .3, 12.9)
    x.floor(-19.5, 6.0, -12.5, 12.9)


def make(finish, mode):
    k, x = City('look-pad', 211, [], paint=PAINT), Extra()
    k.signs = []
    walk = [(a, 1.65, z) for a in (-12, -8, -4, 0, 4, 8, 12) for z in (8, 11.6, -8.5)] + [(5, 1.65, 14), (0, 1.65, 5), (0, 1.65, -5), (0, 1.65, 0)]
    near = [(a, y, z) for a in (-14, 0, 18) for y in (4, 12) for z in (-24, 0, 26)] + [(24, y, z) for y in (-4, 3) for z in (-10, 10)]
    far = [(a, y, z) for a in (-90, 0, 90) for y in (-150, -50, 25) for z in (-100, 100)]
    k.room('deck', 9, sun=1, eyes=walk + near, seen=2500)
    deck(k, x)
    k.room('hut', 12, sun=1, eyes=walk + near, seen=1200)
    hut(k, x)
    k.room('freight', 11, sun=1, eyes=walk + near, seen=900)
    freight(k)
    k.room('edges', 10, sun=1, eyes=walk + near, seen=1200)
    edges(k, x)
    gain(k, 0, 0, 1.2)
    k.room('works', 4, sun=1, eyes=near + far + walk[::3], seen=20000)
    works(k)
    crowd(x)
    floors(x)
    k.group = 0
    for a in (-12, -6, 0, 6, 11):
        for z in (-8.5, 0, 8, 12):
            k.probe((a, 1.15, z))
    finish(k, x, 'pad')
