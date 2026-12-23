"""The walk through the main station, built and lit in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_dock.py -- [grey|draft|final]

Alex, 22.12: «нету гигантских пространств для ходьбы… как будто внутри
большой работающей машины, и ты где-то там на отшибе». The way from the
sleeping capsules to berth Д1 is a chain of small rooms inside the cargo
district: a row of cabins, a hall round the carousel that sorts containers,
a lock, the vestibule with its canteen over the planet, the glass way, the
deck between tanks and racks. The plan is dock.json, which the colliders are
made from too. Writes dock_parts.bin, dock_parts.json and dock_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'dock.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in PLAN['rooms']}
# The station is cooler than the port: grey-blue panels, navy cloth. Stage 11 (Alex,
# 23.12: «слишком чистый воздух, освещение примитивное»): dark paint, polished
# dark floors, patches of light under lamps with shades, as the port has them.
PAINT = {
    'wall': (.128, .142, .162), 'pale': (.300, .315, .325), 'dark': (.034, .038, .046), 'plate': (.056, .060, .066), 'concrete': (.150, .156, .165), 'teal': (.026, .066, .125),
    'cloth': (.036, .054, .090), 'blanket': (.075, .12, .185), 'warm': (1, .66, .34), 'cold': (.68, .87, 1),
}
GLOW = {'warm': 15, 'cold': 13, 'amber': 9, 'red': 7, 'window': 1.1, 'furnace': 18, 'cyan': 6}
WARM, COLD = 0xffb46a, 0xb4dcff


def down(k, p, color, bright=1.3, floor=0.0, angle=80, **o):
    """A lamp that hangs at p and lights a patch under it, `bright` times white paper."""
    k.spot(p, (p[0], floor, p[2]), color, bright * math.pi * (p[1] - floor) ** 2, angle=angle, **o)


def tube(k):
    """The glass way over the drop: ribs, a lane of plates, pipes beside it under a glass floor."""
    b = R['tube']['box']
    x0, _, z0, x1, H, z1 = b
    k.room('tube', 12, sun=1, eyes=k.eyes('tube', 'lobby_out') + [(x, 1.65, z) for x in (-9, 0, 9) for z in (-20, -10)] + [(14, 1.6, -36), (12, 1.6, -34)])
    n = 6
    for i in range(n + 1):
        z = z0 + .2 + (z1 - z0 - .4) * i / n
        for s, x in ((1, x0), (-1, x1)):
            k.box((x - .2, -.6, z - .12), (x + .2, H + .1, z + .12), 'dark', .04)
            k.box((x + s * .2, .3, z - .05), (x + s * .23, H - .5, z + .05), 'steel', .01)
            k.obox((x + s * .42, H - .1, z), (.7, .16, .2), 'dark', rz=-s * math.pi / 4, cut=.02)
            k.box((x + s * .205, .5, z - .015), (x + s * .24, 2.4, z + .015), 'warm' if i % 2 else 'cold', 0)
        k.box((x0, H - .06, z - .12), (x1, H + .2, z + .12), 'dark', .03)
        k.box((x0, -.5, z - .1), (x1, -.3, z + .1), 'dark', .02)
        if i < n:
            m = z + (z1 - z0 - .4) / n / 2
            k.box((-.5, H - .08, m - .75), (.5, H - .02, m + .75), 'dark', .02)
            k.box((-.36, H - .1, m - .65), (.36, H - .07, m + .65), 'cold' if i % 2 else 'warm', 0)
            k.lamp((0, H - .4, m), 0xdcebff if i % 2 else 0xffc98a, 8, 8)
    # The lane, and what runs under the glass on both sides of it.
    m = 12
    for i in range(m):
        a, c = z0 + (z1 - z0) * i / m, z0 + (z1 - z0) * (i + 1) / m
        for q in (-1.15, 0):
            k.box((q + .006, -.05, a + .006), (q + 1.144, 0, c - .006), 'plate', .01)
    for s in (-1, 1):
        k.box((s * 1.15 - .03, -.3, z0), (s * 1.15 + .03, .004, z1), 'steel', 0)
        k.box((s * 1.2 - .012, -.04, z0), (s * 1.2 + .012, -.01, z1), 'amber', 0)
        for x, y, rr, c in ((1.45, -.34, .09, 'steel'), (1.72, -.3, .06, 'orange'), (1.95, -.36, .1, 'pale'), (2.5, -.32, .07, 'teal')):
            k.tube((s * x, y, z0), (s * x, y, z1), rr, c, n=10, caps=False)
        k.box((s * 3 - .16, -.7, z0), (s * 3 + .16, -.04, z1), 'dark', .04)
        k.box((s * 2.84 - .05, -.04, z0), (s * 2.84 + .05, .1, z1), 'orange', .01)
        k.box((s * 3 - .16, H - .1, z0), (s * 3 + .16, H + .28, z1), 'dark', .04)
        k.tube((s * 2.66, 1.02, z0 + .3), (s * 2.66, 1.02, z1 - .3), .03, 'brass', n=10)
        for i in range(n * 2 + 1):
            z = z0 + .3 + (z1 - z0 - .6) * i / (2 * n)
            k.box((min(s * 2.66, s * 2.84), .98, z - .02), (max(s * 2.66, s * 2.84), 1.02, z + .02), 'steel', 0)
        # Trays and a duct along the ceiling's sides.
        k.box((min(s * 1.0, s * 1.7), H + .02, z0), (max(s * 1.0, s * 1.7), H + .2, z1), 'steel', .03)
        for j in range(3):
            k.tube((s * (1.95 + j * .17), H + .06, z0), (s * (1.95 + j * .17), H + .06, z1), .055, ('brass', 'teal', 'rubber')[j], n=8, caps=False)
    k.box((x0, H + .2, z0), (x1, H + .3, z1), 'dark', 0)
    k.portal('z', -38.7, -3, 3, H, .7, strip='warm')
    k.portal('z', -24.2, -3, 3, H, .7, strip='amber')
    s = Side(k, [-3, 0, -23.85, 3, H, -23.85], '-z')
    k.sign(s, 0, H + .19, -.01, 4.4, .36, 'ВЕСТИБЮЛЬ', 'place')
    k.sign(Side(k, [-3, 0, -38.35, 3, H, -38.35], '+z'), 0, H - .3, .75, 2.6, .34, 'ПРИЧАЛ Д1', 'place')


def lobby(k):
    b, _, w = k.lined('lobby', 'x', {'-x': ('panel', 'glass', 'panel'), '+x': ('panel', 'panel'), '-z': ('cabinet', 'panel')}, ('cold', 'warm', 'cold'), near=('lobby_out', 'cafe_door', 'neck', 'tube'), skip=('+z',), power=1.3)
    # The glass front towards the berth: a sill, posts, a deep head with a line of light.
    x0, wy0, _, x1, wy1, _ = PLAN['sight']['panes']
    v = Side(k, b, '+z')
    for a, c in ((x0, -3), (3, x1)):
        v.box(a, c, 0, wy0 - .1, .04, 1.4, 'wall', .04)
        v.box(a, c, wy0 - .1, wy0, -.1, 1.45, 'dark', .02)
        v.box(a, c, .2, .27, .0, .06, 'amber', 0)
        for t in (a + .02, (a + c) / 2, c - .02):
            v.box(t - .07, t + .07, wy0, wy1, .55, .8, 'dark', .02)
    for a, c in ((b[0], x0), (x1, b[3])):
        v.box(a, c, 0, b[4] + .5, .04, 1.4, 'wall', .02)
    v.box(b[0], b[3], wy1, b[4] + .6, .02, 1.4, 'dark', .04)
    v.box(b[0] + .3, b[3] - .3, wy1 + .16, wy1 + .22, -.01, .03, 'cold', 0)
    k.portal('x', 7.5, -49, -43.4, 3, 1.0, strip='amber')
    k.room('cafe_door', 14, eyes=k.eyes('lobby', 'cafe', step=3))
    k.floor(R['cafe_door']['box'], 'x', 0)
    k.box((6.9, 3, -49.2), (8.1, 3.1, -43.2), 'dark', 0)
    k.room('lobby_out', 12, eyes=k.eyes('lobby', 'tube', step=3))
    k.floor(R['lobby_out']['box'], 'z', 0)
    k.box((-3.2, 3.4, -40.2), (3.2, 3.5, -38.4), 'dark', 0)
    k.group = next(i for i, q in enumerate(k.rooms) if q['name'] == 'lobby')
    k.portal('z', -52, -2.8, 2.8, 3.4, .7, strip='amber')
    k.sign(w['+x'], -46.2, 3.6, .02, 4.0, .5, 'СТОЛОВАЯ «ОРБИТА»', 'food')
    k.sign(w['-z'], 5.0, 3.55, .0, 2.9, .44, 'ДИСПЕТЧЕР', 'door')
    k.sign(w['-z'], -5.0, 3.55, .0, 2.9, .44, 'ДЕРЖИСЬ ПРАВОЙ СТОРОНЫ', 'warn')


def cafe(k):
    b, _, w = k.lined('cafe', 'x', {'-x': ('panel',), '+x': ('pipes', 'light', 'panel'), '-z': ('light', 'vpipes', 'panel', 'panel')}, 'warm', near=('cafe_door', 'bay'), skip=('+z',), step=3.5, side=.7, power=1.2)
    k.portal('z', -40, 10, 22, 3.5, .5, strip='amber', kerb=False)
    Side(k, b, '+z').box(8, 9.7, 0, 4.1, .04, 1.4, 'wall', .04)
    for t in (12.6, 16.8, 20.6):
        x, z = t, -43.6
        k.tube((x, 3.6, z), (x, 2.35, z), .012, 'rubber', n=6, caps=False)
        k.tube((x, 2.35, z), (x, 2.08, z), .05, 'orange', n=20, r2=.27)
        k.tube((x, 2.1, z), (x, 2.07, z), .2, 'warm', n=18)
        down(k, (x, 2.04, z), 0xffa04a, 1.7, .74, angle=104)
    k.sign(Side(k, [14, 0, -46.4, 21, 2.7, -46.4], '-z'), 17.5, 2.72, -.52, 4.4, .44, 'СУП · ЧАЙ · ХЛЕБ', 'food')
    k.sign(w['-z'], 10.6, 2.9, .0, 2.2, .4, 'КАМБУЗ', 'door')
    # The glass bay over the planet: a floor of glass on a fine frame, a plate strip along the canteen.
    x0, _, z0, x1, H, z1 = R['bay']['box']
    k.room('bay', 12, sun=1, eyes=k.eyes('bay', 'cafe') + [(0, 1.6, z) for z in (-36, -32, -28)] + [(16, 4, -20), (26, 2, -30)])
    for i in range(8):
        a, c = x0 + (x1 - x0) * i / 8, x0 + (x1 - x0) * (i + 1) / 8
        k.box((a + .006, -.05, z0), (c - .006, 0, z0 + 2.2), 'plate', .01)
    k.box((x0, -.3, z0 + 2.2), (x1, .004, z0 + 2.26), 'steel', 0)
    k.box((x0 + .1, -.05, z0 + 2.28), (x1 - .1, -.02, z0 + 2.32), 'amber', 0)
    nx, nz = 6, 4
    for i in range(nx + 1):
        x = x0 + .08 + (x1 - x0 - .16) * i / nx
        k.box((x - .05, -.35, z0 + 2.2), (x + .05, -.06, z1), 'dark', .01)
        k.box((x - .08, 0, z1 - .14), (x + .08, H, z1 + .12), 'dark', .03)
        k.box((x - .1, H - .02, z0), (x + .1, H + .24, z1), 'dark', .02)
        k.obox((x, H - .16, z1 - .24), (.12, .62, .12), 'dark', rx=math.pi / 4, cut=.02)
    for i in range(nz + 1):
        z = z0 + 2.2 + (z1 - z0 - 2.2) * i / nz
        k.box((x0, -.3, z - .04), (x1, -.06, z + .04), 'dark', .01)
        if z > -38.4:
            for x in (x0, x1):
                k.box((x - .12, 0, z - .07), (x + .12, H, z + .07), 'dark', .03)
    for p, q in (((x0 - .12, z1 - .1), (x1 + .12, z1 + .14)), ((x0 - .14, -38.7), (x0 + .1, z1)), ((x1 - .1, -38.7), (x1 + .14, z1))):
        k.box((p[0], -.75, p[1]), (q[0], .1, q[1]), 'dark', .04)
        k.box((p[0], .1, p[1]), (q[0], .16, q[1]), 'orange', .01)
        k.box((p[0], H - .06, p[1]), (q[0], H + .4, q[1]), 'dark', .04)
    k.box((x0, H + .24, z0), (x1, H + .34, z1), 'dark', 0)
    for i in range(3):
        k.tube((x0, H + .1, z0 + 1.2 + i * .22), (x1, H + .1, z0 + 1.2 + i * .22), (.06, .09, .05)[i], ('brass', 'steel', 'teal')[i], n=10, caps=False)
    for x in (12, 16, 20):
        k.box((x - .8, H - .06, -36.5), (x + .8, H - .02, -36.3), 'dark', .01)
        k.box((x - .7, H - .08, -36.47), (x + .7, H - .06, -36.33), 'warm', 0)
        k.lamp((x, H - .5, -36.4), 0xffc98a, 7, 7)
    k.tube((x0 + .3, 1.04, z1 - .36), (x1 - .3, 1.04, z1 - .36), .03, 'brass', n=10)
    for i in range(7):
        x = x0 + .3 + (x1 - x0 - .6) * i / 6
        k.box((x - .02, .1, z1 - .38), (x + .02, 1.02, z1 - .34), 'steel', 0)
    # A telescope on a post, for the planet.
    k.tube((11.2, 0, -33.6), (11.2, 1.25, -33.6), .05, 'dark', n=12)
    k.tube((11.2, 0, -33.6), (11.2, .05, -33.6), .2, 'dark', n=18)
    k.tube((11.05, 1.5, -34.0), (11.45, 1.32, -33.1), .075, 'brass', n=14, r2=.1)
    k.box((11.1, 1.25, -33.7), (11.3, 1.42, -33.5), 'orange', .02)


def neck(k):
    b, _, w = k.lined('neck', 'z', {'-x': ('cabinet', 'panel', 'pipes'), '+x': ('pipes', 'panel', 'cabinet')}, ('cold', 'amber'), near=('lobby', 'sort'), step=3.2, side=.7, power=1.1)
    # The lock's own doors, drawn into their frames: yellow teeth in the collar.
    for z in (-53.2, -60.8):
        k.portal('z', z, -2.8, 2.8, 3.4, .9, strip='red' if z > -55 else 'amber')
        for s in (-1, 1):
            k.box((s * 2.72 - .1, .02, z - .12), (s * 2.72 + .1, 3.3, z + .12), 'hazard', .02)
    k.sign(w['-x'], -58.2, 2.86, -.02, 2.3, .36, 'ДОКИ Д2 · Д3', 'door')
    k.sign(w['+x'], -58.2, 2.86, -.02, 2.3, .36, 'ДОКИ Д4 · Д5', 'door')
    for name, x0, x1 in (('door_w', -4.5, -2.8), ('door_e', 2.8, 4.5)):
        d = R[name]['box']
        k.room(name, 12, eyes=k.eyes('neck', step=2) + grid([*d[:3], *d[3:]], 1))
        k.floor(d, 'x', 0)
        for x in (x0 + .25, x1 - .25):
            k.portal('x', x, d[2], d[5], 2.6, .5, strip='amber')
        k.box((x0, 2.6, d[2] - .2), (x1, 2.7, d[5] + .2), 'dark', 0)
        for z in (d[2] - .02, d[5] + .02):
            k.box((x0, 0, z - .06), (x1, 2.6, z + .06), 'wall', 0)


def sort(k):
    """The hall round the pit where the carousel turns: containers over people's heads and under their feet."""
    q = R['sort']
    b = q['box']
    hx0, bottom, hz0, hx1, _, hz1 = PLAN['sight']['pit']
    ring = [p for p in k.eyes('sort') if not (hx0 < p[0] < hx1 and hz0 < p[2] < hz1)]
    k.room('sort', 15, eyes=ring + k.eyes('neck', 'quarters', 'works_door', 'shop', step=3))
    holes = k.holes(PLAN['rooms'], q)
    low = [*b[:4], 4.1, b[5]]
    bays = {'-x': ('vpipes', 'panel', 'cabinet', 'light'), '+x': ('panel', 'vent', 'cabinet'), '-z': ('panel', 'light', 'glass', 'vpipes'), '+z': ('panel', 'cabinet', 'panel', 'pipes')}
    w = {}
    for s in ('-x', '+x', '-z', '+z'):
        w[s] = k.wall(low, s, holes[s], bays[s], 3.7)
        k.wall(b, s, (), ['glass', 'panel', 'vpipes', 'glass', 'vent', 'pipes'], 3.7, lo=4.72, light=0)
        w[s].box(w[s].t0, w[s].t1, 4.1, 4.74, .0, .6, 'dark', .04)
        n = round((w[s].t1 - w[s].t0) / 3.7)
        for i in range(n):
            a, c = w[s].t0 + (w[s].t1 - w[s].t0) * i / n + .5, w[s].t0 + (w[s].t1 - w[s].t0) * (i + 1) / n - .5
            w[s].box(a, c, 4.74, 4.77, .02, .12, 'cold' if i % 3 else 'warm', 0)
    for s in ('-z', '+x'):
        k.gallery(w[s], w[s].t0, w[s].t1, 4.44)
        for i in range(round((w[s].t1 - w[s].t0) / 3.7)):
            if s != '-z' or not 4.4 < w[s].t0 + 1.8 + i * 3.7 < 9:   # not over the sign of the cabin row
                w[s].box(w[s].t0 + 1.0 + i * 3.7, w[s].t0 + 2.6 + i * 3.7, 4.22, 4.27, -1.1, -.95, 'warm', 0)
    k.floor(b, 'z', .8, skip=(hx0, hz0, hx1, hz1))
    e = [b[0] - .5, b[2] - .5, b[3] + .5, b[5] + .5]
    for p, r in (((e[0], e[1]), (e[2], hz0 - .3)), ((e[0], hz1 + .3), (e[2], e[3])), ((e[0], hz0 - .3), (hx0 - .3, hz1 + .3)), ((hx1 + .3, hz0 - .3), (e[2], hz1 + .3))):
        k.box((p[0], -.7, p[1]), (r[0], -.6, r[1]), 'dark', 0)
    for p, r in (((hx0 - .3, hz0 - .3), (hx1 + .3, hz0)), ((hx0 - .3, hz1), (hx1 + .3, hz1 + .3)), ((hx0 - .3, hz0), (hx0, hz1)), ((hx1, hz0), (hx1 + .3, hz1))):
        k.box((p[0], -.9, p[1]), (r[0], .015, r[1]), 'hazard', .01)
    # The roof: a deep round eye over the carousel, beams to it, ducts in the corners.
    cx, cz = (hx0 + hx1) / 2, (hz0 + hz1) / 2
    k.ceiling(b, 'z', 3.6, lamps='cold', power=0, every=9)
    k.tube((cx, 8.5, cz), (cx, 9.6, cz), 4.4, 'dark', n=40, caps=False)
    k.tube((cx, 8.5, cz), (cx, 8.75, cz), 4.6, 'orange', n=40)
    k.tube((cx, 8.46, cz), (cx, 8.5, cz), 4.1, 'cold', n=40)
    k.tube((cx, 8.4, cz), (cx, 8.5, cz), 3.6, 'dark', n=40)
    for i in range(8):
        a = math.tau * (i + .5) / 8
        x, z = cx + math.cos(a) * 6.9, cz + math.sin(a) * 6.9
        if abs(x) < 10.4:
            k.obox((cx + math.cos(a) * 6.4, 8.72, cz + math.sin(a) * 6.4), (4.4, .5, .4), 'dark', ry=-a, cut=.04)
    for s in (-1, 1):
        for q in (-1, 1):
            down(k, (cx + s * 5.2, 8.3, cz + q * 5.2), COLD, 1.05, angle=62, soft=.6, air=.11)
    # The carousel is lit from its ring, straight down the pit; the warm air of the hold comes up.
    down(k, (cx, 8.3, cz), COLD, .8, -4, angle=54, air=.12)
    k.jet((cx - 3.4, -3.2, cz + 2.6), (.5, 5.4, -.3), .5, 1.5, (.24, .27, .32), .8, speed=.7)
    k.jet((8.6, .05, -78.6), (-.5, 2.4, .3), .12, .55, (.30, .29, .27), 1.3, speed=1.1)
    for x, z in ((-8, -76.8), (0, -77.4), (7.8, -74), (7.8, -67), (-7.4, -64), (0, -63.4), (-7.6, -70.6)):
        k.tube((x, 7.4, z), (x, 3.95, z), .02, 'rubber', n=6, caps=False)
        k.tube((x, 3.95, z), (x, 3.7, z), .09, 'dark', n=14, r2=.27)
        k.tube((x, 3.72, z), (x, 3.68, z), .23, 'warm', n=14)
        down(k, (x, 3.62, z), WARM, 1.35, angle=92)
    k.portal('z', -61.6, -2.8, 2.8, 3.4, .6, strip='amber')
    k.portal('z', -79.5, 4.4, 9, 3.2, .6, strip='warm')
    k.sign(w['-z'], 6.7, 3.62, -.5, 3.4, .5, 'ЖИЛОЙ РЯД', 'house')
    k.sign(w['-x'], -70.7, 3.2, -.03, 2.8, .52, 'ЦЕХ · РЕМОНТ', 'shop')
    # The line under the roof: a rail across the hall, hatches with curtains at both ends.
    for z in (-64.05, -62.85):
        k.box((b[0] - .4, 7.55, z - .08), (b[3] + .4, 7.8, z + .08), 'orange', .02)
    for x in (-8, -3, 3, 8):
        k.box((x - .1, 7.6, -64.3), (x + .1, 8.9, -62.6), 'dark', .02)
    for s, x in ((-1, b[0]), (1, b[3])):
        k.box((x - .3 if s < 0 else x - .12, 5.55, -64.7), (x + .12 if s < 0 else x + .3, 5.75, -62.2), 'hazard', .02)
        k.box((x - .3 if s < 0 else x - .12, 7.35, -64.7), (x + .12 if s < 0 else x + .3, 7.55, -62.2), 'hazard', .02)
        for z in (-64.7, -62.4):
            k.box((x - .3 if s < 0 else x - .12, 5.55, z), (x + .12 if s < 0 else x + .3, 7.55, z + .2), 'hazard', .02)
        k.strips((x - .05, 5.75, -64.5), (x + .05, 7.35, -62.4), .17)
    k.strips((-10.9, .72, -61.56), (-9.7, 1.75, -61.5))
    # The pit itself.
    k.room('pit', 9, eyes=[p for p in ring if hx0 - 1.3 < p[0] < hx1 + 1.3 and hz0 - 1.3 < p[2] < hz1 + 1.3] + [(p[0], 1.9, p[2]) for p in ring[::3]])
    k.shaft([hx0, bottom, hz0, hx1, -.9, hz1])
    # The carousel: a column with rings of cases, every other ring the other way round.
    for g, (rings, speed) in enumerate((((-27.5, -15.5, -3.6), .10), ((-21.5, -9.5, 5.2), -.13))):
        k.room(f'carousel{g}', 11)
        me = len(k.rooms) - 1
        for y in rings:
            top = y > 0
            rad = 3.15 if not top else 3.0
            k.tube((cx, y - .35, cz), (cx, y + .15, cz), 1.25, 'dark', n=28)
            k.tube((cx, y - .1, cz), (cx, y + .02, cz), 1.32, 'orange', n=28)
            k.tube((cx, y - .28, cz), (cx, y - .12, cz), rad + 1.15, 'steel', n=40, caps=True)
            k.tube((cx, y - .3, cz), (cx, y - .1, cz), rad + 1.2, 'hazard', n=40, caps=False)
            n = 9
            for i in range(n):
                a = math.tau * i / n + y
                x, z = cx + math.cos(a) * rad, cz + math.sin(a) * rad
                m = ('orange', 'pale', 'teal', 'pale', 'wall', 'orange', 'pale', 'teal', 'dark')[i]
                h = (1.7, 1.4, 1.7)[i % 3]
                k.obox((x, y - .12 + h / 2, z), (1.5, h, 1.55), m, ry=-a, cut=.05)
                k.obox((x, y - .12 + h * .5, z), (1.53, .1, 1.58), 'dark', ry=-a, cut=.0)
                for s in (-1, 1):
                    k.obox((x - math.sin(a) * s * .74, y - .12 + h / 2, z + math.cos(a) * s * .74), (1.54, h + .03, .1), 'dark', ry=-a, cut=.02)
                k.obox((x + math.cos(a) * .76, y - .12 + h * .72, z + math.sin(a) * .76), (.03, .18, .5), 'cyan' if i % 4 == 0 else 'amber' if i % 4 == 2 else 'white', ry=-a, cut=0)
        k.rooms[me]['moving'] = True
        k.moving.append({'room': me, 'kind': 'spin', 'at': [cx, 0, cz], 'axis': [0, 1, 0], 'speed': speed})
    k.room('carousel-post', 9, eyes=ring)
    k.tube((cx, bottom, cz), (cx, 8.6, cz), .8, 'wall', n=26, caps=False)
    for y in (-24, -18, -12, -6, 1.2, 3.1, 7.9):
        k.tube((cx, y, cz), (cx, y + .4, cz), .98, 'dark', n=26)
    for i in range(8):
        a = math.tau * i / 8
        k.tube((cx + math.cos(a) * .88, bottom, cz + math.sin(a) * .88), (cx + math.cos(a) * .88, 8.6, cz + math.sin(a) * .88), (.05, .07)[i % 2], ('brass', 'steel', 'teal', 'orange')[i % 4], n=8, caps=False)
    k.tube((cx, 2.5, cz), (cx, 2.56, cz), 1.02, 'cyan', n=26, caps=False)
    # What rides: containers under the rail, cases on the low belt.
    k.room('line', 12)
    me = len(k.rooms) - 1
    S = 5.4
    for i in range(6):
        x = -16 + i * S
        k.case(x, 5.86, -64.1, x + 2.3, 7.14, -62.8, 'orange')
        k.box((x + .9, 7.14, -63.6), (x + 1.4, 7.6, -63.3), 'dark', .02)
        k.box((x + .7, 7.5, -64.15), (x + 1.6, 7.62, -62.75), 'hazard', .02)
    k.rooms[me] |= {'moving': True, 'units': 6, 'ref': 3}
    k.moving.append({'room': me, 'kind': 'loop', 'move': [S, 0, 0], 'back': [0, 0, 0], 'speed': .9})
    k.room('belt', 16)
    me = len(k.rooms) - 1
    S = 1.4   # from inside the sorter's head to behind the curtain, never through the outer wall
    for i in range(5):
        z = -68.5 + i * S
        k.case(-10.72, .73, z, -9.9, 1.32, z + .95, 'teal')
    k.rooms[me] |= {'moving': True, 'units': 5, 'ref': 2}
    k.moving.append({'room': me, 'kind': 'loop', 'move': [0, 0, S], 'back': [0, 0, 0], 'speed': .42})


