"""«Двор 7», the first main place of the walk (city stage 1, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_court.py -- [grey|draft|final|nocull]

The way out of the house: a yard cut 12 m deep into the port's body, open to
the sky. Compared with Lorville's Metro Square and Leavsden Square in ПВ-050:
two walls lean over it, a lattice bridge crosses it, a cold flood lamp shines
down into it from the block across the roofs, and in the gap stands a tower of
the city in the haze. Along the edges it is warm and low: the noodle bar on a
deck, the laundry, the house's door, a stair to the gallery.

The open air is cut in hub.json (court, court_gap, court_roof_*), the levels
in court.json; both make the colliders too (tools/gen-places.mjs).
Writes court_parts.bin, court_parts.json and court_light.webp.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import AMBER, COLD, FLOOD, WARM, City, grid  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'court.json'), encoding='utf8'))
BAR = json.load(open(os.path.join(HERE, 'stores.json'), encoding='utf8'))['noodles']  # where the gameplay's tray, till and cook stand
MASS = json.load(open(os.path.join(HERE, 'masses.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in HUB['rooms']}
X0, _, Z0, X1, _, Z1 = R['court']['box']
G0, _, _, G1, ROOF, _ = R['court_gap']['box']
ROOF = 12.0
UP = PLAN['gallery']
DENS = 21  # texels of light on a metre
LEAN = 7.4  # where the two walls begin to lean over the yard
DX0, _, DZ0, DX1, DY, _ = PLAN['deck']
# The flood lamp on the corner of the block across the roofs, and the middle of its patch.
LAMP, PATCH = (52.4, 37.0, 5.0), (43.4, 0, -42.8)


def eyes():
    """Where people stand: the floor, the deck, the stair, the gallery, the mouths of the two ways."""
    out = [p for p in grid([X0, 0, Z0, X1, 0, DZ0 - 1.4], 1.9, (1.65, .9))]
    out += [(x, y, z) for x, y, z in grid([X0, 0, DZ0 - 1, DX0, 0, Z1], 1.6, (1.65,))]
    out += [(x, y + DY, z) for x, y, z in grid([DX0, 0, DZ0, DX1, 0, -35.2], 1.9, (1.65, 1.2))] + [(44.5, DY + 1.2, -33.5), (46.5, DY + 1.2, -33.5)]
    out += [(53.2, 1.65 + DY + (UP - DY) * k, -37.4 - 5.4 * k) for k in (0, .25, .5, .75, 1)]
    out += [(x, UP + 1.65, -47.2) for x in (39, 41.5, 44, 46.5, 49, 51.5, 53)] + [(38.7, UP + 1.65, z) for z in (-45, -42.5, -40, -37.5, -35, -32.8)] + [(x, UP + 1.65, -37.7) for x in (41, 44, 47, 50, 52.8)]
    out += [(47.2, 1.65, z) for z in (-49, -52, -56)] + [(x, 1.65, -41.6) for x in (37, 34, 30, 24, 18)]
    return out


# From a ship and from the roofs: few points, or every hidden face would stay.
AIR = [(46, 30, -38), (45, 70, -20), (30, 40, -10), (60, 40, -12), (46, 24, 4), (10, 60, 30), (47, 130, 40), (90, 90, 30), (-60, 110, -20)]


def floor(k):
    """Plates of the two ways and of the field between them, inlaid rails, words for those who come out of each door."""
    k.dens = 38  # the flood's hard patch and the bridge's lattice lie here
    xs, zs = [38, 40.0, 42.0, 44.0, 46.0, 48.4, 50.2, 52.1, 54], [-48, -46.4, -44.6, -42.8, -40.4, -38.95]
    south = [-38.95, -37.4, -35.6, -33.8, -32]
    k.box((X0 - .4, -.5, Z0 - .4), (X1 + .4, -.07, Z1 + .4), 'soot', 0, dens=2)
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            k.box((a + .012, -.07, c + .012), (b - .012, 0, d - .012), 'plate', .012)
    for a, b in ((38, 40.3), (40.3, 42.6)):
        for c, d in zip(south, south[1:]):
            k.box((a + .012, -.07, c + .012), (b - .012, 0, d - .012), 'plate', .012)
    # The gutter at the foot of the deck: grates over a warm light.
    for a, b in ((42.6, 43.6), (48.4, 50.4), (50.4, 52.4)):
        k.box((a + .03, -.035, DZ0 - 1.5), (b - .03, -.005, DZ0 - .75), 'grate', 0)
        k.box((a + .012, -.07, DZ0 - .72), (b - .012, 0, DZ0 - .012), 'plate', .012)
        k.box((a + .1, -.3, DZ0 - 1.2), (b - .1, -.27, DZ0 - 1.05), 'amber', 0)
        for z in (DZ0 - 1.55, DZ0 - .75):
            k.box((a, -.05, z), (b, .004, z + .05), 'steel', .004)
    # Rails along the two ways.
    for x in (46.0, 48.4):
        k.box((x - .025, -.04, Z0), (x + .025, .004, -42.8), 'steel', .004)
    for z in (-42.8, -40.4):
        k.box((X0, -.04, z - .025), (46.0 if z < -42 else 48.4, .004, z + .025), 'steel', .004)
    n, s, e, w = (k.ground(0, u) for u in ('-z', '+z', '+x', '-x'))
    k.dens = 40
    # The yellow lead: out of the house, then west to the port.
    e0 = .014  # half a seam: the paint ends where a plate ends
    for a, b in ((47.8, 46.4), (46.4, 44.6), (44.6, 42.8), (42.8, 41.9)):
        k.stripe(n, 47.06, 47.30, b + e0, a - e0, 'mustard')
    for a, b in ((38.5, 40), (40, 42), (42, 44), (44, 46), (46, 47.314)):
        k.stripe(n, a + e0, b - e0, 41.66, 41.9, 'mustard')
    # For those who leave the house: the port to the right. t of a ground is measured to the right of who reads: here -x.
    k.word(s, -45.0, -45.6, .78, 'ПОРТ', wide=.86, at='left')
    k.chevron(s, -42.05, -45.21, .62, way=2)
    k.word(s, -45.0, -46.15, .3, 'ПЛОЩАДКИ 1-9', wide=.9, at='left')
    # For those who come home: the house to the left.
    k.word(e, -42.35 - 1.05, 40.15, .72, 'БЛОК 7', wide=.86, at='middle')
    k.chevron(e, -45.75, 40.5, .6, way=-2)
    # Hatching where a way ends: before the steps, at the mouth of the passage.
    k.hatch(n, 43.6, 48.4, 39.02, 39.3, 'ink', .42)
    k.hatch(w, 39.0, 44.0, -39.25, -38.98, 'ink', .42)
    for x, z, a, b in ((38.25, -47.75, 1, 1), (45.75, -44.85, -1, -1), (49.0, -43.0, 1, -1), (53.7, -39.3, -1, -1)):
        k.box((x, 0, z), (x + a * .5, .003, z + b * .06), 'ink', 0)
        k.box((x, 0, z), (x + a * .06, .003, z + b * .5), 'ink', 0)
    k.dens = DENS


def north(k, b):
    """The foot of tower 7: the house's door between two leaning piers, the big number in the flood's light."""
    w = k.side(b, '-z')
    for a, c, lo, hi in ((X0 - .3, 45.6, -.1, ROOF), (48.8, X1 + .3, -.1, ROOF), (45.6, 48.8, 2.85, ROOF)):
        w.box(a, c, lo, hi, .52, .62, 'dark', 0)
    # West of the door: the number.
    w.box(X0, 44.4, 0, .5, -.1, .5, 'dark', .04)
    k.cladding(w, 40.0, 44.3, .56, 4.55, 1, 1, 'wall', -.02, .4, cut=.05)
    k.word(w, 42.15, 1.0, 3.0, '7', 'ink', -.026, wide=1.0, dens=30)
    k.word(w, 40.35, .72, .17, 'ЖИЛОЙ БЛОК · КАСКАД', 'ink', -.026, at='left', dens=60)
    k.louvre(w, 38.15, 39.5, .8, 3.0, .0, .3)
    w.box(38.05, 39.9, .56, 4.55, .3, .5, 'slate', .02)
    w.box(39.62, 39.84, .6, 4.3, .02, .34, 'dark', .03)
    w.box(39.70, 39.76, 1.0, 3.9, -.0, .05, 'signal', 0)
    # The piers that carry the gallery: they lean back from the floor to the wall.
    for x in (44.82, 49.58):
        k.bar((x, -.1, -46.98), (x, UP - .2, -47.6), .84, .62, 'dark', up=(0, 0, 1), cut=.05)
        k.bar((x, .5, -46.66), (x, UP - .5, -47.24), .3, .06, 'mustard', up=(0, 0, 1), cut=.02)
        k.box((x - .5, 0, -47.9), (x + .5, .42, -46.62), 'dark', .06)
        k.box((x - .51, .3, -47.0), (x + .51, .42, -46.60), 'hazard', .02)
        k.box((x - .46, UP - .55, -48.0), (x + .46, UP - .2, -46.6), 'mustard', .03)
    # The door of the house.
    k.gate(w, 45.7, 48.7, 2.8, corner=.6, jamb=.42, d0=-.6, d1=.4, lit='warm', hatch=True)
    w.box(45.3, 49.1, 3.24, 4.6, -.02, .4, 'slate', .04)
    k.board(w, 47.2, 3.92, 3.0, .62, 'ЖИЛОЙ БЛОК', 'c-name', d=-.12, tag='7')
    # East of the door: the lit board of the house, trays over it.
    w.box(50.2, X1, 0, .5, -.1, .5, 'dark', .04)
    k.cladding(w, 50.15, X1, .56, 3.55, [1.0, 3.0], 1, ('slate', 'wall'), .04, .4, cut=.04)
    k.board(w, 52.05, 2.35, 2.6, 1.35, 'ЖИЛОЙ БЛОК', 'c-board', sub='КВАРТИРЫ 7-001 … 7-240', d=-.06, tag='7', arrow='<', note='КАСКАД · ЯРУС 0', spill=(0xffb43c, 9))
    k.mains(w, 50.1, X1, 3.62, [(.09, 'rust'), (.06, 'steel'), (.06, 'steel'), (.11, 'slate')], d=.12, step=1.9)
    # Over the gallery the tower begins: tall blank fields, a door of the works, one red line.
    k.cladding(w, X0, X1, UP + .1, LEAN + .1, [2.6, 3.3, 3.3, 2.0, 2.7, 2.1], 1, ('slate', 'wall', 'slate', None, 'wall', 'slate'), .1, .35, cut=.04)
    w.box(49.24, 51.16, UP, LEAN + .1, .3, .5, 'slate', .03)
    k.door(w, 49.45, 50.65, UP, d=.16)
    w.box(X0, X1, LEAN + .14, LEAN + .62, -.12, .5, 'dark', .05)
    k.lampline(w, 40.9, 43.5, LEAN + .38, 'signal', -.14, .045)
    intakes(k, w)
    return w


def intakes(k, w):
    """The tower breathes over the yard: three mouths with slats, a warm light deep in them. The tower's own face is at z -48 from y 8 up, so all this stands before it."""
    lo, hi = LEAN + .62, ROOF + .05
    w.box(X0, X1, lo - .1, hi, -.06, -.01, 'soot', 0)
    a, c, n = 41.0, 50.0, 3
    for t0, t1, m in ((X0, 39.4, 'slate'), (39.4, a - .1, 'wall'), (c + .1, 51.6, 'wall'), (51.6, X1, 'slate')):
        k.cladding(w, t0, t1, lo + .05, hi, 1, [1.5, 1], (m, 'dark'), -.2, .16, cut=.04)
    step = (c - a) / n
    for i in range(n):
        t0, t1 = a + step * i + .28, a + step * (i + 1) - .28
        k.gate(w, t0, t1, hi - .5, corner=.55, jamb=.46, d0=-.62, d1=-.04, lip='mustard' if i == 1 else 'steel', lit=None, y0=lo + .62, hatch=False)
        w.box(t0 - .3, t1 + .3, lo + .02, lo + .62, -.7, -.04, 'dark', .05)
        k.hatch(w, t0 + .1, t1 - .1, lo + .2, lo + .44, 'ink', .4, d=-.704)
        k.louvre(w, t0 - .1, t1 + .1, lo + .55, hi - .4, -.42, .34, mat='slate', back='wall', pitch=.27, tilt=.75, rim=None)
        # The light inside lies on the back of the slats and on the wall behind them.
        k.area(w.p((t0 + t1) / 2, lo + .72, -.14), (0, 1, .12), t1 - t0 - .3, .1, AMBER, 26, spread=130)
    # Their hood: one long yellow beam under the roof's edge.
    w.box(X0, X1, hi - .1, hi + .26, -.86, -.02, 'dark', .05)
    w.box(X0, X1, hi + .02, hi + .14, -.9, -.84, 'mustard', .015)


