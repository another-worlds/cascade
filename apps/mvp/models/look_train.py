"""The second look of variant A: a dense train that hangs on the same rail.

Alex on the first look (24.12): too much unused volume, a moving platform with
an empty middle, everything that holds it is thin. So the hall of 12 m becomes
two narrow saloons with a working core between them, a second deck over them
and the city's freight under the floor. After the wagon of Lorville: thick
yellow frames every 3 m, windows in deep niches, the ceiling at 2.45 m.

The section, x along the way, z across, y 0 the main deck:

      8.9    ==== the rail is a deep girder, the hull closes round it ====
      7.0      /-- shoulder --\\ rail /-- shoulder --\\
      5.25    / upper deck      core      upper deck  \\
      2.95   |------------------------------------------|
      2.45   | saloon 2.9 m |  core 5.4 m  | saloon 2.9 |   walls 0.46 m
      0      |------------------------------------------|
     -2.3     \\  containers  |  keel  |  containers    /

In the core, from bow to bow: the guard, freight behind a mesh, stairs with
the post's lockers on both sides, tea, stairs again, the drive behind glass.
"""
import math
import random

import numpy as np

from city import City
from look_parts import BAYS, BOGIES, FIRE, GOLD, RIBS, WARMW, Extra, light_word, quad2, seat_row, wall_at
from look_raft import Outside, bogie

IN, OUT, CORE = 5.62, 6.08, 2.74     # the saloon's wall, the skin, the half of the core
H, UP, TOP = 2.45, 2.95, 5.25        # the ceiling, the upper deck, its ceiling
KNEE, HEAD = (5.55, 3.75), (4.15, 5.25)   # (z, y): the upper wall leans in from here to here
SLANT = math.hypot(KNEE[0] - HEAD[0], HEAD[1] - KNEE[1])
DOOR, DH, UDH = 1.05, 2.12, 1.98     # half a door, how high it is, the upper one
BLOCK = 3.4                          # half a block of the core; between two blocks one crosses the train
BULK = 5.85                          # the walls across the saloons, on both sides of the tea
PORTAL = 1.35                        # the yellow frames stand so far from the middle of a door
FREIGHT = ('mustard', 'teal', 'rust', 'pale', 'slate', 'teal', 'mustard', 'rust', 'slate', 'pale', 'rust', 'teal')
CASES = ('teal', 'mustard', 'wall', 'rust', 'slate', 'pale')


def pierced(k, w, t0, t1, y0, y1, holes, d0, d1, mat, cut=.2, rim=None, rd=(-.02, .04)):
    """A thick wall with openings whose corners are cut. holes: (t0, t1, y0, y1); a hole that starts at the wall's foot is a doorway."""
    a = t0
    for p, q, u, v in sorted(holes):
        if p > a + .01:
            w.box(a, p, y0, y1, d0, d1, mat, .02)
        door = u <= y0 + .01
        if not door:
            w.box(p, q, y0, u, d0, d1, mat, .02)
        if v < y1 - .01:
            w.box(p, q, v, y1, d0, d1, mat, .02)
        n = cut * .7071
        C = [((p, v - cut), (p + cut, v), (-1, 1)), ((q - cut, v), (q, v - cut), (1, 1))]
        if not door:
            C += [((p, u + cut), (p + cut, u), (-1, -1)), ((q - cut, u), (q, u + cut), (1, -1))]
        for A, B, (e, f) in C:
            o = np.array((e, f)) * .7071 * n / 2
            w.slab(np.array(A) + o, np.array(B) + o, n, d0 + .004, d1 - .004, mat, 0)
        if rim:
            P = [(p, u if door else u + cut), (p, v - cut), (p + cut, v), (q - cut, v), (q, v - cut), (q, u if door else u + cut)]
            if not door:
                P += [(q - cut, u), (p + cut, u), P[0]]
            for A, B in zip(P, P[1:]):
                w.slab(A, B, .06, d0 + rd[0], d0 + rd[1], rim, .008, more=.02)
        a = q
    if t1 > a + .01:
        w.box(a, t1, y0, y1, d0, d1, mat, .02)


def panes(x, w, holes, d):
    for p, q, u, v in holes:
        x.pane(w.p(p, u, d), w.p(q, u, d), w.p(q, v, d), w.p(p, v, d))


def lights(c):
    """The windows of a bay, two on each side of its door."""
    return [(c + s * e - .55, c + s * e + .55, 1.02, 1.98) for s in (-1, 1) for e in (2.2, 3.5)]


def hoop(k, x, s, wide=.34, deep=.24, mat='mustard', foot=True):
    """A frame with cut corners across a saloon, as thick as a man's shoulder; a small lamp at its foot."""
    P = [(IN, 0), (IN, H - .62), (IN - .62, H), (CORE + .50, H), (CORE, H - .50), (CORE, 0)]
    for (z0, y0), (z1, y1) in zip(P, P[1:]):
        p, q = np.array((x, y0, s * z0)), np.array((x, y1, s * z1))
        A = (q - p) / np.linalg.norm(q - p)
        n = np.cross(A, (1, 0, 0))
        n = n if n @ (np.array((x, 1.2, s * 4.0)) - (p + q) / 2) > 0 else -n
        c = n * deep / 2
        k.bar(p + c, q + c, wide, deep, mat, up=n, cut=.03, more=.07)
        k.bar(p + n * (deep + .008), q + n * (deep + .008), wide * .42, .022, 'dark', up=n, cut=.004, more=-.05)
        for o in (-1, 1):
            k.bar(p + n * (deep * .55) + (o * wide * .52, 0, 0), q + n * (deep * .55) + (o * wide * .52, 0, 0), .02, deep * .5, 'sand', up=n, cut=.004, more=-.03)
    if foot:
        for z, n in ((IN - deep, -1), (CORE + deep, 1)):
            k.box((x - wide / 2 - .03, 0, s * (z - .04 * n)), (x + wide / 2 + .03, .30, s * (z + n * .05)), 'dark', .02)
            k.box((x - .07, .17, s * (z + n * .045)), (x + .07, .22, s * (z + n * .062)), 'amber', 0)
            k.spot((x, .2, s * (z + n * .12)), (x, 0, s * (z + n * .7)), FIRE, .9, angle=150, soft=.9, radius=.08, air=0)


def floor(k):
    """Plates, a ribbed lane between two yellow lines; where it is open one sees the freight under one's feet."""
    f = k.ground(0)
    for s in (-1, 1):
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            xs = [a, c - PORTAL, c + PORTAL, b]
            for i, (p, q) in enumerate(zip(xs, xs[1:])):
                Z = sorted((s * (CORE - .02), s * 3.32)), sorted((s * 4.48, s * IN))
                for z0, z1 in Z:
                    k.plates([p, (p + q) / 2, q], [z0, z1], mat='teal' if i == 1 else 'plate')
                l0, l1 = sorted((s * 3.38, s * 4.42))
                if i == 1:
                    k.plates([p, q], [l0, l1], mat='dark')
                    for j in range(11):
                        k.box((p + .12, .0, l0 + .06 + j * .088), (q - .12, .012, l0 + .10 + j * .088), 'plate', 0)
                else:
                    k.grating(p + .04, l0, q - .04, l1, 0, 'dark')
                    k.box((p + .3, -.60, s * 3.36), (q - .3, -.56, s * 3.42), 'cold', 0)
                for z in (3.35, 4.45):
                    k.box((p + .01, -.05, s * z - .035), (q - .01, .004, s * z + .035), 'mustard', .004)
        for c in BAYS:
            # Across the train, from door to door.
            g = k.ground(0, '-z' if s < 0 else '+z')
            t = c if s < 0 else -c
            k.word(g, t, 4.62, .30, 'ДВЕРИ', 'ink')
            for j in range(2):
                k.chevron(g, t, 5.10 + j * .22, .20, 'mustard')
            for u in (-.95, .95):
                k.stripe(g, t + u - .025, t + u + .025, 2.6, 5.5, 'ink')
            k.word(g, t, 2.75, .42, str(BAYS.index(c) + 1), 'ink')
    for c in BAYS:
        k.plates([c - 1.1, c, c + 1.1], [-CORE + .02, -.8, .8, CORE - .02])
        for z in (-1.6, 1.6):
            k.hatch(f, c - .95, c + .95, -z - .10, -z + .10, 'ink', .24)
    for z0, z1 in ((-IN, -4.5), (-3.3, 3.3), (4.5, IN)):
        k.box((-27, -.42, z0), (27, -.075, z1), 'dark', .01)
    for c in BAYS:
        for s in (-1, 1):
            k.box((c - PORTAL, -.42, s * 3.3), (c + PORTAL, -.075, s * 4.5), 'dark', .01)


