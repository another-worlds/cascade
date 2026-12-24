"""The car of a local line: the big train's younger brother.

The schemes say what stands where and why (docs/design/city-update/local.md): one
dark gate in the middle with two doors a side and two boxes of the city under it,
a light room before it and one behind it, 148 people, a car every 90 seconds. It
hangs in the slot of a light box girder (look_mono.py). Samples: the CityFlight
train of Area18 for the hull, the H-Bahn of Dortmund for how it hangs
(docs/design/city-update/local-look.md).

    x  -8       -3        3        8          z  -3.2  0  3.2
        /-------|  neck   |-------\\   3.1        /--------\\
       | stand  |  gate   | benches |              | people  |   0 .. 2.42
        \\______|_________|______ /  -0.3         \\________/
                | box box |                         [box][box]  -1.66
"""
import math
import random

import numpy as np

from city import City
from look_parts import Extra, wall_at
from look_raft import Outside
from look_rooms import PAINT, bands, behind, citybox, facet, frame8, lamp, skin
from look_train import gain, panes, pierced

IN, OUT, GO = 2.62, 2.92, 3.20       # the inner face of a side, the hull, the face of the gate
G, H, DH = 3.0, 2.42, 2.15           # half of the gate, the ceiling, a door
DC, DW = 1.40, 1.20                  # a door: its middle, its half
A, B, C = (G, OUT), (6.2, OUT), (8.0, 1.66)      # the plan of a room: the side, the cut corner, the front
BOX = -1.63                          # the foot of the two boxes
SKIN = .30
GLASS = (.40, 2.12)


def side_wall(k, s, z=IN, y=0.0):
    return wall_at(k, (0, y, s * z), (1, 0, 0), (0, 0, s))


def segments(e):
    """The five walls of a room, from the gate round the nose and back: (wall seen from inside, its length, kind)."""
    P = [A, B, C, (C[0], -C[1]), (B[0], -B[1]), (A[0], -A[1])]
    for i, (p, q) in enumerate(zip(P, P[1:])):
        a, b = np.array((e * p[0], 0, p[1])), np.array((e * q[0], 0, q[1]))
        L = float(np.linalg.norm(b - a))
        T = (b - a) / L
        o = np.cross(T, (0, 1, 0))
        o = o if o @ (np.array((e * 5.0, 0, 0)) - (a + b) / 2) < 0 else -o
        yield wall_at(k_of(e), a - o * SKIN, T, o), L, ('side', 'corner', 'front', 'corner', 'side')[i]


def k_of(_e):
    return KIT[0]


KIT = [None]


