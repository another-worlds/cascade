"""The shuttle of a shift: a brigade of forty flies to a far works, two boxes behind them.

The schemes say what stands where and why (docs/design/city-update/local.md): 16
x 7 m inside, doors of three metres on both sides, the brigade sits in rows, two
boxes of the city astern. The same law as in the train and the car: one dark
gate in the middle, light parts before and behind it. Samples: the Orison Transit
Shuttle for the light shell over a dark belly, the Genesis Starliner for the blunt
nose, the Valkyrie for the seats (docs/design/city-update/local-look.md).

    x  -9       -5        -2   2        5      9.3      z  -5.5   -3.5  0  3.5   5.5
       | boxes | seats  | gate | seats | pilot \\             ____/------\\____
       |  ___lift___    |      |  _lift_       /            <__|  | rows |  |__>
                                                             lift \\_belly_/ lift
"""
import math
import random

import numpy as np

import look_leg
from city import City
from look_parts import Extra, wall_at
from look_raft import Outside
from look_rooms import citybox, facet, lamp
from look_shell import edge, field, out, part, plate, strip, under
from look_train import gain, panes, pierced

PAINT = {**look_leg.PAINT, 'white': (.60, .565, .50), 'pale': (.36, .335, .295), 'cloth': (.42, .39, .335)}
G = 1.92                             # half of the gate
IN, H = 3.08, 2.24                   # the inner side, the ceiling
DW, DH = 1.50, 2.10                  # half of the door, its height
FACE = 3.56                          # the face of the gate
# The body at a place x: the roof's edge, the knee, the foot of the side, the keel, as (z, y).
BODY = {-8.5: ((1.95, 2.55), (3.15, 1.85), (3.25, -.10), (2.2, -.95)), -5.2: ((2.15, 2.92), (3.42, 2.05), (3.50, -.15), (2.4, -1.30)),
        -G: ((2.15, 2.92), (3.42, 2.05), (3.50, -.15), (2.4, -1.30)), G: ((2.15, 2.92), (3.42, 2.05), (3.50, -.15), (2.4, -1.30)),
        5.0: ((2.05, 2.88), (3.30, 2.00), (3.38, -.15), (2.3, -1.28)), 6.5: ((1.70, 2.52), (2.80, 1.78), (2.92, -.12), (1.95, -1.15)),
        8.3: ((1.25, 1.72), (2.05, 1.25), (2.15, -.05), (1.40, -.88)), 9.35: ((.85, 1.02), (1.40, .80), (1.45, .08), (.95, -.48))}
HEART = (0, .8, 0)
AWAY = 40.0
# The shoulders (x, y, z): their root on the body, their outer edge.
WING = {1: ((G + .16, 2.00, 3.40), (6.7, 1.70, 2.80), (5.35, 1.02, 4.85), (G + .55, .98, 5.45)),
        -1: ((-G - .16, 2.00, 3.40), (-8.3, 1.86, 3.18), (-8.9, 1.10, 4.75), (-G - .55, .98, 5.45))}


def quad(x0, x1, i, s):
    """The face number i (0: roof slope, 1: side, 2: belly slope) between two places."""
    a, b = BODY[x0], BODY[x1]
    return [np.array(p, float) for p in ((x0, a[i + 1][1], s * a[i + 1][0]), (x1, b[i + 1][1], s * b[i + 1][0]), (x1, b[i][1], s * b[i][0]), (x0, a[i][1], s * a[i][0]))]


def flat(x0, x1, i):
    """The roof (i 0) or the keel (i 3) between two places."""
    a, b = BODY[x0][i], BODY[x1][i]
    return [np.array(p, float) for p in ((x0, a[1], a[0]), (x1, b[1], b[0]), (x1, b[1], -b[0]), (x0, a[1], -a[0]))]


