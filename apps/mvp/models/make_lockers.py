"""The locker room of the distribution centre «Перевал», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_lockers.py -- [cull|grey|draft|final]

Where a shift dresses: a row of numbered lockers under a cold lamp, work suits
hang in lit cabinets, coats and helmets over a long bench, steam over the
showers, boots on a warm dryer; orange trusses over a dark blue floor. The look
follows the suit lockers of the Greycat MTC and of the Crusader M2 and the
locker hall of the Archon station of Star Citizen (links in
docs/plans/showcase/README.md). The plan is lockers.json; the lockers with
their doors, the sink, the shower, the switch and the people are drawn by
src/region/. Writes lockers_parts.bin, lockers_parts.json, lockers_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import grid  # noqa: E402
from gear import boots, coat, duffel, helmet, hose, satchel, suit  # noqa: E402
from hard import LIP, LOW, RING, Hard  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'lockers.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, Y0, Z0, X1, TOP, Z1 = ROOM = PLAN['room']
BODY = PLAN['bodies']
WARM, COLD, ICE, AMBER = 0xffc486, 0xc4dcff, 0x9cc8ff, 0xff8a2c
TRUSS = [-18.9, -15.5, -12.1]


# ---- the west wall: the row

def hood(k, w, a, b, doors, first):
    """The frame round lockers of the place: cheeks, a beam with a number over each door, the lamp under its lip."""
    w.box(a - .02, b + .02, 0, 2.08, .004, .2, 'dark', 0)
    for s, t in ((-1, a), (1, b)):
        p, q = sorted((t, t + s * .11))
        w.box(p, q, 0, 2.46, -.70, .2, 'dark', .03)
        w.box(p - .004, q + .004, .02, .30, -.706, -.3, 'hazard', 0)
        w.box((p + q) / 2 - .014, (p + q) / 2 + .014, .55, 1.95, -.708, -.69, 'cold', 0)
    w.box(a, b, 2.07, 2.44, -.68, .2, 'dark', .02)
    w.box(a - .11, b + .11, 2.03, 2.09, -.73, -.655, 'ora', .012)
    w.box(a + .03, b - .03, 2.036, 2.072, -.635, -.585, 'cold', 0)
    for i, t in enumerate(doors):
        w.box(t - .335, t + .335, 2.115, 2.425, -.705, -.62, 'upper', .02)
        k.word(str(first + i), w.p(t - .06, 2.268, -.710), w.inward(), .19, .36, '#a4ecff', 1.5)
        w.box(t + .19, t + .235, 2.20, 2.335, -.711, -.70, 'amber' if first + i in (1, 6, 9) else 'green', 0)
    for p, q in zip(doors, doors[1:]):
        w.box((p + q) / 2 - .045, (p + q) / 2 + .045, 0, 2.06, -.455, .0, 'dark', .012)
    c, L = (a + b) / 2, b - a
    k.area(w.p(c, 2.03, -.61), (0, -1, 0), *((.05, L - .1) if 'x' in w.s else (L - .1, .05)), COLD, 1.6 * L, 160)


def row(k):
    w, r = k.side('-x'), k.r
    q = PLAN['row']
    doors = [q['first'] + q['step'] * i for i in range(q['n'])]
    a, b = doors[0] - .38, doors[-1] + .38
    hood(k, w, a, b, doors, 1)
    for i in range(4):
        z = a + (b - a) * (i + .5) / 4
        k.cone((X0 + .66, 2.0, z), (X0 + .60, 0, z), COLD, 4.5, 150, reach=3.6)
    # On the hood: what nobody has room for, a rail before it.
    for z in doors:
        what, x = r.random(), X0 + .34
        if what < .42:
            h, m = r.choice([.22, .30]), r.choice(['pale', 'upper', 'ora', 'wall'])
            k.box((x - .24, 2.445, z - .27), (x + .22, 2.445 + h, z + .25), m, .03)
            k.box((x - .25, 2.42 + h, z - .28), (x + .23, 2.46 + h, z + .26), 'dark', .012)
            k.box((x + .215, 2.50, z - .08), (x + .226, 2.56, z + .08), 'white2', 0)
        elif what < .66:
            for j, m in enumerate(r.sample(['cloth', 'teal', 'linen', 'dark'], 3)):
                k.box((x - .17 + j * .01, 2.445 + j * .062, z - .2 + j * .012), (x + .19, 2.503 + j * .062, z + .19), m, .02)
        elif what < .92:
            helmet(k, x + .10, 2.445, z - .12, r.choice(['yell', 'white2', 'ora']), 1)
            helmet(k, x + .06, 2.445, z + .20, r.choice(['yell', 'white2']), 1)
    k.tube((X0 + .66, 2.56, a), (X0 + .66, 2.56, b), .016, 'ora', n=8)
    for i in range(7):
        z = a + .05 + (b - a - .1) * i / 6
        k.tube((X0 + .66, 2.43, z), (X0 + .66, 2.56, z), .012, 'steel', n=6, caps=False)
    # The ends of the wall: pipes in the corner, the board with the note, a switch cabinet.
    k.bay(w, Z0 - .2, a - .12, 'tall', None)
    k.flat(w, b + .12, -11.02, top=2.46)
    notices(k, w)
    k.rib(w, -10.88)
    k.bay(w, -10.74, Z1 + .2, 'cabinet', 'cold', step=1.0)


def notices(k, w):
    """The board round the note of the place: orders, a rota, somebody's drawing."""
    a, b = -12.56, -11.12
    w.box(a, b, 1.10, 1.96, -.012, .05, 'dark', .008)
    w.box(a + .03, b - .03, 1.13, 1.93, -.0145, .0, 'board', 0)
    for t, y, W, H, m in ((-12.02, 1.66, .21, .30, 'white2'), (-11.77, 1.58, .21, .30, 'linen'), (-11.44, 1.74, .30, .21, 'pale'), (-11.50, 1.39, .21, .30, 'white2'), (-12.02, 1.31, .17, .13, 'teal'), (-11.24, 1.40, .13, .18, 'yell'), (-11.76, 1.27, .15, .13, 'ora')):
        w.box(t - W / 2, t + W / 2, y - H / 2, y + H / 2, -.0175, -.010, m, 0)
        if m in ('white2', 'linen', 'pale'):
            w.box(t - W / 2 + .02, t + W / 2 - .02, y + H / 2 - .055, y + H / 2 - .02, -.0190, -.012, 'dark', 0)