def cabin(k, x, e, low):
    """A room's hull: one long window from the gate round the corner to the front, a brow over it, a chin, the line's colour, a dark foot."""
    for w, L, kind in segments(e):
        W = Outside(w)
        g0, g1 = {'side': (.36, L - .10), 'corner': (.09, L - .09), 'front': (.09, L - .09)}[kind]
        if kind == 'side' and (w.p(0, 0)[0] * e) > 4:      # the second side runs back to the gate
            g0, g1 = L - g1, L - g0
        hole = [(g0, g1, *GLASS)]
        c = .32 if kind == 'side' else .09
        pierced(k, w, 0, L, 0, H, hole, .0, .10, low, c, 'dark')
        bands(k, w, .0, L, -.10, 2.30, hole, .13, SKIN, 'white', c)
        panes(x, w, hole, .19)
        if kind == 'side':
            frame8(w, hole[0], .26, .27, .40, 'white', c)
        for t in (0, L):
            if kind != 'side':
                w.box(t - .07, t + .07, GLASS[0] - .05, GLASS[1] + .08, .08, .29, 'dark', .025)
        if kind == 'front':
            w.box(L / 2 - .045, L / 2 + .045, *GLASS, .10, .27, 'dark', .012)
        # The brow, thicker over the front; under its edge a thin lamp.
        d = {'side': .42, 'corner': .50, 'front': .54}[kind]
        w.box(-.03, L + .03, 2.14, 2.70, .12, d, 'white', .09)
        behind(k, w, 0, L, 2.56, 2.80, .24)
        if kind != 'side':
            w.box(.12, L - .12, 2.105, 2.14, .34, .43, ('cold' if e > 0 else 'red') if kind == 'front' else 'dark', 0)
            w.box(-.02, L + .02, .08, .37, .27, .40, 'white', .05)
        w.box(-.01, L + .01, -.30, -.12, .12, .34, 'orange', .025)
        w.box(.0, L, -.62, -.32, .0, .24, 'slate', .05)
        if kind == 'front':
            # The number once, and two deep lamps in the chin.
            k.word(W, L / 2, 2.24, .36, '6', 'slate', -.556)
            for t in (.48, L - .48):
                W.box(t - .30, t + .30, -.03, .17, -.36, -.26, 'dark', .03)
                W.box(t - .23, t + .23, .02, .12, -.375, -.35, 'cold' if e > 0 else 'red', 0)
        if kind != 'side':
            # A rest along the glass.
            w.box(.16, L - .16, .78, .84, -.20, -.02, 'wood', .02)
    X = lambda a, y, z: np.array((e * a, y, z))  # noqa: E731
    heart = X(5.4, 1.4, 0)
    # The head leans back to the roof; the belly draws in to a keel plate: from below it is a face too.
    T, R = 2.70, 3.10
    for s in (-1, 1):
        skin(k, (X(3.02, T, s * 3.02), X(6.24, T, s * 3.02), X(5.7, R, s * 2.05), X(3.02, R, s * 2.05)), 'white', heart)
        skin(k, (X(6.24, T, s * 3.02), X(8.14, T, s * 1.72), X(6.9, R, s * 1.16), X(5.7, R, s * 2.05)), 'white', heart)
        skin(k, (X(3.02, -.60, s * 2.86), X(6.16, -.60, s * 2.86), X(5.8, -1.05, s * 1.9), X(3.02, -1.05, s * 1.9)), 'slate', heart)
        skin(k, (X(6.16, -.60, s * 2.86), X(7.9, -.60, s * 1.6), X(6.9, -1.05, s * 1.0), X(5.8, -1.05, s * 1.9)), 'slate', heart)
        for p, q, m in ((X(6.24, T, s * 3.0), X(5.7, R, s * 2.05), 'white'), (X(8.12, T, s * 1.72), X(6.9, R, s * 1.16), 'white')):
            k.bar(p, q, .16, .12, m, cut=.03, more=.03)
    skin(k, (X(8.14, T, 1.72), X(8.14, T, -1.72), X(6.9, R, -1.16), X(6.9, R, 1.16)), 'white', heart)
    skin(k, (X(7.9, -.60, 1.6), X(7.9, -.60, -1.6), X(6.9, -1.05, -1.0), X(6.9, -1.05, 1.0)), 'slate', heart)
    # The roof: a plate and what works on it.
    k.box((e * 3.02, R - .04, -2.05), (e * 5.7, R + .05, 2.05), 'slate', .04)
    skin(k, (X(5.7, R + .03, 2.05), X(6.9, R + .03, 1.16), X(6.9, R + .03, -1.16), X(5.7, R + .03, -2.05)), 'slate', heart)
    for a, b, z0, z1, h, m in ((3.3, 4.7, .55, 1.75, .34, 'white'), (3.3, 5.3, -1.75, -.55, .26, 'dark'), (4.95, 5.5, .6, 1.6, .20, 'dark'), (5.6, 6.3, -.5, .5, .16, 'white')):
        k.box((e * a, R + .04, z0), (e * b, R + .05 + h, z1), m, .05)
    g = k.ground(R + .05 + .26, '-z')
    k.louvre(g, min(e * 3.5, e * 5.1), max(e * 3.5, e * 5.1), .72, 1.60, d=-.03, deep=.05, pitch=.15, rim='dark')
    # The keel: three plates, a dark gutter, the lamps that light the roofs below.
    k.box((e * 3.02, -1.13, -1.86), (e * 4.6, -1.03, 1.86), 'dark', .04)
    k.box((e * 4.66, -1.12, -1.80), (e * 5.85, -1.03, 1.80), 'slate', .04)
    k.box((e * 5.90, -1.11, -1.0), (e * 6.85, -1.03, 1.0), 'dark', .04)
    for z in (-1.25, 1.25):
        k.box((e * 3.3, -1.20, z - .09), (e * 5.6, -1.11, z + .09), 'dark', .03)
    k.box((e * 5.0, -1.17, -.45), (e * 5.5, -1.11, .45), 'dark', .02)
    k.box((e * 5.06, -1.18, -.36), (e * 5.44, -1.165, .36), 'cold', 0)


