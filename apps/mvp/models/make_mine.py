"""The inside of the moon town «Купол», built and lit by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_mine.py -- [grey|draft|final]

The town hangs on the walls of a closed mine shaft 200 m across and 270 m
high. Nobody walks across it: the player goes along its rim by a gallery six
metres wide, through the drill hall and the lock to the field. The plan is
mine.json (the colliders come from it too), the kit is dress.py and kit.py.
White and blue-grey panels, signal red, cold lamps from above and the
smelters' glow from below. Metres, x right, y up.
"""
import json
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'mine.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in PLAN['rooms']}
PAINT = {'wall': (.33, .345, .36), 'pale': (.68, .68, .66), 'dark': (.058, .062, .070), 'plate': (.175, .18, .19), 'orange': (.58, .085, .035), 'teal': (.075, .125, .21),
         'cloth': (.20, .035, .025), 'blanket': (.05, .09, .19), 'grate': (.10, .105, .115)}
HX0, BOTTOM, HZ0, HX1, _, HZ1 = PLAN['pit']
CX, CZ = (HX0 + HX1) / 2, (HZ0 + HZ1) / 2
S = PLAN['shaft']


def door(k, name, axis, near, lamps=('cold', 'amber')):
    """A short passage through a thick wall, a collar at each end."""
    k.room(name, 13, eyes=k.eyes(*near, step=3))
    d = R[name]['box']
    k.floor(d, axis, 0)
    a = 0 if axis == 'x' else 2
    t = 2 - a
    lo, hi = [d[0], d[4], d[2]], [d[3], d[4] + .1, d[5]]
    lo[t] -= .2
    hi[t] += .2
    k.box(lo, hi, 'dark', 0)
    for i, at in enumerate((d[a] + .3, d[a + 3] - .3)):
        k.portal(axis, at, d[t], d[t + 3], d[4], .5, strip=lamps[i])
    if d[a + 3] - d[a] > 2.6:
        # Between the collars: plates on both sides.
        for s, c in ((-1, d[t]), (1, d[t + 3])):
            u0, u1 = d[a] + .6, d[a + 3] - .6
            for y0, y1, e, m in ((0, .3, .0, 'dark'), (.34, 1.5, .06, 'wall'), (1.54, d[4] - .05, .02, 'pale')):
                p, q = [0, y0, 0], [0, y1, 0]
                p[a], q[a], p[t], q[t] = u0, u1, c + s * e, c + s * .4
                k.box(p, q, m, .02)


# ------------------------------------------------------------------ the rooms

def quarters(k):
    b, _, w = k.lined('quarters', 'z', {'-x': ('plain', 'plain', 'panel'), '+x': ('panel', 'plain', 'plain'), '-z': ('cabinet', 'panel'), '+z': ('panel', 'plain', 'panel')}, ('warm', 'warm', 'cold'), near=('q_door',), step=3.8, side=.7, power=2.2)
    k.sign(w['+x'], 360.6, 2.6, .0, 1.5, .3, 'СМЕНА 3', 'door')
    k.sign(w['-z'], -29.5, 2.98, -.4, 2.2, .3, 'К ГАЛЕРЕЕ', 'place')
    k.lamp((-29, 2.8, 363), 0xffd9ae, 12, 8)
    door(k, 'q_door', 'z', ('quarters', 'balcony'), ('cold', 'warm'))


def balcony(k):
    b = R['balcony']['box']
    q = k.plan['balcony']
    k.room('balcony', 16, eyes=k.eyes('balcony') + k.eyes('q_door', 'h_door', step=3))
    holes = k.holes(k.plan.values(), q)
    k.floor(b, 'x', .8)
    k.ceiling(b, 'x', 4.0, lamps=('warm', 'cold', 'warm'), power=.8, every=2)
    w = {'+z': k.wall(b, '+z', holes['+z'], ('panel', 'pipes', 'cabinet', 'vpipes', 'panel', 'vent'), 4.0)}
    for s in ('-x', '+x'):
        w[s] = k.wall(b, s, (), ('panel', 'vpipes'), 3.0)
    # The open side: an edge beam under the deck, a head beam, posts, cables from the rail to the head.
    z = b[2]
    k.box((b[0] - .6, -1.5, z - .5), (b[3] + .6, .0, z - .02), 'orange', .05)
    k.box((b[0] - .6, -1.1, z - .54), (b[3] + .6, -.4, z - .5), 'dark', .02)
    k.box((b[0] - .6, 3.86, z - .7), (b[3] + .6, 4.7, z + .06), 'dark', .05)
    k.box((b[0], 3.8, z - .4), (b[3], 3.86, z - .3), 'cold', 0)
    for i in range(9):
        x = b[0] + (b[3] - b[0]) * i / 8
        k.box((x - .14, -1.4, z - .42), (x + .14, 3.9, z - .1), 'dark', .03)
        k.obox((x, -1.6, z + .3), (.24, .3, 2.2), 'dark', rx=.5, cut=.03)
        if i < 8:
            for j in range(1, 6):
                u = x + (b[3] - b[0]) / 8 * j / 6
                k.tube((u, 1.1, z - .06), (u, 3.9, z - .2), .011, 'steel', n=5, caps=False)
            for y in (1.75, 2.4, 3.05):
                k.tube((x, y, z - .12), (x + (b[3] - b[0]) / 8, y, z - .12), .009, 'steel', n=5, caps=False)
    k.portal('x', -21.2, b[2], b[5], 4.0, .5, strip='amber')
    k.portal('x', -6.8 + 14.2 - 3.2, b[2], b[5], 4.0, .5, strip='cold')
    k.sign(w['+z'], 0, 3.45, -.45, 3.2, .5, 'БУРОВОЙ ЗАЛ', 'place')
    k.sign(w['+z'], -29.5, 3.3, -.45, 2.6, .42, 'КАЮТЫ СМЕНЫ', 'house')
    k.sign(w['+z'], -20.0, 3.35, -.1, 3.6, .44, 'СТВОЛ 1 · 230 М', 'warn')
    for x in (-32, -22, -12, -2):
        k.lamp((x, 3.4, 352.6), 0xdfeaff, 14, 9)
    door(k, 'h_door', 'z', ('balcony', 'hall'))


