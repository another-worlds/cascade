"""The canteen of the distribution centre «Перевал», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_canteen.py -- [grey|draft|final]

A mess hall under a loading yard: a dim blue shell, long lamps hung low over
six white tables, a warm kitchen behind the counter, three booths let into the
wall. The place's own herbs stand between the tables under a line of pink
lamps. The west half is higher, its side leans over the windows and carries
screens. The look follows the mess halls of the Idris, the Javelin and the
Perseus and Ellroy's stand of Star Citizen (links in
docs/plans/showcase/README.md). The plan is canteen.json; the doors, the
glass, the kettle, the stove, the fridge, the tap, the terminal, what stands
on the tables, the crops and the people are drawn by src/region/. Writes
canteen_parts.bin, canteen_parts.json, canteen_light.webp.
"""
import json
import math
import os
import random
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Side, grid  # noqa: E402
from hard import DEEP, LOW, RING, Hard  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'canteen.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, Y0, Z0, X1, TOP, Z1 = ROOM = PLAN['room']
BAY, DECK, BODY = PLAN['bay'], PLAN['deck'], PLAN['bodies']
LAMP, WARM, COLD, PINK = 0xffe0bc, 0xffb46e, 0xb8d8ff, 0xff96cc
SPINE = 2.62    # the beam over the beds
HANG = 2.26     # the lamps over the tables
SIDE = 1.9      # how far the low ceiling reaches from the south wall
FRONT = -40.30  # the face of the sign over the counter


# ---- the tables

def tables(k):
    for i, (x, z) in enumerate(PLAN['tables']):
        # A dark plate with a steel edge, small lamps let into its corners, a number.
        k.octa(x, z, 1.62, 1.42, .5, -.04, .010, 'dark')
        for s in (-1, 1):
            k.box((x - 1.05, .004, z + s * 1.33 - .02), (x + 1.05, .014, z + s * 1.33 + .02), 'steel', 0, faces=4)
            k.box((x + s * 1.53 - .02, .004, z - .85), (x + s * 1.53 + .02, .014, z + .85), 'steel', 0, faces=4)
            for u in (-1, 1):
                k.obox((x + s * 1.29, .012, z + u * 1.09), (.20, .012, .05), 'cold', ry=s * u * math.pi / 4, cut=0)
        k.word(str(i + 1), (x - 1.24, .013, z + .55), 'T', .44, .4, '#c8661f')
        # The top: white, its corners cut, a dark line along the middle.
        k.octa(x, z, .85, .45, .15, .712, .76, 'white2')
        k.octa(x, z, .80, .40, .13, .672, .712, 'dark')
        k.box((x - .58, .755, z - .045), (x + .58, .7625, z + .045), 'black', 0)
        for s in (-1, 1):
            k.box((x + s * .70 - .06, .755, z - .02), (x + s * .70 + .06, .7625, z + .02), 'ora', 0)
            k.bar((x + s * .32, .68, z), (x + s * .60, .05, z), .075, .30, 'dark', .015)
            k.box((x + s * .60 - .075, .010, z - .46), (x + s * .60 + .075, .058, z + .46), 'dark', .015)
            for u in (-1, 1):
                k.bar((x + s * .54, .12, z + u * .10), (x + s * .54, .37, z + u * .76), .05, .05, 'dark', .008)
        k.box((x - .47, .34, z - .045), (x + .47, .40, z + .045), 'ora', .012)
        for u in (-1, 1):
            c = z + u * .79
            k.box((x - .78, .40, c - .17), (x + .78, .46, c + .17), 'white2', .022)
            k.box((x - .74, .365, c - .13), (x + .74, .40, c + .13), 'dark', .008)
        # The lamp: a long dark case with wings, hung on two rods.
        top, L, y = DECK if x < BAY else TOP, 1.28, HANG
        k.box((x - L, y + .075, z - .085), (x + L, y + .17, z + .085), 'dark', .02)
        for u in (-1, 1):
            k.obox((x, y + .055, z + u * .155), (2 * L, .018, .18), 'upper', rx=u * .5, cut=.004)
            k.box((x + u * L - .016, y - .004, z - .245), (x + u * L + .016, y + .185, z + .245), 'dark', .012)
            k.box((x + u * (L + .012) - .008, y + .06, z - .12), (x + u * (L + .012) + .008, y + .10, z + .12), 'ora', 0)
            k.tube((x + u * .95, y + .17, z), (x + u * .95, top, z), .012, 'dark', n=6, caps=False)
        k.box((x - L + .04, y - .012, z - .045), (x + L - .04, y + .030, z + .045), 'warm', 0)
        k.box((x - L + .03, y + .030, z - .06), (x + L - .03, y + .08, z + .06), 'dark', 0)
        k.tube((x + .7, y + .17, z), (x + .82, top, z), .008, 'rubber', n=5, caps=False)
        k.area((x, y - .02, z), (0, -1, 0), 2.2, .10, LAMP, 5.5, 165)
        for u in (-.7, .7):
            k.cone((x + u, y - .03, z), (x + u, 0, z), LAMP, 3.2, 138)
        # Napkins and two shakers in the middle.
        k.box((x - .07, .762, z - .04), (x + .07, .85, z + .04), 'dark', .01)
        k.box((x - .055, .85, z - .012), (x + .055, .885, z + .012), 'white2', 0)
        for u in (-1, 1):
            k.tube((x + u * .12, .762, z), (x + u * .12, .84, z), .018, 'steel' if u > 0 else 'ora', n=8)


# ---- the beds between them

def island(k):
    """Three beds, a post at each end, one beam over all with the lamps of the plants."""
    c = (PLAN['beds'][0][1] + PLAN['beds'][0][3]) / 2
    a, b = PLAN['beds'][0][0] - .45, PLAN['beds'][-1][2] + .45
    k.box((a, SPINE, c - .17), (b, SPINE + .28, c + .17), 'dark', .035)
    for s in (-1, 1):
        k.box((a + .1, SPINE + .10, c + s * .17 - .012), (b - .1, SPINE + .15, c + s * .17 + .012), 'ora', .004)
        k.tube((a + .1, SPINE + .34, c + s * .09), (b - .1, SPINE + .34, c + s * .09), .045 if s > 0 else .03, 'steel' if s > 0 else 'ora', n=10)
    for x0, z0, x1, z1 in PLAN['beds']:
        k.box((x0 + .08, 0, z0 + .08), (x1 - .08, .11, z1 - .08), 'dark', 0)
        k.box((x0 + .04, .085, z0 + .04), (x1 - .04, .11, z1 - .04), 'dim', 0)
        n = 3
        for i in range(n):
            p, q = x0 + (x1 - x0) * i / n + .008, x0 + (x1 - x0) * (i + 1) / n - .008
            for u, v in ((z0, z0 + .06), (z1 - .06, z1)):
                k.box((p, .11, u), (q, .63, v), 'upper', .03)
            for u in (z0 - .004, z1 - .008):
                k.box((p + .12, .30, u), (q - .12, .345, u + .012), 'black', 0)
        for x in (x0, x1 - .06):
            k.box((x, .11, z0 + .062), (x + .06, .63, z1 - .062), 'upper', .03)
        for p, q in (((x0 - .02, z0 - .02), (x1 + .02, z0 + .10)), ((x0 - .02, z1 - .10), (x1 + .02, z1 + .02)), ((x0 - .02, z0 + .102), (x0 + .10, z1 - .102)), ((x1 - .10, z0 + .102), (x1 + .02, z1 - .102))):
            k.box((p[0], .64, p[1]), (q[0], .75, q[1]), 'ora', .02)
        k.box((x0 + .08, .64, z0 + .08), (x1 - .08, .70, z1 - .08), 'rubber', 0)
        for x, s in ((x0 + .16, -1), (x1 - .16, 1)):
            k.box((x - .10, .60, c - .15), (x + .10, SPINE + .02, c + .15), 'dark', .03)
            k.box((x + s * .10 - .006, .95, c - .025), (x + s * .10 + .006, 2.25, c + .025), 'dim', 0)
            for y in (.78, 2.40):
                k.box((x - .125, y, c - .175), (x + .125, y + .10, c + .175), 'ora', .015)
            k.tube((x, SPINE + .2, c), (x, DECK if x < BAY else TOP, c), .035, 'dark', n=8, caps=False)
        # The hood: the light deep between two plates.
        m = (x0 + x1) / 2
        L = x1 - x0 - .7
        k.box((m - L / 2, SPINE - .115, c - .04), (m + L / 2, SPINE - .075, c + .04), 'grow', 0)
        k.box((m - L / 2, SPINE - .075, c - .06), (m + L / 2, SPINE + .01, c + .06), 'dark', 0)
        for s in (-1, 1):
            k.obox((m, SPINE - .045, c + s * .13), (L + .06, .10, .018), 'dark', rx=-s * .45, cut=.004)
        k.area((m, SPINE - .12, c), (0, -1, 0), L, .10, PINK, 10, 130)
        k.cone((m, SPINE - .13, c), (m, 0, c), PINK, 4, 110, reach=4)


# ---- the counter

