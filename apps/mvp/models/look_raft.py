"""Variant A, «Подвесная»: a deck of 60 x 12 m that hangs under a rail.

The deck is thin, the mass is over the heads and the way it all hangs can be
read from afar: rail, wheels, frames, deck, air under it. One frame every 9 m
with cut corners, as the doors of the port's stop; between them bays of 3 m:
screen, door, screen. The hulls over the ceiling are thick at the bogies and
thin at the bows: the depth follows the force.
"""
import math

import numpy as np

from city import City, grid
from look_parts import (BAYS, BOGIES, FIRE, GOLD, RIBS, WARMW, Extra, leaning, light_word, quad2, seat_row, tapered, wall_at)

Z0, Z1, SH = 5.92, 5.42, 3.05       # a post's foot, its shoulder, how high the shoulder is
C1, CY = 3.95, 4.55                 # where the cut corner meets the ceiling
BOW, NOSE = 30.0, 3.3               # the bow: how far, how wide its flat front is


def rib(k, x, bogie):
    """A frame round the deck: belly, post, cut corner, ceiling; its yellow plate outside, a lamp at its foot."""
    for s in (-1, 1):
        deep = 1.35 if bogie else .95
        tapered(k, (x, -.40, 0), (x, -.40, s * 5.9), .40, deep, .34, 'dark', n=4, cut=.04)
        pts = [((x, -.42, s * 6.02), (x, SH, s * Z1 + s * .06)), ((x, SH, s * Z1 + s * .06), (x, CY + .06, s * C1)), ((x, CY + .06, s * C1), (x, 5.02, s * 1.62))]
        for i, (p, q) in enumerate(pts):
            p, q = np.array(p), np.array(q)
            A = (q - p) / np.linalg.norm(q - p)
            out = np.cross(A, (1, 0, 0))
            out = out if out @ np.array((0, .4, s)) > 0 else -out
            c = out * .14
            k.bar(p + c, q + c, .46, .40, 'dark', up=out, cut=.05, more=.10)
            k.bar(p + out * .36, q + out * .36, .56, .05, 'mustard', up=out, cut=.012, more=.13)
            for o in (-.17, .17):
                k.bar(p - out * .065 + (o, 0, 0), q - out * .065 + (o, 0, 0), .045, .03, 'mustard' if i < 2 else 'sand', up=out, cut=.005, more=-.02)
        w = leaning(k, s, Z0, Z1, SH)
        w.box(x - .25, x + .25, .02, .92, -.10, .04, 'hazard', .01)
        w.box(x - .33, x + .33, .0, .16, -.24, .06, 'dark', .03)
        w.box(x - .20, x + .20, .05, .11, -.262, -.24, 'amber', 0)
        w.box(x - .05, x + .05, 1.25, 2.55, -.105, -.07, 'cold', 0)
        k.spot((x, .18, s * 5.45), (x, 0, s * 4.2), FIRE, 2.2, angle=150, soft=.9, radius=.12, air=0)