def hull(k, x):
    """The light body: long plates, few and big, over a dark skin; under the sides it is all dark."""
    for x0, x1 in ((-8.5, -5.2), (-5.2, -G), (G, 5.0), (5.0, 6.5), (6.5, 8.3), (8.3, 9.35)):
        c = ((x0 + x1) / 2, .8, 0)
        glass = (x0, x1) == (6.5, 8.3)
        Q = flat(x0, x1, 0)
        if not glass:
            under(k, Q, c, dens=6)
            if abs(x0) < 5.1 and abs(x1) < 5.3:
                field(k, Q, c, 1, [2, 3, 2], ('white', 'cloth', 'white'), (.10, .05, .10), gap=.01, cut=.03)
            else:
                field(k, Q, c, 1 if x1 > 5 else [2, 3], 1, ('white', 'cloth'), (.10, .07), gap=.01, cut=.03)
        for s in (-1, 1):
            for i in (0, 1, 2):
                Q = quad(x0, x1, i, s)
                if glass and i == 0:
                    continue
                low = i == 2
                if i == 1 and (x0, x1) in ((-5.2, -G), (G, 5.0)):
                    slit(k, x, Q, c, s, x0, x1)
                    continue
                under(k, Q, c, dens=6, back='wall' if x0 >= 5 else 'dark')
                if low:
                    field(k, Q, c, 2 if x1 - x0 > 2 else 1, [2, 1], ('slate', 'dark', 'slate', 'slate'), (.09, .05, .12, .06), gap=.03, cut=.04, dens=10)
                elif i == 1:
                    P = part(Q, 0, 1, .16, 1)
                    field(k, P, c, 1, [1, 2.2] if x0 > 0 else 1, 'white', (.10,), gap=.01, cut=.035)
                    strip(k, part(Q, .0, 1, .085, .145), c, 'orange', .06)
                    plate(k, part(Q, 0, 1, 0, .07), c, 0, .07, 'slate', .01, .02)
                else:
                    field(k, Q, c, 1, 1, 'white', (.11,), gap=.01, cut=.035)
        # The keel: dark plates, a gutter, the skids.
        Q = flat(x0, x1, 3)
        under(k, Q, c, dens=6)
        field(k, Q, c, 2 if x1 - x0 > 2 else 1, [1, 2, 1], ('slate', 'dark'), (.06, .12, .05), gap=.03, cut=.04, dens=9)
    # The windscreen: three panes in a dark frame, a brow over them.
    P, L = BODY[6.5], BODY[8.3]
    top = flat(6.5, 8.3, 0)
    x.pane(*[tuple(p) for p in part(top, .03, .97, .03, .97)])
    for s in (-1, 1):
        x.pane(*[tuple(p) for p in part(quad(6.5, 8.3, 0, s), .03, .97, .03, .97)])
        for a, b, w in (((6.5, P[0][1], s * P[0][0]), (8.3, L[0][1], s * L[0][0]), .13), ((6.5, P[1][1], s * P[1][0]), (8.3, L[1][1], s * L[1][0]), .16)):
            edge(k, a, b, w, .12, 'dark', (7.4, .8, 0), cut=.025, more=.03)
        edge(k, (6.5, P[0][1], s * P[0][0]), (6.5, P[1][1], s * P[1][0]), .20, .16, 'white', (7.4, .5, 0), cut=.03, more=.03)
        edge(k, (8.3, L[0][1], s * L[0][0]), (8.3, L[1][1], s * L[1][0]), .20, .12, 'dark', (7.4, .5, 0), cut=.03, more=.03)
    k.bar((6.5, P[0][1] + .03, -P[0][0]), (6.5, P[0][1] + .03, P[0][0]), .34, .16, 'white', cut=.05, more=.06)
    k.bar((8.3, L[0][1], -L[0][0]), (8.3, L[0][1], L[0][0]), .22, .12, 'dark', cut=.03, more=.03)
    # Under the chin: what sees in the smog; on the shoulders of the nose small hatches.
    k.ball((7.9, -1.02, 0), .26, 'dark', n=18)
    k.box((7.5, -1.02, -.34), (8.3, -.86, .34), 'dark', .05)
    for s in (-1, 1):
        Q = quad(5.0, 6.5, 1, s)
        plate(k, part(Q, .30, .70, .50, .84), (5.7, .8, 0), .10, .125, 'cloth', .0, .015)
        plate(k, part(Q, .76, .90, .60, .74), (5.7, .8, 0), .10, .12, 'dark', .0, .01)
        plate(k, part(quad(6.5, 8.3, 1, s), .12, .30, .42, .66), (7.4, .8, 0), .10, .12, 'dark', .0, .01)
    # The blunt face: two deep lamps, the number once.
    B = BODY[9.35]
    X = 9.35
    P = [np.array((X, y, z)) for z, y in ((-B[2][0], B[2][1]), (B[2][0], B[2][1]), (B[1][0], B[1][1]), (-B[1][0], B[1][1]))]
    c = (6, .4, 0)
    under(k, P, c, dens=9)
    field(k, P, c, 1, [1, 2.4], ('slate', 'white'), (.05, .09), cut=.04)
    T = [np.array((X, y, z)) for z, y in ((-B[1][0], B[1][1]), (B[1][0], B[1][1]), (B[0][0], B[0][1]), (-B[0][0], B[0][1]))]
    under(k, T, c, dens=9)
    plate(k, T, c, 0, .09, 'white', .01, .04)
    D = [np.array((X, y, z)) for z, y in ((-B[3][0], B[3][1]), (B[3][0], B[3][1]), (B[2][0], B[2][1]), (-B[2][0], B[2][1]))]
    under(k, D, c, dens=9)
    plate(k, D, c, 0, .06, 'slate', .02, .04)
    w = Outside(wall_at(k, (X, 0, 0), (0, 0, 1), (1, 0, 0)))
    k.word(w, 0, .42, .30, '31', 'slate', -.098)
    for s in (-1, 1):
        w.box(s * 1.02 - .26, s * 1.02 + .26, .44, .66, -.12, .02, 'dark', .03)
        w.box(s * 1.02 - .20, s * 1.02 + .20, .49, .61, -.135, -.10, 'cold', 0)
    k.box((9.30, -.02, -1.35), (9.50, .05, 1.35), 'orange', .02)


