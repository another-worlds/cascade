"""The way of the second look: 72 m of two deep girders, one over the other, and
the gate that holds them. No ropes, no masts: a girder of three metres carries
the span by itself, so what holds the train is as heavy as the train.
"""
import numpy as np

from city import City
from look_parts import PITCH, SPAN, Extra

LO, HI = 5.9, 8.9          # the foot and the top of the girder


def girder(k, x0, x1, y=0.0, path=True):
    """A box girder with a flange for the wheels: ribs every 6 m, calm webs, mains in the throat, a path for the mechanics on top."""
    lo, hi = y + LO, y + HI
    n = max(1, round((x1 - x0) / 6))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        k.box((a + .02, lo + .26, -.92), (b - .02, hi - .55, .92), 'slate' if i % 2 else 'dark', .05)
        k.box((a + .02, hi - .62, -1.75), (b - .02, hi, 1.75), 'dark', .10)
        for s in (-1, 1):
            k.box((a + .6, lo + 1.45, s * .90), (b - .6, hi - .85, s * 1.02), 'slate', .04)
            # A rib: from the flange up to the head, wider at the top.
            k.bar((a, lo + .3, s * 1.05), (a, hi - .5, s * 1.32), .46, .52, 'dark', up=(0, 0, s), cut=.05)
            k.bar((a, lo + 1.35, s * 1.42), (a, hi - .6, s * 1.62), .12, .06, 'mustard', up=(0, 0, s), cut=.01)
            if i % 3 == 1:
                k.box((a + 1.6, hi - .42, s * 1.74), (b - 1.6, hi - .18, s * 1.80), 'amber', 0)
    k.box((x0, lo, -1.55), (x1, lo + .26, 1.55), 'dark', .04)
    for s in (-1, 1):
        k.box((x0, lo + .26, s * 1.30), (x1, lo + .31, s * 1.50), 'steel', .01)
        k.box((x0, lo - .015, s * 1.40), (x1, lo + .09, s * 1.565), 'mustard', .01)
        k.tube((x0, hi - .78, s * 1.22), (x1, hi - .78, s * 1.22), .13, 'rust', n=11, caps=False)
        k.tube((x0, hi - 1.02, s * 1.14), (x1, hi - 1.02, s * 1.14), .08, 'steel', n=9, caps=False)
    if path:
        k.box((x0, hi, -.7), (x1, hi + .06, .7), 'grate', 0)
        k.rail((x0, hi + .04, -.78), (x1, hi + .04, -.78), 'bars', step=3)
        k.rail((x0, hi + .04, .78), (x1, hi + .04, .78), 'bars', step=3)


