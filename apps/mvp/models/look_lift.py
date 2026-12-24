"""The cab of a stop's lift, for 24 people, and the leaves that close its well.

It goes behind the glass of the mast (look_isle.py) down to the gallery of the
works (look_works.py): half a minute with the roofs before the eyes, and from the
way one sees from afar a light that goes up and down. Doors on both sides across
the way: the island lies on both. y 0 is its floor; x, z from its middle.
"""
import numpy as np

import look_leg
from city import City
from look_parts import Extra, wall_at
from look_train import gain, panes, pierced

X, Z, H = 1.12, 1.07, 2.34
LX, LZ, LW = -3.10, 1.20, .90        # where it stands in the mast, half of its door
WALL = 2.50                          # the front of the mast's lift side


def leaves(k, x, s, y, name):
    """Two leaves of a landing: dark, with a slim window, shut while the cab is away."""
    w = wall_at(k, (0, y, s * WALL), (1, 0, 0), (0, 0, -s))
    for u in (-1, 1):
        a, b = sorted((LX + u * .008, LX + u * (LW + .06)))
        hole = [((a + b) / 2 - .16, (a + b) / 2 + .16, 1.05, 1.86)]
        pierced(k, w, a, b, .01, 2.15, hole, .05, .12, 'slate', .08, 'dark')
        w.box(a + .04, b - .04, .10, .90, .035, .06, 'dark', .01)
        w.box(*sorted((LX + u * .05, LX + u * .09)), .95, 1.35, .02, .06, 'orange', .008)
        q = hole[0]
        x.pane(w.p(q[0], q[2], .08), w.p(q[1], q[2], .08), w.p(q[1], q[3], .08), w.p(q[0], q[3], .08), room=name)


def make(finish, mode):
    k, x = City('look-lift', 181, [], paint=look_leg.PAINT), Extra()
    k.signs = []
    inner = [(a, y, z) for a in (-.7, 0, .7) for y in (1.2, 1.7) for z in (-.6, .6)]
    out = [(-6, y, z) for y in (-3, 1, 5) for z in (-5, 0, 5)] + [(0, 1.6, s * 2.6) for s in (-1, 1)]
    k.room('cab', 20, sun=1, eyes=inner + out, seen=400)
    k.box((-X, -.16, -Z), (X, -.05, Z), 'dark', .02)
    k.box((-X + .02, -.05, -Z + .01), (X - .02, 0, Z - .01), 'plate', .008)
    k.box((-X, H, -Z), (X, H + .12, Z), 'dark', .02)
    k.box((-.80, H - .05, -.80), (.80, H, .80), 'pale', .02)
    k.box((-.62, H - .065, -.62), (.62, H - .045, .62), 'cold', 0)
    k.spot((0, H - .10, 0), (0, 0, 0), 0xe6eef2, 13, angle=150, soft=.9, radius=.3, air=.2)
    # The side of the well: dark panels, a rest, the keys and the metres.
    w = wall_at(k, (X, 0, 0), (0, 0, 1), (1, 0, 0))
    w.box(-Z, Z, 0, H, -.05, .02, 'slate', .02)
    for a, b in ((-.98, -.02), (.02, .98)):
        w.box(a, b, .14, 1.96, -.075, -.04, 'pale', .03)
    w.box(-Z, Z, 0, .12, -.08, -.04, 'steel', .01)
    w.box(-.95, .95, .90, .96, -.17, -.10, 'wood', .02)
    for t in (-.8, .8):
        w.box(t - .02, t + .02, .90, .95, -.12, -.06, 'dark', .005)
    w.box(-.42, .42, 1.98, 2.20, -.085, -.04, 'soot', .015)
    k.word(w, 0, 2.03, .12, 'ЦЕХ 14', 'warm', -.092)
    for s in (-1, 1):
        w.box(s * .80 - .09, s * .80 + .09, 1.02, 1.50, -.10, -.06, 'dark', .015)
        for i, m in enumerate(('amber', 'pale', 'pale')):
            w.box(s * .80 - .035, s * .80 + .035, 1.08 + i * .13, 1.15 + i * .13, -.115, -.09, m, .008 if i else 0)
    # The side of the city: glass from the knee up in a light frame.
    v = wall_at(k, (-X, 0, 0), (0, 0, 1), (-1, 0, 0))
    hole = [(-Z + .12, Z - .12, .30, 2.12)]
    pierced(k, v, -Z, Z, 0, H, hole, -.05, .05, 'white', .20, 'dark')
    panes(x, v, hole, .0)
    v.box(-Z + .06, Z - .06, .92, .97, -.12, -.06, 'orange', .015)
    # The door sides: posts and a head; the inner leaves are rooms of their own.
    for s in (-1, 1):
        d = wall_at(k, (0, 0, s * Z), (1, 0, 0), (0, 0, s))
        for a, b in ((-X, -LW), (LW, X)):
            d.box(a, b, 0, H, -.05, .04, 'white', .02)
        d.box(-LW, LW, 2.14, H, -.05, .04, 'white', .02)
        d.box(-LW, LW, 2.11, 2.14, -.02, .03, 'cold', 0)
        d.box(-LW, LW, -.04, .004, -.02, .05, 'steel', .004)
    # Over and under it: the beam it hangs on, a lamp for who looks from below.
    k.box((-.9, H + .12, -.14), (.9, H + .34, .14), 'orange', .03)
    for t in (-.25, 0, .25):
        k.tube((t, H + .3, 0), (t, H + 5.5, 0), .016, 'steel', n=6, caps=False)
    k.box((-.9, -.34, -.7), (.9, -.16, .7), 'dark', .04)
    k.box((-.6, -.36, -.06), (.6, -.335, .06), 'warm', 0)
    gain(k, 0, 0, 1.2)
    for s in (-1, 1):
        name = 'shut+' if s > 0 else 'shut-'
        k.room(name, 18, sun=1, eyes=inner, seen=200)
        d = wall_at(k, (0, 0, s * Z), (1, 0, 0), (0, 0, s))
        for u in (-1, 1):
            a, b = sorted((u * .006, u * LW))
            d.box(a, b, .01, 2.12, .0, .03, 'pale', .015)
            d.box(a + .10, b - .10, .16, 1.96, -.02, .01, 'slate', .02)
            d.box(*sorted((u * .03, u * .07)), .9, 1.4, -.04, .0, 'orange', .008)
    x.man(.62, .35 * 1, -1.5, 'stand')
    x.floor(-.95, -1.18, .95, 1.18)
    k.group = 0
    for a in (-.5, .5):
        k.probe((a, 1.15, 0))
    finish(k, x, 'lift')
