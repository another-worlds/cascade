"""The receiving yard of «Горн»: the ore train empties its drums over a pit without stopping, and the slag of the furnaces becomes tiles for the roads.

    blender -b --factory-startup -P gorn.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: yard, pit, pour, stamp, stages, flow. x runs along the hall, y into it (its face stands at y 0, the yard before it), z up, metres.
The hall is the one of the game: 74.6 by 47 metres, 23 high, three melt windows between 9 and 14 metres (mvp-region-places.json, smelter).

Counted from the demand (94 t of ore, 49 of metal, 45 of slag in an hour): a train each 18 minutes; 29 tiles of 26 kg in a minute; a tile
that shines with one face needs ten minutes and a half from 1300 to 800 degrees: half a minute on the wheel, the rest on a line four tiles wide
that runs 2.2 metres in a minute, so it is 21 metres long; then an hour in a box, or the tile cracks (44 minutes is the least, if it shone freely). Stage 1: the first furnace. 2: the hall. 3: the pit, the gallery, the office.
4: the line of the tiles, which the shift has built itself, because the heap of slag had closed the road.
"""
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import borrow  # noqa: E402
import far  # noqa: E402
import fittings as fit  # noqa: E402
import ox  # noqa: E402
import body  # noqa: E402
import parts as K  # noqa: E402
import people as men  # noqa: E402
import soil  # noqa: E402
import train as T  # noqa: E402
import wreck  # noqa: E402
from parts import box, cut, guts, hose, lightbar, loft, move, prism, put, shell, skin, slab, spin, text, tube  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, FOLDER, VIEW = ARG[0], ARG[1], ARG[2]
FAST = '--fast' in ARG
G_ = borrow.post(OUT, FOLDER)
K.INK[0] = os.path.join(FOLDER, 'ink')
body.FILE[0] = os.path.join(FOLDER, 'body.npz') if os.path.exists(os.path.join(FOLDER, 'body.npz')) else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
R = random.Random(77)
E4 = Matrix.Identity(4)
wall, stage = T.wall, T.stage
A, ROW = G_['A'], G_['ROW']
X0, X1, H = -46.0, 28.6, 23.0
WINDOWS = ((-41, -27), (-21, -7), (-1, 13))
ROAD = -20.0                       # the middle of the way of the trains
PIT = (-20.5, -11.5)               # along it: a drum is four metres long, it empties in eight seconds at half a metre a second
SLOT = .74                         # half of the slot between the wheels
WHEEL = (3.5, -7.4)
LINE = (7.6, 28.6)                 # 21 metres
BED = (29.6, 36.4)
GALLERY = -16.0
FLOW = VIEW == 'flow'
face = lambda x, y, z: wall((x, y, z), (0, -1, 0))        # a face that looks into the yard
P = lambda *q: tuple(Vector(q))


def flow(kind):
    """What runs in it: only for the drawing of the flows."""
    K.STAGE[0] = 'f_' + kind


# ---- the hall

def hall():
    stage(2)
    slab('black', X0 + .8, X1 - .8, 13.5, 47, 0, H - .4, E4, .1)
    slab('dark', X0, X1, .5, 47.5, H - .5, H + .1, E4, .12)
    for x in (X0 + .4, X1 - .4):
        slab('dark', x - .4, x + .4, .5, 47, 0, H, E4, .1)
    slab('dark', X0, X1, .6, 13.6, -.1, .05, E4, .05)
    cols = [X0 + .5, -41.6, -34, -26.4, -21.6, -14, -6.4, -1.6, 6, 13.6, 21, X1 - .5]
    for i, x in enumerate(cols):            # the bones: they stand off the wall, a brace runs down each
        big = i in (0, len(cols) - 1)
        slab('dark', x - .55, x + .55, -.75, .5, 0, H + .5, E4, .12)
        for z in (3.0, 8.4, 14.6, 20.0):
            slab('slate', x - .72, x + .72, -.92, .3, z - .35, z + .35, E4, .10)
            for s in (-1, 1):
                tube('steel', (x + s * .5, -.95, z), (x + s * .5, -.88, z), .09, None, 6)
        if not big:
            prism('slate', [(-.75, 0), (-3.4, 0), (-3.0, .8), (-.75, 9.5)], x - .22, x + .22, T.SIDE)
            shell(face(x, -3.55, .55) @ move(0, 0, 0), cut(1.3, 1.1, .25), .30, 'slate', .05)
        lightbar(face(x, -.76, 11.4), .10, 3.6, 'warm', .02)
    rows = ((.2, 4.4), (4.6, 8.7), (14.5, 18.5), (18.7, H - .4))
    pal = ('white', 'army', 'ochre')
    for a, b in zip(cols, cols[1:]):
        w = b - a - 1.3
        if w < .5:
            continue
        for j, (z0, z1) in enumerate(rows + ((9.0, 14.2),)):
            x = (a + b) / 2
            if j == 4 and any(q0 - 1 < x < q1 + 1 for q0, q1 in WINDOWS):
                continue
            if j == 0 and a < 4 < b:          # here the slag comes out
                continue
            q = R.random()
            if q < .16 and j < 4:         # an open bay: ducts, valves, a walk for one man
                slab('black', a + .65, b - .65, .3, .5, z0, z1, E4, 0)
                for k in range(3):
                    guts(face(a + .65, .25, z0) @ move(0, 0, .30), .1 + k * w / 3, .15, (k + 1) * w / 3 - .1, z1 - z0 - .15, .2)
                for k in range(5):
                    x_ = a + 1.0 + k * (w - .7) / 4
                    tube(R.choice(('steel', 'hv', 'slate', 'steel')), (x_, .0, z0), (x_, .0, z1), R.uniform(.10, .24), None, 12)
                for z in (z0 + .5, z1 - .5):
                    slab('slate', a + .65, b - .65, -.12, .10, z - .10, z + .10, E4, .02)
            else:
                n = (3 if j == 0 else 2) if w > 4 else 1
                for i in range(n):
                    G = face(a + .65 + w * (i + .5) / n, -.02, (z0 + z1) / 2)
                    m = ('slate' if j == 0 else 'white') if R.random() < .72 else R.choice(('army', 'white', 'slate', 'grey'))
                    shell(G, cut(w / n - .14, z1 - z0 - .14, .62), .26, m, .07)
                    fit.latches(G, w / n - .14, z1 - z0 - .14, .26, .30, .07)
                    if R.random() < .5:
                        shell(G @ move(0, .2, .24), cut((w / n) * .6, (z1 - z0) * .5, .4), .08, m, .04)
                    elif R.random() < .6:
                        for k in range(4):
                            prism('dark', cut((w / n) * .6, .16, .05, 0, -.7 + k * .34), .25, .28, G)
    # The windows: what burns in there is seen from the road.
    slab('dark', X0 + 1, X1 - 1, 13.2, 13.6, 0, H, E4, .05)
    for i, (a, b) in enumerate(WINDOWS):
        for x in np.linspace(a, b, 5):
            slab('slate', x - .16, x + .16, -.25, .35, 8.9, 14.1, E4, .05)
        for z in (9.0, 11.6, 14.0):
            slab('slate', a, b, -.30, .30, z - .14, z + .14, E4, .05)
        slab('pane', a, b, .02, .05, 9.0, 14.0, E4, 0)
        furnace((a + b) / 2, i)
    # Along the wall: ducts, a walk with a rail, lines.
    for z, r, m in ((8.72, .34, 'steel'), (14.42, .26, 'hv'), (18.62, .30, 'slate')):
        hose(m, [(X0 + 1, -1.15, z), (-20, -1.15, z), (0, -1.15, z), (X1 - 1, -1.15, z)], r, None, 12, 4)
    slab('metal', X0 + 2, X1 - 2, -2.1, -.9, 7.9, 8.0, E4, .02)
    for i in range(37):
        x = X0 + 2.5 + i * 1.93
        tube('ochre', (x, -2.05, 8.0), (x, -2.05, 9.05), .03, None, 6)
    for z in (8.5, 9.05):
        tube('ochre', (X0 + 2, -2.05, z), (X1 - 2, -2.05, z), .035, None, 8)
    stage(3)       # the roof: flat plates that throw the heat of the furnaces at the sky
    for i in range(14):
        x = X0 + 3.6 + i * 5.2
        for y in (6, 16, 26, 36):
            G = move(x, y, H + .9) @ spin(-.05, 'X')
            shell(G, cut(4.6, 9.0, .7), .16, 'bronze2', .05)
            for k in range(7):
                slab('dark', -2.1, 2.1, -3.9 + k * 1.25, -3.4 + k * 1.25, .15, .20, G, .02)
                if y == 6:
                    slab('hot3', -2.0, 2.0, -3.2 + k * 1.25, -3.1 + k * 1.25, .16, .19, G, 0)
            for s in (-1, 1):
                tube('slate', (x + s * 1.8, y, H), (x + s * 1.8, y, H + .9), .10, None, 6)
    for x, h in ((-44, 7), (26, 9)):
        tube('steel', (x, 2, H), (x, 2, H + h), .12, None, 6, .04)
        box('red', (.3, .3, .3), move(x, 2, H + h + .1), .05)
    stage(2)
    for y in (4, 14, 24, 34, 44):         # the end that looks over the office
        slab('dark', X1 - .5, X1 + .6, y - .5, y + .5, h_office(), H + .4, E4, .12)
    for y0, y1 in ((4, 14), (14, 24), (24, 34), (34, 44)):
        for z0, z1 in ((8.2, 14.6), (15.0, 22.4)):
            shell(wall((X1 + .02, (y0 + y1) / 2, (z0 + z1) / 2), (1, 0, 0)), cut(y1 - y0 - 1.5, z1 - z0, 1.0), .26, 'white' if (y0 + z0) % 3 > 1 else 'army', .07)
    stage(3)
    G = face(21.0, -.35, 16.6)
    text('ГОРН', 1.25, 'white', G @ move(0, 0, .30))
    for x in (-37, -10, 16):
        shell(wall((x, -1.6, H - 1.2), (0, -1, -.8)), cut(2.6, .7, .15), .16, 'slate', .04)
        prism('slat', cut(2.2, .34, .08), .15, .17, wall((x, -1.6, H - 1.2), (0, -1, -.8)))
        G_['lamp']('SPOT', wall((x, -2.2, H - 1.4), (0, .75, 1)), 15000, (1, .88, .72), 1.5, .4)


