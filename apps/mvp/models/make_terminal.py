"""«Терминал 1», the hall of the port (city stage 4, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_terminal.py -- [grey|draft|final|nocull]

A nave of six heavy frames that lean to a ridge ten metres high, as the
commons of the L19 block and the hall of «Reclamation & Disposal» in Lorville
(ПВ-050). On the right the long glass over the engine hall: its fire comes in
low and lays hard bars over the floor. On the left the works of a port, each
in a bay of its own: the desk in a yellow cabin, lockers, the board of jobs, a
workshop behind a mesh, the crew's suits. A claw carries a rotor along the
ridge. At the end two portals in cold light, the customs, and over them the
cabin of the dispatcher: one sees where to go from the first step.

The open air is cut in hub.json (terminal, sight.engine), what stops the body
besides is in terminal.json; both make the colliders too (tools/gen-places.mjs).
Writes terminal_parts.bin, terminal_parts.json and terminal_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import AMBER, WARM, City, Plane, grid, unit  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'terminal.json'), encoding='utf8'))
CROSS = json.load(open(os.path.join(HERE, 'cross.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in HUB['rooms']}
XW, _, Z0, _, _, Z1 = R['terminal']['box']
XE = -34.7                       # where the crossing's portal ends (make_cross.py)
FR = PLAN['frames']
FOOT, TOP = 4.75, 10.3           # the slopes: from the eaves to the ridge
NF, NT = (0, FOOT, Z0 - .15), (0, TOP, -17.35)
SF, ST = (0, FOOT, Z1 + .15), (0, TOP, -14.65)
L = math.dist(NF, NT)
WX0, WY0, _, WX1, WY1, _ = HUB['sight']['window']
A0, A1 = PLAN['portals']['a']
B0, B1 = PLAN['portals']['b']
PT = PLAN['portals']['top']
THINGS = [t for t in HUB['things'] if XW <= t['box'][0] and t['box'][3] <= XE and Z0 <= t['box'][2] and t['box'][5] <= Z1]
FIRE, ICE, TEAL = 0xff8636, 0xb4ecfa, 0x9fd8cc
RAILS, RAIL_Y = (-17.05, -14.95), 8.5
DENS = 20


def thing(kind):
    return [t['box'] for t in THINGS if t['type'] == kind]


def bays(a=XE + .3, b=XW - .3, half=.36):
    """The free lengths between the frames, from the east: (x of the west end, x of the east end)."""
    marks = [a, *FR, b]
    return [(q + (half if q in FR else 0), p - (half if p in FR else 0)) for p, q in zip(marks, marks[1:])]


def eyes():
    out = grid([XW, 0, Z0, XE, 0, Z1], 1.9, (1.65, .9), .6)
    out += [(x, 1.65, z) for x in (-33, -30.5, -28) for z in (-19.5, -16.5, -13)]
    return out + [(x, 1.65, z) for x in (-81.5, -84.5, -88, -91) for z in (-18, -16.5, -12.6)]


def floor(k):
    """Fields of plates between dark bands under the frames; a gutter with a warm light along the glass; words for both ways."""
    k.dens = 30
    k.box((XW - .7, -.5, Z0 - .2), (XE + .4, -.07, Z1 + .2), 'soot', 0, dens=2)
    zs = [Z0 + .62, -18.95, -17.4, -15.6, -14.05, -12.5, Z1]
    edge = [XE + .32]
    for x in FR:
        edge += [x + .46, x - .46]
    edge.append(XW - .7)
    lead = []
    for i, (p, q) in enumerate(zip(edge, edge[1:])):
        band = i % 2 == 1
        xs = [q, p] if band or p - q < 4.6 else [q, (p + q) / 2, p]
        k.plates(xs, zs, mat='plate')
        lead += list(zip(xs, xs[1:]))
        if band:
            for x in (p, q):
                k.box((x - .02, -.02, Z0 + .62), (x + .02, .003, Z1), 'steel', 0)
        for a, c in zip(xs, xs[1:]):
            k.box((a + .02, -.03, Z0 + .03), (c - .02, -.002, Z0 + .59), 'grate', 0)
    k.box((XW, -.33, Z0 + .28), (XE, -.30, Z0 + .34), 'amber', 0)
    k.tube((XW, -.17, Z0 + .16), (XE, -.17, Z0 + .16), .07, 'rust', n=10, caps=False)
    for z in (-18.95, -14.05):
        k.box((XW, -.02, z - .025), (XE + .2, .003, z + .025), 'steel', 0)
    k.dens = 38
    n, w, e, s = (k.ground(0, u) for u in ('-z', '-x', '+x', '+z'))
    for a, c in lead:
        k.stripe(n, a + .014, c - .014, 16.38, 16.62, 'mustard')
    # To the ships.
    k.word(w, 14.8, 40.9, 1.0, 'Т1', wide=.95, at='middle')
    k.chevron(w, 14.8, 42.55, .44)
    for y in (49.0, 65.0):
        k.word(w, 14.8, y, .62, 'СУДА', wide=.8, at='middle')
        k.chevron(w, 14.8, y + 1.15, .4)
    for t, y, c in (((A0 + A1) / -2, 75.7, 'А'), ((B0 + B1) / -2, 75.7, 'Б')):
        k.word(w, t, y, 1.15, c, wide=1.0, at='middle')
    k.hatch(w, -A1 + .1, -A0 - .1, 77.55, 77.85, 'ink', .42)
    k.hatch(w, -B1 + .1, -B0 - .1, 77.55, 77.85, 'ink', .42)
    # Back to the town.
    for y in (-71.5, -53.6, -37.9):
        k.word(e, -14.8, y, .62, 'ГОРОД', wide=.7, at='middle')
        k.chevron(e, -14.8, y + 1.15, .4)
    # Where one stands before the desk and the board.
    x0, _, z0, x1, _, _ = thing('desk')[0]
    k.hatch(n, x0 + .1, x1 - .1, -z0 + .22, -z0 + .40, 'mustard', .36)
    for x, c in ((x0 + 1.6, '1'), (x1 - 1.6, '2')):
        for a, b, p, q in ((x - .42, x + .42, .80, .84), (x - .42, x - .38, .84, 1.5), (x + .38, x + .42, .84, 1.5)):
            k.stripe(n, a, b, -z0 + p, -z0 + q, 'ink')
        k.word(s, -x, z0 - 1.35, .38, c, wide=1.0, at='middle')
    b = PLAN['board']
    k.hatch(n, b[0] + .1, b[3] - .1, -b[2] + .24, -b[2] + .42, 'mustard', .36)
    k.dens = DENS


def ends(k):
    """The two slopes as pairs (foot, top, the way into the hall)."""
    for f, t in ((NF, NT), (SF, ST)):
        d = unit(np.subtract(t, f))
        yield np.array(f, float), np.array(t, float), d, np.array((0, -abs(d[2]), d[1] * np.sign(d[2])))


def frames(k):
    """Six frames: a leg in a boot, a knee, an I-beam to the ridge, a collar that carries the rails."""
    for i, x in enumerate(FR):
        X = np.array((x, 0, 0), float)
        for f, t, d, into in ends(k):
            s = 1 if into[2] > 0 else -1
            z, q = (Z0, Z0 + .60) if s > 0 else (Z1, Z1 - .60)
            lo, hi = min(z - s * .1, q), max(z - s * .1, q)
            k.box((x - .33, 0, lo), (x + .33, 4.8, hi), 'dark', .05)
            k.box((x - .36, 0, min(lo, q + s * .03)), (x + .36, .44, max(hi, q + s * .03)), 'slate', .05)
            k.box((x - .345, .50, min(q - s * .22, q + s * .015)), (x + .345, 1.12, max(q - s * .22, q + s * .015)), 'hazard', .01)
            for o in (-1, 1):
                k.box((x + o * .27 - .035, 1.16, q - .012), (x + o * .27 + .035, 4.7, q + .012), 'mustard', .006)
            k.box((x - .02, 1.5, q - .02), (x + .02, 3.1, q + .02), 'signal', 0)
            # The number of the frame, for both ways of the walk.
            m = (z + q) / 2
            k.number(k.side([x + .33, 0, 0, x + .33, 0, 0], '-x'), m, 2.05, .80, str(i + 1), 'ink', -.004, dens=44)
            k.number(k.side([x - .33, 0, 0, x - .33, 0, 0], '+x'), m, 2.05, .80, str(len(FR) - i), 'ink', -.004, dens=44)
            # The knee and the beam; thin yellow lines on the edge that looks into the hall.
            a, b = f + into * .42 - d * .30, t + into * .42 + d * .10
            k.ibeam(X + a, X + b, .56, .74, 'dark')
            k.bar(X + a - d * .1, X + a + d * .85, .66, .86, 'slate', cut=.05)
            for o in (-1, 1):
                k.bar(X + a + d * .85 + into * .375 + (o * .245, 0, 0), X + b + into * .375 + (o * .245, 0, 0), .05, .025, 'mustard', cut=.006)
            n = 5
            for j in range(1, n + 1):
                c = a + d * (.85 + (L - 1.1) * j / (n + 1))
                k.bar(X + c - d * .025, X + c + d * .025, .50, .60, 'dark', cut=.008)
        # The crown and the collar.
        k.box((x - .34, TOP - .55, NT[2] - .25), (x + .34, TOP + .30, ST[2] + .25), 'slate', .06)
        k.ibeam((x, 9.0, -17.95), (x, 9.0, -14.05), .34, .44, 'dark')
        k.box((x - .19, 8.765, -17.7), (x + .19, 8.785, -14.3), 'mustard', .004)
        for z in RAILS:
            k.box((x - .12, RAIL_Y + .14, z - .10), (x + .12, 8.80, z + .10), 'dark', .02)


def slopes(k):
    """Between the frames the slopes in three rows: slats, calm fields, slats; dark red plates with a red line here and there; pipes pass through the beams."""
    planes = [k.slope(NF, NT, (1, 0, 0)), k.slope(SF, ST, (1, 0, 0))]
    for q, p in enumerate(planes):
        p.box(XW - .8, XE + .7, -.3, L + .3, .42, .5, 'soot', 0, dens=4)
        for i, (a, c) in enumerate(bays()):
            if c - a < 1.2:
                p.box(a, c, .1, L - .1, .10, .4, 'slate', .03)
                continue
            n = 3 if c - a > 6 else 2
            red = (i + q) % 2 == 1
            for j in range(n):
                u, v = a + (c - a) * j / n + .04, a + (c - a) * (j + 1) / n - .04
                if red and j == 1:
                    p.box(u, v, .12, 2.15, .02, .4, 'rust', .06)
                    p.box(u + .22, v - .22, .34, 1.93, -.02, .1, 'rust', .05)
                    k.lampline(p, u + .5, v - .5, 1.5, 'signal', -.05, .055)
                    k.hatch(p, u + .3, v - .3, .42, .66, 'ink', .4, -.024)
                else:
                    k.louvre(p, u, v, .12, 2.15, .04, .3, pitch=.22, tilt=.7, rim='slate')
            k.cladding(p, a, c, 2.40, 4.42, [1, 1.7, 1] if i % 2 else [1.5, 1], 1, ('slate', 'wall', 'slate') if q else ('wall', 'slate', 'wall'), .06, .3, cut=.05)
            for j in range(2):
                u, v = a + (c - a) * j / 2 + .04, a + (c - a) * (j + 1) / 2 - .04
                if (i + j + q) % 3:
                    k.louvre(p, u, v, 4.68, L - .14, .04, .3, pitch=.26, tilt=.7, rim='dark')
                else:
                    p.box(u, v, 4.68, L - .14, .05, .4, 'dark', .05)
            for v in (2.27, 4.55):
                p.box(a, c, v - .08, v + .08, -.10, .2, 'dark', .02)
            p.box(a, c, 2.27 - .10, 2.27 - .075, -.112, -.02, 'mustard', .006)
        # What runs along: a dark red main, two steel pipes, cables; a sleeve at every beam.
        for v, d, r, m in ((.62, -.34, .17, 'rust'), (1.06, -.26, .08, 'steel'), (4.95, -.30, .10, 'steel' if q else 'rust')):
            p.tube((XW - .3, v, d), (XE + .3, v, d), r, m, n=20 if r > .12 else 12, caps=False)
            for x in FR:
                p.tube((x - .34, v, d), (x + .34, v, d), r * 1.22 + .01, 'dark', n=20 if r > .12 else 12)
            for a, c in bays():
                if c - a > 3:
                    for u in (a + (c - a) * .3, a + (c - a) * .72):
                        p.box(u - .04, u + .04, v - r - .03, v + r + .03, d - .02, .2, 'dark', .01)
                        p.tube((u - .05, v, d), (u + .05, v, d), r * 1.15 + .006, 'dark', n=20 if r > .12 else 12)


def ridge(k):
    """Over the collars slats before a pale light, the yellow rails of the crane, cables."""
    k.box((XW - .8, TOP + 1.0, NT[2] - .6), (XE + .8, TOP + 1.1, ST[2] + .6), 'soot', 0, dens=3)
    for z in (NT[2] - .1, ST[2] + .1):
        k.box((XW - .8, TOP - .1, z - .08), (XE + .8, TOP + 1.0, z + .08), 'dark', 0, dens=4)
    for a, c in bays():
        if c - a < 1.2:
            continue
        n = max(4, round((c - a) / .62))
        for i in range(n + 1):
            x = a + (c - a) * i / n
            k.box((x - .02, TOP + .02, NT[2]), (x + .02, TOP + .34, ST[2]), 'slate', 0, dens=9)
        k.box((a + .1, TOP + .86, -16.5), (c - .1, TOP + .90, -15.5), 'cold', 0, dens=2)
        k.area(((a + c) / 2, TOP - .12, -16), (0, -1, 0), c - a - .6, 2.0, 0xa9bcc2, 17 if c - a > 6 else 10)
    for z in RAILS:
        k.ibeam((XW + 3.2, RAIL_Y, z), (-45.0, RAIL_Y, z), .24, .32, 'mustard', edge='sand')
        for x in (XW + 3.2, -45.0):
            k.box((x - .1, RAIL_Y - .2, z - .16), (x + .1, RAIL_Y + .22, z + .16), 'hazard', .02)
    r = k.r
    for z, y in ((-17.7, 9.45), (-14.3, 9.5)):
        for q in range(3):
            pts = [XE + .3, *FR, XW - .2]
            for a, c in zip(pts, pts[1:]):
                k.cable((a, y + q * .05, z + q * .07), (c, y + q * .05, z + q * .07), r.uniform(.12, .34) * abs(a - c) / 8, .018 + .006 * q, 'rubber', 7)


def window(k):
    """The glass over the engine hall: heaters under it, a sill with a rail, panes with cut corners, the eaves with its name."""
    v = k.side([XW, 0, Z0, XE, 0, Z1], '-z')
    v.box(XW - .6, XE + .4, 0, WY0 - .1, .30, 1.05, 'dark', 0, dens=6)
    v.box(XW, XE + .1, WY0 - .13, WY0, -.14, 1.05, 'dark', .03)
    v.box(XW, XE + .1, WY0 - .115, WY0 - .03, -.165, -.13, 'mustard', .01)
    v.box(XW, XE + .1, 0, .10, -.03, .3, 'dark', .02)
    v.box(XW - .6, XE + .4, WY1, FOOT + .3, .10, 1.05, 'dark', 0, dens=6)
    v.box(XW - .1, XE + .1, WY1 - .02, FOOT + .10, -.12, .3, 'slate', .05)
    v.box(XW - .1, XE + .1, WY1 + .05, WY1 + .085, -.14, -.10, 'mustard', .008)
    for i, (a, c) in enumerate(bays()):
        if c - a < 1.2:
            continue
        first = i == 0
        if first:
            c = XE + .1
        # The end of the hall has no glass.
        k.louvre(v, max(a, WX0), min(c, WX1) if first else c, .12, WY0 - .15, .04, .2, pitch=.10, tilt=.6, rim='slate')
        v.box(max(a, WX0) + .1, (min(c, WX1) if first else c) - .1, .20, .23, .12, .15, 'amber', 0)
        if first:
            k.cladding(v, WX1, c, .1, WY1 - .05, 1, [.8, 2.4, .9], ('dark', 'slate', 'wall'), .02, .3)
            k.board(v, (WX1 + c) / 2 - .05, 2.1, 1.3, 1.95, 'ВОДА', 'c-poster', sub='ЛЁД С ПОЯСА · КАЖДЫЙ ДЕНЬ', d=-.10, tag='water', spill=(0x9fe0e0, 5))
            v.box(WX1 - .1, WX1 + .1, 0, WY1, -.06, 1.05, 'dark', .03)
            c = WX1 - .1
        if a < WX0:
            k.cladding(v, a, WX0, .1, WY1 - .05, 1, [.8, 2.4, .9], ('dark', 'slate', 'wall'), .02, .3)
            v.box(WX0 - .1, WX0 + .1, 0, WY1, -.06, 1.05, 'dark', .03)
            a = WX0 + .1
        m = [a, *([(a + c) / 2] if c - a > 5 else []), c]
        for x in m[1:-1]:
            v.box(x - .11, x + .11, WY0, WY1, -.05, 1.0, 'dark', .03)
            v.box(x - .025, x + .025, 1.2, 4.0, -.07, -.04, 'steel', .006)
        for p, q in zip(m, m[1:]):
            p, q = p + (.11 if p in m[1:-1] else 0), q - (.11 if q in m[1:-1] else 0)
            v.box(p, q, 3.32, 3.38, .28, .36, 'dark', .008)
            for t, o in ((p, 1), (q, -1)):
                v.slab((t - o * .05, WY1 - .52), (t + o * .52, WY1 + .05), .13, .10, .42, 'dark', .02)
                v.slab((t - o * .05, WY1 - .60), (t + o * .60, WY1 + .05), .02, .08, .12, 'mustard', .004)
        v.tube((a + .1, 1.06, -.16), (c - .1, 1.06, -.16), .028, 'steel', n=10)
        for j in range(5):
            x = a + .5 + (c - a - 1.0) * j / 4
            v.box(x - .02, x + .02, WY0, 1.05, -.175, -.145, 'dark', .006)
        if c - a > 5:
            k.word(v, (a + c) / 2, WY1 + .16, .22, 'МАШИННЫЙ ЗАЛ 2', 'ink', -.124, wide=1.0, dens=50)
            for t, o in ((a + .9, -1), (c - .9, 1)):
                k.hatch(v, t - .5, t + .5, WY1 + .16, WY1 + .38, 'mustard', .3, -.124, lean=o)
    seats(k)


def seats(k):
    """Two rows of yellow shells on a dark beam; who sits looks at the engine."""
    for x0, _, z0, x1, h, z1 in thing('seats'):
        m = (z0 + z1) / 2
        k.box((x0, .27, m + .02), (x1, .36, m + .16), 'dark', .02)
        k.box((x0, .30, m + .155), (x1, .33, m + .17), 'mustard', .004)
        n = round((x1 - x0) / .66)
        for i in range(0, n + 1, 3):
            x = min(max(x0 + (x1 - x0) * i / n, x0 + .08), x1 - .08)
            k.box((x - .05, 0, z0 + .12), (x + .05, .06, z1 - .06), 'dark', .02)
            k.box((x - .04, .04, m + .03), (x + .04, .30, m + .15), 'dark', .015)
        for i in range(n):
            x = x0 + (x1 - x0) * (i + .5) / n
            m_ = 'mustard' if i % 5 != 3 else 'slate'
            k.obox((x, .415, m - .02), (.56, .07, .50), m_, rx=.07, cut=.03)
            k.obox((x, .70, z1 - .10), (.56, .58, .06), m_, rx=.16, cut=.025)
            k.obox((x, .72, z1 - .135), (.36, .34, .02), 'dark', rx=.16, cut=.006)
            for o in (-1, 1):
                k.box((x + o * .30 - .02, .40, m - .20), (x + o * .30 + .02, .66, m + .24), 'dark', .012)
                k.box((x + o * .30 - .03, .64, m - .22), (x + o * .30 + .03, .68, m + .20), 'steel', .01)


def desk(k, w, a, c):
    """«Регистрация»: a yellow cabin with an office in it, a seam of light under the counter, words that stand on the roof's edge."""
    x0, _, z0, x1, h, _ = thing('desk')[0]
    D, deep, roof = z0 - Z1, 3.5, 2.78
    # What closes the bay beside the cabin.
    for p, q in ((a, x0), (x1, c)):
        w.box(p, q, 0, 4.3, .02, .4, 'dark', .02)
        w.box((p + q) / 2 - .03, (p + q) / 2 + .03, .6, 3.6, -.01, .05, 'signal', 0)
    # The counter.
    w.box(x0, x1, 0, .12, D + .10, -.3, 'soot', 0)
    n = 5
    for i in range(n):
        p, q = x0 + .2 + (x1 - x0 - .4) * i / n, x0 + .2 + (x1 - x0 - .4) * (i + 1) / n
        w.box(p + .015, q - .015, .12, .93, D + .03, D + .2, 'mustard' if i != 2 else 'slate', .04)
        if i != 2:
            k.hatch(w, p + .12, q - .12, .18, .32, 'soot', .24, D + .026)
    k.word(w, (x0 + x1) / 2, .40, .30, 'Т1', 'ink', D + .026, dens=50)
    w.box(x0 + .2, x1 - .2, .93, .955, D + .02, D + .08, 'warm', 0)
    k.area(w.p((x0 + x1) / 2, .92, D - .03), (0, -1, -.35), x1 - x0 - .6, .05, 0xffc98a, 7)
    w.box(x0 + .16, x1 - .16, .97, h - .02, D - .10, -.55, 'dark', .03)
    w.box(x0 + .18, x1 - .18, h - .08, h - .05, D - .115, D - .09, 'steel', .006)
    # Cheeks with cut corners, the roof, its yellow rim.
    for t, o in ((x0 + .10, 1), (x1 - .10, -1)):
        w.box(t - .10, t + .10, 0, roof + .1, D - .06, .2, 'mustard', .04)
        w.box(t - .11, t + .11, 0, .42, D - .075, D + .3, 'hazard', .02)
        w.slab((t + o * .05, roof - .62), (t + o * .68, roof + .02), .14, D + .12, D + .30, 'mustard', .02)
    w.box(x0 - .06, x1 + .06, roof, roof + .80, D - .24, .3, 'dark', .07)
    for y in (roof + .02, roof + .74):
        w.box(x0 - .08, x1 + .08, y, y + .045, D - .265, D - .2, 'mustard', .01)
    k.word(w, (x0 + x1) / 2, roof + .19, .44, 'РЕГИСТРАЦИЯ', 'ink', D - .24, deep=.05, wide=.98, dens=34)
    w.box(x0 + .5, x1 - .5, roof + .86, roof + .92, D - .62, D - .52, 'dark', .015)
    w.box(x0 + .55, x1 - .55, roof + .845, roof + .862, D - .61, D - .53, 'warm', 0)
    for t in np.linspace(x0 + .7, x1 - .7, 4):
        w.box(t - .02, t + .02, roof + .78, roof + .90, D - .60, D - .1, 'dark', .006)
    k.area(w.p((x0 + x1) / 2, roof + .82, D - .57), (0, -.8, .6), x1 - x0 - 1.2, .08, 0xffd9a6, 15)
    # The opening: posts, bars over the heads, the running line of orange points.
    for t in np.linspace(x0 + .2, x1 - .2, 4)[1:-1]:
        w.box(t - .05, t + .05, h, roof, D + .32, D + .44, 'dark', .015)
    for y in (2.16, 2.28):
        w.box(x0 + .2, x1 - .2, y, y + .025, D + .34, D + .38, 'steel', .004)
    k.board(w, (x0 + x1) / 2, 2.55, x1 - x0 - .9, .28, 'СУДА · ЭКИПАЖИ · ГРУЗ · СТРАХОВКА', 'c-led', d=D + .28, spill=(0xff5a22, 5))
    # The office: a floor, walls, shelves with files, two desks with screens, a door in the back.
    w.box(x0, x1, -.02, .0, -.6, deep, 'plate', 0)
    w.box(x0, x1, 0, roof, deep, deep + .1, 'wall', 0)
    w.box(x0, x1, roof - .05, roof, -.6, deep, 'dark', 0)
    for t in (x0 - .06, x1):
        w.box(t, t + .06, 0, roof, -.5, deep, 'pale', 0)
    k.goods(w, x0 + .2, x0 + 3.0, (.45, .85, 1.25, 1.65, 2.05), deep - .42, deep - .06, ('slate', 'ink', 'rust', 'mustard', 'pale', 'teal'), (.10, .30), (.16, .32), (.005, .06), rim='dark')
    k.goods(w, x1 - 1.9, x1 - .2, (.45, .85, 1.25, 1.65, 2.05), deep - .42, deep - .06, ('slate', 'pale', 'rust', 'mustard', 'slate', 'ink'), (.12, .34), (.16, .32), (.005, .06), rim='dark')
    k.door(w, x0 + 3.2, x0 + 4.5, 0, 2.05, 'rust', 'amber', deep - .12)
    for t in (x0 + 1.6, x1 - 1.6):
        w.box(t - .85, t + .85, .70, .75, .02, .62, 'steel', .01)
        w.box(t - .80, t - .72, 0, .70, .06, .58, 'dark', .01)
        w.box(t + .72, t + .80, 0, .70, .06, .58, 'dark', .01)
        for o, m in ((-.42, 'cyan'), (.26, 'amber')):
            w.box(t + o - .26, t + o + .26, .86, 1.22, .10, .13, 'black', .012)
            for j in range(4):
                w.box(t + o - .21, t + o - .21 + (.38, .24, .30, .16)[(j + int(o > 0)) % 4], .92 + j * .065, .94 + j * .065, .128, .136, m, 0)
            w.box(t + o - .03, t + o + .03, .75, .87, .10, .14, 'dark', .004)
    for d in (1.0, 2.3):
        w.box(x0 + .6, x1 - .6, roof - .10, roof - .05, d, d + .09, 'warm', 0)
    k.area(w.p((x0 + x1) / 2, roof - .14, 1.5), (0, -1, 0), x1 - x0 - 1.0, 2.0, 0xffcf98, 58)
    k.area(w.p((x0 + x1) / 2, 1.7, .2), (0, -.3, -1), x1 - x0 - .8, 1.0, 0xffc58a, 10)
    # Over the cabin.
    k.cladding(w, a, c, roof + .85, 4.24, [1, 1.6, 1], 1, ('slate', 'wall', 'slate'), .04, .3, cut=.04)


