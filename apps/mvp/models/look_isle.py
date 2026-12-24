"""The stop of a local line: the leg of the way, only thick, and an island on it.

The schemes say what stands where and why (docs/design/city-update/local.md): two
cars hang on both sides of an island of 28 x 14 m, under its floor the boxes go
sideways into the mast, two lifts and a stair go down through the roof of the
works. Samples: the CityFlight station of Area18 for the body, the tower of
Jaume I in Barcelona for the outline, the H-Bahn's legs for the arms
(docs/design/city-update/local-look.md).

    y  23         |        spire, the amber light under it: here somebody gets off
       8.4     /------\\
       7.3 ___/  head  \\___    two pairs of arms carry the girders at z = +-10.14
       3.3 =====canopy=====
       0   ---- island ----    x -14 .. 14, z -6.9 .. 6.9
      -3.4  \\  boxes, 3 m /
      -8.8     \\ collar /
     -26.5      | shaft |      the lifts behind glass on its west side; the works: look_works.py
"""
import math
import random

import numpy as np

import look_leg
import look_lift
from city import City
from look_berth import rollers
from look_leg import prism
from look_mono import STOP, girder
from look_parts import Extra, wall_at
from look_raft import Outside
from look_rooms import citybox, facet, lamp
from look_shell import edge, faces, field, part, plate, ring8, strip, under
from look_train import gain, panes, pierced

PAINT = {**look_leg.PAINT, 'white': (.58, .545, .48), 'pale': (.34, .315, .275), 'cloth': (.40, .37, .32)}
R0, R1 = ring8(0, 14.0, 6.90, 10.4, 3.6), ring8(-.45, 14.0, 6.90, 10.4, 3.6)
R2, R3 = ring8(-2.35, 13.5, 6.45, 10.1, 3.4), ring8(-4.3, 10.6, 4.5, 8.4, 2.6)
R4, R5 = ring8(-8.8, 5.0, 3.6, 3.7, 2.6), ring8(-26.6, 4.9, 3.6, 3.6, 2.6)
FL, BOX = -3.40, -1.68               # the floor of the boxes' level, what they roll on
ROOF = 2.95
LX, LZ, LW = look_lift.LX, look_lift.LZ, look_lift.LW
GX = 3.2                             # half of the gate a car stands before
HEART = (0, -2.0, 0)


def body(k):
    """The light collar the island stands in: plates of different depth on a dark skin, the boxes' hatch in the middle of each long side."""
    F = faces(R1, R0)
    for n, Q in F.items():
        under(k, Q, HEART, 'dark', dens=6)
        cols = 6 if n in ('+z', '-z') else 2
        field(k, part(Q, 0, 1, .10, .74), HEART, cols, 1, 'slate', (.05, .07), cut=.03)
        strip(k, part(Q, .01, .99, .80, .90), HEART, 'cold' if n in ('+z', '-z') else 'soot', .015)
    F = faces(R2, R1)
    for n, Q in F.items():
        if n in ('+z', '-z'):
            W = 20.6
            a, b = .5 - 1.75 / W, .5 + 1.75 / W
            under(k, part(Q, 0, a), HEART, back='pale', dens=5)
            under(k, part(Q, b, 1), HEART, back='pale', dens=5)
            for lo, hi, flip in ((0, a, 1), (b, 1, 0)):
                P = part(Q, lo, hi)
                cols, deep = [2.6, 3.4, 2.5], [.30, .14, .22]
                U = np.concatenate([[0], np.cumsum(cols[::1 if flip else -1])]) / sum(cols)
                for i, (u, v) in enumerate(zip(U, U[1:])):
                    j = i if flip else 2 - i
                    q = part(P, u, v)
                    if j == 1:
                        # A window of the boxes' level: a slit of light in a dark pocket.
                        plate(k, part(q, 0, 1, 0, .50), HEART, 0, .30, 'white', cut=.06)
                        plate(k, part(q, 0, 1, .86, 1), HEART, 0, .30, 'white', cut=.04)
                        strip(k, part(q, .06, .94, .60, .76), HEART, 'warm', .03)
                    else:
                        plate(k, part(q, 0, 1, .0, 1), HEART, 0, deep[j], 'white', cut=.06)
                        plate(k, part(q, .10, .90, .12, .50), HEART, deep[j], deep[j] + .05, 'pale' if j else 'white', cut=.03)
        else:
            under(k, Q, HEART)
            if n in ('+x', '-x'):
                field(k, Q, HEART, [3, 2], 1, ('white', 'pale'), (.30, .16), cut=.06)
            else:
                field(k, Q, HEART, 1, [1, 2], ('pale', 'white'), (.16, .28), cut=.05)
    F = faces(R3, R2)
    for n, Q in F.items():
        under(k, Q, HEART, back='pale', dens=5)
        if n in ('+z', '-z'):
            field(k, Q, HEART, [4.2, 3, 3.4, 3, 4.2], [1.2, 2], ('cloth', 'cloth', 'slate', 'cloth', 'cloth', 'white', 'white', 'slate', 'white', 'white'), (.10, .10, .06, .10, .10, .24, .16, .06, .16, .24), cut=.05)
        else:
            field(k, Q, HEART, 1, [1.2, 2], ('cloth', 'white'), (.10, .22), cut=.05)
    F = faces(R4, R3)
    for n, Q in F.items():
        under(k, Q, HEART, dens=2)
        field(k, Q, HEART, 3 if n in ('+z', '-z') else 1, [3, 2, 2], 'slate', (.08, .14, .06, .12), gap=.03, cut=.05, dens=6)
        # The lamps that light the roof of the works.
        if n in ('+z', '-z'):
            for u in (.24, .76):
                strip(k, part(Q, u - .05, u + .05, .70, .80), HEART, 'cold', .16)
    # The edges between the faces are drawn with bars: from below they read as the ribs that carry.
    for A, B, m, w in ((R1, R2, 'white', .22), (R2, R3, 'cloth', .24), (R3, R4, 'dark', .26)):
        for p, q in zip(A, B):
            edge(k, p, q, w, .30, m, HEART, cut=.05, more=.05)
    for s in (-1, 1):
        # The hatch a box comes through: the same sill and lamps as under the car's gate.
        w = Outside(wall_at(k, (0, 0, s * 6.84), (1, 0, 0), (0, 0, s)))
        w.box(-1.86, 1.86, -.62, -.44, -.10, .30, 'dark', .03)
        w.box(-1.50, 1.50, -.60, -.47, -.13, -.09, 'hazard', .01)
        w.box(-1.86, 1.86, -2.50, -1.92, -.02, .60, 'dark', .04)
        for e in (-1, 1):
            w.box(e * 1.72 - .16, e * 1.72 + .16, -2.4, -.5, -.06, .50, 'slate', .05)
            w.box(e * 1.55 - .03, e * 1.55 + .03, -1.8, -.75, -.09, -.05, 'green', 0)


