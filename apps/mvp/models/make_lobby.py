"""The gate house of the distribution centre «Перевал», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_lobby.py -- [grey|draft|final]

One stands at the foot of a big machine: pipes and beams overhead, dark blue
air, a low ceiling round the edge. The way into the hall is a bright cold
portal, the desk where orders are given out is a warm cabin. The look follows
the security checkpoint of the distribution centres of Star Citizen (links in
docs/plans/showcase/README.md). The plan is lobby.json; the doors, the
terminals, the shelf of parcels, the lines on the floor and the people are
drawn by src/region/. Writes lobby_parts.bin, lobby_parts.json, lobby_light.webp.
"""
import json
import math
import os
import random
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import grid  # noqa: E402
from hard import DEEP, LIP, LOW, RING, SLOT, Hard  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'lobby.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, Y0, Z0, X1, TOP, Z1 = ROOM = PLAN['room']
FRAMES = PLAN['frames']
CYAN, WARM, COLD = 0x62d2ff, 0xffb46e, 0xb8d8ff


# ---- the walls

def flat(w, a, b, rail=True):
    """A plain piece of wall up to the low ceiling: a switch or a radio of the place hangs on it."""
    w.box(a, b, 0, .14, .03, .24, 'dark', 0)
    w.box(a, b, .15, .955, .004, .24, 'upper', .02)
    if rail:
        w.box(a, b, .965, 1.045, -.02, .2, 'ora', .012)
    w.box(a, b, 1.055, 2.32, .004, .24, 'wall', .02)
    w.box(a, b, 2.335, LOW + .02, .004, .24, 'upper', .02)


def walls(k):
    n, s, w, e = (k.side(q) for q in ('-z', '+z', '-x', '+x'))
    # North: the cabin's corner, the board of orders, the canteen's door, the exchange.
    a, b = PLAN['doors']['canteen']
    niche(k, n, -60.42, -58.78, 'cyan')
    k.bay(n, -58.76, -57.2, 'pipes', 'cold', step=1.6)
    k.rib(n, -57.07)
    flat(n, -56.94, a - .30)
    k.doorway(n, a, b, 'СТОЛОВАЯ', 'signo', 'warm')
    flat(n, b + .30, -53.95)
    k.rib(n, -53.82)
    k.bay(n, -53.69, -52.04, 'cabinet', None, step=1.7)
    niche(k, n, -52.02, -50.38, 'amber')
    k.bay(n, -50.36, X1 + .2, 'panel', 'cold', step=1.1)
    # West: the cabin, the lockers' door, the parcels.
    a, b = PLAN['doors']['lockers']
    k.bay(w, -18.3, -16.75, 'vent', None, step=1.6)
    k.rib(w, -16.4)
    flat(w, -16.27, a - .30)
    k.doorway(w, a, b, 'РАЗДЕВАЛКА', 'signg', 'cold')
    k.rib(w, -13.72)
    q0, q1 = PLAN['parcels'][2] - .3, PLAN['parcels'][5] + .25
    w.box(q0, q1, 0, 2.36, .004, .24, 'wall', .02)
    w.box(q0, q1, .965, 1.045, -.02, .1, 'ora', .012)
    k.head(w, q0 - .15, q1 + .1, 2.33, .42, 'warm')
    k.lit(w, (q0 + q1) / 2, 2.57, -.455, 1.6, .27, 'ПОСЫЛКИ')
    k.bay(w, q1 + .02, Z1 + .2, 'tall', None)
    # South: the extinguisher, the parcel lockers, the way out, the window.
    a, b = PLAN['doors']['lock']
    k.bay(s, X0 - .2, -60.42, 'panel', 'cold', step=1.0)
    lockers(k, s, *PLAN['lockers'])
    k.rib(s, -57.07)
    flat(s, -56.94, a - .30)
    k.doorway(s, a, b, 'ШЛЮЗ', 'signw', 'cold', deep=1.0)
    flat(s, b + .30, -53.95)
    k.rib(s, -53.82)
    flat(s, -53.69, -52.78)
    window(k, s, *PLAN['window'])
    flat(s, -49.32, X1 + .2, False)
    k.rib(s, -49.45, top=2.79)
    # East: the portal between two corners.
    k.bay(e, Z0 - .2, -19.62, 'cabinet', 'cold', step=.85)
    k.bay(e, -10.42, Z1 + .2, 'tall', None)


def niche(k, w, a, b, colour):
    """Where a terminal of the place stands: a dark recess, a line of light on each side, a beam over it."""
    w.box(a, b, 0, 2.62, .16, .24, 'dark', 0)
    for t in (a + .035, b - .075):
        w.box(t, t + .04, .3, 2.45, .06, .10, colour, 0)
    for t0, t1 in ((a, a + .03), (b - .03, b)):
        w.box(t0, t1, 0, 2.6, -.05, .2, 'upper', .008)
    k.head(w, a, b, 2.58, .46, 'cold' if colour == 'cyan' else 'warm')