def west(k, b):
    """The mouth of the passage to the port, the gallery over it."""
    w = k.side(b, '-x')
    for a, c, lo, hi in ((Z0 - .3, -44.45, -.1, LEAN + .3), (-38.55, Z1 + .3, -.1, LEAN + .3), (-44.45, -38.55, 4.42, LEAN + .3)):
        w.box(a, c, lo, hi, .52, .62, 'dark', 0)
    k.gate(w, -44.1, -38.9, 4.0, corner=1.1, jamb=.62, d0=-.75, d1=.12, lit='cold')
    # North of it: mains that rise, a cabinet.
    w.box(Z0, -44.8, 0, .4, -.05, .5, 'dark', .04)
    k.cladding(w, Z0, -44.9, .45, 4.7, 2, 1, ('slate', 'wall'), .1, .4)
    for i, (r, m) in enumerate(((.13, 'rust'), (.08, 'steel'), (.08, 'steel'))):
        z = -47.4 + i * .36
        w.tube((z, .1, -.02), (z, UP - .15, -.02), r, m, n=14, caps=False)
        for y in (.7, 2.4, 4.1):
            w.tube((z, y - .05, -.02), (z, y + .05, -.02), r * 1.2, 'dark', n=14)
    w.box(-46.3, -45.1, .9, 2.5, -.12, .12, 'dark', .04)
    w.box(-46.2, -45.2, 1.0, 2.4, -.14, .0, 'slate', .02)
    w.box(-45.4, -45.28, 2.2, 2.32, -.15, -.1, 'cyan', 0)
    # South of it, under the gallery: a shut door of the works, mains along the wall.
    w.box(-38.2, Z1, 0, .4, -.05, .5, 'dark', .04)
    k.cladding(w, -38.1, Z1, .45, 3.1, [1.3, 2.6, 2.2], 1, ('slate', 'wall', 'slate'), .1, .4)
    k.word(w, -35.45, 1.75, .8, '7-С', 'ink', .094, dens=30)
    k.mains(w, -38.1, Z1, 3.25, [(.14, 'rust'), (.07, 'steel'), (.07, 'steel'), (.1, 'slate')], d=.05, step=2.0)
    k.lampline(w, -37.2, -33.0, 4.55, 'warm', -.9, .05, parts=2, gap=.5)
    # Over the gallery: blank fields, a louvre, a lit door at its end.
    k.cladding(w, Z0, Z1, UP + .1, LEAN + .1, [3.2, 2.4, 3.8, 3.0, 2.0, 1.6], 1, ('slate', None, 'wall', 'slate', None, 'dark'), .1, .35, cut=.04)
    k.louvre(w, -44.8 + .1, -42.4 - .1, UP + .3, LEAN - .1, .1, .3)
    w.box(-35.5, -33.7, UP + 2.2, LEAN + .1, .1, .4, 'dark', .03)
    w.box(-35.2, -34.0, UP, UP + 2.15, .34, .42, 'mustard', .03)
    w.box(-34.95, -34.25, UP + 1.2, UP + 1.8, .32, .36, 'window', 0)
    return w


