"""«Проход 2» with its stalls and the shop «Снаряжение» (city stage 3, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_market.py -- [grey|draft|final|nocull]

After the shaft the walk becomes a street: lit stalls on one side, each with a
square sign that sticks out over the heads, on the other the wide mouth of a
shop in two levels. A cooling main as thick as a man is tall runs over all of
it on yellow rings and shows the way. Compared with Tammany and Sons and the
Metro Center of Lorville in ПВ-050: goods by the hundred behind calm frames,
one work suit on a lit stand, black chevrons on the yellow props.

The open air is cut in hub.json (pass2, shop, shop_mouth), the levels are in
market.json; both make the colliders too (tools/gen-places.mjs).
Writes market_parts.bin, market_parts.json and market_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import COLD, WARM, City, grid  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'market.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in HUB['rooms']}
_, _, Z0, _, _, Z1 = R['pass2']['box']
X0, X1, TOP = -26.05, 0.0, 6.5   # the passage; its ceiling hangs higher than the body's air
SX0, _, SZ0, SX1, SH, SZ1 = R['shop']['box']
MX0, _, _, MX1, MH, _ = R['shop_mouth']['box']
POSTS = (-.62, -4.62, -8.5, -12.8, -16.9, -21.95, -25.5)
PY, PZ, PR = 4.62, -26.35, 1.2   # the cooling main
UP, DECK = 3.9, PLAN['decks'][0][4]
WHITE, PALE = 0xfff0dc, 0xffe0ba
RACK = PLAN['rack']                # the oxygen along the shop's east wall
DENS = 22


def way():
    return grid([X0 + .4, 0, Z0, X1 - .4, 0, Z1], 1.7, (1.65, .9), .7) + [(x, 1.65, z) for x in (1.5, 4, -28, -30.5) for z in (-26.6, -25, -23.4)]


def shop_eyes():
    out = [p for p in grid([SX0, 0, SZ0, SX1, 0, -16.4], 1.8, (1.65,), .6)] + [(x, 1.65, z) for x in (MX0 + .6, -10, -7, MX1 - .6) for z in (-21.6, -22.6, -24, -26)]
    return out + [(p[0], p[1] + DECK, p[2]) for p in grid([SX0, 0, -16.2, SX1, 0, SZ1], 1.8, (1.65,), .6)]


# ---------------------------------------------------------------- the passage

def floor(k):
    """Plates, the yellow lead, white hatching before the stalls, words for both ways."""
    k.dens = 32
    k.box((X0, -.5, Z0 - .3), (X1, -.07, Z1 + .1), 'soot', 0, dens=2)
    xs = [X0, -24.0, -21.95, -19.4, -16.9, -14.9, -12.8, -10.65, -8.5, -6.55, -4.62, -2.6, X1]
    k.plates(xs, [-27.35, -25.75, -24.35, -23.1])
    k.plates([X0, -21.95, -17.2, -12.75], [-23.1, -22.62])
    k.plates([-4.25, X1], [-23.1, -22.62])
    k.plates([-12.75, -10.6, -8.5, -6.4, -4.25], [-23.1, Z1], mat='concrete')
    for a, b, c, d in ((Z0 + .02, Z0 + .63, X0, X1), (Z1 - .6, Z1 - .04, X0, -12.75), (Z1 - .6, Z1 - .04, -4.25, X1)):
        cut = [x for x in xs if c <= x <= d]
        for p, q in zip(sorted({c, d, *cut}), sorted({c, d, *cut})[1:]):
            k.box((p + .02, -.03, a), (q - .02, -.002, b), 'grate', 0)
        k.box((c, -.32, (a + b) / 2 - .05), (d, -.29, (a + b) / 2 + .05), 'amber', 0)
        k.tube((c, -.17, a + .16), (d, -.17, a + .16), .07, 'rust', n=10, caps=False)
    k.dens = 38
    n, e, w = (k.ground(0, u) for u in ('-z', '+x', '-x'))
    g = .014
    for a, b in zip(xs, xs[1:]):
        k.stripe(n, a + g, b - g, 24.9, 25.14, 'mustard')
    for a, b in ((-.9, -4.2), (-5.0, -8.1), (-13.2, -16.5)):
        k.hatch(n, b, a, 27.0, 27.2, 'ink', .36)
    # Out of the shop's mouth: a pale strip with an arrow into it.
    for t in (-12.5, -4.5):
        k.stripe(n, t - .06, t + .06, 22.1, 23.0, 'mustard')
    k.hatch(n, -12.2, -4.8, 22.16, 22.42, 'mustard', .5)
    k.word(k.ground(0, '+z'), 8.5, -23.62, .42, 'МАГАЗИН', wide=.95, at='middle')
    k.chevron(k.ground(0, '+z'), 8.5, -22.9, .34)
    k.word(w, 26.45, 2.3, .95, 'Т1', wide=.95, at='middle')
    k.chevron(w, 26.45, 3.85, .42)
    k.word(w, 26.45, 18.6, .95, 'Т1', wide=.95, at='middle')
    k.chevron(w, 26.45, 20.1, .42)
    k.word(e, -23.7, -16.6, .5, 'ДВОР 7', wide=.62, at='middle')
    k.chevron(e, -23.7, -15.7, .34)
    k.dens = DENS


def main_pipe(k):
    """The cooling main: it turns out of the north wall and leads the walk to the crossing, on yellow rings from the beams."""
    x0, x1 = X0 - .3, -1.75
    k.tube((x0, PY, PZ), (x1, PY, PZ), PR, 'rust', n=36, caps=False, dens=13)
    k.ball((x1 + .15, PY, PZ), (PR * 1.02,) * 3, 'rust', n=28)
    k.tube((x1 + .15, PY, PZ - .2), (x1 + .15, PY, Z0 - .6), PR, 'rust', n=36, caps=False, dens=13)
    for a, b in (((x1 - .30, PY, PZ), (x1 - .08, PY, PZ)), ((x1 + .15, PY, Z0 + .28), (x1 + .15, PY, Z0 + .06))):
        k.tube(a, b, PR * 1.12, 'dark', n=36)
    for x in (-6.6, -10.7, -19.4, -23.7):
        # Flanges between two lengths, bolts are the shader's.
        k.tube((x - .10, PY, PZ), (x + .10, PY, PZ), PR * 1.075, 'dark', n=36)
        k.tube((x - .02, PY, PZ), (x + .02, PY, PZ), PR * 1.10, 'steel', n=36)
    for x in POSTS[1:-1]:
        k.tube((x - .16, PY, PZ), (x + .16, PY, PZ), PR * 1.05, 'mustard', n=36)
        k.tube((x - .19, PY, PZ), (x - .15, PY, PZ), PR * 1.09, 'dark', n=36)
        k.tube((x + .15, PY, PZ), (x + .19, PY, PZ), PR * 1.09, 'dark', n=36)
        for s in (-1, 1):
            k.bar((x, PY + PR * .42, PZ + s * PR * .96), (x, 6.0, PZ + s * PR * 1.12), .22, .14, 'mustard', up=(0, 0, 1), cut=.02)
            k.box((x - .2, PY - .16, PZ + s * PR * 1.06 - .07), (x + .2, PY + .16, PZ + s * PR * 1.06 + .07), 'dark', .03)
    # What it carries, painted round it: a white band and a teal one.
    for x, m in ((-3.4, 'ink'), (-3.75, 'teal'), (-15.2, 'ink'), (-15.55, 'teal')):
        k.tube((x - .13, PY, PZ), (x + .13, PY, PZ), PR * 1.004, m, n=36, caps=False)


def ceiling(k):
    """Beams across, a lattice with the lamps, trays with cables; dark over all of it."""
    k.box((X0 - .2, TOP, Z0 - .5), (X1 + .1, TOP + .2, Z1 + .5), 'soot', 0, dens=4)
    for x in POSTS[1:-1]:
        k.ibeam((x, 6.18, Z0 - .1), (x, 6.18, Z1 + .2), .30, .46, 'dark')
    z = -24.05
    k.lattice((X0, 5.15, z), (X1, 5.15, z), .78, 'dark', .11, step=.95)
    k.box((X0, 5.05, z - .1), (X1, 5.12, z + .1), 'mustard', .012)
    k.box((X0, 5.62, -23.75), (X1, 5.66, -23.3), 'grate', 0)
    for q in (-23.68, -23.58, -23.46, -23.37):
        k.tube((X0, 5.7, q), (X1, 5.7, q), .04, 'rubber', n=8, caps=False)
    for q, r, m in ((-24.6, .11, 'steel'), (-24.88, .08, 'steel')):
        k.tube((X0, 5.75, q), (X1, 5.75, q), r, m, n=12, caps=False)


def blade(k, x, z, y, tag, s=.78, wall=Z0, glow=(0xffd9a0, 2.2)):
    """A square sign that sticks out into the way, seen from both sides."""
    h = s / 2
    k.box((x - .08, y - h - .07, z - h - .07), (x + .08, y + h + .07, z + h + .07), 'dark', .035)
    for q in (-1, 1):
        k.box((x - .1, y + q * (h + .055) - .02, z - h - .09), (x + .1, y + q * (h + .055) + .02, z + h + .09), 'mustard', .01)
    for e in (y + h * .6, y - h * .6):
        k.box((x - .03, e - .03, min(wall, z)), (x + .03, e + .03, max(wall, z)), 'dark', .01)
    for f in (1, -1):
        k.signs.append({'pos': [round(x + f * .086, 3), y, z], 'facing': [f, 0, 0], 'w': s, 'h': s, 'text': '', 'style': 'c-shop', 'tag': tag})
        k.area((x + f * .14, y, z), (f, -.5, .25), s, s, *glow)


def head(k, w, a, c, name, tag, wide, spill, t=None):
    """The head of a stall: a lintel with its name, a line of light under it."""
    w.box(a, c, 2.52, 3.06, -.09, .4, 'dark', .03)
    w.box(a, c, 3.02, 3.10, -.14, -.05, 'mustard', .012)
    w.box(a + .12, c - .12, 2.50, 2.525, .02, .10, 'warm', 0)
    if name:
        k.board(w, (a + c) / 2 if t is None else t, 2.79, wide, .36, name, 'c-shop', d=-.13, tag=tag, spill=spill)


def room_of(k, w, a, c, deep, mats=('wall', 'slate', 'wall'), top=2.95, floor_=0.0, side='slate'):
    """The box of a stall: a floor, sides, a back in three fields, a dark ceiling."""
    w.box(a, c, floor_ - .1, floor_, .05, deep, 'plate', 0)
    w.box(a, c, top, top + .1, .3, deep, 'dark', 0)
    for t in (a - .06, c):
        w.box(t, t + .06, floor_, top, .1, deep, side, 0)
    k.cladding(w, a, c, floor_, top, len(mats), 1, mats, deep - .04, .2, gap=.02, cut=.01)


def pawn(k, w, a, c):
    """«Ломбард»: a window with bars, behind them everything that was brought and not taken back."""
    deep = 1.9
    room_of(k, w, a, c, deep, ('slate', 'wall', 'slate'))
    w.box(a, c, 0, .92, -.02, .3, 'slate', .03)
    w.box(a, c, .92, 1.0, -.09, .34, 'mustard', .015)
    k.hatch(w, a + .15, c - .15, .60, .78, 'ink', .3, -.024)
    w.box(a + .2, c - .2, .16, .50, -.045, .0, 'dark', .03)
    k.goods(w, a + .05, c - .05, (1.0, 1.42, 1.84, 2.26), deep - .55, deep - .06, wide=(.12, .42), high=(.12, .32), gap=(.02, .10))
    k.goods(w, a + .1, a + 1.5, (1.02,), .42, .72, ('steel', 'mustard', 'teal', 'pale'), (.10, .24), (.08, .22), (.04, .10))
    # Three dials and a wheel out of some old machine stand in the window.
    for t, r, y in ((c - .55, .24, 1.28), (c - 1.12, .16, 1.20), (c - 1.5, .11, 1.14)):
        w.tube((t, y, .62), (t, y, .52), r, 'steel', n=24)
        w.tube((t, y, .53), (t, y, .505), r * .84, 'pale', n=24)
        w.slab((t, y), (t + r * .5, y + r * .4), .02, .49, .505, 'soot', 0)
    n = 22
    for i in range(1, n):
        t = a + (c - a) * i / n
        w.tube((t, 1.0, .08), (t, 2.52, .08), .014, 'steel', n=8, caps=False)
    for y in (1.5, 2.05):
        w.box(a, c, y - .02, y + .02, .06, .10, 'steel', .005)
    w.box(a + .4, c - .4, 2.87, 2.92, .8, .95, 'warm', 0)
    k.area(w.p((a + c) / 2, 2.84, .9), (0, -1, -.25), c - a - .8, .15, 0xffcf96, 30)


def parts_shop(k, w, a, c):
    """«Запчасти»: an open counter, wheels and hoses on a mesh behind it."""
    deep = 2.2
    room_of(k, w, a, c, deep, ('slate', 'dark', 'slate'))
    w.box(a, c, .1, .96, -.03, .5, 'teal', .03)
    w.box(a, c, 0, .12, .04, .5, 'dark', .01)
    w.box(a - .0, c, .96, 1.04, -.11, .58, 'steel', .02)
    for i in range(3):
        t = a + (c - a) * (i + .5) / 3
        w.box(t - .5, t + .5, .28, .80, -.05, .0, 'slate', .03)
    w.box(a + .1, c - .1, .92, .945, -.06, -.03, 'cold', 0)
    # On the counter: small cases, a vice, a coil.
    k.goods(w, a + .15, a + 1.25, (1.05,), .05, .42, ('mustard', 'rust', 'pale'), (.18, .36), (.10, .22), (.05, .12))
    w.box(c - .9, c - .55, 1.04, 1.12, .1, .4, 'dark', .02)
    w.box(c - .82, c - .63, 1.12, 1.34, .14, .36, 'rust', .03)
    w.tube((c - .725, 1.24, -.02), (c - .725, 1.24, .5), .03, 'steel', n=10)
    # The mesh and what hangs on it.
    k.netting(w, a + .1, c - .1, 1.0, 2.75, deep - .22, 3, 'grate', 'dark')
    z = deep - .30
    for t, y, r, m, s in ((a + .5, 2.2, .30, 'steel', 6), (a + 1.12, 2.32, .20, 'mustard', 5), (a + .92, 1.62, .24, 'rust', 6), (c - 1.45, 2.3, .22, 'steel', 5), (c - .55, 1.7, .26, 'mustard', 6)):
        k.wheel(w.p(t, y, z), 'z', r, .07, m, s, 18)
    for t, m in ((a + 1.72, 'soot'), (a + 2.02, 'rust'), (c - .95, 'soot')):
        for i in range(12):
            p, q = (2 * math.pi * i / 12 + .2, 2 * math.pi * (i + 1) / 12 + .2)
            w.tube((t + .17 * math.sin(p), 2.12 + .28 * math.cos(p), z), (t + .17 * math.sin(q), 2.12 + .28 * math.cos(q), z), .028, m, n=8, caps=False)
    for i in range(6):
        t = a + 1.5 + i * .14
        w.box(t - .025, t + .025, 1.3, 1.62 - .03 * i, z - .03, z, ('steel', 'mustard', 'steel', 'rust', 'steel', 'teal')[i], .008)
    w.box(a + .3, c - .3, 2.87, 2.92, 1.0, 1.12, 'cold', 0)
    k.area(w.p((a + c) / 2, 2.84, 1.05), (0, -1, -.1), c - a - .8, .15, 0xe6efff, 26)


def valves(k, w, a, c):
    """The bay of pipes that feeds the stalls: risers with wheels, a hydrant, the number of the passage."""
    w.box(a, c, 0, 3.06, .34, .5, 'slate', .02)
    w.box(a, c, 3.06, 3.12, -.12, .4, 'mustard', .015)
    m = a + 1.62
    for j, (r, q) in enumerate(((.15, 'rust'), (.09, 'steel'), (.12, 'teal'))):
        t = a + .28 + j * .42
        w.tube((t, 0, .14), (t, 3.6, .14), r, q, n=18, caps=False)
        for y in (.45, 1.75, 2.7):
            w.tube((t, y - .05, .14), (t, y + .05, .14), r * 1.17 + .01, 'dark', n=18)
    for t, y in ((a + .28, 1.22), (a + 1.12, 1.32)):
        k.wheel(w.p(t, y, -.05), 'z', .17, .05, 'mustard', 4, 16)
        w.tube((t, y, -.04), (t, y, .1), .03, 'steel', n=8)
    k.cladding(w, m, c, .1, 3.0, [1, 1.05], [.55, 2.2], ('dark', 'dark', 'wall', None), .06, .3, cut=.03)
    k.number(w, m + .62, 1.02, 1.35, '2', 'ink', .056, dens=50)
    k.word(w, m + .15, 2.62, .14, 'ПРОХОД 2', 'ink', .056, at='left', dens=60)
    # A red box with a hose behind a pane.
    t = c - .66
    w.box(t - .52, t + .52, .82, 2.72, .02, .3, 'rust', .04)
    w.box(t - .40, t + .40, 1.32, 2.32, -.005, .05, 'soot', .015)
    for r in (.30, .23, .16):
        w.tube((t, 1.82, .0), (t, 1.82, -.05 + r * .08), r, 'ink' if .2 < r < .25 else 'rust', n=26)
    w.box(t - .42, t + .42, 2.42, 2.60, -.0, .03, 'ink', .01)
    k.word(w, t, 2.455, .11, 'РУКАВ 2', 'soot', -.004, dens=70)
    k.hatch(w, t - .4, t + .4, .92, 1.12, 'ink', .2, .014)


def tea(k, w, a, c):
    """«Чай · лёд»: a boiler in copper, cups in rows, the prices over the counter, a striped cloth over the heads."""
    deep = 2.2
    room_of(k, w, a, c, deep, ('wall', 'pale', 'wall'))
    w.box(a, c, .1, 1.0, -.03, .5, 'rust', .03)
    w.box(a, c, 0, .12, .04, .5, 'dark', .01)
    w.box(a, c, 1.0, 1.07, -.13, .6, 'pale', .02)
    n = 9
    for i in range(n):
        t = a + .14 + (c - a - .28) * i / (n - 1)
        w.box(t - .15, t + .15, .2, .92, -.05, .0, ('rust', 'sand')[i % 2], .03)
    w.box(a + .1, c - .1, .955, .98, -.08, -.04, 'warm', 0)
    # The boiler with its taps, a chest with ice.
    x, _, z = w.p(a + 1.0, 0, deep - .62)
    k.tube((x, 1.0, z), (x, 2.05, z), .34, 'mustard', n=26)
    k.ball((x, 2.05, z), (.34, .2, .34), 'mustard', n=20)
    k.tube((x, 2.2, z), (x, 2.95, z), .07, 'steel', n=12, caps=False)
    for y in (1.12, 1.6, 1.95):
        k.tube((x, y - .02, z), (x, y + .02, z), .355, 'steel', n=26)
    w.box(a + .5, a + 1.5, .1, 1.0, deep - 1.0, deep - .1, 'dark', .02)
    for t in (a + .85, a + 1.15):
        w.tube((t, 1.28, deep - .95), (t, 1.28, deep - 1.08), .025, 'steel', n=8)
        w.tube((t, 1.28, deep - 1.06), (t, 1.18, deep - 1.06), .018, 'steel', n=8)
    w.box(c - 1.5, c - .3, .1, 1.05, deep - .8, deep - .1, 'pale', .05)
    w.box(c - 1.42, c - .38, 1.05, 1.12, deep - .76, deep - .14, 'cyan', .02)
    # Cups and tins on two shelves.
    for y in (1.62, 2.02, 2.42):
        w.box(a + 1.65, c - .1, y - .03, y, deep - .34, deep - .05, 'steel', .008)
        for i in range(11):
            t = a + 1.78 + i * (c - a - 2.0) / 10
            r = .045 + .012 * ((i * 7 + int(y * 10)) % 3)
            w.tube((t, y, deep - .2), (t, y + .10 + .03 * (i % 2), deep - .2), r, ('pale', 'teal', 'rust', 'sand', 'pale')[(i + int(y * 5)) % 5], n=12)
    for i in range(5):
        t = c - 1.9 + i * .17
        w.tube((t, 1.07, .28), (t, 1.16, .28), .045, ('pale', 'rust', 'pale', 'teal', 'pale')[i], n=12)
    w.box(a + .3, c - .3, 2.87, 2.92, .75, .9, 'warm', 0)
    k.area(w.p((a + c) / 2, 2.84, .85), (0, -1, .1), c - a - .7, .15, 0xffc07a, 34)
    k.jet((x + .05, 2.1, z + .25), (.25, .8, .35), .05, .34, (.44, .34, .24), .9, speed=.9)
    # The cloth: broad stripes on a frame, its edge hangs down.
    q = 8
    for i in range(q):
        t0, t1 = a + (c - a) * i / q, a + (c - a) * (i + 1) / q
        m = ('rust', 'pale')[i % 2]
        k.obox(((t0 + t1) / 2, 3.17, Z0 + .52), (t1 - t0, .02, 1.02), m, rx=.24, cut=0)
        k.box((t0, 2.86, Z0 + .995), (t1, 3.05, Z0 + 1.015), m, 0)
    for t in (a + .03, (a + c) / 2, c - .03):
        k.bar((t, 3.29, Z0 + .02), (t, 3.03, Z0 + 1.0), .03, .03, 'dark', cut=.005)


def closed(k, w, a, c):
    """«Ремонт»: shut for the night, the light still burns behind the slats."""
    w.box(a, c, -.02, .0, .05, 1.0, 'plate', 0)
    w.box(a, c, 0, 3.0, 1.0, 1.1, 'pale', 0)
    m = c - 1.55
    k.shutter(w, a + .1, m - .1, .62, 2.52, 'slate', .10, .20)
    w.box(m - .1, m + .1, 0, 3.0, -.04, .4, 'dark', .03)
    # Under it a strip of the room: the feet of a bench, a warm lamp on the floor.
    w.box(a + .1, m - .1, .02, .10, .82, .9, 'warm', 0)
    k.area(w.p((a + m) / 2, .5, .8), (0, -1, -.6), m - a - .6, .3, 0xffbe78, 13)
    for t in (a + .5, a + 1.7, m - .6):
        w.box(t - .05, t + .05, 0, .62, .6, .7, 'dark', .01)
    # A door beside it, a glass with helmets over the bench.
    k.door(w, m + .14, c - .06, 0, 2.15, 'orange', 'warm', .06)
    k.word(w, (a + m) / 2 - .1, 1.42, .30, 'ЗАКРЫТО', 'ink', .094, wide=1.05, dens=50)
    k.word(w, (a + m) / 2 - .1, 1.12, .13, 'ОТКРОЕМ В 8', 'ink', .094, dens=70)


def north(k, b):
    """Six bays between dark posts: four shops, the pipes, the board of the way."""
    w = k.side(b, '-z')
    w.box(X0 - .3, X1 + .1, 3.0, TOP + .1, .52, .62, 'soot', 0, dens=4)
    for i, x in enumerate(POSTS):
        w.box(x - .17, x + .17, 0, 3.3, -.13, .5, 'slate', .03)
        w.box(x - .22, x + .22, 0, .38, -.2, .4, 'dark', .04)
        w.box(x - .225, x + .225, .28, .34, -.206, -.14, 'mustard', .008)
        w.box(x - .05, x + .05, 1.1, 2.3, -.145, -.12, 'soot', 0)
        w.box(x - .018, x + .018, 1.2, 2.2, -.157, -.14, 'signal', 0)
        w.box(x - .14, x + .14, 3.3, TOP, -.02, .4, 'dark', .02)
    bay = lambda i: (POSTS[i + 1] + .17, POSTS[i] - .17)  # noqa: E731
    k.cladding(w, POSTS[0] + .17, X1 + .1, 0, 3.0, 1, [.5, 2.5], ('dark', 'slate'), .02, .3)
    k.cladding(w, X0, POSTS[-1] - .17, 0, 3.0, 1, [.5, 2.5], ('dark', 'slate'), .02, .3)
    a, c = bay(0)
    pawn(k, w, a, c)
    head(k, w, a, c, 'ЛОМБАРД', 'olive|stone', 2.35, (0xffd98a, 5))
    a, c = bay(1)
    parts_shop(k, w, a, c)
    head(k, w, a, c, 'ЗАПЧАСТИ', 'teal|gear', 2.5, (0xa8e4e0, 5))
    valves(k, w, *bay(2))
    a, c = bay(3)
    tea(k, w, a, c)
    head(k, w, a, c, None, None, 0, None)
    k.board(w, a + 1.05, 2.79, 1.8, .36, 'ЧАЙ · ЛЁД', 'c-shop', d=-.13, tag='red|cup', spill=(0xffb070, 5))
    k.board(w, c - .80, 2.79, 1.34, .30, 'ЧАЙ 4 · ЛЁД 2', 'c-menu', d=-.13)
    a, c = bay(4)
    closed(k, w, a, c)
    head(k, w, a, c, 'РЕМОНТ СКАФАНДРОВ', 'orange|wrench', 3.7, (0xffa050, 4))
    a, c = bay(5)
    k.cladding(w, a, c, .1, 3.0, 2, [.7, 2.3], ('dark', 'dark', 'slate', 'slate'), .06, .3)
    k.board(w, (a + c) / 2, 1.86, 2.7, 1.35, 'ТЕРМИНАЛ 1', 'c-board', sub='ПЛОЩАДКИ 1-9 · АНГАРЫ', d=-.06, arrow='<', note='70 М', spill=(0xffb43c, 13))
    w.box(a, c, 3.0, 3.10, -.12, .4, 'mustard', .012)
    # The square signs over the heads.
    for x, tag, g in ((POSTS[1], 'olive|stone', (0xffe0a0, 2.2)), (POSTS[2], 'teal|gear', (0xa8e8e4, 2.2)), (POSTS[4] + .02, 'red|cup', (0xffb088, 2.4)), (POSTS[5], 'orange|wrench', (0xffb060, 2.2))):
        blade(k, x, Z0 + .80, 3.62 if x < -16 and x > -17.5 else 3.46, tag, glow=g)
    # Over the lintels tall blank fields, half hidden by the main.
    for i in range(6):
        a, c = bay(i)
        if i != 3:
            k.cladding(w, a, c, 3.14, TOP, [1, 1.4, 1][: 2 + i % 2], 1, ('wall', 'slate', 'wall'), .06, .3, cut=.04)
        else:
            k.louvre(w, a, c, 3.4, 5.4, .08, .3)
    # Small lamps on the lintels wash the main from below.
    for i in range(6):
        a, c = bay(i)
        if i in (0, 1, 4, 5):
            w.box(a + .5, c - .5, 3.12, 3.15, -.05, .03, 'amber', 0)
        k.area(w.p((a + c) / 2, 3.2, -.35), (0, 1, .35), c - a - 1, .2, 0xffb878, 6, spread=150)
    return w


def south(k, b):
    """The board home, the shop's mouth, the chemist's window, a poster, the machine."""
    w = k.side(b, '+z')
    for a, c, lo, hi in ((MX1 + .5, X1 + .1, -.1, TOP + .1), (MX0 - .5, MX1 + .5, MH + .5, TOP + .1), (-17.2, MX0 - .5, 2.9, TOP + .1), (X0 - .3, -17.2, -.1, TOP + .1)):
        w.box(a, c, lo, hi, .52, .62, 'soot', 0, dens=4)
    # From the shaft: who comes this way reads where the houses are.
    k.cladding(w, MX1 + .62, X1, .1, 3.5, [1, 1.9, 1], [.7, 2.7], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), .06, .3)
    k.board(w, -2.1, 1.92, 2.5, 1.25, 'ДВОР 7', 'c-board', sub='ЖИЛОЙ БЛОК · АРЕНДА', d=-.06, arrow='<', note='60 М', spill=(0xffb43c, 11))
    k.lampline(w, -3.2, -1.0, 2.96, 'warm', -.06, .04)
    # The mouth.
    k.gate(w, MX0, MX1, MH, corner=.8, jamb=.55, d0=-.24, d1=.5, lit='cold')
    k.board(w, (MX0 + MX1) / 2, 4.42, 4.3, .78, 'СНАРЯЖЕНИЕ', 'c-shop', sub='СКАФАНДРЫ · ИНСТРУМЕНТ', d=-.18, tag='yellow|helmet', spill=(0xffd890, 13))
    for t in (MX0 + .7, MX1 - .7):
        w.box(t - .5, t + .5, 4.12, 4.7, -.1, .3, 'dark', .04)
        k.hatch(w, t - .42, t + .42, 4.24, 4.58, 'mustard', .3, -.104)
    blade(k, MX1 + .34, Z1 - .84, 3.35, 'yellow|helmet', .86, wall=Z1, glow=(0xffdc98, 3))
    blade(k, MX0 - .34, Z1 - .84, 3.35, 'yellow|helmet', .86, wall=Z1, glow=(0xffdc98, 3))
    # The chemist: a lit window, white shelves, a cross over the way.
    a, m, c = -17.0, -15.66, MX0 - .62
    w.box(a - .2, a, 0, 3.0, -.1, .5, 'dark', .03)
    w.box(a, c, 0, .8, .0, .3, 'wall', .03)
    k.hatch(w, a + .1, c - .1, .10, .24, 'mustard', .3, -.004)
    w.box(a, c, .8, .87, -.08, .34, 'mustard', .012)
    w.box(a, c, 2.5, 3.0, -.09, .34, 'dark', .03)
    k.board(w, (a + c) / 2, 2.76, 2.1, .36, 'АПТЕКА', 'c-shop', d=-.13, tag='green|cross', spill=(0xb8f0cc, 5))
    w.box(a, m, -.1, .0, .3, 1.36, 'plate', 0)
    w.box(a, m, .0, 2.9, 1.3, 1.36, 'pale', 0)
    w.box(a, m, 2.5, 2.6, .3, 1.3, 'dark', 0)
    for t in (a - .05, m):
        w.box(t, t + .05, 0, 2.6, .34, 1.3, 'pale', 0)
    k.goods(w, a + .05, m - .05, (.9, 1.3, 1.68, 2.06), 1.0, 1.28, ('ink', 'pale', 'ink', 'teal', 'ink', 'pale'), (.08, .22), (.10, .26), (.01, .05), rim='pale')
    w.box(a + .15, m - .15, 2.46, 2.5, .5, .62, 'cold', 0)
    k.area(w.p((a + m) / 2, 2.44, .55), (0, -1, .1), m - a - .3, .12, 0xe4fff0, 15)
    w.box(m - .05, m + .06, .87, 2.5, -.03, .34, 'dark', .015)
    w.box(m + .05, c, .87, 2.5, .315, .34, 'pale', 0)
    k.goods(w, m + .08, c - .04, (.90, 1.24, 1.58, 1.90, 2.22), .07, .31, ('ink', 'pale', 'teal', 'ink', 'pale', 'ink'), (.06, .16), (.10, .23), (.01, .05), rim='pale')
    w.box(m + .1, c - .06, 2.46, 2.5, .02, .08, 'cold', 0)
    k.area(w.p((m + c) / 2, 2.44, .03), (0, -1, .1), c - m - .2, .08, 0xe4fff0, 13)
    k.area(w.p((a + c) / 2, 1.7, -.1), (0, -.35, -1), c - a - .5, 1.2, 0xc8f4dc, 7)
    k.area(w.p((m + c) / 2, 1.65, -.42), (0, 0, 1), c - m - .3, 1.3, 0xe4fff0, 9)
    blade(k, a - .1, Z1 - .74, 3.42, 'green|cross', .74, wall=Z1, glow=(0xa0ffc4, 3))
    # Calm plates, a poster, pipes, the corner of the machine.
    k.cladding(w, -21.95, a - .22, .1, 3.5, [1.2, 2.2, 1.2], [.6, 2.8], ('dark', 'dark', 'dark', 'wall', 'slate', 'wall'), .06, .3)
    k.board(w, -19.55, 1.85, 1.35, 2.05, 'ЛУННЫЙ ГОРОД', 'c-poster', sub='РАБОТА И ЖИЛЬЁ', d=-.06, tag='gate', spill=(0xffa050, 7))
    for j, (r, m) in enumerate(((.13, 'rust'), (.08, 'steel'), (.08, 'steel'))):
        t = -17.75 - j * .28
        w.tube((t, 0, -.02), (t, 3.6, -.02), r, m, n=16, caps=False)
        for y in (.6, 2.0, 3.2):
            w.tube((t, y - .04, -.02), (t, y + .04, -.02), r * 1.16 + .008, 'dark', n=16)
    k.cladding(w, X0, -21.98, .1, 3.5, [1, 1.1], [.6, 2.8], ('dark', 'dark', 'slate', 'wall'), .10, .3)
    k.lampline(w, -25.6, -24.2, 2.7, 'signal', .06, .045)
    k.louvre(w, -25.7, -24.2, .9, 2.3, .06, .1, rim='dark')
    # The wall leans in over the signs.
    v = k.slope((0, 5.05, Z1), (0, TOP, -23.3), (1, 0, 0))
    L = math.dist((5.05, Z1), (TOP, -23.3))
    v.box(X0, X1, -.1, L, .3, .4, 'soot', 0, dens=4)
    for i, (a, c) in enumerate(zip(POSTS[1:], POSTS)):
        k.louvre(v, a + .1, c - .1, .04, L - .04, .05, .2, rim='slate') if i % 2 else k.cladding(v, a + .1, c - .1, .04, L - .04, 2, 1, ('wall', 'slate'), .02, .24)
    w.box(X0, X1, 4.95, 5.07, -.08, .5, 'dark', .02)
    k.cladding(w, X0, MX0 - .6, 3.54, 4.93, 6, 1, ('slate', 'wall'), .08, .3)
    k.cladding(w, MX1 + .6, X1, 3.54, 4.93, 2, 1, ('slate', 'wall'), .08, .3)
    return w


def ends(k, b):
    """The two ends: a wall over the shaft's gate, a high yellow frame toward the crossing with the main through it."""
    e = k.side([X0, 0, Z0, X1 - .66, 1, Z1], '+x')
    e.box(Z0 - .3, Z1 + .3, 4.6, TOP + .1, .0, .3, 'slate', .02)
    k.gate(e, -27.6, -22.45, 4.2, corner=1.1, jamb=.6, d0=-.2, d1=.5, lip='mustard', lit='warm')
    k.board(e, -24.9, 5.35, 3.4, .55, 'ШАХТА 2 · ДВОР 7', 'c-name', d=-.06, arrow='^', spill=(0xffb43c, 5))
    v = k.side([X0 + .3, 0, Z0, X1, 1, Z1], '-x')
    k.gate(v, Z0 + .12, Z1 - .12, 6.0, corner=.85, jamb=.4, d0=-.2, d1=.3, mat='mustard', lip='sand', lit=None)


