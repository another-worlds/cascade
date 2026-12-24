"""The flat 7-120, the corridor «Ярус 7» and the lift's car (city stage 7, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_home.py -- [grey|draft|final|nocull]

The first room of the day, after the flats of the L19 block in Lorville
(ПВ-050): a worker's room inside the machine. The north wall leans over one's
head and carries cold lamps on its ribs; under it the kitchen with boxes that
hang from the wall. At the window the bed stands in a yellow cabin with cut
corners. Two fans turn under the ceiling, a suit waits in its lit locker, over
the sofa hang paper posters. The big warm city is behind the glass.

The corridor is the house's (block.py): yellow numbers between their lamps,
ribs with cut corners, the yellow line on the floor that begins at one's own
door and leads to the lift. The lift's car, the leaves of the doors and the
fans are parts of their own: the page moves them (src/lorville.mjs, kit.mjs).

The plan is home.json, the colliders come from it too (tools/gen-places.mjs).
Writes home_parts.bin, home_parts.json and home_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import soft  # noqa: E402
from block import DENS, GOLD, bays, bench, front, into, keep, mask, tub, wash  # noqa: E402
from city import AMBER, City, Plane, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'home.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q['box'] for q in PLAN['rooms']}
T = {t['type']: t['box'] for t in PLAN['things']}
FB, NB, DB, CB, HB, PASS = (R[n] for n in ('flat', 'niche', 'door', 'corridor', 'hall', 'lift_pass'))
X0, _, Z0, X1, H, Z1 = FB
NX, NZ = NB[0], NB[2]
CX0, _, CZ0, CX1, CH, CZ1 = CB
CAR = [66.2, 0, -69.2, 69.4, 2.6, -66.2]  # as LIFT in gen-places.mjs
KN, LEAN = 2.06, .95                      # where the north wall begins to lean, how far it comes out
RIBS = [57.10, 58.78, 60.47, 62.30]       # of the leaning wall
RC = [46.4, 50.8, 55.2, 59.7]             # of the corridor
LEAD_Z, LEAD_X = -67.7, 58.1
CZ = -74.0                                # the front of the bed's cabin
ICE, DAY = 0xdce8f2, 0xf4cf9a
FINE = 1.8 if MODE == 'final' else 1       # the last bake has room for a finer light
FANS = [(59.72, 3.0, -71.95, .56, 2.3), (62.15, 3.06, -72.55, .44, -3.1)]  # x, y, z, r, speed


def strip(k, p, x, y0, y1, d, power=12, color=ICE, mat='cold'):
    """A tube in a tray along a rib."""
    p.box(x - .062, x + .062, y0 - .06, y1 + .06, d, d + .05, 'steel', .010)
    p.box(x - .032, x + .032, y0, y1, d - .022, d + .01, mat, 0)
    k.area(p.p(x, (y0 + y1) / 2, d - .06), p.inward(), .07, y1 - y0, color, power)


def comb(k, x, y, z, h=.21, r=.052, power=1.6, up=.5):
    """A small lamp in a cage: a warm tube between bars."""
    k.tube((x, y, z), (x, y + .022, z), r * 1.25, 'dark', n=16)
    k.tube((x, y + .022, z), (x, y + h - .02, z), r * .74, 'warm', n=14, caps=False)
    k.tube((x, y + h - .02, z), (x, y + h, z), r * 1.2, 'dark', n=16)
    for i in range(9):
        a = math.tau * i / 9
        k.box((x + math.cos(a) * r - .004, y + .02, z + math.sin(a) * r - .004), (x + math.cos(a) * r + .004, y + h - .02, z + math.sin(a) * r + .004), 'dark', 0)
    for i in (1, 2, 3):
        k.tube((x, y + h * i / 4 - .004, z), (x, y + h * i / 4 + .004, z), r * 1.06, 'dark', n=16, caps=False)
    k.spot((x, y + h * .6, z), (x, y - 1, z), 0xffb468, power, angle=175, soft=1, air=.35, radius=.05)
    k.area((x, y + h + .02, z), (0, 1, 0), .1, .1, 0xffb468, power * up)


def upright(k, w, t, y0, y1, wide, mat, step, d):
    """Hatching in a band that stands."""
    k.hatch(Plane(k, w.p(t, 0, 0), w.Y, -w.T, w.D), y0, y1, -wide / 2, wide / 2, mat, step, d)


def paper(k, w, t, y, wide, high, m='ink', d=-.006, lines=3, tilt=0.0):
    """A note: a sheet with a few lines."""
    w.slab((t, y - high / 2), (t + tilt, y + high / 2), wide, d - .002, d + .003, m, 0)
    for i in range(lines):
        w.box(t - wide * .36, t + wide * (.05 + .28 * ((i * 7 + 3) % 5) / 4), y + high * (.24 - i * .2), y + high * (.24 - i * .2) + .009, d - .006, d - .002, 'soot', 0)


def sheet(k, w, t, y, wide, high, tag, text, sub, d=-.014):
    """A paper poster on the wall, held by four bits of tape; the page draws it (style c-sheet)."""
    w.box(t - wide / 2 - .012, t + wide / 2 + .012, y - high / 2 - .012, y + high / 2 + .012, d + .004, d + .012, 'pale', 0)
    k.signs.append({'pos': [round(v, 3) for v in w.p(t, y, d)], 'facing': [round(v, 4) for v in w.inward()], 'w': wide, 'h': high, 'px': 620, 'text': text, 'sub': sub, 'style': 'c-sheet', 'tag': tag})
    for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        q, v = t + a * (wide / 2 - .01), y + b * (high / 2 - .01)
        w.slab((q - .035, v - .03 * a * b), (q + .035, v + .03 * a * b), .035, d - .006, d - .002, 'sand', 0)


# ---------------------------------------------------------------- the flat

def floor(k):
    """Dark plates, an open gutter before the kitchen, a dark channel across, a mat of mesh."""
    k.box((X0 - .8, -.5, NZ - .4), (X1 + .3, -.07, Z1 + .3), 'soot', 0, dens=2)
    k.dens = 36 * FINE
    k.plates([X0, RIBS[1], 60.40], [-73.50, -71.9, Z1])
    k.plates([60.54, 62.3, 64.0, X1], [-73.50, -71.9, Z1])
    k.plates([62.42, 64.0, X1], [-74.02, -73.50])
    k.box((X0, -.07, Z0), (62.42, -.012, -73.86), 'dark', 0)
    for a, c in ((X0 + .02, 60.36), (60.58, 62.40)):
        k.box((a, -.03, -73.85), (c, -.002, -73.52), 'grate', 0)
    k.box((60.41, -.05, Z0 + .6), (60.53, -.014, Z1), 'dark', 0)
    for x in (60.385, 60.535):
        k.box((x, -.02, Z0 + .66), (x + .02, .004, Z1 + .02), 'steel', 0)
    k.box((60.92, 0, -73.22), (63.10, .012, -71.62), 'rubber', .005)
    k.box((60.98, .010, -73.16), (63.04, .019, -71.68), 'grate', 0)
    n = k.ground(0, '-z')
    for u, v in ((61.0, 71.5), (57.2, 71.5)):
        k.stripe(n, u, u + .5, v, v + .012, 'ink')
    k.hatch(k.ground(0, '+x'), Z1 - .82, Z1 - .12, 58.80, 59.02, 'mustard', .24)
    k.dens = 40 * FINE


def lean(k):
    """The wall over the kitchen comes out over one's head: panels between dark ribs, a cold tube on every rib."""
    foot, top = (0, KN, Z0), (0, H, Z0 + LEAN)
    p, L = k.slope(foot, top, (1, 0, 0)), math.dist(foot, top)
    p.box(X0 - .5, 62.9, -.3, L + .5, .42, .48, 'soot', 0, dens=4)
    for i, (a, c) in enumerate(bays(X0 - .02, RIBS[3], RIBS, .11)):
        if c - a < .3:
            continue
        p.box(a + .012, c - .012, .02, .34, .07, .36, 'slate', .03)
        if i % 2:
            k.louvre(p, a + .02, c - .02, .38, .98, .03, .26, pitch=.12, tilt=.7, rim='slate')
        else:
            p.box(a + .012, c - .012, .38, .98, .05, .34, 'wall', .04)
            p.box(a + .22, c - .22, .50, .86, .02, .1, 'slate', .03)
        p.box(a + .012, c - .012, 1.02, L - .02, .06, .34, 'slate' if i % 2 else 'wall', .03)
    k.box((62.42, 2.24, Z0 - .4), (62.94, H + .3, Z0 + LEAN + .10), 'slate', .04)
    # Its front: slots, a yellow edge.
    q, _ = k.pane([62.42, 0, Z0, 62.94, 0, Z0 + LEAN + .10], '+z')
    k.louvre(q, 62.48, 62.88, 2.42, 3.02, -.01, .05, pitch=.10, tilt=.6, rim='dark')
    q.box(62.41, 62.95, 2.26, 2.31, -.02, .05, 'mustard', .006)
    for x in RIBS:
        p.box(x - .11, x + .11, -.10, L + .12, -.11, .4, 'dark', .03)
        p.box(x - .13, x + .13, -.16, .16, -.14, .4, 'slate', .03)
        if x > X0 + .5:
            strip(k, p, x, .26, L - .10, -.135, 17)
    k.area((59.8, 2.30, -73.0), (0, .55, -.83), 4.6, .5, ICE, 7)
    return p, L


def overhead(k, w, a, c, shut):
    """A box that hangs from the leaning wall over the kitchen: a hull with a cut chin, a door or a net, a lamp under it."""
    lo, hi, D = 1.60, 2.50, .55
    m = (a + c) / 2
    w.box(a + .03, c - .03, lo, lo + .22, -D + .13, .1, 'slate', .03)
    if shut:
        w.box(a, c, lo + .16, hi, -D, .1, 'slate', .05)
        w.box(a + .07, c - .07, lo + .27, hi - .09, -D - .03, -D + .02, 'wall', .035)
        w.box(m - .13, m + .13, lo + .33, lo + .39, -D - .055, -D - .02, 'steel', .012)
        k.word(w, a + .24, hi - .30, .13, '01', 'ink', -D - .034, wide=.95, dens=70)
        k.hatch(w, m + .02, c - .13, hi - .29, hi - .18, 'mustard', .12, -D - .034)
    else:
        for t0, t1, y0, y1 in ((a, c, hi - .10, hi), (a, c, lo + .16, lo + .25), (a, a + .07, lo + .2, hi - .05), (c - .07, c, lo + .2, hi - .05), (m - .03, m + .03, lo + .2, hi - .05)):
            w.box(t0, t1, y0, y1, -D, .1, 'slate', .02)
        w.box(a, c, lo + .2, hi, -.10, .1, 'soot', 0)
        for t0, t1 in ((a + .07, m - .03), (m + .03, c - .07)):
            k.goods(w, t0, t1, (lo + .27, lo + .57), -D + .08, -.10, ('mustard', 'rust', 'teal', 'pale', 'ink', 'wall', 'sand'), (.07, .17), (.10, .22), (.006, .03), 'dark')
        k.netting(w, a + .06, c - .06, lo + .24, lo + .56, -D - .012, 2)
    w.box(a - .012, c + .012, lo + .165, lo + .205, -D - .025, -D + .05, 'mustard', .006)
    # Arms to the slope, a cable along them.
    for t in (a + .10, c - .10):
        k.bar(w.p(t, hi - .04, -D + .05), w.p(t, 2.98, -.80), .06, .09, 'dark', cut=.012)
        w.box(t - .05, t + .05, hi - .02, hi + .05, -D + .02, -D + .16, 'steel', .01)
    w.box(a + .10, c - .10, lo - .014, lo + .006, -.36, -.30, 'cold', 0)
    w.box(a + .07, c - .07, lo + .0, lo + .03, -.39, -.27, 'dark', .006)
    k.area(w.p(m, lo - .03, -.33), (0, -1, -.12), c - a - .25, .06, 0xf4ead6, 4.2)


def fridge(k):
    """The cold box: two doors, a yellow head with a dial, notes on it, a case on top."""
    b = T['fridge']
    w, D = k.pane(b, '+z')
    a, c, h = w.t0, w.t1, b[4]
    w.box(a + .02, c - .02, 0, .10, .08, D, 'soot', 0)
    w.box(a, c, .08, h, .04, D, 'dark', .03)
    w.box(a + .015, c - .015, .12, .74, -.01, .06, 'wall', .035)
    w.box(a + .015, c - .015, .77, h - .26, -.01, .06, 'wall', .035)
    w.box(a - .0, c + .0, h - .24, h - .01, -.03, .2, 'mustard', .04)
    w.box(a + .09, a + .33, h - .185, h - .075, -.04, -.02, 'black', .008)
    w.box(a + .12, a + .24, h - .145, h - .115, -.046, -.036, 'cyan', 0)
    for i in range(3):
        w.tube((c - .10 - i * .09, h - .13, -.045), (c - .10 - i * .09, h - .13, -.02), .022, 'dark', n=12)
    for y0, y1 in ((.46, .68), (.84, 1.30)):
        w.box(c - .125, c - .095, y0, y1, -.06, -.035, 'steel', .008)
        for y in (y0 + .02, y1 - .04):
            w.box(c - .12, c - .10, y, y + .02, -.04, .0, 'steel', 0)
    for t, y, u, v, m, q in ((.17, 1.52, .13, .17, 'ink', .01), (.35, 1.60, .10, .12, 'sand', -.012), (.20, 1.27, .15, .10, 'rust', .008), (.40, 1.40, .09, .13, 'ink', .0)):
        paper(k, w, a + t, y, u, v, m, -.013, 3, q)
        w.tube((a + t, y + v * .38, -.026), (a + t, y + v * .38, -.014), .010, 'dark', n=8)
    k.crate((a + .04, h, Z0 + .10), (c - .05, h + .30, Z0 + .50), 'slate', 'dark', .02)


