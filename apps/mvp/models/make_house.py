"""The foot of «Жилой блок 7»: the common hall, the duty desk, the way to the trains (city stage 6, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_house.py -- [grey|draft|final|nocull]

The first room of the day. One leaves the lift under a low deck, two steps on
the hall opens up: slopes of dark slats to a ridge eight metres high, a
gallery with doors along the north wall, every door beside a yellow plate with
its number between two lamps, as the commons of the L19 block in Lorville
(ПВ-050). Behind one's back, over the lift, a tall window looks into the
lift's own well: the day falls through it and lays the hard shadow of its bars
on the floor. At the far end the wall of post boxes under a big yellow 7.

South of it the way out: the parcels, the duty desk, a corner with a screen
and three old game cabinets, the respirators by the door. North the way to the
trains, ribs and mains along the block's water works, in the light of the water.

The open air is cut in hub.json (house, house_south, house_rest, to_train,
lift_well), what stops the body besides is in house.json; both make the
colliders too (tools/gen-places.mjs). Writes house_parts.bin, house_parts.json
and house_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from block import DENS, GOLD, bays, bench, front, into, lid, mask, rib, tub, wash  # noqa: E402
from city import AMBER, WARM, City, grid  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'house.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q['box'] for q in HUB['rooms']}
HB, SB, RB, TB, WB = (R[n] for n in ('house', 'house_south', 'house_rest', 'to_train', 'lift_well'))
X0, _, Z0, X1, TOP, Z1 = HB
SX0, _, SZ0, SX1, ST, SZ1 = SB
KNEE, FR = PLAN['knee'], PLAN['frames']
ZN, ZS = -68.3, -65.7            # the ridge
GAL, (_, GZ), (GX0, GX1) = PLAN['gallery']['floor'], PLAN['gallery']['z'], PLAN['gallery']['x']
LOW = 3.08                       # the underside of the gallery and of the deck over the lift
DX = PLAN['deck'][0]
PASS = R['lift_pass']
GATE = R['house_door']
TD = R['to_train_door']
PLANT = PLAN['nooks']['water']
DUTY = PLAN['nooks']['duty']
FILTERS = PLAN['nooks']['filters']
LEAD_Z, LEAD_X, LINE_X = -67.7, 47.18, 59.3
DAY, AQUA = 0xe2ece4, 0x8fe6dc


def eyes_hall():
    out = grid([X0, 0, Z0, X1, 0, Z1], 1.8, (1.65, .9), .6)
    out += [(x, GAL + 1.65, -69.6) for x in np.arange(44.6, 62, 2.0)]
    out += [(x, GAL + 1.65, z) for x in (63.0, 64.6) for z in (-69.8, -68, -66.4, -64.6)]
    out += [(x, 1.65, z) for x in (45, 47.2, 49.4) for z in (-62.5, -60, -56.5, -52)]
    out += [(LINE_X, 1.65, z) for z in (-71.5, -74, -78)]
    return out + [(x, y, z) for x in (67, 68.6) for y in (1.65, 4.2, 6.4) for z in (-68.4, -66.9)]


# ---------------------------------------------------------------- the hall

def floor(k):
    """Fields of plates between dark bands under the ribs, a gutter with a warm light under the gallery, the yellow lead, a white line to the trains."""
    k.dens = 32
    k.box((X0 - .2, -.5, Z0 - .2), (X1 + .1, -.07, Z1 + .1), 'soot', 0, dens=2)
    xs = [X0]
    for x in FR:
        xs += [x - .34, x + .34]
    xs += [DX, 63.9, X1]
    zs = [Z0 + .52, -68.62, -66.9, -65.25, Z1]
    for a, c in zip(xs, xs[1:]):
        k.plates([a, c], zs, mat='slate' if c - a < .7 else 'plate')
    k.box((X1 + .012, -.07, PASS[2] + .01), (65.9, 0, PASS[5] - .01), 'steel', .01)
    k.box((X1 + .10, -.02, PASS[2] + .04), (X1 + .30, .004, PASS[5] - .04), 'hazard', 0)
    for x in FR:
        for o in (-.34, .34):
            k.box((x + o - .02, -.02, Z0 + .5), (x + o + .02, .003, Z1), 'steel', 0)
    for a, c in zip(xs, xs[1:]):
        if not (a > TD[0] - .6 and c < TD[3] + .8):
            k.box((a + .02, -.03, Z0 + .03), (c - .02, -.002, Z0 + .49), 'grate', 0)
        else:
            k.box((a + .012, -.07, Z0 + .012), (c - .012, 0, Z0 + .51), 'plate', .012)
    k.box((X0, -.30, Z0 + .22), (57.2, -.27, Z0 + .28), 'amber', 0)
    k.tube((X0, -.16, Z0 + .12), (57.2, -.16, Z0 + .12), .06, 'rust', n=10, caps=False)
    lid(k, 52.98, -66.7, 54.7, -65.45)
    lid(k, 58.9, -66.7, 60.8, -65.45)
    k.dens = 40
    n, w, e, s = (k.ground(0, u) for u in ('-z', '-x', '+x', '+z'))
    g = .014
    marks = sorted({LEAD_X - .12, *[x for x in xs if x > LEAD_X]})
    for a, c in zip(marks, marks[1:]):
        k.stripe(n, a + g, c - g, -LEAD_Z - .12, -LEAD_Z + .12, 'mustard')
    k.stripe(n, LEAD_X - .12, LEAD_X + .12, 65.25 + g, 66.9 - g, 'mustard')
    k.stripe(n, LEAD_X - .12, LEAD_X + .12, 66.9 + g, -LEAD_Z - .12, 'mustard')
    k.stripe(n, LEAD_X - .12, LEAD_X + .12, 63.5 + g, 65.25 - g, 'mustard')
    # To the trains: a white line that leaves the yellow one.
    for a, c in ((-LEAD_Z + .16, 68.62), (68.62, 69.98), (69.98, 70.5)):
        k.stripe(n, LINE_X - .07, LINE_X + .07, a + g, c - g, 'ink')
    k.word(n, LINE_X - .95, 68.82, .44, 'ПОЕЗДА', wide=.62)
    k.chevron(n, LINE_X + .55, 69.05, .42)
    # Out of the lift: to the yard, on and to the left.
    k.word(w, 66.35, -57.6, .78, 'ДВОР 7', wide=.9, at='middle')
    k.chevron(w, 66.35, -56.1, .42)
    # From the yard: the lift to the right; from the trains it is to the left.
    k.word(n, 48.9, 64.0, .62, 'ЛИФТ', wide=.9, at='middle')
    k.chevron(n, 50.55, 64.3, .44, way=2)
    k.word(e, -66.35, 60.95, .66, 'ЛИФТ', wide=.95, at='middle')
    k.chevron(e, -66.35, 62.15, .4)
    k.hatch(e, -64.66, -63.62, 58.24, 58.50, 'mustard', .26)
    k.hatch(w, 66.5, 68.9, -65.42, -65.2, 'mustard', .32)
    k.dens = DENS


def north(k):
    """Two storeys of doors; between them the way to the trains and the point where one changes the filters of a mask."""
    w = k.side(HB, '-z')
    for a, c, lo, hi in ((X0 - .3, FILTERS[0], -.1, LOW + .1), (FILTERS[3], TD[0] - .3, -.1, LOW + .1), (TD[3] + .3, X1 + .1, -.1, LOW + .1), (X0 - .3, X1 + .1, LOW, KNEE + .6)):
        w.box(a, c, lo, hi, 1.02, 1.10, 'soot', 0, dens=3)
    for x in FR[:3]:
        rib(k, w, x, 0, LOW)
    q = bays(X0, FR[3], FR)
    front(k, w, *q[0], 0, '01', LOW - .06, -1, 'mustard', 'mc')
    filters(k, w, *q[1])
    front(k, w, *q[2], 0, '02', LOW - .06, 1, 'rust', 'mjs')
    # The way to the trains.
    k.gate(w, TD[0], TD[3], TD[4], corner=.62, jamb=.27, d0=-.26, d1=.5, lit='cold')
    k.board(w, LINE_X, 2.80, 2.7, .40, 'ПОЕЗДА · КОЛЬЦО 1', 'c-name', d=-1.62, tag='train', spill=(0xffc060, 5))
    for t in (LINE_X - 1.2, LINE_X + 1.2):
        w.box(t - .02, t + .02, 3.0, LOW, -1.56, -1.50, 'dark', .006)
    a = k.side([61.52, 0, 0, 0, 0, 0], '-x')
    a.box(-70.22, -69.18, 2.36, 2.80, -.02, .14, 'dark', .03)
    k.board(a, -69.70, 2.58, .94, .34, 'ПОЕЗДА', 'c-name', d=-.03, arrow='>', spill=(0xffc060, 2.5))
    # Between the portal and the lift: the hose of the house, the board of the block.
    w.box(TD[3] + .30, DX + .1, 0, LOW, .04, .4, 'slate', .02)
    x = 61.95
    w.box(x - .46, x + .46, .55, 1.95, -.05, .1, 'rust', .04)
    w.box(x - .40, x + .40, .61, 1.89, -.062, -.04, 'dark', .02)
    c = w.p(x, 1.30, -.13)
    k.wheel(c, 'z', .33, .10, 'rust', 6, 20)
    k.tube((c[0], c[1], c[2] - .05), (c[0], c[1], c[2] + .05), .20, 'pale', n=20)
    w.tube((x + .26, 1.1, -.12), (x + .26, .66, -.12), .03, 'pale', n=8)
    w.box(x - .44, x + .44, 2.02, 2.08, -.08, .0, 'red', 0)
    k.word(w, x, 2.18, .13, 'ПОЖАР', 'ink', .036, wide=1.0, dens=60)
    w.box(DX + .1, X1, 0, .55, .0, .4, 'dark', .02)
    k.cladding(w, DX + .1, X1, .58, LOW - .04, [.55, 2.4], 1, ('slate', 'wall'), .05, .3)
    k.board(w, 64.24, 1.78, 2.1, 1.16, 'ЖИЛОЙ БЛОК', 'c-board', sub='КВАРТИРЫ 7-001 … 7-240', d=-.05, tag='7', note='КАСКАД · ЯРУС 0', spill=(0xffb43c, 9))
    k.lampline(w, 63.3, 65.2, 2.66, 'warm', -.04, .035)
    # The gallery's storey.
    for i, x in enumerate(FR):
        rib(k, w, x, GAL, KNEE, .15, False)
    for i, (a, c) in enumerate(bays(GX0, GX1, FR)):
        if c - a < 2:
            k.cladding(w, a, X1 + .05, GAL, KNEE + .1, [1, 1.6, 1.6], [1.6, .7], ('slate', 'wall', 'slate', 'dark', 'slate', 'dark'), .06, .3)
            continue
        front(k, w, a, c, GAL, f'1{i + 1}', 2.28, (-1, 1, -1, 1)[i], ('teal', 'mustard', 'mustard', 'pale')[i], ('mp', 'ms', 'mjb', 'mpc')[i], .85)
    w.box(X0, X1, GAL + 2.28, KNEE + .12, -.05, .35, 'dark', .04)
    run = [(.07, 'rust'), (.045, 'steel')]
    for a, c in (q[0], q[2]):
        k.mains(w, a - .05, c + .05, 2.70, run, d=-.10, step=2.0)
    w.box(FR[2] + .22, TD[0] - .25, 0, LOW, .04, .4, 'slate', .02)


def filters(k, w, a, c):
    """«Фильтры»: racks of round cartridges behind a mesh, lamps that say which are fresh, a hatch where one gives the old one back."""
    x0, _, z0, x1, h, z1 = FILTERS
    deep = Z0 - z0
    y0, y1 = .92, 2.42
    w.box(a, c, 0, .10, .0, .32, 'dark', .02)
    w.box(a, c, .10, y0 - .04, .05, .32, 'slate', .03)
    k.hatch(w, a + .1, c - .1, .16, .34, 'mustard', .34, .046)
    w.box(a, c, y0 - .06, y0, -.24, deep, 'steel', .015)
    w.box(a, c, y0 - .055, y0 - .02, -.255, -.22, 'mustard', .006)
    w.box(a, c, y1, LOW, -.06, .32, 'dark', .03)
    w.box(a, c, y0, y1, deep - .04, deep, 'slate', 0)
    for t in (a, c - .04):
        w.box(t, t + .04, y0, y1, .0, deep, 'wall', 0)
    w.box(a, c, y1, y1 + .04, .0, deep, 'dark', 0)
    r = k.r
    m = a + 1.02
    # The racks.
    n, rows = 9, 4
    for j in range(rows):
        y = y0 + .20 + j * .335
        w.box(m, c - .06, y - .165, y - .15, .36, deep - .04, 'dark', 0)
        for i in range(n):
            t = m + .20 + (c - m - .46) * i / (n - 1)
            if r.random() < .12:
                continue
            mat = r.choice(['mustard', 'mustard', 'pale', 'pale', 'teal', 'rust'])
            w.tube((t, y, .40), (t, y, .62), .125, mat, n=18)
            w.tube((t, y, .385), (t, y, .41), .095, 'dark', n=16)
            w.tube((t, y, .375), (t, y, .39), .04, mat, n=10)
            w.box(t - .02, t + .02, y - .162, y - .152, .345, .365, 'cyan' if r.random() < .75 else 'amber', 0)
    # The hatch: a drum in the wall, a screen, a slot.
    w.box(a + .04, m - .06, y0, y1, .08, .4, 'mustard', .04)
    w.box(a + .16, m - .18, y0 + .84, y0 + 1.28, .06, .1, 'black', .015)
    for i, (l, q) in enumerate(((.42, 'cyan'), (.30, 'cyan'), (.36, 'amber'))):
        w.box(a + .21, a + .21 + l, y0 + 1.14 - i * .11, y0 + 1.17 - i * .11, .052, .065, q, 0)
    w.tube((a + .50, y0 + .40, .05), (a + .50, y0 + .40, .12), .23, 'dark', n=26)
    w.tube((a + .50, y0 + .40, .03), (a + .50, y0 + .40, .06), .17, 'steel', n=26)
    w.box(a + .34, a + .66, y0 + .385, y0 + .415, .02, .04, 'soot', 0)
    k.netting(w, m, c - .04, y0 + .03, y1 - .03, .03, 2)
    w.box(m + .1, c - .1, y1 - .05, y1 - .02, .16, .22, 'cold', 0)
    k.area(w.p((m + c) / 2, y1 - .07, .18), (0, -1, -.35), c - m - .3, .06, 0xd4eef0, 8)
    k.board(w, (a + c) / 2, 2.72, 3.1, .42, 'ФИЛЬТРЫ', 'c-shop', d=-.10, tag='yellow|mask', sub='СДАЙ СТАРЫЙ · ВОЗЬМИ СВЕЖИЙ', spill=(0xffd070, 6))
    # A respirator somebody left to dry, a case under it.
    mask(k, w, m + .5, y0 + .13, -.12, 'dark', 'mustard')
    w.box(c - .75, c - .25, y0, y0 + .16, -.20, .10, 'rust', .02)


def gallery(k):
    """The deck along the doors and the deck over the lift, their rails, the posts, the stair."""
    y = GAL
    # The gallery: an open floor on brackets, a yellow edge beam.
    k.box((GX0, LOW, Z0), (GX1, LOW + .05, GZ - .05), 'slate', 0, dens=16)
    for a, c in bays(GX0, GX1, FR, .06):
        n = max(1, round((c - a) / 1.1))
        for i in range(n):
            u, v = a + (c - a) * i / n, a + (c - a) * (i + 1) / n
            k.box((u + .015, y - .03, Z0 + .02), (v - .015, y, GZ - .18), 'grate', 0)
    for x in FR:
        k.box((x - .06, y - .06, Z0), (x + .06, y + .004, GZ - .05), 'dark', .01)
        k.box((x - .08, LOW - .10, Z0), (x + .08, LOW + .06, GZ - .05), 'dark', .02)
    k.box((GX0, y - .05, GZ - .18), (GX1, y + .012, GZ - .10), 'steel', .008)
    k.box((GX0, LOW - .06, GZ - .10), (GX1, y + .06, GZ), 'mustard', .02)
    k.box((GX0, LOW - .08, GZ - .14), (GX1, LOW - .02, GZ + .05), 'mustard', .015)
    k.box((GX0, y + .02, GZ - .12), (GX1, y + .08, GZ + .05), 'mustard', .015)
    k.rail((GX0 + .05, y + .06, GZ - .04), (GX1, y + .06, GZ - .04), 'panel', step=1.43)
    k.box((GX0 + .4, LOW - .10, GZ - .30), (57.0, LOW - .075, GZ - .24), 'warm', 0)
    for a, c in bays(GX0 + .4, 57.0, FR):
        k.area(((a + c) / 2, LOW - .13, GZ - .3), (0, -1, -.4), c - a - .3, .06, GOLD, 9)
    # The posts under it, black arrow heads on them, a knee to the beam.
    for x in FR[:3]:
        post(k, x, (GZ - .29 + GZ + .05) / 2, x > FR[0])
    # The deck over the lift: a low lid over who comes out.
    x0, y0, z0, x1, y1, z1 = PLAN['deck']
    k.box((x0, y0, z0), (x1, y0 + .06, z1), 'slate', 0, dens=16)
    for i in range(4):
        z = z0 + (z1 - z0) * i / 4
        k.box((x0 + .1, y1 - .04, z + .02), (x1, y1, z + (z1 - z0) / 4 - .02), 'grate' if i % 3 else 'slate', 0)
    for z in (z0 + .9, z0 + 2.65, z0 + 4.4, z0 + 6.15):
        k.box((x0 + .1, y0 - .11, z - .07), (x1, y0 + .04, z + .07), 'dark', .02)
    k.box((x0 - .06, y0 - .10, z0), (x0 + .10, y1 + .08, z1), 'mustard', .03)
    k.box((x0 - .10, y0 - .12, z0), (x0 + .10, y0 - .04, z1), 'mustard', .015)
    k.box((x0 - .10, y1 + .03, z0), (x0 + .10, y1 + .10, z1), 'mustard', .015)
    f = k.side([0, 0, 0, x0 - .061, 0, 0], '+x')
    for a, c in ((-68.8, -67.9), (-65.6, -64.9)):
        k.hatch(f, a, c, y0 + .0, y1 + .0, 'soot', .4, -.004)
    k.board(f, -66.72, 3.25, 2.1, .44, 'ЛИФТ', 'c-name', d=-.10, tag='lift', spill=(0xffc060, 4))
    k.rail((x0 + .04, y1 + .08, -68.99), (x0 + .04, y1 + .08, -64.75), 'bars', step=1.4)
    for z in (-68.0, -65.2):
        k.box((x0 + .5, y0 - .012, z - .10), (x1 - .5, y0 + .01, z + .10), 'warm', 0)
        k.box((x0 + .42, y0 - .02, z - .15), (x1 - .42, y0 + .02, z - .10), 'dark', .006)
        k.box((x0 + .42, y0 - .02, z + .10), (x1 - .42, y0 + .02, z + .15), 'dark', .006)
        k.area(((x0 + x1) / 2, y0 - .03, z), (0, -1, 0), 2.0, .2, WARM, 18)
    # What the floor and the car throw back up under the low lid.
    k.area(((x0 + x1) / 2, 1.9, (z0 + z1) / 2), (0, 1, 0), 2.6, 6.2, GOLD, 7)
    for z, r, m in ((-66.95, .07, 'rust'), (-66.75, .045, 'steel'), (-66.62, .045, 'steel')):
        k.tube((x0 + .12, y0 - .16, z), (x1, y0 - .16, z), r, m, n=12, caps=False)
    post(k, (62.42 + 62.76) / 2, -69.07, True, 1)
    post(k, (62.42 + 62.76) / 2, -64.93, False, 1)
    # What stands up there: a bench before the window, tubs with leaves.
    b = PLAN['upper']['bench']
    k.box((b[0], b[1], b[2] + .2), (b[3], b[1] + .32, b[2] + .5), 'dark', .02)
    k.box((b[0], b[1], b[5] - .5), (b[3], b[1] + .32, b[5] - .2), 'dark', .02)
    k.box((b[0], b[1] + .32, b[2]), (b[3], b[1] + .40, b[5]), 'mustard', .02)
    for i in range(3):
        d = (b[5] - b[2]) / 3
        k.box((b[0] + .02, b[1] + .40, b[2] + i * d + .02), (b[3] - .02, b[4], b[2] + (i + 1) * d - .02), 'rust', .035)
    for b in PLAN['upper']['tubs']:
        tub(k, b)
    stair(k)


def post(k, x, z, west=True, side=0):
    """A yellow post with black arrow heads in a dark boot."""
    k.box((x - .17, 0, z - .17), (x + .17, LOW - .04, z + .17), 'mustard', .035)
    k.box((x - .22, 0, z - .22), (x + .22, .26, z + .22), 'dark', .04)
    k.box((x - .20, LOW - .30, z - .20), (x + .20, LOW - .02, z + .20), 'dark', .03)
    k.marks((x, 0, z), (x, LOW, z), .34, .34, (1.15, 1.42, 1.69), .13, 'soot', .8, .04)
    if not side:
        for s in (-1, 1):
            k.bar((x + s * .16, 2.42, z), (x + s * .62, LOW - .06, z), .16, .10, 'mustard', cut=.02)


def stair(k):
    """Up to the deck along the south wall: a lit nose on every second step, a store under it."""
    b = PLAN['flights'][0]['box']
    x0, _, z0, x1, h, z1 = b
    n = PLAN['flights'][0]['n']
    k.flight(b, '+x', n, lit=None)
    run, rise = (x1 - x0) / (n - 1), h / n
    for i in range(n - 1):
        x, y = x0 + i * run, rise * (i + 1)
        if i % 2 == 0:
            k.box((x + .018, y - .134, z0 + .3), (x + .030, y - .118, z1 - .25), 'warm', 0)
        k.box((x, y - .32, z0 + .02), (x + run, y - .09, z1), 'dark', 0)
    d = np.array((x1 - x0, h, 0)) / math.hypot(x1 - x0, h)
    a = np.array((x0 - .10, .02, z0 - .03))
    k.bar(a, a + d * (math.hypot(x1 - x0, h) + .15), .09, .36, 'mustard', cut=.02)
    k.bar(a + (0, .16, -.05), a + (0, .16, -.05) + d * (math.hypot(x1 - x0, h) + .1), .02, .04, 'sand', cut=.004)
    k.rail((x0 + .02, .12, z0 + .04), (x1, h + .12, z0 + .04), 'bars', step=1.25)
    # The store under it.
    f = k.side([0, 0, 0, 0, 0, z0 + .03], '+z')
    m = 60.95
    for i in range(3):
        u, v = 59.55 + i * .467, 59.55 + (i + 1) * .467
        y = (u - x0) / (x1 - x0) * h - .22
        f.box(u + .01, v - .01, .02, y, .0, .06, ('slate', 'wall', 'slate')[i], .015)
    f.box(m, x1 + .05, 0, 1.92, .0, .08, 'dark', .02)
    f.box(m + .12, x1 - .10, .04, 1.80, -.03, .02, 'rust', .02)
    f.box(m + .12, x1 - .10, .04, .22, -.045, .0, 'steel', .01)
    f.box(x1 - .30, x1 - .24, .9, 1.12, -.08, -.02, 'steel', .01)
    k.word(f, (m + x1) / 2, 1.24, .15, 'КЛАДОВАЯ', 'ink', -.036, wide=.85, dens=60)
    k.hatch(f, m + .2, x1 - .2, .32, .44, 'ink', .24, -.036)
    f.box(m + .3, x1 - .3, 1.85, 1.885, -.06, .0, 'amber', 0)


def south(k):
    """Under the letters of the block a bench, the notes of the neighbours, a red machine; over them the blank side of the flats."""
    w = k.side(HB, '+z')
    for a, c, lo, hi in ((SX1 + .02, X1 + .1, -.1, KNEE + .6), (X0 - .3, SX1 + .02, ST + .1, KNEE + .6)):
        w.box(a, c, lo, hi, .62, .70, 'soot', 0, dens=3)
    # The mouth of the way to the yard.
    k.gate(w, X0 + .10, SX1 - .10, ST, corner=1.05, jamb=.34, d0=-.22, d1=.34, lit='warm')
    k.cladding(w, X0, SX1 + .22, ST + .38, KNEE + .1, [1.0, 4.6, 1.0], 1, ('slate', 'dark', 'slate'), .04, .3)
    k.board(w, 47.2, 5.18, 4.0, .84, 'ДВОР 7', 'c-board', sub='ПОРТ · КОЛОДЕЦ · МАГАЗИН', d=-.10, arrow='^', note='КОСМОПОРТ 190 М', spill=(0xffb43c, 13))
    q = SX1 + .06
    w.box(q, q + .36, 0, KNEE, -.16, .5, 'dark', .04)
    w.box(q + .16, q + .20, 1.2, 2.9, -.175, -.14, 'warm', 0)
    k.area(w.p(q + .18, 2.05, -.2), w.inward(), .05, 1.6, GOLD, 3)
    for x in FR[1:3]:
        rib(k, w, x, 0, KNEE)
    rib(k, w, FR[3], GAL, KNEE, .17, False)
    # The benches: the poster over the first, the notes over the second.
    a, c = q + .38, FR[1] - .24
    k.cladding(w, a, c, .1, 3.2, 1, [.62, 1.9, .55], ('dark', 'slate', 'wall'), .05, .3)
    k.board(w, (a + c) / 2, 1.82, 1.06, 1.42, 'ВОДА', 'c-poster', sub='ЛЁД С ПОЯСА · КАЖДЫЙ ДЕНЬ', d=-.05, tag='water', spill=(0x9fe0e0, 4))
    a, c = FR[1] + .24, FR[2] - .24
    k.cladding(w, a, 56.12, .1, 3.2, [2.6, .55], [.62, 1.9, .55], ('dark', 'dark', 'slate', 'wall', 'wall', 'slate'), .05, .3)
    k.cladding(w, 56.16, c + 1.3, 2.2, 3.2, [1.5, 1.0], 1, ('slate', 'wall'), .05, .3)
    notes(k, w, a + .22, a + 2.36)
    for b in PLAN['benches']:
        bench(k, b, '-z')
    v = next(t['box'] for t in HUB['things'] if t['type'] == 'vending' and t['box'][2] == -64.3)
    k.machine(v, '-z', 'rust')
    k.area(((v[0] + v[3]) / 2, 1.35, v[2] - .1), (0, -.25, -1), .9, 1.1, 0xcfe6ff, 6)
    w.box(FR[2] + .24, 58.7, 0, 3.2, .05, .3, 'slate', .02)
    w.box(58.7, DX + .1, 0, GAL + .1, .02, .3, 'wall', 0)
    for i in range(4):
        w.box(58.9 + i * .9, 59.6 + i * .9, .9 + i * .84, 1.9 + i * .84, -.01, .1, 'slate', .02)
    # Under the deck: the switch room, three cupboards.
    k.cladding(w, DX + .1, X1, .1, LOW - .04, [1.45, 1.6], [.55, 1.75, .65], ('dark', 'dark', 'slate', 'wall', 'wall', 'slate'), .06, .3)
    k.door(w, 62.80, 64.0, 0, 2.05, 'mustard', 'cold', -.04)
    k.board(w, 63.40, 2.66, 1.5, .30, 'ЩИТОВАЯ 7', 'c-name', d=-.05)
    # The cornice; the letters on their frame, lit from below.
    w.box(SX1 + .3, DX, 3.22, 3.46, -.14, .4, 'dark', .04)
    w.box(SX1 + .3, DX, 3.31, 3.345, -.155, -.12, 'mustard', .006)
    u = bays(SX1 + .45, DX, FR)
    for i, (a, c) in enumerate(u):
        if c - a < 1.4:
            k.cladding(w, a, c, 3.5, KNEE + .1, 1, [1.5, .8], ('slate', 'dark'), .06, .3)
        elif i == 1:
            k.louvre(w, a, a + 2.0, 3.52, KNEE, .04, .3, pitch=.2, tilt=.7, rim='slate')
            k.cladding(w, a + 2.04, c, 3.5, KNEE + .1, 1, [1.5, .8], ('wall', 'dark'), .06, .3)
        else:
            k.cladding(w, a, c, 3.5, KNEE + .1, [1.3, 1.6, 1.3], [1.5, .8], ('slate', 'wall', 'slate', 'dark', 'slate', 'wall'), .06, .3)
    m = 56.35
    k.word(w, m, 4.18, .98, 'ЖИЛОЙ БЛОК 7', 'ink', -.42, deep=.12, wide=1.0, dens=34)
    for y in (4.34, 4.98):
        w.box(m - 5.1, m + 5.1, y - .025, y + .025, -.30, -.25, 'dark', .008)
    for i in range(9):
        t = m - 4.9 + 9.8 * i / 8
        w.box(t - .02, t + .02, 4.05, 5.2, -.27, -.22, 'dark', .006)
        w.box(t - .02, t + .02, 4.62, 4.68, -.25, .06, 'dark', 0)
    w.box(m - 5.1, m + 5.1, 3.90, 3.98, -.62, -.44, 'dark', .02)
    w.box(m - 5.0, m + 5.0, 3.975, 3.988, -.58, -.50, 'warm', 0)
    for t in (m - 3.4, m, m + 3.4):
        w.box(t - .03, t + .03, 3.86, 3.95, -.55, .1, 'dark', .01)
        wash(k, w, t, 4.0, 3.2, GOLD, 17, up=True, d=-.54, lean=.38)


def notes(k, w, a, c):
    """A board of cork with the papers of the house."""
    w.box(a - .06, c + .06, 1.16, 2.52, -.02, .1, 'dark', .02)
    w.box(a, c, 1.22, 2.46, -.03, .0, 'wood', .008)
    r = k.r
    for i in range(6):
        for j in range(3):
            if r.random() < .12:
                continue
            x, y = a + .20 + (c - a - .40) * i / 5 + r.uniform(-.04, .04), 1.43 + j * .40 + r.uniform(-.05, .05)
            u, v = r.uniform(.11, .16), r.uniform(.12, .18)
            m = r.choice(['ink', 'ink', 'white', 'sand', 'teal', 'rust', 'ink'])
            q = r.uniform(-.06, .06)
            w.slab((x, y - v), (x + q, y + v), u * 2, -.036 - .002 * (i % 2), -.03, m, 0)
            for h in range(r.choice([2, 3, 4])):
                w.box(x - u * .7, x + u * r.uniform(.1, .7), y + v * .5 - h * .055, y + v * .5 - h * .055 + .014, -.041, -.036, 'soot', 0)
            w.tube((x + q * .5, y + v * .85, -.052), (x + q * .5, y + v * .85, -.03), .011, r.choice(['red', 'mustard', 'cyan']) if r.random() < .3 else 'dark', n=8)
    k.board(w, (a + c) / 2, 2.78, 1.9, .30, 'ОБЪЯВЛЕНИЯ', 'c-name', d=-.05)
    w.box(a + .1, c - .1, 2.555, 2.58, -.16, -.10, 'warm', 0)
    w.box(a + .04, c - .04, 2.575, 2.60, -.18, .06, 'dark', .008)
    wash(k, w, (a + c) / 2, 2.54, c - a - .3, GOLD, 3.0, d=-.15)


def west(k):
    """The far end: the wall of post boxes, over it the number of the block in yellow, a fan in the gable."""
    w = k.side(HB, '-x')
    w.box(Z0 - .3, Z1 + .3, -.1, TOP + .3, .62, .70, 'soot', 0, dens=3)
    b = PLAN['mail']
    v, D = k.pane(b, '+x')
    a, c, h = b[2], b[5], b[4]
    v.box(a, c, 0, .16, .04, D, 'dark', .02)
    v.box(a, c, h - .20, h, -.03, D, 'dark', .03)
    v.box(a, c, h - .13, h - .10, -.045, -.02, 'mustard', .006)
    v.box(a, c, .16, h - .2, .10, D, 'soot', 0)
    r = k.r
    cols, rows = 11, 9
    for i in range(cols):
        for j in range(rows):
            t0, t1 = a + .08 + (c - a - .16) * i / cols, a + .08 + (c - a - .16) * (i + 1) / cols
            y0, y1 = .20 + (h - .44) * j / rows, .20 + (h - .44) * (j + 1) / rows
            m = 'mustard' if (i * 7 + j * 3) % 23 == 0 else 'slate' if (i + j) % 5 else 'wall'
            v.box(t0 + .012, t1 - .012, y0 + .012, y1 - .012, .0, .12, m, .012)
            v.box(t0 + .06, t1 - .06, y1 - .085, y1 - .065, -.006, .01, 'soot', 0)
            v.box(t0 + .06, t0 + .19, y0 + .045, y0 + .10, -.006, .01, 'ink' if (i + j) % 3 else 'sand', 0)
            q = r.random()
            if q < .30:
                v.box(t1 - .085, t1 - .055, y0 + .055, y0 + .085, -.010, .005, 'cyan' if q < .2 else 'amber', 0)
    v.box(a + .2, c - .2, h - .215, h - .20, -.13, -.06, 'warm', 0)
    v.box(a + .1, c - .1, h - .20, h - .17, -.15, .02, 'dark', .008)
    wash(k, v, (a + c) / 2, h - .23, c - a - .4, GOLD, 9, d=-.12, lean=.30)
    k.board(w, (a + c) / 2, 3.02, 2.5, .40, 'ПОЧТА', 'c-name', d=-.36, tag='parcel', spill=(0xffc060, 4))
    # The number, in its frame.
    m, y = (a + c) / 2 - .15, 3.62
    w.box(m - 2.0, m + 2.0, 3.30, 6.55, .02, .4, 'dark', .06)
    P = [(-1.75, 3.52), (1.15, 3.52), (1.75, 4.12), (1.75, 6.32), (-1.15, 6.32), (-1.75, 5.72)]
    for p, q in zip(P, P[1:] + P[:1]):
        w.slab((m + p[0], p[1]), (m + q[0], q[1]), .07, -.04, .06, 'mustard', .01, more=.03)
    k.word(w, m, y + .18, 2.15, '7', 'mustard', -.16, deep=.16, wide=1.12, dens=26)
    for o in (-1, 1):
        k.hatch(w, m + o * 1.28 - .30, m + o * 1.28 + .30, 3.78, 4.16, 'mustard', .3, .016)
    w.box(m - 1.7, m + 1.7, 3.26, 3.36, -.44, .1, 'dark', .02)
    w.box(m - 1.5, m + 1.5, 3.355, 3.368, -.38, -.30, 'warm', 0)
    wash(k, w, m, 3.40, 3.0, GOLD, 60, up=True, d=-.36, lean=.36)
    k.area(w.p(m, 6.5, -1.5), (-1, -.75, 0), 2.6, .3, GOLD, 34)
    # Risers in the corner under the gallery, a panel by the way out.
    k.cladding(w, Z0, a - .02, .1, LOW - .05, 1, [.6, 2.3], ('dark', 'slate'), .10, .3)
    for i, (q, m_) in enumerate(((.13, 'rust'), (.07, 'steel'), (.07, 'steel'))):
        t = Z0 + .42 + i * .32
        w.tube((t, 0, -.12), (t, LOW, -.12), q, m_, n=16, caps=False)
        for y in (.5, 1.6, 2.7):
            w.tube((t, y - .05, -.12), (t, y + .05, -.12), q * 1.15 + .01, 'dark', n=16)
    k.wheel(tuple(w.p(Z0 + .42, 1.12, -.36)), 'x', .20, .05, 'mustard', 5, 18)
    w.tube((Z0 + .42, 1.12, -.12), (Z0 + .42, 1.12, -.36), .03, 'steel', n=8)
    w.box(c + .02, Z1 + .1, 0, KNEE, -.05, .4, 'slate', .03)
    # The gallery's end: a bin, a broom's locker; the gable.
    k.cladding(w, Z0, m - 2.04, GAL, KNEE + .3, 1, [1.5, .9], ('wall', 'slate'), .06, .3)
    w.box(Z0 + .2, Z0 + 1.0, GAL, GAL + 1.75, -.34, .1, 'slate', .03)
    k.hatch(w, Z0 + .28, Z0 + .92, GAL + .12, GAL + .26, 'mustard', .24, -.344)
    k.cladding(w, m + 2.04, Z1 + .1, 3.4, KNEE + .3, 1, [1.5, .9], ('slate', 'wall'), .06, .3)
    w.box(Z0, Z1, 6.60, TOP + .1, .10, .5, 'slate', 0)
    fan(k, w)


FAN = (-67.0, 7.16, .62)         # z, y, r in the west gable


def fan(k, w):
    """A ring in the gable; what turns in it is a part of its own."""
    z, y, r = FAN
    w.tube((z, y, .06), (z, y, .10), r + .02, 'cold', n=30)
    n = 22
    for i in range(n):
        a, b = math.tau * i / n, math.tau * (i + 1) / n
        w.slab((z + math.cos(a) * (r + .09), y + math.sin(a) * (r + .09)), (z + math.cos(b) * (r + .09), y + math.sin(b) * (r + .09)), .18, -.22, .1, 'dark', .012, more=.02)
        w.slab((z + math.cos(a) * (r + .15), y + math.sin(a) * (r + .15)), (z + math.cos(b) * (r + .15), y + math.sin(b) * (r + .15)), .06, -.25, -.20, 'mustard', .008, more=.01)
    for i in range(5):
        q = y - r + 2 * r * (i + .5) / 5
        s = math.sqrt(max(0, r * r - (q - y) ** 2))
        w.box(z - s, z + s, q - .012, q + .012, -.19, -.17, 'dark', 0)
    k.area(w.p(z, y, -.05), (1, -.25, 0), .8, .8, DAY, 9)


def blades(k):
    k.room('house_fan', 16)
    g = len(k.rooms) - 1
    z, y, r = FAN
    x = X0 + .08
    for i in range(5):
        a = math.tau * i / 5
        c, s = math.cos(a), math.sin(a)
        k.bar((x, y + s * .10, z + c * .10), (x, y + s * (r - .03), z + c * (r - .03)), .26, .02, 'dark', up=(1, .35 * c, -.35 * s), cut=.004)
    k.tube((x - .06, y, z), (x + .07, y, z), .12, 'mustard', n=18)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'spin', 'at': [round(x, 3), y, z], 'axis': [1, 0, 0], 'speed': 1.7})


def east(k):
    """The lift under the deck; over it the tall window to the lift's well: three panes between dark piers under the slopes."""
    w = k.side(HB, '+x')
    k.gate(w, PASS[2], PASS[5], PASS[4], corner=.34, jamb=.36, d0=-.24, d1=.36, lit='cold')
    for a, c, mats in ((Z0, PASS[2] - .38, ('dark', 'slate', 'wall')), (PASS[5] + .38, Z1, ('dark', 'wall', 'slate'))):
        k.cladding(w, a, c, .1, LOW - .04, 1, [.55, 1.75, .65], mats, .04, .3)
    t = PASS[5] + .62
    w.box(t - .12, t + .12, .95, 1.65, -.06, .1, 'dark', .02)
    w.box(t - .07, t + .07, 1.36, 1.56, -.07, -.05, 'cyan', 0)
    w.tube((t, 1.14, -.08), (t, 1.14, -.05), .05, 'mustard', n=16)
    # A small mirror, a list of the floors.
    w.box(-65.35, -64.35, 1.05, 2.15, -.03, .1, 'dark', .03)
    for i in range(7):
        w.box(-65.25, -64.45 - (.1, .3, .22, .36, .15, .28, .2)[i], 1.95 - i * .125, 1.99 - i * .125, -.036, -.02, 'ink' if i else 'mustard', 0)
    # Over the deck: piers, sills, the slanting heads.
    y0, dk = GAL, .46
    for a, c in ((-68.36, -68.04), (-65.96, -65.64)):
        w.box(a, c, y0, TOP + .1, -.16, dk, 'dark', .04)
        m = (a + c) / 2
        w.box(m - .02, m + .02, y0 + .5, 7.2, -.175, -.14, 'mustard', .004)
    w.box(-68.04, -65.96, y0, 3.60, -.10, dk, 'dark', .03)
    for a, c in ((Z0 - .1, -68.36), (-65.64, Z1 + .1)):
        w.box(a, c, y0, 4.30, -.02, dk, 'slate', .03)
        w.box(a, c, 4.30, 4.38, -.12, dk, 'dark', .02)
        w.box(a, c, 4.315, 4.35, -.135, -.10, 'mustard', .005)
        k.hatch(w, a + .2, c - .2, 3.6, 3.86, 'ink', .36, -.024)
    w.box(-68.3, -65.7, 7.56, TOP + .1, -.12, dk, 'dark', .03)
    for s, e in ((-70.55, -68.25), (-63.45, -65.75)):
        w.slab((s, 5.60), (e, 7.80), .46, -.14, dk, 'dark', .03, more=.1)
        o = .16 if s < e else -.16
        w.slab((s + o, 5.44), (e + o * .6, 7.58), .035, -.155, -.12, 'mustard', .004)
    for a, c in ((Z0 - .1, Z0 + .22), (Z1 - .22, Z1 + .1)):
        w.box(a, c, 4.3, 5.9, -.10, dk, 'dark', .03)
    for y in (4.95, 6.25):
        w.box(-68.1, -65.9, y - .035, y + .035, .10, .18, 'dark', .008)
    for t in (-69.32, -64.68):
        w.box(t - .03, t + .03, 4.36, 6.7, .10, .18, 'dark', .008)
    w.box(-67.03, -66.97, 3.6, 7.6, .10, .18, 'dark', .008)


