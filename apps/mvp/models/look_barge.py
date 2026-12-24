"""Variant B, «Палуба»: an open deck of 60 x 12 m that rides on a beam.

The mass is under the feet: a ship's hull with flared sides sits astride the
beam. Over the deck there is only a row of masts with wings of light, as a
canopy on a ferry's stop: the column, the roof and the lamp are one form. The
edge is low, the sky is over the heads.
"""
import math
import random

import numpy as np

from city import City, grid
from look_parts import BAYS, FIRE, GOLD, RIBS, WARMW, Extra, light_word, quad2, seat_row, tapered, wall_at
from look_raft import Outside

SEC = [(6.12, -.02), (6.02, -.62), (4.75, -1.95), (3.05, -3.05)]   # the hull's side: z, y
BOW, NOSE = 30.0, 2.6


def deck(k):
    k.plates([-27 + 3 * i for i in range(19)], [-5.0, -2.5, 0, 2.5, 5.0])
    k.box((-27, -.40, -5.9), (27, -.07, 5.9), 'dark', .02)
    f = k.ground(0)
    for s in (-1, 1):
        k.box((-27, -.07, s * 5.02), (27, .004, s * 5.30), 'mustard', .006)
        k.box((-27, -.07, s * 5.32), (27, .0, s * 6.05), 'dark', .006)
        g = k.ground(0, '-z' if s < 0 else '+z')
        for c in BAYS:
            t = c if s < 0 else -c
            k.hatch(g, t - 1.5, t - .5, 3.6, 4.85, 'mustard', .46)
            k.hatch(g, t + .5, t + 1.5, 3.6, 4.85, 'mustard', .46, lean=-1)
            for j in range(3):
                k.chevron(g, t, 3.8 + j * .36, .34, 'ink' if j else 'mustard')
            k.word(g, t, 2.7, .6, str(BAYS.index(c) + 1), 'ink')
            for j in range(8):
                k.box((c - 1.42, 0, s * (5.36 + j * .08)), (c + 1.42, .012, s * (5.40 + j * .08)), 'steel', 0)
    for x, s, up in ((-24.6, 1, '-z'), (24.6, -1, '+z')):
        k.word(k.ground(0, up), x * s, .2, 1.3, 'К1', 'ink')
    for z in (-2.3, 2.3):
        for i in range(26):
            k.stripe(f, -25.6 + i * 2, -24.5 + i * 2, z - .035, z + .035, 'ink')


def hull(k):
    """Flared sides in three belts: a light one with the doors' numbers, a dark one with slots, the skirts at the beam."""
    for s in (-1, 1):
        for j, ((z0, y0), (z1, y1)) in enumerate(zip(SEC, SEC[1:])):
            w = k.slope((0, y1, s * z1), (0, y0, s * z0), (1, 0, 0))
            L = math.hypot(z1 - z0, y1 - y0)
            for i in range(9):
                a, b = -27 + i * 6, -21 + i * 6
                m = (('slate', 'slate', 'wall'), ('dark', 'slate', 'dark'), ('dark', 'dark', 'slate'))[j][i % 3]
                w.box(a + .025, b - .025, .02, L - .02, -.02, .35, m, .05)
            if j == 0:
                w.box(-27, 27, L - .10, L + .02, -.05, .1, 'mustard', .02)
                w.box(-26.4, 26.4, .10, .19, -.045, .0, 'warm', 0)
            if j == 1:
                for c in RIBS[1:-1]:
                    k.louvre(w, c - 1.9, c + 1.9, .35, 1.25, d=-.07, deep=.10, pitch=.17, rim='dark')
                for c in BAYS:
                    k.word(w, c, .55, .72, str(BAYS.index(c) + 1), 'ink', -.026)
                w.box(-26.6, 26.6, .08, .15, -.05, .0, 'amber', 0)
            if j == 2:
                for i in range(19):
                    w.box(-27 + i * 3 - .10, -27 + i * 3 + .10, .0, L, -.10, .05, 'dark', .03)
        k.box((-24, -4.5, s * 1.95), (24, -3.0, s * 2.75), 'dark', .10)
        k.box((-23.6, -4.2, s * 2.74), (23.6, -4.06, s * 2.79), 'mustard', .01)
        for x in np.arange(-21, 22, 6):
            k.box((x - 1.5, -4.62, s * 1.9), (x + 1.5, -4.48, s * 2.7), 'cold' if x % 4 else 'amber', 0)
    k.box((-27, -3.1, -3.0), (27, -2.9, 3.0), 'dark', .03)