def walls(k, x):
    """The saloon's walls: seats under windows in deep niches, a rack over them; the doors stand between two frames."""
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * IN), (1, 0, 0), (0, 0, s))
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            holes = lights(c)
            pierced(k, w, a, b, 0, H, holes + [(c - DOOR, c + DOOR, 0, DH)], .0, .13, 'wall', .22, 'dark')
            panes(x, w, holes, .30)
            for e in (-1, 1):
                p, q = sorted((c + e * 1.60, c + e * 4.10))
                seat_row(k, s * IN, -s, p, q, 5)
                k.box((p, .02, s * (IN - .05)), (q, .10, s * IN), 'dark', .01)
                # The rack: two rails, a mesh, what people carry.
                w.box(p, q, 2.06, 2.10, -.40, .0, 'dark', .01)
                w.tube((p, 2.14, -.41), (q, 2.14, -.41), .022, 'mustard', n=9)
                for t in (p + .05, (p + q) / 2, q - .05):
                    w.box(t - .02, t + .02, 2.0, 2.44, -.40, -.37, 'dark', .005)
                t = p + .12
                while t < q - .5:
                    l, h = k.r.uniform(.32, .62), k.r.uniform(.17, .29)
                    if k.r.random() < .72:
                        w.box(t, t + l, 2.10, 2.10 + h, -.36, -.06, k.r.choice(CASES), .03)
                        w.box(t + l * .3, t + l * .7, 2.10 + h * .55, 2.10 + h * .68, -.375, -.355, 'dark', .004)
                    t += l + k.r.uniform(.06, .3)
                # A line of light under the rack washes the window's head.
                w.box(p + .1, q - .1, 2.035, 2.06, -.10, -.04, 'warm', 0)
                k.area(w.p((p + q) / 2, 2.02, -.12), (0, -1, -.35 * s), q - p - .3, .06, WARMW, 2.4)
                # By the door: a plate with the button, a pole.
                t = c + e * 1.17
                w.box(t - .085, t + .085, 1.02, 1.42, -.05, .02, 'dark', .015)
                w.box(t - .045, t + .045, 1.08, 1.17, -.066, -.045, 'amber', 0)
                w.box(t - .045, t + .045, 1.26, 1.35, -.060, -.045, 'steel', .008)
                k.tube((c + e * .80, 0, s * (IN - .62)), (c + e * .80, H, s * (IN - .62)), .021, 'mustard', n=10)
            for e in (-1, 1):
                if abs(abs(c + e * PORTAL) - BULK) > .01:
                    hoop(k, c + e * PORTAL, s)
            # Over the door: its number, the lamp that blinks when it shuts.
            w.box(c - .55, c + .55, 2.17, 2.36, -.07, .02, 'soot', .015)
            light_word(k, w, c, 2.21, .11, f'ДВЕРЬ {BAYS.index(c) + 1}', 'warm', -.075)
        for r in RIBS[1:-1]:
            hoop(k, r, s, .52, .20, 'dark')
        hoop(k, -27, s, .5, .24, 'mustard')
        hoop(k, 27, s, .5, .24, 'mustard')
        for e in (-1, 1):
            bulkhead(k, e * BULK, s)


def bulkhead(k, x, s):
    """A wall across the saloon, half a metre thick, with a doorway for one: what ends the view, as the end of the car does in Lorville."""
    a, b = 3.10, 4.66
    for e in (-1, 1):
        # Two faces: each is drawn from its own side, so that words are read from both.
        w = wall_at(k, (x + e * .24, 0, 0), (0, 0, 1), (-e, 0, 0))
        t0, t1 = sorted((s * CORE, s * IN))
        p, q = sorted((s * a, s * b))
        pierced(k, w, t0, t1, 0, H, [(p, q, 0, 2.10)], .0, .24, 'wall', .34, 'mustard', (-.05, .10))
        m, side = (p + q) / 2, sorted((s * (b + .08), s * IN))
        w.box(p + .1, q - .1, 2.16, 2.40, -.08, .02, 'soot', .02)
        light_word(k, w, m, 2.21, .13, 'ЧАЙНАЯ' if e * x < 0 else ('САЛОН 1' if x < 0 else 'САЛОН 3'), 'amber', -.09)
        # On the wide side a panel with a bottle, a handle and a lamp.
        w.box(side[0] + .06, side[1] - .10, .25, 2.05, -.05, .02, 'slate', .03)
        w.tube(((side[0] + side[1]) / 2, .45, -.13), ((side[0] + side[1]) / 2, .98, -.13), .075, 'orange', n=16)
        w.box(side[0] + .2, side[1] - .3, 1.25, 1.75, -.075, -.045, 'soot', .01)
        for j, c in enumerate(('amber', 'cyan', 'amber')):
            w.box(side[0] + .26, side[0] + .44 + j * .1, 1.34 + j * .12, 1.38 + j * .12, -.085, -.07, c, 0)
        w.box(p + .15, q - .15, 2.075, 2.095, .05, .12, 'warm', 0)
        k.area(w.p(m, 2.06, .05), (0, -1, 0), 1.2, .1, GOLD, 1.2)


def leaves(k, x, s):
    """The leaves of one side's doors, shut: a room of their own, so the page may open that side at a stop."""
    for y0, high in ((0, DH), (UP, UDH)):
        w = wall_at(k, (0, y0, s * IN), (1, 0, 0), (0, 0, s))
        half = DOOR if not y0 else .9
        for c in BAYS:
            for e in (-1, 1):
                p, q = sorted((c + e * .012, c + e * half))
                pierced(k, w, p, q, .02, high - .02, [(p + .14, q - .14, .95, high - .28)], .20, .29, 'slate', .13, 'dark', (-.012, .02))
                w.box(p + .10, q - .10, .80, .86, .188, .2, 'signal', 0)
                k.hatch(w, p + .06, q - .06, .12, .42, 'mustard', .30, .194, lean=e)
                W = Outside(w)
                k.hatch(W, p + .06, q - .06, .12, .42, 'mustard', .30, -.296, lean=e)
                x.pane(w.p(p + .14, .95, .25), w.p(q - .14, .95, .25), w.p(q - .14, high - .28, .25), w.p(p + .14, high - .28, .25), room='shut+' if s > 0 else 'shut-')


def ceiling(k):
    """Low: calm panels at the sides, over the lane an open channel with the mains, a square lamp between every two frames."""
    for s in (-1, 1):
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            for p, q in ((a + .26, c - PORTAL - .17), (c - PORTAL + .17, c + PORTAL - .17), (c + PORTAL + .17, b - .26)):
                m = (p + q) / 2
                for z0, z1 in ((CORE + .02, 3.34), (4.46, IN - .02)):
                    k.box((p, H - .05, s * z0), (m - .01, H + .02, s * z1), 'pale', .015)
                    k.box((m + .01, H - .05, s * z0), (q, H + .02, s * z1), 'pale', .015)
                for z in (3.38, 4.42):
                    k.box((p - .1, H - .10, s * (z - .035)), (q + .1, H + .12, s * (z + .035)), 'dark', .01)
                # The lamp hangs in the channel.
                k.box((m - .52, H - .14, s * 3.62), (m + .52, H + .02, s * 4.18), 'dark', .03)
                for o in (-.25, .25):
                    k.box((m + o - .20, H - .155, s * 3.70), (m + o + .20, H - .13, s * 4.10), 'cold' if p != c - PORTAL + .17 else 'warm', 0)
                k.spot((m, H - .18, s * 3.9), (m, 0, s * 3.9), 0xe6eef2 if p != c - PORTAL + .17 else GOLD, 11, angle=128, soft=.9, radius=.2, air=.35)
        for z, y, r, m in ((3.52, H + .17, .055, 'rust'), (3.66, H + .19, .035, 'mustard'), (3.76, H + .19, .03, 'rubber'), (4.02, H + .16, .07, 'steel'), (4.2, H + .18, .04, 'rust'), (4.31, H + .18, .025, 'rubber')):
            k.tube((-27, y, s * z), (27, y, s * z), r, m, n=9, caps=False)
        k.box((-27, H + .29, s * 3.36), (27, H + .31, s * 4.44), 'soot', 0)
        for i in range(18):
            # What the pale floor and the people throw back up; the page's lamps do not know of it.
            k.area((-25.5 + i * 3, 1.5, s * 4.0), (0, 1, 0), 2.6, 2.4, 0xffe6c8, 2.6)
    for c in BAYS:
        # Over the passage between two blocks: a pale ceiling, two lines of light, the number of the door it leads to.
        for z0, z1 in ((-CORE, -.83), (-.80, .80), (.83, CORE)):
            k.box((c - 1.09, H - .04, z0 + .02), (c + 1.09, H + .04, z1 - .02), 'pale', .015)
        for e in (-1, 1):
            k.box((c + e * .98 - .05, H - .10, -2.2), (c + e * .98 + .05, H - .03, 2.2), 'dark', .01)
            k.box((c + e * .96 - .03, H - .115, -2.1), (c + e * .96 + .03, H - .10, 2.1), 'warm', 0)
        k.area((c, H - .14, 0), (0, -1, 0), 1.9, 4.0, GOLD, 8)
        k.area((c, 1.4, 0), (0, 1, 0), 1.8, 4.2, 0xffe6c8, 1.6)
        for s in (-1, 1):
            k.box((c - 1.1, H - .20, s * CORE - .08), (c + 1.1, H + .02, s * CORE + .08), 'mustard', .02)


# ---- the core

def face(k, s):
    """The core's side as seen from a saloon."""
    return wall_at(k, (0, 0, s * CORE), (1, 0, 0), (0, 0, -s))