def shop(k):
    q = R['shop']
    s = q['box']
    k.room('shop', 18, eyes=[p for p in k.eyes('sort', step=1.8) if p[0] > 5])
    k.floor(s, 'z', 0)
    k.box((s[0], 3.2, s[2] - .3), (s[3] + .3, 3.3, s[5] + .3), 'dark', 0)
    k.box((s[3] - 1.0, 3.14, s[2] + .4), (s[3] - .8, 3.2, s[5] - .4), 'cold', 0)
    k.box((s[0] + .75, 3.14, s[2] + .4), (s[0] + .9, 3.2, s[5] - .4), 'warm', 0)
    r = k.r
    for side in ('+x', '-z', '+z'):
        v = Side(k, s, side)
        v.box(v.t0, v.t1, 0, 3.2, .3, .36, 'wall', 0)
        n = max(2, round((v.t1 - v.t0) / 1.25))
        for i in range(n + 1):
            t = v.t0 + (v.t1 - v.t0) * i / n
            v.box(t - .025, t + .025, 0, 2.9, -.1, .3, 'dark', 0)
        for y in (.12, .62, 1.12, 1.62, 2.12, 2.55):
            v.box(v.t0, v.t1, y - .03, y, -.1, .3, 'steel', 0)
            t = v.t0 + .1
            while t < v.t1 - .25:
                d, h, c = r.uniform(.12, .42), r.uniform(.12, .4), r.random()
                if c < .6:
                    v.box(t, t + d, y, y + h, r.uniform(-.06, .02), .24, r.choice(['orange', 'teal', 'pale', 'white', 'dark', 'steel', 'wall']), .012)
                elif c < .85:
                    v.tube((t + .08, y, .08), (t + .08, y + h, .08), .07, r.choice(['brass', 'steel', 'teal', 'orange', 'white']), n=10)
                t += d + r.uniform(.03, .15)
    k.portal('x', 10.95, s[2], s[5], 3.2, .5, strip='warm')
    for z in (-73.6, -71, -68.4):
        down(k, (13, 3.1, z), COLD if z == -71 else WARM, 1.5, angle=86)