def slopes(k):
    """Over the knees dark slats and calm fields to the ridge, ribs, a yellow lattice across at every rib, a duct, cables, hanging lamps."""
    NF, NT, SF, S_ = (0, KNEE, Z0 - .1), (0, TOP, ZN), (0, KNEE, Z1 + .1), (0, TOP, ZS)
    L = math.dist(NF, NT)
    for q, p in enumerate((k.slope(NF, NT, (1, 0, 0)), k.slope(SF, S_, (1, 0, 0)))):
        p.box(X0 - .1, X1 + .1, -.2, L + .2, .34, .40, 'soot', 0, dens=4)
        for i, (a, c) in enumerate(bays(X0, X1, FR, .16)):
            n = 2 if c - a > 3.5 else 1
            for j in range(n):
                u, v = a + (c - a) * j / n + .03, a + (c - a) * (j + 1) / n - .03
                if (i + j + q) % 3 == 1:
                    p.box(u, v, .10, 1.62, .06, .34, 'wall' if q else 'slate', .05)
                    p.box(u + .2, v - .2, .30, 1.42, .02, .1, 'slate' if q else 'wall', .04)
                else:
                    k.louvre(p, u, v, .10, 1.62, .04, .28, pitch=.20, tilt=.7, rim='slate')
            k.cladding(p, a, c, 1.80, L - .06, [1, 1.7, 1] if (i + q) % 2 else [1.5, 1], 1, ('slate', 'wall', 'slate') if q else ('wall', 'slate', 'wall'), .06, .28, cut=.04)
            p.box(a, c, 1.64, 1.78, -.08, .2, 'dark', .02)
            p.box(a, c, 1.655, 1.68, -.092, -.06, 'mustard', .005)
        for v, d, r, m in ((.50, -.22, .10, 'rust' if q else 'steel'), (.78, -.18, .05, 'steel')):
            p.tube((X0, v, d), (X1, v, d), r, m, n=14, caps=False)
            for x in FR:
                p.tube((x - .2, v, d), (x + .2, v, d), r * 1.2 + .01, 'dark', n=14)
        for x in FR:
            p.box(x - .15, x + .15, -.1, L + .05, -.26, .3, 'dark', .04)
            p.box(x - .17, x + .17, -.15, .55, -.30, .3, 'slate', .04)
            for o in (-1, 1):
                p.box(x + o * .11 - .014, x + o * .11 + .014, .6, L - .1, -.272, -.25, 'mustard', .004)
    # The ridge.
    k.box((X0 - .1, TOP + .02, ZN - .1), (X1 + .1, TOP + .08, ZS + .1), 'soot', 0, dens=4)
    for x in FR:
        k.box((x - .16, TOP - .26, ZN - .1), (x + .16, TOP + .02, ZS + .1), 'dark', .04)
        k.lattice((x, 5.42, Z0 + .10), (x, 5.42, Z1 - .10), .46, 'mustard', bar=.10, step=.62)
        for z in (Z0 + .16, Z1 - .16):
            k.box((x - .17, 5.28, z - .16), (x + .17, 6.02, z + .16), 'dark', .03)
    for a, c in bays(X0, X1, FR, .16):
        n = max(2, round((c - a) / 1.0))
        for i in range(n):
            u, v = a + (c - a) * i / n, a + (c - a) * (i + 1) / n
            k.box((u + .02, TOP - .05, ZN + .75), (v - .02, TOP, ZS - .05), ('slate', 'wall')[i % 2], .015)
    k.tube((X0, TOP - .42, ZN + .36), (X1, TOP - .42, ZN + .36), .32, 'rust', n=26, caps=False)
    for x in np.arange(X0 + 1.1, X1, 2.15):
        k.tube((x - .05, TOP - .42, ZN + .36), (x + .05, TOP - .42, ZN + .36), .355, 'dark', n=26)
    r = k.r
    for j in range(3):
        pts = [X0, *FR, X1]
        for a, c in zip(pts, pts[1:]):
            k.cable((a, 7.30 + j * .05, ZS - .35 + j * .09), (c, 7.30 + j * .05, ZS - .35 + j * .09), r.uniform(.12, .30), .017 + .005 * j, 'rubber', 7)
    # Long cold tubes hang under it, a little askew, as nobody has set them straight for years.
    for i, (x, z, a) in enumerate(((50.5, -66.0, .05), (54.8, -67.5, -.04), (59.1, -66.1, .06))):
        c, s = math.cos(a), math.sin(a)
        p, q = np.array((x - .85 * c, 6.32, z - .85 * s)), np.array((x + .85 * c, 6.32 + (.05, -.06, .04)[i], z + .85 * s))
        k.bar(p, q, .20, .07, 'dark', cut=.02)
        k.bar(p + (0, -.045, 0), q + (0, -.045, 0), .11, .03, 'cold', cut=0)
        for e in (p + (q - p) * .15, p + (q - p) * .85):
            k.tube(e, (e[0], TOP - .1, e[2]), .010, 'dark', n=6, caps=False)
        k.area(tuple((p + q) / 2 - (0, .09, 0)), (0, -1, 0), 1.6, .1, 0xdfeee6, 22)
        k.area(tuple((p + q) / 2 + (0, .10, 0)), (0, 1, 0), 1.6, .3, 0xf0dcb4, 13)


