"""The belt station's walk, built and lit in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_belt.py -- [grey|draft|final]

An ice works. The hall goes round a pit where two toothed drums break the ice
that falls from the roof; a long window looks into the intake where the ice
comes in from space. Round the hall: the shift's cabins, a shop, the refinery,
the workshop, and the passage to the hangar. The plan is belt.json, which the
colliders are made from too. Writes belt_parts.bin, belt_parts.json and
belt_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'belt.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in PLAN['rooms']}
# Grey-green panels, yellow and sea-green paint, rust cloth. `leaf` is the ice here.
PAINT = {'wall': (.30, .33, .30), 'pale': (.60, .62, .57), 'dark': (.062, .066, .064), 'plate': (.165, .175, .17), 'orange': (.66, .40, .05), 'teal': (.04, .17, .16),
         'cloth': (.24, .10, .045), 'blanket': (.05, .17, .17), 'leaf': (.55, .76, .84)}
HX0, BOTTOM, HZ0, HX1, _, HZ1 = PLAN['pit']
CX, CZ = (HX0 + HX1) / 2, (HZ0 + HZ1) / 2


def ice(k, c, s):
    """A broken block: three boxes leaning into each other."""
    r = k.r
    for i in range(3):
        q = s * (1, .82, .66)[i]
        k.obox((c[0] + r.uniform(-.2, .2) * s, c[1] + r.uniform(-.15, .15) * s, c[2] + r.uniform(-.2, .2) * s), (q, q * r.uniform(.6, .85), q * r.uniform(.7, .95)), 'leaf',
               rx=r.uniform(-.6, .6), ry=r.uniform(0, 3), rz=r.uniform(-.6, .6), cut=.09 * s)


def lamp_on_cord(k, x, z, top, y=3.5):
    k.tube((x, top, z), (x, y + .25, z), .02, 'rubber', n=6, caps=False)
    k.tube((x, y + .25, z), (x, y, z), .09, 'dark', n=14, r2=.27)
    k.tube((x, y + .02, z), (x, y - .02, z), .23, 'warm', n=14)
    k.lamp((x, y - .3, z), 0xffc98a, 10, 8)


def crush(k):
    q = R['crush']
    b = q['box']
    ring = [p for p in k.eyes('crush') if not (HX0 < p[0] < HX1 and HZ0 < p[2] < HZ1)]
    k.room('crush', 14, eyes=ring + k.eyes('quarters', 'lane', 'ref_door', 'shop', step=3))
    holes = k.holes(PLAN['rooms'], q)
    win = PLAN['window']
    holes['-x'] = holes['-x'] + [(win[2], win[5], 4.1)]
    low = [*b[:4], 4.1, b[5]]
    bays = {'-x': ('panel', 'cabinet'), '+x': ('panel', 'vent', 'cabinet', 'vpipes'), '-z': ('panel', 'cabinet', 'light', 'vpipes', 'panel'), '+z': ('vpipes', 'panel', 'cabinet', 'panel')}
    w = {}
    for s in ('-x', '+x', '-z', '+z'):
        w[s] = k.wall(low, s, holes[s], bays[s], 3.8)
        k.wall(b, s, (), ['pipes', 'panel', 'vpipes', 'vent', 'pipes', 'glass'], 3.8, lo=4.72, light=0)
        w[s].box(w[s].t0, w[s].t1, 4.1, 4.74, .0, .6, 'dark', .04)
        n = round((w[s].t1 - w[s].t0) / 3.8)
        for i in range(n):
            a, c = w[s].t0 + (w[s].t1 - w[s].t0) * i / n + .5, w[s].t0 + (w[s].t1 - w[s].t0) * (i + 1) / n - .5
            w[s].box(a, c, 4.74, 4.77, .02, .12, 'cold' if i % 3 else 'warm', 0)
    for s in ('+z', '+x'):
        k.gallery(w[s], w[s].t0, w[s].t1, 4.44)
        for i in range(round((w[s].t1 - w[s].t0) / 3.8)):
            t = w[s].t0 + 1.0 + i * 3.8
            if s != '+z' or not -400 < t + .8 < -392:
                w[s].box(t, t + 1.6, 4.22, 4.27, -1.1, -.95, 'warm', 0)
    k.floor(b, 'z', .8, skip=(HX0, HZ0, HX1, HZ1))
    e = [b[0] - .5, b[2] - .5, b[3] + .5, b[5] + .5]
    for p, r in (((e[0], e[1]), (e[2], HZ0 - .3)), ((e[0], HZ1 + .3), (e[2], e[3])), ((e[0], HZ0 - .3), (HX0 - .3, HZ1 + .3)), ((HX1 + .3, HZ0 - .3), (e[2], HZ1 + .3))):
        k.box((p[0], -.7, p[1]), (r[0], -.6, r[1]), 'dark', 0)
    for p, r in (((HX0 - .3, HZ0 - .3), (HX1 + .3, HZ0)), ((HX0 - .3, HZ1), (HX1 + .3, HZ1 + .3)), ((HX0 - .3, HZ0), (HX0, HZ1)), ((HX1, HZ0), (HX1 + .3, HZ1))):
        k.box((p[0], -.9, p[1]), (r[0], .015, r[1]), 'hazard', .01)
    # The window to the intake: a sill, a deep frame, posts, a line of light under the head.
    v = w['-x']
    a, c = win[2], win[5]
    v.box(a, c, 0, .82, .04, 2.0, 'wall', .04)
    v.box(a - .1, c + .1, .82, .92, -.12, 2.0, 'dark', .02)
    v.box(a, c, .2, .27, .0, .06, 'amber', 0)
    v.box(a - .1, c + .1, 4.02, 4.6, .02, 2.0, 'dark', .04)
    v.box(a + .3, c - .3, 3.98, 4.02, .1, .2, 'cold', 0)
    for i in range(6):
        t = a + (c - a) * i / 5
        v.box(t - .09, t + .09, .9, 4.1, .9, 1.3, 'dark', .03)
    for t in (a - .04, c + .04):
        v.box(t - .06, t + .06, .0, 4.1, .02, 2.0, 'wall', 0)
    # The hopper: the ice comes down from the roof through a collar with lamps.
    k.ceiling(b, 'z', 3.8, lamps='cold', power=0, every=9)
    k.tube((CX, 8.7, CZ), (CX, 5.6, CZ), 3.5, 'wall', n=40, r2=2.1, caps=False)
    for y, rr, m, h in ((8.0, 3.4, 'dark', .22), (6.9, 2.86, 'dark', .22), (5.5, 2.16, 'hazard', .3)):
        k.tube((CX, y, CZ), (CX, y + h, CZ), rr, m, n=40, caps=False)
    k.tube((CX, 5.44, CZ), (CX, 5.5, CZ), 2.12, 'cyan', n=40, caps=False)
    for i in range(8):
        t = math.tau * (i + .5) / 8
        c_, s_ = math.cos(t), math.sin(t)
        k.tube((CX + c_ * 4.2, 8.6, CZ + s_ * 4.2), (CX + c_ * 2.3, 5.75, CZ + s_ * 2.3), .05, ('brass', 'teal')[i % 2], n=8, caps=False)
        k.box((CX + c_ * 2.6 - .16, 5.3, CZ + s_ * 2.6 - .16), (CX + c_ * 2.6 + .16, 5.42, CZ + s_ * 2.6 + .16), 'dark', .02)
        k.box((CX + c_ * 2.6 - .12, 5.28, CZ + s_ * 2.6 - .12), (CX + c_ * 2.6 + .12, 5.3, CZ + s_ * 2.6 + .12), 'cold', 0)
    k.lamp((CX, 4.6, CZ), 0xcfeaff, 30, 14)
    for x, z in ((-407.8, 52), (-398.6, 51.6), (-390.2, 52.6), (-390.2, 62), (-390.4, 70.2), (-401.6, 70.4), (-407.8, 70.2), (-407.6, 61)):
        lamp_on_cord(k, x, z, 7.4)
    k.portal('z', 49, -404, -399.4, 3.0, .6, strip='warm')
    k.portal('z', 73, -398.2, -393.8, 3.2, .6, strip='amber')
    for x in (-387.9, -386.7):
        k.portal('x', x, 61.4, 64.8, 2.8, .5, strip='cold' if x < -387 else 'amber')
    k.sign(w['+z'], -396, 3.66, -.5, 3.6, .5, 'АНГАР 1', 'place')
    k.sign(w['-z'], -401.7, 3.5, -.5, 3.2, .46, 'КАЮТЫ СМЕНЫ', 'house')
    k.sign(w['+x'], 63.1, 3.3, -.5, 3.2, .46, 'ПЕРЕРАБОТКА', 'shop')
    k.sign(w['-x'], 51.5, 3.0, -.03, 2.6, .42, 'КАСКУ НАДЕНЬ', 'warn')
    k.room('ref_door', 13, eyes=k.eyes('crush', 'refinery', step=3))
    d = R['ref_door']['box']
    k.floor(d, 'x', 0)
    k.box((d[0], 2.8, d[2] - .2), (d[3], 2.9, d[5] + .2), 'dark', 0)
    # The pit: the drums under the hopper, the walls going down, the ice.
    down = [p for p in ring if HX0 - 1.4 < p[0] < HX1 + 1.4 and HZ0 - 1.4 < p[2] < HZ1 + 1.4]
    k.room('pit', 9, eyes=down + [(p[0], 1.9, p[2]) for p in ring[::3]])
    k.shaft([HX0, BOTTOM, HZ0, HX1, -.9, HZ1])
    for x in (HX0 + .5, HX1 - .5):
        k.box((x - .5, -5.4, HZ0 + .5), (x + .5, -1.6, HZ1 - .5), 'orange', .1)
        s = 1 if x < CX else -1
        for z in (CZ - 2.75, CZ + 2.75):
            k.tube((x + s * .5, -3.4, z), (x + s * .8, -3.4, z), 1.0, 'dark', n=28)
            k.tube((x + s * .8, -3.4, z), (x + s * .86, -3.4, z), .7, 'hazard', n=24)
        for i in range(5):
            z = HZ0 + 1.8 + i * 2.3
            k.box((x - .54, -2.3, z - .5), (x + .54, -2.1, z + .5), 'cold' if i % 2 else 'amber', 0)
    for z in (HZ0 + .7, HZ1 - .7):
        k.obox((CX, -2.5, z + (.5 if z < CZ else -.5)), (HX1 - HX0 - 2.2, .14, 2.6), 'steel', rx=.75 if z < CZ else -.75, cut=.02)
    k.lamp((CX, -1.2, CZ), 0xbfe6ff, 40, 12)
    # Heaps of crushed ice on ledges below, slides that take it away.
    for y, s in ((-12, 1), (-19, -1)):
        k.obox((CX + s * 2.2, y, CZ), (7.4, .3, 7), 'steel', rz=s * .5, cut=.03)
        for i in range(26):
            u, u2 = k.r.uniform(-3.2, 3.2), k.r.uniform(-3, 3)
            ice(k, (CX + s * 2.2 + u * .87, y + .45 + s * u * .48, CZ + u2), k.r.uniform(.35, .8))
    for g, (z, speed) in enumerate(((CZ - 2.75, .5), (CZ + 2.75, -.5))):
        k.room(f'drum{g}', 14)
        me = len(k.rooms) - 1
        x0, x1 = HX0 + 1.5, HX1 - 1.5
        k.tube((x0, -3.4, z), (x1, -3.4, z), 1.95, 'steel', n=36)
        for i in range(8):
            x = x0 + .5 + (x1 - x0 - 1) * i / 7
            k.tube((x - .16, -3.4, z), (x + .16, -3.4, z), 2.1, 'orange' if i in (0, 7) else 'dark', n=36)
            for j in range(9):
                t = math.tau * (j + (i % 2) * .5) / 9
                k.obox((x, -3.4 + math.sin(t) * 2.28, z + math.cos(t) * 2.28), (.34, .62, .5), 'pale' if i % 2 else 'steel', rx=-t + math.pi / 2, cut=.09)
        k.rooms[me]['moving'] = True
        k.moving.append({'room': me, 'kind': 'spin', 'at': [CX, -3.4, z], 'axis': [1, 0, 0], 'speed': speed})
    # What falls: blocks from the hopper to the drums, crumbs under them.
    for name, top, S, units, ref, size, n in (('fall', 7.6, 2.8, 4, 1, 1.05, 2), ('crumbs', -6.2, 2.4, 6, 1, .42, 7)):
        k.room(name, 14)
        me = len(k.rooms) - 1
        k.r.seed(5)
        shape = [(k.r.uniform(-1.1, 1.1) * (1 if n < 5 else 1.7), k.r.uniform(0, S * .7), k.r.uniform(-.5, .5), size * k.r.uniform(.7, 1.1)) for _ in range(n)]
        for i in range(units):
            k.r.seed(9)
            for dx, dy, dz, s in shape:
                ice(k, (CX + dx, top - i * S - dy, CZ + dz), s)
        k.rooms[me] |= {'moving': True, 'units': units, 'ref': ref}
        k.moving.append({'room': me, 'kind': 'loop', 'move': [0, -S, 0], 'back': [0, 0, 0], 'speed': 3.2})


def intake(k):
    """What the window shows: the mouth of the works open to space, a block of ice in its cradle under the
    cutters, the grab that goes across, the conveyor that takes the pieces to the crusher.
    The window looks along -x from 1.65 m, so all that matters stands from y -4 up; the lamps that light
    the faces turned to the viewer are tubes on the viewer's side, over and under the window."""
    x0, _, z0, _, y1, z1 = PLAN['intake']
    eyes = [(x, 1.65, z) for x in (-409.4, -407, -404) for z in (54, 57.5, 61, 64.5, 68)]
    k.room('intake', 4, eyes=eyes)
    r = k.r
    r.seed(3)
    _, MY0, MZ0, _, MY1, MZ1 = PLAN['mouth']
    X = x0 + 2.4                              # the plane of the far wall
    FLOOR = -20
    # The far wall: plates of different depth round the mouth, ducts, lines of light.
    zs = [z0 + (MZ0 - z0) * i / 5 for i in range(5)] + [MZ0 + (MZ1 - MZ0) * i / 5 for i in range(5)] + [MZ1 + (z1 - MZ1) * i / 4 for i in range(5)]
    ys = [FLOOR, MY0, -1, 8, MY1, 23, y1]
    for i in range(14):
        for j in range(6):
            a, c, d, e = zs[i], zs[i + 1], ys[j], ys[j + 1]
            if 5 <= i < 10 and 1 <= j < 4:
                continue
            k.box((x0, d + .12, a + .12), (X + r.uniform(-.5, .5), e - .12, c - .12), r.choice(['wall', 'wall', 'pale', 'dark', 'teal']), .14)
        if not MZ0 - 2 < zs[i] < MZ1 + 2:
            k.box((X - .4, FLOOR, zs[i] - .5), (X + 1.3, y1, zs[i] + .5), 'dark', .1)
            k.box((X + 1.3, -12, zs[i] - .12), (X + 1.4, 22, zs[i] + .12), 'cold' if i % 2 else 'amber', 0)
    k.box((x0, FLOOR, z0), (x0 + .3, y1, MZ0 - 1), 'dark', 0)
    k.box((x0, FLOOR, MZ1 + 1), (x0 + .3, y1, z1), 'dark', 0)
    k.box((x0, MY1 + 1, MZ0 - 1), (x0 + .3, y1, MZ1 + 1), 'dark', 0)
    for y, rr, m in ((20.6, .9, 'orange'), (22.6, .5, 'steel'), (25.0, 1.1, 'pale')):
        k.tube((X + 2.6, y, z0), (X + 2.6, y, z1), rr, m, n=20, caps=False)
    # The frame of the mouth, a line of light inside it, the teeth of its doors.
    for a, c in (((MY0 - 2, MZ0 - 2), (MY0, MZ1 + 2)), ((MY1, MZ0 - 2), (MY1 + 2, MZ1 + 2)), ((MY0, MZ0 - 2), (MY1, MZ0)), ((MY0, MZ1), (MY1, MZ1 + 2))):
        k.box((x0, a[0], a[1]), (X + 2, c[0], c[1]), 'hazard', .2)
    for a, c in (((MY1 - .3, MZ0 + .4), (MY1, MZ1 - .4)), ((MY0, MZ0 + .4), (MY0 + .3, MZ1 - .4)), ((MY0 + .3, MZ0), (MY1 - .3, MZ0 + .3)), ((MY0 + .3, MZ1 - .3), (MY1 - .3, MZ1))):
        k.box((X + .6, a[0], a[1]), (X + 1.2, c[0], c[1]), 'cyan', 0)
    for i in range(4):
        z = MZ0 + 4.6 + i * 9.1
        k.box((x0 + .2, MY1 - 4.5, z - 3.4), (x0 + 1.2, MY1, z + 3.4), 'orange', .3)
        k.box((x0 + .2, MY0, z - 3.4), (x0 + 1.2, MY0 + 3.2, z + 3.4), 'orange', .3)
    # The side walls: ribs, plates, pipes.
    for zw, s in ((z1, -1), (z0, 1)):
        for i in range(9):
            x = x0 + 2 + i * 7
            e = min(x + 6.85, -412.1)
            for j in range(6):
                q = sorted((zw, zw + s * r.uniform(1.0, 1.7)))
                k.box((x + .15, ys[j] + .15, q[0]), (e, ys[j + 1] - .15, q[1]), r.choice(['wall', 'wall', 'pale', 'dark', 'teal']), .12)
            q = sorted((zw, zw + s * 2.6))
            k.box((x - .5, FLOOR, q[0]), (x + .5, y1, q[1]), 'dark', .1)
            q = sorted((zw + s * 2.6, zw + s * 2.7))
            k.box((x - .12, -14, q[0]), (x + .12, 22, q[1]), 'cold' if i % 3 == 0 else 'amber', 0)
        for y, rr, m in ((-6, 1.2, 'orange'), (8, 1.0, 'pale'), (11.2, .6, 'teal'), (20.4, 1.3, 'steel')):
            z = zw + s * (3.4 + rr)
            k.tube((x0 + 2, y, z), (-412.1, y, z), rr, m, n=20, caps=False)
    # The floor and the heaps on it, higher toward the walls.
    k.box((x0, FLOOR - 1, z0), (-412.1, FLOOR, z1), 'dark', 0)
    for i in range(110):
        x, z = r.uniform(x0 + 5, -438), r.uniform(z0 + 6, z1 - 8)
        far = min(1, max(abs(z - 40) / 44, (-440 - x) / 40))
        ice(k, (x, FLOOR + 1 + far * 9 + r.uniform(-1, 2), z), r.uniform(2.6, 6.5))
    # The cradle: two rails, ribs that hold the block, the block, a bright cut across it.
    CX_, CZ_ = -452, 42
    for s in (-1, 1):
        k.box((CX_ - 8, FLOOR, CZ_ + s * 7 - .9), (CX_ + 8, -6.4, CZ_ + s * 7 + .9), 'steel', .15)
        k.box((CX_ - 9, -6.4, CZ_ + s * 7 - 1.4), (CX_ + 9, -5, CZ_ + s * 7 + 1.4), 'orange', .15)
        for i in range(4):
            x = CX_ - 7 + i * 4.7
            k.obox((x, -2.4, CZ_ + s * 8.2), (.9, 7.2, 1.3), 'dark', rx=s * .5, cut=.12)
            k.box((x - .5, .2, CZ_ + s * 9.7 - .5), (x + .5, .8, CZ_ + s * 9.7 + .5), 'amber', 0)
    for dx, dy, dz, q in ((0, 2.6, 0, 11.5), (-3, 0, 4.4, 8.5), (2.4, .4, -4.6, 8), (1, 6.6, 1.6, 6.5), (3.4, -1.2, 3.2, 6.4)):
        k.obox((CX_ + dx, dy, CZ_ + dz), (q, q * .74, q * .9), 'leaf', rx=r.uniform(-.4, .4), ry=r.uniform(0, 3), rz=r.uniform(-.4, .4), cut=.08 * q)
    # The cutters on both sides of it: a column, two arms, a hot tip.
    for s in (-1, 1):
        z = CZ_ + s * 16
        k.tube((CX_ + 6, FLOOR, z), (CX_ + 6, 5, z), 1.5, 'dark', n=24)
        k.tube((CX_ + 6, 3, z), (CX_ + 6, 7, z), 2.1, 'orange', n=28)
        a, c, d = (CX_ + 6, 6, z), (CX_ + 7, 14.5, z - s * 4), (CX_ + 6, 8.2, z - s * 9)
        k.tube(a, c, .8, 'pale', n=16)
        k.tube(c, d, .55, 'pale', n=16, r2=.4)
        k.ball(c, 1.25, 'dark', n=16)
        k.tube(d, (CX_ + 5.8, 6.7, z - s * 10.1), .26, 'warm', n=10)
        k.box((CX_ + 7.9, 3.6, z - .6), (CX_ + 8.2, 4.6, z + .6), 'amber', 0)
    # The conveyor before the window: a frame with rollers; the ice on it moves (below).
    bx, by = -431, -1.6
    k.box((bx - 2.6, by - 1.2, z0 + 1), (bx + 2.6, by, z1 - 3), 'dark', .06)
    for s in (-1, 1):
        k.box((bx + s * 2.9 - .3, by - 1.5, z0 + 1), (bx + s * 2.9 + .3, by + .45, z1 - 3), 'orange', .08)
    for i in range(12):
        z = z0 + 5 + i * 8
        if z < z1 - 4:
            k.box((bx - 2, FLOOR, z - .6), (bx + 2, by - 1.2, z + .6), 'steel', .1)
            k.box((bx + 3.2, by - .5, z - 1.2), (bx + 3.28, by - .2, z + 1.2), 'cold' if i % 2 else 'amber', 0)
    # Up on the left the same ice goes to the hopper over the crusher.
    a, c = (bx, by, z1 - 8), (-412.6, 14, z1 - 14)
    L = math.dist(a, c)
    ry, rz = math.atan2(-(c[2] - a[2]), c[0] - a[0]), math.asin((c[1] - a[1]) / L)
    m = [(a[i] + c[i]) / 2 for i in range(3)]
    k.obox(m, (L, .9, 4.6), 'dark', ry=ry, rz=rz, cut=.1)
    for s in (-1, 1):
        k.obox((m[0] + s * 2.5 * math.sin(ry), m[1] + .5, m[2] + s * 2.5 * math.cos(ry)), (L, 1.7, .4), 'orange', ry=ry, rz=rz, cut=.08)
    # The roof: beams, the rails of the grab, floodlights.
    k.box((x0, y1 - .6, z0), (-412.1, y1, z1), 'dark', 0)
    for i in range(7):
        z = z0 + 8 + i * 14
        if z < z1 - 2:
            k.box((x0 + 2, 26.0, z - .9), (-412.1, 28.7, z + .9), 'dark', .15)
    for x in (-446, -434):
        k.box((x - .8, 23.4, z0 + 2), (x + .8, 26.0, z1 - 3), 'orange', .12)
    for z in (2, 24, 46, 68):
        for x in (-464, -424):
            k.tube((x - 5, 24.6, z), (x + 5, 24.6, z), .5, 'cold', n=8, caps=False)
    for y, zc, ln in ((9, 40, 14), (9, 80, 12), (18, 60, 16), (-7, 40, 14), (-7, 72, 14), (12, 8, 16)):
        k.tube((-412.9, y, zc - ln / 2), (-412.9, y, zc + ln / 2), .5, 'cold', n=8, caps=False)
    # The grab goes across, over the block and back.
    k.room('grab', 4, eyes=eyes)
    me = len(k.rooms) - 1
    x, z = -440, 44
    k.box((x - 8, 21.4, z - 2), (x + 8, 23.4, z + 2), 'orange', .15)
    k.box((x - 2.4, 18.8, z - 2.6), (x + 2.4, 21.4, z + 2.6), 'dark', .15)
    k.box((x + 2.4, 19.4, z - 1.8), (x + 2.5, 20.4, z + 1.8), 'warm', 0)
    for u in (-1.1, 1.1):
        for v in (-1.1, 1.1):
            k.tube((x + u, 18.8, z + v), (x + u, 12.6, z + v), .12, 'steel', n=8, caps=False)
    k.box((x - 2, 10.6, z - 2), (x + 2, 12.6, z + 2), 'hazard', .2)
    k.box((x + 2, 11.2, z - 1.2), (x + 2.1, 11.9, z + 1.2), 'cyan', 0)
    for i in range(5):
        t = math.tau * i / 5
        c_, s_ = math.cos(t), math.sin(t)
        k.obox((x + c_ * 2.6, 9.4, z + s_ * 2.6), (.5, 3.6, 1.1), 'orange', ry=-t, rz=.55, cut=.1)
        k.obox((x + c_ * 2.7, 6.8, z + s_ * 2.7), (.45, 3.2, .9), 'steel', ry=-t, rz=-.5, cut=.1)
    ice(k, (x, 7.2, z), 3.8)
    k.rooms[me]['moving'] = True
    k.moving.append({'room': me, 'kind': 'slide', 'move': [0, 0, 26], 'back': [0, 0, -30], 'speed': 2.2, 'wait': 5})
    # The ice on the conveyor.
    k.room('pieces', 5)
    me = len(k.rooms) - 1
    S, units = 9.0, 11
    for i in range(units):
        k.r.seed(21)
        for dx, dz, q in ((-.6, 1.2, 2.0), (.8, 3.6, 1.4), (-.3, 6.4, 1.7)):
            ice(k, (bx + dx, by + q * .42, z0 + 3 + i * S + dz), q)
    k.rooms[me] |= {'moving': True, 'units': units, 'ref': 6}
    k.moving.append({'room': me, 'kind': 'loop', 'move': [0, 0, -S], 'back': [0, 0, 0], 'speed': 2.0})


