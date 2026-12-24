"""«Колодец», the port's freight shaft 2 (city stage 2, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_well.py -- [grey|draft|final|nocull]

After the low orange passage the walk comes out beside a machine: a shaft 46 m
deep, a yellow headframe over it, ropes that run from the winding engine in the
wall up over two wheels and down to a platform with containers. Pale daylight
falls through the open hatch, the works glow orange from below. Compared with
Lorville's Leavsden Station and the L19 commons in ПВ-050: tall blank bodies
with thin bright edges, a name with hatched bands over a yellow beam, human
measure from rails, doors and a stair.

The open air is cut in hub.json (well, well_hatch, sight.shaft), the levels in
well.json; both make the colliders too (tools/gen-places.mjs). The shop behind
the east gate is stores.py.
Writes well_parts.bin, well_parts.json and well_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import AMBER, COLD, WARM, City, Plane, grid  # noqa: E402
from stores import kalibr  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'well.json'), encoding='utf8'))
MASS = json.load(open(os.path.join(HERE, 'masses.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in HUB['rooms']}
X0, _, Z0, X1, H, Z1 = R['well']['box']
GX0, _, GZ0, GX1, _, GZ1 = R['well_hatch']['box']
HX0, BOT, HZ0, HX1, _, HZ1 = HUB['sight']['shaft']
ROOF, UP = 12.0, PLAN['gallery']
DENS = 19
DAY, WORKS = 0xc2d9dc, 0xffa040
# The day's lamp over the hatch and the middle of its patch on the west walk.
LAMP, PATCH = (33.3, 48, -28.6), (2.5, 0, -35.8)
DRUM, SHEAVE, R_DRUM, R_WHEEL, ROPES = (-1.5, 2.1), (8.15, 9.9), 1.17, 1.15, (-35.2, -32.8)


def ring():
    return [p for p in grid([X0, 0, Z0, X1, 0, Z1], 1.7, (1.65, .9)) if not (HX0 - .2 < p[0] < HX1 + .2 and HZ0 - .2 < p[2] < HZ1 + .2)] + [(6.1, y, z) for y in (1.65, 1.0) for z in (-35.8, -34, -32.2)]


def high():
    return [(x, UP + 1.65, -45.2) for x in (.8, 3, 5.5, 8, 10.5, 13)] + [(15.2, UP + 1.65, z) for z in (-45, -42.5, -40, -37.5, -35, -33)] + [(15.2, 1.65 + UP * q, -24.2 - 8.1 * q) for q in (0, .25, .5, .75, 1)]


def mouths():
    return [(x, 1.65, z) for x in (17.5, 20, 24, 29, 35) for z in (-42.8, -41.5, -40.2)] + [(x, 1.65, z) for x in (9.2, 10.7, 12.2) for z in (-21.2, -19.4, -17.6)] + [(x, 1.65, z) for x in (-1.5, -4, -8, -14) for z in (-26.4, -25, -23.6)]


AIR = [(9, 30, -34), (30, 45, -20), (-20, 40, -50), (20, 60, -80), (-30, 70, 20), (60, 90, -30)]


def floor(k):
    """Plates round the hole, its black and yellow kerb, the lead that turns to the port, words."""
    k.dens = 32
    k.box((X0 - .4, -.5, Z0 - .4), (X1 + .4, -.07, HZ0 - .3), 'soot', 0, dens=2)
    k.box((X0 - .4, -.5, HZ1 + .3), (X1 + .4, -.07, Z1 + .4), 'soot', 0, dens=2)
    k.box((X0 - .4, -.5, HZ0 - .3), (HX0 - .3, -.07, HZ1 + .3), 'soot', 0, dens=2)
    k.box((HX1 + .3, -.5, HZ0 - .3), (X1 + .4, -.07, HZ1 + .3), 'soot', 0, dens=2)
    xs = [0, 2.35, 4.7, 7.2, 9.8, 12.3, 14.2, 16]
    k.plates(xs, [-46, -44.4, -42.9, -41.6, -40.3])
    k.plates(xs, [-27.7, -26.2, -24.6, -23.2, -22])
    zs = [-40.3, -38.2, -36.4, -34, -31.6, -29.7, -27.7]
    k.plates(xs[:3], zs)
    k.plates(xs[-3:], zs)
    # The kerb, and white hatching where nobody should stand.
    for a, c in (((HX0 - .3, HZ0 - .3), (HX1 + .3, HZ0)), ((HX0 - .3, HZ1), (HX1 + .3, HZ1 + .3)), ((HX0 - .3, HZ0), (HX0, HZ1)), ((HX1, HZ0), (HX1 + .3, HZ1))):
        k.box((a[0], -.9, a[1]), (c[0], .02, c[1]), 'hazard', .01)
    k.dens = 38
    n, s, e, w = (k.ground(0, u) for u in ('-z', '+z', '+x', '-x'))
    k.hatch(n, 5.5, 11.6, 41.02, 41.26, 'ink', .42)
    k.hatch(n, 5.0, 12.0, 26.95, 27.19, 'ink', .42)
    k.hatch(w, 28.6, 39.4, -4.62, -4.38, 'ink', .42)
    k.hatch(e, -39.4, -28.6, 12.38, 12.62, 'ink', .42)
    # The yellow lead: along the north walk, south along the hole, out to the port.
    g = .014
    for a, b in zip(xs, xs[1:]):
        if b > 3.2:
            k.stripe(n, max(a, 2.86) + (g if a > 2.86 else 0), b - g, 41.66, 41.9, 'mustard')
    zz = [-41.6, -40.3, *zs[1:], -26.2, -24.9]
    for a, b in zip(zz, zz[1:]):
        k.stripe(n, 2.86, 3.10, -b + g, -a - g, 'mustard')
    for a, b in ((0, 2.35), (2.35, 3.1)):
        k.stripe(n, a + g, b - (g if b < 3 else 0), 24.9, 25.14, 'mustard')
    k.word(w, 44.0, -7.6, .52, 'ТЕРМИНАЛ 1', wide=.74, at='middle')
    k.chevron(w, 40.75, -1.55, .5, way=-2)
    k.word(s, -1.5, -31.4, .5, 'ТЕРМИНАЛ 1', wide=.62, at='middle')
    k.chevron(s, -1.5, -30.3, .5)
    k.word(e, -42.95, 5.4, .5, 'ДВОР 7', wide=.9, at='middle')
    k.word(n, 1.35, 37.6, .5, 'ДВОР 7', wide=.8, at='middle')
    for x, z, a, b in ((.3, -45.7, 1, 1), (13.9, -40.6, -1, -1), (.9, -22.3, 1, -1), (14.0, -27.4, -1, 1)):
        k.box((x, 0, z), (x + a * .5, .003, z + b * .06), 'ink', 0)
        k.box((x, 0, z), (x + a * .06, .003, z + b * .5), 'ink', 0)
    k.dens = DENS


def west(k, b):
    """At the end of the lane the lit board and the shaft's name; then the winding engine; the way out to the port."""
    w = k.side(b, '-x')
    N0, N1 = PLAN['winder'][2], PLAN['winder'][5]
    for a, c, lo, hi in ((Z0 - .3, N0 - .55, -.1, H + .1), (N0 - .55, N1 + .55, -.1, .45), (N0 - .55, N1 + .55, 5.7, H + .1), (N1 + .55, -28.2, -.1, H + .1), (-28.2, Z1 + .3, 4.75, H + .1)):
        w.box(a, c, lo, hi, .52, .62, 'dark', 0)
    w.box(Z0, N0 - .5, 0, .5, -.06, .5, 'dark', .04)
    k.cladding(w, Z0, N0 - .45, .56, 4.72, [1.7, 4.3, 1.8], 1, ('slate', 'wall', 'slate'), .08, .4, cut=.04)
    k.board(w, -42.25, 2.6, 3.5, 1.75, 'ТЕРМИНАЛ 1', 'c-board', sub='МАГАЗИН · ПЛОЩАДКИ 1-9', d=-.06, arrow='<', note='110 М', spill=(0xffb43c, 15))
    k.hatch(w, -43.9, -40.6, 1.18, 1.42, 'ink', .4, .076)
    w.box(-39.5, -39.3, .7, 4.5, -.04, .3, 'dark', .03)
    w.box(-39.43, -39.37, 1.1, 4.1, -.06, .0, 'signal', 0)
    # The name of the shaft over a yellow beam.
    k.ibeam((.1, 5.14, -44.3), (.1, 5.14, N0 - .5), .3, .34, 'mustard', edge='sand')
    w.box(-43.6, -38.9, 4.86, 4.96, -.34, -.16, 'dark', .02)
    w.box(-43.5, -39.0, 4.84, 4.865, -.30, -.20, 'cold', 0)
    k.area(w.p(-41.25, 4.80, -.42), (-.34, -.94, 0), 4.4, .2, DAY, 34, spread=165)
    w.box(-44.2, N0 - .55, 5.34, 8.15, -.16, .4, 'slate', .05)
    for y in (5.46, 7.74):
        k.hatch(w, -44.0, N0 - .75, y, y + .3, 'ink', .42, -.164)
    k.word(w, (-44.2 + N0 - .55) / 2, 6.26, 1.02, 'ШАХТА 2', 'ink', -.164, deep=.04, wide=.98, dens=28)
    for z in (-43.2, -41.2, -39.2):
        w.box(z - .05, z + .05, 8.3, 8.4, -.95, .2, 'dark', .015)
        w.box(z - .4, z + .4, 8.28, 8.42, -1.1, -.9, 'dark', .02)
        w.box(z - .36, z + .36, 8.262, 8.28, -1.07, -.93, 'cold', 0)
    k.area(w.p(-41.2, 8.22, -1.0), (-.62, -.78, 0), 5.2, .3, DAY, 26, spread=150)
    k.louvre(w, -44.2, N0 - .55, 8.6, 10.3, .0, .3)
    for i, (r, m) in enumerate(((.14, 'rust'), (.09, 'steel'), (.09, 'steel'), (.12, 'slate'))):
        t = -45.75 + i * .36
        w.tube((t, UP, .1), (t, H, .1), r, m, n=14, caps=False)
        for y in (6.2, 8.3):
            w.tube((t, y - .05, .1), (t, y + .05, .1), r * 1.18, 'dark', n=14)
    winder(k, w, N0, N1)
    # Over the engine: tall blank fields, the ropes come out under them.
    k.cladding(w, N0 - .5, N1 + .5, 5.72, 10.36, [2.5, 3.0, 2.5], 1, ('wall', 'slate', 'wall'), .04, .4, cut=.05)
    w.box(-34.1, -33.9, 6.3, 9.8, -.05, .3, 'dark', .03)
    w.box(-34.03, -33.97, 6.6, 9.5, -.07, .0, 'signal', 0)
    # A pier with the shaft's number, the mouth of the way to the port.
    w.box(-29.8, -28.3, 0, .5, -.06, .5, 'dark', .04)
    k.cladding(w, -29.78, -28.32, .56, 10.36, 1, [4.1, 5.6], 'slate', .04, .4, cut=.05)
    k.number(w, -29.05, 1.5, 1.45, '2', 'ink', .036, dens=46)
    k.gate(w, -27.6, -22.45, 4.2, corner=1.1, jamb=.6, d0=-.75, d1=.12, lit='warm')
    w.box(-28.25, Z1, 4.9, 6.05, -.22, .4, 'slate', .05)
    k.board(w, -25.05, 5.46, 4.7, .66, 'ТЕРМИНАЛ 1 · МАГАЗИН', 'c-name', d=-.32, arrow='^', spill=(0xffb43c, 7))
    k.cladding(w, -28.25, Z1, 6.12, 10.36, [3.2, 3.0], 1, ('wall', 'slate'), .04, .4, cut=.05)
    k.louvre(w, -24.6, -22.6, 7.6, 9.6, -.04, .1, rim='dark')
    return w