def works(k):
    b, _, w = k.lined('works', 'x', {'-x': ('plain',), '+x': ('cabinet', 'vpipes', 'panel'), '-z': ('panel', 'glass', 'plain', 'plain', 'shutter'), '+z': ('panel', 'pipes', 'vent', 'light')}, ('cold', 'cold', 'warm'), near=('works_door',), step=3.5, side=.8, power=1.5)
    k.room('works_door', 14, eyes=k.eyes('works', 'sort', step=3))
    d = R['works_door']['box']
    k.floor(d, 'x', 0)
    for x in (-11.8, -11.2):
        k.portal('x', x, d[2], d[5], 2.8, .5, strip='amber' if x < -11.5 else 'cold')
    k.box((d[0], 2.8, d[2] - .2), (d[3], 2.9, d[5] + .2), 'dark', 0)
    k.group = next(i for i, q in enumerate(k.rooms) if q['name'] == 'works')
    # The hoist over the stand: a beam across, a trolley, chains to the engine.
    for x in (-24.6, -14.2):
        k.box((x - .15, 4.75, b[2]), (x + .15, 5.05, b[5]), 'orange', .03)
    k.box((b[0] + .2, 4.4, -71.5), (b[3] - .2, 4.75, -71.1), 'orange', .04)
    k.box((-20.3, 4.0, -71.65), (-19.1, 4.45, -70.95), 'dark', .04)
    for x in (-20.9, -18.5):
        k.tube((-19.7, 4.0, -71.3), (x, 2.5, -71.3), .02, 'steel', n=6, caps=False)
    k.box((-20.1, 3.86, -71.5), (-19.3, 4.0, -71.1), 'hazard', .02)
    # A painted bay round the stand, a pit light under it.
    for p, q in (((-22.8, -74.4), (-16.6, -74.28)), ((-22.8, -68.4), (-16.6, -68.28)), ((-22.8, -74.4), (-22.68, -68.28)), ((-16.72, -74.4), (-16.6, -68.28))):
        k.box((p[0], 0, p[1]), (q[0], .003, q[1]), 'hazard', 0)
    # Work lamps on arms.
    for x, z, s in ((-22.9, -68.7, 1), (-16.4, -73.9, -1)):
        k.tube((x, 0, z), (x, 2.3, z), .03, 'steel', n=10)
        k.tube((x, 0, z), (x, .04, z), .3, 'dark', n=18)
        k.obox((x + s * .1, 2.35, z), (.5, .3, .12), 'orange', ry=-.7 * s, cut=.03)
        k.obox((x + s * .16, 2.34, z + (-.06 if s > 0 else .06)), (.42, .22, .06), 'cold', ry=-.7 * s, cut=0)
        k.spot((x + s * .3, 2.3, z), (x + s * 3.4, .4, z + (-1.2 if s > 0 else 1.2)), COLD, 58, angle=84)
    k.sign(w['+z'], -14, 3.4, .0, 2.4, .42, 'СКЛАД ЧАСТЕЙ', 'door')
    k.sign(w['-z'], -23.2, 3.5, .0, 3.0, .44, 'НЕ СТОЙ ПОД ГРУЗОМ', 'warn')