# ---- the south wall: the suits

def cabinet(k, s, t, name, look):
    """A cabinet in the wall with its corners cut, light behind the suit and over it."""
    a, b, y0, y1, deep = t - .46, t + .46, .30, 2.24, .62
    s.box(a - .02, b + .02, y0 - .02, y1 + .02, deep, deep + .03, 'dark', 0)
    for p, q in ((a - .03, a), (b, b + .03)):
        s.box(p, q, y0 - .02, y1 + .02, .062, deep, 'upper', 0)
    s.box(a - .03, b + .03, y0 - .05, y0, .062, deep, 'steel', 0)
    s.box(a - .03, b + .03, y1, y1 + .05, .062, deep, 'dark', 0)
    for i in range(5):
        y = y0 + .22 + i * .36
        s.box(a, b, y, y + .05, deep - .035, deep, 'upper', .008)
    for u in (a + .055, b - .055):
        s.box(u - .024, u + .024, y0 + .12, y1 - .12, deep - .062, deep - .036, 'dim', 0)
    s.box(t - .24, t + .24, y1 - .022, y1 + .004, .16, .24, 'cold', 0)
    k.area(s.p(t, y1 - .05, .20), (0, -1, 0), .46, .08, COLD, 5, 150)
    k.area(s.p(t, 1.3, .06), tuple(-v for v in s.inward()), .5, 1.4, COLD, .55, 150)
    if look:
        k.tube(s.p(t, y1, .36), s.p(t, y1 - .16, .36), .012, 'steel', n=6, caps=False)
        suit(k, lambda x, y, q: s.p(t + x, y0 + .10 + y, .36 - q), *look)
    else:
        # Out on a shift: a bare hanger, the hose and the gloves left.
        k.tube(s.p(t, y1, .36), s.p(t, 1.86, .36), .012, 'steel', n=6, caps=False)
        k.tube(s.p(t - .22, 1.80, .36), s.p(t, 1.87, .36), .016, 'ora', n=8)
        k.tube(s.p(t + .22, 1.80, .36), s.p(t, 1.87, .36), .016, 'ora', n=8)
        k.box(s.p(t + .25, 1.60, .58), s.p(t + .35, 1.74, .50), 'dark', .015)
        hose(k, [s.p(t + .30, 1.62, .53), s.p(t + .30, 1.05, .40), s.p(t + .34, .30, .30), s.p(t + .05, .30, .20), s.p(t - .02, .335, .42)], .019, 'rubber', 12)
        k.ball(s.p(t - .02, .345, .42), .034, 'ora', 12)
        for q in (-.24, -.13):
            k.ball(s.p(t + q, .335, .30), (.044, .034, .086), 'ora', 14)
            k.tube(s.p(t + q, .335, .36), s.p(t + q, .335, .43), .038, 'dark', n=12)
    # The front: posts, beams, corners cut at 45 degrees.
    for p, q in ((a - .13, a), (b, b + .13)):
        s.box(p, q, .12, 2.44, -.10, .06, 'pale', .010)
    s.box(a + .002, b - .002, y1, 2.44, -.10, .06, 'pale', .010)
    s.box(a + .002, b - .002, .12, y0, -.10, .06, 'pale', .010)
    c = .21
    for u, i in ((a, 1), (b, -1)):
        for y, j in ((y0, 1), (y1, -1)):
            k.obox(s.p(u + i * c / 4, y + j * c / 4, -.018), (c * math.sqrt(2), c / math.sqrt(2), .15), 'pale', rz=-i * j * math.pi / 4, cut=.006)
    k.word(name, s.p(t, 2.345, -.104), s.inward(), .115, .6, '#22303a')
    s.box(t - .30, t + .30, .185, .215, -.106, -.09, 'amber' if not look else 'cyan', 0)