def h_office():
    return 7.9


def furnace(x, i):
    """Behind each window: a vessel, its mouth open, a ladle over it on a crane."""
    stage(2)
    c = Vector((x, 7.6, 0))
    ring = lambda r, z, n=28: [tuple(c + Vector((r * math.cos(k * math.tau / n), r * math.sin(k * math.tau / n), z))) for k in range(n)]
    loft('rust', [ring(4.2, 3.0), ring(4.4, 9.4), ring(3.7, 11.0), ring(3.1, 11.2), ring(2.9, 10.4)], smooth=False)
    for z in (5, 7.4, 9.4):
        loft('slate', [ring(4.35, z - .2), ring(4.7, z - .2), ring(4.7, z + .2), ring(4.35, z + .2)])
    if FLOW:
        flow('metal' if i != 2 else 'slag')      # two furnaces, and a vessel that keeps the slag liquid
        loft('steel', [ring(3.4, 4.0), ring(3.6, 8.4), ring(3.4, 8.6), ring(.01, 8.6)], caps=False)
        stage(2)
    loft('melt', [ring(2.95, 10.5), ring(.01, 10.5)][::-1])
    tube('melt', (x - 1.1, 7.6, 10.5), (x - 1.1, 7.6, 13.4), .22, None, 12)
    prism('dark', [(-1.6, 13.2), (-.6, 12.9), (.8, 13.2), (1.2, 14.6), (-1.4, 14.6)], -1.0, 1.0, move(x + .3, 7.6, 0) @ spin(math.pi / 2, 'X'))
    slab('slate', x - 6, x + 6, 7.2, 8.0, 15.2, 16.0, E4, .08)
    K.LIGHTS.append(('AREA', move(x, 6.2, 12.6) @ spin(-1.0, 'X'), 5200, (1, .46, .14), 6.0))
    K.LIGHTS.append(('AREA', move(x, .9, 12.0) @ spin(math.pi / 2, 'X') @ spin(math.pi, 'Y'), 1500, (1, .50, .18), 5.0))


def office():
    """Where the shift changes: windows, a lock, the lamps over it."""
    stage(3)
    a, b, h = X1 + .3, 54.0, 7.6
    slab('dark', a, b, .35, 14, 0, h, E4, .1)
    for x0, x1, z0, z1 in ((a, 38.8, .2, 3.6), (43.4, b, .2, 3.6), (a, 38.8, 3.8, h - .1), (43.4, b, 3.8, h - .1), (38.8, 43.4, 4.0, h - .1)):
        skin(wall((x0 + .1, .05, z0), (0, -1, 0)), x1 - x0 - .2, z1 - z0, ('white', 'grey', 'ochre'), 1.9, .07, .06, .10)
    for x0, x1 in ((30.6, 36.6), (45.6, 51.6)):
        for z in (1.9, 5.7):
            G = face((x0 + x1) / 2, -.10, z)
            shell(G, cut(x1 - x0, 1.9, .35), .16, 'slate', .05)
            prism('inside', cut(x1 - x0 - .5, 1.45, .25), .15, .17, G)
            for k in range(1, 4):
                slab('slate', -(x1 - x0) / 2 + k * (x1 - x0) / 4 - .05, -(x1 - x0) / 2 + k * (x1 - x0) / 4 + .05, -.75, .75, .15, .22, G, .01)
    G_['entrance'](move(41.0, -.2, .92) @ spin(math.pi / 2), 0, 3.0, .92, ('white', 'grey', 'ochre'), 0)
    K.LIGHTS.append(('AREA', move(41, -2.6, 3.6), 60, (1, .80, .56), .6))
    shell(move((a + b) / 2, 7, h), cut(b - a, 13.5, 1.2), .30, 'slate', .08)