def east(k, b):
    """The rental corner, the stair and what is shut in under it."""
    w = k.side(b, '+x')
    w.box(Z0 - .3, Z1 + .3, -.1, LEAN + .3, .52, .62, 'dark', 0)
    w.box(Z0, -42.8, 0, .4, -.05, .5, 'dark', .04)
    k.cladding(w, Z0, -42.7, .45, 4.7, [1.5, 2.3, 1.5], [3, 1.1], ('slate', 'wall', 'slate', 'slate', 'slate', 'slate'), .1, .4)
    k.lampline(w, -46.3, -43.1, 4.55, 'cold', -.7, .05, parts=1)
    # The wall that rises with the stair.
    k.cladding(w, -42.7, Z1, DY, 2.44, [2.7, 2.7, 2.7, 2.6], 1, ('wall', 'slate', 'slate', 'wall'), .1, .35, cut=.04)
    k.cladding(w, -42.7, Z1, UP * .5, LEAN + .1, [1.6, 2.55, 1.6, 2.5, 2.45], [2.35, 2.75], ('slate', 'wall', 'slate', 'wall', 'slate', 'wall', 'slate', None, 'slate', 'wall'), .1, .35, cut=.04)
    # The bridge ends at the dispatcher's door.
    b0, b1 = PLAN['bridge'][2], PLAN['bridge'][5]
    w.box(b0 - .1, b1 + .1, UP - .1, LEAN + .1, .3, .5, 'slate', .03)
    k.door(w, b0 + .1, b1 - .1, UP, d=.08)
    k.cladding(w, Z0, -42.7, UP + .1, LEAN + .1, [1.6, 1.9, 1.8], 1, ('wall', 'slate', 'wall'), .1, .35, cut=.04)
    f = next(q for q in PLAN['flights'] if q['id'] == 'stair')
    x0, y0, z0, x1, y1, z1 = f['box']
    k.flight([x0 + .1, y0, z0, x1 - .02, y1, z1], '-z', f['n'])
    run, rise = z1 - z0, y1 - y0
    # The cheek of the stair: a beam along it, tall fields under it.
    A, B = (x0 + .03, y0 - .12, z1 + .05), (x0 + .03, y1 - .12, z0 - .02)
    k.bar(A, B, .1, .42, 'dark', cut=.02)
    k.bar(np.add(A, (-.06, .2, 0)), np.add(B, (-.06, .2, 0)), .03, .07, 'mustard', cut=.01)
    k.bar(np.add(A, (-.055, -.08, 0)), np.add(B, (-.055, -.08, 0)), .02, .035, 'signal', cut=0)
    s = k.side([0, 0, z0, x0 + .1, 1, z1], '+x')
    n = 5
    for i in range(n):
        a, c = z0 + run * i / n, z0 + run * (i + 1) / n
        top = y1 - rise * (i + 1) / n - .45
        if top > .5:
            s.box(a + .02, c - .02, .3, top, .02, .3, ('wall', 'slate')[i % 2], .03)
    s.box(z0, z1, 0, .3, -.03, .3, 'dark', .03)
    k.box((x0 + .3, 0, z0), (x0 + .36, y1 - .3, z0 + .4), 'soot', 0)
    s.box(z0 + .02, z0 + .9, .32, 2.3, -.02, .1, 'dark', .02)
    s.box(z0 + .1, z0 + .82, .4, 2.2, -.05, .05, 'rust', .02)
    s.box(z0 + .68, z0 + .72, 1.1, 1.4, -.08, -.03, 'steel', .008)
    k.louvre(s, z0 + 1.35, z0 + 2.9, .8, 1.75, -.02, .1, rim='dark')
    # On the wall side a hand rail with a warm lamp under it, another lamp over the landing: one sees where the foot goes.
    P, Q = np.array((X1 - .02, y0 + 1.02, z1 - .1)), np.array((X1 - .02, y1 + 1.02, z0 + .1))
    k.bar(P + (-.10, .06, 0), Q + (-.10, .06, 0), .07, .05, 'mustard', cut=.012)
    k.bar(P + (-.03, -.02, 0), Q + (-.03, -.02, 0), .1, .1, 'dark', cut=.015)
    k.bar(P + (-.085, -.045, 0), Q + (-.085, -.045, 0), .02, .03, 'warm', cut=0)
    for i in range(3):
        k.area(P + (Q - P) * (i + .5) / 3 + (-.16, -.06, 0), (-.75, -.66, 0), .12, 2.0, WARM, 7, spread=160)
    # The face to the north, where the way goes under the landing.
    k.box((x0 + .1, 0, z0 - .04), (x1, y1 - .2, z0 + .02), 'slate', .02)
    # The yard's dispatcher sits over the stair, by the end of the bridge.
    z0, z1, y0, deep = PLAN['cab']
    F = k.cab(w, z0, z1, y0, deep)
    for z in (z0 + .3, z1 - .3):
        k.bar((X1 + .1, y0 - 1.3, z), (X1 - deep + .3, y0 + .02, z), .14, .2, 'mustard', cut=.02)
    k.word(w, (z0 + z1) / 2, F + .2, .27, 'ДИСПЕТЧЕР', 'ink', -deep - .004, dens=40)
    k.area(w.p((z0 + z1) / 2, F - .5, -deep - .7), (.8, .6, 0), 2.6, .1, WARM, 3)
    k.probe((X1 - 1.0, F + 1.15, (z0 + z1) / 2))
    return w