def suits(k):
    s, xs = k.side('+z'), PLAN['suits']
    looks = [('ora', 'dark', 'white2', 'brass'), ('white2', 'ora', 'white2', 'black'), None, ('teal', 'white2', 'white2', 'brass'), ('dark', 'ora', 'white2', 'brass')]
    for i, (t, look) in enumerate(zip(xs, looks)):
        cabinet(k, s, t, f'К-{i + 1}', look)
    c0, c1 = PLAN['pair'][0] - .38, PLAN['pair'][1] + .38
    hood(k, s, c0, c1, PLAN['pair'], 13)
    k.cone(((c0 + c1) / 2, 2.0, Z1 - .66), ((c0 + c1) / 2, 0, Z1 - .60), COLD, 4, 150, reach=3.4)
    s.box(c0 - .11, c1 + .11, 2.46, LOW + .02, -.40, .2, 'upper', .03)
    # What stands between two of them: a post with a lamp, a gauge and a hose.
    ends = [(X0 - .2, xs[0] - .59), (xs[0] + .59, xs[1] - .59), (xs[1] + .59, xs[2] - .59), (xs[2] + .59, c0 - .11), (c1 + .11, xs[3] - .59), (xs[3] + .59, xs[4] - .59), (xs[4] + .59, X1 + .2)]
    for i, (a, b) in enumerate(ends):
        a, b = a + .004, b - .004
        c = (a + b) / 2
        if b - a < .05:
            continue
        s.box(a, b, .12, 2.44, -.03, .2, 'upper', .02)
        if b - a < .7:
            s.box(c - .012, c + .012, 1.30, 1.72, -.042, -.02, 'green' if i in (1, 5) else 'amber', 0)
            s.box(c - .075, c + .075, 1.02, 1.20, -.05, -.02, 'dark', .01)
            s.box(c - .055, c + .055, 1.04, 1.18, -.054, -.04, 'cyan' if i != 2 else 'black', 0)
            hose(k, [s.p(c - .05, 1.03, -.045), s.p(c - .06, .30, -.13), s.p(c + .07, .30, -.13), s.p(c + .05, .88, -.045)], .016, 'rubber', 10)
            k.tube(s.p(c + .05, .84, -.055), s.p(c + .05, .94, -.045), .024, 'ora', n=10)
        else:
            # The corner: louvres and an air bottle on a bracket.
            for j in range(9):
                k.slant(s, a + .10, b - .10, (1.30 + j * .10, -.035), (1.35 + j * .10, -.07), .008, 'steel', 0)
            t = min(max(c, X0 + .45), X1 - .45)
            for q in (-.15, .15):
                k.tube(s.p(t + q, .20, -.17), s.p(t + q, .98, -.17), .095, 'ora' if q < 0 else 'pale', n=16)
                k.ball(s.p(t + q, .98, -.17), (.095, .07, .095), 'ora' if q < 0 else 'pale', 14)
                k.tube(s.p(t + q, 1.02, -.17), s.p(t + q, 1.12, -.17), .024, 'steel', n=8)
            for y in (.42, .80):
                s.box(t - .27, t + .27, y, y + .05, -.275, -.03, 'dark', .012)
            s.box(t - .30, t + .30, .12, .18, -.30, -.02, 'dark', .015)
    for a, b in ((X0 - .2, c0 - .11), (c1 + .11, X1 + .2)):
        s.box(a, b, 0, .12, -.05, .2, 'dark', .01)
        s.box(a, b, 2.45, LOW + .02, -.22, .2, 'dark', .03)
        s.box(a + .3, b - .3, 2.424, 2.462, -.20, -.155, 'cold', 0)
        k.area(((a + b) / 2, 2.42, Z1 - .19), (0, -1, 0), b - a - .7, .05, COLD, 2.2 * (b - a - .7), 160)
    k.lit(s, xs[1], 2.625, -.255, 2.6, .24, 'ПРОВЕРЬ КОСТЮМ', 'signw')


# ---- the north wall: the laundry, the sinks, the showers

def wash(k):
    n = k.side('-z')
    k.bay(n, X0 - .2, -72.92, 'tall', None)
    k.rib(n, -72.78)
    k.bay(n, -72.64, -71.52, 'cabinet', None, step=1.2)
    # Clean clothes on the left, dirty ones into the hatch on the right, the cart under it.
    a, b = -71.50, -69.62
    n.box(a, b, 0, .14, .03, .2, 'dark', 0)
    n.box(a, b, .15, 2.33, .004, .2, 'wall', .02)
    for c, sign, m in ((-71.02, 'ЧИСТОЕ', 'signg'), (-70.14, 'В СТИРКУ', 'signo')):
        n.box(c - .34, c + .34, 1.12, 1.80, -.045, .1, 'dark', .03)
        k.slant(n, c - .28, c + .28, (1.18, -.10), (1.72, -.05), .03, 'pale', .02)
        n.box(c - .16, c + .16, 1.64, 1.675, -.115, -.085, 'ora', .01)
        k.lit(n, c, 1.96, -.02, .74, .17, sign, m)
    for i, m in enumerate(('linen', 'teal', 'linen', 'cloth')):
        n.box(-71.24 + i * .012, -70.80 - i * .01, .92 + i * .045, .962 + i * .045, -.34, -.04, m, .016)
    n.box(-71.34, -70.70, .87, .91, -.38, .1, 'steel', .008)
    n.box(-71.30, -71.26, .15, .88, -.10, .1, 'dark', 0)
    n.box(-70.78, -70.74, .15, .88, -.10, .1, 'dark', 0)
    x0, _, z0, x1, y1, z1 = BODY['lock_cart']
    for x in (x0 + .03, x1 - .03):
        for z in (z0 + .03, z1 - .03):
            k.tube((x, .10, z), (x, y1, z), .016, 'steel', n=8)
            k.ball((x, .055, z), (.03, .055, .055), 'rubber', 10)
    for z in (z0 + .03, z1 - .03):
        k.tube((x0 + .03, y1 - .02, z), (x1 - .03, y1 - .02, z), .018, 'ora', n=8)
    for x in (x0 + .03, x1 - .03):
        k.tube((x, y1 - .02, z0 + .03), (x, y1 - .02, z1 - .03), .018, 'ora', n=8)
    k.box((x0 + .05, .18, z0 + .05), (x1 - .05, y1 - .05, z1 - .05), 'cloth', .05)
    r = k.r
    for i in range(7):
        k.ball((x0 + .2 + .09 * i, y1 - .07 + r.uniform(0, .05), (z0 + z1) / 2 + r.uniform(-.12, .12)), (r.uniform(.12, .18), .10, r.uniform(.10, .16)), r.choice(['ora', 'teal', 'dark', 'linen']), 10)
    k.head(n, a, b, 2.34, .30, 'cold')
    k.rib(n, -69.48)
    sinks(k, n)
    stalls(k, n)


