"""Parts of «Жилой блок 7» that its foot (make_house.py) and its flats (make_home.py) share, on top of city.py.

The face of a flat with its yellow number, what people keep at their doors, a
rib of the wall, a bench, a tub with leaves, a respirator, a lid in the floor,
a line of light on a wall.
"""
import math

import numpy as np

GOLD = 0xffcf86                  # the lamps of the block
DENS = 24                        # texels in a metre where nothing else is said


def into(k, name, dens=DENS):
    """What comes next belongs to this room again."""
    k.group, k.dens = next(i for i, q in enumerate(k.rooms) if q['name'] == name), dens


def bays(a, c, marks, half=.24):
    """The free lengths between the ribs."""
    m = [a, *[x for x in marks if a < x < c], c]
    return [(p + (half if p in marks else 0), q - (half if q in marks else 0)) for p, q in zip(m, m[1:])]


def wash(k, w, t, y, wide, color, power, up=False, d=-.22, lean=.45):
    """A line of light close to a wall that lights the wall itself."""
    D = w.D
    k.area(w.p(t, y, d), (D[0] * lean, 1 if up else -1, D[2] * lean), wide, .05, color, power)


def lid(k, x0, z0, x1, z1):
    """A lid over the works under the floor, held by yellow clips."""
    k.box((x0, -.02, z0), (x1, .012, z1), 'slate', .01)
    k.grating(x0 + .14, z0 + .14, x1 - .14, z1 - .14, .016, 'steel', 'x', pitch=.09, wide=.03, deep=.02, rib=.55)
    for x in (x0 + .25, x1 - .25):
        for z in (z0, z1):
            k.box((x - .05, .0, z - .07), (x + .05, .035, z + .07), 'mustard', .008)


def front(k, w, a, c, y, num, high=2.26, door=1, leaf='mustard', things='', bright=1.0, size=.70):
    """The face of a flat between two ribs: the yellow plate with its number between a hood and a trough of light, a pale post with a line lamp, the door."""
    D = 1.16
    if door > 0:
        d1 = c - .50
        d0 = d1 - D
        q = d0 - .24
        p0, p1 = a + .14, q - .24
    else:
        d0 = a + .12
        d1 = d0 + D
        q = d1 + .56
        p0, p1 = q + .24, c - .14
    m = (p0 + p1) / 2
    for u, v in ((a, d0 - .05), (d1 + .05, c)):
        w.box(u, v, y, y + high, .10, .32, 'slate', .02)
        w.box(u, v, y, y + .10, .0, .32, 'dark', .02)
    k.door(w, d0, d1, y, 2.0, leaf, 'warm', .08)
    w.box(d0 + .28, d1 - .28, y + 1.80, y + 1.90, .10, .13, 'dark', .01)
    # The plate.
    w.box(p0 - .10, p1 + .10, y + .24, y + high, .0, .32, 'dark', .05)
    w.box(p0, p1, y + .56, y + 2.0, -.06, .1, 'mustard', .06)
    for t in (p0 + .05, p1 - .05):
        w.box(t - .02, t + .02, y + .64, y + 1.92, -.071, -.05, 'sand', .006)
        for v in (y + .62, y + 1.94):
            w.tube((t + (.07 if t < m else -.07), v, -.074), (t + (.07 if t < m else -.07), v, -.05), .02, 'dark', n=8)
    k.word(w, m, y + 1.66, .165, 'БЛОК 7', 'soot', -.064, wide=1.05, dens=60)
    k.word(w, m, y + .82, size, num, 'soot', -.064, wide=1.0, dens=44)
    k.hatch(w, p0 + .14, p1 - .14, y + .64, y + .72, 'soot', .17, -.064)
    # The hood and the trough.
    w.box(p0 - .06, p1 + .06, y + 2.08, y + 2.19, -.30, .1, 'dark', .03)
    w.box(p0 - .07, p1 + .07, y + 2.155, y + 2.185, -.315, -.28, 'mustard', .006)
    w.box(p0 + .05, p1 - .05, y + 2.066, y + 2.082, -.25, -.17, 'warm', 0)
    w.box(p0 - .06, p1 + .06, y + .37, y + .48, -.24, .1, 'dark', .03)
    w.box(p0 + .05, p1 - .05, y + .478, y + .492, -.19, -.12, 'warm', 0)
    wash(k, w, m, y + 2.05, p1 - p0 - .1, GOLD, 5.2 * bright)
    wash(k, w, m, y + .51, p1 - p0 - .1, GOLD, 2.6 * bright, up=True, d=-.17)
    # The post between them.
    w.box(q - .14, q + .14, y + .04, y + high, -.03, .32, 'pale', .03)
    w.box(q - .055, q + .055, y + .92, y + 2.06, -.05, .0, 'dark', .012)
    w.box(q - .022, q + .022, y + .98, y + 2.0, -.064, -.04, 'warm', 0)
    f = w.inward()
    k.area(w.p(q, y + 1.49, -.10), f, .06, 1.0, GOLD, 2.4 * bright)
    keep(k, w, (d0 + d1) / 2, y, m, things)