def counter(k):
    """The kitchen: thick fronts under a steel top with a yellow edge, an oven, one yellow door; the coffee machine stands where the plan says."""
    b = T['kitchen']
    w, D = k.pane(b, '+z')
    a, c, h, r = w.t0, w.t1, b[4], k.r
    w.box(a, c, 0, .11, .10, D, 'soot', 0)
    w.box(a, c, .10, h - .06, .06, D, 'dark', .015)
    q = [a, a + .64, a + 1.28, a + 1.92, c]
    for y0, y1 in ((.13, .46), (.49, .83)):
        w.box(q[0] + .01, q[1] - .01, y0, y1, .0, .08, 'wall', .03)
        w.box(q[0] + .17, q[1] - .17, y1 - .085, y1 - .055, -.022, .01, 'steel', .007)
    w.box(q[1] + .01, q[2] - .01, .13, .83, .0, .08, 'slate', .03)
    w.box(q[1] + .09, q[2] - .09, .21, .61, -.010, .02, 'black', .02)
    w.box(q[1] + .07, q[2] - .07, .672, .694, -.050, -.030, 'steel', .008)
    for t in (q[1] + .10, q[2] - .12):
        w.box(t, t + .02, .672, .694, -.035, .0, 'steel', 0)
    w.box(q[1] + .12, q[1] + .30, .745, .785, -.008, .01, 'amber', 0)
    w.box(q[2] + .01, q[3] - .01, .13, .83, -.012, .08, 'mustard', .035)
    k.hatch(w, q[2] + .07, q[3] - .07, .20, .28, 'soot', .15, -.016)
    w.box(q[2] + .20, q[3] - .20, .58, .68, -.022, .0, 'dark', .015)
    w.box(q[2] + .24, q[3] - .24, .60, .625, -.04, -.015, 'steel', .006)
    k.louvre(w, q[3] + .01, c - .01, .13, .50, .0, .08, pitch=.07, tilt=.6, rim='slate')
    w.box(q[3] + .01, c - .01, .53, .83, .0, .08, 'wall', .03)
    w.box(q[3] + .17, c - .17, .745, .775, -.022, .01, 'steel', .007)
    w.box(a - .005, c + .02, h - .065, h, -.025, D + .02, 'steel', .014)
    w.box(a - .005, c + .03, h - .070, h - .018, -.050, -.018, 'mustard', .010)
    # The wall behind it: tiles, a rail with hooks, a small screen, a tap over the sink.
    k.cladding(w, a - .02, 60.36, h + .02, 1.57, [1, 1.3, 1, 1.3, 1], 1, ('wall', 'pale', 'wall', 'pale', 'wall'), D - .02, .12, gap=.014, cut=.012)
    w.box(a - .02, 60.36, 1.555, 1.60, D - .05, D + .1, 'dark', .008)
    w.tube((58.70, 1.42, D - .06), (60.26, 1.42, D - .06), .009, 'steel', n=8)
    for t, l, m in ((58.80, .20, 'steel'), (58.92, .24, 'dark'), (59.03, .17, 'steel')):
        w.tube((t, 1.41, D - .065), (t, 1.41 - l, D - .065), .006, m, n=6)
        w.tube((t, 1.41 - l, D - .072), (t, 1.41 - l, D - .055), .036, m, n=14)
    for t, m in ((59.42, 'ink'), (59.54, 'mustard'), (59.66, 'teal')):
        w.tube((t, 1.39, D - .10), (t, 1.30, D - .10), .036, m, n=14)
    k.sheet(soft.spin(soft.hanging(.20, .42, 5, deep=.012), w.p(59.98, 1.415, D - .075)), 'linen', dens=60)
    # The hob with a pot, the sink.
    w.box(58.74, 59.14, h, h + .008, .11, .50, 'black', .003)
    for t, d in ((58.84, .21), (59.04, .21), (58.84, .40), (59.04, .40)):
        w.tube((t, h + .008, d), (t, h + .011, d), .072, 'dark', n=20)
    w.tube((59.04, h + .012, .40), (59.04, h + .15, .40), .088, 'steel', n=22)
    w.tube((59.04, h + .15, .40), (59.04, h + .162, .40), .091, 'dark', n=22)
    w.tube((59.04, h + .162, .40), (59.04, h + .185, .40), .016, 'steel', n=10)
    w.box(59.38, 59.86, h - .001, h + .005, .09, .50, 'dark', .002)
    w.box(59.41, 59.83, h + .004, h + .007, .12, .47, 'black', 0)
    w.tube((59.62, h, .54), (59.62, h + .27, .54), .015, 'steel', n=12)
    w.tube((59.62, h + .27, .545), (59.62, h + .25, .34), .013, 'steel', n=12)
    w.tube((59.62, h + .255, .345), (59.62, h + .21, .345), .014, 'dark', n=12)
    # Bottles, tins, a board, a lamp in the corner.
    for t, d, l, rr, m in ((59.98, .46, .23, .036, 'leaf'), (60.07, .42, .17, .040, 'rust'), (60.17, .47, .27, .033, 'teal'), (60.12, .34, .11, .045, 'ink')):
        w.tube((t, h, d), (t, h + l * .72, d), rr, m, n=16)
        w.tube((t, h + l * .72, d), (t, h + l, d), rr, m, n=16, r2=rr * .42)
        w.tube((t, h + l, d), (t, h + l + .02, d), rr * .46, 'dark', n=10)
    w.box(59.16, 59.32, h, h + .26, .50, .52, 'wood', .008)
    for t, d in ((59.24, .20), (59.32, .24), (59.27, .29)):
        k.ball(w.p(t, h + .036, d), .036, 'orange', n=12)
    coffee(k, w, PLAN['coffee'][0], h)
    r.random()


def coffee(k, w, t, y):
    """The coffee machine: a base with a grid, a back with the works, a head with the spout; the page lights its lamp."""
    w.box(t - .16, t + .16, y, y + .05, .09, .52, 'dark', .012)
    w.box(t - .11, t + .11, y + .05, y + .056, .12, .30, 'grate', 0)
    w.box(t - .15, t + .15, y + .05, y + .42, .33, .52, 'steel', .02)
    w.box(t - .16, t + .16, y + .27, y + .43, .10, .42, 'mustard', .025)
    w.box(t - .165, t + .165, y + .425, y + .445, .09, .50, 'dark', .008)
    w.tube((t, y + .27, .20), (t, y + .235, .20), .036, 'steel', n=16)
    w.tube((t, y + .238, .19), (t, y + .23, .07), .012, 'dark', n=8)
    for o in (-.025, .025):
        w.tube((t + o, y + .235, .20), (t + o, y + .2, .20), .009, 'steel', n=8)
    w.tube((t - .11, y + .34, .105), (t - .11, y + .34, .08), .022, 'dark', n=14)
    w.box(t - .06, t + .03, y + .30, y + .37, .094, .102, 'black', .003)
    w.box(t - .05, t + .015, y + .322, y + .338, .091, .096, 'cyan', 0)
    for i, m in enumerate(('ink', 'ink', 'rust')):
        w.tube((t - .09 + i * .09, y + .445, .30), (t - .09 + i * .09, y + .525, .30), .036, m, n=14, r2=.04)


def shower(k, w):
    """The narrow door to the water: pale posts with red hatching, a cold light in its throat."""
    m, top = 61.55, 2.02
    for a, c, lo, hi in ((60.36, m - .60, -.1, KN + .1), (m + .60, 62.9, -.1, KN + .1)):
        w.box(a, c, lo, hi, .10, .34, 'slate', .02)
    k.gate(w, m - .42, m + .42, top, corner=.20, jamb=.22, d0=-.12, d1=.34, mat='pale', lip='dark', lit='cold', hatch=False)
    for s in (-1, 1):
        upright(k, w, m + s * .54, .40, 1.30, .13, 'rust', .22, -.125)
        w.box(m + s * .54 - .11, m + s * .54 + .11, 0, .26, -.14, .3, 'dark', .02)
    w.box(m + .47, m + .61, 1.40, 1.66, -.145, -.10, 'dark', .012)
    w.box(m + .50, m + .58, 1.56, 1.62, -.152, -.14, 'cyan', 0)
    w.box(m + .50, m + .58, 1.45, 1.49, -.152, -.14, 'steel', 0)
    # The leaf: two pale plates, a slit of milk glass.
    w.box(m - .44, m + .44, .0, top, .26, .32, 'slate', .01)
    w.box(m - .36, m + .36, .10, .94, .235, .27, 'pale', .03)
    w.box(m - .36, m + .36, .98, top - .12, .235, .27, 'pale', .03)
    w.box(m - .24, m + .24, 1.14, 1.72, .222, .24, 'dark', .02)
    w.box(m - .20, m + .20, 1.18, 1.68, .214, .23, 'window', 0)
    w.box(m + .26, m + .29, .86, 1.10, .20, .225, 'steel', .008)
    k.box((m - .42, 0, Z0 + .02), (m + .42, .014, Z0 + .44), 'grate', 0)
    k.word(w, m, 1.768, .095, 'ДУШ', 'soot', .231, wide=1.1, dens=90)
    k.area(w.p(m, top - .04, .10), (0, -1, -.35), .7, .1, 0xd4ecf6, 7)
    k.spot(w.p(m, top - .06, .02), (m, 0, Z0 + .5), 0xd4ecf6, 5.5, angle=96, soft=1, air=.7)
    w.box(62.02 + .13, 62.18 + .02, 1.54, 1.56, -.10, -.02, 'steel', .004)
    k.sheet(soft.spin(soft.hanging(.17, .70, 3), w.p(62.17, 1.555, -.085)), 'linen', dens=60)


def rolls(k, w, t0, t1, y0, y1, mat, step=.122, deep=.10):
    """Padding in narrow upright rolls; the seam of each net is turned to the wall."""
    n = max(1, round((t1 - t0) / step))
    for i in range(n):
        P = soft.cushion(((t1 - t0) / n - .003, y1 - y0, deep), .52, n=16, m=10, seed=i)
        turn = math.pi if abs(w.D[2]) > .5 else -math.pi / 2
        k.sheet(soft.spin(P, w.p(t0 + (t1 - t0) * (i + .5) / n, (y0 + y1) / 2, -deep * .28), ry=turn), mat)


def berth(k, w):
    """The wall one wakes up at: rolls below, a band with a grille, a board of points, a net with a book and a tablet, a shelf with a lamp under it."""
    w.box(NX, X1, .50, .99, -.012, .05, 'soot', 0)
    rolls(k, w, NX + .11, 65.44, .54, 1.006, 'cloth')
    w.box(NX, X1, .985, 1.012, -.088, .05, 'dark', .006)
    w.box(NX + .1, 65.48, 1.0, 1.60, -.010, .05, 'slate', .008)
    rolls(k, w, NX + .11, 63.62, .995, 1.446, 'linen', .13)
    w.box(NX, 63.65, 1.424, 1.450, -.088, .0, 'dark', .006)
    k.louvre(w, 63.68, 64.02, 1.03, 1.31, -.02, .04, 'dark', pitch=.034, tilt=.6, rim='wall')
    w.box(64.10, 64.50, 1.052, 1.286, -.046, .01, 'dark', .014)
    k.signs.append({'pos': [round(v, 3) for v in w.p(64.30, 1.169, -.049)], 'facing': [round(v, 4) for v in w.inward()], 'w': .35, 'h': .19, 'px': 1300, 'text': '7-120', 'note': 'ТИХО', 'sub': 'ВОЗДУХ~21°|ВОДА~64 Л|ЛИФТ~РАБОТАЕТ', 'style': 'c-led'})
    k.area(w.p(64.30, 1.17, -.08), w.inward(), .3, .16, 0xff8a2a, .16)
    # The net: a tablet, a book, a rolled paper stand in it.
    w.box(64.60, 65.12, 1.030, 1.312, -.016, .01, 'soot', .006)
    w.slab((64.72, 1.035), (64.74, 1.262), .155, -.050, -.034, 'black', .006)
    w.slab((64.72, 1.050), (64.739, 1.247), .135, -.052, -.049, 'cyan', 0)
    w.slab((64.875, 1.035), (64.868, 1.235), .125, -.060, -.030, 'rust', .005)
    w.slab((64.875, 1.10), (64.872, 1.18), .085, -.0615, -.0595, 'sand', 0)
    w.tube((64.985, 1.035, -.050), (65.000, 1.275, -.045), .020, 'pale', n=12)
    w.tube((65.045, 1.035, -.055), (65.045, 1.200, -.055), .028, 'teal', n=14)
    w.tube((65.045, 1.200, -.055), (65.045, 1.222, -.055), .018, 'dark', n=12)
    for y in (1.045, 1.075, 1.105, 1.135):
        w.box(64.60, 65.12, y, y + .005, -.094, -.089, 'dark', 0)
    for i in range(18):
        t = 64.605 + i * .030
        w.box(t, t + .004, 1.036, 1.145, -.095, -.090, 'dark', 0)
    w.box(64.595, 65.125, 1.140, 1.156, -.100, -.084, 'mustard', .004)
    for t in (64.60, 65.12):
        w.box(t - .008, t + .008, 1.03, 1.156, -.100, .0, 'dark', .003)
    # By the window: a round dial, two switches.
    w.tube((65.30, 1.215, -.012), (65.30, 1.215, -.034), .058, 'dark', n=22)
    w.tube((65.30, 1.215, -.034), (65.30, 1.215, -.037), .046, 'pale', n=22)
    w.slab((65.30, 1.215), (65.323, 1.243), .006, -.041, -.037, 'rust', 0)
    for t, m in ((65.255, 'amber'), (65.345, 'cyan')):
        w.box(t - .026, t + .026, 1.060, 1.112, -.026, -.005, 'dark', .006)
        w.box(t - .014, t + .014, 1.090, 1.100, -.030, -.024, m, 0)
    # The shelf, its lamp behind a lip.
    w.box(64.06, 65.16, 1.330, 1.360, -.21, .0, 'steel', .006)
    w.box(64.08, 65.14, 1.300, 1.329, -.207, -.196, 'dark', .003)
    w.box(64.14, 65.08, 1.320, 1.331, -.170, -.156, 'warm', 0)
    k.area(w.p(64.61, 1.300, -.16), (0, -1, -.35), .92, .03, 0xffdcae, 1.5)
    for i, (h, m, wd) in enumerate(((.19, 'rust', .035), (.22, 'ink', .04), (.20, 'teal', .03), (.17, 'mustard', .045), (.21, 'slate', .03))):
        t = 64.14 + i * .046
        w.box(t, t + wd, 1.36, 1.36 + h, -.17, -.04, m, .004)
    w.tube((64.62, 1.36, -.10), (64.62, 1.46, -.10), .055, 'ink', n=16, r2=.065)
    for i in range(12):
        g = math.tau * i / 12
        k.bar(w.p(64.62, 1.46, -.10), w.p(64.62 + math.cos(g) * .09, 1.46 + .12 + .05 * (i % 3), -.10 + math.sin(g) * .07), .030, .006, 'leaf', up=(-math.sin(g), 0, math.cos(g)), cut=0)
    comb(k, 64.95, 1.36, NZ + .10, .17, .045, 1.5, up=.1)