def sinks(k, n):
    a, b = -69.35, PLAN['stalls'][0] - .04
    n.box(a, b, 0, .13, .03, .2, 'dark', 0)
    n.box(a, b, .14, .86, .004, .2, 'upper', .02)
    # Pale tiles behind the taps.
    nx, ny = 8, 4
    for i in range(nx):
        for j in range(ny):
            p, q = a + (b - a) * i / nx, .875 + 1.11 * j / ny
            n.box(p + .003, p + (b - a) / nx - .003, q + .003, q + 1.11 / ny - .003, .005, .2, 'pale', .006)
    n.box(a, b, 1.99, 2.33, .004, .2, 'upper', .02)
    # A long lamp over all three.
    n.box(a + .08, b - .10, 2.06, 2.20, -.17, .1, 'dark', .03)
    n.box(a + .14, b - .16, 2.038, 2.066, -.135, -.075, 'cold', 0)
    k.area(n.p((a + b) / 2, 2.03, -.10), (0, -1, 0), b - a - .4, .06, 0xe4eeff, 13, 165)
    k.cone(((a + b) / 2 - .6, 2.0, Z0 + .22), ((a + b) / 2 - .6, 0, Z0 + .8), 0xe4eeff, 6, 150, reach=4)
    k.head(n, a - .02, b + .02, 2.34, .30, None)
    # The trough with two taps and one mirror over both.
    x0, _, z0, x1, y1, z1 = BODY['lock_sinks']
    k.box((x0, .74, z0 - .02), (x1, .80, z1), 'steel', .02)
    for p, q in (((x0, .80, z0), (x0 + .04, .93, z1)), ((x1 - .04, .80, z0), (x1, .93, z1)), ((x0 + .042, .80, z1 - .04), (x1 - .042, .93, z1)), ((x0 + .042, .80, z0), (x1 - .042, .93, z0 + .08))):
        k.box(p, q, 'steel', .012)
    k.box((x0 + .04, .80, z0 + .08), (x1 - .04, .806, z1 - .04), 'dark', 0)
    for x in (x0 + .14, x1 - .14):
        k.box((x - .03, .13, z0), (x + .03, .74, z1 - .10), 'dark', .012)
    for x in (x0 + .36, x1 - .36):
        k.tube((x, .93, z0 + .05), (x, 1.13, z0 + .05), .015, 'steel', n=10, caps=False)
        k.ball((x, 1.13, z0 + .05), .017, 'steel', 8)
        k.tube((x, 1.13, z0 + .05), (x, 1.10, z0 + .21), .013, 'steel', n=10)
        k.tube((x + .06, .93, z0 + .05), (x + .06, .985, z0 + .05), .018, 'ora', n=10)
        k.tube((x, .66, (z0 + z1) / 2), (x, .74, (z0 + z1) / 2), .025, 'steel', n=10)
        k.tube((x, .67, (z0 + z1) / 2), (x, .62, z0), .022, 'steel', n=10)
    n.box(x0 + .06, x1 - .06, 1.24, 1.90, -.022, .1, 'dark', .012)
    n.box(x0 + .085, x1 - .085, 1.265, 1.875, -.027, -.01, 'steel', 0)
    for x, m in ((-69.20, 'linen'), (-69.06, 'teal')):
        n.box(x - .055, x + .055, 1.02, 1.50, -.045, -.012, m, .012)
        n.box(x - .012, x + .012, 1.49, 1.53, -.06, .01, 'steel', .004)


def stalls(k, n):
    """Three cabins: two are shut and lit, the third is the shower of the place."""
    xs, z = PLAN['stalls'], BODY['lock_stalls'][5]
    n.box(xs[0], xs[2], 0, 2.33, .004, .2, 'wall', 0)
    for i in range(3):
        for j in range(5):
            p, q = xs[2] + .04 + 1.18 * i / 3, .02 + 2.30 * j / 5
            n.box(p + .003, p + .390, q + .003, q + .457, .010, .2, 'pale', .006)
    e = k.side('+x')
    for i in range(3):
        for j in range(5):
            p, q = Z0 + 1.06 * i / 3, .02 + 2.30 * j / 5
            e.box(p + .003, p + .350, q + .003, q + .457, .004, .2, 'pale', .006)
    for i, x in enumerate(xs):
        k.box((x - .025, .10, Z0 - .02), (x + .025, 2.14, z - .06), 'pale', .012)
        k.box((x - .032, 2.14, Z0 - .02), (x + .032, 2.18, z - .06), 'ora', .008)
        k.box((x - .04, 0, z - .08), (x + .04, 2.42, z), 'dark', .015)
    k.box((X1 - .08, 0, z - .08), (X1 + .1, 2.42, z), 'dark', .015)
    k.box((xs[0] - .06, 2.30, z - .10), (X1 + .1, 2.46, z + .02), 'dark', .02)
    k.box((xs[0] - .065, 2.275, z - .02), (X1 + .1, 2.305, z + .03), 'ora', .008)
    names = '123'
    for i, x in enumerate(xs):
        c = x + (xs[1] - xs[0]) / 2 if i < 2 else PLAN['shower']
        k.box((c - .17, 2.325, z + .015), (c + .17, 2.445, z + .032), 'dark', .006)
        k.word(names[i], (c - .06, 2.385, z + .036), (0, 0, 1), .10, .2, '#a4ecff', 1.4)
        k.box((c + .05, 2.36, z + .03), (c + .12, 2.41, z + .038), 'red' if i == 1 else 'green', 0)
        # The lamp of each cabin, the light under the doors.
        k.box((c - .16, LOW - .035, Z0 + .50), (c + .16, LOW + .01, Z0 + .62), 'cold', 0)
        k.area((c, LOW - .06, Z0 + .56), (0, -1, 0), .30, .12, ICE, 11, 130)
        if i == 2:
            k.cone((c, LOW - .08, Z0 + .56), (c, 0, Z0 + .56), ICE, 8, 100, reach=4)
            continue
        a, b = x + .045, xs[i + 1] - .045
        k.box((a, .16, z - .065), (b, 2.10, z - .025), 'pale', .015)
        k.box((a + .06, .24, z - .07), (b - .06, .86, z - .018), 'upper', .015)
        k.box((c - .24, 1.08, z - .072), (c + .24, 1.86, z - .016), 'frost', .0)
        for q in range(4):
            y = 1.08 + .78 * (q + .5) / 4
            k.box((c - .245, y - .012, z - .075), (c + .245, y + .012, z - .012), 'dark', 0)
        k.box((b - .10, .90, z - .03), (b - .07, 1.06, z + .02), 'ora', .008)
        k.probe((c, .08, z + .35))
    c = (xs[1] + xs[2]) / 2
    k.jet((c, 1.9, Z0 + .55), (0, .85, .25), .22, .5, (.62, .74, .86), .55, (.05, .07, .09), .55)
    k.jet((c, .06, z + .02), (0, .25, .55), .20, .42, (.62, .74, .86), .30, (.03, .045, .06), .4)
    k.lit(n, (xs[0] + X1) / 2, 2.625, -1.565, 1.3, .22, 'ДУШ', 'signb')