def hall(k):
    """The drill hall: people pass round the string that goes down through the floor."""
    q = R['hall']
    b = q['box']
    ring = [p for p in k.eyes('hall') if not (HX0 < p[0] < HX1 and HZ0 < p[2] < HZ1)]
    k.room('hall', 14, eyes=ring + k.eyes('h_door', 's_door', 'shop', step=3))
    holes = k.holes(PLAN['rooms'], q)
    low = [*b[:4], 4.1, b[5]]
    bays = {'-x': ('panel', 'pipes', 'panel', 'cabinet'), '+x': ('panel', 'vpipes', 'cabinet'), '-z': ('vent', 'panel', 'panel'), '+z': ('panel', 'vpipes', 'cabinet', 'panel')}
    w = {}
    for s in ('-x', '+x', '-z', '+z'):
        w[s] = k.wall(low, s, holes[s], bays[s], 3.8)
        k.wall(b, s, (), ['pipes', 'panel', 'vpipes', 'vent', 'pipes', 'glass'], 3.8, lo=4.72, light=0)
        w[s].box(w[s].t0, w[s].t1, 4.1, 4.74, .0, .6, 'dark', .04)
        n = round((w[s].t1 - w[s].t0) / 3.8)
        for i in range(n):
            a, c = w[s].t0 + (w[s].t1 - w[s].t0) * i / n + .5, w[s].t0 + (w[s].t1 - w[s].t0) * (i + 1) / n - .5
            w[s].box(a, c, 4.74, 4.77, .02, .12, 'warm' if i % 3 else 'cold', 0)
    for s in ('-x', '-z'):
        k.gallery(w[s], w[s].t0, w[s].t1, 4.44)
        for i in range(round((w[s].t1 - w[s].t0) / 3.8)):
            t = w[s].t0 + 1.0 + i * 3.8
            if s != '-z' or not -3 < t + .8 < 3:
                w[s].box(t, t + 1.6, 4.22, 4.27, -1.1, -.95, 'warm', 0)
    k.floor(b, 'z', .8, skip=(HX0, HZ0, HX1, HZ1))
    e = [b[0] - .5, b[2] - .5, b[3] + .5, b[5] + .5]
    for p, r in (((e[0], e[1]), (e[2], HZ0 - .3)), ((e[0], HZ1 + .3), (e[2], e[3])), ((e[0], HZ0 - .3), (HX0 - .3, HZ1 + .3)), ((HX1 + .3, HZ0 - .3), (e[2], HZ1 + .3))):
        k.box((p[0], -.7, p[1]), (r[0], -.6, r[1]), 'dark', 0)
    for p, r in (((HX0 - .3, HZ0 - .3), (HX1 + .3, HZ0)), ((HX0 - .3, HZ1), (HX1 + .3, HZ1 + .3)), ((HX0 - .3, HZ0), (HX0, HZ1)), ((HX1, HZ0), (HX1 + .3, HZ1))):
        k.box((p[0], -.9, p[1]), (r[0], .015, r[1]), 'hazard', .01)
    k.ceiling(b, 'z', 3.8, lamps='cold', power=0, every=9)
    # The derrick: four legs from the pit's corners to the roof, ties, the drive under the roof.
    for u in (-1, 1):
        for v in (-1, 1):
            x, z = CX + u * 4.2, CZ + v * 4.2
            k.box((x - .22, -3, z - .22), (x + .22, 7.7, z + .22), 'orange', .04)
            k.box((x - .3, 4.3, z - .3), (x + .3, 4.7, z + .3), 'dark', .04)
            # Cables from the rail up: at a sixth of the weight one jumps over a rail.
        for i in range(1, 9):
            t = -5 + i * 10 / 9
            k.tube((CX + u * 5.05, 1.1, CZ + t), (CX + u * 4.4, 4.5, CZ + t * .84), .011, 'steel', n=5, caps=False)
            k.tube((CX + t, 1.1, CZ + u * 5.05), (CX + t * .84, 4.5, CZ + u * 4.4), .011, 'steel', n=5, caps=False)
        k.box((CX - 4.2, 4.4, CZ + u * 4.2 - .14), (CX + 4.2, 4.66, CZ + u * 4.2 + .14), 'orange', .03)
        k.box((CX + u * 4.2 - .14, 4.4, CZ - 4.2), (CX + u * 4.2 + .14, 4.66, CZ + 4.2), 'orange', .03)
        for v in (-1, 1):
            k.tube((CX - 4.2 * v, 4.7, CZ + u * 4.2), (CX + 4.2 * v, 7.4, CZ + u * 4.2), .07, 'steel', n=8)
            k.tube((CX + u * 4.2, 4.7, CZ - 4.2 * v), (CX + u * 4.2, 7.4, CZ + 4.2 * v), .07, 'steel', n=8)
    k.box((CX - 2.6, 6.5, CZ - 2.6), (CX + 2.6, 7.7, CZ + 2.6), 'dark', .2)
    k.tube((CX, 5.9, CZ), (CX, 6.5, CZ), 2.1, 'pale', n=36, r2=2.4)
    k.tube((CX, 5.84, CZ), (CX, 5.9, CZ), 1.7, 'cyan', n=36, caps=False)
    for i in range(8):
        t = math.tau * (i + .5) / 8
        c, s = math.cos(t), math.sin(t)
        k.box((CX + c * 2.9 - .3, 6.3, CZ + s * 2.9 - .3), (CX + c * 2.9 + .3, 6.6, CZ + s * 2.9 + .3), 'dark', .03)
        k.box((CX + c * 2.9 - .22, 6.26, CZ + s * 2.9 - .22), (CX + c * 2.9 + .22, 6.3, CZ + s * 2.9 + .22), 'cold', 0)
    for i in range(4):
        z = CZ - 1.6 + i * 1.05
        k.tube((CX + 2.4, 7.0, z), (b[3] + .2, 7.0 - .1 * (i % 2), z), .13, ('orange', 'steel', 'teal', 'brass')[i], n=14, caps=False)
    k.lamp((CX, 5.2, CZ), 0xdcebff, 30, 13)
    for x, z in ((-5.6, 366), (-5.6, 377.4), (11, 367), (11, 376.4)):
        k.tube((x, 7.4, z), (x, 3.75, z), .02, 'rubber', n=6, caps=False)
        k.tube((x, 3.75, z), (x, 3.5, z), .09, 'dark', n=14, r2=.27)
        k.tube((x, 3.52, z), (x, 3.48, z), .23, 'warm', n=14)
        k.lamp((x, 3.2, z), 0xffc98a, 10, 8)
    k.sign(w['+z'], 1.4, 3.5, -.5, 3.4, .5, 'АНГАРЫ · ПЛОЩАДКА', 'place')
    k.sign(w['-z'], 0, 3.5, -.5, 3.0, .46, 'К СТВОЛУ', 'place')
    k.sign(w['+x'], 368, 3.6, -.5, 3.0, .5, 'СНАБЖЕНИЕ', 'shop')
    k.sign(w['-x'], 379.6, 2.9, -.03, 2.6, .42, 'КАСКУ НАДЕНЬ', 'warn')
    # The pit: the walls going down, the table the string turns in.
    down = [p for p in ring if HX0 - 1.4 < p[0] < HX1 + 1.4 and HZ0 - 1.4 < p[2] < HZ1 + 1.4]
    k.room('pit', 9, eyes=down + [(p[0], 1.9, p[2]) for p in ring[::3]])
    k.shaft([HX0, BOTTOM, HZ0, HX1, -.9, HZ1])
    for s in (-1, 1):
        k.box((HX0 - .2, -3.1, CZ + s * 1.9 - .3), (HX1 + .2, -2.3, CZ + s * 1.9 + .3), 'orange', .05)
        k.box((CX + s * 1.9 - .3, -3.0, HZ0 - .2), (CX + s * 1.9 + .3, -2.4, HZ1 + .2), 'dark', .05)
        k.box((CX + s * 2.6 - .4, -2.3, CZ - 1.2), (CX + s * 2.6 + .4, -1.3, CZ + 1.2), 'pale', .08)
        k.box((CX + s * 3.02 - .02, -1.9, CZ - .8), (CX + s * 3.02 + .02, -1.6, CZ + .8), 'amber', 0)
    k.tube((CX, -2.3, CZ), (CX, -1.8, CZ), 2.0, 'dark', n=40)
    k.tube((CX, -1.8, CZ), (CX, -1.72, CZ), 1.9, 'hazard', n=40)
    k.lamp((CX, -1.0, CZ + 2.6), 0xcfe2ff, 26, 12)
    # What turns: the string with its flights and the table's lugs.
    k.room('string', 14)
    me = len(k.rooms) - 1
    k.tube((CX, BOTTOM + 1, CZ), (CX, 6, CZ), .62, 'steel', n=26)
    for y in np.arange(BOTTOM + 2, 5.4, 3.6):
        k.tube((CX, y, CZ), (CX, y + .5, CZ), .8, 'dark', n=26)
        k.tube((CX, y + .5, CZ), (CX, y + .56, CZ), .82, 'orange', n=26)
    for i in range(72):
        t = i * .42
        k.obox((CX + math.cos(t) * 1.0, -21.5 + i * .25, CZ - math.sin(t) * 1.0), (.8, .12, .5), 'pale' if i % 6 else 'orange', ry=t, cut=.02)
    for i in range(6):
        t = math.tau * i / 6
        k.obox((CX + math.cos(t) * 1.3, -1.5, CZ - math.sin(t) * 1.3), (.9, .5, .34), 'orange' if i % 2 else 'steel', ry=t, cut=.05)
    k.rooms[me]['moving'] = True
    k.moving.append({'room': me, 'kind': 'spin', 'at': [CX, 0, CZ], 'axis': [0, 1, 0], 'speed': .9})
    # The shop's shelves behind the counter.
    s = R['shop']['box']
    k.room('shop', 18, eyes=[p for p in k.eyes('hall', step=1.8) if p[0] > 8])
    k.floor(s, 'z', 0)
    k.box((s[0], 3.2, s[2] - .3), (s[3] + .3, 3.3, s[5] + .3), 'dark', 0)
    k.box((s[3] - 1.0, 3.14, s[2] + .4), (s[3] - .8, 3.2, s[5] - .4), 'cold', 0)
    k.box((s[0] + .75, 3.14, s[2] + .4), (s[0] + .9, 3.2, s[5] - .4), 'warm', 0)
    k.shelves(s, ('+x', '-z', '+z'))
    k.portal('x', 13.95, s[2], s[5], 3.2, .5, strip='warm')
    k.lamp((16, 2.7, 368), 0xeaf2ff, 14, 8)
    door(k, 's_door', 'z', ('hall', 'lane'))


