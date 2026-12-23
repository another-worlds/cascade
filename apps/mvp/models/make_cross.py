"""«Развилка»: the node where the street, the terminal and the way to the hangars meet (city stage 3, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_cross.py -- [grey|draft|final|nocull]

One room, one light: a fan as wide as a room turns high over a grate, green
daylight falls through its blades. The cooling main of the street comes in
overhead and ends in the wall; under it hangs the lit board with every way of
the port, as at the Metro Center of Lorville (ПВ-050). Beside it the portal of
«Терминал 1» with its name in letters a metre high.

The open air is cut in hub.json (cross), what stops the body besides is in
cross.json; both make the colliders too (tools/gen-places.mjs).
Writes cross_parts.bin, cross_parts.json and cross_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import AMBER, WARM, City, grid  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'cross.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in HUB['rooms']}
X0, _, Z0, X1, _, Z1 = R['cross']['box']
TOP = 8.6                        # the ceiling hangs higher than the body's air
P2 = (-27.75, -22.25, 6.0)       # the street's yellow frame (make_market.py)
G0, G1 = PLAN['gate']['z']
GT = PLAN['gate']['top']
S0, S1, ST = R['service']['box'][0], R['service']['box'][3], R['service']['box'][4]
(FX, FY, FZ), FR = PLAN['fan']['at'], PLAN['fan']['r']
PY, PZ, PR = 4.62, -26.35, 1.2   # the cooling main, as in make_market.py
GAL = 3.95                       # the gallery over the way to the hangars
TEAL = 0x86e0d0
DENS = 22


def eyes():
    out = grid([X0, 0, Z0, X1, 0, Z1], 1.8, (1.65, .9), .6)
    out += [(x, 1.65, z) for x in (-24.5, -21, -16) for z in (-26.6, -25, -23.4)]
    out += [(x, 1.65, z) for x in (-35.5, -39, -46) for z in (-19.4, -16.5, -13.2)]
    return out + [(x, 1.65, z) for x in (-32.2, -30.4) for z in (-8.5, -5, 0)]


def floor(k):
    """Dark plates; under the fan a wide grate over a lit pit; the yellow lead turns to the terminal."""
    x0, z0, x1, z1 = PLAN['grate']
    k.dens = 32
    for a, b in (((X0, -.5, Z0), (x0, -.07, Z1)), ((x1, -.5, Z0), (X1 + .05, -.07, Z1)), ((x0, -.5, Z0), (x1, -.07, z0)), ((x0, -.5, z1), (x1, -.07, Z1))):
        k.box(a, b, 'soot', 0, dens=2)
    xs, zs = [X0, -32.4, x0 - .22, -29.1, x1 + .22, X1], [Z0, -28.0, -26.2, -24.0, z0 - .22, -20.0, z1 + .22, -15.7, -13.2, -11.6, Z1]
    k.plates(xs, zs, skip=[(x0 - .22, z0 - .22, x1 + .22, z1 + .22)])
    # The rim in black and yellow, the grate in fields, the pit with its pipes and a green light.
    for a, b in (((x0 - .21, -.06, z0 - .21), (x1 + .21, .004, z0)), ((x0 - .21, -.06, z1), (x1 + .21, .004, z1 + .21)), ((x0 - .21, -.06, z0), (x0, .004, z1)), ((x1, -.06, z0), (x1 + .21, .004, z1))):
        k.box(a, b, 'hazard', 0)
    k.grating(x0, z0, x1, z1, 0, 'slate', 'x', pitch=.12, wide=.022, deep=.05, rib=.6)
    for i in range(4):
        k.box((x0 + (x1 - x0) * i / 3 - .03, -.14, z0), (x0 + (x1 - x0) * i / 3 + .03, -.004, z1), 'dark', 0)
        k.box((x0, -.14, z0 + (z1 - z0) * i / 3 - .03), (x1, -.004, z0 + (z1 - z0) * i / 3 + .03), 'dark', 0)
    k.box((x0 - .1, -1.7, z0 - .1), (x1 + .1, -1.6, z1 + .1), 'dark', 0)
    for a, b in (((x0 - .1, -1.6, z0 - .1), (x0, -.06, z1 + .1)), ((x1, -1.6, z0 - .1), (x1 + .1, -.06, z1 + .1)), ((x0, -1.6, z0 - .1), (x1, -.06, z0)), ((x0, -1.6, z1), (x1, -.06, z1 + .1))):
        k.box(a, b, 'slate', 0)
    for z, r, m in ((z0 + .75, .34, 'rust'), (z0 + 1.55, .18, 'pale'), (z1 - .95, .30, 'mustard')):
        k.tube((x0, -1.05, z), (x1, -1.05, z), r, m, n=22, caps=False)
        for x in (x0 + .8, x0 + 2.2, x1 - .5):
            k.tube((x - .05, -1.05, z), (x + .05, -1.05, z), r * 1.14, 'dark', n=22)
    for x in (x0 + .05, x1 - .05):
        k.box((x - .03, -.62, z0 + .3), (x + .03, -.56, z1 - .3), 'cyan', 0)
    k.area(((x0 + x1) / 2, -.30, (z0 + z1) / 2), (0, -1, 0), 3.2, 3.2, TEAL, 46)
    k.area(((x0 + x1) / 2, -1.5, (z0 + z1) / 2), (0, 1, 0), 2.6, 2.6, TEAL, 12)
    # Paint: the yellow lead goes in from the street, turns south, turns into the terminal.
    k.dens = 38
    n, w, e, s = (k.ground(0, u) for u in ('-z', '-x', '+x', '+z'))
    g = .014
    for a, b in ((X1, -27.08), (-27.08, -29.1), (-29.1, -31.12), (-31.12, -31.72)):
        k.stripe(n, min(a, b) + g, max(a, b) - g, 24.88, 25.12, 'mustard')
    for a, b in ((-24.88, -24.0), (-24.0, -22.02), (-22.02, -20.0), (-20.0, -17.98), (-17.98, -16.62)):
        k.stripe(n, -31.72, -31.48, -b + g, -a - g, 'mustard')
    k.stripe(n, X0 + g, -31.72, 16.38, 16.62, 'mustard')
    k.stripe(n, -31.72, -31.48, 16.38, 16.62 + g, 'mustard')
    # Who comes from the street, from the terminal, to the hangars.
    k.word(w, 23.05, 26.75, .85, 'Т1', wide=.95, at='middle')
    k.chevron(w, 23.05, 28.35, .5, way=-2)
    k.word(s, 32.9, -19.4, .46, 'ТЕРМИНАЛ', wide=.55, at='middle')
    k.chevron(s, 32.9, -18.3, .36, way=2)
    k.word(e, -14.1, -33.2, .46, 'ДВОР 7', wide=.8, at='middle')
    k.chevron(e, -14.1, -32.45, .34, way=-2)
    k.word(s, 31.25, -13.1, .5, 'АНГАРЫ', wide=.8, at='middle')
    k.chevron(s, 31.25, -12.1, .4)
    k.hatch(w, 21.9, 27.3, 33.45, 33.75, 'ink', .36)
    k.dens = DENS


def main_pipe(k):
    """The cooling main comes out of the street and ends in the west wall; the red wheel shuts it."""
    k.tube((X1 - .35, PY, PZ), (X0 + .1, PY, PZ), PR, 'rust', n=36, caps=False, dens=13)
    for x in (-28.4, -31.2):
        k.tube((x - .10, PY, PZ), (x + .10, PY, PZ), PR * 1.075, 'dark', n=36)
        k.tube((x - .02, PY, PZ), (x + .02, PY, PZ), PR * 1.10, 'steel', n=36)
    x = -29.8
    k.tube((x - .16, PY, PZ), (x + .16, PY, PZ), PR * 1.05, 'mustard', n=36)
    for s in (-1, 1):
        k.bar((x, PY + PR * .42, PZ + s * PR * .96), (x, 7.7, PZ + s * PR * 1.3), .22, .14, 'mustard', up=(0, 0, 1), cut=.02)
        k.tube((x + s * .17, PY, PZ), (x + s * .19, PY, PZ), PR * 1.09, 'dark', n=36)
    # The flange on the wall and its bolts.
    k.tube((X0 - .1, PY, PZ), (X0 + .16, PY, PZ), PR * 1.36, 'dark', n=40)
    k.tube((X0 + .16, PY, PZ), (X0 + .24, PY, PZ), PR * 1.24, 'mustard', n=40)
    for i in range(16):
        t = math.tau * (i + .5) / 16
        k.tube((X0 + .1, PY + math.cos(t) * PR * 1.3, PZ + math.sin(t) * PR * 1.3), (X0 + .21, PY + math.cos(t) * PR * 1.3, PZ + math.sin(t) * PR * 1.3), .05, 'steel', n=8)
    # The riser in the corner (the plan's pillar): a valve as big as a man on it.
    b = next(t['box'] for t in HUB['things'] if t['type'] == 'pillar')
    cx, cz = (b[0] + b[3]) / 2, (b[2] + b[5]) / 2
    k.box((b[0], 0, b[2]), (b[3], .34, b[5]), 'dark', .05)
    k.box((b[0] - .01, .24, b[2] - .01), (b[3] + .01, .30, b[5] + .01), 'mustard', .01)
    k.tube((cx, .3, cz), (cx, PY, cz), .52, 'rust', n=30, caps=False)
    k.ball((cx, PY, cz), (.54, .54, .54), 'rust', n=24)
    k.tube((cx, PY, cz), (cx, PY, PZ - PR * .8), .52, 'rust', n=30, caps=False)
    for y in (.55, 2.35, 3.55):
        k.tube((cx, y - .06, cz), (cx, y + .06, cz), .60, 'dark', n=30)
        k.tube((cx, y - .015, cz), (cx, y + .015, cz), .62, 'steel', n=30)
    k.box((cx - .3, 1.0, cz - .62), (cx + .62, 2.0, cz + .62), 'dark', .10)
    k.tube((cx + .6, 1.5, cz), (cx + .88, 1.5, cz), .10, 'steel', n=16)
    k.wheel((cx + .86, 1.5, cz), 'x', .46, .08, 'mustard', 6, 22)
    k.box((cx + .625, 1.72, cz + .22), (cx + .635, 1.92, cz + .52), 'ink', 0)
    k.box((cx + .625, 1.08, cz - .5), (cx + .635, 1.26, cz + .5), 'hazard', 0)


def west(k, b):
    """The board of all ways, the canopy with its lamps; the portal of the terminal and its name."""
    w = k.side(b, '-x')
    w.box(Z0 - .3, G0 - .6, -.1, TOP + .1, .5, .6, 'soot', 0, dens=4)
    w.box(G0 - .6, G1 + .6, GT + .5, TOP + .1, .5, .6, 'soot', 0, dens=4)
    w.box(G1 + .6, Z1 + .3, -.1, TOP + .1, .5, .6, 'soot', 0, dens=4)
    c = -24.6
    k.cladding(w, Z0, -27.1, .1, 3.3, 2, [.6, 2.6], ('dark', 'dark', 'slate', 'wall'), .06, .3)
    k.cladding(w, -27.1, -22.1, .1, .92, 4, 1, ('slate', 'wall'), .02, .3)
    w.box(-27.1, -22.1, .92, 3.3, .1, .3, 'dark', 0)
    k.board(w, c, 1.78, 4.6, 1.6, 'ВСЕ ПУТИ', 'c-lines', sub='СУДА|ПЛОЩАДКИ 1-9;ГРУЗ|АНГАРЫ А1 А2', d=-.12, arrow='<', note='ТЕРМИНАЛ 1 · 20 М', spill=(0xffc244, 34))
    k.board(w, c, 2.94, 4.6, .5, 'УЗЕЛ 3', 'c-led', sub='ВОЗДУХ~НОРМА|ДАВЛЕНИЕ~НОРМА', d=-.10, spill=(0xff5a22, 7))
    # Posts beside it, the canopy of mesh on brackets.
    for t in (-27.25, -21.95):
        w.box(t - .15, t + .15, 0, 3.36, -.3, .3, 'dark', .04)
        w.box(t - .16, t + .16, 0, 1.0, -.31, -.2, 'hazard', .01)
        w.box(t - .02, t + .02, 1.3, 2.8, -.325, -.29, 'signal', 0)
    y = 3.34
    for q in (0, -1.35):
        w.box(-27.4, -21.8, y - .06, y + .08, q - .05, q + .07, 'dark', .02)
    w.box(-27.4, -21.8, y + .06, y + .10, -1.43, -1.38, 'mustard', .008)
    for i in range(6):
        t = -27.36 + 5.52 * i / 5
        w.box(t - .04, t + .04, y - .05, y + .06, -1.35, .1, 'dark', .01)
        if i < 5:
            w.box(t + .06, t + 1.05, y, y + .01, -1.3, .0, 'grate', 0)
    w.box(-27.0, -22.2, y - .09, y - .06, -1.30, -1.22, 'cold', 0)
    k.area(w.p(c, y - .12, -1.2), (-.7, -1, 0), 4.6, .1, 0xd9ecff, 14)
    for t in (-27.25, -21.95):
        k.bar(w.p(t, 2.5, -.25), w.p(t, y - .04, -1.25), .09, .11, 'dark', cut=.015)
    # Over it, round the main: calm fields, a louvre.
    k.cladding(w, Z0, PZ - PR * 1.45, 3.4, 5.9, 1, 1, 'slate', .06, .3)
    k.cladding(w, PZ + PR * 1.45, G0 - .7, 3.5, 5.9, [1, 1.3], 1, ('wall', 'slate'), .06, .3)
    k.cladding(w, Z0, -23.9, 6.35, TOP - .1, [1, 1.4], 1, ('slate', 'dark'), .06, .3, cut=.05)
    k.louvre(w, -23.8, G0 - .8, 6.3, TOP - .3, .06, .3, rim='slate')
    # The portal.
    k.gate(w, G0, G1, GT, corner=1.25, jamb=.6, d0=-.28, d1=.4, lit='warm')
    m = (G0 + G1) / 2
    k.cladding(w, G0 - .6, G1 + .6, GT + .66, TOP - .1, [1, 3.6, 3.6, 1], [1.75, 1.0], ('dark', 'slate', 'slate', 'dark', 'wall', 'wall', 'wall', 'wall'), .06, .3, cut=.04)
    k.word(w, m, 5.68, 1.05, 'ТЕРМИНАЛ 1', 'ink', -.18, deep=.10, wide=.92, dens=30)
    for y in (5.86, 6.52):
        w.box(G0 + .55, G1 - .55, y - .025, y + .025, -.17, -.12, 'dark', .008)
    for i in range(6):
        t = G0 + .7 + (G1 - G0 - 1.4) * i / 5
        w.box(t - .025, t + .025, 5.6, 6.62, -.13, -.08, 'dark', .008)
        w.box(t - .025, t + .025, 6.40, 6.46, -.1, .1, 'dark', 0)
    k.area(w.p(m, GT + .35, -1.25), (-.75, 1, 0), 7.6, .2, 0xffe2ba, 46)
    k.area(w.p(m, GT + .75, -.02), (.0, 1, 0), 7.6, .08, 0xffb060, 8)
    k.hatch(w, G0 + 1.5, G1 - 1.5, GT + .12, GT + .42, 'mustard', .42, -.30)
    k.cladding(w, G1 + .75, Z1, .1, GT + .6, 1, [.6, 4], ('dark', 'slate'), .04, .3)
    return w


def north(k, b):
    """Behind the valve the intake of the air works; the lit board of the way home."""
    w = k.side(b, '-z')
    w.box(X0 - .3, X1 + .3, -.1, TOP + .1, .8, .9, 'soot', 0, dens=4)
    a, c = X0 + .25, -30.7
    k.louvre(w, a, c, .5, 5.6, .16, .5, pitch=.34, tilt=.75, rim='dark')
    w.box(a, c, .1, .5, .05, .5, 'dark', .03)
    for t in (a, c):
        w.box(t - .1, t + .1, 0, 6.1, -.08, .6, 'mustard', .02)
    w.box(a - .1, c + .1, 5.6, 5.8, -.10, .5, 'mustard', .02)
    k.hatch(w, a + .1, c - .1, .16, .42, 'mustard', .4, .046)
    k.number(w, (a + c) / 2, 5.95, 1.7, '3', 'ink', .056, dens=40)
    k.cladding(w, a, c, 5.86, TOP - .1, 1, 1, 'slate', .06, .3)
    w.box(-30.42, -30.1, 0, TOP, -.12, .5, 'dark', .04)
    w.box(-30.30, -30.22, 1.2, 2.6, -.14, -.1, 'signal', 0)
    k.cladding(w, -30.05, X1, .1, 3.4, [1, 1.6, 1], [.7, 2.7], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), .06, .3)
    k.board(w, -28.02, 1.9, 2.9, 1.35, 'ДВОР 7', 'c-board', sub='ЖИЛОЙ БЛОК · МАГАЗИН', d=-.06, arrow='>', note='90 М', spill=(0xffb43c, 15))
    k.lampline(w, -29.4, -26.7, 3.0, 'warm', -.06, .04)
    k.cladding(w, -30.05, X1, 3.45, TOP - .1, [1.4, 1], [1.7, 1], ('wall', 'slate', 'slate', 'dark'), .06, .3, cut=.05)
    run = [(.09, 'steel'), (.09, 'steel'), (.14, 'rust')]
    k.mains(w, -30.05, X1, 6.4, run, d=-.12, step=1.9)
    return w


def east(k, b):
    """Round the street's frame dark fields and the number of the passage; transformers behind a mesh; a door, posters."""
    w = k.side(b, '+x')
    a, c, top = P2
    w.box(Z0 - .3, a - .4, -.1, TOP + .1, .3, .4, 'soot', 0, dens=4)
    w.box(a - .4, c + .4, top + .3, TOP + .1, .3, .4, 'soot', 0, dens=4)
    k.cladding(w, Z0, a - .42, .1, TOP - .1, 1, [.6, 2.8, 2.6, 2.2], ('dark', 'slate', 'wall', 'slate'), -.02, .3)
    k.cladding(w, a - .4, c + .4, top + .44, TOP - .1, [1, 2, 1], 1, ('slate', 'dark', 'slate'), -.02, .3, cut=.05)
    k.word(w, (a + c) / 2, 6.95, .78, 'ПРОХОД 2', 'ink', -.026, wide=.8, dens=34)
    k.gate(w, a, c, top, corner=.85, jamb=.4, d0=-.24, d1=.02, lip='mustard', lit=None)
    # Pipes from the floor into the dark.
    for j, (r, m) in enumerate(((.16, 'rust'), (.09, 'steel'), (.09, 'steel'))):
        t = -21.62 + j * .30
        w.tube((t, 0, -.04), (t, TOP, -.04), r, m, n=18, caps=False)
        for y in (.5, 2.2, 3.6, 5.4):
            w.tube((t, y - .05, -.04), (t, y + .05, -.04), r * 1.16 + .01, 'dark', n=18)
    transformers(k, w, -20.7, -16.7)
    w.box(-16.55, -16.2, 0, TOP, -.14, .4, 'dark', .04)
    w.box(-16.42, -16.33, 1.2, 2.6, -.16, -.12, 'signal', 0)
    # A door of the works and what is beside it.
    k.cladding(w, -16.2, Z1, 2.55, GAL - .22, 3, 1, ('slate', 'wall', 'slate'), .04, .3)
    k.door(w, -15.95, -14.55, 0, 2.1, 'mustard', 'amber', .04)
    k.board(w, -15.25, 2.86, 2.2, .34, 'ЩИТОВАЯ 3', 'c-name', d=-.08)
    k.cladding(w, -14.1, Z1, .1, 2.5, [1, 1.2, 1], [.6, 1.8], ('dark', 'dark', 'dark', 'wall', 'slate', 'wall'), .04, .3)
    k.board(w, -12.55, 1.72, 1.2, 1.75, 'СМЕНА 2', 'c-poster', sub='ДОКИ · КРАНЫ', d=-.06, tag='crane', spill=(0xffa850, 6))
    # Over the gallery.
    k.cladding(w, -20.7, Z1, 5.95, TOP - .1, [1.6, 1, 1.4, 1.2], 1, ('wall', 'slate', 'dark', 'slate'), .04, .3, cut=.05)
    k.cladding(w, -16.2, -13.4, GAL, 5.9, 2, 1, ('slate', 'wall'), .04, .3)
    k.door(w, -13.1, -11.8, GAL, 2.05, 'rust', 'cold', .04)
    k.cladding(w, -11.4, Z1, GAL, 5.9, 1, 1, 'slate', .04, .3)
    return w