# ---- the east wall: helmets, the board, the door, the dryer

def east(k):
    e, r = k.side('+x'), k.r
    a, b = PLAN['door']
    k.rib(e, -20.76)
    _, _, z0, _, _, z1 = BODY['lock_helmets']
    e.box(z0, z1, 0, 2.34, .15, .2, 'dark', 0)
    for t in (z0, z1 - .05):
        e.box(t, t + .05, 0, 2.34, -.17, .2, 'upper', .012)
    e.box(z0 + .052, z1 - .052, 0, .16, -.165, .14, 'dark', .012)
    m = ['yell', 'white2', 'yell', 'ora']
    for j, y in enumerate((.50, .96, 1.42, 1.88)):
        e.box(z0 + .052, z1 - .052, y - .035, y, -.16, .16, 'steel', .006)
        e.box(z0 + .052, z1 - .052, y - .045, y + .012, -.172, -.155, 'ora', .004)
        e.box(z0 + .12, z1 - .12, y - .052, y - .036, .02, .05, 'warm', 0)
        k.area(e.p((z0 + z1) / 2, y - .06, .03), (0, -1, 0), .05, z1 - z0 - .3, WARM, 1.5, 170)
        for i in range(5):
            if (i * 3 + j * 5) % 11 != 4:
                helmet(k, X1 + .02, y, z0 + .27 + i * .42, m[j])
    e.box(z0 + .1, z1 - .1, 2.30, 2.318, .02, .05, 'warm', 0)
    k.area(e.p((z0 + z1) / 2, 2.29, .03), (0, -1, 0), .05, z1 - z0 - .3, WARM, 1.5, 170)
    k.head(e, z0 - .02, z1 + .02, 2.34, .30, 'warm')
    k.rib(e, z1 + .15)
    k.flat(e, z1 + .28, a - .30)
    c = (z1 + .28 + a - .30) / 2
    e.box(c - .84, c + .84, 1.16, 2.02, -.05, .05, 'dark', .025)
    k.screen(e, c - .78, c + .78, 1.22, 1.96, -.056)
    k.lit(e, c, 2.17, -.03, 1.3, .17, 'НАРЯДЫ НА СМЕНУ', 'signb')
    k.doorway(e, a, b, 'ПРОХОДНАЯ', 'signg', 'cold', deep=0, trim=(1, 0))
    k.flat(e, b + .235, b + .75)
    k.rib(e, b + .88)
    dryer(k, e, r)
    k.bay(e, BODY['lock_dryer'][5] + .06, Z1 + .2, 'tall', None)


def dryer(k, e, r):
    """Boots upside down on warm pipes, coats over them."""
    x0, _, z0, x1, y1, z1 = BODY['lock_dryer']
    a, b = z0 - .02, z1 + .04
    e.box(a, b, 0, 2.34, .10, .2, 'dark', 0)
    e.box(a, b, 1.18, 2.33, .004, .2, 'wall', .02)
    k.box((x0 + .02, .10, z0), (x1 + .1, .52, z1), 'upper', .03)
    k.box((x0 + .05, 0, z0 + .03), (x1 + .1, .10, z1 - .03), 'dark', 0)
    k.box((x0, .50, z0 - .01), (x1 + .1, .56, z1 + .01), 'dark', .015)
    n = 4
    for i in range(n):
        p, q = z0 + (z1 - z0) * i / n + .06, z0 + (z1 - z0) * (i + 1) / n - .06
        k.box((x0 + .012, .19, p), (x0 + .03, .42, q), 'black', 0)
        for j in range(4):
            k.box((x0 + .004, .215 + j * .055, p + .02), (x0 + .024, .228 + j * .055, q - .02), 'amber', 0)
    k.box((x1 - .06, .56, z0), (x1 + .1, 1.12, z1), 'upper', .02)
    k.box((x1 - .075, 1.08, z0 - .01), (x1 + .1, 1.14, z1 + .01), 'ora', .012)
    k.box((x1 - .068, .60, z0 + .1), (x1 - .058, .625, z1 - .1), 'amber', 0)
    m = 8
    for i in range(m):
        z = z0 + (z1 - z0) * (i + .5) / m
        for s in (-1, 1):
            c = z + s * .085
            p, q = (x1 - .05, .66, c), (x1 - .27, .80, c)
            k.tube(p, q, .020, 'steel', n=8)
            if i in (2, 5):
                continue
            # The leg on the pipe, the sole up and to the room.
            mat = ['dark', 'cloth', 'dark', 'seat'][i % 4]
            k.tube((x1 - .15, .725, c), (x1 - .33, .845, c), .058, mat, n=10)
            k.obox((x1 - .37, .915, c), (.10, .25, .098), mat, rz=.30, cut=.03)
            k.obox((x1 - .425, .925, c), (.022, .26, .104), 'black', rz=.30, cut=.006)
    k.area((x0 + .2, .60, (z0 + z1) / 2), (-.2, 1, 0), .2, z1 - z0 - .2, AMBER, 5.5, 170)
    k.area((x0 - .01, .31, (z0 + z1) / 2), (-1, -.3, 0), z1 - z0 - .3, .2, AMBER, 3, 160)
    k.cone((x0 + .05, 1.0, (z0 + z1) / 2), (x0 - 1, .2, (z0 + z1) / 2), AMBER, 2.4, 150, reach=3)
    # Coats on a rail over it.
    k.tube((x1 - .14, 1.98, z0 + .05), (x1 - .14, 1.98, z1 - .05), .016, 'ora', n=8)
    for i in range(4):
        z = z0 + .1 + (z1 - z0 - .2) * i / 3
        k.tube((x1 + .02, 1.98, z), (x1 - .14, 1.98, z), .012, 'steel', n=6)
    for i, mat in enumerate(['ora', 'dark', None, 'ora', 'teal']):
        if mat:
            coat(k, x1 - .14, 1.97, z0 + .36 + i * .60, mat, 'white2' if mat != 'dark' else 'ora', .72)
    k.head(e, a, b, 2.34, .34, 'warm')
    k.area(((x1 - .24), 2.29, (z0 + z1) / 2), (0, -1, 0), .05, z1 - z0 - .7, WARM, 6, 160)


