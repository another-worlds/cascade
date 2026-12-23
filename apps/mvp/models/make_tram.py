"""A wagon of the line «Кольцо 1», built and lit in Blender (stage 10).

    blender --background --factory-startup --python apps/mvp/models/make_tram.py -- [grey|draft|final]

Sixteen metres of the city's own transport: a dark hull with one orange line,
wide windows, benches under them, brass rails, a window over the whole end to
look at the way. Everything is made once at the origin (tram.json): the page
(src/tram.mjs) puts ten of them on the line and slides the leaves. The lamps
inside are baked; the sun comes from the page, for the wagon turns under it.
Metres, x right, y 0 the floor, -z forward.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side, grid  # noqa: E402

P = json.load(open(os.path.join(HERE, 'tram.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
PAINT = {
    'wall': (.200, .186, .166), 'pale': (.390, .362, .318), 'dark': (.040, .042, .046), 'plate': (.066, .066, .068), 'teal': (.032, .115, .122), 'orange': (.62, .20, .04),
    'cloth': (.20, .062, .022), 'warm': (1, .70, .40), 'cold': (.68, .87, 1),
}
GLOW = {'warm': 7, 'cold': 9, 'amber': 5, 'red': 7}
L, IN, OUT, END, HIGH = P['half'], P['in'], P['out'], P['end'], P['high']
DW, DH, SILL, HEAD = P['door_w'], P['door_h'], P['sill'], P['head']
INSIDE = grid([-IN, 0, -END, IN, HIGH, END], 1.3, (1.65, .9), .3)
ROUND = [(s * d, y, z) for s in (-1, 1) for d, y in ((2.4, 1.65), (6, 1.65), (9, 5), (9, -3)) for z in range(-14, 15, 4)] + [(x, y, s * z) for s in (-1, 1) for x in (-3, 0, 3) for y, z in ((1.65, 11), (4, 16), (-1.5, 14))]


def fields():
    """The walls between the doors: [(z0, z1, a window's z0, z1)]."""
    d0, d1 = P['doors'][0], P['doors'][1]
    h = DW / 2
    return [(-END, d0 - h, *P['windows'][0]), (d0 + h, d1 - h, *P['windows'][1]), (d1 + h, END, *P['windows'][2])]


def inside(k):
    k.room('in', 24, eyes=INSIDE + [p for p in ROUND if abs(p[1] - 1.65) < .1])
    # The floor: dark plates, a lighter way down the middle, the doors' mats.
    for i in range(8):
        z = -END + 2 * END * i / 8
        k.box((-IN, -.05, z + .005), (IN, 0, z + 2 * END / 8 - .005), 'plate', .004)
    for z in P['doors']:
        for s in (-1, 1):
            a, c = sorted((s * (IN - .34), s * (OUT + .02)))
            k.box((a, 0, z - DW / 2), (c, .006, z + DW / 2), 'hazard', 0)
    # The ceiling: a pale vault, one line of lamps down the middle, a line of air over the windows.
    k.box((-IN, HIGH, -END), (IN, HIGH + .05, END), 'dark', 0)
    for i in range(9):
        z = -END + 2 * END * i / 9
        for s in (-1, 1):
            a, c = sorted((s * .1, s * .98))
            k.box((a, HIGH - .07, z + .02), (c, HIGH, z + 2 * END / 9 - .02), 'pale', .02)
        k.box((-.045, HIGH - .035, z + .12), (.045, HIGH, z + 2 * END / 9 - .12), 'warm', 0)
        k.box((-.1, HIGH - .085, z - .04), (.1, HIGH, z + .04), 'dark', .01)
        k.area((0, HIGH - .1, z + END / 9), (0, -1, 0), .12, 1.4, 0xffb876, 7)
    for s in (-1, 1):
        k.obox((s * 1.2, HIGH - .13, 0), (.56, .04, 2 * END), 'wall', rz=s * -.52, cut=.01)
        k.box((s * 1.0 - .02, HIGH - .085, -END), (s * 1.0 + .02, HIGH - .05, END), 'amber', 0)
        w = Side(k, [-IN, 0, -END, IN, HIGH, END], '+x' if s > 0 else '-x')
        for z0, z1, a, c in fields():
            # Under the sill, round the window, over it.
            w.box(z0, z1, .0, SILL - .05, .0, .07, 'wall', .02)
            w.box(z0, z1, SILL - .05, SILL, -.05, .09, 'dark', .012)
            w.box(z0, z1, HEAD, HIGH - .2, .0, .07, 'wall', .02)
            w.box(a - .02, c + .02, HEAD - .03, HEAD + .02, -.012, .095, 'dark', .008)
            for e0, e1 in ((z0, a), (c, z1)):
                w.box(e0, e1, SILL, HEAD, .0, .03, 'dark', .01)
            n = max(1, round((c - a) / 2))
            for i in range(n + 1):
                t = a + (c - a) * i / n
                w.box(t - .03, t + .03, SILL, HEAD, -.01, .03, 'dark', .01)
            w.tube((a, SILL + .13, -.05), (c, SILL + .13, -.05), .016, 'brass', n=8)
        for z in P['doors']:
            for e in (z - DW / 2, z + DW / 2):
                w.box(e - .045, e + .045, 0, DH + .05, -.03, .1, 'dark', .015)
                w.box(e - .012, e + .012, .35, DH - .12, -.036, -.03, 'cold', 0)
            w.box(z - DW / 2 - .04, z + DW / 2 + .04, DH, HIGH - .14, -.05, .1, 'dark', .02)
            w.box(z - DW / 2, z + DW / 2, DH - .01, DH + .01, -.045, -.02, 'amber', 0)
        # Benches: orange cloth on a dark box, a warm line under it.
        d, h = P['bench_d'], P['bench_h']
        for z0, z1 in P['benches']:
            n = max(2, round((z1 - z0) / .54))
            for i in range(n):
                a, c = z0 + (z1 - z0) * i / n + .008, z0 + (z1 - z0) * (i + 1) / n - .008
                w.box(a, c, h - .09, h, -d, -.03, 'cloth', .03)
                w.box(a, c, h + .02, SILL - .12, -.10, .0, 'cloth', .025)
            w.box(z0 + .02, z1 - .02, .1, h - .1, -d + .09, .0, 'dark', .015)
            w.box(z0 + .08, z1 - .08, .09, .11, -d + .10, -d + .15, 'warm', 0)
            for e in (z0 + .02, z1 - .02):
                w.box(e - .02, e + .02, .0, .74, -d - .01, -.0, 'dark', .015)
                w.tube((e, .72, -d + .03), (e, HIGH - .08, -d + .03), .017, 'brass', n=10)
        # The rail over the way and its loops.
        w.tube((-6.9, 2.08, -.86), (6.9, 2.08, -.86), .016, 'brass', n=10)
        for i in range(9):
            t = -6.4 + i * 1.6
            w.tube((t, 2.08, -.86), (t, HIGH - .06, -.86), .012, 'steel', n=6, caps=False)
        for i in range(14):
            t = -5.9 + i * .9 + (.12 if i % 2 else 0)
            if min(abs(t - z) for z in P['doors']) < .5:
                continue
            for e in (-1, 1):
                w.tube((t + e * .012, 2.09, -.86), (t + e * .058, 1.89, -.86), .009, 'rubber', n=6)
            w.tube((t - .068, 1.885, -.86), (t + .068, 1.885, -.86), .015, 'orange', n=8)
    # The two poles in the middle of each lobby.
    for z in P['doors']:
        k.tube((0, 0, z), (0, HIGH - .08, z), .02, 'brass', n=12)
        for y in (.0, HIGH - .1):
            k.tube((0, y, z), (0, y + .03, z), .06, 'dark', n=14)
    # The ends: a low locker, a rail to lean on, two posts, the great window between them.
    x0, y0, x1, y1 = P['front']
    for s in (-1, 1):
        w = Side(k, [-IN, 0, -END, IN, HIGH, END], '+z' if s > 0 else '-z')
        w.box(-IN, IN, 0, y0 - .04, .0, .1, 'wall', .02)
        w.box(x0, x1, .12, y0 - .12, -.015, .0, 'dark', .01)
        w.box(-IN, IN, y0 - .05, y0, -.06, .12, 'dark', .012)
        w.box(-IN, x0, y0, y1, .0, .12, 'pale', .03)
        w.box(x1, IN, y0, y1, .0, .12, 'pale', .03)
        for x in (x0, x1):
            w.box(x - .03, x + .03, y0, y1, -.02, .12, 'dark', .01)
        w.box(-IN, IN, y1, HIGH, .0, .12, 'dark', .02)
        w.box(x0 + .2, x1 - .2, y1 + .015, y1 + .03, -.012, .0, 'amber', 0)
        w.tube((x0 + .1, 1.02, -.16), (x1 - .1, 1.02, -.16), .022, 'brass', n=10)
        for x in (x0 + .16, 0, x1 - .16):
            w.tube((x, 1.02, -.16), (x, y0 - .02, -.02), .014, 'steel', n=8)
        w.box(x1 + .08, x1 + .24, 1.1, 1.4, -.03, .0, 'dark', .01)
        w.box(x1 + .11, x1 + .21, 1.28, 1.36, -.036, -.03, 'red', 0)


def outside(k):
    k.room('out', 9, sun=1, eyes=ROUND)
    k.box((-1.2, -.42, -L + .3), (1.2, -.05, L - .3), 'dark', .04)
    for s in (-1, 1):
        w = Side(k, [-OUT, 0, -L, OUT, HIGH, L], '+x' if s > 0 else '-x')
        for z0, z1, a, c in fields():
            z0, z1 = (-L + .16 if z0 < -7 else z0), (L - .16 if z1 > 7 else z1)
            w.box(z0, z1, .0, SILL - .02, -.05, .0, 'wall', .03)
            w.box(z0, z1, HEAD, 2.52, -.05, .0, 'wall', .03)
            for e0, e1 in ((z0, a), (c, z1)):
                w.box(e0, e1, SILL - .02, HEAD, -.015, -.002, 'dark', .005)
            w.box(z0 + .02, z1 - .02, .60, .70, -.03, .006, 'orange', .004)
            w.box(z0 + .02, z1 - .02, .73, .745, -.03, .005, 'pale', 0)
            n = max(1, round((c - a) / 2))
            for i in range(n + 1):
                t = a + (c - a) * i / n
                w.box(t - .035, t + .035, SILL, HEAD, -.015, .0, 'dark', .005)
        for z in P['doors']:
            w.box(z - DW / 2 - .02, z + DW / 2 + .02, DH, 2.52, -.06, -.0, 'dark', .02)
            w.box(z - .4, z + .4, 2.3, 2.36, -.03, .006, 'amber', 0)
            w.box(z - DW / 2, z + DW / 2, -.12, -.01, -.08, .02, 'steel', .01)
        # The skirt, open over the beam's rollers.
        for a, c in ((-L + .3, -6.3), (-3.3, 3.3), (6.3, L - .3)):
            w.box(a, c, -.95, -.02, -.12, -.03, 'dark', .04)
            for i in range(4):
                w.box(a + .2, c - .2, -.82 + i * .17, -.76 + i * .17, -.05, -.02, 'steel', 0)
        w.box(-L + .3, L - .3, -.10, .0, -.12, -.01, 'dark', .02)
        k.obox((s * 1.36, 2.62, 0), (.56, .06, 2 * L - .4), 'wall', rz=s * -.62, cut=.02)
        k.box((s * 1.0 - .3, 2.70, -L + .3), (s * 1.0 + .3, 2.80, L - .3), 'dark', .03)
    k.box((-.9, 2.66, -L + .25), (.9, 2.76, L - .25), 'dark', .02)
    for z, l, m, h in ((-5.2, 2.6, 'steel', .3), (0, 3.4, 'dark', .36), (5.2, 2.6, 'steel', .3)):
        k.box((-.62, 2.76, z - l / 2), (.62, 2.76 + h, z + l / 2), m, .06)
        for i in range(6):
            t = z - l / 2 + l * (i + .5) / 6
            k.box((-.5, 2.76 + h, t - .06), (.5, 2.78 + h, t + .06), 'black', 0)
    for s in (-1, 1):
        k.tube((s * .78, 2.84, -6.8), (s * .78, 2.84, 6.8), .045, 'brass' if s < 0 else 'orange', n=10)
    # The rollers that hold the beam between them.
    for z in (-5.0, 5.0):
        k.box((-1.1, -.62, z - 1.0), (1.1, -.40, z + 1.0), 'dark', .05)
        for s in (-1, 1):
            k.box((s * .92 - .16, -1.75, z - .9), (s * .92 + .16, -.4, z + .9), 'dark', .06)
            k.box((s * 1.1 - .03, -1.5, z - .7), (s * 1.1 + .03, -.8, z + .7), 'orange', .03)
            for t in (-.5, .5):
                k.tube((s * .74, -1.35, z + t - .0), (s * .74, -1.05, z + t), .11, 'rubber', n=16)
    # The ends.
    x0, y0, x1, y1 = P['front']
    for s in (-1, 1):
        w = Side(k, [-OUT, 0, -L, OUT, HIGH, L], '+z' if s > 0 else '-z')
        w.box(-OUT + .06, OUT - .06, -.05, y0 - .02, -.14, .0, 'wall', .05)
        w.box(-1.1, 1.1, -.6, -.05, -.5, -.05, 'dark', .06)
        w.box(-OUT + .06, x0 + .02, y0 - .02, y1 + .02, -.14, -.01, 'dark', .05)
        w.box(x1 - .02, OUT - .06, y0 - .02, y1 + .02, -.14, -.01, 'dark', .05)
        w.box(-OUT + .12, OUT - .12, y1, 2.62, -.14, .0, 'dark', .05)
        w.box(-OUT + .1, OUT - .1, .30, .38, -.03, .01, 'orange', .004)
        w.box(-.5, .5, 2.2, 2.45, -.03, .008, 'black', .01)
    for name, m in (('nose', 'cold'), ('tail', 'red')):
        k.room(name, 5, sun=1, eyes=ROUND)
        w = Side(k, [-OUT, 0, -L, OUT, HIGH, L], '-z')
        for s in (-1, 1):
            w.box(s * 1.16 - .24, s * 1.16 + .24, .08, .24, -.04, .02, 'black', .01)
            w.box(s * 1.16 - .2, s * 1.16 + .2, .11, .21, .0, .028, m, 0)
        w.box(-.9, .9, y1 + .5, y1 + .53, -.02, .012, m, 0)


def leaves(k):
    """The two leaves of the doorway on the right at z -4, shut."""
    z, (a, c) = P['doors'][0], P['leaf']
    for name, z0, z1, e in (('leaf-a', z - DW / 2, z, 1), ('leaf-b', z, z + DW / 2, -1)):
        k.room(name, 16, sun=0, eyes=[p for p in INSIDE + ROUND if abs(p[2] - z) < 7])
        k.rooms[-1]['moving'] = True
        k.box((a, .012, z0), (c, SILL - .02, z1), 'wall', .01)
        k.box((a, HEAD, z0), (c, DH, z1), 'wall', .01)
        for t in (z0, z1 - .11):
            k.box((a, SILL - .02, t), (c, HEAD, t + .11), 'wall', .01)
        k.box((a - .006, .60, z0 + .01), (c + .006, .70, z1 - .01), 'orange', 0)
        g = z1 - .05 if e > 0 else z0
        k.box((a - .008, .1, g), (c + .008, DH - .05, g + .05), 'rubber', .006)


def main():
    k = Dress('tram', 61, (), paint=PAINT, glow=GLOW, pools=True)
    inside(k)
    outside(k)
    leaves(k)
    k.group = 0
    for x, y, z in grid([-IN, 0, -END, IN, HIGH, END], 1.5, (1.15,), .3):
        k.probe((x, y, z))
    for z in (-6.2, -2.2, 2.2, 6.2):
        k.lamp((0, HIGH - .25, z), 0xffbf86, 3.2, 5)
    if MODE != 'nocull':
        k.cull()
    k.pack(2048, 1024)
    k.bake([], samples={'grey': 48, 'nocull': 32, 'draft': 256}.get(MODE, 1200), sky=(.11, .092, .074), sun=0)
    k.write(HERE)


main()