def winder(k, w, N0, N1):
    """The room of the winding engine behind a wide opening: the motor, a gear, a board with lamps. The drum turns (turning)."""
    F, D = .3, 3.6
    k.gate(w, N0, N1, 5.15, corner=.8, jamb=.42, d0=-.14, d1=.34, mat='dark', lip='mustard', lit='warm', y0=.95, hatch=False)
    w.box(N0 - .44, N1 + .44, .45, .95, -.24, .36, 'dark', .04)
    w.box(N0 - .44, N1 + .44, .86, .97, -.27, -.2, 'mustard', .012)
    k.hatch(w, N0 + .2, N1 - .2, .54, .8, 'ink', .42, -.244)
    a, c = N0 - .5, N1 + .5
    w.box(a, c, F - .1, F, .3, D + .1, 'plate', 0)
    k.cladding(w, a, c, F, 5.6, [2.2, 3.4, 2.6], [1.2, 2, 1], ('slate', 'wall', 'slate', 'pale', 'wall', 'pale', 'pale', 'pale', 'pale'), D - .15, .15)
    for t in (a, c - .1):
        w.box(t, t + .1, F, 5.6, .3, D, 'wall', 0)
    w.box(a, c, 5.55, 5.65, .3, D, 'dark', 0)
    x, y = DRUM
    # Bearings, the bed, the gear in its yellow case, the motor.
    for z in (-36.25, -31.75):
        k.box((x - .55, F, z - .16), (x + .55, y - .2, z + .16), 'dark', .05)
        k.box((x - .32, y - .3, z - .19), (x + .32, y + .32, z + .19), 'mustard', .08)
    k.box((x - 1.0, F, -36.6), (x + 1.0, F + .22, -31.4), 'dark', .04)
    k.box((x - .8, F, -37.5), (x + .75, y + .75, -36.5), 'mustard', .1)
    k.box((x - .82, y - .1, -37.52), (x + .77, y + .02, -36.48), 'dark', .02)
    k.tube((x - 1.0, 1.0, -38.0), (x + .7, 1.0, -38.0), .3, 'teal', n=18)
    k.tube((x, y, -31.6), (x, y, -30.9), .42, 'teal', n=24)
    k.tube((x, y, -30.92), (x, y, -30.6), .3, 'dark', n=20)
    for i in range(5):
        k.tube((x, y, -31.5 + i * .13), (x, y, -31.45 + i * .13), .46, 'dark', n=24)
    # A board with lamps on the back wall, ducts, two line lamps.
    for i in range(4):
        t = -36.6 + i * 1.55
        w.box(t, t + 1.2, F + .3, 2.5, D - .5, D - .1, 'dark', .03)
        for j in range(5):
            w.box(t + .15 + j * .2, t + .22 + j * .2, 2.2, 2.27, D - .52, D - .49, ('amber', 'cyan', 'red', 'cyan', 'amber')[(i + j) % 5], 0)
        w.box(t + .12, t + 1.08, 1.3, 2.0, D - .515, D - .49, 'slate', .01)
    w.tube((a, 4.7, D - .5), (c, 4.7, D - .5), .28, 'rust', n=18, caps=False)
    w.tube((a, 4.15, D - .4), (c, 4.15, D - .4), .12, 'steel', n=12, caps=False)
    for t in (-36.6, -32.6):
        w.box(t - .7, t + .7, 5.38, 5.44, 1.9, 2.1, 'warm', 0)
        w.box(t - .75, t + .75, 5.44, 5.52, 1.86, 2.14, 'dark', .02)
    f = w.inward()
    k.area(w.p(-34, 5.34, 2.0), (.35, -1, 0), 6.4, .3, AMBER, 62)
    k.area(w.p(-34, 3.4, .45), (1, -.25, 0), 6.8, 2.4, 0xffa050, 16)
    k.jet(w.p(-37.0, 1.1, 1.0), (.5, 2.4, .5), .12, .6, (.42, .24, .10), 1.0, speed=1.0)
    return f