def lockers(k, w, a, c):
    """Lockers for bags in five rows, a small light on each that is taken; the crew's door beside them."""
    m = a + 4.42
    cols, rows, y0, y1 = 10, 5, .16, 2.36
    w.box(a, m, 0, y0, -.02, .5, 'dark', .02)
    w.box(a, m, y0, y1, .12, .2, 'soot', 0)
    for i in range(cols):
        for j in range(rows):
            p, q = a + (m - a) * i / cols + .012, a + (m - a) * (i + 1) / cols - .012
            u, v = y0 + (y1 - y0) * j / rows + .012, y0 + (y1 - y0) * (j + 1) / rows - .012
            s = (i * 7 + j * 11) % 13
            w.box(p, q, u, v, .0, .13, 'mustard' if s in (2, 9) else 'wall' if s in (5, 6) else 'slate', .014)
            for g in range(3):
                w.box(p + .06, q - .16, v - .10 - g * .035, v - .085 - g * .035, -.004, .01, 'soot', 0)
            w.box(q - .11, q - .05, u + .10, u + .24, -.012, .02, 'dark', .006)
            w.box(q - .095, q - .065, u + .27, u + .30, -.008, .01, ('amber', 'cyan', 'cyan', 'amber', 'cyan')[s % 5], 0)
    w.box(a - .02, m + .06, y1, y1 + .12, -.10, .5, 'dark', .025)
    w.box(m, m + .10, 0, y1 + .1, -.06, .5, 'dark', .02)
    k.board(w, (a + m) / 2, 2.86, 3.3, .40, 'КАМЕРЫ ХРАНЕНИЯ', 'c-name', d=-.08, tag='В', spill=(0xffd9a0, 5))
    w.box(a + .3, m - .3, y1 + .15, y1 + .18, -.34, -.27, 'warm', 0)
    w.box(a + .2, m - .2, y1 + .18, y1 + .24, -.38, -.23, 'dark', .012)
    for t in (a + .5, m - .5):
        w.box(t - .02, t + .02, y1 + .18, y1 + .22, -.3, .0, 'dark', .004)
    k.area(w.p((a + m) / 2, y1 + .12, -.31), (0, -1, .22), m - a - .8, .06, 0xffdcae, 13)
    # The door, a call panel, two pipes in the corner.
    p = m + .42
    k.door(w, p, p + 1.5, 0, 2.15, 'mustard', 'cold', .04)
    k.board(w, p + .75, 2.86, 1.7, .36, 'ЭКИПАЖ', 'c-name', d=-.08, arrow='>', spill=(0xffd9a0, 3))
    k.cladding(w, m + .12, p - .05, 0, 2.6, 1, [.6, 2], ('dark', 'slate'), .06, .3)
    k.cladding(w, p + 1.9, c, 0, 2.6, 1, [.6, 2], ('dark', 'slate'), .06, .3)
    for t, r, q in ((c - .42, .10, 'rust'), (c - .17, .07, 'steel')):
        w.tube((t, 0, -.02), (t, 4.3, -.02), r, q, n=16, caps=False)
        for y in (.5, 2.1, 3.5):
            w.tube((t, y - .04, -.02), (t, y + .04, -.02), r * 1.16 + .008, 'dark', n=16)
    k.cladding(w, a, m + .1, 3.18, 4.24, 2, 1, ('wall', 'slate'), .04, .3, cut=.04)
    k.cladding(w, m + .12, c - .6, 3.18, 4.24, 1, 1, 'slate', .04, .3, cut=.04)