def deck(k, x):
    """Plates, a rough strip by the doors, paint: a number on every door's place, arrows, the line's name in the middle."""
    xs = [-27, -24, -21, -18, -15, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15, 18, 21, 24, 27]
    k.plates(xs, [-4.7, -2.35, 0, 2.35, 4.7])
    f = k.ground(0)
    for s in (-1, 1):
        for a, b in zip(RIBS, RIBS[1:]):
            k.box((a + .02, -.07, s * 4.72), (b - .02, .004, s * 5.02), 'mustard', .006)
            k.box((a + .02, -.07, s * 5.04), (b - .02, .0, s * 5.90), 'dark', .006)
        for c in BAYS:
            # A rough steel step in the doorway, lit from under its edge.
            for j in range(9):
                k.box((c - 1.42, .0, s * (5.10 + j * .085)), (c + 1.42, .012, s * (5.135 + j * .085)), 'steel', 0)
            g = k.ground(0, '-z' if s < 0 else '+z')
            t = c if s < 0 else -c
            k.hatch(g, t - 1.5, t - .55, 3.35, 4.55, 'mustard', .46)
            k.hatch(g, t + .55, t + 1.5, 3.35, 4.55, 'mustard', .46, lean=-1)
            for j in range(3):
                k.chevron(g, t, 3.55 + j * .36, .34, 'ink' if j else 'mustard')
            for u in (-1.55, 1.55):
                k.stripe(g, t + u - .04, t + u + .04, 2.6, 4.65, 'mustard')
            k.word(g, t, 2.62, .52, str(BAYS.index(c) + 1), 'ink')
    # Lines along: who walks keeps to the middle of each side.
    for z in (-2.05, 2.05):
        for i in range(27):
            a = -26.6 + i * 2
            k.stripe(f, a, a + 1.1, -z - .035, -z + .035, 'ink')
    for x in (-22.5, 22.5):
        for up, s in (('-z', 1), ('+z', -1)):
            g = k.ground(0, up)
            k.word(g, x * s, .2, 1.1, 'К1', 'ink')


def edge(k):
    """The thin edge of the deck: a slanted fascia in panels, one warm line of light sixty metres long under it."""
    for s in (-1, 1):
        w = k.slope((0, -.95, s * 5.15), (0, -.02, s * 6.16), (1, 0, 0))
        L = 1.37
        for i in range(18):
            a, b = -27 + i * 3, -24 + i * 3
            w.box(a + .025, b - .025, .10, L - .10, -.02, .22, ('slate', 'dark', 'slate', 'wall', 'dark', 'slate')[i % 6], .04)
        w.box(-27, 27, L - .10, L, -.05, .20, 'mustard', .02)
        # The line that is read from afar: warm light in a slot of the fascia, from bow to bow.
        for a, b in zip(RIBS, RIBS[1:]):
            w.box(a + .36, b - .36, .98, 1.12, -.045, .0, 'soot', .01)
            w.box(a + .42, b - .42, 1.01, 1.09, -.06, -.03, 'warm', 0)
        k.box((-26.6, -1.00, s * 5.02), (26.6, -.93, s * 5.20), 'dark', .01)
        for a, b in zip(RIBS, RIBS[1:]):
            k.box((a + .45, -1.03, s * 5.04), (b - .45, -.995, s * 5.18), 'warm', 0)
        for c in BAYS:
            k.number(w, c, .12, .74, str(BAYS.index(c) + 1), 'ink', -.026)
    k.box((-27, -.42, -5.6), (27, -.07, 5.6), 'dark', .02)


def belly(k):
    """What hangs under the deck: two girders, cross beams, mains, boxes of the lifts at the bogies' places."""
    for z in (-3.5, 3.5):
        k.ibeam((-27, -.92, z), (27, -.92, z), .34, .90, 'dark', edge='slate')
    for i in range(37):
        x = -27 + i * 1.5
        if all(abs(x - r) > .4 for r in RIBS):
            for s in (-1, 1):
                tapered(k, (x, -.42, 0), (x, -.42, s * 5.3), .14, .55, .16, 'dark', n=2, cut=.01)
    for z, r, m in ((-1.0, .20, 'rust'), (-.5, .13, 'rust'), (.75, .17, 'steel'), (1.2, .10, 'rubber')):
        k.tube((-26, -1.15, z), (26, -1.15, z), r, m, n=12, caps=True)
    for x in BOGIES:
        k.box((x - 2.6, -2.05, -2.7), (x + 2.6, -.8, 2.7), 'slate', .30)
        k.box((x - 1.9, -2.20, -1.9), (x + 1.9, -2.0, 1.9), 'dark', .06)
        for s in (-1, 1):
            k.box((x - 2.0, -1.52, s * 2.68), (x + 2.0, -1.40, s * 2.74), 'amber', 0)
            k.box((x - 2.3, -1.95, s * 2.66), (x + 2.3, -1.72, s * 2.73), 'hazard', 0)
        k.box((x - .25, -2.30, -.25), (x + .25, -2.18, .25), 'red' if x else 'cold', 0)