def food(k, a, b, z0, z1, kind):
    """What lies in one well of the counter."""
    r, y = k.r, .985
    mat = {'stew': 'stew', 'greens': 'salad', 'grain': 'grain', 'buns': 'board', 'cutlets': 'cloth', 'soup': 'steel'}[kind]
    if kind in ('stew', 'grain'):
        k.box((a, .91, z0), (b, y, z1), mat, .01)
        for _ in range(14):
            x, z, s = r.uniform(a + .05, b - .05), r.uniform(z0 + .04, z1 - .04), r.uniform(.022, .045)
            k.obox((x, y + .002, z), (s * 1.6, s, s * 1.3), r.choice(['grain', 'salad', 'stew', 'board']) if kind == 'stew' else mat, ry=r.uniform(0, 3), rx=r.uniform(-.4, .4), cut=s * .25)
    elif kind == 'greens':
        k.box((a, .91, z0), (b, .955, z1), 'leaf', 0)
        for _ in range(34):
            x, z, t = r.uniform(a + .06, b - .06), r.uniform(z0 + .05, z1 - .05), r.uniform(0, math.tau)
            k.obox((x, .975 + r.uniform(0, .05), z), (r.uniform(.07, .12), .012, r.uniform(.05, .08)), 'salad' if r.random() < .82 else 'stew', ry=t, rx=r.uniform(-.7, .7), cut=0)
    elif kind == 'soup':
        for i in range(2):
            x = a + (b - a) * (i + .5) / 2
            k.tube((x, .90, (z0 + z1) / 2), (x, 1.045, (z0 + z1) / 2), .135, 'steel', n=18)
            k.tube((x, 1.0, (z0 + z1) / 2), (x, 1.047, (z0 + z1) / 2), .118, ('stew', 'grain')[i], n=18)
            k.bar((x + .05, 1.03, (z0 + z1) / 2), (x + .17, 1.21, (z0 + z1) / 2 - .06), .014, .014, 'steel', 0)
    else:
        k.box((a, .91, z0), (b, .955, z1), 'steel', 0)
        n, m = (4, 2) if kind == 'buns' else (5, 3)
        for i in range(n):
            for j in range(m):
                p = (a + (b - a) * (i + .5) / n + r.uniform(-.008, .008), .965 if m == 3 else .985, z0 + (z1 - z0) * (j + .5) / m + r.uniform(-.008, .008))
                s = min((b - a) / n, (z1 - z0) / m) * .44
                k.ball(p, (s, s * (.62 if kind == 'buns' else .4), s), mat, 10)


def counter(k):
    """Fourteen metres: warm wells under a shelf, a rail for the trays, a till with an orange corner."""
    x0, z0, x1, z1 = PLAN['counter']
    q, r = x1 - 3.2, k.r
    k.box((x0 + .05, 0, z0 + .08), (x1 - .10, .14, z1 - .34), 'dark', 0)
    k.box((x0 + .1, .085, z1 - .345), (q, .13, z1 - .325), 'warm', 0)
    n = 7
    for i in range(n):
        a, b = x0 + (q - x0) * i / n + .008, x0 + (q - x0) * (i + 1) / n - .008
        k.box((a, .14, z1 - .42), (b, .74, z1 - .27), 'upper' if i % 3 else 'wall', .035)
        k.box((a + .16, .52, z1 - .278), (b - .16, .56, z1 - .262), 'black', .004)
        k.box((a, .14, z0 + .01), (b, .92, z0 + .12), 'upper', .025)
        k.box((a + .3, .78, z0 - .012), (b - .3, .80, z0 + .02), 'steel', .004)
    k.box((x0, .75, z1 - .44), (q, .90, z1 - .255), 'ora', .02)
    k.box((x0, .14, z0 + .1), (x0 + .1, .96, z1 - .27), 'upper', .02)
    # The rail for the trays.
    for i in range(3):
        k.tube((x0 + .15, .925, z1 - .215 + i * .085), (q - .02, .925, z1 - .215 + i * .085), .016, 'steel', n=8)
    for i in range(10):
        x = x0 + .4 + (q - x0 - .7) * i / 9
        k.box((x - .018, .80, z1 - .26), (x + .018, .912, z1 - .02), 'dark', .006)
    # The top with its wells.
    w0, w1, u0, u1 = x0 + 1.0, q - .12, z0 + .14, z1 - .37
    for a, b, c, d in ((x0 - .02, w0, z0 - .02, z1 - .24), (w1, q, z0 - .02, z1 - .24), (w0, w1, z0 - .02, u0), (w0, w1, u1, z1 - .24)):
        k.box((a, .95, c), (b, 1.02, d), 'dark' if a == w0 else 'steel', .008)
    kinds = ['soup', 'stew', 'grain', 'cutlets', 'greens', 'stew', 'buns', 'grain', 'greens', 'cutlets', 'stew', 'buns']
    p = (w1 - w0) / len(kinds)
    k.box((w0, .895, u0), (w1, .91, u1), 'dark', 0)
    for i, kind in enumerate(kinds):
        a, b = w0 + p * i, w0 + p * (i + 1)
        k.box((a - .02, .91, u0), (a + .02, 1.012, u1), 'dark', .004)
        food(k, a + .035, b - .035, u0 + .012, u1 - .012, kind)
        if i % 2 == 0 or i == len(kinds) - 1:
            for x in ((a,) if i % 2 == 0 else (b - .02,)):
                k.bar((x, 1.0, z0 + .06), (x, 1.42, z0 + .22), .035, .035, 'dark', .006)
                k.bar((x, 1.02, u1 + .07), (x, 1.42, u1 - .06), .022, .022, 'steel', .004)
    k.box((w0 - .06, 1.42, z0 + .10), (w1 + .06, 1.455, u1 - .02), 'dark', .008)
    k.box((w0, 1.395, z0 + .20), (w1, 1.425, z0 + .25), 'warm', 0)
    k.area(((w0 + w1) / 2, 1.38, z0 + .24), (0, -1, .12), w1 - w0, .06, WARM, 7, 150)
    # Plates and forks where one begins.
    for i, h in enumerate((.17, .11)):
        for j in range(int(h / .017)):
            k.tube((x0 + .28 + i * .32, 1.02 + j * .017, z0 + .30), (x0 + .28 + i * .32, 1.033 + j * .017, z0 + .30), .125, 'white2', n=16)
    k.box((x0 + .14, 1.02, z0 + .47), (x0 + .74, 1.10, z0 + .55), 'dark', .01)
    # The till: orange, its corner cut off.
    c = .30
    k.box((q + .01, .14, z0 + .01), (x1 - c, .93, z1 - .03), 'ora', .04)
    k.box((x1 - c - .04, .14, z0 + .01), (x1 - .02, .93, z1 - c), 'ora', .04)
    k.obox((x1 - (c + .02) / 2 - .035, .535, z1 - (c + .03) / 2 - .035), (c * 1.40, .78, .10), 'ora', ry=math.pi / 4, cut=.03)
    k.box((q + .16, .30, z1 - .036), (x1 - c - .12, .34, z1 - .022), 'black', .004)
    k.box((q + .16, .72, z1 - .036), (x1 - c - .12, .75, z1 - .020), 'warm', 0)
    k.box((q, .95, z0 - .02), (x1 - c, 1.02, z1 + .02), 'dark', .012)
    k.box((x1 - c, .95, z0 - .02), (x1 + .02, 1.02, z1 - c), 'dark', .012)
    k.obox((x1 - (c + .02) / 2 - .03, .984, z1 - (c + .02) / 2 - .03), (c * 1.44, .068, .12), 'dark', ry=math.pi / 4, cut=.008)
    k.box((-53.02, 1.02, z0 + .30), (-52.92, 1.14, z0 + .40), 'dark', .01)
    k.obox((-52.97, 1.25, z0 + .36), (.50, .32, .035), 'dark', rx=-.32, cut=.01)
    k.obox((-52.97, 1.256, z0 + .379), (.44, .26, .008), 'cyan', rx=-.32, cut=0)
    for j in range(11):
        k.box((q + .10, 1.02 + j * .017, z0 + .16), (q + .56, 1.031 + j * .017, z0 + .50), 'seat' if j % 5 else 'white2', .004)
    for i in range(3):
        for j in range(2):
            k.tube((x1 - .62 + i * .1, 1.02, z0 + .12 + j * .1), (x1 - .62 + i * .1, 1.12, z0 + .12 + j * .1), .036, 'white2', n=10)