def jobs(k, w, a, c):
    """The board of jobs: a cabinet as high as two men, its lit face over the screen; beside it orange points count the new ones."""
    x0, _, z0, x1, h, _ = PLAN['board']
    D = z0 - Z1
    w.box(x0 + .04, x1 - .04, .1, h, D + .04, .1, 'slate', .05)
    w.box(x0, x1, 0, .30, D, .1, 'dark', .04)
    w.box(x0 + .1, x1 - .1, .10, .22, D - .008, D + .02, 'hazard', 0)
    for t in (x0 + .07, x1 - .07):
        w.box(t - .07, t + .07, .3, h - .1, D - .02, D + .14, 'dark', .03)
        w.box(t - .02, t + .02, .5, h - .3, D - .035, D - .01, 'mustard', .006)
    w.box(x0 - .02, x1 + .02, h - .12, h, D - .06, .1, 'dark', .04)
    w.box(x0 - .03, x1 + .03, h - .085, h - .04, D - .08, D - .03, 'mustard', .01)
    k.board(w, (x0 + x1) / 2, 2.94, x1 - x0 - .62, 1.36, 'ДОСКА КОНТРАКТОВ', 'c-jobs', sub='ДОСТАВКА~ГЛАВНАЯ СТАНЦИЯ|ЛЁД С ПОЯСА~ВОДА В ГОРОД|РЕМОНТ · СБОРКА · ДОБЫЧА~СМЕНА 2', d=D + .0, spill=(0xffb43c, 26))
    # Beside the screen: slots, a printer's mouth, plates.
    m = (x0 + x1) / 2
    for o in (-1, 1):
        w.box(m + o * 1.45 - .62, m + o * 1.45 + .62, .46, 1.84, D + .015, D + .1, 'dark', .03)
        for j in range(5):
            w.box(m + o * 1.45 - .5, m + o * 1.45 + .5, .60 + j * .09, .635 + j * .09, D + .005, D + .04, 'soot', 0)
        w.box(m + o * 1.45 - .46, m + o * 1.45 + .46, 1.22, 1.68, D + .002, D + .05, 'slate', .02)
        w.box(m + o * 1.45 - .36, m + o * 1.45 + .10, 1.52, 1.56, D - .004, D + .02, ('cyan', 'amber')[o > 0], 0)
        w.box(m + o * 1.45 + .24, m + o * 1.45 + .34, 1.50, 1.58, D - .008, D + .02, 'amber', 0)
    for t, s in ((x0 + .04, '+x'), (x1 - .04, '-x')):
        q = k.side([t, 0, 0, t, 0, 0], s)
        k.louvre(q, z0 + .2, Z1 - .15, .5, 1.5, -.02, .06, rim='dark')
        k.word(q, (z0 + Z1) / 2, 2.2, .5, 'Т1', 'ink', -.004)
    # The points; behind and over it calm fields.
    k.cladding(w, x1 + .04, c, .1, 4.24, 1, [.55, 2.4, 1.1], ('dark', 'slate', 'wall'), .04, .3)
    k.board(w, (x1 + c) / 2 + .02, 1.92, 1.42, 1.9, 'НОВЫЕ', 'c-led', sub='ПЕРЕВАЛ~12|ПОЯСНАЯ~7|КУПОЛ~4|РУДНЫЙ~2', d=-.05, spill=(0xff5a22, 9))
    k.cladding(w, a, x0 - .04, .1, 4.24, 1, [.55, 2.4, 1.1], ('dark', 'slate', 'wall'), .04, .3)
    k.cladding(w, x0 - .04, x1 + .04, h + .05, 4.24, 1, 1, 'dark', .04, .3)