def rope_line():
    """The upper common tangent of the drum and the wheels: (start on the drum, end on the wheel), as (x, y)."""
    d, s = np.array(DRUM), np.array(SHEAVE)
    u = (s - d) / np.linalg.norm(s - d)
    n = np.array((-u[1], u[0]))
    return d + n * R_DRUM, s + n * R_WHEEL


def south(k, b):
    """Two freight gates: one is shut, in the other «Калибр» trades (stores.py). Over them the level's name on tall fields."""
    w = k.side(b, '+z')
    A, B = PLAN['gates']
    for a, c, lo, hi in ((X0 - .3, B[0] - .1, -.1, H + .1), (B[0] - .1, B[1] + .1, 3.9, H + .1), (B[1] + .1, X1 + .3, -.1, H + .1)):
        w.box(a, c, lo, hi, .38, .46, 'dark', 0)
    for a, c in (A, B):
        k.gate(w, a, c, 3.8, corner=.75, jamb=.5, d0=-.34, d1=.3, lit='warm')
    k.board(w, sum(A) / 2, 4.74, 3.0, .56, 'СКЛАД 4', 'c-name', d=-.26, spill=(0xffb43c, 5))
    k.board(w, sum(B) / 2, 4.74, 3.9, .70, 'КАЛИБР', 'c-shop', sub='ОРУЖИЕ · БАТАРЕИ · ЧЕХЛЫ', d=-.26, tag='red|sight', spill=(0xffb48a, 9))
    k.shutter(w, *A, 0, 3.8, 'rust', .12)
    k.word(w, sum(A) / 2, 1.35, 1.25, '4', 'ink', .114, dens=30)
    k.shutter(w, *B, 2.95, 3.8, 'rust', .12)
    # Two square signs of the shop, for who comes along the shaft from either side.
    for x in (B[0] - .72, B[1] + .62):
        k.box((x - .08, 2.72, Z1 - 1.30), (x + .08, 3.68, Z1 - .34), 'dark', .035)
        for y in (2.725, 3.675):
            k.box((x - .1, y - .02, Z1 - 1.32), (x + .1, y + .02, Z1 - .32), 'mustard', .01)
        k.box((x - .03, 3.16, Z1 - .4), (x + .03, 3.24, Z1 + .1), 'dark', .01)
        for f in (1, -1):
            k.signs.append({'pos': [round(x + f * .086, 3), 3.2, Z1 - .82], 'facing': [f, 0, 0], 'w': .82, 'h': .82, 'text': '', 'style': 'c-shop', 'tag': 'red|sight'})
            k.area((x + f * .14, 3.2, Z1 - .82), (f, -.5, -.25), .8, .8, 0xffa884, 2.4)
    # Between and beside them.
    w.box(.9, 1.9, 0, .45, -.05, .44, 'dark', .04)
    k.cladding(w, .85, 1.95, .5, 5.0, 1, [2.4, 1], ('slate', 'wall'), .06, .4, cut=.04)
    w.box(1.1, 1.7, 1.0, 2.1, -.1, .1, 'dark', .03)
    w.box(1.18, 1.62, 1.55, 2.0, -.115, -.08, 'slate', .02)
    w.box(1.5, 1.58, 1.3, 1.38, -.115, -.08, 'amber', 0)
    for i, (r, m) in enumerate(((.15, 'rust'), (.09, 'steel'), (.15, 'slate'))):
        t = 7.3 + i * .34
        w.tube((t, 0, .05), (t, 5.1, .05), r, m, n=16, caps=False)
        for y in (.8, 2.6, 4.4):
            w.tube((t, y - .05, .05), (t, y + .05, .05), r * 1.18, 'dark', n=16)
    k.cladding(w, 13.5, X1, .5, 5.0, 1, [2.6, 1], ('wall', 'slate'), .06, .4, cut=.04)
    w.box(13.5, X1, 0, .45, -.05, .44, 'dark', .04)
    k.louvre(w, 13.8, 15.7, 3.9, 4.8, -.02, .1, rim='dark')
    k.word(w, 14.75, 1.5, .34, 'ГАЛЕРЕЯ', 'ink', .054, dens=46)
    k.chevron(w, 14.75, 2.35, .4, 'ink', d=.054)
    # The beam over the gates; the level's name on the middle field, in two floods.
    w.box(X0, X1, 5.12, 5.62, -.3, .5, 'dark', .05)
    w.box(X0, X1, 5.54, 5.66, -.36, -.26, 'mustard', .015)
    k.hatch(w, 1.0, 5.2, 5.2, 5.46, 'ink', .42, -.304)
    k.lampline(w, 6.4, 14.6, 5.33, 'signal', -.32, .045, box=False, parts=2, gap=2.0)
    k.cladding(w, X0, X1, 5.72, 10.36, [4.4, 7.0, 4.4], 1, ('slate', 'wall', 'slate'), .02, .45, cut=.05)
    k.word(w, 8.0, 7.2, 1.45, 'ЯРУС 0', 'ink', .012, wide=1.05, dens=24)
    k.word(w, 8.0, 6.45, .32, 'КОСМОПОРТ КАСКАД', 'ink', .012, wide=1.0, dens=40)
    for x in (5.6, 10.4):
        k.flood((x, 5.95, Z1 - 1.0), (x + (8 - x) * .4, 8.4, Z1), .34, 'cold', stem=(x, 5.6, Z1 - .15))
        k.spot((x, 6.0, Z1 - 1.0), (x + (8 - x) * .5, 8.2, Z1), 0xdcecff, 17, angle=100, soft=.9, air=0, radius=.15)
    k.louvre(w, 1.0, 3.6, 8.2, 10.0, -.06, .1, rim='dark')
    w.box(13.72, 13.92, 6.2, 9.8, -.05, .3, 'dark', .03)
    w.box(13.79, 13.85, 6.5, 9.5, -.07, .0, 'signal', 0)
    return w