def lamps(k):
    """Pools under the lattice, warm at the ends and pale between; grey from the dark ceiling, or one colour eats the shapes; the shop's white light before its mouth; daylight at one end, green at the other."""
    for x, c, br in ((-2.4, WARM, .95), (-14.9, PALE, .95), (-19.3, PALE, .8), (-23.8, WARM, .85)):
        k.downlight((x, 4.55, -24.05), 0, c, br, angle=86, size=.27, stem=.55)
    k.downlight((-8.5, 4.55, -24.05), 0, WHITE, .7, angle=92, size=.27, stem=.55, air=.2)
    for x in (-3.5, -10.5, -17.5, -23.5):
        k.area((x, 4.95, -23.95), (0, -1, -.15), 5.5, 1.6, 0xa9b6b0, 8)
    k.area((.35, 2.2, -25), (-1, -.05, 0), 4.6, 3.6, 0xc2d9dc, 24)
    k.area((X0 - .4, 2.8, -25), (1, -.1, 0), 5.2, 4.6, 0x6fcfc0, 24)
    # The shop's own light through its mouth.
    k.area(((MX0 + MX1) / 2, 3.2, Z1 + .5), (0, -.75, -1), 6.6, .5, WHITE, 20)
    k.jet((-12.1, .0, -27.6), (.3, 2.6, .5), .14, .58, (.38, .27, .14), 1.1, speed=.9)
    k.jet((-24.9, 3.5, -22.2), (-.3, -.7, -1.5), .05, .40, (.30, .34, .28), 1.8, speed=2.1)