def slit(k, x, Q, c, s, x0, x1):
    """The side of a room with seats: closed, but for one long low window over the heads."""
    a, b = (x0 + .35, x1 - .15) if x0 < 0 else (x0 + .15, x1 - .35)
    zs = 3.42
    w = wall_at(k, (0, 0, s * IN), (1, 0, 0), (0, 0, s))
    hole = [(a, b, 1.42, 1.90)]
    pierced(k, w, x0, x1, -.0, 2.12, hole, .0, .12, 'pale', .12, 'dark')
    panes(x, w, hole, .20)
    A, B, C, D = Q
    L = x1 - x0
    v = lambda y: (y + .15) / (2.05 + .15)  # noqa: E731
    u0, u1 = (a - x0) / L, (b - x0) / L
    for q in (part(Q, 0, 1, 0, v(1.36)), part(Q, 0, 1, v(1.96), 1), part(Q, 0, u0, v(1.36), v(1.96)), part(Q, u1, 1, v(1.36), v(1.96))):
        under(k, q, c, dens=6)
    plate(k, part(Q, 0, 1, .16, v(1.36)), c, 0, .10, 'white', .008, .035)
    plate(k, part(Q, 0, 1, v(1.96), 1), c, 0, .10, 'white', .012, .03)
    plate(k, part(Q, 0, u0, v(1.36), v(1.96)), c, 0, .10, 'white', .004, .02)
    plate(k, part(Q, u1, 1, v(1.36), v(1.96)), c, 0, .10, 'white', .004, .02)
    strip(k, part(Q, .0, 1, .085, .145), c, 'orange', .06)
    plate(k, part(Q, 0, 1, 0, .07), c, 0, .07, 'slate', .01, .02)
    W = Outside(wall_at(k, (0, 0, s * zs), (1, 0, 0), (0, 0, s)))
    for p, q in ((1.36, 1.42), (1.90, 1.96)):
        W.box(a - .02, b + .02, p, q, -.14, .30, 'dark', .015)
    for t in (a, b):
        W.box(t - .04, t + .04, 1.38, 1.94, -.14, .30, 'dark', .015)