def east(k, b):
    """The mouth of the lane; three tanks in a niche under the gallery; the stair along the wall."""
    w = k.side(b, '+x')
    T0, T1 = PLAN['tanks']
    for a, c, lo, hi in ((Z0 - .3, -44.6, -.1, H + .1), (-44.6, -38.4, 4.42, H + .1), (-38.4, T0, -.1, H + .1), (T0, T1, 4.55, H + .1), (T1, Z1 + .3, -.1, H + .1)):
        w.box(a, c, lo, hi, .52, .62, 'dark', 0)
    k.gate(w, -44.1, -38.9, 4.0, corner=1.1, jamb=.6, d0=-.75, d1=.12, lit='amber')
    k.cladding(w, Z0, -44.85, .5, 4.7, 1, 1, 'slate', .06, .4)
    k.cladding(w, -38.15, T0 - .02, .5, 4.7, 1, 1, 'slate', .06, .4)
    # The niche.
    w.box(T0, T1, -.02, .22, .0, 1.95, 'dark', .02)
    w.box(T0 - .1, T1 + .1, 4.5, 4.62, .1, 1.95, 'dark', 0)
    w.box(T0 - .1, T1 + .1, 0, 4.6, 1.85, 1.95, 'slate', 0)
    for t in (T0 - .1, T1):
        w.box(t, t + .1, 0, 4.6, .3, 1.95, 'dark', 0)
    for i in range(3):
        x, _, z = w.p(T0 + (T1 - T0) * (i + .5) / 3, 0, .92)
        k.tank(x, z, .22, 3.5, .70, 'teal', 4)
        k.tube((x, 3.4, z), (x, 4.6, z), .15, 'steel', n=14, caps=False)
        k.wheel((x - .62, 3.86, z), 'x', .17, .05, 'red', 4, 14)
        k.tube((x - .6, 3.86, z), (x, 3.86, z), .035, 'steel', n=8)
        k.word(w, z, 1.55, .5, str(i + 1), 'ink', .205, dens=50)
    w.box(T0 + .3, T1 - .3, 4.36, 4.42, .35, .47, 'amber', 0)
    k.area(w.p((T0 + T1) / 2, 4.3, .4), (.35, -1, 0), 4.2, .15, AMBER, 26)
    w.box(T0, T1, .22, .3, -.02, .05, 'hazard', 0)
    # The wall that rises with the stair, a hand rail with a warm line under it.
    f = PLAN['flights'][0]
    x0, y0, z0, x1, y1, z1 = f['box']
    k.cladding(w, T1 + .02, Z1, .5, 5.2, [2.6, 2.6, 2.6, 2.6], 1, ('slate', 'wall', 'slate', 'wall'), .08, .4, cut=.04)
    k.flight([x0 + .1, y0, z0, x1 - .02, y1, z1], '-z', f['n'])
    A, B = (x0 + .03, y0 - .12, z1 + .05), (x0 + .03, y1 - .12, z0 - .02)
    k.bar(A, B, .1, .42, 'dark', cut=.02)
    k.bar(np.add(A, (-.06, .2, 0)), np.add(B, (-.06, .2, 0)), .03, .07, 'mustard', cut=.01)
    k.bar(np.add(A, (-.055, -.08, 0)), np.add(B, (-.055, -.08, 0)), .02, .035, 'signal', cut=0)
    s = k.side([0, 0, z0, x0 + .1, 1, z1], '+x')
    for i in range(5):
        a, c = z0 + (z1 - z0) * i / 5, z0 + (z1 - z0) * (i + 1) / 5
        top = y1 - (y1 - y0) * (i + 1) / 5 - .45
        if top > .5:
            s.box(a + .02, c - .02, .3, top, .02, .3, ('wall', 'slate')[i % 2], .03)
    s.box(z0, z1 - .9, 0, .3, -.03, .3, 'dark', .03)
    k.louvre(s, z0 + .3, z0 + 1.45, 1.2, 2.6, -.1, .1, rim='dark')
    P, Q = np.array((X1 - .02, y0 + 1.02, z1 - .1)), np.array((X1 - .02, y1 + 1.02, z0 + .1))
    k.bar(P + (-.10, .06, 0), Q + (-.10, .06, 0), .07, .05, 'mustard', cut=.012)
    k.bar(P + (-.03, -.02, 0), Q + (-.03, -.02, 0), .1, .1, 'dark', cut=.015)
    k.bar(P + (-.085, -.045, 0), Q + (-.085, -.045, 0), .02, .03, 'warm', cut=0)
    for i in range(3):
        k.area(P + (Q - P) * (i + .5) / 3 + (-.16, -.06, 0), (-.75, -.66, 0), .12, 2.6, WARM, 8, spread=160)
    # Over the gallery: blank fields, a door of the works, a line lamp.
    k.cladding(w, Z0, T1 + 2.6, 5.12, 10.36, [3.3, 3.3, 3.3, 1.8, 4.2], 1, ('wall', 'slate', 'wall', None, 'slate'), .1, .35, cut=.05)
    w.box(-36.1, -34.3, UP, 10.36, .3, .5, 'slate', .03)
    k.door(w, -35.9, -34.6, UP, d=.16)
    k.cladding(w, T1 + 2.65, Z1, 5.26, 10.36, [2.6, 2.6, 2.6], 1, ('wall', 'slate', 'wall'), .1, .35, cut=.05)
    k.lampline(w, -44.6, -37.2, 7.62, 'signal', .06, .05, parts=2, gap=1.6)
    k.louvre(w, -27.6, -25.6, 7.2, 9.4, .04, .1, rim='dark')
    return w