def corners(k, x0, x1, name, mat='amber'):
    """What every block has: posts at its ends, a plinth, a lintel with its name lit on both sides."""
    for s in (-1, 1):
        w = face(k, s)
        for a, b in ((x0, x0 + .16), (x1 - .16, x1)):
            w.box(a, b, 0, H, -.0, .22, 'dark', .03)
        w.box(x0, x1, 0, .16, -.03, .10, 'dark', .02)
        w.box(x0, x1, 2.16, H, -.05, .22, 'dark', .02)
        w.box(x0 + .2, x1 - .2, 2.125, 2.16, -.075, -.02, 'mustard', .008)
        if name:
            light_word(k, w, (x0 + x1) / 2, 2.22, .15, name, mat, -.056)
    for e, t in ((-1, x0), (1, x1)):
        # The ends look into the passage: a wall with a map and a fire bottle.
        w = wall_at(k, (t, 0, 0), (0, 0, 1), (-e, 0, 0))
        w.box(-CORE, CORE, 2.16, H, .0, .2, 'dark', .02)
        yield w


def lean(k, w, a, b):
    """To lean on along the core: a pad and a hand rail."""
    w.box(a, b, .80, 1.02, -.09, .0, 'rubber', .03)
    w.tube((a, 1.12, -.13), (b, 1.12, -.13), .021, 'mustard', n=10)
    for t in np.linspace(a + .1, b - .1, max(2, round((b - a) / 1.2) + 1)):
        w.box(t - .02, t + .02, 1.05, 1.13, -.14, .0, 'dark', .005)


def end_wall(k, w, kind):
    """The end of a block, 4.9 m across: a map of the line, a bottle, small doors."""
    w.box(-CORE, CORE, 0, 2.16, .0, .12, 'wall', .02)
    for t in (-1.65, 1.65):
        w.box(t - .62, t + .62, .16, 2.05, -.03, .02, 'wall' if kind % 2 else 'teal', .03)
    w.box(-.92, .92, 1.05, 1.92, -.05, .02, 'soot', .02)
    w.box(-.96, .96, 1.94, 1.98, -.07, .02, 'mustard', .006)
    for j, m in enumerate(('amber', 'cyan')):
        y = 1.66 - j * .28
        w.box(-.78, .78, y, y + .018, -.062, -.045, m, 0)
        for i in range(6):
            t = -.75 + i * .30
            w.box(t - .025, t + .025, y - .016, y + .034, -.066, -.045, 'warm', 0)
    w.box(-.78, -.1, 1.14, 1.18, -.062, -.045, 'ink', 0)
    w.tube((.0, .30, -.10), (.0, .78, -.10), .085, 'orange', n=16)
    w.box(-.16, .16, .22, .30, -.2, .0, 'dark', .01)


def freight(k, x, X):
    """Freight that travels with people: cases in two tiers behind a mesh, a cold lamp over them."""
    a, b = X - BLOCK, X + BLOCK
    for w in corners(k, a, b, 'ГРУЗ ГОРОДА', 'cold'):
        w.box(-CORE, CORE, 0, 2.16, .0, .10, 'dark', .02)
        k.netting(w, -CORE + .3, CORE - .3, .35, 2.0, -.03, 4)
    for s in (-1, 1):
        w = face(k, s)
        k.netting(w, a + .18, X - 1.0, .18, 2.12, .06, 2)
        k.netting(w, X + 1.0, b - .18, .18, 2.12, .06, 2)
        # The slide door of the hold, its lock and the paper of what is inside.
        k.netting(w, X - 1.0, X + 1.0, .18, 2.12, .0, 1, rim='mustard')
        w.box(X - .15, X + .15, .95, 1.35, -.08, .04, 'mustard', .02)
        w.box(X - .06, X + .06, 1.18, 1.27, -.10, -.07, 'signal', 0)
        for t in (a + .55, b - .55):
            w.box(t - .16, t + .16, 1.2, 1.62, .0, .05, 'white', .004)
            for j in range(4):
                w.box(t - .11, t + .08 - j * .03, 1.52 - j * .07, 1.535 - j * .07, -.004, .0, 'soot', 0)
        i = 0
        for y, h in ((.12, .92), (1.08, .86)):
            t = a + .3
            while t < b - .9:
                l = k.r.choice((.92, 1.24, 1.55))
                l = min(l, b - .28 - t)
                k.crate((t, y, s * .10), (t + l, y + h * k.r.choice((1, 1, .8)), s * 2.12), CASES[(i * 5 + (s > 0) * 2) % 6], 'dark')
                f = wall_at(k, (0, 0, s * 2.125), (1, 0, 0), (0, 0, -s))
                k.word(f, t + l / 2, y + h * .42, .17, k.r.choice(('СЕВЕР', 'ГОРН', 'К-116', 'РУДНЫЙ-7', 'ВОДА')), 'ink', -.004)
                f.box(t + .12, t + l - .12, y + .10, y + .15, -.02, .0, 'steel', .004)
                t += l + .07
                i += 1
    k.box((a + .3, 2.09, -.5), (b - .3, 2.12, .5), 'cold', 0)
    k.area((X, 2.08, 0), (0, -1, 0), 6, 1.6, 0xd6ecff, 16)
    for s in (-1, 1):
        k.area((X, 2.0, s * 2.3), (0, -1, -s * .3), 6, .1, 0xd6ecff, 7)


def stairs(k, x, X):
    """Two flights side by side, one from each passage, up to the second deck; along both saloons the post's lockers."""
    a, b = X - BLOCK, X + BLOCK
    for w in corners(k, a, b, 'ПОЧТА', 'cyan'):
        # A doorway on each side of the middle: the flight goes up in one, the other is a shut store.
        w.box(-CORE, -1.32, 0, 2.16, .0, .14, 'slate', .02)
        w.box(1.32, CORE, 0, 2.16, .0, .14, 'slate', .02)
        w.box(-.05, .05, 0, H, -.02, .14, 'dark', .02)
        for t in (-1.28, 1.28):
            w.box(t - .05, t + .05, 0, 2.16, -.03, .14, 'mustard', .01)
    for (x0, x1, to, z0, z1) in ((a + .05, X + .75, '+x', .06, 1.24), (X - .75, b - .05, '-x', -1.24, -.06)):
        k.flight((x0, 0, z0, x1, UP, z1), to, 15, lit='cold')
        up = 1 if to == '+x' else -1
        for z in (z0 + .06, z1 - .06):
            p, q = ((x0, 0, z), (x1, UP, z)) if up > 0 else ((x1, 0, z), (x0, UP, z))
            k.bar(np.array(p) + (0, .95, 0), np.array(q) + (0, .95, 0), .05, .05, 'mustard', cut=.012)
        # The well's own side: a dark wall under the flight, lamps up along it.
        for z in (z0 - .01, z1 + .01):
            for i in range(4):
                t = x0 + (x1 - x0) * (i + .5) / 4
                y = UP * ((t - x0) / (x1 - x0) if up > 0 else (x1 - t) / (x1 - x0))
                k.box((t - .3, y + .30, z - .012), (t + .3, y + .335, z + .012), 'warm', 0)
        k.area(((x0 + x1) / 2, 2.6, (z0 + z1) / 2), (0, -1, 0), 3.4, .8, WARMW, 14)
    k.box((a + .1, 0, -.03), (b - .1, H + .4, .03), 'slate', .01)
    for s in (-1, 1):
        k.box((a + .1, 0, s * 1.26), (b - .1, 2.44, s * 1.34), 'slate', .01)
        w = face(k, s)
        w.box(a + .16, b - .16, .16, 2.16, .10, .9, 'dark', .02)
        n, m = 12, 5
        W, Y0, Y1 = (b - a - .5) / n, .24, 2.10
        for i in range(n):
            for j in range(m):
                t, y, dy = a + .25 + W * i, Y0 + (Y1 - Y0) * j / m, (Y1 - Y0) / m
                if (i, j) in ((3, 3), (8, 2), (5, 1)):
                    # An open one: a parcel in a lit box, its door aside.
                    w.box(t + .02, t + W - .02, y + .02, y + dy - .02, .095, .11, 'warm', 0)
                    w.box(t + .09, t + W - .12, y + .02, y + dy * .62, .0, .09, k.r.choice(('sand', 'rust', 'mustard')), .015)
                    k.obox(tuple(np.array(w.p(t + .02, y + dy / 2, -.20))), (.02, dy - .04, .42), 'teal', cut=.005)
                    continue
                w.box(t + .012, t + W - .012, y + .012, y + dy - .012, .0, .12, 'teal' if (i * 7 + j * 3) % 11 else 'mustard', .014)
                w.box(t + W - .11, t + W - .06, y + dy * .42, y + dy * .58, -.012, .0, 'steel', .003)
                if (i * 5 + j * 7) % 9 == 0:
                    w.box(t + .06, t + .10, y + dy - .09, y + dy - .06, -.008, .0, 'amber', 0)
                if (i + j) % 3 == 0:
                    k.word(w, t + W * .38, y + dy * .38, .075, str(100 + i * m + j), 'ink', -.004)
        # The screen one takes a parcel at.
        w.box(X - .30, X + .30, 1.02, 1.62, -.10, .02, 'dark', .03)
        w.box(X - .24, X + .24, 1.18, 1.56, -.112, -.095, 'cyan', 0)
        w.box(X - .20, X + .20, 1.07, 1.11, -.112, -.095, 'amber', 0)
        k.area(w.p(X, 1.4, -.2), (0, -.1, s), .6, .5, 0x86ecea, 1.6)


