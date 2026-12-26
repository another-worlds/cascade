"""The nine caves under the town «Подвес»: one small picture of each, so that nobody can take one for another.

    blender -b --factory-startup -P caves.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: frost, ribs, sun, burrow, glass, comb, bubble, silent, mirror. The way goes along y, a person in a suit gives the size. There is no air here
(only the frost has a little), so there is no haze: light is seen where it falls.
"""
import math
import os
import random
import sys

ME = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ME)
sys.dont_write_bytecode = True
_arg = sys.argv[sys.argv.index('--') + 1:]
_old = sys.argv[:]
sys.argv = _old[:_old.index('--') + 1] + [_arg[0], _arg[1], 'meso']
_s = open(os.path.join(ME, 'rudny.py'), encoding='utf8').read()
exec(compile(_s[:_s.index('# ---- together')], 'rudny.py', 'exec'), globals())
sys.argv = _old
VIEW, FAST = _arg[2], '--fast' in _arg
R = random.Random(sum(map(ord, VIEW)))
K.SURF.update({'dark_rock': ('#4c4744', .90, 0, 0, 0), 'frost': ('#dce6ec', .35, 0, 0, 0), 'needle': ('#eef4f8', .12, 0, 0, 0), 'black_glass': ('#15171b', .07, .35, 0, 0), 'iron': ('#7d3f26', .85, .05, 0, 0),
               'mirror': ('#7d828c', .27, .92, 0, 0), 'sand': ('#2c2a2a', .9, .1, 0, 0), 'smooth': ('#3a3736', .38, 0, 0, 0), 'copper': ('#3f8f73', .6, .1, 0, 0), 'grey_rock': ('#77726c', .92, 0, 0, 0)})


def LAMP(*a, **k):
    """In glass and on ore one has to see the lamps themselves."""
    G_['lamp'](*a, **k)
    if VIEW in ('glass', 'mirror'):
        bpy.context.collection.objects[-1].visible_glossy = True


beam = lambda o, n: wall(o, tuple(-c for c in n))        # a lamp shines against its own z
N = lambda x, y, z, s=1.0: noise.noise(Vector((x * s, y * s, z * s)))


def shell_(m, y0, y1, radius, step=.35, na=120, axis=lambda y: (0, 0), smooth=True):
    """The wall of a way along y. radius(y, a): a = 0 to the right, pi/2 up."""
    ny = max(2, int((y1 - y0) / step))
    V = []
    for i in range(ny + 1):
        y = y0 + (y1 - y0) * i / ny
        cx, cz = axis(y)
        for j in range(na):
            a = j * math.tau / na
            r = radius(y, a)
            V.append((cx + r * math.cos(a), y, cz + r * math.sin(a)))
    put(m, V, [(i * na + j, (i + 1) * na + j, (i + 1) * na + (j + 1) % na, i * na + (j + 1) % na) for i in range(ny) for j in range(na)], None, smooth)


def stones(m, n, x, y, z, big=(.2, 1.1)):
    for _ in range(n):
        s = min(big[1], big[0] / max(.08, R.random()) ** .7)
        X, Y = R.uniform(*x), R.uniform(*y)
        box(m, (s, s * R.uniform(.6, 1), s * R.uniform(.4, .8)), move(X, Y, (z(X, Y) if callable(z) else z) + s * .15) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.6, .6), 'X'), s * .1)


def suit(F, how=men.walking, lamp=60, turn=0.0, nod=-.12, **kw):
    """A person in a suit and the lamp of the helmet."""
    K.DETAIL[0] = 2
    how(F, **kw)
    K.DETAIL[0] = 1
    G = F @ spin(turn)
    o = G @ Vector((0, .26, 1.86))
    d = (G.to_3x3() @ Vector((0, 1, nod))).normalized()
    LAMP('SPOT', beam(o, d), lamp, (1, .93, .82), angle=1.0, size=.04)


