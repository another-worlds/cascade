"""The town «Подвес» under the yard of the mine «Рудный-7»: a sealed cave of old lava where the houses hang on ropes.

    blender -b --factory-startup -P town.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: bar (inside the bar «Дно», town_bar.py), cut (the cave opened along its length, by stages), grow1 … grow5 (the same place stage by stage), air (what runs in it), cast (all the emptiness
under the ground as one solid body), hall (a picture from the bridge). Rooms, caves and numbers are read from town_data.py.
"""
import json
import math
import os
import random
import sys

ME = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ME)
sys.dont_write_bytecode = True
_arg = sys.argv[sys.argv.index('--') + 1:]
VIEW_ = _arg[2]
_old = sys.argv[:]
sys.argv = _old[:_old.index('--') + 1] + [_arg[0], _arg[1], 'meso' if VIEW_ in ('hall', 'hall2', 'bar', 'ride') else 'stages']
_s = open(os.path.join(ME, 'rudny.py'), encoding='utf8').read()
exec(compile(_s[:_s.index('# ---- together')], 'rudny.py', 'exec'), globals())      # the yard above is the one that was built before
sys.argv = _old
import town_data as D  # noqa: E402
import town_rooms as TR  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402

VIEW, FAST = VIEW_, '--fast' in _arg
HALL = VIEW in ('hall', 'hall2', 'bar', 'ride')
GROW = int(VIEW[4]) if VIEW.startswith('grow') else 5
CUT = VIEW in ('cut', 'air') or VIEW.startswith('grow')
R = random.Random(11)
YC, man = D.YC, TR.man
K.SURF.update({'lining': ('#b7b1a4', .7, 0, 0, 0), 'basalt': ('#57534f' if not HALL else '#5d5b59', .88, 0, 0, 0), 'soil': ('#98948c', .97, 0, 0, 0), 'rockcut': ('#6d6863', .95, 0, 0, 0), 'grate': ('#3b4146', .6, .4, 0, 0),
               'cloth_a': ('#a8452c', .92, 0, 0, 0), 'cloth_b': ('#c79a4a', .92, 0, 0, 0), 'cloth_c': ('#3f6b74', .92, 0, 0, 0), 'cloth_d': ('#b9b2a0', .92, 0, 0, 0), 'timber': ('#8a6a45' if not HALL else '#6f5d49', .7, 0, 0, 0), 'frost': ('#dfe6ea', .55, 0, 0, 0)})
K.CLOTH.update({'cloth_a', 'cloth_b', 'cloth_c', 'cloth_d'})
K.GLOW['garden_light'] = ('#ffd9f0', 7)
have = lambda s: s <= GROW
TA, TB, TC = (D.TIERS[k] for k in 'ABC')


def rope(a, b, r=.045, m='rope'):
    r = r * .45 if HALL else r
    tube(m, a, b, r, None, 6, None, False)


def wob(x, y, z, s=.07, k=1.0):
    p = Vector((x * s, y * s, z * s))
    return k * (noise.noise(p) + .5 * noise.noise(p * 2.3) + .25 * noise.noise(p * 5.1))


# ---- the cave

def wallpoint(x, a, rough=1.6):
    """A point of the cave's wall: a = 0 at the crown, +-pi at the floor; the walls carry the lines where the lava stood."""
    g = D.girth(x)
    zt, zb = D.top(x), D.low(x)
    w, c = D.WIDE / 2 * g, zb + (zt - zb) * .42
    s, q = math.sin(a), math.cos(a)
    y = w * math.copysign(abs(s) ** .86, s)
    z = c + (zt - c) * q if q > 0 else c + (c - zb) * max(-1, q * 1.25)
    if q < .5:
        y -= math.copysign(.8 * max(0, math.sin(z * 1.1)) ** 3, s) * min(1, abs(s) * 2)       # the ledges
    n = wob(x, y, z, .11, rough) * (1 if q > -.75 else .55)
    if HALL:                              # near the eye the rock has shelves and cracks
        n += .75 * (abs(noise.noise(Vector((x * .22, y * .22, z * .50)))) * 2 - .5) + .22 * noise.noise(Vector((x * .9, y * .9, z * 1.3))) + .10 * noise.noise(Vector((x * 2.1, y * 2.1, z * 2.6)))
    r_ = Vector((0, y, z - c))
    r_ = r_ + r_.normalized() * n
    return Vector((x + wob(x + 40, y, z, .09, rough * .5) * abs(s), YC + r_.y, min(c + r_.z, D.CROWN if abs(y) < 12 else 0)))


def cave(back=False, step=.8):
    """The wall of the cave: all of it, or the half behind the cut."""
    nx = int((D.X1 - D.X0) / step)
    a0, a1 = (0.0, math.pi) if back else (-math.pi, math.pi)
    na = int((a1 - a0) * 21 / step)
    V, F = [], []
    for i in range(nx + 1):
        x = D.X0 + (D.X1 - D.X0) * i / nx
        for j in range(na + 1):
            p = wallpoint(x, a0 + (a1 - a0) * j / na)
            if back:
                p.y = max(p.y, YC)
            V.append(tuple(p))
    m = na + 1
    for i in range(nx):
        x = D.X0 + (D.X1 - D.X0) * (i + .5) / nx
        for j in range(na):
            a = a0 + (a1 - a0) * (j + .5) / na
            y = YC + D.WIDE / 2 * math.sin(a)
            if math.cos(a) > 0 and (math.hypot(x - D.HOLE[0], y - YC) < D.HOLE[2] or (have(2) and math.hypot(x - SHAFT[0], y - YC) < 2.9)):
                continue
            F.append((i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))
    put('basalt', V, F, None, True)
    for i in (0, nx):                     # both ends
        x = V[i * m][0]
        put('basalt', [V[i * m + j] for j in range(m)] + [(x, YC, (D.top(x) + D.low(x)) / 2)], [(j, j + 1, m) if i == 0 else (j + 1, j, m) for j in range(na)], None, True)


def columns():
    """Basalt cracks into six-sided columns square to the face that cooled it. Where the smooth crust of the last lava has come off, their ends stand out."""
    a, k = .64, 0
    dx = a * 1.5
    for i in range(int((D.X1 - D.X0 - 6) / dx)):
        x = D.X0 + 3 + i * dx
        g = D.girth(x)
        n = int(2 * 2.35 * 21 * g / (a * math.sqrt(3)))
        for j in range(n):
            t = -2.35 + 4.7 * (j + (.5 if i % 2 else 0)) / n
            if math.cos(t) > 0 and (math.hypot(x - D.HOLE[0], D.WIDE / 2 * g * math.sin(t)) < D.HOLE[2] + 1 or math.hypot(x - SHAFT[0], D.WIDE / 2 * g * math.sin(t)) < 4):
                continue
            if noise.noise(Vector((x * .055, t * 1.3, 3.0))) + .35 * noise.noise(Vector((x * .19, t * 4, 7.0))) < -.04:
                continue
            p = wallpoint(x, t)
            u = (wallpoint(x + .5, t) - wallpoint(x - .5, t)).normalized()
            v = (wallpoint(x, t + .03) - wallpoint(x, t - .03)).normalized()
            w = v.cross(u).normalized()
            if w.dot(Vector((x, YC, -31)) - p) < 0:
                w = -w
            v = w.cross(u)
            d = max(-.05, .22 + .55 * noise.noise(Vector((x * .3, t * 6, 1.0))) + R.uniform(-.16, .22))
            r, own = a * R.uniform(.93, .985), R.random()
            V = [tuple(p + (u * math.cos(q * math.pi / 3) + v * math.sin(q * math.pi / 3)) * rr + w * h) for rr, h in ((r, -.9), (r, d), (r - .055, d + .05)) for q in range(6)]
            put('basalt', V, [(b * 6 + q, b * 6 + (q + 1) % 6, b * 6 + 6 + (q + 1) % 6, b * 6 + 6 + q) for b in (0, 1) for q in range(6)] + [tuple(range(12, 18))], None, False, own)
            k += 1
    print('columns', k)


def arc(c, r, z0, z1, m, half):
    n = 40
    k = n // 2 if half else n
    V = [(c[0] + r * math.cos(math.tau * i / n), c[1] + r * math.sin(math.tau * i / n), z) for z in (z0, z1) for i in range(k + 1)]
    put(m, V, [(i + 1, i, k + 1 + i, k + 2 + i) for i in range(k)], None, True)


def outway(x):
    """The two ways behind the locks: the cave of frost in the west, the small tube with ribs in the east. Floor and roof at x."""
    if x < D.X0:
        t = min(1, (D.X0 - x) / 26)
        r = 3.3 + 4.6 * t ** 1.4
        c = -35.6 - 2.0 * t
    else:
        t = min(1, (x - D.X1) / 26)
        r = 4.0 + 1.6 * t
        c = -33.4 - 5.5 * t
    n = .5 * wob(x, 5, c, .2)
    return c - r * .82 + n, c + r - n