def tea(k, x, X):
    """The tea stand: a warm room in the very middle of the train, a hatch to each saloon, someone who works in it."""
    a, b = X - BLOCK, X + BLOCK
    for w in corners(k, a, b, 'ЧАЙ · ЛАПША', 'warm'):
        end_wall(k, w, 1)
    k.box((a + .1, .0, -CORE + .1), (b - .1, .012, CORE - .1), 'plate', 0)
    for s in (-1, 1):
        w = face(k, s)
        pierced(k, w, a + .16, b - .16, .16, 2.16, [(X - 1.55, X + 1.55, 1.04, 2.02)], .0, .14, 'rust', .22, 'mustard')
        # The counter runs out into the saloon; cups, jars, a lamp over it.
        w.box(X - 1.7, X + 1.7, .97, 1.04, -.24, .55, 'steel', .015)
        w.box(X - 1.7, X + 1.7, .92, .97, -.22, .0, 'mustard', .01)
        for i in range(9):
            t = X - 1.35 + i * .33
            if i % 4 == 2:
                w.tube((t, 1.04, .05), (t, 1.22, .05), .07, 'sand', n=14)
            elif i % 4 != 1:
                w.tube((t, 1.04, -.08), (t, 1.13, -.08), .035, ('white', 'orange', 'teal')[i % 3], n=12, r2=.045)
        w.box(X - 1.4, X + 1.4, 1.93, 1.97, .06, .12, 'warm', 0)
        for e in (-1, 1):
            # Beside the hatch: the bill, a cold case with bottles.
            t = X + e * 2.42
            w.box(t - .72, t + .72, .24, 2.08, -.02, .06, 'dark', .03)
            if e * s > 0:
                w.box(t - .60, t + .60, .34, 1.98, .02, .10, 'soot', 0)
                for j in range(4):
                    y = .40 + j * .40
                    w.box(t - .60, t + .60, y, y + .025, -.03, .08, 'steel', .004)
                    for i in range(9):
                        w.tube((t - .52 + i * .13, y + .025, .02), (t - .52 + i * .13, y + .25, .02), .042, k.r.choice(('mustard', 'teal', 'rust', 'pale', 'orange')), n=9)
                w.box(t - .58, t + .58, 1.95, 1.975, -.03, .04, 'cold', 0)
                k.area(w.p(t, 1.9, -.12), (0, -1, s * .3), 1.1, .06, 0xd6ecff, 1.6)
            else:
                w.box(t - .62, t + .62, .92, 1.98, -.035, .0, 'soot', .01)
                for j, (m, l) in enumerate((('warm', .9), ('ink', 1.05), ('ink', .8), ('ink', .95), ('amber', .6))):
                    w.box(t - .5, t - .5 + l, 1.80 - j * .17, 1.835 - j * .17, -.045, -.03, m, 0)
                for j in range(2):
                    w.box(t - .5, t + .5, .34 + j * .28, .56 + j * .28, -.035, .0, 'slate', .02)
        k.spot(w.p(X, 2.0, .5), w.p(X, 1.0, .0), GOLD, 9, angle=140, soft=.9, radius=.12, air=.3)
        # Two stools that fold down from the counter's foot.
        for t in (X - 1.1, X + 1.1):
            w.tube((t, 0, -.42), (t, .62, -.42), .03, 'dark', n=10)
            w.tube((t, .62, -.42), (t, .68, -.42), .17, 'mustard', n=18)
            w.tube((t, .0, -.42), (t, .025, -.42), .16, 'steel', n=18)
    # The room itself: shelves back to back, a boiler, a pan, lamps with shades.
    mid = wall_at(k, (0, 0, 0), (1, 0, 0), (0, 0, 1))
    k.box((X - 2.0, 0, -.05), (X + 2.0, 1.1, .05), 'steel', .01)
    for s in (-1, 1):
        q = wall_at(k, (0, 0, s * .06), (1, 0, 0), (0, 0, -s))
        k.goods(q, X - 1.9, X + 1.9, (1.12, 1.48, 1.84), -.22, .0, wide=(.10, .26), high=(.10, .24), gap=(.02, .07))
    for t, r, h in ((X - 2.3, .20, .9), (X + 2.35, .17, .7)):
        k.tube((t, .95, 0), (t, .95 + h, 0), r, 'brass', n=20)
        k.tube((t, .95 + h, 0), (t, .95 + h + .12, 0), r, 'steel', n=20, r2=.05)
        k.box((t - .35, 0, -.4), (t + .35, .95, .4), 'steel', .02)
    for t in (X - 1.1, X, X + 1.1):
        for s in (-1, 1):
            k.tube((t, 2.02, s * 1.0), (t, 2.12, s * 1.0), .15, 'dark', n=16, r2=.05)
            k.tube((t, 2.005, s * 1.0), (t, 2.02, s * 1.0), .12, 'warm', n=16)
    k.area((X, 2.0, 0), (0, -1, 0), 4.5, 2.6, GOLD, 26)
    x.man(X - .3, 1.05, math.pi, 'stand')
    x.man(X + .7, -1.0, 0, 'stand')


def drive(k, x, X):
    """The machine that moves the train, behind glass: whoever rides sees it turn. One hatch is open, a mechanic at it."""
    a, b = X - BLOCK, X + BLOCK
    for w in corners(k, a, b, 'ПРИВОД 3', 'amber'):
        end_wall(k, w, 2)
    holes = lambda: [(X - 2.95, X - 1.15, .78, 2.02), (X - .95, X + .95, .78, 2.02), (X + 1.15, X + 2.95, .78, 2.02)]  # noqa: E731
    for s in (-1, 1):
        w = face(k, s)
        pierced(k, w, a + .16, b - .16, .16, 2.16, holes(), .0, .16, 'slate', .24, 'mustard')
        panes(x, w, holes(), .10)
        k.hatch(w, a + .3, b - .3, .24, .40, 'mustard', .34, -.004)
        lean(k, w, X - 2.9, X - 1.2)
        # The open hatch: cables, a gauge, a red wheel.
        t = X + 2.05
        w.box(t - .72, t + .72, .22, .70, -.02, .02, 'dark', .02)
        w.box(t - .66, t + .66, .27, .65, -.03, -.015, 'soot', 0)
        for i in range(6):
            w.tube((t - .6, .32 + i * .055, -.05), (t + .6, .32 + ((i * 5) % 6) * .055, -.05), .016, ('mustard', 'orange', 'rubber', 'mustard', 'teal', 'rust')[i], n=7, caps=False)
        for i in range(3):
            w.box(t - .5 + i * .45, t - .28 + i * .45, .40, .54, -.09, -.03, 'steel', .01)
            w.box(t - .44 + i * .45, t - .41 + i * .45, .49, .51, -.10, -.08, ('amber', 'cyan', 'red')[i], 0)
    # Two flywheels, a motor between them, the shaft along the train, pipes, the column that carries it all from the rail.
    k.box((a + .2, 0, -CORE + .2), (b - .2, .10, CORE - .2), 'dark', .02)
    for t, m in ((X - 2.05, 'mustard'), (X + 2.05, 'mustard')):
        for z in (-.95, .95):
            k.wheel((t, 1.28, z), 'z', .84, wide=.26, mat=m, spokes=6, n=26)
        k.tube((t, 1.28, -1.5), (t, 1.28, 1.5), .11, 'steel', n=16)
        k.box((t - .18, .1, -.35), (t + .18, 1.2, .35), 'dark', .04)
    k.tube((X, 1.30, -1.35), (X, 1.30, 1.35), .62, 'rust', n=30)
    for z in (-1.1, -.6, -.1, .4, .9):
        k.tube((X, 1.30, z), (X, 1.30, z + .14), .68, 'dark', n=30)
    for s in (-1, 1):
        k.tube((X, 1.30, s * 1.35), (X, 1.30, s * 1.52), .30, 'steel', n=24)
        for i in range(6):
            q = math.tau * i / 6
            k.tube((X + .46 * math.cos(q), 1.30 + .46 * math.sin(q), s * 1.34), (X + .46 * math.cos(q), 1.30 + .46 * math.sin(q), s * 1.42), .05, 'brass', n=8)
        for y, r, m in ((.32, .09, 'rust'), (.52, .06, 'steel'), (1.98, .08, 'rust'), (2.1, .04, 'mustard')):
            k.tube((a + .2, y, s * 1.75), (b - .2, y, s * 1.75), r, m, n=11, caps=False)
    for t in (X - 1.02, X + 1.02):
        k.box((t - .16, .1, -.7), (t + .16, H, .7), 'dark', .05)
        for s in (-1, 1):
            k.box((t - .05, .5, s * .69), (t + .05, 2.0, s * .72), 'amber', 0)
    k.area((X, 2.3, 0), (0, -1, 0), 6, 3, 0xffb070, 24)
    for s in (-1, 1):
        k.area((X, .2, s * 1.9), (0, 1, -s * .4), 6, .2, 0xff8a3c, 5)


def ends(k, x):
    """The last blocks at the bows: the guard's cabin and what a train needs, their doors shut."""
    for e in (-1, 1):
        a, b = sorted((e * (22.5 + 1.1), e * 27))
        for i, w in enumerate(corners(k, a, b, 'ПРОВОДНИК' if e < 0 else 'МЕДПУНКТ', 'warm' if e < 0 else 'signal')):
            end_wall(k, w, i)
        for s in (-1, 1):
            w = face(k, s)
            w.box(a + .16, b - .16, .16, 2.16, .06, .2, 'wall' if e > 0 else 'slate', .02)
            k.door(w, a + .4, a + 1.5, .0, 2.05, leaf='mustard' if e < 0 else 'pale', lamp='warm')
            w.box(b - 1.45, b - .3, 1.0, 1.95, .0, .08, 'dark', .02)
            w.box(b - 1.37, b - .38, 1.08, 1.87, -.008, .01, 'window', 0)
            w.box(b - 1.4, b - .35, .3, .85, -.10, .06, 'slate', .03)
            w.box(b - 1.3, b - .45, .62, .68, -.112, -.09, 'steel', .005)


