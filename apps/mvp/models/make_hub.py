"""The walk through the port «Каскад», built and lit in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_hub.py -- [grey|draft|final]

Alex, 22.12: «мы не должны себя чувствовать слишком большими по отношению к
миру… как будто внутри большой работающей машины, и ты где-то там на отшибе».
So the way from the flat to the ship is a chain of small rooms inside the
port's body: passages 5 to 7 m wide, ceilings of 3 to 5 m, something to look
at every 2 to 4 m, a turn before 35 m; the big things (the shaft, the engine
hall, the ship's berth) are seen from its edge. The plan is hub.json, which
the colliders are made from too. Writes hub_parts.bin,
hub_parts.json and hub_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
MASS = json.load(open(os.path.join(HERE, 'masses.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in PLAN['rooms']}

# Alex, 23.12: «слишком чистый воздух, освещение примитивное». The port is dark
# paint and polished dark floors; the light comes in patches from lamps with
# shades, in shafts from above, from the tubes of the shops and from the works.
PAINT = {
    'wall': (.150, .140, .127), 'pale': (.330, .305, .268), 'dark': (.040, .042, .046), 'plate': (.060, .060, .062), 'concrete': (.170, .163, .150), 'teal': (.032, .115, .122),
    'warm': (1, .66, .34), 'cold': (.68, .87, 1),
}
GLOW = {'warm': 15, 'cold': 13, 'amber': 9, 'red': 7, 'window': 1.1, 'furnace': 18}
SODIUM, WARM, COLD, SKY = 0xffa04a, 0xffb46a, 0xb4dcff, 0x9fe6ee
DOWN = (0, -1, 0)


def into(k, name, dens=16):
    """What comes next belongs to this room again."""
    k.group, k.dens = next(i for i, q in enumerate(k.rooms) if q['name'] == name), dens


def down(k, p, color, bright=1.3, floor=0.0, angle=80, **o):
    """A lamp that hangs at p and lights a patch under it, `bright` times white paper."""
    k.spot(p, (p[0], floor, p[2]), color, bright * math.pi * (p[1] - floor) ** 2, angle=angle, **o)


def house(k):
    b, _, w = k.lined('house', 'x', {'-x': ('panel', 'panel'), '-z': ('light', 'panel', 'door', 'panel', 'light'), '+z': ('panel', 'door', 'panel'), '+x': ('panel',)}, ('warm', 'warm', 'cold', 'warm', 'warm'), near=('house_south',), power=.95)
    k.portal('x', 65.75, -69, -66.4, 2.6, .5, strip='cold')
    k.sign(w['-z'], 54.8, 3.35, -.03, 3.6, .5, 'ЖИЛОЙ БЛОК 7', 'house', 'Лифт · квартиры 7-001…7-240')
    k.sign(w['-z'], 59.3, 3.36, -.03, 2.9, .46, 'К ПОЕЗДАМ', 'door', tint='warm')
    b, _, w = k.lined('house_south', 'z', {'-x': ('light', 'panel', 'pipes'), '+x': ('panel', 'cabinet', 'panel')}, 'warm', near=('house', 'house_door'), skip=('-z',), power=1.0, every=2)
    k.room('house_door', 16, eyes=k.eyes('house_south', 'court', step=3))
    k.floor(R['house_door']['box'], 'z', 0)
    k.portal('z', -49.75, 45.7, 48.7, 2.8, .5)
    k.portal('z', -48.25, 45.7, 48.7, 2.8, .5, strip='amber')
    k.box((45.4, 2.8, -49.6), (49, 3.4, -48.4), 'dark', 0)
    for x in (45.55, 48.7):
        k.box((x, 0, -49.5), (x + .15, 2.8, -48.5), 'wall', .02)


def to_train(k):
    """The way from the house to the platform of «Кольцо 1»: narrow, along the pipes of the block, the line's stripe leads."""
    b, _, w = k.lined('to_train', 'z', {'-x': ('pipes', 'light', 'panel', 'pipes', 'cabinet', 'panel'), '+x': ('panel', 'vpipes', 'pipes', 'light', 'panel', 'vent')}, ('warm', 'cold', 'warm', 'warm', 'amber', 'warm'), near=('house', 'to_train_door'), power=.5, step=4.25, side=.6, skip=('-z',), every=3)
    for s in ('-x', '+x'):
        w[s].box(b[2] + .3, b[5] - .3, 1.30, 1.40, -.035, -.005, 'orange', 0)
    for i, z in enumerate((-78.9, -87.4)):
        k.portal('z', z, 57.6, 61, 3.2, .45, strip=('warm', 'cold')[i])
    for z, c in ((-74.6, SODIUM), (-83.2, COLD), (-91.6, SODIUM)):
        k.tube((59.3, 3.2, z), (59.3, 2.98, z), .1, 'dark', n=16, r2=.26)
        k.tube((59.3, 3.0, z), (59.3, 2.96, z), .22, 'cold' if c == COLD else 'warm', n=16)
        down(k, (59.3, 2.93, z), c, 1.25, angle=88, radius=.2)
    k.sign(w['-x'], -73.2, 2.35, -.05, 2.6, .5, 'ПЛАТФОРМА', 'place', 'Кольцо 1 · ворота «Каскад»')
    k.sign(w['+x'], -93.4, 2.35, -.05, 2.6, .5, 'ЖИЛОЙ БЛОК 7', 'place', 'Лифт · двор · порт')
    k.jet((60.7, .05, -85.0), (-.4, 2.2, .1), .12, .46, (.30, .22, .15), 1.2, speed=1.0)
    # The lit platform beyond the end.
    k.area((59.3, 2.1, -96.3), (0, -.25, 1), 3, 1.6, SODIUM, 26)
    d = R['to_train_door']['box']
    k.room('to_train_door', 14, eyes=k.eyes('house', 'to_train', step=3))
    k.floor(d, 'z', 0)
    k.portal('z', -70.5, d[0], d[3], d[4], .5, strip='amber')


def wash(k, w, mat):
    n = max(1, round((w.t1 - w.t0) / 4))
    for i in range(n):
        a, c = w.t0 + (w.t1 - w.t0) * i / n + .5, w.t0 + (w.t1 - w.t0) * (i + 1) / n - .5
        w.box(a, c, 4.92, 4.95, .02, .12, mat, 0)