def toy(k, x, y, z, s=1.0):
    """A model of a freighter on a stand: what one looks at in bed."""
    at = lambda a, b, c: (x + a * s, y + b * s, z + c * s)  # noqa: E731
    box = lambda a, b, mat, cut: k.box(at(*a), at(*b), mat, cut * s)  # noqa: E731
    box((-.045, 0, -.06), (.045, .014, .06), 'dark', .005)
    k.tube(at(0, .014, 0), at(0, .085, 0), .005 * s, 'steel', n=8)
    box((-.030, .085, -.115), (.030, .129, .095), 'pale', .012)
    box((-.022, .121, -.125), (.022, .151, -.055), 'slate', .012)
    box((-.017, .131, -.132), (.017, .143, -.110), 'black', .004)
    for i in range(3):
        box((-.036, .092, -.034 + i * .030), (.036, .139, -.008 + i * .030), ('mustard', 'teal', 'mustard')[i], .005)
    for e in (-1, 1):
        k.tube(at(e * .052, .109, .030), at(e * .052, .109, .125), .019 * s, 'dark', n=14, r2=.015 * s)
        k.tube(at(e * .052, .109, .125), at(e * .052, .109, .130), .011 * s, 'cyan', n=12)
        box((min(e * .030, e * .052), .103, .045), (max(e * .030, e * .052), .115, .095), 'dark', .002)
        box((e * .062 - .003, .105, .060), (e * .062 + .003, .165, .115), 'rust', .002)


def ears(k, v, t, y):
    """Headphones on a hook."""
    v.box(t - .125, t + .125, y - .125, y + .125, -.014, .02, 'dark', .012)
    v.box(t - .011, t + .011, y + .062, y + .082, -.078, -.01, 'steel', .003)
    P = [(t + .078 * math.cos(a), y - .02 + .085 * math.sin(a)) for a in (math.radians(-8 + i * 19.6) for i in range(11))]
    for p, q in zip(P, P[1:]):
        v.slab(p, q, .010, -.062, -.036, 'rust', .003, more=.002)
    for e in (-1, 1):
        v.tube((t + e * .050, y - .042, -.049), (t + e * .068, y - .042, -.049), .033, 'pale', n=18)
        v.tube((t + e * .068, y - .042, -.049), (t + e * .092, y - .042, -.049), .037, 'dark', n=18, r2=.030)


def cabin(k):
    """The bed's cabin: a yellow frame with cut corners before the niche, padded inside, a line of warm light under its roof, cases on it."""
    f, D = k.pane([62.58, 0, NZ, 65.6, 2.28, CZ], '+z')
    t0, t1, top, sill = 62.99, 65.19, 1.86, .50
    k.gate(f, t0, t1, top, corner=.46, jamb=.40, d0=.0, d1=.46, mat='mustard', lip='dark', lit='warm', y0=sill - .02, hatch=False)
    # The step under it: a dark ledge, drawers.
    f.box(62.58, 65.60, .0, .09, .08, .5, 'soot', 0)
    f.box(62.58, 65.60, .08, sill - .06, .03, .5, 'mustard', .03)
    for i in range(3):
        a, c = t0 + .02 + (t1 - t0 - .04) * i / 3, t0 + .02 + (t1 - t0 - .04) * (i + 1) / 3
        f.box(a + .02, c - .02, .12, sill - .09, -.004, .06, 'slate', .03)
        f.box((a + c) / 2 - .10, (a + c) / 2 + .10, .33, .355, -.026, .0, 'steel', .007)
    f.box(62.56, 65.60, sill - .06, sill, -.03, .5, 'dark', .015)
    # The left post: a slot with shelves; a grip along the slant; black straps with bolts; small lamps at its foot.
    a, c = 62.66, 62.92
    f.box(a, c, .66, 1.34, -.012, .02, 'soot', .006)
    f.box(a - .02, a, .64, 1.36, -.05, .0, 'dark', .004)
    f.box(c, c + .02, .64, 1.36, -.05, .0, 'dark', .004)
    for y in (.65, .87, 1.10, 1.34):
        f.box(a - .02, c + .02, y - .012, y + .012, -.075, .0, 'dark', .004)
    for t, y, wd, h, m in ((.04, .66, .06, .15, 'teal'), (.12, .66, .05, .17, 'leaf'), (.19, .66, .05, .11, 'ink'), (.03, .882, .035, .17, 'rust'), (.07, .882, .03, .19, 'sand'), (.105, .882, .04, .16, 'slate'), (.15, .882, .09, .08, 'pale'), (.05, 1.112, .15, .10, 'rust')):
        f.box(a + t, a + t + wd, y, y + h, -.062, -.012, m, .006)
    for s, q in ((-1, 62.69), (1, 65.49)):
        k.bar(f.p(q, 1.50, -.06), f.p(q - s * .37, 1.50 + .52, -.06), .035, .035, 'dark', cut=.010)
        for u, v in ((q, 1.50), (q - s * .37, 2.02)):
            f.box(u - .03, u + .03, v - .03, v + .03, -.065, .02, 'dark', .008)
    f.box(65.26, 65.54, .66, 1.34, -.02, .02, 'dark', .02)
    f.box(65.31, 65.49, .98, 1.26, -.03, -.01, 'black', .008)
    f.box(65.34, 65.44, 1.16, 1.19, -.036, -.028, 'cyan', 0)
    f.box(65.34, 65.40, 1.08, 1.10, -.036, -.028, 'amber', 0)
    for i in range(3):
        f.tube((65.33 + i * .065, .80, -.035), (65.33 + i * .065, .80, -.01), .017, 'steel', n=10)
    for y in (.18, .32):
        for t in (62.70, 65.46):
            f.box(t - .035, t + .035, y - .03, y + .03, -.012, .04, 'warm', 0)
    # The beam: a dark insert with slots, the number, yellow bolts.
    f.box(63.52, 64.06, 1.955, 2.20, -.022, .02, 'dark', .025)
    for i in range(4):
        f.box(63.57, 64.01, 1.985 + i * .052, 2.010 + i * .052, -.030, -.018, 'soot', .003)
    k.word(f, 64.38, 2.000, .135, '7-120', 'soot', -.004, wide=1.0, dens=70)
    for t in (63.42, 64.86):
        for y in (1.98, 2.17):
            f.tube((t, y, -.016), (t, y, .0), .018, 'dark', n=8)
    # Its west side, which one sees from the door: the hull, a rack with a pack.
    s = k.side([0, 0, 0, 62.58, 0, 0], '+x')
    s.box(Z0 + .02, CZ - .02, .10, 1.80, .0, .3, 'mustard', .03)
    s.box(Z0 + .08, CZ - .08, .62, 1.42, -.02, .02, 'dark', .02)
    s.box(Z0 + .11, CZ - .11, .70, .98, -.13, .0, 'slate', .04)
    s.box(Z0 + .13, CZ - .13, 1.02, 1.34, -.15, .0, 'rust', .05)
    for t in (Z0 + .19, CZ - .19):
        s.box(t - .02, t + .02, .68, 1.38, -.165, -.12, 'dark', .008)
    # The roof, what lies on it.
    y = 2.28
    k.box((62.56, y - .02, NZ), (65.64, y + .05, CZ - .02), 'slate', .02)
    k.box((62.56, y + .0, CZ - .10), (65.64, y + .07, CZ + .0), 'dark', .02)
    y += .05
    k.crate((63.0, y, -75.10), (63.60, y + .36, -74.30), 'slate', 'dark', .03)
    k.box((63.08, y + .36, -74.95), (63.52, y + .52, -74.45), 'rust', .04)
    x0, x1, z = 63.86, 64.44, -74.42
    k.tube((x0, y + .17, z), (x1, y + .17, z), .17, 'teal', n=20)
    for x in (x0, x1):
        k.ball((x, y + .17, z), (.06, .168, .168), 'teal', n=14)
    for x in (x0 + .13, x1 - .13):
        k.tube((x - .022, y + .17, z), (x + .022, y + .17, z), .176, 'dark', n=20)
    k.box((64.60, y, -75.0), (65.24, y + .25, -74.28), 'wall', .04)
    k.box((64.64, y + .10, -74.29), (65.20, y + .13, -74.27), 'mustard', .004)
    k.tube((64.70, y + .34, -74.62), (65.26, y + .34, -74.62), .09, 'linen', n=16)
    for i in range(3):
        k.bar((63.0 + i * 1.05, y + .012, CZ - .06), (63.0 + i * 1.05, y + .012, NZ + .1), .04, .01, 'dark', cut=0)
    # Inside: the headboard, the back wall in pads, a slant over it, a shelf, a small screen.
    k.box((NX - .1, 0, NZ - .1), (X1, H + .3, NZ), 'dark', 0)
    k.box((NX - .1, 0, NZ), (NX, H + .3, Z0 + .1), 'dark', 0)
    k.box((NX, 1.96, NZ), (65.2, 2.02, Z0 + .04), 'dark', 0)
    q = k.slope((0, 1.56, NZ), (0, 1.97, NZ + .42), (1, 0, 0))
    q.box(NX, 65.55, .0, .60, -.0, .05, 'slate', .012)
    for t in (NX + .05, 63.70, 64.50, 65.46):
        q.box(t - .03, t + .03, .0, .60, -.03, .05, 'mustard', .008)
    for t, y, u, v, m in ((63.94, .33, .20, .15, 'ink'), (64.20, .30, .13, .18, 'sand')):
        paper(k, q, t, y, u, v, m, -.004, 0)
        q.box(t - u * .4, t + u * .4, y - v * .36, y + v * .36, -.009, -.004, 'teal' if m == 'ink' else 'rust', 0)
    berth(k, k.side([NX, 0, NZ, X1, 0, 0], '-z'))
    v = k.side([NX, 0, NZ, X1, 0, 0], '-x')
    rolls(k, v, NZ + .10, Z0 - .05, .58, 1.034, 'linen', .13)
    rolls(k, v, NZ + .10, Z0 - .05, 1.018, 1.476, 'cloth', .13)
    for y in (1.012, 1.454):
        v.box(NZ, Z0, y, y + .028, -.090, .0, 'dark', .006)
    v.box(NZ + .12, Z0 - .10, 1.52, 1.68, -.10, .05, 'dark', .03)
    v.box(NZ + .20, Z0 - .18, 1.508, 1.522, -.08, -.03, 'warm', 0)
    k.area((NX + .07, 1.49, (NZ + Z0) / 2), (.45, -1, 0), .06, .7, 0xffb060, 3.2)
    toy(k, 65.36, .515, -75.16, 1.5)
    ears(k, k.side([0, 0, 0, 65.19, 0, 0], '+x'), -74.235, 1.14)
    bed(k)
    # The warm line under the front beam lights the bed; the cabin glows into the room.
    k.area(((t0 + t1) / 2, top - .05, CZ - .30), (0, -1, -.25), 1.5, .08, 0xffd2a4, 6.5)


def bed(k):
    x0, _, z0, x1, _, z1 = M = [NX + .10, 0, NZ + .04, 65.18, .54, CZ - .06]
    k.box((x1 + .01, 0, z0), (X1, .50, Z0), 'dark', .01)
    k.box((x1 + .03, .50, z0 + .10), (X1 - .08, .515, Z0 - .10), 'steel', .004)
    k.box((x0, .28, z0), (x1, .36, z1 - .02), 'dark', .01)
    k.box((x0 + .01, .36, z0 + .01), (x1 - .02, .52, z1 - .005), 'linen', .05)
    zm = z0 + .62
    for c, size, turn, m, n in (((x0 + .30, .610, zm - .03), (.46, .19, .74), (-.05, math.pi + .06, .06), 'linen', 3), ((x0 + .24, .725, zm + .07), (.42, .17, .62), (.05, math.pi - .20, .34), 'white', 4)):
        k.sheet(soft.spin(soft.cushion(size, .62, n=36, m=18, seed=n, dent=.25), c, *turn), m)
    on = [[x0, 0, z0, x1, .515, z1], [x0 - .3, 0, z0 - .2, x1 + .3, 2, z0], [x1, 0, z0 - .1, x1 + .2, 1.2, z1], [x0, .5, z0, x0 + .60, .66, z0 + 1.15], [x0 - .2, 0, z1 - .05, x1 + .3, .46, CZ + .035]]
    if MODE == 'nocull':
        return M
    k.sheet(soft.drape((x0 + .01, .535, z1 - .012), (.80, 0, 0), (0, 0, -(z1 - z0) + .02), 14, 24, [[x0 - .1, 0, z0 - .1, x1, .518, z1 + .1]], seed=8, slack=.05, stiff=.8, frames=50), 'linen')
    on[0][4] = .528
    k.sheet(soft.drape((x0 + .60, .55, z1 + .16), (.78, 0, 0), (0, 0, -(z1 - z0) - .15), 16, 32, on, seed=5, slack=.11, stiff=.35, pins=[(32, i) for i in range(0, 17, 8)]), 'linen')
    lumps = [[x0 + 1.25, .5, zm - .26, x0 + 1.98, .62, zm - .10], [x0 + 1.18, .5, zm + .12, x0 + 1.50, .66, zm + .30], [x0 + 1.55, .5, zm + .42, x0 + 2.0, .59, zm + .62]]
    # The blanket is thrown back over the step: somebody has just got up.
    P = soft.drape((x0 + .99, .80, CZ + .30), (1.15, 0, 0), (.08, 0, -(CZ + .30 - z0) + .02), 40, 60, [[x0, 0, z0, x1, .55, z1]] + on[1:] + lumps, seed=11, slack=.17, stiff=.22, pins=[(60, i) for i in range(0, 41, 8)], frames=110)
    a, q = 0, P.shape[1] - 1
    for c, m in ((.055, 'blanket'), (.115, 'linen'), (.145, 'blanket'), (.170, 'linen'), (1.0, 'blanket')):
        c = round(q * c)
        k.sheet(P[:, a:c + 1], m, dens=56 * FINE)
        a = c
    return M