# ---- the second deck

def upper(k, x):
    """Seats in fours at the windows that lean over the head, one aisle, racks and the housings of the bogies in the middle."""
    xs = []
    for a, b in zip(RIBS, RIBS[1:]):
        xs += [a, a + 3]
    xs.append(27)
    # The floor, open over the flights.
    skip = [(X - BLOCK - .1, .0, X + .8, 1.3) for X in (-9, 9)] + [(X - .8, -1.3, X + BLOCK + .1, .0) for X in (-9, 9)]
    k.plates([-27, -23.6, -21.4, -14.6, -12.4, -10.6, -8.2, -5.6, -3.4, 3.4, 5.6, 7.4, 9.8, 12.4, 14.6, 21.4, 23.6, 27], [-1.3, 0, 1.3], y=UP, skip=skip, deep=.2)
    for s in (-1, 1):
        k.plates(xs, sorted((s * 1.3, s * 1.66)), y=UP, deep=.2)
        k.plates(xs, sorted((s * 1.66, s * 2.86)), y=UP, mat='teal', deep=.2)
        k.plates(xs, sorted((s * 2.86, s * 3.2)), y=UP, deep=.2)
        k.plates(xs, sorted((s * 3.2, s * KNEE[0])), y=UP, mat='dark', deep=.2)
        for z in (1.62, 3.14):
            k.box((-27, UP - .02, s * z - .03), (27, UP + .004, s * z + .03), 'mustard', .003)
        w = wall_at(k, (0, 0, s * KNEE[0]), (1, 0, 0), (0, 0, s))
        u = k.slope((0, KNEE[1], s * KNEE[0]), (0, HEAD[1], s * HEAD[0]), (1, 0, 0))
        v = wall_at(k, (0, 0, s * IN), (1, 0, 0), (0, 0, s))
        for a, b in zip(RIBS, RIBS[1:]):
            c = (a + b) / 2
            for e in (-1, 1):
                p, q = sorted((c + e * 1.5, c + e * 4.5))
                w.box(p, q, UP, KNEE[1], .0, .40, 'wall', .02)
                w.box(p, q, KNEE[1] - .06, KNEE[1] + .02, -.10, .1, 'mustard', .012)
                h = sorted((c + e * 1.85, c + e * 4.1))
                hole = [(h[0], h[1], .30, 1.66)]
                pierced(k, u, p, q, .0, SLANT, hole, .0, .14, 'wall', .28, 'dark')
                panes(x, u, hole, .28)
                m = (h[0] + h[1]) / 2
                u.box(m - .035, m + .035, .30, 1.66, .24, .33, 'wall', .01)
                # Fours: two seats and two seats, a little table between them.
                for t, f in ((c + e * 1.75, e), (c + e * 3.55, -e)):
                    z0, z1 = sorted((s * 3.42, s * 5.02))
                    W = k.side([t, 0, z0, t, 0, z1], '-x' if f > 0 else '+x')
                    k.shells(W, z0, z1, 3, y=UP, deep=.52, mat='mustard')
                    for i in range(3):
                        if (i * 3 + round(t * 2) + (s > 0)) % 4 in (0, 2):
                            x.man(t + f * .34, z0 + (z1 - z0) * (i + .5) / 3, -f * math.pi / 2, 'sit', None, UP)
                m = c + e * 2.65
                k.box((m - .22, UP + .68, s * 4.3), (m + .22, UP + .72, s * 5.4), 'pale', .012)
                k.box((m - .03, UP, s * 4.9), (m + .03, UP + .68, s * 5.0), 'dark', .01)
                # A lamp in the ceiling's cut corner.
                k.box((p + .4, TOP - .06, s * 3.5), (q - .4, TOP - .02, s * 3.62), 'warm', 0)
                k.spot(((p + q) / 2, TOP - .1, s * 3.4), ((p + q) / 2, UP, s * 3.6), GOLD, 13, angle=128, soft=.9, radius=.2, air=.3)
            # The upper door: a porch that stands out of the leaning wall.
            for e in (-1, 1):
                p, q = sorted((c + e * 1.22, c + e * 1.5))
                k.box((p, UP, s * 4.05), (q, TOP + .10, s * OUT), 'dark', .03)
                k.box((c + e * 1.20, UP, s * 4.10), (c + e * 1.225, TOP - .05, s * 4.22), 'mustard', .004)
            pierced(k, v, c - 1.22, c + 1.22, UP, TOP + .1, [(c - .9, c + .9, UP, UP + UDH)], .0, .13, 'slate', .2, 'mustard')
            k.box((c - 1.5, TOP + .02, s * 4.0), (c + 1.5, TOP + .24, s * OUT), 'dark', .03)
            k.box((c - .6, TOP - .02, s * 4.6), (c + .6, TOP + .02, s * 4.7), 'cold', 0)
            k.spot((c, TOP - .08, s * 4.7), (c, UP, s * 4.7), 0xd6ecff, 6, angle=130, radius=.15, air=0)
        for r in RIBS:
            # The frames go on from the lower deck.
            for (z0, y0), (z1, y1) in (((KNEE[0], UP), KNEE), (KNEE, HEAD)):
                n = np.array((0, -.73, -s * .68)) if y1 > 4 else np.array((0, 0, -s))
                k.bar(np.array((r, y0, s * z0)) + n * .09, np.array((r, y1, s * z1)) + n * .09, .42, .18, 'mustard', up=n, cut=.03, more=.04)
    # The ceiling: panels, a dark channel over the aisle.
    for s in (-1, 1):
        for a, b in zip(xs, xs[1:]):
            k.box((a + .02, TOP - .02, s * 2.3), (b - .02, TOP + .06, s * HEAD[0]), 'pale', .02)
        for z, r, m in ((1.45, .07, 'rust'), (2.12, .04, 'mustard')):
            k.tube((-27, TOP + .02, s * z), (27, TOP + .02, s * z), r, m, n=10, caps=False)
        for i in range(18):
            # Over the aisle: a lamp every three metres, a frame across at every third, straps to hold on to.
            a = -25.5 + i * 3
            k.box((a - .9, TOP - .10, s * 1.62), (a + .9, TOP + .06, s * 2.02), 'dark', .03)
            k.box((a - .8, TOP - .115, s * 1.70), (a + .8, TOP - .10, s * 1.94), 'cold' if i % 3 == 1 else 'warm', 0)
            k.spot((a, TOP - .16, s * 1.82), (a, UP, s * 2.0), 0xe6eef2 if i % 3 == 1 else GOLD, 5, angle=136, soft=.9, radius=.2, air=.3)
            k.area((a, UP + 1.2, s * 3.0), (0, 1, 0), 2.6, 3.4, 0xffe6c8, 2.3)
            k.area((a, TOP - .25, s * 2.4), (0, -.25, s), 2.6, .3, WARMW, 3.2)
            for o in (-1.2, -.6, .6, 1.2):
                k.box((a + o - .015, TOP - .36, s * 2.62 - .02), (a + o + .015, TOP - .06, s * 2.62 + .02), 'rubber', 0)
                k.box((a + o - .07, TOP - .42, s * 2.62 - .02), (a + o + .07, TOP - .36, s * 2.62 + .02), 'mustard', .01)
            k.tube((a - 1.5, TOP - .07, s * 2.62), (a + 1.5, TOP - .07, s * 2.62), .022, 'steel', n=8, caps=False)
        for r in RIBS[1:-1] + BAYS:
            # The frame goes over the head from the window to the middle.
            k.box((r - .21, TOP - .20, s * 1.30), (r + .21, TOP - .02, s * (HEAD[0] - .02)), 'mustard', .03)
            k.box((r - .08, TOP - .225, s * 1.32), (r + .08, TOP - .19, s * (HEAD[0] - .1)), 'dark', .004)
    k.box((-27, TOP + .16, -HEAD[0]), (27, TOP + .30, HEAD[0]), 'dark', .02)
    # The middle: the bogies' housings, racks at the ends of them, rails round the flights.
    for X in BOGIES:
        k.box((X - 2.6, UP, -1.28), (X + 2.6, TOP + .1, 1.28), 'slate', .10)
        for e in (-1, 1):
            # Its end faces who walks along: a map of both rings, a seat for one, a bottle.
            w = wall_at(k, (X + e * 2.6, 0, 0), (0, 0, 1), (-e, 0, 0))
            w.box(-1.1, 1.1, UP + .95, UP + 1.95, -.06, .02, 'soot', .02)
            w.box(-1.1, 1.1, UP + 1.97, UP + 2.02, -.12, .02, 'mustard', .006)
            for j, m in enumerate(('amber', 'cyan')):
                y = UP + 1.62 - j * .34
                w.box(-.95, .95, y - .015, y + .040, -.075, -.055, m, 0)
                for i in range(7):
                    w.box(-.95 + i * .30, -.87 + i * .30, y - .035, y + .06, -.085, -.055, 'warm', 0)
            w.box(-1.0, .3, UP + .40, UP + .48, -.46, .0, 'mustard', .03)
            w.box(-1.0, .3, UP + .0, UP + .40, -.36, .0, 'dark', .03)
            w.tube((.75, UP + .1, -.12), (.75, UP + .62, -.12), .085, 'orange', n=16)
            k.area(w.p(0, UP + 1.9, -.25), (e, -1.2, 0), 1.8, .1, WARMW, 1.4)
        for s in (-1, 1):
            w = wall_at(k, (0, 0, s * 1.28), (1, 0, 0), (0, 0, -s))
            k.louvre(w, X - 2.3, X - .3, UP + .3, UP + 1.0, d=-.04, deep=.08, pitch=.12, rim='dark')
            k.goods(w, X - .1, X + 2.4, (UP + .35, UP + .95, UP + 1.5), -.40, -.02, CASES, (.3, .6), (.25, .42), (.03, .12), 'dark')
            w.box(X - 2.3, X - .3, UP + 1.55, UP + 1.95, -.03, .0, 'soot', .01)
            light_word(k, w, X - 1.3, UP + 1.66, .18, 'ТЕЛЕЖКА', 'amber', -.036)
            k.hatch(w, X - 2.4, X + 2.4, UP + .06, UP + .20, 'mustard', .4, -.004)
    for X in (-9, 9):
        for p, q in (((X - 3.4, UP, 1.28), (X + 3.4, UP, 1.28)), ((X - 3.4, UP, -1.28), (X + 3.4, UP, -1.28)), ((X - 3.4, UP, .0), (X + .7, UP, .0)), ((X - .7, UP, -.0), (X + 3.4, UP, .0)), ((X - 3.4, UP, .02), (X - 3.4, UP, 1.26)), ((X + 3.4, UP, -1.26), (X + 3.4, UP, -.02))):
            k.rail(p, q, 'panel', step=1.4)
        for s in (-1, 1):
            # A cage round the flights: mesh, posts, boards with the city's posters.
            w = wall_at(k, (0, 0, s * 1.30), (1, 0, 0), (0, 0, -s))
            k.netting(w, X - 3.4, X + 3.4, UP + 1.1, TOP - .06, .0, 5, rim='dark')
            for t in (X - 3.4, X, X + 3.4):
                w.box(t - .10, t + .10, UP, TOP, -.10, .06, 'mustard', .02)
            for t in (X - 1.7, X + 1.7):
                w.box(t - .62, t + .62, UP + 1.12, UP + 2.0, -.10, -.02, 'dark', .02)
                w.box(t - .56, t + .56, UP + 1.18, UP + 1.94, -.115, -.095, ('teal', 'rust')[(t > X) ^ (s > 0)], 0)
                k.word(w, t, UP + 1.50, .20, ('ТОРГОВЫЙ', 'СТУПЕНИ')[(t > X) ^ (s > 0)], 'warm', -.12, wide=.8)
                w.box(t - .40, t + .40, UP + 1.32, UP + 1.36, -.125, -.11, 'amber', 0)
            k.area((X, TOP - .1, s * 1.5), (0, -1, 0), 5.5, .1, WARMW, 1.6)
        # Beside a flight: luggage on shelves from the floor to the ceiling, seen from both sides.
        for e in (-1, 1):
            a, b = sorted((X + e * 3.95, X + e * 5.0))
            k.box((a, UP, -.95), (b, UP + .12, .95), 'dark', .02)
            for z in (-.95, 0, .95):
                for t in (a, b):
                    k.box((t - .04, UP, z - .04), (t + .04, TOP, z + .04), 'mustard', .01)
            for j in range(3):
                y = UP + .12 + j * .72
                k.box((a, y, -.95), (b, y + .03, .95), 'steel', .004)
                z = -.88
                while z < .5:
                    l = k.r.uniform(.3, .6)
                    k.box((a + .08, y + .03, z), (b - .08, y + .03 + k.r.uniform(.28, .56), z + l), k.r.choice(CASES), .04)
                    z += l + .06
    for e in (-1, 1):
        w = wall_at(k, (e * 27, 0, 0), (0, 0, 1), (e, 0, 0))
        w.box(-KNEE[0], KNEE[0], UP, TOP + .1, .0, .2, 'slate', .02)
        w.box(-2.2, 2.2, UP + .9, UP + 1.9, -.04, .02, 'soot', .03)
        light_word(k, w, 0, UP + 1.42, .30, 'КОЛЬЦО 1', 'amber', -.05)
        light_word(k, w, 0, UP + 1.06, .18, 'ДАЛЕЕ · СТУПЕНИ', 'warm', -.05)
        w.box(-3.9, 3.9, UP, UP + .45, -.5, .0, 'mustard', .06)