def wash_line(k):
    """Somebody dries the shift's clothes between the gallery and the far wall."""
    a, b = np.array((50.7, 5.05, GZ + .02)), np.array((51.5, 5.15, Z1 - .2))
    k.cable(a, b, .14, .008, 'steel', 10)
    r = k.r
    at = lambda t: a + (b - a) * t - (0, .14 * 4 * t * (1 - t), 0)  # noqa: E731
    d = (b - a) / np.linalg.norm(b - a)
    for t, wide, high, m in ((.12, .46, .74, 'linen'), (.24, .34, .5, 'rust'), (.36, .50, .92, 'ink'), (.50, .42, .62, 'teal'), (.62, .30, .44, 'sand'), (.76, .48, .80, 'linen')):
        c = at(t)
        n = 5
        P, sw = [], r.uniform(-.05, .05)
        for v in (0, .5, 1):
            P.append([tuple(c + d * wide * (u / (n - 1) - .5) + (math.sin(u * 2.2 + t * 9) * .025 * (.3 + v) + sw * v * v, -high * v, 0)) for u in range(n)])
        # Two sides, a finger apart: in one plane they would shade each other.
        A = np.array(P[::-1])
        out = np.cross(A[0, -1] - A[0, 0], A[-1, 0] - A[0, 0])
        out = out / np.linalg.norm(out) * .006
        k.sheet(A + out, m)
        k.sheet(np.array([q[::-1] for q in P[::-1]]) - out, m)