def south(k, b):
    """The deck: the noodle bar, tables, the yard's name on three calm fields; the laundry beside it."""
    w = k.side(b, '+z')
    w.box(X0 - .3, X1 + .3, -.1, 6.45, .52, .62, 'dark', 0)
    # The deck's body: red fields with a line lamp under the lip.
    k.dens = 20
    for a, c in ((DX0, 44.6), (44.6, 46.7), (46.7, 48.8), (48.8, 50.9), (50.9, 52.5), (52.5, DX1)):
        for u, v in ((DZ0, -35.6), (-35.6, -33.8), (-33.8, Z1)):
            k.box((a + .012, DY - .06, u + .012), (c - .012, DY, v - .012), 'plate', .012)
    k.box((DX0, DY - .3, DZ0), (DX1, DY - .062, Z1), 'dark', 0)
    k.dens = DENS
    d = k.side([0, 0, 0, 0, 1, DZ0], '+z')
    for a, c, n in ((DX0, 43.55, 1), (48.45, 52.5, 3)):
        k.cladding(d, a, c, .04, DY - .24, n, 1, 'rust', .05, .3, gap=.05, cut=.03)
        d.box(a, c, DY - .2, DY + .012, -.05, .3, 'dark', .02)
        d.box(a, c, DY - .05, DY + .016, -.06, -.02, 'sand', .004)
        d.box(a + .1, c - .1, DY - .25, DY - .22, .0, .03, 'signal', 0)
    e = k.side([0, 0, 0, DX0, 1, 0], '+x')
    k.cladding(e, DZ0, Z1, .04, DY - .24, 3, 1, 'rust', .05, .3, gap=.05, cut=.03)
    e.box(DZ0, Z1, DY - .2, DY + .012, -.05, .3, 'dark', .02)
    e.box(DZ0, Z1, DY - .05, DY + .016, -.06, -.02, 'sand', .004)
    f = next(q for q in PLAN['flights'] if q['id'] == 'deck')
    x0, y0, z0, x1, y1, z1 = f['box']
    k.flight([x0 + .12, y0, z0, x1 - .12, y1, z1], '+z', f['n'])
    for x in (x0, x1 - .12):
        k.bar((x + .06, -.05, z0 - .1), (x + .06, DY - .02, z1), .12, .36, 'dark', cut=.03)
        k.bar((x + .06, .15, z0 - .1), (x + .06, DY + .18, z1), .16, .05, 'mustard', cut=.012)
    # The wall behind it.
    w.box(DX0 - .2, X1, DY, DY + .3, -.04, .5, 'dark', .04)
    k.cladding(w, DX0 - .2, 48.5, DY + .34, 3.86, [2, 2, 1.7], 1, ('slate', 'wall', 'slate'), .08, .4, cut=.04)
    k.board(w, 45.4, 2.5, 2.3, 1.45, 'СМЕНА 2', 'c-poster', sub='ДОКИ · СКЛАДЫ · КРАНЫ', d=-.0, tag='crane', spill=(0xffa850, 6))
    # The yellow beam over the bar, the name over the beam.
    c = (0, 4.12, Z1 - .02)
    k.ibeam((X0, c[1], c[2]), (X1, c[1], c[2]), .34, .42, 'mustard', edge='sand', cut=.012)
    for x in np.arange(X0 + .8, X1, 2.4):
        w.box(x - .06, x + .06, 3.9, 4.34, -.16, .1, 'dark', .012)
    k.cladding(w, X0 + .1, X1, 4.42, 6.0, [4.4, 3.9, 3.9, 3.7], 1, ('slate', 'wall', 'wall', 'wall'), .02, .45, cut=.04)
    k.word(w, 45.0, 4.55, 1.28, 'ДВОР 7', 'ink', .0, deep=.05, wide=1.12, space=1.25, dens=24)
    for x in (42.4, 45.0, 47.6):
        w.box(x - .8, x + .8, 6.02, 6.1, -.62, -.46, 'dark', .02)
        w.box(x - .75, x + .75, 6.0, 6.022, -.58, -.50, 'warm', 0)
    # One long wash over the name: every letter alike.
    k.area((45.0, 6.0, Z1 - 1.0), (0, -.62, .8), 9.2, .3, WARM, 24, spread=150)
    w.box(X0, X1, 6.06, 6.5, -.3, .6, 'dark', .05)
    w.box(X0, X1, 6.46, 6.54, -.36, -.24, 'mustard', .015)
    k.hatch(w, 38.4, 42.2, 6.14, 6.4, 'ink', .4, d=-.304)
    k.lampline(w, 44.4, 52.8, 6.28, 'signal', -.32, .04, box=False, parts=2, gap=2.4)
    laundry(k, w)
    bar(k)
    return w


def laundry(k, w):
    """Warm air through a half-shut shutter: work goes on behind it."""
    a, c = 38.35, 42.3
    w.box(a - .3, a, 0, 3.4, -.08, .5, 'dark', .05)
    w.box(c, c + .3, 0, 3.4, -.08, .5, 'dark', .05)
    w.box(a - .3, c + .3, 2.75, 3.4, -.14, .5, 'dark', .05)
    y = 1.15
    while y < 2.72:
        w.box(a, c, y, y + .125, .1, .26, 'mustard' if y < 1.2 else 'steel', .035)
        y += .135
    # The room behind: machines with round doors, a cold light.
    w.box(a, c, 0, .12, .1, 2.0, 'plate', .01)
    w.box(a, c, .0, 2.7, 1.9, 2.0, 'pale', 0)
    for s in (a - .02, c + .02):
        w.box(s - .02, s + .02, 0, 2.7, .3, 2.0, 'pale', 0)
    w.box(a, c, 2.7, 2.72, .3, 2.0, 'pale', 0)
    for i in range(4):
        t = a + .5 + i * .98
        w.box(t - .44, t + .44, .12, 1.12, 1.1, 1.85, 'white', .04)
        w.tube((t, .6, 1.12), (t, .6, 1.04), .3, 'steel', n=22)
        w.tube((t, .6, 1.05), (t, .6, 1.02), .23, 'black', n=22)
        w.box(t - .36, t + .1, .98, 1.05, 1.08, 1.12, 'cyan' if i % 2 else 'amber', 0)
    w.box(a + .3, c - .3, 2.62, 2.68, .9, 1.0, 'cold', 0)
    k.area(w.p((a + c) / 2, 1.0, .5), (0, -.35, -1), 3.6, .9, COLD, 11)
    k.board(w, (a + c) / 2, 3.08, 2.8, .5, 'ПРАЧЕЧНАЯ', 'c-name', d=-.2, tag='24')