# ---- outside

def container(k, x0, x1, s, mat, no, y0=-2.22, y1=-.62, z0=2.16, z1=5.30):
    """A freight container, in the belly or on the station's shelves: ribs, cast corners, latches, its number. Its front is at s * z1."""
    k.box((x0 + .05, y0 + .05, s * z0), (x1 - .05, y1 - .05, s * (z1 - .10)), mat, .03)
    n = max(4, round((x1 - x0 - .5) / .34))
    for i in range(n):
        t = x0 + .25 + (x1 - x0 - .5) * (i + .5) / n
        k.box((t - .085, y0 + .20, s * (z1 - .11)), (t + .085, y1 - .20, s * (z1 - .04)), mat, .02)
    for y in (y0, y1 - .16):
        k.box((x0, y, s * (z1 - .16)), (x1, y + .16, s * z1), 'dark', .02)
    for t in (x0, x1 - .18):
        k.box((t, y0, s * (z1 - .18)), (t + .18, y1, s * (z1 + .01)), 'dark', .02)
        for y in (y0 + .02, y1 - .18):
            k.box((t - .01, y, s * (z1 - .12)), (t + .19, y + .16, s * (z1 + .03)), 'mustard', .02)
    W = Outside(wall_at(k, (0, 0, s * z1), (1, 0, 0), (0, 0, s)))
    W.box((x0 + x1) / 2 - .62, (x0 + x1) / 2 + .62, y0 + .62, y0 + 1.04, -.03, .05, 'dark', .01)
    k.word(W, (x0 + x1) / 2, y0 + .70, .25, f'К-{no}', 'ink', -.036)