def way_sign(k):
    """Over the hall: the yard for who leaves the lift; the lift and the trains for who comes home."""
    x, y, z, wd, h = 54.35, 4.66, -66.35, 2.9, .92
    k.box((x - .13, y - h / 2 - .12, z - wd / 2 - .12), (x + .13, y + h / 2 + .12, z + wd / 2 + .12), 'dark', .05)
    f, b = k.side([x + .13, 0, 0, 0, 0, 0], '-x'), k.side([0, 0, 0, x - .13, 0, 0], '+x')
    k.board(f, z, y, wd, h, 'ДВОР 7', 'c-board', sub='ПОРТ · КОЛОДЕЦ · МАГАЗИН', d=-.05, arrow='<', note='КОСМОПОРТ 200 М', spill=(0xffb43c, 11))
    k.board(b, z, y + .24, wd, .40, 'ЛИФТ · КВАРТИРЫ', 'c-name', d=-.05, arrow='^', spill=(0xffc060, 4))
    k.board(b, z, y - .24, wd, .40, 'ПОЕЗДА · КОЛЬЦО 1', 'c-name', d=-.05, arrow='<', spill=(0xffc060, 4))
    for q in (z - 1.1, z + 1.1):
        k.tube((x, y + h / 2 + .1, q), (x, TOP - .1, q), .022, 'dark', n=8, caps=False)


def lamps(k):
    """The day through the window, the pools under the lamps; the lamps of the plates are with the plates."""
    # The day: from high in the well, through the panes, over the rail, down to the floor.
    p, q = (70.3, 9.9, -66.7), (52.2, 0, -67.1)
    d = math.dist(p, q)
    k.spot(p, q, DAY, 2.1 * math.pi * d * d / (9.9 / d), angle=27, soft=.25, reach=34, air=.05, radius=.10)
    k.area((X1 + .5, 5.7, -67), (-1, -.30, 0), 3.4, 4.6, DAY, 60)
    # Warm lamps on stems: by the foot of the stair, by the post boxes.
    for x, z, y, b in ((46.6, -65.7, 5.0, 1.0), (57.8, -65.6, 4.9, .8)):
        k.downlight((x, y, z), 0, AMBER, b, angle=80, size=.28, stem=.3, air=.35)
        k.tube((x, y + .3, z), (x, 6.9, z), .016, 'dark', n=6, caps=False)
    k.jet((52.5, -.05, Z0 + .3), (.2, 1.9, .5), .08, .5, (.34, .27, .17), .9, speed=1.0)


# ---------------------------------------------------------------- the way out to the yard