def court(k):
    q = R['court']
    b = q['box']
    k.room('court', 15, eyes=k.eyes('court', 'house_door', 'pass1', step=1.8) + k.eyes('well', step=4))
    holes = k.holes(PLAN['rooms'], q)
    low = [*b[:4], 4.3, b[5]]
    bays = {'-x': ('cabinet', 'shutter', 'panel'), '+x': ('door', 'light', 'vent', 'panel'), '-z': ('panel', 'vent', 'panel', 'door'), '+z': ('shutter', 'glass', 'panel')}
    w = {}
    for s in ('-x', '+x', '-z', '+z'):
        w[s] = k.wall(low, s, [(a, c, y) for a, c, y in holes[s]], bays[s], 4.0)
        k.wall(b, s, (), ['panel', 'vpipes', 'glass', 'vent', 'pipes', 'light'], 4.0, lo=4.9, light=0)
        w[s].box(w[s].t0, w[s].t1, 4.3, 4.92, .0, .6, 'dark', .04)
    k.floor(b, 'x', 1.0)
    for s in w:
        wash(k, w[s], 'warm')
    for s in ('-x', '-z'):
        k.gallery(w[s], w[s].t0, w[s].t1, 4.62)
    # The slit to the sky and the beams that cross under it.
    x0, _, z0, x1, _, z1 = R['court_slit']['box']
    for p, r in (((b[0] - .5, b[2] - .5), (b[3] + .5, z0)), ((b[0] - .5, z1), (b[3] + .5, b[5] + .5)), ((b[0] - .5, z0), (x0, z1)), ((x1, z0), (b[3] + .5, z1))):
        k.box((p[0], 11, p[1]), (r[0], 12.1, r[1]), 'dark', 0)
    for p, r in (((x0 - .3, z0 - .3), (x1 + .3, z0)), ((x0 - .3, z1), (x1 + .3, z1 + .3)), ((x0 - .3, z0), (x0, z1)), ((x1, z0), (x1 + .3, z1))):
        k.box((p[0], 10.6, p[1]), (r[0], 11, r[1]), 'orange', .03)
    for x in (41.8, 45.4, 49.0):
        k.box((x, 11.2, z0), (x + .25, 11.7, z1), 'dark', .02)
    for z, y in ((-45.3, 7.4), (-41.4, 8.6), (-35.2, 6.2), (-33.3, 9.2)):
        k.box((b[0] - .3, y, z - .22), (b[3] + .3, y + .55, z + .22), 'dark', .04)
        k.box((b[0] - .3, y + .1, z - .24), (b[3] + .3, y + .16, z + .24), 'steel', 0)
        for i in range(3):
            k.tube((b[0] - .3, y + .68 + i * .02, z - .15 + i * .15), (b[3] + .3, y + .68 + i * .02, z - .15 + i * .15), .05, ('steel', 'teal', 'brass')[i], n=8, caps=False)
    for x, z, y in ((41, -45.3, 7.3), (51.5, -45.3, 7.3), (40.6, -35.2, 6.1), (52, -35.2, 6.1), (46, -33.3, 9.1), (42.5, -41.4, 8.5), (50.4, -41.4, 8.5)):
        d = y - (4.9 if y > 7 else 3.9)
        k.tube((x, y, z), (x, y - d, z), .02, 'rubber', n=6, caps=False)
        k.tube((x, y - d, z), (x, y - d - .22, z), .1, 'dark', n=14, r2=.26)
        k.tube((x, y - d - .2, z), (x, y - d - .24, z), .22, 'warm', n=14)
        if (x, z) not in ((52, -35.2), (41, -45.3)):
            down(k, (x, y - d - .27, z), SODIUM, 1.15, angle=82)
    # The sky of the port comes down through the slit in four shafts.
    k.area((45.5, 10.5, -44.3), (.0, -1, .22), 10.6, 4.2, SKY, 170, spread=60)
    for x0_, x1_ in ((40.1, 41.7), (42.2, 45.3), (45.8, 48.9), (49.4, 50.9)):
        k.beam([x0_, .0, -46.4, x1_, 10.7, -42.2], SKY, .020, slant=(0, .22), soft=.3, foot=.3)
    # The noodle bar: a pink tube, steam from the pots.
    v = Side(k, [49.4, 0, -36.4, 54, 2.7, -36.4], '+z')
    v.box(49.7, 53.8, 3.02, 3.05, -.6, -.57, 'pink', 0)
    k.area((51.7, 2.95, -37.1), (0, -.7, -1), 4.0, .3, 0xff4a86, 15)
    k.jet((52.6, 1.25, -34.3), (-.3, 2.6, -.9), .14, .62, (.60, .27, .22), 1.5, speed=.7)
    k.jet((50.6, 1.25, -34.0), (.2, 2.2, -.6), .10, .45, (.55, .30, .20), 1.3, speed=.8)
    # The laundry breathes out over the shutter; a grate steams by the column.
    k.jet((44.6, 3.6, -32.3), (.3, 1.3, -2.4), .10, .70, (.30, .25, .19), 1.6, speed=1.6)
    k.jet((39.0, .0, -40.6), (.2, 2.9, .3), .22, .60, (.26, .24, .20), .9, speed=.9)
    k.portal('x', 38, -44.5, -38.5, 4.3, .6, strip='amber')
    k.sign(w['+z'], 40, 3.05, -.02, 3.2, .55, 'ПРАЧЕЧНАЯ 24', 'shop')
    k.sign(w['-x'], -35.4, 3.0, -.02, 2.6, .5, 'ДВОР 7', 'place', 'Каскад · ярус 0')
    s = Side(k, [49.4, 0, -36.4, 54, 2.7, -36.4], '+z')
    k.sign(s, 51.7, 2.72, -.53, 3.6, .42, 'ЛАПША У ШАХТЫ', 'food')
    k.sign(w['+x'], -43.5, 3.0, -.02, 2.2, .45, 'АРЕНДА', 'shop')


def passage1(k):
    b, _, w = k.lined('pass1', 'x', {'-z': ('pipes', 'cabinet', 'panel', 'vent', 'panel', 'shutter'), '+z': ('door', 'vent', 'light', 'pipes', 'panel', 'cabinet')}, ('cold', 'warm', 'warm', 'warm', 'cold'), near=('court', 'well'), step=3.7, every=2, power=.9)
    k.portal('x', 27, -44.5, -38.5, 4.4, .5)
    # A fan turns over the way: its blades cut the light. The vending row glows blue, a joint in the pipes lets steam out.
    k.tube((29.0, 4.36, -41.5), (29.0, 4.62, -41.5), 1.05, 'dark', n=28, caps=False)
    k.tube((29.0, 4.44, -41.5), (29.0, 4.58, -41.5), .22, 'orange', n=16)
    for i in range(4):
        k.obox((29.0 + math.cos(i * math.pi / 2) * .6, 4.5, -41.5 + math.sin(i * math.pi / 2) * .6), (.8, .03, .26), 'steel', ry=-i * math.pi / 2, rx=.3, cut=.005)
    k.area((29.0, 4.40, -41.5), DOWN, 1.5, 1.5, COLD, 85, spread=75)
    k.beam([27.9, .0, -42.6, 30.1, 4.36, -40.4], COLD, .050, soft=.35, foot=.35, blades=4, speed=2.2)
    k.area((31.9, 1.5, -43.55), (0, -.2, 1), 2.8, 1.4, 0x5ab4ff, 9)
    k.jet((23.2, .0, -39.0), (-.1, 2.7, -.5), .14, .62, (.27, .27, .27), 1.4, speed=1.2)
    k.jet((17.6, 3.1, -44.3), (.7, -.5, 1.7), .05, .42, (.40, .28, .17), 2.2, speed=2.4)
    k.portal('x', 16, -44.5, -38.5, 4.4, .6, strip='cold')
    k.sign(w['+z'], 35.9, 2.75, .03, 1.5, .36, 'НАСОСНАЯ 3', 'door')
    for i, x in enumerate((19.5, 24)):
        k.box((x, 3.35, -43.6), (x + 1.7, 3.95, -43.45), 'dark', .02)
    s = Side(k, [19.5, 0, -43.45, 25.7, 4, -43.45], '-z')
    k.sign(s, 20.35, 3.65, -.01, 1.6, .5, 'БЕРЕГИ ГОЛОВУ', 'warn')
    k.sign(s, 24.85, 3.65, -.01, 1.6, .5, 'КАРТЫ ПАМЯТИ', 'food')