def edge(k, x):
    """A low screen that leans out: a man's elbow on a yellow bar, glass to the breast; posts with lamps where the doors are."""
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * 6.02), (1, 0, 0), (0, 0, s), .16)
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            for t0, t1 in ((a + .02, c - 1.72), (c + 1.72, b - .02)):
                w.box(t0, t1, .0, .50, -.03, .10, 'slate', .03)
                k.hatch(w, t0 + .1, t1 - .1, .12, .30, 'mustard', .32, -.036)
                w.box(t0, t1, 1.03, 1.11, -.20, -.10, 'mustard', .02)
                w.box(t0, t1, 1.44, 1.49, -.02, .06, 'dark', .012)
                for t in (t0 + .03, (t0 + t1) / 2, t1 - .03):
                    w.box(t - .03, t + .03, .4, 1.47, -.02, .06, 'dark', .008)
                x.pane(w.p(t0, .5, .02), w.p(t1, .5, .02), w.p(t1, 1.45, .02), w.p(t0, 1.45, .02))
            for t in (c - 1.6, c + 1.6):
                w.box(t - .12, t + .12, .0, 1.62, -.16, .10, 'dark', .03)
                w.box(t - .13, t + .13, .10, .62, -.17, .11, 'hazard', .01)
                w.box(t - .13, t + .13, 1.52, 1.70, -.18, .12, 'mustard', .03)
                w.box(t - .05, t + .05, .80, 1.42, -.175, -.15, 'amber', 0)
            for e in (-1, 1):
                p, q = sorted((c + e * .02, c + e * 1.47))
                w.box(p, q, .06, 1.02, .0, .06, 'slate', .02)
                w.box(p, q, 1.0, 1.07, -.02, .08, 'mustard', .015)
                w.box(p + .12, q - .12, .70, .76, -.012, .0, 'signal', 0)
                k.hatch(w, p + .06, q - .06, .16, .48, 'mustard', .34, -.006, lean=e)


def wings(k):
    """The canopy: a mast every nine metres, two wings that rise to the edges, light on their undersides from a slot at the root."""
    r0, r1 = np.array((0, 3.55, .55)), np.array((0, 5.05, 5.65))
    for m in RIBS:
        # A mast that opens upwards, as a hand.
        k.box((m - .34, 0, -.34), (m + .34, 1.0, .34), 'dark', .08)
        k.box((m - .36, .12, -.36), (m + .36, .62, .36), 'hazard', .02)
        for s in (-1, 1):
            k.bar((m, .9, s * .10), (m, 3.55, s * .52), .42, .22, 'dark', up=(0, 0, s), cut=.05)
            k.bar((m, .95, s * .25), (m, 3.5, s * .66), .12, .05, 'mustard', up=(0, 0, s), cut=.01)
            tapered(k, (m, r0[1] + .30, s * .3), (m, r1[1] + .16, s * 5.5), .30, .62, .16, 'dark', up=(0, 1, 0), n=4, cut=.03)
            k.bar((m, r0[1] + .34, s * .3), (m, r1[1] + .20, s * 5.5), .36, .05, 'mustard', cut=.01)
    for s in (-1, 1):
        u = k.slope((0, r1[1], s * r1[2]), (0, r1[1] + 1, s * (r1[2] + 3.4)), (1, 0, 0))
        w = wall_at(k, (0, r0[1], s * r0[2]), (1, 0, 0), (0, 0, s))
        d = (r1 - r0) * (1, 1, s) if False else np.array((0, r1[1] - r0[1], s * (r1[2] - r0[2])))
        L = float(np.linalg.norm(d))
        d = d / L
        up = np.array((0, d[2] * s, -d[1] * s)) if True else None
        for a, b in zip(RIBS, RIBS[1:]):
            for i in range(3):
                x0, x1 = a + .22 + i * 2.86, a + .22 + (i + 1) * 2.86
                o = np.array(((x0 + x1) / 2, r0[1], s * r0[2]))
                # A wing of three broad blades with a slit between them.
                k.bar(o + d * .25 + up * .06, o + d * (L - .1) + up * .06, 2.74, .07, 'pale', up=up, cut=.012)
                k.bar(o + d * .25 + up * .13, o + d * (L - .1) + up * .13, 2.80, .06, 'dark', up=up, cut=.012)
            tip = np.array((0, r1[1], s * r1[2]))
            k.box((a + .2, tip[1] - .02, tip[2] - s * .10), (b - .2, tip[1] + .20, tip[2] + s * .06), 'dark', .03)
            k.box((a + .2, tip[1] + .03, tip[2] + s * .055), (b - .2, tip[1] + .09, tip[2] + s * .085), 'warm', 0)
            # The slot of light at the root washes the wing up to its tip.
            k.box((a + .3, 3.30, s * .62), (b - .3, 3.52, s * .80), 'dark', .02)
            k.box((a + .4, 3.515, s * .66), (b - .4, 3.53, s * .77), 'warm', 0)
            k.area(((a + b) / 2, 3.56, s * .80), (0, .75, s), b - a - .8, .12, WARMW, 60)
            k.spot(((a + b) / 2, 4.05, s * 2.4), ((a + b) / 2, 0, s * 3.2), GOLD, 15, angle=96, soft=.9, radius=.4, air=.5)
    k.box((-27.3, 3.62, -.45), (27.3, 3.92, .45), 'slate', .08)
    k.box((-27.3, 3.40, -.12), (27.3, 3.62, .12), 'dark', .02)
    for z in (-.25, .25):
        k.tube((-27, 4.02, z), (27, 4.02, z), .10, 'rust', n=12)