def lanes(k):
    """The passages behind the hangars: short legs with a step aside between them, so none is seen to its end."""
    A = ('panel', 'pipes', 'cabinet', 'vpipes', 'panel', 'vent')
    B = ('pipes', 'panel', 'panel', 'vpipes', 'cabinet')
    near = {'lane': ('lane_w1', 'lane_e1', 's_door', 'lock'), 'lane_w1': ('lane', 'lane_w2'), 'lane_w2': ('lane_w1', 'a1_door'), 'lane_e1': ('lane', 'lane_e2'), 'lane_e2': ('lane_e1', 'a2_door')}
    walls = {}
    for i, (n, q) in enumerate(near.items()):
        _, _, walls[n] = k.lined(n, 'x', {'-z': A if i % 2 else B, '+z': B if i % 2 else A, '-x': ('panel', 'pipes'), '+x': ('panel', 'vpipes')},
                                 ('cold', 'warm', 'cold') if i % 2 else ('warm', 'cold', 'cold'), near=q, step=3.9, side=.8, dens=14)
    for x, a, c, m in ((-15.95, 389, 393, 'amber'), (-45.95, 392.5, 396, 'cold'), (13.95, 389, 393, 'amber'), (33.95, 392.5, 396, 'cold')):
        k.portal('x', x, a, c, 3.2, .5, strip=m)
    k.sign(walls['lane']['+z'], 0, 3.28, -.4, 2.8, .34, 'ШЛЮЗ · ПЛОЩАДКА 1', 'place')
    k.sign(walls['lane']['-x'], 391, 3.2, -.4, 2.0, .32, 'АНГАР А1', 'place')
    k.sign(walls['lane']['+x'], 391, 3.2, -.4, 2.0, .32, 'АНГАР А2', 'place')
    k.sign(walls['lane_w2']['+z'], -78, 2.95, -.4, 1.9, .34, 'АНГАР А1', 'place')
    k.sign(walls['lane_e2']['+z'], 46, 2.95, -.4, 1.9, .34, 'АНГАР А2', 'place')
    k.sign(walls['lane']['-z'], 1.4, 3.28, -.4, 2.4, .3, 'БУРОВОЙ ЗАЛ', 'place')
    door(k, 'a1_door', 'z', ('lane_w2',), ('warm', 'cold'))
    door(k, 'a2_door', 'z', ('lane_e2',), ('warm', 'cold'))