def well(k):
    q = R['well']
    b = q['box']
    hx0, bottom, hz0, hx1, _, hz1 = PLAN['sight']['shaft']
    ring = [p for p in k.eyes('well') if not (hx0 < p[0] < hx1 and hz0 < p[2] < hz1)]
    k.room('well', 15, eyes=ring + k.eyes('pass1', 'pass2', step=3))
    holes = k.holes(PLAN['rooms'], q)
    low = [*b[:4], 4.3, b[5]]
    bays = {'-x': ('panel', 'cabinet', 'vpipes'), '+x': ('glass', 'door', 'panel', 'vpipes'), '-z': ('vent', 'light', 'panel', 'pipes'), '+z': ('door', 'glass', 'vent', 'panel')}
    w = {}
    for s in ('-x', '+x', '-z', '+z'):
        w[s] = k.wall(low, s, holes[s], bays[s], 4.0)
        k.wall(b, s, (), ['panel', 'vpipes', 'pipes', 'vent', 'glass'], 4.0, lo=4.9, light=0)
        w[s].box(w[s].t0, w[s].t1, 4.3, 4.92, .0, .6, 'dark', .04)
    k.gallery(w['+x'], w['+x'].t0, w['+x'].t1, 4.62)
    k.gallery(w['+z'], w['+z'].t0, w['+z'].t1, 4.62)
    for s in ('-x', '+x', '-z', '+z'):
        # A line of light under the gallery, another behind the ledge that washes the works above.
        wash(k, w[s], 'warm' if 'x' in s else 'cold')
        if s in ('+x', '+z'):
            v = w[s]
            for i in range(round((v.t1 - v.t0) / 4)):
                v.box(v.t0 + 1.1 + i * 4, v.t0 + 2.9 + i * 4, 4.40, 4.45, -1.15, -1.0, 'cold', 0)
    for x in (6.1, 10.9):
        for z in (-44, -39, -34, -29, -24):
            k.box((x - .3, 8.36, z - .7), (x + .3, 8.5, z + .7), 'dark', .02)
            k.box((x - .22, 8.33, z - .6), (x + .22, 8.36, z + .6), 'cold', 0)
    k.floor(b, 'z', .8, skip=(hx0, hz0, hx1, hz1))
    e = [b[0] - .5, b[2] - .5, b[3] + .5, b[5] + .5]
    for p, r in (((e[0], e[1]), (e[2], hz0 - .3)), ((e[0], hz1 + .3), (e[2], e[3])), ((e[0], hz0 - .3), (hx0 - .3, hz1 + .3)), ((hx1 + .3, hz0 - .3), (e[2], hz1 + .3))):
        k.box((p[0], -.7, p[1]), (r[0], -.6, r[1]), 'dark', 0)
    # The kerb of the shaft.
    for p, r in (((hx0 - .3, hz0 - .3), (hx1 + .3, hz0)), ((hx0 - .3, hz1), (hx1 + .3, hz1 + .3)), ((hx0 - .3, hz0), (hx0, hz1)), ((hx1, hz0), (hx1 + .3, hz1))):
        k.box((p[0], -.9, p[1]), (r[0], .015, r[1]), 'hazard', .01)
    k.box((b[0] - .3, 4.32, -36.2), (hx0, 4.5, -35.8), 'dark', .02)
    # The hoist over it: two beams, a trolley, the lamps that light the drop.
    for x in (6.1, 10.9):
        k.box((x - .22, 8.6, b[2] - .3), (x + .22, 9.4, b[5] + .3), 'orange', .04)
        k.box((x - .32, 8.5, b[2] - .3), (x + .32, 8.6, b[5] + .3), 'dark', .02)
    k.box((5.4, 9.4, -36.2), (11.6, 10.1, -32), 'dark', .06)
    k.box((6.4, 9.0, -35.6), (10.6, 9.4, -32.6), 'steel', .04)
    for x in (6.5, 10.5):
        k.tube((x, 9.6, -34.1), (x + .01, 9.6, -33.2), .5, 'steel', n=20)
    k.ceiling([b[0], 0, b[2], b[3], 10.5, b[5]], 'z', 4.0, lamps='cold', power=0, every=9)
    for x, z in ((3, -43), (13.4, -43), (2.5, -34), (2.5, -25), (13.9, -34), (8.5, -24.6)):
        k.tube((x, 8.9, z), (x, 4.3, z), .02, 'rubber', n=6, caps=False)
        k.tube((x, 4.3, z), (x, 4.02, z), .1, 'dark', n=14, r2=.28)
        k.tube((x, 4.04, z), (x, 4.0, z), .24, 'warm' if x < 9 else 'cold', n=14)
        down(k, (x, 3.98, z), SODIUM if x < 9 else COLD, 1.35, angle=84)
    k.portal('x', 0, -28, -22, 4.3, .6, strip='amber')
    # Two floods on the hoist shine down the shaft; the works at the bottom shine up; warm steam rises between.
    for z in (-38.2, -29.8):
        k.box((8.1, 8.05, z - .5), (8.9, 8.55, z + .5), 'dark', .04)
        k.box((8.2, 8.0, z - .4), (8.8, 8.05, z + .4), 'cold', 0)
        k.spot((8.5, 7.95, z), (8.5, -30, z + (1.2 if z < -34 else -1.2)), 0xdceeff, 2300, angle=46, soft=.5, reach=46, air=.10, radius=.3)
    k.area((8.5, -44.5, -34), (0, 1, 0), 6, 11, 0xff7a2a, 2600)
    k.beam([5.1, -46, -39.9, 11.9, 1.2, -28.1], 0xff7a2a, .010, soft=.12, foot=3.0)
    for x, z, h in ((6.6, -37.6, 15), (10.6, -31.0, 17), (7.2, -30.2, 13)):
        k.jet((x, -13, z), (.6, h, .7), .7, 2.3, (.42, .25, .15), .34, (.30, .12, .03), speed=1.5)
    k.jet((15.3, .0, -38.0), (-.3, 2.5, .2), .16, .55, (.24, .26, .28), 1.2, speed=1.0)
    k.sign(w['-z'], 8, 3.35, -.03, 4.4, .6, 'ГРУЗОВАЯ ШАХТА 2', 'place', 'Держись за поручень · до дна 46 м')
    k.sign(w['+x'], -44, 3.0, .0, 1.5, .36, 'ДИСПЕТЧЕР', 'door')
    # The shaft itself.
    k.room('shaft', 9, eyes=[(x, y, z) for x, y, z in ring if hx0 - 1 < x < hx1 + 1 and hz0 - 1.2 < z < hz1 + 1.2] + [(p[0], 1.9, p[2]) for p in ring[::3]])
    k.shaft([hx0, bottom, hz0, hx1, -.9, hz1])
    # The freight platform that goes up and down in it.
    k.room('shaft-lift', 10)
    g = len(k.rooms) - 1
    at = -20.0
    k.box((hx0 + .7, at - .5, hz0 + .7), (hx1 - .7, at, hz1 - .7), 'dark', .05)
    k.box((hx0 + .8, at, hz0 + .8), (hx1 - .8, at + .04, hz1 - .8), 'plate', 0)
    for p, q2 in (((hx0 + .7, hz0 + .7), (hx1 - .7, hz0 + .85)), ((hx0 + .7, hz1 - .85), (hx1 - .7, hz1 - .7))):
        k.box((p[0], at, p[1]), (q2[0], at + .14, q2[1]), 'hazard', 0)
        k.box((p[0] + .3, at - .56, p[1]), (q2[0] - .3, at - .5, q2[1]), 'amber', 0)
    k.t_crates([hx0 + 1.1, at + .04, hz0 + 1.3, hx1 - 1.1, at + 2.5, hz0 + 3.8], '-z')
    k.t_crates([hx0 + 1.4, at + .04, hz0 + 4.9, hx1 - 1.6, at + 1.4, hz0 + 7.2], '-z')
    k.t_crates([hx0 + 1.1, at + .04, hz1 - 3.7, hx1 - 1.2, at + 2.5, hz1 - 1.4], '-z')
    for x in (hx0 + .55, hx1 - .55):
        for z in (hz0 + .55, hz1 - .55):
            k.box((x - .2, at - .7, z - .2), (x + .2, at + .5, z + .2), 'orange', .03)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'lift', 'move': [0, 15.2, 0], 'back': [0, -22, 0], 'speed': 1.6, 'wait': 6})