def frost():
    rad = lambda y, a: 5.6 + 1.1 * N(3 * math.cos(a), y * .25, 3 * math.sin(a)) + .35 * N(8 * math.cos(a), y * .9, 8 * math.sin(a)) - (2.2 * max(0, -math.sin(a)) ** 3)
    shell_('frost', -6, 40, rad)
    for _ in range(9000):                  # needles stand in rows along the cracks the air comes through
        y, a = R.uniform(-3, 36), R.uniform(0, math.tau)
        k = N(2.2 * math.cos(a), y * .35, 2.2 * math.sin(a) + 9)
        if abs(k) > .12:
            continue
        r = rad(y, a)
        p = Vector((r * math.cos(a), y, r * math.sin(a)))
        d = Vector((-math.cos(a) + R.uniform(-.6, .6), R.uniform(-.6, .6), -math.sin(a) + R.uniform(-.6, .6))).normalized()
        L = R.uniform(.15, 1.0) * (1 - abs(k) / .13) + .06
        tube('needle', p - d * .05, p + d * L, .012 + L * .045, None, 5, .002, False)
    floor = lambda x, y: -rad(y, -math.pi / 2)
    suit(move(.6, 9.5, floor(0, 9.5) + .05) @ spin(.5), men.on_watch, 420, .35, .22)
    LAMP('AREA', beam((-1.5, 30, 1.5), (0, -1, -.1)), 900, (.62, .80, 1), size=3)
    LAMP('AREA', beam((2.5, -2, 3), (-.3, 1, -.2)), 130, (1, .84, .62), size=1.5)
    return (-1.3, 0, -1.9), (.6, 14, -.6), 66, -.15


def ribs():
    def rad(y, a):
        s = math.sin(a)
        r = 8.6 + 1.0 * N(2 * math.cos(a), y * .10, 2 * math.sin(a)) + .25 * N(9 * math.cos(a), y * .7, 9 * math.sin(a))
        z = r * s
        for h, w in ((-1.8, 1.7), (.6, 1.1), (2.8, .7)):       # the lava stood at three levels and left a bench at each
            if z < h:
                r -= w * math.exp(-((h - z) / 1.1) ** 2) * (abs(math.cos(a)) ** .5)
        return r - (3.2 * max(0, -s) ** 4) + .13 * N(16 * math.cos(a), y * 1.9, 16 * s) + .06 * N(34 * math.cos(a), y * 4.5, 34 * s)
    bend_ = lambda y: (5 * math.sin(y * .035), 0)
    shell_('dark_rock', -5, 95, rad, .45, 150, bend_)
    for _ in range(1500):
        y, a = R.uniform(0, 80), R.uniform(.5, 2.64)
        r = rad(y, a)
        x = bend_(y)[0] + r * math.cos(a)
        L = R.uniform(.2, 1.5) * R.random() ** .5
        tube('dark_rock', (x, y, r * math.sin(a) + .15), (x, y, r * math.sin(a) - L), .05 + L * .075, None, 7, .015, False)
    stones('dark_rock', 500, (-4.5, 4.5), (0, 80), -5.6, (.25, 1.3))
    for y in np.arange(5, 80, 5.5):        # small lamps along the bench: the way
        x = bend_(y)[0] - rad(y, math.pi + .24) + .9
        tube('slate', (x, y, -1.9), (x, y, -1.0), .025, None, 6)
        box('amber', (.09, .09, .12), move(x, y, -.98), .02)
        LAMP('POINT', move(x + .25, y, -.8), 120, (1, .55, .2), size=.05)
    y = 17.0
    suit(move(bend_(y)[0] - rad(y, math.pi + .22) + 1.0, y, -1.86) @ spin(-.10), men.walking, 900, -.15, .10, accent=('ochre', 'slate'))
    for y_ in (10, 24, 40, 58):
        LAMP('AREA', beam((bend_(y_)[0] + 2.0, y_, -3.5), (-.25, .25, 1)), 1500, (.72, .84, 1), size=1.5)
    return (1.8, -1.5, -.5), (-1.6, 22, .3), 70, .75