def west(k):
    """The suit in its lit locker, what tells at the first look who lives here; jackets and a crate by the door."""
    w = k.side(FB, '-x')
    t = -72.88
    for a, c, lo, hi in ((Z0 - .4, t - .72, -.1, H + .66), (t + .72, Z1 + .3, -.1, H + .66), (t - .72, t + .72, 2.36, H + .66)):
        w.box(a, c, lo, hi, .56, .62, 'soot', 0, dens=3)
    w.box(t - .74, t + .74, -.1, 2.5, .80, .86, 'slate', 0)
    k.louvre(w, t - .52, t + .52, .35, 2.1, .70, .08, mat='dark', pitch=.10, tilt=.5, rim=None)
    for s in (-1, 1):
        w.box(t + s * .68, t + s * .74, 0, 2.5, .0, .84, 'slate', 0)
        w.box(t + s * .645, t + s * .685, .28, 2.08, .20, .25, 'cold', 0)
        k.area(w.p(t + s * .62, 1.2, .16), (-.35, 0, -s), .06, 1.7, ICE, 4.6)
    w.box(t - .70, t + .70, 0, .11, .0, .84, 'dark', .015)
    w.box(t - .64, t + .64, .108, .114, .03, .16, 'hazard', 0)
    w.box(t - .74, t + .74, 2.28, 2.50, .0, .84, 'dark', 0)
    P = [(t - .68, 0), (t - .68, 2.02), (t - .42, 2.28), (t + .42, 2.28), (t + .68, 2.02), (t + .68, 0)]
    for p, q in zip(P, P[1:]):
        w.slab(p, q, .20, -.10, .10, 'dark', .025, more=.05)
        w.slab(p, q, .035, -.125, -.09, 'mustard', .005, more=.015)
    k.suit(X0 - .40, .112, t, -math.pi / 2, 'pale', 'mustard')
    # Left of it a rib; right of it hooks, a shelf, the crate.
    w.box(-73.86, t - .78, 0, H + .2, -.03, .4, 'slate', .03)
    a, c = t + .80, Z1 + .05
    k.cladding(w, a, c, .1, 2.30, [1, 1], [.55, 1.65], ('dark', 'dark', 'wall', 'slate'), .05, .3)
    w.box(a, c, 2.32, 2.42, -.10, .4, 'dark', .02)
    w.box(a + .06, c - .1, 2.30, 2.322, -.075, -.03, 'warm', 0)
    wash(k, w, (a + c) / 2, 2.27, c - a - .3, 0xffd49a, 3.4, d=-.10, lean=.4)
    w.box(a + .08, c - .12, 1.86, 1.92, -.04, .06, 'steel', .01)
    for q in (a + .30, a + .74, a + 1.14):
        w.box(q - .012, q + .012, 1.80, 1.90, -.10, -.03, 'steel', .004)
    k.jacket(w, a + .34, 1.06, 'rust', 'dark')
    k.jacket(w, a + .98, 1.02, 'teal', 'dark')
    mask(k, w, a + 1.38, 1.66, -.12, 'dark', 'mustard')
    b = T['crates']
    k.crate((b[0], 0, b[2]), (b[3], .34, b[5]), 'slate', 'mustard', .03)
    k.box((b[0] + .02, .34, b[2] + .06), (b[3] - .06, b[4], b[2] + .50), 'rust', .03)
    k.box((b[0] + .02, .42, b[2] + .055), (b[3] - .055, .45, b[2] + .505), 'dark', .004)
    # Over the locker: dark panels, a duct that goes down behind it.
    k.cladding(w, Z0 + .6, t + .78, 2.53, H + .1, [1, 1], 1, ('slate', 'dark'), .06, .3)
    k.cladding(w, a, Z1 + .1, 2.45, H + .1, 1, 1, 'wall', .06, .3)
    # Cables hang in a loop from the ceiling, nobody has tied them up.
    for i, (u, v, g) in enumerate(((-71.9, -70.9, .55), (-71.75, -70.7, .42), (-71.6, -71.0, .8))):
        k.cable(w.p(u, 3.1, -.10 - .03 * i), w.p(v, 2.95, -.12), g, .012, 'rubber', 12)


def south(k):
    """The way out, the open locker, the desk under the screen, the sofa under the posters."""
    w = k.side(FB, '+z')
    for a, c, lo, hi in ((X0 - .5, 57.22, -.1, H + .66), (58.98, X1 + .3, -.1, H + .66), (57.22, 58.98, 2.46, H + .66)):
        w.box(a, c, lo, hi, .50, .54, 'soot', 0, dens=3)
    k.gate(w, DB[0], DB[3], DB[4], corner=.26, jamb=.26, d0=-.10, d1=.54, lit='cold')
    k.area(((DB[0] + DB[3]) / 2, 2.12, Z1 - .10), (0, -1, -.3), .8, .1, ICE, 5)
    w.box(X0 - .1, 57.24, 0, H, .02, .4, 'slate', .02)
    w.box(58.96, 59.42, 0, 2.36, .04, .4, 'slate', .02)
    w.box(59.12, 59.36, 1.06, 1.44, -.03, .06, 'dark', .012)
    w.box(57.24, 58.96, 2.44, 2.78, .02, .4, 'slate', .02)
    k.word(w, 58.1, 2.316, .095, 'ЯРУС 7', 'ink', -.104, wide=1.1, dens=80)
    # Two ribs, the cornice with the duct over it.
    for x in (60.89, 63.14):
        w.box(x - .09, x + .09, 0, 2.40, -.10, .4, 'dark', .03)
        w.box(x - .018, x + .018, 1.0, 2.3, -.112, -.09, 'mustard', .004)
    w.box(58.94, X1 + .1, 2.38, 2.50, -.16, .4, 'dark', .03)
    w.box(58.94, X1 + .1, 2.42, 2.45, -.175, -.14, 'mustard', .005)
    k.cladding(w, 58.94, X1 + .1, 2.54, H + .1, [1.95, 2.2, 2.4], 1, ('wall', 'slate', 'wall'), .08, .3)
    k.cladding(w, X0, 58.92, 2.76, H + .1, 2, 1, ('slate', 'dark'), .08, .3)
    k.mains(w, X0 - .1, X1 + .1, 2.62, [(.105, 'rust'), (.038, 'steel'), (.038, 'steel')], d=-.10, step=1.9)
    locker(k, w)
    desk(k, w)
    sofa(k, w)


def locker(k, w):
    b = T['locker']
    v, D = k.pane(b, '-z')
    a, c, h = v.t0, v.t1, b[4]
    m = a + .60
    v.box(a, c, 0, .10, .03, D + .3, 'dark', .015)
    v.box(a, c, h - .12, h, -.03, D + .3, 'dark', .03)
    v.box(a, c, h - .085, h - .055, -.045, -.02, 'mustard', .005)
    for t in (a, m - .03, c - .06):
        v.box(t, t + .06, .08, h - .1, .0, D + .3, 'dark', .012)
    v.box(a, c, .08, h - .1, D + .28, D + .32, 'soot', 0)
    # One leaf is shut: slots, a number, a dent-proof edge.
    v.box(a + .05, m - .02, .12, h - .14, -.02, .03, 'slate', .03)
    k.louvre(v, a + .13, m - .10, 1.62, 1.98, -.035, .04, pitch=.06, tilt=.6, rim='dark')
    k.word(v, (a + m) / 2, 1.24, .20, '120', 'ink', -.024, wide=.9, dens=70)
    k.hatch(v, a + .10, m - .07, .22, .32, 'mustard', .16, -.024)
    v.box(m - .10, m - .07, .92, 1.16, -.045, -.018, 'steel', .008)
    # The other half is open: the shift's clothes, boots, a bag.
    v.box(m + .06, c - .08, h - .145, h - .125, .07, .11, 'warm', 0)
    k.area(v.p((m + c) / 2, h - .17, .09), (0, -1, .5), .5, .05, 0xffcf94, 2.6)
    v.tube((m, h - .24, D * .5 + .12), (c, h - .24, D * .5 + .12), .012, 'steel', n=8)
    t = m + .09
    for mat, wd, hh in (('teal', .06, .98), ('sand', .045, .84), ('rust', .07, 1.05), ('linen', .055, .92), ('slate', .05, .88)):
        if t + wd > c - .08:
            break
        k.sheet(soft.spin(soft.garment(D * .5 + .22, wd * 1.25, hh, int(t * 100) % 97), v.p(t + wd / 2, h - .27, D * .5 + .12)), mat)
        v.tube((t + wd / 2, h - .28, D * .5 + .12), (t + wd / 2, h - .23, D * .5 + .12), .004, 'steel', n=6)
        t += wd + .034
    v.box(m + .04, c - .05, .56, .585, .04, D + .26, 'steel', .004)
    for t in (m + .10, m + .25):
        v.box(t, t + .105, .10, .135, .06, .34, 'rubber', .012)
        v.box(t + .005, t + .10, .135, .33, .18, .34, 'dark', .03)
        v.box(t + .008, t + .097, .135, .21, .07, .20, 'dark', .03)
    v.box(m + .41, c - .08, .10, .40, .07, .32, 'mustard', .05)
    v.box(m + .10, m + .42, .585, .71, .08, .32, 'pale', .02)


def desk(k, w):
    """A thick desk with a cut corner, drawers, the small things of a day; over it the screen in a heavy frame."""
    b = T['table']
    v, D = k.pane(b, '-z')
    a, c, h = v.t0, v.t1, b[4]
    v.box(a + .02, a + .60, .08, h - .09, .05, D, 'slate', .04)
    v.box(a + .05, a + .57, 0, .10, .10, D, 'soot', 0)
    for i in range(3):
        v.box(a + .05, a + .57, .12 + i * .185, .285 + i * .185, .02, .08, 'mustard' if i == 2 else 'wall', .025)
        v.box(a + .22, a + .40, .235 + i * .185, .258 + i * .185, .0, .03, 'steel', .006)
    v.slab((c - .06, .0), (c - .26, h - .08), .13, .06, D - .04, 'dark', .02)
    v.box(c - .32, c - .02, 0, .06, .03, D - .02, 'dark', .015)
    v.box(a + .60, c - .24, .30, .36, D - .12, D - .04, 'dark', .01)
    v.box(a, c, h - .085, h, .0, D, 'wall', .025)
    v.box(a - .01, c + .01, h - .075, h - .028, -.022, .02, 'mustard', .010)
    v.box(a + .72, c - .42, h - .001, h + .004, .06, .46, 'rubber', .002)
    # The keys, a tablet, a mug, papers, a lamp, a model of the ship.
    v.box(a + .80, a + 1.26, h + .004, h + .026, .12, .28, 'dark', .008)
    for j in range(3):
        for i in range(11):
            v.box(a + .825 + i * .038, a + .855 + i * .038, h + .026, h + .032, .14 + j * .042, .172 + j * .042, 'slate' if (i + j) % 7 else 'mustard', 0)
    v.box(a + 1.38, a + 1.60, h, h + .012, .10, .38, 'black', .004)
    v.box(a + 1.395, a + 1.585, h + .0125, h + .014, .12, .36, 'cyan', 0)
    v.tube((a + .68, h, .16), (a + .68, h + .10, .16), .044, 'steel', n=18)
    v.tube((a + .68, h + .094, .16), (a + .68, h + .101, .16), .037, 'soot', n=16)
    v.box(a + .72, a + .745, h + .03, h + .075, .15, .17, 'steel', .008)
    x, _, z = v.p(a + .16, 0, .46)
    comb(k, x, h, z, .24, .056, 2.0)
    for t, d, m in ((a + .30, .20, 'ink'), (a + .36, .34, 'sand')):
        v.box(t, t + .17, h, h + .006, d, d + .22, m, 0)
    s, y, d = c - .20, h + .11, .30
    v.tube((s, h, d), (s, h + .012, d), .06, 'dark', n=16)
    v.tube((s, h + .01, d), (s, y - .01, d), .005, 'steel', n=6)
    v.box(s - .13, s + .12, y - .02, y + .035, d - .035, d + .035, 'pale', .016)
    v.box(s - .17, s - .12, y - .012, y + .02, d - .02, d + .02, 'mustard', .01)
    v.box(s - .02, s + .09, y - .012, y + .008, d - .12, d + .12, 'steel', .006)
    for q in (-.1, .1):
        v.tube((s + .02, y, d + q), (s + .13, y, d + q), .018, 'dark', n=12)
    # The stool.
    x0, _, z0, x1, y1, z1 = T['stool']
    x, z = (x0 + x1) / 2, (z0 + z1) / 2
    k.sheet(soft.spin(soft.cushion((.35, .08, .35), .8, seed=4, dent=.2), (x, y1 - .035, z)), 'cloth')
    k.tube((x, y1 - .085, z), (x, y1 - .06, z), .175, 'mustard', n=24)
    k.tube((x, .03, z), (x, y1 - .085, z), .028, 'steel', n=12)
    k.tube((x, 0, z), (x, .03, z), .17, 'dark', n=24, r2=.15)
    # The screen's frame; the page draws the picture.
    q = PLAN['screen']
    x, y, sw, sh = q['pos'][0], q['pos'][1], q['w'] / 2, q['h'] / 2
    k.cladding(w, 60.98, 63.05, .1, 1.08, 2, 1, ('dark', 'dark'), .06, .3)
    k.cladding(w, 60.98, 63.05, 1.10, 2.36, 1, 1, 'slate', .05, .3)
    w.box(x - sw - .03, x + sw + .03, y - sh - .03, y + sh + .03, -.05, .1, 'black', .008)
    P = [(x - sw - .07, y - sh + .14), (x - sw - .07, y + sh + .07), (x + sw - .14, y + sh + .07), (x + sw + .07, y + sh - .14), (x + sw + .07, y - sh - .07), (x - sw + .14, y - sh - .07)]
    for i, (p, e) in enumerate(zip(P, P[1:] + P[:1])):
        w.slab(p, e, .085, -.10 - (.012 if i in (2, 5) else 0), .08, 'dark', .014, more=.035)
    for u, g in ((x - sw - .07, y + .1), (x + sw + .07, y - .1)):
        w.box(u - .02, u + .02, g - .22, g + .22, -.118, -.095, 'mustard', .005)
    k.area((x, y, q['pos'][2] - .06), (0, -.25, -1), 1.5, .8, 0x8fc4ff, 5)
    # Notes beside the desk.
    for t, yy, u, vv, m, g in ((61.10, 1.34, .10, .12, 'ink', .008), (61.09, 1.56, .09, .09, 'rust', -.006), (62.93, 1.30, .09, .12, 'sand', .0), (62.94, 1.74, .10, .10, 'ink', .01)):
        paper(k, w, t, yy, u, vv, m, .042, 3, g)