def pylon(k, x, wide=6.4, foot=-430.0):
    """The gate: a tight needle's eye with cut corners in a heavy head, on one blade that goes down into the haze."""
    top, low = 10.6, -PITCH - 3.4
    eye = [(0, top), (5.4, top), (8.3, top - 3.4), (8.3, low + 5.0), (4.6, low - .9), (0, low - .9)]
    thick = (3.6, 3.7, 3.9, 4.8, 5.6)
    for s in (-1, 1):
        P = [(z * s, y) for z, y in eye]
        for i, ((z0, y0), (z1, y1)) in enumerate(zip(P, P[1:])):
            h = thick[i]
            p, q = np.array((x, y0, z0), float), np.array((x, y1, z1), float)
            A = (q - p) / np.linalg.norm(q - p)
            out = np.cross(A, (1, 0, 0))
            if out @ np.array((0, (y0 + y1) / 2 + 3, (z0 + z1) / 2)) < 0:
                out = -out
            c = out * h / 2
            # A core, two thick cheeks proud of it, the yellow lip of the eye and a line of light behind the lip.
            k.bar(p + c, q + c, wide * .78, h, 'slate', up=out, cut=.25, more=h * .32)
            k.bar(p + out * h * .52, q + out * h * .52, wide, h * .5, 'dark', up=out, cut=.2, more=h * .30)
            for e in (-1, 1):
                o = np.array((e * wide * .39, 0, 0))
                k.bar(p + o + out * .14, q + o + out * .14, .5, .5, 'mustard', up=out, cut=.06, more=.10)
            k.bar(p - out * .03, q - out * .03, .34, .10, 'warm', up=out, cut=0, more=-.35)
        # The outer side: machine rooms with louvres, a door with a landing, a ladder.
        for j in range(4):
            y = top - 6.4 - j * 3.7
            k.box((x - wide * .42, y, s * 11.1), (x + wide * .42, y + 3.3, s * 11.85), ('slate', 'dark')[j % 2], .12)
            for i in range(5):
                k.box((x - wide * .30, y + .6 + i * .42, s * 11.83), (x + wide * .30, y + .78 + i * .42, s * 11.90), 'soot' if i % 2 else 'dark', .01)
        y = top - 6.4
        k.box((x - 1.6, y - .3, s * 11.8), (x + 1.6, y - .1, s * 12.7), 'dark', .05)
        k.rail((x - 1.5, y - .1, s * 12.6), (x + 1.5, y - .1, s * 12.6), 'panel', step=1.5)
        k.box((x - .5, y - .1, s * 11.88), (x + .5, y + 2.0, s * 11.96), 'mustard', .02)
        k.box((x - .5, y + 2.2, s * 11.9), (x + .5, y + 2.32, s * 12.2), 'warm', 0)
    # The heads that take both girders: a girder rests in a saddle.
    for y in (0, -PITCH):
        k.box((x - wide * .46, y + HI - .1, -2.3), (x + wide * .46, y + HI + 1.6, 2.3), 'dark', .14)
        for s in (-1, 1):
            k.box((x - wide * .48, y + HI - 1.3, s * 1.8), (x + wide * .48, y + HI + .7, s * 2.25), 'mustard', .06)
    y = -PITCH + HI + .3
    k.box((x - wide * .40, y, -8.6), (x + wide * .40, y + .9, 8.6), 'slate', .12)
    # Its head: a hump with the gate's number place, a red lamp.
    k.box((x - wide * .40, top + 3.4, -4.6), (x + wide * .40, top + 5.0, 4.6), 'dark', .4)
    k.box((x - wide * .28, top + 4.9, -2.4), (x + wide * .28, top + 6.2, 2.4), 'slate', .3)
    k.box((x - .15, top + 6.2, -.15), (x + .15, top + 8.4, .15), 'dark', .02)
    k.box((x - .22, top + 8.4, -.22), (x + .22, top + 8.85, .22), 'red', 0)
    levels = [(low - 5.6, 9.6, wide * 1.2), (-60, 7.4, wide * 1.08), (-150, 6.2, wide * 1.0), (-270, 5.6, wide * .92), (foot, 5.2, wide * .9)]
    for (y1, a1, b1), (y0, a0, b0) in zip(levels, levels[1:]):
        m = max(1, round((y1 - y0) / 24))
        for i in range(m):
            u, v = y1 + (y0 - y1) * i / m, y1 + (y0 - y1) * (i + 1) / m
            f = (i + .5) / m
            a, b = a1 + (a0 - a1) * f, b1 + (b0 - b1) * f
            k.box((x - b / 2, v + .15, -a / 2), (x + b / 2, u - .15, a / 2), 'slate' if i % 2 else 'dark', .35, dens=1.2)
            if v > -230:
                for s in (-1, 1):
                    k.box((x - .26, v + 2, s * a / 2), (x + .26, v + 5.4, s * (a / 2 + .12)), 'amber', 0)
    k.box((x - wide * .62, low - 6.4, -6.2), (x + wide * .62, low - 4.2, 6.2), 'dark', .5)


def make(finish, mode):
    k, x = City('look-spine', 112, []), Extra()
    k.signs = []
    h = SPAN / 2
    near = [(a, y, z) for a in np.arange(-33, 34, 11) for y, z in ((1.65, 6), (1.65, -6), (-PITCH + 1.65, 6), (-PITCH + 1.65, -6))]
    out = [(a, y, z) for a in (-110, -40, 0, 40, 110) for y in (-130, -30, 6, 34) for z in (-70, 70)] + [(a, y, z) for a in (-60, 60) for y in (2, -10, 30) for z in (-9, 9)]
    k.room('rail', 6, sun=1, eyes=near + out, seen=6000)
    girder(k, -h, h, 0)
    girder(k, -h, h, -PITCH, path=False)
    k.room('gate', 4, sun=1, eyes=near + out, seen=9000)
    pylon(k, 0)
    finish(k, x, 'spine')