def passage2(k):
    b, _, w = k.lined('pass2', 'x', {'-z': ('shutter', 'glass', 'shutter', 'pipes', 'door', 'shutter', 'cabinet'), '+z': ('panel', 'shutter', 'panel', 'panel')}, ('warm', 'warm', 'warm', 'cold', 'warm', 'warm', 'warm'), near=('well', 'cross', 'shop'), step=3.7, light=2, every=3, power=.9)
    k.portal('x', -13.2, -28, -22, 4.6, .5, strip='amber')
    k.portal('x', -26, -28, -22, 4.6, .6)
    k.sign(w['-z'], -1.9, 3.0, -.04, 2.6, .48, 'ЛОМБАРД', 'shop', tint='pink')
    k.sign(w['-z'], -9.4, 3.0, -.04, 2.6, .48, 'ЗАПЧАСТИ', 'shop', tint='blue')
    k.sign(w['-z'], -20.6, 3.0, -.04, 2.6, .48, 'ЧАЙ · ЛЁД', 'food', tint='amber')
    k.jet((-15.2, .0, -27.6), (.2, 2.6, .4), .16, .60, (.36, .18, .26), 1.2, speed=.9)
    k.jet((-24.6, 3.4, -22.2), (-.4, -.7, -1.6), .05, .40, (.20, .36, .28), 2.0, speed=2.2)
    k.sign(w['+z'], -19, 3.0, -.04, 2.6, .48, 'АПТЕКА', 'cross', tint='green')
    # The shop: shelves to the ceiling behind a counter.
    q = R['shop']
    k.room('shop', 18, eyes=k.eyes('pass2', step=1.8))
    s = q['box']
    k.floor(s, 'x', 0)
    k.box((s[0] - .3, 3.2, s[2]), (s[3] + .3, 3.3, s[5] + .3), 'dark', 0)
    k.box((s[0] + .4, 3.14, s[2] + .9), (s[3] - .4, 3.2, s[2] + 1.1), 'cold', 0)
    k.box((s[0] + .4, 3.14, s[5] - 1.0), (s[3] - .4, 3.2, s[5] - .85), 'warm', 0)
    r = k.r
    for side in ('+z', '-x', '+x'):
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
                d = r.uniform(.12, .42)
                h = r.uniform(.12, .4)
                c = r.random()
                if c < .6:
                    v.box(t, t + d, y, y + h, r.uniform(-.06, .02), .24, r.choice(['orange', 'teal', 'pale', 'white', 'dark', 'steel', 'wall']), .012)
                elif c < .85:
                    v.tube((t + .08, y, .08), (t + .08, y + h, .08), .07, r.choice(['brass', 'steel', 'teal', 'orange', 'white']), n=10)
                t += d + r.uniform(.03, .15)
    k.portal('z', -22, s[0], s[3], 3.2, .5, strip='warm')
    down(k, (-10.4, 3.1, -20.6), 0xffe2c0, 1.6, angle=110)
    down(k, (-5.6, 3.1, -20.6), 0xffe2c0, 1.6, angle=110)
    k.sign(w['+z'], -4.9, 3.95, -.04, 3.4, .5, 'СНАРЯЖЕНИЕ', 'shop')
    k.sign(w['+z'], -11.1, 3.95, -.04, 3.4, .5, 'ИНСТРУМЕНТ', 'shop')


def cross(k):
    b, _, w = k.lined('cross', 'z', {'-x': ('vpipes', 'panel', 'light', 'panel'), '+x': ('panel', 'cabinet', 'glass', 'panel'), '-z': ('glass', 'vent'), '+z': ('door', 'panel')}, ('warm', 'cold'), near=('pass2', 'terminal', 'service'), power=0, step=4.0)
    k.portal('x', -34, -21, -11, 5.4, .7, strip='warm')
    k.portal('z', -10, -33, -29.5, 3.2, .5, strip='amber')
    k.sign(w['+z'], -31.25, 3.72, -.02, 2.6, .42, 'К АНГАРАМ А1 · А2', 'door')
    for z in (-26, -15):
        k.tube((-30, 6.1, z), (-30, 5.0, z), .02, 'rubber', n=6, caps=False)
        k.tube((-30, 5.0, z), (-30, 4.7, z), .14, 'dark', n=18, r2=.5)
        k.tube((-30, 4.72, z), (-30, 4.68, z), .42, 'warm', n=18)
        down(k, (-30, 4.64, z), SODIUM, 1.7, angle=92, radius=.3)
    k.area((-30, 5.7, -20.5), DOWN, 2.6, 2.6, COLD, 70, spread=60)
    k.box((-31.2, 5.93, -21.7), (-28.8, 5.98, -19.3), 'cold', 0)
    k.beam([-31.2, .0, -21.7, -28.8, 5.9, -19.3], COLD, .034, soft=.4, foot=.3, blades=5, speed=-1.6)
    k.jet((-33.4, .0, -17.0), (.4, 2.9, .2), .18, .60, (.26, .25, .24), 1.1, speed=1.0)