def canopy(k):
    """The roof over the counter and the cook, its face with the name in tubes of light."""
    x0, x1, f = -66.3, -51.7, FRONT
    k.box((x0, 2.47, Z0 - .3), (x1, 2.60, f - .05), 'dark', .02)
    n = 5
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n + .006, x0 + (x1 - x0) * (i + 1) / n - .006
        k.box((a, 2.58, f - .30), (b, 3.36, f - .06), 'dark', .03)
    k.box((x0, 3.36, Z0 - .2), (x1, 3.42, f - .04), 'dark', .02)
    k.box((x0 - .03, 2.44, f - .16), (x1 + .03, 2.55, f + .02), 'ora', .025)
    k.box((x0 - .03, 3.32, f - .16), (x1 + .03, 3.41, f + .02), 'upper', .02)
    for x in (x0, x1):
        k.box((x - .03, 2.44, Z0 - .1), (x + .03, 3.40, f - .16), 'upper', .015)
        k.box((x - .045, 2.52, f - .22), (x + .045, 3.36, f + .012), 'dark', .02)
    # Its ends: three fields in a frame, louvres in the middle one, a small sign to the side one comes from.
    for s, x in ((-1, x0 - .03), (1, x1 + .03)):
        za, zb = Z0 + .06, f - .24
        for i in range(3):
            a, b = za + (zb - za) * i / 3 + .05, za + (zb - za) * (i + 1) / 3 - .05
            p, q = sorted((x, x + s * .035))
            k.box((p, 2.60, a), (q, 3.29, b), 'dark' if i == 1 else 'wall', .025)
            for j in range(6 if i == 1 else 0):
                k.obox((x + s * .045, 2.68 + j * .105, (a + b) / 2), (.05, .012, b - a - .12), 'upper', rz=-s * .5, cut=0)
            if i != 1:
                p, q = sorted((x + s * .035, x + s * .043))
                k.box((p, 2.66, a + .06), (q, 2.685, b - .06), 'ora', 0)
        k.word('РАЗДАЧА', (x + s * .04, 2.985, zb - (zb - za) / 6), (s, 0, 0), .20, .92, '#ffc58c', 1.6)
    c = -59.0
    for y in (2.80, 3.13):
        for a, b in ((x0 + .30, c - 2.75), (c + 2.75, x1 - .30)):
            k.box((a, y - .021, f - .055), (b, y + .021, f - .01), 'signb', 0)
            for x in (a + .25, b - .25):
                k.box((x - .02, y - .035, f - .07), (x + .02, y + .035, f - .03), 'steel', 0)
    for s in (-1, 1):
        for j in range(3):
            m = c + s * 2.36
            k.box((m - .24 + .06 * j, 2.780 + j * .165, f - .055), (m + .24 - .06 * j, 2.825 + j * .165, f - .01), 'signo', 0)
    k.word('РАЗДАЧА', (c, 2.965, f - .035), (0, 0, 1), .54, 4.1, '#ffc58c', 2.2)
    k.area((c, 2.97, f + .05), (0, -.35, 1), 13.6, .4, 0x86bcff, 6, 170)
    # Under it: four strips of warm light, posts on the ends of the counter.
    for i in range(4):
        a = x0 + .75 + i * 3.42
        k.box((a, 2.44, -41.42), (a + 2.85, 2.475, -41.28), 'dark', .008)
        k.box((a + .05, 2.43, -41.39), (a + 2.80, 2.452, -41.31), 'warm', 0)
        k.cone((a + 1.4, 2.42, -41.35), (a + 1.4, 0, -40.9), WARM, 9, 150)
    k.area((c, 2.41, -41.35), (0, -1, .10), 13.0, .1, WARM, 22, 160)
    for x in (-65.88, -55.2, -52.14):
        k.box((x - .07, 1.0, -41.38), (x + .07, 2.48, -41.24), 'dark', .02)
    # Two boards with pictures at its ends.
    for a, b in ((-65.7, -64.0), (-54.1, -52.4)):
        k.box((a, 1.92, -41.98), (b, 2.42, -41.93), 'black', .01)
        s = Side(k, (X0, 0, -41.93, X1, 4, Z1), '-z')
        k.screen(s, a + .04, (a + b) / 2 - .02, 1.95, 2.39, -.004)
        k.screen(s, (a + b) / 2 + .02, b - .04, 1.95, 2.39, -.004)


def kitchen(k):
    """Behind the cook: a bright room two and a half metres deep, nobody goes there. Its first table stands at the wall."""
    x0, zb, x1, zf = PLAN['kitchen']
    r = random.Random(4)
    k.box((x0 - .1, -.06, zb - .1), (x1 + .1, 0, zf - .2), 'plate', 0)
    n = 9
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n + .005, x0 + (x1 - x0) * (i + 1) / n - .005
        k.box((a, 0, zb - .08), (b, 1.42, zb), 'pale', .008)
        k.box((a, 1.43, zb - .08), (b, 2.7, zb), 'pale', .008)
    for x, s in ((x0, -1), (x1, 1)):
        k.box((x, 0, zb - .1), (x + s * .1, 2.7, zf + .02), 'pale', 0)
        k.box((x - .09 if s < 0 else x - .02, 0, zf - .20), (x + .02 if s < 0 else x + .09, 2.47, zf + .03), 'dark', .02)
    k.box((x0 - .1, 2.62, zb - .1), (x1 + .1, 2.7, zf), 'upper', 0)
    # The first table.
    n = 10
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n + .008, x0 + (x1 - x0) * (i + 1) / n - .008
        k.box((a, .12, zf - .60), (b, .86, zf - .03), 'steel' if i % 4 else 'upper', .015)
        k.box((a + .12, .76, zf - .034), (b - .12, .785, zf - .005), 'dark', .004)
    k.box((x0, 0, zf - .55), (x1, .12, zf - .10), 'dark', 0)
    k.box((x0, .87, zf - .66), (x1, .93, zf - .01), 'steel', .01)
    for x, w, m in ((-62.4, .55, 'board'), (-57.1, .6, 'board'), (-54.7, .5, 'white2')):
        k.box((x, .93, zf - .50), (x + w, .955, zf - .16), m, .006)
    for x, m in ((-61.4, 'salad'), (-60.9, 'stew'), (-56.0, 'grain'), (-53.6, 'salad'), (-53.1, 'stew')):
        k.box((x, .93, zf - .52), (x + .42, 1.05, zf - .20), 'dark', .012)
        for _ in range(9):
            k.ball((x + r.uniform(.06, .36), 1.05, zf - r.uniform(.26, .46)), r.uniform(.035, .055), m, 8)
    # The beam over it, a rail with ladles and pans.
    k.box((x0 - .1, 2.34, zf - .26), (x1 + .1, 2.50, zf + .03), 'dark', .02)
    k.box((x0 + .3, 2.325, zf - .20), (x1 - .3, 2.345, zf - .10), 'warm', 0)
    k.tube((x0 + .3, 2.20, zf - .34), (x1 - .3, 2.20, zf - .34), .014, 'steel', n=6)
    x = x0 + .7
    while x < x1 - .6:
        L = r.uniform(.22, .36)
        k.box((x - .008, 2.20 - L, zf - .345), (x + .008, 2.20, zf - .335), 'steel', 0)
        if r.random() < .45:
            s = r.uniform(.09, .14)
            k.tube((x, 2.20 - L - s, zf - .36), (x, 2.20 - L - s, zf - .32), s, 'dark', n=16)
        else:
            k.ball((x, 2.20 - L - .02, zf - .34), (.045, .035, .045), 'steel', 10)
        x += r.uniform(.24, .62)
    # Fridges.
    for a, b in ((-63.2, -62.36), (-62.33, -61.5)):
        k.box((a, .08, zb), (b, 2.15, zb + .66), 'steel', .02)
        k.box((a + .06, .16, zb + .655), (b - .06, 2.08, zb + .68), 'wall', .015)
        k.box((b - .15, .95, zb + .68), (b - .11, 1.45, zb + .72), 'dark', .008)
        k.box((a + .14, 1.80, zb + .678), (a + .40, 1.90, zb + .688), 'cyan', 0)
    # The range: pots on red rings under a steel hood with lamps.
    k.box((-61.35, .10, zb), (-58.35, .90, zb + .72), 'steel', .015)
    k.box((-61.37, .90, zb), (-58.33, .94, zb + .74), 'black', .008)
    for i, (x, rr, h) in enumerate(((-60.95, .17, .26), (-60.30, .21, .34), (-59.60, .15, .20), (-58.85, .19, .30))):
        k.tube((x, .935, zb + .40), (x, .948, zb + .40), rr + .03, 'furnace', n=20)
        k.tube((x, .95, zb + .40), (x, .95 + h, zb + .40), rr, 'steel', n=20)
        k.tube((x, .95 + h, zb + .40), (x, .965 + h, zb + .40), rr + .012, 'dark', n=20)
        k.jet((x, 1.0 + h, zb + .40), (.05, 1.2, .1), .10, .34, (.42, .36, .30), .55, speed=.7)
    k.box((-61.45, 2.05, zb), (-58.25, 2.62, zb + .55), 'steel', .02)
    k.obox((-59.85, 1.98, zb + .62), (3.2, .42, .04), 'steel', rx=-.62, cut=.01)
    k.box((-61.45, 1.80, zb), (-58.25, 1.84, zb + .78), 'steel', .01)
    for x in (-60.9, -59.85, -58.8):
        k.box((x - .3, 1.785, zb + .30), (x + .3, 1.802, zb + .44), 'warm', 0)
    # Ovens, two over two, bread in their light.
    for i in range(2):
        for j in range(2):
            a, y = -58.05 + i * 1.10, .30 + j * .92
            k.box((a, y, zb), (a + 1.06, y + .88, zb + .70), 'steel', .02)
            k.box((a + .08, y + .16, zb + .69), (a + .80, y + .78, zb + .715), 'black', .01)
            k.box((a + .14, y + .24, zb + .712), (a + .74, y + .70, zb + .720), 'amber' if (i + j) % 2 else 'window', 0)
            for h in (.38, .54):
                k.box((a + .14, y + h, zb + .719), (a + .74, y + h + .022, zb + .724), 'black', 0)
            k.box((a + .10, y + .80, zb + .70), (a + .78, y + .825, zb + .74), 'dark', .006)
            k.box((a + .88, y + .56, zb + .69), (a + .98, y + .72, zb + .708), 'cyan', 0)
    # Shelves with pots over a work table, the wash-up in the corner.
    k.box((-55.7, .10, zb), (-51.1, .88, zb + .62), 'upper', .02)
    k.box((-55.72, .88, zb), (-51.08, .92, zb + .64), 'steel', .01)
    for y in (1.36, 1.72, 2.08):
        k.box((-55.6, y - .03, zb), (-53.2, y, zb + .36), 'steel', .005)
        x = -55.5
        while x < -53.42:
            rr, h = r.uniform(.06, .125), r.uniform(.12, .27)
            k.tube((x + rr, y, zb + .19), (x + rr, y + h, zb + .19), rr, r.choice(['steel', 'white2', 'ora', 'steel', 'brass', 'dark']), n=12)
            x += 2 * rr + r.uniform(.02, .10)
    k.box((-52.95, .92, zb), (-51.2, 1.95, zb + .60), 'steel', .02)
    k.box((-52.75, 1.05, zb + .595), (-51.7, 1.62, zb + .62), 'black', .01)
    for i in range(6):
        k.box((-52.72 + i * .17, 1.05, zb + .615), (-52.58 + i * .17, 1.50, zb + .63), 'rubber', .004)
    k.jet((-52.2, 1.95, zb + .4), (.1, .7, .2), .14, .4, (.42, .38, .34), .5, speed=.8)
    for x in (-61.7, -58.6, -55.5, -52.4):
        k.box((x - .55, 2.60, zb + 1.35), (x + .55, 2.625, zb + 1.50), 'cold', 0)
    k.area(((x0 + x1) / 2, 2.58, zb + 1.42), (0, -1, -.25), x1 - x0 - 1.2, .3, 0xffe9cf, 46, 170)
    for x in (-62.0, -58.4, -54.0):
        k.cone((x, 2.40, -43.3), (x, 0, -42.3), 0xffe2c0, 9, 150)