def shoulder(k, e, s):
    """A shoulder of the shell with a lifting pod under it: light above, dark below, a cut through which the pod breathes."""
    A, B, C, D = [np.array((p[0], p[1], s * p[2]), float) for p in WING[e]]
    c = (e * 4.4, .2, s * 3.6)
    dn = lambda p, y: np.array((p[0], y, p[2]))  # noqa: E731
    a, b, cc, d = dn(A, .55), dn(B, .62), dn(C, .60), dn(D, .55)
    T = [D, C, B, A]
    under(k, T, c, dens=6)
    # The upper side: a big plate at the root, a smaller one outside, between them the dark cut.
    plate(k, part(T, 0, 1, .60, 1), c, 0, .10, 'white', .009, .035)
    plate(k, part(T, .0, .30, 0, .58), c, 0, .10, 'white', .009, .035)
    plate(k, part(T, .72, 1, 0, .58), c, 0, .10, 'cloth' if e > 0 else 'white', .009, .035)
    plate(k, part(T, .30, .72, .0, .16), c, 0, .10, 'white', .01, .03)
    P = part(T, .31, .71, .18, .57)
    n = out(P, c)
    for i in range(7):
        q = part(P, .03, .97, (i + .15) / 7, (i + .62) / 7)
        plate(k, q, c, .0, .05, 'slate', .0, .01, 12)
    # The edge: thin and light, a line of lamps along it, a red one on its corner.
    for p, q, r, t, cols in ((d, cc, C, D, 2), (cc, b, B, C, 1)):
        Q = [p, q, r, t]
        under(k, Q, c, dens=8)
        field(k, Q, c, cols, 1, 'white', (.07,), cut=.03)
    Q = [a, d, D, A]
    under(k, Q, c, dens=8)
    field(k, Q, c, 1, 1, 'slate', (.05,), cut=.03)
    strip(k, part(Q, .30, .90, .40, .62), c, 'cold', .07)
    under(k, [a, b, cc, d], c, 'dark', .06, dens=8)
    k.box((D[0] + e * .15 - .16, .70, s * 5.50), (D[0] + e * .15 + .16, .80, s * 5.56), 'red', 0)
    # The pod: a dark drum in a frame, its mouth down.
    X, Z = e * 3.95, s * 4.35
    if e < 0:
        X = -5.6
    k.box((X - 1.25, -.10, Z - .62), (X + 1.25, .64, Z + .62), 'slate', .16)
    k.tube((X, -.42, Z), (X, .10, Z), .66, 'dark', n=28, r2=.56)
    k.tube((X, -.44, Z), (X, -.38, Z), .56, 'soot', n=28)
    k.tube((X, -.455, Z), (X, -.43, Z), .44, 'cyan', n=28)
    for i in range(3):
        k.box((X - .55, -.50, Z - .30 + i * .30 - .02), (X + .55, -.40, Z - .30 + i * .30 + .02), 'dark', .005)
    for o in (-1, 1):
        k.tube((X + o * 1.05, .1, Z - s * .5), (X + o * 1.05, .3, Z - s * 1.1), .09, 'steel', n=10)
        k.box((X + o * 1.28 - .05, .02, Z - .40), (X + o * 1.28 + .05, .50, Z + .40), 'dark', .02)
    if e < 0:
        # The engines that push: two mouths in a dark block at the stern.
        k.box((-9.25, .50, min(s * 3.42, s * 4.72)), (-7.7, 1.42, max(s * 3.42, s * 4.72)), 'dark', .12)
        for z in (3.76, 4.38):
            k.tube((-9.52, .96, s * z), (-9.1, .96, s * z), .30, 'slate', n=24, r2=.27)
            k.tube((-9.54, .96, s * z), (-9.50, .96, s * z), .25, 'soot', n=24)
            k.tube((-9.55, .96, s * z), (-9.53, .96, s * z), .19, 'cyan', n=24)


def gate(k, x):
    """The dark hoop: two wide doors, one board, the air and the wires in its head."""
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * IN), (1, 0, 0), (0, 0, s))
        W = Outside(w)
        D = FACE - IN
        for e in (-1, 1):
            p, q = sorted((e * 1.56, e * G))
            m = (p + q) / 2
            w.box(p, q, -.35, 2.40, .02, D + .06, 'slate', .10)
            k.bar((m, 2.30, s * (FACE - .20)), (m, 3.06, s * 2.10), q - p, .50, 'slate', up=(0, .8, s * .5), cut=.08, more=.08)
            k.bar((m, -.25, s * (FACE - .20)), (m, -1.38, s * 2.35), q - p, .46, 'slate', up=(0, -.6, s * .7), cut=.08, more=.06)
            w.box(*sorted((e * 1.515, e * 1.555)), 0, DH, .16, D - .05, 'cold', 0)
            w.tube((e * 1.40, .9, -.06), (e * 1.40, 1.8, -.06), .018, 'orange', n=10)
        w.box(-1.56, 1.56, DH, 2.20, .0, D - .02, 'dark', .02)
        w.box(-1.3, 1.3, DH - .03, DH, .18, .34, 'cold', 0)
        w.box(-1.56, 1.56, 2.20, 2.66, .02, D + .02, 'dark', .05)
        W.box(-1.46, 1.46, 2.26, 2.60, -D - .05, -D + .05, 'soot', .02)
        r = W.right
        a, b = sorted((r * -1.40, r * -.78))
        W.box(a, b, 2.29, 2.57, -D - .07, -D - .03, 'orange', .04)
        k.word(W, r * -1.09, 2.335, .19, '31', 'soot', -D - .076)
        k.word(W, r * .36, 2.345, .165, 'ПЛАВКА 3', 'warm', -D - .057)
        w.box(-1.56, 1.56, -.35, -.02, .02, D + .02, 'dark', .04)
        w.box(-1.5, 1.5, -.07, .0, D - .02, D + .05, 'steel', .01)
        h = k.slope((0, 2.64, s * (FACE - .04)), (0, 3.10, s * 2.05), (1, 0, 0))
        L = math.hypot(.46, FACE - .04 - 2.05)
        h.box(-1.57, 1.57, .0, L, .0, .14, 'slate', .04)
        k.louvre(Outside(h), -1.3, 1.3, .35, L - .3, d=-.19, deep=.08, pitch=.15, rim='dark')
        g = k.slope((0, -1.36, s * 2.36), (0, -.33, s * (FACE - .06)), (1, 0, 0))
        g.box(-1.6, 1.6, .0, 1.5, .02, .16, 'dark', .04)
        k.area(w.p(0, 2.05, .5), (0, -1, 0), 2.6, .2, 0xe6f0f4, 6)
    k.box((-G, 2.98, -2.12), (G, 3.16, 2.12), 'slate', .06)
    k.box((-1.2, 3.12, -.9), (1.2, 3.34, .9), 'dark', .06)
    k.box((-.10, 3.3, -.10), (.10, 3.75, .10), 'dark', .02)
    k.box((-.12, 3.75, -.12), (.12, 3.86, .12), 'red', 0)
    k.box((-G, -1.42, -2.4), (G, -1.28, 2.4), 'dark', .05)
    k.box((-.8, -1.46, -.5), (.8, -1.41, .5), 'cold', 0)
    # Skids: two dark beams on short legs, they stand on the grate of the pad.
    for s in (-1, 1):
        k.box((-4.6, -1.62, s * 1.75 - .16), (5.0, -1.46, s * 1.75 + .16), 'dark', .04)
        for X in (-3.8, 0, 4.0):
            k.box((X - .22, -1.5, s * 1.75 - .12), (X + .22, -1.2, s * 1.75 + .12), 'steel', .03)