def terminal(k):
    q = R['terminal']
    b = q['box']
    wx0, wy0, _, wx1, wy1, _ = PLAN['sight']['window']
    b, holes, w = k.lined('terminal', 'x', {'+z': ('glass', 'panel', 'light', 'door', 'cabinet', 'panel', 'panel', 'glass', 'panel', 'vent', 'shutter'), '-x': ('panel',), '+x': ('panel',)}, ('cold', 'warm'), near=('gate', 'cross'), step=4.0, every=2, side=1.0, skip=('-z',), power=1.0)
    # The long window over the engine hall: sill, posts on the ribs' step, a head with a line of light.
    v = Side(k, b, '-z')
    v.box(b[0], b[3], 0, wy0 - .12, .04, .9, 'wall', .04)
    v.box(b[0], b[3], wy0 - .12, wy0, -.12, 1.0, 'dark', .03)
    v.box(b[0], b[3], .2, .3, .0, .06, 'steel', 0)
    v.box(b[0], b[3], wy1, 5.8, .04, 1.0, 'dark', .04)
    v.box(b[0] + .4, b[3] - .4, wy1 + .1, wy1 + .16, .0, .05, 'amber', 0)
    v.box(b[0], wx0, wy0, wy1, .04, 1.0, 'wall', 0)
    v.box(wx1, b[3], wy0, wy1, .04, 1.0, 'wall', 0)
    n = 10
    for i in range(n + 1):
        x = wx0 + (wx1 - wx0) * i / n
        v.box(x - .14, x + .14, 0, 5.8, -.03, 1.0, 'dark', .04)
        v.box(x - .05, x + .05, .4, 4.6, -.05, .0, 'steel', .01)
        if i < n:
            v.box(x + 1.94, x + 2.06, wy0, wy1, .4, .5, 'dark', .01)
    v.tube((wx0, 1.06, -.16), (wx1, 1.06, -.16), .03, 'brass', n=10)
    # The engine hall's fire comes in over the sill.
    k.area((-57, 2.6, -21.6), (0, -.25, 1), 38, 3.2, 0xff8a3c, 150)
    k.sign(w['+z'], -51, 3.9, -.02, 6.6, .72, 'ТЕРМИНАЛ 1', 'place', 'Космопорт Каскад')
    k.sign(w['+z'], -42.7, 2.9, -.06, 3.2, .5, 'РЕГИСТРАЦИЯ', 'house')
    k.portal('x', -80, -19.5, -13.5, 3.6, .6, strip='cold')