def side(k, x):
    """Screens and doors in the open side: glass to 2 m in a dark frame, a yellow hand, portals with cut corners."""
    for s in (-1, 1):
        w = leaning(k, s, Z0, Z1, SH)
        up = lambda t, y, d=0.0: w.p(t, y, d)  # noqa: E731
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            for t0, t1 in ((a + .26, c - 1.86), (c + 1.86, b - .26)):
                w.box(t0, t1, .06, .56, -.02, .07, 'slate', .02)
                w.box(t0, t1, .0, .08, -.05, .09, 'dark', .01)
                k.hatch(w, t0 + .1, t1 - .1, .14, .26, 'mustard', .30, -.026)
                for t in (t0 + .03, (t0 + t1) / 2, t1 - .03):
                    w.box(t - .025, t + .025, .5, 2.02, -.015, .055, 'dark', .008)
                w.box(t0, t1, 2.00, 2.06, -.03, .07, 'dark', .012)
                w.box(t0, t1, 1.02, 1.10, -.17, -.09, 'mustard', .02)
                for t in (t0 + .25, t1 - .25):
                    w.box(t - .02, t + .02, 1.0, 1.06, -.12, .0, 'dark', 0)
                x.pane(up(t0, .56, .02), up(t1, .56, .02), up(t1, 2.0, .02), up(t0, 2.0, .02))
            # The rest of the opening is glass too: at 40 m/s an open door would be a gale.
            x.pane(up(c - 1.2, 1.17, .04), up(c + 1.2, 1.17, .04), up(c + 1.2, 2.62, .04), up(c - 1.2, 2.62, .04))
            x.pane(up(a + .26, 2.06, .03), up(b - .26, 2.06, .03), up(b - .26, SH - .13, .03), up(a + .26, SH - .13, .03))
            k.gate(w, c - 1.5, c + 1.5, 2.62, corner=.50, jamb=.30, d0=-.20, d1=.14, lit='cold')
            # Its leaves are shut on the way: half a man high, a yellow and black seam.
            for e in (-1, 1):
                p, q = sorted((c + e * .03, c + e * 1.47))
                w.box(p, q, .06, 1.12, .0, .07, 'slate', .02)
                w.box(p, q, 1.10, 1.17, -.02, .09, 'mustard', .015)
                w.box(p + .12, q - .12, .74, .80, -.012, .0, 'signal', 0)
                k.hatch(w, p + .06, q - .06, .16, .52, 'mustard', .34, -.006, lean=e)
            w.box(c - .42, c + .42, 2.72, 2.90, -.26, -.18, 'soot', .02)
            w.box(c - .36, c + .36, 2.78, 2.84, -.275, -.25, 'signal', 0)
        # The beam of the shoulders ties the frames, a lamp line in its throat.
        w.box(-27, 27, SH - .13, SH + .17, -.16, .22, 'dark', .04)
        w.box(-27, 27, SH + .10, SH + .165, -.185, -.14, 'mustard', .01)
        w.box(-27, 27, SH - .12, SH - .06, .20, .25, 'mustard', .01)