# ---- the walls

def north(k):
    n = k.side('-z')
    # A garden on shelves: four floors of lettuce in pink light.
    x0, _, z0, x1, y1, z1 = BODY['mess_farm']
    n.box(X0 - .2, x1 + .2, 0, DECK, .10, .24, 'dark', 0)
    r = random.Random(8)
    m = (x0 + x1) / 2
    for x in (x0 + .05, m, x1 - .05):
        for z in (z0 + .06, z1 - .05):
            k.box((x - .045, 0, z - .045), (x + .045, y1, z + .045), 'dark', .012)
    for a, b in ((x0 + .1, m - .05), (m + .05, x1 - .1)):
        for j in range(4):
            y = .16 + j * .59
            k.box((a, y, z0 + .06), (b, y + .10, z1 - .02), 'white2' if j % 2 else 'pale', .015)
            k.box((a + .03, y + .095, z0 + .1), (b - .03, y + .104, z1 - .06), 'rubber', 0)
            c = (z0 + z1) / 2
            k.box((a + .05, y + .545, c - .10), (b - .05, y + .59, c + .10), 'dark', .008)
            k.box((a + .08, y + .53, c - .035), (b - .08, y + .55, c + .035), 'grow', 0)
            i = 0
            while a + .13 + i * .235 < b - .08:
                for q in (-.19, .17):
                    p = (a + .13 + i * .235 + r.uniform(-.02, .02), y + .10, c + q + r.uniform(-.02, .02))
                    s, t0 = r.uniform(.8, 1.15), r.uniform(0, 6)
                    for h in range(8):
                        t, e = t0 + h * 2.4, .35 + .13 * h
                        k.blade(p, (math.sin(t) * math.sin(e), math.cos(e), math.cos(t) * math.sin(e)), .17 * s, .085 * s, 'salad' if (i + j) % 3 else 'leaf')
                i += 1
    k.box((x0 - .04, 2.52, z0), (x1 + .04, 2.66, z1 + .06), 'dark', .025)
    s = Side(k, (X0, 0, z1 + .06, X1, 4, Z1), '-z')
    s.box(m - .80, m + .80, 2.66, 3.00, -.01, .05, 'dark', .02)
    s.box(m - .76, m + .76, 2.655, 2.675, -.022, -.008, 'signg', 0)
    k.word('ОГОРОД', s.p(m, 2.845, -.014), s.inward(), .22, 1.4, '#7dffb4', 1.2)
    k.tube((x1 + .17, 0, Z0 + .22), (x1 + .17, DECK, Z0 + .22), .12, 'steel', n=14, caps=False)
    for y in (.4, 1.2, 2.0, 2.9, 3.8):
        k.tube((x1 + .17, y, Z0 + .22), (x1 + .17, y + .08, Z0 + .22), .145, 'dark', n=14)
    # A trolley with crates of greens before it.
    a, _, u, b, h, v = BODY['mess_cart']
    k.box((a, .20, u), (b, .27, v), 'steel', .02)
    for x in (a + .15, b - .15):
        for z in (u + .12, v - .12):
            k.tube((x, .10, z - .03), (x, .10, z + .03), .10, 'rubber', n=14)
            k.box((x - .02, .10, z - .045), (x + .02, .21, z + .045), 'dark', 0)
    k.bar((a + .02, .25, u + .06), (a - .05, 1.10, u + .06), .035, .035, 'ora', .008)
    k.bar((a + .02, .25, v - .06), (a - .05, 1.10, v - .06), .035, .035, 'ora', .008)
    k.box((a - .07, 1.06, u + .03), (a - .03, 1.10, v - .03), 'ora', .008)
    for i, (y, m2) in enumerate(((.28, 'wall'), (.60, 'ora'))):
        k.box((a + .10, y, u + .06), (b - .06 - i * .5, y + .28, v - .06), m2, .02)
        k.box((a + .16, y + .24, u + .12), (b - .12 - i * .5, y + .285, v - .12), 'rubber', 0)
        for _ in range(16):
            x, z, t = r.uniform(a + .25, b - .22 - i * .5), r.uniform(u + .2, v - .2), r.uniform(0, 6)
            for q in range(5):
                k.blade((x, y + .27, z), (math.sin(t + q * 1.3) * .7, .7, math.cos(t + q * 1.3) * .7), .15, .08, 'salad')
    # The first-aid box and the extinguisher of the place hang on a plain wall; the tap has its own light.
    k.flat(n, -66.32, -63.44)
    k.niche(n, -50.78, -49.02, 'cyan')
    k.flat(n, -49.0, X1 + .2)


def west(k):
    w = k.side('-x')
    for a, b in ((Z0 - .2, -42.0), (-35.0, -32.5), (-25.5, Z1 + .2)):
        w.box(a, b, 0, 3.1, DEEP, DEEP + .03, 'dark', 0)
    for i, (a, b, y0, y1) in enumerate(PLAN['windows']):
        w.box(a, b, 0, .14, .04, .2, 'dark', 0)
        n = 5
        for j in range(n):
            p, q = a + (b - a) * j / n + .008, a + (b - a) * (j + 1) / n - .008
            w.box(p, q, .15, .80, .0, .2, 'upper' if j % 2 else 'wall', .035)
            w.box(p + .15, q - .15, .28, .32, -.006, .01, 'black', .004)
        # A shelf to eat at, looking out; a line of light under it, stools.
        u, v = a + .2, b - .2
        w.box(u, v, .91, .97, -.50, .02, 'white2', .018)
        w.box(u + .03, v - .03, .85, .91, -.46, .02, 'dark', .015)
        w.box(u - .005, v + .005, .925, .955, -.515, -.49, 'ora', .006)
        w.box(u + .1, v - .1, .81, .85, -.30, -.26, 'amber', 0)
        for q0, q1, y2, y3 in ((a, a + .015, y0, y1), (b - .015, b, y0, y1), (a, b, y0, y0 + .012), (a, b, y1 - .012, y1)):
            w.box(q0, q1, y2, y3, .0, .46, 'dark', 0)
        for j in range(5):
            t = u + .25 + (v - u - .5) * j / 4
            k.bar(w.p(t, .86, -.40), w.p(t, .40, -.02), .05, .05, 'dark', .01)
        for j in range(6):
            t = u + .62 + (v - u - 1.24) * j / 5
            k.tube(w.p(t, .585, -.44), w.p(t, .645, -.44), .175, 'seat', n=20)
            k.tube(w.p(t, .555, -.44), w.p(t, .585, -.44), .15, 'dark', n=20)
            k.tube(w.p(t, .02, -.44), w.p(t, .56, -.44), .03, 'steel', n=8, caps=False)
            k.tube(w.p(t, 0, -.44), w.p(t, .03, -.44), .17, 'dark', n=20)
        # The frame: deep dark posts with a line of cold light, a heavy lintel.
        for t0, t1, s in ((a - .34, a - .01, 1), (b + .01, b + .34, -1)):
            w.box(t0, t1, 0, 3.02, -.14, .24, 'dark', .04)
            w.box(t0 - .02, t1 + .02, 0, .40, -.17, .24, 'dark', .03)
            w.box(t0 - .024, t1 + .024, .08, .30, -.174, .0, 'hazard', 0)
            t = t1 - .06 if s > 0 else t0 + .06
            if not (i == 0 and s < 0):  # the fridge stands before that one
                w.box(t - .022, t + .022, 1.15, 2.72, -.152, -.10, 'cold', 0)
        w.box(a - .02, b + .02, y1 + .01, 3.04, -.16, .24, 'dark', .03)
        w.box(a, b, .972, .997, -.0, .24, 'ora', .008)
    # Between the windows: what the fridge stands in, a cabinet beside it.
    w.box(-34.64, -34.18, 0, 3.0, .10, .24, 'upper', .02)
    k.bay(w, -34.16, -32.86, 'cabinet', None, top=3.02, shoulder=False, step=.7)
    k.bay(w, Z0 - .2, -42.36, 'tall', None, top=3.02, shoulder=False)
    k.bay(w, -25.14, Z1 + .2, 'tall', None, top=3.02, shoulder=False)
    # The side leans over the windows: ribs, plates between them, a hidden line of light at its foot, screens.
    ribs = [-42.17, -38.5, -34.83, -32.67, -29.0, -25.33]
    ends = [Z0 - .1] + ribs + [Z1 + .1]
    w.box(Z0 - .1, Z1 + .1, 3.02, 3.09, -.34, .24, 'dark', .02)
    w.box(Z0, Z1, 3.09, 3.115, -.26, -.18, 'cold', 0)
    w.box(Z0 - .1, Z1 + .1, 3.05, 3.20, -.36, -.32, 'ora', .01)
    for i in range(len(ends) - 1):
        a, b = ends[i] + (.13 if i else 0), ends[i + 1] - (.13 if i < len(ends) - 2 else 0)
        if i in (2, 5):
            k.slant(w, a, b, (3.10, -.12), (3.42, -.57), .05, 'upper', .02)
            k.slant(w, a, b, (4.50, -2.09), (DECK, -2.52), .05, 'upper', .02)
            k.slant(w, a, b, (3.43, -.585), (4.49, -2.075), .05, 'dark', .02)
            for p, q in ((a + .10, (a + b) / 2 - .05), ((a + b) / 2 + .05, b - .10)):
                pane(k, w, p, q, (3.56, -.77), (4.36, -1.89))
        else:
            m = (3.95, -1.32)
            k.slant(w, a, b, (3.10, -.12), (m[0] - .008, m[1] + .011), .05, 'wall' if i % 2 else 'upper', .025)
            k.slant(w, a, b, (m[0] + .008, m[1] - .011), (DECK, -2.52), .05, 'upper', .025)
            if b - a > 1.5:
                for j in range(5):
                    q = a + .3 + j * .11
                    k.slant(w, q, q + .05, (4.15, -1.60), (4.6, -2.23), .02, 'black', 0)
    for t in ribs:
        k.slant(w, t - .13, t + .13, (3.05, -.30), (DECK - .06, -2.75), .20, 'dark', .03)
        k.slant(w, t - .035, t + .035, (3.30, -.655), (4.45, -2.27), .03, 'ora', .006)