def north(k, b):
    """Under the gallery: mains, a louvre, the pump room's door. Over it tall fields with a wash of light."""
    w = k.side(b, '-z')
    w.box(X0 - .3, X1 + .3, -.1, H + .1, .52, .62, 'dark', 0)
    w.box(X0, 9.7, 0, .5, -.05, .5, 'dark', .04)
    k.louvre(w, .3, 2.5, .8, 2.5, .0, .3)
    k.cladding(w, 2.7, 9.7, .56, 2.55, [1.5, 2.2, 2.2, 1.1], 1, ('slate', 'wall', 'slate', 'dark'), .08, .4, cut=.04)
    k.mains(w, X0, 9.7, 2.76, [(.17, 'rust'), (.08, 'steel'), (.08, 'steel'), (.22, 'teal'), (.1, 'steel')], d=.05, step=2.1)
    k.wheel(w.p(6.2, 3.95, -.34), 'z', .2, .05, 'red', 4, 14)
    w.tube((6.2, 3.95, -.32), (6.2, 3.95, .0), .04, 'steel', n=8)
    w.box(9.75, 12.3, 0, 4.75, .2, .5, 'slate', .02)
    k.door(w, 10.0, 11.3, 0, 2.15, 'teal', 'warm', .1)
    k.board(w, 10.65, 2.78, 1.9, .34, 'НАСОСНАЯ 4', 'c-name', d=.0)
    w.box(9.75, 12.3, 3.3, 4.7, .02, .3, 'wall', .04)
    k.cladding(w, 12.35, X1, .5, 4.7, [1.6, 2.0], 1, ('slate', 'wall'), .06, .4, cut=.04)
    k.cladding(w, X0, X1, 5.12, 10.36, [3.3, 4.7, 4.7, 3.3], 1, ('slate', 'wall', 'wall', 'slate'), .1, .35, cut=.05)
    for x in (3.3, 8.0, 12.7):
        w.box(x - .14, x + .14, UP, 10.4, -.12, .4, 'mustard', .03)
        w.box(x - .05, x + .05, 5.4, 10.2, -.16, -.1, 'sand', .01)
        w.box(x - .24, x + .24, 7.4, 7.9, -.16, .3, 'dark', .03)
    k.lampline(w, .7, 2.7, 6.6, 'cold', .06, .05)
    k.lampline(w, 13.3, 15.4, 6.6, 'cold', .06, .05)
    k.number(w, 5.65, 7.0, 2.2, '0', 'ink', .096, dens=30)
    k.word(w, 10.35, 7.65, .5, 'ОПАСНО · ЛИФТ', 'ink', .096, wide=.9, dens=36)
    k.hatch(w, 8.5, 12.2, 7.1, 7.4, 'ink', .42, .096)
    for x in (5.65, 10.35):
        k.area((x, 6.0, Z0 + 1.2), (0, .55, -1), 3.0, .3, DAY, 9, spread=150)
    return w


def gallery(k):
    """Grate decks on brackets, their lip with the names of the ways, rails; the lookout over the drop."""
    for x0, y0, z0, x1, y1, z1 in PLAN['decks']:
        alongx = x1 - x0 > z1 - z0
        k.box((x0, y1 - .03, z0), (x1, y1, z1), 'grate', 0)
        L = x1 - x0 if alongx else z1 - z0
        n = max(1, round(L / 1.9))
        for i in range(n + 1):
            u = (x0 if alongx else z0) + .05 + (L - .1) * i / n
            if alongx:
                k.box((u - .05, y0, z0), (u + .05, y1 - .03, z1), 'dark', .01)
            else:
                k.box((x0, y0, u - .05), (x1, y1 - .03, u + .05), 'dark', .01)
    x, z = 14.4, -44.4
    k.box((X0, UP - .42, z - .1), (x + .1, UP + .02, z + .02), 'dark', .03)
    k.box((x - .02, UP - .42, z), (x + .1, UP + .02, -32.3), 'dark', .03)
    k.box((X0, UP - .04, z + .0), (x, UP + .03, z + .035), 'sand', .004)
    k.box((x - .035, UP - .04, z), (x, UP + .03, -32.3), 'sand', .004)
    s = k.side([0, 0, z + .02, 0, 1, 0], '-z')
    k.hatch(s, 1.2, 4.6, UP - .32, UP - .1, 'ink', .4)
    k.board(s, 9.4, UP - .17, 4.0, .5, 'ДЕРЖИСЬ ЗА ПОРУЧЕНЬ', 'c-name', d=-.05)
    e = k.side([0, 0, 0, x - .02, 1, 0], '+x')
    k.board(e, -41.5, UP - .16, 4.4, .52, 'ДВОР 7 · ЖИЛОЙ БЛОК', 'c-name', d=-.05, arrow='^')
    k.hatch(e, -38.6, -33.0, UP - .32, UP - .1, 'ink', .4)
    for p, q in PLAN['rails']:
        k.rail(p, q, 'bars' if p[1] >= UP or q[1] > 1 else 'panel')
    for xx in (2.0, 5.4, 8.8, 12.2):
        k.bar((xx, UP - 1.3, Z0 - .1), (xx, UP - .3, z - .04), .12, .16, 'mustard', cut=.02)
    for zz in (-37.65, -32.65):
        k.bar((X1 + .1, UP - 1.3, zz), (x + .1, UP - .3, zz), .12, .16, 'mustard', cut=.02)
    for zz in (-36.2, -31.8):
        k.bar((HX0 - .1, -1.7, zz), (6.5, -.22, zz), .14, .2, 'mustard', cut=.02)
    # A cold line under the gallery's edge.
    for a, c in ((1.0, 5.0), (12.6, 14.0)):
        k.box((a, UP - .47, z - .08), (c, UP - .43, z - .02), 'cold', 0)