def cabin_floor(k, e, mat):
    X = lambda a, y, z: np.array((e * a, y, z))  # noqa: E731
    k.box((e * 3.0, -.40, -IN), (e * 6.05, -.07, IN), 'dark', .01)
    k.box((e * 3.0, -.07, -IN), (e * 6.05, .0, IN), mat, .008)
    for y, m, up in ((0.0, mat, 1), (-.40, 'dark', -1)):
        facet(k, (X(6.05, y, IN), X(7.72, y, 1.5), X(7.72, y, -1.5), X(6.05, y, -IN)), m, (0, up, 0))
    k.box((e * 3.0, H, -IN), (e * 5.9, H + .06, IN), 'pale', .01)
    facet(k, (X(5.9, H, IN), X(7.74, H, 1.52), X(7.74, H, -1.52), X(5.9, H, -IN)), 'pale', (0, -1, 0))
    # A runner of ribbed plate down the middle, seams across.
    k.box((e * 3.1, .0, -.62), (e * 7.3, .012, .62), 'plate', .004)
    for a in np.arange(3.35, 7.2, .42):
        k.box((e * a - .012, .010, -.55), (e * a + .012, .020, .55), 'dark', 0)


def gate_shell(k, x):
    """The dark gate: four pillars from the belly to the neck, two wide doors a side, one board, a freight hatch under them."""
    D = GO - IN
    for s in (-1, 1):
        w = side_wall(k, s)
        W = Outside(w)
        for e in (-1, 1):
            p, q = sorted((e * 2.62, e * G))
            m = (p + q) / 2
            w.box(p, q, -.92, 3.02, .06, D, 'slate', .13)
            k.bar((m, -.84, s * (GO - .36)), (m, -1.74, s * (GO - .86)), q - p, .72, 'slate', up=(0, .42, s * .90), cut=.11, more=.10)
            k.bar((m, 2.94, s * (GO - .36)), (m, 3.68, s * 1.9), q - p, .70, 'slate', up=(0, .84, s * .52), cut=.11, more=.10)
            t = e * 2.60
            w.box(t - .022, t + .022, -.55, 2.7, D - .24, D - .07, 'cold', 0)
            # The cheeks between the pillar and the room.
            w.box(*sorted((e * (G - .02), e * (G + .10))), -.6, 2.7, .10, .36, 'dark', .02)
        w.box(-.20, .20, -.02, 2.20, .06, D - .07, 'slate', .06)
        W.box(-.10, .10, 1.00, 1.24, -D + .03, -D + .08, 'orange', .02)
        W.box(-.055, .055, 1.06, 1.17, -D + .015, -D + .04, 'green', 0)
        W.box(-.12, .12, 1.42, 1.72, -D + .04, -D + .08, 'cyan', 0)
        w.box(-2.62, 2.62, DH, 2.24, .06, D - .04, 'dark', .02)
        for e in (-1, 1):
            w.box(e * DC - 1.02, e * DC + 1.02, DH - .035, DH, .22, .42, 'cold', 0)
            for u in (-1, 1):
                t = e * DC + u * (DW + .015)
                w.box(t - .03, t + .03, 0, DH, .20, D - .12, 'dark', .012)
        w.box(-2.62, 2.62, -.34, -.02, .06, D + .01, 'dark', .04)
        w.box(-2.6, 2.6, -.09, -.02, D - .02, D + .03, 'steel', .012)
        # The board: the line's number in its colour, where to.
        w.box(-2.62, 2.62, 2.24, 2.84, .06, D - .02, 'dark', .05)
        W.box(-2.46, 2.46, 2.31, 2.75, -D - .015, -D + .08, 'soot', .02)
        R = W.right
        W.box(R * -2.36, R * -1.80, 2.34, 2.72, -D - .03, -D, 'orange', .05)
        k.word(W, R * -2.08, 2.41, .25, '6', 'soot', -D - .036)
        k.word(W, R * .30, 2.42, .24, 'ЮГО-ЗАПАД 1', 'warm', -D - .022)
        # The head leans in to the neck, with the motors' louvre.
        h = k.slope((0, 2.84, s * (GO - .06)), (0, 3.68, s * 1.78), (1, 0, 0))
        L = math.hypot(.84, GO - .06 - 1.78)
        h.box(-2.64, 2.64, .02, L, .0, .16, 'slate', .05)
        k.louvre(Outside(h), -2.1, -.3, .45, 1.22, d=-.21, deep=.10, pitch=.16, rim='dark')
        k.louvre(Outside(h), .3, 2.1, .45, 1.22, d=-.21, deep=.10, pitch=.16, rim='dark')
        hatch_low(k, s, w, W, D)
    for e in (-1, 1):
        # The flanks one sees past the rooms.
        w = wall_at(k, (e * G, 0, 0), (0, 0, 1), (-e, 0, 0))
        w.box(-2.5, 2.5, -1.70, -1.10, .02, .22, 'slate', .05)
        w.box(-1.9, 1.9, 3.12, 3.66, .02, .22, 'slate', .05)
    k.box((-2.7, 3.60, -1.78), (2.7, 3.78, 1.78), 'slate', .05)
    # The neck: two hangers that go up into the girder's slot, a damper between them, the current's arm.
    for e in (-1, 1):
        k.box((e * 1.55 - .42, 3.70, -.50), (e * 1.55 + .42, 4.02, .50), 'dark', .06)
        k.box((e * 1.55 - .28, 3.95, -.17), (e * 1.55 + .28, 5.10, .17), 'dark', .05)
        for z in (-.30, .30):
            k.tube((e * 1.55, 3.9, z * 1.25), (e * 1.55, 4.58, z * .75), .06, 'steel', n=10)
        k.box((e * 1.55 - .30, 4.22, -.19), (e * 1.55 + .30, 4.30, .19), 'mustard', .01)
        for z in (-.36, .36):
            k.wheel((e * 1.55, 5.18, z), 'z', .24, wide=.14, mat='steel', spokes=5, n=16)
    k.tube((-1.1, 4.02, 0), (1.1, 4.02, 0), .11, 'steel', n=14)
    k.tube((-.45, 4.02, 0), (.45, 4.02, 0), .17, 'dark', n=14)
    k.box((-2.5, 3.76, .62), (-1.2, 3.98, 1.5), 'dark', .05)
    k.box((1.0, 3.76, -1.5), (2.4, 4.04, -.7), 'white', .05)