def pane(k, w, a, b, low, high):
    """A screen that leans with the wall: a dark case, lines of text and a graph on its glass."""
    (y0, d0), (y1, d1) = low, high
    L = math.hypot(y1 - y0, d1 - d0)
    ny, nd = (d1 - d0) / L, -(y1 - y0) / L  # down and into the room
    at = lambda f, out: (y0 + (y1 - y0) * f + ny * out, d0 + (d1 - d0) * f + nd * out)  # noqa: E731
    k.slant(w, a, b, at(0, .07), at(1, .07), .08, 'dark', .02)
    k.slant(w, a + .05, b - .05, at(.05, .078), at(.95, .078), .008, 'black', 0)
    r, W = random.Random(round(a * 100)), b - a - .16

    def line(p, q, f, g, m):
        k.slant(w, a + .08 + W * p, a + .08 + W * q, at(.08 + .84 * f, .083), at(.08 + .84 * g, .083), .004, m, 0)

    line(0, 1, .90, .98, 'cyan')
    for i in range(6):
        line(0, r.uniform(.18, .42), .74 - i * .13, .79 - i * .13, 'white' if i == 1 else 'cyan')
    for i in range(7):
        line(.52 + i * .069, .56 + i * .069, .08, .08 + r.uniform(.12, .66), 'amber' if i == 4 else 'cyan')


def south(k):
    s = k.side('+z')
    s.box(X0 - .2, BAY, 0, DECK, DEEP, DEEP + .03, 'dark', 0)
    # Tea and a hot plate for those who bring their own.
    a, b = -72.5, -67.3
    for name in ('mess_side_1', 'mess_side_2', 'mess_side_3'):
        x0, _, z0, x1, y1, _ = BODY[name]
        n = max(1, round((x1 - x0) / .6))
        k.box((x0 + .03, 0, z0 + .08), (x1 - .03, .10, Z1), 'dark', 0)
        for i in range(n):
            p, q = x0 + (x1 - x0) * i / n + .006, x0 + (x1 - x0) * (i + 1) / n - .006
            k.box((p, .11, z0 + .02), (q, .85, Z1), 'wall', .02)
            k.box((p + .08, .75, z0 + .004), (q - .08, .775, z0 + .03), 'dark', .004)
        k.box((x0, .86, z0 - .01), (x1, y1, Z1), 'steel', .012)
    s.box(a, b, .93, 1.56, .0, .1, 'pale', .01)
    n = 7
    for i in range(n):
        p, q = a + (b - a) * i / n + .006, a + (b - a) * (i + 1) / n - .006
        s.box(p, q, 1.64, 2.24, -.36, .1, 'ora' if i == 4 else 'wall', .02)
        s.box(p + .06, q - .06, 1.66, 1.685, -.372, -.355, 'dark', .004)
    s.box(a - .03, b + .03, 1.58, 1.635, -.37, .1, 'dark', .008)
    s.box(a + .1, b - .1, 1.555, 1.585, -.32, -.27, 'warm', 0)
    s.box(a - .03, b + .03, 2.25, 2.40, -.42, .1, 'dark', .02)
    k.area(((a + b) / 2, 1.55, Z1 - .11), (0, -1, -.15), b - a - .3, .08, WARM, 1.6, 160)
    for x in (-71.2, -69.2):
        k.cone((x, 2.2, Z1 - .5), (x, 0, Z1 - .9), WARM, 5, 140, reach=4)
    r = k.r
    for x in (-72.3, -72.05, -70.35, -70.12, -68.2):
        h = r.uniform(.14, .26)
        k.tube((x, .92, Z1 - .2), (x, .92 + h, Z1 - .2), r.uniform(.045, .07), r.choice(['ora', 'white2', 'steel', 'brass']), n=12)
    k.box((-69.95, .92, Z1 - .42), (-69.5, .94, Z1 - .12), 'dark', .005)  # a tray to dry cups on
    for i in range(3):
        k.tube((-69.85 + i * .12, .94, Z1 - .28), (-69.85 + i * .12, 1.03, Z1 - .28), .036, 'white2', n=10)
    for t0, t1 in ((X0 - .2, a - .04), (b + .04, PLAN['booths'][0] - .1)):
        k.bay(s, t0, t1, 'tall' if t0 < -72 else 'panel', None, top=2.42, shoulder=False)
    # The gable over it: a big screen between louvres.
    s.box(X0, BAY + .2, 2.42, 2.56, -.30, .2, 'dark', .02)
    s.box(-71.3, -67.1, 2.80, 4.35, -.10, .2, 'dark', .05)
    s.box(-71.2, -67.2, 2.90, 4.25, -.112, -.09, 'black', 0)
    k.screen(s, -71.1, -69.3, 2.96, 4.19, -.118)
    k.screen(s, -69.1, -67.3, 2.96, 4.19, -.118)
    for t0, t1 in ((X0 + .3, -71.5), (-66.9, BAY - .1)):
        for i in range(14):
            y = 2.72 + i * .12
            k.slant(s, t0, t1, (y - .04, -.06), (y + .04, .04), .012, 'upper', 0)
    booths(k, s)
    # The door, the switch beside it, the rest up to the corner.
    a, b = PLAN['door']
    k.flat(s, PLAN['booths'][-1] + .1, a - .30)
    k.doorway(s, a, b, 'ПРОХОДНАЯ', 'signw', 'cold', deep=0)
    k.flat(s, b + .30, -53.30)
    k.rib(s, -53.17)
    k.bay(s, -53.04, -51.0, 'pipes', 'cold', step=1.6)
    k.rib(s, -50.87)
    k.bay(s, -50.74, X1 + .2, 'cabinet', None, step=1.0)


def booths(k, s):
    """Three booths in the wall: brown seats face to face, a white table, a low warm lamp."""
    xs = PLAN['booths']
    y1, f = 2.32, Z1 - 1.75
    s.box(xs[0] - .2, xs[-1] + .2, 0, LOW, .18, .22, 'dark', 0)
    for x in xs:
        k.box((x - .08, 0, f + .02), (x + .08, 1.36, Z1 + .1), 'dark', .03)
        k.box((x - .07, 0, f), (x + .07, y1, f + .16), 'dark', .025)
        k.box((x - .09, 1.36, f), (x + .09, 1.42, Z1 + .1), 'ora', .015)
        k.box((x - .02, .5, f - .008), (x + .02, 1.25, f + .01), 'cold', 0)
    for i in range(3):
        a, b = xs[i] + .08, xs[i + 1] - .08
        c = (a + b) / 2
        for e, q in ((a, 1), (b, -1)):
            k.box((e, 0, f + .15), (e + q * .48, .30, Z1), 'dark', .02)
            for j in range(2):
                u, v = f + .10 + j * .82, f + .90 + j * .82
                k.box((e + q * .10, .30, u), (e + q * .58, .46, v), 'seat', .045)
                k.box((e, .47, u), (e + q * .14, 1.28, v), 'seat', .04)
        k.box((c - .38, .70, f + .25), (c + .38, .74, Z1), 'white2', .014)
        k.box((c - .34, .66, f + .29), (c + .34, .70, Z1), 'dark', .008)
        k.box((c - .10, 0, f + .85), (c + .10, .67, f + 1.15), 'dark', .02)
        # The back: soft to the shoulder, over it a screen or a lit picture.
        s.box(a, b, 0, .46, .05, .2, 'upper', 0)
        for j in range(3):
            p, q = a + (b - a) * j / 3 + .01, a + (b - a) * (j + 1) / 3 - .01
            s.box(p, q, .78, 1.28, -.06, .1, 'seat', .04)
        s.box(a, b, 1.30, y1, .03, .2, 'board', .01)
        s.box(c - .82, c + .82, 1.42, 2.10, -.03, .1, 'dark', .025)
        if i == 1:
            s.box(c - .74, c + .74, 1.48, 2.04, -.036, -.02, 'back', 0)
            r = random.Random(12)
            for d, m, lo, hi, w in ((-.040, 'teal', .14, .40, .085), (-.044, 'black', .05, .23, .11)):  # the city beyond the yard
                t = c - .74
                while t < c + .74 - .03:
                    v, h = min(r.uniform(.5, 1.3) * w, c + .74 - t), r.uniform(lo, hi) * (1 if r.random() < .8 else 1.25)
                    s.box(t, t + v, 1.48, 1.48 + h, d, d + .003, m, 0)
                    if m == 'black' and v > .08:
                        for _ in range(3):
                            p, y = t + r.uniform(.015, v - .03), 1.49 + r.uniform(.0, max(.01, h - .03))
                            s.box(p, p + .012, y, y + .016, d - .003, d, 'amber', 0)
                    t += v
        else:
            k.screen(s, c - .74, c + .74, 1.48, 2.04, -.036)
        k.box((a, y1, f), (b, y1 + .1, Z1 + .1), 'dark', .01)
        k.box((c - .50, y1 - .03, Z1 - 1.02), (c + .50, y1 + .01, Z1 - .82), 'dark', .012)
        k.box((c - .44, y1 - .04, Z1 - .97), (c + .44, y1 - .025, Z1 - .87), 'warm', 0)
        k.spot((c, y1 - .06, Z1 - .92), (c, 0, Z1 - .92), WARM, 9, angle=126, soft=.8, reach=4.5, air=.7)
        k.probe((c - .9, .9, Z1 - .9))
        k.probe((c + .9, .9, Z1 - .9))
    k.box((xs[0] - .12, y1 - .04, f - .14), (xs[-1] + .12, LOW + .02, f + .04), 'dark', .035)
    k.box((xs[0] - .13, y1 - .06, f - .155), (xs[-1] + .13, y1 + .02, f - .12), 'ora', .012)
    for i in range(3):
        c = (xs[i] + xs[i + 1]) / 2
        k.box((c - .24, y1 + .08, f - .155), (c + .24, y1 + .38, f - .12), 'dark', .012)
        k.word(str(7 + i), (c, y1 + .235, f - .160), (0, 0, -1), .24, .4, '#ffa94f', 1.4)
        for q in (-1, 1):
            k.box((c + q * .30 - .02, y1 + .12, f - .150), (c + q * .30 + .02, y1 + .34, f - .13), 'signo', 0)