def headframe(k):
    """Two yellow A-frames, long girders on them, the bearings of the two wheels."""
    top = 9.2
    legs = ((4.75, 6.6), (12.3, 9.9))
    for z, s in ((-40.6, -1), (-27.4, 1)):
        for foot, head in legs:
            at = lambda y: foot + (head - foot) * (y + .1) / (top + .1)  # noqa: E731
            k.bar((foot, -.1, z), (head, top, z), .44, .46, 'mustard', up=(0, 0, 1), cut=.045)
            k.bar((at(0), 0, z), (at(1.15), 1.15, z), .5, .52, 'hazard', up=(0, 0, 1), cut=.03)
            k.box((foot - .5, -.02, z - .38), (foot + .55, .2, z + .3), 'dark', .04)
            # Plates where the braces meet, bolts are the shader's; a cable tray up one leg.
            for y in (5.4, 8.0):
                k.bar((at(y - .45), y - .45, z), (at(y + .45), y + .45, z), .56, .58, 'dark', up=(0, 0, 1), cut=.03)
            o = -.26 if foot < 8 else .26
            k.bar((foot + o, .6, z), (head + o, top, z), .05, .16, 'dark', up=(0, 0, 1), cut=.01)
        L = lambda y: legs[0][0] + (legs[0][1] - legs[0][0]) * (y + .1) / (top + .1)  # noqa: E731
        Q = lambda y: legs[1][0] + (legs[1][1] - legs[1][0]) * (y + .1) / (top + .1)  # noqa: E731
        k.ibeam((L(5.4), 5.4, z), (Q(5.4), 5.4, z), .34, .5, 'mustard', edge='sand')
        k.bar((L(5.6), 5.6, z), (Q(8.0), 8.0, z), .14, .18, 'dark', cut=.02)
        k.bar((Q(5.6), 5.6, z), (L(8.0), 8.0, z), .14, .18, 'dark', cut=.02)
        k.bar((L(8.0), 8.0, z), (Q(8.0), 8.0, z), .22, .26, 'mustard', cut=.03)
        k.lampline(k.side([0, 0, z - s * .2, 0, 1, z - s * .2], '+z' if s > 0 else '-z'), 7.3, 9.6, 5.40, 'signal', -.0, .018, box=False, parts=1)
        v = k.side([0, 0, z + s * .2, 0, 1, z + s * .2], '+z' if s < 0 else '-z')
        k.board(v, 8.45, 5.4, 2.9, .5, 'ШАХТА 2', 'c-name', d=-.06, tag='2')
    for x in (6.6, 9.9):
        k.ibeam((x, 9.5, -41.3), (x, 9.5, -26.7), .34, .62, 'mustard', edge='sand')
    for z in np.arange(-40.6, -27, 2.2):
        if min(abs(z - q) for q in ROPES) > .7:
            k.bar((6.6, 9.5, z), (9.9, 9.5, z), .16, .22, 'dark', cut=.02)
    sx, sy = SHEAVE
    for q in ROPES:
        for o in (-.42, .42):
            k.bar((6.6, sy - .26, q + o), (9.9, sy - .26, q + o), .2, .24, 'dark', cut=.02)
            k.box((sx - .3, sy - .16, q + o - .12), (sx + .3, sy + .28, q + o + .12), 'mustard', .05)
    # Ropes: from the drum to the wheel, from the wheel down the shaft.
    a, c = rope_line()
    for q in ROPES:
        k.tube((a[0], a[1], q), (c[0], c[1], q), .035, 'steel', n=8, caps=False)
        k.tube((sx + R_WHEEL, sy, q), (sx + R_WHEEL, BOT + 1, q), .035, 'steel', n=8, caps=False, dens=4)
    # Two floods look down the shaft.
    for z in (-38.6, -29.4):
        k.flood((8.4, 8.9, z), (9.2, -20, z), .42, 'cold', stem=(8.4, 9.4, z))
        k.spot((8.4, 8.75, z), (9.0, -30, z + (1.2 if z < -34 else -1.2)), 0xdceeff, 2100, angle=44, soft=.5, reach=46, air=.08, radius=.3)


def shaft(k):
    """The drop: four storeys, each with a freight gate that glows, its number, a ledge with a line of light."""
    k.room('well_shaft', 8, eyes=[p for p in ring() if HX0 - 2.2 < p[0] < HX1 + 2.2 and HZ0 - 2.4 < p[2] < HZ1 + 2.4] + [p for p in high() if p[1] > 5] + [(6.2, 1.5, z) for z in (-36, -35, -34, -33, -32)])
    b = [HX0, BOT, HZ0, HX1, -.9, HZ1]
    marks = [-.9, *PLAN['levels'], BOT]
    paint = {-9: 'cold', -18: 'amber', -27: 'amber', -36: 'red'}
    for s in ('-x', '+x', '-z', '+z'):
        w = k.side(b, s)
        a, c = w.t0, w.t1
        w.box(a - .7, c + .7, BOT, -.9, .62, .72, 'soot', 0, dens=3)
        long = c - a > 8
        for i, (hi, lo) in enumerate(zip(marks, marks[1:])):
            # Fields of the storey: two rows, one of them taller.
            n = 4 if long else 3
            mats = ('wall', 'slate', 'dark', 'slate', 'wall', 'slate', 'wall') if (i + long) % 2 else ('slate', 'wall', 'slate', 'dark', 'slate', 'wall', 'slate')
            gate = lo > BOT and s in ('+z', '-z')
            if gate:
                m = (a + c) / 2
                for u, v in ((a, m - 1.9), (m + 1.9, c)):
                    k.cladding(w, u, v, lo + .35, hi - .75, 1, [1.4, 1], mats[i % 3:], .22, .3, gap=.08, cut=.05)
                k.cladding(w, m - 1.9, m + 1.9, lo + 4.4, hi - .75, 2, 1, mats[1:], .22, .3, gap=.08, cut=.05)
                k.gate(w, m - 1.45, m + 1.45, lo + 3.7, corner=.6, jamb=.36, d0=-.05, d1=.5, lip='mustard', lit=None, y0=lo + .3, hatch=False)
                w.box(m - 1.5, m + 1.5, lo + .3, lo + 3.8, .56, .6, 'amber' if s == '+z' else 'window', 0)
                for t in (m - .75, m, m + .75):
                    w.box(t - .04, t + .04, lo + .3, lo + 3.7, .46, .56, 'dark', 0)
                k.word(w, m, lo + 5.0, 2.0, f'-{i + 1}', 'ink', .214, dens=12)
            else:
                k.cladding(w, a, c, lo + .35, hi - .75, n, [1.3, 1], mats, .22, .3, gap=.08, cut=.05)
                if long:
                    for j, (r, m) in enumerate(((.2, 'rust'), (.12, 'steel'), (.12, 'steel'))):
                        t = c - 1.7 + j * .44
                        w.tube((t, lo, .12), (t, hi, .12), r, m, n=14, caps=False)
            if lo > BOT:
                # The ledge.
                w.box(a, c, lo - .45, lo + .3, -.02, .6, 'dark', .05)
                w.box(a, c, lo + .2, lo + .32, -.06, .06, 'mustard', .012)
                w.box(a + .5, c - .5, lo - .5, lo - .44, .08, .16, paint[lo], 0)
    # Guide rails for the platform, ladders of light on them.
    for x in (7.7, 10.9):
        for z in (HZ0 + .12, HZ1 - .12):
            k.box((x - .11, BOT, z - .12), (x + .11, -.3, z + .12), 'steel', .02)
    k.box((HX0 - .6, BOT - .2, HZ0 - .6), (HX1 + .6, BOT, HZ1 + .6), 'amber', 0)
    for i in range(6):
        z = HZ0 + .4 + i * 2.0
        k.box((HX0, BOT + .7, z), (HX1, BOT + 1.5, z + 1.1), 'soot', 0)