def roof(k):
    """Slats in the cut corner, a calm ceiling, two lines of light along it, the mains between them."""
    for s in (-1, 1):
        u = k.slope((0, SH + .10, s * (Z1 - .02)), (0, CY + .05, s * (C1 + .02)), (1, 0, 0))
        L = math.hypot(CY - SH - .05, Z1 - C1 - .04)
        for a, b in zip(RIBS, RIBS[1:]):
            for i in range(9):
                y = .20 + (L - .30) * i / 8
                c = u.p((a + b) / 2, y, .10)
                turn = u.Y * .72 + u.D * .70
                k.bar(np.array(c) - (( b - a) / 2 - .28, 0, 0), np.array(c) + ((b - a) / 2 - .28, 0, 0), .035, .20, 'slate' if i % 2 else 'dark', up=turn, cut=.006)
            for t in (a + 3, b - 3):
                u.box(t - .05, t + .05, .05, L, .12, .22, 'dark', .01)
            # The ceiling: three broad panels a bay, a seam of shade between them.
            for j in range(3):
                p, q = a + .3 + j * 2.8, a + .3 + (j + 1) * 2.8
                k.box((p + .03, 4.66, s * 1.95), (q - .03, 4.80, s * 3.92), 'pale', .03)
            # The line of light: a long lens in a dark trough, its spill on the ceiling's edge.
            k.box((a + .28, 4.58, s * 1.40), (b - .28, 4.86, s * 1.90), 'dark', .02)
            k.box((a + .42, 4.555, s * 1.52), (b - .42, 4.585, s * 1.74), 'warm', 0)
            k.area(((a + b) / 2, 4.52, s * 1.7), (0, -1, s * .25), b - a - .9, .22, WARMW, 20)
            k.area(((a + b) / 2, 3.0, s * 2.8), (0, 1, 0), b - a - 1, 1.6, WARMW, 5)
        for a, b in zip(RIBS, RIBS[1:]):
            k.spot(((a + b) / 2, 4.5, s * 2.6), ((a + b) / 2, 0, s * 3.4), GOLD, 17, angle=88, soft=.8, radius=.3, air=.45)
    # Between the lines: a dark throat with the mains and cables, seen from below.
    k.box((-27, 5.30, -1.42), (27, 5.36, 1.42), 'soot', 0)
    for z, y, r, m in ((-.85, 4.98, .15, 'rust'), (-.45, 4.98, .15, 'rust'), (.15, 5.05, .07, 'steel'), (.38, 5.05, .07, 'rubber'), (.60, 5.05, .07, 'mustard'), (.95, 5.0, .11, 'steel')):
        k.tube((-26.8, y, z), (26.8, y, z), r, m, n=14 if r > .1 else 9, caps=False)
    for i in range(19):
        x = -27 + i * 3
        k.box((x - .05, 4.74, -1.42), (x + .05, 5.3, 1.42), 'dark', .012)


# A hump over a bogie: metres along the way from its middle, how high.
HUMP = [(-8.7, .30), (-5.6, 1.75), (-3.3, 2.45), (3.3, 2.45), (5.6, 1.75), (8.7, .30)]