def lock(k):
    """The way out to the field: four gates one behind another."""
    b, _, w = k.lined('lock', 'z', {'-x': ('panel', 'pipes', 'panel', 'vent', 'cabinet', 'panel', 'vpipes'), '+x': ('pipes', 'panel', 'cabinet', 'panel', 'panel', 'vent', 'pipes')},
                      ('cold', 'cold', 'warm'), near=('lane', 'r_door', 'w_door'), step=4.1, side=.8, skip=('+z',), dens=15)
    for z, m in ((402.2, 'amber'), (418.4, 'cold'), (430.6, 'amber'), (441.3, 'warm')):
        k.portal('z', z, b[0] + .5, b[3] - .5, 2.8, 1.0, strip=m)
        for s, x in ((-1, b[0]), (1, b[3])):
            k.box((x, 0, z - .4), (x - s * .5, 3.2, z + .4), 'orange', .05)
        k.box((b[0], 2.8, z - .4), (b[3], 3.3, z + .4), 'dark', .04)
    k.sign(w['-x'], 413, 3.02, -.4, 2.2, .3, 'ПЕРЕРАБОТКА', 'shop')
    k.sign(w['+x'], 413, 3.02, -.4, 2.2, .3, 'МАСТЕРСКАЯ', 'shop')
    door(k, 'r_door', 'x', ('lock', 'refinery'))
    door(k, 'w_door', 'x', ('lock', 'workshop'))


def refinery(k):
    b, _, w = k.lined('refinery', 'x', {'-x': ('panel', 'vpipes', 'pipes'), '+x': ('panel', 'cabinet', 'pipes'), '-z': ('cabinet', 'panel', 'vpipes', 'panel', 'panel', 'pipes'), '+z': ('panel', 'vpipes', 'plain', 'panel')},
                      ('cold', 'cold', 'warm'), near=('r_door',), step=4.0, side=.8, power=3)
    for z, y, rr, m in ((413.2, 4.5, .13, 'orange'), (413.8, 4.62, .1, 'steel'), (414.4, 4.5, .15, 'teal')):
        k.tube((-28.8, y, z), (-10.4, y, z), rr, m, n=14, caps=False)
        for x in (-24, -19, -14.1):
            k.box((x - .07, y - rr - .05, z - rr - .05), (x + .07, y + rr + .05, z + rr + .05), 'dark', .01)
    k.bay_paint(-18.1, 411.9, -10.1, 415.7)
    k.sign(w['-z'], -16, 3.5, .0, 3.2, .42, 'РУДА · ЛЁД · ВОЗДУХ', 'door')
    # The furnace window: what melts behind it lights the floor.
    v = w['-z']
    v.box(-24.4, -21.4, .7, 2.5, -.1, .12, 'dark', .04)
    v.box(-24.1, -21.7, .95, 2.25, -.12, -.1, 'furnace', 0)


def workshop(k):
    b, _, w = k.lined('workshop', 'x', {'-x': ('panel', 'cabinet', 'pipes'), '+x': ('plain', 'plain', 'panel'), '-z': ('panel', 'plain', 'plain', 'plain', 'panel'), '+z': ('panel', 'pipes', 'panel', 'vent', 'panel')},
                      ('cold', 'warm', 'cold'), near=('w_door',), step=4.0, side=.8, power=3)
    for x in (11.6, 19.6):
        k.box((x - .14, 4.0, b[2]), (x + .14, 4.28, b[5]), 'orange', .03)
    k.box((b[0] + .2, 3.72, 414.7), (b[3] - .2, 4.0, 415.1), 'orange', .04)
    k.box((14.9, 3.4, 414.55), (16.1, 3.8, 415.25), 'dark', .04)
    for x in (14.6, 16.4):
        k.tube((15.5, 3.4, 414.9), (x, 2.5, 414.9), .02, 'steel', n=6, caps=False)
    k.bay_paint(12.4, 411.8, 18.6, 418)
    for x, z, s in ((12.2, 411.4, 1), (18.8, 418.4, -1)):
        k.work_lamp(x, z, s)
    k.sign(w['-z'], 16.5, 3.4, .0, 2.6, .42, 'МАСТЕРСКАЯ', 'door')


