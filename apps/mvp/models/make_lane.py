"""«Проход 1», the way from the court to the well (city stage 2, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_lane.py -- [grey|draft|final|nocull]

One deep colour, as in the hall at the foot of Lorville's L19 (ПВ-050): old
sodium light under a trench of pipes, ribs with cut corners every four metres
with a red lamp on each, walls that lean in over the head, and at the far end
the pale daylight of the well. Half way a window looks into a pumping station
that works.

The open air is cut in hub.json (pass1); what stands in it is its `things`.
Writes lane_parts.bin, lane_parts.json and lane_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import AMBER, COLD, WARM, City, grid  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in HUB['rooms']}
_, _, Z0, _, H, Z1 = R['pass1']['box']
X0, X1 = 16.0, 38.0
RIBS = (37.05, 33.95, 29.75, 25.25, 20.45, 17.0)
KNEE = 2.72                  # where the walls begin to lean
T0, T1, TOP = -43.05, -39.95, 6.3  # the trench of pipes in the ceiling
SODIUM, PALE, DAY = 0xff8a34, 0xffd9b4, 0xcfdcea
DENS = 24


def eyes():
    out = grid([X0 + .4, 0, Z0, X1 - .4, 0, Z1], 1.7, (1.65, .9), .7)
    return out + [(x, 1.65, z) for x in (39.5, 42, 45) for z in (-42.8, -41.5, -40.2)] + [(x, 1.65, z) for x in (14.5, 11, 6, 2.5) for z in (-43.4, -41.6)] + [(38.8, 6.65, -41.5)]


def floor(k):
    """Plates with a light seam strip down the middle, broken white hatching along both sides, the yellow lead of the walk."""
    xs = [X0, 18.7, 20.45, 22.85, 25.25, 27.5, 29.75, 31.85, 33.95, 36.0, X1]
    k.box((X0, -.5, Z0 - .4), (X1, -.07, Z1 + .4), 'soot', 0, dens=2)
    k.dens = 34
    k.plates(xs, [Z0 + .78, -42.35, -41.25], mat='plate')
    k.plates(xs, [-40.85, -39.9, Z1 - .62], mat='plate')
    # The middle: a paler strip between two rails.
    k.plates([X0, 20.45, 25.25, 29.75, 33.95, X1], [-41.25, -40.85], mat='concrete')
    for z in (-41.25, -40.85):
        k.box((X0, -.04, z - .02), (X1, .004, z + .02), 'steel', .003)
    # Grates over a glow along both walls.
    for a, b in ((Z0 + .05, Z0 + .78), (Z1 - .62, Z1 - .05)):
        for c, d in zip(xs, xs[1:]):
            k.box((c + .02, -.03, a), (d - .02, -.002, b), 'grate', 0)
        m = (a + b) / 2
        k.box((X0, -.32, m - .05), (X1, -.29, m + .05), 'amber', 0)
        k.tube((X0, -.16, m - .2), (X1, -.16, m - .2), .06, 'rust', n=10, caps=False)
    k.dens = 40
    n, e, w = (k.ground(0, u) for u in ('-z', '+x', '-x'))
    for a, b in zip(xs, xs[1:]):
        k.stripe(n, a + .014, b - .014, 41.66, 41.9, 'mustard')  # goes on from the court
    for a, b in ((36.9, 33.0), (31.5, 28.6), (24.6, 21.7), (20.2, 17.3)):
        k.hatch(n, b, min(a, 33.9), 42.42, 42.64, 'ink', .36)
        k.hatch(n, max(b, 19.2), a, 39.98, 40.2, 'ink', .36, lean=-1)
    # Words for who goes to the port (reads along -x) and for who comes home (+x). t of a ground: '-x' reads z downward, '+x' upward.
    k.word(w, 42.86, -35.5, .5, 'ШАХТА 2', wide=.47, at='middle')
    k.chevron(w, 42.86, -34.55, .3)
    k.word(e, -40.0, 17.4, .5, 'ДВОР 7', wide=.6, at='middle')
    k.chevron(e, -40.0, 18.35, .3)
    for x in (32.4, 27.4, 22.4):
        k.chevron(w, 41.05, -x, .26, 'soot', way=1)
    k.dens = DENS


def ribs(k):
    """Portals with cut corners: the frames that carry the port over the passage. A red lamp stands on each."""
    for i, x in enumerate(RIBS):
        w = k.side([x, 0, 0, x, 1, 0], '-x')
        end = i in (0, len(RIBS) - 1)
        k.gate(w, Z0 + .34, Z1 - .34, H - .12, corner=1.28, jamb=.46, d0=-.24, d1=.24, mat='dark', lip='mustard' if end else None, lit=None, hatch=end)
        for s in (-1, 1):
            z = (Z0 if s < 0 else Z1) - s * .335
            if not end:
                # The rib's face to the way: a slate plate, its foot, the red lamp in a slot.
                k.box((x - .16, .5, z - .03), (x + .16, 2.6, z + .03), 'slate', .02)
                k.box((x - .3, 0, z - .14), (x + .3, .4, z + .14), 'dark', .04)
                k.box((x - .305, .3, z - .15), (x + .305, .36, z + .15), 'mustard', .01)
            k.box((x - .05, 1.15, z - s * .035), (x + .05, 2.35, z - s * .03), 'soot', 0)
            k.box((x - .022, 1.25, z - s * .046), (x + .022, 2.25, z - s * .034), 'red', 0)
        # Over the head a deep beam across, a lattice in the trench on it.
        k.box((x - .2, H - .15, T0 - .5), (x + .2, H + .35, T1 + .5), 'dark', .03)
        k.box((x - .205, H - .1, T0 - .2), (x + .205, H - .03, T1 + .2), 'mustard', .01)
        k.lattice((x, H + .5, T0), (x, H + .5, T1), 1.0, 'dark', .1, step=.8)


def trench(k):
    """The open ceiling: mains on hangers between two girders, all of it lit from below by the lamps' own glow."""
    k.box((X0 - .2, TOP, T0 - .6), (X1 + .2, TOP + .2, T1 + .6), 'soot', 0, dens=4)
    for z, s in ((T0, -1), (T1, 1)):
        k.box((X0 - .2, H + .2, z + s * .55), (X1 + .2, TOP, z + s * .65), 'dark', 0, dens=8)
        k.lattice((X0, H + .06, z), (X1, H + .06, z), 1.5, 'dark', .13, step=1.05)
        k.box((X0, H - .06, z - .09), (X1, H + .0, z + .09), 'mustard', .012)
    for y, z, r, m in ((5.65, -42.55, .24, 'rust'), (5.45, -41.95, .15, 'steel'), (5.45, -41.62, .10, 'steel'), (5.85, -41.2, .30, 'slate'), (5.35, -40.62, .10, 'rust')):
        k.tube((X0, y, z), (X1, y, z), r, m, n=18, caps=False, dens=12)
        for x in np.arange(X0 + 1.4, X1, 2.8):
            k.tube((x - .06, y, z), (x + .06, y, z), r * 1.14 + .01, 'dark', n=18, dens=10)
    k.box((X0, 5.1, -40.42), (X1, 5.14, -40.02), 'grate', 0)
    for z in (-40.34, -40.24, -40.14):
        k.tube((X0, 5.18, z), (X1, 5.18, z), .035, 'rubber', n=8, caps=False)
    for x in np.arange(X0 + 1.4, X1, 2.8):
        k.box((x - .03, 5.0, -43.0), (x + .03, 5.06, -39.98), 'steel', 0)
        for z in (-42.55, -41.2):
            k.box((x - .02, 5.0, z - .02), (x + .02, TOP, z + .02), 'steel', 0)