def seats(k, w, t0, t1, busy):
    """Five places of the brigade: a shell, a head rest, a hoop that comes down over the shoulders with one bright grip."""
    k.shells(w, t0, t1, 5, deep=.54, mat='teal', frame='steel')
    n = 5
    for i in range(n):
        t = t0 + (t1 - t0) * (i + .5) / n
        w.box(t - .17, t + .17, 1.02, 1.32, -.12, -.01, 'slate', .04)
        for o in (-.19, .19):
            if i in busy:
                P = [(t + o, 1.30, -.06), (t + o, 1.36, -.24), (t + o * .9, 1.20, -.42), (t + o * .7, .86, -.45)]
            else:
                P = [(t + o, 1.30, -.06), (t + o, 1.62, -.18), (t + o * .9, 1.92, -.30), (t + o * .7, 2.02, -.52)]
            for p, q in zip(P, P[1:]):
                w.tube(p, q, .022, 'dark', n=8)
        a, y, d = P[-1][0], P[-1][1], P[-1][2]
        w.box(t - .15, t + .15, y - .03, y + .03, d - .04, d + .03, 'orange', .015)


def cabin(k, x):
    """Inside: rows that face each other, a free place between the two doors, light lines over the aisles."""
    BUSY = {(1, 1): (0, 1, 3), (1, -1): (1, 2, 4), (-1, 1): (0, 2, 3), (-1, -1): (1, 4)}
    k.box((-5.0, -.30, -IN), (5.0, -.05, IN), 'dark', .01)
    for a, b in ((-5.0, -G), (G, 5.0)):
        k.box((a, -.05, -IN), (b, 0, IN), 'plate', .008)
    k.box((-G, -.05, -FACE + .05), (G, 0, FACE - .05), 'plate', .008)
    for s in (-1, 1):
        k.box((-1.5, .0, s * 2.72 - .03), (1.5, .010, s * 2.72 + .03), 'sand', 0)
        for a, b in ((-4.9, -2.0), (2.0, 4.9)):
            k.box((a, .0, s * 1.55 - .45), (b, .010, s * 1.55 + .45), 'rubber', .003)
    for e in (-1, 1):
        a, b = sorted((e * 1.98, e * 4.82))
        for s in (-1, 1):
            w = wall_at(k, (0, 0, s * (IN - .01)), (1, 0, 0), (0, 0, s))
            seats(k, w, a, b, BUSY[e, s])
            v = wall_at(k, (0, 0, s * .06), (1, 0, 0), (0, 0, -s))
            seats(k, v, a, b, BUSY[-e, s])
            for i in BUSY[e, s]:
                x.man(a + (b - a) * (i + .5) / 5, s * (IN - .31), math.pi if s > 0 else 0, 'sit')
            for i in BUSY[-e, s]:
                x.man(a + (b - a) * (i + .5) / 5, s * .36, 0 if s > 0 else math.pi, 'sit')
            w.box(a - .06, a, 0, 1.36, -.58, .0, 'slate', .02)
            w.box(b, b + .06, 0, 1.36, -.58, .0, 'slate', .02)
            # What a brigade carries lies over the outer row behind a net.
            w.box(a, b, 2.0, 2.04, -.50, .0, 'steel', .01)
        k.box((a, 0, -.07), (b, 1.42, .07), 'slate', .02)
        for t in (a - .03, b + .03):
            k.box((t - .03, 0, -.62), (t + .03, 1.0, .62), 'slate', .02)
            k.tube((t, 1.0, .5), (t, H, .5), .02, 'orange', n=10) if abs(t) < 3 else None
            k.tube((t, 1.0, -.5), (t, H, -.5), .02, 'orange', n=10) if abs(t) < 3 else None
    # The ceiling: two light lines, a dark tray for the hoops and the air.
    k.box((-5.0, H, -2.45), (5.0, H + .08, 2.45), 'pale', .01)
    for s in (-1, 1):
        facet(k, [(-5.0, H + .02, s * 2.4), (5.0, H + .02, s * 2.4), (5.0, 2.0, s * IN), (-5.0, 2.0, s * IN)], 'pale', (0, -1, -s))
        k.box((-4.8, H - .05, s * 1.55 - .06), (4.8, H - .02, s * 1.55 + .06), 'cold', 0)
        for a in (-3.4, 0, 3.4):
            k.spot((a, H - .1, s * 1.55), (a, 0, s * 1.55), 0xe6eef2, 13, angle=145, soft=.9, radius=.25, air=.2)
    k.box((-4.9, H - .14, -.42), (4.9, H + .01, .42), 'slate', .03)
    k.box((-4.8, H - .155, -.32), (4.8, H - .135, .32), 'soot', 0)
    for t in np.arange(-4.6, 4.7, .44):
        k.box((t - .015, H - .165, -.31), (t + .015, H - .13, .31), 'steel', 0)
    # The wall to the pilot: a door, a window, the board that counts the brigade.
    w = wall_at(k, (4.98, 0, 0), (0, 0, 1), (1, 0, 0))
    pierced(k, w, -IN, IN, 0, H, [(-.45, .45, 0, 2.02), (1.0, 2.3, 1.15, 1.85)], .0, .12, 'slate', .18, 'dark')
    panes(x, w, [(1.0, 2.3, 1.15, 1.85)], .06)
    w.box(-2.5, -.9, 1.15, 1.95, -.06, .01, 'dark', .03)
    w.box(-2.42, -.98, 1.22, 1.88, -.075, -.05, 'soot', 0)
    k.word(w, -1.7, 1.60, .15, 'ПЛАВКА 3', 'warm', -.082)
    k.word(w, -1.7, 1.32, .17, '32 ИЗ 40', 'amber', -.082)
    # The wall to the boxes: shutter up to the man's height, the tools and the red box beside it.
    w = wall_at(k, (-4.98, 0, 0), (0, 0, 1), (-1, 0, 0))
    pierced(k, w, -IN, IN, 0, H, [(-1.3, 1.3, .92, 1.9)], .0, .12, 'slate', .16, 'dark')
    panes(x, w, [(-1.3, 1.3, .92, 1.9)], .06)
    for s, m, t in ((1, 'orange', 'ПОЖАР'), (-1, 'pale', 'ВРАЧ')):
        w.box(s * 1.95 - .32, s * 1.95 + .32, .95, 1.75, -.14, .01, m, .03)
        k.word(w, s * 1.95, 1.30, .09, t, 'white' if s > 0 else 'ink', -.146)