def transformers(k, w, a, c):
    """Three transformers with fins and glass on top hum behind a mesh in a cold green light."""
    deep, hi = 1.9, 3.7
    w.box(a, c, .0, .12, .0, deep, 'plate', 0)
    w.box(a, c, hi, hi + .1, .1, deep, 'dark', 0)
    w.box(a, c, 0, hi, deep, deep + .1, 'slate', 0)
    for t in (a - .06, c):
        w.box(t, t + .06, 0, hi, .1, deep, 'slate', 0)
    w.box(a, c, hi, 5.9, .04, .3, 'slate', .03)
    k.louvre(w, a + .15, c - .15, 4.1, 5.7, .0, .2, rim='dark')
    n = 3
    for i in range(n):
        t = a + (c - a) * (i + .5) / n
        w.box(t - .46, t + .46, .22, 1.75, .75, 1.65, 'teal', .05)
        w.box(t - .52, t + .52, .12, .24, .7, 1.7, 'dark', .02)
        for j in range(8):
            u = t - .42 + j * .12
            w.box(u - .02, u + .02, .36, 1.6, .56, .78, 'teal', .004)
        w.box(t - .5, t + .5, 1.72, 1.82, .7, 1.7, 'dark', .02)
        for j in (-1, 0, 1):
            u = t + j * .27
            for m in range(4):
                w.tube((u, 1.82 + m * .11, 1.15), (u, 1.90 + m * .11, 1.15), .085 - .010 * m, 'pale', n=14)
            w.tube((u, 2.2, 1.15), (u, 2.42, 1.15), .02, 'mustard', n=8)
            p, q = w.p(u, 2.42, 1.15), w.p(u + .1 * j, hi, 1.5)
            k.cable(p, q, .10, .022, 'rubber', 5)
        k.number(w, t, .62, .62, str(i + 1), 'ink', .552, dens=60)
    k.netting(w, a + .03, c - .03, .3, 3.3, .06, 3, 'grate', 'dark')
    w.box(a, c, 0, .3, -.06, .2, 'dark', .02)
    w.box(a, c, 3.28, hi, -.06, .2, 'dark', .03)
    k.hatch(w, a + .1, c - .1, .06, .24, 'mustard', .36, -.064)
    k.board(w, (a + c) / 2, 3.48, 2.8, .28, 'ВЫСОКОЕ НАПРЯЖЕНИЕ', 'c-name', d=-.10)
    w.box(a + .3, c - .3, hi - .08, hi - .04, .5, .6, 'cyan', 0)
    k.area(w.p((a + c) / 2, hi - .12, .6), (.2, -1, 0), c - a - .5, .15, 0x8af0dc, 60)
    k.area(w.p((a + c) / 2, 1.8, .0), (-1, -.3, 0), c - a - .5, 2.2, 0x74dcc8, 15)