# ---- the bench with its rack

def bench(k):
    x0, z0, x1, z1 = PLAN['bench']
    x, r = (x0 + x1) / 2, k.r
    k.box((x0 + .07, 0, z0 + .10), (x1 - .07, .04, z1 - .10), 'dark', 0)
    k.box((x0 + .052, .04, z0 + .12), (x1 - .052, .082, z1 - .12), 'dim', 0)
    k.box((x0 + .035, .082, z0 + .08), (x1 - .035, .104, z1 - .08), 'dark', .006)
    m = 5
    for i in range(m):
        z = z0 + .30 + (z1 - z0 - .6) * i / (m - 1)
        k.box((x0 + .03, .10, z - .035), (x1 - .03, .395, z + .035), 'dark', .012)
    for i in range(4):
        p = x0 + (x1 - x0) * i / 4
        for j in range(3):
            u, v = z0 + (z1 - z0) * j / 3 + .004, z0 + (z1 - z0) * (j + 1) / 3 - .004
            k.box((p + .005, .395, u), (p + (x1 - x0) / 4 - .005, .45, v), 'board', .012)
    # The rack: posts, a rail with hooks on each side, a shelf on top.
    ps = [z0 - .10, z0 + 2.32, z1 - 2.32, z1 + .10]
    for z in ps:
        k.box((x - .04, 0, z - .04), (x + .04, 2.10, z + .04), 'dark', .012)
        k.box((x - .24, 2.02, z - .03), (x + .24, 2.07, z + .03), 'dark', .01)
        k.box((x - .046, 1.10, z - .046), (x + .046, 1.16, z + .046), 'ora', .006)
    for s in (-1, 1):
        k.tube((x + s * .24, 2.10, ps[0]), (x + s * .24, 2.10, ps[-1]), .018, 'ora', n=8)
        k.tube((x + s * .13, 1.76, ps[0]), (x + s * .13, 1.76, ps[-1]), .014, 'steel', n=8)
        k.box((x + s * .205 - .02, 2.022, ps[0] + .1), (x + s * .205 + .02, 2.04, ps[-1] - .1), 'warm', 0)
        k.area((x + s * .21, 2.01, (ps[0] + ps[-1]) / 2), (0, -1, 0), .04, ps[-1] - ps[0] - .3, WARM, 9, 170)
    for i in range(7):
        k.box((x - .22 + i * .073 - .010, 2.07, ps[0] + .05), (x - .22 + i * .073 + .010, 2.085, ps[-1] - .05), 'steel', 0)
    mats = ['ora', 'dark', 'ora', 'teal', 'cloth', 'ora', 'dark', 'yell']
    i = 0
    for q in range(3):
        a, b = ps[q] + .42, ps[q + 1] - .42
        for j in range(4):
            z = a + (b - a) * j / 3
            for s in (-1, 1):
                t = r.random()
                if t < .60:
                    m = mats[i % len(mats)]
                    i += 1
                    coat(k, x + s * .16, 1.76, z + s * .05, m, 'white2' if m in ('ora', 'teal') else 'ora', r.choice([.70, .74, .80]))
                elif t < .80:
                    satchel(k, x + s * .16, 1.76, z, r.choice(['teal', 'cloth', 'seat']), s)
    k.cone((x - .5, 2.0, z0 + 2), (x - .7, 0, z0 + 2), WARM, 3, 150, reach=3)
    k.cone((x + .5, 2.0, z1 - 2), (x + .7, 0, z1 - 2), WARM, 3, 150, reach=3)
    # Helmets, bags and a crate on the shelf; boots under the bench.
    z = ps[0] + .35
    while z < ps[-1] - .3:
        t = r.random()
        if t < .55:
            helmet(k, x + r.uniform(-.05, .05), 2.088, z, r.choice(['yell', 'white2', 'ora', 'yell']), r.choice([-1, 1]))
            z += .36
        elif t < .75:
            duffel(k, x, 2.086, z + .14, r.choice(['teal', 'cloth', 'seat']))
            z += .66
        else:
            z += .42
    for z, s, m in ((-19.4, -1, 'dark'), (-18.3, 1, 'cloth'), (-17.2, -1, 'seat'), (-15.9, 1, 'dark'), (-14.6, -1, 'cloth'), (-13.7, 1, 'dark')):
        boots(k, x + s * .10, z, .104, s, m)


# ---- the floor