def quarters(k):
    b, _, w = k.lined('quarters', 'z', {'-x': ('door', 'pipes', 'door', 'cabinet', 'door', 'panel'), '+x': ('panel', 'door', 'vent', 'door', 'panel', 'door')}, ('warm', 'cold', 'warm'), near=('sort', 'bunks'), step=3.7, side=.7, power=1.0)
    for z in (-87, -94.4):
        k.portal('z', z, 4.4, 9, 3.2, .4, strip='amber')
    n = 0
    for s, sg in (('-x', 1), ('+x', -1)):
        v = w[s]
        c = [t for t in (-99.7, -92.3, -84.9)] if s == '-x' else [-96.0, -88.6, -81.2]
        for t in c:
            n += 1
            k.sign(v, t, 2.6, .0, .95, .24, f'К-{n:02d}', 'door')


def bunks(k):
    b, _, w = k.lined('bunks', 'x', {'-x': ('panel', 'panel', 'light'), '+x': ('door', 'panel'), '-z': ('plain', 'plain', 'plain', 'panel'), '+z': ('plain', 'plain', 'panel')}, ('warm', 'cold', 'warm'), near=('quarters', 'to_line'), step=4.0, side=.9, power=1.7)
    k.portal('x', 9.1, -109.2, -106, 2.8, .4, strip='amber')
    k.portal('z', -101.5, 4.4, 9, 3.2, .6, strip='warm')
    k.sign(w['+x'], -103.6, 2.7, .0, 1.5, .34, 'ДУШЕВЫЕ', 'door')
    k.sign(w['+x'], -107.6, 3.1, .0, 2.9, .4, 'ПОЕЗД «ВИТОК»', 'place')
    k.sign(w['-z'], -1.4, 2.98, -1.28, 4.6, .4, 'ТИХО · СМЕНА СПИТ', 'house')