def service(k, x):
    """What men look after on the mast: a walk round its neck, hatches and slats in the collar, the mains that go down to the works."""
    y = -9.4
    out, inn = ring8(y, 6.5, 5.1, 5.1, 3.7), ring8(y, 5.05, 3.75, 3.8, 2.7)
    for i in range(8):
        j = (i + 1) % 8
        facet(k, [out[i], out[j], inn[j], inn[i]], 'plate', (0, 1, 0))
        facet(k, [p - (0, .16, 0) for p in (out[i], out[j], inn[j], inn[i])], 'slate', (0, -1, 0))
        k.bar(out[i] - (0, .10, 0), out[j] - (0, .10, 0), .10, .30, 'slate', cut=.02, more=.03)
        k.rail(tuple(out[i] * (.985, 1, .985)), tuple(out[j] * (.985, 1, .985)), kind='bars', top='orange', step=1.4)
        m = (out[i] + out[j]) / 2
        k.bar(m - (0, .2, 0), m * (.72, 1, .72) - (0, 1.9, 0), .16, .20, 'dark', cut=.03)
        if i % 2:
            q = m * (.97, 1, .97)
            k.box(q - (.10, .24, .10), q - (-.10, .17, -.10), 'warm', 0)
    x.man(1.6, 4.35, .3, 'tablet', h=y)
    x.man(-2.6, -4.3, 2.9, 'stand', h=y)
    # Hatches and slats in the light plates of the collar.
    F = faces(R3, R2)
    for n in ('+z', '-z'):
        for u, kind in ((.10, 'slats'), (.235, 'hatch'), (.77, 'hatch'), (.89, 'slats')):
            Q = part(F[n], u - .048, u + .048, .08, .30)
            if kind == 'hatch':
                plate(k, Q, HEART, .22, .29, 'cloth', .0, .03)
                plate(k, part(Q, .40, .60, .70, .80), HEART, .29, .34, 'orange', .0, .01)
            else:
                strip(k, Q, HEART, 'soot', .245)
                for i in range(5):
                    plate(k, part(Q, .03, .97, (i + .12) / 5, (i + .66) / 5), HEART, .24, .31, 'slate', .0, .015)
        # Handrails for who hangs on a rope here.
        for u in (.17, .83):
            Q = part(F[n], u - .02, u + .02, .10, .86)
            for v in (.1, .32, .54, .76):
                plate(k, part(Q, 0, 1, v, v + .04), HEART, .26, .34, 'orange', .0, .01)
    F = faces(R2, R1)
    for n in ('+x', '-x', '+x+z', '-x-z', '+x-z', '-x+z'):
        plate(k, part(F[n], .36, .64, .40, .66), HEART, .28, .33, 'slate', .0, .02)
        strip(k, part(F[n], .39, .61, .46, .60), HEART, 'warm', .345)
    # The mains: heat, water and air of the works.
    for s in (-1, 1):
        for X, q, m in ((1.55, .16, 'rust'), (1.95, .10, 'steel'), (2.22, .10, 'steel')):
            k.tube((X, -26.4, s * 3.98), (X, -9.0, s * 3.98), q, m, n=14, caps=False, dens=6)
        for v in (-24, -19.5, -15, -11):
            k.box((1.25, v - .10, s * 3.62), (2.42, v + .10, s * 4.14), 'dark', .03)


def shaft(k):
    """The thick leg: light plates, a dark seam, and glass on its west side with the lifts behind it."""
    F = faces(R5, R4)
    rows = 5
    for n, Q in F.items():
        if n == '-x':
            continue
        under(k, Q, (0, -17, 0), dens=1.5)
        if n in ('+z', '-z'):
            field(k, Q, (0, -17, 0), [5, 1.1, 3], [1, 1, 1, 1, 1], ('cloth', '', 'white', 'cloth', '', 'cloth'), (.16, 0, .22), gap=.03, cut=.07, dens=4)
            for i in range(rows):
                strip(k, part(Q, .585, .625, (i + .25) / rows, (i + .75) / rows), (0, -17, 0), 'amber', .03)
        else:
            field(k, Q, (0, -17, 0), 1 if 'z' in n else 2, [2, 3, 2, 3], ('cloth', 'pale') if 'z' in n else ('cloth', 'white', 'cloth'), (.14, .20), gap=.03, cut=.07, dens=4)
    x0 = -4.92
    w = Outside(wall_at(k, (x0, 0, 0), (0, 0, 1), (-1, 0, 0)))
    H = (-8.8 + 26.6) / rows
    for i in range(rows + 1):
        y = -26.6 + H * i
        w.box(-2.62, 2.62, y - .13, y + .13, -.12, .20, 'cloth', .04, dens=5)
    for t in (-2.55, 0, 2.55):
        w.box(t - .12, t + .12, -26.6, -8.8, -.16, .22, 'white' if t else 'cloth', .04, dens=5)
    # What the glass shows: a dark well, rails, a lamp at every storey.
    k.box((-1.86, -26.6, -2.5), (-1.74, -.45, 2.5), 'pale', .01, dens=3)
    k.box((-4.85, -26.6, -.05), (-1.8, -9, .05), 'dark', .01, dens=3)
    for s in (-1, 1):
        k.box((-4.85, -26.6, s * 2.52), (-1.8, -9, s * 2.62), 'pale', .01, dens=3)
        for z in (.32, 2.10):
            k.box((-1.98, -26.6, s * z - .05), (-1.86, -.45, s * z + .05), 'steel', .01, dens=4)
        for i in range(rows):
            y = -26.6 + H * (i + .5)
            k.box((-1.90, y - 1.3, s * 1.2 - .07), (-1.86, y + 1.3, s * 1.2 + .07), 'cold', 0)
            k.area((-1.95, y, s * 1.2), (-1, 0, 0), .5, 1.6, 0xdfeef4, 26)


def glass_shaft(x):
    H = (-8.8 + 26.6) / 5
    for i in range(5):
        y0, y1 = -26.6 + H * i + .13, -26.6 + H * (i + 1) - .13
        for a, b in ((-2.43, -.12), (.12, 2.43)):
            x.pane((-4.95, y0, a), (-4.95, y0, b), (-4.95, y1, b), (-4.95, y1, a))


def deck(k, x):
    """The island's floor: pale plates where one gets in, a rough edge with a line of light, a window over the box."""
    hole = (2.7, 8.25, -1.06, 1.06)                      # the stair
    win = (-.75, .75, 5.25, 6.05)
    def tile(a, b, c, d, m):
        k.box((a + .006, -.06, c + .006), (b - .006, 0, d - .006), m, .008)
    k.box((-13.9, -.30, -3.5), (-4.5, -.07, 3.5), 'dark', .01)
    k.box((8.4, -.30, -3.5), (13.9, -.07, 3.5), 'dark', .01)
    for s in (-1, 1):
        lo, hi = sorted((s * 2.6, s * 6.84))
        k.box((-10.4, -.30, lo), (win[0], -.07, hi), 'dark', .01)
        k.box((win[1], -.30, lo), (10.4, -.07, hi), 'dark', .01)
        for c, d in ((2.6, win[2]), (win[3], 6.84)):
            p, q = sorted((s * c, s * d))
            k.box((win[0], -.30, p), (win[1], -.07, q), 'dark', .01)
        xs = [-10.4, -7.6, -5.4, -GX, -.75, .75, GX, 5.4, 7.6, 10.4]
        for a, b in zip(xs, xs[1:]):
            for c, d in ((2.6, 4.0), (4.0, 5.25), (5.25, 6.05), (6.05, 6.36)):
                if (a, c) == (-.75, 5.25):
                    continue
                p, q = sorted((s * c, s * d))
                tile(a, b, p, q, 'pale' if -GX <= a < GX else 'plate')
        p, q = sorted((s * 6.36, s * 6.90))
        k.box((-10.4, -.10, p), (10.4, 0, q), 'dark', .012)
        for j in range(4):
            c = 6.44 + j * .10
            k.box((-10.3, 0, s * c - .02), (10.3, .010, s * c + .02), 'steel', 0)
        p, q = sorted((s * 6.80, s * 6.86))
        k.box((-10.3, .0, p), (10.3, .012, q), 'sand', 0)
        for e in (-1, 1):
            k.box((e * 1.4 - 1.1, .0, s * 6.38 - .02), (e * 1.4 + 1.1, .012, s * 6.38 + .02), 'cold', 0)
        for a, b, c, d in ((win[0] - .06, win[1] + .06, win[2] - .06, win[2]), (win[0] - .06, win[1] + .06, win[3], win[3] + .06), (win[0] - .06, win[0], win[2], win[3]), (win[1], win[1] + .06, win[2], win[3])):
            p, q = sorted((s * c, s * d))
            k.box((a, -.08, p), (b, .008, q), 'steel', .004)
        p, q = sorted((s * win[2], s * win[3]))
        x.pane((win[0], -.004, q), (win[1], -.004, q), (win[1], -.004, p), (win[0], -.004, p))
        k.box((-.02, -.10, p), (.02, -.04, q), 'steel', .004)
        k.box((-.66, -.28, s * 5.24 - .03), (.66, -.22, s * 5.24 + .03), 'cold', 0)
        # Where to go: arrows from the lift to the doors, and the line's number.
        g = k.ground(0, '-z' if s < 0 else '+z')
        for e in (-1, 1):
            k.chevron(g, e * 1.4, 4.35, .42, 'ink')
            k.chevron(g, e * 1.4, 4.75, .42, 'ink')
    # The middle strip and both ends.
    for a, b in ((-10.4, -9.0), (-9.0, -7.0), (-7.0, -4.6)):
        for c, d in ((-2.6, 0), (0, 2.6)):
            tile(a, b, c, d, 'wood' if a < -7.1 else 'plate')
    for a, b, c, d in ((-4.5, -1.8, -2.6, -2.36), (-4.5, -1.8, 2.36, 2.6), (1.9, 2.7, -2.6, 2.6), (2.7, 8.25, -2.6, -1.06), (2.7, 8.25, 1.06, 2.6), (8.25, 10.4, -2.6, 0), (8.25, 10.4, 0, 2.6)):
        tile(a, b, c, d, 'pale' if a > 8 else 'plate')
        k.box((a, -.30, c), (b, -.07, d), 'dark', .01)
    for e in (-1, 1):
        m = 'wood' if e < 0 else 'plate'
        k.box((min(e * 10.4, e * 13.9), -.06, -3.56), (max(e * 10.4, e * 13.9), 0, 3.56), m, .008)
        for s in (-1, 1):
            facet(k, [(e * 10.4, 0, s * 3.56), (e * 13.96, 0, s * 3.56), (e * 10.4, 0, s * 6.86)], m, (0, 1, 0))
            facet(k, [(e * 10.4, -.30, s * 3.56), (e * 13.96, -.30, s * 3.56), (e * 10.4, -.30, s * 6.86)], 'dark', (0, -1, 0), 3)