def floor(k):
    k.box((X0 - .3, -.45, Z0 - .3), (X1 + .3, -.32, Z1 + .3), 'dark', 0, dens=2)
    # Plates; the channels before the lockers and before the showers stay open.
    gx0, gx1 = PLAN['row']['front'] + .18, PLAN['row']['front'] + .62
    gz0, gz1 = PLAN['row']['first'] - .3, PLAN['row']['first'] + PLAN['row']['step'] * (PLAN['row']['n'] - 1) + .3
    z = BODY['lock_stalls'][5]
    holes = [(gx0, gz0, gx1, gz1), (PLAN['stalls'][0] - .02, z + .02, X1 - .06, z + .40)]
    xs = sorted({X0 - .26, gx0, gx1, X1 + .26, -71.6, -70.35, -69.35, -68.35, -67.1, -65.7, -64.4, holes[1][0], holes[1][2]})
    zs = sorted({Z0 - .26, gz0, gz1, Z1 + .26, -19.5, -18.2, -16.9, -15.6, -14.3, -13.0, -11.0, -10.0, z + .02, z + .40})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            m, n = (a + b) / 2, (c + d) / 2
            if any(h[0] < m < h[2] and h[1] < n < h[3] for h in holes):
                continue
            k.box((a + .004, -.05, c + .004), (b - .004, 0, d - .004), 'plate', 0)
    k.channel(holes[0], 'amber', 5, AMBER)
    k.channel(holes[1], 'dim', 2, ICE)
    # The zone of the bench: dark blue rubber with ribs, a white line with cut corners round it, its number.
    cx, cz, hx, hz, c = -69.35, -16.5, 1.55, 3.95, .55
    k.octa(cx, cz, hx, hz, c, -.02, .007, 'mat')
    n = round(2 * (hz - c) / .16)
    for i in range(n):
        q = cz - (hz - c) + 2 * (hz - c) * (i + .5) / n
        k.box((cx - hx + .14, .004, q - .018), (cx + hx - (.86 if abs(q - cz) < .72 else .14), .0095, q + .018), 'dark', 0, faces=4)
    for s in (-1, 1):
        k.box((cx + s * (hx + .06) - .028, -.01, cz - hz + c), (cx + s * (hx + .06) + .028, .004, cz + hz - c), 'line', 0, faces=4)
        k.box((cx - hx + c, -.01, cz + s * (hz + .06) - .028), (cx + hx - c, .004, cz + s * (hz + .06) + .028), 'line', 0, faces=4)
        for u in (-1, 1):
            k.obox((cx + u * (hx - c / 2 + .045), -.003, cz + s * (hz - c / 2 + .045)), (c * math.sqrt(2) + .03, .013, .056), 'line', ry=u * s * math.pi / 4, cut=0)
    # From the door to the showers: two lines, small lamps in them.
    for q in (-15.62, -14.38):
        k.box((cx + hx + .5, -.01, q - .03), (X1 - .25, .0035, q + .03), 'line', 0, faces=4)
        for i in range(3):
            x = cx + hx + .9 + i * 1.5
            k.box((x - .10, -.01, q - .055), (x + .10, .012, q + .055), 'steel', .004)
            k.box((x - .055, .010, q - .024), (x + .055, .018, q + .024), 'cyan', 0)
    k.word('Р-1', (cx + hx - .46, .010, cz), 'T', .52, 1.3, '#8a98a2', yaw=90)
    # A mat of the same rubber before the sinks.
    mx, mz, mw, md = -67.95, -20.95, 1.30, .36
    k.octa(mx, mz, mw, md, .14, -.02, .007, 'mat')
    for i in range(5):
        k.box((mx - mw + .16, .004, mz + (i - 2) * .125 - .018), (mx + mw - .16, .0095, mz + (i - 2) * .125 + .018), 'dark', 0, faces=4)
    # Where one stands to have the suit looked at: a frame of light in the floor, two footprints.
    cx, cz, h = PLAN['suits'][1], -10.32, .56
    k.octa(cx, cz, h + .08, h + .08, .20, -.02, .006, 'dark')
    for s in (-1, 1):
        k.box((cx - h + .15, .0, cz + s * h - .020), (cx + h - .15, .012, cz + s * h + .020), 'cyan', 0)
        k.box((cx + s * h - .020, .0, cz - h + .15), (cx + s * h + .020, .012, cz + h - .15), 'cyan', 0)
        k.octa(cx + s * .125, cz + .02, .048, .135, .030, -.01, .0085, 'line')
        k.box((cx + s * .125 - .049, .006, cz - .045), (cx + s * .125 + .049, .0100, cz - .030), 'dark', 0, faces=4)
    k.word('ПРОВЕРКА', (cx, .010, cz - h - .24), 'T', .17, 1.15, '#9fe6ff', .9, yaw=180)


# ---- over the heads