def lift(k):
    """The platform with its cage and containers. It is lit at -9 m, where the day still reaches it."""
    k.room('well_lift', 10)
    g, at = len(k.rooms) - 1, -9.0
    x0, z0, x1, z1 = 6.9, -39.6, 11.7, -28.4
    k.box((x0, at - .5, z0), (x1, at - .05, z1), 'dark', .06)
    k.plates([x0, 8.5, 10.1, x1], [z0, -36.8, -34, -31.2, z1], at)
    for z, s in ((z0, 1), (z1, -1)):
        k.box((x0, at - .02, z), (x1, at + .02, z + s * .3), 'hazard', 0)
        k.box((x0 + .3, at - .36, z - s * .02), (x1 - .3, at - .28, z + s * .01), 'amber', 0)
    top = at + 3.6
    zs = (z0 + .15, -36.75, -34, -31.25, z1 - .15)
    for x in (x0 + .12, x1 - .12):
        for z in zs:
            k.box((x - .12, at, z - .12), (x + .12, top, z + .12), 'mustard', .03)
        for y in (at + .2, top - .1):
            k.box((x - .1, y - .1, z0), (x + .1, y + .1, z1), 'mustard', .03)
        for a, c in zip(zs, zs[1:]):
            k.bar((x, at + .3, a), (x, top - .2, c), .07, .12, 'mustard', cut=.012)
            k.bar((x, top - .2, a), (x, at + .3, c), .07, .12, 'mustard', cut=.012)
    for z in zs:
        k.box((x0, top - .12, z - .1), (x1, top + .1, z + .1), 'mustard', .03)
    for q in ROPES:
        k.box((9.3 - .35, top - .2, q - .3), (9.3 + .35, top + .5, q + .3), 'dark', .06)
    k.box((9.1, top + .05, ROPES[0] - .6), (9.5, top + .3, ROPES[1] + .6), 'mustard', .03)
    y = at + .02
    k.crate((7.35, y, -39.2), (11.25, y + 2.3, -36.3), 'rust', 'dark', .06)
    k.crate((7.4, y, -34.9), (9.05, y + 1.5, -33.1), 'teal', 'mustard')
    k.crate((9.55, y, -34.8), (11.2, y + 1.1, -33.2), 'wall', 'dark')
    k.crate((7.35, y, -31.7), (11.25, y + 2.5, -28.8), 'slate', 'mustard', .06)
    for x, z in ((x0 - .02, -34), (x1 + .02, -34)):
        k.box((x - .05, at - .6, z - .25), (x + .05, at - .2, z + .25), 'steel', .02)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'lift', 'move': [0, 9, 0], 'back': [0, -18, 0], 'speed': 2.2, 'wait': 9})
    return len(k.moving) - 1


def turning(k, of):
    """The two wheels over the shaft and the drum in the wall: they turn as far as the platform has gone."""
    axis = [0, 0, 1]
    k.room('well_wheels', 14)
    g, (x, y) = len(k.rooms) - 1, SHEAVE
    for q in ROPES:
        k.wheel((x, y, q), 'z', R_WHEEL, .26, 'mustard', 6, 26)
        k.tube((x, y, q - .56), (x, y, q + .56), .1, 'steel', n=14)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'wheel', 'at': [x, y, -34.0], 'axis': axis, 'of': of, 'r': R_WHEEL})
    k.room('well_drum', 16)
    g, (x, y) = len(k.rooms) - 1, DRUM
    k.tube((x, y, -35.95), (x, y, -32.05), 1.08, 'dark', n=36)
    for z in (-36.0, -34.0, -32.0):
        k.tube((x, y, z - .06), (x, y, z + .06), 1.42, 'mustard', n=36)
        for i in range(6):
            t = math.tau * i / 6
            k.tube((x + math.cos(t) * .9, y + math.sin(t) * .9, z - .075), (x + math.cos(t) * .9, y + math.sin(t) * .9, z + .075), .17, 'soot', n=14)
    for q in ROPES:
        for i in range(-5, 6):
            k.tube((x, y, q + i * .085 - .04), (x, y, q + i * .085 + .04), R_DRUM, 'steel', n=32)
    k.tube((x, y, -36.45), (x, y, -31.55), .2, 'steel', n=18)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'wheel', 'at': [x, y, -34.0], 'axis': axis, 'of': of, 'r': R_DRUM})


def roof(k):
    """The ceiling with the hatch in it, seen from below; over the roof its collar and two raised leaves."""
    lo = H
    for a, c, e, d in ((X0 - .3, Z0 - .3, X1 + .3, GZ0), (X0 - .3, GZ1, X1 + .3, Z1 + .3), (X0 - .3, GZ0, GX0, GZ1), (GX1, GZ0, X1 + .3, GZ1)):
        k.box((a, lo, c), (e, lo + .2, d), 'dark', 0)
    for x in (2.6, 14.6):
        k.ibeam((x, lo - .3, Z0 - .2), (x, lo - .3, Z1 + .2), .4, .56, 'dark')
    for z in (-42.8, -25.6):
        k.ibeam((X0 - .2, lo - .3, z), (X1 + .2, lo - .3, z), .4, .56, 'dark')
        for x in (4.2, 7.0, 11.0):
            k.box((x - .7, lo - .66, z - .13), (x + .7, lo - .58, z + .13), 'cold', 0)
    # The throat of the hatch: a thick frame from the ceiling to the roof, a yellow lip.
    for a, c, e, d in ((GX0 - .5, GZ0 - .5, GX1 + .5, GZ0), (GX0 - .5, GZ1, GX1 + .5, GZ1 + .5), (GX0 - .5, GZ0, GX0, GZ1), (GX1, GZ0, GX1 + .5, GZ1)):
        k.box((a, lo - .5, c), (e, ROOF + .1, d), 'slate', .05)
    for a, c, e, d in ((GX0 - .06, GZ0 - .06, GX1 + .06, GZ0 + .05), (GX0 - .06, GZ1 - .05, GX1 + .06, GZ1 + .06), (GX0 - .06, GZ0, GX0 + .05, GZ1), (GX1 - .05, GZ0, GX1 + .06, GZ1)):
        k.box((a, lo - .52, c), (e, lo - .34, d), 'mustard', .015)
    k.room('well_roof', 8, sun=1, eyes=ring()[::3] + AIR, seen=1600)
    for a, c, e, d in ((GX0 - .7, GZ0 - .7, GX1 + .7, GZ0), (GX0 - .7, GZ1, GX1 + .7, GZ1 + .7), (GX0 - .7, GZ0, GX0, GZ1), (GX1, GZ0, GX1 + .7, GZ1)):
        k.box((a, ROOF - .1, c), (e, ROOF + .55, d), 'dark', .05)
        k.box((a, ROOF + .5, c), (e, ROOF + .62, d), 'mustard', .02)
    for z, s in ((GZ0, -1), (GZ1, 1)):
        # A leaf stands open: a plate with ribs, hatching on its edge, two struts.
        n = math.dist((0, 0), (4.4, 1.5))
        w = Plane(k, (0, ROOF + .5, z + s * .25), (1, 0, 0), (0, 4.4, s * 1.5), (0, -1.5, s * 4.4))
        w.box(GX0, GX1, 0, n, -.0, .22, 'slate', .04)
        for i in range(5):
            t = GX0 + .3 + (GX1 - GX0 - .6) * i / 4
            w.box(t - .12, t + .12, .1, n - .1, -.22, .0, 'dark', .03)
        for y in (.0, n - .3):
            w.box(GX0, GX1, y, y + .3, -.1, .3, 'mustard' if y else 'dark', .03)
        k.lampline(w, GX0 + 1.2, GX1 - 1.2, n - .7, 'cold', -.24, .06, box=True)
        for t in (GX0 + .5, GX1 - .5):
            k.tube((t, ROOF + .5, z - s * .3), w.p(t, n * .62, -.1), .09, 'steel', n=12)
            k.tube((t, ROOF + .5, z - s * .3), tuple((np.array((t, ROOF + .5, z - s * .3)) + np.array(w.p(t, n * .62, -.1))) / 2), .14, 'mustard', n=14)
    k.rail((GX0 - 1.5, ROOF, GZ0 + .3), (GX0 - 1.5, ROOF, GZ1 - .3), 'bars', step=2.0)
    k.rail((GX1 + 1.5, ROOF, GZ0 + .3), (GX1 + 1.5, ROOF, GZ1 - .3), 'bars', step=2.0)