def outways():
    frost = 'frost' if have(3) else 'basalt'      # no air, no frost
    for a, b, m in ((D.X0 - 26, D.X0 + 1.5, 'frost'), (D.X1 - 1.5, D.X1 + 26, 'basalt')):
        V, na, nx = [], 26, 50
        for i in range(nx + 1):
            x = a + (b - a) * i / nx
            lo, hi = outway(min(max(x, a), D.X0 - .01) if m == 'frost' else max(x, D.X1 + .01))
            c, r = (lo + hi) / 2, (hi - lo) / 2
            for j in range(na + 1):
                t = math.pi * j / na
                k = 1 + (.10 * wob(x, 9 * math.sin(t), 9 * math.cos(t), .35, 1.4) if 0 < j < na else 0)
                V.append((x, YC + r * 1.1 * math.sin(t) * k, c + r * math.cos(t) * k))
        put(frost if m == 'frost' else m, V, [(i * (na + 1) + j, i * (na + 1) + j + 1, (i + 1) * (na + 1) + j + 1, (i + 1) * (na + 1) + j) for i in range(nx) for j in range(na)], None, True)
    for i in range(90):                    # frost grows as needles where the wall leaks; in the east basalt hangs in drops
        x, t = D.X0 - R.uniform(3, 25), R.uniform(.1, 2.9)
        lo, hi = outway(x)
        c, r = (lo + hi) / 2, (hi - lo) / 2
        p = Vector((x, YC + r * 1.1 * math.sin(t), c + r * math.cos(t)))
        q = Vector((x + R.uniform(-.4, .4), YC + r * .8 * math.sin(t), c + r * .72 * math.cos(t)))
        tube(frost, p, p.lerp(q, R.uniform(.4, 1.3)), R.uniform(.12, .3), None, 5, .01)
        x = D.X1 + R.uniform(3, 25)
        lo, hi = outway(x)
        y = R.uniform(.3, 4)
        tube('basalt', (x, YC + y, hi - y * .3), (x, YC + y, hi - y * .3 - R.uniform(.5, 2.4)), R.uniform(.12, .34), None, 7, .05)


def cutface():
    """The rock before the cut: loose soil on top, basalt with the cave in it."""
    a, b, yb, low_ = D.X0 - 26, D.X1 + 26, YC + 34, -60.0
    n = 320
    X = [a + (b - a) * i / n for i in range(n + 1)]
    inside = lambda x: D.X0 <= x <= D.X1
    up = lambda x: wallpoint(x, 0.0).z if inside(x) else outway(x)[1]
    dn = lambda x: wallpoint(x, math.pi).z if inside(x) else outway(x)[0]
    sx, r, hx, hr = D.SHAFT[0], 2.9, D.HOLE[0], D.HOLE[2]
    soil = lambda x: -D.SOIL + .6 * wob(x, 3, 0, .08)
    zero = lambda x: 0.0

    def strip(m, lo, hi, X, y=YC):
        k = len(X)
        put(m, [(x, y, lo(x)) for x in X] + [(x, y, hi(x)) for x in X], [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)], None)
    segs = ([[x for x in X if x < sx - r] + [sx - r], [sx + r] + [x for x in X if sx + r < x < hx - hr] + [hx - hr]] if have(2) else [[x for x in X if x < hx - hr] + [hx - hr]]) + [[hx + hr] + [x for x in X if x > hx + hr]]
    for s in segs:
        strip('soil', soil, zero, s)
        for part in ([x for x in s if x < D.X0] + [D.X0 - .001] if s[0] < D.X0 else [], ([D.X0] if s[0] < D.X0 else []) + [x for x in s if inside(x)] + ([D.X1] if s[-1] > D.X1 else []), [D.X1 + .001] + [x for x in s if x > D.X1] if s[-1] > D.X1 else []):
            if len(part) > 1:
                strip('rockcut', up, soil, part)
    for part in ([x for x in X if x < D.X0] + [D.X0 - .001], [D.X0] + [x for x in X if inside(x)] + [D.X1], [D.X1 + .001] + [x for x in X if x > D.X1]):
        strip('rockcut', lambda x: low_, dn, part)
    for x0, x1, y0 in ((a, sx - r, YC), (sx + r, hx - hr, YC), (hx + hr, b, YC), (sx - r, sx + r, YC + (r if have(2) else 0)), (hx - hr, hx + hr, YC + hr)):
        put('soil', [(x0, y0, 0), (x1, y0, 0), (x1, yb, 0), (x0, yb, 0)], [(0, 1, 2, 3)], None)
    put('rockcut', [(b, YC, low_), (b, yb, low_), (b, yb, 0), (b, YC, 0)], [(0, 1, 2, 3)], None)
    arc((hx, YC), hr, D.top(hx) - 1.5, 0, 'rockcut', True)
    if have(2):
        arc((sx, YC), r, D.top(sx) - 1, 0, 'cast', True)
        arc((sx, YC), r, low_, D.low(sx) + .5, 'cast', True)


def rubble(back):
    hx = D.HOLE[0]
    for _ in range(170 if not HALL else 420):
        r, t = 21 * R.random() ** .6, R.uniform(0, math.tau)
        x, y = hx + r * math.cos(t), YC + r * .8 * math.sin(t)
        if (back and y < YC + 1.2) or not D.X0 < x < D.X1:
            continue
        s = R.choice((.7, 1.1, 1.6, 2.6, 4.0)) * R.uniform(.6, 1.1)
        box('basalt', (s, s * R.uniform(.6, 1), s * R.uniform(.4, .8)), move(x, y, D.low(x) + s * .12) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.5, .5), 'X'), s * .1)


# ---- what holds a house: ropes to bolts in the crown

def crown(x, y):
    """The height of the rock over a point."""
    g = D.girth(x)
    zt, zb, w = D.top(x), D.low(x), D.WIDE / 2 * g
    c = zb + (zt - zb) * .42
    s = min(.98, abs(y - YC) / w) ** (1 / .86)
    return c + (zt - c) * math.sqrt(1 - s * s)


def hang(x0, x1, y0, y1, z, h, n=2):
    for i in range(n):
        x = x0 + .3 + (x1 - x0 - .6) * i / (n - 1)
        for y in (y0 + .25, y1 - .25):
            t = crown(x, y)
            rope((x, y, z + h), (x, y, t))
            box('dark', (.5, .5, .3), move(x, y, t - .1), .05)


def rail(p, q, h=1.0, m='slate', step=1.5):
    p, q = Vector(p), Vector(q)
    n = max(1, int((q - p).length / step))
    for i in range(n + 1):
        a = p.lerp(q, i / n)
        tube(m, a, a + Vector((0, 0, h)), .025, None, 6)
    for k in (h, h * .55):
        tube(m, p + Vector((0, 0, k)), q + Vector((0, 0, k)), .025, None, 6)


def awning(x0, x1, y0, y1, z):
    """Cloth over a house: strips sewn together, it hangs between the beams. It keeps off dust and drops, there is no rain."""
    pair = R.sample(TR.CLOTHS, 2)
    n = max(3, int((x1 - x0) / 1.15))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        k, q = 12, 4
        V = [(a + (b - a) * u / q, y0 + (y1 - y0) * j / k, z - .20 * math.sin(math.pi * ((j / k * 2) % 1)) - .05 * math.sin(math.pi * u / q)) for j in range(k + 1) for u in range(q + 1)]
        F = [(j * (q + 1) + u, j * (q + 1) + u + 1, (j + 1) * (q + 1) + u + 1, (j + 1) * (q + 1) + u) for j in range(k) for u in range(q)]
        put(pair[i % 2], V, F + [f[::-1] for f in F], None, True)