# ---- the ore

def way():
    """The road of the trains across the yard, paved with what the works itself has cast."""
    stage(4)
    x0, x1 = -52.0, 44.0
    for j in range(int(x0 / (A / 2)), int(x1 / (A / 2))):
        for r in range(10):
            up = (j + r) % 2 == 0
            x = (j + 1) * A / 2
            y = ROAD - 5 * ROW + (r + .5) * ROW + (ROW / 6 if up else -ROW / 6)
            y = ROAD - 5 * ROW + (r + (.333 if up else .667)) * ROW
            if PIT[0] - .1 < x < PIT[1] + .1 and abs(y - ROAD) < SLOT + .30:
                continue
            if noise.noise(Vector((x * .9, y * 1.3, 5))) > .50:
                continue
            G_['tile'](move(x, y, .012 + R.gauss(0, .0025)) @ spin(R.gauss(0, .004), 'X'), up, R.random() ** 2)
    stage(2)
    for i in range(24):          # the slabs of the yard: laid in the war, wide, sunk
        for k, (ya, yb) in enumerate(((-17.2, -11.4), (-28.6, -22.8))):
            G = move(-50 + i * 4.0, (ya + yb) / 2, -.03 + R.gauss(0, .008)) @ spin(R.gauss(0, .002), 'Y')
            slab('slab', -1.98, 1.98, -(yb - ya) / 2 + .02, (yb - ya) / 2 - .02, -.12, 0, G, .02)
    lane = lambda m, q: prism(m, q, .0, .006, E4)
    for x in np.arange(-48, 42, 2.4):
        for y in (-17.55, -22.45):
            lane('lane', [(x, y - .06), (x + 1.5, y - .06), (x + 1.5, y + .06), (x, y + .06)])
    for k in range(9):           # here one crosses, and hears nothing
        lane('lane', [(38.2 + k * .55, -22.6), (38.5 + k * .55, -22.6), (38.5 + k * .55, -17.4), (38.2 + k * .55, -17.4)])
    for x, y, a in ((37.6, -16.9, 0), (43.6, -23.2, math.pi)):
        sign(move(x, y, 0) @ spin(a), 'g_silent', .70)
    sign(move(PIT[0] - 9.0, -23.4, 0) @ spin(-math.pi / 2 + .35), 'g_speed', .95)


def sign(F, name, w, h=1.9):
    """A plate on a cut post; it looks to -y."""
    shell(F, cut(.60, .44, .12), .10, 'slate', .015)
    prism('dark', [(-.07, .05), (.07, .05), (.05, h), (-.05, h)], -.05, .05, F @ spin(math.pi / 2, 'X'))
    a, b = K._picture(name)
    G = F @ wall((0, -.07, h + b * w / a / 2 - .25), (0, -1, 0))
    shell(G @ move(0, 0, -.03), cut(w + .10, w * b / a + .10, .08), .030, 'slate', .012)
    K.mark(name, G @ move(0, 0, .002), w)


def pit():
    """A slot in the road between the wheels, bars over it, a hopper under it, brushes that keep the dust in."""
    stage(3)
    a, b = PIT
    for s in (-1, 1):
        y = ROAD + s * (SLOT + .16)
        slab('dark', a - .4, b + .4, y - .16, y + .16, -.30, .05, E4, .03)
        K.mark('g_tape', wall(((a + b) / 2 - 2.3, y, .052), (0, 0, 1), (0, 1, 0)), 4.4, .20)
        K.mark('g_tape', wall(((a + b) / 2 + 2.3, y, .052), (0, 0, 1), (0, 1, 0)), 4.4, .20)
        for i in range(60):       # brushes
            x = a + (b - a) * (i + .5) / 60
            box('rubber', (.10, .035, .20), move(x, ROAD + s * SLOT, .06) @ spin(s * .35, 'X'), .008)
        put('slate', [(a, ROAD + s * SLOT, -.1), (b, ROAD + s * SLOT, -.1), (b - 2.6, ROAD + s * .2 + 1.2, -4.2), (a + 2.6, ROAD + s * .2 + 1.2, -4.2)], [(0, 1, 2, 3)])
        lightbar(wall(((a + b) / 2, ROAD + s * (SLOT - .02), -.7), (0, -s, 0)), 6.5, .06, 'inside', .02)
    for x, q in ((a, 2.6), (b, -2.6)):
        slab('dark', x - .2, x + .2, ROAD - SLOT - .3, ROAD + SLOT + .3, -.30, .05, E4, .03)
        put('slate', [(x, ROAD - SLOT, -.1), (x, ROAD + SLOT, -.1), (x + q, ROAD + 1.4, -4.2), (x + q, ROAD + 1.0, -4.2)], [(0, 1, 2, 3)])
    for i in range(23):           # the bars that stop what is too big
        x = a + .4 + i * (b - a - .8) / 22
        slab('steel', x - .035, x + .035, ROAD - SLOT, ROAD + SLOT, -.34, -.10, E4, .012)
    K.LIGHTS.append(('AREA', move((a + b) / 2, ROAD, -3.2) @ spin(math.pi, 'X'), 260, (1, .78, .52), 2.0))
    if FLOW:
        flow('ore')
    heap_ = [(R.gauss((a + b) / 2, 1.6), ROAD + R.uniform(-.7, .7), -3.4 + R.random() * 1.5, R.uniform(.08, .30)) for _ in range(700)]
    for x, y, z, s in heap_:
        box('ore', (s, s * R.uniform(.7, 1.3), s * R.uniform(.6, 1.1)), move(x, y, z) @ spin(R.uniform(0, 3)) @ spin(R.uniform(0, 3), 'X'), s * .28)
    stage(3)
    # On the hall's side: the box of the crusher, its board, a light for the driver.
    B = move(PIT[1] + 1.9, -15.6, 0)
    shell(B, cut(2.6, 2.2, .4), .22, 'slate', .04)
    prism('dark', [(-.95, .2), (.95, .2), (1.05, 1.0), (.8, 2.5), (-.8, 2.5), (-1.05, 1.0)], -.8, .8, B @ spin(math.pi / 2, 'X'))
    for s, q in ((-1, 0), (1, math.pi)):
        G = B @ spin(q) @ wall((0, -.80, 1.35), (0, -1, 0))
        shell(G, cut(1.75, 2.0, .3), .07, 'white', .02)
        fit.latches(G, 1.75, 2.0, .07, .12, .03)
        fit.grille(G @ move(-.35, -.55, .07), .7, .5, 6)
        T.bay(G @ move(.42, -.52, .05), .60, .56, 'slate', 'ТЯГА', 'lid')
        K.mark('g_pit', G @ move(0, .55, .072), 1.15)
    fit.mushroom(B @ wall((.98, 0, 1.2), (1, 0, 0)), .08)
    M = move(PIT[0] - 2.6, -16.6, 0)      # the board stands where the driver looks; from the hall one reads it too
    for x in (-2.1, 2.1):
        prism('dark', [(x - .16, 0), (x + .16, 0), (x + .10, 6.4), (x - .10, 6.4)], -.14, .14, M @ spin(math.pi / 2, 'X'))
        shell(M @ move(x, 0, 0), cut(.9, .8, .2), .16, 'slate', .02)
    G = M @ wall((0, -.2, 5.4), (0, -1, -.12))
    shell(G @ move(0, 0, -.10), cut(5.5, 2.05, .3), .14, 'slate', .04)
    K.display('gorn', G @ move(0, 0, .055), 5.0, 1.5, .05)
    prism('dark', cut(5.5, .16, .04, 0, 1.12), -.1, .55, G)