def bar(k):
    """«Лапша у колодца»: a cabin with a deep hood, a counter of steel, hobs, shelves, the menu over the cook's head. The west end of the counter is for the till and the tray (stores.json), the stools are at the east end."""
    x0, y0, z0, x1, y1, z1 = next(t['box'] for t in HUB['things'] if t['type'] == 'stall')
    r = k.r
    w = k.side([x0, y0, z0, x1, y1, z0], '+z')  # its front: d runs into the cabin
    a, c, D = x0, x1, z1 - z0
    H = y0 + 1.06
    # The counter.
    w.box(a, c, y0 + .1, H - .05, .1, .75, 'dark', .02)
    w.box(a - .03, c, H - .05, H, -.06, .8, 'steel', .014)
    w.box(a, c, y0, y0 + .1, .16, .75, 'soot', 0)
    p, q = BAR['clear']
    k.cladding(w, a, q + .2, y0 + .14, H - .16, [1.55, 1.35], 1, ('mustard', 'slate'), .04, .1, cut=.02)
    k.cladding(w, q + .2, c, y0 + .14, H - .16, 3, 1, 'rust', .04, .1, cut=.02)
    k.word(w, BAR['till']['at'][0], y0 + .44, .24, 'КАССА', 'soot', .036, wide=.95, dens=60)
    k.hatch(w, a + 1.75, q, y0 + .46, y0 + .62, 'mustard', .24, .036)
    # A dark mat under the till and the tray, in a thin yellow edge.
    w.box(p, q, H, H + .004, .04, .78, 'soot', 0)
    w.box(p, q, H, H + .006, .025, .04, 'mustard', 0)
    w.box(a + .05, c - .05, H - .1, H - .08, .02, .06, 'warm', 0)
    for t in (51.75, 52.6, 53.45):
        w.tube((t, y0, -.55), (t, y0 + .03, -.55), .17, 'dark', n=18)
        w.tube((t, y0, -.55), (t, y0 + .64, -.55), .03, 'steel', n=10, caps=False)
        w.tube((t, y0 + .62, -.55), (t, y0 + .7, -.55), .18, 'cloth', n=20)
    # Two posts and the hood: thick, with cut ends, a yellow edge.
    for t in (a + .09, c - .09):
        w.box(t - .09, t + .09, y0, y1 - .3, .0, .2, 'dark', .02)
    lo, hi = y1 - .42, y1 + .06
    w.box(a - .1, c + .02, lo + .16, hi, -.75, D, 'dark', .05)
    w.box(a - .13, c + .03, lo + .1, lo + .34, -.95, -.72, 'rust', .06)
    w.box(a - .15, c + .04, lo + .3, lo + .36, -.99, -.74, 'mustard', .02)
    w.box(a + .15, c - .15, lo + .13, lo + .16, -.6, -.5, 'warm', 0)
    w.box(a + .15, c - .15, lo + .13, lo + .16, .55, .7, 'warm', 0)
    w.box(a + .15, c - .15, lo + .13, lo + .16, 1.7, 1.85, 'warm', 0)
    k.board(w, (a + c) / 2 + .2, hi + .42, 3.9, .56, 'ЛАПША У КОЛОДЦА', 'c-food', d=-.62, spill=(0xff7a30, 9))
    for t in (a + 1.0, c - .6):
        w.box(t - .04, t + .04, hi, hi + .2, -.6, -.5, 'dark', 0)
    # Behind the counter.
    w.box(a, c, y0, y1 - .2, D - .08, D, 'pale', 0)
    w.box(a - .02, a + .06, y0, y1 - .2, .9, D, 'slate', .02)
    w.box(a + .1, c, y0, y0 + .92, D - .85, D - .1, 'steel', .02)
    for y in (1.62, 1.98):
        w.box(a + .1, c - 1.7, y0 + y - .03, y0 + y, D - .42, D - .08, 'steel', 0)
        t = a + .2
        while t < c - 1.95:
            q = r.uniform(.05, .11)
            w.tube((t + q, y0 + y, D - .24), (t + q, y0 + y + r.uniform(.12, .26), D - .24), q, r.choice(['brass', 'white', 'steel', 'teal', 'orange', 'white']), n=12)
            t += 2 * q + r.uniform(.03, .1)
    for i in range(3):
        t = a + .75 + i * 1.15
        w.tube((t, y0 + .92, D - .48), (t, y0 + 1.26, D - .48), .22, 'steel', n=20)
        w.tube((t, y0 + 1.25, D - .48), (t, y0 + 1.28, D - .48), .23, 'dark', n=20)
        w.box(t - .3, t + .3, y0 + .92, y0 + .95, D - .78, D - .18, 'black', .005)
    w.box(c - 1.5, c - .1, y0 + .95, y0 + 2.2, D - .5, D - .1, 'white', .03)
    w.box(c - 1.42, c - .18, y0 + 1.05, y0 + 2.1, D - .52, D - .48, 'black', .01)
    w.box(c - 1.36, c - .24, y0 + 1.95, y0 + 2.0, D - .54, D - .51, 'cold', 0)
    k.board(w, a + 1.75, y1 - .45, 2.6, .30, 'ЛАПША · БУЛЬОН · ЧАЙ', 'c-name', d=D - .5, tag='cup')
    # On the counter.
    for t, h, m in ((51.62, .14, 'white'), (51.84, .1, 'orange'), (52.2, .1, 'white'), (52.62, .24, 'brass'), (52.80, .2, 'teal'), (53.35, .1, 'white')):
        w.tube((t, H, .22), (t, H + h, .22), .065 if h < .2 else .045, m, n=14, r2=.085 if h < .12 else None)
    k.area(w.p((p + q) / 2, y1 - .5, .2), (0, -1, .12), q - p, .12, WARM, 13)
    k.lamp(w.p((a + c) / 2, y1 - .6, -.4), WARM, 10, 7)
    k.lamp(w.p((a + c) / 2, y1 - .6, 1.4), WARM, 9, 7)
    k.jet(w.p(a + 1.9, y0 + 1.3, D - .5), (-.2, 1.6, -.9), .12, .5, (.55, .36, .22), 1.3, speed=.7)


def gallery(k):
    """Grate decks on brackets, a rail with yellow hands, the lattice bridge over the yard."""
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
    # The lip of the gallery: a thick beam, a hatched band, the port's name over the mouth of the passage.
    x, z = 39.5, -46.5
    k.box((x, UP - .42, z - .02), (52.5, UP + .02, z + .12), 'dark', .03)
    k.box((x - .02, UP - .42, z), (x + .12, UP + .02, Z1), 'dark', .03)
    k.box((52.4, UP - .42, z), (52.52, UP + .02, -42.8), 'dark', .03)
    s = k.side([0, 0, z + .12, 0, 1, 0], '-z')
    k.hatch(s, 40.2, 43.6, UP - .32, UP - .1, 'ink', .4)
    k.hatch(s, 50.2, 52.2, UP - .32, UP - .1, 'ink', .4)
    e = k.side([x + .12, 0, 0, 0, 1, 0], '-x')
    k.board(e, -41.5, UP - .16, 4.0, .52, 'ПОРТ · ПРОХОД 1', 'c-name', d=-.06, arrow='^')
    k.box((x + .1, UP - .04, z), (x + .13, UP + .03, Z1), 'sand', .004)
    k.box((x, UP - .04, z + .1), (52.5, UP + .03, z + .13), 'sand', .004)
    for p, q in PLAN['rails']:
        k.rail(p, q, 'bars' if p[1] >= UP else 'panel')
    # Brackets under it.
    for zz in (-45.6, PLAN['bridge'][2] + .1, PLAN['bridge'][5] - .1, -34.6):
        k.bar((X0 - .1, UP - 1.3, zz), (x + .02, UP - .3, zz), .12, .16, 'mustard', cut=.02)
    for xx in (40.25, 43.95, 51.4):
        k.bar((xx, UP - 1.2, Z0 - .1), (xx, UP - .3, z + .04), .12, .16, 'mustard', cut=.02)