def dress(x0, x1, z, h, st, key, y0):
    """What people have put out before their doors: washing, pots, a stool, a lamp, the number of the row."""
    stage(0)
    n = max(2, int((x1 - x0) / 2.5))
    for i in range(n):
        a = x0 + (x1 - x0) * i / n
        k = R.random()
        if k < .38:                                    # washing on a line: on the Moon it hangs almost without folds
            y = y0 - 1.55
            tube('rope', (a + .1, y, z + 2.15), (a + 2.3, y, z + 2.15), .008, None, 6)
            X = a + .25
            while X < a + 1.9:
                w, q = R.uniform(.34, .62), R.uniform(.5, 1.0)
                m = R.choice(('cloth_a', 'cloth_b', 'cloth_c', 'cloth_d', 'sheet', 'overall'))
                V = [(X + w * u / 6, y + .05 * math.sin(u * 1.4 + X * 5) * v / 5, z + 2.15 - q * v / 5) for v in range(6) for u in range(7)]
                F = [(v * 7 + u, v * 7 + u + 1, (v + 1) * 7 + u + 1, (v + 1) * 7 + u) for v in range(5) for u in range(6)]
                put(m, V, F + [f[::-1] for f in F], None, True)
                X += w + R.uniform(.06, .2)
        elif k < .66:                                  # a trough with green
            slab('white', a + .5, a + 1.7, y0 - 1.78, y0 - 1.45, z, z + .32, E4, .04)
            for j in range(16):
                q = R.uniform(.12, .30)
                box('leaf', (q, q * .5, q * 1.3), move(a + .55 + j * .072, y0 - 1.6 + R.uniform(-.1, .1), z + .34 + q * .5 + R.uniform(0, .25)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.7, .7), 'X'), q * .2)
        elif k < .84:
            slab('timber', a + .7, a + 1.1, y0 - .7, y0 - .3, z + .42, z + .46, E4, .015)
            for u in (.74, 1.06):
                for v in (.66, .34):
                    tube('slate', (a + u, y0 - v, z), (a + u, y0 - v, z + .42), .016, None, 6)
            box(R.choice(('rust', 'ochre', 'white')), (.42, .32, .30), move(a + 1.6, y0 - .45, z + .15), .03)
        if R.random() < .5:
            tube('slate', (a + .05, y0 - .75, z + h - .45), (a + .05, y0 - .75, z + h - .15), .02, None, 6)
            tube('warm', (a + .05, y0 - .75, z + h - .60), (a + .05, y0 - .75, z + h - .45), .07, None, 14, .05)
    if st == 4:
        K.mark('t_row', wall(((x0 + x1) / 2, y0 - .80, z + h - .33), (0, -1, 0)))


def tank(x0, x1, yc, z, h, open_):
    """A tank of a boat on its side; for the drawings it is cut open to the reader."""
    r, n = h / 2, 40
    zc = z + r
    ring = [(math.cos(i * math.tau / n), math.sin(i * math.tau / n)) for i in range(n + 1)]
    gone = lambda i: open_ and ring[i][0] < -.12 and ring[i][1] > -.72
    for rr, flip in ((r, 1), (r - .10, -1)):
        V = [(X, yc + rr * q[0], zc + rr * q[1]) for X in (x0 + .9, x1 - .9) for q in ring]
        put('hull', V, [(i, i + 1, n + 2 + i, n + 1 + i)[::flip] for i in range(n) if not gone(i)], None, True)
    for X, s in ((x0 + .9, -1), (x1 - .9, 1)):
        loft('hull', [[(X + s * u, yc + v * r * q[0], zc + v * r * q[1]) for q in ring[:-1]] for u, v in ((0, 1), (.35, .93), (.65, .72), (.85, .40), (.9, .02))], smooth=True)
    for X in (x0 + 1.2, (x0 + x1) / 2, x1 - 1.2):           # hoops the ropes are made fast to
        for i in range(n):
            if not gone(i):
                p, q = ring[i], ring[i + 1]
                tube('steel', (X, yc + (r + .06) * p[0], zc + (r + .06) * p[1]), (X, yc + (r + .06) * q[0], zc + (r + .06) * q[1]), .09, None, 6)
        for y in (yc - .5, yc + .5):
            rope((X, y, z + h), (X, y, crown(X, y)))
    slab('slate', x0 + 1, x1 - 1, yc - r * .82, yc + r * .82, z + .42, z + .55, E4, .03)
    if open_:
        return
    for X, s in ((x0 + .02, -1), (x1 - .02, 1)):           # the end: a round port, a wheel, pipes that go in
        F = wall((X, yc, zc + .2), (s, 0, 0))
        for i in range(24):
            p, q = i * math.tau / 24, (i + 1) * math.tau / 24
            tube('steel', (.62 * math.cos(p), .62 * math.sin(p), .02), (.62 * math.cos(q), .62 * math.sin(q), .02), .07, F, 8)
        tube('inside', (0, 0, -.02), (0, 0, .03), .56, F, 28)
        for a in (0, math.pi / 2):
            tube('dark', (-.56 * math.cos(a), -.56 * math.sin(a), .05), (.56 * math.cos(a), .56 * math.sin(a), .05), .03, F, 8)
        for k in (-1.1, 1.0):
            hose('steel', [F @ Vector((k, -1.0, -.05)), F @ Vector((k, -1.0, .35)), F @ Vector((k * 1.1, -1.9, .4)), F @ Vector((k * 1.1, -3.0, .4))], .06, None, 10)
    F = wall(((x0 + x1) / 2 + .8, yc - r - .02, z + 1.65), (0, -1, 0))       # the door that was cut in it
    slab('inside', -.55, .55, -1.05, 1.0, -.25, -.20, F, .01)
    for q in ((-.68, -.55, -1.1, 1.15), (.55, .68, -1.1, 1.15), (-.68, .68, 1.0, 1.15)):
        slab('ochre', *q, -.25, .06, F, .02)
    for i in range(3):
        G = wall((x0 + 1.9 + i * .9, yc - r - .02, zc + .5), (0, -1, 0))
        tube('inside', (0, 0, -.30), (0, 0, .0), .22, G, 20)
        for k in range(20):
            a, b = k * math.tau / 20, (k + 1) * math.tau / 20
            tube('steel', (.26 * math.cos(a), .26 * math.sin(a), .0), (.26 * math.cos(b), .26 * math.sin(b), .0), .05, G, 6)
    slab('grey', x0 + 1.3, x0 + 2.5, yc - r * .72, yc + .4, z + h - .28, z + h - .02, E4, .06)