def lamps(k):
    """The light: the day through the hatch, the works' glow from below, small warm pools where one walks."""
    d = math.dist(LAMP, PATCH)
    k.spot(tuple(p + (q - p) * .4 / d for p, q in zip(LAMP, PATCH)), PATCH, DAY, 1.7 * math.pi * d * d, angle=17.5, soft=.3, air=0, radius=.35)
    dy = LAMP[1] - PATCH[1]
    sx, sz = (PATCH[0] - LAMP[0]) / dy, (PATCH[2] - LAMP[2]) / dy
    T = 14.0  # the shaft's plan is taken at its top
    k.beam([PATCH[0] - 2.8 - sx * T, 0, PATCH[2] - 4.6 - sz * T, PATCH[0] + 2.1 - sx * T, T, PATCH[2] + 4.6 - sz * T], DAY, .036, slant=(sx, sz), soft=.30, foot=.12)
    k.area((9, 13.5, -34), (0, -1, 0), 6.6, 9.6, DAY, 160, spread=150)
    # The works.
    k.area((8.5, BOT + 1.6, -34), (0, 1, 0), 6, 11, WORKS, 2300)
    k.beam([5.1, BOT, -39.9, 11.9, -.4, -28.1], 0xff8a2c, .007, soft=.12, foot=3.0)
    for q in PLAN['levels'][:3]:
        k.area((8.5, q + 2.0, HZ1 - .3), (0, -.1, -1), 2.6, 2.8, 0xff9a40, 60)
    # Under the gallery, over the gates, at the foot of the stair.
    for p, c, br, a in (((4.6, 4.45, -45.1), AMBER, 1.25, 92), ((10.7, 4.45, -45.0), WARM, 1.0, 88), ((13.6, 4.4, -36.3), AMBER, .9, 88)):
        k.downlight(p, 0, c, br, angle=a)
    for x, br in ((4.6, 1.15), (10.7, 1.15)):
        k.bar((x, 5.0, Z1 + .1), (x, 5.0, Z1 - 1.5), .08, .1, 'dark')
        k.downlight((x, 4.85, Z1 - 1.5), 0, AMBER, br, angle=92, size=.3, stem=.16)
    k.bar((14.9, 5.0, Z1 + .1), (14.9, 5.0, Z1 - 1.1), .08, .1, 'dark')
    k.downlight((14.9, 4.85, Z1 - 1.1), 0, COLD, .9, angle=88, stem=.16)
    # Over the landing of the stair, on the wall.
    k.bar((X1, 7.3, -33.6), (X1 - .62, 7.36, -33.6), .06, .06, 'dark')
    k.downlight((X1 - .62, 7.24, -33.6), UP, WARM, .9, angle=112, size=.2, stem=.1, air=.1)
    x, y, z = PLAN['posts'][0]
    k.lamppost(x, z, y, 3.6, (-.62, .78), AMBER, 1.15, lens='warm')
    # The lane's sodium light and the shops' light stand in the two mouths.
    k.area((16.5, 2.1, -41.5), (-1, -.1, 0), 4.8, 3.4, 0xff9a48, 16)
    k.area((-.6, 2.2, -25), (1, -.1, 0), 4.6, 3.6, 0xffa464, 15)
    # Steam climbs out of the drop, a joint hisses at the tanks.
    for x, z, h in ((6.6, -38.6, 15), (11.2, -30.2, 17), (6.4, -29.4, 13)):
        k.jet((x, -13, z), (.5, h, .6), .7, 2.3, (.42, .25, .15), .34, (.30, .12, .03), speed=1.5)
    k.jet((15.7, .1, -38.1), (-.5, 2.4, .5), .14, .55, (.40, .26, .14), 1.1, speed=1.0)
    k.jet((.5, 3.0, -45.4), (1.5, .5, .9), .05, .42, (.34, .33, .30), 1.6, speed=2.0)


def furniture(k):
    for t in HUB['things']:
        b = t['box']
        if not (X0 <= (b[0] + b[3]) / 2 <= X1 and Z0 <= (b[2] + b[5]) / 2 <= Z1):
            continue
        if t['type'] == 'crates':
            x0, y0, z0, x1, y1, z1 = b
            k.crate((x0, 0, z0 + .05), (x0 + 1.15, y1, z1), 'slate')
            k.crate((x0 + 1.25, 0, z0 + .1), (x1, .85, z1 - .05), 'rust', 'dark')
        else:
            k.thing(t)
    for x, y, z in PLAN['bollards']:
        k.bollard(x, z, y)


def main():
    k = City('well', 23, HUB['rooms'], glow={'signal': 9})
    k.room('well', DENS, eyes=ring() + high() + mouths() + AIR[:2], seen=500)
    b = [X0, 0, Z0, X1, H, Z1]
    floor(k)
    west(k, b)
    south(k, b)
    east(k, b)
    north(k, b)
    gallery(k)
    headframe(k)
    furniture(k)
    kalibr(k, [(x, 1.65, z) for x in (6, 8, 9.5, 11, 12.5, 14) for z in (-23, -25, -27.2)] + [(2.5, 1.65, z) for z in (-27, -32, -38)] + [(9, 1.65, -41.5), (13.4, 1.65, -36), (15.2, UP + 1.65, -38)], DENS)
    k.group, k.dens = 0, DENS
    lamps(k)
    stuff = [t['box'] for t in HUB['things']] + PLAN['solid']
    for x, y, z in grid([X0, 0, Z0, X1, 0, Z1], 2.0, (1.15,), .5):
        if not (HX0 - .1 < x < HX1 + .1 and HZ0 - .1 < z < HZ1 + .1) and not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[1] < 1 < t[4] for t in stuff) and not (x > 14.3 and -32.4 < z < -24.1):
            k.probe((x, y, z))
    for p in [(6.1, 1.15, -35.4), (6.1, 1.15, -33.8), (6.1, 1.15, -32.2)] + [(x, UP + 1.15, -45.2) for x in range(1, 15, 2)] + [(15.2, UP + 1.15, z) for z in range(-43, -32, 2)]:
        k.probe(p)
    roof(k)
    shaft(k)
    turning(k, lift(k))
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (2048, 1024), 'nocull': (2048, 1024)}.get(MODE, (2048, 2048)))
    # What only shades: the port's masses, the lane, the way to the shops, what is under the floor.
    blocks = [*MASS['strelka'], [10, 12, -96, 66, 156, -48], [X1 + .7, 4.8, Z0 - 2, 40, 12, Z1 + 10], [-30, 4.9, -30, X0 - .7, 12, -18], [-30, ROOF, -60, GX0 - .8, ROOF + .3, 0], [GX1 + .8, ROOF, -48, 38, ROOF + .3, 0]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.30, .33, .33), sun=0)
    k.write(HERE)


main()