def screens(k, x):
    """Glass against the wind along every edge a car does not stand at: a man high, on a light foot."""
    def run(p, q, n):
        w = wall_at(k, (p[0], 0, p[1]), (q[0] - p[0], 0, q[1] - p[1]), ((p[0] + q[0]) / 2 * .4, 0, (p[1] + q[1]) / 2))
        L = math.hypot(q[0] - p[0], q[1] - p[1])
        w.box(0, L, .0, .30, -.07, .10, 'white', .03)
        w.box(.02, L - .02, .31, .36, -.03, .06, 'dark', .01)
        for i in range(n + 1):
            t = L * i / n
            w.box(t - .05, t + .05, .28, 2.12, -.05, .08, 'dark', .015)
        w.box(-.04, L + .04, 2.08, 2.18, -.08, .10, 'white', .025)
        w.box(.05, L - .05, 1.00, 1.05, -.16, -.10, 'orange', .015)
        for i in range(n):
            a, b = L * i / n + .06, L * (i + 1) / n - .06
            w.box((a + b) / 2 - .02, (a + b) / 2 + .02, 1.0, 1.05, -.12, .0, 'dark', .004)
            x.pane(w.p(a, .36, .02), w.p(b, .36, .02), w.p(b, 2.08, .02), w.p(a, 2.08, .02))
    for s in (-1, 1):
        for e in (-1, 1):
            run((e * 3.36, s * 6.62), (e * 10.28, s * 6.62), 3)
            run((e * 10.34, s * 6.58), (e * 13.7, s * 3.50), 2)
    for e in (-1, 1):
        run((e * 13.74, 3.44), (e * 13.74, -3.44), 3)


def gate(k, x, s):
    """The dark portal a car's gate stands against: from the hatch to the canopy, one board over two doors."""
    w = wall_at(k, (0, 0, s * 6.44), (1, 0, 0), (0, 0, s))
    for e in (-1, 1):
        w.box(*sorted((e * 2.66, e * 3.30)), 0, 3.02, -.14, .42, 'slate', .10)
        w.box(*sorted((e * 2.60, e * 2.65)), .1, 2.12, .02, .12, 'cold', 0)
        # The post one asks the car to stop at.
        t = e * 3.62
        w.box(t - .17, t + .17, 0, 1.36, -.72, -.44, 'slate', .05)
        w.box(t - .13, t + .13, .98, 1.30, -.745, -.70, 'soot', .01)
        k.word(w, t, 1.13, .11, '2', 'warm', -.752)
        w.tube((t, 1.055, -.70), (t, 1.055, -.775), .055, 'orange', n=18)
        w.box(t - .20, t + .20, .0, .08, -.76, -.40, 'dark', .02)
    w.box(-.20, .20, 0, 2.2, -.04, .30, 'slate', .06)
    w.box(-.10, .10, 1.42, 1.72, -.06, -.02, 'cyan', 0)
    w.box(-2.66, 2.66, 2.15, 2.26, -.04, .30, 'dark', .02)
    w.box(-2.66, 2.66, 2.26, 3.0, -.12, .34, 'dark', .05)
    w.box(-2.5, 2.5, 2.36, 2.88, -.145, -.10, 'soot', .015)
    r = w.right
    a, b = sorted((r * -2.42, r * -1.84))
    w.box(a, b, 2.40, 2.84, -.165, -.13, 'orange', .05)
    k.word(w, r * -2.13, 2.48, .28, '6', 'warm', -.172)
    k.word(w, r * -.22, 2.50, .24, 'ЮГО-ЗАПАД 1', 'warm', -.155)
    k.word(w, r * 2.02, 2.50, .24, '2 МИН', 'amber', -.155)
    k.area(w.p(0, 2.2, -.3), (0, -1, -.3 * s), 4.6, .1, 0xe6f0f4, 5)


def doors(k, x, s):
    """The leaves that close the edge while no car stands there."""
    w = wall_at(k, (0, 0, s * 6.44), (1, 0, 0), (0, 0, s))
    name = 'shut+' if s > 0 else 'shut-'
    for e in (-1, 1):
        for u in (-1, 1):
            a, b = sorted((e * 1.40 + u * .012, e * 1.40 + u * 1.19))
            pierced(k, w, a, b, .015, 2.13, [(a + .13, b - .13, .86, 1.98)], .08, .18, 'pale', .10)
            w.box(a + .02, b - .02, .74, .82, .05, .20, 'orange', .012)
            x.pane(w.p(a + .13, .86, .13), w.p(b - .13, .86, .13), w.p(b - .13, 1.98, .13), w.p(a + .13, 1.98, .13), room=name)