def engine(k):
    """What the window looks at: the port's own engine, 39 m from its floor to its crane."""
    x0, y0, z0, x1, y1, z1 = PLAN['sight']['engine']
    look = [(x, 1.65, z) for x in range(-78, -35, 3) for z in (-20.6, -18, -14)]
    k.room('engine', 6, eyes=look)
    r = k.r
    k.box((x0, y0 - .3, z0), (x1, y0, z1), 'dark', 0)
    k.box((x0, y1, z0), (x1, y1 + .3, z1), 'dark', 0)
    b = [x0, y0, z0, x1, y1, z1]
    for s in ('-x', '+x', '-z'):
        v = Side(k, b, s)
        v.box(v.t0, v.t1, y0, y1, 1.0, 1.1, 'dark', 0)
        n = round((v.t1 - v.t0) / 5.2)
        for i in range(n + 1):
            t = v.t0 + (v.t1 - v.t0) * i / n
            v.box(t - .4, t + .4, y0, y1, .0, 1.1, 'dark', .08)
            if i % 2:
                v.box(t - .06, t + .06, y0 + 3, y1 - 3, -.03, .02, 'warm', 0)
        for i in range(n):
            a, c = v.t0 + (v.t1 - v.t0) * i / n + .45, v.t0 + (v.t1 - v.t0) * (i + 1) / n - .45
            y = y0
            while y < y1 - 1:
                h = r.uniform(3, 6.5)
                h = min(h, y1 - y)
                c0 = r.random()
                if c0 < .5:
                    v.box(a, c, y + .1, y + h - .1, .45, .9, r.choice(['wall', 'wall', 'pale', 'teal', 'dark']), .08)
                elif c0 < .75:
                    for j in range(4):
                        rr = r.choice([.18, .3, .4])
                        v.tube((a - .5, y + .6 + j * 1.1, .7), (c + .5, y + .6 + j * 1.1, .7), rr, r.choice(['steel', 'brass', 'pale', 'orange', 'teal']), n=12, caps=False)
                else:
                    v.box(a + .2, c - .2, y + .6, y + h - .6, .6, .7, r.choice(['window', 'window', 'furnace', 'cold']), 0)
                    for j in range(1, 5):
                        q = y + .6 + (h - 1.2) * j / 5
                        v.box(a, c, q - .06, q + .06, .4, .65, 'dark', 0)
                y += h
        for y in (-20, -11, -1.2, 5.6):
            if s != '-z' or y in (-11, -1.2, 5.6):
                k.gallery(v, v.t0 + .3, v.t1 - .3, y, 1.8)
                v.box(v.t0 + 1, v.t1 - 1, y - .2, y - .16, -.8, -.6, 'cold' if y in (-1.2,) else 'warm', 0)
    # The engine: a shaft along the hall, four housings, two open rings between them.
    cx, cy, cz, L = (x0 + x1) / 2, -5.0, -35.5, 34.0
    k.tube((cx - L / 2, cy, cz), (cx + L / 2, cy, cz), 1.6, 'steel', n=32, dens=5)
    for a, c, rad, mat in ((-17, -11.4, 7.6, 'wall'), (-7.2, -2.0, 8.4, 'pale'), (2.2, 7.4, 8.4, 'pale'), (11.6, 17, 7.6, 'wall')):
        k.tube((cx + a, cy, cz), (cx + c, cy, cz), rad, mat, n=48, dens=5)
        for x in (a, (a + c) / 2, c):
            k.tube((cx + x - .3, cy, cz), (cx + x + .3, cy, cz), rad * 1.05, 'dark', n=48, dens=5)
        for i in range(24):
            t = math.tau * i / 24
            k.obox((cx + (a + c) / 2, cy + math.cos(t) * rad, cz + math.sin(t) * rad), (c - a - .8, .5, .32), 'steel' if i % 3 else 'orange', rx=t, cut=.04)
        for i in range(8):
            t = math.tau * (i + .5) / 8
            x = cx + (c + .33 if a < 0 else a - .33)
            k.tube((x, cy + math.cos(t) * rad * .72, cz + math.sin(t) * rad * .72), (x + (.12 if a < 0 else -.12), cy + math.cos(t) * rad * .72, cz + math.sin(t) * rad * .72), .7, 'furnace' if i % 2 else 'dark', n=16)
        for s in (-1, 1):
            k.box((cx + a + .5, y0, cz + s * rad * .75 - .8), (cx + c - .5, cy - rad * .55, cz + s * rad * .75 + .8), 'dark', .1)
        k.box((cx + a, y0, cz - rad * .9), (cx + c, y0 + 3.4, cz + rad * .9), 'wall', .2)
    # Pipes that feed it, up to the roof and down to the floor.
    for x, z, rr, m in ((-14, -43, .9, 'steel'), (-4.6, -44, 1.2, 'pale'), (4.8, -44, 1.2, 'pale'), (14, -43, .9, 'steel'), (-9.4, -26, .5, 'orange'), (9.2, -26, .5, 'orange')):
        k.tube((cx + x, y0, z), (cx + x, y1, z), rr, m, n=20, caps=False)
        for y in range(int(y0) + 3, int(y1), 6):
            k.tube((cx + x, y, z), (cx + x, y + .5, z), rr * 1.15, 'dark', n=20)
    for i in range(7):
        x = x0 + 3 + i * 6
        k.box((x, y1 - .5, z0 + 3), (x + 2.4, y1 - .3, z0 + 3.6), 'cold', 0)
        k.box((x, y1 - .5, z1 - 5), (x + 2.4, y1 - .3, z1 - 4.4), 'cold', 0)
    k.box((x0 + 4, y0, z1 - 6), (x1 - 4, y0 + .1, z1 - 4.8), 'furnace', 0)
    # Its light: the fire under it, cold floods on the roof, steam from the housings.
    k.area((cx, y0 + 1.5, z1 - 7), (0, 1, -.4), 34, 6, 0xff7a2a, 5200)
    for x in (-13, 0, 13):
        k.spot((cx + x, y1 - .8, z0 + 6), (cx + x * .8, cy, cz), 0xcfe6ff, 1500, angle=62, soft=.6, reach=30, air=.14, radius=.4)
    for x, h in ((-9.3, 9), (0.1, 11), (9.5, 9)):
        k.jet((cx + x, cy + 6.5, cz), (1.2, h, 1.5), .8, 2.6, (.42, .30, .21), .30, (.25, .10, .03), speed=1.4)
    k.jet((x0 + 5, y0 + 2, z1 - 5), (.5, 22, -1.0), 1.0, 3.4, (.34, .20, .12), .22, (.40, .15, .03), speed=1.8)
    k.jet((x1 - 6, y0 + 2, z1 - 5), (-.5, 20, -1.0), 1.0, 3.2, (.34, .20, .12), .22, (.40, .15, .03), speed=1.8)
    # The bridge crane.
    k.room('engine-crane', 6)
    g = len(k.rooms) - 1
    k.box((cx - 1.6, 7.4, z0 + .4), (cx - .7, 8.8, z1 - .8), 'orange', .08)
    k.box((cx + .7, 7.4, z0 + .4), (cx + 1.6, 8.8, z1 - .8), 'orange', .08)
    k.box((cx - 1.4, 8.8, -37.5), (cx + 1.4, 9.8, -34), 'dark', .1)
    k.tube((cx, 8.8, -35.8), (cx, 4.8, -35.8), .08, 'rubber', n=8)
    k.box((cx - .5, 4.0, -36.3), (cx + .5, 4.8, -35.3), 'hazard', .05)
    k.box((cx - 1.2, 7.3, z1 - 3), (cx + 1.2, 7.4, z1 - 2.6), 'cold', 0)
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'slide', 'move': [15, 0, 0], 'back': [-15, 0, 0], 'speed': 1.1, 'wait': 9})
    # The rings that turn.
    for x, rad in ((-9.3, 6.6), (0.1, 7.4), (9.5, 6.6)):
        k.room('engine-ring', 6)
        g = len(k.rooms) - 1
        k.tube((cx + x - .7, cy, cz), (cx + x + .7, cy, cz), rad * .42, 'orange', n=32, dens=5)
        for i in range(18):
            t = math.tau * i / 18
            k.obox((cx + x, cy + math.cos(t) * rad * .68, cz + math.sin(t) * rad * .68), (1.5, rad * .56, .22), 'steel', rx=t, cut=.03, ry=.0)
            k.obox((cx + x, cy + math.cos(t) * rad * .97, cz + math.sin(t) * rad * .97), (1.9, .3, rad * .3), 'brass' if i % 6 else 'amber', rx=t, cut=.04)
        k.rooms[g]['moving'] = True
        k.moving.append({'room': g, 'kind': 'spin', 'at': [round(cx + x, 3), cy, cz], 'axis': [1, 0, 0], 'speed': .55 if x else -.4})


def way_out(k):
    b, _, w = k.lined('gate', 'x', {'-z': ('panel', 'glass', 'panel'), '+z': ('cabinet', 'glass', 'panel')}, 'cold', near=('terminal', 'gangway'), step=4.0, power=1.2, every=2)
    k.area((-86.2, 2.4, -16.5), (0, -1, 0), .3, 5, 0xff3a22, 10)
    k.sign(w['-z'], -81.7, 2.55, .02, 1.6, .5, 'ДОСМОТР', 'warn')
    k.portal('x', -92, -19, -14, 3.4, .6, strip='amber')
    s = Side(k, [-86.2, 0, -19.5, -86.2, 3.6, -13.5], '-x')
    k.box((-86.5, 2.75, -19.5), (-86.3, 3.5, -13.5), 'dark', .02)
    s = Side(k, [-86.3, 0, -19.5, -86.3, 3.6, -13.5], '-x')
    k.sign(s, -16.5, 3.12, -.01, 3.8, .56, 'ПЛОЩАДКА 1', 'place', 'Выход к судам')
    k.lined('gangway', 'x', ['panel', 'pipes'], ('red', 'warm', 'warm'), near=('gate',), step=2.7, power=.8, every=2, side=.6, skip=('-x',))
    k.portal('x', -99.7, -19, -14, 3.4, .7, strip='warm')