def hulls(k):
    """The machine hulls over the ceiling, one on each side of the rail: smooth humps over the bogies, a thin roof between and at the bows.

    Their skins are calm; what is small lies in slots: a louvre, a line of lamps, a row of hatches."""
    base, lean, zb, zi = 5.34, .40, 4.05, 1.74
    for s in (-1, 1):
        w = k.slope((0, base, s * zb), (0, base + 1, s * (zb - lean)), (1, 0, 0))
        g = math.hypot(1, lean)
        # The roof's own layer: a chamfered slab, the company's yellow line from bow to bow.
        for i in range(9):
            a, b = -27 + i * 6, -21 + i * 6
            k.box((a + .02, 4.84, s * 1.66), (b - .02, base, s * 4.22), 'dark', .14)
        k.box((-27, base - .16, s * 4.19), (27, base - .04, s * 4.26), 'mustard', .015)
        for q in BOGIES:
            for (x0, h0), (x1, h1) in zip(HUMP, HUMP[1:]):
                o = lambda x, h: (q + x, base + h, s * (zb - lean * h))  # noqa: E731
                n = lambda x, h: (q + x, base + h, s * zi)  # noqa: E731
                f = [o(x0, 0), o(x1, 0), o(x1, h1), o(x0, h0)]
                t = [o(x0, h0), o(x1, h1), n(x1, h1), n(x0, h0)]
                i = [n(x0, h0), n(x1, h1), n(x1, 0), n(x0, 0)]
                for r, m in ((f, 'slate'), (t, 'slate'), (i, 'dark')):
                    r = r if s > 0 else [r[1], r[0], r[3], r[2]]
                    k.sheet([[r[0], r[1]], [r[3], r[2]]], m)
            for x0, x1, h in ((-8.7, -8.7, .30), (8.7, 8.7, .30)):
                k.box((q + x0 - .06, base - .02, s * zi), (q + x0 + .06, base + h, s * (zb - lean * h)), 'dark', .02)
            # The ribs of the hump go on from the frames below, in yellow.
            for d in (-3.3, 3.3):
                w.box(q + d - .13, q + d + .13, .02, 2.45 * g, -.07, .05, 'dark', .03)
                w.box(q + d - .05, q + d + .05, .10, 2.45 * g - .1, -.095, -.06, 'mustard', .01)
                k.box((q + d - .13, base + 2.43, s * zi), (q + d + .13, base + 2.52, s * (zb - lean * 2.45)), 'dark', .03)
            k.louvre(w, q - 2.9, q - .5, .45, 1.45, d=-.05, deep=.10, pitch=.17, rim='dark')
            w.box(q - 2.9, q + 2.9, 1.72, 1.80, -.045, .02, 'amber', 0)
            for j in range(3):
                w.box(q + .1 + j * .95, q + .9 + j * .95, .48, 1.42, -.04, .06, 'dark', .04)
                w.box(q + .3 + j * .95, q + .7 + j * .95, .86, .93, -.055, -.03, 'steel', .01)
            k.word(w, q, 1.98, .46, 'КАСКАД', 'ink', -.012, wide=1.25)
        for q in (-9, 9):
            # Between the humps: mains on the roof, a pair of vents.
            for j, (z, r, m) in enumerate(((2.3, .15, 'rust'), (2.75, .15, 'rust'), (3.2, .10, 'steel'))):
                k.tube((q - 1.6, base + .22, s * z), (q + 1.6, base + .22, s * z), r, m, n=12)
            k.box((q - .22, base, s * 2.0), (q + .22, base + .45, s * 3.5), 'dark', .04)
        for q in (-26.3, 26.3):
            k.box((q - .5, base, s * 2.6), (q + .5, base + .3, s * 3.3), 'dark', .08)
            k.box((q - .12, base + .3, s * 2.85), (q + .12, base + .48, s * 3.05), 'red' if q < 0 else 'cold', 0)


def bogie(k, x):
    """The clutch on the rail: four big wheels a side, their yellow arms, springs, hoses to the hulls."""
    for s in (-1, 1):
        for d in (-1.35, 1.35):
            k.wheel((x + d, 6.70, s * 1.46), 'z', .50, wide=.30, mat='mustard', spokes=5, n=18)
            k.wheel((x + d, 5.58, s * 1.40), 'z', .26, wide=.20, mat='steel', spokes=4, n=14)
        k.box((x - 2.35, 6.55, s * 1.72), (x + 2.35, 6.95, s * 1.98), 'dark', .06)
        for d in (-2.0, 0, 2.0):
            k.bar((x + d * .85, 7.05, s * 1.86), (x + d, 5.2, s * 1.86), .36, .30, 'mustard', up=(0, 0, 1), cut=.04)
        k.box((x - .75, 6.9, s * 1.66), (x + .75, 7.55, s * 2.05), 'mustard', .08)
        k.box((x - .55, 7.05, s * 2.03), (x + .55, 7.35, s * 2.08), 'soot', 0)
        for d in (-.9, .9):
            k.tube((x + d, 5.35, s * 2.3), (x + d, 7.0, s * 2.1), .13, 'steel', n=12)
            k.tube((x + d, 5.35, s * 2.3), (x + d, 6.2, s * 2.2), .19, 'dark', n=14)
        k.box((x - .28, 7.58, s * 1.72), (x + .28, 7.74, s * 1.98), 'amber', 0)