def house(key, st, x0, x1, z, row, h, open_=True):
    """One hung house. Its shell belongs to its own time: a tank, an army cell, plant, cloth and slats, bolted steel."""
    y0, y1 = (YC + 6.0, YC + 12.0) if row == 'b' else (YC - 12.0, YC - 6.0)
    z = {'F': None, **D.TIERS}[z] if isinstance(z, str) else z
    floor_ = z is None
    if floor_:
        z, y1 = D.low((x0 + x1) / 2) + .6, YC + 14
    w, yc = x1 - x0, (y0 + y1) / 2
    stage(st)
    if st == 1:
        tank(x0, x1, y0 + h / 2, z, h, open_)
        yc = y0 + h / 2
        if open_:
            TR.furnish(key, x0 + .8, x1 - .8, yc - 1.75, yc + 1.75, z + .55, h - 1.1)
    else:
        beam = {2: 'army2', 3: 'cast', 4: 'timber', 5: 'metal'}[st]
        slab(beam, x0, x1, y0, y1, z - .28, z, E4, .05)
        if not floor_:
            for y in (y0 + .2, y1 - .2):
                slab('slate', x0 - .15, x1 + .15, y - .12, y + .12, z - .55, z - .28, E4, .04)
            hang(x0, x1, y0, y1, z, h, 2 if w < 9 else 3)
        if st == 2:                        # ribbed cells of the army
            slab('army', x0, x1, y0, y1, z + h - .2, z + h, E4, .06)
            for i in range(int(w / 3.4) if not open_ else 0):            # on its roof stands what has no room inside
                X, k = x0 + 1.3 + i * 3.3, R.random()
                if k < .4:
                    slab('grey', X - .7, X + .7, y0 + 1.2, y0 + 2.6, z + h, z + h + .8, E4, .06)
                    for q in range(5):
                        slab('dark', X - .55, X + .55, y0 + 1.17, y0 + 1.22, z + h + .15 + q * .12, z + h + .20 + q * .12, E4, .004)
                elif k < .75:
                    tube('white', (X - .9, y1 - 1.6, z + h + .5), (X + .9, y1 - 1.6, z + h + .5), .5, None, 20)
                else:
                    for q in range(3):
                        box(R.choice(('ochre', 'rust', 'white')), (.8, .6, .5), move(X + (q % 2) * .5, y0 + 1.6 + q * .7, z + h + .25) @ spin(R.uniform(-.2, .2)), .05)
            if not open_:
                hose('steel', [(x0 + .3, y1 - .6, z + h + .1), (yc * 0 + x0 + w * .5, y1 - .5, z + h + .14), (x1 - .3, y1 - .6, z + h + .1), (x1 + .2, y1 - .6, z + h - .6)], .07, None, 10)
            for i, X in enumerate(np.arange(x0 + .15, x1, .62)):
                slab('army', X - .14, X + .14, y1 - .16, y1, z, z + h - .2, E4, .04)
                slab('army2', X + .17, X + .45, y1 - .10, y1 - .04, z, z + h - .2, E4, .02)
                if not open_:
                    slab('army', X - .14, X + .14, y0, y0 + .16, z, z + (1.0 if i % 6 in (1, 2, 4) else h - .2), E4, .04)
            for X in (x0, x1):
                slab('army', X - .09, X + .09, y0, y1, z, z + h - .2, E4, .04)
        elif st == 3 and not floor_:
            slab('hull', x0, x1, y0, y1, z + h - .15, z + h, E4, .05)
            slab('hull', x0, x1, y1 - .12, y1, z, z + h, E4, .04)
        elif st == 4:                      # inside the air a wall has nothing to hold: posts, slats, cloth
            n = max(2, int(w / 2.5))
            for i in range(n + 1):
                X = x0 + w * i / n
                for y in (y0, y1):
                    tube('timber', (X, y, z), (X, y, z + h), .07, None, 8)
                tube('timber', (X, y0 - .7, z + h - .1), (X, y1, z + h + .15), .06, None, 8)
            awning(x0 - .1, x1 + .1, y0 - .8, y1 + .1, z + h + .2)
            for q in np.arange(z + .1, z + h - .1, .26):
                slab('timber', x0, x1, y1 - .05, y1, q, q + .17, E4, .01)
            for X in (x0 + .03, x1 - .03) if not open_ else ():       # the end wall: slats below, a cloth, a gap one looks out of
                c = R.choice(TR.CLOTHS)
                for q in np.arange(z + .1, z + (1.5 if R.random() < .6 else h - .3), .26):
                    slab('timber', X - .025, X + .025, y0, y1, q, q + .17, E4, .01)
                slab(c, X - .015, X + .015, y0 + (.1 if R.random() < .5 else 3.1), y0 + (2.9 if R.random() < .5 else 5.8), z + 1.45, z + h - .1, E4, .01)
            for i in range(n if not open_ else 0):
                a, b, k = x0 + w * i / n + .08, x0 + w * (i + 1) / n - .08, R.random()
                if k < .55:
                    slab(R.choice(TR.CLOTHS), a, a + (b - a) * R.uniform(.35, .7), y0 - .02, y0 + .02, z + .15, z + h - .15, E4, .01)
                elif k < .8:
                    for q in np.arange(z + .1, z + 1.3, .2):
                        slab('timber', a, b, y0 - .03, y0 + .03, q, q + .12, E4, .01)
        elif st == 5:
            slab('metal', x0, x1, y0, y1, z + h - .3, z + h, E4, .05)
            slab('metal', x0, x1, y1 - .3, y1, z, z + h, E4, .05)
            for X in (x0, x1):
                slab('metal', X - .16, X + .16, y0, y1, z, z + h, E4, .05)
                for q in (.5, 1.4, 2.3):
                    for y in (y0 + .4, yc, y1 - .5):
                        tube('steel', (X - .22, y, z + q), (X + .22, y, z + q), .07, None, 6)
        TR.furnish(key, x0, x1, y0, y1, z, h)
    if row in 'bf' and not floor_:         # a balcony along the front: the street of this tier
        stage(st)
        g = z if st > 1 else z + .55
        slab('grate', x0 - .6, x1 + .6, y0 - 1.9, y0 + (.9 if st == 1 else -.05), g - .12, g, E4, .02)
        rail((x0 - .6, y0 - 1.85, g), (x1 + .6, y0 - 1.85, g))
    if not open_ and row != 'm' and not floor_ and st > 1:
        dress(x0, x1, z, h, st, key, y0)
    stage(0)
    if key == 'garden':
        K.LIGHTS.append(('AREA', move((x0 + x1) / 2, y0 - .3, z + h - .4), 160, (.86, .95, 1), 5))
        return
    n = max(1, int(w / 4))
    for i in range(n):
        X = x0 + w * (i + .5) / n
        slab('warm', X - .5, X + .5, yc - .06, yc + .06, z + h - .42, z + h - .36, E4, .01)
        K.LIGHTS.append(('AREA', move(X, yc - .4, z + h - .5), 60 if CUT else 70, (1, .80, .56) if CUT else (1, .84, .64), 1.6))


def shaft():
    """The skips run in their own tube without air; the town lives round it."""
    x, y = D.SHAFT
    t, b = D.top(x) + .3, D.low(x)
    stage(2)
    for h in np.arange(b, t, 2.05):
        for i in range(24):
            a, c = i * math.tau / 24, (i + 1) * math.tau / 24
            tube('army2' if not HALL else 'hull', (x + 2.75 * math.cos(a), y + 2.75 * math.sin(a), h), (x + 2.75 * math.cos(c), y + 2.75 * math.sin(c), h), .14, None, 6)
    for i in range(8):
        a = (i + .5) * math.tau / 8
        tube('army2', (x + 2.75 * math.cos(a), y + 2.75 * math.sin(a), b), (x + 2.75 * math.cos(a), y + 2.75 * math.sin(a), t), .11, None, 8)
    n = 48
    V = [(x + 2.62 * math.cos(i * math.tau / n), y + 2.62 * math.sin(i * math.tau / n), z) for z in (b, t) for i in range(n)]
    put('pane', V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], None, True)
    for s in (-1, 1):
        for q in (-1, 1):
            tube('ochre', (x + s * 1.0, y + q * .9, b), (x + s * 1.0, y + q * .9, t), .09, None, 6)
            rope((x + s * .5, y + q * .12, b), (x + s * .5, y + q * .12, t))
    skip_(move(x, y - .9, -27.5))
    stage(2)
    cage_(move(x, y + 1.0, TB))
    stage(2)
    k = 40                                 # the landing round it
    ring = lambda r, i: (x + r * math.cos(i * math.tau / k), y + r * math.sin(i * math.tau / k))
    for i in range(k):
        p, q, u, v = ring(3.1, i), ring(3.1, i + 1), ring(6.4, i + 1), ring(6.4, i)
        if CUT and (p[1] + u[1]) / 2 < YC - 1.0:
            continue
        put('grate', [(*p, TB), (*v, TB), (*u, TB), (*q, TB), (*p, TB - .14), (*v, TB - .14), (*u, TB - .14), (*q, TB - .14)], [(0, 1, 2, 3), (7, 6, 5, 4), (1, 5, 6, 2)], None)
        if i % 7 == 0:
            rope((*v, TB), (*v, crown(*v)), .06)


def stairs(X, z0, z1, y0, y1):
    n = int((z1 - z0) / .55)               # on the Moon a step is half a metre high
    for i in range(n):
        z = z0 + (i + 1) * (z1 - z0) / n
        slab('grate', X + i * .42, X + i * .42 + .5, y0, y1, z - .06, z, E4, .01)
    rail((X, y0, z0), (X + n * .42, y0, z1))


def bridges():
    """Along the town: a bridge on each tier, stairs between them."""
    for a, b, z, st in ((-27, 5, TB, 2), (12, 69, TB, 4), (-16, 60, TA, 4), (-12, 69, TC, 4), (60, 92, -26.8, 1)):
        if not have(st):
            continue
        stage(st)
        y0 = YC + (2.6 if z == TB else 3.4)
        slab('grate', a, b, y0, YC + 4.2, z - .12, z, E4, .02)
        rail((a, y0, z), (b, y0, z))
        for X in np.arange(a + 2, b, 8):
            rope((X, y0 + .05, z), (X, y0 + .05, crown(X, y0)), .035)
    if not have(4):
        return
    stage(4)
    for X, z0, z1 in ((27.5, TB, TA), (53, TC, TB), (-4.5, TB, TA), (10, TC, TB), (26, D.low(26) + .6, TC)):
        stairs(X, z0, z1, YC + 2.0, YC + 3.2)
    stage(0)
    for i in range(18):
        man(R.uniform(-24, 66), YC + 3.4, TB, R.choice((math.pi / 2, -math.pi / 2)) + R.uniform(-.4, .4), R.choice(('overall', 'vest', 'rust', 'army', 'cloth_a')))
    X, L, a, y = 60, 9.0, .55, YC + 1.0    # the swing of the school: on the Moon it flies slowly, one swing in fifteen seconds
    stage(4)
    e = (X + L * math.sin(a), -22 - L * math.cos(a))
    for s in (-.3, .3):
        rope((X, y + s, -22), (e[0], y + s, e[1]), .025)
    rope((X, y, -22), (X, y, crown(X, y)), .05)
    slab('timber', e[0] - .18, e[0] + .18, y - .4, y + .4, e[1] - .03, e[1] + .03, E4, .01)
    stage(0)
    man(e[0], y, e[1] - .33, math.pi / 2, 'cloth_a', 'sit', .66)


