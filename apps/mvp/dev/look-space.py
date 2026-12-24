"""How much of the space of a sample is used: the measure behind «слишком пусто».

    blender --background --factory-startup --python apps/mvp/dev/look-space.py -- [raft quay train port rooms berth car isle works ferry pad]

ПВ-050 measures what is empty on a picture. A hall with nothing in it can pass
that, because its far wall is full of things. So here we stand in the place, one
point for every 0.6 m of floor one may walk (look_NAME.json, `walk`), the eye at
1.6 m, and measure to the parts of the kit itself:
  near    the nearest thing round us, metres (36 rays level with the knee, the
          breast and the eye); the middle of all points and the share under 1.1
          and 1.5 m
  width   how wide the passage is: the shortest line from side to side through us
  high    from the floor to what is over the head
  taken   the share of the level's own outline that things and walls stand on
          (cells of 0.25 m, from the knee to the breast)
  walk    square metres where one may stand: a point stands for 0.36
The same program goes over the old and the new samples.
"""
import importlib
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, '..', 'models')
sys.path.insert(0, MODELS)
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import kit  # noqa: E402

# Which floors to look at: the name, the kit, the storey, the outline x0 z0 x1 z1 for `taken`.
PLACES = {
    'car': [('local car', 0, (-8, -2.62, 8, 2.62)), ('local car: gate', 0, (-3, -2.62, 3, 2.62))],
    'isle': [('stop: island', 0, (-14, -6.9, 14, 6.9)), ('stop: boxes under it', -3.4, (-7.2, -4.5, 8.9, 4.5))],
    'works': [('stop: gallery of the works', -36, (-8.3, -6.4, 16.6, 6.4)), ('stop: floor of the works', -46, (-25, -14.5, 17.5, 14.5))],
    'ferry': [('shuttle: rows', 0, (-5, -3.08, 5, 3.08))],
    'pad': [('shuttle: where one waits', 0, (-9.6, 6.6, 13, 17.4))],
    'rooms': [('train 3: gates', 0, (c - 4, -5.62, c + 4, 5.62)) for c in (-18, 0, 18)] + [
        ('train 3: view', 0, (-31, -5.62, -22, 5.62)), ('train 3: view, between the seats', 0, (-26.8, -5.62, -23.9, 5.62)), ('train 3: tea', 0, (-14, -5.62, -4, 5.62)), ('train 3: hall', 0, (4, -5.62, 14, 5.62)), ('train 3: shops', 0, (22, -5.62, 31, 5.62)),
        ('train 3: rooms with a door', 2.95, (-14, -5.55, -4, 5.55)), ('train 3: saloon', 2.95, (22, -5.55, 27.3, 5.55)), ('train 3: main deck', 0, (-31, -5.62, 31, 5.62))],
    'berth': [('port 3: street', 0, (-39, 6.62, 39, 10.9)), ('port 3: gallery', 2.95, (-39, 6.62, 39, 8.9))],
    'raft': [('platform A, version 1', 0, (-28, -6.2, 28, 6.2))],
    'train': [('train, main deck', 0, (-27, -5.62, 27, 5.62)), ('train, second deck', 2.95, (-27, -5.55, 27, 5.55))],
    'quay': [('port, version 1: apron', 0, (-39, 6.45, 39, 10.9)), ('port, version 1: hall', 0, (3.4, 10.9, 39, 19.6))],
    'port': [('port: street', 0, (-39, 6.45, 39, 10.9)), ('port: hall', 0, (3.4, 10.9, 39, 19.6)), ('port: gallery', 2.95, (-39, 6.45, 39, 8.9))],
}
FAR = 40.0