def east(k):
    e = k.side('+x')
    k.bay(e, Z0 - .2, -42.2, 'cabinet', None, step=1.0)
    k.rib(e, -42.07)
    k.bay(e, -41.94, -40.42, 'pipes', 'cold', step=1.5)
    # The dirty trays go in here: a mouth with rubber strips, a rack beside it.
    _, _, z0, _, _, z1 = BODY['mess_return']
    x0 = BODY['mess_return'][0]
    c = z0 + 1.05
    e.box(z0 - .1, z1 + .1, 0, 2.6, .16, .24, 'dark', 0)
    k.box((x0, 0, z0), (X1 + .1, .86, z1), 'upper', .03)
    k.box((x0 - .012, .12, z0 + .08), (x0 + .01, .74, z1 - .08), 'wall', .01)
    k.box((x0 - .02, .86, z0 - .02), (X1 + .1, .92, z1 + .02), 'steel', .012)
    for i in range(9):
        k.tube((x0 + .10, .935, z0 + .15 + i * .20), (X1, .935, z0 + .15 + i * .20), .03, 'steel', n=8)
    k.box((x0 + .28, .92, z0), (X1 + .1, 2.34, z0 + .10), 'dark', .02)
    k.box((x0 + .28, .92, z1 - .10), (X1 + .1, 2.34, z1), 'dark', .02)
    k.box((x0 + .28, 1.62, z0 + .1), (X1 + .1, 2.34, z1 - .1), 'dark', .03)
    for i in range(12):
        z = z0 + .14 + i * (z1 - z0 - .28) / 12
        k.box((x0 + .30, 1.02, z), (x0 + .315, 1.63, z + .125), 'rubber', 0)
    for i, m in enumerate(('seat', 'white2', 'seat')):
        k.box((x0 + .02, .966 + i * .02, z0 + .28 + i * .02), (x0 + .36, .980 + i * .02, z0 + .72 + i * .02), m, .004)
    k.tube((x0 + .16, .98, c + .35), (x0 + .16, 1.07, c + .35), .038, 'white2', n=10)
    s2 = Side(k, (X0, 0, Z0, x0 + .28, 4, Z1), '+x')
    k.lit(s2, (z0 + z1) / 2, 2.02, -.02, 1.5, .24, 'ПОСУДА', 'signo')
    k.box((x0 + .24, 1.70, z0 + .3), (x0 + .29, 1.74, z1 - .3), 'amber', 0)
    k.head(e, z0 - .12, z1 + .12, 2.36, .60, 'warm')
    k.rib(e, -37.95)
    alcove(k, e, -36.9, -32.5)
    k.rib(e, -31.58)
    k.bay(e, -31.45, -29.05, 'panel', 'cold', step=1.2)
    k.niche(e, PLAN['vend'] - .93, PLAN['vend'] + .93, 'amber')
    k.bay(e, -26.95, -25.05, 'vent', 'cold', step=1.9)
    k.rib(e, -24.92)
    k.bay(e, -24.79, Z1 + .2, 'panel', None, step=1.2)


def alcove(k, e, a, b):
    """The name of the place on a blue wall, long leaves on both sides, a bench along it."""
    c = (a + b) / 2
    e.box(a - .3, b + .3, .40, 2.50, .52, .56, 'teal', 0)
    e.box(a, b, .46, 2.36, .50, .53, 'teal', 0)
    for y in (.52, 2.28):  # light from behind the frame's lips
        e.box(a + .1, b - .1, y - .02, y + .03, .16, .24, 'dim', 0)
    for t0, t1 in ((a - .34, a), (b, b + .34)):
        e.box(t0, t1, 0, 2.62, -.10, .58, 'dark', .05)
        e.box(t0 + .11, t1 - .11, .5, 2.2, -.112, -.08, 'ora', .006)
    e.box(a - .1, b + .1, 2.34, 2.82, -.22, .58, 'dark', .04)
    e.box(a + .25, b - .25, 2.335, 2.36, -.24, -.19, 'ora', .006)
    for t, u in ((a + .28, 1), (b - .28, -1)):
        for y, v in ((.52, 1), (2.32, -1)):
            k.obox(e.p(t + u * .06, y + v * .06, .06), (.32, .13, .52), 'dark', rx=math.pi / 4 * u * v, cut=.02)
    x0, _, z0, x1, y1, z1 = BODY['mess_sill']
    k.box((x0 + .08, 0, z0 + .1), (x1 + .1, .12, z1 - .1), 'dark', 0)
    k.box((x0 + .04, .085, z0 + .06), (x0 + .1, .115, z1 - .06), 'dim', 0)
    k.box((x0 + .03, .12, z0), (x1 + .55, .38, z1), 'upper', .03)
    n = 4
    for i in range(n):
        p, q = z0 + (z1 - z0) * i / n + .012, z0 + (z1 - z0) * (i + 1) / n - .012
        k.box((x0, .38, p), (x1 + .06, y1, q), 'seat', .035)
    k.box((x1 + .06, .36, z0), (x1 + .52, .44, z1), 'rubber', 0)
    r = random.Random(6)
    for m, n in ((a + .62, 15), (b - .62, 15), (a + 1.05, 8), (b - 1.05, 8)):
        for i in range(n):
            t, tilt, L = i * 2.4 + r.uniform(-.3, .3), .12 + .5 * (i / n) + r.uniform(0, .12), r.uniform(.62, 1.05) * (1 if n > 10 else .6)
            p = [X1 + .30 + math.cos(t) * .03, .44, m + math.sin(t) * .03]
            for part, bend, w in ((.4, .7, .05), (.35, 1.3, .045), (.25, 2.0, .024)):
                h = min(1.7, tilt * bend * 1.4)
                d = (math.sin(h) * math.cos(t) * .55, math.cos(h), math.sin(h) * math.sin(t))
                k.blade(p, d, L * part * 1.05, w, 'leaf' if i % 3 else 'salad')
                p = [p[j] + d[j] * L * part for j in range(3)]
    k.word('ПЕРЕВАЛ', e.p(c, 1.50, .492), (-1, 0, 0), .60, 3.0, '#eef6ff', 1.4)
    k.area(e.p(c, 2.24, .30), (-.1, -1, 0), .2, 4.0, 0x7fb4ff, 6, 170)
    k.area(e.p(c, .56, .30), (-.1, 1, 0), .2, 4.0, 0x7fb4ff, 3.5, 170)
    k.cone(e.p(c, 2.1, -.1), e.p(c, .6, -1.6), 0x9cc4ff, 5, 150)


def stands(k):
    """Two high tables for those who eat on the run."""
    for name in ('mess_high_1', 'mess_high_2'):
        x0, _, z0, x1, y1, z1 = BODY[name]
        x, z, rr = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2
        k.tube((x, 0, z), (x, .04, z), .30, 'dark', n=24)
        k.tube((x, .04, z), (x, y1 - .05, z), .055, 'steel', n=12, caps=False)
        k.tube((x, y1 - .20, z), (x, y1 - .05, z), .055, 'dark', n=14, r2=.20)
        k.tube((x, y1 - .05, z), (x, y1, z), rr, 'white2', n=28)
        k.tube((x, y1 - .062, z), (x, y1 - .012, z), rr + .006, 'ora', n=28, caps=False)
        k.box((x - .05, y1, z - .05), (x + .05, y1 + .13, z + .05), 'dark', .012)
        k.tube((x + .16, y1, z - .12), (x + .16, y1 + .10, z - .12), .038, 'seat', n=10)


def rails(k):
    """Low rails between the way to the counter and the tables: a dark sheet with slots, an orange hand rail."""
    for name in ('mess_rail_1', 'mess_rail_2'):
        x0, _, z0, x1, y1, z1 = BODY[name]
        x, n = (x0 + x1) / 2, 4
        k.box((x0, 0, z0), (x1, .07, z1), 'dark', .015)
        k.box((x - .035, y1 - .06, z0), (x + .035, y1, z1), 'ora', .02)
        for i in range(n + 1):
            z = z0 + .05 + (z1 - z0 - .1) * i / n
            k.box((x - .03, .05, z - .045), (x + .03, y1 - .05, z + .045), 'dark', .012)
            if i < n:
                a, b = z + .07, z0 + .05 + (z1 - z0 - .1) * (i + 1) / n - .07
                k.box((x - .012, .16, a), (x + .012, .76, b), 'upper', .008)
                for j in range(4):
                    k.box((x - .015, .30 + j * .09, a + .12), (x + .015, .335 + j * .09, b - .12), 'black', 0)
        k.box((x - .022, .085, z0 + .06), (x + .022, .125, z1 - .06), 'dim', 0)