def plug():
    """The hole in the roof is shut by a lid; the first rope still hangs under it."""
    x, y, r = D.HOLE
    if GROW < 3:
        stage(1)
        lattice((x - 8.6, y + 5, .2), (x + 1.0, y + 1, 9.5), 1.0, .5, 5)
        lattice((x + 9.6, y + 6, .2), (x + 1.0, y + 1, 9.5), 1.0, .5, 5)
        rope((x + 1, y + .6, 9.4), (x + 1, y + .6, D.low(x) + 1), .09)
        return
    stage(3)
    z, n = -9.0, 40
    keep = [i for i in range(n) if not (CUT and math.sin((i + .5) * math.tau / n) < 0)]
    for pr, fl in ((((r + .2, z), (r + .2, z + 1.4), (r - 2, z + 2.6), (r - 5, z + 3.2), (.05, z + 3.4)), 1), (((r + .2, z), (r - 2, z + 1.2), (r - 5, z + 1.8), (.05, z + 2.0)), -1)):
        V = [(x + q * math.cos(i * math.tau / n), y + q * math.sin(i * math.tau / n), h) for q, h in pr for i in range(n)]
        put('cast', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)[::fl] for j in range(len(pr) - 1) for i in keep], None, True)
    for i in range(12):
        a = i * math.tau / 12
        if not (CUT and math.sin(a) < -.01):
            hose('army2', [(x + q * math.cos(a), y + q * math.sin(a), h) for q, h in ((r - .4, z + .1), (r - 2.2, z + .9), (r - 5, z + 1.6), (.4, z + 1.8))], .22, None, 8, 6)
    if CUT:                                # the cut through the lid
        put('cast', [(x + s * q, y - .02, h) for s in (-1, 1) for q, h in ((r + .2, z), (r + .2, z + 1.4), (r - 2, z + 2.6), (r - 5, z + 3.2), (.05, z + 3.4), (.05, z + 2.0), (r - 5, z + 1.8), (r - 2, z + 1.2))],
            [tuple(range(8))[::-1], tuple(range(8, 16))], None)
    stage(1)
    x_ = x + 1 if GROW < 4 or OLD_LOOK else x - 4.6              # the lift took its place, the rope was hung aside: nobody would take it down
    rope((x_, y + .6, z + 1.7), (x_, y + .6, D.low(x_) + 1.2), .09)


def locks():
    """A chamber between two doors in a wall of cast stone: in the drawings it is cut open."""
    for X0_, X1_, z in ((D.X0 - 1.0, D.X0 + 9.5, -38.4), (D.X1 - 9.5, D.X1 + 1.0, -36.6)):
        stage(3)
        r, zc = 3.0, z + 2.3
        n = 36
        ring = [(math.cos(i * math.tau / n), math.sin(i * math.tau / n)) for i in range(n + 1)]
        gone = lambda i: CUT and (ring[i][0] + ring[(i + 1) % n][0]) < 0
        for rr, f_ in ((r + .35, 1), (r, -1)):
            V = [(X, YC + rr * q[0], zc + rr * q[1]) for X in (X0_, X1_) for q in ring]
            put('cast', V, [(i, i + 1, n + 2 + i, n + 1 + i)[::f_] for i in range(n) if not gone(i)], None, True)
        for X in np.arange(X0_ + .4, X1_, 2.4):
            for i in range(n):
                if not gone(i):
                    tube('cast', (X, YC + 3.45 * ring[i][0], zc + 3.45 * ring[i][1]), (X, YC + 3.45 * ring[i + 1][0], zc + 3.45 * ring[i + 1][1]), .22, None, 6)
        slab('slate', X0_ - .5, X1_ + .5, YC if CUT else YC - 2, YC + 2.2, z - .25, z, E4, .05)
        for X in (X0_ + 1.2, X1_ - 1.2):
            if CUT:
                slab('ochre', X - .22, X + .22, YC, YC + 2.0, z, z + 4.3, E4, .06)
            else:
                shell(wall((X, YC, zc), (1, 0, 0)), cut(3.6, 4.0, .5), .4, 'ochre', .04)
        stage(0)
        slab('warm', (X0_ + X1_) / 2 - 1.5, (X0_ + X1_) / 2 + 1.5, YC + 1.2, YC + 1.4, zc + 2.4, zc + 2.5, E4, .01)
        for k in range(2):
            man((X0_ + X1_) / 2 - .8 + k * 1.7, YC + .9, z, k * 2.0, 'white', big=1.08)


def ground_():
    """The floor of the hall: a road between the machines, pipes along it, two shields."""
    if have(3):
        stage(3)
        for x in np.arange(D.X0 + 10, 57, 2.6):
            slab('slab', x + .04, x + 2.56, YC + .2 if CUT else YC - 2.6, YC + 3.2, D.low(x) + .25, D.low(x) + .5, E4, .05)
        for k, (dy, r) in enumerate(((4.6, .30), (5.3, .22), (5.8, .16))):
            hose('hull', [(x, YC + dy, D.low(x) + 1.0 + .1 * k) for x in np.arange(-40, 56, 8)], r, None, 12, 6)
    if have(5):
        stage(5)
        for x in (-33, 57):
            slab('metal', x - .3, x + .3, YC + (.2 if CUT else -3), YC + 5, D.low(x) + .4, D.low(x) + 2.4, E4, .08)


OLD_LOOK = '--old' in _arg             # the look of 26 December, 02:47, kept to compare


def rooms(open_=True):
    for key, st, x0, x1, z, row, h, *_ in D.ROOMS:
        if have(st) and row != 'm' and not (key == 'bar' and VIEW == 'bar'):
            house(key, st, x0, x1, z, row, h, open_)


def front_row():
    """The south side of the street."""
    rows = [lambda q=q: house(q[0], q[1], q[2], q[3], q[4], 'f', q[5], False) for q in D.SOUTH]
    if not OLD_LOOK:
        rows += [lambda q=q: mains(q[0], q[1], YC - 12, q[2], 3.5) for q in ((-30.4, 66.4, TA), (-16.4, 48.4, TB), (-32.4, 52.4, TC))]
    for build in rows:
        was = set(bpy.data.objects)
        n0 = {k: sum(map(len, v['v'])) for k, v in K.HEAP.items()}
        f0 = {k: len(v['f']) for k, v in K.HEAP.items()}
        build()
        for k, v in K.HEAP.items():        # it was built with its face to -y: turn it to the bridge
            v['f'][f0.get(k, 0):] = [f[::-1] for f in v['f'][f0.get(k, 0):]]
            seen = n0.get(k, 0)
            at_ = 0
            for i, a in enumerate(v['v']):
                if at_ >= seen:
                    a = a.copy()
                    a[:, 1] = 2 * (YC - 9.0) - a[:, 1]
                    v['v'][i] = a
                at_ += len(a)
        for o in bpy.data.objects:         # the plates with words are turned, not mirrored
            if o.get('ink') and not o.get('south') and abs(o.matrix_world.translation.y - (YC - 12.8)) < .2:
                o['south'] = 1
                p = o.matrix_world.translation
                o.matrix_world = wall((p.x, 2 * (YC - 9.0) - p.y, p.z), (0, 1, 0))
        for o in set(bpy.data.objects) - was:
            if not o.get('ink') and o.type == 'FONT':
                o.location.y = 2 * (YC - 9.0) - o.location.y


def yard_small():
    """Above the cut: only what stands right over the town."""
    if have(2):
        headframe(-30, None)
        hoist()
    if have(4):
        stage(4)
        for y in (YC + 2.6, YC + 7.4, YC + 12.5, YC + 17.5):       # the field crosses the hole on beams
            slab('slate', D.HOLE[0] - 12, D.HOLE[0] + 12, y - .22, y + .22, .02, .60, E4, .03)
        for x in np.arange(D.HOLE[0] - 10, D.HOLE[0] + 11, 4):
            slab('slate', x - .12, x + .12, YC + 2.6, YC + 17.5, .10, .45, E4, .02)
        for i in range(5):
            for j in range(3):
                X, Y = 50 + i * 7.2, YC + 5 + j * 7.5
                slab('cell', -3.2, 3.2, -1.6, 1.6, 0, .12, move(X, Y, 2.2) @ spin(.5, 'X'), .02)
                tube('slate', (X, Y, 0), (X, Y, 2.2), .12, None, 8)


def light_strings():
    """Small lamps along the bridges, and lamps of the works on the floor."""
    stage(0)
    for z, a, b in ((TB, -26, 66), (TA, -14, 56), (TC, -10, 66)):
        for x in np.arange(a, b, 3.1):
            if have(4) or (z == TB and x < 4 and have(2)):
                box('warm', (.10, .10, .10), move(x, YC + 4.1, z + 2.5), .03)
                tube('slate', (x, YC + 4.1, z), (x, YC + 4.1, z + 2.5), .02, None, 5)


