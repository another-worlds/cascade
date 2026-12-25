"""Small working parts: what a hand takes, what holds, what feeds. Every one of them has a job; nothing here is only for the look.

A frame F lies on a face: x to the right hand of who looks at it, y up, z out of the face. Metres.
"""
import math

import parts as K
from parts import box, cut, hose, move, prism, shell, slab, spin, tube


def latch(F, r=.020):
    """A lock of a quarter turn: a dark cup, a slot, a hair of paint that says it is shut."""
    tube('dark', (0, 0, -.004), (0, 0, .006), r, F, 14)
    tube('steel', (0, 0, .004), (0, 0, .009), r * .72, F, 14)
    box('black', (r * 1.1, r * .22, .003), F @ move(0, 0, .0095), 0)


def latches(F, w, h, z=.0, d=.055, r=.017):
    for x in (-1, 1):
        for y in (-1, 1):
            latch(F @ move(x * (w / 2 - d), y * (h / 2 - d), z), r)


def hinge(F, l=.12):
    """Its pin lies along y."""
    tube('steel', (0, -l / 2, .010), (0, l / 2, .010), .011, F, 10)
    for i in range(3):
        y = -l / 2 + l * (i + .5) / 3
        slab('slate', (-.040 if i % 2 else .0), (.0 if i % 2 else .040), y - l / 7, y + l / 7, -.002, .010, F, .003)


def rail(F, l, out=.075, r=.014, m='ochre', up=False):
    """What a glove holds. Orange, because it is for the hand."""
    P = [(-l / 2, 0, 0), (-l / 2, 0, out), (l / 2, 0, out), (l / 2, 0, 0)]
    if up:
        P = [(y, x, z) for x, y, z in P]
    hose(m, P, r, F, 10, 5)
    for q in (P[0], P[3]):
        tube('slate', (q[0], q[1], -.002), (q[0], q[1], .010), r * 2.1, F, 8)


def port(F, r=.060, ring='ochre', cap=True):
    """A mouth for a hose: its ring says what goes in, its cap hangs on a cord."""
    tube('slate', (0, 0, -.02), (0, 0, .022), r * 1.45, F, 8)
    tube(ring, (0, 0, .020), (0, 0, .032), r * 1.22, F, 24)
    tube('steel', (0, 0, .030), (0, 0, .052), r, F, 24)
    if cap:
        tube('dark', (0, 0, .050), (0, 0, .070), r * .92, F, 8)
        box('steel', (r * 1.5, r * .30, .012), F @ move(0, 0, .074), .004)
        hose('steel', [(r * .9, -r * .2, .05), (r * 1.6, -r * 1.3, .03), (r * 1.5, -r * .4, .012)], .004, F, 6, 5)
    else:
        tube('black', (0, 0, .051), (0, 0, .053), r * .74, F, 20)


def gauge(F, v, r=.036):
    """A needle: it works when there is no power."""
    tube('slate', (0, 0, -.004), (0, 0, .020), r * 1.18, F, 20)
    tube('white', (0, 0, .018), (0, 0, .0215), r, F, 24)
    for i in range(9):
        a = math.radians(225 - i * 33.75)
        box('black' if i < 7 else 'rust', (r * .22, r * .06, .001), F @ move(math.cos(a) * r * .82, math.sin(a) * r * .82, .0222) @ spin(a), 0)
    a = math.radians(225 - 270 * v)
    box('black', (r * .80, r * .07, .001), F @ move(math.cos(a) * r * .34, math.sin(a) * r * .34, .0232) @ spin(a), 0)
    tube('dark', (0, 0, .021), (0, 0, .025), r * .13, F, 10)


def sight(F, h, v, m='water'):
    """A slit of glass in a tank: the level is seen without any power."""
    prism('dark', cut(.050, h, .012), -.004, .010, F)
    prism('black', cut(.022, h - .03, .006), .009, .011, F)
    y1 = -h / 2 + .02 + (h - .04) * v
    slab(m, -.008, .008, -h / 2 + .02, y1, .010, .013, F, 0)
    for i in range(5):
        slab('white', .012, .020, -h / 2 + .02 + (h - .04) * i / 4 - .001, -h / 2 + .02 + (h - .04) * i / 4 + .001, .010, .0115, F, 0)


def junction(F, w=.16, h=.20, lines=3):
    """Where cables part: a box, glands, the cables in clips."""
    shell(F, cut(w, h, w * .16), .055, 'slate', .008)
    latches(F, w, h, .056, .026, .009)
    for i in range(lines):
        x = (i - (lines - 1) / 2) * w * .28
        tube('steel', (x, -h / 2 - .022, .026), (x, -h / 2 + .01, .026), .013, F, 8)
        hose(('cable', 'rubber', 'rubber')[i % 3], [(x, -h / 2 - .02, .026), (x, -h / 2 - .10, .020), (x + .02, -h / 2 - .20, .014)], .009, F, 6, 5)