def shop(k):
    s = R['shop']['box']
    k.room('shop', 18, eyes=[p for p in k.eyes('crush', step=1.8) if p[0] > -394])
    k.floor(s, 'z', 0)
    k.box((s[0], 3.2, s[2] - .3), (s[3] + .3, 3.3, s[5] + .3), 'dark', 0)
    k.box((s[3] - 1.0, 3.14, s[2] + .4), (s[3] - .8, 3.2, s[5] - .4), 'cold', 0)
    k.box((s[0] + .75, 3.14, s[2] + .4), (s[0] + .9, 3.2, s[5] - .4), 'warm', 0)
    k.shelves(s, ('+x', '-z', '+z'))
    k.portal('x', -388.05, s[2], s[5], 3.2, .5, strip='warm')
    k.lamp((-386, 2.7, 54.4), 0xeaf2ff, 14, 8)


def refinery(k):
    b, _, w = k.lined('refinery', 'x', {'-x': ('panel', 'pipes', 'cabinet'), '+x': ('plain',), '-z': ('cabinet', 'panel', 'vpipes', 'pipes'), '+z': ('panel', 'vpipes')}, ('cold', 'cold', 'warm'), near=('ref_door', 'work_door'), step=3.6, side=.8, power=1.4)
    # The lines from the vessels to the silos and over the door.
    for z, y, rr, m in ((65.8, 4.6, .13, 'orange'), (66.3, 4.72, .1, 'steel'), (66.8, 4.6, .15, 'teal')):
        k.tube((-386.4, y, z), (-373.6, y, z), rr, m, n=14, caps=False)
        for x in (-385, -379.8, -376.2):
            k.box((x - .07, y - rr - .05, z - rr - .05), (x + .07, y + rr + .05, z + rr + .05), 'dark', .01)
    k.bay_paint(-383.4, 64.6, -376.2, 68.0)
    k.sign(w['+z'], -380.3, 3.2, -.42, 2.8, .44, 'МАСТЕРСКАЯ', 'shop')
    k.sign(w['-z'], -384.4, 3.3, .0, 2.6, .42, 'ЛЁД · ВОДА · МЕТАЛЛ', 'door')
    k.room('work_door', 13, eyes=k.eyes('refinery', 'workshop', step=3))
    d = R['work_door']['box']
    k.floor(d, 'z', 0)
    k.box((d[0] - .2, 2.8, d[2]), (d[3] + .2, 2.9, d[5]), 'dark', 0)
    for z in (73.1, 74.3):
        k.portal('z', z, d[0], d[3], 2.8, .5, strip='cold' if z < 74 else 'amber')