def standing(F, seed=1.0, hands=((.24, .30, 1.02), (-.22, .32, 1.02)), lean=.16, look=(0, 0), near=False, **kw):
    """Somebody without a suit on his feet. Near the eye the cloth is counted, farther off a plain body will do."""
    keep = body.FILE[0]
    if not near:
        body.FILE[0] = ''
    men.soft(F, hips=(0, 0, .93), lean=lean, hands=hands, feet=((.13, .02, 0), (-.13, -.06, 0)), look=look, elbows=((1, -.5, -.4), (-1, -.5, -.4)), knees=((.1, 1, 0), (-.1, 1, 0)), seed=seed, fine=.0036 if near else .009, **kw)
    body.FILE[0] = keep


if not OLD_LOOK:
    exec(compile(open(os.path.join(ME, 'town_kit.py'), encoding='utf8').read(), 'town_kit.py', 'exec'), globals())


# ---- the emptiness as one body

def blob(m, c, r, rough=.18, s=.09, n=48, flat=0.0):
    V = []
    k = n // 2
    for j in range(k + 1):
        t = math.pi * j / k
        for i in range(n):
            a = i * math.tau / n
            d = Vector((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
            p = Vector((d.x * r[0], d.y * r[1], d.z * r[2]))
            q = 1 + rough * wob(c[0] + p.x, c[1] + p.y, c[2] + p.z, s, 1.6)
            z = p.z * q
            V.append((c[0] + p.x * q, c[1] + p.y * q, c[2] + (max(z, -r[2] * (1 - flat)) if flat else z)))
    put(m, V, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(k) for i in range(n)], None, True)


def tunnel(m, P, r, rough=.35, step=2.2):
    """A way dug or found: a bent tube whose width changes along it."""
    P = [Vector(p) for p in P]
    Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    L = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        k = max(2, int((c - b).length / step))
        for j in range(k):
            t = j / k
            L.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    L.append(P[-1])
    n = 14
    V = []
    u = Vector((0, 0, 1))
    for i, p in enumerate(L):
        e = (L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]).normalized()
        u = (u - e * u.dot(e))
        u = u.normalized() if u.length > 1e-4 else e.orthogonal().normalized()
        w = e.cross(u)
        for j in range(n):
            a = j * math.tau / n
            q = r * (1 + rough * wob(p.x + 9 * math.cos(a), p.y + 9 * math.sin(a), p.z, .16, 1.5))
            V.append(tuple(p + (u * math.cos(a) + w * math.sin(a)) * q))
    put(m, V, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(L) - 1) for j in range(n)] + [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))], None, True)


def cast():
    """The town, the shaft and every working poured full, the rock taken away."""
    C = {k: (Vector(c), Vector(r), st) for k, st, c, r, *_ in D.CAVES}
    x, y = D.SHAFT
    stage(1)                              # the cave of the town with its skin
    n = 0
    V, na, nx = [], 64, 150
    for i in range(nx + 1):
        X = D.X0 + (D.X1 - D.X0) * i / nx
        V += [tuple(wallpoint(X, -math.pi + math.tau * j / na)) for j in range(na)]
    put('basalt', V, [(i * na + j, (i + 1) * na + j, (i + 1) * na + (j + 1) % na, i * na + (j + 1) % na) for i in range(nx) for j in range(na)] + [tuple(range(na)), tuple(range(nx * na, nx * na + na))[::-1]], None, True)
    tube('basalt', (D.HOLE[0], YC, -20), (D.HOLE[0], YC, 0), D.HOLE[2], None, 36)
    for k in ('ribs', 'burrow', 'glass'):
        c, r, _ = C[k]
        if k == 'ribs':
            tunnel('basalt', D.RIBS, 8.4, .22, 2.0)
        elif k == 'glass':
            for i, (dx, dz, a) in enumerate(((-20, -5, .25), (-7, 2, -.2), (6, -3, .3), (19, 5, -.1))):      # a crack that was melted: thin plates on edge
                blob('basalt', (c.x + dx, c.y + (i % 2) * 5, c.z + dz), (12, 2.6, 11 + i), .10, .12, 40)
    q = random.Random(5)
    for st, r, pts in D.WAYS:
        stage(st)
        tunnel('basalt', pts, r, .15 if r > 2.6 else .3, 1.6)
    stage(1)
    for p in D.KNOTS:                      # where the burrows meet people have made room
        blob('basalt', p, (q.uniform(2.6, 4.6), q.uniform(2.6, 4.2), q.uniform(2.2, 3.4)), .3, .2, 24)
    stage(2)
    tube('cast', (x, y, 0), (x, y, -262), 3.0, None, 28)
    for h in D.STOPS[1:]:
        tube('cast', (x, y, h - 4), (x, y, h + 4), 6.2, None, 28)
    c, r, _ = C['comb']                    # rooms and pillars: a net of streets, the pillars are the holes in it
    for i in range(8):
        X, k = c.x - 40 + i * 11.4, (1 if i in (0, 7) else 2)
        tunnel('basalt', [(X, c.y - 11 * k, c.z), (X + q.uniform(-1, 1), c.y, c.z + .6), (X, c.y + 11 * k, c.z)], 3.3, .18, 2.4)
    for j in range(5):
        Y, L = c.y - 22 + j * 11, (28.5 if j in (0, 4) else 40)
        tunnel('basalt', [(c.x - 40 + (11.4 if L < 30 else 0), Y, c.z), (c.x, Y + q.uniform(-1, 1), c.z + .5), (c.x + 39.8 - (11.4 if L < 30 else 0), Y, c.z)], 3.3, .18, 2.4)
    c, r, _ = C['mirror']                  # the titanium: a cave of plates
    for i in range(26):
        F = move(c.x + q.uniform(-22, 22), c.y + q.uniform(-9, 9), c.z + q.uniform(-9, 9)) @ spin(q.uniform(0, 3)) @ spin(q.uniform(.3, 1.3), 'X') @ spin(q.uniform(0, 3))
        box('basalt', (q.uniform(9, 19), q.uniform(8, 15), q.uniform(1.6, 3.4)), F, .5)
    blob('basalt', tuple(c), (r.x * .8, r.y * .7, r.z * .7), .3, .12, 40)
    stage(3)
    c, r, _ = C['frost']
    blob('basalt', tuple(c), tuple(r), .22, .12)
    stage(4)
    c, r, _ = C['bubble']
    blob('basalt', tuple(c), tuple(r), .03, .05, 56)
    stage(5)
    c, r, _ = C['silent']
    blob('basalt', tuple(c), tuple(r), .4, .14)
    c, r, _ = C['sun']
    blob('basalt', tuple(c), tuple(r), .25, .08)
    tube('basalt', (196, 66, -14), (196, 66, 0), 10.5, None, 36, 12.5)


def lid(half):
    """The ground over it all: a thin plate, the yard stands on it."""
    stage(0)
    a, b, y0, y1 = -165, 236, 10 if half else -20, 128
    hx, hr = D.HOLE[0], D.HOLE[2]
    slab('soil', a, b, YC + 14, y1, -D.SOIL, 0, E4, .3)
    return a, b, y0, y1


# ---- what runs in it

def runs():
    def way(kind, pts, r, tip=True):
        K.STAGE[0] = 'f_' + kind
        pts = [Vector(p) for p in pts]
        for a, b in zip(pts, pts[1:]):
            tube('steel', a, b, r, None, 12)
            box('steel', (r * 2, r * 2, r * 2), Matrix.Translation(b), r * .8)
        if tip:
            a, b = pts[-2], pts[-1]
            d = (b - a).normalized()
            tube('steel', b, b + d * r * 5, r * 2.4, None, 14, .02)
    x, y = D.SHAFT
    f = YC - 1.0
    way('ore', [(x, f, -60), (x, f, 16)], .85)
    way('hand', [(97, f, -34), (92, f, -33.5), (90, f, -27), (87, f + 3, -26.2)], .42)
    way('air', [(-8, YC + 6, -40), (-8, f + 2, -33.5), (-24, f + 2, -33.5)], .40)
    way('air', [(-8, f + 2, -33.5), (24, f + 2, -33.5), (66, f + 2, -33.5)], .40)
    way('air', [(-44, f, -35), (-56, f, -36), (-70, f, -40)], .30)
    way('raw', [(x - 3, f, -44.5), (-6, f + 1, -44.5)], .45)
    way('supply', [(78.6, f, 18), (78.6, f, -25)], .45)                    # goods and guests come by the lift
    way('supply', [(74, f, -27.6), (66, f, -29.2), (44, f + 1, -29.2)], .40)
    way('water', [(-33, f + 2, -42), (-33, f + 2, -39.6), (52, f + 2, -39.6)], .34)
    way('water', [(52, f + 1.4, -46.0), (-30, f + 1.4, -46.0)], .30)
    way('heat', [(-14, f + 3, -36), (-14, f + 1, -34.8), (44, f + 1, -34.8)], .28)


# ---- together