def bow(k, x, e):
    A, B, C, D = (27 * e, 6.02), (BOW * e, NOSE), (BOW * e, -NOSE), (27 * e, -6.02)
    P = lambda q, y: (q[0], y, q[1])  # noqa: E731
    quad2(k, P(A, 0), P(B, 0), P(C, 0), P(D, 0), 'plate')
    g = k.ground(0, '+x' if e > 0 else '-x')
    k.hatch(g, -2.3, 2.3, 29.2, 29.6, 'mustard', .42)
    for a, b in ((A, B), (B, C), (C, D)):
        a, b = np.array((a[0], 0, a[1])), np.array((b[0], 0, b[1]))
        L = float(np.linalg.norm(b - a))
        T = (b - a) / L
        out = np.cross(T, (0, 1, 0))
        out = out if out @ np.array((e, 0, 0)) > 0 else -out
        w = wall_at(k, a, T, out, .16)
        front = abs(a[0] - b[0]) < .1
        w.box(0, L, .0, .72, -.03, .14, 'slate', .04)
        k.hatch(w, .15, L - .15, .16, .42, 'mustard', .40, -.036)
        w.box(0, L, 1.03, 1.11, -.22, -.12, 'mustard', .02)
        w.box(0, L, 1.44, 1.49, -.02, .06, 'dark', .012)
        n = 3 if front else 2
        for j in range(n + 1):
            t = min(L - .04, max(.04, L * j / n))
            w.box(t - .03, t + .03, .6, 1.47, -.02, .06, 'dark', .008)
        x.pane(w.p(0, .72, .02), w.p(L, .72, .02), w.p(L, 1.45, .02), w.p(0, 1.45, .02))
        W = Outside(w)
        if front:
            k.word(W, L / 2, .14, .46, 'КОЛЬЦО 1', 'ink', -.145)
        # The raked stem: two belts that go in and down to the beam.
        for (r0, y0), (r1, y1), m in (((0, -.02), (-1.3, -1.7), 'slate'), ((-1.3, -1.7), (-3.6, -3.05), 'dark')):
            p, q = a + out * r0 + (0, y0, 0), b + out * r0 + (0, y0, 0)
            c = 1 - .22 * (-r1)
            mid = (a + b) / 2
            u, v = mid + (a - mid) * max(.35, c) + out * r1 + (0, y1, 0), mid + (b - mid) * max(.35, c) + out * r1 + (0, y1, 0)
            quad2(k, p, q, v, u, m)
        if front:
            for t in (.5, L - .5):
                p = np.array(w.p(t, -.75, .02))
                k.flood(p, p + np.array((e * 10, -1.4, 0)), .60, 'cold')
        W.box(.05, L - .05, -.03, .05, -.17, .1, 'mustard', .02)
    k.box((27 * e, -3.05, -3.0), (28.6 * e, -1.4, 3.0), 'dark', .2)