def hatch_low(k, s, w, W, D):
    """Under the doors: a striped lintel, green lamps of the lock, one box of the city a side."""
    w.box(-1.42, 1.42, -.54, -.32, -.2, D - .08, 'dark', .03)
    W.box(-1.26, 1.26, -.51, -.36, -D + .06, -D + .11, 'hazard', .015)
    for e in (-1, 1):
        t = e * 1.36
        w.box(t - .09, t + .09, -1.72, -.50, -.45, D - .10, 'dark', .03)
        W.box(t - .035, t + .035, -1.45, -.72, -D + .085, -D + .12, 'green', 0)
        u, v = sorted((e * 1.48, e * 2.62))
        w.box(u, v, -1.70, -.34, -.15, D - .30, 'slate', .05)
        k.louvre(W, u + .16, v - .16, -.92, -.48, d=-D + .24, deep=.07, pitch=.13, rim='dark')
        w.box(u + .16, v - .16, -1.56, -1.02, D - .32, D - .23, 'slate', .03)
        w.box((u + v) / 2 - .15, (u + v) / 2 + .15, -1.32, -1.27, D - .24, D - .18, 'steel', .01)
    w.box(-1.42, 1.42, -1.80, -1.68, -.45, D - .06, 'dark', .03)


def freight(k):
    """What stands under the floor, and the cradle it stands on: seen through the hatches, through the floor and from below."""
    citybox(k, 0, 1.30, 'teal', 14, 'ЦЕХ 14', y0=BOX, faces=())
    citybox(k, 0, -1.30, 'pale', 41, 'ПУСТОЙ', y0=BOX, faces=())
    # One word on the side one sees: where the box goes.
    for s, text in ((1, 'ЦЕХ 14'), (-1, 'ПУСТОЙ')):
        W = Outside(wall_at(k, (0, 0, s * 2.48), (1, 0, 0), (0, 0, s)))
        k.word(W, 0, BOX + .46, .32, text, 'ink', -.006)
        for t in (-1.0, 1.0):
            W.box(t - .06, t + .06, BOX + .14, BOX + 1.08, -.05, .02, 'teal' if s > 0 else 'pale', .015)
    for t in (-1.0, 0, 1.0):
        k.box((t - .13, -1.84, -2.7), (t + .13, -1.66, 2.7), 'dark', .03)
    for z in (-2.3, -.3, .3, 2.3):
        k.box((-2.9, -1.82, z - .08), (2.9, -1.68, z + .08), 'slate', .03)
    for e in (-1, 1):
        k.box((e * 1.5, -1.76, -2.45), (e * 2.9, -1.50, 2.45), 'dark', .04)
        k.box((e * 1.7, -1.82, -.7), (e * 2.7, -1.75, .7), 'slate', .03)
    k.box((-.30, -1.88, -.14), (.30, -1.83, .14), 'amber', 0)