def workshop(k, w, a, c):
    """«Мастерская» behind a mesh: a rotor on its stand, a bench, tools; the red machine of the couriers beside it."""
    v = thing('vending')[0]
    m = v[0] - .62
    deep, hi = 3.7, 3.45
    w.box(a, m, -.02, .0, .0, deep, 'plate', 0)
    w.box(a, m, 0, hi + .3, deep, deep + .1, 'slate', 0)
    w.box(a, m, hi + .2, hi + .3, .0, deep, 'dark', 0)
    for t in (a - .06, m):
        w.box(t, t + .06, 0, hi + .2, .1, deep, 'wall', 0)
    # The frame of the opening and the mesh: a fixed field and a gate on a rail.
    for t in (a + .06, m - .06):
        w.box(t - .10, t + .10, 0, hi + .1, -.12, .3, 'dark', .03)
        w.box(t - .105, t + .105, 0, .9, -.13, -.06, 'hazard', .01)
    w.box(a - .04, m + .04, hi, hi + .74, -.16, .4, 'dark', .05)
    w.box(a - .06, m + .06, hi + .04, hi + .08, -.18, -.12, 'mustard', .008)
    k.board(w, (a + m) / 2, hi + .40, 3.3, .44, 'МАСТЕРСКАЯ', 'c-shop', d=-.20, tag='orange|wrench', spill=(0xffa050, 6))
    g = (a + m) / 2 + .1
    k.netting(w, a + .16, g, .08, hi - .06, .06, 2)
    k.netting(w, g - .1, m - .16, .08, hi - .06, -.03, 2, rim='mustard')
    w.slab((g - .06, .12), (m - .2, hi - .12), .06, -.05, .0, 'mustard', .01)
    w.box(m - .52, m - .40, 1.0, 1.25, -.10, .0, 'rust', .02)
    # The rotor.
    t, y, d = a + 1.55, 1.42, 1.75
    for o in (-1, 1):
        w.box(t - 1.0, t + 1.0, .0, .12, d + o * .55 - .06, d + o * .55 + .06, 'mustard', .02)
        for e in (-1, 1):
            w.k.bar(w.p(t + e * .8, .08, d + o * .55), w.p(t, y - .12, d + o * .55), .10, .12, 'mustard', cut=.015)
    rotor(k, w.p(t, y, d), (0, 0, 1), 1.02)
    # The bench along the back, a board with tools, a tall cupboard, two cases.
    w.box(a + .1, m - 1.2, .86, .94, deep - .78, deep - .04, 'steel', .012)
    for u in np.linspace(a + .2, m - 1.3, 4):
        w.box(u - .04, u + .04, 0, .86, deep - .72, deep - .1, 'dark', .01)
    w.box(a + .1, m - 1.2, .30, .34, deep - .70, deep - .08, 'dark', 0)
    k.goods(w, a + .2, m - 1.3, (.34, .94), deep - .66, deep - .16, ('rust', 'mustard', 'teal', 'slate', 'dark'), (.18, .5), (.14, .34), (.08, .4), rim='steel')
    w.box(a + .2, m - 1.3, 1.45, 2.55, deep - .05, deep, 'dark', 0)
    r = k.r
    u = a + .35
    while u < m - 1.5:
        q = r.uniform(.3, .75)
        w.box(u, u + r.uniform(.05, .10), 2.4 - q, 2.4, deep - .09, deep - .05, r.choice(['steel', 'mustard', 'rust', 'steel']), .01)
        w.box(u - .03, u + .12, 2.32, 2.42, deep - .10, deep - .05, r.choice(['steel', 'dark', 'steel']), .01)
        u += r.uniform(.2, .34)
    w.box(m - 1.05, m - .15, 0, 2.2, deep - .62, deep - .02, 'rust', .03)
    for y_ in (.72, 1.45):
        w.box(m - 1.02, m - .18, y_ - .01, y_ + .01, deep - .635, deep - .6, 'soot', 0)
    k.crate(tuple(np.minimum(w.p(m - 1.5, 0, .9), w.p(m - .35, .7, 1.7))), tuple(np.maximum(w.p(m - 1.5, 0, .9), w.p(m - .35, .7, 1.7))), 'slate', 'mustard')
    for d_ in (.9, 2.5):
        w.box(a + .5, m - .5, hi + .12, hi + .17, d_, d_ + .09, 'cold', 0)
    k.area(w.p((a + m) / 2, hi + .08, 1.7), (0, -1, 0), m - a - 1.0, 1.8, 0xc4ece2, 46)
    k.area(w.p((a + m) / 2, 1.8, .15), (0, -.2, -1), m - a - .6, 2.2, 0xb8e4da, 6)
    # The machine, what stands round it.
    k.machine(v, '-z', 'rust')
    k.area(((v[0] + v[3]) / 2, 1.35, v[2] - .1), (0, -.25, -1), .9, 1.1, 0xcfe6ff, 7)
    k.cladding(w, m + .1, v[0] - .05, .1, 4.24, 1, [.55, 2.4, 1.1], ('dark', 'wall', 'slate'), .04, .3)
    k.cladding(w, v[0], v[3], 2.2, 4.24, 1, [1, .9], ('slate', 'dark'), .04, .3)
    k.cladding(w, v[3] + .05, c, .1, 4.24, 1, [.55, 2.4, 1.1], ('dark', 'slate', 'wall'), .04, .3)