def core(k, x):
    """The mast between the two sides: two lifts, a wall that says everything, the stair behind it."""
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * 2.50), (1, 0, 0), (0, 0, -s))
        # The lift's front: a light frame with cut corners round a dark door.
        pierced(k, w, -4.62, -1.62, 0, ROOF, [(LX - LW, LX + LW, 0, 2.16)], .0, .16, 'white', .22, 'dark')
        w.box(-4.62, -1.62, 2.34, 2.74, -.05, .02, 'soot', .015)
        k.word(w, LX, 2.43, .20, 'ЦЕХ 14', 'warm', -.058)
        w.box(LX - LW - .30, LX - LW - .14, 1.0, 1.24, -.03, .02, 'dark', .015)
        w.box(LX - LW - .25, LX - LW - .19, 1.09, 1.15, -.045, -.02, 'amber', 0)
        w.box(LX - LW, LX + LW, 2.12, 2.15, .02, .10, 'cold', 0)
        k.area(w.p(LX, 2.1, -.25), (0, -1, 0), 1.7, .2, 0xe6f0f4, 5)
        # The wall: the map of the line, the water, the red box, the word with a man.
        w.box(-1.62, 1.92, 0, ROOF, .0, .12, 'slate', .02)
        w.box(-1.62, 1.92, 0, .18, -.05, .02, 'dark', .015)
        w.box(-1.36, .34, .92, 2.36, -.08, .01, 'dark', .04)
        w.box(-1.28, .26, 1.00, 2.28, -.095, -.07, 'soot', .0)
        r = w.right
        for i in range(16):
            y = 1.10 + (i % 8) * .125
            u = (-.51 + (-.70 if i < 8 else .10) * r)
            big = i in (0, 4, 7, 11, 15)
            q = .026 if big else .014
            w.box(u - q, u + q, y - q, y + q, -.106, -.09, 'warm' if big else 'orange', 0)
            a, b = sorted((u + r * .08, u + r * (.52 if big else .24 + .06 * (i % 4))))
            w.box(a, b, y - .014, y + .014, -.103, -.09, 'pale', 0)
        for u in (-.70, .10):
            c = -.51 + u * r
            w.box(c - .006, c + .006, 1.10, 1.975, -.100, -.09, 'orange', 0)
        k.word(w, -.51, 2.10, .11, 'ЛИНИЯ 6', 'warm', -.103)
        w.box(-1.36, .34, 2.40, 2.44, -.14, -.04, 'warm', 0)
        k.area(w.p(-.51, 2.38, -.2), (0, -1, .15 * s), 1.6, .1, 0xffe2b8, 2.5)
        # Water in a pocket of steel; the box for the fire.
        w.box(.62, 1.10, .80, 1.62, -.10, .01, 'steel', .04)
        w.box(.68, 1.04, .98, 1.56, -.108, -.09, 'soot', .02)
        w.tube((.86, 1.34, -.10), (.86, 1.34, -.20), .016, 'steel', n=10)
        w.box(.70, 1.02, .90, .96, -.20, -.08, 'steel', .015)
        w.box(1.26, 1.78, .62, 1.56, -.16, .01, 'orange', .03)
        w.box(1.32, 1.72, 1.06, 1.48, -.172, -.15, 'dark', .02)
        k.word(w, 1.52, .78, .085, 'ПОЖАР', 'white', -.166)
        for t in (-1.62, .48, 1.92):
            w.box(t - .05, t + .05, 0, ROOF, -.07, .12, 'dark', .02)
        w.box(.52, 1.9, 2.30, 2.70, -.05, .01, 'dark', .02)
        k.louvre(w, .60, 1.82, 2.34, 2.66, d=-.05, deep=.06, pitch=.10, rim='dark')
    # The ends of the mast: glass before the lifts, a dark wall over the stair.
    v = wall_at(k, (-4.62, 0, 0), (0, 0, 1), (1, 0, 0))
    for a, b in ((-2.40, -.10), (.10, 2.40)):
        x.pane(v.p(a, .12, .06), v.p(b, .12, .06), v.p(b, 2.5, .06), v.p(a, 2.5, .06))
    v.box(-2.5, 2.5, 0, .12, .0, .14, 'white', .02)
    v.box(-2.5, 2.5, 2.5, ROOF, .0, .14, 'white', .02)
    for t in (-2.44, 0, 2.44):
        v.box(t - .07, t + .07, 0, ROOF, -.03, .14, 'white', .02)
    k.box((-1.86, -.45, -2.36), (-1.74, ROOF, 2.36), 'slate', .01)
    k.box((-4.5, -.45, -.05), (-1.8, ROOF, .05), 'slate', .01)
    k.box((-1.74, 0, -2.36), (1.80, ROOF, 2.36), 'dark', .01, faces=63, dens=1)
    v = wall_at(k, (1.92, 0, 0), (0, 0, 1), (-1, 0, 0))
    v.box(-2.5, 2.5, 0, ROOF, .0, .12, 'slate', .02)
    v.box(-.95, .95, 2.0, 2.4, -.05, .02, 'soot', .015)
    k.word(v, 0, 2.10, .17, 'ГРУЗ', 'cyan', -.058)


def stair(k):
    a, b = 2.98, 8.25
    k.flight((a, FL, -.98, b, 0, .98), '+x', 19, lit=None)
    for s in (-1, 1):
        k.rail((2.7, 0, s * 1.14), (8.1, 0, s * 1.14), kind='panel', top='orange')
        k.bar((a, FL + .92, s * .90), (b, .92, s * .90), .05, .05, 'steel', cut=.012)
        k.box((2.7, -.42, s * 1.02 - .04), (8.25, -.02, s * 1.02 + .04), 'slate', .01)
        k.bar((a - .1, FL + .02, s * 1.02), (b, -.22, s * 1.02), .07, .40, 'slate', cut=.02)
        for i in range(4):
            u = (i + .5) / 4
            k.box((a + (b - a) * u - .02, FL * (1 - u) + .1, s * .92 - .02), (a + (b - a) * u + .02, FL * (1 - u) + .92, s * .92 + .02), 'dark', .005)
        k.bar((a + .3, FL + .40, s * .95), (b - .3, -.02, s * .95), .03, .06, 'warm', cut=0)
    k.rail((2.62, 0, 1.1), (2.62, 0, -1.1), kind='panel', top='orange')
    k.area((5.6, -.9, 0), (0, -1, 0), 4.6, 1.4, 0xffe2b8, 14)


def wait_room(k, x):
    """The west end: two rows that look at each other over a low table, glass behind their backs, a warm post with tea."""
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * 2.42), (1, 0, 0), (0, 0, s))
        k.shells(w, -12.4, -7.4, 8, deep=.56, mat='teal', frame='steel')
        w.box(-12.5, -7.3, .0, .98, .02, .12, 'white', .025)
        for t in (-12.45, -9.9, -7.35):
            w.box(t - .05, t + .05, .9, 2.24, .02, .12, 'dark', .015)
        w.box(-12.5, -7.3, 2.20, 2.30, .0, .14, 'white', .025)
        x.pane(w.p(-12.4, .98, .07), w.p(-9.95, .98, .07), w.p(-9.95, 2.2, .07), w.p(-12.4, 2.2, .07))
        x.pane(w.p(-9.85, .98, .07), w.p(-7.4, .98, .07), w.p(-7.4, 2.2, .07), w.p(-9.85, 2.2, .07))
        for t in (-12.47, -7.33):
            w.box(t - .03, t + .03, 0, 1.10, -.60, .02, 'slate', .02)
        # On the street side of the glass: a rest to lean at.
        w.box(-12.2, -7.6, .84, .92, .16, .40, 'wood', .025)
        for t in (-11.6, -9.9, -8.2):
            w.box(t - .03, t + .03, .60, .86, .10, .34, 'dark', .012)
        k.area((-9.9, .16, s * 1.95), (0, -.5, -s), 4.6, .1, 0xffc880, 3)
        w.box(-12.3, -7.5, .10, .13, -.47, -.44, 'warm', 0)
    k.box((-11.3, .36, -.34), (-9.1, .42, .34), 'wood', .03)
    k.box((-11.1, .0, -.10), (-9.3, .36, .10), 'slate', .03)
    for px, pz, m in ((-10.9, .1, 'pale'), (-10.2, -.14, 'orange'), (-9.5, .08, 'pale')):
        k.tube((px, .42, pz), (px, .52, pz), .036, m, n=12)
    # The warm post: a stove's body with ribs, a kettle, cups.
    X = -8.15
    k.tube((X, 0, 0), (X, .10, 0), .40, 'dark', n=24)
    k.tube((X, .10, 0), (X, .92, 0), .29, 'orange', n=24)
    for i in range(6):
        k.tube((X, .20 + i * .12, 0), (X, .24 + i * .12, 0), .325, 'dark', n=24)
    k.tube((X, .92, 0), (X, .97, 0), .38, 'steel', n=24)
    k.tube((X, .97, 0), (X, ROOF, 0), .07, 'dark', n=14)
    k.tube((X - .14, .97, .16), (X - .14, 1.16, .16), .09, 'steel', n=16, r2=.07)
    for a in (0, .9, 1.8):
        k.tube((X + .26 * math.cos(a), .97, -.26 * math.sin(a) - .02), (X + .26 * math.cos(a), 1.06, -.26 * math.sin(a) - .02), .035, 'pale', n=10)
    k.spot((X, 1.5, 0), (X, 0, 0), 0xff9a4c, 9, angle=150, soft=.9, radius=.2, air=.2)
    for a, z in ((-11.6, 0), (-9.7, 0)):
        lamp(k, a, ROOF - .02, z, 1.4, .16, 'warm', 0xffd9a0, 16, floor=0)