def bow(k, x):
    """The pilot's place: one chair, a desk with three screens, glass down to the knees of the clouds."""
    k.box((5.1, -.30, -2.6), (8.0, 0, 2.6), 'dark', .01)
    k.box((5.12, .0, -2.5), (6.4, .012, 2.5), 'plate', .004)
    for s in (-1, 1):
        w = wall_at(k, (5.0, 0, s * 2.92), (1.5, 0, -s * .48), (0, 0, s))
        w.box(.05, 1.5, 0, 1.6, .0, .06, 'slate', .02)
        w.box(.2, 1.3, .1, .8, -.34, .0, 'dark', .04)
        w.box(.2, 1.3, .84, .87, -.36, -.30, 'warm', 0)
        k.area(w.p(.75, .9, -.4), (0, .4, -s), 1.0, .1, 0xffd9a0, 1.2)
        for i in range(4):
            w.box(.3 + i * .25, .36 + i * .25, .9, 1.4, -.03, .0, 'amber' if i % 3 == 0 else 'pale', .0)
    k.box((7.0, .0, -1.5), (7.5, .78, 1.5), 'slate', .05)
    k.bar((7.05, .84, 0), (7.72, 1.02, 0), 2.9, .08, 'dark', up=(-.3, 1, 0), cut=.02)
    for z in (-.86, 0, .86):
        k.bar((7.12, .905, z), (7.58, 1.03, z), .70, .02, 'soot', up=(-.3, 1, 0), cut=0)
        for i in range(4):
            X = 7.18 + i * .105
            l = (.26, .18, .24, .12)[(i + int(z * 3)) % 4]
            k.bar((X, .938 + i * .0285, z - .28), (X, .938 + i * .0285, z - .28 + l * 2), .022, .008, ('cyan', 'pale', 'cyan', 'amber')[(i + int(z * 2)) % 4], up=(-.3, 1, 0), cut=0)
    k.box((5.95, .0, -.18), (6.25, .42, .18), 'dark', .03)
    k.box((5.80, .42, -.28), (6.38, .52, .28), 'teal', .04)
    k.bar((5.84, .52, 0), (5.66, 1.32, 0), .52, .12, 'teal', up=(1, .2, 0), cut=.04)
    x.man(6.10, 0, -math.pi / 2, 'sit')
    k.spot((5.6, 2.1, 0), (6.2, 0, 0), 0xffd9a0, 5, angle=140, soft=.9, radius=.2, air=.2)


