"""The way of variant B: two box beams, one over the other, on fins that stand
on one side only and lean over them, as the teeth of a comb. 72 m, a fin every 36.
"""
import numpy as np

from city import City
from look_parts import PITCH, SPAN, Extra, quad2, tapered

TOP = -3.15


def beam(k, x0, x1, y):
    n = round((x1 - x0) / 6)
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        k.box((a + .02, y + TOP - 1.9, -1.35), (b - .02, y + TOP - .3, 1.35), 'slate' if i % 2 else 'dark', .10)
        k.box((a + .02, y + TOP - 2.6, -.95), (b - .02, y + TOP - 1.85, .95), 'dark', .10)
        for s in (-1, 1):
            k.box((a - .10, y + TOP - 1.95, s * 1.3), (a + .10, y + TOP - .25, s * 1.46), 'mustard', .02)
    k.box((x0, y + TOP - .32, -1.65), (x1, y + TOP, 1.65), 'dark', .04)
    for s in (-1, 1):
        k.box((x0, y + TOP - .01, s * 1.1), (x1, y + TOP + .06, s * 1.35), 'steel', .01)
        k.box((x0, y + TOP - .24, s * 1.64), (x1, y + TOP - .10, s * 1.70), 'mustard', .01)
        k.box((x0 + .6, y + TOP - .44, s * 1.40), (x1 - .6, y + TOP - .36, s * 1.46), 'warm', 0)


CLAW = [(-430, -13.8, 7.6), (-150, -13.4, 7.2), (-40, -12.5, 6.4), (-14, -11.5, 5.7), (-4, -10.6, 5.0), (3, -9.5, 4.2), (7.5, -8.2, 3.4), (10.8, -6.3, 2.6), (13.0, -3.8, 1.8), (14.0, -.8, 1.0), (13.8, 1.6, .45)]


def smooth(P, first=3, n=4):
    """The points of the claw, rounded from `first` on (Catmull-Rom)."""
    P = np.asarray(P, float)
    out = list(P[:first])
    for i in range(first, len(P) - 1):
        a, b, c, d = P[max(first, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(n):
            t = j / n
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]


def fin(k, x):
    """A claw on -z that grows over the ways: one smooth back from the haze to the tip, deep where it carries, thin where it ends.
    Two arms take the beams; the lamp of the tip looks down on the deck."""
    W = 2.6
    C = smooth(CLAW)
    # Long straight pieces are cut into shorter ones: a seam every 30 m shows how high it is.
    P = []
    for (y0, z0, h0), (y1, z1, h1) in zip(C, C[1:]):
        m = max(1, round((y1 - y0) / 30))
        P += [(y0 + (y1 - y0) * a / m, z0 + (z1 - z0) * a / m, h0 + (h1 - h0) * a / m) for a in range(m)]
    P = [(np.array((x, y, z)), h) for y, z, h in P + [tuple(C[-1])]]

    def back(i):
        A = P[min(i + 1, len(P) - 1)][0] - P[max(i - 1, 0)][0]
        b = np.cross(A / np.linalg.norm(A), (1, 0, 0))
        return b if b @ np.array((0, .6 if P[i][0][1] > 5 else 0, -1)) > 0 else -b

    # One skin from the haze to the tip: every section is turned along the curve, so its back is smooth.
    SECT = [(-.40, 0), (-.50, .12), (-.50, .76), (-.27, 1), (.27, 1), (.50, .76), (.50, .12), (.40, 0)]
    ring = [[p + (W * u, 0, 0) + back(i) * h * v for u, v in SECT] for i, (p, h) in enumerate(P)]
    for i, (a, b) in enumerate(zip(ring, ring[1:])):
        for n in range(8):
            m = (n + 1) % 8
            quad2(k, a[n], a[m], b[m], b[n], 'dark' if n in (2, 3, 4) else 'slate')
        (p, h), (q, _) = P[i], P[i + 1]
        if p[1] > -170:
            c = (back(i) + back(i + 1)) / 2
            for e in (-1, 1):
                k.bar(p + (e * W * .40, 0, 0) - c * .03, q + (e * W * .40, 0, 0) - c * .03, .20, .16, 'mustard', up=c, cut=.03, more=.03)
            k.bar(p - c * .03, q - c * .03, .16, .07, 'warm', up=c, cut=0, more=.02)
        if p[1] < -4 or i % 4 == 0:
            for e in (-1, 1):
                k.bar(p + (e * W * .505, 0, 0) + back(i) * h * .14, p + (e * W * .505, 0, 0) + back(i) * h * .74, .10, .06, 'dark', up=(1, 0, 0), cut=.01)
    for y in (0, -PITCH):
        t = y + TOP - 2.55
        tapered(k, (x, t, -11.6), (x, t, 2.0), W * .72, 4.4, .55, 'slate', n=7, cut=.10)
        k.bar((x, t + .04, -11.0), (x, t + .04, 2.2), .5, .12, 'mustard', cut=.02)
        k.box((x - 1.1, t - .05, -1.45), (x + 1.1, t + .60, 1.45), 'dark', .08)
        k.box((x - .16, t - .85, 1.9), (x + .16, t - .55, 2.15), 'amber', 0)
    k.box((x - .5, 13.2, -.6), (x + .5, 13.36, 1.4), 'cold', 0)
    k.spot((x, 13.1, .4), (x, 0, .2), 0xffe2b8, 300, angle=84, radius=.3, air=.6)


def make(finish, mode):
    k, x = City('look-fin', 94, []), Extra()
    k.signs = []
    H = SPAN / 2
    near = [(a, y, z) for a in np.arange(-33, 34, 11) for y, z in ((1.65, 4), (1.65, -4), (-PITCH + 1.65, 4), (-PITCH + 1.65, -4))]
    out = [(a, y, z) for a in (-110, -40, 0, 40, 110) for y in (-130, -30, 6, 34) for z in (-70, 70)] + [(a, y, 0) for a in (-60, 60) for y in (2, -10, 30)]
    k.room('rail', 6, sun=1, eyes=near + out, seen=6000)
    for y in (0, -PITCH):
        beam(k, -H, H, y)
    k.room('gate', 4, sun=1, eyes=near + out, seen=9000)
    fin(k, -18)
    fin(k, 18)
    finish(k, x, 'fin')
