"""The firing range of the works «Север», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_range.py -- [cull|grey|draft|final]

A long low tunnel. Slanted plates hang under its ceiling and hide the lamps from
who stands at the rest: one sees only bands of light on the floor and the walls,
one behind another, down to the big target before the bullet trap. The walls are
lined with ridges that swallow the sound, amber lines go round the tunnel at 8
and at 16 metres. Behind the rest a low quiet corner: a bench under a screen,
ear defenders, a cabinet of cells. The look follows the ranges and armouries of
Star Citizen (links in docs/plans/showcase/README.md). The plan is range.json;
doors, targets, the screen on the rest are drawn by src/region/. Writes
range_parts.bin, range_parts.json, range_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import grid  # noqa: E402
from hard import LOW, SLOT, Hard  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'range.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, Y0, Z0, X1, TOP, Z1 = ROOM = PLAN['room']
BODY, BOARDS = PLAN['bodies'], PLAN['boards']
B = PLAN['baffles']
REST = PLAN['rest']
CZ = (Z0 + Z1) / 2
WARM, COLD, AMBER = 0xffc88e, 0xd6e8ff, 0xff8a2c
LANE = 40.98                                         # where the tunnel begins
END = 68.42                                          # the face of the trap
FRONT = [B['first'] + B['step'] * i for i in range(B['n'])]


def tunnel(k):
    """The lane: plates under the ceiling, lamps in the gaps, ridged walls between steel ribs."""
    k.box((LANE - .4, TOP, Z0 - .3), (X1 + .3, TOP + .1, Z1 + .3), 'dark', 0, dens=3)
    W = Z1 - Z0 + .1
    for i, x in enumerate(FRONT):
        a, b = (x, B['high'], CZ), (x + B['run'], B['low'], CZ)
        k.bar(a, b, .07, W, 'upper', .01)
        # Under it soft strips across the lane, at its low edge a lip of steel.
        dx, dy = B['run'], B['low'] - B['high']
        L = math.hypot(dx, dy)
        nx, ny = dy / L, -dx / L                     # out of its underside
        for j in range(7):
            f = (j + .5) / 7
            c = (x + dx * f + nx * .055, B['high'] + dy * f + ny * .055)
            k.bar((c[0] - dx / L * .085, c[1] - dy / L * .085, CZ), (c[0] + dx / L * .085, c[1] + dy / L * .085, CZ), .05, W - .5, 'foam', .012)
        k.box((x + dx - .05, B['low'] - .10, Z0 - .05), (x + dx + .03, B['low'] + .07, Z1 + .05), 'yell' if i == 0 else 'steel', .01)
        for z in (Z0 + 1.0, CZ, Z1 - 1.0):
            k.tube((x + .35, B['high'] - .12, z), (x + .35, TOP, z), .018, 'steel', n=6, caps=False)
        # The gap behind it: a lamp as wide as the lane, seen by nobody who shoots.
        g = x + dx + (B['step'] - dx) / 2
        last = i == B['n'] - 1
        k.box((g - .10, 3.52, Z0 + .5), (g + .10, 3.60, Z1 - .5), 'dark', .01)
        k.box((g - .06, 3.50, Z0 + .6), (g + .06, 3.525, Z1 - .6), 'cold', 0)
        k.area((g, 3.47, CZ), (.22 if last else 0, -1, 0), .30, W - 1.6, COLD, 30 if last else 17, 110)
        k.beam([g - .42, .02, Z0 + .3, g + .42, 3.3, Z1 - .3], COLD, .20 if i % 2 == 0 else .15, soft=.8, foot=.15)
        k.cone((g, 3.3, CZ), (g, 0, CZ), COLD, 7, 130, reach=5)
        # A steel rib of the wall in every gap.
        for w in (k.side('-z'), k.side('+z')):
            w.box(g - .16, g + .16, 0, B['high'] + .2, -.085, .24, 'dark', .02)
            w.box(g - .07, g + .07, .45, 3.0, -.10, -.07, 'upper', .01)
            w.box(g - .19, g + .19, 0, .30, -.11, .24, 'dark', .02)
    edges = [LANE - .15] + [x + B['run'] + (B['step'] - B['run']) / 2 for x in FRONT] + [X1 + .1]
    for w in (k.side('-z'), k.side('+z')):
        w.box(LANE - .3, X1 + .3, 0, TOP, .17, .24, 'dark', 0, dens=2)
        for i, (p, q) in enumerate(zip(edges, edges[1:])):
            p, q = p + .17, q - .17
            if q - p < .3:
                continue
            m = max(1, round((q - p) / 1.2))
            for j in range(m):
                a, b = p + (q - p) * j / m + .006, p + (q - p) * (j + 1) / m - .006
                w.box(a, b, .02, .92, -.01, .2, 'upper', .025)
                w.box(a + .12, b - .12, .30, .34, -.018, .0, 'dark', .003)
                # Ridges, each a hand high: their upper sides take the light, the lower ones the dark.
                for r in range(10):
                    y = 1.02 + r * .235
                    k.slant(w, a, b, (y, .015), (y + .235, -.075), .05, 'foam', 0)
            w.box(p, q, .925, 1.005, -.045, .2, 'dark', .012)
        w.box(LANE, END, .945, .985, -.052, -.03, 'ora', .004)
    marks(k)


def marks(k):
    """How far it is: a line of amber round the lane, the number on both walls and on the floor."""
    for x, y, z, r, d in BOARDS[:2]:
        for w in (k.side('-z'), k.side('+z')):
            w.box(x - .24, x + .24, 0, B['high'], -.115, .1, 'dark', .02)
            w.box(x - .02, x + .02, .10, 2.95, -.127, -.10, 'amber', 0)
            k.area(w.p(x, 1.5, -.16), w.inward(), .10, 2.6, AMBER, 1.6, 175)
        k.box((x - .05, -.004, Z0 + .1), (x + .05, .006, Z1 - .1), 'yell', .0, faces=4)
        for w, s in ((k.side('-z'), 1), (k.side('+z'), -1)):
            # A plate that stands out of the wall and looks at the rest.
            w.box(x - .60, x - .55, 1.50, 1.94, -.44, -.03, 'dark', .012)
            k.word(str(d), (x - .606, 1.72, w.p(0, 0, -.235)[2]), (-1, 0, 0), .32, .38, '#ffb648', 1.5)
        # The beam its carriage hangs from (the place draws the carriage).
        k.box((x - .11, 3.20, Z0), (x + .17, 3.34, Z1), 'dark', .015)
        k.box((x - .115, 3.235, z - .6), (x + .175, 3.305, z + .6), 'yell', 0)
        # A lamp for what hangs there: only the page's.
        k.cone((x - 1.2, 2.6, z), (x, y, z), COLD, 9, 90, reach=3.4)
        k.word(f'{d} м', (x - .75, .008, z + (1.25 if z < CZ else -1.25)), 'T', .55, 1.6, '#a5752c', yaw=-90)
    for z in (-58.98, -57.18):
        for i in range(int((END - 2.2 - LANE) / 1.6)):
            x = LANE + .5 + i * 1.6
            if all(abs(x + .45 - q[0]) > .6 for q in BOARDS[:2]):
                k.box((x, -.004, z - .02), (x + .9, .005, z + .02), 'line', 0, faces=4)


def trap(k):
    """The end: steel lamellae before the dark, crumbs of rubber at their foot, a frame round the big target of the place."""
    e = k.side('+x')
    x, y, z, r, d = BOARDS[2]
    e.box(Z0 - .1, Z1 + .1, 0, TOP, .16, .24, 'dark', 0, dens=2)
    n = 9
    for i in range(n):
        q = .30 + i * .345
        k.slant(e, Z0 + .28, Z1 - .28, (q, .08), (q + .30, -.24), .025, 'steel', .004)
        e.box(Z0 + .28, Z1 - .28, q - .03, q + .02, .02, .14, 'dark', .006)
    for t, s in ((Z0, 1), (Z1, -1)):
        a, b = sorted((t - s * .05, t + s * .30))
        e.box(a, b, 0, 3.5, -.62, .2, 'dark', .03)
        a, b = sorted((t + s * .05, t + s * .25))
        e.box(a, b, .25, 3.2, -.632, -.60, 'upper', .02)
        e.box(a - .01, b + .01, .04, .24, -.636, -.55, 'hazard', 0)
    e.box(Z0, Z1, 3.36, 3.62, -.62, .2, 'dark', .02)
    # The target's mount: two posts and a cross of steel behind its box.
    for s in (-1, 1):
        k.box((x + .06, .12, z + s * 1.0 - .05), (x + .26, 2.62, z + s * 1.0 + .05), 'upper', .012)
        k.box((x + .05, .14, z + s * 1.0 - .055), (x + .27, .44, z + s * 1.0 + .055), 'hazard', 0)
    k.box((x + .06, 2.55, z - 1.05), (x + .26, 2.66, z + 1.05), 'upper', .012)
    k.box((x - .60, 2.60, z - .84), (x + .10, 2.64, z + .84), 'dark', .008)
    # Crumbs of rubber: a low bank, loose bits before it.
    f = END - .05
    P = [[(f - 1.75 + 1.75 * v, .012 + .40 * v ** 1.4 + .035 * math.sin(i * 1.7 + v * 5) * v, Z1 - .30 + (Z0 - Z1 + .60) * i / 24) for i in range(25)] for v in (0, .25, .5, .75, 1)]
    k.sheet(P, 'rubber')
    r_ = k.r
    for i in range(90):
        a, c = r_.uniform(f - 2.5, f - .3), r_.uniform(Z0 + .4, Z1 - .4)
        v = max(0, (a - f + 1.75) / 1.75)
        s = r_.uniform(.012, .034)
        k.obox((a, .012 + .40 * v ** 1.4 + s * .4, c), (s * 1.6, s, s * 1.2), 'dull' if i % 3 else 'dark', ry=r_.uniform(0, 3), cut=0)
    k.area((x - 1.1, 3.0, z), (.55, -1, 0), .2, 2.6, (.96, .97, 1), 26, 120)
    k.cone((x - 1.5, 2.7, z), (x, y, z), COLD, 14, 90, reach=4)
    e.box(z - .55, z + .55, 2.98, 3.20, -.66, -.60, 'dark', .012)
    k.word('28 м', e.p(z, 3.09, -.668), e.inward(), .17, .9, '#ffb648', 1.5)


def rest(k):
    """The line of fire: the counter, two posts, a beam that lights it, a number over each lane."""
    x0, z0, x1, z1, h = REST
    k.box((x0 + .10, 0, z0 + .06), (x1 - .08, .10, z1 - .06), 'dark', .01)
    k.box((x0 + .06, .10, z0 + .02), (x1 - .04, h - .08, z1 - .02), 'upper', .015)
    n = 5
    for i in range(n):
        a, b = z0 + (z1 - z0) * i / n + .02, z0 + (z1 - z0) * (i + 1) / n - .02
        k.box((x0 + .035, .14, a), (x0 + .08, h - .13, b), 'wall' if i != 2 else 'ora', .018)
        k.box((x0 + .025, h - .27, (a + b) / 2 - .14), (x0 + .05, h - .23, (a + b) / 2 + .14), 'dark', .005)
        k.box((x1 - .06, .14, a), (x1 - .015, h - .13, b), 'upper', .018)
    k.box((x0, h - .085, z0), (x1, h - .02, z1), 'dark', .012)
    k.box((x0 + .012, h - .03, z0 + .012), (x1 - .012, h, z1 - .012), 'mat', .006)
    k.box((x0 - .006, h - .068, z0 + .02), (x0 + .004, h - .045, z1 - .02), 'amber', 0)
    for key, s in (('rng_post_n', -1), ('rng_post_s', 1)):
        a, _, c, b, _, d = BODY[key]
        k.box((a, 0, c), (b, LOW + .05, d), 'dark', .02)
        k.box((a - .004, .04, c - .004), (b + .004, .36, d + .004), 'hazard', 0)
        k.box((a - .012, .6, (c + d) / 2 - .012), (a + .004, 2.1, (c + d) / 2 + .012), 'amber', 0)
        # The lane behind the rest stays clear: only a lamp and a hook on the post.
        k.box((a + .04, 1.30, d if s > 0 else c - .05), (b - .04, 1.52, d + .05 if s > 0 else c), 'yell', .012)
        k.box((a + .09, 1.37, d + .045 if s > 0 else c - .058), (b - .09, 1.45, d + .058 if s > 0 else c - .045), 'red2', .006)
    # The beam over it.
    m = (x0 + x1) / 2
    k.box((m - .22, 2.26, Z0 - .05), (m + .22, LOW + .10, Z1 + .05), 'dark', .02)
    k.box((m - .235, 2.24, Z0), (m - .20, 2.31, Z1), 'yell', .006)
    k.box((m - .10, 2.235, z0 + .1), (m + .10, 2.262, z1 - .1), 'cold', 0)
    k.area((m, 2.22, (z0 + z1) / 2), (0, -1, 0), .18, z1 - z0 - .3, COLD, 9, 150)
    for z in (z0 + .8, z1 - .8):
        k.cone((m - .1, 2.18, z), (m - .4, 0, z), COLD, 8, 130, reach=3.6)
    for x, y, z, r, d in BOARDS:
        k.box((m - .245, 2.38, z - .36), (m - .21, 2.74, z + .36), 'dull', .008)
        k.word(f'{d} м', (m - .250, 2.56, z), (-1, 0, 0), .25, .62, '#ffb648', 1.7)


def corner(k):
    """Behind the shooter: a low ceiling, a bench under a screen with the last series, ear defenders, cells."""
    r = k.r
    n, s, w = k.side('-z'), k.side('+z'), k.side('-x')
    # The ceiling.
    xs = [X0 - .2, X0 + 1.35, X0 + 2.75, X0 + 4.15, LANE - .42]
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        for j in range(4):
            c, d = Z0 - .1 + (Z1 - Z0 + .2) * j / 4, Z0 - .1 + (Z1 - Z0 + .2) * (j + 1) / 4
            k.box((a + .008, LOW, c + .008), (b - .008, LOW + .1, d - .008), 'upper' if (i + j) % 3 else 'wall', .02)
    k.box((X0 - .3, LOW + .1, Z0 - .3), (LANE, LOW + .16, Z1 + .3), 'dark', 0, dens=1)
    for x, z, m, c, p in ((36.9, -59.2, 'warm', WARM, 11), (38.6, -57.6, 'warm', WARM, 11), (36.9, -56.0, 'warm', WARM, 11)):
        k.box((x - .30, LOW - .03, z - .12), (x + .30, LOW + .01, z + .12), 'dark', .012)
        k.box((x - .25, LOW - .04, z - .07), (x + .25, LOW - .025, z + .07), m, 0)
        k.spot((x, LOW - .08, z), (x, 0, z), c, p, angle=100, soft=.85, reach=5, air=.3)
    # North: the way to the open range. South: the way back.
    a, b = PLAN['doors']['lock']
    k.bay(n, X0 - .2, a - .32, 'plain', None)
    k.doorway(n, a, b, 'СТРЕЛЬБИЩЕ', 'signo', 'cold', deep=1.0, trim=(1, 0))
    k.flat(n, b + .235, LANE - .12)
    a, b = PLAN['doors']['fitters']
    k.bay(s, X0 - .2, a - .32, 'panel', None)
    k.doorway(s, a, b, 'СЛЕСАРНАЯ', 'signw', 'cold', deep=0, trim=(1, 0))
    k.flat(s, b + .235, LANE - .12)
    # West: the bench, a screen over it.
    x0, _, z0, x1, h, z1 = BODY['rng_bench']
    c = (z0 + z1) / 2
    k.flat(w, Z0 - .2, z0 - .12, rail=False)
    k.bay(w, z0 - .1, z1 + .1, 'plain', 'warm')
    k.area(w.p(c, SLOT - .05, -.10), (-.5, -1, 0), .05, z1 - z0 - .2, WARM, 6, 150)
    k.flat(w, z1 + .12, Z1 + .2, rail=False)
    w.box(z0 + .10, z1 - .10, 1.12, 2.14, -.035, .1, 'dark', .02)
    w.box(z0 + .15, z1 - .15, 1.17, 2.09, -.042, -.03, 'scr', 0)
    P = lambda t, y, W, H, m: w.box(t - W / 2, t + W / 2, y - H / 2, y + H / 2, -.047, -.040, m, 0)
    k.word('РЕЗУЛЬТАТЫ ДНЯ', w.p(c, 2.00, -.050), w.inward(), .10, 1.4, '#ffb648', 1.3)
    for i, (who, what) in enumerate((('ШТОЛЬЦ', '9,4'), ('ОРТ', '8,8'), ('ДОУ', '8,1'), ('ФЛОР', '7,6'), ('РО', '6,9'))):
        y = 1.86 - i * .135
        k.word(who, w.p(z1 - .72, y, -.050), w.inward(), .085, .80, '#bfe6ff', 1.2)
        k.word(what, w.p(z0 + .38, y, -.050), w.inward(), .085, .34, '#ffffff', 1.2)
        L = (.92, .82, .72, .62, .50)[i]
        P(z0 + 1.42 - L * .42 + .1, y, L * .84, .035, 'cyan' if i else 'amber')
    k.box((x0, .36, z0), (x1, .42, z1), 'dark', .012)
    for i in range(3):
        a, b = z0 + (z1 - z0) * i / 3 + .012, z0 + (z1 - z0) * (i + 1) / 3 - .012
        k.box((x0 + .02, .41, a), (x1 + .0, h, b), 'seat', .025)
    for z in (z0 + .25, z1 - .25):
        k.box((x0 + .05, 0, z - .03), (x1 - .06, .37, z + .03), 'dark', .01)
    k.box((x0 + .10, .05, c - .55), (x1 - .08, .30, c + .10), 'yell', .02)
    k.box((x0 + .10, .27, c - .56), (x1 - .07, .31, c + .11), 'dark', .008)
    # Ear defenders and glasses on pegs.
    x0, _, z0, x1, h, z1 = BODY['rng_ears']
    k.box((x0, 0, z0), (x0 + .10, h, z1), 'dark', .015)
    k.box((x0 + .05, .02, z0 + .02), (x1, .52, z1 - .02), 'upper', .02)
    k.box((x1 - .02, .10, z0 + .06), (x1 + .008, .46, z1 - .06), 'wall', .012)
    k.box((x0 + .05, .52, z0), (x1 + .01, .56, z1), 'steel', .006)
    k.box((x0 + .08, h - .10, z0), (x1 - .05, h - .02, z1), 'dark', .015)
    k.box((x0 + .14, h - .112, z0 + .06), (x0 + .24, h - .095, z1 - .06), 'warm', 0)
    k.area((x0 + .20, h - .13, (z0 + z1) / 2), (-.2, -1, 0), .08, z1 - z0 - .15, WARM, 3.2, 160)
    k.box((x0 + .09, .60, z0 + .02), (x0 + .11, h - .12, z1 - .02), 'pale', 0)
    for row, y in enumerate((1.52, 1.16)):
        for i in range(3):
            z = z0 + .15 + i * (z1 - z0 - .30) / 2
            if (row, i) == (1, 0):
                k.tube((x0 + .10, y + .07, z), (x0 + .24, y + .07, z), .008, 'steel', n=6)
                continue
            defenders(k, x0 + .20, y, z, ('yell', 'red2', 'ora', 'enam', 'yell', 'dark')[row * 3 + i])
    for i in range(4):
        z = z0 + .10 + i * .20
        k.box((x0 + .16, .56, z), (x0 + .32, .56 + (.09, .12, .07, .10)[i], z + .15), ('dark', 'yell', 'dark', 'pale')[i], .012)
    # Cells: a steel cabinet with a lit front.
    x0, _, z0, x1, h, z1 = BODY['rng_cells']
    k.box((x0, 0, z0), (x1 - .03, h, z1), 'dark', .025)
    k.box((x1 - .05, .10, z0 + .05), (x1, .62, z1 - .05), 'upper', .02)
    k.box((x1 - .05, 1.66, z0 + .05), (x1, h - .04, z1 - .05), 'upper', .02)
    k.word('ЯЧЕЙКИ', (x1 + .004, 1.77, (z0 + z1) / 2), (1, 0, 0), .11, .8, '#f0e6c8', .8)
    for i in range(4):
        for j in range(5):
            y, z = .72 + i * .23, z0 + .13 + j * (z1 - z0 - .26) / 4
            k.box((x1 - .045, y - .06, z - .085), (x1 - .012, y + .12, z + .085), 'black', .004)
            if (i, j) not in ((0, 3), (2, 1), (3, 4)):
                k.box((x1 - .03, y - .04, z - .055), (x1 + .012, y + .075, z + .055), ('ora', 'enam', 'steel', 'ora')[i], .014)
                k.box((x1 + .008, y + .035, z - .03), (x1 + .016, y + .047, z + .03), 'green' if (i * 5 + j) % 4 else 'amber', 0)
    for z in (z0 + .02, z1 - .05):
        k.box((x1 - .02, .64, z), (x1 + .01, 1.64, z + .03), 'dim', 0)


def defenders(k, x, y, z, m):
    """Ear defenders on a peg: two cups, a band."""
    for s in (-1, 1):
        k.ball((x, y, z + s * .068), (.045, .055, .030), m, 14)
        k.tube((x, y, z + s * .036), (x, y, z + s * .050), .040, 'dark', n=14)
    P = [(x, y + .03 + math.sin(math.pi * i / 6) * .105, z + math.cos(math.pi * i / 6) * .072) for i in range(7)]
    for a, b in zip(P, P[1:]):
        k.tube(a, b, .008, 'dark', n=6, caps=False)
    k.tube((x - .10, y + .125, z), (x + .04, y + .125, z), .008, 'steel', n=6)


def floor(k):
    k.box((X0 - .3, -.40, Z0 - .3), (X1 + .3, -.28, Z1 + .3), 'dark', 0, dens=2)
    xs = [X0 - .26, 36.7, 38.4, 39.55] + [39.55 + (X1 + .26 - 39.55) * i / 14 for i in range(1, 15)]
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        for c, d in ((Z0 - .26, CZ - 1.05), (CZ - 1.05, CZ + 1.05), (CZ + 1.05, Z1 + .26)):
            k.box((a + .005, -.05, c + .005), (b - .005, 0, d - .005), 'plate' if i < 3 else 'pad', 0)
    k.box((39.02, -.01, Z0 + .3), (39.10, .005, Z1 - .3), 'yell', 0, faces=4)
    k.word('ОГНЕВОЙ РУБЕЖ', (38.66, .008, CZ - .3), 'T', .34, 3.6, '#b98a34', yaw=-90)
    k.box((39.2, -.01, -59.9), (39.95, .010, -56.5), 'mat', .004)
    k.box((40.72, -.01, REST[3] + .05), (40.86, .006, Z1 - .02), 'hazard', 0, faces=4)


def main():
    k = Hard('range', 67, ROOM, {'dark': (.030, .032, .036), 'upper': (.072, .078, .086), 'wall': (.185, .19, .195), 'pale': (.52, .50, .44), 'plate': (.068, .070, .073), 'ora': (.44, .125, .028),
                                 'cold': (.80, .91, 1), 'dim': (.95, .55, .22), 'foam': (.060, .064, .072), 'pad': (.052, .054, .058), 'mat': (.020, .023, .027), 'steel': (.24, .245, .255)})
    walk = grid([X0, 0, Z0, LANE, 3, Z1], 1.1, (1.65, 1.1), .4) + grid([LANE, 0, Z0, X1 - 1.6, 3, Z1], 2.6, (1.65,), .9)
    walk = [p for p in walk if not any(b[0] - .05 < p[0] < b[3] + .05 and p[1] < b[4] + .1 and b[2] - .05 < p[2] < b[5] + .05 for b in BODY.values())]
    walk += [(39.35, 1.66, -58.3), (38.0, 1.65, -53.6), (38.0, 1.65, -51.5), (37.2, 1.65, -61.9), (37.2, 1.65, -63.5)]
    k.room('range', 34, sun=0, eyes=walk)
    floor(k)
    corner(k)
    rest(k)
    k.room('lane', 24, sun=0, eyes=walk)
    tunnel(k)
    trap(k)
    flat = [[b[0], b[2], b[3], b[5]] for b in BODY.values()] + [REST[:4]]
    k.specks([X0, 0, Z0, LANE, 3, Z1], flat, step=1.3)
    k.specks([LANE, 0, Z0, X1 - 1.7, 3, Z1], flat, step=2.6)
    a, b, c = BOARDS
    for q in ((40.3, 1.3, -59.4), (40.14, 1.06, -58.2), (40.3, 1.2, -57.2), (a[0] - .12, a[1], a[2]), (b[0] - .12, b[1], b[2]), (c[0] - .15, c[1], c[2]), (c[0] - .15, 1.9, c[2]), (c[0] - .15, .8, c[2]), (a[0], 3.1, a[2] - .4), (b[0], 3.1, b[2] + .4), (PLAN['switches'][0], 1.23, -60.8), (PLAN['switches'][1], 1.23, -54.85), (PLAN['note'], 1.45, -60.8)):
        k.probe(q)
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(2048, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