# ---------------------------------------------------------------- the shop

def shop(k):
    """Two levels: the counter below, the suits on the raised floor behind it, stores on the gallery round."""
    k.room('shop', DENS, eyes=shop_eyes())
    b = [SX0, 0, SZ0, SX1, SH, SZ1]
    shop_floor(k)
    west, east, back = k.side(b, '-x'), k.side(b, '+x'), k.side(b, '+z')
    for w, m in ((west, 1), (east, -1)):
        w.box(SZ0 - .3, SZ1 + .3, -.1, SH + .1, .5, .6, 'soot', 0, dens=4)
        w.box(SZ0, SZ1, -.02, .12, -.05, .4, 'dark', .02)
        shop_side(k, w, m)
    back.box(SX0 - .3, SX1 + .3, DECK - .1, SH + .1, .5, .6, 'soot', 0, dens=4)
    shop_back(k, back)
    # The inner face of the front: blank fields over the mouth and beside it.
    f = k.side(b, '-z')
    k.cladding(f, SX0, MX0 - .55, .1, SH, 1, [2.6, 1.2, 2.4], ('slate', 'dark', 'wall'), -.02, .1)
    k.cladding(f, MX1 + .55, SX1, .1, SH, 1, [2.6, 1.2, 2.4], ('slate', 'dark', 'wall'), -.02, .1)
    k.cladding(f, MX0 - .5, MX1 + .5, MH + .5, SH, 3, 1, ('wall', 'slate', 'wall'), -.02, .1)
    f.box(MX0 - .5, MX1 + .5, MH + .02, MH + .5, -.12, .1, 'dark', .03)
    gallery(k)
    cages(k)
    props(k)
    counter(k)
    stands(k)
    # The ceiling: three girders, lines of cold light between them.
    k.box((SX0 - .3, SH, SZ0 - .3), (SX1 + .3, SH + .2, SZ1 + .3), 'soot', 0, dens=4)
    for z in (-19.6, -16.6, -13.6):
        k.lattice((SX0, SH - .72, z), (SX1, SH - .72, z), .62, 'dark', .12, step=.85)
        k.box((SX0, SH - .84, z - .1), (SX1, SH - .78, z + .1), 'mustard', .012)
    for x in (-10.7, -6.3):
        k.box((x - .1, SH - .5, SZ0 + .6), (x + .1, SH - .38, SZ1 - .4), 'dark', .02)
        for a, c in ((-21.0, -18.2), (-17.6, -14.8), (-14.2, -13.1)):
            k.box((x - .05, SH - .525, a), (x + .05, SH - .5, c), 'cold', 0)
            k.area((x, SH - .56, (a + c) / 2), (0, -1, 0), .12, c - a, 0xdcebff, 7)
    # Its own lamps: on the counter, on the suits, on the steps.
    for x, z, to, br, a in ((-9.4, -18.5, 0, .7, 74), (-6.4, -18.5, 0, .7, 74), (-13.4, -18.6, 0, .75, 84), (-3.7, -18.9, 0, .7, 84)):
        k.downlight((x, 3.72, z), to, WHITE, br, angle=a, size=.2, stem=.2, air=.5)
    # A flood over the mouth: a pale patch before the counter, the rest stays dark.
    p, q = (-6.7, 5.55, -21.1), (-9.1, 0, -19.9)
    k.spot(p, q, 0xf4f1e8, 1.55 * math.pi * math.dist(p, q) ** 2, angle=52, soft=.10, air=.10, radius=.10)
    k.flood(p, q, .34, 'cold', stem=(-6.7, SH - .75, -20.7))
    x, z, _ = PLAN['pedestals'][1]
    k.spot((x, 5.3, z - 2.6), (x, 1.9, z), WHITE, 78, angle=34, soft=.5, air=.9, radius=.12)
    k.flood((x, 5.34, z - 2.7), (x, 1.9, z), .3, 'cold', stem=(x, SH - .7, z - 3.0))
    for i in (0, 2):
        x, z, _ = PLAN['pedestals'][i]
        k.spot((x, 5.0, z - 2.0), (x, 1.7, z), WHITE, 34, angle=36, soft=.6, air=.4, radius=.1)
        k.flood((x, 5.04, z - 2.1), (x, 1.7, z), .22, 'cold', stem=(x, SH - .7, z - 3.0))