def flags(k):
    """Two cloths with the sign of the pass hang in the high bay."""
    x = (X0 + 2.5 + BAY - 1.78) / 2
    for z in (-36.66, -27.16):
        k.tube((x - .72, 4.36, z), (x + .72, 4.36, z), .022, 'steel', n=8)
        for q in (-.6, .6):
            k.tube((x + q, 4.36, z), (x + q, DECK, z), .008, 'dark', n=5, caps=False)
        P = [[(x - .62 + 1.24 * i / 8, 4.36 - 1.62 * j / 6 - (.20 * (1 - abs(i - 4) / 4) if j == 6 else 0), z + .035 * math.sin(i * 1.3 + j * .7) * j / 6) for i in range(9)] for j in range(7)]
        # Two cloths a finger apart: one that lies in the other throws its shadow on it in spots.
        for s in (-1, 1):
            k.sheet([[(a, b, c + s * .008) for a, b, c in row][::-s] for row in P], 'teal')
        for s in (-1, 1):
            f = z + s * .053
            for i, (y, L, m) in enumerate(((3.78, .62, 'ora'), (3.60, .62, 'white2'))):
                for q in (-1, 1):
                    k.obox((x + q * L * .352, y - L * .20, f), (L, .10, .004), m, rz=-q * .62, cut=0)


# ---- the floor

def floor(k):
    k.box((X0 - .3, -.3, Z0 - .3), (X1 + .3, -.055, Z1 + .3), 'dark', 0, dens=2)
    nx, nz = 8, 7
    for i in range(nx):
        for j in range(nz):
            a, b = X0 + (X1 - X0) * i / nx - (.26 if i == 0 else 0), X0 + (X1 - X0) * (i + 1) / nx + (.26 if i == nx - 1 else -.010)
            u, v = Z0 + (Z1 - Z0) * j / nz - (.26 if j == 0 else 0), Z0 + (Z1 - Z0) * (j + 1) / nz + (.26 if j == nz - 1 else -.010)
            k.box((a, -.05, u), (b, 0, v), 'plate', 0)
    # The way from the door to the counter: two pale lines with studs, arrows between them; a painted band before the food.
    for x in (-54.22, -52.62):
        k.box((x - .035, -.01, -39.35), (x + .035, .0025, -24.6), 'line', 0, faces=4)
        for i in range(6):
            z = -26.0 - i * 2.4
            k.box((x - .06, -.01, z - .10), (x + .06, .012, z + .10), 'steel', .004)
            k.box((x - .025, .010, z - .055), (x + .025, .018, z + .055), 'cyan', 0)
    for z in (-27.2, -33.2, -38.2):
        for q in (-1, 1):
            k.obox((-53.42 + q * .175, 0, z), (.60, .006, .13), 'ora', ry=-q * .78, cut=0)
    n = 5
    for i in range(n):
        a, b = -65.9 + 13.8 * i / n + .02, -65.9 + 13.8 * (i + 1) / n - .02
        k.box((a, -.01, -40.40), (b, .014, -39.50), 'rubber', .008)
        for j in range(5):
            z = -40.28 + j * .165
            k.box((a + .06, .010, z), (b - .06, .019, z + .05), 'dark', 0, faces=4)
        k.box((a, -.01, -39.485), (b, .012, -39.43), 'ora', .004)
    # A grate under the tap.
    k.box((-50.5, -.02, -43.5), (-49.3, .006, -42.9), 'grate', 0)


def backs(k):
    """The dark behind the linings of all four walls, with the holes of the door, the windows, the kitchen and the alcove."""
    s, e, n, w = (k.side(q) for q in ('+z', '+x', '-z', '-x'))
    a, b = PLAN['door']
    for t0, t1, y0, y1 in ((X0 - .35, BAY, -.05, DECK + .1), (BAY, a - .02, -.05, TOP + .1), (b + .02, X1 + .35, -.05, TOP + .1), (a - .1, b + .1, 2.62, TOP + .1)):
        k.back(s, t0, t1, y0, y1)
    for t0, t1, y0 in ((Z0 - .35, -37.22, -.05), (-32.18, Z1 + .35, -.05), (-37.3, -32.1, 2.62)):
        k.back(e, t0, t1, y0, TOP + .1)
    k.back(n, X0 - .35, PLAN['kitchen'][0] - .15, -.05, DECK + .1)
    k.back(n, PLAN['kitchen'][2] + .15, X1 + .35, -.05, TOP + .1)
    t = Z0 - .35
    for p, q, y0, y1 in PLAN['windows'] + [[Z1 + .35, 0, 0, 0]]:
        k.back(w, t, p - .06, -.05, 3.7)
        if q:
            k.back(w, p - .06, q + .06, -.05, y0 - .06)
            k.back(w, p - .06, q + .06, y1 + .06, 3.7)
        t = q + .06


# ---- over the heads

def above(k):
    s, e, n, w = (k.side(q) for q in ('+z', '+x', '-z', '-x'))
    k.ring(s, BAY + .25, X1 - RING, d1=-SIDE)
    k.ring(e, Z0 - .2, Z1 + .2)
    for v, a, b in ((s, BAY, X1), (e, Z0, Z1), (n, BAY, X1)):
        v.box(a - .3, b + .3, LOW, TOP + .1, .24, .28, 'dark', 0, dens=.5)
        m = round((b - a) / 1.7)
        for i in range(m):
            p, q = a + (b - a) * i / m + .02, a + (b - a) * (i + 1) / m - .02
            v.box(p, q, 3.32, TOP, .06, .22, 'upper' if i % 3 else 'wall', .04)
    # The main beam between the low hall and the high bay, its orange foot; the bay's east side leans up from it.
    k.box((BAY - .24, 3.14, Z0 - .1), (BAY + .24, 3.62, Z1 + .1), 'dark', .03)
    k.box((BAY - .28, 3.08, Z0 + 3.7), (BAY + .28, 3.15, Z1 + .1), 'ora', .015)
    side = Side(k, (X0, 0, Z0, BAY - .20, DECK, Z1), '+x')
    ribs = [-42.17, -38.5, -34.83, -32.67, -29.0, -25.33]
    ends = [Z0 - .1] + ribs + [Z1 + .1]
    for i in range(len(ends) - 1):
        a, b = ends[i] + (.13 if i else 0), ends[i + 1] - (.13 if i < len(ends) - 2 else 0)
        k.slant(side, a, b, (3.55, -.10), (DECK, -1.60), .05, 'wall' if i % 2 else 'upper', .025)
        if b - a > 2:
            k.slant(side, a + .5, b - .5, (3.98, -.63), (4.12, -.80), .03, 'cold', 0)
            k.slant(side, a + .44, b - .44, (3.90, -.535), (3.97, -.62), .05, 'dark', .01)
            k.slant(side, a + .44, b - .44, (4.13, -.815), (4.20, -.90), .05, 'dark', .01)
    x0, x1 = X0 + 2.5, BAY - 1.78
    for t in ribs:
        k.slant(side, t - .13, t + .13, (3.50, -.24), (DECK - .06, -1.82), .20, 'dark', .03)
        k.box((x0 - .2, DECK - .30, t - .13), (x1 + .2, DECK + .02, t + .13), 'dark', .03)
    k.box((x0 - .3, DECK, Z0 - .3), (x1 + .3, DECK + .1, Z1 + .3), 'upper', 0)
    for i in range(1, len(ends) - 2):
        a, b = ends[i] + .45, ends[i + 1] - .45
        if b - a > 2:
            c = (x0 + x1) / 2
            for m in (c - 1.15, c + 1.15):
                k.box((m - .30, DECK - .035, a), (m + .30, DECK - .015, b), 'dim', 0)
                for q in (-.38, .30):
                    k.box((m + q, DECK - .22, a - .08), (m + q + .08, DECK, b + .08), 'dark', .01)
                for z in (a - .08, b):
                    k.box((m - .30, DECK - .22, z), (m + .30, DECK, z + .08), 'dark', .01)
                for q in range(1, 6):
                    z = a + (b - a) * q / 6
                    k.box((m - .30, DECK - .15, z - .02), (m + .30, DECK - .06, z + .02), 'dark', 0)
                k.area((m, DECK - .07, (a + b) / 2), (0, -1, 0), .5, b - a, 0xa8cfff, 8.5, 150)
            k.beam((c - 1.6, 1.0, a - .2, c + 1.6, DECK - .1, b + .2), 0xa8cfff, .018, soft=.4, foot=1.4)
            k.cone((c, DECK - .25, (a + b) / 2), (c, 0, (a + b) / 2), 0xa8cfff, 14, 150, reach=9)
    k.run((-70.55, 4.28, Z0 - .2), (-70.55, 4.28, Z1 + .2), .15, 'steel', 1.9, 'ora', n=16)
    k.run((-67.75, 4.34, Z0 - .2), (-67.75, 4.34, Z1 + .2), .08, 'ora', 1.9, 'dark', n=12)
    k.run((-67.5, 4.36, Z0 - .2), (-67.5, 4.36, Z1 + .2), .05, 'pale', 1.9, 'dark', n=10)
    # The low hall: beams, panes of cold light between them, a deck.
    k.box((BAY, TOP, Z0 - .3), (X1 + .3, TOP + .1, Z1 + .3), 'dark', 0, dens=5)
    beams = [-62.0, -59.0, -56.0, -53.0]
    for x in beams:
        k.box((x - .05, 3.52, Z0 - .1), (x + .05, 3.84, Z1 - SIDE + .3), 'dark', 0, dens=10)
        for y in (3.46, 3.83):
            k.box((x - .15, y, Z0 - .1), (x + .15, y + .06, Z1 - SIDE + .3), 'dark', .012, dens=12)
        for i in range(12):
            z = Z0 + 3.8 + i * 1.35
            if z < Z1 - SIDE:
                k.box((x - .14, 3.52, z - .02), (x + .14, 3.83, z + .02), 'dark', 0, dens=10)
        k.box((x - .03, 3.447, -33.4), (x + .03, 3.462, -33.28), 'red', 0)
    for z in (-38.9, -36.9, -33.4, -30.2, -26.7, -25.2):
        k.box((BAY, 3.90, z - .07), (X1 + .2, 4.06, z + .07), 'dark', .015, dens=9)
    for x, z in ((-63.6, -31.8), (-60.5, -38.0 + .1), (-60.5, -28.4), (-57.5, -35.1), (-54.5, -38.0 + .1), (-54.5, -31.8), (-57.5, -28.4)):
        k.box((x - .32, TOP - .05, z - 1.1), (x + .32, TOP - .035, z + 1.1), 'dim', 0)
        for q in (-.38, .32):
            k.box((x + q, TOP - .20, z - 1.16), (x + q + .06, TOP, z + 1.16), 'dark', .008)
        for q in (-1.16, 1.10):
            k.box((x - .32, TOP - .20, z + q), (x + .32, TOP, z + q + .06), 'dark', .008)
        for i in range(1, 5):
            k.box((x - .32, TOP - .15, z - 1.1 + i * .44 - .015), (x + .32, TOP - .07, z - 1.1 + i * .44 + .015), 'dark', 0)
        k.area((x, TOP - .06, z), (0, -1, 0), .5, 2.1, 0xa8cfff, 7.5, 150)
        k.beam((x - .6, 1.2, z - 1.2, x + .6, TOP - .1, z + 1.2), 0xa8cfff, .018, soft=.4, foot=1.2)
    # Pipes across, under the beams and through the main one, into the leaning side over the windows.
    for z, r, m, ring in ((-39.25, .10, 'steel', 'dark'), (-38.95, .05, 'ora', 'dark'), (-33.55, .12, 'pale', 'dark'), (-30.05, .06, 'steel', 'dark'), (-26.75, .15, 'upper', 'ora'), (-26.35, .05, 'pale', 'dark')):
        k.run((X0 + .2, 3.44 - r, z), (X1 - .9, 3.44 - r, z), r, m, 2.4 if r < .1 else 1.9, ring, n=18 if r > .1 else 10)
        for x in (BAY - .25, BAY + .25):
            k.tube((x - .03, 3.44 - r, z), (x + .03, 3.44 - r, z), r * 1.35, 'dark', n=16)
    k.tray('z', -63.55, Z0 + 3.9, Z1 - SIDE + .2, 3.30, .17, 5)
    # The air duct along the east side.
    k.box((-52.05, 3.02, FRONT), (-51.25, 3.40, Z1 - SIDE + .3), 'wall', .03, dens=12)
    for i in range(7):
        z = FRONT + .9 + i * 2.2
        k.box((-52.08, 3.0, z - .04), (-51.22, 3.42, z + .04), 'dark', 0)
        if z < Z1 - SIDE - 1.4:
            k.box((-51.9, 3.008, z + .5), (-51.4, 3.022, z + 1.5), 'black', 0)
    # Over the kitchen the hoods' ducts climb into the deck.
    for x, r, m in ((-61.6, .22, 'steel'), (-59.85, .30, 'steel'), (-57.0, .20, 'upper'), (-53.6, .16, 'ora')):
        k.tube((x, 3.3, -42.6), (x, TOP + .1, -42.6), r, m, n=20, caps=False)
        k.tube((x, 3.41, -42.6), (x, 3.50, -42.6), r + .05, 'dark', n=20)
    r = random.Random(29)
    for i in range(22):
        x, z = r.uniform(BAY + .6, X1 - 2.0), r.uniform(Z0 + 4.2, Z1 - 2.4)
        k.box((x - .02, 3.96, z - .02), (x + .02, 3.99, z + .02), r.choice(['red', 'cyan', 'red', 'amber']), 0)


