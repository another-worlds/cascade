"""The walk through the port «Каскад», built and lit in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_hub.py -- [grey|draft|final]

Alex, 22.12: «мы не должны себя чувствовать слишком большими по отношению к
миру… как будто внутри большой работающей машины, и ты где-то там на отшибе».
So the way from the flat to the ship is a chain of small rooms inside the
port's body: passages 5 to 7 m wide, ceilings of 3 to 5 m, something to look
at every 2 to 4 m, a turn before 35 m; the big things (the shaft, the engine
hall) are seen from its edge. The plan is hub.json, which the colliders are
made from too. The walk from «Двор 7» to the ship and the berth have models of
their own (src/city/kits.mjs). Writes hub_parts.bin, hub_parts.json and
hub_light.webp.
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
                    for j in range(5):  # ribs: from the terminal one looks straight at it
                        v.box(a + (c - a) * (j + .5) / 5 - .09, a + (c - a) * (j + .5) / 5 + .09, y + .35, y + h - .35, .28, .5, 'dark', .03)
                    v.box(a, c, y + h * .38 - .14, y + h * .38 + .14, .22, .5, 'orange', .03)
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


def main():
    k = Dress('hub', 7, PLAN['rooms'], paint=PAINT, glow=GLOW, pools=True)
    house(k)
    to_train(k)
    engine(k)
    service(k)
    # The things of the plan go to the room they stand in.
    for t in PLAN['things']:
        c = [(t['box'][i] + t['box'][i + 3]) / 2 for i in range(3)]
        home = next((i for i, q in enumerate(k.rooms) if q['name'] in R and all(R[q['name']]['box'][a] - .5 <= c[a] <= R[q['name']]['box'][a + 3] + .5 for a in (0, 2))), None)
        if home is None:
            continue  # it stands in a place with a kit of its own (make_court.py and the others that src/city/kits.mjs names)
        k.group, k.dens = home, 20
        k.thing(t)
    # The walk from «Двор 7» to the ship has kits of its own: here only their light, at the mouths that open into them.
    k.area((47.2, 1.5, -48.0), (0, -.2, -1), 2.7, 2.4, 0x9ccdf5, 9)
    k.area((-31.25, 1.7, -10.4), (0, -.12, 1), 3.2, 2.8, 0x9fd8cc, 12)
    # The light of the spots where people stand and walk.
    stuff = PLAN['things']
    for g, q in enumerate(k.rooms):
        b = R[q['name']]['box'] if q['name'] in R else None
        if b is None:
            continue
        k.group = g
        for x, y, z in grid(b, 2.2, (1.15,), .5):
            if any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in stuff):
                continue
            k.probe((x, y, z))
    if MODE != 'nocull':
        k.cull()
    k.pack(4096, 2048)
    blocks = [[x0, y0, z0, x1, y1, z1] for x0, y0, z0, x1, y1, z1 in MASS['strelka']] + [[10, 12, -96, 66, 156, -48], [66, 0, -100, 112, 11.5, -72], [112, 0, -98, 340, 8, 98], [20, -2, -112, 66, 10, -97]]
    k.bake(blocks, samples={'grey': 48, 'nocull': 32, 'draft': 256}.get(MODE, 1200), sky=(.16, .135, .110), sun=1.9)
    k.write(HERE)


main()