def gate_room(k, x):
    """Inside the gate: two poles, a rest between them, a glazed slot in the floor over each box."""
    slot = (-.62, .62, .92, 1.62)
    for s in (-1, 1):
        z0, z1 = slot[2:]
        for a, b, p, q in ((-3, 3, 0, z0), (-3, 3, z1, IN + .10), (-3, slot[0], z0, z1), (slot[1], 3, z0, z1)):
            k.box((a, -.34, min(s * p, s * q)), (b, -.045, max(s * p, s * q)), 'dark', .008)
            k.box((a + .002, -.045, min(s * p, s * q)), (b - .002, 0, max(s * p, s * q)), 'plate', .006)
        for a, b, p, q in ((slot[0] - .05, slot[1] + .05, z0 - .05, z0), (slot[0] - .05, slot[1] + .05, z1, z1 + .05), (slot[0] - .05, slot[0], z0, z1), (slot[1], slot[1] + .05, z0, z1)):
            k.box((a, -.02, min(s * p, s * q)), (b, .008, max(s * p, s * q)), 'steel', .004)
        a, b = sorted((s * z0, s * z1))
        x.pane((slot[0], -.004, b), (slot[1], -.004, b), (slot[1], -.004, a), (slot[0], -.004, a))
        k.box((slot[0], -.10, min(s * 1.26, s * 1.28)), (slot[1], -.05, max(s * 1.26, s * 1.28)), 'steel', .004)
        k.box((-.5, -.32, s * z0 + (.0 if s > 0 else -.05)), (.5, -.27, s * z0 + (.05 if s > 0 else 0)), 'cold', 0)
        # Light strips on the sill: here one waits for the door.
        k.box((-2.55, .0, s * 2.42 - .03), (2.55, .010, s * 2.42 + .03), 'sand', 0)
        w = side_wall(k, s)
        w.box(-2.62, 2.62, 2.20, H, -.10, .08, 'slate', .03)
        w.box(-2.4, 2.4, 2.27, 2.37, -.115, -.09, 'soot', .01)
        k.word(w, 0, 2.285, .075, 'ЦЕХ 14 · АНГАР · ЮГО-ЗАПАД 1', 'amber', -.12)
        for e in (-1, 1):
            w.box(*sorted((e * 2.60, e * 2.86)), 0, H, -.05, .10, 'slate', .03)
            w.tube((e * 2.52, .85, -.08), (e * 2.52, 1.75, -.08), .018, 'orange', n=10)
        w.box(-.16, .16, 0, 2.2, -.04, .10, 'slate', .03)
        w.box(-.07, .07, 1.06, 1.20, -.06, -.03, 'orange', .012)
    k.box((-3, H, -IN), (3, H + .08, IN), 'dark', .01)
    for z in (-1.55, 1.55):
        k.box((-2.8, H - .06, z - .55), (2.8, H + .01, z + .55), 'pale', .03)
        for a in (-1.7, 0, 1.7):
            lamp(k, a, H - .06, z, 1.15, .16, 'cold', 0xe6eef2, 8, floor=0)
    k.box((-2.8, H - .13, -.85), (2.8, H, .85), 'slate', .04)
    k.box((-2.5, H - .15, -.34), (2.5, H - .12, .34), 'soot', .01)
    for i in range(9):
        k.box((-2.3 + i * .55, H - .17, -.32), (-2.27 + i * .55, H - .13, .32), 'steel', 0)
    for a in (-1.15, 1.15):
        k.tube((a, 0, 0), (a, H - .12, 0), .022, 'orange', n=12)
        k.tube((a, 0, 0), (a, .05, 0), .07, 'steel', n=16)
    k.box((-1.15, .88, -.10), (1.15, .97, .10), 'wood', .03)
    k.box((-1.1, .70, -.03), (1.1, .74, .03), 'steel', .01)
    for z in (-1.0, 1.0):
        k.tube((-2.7, 2.02, z), (2.7, 2.02, z), .016, 'steel', n=8)
        for a in np.arange(-2.4, 2.5, .6):
            strap(k, a, z)
    for e in (-1, 1):
        portal(k, e)