def south(k, b):
    """The way to the hangars under a gallery; the wall beside it."""
    w = k.side(b, '+z')
    w.box(X0 - .3, S0 - .4, -.1, TOP + .1, .3, .4, 'soot', 0, dens=4)
    w.box(S1 + .4, X1 + .3, -.1, TOP + .1, .3, .4, 'soot', 0, dens=4)
    w.box(S0 - .4, S1 + .4, ST + .1, TOP + .1, .3, .4, 'soot', 0, dens=4)
    k.gate(w, S0, S1, ST - .05, corner=.62, jamb=.42, d0=-.2, d1=.3, lit='warm')
    k.board(w, (S0 + S1) / 2, 3.62, 3.2, .40, 'АНГАРЫ А1 · А2', 'c-name', d=-.14, arrow='^', spill=(0xffb43c, 7))
    k.cladding(w, S1 + .45, X1, .1, GAL - .25, [1.6, 1], [.6, 1.7, 1.1], ('dark', 'dark', 'slate', 'wall', 'wall', 'slate'), -.02, .3)
    k.cladding(w, X0, S0 - .45, .1, GAL - .25, 1, [.6, 2.8], ('dark', 'slate'), -.02, .3)
    k.cladding(w, X0, X1, GAL, TOP - .1, [1, 1.5, 1.5, 1.2], [1.95, 2.6], ('slate', 'wall', 'slate', 'wall', 'dark', 'slate', 'wall', 'slate'), .04, .3, cut=.04)
    k.lampline(w, X0 + 1.0, X0 + 4.6, 5.55, 'signal', -.01, .05)
    # The gallery: along this wall and round the corner to the door over the crates.
    y = GAL
    for x0, z0, x1, z1 in ((X0, Z1 - 1.35, X1, Z1), (X1 - 1.35, -13.5, X1, Z1 - 1.35)):
        k.box((x0, y - .03, z0), (x1, y, z1), 'grate', 0)
    k.box((X0, y - .24, Z1 - 1.42), (X1 - 1.35, y + .06, Z1 - 1.30), 'dark', .03)
    k.box((X1 - 1.42, y - .24, -13.5), (X1 - 1.30, y + .06, Z1 - 1.30), 'dark', .03)
    k.box((X1 - 1.42, y - .24, -13.56), (X1, y + .06, -13.44), 'dark', .03)
    f = k.side([0, 0, 0, 0, 1, Z1 - 1.421], '+z')
    k.hatch(f, X0 + .1, X1 - 1.5, y - .2, y + .02, 'mustard', .4, -.004)
    for x in np.arange(X0 + .9, X1, 1.75):
        k.bar((x, y - .1, Z1), (x, y - .1, Z1 - 1.35), .08, .12, 'dark', cut=.012)
    z = Z1 - 1.36
    k.rail((X0 + .05, y, z), (X1 - 1.36, y, z), 'bars', step=1.5)
    k.rail((X1 - 1.36, y, z), (X1 - 1.36, y, -13.48), 'bars', step=1.5)
    k.rail((X1 - 1.36, y, -13.48), (X1 - .02, y, -13.48), 'bars', step=1.3)
    k.box((X0 + .4, y - .28, Z1 - .75), (X1 - .4, y - .25, Z1 - .68), 'cold', 0)
    k.area(((X0 + X1) / 2, y - .32, Z1 - .7), (0, -1, -.5), 7, .1, 0xd9ecff, 9)
    return w