def shop(k, x):
    """The east end: two machines, the lockers of the post on their back, carts by the glass."""
    X0, X1, Z = 9.55, 11.95, 1.02
    k.box((X0, 0, -Z + .5), (X1, ROOF, Z - .5), 'slate', .03)
    k.machine([X0 + .02, 0, Z - .52, X0 + 1.19, 2.05, Z + .28], '+z', 'teal', 'cold')
    k.machine([X0 + 1.21, 0, Z - .52, X1 - .02, 2.05, Z + .28], '+z', 'pale', 'cold')
    k.area((X0 + 1.2, 2.0, Z + .6), (0, -.7, 1), 2.2, .2, 0xe6f0f4, 6)
    w = wall_at(k, (0, 0, -Z + .30), (1, 0, 0), (0, 0, 1))
    r = random.Random(5)
    for i in range(5):
        for j in range(5):
            a, y = X0 + .06 + i * .456, .22 + j * .38
            if (i, j) == (2, 2):
                w.box(a, a + .44, y, y + .37, -.10, .22, 'dark', .02)
                w.box(a + .06, a + .38, y + .08, y + .31, -.115, -.09, 'cyan', 0)
                continue
            w.box(a, a + .44, y, y + .37, -.09, .22, 'orange' if (i * 7 + j * 3) % 11 == 5 else 'teal' if r.random() < .8 else 'pale', .015)
            w.box(a + .34, a + .39, y + .15, y + .22, -.105, -.08, 'steel', .003)
    w.box(X0, X1, 0, .20, -.04, .22, 'dark', .02)
    w.box(X0, X1, 2.12, 2.50, -.12, .22, 'dark', .03)
    k.word(w, (X0 + X1) / 2, 2.22, .18, 'ПОЧТА', 'cyan', -.13)
    k.area(w.p((X0 + X1) / 2, 2.1, -.3), (0, -1, 0), 2.2, .1, 0xe6f0f4, 3)
    for e, X in ((-1, X0), (1, X1)):
        v = wall_at(k, (X, 0, 0), (0, 0, 1), (-e, 0, 0))
        v.box(-.55, .55, .0, .9, -.04, .02, 'dark', .02)
        v.box(-.50, .50, 1.0, 2.3, -.06, .02, 'dark', .03)
        for i in range(6):
            v.box(-.38, .38 - .1 * (i % 3), 1.16 + i * .17, 1.24 + i * .17, -.072, -.05, ('pale', 'orange', 'pale', 'teal')[i % 4], 0)
    # A rest at the end glass; three carts that belong to nobody.
    k.box((13.15, .84, -2.6), (13.42, .92, 2.6), 'wood', .03)
    for z in (-2.2, 0, 2.2):
        k.box((13.2, 0, z - .04), (13.4, .84, z + .04), 'dark', .02)
    for i in range(3):
        cart(k, 9.5 + i * .62, -5.55)
    k.box((9.0, 0, -6.35), (11.6, .010, -6.25), 'hazard', 0)


def cart(k, X, Z):
    """A hand cart: a deck, a bent hand, four wheels."""
    k.box((X - .26, .20, Z - .48), (X + .26, .26, Z + .48), 'steel', .015)
    k.box((X - .24, .26, Z - .46), (X + .24, .275, Z + .46), 'rubber', .004)
    for e in (-1, 1):
        k.tube((X + e * .24, .26, Z + .46), (X + e * .24, .98, Z + .62), .016, 'orange', n=8)
        for z in (-.36, .36):
            k.wheel((X + e * .20, .09, Z + z), 'x', .085, wide=.045, mat='dark', spokes=3, n=12)
    k.tube((X - .24, .98, Z + .62), (X + .24, .98, Z + .62), .018, 'orange', n=8)


def canopy(k, x):
    """A thin light roof with a slot of glass on each side: the sun falls in two strips."""
    A, B = 3.55, 4.35
    ribs = np.linspace(-9.9, 9.9, 13)
    for s in (-1, 1):
        for c, d in ((2.36, A), (B, 6.2)):
            p, q = sorted((s * c, s * d))
            k.box((-9.9, ROOF, p), (9.9, ROOF + .28, q), 'pale', .02)
            for a, b in zip(ribs[::2], ribs[2::2]):
                k.box((a + .05, ROOF - .03, p + .06), (b - .05, ROOF + .01, q - .06), 'pale', .012)
        p, q = sorted((s * A, s * B))
        for t in ribs:
            k.box((t - .05, ROOF - .02, p - .04), (t + .05, ROOF + .24, q + .04), 'dark', .015)
        x.pane((-9.9, ROOF + .2, q), (9.9, ROOF + .2, q), (9.9, ROOF + .2, p), (-9.9, ROOF + .2, p))
        for a, b in ((-9.6, -6.6), (-6.2, -3.5), (3.5, 6.2), (6.6, 9.6)):
            k.box((a, ROOF - .055, s * 5.35 - .05), (b, ROOF - .025, s * 5.35 + .05), 'cold', 0)
            k.spot(((a + b) / 2, ROOF - .1, s * 5.35), ((a + b) / 2, 0, s * 5.0), 0xe6eef2, 15, angle=140, soft=.9, radius=.25, air=.2)
        k.box((-9.7, ROOF - .10, s * 3.0 - .22), (9.7, ROOF - .02, s * 3.0 + .22), 'slate', .03)
        k.box((-9.6, ROOF - .115, s * 3.0 - .14), (9.6, ROOF - .095, s * 3.0 + .14), 'soot', 0)
        for t in np.arange(-9.3, 9.4, .62):
            k.box((t - .015, ROOF - .125, s * 3.0 - .15), (t + .015, ROOF - .09, s * 3.0 + .15), 'steel', 0)
        # The brow: a light edge with a slanted lip.
        w = wall_at(k, (0, 0, s * 6.2), (1, 0, 0), (0, 0, s))
        for a, b in zip(ribs[::3], ribs[3::3]):
            w.box(a + .015, b - .015, ROOF - .05, ROOF + .40, .0, .16, 'white', .05)
    for a, b in ((-9.9, -4.62), (8.35, 9.9)):
        k.box((a, ROOF, -2.4), (b, ROOF + .28, 2.4), 'pale', .02)
    k.box((1.9, ROOF, -2.4), (8.4, ROOF + .28, 2.4), 'pale', .02)
    for z in (-.6, .6):
        k.box((3.2, ROOF - .05, z - .05), (8.0, ROOF - .02, z + .05), 'cold', 0)
    L, U = ring8(ROOF, 13.1, 6.2, 9.9, 3.2), ring8(ROOF + .28, 13.1, 6.2, 9.9, 3.2)
    for e in (-1, 1):
        for y, up, m in ((ROOF, -1, 'pale'), (ROOF + .28, 1, 'slate')):
            P = [(e * 9.9, y, 6.2), (e * 13.1, y, 3.2), (e * 13.1, y, -3.2), (e * 9.9, y, -6.2)]
            facet(k, P, m, (0, up, 0))
        lamp(k, e * 12.1, ROOF + .01, 0, .16, 2.8, 'warm' if e < 0 else 'cold', 0xffd9a0 if e < 0 else 0xe6eef2, 26 if e < 0 else 60, floor=0)
    for n, Q in faces([p - (0, .05, 0) for p in L], [p + (0, .12, 0) for p in U]).items():
        if n not in ('+z', '-z'):
            plate(k, Q, (0, ROOF, 0), 0, .16, 'white', .01, .05)
    # Its top: what is seen from the giants' windows.
    for s in (-1, 1):
        p, q = sorted((s * 4.4, s * 6.1))
        for a, b, m in ((-9.8, -6.6, 'slate'), (-6.5, -2.2, 'dark'), (2.2, 6.5, 'dark'), (6.6, 9.8, 'slate')):
            k.box((a, ROOF + .27, p), (b, ROOF + .34, q), m, .02)
    k.box((6.6, ROOF + .27, -2.3), (9.6, ROOF + .62, 1.6), 'slate', .06)
    g = k.ground(ROOF + .62, '-z')
    k.louvre(g, 6.9, 8.6, -1.2, 1.9, d=-.03, deep=.05, pitch=.18, rim='dark')
    k.box((-9.7, ROOF + .27, -2.3), (-6.6, ROOF + .33, 2.3), 'cloth', .03)
    k.word(k.ground(ROOF + .335, '-z'), -8.15, -.95, 1.9, '6', 'ink')
    # Four slim posts with a ring to put a cup on.
    for e in (-1, 1):
        for s in (-1, 1):
            X, Z = e * 6.55, s * 4.72
            k.tube((X, 0, Z), (X, ROOF, Z), .10, 'white', n=18)
            k.tube((X, 0, Z), (X, .14, Z), .17, 'dark', n=18)
            k.tube((X, 1.02, Z), (X, 1.08, Z), .34, 'wood', n=24)
            k.tube((X, 2.3, Z), (X, 2.42, Z), .13, 'orange', n=18)