def lockers(k, w, a, b):
    """Parcel lockers, flush with the wall: doors of three sizes, a screen in the middle."""
    r = random.Random(5)
    w.box(a, b, 0, 2.33, .05, .3, 'dark', 0)
    w.box(a, b, 0, .13, -.01, .1, 'dark', .01)
    w.box(a, b, 2.2, 2.34, -.03, .1, 'ora', .015)
    n = round((b - a) / .44)
    step = (b - a) / n
    for i in range(n):
        t0, t1, y = a + step * i + .008, a + step * (i + 1) - .008, .15
        if i == n // 2:
            w.box(t0, t1, .15, 2.19, -.012, .1, 'dark', .012)
            w.box(t0 + .04, t1 - .04, 1.15, 1.62, -.018, .0, 'black', .004)
            k.screen(w, t0 + .06, t1 - .06, 1.18, 1.59, -.02)
            w.box(t0 + .09, t1 - .09, .95, 1.07, -.02, .0, 'steel', .005)
            w.box(t0 + .06, t1 - .06, 1.7, 1.73, -.02, .0, 'amber', 0)
            continue
        while y < 2.1:
            h = min(r.choice([.2, .2, .31, .31, .42]), 2.19 - y)
            if 2.19 - y - h < .15:
                h = 2.19 - y
            w.box(t0, t1, y + .006, y + h - .006, -.004, .06, 'ora' if r.random() < .1 else 'pale' if r.random() < .75 else 'wall', .01)
            w.box(t1 - .09, t1 - .04, y + h / 2 - .02, y + h / 2 + .02, -.01, .0, 'black', .003)
            w.box(t0 + .035, t0 + .06, y + h - .05, y + h - .025, -.008, .0, 'cyan' if r.random() < .7 else 'amber', 0)
            y += h
    k.head(w, a, b, 2.34, .30, 'cold')


def window(k, w, a, b, y0, y1):
    """The window to the street: a deep dark frame with an orange edge and a sill to lean on."""
    w.box(a - .28, b + .28, 0, y0 - .1, .004, .24, 'wall', .02)
    w.box(a - .28, b + .28, .72, .80, -.03, .1, 'ora', .012)
    w.box(a - .28, b + .28, y0 - .1, y0 - .01, -.13, .24, 'dark', .02)
    for t0, t1 in ((a - .28, a - .01), (b + .01, b + .28)):
        w.box(t0, t1, y0 - .01, 2.8, -.08, .24, 'dark', .02)
        t = (t0 + t1) / 2
        w.box(t - .02, t + .02, y0 + .15, y1 - .15, -.092, -.06, 'cold', 0)
    w.box(a - .01, b + .01, y1 + .01, 2.8, -.1, .24, 'dark', .02)


# ---- the way into the hall