def keep(k, w, t, y, m, things):
    """What people keep at their doors: m a mat with boots, j a jacket, p a plant, s a stool, b boxes, c a crate with a tin."""
    r = k.r
    if 'm' in things:
        w.box(t - .42, t + .42, y, y + .014, -.66, -.10, 'rubber', .004)
        for o in (-.13, .09):
            u = t + o + r.uniform(-.02, .02)
            w.box(u - .05, u + .05, y + .014, y + .10, -.44, -.18, 'soot', .02)
            w.box(u - .045, u + .045, y + .08, y + .27, -.28, -.18, 'dark', .02)
    if 'p' in things:
        x, _, z = w.p(m - .45, 0, -.20)
        k.tube((x, y, z), (x, y + .30, z), .12, 'rust', n=16, r2=.15)
        k.tube((x, y + .285, z), (x, y + .295, z), .135, 'soot', n=16)
        for i in range(13):
            q, h, s = math.tau * i / 13 + r.uniform(-.2, .2), r.uniform(.35, .75), r.uniform(.10, .24)
            c, e = math.cos(q), math.sin(q)
            a, b = (x + c * .03, y + .28, z + e * .03), (x + c * s, y + .28 + h, z + e * s)
            k.bar(a, b, .045, .012, 'leaf', up=(-e, 0, c), cut=0)
            k.bar(b, (b[0] + c * s * .9, b[1] - h * .10, b[2] + e * s * .9), .032, .010, 'leaf', up=(0, 1, 0), cut=0)
    if 's' in things:
        x, _, z = w.p(m + .35, 0, -.24)
        k.tube((x, y + .42, z), (x, y + .46, z), .17, 'mustard', n=20)
        for i in range(3):
            q = math.tau * i / 3 + .4
            k.bar((x + math.cos(q) * .06, y + .42, z + math.sin(q) * .06), (x + math.cos(q) * .18, y, z + math.sin(q) * .18), .025, .025, 'dark', cut=.004)
    if 'b' in things:
        w.box(m - .1, m + .48, y, y + .26, -.36, -.02, 'slate', .03)
        w.box(m - .02, m + .40, y + .26, y + .46, -.33, -.05, 'mustard', .02)
        w.box(m + .06, m + .12, y + .26, y + .47, -.335, -.05, 'dark', .004)
    if 'c' in things:
        a, b = w.p(m - .55, y, -.38), w.p(m - .05, y + .34, -.02)
        k.crate(tuple(np.minimum(a, b)), tuple(np.maximum(a, b)), 'rust', 'dark', .03)
        x, _, z = w.p(m - .35, 0, -.2)
        k.tube((x, y + .34, z), (x, y + .50, z), .07, 'steel', n=14)
        k.tube((x, y + .39, z), (x, y + .45, z), .073, 'mustard', n=14)