def head(k):
    """What carries: a light box over the canopy with the lifts' motors, two pairs of arms that grow thin, the girders in their hands."""
    H0, H1, H2 = ring8(ROOF + .28, 6.3, 2.55, 5.1, 1.5), ring8(6.5, 6.3, 2.55, 5.1, 1.5), ring8(8.5, 4.6, 1.7, 3.9, .9)
    c = (0, 5, 0)
    for n, Q in faces(H0, H1).items():
        under(k, Q, c, dens=3, back=None)
        if n in ('+z', '-z'):
            field(k, Q, c, [2.1, 6.0, 2.1], [1.2, 2], ('cloth', 'cloth', 'cloth', 'white', '', 'white'), (.10, .12, .10, .22, 0, .22), cut=.05)
        else:
            field(k, Q, c, 1, [1, 2] if 'z' in n else [2, 1], ('cloth', 'white'), (.12, .20), cut=.05)
    for n, Q in faces(H1, H2).items():
        under(k, Q, c, dens=3, back=None)
        field(k, Q, c, 3 if n in ('+z', '-z') else 1, 1, 'slate', (.10, .16, .10), cut=.05)
    facet(k, [H2[0], H2[1], H2[4], H2[5]], 'dark', (0, 1, 0))
    k.box((-4.5, 8.44, -1.0), (4.5, 8.62, 1.0), 'dark', .04)
    for s in (-1, 1):
        w = Outside(wall_at(k, (0, 0, s * 2.55), (1, 0, 0), (0, 0, s)))
        # The stop's name once a side, on a dark board.
        w.box(-2.92, 2.92, 4.62, 6.34, -.12, .02, 'dark', .05)
        r = w.right
        a, b = sorted((r * -2.70, r * -1.50))
        w.box(a, b, 4.92, 6.06, -.17, -.10, 'orange', .10)
        k.word(w, r * -2.10, 5.10, .78, '6', 'soot', -.18)
        k.word(w, r * .72, 5.12, .72, 'ЦЕХ 14', 'warm', -.13, wide=1.0)
        # The arms.
        for e in (-1, 1):
            X = e * 4.35
            A = [(s * 10.95, 7.30), (s * 2.0, 8.75)]
            B = [(s * 10.95, 6.46), (s * 8.7, 6.46), (s * 2.0, 4.55)]
            A, B = [sorted(q, key=lambda v: -v[0]) for q in (A, B)]
            prism(k, X - .55, X + .55, A, B, 'cloth')
            k.bar((X, 7.27, s * 10.95), (X, 8.72, s * 1.9), 1.50, .16, 'white', cut=.04, more=.03)
            k.bar((X, 6.49, s * 10.95), (X, 6.49, s * 8.7), 1.40, .12, 'white', cut=.03)
            k.bar((X, 6.49, s * 8.7), (X, 4.52, s * 1.9), 1.40, .12, 'white', cut=.03, more=.03)
            for o in (-1, 1):
                k.bar((X + o * .57, 6.98, s * 9.6), (X + o * .57, 6.55, s * 3.3), .55, .05, 'slate', up=(1, 0, 0), cut=.02)
                k.bar((X + o * .60, 7.10, s * 8.9), (X + o * .60, 7.02, s * 7.7), .12, .04, 'amber', up=(1, 0, 0), cut=0)
                k.box((X + o * .72 - .10, 5.7, s * STOP - .92), (X + o * .72 + .10, 6.62, s * STOP + .92), 'slate', .03)
            k.box((X - .95, 6.40, s * STOP - .98), (X + .95, 6.58, s * STOP + .98), 'slate', .04)
            k.box((X - .62, 6.44, s * 10.9), (X + .62, 7.36, s * 11.06), 'white', .05)
            # A rod from the arm to the canopy's edge.
            k.tube((X, 6.5, s * 5.7), (X, ROOF + .3, s * 5.7), .045, 'steel', n=10)
            k.box((X - .14, ROOF + .28, s * 5.7 - .14), (X + .14, ROOF + .46, s * 5.7 + .14), 'dark', .03)
    for s in (-1, 1):
        for a in (-3.4, 3.4):
            k.box((a - .9, 8.6, s * .55 - .4), (a + .9, 9.05, s * .55 + .4), 'slate', .06)
    # The spire and the light under it.
    for a in (-1, 1):
        for b in (-1, 1):
            k.bar((a * 1.05, 8.55, b * .80), (a * .18, 16.2, b * .16), .20, .20, 'white', cut=.03)
    for y, u in ((11.6, .64), (13.6, .42)):
        k.box((-u - .12, y - .05, -u * .76 - .12), (u + .12, y + .05, u * .76 + .12), 'dark', .02)
    k.box((-.62, 9.35, -.48), (.62, 10.75, .48), 'dark', .06)
    k.box((-.55, 9.5, -.52), (.55, 10.6, .52), 'amber', .0)
    k.box((-.66, 9.5, -.41), (.66, 10.6, .41), 'amber', .0)
    k.box((-.72, 10.70, -.58), (.72, 10.86, .58), 'dark', .03)
    k.box((-.30, 16.0, -.28), (.30, 16.5, .28), 'dark', .05)
    k.tube((0, 16.4, 0), (0, 22.6, 0), .075, 'white', n=10)
    k.tube((0, 18.6, 0), (0, 18.9, 0), .16, 'dark', n=12)
    k.box((-.10, 22.6, -.10), (.10, 22.85, .10), 'red', 0)