def shop_floor(k):
    """The front of dark plates with a lit seam, the raised floor with a yellow edge."""
    k.dens = 30
    k.box((SX0 - .3, -.5, Z1 + .0), (SX1 + .3, -.07, SZ1 + .3), 'soot', 0, dens=2)
    xs, zs = [SX0, -12.6, -10.55, -8.5, -6.45, -4.4, SX1], [Z1 + .02, SZ0 + .45, -19.5, -17.95, -16.4]
    strips = [(-11.78, -11.18), (-5.82, -5.22)]
    k.plates([SX0, -11.78, -11.18, -8.5, -5.82, -5.22, SX1], zs, skip=[(a, SZ0 + .45, c, -17.95) for a, c in strips])
    for a, c in strips:
        k.grating(a + .03, SZ0 + .48, c - .03, -17.98, 0, 'rust', 'z', pitch=.075, wide=.03, rib=.42, dens=14)
        k.box((a, -.30, SZ0 + .45), (c, -.28, -17.95), 'soot', 0)
        for t in (a, c):
            k.box((t - .025, -.05, SZ0 + .46), (t + .025, .003, -17.96), 'sand', .004)
        k.box(((a + c) / 2 - .02, -.26, SZ0 + .6), ((a + c) / 2 + .02, -.23, -18.1), 'amber', 0)
    k.box((SX0, .02, -16.4), (SX1, DECK - .08, -16.3), 'slate', 0)
    k.box((SX0, .02, -16.3), (SX1, .3, SZ1), 'soot', 0, dens=3)
    for a, c in zip(xs, xs[1:]):
        for d, e in ((-16.4, -14.6), (-14.6, -12.4), (-12.4, SZ1)):
            k.box((a + .008, DECK - .08, d + (.0 if d == -16.4 else .008)), (c - .008, DECK, e - .008), 'plate', .012)
    k.box((-12.5, DECK - .03, -16.42), (-4.6, DECK + .006, -16.32), 'sand', .005)
    k.box((-12.4, .30, -16.43), (-4.7, .335, -16.405), 'cold', 0)
    k.area((-8.5, .3, -16.6), (0, -.6, -1), 7.4, .06, COLD, 5)
    for f, (x0, x1) in zip(PLAN['flights'], ((-14.7, -12.5), (-4.6, -2.4))):
        k.flight(f['box'], '+z', f['n'], lit='cold')
        x, _, z0, xb, _, z1 = f['box']
        for t in (x - .1, xb + .1):
            # A heavy cheek along the steps, its top slants with them.
            k.bar((t, .22, z0 - .1), (t, DECK + .32, z1 + .1), .16, .62, 'dark', cut=.03)
            k.bar((t, .56, z0 - .1), (t, DECK + .66, z1 + .1), .18, .07, 'mustard', cut=.015)
    n = k.ground(DECK, '+z')
    for x, z, _ in PLAN['pedestals']:
        k.stripe(n, -x - .9, -x + .9, z - .95, z - .89, 'mustard')
    m = k.ground(0, '+z')
    k.word(m, 8.5, -20.95, .3, 'КАССА', wide=1.0, at='middle')
    k.chevron(m, 8.5, -20.35, .26)
    k.dens = DENS