def ceiling(k):
    """High and dark: beams, two rails with a hoist, cables; the ring of the fan under a lit well."""
    k.box((X0 - .3, TOP, Z0 - .3), (X1 + .3, TOP + .2, FZ - FR - .3), 'soot', 0, dens=4)
    k.box((X0 - .3, TOP, FZ + FR + .3), (X1 + .3, TOP + .2, Z1 + .3), 'soot', 0, dens=4)
    k.box((X0 - .3, TOP, FZ - FR - .3), (FX - FR - .3, TOP + .2, FZ + FR + .3), 'soot', 0, dens=4)
    k.box((FX + FR + .3, TOP, FZ - FR - .3), (X1 + .3, TOP + .2, FZ + FR + .3), 'soot', 0, dens=4)
    for z in (-28.6, -24.0, -16.2, -12.4):
        k.ibeam((X0, TOP - .3, z), (X1, TOP - .3, z), .32, .52, 'dark')
    for x in (X0 + .75, X1 - .55):
        k.ibeam((x, 7.42, Z0), (x, 7.42, Z1), .28, .42, 'mustard', edge='sand')
    # The hoist between them, over the gallery's end: a trolley, a hook.
    z = -14.2
    k.box((X0 + .6, 7.62, z - .5), (X1 - .4, 7.95, z - .2), 'mustard', .03)
    k.box((X0 + .6, 7.62, z + .2), (X1 - .4, 7.95, z + .5), 'mustard', .03)
    k.box((-31.2, 7.45, z - .62), (-30.0, 8.15, z + .62), 'dark', .06)
    k.hatch(k.side([-29.999, 0, 0, -29.999, 1, 0], '-x'), z - .5, z + .5, 7.55, 7.85, 'mustard', .3)
    for x in (-30.75, -30.45):
        k.tube((x, 7.45, z), (x, 6.25, z), .018, 'steel', n=6, caps=False)
    k.box((-30.82, 5.95, z - .14), (-30.38, 6.28, z + .14), 'mustard', .05)
    k.tube((-30.6, 5.95, z), (-30.6, 5.75, z), .05, 'dark', n=10)
    for i in range(7):
        a, b = math.pi * (.5 - i / 5.2), math.pi * (.5 - (i + 1) / 5.2)
        k.tube((-30.6 + .15 * math.cos(a), 5.6 + .15 * math.sin(a), z), (-30.6 + .15 * math.cos(b), 5.6 + .15 * math.sin(b), z), .035, 'steel', n=8)
    for z, r, m in ((-22.9, .10, 'steel'), (-22.65, .07, 'rubber'), (-17.2, .12, 'rust')):
        k.tube((X0, TOP - .7, z), (X1, TOP - .7, z), r, m, n=12, caps=False)
    # The ring, its struts, the lit well over it.
    n, lo, hi = 28, FY - .42, TOP + .1
    for i in range(n):
        a, b = math.tau * i / n, math.tau * (i + 1) / n
        p, q = [(FX + math.cos(t) * (FR + .16), FZ + math.sin(t) * (FR + .16)) for t in (a, b)]
        m = math.cos((a + b) / 2), math.sin((a + b) / 2)
        k.bar((p[0], (lo + hi) / 2, p[1]), (q[0], (lo + hi) / 2, q[1]), .16, hi - lo, 'dark', cut=.01, more=.02)
        c = [(FX + math.cos(t) * (FR + .20), FZ + math.sin(t) * (FR + .20)) for t in (a, b)]
        k.bar((c[0][0], lo - .03, c[0][1]), (c[1][0], lo - .03, c[1][1]), .30, .08, 'mustard', cut=.012, more=.03)
        d = [(FX + math.cos(t) * (FR + .1), FZ + math.sin(t) * (FR + .1)) for t in (a, b)]
        k.bar((d[0][0], TOP + .9, d[0][1]), (d[1][0], TOP + .9, d[1][1]), .06, 1.7, 'pale', cut=0, more=.02)
        del m
    k.box((FX - FR - .4, TOP + 1.7, FZ - FR - .4), (FX + FR + .4, TOP + 1.75, FZ + FR + .4), 'cold', 0, dens=2)
    for a in (math.pi / 4, 3 * math.pi / 4):
        c, s = math.cos(a) * (FR + .1), math.sin(a) * (FR + .1)
        k.bar((FX - c, lo - .06, FZ - s), (FX + c, lo - .06, FZ + s), .16, .12, 'dark', cut=.02)
    k.tube((FX, lo - .2, FZ), (FX, lo + .1, FZ), .34, 'dark', n=24)
    for r in (.9, 1.6):
        for i in range(n):
            a, b = math.tau * i / n, math.tau * (i + 1) / n
            k.tube((FX + math.cos(a) * r, lo - .04, FZ + math.sin(a) * r), (FX + math.cos(b) * r, lo - .04, FZ + math.sin(b) * r), .022, 'steel', n=6, caps=False)