def sofa(k, w):
    """A dark sofa in upright pads between two thick arms, a lamp and a bottle on one of them; three posters and a cold line over it."""
    b = T['armchair']
    v, D = k.pane(b, '-z')
    a, c, h = v.t0, v.t1, b[4]
    for s, t in ((1, a), (-1, c - .23)):
        v.box(t, t + .23, .0, .10, .06, D, 'dark', .02)
        v.box(t, t + .23, .08, .56, .0, D, 'slate', .05)
        v.box(t + .025, t + .205, .16, .44, -.014, .02, 'dark', .03)
        v.box(t - .005, t + .235, .53, .60, -.02, D, 'wall', .025)
        v.box(t - .008, t + .238, .545, .575, -.030, -.01, 'mustard', .006)
    a, c = a + .23, c - .23
    v.box(a, c, .07, .27, .08, D, 'dark', .02)
    v.box(a + .5, c - .5, .11, .22, .065, .09, 'soot', .01)
    n = 5
    for i in range(n):
        t = a + (c - a) * (i + .5) / n
        x, _, z = v.p(t, 0, .30)
        k.sheet(soft.spin(soft.cushion(((c - a) / n - .008, .20, .56), .36, n=20, m=10, seed=i, dent=.12), (x, .36, z)), 'cloth')
        x, _, z = v.p(t, 0, D - .13)
        k.sheet(soft.spin(soft.cushion(((c - a) / n - .008, .56, .17), .40, n=20, m=12, seed=i + 7), (x, .66, z), rx=.10), 'cloth')
    x, _, z = v.p(c + .115, 0, .24)
    comb(k, x, .60, z, .23, .055, 2.2)
    x, _, z = v.p(c + .10, 0, .44)
    k.tube((x, .60, z), (x, .74, z), .034, 'rust', n=16)
    k.tube((x, .74, z), (x, .82, z), .034, 'rust', n=16, r2=.013)
    k.tube((x, .82, z), (x, .84, z), .015, 'steel', n=10)
    for P in soft.pillow((.42, .14, .36), 9):
        k.sheet(soft.spin(P, v.p(a + .24, .66, .30), rx=-1.10, ry=.18, rz=.10), 'sand')
    # The wall over it.
    k.cladding(w, 63.24, X1, .1, 1.0, 2, 1, 'dark', .06, .3)
    k.cladding(w, 63.24, X1, 1.02, 2.36, [1.1, 1.26], 1, ('wall', 'wall'), .05, .3, gap=.02)
    sheet(k, w, 63.68, 1.63, .72, 1.02, 'mask', 'ПЫЛЬ И ТОК', 'КОЛОДЕЦ · 31 ДЕКАБРЯ · 22 ЧАСА', d=.034)
    sheet(k, w, 64.46, 1.72, .56, .78, 'race', 'ГОНКА ПО РАСКОЛУ', 'СВОБОДНЫЙ КЛАСС', d=.034)
    sheet(k, w, 65.12, 1.66, .50, .72, 'ring', 'КОЛЬЦО НЕ СПИТ', 'НОЧНОЙ ПОЕЗД · 40 МИНУТ', d=.034)
    sheet(k, w, 64.46, 1.17, .52, .15, 'words', 'НЕ БУДИ · НОЧНАЯ СМЕНА', '', d=.034)
    for t, y, m, g in ((64.88, 1.20, 'rust', .012), (65.03, 1.17, 'rust', -.008), (65.18, 1.21, 'sand', .006), (63.98, 1.06, 'ink', .01)):
        paper(k, w, t, y, .10, .10, m, .040, 3, g)
    w.box(63.36, 65.40, 2.345, 2.37, -.145, -.085, 'cold', 0)
    wash(k, w, 64.38, 2.33, 1.9, ICE, 9, d=-.12, lean=.42)


def window(k):
    """The big window: a deep dark frame with cut corners, a yellow sill with what lives on it, a rolled blind; the page puts in the glass."""
    o = PLAN['openings']['window']
    w = k.side([X0, 0, NZ, X1, H, Z1], '+x')
    a, c, y0, y1 = o[2], o[5], o[1], o[4]
    w.box(NZ - .1, Z1 + .1, -.1, y0 - .05, .20, .41, 'dark', 0)
    k.cladding(w, CZ + .02, Z1, .05, y0 - .06, 4, 1, ('slate', 'dark', 'slate', 'dark'), .02, .2)
    for i in range(3):
        t = CZ + .5 + i * 1.35
        for j in range(3):
            w.box(t - .2, t + .2, .12 + j * .07, .145 + j * .07, .005, .04, 'soot', 0)
    w.box(NZ, Z1 + .05, y0 - .06, y0, -.12, .41, 'dark', .015)
    w.box(CZ - .4, Z1 + .05, y0 - .052, y0 - .016, -.138, -.11, 'mustard', .006)
    w.box(NZ - .1, Z1 + .1, y1, H + .5, .02, .41, 'dark', 0)
    w.box(NZ, Z1 + .05, y1 - .02, y1 + .14, -.12, .41, 'dark', .03)
    w.box(CZ - .4, Z1 + .05, y1 + .03, y1 + .066, -.138, -.11, 'mustard', .006)
    k.cladding(w, CZ - .3, Z1, y1 + .17, H + .1, 3, 1, ('slate', 'wall', 'slate'), .0, .1)
    posts = [a - .02, CZ - .10, -72.24, c - .02]
    for t in posts:
        w.box(t - .07, t + .09, y0, y1, .04, .41, 'dark', .02)
        w.box(t - .006, t + .026, y0 + .4, y1 - .4, .028, .05, 'mustard', .003)
    for p, q in zip(posts, posts[1:]):
        for u, s in ((p + .08, 1), (q - .06, -1)):
            w.slab((u - s * .02, y1 - .36), (u + s * .38, y1 + .04), .11, .08, .38, 'dark', .015)
            w.slab((u - s * .02, y0 + .26), (u + s * .28, y0 - .04), .09, .08, .38, 'dark', .015)
    # The blind, half a turn down over the south pane.
    w.tube((CZ - .02, y1 - .09, -.02), (Z1 - .02, y1 - .09, -.02), .062, 'linen', n=16)
    w.box(-72.16, Z1 - .04, y1 - .52, y1 - .09, .030, .035, 'linen', 0)
    w.box(-72.18, Z1 - .02, y1 - .545, y1 - .515, .015, .05, 'steel', .008)
    # On the sill: two pots, books, a mug, a pair of field glasses.
    r = k.r
    for t, s, m in ((-73.62, 1.0, 'rust'), (-70.72, 1.25, 'slate')):
        w.tube((t, y0, .10), (t, y0 + .13 * s, .10), .058 * s, m, n=18, r2=.072 * s)
        for i in range(18):
            g, h, e = r.uniform(0, 6.28), r.uniform(.18, .44) * s, r.uniform(.10, .26) * s
            p, q = w.p(t, y0 + .12 * s, .10), w.p(t + math.cos(g) * e, y0 + .12 * s + h, .10 + math.sin(g) * e * .7)
            k.bar(p, q, .038 * s, .007, 'leaf', up=(-math.sin(g), 0, math.cos(g)), cut=0)
    w.box(-71.62, -71.30, y0, y0 + .032, -.06, .13, 'teal', .006)
    w.box(-71.59, -71.33, y0 + .032, y0 + .058, -.05, .11, 'ink', .006)
    w.tube((-72.70, y0, .06), (-72.70, y0 + .10, .06), .042, 'ink', n=16)
    for o_ in (-.045, .045):
        w.tube((-71.95 + o_, y0 + .045, -.04), (-71.95 + o_, y0 + .045, .13), .036, 'dark', n=14)
        w.tube((-71.95 + o_, y0 + .045, .12), (-71.95 + o_, y0 + .045, .135), .040, 'mustard', n=14)
    w.box(-71.98, -71.92, y0 + .03, y0 + .07, .0, .08, 'dark', .008)


def ceiling(k):
    """Dark panels between beams, red mains along the room, two fans in their rings, a stick of light."""
    k.box((X0 - .7, H + .62, NZ - .3), (X1 + .2, H + .68, Z1 + .4), 'soot', 0, dens=3)
    top = Z0 + LEAN
    xs = [X0 - .1, *RIBS[1:], 64.0, X1 + .1]
    for i, (a, c) in enumerate(zip(xs, xs[1:])):
        zs = [top + .06 if c < 62.6 else NZ, -72.6, -71.5, Z1]
        for j, (u, v) in enumerate(zip(zs, zs[1:])):
            if (i + j) % 3 == 2:
                for n in range(5):
                    z = u + .12 + (v - u - .24) * (n + .5) / 5
                    k.obox(((a + c) / 2, H + .30, z), (c - a - .26, .02, (v - u) / 5 * 1.05), 'dark', rx=.6, cut=.004)
            else:
                k.box((a + .11, H + .24, u + .04), (c - .11, H + .40, v - .04), ('slate', 'wall', 'dark')[(i + j * 2) % 3], .04)
    for x in (*RIBS[1:], 64.0):
        k.box((x - .11, H - .04, top - .06 if x < 62.4 else NZ), (x + .11, H + .30, Z1 + .2), 'dark', .03)
        k.box((x - .125, H - .055, top + .3), (x + .125, H - .02, Z1 - .02), 'slate', .01)
    # The mains: two red ones, three thin, held under the beams.
    for z, y, r, m in ((-71.02, H - .16, .115, 'rust'), (-71.34, H - .10, .07, 'rust'), (-71.52, H - .07, .032, 'steel'), (-71.61, H - .07, .032, 'steel'), (-73.12, H - .09, .05, 'steel')):
        k.tube((X0 - .2, y, z), (X1 + .1, y, z), r, m, n=18 if r > .06 else 10, caps=False)
        for x in (*RIBS[1:], 64.0):
            k.tube((x - .06, y, z), (x + .06, y, z), r * 1.14 + .008, 'dark', n=18 if r > .06 else 10)
    for x, z in ((57.9, -71.02), (61.5, -71.34), (64.8, -71.02)):
        k.tube((x - .10, H - .16 if z > -71.2 else H - .10, z), (x + .10, H - .16 if z > -71.2 else H - .10, z), .135 if z > -71.2 else .09, 'steel', n=18)
    for i in range(3):
        k.cable((60.5, H + .05, -72.95 - i * .05), (64.0, H + .02, -73.1 + i * .04), .10 + .05 * i, .014, 'rubber', 12)
    for i, f in enumerate(FANS):
        ring(k, *f)
        x, y, z, r, _ = f
        k.spot((x + .12, H + .20, z), (x, 0, z), 0xe4eef8, (12, 8)[i] * 3.2, angle=(62, 54)[i], soft=.5, air=.55, reach=4.6)
        k.beam((x - r * .9, .3, z - r * .9, x + r * .9, y, z + r * .9), 0xcfe2f2, .050, soft=.5, foot=.55, blades=5, speed=abs(f[4]))
        k.jet((x, y - .10, z), (.35 if i else -.25, -.55, .25), r * .55, r * 1.5, (.15, .18, .21), .34, speed=.5)
    k.area((60.8, 2.45, -72.3), (0, 1, 0), 6.4, 2.6, 0xd6dee6, 15)
    # The stick of light by the bigger fan.
    k.tube((60.62, 2.52, -71.75), (60.62, 3.02, -71.75), .024, 'cold', n=12)
    for a, c in ((2.48, 2.54), (3.0, 3.10)):
        k.tube((60.62, a, -71.75), (60.62, c, -71.75), .034, 'dark', n=12)
    k.tube((60.62, 3.08, -71.75), (60.62, H + .1, -71.75), .010, 'dark', n=6, caps=False)
    k.spot((60.62, 2.76, -71.75), (60.62, 0, -71.75), ICE, 5, angle=170, soft=1, air=.4)


def ring(k, x, y, z, r, _):
    """A fan's ring under the ceiling, the bars under its blades; the blades are parts of their own."""
    n = 26
    at = lambda q, a, h: (x + math.cos(a) * q, h, z + math.sin(a) * q)  # noqa: E731
    for i in range(n):
        a, b = math.tau * i / n, math.tau * (i + 1) / n
        m = (math.cos((a + b) / 2), 0, math.sin((a + b) / 2))
        k.bar(at(r + .07, a, y), at(r + .07, b, y), .20, .07, 'dark', up=m, cut=.012, more=.012)
        k.bar(at(r + .125, a, y - .05), at(r + .125, b, y - .05), .05, .05, 'slate', up=m, cut=.010, more=.010)
        k.bar(at(r + .02, a, y - .095), at(r + .02, b, y - .095), .012, .02, 'steel', up=m, cut=0, more=.006)
    for i in range(4):
        a = math.tau * i / 4 + .4
        k.bar(at(.06, a, y - .10), at(r + .06, a, y - .10), .035, .012, 'dark', cut=.003)
        k.bar(at(r + .10, a, y + .08), at(r + .22, a, H + .06), .05, .05, 'dark', cut=.01)
    k.tube((x, y - .115, z), (x, y - .085, z), .11, 'dark', n=20)
    k.tube((x, y + .12, z), (x, H + .2, z), .035, 'dark', n=10)
    k.tube((x, y + .07, z), (x, y + .16, z), .10, 'dark', n=18)


