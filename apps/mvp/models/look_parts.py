"""What the samples of the ring lines share (models/make_look.py): the hung
platform's section, the rail, the gate over the rift, small shapes.

The section of variant A, x along the way, z across, y 0 the platform's deck:

      8.1  ======== rail ========      a box girder, 72 m from gate to gate
      5.9     |  bogies' wheels run on its lower flange
      5.0   /--- machine hulls ---\\    two of them, the rail runs between
      3.05 /   cut corner, slats   \\
           |  open sides, 3 m bays  |   a post leans in by 9 degrees
      0    \\______ deck ___________/   0.42 m at the edge
     -1.6     belly, deeper under the bogies

The other way runs 12 m lower on the same gates.
"""
import json
import math
import os

import numpy as np

import kit as K
from city import Plane, unit

HERE = os.path.dirname(os.path.abspath(__file__))
GOLD, FIRE, DAY, WARMW, TEAL = 0xffc880, 0xff7a2c, 0xd6ecf2, 0xffe2b8, 0x86ecea
RAIL = (5.9, 8.1)          # the foot and the top of the hung rail
PITCH = 12.0               # from the upper way down to the lower one
SPAN = 72.0                # from gate to gate
RIBS = [-27, -18, -9, 0, 9, 18, 27]
BAYS = [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5]
BOGIES = [-18, 0, 18]


class Extra:
    """What the page needs beside the kit: panes, floors to walk, people. Written to look_<name>.json."""

    def __init__(self):
        self.d = {'panes': [], 'walk': [], 'stand': [], 'strolls': []}

    def pane(self, *pts, room=None):
        """room: the pane belongs to a room the page may hide (the leaves of a door)."""
        (self.d['panes'] if room is None else self.d.setdefault('own', {}).setdefault(room, [])).append([[round(float(v), 3) for v in p] for p in pts])

    def floor(self, x0, z0, x1, z1, y0=0.0, y1=None, way='x'):
        self.d['walk'].append([round(float(v), 3) for v in (x0, z0, x1, z1, y0, y0 if y1 is None else y1)] + [way])

    def man(self, x, z, yaw, pose='stand', figure=None, h=0.0):
        self.d['stand'].append([round(float(x), 2), round(float(z), 2), round(float(yaw), 2), pose, figure, round(float(h), 3)])

    def stroll(self, a, b, n=1, v=1.2, up=0.0):
        self.d['strolls'].append({'a': a, 'b': b, 'n': n, 'v': v, 'up': up})

    def write(self, name):
        with open(os.path.join(HERE, f'look_{name}.json'), 'w', encoding='utf8', newline='\n') as f:
            json.dump(self.d, f, ensure_ascii=False, separators=(',', ':'))


def tapered(k, p, q, wide, h0, h1, mat, up=(0, 1, 0), n=5, cut=.03, gap=0.0, **o):
    """A beam whose height goes from h0 to h1 (its depth follows the force): the line p-q is its top edge, it hangs down from it."""
    p, q, up = np.asarray(p, float), np.asarray(q, float), unit(up)
    for i in range(n):
        a, b = i / n, (i + 1) / n
        ha, hb = h0 + (h1 - h0) * a, h0 + (h1 - h0) * b
        A, B = p + (q - p) * a, p + (q - p) * b
        h = (ha + hb) / 2
        lo = np.linalg.norm(q - p) / n * (gap / 2)
        # The lower edge follows the slope: the piece turns by half of it and overlaps its neighbour.
        k.bar(A - up * ha / 2, B - up * hb / 2, wide, h, mat, up=up, cut=cut, more=.02 - lo, **o)


def quad2(k, a, b, c, d, mat, dens=None):
    """A flat piece of four points seen from both sides."""
    k.sheet([[a, b], [d, c]], mat, dens)
    k.sheet([[b, a], [c, d]], mat, dens)