def falling():
    """The second drum is over the slot, its hatch hangs open. There is no air: the ore falls like a wall and raises no cloud."""
    stage(3) if not FLOW else flow('ore')
    c = (PIT[0] + PIT[1]) / 2
    for _ in range(1500):
        z = R.uniform(-3.2, 1.05)
        x = c + R.uniform(-1.42, 1.42)
        s = min(.34, .035 / max(.02, R.random()) ** .55)
        box('ore', (s, s * R.uniform(.7, 1.3), s * R.uniform(.6, 1.1)), move(x, ROAD + R.uniform(-.52, .52), z) @ spin(R.uniform(0, 3)) @ spin(R.uniform(0, 3), 'X'), s * .28)
    stage(3)
    for s in (-1, 1):
        G = move(c, ROAD + s * .60, .84) @ wall((0, 0, 0), (0, s * .10, .99), (0, -s * .99, .10))
        shell(G @ move(0, -.27, 0), cut(2.9, .54, .09), .05, 'ochre', .015)
    K.LIGHTS.append(('AREA', move(c, ROAD - 2.6, .55) @ spin(1.75, 'X'), 80, (1, .84, .62), .8))
    K.LIGHTS.append(('AREA', move(c, ROAD + 2.6, .9) @ spin(-1.5, 'X'), 330, (1, .74, .46), .9))


def gallery():
    """From the pit to the furnaces: a drum's form again, long and leaning, a belt inside, a stair on its back."""
    stage(3)
    a, b = Vector((GALLERY, -17.0, -1.6)), Vector((GALLERY, .3, 17.4))
    d = (b - a)
    L = d.length
    y = d.normalized()
    x = Vector((1, 0, 0))
    z = x.cross(y)
    F = Matrix(((x.x, y.x, z.x, a.x), (x.y, y.y, z.y, a.y), (x.z, y.z, z.z, a.z), (0, 0, 0, 1)))
    hexa = [(1.55, 0), (.95, 1.05), (-.95, 1.05), (-1.55, 0), (-.95, -1.05), (.95, -1.05)]
    ring = lambda q, k=1.0: [tuple(F @ Vector((u * k, q, v * k))) for u, v in hexa]
    loft('dark', [ring(0, .93), ring(L, .93)][::-1])
    n = 9
    for i in range(n):
        y0, y1 = L * i / n + .16, L * (i + 1) / n - .16
        for j in range(6):
            p, q = Vector(hexa[j]), Vector(hexa[(j + 1) % 6])
            m, e = (p + q) / 2, q - p
            G = F @ wall((m.x, (y0 + y1) / 2, m.y), (e.y, 0, -e.x) if j < 6 else (0, 0, 1), (0, 1, 0))
            G = F @ wall((m.x, (y0 + y1) / 2, m.y), Vector((m.x, 0, m.y)).normalized(), (0, 1, 0))
            if j in (0, 2) and i % 3 != 2:
                shell(G, cut(e.length - .10, y1 - y0, .22), .09, 'white' if i % 4 else 'slate', .03)
                prism('inside', cut(.26, y1 - y0 - .9, .08), .085, .10, G)
            else:
                shell(G, cut(e.length - .10, y1 - y0, .22), .10, 'ochre' if (i == 1 and j == 1) else 'white' if (i + j) % 3 else 'slate', .03)
        for w in (L * i / n,):
            loft('slate', [ring(w - .14, 1.0), ring(w - .14, 1.10), ring(w + .14, 1.10), ring(w + .14, 1.0)][::-1])
    for t in (.36, .70):         # legs
        p = a + d * t
        for s in (-1, 1):
            foot = Vector((p.x + s * 3.0, p.y - .6, 0))
            top = Vector((p.x + s * 1.0, p.y, p.z - .7))
            e = foot - top
            for m, w in (('dark', .34), ('slate', .22)):
                tube(m, top, foot, w / 2 + (.04 if m == 'dark' else 0), None, 6)
            shell(Matrix.Translation(foot), cut(1.1, 1.1, .25), .16, 'slate', .03)
        tube('steel', (p.x - 2.3, p.y - .45, p.z * .42), (p.x + 2.3, p.y - .45, p.z * .42), .07, None, 8)
    for i in range(46):          # the stair
        t = .10 + .86 * i / 46
        c = F @ Vector((1.25, L * t, 1.32))
        slab('metal', c.x - .36, c.x + .36, c.y - .14, c.y + .14, c.z - .02, c.z + .02, E4, .01)
        if i % 5 == 0:
            tube('ochre', (c.x + .36, c.y, c.z), (c.x + .36, c.y, c.z + 1.0), .025, None, 6)
    p, q = F @ Vector((1.61, L * .10, 1.32)), F @ Vector((1.61, L * .96, 1.32))
    for h in (.5, 1.0):
        tube('ochre', p + Vector((0, 0, h)), q + Vector((0, 0, h)), .028, None, 8)
    if FLOW:
        flow('ore')
        for i in range(520):
            t = i / 520
            c = F @ Vector((R.uniform(-.55, .55), L * t, -.55 + R.uniform(0, .35)))
            s = R.uniform(.10, .30)
            box('ore', (s, s, s), Matrix.Translation(c) @ spin(R.uniform(0, 3)), s * .28)


# ---- the slag