def shop_side(k, w, m):
    """A side wall: white mesh with jackets and tools below the gallery, shelves with crates over it."""
    # The front half: calm plates; on the west the terminal's niche is here.
    k.cladding(w, SZ0, -16.5, .12, UP - .3, [1.0, 1.9, 1.0, 1.2], [.55, 2.9], ('dark', 'dark', 'dark', 'dark', 'slate', 'wall', 'slate', 'wall'), .05, .3)
    k.lampline(w, -21.0, -17.0, UP - .5, 'cold', -.05, .05)
    k.area(w.p(-19, UP - .55, -.2), (w.inward()[0] * .5, -1, 0), 4.0, .1, 0xdcebff, 12)
    if m > 0:
        k.board(w, -20.95, 1.78, 1.0, 1.55, 'ПРИМЕРКА', 'c-poster', sub='ПОДГОНКА ЗА 5 МИНУТ', d=-.06, tag='gate', spill=(0xffb050, 6))
    else:
        bottles(k, w, RACK[2] + .06, RACK[5] - .06)
    a, c = -16.1, -10.75
    w.box(a - .2, a, 0, UP, -.1, .4, 'dark', .03)
    w.box(a, c, DECK, UP - .3, .24, .3, 'pale', 0)
    k.netting(w, a + .05, c, DECK + .12, UP - .42, .08, 4, 'grate', 'pale')
    step = (c - a) / 4
    if m > 0:
        for i, q in enumerate(('mustard', 'slate', 'rust', 'slate', 'teal', 'slate', 'mustard')):
            k.jacket(w, a + .52 + i * .70, 2.28 + (.0 if i % 2 else .06), q, 'dark' if q != 'slate' else 'mustard', .03, 1.0)
        for i, q in enumerate(('dark', 'pale', 'dark', 'rust', 'dark', 'pale')):
            # Work trousers and boots under them.
            t = a + .62 + i * .84
            for s in (-1, 1):
                w.box(t + s * .10 - .09, t + s * .10 + .09, 1.32, 2.08, -.10, .02, q, .03)
            w.box(t - .2, t + .2, 2.02, 2.14, -.12, .03, 'soot', .02)
        k.goods(w, a + .1, c - .1, (DECK + .22,), -.22, .06, ('dark', 'soot', 'rust', 'dark'), (.14, .26), (.20, .34), (.05, .12))
    else:
        for i in range(4):
            t = a + step * (i + .5)
            for j in range(5):
                u = t - .44 + j * .22
                L = .28 + .16 * ((i * 3 + j) % 3)
                w.box(u - .03, u + .03, 2.95 - L, 2.95, -.02, .03, ('steel', 'mustard', 'steel', 'rust', 'steel')[(i + j) % 5], .01)
                w.box(u - .06, u + .06, 2.93, 3.05, -.05, .03, ('dark', 'steel', 'mustard')[(i + j) % 3], .015)
        k.goods(w, a + .1, c - .1, (DECK + .22, DECK + .78, DECK + 1.34), -.28, .06, ('mustard', 'dark', 'rust', 'teal', 'pale', 'dark'), (.18, .46), (.16, .40), (.03, .10))
    w.box(a + .1, c - .1, UP - .40, UP - .36, -.35, -.25, 'cold', 0)
    k.area(w.p((a + c) / 2, UP - .44, -.4), (-w.inward()[0] * .8, -1, 0), c - a - .3, .1, 0xe8f0ff, 24)
    # The gallery's wall: racks with cases.
    k.goods(w, SZ0 + .4, SZ1 - .5, (UP + .14, UP + .86, UP + 1.58), -.12, .42, ('slate', 'rust', 'mustard', 'teal', 'wall', 'dark', 'pale'), (.4, .95), (.3, .6), (.04, .22))
    for t in np.arange(SZ0 + .4, SZ1, 1.85):
        w.box(t - .04, t + .04, UP, UP + 2.2, -.16, -.08, 'mustard', .01)