def bow(k, x, e):
    """The bow: the deck runs out to a flat front with cut corners, a screen that leans out, a low roof over it, lamps and the line's number below."""
    A, B, C, D = (27 * e, 5.92), (BOW * e, NOSE), (BOW * e, -NOSE), (27 * e, -5.92)
    P = lambda q, y: (q[0], y, q[1])  # noqa: E731
    quad2(k, P(A, .0), P(B, .0), P(C, .0), P(D, .0), 'plate')
    quad2(k, P(A, -.45), P(B, -.45), P(C, -.45), P(D, -.45), 'dark')
    g = k.ground(0, '+x' if e > 0 else '-x')
    k.hatch(g, -2.8, 2.8, 29.35, 29.75, 'mustard', .42)
    k.word(g, 0, 28.3, .42, 'ЗА ЧЕРТУ НЕ ЗАХОДИТЬ', 'ink', wide=.9)
    pc, up = [], None
    for i, (a, b) in enumerate(((A, B), (B, C), (C, D))):
        a, b = np.array((a[0], 0, a[1])), np.array((b[0], 0, b[1]))
        L = float(np.linalg.norm(b - a))
        T = (b - a) / L
        out = np.cross(T, (0, 1, 0))
        out = out if out @ np.array((e, 0, 0)) > 0 else -out
        w = wall_at(k, a, T, out, .20)
        w.t0, w.t1 = 0, L
        low = wall_at(k, a, T, out, -.55)
        # Below: a chin that goes in, lamps in it. Above: a parapet, the glass, the visor.
        low.box(.03, L - .03, -1.30, -.06, -.10, .14, 'slate' if i != 1 else 'dark', .05)
        low.box(.0, L, -.10, .02, -.08, .18, 'mustard', .02)
        w.box(.02, L - .02, .02, .98, -.02, .16, 'dark', .04)
        w.box(.0, L, .96, 1.05, -.16, .19, 'mustard', .02)
        k.hatch(w, .15, L - .15, .16, .40, 'mustard', .40, -.028)
        n = 4 if i == 1 else 2
        for j in range(n + 1):
            t = min(L - .05, max(.05, L * j / n))
            w.box(t - .05, t + .05, 1.0, 3.85, -.02, .12, 'dark', .015)
        w.box(.0, L, 3.75, 4.35, -.10, .26, 'dark', .05)
        w.box(.0, L, 3.72, 3.79, -.13, -.06, 'mustard', .01)
        w.box(.2, L - .2, 4.28, 4.37, .24, .30, 'warm', 0)
        x.pane(w.p(0, 1.05, .05), w.p(L, 1.05, .05), w.p(L, 3.75, .05), w.p(0, 3.75, .05))
        W = Outside(w)
        if i == 1:

            k.word(W, L / 2, .22, .60, 'КОЛЬЦО 1', 'ink', -.165)
            for t in (.75, L - .75):
                p = np.array(w.p(t, -.40, .16))
                k.flood(p, p + np.array((e * 10, -1.2, 0)), .62, 'cold')
        else:
            W.box(L / 2 - .5, L / 2 + .5, .42, .56, -.185, -.15, 'red' if e < 0 else 'cold', 0)
        pc.append(w)
    # The visor's roof and the bow's ceiling.
    y = 4.40
    R = [np.array((27 * e, y, 4.1)), np.array(((BOW + .75) * e, y - .12, 2.9)), np.array(((BOW + .75) * e, y - .12, -2.9)), np.array((27 * e, y, -4.1))]
    quad2(k, *R, 'wall')
    U = [r + (0, .5, 0) for r in R]
    U[1], U[2] = U[1] - (0, .22, 0), U[2] - (0, .22, 0)
    quad2(k, *U, 'dark')
    for a, b, c, d in zip(R, R[1:], U[1:], U):
        quad2(k, a, b, c, d, 'slate')
    k.box((27.1 * e, 4.26, -1.7), (29.6 * e, 4.34, -1.45), 'warm', 0)
    k.box((27.1 * e, 4.26, 1.45), (29.6 * e, 4.34, 1.7), 'warm', 0)
    k.area((28.4 * e, 4.2, 0), (0, -1, 0), 2.2, 3.4, WARMW, 9)
    # A yellow bar to lean on, where the way ahead is seen whole.
    k.tube((BOW * e - .45 * e, 1.0, -NOSE + .2), (BOW * e - .45 * e, 1.0, NOSE - .2), .035, 'mustard', n=12)
    for z in (-2.8, -1, 1, 2.8):
        k.tube((BOW * e - .45 * e, 0, z), (BOW * e - .45 * e, 1.0, z), .025, 'dark', n=8)