def to_line(k):
    """From the capsules to the trains: a service way along the district's heart, narrow, pipes on both sides."""
    _, _, w = k.lined('to_line', 'z', {'-x': ('panel', 'pipes', 'cabinet', 'light', 'panel', 'vpipes', 'vent'), '+x': ('pipes', 'panel', 'shutter', 'vent', 'light', 'panel', 'cabinet')}, ('warm', 'cold', 'warm'), near=('bunks',), step=3.6, side=.6, power=1.0)
    for z in (-113.4, -120.8, -128.2):
        k.portal('z', z, 11.6, 15, 3.2, .4, strip='amber')
    k.sign(w['+x'], -108.6, 2.35, -.04, 3.2, .8, 'ПОЕЗДА', 'place', '«Виток» · каждые 46 секунд')
    k.sign(w['-x'], -117, 2.35, -.04, 2.8, .62, 'КАПСУЛЫ · ПРИЧАЛ Д1', 'door')
    k.sign(w['+x'], -124.6, 2.35, -.04, 3.0, .7, 'ПОЛНОЧЬ', 'shop', 'лавки · бар · город')


def deck(k):
    """Berth Д1: plates between tanks, racks and crates; the ship stands close to its works."""
    x0, z0, x1, z1 = -26, -24, 26, 26
    air = [(d * .5, 6 + d * .42, 20 + d) for d in (0, 10, 25, 50, 90)] + [(x, y, 0) for x in (-8, 8) for y in (12, 22, 40)] + [(-40, 14, 20), (40, 14, 20)]
    k.room('deck', 7, sun=1, eyes=[(x, 1.65, z) for x in range(-20, 21, 4) for z in range(-22, 26, 4)] + air + k.eyes('tube', step=4))
    nx, nz = 13, 12
    for i in range(nx):
        for j in range(nz):
            a, c = x0 + 1 + (x1 - x0 - 2) * i / nx, z0 + (z1 - z0) * j / nz
            k.box((a + .015, -.08, c + .015), (a + (x1 - x0 - 2) / nx - .015, 0, c + (z1 - z0) / nz - .015), 'plate', .02)
    k.box((x0, -.74, z0), (x1, -.64, z1), 'dark', 0)
    for x in (x0, x1 - 1):
        for i in range(25):
            a = z0 + (z1 - z0) * i / 25
            k.box((x, -.05, a + .02), (x + 1, -.01, a + (z1 - z0) / 25 - .02), 'grate', 0)
        for i in range(8):
            a = z0 + 3 + (z1 - z0 - 6) * i / 7
            k.box((x + .46, -.4, a - .6), (x + .54, -.36, a + .6), 'amber', 0)
    for p, q in (((x0 - .4, z0 - .1), (x0, z1 + .1)), ((x1, z0 - .1), (x1 + .4, z1 + .1)), ((x0, z1), (x1, z1 + .4)), ((x0, z0 - .4), (x1, z0))):
        k.box((p[0], -1.6, p[1]), (q[0], .1, q[1]), 'dark', .05)
        if q[0] - p[0] < 1:
            k.box((p[0] - .02, -.5, p[1] + 1), (q[0] + .02, -.4, q[1] - 1), 'amber', 0)
        else:
            k.box((p[0] + 1, -.5, p[1] - .02), (q[0] - 1, -.4, q[1] + .02), 'amber', 0)
    for b in ([x0, 0, z1 - .1, x1, 1.1, z1], [x0, 0, z0, x0 + .1, 1.1, z1], [x1 - .1, 0, z0, x1, 1.1, z1], [x0, 0, z0, -3.3, 1.1, z0 + .1], [3.3, 0, z0, x1, 1.1, z0 + .1]):
        k.t_rail(b, '-z')
    # Hoses from the works to the pad's edge.
    for z, x, e, rr, m in ((3.2, -20.6, -11.6, .07, 'rubber'), (3.7, -20.6, -11.8, .05, 'orange'), (-12, 20.6, 11.8, .07, 'rubber'), (-12.6, 20.6, 11.6, .045, 'teal')):
        n = 9
        pts = [(x + (e - x) * i / n, rr, z + math.sin(i * 1.1 + z) * .5 * min(1, i / 2, (n - i) / 2)) for i in range(n + 1)]
        for p, q in zip(pts, pts[1:]):
            k.tube(p, q, rr, m, n=8, caps=False)
            k.ball(q, rr, m, n=8)
        k.box((min(e, e - .3), 0, z - .25), (max(e, e + .3), .3, z + .25), 'hazard', .03)
    for t in PLAN['deck_things']:
        k.thing(t)