def flank(k):
    """The skin: calm thick plates, small windows, a tower of two doors in the middle of every bay, a heavy frame between bays."""
    for s in (-1, 1):
        w = wall_at(k, (0, 0, s * IN), (1, 0, 0), (0, 0, s))
        u = k.slope((0, KNEE[1], s * KNEE[0]), (0, HEAD[1], s * HEAD[0]), (1, 0, 0))
        W, U = Outside(w), Outside(u)
        for n, (a, b) in enumerate(zip(RIBS, RIBS[1:])):
            c = (a + b) / 2
            for e in (-1, 1):
                p, q = sorted((c + e * 1.52, c + e * 4.05))
                pierced(k, w, p, q, -.72, 2.52, [(c + e * m - .55 - .06, c + e * m + .55 + .06, .96, 2.04) for m in sorted((2.2, 3.5), key=lambda v: v * e)], .17, .46, 'wall', .25)
                w.box(p, q, 2.56, 2.80, .17, .40, 'dark', .02)
                w.box(p, q, 2.84, 3.86, .17, .46, 'wall', .03)
                # In the slot of the belt: one warm line, small things.
                w.box(p + .15, q - .15, 2.64, 2.70, .39, .42, 'warm', 0)
                W.box(p + .3, p + .9, 3.10, 3.55, -.49, -.44, 'dark', .02)
                k.louvre(W, q - 1.3, q - .3, 3.04, 3.62, d=-.50, deep=.08, pitch=.11, rim='dark')
                k.word(W, (p + q) / 2, .30, .34, ('КОЛЬЦО 1' if e < 0 else 'КАСКАД'), 'dark', -.466)
                k.hatch(W, p + .1, q - .1, -.62, -.40, 'dark', .5, -.466)
                h = sorted((c + e * 1.85, c + e * 4.1))
                pierced(k, u, *sorted((c + e * 1.52, c + e * 4.05)), -.30, SLANT, [(max(h[0], p), min(h[1], q), .24, 1.72)], .17, .45, 'wall', .30)
            # The tower of the doors.
            w.box(c - 1.55, c - DOOR, -.95, TOP + .35, .13, .60, 'slate', .05)
            w.box(c + DOOR, c + 1.55, -.95, TOP + .35, .13, .60, 'slate', .05)
            w.box(c - DOOR, c + DOOR, DH, UP - .02, .13, .60, 'slate', .04)
            w.box(c - DOOR, c + DOOR, UP + UDH, TOP + .35, .13, .60, 'slate', .04)
            w.box(c - DOOR, c + DOOR, -.95, -.02, .13, .60, 'dark', .04)
            for y, hi, half in ((0, DH, DOOR), (UP, UDH, .9)):
                R = [(c - half, y), (c - half, y + hi - .24), (c - half + .24, y + hi), (c + half - .24, y + hi), (c + half, y + hi - .24), (c + half, y)]
                for A, B in zip(R, R[1:]):
                    w.slab(A, B, .10, .30, .66, 'mustard', .015, more=.03)
                w.box(c - .5, c + .5, y + hi - .05, y + hi - .02, .54, .58, 'cold', 0)
            W.box(c - .80, c + .80, 2.22, 2.86, -.64, -.58, 'soot', .02)
            k.word(W, c, 2.32, .44, str(n + 1), 'amber', -.648)
            for t in (c - 1.32, c + 1.32):
                W.box(t - .05, t + .05, .6, 2.0, -.62, -.59, 'cold', 0)
                W.box(t - .14, t + .14, -.85, -.35, -.63, -.58, 'hazard', 0)
        for r in RIBS:
            # The frames outside: dark, half a metre proud, from the keel to the shoulder.
            for (p, q, o, wd) in (((r, -.80, s * (OUT + .02)), (r, 3.84, s * (OUT + .02)), (0, 0, s), .94), ((r, 3.84, s * (OUT + .02)), (r, 5.62, s * 4.50), (0, .682, s * .731), .94), ((r, -.80, s * (OUT + .02)), (r, -2.36, s * 5.20), (0, -.49, s * .87), .94)):
                p, q, o = np.array(p), np.array(q), np.array(o, float)
                k.bar(p + o * .10, q + o * .10, wd, .34, 'dark', up=o, cut=.06, more=.08)
                for e in (-1, 1):
                    k.bar(p + o * .27 + (e * .36, 0, 0), q + o * .27 + (e * .36, 0, 0), .07, .03, 'mustard', up=o, cut=.006, more=.02)
            W.box(r - .10, r + .10, .9, 2.1, -.75, -.72, 'amber', 0)
        # The shoulder: the hull that closes round the rail.
        h = k.slope((0, 5.50, s * 4.52), (0, 7.02, s * 3.58), (1, 0, 0))
        L = math.hypot(1.52, .94)
        O = Outside(h)
        for i in range(9):
            a, b = -27 + i * 6, -21 + i * 6
            h.box(a + .03, b - .03, .0, L, -.02, .28, ('slate', 'dark', 'slate')[i % 3], .07)
            if i % 3 == 1:
                k.louvre(O, a + .5, b - .5, .35, 1.25, d=-.33, deep=.10, pitch=.15, rim='dark')
            elif i % 3 == 0:
                k.word(O, (a + b) / 2, .62, .62, 'КАСКАД', 'ink', -.285, wide=1.2)
            else:
                for j in range(3):
                    O.box(a + .5 + j * 1.75, a + 1.95 + j * 1.75, .4, 1.3, -.33, -.24, 'dark', .04)
                    O.box(a + .9 + j * 1.75, a + 1.55 + j * 1.75, .8, .87, -.35, -.32, 'steel', .008)
        O.box(-27, 27, -.02, .07, -.33, -.25, 'mustard', .012)
        for q0, q1 in ((-27, -20.6), (-15.4, -2.6), (2.6, 15.4), (20.6, 27)):
            k.box((q0, 6.84, s * 2.10), (q1, 7.10, s * 3.62), 'dark', .05)
            for j in range(max(1, round((q1 - q0) / 4))):
                t = q0 + (q1 - q0) * (j + .5) / max(1, round((q1 - q0) / 4))
                k.box((t - .9, 7.08, s * 2.4), (t + .9, 7.28, s * 3.3), 'slate', .05)
        k.box((-27, 5.5, s * 2.04), (27, 6.9, s * 2.14), 'dark', .02)
    for X in BOGIES:
        bogie(k, X)
        for t in (X - 2.55, X + 2.55):
            for s in (-1, 1):
                k.box((t - .12, 5.5, s * 1.7), (t + .12, 7.16, s * 3.64), 'mustard', .03)


def belly(k):
    """Under the floor: the keel with its mains, the city's freight in containers, the beams that hold them."""
    k.box((-27, -2.10, -1.95), (27, -.45, 1.95), 'dark', .10)
    for z, r, m in ((-1.3, .16, 'rust'), (-.8, .12, 'rust'), (.2, .10, 'steel'), (.6, .10, 'steel'), (1.2, .18, 'rust')):
        k.tube((-26.6, -2.18, z), (26.6, -2.18, z), r, m, n=12, caps=True)
    i = 0
    for a, b in zip(RIBS, RIBS[1:]):
        c = (a + b) / 2
        for s in (-1, 1):
            for p, q in ((a + .56, c - .12), (c + .12, b - .56)):
                if (i * 7) % 13 != 4:
                    container(k, p, q, s, FREIGHT[i % 12], 100 + i * 7)
                i += 1
    for r in RIBS:
        k.box((r - .47, -2.52, -5.24), (r + .47, -2.24, 5.24), 'dark', .06)
        for z in (-3.7, 0, 3.7):
            k.box((r - .3, -2.56, z - .5), (r + .3, -2.51, z + .5), 'amber' if not z else 'hazard', 0)
    for s in (-1, 1):
        for a, b in zip(RIBS, RIBS[1:]):
            # What the containers slide on.
            k.box((a, -2.34, s * 2.4), (b, -2.24, s * 2.7), 'steel', .01)
            k.box((a, -2.34, s * 4.7), (b, -2.24, s * 5.0), 'steel', .01)
            k.box((a + .5, -.60, s * 5.25), (b - .5, -.50, s * 5.45), 'dark', .01)
            k.box((a + 1, -.62, s * 5.28), (b - 1, -.60, s * 5.38), 'cold', 0)
            k.area(((a + b) / 2, -.64, s * 5.42), (0, -1, -s * .30), 7, .1, 0xd6ecff, 11)


def bow(k, x, e):
    """The bow: a blunt head with cut corners, a deep window over the whole front, a chin with four lamps. Inside, a place to stand and look ahead."""
    A, B = (27.0, OUT), (31.2, 3.7)
    side = [np.array((e * p[0], 0, z * p[1])) for p, z in ((A, 1), (B, 1), (B, -1), (A, -1))]
    for i, (a, b) in enumerate(zip(side, side[1:])):
        L = float(np.linalg.norm(b - a))
        T = (b - a) / L
        out = np.cross(T, (0, 1, 0))
        out = out if out @ np.array((e, 0, 0)) > 0 else -out
        w = wall_at(k, a - out * .46, T, out)
        w.t0, w.t1 = 0, L
        W = Outside(w)
        if i == 1:
            holes = [(.45 + j * (L - .9) / 3 + .06, .45 + (j + 1) * (L - .9) / 3 - .06, .92, 2.12) for j in range(3)]
        else:
            holes = [(.75, L - .75, 1.0, 2.0)]
        pierced(k, w, .12, L - .12, .0, H, holes, .0, .12, 'wall', .24, 'mustard')
        panes(x, w, holes, .28)
        pierced(k, w, .0, L, -.72, 2.40, [(p - .05, q + .05, u - .05, v + .05) for p, q, u, v in holes], .17, .46, 'wall' if i != 1 else 'dark', .26)
        w.box(.0, L, 2.44, 3.86, .17, .46, 'wall', .05)
        w.box(.0, L, 2.38, 2.46, .10, .50, 'mustard', .012)
        w.box(.0, L, -1.02, -.70, .10, .52, 'dark', .04)
        if i == 1:
            W.box(.35, L - .35, 2.62, 3.66, -.52, -.44, 'soot', .04)
            k.word(W, L / 2 - W.right * 2.35, 2.82, .62, 'К1', 'amber', -.53)
            k.word(W, L / 2 + W.right * .65, 2.90, .44, 'СТУПЕНИ', 'warm', -.53)
            for t in (.8, 1.75, L - 1.75, L - .8):
                p = np.array(w.p(t, -.30, .56))
                k.flood(p, p + np.array((e * 10, -1.4, 0)), .44, 'cold')
            k.hatch(W, .3, L - .3, .20, .62, 'mustard', .8, -.466)
            w.tube((.3, 1.04, -.30), (L - .3, 1.04, -.30), .032, 'mustard', n=12)
            for t in (.6, L / 2, L - .6):
                w.tube((t, 0, -.30), (t, 1.04, -.30), .024, 'dark', n=8)
        else:
            W.box(L / 2 - .5, L / 2 + .5, 2.95, 3.12, -.50, -.45, 'red' if e < 0 else 'cold', 0)
            w.box(.5, L - .5, .0, .46, -.46, .0, 'dark', .03)
            w.box(.5, L - .5, .46, .54, -.50, .0, 'mustard', .03)
        for t in (0, L):
            w.box(t - .16, t + .16, -.9, 3.9, .30, .60, 'dark', .05)
    P = lambda q, y, z: np.array((e * q, y, z))  # noqa: E731
    # Its floor and ceiling, then the head's slopes and the chin.
    n0, n1, m = IN, 3.32, 31.0
    for y, t in ((.0, 'plate'), (-.40, 'dark'), (H, 'pale'), (H + .4, 'dark')):
        quad2(k, P(27, y, n0), P(m, y, n1), P(m, y, -n1), P(27, y, -n0), t)
    for s in (-1, 1):
        quad2(k, P(27, 3.84, s * OUT), P(31.2, 3.84, s * 3.7), P(29.3, 5.60, s * 3.2), P(27, 5.60, s * 4.5), 'slate')
        quad2(k, P(27, 5.60, s * 4.5), P(29.3, 5.60, s * 3.2), P(27.0, 7.05, s * 3.6), P(27.0, 7.05, s * 3.6), 'dark')
        quad2(k, P(29.3, 5.60, s * 3.2), P(29.3, 5.60, s * 2.05), P(27, 7.05, s * 2.05), P(27, 7.05, s * 3.6), 'slate')
        quad2(k, P(29.3, 5.60, s * 2.05), P(27, 5.60, s * 2.05), P(27, 7.05, s * 2.05), P(27, 7.05, s * 2.05), 'dark')
        quad2(k, P(27, -1.0, s * OUT), P(31.1, -1.0, s * 3.6), P(29.2, -2.4, s * 2.7), P(27, -2.4, s * 5.1), 'dark')
    quad2(k, P(31.2, 3.84, 3.7), P(31.2, 3.84, -3.7), P(29.3, 5.60, -3.2), P(29.3, 5.60, 3.2), 'slate')
    quad2(k, P(29.3, 5.60, 3.2), P(29.3, 5.60, -3.2), P(27, 5.60, -4.5), P(27, 5.60, 4.5), 'dark')
    quad2(k, P(31.1, -1.0, 3.6), P(31.1, -1.0, -3.6), P(29.2, -2.4, -2.7), P(29.2, -2.4, 2.7), 'dark')
    quad2(k, P(27, -2.4, 5.1), P(29.2, -2.4, 2.7), P(29.2, -2.4, -2.7), P(27, -2.4, -5.1), 'dark')
    g = k.ground(0, '+x' if e > 0 else '-x')
    k.word(g, 0, 29.3, .34, 'СМОТРОВАЯ', 'ink')
    k.hatch(g, -2.9, 2.9, 30.1, 30.35, 'mustard', .5)
    for z in (-3.0, -1.0, 1.0, 3.0):
        k.box((e * 27.4, H - .16, z - .13), (e * 30.4, H + .02, z + .13), 'mustard' if abs(z) < 2 else 'dark', .03)
    for z in (-2.0, 0, 2.0):
        k.box((e * 27.6, H - .09, z - .34), (e * 30.2, H + .01, z + .34), 'dark', .03)
        k.box((e * 27.9, H - .105, z - .20), (e * 29.9, H - .09, z + .20), 'cold' if z else 'warm', 0)
    k.area((e * 28.9, H - .14, 0), (0, -1, 0), 2.4, 4.4, 0xe6eef2, 22)
    k.area((e * 28.9, 1.2, 0), (0, 1, 0), 2.4, 5, 0xffe6c8, 5)