SUN = (160, 40)
if VIEW == 'cast':
    cast()
    a, b, y0, y1 = lid(True)
    headframe(-30, None)
    hoist()
elif CUT:
    cave(True)
    outways()
    cutface()
    rubble(True)
    if have(2):
        shaft()
    rooms(True)
    if not OLD_LOOK:
        ribs()
        light_keel()
        way_down()
        if HALL:
            welcome()
    bridges()
    plug()
    if have(3):
        locks()
    ground_()
    light_strings()
    yard_small()
    if VIEW == 'air':
        runs()
else:
    K.DETAIL[0] = 1
    cave(False, .5)
    columns()
    rubble(False)
    shaft()
    rooms(False)
    front_row()
    if not OLD_LOOK:
        ribs()
        light_keel()
        way_down()
        if HALL:
            welcome()
    bridges()
    plug()
    locks()
    ground_()
    light_strings()
for (m, s) in list(K.HEAP):               # the old drawing of the yard counted its stages otherwise; only 2 is used of it here
    if s == 6 and VIEW != 'air':
        K.HEAP.pop((m, s))
K.pour()
K.settle()
sc = bpy.context.scene
power = {'cast': 0, 'air': 0}.get(VIEW, 1)
for kind, F_, pw, colour, size in K.LIGHTS:
    if power and F_.translation.z < -5:
        G_['lamp'](kind, F_, pw * power, colour, size=size)