def portal(k):
    e = k.side('+x')
    a, b = PLAN['doors']['hall']
    c = (a + b) / 2
    # Two fields of frosted light with leaning bars before them.
    for s in (-1, 1):
        t0, t1 = sorted((c + s * 1.62, c + s * 4.42))
        y0, y1 = .36, 2.62
        e.box(t0, t1, y0 - .1, y1 + .1, DEEP - .02, DEEP, 'dark', 0)
        e.box(t0 + .04, t1 - .04, y0, y1, .19, .2, 'frost', 0)
        w = t1 - t0
        # Bars at 45 degrees, cut by the frame's sides.
        for i in range(-3, 7):
            u = t0 + i * .62 + .1
            p0, p1 = max(u, t0), min(u + (y1 - y0), t1)
            if p1 - p0 < .15:
                continue
            m, q = (p0 + p1) / 2, (y0 + (p0 + p1) / 2 - u)
            L = (p1 - p0) * math.sqrt(2)
            if s > 0:  # the bars of the two fields lean to each other
                m = t0 + t1 - m
            k.obox(e.p(m, q, .11), (.02, L, .20), 'pale', rx=math.pi / 4 * s * -1, cut=0)
        # The frame, its lower inner corner cut.
        for p, q in ((t0 - .02, t0 + .13), (t1 - .13, t1 + .02)):
            e.box(p, q, 0, y1 + .16, -.09, .24, 'ora', .03)
        e.box(t0, t1, .13, y0 + .02, -.085, .24, 'ora', .03)
        e.box(t0, t1, y1 - .02, y1 + .16, -.085, .24, 'ora', .03)
        e.box(t0 - .02, t1 + .02, 0, .13, -.12, .24, 'dark', .02)
        for t, u in ((t0 + .13, 1), (t1 - .13, -1)):
            for y, v in ((y0 + .02, 1), (y1 - .02, -1)):
                k.obox(e.p(t + u * .10, y + v * .10, .07), (.30, .10, .44), 'ora', rx=math.pi / 4 * u * v, cut=.02)
        # A line of small lamps along its foot.
        for i in range(5):
            t = t0 + .3 + (w - .6) * i / 4
            e.box(t - .05, t + .05, .045, .085, -.13, -.1, 'cyan', 0)
        # The tower between the field and the door.
        p, q = sorted((c + s * 1.0, c + s * 1.62))
        e.box(p, q, 0, 2.36, -.16, .24, 'dark', .05)
        e.box(p - .01, q + .01, 0, .5, -.2, .1, 'dark', .04)
        e.box(p - .012, q + .012, .12, .36, -.204, .0, 'hazard', 0)
        m = c + s * 1.36
        e.box(m - .05, m + .05, .7, 2.2, -.172, -.12, 'frost', 0)
        for y in (.62, 2.22):
            e.box(m - .11, m + .11, y, y + .05, -.18, -.1, 'ora', .008)
        m = c + s * 1.13
        e.box(m - .06, m + .06, 1.05, 1.35, -.185, -.1, 'black', .01)
        e.box(m - .035, m + .035, 1.24, 1.31, -.19, -.17, 'green', 0)
    # The beam over the door: lamps under it, arrows, the sign between hazard fields.
    e.box(c - 1.62, c + 1.62, 2.33, 2.80, -.34, .24, 'dark', .04)
    e.box(c - .9, c + .9, 2.316, 2.334, -.27, -.18, 'cold', 0)
    for t in (c - 1.05, c, c + 1.05):
        k.lit(e, t, 2.565, -.37, .38, .34, None)
        e.box(t - .02, t + .02, 2.47, 2.68, -.378, -.366, 'black', 0)
        for q in (-1, 1):
            k.obox(e.p(t + q * .045, 2.515, -.372), (.012, .15, .036), 'black', rx=q * math.pi / 4, cut=0)
    e.box(c - 4.5, c + 4.5, 2.80, 3.34, -.40, .24, 'dark', .05)
    k.lit(e, c, 3.07, -.44, 3.2, .36, 'СКЛАД И ОТГРУЗКА', h=.27)
    for s in (-1, 1):
        p, q = sorted((c + s * 1.78, c + s * 3.5))
        e.box(p, q, 2.93, 3.21, -.42, -.36, 'hazard', .008)
        p, q = sorted((c + s * 3.62, c + s * 4.38))
        for y in (2.93, 3.03, 3.13):
            e.box(p, q, y, y + .06, -.415, -.36, 'upper', .008)
        # What hangs on the beam's ends goes down to the frames.
        p, q = sorted((c + s * 4.44, c + s * 4.62))
        e.box(p, q, 0, 2.82, -.2, .24, 'dark', .04)
        e.box(p + .06, q - .06, .5, 2.6, -.212, -.18, 'ora', .006)
    e.box(c - 4.4, c + 4.4, 2.772, 2.80, -.33, -.27, 'cold', 0)
    # Two tanks lie on the beam, their round ends look at who comes.
    for z in (c - .56, c + .56):
        y, x = 3.86, X1
        k.tube((x - 1.75, y, z), (x + .4, y, z), .47, 'brass', n=30, dens=12)
        for q in (-1.76, -1.0, -.3):
            k.tube((x + q, y, z), (x + q + .13, y, z), .505, 'dark', n=30)
        k.tube((x - 1.80, y, z), (x - 1.75, y, z), .40, 'brass', n=30)
        k.tube((x - 1.84, y, z), (x - 1.80, y, z), .13, 'ora', n=18)
        for i in range(8):
            t = math.tau * i / 8
            k.tube((x - 1.83, y + math.sin(t) * .3, z + math.cos(t) * .3), (x - 1.79, y + math.sin(t) * .3, z + math.cos(t) * .3), .026, 'steel', n=8)
        k.tube((x - 1.5, y + .4, z), (x - 1.5, TOP + .1, z), .09, 'ora', n=12, caps=False)
        k.tube((x - .6, y + .4, z), (x - .6, TOP + .1, z), .06, 'steel', n=10, caps=False)
    k.spot((X1 - 3.9, 3.25, c), (X1 - 1.6, 3.95, c), WARM, 26, angle=62, soft=.7, reach=5, air=0, radius=.12)
    k.box((X1 - 1.4, 3.34, c - 1.2), (X1 - 1.2, 3.5, c + 1.2), 'dark', .02)
    k.box((X1 - .6, 3.34, c - 1.2), (X1 - .4, 3.5, c + 1.2), 'dark', .02)
    # Posts at the threshold, a striped edge between them.
    for x0, z0, x1, z1 in PLAN['posts']:
        k.box((x0, 0, z0), (x1, .1, z1), 'dark', .02)
        k.box((x0 + .03, .1, z0 + .03), (x1 - .03, 1.02, z1 - .03), 'ora', .05)
        k.box((x0, .92, z0), (x1, 1.06, z1), 'dark', .035)
        k.box((x0 - .004, .22, z0 + .1), (x1 + .004, .8, z1 - .1), 'dark', .01)
        k.box((x0 - .008, .3, z0 + .13), (x1 + .008, .72, z1 - .13), 'frost', 0)
        k.box((x0 + .12, 1.055, z0 + .06), (x1 - .12, 1.068, z1 - .06), 'cyan', 0)
    k.sill(e, a, b, .42)
    k.area((X1 - .5, 1.5, c - 3.0), (-1, -.35, 0), 2.7, 2.1, CYAN, 46, 150)
    k.area((X1 - .5, 1.5, c + 3.0), (-1, -.35, 0), 2.7, 2.1, CYAN, 46, 150)
    k.area((X1 - .4, 1.9, c), (-1, -.5, 0), 1.8, .6, 0xa8e6ff, 18, 150)
    # The light of the fields stands in the air before them.
    for q in (-3.0, 3.0):
        k.beam((X1 - 2.6, .1, c + q - 1.5, X1 - .15, 2.8, c + q + 1.5), 0x6fd4ff, .030, soft=.5, foot=1.0)
    k.lamp((X1 - 1.1, 1.9, c - 3.0), CYAN, 15, 9)
    k.lamp((X1 - 1.1, 1.9, c + 3.0), CYAN, 15, 9)
    k.lamp((X1 - .8, 2.6, c), 0xc4ecff, 9, 8)


# ---- where people work