def lean(k):
    """The two walls that lean over the yard: long bands of different depth, yellow rafters across them."""
    L = Z1 - Z0
    m = (Z0 + Z1) / 2
    for foot, top, s in (((X0, LEAN, 0), (G0, ROOF, 0), 1), ((X1, LEAN, 0), (G1, ROOF, 0), -1)):
        w = k.slope(foot, top, (0, 0, 1))
        H = math.dist(foot, top)
        w.box(Z0 - .2, Z1 + .2, -.3, H + .2, .55, .7, 'dark', 0)
        # The nose: a heavy beam where the wall breaks, white hatching, a red signal.
        k.box((foot[0] - s * .5, LEAN - .2, Z0), (foot[0] + s * .34, LEAN + .34, Z1), 'dark', .06)
        k.box((foot[0] + s * .3, LEAN + .2, Z0), (foot[0] + s * .38, LEAN + .3, Z1), 'mustard', .015)
        q = k.side([foot[0] + s * .34, 0, 0, foot[0] + s * .34, 1, 0], '-x' if s > 0 else '+x')
        for a, b in ((-47.6, -45.0), (-36.0, -33.0)):
            k.hatch(q, a, b, LEAN - .1, LEAN + .14, 'ink', .4)
        # A trench with mains, then two calm rows, then the edge of the roof.
        k.mains(w, Z0, Z1, .42, [(.16, 'rust'), (.09, 'steel'), (.09, 'steel'), (.2, 'slate')], d=.22, step=2.6)
        w.box(Z0, Z1, 1.72, 1.92, -.1, .5, 'dark', .03)
        k.lampline(w, m - 5.4, m + 2.4, 1.82, 'signal', -.12, .05, box=False, parts=2, gap=3.4)
        k.cladding(w, Z0, Z1, 1.98, H - .55, [3.2, 2.2, 3.2, 3.2, 2.0, 2.2], 1, ('wall', 'slate', 'pale', 'wall', 'dark', 'slate'), .1, .4, cut=.05)
        k.louvre(w, Z0 + 11.9, Z0 + 13.7, 2.3, H - .9, .0, .2, rim='slate')
        for z in (Z0 + 3.2, Z0 + 5.4, Z0 + 8.6, Z0 + 11.8):
            w.box(z - .16, z + .16, .3, H + .1, -.16, .5, 'mustard', .03)
            w.box(z - .05, z + .05, .4, H, -.2, -.15, 'sand', .01)
            w.box(z - .24, z + .24, 1.6, 2.04, -.2, .3, 'dark', .03)
        # The roof's edge: a parapet with a rail.
        x = top[0]
        k.box((x - s * .7, ROOF - .5, Z0), (x + s * .06, ROOF + .32, Z1), 'dark', .05)
        k.box((x - s * .0, ROOF + .22, Z0), (x + s * .09, ROOF + .34, Z1), 'sand', .012)
        k.rail((x - s * .35, ROOF + .3, Z0 + .6), (x - s * .35, ROOF + .3, Z1 - .3), 'bars', step=2.4)


def crossing(k):
    """What crosses the yard over the heads: the lattice bridge one can walk, its cables, a run of mains behind it."""
    x0, _, z0, x1, y1, z1 = PLAN['bridge']
    z, y = (z0 + z1) / 2, y1 - .10
    k.truss((x0, y, z), (x1, y, z), 1.1, z1 - z0, 'dark', step=1.13)
    for s in (z0, z1):
        k.box((x0, y1 + 1.07, s - .05), (x1, y1 + 1.12, s + .05), 'mustard', .012)
    # Under its deck the yard's mains cross too; at both ends it lies on corbels.
    for r, m, o in ((.12, 'rust', -.42), (.07, 'steel', -.14), (.07, 'steel', .06), (.07, 'steel', .26)):
        k.tube((X0, y - .24, z + o), (X1, y - .24, z + o), r, m, n=14, caps=False)
    for i in range(6):
        x = x0 + 1.2 + (x1 - x0 - 2.4) * i / 5
        k.box((x - .05, y - .40, z - .6), (x + .05, y - .36, z + .42), 'dark', .01)
        for o in (-.6, .38):
            k.box((x - .03, y - .38, z + o), (x + .03, y, z + o + .04), 'dark', 0)
    for s in (z0 + .1, z1 - .1):
        k.bar((X1 + .1, y - 1.15, s), (X1 - 1.0, y - .08, s), .14, .2, 'mustard', cut=.02)
        k.box((x0 - .06, y - .1, s - .16), (x0 + .16, y1 + 1.2, s + .16), 'dark', .03)
    # Cables sag along it and from the walls to it.
    n = z0 - .08
    for p, q, g in (((40.6, 6.02, n), (47.0, 6.02, n), .55), ((41.0, 6.02, n - .03), (48.6, 6.02, n - .03), .38), ((47.4, 6.02, n), (52.6, 6.02, n), .5), ((46.2, 6.05, n), (53.2, 7.5, -44.6), .7), ((44.0, 6.05, n), (38.9, 7.5, -45.4), .8), ((44.6, 9.1, -44.9), (45.4, 6.05, n), .9)):
        k.cable(p, q, g, .022)
    # The mains across the gap, higher and further back.
    for y, zz, r, m in ((9.7, -45.4, .26, 'rust'), (9.75, -44.8, .12, 'steel'), (9.75, -44.45, .12, 'steel')):
        k.tube((X0 + .8, y, zz), (X1 - .8, y, zz), r, m, n=20, caps=False)
        for x in (41.4, 43.8, 46.2, 48.6):
            k.tube((x - .06, y, zz), (x + .06, y, zz), r * 1.15 + .01, 'dark', n=20)
    k.ibeam((X0 + .6, 9.25, -44.95), (X1 - .6, 9.25, -44.95), .5, .4, 'dark', cut=.02)
    k.box((46.0, 9.45, -45.75), (46.35, 10.1, -44.2), 'mustard', .03)


def roofs(k):
    """The steps of the roofs behind the name: the eye climbs them to the tower. Low plant, rails, small lamps."""
    r = k.r
    T = [R[f'court_roof_{i}']['box'] for i in (1, 2, 3)]
    for i, (x0, y0, z0, x1, _, z1) in enumerate(T):
        k.box((x0, y0 - .3, z0), (x1, y0, z1), 'slate', 0)
        n = 4 + i
        for j in range(n):
            a, c = x0 + (x1 - x0) * j / n, x0 + (x1 - x0) * (j + 1) / n
            k.box((a + .03, y0 - .02, z0 + .2), (c - .03, y0 + .05, z1 - .05), ('slate', 'dark', 'wall')[(i + j) % 3], .02)
        # The riser of the step and the edge that shines.
        top = (T[i + 1][1] if i < 2 else ROOF)
        s = k.side([0, 0, 0, 0, 1, z1], '+z')
        X = (T[i + 1][0], T[i + 1][3]) if i < 2 else (30, 60)
        k.cladding(s, min(x0, X[0]), max(x1, X[1]), y0, top, 5 + i, 1, ('slate', 'wall', 'slate', 'dark'), .0, .4)
        k.box((min(x0, X[0]), top - .02, z1 - .12), (max(x1, X[1]), top + .1, z1 + .3), 'mustard' if i == 0 else 'dark', .03)
        k.lampline(s, (x0 + x1) / 2 - 4, (x0 + x1) / 2 + 3, top - .4, ('cold', 'signal', 'amber')[i], -.02, .05, parts=1 + i, gap=2.4)
        # Its two side walls up to the roof.
        for q, x in ((-1, x0), (1, x1)):
            v = k.side([x0, 0, z0, x1, 1, z1], '-x' if q < 0 else '+x')
            v.box(z0, z1, y0, ROOF, .4, .5, 'dark', 0)
            k.cladding(v, z0, z1, y0, ROOF - .3, 2, 1, ('slate', 'wall') if i % 2 else ('dark', 'slate'), .05, .4)
            k.box((x - .4, ROOF - .3, z0), (x + .4, ROOF + .28, z1), 'dark', .04)
        # The faces that look south, beside the opening of the step before: seen from the air.
        if i:
            p = T[i - 1]
            v = k.side([0, 0, z0, 0, 1, 0], '-z')
            for a, c in ((x0 - .1, p[0]), (p[3], x1 + .1)):
                if c - a > .1:
                    k.cladding(v, a, c, y0, ROOF, 1, 1, 'slate', .0, .3)
    # Plant: housings with louvres, a duct, a fan, two masts with lamps.
    for x0, y0, z0, x1, y1, z1, m in ((41.2, 6.5, -30.2, 43.6, 7.55, -27.6, 'slate'), (48.2, 6.5, -30.8, 49.9, 7.3, -28.6, 'wall'), (39.4, 8.4, -25.2, 42.4, 9.7, -22.0, 'wall'), (48.8, 8.4, -24.6, 51.0, 9.5, -21.4, 'slate'), (37.6, 10.2, -18.4, 41.2, 11.7, -15.4, 'slate'), (49.4, 10.2, -18.2, 52.0, 11.5, -15.6, 'dark')):
        k.box((x0, y0, z0), (x1, y1, z1), m, .08)
        k.box((x0 + .1, y1, z0 + .1), (x1 - .1, y1 + .1, z1 - .1), 'dark', .03)
        k.louvre(k.side([0, 0, 0, 0, 1, z0], '+z'), x0 + .3, x1 - .3, y0 + .25, y1 - .2, -.06, .1, rim='dark')
        k.box((x0 - .02, y1 - .12, z0 - .03), (x1 + .02, y1 - .06, z0 + .0), 'mustard', .008)
    k.tube((44.6, 7.0, -31.4), (44.6, 7.0, -26.6), .24, 'rust', n=18, caps=False)
    k.tube((45.3, 6.85, -31.4), (45.3, 6.85, -26.6), .13, 'steel', n=14, caps=False)
    for z in (-30.6, -28.4):
        k.box((44.2, 6.5, z - .06), (45.6, 7.05, z + .06), 'dark', .02)
    k.tube((46.7, 6.5, -28.4), (46.7, 7.25, -28.4), .55, 'dark', n=26)
    k.tube((46.7, 7.25, -28.4), (46.7, 7.32, -28.4), .6, 'steel', n=26)
    for x, y, z, h in ((42.0, 8.4, -21.0, 3.4), (50.3, 6.5, -27.2, 3.0), (52.4, 10.2, -14.8, 3.6)):
        k.tube((x, y, z), (x, y + h, z), .05, 'dark', n=10)
        k.box((x - .1, y + h, z - .1), (x + .1, y + h + .12, z + .1), 'amber', 0)
    k.rail((41.0, 6.55, -31.8), (50.0, 6.55, -31.8), 'bars', step=1.8)
    k.rail((38.9, 8.45, -26.2), (51.1, 8.45, -26.2), 'bars', step=2.0)
    k.rail((36.6, 10.25, -19.7), (52.4, 10.25, -19.7), 'bars', step=2.2)