def tree(k, blocks=()):
    """Every part as triangles in the kit's own axes; lamps' glass too, it is a thing like the others."""
    V, F = [], []
    for p in k.prims:
        n = len(V)
        if p[0] == kit.BOX:
            for i in range(6):
                q = k.corners(p, i)
                V += [Vector(map(float, v)) for v in q]
                F.append((len(V) - 4, len(V) - 3, len(V) - 2, len(V) - 1))
        elif p[0] == kit.SHEET:
            P = k.sheets[int(p[15])]
            r, c = len(P), len(P[0])
            V += [Vector(map(float, v)) for row in P for v in row]
            F += [(n + i * c + j, n + i * c + j + 1, n + (i + 1) * c + j + 1, n + (i + 1) * c + j) for i in range(r - 1) for j in range(c - 1)]
        else:
            m, (hx, hy, hz) = 8, p[7:10]
            for y in (-1, 1):
                for j in range(m):
                    t, rr = math.tau * j / m, hx if y < 0 or p[0] != kit.TUBE else hz
                    V.append(Vector(map(float, kit.turn(p[10:14], (math.sin(t) * rr, y * hy, math.cos(t) * rr)) + p[4:7])))
            F += [(n + j, n + (j + 1) % m, n + m + (j + 1) % m, n + m + j) for j in range(m)] + [tuple(range(n, n + m)), tuple(range(n + m, n + 2 * m))]
    for x0, y0, z0, x1, y1, z1 in blocks:
        # What stands beside the kit and is not in it: today's stop.
        n = len(V)
        V += [Vector((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        F += [tuple(n + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    return BVHTree.FromPolygons(V, F)


def on(walk, x, z, y):
    for x0, z0, x1, z1, y0, y1, *_ in walk:
        if x0 <= x <= x1 and z0 <= z <= z1 and abs(y0 - y) < .05 and abs(y1 - y) < .05:
            return True
    return False


def measure(name, T, walk, title, y, out):
    x0, z0, x1, z1 = out
    P = [(x, z) for x in np.arange(x0 + .3, x1, .6) for z in np.arange(z0 + .3, z1, .6) if on(walk, x, z, y)]
    ray = lambda p, d, far=FAR: (lambda h: h[3] if h[3] is not None else far)(T.ray_cast(Vector(p), Vector(d), far))  # noqa: E731
    near, width, high = [], [], []
    for x, z in P:
        D = np.array([[ray((x, y + h, z), (math.cos(a), 0, math.sin(a))) for a in np.linspace(0, math.tau, 36, endpoint=False)] for h in (.42, 1.15, 1.6)])
        d = D.min(0)
        near.append(d.min())
        width.append(min(d[i] + d[i + 18] for i in range(18)))
        high.append(ray((x, y + 1.0, z), (0, 1, 0)) + 1.0)
    # What stands on the floor: cells whose column from .4 to 1.3 m meets something or lies under no floor to walk.
    n = m = 0
    for x in np.arange(x0 + .125, x1, .25):
        for z in np.arange(z0 + .125, z1, .25):
            n += 1
            h = T.ray_cast(Vector((x, y + 1.35, z)), Vector((0, -1, 0)), .95)
            s = T.find_nearest(Vector((x, y + .8, z)), .10)
            m += h[3] is not None or s[3] is not None
    q = lambda v, p: float(np.percentile(v, p))  # noqa: E731
    near, width, high = map(np.array, (near, width, high))
    r = {'place': title, 'kit': name, 'points': len(P), 'near': round(q(near, 50), 2), 'near_under_1.1': round(float((near < 1.1).mean()), 2), 'near_under_1.5': round(float((near < 1.5).mean()), 2),
         'width': round(q(width, 50), 2), 'width_p90': round(q(width, 90), 2), 'high': round(q(high, 50), 2), 'high_p90': round(q(high, 90), 2), 'taken': round(m / n, 2), 'walk_m2': round(len(P) * .36)}
    print('SPACE', json.dumps(r, ensure_ascii=False), flush=True)
    return r


def main(names):
    for name in names:
        def finish(k, x, called, **o):
            T, walk = tree(k, o.get('blocks', ())), x.d['walk']
            for title, y, out in PLACES[name]:
                measure(name, T, walk, title, y, out)
        importlib.import_module(f'look_{name}').make(finish, 'space')


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(PLACES))