def service(k):
    b, _, w = k.lined('service', 'z', ['pipes', 'vpipes', 'pipes', 'cabinet', 'panel', 'vent'], ('cold', 'warm', 'amber', 'warm', 'warm', 'warm', 'red', 'warm', 'cold', 'warm'), dens=11, near=('cross', 'service_east'), step=4.4, side=.6, power=1.0, every=2)
    for z, c in ((4, (.30, .20, .12)), (24, (.30, .10, .07)), (44, (.22, .25, .28))):
        k.jet((-32.6, .0, z), (.5, 2.4, .2), .14, .50, c, 1.4, speed=1.1)
    b, _, w = k.lined('service_east', 'x', {'-z': ['pipes', 'vpipes', 'pipes', 'cabinet', 'vent'], '+z': ['panel', 'pipes', 'cabinet', 'panel']}, ('warm', 'warm', 'cold', 'warm', 'amber', 'warm', 'cold', 'warm'), dens=11, near=('service', 'door_a1', 'door_a2'), step=4.4, side=.7, power=1.0, every=2)
    for i, x in enumerate((-20, 4, 30, 48)):
        k.portal('x', x, 52, 56, 3.2, .4, strip='amber')
    for n, x in ((1, -14), (2, 56)):
        k.sign(w['+z'], x, 2.92, .02, 1.7, .4, f'АНГАР А{n}', 'door')
        k.room(f'door_a{n}', 11)
        d = R[f'door_a{n}']['box']
        k.floor(d, 'z', 0)
        k.portal('z', 56.3, d[0], d[3], 2.6, .6)
        k.portal('z', 59.9, d[0], d[3], 2.6, .6, strip='cold')
        k.box((d[0] - .3, 2.6, d[2]), (d[3] + .3, 2.7, d[5]), 'dark', 0)
        k.box((d[0] - .2, 0, d[2]), (d[0] - .02, 2.6, d[5]), 'wall', 0)
        k.box((d[3] + .02, 0, d[2]), (d[3] + .2, 2.6, d[5]), 'wall', 0)


def berth(k):
    """The ship's berth: a deck over the drop between three working walls, open to the west and to the sky."""
    B = PLAN['berth']
    x0, yb, z0, x1, _, z1 = B['deck']
    deck = [(x, y, z) for x in range(int(x0) + 1, int(x1), 5) for z in range(int(z0) + 1, int(z1), 5) for y in (1.65,)]
    air = [(-136 - d * 1.4, 8 + d * .55, z) for d in (0, 12, 30, 60, 110) for z in (-14, 0, 14)] + [(-136, y, z) for y in (14, 24, 36, 60) for z in (-12, 0, 12)]
    k.room('berth', 6, sun=1, eyes=deck + air + k.eyes('gangway', step=3))
    r = k.r
    # The deck: plates of 4 m, a grate gutter along the walls, a lit kerb on the drop.
    pad = (-148, -16, -124, 16)
    nx, nz = 15, 12
    for i in range(nx):
        for j in range(nz):
            a, c = x0 + (x1 - x0) * i / nx, z0 + 1 + (z1 - z0 - 2) * j / nz
            k.box((a + .015, -.08, c + .015), (a + (x1 - x0) / nx - .015, -.0, c + (z1 - z0 - 2) / nz - .015), 'plate', .02)
    k.box((x0, -.7, z0), (x1, -.6, z1), 'dark', 0)
    for z in (z0, z1 - 1):
        for i in range(30):
            a = x0 + (x1 - x0) * i / 30
            k.box((a + .02, -.05, z), (a + (x1 - x0) / 30 - .02, -.01, z + 1), 'grate', 0)
        for i in range(12):
            a = x0 + 2 + (x1 - x0 - 4) * i / 11
            k.box((a - .6, -.35, z + .46), (a + .6, -.32, z + .54), 'amber', 0)
    k.box((x0 - .5, yb, z0), (x0, .12, z1), 'dark', .04)
    k.box((x0 - .52, -.3, z0), (x0 - .46, -.2, z1), 'amber', 0)
    k.box((x0 + .25, .0, z0 + 1), (x0 + .7, .012, z1 - 1), 'hazard', 0)
    # The painted ways: from the gangway to the ship's ramp, the carts' lane along the south wall.
    for a, c in (((-100.5, -18.6), (-122.6, -18.45)), ((-100.5, -14.5), (-116.4, -14.35)), ((-122.75, -18.6), (-122.6, -11)), ((-116.4, -14.5), (-116.25, -7)), ((-103, 16.6), (-156, 16.75))):
        k.box((a[0], 0, a[1]), (c[0], .003, c[1]), 'white', 0)
    for i in range(6):
        k.box((-104 - i * 2.4, 0, -16.9), (-105.2 - i * 2.4, .003, -16.1), 'orange', 0)
    # Hoses and cables from the walls to the pad's edge.
    for z0_, z1_, x, rr, m in ((z0 + .6, -16.8, -128, .07, 'rubber'), (z0 + .6, -16.8, -128.5, .05, 'orange'), (z1 - .6, 17.2, -134, .07, 'rubber'), (z1 - .6, 17.2, -134.6, .045, 'teal')):
        n = 9
        pts = [(x + math.sin(i * 1.1 + x) * .5 * min(1, i / 2, (n - i) / 2), rr, z0_ + (z1_ - z0_) * i / n) for i in range(n + 1)]
        for p, q in zip(pts, pts[1:]):
            k.tube(p, q, rr, m, n=8, caps=False)
            k.ball(q, rr, m, n=8)
        k.box((x - .3, 0, z1_ - .2), (x + .3, .3, z1_ + .3), 'hazard', .03)
    k.t_rail([x0, 0, z0, x0 + .1, 1.1, z1], '-z')
    # The three walls: people's height first, then two storeys of works.
    N, S = B['north'], B['south']
    walls = [('-z', N[4], x0, x1, []), ('+z', S[4], x0, x1, []), ('+x', B['h'], z0, z1, [(-19, -14, 3.4)])]
    for s, top, _, _, holes in walls:
        box = [x0, 0, z0, x1, 4.4, z1]
        w = k.wall(box, s, holes, ['panel', 'pipes', 'cabinet', 'vent', 'door', 'panel', 'glass'], 5.0, light=2)
        w.box(w.t0, w.t1, 4.4, 5.0, -.3, .6, 'dark', .06)
        k.gallery(w, w.t0, w.t1, 5.0, 1.9)
        y = 6.6
        n = round((w.t1 - w.t0) / 7.5)
        w.box(w.t0, w.t1, 5.0, top, .55, .7, 'dark', 0)
        for i in range(n + 1):
            t = w.t0 + (w.t1 - w.t0) * i / n
            t = max(w.t0 + .5, min(w.t1 - .5, t))
            w.box(t - .5, t + .5, 5.0, top + 1.0, -.45, .7, 'dark', .08)
            w.box(t - .1, t + .1, 6, top - 1, -.5, -.45, 'steel', 0)
            w.box(t - .35, t + .35, top - 3.4, top - 2.8, -1.5, -.4, 'dark', .05)
            w.box(t - .3, t + .3, top - 3.46, top - 3.4, -1.45, -.9, 'warm' if i % 2 else 'cold', 0)
            if i % 2:
                a, c = w.p(t, top - 3.5, -1.2), w.p(t, 0, -7.5)
                k.spot(a, c, SODIUM if i % 4 == 1 else 0xdceaff, 1.0 * math.pi * (top - 3.5) ** 2, angle=74, soft=.8, reach=34, air=.6, radius=.25)
        k.storeys(w, n, 5.1, top)
        if top > 14:
            k.gallery(w, w.t0, w.t1, 12.6, 1.9)
        w.box(w.t0, w.t1, top - .5, top + 1.1, -.3, .8, 'dark', .08)
        w.box(w.t0, w.t1, top + .2, top + .34, -.33, -.28, 'amber', 0)
        # Floor lamps on the wall at people's height.
        for i in range(n):
            t = w.t0 + (w.t1 - w.t0) * (i + .5) / n
            w.box(t - .5, t + .5, 4.25, 4.32, -.28, -.1, 'warm', 0)
            if i % 2 == 0:
                k.spot(w.p(t, 4.2, -.25), w.p(t, 0, -1.6), WARM, 1.2 * math.pi * 17, angle=100, soft=.8, reach=9, radius=.15)
    k.portal('x', -100.2, -19, -14, 3.4, .8, strip='warm')
    e = Side(k, [x0, 0, z0, x1, 4.4, z1], '+x')
    k.sign(e, -16.5, 4.66, -.33, 5.0, .5, 'ТЕРМИНАЛ 1', 'place')
    k.sign(e, 18, 8.2, -.02, 6, 6, '1', 'number')
    w = Side(k, [x0, 0, z0, x1, 20, z1], '-z')
    k.sign(w, -130, 9.6, -.55, 13, 2.0, 'КАСКАД · ПЛОЩАДКА 1', 'wall')
    # Two service arms over the stern, folded; hoses on the deck; a stair to the gallery.
    for z, s in ((z1, 1),):
        for x in (-147, -125):
            k.box((x - .5, 6.4, z - 7.6), (x + .5, 7.6, z + .2), 'orange', .08)
            k.box((x - .7, 6.0, z - 8.4), (x + .7, 8.0, z - 7.2), 'dark', .08)
            k.tube((x, 6.0, z - 7.8), (x, 2.4, z - 7.8), .14, 'rubber', n=10)
            k.box((x - .3, 1.9, z - 8.1), (x + .3, 2.4, z - 7.5), 'hazard', .04)
    n = 24
    for i in range(n):
        x, y = -124 + i * .36, 5.0 * (i + 1) / n
        k.box((x, y - .05, z0 + .1), (x + .34, y, z0 + 1.2), 'grate', 0)
    for z in (z0 + .08, z0 + 1.22):
        L = math.hypot(n * .36, 5)
        k.obox((-124 + n * .18, 2.4, z), (L, .28, .06), 'dark', rz=math.atan2(5, n * .36), cut=.01)
        k.obox((-124 + n * .18, 3.5, z), (L, .05, .05), 'brass', rz=math.atan2(5, n * .36), cut=.01)
    for i in range(0, n, 4):
        k.tube((-124 + i * .36, 5 * (i + 1) / n, z0 + 1.22), (-124 + i * .36, 5 * (i + 1) / n + 1.1, z0 + 1.22), .02, 'steel', n=6)
    # Vapour off the cold tanks, steam from the gutters.
    for p, a, r0, r1, c, d in (((-146.5, 4.0, -21), (2.0, 5.5, 2.5), .35, 1.8, (.42, .40, .38), .55), ((-157, 3.6, 22.4), (2.5, 5.0, -2.0), .3, 1.6, (.42, .40, .38), .55),
                               ((-112, .0, 25.4), (.6, 4.2, -.8), .25, 1.0, (.40, .30, .20), .9), ((-134, .0, -23.4), (.6, 4.6, 1.0), .25, 1.1, (.40, .30, .20), .9), ((-103, 7.0, -23.2), (1.0, 6, 1.5), .3, 1.6, (.40, .32, .24), .6)):
        k.jet(p, a, r0, r1, c, d, speed=1.2)
    # What hangs under the deck, seen on the way in.
    for z in range(int(z0) + 4, int(z1), 8):
        k.box((x0, -3, z - .4), (x1, -.7, z + .4), 'dark', .05)
        k.tube((x0 + 2, -3, z), (x1, -20, z), .7, 'steel', n=12)
    for t in PLAN['berth_things']:
        k.thing(t)