def slopes(k):
    """The wall over the knee leans in to the trench: louvres and calm panels by turns."""
    for z, s, seq in ((Z0, -1, 'LPLPL'), (Z1, 1, 'PLPLP')):
        edge = T0 - .5 if s < 0 else T1 + .5
        w = k.slope((0, KNEE, z), (0, H + .16, edge), (1, 0, 0))
        L = math.dist((KNEE, z), (H + .16, edge))
        w.box(X0, X1, 0, L, .32, .4, 'soot', 0, dens=4)
        for i, (a, b) in enumerate(zip(RIBS[1:], RIBS)):
            a, b = a + .26, b - .26
            if seq[i] == 'L':
                k.louvre(w, a, b, .06, L - .06, .06, .2, rim='slate', back='soot')
            else:
                k.cladding(w, a, b, .06, L - .06, max(1, round((b - a) / 2.1)), 1, ('wall', 'slate'), .02, .26, cut=.03)
        k.box((X0, KNEE - .06, min(z - s * .1, z + s * .62)), (X1, KNEE + .05, max(z - s * .1, z + s * .62)), 'dark', .02)
        k.box((X0, KNEE - .02, z - s * .1), (X1, KNEE + .02, z - s * .125), 'mustard', .006)


def bay(i):
    return RIBS[i + 1] + .3, RIBS[i] - .3