def slag():
    """A mouth in the wall, a gutter, a box with two nozzles, a wheel of moulds, the line where the tiles lie till they hold."""
    stage(2)
    x, y = WHEEL
    for s in (-1, 1):
        slab('dark', x + s * 2.9 - .5, x + s * 2.9 + .5, -.9, .5, 0, 5.2, E4, .1)
        slab('slate', x + s * 2.9 - .62, x + s * 2.9 + .62, -1.0, .3, 2.0, 2.7, E4, .1)
    prism('slate', [(-3.6, 4.6), (3.6, 4.6), (3.0, 6.1), (-3.0, 6.1)], .0, 1.7, move(x, 0, 0) @ spin(math.pi / 2, 'X'))
    K.mark('g_tape', face(x, -1.705, 4.85), 5.8, .26)
    slab('black', x - 2.4, x + 2.4, .3, .5, 0, 4.7, E4, 0)
    if FLOW:
        flow('slag')
    q = [(x, .4, 3.75), (x, -1.4, 3.45), (x, -3.2, 3.05)]
    for p0, p1 in zip(q, q[1:]):
        prism('melt', [(-.30, 0), (.30, 0), (.30, .10), (-.30, .10)], 0, (Vector(p1) - Vector(p0)).length, K.T(Vector(p0)) @ (Vector(p1) - Vector(p0)).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    stage(2)
    for s in (-1, 1):
        for p0, p1 in zip(q, q[1:]):
            d = Vector(p1) - Vector(p0)
            G = K.T((Vector(p0) + Vector(p1)) / 2) @ spin(math.atan2(d.z, abs(d.y)), 'X')
            box('dark', (.26, d.length + .1, .62), G @ move(s * .48, 0, -.02), .04)
    for p0, p1 in zip(q, q[1:]):
        d = Vector(p1) - Vector(p0)
        box('slate', (1.3, d.length, .24), K.T((Vector(p0) + Vector(p1)) / 2) @ spin(math.atan2(d.z, abs(d.y)), 'X') @ move(0, 0, -.36), .04)
    for s in (-1, 1):
        prism('slate', [(-.15, 0), (.15, 0), (.10, 2.8), (-.10, 2.8)], -.12, .12, move(x + s * .9, -2.6, 0) @ spin(math.pi / 2, 'X'))
    stage(4)
    B = move(x, -4.2, 2.45)
    shell(B @ move(0, 0, -.35), cut(1.9, 1.9, .4), .70, 'slate', .08)
    for i in range(8):
        tube('steel', (x + 1.0 * math.cos(i * math.pi / 4), -4.2 + 1.0 * math.sin(i * math.pi / 4), 2.6), (x + 1.0 * math.cos(i * math.pi / 4), -4.2 + 1.0 * math.sin(i * math.pi / 4), 2.95), .07, None, 6)
    prism('melt', cut(1.25, 1.25, .3), .36, .38, B)
    for s in (-1, 1):
        tube('dark', (x + s * .42, -4.35, 2.12), (x + s * .42, -4.35, 1.75), .17, None, 10, .11)
        if FLOW:
            flow('slag')
        tube('melt', (x + s * .42, -4.35, 1.76), (x + s * .42, -4.35, 1.10), .055, None, 10, .040)
        stage(4)
    K.LIGHTS.append(('POINT', move(x, -4.9, 1.6), 260, (1, .50, .16), .35))
    # The wheel: sixteen beds, four tiles in each. It turns by one bed every eight seconds, against the hand of a clock from the pouring to the line.
    N, r0, r1 = 16, 1.55, 3.75
    ring = lambda r, z: [(x + r * math.cos(i * math.tau / 48), y + r * math.sin(i * math.tau / 48), z) for i in range(48)]
    loft('dark', [ring(1.0, .30), ring(3.9, .72), ring(3.9, .94), ring(1.4, .94), ring(1.4, 1.35), ring(.9, 1.5), ring(.01, 1.5)])
    tube('slate', (x, y, 0), (x, y, .5), 1.2, None, 12)
    tube('ochre', (x, y, 1.5), (x, y, 1.62), .55, None, 8)
    for i in range(N):
        a = math.pi / 2 - (i + .0) * math.tau / N        # 0 under the nozzles, 4 at the line, the rest go back empty
        G = move(x, y, .94) @ spin(a)
        prism('slate', [(r0, -.36), (r1, -.70), (r1 + .05, .70), (r0, .36)], .0, .10, G)
        for s in (-1, 1):
            tube('steel', (r1 - .1, s * .55, .02), (r1 + .22, s * .55, .02), .04, G, 6)
        hot = {0: 'melt', 1: 'melt', 2: 'hot1', 3: 'hot1'}.get(i)
        for k, (u, v, up) in enumerate(((2.02, .0, True), (2.62, -.02, False), (3.20, -.34, True), (3.20, .34, True))):
            M = G @ move(u, v, .105) @ spin(-math.pi / 2)
            if hot and not (i == 3 and k == 2):
                if FLOW:
                    flow('slag')
                htile(M @ move(0, 0, .045), up, hot)
                stage(4)
            else:
                prism('black', [tuple(p * .97) for p in G_['tile_outline'](up, .02)], .0, .004, M)
    for i in range(40):           # drops that have cooled on the floor
        a, r = R.uniform(0, 6.3), 3.9 + abs(R.gauss(0, .9))
        q = R.uniform(.03, .14)
        K.box('glassy', (q * 2, q * 1.4, q * .5), move(x + r * math.cos(a), y + r * math.sin(a), .02) @ spin(a), q * .2)
    # The line.
    a, b = LINE
    w = 2 * ROW + .16
    slab('dark', a - .5, b + .5, y - w, y + w, .62, .82, E4, .04)
    for s in (-1, 1):
        slab('slate', a - .5, b + .5, y + s * (w + .10) - .09, y + s * (w + .10) + .09, .56, .98, E4, .03)
        for i in range(9):
            K.mark('g_tape', wall((a + 1.2 + i * 2.33, y + s * (w + .192), .80), (0, s, 0)), 2.3, .16)
    for i in range(8):
        X = a + 1.0 + i * 2.72
        for s in (-1, 1):
            prism('slate', [(-.12, 0), (.12, 0), (.18, .60), (-.18, .60)], -.10, .10, move(X, y + s * w * .8, 0) @ spin(math.pi / 2, 'X'))
            box('dark', (.50, .40, .06), move(X, y + s * w * .8, .03), .02)
        tube('steel', (X, y - w, .60), (X, y + w, .60), .06, None, 10)
    for j in range(int((b - a) / (A / 2))):
        for r in range(4):
            up = (j + r) % 2 == 0
            X, Y = a + (j + 1) * A / 2, y - 2 * ROW + (r + (.333 if up else .667)) * ROW
            t = (X - a) / (b - a) + .10 * noise.noise(Vector((X * .8, Y * 1.3, 2))) + R.gauss(0, .015)
            if (j, r) in ((31, 1), (52, 3), (53, 3)):
                continue
            if FLOW:
                flow('slag')
            htile(move(X, Y, .875 + R.gauss(0, .003)) @ spin(R.gauss(0, .006), 'X'), up, 'melt' if t < .06 else 'hot1' if t < .30 else 'hot2' if t < .62 else 'hot3' if t < .88 else 'hot4')
            stage(4)
            if t > .30 and R.random() < .35:
                K.mark('g_stamp', move(X, Y - (.118 if up else -.118), .879), .085)
    for i, X in enumerate((a + 5.2, a + 11.5, a + 17.8)):        # arches: an eye that looks for cracks, a lamp, a number
        for s in (-1, 1):
            tube('slate', (X, y + s * (w + .45), 0), (X, y + s * (w + .45), 2.0), .08, None, 6)
        box('slate', (.30, 2 * w + 1.2, .20), move(X, y, 2.05), .05)
        fit.eye(wall((X, y, 1.94), (0, 0, -1), (0, 1, 0)), .06)
        lightbar(wall((X, y - .8, 1.94), (0, 0, -1), (0, 1, 0)), .10, .7, 'cold', .01)
    for t, e, c in ((.10, 900, (1, .52, .16)), (.32, 520, (1, .36, .09)), (.58, 260, (1, .24, .05)), (.82, 90, (1, .16, .03))):
        for s in (-1, 1):
            K.LIGHTS.append(('AREA', move(a + (b - a) * t, y + s * (w + .6), 1.05) @ spin(s * -1.35, 'X') @ E4, e * .20, c, 3.0))
    # A stand by the line: how it cools, stop, the stamp's place.
    S = move(a + 3.2, y - w - 1.55, 0)
    shell(S, cut(.7, .5, .12), .12, 'slate', .02)
    prism('dark', [(-.10, .1), (.10, .1), (.08, 1.15), (-.08, 1.15)], -.09, .09, S @ spin(math.pi / 2, 'X'))
    G = S @ wall((0, -.05, 1.32), (0, -.80, .60))
    shell(G @ move(0, 0, -.06), cut(.72, .52, .09), .06, 'white', .014)
    K.display('line', G @ move(0, .03, .008), .52, 1.7, .012)
    fit.mushroom(G @ move(.27, -.205, .0), .026)
    slab('metal', LINE[0] - 1, LINE[1] + 1, y - w - 1.35, y - w - .35, .02, .10, E4, .02)        # where one may walk
    for X in np.arange(LINE[0], LINE[1], 7):
        K.mark('g_walk', move(X + 4, y - w - .85, .101) @ spin(-math.pi / 2), .55)


def htile(F, up, m):
    """A tile that still shines."""
    n = 24
    o, q = G_['tile_outline'](up, .026), [p * .36 for p in G_['tile_outline'](up, 0)]
    V = [(p.x, p.y, z) for ring, z in ((o, -.06), (o, -.007), ([p * .975 for p in o], 0), ([p * 1.09 for p in q], 0), (q, -.007), (q, -.06)) for p in ring]
    put(m, V, [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(5) for j in range(n)], F)


def bed():
    """In a box with lids the tiles cool for an hour: quicker, and they crack. At its end an arm takes the stacks."""
    stage(4)
    a, b = BED
    y = WHEEL[1]
    for s in (-1, 1):
        slab('army2', a, b, y + s * 1.75 - .12, y + s * 1.75 + .12, 0, 1.25, E4, .05)
        for i in range(4):
            X = a + .85 + i * 1.7
            slab('slate', X - .10, X + .10, y + s * 1.98 - .10, y + s * 1.98 + .10, 0, 1.4, E4, .03)
        K.mark('g_black', wall(((a + b) / 2, y + s * 1.875, .70), (0, s, 0)), 1.7)
    for X in (a, b):
        slab('army2', X - .10, X + .10, y - 1.75, y + 1.75, 0, .55, E4, .04)
    slab('dark', a, b, y - 1.7, y + 1.7, 1.15, 1.30, E4, .03)
    for i in range(6):            # lids that open one by one: what glows under them is the only sign that it is hot
        X = a + .62 + i * 1.11
        G = move(X, y, 1.36) @ spin(.0 if i != 4 else -.30, 'Y')
        shell(G, cut(.98, 3.3, .22), .10, 'army' if i % 2 else 'slate', .03)
        fit.latches(G, .98, 3.3, .10, .14, .035)
        for s in (-1, 1):
            fit.rail(G @ move(0, s * 1.35, .10), .34, .09, .018)
        slab('hot3', X + .515, X + .595, y - 1.6, y + 1.6, 1.30, 1.335, E4, 0)
    if FLOW:
        flow('heat')
    for k in range(3):            # its heat goes by pipes to the roof of the hall: the box alone is five times too small to shine it away
        q = k * .62
        hose('steel' if k != 1 else 'hv', [(a + .5 + q, y + 1.8, .9), (a + .3 + q * .8, y + 3.4, 1.0), (27.0 + q * .5, -1.9, 2.6), (26.6 + q * .5, -1.6, 8.5), (26.6 + q * .5, -1.6, 17.0), (26.6 + q * .5, -1.2, H - .6), (26.6 + q * .5, 1.5, H + .9)], .17, None, 12)
    stage(4)
    # Stacks that are cold, on frames, a mark on each edge; the arm holds one.
    def stack(F, k, seed=0):
        for z in range(k):
            for q, (u, v, up) in enumerate(((-.30, -.17, True), (.0, .17, False), (.30, -.17, True))):
                G_['tile'](F @ move(u, v, .20 + z * .068) @ spin(R.gauss(0, .02)), up, R.random())
        for v in (-.42, .42):
            slab('army2', -.62, .62, v - .06, v + .06, 0, .12, F, .01)
        for u in (-.45, .45):
            slab('ochre', u - .02, u + .02, -.55, .55, .12 + k * .068, .15 + k * .068, F, .004)
    for i, (X, Y, k) in enumerate(((38.4, -5.4, 14), (40.0, -5.3, 14), (38.5, -7.0, 11), (47.5, -6.2, 14), (49.0, -6.0, 14), (47.7, -7.9, 14))):
        stack(move(X, Y, 0) @ spin(R.gauss(0, .06)), k)
    C = move(38.2, -10.4, 0)
    shell(C, cut(1.6, 1.6, .4), .25, 'slate', .05)
    tube('slate', (0, 0, .2), (0, 0, 1.2), .50, C, 12)
    a1, a2, a3 = Vector((0, 0, 1.45)), Vector((.9, -.4, 3.9)), Vector((2.9, -1.4, 3.7))
    for p, q, r, m_ in ((a1, a2, .26, 'ochre'), (a2, a3, .19, 'ochre')):
        tube('dark', p, q, r * .8, C, 8)
        K.wrap(m_, p, q, (0, -1, .2), r, r * .85, (1.5, 1.5), 5, .10, .90, .06, C)
        K.wrap(m_, p, q, (0, 1, -.2), r, r * .85, (1.1, 1.1), 4, .10, .90, .06, C)
    for p in (a1, a2, a3):
        tube('slate', p + Vector((-.25, .45, 0)) * .8, p + Vector((.25, -.45, 0)) * .8, .30, C, 12)
    hose('hv', [C @ p for p in (Vector((-.3, .3, 1.2)), Vector((-.2, .5, 2.6)), Vector((.8, .1, 4.3)), Vector((2.7, -1.0, 4.0)))], .045)
    tip = a3 + Vector((.15, -.1, -1.0))
    tube('steel', a3, tip, .08, C, 10)
    slab('slate', tip.x - .75, tip.x + .75, tip.y - .10, tip.y + .10, tip.z - .10, tip.z, C, .02)
    for s in (-1, 1):
        slab('ochre', tip.x + s * .72 - .03, tip.x + s * .72 + .03, tip.y - .35, tip.y + .35, tip.z - 1.0, tip.z, C, .01)
    stack(C @ move(tip.x, tip.y, tip.z - 1.02), 11)


def old_things():
    """The first furnace: a bell of the boat they came in, stood on its neck. The stamps of all who have cast here are pressed into its rim."""
    stage(1)
    F = move(31.5, -14.6, 0)
    wreck.nozzle(F @ move(0, 0, .75), 1.35, 2.3)
    for i in range(3):
        a = i * math.tau / 3 + .4
        tube('slate', (31.5 + .5 * math.cos(a), -14.6 + .5 * math.sin(a), 1.0), (31.5 + 1.5 * math.cos(a), -14.6 + 1.5 * math.sin(a), 0), .09, None, 6)
    stage(4)
    G_['beacon'](move(33.6, -14.9, 0))


def slag_heap():
    """Years of slag. A bite has been taken out of it since the line works."""
    def height(x, y):
        p = Vector((x, y, 0))
        q = math.hypot((x + 62) / 15, (y + 30) / 9)
        h = 6.2 * max(0, 1 - q ** 1.5)
        bite = max(0, 1 - math.hypot((x + 50) / 6, (y + 24) / 5))
        return h * (1 - bite) + .5 * noise.noise(p / 1.7) * min(1, h) if h > .02 else -.6
    n, m = 110, 70
    V = [(-80 + 36 * i / n, -41 + 22 * j / m, height(-80 + 36 * i / n, -41 + 22 * j / m)) for j in range(m + 1) for i in range(n + 1)]
    stage(4)
    put('glassy', V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], smooth=False)
    soil.scatter([(x, y, height(x, y) + .05, min(.9, .10 / max(.02, R.random()) ** .6)) for x, y in ((R.uniform(-78, -45), R.uniform(-40, -20)) for _ in range(5200)) if height(x, y) > .05], K.material('glassy'), 'slag stones')