def sun():
    """A dome that has lost its middle. The Sun stands high: a patch of light creeps over the floor for two weeks."""
    n, k = 180, 90
    V = []
    top = 26.0
    f = lambda t: (17.5 * math.sin(t) ** .55 if t > .35 else 17.5 * math.sin(.35) ** .55 * t / .35)
    prof = [(9.4, 34), (9.2, 30), (8.4, 26.5), (9.6, 24.5), (13.5, 21), (16.4, 16), (17.6, 10), (17.4, 5), (16.0, 1.5), (13.5, .2), (0.0, 0.0)]
    rows = []
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        m = 9 if r1 else 26
        rows += [(r0 + (r1 - r0) * i / m, z0 + (z1 - z0) * i / m) for i in range(m)]
    for r, z in rows:
        for i in range(n):
            a = i * math.tau / n
            x, y = r * math.cos(a), r * math.sin(a)
            q = 1 + (.16 * N(x, y, z, .16) + .07 * N(x, y, z, .55)) * (1 if z > .1 else 0)
            V.append((x * q, y * q, z + (.5 * N(x, y, 4, .2) + .18 * N(x, y, 9, .8) if z < .3 else .7 * N(x, y, z, .3))))
    put('grey_rock', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n)], None, True)
    stones('grey_rock', 420, (-13, 13), (-13, 13), .1, (.25, 2.2))
    put('grey_rock', [(a * 60, b * 60, 34) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(9.4 * math.cos(q * math.tau / 40) * 1.02, 9.4 * math.sin(q * math.tau / 40) * 1.02, 34) for q in range(40)],
        [tuple([(q // 10 + 2) % 4, 4 + q, 4 + (q + 1) % 40]) for q in range(40)], None)
    rope_ = [(2.5, 3.0, 34), (2.5, 3.0, .3)]
    tube('hv', *rope_, .03, None, 8)
    for i in range(3):
        box(('ochre', 'army', 'rust')[i], (1.1, .8, .7), move(3.3 + i * .5, 3.6 + i * .9, .55) @ spin(i * .5), .06)
    suit(move(3.4, -4.2, .3) @ spin(.5), men.counting, 40)
    s = bpy.data.lights.new('sun', 'SUN')
    s.energy, s.angle = 7, .0093
    o = bpy.data.objects.new('sun', s)
    o.matrix_world = Vector((.10, -.02, 1)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(o)
    return (9.5, -11.0, 1.9), (-1.0, 3.0, 7.6), 96, 2.3


def burrow():
    way = lambda y: (.55 * math.sin(y * .7), .18 * math.sin(y * .9))
    pick = lambda c, s, y, k: .16 * N(5 * c, y * 1.6, 5 * s + k) + .08 * N(14 * c, y * 5, 14 * s + k)
    r1 = lambda y, a: 1.12 + pick(math.cos(a), math.sin(a), y, 0) + (.35 * math.exp(-((y - 6.4) / 1.4) ** 2)) - .22 * max(0, -math.sin(a)) ** 2
    # the fork: one way goes on, one turns aside; each wall leaves a hole where the other goes
    ny, na = 150, 90
    for k, (ax, y0, y1) in enumerate(((way, -2.0, 15.0), (lambda y: (way(6)[0] - (y - 6.0) * .95, .1 + (y - 6) * .22), 6.0, 12.0))):
        V, F = [], []
        for i in range(ny + 1):
            y = y0 + (y1 - y0) * i / ny
            cx, cz = ax(y)
            for j in range(na):
                a = j * math.tau / na
                r = r1(y, a) * (1 if k == 0 else .92)
                V.append((cx + r * math.cos(a), y, cz + r * math.sin(a)))
        for i in range(ny):
            y = y0 + (y1 - y0) * (i + .5) / ny
            for j in range(na):
                p = Vector(V[i * na + j])
                if k == 0 and 6.2 < y < 8.4 and p.x < way(y)[0] - .55 and abs(p.z - .2) < .8:
                    continue
                if k == 1 and math.hypot(p.x - way(p.y)[0], p.z - way(p.y)[1]) < 1.15:
                    continue
                F.append((i * na + j, (i + 1) * na + j, (i + 1) * na + (j + 1) % na, i * na + (j + 1) % na))
        put('grey_rock', V, F, None, False)
    for _ in range(420):                   # the vein: green, one follows it with the hands
        y = R.uniform(-1, 13)
        a = .5 + .5 * math.sin(y * .5) + R.gauss(0, .13)
        r = r1(y, a) - .02
        cx, cz = way(y)
        s = R.uniform(.04, .16)
        box('copper', (s, s * 1.6, s), move(cx + r * math.cos(a), y, cz + r * math.sin(a)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(0, 3), 'X'), s * .2)
    stones('grey_rock', 160, (-.7, .7), (-1, 13), lambda x, y: way(y)[1] - .92, (.04, .22))
    for name, y, a, dx in (('t_home', 3.4, math.pi - .12, 0), ('t_never', 6.0, math.pi - .55, 0)):
        cx, cz = way(y)
        r = r1(y, a) - .16
        p = Vector((cx + r * math.cos(a), y, cz + r * math.sin(a)))
        K.mark(name, wall(p, (-math.cos(a) * .9, -.55, -math.sin(a) * .5)))
    suit(move(way(6.6)[0] + .15, 6.6, -.90) @ spin(.12), men.walking, 420, .1, -.05, accent=('rust', 'slate'))
    LAMP('AREA', beam((.35, -.6, .55), (-.10, 1, -.12)), 75, (1, .90, .74), size=.10)
    LAMP('POINT', move(way(10.5)[0], 10.6, .3), 60, (1, .85, .6), size=.1)
    LAMP('POINT', move(way(7.6)[0] - 2.4, 8.0, .5), 30, (1, .60, .28), size=.1)
    return (.22, -.7, .32), (-.10, 6.5, -.05), 70, .5


def glass():
    """The blow of the crater melted the rock: it ran into the cracks and froze as glass."""
    for s in (-1, 1):
        for i in range(260):
            y, z = R.uniform(-2, 32), R.uniform(-1.5, 9)
            w = 1.25 + .35 * math.sin(y * .33) + z * .05
            F = move(s * (w + .9) + 1.6 * math.sin(y * .12), y, z) @ spin(math.pi / 2 + R.uniform(-.35, .35)) @ spin(R.uniform(-.25, .25), 'X') @ spin(R.uniform(-.5, .5), 'Y')
            box('black_glass', (R.uniform(1.6, 4.2), .9, R.uniform(1.4, 4.0)), F, .03)
    slab('black_glass', -6, 8, -4, 34, -2.1, -1.52, E4, .05)
    stones('black_glass', 260, (-1.6, 3.0), (0, 30), -1.5, (.06, .5))
    slab('black_glass', -8, 10, 31, 33, -3, 14, spin(.12), .1)
    suit(move(.9, 8.5, -1.5) @ spin(-.1), men.walking, 260, -.05, -.05, accent=('white', 'ochre'))
    for i in range(16):                   # a cord with lamps: the only way to tell the way from its reflections
        y = .6 + i * 1.9
        x = 1.6 * math.sin(y * .12) + 1.02 + .3 * math.sin(y * .33)
        tube('amber' if i % 4 == 0 else 'cold', (x, y, -.35), (x, y, -.22), .045, None, 12)
        LAMP('POINT', move(x - .12, y, -.28), 34, (1, .62, .3) if i % 4 == 0 else (.82, .91, 1), size=.045)
    hose('cable', [(1.6 * math.sin(y * .12) + 1.05 + .3 * math.sin(y * .33), y, -.24 + .05 * math.sin(y * 3.3)) for y in np.arange(-1, 31, .95)], .012, None, 6, 3)
    LAMP('POINT', move(3.6, 21, .6), 900, (1, .42, .10), size=.10)            # somebody else, behind the bend
    LAMP('AREA', beam((-.2, 15, 7.5), (0, -.3, -1)), 700, (.55, .75, 1), size=1.2)
    LAMP('AREA', beam((.2, -.8, 2.4), (.1, 1, -.25)), 160, (.8, .9, 1), size=.6)
    return (-.25, -.6, .25), (1.0, 9, .35), 68, .9


def comb():
    """Rooms and pillars in iron ore."""
    H, a, b = 6.4, 5.6, 6.0                # height, pillar, street
    for i in range(-5, 6):
        for j in range(0, 11):
            cx, cy = (i + .5) * (a + b) , 4 + j * (a + b)
            V, n = [], 40
            for k in range(13):
                z = H * k / 12
                w = a / 2 * (1 + .16 * (2 * k / 12 - 1) ** 2 * 1.6)
                for q in range(n):
                    t = q * math.tau / n
                    c, s = math.cos(t), math.sin(t)
                    r = w / max(abs(c), abs(s)) ** .8 * (1 + .09 * N(cx + 3 * c, cy + 3 * s, z, .6) + .04 * N(cx + 9 * c, cy + 9 * s, z * 3, .9))
                    V.append((cx + r * c, cy + r * s, z))
            put('iron', V, [(k * n + q, k * n + (q + 1) % n, (k + 1) * n + (q + 1) % n, (k + 1) * n + q) for k in range(12) for q in range(n)], None, True)
    nx, ny = 150, 260
    for z, up in ((0, 1), (H, -1)):
        V = [(-62 + 124 * i / nx, -6 + 130 * j / ny, z + (.22 if up > 0 else .45) * N(-62 + 124 * i / nx, -6 + 130 * j / ny, z, .5)) for j in range(ny + 1) for i in range(nx + 1)]
        F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
        put('iron', V, F if up > 0 else [f[::-1] for f in F], None, True)
    stones('iron', 700, (-14, 14), (0, 70), .1, (.10, .8))
    for i in range(-2, 3):                 # lamps on props, one in each crossing
        for j in range(0, 8):
            x, y = i * (a + b) + 2.3, 9.8 + j * (a + b)
            tube('ochre', (x, y, 0), (x, y, H), .12, None, 10)
            slab('warm', x - .5, x + .5, y - .06, y + .06, 4.4, 4.52, E4, .02)
            LAMP('AREA', move(x, y, 4.3), 420, (1, .88, .72), size=.8)
    digger(move(.4, 27, 0) @ spin(math.pi + .3), 'fe')
    LAMP('AREA', move(.4, 24, 5), 400, (.85, .92, 1), size=1)
    suit(move(-1.7, 9.6, .05) @ spin(-.25), men.on_watch, 120)
    return (1.6, -1.2, 1.75), (-1.2, 20, 2.5), 72, .7


def bubble():
    """Gas blew a ball in the lava. The wall is smooth as an egg."""
    n, k = 160, 80
    r = (17, 17, 13.5)
    V = [(r[0] * math.sin(math.pi * j / k) * math.cos(math.tau * i / n), r[1] * math.sin(math.pi * j / k) * math.sin(math.tau * i / n), r[2] * math.cos(math.pi * j / k)) for j in range(k + 1) for i in range(n)]
    put('smooth', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k) for i in range(n)], None, True)
    stones('dark_rock', 40, (-5, 5), (-5, 5), -13.3, (.15, .6))
    z = -12.9
    slab('grate', -8, 8, -5, 9, z - .12, z, E4, .03)
    K.SURF
    for i in range(70):                    # the store without an owner
        c, h = i % 14, i // 14
        x, y = -6.4 + (c % 7) * 2.05 + R.uniform(-.1, .1), 5.0 + (c // 7) * 1.7
        if h > 1 + (c * 5 % 4):
            continue
        box(('ochre', 'army', 'white', 'rust', 'slate')[(i * 7) % 5], (1.9, 1.5, 1.12), move(x, y, z + .57 + h * 1.14) @ spin(R.uniform(-.05, .05)), .07)
        slab('dark', x - .5, x + .5, y - .78, y - .74, z + .35 + h * 1.14, z + .75 + h * 1.14, E4, .01)
    lattice((-9.0, 2, z), (-9.0, 2, z + 7), .7, .5, 6, 'slate', 'slate', .06)
    tube('warm', (-9.0, 2, z + 7.0), (-9.0, 2, z + 7.4), .22, None, 16)
    LAMP('POINT', move(-8.4, 1.6, z + 7.2), 2600, (1, .80, .52), size=.22)
    suit(move(2.2, .4, z) @ spin(.35), men.on_watch, 160)
    suit(move(-3.6, 3.2, z) @ spin(1.9), men.walking, 30, accent=('army', 'slate'))
    return (6.5, -11.5, -8.4), (-1.6, 4, -7.0), 84, 1.7


def silent():
    rad = lambda y, a: 2.9 + .4 * N(3 * math.cos(a), y * .5, 3 * math.sin(a)) + .14 * N(9 * math.cos(a), y * 2, 9 * math.sin(a)) - .7 * max(0, -math.sin(a)) ** 3
    shell_('dark_rock', -8, 9, rad, .22)
    slab('metal', -3.4, 3.4, 7.0, 7.5, -3, 3.4, E4, .04)
    F = wall((0, 6.98, -.45), (0, -1, 0))
    for s in (-1, 1):                      # two leaves, welded: a bead of metal runs along every edge
        shell(F @ move(s * .86, 0, .03), cut(1.66, 3.1, .22), .10, 'slate', .02)
    P = [(0, -1.55), (0, 1.55)]
    for x in (-1.72, 0, 1.72):
        for i in range(70):
            y = -1.5 + 3.0 * i / 69
            tube('steel', (x + R.uniform(-.008, .008), y, .15), (x + R.uniform(-.008, .008), y + .03, .165), .032, F, 7)
    for i in range(11):                    # eleven tags
        x, y = -.62 + (i % 6) * .25 + (.12 if i > 5 else 0), .46 - (i // 6) * .30
        tube('steel', (x, y + .115, .13), (x, y + .115, .20), .012, F, 8)
        tube('brass', (x, y, .165), (x, y, .175), .082, F, 26)
    stones('dark_rock', 130, (-2.4, 2.4), (-2, 6.6), -2.05, (.06, .5))
    for i in range(5):                     # people leave their lamps here when a shift ends
        x = -1.5 + i * .62 + R.uniform(-.1, .1)
        tube('dark', (x, 6.2, -2.05), (x, 6.2, -1.93), .05, None, 14)
        tube('amber', (x, 6.2, -1.93), (x, 6.2, -1.86), .035, None, 14)
        LAMP('POINT', move(x, 6.05, -1.80), 9, (1, .60, .28), size=.03)
    suit(move(.95, 3.7, -2.08) @ spin(.12), men.on_watch, 60, .15, -.10)
    LAMP('AREA', beam((-1.6, -1.6, 1.6), (.35, 1, -.35)), 9, (.62, .78, 1), size=.8)
    LAMP('SPOT', beam((-.6, 2.2, 1.9), (.12, 1, -.38)), 120, (1, .90, .76), angle=.75, size=.05)
    return (-.9, -2.7, -.35), (.18, 7, -.5), 52, 1.9


def mirror():
    """Plates of ilmenite, taller than a man: the light of one lamp comes back from ten sides."""
    rad = lambda y, a: 9.5 + 1.2 * N(2 * math.cos(a), y * .15, 2 * math.sin(a)) - 4.6 * max(0, -math.sin(a)) ** 3
    shell_('sand', -8, 46, rad, .5)
    zf = lambda y: -rad(y, -math.pi / 2)
    for i in range(900):
        y, a = R.uniform(-4, 44), R.uniform(-1.25, math.pi + 1.25)
        r = rad(y, a) + .3
        p = Vector((r * math.cos(a), y, r * math.sin(a)))
        s = R.uniform(1.0, 3.4)
        d = Vector((-math.cos(a) + R.uniform(-.7, .7), R.uniform(-.7, .7), -math.sin(a) + R.uniform(-.7, .7))).normalized()
        c = p + d * s * .35
        if abs(c.x) < 2.2 + s and c.z < zf(y) + 4.6 + s * .4:          # the way stays free
            continue
        F = (Matrix.Translation(c) @ d.to_track_quat('Y', 'Z').to_matrix().to_4x4() @ spin(R.uniform(0, 3), 'Y'))
        prism('mirror', [(s * .62 * math.cos(q * math.pi / 3 + .52) * R.uniform(.85, 1.1), s * math.sin(q * math.pi / 3 + .52)) for q in range(6)], -s * .045, s * .045, F)
    for x, y, s, t in ((-3.0, 9, 2.6, .5), (3.4, 12, 3.0, -.5), (-3.6, 17, 3.4, .2), (4.4, 21, 3.4, .5), (-1.9, 24, 2.8, -.3), (1.4, 30, 3.6, .2)):
        F = move(x, y, zf(y) + s * .72) @ spin(t) @ spin(.12 * (1 if x > 0 else -1), 'Y')
        prism('mirror', [(s * .60 * math.cos(q * math.pi / 3 + .52), s * math.sin(q * math.pi / 3 + .52)) for q in range(6)], -.12, .12, F @ spin(math.pi / 2, 'X'))
    stones('mirror', 1500, (-4, 4), (-2, 40), lambda x, y: zf(y), (.06, .5))
    suit(move(.2, 11.0, zf(11) + .05) @ spin(.2), men.on_watch, 1100, .1, .16)
    for x, y, z, e, c, q in ((-2, 30, 5.0, 3400, (.62, .80, 1), 2.4), (3.0, 6, 5, 700, (1, .74, .46), 1.0), (3, 20, 5.5, 1300, (.70, .85, 1), 1.6), (-4.6, 13, 1.5, 900, (1, .62, .32), 1.0), (4.8, 15, 2.0, 1100, (.62, .80, 1), 1.0), (-5, 24, 3, 1500, (.62, .80, 1), 1.4)):
        LAMP('AREA', beam((x, y, z), (-x * .12, .15, -1)), e, c, size=q)
    for i in range(9):
        y = 3 + i * 4.2
        x = 2.0 * math.sin(i * 1.3)
        tube('amber', (x, y, zf(y) + .3), (x, y, zf(y) + .5), .06, None, 12)
        LAMP('POINT', move(x, y - .1, zf(y) + .8), 40, (1, .58, .25), size=.06)
    return (-.9, 0, zf(0) + 1.75), (.6, 12, zf(12) + 3.4), 80, .9


K.SURF['grate'] = ('#3b4146', .6, .4, 0, 0)
if '--old' not in _arg:
    exec(compile(open(os.path.join(ME, 'cave_bubble.py'), encoding='utf8').read(), 'cave_bubble.py', 'exec'), globals())
if VIEW in ('frost', 'ribs', 'sun', 'burrow', 'glass', 'comb', 'silent', 'mirror') and '--old' not in _arg:
    exec(compile(open(os.path.join(ME, 'cave_things.py'), encoding='utf8').read(), 'cave_things.py', 'exec'), globals())
if VIEW.startswith('short'):
    exec(compile(open(os.path.join(ME, 'cave_short.py'), encoding='utf8').read(), 'cave_short.py', 'exec'), globals())
eye, look, fov, ex = globals()[VIEW]() or (((14, -70, 22), (0, 0, -1.0), 30, 1.1) if VIEW == 'bubble_cut' else ((3.5, -40, 10.4), (0, 0, 1.75), 30, .7))
K.pour()
K.settle()
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[1].default_value = 0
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
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces, sc.cycles.glossy_bounces = (48 if FAST else 220), True, 8, 6
sc.render.resolution_x, sc.render.resolution_y = (1920, 1080) if VIEW in ('bubble', 'bubble_cut', 'bubble_low') else (1280, 720)
sc.render.resolution_percentage = 50 if FAST else 100
sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', ex
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 92
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
cam.angle, cam.clip_start, cam.clip_end = math.radians(fov), .05, 2000
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if VIEW == 'bubble_cut':
    cam.type, cam.ortho_scale = 'ORTHO', 62
    for x, y, z, e in ((-30, -60, 40, 9000), (40, -50, 10, 4500)):
        LAMP('AREA', beam((x, y, z), (-x, -y, -z)), e * 4, (1, .96, .90), size=14)
    from bpy_extras.object_utils import world_to_camera_view
    import json
    bpy.context.view_layer.update()
    P = {'wheel': (-4.6, -1.5, -1.0), 'mast': (0, 0, 9.0), 'leg': (-10.8, 0, 3.8), 'pad': (14.6, 0, 8.2), 'arm': (5.8, -4.9, 1.6), 'open': (6.55, -4.5, -3.2), 'tent': (6.3, 4.6, -3.6), 'sort': (2.9, -2.6, -9.9), 'up': (0, 0, 13.3), 'down': (-7.0, -1.0, -12.4), 'cable': (-9.6, 3.4, -4.4)}
    json.dump({k: [round(q, 4) for q in world_to_camera_view(sc, co, Vector(v))[:2]] for k, v in P.items()}, open(os.path.join(OUT, 'marks-bubble.json'), 'w'))
if VIEW.startswith('short'):
    cam.type, cam.ortho_scale = 'ORTHO', 18.6
sc.render.filepath = os.path.join(OUT, 'caves-%s.jpg' % VIEW)
bpy.ops.render.render(write_still=True)
print('SHOT', sc.render.filepath, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