def flood(F, w=.20):
    """A lamp for whoever works here: it looks along z."""
    prism('dark', cut(w, .09, .02), -.05, .012, F)
    prism('slat', cut(w - .04, .05, .010), .011, .014, F)
    for s in (-1, 1):
        box('steel', (.012, .10, .05), F @ move(s * (w / 2 + .008), 0, -.02), .003)


def eye(F, r=.030):
    """A camera under a hood."""
    prism('dark', cut(r * 3.0, r * 2.6, r * .6), -.05, .02, F)
    tube('visor', (0, 0, .018), (0, 0, .026), r * .85, F, 16)
    slab('slate', -r * 1.6, r * 1.6, r * 1.25, r * 1.5, -.03, .06, F, .003)


def lug(F, r=.045):
    """An eye to lift or to tie by; z is the way it is pulled."""
    slab('steel', -r * 1.4, r * 1.4, -r * .5, r * .5, 0, .012, F, .004)
    n = 14
    hose('steel', [(r * math.cos(math.pi * i / n), 0, .008 + r * 1.1 * math.sin(math.pi * i / n)) for i in range(n + 1)], r * .24, F, 8, 2)


def bottle(F, l=.44, r=.055, m='rust'):
    """It stands along y in two clamps."""
    tube(m, (0, -l / 2, r + .012), (0, l / 2 - .06, r + .012), r, F, 18)
    tube('steel', (0, l / 2 - .06, r + .012), (0, l / 2 - .01, r + .012), r * .5, F, 12, r * .3)
    box('dark', (r * 1.3, .030, r * .7), F @ move(0, l / 2, r + .012), .006)
    for y in (-l * .28, l * .18):
        slab('slate', -r * 1.12, r * 1.12, y - .014, y + .014, 0, r * 2.15, F, .006)


def pull_loop(F, w=.16):
    """The red loop that cuts the power: it is pulled, not turned, a glove goes through it."""
    prism('dark', cut(w * 1.4, w * 1.1, .02), -.004, .012, F)
    hose('red_paint', [(-w * .40, w * .18, .01), (-w * .42, w * .18, .075), (-w * .30, -w * .30, .095), (w * .30, -w * .30, .095), (w * .42, w * .18, .075), (w * .40, w * .18, .01)], .013, F, 10, 6)


def mushroom(F, r=.045):
    """Red cuts the power."""
    tube('dark', (0, 0, -.004), (0, 0, .020), r * 1.25, F, 8)
    tube('red_paint', (0, 0, .034), (0, 0, .052), r, F, 24, r * .8)
    tube('steel', (0, 0, .018), (0, 0, .036), r * .45, F, 12)


def lever(F, l=.16, m='ochre'):
    slab('dark', -.030, .030, -.050, .050, -.002, .018, F, .006)
    tube('steel', (-.034, 0, .020), (.034, 0, .020), .010, F, 10)
    tube(m, (0, 0, .020), (0, l * .8, l * .55), .010, F, 10)
    tube(m, (-.045, l * .8, l * .55), (.045, l * .8, l * .55), .012, F, 10)


def grille(F, w, h, n=5):
    prism('dark', cut(w, h, min(w, h) * .16), -.004, .006, F)
    for i in range(n):
        y = -h / 2 + h * (i + .8) / (n + .6)
        box('slate', (w * .84, h / (n + .6) * .42, .010), F @ move(0, y, .008) @ spin(.5, 'X'), .002)


def seam_bolts(F, w, h, n, z=.0, r=.008):
    """A row of bolts along the upper and the lower edge."""
    for i in range(n):
        x = -w / 2 + w * (i + .5) / n
        for y in (-h / 2, h / 2):
            tube('steel', (x, y, z - .002), (x, y, z + .006), r, F, 6)


def roller(F):
    """What turns a drum: a motor and a rubber roller that leans on the hoop. x along the axis."""
    box('slate', (.20, .20, .16), F, .03)
    tube('dark', (-.10, 0, .10), (.10, 0, .10), .060, F, 16)
    tube('steel', (.10, 0, .10), (.16, 0, .10), .030, F, 12)
    tube('cable', (-.16, 0, .0), (-.10, 0, .0), .022, F, 10)
    for y in (-.07, .07):
        tube('steel', (.101, y, -.04), (.108, y, -.04), .010, F, 6)