def face(k):
    """The vestibule from outside and the district's wall behind it, dressed up to the third storey."""
    far = [(x, 1.65, z) for x in (-18, -9, 0, 9, 18) for z in (-20, -8, 6, 22)] + [(x * 1.4, 4 + z * .45, z) for x in (-20, 0, 20) for z in (10, 40, 90)] + [(-60, 24, 0), (60, 24, 0)]
    ledge = [(x, 1.65, -58.2) for x in range(-33, 34, 3)]
    k.room('face', 7, sun=1, eyes=far + ledge + k.eyes('tube', step=3) + [(x, 1.6, -33.4) for x in (11, 16, 21)])
    r = k.r
    m = PLAN['module'][0]
    # The front towards the berth.
    f = k.wall([m[0], -1.2, m[5], m[3], 5.2, -20], '-z', [(-6.7, 6.7, 3.5), (9.8, 22.2, 3.6)], ['panel', 'vent', 'pipes'], 3.6, light=2)
    f.box(m[0], m[3], -1.6, -.7, -.2, .6, 'dark', .05)
    f.box(m[0], m[3], 5.0, 6.0, -.25, .8, 'dark', .06)
    f.box(m[0] + .3, m[3] - .3, 5.16, 5.24, -.28, -.24, 'amber', 0)
    k.sign(f, 0, 4.55, -.3, 8.2, .82, 'ВЕСТИБЮЛЬ · ПРИЧАЛ Д1', 'place', 'зал · столовая · цех')
    f.box(-4.3, 4.3, 4.08, 5.02, -.27, .1, 'dark', .03)
    k.sign(f, 16, 4.5, -.3, 5.2, .56, 'СТОЛОВАЯ «ОРБИТА»', 'food')
    f.box(13.3, 18.7, 4.18, 4.82, -.27, .1, 'dark', .03)
    for t in (-7.8, -5, 5, 8.4, 11, 21, 23):
        f.box(t - .5, t + .5, 3.86, 3.94, -.5, -.1, 'dark', .02)
        f.box(t - .42, t + .42, 3.83, 3.86, -.46, -.16, 'warm', 0)
        k.lamp(f.p(t, 3.4, -.9), 0xffc98a, 12, 10)
    # Its sides and its back.
    sw = k.wall([-34, -1.2, m[2], m[0], 5.2, m[5]], '+x', [], ['pipes', 'panel', 'vent', 'cabinet'], 3.7, light=2)
    se = k.wall([m[3], -1.2, m[2], 34, 5.2, m[5]], '-x', [], ['pipes', 'vent', 'panel'], 3.7, light=2)
    bk = k.wall([m[0], -1.2, -60, m[3], 5.2, m[2]], '+z', [(-4.3, 4.3, 4.5)], ['panel', 'pipes', 'cabinet', 'vent'], 3.8, light=2)
    for v in (sw, se, bk):
        v.box(v.t0, v.t1, 5.0, 6.0, -.2, .8, 'dark', .06)
        v.box(v.t0 + .3, v.t1 - .3, 3.86, 3.92, -.2, -.05, 'cold', 0)
    n = PLAN['module'][1]
    for s, a in (('+x', [-34, 0, -60, n[0], 4.2, m[2]]), ('-x', [n[3], 0, -60, 34, 4.2, m[2]])):
        v = k.wall(a, s, [(-59.4, -57, 2.6)], ['panel', 'pipes'], 3.2, light=0)
        v.box(v.t0, v.t1, 4.1, 4.7, -.1, .8, 'dark', .04)
        k.sign(v, -58.2, 3.15, -.02, 2.2, .42, 'ШЛЮЗ · ЗАЛ', 'door')
    k.box((n[0], 4.2, -60), (n[3], 4.7, m[2]), 'dark', .04)
    # The roof: plant, ducts, lamps on posts.
    k.box((m[0], 5.5, m[2]), (m[3], 5.9, m[5]), 'dark', .03)
    for x0, z0, x1, z1, h in ((-6.8, -51, -1.6, -46.6, 1.6), (1.8, -50.4, 6, -44, 1.1), (9.6, -51.6, 14.8, -47, 1.9), (16.4, -50.6, 21.6, -43.4, 1.3)):
        k.box((x0, 5.9, z0), (x1, 5.9 + h, z1), r.choice(['wall', 'pale']), .06)
        for i in range(int((x1 - x0) / .4)):
            k.box((x0 + .1 + i * .4, 5.9 + h, z0 + .2), (x0 + .16 + i * .4, 6.1 + h, z1 - .2), 'dark', 0)
        k.box((x0 + .2, 6.1, z1), (x1 - .2, 5.7 + h, z1 + .05), 'dark', .01)
    for z, rr, c in ((-42.6, .22, 'steel'), (-42.0, .14, 'orange'), (-41.5, .18, 'pale')):
        k.tube((m[0] + .4, 5.95 + rr, z), (m[3] - .4, 5.95 + rr, z), rr, c, n=14)
        for i in range(9):
            x = m[0] + 1.4 + i * 3.6
            k.box((x - .1, 5.9, z - rr - .05), (x + .1, 6.0 + 2 * rr, z + rr + .05), 'dark', .02)
    for x in (-7.6, 8, 22.8):
        k.tube((x, 5.9, -40), (x, 10.6, -40), .09, 'dark', n=12)
        k.box((x - .5, 10.3, -40.2), (x + .5, 10.6, -39.0), 'dark', .04)
        k.box((x - .42, 10.27, -39.9), (x + .42, 10.3, -39.1), 'cold', 0)
        k.lamp((x, 9.6, -38), 0xdcebff, 50, 24)
    # The ledge along the district's wall, the way to the other docks.
    for a in ([-34, 0, -60, -4.3, 3, -56.4], [4.3, 0, -60, 34, 3, -56.4]):
        k.floor(a, 'x', .7)
        k.box((a[0], -.9, -56.4), (a[3], .02, -56.2), 'hazard', .01)
    # The district's wall: people's height first, then storeys of works.
    d = k.wall([-34, 0, -60, 34, 4.4, -40], '-z', [(-4.3, 4.3, 4.4)], ['panel', 'pipes', 'cabinet', 'vent', 'door', 'panel', 'glass'], 4.2, light=2)
    d.box(-34, 34, 4.4, 5.0, -.35, .6, 'dark', .06)
    d.box(-34, 34, 5.0, 12.4, .6, .75, 'dark', 0)
    k.gallery(d, -34, 34, 5.0, 1.7)
    q = 9
    for i in range(q + 1):
        t = max(-33.5, min(33.5, -34 + 68 * i / q))
        d.box(t - .45, t + .45, 5.0, 12.9, -.45, .7, 'dark', .08)
        d.box(t - .09, t + .09, 6, 11.4, -.5, -.45, 'steel', 0)
        d.box(t - .3, t + .3, 9.6, 9.66, -1.4, -.9, 'warm' if i % 2 else 'cold', 0)
        d.box(t - .34, t + .34, 9.66, 10.1, -1.5, -.4, 'dark', .05)
        k.lamp(d.p(t, 8.9, -1.6), 0xffd0a0 if i % 2 else 0xe4eeff, 44, 22)
    k.storeys(d, q, 5.1, 12.0)
    d.box(-34, 34, 11.9, 12.9, -.3, .8, 'dark', .08)
    d.box(-34, 34, 12.3, 12.42, -.33, -.28, 'cold', 0)
    for i in range(q):
        t = -34 + 68 * (i + .5) / q
        if abs(t) > 4.5:
            d.box(t - .5, t + .5, 4.22, 4.29, -.32, -.14, 'warm', 0)
            k.lamp(d.p(t, 3.8, -.9), 0xffc98a, 12, 9)
    # The bottom of the gaps beside the vestibule: pipes over a dark floor.
    for a, c in ((-34, m[0]), (m[3], 34)):
        k.box((a, -1.3, -56.2), (c, -1.2, -40), 'dark', 0)
        for i in range(5):
            z = -55.6 + i * 3.4 + r.uniform(-.4, .4)
            rr = r.choice([.12, .2, .28])
            k.tube((a, -1.2 + rr, z), (c, -1.2 + rr, z), rr, r.choice(['steel', 'brass', 'pale', 'orange', 'teal']), n=12, caps=False)
    for t in PLAN['ledge_things']:
        k.thing(t)