def rail(k, x0, x1, y=0.0, near=True):
    """The rail that carries: a box girder with a flange for the wheels, seams, a cable tray and a thin lamp line under it."""
    lo, hi = y + RAIL[0], y + RAIL[1]
    n = max(1, round((x1 - x0) / 6))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        k.box((a + .02, lo + .26, -.82), (b - .02, hi - .22, .82), 'dark' if i % 2 else 'slate', .05)
        k.box((a + .01, hi - .24, -1.12), (b - .01, hi, 1.12), 'dark', .04)
        for s in (-1, 1):
            k.box((a + .5, lo + .62, s * .80), (b - .5, hi - .62, s * .87), 'slate', .03)
            k.box((a - .10, lo + .22, s * .78), (a + .10, hi - .2, s * 1.04), 'mustard', .02)
    k.box((x0, lo, -1.55), (x1, lo + .26, 1.55), 'dark', .04)
    for s in (-1, 1):
        k.box((x0, lo + .26, s * 1.30), (x1, lo + .31, s * 1.50), 'steel', .01)
        k.box((x0, lo - .015, s * 1.40), (x1, lo + .09, s * 1.565), 'mustard', .01)
        k.tube((x0, hi + .14, s * .62), (x1, hi + .14, s * .62), .13, 'rust', n=12, caps=False)


def ring(k, x, pts, wide, high, mat, trim=None, trim_mat='mustard', centre=(1.5, 0), out_trim=0.0):
    """Bars of a closed or open frame in the plane x: pts are (z, y); `trim`: a thin yellow plate on its outer side."""
    for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
        p, q = np.array((x, y0, z0), float), np.array((x, y1, z1), float)
        A = unit(q - p)
        out = np.cross(A, (1, 0, 0))
        if out @ np.array((0, (y0 + y1) / 2 - centre[0], (z0 + z1) / 2 - centre[1])) < 0:
            out = -out
        k.bar(p, q, wide, high, mat, up=out, cut=.04, more=high * .22)
        if trim:
            k.bar(p + out * (high / 2 + .015), q + out * (high / 2 + .015), trim, .045, trim_mat, up=out, cut=.008, more=high * .30)


def mirror(pts):
    """The other half of a frame: from the middle out on -z, back on +z."""
    return [(-z, y) for z, y in pts]


def seat_row(k, z, face, x0, x1, n, y=0.0, mat='mustard'):
    """Moulded seats with their backs on the plane z, looking to `face` (+1: +z)."""
    w = k.side([x0, 0, z, x1, 0, z], '-z' if face > 0 else '+z')
    k.shells(w, x0, x1, n, y=y, deep=.56, mat=mat, frame='steel')


def lamp_floor(k, p, floor, color, bright, angle=100, lens='warm', size=.2):
    k.downlight(p, floor, color, bright=bright, lens=lens, angle=angle, size=size, air=.35)