def way_out(k):
    """The south part: parcels and the duty desk on one side, the corner of rest and the masks on the other, the door to the yard at its end."""
    k.box((SX0 - .4, -.5, Z1 + .1), (SX1 + .55, -.07, SZ1 + .45), 'soot', 0, dens=2)
    xs, zs = [SX0, 45.6, 48.7, SX1], [Z1, -61.7, -59.8, -57.9, -55.1, -53.0, -51.4, SZ1]
    k.dens = 32
    k.plates(xs, zs)
    k.dens = 40
    n, s = k.ground(0, '-z'), k.ground(0, '+z')
    for a, c in zip(zs, zs[1:]):
        k.stripe(n, LEAD_X - .12, LEAD_X + .12, -c + .014, -a - .014, 'mustard')
    k.word(s, -46.1, -61.2, .74, 'ДВОР', wide=.62, at='middle')
    k.chevron(s, -46.1, -60.05, .42)
    k.word(n, 48.1, 52.9, .62, 'ЛИФТ', wide=.62, at='middle')
    k.chevron(n, 48.1, 53.85, .38)
    k.hatch(n, GATE[0] + .1, GATE[3] - .1, 50.35, 50.62, 'ink', .4)
    for a, c in ((59.06, 59.74), (59.86, 61.64), (61.76, 62.84)):
        k.stripe(n, 48.96, 49.02, a, c, 'mustard')
        k.hatch(k.ground(0, '+x'), -c + .04, -a - .04, 49.10, 49.34, 'mustard', .30)
    k.hatch(k.ground(0, '+x'), 53.2, 57.8, 49.12, 49.34, 'mustard', .36)
    k.dens = DENS
    lid(k, 45.74, -57.7, 46.9, -55.4)
    ceiling_south(k)
    east_south(k)
    west_south(k)
    gate_south(k)


def ceiling_south(k):
    """Dark plates, beams, a duct; the lamps are drawn on it as three broken rings."""
    k.box((SX0 - .2, ST + .28, Z1 + .3), (SX1 + .2, ST + .36, SZ1 + .2), 'soot', 0, dens=3)
    zs = np.linspace(Z1 + .36, SZ1, 7)
    xs = [SX0, 45.5, 48.9, SX1]
    for i, (a, c) in enumerate(zip(zs, zs[1:])):
        for j, (u, v) in enumerate(zip(xs, xs[1:])):
            k.box((u + .02, ST + (.02 if j == 1 else -.02), a + .10), (v - .02, ST + .14, c - .10), ('slate', 'dark', 'wall')[(i + j) % 3], .03)
        k.box((SX0, ST - .16, c - .11), (SX1, ST + .20, c + .11), 'dark', .03)
    for x, r, m in ((SX0 + .40, .17, 'rust'), (SX0 + .74, .07, 'steel'), (SX1 - .36, .10, 'steel')):
        k.tube((x, ST - .28, Z1 + .3), (x, ST - .28, SZ1), r, m, n=18, caps=False)
        for z in zs[1:]:
            k.tube((x, ST - .28, z - .09), (x, ST - .28, z + .09), r * 1.16 + .008, 'dark', n=18)
    for cz, turn in ((-61.0, 0), (-56.8, .5), (-52.7, 0)):
        c = np.array((47.2, ST - .30, cz))
        P = [c + np.array((math.cos(math.tau * (i + turn) / 6) * 1.25, 0, math.sin(math.tau * (i + turn) / 6) * 1.25)) for i in range(6)]
        for i in range(6):
            if i == (1 if turn else 4):
                continue
            a, b = P[i], P[(i + 1) % 6]
            a, b = a + (b - a) * .04, b + (a - b) * .04
            k.bar(a + (0, .03, 0), b + (0, .03, 0), .10, .06, 'dark', cut=.012)
            k.bar(a, b, .045, .03, 'warm', cut=0)
            k.tube((a + b) / 2 + (0, .05, 0), (a + b) / 2 + (0, .34, 0), .012, 'dark', n=6, caps=False)
        k.area((47.2, ST - .36, cz), (0, -1, 0), 1.9, 1.9, 0xffdca4, 32)
        k.area((47.2, ST - .62, cz), (0, 1, 0), 3.4, 3.0, 0xffdca4, 13)


def east_south(k):
    """The parcels and the duty desk."""
    w = k.side(SB, '+x')
    d0 = DUTY[2] + .35, DUTY[5] - .35
    for a, c, lo, hi in ((Z1 + .1, d0[0], -.1, ST + .2), (d0[1], SZ1 + .1, -.1, ST + .2), (d0[0], d0[1], 2.9, ST + .2)):
        w.box(a, c, lo, hi, .50, .56, 'soot', 0, dens=3)
    # The lockers of the couriers.
    b = PLAN['lockers']
    v, D = k.pane(b, '-x')
    a, c, h = b[2], b[5], b[4]
    v.box(a, c, 0, .12, .05, D, 'dark', .02)
    v.box(a - .03, c + .03, h - .10, h, -.04, D, 'dark', .03)
    v.box(a, c, .12, h - .1, .10, D, 'soot', 0)
    r = k.r
    cols = 6
    for i in range(cols):
        t0, t1 = a + (c - a) * i / cols, a + (c - a) * (i + 1) / cols
        if i == 2:
            # The middle one is the machine that gives them out.
            v.box(t0 + .015, t1 - .015, .14, h - .11, -.03, .12, 'mustard', .03)
            v.box(t0 + .08, t1 - .08, 1.18, 1.62, -.045, .0, 'black', .015)
            for q, (l, m) in enumerate(((.40, 'cyan'), (.26, 'cyan'), (.34, 'amber'), (.18, 'cyan'))):
                v.box(t0 + .12, t0 + .12 + l, 1.53 - q * .085, 1.555 - q * .085, -.052, -.04, m, 0)
            v.box(t0 + .14, t1 - .14, .80, .92, -.045, .0, 'soot', .01)
            k.hatch(v, t0 + .06, t1 - .06, .24, .40, 'soot', .2, -.034)
            continue
        y = .14
        for hh in ((.30, .30, .46, .40, .34), (.62, .46, .36, .36), None, (.36, .36, .30, .30, .24, .24), (.46, .62, .42, .30), (.30, .24, .30, .52, .44))[i]:
            hh = hh / 1.8 * (h - .26)
            v.box(t0 + .012, t1 - .012, y + .01, y + hh - .01, .0, .12, 'slate' if r.random() < .6 else 'wall', .014)
            v.box(t1 - .10, t1 - .05, y + hh * .5 - .05, y + hh * .5 + .05, -.012, .01, 'steel', .005)
            v.box(t0 + .06, t0 + .16, y + hh - .075, y + hh - .045, -.006, .01, 'ink', 0)
            v.box(t0 + .06, t0 + .09, y + .045, y + .07, -.008, .01, 'cyan' if r.random() < .5 else 'amber', 0)
            y += hh
    v.box(a + .1, c - .1, h - .115, h - .10, -.16, -.09, 'warm', 0)
    v.box(a, c, h - .10, h - .06, -.18, .0, 'dark', .008)
    wash(k, v, (a + c) / 2, h - .13, c - a - .3, GOLD, 5, d=-.15, lean=.3)
    k.board(w, (a + c) / 2, 2.62, 3.0, .44, 'ПОСЫЛКИ', 'c-shop', d=-.34, tag='yellow|parcel', spill=(0xffd070, 6))
    k.cladding(w, Z1, c + .1, 2.16, ST - .2, [1, 1.6, 1.6], [1, 1.3], ('wall', 'slate', 'wall', 'slate', 'dark', 'slate'), .06, .3)
    k.cladding(w, Z1, a - .02, .1, 2.14, 1, [.55, 1.6], ('dark', 'slate'), .04, .3)
    duty(k, w, *d0)
    t = (c + d0[0] - .5) / 2
    w.box(t - .24, t + .24, 0, 2.14, -.04, .3, 'slate', .03)
    w.box(t - .20, t + .20, .95, 1.42, -.16, .0, 'rust', .03)
    w.box(t - .10, t + .10, 1.15, 1.21, -.168, -.15, 'ink', 0)
    w.box(t - .03, t + .03, 1.08, 1.28, -.168, -.15, 'ink', 0)
    w.box(t - .025, t + .025, 1.56, 2.02, -.062, -.03, 'warm', 0)
    w.box(t - .025, t + .025, .16, .80, -.062, -.03, 'warm', 0)
    k.area(w.p(t, 1.1, -.12), w.inward(), .06, 1.7, GOLD, 5)
    # By the door: pipes, a poster.
    a = d0[1] + .22
    k.cladding(w, a, SZ1, .1, 2.95, 1, [.55, 2.3], ('dark', 'wall'), .05, .3)
    k.board(w, (a + SZ1) / 2 + .2, 1.74, 1.3, 1.7, 'СМЕНА 2', 'c-poster', sub='ДОКИ · КРАНЫ', d=-.05, tag='crane', spill=(0xffa850, 6))
    k.cladding(w, d0[0] - 1.05, SZ1, 3.02, ST - .2, [1.2, 2.4, 2.4, 1.6], 1, ('slate', 'dark', 'wall', 'slate'), .06, .3)


def duty(k, w, a, c):
    """The duty desk: a counter with a line of light at its foot, behind it a small room with keys, screens and a kettle."""
    b = PLAN['counter']
    x0, _, z0, x1, h, z1 = b
    v, D = k.pane(b, '-x')
    v.box(z0, z1, .0, .12, .10, D, 'dark', .02)
    v.box(z0, z1, .12, h - .08, .05, D, 'slate', .03)
    n = 5
    for i in range(n):
        t0, t1 = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        v.box(t0 + .05, t1 - .05, .26, h - .2, .0, .08, 'mustard' if i in (0, 4) else 'wall', .04)
    v.box(z0 - .06, z1 + .06, h - .08, h, -.08, D + .3, 'wood', .02)
    v.box(z0 - .07, z1 + .07, h - .09, h - .06, -.095, -.06, 'mustard', .008)
    v.box(z0 + .1, z1 - .1, .125, .145, .07, .10, 'warm', 0)
    k.area(v.p((z0 + z1) / 2, .13, .02), (-1, -.5, 0), z1 - z0 - .3, .05, GOLD, 2.4)
    # The frame of the opening with cut corners, a grille of slats rolled half down on one side.
    top = 2.62
    P = [(a, h), (a, top - .4), (a + .4, top), (c - .4, top), (c, top - .4), (c, h)]
    for i, (p, q) in enumerate(zip(P, P[1:])):
        w.slab(p, q, .20, -.10, .46, 'dark', .02, more=.05)
        w.slab(p, q, .035, -.13, -.09, 'mustard', .004, more=.02)
    for t0, t1 in ((a - .5, a - .08), (c + .08, c + .24)):
        w.box(t0, t1, 0, 2.95, -.08, .5, 'dark', .03)
    w.box(a - .5, c + .24, top + .08, 3.0, -.08, .5, 'dark', .04)
    k.board(w, (a + c) / 2, 2.86, 3.0, .40, 'ДЕЖУРНЫЙ', 'c-name', d=-.16, tag='key', spill=(0xffc060, 5))
    k.shutter(w, c - 1.0, c - .08, 1.95, top, 'slate', .20, .11, 'mustard')
    # The room behind.
    X, _, Z, XX, H, ZZ = DUTY
    deep = XX - SX1
    for t in (Z, ZZ - .06):
        w.box(t, t + .06, 0, H, .1, deep, 'wall', 0)
    w.box(Z, ZZ, 0, H, deep - .06, deep, 'wall', 0)
    w.box(Z, ZZ, H - .02, H + .04, .1, deep, 'dark', 0)
    w.box(Z, ZZ, -.02, .0, .1, deep, 'plate', 0)
    # Keys on hooks, each with its tag; a shelf of lost things; a rack with lamps.
    r = k.r
    t0, t1 = Z + .5, Z + 2.5
    w.box(t0 - .08, t1 + .08, 1.05, 2.25, deep - .12, deep - .05, 'dark', .02)
    for i in range(12):
        for j in range(5):
            if r.random() < .16:
                continue
            t, y = t0 + .08 + (t1 - t0 - .16) * i / 11, 1.24 + j * .215
            w.box(t - .008, t + .008, y + .05, y + .08, deep - .16, deep - .12, 'steel', 0)
            w.box(t - .028, t + .028, y - .06, y + .035, deep - .145, deep - .13, r.choice(['mustard', 'mustard', 'rust', 'teal', 'pale']), .004)
    k.goods(w, Z + 2.8, ZZ - .25, (1.25, 1.72), deep - .42, deep - .08, ('rust', 'slate', 'mustard', 'teal', 'pale'), (.14, .34), (.12, .26), (.02, .1), rim='steel')
    w.box(Z + 2.8, ZZ - .25, .0, 1.0, deep - .55, deep - .08, 'slate', .03)
    x, _, z = w.p(Z + 3.3, 0, deep - .32)
    k.tube((x, 1.0, z), (x, 1.20, z), .085, 'steel', n=18, r2=.065)
    k.tube((x, 1.20, z), (x, 1.225, z), .03, 'dark', n=10)
    # Three screens over the counter, turned to who sits there.
    for i, (q, m) in enumerate(((a + .75, 'cyan'), (a + 1.45, 'cyan'), (a + 2.15, 'amber'))):
        w.box(q - .29, q + .29, h + .10, h + .46, .28, .33, 'dark', .015)
        w.box(q - .03, q + .03, h, h + .12, .28, .34, 'dark', .006)
        for j in range(4):
            w.box(q - .23, q - .23 + (.42, .26, .36, .2)[(i + j) % 4], h + .17 + j * .065, h + .19 + j * .065, .328, .338, m, 0)
    k.area(w.p(a + 1.45, h + .28, .36), tuple(w.D), 2.0, .36, 0x7fd0ff, 3)
    w.box(c - 1.45, c - 1.05, h, h + .02, .0, .28, 'ink', 0)
    x, _, z = w.p(a + .28, 0, .0)
    k.tube((x, h, z), (x, h + .09, z), .038, 'mustard', n=14)
    w.box((a + c) / 2 - 1.2, (a + c) / 2 + 1.2, H - .07, H - .03, 1.1, 1.2, 'warm', 0)
    k.area(w.p((a + c) / 2, H - .10, 1.15), (0, -1, 0), 2.6, .1, 0xffc890, 20)
    w.box(Z + .06, Z + .10, 1.2, 2.2, .7, 1.5, 'dark', .01)