FAN = (-69.3, 3.80)


def fan(k):
    """A slow fan high in the north gable, daylight lamps behind it."""
    n = k.side('-z')
    x, y = FAN
    z = Z0 - .04
    for a, b in ((X0 + .2, x - .86), (x + .86, BAY - .1)):
        for i in range(3):
            n.box(a, b, 2.74 + i * .70, 3.40 + i * .70, -.02, .12, 'upper' if i % 2 else 'wall', .04)
    n.box(x - .84, x + .84, 2.74, 2.96, -.02, .12, 'upper', .03)
    n.box(x - .84, x + .84, 4.64, DECK, -.02, .12, 'upper', .03)
    k.tube((x, y, z - .16), (x, y, z - .14), .72, 'back', n=32)
    for q in range(16):
        a = math.tau * q / 16
        k.obox((x + math.sin(a) * .78, y + math.cos(a) * .78, z + .02), (.32, .12, .34), 'dark', rz=-a, cut=.02)
    for a in (0, math.pi / 2):
        k.obox((x, y, z + .02), (1.46, .035, .03), 'dark', rz=a + math.pi / 4, cut=0)
    k.tube((x, y, z - .05), (x, y, z + .10), .13, 'dark', n=16)
    k.area((x, y, z + .3), (0, -.3, 1), 1.2, 1.2, 0x9cc8ff, 30, 150)
    k.beam((x - .7, 1.6, Z0 + .3, x + .7, y + .6, Z0 + 4.4), 0xa8cfff, .024, slant=(0, .9), soft=.45, foot=1.0, blades=5, speed=.6)


def blades(k):
    """What turns in the fan: a room of its own."""
    me = len(k.rooms)
    x, y = FAN
    z = Z0 - .09
    k.room('fan', 14, sun=0, eyes=k.rooms[0]['eyes'])
    for q in range(5):
        a = math.tau * q / 5
        k.obox((x + math.sin(a) * .39, y + math.cos(a) * .39, z), (.24, .60, .012), 'dark', rz=-a, ry=.35, cut=0)
    k.tube((x, y, z - .04), (x, y, z + .05), .12, 'upper', n=16)
    k.rooms[me]['moving'] = True
    k.moving.append({'room': me, 'kind': 'spin', 'at': [x, y, z], 'axis': [0, 0, 1], 'speed': .6})


def lamps(k):
    """Where one comes in, drinks, pays and leaves the tray: a patch of light each."""
    n, s, e = (k.side(q) for q in ('-z', '+z', '+x'))
    a, b = PLAN['door']
    k.down(s, (a + b) / 2, -1.15, COLD, 24, 'cold')
    k.down(s, -51.6, -1.2, COLD, 10, 'cold')
    k.down(e, -39.3, -1.05, WARM, 16, 'warm')
    k.down(e, -34.7, -1.05, COLD, 9, 'cold')
    k.down(e, PLAN['vend'], -1.05, WARM, 18, 'warm')
    k.spot((-49.9, 2.55, Z0 + .75), (-49.9, .8, Z0 + .35), COLD, 9, angle=84, soft=.8, reach=4.5, air=.7)
    k.box((-50.2, 2.56, Z0 + .66), (-49.6, 2.60, Z0 + .84), 'cold', 0)
    k.spot((-65.0, 2.42, Z0 + .9), (-65.0, .6, Z0 + .5), WARM, 8, angle=100, soft=.8, reach=4.5, air=.5)


def main():
    k = Hard('canteen', 31, ROOM, {'wall': (.235, .25, .27)})
    near = [(-55.4, 1.65, Z1 + 1.8), (-55.4, 1.65, Z1 + .4), (-54.9, 1.65, Z1 + .4), (-60, 1.65, -42.6), (-55, 1.65, -42.6), (-64, 1.65, -42.6), (-51, 1.65, -42.4)]
    walk = grid(ROOM, 1.9, (1.65,), .5) + grid(ROOM, 3.4, (1.12,), .6) + near
    k.room('canteen', 40, sun=0, eyes=walk)
    floor(k)
    tables(k)
    island(k)
    counter(k)
    canopy(k)
    kitchen(k)
    north(k)
    west(k)
    south(k)
    east(k)
    stands(k)
    rails(k)
    lamps(k)
    flat = [[b[0], b[2], b[3], b[5]] for b in BODY.values()] + PLAN['beds'] + [PLAN['counter']]
    k.specks(ROOM, flat + [[x - .85, z - .45, x + .85, z + .45] for x, z in PLAN['tables']], step=1.9)
    for x, z in PLAN['tables']:
        for q in (-.4, .4):
            k.probe((x + q, .92, z))
            for u in (-.79, .79):
                k.probe((x + q, .95, z + u))
    for x0, z0, x1, z1 in PLAN['beds']:
        for f in (.2, .5, .8):
            k.probe((x0 + (x1 - x0) * f, 1.05, (z0 + z1) / 2))
    for p in ((-60, 1.35, -42.4), (-60, 1.35, -42.0), (-49.9, 1.2, -43.4), (-73.0, 1.2, -34.5), (-70.9, 1.1, -23.3), (-68.9, 1.2, -23.3), (-48.9, 1.35, -28.5), (-48.9, 1.35, -27.5), (-54.2, 1.2, -40.75), (-64.5, 1.3, -43.6)):
        k.probe(p)
    k.room('over', 17, sun=0, eyes=walk)
    backs(k)
    above(k)
    flags(k)
    fan(k)
    blades(k)
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(2048, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