def rotor(k, c, axis, r):
    """A wheel of blades with a red hub, its axis along x, y or z."""
    c, A = np.asarray(c, float), unit(axis)
    S = unit(np.cross(A, (0, 1, 0) if abs(A[1]) < .9 else (1, 0, 0)))
    U = np.cross(A, S)
    k.tube(c - A * .22, c + A * .22, r * .34, 'rust', n=24)
    k.tube(c - A * .30, c + A * .30, r * .16, 'steel', n=18)
    k.tube(c - A * .13, c + A * .13, r * .48, 'dark', n=28)
    n = 18
    for i in range(n):
        t = math.tau * i / n
        q, e = S * math.cos(t) + U * math.sin(t), -S * math.sin(t) + U * math.cos(t)
        k.bar(c + q * r * .44, c + q * r * .98, .24, .03, 'steel', up=unit(e + A * .8), cut=.008)
    for i in range(24):
        a, b = math.tau * i / 24, math.tau * (i + 1) / 24
        p = [c + (S * math.cos(t) + U * math.sin(t)) * r for t in (a, b)]
        k.bar(p[0], p[1], .16, .05, 'steel', up=(p[0] + p[1]) / 2 - c, cut=.01, more=.01)


def crew(k, w, a, c):
    """The crew's corner: three suits wait in a lit niche; the door of the briefing."""
    m = a + 4.3
    deep, hi = 1.25, 2.72
    w.box(a, m, -.02, .0, .0, deep, 'grate', 0)
    w.box(a, m, -.3, -.25, .0, deep, 'dark', 0)
    w.box(a, m, 0, hi, deep, deep + .1, 'slate', 0)
    w.box(a, m, hi, hi + .1, .0, deep, 'dark', 0)
    n = 3
    for i in range(n + 1):
        t = a + (m - a) * i / n
        w.box(t - .07, t + .07, 0, hi, -.04, deep, 'dark', .02)
        w.box(t - .05, t + .05, 0, 1.0, -.055, -.03, 'hazard', 0)
    for i in range(n):
        t = a + (m - a) * (i + .5) / n
        x, _, z = w.p(t, 0, .62)
        k.suit(x, 0, z, 0, *(('pale', 'mustard'), ('slate', 'rust'), ('pale', 'teal'))[i])
        k.number(w, t - .42, 1.72, .56, f'{i + 1}', 'ink', deep - .004, dens=50)
        w.box(t - .45, t + .45, hi - .06, hi - .03, .25, .34, 'cold', 0)
        k.area(w.p(t, hi - .08, .26), (0, -1, .15), .9, .08, 0xd6ecff, 15)
    w.box(a - .06, m + .06, hi + .02, hi + .74, -.14, .4, 'dark', .05)
    w.box(a - .08, m + .08, hi + .06, hi + .10, -.16, -.1, 'mustard', .008)
    k.board(w, (a + m) / 2, hi + .42, 3.5, .44, 'СКАФАНДРЫ', 'c-shop', d=-.18, tag='yellow|helmet', spill=(0xffd890, 6))
    k.cladding(w, a, m, hi + .78, 4.24, 2, 1, ('slate', 'wall'), .04, .3)
    p = m + .55
    k.door(w, p, p + 1.5, 0, 2.15, 'rust', 'cold', .04)
    k.board(w, p + .75, 2.86, 1.9, .36, 'БРИФИНГ', 'c-name', d=-.08, spill=(0xffd9a0, 3))
    k.cladding(w, m + .1, p - .06, .1, 4.24, 1, [.55, 2.4, 1.1], ('dark', 'slate', 'wall'), .06, .3)
    k.cladding(w, p, p + 1.9, 3.14, 4.24, 1, 1, 'slate', .04, .3)
    if c - p > 2.1:
        k.cladding(w, p + 1.92, c, .1, 4.24, 1, [.55, 2.4, 1.1], ('dark', 'wall', 'slate'), .06, .3)