def above(k):
    w, e, n, s = (k.side(q) for q in ('-x', '+x', '-z', '+z'))
    k.ring(n, X0 - .2, X1 - RING)
    k.ring(s, X0 - .2, X1 - RING)
    k.ring(e, Z0 - .2, Z1 + .2)
    for v, a, b in ((n, X0, X1), (s, X0, X1), (e, Z0, Z1)):
        v.box(a - .3, b + .3, LOW, TOP + .1, .24, .28, 'dark', 0, dens=.5)
        m = round((b - a) / 1.8)
        for i in range(m):
            p, q = a + (b - a) * i / m + .02, a + (b - a) * (i + 1) / m - .02
            v.box(p, q, 3.42, TOP, .06, .22, 'upper' if i % 3 else 'wall', .04)
    for v, a, b in ((n, X0 - .35, X1 + .35), (e, Z0 - .35, PLAN['door'][0] - .02), (e, PLAN['door'][1] + .02, Z1 + .35), (w, Z0 - .35, Z1 + .35)):
        k.back(v, a, b)
    k.back(e, PLAN['door'][0] - .1, PLAN['door'][1] + .1, 2.62)
    k.back(s, X0 - .35, X1 + .35, d=.68)
    # Over the lockers the wall stands up to the trusses and leans over the room.
    w.box(Z0 - .3, Z1 + .3, 2.4, TOP + .1, .24, .28, 'dark', 0, dens=.5)
    ends = [Z0 - .2, *TRUSS, Z1 + .2]
    for i in range(4):
        a, b = ends[i] + (.12 if i else 0), ends[i + 1] - (.12 if i < 3 else 0)
        for j in range(2):
            p, q = a + (b - a) * j / 2 + .008, a + (b - a) * (j + 1) / 2 - .008
            w.box(p, q, 2.47, 3.16, .0, .2, 'upper' if (i + j) % 2 else 'wall', .03)
        k.slant(w, a, b, (3.20, -.02), (TOP, -1.10), .05, 'upper' if i % 2 else 'wall', .025)
        k.slant(w, a + .5, b - .5, (3.62, -.345), (3.76, -.445), .03, 'cold', 0)
        k.slant(w, a + .44, b - .44, (3.54, -.265), (3.61, -.330), .05, 'dark', .01)
        k.slant(w, a + .44, b - .44, (3.77, -.455), (3.84, -.520), .05, 'dark', .01)
    for z in TRUSS:
        w.box(z - .11, z + .11, 2.46, 3.22, -.10, .2, 'dark', .025)
        k.slant(w, z - .11, z + .11, (3.16, -.10), (TOP - .02, -1.22), .18, 'dark', .03)
    k.box((X0 - .3, TOP, Z0 - .3), (X1 + .3, TOP + .1, Z1 + .3), 'dark', 0, dens=5)
    # Orange trusses from wall to wall, the lamps under them.
    x0, x1 = X0 + .55, X1 - RING + .15
    for z in TRUSS:
        for y, h in ((3.42, .10), (3.98, .09)):
            k.box((x0, y, z - .05), (x1, y + h, z + .05), 'ora', .012)
        m = 7
        for i in range(m):
            a, b = x0 + .1 + (x1 - x0 - .2) * i / m, x0 + .1 + (x1 - x0 - .2) * (i + 1) / m
            up = i % 2 == 0
            k.bar((a, 3.50 if up else 3.99, z), (b, 3.99 if up else 3.50, z), .05, .05, 'ora', .008)
            k.box((a - .055, 3.44, z - .062), (a + .055, 3.54, z + .062), 'dark', .008)
        for x in (-71.6, -67.0):
            k.box((x - .98, 3.23, z - .17), (x + .98, 3.33, z + .17), 'dark', .025)
            k.box((x - .92, 3.205, z - .11), (x + .92, 3.235, z + .11), 'cold', 0)
            for u in (-.7, .7):
                k.box((x + u - .03, 3.32, z - .02), (x + u + .03, 3.43, z + .02), 'steel', 0)
            k.area((x, 3.19, z), (0, -1, 0), 1.8, .2, COLD, 13, 150)
            k.cone((x, 3.18, z), (x, 0, z), COLD, 11, 140, reach=7)
            k.beam((x - .9, .9, z - .5, x + .9, 3.2, z + .5), 0xa8cfff, .018, soft=.4, foot=1.1)
    # Cross beams under the deck, a duct, pipes along the room.
    for x in (-71.9, -69.6, -67.3, -65.0):
        k.box((x - .07, 4.42, Z0 - .1), (x + .07, TOP + .02, Z1 + .1), 'dark', .015, dens=9)
    k.run((-66.0, 4.26, Z0 - .2), (-66.0, 4.26, Z1 + .2), .19, 'steel', 1.9, 'ora', n=18)
    k.run((-70.7, 4.30, Z0 - .2), (-70.7, 4.30, Z1 + .2), .09, 'pale', 1.7, 'dark', n=12)
    k.run((-70.42, 4.32, Z0 - .2), (-70.42, 4.32, Z1 + .2), .05, 'ora', 1.7, 'dark', n=10)
    k.run((-68.4, 4.30, Z0 - .2), (-68.4, 4.30, Z1 + .2), .06, 'steel', 1.7, 'dark', n=10)
    k.tray('z', -69.35, Z0 + 1.6, Z1 - 1.6, 3.74, .16, 5)
    r = k.r
    for i in range(12):
        x, z = r.uniform(X0 + 1.6, X1 - 2.0), r.uniform(Z0 + 1.8, Z1 - 1.8)
        k.box((x - .02, TOP - .08, z - .02), (x + .02, TOP - .05, z + .02), r.choice(['red', 'cyan', 'red', 'amber']), 0)


def lamps(k):
    e, s = k.side('+x'), k.side('+z')
    a, b = PLAN['door']
    k.down(e, (a + b) / 2, -1.12, COLD, 20, 'cold')
    k.down(e, -19.5, -1.12, WARM, 8, 'warm')
    k.down(s, PLAN['suits'][1], -1.25, COLD, 15, 'cold', angle=74)
    k.down(s, -65.7, -1.1, COLD, 9, 'cold')


def main():
    k = Hard('lockers', 47, ROOM, {'wall': (.235, .25, .27)})
    walk = grid(ROOM, 1.3, (1.65,), .45) + grid(ROOM, 2.2, (1.12,), .5) + [(-62.6, 1.65, -15.4), (-62.0, 1.65, -14.6), (-61.0, 1.65, -15.0), (-59.5, 1.65, -14.5), (-63.65, 1.65, -21.2), (-63.4, 1.65, -20.6)]
    k.room('lockers', 46, sun=0, eyes=walk)
    floor(k)
    row(k)
    suits(k)
    wash(k)
    east(k)
    bench(k)
    lamps(k)
    flat = [[b[0], b[2], b[3], b[5]] for b in BODY.values()] + [[X0, -21.4, -73.48, -12.7], [-68.8, -9.52, -67.4, -9]]
    k.specks(ROOM, flat, step=1.7)
    q = PLAN['row']
    for i in range(q['n']):
        for y in (.5, 1.2, 1.85):
            k.probe((q['front'] + .10, y, q['first'] + q['step'] * i))
    for x in PLAN['pair']:
        for y in (.5, 1.2, 1.85):
            k.probe((x, y, Z1 - .62))
    for p in ((PLAN['sink'], 1.0, Z0 + .3), (PLAN['sink'], 1.6, Z0 + .3), (PLAN['shower'], 1.1, Z0 + .4), (PLAN['shower'], 2.0, Z0 + .4), (PLAN['shower'], .2, Z0 + .6), (X1 - .12, 1.23, PLAN['switch']), (X0 + .12, 1.45, PLAN['note'])):
        k.probe(p)
    k.room('over', 18, sun=0, eyes=walk)
    above(k)
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(2048, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