def hold(k):
    """The stern: two boxes side by side, rollers, a hatch that stands open upwards, over it the ribs of the radiator."""
    k.box((-8.5, -.30, -2.95), (-5.1, -.04, 2.95), 'dark', .02)
    for z in np.arange(-2.5, 2.6, .5):
        k.tube((-8.4, .0, z), (-5.3, .0, z), .035, 'steel', n=8)
    citybox(k, -6.75, 1.31, 'teal', 14, 'ПЛАВКА 3', y0=.05, faces=(1,))
    citybox(k, -6.75, -1.31, 'pale', 41, 'ПУСТОЙ', y0=.05, faces=(-1,))
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * 2.80), (1, 0, 0), (0, 0, s))
        w.box(-8.4, -5.1, 0, 1.75, .0, .10, 'slate', .02)
        w.box(-8.2, -5.3, 1.45, 1.50, -.03, .0, 'cold', 0)
    k.box((-8.4, 1.72, -2.8), (-5.1, 1.80, 2.8), 'dark', .02)
    w = Outside(wall_at(k, (-8.52, 0, 0), (0, 0, 1), (-1, 0, 0)))
    for s in (-1, 1):
        a, b = sorted((s * 2.72, s * 3.22))
        w.box(a, b, -.2, 1.85, -.10, .30, 'slate', .06)
        w.box(s * 2.74 - .03, s * 2.74 + .03, .2, 1.5, -.13, -.09, 'green', 0)
    w.box(-3.2, 3.2, 1.66, 1.88, -.12, .30, 'slate', .05)
    w.box(-2.6, 2.6, 1.70, 1.80, -.135, -.11, 'hazard', 0)
    w.box(-3.2, 3.2, -.42, -.05, -.10, .30, 'dark', .04)
    # The radiator that leans to the roof.
    g = k.slope((-8.55, 1.95, 0), (-8.30, 2.56, 0), (0, 0, 1))
    g.box(-2.0, 2.0, .0, .64, -.02, .10, 'dark', .03)
    k.louvre(Outside(g), -1.85, 1.85, .05, .60, d=-.10, deep=.08, pitch=.09, rim='slate')
    # The box's light on the ground behind.
    k.area((-8.5, 1.6, 0), (-.4, -1, 0), 4.6, .2, 0xe6f0f4, 8)
    for s in (-1, 1):
        k.box((-8.62, 1.98, s * 2.95 - .16), (-8.54, 2.08, s * 2.95 + .16), 'red', 0)


def hatch(k, up):
    """The leaf of the stern: folded over the opening on the ground, shut in the air. The shut one is baked AWAY
    metres over its place, or no light would reach the boxes behind it; the page lets it down."""
    if up:
        k.bar((-8.62, 1.96, 0), (-9.35, 2.18, 0), 5.3, .09, 'white', up=(.2, 1, 0), cut=.02)
        k.bar((-8.60, 1.90, 0), (-9.30, 2.11, 0), 5.0, .04, 'dark', up=(.2, 1, 0), cut=.01)
        for z in (-2.3, 2.3):
            k.tube((-8.5, 1.55, z), (-9.1, 2.06, z), .03, 'steel', n=8)
        return
    w = Outside(wall_at(k, (-8.56, AWAY, 0), (0, 0, 1), (-1, 0, 0)))
    w.box(-2.70, 2.70, -.04, 1.66, .0, .06, 'dark', .02)
    for i in range(3):
        w.box(-2.62, 2.62, .02 + i * .55, .52 + i * .55, -.07, .02, 'white', .035)
    w.box(-2.62, 2.62, .05, .13, -.085, -.06, 'orange', .005)
    for z in (-1.3, 1.3):
        w.box(z - .22, z + .22, .74, .84, -.12, -.06, 'steel', .015)