def north(k, b):
    """From the court on: a store's door, the machines, the window of the pumps, the number, the pipes that hiss."""
    w = k.side(b, '-z')
    for a, c in ((X0, RIBS[3]), (RIBS[2], X1)):
        w.box(a, c, -.1, KNEE, .52, .6, 'soot', 0, dens=4)
    w.box(X0, X1, -.06, .11, -.055, .5, 'dark', .015)
    a, c = bay(0)
    k.cladding(w, a, c, .1, KNEE - .05, [1, 1.35, .5], 1, ('slate', None, 'wall'), .05, .3)
    w.box(a + .85, c - .4, 0, KNEE - .05, .2, .5, 'slate', .02)
    k.door(w, a + .86, c - .46, 0, 2.1, 'mustard', 'warm', .12)
    a, c = bay(1)
    k.cladding(w, a, c, .1, KNEE - .05, [1, 3, 1], 1, 'slate', .1, .3)
    k.board(w, (a + c) / 2, 2.40, 2.9, .34, 'ЕДА · ВОДА · КАРТЫ', 'c-name', d=-.12)
    a, c = bay(2)
    pumps(k, w, a, c)
    a, c = bay(3)
    k.cladding(w, a, c, .1, KNEE - .05, [1.2, 2.2, 1.2], [.42, 1], ('dark', 'dark', 'dark', 'wall', 'slate', 'wall'), .02, .3)
    k.number(w, (a + c) / 2, .98, 1.5, '1', 'ink', .012, dens=50)
    k.word(w, a + .2, 2.32, .14, 'ПРОХОД 1', 'ink', .012, at='left', dens=60)
    for t in (c - .5, c - .95):
        k.box((t - .02, 1.0, Z0 - .03), (t + .3, 1.5, Z0 + .06), 'dark', .02)
        k.box((t + .1, 1.36, Z0 + .055), (t + .18, 1.42, Z0 + .068), 'amber', 0)
    a, c = bay(4)
    w.box(a, c, 0, KNEE, .3, .5, 'slate', 0)
    for j, (r, m) in enumerate(((.17, 'rust'), (.10, 'steel'), (.10, 'steel'), (.21, 'slate'), (.08, 'steel'), (.13, 'rust'))):
        t = a + .28 + j * .46
        w.tube((t, 0, .06), (t, KNEE + .3, .06), r, m, n=18, caps=False)
        for y in (.5, 1.45, 2.4):
            w.tube((t, y - .05, .06), (t, y + .05, .06), r * 1.16 + .01, 'dark', n=18)
    k.wheel((a + .74, 1.32, Z0 + .22), 'z', .16, .05, 'red', 4, 14)
    return w