def main():
    k = Dress('hub', 7, PLAN['rooms'], paint=PAINT, glow=GLOW, pools=True)
    house(k)
    to_train(k)
    court(k)
    passage1(k)
    well(k)
    passage2(k)
    cross(k)
    terminal(k)
    engine(k)
    way_out(k)
    service(k)
    berth(k)
    # The things of the plan go to the room they stand in.
    for t in PLAN['things']:
        c = [(t['box'][i] + t['box'][i + 3]) / 2 for i in range(3)]
        home = next(i for i, q in enumerate(k.rooms) if q['name'] in R and all(R[q['name']]['box'][a] - .5 <= c[a] <= R[q['name']]['box'][a + 3] + .5 for a in (0, 2)))
        k.group, k.dens = home, 20
        k.thing(t)
    # The light of the spots where people stand and walk.
    stuff = PLAN['things'] + PLAN['berth_things']
    for g, q in enumerate(k.rooms):
        b = [*PLAN['berth']['deck'][:1], 0, PLAN['berth']['deck'][2], PLAN['berth']['deck'][3], 0, PLAN['berth']['deck'][5]] if q['name'] == 'berth' else R[q['name']]['box'] if q['name'] in R else None
        if b is None:
            continue
        k.group = g
        for x, y, z in grid(b, 5 if q['name'] == 'berth' else 2.2, (1.15,), .5):
            hx0, _, hz0, hx1, _, hz1 = PLAN['sight']['shaft']
            if q['name'] == 'well' and hx0 < x < hx1 and hz0 < z < hz1 or any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in stuff):
                continue
            k.probe((x, y, z))
    if MODE != 'nocull':
        k.cull()
    k.pack(4096, 2048)
    blocks = [[x0, y0, z0, x1, y1, z1] for x0, y0, z0, x1, y1, z1 in MASS['strelka']] + [[10, 12, -96, 66, 156, -48], [66, 0, -100, 112, 11.5, -72], [112, 0, -98, 340, 8, 98], PLAN['berth']['north'], PLAN['berth']['south'], [20, -2, -112, 66, 10, -97]]
    # The walls of the berth are dressed 0.7 m deep: the blocks behind them step back.
    blocks[-3] = [-160, -14, -40, -100, 20, -24.75]
    blocks[-2] = [-160, -14, 26.75, -100, 27, 42]
    k.bake(blocks, samples={'grey': 48, 'nocull': 32, 'draft': 256}.get(MODE, 1200), sky=(.16, .135, .110), sun=1.9)
    k.write(HERE)


main()