def workshop(k):
    b, _, w = k.lined('workshop', 'x', {'-x': ('panel', 'pipes'), '+x': ('plain',), '-z': ('cabinet', 'panel', 'vent'), '+z': ('panel', 'plain', 'plain', 'panel')}, ('cold', 'warm', 'cold'), near=('work_door', 'link'), step=3.6, side=.8, power=1.4)
    for x in (-385.4, -376.4):
        k.box((x - .14, 4.0, b[2]), (x + .14, 4.28, b[5]), 'orange', .03)
    k.box((b[0] + .2, 3.72, 80.3), (b[3] - .2, 4.0, 80.7), 'orange', .04)
    k.box((-381.7, 3.4, 80.15), (-380.5, 3.8, 80.85), 'dark', .04)
    for x in (-382, -380.2):
        k.tube((-381.1, 3.4, 80.5), (x, 2.5, 80.5), .02, 'steel', n=6, caps=False)
    k.bay_paint(-383.9, 77.7, -378.3, 83.3)
    for x, z, s in ((-384.0, 77.4, 1), (-378.2, 83.6, -1)):
        k.work_lamp(x, z, s)
    k.sign(w['-x'], 80, 3.2, -.42, 2.6, .42, 'К АНГАРУ 1', 'place')
    k.lined('link', 'x', ('pipes', 'panel'), 'warm', near=('lane', 'workshop'), step=3.2, side=.6, power=.9)
    k.portal('x', -393.7, 78.4, 81.6, 2.8, .4, strip='amber')
    k.portal('x', -386.7, 78.4, 81.6, 2.8, .4, strip='cold')