def portal(k, e):
    """The wall between the gate and a room: a wide way with cut corners, a map on one hand, the red box and the tools on the other."""
    w = wall_at(k, (e * (G - .16), 0, 0), (0, 0, 1), (e, 0, 0))
    pierced(k, w, -IN, IN, 0, H, [(-1.34, 1.34, 0, 2.18)], 0, .22, 'slate', .30, 'dark')
    w.box(-1.2, 1.2, 2.22, 2.38, -.03, .02, 'soot', .01)
    k.word(w, 0, 2.255, .085, 'МЕСТО ДЛЯ ТЕЛЕЖЕК' if e < 0 else 'СИДЯЧИЕ МЕСТА', 'warm', -.036)
    for s in (-1, 1):
        t = s * 1.98
        if s * e > 0:
            w.box(t - .46, t + .46, .92, 1.92, -.05, .01, 'dark', .02)
            w.box(t - .41, t + .41, .97, 1.87, -.058, -.045, 'soot', .0)
            # The line's map: a string of stops, the ring's ones bigger.
            for i in range(8):
                y = 1.08 + i * .095
                big = i in (0, 4, 7)
                w.box(t - .27 - (.022 if big else .012), t - .27 + (.022 if big else .012), y - (.022 if big else .012), y + (.022 if big else .012), -.066, -.055, 'warm' if big else 'orange', 0)
                w.box(t - .17, t + (.24 if big else .08 + .05 * (i % 3)), y - .012, y + .012, -.064, -.055, 'pale', 0)
            w.box(t - .275, t - .265, 1.08, 1.745, -.062, -.055, 'orange', 0)
        else:
            w.box(t - .40, t + .40, .20, 1.10, -.16, .01, 'wall', .03)
            w.box(t - .36, t + .02, .26, 1.04, -.175, -.15, 'orange', .02)
            w.box(t + .06, t + .36, .26, 1.04, -.172, -.15, 'slate', .02)
            k.word(w, t - .17, .60, .07, 'ПОЖАР', 'white', -.18)
            w.box(t - .40, t + .40, 1.20, 1.90, -.04, .01, 'dark', .02)
            for j, m in enumerate(('teal', 'pale', 'rust')):
                w.box(t - .34 + j * .235, t - .13 + j * .235, 1.27, 1.83, -.055, -.03, m, .01)
        w.tube((s * 1.42, .8, -.06), (s * 1.42, 1.9, -.06), .018, 'orange', n=10)


def standing(k, x):
    """The room with room: a tied trolley of tools, folded seats, a rest under the glass."""
    e = -1
    cabin_floor(k, e, 'plate')
    r = random.Random(4)
    # The trolley: two shelves of cases, a net over them, straps to the floor.
    a, b, z0, z1 = -5.9, -4.2, -2.30, -1.28
    for y in (.17, .72):
        k.box((a, y, z0), (b, y + .05, z1), 'steel', .01)
        t = a + .05
        while t < b - .3:
            l = r.choice((.34, .46, .58))
            l = min(l, b - .04 - t)
            h = r.choice((.24, .32, .40))
            k.box((t, y + .05, z0 + .06), (t + l, y + .05 + h, z1 - .06 - r.choice((0, .12))), r.choice(('teal', 'rust', 'slate', 'pale', 'orange')), .03)
            k.box((t + l / 2 - .07, y + .05 + h, (z0 + z1) / 2 - .02), (t + l / 2 + .07, y + .09 + h, (z0 + z1) / 2 + .02), 'dark', .01)
            t += l + .03
    for p in (a, b):
        for z in (z0, z1):
            k.box((p - .025, .10, z - .025), (p + .025, 1.24, z + .025), 'orange', .01)
            k.wheel((p, .085, z), 'x', .085, wide=.05, mat='dark', spokes=3, n=14)
    k.tube((b + .0, 1.10, z0), (b + .0, 1.10, z1), .02, 'steel', n=10)
    for p in (a + .3, b - .3):
        k.bar((p, 1.30, z0 - .02), (p, .01, z1 + .22), .05, .012, 'rubber', up=(1, 0, 0), cut=0)
    k.box((a - .15, .0, z0 - .12), (b + .15, .008, z1 + .25), 'hazard', 0)
    # Folded seats and a rest on the other hand.
    w = side_wall(k, 1)
    w.box(-6.0, -3.35, .46, .56, -.16, .0, 'wood', .02)
    for t in (-3.75, -4.35, -4.95):
        w.box(t - .24, t + .24, .06, .44, -.12, -.03, 'teal', .03)
    w = side_wall(k, -1)
    w.box(-6.0, -3.35, .46, .56, -.12, .0, 'wood', .02)
    straps(k, e)
    k.tube((-5.5, 0, .9), (-5.5, H, .9), .022, 'orange', n=12)
    k.tube((-6.9, 0, 0), (-6.9, H, 0), .022, 'orange', n=12)
    ceiling(k, e)