# ---- the ground of the yard

def ground(x, y):
    p = Vector((x, y, 0))
    z = 2.4 * noise.noise(p / 60) + .8 * noise.noise(p / 18 + Vector((7, 3, 1))) + .20 * noise.noise(p / 3.1) + .05 * noise.noise(p / .7)
    k = G_['sm'](0, 26, max(0, max(-62 - x, x - 60, -44 - y)))
    soft = .012 * noise.noise(p / .45) + .03 * noise.noise(p / 2.2)
    track = max(0, 1 - abs(abs(y + 33 + 2 * math.sin(x / 11)) - .95) / .30) if y < -28 else 0
    return z * k + (-.06 + soft) * (1 - k) - .05 * track, 0.0, track


def country():
    G_['ground'] = ground
    st = .16 if VIEW != 'stamp' else .4
    G_['land'](-86, 70, -76, 1.0, .30, 'yard', (PIT[0] - .3, PIT[1] + .3, ROAD - 1.2, ROAD + 1.2))
    if VIEW not in ('stages', 'flow'):
        for q in ((-260, -85.4, -200, 200), (69.4, 260, -200, 200), (-86, 70, -200, -75.4)):
            G_['land'](*q, 1.6, 'far')
        keep = lambda x, y, s: not (-54 < x < 56 and y > -29.5) and not (x < -45 and y > -42 and y < -19)
        soil.scatter(soil.strew(7000 if VIEW != 'stamp' else 1500, (-86, 70, -76, 0), lambda x, y: ground(x, y)[0], keep, [(R.uniform(-60, 60), R.uniform(-60, -34), 3) for _ in range(30)]), G_['dust'](), 'stones')