def south(k):
    """Bay after bay: the way in, the desk, the lockers, the jobs, the workshop, the crew."""
    w = k.side([XW, 0, Z0, XE, 0, Z1], '+z')
    w.box(XW - .1, XE + .1, 4.24, FOOT + .10, -.14, .5, 'slate', .05)
    w.box(XW - .1, XE + .1, 4.30, 4.335, -.16, -.12, 'mustard', .008)
    q = bays()
    a, c = q[0][0], XE + .1
    k.cladding(w, a, c, .1, 4.24, [1, 1.5, .8], [.55, 2.6, .9], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate', 'wall', 'slate', 'wall'), .04, .3)
    k.board(w, (a + c) / 2, 1.86, 1.4, 2.05, 'ЛУННЫЙ ГОРОД', 'c-poster', sub='РАБОТА И ЖИЛЬЁ', d=-.06, tag='gate', spill=(0xffa050, 6))
    desk(k, w, *q[1])
    lockers(k, w, *q[2])
    jobs(k, w, *q[3])
    workshop(k, w, *q[4])
    crew(k, w, *q[5])
    a, c = q[6]
    w.box(a - .3, c, 0, 4.24, .04, .3, 'slate', .02)


def east(k):
    """The end one comes in by: the portal of the crossing from inside, the word for the way back."""
    e = k.side([0, 0, 0, XE, 0, 0], '+x')
    G0, G1 = CROSS['gate']['z']
    GT = CROSS['gate']['top']
    for a, c, lo, hi in ((Z0 - .4, G0 - .55, -.1, TOP + 1), (G0 - .55, G1 + .55, GT + .5, TOP + 1), (G1 + .55, Z1 + .4, -.1, TOP + 1)):
        e.box(a, c, lo, hi, .0, .07, 'soot', 0, dens=4)
    k.gate(e, G0, G1, GT, corner=1.25, jamb=.6, d0=-.26, d1=.07, lit='warm')
    m = (G0 + G1) / 2
    k.cladding(e, G0 - .6, G1 + .6, GT + .66, 7.25, [1, 3.6, 3.6, 1], 1, ('dark', 'slate', 'slate', 'dark'), -.10, .11, cut=.04)
    k.word(e, m, 5.78, 1.05, 'ГОРОД', 'ink', -.10, deep=.10, wide=1.0, dens=28)
    for y in (5.96, 6.62):
        e.box(m - 2.6, m + 2.6, y - .025, y + .025, -.09, -.04, 'dark', .008)
    k.area(e.p(m, GT + .5, -.95), (.75, 1, 0), 6.0, .2, 0xffe2ba, 30)
    k.louvre(e, m - 2.4, m + 2.4, 7.5, 9.6, -.14, .14, pitch=.22, rim='slate')
    for t in (m - 3.1, m + 3.1):
        e.box(t - .05, t + .05, 7.5, 9.0, -.06, .02, 'signal', 0)


def west(k):
    """The goal: two portals with cut corners, cold lamps under their brows, a pillar between them with a guard; the word; the dispatcher's cabin."""
    u = k.side([XW, 0, 0, 0, 0, 0], '-x')
    hi = TOP + 1
    for a, c, lo, h in ((Z0 - .4, A0 - .45, -.1, hi), (A0 - .45, B1 + .45, PT + .45, hi), (B1 + .45, Z1 + .4, -.1, hi)):
        u.box(a, c, lo, h, .60, .7, 'soot', 0, dens=4)
    k.gate(u, A0, A1, PT, corner=1.05, jamb=.5, d0=-.36, d1=.7, lit='cold')
    k.gate(u, B0, B1, PT, corner=.75, jamb=.5, d0=-.36, d1=.7, lit='cold')
    m = (A1 + B0) / 2
    # The pillar: a hull between the jambs, a tall pale line, plates. Beyond the jambs it belongs to make_customs.py, as the lamps do that light the mouths.
    u.box(A1 + .3, B0 - .3, 0, PT + .6, -.30, .67, 'dark', .05)
    u.box(m - .24, m + .24, .3, 4.3, -.40, -.2, 'slate', .05)
    u.box(m - .035, m + .035, 2.3, 4.15, -.42, -.38, 'cold', 0)
    for y in (.55, 1.35):
        u.box(m - .17, m + .17, y, y + .6, -.425, -.38, 'dark', .03)
    # Beside the portals.
    k.cladding(u, Z0, A0 - .52, .1, PT + .4, 1, [.6, 2.6, 1.6], ('dark', 'slate', 'wall'), .04, .3)
    u.box(Z0 + .55, Z0 + .62, 1.2, 3.4, .0, .06, 'signal', 0)
    # Over them: two boards for the two ways, the word, its lamp.
    k.board(u, (A0 + A1) / 2, 5.24, 3.9, .44, 'СУДА · ПЛОЩАДКИ 1-9', 'c-name', d=-.20, tag='А', spill=(0xffd9a0, 5))
    k.board(u, -13.06, 5.24, 1.72, .44, 'ЭКИПАЖ', 'c-name', d=-.20, tag='Б', spill=(0xffd9a0, 4))   # free of the last frame's leg for who comes along the lead line
    u.box(-19.9, -11.7, 5.60, 6.80, -.14, .5, 'slate', .06)
    k.word(u, -15.8, 5.74, .92, 'ДОСМОТР', 'ink', -.14, deep=.09, wide=1.0, dens=28)
    for t in (-19.35, -12.25):
        k.hatch(u, t - .40, t + .40, 5.74, 6.66, 'mustard', .36, -.144)
    for t in np.linspace(-18.2, -13.4, 4):
        u.box(t - .03, t + .03, 6.82, 6.88, -.98, .1, 'dark', .01)
    u.box(-18.6, -13.0, 6.80, 6.89, -1.04, -.90, 'dark', .02)
    u.box(-18.5, -13.1, 6.785, 6.802, -1.02, -.92, 'cold', 0)
    k.area(u.p(-15.8, 6.76, -.97), (-.62, -.78, 0), 5.2, .1, 0xcdeefa, 34)
    # The cabin, and what closes the gable.
    F = k.cab(u, -17.5, -14.5, 6.92, 1.6, high=1.85, wall='mustard')
    k.cladding(u, -20.6, -11.4, 6.9, TOP + .4, [1.4, 2.4, 2.4, 1.4], [1.3, 1], ('dark', 'slate', 'slate', 'dark', 'slate', 'wall', 'wall', 'slate'), .10, .3, cut=.05)
    for t in (-18.35, -13.65):
        u.box(t - .05, t + .05, 7.1, 7.9, .04, .2, 'signal', 0)
    return F


def guard(k, x, z, yaw):
    """One of the port's guard: hard plates in black, a visor; a lamp in the floor under the boots."""
    k.suit(x, .05, z, yaw, 'slate', 'dark')
    k.box((x - .42, 0, z - .42), (x + .42, .05, z + .42), 'dark', .02)
    k.box((x - .40, .0, z - .44), (x + .40, .035, z + .44), 'steel', .01)
    for o in (-1, 1):
        k.box((x + .43, .012, z + o * .22 - .14), (x + .45, .04, z + o * .22 + .14), 'signal', 0)
    k.box((x + .20, .05, z - .24), (x + .26, .062, z + .24), 'signal', 0)
    k.area((x + .52, .14, z), (-.45, 1, 0), .1, .6, 0xff6a28, 6)


def departures(k):
    """The board across the nave: what leaves, and on its back the way to the town."""
    x, y, h, w = -46.15, 6.42, 1.62, 5.9
    k.box((x - .30, y - h / 2 - .16, -16 - w / 2 - .16), (x - .02, y + h / 2 + .16, -16 + w / 2 + .16), 'dark', .06)
    f, b = k.side([x, 0, 0, 0, 0, 0], '-x'), k.side([0, 0, 0, x - .32, 0, 0], '+x')
    k.board(f, -16, y, w, h, 'ВЫЛЕТЫ', 'c-dep', d=-.05, sub='07:50~ПОЯСНАЯ~3~ПОСАДКА|08:05~ГЛАВНАЯ~1~ВЫХОД|08:20~КУПОЛ~7~ОСМОТР|08:40~РУДНЫЙ-7~4~ПО СЧЁТУ', spill=(0xffa040, 22))
    k.board(b, -16, y, w - .6, h - .2, 'ГОРОД', 'c-board', sub='ДВОР 7 · ПОЕЗДА · МАГАЗИН', d=-.05, arrow='^', note='РАЗВИЛКА 40 М', spill=(0xffb43c, 14))
    for z in (-18.2, -13.8):
        k.bar((x - .16, y + h / 2 + .1, z), (x - .62, 8.9, z), .09, .12, 'dark', cut=.015)
        k.bar((x - .16, y - h / 2 - .1, z), (x - .16, y - h / 2 - .32, z), .05, .05, 'steel', cut=.01)
    for z in (-18.7, -13.3):
        k.box((x - .22, y - h / 2 - .30, z - .1), (x - .10, y - h / 2 - .16, z + .1), 'red', 0)


def crane(k):
    """The claw on the rails under the ridge: it carries a rotor from the engine hall to the workshop and back."""
    k.room('terminal_crane', 16)
    g = len(k.rooms) - 1
    x, z = -63.0, sum(RAILS) / 2
    for zz in RAILS:
        k.box((x - 1.0, RAIL_Y - .52, zz - .22), (x + 1.0, RAIL_Y - .20, zz + .22), 'dark', .05)
        for o in (-.7, .7):
            k.tube((x + o, RAIL_Y - .10, zz - .17), (x + o, RAIL_Y - .10, zz + .17), .12, 'steel', n=16)
    for o in (-.62, .62):
        k.box((x + o - .13, RAIL_Y - .60, RAILS[0]), (x + o + .13, RAIL_Y - .26, RAILS[1]), 'mustard', .04)
    k.box((x - .55, RAIL_Y - .72, z - .5), (x + .55, RAIL_Y - .10, z + .5), 'dark', .07)
    k.tube((x, RAIL_Y - .42, z - .72), (x, RAIL_Y - .42, z + .72), .20, 'steel', n=20)
    k.box((x + .58, RAIL_Y - .55, z - .3), (x + .62, RAIL_Y - .30, z + .3), 'hazard', 0)
    for o in (-1, 1):
        k.box((x + o * .9 - .06, RAIL_Y - .66, z - .06), (x + o * .9 + .06, RAIL_Y - .54, z + .06), 'red', 0)
        for q in (-.16, .16):
            k.tube((x + o * .16, RAIL_Y - .7, z + q), (x + o * .16, 6.62, z + q), .014, 'steel', n=6, caps=False)
    k.box((x - .30, 6.32, z - .30), (x + .30, 6.64, z + .30), 'mustard', .07)
    k.tube((x, 6.1, z), (x, 6.34, z), .14, 'dark', n=18)
    for i in range(4):
        t = math.tau * (i + .5) / 4
        q = np.array((math.cos(t), 0, math.sin(t)))
        P = [np.array((x, 6.40, z)) + q * .30, np.array((x, 6.22, z)) + q * .86, np.array((x, 5.72, z)) + q * 1.06, np.array((x, 5.44, z)) + q * .78]
        for a, b in zip(P, P[1:]):
            k.bar(a, b, .17, .13, 'mustard', up=(0, 1, 0) if abs(unit(b - a)[1]) < .9 else q, cut=.02, more=.04)
        k.tube(P[1] + np.cross(q, (0, .13, 0)), P[1] - np.cross(q, (0, .13, 0)), .07, 'dark', n=12)
    rotor(k, (x, 5.74, z), (0, 1, 0), .92)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'slide', 'move': [6.4, 0, 0], 'back': [-7.4, 0, 0], 'speed': .55, 'wait': 7})