def cabin(k):
    """Orders are given out here: a counter, a roof, warm light. Open to the east."""
    x0, z0, x1, z1 = PLAN['counter']
    n, w = k.side('-z'), k.side('-x')
    y1 = 2.72
    # The counter: a dark foot, orange fields, a steel top with a lit edge.
    k.box((x0 - .2, 0, z0 + .08), (x1 - .08, .14, z1 - .08), 'dark', .01)
    m = 3
    for i in range(m):
        a, b = x0 + (x1 - x0) * i / m + .01, x0 + (x1 - x0) * (i + 1) / m - .01
        k.box((a, .15, z1 - .12), (b, .93, z1 - .02), 'ora', .03)
        k.box((a + .1, .32, z1 - .03), (b - .1, .4, z1 - .012), 'dark', .005)
    k.box((x1 - .1, .15, z0 + .02), (x1 - .012, .93, z1 - .13), 'ora', .03)
    k.box((x0 - .2, .15, z0 + .02), (x1 - .11, .93, z0 + .1), 'upper', .02)
    k.box((x0 - .2, .97, z0 - .04), (x1 + .03, 1.05, z1 + .05), 'steel', .018)
    k.box((x0 + .05, .945, z1 - .03), (x1 - .05, .965, z1 + .0), 'warm', 0)
    # On it: a screen to the clerk, a slot for papers, a lamp.
    k.obox((x0 + .62, 1.26, z0 + .2), (.56, .36, .03), 'dark', rx=.25, cut=.01)
    k.box((x0 + .57, 1.05, z0 + .17), (x0 + .67, 1.14, z0 + .27), 'dark', .01)
    k.box((x0 + 1.2, 1.05, z0 + .12), (x0 + 1.5, 1.075, z0 + .4), 'pale', .006)
    k.box((x0 + 1.22, 1.075, z0 + .14), (x0 + 1.47, 1.083, z0 + .37), 'white', .002)
    # Posts, the roof, its lit signs.
    for x, z in ((x1 - .09, z1 - .13), (x1 - .09, Z0 + .11)):
        k.box((x - .08, 1.05 if z > -20 else 0, z - .08), (x + .08, y1, z + .08), 'dark', .02)
    for x in (x0 + .08,):
        k.box((x - .08, 1.05, z1 - .21), (x + .08, y1, z1 - .05), 'dark', .02)
    k.box((x0 - .2, 2.42, Z0 - .2), (x1 + .10, 2.52, z1 + .16), 'dark', .02)
    k.box((x0 - .2, 2.52, z1 - .02), (x1 + .16, LOW + .02, z1 + .20), 'ora', .035)
    k.box((x1 - .02, 2.52, Z0 - .2), (x1 + .16, LOW + .02, z1 - .03), 'ora', .035)
    s, e = k.side('-z'), k.side('-x')
    c = (x0 + x1) / 2
    s.box(c - .82, c + .82, 2.55, 2.77, Z0 - z1 - .225, Z0 - z1 - .21, 'signw', 0)
    k.word('НАРЯДНАЯ', (c, 2.66, z1 + .232), (0, 0, 1), .2, 1.55, '#0c1116')
    c = (Z0 + z1) / 2 + .32  # clear of the beam over the board of orders
    e.box(c - .82, c + .82, 2.55, 2.77, X0 - x1 - .185, X0 - x1 - .17, 'signw', 0)
    k.word('НАРЯДНАЯ', (x1 + .192, 2.66, c), (1, 0, 0), .2, 1.55, '#0c1116')
    # Lamps in the roof: the cabin is seen by them from the far end of the room.
    for z in (-21.2, -20.2, -19.25):
        k.box((x0 + .3, 2.385, z - .09), (x1 - .3, 2.43, z - .045), 'dark', .006)
        k.box((x0 + .3, 2.385, z + .045), (x1 - .3, 2.43, z + .09), 'dark', .006)
        k.box((x0 + .32, 2.405, z - .045), (x1 - .32, 2.43, z + .045), 'warm', 0)
    # Its walls: pale boards, shelves with folders, a board with papers, screens over a narrow desk.
    for i in range(3):
        a, b = x0 + (x1 - x0) * i / 3, x0 + (x1 - x0) * (i + 1) / 3
        n.box(a - (.2 if i == 0 else -.004), b - .004, .1, 2.42, .012, .24, 'board', .008)
    n.box(x0, x1, .0, .12, -.01, .1, 'dark', .008)
    r = random.Random(11)
    for y in (1.78, 2.12):
        n.box(x0 + .02, x1 - .22, y - .03, y, -.24, .02, 'dark', .008)
        t = x0 + .08
        while t < x1 - .42:
            wd, h = r.uniform(.035, .07), r.uniform(.2, .27)
            if r.random() < .82:
                n.box(t, t + wd, y, y + h, -.2, -.02, r.choice(['ora', 'wall', 'pale', 'white', 'teal', 'upper', 'pale']), .006)
            t += wd + .004
    n.box(x0 + .62, x1 - .3, 1.12, 1.68, -.012, .02, 'cloth', .01)
    for i in range(9):
        t, y = x0 + .7 + (i % 5) * .2 + r.uniform(-.02, .02), 1.2 + (i // 5) * .24 + r.uniform(-.02, .02)
        n.box(t, t + .13, y, y + .18, -.017, -.01, r.choice(['white', 'white', 'pale', 'ora']), 0)
    n.box(x0 + .55, x1 - .3, .74, .78, -.3, .02, 'dark', .01)
    for i in range(4):
        a, b = Z0 + (z0 + .1 - Z0) * i / 4, Z0 + (z0 + .1 - Z0) * (i + 1) / 4
        w.box(a - (.2 if i == 0 else -.004), b - .004, .1, 2.42, .012, .24, 'board', .008)
    w.box(Z0, z0, .0, .12, -.01, .1, 'dark', .008)
    w.box(-21.75, -19.15, .74, .78, -.34, .02, 'dark', .012)
    for a, b in ((-21.55, -20.95), (-20.8, -20.2), (-20.05, -19.45)):
        w.box(a, b, 1.05, 1.45, -.07, -.03, 'black', .01)
        k.screen(w, a + .03, b - .03, 1.08, 1.42, -.072)
        w.box((a + b) / 2 - .04, (a + b) / 2 + .04, 1.2, 1.3, -.04, .02, 'dark', 0)
    w.box(-21.4, -20.6, .78, .8, -.28, -.1, 'black', .006)
    w.box(-20.35, -20.2, .78, .9, -.25, -.12, 'ora', .02)
    k.spot(((x0 + x1) / 2, 2.36, -20.4), ((x0 + x1) / 2 + .15, 0, -20.2), WARM, 26, angle=128, soft=.8, reach=6, air=.6)
    k.spot((x0 + .9, 2.36, -18.85), (x0 + 1.0, .4, -17.9), WARM, 15, angle=112, soft=.8, reach=6, air=.5)
    k.area((x1 + .05, 1.7, -20.4), (1, -.35, 0), 2.6, 1.2, WARM, 7, 150)


def arch(k):
    """The frame one walks through on the way in: it looks into the bags."""
    for x0, z0, x1, z1 in PLAN['arch']:
        inner = x1 if x0 < -55.4 else x0
        s = 1 if x0 < -55.4 else -1
        k.box((x0 - .03, 0, z0 - .06), (x1 + .03, .12, z1 + .06), 'dark', .03)
        k.box((x0, .12, z0), (x1, 2.32, z1), 'upper', .05)
        k.box((x0 - .006, .2, z0 - .006), (x1 + .006, .44, z1 + .006), 'hazard', 0)
        k.box((min(inner, inner + s * .012), .55, (z0 + z1) / 2 - .035), (max(inner, inner + s * .012), 2.2, (z0 + z1) / 2 + .035), 'frost', 0)
        for z in (z0 - .012, z1 + .012):
            k.box((x0 + .06, 1.2, min(z, z0)), (x1 - .06, 1.52, max(z, z1)), 'black', .004)
            k.box((x0 + .09, 1.42, min(z, z0) - .003), (x0 + .13, 1.46, max(z, z1) + .003), 'green', 0)
            k.box((x0 + .09, 1.26, min(z, z0) - .003), (x1 - .1, 1.28, max(z, z1) + .003), 'cyan', 0)
    (a, z0, _, z1), (_, _, b, _) = PLAN['arch']
    k.box((a - .04, 2.32, z0 - .05), (b + .04, 2.60, z1 + .05), 'dark', .05)
    k.box((a + .32, 2.306, (z0 + z1) / 2 - .04), (b - .32, 2.322, (z0 + z1) / 2 + .04), 'frost', 0)
    c = (a + b) / 2
    for z, f in ((z1 + .05, 1), (z0 - .05, -1)):
        k.box((c - .56, 2.375, min(z, z + f * .012)), (c + .56, 2.545, max(z, z + f * .012)), 'signw', 0)
        k.word('ДОСМОТР', (c, 2.46, z + f * .017), (0, 0, f), .14, 1.0, '#0c1116')
        for s in (-1, 1):
            x = c + s * .98
            k.box((x - .34, 2.395, min(z, z + f * .01)), (x + .34, 2.525, max(z, z + f * .01)), 'hazard', 0)
    for x in (a + .5, b - .5):
        k.tube((x, 2.55, (z0 + z1) / 2), (x, 3.62, (z0 + z1) / 2), .03, 'steel', n=8, caps=False)


def desk(k):
    """The guard's desk: a slab with a leaning screen, its back to who comes in."""
    x0, z0, x1, z1 = PLAN['desk']
    k.box((x0 + .05, 0, z0 + .06), (x1 - .05, .12, z1 - .04), 'dark', .02)
    k.box((x0, .12, z0), (x1, .86, z0 + .09), 'ora', .03)
    k.box((x0 + .1, .3, z0 - .008), (x1 - .1, .36, z0 + .02), 'dark', .004)
    k.box((x0 + .03, .12, z0 + .1), (x1 - .03, .84, z1 - .02), 'upper', .03)
    k.box((x0 - .02, .86, z0 - .02), (x1 + .02, .92, z1 + .02), 'dark', .015)
    k.obox(((x0 + x1) / 2, 1.0, z0 + .12), (x1 - x0 - .1, .26, .04), 'dark', rx=.5, cut=.012)
    k.obox(((x0 + x1) / 2, 1.004, z0 + .143), (x1 - x0 - .2, .2, .012), 'cyan', rx=.5, cut=0)
    k.box((x0 + .05, .925, z1 - .16), (x0 + .4, .94, z1 - .04), 'black', .004)


def green(k):
    """Two beds of herbs under their own lamps, a dark steel tray with a lit foot. The herbs are the place's own (src/depot.mjs)."""
    for x0, z0, x1, z1 in PLAN['beds']:
        k.box((x0 + .07, 0, z0 + .07), (x1 - .07, .1, z1 - .07), 'dark', 0)
        k.box((x0 + .03, .085, z0 + .03), (x1 - .03, .1, z1 - .03), 'dim', 0)
        n = 3
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n + .008, x0 + (x1 - x0) * (i + 1) / n - .008
            k.box((a, .1, z0), (b, .48, z0 + .06), 'upper', .025)
            k.box((a, .1, z1 - .06), (b, .48, z1), 'upper', .025)
        for x in (x0, x1 - .06):
            k.box((x, .1, z0 + .062), (x + .06, .48, z1 - .062), 'upper', .025)
        for p, q in (((x0 - .02, z0 - .02), (x1 + .02, z0 + .11)), ((x0 - .02, z1 - .11), (x1 + .02, z1 + .02)), ((x0 - .02, z0 + .112), (x0 + .11, z1 - .112)), ((x1 - .11, z0 + .112), (x1 + .02, z1 - .112))):
            k.box((p[0], .48, p[1]), (q[0], .58, q[1]), 'ora', .02)
        k.box((x0 + .1, .5, z0 + .1), (x1 - .1, .53, z1 - .1), 'rubber', 0)
        # Two dark hoods over them, the light deep between their sides.
        z = (z0 + z1) / 2
        for x in ((x0 * 3 + x1) / 4, (x0 + x1 * 3) / 4):
            k.box((x - .52, 2.76, z - .11), (x + .52, 2.82, z + .11), 'dark', .02)
            for q in (-1, 1):
                k.obox((x, 2.705, z + q * .125), (1.04, .15, .018), 'dark', rx=-q * .28, cut=.004)
                k.box((x + q * .52 - .012, 2.63, z - .13), (x + q * .52 + .012, 2.78, z + .13), 'upper', .006)
                k.tube((x + q * .34, 2.82, z), (x + q * .34, 4.6, z), .010, 'dark', n=6, caps=False)
            k.box((x - .46, 2.74, z - .05), (x + .46, 2.762, z + .05), 'cold', 0)
            k.spot((x, 2.72, z), (x, .5, z), 0xe6f2ff, 16, angle=62, soft=.6, reach=4.5, air=.5, radius=.05)


def bench(k):
    """One long bench before the lit field: who waits is a dark figure on it."""
    x0, z0, x1, z1 = PLAN['bench']
    k.box((x0 + .1, 0, z0 + .15), (x1 - .06, .1, z1 - .15), 'dark', .01)
    k.box((x0 + .14, .1, z0 + .2), (x1 - .1, .36, z1 - .2), 'dark', .02)
    k.box((x0 + .01, .34, z0), (x1, .39, z1), 'steel', .012)
    n = 3
    for i in range(n):
        a, b = z0 + (z1 - z0) * i / n + .012, z0 + (z1 - z0) * (i + 1) / n - .012
        k.box((x0 + .02, .39, a), (x1 - .01, .46, b), 'cloth', .03)
    k.box((x0 + .004, .345, z0 + .04), (x0 + .012, .375, z1 - .04), 'amber', 0)


# ---- the floor

def floor(k):
    k.box((X0 - .3, -.3, Z0 - .3), (X1 + .3, -.055, Z1 + .3), 'dark', 0, dens=2)
    c = sum(PLAN['doors']['hall']) / 2
    xs = [X0 + (X1 - X0) * i / 7 for i in range(8)]
    zs = [Z0, Z0 + 2.7, c - 1.62, c + 1.62, c + 3.8, Z1]
    for i in range(7):
        for j in range(5):
            a, b, u, v = xs[i] - (.26 if i == 0 else 0), zs[j] - (.26 if j == 0 else 0), xs[i + 1] + (.26 if i == 6 else -.010), zs[j + 1] + (.26 if j == 4 else -.010)
            k.box((a, -.05, b), (u, 0, v), 'field' if i > 4 and j == 2 else 'plate', 0)
    # Rails let into the floor lead to the portal; dark arrows on the paint between them.
    for z in (c - 1.74, c + 1.64):
        k.box((-53.2, -.004, z), (X1, .003, z + .10), 'steel', 0, faces=4)
    for z in (c - 1.55, c + 1.55 - .2):
        k.box((-52.3, -.004, z), (X1 + .1, .002, z + .2), 'hazard', 0, faces=4)
    for x in (-51.5, -50.6, -49.7):
        for q in (-1, 1):
            k.obox((x, 0, c + q * .62), (.86, .006, .15), 'dark', ry=q * .72, cut=0)
    for x in (-53.1, -51.95, -50.8):
        for z in (c - 1.98, c + 1.86):
            k.box((x - .1, -.01, z), (x + .1, .012, z + .12), 'steel', .004)
            k.box((x - .06, .010, z + .035), (x + .06, .018, z + .085), 'cyan', 0)
    # Warm marks at the other doors.
    for (a, b), z, s in ((PLAN['doors']['canteen'], Z0, 1), (PLAN['doors']['lock'], Z1, -1)):
        for x in (a - .12, b + .12):
            k.box((x - .1, -.01, z + s * .62 - .06), (x + .1, .012, z + s * .62 + .06), 'steel', .004)
            k.box((x - .06, .010, z + s * .62 - .025), (x + .06, .018, z + s * .62 + .025), 'amber', 0)
    a, b = PLAN['doors']['lockers']
    for z in (a - .12, b + .12):
        k.box((X0 + .56, -.01, z - .1), (X0 + .68, .012, z + .1), 'steel', .004)
        k.box((X0 + .595, .010, z - .06), (X0 + .645, .018, z + .06), 'amber', 0)
    # A grate in the corner under the pipes.
    k.box((-49.6, -.02, -10.3), (-48.6, .005, -9.25), 'grate', 0)
    k.box((-49.3, -.028, -10.1), (-48.9, -.02, -9.5), 'amber', 0)


# ---- over the heads

def above(k):
    n, s, w, e = (k.side(q) for q in ('-z', '+z', '-x', '+x'))
    k.ring(n, X0 + RING, X1 + .2)
    k.ring(s, X0 + RING, X1 + .2)
    k.ring(w, Z0 - .2, Z1 + .2)
    k.box((X0 - .2, LOW + .12, Z0 - .2), (X0 + RING, LOW + .5, Z0 + RING), 'dark', 0)
    k.box((X0 - .2, LOW + .12, Z1 - RING), (X0 + RING, LOW + .5, Z1 + .2), 'dark', 0)
    # The walls over it: tall panels between ribs, mains that climb.
    for v, a, b, gap in ((n, X0, X1, (-57.65, -53.15)), (s, X0, X1, None), (w, Z0, Z1, None), (e, Z0, Z1, None)):
        v.box(a - .3, b + .3, LOW, TOP + .1, .24, .28, 'dark', 0)
        m = round((b - a) / 1.7)
        for i in range(m):
            p, q = a + (b - a) * i / m + .02, a + (b - a) * (i + 1) / m - .02
            if gap and gap[0] < q and p < gap[1]:
                # Round the fans the wall is one dark sheet.
                v.box(p - .04, q + .04, LOW + .1, 3.52, .06, .22, 'upper', .02)
                v.box(p - .04, q + .04, 5.24, TOP, .06, .22, 'upper', .02)
                continue
            v.box(p, q, 3.4, 4.32, .06, .22, 'upper' if i % 3 else 'wall', .04)
            v.box(p, q, 4.36, TOP, .06, .22, 'upper', .04)
        for i in range(m + 1):
            t = a + (b - a) * i / m
            if not gap or not gap[0] + .3 < t < gap[1] - .3:
                v.box(t - .09, t + .09, 3.3, TOP, -.05, .2, 'dark', .02)
    # The deck: beams both ways, panes of cold light behind the pipes.
    k.box((X0 - .3, TOP, Z0 - .3), (X1 + .3, TOP + .15, Z1 + .3), 'dark', 0, dens=5)
    c = sum(PLAN['doors']['hall']) / 2
    for x in FRAMES:
        # The last one lets the tanks through.
        for z0, z1 in (((Z0 + 1.35, c - 1.12), (c + 1.12, Z1 - 1.35)) if x == FRAMES[-1] else ((Z0 + 1.35, Z1 - 1.35),)):
            k.box((x - .05, 3.68, z0), (x + .05, 4.0, z1), 'dark', 0, dens=10)
            for y in (3.62, 3.99):
                k.box((x - .15, y, z0), (x + .15, y + .06, z1), 'dark', .012, dens=12)
        for z in (Z0 + 1.9, Z0 + 3.4, (Z0 + Z1) / 2 - .9, (Z0 + Z1) / 2 + .9, Z1 - 3.4, Z1 - 1.9):
            if x != FRAMES[-1] or abs(z - c) > 1.2:
                k.box((x - .14, 3.68, z - .02), (x + .14, 3.99, z + .02), 'dark', 0, dens=10)
        for z, q in ((Z0 + 1.62, 1), (Z1 - 1.62, -1)):
            k.obox((x, 3.42, z + q * .2), (.16, .95, .12), 'dark', rx=q * .78, cut=.02)
        k.box((x - .03, 3.606, Z0 + 5.2), (x + .03, 3.622, Z0 + 5.32), 'red', 0)
        k.box((x - .03, 3.606, Z1 - 4.4), (x + .03, 3.622, Z1 - 4.28), 'red', 0)
    for z in (-19.0, -16.4, -13.9, -11.6):
        k.box((X0 - .2, 4.78, z - .09), (X1 + .2, 5.02, z + .09), 'dark', .015, dens=9)
    for x0, z0, x1, z1 in PLAN['panes']:
        k.box((x0, TOP - .05, z0), (x1, TOP - .035, z1), 'dim', 0)
        for x in (x0 - .05, x1):
            k.box((x, TOP - .14, z0 - .05), (x + .05, TOP, z1 + .05), 'dark', .008)
        for z in (z0 - .05, z1):
            k.box((x0, TOP - .14, z), (x1, TOP, z + .05), 'dark', .008)
        for i in range(1, 6):
            x = x0 + (x1 - x0) * i / 6
            k.box((x - .02, TOP - .10, z0), (x + .02, TOP - .06, z1), 'dark', 0)
        k.box((x0, TOP - .12, (z0 + z1) / 2 - .03), (x1, TOP - .06, (z0 + z1) / 2 + .03), 'dark', 0)
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        k.beam((x0 - .3, 1.2, z0 - .3, x1 + .3, TOP - .1, z1 + .3), 0xa8cfff, .020, soft=.4, foot=1.2)
        k.lamp((cx, 4.4, cz), 0xa8cfff, 9, 8)
    # Mains from the west wall to the hall, over the frames.
    y = 4.05
    a, b = X0 - .3, X1 + .3
    for z, r, m, ring in ((-20.05, .13, 'pale', 'dark'), (-19.68, .08, 'ora', 'dark'), (-18.35, .30, 'steel', 'dark'), (-17.72, .09, 'pale', 'dark'), (-13.0, .10, 'steel', 'ora'), (-12.72, .06, 'ora', 'dark'), (-12.25, .24, 'upper', 'ora'), (-10.9, .13, 'pale', 'dark')):
        k.run((a, y + r + .01, z), (b, y + r + .01, z), r, m, 2.3 if r < .2 else 1.7, ring, n=20 if r > .2 else 12)
    # Two that bend down to the tanks over the portal.
    c = sum(PLAN['doors']['hall']) / 2
    for z in (c - .56, c + .56):
        k.run((a, 4.36, z), (X1 - 2.5, 4.36, z), .17, 'steel', 1.9, 'ora', n=16)
        k.elbow((X1 - 2.5, 4.36, z), .17, 'steel', 16)
        k.tube((X1 - 2.5, 4.36, z), (X1 - 2.5, 3.86, z), .17, 'steel', n=16, caps=False)
        k.elbow((X1 - 2.5, 3.86, z), .17, 'steel', 16)
        k.tube((X1 - 2.5, 3.86, z), (X1 - 1.8, 3.86, z), .17, 'steel', n=16, caps=False)
        k.tube((X1 - 2.1, 3.86, z), (X1 - 1.98, 3.86, z), .23, 'dark', n=16)
    k.tray('x', -17.1, X0 - .2, X1 + .2, 4.06, .22, 6)
    k.tray('x', -11.45, X0 - .2, X1 + .2, 4.06, .16, 4)
    # Across them, higher.
    for x, r, m in ((-61.0, .16, 'steel'), (-58.95, .09, 'ora'), (-55.7, .22, 'upper'), (-55.2, .07, 'pale'), (-52.0, .12, 'steel'), (-51.6, .08, 'pale')):
        k.run((x, 4.62 + r * .4, Z0 - .2), (x, 4.62 + r * .4, Z1 + .2), r, m, 2.2, 'dark', n=16 if r > .15 else 10)
    # A duct along the middle with grilles under it.
    k.box((-57.0, 4.30, Z0 + 1.3), (-56.2, 4.56, Z1 - 1.3), 'wall', .03, dens=9)
    for i in range(6):
        z = Z0 + 2.2 + i * 1.8
        k.box((-57.03, 4.28, z - .04), (-56.17, 4.58, z + .04), 'dark', 0)
        k.box((-56.85, 4.288, z + .5), (-56.35, 4.302, z + 1.2), 'black', 0)
    # Small lights among them.
    r = random.Random(23)
    for i in range(26):
        x, z, y = r.uniform(X0 + 1.7, X1 - 2.0), r.uniform(Z0 + 1.8, Z1 - 1.8), r.choice([4.0, 4.7, 5.05])
        k.box((x - .02, y, z - .02), (x + .02, y + .03, z + .02), r.choice(['red', 'cyan', 'red', 'amber']), 0)
    k.jet((X1 - 1.3, 3.35, -18.9), (-.6, 1.5, .3), .07, .5, (.20, .30, .36), .9, speed=.8)
    k.jet((-49.1, .05, -9.75), (-.35, 2.5, -.2), .14, .6, (.30, .24, .18), 1.0, speed=.8)
    k.jet((-60.2, 3.1, -11.2), (.4, 1.3, -.5), .07, .5, (.24, .27, .30), .8, speed=.8)


FANS = ((-56.75, 4.38), (-54.05, 4.38))


def fans(k):
    """Two slow fans high on the north wall, daylight lamps behind them: the pipes before them get a bright edge."""
    n = k.side('-z')
    for x, y in FANS:
        z = Z0 - .04
        k.tube((x, y, z - .16), (x, y, z - .14), .74, 'back', n=32)
        for q in range(16):
            a = math.tau * q / 16
            k.obox((x + math.sin(a) * .80, y + math.cos(a) * .80, z + .02), (.325, .12, .34), 'dark', rz=-a, cut=.02)
        for a in (0, math.pi / 2):
            k.obox((x, y, z + .02), (1.5, .035, .03), 'dark', rz=a + math.pi / 4, cut=0)
        k.tube((x, y, z - .05), (x, y, z + .10), .13, 'dark', n=16)
        k.area((x, y, z + .3), (0, -.25, 1), 1.2, 1.2, 0x9cc8ff, 34, 150)
        k.beam((x - .7, 2.9, Z0 + .3, x + .7, y + .6, Z0 + 3.4), 0xa8cfff, .026, slant=(0, .9), soft=.45, foot=1.0, blades=5, speed=.7)


def blades(k, i):
    """What turns in the fan: a room of its own."""
    me = len(k.rooms)
    x, y = FANS[i]
    z = Z0 - .09
    k.room(f'fan{i + 1}', 14, sun=0, eyes=k.rooms[0]['eyes'])
    for q in range(5):
        a = math.tau * q / 5
        k.obox((x + math.sin(a) * .40, y + math.cos(a) * .40, z), (.24, .62, .012), 'dark', rz=-a, ry=.35, cut=0)
    k.tube((x, y, z - .04), (x, y, z + .05), .12, 'upper', n=16)
    k.rooms[me]['moving'] = True
    k.moving.append({'room': me, 'kind': 'spin', 'at': [x, y, z], 'axis': [0, 0, 1], 'speed': .7 if i else -.55})


def lamps(k):
    """Patches of light where one goes and stops; between them the floor stays dark."""
    n, s, w = (k.side(q) for q in ('-z', '+z', '-x'))
    a, b = PLAN['doors']['canteen']
    k.down(n, (a + b) / 2, -1.0, WARM, 24, 'warm')
    k.down(n, -59.6, -1.05, COLD, 18, 'cold')
    k.down(n, -51.2, -1.05, WARM, 20, 'warm')
    k.down(n, -49.3, -1.05, COLD, 9, 'cold')
    a, b = PLAN['doors']['lock']
    k.down(s, (a + b) / 2, -1.0, COLD, 22, 'cold')
    k.down(s, -58.8, -1.0, COLD, 16, 'cold')
    k.down(s, -51.2, -1.0, WARM, 12, 'warm')
    a, b = PLAN['doors']['lockers']
    k.down(w, (a + b) / 2, -1.0, COLD, 18, 'cold')
    k.down(w, -11.6, -1.1, WARM, 26, 'warm')
    # The middle: two shaded lamps on the frames, cold and weak.
    for x, z in ((-57.07, -16.6), (-53.82, -17.6), (-53.82, -11.4)):
        k.box((x - .2, 3.42, z - .2), (x + .2, 3.62, z + .2), 'dark', .04)
        k.box((x - .14, 3.408, z - .14), (x + .14, 3.422, z + .14), 'cold', 0)
        k.spot((x, 3.38, z), (x, 0, z), COLD, 24, angle=92, soft=.9, reach=7, air=.35)


def main():
    k = Hard('lobby', 17, ROOM)
    near = [(X1 + 1.8, 1.65, -15.0), (X1 + 3.5, 1.65, -15.4), (X1 + 3.5, 1.65, -14.4), (X0 - 1.6, 1.65, -15.0), (-55.4, 1.65, Z0 - 1.7), (-55.4, 1.65, Z1 + 1.6), (-55.0, 1.65, Z1 + .6)]
    walk = grid(ROOM, 1.25, (1.65,), .32) + grid(ROOM, 3.0, (.95,), .5) + near
    k.room('lobby', 54, sun=0, eyes=walk)
    floor(k)
    walls(k)
    portal(k)
    cabin(k)
    arch(k)
    desk(k)
    green(k)
    bench(k)
    lamps(k)
    k.specks(ROOM, PLAN['beds'] + [PLAN['counter'], PLAN['desk'], PLAN['parcels'][:1] + PLAN['parcels'][2:4] + PLAN['parcels'][5:]])
    for x, z in ((-61.2, -20.2), (-49.4, -20.4), (-60.4, -10.2), (-52.9, -9.9), (-48.95, -11.2), (-48.95, -12.1)):
        k.probe((x + .05, 1.35, z + .05))
    k.room('over', 22, sun=0, eyes=walk)
    above(k)
    fans(k)
    blades(k, 0)
    blades(k, 1)
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(2048, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