def people():
    stage(0)
    men.raking(move(WHEEL[0] + 4.05, WHEEL[1] - 3.35, 0) @ spin(.62))           # breaks out the tile that has stuck
    if VIEW != 'stamp':
        men.stamping(move(LINE[0] + 5.6, WHEEL[1] - 1.43, .10) @ spin(.08))
    men.on_watch(move(36.4, -16.2, 0) @ spin(1.9))              # looks both ways: there is nothing to hear
    men.counting(move(PIT[1] + 4.6, -15.9, 0) @ spin(2.5))      # counts the drums
    men.walking(move(24.0, -10.6, .10) @ spin(-math.pi / 2), ('army', 'white'))


# ---- the picture

hall()
office()
way()
pit()
gallery()
slag()
bed()
old_things()
if not FLOW:
    slag_heap()
XH = (PIT[0] + PIT[1]) / 2 + T.FIRST + T.STEP            # the second car stands over the slot
if VIEW != 'stamp':
    T.train(move(XH, ROAD, .012) @ spin(-math.pi / 2), 4)
    falling()
people()
stage(3)
for x, y_, a in ((-33, -30.4, 0), (-24, -12.0, math.pi)):      # lamps along the way
    F_ = move(x, y_, 0) @ spin(math.pi / 2 + a)
    prism('slate', [(-.26, 0), (.26, 0), (.12, 7.0), (.95, 8.4), (.70, 8.6), (-.12, 7.3)], -.13, .13, F_ @ spin(math.pi / 2, 'X'))
    shell(F_, cut(1.0, 1.0, .25), .22, 'slate', .03)
    G = F_ @ move(1.5, 0, 8.45) @ spin(.25, 'Y')
    shell(G, cut(1.7, .60, .14), .12, 'white', .03)
    prism('slat', cut(1.4, .34, .08), -.03, -.01, G)
    G_['lamp']('SPOT', G @ move(0, 0, -.12) @ spin(-.35, 'Y'), 5200 if VIEW not in ('stages', 'flow') else 0, (1, .84, .62), 2.0, .25)
stage(4)
if VIEW == 'stamp':
    stage(0)
    men.stamping(move(LINE[0] + 6.3, WHEEL[1] - 1.43, .10) @ spin(.02), True)