class Outside:
    """The same wall read from its other side."""

    def __init__(self, w):
        self.k, self.o, self.T, self.Y, self.D = w.k, w.o, w.T, w.Y, -w.D
        self.right, self.flat = -w.right, w.flat

    def __getattr__(self, n):
        from city import Plane
        return lambda *a, **o: getattr(Plane, n)(self, *a, **o)


def inside(k, x):
    """Islands of seats at the frames, back to back; a lit board at each end; bars to hold on to."""
    for r in RIBS[1:-1]:
        a, b = r - 1.95, r + 1.95
        for s in (-1, 1):
            seat_row(k, s * .07, s, a + .12, b - .12, 5)
        k.box((a, .0, -.10), (b, 1.28, .10), 'dark', .03)
        k.box((a - .02, 1.26, -.12), (b + .02, 1.33, .12), 'mustard', .015)
        for t, o in ((a, -1), (b, 1)):
            k.box((t - .10, 0, -.50), (t + .10, 2.30, .50), 'dark', .05)
            k.box((t - .13, .0, -.55), (t + .13, .12, .55), 'steel', .03)
            for q in (.60, 2.22):
                k.box((t - .12, q, -.52), (t + .12, q + .05, .52), 'mustard', .01)
            w = k.side([t - .10, 0, 0, t + .10, 0, 0], '+x' if o < 0 else '-x')
            w = wall_at(k, (t + o * .10, 0, 0), (0, 0, 1), (-o, 0, 0))
            w.box(-.40, .40, .78, 2.10, -.012, .02, 'soot', .0)
            light_word(k, w, 0, 1.66, .24, 'К1', 'warm', -.016)
            for j, m in enumerate(('ink', 'ink', 'mustard')):
                w.box(-.30, .30 - j * .12, 1.44 - j * .16, 1.49 - j * .16, -.02, .0, m, 0)
            w.box(-.30, .30, .90, .95, -.02, .0, 'amber', 0)
            k.area((t + o * .22, 1.5, 0), (o, -.2, 0), .7, 1.0, GOLD, 1.2)
        # Bars over the seats, held from the ceiling.
        for z in (-.62, .62):
            k.tube((a - .1, 2.12, z), (b + .1, 2.12, z), .028, 'mustard', n=10)
            for t in (a + .1, b - .1):
                k.tube((t, 2.12, z), (t, 4.6, z * 1.9), .024, 'dark', n=8)
        for s in (-1, 1):
            for j in range(5):
                if (j * 7 + r + (s > 0) * 3) % 4 != 0:
                    x.man(a + .12 + (b - a - .24) * (j + .5) / 5, s * .42, math.pi if s > 0 else 0, 'sit')
    # Boards across the way: where the platform goes.
    for i, t in enumerate((-13.5, 13.5)):
        for o in (-1, 1):
            w = wall_at(k, (t + o * .07, 0, 0), (0, 0, 1), (-o, 0, 0))
            w.box(-2.3, 2.3, 3.42, 4.02, .0, .07, 'soot', .02)
            light_word(k, w, 0, 3.60, .26, 'СТУПЕНИ · 2 МИН', 'warm', -.006)
            w.box(-2.36, 2.36, 4.00, 4.05, -.03, .07, 'mustard', .01)
            w.box(-2.36, 2.36, 3.38, 3.43, -.03, .07, 'mustard', .01)
        for z in (-1.9, 1.9):
            k.tube((t, 4.0, z), (t, 4.6, z), .03, 'dark', n=8)