def west_south(k):
    """The corner of rest behind a yellow frame; the masks by the way out, over them what the air is like."""
    w = k.side(SB, '-x')
    a, c, top = RB[2], RB[5], RB[4]
    for u, v, lo, hi in ((Z1 + .1, a - .1, -.1, ST + .2), (c + .1, SZ1 + .1, -.1, ST + .2), (a - .1, c + .1, top + .25, ST + .2)):
        w.box(u, v, lo, hi, .42, .48, 'soot', 0, dens=3)
    k.gate(w, a + .02, c - .02, top, corner=.62, jamb=.32, d0=-.14, d1=.12, lit=None, hatch=False)
    k.board(w, (a + c) / 2, 3.42, 3.2, .42, 'КОМНАТА ОТДЫХА', 'c-name', d=-.12, tag='cup', spill=(0xffc060, 5))
    k.cladding(w, a - .3, c + .3, 3.72, ST - .2, 3, 1, ('slate', 'wall', 'slate'), .06, .3)
    for t0, t1 in ((a - .3, (a + c) / 2 - 1.75), ((a + c) / 2 + 1.75, c + .3)):
        w.box(t0, t1, top + .36, 3.70, .04, .3, 'slate', .03)
    k.cladding(w, Z1, a - .36, .1, ST - .2, 1, [.55, 2.6, 1.0], ('dark', 'slate', 'wall'), .05, .3)
    w.box(Z1 + .35, Z1 + .41, 1.2, 2.8, .02, .06, 'signal', 0)
    # The masks.
    b = PLAN['masks']
    v, D = k.pane(b, '+x')
    t0, t1, h = b[2], b[5], b[4]
    v.box(t0, t1, 0, .55, .02, D + .1, 'slate', .03)
    k.hatch(v, t0 + .08, t1 - .08, .12, .32, 'mustard', .34, .016)
    v.box(t0, t1, .55, h, .22, D + .1, 'wall', .02)
    for t in (t0, t1 - .08):
        v.box(t, t + .08, .55, h, .0, D, 'dark', .015)
    v.box(t0, t1, h - .1, h, -.03, D, 'dark', .02)
    v.box(t0 + .15, t1 - .15, h - .118, h - .10, .05, .11, 'cold', 0)
    k.area(v.p((t0 + t1) / 2, h - .14, .07), (v.D[0] * .3, -1, 0), t1 - t0 - .4, .06, 0xcdf0f4, 6)
    r = k.r
    for j, y in enumerate((.98, 1.62)):
        v.box(t0 + .08, t1 - .08, y + .24, y + .27, .10, .22, 'steel', .006)
        for i in range(6):
            t = t0 + .36 + (t1 - t0 - .72) * i / 5
            v.box(t - .012, t + .012, y + .20, y + .25, .06, .12, 'steel', .003)
            if (i, j) in ((3, 0), (1, 1)):
                continue
            mask(k, v, t, y + .02, .13, 'dark' if (i + j) % 3 else 'slate', ('mustard', 'pale', 'mustard')[(i + j) % 3])
            v.box(t - .05, t + .05, y - .20, y - .14, .205, .225, 'ink', 0)
    k.board(w, (t0 + t1) / 2, 2.46, 2.4, .36, 'МАСКИ', 'c-name', d=-.10, tag='mask', spill=(0xffc060, 4))
    k.board(w, (t0 + t1) / 2, 3.18, 3.0, .74, 'ВОЗДУХ ВО ДВОРЕ', 'c-led', sub='ПЫЛЬ~МНОГО|МАСКА~НУЖНА', d=-.10, spill=(0xff5a22, 7))
    k.cladding(w, c + .34, SZ1, 2.24, ST - .2, [1, 2.4, 1], [.7, 1.2], ('slate', 'dark', 'slate', 'wall', 'dark', 'wall'), .06, .3)
    k.cladding(w, c + .34, t0 - .02, .1, 2.22, 1, [.55, 1.6], ('dark', 'wall'), .05, .3)
    k.cladding(w, t1 + .02, SZ1, .1, 2.22, 1, [.55, 1.6], ('dark', 'slate'), .05, .3)


def gate_south(k):
    """The door to the yard, over it the board with what is behind it."""
    w = k.side(SB, '+z')
    for a, c, lo, hi in ((SX0 - .2, GATE[0] - .4, -.1, ST + .2), (GATE[3] + .4, SX1 + .2, -.1, ST + .2), (GATE[0] - .4, GATE[3] + .4, GATE[4] + .3, ST + .2)):
        w.box(a, c, lo, hi, .42, .48, 'soot', 0, dens=3)
    k.gate(w, GATE[0], GATE[3], GATE[4], corner=.6, jamb=.46, d0=-.30, d1=.44, lit='cold')
    k.board(w, 47.2, 3.78, 3.5, .80, 'ДВОР 7', 'c-board', sub='ПОРТ · КОЛОДЕЦ · МАГАЗИН', d=-.14, arrow='^', note='АРЕНДА · ЛАПША', spill=(0xffb43c, 10))
    k.cladding(w, SX0, GATE[0] - .5, .1, ST - .2, 1, [.55, 2.4, 1.2], ('dark', 'slate', 'wall'), .05, .3)
    k.cladding(w, GATE[3] + .5, SX1, .1, ST - .2, 1, [.55, 2.4, 1.2], ('dark', 'wall', 'slate'), .05, .3)
    k.cladding(w, GATE[0] - .46, GATE[3] + .46, GATE[4] + .50, ST - .2, 1, 1, 'dark', .05, .3)
    for t in (SX0 + .62, SX1 - .55):
        w.box(t - .03, t + .03, 1.3, 2.7, .02, .06, 'signal', 0)
    # An extinguisher and a call box by the door.
    x, _, z = w.p(49.85, 0, -.12)
    k.tube((x, .28, z), (x, .80, z), .085, 'rust', n=18)
    k.ball((x, .80, z), (.085, .06, .085), 'rust', n=14)
    k.tube((x, .84, z), (x, .92, z), .025, 'dark', n=10)
    w.box(49.72, 49.98, .40, .46, -.20, .06, 'dark', .008)


def rest(k):
    """The corner of rest: three game cabinets, a sofa before a big screen, a low table; blue light in the golden house."""
    x0, _, z0, x1, h, z1 = RB
    k.box((x0 - .4, -.5, z0 - .4), (SX0, -.07, z1 + .4), 'soot', 0, dens=2)
    k.plates([x0, 42.6, SX0 - .0], [z0, -59.6, -57.4, z1])
    k.box((x0 - .1, h, z0 - .1), (SX0 - .1, h + .06, z1 + .1), 'dark', 0)
    for z in (-60.2, -57.8, -56.0):
        k.box((x0, h - .12, z - .08), (SX0, h + .02, z + .08), 'dark', .02)
    w, n, s = k.side(RB, '-x'), k.side(RB, '-z'), k.side(RB, '+z')
    w.box(z0 - .1, z1 + .1, -.1, h + .05, .30, .34, 'soot', 0, dens=3)
    for u in (n, s):
        u.box(x0 - .1, SX0 - .1, -.1, h + .05, .30, .34, 'soot', 0, dens=3)
    k.cladding(w, z0, z1, .1, h - .1, [1.0, 1.0, 1.0, 1.5, 1.4], [.5, 1.5, .8], ('dark',) * 5 + ('slate', 'wall', 'slate', 'wall', 'slate') + ('wall', 'slate', 'wall', 'slate', 'wall'), .05, .2)
    for u in (n, s):
        k.cladding(u, x0, SX0 - .1, .1, h - .1, 2, [.5, 2.3], ('dark', 'dark', 'slate', 'wall'), .05, .2)
    # The cabinets.
    for i, b in enumerate(PLAN['cabinets']):
        cabinet(k, b, ('rust', 'teal', 'mustard')[i], ('amber', 'cyan', 'red')[i], i)
    # The screen on the south wall, two loudspeakers.
    m = 42.62
    s.box(m - 1.16, m + 1.16, .92, 2.26, -.08, .1, 'dark', .04)
    k.signs.append({'pos': [round(v, 3) for v in s.p(m, 1.59, -.09)], 'facing': [0, 0, -1], 'w': 2.16, 'h': 1.18, 'text': 'КОЛЬЦО ГЛАВНОЙ', 'sub': 'ПОЕЗДА ПОД ПОТОЛКОМ ИДУТ КАЖДЫЕ ЧЕТЫРЕ МИНУТЫ', 'style': 'c-news'})
    k.area(s.p(m, 1.6, -.14), (0, -.12, -1), 2.1, 1.1, 0x7fbcff, 26)
    for t in (m - 1.34, m + 1.30):
        s.box(t - .12, t + .12, 1.0, 1.9, -.10, .1, 'dark', .02)
        for y in (1.2, 1.55):
            s.tube((t, y, -.105), (t, y, -.09), .085, 'slate', n=18)
    # The sofa, the table, what is on it.
    b = PLAN['sofa']
    k.box((b[0], .10, b[2] + .02), (b[3], .30, b[5]), 'dark', .03)
    for i in range(3):
        d = (b[3] - b[0] - .24) / 3
        k.box((b[0] + .12 + i * d + .01, .28, b[2] + .14), (b[0] + .12 + (i + 1) * d - .01, b[4], b[5] - .01), 'cloth', .05)
    k.box((b[0], .28, b[2] - .02), (b[3], .82, b[2] + .16), 'cloth', .06)
    for x in (b[0], b[3] - .14):
        k.box((x, .10, b[2]), (x + .14, .60, b[5]), 'rust', .04)
    b = PLAN['low']
    k.box((b[0], b[4] - .05, b[2]), (b[3], b[4], b[5]), 'mustard', .02)
    for x in (b[0] + .08, b[3] - .08):
        k.box((x - .03, 0, b[2] + .08), (x + .03, b[4] - .05, b[5] - .08), 'dark', .01)
    for x, z, m_ in ((b[0] + .2, b[2] + .15, 'ink'), (b[0] + .55, b[2] + .30, 'teal')):
        k.tube((x, b[4], z), (x, b[4] + .09, z), .036, m_, n=14)
    # A shelf with books and tins, a tub with leaves, a lamp low over the table.
    k.goods(w, -58.2, -55.5, (1.75,), -.26, .04, ('rust', 'teal', 'mustard', 'pale', 'slate'), (.05, .16), (.16, .28), (.0, .03))
    w.box(-60.6, -55.5, 2.60, 2.64, -.10, -.03, 'warm', 0)
    w.box(-60.7, -55.4, 2.64, 2.68, -.13, .05, 'dark', .008)
    wash(k, w, -58.0, 2.58, 4.9, GOLD, 9, d=-.08)
    tub(k, [41.24, 0, -55.75, 41.74, .42, -55.2])
    k.downlight((42.6, 2.20, -56.65), .4, AMBER, .8, angle=78, size=.20, stem=.1, air=.3)
    k.tube((42.6, 2.3, -56.65), (42.6, h, -56.65), .012, 'dark', n=6, caps=False)
    k.board(n, 42.6, 1.7, 1.2, 1.55, 'ЛУННЫЙ ГОРОД', 'c-poster', sub='РАБОТА И ЖИЛЬЁ', d=-.05, tag='gate', spill=(0xffa050, 4))