def pumps(k, w, a, c):
    """A window with cut corners into the pumping station: three pumps in cold light, a man would see to them."""
    y0, y1, deep = .84, 2.5, 2.7
    w.box(a, c, .1, y0 - .06, -.02, .4, 'dark', .03)
    w.box(a, c, y0 - .1, y0, -.1, .3, 'mustard', .02)
    k.hatch(w, a + .1, c - .1, .5, .68, 'ink', .3, -.024)
    # The frame: posts, a lintel, cut corners; bars across.
    for u, v in ((a, a + .14), (c - .14, c)):
        w.box(u, v, y0, y1 + .16, -.04, .3, 'dark', .02)
    w.box(a, c, y1, y1 + .18, -.04, .3, 'dark', .02)
    for p, q in (((a + .1, y1 - .42), (a + .52, y1 + .02)), ((c - .1, y1 - .42), (c - .52, y1 + .02))):
        w.slab(p, q, .13, -.03, .24, 'dark', .015, more=.05)
    for i in range(1, 3):
        t = a + (c - a) * i / 3
        w.box(t - .03, t + .03, y0, y1, .02, .1, 'dark', .01)
    # The room behind: one light on the floor, one over the pumps.
    F = -.6
    w.box(a - .3, c + .3, F - .1, F, .3, deep + .2, 'plate', 0)
    w.box(a - .3, c + .3, F, 3.4, deep, deep + .1, 'pale', 0)
    k.cladding(w, a - .3, c + .3, F, 3.3, 4, [1.1, 2, 1], ('slate', 'wall', 'slate', 'wall', 'pale', 'pale', 'pale', 'pale'), deep - .12, .12)
    w.box(a - .3, c + .3, 3.3, 3.4, .1, deep, 'dark', 0)
    for t in (a - .3, c + .2):
        w.box(t, t + .1, F, 3.3, .3, deep, 'wall', 0)
    for i in range(3):
        t = a + (c - a) * (i + .5) / 3
        x, y, z = w.p(t, 0, 1.55)
        k.tank(x, z, F, 1.62, .46, 'teal', 3)
        k.tube((x, 1.55, z), (x, 2.3, z), .13, 'steel', n=14)
        k.tube((x, 1.62, z), (x, 1.78, z), .3, 'orange', n=18)
        k.number(w, t, .72, .42, str(i + 1), 'ink', 1.085, dens=60)
        k.wheel(w.p(t + .3, 1.98, 1.1), 'z', .15, .04, 'red', 4, 12)
        w.tube((t + .3, 1.98, 1.1), (t + .02, 1.98, 1.5), .035, 'steel', n=8)
    w.tube((a - .3, 2.34, 1.55), (c + .3, 2.34, 1.55), .17, 'slate', n=16)
    w.tube((a - .3, 2.78, 1.9), (c + .3, 2.78, 1.9), .12, 'rust', n=14)
    w.box(a + .3, c - .3, 3.18, 3.24, 1.0, 1.12, 'cold', 0)
    f = w.inward()
    k.area(w.p((a + c) / 2, 3.12, 1.06), (0, -1, .1), 2.8, .2, 0xa8e6ee, 34)
    k.area(w.p((a + c) / 2, 1.9, .1), f, 3.0, 1.3, 0x7fd0dc, 7)
    k.jet(w.p(a + .5, -.4, 2.0), (.5, 2.2, .3), .12, .5, (.14, .22, .23), 1.0, speed=1.0)