def bottles(k, w, a, c):
    """Oxygen by the row: tall bottles behind two bars, small ones on the shelf over them, a lamp along it all."""
    w.box(a - .06, c + .06, 0, .30, -.46, .04, 'dark', .03)
    k.hatch(w, a + .04, c - .04, .08, .24, 'mustard', .3, -.464)
    n = round((c - a) / .375)
    for i in range(n):
        t, m = a + (c - a) * (i + .5) / n, ('pale', 'pale', 'pale', 'teal', 'teal', 'rust', 'pale', 'pale', 'mustard')[i % 9]
        x, _, z = w.p(t, 0, -.23)
        k.tube((x, .30, z), (x, 1.50, z), .150, m, n=22, caps=False)
        k.ball((x, 1.50, z), (.150, .13, .150), m, n=18)
        k.tube((x, 1.58, z), (x, 1.70, z), .042, 'steel', n=12, caps=False)
        k.tube((x, 1.70, z), (x, 1.735, z), .062, 'dark' if m == 'mustard' else 'mustard', n=14)
        k.tube((x, 1.20, z), (x, 1.27, z), .1525, 'teal' if m == 'pale' else 'ink', n=22, caps=False)
    for y in (.74, 1.38):
        w.box(a - .04, c + .04, y - .028, y + .028, -.425, -.385, 'mustard', .008)
    for t in (a - .05, (a + c) / 2, c + .05):
        w.box(t - .035, t + .035, .28, 2.42, -.46, -.39, 'dark', .012)
    for y in (1.88, 2.38):
        w.box(a - .06, c + .06, y - .035, y, -.42, .02, 'steel', .01)
    for i in range(2 * n - 3):
        t, m = a + (c - a) * (i + .6) / (2 * n - 3 + .2), ('rust', 'rust', 'pale', 'teal', 'pale', 'pale')[i // 3 % 6]
        x, _, z = w.p(t, 0, -.21)
        k.tube((x, 1.88, z), (x, 2.17, z), .070, m, n=16, caps=False)
        k.ball((x, 2.17, z), (.070, .055, .070), m, n=12)
        k.tube((x, 2.21, z), (x, 2.27, z), .022, 'steel', n=8)
    w.box(a, c, 2.325, 2.345, -.40, -.34, 'cold', 0)
    k.area(w.p((a + c) / 2, 2.32, -.37), (-w.inward()[0] * .25, -1, 0), c - a, .08, 0xe8f0ff, 9)
    k.area(w.p((a + c) / 2, 1.86, -.62), (-w.inward()[0], -.6, 0), c - a, .1, 0xe8f0ff, 9)
    k.board(w, (a + c) / 2, 2.72, 1.9, .36, 'КИСЛОРОД', 'c-shop', d=-.12, tag='teal|tank', spill=(0xa8e4e0, 5))


def shop_back(k, w):
    """The end wall: helmets on lit shelves, over them the shop's name on the gallery's face."""
    a, c = SX0 + .2, SX1 - .2
    w.box(a, c, DECK, UP - .3, .3, .36, 'slate', 0)
    for i in range(5):
        t0, t1 = a + (c - a) * i / 5, a + (c - a) * (i + 1) / 5
        w.box(t0 - .07, t0 + .07, DECK, UP - .3, -.12, .35, 'dark', .02)
        if i == 2:
            # A shut door to the stores, a screen over it.
            k.door(w, t0 + .55, t1 - .55, DECK, 2.15, 'mustard', 'cold', .06)
            continue
        for y in (DECK + .55, DECK + 1.2, DECK + 1.85):
            w.box(t0 + .1, t1 - .1, y - .04, y, -.1, .3, 'steel', .008)
            w.box(t0 + .14, t1 - .14, y - .055, y - .04, -.06, -.03, 'cold', 0)
            n = 5
            for j in range(n):
                t = t0 + .34 + j * (t1 - t0 - .68) / (n - 1)
                if (i + j + int(y * 3)) % 5 == 4:
                    w.box(t - .13, t + .13, y, y + .22, .0, .24, self_mat(k), .03)
                    continue
                q = ('pale', 'mustard', 'rust', 'pale', 'teal')[(i * 2 + j + int(y * 3)) % 5]
                x, yy, z = w.p(t, y + .17, .10)
                k.ball((x, yy, z), (.135, .15, .14), q, n=14)
                k.ball((x, yy - .005, z - .032), (.112, .10, .122), 'black', n=14)
                k.tube((x, y, z), (x, y + .06, z), .10, 'dark', n=12)
        w.box(t0 + .1, t1 - .1, DECK + .05, DECK + .42, -.05, .3, ('wall', 'dark')[i % 2], .03)
    w.box(a + (c - a), a + (c - a) + .07, DECK, UP - .3, -.12, .35, 'dark', .02)
    k.area(w.p(-8.5, UP - .5, -.9), (0, -.8, 1), 11.0, .2, 0xe8f0ff, 30)
    # Over the gallery: fields, two line lamps.
    k.cladding(w, SX0, SX1, UP + .1, SH, [3, 3.4, 3.4, 3], 1, ('wall', 'slate', 'slate', 'wall'), .06, .3, cut=.04)
    k.lampline(w, -13.4, -10.2, SH - .7, 'signal', .0, .045)
    k.lampline(w, -6.8, -3.6, SH - .7, 'signal', .0, .045)


def self_mat(k):
    return str(k.r.choice(['mustard', 'rust', 'teal', 'dark', 'pale']))


def gallery(k):
    """A U of grates on dark beams round three walls; its face toward the shop, rails, the name in big letters."""
    I, O = (SX0 + 2.05, SX1 - 2.05), SZ1 - 2.1
    y0, y1 = UP - .26, UP
    for x0, z0, x1, z1 in ((SX0, SZ0, I[0], SZ1), (I[1], SZ0, SX1, SZ1), (I[0], O, I[1], SZ1)):
        k.box((x0, y1 - .03, z0), (x1, y1, z1), 'grate', 0)
        k.box((x0, y0 - .02, z0), (x1, y0, z1), 'dark', 0)
    for z in np.arange(SZ0 + .7, SZ1, 1.8):
        for x0, x1 in ((SX0, I[0]), (I[1], SX1)):
            k.box((x0, y0, z - .05), (x1, y1 - .03, z + .05), 'dark', .01)
    for x, s in ((I[0], 1), (I[1], -1)):
        k.box((min(x, x + s * .12), y0 - .12, SZ0), (max(x, x + s * .12), y1 + .06, O + .12), 'dark', .03)
        k.box((min(x + s * .10, x + s * .15), y1 - .02, SZ0), (max(x + s * .10, x + s * .15), y1 + .05, O + .1), 'mustard', .01)
        v = k.side([x + s * .121, 0, 0, x + s * .121, 1, 0], '-x' if s > 0 else '+x')
        k.hatch(v, SZ0 + .6, -17.2, y0 - .05, y1 - .06, 'ink', .36)
        k.rail((x + s * .04, y1, SZ0 + .1), (x + s * .04, y1, O), 'bars', step=1.6)
    k.box((I[0], y0 - .5, O - .14), (I[1], y1 + .08, O), 'dark', .04)
    k.box((I[0], y1 + .02, O - .18), (I[1], y1 + .1, O - .12), 'mustard', .012)
    w = k.side([0, 0, 0, 0, 1, O - .14], '+z')
    # The name stands out from the gallery's face, washed from below.
    k.word(w, -8.5, y0 - .38, .52, 'СНАРЯЖЕНИЕ', 'ink', -.0, deep=.05, wide=1.0, dens=40)
    k.area((-8.5, y0 - .62, O - .75), (0, .7, 1), 6.4, .1, WHITE, 9, spread=140)
    k.rail((I[0], y1, O - .04), (I[1], y1, O - .04), 'bars', step=1.6)


def cages(k):
    """Two cages of mesh hang over the back gallery, work jackets on them: goods up to the roof."""
    z = SZ1 - 2.22
    w = k.side([0, 0, 0, 0, 1, z], '+z')
    lo, hi = 5.02, 6.16
    for a, c, q in ((-12.55, -9.45, ('mustard', 'slate', 'rust', 'teal', 'slate')), (-7.55, -4.45, ('slate', 'mustard', 'slate', 'rust', 'mustard'))):
        k.netting(w, a, c, lo, hi, .0, 3, 'grate', 'dark')
        for t in (a, c):
            w.box(t - .02, t + .02, hi, SH, -.02, .02, 'dark', 0)
            w.box(t - .02, t + .02, hi - .03, hi + .03, -.02, .9, 'dark', 0)
        for i, m in enumerate(q):
            k.jacket(w, a + (c - a) * (i + .5) / 5, lo + .16, m, 'dark' if m != 'slate' else 'mustard', -.02, 1.0)
        k.box((a + .2, hi + .02, z - .62), (c - .2, hi + .05, z - .56), 'cold', 0)
        k.area(((a + c) / 2, hi - .01, z - .6), (0, -.8, 1), c - a - .4, .06, 0xe8f0ff, 7)


def props(k):
    """Yellow props that lean out under the gallery, a black chevron on each, a lamp at its foot."""
    for x, z in PLAN['pillars']:
        s = -1 if x < -8.5 else 1
        y = DECK if z > -16.4 else 0
        foot, top = (x, y, z), (x + s * .34, UP - .3, z)
        k.bar(foot, top, .46, .34, 'mustard', up=(0, 0, 1), cut=.045)
        k.box((x - .38, y - .02, z - .36), (x + .38, y + .16, z + .36), 'dark', .04)
        k.box((x + s * .34 - .4, UP - .5, z - .4), (x + s * .34 + .4, UP - .27, z + .4), 'dark', .04)
        k.marks(foot, top, .46, .34, (1.35, 1.78))
        k.box((x - s * .62 - .12, y, z - .12), (x - s * .62 + .12, y + .08, z + .12), 'dark', .02)
        k.box((x - s * .62 - .08, y + .08, z - .08), (x - s * .62 + .08, y + .1, z + .08), 'warm', 0)
        k.spot((x - s * .62, y + .14, z), (x + s * .2, y + 2.6, z), WARM, 7, angle=60, soft=.8, air=0, radius=.05)
    # Two long yellow cloths before the raised floor.
    for x, m in ((SX0 + 2.2, 'Т'), (SX1 - 2.2, 'С')):
        w = k.side([0, 0, 0, 0, 1, -17.6], '+z')
        k.banner(w, x, UP - .45, .95, 2.35, .0, m, 'mustard')
        k.banner(k.side([0, 0, 0, 0, 1, -17.6], '-z'), x, UP - .45, .95, 2.35, -.02, m, 'mustard')


def counter(k):
    """The counter: dark fields in a yellow frame, a lit foot, a till, a glass with small things; the goods of the day on it."""
    x0, y0, z0, x1, y1, z1 = PLAN['counter']
    w, D = k.pane([x0, y0, z0, x1, y1, z1], '-z')
    w.box(x0, x1, .14, y1 - .06, .05, D, 'slate', .03)
    w.box(x0 + .05, x1 - .05, 0, .16, .12, D - .05, 'dark', .01)
    w.box(x0 + .05, x1 - .05, .12, .145, .07, .1, 'cold', 0)
    w.box(x0 - .06, x1 + .06, y1 - .07, y1, -.06, D + .04, 'steel', .02)
    w.box(x0 - .06, x1 + .06, y1 - .10, y1 - .06, -.07, .0, 'mustard', .01)
    n = 4
    for i in range(n):
        a, c = x0 + (x1 - x0) * i / n + .06, x0 + (x1 - x0) * (i + 1) / n - .06
        if i in (1, 2):
            # A glass front with boxes behind it.
            w.box(a, c, .24, y1 - .16, .02, .06, 'dark', .015)
            w.box(a + .06, c - .06, .30, y1 - .22, .012, .04, 'soot', 0)
            for y in (.32, .62):
                for j in range(6):
                    t = a + .14 + j * (c - a - .28) / 5
                    w.box(t - .07, t + .07, y, y + .10 + .05 * ((i + j) % 3), -.0, .03, ('mustard', 'pale', 'rust', 'teal', 'ink', 'sand')[(i * 2 + j) % 6], .008)
        else:
            w.box(a, c, .24, y1 - .16, .015, .07, 'wall', .03)
            k.hatch(w, a + .12, c - .12, .70, .84, 'mustard', .24, .011)
    # The till, a screen toward the clerk, a mat with a helmet.
    t = x0 + 1.15
    w.box(t - .28, t + .28, y1, y1 + .10, .18, .62, 'dark', .02)
    w.box(t - .24, t + .24, y1 + .16, y1 + .50, .40, .44, 'soot', .015)
    w.box(t - .20, t + .20, y1 + .20, y1 + .46, .435, .45, 'cyan', 0)
    w.box(t - .03, t + .03, y1 + .08, y1 + .2, .40, .44, 'dark', 0)
    x, _, z = w.p(x1 - 1.0, 0, .38)
    k.box((x - .32, y1, z - .26), (x + .32, y1 + .02, z + .26), 'soot', .005)
    k.ball((x, y1 + .20, z), (.15, .165, .155), 'mustard', n=18)
    k.ball((x, y1 + .195, z - .036), (.126, .11, .136), 'black', n=18)
    k.tube((x, y1 + .02, z), (x, y1 + .07, z), .12, 'dark', n=16)
    k.goods(w, x0 + 1.9, x1 - 1.6, (y1 + .01,), .25, .62, ('rust', 'pale', 'mustard', 'teal'), (.14, .30), (.08, .18), (.10, .26))


def stands(k):
    """Three work suits on round stands: the yellow one in the middle is the shop's pride."""
    paint = (('pale', 'rust'), ('mustard', 'dark'), ('teal', 'mustard'))
    for (x, z, r), (m, t) in zip(PLAN['pedestals'], paint):
        big = r > .7
        h = .34 if big else .20
        k.tube((x, DECK, z), (x, DECK + h * .45, z), r, 'dark', n=32)
        k.tube((x, DECK + h * .45, z), (x, DECK + h * .62, z), r * .93, 'cold', n=32, caps=False)
        k.tube((x, DECK + h * .62, z), (x, DECK + h, z), r * .97, 'slate', n=32)
        k.tube((x, DECK + h, z), (x, DECK + h + .012, z), r * .80, 'steel', n=32)
        k.suit(x, DECK + h + .012, z, .18 if x < -9 else -.18 if x > -8 else 0, m, t)
    x, z, r = PLAN['pedestals'][1]
    # A ring of thin posts round the middle one.
    for i in range(6):
        a = math.pi * (i + .5) / 3
        px, pz = x + math.cos(a) * (r + .05), z + math.sin(a) * (r + .05)
        k.tube((px, DECK, pz), (px, DECK + .62, pz), .018, 'steel', n=8)
        b = math.pi * (i + 1.5) / 3
        k.cable((px, DECK + .6, pz), (x + math.cos(b) * (r + .05), DECK + .6, z + math.sin(b) * (r + .05)), .06, .012, 'sand', 5)


def furniture(k):
    for t in HUB['things']:
        b = t['box']
        x, z = (b[0] + b[3]) / 2, (b[2] + b[5]) / 2
        if not (X0 <= x <= X1 and Z0 <= z <= Z1):
            continue
        if t['type'] == 'vending':
            k.machine(b, t['face'], 'rust', 'cold')
        else:
            k.thing(t)


def main():
    k = City('market', 31, HUB['rooms'], glow={'signal': 9, 'amber': 11})
    k.room('pass2', DENS, eyes=way())
    b = [X0, 0, Z0, X1, TOP, Z1]
    floor(k)
    main_pipe(k)
    ceiling(k)
    north(k, b)
    south(k, b)
    ends(k, b)
    furniture(k)
    lamps(k)
    shop(k)
    stuff = [t['box'] for t in HUB['things']] + PLAN['solid']
    free = lambda x, z, y=1: not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[1] <= y < t[4] for t in stuff)  # noqa: E731
    for x, y, z in grid([X0, 0, Z0 + .5, X1, 0, Z1 - .4], 1.9, (1.15,), .5) + grid([SX0, 0, SZ0, SX1, 0, -17.6], 1.9, (1.15,), .5):
        if free(x, z):
            k.probe((x, y, z))
    for x, y, z in grid([SX0, 0, -16.2, SX1, 0, SZ1], 1.9, (1.15,), .5):
        if free(x, z, 1.2):
            k.probe((x, y + DECK, z))
    for p in [(SX0 + 1.0, UP + 1.15, z) for z in (-20, -17, -14)] + [(SX1 - 1.0, UP + 1.15, z) for z in (-20, -17, -14)] + [(-10, UP + 1.15, SZ1 - 1), (-7, UP + 1.15, SZ1 - 1), (-6.5, 1.15, -29.2), (-15, 1.15, -29.2)]:
        k.probe(p)
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (2048, 1024), 'nocull': (2048, 1024)}.get(MODE, (2048, 2048)))
    # What only shades: the port round them.
    blocks = [[X0 - 1, TOP + .3, Z0 - 6, X1 + 2, 12, Z1 + 14], [X0 - 1, -3, Z0 - 6, X1 + 1, -.7, Z1 + 14], [X0, -1, Z0 - 6, X1 + 1, 12, Z0 - 2.6]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.05, .045, .04), sun=0)
    k.write(HERE)


main()