def cabinet(k, b, mat, light, i):
    """An old game cabinet: a slanted screen under a hood, sticks, a lit name."""
    x0, _, z0, x1, h, z1 = b
    w, D = k.pane(b, '+x')
    for t in (z0, z1 - .05):
        w.box(t, t + .05, 0, h, .10, D, mat, .02)
        w.box(t, t + .05, .70, 1.0, -.02, .14, mat, .02)
        w.box(t, t + .05, h - .42, h, .0, .14, mat, .02)
    w.box(z0 + .05, z1 - .05, 0, .78, .10, D, 'slate', .02)
    w.box(z0 + .05, z1 - .05, .80, .90, .0, .22, 'dark', .02)
    w.box(z0 + .05, z1 - .05, .9, h, .34, D, 'dark', 0)
    m = (z0 + z1) / 2
    q = k.slope(w.p(0, .95, .22), w.p(0, 1.48, .34), (0, 0, 1))
    a, c = m - .29, m + .29
    q.box(a - .03, c + .03, .0, .54, -.0, .04, 'black', .01)
    r = k.r
    for j in range(9):
        t, y = a + .04 + r.random() * .46, .06 + r.random() * .40
        q.box(t, t + r.choice([.04, .08, .12]), y, y + .03, -.012, .0, r.choice([light, light, 'cyan', 'amber', 'ink']), 0)
    k.area(tuple(np.array(w.p(m, 1.2, .16))), (1, -.2, 0), .5, .4, {'amber': 0xffa040, 'cyan': 0x60d8ff, 'red': 0xff5a40}[light], 1.6)
    w.box(z0 + .07, z1 - .07, h - .34, h - .08, -.006, .05, light if i != 2 else 'amber', 0)
    k.word(w, m, h - .30, .17, ('ОРБИТА', 'РУДНИК', 'ГОНКА')[i], 'soot', -.012, wide=.82, dens=70)
    for t in (m - .16, m + .08):
        w.tube((t, .90, .10), (t, 1.0, .09), .012, 'steel', n=8)
        k.ball(w.p(t, 1.01, .09), .025, 'red' if t < m else 'mustard', n=10)
    for t in (m + .16, m + .21):
        w.tube((t, .90, .08), (t, .915, .08), .016, 'amber', n=10)
    w.box(m - .08, m + .08, .42, .60, .085, .11, 'steel', .008)


def door_south(k):
    """The two metres of wall between the house and the yard."""
    x0, _, z0, x1, h, z1 = GATE
    k.box((x0 - .3, -.4, z0 - .2), (x1 + .3, -.07, z1 + .1), 'soot', 0, dens=2)
    k.plates([x0, 46.4, 47.96, x1], [SZ1 + .0, -49.0, -48.0])
    n = k.ground(0, '-z')
    for a, c in ((-SZ1, 49.0), (49.0, 48.0)):
        k.stripe(n, LEAD_X - .12, LEAD_X + .12, min(a, c) + .014, max(a, c) - .014, 'mustard')
    for x, s in ((x0, -1), (x1, 1)):
        k.box((x, 0, -49.6), (x + s * .3, h, -48.3), 'wall', .02)
        k.box((x - s * .02, .9, -49.5), (x + s * .1, 1.0, -48.45), 'mustard', .01)
        k.box((x - s * .012, 1.5, -49.3), (x + s * .1, 1.56, -48.6), 'cold', 0)
    k.box((x0 - .3, h, -49.6), (x1 + .3, h + .1, -48.3), 'dark', 0)
    k.area((LEAD_X, 1.55, z1 + .02), (0, -.2, -1), 2.7, 2.4, 0xa6cfe8, 10)


# ---------------------------------------------------------------- the way to the trains

def to_train(k):
    """Ribs with cut corners, one after another; on the left the block's water behind openings, on the right the mains."""
    x0, _, z0, x1, h, z1 = TB
    P = PLAN['portals']
    k.box((x0 - .5, -.5, z0), (x1 + .5, -.07, z1), 'soot', 0, dens=2)
    zs = [z1, *P, z0]
    k.dens = 30
    k.plates([x0 + .62, 58.62, 59.98, x1], zs[::-1])
    k.dens = 38
    n = k.ground(0, '-z')
    for a, c in zip(zs, zs[1:]):
        # The gutter under the openings, its light is the water's.
        k.box((x0 + .02, -.03, c + .02), (x0 + .60, -.002, a - .02), 'grate', 0)
        k.stripe(n, LINE_X - .07, LINE_X + .07, -a + .014, -c - .014, 'ink')
    k.box((x0 + .24, -.28, z0), (x0 + .32, -.24, z1), 'cyan', 0)
    k.word(n, 60.02, 72.2, .42, 'ПОЕЗДА', wide=.48, at='middle')
    k.chevron(n, 60.02, 72.95, .32)
    k.word(n, 60.02, 85.6, .42, 'КОЛЬЦО', wide=.48, at='middle')
    s = k.ground(0, '+z')
    k.word(s, -60.02, -93.6, .42, 'БЛОК 7', wide=.48, at='middle')
    k.chevron(s, -60.02, -92.85, .32)
    k.dens = 22
    for i, z in enumerate(P):
        w = k.side([x0, 0, z, x1, h, z], '-z')
        k.gate(w, x0 + .03, x1 - .03, h - .02, corner=.78, jamb=.34, d0=-.15, d1=.15, lip='mustard', lit=None, hatch=i in (0, len(P) - 1))
        w.box(x0 + 1.0, x1 - 1.0, h - .05, h - .03, -.05, .05, 'cold', 0)
        k.area((LINE_X, h - .08, z), (0, -1, 0), 1.3, .1, 0xc8f2ea, 15)
    L, W = k.side(TB, '-x'), k.side(TB, '+x')
    k.box((x0 - .5, h + .20, z0), (x1 + .5, h + .26, z1), 'soot', 0, dens=3)
    W.box(z0, z1, -.1, h + .25, .42, .46, 'soot', 0, dens=3)
    for a, c, lo in ((z0, PLANT[2], -.1), (PLANT[5], z1, -.1), (PLANT[2], PLANT[5], 2.6)):
        L.box(a, c, lo, h + .25, .42, .46, 'soot', 0, dens=3)
    # Overhead: two ducts and a tray.
    k.box((58.0, h - .16, z0), (58.55, h + .14, z1), 'slate', .02)
    k.tube((60.35, h - .10, z0), (60.35, h - .10, z1), .13, 'rust', n=16, caps=False)
    for x, r in ((60.0, .04), (59.9, .03)):
        k.tube((x, h - .05, z0), (x, h - .05, z1), r, 'steel', n=8, caps=False)
    k.box((58.9, h + .02, z0), (59.7, h + .05, z1), 'grate', 0)
    v = next(t['box'] for t in HUB['things'] if t['type'] == 'vending' and t['box'][0] == TB[0])
    m = [z1, *P, z0]
    for i, (hi, lo) in enumerate(zip(m, m[1:])):
        a, c = lo + .2, hi - .2
        left_bay(k, L, a, c, i, v)
        right_bay(k, W, a, c, i)
    b = PLAN['seat']
    bench(k, b, '-x')
    k.machine(v, '+x', 'rust')
    k.area((v[3] + .1, 1.35, (v[2] + v[5]) / 2), (1, -.25, 0), .9, 1.1, 0xcfe6ff, 6)
    # The lit platform beyond the end; the house's gold behind.
    k.area((LINE_X, 2.1, z0 - .35), (0, -.25, 1), 3, 1.6, AMBER, 22)
    k.jet((60.7, .05, -82.9), (-.3, 2.0, .1), .10, .42, (.20, .34, .32), 1.0, speed=1.0)


def left_bay(k, w, a, c, i, v):
    """An opening over the water with a sill, or the wall behind the machine."""
    h = TB[4]
    n0, n1 = PLANT[2], PLANT[5]
    if a < v[2] and c > v[5]:
        k.cladding(w, a, c, .1, h, [1, 1.7, 1], [.55, 1.75, .9], ('slate', 'slate', 'slate', 'wall', 'pale', 'wall', 'slate', 'wall', 'slate'), .05, .3)
        k.board(w, (v[2] + v[5]) / 2, 2.58, 1.9, .34, 'КРУГЛЫЕ СУТКИ', 'c-name', d=-.04)
        return
    if a < n0 or c > n1:
        k.cladding(w, a, c, .1, h, 1 if c - a < 1.5 else 2, [.55, 1.75, .9], ('slate', 'wall', 'slate') if c - a < 1.5 else ('slate', 'slate', 'wall', 'pale', 'slate', 'wall'), .05, .3)
        if c - a > 1.5:
            text, sub, tag, color = ('ВОДА', 'ЛЁД С ПОЯСА · КАЖДЫЙ ДЕНЬ', 'water', 0x9fe0e0) if i < 4 else ('РАСКОЛ', 'ВИД ИЗ ОКНА · КОЛЬЦО 1', 'gate', 0xffb060)
            k.board(w, (a + c) / 2, 1.72, 1.5, 1.4, text, 'c-poster', sub=sub, d=-.04, tag=tag, spill=(color, 5))
        return
    y0, y1 = .92, 2.52
    w.box(a, c, .0, y0 - .06, .04, .4, 'slate', .03)
    k.hatch(w, a + .15, c - .15, .16, .34, 'ink', .36, .036)
    w.box(a, c, y0 - .08, y0, -.10, .5, 'dark', .02)
    w.box(a, c, y0 - .065, y0 - .03, -.115, -.08, 'mustard', .005)
    w.box(a, c, y1, h + .2, .04, .4, 'dark', .02)
    w.box(a + .2, c - .2, y1 + .16, y1 + .22, .0, .06, 'cyan' if i % 2 else 'cold', 0)
    for t, s in ((a, 1), (c, -1)):
        w.box(t - .02, t + .06 * s, y0, y1, -.02, .5, 'dark', .015)
        w.slab((t - s * .02, y1 - .44), (t + s * .46, y1 + .04), .10, .02, .3, 'dark', .015)
    m = (a + c) / 2
    w.box(m - .035, m + .035, y0, y1, .1, .2, 'dark', .008)
    w.tube((a + .08, 1.06, -.12), (c - .08, 1.06, -.12), .026, 'steel', n=10)
    for t in (a + .3, m, c - .3):
        w.box(t - .015, t + .015, y0, 1.05, -.135, -.105, 'dark', .004)