def south(k, b):
    """The other side: the pumping station's door, a shutter with a poster, the bench, a cage with stores, the lit board of the way."""
    w = k.side(b, '+z')
    for a, c in ((X0, RIBS[4]), (RIBS[3], X1)):
        w.box(a, c, -.1, KNEE, .52, .6, 'soot', 0, dens=4)
    w.box(X0, X1, -.06, .11, -.055, .5, 'dark', .015)
    a, c = bay(0)
    k.cladding(w, a, c, .1, KNEE - .05, [.5, 1.35, 1], 1, ('wall', None, 'slate'), .05, .3)
    w.box(a + .4, c - .85, 0, KNEE - .05, .2, .5, 'slate', .02)
    k.door(w, a + .46, c - .86, 0, 2.1, 'rust', 'cold', .12)
    k.board(w, a + 1.05, 2.45, 1.5, .3, 'НАСОСНАЯ 3', 'c-name', d=.02)
    a, c = bay(1)
    w.box(a, a + .16, 0, KNEE, .0, .3, 'dark', .02)
    w.box(a + 2.2, a + 2.36, 0, KNEE, .0, .3, 'dark', .02)
    k.shutter(w, a + .16, a + 2.2, 0, 2.3, 'slate', .16)
    w.box(a, a + 2.36, 2.3, KNEE, .0, .3, 'dark', .03)
    k.word(w, a + 1.18, 2.4, .2, 'СКЛАД 12', 'ink', -.004, dens=60)
    w.box(a + 2.5, c, .1, KNEE - .05, .06, .3, 'wall', .03)
    k.board(w, (a + 2.5 + c) / 2, 1.5, .98, 1.7, 'СМЕНА 2', 'c-poster', sub='ДОКИ · КРАНЫ', d=-.03, tag='crane', spill=(0xffb060, 5))
    a, c = bay(2)
    k.cladding(w, a, c, .1, KNEE - .05, 3, [.35, 1], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), .04, .3)
    k.board(w, (a + c) / 2, 1.72, 2.6, 1.15, 'ВОДА', 'c-poster', sub='БЕРЕГИТЕ КАПЛЮ', d=-.05, tag='water', spill=(0x7fd8dc, 5))
    k.lampline(w, a + .5, c - .5, 2.55, 'warm', -.12, .04)
    a, c = bay(3)
    cage(k, w, a, c)
    a, c = bay(4)
    k.cladding(w, a, c, .1, KNEE - .05, 2, [.9, 1.8], ('dark', 'dark', 'slate', 'slate'), .06, .3)
    k.board(w, (a + c) / 2, 1.78, 2.3, 1.2, 'ТЕРМИНАЛ 1', 'c-board', sub='ПЛОЩАДКИ 1-9 · МАГАЗИН', d=-.06, arrow='>', note='140 М', spill=(0xffb43c, 11))
    for t in (a + .42, a + 1.12, c - .5):
        x, _, z = w.p(t, 0, -.36)
        k.barrel(x, z, 0, .98, .29)
    return w


def cage(k, w, a, c):
    """Stores behind a mesh: shelves with boxes under a warm lamp."""
    deep = 1.5
    w.box(a, c, 0, .1, .0, deep, 'plate', 0)
    w.box(a, c, .1, 2.7, deep, deep + .1, 'slate', 0)
    w.box(a, c, 2.62, 2.7, .1, deep, 'dark', 0)
    for t in (a, c - .1):
        w.box(t, t + .1, .1, 2.7, .1, deep, 'wall', 0)
    for y in (.78, 1.42, 2.04):
        w.box(a + .1, c - .1, y, y + .04, .75, deep - .04, 'steel', .008)
        t = a + .2
        while t < c - .5:
            l = float(k.r.uniform(.28, .62))
            h = float(k.r.uniform(.2, .46))
            w.box(t, min(t + l, c - .16), y + .04, y + .04 + h, .85, deep - .08, str(k.r.choice(['mustard', 'rust', 'teal', 'wall', 'slate', 'pale'])), .02)
            t += l + float(k.r.uniform(.05, .22))
    # The mesh in a frame of dark posts with a yellow hand.
    n = 4
    for i in range(n + 1):
        t = a + (c - a) * i / n
        w.box(max(a, t - .035), min(c, t + .035), 0, 2.7, .02, .1, 'dark', .01)
    for i in range(n):
        t, u = a + (c - a) * i / n + .04, a + (c - a) * (i + 1) / n - .04
        w.box(t, u, .16, 2.6, .055, .062, 'grate', 0)
    for y in (.1, 1.3, 2.6):
        w.box(a, c, y, y + .05, .01, .1, 'dark', .008)
    w.box(a, c, 1.31, 1.34, .0, .03, 'mustard', .004)
    w.box(a + .5, c - .5, 2.56, 2.6, .5, .6, 'warm', 0)
    k.area(w.p((a + c) / 2, 2.5, .55), (0, -1, 0), 3.0, .1, WARM, 20)