def lamps(k):
    """The fan's green daylight, two warm lamps over the ways, what comes in through the three mouths."""
    d = FY - .75
    k.spot((FX, d, FZ), (FX, 0, FZ), TEAL, 1.30 * math.pi * d * d, angle=43, soft=.30, air=0, radius=.35)
    k.beam([FX - 2.35, 0, FZ - 2.35, FX + 2.35, FY - .5, FZ + 2.35], TEAL, .065, soft=.36, foot=.3, blades=5, speed=-SPEED)
    k.area((FX, FY - .6, FZ), (0, -1, 0), 3.4, 3.4, TEAL, 38)
    k.downlight((-32.3, 5.3, -13.4), 0, AMBER, .95, angle=88, size=.30, stem=2.0)
    k.downlight((-27.4, 5.3, -15.2), 0, AMBER, .8, angle=88, size=.30, stem=2.0)
    k.downlight((-28.4, 5.6, -23.4), 0, WARM, .55, angle=88, size=.30, stem=1.6)
    k.area((X0 - .5, 2.6, (G0 + G1) / 2), (1, -.1, 0), 4.6, 8.2, 0xe8c09a, 28)
    k.area((X1 + .5, 2.8, -25), (-1, -.1, 0), 5.2, 4.6, 0xffc27c, 20)
    k.area(((S0 + S1) / 2, 1.7, Z1 + .5), (0, -.1, -1), 3.2, 2.8, 0xffa860, 9)
    # Grey light over the main and the beams: shapes read by it.
    k.area(((X0 + X1) / 2, TOP - .15, -26.6), (0, -1, 0), 6.5, 3.4, 0x9db4b6, 15)
    k.area(((X0 + X1) / 2, TOP - .15, -13), (0, -1, 0), 6.5, 4.4, 0x9db4b6, 14)
    k.jet((-31.0, 1.0, -28.4), (.9, .9, .5), .05, .42, (.26, .40, .36), 1.8, speed=2.1)
    k.jet((-28.0, -.05, -18.9), (.2, 2.8, .4), .16, .7, (.22, .38, .34), 1.2, speed=1.0)