# ------------------------------------------------------------------ the shaft

A_, N, Y0, Y1 = S['r'], S['n'], S['bottom'], S['top']
W2 = A_ * math.tan(math.pi / N)


class Face:
    """One of the shaft's walls: u along it, y up, d into the rock (negative: into the shaft). Face 0 is the player's own."""

    def __init__(self, k, i):
        self.k, self.a = k, math.tau * i / N

    def p(self, u, y, d):
        c, s = math.cos(self.a), math.sin(self.a)
        return (S['cx'] + c * u + s * (A_ + d), y, S['cz'] - s * u + c * (A_ + d))

    def box(self, u0, u1, y0, y1, d0, d1, mat, cut=.1):
        if min(u1 - u0, y1 - y0, d1 - d0) > .01:
            self.k.obox(self.p((u0 + u1) / 2, (y0 + y1) / 2, (d0 + d1) / 2), (u1 - u0, y1 - y0, d1 - d0), mat, ry=self.a, cut=cut)

    def tube(self, a, b, r, mat, n=12, **o):
        self.k.tube(self.p(*a), self.p(*b), r, mat, n=n, **o)


def terrace(f, r, y0, y1):
    """A street of the town: a deck, a rail, lit fronts of different width behind it, goods and stalls."""
    out = r.uniform(3.5, 9.5)
    f.box(-W2 + 3, W2 - 3, y0 - 1.3, y0, -out, 6, 'wall', .15)
    f.box(-W2 + 3, W2 - 3, y0 - 1.0, y0 - .4, -out - .15, -out, r.choice(['orange', 'dark', 'dark', 'hazard']), .02)
    f.box(-W2 + 3, W2 - 3, y0 + 1.0, y0 + 1.14, -out + .1, -out + .24, 'steel', 0)
    f.box(-W2 + 3, W2 - 3, y0 + .5, y0 + .58, -out + .12, -out + .2, 'dark', 0)
    n = 6
    for i in range(n + 1):
        u = -W2 + 4 + (2 * W2 - 8) * i / n
        f.box(u - .5, u + .5, y0, y1, -out + 1.2, -out + 2.2, 'dark', .08)
    f.box(-W2 + 3, W2 - 3, y1 - 1.7, y1 - 1.3, -out + .8, 5, 'dark', .05)
    u = -W2 + 4
    while u < W2 - 6:
        w = min(r.choice([4, 6, 9, 13]), W2 - 4 - u)
        q = r.random()
        h = min(y1 - y0 - 2.4, r.choice([3.2, 4.2, 5.4]))
        d = r.uniform(1, 4)
        if q < .55:
            f.box(u, u + w - .4, y0, y0 + h, d, 6, 'dark', .1)
            f.box(u + .5, u + w - .9, y0 + .6, y0 + h - .8, d - .08, d, 'window', 0)
            for j in range(int(w / 1.7)):
                f.box(u + .5 + j * 1.7, u + .72 + j * 1.7, y0 + .5, y0 + h - .7, d - .2, d, 'dark', 0)
            f.box(u + .2, u + w - .6, y0 + h - .8, y0 + h - .4, d - 1.6, d, r.choice(['orange', 'teal', 'pale', 'cloth']), .04)
        elif q < .85:
            f.box(u, u + w - .4, y0, y0 + h, d, 6, r.choice(['pale', 'wall', 'wall', 'teal']), .15)
            f.box(u + w * .4, u + w * .4 + 1.6, y0, y0 + 2.4, d - .12, d, 'dark', .02)
            f.box(u + w * .4, u + w * .4 + 1.6, y0 + 2.5, y0 + 2.66, d - .25, d, 'warm', 0)
        if h < y1 - y0 - 4:
            f.box(u, u + w - .4, y0 + h, y1 - 1.7, d + 1.2, 6, r.choice(['wall', 'dark']), .1)
        if r.random() < .55:
            s = r.uniform(1.6, 3)
            f.box(u + .6, u + .6 + s * 1.3, y0, y0 + s, -out + 2.6, -out + 2.6 + s, r.choice(['orange', 'teal', 'pale', 'wall']), .06)
        u += w
    for i in range(r.randint(2, 3)):
        u = r.uniform(-W2 + 6, W2 - 14)
        f.box(u, u + r.uniform(4, 8), y1 - 1.95, y1 - 1.7, -out + 2.6, -out + 2.95, 'warm' if r.random() < .75 else 'cold', 0)


def plates(f, r, y0, y1):
    u = -W2 + 3
    while u < W2 - 3.2:
        w = min(r.choice([7, 11, 16]), W2 - 3 - u)
        if W2 - 3 - u - w < 4:
            w = W2 - 3 - u
        d = r.uniform(-2.6, 3)
        f.box(u + .2, u + w - .2, y0 + .2, y1 - .2, d, 6, r.choice(['wall', 'wall', 'pale', 'dark', 'teal']), .35)
        q = r.random()
        if q < .4:
            for i in range(int((y1 - y0 - 2) / 1.5)):
                f.box(u + 1, u + w - 1, y0 + 1 + i * 1.5, y0 + 1.7 + i * 1.5, d - .4, d, 'steel', .03)
        elif q < .75:
            y = y0 + (y1 - y0) * r.uniform(.3, .7)
            f.box(u + 1, u + min(w - 1, r.choice([3, 5, 8])), y, y + .7, d - .15, d, 'warm' if r.random() < .7 else 'cold', 0)
            f.box(u + .7, u + w - .7, y + .8, y + 1.2, d - 1, d, 'dark', .03)
        else:
            for j in range(r.randint(1, 3)):
                a = r.uniform(u + 1, u + w - 1)
                f.tube((a, y0, d - .7), (a, y1, d - .7), .5, r.choice(['orange', 'steel', 'brass']), caps=False)
        u += w