def inside(k, x):
    for c in BAYS:
        for s in (-1, 1):
            seat_row(k, s * .10, s, c - 1.8, c + 1.8, 5)
            for j in range(5):
                if (j * 5 + int(c) + (s > 0) * 2) % 3 != 0:
                    x.man(c - 1.8 + 3.6 * (j + .5) / 5, s * .45, math.pi if s > 0 else 0, 'sit')
        k.box((c - 1.95, 0, -.12), (c + 1.95, 1.22, .12), 'dark', .03)
        k.box((c - 1.98, 1.20, -.14), (c + 1.98, 1.27, .14), 'mustard', .015)
    for m in RIBS[1:-1]:
        for o in (-1, 1):
            w = wall_at(k, (m + o * .36, 0, 0), (0, 0, 1), (-o, 0, 0))
            w.box(-.42, .42, 2.42, 2.94, -.02, .1, 'soot', .02)
            light_word(k, w, 0, 2.56, .26, 'К1', 'warm', -.026)


def crowd(x):
    r = random.Random(5)
    for s in (-1, 1):
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            for t0, t1 in ((a + .4, c - 2.1), (c + 2.1, b - .4)):
                n = r.choice((0, 1, 2, 2))
                for i in range(n):
                    x.man(t0 + (t1 - t0) * (i + .5) / n + r.uniform(-.15, .15), s * 5.42, (math.pi if s > 0 else 0) + r.uniform(-.2, .2), r.choice(('lean', 'lean', 'stand')))
            if r.random() < .7:
                u, z = c + r.uniform(-1.4, 1.4), s * r.uniform(2.6, 3.4)
                x.man(u - .38, z, -math.pi / 2, 'talk')
                x.man(u + .38, z + .1, math.pi / 2, r.choice(('stand', 'folded', 'talk')))
            for _ in range(r.choice((1, 2))):
                x.man(c + r.uniform(-3.8, 3.8), s * r.uniform(1.6, 4.4), r.uniform(0, 6.28), r.choice(('stand', 'tablet', 'folded')))
    for e in (-1, 1):
        for z, p in ((-1.9, 'lean'), (-.8, 'lean'), (1.2, 'lean')):
            x.man(e * 29.35, z, -e * math.pi / 2, p)
    x.stroll([-25, 2.3], [25, 2.3], 3)
    x.stroll([25, -2.3], [-25, -2.3], 3)


def make(finish, mode):
    k, x = City('look-barge', 93, []), Extra()
    k.signs = []
    E = [(a, 1.65, z) for a in np.arange(-26, 27, 3.1) for z in (-4.4, -2.2, 0, 2.2, 4.4)]
    near = [(a, y, z) for a in np.arange(-44, 45, 8) for y, z in ((1.65, 10), (1.65, -10), (-7, 9), (-7, -9), (9, 11), (9, -11), (3, 20), (3, -20))]
    far = [(a, y, z) for a in (-120, -60, 0, 60, 120) for y in (-60, 5, 60) for z in (-90, 90)] + [(s * 90, y, 0) for y in (-14, 2, 14) for s in (-1, 1)]
    k.room('deck', 20, sun=1, eyes=E + near[::2], seen=900)
    deck(k)
    edge(k, x)
    wings(k)
    for e in (-1, 1):
        bow(k, x, e)
    k.room('things', 26, sun=1, eyes=E + near[::4], seen=220)
    inside(k, x)
    k.room('hull', 9, sun=1, eyes=near + far, seen=4000)
    hull(k)
    crowd(x)
    x.floor(-27, -5.4, 27, 5.4)
    for e in (-1, 1):
        x.floor(*sorted((27 * e, 29.4 * e))[:1], -3.0, sorted((27 * e, 29.4 * e))[1], 3.0)
    k.group = 0
    for p in grid([-28, 0, -5, 28, 4, 5], 2.4, (1.15,), .4):
        k.probe(p)
    finish(k, x, 'barge')