def lamps(k):
    """The fire of the engine in bars over the floor, warm pools on the left, the cold mouths at the end."""
    # Floods in the engine hall: narrow cones through the glass; the posts cut them into bars.
    for x, to, b in ((-39.8, -47.4, 1.15), (-52.6, -60.2, 1.25), (-64.6, -71.2, .85)):
        p, q = (x, 7.2, -29.0), (to, 0, -15.3)
        d = math.dist(p, q)
        k.spot(p, q, FIRE, b * math.pi * d * d / (7.2 / d), angle=30, soft=.25, reach=30, air=.05, radius=.10)
    k.area((-57, 2.6, Z0 - .5), (0, -.2, 1), 38, 3.2, FIRE, 95)
    # Over the left side.
    for x, z, y, c, b, haze in ((-42.7, -13.15, 4.45, WARM, .85, .4), (-51.9, -13.6, 4.9, WARM, .55, .4), (-59.75, -14.5, 5.0, AMBER, 1.15, .12), (-68.2, -13.6, 4.9, AMBER, .6, .4), (-75.4, -13.8, 4.9, WARM, .5, .4)):
        k.downlight((x, y, z), 0, c, b, angle=78, size=.30, stem=.30, air=haze)
        t = FOOT + (Z1 + .15 - z) / (Z1 + .15 - ST[2]) * (TOP - FOOT)
        k.tube((x, y + .3, z), (x, min(t, TOP), z), .022, 'dark', n=8, caps=False)
    # The mouths at the end.
    for t0, t1, p in ((A0, A1, 34), (B0, B1, 18)):
        m = (t0 + t1) / 2
        k.area((XW - .9, 2.1, m), (1, -.05, 0), 3.6, t1 - t0 - .3, ICE, p)
    k.spot((XW - 1.2, PT - .8, (A0 + A1) / 2), (XW + 6.6, 0, -16.6), ICE, 330, angle=76, soft=.45, reach=16, air=.05, radius=.22)
    k.spot((XW - 1.2, PT - .8, (B0 + B1) / 2), (XW + 6.0, 0, -13.2), ICE, 230, angle=66, soft=.45, reach=14, air=.05, radius=.20)
    # What comes in from the crossing.
    G0, G1 = CROSS['gate']['z']
    k.area((XE + .5, 2.4, (G0 + G1) / 2), (-1, -.1, 0), 4.4, 8.0, TEAL, 30)
    # Steam from the gutter by the glass, from a joint of the main.
    k.jet((-50.2, .0, Z0 + .3), (.3, 2.0, .5), .10, .55, (.46, .26, .13), 1.0, speed=1.0)
    k.jet((-66.6, .0, Z0 + .3), (-.3, 2.2, .5), .10, .55, (.46, .26, .13), 1.0, speed=1.1)