def lamps(k):
    """Two pools of sodium light with calm grey between them; the machines glow cold; at one end the court's blue, at the other the well's day."""
    for x, z, c, br, m in ((35.5, -41.6, SODIUM, 1.3, 'amber'), (31.8, -41.1, PALE, .55, 'warm'), (27.4, -41.4, SODIUM, 1.45, 'amber'), (22.8, -41.2, PALE, .8, 'warm'), (18.7, -41.3, DAY, 1.0, 'cold')):
        # A box lamp hung in the trench.
        k.box((x - .62, 4.86, z - .19), (x + .62, 5.04, z + .19), 'dark', .03)
        k.box((x - .56, 4.845, z - .13), (x + .56, 4.87, z + .13), m, 0)
        k.spot((x, 4.80, z), (x, 0, z), c, br * math.pi * 23, angle=92, soft=.8, air=.8, radius=.25)
        # Its glow on the pipes over it.
        k.area((x, 4.98, z), (0, 1, 0), 1.6, .6, c, 6)
    # Grey light over the pipes and down the leaning walls: shapes read by it, the lamps only colour them.
    k.area((27, 6.15, -41.5), (0, -1, 0), 20, 2.4, 0xa3a9c0, 42)
    for x in (20.6, 29.6):
        k.area((x, 4.3, Z1 - 1.9), (0, -.35, 1), 4.6, .3, 0xb9b4c4, 9)
        k.area((x + 4.2, 4.3, Z0 + 1.9), (0, -.35, -1), 4.6, .3, 0xb9b4c4, 9)
    k.area((31.9, 1.6, -43.52), (0, -.35, 1), 2.8, 1.2, 0xffb070, 6)
    # The well's daylight stands in the far mouth, the court's flood behind the near one.
    k.area((15.7, 2.3, -41.5), (1, -.05, 0), 5.2, 3.6, 0xc9d6e4, 44)
    k.area((38.2, 2.0, -41.5), (-1, -.15, 0), 4.6, 3.2, 0x9cd4dc, 9)
    k.jet((17.7, 2.9, -44.1), (.8, -.7, 1.7), .05, .42, (.42, .26, .13), 2.0, speed=2.2)
    k.jet((23.4, -.05, -38.85), (-.2, 2.5, -.4), .14, .6, (.40, .20, .08), 1.2, speed=1.0)


def furniture(k):
    for t in HUB['things']:
        b = t['box']
        if not (X0 <= (b[0] + b[3]) / 2 <= X1 and Z0 - .1 <= (b[2] + b[5]) / 2 <= Z1 + .1):
            continue
        x0, y0, z0, x1, y1, z1 = b
        if t['type'] == 'vending':
            k.machine(b, t['face'], 'rust' if x0 > 31 else 'teal', 'cold')
        elif t['type'] == 'crates':
            k.crate((x0, 0, z0 + .06), (x0 + 1.55, 1.05, z1 - .04), 'slate')
            k.crate((x0 + 1.65, 0, z0 + .1), (x1, .72, z1 - .04), 'rust', 'dark')
            k.crate((x0 + 1.8, .72, z0 + .16), (x0 + 2.9, y1, z1 - .1), 'wall', 'mustard', .03)
        else:
            k.thing(t)


def main():
    k = City('lane', 11, HUB['rooms'], glow={'signal': 9})
    E = eyes()
    k.room('pass1', DENS, eyes=E)
    b = [X0, 0, Z0, X1, H, Z1]
    floor(k)
    ribs(k)
    trench(k)
    slopes(k)
    north(k, b)
    south(k, b)
    furniture(k)
    lamps(k)
    stuff = [t['box'] for t in HUB['things']]
    for x, y, z in grid([X0, 0, Z0 + .6, X1, 0, Z1 - .5], 1.9, (1.15,), .5):
        if not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[4] > 1 for t in stuff):
            k.probe((x, y, z))
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (1024, 1024), 'nocull': (2048, 1024)}.get(MODE, (2048, 1024)))
    # What only shades: the mass round the passage.
    blocks = [[X0 - 2, 6.5, Z0 - 8, X1 + 2, 12, Z1 + 8], [X0 - 1, -3, Z0 - 8, X1 + 1, -.7, Z1 + 8]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.05, .045, .04), sun=0)
    k.write(HERE)


main()