def quarters(k):
    b, _, w = k.lined('quarters', 'z', {'-x': ('plain', 'plain', 'plain', 'panel', 'door', 'panel'), '+x': ('door', 'panel', 'door', 'vent', 'door', 'cabinet')}, ('warm', 'warm', 'cold'), near=('crush',), step=3.8, side=.7, power=1.0)
    k.portal('z', 41, -404, -399.4, 3.0, .35, strip='amber')
    for n, t in enumerate((28, 35.6, 43.2)):
        k.sign(w['+x'], t + .1, 2.55, .0, .95, .24, f'Л-{n + 1:02d}', 'door')


def lane(k):
    b, _, w = k.lined('lane', 'z', {'-x': ('panel', 'pipes', 'cabinet', 'vpipes', 'panel', 'light', 'panel', 'pipes'), '+x': ('vpipes', 'panel', 'pipes', 'panel', 'cabinet', 'vent', 'panel')}, ('cold', 'warm', 'cold'), near=('crush', 'lane_door'), step=4.05, side=.7, power=1.0)
    for z in (85, 93.2, 101.4):
        k.portal('z', z, b[0], b[3], 3.2, .4, strip='amber')
    k.sign(w['+z'], -396, 2.92, -.4, 2.4, .4, 'АНГАР 1', 'place')
    k.sign(w['+x'], 80, 3.0, -.3, 2.2, .34, 'МАСТЕРСКАЯ', 'shop')
    k.room('lane_door', 13, eyes=k.eyes('lane', step=3))
    d = R['lane_door']['box']
    k.floor(d, 'z', 0)
    k.portal('z', 109.7, d[0], d[3], 2.6, .7, strip='warm')


def main():
    k = Dress('belt', 31, PLAN['rooms'], PAINT)
    for f in (crush, shop, refinery, workshop, quarters, lane, intake):
        f(k)
    k.furnish(PLAN['things'], (HX0, HZ0, HX1, HZ1))
    k.cull()
    k.pack(4096, 2048)
    # The hull round the works; the intake open to space in the west.
    X0, _, Z0, X1, _, Z1 = PLAN['intake']
    blocks = [[X0, 40, Z0, X1, 60, Z1 + 2], [X0, -60, Z0, X1, -40, Z1 + 2], [X0, -40, Z1, X1, 40, Z1 + 12], [X0, -40, Z0 - 10, X1, 40, Z0],
              [-412, 9.6, 10, -360, 30, 112], [-412, -40, 10, -360, -27, 112], [-370.6, -40, 10, -360, 30, 112],
              [-412, 4.9, 10, -411, 40, 112], [-412, -40, 10, -411.1, .4, 112], [-412, -40, 10, -411.1, 30, 53.6], [-412, -40, 68.4, -411.1, 30, 112]]
    k.bake(blocks, samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.05, .065, .085), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