def blades(k, i):
    x, y, z, r, speed = FANS[i]
    k.room(f'flat_fan_{i}', 20)
    g = len(k.rooms) - 1
    for j in range(7):
        a = math.tau * j / 7
        c, s = math.cos(a), math.sin(a)
        k.bar((x + c * .09, y, z + s * .09), (x + c * (r - .02), y, z + s * (r - .02)), r * .36, .012, 'pale', up=(-s * .45, 1, c * .45), cut=.003)
    k.tube((x, y - .06, z), (x, y + .06, z), .10, 'mustard' if i else 'steel', n=18)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'spin', 'at': [x, y, z], 'axis': [0, 1, 0], 'speed': speed})


def flat(k):
    look = grid(FB, .9, (1.65, .9), .35) + [tuple(PLAN['wake'][q]) for q in ('lie', 'sit', 'stand')]
    look += [(58.1, 1.65, z) for z in (-70, -69.2, -68.4, -67.6)] + [(x, 1.65, -67.6) for x in (56.9, 59.3)]
    k.room('flat', 40 * FINE, eyes=look)
    floor(k)
    w = k.side(FB, '-z')
    w.box(X0 - .5, 62.9, -.1, KN + .1, .44, .50, 'soot', 0, dens=3)
    for x in RIBS[1:]:
        w.box(x - .10, x + .10, 0, KN + .04, -.09 if x > 60 else -.06, .4, 'dark', .03)
        w.box(x - .016, x + .016, 1.62, KN - .04, -.104, -.07, 'mustard', .004)
    lean(k)
    fridge(k)
    counter(k)
    overhead(k, w, 57.80, 58.62, True)
    overhead(k, w, 58.94, 60.32, False)
    shower(k, w)
    cabin(k)
    west(k)
    south(k)
    window(k)
    ceiling(k)
    # The sky in the glass; the low sun comes from the bake's own lamp and stands in the dust.
    k.area((X1 + .15, 1.65, -72.3), (-1, -.22, 0), 3.4, 2.1, DAY, 10)
    k.area((X1 + .15, 1.65, -74.9), (-1, -.22, 0), 1.2, 2.0, DAY, 3.5)
    for z, l in ((-73.0, 1.62), (-71.2, 1.40)):
        k.beam((62.9, 0, z - 3.6, 64.5, 2.6, z - 3.6 + l), 0xffb878, .060, slant=(1.31, 1.71), soft=.25, foot=.7)


# ---------------------------------------------------------------- the corridor

def corridor(k):
    """The house's own corridor: ribs with cut corners, yellow numbers, the line to the lift; at its end the lift, a bench and a window."""
    look = grid(CB, 1.8, (1.65, .9), .4) + grid(HB, 1.5, (1.65,), .4) + [(58.1, 1.65, z) for z in (-69.6, -70.8, -72.4)] + [(x, 1.65, -72) for x in (57.4, 58.9)]
    look += [(x, 1.65, z) for x in (66.6, 68.8) for z in (-68.7, -67.7, -66.7)]
    k.room('corridor', DENS * FINE, eyes=look)
    n, s, w, e = (k.side(CB, q) for q in ('-z', '+z', '-x', '+x'))
    # Backings behind the walls: the building's own grey must not show in the gaps.
    k.box((CX0 - .4, -.5, CZ0 - .5), (65.9, -.36, HB[5] + .4), 'soot', 0, dens=2)
    for a, c, lo, hi in ((CX0 - .3, 57.22, -.1, CH + .3), (58.98, 65.9, -.1, CH + .3), (57.22, 58.98, 2.46, CH + .3)):
        n.box(a, c, lo, hi, .50, .54, 'soot', 0, dens=3)
    s.box(CX0 - .3, HB[0] - .06, -.1, CH + .3, .50, .54, 'soot', 0, dens=3)
    w.box(CZ0 - .4, CZ1 + .4, -.1, CH + .3, .50, .54, 'soot', 0, dens=3)
    way(k)
    q = bays(CX0, CX1, RC)
    # North: a neighbour, the mains, a neighbour, one's own door, a neighbour, the place of the call button.
    front(k, n, q[0][0] + .06, q[0][1], 0, '116', 2.3, 1, 'rust', 'mb')
    pipes(k, n, *q[1])
    front(k, n, *q[2], 0, '118', 2.3, -1, 'mustard', 'mps')
    own(k, n, *q[3])
    front(k, n, q[4][0], 63.52, 0, '122', 2.3, 1, 'teal', 'mj', size=.48)
    n.box(63.54, 64.30, 0, CH, -.02, .4, 'slate', .03)
    k.board(n, 63.92, 1.56, .50, .86, 'ЯРУСЫ', 'c-jobs', d=-.05, sub='КРЫША~12|САД~9|КВАРТИРЫ~8|ВЫ ЗДЕСЬ~7|ПРАЧЕЧНАЯ~5|СТОЛОВАЯ~3|ДВОР 7~1')
    k.signs[-1]['px'] = 900
    n.box(63.66, 64.18, 2.14, 2.18, -.10, -.04, 'warm', 0)
    wash(k, n, 63.92, 2.12, .5, GOLD, 2.0, d=-.10)
    n.box(64.28, 64.42, 0, CH, -.10, .5, 'dark', .02)
    n.box(64.42, 65.9, -.1, CH + .1, .44, .5, 'slate', 0)
    n.box(64.42, 65.3, .1, 2.2, .40, .46, 'wall', .03)
    # South: the store, a neighbour, the switches, a neighbour; then the wall ends.
    stock(k, s, q[0][0], q[0][1])
    front(k, s, *q[1], 0, '117', 2.3, -1, 'mustard', 'mc')
    switches(k, s, *q[2])
    front(k, s, *q[3], 0, '119', 2.3, 1, 'slate', 'mp')
    # Over the fronts a dark cornice and the mains.
    for v, a, c in ((n, CX0, 65.5), (s, CX0, 59.6)):
        v.box(a, c, 2.32, 2.46, -.06, .4, 'dark', .03)
        k.cladding(v, a, c, 2.50, CH + .1, max(2, round((c - a) / 2.2)), 1, ('slate', 'dark', 'wall'), .06, .3)
    k.mains(n, CX0, 64.3, 2.52, [(.085, 'rust'), (.040, 'steel')], d=-.09, step=2.1)
    k.mains(s, CX0, 59.6, 2.54, [(.050, 'steel'), (.050, 'steel'), (.035, 'teal')], d=-.07, step=2.1)
    portals(k)
    stairs(k, w)
    lift(k, e)
    hall(k)


def way(k):
    """The floor: plates, a gutter on each side, the yellow line from one's own door to the lift."""
    k.dens = 32 * FINE
    a, c = -68.62, -66.78
    xs = [CX0, 44.3, *RC[:1], 48.6, RC[1], 53.0, RC[2], 57.40]
    k.plates(xs, [a, c])
    k.plates([57.40, 58.80], [CZ0, a, c])
    k.plates([58.80, RC[3], 62.6, CX1], [a, c])
    k.plates([64.42, CX1], [CZ0 - .4, a])
    k.plates([HB[0], 62.6, CX1], [c, -65.6, HB[5]])
    for u, v in ((CX0, 57.38), (58.82, 64.28)):
        for x0, x1 in bays(u, v, RC, .24):
            k.box((x0 + .01, -.03, CZ0 + .02), (x1 - .01, -.002, a - .01), 'grate', 0)
            if x1 < HB[0]:
                k.box((x0 + .01, -.03, c + .01), (x1 - .01, -.002, CZ1 - .02), 'grate', 0)
    for x in RC:
        k.box((x - .22, -.05, CZ0), (x + .22, .0, a - .005), 'dark', .01)
        k.box((x - .22, -.05, c + .005), (x + .22, .0, CZ1), 'dark', .01)
    for z in (CZ0 + .16, CZ1 - .16):
        k.box((CX0, -.30, z - .03), (59.6, -.27, z + .03), 'amber', 0)
    k.box((57.5, -.07, Z1 + .0), (58.7, 0, CZ0), 'steel', .01)
    k.box((CX1 + .012, -.07, PASS[2] + .01), (65.9, 0, PASS[5] - .01), 'steel', .01)
    k.box((CX1 + .10, -.02, PASS[2] + .04), (CX1 + .30, .004, PASS[5] - .04), 'hazard', 0)
    k.dens = 40 * FINE
    n, r, l = k.ground(0, '-z'), k.ground(0, '+x'), k.ground(0, '-x')
    g = .014
    k.stripe(n, LEAD_X - .12, LEAD_X + .12, 68.62 + g, 69.0 - g, 'mustard')
    k.stripe(n, LEAD_X - .12, LEAD_X + .12, -LEAD_Z - .12, 68.62 - g, 'mustard')
    k.stripe(n, LEAD_X - .12, LEAD_X + .12, 69.02, 69.5, 'mustard')
    for a, c in ((LEAD_X + .12, 58.80), (58.80, RC[3]), (RC[3], 62.6), (62.6, CX1)):
        k.stripe(n, a + (g if a > LEAD_X + .2 else 0), c - g, -LEAD_Z - .12, -LEAD_Z + .12, 'mustard')
    k.word(r, -67.06, 60.35, .42, 'ЛИФТ', wide=.6, at='middle')
    k.chevron(r, -67.06, 61.02, .30)
    k.word(l, 67.7, -54.1, .50, 'ЛЕСТНИЦА', wide=.38, at='middle')
    k.chevron(l, 67.7, -53.32, .32)
    k.hatch(r, -68.9, -66.5, 65.10, 65.34, 'mustard', .32)
    k.dens = DENS * FINE


def own(k, w, a, c):
    """One's own door: the yellow number beside it like at the others, a lit portal with cut corners, a mat, the leaf slides away to the west."""
    k.gate(w, DB[0], DB[3], DB[4], corner=.26, jamb=.26, d0=-.12, d1=.52, lit='cold')
    k.box((57.24, 2.2, CZ0 - .78), (58.96, 2.46, CZ0 - .50), 'dark', 0)
    k.box((58.72, 0, CZ0 - .78), (58.96, 2.46, CZ0 - .50), 'dark', 0)
    p0, p1 = a + .12, 56.92
    m = (p0 + p1) / 2
    w.box(a, p1 + .10, 0, 2.3, .06, .32, 'dark', .03)
    w.box(p0, p1, .56, 2.0, -.06, .1, 'mustard', .06)
    for t in (p0 + .05, p1 - .05):
        w.box(t - .02, t + .02, .64, 1.92, -.071, -.05, 'sand', .006)
    k.word(w, m, 1.66, .165, 'БЛОК 7', 'soot', -.064, wide=1.0, dens=60)
    k.word(w, m, .86, .56, '120', 'soot', -.064, wide=1.0, dens=48)
    k.hatch(w, p0 + .14, p1 - .14, .64, .72, 'soot', .17, -.064)
    w.box(p0 - .06, p1 + .06, 2.08, 2.19, -.30, .1, 'dark', .03)
    w.box(p0 - .07, p1 + .07, 2.155, 2.185, -.315, -.28, 'mustard', .006)
    w.box(p0 + .05, p1 - .05, 2.066, 2.082, -.25, -.17, 'warm', 0)
    w.box(p0 - .06, p1 + .06, .37, .48, -.24, .1, 'dark', .03)
    w.box(p0 + .05, p1 - .05, .478, .492, -.19, -.12, 'warm', 0)
    wash(k, w, m, 2.05, p1 - p0 - .1, GOLD, 6.4)
    wash(k, w, m, .51, p1 - p0 - .1, GOLD, 3.0, up=True, d=-.17)
    w.box(56.96, 57.24, 0, 2.3, .0, .32, 'pale', .03)
    w.box(57.04, 57.16, 1.0, 2.06, -.022, .02, 'dark', .012)
    w.box(57.078, 57.122, 1.06, 2.0, -.034, -.01, 'warm', 0)
    k.area(w.p(57.10, 1.53, -.08), w.inward(), .06, .95, GOLD, 2.4)
    # Right of it the bell, a note from a neighbour, boots.
    w.box(58.96, c, 0, 2.3, .04, .32, 'slate', .03)
    w.box(59.08, 59.32, 1.08, 1.46, -.03, .06, 'dark', .012)
    w.box(59.13, 59.27, 1.33, 1.40, -.04, -.026, 'cyan', 0)
    w.tube((59.20, 1.19, -.05), (59.20, 1.19, -.02), .032, 'mustard', n=14)
    paper(k, w, 59.20, 1.68, .13, .15, 'ink', .032, 3, .008)
    keep(k, w, 58.1, 0, m, 'm')
    k.area((58.1, 2.10, CZ0 + .10), (0, -1, .3), .8, .1, ICE, 5)


def pipes(k, w, a, c):
    """The block's mains with a wheel, a dial and a joint that hisses."""
    k.cladding(w, a, c, .1, 2.30, [1, 1.5, 1], [.5, 1.7], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), .16, .24)
    k.mains(w, a, c, .38, [(.15, 'teal'), (.10, 'rust'), (.12, 'steel'), (.07, 'steel')], d=-.0, step=1.3)
    x = a + .95
    k.wheel(w.p(x, .53, -.24), 'z', .17, .05, 'mustard', 5, 18)
    w.tube((x, .53, .0), (x, .53, -.24), .026, 'steel', n=8)
    x = c - .8
    w.tube((x, 1.62, -.02), (x, 1.62, .12), .15, 'dark', n=22)
    w.tube((x, 1.62, -.032), (x, 1.62, -.018), .125, 'ink', n=22)
    w.slab((x, 1.62), (x + .06, 1.71), .012, -.040, -.034, 'rust', 0)
    k.number(w, a + .75, 1.36, .62, '4', 'ink', .150, dens=50)
    w.box(a + .3, c - .3, 2.20, 2.235, -.02, .04, 'warm', 0)
    wash(k, w, (a + c) / 2, 2.17, c - a - .8, GOLD, 5.5, d=-.10, lean=.4)
    k.jet((c - .55, .95, CZ0 + .10), (.15, 1.35, .35), .04, .34, (.30, .23, .14), .75, speed=1.0)