def benches(k, x):
    """The room to sit in: two rows with their backs to the sides, three seats at the nose, a table between."""
    cabin_floor(k, 1, 'wood')
    for s in (-1, 1):
        w = side_wall(k, s)
        k.shells(w, 3.30, 5.94, 5, deep=.54, mat='teal', frame='steel')
        w.box(3.24, 6.0, .925, .965, -.10, .02, 'wood', .01)
        for t in (3.27, 5.97):
            w.box(t - .02, t + .02, .0, 1.10, -.56, .0, 'slate', .02)
            w.tube((t, 1.10, -.50), (t, 1.9, -.30), .016, 'orange', n=8)
    # Under the seats: a warm strip on the floor.
    for s in (-1, 1):
        k.box((3.35, .10, s * 2.10 - .015), (5.9, .13, s * 2.10 + .015), 'warm', 0)
        k.area((4.6, .11, s * 2.05), (0, -.6, -s), 2.4, .1, 0xffc880, 1.2)
    k.box((6.78, .40, -.80), (7.20, .47, .80), 'teal', .03)
    k.box((6.82, .0, -.72), (7.14, .40, .72), 'slate', .03)
    k.box((4.30, .70, -.24), (5.10, .74, .24), 'wood', .02)
    k.tube((4.70, 0, 0), (4.70, .70, 0), .035, 'steel', n=12)
    for px, pz, m in ((4.45, .05, 'pale'), (4.92, -.08, 'orange')):
        k.tube((px, .74, pz), (px, .84, pz), .034, m, n=12)
    straps(k, 1)
    k.tube((6.2, 0, .95), (6.2, H, .95), .022, 'orange', n=12)
    k.tube((6.2, 0, -.95), (6.2, H, -.95), .022, 'orange', n=12)
    ceiling(k, 1)


def strap(k, a, z):
    """A hand to hold: a strip of rubber and a three-sided ring one sees through."""
    k.box((a - .011, 1.84, z - .007), (a + .011, 2.02, z + .007), 'rubber', 0)
    P = [(a, 1.85, z), (a - .055, 1.745, z), (a + .055, 1.745, z), (a, 1.85, z)]
    for p, q in zip(P, P[1:]):
        k.tube(p, q, .008, 'orange', n=6)


def straps(k, e):
    for z in (-1.35, 1.35):
        k.tube((e * 3.1, 2.02, z), (e * 6.3, 2.02, z), .016, 'steel', n=8)
        for a in np.arange(3.5, 6.2, .62):
            strap(k, e * a, z)
        for a in (3.3, 4.7, 6.1):
            k.box((e * a - .014, 2.02, z - .014), (e * a + .014, H, z + .014), 'steel', 0)


def ceiling(k, e):
    """A dark tray down the middle with the air and the cables, two warm lines beside it."""
    k.box((e * 3.0, H - .13, -.42), (e * 6.9, H + .01, .42), 'slate', .04)
    k.box((e * 3.2, H - .15, -.30), (e * 6.7, H - .12, .30), 'soot', .01)
    for a in np.arange(3.35, 6.7, .36):
        k.box((e * a - .015, H - .165, -.29), (e * a + .015, H - .125, .29), 'steel', 0)
    for z in (-.78, .78):
        for a, b in ((3.2, 4.5), (4.7, 6.0)):
            k.box((e * a, H - .035, z - .05), (e * b, H - .012, z + .05), 'warm', 0)
            k.spot((e * (a + b) / 2, H - .08, z), (e * (a + b) / 2, 0, z), 0xffd9a0, 9, angle=136, soft=.9, radius=.25, air=.25)