def gain(k, n, m, g):
    """All lamps after the n-th spot and the m-th area g times as bright."""
    for i in range(n, len(k.spots)):
        q = k.spots[i]
        k.spots[i] = (*q[:3], q[3] * g, *q[4:])
    for i in range(m, len(k.areas)):
        q = k.areas[i]
        k.areas[i] = (*q[:5], q[5] * g, *q[6:])


def crowd(x):
    """A working hour: most sit, some lean, a queue at the tea, one gets a parcel, one looks at the machine."""
    r = random.Random(31)
    for s in (-1, 1):
        look = 0 if s > 0 else math.pi
        for c in BAYS:
            for e in (-1, 1):
                p, q = sorted((c + e * 1.60, c + e * 4.10))
                for j in range(5):
                    if r.random() < .56:
                        x.man(p + (q - p) * (j + .5) / 5, s * (IN - .35), look, 'sit')
            if r.random() < .7:
                x.man(c + r.uniform(-.5, .5), s * r.uniform(4.7, 5.0), look + math.pi + r.uniform(-.3, .3), r.choice(('stand', 'tablet', 'folded')))
        # The tea's queue, the post, the machine.
        for t, z, y, p in ((-.9, 3.28, 0, 'stand'), (.75, 3.25, .1, 'talk'), (1.7, 3.42, 1.2, 'folded')):
            x.man(t, s * z, look + y, p)
        x.man(-8.9 if s > 0 else 9.2, s * 3.2, look, 'tablet')
        x.man(16.2, s * 3.1, look + math.pi, 'folded')
        for t in (-19.8, -3.9, 12.9, 22.0):
            x.man(t + r.uniform(-.3, .3), s * r.uniform(3.1, 3.3), look + r.uniform(-.8, .8) + math.pi, r.choice(('folded', 'tablet', 'stand')))
    for e in (-1, 1):
        for z, p in ((-1.9, 'lean'), (.6, 'lean'), (1.6, 'stand')):
            x.man(e * 30.25, z, -e * math.pi / 2, p)
    x.stroll([-26, 3.9], [26, 3.9], 2)
    x.stroll([26, -3.9], [-26, -3.9], 2)


def make(finish, mode):
    k, x = City('look-train', 111, []), Extra()
    k.signs = []
    E = [(a, 1.65, s * z) for a in np.arange(-26, 27, 2.6) for s in (-1, 1) for z in (3.3, 4.3)] + [(c, 1.65, z) for c in BAYS for z in (-1, 1)] + [(e * a, 1.65, z) for e in (-1, 1) for a in (28.5, 30) for z in (-2, 0, 2)]
    V = [(a, UP + 1.65, s * z) for a in np.arange(-26, 27, 3.2) for s in (-1, 1) for z in (2.3,)] + [(X + o, UP + 1.2, 0) for X in (-13.5, -4.5, 4.5, 13.5) for o in (-.5, .5)]
    S = [(X + o, y, z) for X in (-9, 9) for o, y, z in ((-3, 1.7, .65), (-1, 3.2, .65), (3, 1.7, -.65), (1, 3.2, -.65))]
    near = [(a, y, z) for a in np.arange(-44, 45, 8) for y, z in ((1.65, 9), (1.65, -9), (4.6, 8.4), (4.6, -8.4), (-6, 9), (-6, -9), (10, 9), (10, -9), (4, 20), (4, -20))]
    far = [(a, y, z) for a in (-120, -60, 0, 60, 120) for y in (-60, 5, 60) for z in (-90, 90)] + [(e * 90, y, z) for e in (-1, 1) for y in (-14, 2, 14) for z in (-12, 12)]
    k.room('deck', 17, sun=1, eyes=E + S + near[::3], seen=500)
    floor(k)
    walls(k, x)
    ceiling(k)
    gain(k, 0, 0, 2.6)
    n, m = len(k.spots), len(k.areas)
    k.room('core', 17, sun=1, eyes=E + S + V[-8:] + near[::7], seen=260)
    freight(k, x, -18)
    stairs(k, x, -9)
    tea(k, x, 0)
    stairs(k, x, 9)
    drive(k, x, 18)
    ends(k, x)
    gain(k, n, m, 1.9)
    n, m = len(k.spots), len(k.areas)
    k.room('upper', 11, sun=1, eyes=V + S + near[::3], seen=400)
    upper(k, x)
    gain(k, n, m, 3.0)
    for s in (-1, 1):
        k.room('shut+' if s > 0 else 'shut-', 13, sun=1, eyes=[e for e in E + V + near if e[2] * s >= 0][::2], seen=500)
        leaves(k, x, s)
    k.room('hull', 8, sun=1, eyes=near + far + V[::9], seen=4000)
    flank(k)
    belly(k)
    k.room('bow', 13, sun=1, eyes=E[-12:] + near + far, seen=4000)
    for e in (-1, 1):
        bow(k, x, e)
    crowd(x)
    for s in (-1, 1):
        z0, z1 = sorted((s * 3.05, s * 5.0))
        for a, b in ((-27.4, -BULK - .4), (-BULK + .4, BULK - .4), (BULK + .4, 27.4)):
            x.floor(a, z0, b, z1)
        for e in (-1, 1):
            a, b = sorted((s * 3.40, s * 4.36))
            x.floor(e * BULK - .5, a, e * BULK + .5, b)
        for c in BAYS:
            z0, z1 = sorted((s * 4.9, s * 6.6))
            x.floor(c - .85, z0, c + .85, z1)
            x.floor(c - .75, z0, c + .75, z1, UP)
        z0, z1 = sorted((s * 1.5, s * 3.2))
        x.floor(-26.8, z0, 26.8, z1, UP)
        for c in BAYS:
            z0, z1 = sorted((s * 3.1, s * 5.0))
            x.floor(c - 1.1, z0, c + 1.1, z1, UP)
    for c in BAYS:
        x.floor(c - .95, -3, c + .95, 3)
        x.floor(c - .95, -1.6, c + .95, 1.6, UP)
    for e in (-1, 1):
        a, b = sorted((e * 27.2, e * 30.6))
        x.floor(a, -3.0, b, 3.0)
        a, b = sorted((e * 27.2, e * 28.6))
        x.floor(a, -4.6, b, 4.6)
    for X in (-9, 9):
        x.floor(X - BLOCK - .3, .12, X + .75, 1.18, 0, UP)
        x.floor(X + .7, .12, X + BLOCK + .3, 1.6, UP)
        x.floor(X - .75, -1.18, X + BLOCK + .3, -.12, UP, 0)
        x.floor(X - BLOCK - .3, -1.6, X - .7, -.12, UP)
    k.group = 0
    for a in np.arange(-26, 27, 2.4):
        for s in (-1, 1):
            k.probe((a, 1.15, s * 3.9))
            k.probe((a, 1.15, s * 5.2))
            k.probe((a, UP + 1.0, s * 4.0))
    for p in [(e * 29.4, 1.15, z) for e in (-1, 1) for z in (-1.8, 1.8)] + [(c, 1.15, 0) for c in BAYS] + [(-.3, 1.2, 1.0), (.7, 1.2, -1.0)]:
        k.probe(p)
    finish(k, x, 'train')