def stock(k, w, a, c):
    """The floor's store behind a shutter, crates before it."""
    k.shutter(w, a + 1.0, c - .5, 0, 2.18, 'slate', .02)
    for t0, t1 in ((a, a + .98), (c - .48, c)):
        w.box(t0, t1, 0, 2.30, -.02, .32, 'dark', .03)
    w.box(a + .98, c - .48, 2.18, 2.30, -.10, .32, 'dark', .03)
    k.word(w, (a + 1.0 + c - .5) / 2, 1.02, .34, 'СКЛАД 7', 'ink', .006, wide=.86, dens=50)
    w.box(a + 1.2, c - .7, 2.165, 2.182, -.08, -.02, 'warm', 0)
    wash(k, w, (a + c) / 2 + .25, 2.15, 2.2, GOLD, 5.5, d=-.14, lean=.4)
    b = T['stock']
    k.crate((b[0] + .01, 0, b[2]), (b[3], .56, b[2] + .55), 'slate', 'mustard', .03)
    k.crate((b[0] + .01, .56, b[2] + .04), (b[3] - .08, b[4], b[2] + .50), 'rust', 'dark', .03)
    k.box((b[0] + .02, 0, b[2] + .58), (b[3] - .04, .44, b[5] - .02), 'mustard', .04)
    k.box((b[0] + .02, .20, b[2] + .575), (b[3] - .035, .24, b[5] - .015), 'dark', .004)