def main():
    k = Dress('dock', 11, PLAN['rooms'], paint=PAINT, glow=GLOW, pools=True)
    for f in (lobby, cafe, neck, sort, shop, works, quarters, bunks, to_line, tube, deck, face):
        f(k)
    where = {q['name']: i for i, q in enumerate(k.rooms)}
    # The things of the plan go to the room they stand in.
    for t in PLAN['things']:
        c = [(t['box'][i] + t['box'][i + 3]) / 2 for i in range(3)]
        home = next(where[n] for n, q in R.items() if n in where and all(q['box'][a] - .5 <= c[a] <= q['box'][a + 3] + .5 for a in (0, 2)))
        k.group, k.dens = home, 20
        k.thing(t)
    # The light of the spots where people stand and walk.
    stuff = PLAN['things'] + PLAN['deck_things'] + PLAN['ledge_things']
    p0 = PLAN['sight']['pit']
    spots = {n: q['box'] for n, q in R.items() if n in where}
    spots |= {'deck': [-26, 0, -24, 26, 0, 26], 'face': [-34, 0, -59.8, 34, 0, -56.6]}
    for n, b in spots.items():
        k.group = where[n]
        for x, y, z in grid(b, 5 if n == 'deck' else 2.2, (1.15,), .5):
            if n == 'sort' and p0[0] < x < p0[3] and p0[2] < z < p0[5] or any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in stuff):
                continue
            k.probe((x, y, z))
    if MODE != 'nocull':
        k.cull()
    k.pack(4096, 2048)
    # The masses round the rooms: the district over, beside and behind them, its tower, the deck's pylons and the control tower.
    blocks = [[-300, 13, -260, 300, 24, -60.8], [-300, -14, -260, -34, 13, -60.1], [34, -14, -260, 300, 13, -60.1], [-330, 24, -270, 330, 150, -100], [-41, 17, -23, -27, 23, -9], [-36, -24, -18, -32, 17, -14]]
    # The planet's shine is the only sky here: a little cold light from everywhere.
    k.bake(blocks, samples={'grey': 48, 'nocull': 32, 'draft': 256}.get(MODE, 1200), sky=(.075, .10, .14), sun=4.6, sun_color=(1, .95, .88))
    k.write(HERE)


main()