def leaves(k, x, s):
    """Four sliding leaves of a side: glass over a low panel, one bar to hold."""
    w = side_wall(k, s)
    name = 'shut+' if s > 0 else 'shut-'
    for e in (-1, 1):
        for u in (-1, 1):
            a, b = sorted((e * DC + u * .012, e * DC + u * (DW - .01)))
            pierced(k, w, a, b, .015, DH - .04, [(a + .10, b - .10, .82, 2.02)], .24, .34, 'pale', .10)
            w.box(a + .02, b - .02, .74, .82, .22, .36, 'orange', .012)
            x.pane(w.p(a + .10, .82, .29), w.p(b - .10, .82, .29), w.p(b - .10, 2.02, .29), w.p(a + .10, 2.02, .29), room=name)


def crowd(x):
    r = random.Random(3)
    for a, z, yaw in ((-6.7, 1.2, 1.9), (-7.0, -.8, 1.3), (-5.0, 1.75, 0), (-3.9, 1.8, .4), (-3.6, -.4, 2.6)):
        x.man(a, z, yaw + r.uniform(-.2, .2), r.choice(('stand', 'tablet', 'stand', 'folded')))
    for s in (-1, 1):
        for i in (0, 1, 3, 4) if s > 0 else (1, 2, 4):
            x.man(3.30 + 2.64 * (i + .5) / 5, s * (IN - .30), math.pi if s > 0 else 0, 'sit')
    x.man(1.6, 1.4, .6, 'talk')
    x.man(2.0, .7, 2.6, 'stand')
    x.man(-1.9, -1.5, 3.0, 'tablet')
    x.man(6.1, .1, -1.6, 'stand')


def floors(x):
    x.floor(-2.9, -2.35, 2.9, 2.35)
    for s in (-1, 1):
        a, b = sorted((s * 2.2, s * 3.7))
        for e in (-1, 1):
            x.floor(e * DC - 1.0, a, e * DC + 1.0, b)
    for e in (-1, 1):
        p, q = sorted((e * 2.7, e * 3.4))
        x.floor(p, -1.1, q, 1.1)
    x.floor(-6.2, -1.0, -3.2, 2.2)
    x.floor(-7.3, -1.2, -6.0, 1.2)
    x.floor(3.2, -1.75, 4.2, 1.75)
    for s in (-1, 1):
        a, b = sorted((s * .45, s * 1.75))
        x.floor(4.0, a, 6.7, b)
    x.floor(5.3, -1.6, 6.6, 1.6)


def make(finish, mode):
    k, x = City('look-car', 151, [], paint=PAINT), Extra()
    k.signs = []
    KIT[0] = k
    inner = [(a, 1.65, z) for a in np.arange(-7, 7.1, 1.4) for z in (-1.1, 1.1)] + [(a, 1.2, z) for a in (3.6, 4.7, 5.6) for z in (-2.2, 2.2)]
    near = [(a, y, s * z) for a in (-11, -5, 0, 5, 11) for s in (-1, 1) for y, z in ((1.65, 6), (1.65, 11), (-3.5, 7), (-8, 5), (6, 9))]
    ends = [(e * 15, y, z) for e in (-1, 1) for y in (-4, 1.6, 6) for z in (-6, 0, 6)]
    far = [(a, y, z) for a in (-60, 0, 60) for y in (-50, 4, 40) for z in (-60, 60)]
    n, m = len(k.spots), len(k.areas)
    k.room('gate', 20, sun=1, eyes=inner + near + far[::3], seen=700)
    gate_room(k, x)
    gain(k, n, m, 1.6)
    for name, f in (('stand', standing), ('bench', benches)):
        n, m = len(k.spots), len(k.areas)
        k.room(name, 19, sun=1, eyes=inner + near + ends, seen=500)
        f(k, x)
        gain(k, n, m, 1.8)
    for s in (-1, 1):
        k.room('shut+' if s > 0 else 'shut-', 16, sun=1, eyes=[q for q in inner + near if q[2] * s >= 0], seen=700)
        leaves(k, x, s)
    k.room('hull', 14, sun=1, eyes=near + ends + far + inner[::4], seen=4000)
    cabin(k, x, -1, 'slate')
    cabin(k, x, 1, 'wall')
    gate_shell(k, x)
    k.room('freight', 13, sun=1, eyes=near + inner[::3] + far[::2], seen=900)
    freight(k)
    crowd(x)
    floors(x)
    k.group = 0
    for a in (-6.6, -4.6, -2, 0, 2, 4.4, 6.4):
        for z in (-1.6, 1.6):
            k.probe((a, 1.15, z))
    finish(k, x, 'car')