def roofs(k):
    """On the roof: hatches, a dark spine, the number for who looks from above."""
    y = 3.00
    for a, b in ((-5.0, -2.1), (2.1, 4.8)):
        k.box((a, y - .10, -.42), (b, y + .10, .42), 'slate', .05)
        for t in np.arange(a + .4, b - .2, .62):
            k.box((t - .05, y + .09, -.36), (t + .05, y + .14, .36), 'dark', .01)
        k.box((a + .3, y - .06, 1.05), (a + 1.7, y + .05, 1.75), 'cloth', .03)
    k.box((-4.6, y - .06, -1.8), (-3.4, y + .06, -1.0), 'dark', .03)
    k.box((3.0, y - .06, -1.8), (4.4, y + .05, -1.1), 'cloth', .03)
    k.tube((-4.0, y + .05, -1.4), (-4.0, y + .30, -1.4), .16, 'steel', n=14)


def doors(k, x, s):
    w = wall_at(k, (0, 0, s * IN), (1, 0, 0), (0, 0, s))
    name = 'shut+' if s > 0 else 'shut-'
    for u in (-1, 1):
        a, b = sorted((u * .012, u * (DW + .04)))
        pierced(k, w, a, b, .015, DH - .02, [(a + .30, b - .30, 1.0, 1.75)], .24, .34, 'pale', .12)
        w.box(a + .02, b - .02, .74, .82, .22, .36, 'orange', .012)
        x.pane(w.p(a + .30, 1.0, .29), w.p(b - .30, 1.0, .29), w.p(b - .30, 1.75, .29), w.p(a + .30, 1.75, .29), room=name)


def floors(x):
    x.floor(-1.45, -3.6, 1.45, 3.6)
    for s in (-1, 1):
        a, b = sorted((s * 1.05, s * 2.05))
        x.floor(-4.75, a, 4.75, b)
    x.floor(4.4, -2.0, 4.8, 2.0)
    x.floor(4.6, -.35, 5.6, .35)
    x.floor(5.2, -1.6, 5.6, 1.6)


def make(finish, mode):
    k, x = City('look-ferry', 201, [], paint=PAINT), Extra()
    k.signs = []
    inner = [(a, 1.65, z) for a in (-4.4, -3.2, -1.2, 0, 1.2, 3.2, 4.4) for z in (-1.55, 1.55)] + [(0, 1.65, 0), (0, 1.65, 3.4), (0, 1.65, -3.4)]
    near = [(a, y, s * z) for a in (-13, -6, 0, 6, 13) for s in (-1, 1) for y, z in ((1.65, 7), (1.65, 13), (-1.0, 8), (6, 9))]
    ends = [(e * 16, y, z) for e in (-1, 1) for y in (-3, 1.65, 7) for z in (-6, 0, 6)]
    far = [(a, y, z) for a in (-60, 0, 60) for y in (-40, 4, 40) for z in (-60, 60)]
    out_ = near + ends + far
    k.room('cabin', 18, sun=1, eyes=inner + near[::4], seen=300)
    cabin(k, x)
    gain(k, 0, 0, 2.2)
    n, m = len(k.spots), len(k.areas)
    k.room('bow', 16, sun=1, eyes=[(5.4, 1.65, z) for z in (-1.2, 0, 1.2)] + ends + inner[::5], seen=300)
    bow(k, x)
    gain(k, n, m, 5)
    k.room('hold', 14, sun=1, eyes=near + ends + inner[::4], seen=600)
    hold(k)
    k.room('hatch-up', 12, sun=1, eyes=near + ends, seen=900)
    hatch(k, True)
    k.room('hatch-shut', 12, sun=1, eyes=[(-16, AWAY + y, z) for y in (-3, 2, 7) for z in (-6, 0, 6)], seen=2500)
    hatch(k, False)
    for s in (-1, 1):
        k.room('shut+' if s > 0 else 'shut-', 16, sun=1, eyes=[q for q in inner + near if q[2] * s >= 0], seen=600)
        doors(k, x, s)
    k.room('gate', 14, sun=1, eyes=out_ + inner[::4], seen=2500)
    gate(k, x)
    k.room('hull', 13, sun=1, eyes=out_, seen=4000)
    hull(k, x)
    roofs(k)
    for e in (-1, 1):
        for s in (-1, 1):
            shoulder(k, e, s)
    floors(x)
    k.group = 0
    for a in (-4, -1.5, 1.5, 4):
        for z in (-1.55, 1.55):
            k.probe((a, 1.15, z))
    k.probe((5.8, 1.15, 0))
    finish(k, x, 'ferry')
