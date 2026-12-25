"""The series of five: the unit «Ток», the train that carries it, the mine at the end of its road, the base round the mine, the base and the station.

    blender -b --factory-startup -P series.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: unit (the box taken apart, by its own stages), units (the box at each of its stages), long (the long «Обоз» with its boxes lit), grow1 … grow4 (what the
train was made of, stage by stage), base, base1 … base4 (the district as a slab of ground with the mine hanging under it), link (the Moon, its belt, the station).
Names are written by label_series.py. The mine is series member three and has its own scripts (town.py).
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
_old = sys.argv[:]
sys.argv = _old[:_old.index('--') + 1] + [_arg[0], _arg[1], 'stages']
_s = open(os.path.join(ME, 'rudny.py'), encoding='utf8').read()
exec(compile(_s[:_s.index('# ---- together')], 'rudny.py', 'exec'), globals())
sys.argv = _old
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402

VIEW, FAST = _arg[2], '--fast' in _arg
R = random.Random(12)
K.SURF.update({'cell_a': ('#c9c2ae', .45, 0, 0, 0), 'burnt': ('#141210', .9, 0, 0, 0), 'land': ('#8f8b84', .95, 0, 0, 0), 'edge': ('#6d6863', .95, 0, 0, 0), 'planet_': ('#3a5f86', .8, 0, 0, 0)})
LAMP = G_['lamp']
beam = lambda o, n: wall(o, tuple(-c for c in n))
MARK = {}
TINT = {1: (.34, .055, .045), 2: (.17, .26, .12), 3: (.05, .20, .44), 4: (.72, .30, .02), 5: (.24, .11, .42), 6: (.85, .85, .82)}
KEEP = ('warm', 'cold', 'amber', 'cyan', 'pane', 'ember', 'burnt', 'inside', 'lit', 'visor', 'glass')

# ---- 1. the unit «Ток»: 0.28 x 0.28 and 0.55 deep. Two by two of them fill the bay of the «Вол», three by two the drawer of the «Обоз»

W, H, DP = .28, .28, .55


def cells(F, m='cell_a', skip=(), n=4, L=.36, r=.028):
    for i in range(n):
        for j in range(n):
            if (i, j) in skip:
                continue
            y, z = -.099 + i * .066, -.099 + j * .066
            tube(m, (0, y, z), (L, y, z), r, F, 28)
            tube('steel', (L, y, z), (L + .008, y, z), .012, F, 16)
            for x in (.05, L - .05):
                tube('dark', (x, y, z), (x + .012, y, z), r + .001, F, 28)


def case(F, L=.44, open_=False):
    t = .010
    for y in (-W / 2, W / 2 - t):
        slab('army', 0, L, y, y + t, -H / 2, H / 2, F, .004)
    for z in (-H / 2, H / 2 - t):
        if open_ and z > 0:
            continue
        slab('army', 0, L, -W / 2, W / 2, z, z + t, F, .004)
    slab('army', 0, t, -W / 2, W / 2, -H / 2, H / 2, F, .004)
    for y in (-W / 2, W / 2):                    # rails it slides on
        slab('army2', .02, L - .02, y - .010, y + .010, -.022, .022, F, .004)
    for x in np.arange(.05, L, .06):
        slab('army2', x, x + .020, -W / 2 + .02, W / 2 - .02, H / 2 - .001, H / 2 + .008, F, .003) if not open_ else None


def contacts(F):
    slab('dark', -.020, 0, -.10, .10, -.10, .10, F, .006)
    for y in (-.05, .05):
        slab('brass', -.075, -.018, y - .016, y + .016, -.05, .05, F, .005)
    tube('rubber', (-.022, 0, 0), (-.034, 0, 0), .112, F, 40)


def plate_(F):
    slab('metal', 0, .012, -.128, .128, -.128, .128, F, .004)
    for i in range(9):
        z = -.112 + i * .028
        tube('steel', (.012, -.12, z), (.012, .12, z), .0045, F, 8)


def mind(F):
    slab('board', 0, .008, -.125, .125, -.125, .125, F, .003)
    q = random.Random(3)
    for _ in range(46):
        y, z = q.uniform(-.11, .11), q.uniform(-.11, .11)
        if abs(y) < .035 and abs(z) < .045:
            continue
        a, b = q.uniform(.004, .016), q.uniform(.004, .016)
        slab(q.choice(('dark', 'slate', 'brass', 'steel')), .008, .008 + q.uniform(.003, .010), y - a, y + a, z - b, z + b, F, .001)
    slab('dark', .008, .020, -.030, .030, -.040, .040, F, .003)
    slab('cyan', .020, .021, -.022, .022, -.030, .030, F, .001)


def ring_(F, m='steel'):
    n = 40
    for i in range(n):
        a, b = i * math.tau / n, (i + 1) * math.tau / n
        tube(m, (0, .096 * math.cos(a), .096 * math.sin(a)), (0, .096 * math.cos(b), .096 * math.sin(b)), .008, F, 8)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        c = F @ spin(a, 'X')
        slab(m, -.010, .010, .092, .150, -.016, .016, c, .004)


def face(F, m='army', lamp='inside'):
    t = .030
    shell(F @ wall((0, 0, 0), (1, 0, 0)), cut(W + .012, H + .012, .035), t, m, .006)
    slab(lamp, t, t + .003, -.085, .085, .098, .110, F, .001)
    n = 40
    for i in range(n):
        a, b = i * math.tau / n, (i + 1) * math.tau / n
        tube('dark', (t + .002, .082 * math.cos(a), -.012 + .082 * math.sin(a)), (t + .002, .082 * math.cos(b), -.012 + .082 * math.sin(b)), .005, F, 8)


def lock_(F, m='ochre', turn=0.0):
    tube('dark', (-.05, 0, 0), (.055, 0, 0), .014, F, 20)
    n = 36
    for i in range(n):
        a, b = i * math.tau / n, (i + 1) * math.tau / n
        tube(m, (.055, .066 * math.cos(a), .066 * math.sin(a)), (.055, .066 * math.cos(b), .066 * math.sin(b)), .011, F, 12)
    for a in (turn, turn + math.pi):
        tube(m, (.055, 0, 0), (.055, .066 * math.cos(a), .066 * math.sin(a)), .009, F, 10)


def first(F):
    """The box of the first people: cells of their ship soldered in a tray of its skin; cables come out where they like."""
    q = random.Random(8)
    slab('hull', -.02, .50, -.21, .21, -.17, -.155, F, .004)
    for y, h in ((-.21, .10), (.195, .15)):
        slab('hull', -.02, .50, y, y + .015, -.17, -.17 + h, F, .004)
    slab('hull', -.02, -.005, -.21, .21, -.17, .02, F, .004)
    for i in range(5):
        for j in range(3):
            if (i, j) in ((4, 2), (1, 2)):
                continue
            y, z = -.155 + i * .076 + q.uniform(-.006, .006), -.115 + j * .072
            tube('rust' if (i + j) % 3 else 'hull', (.03 + q.uniform(-.02, .02), y, z), (.42 + q.uniform(-.03, .03), y, z), .034, F, 26)
            tube('steel', (.42, y, z), (.45, y, z), .012, F, 12)
    for i in range(7):
        a = F @ Vector((.45, -.155 + (i % 5) * .076, -.115 + (i % 3) * .072))
        b = F @ Vector((.62 + q.uniform(-.05, .1), q.uniform(-.25, .25), -.165))
        c = F @ Vector((.52, q.uniform(-.2, .2), .06 + q.uniform(-.05, .08)))
        hose(('cable', 'red_paint', 'dark')[i % 3], [a, a.lerp(c, .6) + Vector((0, 0, .03)), c, b.lerp(c, .3), b], .008, None, 8)
    for i in range(3):
        slab('cloth', .08 + i * .13, .11 + i * .13, -.205, .205, .062, .068, F, .002)


def unit():
    """Taken apart along its axis; the drawing goes from the wall of the truck to the hand."""
    stage(2)
    contacts(move(-1.18, 0, .62))
    case(move(-1.02, 0, .62), open_=False)
    stage(3)
    plate_(move(-.40, 0, .62))
    cells(move(-.27, 0, .62), skip=((3, 0), (1, 3)))
    stage(4)
    for i, j in ((3, 0), (1, 3)):                # two cells of another works: longer, of another colour
        y, z = -.099 + i * .066, -.099 + j * .066
        tube('ochre', (-.27, y, .62 + z), (.115, y, .62 + z), .027, None, 28)
        tube('dark', (.115, y, .62 + z), (.125, y, .62 + z), .012, None, 14)
    stage(5)
    mind(move(.30, 0, .62))
    stage(2)
    ring_(move(.50, 0, .62))
    stage(4)
    face(move(.72, 0, .62), 'hull')
    stage(2)
    lock_(move(1.03, 0, .608), turn=.6)
    stage(0)
    tube('white', (-1.45, 0, .62), (1.32, 0, .62), .0035, None, 8)
    stage(1)
    first(move(.42, -.62, .175) @ spin(.10))
    stage(0)
    slab('slate', -30, 30, -20, 20, -.05, 0, E4, .01)
    MARK.update({'contacts': (-1.24, -.02, .62), 'case': (-.80, -.14, .74), 'plate': (-.39, -.13, .66), 'cells': (-.10, -.127, .60), 'alien': (.06, -.127, .72), 'mind': (.31, -.13, .68), 'teeth': (.50, -.10, .52), 'face': (.755, -.14, .56), 'lock': (1.085, -.066, .60),
                 'first': (.60, -.80, .10), 'wires': (1.02, -.66, .06)})


def units():
    """One box at each of its stages, its lid and side open."""
    for i in range(5):
        F = move(-2.05 + i * 1.03, 0, .165) @ spin(-.62)
        if i == 0:
            stage(1)
            first(F @ move(-.24, 0, .01))
            continue
        stage(2)
        case(F @ move(-.26, 0, 0), open_=True)
        contacts(F @ move(-.26, 0, 0))
        if i == 1:
            cells(F @ move(-.22, 0, 0), 'army2', r=.031, L=.34)
        else:
            stage(3)
            plate_(F @ move(-.25, 0, 0))
            cells(F @ move(-.22, 0, 0), skip=((0, 3), (2, 3)) if i == 4 else ())
        if i >= 3:
            stage(5)
            mind(F @ move(.16, 0, 0))
        if i == 4:
            stage(4)
            for a, b in ((0, 3), (2, 3)):
                y, z = -.099 + a * .066, -.099 + b * .066
                tube('ochre', (-.22, y, z), (.15, y, z), .027, F, 28)
        stage(4 if i == 4 else 2)
        gap = .11 if i >= 3 else 0
        face(F @ move(.19 + gap, 0, 0), 'hull')
        stage(2)
        lock_(F @ move(.225 + gap, 0, -.012), turn=.3)
    stage(0)
    slab('slate', -30, 30, -20, 20, -.05, 0, E4, .01)


# ---- 2. the train

def oboz(g):
    """1 the platforms of the war, 2 the ore train, 3 the long one with a room, 4 the ore train as it is now, with shields and a foreign drum."""
    import haul as Hl
    if g == 3 or VIEW == 'long':
        Hl.train(E4, 2)
    else:
        T.train(E4, 2 if g == 2 else 3)
    K.STAGE[0] = 'road'                          # a piece of the ore road, eight metres wide
    for i in range(24):
        y = -31 + i * 1.75
        for j in range(4):
            slab('slab', -3.95 + j * 2.0, -2.0 + j * 2.0, y + .02, y + 1.72, -.24, 0, E4, .04)
    slab('land', -6.2, 6.0, -31.4, 11.4, -1.5, -.24, E4, .10)
    hose('land', [(-5.4, y, -.1 + .1 * math.sin(y)) for y in range(-31, 12, 3)], .55, None, 12, 4)
    for y in (-27, -15, -3, 9):
        tube('slate', (5.0, y, -.3), (5.0, y, 1.1), .04, None, 8)
        box('amber', (.10, .10, .14), move(5.0, y, 1.15), .02)


# ---- 4. the district

REGION = json.load(open(os.path.join(FOLDER, 'mvp-region.json'), encoding='utf8'))
NODES = {n['id']: n for n in REGION['nodes']}
WHEN = {'settlement': 1, 'prison': 1, 'icework': 1, 'outpost': 2, 'smelter': 2, 'garrison': 2, 'works': 2, 'hub': 3, 'farm': 3, 'camp': 4, 'raiders': 4}
ROAD = {'r4': 2, 'r5': 2, 'r6': 2, 'r9': 2, 'r10': 2, 'r0': 3, 'r1': 3, 'r2': 3, 'r3': 3, 'r7': 3, 'r8': 3, 'r11': 4, 'r12': 4, 'r13': 4}
TRAIL = (((0, 0), (-2250, 1250), (-5200, 2700)), ((0, 0), (4900, 500)), ((0, 0), (-1700, 3000), (-3008, 5816)))
U = .01                                  # one unit of the scene is a hundred metres
BX = (-6400, 6100, -1400, 7700)


def relief(x, z):
    """The ground, metres. Craters stand by the seed, flat where people have built and along the roads."""
    h = 130 * noise.noise(Vector((x * .00035, z * .00035, 2))) + 45 * noise.noise(Vector((x * .0011, z * .0011, 5))) + 16 * noise.noise(Vector((x * .004, z * .004, 9)))
    for cx, cz, r, d in CRATERS:
        q = math.hypot(x - cx, z - cz) / r
        if q < 1.6:
            h += d * ((q * q - 1) * .9 if q < 1 else .32 * math.exp(-((q - 1) / .22) ** 2)) if q < 1 else d * .32 * math.exp(-((q - 1) / .22) ** 2)
    return h


_q = random.Random(41)
CRATERS = [(-4300, 6900, 700, 150), (1500, 950, 620, 130), (-3600, 300, 800, 160), (3700, 2500, 520, 110), (-800, 5000, 420, 90), (5300, 5600, 600, 130), (-5600, 4600, 480, 100), (1700, 6600, 520, 110), (3400, -600, 650, 130)] + [(
    _q.uniform(-6300, 6000), _q.uniform(-1300, 7600), _q.uniform(70, 260), 0) for _ in range(120)]
CRATERS = [(a, b, r, d or r * .22) for a, b, r, d in CRATERS]


def district(g):
    x0, x1, z0, z1 = BX
    nx, nz = 420, 306
    pts = [(n['pos'][0], n['pos'][1], 520) for n in NODES.values()]
    seg = []
    for r in REGION['roads']:
        p = [tuple(q) for q in r['pts']]
        seg += list(zip(p, p[1:]))
    seg = np.array([(a[0], a[1], b[0], b[1]) for a, b in seg], float)
    X, Z = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1))
    Hh = np.array([[relief(X[j, i], Z[j, i]) for i in range(nx + 1)] for j in range(nz + 1)])
    d = np.full(X.shape, 1e9)
    for ax, az, bx, bz in seg:
        dx, dz = bx - ax, bz - az
        t = np.clip(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(X - ax - t * dx, Z - az - t * dz))
    flat = np.clip((d - 90) / 330, 0, 1)
    for cx, cz, r in pts:
        flat = np.minimum(flat, np.clip((np.hypot(X - cx, Z - cz) - r * .62) / (r * .7), 0, 1))
    Hh = Hh * (flat ** 1.5 * .94 + .06)
    stage(0)
    V = [(X[j, i] * U, -Z[j, i] * U, Hh[j, i] * U) for j in range(nz + 1) for i in range(nx + 1)]
    put('land', V, [((j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1, j * (nx + 1) + i) for j in range(nz) for i in range(nx)], None, True)
    base = -7.0
    for idx, rev in (([(nz, i) for i in range(nx + 1)], 0), ([(j, nx) for j in range(nz + 1)], 1), ([(0, i) for i in range(nx + 1)], 1), ([(j, 0) for j in range(nz + 1)], 0)):
        k = len(idx)
        V = [(X[j, i] * U, -Z[j, i] * U, base) for j, i in idx] + [(X[j, i] * U, -Z[j, i] * U, Hh[j, i] * U) for j, i in idx]
        F = [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]
        put('edge', V, [f[::-1] for f in F] if rev else F, None, False)

    def hgt(x, z):
        i, j = min(nx, max(0, int(round((x - x0) / (x1 - x0) * nx)))), min(nz, max(0, int(round((z - z0) / (z1 - z0) * nz))))
        return Hh[j, i]

    def way(P, wide, m, dash=False):
        n = 0
        for (ax, az), (bx, bz) in zip(P, P[1:]):
            L = math.hypot(bx - ax, bz - az)
            k = max(1, int(L / 60))
            for i in range(k):
                if dash and i % 3 == 2:
                    continue
                a, b = (ax + (bx - ax) * i / k, az + (bz - az) * i / k), (ax + (bx - ax) * (i + 1.04) / k, az + (bz - az) * (i + 1.04) / k)
                nx_, nz_ = -(b[1] - a[1]), b[0] - a[0]
                q = math.hypot(nx_, nz_) or 1
                nx_, nz_ = nx_ / q * wide / 2, nz_ / q * wide / 2
                ha, hb = max(hgt(*a), hgt(a[0] + nx_, a[1] + nz_), hgt(a[0] - nx_, a[1] - nz_)) + 9, max(hgt(*b), hgt(b[0] + nx_, b[1] + nz_), hgt(b[0] - nx_, b[1] - nz_)) + 9
                P4 = [(a[0] + nx_, a[1] + nz_, ha), (a[0] - nx_, a[1] - nz_, ha), (b[0] - nx_, b[1] - nz_, hb), (b[0] + nx_, b[1] + nz_, hb)]
                V = [(p[0] * U, -p[1] * U, p[2] * U) for p in P4] + [(p[0] * U, -p[1] * U, p[2] * U - .22) for p in P4]
                put(m, V, [(0, 1, 2, 3), (1, 0, 4, 5), (2, 1, 5, 6), (3, 2, 6, 7), (0, 3, 7, 4)], None, False)
    stage(1)
    for t in TRAIL:
        way(t, 46, 'steel', True)
    for r in REGION['roads']:
        st = ROAD[r['id']]
        if st > g:
            continue
        stage(st)
        p = [tuple(q) for q in r['pts']]
        if r['a'] in NODES:
            p[0] = tuple(NODES[r['a']]['pos'])
        if r['b'] in NODES:
            p[-1] = tuple(NODES[r['b']]['pos'])
        way(p, {'main': 150, 'side': 112, 'track': 60}[r['class']], 'steel', r['class'] == 'track')
    for k, n in NODES.items():
        if WHEN[k] <= g:
            stage(WHEN[k])
            x, z = n['pos']
            SIGN[k](move(x * U, -z * U, hgt(x, z) * U + .04) @ Matrix.Scale(1.55, 4))
            MARK[k] = (x * U, -z * U, hgt(x, z) * U + 2.4)
    if g >= 1:
        under(move(NODES['outpost']['pos'][0] * U, -NODES['outpost']['pos'][1] * U, -.2), g)
    for a, b in (('r5', 'm_r5'), ('r1', 'm_r1'), ('r2', 'm_r2')):
        p = next(r for r in REGION['roads'] if r['id'] == a)['pts']
        q = p[len(p) // 2]
        MARK[b] = (q[0] * U, -q[1] * U, hgt(*q) * U + .2)


# the places as signs: ten times larger than they are, each in the form of its work

def s_kupol(F):
    n = 40
    for r, z in ((3.0, 0),):
        rows = [(r * math.cos(a), r * math.sin(a) * .72) for a in np.linspace(0, math.pi / 2, 10)]
        V = [(q * math.cos(i * math.tau / n), q * math.sin(i * math.tau / n), h) for q, h in rows for i in range(n)]
        put('hull', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(9) for i in range(n)], F, True)
    for i in range(12):
        a = i * math.tau / 12
        hose('steel', [F @ Vector((3.05 * math.cos(t) * math.cos(a), 3.05 * math.cos(t) * math.sin(a), 3.05 * math.sin(t) * .72)) for t in np.linspace(0, math.pi / 2 - .03, 6)], .06, None, 6, 3)
    if True:
        keep = K.STAGE[0]
        if 3 <= GB:
            stage(3)
            for i in range(3):                    # the port: three pads and the works around them
                x = 4.6 + i * 2.5
                tube('cast', (x, 2.2 - i * 1.4, 0), (x, 2.2 - i * 1.4, .28), 1.1, F, 40)
                tube('steel', (x + .9, 3.2 - i * 1.4, 0), (x + .9, 3.2 - i * 1.4, 1.5), .06, F, 8)
            boat(F @ move(4.6, 2.2, .3))
        stage(keep)


def boat(F):
    loft('white', [[(q * math.cos(a) * .5, y, .55 + q * math.sin(a) * .36) for a in np.linspace(0, math.tau, 18)[:-1]] for y, q in ((-1.1, .5), (-.7, 1), (.4, 1), (.9, .7), (1.2, .2))], F, True, True, True)
    for s in (-1, 1):
        slab('ochre', s * .5 - .05, s * .9, -.7, .1, .35, .45, F, .02)
        tube('slate', (s * .4, -.5, .4), (s * .55, -.6, 0), .04, F, 6)
        tube('slate', (s * .4, .5, .4), (s * .55, .6, 0), .04, F, 6)


def s_prison(F):
    for a, b, c, d in ((-2, 2, 1.8, 2), (-2, 2, -2, -1.8), (-2, -1.8, -2, 2), (1.8, 2, -2, 2)):
        slab('cast', a, b, c, d, 0, 1.0, F, .04)
    for x in (-2, 2):
        for y in (-2, 2):
            tube('cast', (x, y, 0), (x, y, 1.7), .32, F, 14)
    slab('hull', -1.0, 1.0, -.7, .7, 0, .7, F, .08)
    lattice(F @ Vector((0, .2, .7)), F @ Vector((0, .2, 2.7)), .35, .2, 4, 'hull', 'steel', .05)


def s_ice(F):
    for i in range(3):
        tube('hull', (-1.6 + i * 1.5, .9, 0), (-1.6 + i * 1.5, .9, 1.5), .62, F, 28)
        tube('hull', (-1.6 + i * 1.5, .9, 1.5), (-1.6 + i * 1.5, .9, 1.8), .62, F, 28, .2)
    slab('hull', -2.1, 2.2, -.9, .1, 0, 1.1, F, .08)
    n = 28
    V = [(3.9 + q * math.cos(i * math.tau / n), -.2 + q * math.sin(i * math.tau / n), h) for q, h in ((1.5, .06), (1.1, -.25), (.7, -.5), (.01, -.5)) for i in range(n)]
    put('white', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)], F, False)


def s_mine(F):
    lattice(F @ Vector((0, 0, 0)), F @ Vector((0, 0, 4.4)), .55, .32, 7, 'army', 'army2', .06)
    tube('army', F @ Vector((-.05, 0, 4.9)), F @ Vector((.05, 0, 4.9)), .5, None, 28)
    for p in ((1.9, .1), ):
        tube('army', F @ Vector((p[0], 0, 0)), F @ Vector((.2, 0, 4.4)), .07, None, 8)
    slab('army', 1.0, 2.6, -.8, .8, 0, 1.0, F, .1)
    slab('army2', -2.4, -.9, -1.6, .2, 0, .7, F, .08)
    for i in range(3):
        tube('army', (-2.6, .9 + i * .8, 0), (-2.6, .9 + i * .8, 1.0), .36, F, 20)


def s_gorn(F):
    slab('army', -2.4, 1.6, -1.2, 1.2, 0, 1.5, F, .1)
    for i in range(3):
        slab('army2', -2.2 + i * 1.3, -1.2 + i * 1.3, -1.0, 1.0, 1.5, 2.1, F, .1)
        slab('ember', -2.0 + i * 1.3, -1.4 + i * 1.3, -1.23, -1.21, .4, .9, F, .01)
    tube('army', (2.6, 0, 0), (2.6, 0, 1.3), .9, F, 28)
    n = 24
    V = [(0, 3.0, 1.1)] + [(1.7 * math.cos(i * math.tau / n), 3.0 + 1.1 * math.sin(i * math.tau / n), 0) for i in range(n)]
    put('burnt', [tuple(v) for v in V], [(0, i + 1, (i + 1) % n + 1) for i in range(n)], F, False)


def s_sever(F):
    slab('army', -2.6, 2.6, -1.4, 1.4, 0, 1.2, F, .08)
    for i in range(5):
        x = -2.5 + i * 1.02
        prism('army2', [(0, 1.2), (.95, 1.2), (.95, 1.3), (0, 1.9)], -1.3, 1.3, F @ move(x, 0, 0) @ spin(math.pi / 2, 'X'))


def s_kordon(F):
    n = 6
    P = [(2.1 * math.cos(i * math.tau / n), 2.1 * math.sin(i * math.tau / n)) for i in range(n)]
    for i in range(n):
        a, b = Vector((*P[i], 0)), Vector((*P[(i + 1) % n], 0))
        tube('army', F @ a, F @ (a + Vector((0, 0, 1.5))), .26, None, 10)
        m = (a + b) / 2
        slab('army', -1.0, 1.0, -.12, .12, 0, .9, F @ move(m.x, m.y, 0) @ spin(math.atan2(b.y - a.y, b.x - a.x)), .04)
    slab('army2', -.7, .7, -.7, .7, 0, 1.2, F, .1)
    lattice(F @ Vector((0, 0, 1.2)), F @ Vector((0, 0, 3.8)), .26, .12, 6, 'army', 'army2', .045)


def s_hub(F):
    for i in range(3):
        slab('white', -2.8, 2.8, -1.9 + i * 1.4, -.9 + i * 1.4, 0, 1.0, F, .08)
        for j in range(5):
            slab('ochre', -2.5 + j * 1.05, -1.8 + j * 1.05, -1.93 + i * 1.4, -1.90 + i * 1.4, .15, .75, F, .01)
    slab('ochre', -3.1, 3.1, -.1, .1, 2.0, 2.2, F, .03)
    for x in (-3.0, 3.0):
        tube('ochre', (x, 0, 0), (x, 0, 2.1), .10, F, 10)


def s_farm(F):
    for i in range(4):
        x = -2.4 + i * 1.6
        n = 18
        V = [(x + .68 * math.cos(a), y, .72 * math.sin(a)) for y in (-1.8, 1.8) for a in np.linspace(0, math.pi, n)]
        put('white', V, [(j, j + 1, n + j + 1, n + j) for j in range(n - 1)] + [tuple(range(n)), tuple(range(n, 2 * n))[::-1]], F, True)
        slab('inside', x - .12, x + .12, -1.6, 1.6, .69, .74, F, .02)


def s_camp(F):
    for i in range(7):
        a = i * math.tau / 7
        c = F @ move(1.5 * math.cos(a), 1.5 * math.sin(a), 0)
        tube('ochre', (0, 0, 0), (0, 0, .9), .55, c, 5, .05)
    lattice(F @ Vector((0, 0, 0)), F @ Vector((0, 0, 2.6)), .2, .1, 5, 'ochre', 'steel', .035)


def s_rust(F):
    slab('rust', -1.6, 1.2, -.6, .6, 0, .9, F @ spin(.3), .06)
    slab('ochre', -.6, 1.9, .7, 1.7, 0, .7, F @ spin(-.4), .06)
    prism('rust', [(-1.2, 0), (1.4, 0), (.6, 1.9)], -.06, .06, F @ move(.2, -1.1, 0) @ spin(math.pi / 2, 'X'))
    slab('ember', .3, .5, -.63, -.61, .3, .5, F @ spin(.3), .01)


SIGN = dict(settlement=s_kupol, prison=s_prison, icework=s_ice, outpost=s_mine, smelter=s_gorn, works=s_sever, garrison=s_kordon, hub=s_hub, farm=s_farm, camp=s_camp, raiders=s_rust)


def under(F, g):
    """The mine hangs under the slab as it was drawn on its own sheet: the town, the shaft, the caves. Its depth is drawn ten times larger, like the signs."""
    import town_data as D
    k = .105
    G = F @ move(0, 0, -25.5) @ Matrix.Scale(k, 4) @ move(-D.SHAFT[0], -D.SHAFT[1], 0)       # it hangs below the slab, on a shaft that is drawn too long
    n = 40

    def ball(c, r, st):
        stage(st)
        V = []
        for j in range(21):
            t = math.pi * j / 20
            for i in range(n):
                a = i * math.tau / n
                p = Vector((r[0] * math.sin(t) * math.cos(a), r[1] * math.sin(t) * math.sin(a), r[2] * math.cos(t)))
                p *= 1 + .16 * noise.noise(Vector((c[0] + p.x, c[1] + p.y, c[2] + p.z)) * .09)
                V.append((c[0] + p.x, c[1] + p.y, c[2] + p.z))
        put('basalt_', V, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(20) for i in range(n)], G, True)
    tr = {1: 1, 2: 2, 3: 5, 4: 3, 5: 4}          # the colours of the town's own five stages
    stage(1)
    V, na, nx = [], 40, 60
    for i in range(nx + 1):
        x = D.X0 + (D.X1 - D.X0) * i / nx
        w, zt, zb = D.WIDE / 2 * D.girth(x), D.top(x), D.low(x)
        V += [(x, D.YC + w * math.cos(j * math.tau / na), (zt + zb) / 2 + (zt - zb) / 2 * math.sin(j * math.tau / na)) for j in range(na)]
    put('basalt_', V, [(i * na + j, (i + 1) * na + j, (i + 1) * na + (j + 1) % na, i * na + (j + 1) % na) for i in range(nx) for j in range(na)] + [tuple(range(na)), tuple(range(nx * na, nx * na + na))[::-1]], G, True)
    if g >= 2:
        stage(2)
        tube('basalt_', (D.SHAFT[0], D.SHAFT[1], 190), (D.SHAFT[0], D.SHAFT[1], -262), 4.2, G, 24)
    else:                                        # the first people had only the hole
        tube('basalt_', (D.HOLE[0], D.YC, 190), (D.HOLE[0], D.YC, -15), 7, G, 24)
    late = {5: 4, 4: 3, 3: 3, 2: 2, 1: 1}
    for key, st, c, r, *_ in D.CAVES:
        if late[st] <= g:
            ball(c, r if key != 'comb' else (r[0], r[1], 6), tr[st])
    for st, r, pts in D.WAYS:
        if late[st] <= g:
            stage(tr[st])
            for a, b in zip(pts, pts[1:]):
                tube('basalt_', a, b, max(r, 2.2), G, 10)
    MARK['mine_town'] = tuple(G @ Vector((60, 25, -30)))
    MARK['mine_deep'] = tuple(G @ Vector((92, 30, -232)))


K.SURF['basalt_'] = ('#57534f', .93, 0, 0, 0)

# ---- 5. the Moon, its belt and the station. One unit is ten kilometres.


def link(g=4):
    r = 30.0
    n, k = 260, 130
    q = random.Random(5)
    cr = []
    for i in range(420):
        a, b = q.uniform(0, math.tau), math.acos(q.uniform(-1, 1))
        s = .012 + .10 * q.random() ** 5
        cr.append((Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b))), s))
    C = np.array([tuple(c[0]) for c in cr])
    Sz = np.array([c[1] for c in cr])
    V = []
    for j in range(k + 1):
        t = math.pi * j / k
        for i in range(n):
            a = i * math.tau / n
            d = Vector((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
            h = .22 * noise.noise(d * 3) + .10 * noise.noise(d * 9)
            ang = np.arccos(np.clip(C @ np.array(tuple(d)), -1, 1)) / Sz
            for m in np.nonzero(ang < 1.5)[0]:
                u = ang[m]
                h += Sz[m] * 9 * ((u * u - 1) * .55 if u < 1 else .18 * math.exp(-((u - 1) / .2) ** 2))
            V.append(tuple(d * (r + h)))
    stage(0)
    put('land', V, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(k) for i in range(n)], None, True)
    for _ in range(9000):                        # the belt: ice and stone between 560 and 660 kilometres from the middle
        a, rr = q.uniform(0, math.tau), q.uniform(56, 66)
        s = .05 + .32 * q.random() ** 7
        z = q.gauss(0, .5)
        box(q.choice(('land', 'edge', 'white')), (s, s * q.uniform(.6, 1), s * q.uniform(.5, .9)), move(rr * math.cos(a), rr * math.sin(a), z) @ spin(q.uniform(0, 3)) @ spin(q.uniform(0, 3), 'X'), s * .2)
    A = math.radians(-64)                        # where the station is on its ring: right over the base, before the reader
    base = Vector((math.cos(A) * .97, math.sin(A) * .97, .24)).normalized()
    stage(1)
    b = base * r
    for i in range(10):
        if g < 3 or (g == 3 and not 2 <= i <= 7):
            continue
        a = A + (i - 4.5) * .088
        c = Vector((61 * math.cos(a), 61 * math.sin(a), 0))
        stage(3 if 2 <= i <= 7 else 4)
        for z, s in ((-3.4, 1.35), (0, 1.8), (3.4, 1.35)):     # a bundle: three islands on one cable
            tube('white', c + Vector((0, 0, z - .16 * s)), c + Vector((0, 0, z + .16 * s)), s, None, 30)
            tube('ochre', c + Vector((0, 0, z + .16 * s)), c + Vector((0, 0, z + .30 * s)), s * .62, None, 30, s * .3)
        tube('steel', c + Vector((0, 0, -5.0)), c + Vector((0, 0, 5.0)), .09, None, 8)
    MARK.update({'station': (61 * math.cos(A), 61 * math.sin(A), 4.6), 'base': tuple(b * 1.02), 'belt': (61 * math.cos(A + .75), 61 * math.sin(A + .75), 0), 'moon': tuple(Vector((math.cos(A - .5), math.sin(A - .5), .45)).normalized() * r), 'ice': (61 * math.cos(A - .62), 61 * math.sin(A - .62), 0)})
    stage(2)
    tube('steel', b * .995, b * 1.03, .9, None, 30)
    A_ = A + .044                                # the bundle to the right of the middle: the boats go to it
    s = Vector((61 * math.cos(A_), 61 * math.sin(A_), 0))
    MARK['station'] = (s.x, s.y, 4.4)

    def arc_(a, b_, lift, m, rad, st, dash=0):
        K.STAGE[0] = st
        up = ((a + b_) / 2).normalized()
        P = [a.lerp(b_, i / 60) + (Vector((0, 0, 1)) * lift) * math.sin(math.pi * i / 60) for i in range(61)]
        for i in range(60):
            if not dash or i % (dash + 1) < dash:
                tube(m, P[i], P[i + 1], rad, None, 12)
        e = (P[-1] - P[-3]).normalized()
        tube(m, P[-1], P[-1] + e * rad * 7, rad * 2.6, None, 16, .02)
        return P[30]
    far_ = Vector((61 * math.cos(A) + 46, 61 * math.sin(A) - 6, 26))
    if g == 1:                                   # they came down once and did not go up again
        arc_(b * 1.04 + Vector((-46, -10, 34)), b * 1.04, 10, 'steel', .42, 1)
    elif g == 2:                                 # boats carry the ore of the war away
        arc_(b * 1.04, far_ + Vector((0, 0, -4)), -6, 'steel', .42, 2)
    elif g == 3:                                 # a port; metal instead of ore; the first islands begin to take ice from the belt
        arc_(b * 1.04, far_ + Vector((0, 0, -8)), -6, 'steel', .36, 3)
        arc_(b * 1.04, s + Vector((0, 0, -5.4)), -3.0, 'steel', .22, 3)
        arc_(s + Vector((3.5, 0, 1)), far_, 6, 'steel', .45, 3)
    else:
        MARK['up'] = tuple(arc_(b * 1.04, s + Vector((0, 0, -5.4)), -3.0, 'steel', .30, 'f_up'))
        MARK['down'] = tuple(arc_(s + Vector((1.9, 0, 4.4)), b * 1.04 + Vector((1.2, 0, .8)), 5.0, 'steel', .16, 'f_down'))
        MARK['water'] = tuple(arc_(s + Vector((3.5, 0, 1)), far_, 6, 'steel', .95, 'f_water'))
        MARK['metal'] = tuple(arc_(b * 1.05 + Vector((2, 0, 1)), far_ + Vector((-2, 0, -8)), -6, 'steel', .26, 'f_metal'))
    MARK['gate'] = tuple(far_)


# ---- together

GB = int(VIEW[4]) if VIEW.startswith('base') and len(VIEW) == 5 else 4
if VIEW == 'unit':
    K.DETAIL[0] = 2
    unit()
elif VIEW == 'units':
    K.DETAIL[0] = 2
    units()
elif VIEW == 'long' or VIEW.startswith('grow'):
    K.DETAIL[0] = 1
    oboz(3 if VIEW == 'long' else int(VIEW[4]))
elif VIEW.startswith('base'):
    K.DETAIL[0] = 1
    district(GB)
elif VIEW.startswith('link'):
    K.DETAIL[0] = 1
    link(int(VIEW[4]) if len(VIEW) == 5 else 4)
K.pour()
K.settle()
TRAIN = VIEW == 'long' or VIEW.startswith('grow')
if TRAIN:
    g = 5 if VIEW == 'long' else int(VIEW[4])
    show = ('road',) + {1: (2,), 2: (0, 2, 3), 3: (0, 2, 3), 4: (0, 1, 2, 3, 4), 5: (0, 1, 2, 3, 4)}[g]
    for st, obs in K.TAKEN.items():
        for o in obs:
            o.hide_render = st not in show
    for o in bpy.data.objects:
        if o.name.startswith('ink') and g < 5:
            o.hide_render = True
for st, c in TINT.items():
    m = bpy.data.materials.new('st%d' % st)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (*c, 1), .62
    for o in K.TAKEN.get(st, ()):
        if o.data.materials[0].name.startswith(KEEP):
            continue
        o.data.materials.clear()
        o.data.materials.append(m)
for k, c in {'up': (.95, .55, .12), 'down': (.20, .62, .95), 'water': (.12, .50, .95), 'metal': (.75, .72, .68)}.items():
    m = K.solid('f ' + k, c, .9)
    for o in K.TAKEN.get('f_' + k, ()):
        o.data.materials.clear()
        o.data.materials.append(m)
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.66, .74, .90, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', {'unit': .5, 'units': .5, 'link': .06}.get(VIEW if not VIEW.startswith('link') else 'link', .55)
w.node_tree.links.new(lp.outputs['Is Diffuse Ray'], mul.inputs[0])
w.node_tree.links.new(mul.outputs['Value'], bg.inputs[1])
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = {'link': 4.2, 'unit': 1.8, 'units': 1.8}.get(VIEW if not VIEW.startswith('link') else 'link', 3.2), .03, (1, .965, .92)
so = bpy.data.objects.new('sun', sun)
v = {'link': (-.75, -.75, .42), 'unit': (-.4, -.8, 1), 'units': (-.4, -.8, 1)}.get(VIEW if not VIEW.startswith('link') else 'link', (-.55, -.45, .62) if not VIEW.startswith(('long', 'grow')) else (.6, .35, .75))
so.matrix_world = Vector(v).to_track_quat('Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(so)
if VIEW.startswith('base'):                       # the mine under the slab has to be seen: a second, weaker light from the reader
    q = bpy.data.lights.new('fill', 'SUN')
    q.energy, q.angle = 1.5, .3
    o = bpy.data.objects.new('fill', q)
    o.matrix_world = Vector((-.15, -1, .10)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(o)
if VIEW in ('unit', 'units'):
    LAMP('AREA', beam((.4, -2.2, 2.2), (-.1, .8, -.7)), 60, (1, .95, .88), size=2.0)
    LAMP('AREA', beam((2.2, .8, 1.4), (-1, -.4, -.4)), 26, (.75, .86, 1), size=1.2)
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        for q in pr.devices:
            q.use = q.type == kind
        sc.cycles.device = 'GPU'
        break
    except TypeError:
        continue
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = (40 if FAST else 170), True, 5
RES = {'unit': (1920, 860), 'units': (1920, 430), 'long': (1920, 860), 'link': (1920, 1080)}
rx, ry = RES.get(VIEW, (1920, 1080))
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = rx, ry, 60 if FAST else 100
sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 91
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
VIEWS = {'unit': ((-1.0, -4.2, 2.3), (-.02, -.05, .40), 2.72, .45), 'units': ((0, -4.4, 2.6), (.02, 0, .14), 5.0, .5), 'long': ((13, 10.5, 7.5), (0, -6.0, 1.25), 21.5, .35), 'grow': ((13, 10.5, 7.5), (0, -7.6, .9), 27.5, .35), 'link': ((38, -176, 40), (17, -30, 4), 118, .5)}
if VIEW.startswith('base'):
    eye, look, ortho, ex = (-34, -196, 92), (3, -33, -16.5), 184, .35
else:
    eye, look, ortho, ex = VIEWS['link' if VIEW.startswith('link') else 'grow' if VIEW.startswith('grow') else VIEW]
cam.clip_start, cam.clip_end = .05, 100000
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
cam.type, cam.ortho_scale = 'ORTHO', ortho
sc.view_settings.exposure = ex
if VIEW.startswith('link'):
    q = random.Random(2)
    d = (Vector(look) - Vector(eye)).normalized()
    rt = d.cross(Vector((0, 0, 1))).normalized()
    up = rt.cross(d)
    for _ in range(900):                          # stars behind it all
        p = Vector(look) + d * 200 + rt * q.uniform(-70, 70) + up * q.uniform(-40, 40)
        s = .03 + .09 * q.random() ** 6
        box('cold', (s, s, s), Matrix.Translation(p), s * .2)
    K.pour()
sc.render.filepath = os.path.join(OUT, 'series-%s.jpg' % VIEW)
bpy.context.view_layer.update()
json.dump({k: [round(q, 4) for q in world_to_camera_view(sc, co, Vector(p))] for k, p in MARK.items()}, open(os.path.join(OUT, 'marks-series-%s.json' % VIEW), 'w'))
bpy.ops.render.render(write_still=True)
print('SHOT', sc.render.filepath, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