def tower(k):
    """The south face of tower 7 over the yard: two yellow-edged fins, calm fields between them, the number, a tray every 24 m."""
    w = k.side([10, 0, -48, 66, 1, 0], '-z')
    F = (34.6, 57.0)  # the fins
    lo, hi = ROOF, 156
    w.box(10, 66, lo, hi, -.2, .0, 'dark', 0, dens=.6)
    for t in F:
        w.box(t - .9, t + .9, lo, hi - 4, -2.6, 0, 'dark', .25, dens=1.2)
        for s in (-1, 1):
            w.box(t + s * .8, t + s * .98, lo, hi - 4, -2.72, -2.3, 'mustard', .03, dens=1.2)
        for top in (43.4, 70.4, 97.4, 124.4, 146):
            w.box(t - .12, t + .12, top - 6.5, top, -2.68, -2.5, 'signal', 0)
    rows = [lo, 17.5, 44, 50.5, 71, 77.5, 98, 104.5, 125, 131.5, hi]
    for i, (a, c) in enumerate(zip(rows, rows[1:])):
        tall = i % 2 == 1
        if tall or i == 0:
            k.cladding(w, F[0] + .95, F[1] - .95, a, c, 4, 1 if i == 0 else 3, ('slate', 'wall', 'wall', 'slate') if i == 0 else ('wall', 'slate', 'wall', 'wall', 'wall', 'wall', 'slate', 'wall'), -.75, .5, gap=.14, cut=.08, dens=2.2)
            for t0, t1, n in ((10, F[0] - .95, 4), (F[1] + .95, 66, 2)):
                k.cladding(w, t0, t1, a, c, n, 2, ('slate', 'dark', 'slate', 'wall'), -.6, .4, gap=.16, cut=.08, dens=1.2)
        else:
            # A tray: a ledge with its line of lamps, dark throats under it.
            w.box(F[0] - 1.6, F[1] + 1.6, a + 4.6, c - .1, -4.2, 0, 'dark', .3, dens=1.6)
            w.box(F[0] - 1.7, F[1] + 1.7, c - .5, c - .1, -4.34, -4.0, 'mustard', .05, dens=1.6)
            w.box(10, 66, a + .1, a + 4.5, -.5, 0, 'soot', 0, dens=.8)
            for j in range(6):
                t = F[0] + 2.2 + j * (F[1] - F[0] - 4.4) / 5
                w.box(t - 1.3, t + 1.3, a + 4.5, a + 4.62, -3.4, -2.9, 'cold' if j % 3 else 'amber', 0)
                w.box(t - 1.75, t - 1.45, a, a + 4.6, -1.8, 0, 'dark', .06, dens=1.2)
            w.box(10, 66, a + 4.7, c - .3, -1.2, 0, 'dark', .1, dens=1)
    # The number of the block: painted, 13 m high, two floods at its foot.
    k.word(w, (F[0] + F[1]) / 2, 25.5, 14, '7', 'ink', -.78, wide=1.05, dens=3)
    for t in (40.4, 51.2):
        k.flood(w.p(t, 18.4, -4.6), w.p(45.8 + (t - 45.8) * .25, 34, -.7), .5, 'cold', stem=w.p(t, 17.8, -.5))
        k.spot(w.p(t, 18.6, -4.4), w.p(45.8 + (t - 45.8) * .2, 33, -.7), 0xdcecff, 420, angle=62, soft=.9, air=0, radius=.3)
    # Mains that climb the wall between the west fin and the fields.
    for i, (r, m) in enumerate(((.34, 'rust'), (.22, 'steel'), (.22, 'rust'))):
        t = 31.9 + i * .75
        w.tube((t, lo, -1.2), (t, hi - 20, -1.2), r, m, n=12, caps=False, dens=1.5)
        for y in range(20, 130, 9):
            w.tube((t, y - .15, -1.2), (t, y + .15, -1.2), r * 1.25, 'dark', n=12, dens=1.5)