def pipes(f, r, y0, y1):
    f.box(-W2 + 3, W2 - 3, y0, y1, 4.6, 6, 'dark', 0)
    y = y0 + .4
    while y < y1 - 1:
        R_ = min(r.choice([.5, .8, 1.3, 1.9]), (y1 - y) / 2 - .1)
        if R_ < .3:
            break
        f.tube((-W2 + 2, y + R_, 2.6 - R_), (W2 - 2, y + R_, 2.6 - R_), R_, r.choice(['steel', 'steel', 'pale', 'orange', 'teal', 'brass']), n=16, caps=False)
        y += 2 * R_ + r.choice([.3, .8])
    for i in range(5):
        u = -W2 + 6 + i * (2 * W2 - 12) / 4
        f.box(u - .6, u + .6, y0, y1, -1.6, 4.8, 'dark', .08)
        if i % 2:
            f.box(u - .16, u + .16, y0 + 1, y1 - 1, -1.72, -1.6, 'cold' if r.random() < .5 else 'amber', 0)


def tanks(f, r, y0, y1):
    f.box(-W2 + 3, W2 - 3, y0, y1, 5, 6, 'dark', 0)
    f.box(-W2 + 3, W2 - 3, y0, y0 + 1, -3.4, 6, 'wall', .1)
    n = 5
    for i in range(n):
        u = -W2 + 8 + i * (2 * W2 - 16) / (n - 1)
        f.tube((u, y0 + 1, .6), (u, y1 - 2.4, .6), 3.8, 'pale', n=26)
        f.tube((u, y1 - 2.4, .6), (u, y1 - 1, .6), 3.8, 'pale', n=26, r2=2)
        for t in (.25, .7):
            y = y0 + (y1 - y0) * t
            f.tube((u, y, .6), (u, y + .7, .6), 4.0, 'orange' if t > .5 else 'dark', n=26, caps=False)
        f.box(u - .1, u + .1, y0 + 3, y1 - 4, -3.7, -3.5, 'amber' if i % 2 else 'cold', 0)


def racks(f, r, y0, y1):
    f.box(-W2 + 3, W2 - 3, y0, y1, 5, 6, 'dark', 0)
    y = y0
    while y < y1 - 4:
        f.box(-W2 + 3, W2 - 3, y, y + .6, -2.6, 5, 'steel', .05)
        u = -W2 + 4
        while u < W2 - 9:
            w = r.choice([6, 6, 12])
            if u + w < W2 - 3 and r.random() < .82:
                f.box(u, u + w, y + .6, y + .6 + r.choice([2.5, 2.5, 3]), -2.2, 1.4, r.choice(['orange', 'teal', 'pale', 'wall', 'pale', 'cloth']), .06)
            u += w + .5
        u = r.uniform(-W2 + 4, W2 - 12)
        f.box(u, u + 6, y - .2, y, -2.4, -2.1, 'warm', 0)
        y += 4.4
    for i in range(6):
        u = -W2 + 3.6 + i * (2 * W2 - 7.2) / 5
        f.box(u - .4, u + .4, y0, y1, -2.8, 0, 'dark', .05)


def mouth(f, r, y0, y1):
    """A mouth of a drift: a lit throat in the rock, a deck, a hoist beam, a haulage car."""
    h = min(y1 - y0 - 3, 12)
    w = r.choice([18, 24, 30])
    a = r.uniform(-W2 + 5, W2 - 5 - w)
    f.box(-W2 + 3, a - 1.5, y0, y1, -1, 6, 'wall', .3)
    f.box(a + w + 1.5, W2 - 3, y0, y1, -1, 6, 'pale' if r.random() < .4 else 'wall', .3)
    f.box(a - 1.5, a + w + 1.5, y0 + h, y1, -2, 6, 'dark', .3)
    for u in (a - 1.5, a + w):
        f.box(u, u + 1.5, y0, y0 + h, -2.4, 6, 'orange', .1)
        f.box(u + .5, u + 1, y0 + 1, y0 + h - 1, -2.52, -2.4, 'cold', 0)
    f.box(a - 2, a + w + 2, y0 - 1.4, y0, -11, 24, 'plate', .1)
    f.box(a - 2, a + w + 2, y0 - 1.2, y0 - .5, -11.2, -11, 'hazard', 0)
    # The drift behind: its walls, ribs with lamps, its end.
    f.box(a - 1, a, y0, y0 + h, 6, 24, 'wall', 0)
    f.box(a + w, a + w + 1, y0, y0 + h, 6, 24, 'wall', 0)
    f.box(a, a + w, y0 + h, y0 + h + 1, 6, 24, 'dark', 0)
    f.box(a, a + w, y0, y0 + h, 23, 24, 'pale', 0)
    for d in (8, 14, 20):
        f.box(a + 1, a + w - 1, y0 + h - .5, y0 + h - .2, d, d + .7, 'warm', 0)
    c = a + w * r.uniform(.2, .5)
    f.box(c, c + 8, y0 + .8, y0 + 4, -7, 4, r.choice(['orange', 'pale', 'teal']), .3)
    f.box(c + .5, c + 7.5, y0, y0 + .8, -6.4, 3.4, 'rubber', .1)
    f.box(c + 1, c + 7, y0 + 2.6, y0 + 3.5, -7.1, -7, 'cold', 0)


def fans(f, r, y0, y1):
    f.box(-W2 + 3, W2 - 3, y0, y1, 1.2, 6, 'wall', .1)
    n = max(2, int((2 * W2 - 8) / (y1 - y0)))
    R_ = min((y1 - y0) / 2 - .8, (W2 - 4) / n - .6)
    for i in range(n):
        u, y = -W2 + 4 + (2 * W2 - 8) * (i + .5) / n, (y0 + y1) / 2
        f.tube((u, y, 1.4), (u, y, -.8), R_, 'dark', n=30, caps=False)
        f.tube((u, y, .9), (u, y, .8), R_ - .1, 'black', n=30)
        f.tube((u, y, .8), (u, y, -.6), R_ * .24, 'orange', n=16)
        for j in range(8):
            t = math.tau * j / 8
            f.tube((u, y, 0), (u + math.cos(t) * (R_ - .2), y + math.sin(t) * (R_ - .2), .4), .34, 'steel', n=6)