def lining(k):
    """The boxes' level from inside: the collar's ribs, panels between them, the mains that run along the slope."""
    for s, n in ((1, '+z'), (-1, '-z')):
        FAR = (0, -2.4, s * 60)                              # what looks away from here looks into the room
        lo = [p - (0, 0, s * .12) for p in faces(R3, R2)[n]]
        hi = [p - (0, 0, s * .12) for p in faces(R2, R1)[n]]
        def across(Q, X, v):                                 # the share of the face's length where x = X at height v
            a, b = part(Q, 0, 1, v, v + .001)[:2]
            return (X - a[0]) / (b[0] - a[0])
        xs = [-7.1, -5.6, -3.9, -2.0, 2.0, 3.9, 5.6, 7.2, 8.8]
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            for Q, v0, v1, mats in ((lo, .36, .96, ('concrete', 'slate', 'concrete', 'dark')), (hi, .05, .95, ('slate', 'cloth', 'slate', None))):
                m = mats[3] if a < 0 < b else mats[i % 3]
                if not m:
                    continue
                u, w = sorted((across(Q, a, (v0 + v1) / 2), across(Q, b, (v0 + v1) / 2)))
                P = part(Q, u, w, v0, v1)
                plate(k, P, FAR, 0, .05, m, .10, .02)
                if Q is lo and i % 3 == 1:
                    for j in range(4):
                        plate(k, part(P, .22, .78, .30 + j * .11, .36 + j * .11), FAR, .05, .09, 'soot', .0, .01)
        for X in xs:
            foot, knee, top = [part(Q, across(Q, X, v), 1, v)[0] for Q, v in ((lo, .34), (lo, 1), (hi, .97))]
            for p, q in ((foot, knee), (knee, top)):
                k.bar(p - (0, 0, s * .10), q - (0, 0, s * .10), .16, .26, 'dark', up=(0, 0, s), cut=.03, more=.03)
            k.box(foot - (.17, .02, .22), foot + (.17, .10, .22), 'orange', .02)
        for a, b in ((-7.1, -2.1), (2.1, 8.8)):
            for y, z, q, m in ((-2.66, 5.78, .11, 'rust'), (-2.40, 6.02, .06, 'steel'), (-2.90, 5.58, .06, 'teal')):
                k.tube((a, y, s * z), (b, y, s * z), q, m, n=12, caps=False)
            for X in (a + 1.2, b - 1.2):
                k.box((X - .07, -3.0, s * 5.74 - .34), (X + .07, -2.26, s * 5.74 + .34), 'dark', .02)


def freight(k, x):
    """Under the floor, three metres high: a box rolls in from the car, the hoist takes it down, a man looks after it."""
    # The floor leaves the lifts' well free; the well has walls of its own.
    for a, b, c, d in ((-7.2, -4.45, -4.6, 4.6), (-1.74, 8.9, -4.6, 4.6), (-4.45, -1.74, -4.6, -2.52), (-4.45, -1.74, 2.52, 4.6)):
        k.box((a, FL - .40, c + .05), (b, FL - .07, d - .05), 'dark', .01, dens=2)
    HOLE = [(-4.45, -2.52, -1.74, 2.52), (-1.5, -1.5, 1.5, 1.5)]
    k.plates([-7.2, -5.8, -4.45, -3.1, -1.74, 1.74, 3.4, 5.2, 7.0, 8.9], [-5.3, -3.9, -2.52, -1.2, 1.2, 2.52, 3.9, 5.3], FL, 'concrete', skip=HOLE)
    # Where a man may walk and where a box moves.
    for s in (-1, 1):
        for a, b in ((-1.74, -1.66), (1.66, 1.74)):
            k.box((a, FL, min(s * 1.7, s * 5.2)), (b, FL + .006, max(s * 1.7, s * 5.2)), 'sand', 0)
        for i in range(7):
            k.box((1.9 + i * .9, FL, s * 2.30 - .04), (2.4 + i * .9, FL + .006, s * 2.30 + .04), 'sand', 0)
    for a, b, c, d in ((-1.74, 1.74, -1.72, -1.56), (-1.74, 1.74, 1.56, 1.72)):
        k.box((a, FL, c), (b, FL + .008, d), 'hazard', 0)
    lining(k)
    k.box((-4.55, -8.8, -2.52), (-4.45, -.30, 2.52), 'cloth', .01)
    for s in (-1, 1):
        k.box((-4.55, -8.8, min(s * 2.42, s * 2.52)), (-1.74, -.30, max(s * 2.42, s * 2.52)), 'cloth', .01)
        k.box((-4.44, -8.0, s * 1.2 - .05), (-4.41, -.8, s * 1.2 + .05), 'cold', 0)
    for X in (-7.2, 8.9):
        w = wall_at(k, (X, FL, 0), (0, 0, 1), (1 if X > 0 else -1, 0, 0))
        k.cladding(w, -4.6, 4.6, 0, 3.1, [2, 3, 2], [1, 2], ('slate', 'pale', 'slate', 'pale', 'white', 'pale'), .0, .1, gap=.03, cut=.02)
        w.box(-5.4, 5.4, 0, 3.1, .08, .14, 'pale', 0, dens=4)
    for t in (-6.2, -3.9, -1.75, 1.75, 4.2, 6.6):
        for s in (-1, 1):
            k.box((t - .09, -.72, min(s * 2.5, s * 6.2)), (t + .09, -.30, max(s * 2.5, s * 6.2)), 'dark', .02)
    for s in (-1, 1):
        a, b = sorted((s * 1.5, s * 6.72))
        rollers(k, -1.36, 1.36, a, b, BOX, along='z')
        for z in (1.8, 3.5, 4.4):
            for e in (-1, 1):
                k.box((e * 1.36 - .08, FL, s * z - .08), (e * 1.36 + .08, BOX - .15, s * z + .08), 'dark', .02)
        for X in (-5.2, -2.9, 2.9, 5.4, 7.6):
            lamp(k, X, -.74, s * 3.0, 1.5, .16, 'cold', 0xe6eef2, 18, floor=FL)
        k.area((0, -.8, s * 3.6), (0, -1, 0), 2.4, .3, 0xe6eef2, 20)
        for e in (-1, 1):
            k.box((e * 1.62 - .02, BOX + .1, s * 5.9 - .04), (e * 1.62 + .02, BOX + 1.0, s * 5.9 + .04), 'green', 0)
    citybox(k, 0, 5.35, 'teal', 14, 'ЦЕХ 14', y0=BOX + .02, faces=(1, -1))
    citybox(k, 0, -3.1, 'pale', 41, 'ПУСТОЙ', y0=BOX + .02, faces=(1, -1))
    citybox(k, 0, 0, 'rust', 27, 'ЦЕХ 14', y0=BOX + .02, faces=(1, -1))
    # The hoist's cage: four posts, a bright frame, the winch over it.
    for a in (-1, 1):
        for b in (-1, 1):
            k.box((a * 1.48 - .08, FL, b * 1.48 - .08), (a * 1.48 + .08, -.45, b * 1.48 + .08), 'orange', .02)
        k.box((-1.5, -.62, a * 1.48 - .07), (1.5, -.46, a * 1.48 + .07), 'orange', .02)
        k.box((a * 1.48 - .03, FL, -1.4), (a * 1.48 + .03, FL + 1.1, 1.4), 'grate', 0)
        k.box((a * 1.48 - .04, FL + 1.08, -1.4), (a * 1.48 + .04, FL + 1.14, 1.4), 'orange', .01)
    # The desk of the man, his shelf, what is broken today.
    k.box((2.5, FL, 2.7), (4.3, FL + .92, 3.4), 'slate', .03)
    k.box((2.44, FL + .92, 2.64), (4.36, FL + .97, 3.46), 'steel', .012)
    k.box((2.7, FL + .97, 3.1), (3.5, FL + 1.42, 3.16), 'dark', .02)
    k.box((2.74, FL + 1.01, 3.085), (3.46, FL + 1.38, 3.10), 'cyan', 0)
    k.box((3.7, FL + .97, 2.8), (4.1, FL + 1.12, 3.2), 'orange', .03)
    w = wall_at(k, (0, 0, -3.9), (1, 0, 0), (0, 0, -1))
    k.goods(w, 2.4, 6.6, (FL + .35, FL + .95, FL + 1.55), -.50, .0, mats=('rust', 'teal', 'slate', 'pale'))
    for t in (2.4, 4.5, 6.6):
        w.box(t - .04, t + .04, FL, FL + 2.0, -.52, .0, 'dark', .01)
    for i in range(2):
        k.tank(-5.2 + i * 1.3, 2.9, FL, FL + 1.7, .45, 'teal' if i else 'rust')
    k.box((-6.6, FL, -3.6), (-4.0, FL + 1.35, -2.5), 'slate', .06)
    W = wall_at(k, (0, 0, -2.5), (1, 0, 0), (0, 0, -1))
    k.louvre(W, -6.4, -5.2, FL + .3, FL + 1.15, d=-.05, deep=.06, pitch=.13, rim='dark')
    W.box(-5.0, -4.2, FL + .7, FL + 1.1, -.03, .02, 'soot', .01)
    W.box(-4.9, -4.7, FL + .85, FL + .95, -.045, -.02, 'green', 0)
    for z, q, m in ((-1.0, .13, 'rust'), (-.62, .08, 'steel'), (.9, .10, 'rust')):
        k.tube((-7.1, -.85, z), (-4.56, -.85, z), q, m, n=12, caps=False)