SPEED = 1.5


def fan(k):
    """Five blades under the well; they turn."""
    k.room('cross_fan', 14)
    g = len(k.rooms) - 1
    n = 5
    for i in range(n):
        t = math.tau * i / n
        c, s = math.cos(t), math.sin(t)
        # Two pieces: broad and flat near the ring, narrow and steep at the hub.
        for r0, r1, wide, tilt in ((.30, 1.05, .62, .55), (1.0, FR - .06, .92, .34)):
            r = (r0 + r1) / 2
            up = (-s * math.sin(tilt), math.cos(tilt), c * math.sin(tilt))
            k.bar((FX + c * r0, FY, FZ + s * r0), (FX + c * r1, FY, FZ + s * r1), wide, .035, 'dark', up=up, cut=.01)
            del r
    k.tube((FX, FY - .24, FZ), (FX, FY + .22, FZ), .36, 'mustard', n=26)
    k.tube((FX, FY - .32, FZ), (FX, FY - .22, FZ), .20, 'dark', n=22)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'spin', 'at': [FX, FY, FZ], 'axis': [0, 1, 0], 'speed': SPEED})


def main():
    k = City('cross', 43, HUB['rooms'], glow={'signal': 9, 'cyan': 5})
    k.room('cross', DENS, eyes=eyes())
    b = [X0, 0, Z0, X1, TOP, Z1]
    floor(k)
    main_pipe(k)
    west(k, b)
    north(k, b)
    east(k, b)
    south(k, b)
    ceiling(k)
    x0, y0, z0, x1, y1, z1 = PLAN['crates']
    k.crate((x0, 0, z0), (x1, .82, z1), 'rust', 'dark')
    k.crate((x0 + .12, .82, z0 + .1), (x1 - .5, y1, z1 - .3), 'slate', 'mustard', .03)
    lamps(k)
    stuff = [t['box'] for t in HUB['things']] + PLAN['solid']
    for x, y, z in grid([X0, 0, Z0, X1, 0, Z1], 1.9, (1.15,), .5):
        if not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[4] > 1 for t in stuff):
            k.probe((x, y, z))
    for x in (-32.5, -30, -27.5):
        k.probe((x, GAL + 1.15, Z1 - .7))
    fan(k)
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (2048, 1024), 'nocull': (2048, 1024)}.get(MODE, (2048, 2048)))
    blocks = [[X0 - 1, TOP + 1.8, Z0 - 1, X1 + 1, 12, Z1 + 1], [X0 - 1, -3, Z0 - 1, X1 + 1, -1.75, Z1 + 1], [X0 - 1, -1, Z0 - 2, X1 + 1, 12, Z0 - .95], [X1 + 2.0, -1, -20.9, X1 + 2.4, 12, Z1 + 1]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.05, .055, .055), sun=0)
    k.write(HERE)


main()