def right_bay(k, w, a, c, i):
    """Mains with valves, a panel of dials, a door of the works, by turns."""
    h = TB[4]
    kind = ('board', 'mains', 'door', 'mains', 'panel', 'mains', 'seat', 'mains', 'end')[i]
    if kind == 'board':
        k.cladding(w, a, c, .1, h, 1, [.55, 1.75, .9], ('slate', 'wall', 'slate'), .05, .3)
        return
    if kind == 'end':
        w.box(a, c, .0, h, .05, .3, 'slate', .02)
        return
    if kind == 'mains':
        w.box(a - .1, c + .1, 0, h + .2, .34, .4, 'wall', 0)
        for y, r, m in ((.52, .26, 'teal'), (1.16, .26, 'teal'), (1.62, .08, 'steel'), (1.90, .12, 'rust'), (2.36, .12, 'pale')):
            w.tube((a - .2, y, .10), (c + .2, y, .10), r, m, n=22 if r > .2 else 12, caps=False)
            for t in (a + .25, c - .25):
                w.tube((t - .05, y, .10), (t + .05, y, .10), r * 1.10 + .01, 'dark', n=22 if r > .2 else 12)
                w.box(t - .04, t + .04, y - r - .06, y + r + .02, .10, .36, 'dark', .01)
        t = (a + c) / 2
        w.tube((t - .16, .52, .10), (t + .16, .52, .10), .33, 'mustard', n=22)
        w.tube((t, .52, .0), (t, .52, -.30), .05, 'steel', n=12)
        k.wheel(tuple(w.p(t, .52, -.30)), 'x', .24, .05, 'mustard', 5, 18)
        w.tube((t + .5, 1.16, .10), (t + .5, 1.16, -.20), .07, 'steel', n=14)
        w.tube((t + .5, 1.16, -.17), (t + .5, 1.16, -.21), .11, 'dark', n=20)
        w.tube((t + .5, 1.16, -.205), (t + .5, 1.16, -.215), .09, 'ink', n=20)
        w.slab((t + .5, 1.16), (t + .55, 1.22), .012, -.222, -.215, 'red', 0)
        # The way the water goes.
        for u in (a + .55, c - .75):
            f = w.k.side([0, 0, 0, w.o[0] + .10 - .262, 0, 0], '+x')
            k.chevron(f, u, 1.16, .20, 'ink', way=2, d=-.002)
        return
    if kind == 'door':
        m = (a + c) / 2
        k.door(w, m - .62, m + .62, 0, 2.08, 'mustard', 'cold', .06)
        k.board(w, m, 2.62, 1.9, .34, 'НАСОСНАЯ 4', 'c-name', d=-.05, tag='gear', spill=(0xffc060, 3))
        k.cladding(w, a, m - .70, .1, h, 1, [.55, 1.75, .9], ('slate', 'wall', 'slate'), .05, .3)
        k.cladding(w, m + 1.0, c, .1, h, 1, [.55, 1.75, .9], ('slate', 'pale', 'wall'), .05, .3)
        w.box(m - .70, m + 1.0, 2.36, h, .06, .3, 'slate', .02)
        return
    if kind == 'panel':
        k.cladding(w, a, c, .1, h, 1, [.55, 1.75, .9], ('dark', 'dark', 'slate'), .06, .3)
        r = k.r
        for j in range(3):
            t0, t1 = a + .1 + (c - a - .2) * j / 3 + .03, a + .1 + (c - a - .2) * (j + 1) / 3 - .03
            w.box(t0, t1, .72, 2.18, -.10, .1, ('slate', 'wall', 'slate')[j], .025)
            w.box(t0 + .08, t1 - .08, 1.62, 2.06, -.112, -.09, 'black', .01)
            for q in range(4):
                w.box(t0 + .12, t0 + .12 + r.uniform(.15, .5) * (t1 - t0 - .24) * 1.6, 1.70 + q * .085, 1.722 + q * .085, -.118, -.11, ('cyan', 'cyan', 'amber', 'cyan')[(q + j) % 4], 0)
            for q in range(6):
                w.box(t0 + .10 + (q % 3) * .2, t0 + .20 + (q % 3) * .2, 1.06 + (q // 3) * .2, 1.16 + (q // 3) * .2, -.115, -.09, ('mustard', 'dark', 'rust', 'dark', 'pale', 'dark')[(q + j) % 6], .008)
        k.board(w, (a + c) / 2, 2.62, 2.2, .34, 'ВОДА БЛОКА 7', 'c-name', d=-.04, spill=(0xffc060, 3))
        return
    # The bench: a map of the line over it.
    k.cladding(w, a, c, .1, h, [1, 1], [.62, 1.7, .9], ('slate', 'slate', 'wall', 'pale', 'slate', 'wall'), .05, .3)
    k.board(w, (a + c) / 2, 1.74, 2.3, 1.05, 'КОЛЬЦО 1', 'c-board', sub='ПОРТ · ВОРОТА «КАСКАД» · РАСКОЛ', d=-.05, arrow='^', note='ПОЕЗД КАЖДЫЕ 4 МИНУТЫ', spill=(0xffb43c, 8))


def water(k):
    """The block's water works: a long basin in green light, vessels in a row, a walkway over it."""
    x0, y0, z0, x1, h, z1 = PLANT
    look = [(x, 1.65, z) for x in (57.95, 58.6, 60.4) for z in np.arange(-93, -73.6, 1.7)]
    k.room('house_water', 13, eyes=look)
    k.box((x0, y0, z0), (x1 - .1, y0 + .05, z1), 'dark', 0)
    k.box((x0, h, z0), (x1, h + .1, z1), 'dark', 0)
    k.box((x0 - .1, y0, z0), (x0, h, z1), 'slate', 0)
    for z in (z0, z1):
        k.box((x0, y0, z - .05), (x1 - .26, h, z + .05), 'slate', 0)
    # The basin: a kerb, the water, lamps under its edge.
    k.box((x0 + 1.9, y0, z0), (x1 - .35, -.32, z1), 'teal', 0, dens=20)
    k.box((x0 + 1.7, y0, z0), (x0 + 1.9, -.05, z1), 'concrete', .03)
    k.box((x1 - .36, y0, z0), (x1 - .12, -.05, z1), 'concrete', .03)
    for x in (x0 + 1.93, x1 - .39):
        k.box((x - .02, -.27, z0 + .3), (x + .02, -.22, z1 - .3), 'cyan', 0)
    n = 6
    for i in range(n):
        z = z0 + (z1 - z0) * (i + .5) / n
        k.tank(x0 + .95, z, y0, 2.9, .78, 'pale' if i % 2 else 'teal', 4, 26)
        k.tube((x0 + .95, 2.9, z), (x0 + .95, h, z), .12, 'steel', n=12, caps=False)
        k.tube((x0 + .95 + .7, .45, z), (x0 + 2.2, .45, z), .09, 'rust', n=12)
        k.tube((x0 + 2.2, .45, z), (x0 + 2.2, -.3, z), .09, 'rust', n=12, caps=False)
        k.number(k.side([x0 + .95 + .80, 0, 0, 0, 0, 0], '-x'), z, 1.35, .52, str(i + 1), 'ink', -.02, dens=40)
        k.box((x0 + 1.0, h - .10, z - .9), (x0 + 1.12, h - .06, z + .9), 'cold', 0)
    for z in np.arange(z0 + 1.7, z1, 3.35):
        k.box((x0, h - .22, z - .08), (x1, h, z + .08), 'dark', .02)
    # The walkway over the water, its rail.
    X = x0 + 3.1
    k.box((X - .4, .02, z0), (X + .4, .06, z1), 'grate', 0)
    for s in (-.4, .4):
        k.box((X + s - .03, -.06, z0), (X + s + .03, .10, z1), 'mustard', .01)
    k.rail((X + .4, .06, z0 + .1), (X + .4, .06, z1 - .1), 'bars', step=2.4, high=.9)
    # Its light, and what falls through the openings onto the floor of the way.
    k.area(((x0 + x1) / 2 + .4, h - .15, (z0 + z1) / 2), (0, -1, 0), 2.6, z1 - z0 - 1, AQUA, 130)
    k.area(((x0 + x1) / 2 + .8, -.18, (z0 + z1) / 2), (0, 1, 0), 2.4, z1 - z0 - 1, 0x59e0d6, 40)
    for z in (-76.65, -80.05, -86.65, -90.15):
        p, q = (53.3, 3.25, z), (59.9, 0, z)
        d = math.dist(p, q)
        k.spot(p, q, AQUA, 1.7 * math.pi * d * d / (3.25 / d), angle=30, soft=.35, reach=12, air=.06, radius=.08)
    k.area((57.4, 1.75, (z0 + z1) / 2), (1, -.1, 0), 1.4, z1 - z0 - 2, AQUA, 75)


# ---------------------------------------------------------------- the lift's well

def well(k):
    """A well of pale panels under the open sky: guides, a ladder, lamps by the storeys; one sees it from the car and through the hall's window."""
    x0, _, z0, x1, h, z1 = WB
    look = [(x, y, z) for x in (66.9, 69.0) for y in (1.65, 4, 7, 10, 13) for z in (-68.6, -67, -66.6)]
    look += [(x, GAL + 1.65, z) for x in (62.8, 65.0) for z in (-69.6, -67, -64.4)] + [(x, 1.65, z) for x in (48, 53, 58, 63) for z in (-68, -66)]
    k.room('lift_well', 13, eyes=look)
    k.box((x0 - .1, -.32, z0), (x1, -.28, z1), 'soot', 0, dens=4)
    e, n, s, w = k.side(WB, '+x'), k.side(WB, '-z'), k.side(WB, '+z'), k.side(WB, '-x')
    ys = [-.3, 2.6, 5.6, 8.6, h]
    for i, (a, c) in enumerate(zip(ys, ys[1:])):
        k.cladding(e, z0 + .2, z1 - .2, a + .12, c - .12, [1, 1.6, 1.6, 1], 1, ('wall', 'pale', 'pale', 'wall') if i % 2 else ('pale', 'wall', 'pale', 'pale'), -.16, .16, cut=.05)
        e.box(z0, z1, c - .10, c + .10, -.34, .0, 'dark', .03)
        e.box(z0 + .8, z1 - .8, c - .16, c - .12, -.30, -.22, 'cold', 0)
        for v in (n, s):
            k.cladding(v, x0 + 3.9, x1 - .2, a + .12, c - .12, 1, 1, 'slate' if i % 2 else 'wall', -.14, .14, cut=.05)
            v.box(x0 + .05, x1, c - .10, c + .10, -.26, .0, 'dark', .03)
        k.word(e, z0 + 1.15, a + 1.0, .7, str(i), 'ink', -.166, wide=1.0)
    k.word(e, (z0 + z1) / 2 + .3, 3.35, 1.9, '7', 'ink', -.166, wide=1.0)
    # The ladder and the cables of the counterweight.
    for o in (-.2, .2):
        n.box(x1 - 1.0 + o - .02, x1 - 1.0 + o + .02, 0, h, -.40, -.36, 'mustard', .006)
    for i in range(38):
        n.box(x1 - 1.2, x1 - .8, .3 + i * .31, .325 + i * .31, -.395, -.37, 'steel', 0)
    for z in (z1 - .55, z1 - .75):
        k.tube((x0 + 4.4, 0, z), (x0 + 4.4, h, z), .05, 'steel', n=10, caps=False)
    k.tube((x0 + 5.1, 0, z1 - .5), (x0 + 5.1, h, z1 - .5), .16, 'rust', n=16, caps=False)
    # The tower's own face round the lift's door and the window.
    for a, c, lo, hi in ((z0, PASS[2] - .02, -.3, 3.4), (PASS[5] + .02, z1, -.3, 3.4), (PASS[2] - .02, PASS[5] + .02, PASS[4] + .02, 3.4), (z0, Z0 + .2, 3.4, 8.1), (Z1 - .2, z1, 3.4, 8.1), (Z0 + .2, Z1 - .2, 7.62, 8.1)):
        w.box(a, c, lo, hi, .052, .058 if hi < 3.5 else .09, 'slate', 0)
    # The day from above.
    k.area(((x0 + x1) / 2 + .4, h - .2, (z0 + z1) / 2), (.25, -1, 0), 5.0, 8.0, DAY, 520)
    k.area((x1 - 1.6, 6.0, (z0 + z1) / 2), (1, .1, 0), 7.0, 6.0, DAY, 60)


def main():
    k = City('house', 61, HUB['rooms'], glow={'signal': 9, 'cyan': 5, 'warm': 14, 'cold': 12})
    k.room('house', DENS, eyes=eyes_hall())
    floor(k)
    north(k)
    gallery(k)
    south(k)
    west(k)
    east(k)
    slopes(k)
    wash_line(k)
    way_sign(k)
    lamps(k)
    hall = grid([44, 0, Z0, 58, 0, Z1], 2.2, (1.65,), .6)
    k.room('house_south', DENS, eyes=grid(SB, 1.7, (1.65, .9), .5) + grid(RB, 1.4, (1.65,), .5) + hall + [(47.2, 1.65, z) for z in (-49, -46, -42)])
    way_out(k)
    k.room('house_rest', DENS, eyes=grid(RB, 1.2, (1.65, .9), .5) + grid(SB, 2.0, (1.65,), .5))
    rest(k)
    k.room('house_door', 18, eyes=grid(GATE, .9, (1.65,), .4) + [(47.2, 1.65, z) for z in (-54, -51.5, -46, -43)] + [(45, 1.65, -51), (49.5, 1.65, -51)])
    door_south(k)
    k.room('to_train', 22, eyes=grid(TB, 1.7, (1.65, .9), .5) + [(x, 1.65, z) for x in (57.4, 59.3, 61.4) for z in (-69.6, -66.5)] + [(x, 1.65, -97.2) for x in (57, 59.3, 62)])
    to_train(k)
    water(k)
    well(k)
    blades(k)
    # Specks that catch the light where people stand and walk.
    stuff = [t['box'] for t in HUB['things']] + PLAN['solid']

    def free(x, z):
        return not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[4] > 1.1 and t[1] < 1 for t in stuff)
    for name, box, step in (('house', HB, 2.0), ('house_south', SB, 2.0), ('house_rest', RB, 1.6), ('to_train', TB, 2.0)):
        into(k, name)
        for x, y, z in grid(box, step, (1.15,), .5):
            if free(x, z):
                k.probe((x, y, z))
    into(k, 'house')
    for x in (45.5, 50.5, 54.8, 59.0):
        k.probe((x, GAL + 1.15, -69.7))
    for z in (-69, -67.2, -65.2):
        k.probe((63.2, GAL + 1.15, z))
    into(k, 'house_south')
    k.probe((51.4, 1.2, -55.5))
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (4096, 1024), 'nocull': (4096, 1024)}.get(MODE, (4096, 2048)))
    # What only shades: the tower over the hall, the rock under it, the roofs round the well.
    blocks = [[40, TOP + .3, -97, 65.4, 13, -47.8], [40, -3, -97, 72, -1.15, -47.8], [40, -1, Z0 - 2.0, 52.2, 13, Z0 - 1.3], [72.1, -1, -73, 73, 13, -62], [65.4, 8.2, -74, 65.9, 13, -62]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.10, .10, .095), sun=0)
    k.write(HERE)


main()