def crowd(x):
    """Who rides: at the glass, at the bows, in twos and threes. 60 x 12 m holds 1440; here is a quiet hour."""
    import random
    r = random.Random(12)
    for s in (-1, 1):
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            for t0, t1 in ((a + .5, c - 2.1), (c + 2.1, b - .5)):
                n = r.choice((0, 1, 1, 2, 2))
                for i in range(n):
                    x.man(t0 + (t1 - t0) * (i + .5) / n + r.uniform(-.15, .15), s * 5.20, (math.pi if s > 0 else 0) + r.uniform(-.25, .25), r.choice(('lean', 'lean', 'stand', 'folded')))
            if r.random() < .75:
                u, z = c + r.uniform(-1.2, 1.2), s * r.uniform(2.4, 3.2)
                x.man(u - .38, z, -math.pi / 2, 'talk')
                x.man(u + .38, z + .1, math.pi / 2, r.choice(('stand', 'folded', 'talk')))
            for _ in range(r.choice((1, 2, 2))):
                x.man(c + r.uniform(-3.8, 3.8), s * r.uniform(1.6, 4.3), r.uniform(0, 6.28), r.choice(('stand', 'tablet', 'folded', 'stand')))
    for e in (-1, 1):
        for z, p in ((-2.3, 'lean'), (-1.3, 'lean'), (.7, 'lean'), (2.2, 'stand')):
            x.man(e * 29.15, z, -e * math.pi / 2, p)
        x.man(e * 27.7, 3.6, 2.2, 'tablet')
    x.stroll([-25, 2.05], [25, 2.05], 3)
    x.stroll([25, -2.05], [-25, -2.05], 3)


def make(finish, mode):
    k, x = City('look-raft', 91, []), Extra()
    k.signs = []
    E = [(a, 1.65, z) for a in np.arange(-26, 27, 3.1) for z in (-4.4, -2.2, 0, 2.2, 4.4)]
    near = [(a, y, z) for a in np.arange(-44, 45, 8) for y, z in ((1.65, 10), (1.65, -10), (-6, 9), (-6, -9), (9, 11), (9, -11), (4, 20), (4, -20))]
    far = [(a, y, z) for a in (-120, -60, 0, 60, 120) for y in (-60, 5, 60) for z in (-90, 90)] + [(-90, y, 0) for y in (-14, 2, 14)] + [(90, y, 0) for y in (-14, 2, 14)]
    k.room('deck', 20, sun=1, eyes=E + near[::2], seen=900)
    deck(k, x)
    for r in RIBS:
        rib(k, r, r in BOGIES)
    side(k, x)
    roof(k)
    for e in (-1, 1):
        bow(k, x, e)
    k.room('things', 26, sun=1, eyes=E + near[::4], seen=220)
    inside(k, x)
    k.room('hull', 9, sun=1, eyes=near + far + E[::3], seen=4000)
    edge(k)
    belly(k)
    hulls(k)
    for b in BOGIES:
        bogie(k, b)
    crowd(x)
    x.floor(-27, -5.2, 27, 5.2)
    for e in (-1, 1):
        x.floor(*sorted((27 * e, 29.5 * e))[:1], -3.6, sorted((27 * e, 29.5 * e))[1], 3.6)
    k.group = 0
    for p in grid([-28, 0, -5, 28, 4, 5], 2.4, (1.15,), .4):
        k.probe(p)
    finish(k, x, 'raft')