K.pour()
K.settle()
if VIEW != 'flow':
    q = move(45.5, -13.4, 0) @ spin(-math.pi / 2)
    ox.body(FOLDER, q)
    ox.marks(q)
    K.pour()
    K.settle()
if VIEW == 'flow':        # the metal goes out by the far end, the heat by the roof
    flow('metal')
    for i in range(16):
        box('steel', (1.2, 1.2, 1.0), move(-10 - i * 2.35, 6.0, 1.2), .15)
    for i in range(5):
        box('steel', (1.3, 1.3, 1.3), move(-49.5 - (i % 3) * 1.6, -2 + 2.0 * (i // 3), .75), .15)
    flow('heat')
    for a, b in WINDOWS:
        for k in (-3, 0, 3):
            hose('steel', [((a + b) / 2 + k, 7.6, 11.5), ((a + b) / 2 + k * 1.2, 8.5, 16), ((a + b) / 2 + k * 1.6, 9, 20), ((a + b) / 2 + k * 2.0, 8, H + .7)], .22, None, 10)
    K.pour()
    K.settle()
country()
for kind, F_, power, colour, size in K.LIGHTS:
    G_['lamp'](kind, F_, power * {'stages': .2, 'flow': 0}.get(VIEW, 1), colour, size=size)
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 4.6, .0093, (1, .965, .92)
az, el = {'yard': (104, 9), 'pit': (62, 14), 'pour': (100, 7), 'stamp': (100, 9), 'stages': (-140, 44), 'flow': (-150, 40)}[VIEW]
az, el = math.radians(az), math.radians(el)
so = bpy.data.objects.new('sun', sun)
so.matrix_world = Vector((-math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(so)
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.55, .66, .85, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', {'stages': .5}.get(VIEW, .06)
w.node_tree.links.new(lp.outputs['Is Diffuse Ray'], mul.inputs[0])
w.node_tree.links.new(mul.outputs['Value'], bg.inputs[1])
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        for v in pr.devices:
            v.use = v.type == kind
        sc.cycles.device = 'GPU'
        break
    except TypeError:
        continue
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = (48 if FAST else 190), True, 5
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 60 if FAST else 100
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 90
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
eye, look, fov, ex = {
    'yard': ((47, -47, 11.5), (5.5, -9, 4.6), 64, .75), 'pit': ((-12.6, -24.6, .80), (-16.3, -19.8, .95), 74, 1.0), 'pour': ((12.6, -14.4, 2.75), (3.6, -6.1, 1.95), 68, .85), 'stamp': ((13.93, -8.60, 1.74), (14.0, -8.17, .90), 76, .30),
    'stages': ((38, -78, 62), (-6, -4, 6), 30, .2), 'flow': ((44, -78, 47), (-5, 0, 6), 30, .0)}[VIEW]
cam.angle, cam.clip_start, cam.clip_end = math.radians(fov), .05, 300000
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if VIEW == 'stages':
    cam.type, cam.ortho_scale = 'ORTHO', 118
    tint = {1: (.30, .055, .045), 2: (.17, .25, .12), 3: (.05, .20, .42), 4: (.70, .30, .02)}
    for st, c in tint.items():
        m = bpy.data.materials.new('st%d' % st)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
        for o in K.TAKEN.get(st, ()):
            n = o.data.materials[0].name
            if n.startswith(('lane', 'melt', 'hot')):
                continue
            o.data.materials.clear()
            o.data.materials.append(m)
if VIEW == 'flow':
    cam.type, cam.ortho_scale = 'ORTHO', 112
    X = K.glass()
    C = {'ore': (.42, .16, .06), 'metal': (.25, .55, .95), 'slag': (1.0, .32, .03), 'heat': (.95, .06, .03)}
    C = {'f_' + k: K.solid(k, c, .35) for k, c in C.items()}
    for st, obs in K.TAKEN.items():
        for o in obs:
            if o.type == 'FONT' or o.data.materials[0].name in ('lane', 'lane_y', 'dust', 'black', 'slab'):
                o.hide_render = True
                continue
            o.data.materials.clear()
            o.data.materials.append(C.get(st, X))
    for o in bpy.data.objects:
        if o.name.startswith(('ink', 'yard', 'slag stones', 'stones')):
            o.hide_render = True
    bg.inputs[0].default_value = (.0065, .0105, .0150, 1)
    for a, b in ((mul.outputs['Value'], bg.inputs[1]),):
        w.node_tree.links.remove(b.links[0])
    bg.inputs[1].default_value = 1
    sc.cycles.transparent_max_bounces = 96
    sc.view_settings.view_transform, sc.view_settings.look = 'Standard', 'None'
if VIEW not in ('stages', 'flow'):
    far.glows()
    g = Vector(look) - Vector(eye)
    way_ = lambda t, up=0.0: Vector((math.cos(math.atan2(g.y, g.x) - math.radians(t)) * math.cos(up), math.sin(math.atan2(g.y, g.x) - math.radians(t)) * math.cos(up), math.sin(up)))
    far.stars(eye)
    if VIEW == 'yard':
        far.planet(Vector(eye) + way_(-24, math.radians(12)) * 120000, 120000 * math.tan(math.radians(6.5)), so.matrix_world.to_3x3() @ Vector((0, 0, 1)))
sc.view_settings.exposure = ex if VIEW != 'flow' else 0
sc.render.filepath = os.path.join(OUT, 'gorn-%s.jpg' % VIEW)
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
y = WHEEL[1]
marks = {'hall': (-24, 0, 21), 'roof': (-10, 16, 24), 'pit': (-16, -20, .2), 'gallery': (GALLERY, -8, 8.5), 'board': (PIT[0] - 2.6, -16.8, 6.4), 'office': (49, 0, 6), 'mouth': (3.5, -1.7, 5.6), 'wheel': (3.5, y, 1.2), 'line': (18, y, .9), 'bed': (33, y, 1.5),
         'arm': (40.4, -11.6, 3.8), 'old': (31.5, -14.6, 3.0), 'heap': (-51.5, -28.5, 1.6), 'train': (-9.4, -20, 3.2), 'tiles': (24, -20, 0), 'slabs': (0, -26, 0), 'cross': (40, -20, 0), 'truck': (45.5, -13.4, 2.6), 'furn1': (-34, 4.2, 7), 'furn2': (-14, 4.2, 7), 'ladle': (6, 4.2, 7), 'heat': (-9, 8, 19.5), 'out': (-49.5, -1, 1.4), 'ore': (GALLERY, -9, 7.2), 'crew': (LINE[0] + 5.6, y - 1.98, 1.7)}
json.dump({k: [round(v, 4) for v in world_to_camera_view(sc, co, Vector(p))[:2]] for k, p in marks.items()}, open(os.path.join(OUT, 'marks-gorn-%s.json' % VIEW), 'w'))
bpy.ops.render.render(write_still=True)
print('SHOT', VIEW, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