w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.55, .66, .85, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', .62 if not HALL else .0
w.node_tree.links.new(lp.outputs['Is Diffuse Ray'], mul.inputs[0])
w.node_tree.links.new(mul.outputs['Value'], bg.inputs[1])
if not HALL:
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 3.4, .02, (1, .965, .92)
    az, el = math.radians(196), math.radians(34)
    so = bpy.data.objects.new('sun', sun)
    so.matrix_world = Vector((-math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(so)
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        for v in pr.devices:
            v.use = v.type == kind
        sc.cycles.device = 'GPU'
        break
    except TypeError:
        continue
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = (40 if FAST else 170), True, 5
sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 60 if FAST else 100
sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 90
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
VIEWS = {
    'cut': (*D.CAMERA['cut'][:2], 30, .55, D.CAMERA['cut'][2]),
    'cast': (*D.CAMERA['cast'][:2], 30, .5, D.CAMERA['cast'][2]),
    'hall': ((87.6, 46.6, -24.95), (8.0, 47.6, -33.0), 66, 1.35, 0),
    'bar': ((67.02, YC + 9.06, -24.44), (63.2, YC + 7.62, -25.02), 78, .75, 0),
    'ride': ((77.55, 47.7, -19.60), (20.0, 47.9, -30.4), 78, 1.4, 0),
    'hall2': ((13.6, 50.6, -29.0), (75, 47.2, -28.6), 74, 1.0, 0),
}
for g in ('grow1', 'grow2', 'grow3', 'grow4', 'grow5', 'air'):
    VIEWS[g] = VIEWS['cut']
eye, look, fov, ex, ortho = VIEWS[VIEW]
cam.angle, cam.clip_start, cam.clip_end = math.radians(fov), .05, 300000
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if ortho:
    cam.type, cam.ortho_scale = 'ORTHO', ortho
if not HALL and VIEW != 'air':
    tint = {1: (.34, .055, .045), 2: (.17, .26, .12), 3: (.24, .11, .42), 4: (.05, .20, .44), 5: (.72, .30, .02), 6: (.85, .85, .82)}
    for st, c in tint.items():
        m = bpy.data.materials.new('st%d' % st)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (*c, 1), .7
        for o in K.TAKEN.get(st, ()):
            if o.data.materials[0].name.startswith(('warm', 'cold', 'amber', 'cyan', 'pane', 'garden', 'ember', 'vein', 'rope')):
                continue
            o.data.materials.clear()
            o.data.materials.append(m)
if VIEW == 'air':
    X = K.glass()
    C = {'ore': (.80, .30, .08), 'raw': (.80, .30, .08), 'hand': (.95, .62, .12), 'supply': (.12, .50, .90), 'air': (.62, .40, .95), 'water': (.10, .75, .80), 'heat': (.95, .12, .06)}
    C = {'f_' + k: K.solid(k, c, .45) for k, c in C.items()}
    for st, obs in K.TAKEN.items():
        for o in obs:
            if o.type == 'FONT' or o.data.materials[0].name in ('rockcut', 'soil', 'basalt', 'leaf', 'pane'):
                o.hide_render = o.data.materials[0].name != 'basalt'
                if o.hide_render:
                    continue
            o.data.materials.clear()
            o.data.materials.append(C.get(st, X))
    bg.inputs[0].default_value = (.0065, .0105, .0150, 1)
    w.node_tree.links.remove(bg.inputs[1].links[0])
    bg.inputs[1].default_value = 1
    sc.cycles.transparent_max_bounces = 96
    sc.view_settings.view_transform, sc.view_settings.look = 'Standard', 'None'
    ex = 0
def slats(x0, x1, y0, y1, z, step=.075):
    """A grating one can see through, for what lies near the eye."""
    for x in np.arange(x0, x1, step):
        slab('grate', x, x + .012, y0, y1, z - .035, z, E4, .002)
    for y in np.arange(y0, y1 + .01, .30):
        slab('grate', x0, x1, y - .010, y + .010, z - .05, z - .01, E4, .002)
    for y in (y0, y1):
        slab('ochre', x0, x1, y - .04, y + .04, z - .12, z + .03, E4, .01)


beam = lambda o, n: wall(o, tuple(-c for c in n))        # a lamp shines against its own z


if HALL:                                  # the light of the hall: lamps under the crown, lamps that wash the rock, the garden, the fires of the plant
    stage(0)
    for i, X in enumerate(range(-30, 62, 12)):
        z = D.top(X) - 3.4
        if OLD_LOOK:
            rope((X, YC - 1.5, z), (X, YC - 1.5, D.top(X) - .2), .04)
            tube('dark', (X, YC - 1.5, z), (X, YC - 1.5, z + .5), .55, None, 20, .2)
            tube('cold', (X, YC - 1.5, z - .02), (X, YC - 1.5, z), .40, None, 20)
        G_['lamp']('AREA', move(X, YC - (1.5 if OLD_LOOK else 0), z - .1 if OLD_LOOK else -19.9), 470, (.82, .91, 1), size=1.0)
    for X in range(-40, 92, 11):          # lamps at the foot of both walls: without them nobody would see that this is a cave
        for s_ in (-1, 1):
            y = YC + s_ * D.WIDE / 2 * D.girth(X) * .78
            z = D.low(X) + 6.0
            G_['lamp']('AREA', beam((X, y, z), (0, s_ * .42, .90)), 250, (.78, .87, 1), size=.8)
            slab('cold', X - .35, X + .35, y - .03, y + .03, z - .12, z - .08, E4, .01)
    for X in range(-30, 56, 17):
        G_['lamp']('AREA', move(X, YC + 1, D.low(X) + 5.5), 240, (1, .72, .42), size=.6)
    x, y = SHAFT
    for z in np.arange(D.low(x) + 2, D.top(x), 4.1):       # the tube is lit from inside: the skips are the clock of the town
        for s_ in (-1, 1):
            slab('cold', x + 1.2 - .05, x + 1.2 + .05, y + s_ * 2.25 - .05, y + s_ * 2.25 + .05, z, z + 2.9, E4, .02)
        G_['lamp']('POINT', move(x + 1.6, y - 1.5, z + 1.4), 1500, (.80, .90, 1), size=.4)
    for a in (-.62, -.2, .2, .62):         # thin lines of light on its ribs, and one lamp that goes with the ore
        p = Vector((x + 2.92 * math.cos(a), y + 2.92 * math.sin(a), 0))
        slab('cold', p.x - .03, p.x + .03, p.y - .06, p.y + .06, D.low(x) + 1, D.top(x) - 1, E4, .01)
    G_['lamp']('AREA', beam((x + 2.2, y - .6, -23.4), (-.45, 0, -.9)), 1600, (1, .82, .62), size=.8)
    for s_ in (-1, 1):
        G_['lamp']('AREA', beam((x + 9, y + s_ * 4.0, D.low(x) + 2.0), (-.42, -s_ * .20, .88)), 1300, (.80, .90, 1), size=.5)
    hx, hy, hr = D.HOLE                   # the lid over the oldest corner
    for i in range(6):
        a = i * math.tau / 6
        slab('warm', -.6, .6, -.06, .06, -.05, .05, move(hx + 6.4 * math.cos(a), hy + 6.4 * math.sin(a), -8.6) @ spin(a + math.pi / 2), .02)
    G_['lamp']('AREA', move(hx, hy, -9.6), 700, (1, .84, .62), size=5)
    if VIEW == 'bar':
        import town_bar
        K.pour()
        stage(1)
        slab('grate', 60, 69.2, YC + 4.1, YC + 6.6, -26.17, -26.05, E4, .02)       # the street before its door
        rail((60, YC + 4.15, -26.05), (69.2, YC + 4.15, -26.05), 1.0)
        for x in (61.5, 64.5, 67.5):
            rope((x, YC + 8.1, -22.4), (x, YC + 8.1, crown(x, YC + 8.1)))
        stage(0)
        n_l = len(K.LIGHTS)
        town_bar.build(move(64.5, YC + 8.1, -26.05))
        for kind, F_, pw, colour, size in K.LIGHTS[n_l:]:
            G_['lamp'](kind, F_, pw, colour, size=size)
    # the platform before the scales: one looks from here at the whole street
    K.DETAIL[0] = 2 if VIEW != 'bar' else 1
    stage(1)
    z = -26.8
    slats(83.0, 91.0, YC - 3.2, YC + 3.4, z)
    for p, q in (((83.0, YC - 3.2), (83.0, YC + 3.3)), ((83.0, YC - 3.2), (91, YC - 3.2))):
        rail((*p, z), (*q, z), 1.05, 'slate', 1.3)
        if OLD_LOOK:
            tube('timber', (*p, z + 1.07), (*q, z + 1.07), .035, None, 16)
    for X, Y in ((83.1, YC + 3.3), (90.6, YC - 3.1), (90.6, YC + 3.3), (85.2, YC - 3.2)):
        rope((X, Y, z), (X, Y, crown(X, Y)), .05)
    stage(0)
    G_['lamp']('AREA', beam((85.6, YC + 3.4, z + 2.9), (-.45, -.85, -.35)), 85, (1, .80, .55), size=.35)
    G_['lamp']('AREA', beam((87.0, YC - 3.6, z + 3.2), (-.65, .6, -.45)), 40, (.75, .87, 1), size=.6)
    if not OLD_LOOK:                       # an old digger who has just come up from the burrows: still in his suit
        F = move(83.62, YC - .62, z) @ spin(math.pi / 2 - .25)
        men.person(F, lean=.20, hands=((.30, .42, 1.13), (-.28, .42, 1.13)), points=((0, 1, -.35), (0, 1, -.35)), feet=((.15, -.10, 0), (-.14, .10, 0)), toes=(-.25, .2), look=(-.2, -.12), elbows=((1, -.5, -.3), (-1, -.5, -.3)), curl=(1.0, 1.0),
                   accent=('white', 'ochre'), seed=4.2)
    else:
        standing(move(83.55, YC - .58, z) @ spin(math.pi / 2 - .25), 2.0, hands=((.26, .33, 1.10), (-.24, .34, 1.10)), lean=.30, look=(-.25, -.12), near=not FAST and VIEW != 'bar', cap='knit', beard=False, vest='vest', cloth='overall')
    K.mark('t_drop', wall((83.0 + .05, YC - 2.3, z + .74), (1, 0, 0)))
    K.DETAIL[0] = 1
    for i, (X, Y, Z, a, cl) in enumerate(((70.5, YC + 3.6, -26.8, 1.5, 'overall'), (64.4, YC + 3.7, -26.8, -1.2, 'cloth_a'), (58, YC + 3.3, TB, 1.6, 'overall'), (54, YC + 3.6, TB, -1.6, 'vest'), (49, YC + 3.2, TB, 1.4, 'cloth_b'), (43, YC + 3.6, TB, 1.7, 'overall'),
                                          (61, YC - 4.7, TA, .4, 'cloth_c'), (56, YC - 4.6, TA, -.5, 'overall'), (44, YC - 4.7, TB, .2, 'cloth_a'), (37, YC - 4.6, TB, .5, 'overall'), (47, YC - 4.7, TC, .3, 'overall'), (30, YC - 4.7, TC, -.2, 'cloth_b')) + (() if OLD_LOOK else (
                                          (64.5, YC - 4.6, TA, .2, 'cloth_a'), (59, YC - 4.7, TA, -.4, 'sheet'), (47.2, YC - 4.6, TB, .1, 'cloth_b'), (42, YC - 4.7, TB, -.3, 'sheet'), (69.4, YC + 3.75, -26.8, -1.4, 'cloth_a'), (66.8, YC + 3.7, -26.8, 1.7, 'sheet'),
                                          (56, YC + 4.7, TA, 3.0, 'cloth_b'), (50, YC + 4.7, TA, 2.8, 'cloth_a'), (74, YC + 4.9, -22.25, 3.3, 'cloth_c'), (78.6, YC + 4.8, -22.25, 2.9, 'sheet')))):
        standing(move(X, Y, Z) @ spin(a), i + 1.0, cloth=cl if cl != 'vest' else 'overall', vest='vest' if i % 2 else None, cap='knit', beard=i % 3 == 0, lean=.05, hands=((.27, .10, .95), (-.27, .12, .95)))
    K.display('press', wall((SHAFT[0] + (3.6 if OLD_LOOK else 3.75), YC, -19.4 if OLD_LOOK else -25.6), (1, 0, 0)), 3.6 if OLD_LOOK else 4.4, 2.2)
    for s_ in (-1, 1):
        K.mark('t_void', wall((SHAFT[0] + 2.9 * math.cos(.5), YC + s_ * 2.9 * math.sin(.5), TB + 1.5), (math.cos(.5), s_ * math.sin(.5), 0)))
    for i in range(60):                   # goods on the floor along the road: what came down with the cage and waits
        X, Y = R.uniform(-30, 54), YC - R.uniform(6, 12)
        q = R.uniform(.7, 1.5)
        box(R.choice(('ochre', 'white', 'rust', 'army', 'grey')), (q * 1.2, q, q), move(X, Y, D.low(X) + .6 + q / 2) @ spin(R.choice((0, 1.57)) + R.uniform(-.06, .06)), .06)
    K.pour()
    K.settle()
    m = bpy.data.materials.new('air')     # a little dust in the air of the town: here it can float, outside it cannot
    m.use_nodes = True
    n = m.node_tree.nodes
    n.remove(n['Principled BSDF'])
    v = n.new('ShaderNodeVolumeScatter')
    v.inputs['Density'].default_value, v.inputs['Anisotropy'].default_value = .0014, .45
    m.node_tree.links.new(v.outputs['Volume'], n['Material Output'].inputs['Volume'])
    me = bpy.data.meshes.new('air')
    q = [(a, b, c) for a in (D.X0 + 2, D.X1 + 3) for b in (YC - 22, YC + 22) for c in (D.FLOOR, -9.5)]
    me.from_pydata(q, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    me.materials.append(m)
    bpy.context.collection.objects.link(bpy.data.objects.new('air', me))
    sc.cycles.volume_step_rate = 4
sc.view_settings.exposure = ex
sc.render.filepath = os.path.join(OUT, 'town-%s.jpg' % VIEW)
bpy.context.view_layer.update()
marks = {}
for key, st, x0, x1, z, row, h, *_ in D.ROOMS:
    z = {'F': D.low((x0 + x1) / 2) + .6, **D.TIERS}[z] if isinstance(z, str) else z
    marks[key] = ((x0 + x1) / 2, YC + (6 if row == 'b' else 0), z + h * .5)
marks.update({'plug': (D.HOLE[0] + 4, YC, -6.8), 'rope': (D.HOLE[0] + 1, YC, -20), 'soil': (110, YC, -2.5), 'rock': (110, YC, -14), 'tube': (SHAFT[0], YC - 2.7, -18.5), 'panels': (64.4, YC + 12, 2.4), 'head': (8, YC, 24), 'rubble': (74, YC + 4, D.low(74) + 1),
              'crown': (40, YC, D.top(40)), 'floor': (40, YC, D.low(40)), 'swing': (64.7, YC + 1, -29.6), 'ladder': (29, YC + 3, -27), 'hoist': (30, YC, 9), 'ledge': (60, YC + 20, -40), 'skip': (8, YC, -27),
              'z0': (-74, YC, 0), 'zc': (-74, YC, D.CROWN), 'zf': (-74, YC, D.FLOOR), 'xa': (D.X0, YC, -56), 'xb': (D.X1, YC, -56)})
for k, st, c, r, *_ in D.CAVES:
    marks['c_' + k] = c
marks['c_town'] = (50, YC - 20, -34)
marks['c_shaft'] = (8, 45, -205)
json.dump({k: [round(q, 4) for q in world_to_camera_view(sc, co, Vector(v))] for k, v in marks.items()}, open(os.path.join(OUT, 'marks-town-%s.json' % VIEW), 'w'))
bpy.ops.render.render(write_still=True)
print('SHOT', sc.render.filepath, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