def main():
    k = City('terminal', 47, HUB['rooms'], glow={'signal': 9, 'cyan': 5, 'cold': 11})
    k.room('terminal', DENS, eyes=eyes())
    floor(k)
    frames(k)
    slopes(k)
    ridge(k)
    window(k)
    south(k)
    east(k)
    F = west(k)
    guard(k, XW + .85, (A1 + B0) / 2, -math.pi / 2)
    departures(k)
    lamps(k)
    stuff = [t['box'] for t in THINGS] + PLAN['solid'] + [PLAN['board']]
    for x, y, z in grid([XW, 0, Z0, XE, 0, Z1], 2.0, (1.15,), .5):
        if not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[4] > 1.1 for t in stuff):
            k.probe((x, y, z))
    for p in ((-44.4, 1.15, -10.3), (-41.2, 1.15, -10.3), (-67.2, 1.15, -9.6), (XW + .8, F + 1.0, -16)):
        k.probe(p)
    crane(k)
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (4096, 1024), 'nocull': (4096, 1024)}.get(MODE, (4096, 2048)))
    # What only shades: the bodies of the port round the hall, the engine hall's far wall is dark.
    blocks = [[XW - 1, TOP + 1.2, Z0 - 2, XE + 1, 13, Z1 + 5], [XW - 1, -3, Z0 - .2, XE + 1, -.6, Z1 + 5], [XW - 1, -1, Z1 + 4.0, XE + 1, 13, Z1 + 4.6], [XW - 1, 4.95, Z0 - 1.2, XE + 1, 13, Z0 - 1.05]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.05, .05, .05), sun=0)
    k.write(HERE)


main()