def lamps(k):
    """The light. Cold from above in one hard patch, warm and low round the edges."""
    # The flood across the roofs: a hard cold patch from the house's door to the passage; the bridge draws its lattice in it.
    d = math.dist(LAMP, PATCH)
    k.spot(tuple(p + (q - p) * .4 / d for p, q in zip(LAMP, PATCH)), PATCH, FLOOD, 1.9 * math.pi * d * d, angle=15.5, soft=.25, air=0, radius=.10)
    k.flood(LAMP, PATCH, 1.1, 'cold', stem=(54.2, 37.6, 6.6))
    dy = LAMP[1] - PATCH[1]
    sx, sz = (PATCH[0] - LAMP[0]) / dy, (PATCH[2] - LAMP[2]) / dy
    H = 24  # the shaft's plan is taken at its top
    k.beam([39.4 - sx * H, 0, -47.2 - sz * H, 47.6 - sx * H, H, -40.2 - sz * H], FLOOD, .040, slant=(sx, sz), soft=.30, foot=.12)
    # The bright haze in the south, over the roofs.
    k.area((44.5, 15.5, -13.5), (0, -.3, -1), 17, 8, 0xffdcae, 150, spread=150)
    # Out of the house, out of the passage.
    k.area((47.2, 1.5, -48.35), (0, -.12, 1), 2.7, 2.3, WARM, 17)
    k.area((37.6, 2.0, -41.5), (1, -.1, 0), 4.6, 3.2, COLD, 15)
    # Lamps with shades: over the rental corner, the crates, the door.
    for p, c, bright, a in (((52.0, 4.62, -44.2), COLD, 1.15, 86), ((39.9, 4.5, -36.0), AMBER, 1.2, 84), ((49.9, 4.5, -46.0), WARM, .8, 80)):
        x, y, z = p
        k.tube((x, y + .02, z), (x, y + .3, z), .1, 'dark', n=16)
        k.tube((x, y - .12, z), (x, y + .06, z), .24, 'dark', n=20, r2=.1)
        k.tube((x, y - .13, z), (x, y - .10, z), .2, 'cold' if c == COLD else 'warm', n=20)
        k.spot((x, y - .16, z), (x, 0, z), c, bright * math.pi * y * y, angle=a, radius=.15)
    # Over the head of the stair, on the wall.
    k.bar((X1, 7.3, -45.2), (X1 - .62, 7.36, -45.2), .06, .06, 'dark')
    k.tube((X1 - .62, 7.2, -45.2), (X1 - .62, 7.4, -45.2), .22, 'dark', n=20, r2=.09)
    k.tube((X1 - .62, 7.185, -45.2), (X1 - .62, 7.21, -45.2), .18, 'warm', n=20)
    k.spot((X1 - .62, 7.15, -45.2), (X1 - .75, UP, -45.2), WARM, .95 * math.pi * 2.2 ** 2, angle=112, air=.10, radius=.15)
    # Under the hood of the bar, over its counter; on the tables.
    k.spot((51.3, 3.35, -35.5), (51.3, .9, -36.2), WARM, 1.5 * math.pi * 6, angle=120, soft=.9, radius=.3)
    (ax, ay, az), (bx, by, bz) = PLAN['posts']
    k.lamppost(ax, az, ay, 3.7, (.45, -.89), COLD, .95)
    # The board of the ways hangs on it, for who comes out of the house.
    k.board(k.side([0, 0, 0, 0, 1, az - .16], '+z'), ax, 2.72, 1.6, .86, 'ТЕРМИНАЛ 1', 'c-board', sub='ПЛОЩАДКИ 1-9 · МАГАЗИН', d=-.02, arrow='>', note='170 М', spill=(0xffb43c, 3))
    k.board(k.side([0, 0, az + .16, 0, 1, 0], '-z'), ax, 2.72, 1.6, .86, 'ЖИЛОЙ БЛОК', 'c-board', sub='КВАРТИРЫ · ПРОКАТ', d=-.02, tag='7', arrow='>', note='КАСКАД · ЯРУС 0', spill=(0xffb43c, 3))
    for x, y, z in PLAN['kiosks']:
        k.kiosk(x, z, y, words=(('СМЕНА 2', 'ДОКИ · КРАНЫ'), ('ВОРОТА', 'РЕЙСЫ КАЖДЫЙ ЧАС'), ('ВОДА', 'БЕРЕГИТЕ КАПЛЮ'), ('СМЕНА 2', 'ДОКИ · КРАНЫ')))
    k.lamppost(bx, bz, by, 2.9, (-.55, -.83), AMBER, 1.1, lens='warm')
    # Steam: out of the gutter, out of the laundry, from the mains.
    k.jet((49.4, .0, -38.4), (-.3, 1.7, -.4), .18, .55, (.34, .20, .10), 1.1, speed=.9)
    k.jet((40.4, .55, -31.9), (.3, .5, -2.6), .55, 1.15, (.16, .16, .15), .5, speed=.6)
    k.jet((52.6, 9.8, -45.4), (-1.9, .9, .6), .06, .5, (.40, .38, .34), 1.2, speed=1.8)


def furniture(k):
    for t in HUB['things']:
        b = t['box']
        if not (X0 - .1 <= (b[0] + b[3]) / 2 <= X1 + .1 and Z0 - .1 <= (b[2] + b[5]) / 2 <= Z1 + .1) or t['type'] == 'stall':
            continue
        if t['type'] == 'crates':
            x0, y0, z0, x1, y1, z1 = b
            k.crate((x0, y0, z0), (x1, 1.0, z0 + 1.15), 'slate')
            k.crate((x0 + .1, y0, z0 + 1.25), (x1 - .1, .82, z1), 'rust', 'dark')
            k.crate((x0 + .15, 1.0, z0 + .1), (x1 - .35, y1, z0 + .85), 'wall', 'dark', .03)
        else:
            k.thing(t)
    for x, y, z in PLAN['bollards']:
        k.bollard(x, z, y)


def main():
    k = City('court', 7, HUB['rooms'], glow={'signal': 9})
    E = eyes()
    k.room('court', DENS, eyes=E + AIR, seen=600)
    b = [X0, 0, Z0, X1, 12, Z1]
    floor(k)
    north(k, b)
    west(k, b)
    east(k, b)
    south(k, b)
    gallery(k)
    lean(k)
    crossing(k)
    furniture(k)
    k.room('court_roofs', 8, sun=1, eyes=E + AIR, seen=1600)
    roofs(k)
    k.room('court_tower', 2, sun=1, eyes=E + AIR + [(47, 60, 60), (0, 90, 60), (120, 70, 80)])
    tower(k)
    k.group, k.dens = 0, DENS
    lamps(k)
    # The light where people stand and walk, on three levels.
    stuff = [t['box'] for t in HUB['things']]
    for x, y, z in grid([X0, 0, Z0, X1, 0, DZ0 - 1.5], 2.0, (1.15,), .5) + grid([X0, 0, DZ0, DX0, 0, Z1], 2.0, (1.15,), .5) + [(x, y + DY, z) for x, y, z in grid([DX0, 0, DZ0, DX1, 0, Z1], 1.9, (1.15,), .5)] + [(x, UP + 1.15, -47.2) for x in range(39, 54, 2)] + [(38.8, UP + 1.15, z) for z in range(-45, -32, 2)] + [(x, UP + 1.15, -37.7) for x in range(40, 54, 2)]:
        if not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[1] < y < t[4] + .1 for t in stuff):
            k.probe((x, y, z))
    if MODE != 'nocull':
        k.cull()
    W, H = {'grey': (2048, 1024), 'nocull': (2048, 1024)}.get(MODE, (2048, 2048))
    k.pack(W, H)
    # What only shades: the port's masses, the tower, the rooms behind the two mouths.
    blocks = [*MASS['strelka'], [10, 12, -96, 66, 156, -48.3], [X0 - 30, 0, Z0, X0 - .7, 12, Z1 + 18], [X1 + .7, 0, Z0, X1 + 30, 12, Z1 + 18], [X0 - 1, -3, Z0 - 1, X1 + 1, -.6, Z1 + 1], [30, 0, Z1 + 2.2, 60, 6, -14], [42.8, 0, Z1 + .7, 60, 6, Z1 + 2.3], [30, 3, Z1 + .7, 42.8, 6, Z1 + 2.3]]
    k.bake(blocks, samples={'grey': 64, 'nocull': 48, 'draft': 256}.get(MODE, 1200), sky=(.40, .33, .26), sun=0)
    k.write(HERE)


main()