def pylon(k, x, wide=5.0, foot=-430.0, mast=True, dens=None):
    """The gate: a needle's eye both ways run through, on one blade that goes down into the haze."""
    top, low = 10.7, -PITCH - 3.2
    eye = [(0, top), (6.6, top), (9.6, top - 4.4), (9.6, low + 5.2), (4.6, low - 1.2), (0, low - 1.2)]
    for s in (-1, 1):
        P = [(z * s, y) for z, y in eye]
        # The frame grows from its head to its foot: 1.7 m at the head, 2.6 at the shoulders below.
        for i, ((z0, y0), (z1, y1)) in enumerate(zip(P, P[1:])):
            h = (1.8, 1.9, 2.1, 2.7, 3.4)[i]
            p, q = np.array((x, y0, z0), float), np.array((x, y1, z1), float)
            A = unit(q - p)
            out = np.cross(A, (1, 0, 0))
            if out @ np.array((0, (y0 + y1) / 2 + 3, (z0 + z1) / 2)) < 0:
                out = -out
            c = out * h / 2
            k.bar(p + c, q + c, wide * (.66 if i < 2 else .74), h, 'slate', up=out, cut=.22, more=h * .30)
            # A darker, wider core plate, and the yellow lip of the eye with a line of light behind it.
            k.bar(p + out * h * .56, q + out * h * .56, wide * (.84 if i < 2 else .94), h * .42, 'dark', up=out, cut=.14, more=h * .32)
            for e in (-1, 1):
                o = np.array((e * wide * (.33 if i < 2 else .37), 0, 0))
                k.bar(p + o + out * .10, q + o + out * .10, .34, .34, 'mustard', up=out, cut=.04, more=.06)
            k.bar(p - out * .03, q - out * .03, .30, .10, 'warm', up=out, cut=0, more=-.30)
        # Rungs of panels up the outer side: who climbs there is a man.
        for j in range(6):
            y = top - 5.6 - j * 2.6
            k.box((x - wide * .30, y, s * 11.75), (x + wide * .30, y + 2.2, s * 12.05), ('wall', 'dark', 'slate')[j % 3], .06)
        k.box((x - .5, low + 5.6, s * 12.05), (x + .5, top - 5.8, s * 12.12), 'soot', 0)
        for j in range(12):
            y = low + 6 + j * 1.55
            k.box((x - .36, y, s * 12.12), (x + .36, y + .08, s * 12.28), 'mustard', 0)
    # The heads that hold both rails, and the beam between the ways.
    for y in (0, -PITCH):
        k.box((x - wide * .34, y + RAIL[1], -1.9), (x + wide * .34, y + RAIL[1] + 1.1, 1.9), 'dark', .10)
        for s in (-1, 1):
            k.box((x - wide * .36, y + RAIL[1] - .9, s * 1.16), (x + wide * .36, y + RAIL[1] + .5, s * 1.5), 'mustard', .05)
    y = -PITCH + RAIL[1] + .55
    k.box((x - wide * .30, y, -9.7), (x + wide * .30, y + 1.0, 9.7), 'slate', .12)
    k.box((x - wide * .31, y + .12, -9.0), (x + wide * .31, y + .24, 9.0), 'mustard', .01)
    # The blade: thinner and thinner, a string of lamps down its edge until the haze takes it.
    levels = [(low - 3.4, 6.2, wide * 1.15), (-60, 4.6, wide * 1.0), (-150, 4.0, wide * .92), (-270, 3.6, wide * .85), (foot, 3.4, wide * .8)]
    for (y1, a1, b1), (y0, a0, b0) in zip(levels, levels[1:]):
        m = max(1, round((y1 - y0) / 24))
        for i in range(m):
            u, v = y1 + (y0 - y1) * i / m, y1 + (y0 - y1) * (i + 1) / m
            f = (i + .5) / m
            a, b = a1 + (a0 - a1) * f, b1 + (b0 - b1) * f
            k.box((x - b / 2, v + .15, -a / 2), (x + b / 2, u - .15, a / 2), 'slate' if i % 2 else 'dark', .35, dens=1.2)
            if v > -230:
                for s in (-1, 1):
                    k.box((x - .22, v + 2, s * a / 2), (x + .22, v + 5.4, s * (a / 2 + .12)), 'amber', 0)
    k.box((x - wide * .5, low - 3.9, -4.4), (x + wide * .5, low - 1.6, 4.4), 'dark', .4)
    if not mast:
        return
    # The mast the stays hang from: two horns that lean together.
    for s in (-1, 1):
        k.bar((x, top + .4, s * 4.4), (x, top + 24.5, s * 1.15), 1.5, 1.15, 'slate', up=(0, 0, s), cut=.16)
        k.bar((x, top + 1.8, s * 4.95), (x, top + 24.0, s * 1.8), .5, .12, 'mustard', up=(0, 0, s), cut=.02)
    for y, z in ((top + 9.5, 3.1), (top + 17.5, 2.1), (top + 24.2, 1.2)):
        k.box((x - .55, y - .4, -z), (x + .55, y + .4, z), 'dark', .10)
    k.box((x - .8, top + 24.0, -1.9), (x + .8, top + 25.4, 1.9), 'dark', .2)
    k.box((x - .12, top + 25.4, -.12), (x + .12, top + 30.0, .12), 'dark', .02)
    k.box((x - .2, top + 30.0, -.2), (x + .2, top + 30.4, .2), 'red', 0)


def hanger(k, x):
    """The light frame between two gates: a yoke over the upper rail, bars down to a yoke over the lower one."""
    for y in (0, -PITCH):
        t = y + RAIL[1]
        for s in (-1, 1):
            tapered(k, (x, t + 1.05, 0), (x, t + 1.05, s * 8.5), .42, 1.0, .42, 'dark', n=3, cut=.04)
            k.bar((x, t + 1.09, 0), (x, t + 1.09, s * 8.5), .30, .06, 'mustard', cut=.01)
            k.box((x - .30, t - .65, s * 1.14), (x + .30, t + .4, s * 1.36), 'mustard', .03)
        k.box((x - .06, t + .92, -.2), (x + .06, t + 1.3, .2), 'cold', 0) if y else None
    for s in (-1, 1):
        k.bar((x, RAIL[1] + .7, s * 8.35), (x, RAIL[1] - PITCH + .8, s * 8.35), .16, .16, 'steel', up=(1, 0, 0), cut=.02)
        for y in (3.6, -1.6):
            k.box((x - .13, y - .30, s * 8.35 - .13), (x + .13, y + .30, s * 8.35 + .13), 'hazard', .02)