def crowd(x):
    r = random.Random(11)
    for a, z, yaw, pose in ((-2.6, 4.3, .1, 'stand'), (-1.6, 5.7, 0, 'tablet'), (1.2, 4.9, .2, 'stand'), (2.2, 5.6, -.3, 'folded'), (4.6, 5.9, .6, 'stand'), (-6.55, 5.25, 2.8, 'tablet'), (6.1, -4.5, 2.0, 'talk'), (5.3, -4.9, -1.0, 'stand'), (-3.0, -3.6, 3.1, 'stand'), (-.2, -3.3, .05, 'stand'), (10.2, 2.1, 3.1, 'stand'), (1.4, -5.7, 3.1, 'stand'), (12.7, .6, -1.4, 'stand')):
        x.man(a, z, yaw + r.uniform(-.15, .15), pose)
    for s in (-1, 1):
        for i in ((0, 1, 4, 6) if s > 0 else (2, 3, 7)):
            x.man(-12.4 + 5.0 * (i + .5) / 8, s * 2.12, math.pi if s > 0 else 0, 'sit')
    x.man(3.2, 2.2, 0, 'tablet', h=FL)
    x.man(-5.7, -.7, 1.2, 'stand', h=FL)


def floors(x):
    for s in (-1, 1):
        a, b = sorted((s * 2.95, s * 6.28))
        x.floor(-10.2, a, 10.2, b)
        a, b = sorted((s * 6.2, s * 6.95))
        for e in (-1, 1):
            x.floor(e * 1.4 - 1.0, a, e * 1.4 + 1.0, b)
        a, b = sorted((s * 2.2, s * 3.0))
        x.floor(LX - .75, a, LX + .75, b)
        a, b = sorted((s * 1.4, s * 3.0))
        x.floor(2.1, a, 9.4, b)
    x.floor(-7.0, -3.0, -4.9, 3.0)
    x.floor(-12.6, -1.75, -8.75, -.55)
    x.floor(-12.6, .55, -8.75, 1.75)
    x.floor(-8.8, .45, -7.0, 1.75)
    x.floor(-8.8, -1.75, -7.0, -.45)
    x.floor(-13.5, -3.2, -12.75, 3.2)
    x.floor(-13.5, -1.6, -12.4, 1.6)
    x.floor(-13.2, 2.9, -10.2, 4.0)
    x.floor(-13.2, -4.0, -10.2, -2.9)
    x.floor(8.25, -3.0, 9.3, 3.0)
    x.floor(9.2, 1.6, 12.9, 4.0)
    x.floor(9.2, -4.0, 12.9, -1.0)
    x.floor(12.15, -3.2, 13.0, 3.2)
    x.floor(2.98, -.8, 8.3, .8, y0=FL, y1=0)
    for a, z0, b, z1 in ((1.75, -3.3, 2.98, 2.4), (1.75, 1.2, 8.6, 2.45), (1.75, -3.2, 8.6, -1.2), (-6.9, -2.3, -4.75, 2.2), (4.6, 1.2, 8.6, 4.2)):
        x.floor(a, z0, b, z1, y0=FL)


def make(finish, mode):
    k, x = City('look-isle', 171, [], paint=PAINT), Extra()
    k.signs = []
    walk = [(a, 1.65, s * z) for a in np.arange(-9.6, 9.7, 1.9) for s in (-1, 1) for z in (3.5, 5.6)]
    ends = [(a, 1.65, z) for a in (-13.2, -11.5, -9.2, -6.2, 8.8, 12.6) for z in (-2.9, -1.1, 1.1, 2.9)]
    low = [(a, FL + 1.65, z) for a in (-6.4, -5.1, 2.3, 4.2, 6.6, 8.2) for z in (-2.0, 0, 2.0)] + [(3.2, FL + 1.65, 4.0), (6, -.4, 0)]
    near = [(a, y, s * z) for a in (-34, -20, -9, 0, 9, 20, 34) for s in (-1, 1) for y, z in ((1.65, 9.5), (2, 22), (-7, 13), (-14, 24), (9, 26))]
    far = [(a, y, z) for a in (-95, -40, 40, 95) for y in (-60, -14, 6, 50) for z in (-80, 80)]
    ride = [(LX, y, z) for y in np.arange(-24, 1, 2.2) for z in (-1.2, 1.2)]
    out = near + far
    n, m = len(k.spots), len(k.areas)
    k.room('deck', 17, sun=1, eyes=walk + ends + near[::3], seen=900)
    deck(k, x)
    for s in (-1, 1):
        gate(k, x, s)
    k.room('core', 18, sun=1, eyes=walk + ends + near[::4], seen=700)
    core(k, x)
    stair(k)
    gain(k, n, m, 1.3)
    n, m = len(k.spots), len(k.areas)
    k.room('wait', 18, sun=1, eyes=walk + ends + near[::4], seen=500)
    wait_room(k, x)
    shop(k, x)
    gain(k, n, m, 1.3)
    k.room('screen', 14, sun=1, eyes=walk + ends + near, seen=700)
    screens(k, x)
    for s in (-1, 1):
        k.room('shut+' if s > 0 else 'shut-', 15, sun=1, eyes=[q for q in walk + near if q[2] * s >= 0], seen=700)
        doors(k, x, s)
        k.room('lift+' if s > 0 else 'lift-', 15, sun=1, eyes=[q for q in walk if q[2] * s >= 0], seen=500)
        look_lift.leaves(k, x, s, 0, 'lift+' if s > 0 else 'lift-')
    k.room('canopy', 11, sun=1, eyes=walk + ends + out, seen=3000)
    canopy(k, x)
    n, m = len(k.spots), len(k.areas)
    k.room('freight', 13, sun=1, eyes=low + ride[::2] + walk[::5] + near[::3], seen=500)
    freight(k, x)
    gain(k, n, m, 5.5)
    k.room('body', 9, sun=1, eyes=out + low[::4], seen=9000)
    body(k)
    k.room('shaft', 6, sun=1, eyes=out + ride, seen=9000)
    shaft(k)
    k.room('service', 9, sun=1, eyes=out + ride[::3], seen=2500)
    service(k, x)
    glass_shaft(x)
    k.room('head', 8, sun=1, eyes=out + walk[::6], seen=9000)
    head(k)
    k.room('rail', 7, sun=1, eyes=out + walk[::6], seen=6000)
    for s in (-1, 1):
        girder(k, -36, 36, s * STOP)
    crowd(x)
    floors(x)
    k.group = 0
    for a in (-12.5, -10, -7, -3, 0, 3, 6.5, 10, 12.8):
        for z in (-5, -1.5, 1.5, 5):
            k.probe((a, 1.15, z))
    for a in (-5.6, 2.4, 6):
        for z in (-2, 2):
            k.probe((a, FL + 1.15, z))
    finish(k, x, 'isle')