def switches(k, w, a, c):
    """The switch boards of the floor, the hose of the house between them."""
    k.cladding(w, a, c, .1, 2.30, [1.2, .9, 1.2], [.5, 1.7], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate'), .08, .28)
    for t in (a + .72, c - .72):
        w.box(t - .48, t + .48, .72, 2.06, -.06, .12, 'wall', .04)
        w.box(t - .40, t + .40, 1.16, 1.94, -.072, -.04, 'slate', .02)
        for j in range(3):
            for i in range(6):
                u, v = t - .32 + i * .128, 1.78 - j * .22
                w.box(u - .035, u + .035, v - .06, v + .06, -.085, -.06, 'dark', .006)
                w.box(u - .012, u + .012, v - .01 + (.03 if (i * 3 + j) % 4 else -.03), v + .02 + (.03 if (i * 3 + j) % 4 else -.03), -.10, -.08, 'ink', .003)
                if (i + j * 2) % 3 == 0:
                    w.box(u - .01, u + .01, v + .072, v + .086, -.079, -.068, ('cyan', 'amber')[(i + j) % 2], 0)
        k.hatch(w, t - .40, t + .40, .80, .94, 'mustard', .20, -.064)
    m = (a + c) / 2
    w.box(m - .36, m + .36, .72, 1.72, -.05, .1, 'rust', .04)
    w.box(m - .30, m + .30, .78, 1.66, -.062, -.04, 'dark', .02)
    p = w.p(m, 1.22, -.12)
    k.wheel(p, 'z', .24, .09, 'rust', 6, 20)
    k.tube((p[0], p[1], p[2] - .05), (p[0], p[1], p[2] + .05), .14, 'pale', n=18)
    w.box(m - .42, m + .42, 1.79, 2.02, .045, .12, 'dark', .012)
    k.word(w, m, 1.845, .12, 'ПОЖАР', 'ink', .040, wide=1.0, dens=60)
    w.box(a + .3, c - .3, 2.20, 2.235, -.06, .04, 'warm', 0)
    wash(k, w, m, 2.17, c - a - .8, GOLD, 5.5, d=-.14, lean=.4)


def portals(k):
    """Ribs across the corridor with a lamp in each; between them dark panels, a duct, a tray with cables."""
    k.box((CX0 - .4, CH + .30, CZ0 - .5), (CX1 + .3, CH + .36, HB[5] + .4), 'soot', 0, dens=3)
    for i, x in enumerate(RC):
        w = k.side([x, 0, CZ0, x, CH, CZ1], '+x')
        k.gate(w, CZ0 + .03, CZ1 - .03, CH - .03, corner=.62, jamb=.34, d0=-.16, d1=.16, lit=None, hatch=i in (0, 3))
        w.box(CZ0 + .80, CZ1 - .80, CH - .06, CH - .04, -.05, .05, 'warm', 0)
        k.area((x, CH - .09, LEAD_Z), (0, -1, 0), .1, 1.0, GOLD, 13)
        k.area((x, CH - .60, LEAD_Z), (0, 1, 0), 1.2, 1.6, GOLD, 4)
    marks = [CX0, *RC, CX1]
    for i, (a, c) in enumerate(zip(marks, marks[1:])):
        a, c = a + .2, c - .2
        n = max(2, round((c - a) / 1.3))
        for j in range(n):
            u, v = a + (c - a) * j / n, a + (c - a) * (j + 1) / n
            k.box((u + .02, CH + .04, -68.30), (v - .02, CH + .16, -67.30), ('slate', 'wall')[(i + j) % 2], .03)
        k.box((a, CH - .14, -68.86), (c, CH + .14, -68.42), 'slate', .02)
        for u in (a + .9, c - .9):
            k.box((u - .03, CH - .155, -68.87), (u + .03, CH + .10, -68.41), 'dark', .008)
        k.box((a, CH + .01, -67.16), (c, CH + .04, -66.70), 'grate', 0)
        for z, r, m in ((-66.62, .06, 'rust'),):
            k.tube((a - .2, CH - .06, z), (c + .2, CH - .06, z), r, m, n=14, caps=False)
    # Two lamps with shades for who walks and for the air.
    for x in (48.6, 53.0, 57.4):
        k.downlight((x, CH - .32, LEAD_Z), 0, AMBER, .62, angle=88, size=.19, stem=.30, air=.32)
    # Before the lift a line of light under the ceiling: a lamp would hang in front of the board.
    k.box((62.55, CH - .10, LEAD_Z - .10), (64.95, CH + .06, LEAD_Z + .10), 'dark', .02)
    k.box((62.65, CH - .115, LEAD_Z - .035), (64.85, CH - .095, LEAD_Z + .035), 'warm', 0)
    k.area((63.75, CH - .14, LEAD_Z), (0, -1, 0), 2.2, .08, GOLD, 11)


def stairs(k, w):
    """The west end: the door to the stairs, the number of the floor in yellow over a line of light."""
    k.door(w, -68.52, -67.44, 0, 2.05, 'rust', 'cold', .02)
    w.box(CZ0 - .1, -68.54, 0, CH + .1, .06, .4, 'slate', .02)
    w.box(-67.06, CZ1 + .1, 0, CH + .1, .06, .4, 'slate', .02)
    w.box(-67.42, -67.04, 0, 2.3, .06, .4, 'wall', .02)
    w.box(-68.56, -67.04, 2.31, CH + .1, .06, .4, 'slate', .02)
    k.board(w, -67.98, 2.58, 1.7, .32, 'ЛЕСТНИЦА', 'c-name', d=-.10, arrow='v', spill=(0xffc060, 5))
    k.area(w.p(-67.98, 1.9, -.30), (1, -.4, 0), 1.0, .4, GOLD, 5)


def lift(k, e):
    """The lift's portal in a deep niche, its button, a board that hangs before it."""
    k.gate(e, PASS[2], PASS[5], PASS[4], corner=.34, jamb=.36, d0=-.24, d1=.36, lit='cold')
    e.box(-69.30, -69.08, .98, 1.56, -.31, -.22, 'dark', .02)
    e.box(-69.25, -69.13, 1.34, 1.48, -.32, -.30, 'cyan', 0)
    e.tube((-69.19, 1.14, -.33), (-69.19, 1.14, -.30), .045, 'mustard', n=16)
    k.area(e.p(-69.1, 2.3, -.45), (0, -1, 0), .5, .3, GOLD, 3)
    x, z, y = 61.9, LEAD_Z, 2.66
    f, b = k.side([0, 0, 0, x - .07, 0, 0], '+x'), k.side([x + .07, 0, 0, 0, 0, 0], '-x')
    k.box((x - .07, y - .24, z - .98), (x + .07, y + .24, z + .98), 'dark', .03)
    k.board(f, z, y, 1.7, .34, 'ЛИФТ · ДВОР 7', 'c-name', d=-.03, tag='lift', spill=(0xffc060, 3.5))
    k.board(b, z, y, 1.7, .34, 'КВАРТИРЫ 116-122', 'c-name', d=-.03, arrow='^', spill=(0xffc060, 3.5))
    for o in (-.7, .7):
        k.tube((x, y + .22, z + o), (x, CH + .1, z + o), .014, 'dark', n=6, caps=False)


def hall(k):
    """The nook by the lift: a red bench under the board of the floor, a machine, leaves, the window over the city."""
    s, w, e = k.side(HB, '+z'), k.side(HB, '-x'), k.side(HB, '+x')
    s.box(HB[0] - .4, HB[3] + .4, -.1, CH + .3, .40, .44, 'soot', 0, dens=3)
    w.box(CZ1 + .1, HB[5] + .3, -.1, CH + .3, .40, .44, 'soot', 0, dens=3)
    # The corner between the corridor and the nook: a thick post, yellow and black at its foot.
    k.box((HB[0] - .34, 0, CZ1 - .02), (HB[0] + .06, CH + .1, CZ1 + .36), 'dark', .04)
    k.box((HB[0] - .10, .02, CZ1 + .06), (HB[0] + .075, 1.0, CZ1 + .30), 'hazard', .012)
    k.cladding(w, CZ1 + .36, HB[5], .1, CH, 1, [.5, 1.7, .7], ('dark', 'slate', 'wall'), .05, .3)
    b, v = T['bench'], T['vending']
    k.cladding(s, HB[0], 63.12, .1, CH, [1, 1.1, 1.1], [.5, 1.7, .7], ('dark', 'dark', 'dark', 'slate', 'wall', 'slate', 'wall', 'slate', 'wall'), .05, .3)
    k.cladding(s, 63.14, HB[3], .1, CH, [1.7, .8], [2.2, .7], ('dark', 'slate', 'slate', 'wall'), .05, .3)
    bench(k, b, '-z')
    k.board(s, 61.65, 1.72, 2.3, .98, 'ЯРУС 7', 'c-board', sub='КВАРТИРЫ 7-116 … 7-122', d=-.05, tag='7', note='120 М НАД ПОРТОМ', spill=(0xffb43c, 9))
    k.machine(v, '-z', 'rust')
    k.area(((v[0] + v[3]) / 2, 1.35, v[2] - .1), (0, -.25, -1), .9, 1.1, 0xcfe6ff, 6)
    tub(k, T['tub'])
    # The window: a sill to lean on, a rail, cut corners.
    o = PLAN['openings']['hall_window']
    t0, t1, y0, y1 = o[2], o[5], o[1], o[4]
    e.box(CZ1 + .34, HB[5] + .1, -.1, y0 - .06, .04, .5, 'slate', .02)
    k.hatch(e, CZ1 + .5, HB[5] - .15, .22, .40, 'mustard', .32, .036)
    e.box(CZ1 + .34, HB[5] + .1, y0 - .06, y0, -.10, .5, 'dark', .015)
    e.box(CZ1 + .34, HB[5] + .1, y0 - .05, y0 - .02, -.115, -.08, 'mustard', .005)
    e.box(CZ1 + .34, HB[5] + .1, y1, CH + .1, .0, .5, 'dark', .02)
    e.box(CZ1 + .34, t0 + .02, y0, y1, .0, .5, 'dark', .02)
    e.box(t1 - .02, HB[5] + .1, y0, y1, .0, .5, 'dark', .02)
    for u, g in ((t0, 1), (t1, -1)):
        e.slab((u - g * .02, y1 - .30), (u + g * .32, y1 + .04), .10, .06, .40, 'dark', .015)
    m = (t0 + t1) / 2
    e.box(m - .025, m + .025, y0, y1, .18, .30, 'dark', .008)
    e.tube((t0 + .05, 1.06, -.12), (t1 - .05, 1.06, -.12), .026, 'steel', n=10)
    for t in (t0 + .2, t1 - .2):
        e.box(t - .015, t + .015, y0, 1.05, -.135, -.105, 'dark', .004)
    k.area((CX1 + .2, (y0 + y1) / 2, m), (-1, -.25, 0), 1.3, 1.4, DAY, 7)
    # A broken ring of light under the ceiling, as in the hall below.
    c = np.array((62.55, CH - .16, -65.45))
    P = [c + np.array((math.cos(math.tau * (i + .5) / 6) * .78, 0, math.sin(math.tau * (i + .5) / 6) * .78)) for i in range(6)]
    for i in range(6):
        if i == 4:
            continue
        u, g = P[i], P[(i + 1) % 6]
        u, g = u + (g - u) * .05, g + (u - g) * .05
        k.bar(u + (0, .03, 0), g + (0, .03, 0), .09, .05, 'dark', cut=.010)
        k.bar(u, g, .040, .026, 'warm', cut=0)
        k.tube((u + g) / 2 + (0, .05, 0), (u + g) / 2 + (0, .30, 0), .010, 'dark', n=6, caps=False)
    k.area(tuple(c - (0, .06, 0)), (0, -1, 0), 1.2, 1.2, 0xffdca4, 15)
    k.area(tuple(c - (0, .40, 0)), (0, 1, 0), 2.0, 1.4, 0xffdca4, 5)
    for i, (u, g) in enumerate(((HB[0], 61.7), (61.7, 63.5), (63.5, HB[3]))):
        k.box((u + .03, CH + .02, CZ1 + .04), (g - .03, CH + .14, HB[5] - .02), ('wall', 'slate', 'wall')[i], .03)


# ---------------------------------------------------------------- what moves

def car(k):
    """The lift's car: a glass cage in a dark frame with yellow corners, its works over the roof and under the floor."""
    x0, _, z0, x1, h, z1 = CAR
    out = [(64.9, 1.65, -73.4), (65.2, 1.65, -65.5), (60, -60, -67.7), (74, -60, -72), (60, 40, -67.7), (80, 0, -90), (90, 6, -50), (67.8, -9, -64), (67.8, 9, -72)]
    k.room('car', 32 * FINE, sun=1, eyes=grid(CAR, .8, (1.65, .9), .3) + [(x, 1.65, z) for x in (65.7, 64.5, 62.5) for z in (-68.4, -67.7, -67)] + out)
    w, d = x1 - x0, z1 - z0
    # The floor: plates in a dark frame, the yellow line runs in, hatching at the sill.
    k.box((x0, -.06, z0), (x1, -.03, z1), 'dark', 0)
    k.plates([x0 + .20, x0 + 1.55, x1 - .14], [z0 + .14, -68.2, -67.2, z1 - .14], y=0, deep=.04, gap=.006)
    for p, q in (((x0, z0), (x1, z0 + .13)), ((x0, z1 - .13), (x1, z1)), ((x1 - .13, z0 + .13), (x1, z1 - .13))):
        k.box((p[0], -.05, p[1]), (q[0], .12, q[1]), 'dark', .012)
        k.box((p[0] + .01, .105, p[1] + .01), (q[0] - .01, .128, q[1] - .01), 'mustard', .005)
    k.box((x0, -.05, z0 + .13), (x0 + .18, .002, z1 - .13), 'hazard', .004)
    n = k.ground(0, '-z')
    k.stripe(n, x0 + .21, x0 + 1.54, -LEAD_Z - .12, -LEAD_Z + .12, 'mustard')
    k.box((x0 + 1.56, .0, LEAD_Z - .30), (x1 - .40, .012, LEAD_Z + .30), 'grate', 0)
    # Under it: the frame, two beams, the lamps that show the car from below.
    for z in (z0 + .2, z1 - .5):
        k.box((x0 + .1, -.34, z), (x1 - .1, -.06, z + .3), 'mustard', .03)
    k.box((x0 + 1.2, -.3, z0 + .5), (x0 + 2, -.06, z1 - .5), 'dark', .03)
    k.box((x0 + .5, -.35, z0 + .3), (x1 - .5, -.34, z0 + .4), 'warm', 0)
    k.box((x0 + .5, -.35, z1 - .4), (x1 - .5, -.34, z1 - .3), 'warm', 0)
    # The corners: posts with a lamp, cut corners over and under the glass.
    for x, z in ((x0, z0), (x0, z1 - .14), (x1 - .14, z0), (x1 - .14, z1 - .14)):
        k.box((x, 0, z), (x + .14, h, z + .14), 'dark', .025)
        inner = z + .14 if z < z0 + 1 else z
        k.box((x + .055, .62, inner - .004), (x + .085, h - .62, inner + .004), 'amber', 0)
    for z, g in ((z0, 1), (z1, -1)):
        v = k.side([x0, 0, z, x1, h, z], '-z' if g > 0 else '+z')
        v.box(x0 + w / 2 - .03, x0 + w / 2 + .03, .12, h - .1, -.07, .0, 'dark', .008)
        for a, c in ((x0 + .13, x0 + w / 2 - .02), (x0 + w / 2 + .02, x1 - .13)):
            for u, s in ((a, 1), (c, -1)):
                v.slab((u - s * .02, h - .40), (u + s * .34, h - .06), .10, -.075, -.005, 'mustard', .012)
                v.slab((u - s * .02, .72), (u + s * .22, .48), .08, -.075, -.005, 'dark', .010)
            v.box(a, c, .13, .52, -.05, -.02, 'slate', .012)
            k.hatch(v, a + .10, c - .10, .22, .36, 'mustard', .22, -.054)
        k.tube((x0 + .12, 1.0, z + g * .15), (x1 - .15, 1.0, z + g * .15), .024, 'mustard', n=12)
        for x in (x0 + .3, x0 + w / 2, x1 - .4):
            k.box((x - .012, .97, z + g * .02 if g > 0 else z - .15), (x + .012, .99, z + .15 if g > 0 else z - .02), 'dark', .003)
    v = k.side([x0, 0, z0, x1, h, z1], '+x')
    for z in (z0 + d * .26, z1 - d * .26):
        v.box(z - .025, z + .025, .12, h - .1, -.07, .0, 'dark', .008)
    for a, c in ((z0 + .13, z0 + d * .26 - .02), (z0 + d * .26 + .02, z1 - d * .26 - .02), (z1 - d * .26 + .02, z1 - .13)):
        v.box(a, c, .13, .52, -.05, -.02, 'slate', .012)
    for u, s in ((z0 + .13, 1), (z1 - .13, -1)):
        v.slab((u - s * .02, h - .40), (u + s * .34, h - .06), .10, -.075, -.005, 'mustard', .012)
    k.tube((x1 - .15, 1.0, z0 + .15), (x1 - .15, 1.0, z1 - .15), .024, 'mustard', n=12)
    # The panel's post by the north side; the page draws its screen.
    k.box((x0 + .34, .13, z0 + .05), (x0 + .86, 1.64, z0 + .11), 'dark', .02)
    k.box((x0 + .33, 1.60, z0 + .045), (x0 + .87, 1.66, z0 + .16), 'mustard', .010)
    for i, m in enumerate(('amber', 'cyan', 'red')):
        k.tube((x0 + .5 + i * .1, 1.16, z0 + .108), (x0 + .5 + i * .1, 1.16, z0 + .122), .022, m, n=14)
    k.hatch(k.side([0, 0, z0 + .11, 0, 0, 0], '-z'), x0 + .40, x0 + .80, .30, .40, 'mustard', .16, -.004)
    # Overhead: a frame, a mesh in the middle, two lines of light with a slant on each side.
    k.box((x0, h - .10, z0), (x1, h + .04, z0 + .18), 'dark', .015)
    k.box((x0, h - .10, z1 - .18), (x1, h + .04, z1), 'dark', .015)
    k.box((x1 - .18, h - .10, z0 + .18), (x1, h + .04, z1 - .18), 'dark', .015)
    k.box((x0, h - .16, z0 + .12), (x0 + .18, h + .04, z1 - .12), 'dark', .015)
    k.box((x0 + .1, h + .04, z0 + .1), (x1 - .1, h + .12, z1 - .1), 'dark', 0)
    k.box((x0 + .30, h - .015, LEAD_Z - .42), (x1 - .30, h + .0, LEAD_Z + .42), 'grate', 0)
    for s in (-1, 1):
        z = LEAD_Z + s * .56
        k.box((x0 + .28, h - .06, z - .13), (x1 - .28, h + .05, z + .13), 'slate', .02)
        k.box((x0 + .40, h - .072, z - .045), (x1 - .40, h - .058, z + .045), 'warm', 0)
        k.obox(((x0 + x1) / 2, h - .04, LEAD_Z + s * 1.0), (w - .56, .05, .58), 'wall', rx=s * .16, cut=.015)
    k.box((x0 + .2, h + .12, z0 + .3), (x1 - .2, h + .34, z0 + .55), 'mustard', .03)
    k.box((x0 + .2, h + .12, z1 - .55), (x1 - .2, h + .34, z1 - .3), 'mustard', .03)
    k.box((x0 + 1, h + .12, z0 + .6), (x0 + 2.2, h + .44, z1 - .6), 'dark', .04)
    for z in (z0 + 1.05, z1 - 1.05):
        k.tube((x0 + 1.6, h + .6, z - .05), (x0 + 1.6, h + .6, z + .05), .3, 'steel', n=24)
        k.tube((x0 + 1.6, h + .6, z - .07), (x0 + 1.6, h + .6, z + .07), .08, 'dark', n=16)
    k.spot((x0 + w / 2, h - .08, (z0 + z1) / 2), (x0 + w / 2, 0, (z0 + z1) / 2), 0xffc890, 1.2 * math.pi * 2.5 ** 2, angle=112, soft=.9, air=.35)
    k.area((x0 + w / 2, 1.2, (z0 + z1) / 2), (0, 1, 0), 1.6, 1.6, 0xffc890, 4)


def leaves(k):
    """The doors that slide, each a mesh of its own: the page moves them."""
    x0, _, z0, x1, y1, z1 = PLAN['door']['leaf']
    k.room('door', 40)
    k.box((x0 - .02, .004, z0), (x1 + .02, y1, z1), 'dark', .01)
    # To the corridor the yellow leaf of the block, to the flat a pale one with red hatching.
    v, w = k.side([0, 0, z1, 0, 0, 0], '-z'), k.side([0, 0, 0, 0, 0, z0], '+z')
    m = (x0 + x1) / 2
    v.box(x0 + .05, x1 - .05, .22, y1 - .06, -.018, .01, 'mustard', .02)
    v.box(x0 + .05, x1 - .05, .02, .20, -.022, .01, 'steel', .01)
    v.box(m - .16, m + .16, 1.18, 1.72, -.030, .0, 'dark', .02)
    v.box(m - .11, m + .11, 1.24, 1.66, -.036, -.02, 'window', 0)
    k.hatch(v, x0 + .12, x1 - .12, .30, .42, 'soot', .2, -.022)
    w.box(x0 + .05, x1 - .05, .06, 1.02, -.018, .01, 'pale', .03)
    w.box(x0 + .05, x1 - .05, 1.06, y1 - .06, -.018, .01, 'pale', .03)
    k.hatch(w, x0 + .14, x1 - .14, .16, .32, 'rust', .22, -.022)
    w.box(m - .16, m + .16, 1.40, 1.80, -.030, .0, 'dark', .02)
    w.box(m - .11, m + .11, 1.45, 1.75, -.036, -.02, 'window', 0)
    w.box(x0 + .14, x0 + .18, .92, 1.26, -.050, -.012, 'steel', .008)
    # The lift's leaves in their open places: one a side at the floor's shaft, two a side at the car.
    zm = (PASS[2] + PASS[5]) / 2
    for name, x, lo, wd in (('shaft', 65.92, 1.24, 1.3), ('car', CAR[0] + .1, .84, .66), ('car-far', CAR[0] + .04, .84, .66)):
        for s in (-1, 1):
            k.room(f'{name}-leaf{"-n" if s < 0 else "-s"}', 30, sun=0 if name == 'shaft' else 1)
            a, c = sorted((zm + s * lo, zm + s * (lo + wd)))
            k.box((x - .02, .01, a), (x + .02, 2.4, c), 'dark', .006)
            q = a if s > 0 else c
            for f in (-1, 1):
                p = k.side([0, 0, 0, x - .02, 0, 0], '+x') if f < 0 else k.side([x + .02, 0, 0, 0, 0, 0], '-x')
                p.box(a + .06, c - .06, .06, .86, -.012, .004, 'slate', .012)
                p.box(a + .06, c - .06, 1.10, 2.34, -.012, .004, 'wall', .012)
                p.box(a + .06, c - .06, .89, 1.07, -.014, .004, 'mustard', .008)
                k.hatch(p, a + .10, c - .10, .93, 1.03, 'soot', .16, -.017)
                if name != 'car-far':
                    p.box((a + c) / 2 - .10, (a + c) / 2 + .10, 1.46, 1.98, -.020, .0, 'dark', .015)
                    p.box((a + c) / 2 - .06, (a + c) / 2 + .06, 1.52, 1.92, -.026, -.012, 'window', 0)
                p.box(q - .035 if s < 0 else q, q if s < 0 else q + .035, .02, 2.38, -.016, .0, 'hazard', 0)
    for q in k.rooms:
        if q['name'] == 'door' or 'leaf' in q['name']:
            q['moving'] = True


def main():
    k = City('home', 71, PLAN['rooms'], paint={'cloth': (.052, .056, .056), 'blanket': (.026, .066, .128), 'linen': (.52, .50, .45), 'grate': (.062, .062, .065)}, glow={'warm': 13, 'cold': 11, 'cyan': 4, 'amber': 7})
    flat(k)
    corridor(k)
    car(k)
    leaves(k)
    for i in range(len(FANS)):
        blades(k, i)
    # Specks that catch the light where people stand and walk.
    for name, box in (('flat', FB), ('corridor', CB), ('corridor', HB), ('car', CAR)):
        into(k, name)
        for x, y, z in grid(box, 1.8, (1.15,), .6):
            if not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[4] > 1.1 for t in T.values()):
                k.probe((x, y, z))
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (4096, 1024), 'nocull': (4096, 1024)}.get(MODE, (4096, 2048)))
    # The tower round the rooms, its face with the two windows and the lift's door.
    top = H + .75
    blocks = [[10, -120, -96, 66, -1.3, -48], [10, top, -96, 66, 40, -48], [10, -1.3, -96, 40.9, top, -48], [40.9, -1.3, -96, 66, top, -77], [40.9, -1.3, -63.2, 66, top, -48]]
    face, holes = [65.62, -1.3, -77, 66, top, -63.2], sorted(PLAN['openings'].values(), key=lambda q: q[2])
    z = face[2]
    for o in holes:
        blocks += [[face[0], face[1], z, face[3], face[4], o[2]], [face[0], face[1], o[2], face[3], o[1] - .02, o[5]], [face[0], o[4] + .02, o[2], face[3], face[4], o[5]]]
        z = o[5]
    blocks.append([face[0], face[1], z, face[3], face[4], face[5]])
    # The lift's door is shut while the car is away. The car is lit lower down in the open air:
    # slats on the sun's way leave it a quarter of the light that the flat needs for its patch.
    blocks.append([66.02, 0, -69.2, 66.06, 2.7, -66.2])
    blocks += [[69.5, -34.6, -65 + .3 * i, 77, -34.5, -64.78 + .3 * i] for i in range(30)]
    lift = [i for i, q in enumerate(k.rooms) if q['name'].startswith('car')]

    def lower(dy):
        for p in k.prims:
            if int(p[2]) in lift:
                p[5] += dy
        for lamps in (k.spots, k.areas):
            for i, (p, *q) in enumerate(lamps):
                if p[0] > CAR[0]:
                    lamps[i] = ((p[0], p[1] + dy, p[2]), *q)
    lower(-40)
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1400), sky=(.20, .158, .118), sun=13)
    lower(40)
    k.write(HERE)


main()