def shaft(k):
    r = k.r
    r.seed(11)
    b = R['balcony']['box']
    eyes = [(x, 1.65, z) for x in np.arange(b[0] + 1, b[3], 3.0) for z in (351, 353, 355.8)]
    k.room('shaft', 1.5, eyes=eyes)
    kinds = {'t': terrace, 'h': plates, 'p': pipes, 'k': tanks, 'r': racks, 'o': mouth, 'f': fans}
    for i in range(1, N):
        f = Face(k, i)
        f.box(-W2 - 1, W2 + 1, Y0, Y1, 6, 7, 'dark', 0)
        # The buttress between two faces: from the bottom to the roof, lamps up its nose.
        g = Face(k, i + .5)
        v = A_ / math.cos(math.pi / N) - A_
        if i < N - 1:
            g.box(-4, 4, Y0, Y1, v - 5, v + 6, 'wall', .6)
            g.box(-1.2, 1.2, Y0, Y1, v - 6.6, v - 5, 'dark', .2)
            for q in range(9):
                y = Y0 + 14 + q * 29
                g.box(-.4, .4, y, y + r.choice([5, 9, 14]), v - 6.75, v - 6.6, 'cold' if (q + i) % 3 else 'amber', 0)
            for q in range(5):
                y = Y0 + 30 + q * 52 + r.uniform(-8, 8)
                g.box(-5, 5, y, y + 3, v - 7.4, v, 'orange' if q % 2 else 'dark', .3)
        y, last = Y0 + r.uniform(0, 6), ''
        while y < Y1 - 7:
            c = r.choice([q for q in 'tttthhppkroof' if q != last])
            h = {'t': r.uniform(8, 12), 'h': r.uniform(8, 20), 'p': r.uniform(7, 13), 'k': r.uniform(15, 22), 'r': r.uniform(13, 19), 'o': r.uniform(12, 16), 'f': r.uniform(10, 14)}[c]
            h = min(h, Y1 - y)
            if h < 7:
                break
            kinds[c](f, r, y, y + h)
            y, last = y + h + .4, c
    # The roof: girders to the middle, the great lamps.
    c = (S['cx'], S['cz'])
    # Six crossed slabs make its twelve sides: nothing sticks out of the drum outside.
    for i in range(6):
        k.obox((c[0], Y1 + 4.5 + i * .12, c[1]), (2 * (A_ + 8), 1, 2 * W2 + 5), 'wall', ry=math.pi * i / 6, cut=0)
    for i in range(N):
        t = math.tau * (i + .5) / N
        k.obox((c[0] + math.sin(t) * 55, Y1 + .5, c[1] + math.cos(t) * 55), (3, 7, 98), 'orange' if i % 3 == 0 else 'dark', ry=t, cut=.3)
        k.obox((c[0] + math.sin(t) * 52, Y1 - 3.2, c[1] + math.cos(t) * 52), (.7, .3, 58), 'cold' if i % 3 else 'warm', ry=t, cut=0)
        t = math.tau * i / N
        f = Face(k, i)
        for d, m, s in ((-40, 'dark', 1.6), (-72, 'dark', 1.2)):
            u = (A_ + d) * math.tan(math.pi / N)
            f.box(-u, u, Y1 - 2.5, Y1 + 3, d - s, d + s, m, .2)
        if i % 2 == 0:
            f.tube((-9, Y1 - 3.4, -38), (9, Y1 - 3.4, -38), .8, 'cold', n=10)
            f.box(-10, 10, Y1 - 3, Y1 - 1.6, -39.6, -36.4, 'pale', .2)
    k.tube((c[0], Y1 - 6, c[1]), (c[0], Y1 + 4, c[1]), 14, 'dark', n=36, r2=18)
    k.tube((c[0], Y1 - 6.3, c[1]), (c[0], Y1 - 6, c[1]), 12.6, 'cyan', n=36, caps=False)
    # The bottom: the smelters' channels.
    k.box((c[0] - 108, Y0 - 1, c[1] - 108), (c[0] + 108, Y0, c[1] + 108), 'dark', 0)
    for i in range(7):
        z = c[1] - 72 + i * 24
        u = math.sqrt(max(0, 92 ** 2 - (z - c[1]) ** 2))
        k.box((c[0] - u, Y0, z - 4.4), (c[0] + u, Y0 + .4, z + 4.4), 'furnace', 0)
        for q in range(4):
            x = c[0] - u * .75 + u * 1.5 * q / 3
            k.box((x - 5, Y0, z - 7), (x + 5, Y0 + r.uniform(8, 26), z + 6), r.choice(['wall', 'dark', 'pale']), .4)
    # Bridges between the walls: closed galleries on trusses, a slot of light along them.
    for i, j, y, w in ((3, 8, -33, 7), (2, 7, -82, 9), (4, 10, -127, 8), (4, 9, 17, 6), (3, 9, -176, 9)):
        a, e = Face(k, i).p(0, y, 0), Face(k, j).p(0, y, 0)
        L, ry = math.dist(a, e), math.atan2(-(e[2] - a[2]), e[0] - a[0])
        m = [(a[q] + e[q]) / 2 for q in range(3)]
        n = (math.sin(ry), 0, math.cos(ry))
        k.obox(m, (L, 1.4, w), 'wall', ry=ry, cut=.15)
        k.obox((m[0], y + 3, m[2]), (L, 4.4, w - 2.4), 'pale', ry=ry, cut=.6)
        k.obox((m[0], y - 2.6, m[2]), (L, .9, 1.4), 'orange', ry=ry, cut=.1)
        for s in (-1, 1):
            o = w / 2 - 1.2
            k.obox((m[0] + n[0] * s * (o + .04), y + 3.2, m[2] + n[2] * s * (o + .04)), (L * .94, 1.1, .1), 'window', ry=ry, cut=0)
            for q in range(int(L / 9)):
                t = (q + .5) * 9 - int(L / 9) * 4.5
                x, z = m[0] + math.cos(ry) * t, m[2] - math.sin(ry) * t
                k.obox((x + n[0] * s * (o + .2), y + 2.2, z + n[2] * s * (o + .2)), (.7, 6.4, .7), 'dark', ry=ry, cut=.06)
                k.tube((x + n[0] * s * o, y - .7, z + n[2] * s * o), (x, y - 2.6, z), .3, 'dark', n=6, caps=False)
                if q % 3 == s + 1:
                    k.obox((x + n[0] * s * (w / 2), y - .85, z + n[2] * s * (w / 2)), (4, .3, .4), 'warm', ry=ry, cut=0)
    # The rails of the lifts, the cables of the great hoist in the middle.
    LIFTS = ((5, -9, -196, -20, 7.0), (6, 11, -150, 12, 6.0), (8, 4, -100, 20, 8.0), (10, -6, -210, -60, 7.5))
    for i, u, lo, hi, _ in LIFTS:
        f = Face(k, i)
        for e in (-3.4, 3.4):
            f.box(u + e - .3, u + e + .3, lo - 6, hi + 10, -12.6, -11.6, 'steel', .05)
        for q in range(int((hi - lo + 16) / 24) + 1):
            y = lo - 4 + q * 24
            f.box(u - 4, u + 4, y, y + .9, -12.4, 0, 'dark', .1)
            f.box(u - 3.2, u - 1.2, y - .16, y, -12, -11.6, 'amber', 0)
    for dx in (-3, 3):
        for dz in (-3, 3):
            k.tube((c[0] + 22 + dx, Y0, c[1] - 12 + dz), (c[0] + 22 + dx, Y1, c[1] - 12 + dz), .18, 'steel', n=6, caps=False)
    # The town's name on the far wall.
    far = Side(k, [c[0] - A_, Y0, c[1] - A_, c[0] + A_, Y1, c[1] + A_], '-z')
    k.box((c[0] - 23, 5, c[1] - A_ + .4), (c[0] + 23, 17, c[1] - A_ + 3.6), 'dark', .4)
    k.sign(far, c[0], 11, -3.75, 40, 8.6, 'КУПОЛ', 'place')
    for x in (-19, -6, 6, 19):
        k.box((c[0] + x - 1.6, 17.2, c[1] - A_ + 4), (c[0] + x + 1.6, 17.6, c[1] - A_ + 5), 'cold', 0)
    # What moves: four lifts, the hoist's load.
    for n, (i, u, lo, hi, v) in enumerate(LIFTS):
        k.room(f'lift{n}', 4, eyes=eyes)
        me = len(k.rooms) - 1
        f, y = Face(k, i), (lo + hi) / 2
        f.box(u - 3, u + 3, y, y + .6, -17.6, -12.7, 'orange', .1)
        f.box(u - 3, u + 3, y + 4.2, y + 5, -17.6, -12.7, 'orange', .1)
        f.box(u - 2.8, u + 2.8, y + .6, y + 4.2, -13.2, -12.8, 'pale', .05)
        f.box(u - 2.4, u + 2.4, y + 4.1, y + 4.2, -17, -14, 'warm', 0)
        for e in (-2.8, 2.8):
            for d in (-17.4, -13.2):
                f.box(u + e - .2, u + e + .2, y + .6, y + 4.2, d - .2, d + .2, 'dark', .04)
        f.box(u - 1.6, u + 1.4, y + .6, y + 2.4, -16, -14, 'teal', .1)
        f.box(u - 2.6, u + 2.6, y - .1, y, -17, -13.4, 'amber', 0)
        k.rooms[me]['moving'] = True
        h = (hi - lo) / 2
        k.moving.append({'room': me, 'kind': 'slide', 'move': [0, h, 0], 'back': [0, -h, 0], 'speed': v, 'wait': 5})
    k.room('load', 4, eyes=eyes)
    me = len(k.rooms) - 1
    x, y, z = c[0] + 22, -60, c[1] - 12
    k.box((x - 4, y + 8, z - 4), (x + 4, y + 9.6, z + 4), 'hazard', .2)
    for dx in (-3.4, 3.4):
        for dz in (-3.4, 3.4):
            k.tube((x + dx, y + 8, z + dz), (x + dx * 1.6, y + 5.2, z + dz), .14, 'steel', n=6, caps=False)
    for q, m in ((0, 'orange'), (2.6, 'pale')):
        for s in (-1, 1):
            k.box((x - 6.1, y + q, z + s * 2.6 - 2.45), (x + 6.1, y + q + 2.5, z + s * 2.6 + 2.45), m if s > 0 else 'teal', .1)
    k.box((x - 3, y + 7.7, z - 3), (x + 3, y + 8, z + 3), 'cold', 0)
    k.rooms[me]['moving'] = True
    k.moving.append({'room': me, 'kind': 'slide', 'move': [0, 62, 0], 'back': [0, -130, 0], 'speed': 6, 'wait': 7})


def main():
    k = Dress('mine', 47, PLAN['rooms'], PAINT)
    for f in (quarters, balcony, hall, lanes, lock, refinery, workshop, shaft):
        f(k)
    k.furnish(PLAN['things'], (HX0, HZ0, HX1, HZ1))
    k.cull()
    k.pack(4096, 2048)
    # Under the cap and the rock no sky is seen: the lamps are all the light there is.
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