def rib(k, w, x, y0, y1, deep=.17, foot=True):
    """A rib of the wall: dark, a yellow line on each edge."""
    w.box(x - .22, x + .22, y0, y1, -deep, .4, 'dark', .04)
    for o in (-1, 1):
        w.box(x + o * .15 - .018, x + o * .15 + .018, y0 + (1.0 if foot else .1), y1 - .1, -deep - .012, -deep + .01, 'mustard', .004)
    if foot:
        w.box(x - .24, x + .24, y0, y0 + .30, -deep - .03, .3, 'slate', .04)
        w.box(x - .225, x + .225, y0 + .36, y0 + .92, -deep - .006, -deep + .05, 'hazard', .01)


def mask(k, w, t, y, d, mat='dark', trim='mustard'):
    """A half mask with two round filters and its straps."""
    x, _, z = w.p(t, 0, d)
    k.ball((x, y, z), (.075, .085, .075), mat, n=14)
    for o in (-1, 1):
        w.tube((t + o * .055, y - .02, d - .035), (t + o * .105, y - .035, d - .065), .048, trim, n=14)
        w.tube((t + o * .105, y - .035, d - .065), (t + o * .115, y - .038, d - .071), .036, 'dark', n=12)
        w.slab((t + o * .05, y + .05), (t + o * .02, y + .22), .016, d + .0, d + .008, 'rubber', 0)
    w.tube((t, y - .045, d - .07), (t, y - .05, d - .088), .022, 'steel', n=10)


def tub(k, b):
    """A cut tank with earth and tall leaves."""
    x0, y0, z0, x1, y1, z1 = b
    k.box((x0, y0 + .05, z0), (x1, y1 - .04, z1), 'slate', .05)
    k.box((x0 - .02, y1 - .10, z0 - .02), (x1 + .02, y1, z1 + .02), 'mustard', .02)
    k.box((x0 + .05, y1 - .05, z0 + .05), (x1 - .05, y1 + .004, z1 - .05), 'soot', 0)
    r = k.r
    n = round((x1 - x0) * (z1 - z0) * 34)
    for i in range(n):
        x, z = r.uniform(x0 + .12, x1 - .12), r.uniform(z0 + .12, z1 - .12)
        q, h, s = r.uniform(0, math.tau), r.uniform(.5, 1.35), r.uniform(.10, .34)
        c, e = math.cos(q), math.sin(q)
        a, m, t = (x, y1, z), (x + c * s * .5, y1 + h * .72, z + e * s * .5), (x + c * s * 1.5, y1 + h * .95, z + e * s * 1.5)
        k.bar(a, m, .055, .012, 'leaf', up=(-e, .0, c), cut=0)
        k.bar(m, t, .045, .010, 'leaf', up=(0, 1, 0), cut=0)


def bench(k, b, face):
    """A dark frame, red pads, a line of light under it."""
    x0, y0, z0, x1, y1, z1 = b
    w, D = k.pane(b, face)
    L = w.t1 - w.t0
    w.box(w.t0, w.t1, y0 + .30, y0 + .38, .02, D, 'dark', .015)
    for t in (w.t0 + .12, w.t1 - .12):
        w.box(t - .05, t + .05, y0, y0 + .32, .06, D, 'dark', .015)
    n = max(2, round(L / .68))
    for i in range(n):
        w.box(w.t0 + L * i / n + .015, w.t0 + L * (i + 1) / n - .015, y0 + .38, y1, .0, D - .02, 'rust', .035)
    w.box(w.t0 + .2, w.t1 - .2, y0 + .275, y0 + .295, .10, .14, 'warm', 0)
    k.area(w.p((w.t0 + w.t1) / 2, y0 + .26, .12), (0, -1, 0), L - .4, .05, GOLD, 1.2)