def stays(k, x0, xs, top=10.7):
    """Steel ropes from the gate's mast to the frames."""
    for i, x in enumerate(xs):
        h = top + (23.6, 17.4, 9.6)[min(2, len(xs) - 1 - i)]
        z = (1.5, 2.3, 3.3)[min(2, len(xs) - 1 - i)]
        for s in (-1, 1):
            k.tube((x0 + math.copysign(.4, x - x0), h, s * z), (x, RAIL[1] + 1.1, s * 8.35), .075, 'steel', n=7, caps=False, dens=2)


def leaning(k, s, z0, z1, h):
    """The open side of the platform as a wall that leans in: t = x, y up it, d < 0 to the passengers."""
    return k.slope((0, 0, s * z0), (0, h, s * z1), (1, 0, 0))


def wall_at(k, o, along, out, lean=0.0):
    """An upright (or leaning out by `lean` a metre) wall through o, seen from inside: d < 0 is inside."""
    along, out = unit(along), unit(out)
    up = unit(np.array((0, 1.0, 0)) + out * lean)
    return Plane(k, o, along, up, unit(out - up * (out @ up)))


def light_word(k, w, t, y, h, text, mat='warm', d=-.03, **o):
    """A lit line of words on a black board."""
    W = k.word(w, t, y, h, text, mat, d, **o)
    return W


SKIN = ('slate',) * 6 + ('dark',) + ('slate',) * 4     # a giant's plates: one dark tone, the relief does the rest


def tower(k, xa, xb, steps, back, f, seed=0):
    """A stepped mass beside a station. steps: (foot, front z, head) from below up; f: the way its front looks (+1: +z).
    Uneven plates over a core, a ledge at every step, pipes in a slot: no blank side bigger than a floor."""
    import random
    r = random.Random(seed)
    for i, (y0, zf, y1) in enumerate(steps):
        k.box((xa + .5, y0, min(zf - f * .8, back)), (xb - .5, y1 - .1, max(zf - f * .8, back)), 'dark', .2, dens=1)
        rows = [r.choice((3, 5, 8)) for _ in range(max(2, round((y1 - y0) / 11)))]
        w = wall_at(k, (0, 0, zf), (1, 0, 0), (0, 0, -f))
        slot = xa + (xb - xa) * (.34 if i % 2 else .62)
        k.cladding(w, xa, slot - .7, y0 + .5, y1, [3, 2] if i % 2 else [2, 3, 2], rows, SKIN, .0, 1.0, gap=.16, cut=.14, dens=1.2)
        k.cladding(w, slot + .7, xb, y0 + .5, y1, [2, 3], rows[::-1], SKIN[1:], -.35 if i % 2 else .25, 1.0, gap=.16, cut=.14, dens=1.2)
        for d, m in ((-.32, 'rust'), (.28, 'steel')):
            k.tube((slot + d, y0 + .4, zf - f * .35), (slot + d, y1 - .3, zf - f * .35), .20, m, n=10, caps=False, dens=1.5)
        y = y0 + r.uniform(2, 5)
        while y < y1 - 3:
            w.box(slot - .62, slot - .50, y, y + 2.4, -.05, .3, 'amber', 0)
            y += r.uniform(8, 13)
        for x, o in ((xa, -1), (xb, 1)):
            v = wall_at(k, (x, 0, 0), (0, 0, 1), (-o, 0, 0))
            a, b = sorted((zf, back))
            k.cladding(v, a, b, y0 + .5, y1, [3, 5, 4], rows, SKIN[2:], .0, .8, gap=.16, cut=.14, dens=1.2)
        a, b = sorted((zf + f * .9, back))
        k.box((xa - .5, y0 - .45, a), (xb + .5, y0 + .45, b), 'dark', .14, dens=1.5)
        if y0 > -100:
            k.box((xa - .3, y0 + .47, zf + f * .74), (xb + .3, y0 + .53, zf + f * .80), 'mustard', 0)
