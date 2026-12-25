"""Two silhouettes of the city side by side: what is new in them, built by script in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_grow.py -- apps/mvp/models

Writes grow.glb for the page of the samples (dev/look.html), not for the game:
docs/design/city-update/two-silhouettes.md. Metres, y 0 the city's ground.

    one_*     «Расколотый каскад»: one mountain, steps from the port, cut in two by the road of ships
              (one_steps stands on the first stretch of the rift, one_north and one_south on the second)
    t_*       houses of the business centre: dark slabs, one slit of light, cold floors at the foot
    deck_*    300 m of the centre's common decks; yard_*, tank_*, home_*: tiles of the other districts
"""
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_models as kit  # noqa: E402
import make_mount as mt  # noqa: E402
from make_sil import Big  # noqa: E402
from make_models import save, start  # noqa: E402

# Rows of real windows: the page draws the floors (src/masses.mjs). Cold where people trade, warm where they live.
kit.MATS.update({'m_winc': (0x30363C, 0.5, 0.0), 'm_winw': (0x3A3732, 0.6, 0.0)})

# ------------------------------------------------------------------ «Расколотый каскад»

N = [(-150, 95, 330, 600), (110, 425, 540, 660), (440, 805, 810, 760), (820, 1215, 1130, 840), (1230, 1650, 1510, 900), (1665, 2200, 1960, 940)]
S = [(-150, 170, 290, 500), (185, 530, 450, 580), (545, 940, 660, 660), (955, 1390, 900, 720), (1405, 1810, 1150, 760), (1825, 2200, 1390, 740)]


def falls(m, side, a, b, z, w):
    """A great fall: cargo goes down the steps in one closed run, a straight line of light from the top to the port."""
    m.beam((a[0], a[1], side * z), (b[0], b[1], side * z), w, 40, 'm_pale')
    for e in (-1, 1):
        m.beam((a[0], a[1] + 14, side * z + e * w * .52), (b[0], b[1] + 14, side * z + e * w * .52), 5, 28, 'm_dark')
    m.beam((a[0], a[1] + 24, side * z), (b[0], b[1] + 24, side * z), 7, 6, 'm_lamp')
    n = int(abs(a[0] - b[0]) // 150)
    for i in range(n):
        t = (i + .5) / n
        x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        m.box((x - 9, y - 190, side * z - w * .4), (x + 9, y - 14, side * z + w * .4), 'm_dark', 3)


def one_north():
    m = Big('one_north', 121)
    mt.north_bank(m, N, ((200, 260, 60, 60), (520, 300, 70, 74), (760, 200, 50, 56), (1000, 420, 80, 96), (1340, 300, 60, 70), (1560, 460, 86, 104), (1900, 360, 70, 84), (2110, 240, 54, 60)), True)
    falls(m, 1, (1740, 1560), (-150, 246), 470, 48)
    mt.head(m, 1700, 2170)
    mt.bridges(m, ((1130, 1184, 562, 48, -300), (1540, 1590, 700, 60, -320), (1960, 2006, 900, 60, -330)))
    m.done()


def one_south():
    m = Big('one_south', 122)
    mt.south_bank(m, S, ((60, 200, 54, 56), (360, 300, 64, 70), (640, 240, 56, 60), (900, 380, 76, 90), (1200, 260, 58, 64), (1480, 420, 84, 100), (1760, 300, 60, 70), (2060, 340, 70, 84)), True)
    falls(m, -1, (1500, 1190), (-150, 216), 430, 42)
    m.done()


def one_steps():
    """The three low steps by the port, on the first stretch of the rift: x from the port (-990) to the bend (0)."""
    m = Big('one_steps', 123)
    R = m.r
    for side, S_ in ((1, ((-990, -690, 78, 430), (-672, -350, 150, 520), (-332, 40, 236, 600))), (-1, ((-960, -640, 70, 380), (-622, -300, 132, 450), (-282, 60, 208, 520)))):
        for x0, x1, H, deep in S_:
            a, b = side * 232, side * (232 + deep)
            z0, z1 = min(a, b), max(a, b)
            m.stratum((x0, z0, x1, z1), (x0 + 12, z0 + (4 if side > 0 else 40), x1, z1 - (40 if side > 0 else 4)), -60, H, walls='NSW', roof=0, bay=84, rows=(30, 50, 80), lamps=3, belt=False, at={'W': {'mouths': 2 if H > 100 else 1, 'lamps': 4}})
            m.plant((x0 + 40, z0 + 30, x1 - 20, z1 - 50), H, 8)
            m.box((x0 + 6, H - 3, z0 + 20), (x0 + 13, H + 3, z1 - 60), 'm_lamp')
        falls(m, side, (60, 260), (-1010, 56), 470 if side > 0 else 430, 48 if side > 0 else 42)
    m.done()


# ------------------------------------------------------------------ houses of the business centre

def slab(m, a, b, y0, y1, ta=(0, 0), tb=(0, 0), mat='m_hull', ch=6):
    """A tall body from corner a to corner b (x, z); ta, tb: how far its low and high corners are drawn in at the top."""
    (x0, z0), (x1, z1) = a, b
    c = min(ch, (x1 - x0) / 5, (z1 - z0) / 5)
    ring = lambda X0, Z0, X1, Z1, y: [(X0 + c, y, Z0), (X1 - c, y, Z0), (X1, y, Z0 + c), (X1, y, Z1 - c), (X1 - c, y, Z1), (X0 + c, y, Z1), (X0, y, Z1 - c), (X0, y, Z0 + c)]
    v = ring(x0, z0, x1, z1, y0) + ring(x0 + ta[0], z0 + ta[1], x1 - tb[0], z1 - tb[1], y1)
    m.put(mat, v, [tuple(range(8)), tuple(range(15, 7, -1))] + [(i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8) for i in range(8)])


def wall(m, p, q, y0, y1, n, d, mat, lean=(0, 0)):
    """A strip on a wall: from p to q (x, z) on plan, d proud of it along n; lean: how far its top is drawn in."""
    P = lambda s, y, k: [(p[0] + n[0] * s + lean[0] * k, y, p[1] + n[1] * s + lean[1] * k), (q[0] + n[0] * s + lean[0] * k, y, q[1] + n[1] * s + lean[1] * k)]
    a, b, c, e = P(-2, y0, 0), P(d, y0, 0), P(-2, y1, 1), P(d, y1, 1)
    m.hexa([a[0], a[1], b[1], b[0]], [c[0], c[1], e[1], e[0]], mat)


def dressed(m, x0, z0, x1, z1, y0, y1, ta=(0, 0), tb=(0, 0), slit='x', mat='m_hull', bands=True):
    """A house's body: calm planes, piers at the corners, one slit of windows from top to bottom on two sides, a few blind belts."""
    R = m.r
    slab(m, (x0, z0), (x1, z1), y0, y1, ta, tb, mat)
    w, d, H = x1 - x0, z1 - z0, y1 - y0
    for side in ('x-', 'x+', 'z-', 'z+'):
        L = d if side[0] == 'x' else w
        lo = z0 if side[0] == 'x' else x0
        at = {'x-': x0, 'x+': x1, 'z-': z0, 'z+': z1}[side]
        n = {'x-': (-1, 0), 'x+': (1, 0), 'z-': (0, -1), 'z+': (0, 1)}[side]
        inn = {'x-': ta[0], 'x+': -tb[0], 'z-': ta[1], 'z+': -tb[1]}[side]
        A, B = (ta[1], tb[1]) if side[0] == 'x' else (ta[0], tb[0])
        # A strip keeps its share of the wall while the wall narrows.
        def strip(u, v, h0, h1, dd, mm):
            t0, t1 = (h0 - y0) / H, (h1 - y0) / H
            c = lambda s, t: lo + A * t + (L - (A + B) * t) * s
            f = lambda s, t: ((at + inn * t, c(s, t)) if side[0] == 'x' else (c(s, t), at + inn * t))
            P = lambda s, t, k, y: (f(s, t)[0] + n[0] * k, y, f(s, t)[1] + n[1] * k)
            m.hexa([P(u, t0, -2, h0), P(v, t0, -2, h0), P(v, t0, dd, h0), P(u, t0, dd, h0)], [P(u, t1, -2, h1), P(v, t1, -2, h1), P(v, t1, dd, h1), P(u, t1, dd, h1)], mm)
        k = max(2, round(L / 26))
        for i in range(k + 1):
            u = i / k
            strip(max(0, u - 1.6 / L), min(1, u + 1.6 / L), y0, y1 - (0 if i in (0, k) else R.uniform(0, .12) * H), 2.2 if i in (0, k) else 1.4, 'm_dark')
        if side[0] == slit:
            c = R.uniform(.38, .62)
            strip(c - 5.5 / L, c + 5.5 / L, y0 + 8, y1 - .04 * H, .5, 'm_winc')
            for e in (-1, 1):
                strip(c + e * 6.6 / L - 1.1 / L, c + e * 6.6 / L + 1.1 / L, y0, y1, 3.6, 'm_pale')
        # Floors that are lit, low and in one or two blocks: the rest of the wall is blind.
        for _ in range(2 if L > 50 else 1):
            i = R.randrange(k)
            h = y0 + H * R.uniform(.05, .62)
            strip((i + .1) / k, (i + .9) / k, h, h + min(R.uniform(26, 90), y1 - h - 10), .4, 'm_winc')
        if bands:
            for t in (R.uniform(.28, .4), R.uniform(.62, .74)):
                strip(0, 1, y0 + H * t, y0 + H * t + R.choice((4, 7)), 2.8, 'm_dark')


def masts(m, x, z, y, n, h):
    R = m.r
    for i in range(n):
        a, b, k = x + R.uniform(-14, 14), z + R.uniform(-10, 10), h * R.uniform(.45, 1)
        m.box((a - 1.6, y - 6, b - 1.6), (a + 1.6, y + k, b + 1.6), 'm_dark')
    m.box((x - 1, y + h, z - 1), (x + 1, y + h + 2, z + 1), 'm_dock')


def foot(m, r, y=34):
    """The common deck a house stands on: cold light comes out under its edge."""
    x0, z0, x1, z1 = r
    m.box((x0, -60, z0), (x1, y - 12, z1), 'm_dark', 8)
    m.box((x0 + 5, y - 12, z0 + 5), (x1 - 5, y - 6, z1 - 5), 'm_winc', 8)
    m.box((x0 - 3, y - 6, z0 - 3), (x1 + 3, y, z1 + 3), 'm_hull', 8)


def houses():
    # The eldest: a blade that narrows, its head split in two and tied again. Nobody else in the centre has a hole in it.
    m = Big('t_blade', 131)
    foot(m, (-130, -100, 130, 100), 52)
    dressed(m, -72, -44, 72, 44, 40, 800, (22, 10), (4, 10), 'z')
    for x0, x1, t in ((-50, -22, 6), (26, 68, 2)):
        dressed(m, x0, -34, x1, 34, 798, 960, (t, 4), (0 if x0 < 0 else 10, 4), 'z', bands=False)
    m.box((-46, 930, -32), (62, 966, 32), 'm_hull', 4)
    m.box((-44, 926, -30), (60, 931, 30), 'm_dock')
    dressed(m, 70, -30, 112, 30, 40, 430, (0, 4), (12, 4), 'x')
    masts(m, 30, 0, 966, 5, 96)
    m.done()
    # Two that lean to each other and hold three bridges.
    m = Big('t_twin', 132)
    foot(m, (-120, -80, 120, 80), 44)
    dressed(m, -92, -34, -30, 34, 36, 760, (14, 4), (-6, 6), 'x')
    dressed(m, 30, -30, 88, 38, 36, 640, (-6, 4), (12, 4), 'x')
    for y, h in ((250, 16), (430, 22), (590, 14)):
        m.box((-34, y, -14), (34, y + h, 14), 'm_dark', 2)
        m.box((-32, y + h * .4, -14.6), (32, y + h * .4 + 3, 14.6), 'm_winc')
    masts(m, -58, 0, 760, 4, 60), masts(m, 62, 4, 640, 3, 44)
    m.done()
    # Heavier on top than at the foot: the halls are upstairs, over the noise and the smog.
    m = Big('t_hammer', 133)
    foot(m, (-100, -84, 100, 84), 40)
    dressed(m, -34, -30, 34, 30, 34, 330, (0, 0), (0, 0), 'z')
    slab(m, (-34, -30), (34, 30), 328, 372, (-22, -14), (-22, -14), 'm_dark')
    dressed(m, -56, -44, 56, 44, 372, 590, (6, 4), (6, 4), 'z')
    m.box((-50, 366, -38), (50, 371, 38), 'm_dock')
    dressed(m, -92, -40, -44, 22, 34, 236, (6, 0), (0, 10), 'x')
    masts(m, 20, 0, 590, 6, 70)
    m.done()
    # Three slabs behind one another, each lower.
    m = Big('t_slabs', 134)
    foot(m, (-110, -110, 110, 110), 40)
    for (z0, z1), h, s in (((-86, -40), 520, 0), ((-26, 20), 410, 22), ((34, 80), 290, -14)):
        dressed(m, -64 + s, z0, 64 + s, z1, 34, h, (0, 0), (0, 6), 'z')
        masts(m, 40 + s, (z0 + z1) / 2, h, 2, 34)
    m.done()
    # A wedge: its roof falls to the port, terraces under it.
    m = Big('t_wedge', 135)
    foot(m, (-104, -90, 104, 90), 40)
    dressed(m, -60, -46, 60, 46, 34, 360, (0, 0), (0, 0), 'z')
    m.hexa([(-60, 358, -46), (60, 358, -46), (60, 358, 46), (-60, 358, 46)], [(-59, 470, -46), (-10, 470, -46), (-10, 470, 46), (-59, 470, 46)], 'm_pale')
    m.box((-56, 470, -40), (-16, 474, 40), 'm_dock')
    dressed(m, 58, -34, 92, 50, 34, 200, (0, 0), (0, 14), 'x')
    masts(m, -36, 0, 474, 3, 40)
    m.done()
    # A stack that turns: the plain fellow of the foothills.
    m = Big('t_stack', 136)
    foot(m, (-90, -90, 90, 90), 36)
    y, q = 30, 0
    for (w, d), h in zip(((62, 46), (44, 58), (50, 36), (30, 30)), (150, 110, 80, 50)):
        dressed(m, -w + q, -d, w + q, d, y, y + h, (2, 2), (2, 2), 'z' if h > 100 else 'x', bands=False)
        y, q = y + h, -q + 8
    masts(m, 0, 0, y, 3, 34)
    m.done()
    # The low ones of the edge: long, four to a tile.
    m = Big('t_low', 137)
    foot(m, (-140, -120, 140, 120), 30)
    for x0, z0, x1, z1, h in ((-128, -104, -36, -52, 150), (-14, -108, 46, 12, 206), (64, -100, 126, -30, 118), (-124, -20, -44, 104, 176), (-10, 38, 124, 96, 132)):
        dressed(m, x0, z0, x1, z1, 26, h, (0, 0), (4, 4), 'x' if x1 - x0 < z1 - z0 else 'z', bands=False)
    m.done()


# ------------------------------------------------------------------ the ground of the districts

def deck(name, seed):
    """300 m of the centre: common decks over one another, cold light between them, low halls on top."""
    m = Big(name, seed)
    R = m.r
    m.box((-148, -60, -148), (148, 14, 148), 'm_dark')
    m.box((-146, 14, -146), (146, 20, 146), 'm_winc')
    m.box((-149, 20, -149), (149, 27, 149), 'm_hull')
    c = R.uniform(-40, 40)
    for r, h in (((-140, -140, c - 14, 40), 52), ((c + 14, -140, 140, -20), 44), ((c + 14, 10, 140, 140), 60), ((-140, 66, c - 14, 140), 40)):
        m.box((r[0], 26, r[1]), (r[2], h - 8, r[3]), 'm_dark')
        m.box((r[0] + 2, h - 14, r[1] + 2), (r[2] - 2, h - 8, r[3] - 2), 'm_winc')
        m.box((r[0] - 2, h - 8, r[1] - 2), (r[2] + 2, h, r[3] + 2), R.choice(('m_hull', 'm_pale')))
        m.plant((r[0] + 4, r[1] + 4, r[2] - 4, r[3] - 4), h, 4)
    m.box((c - 2, 27.2, -148), (c + 2, 27.8, 148), 'm_dock')
    m.done()


def yard(name, seed):
    """600 m of stores: a few huge flat roofs, cranes on rails between them, stacks of boxes. The lowest place of the city."""
    m = Big(name, seed)
    R = m.r
    m.box((-299, -60, -299), (299, 6, 299), 'm_dark')
    z = -290
    while z < 240:
        d = R.choice((90, 120, 150))
        d = min(d, 290 - z)
        c = R.uniform(-160, 160)
        for a, b in ((-292, c - 9), (c + 9, 292)):
            h = R.uniform(22, 38)
            m.box((a, 0, z), (b, h, z + d - 26), R.choice(('m_hull', 'm_pale', 'm_hull')), 0)
            n = max(1, int((b - a) / 70))
            for i in range(n):
                u = a + (b - a) * (i + .5) / n
                m.box((u - 3, h - .6, z + 6), (u + 3, h + 2.4, z + d - 32), 'm_dark')
            if R.random() < .5:
                m.box((a + 20, 7, z + d - 26.6), (a + 20 + R.uniform(30, 90), 12, z + d - 25), 'm_line')
        # The rails and what stands on them.
        for i in range(R.randint(2, 4)):
            x = R.uniform(-270, 240)
            m.box((x, 6, z + d - 22), (x + R.uniform(30, 70), 6 + R.choice((5.4, 8.1, 13)), z + d - 6), R.choice(('m_steel', 'm_pale', 'm_dark')))
        x = R.uniform(-250, 250)
        for e in (-24, -4):
            m.box((x - 2, 6, z + d + e), (x + 2, 52, z + d + e + 3), 'm_steel')
        m.box((x - 4, 50, z + d - 40), (x + 4, 57, z + d + 12), 'm_steel')
        z += d
    m.done()


def tank(name, seed):
    """600 m of tanks: round, squat, in fields with walls round them; pipes on trestles; one thin mast with a flame."""
    m = Big(name, seed)
    R = m.r
    m.box((-299, -60, -299), (299, 6, 299), 'm_dark')
    for i in range(3):
        for j in range(3):
            x, z = -200 + 200 * i + R.uniform(-8, 8), -200 + 200 * j + R.uniform(-8, 8)
            k = R.random()
            if k < .6:
                r, h = R.uniform(48, 74), R.uniform(38, 72)
                m.tube((x, 0, z), (x, h, z), r, R.choice(('m_pale', 'm_hull', 'm_pale')), 14)
                m.tube((x, h, z), (x, h + 7, z), r, 'm_dark', 14, r * .3)
                m.tube((x, h * .6, z), (x, h * .6 + 3, z), r + 2, 'm_dark', 14)
            elif k < .85:
                for a, b in ((-38, -38), (38, -38), (-38, 38), (38, 38)):
                    r = 27
                    m.tube((x + a, 10, z + b), (x + a, 10 + r, z + b), r * .55, 'm_pale', 10, r)
                    m.tube((x + a, 10 + r, z + b), (x + a, 10 + 2 * r, z + b), r, 'm_pale', 10, r * .5)
            else:
                m.stratum((x - 60, z - 60, x + 60, z + 60), (x - 40, z - 40, x + 40, z + 40), 0, R.uniform(70, 110), walls='', roof=3)
                m.tube((x, 80, z), (x, 250, z), 5, 'm_steel', 6, 3)
                m.box((x - 5, 250, z - 5), (x + 5, 268, z + 5), 'm_fire')
    for z in (-100, 100):
        for e in (-6, 0, 6):
            m.tube((-299, 20 + abs(e) * .4, z + e), (299, 20 + abs(e) * .4, z + e), 2.4, 'm_steel', 6)
    m.done()


def home(name, seed, H):
    """300 m of homes: long thin combs round yards, windows in rows, stairs of roofs."""
    m = Big(name, seed)
    R = m.r
    m.box((-149, -60, -149), (149, 8, 149), 'm_dark')
    for k, z in enumerate((-112, -38, 38, 112)):
        h = H * R.uniform(.7, 1.25)
        a, b = -142 + R.uniform(0, 26), 142 - R.uniform(0, 26)
        n = 3
        for i in range(n):
            x0, x1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n - 3
            y = h * (1 - .16 * abs(i - (k % 3)))
            m.hexa([(x0, 0, z - 17), (x1, 0, z - 17), (x1, 0, z + 17), (x0, 0, z + 17)], [(x0, y, z - 11), (x1, y, z - 11), (x1, y, z + 13), (x0, y, z + 13)], R.choice(('m_hull', 'm_pale', 'm_hull')))
            for s in (-1, 1):
                q = lambda t: z + s * 17 - (s * 17 - (13 if s > 0 else -11)) * t
                m.hexa([(x0 + 4, y * .12, q(.12) - 1), (x1 - 4, y * .12, q(.12) - 1), (x1 - 4, y * .12, q(.12) + s * .5), (x0 + 4, y * .12, q(.12) + s * .5)] if s > 0 else [(x0 + 4, y * .12, q(.12) + 1), (x1 - 4, y * .12, q(.12) + 1), (x1 - 4, y * .12, q(.12) - .5), (x0 + 4, y * .12, q(.12) - .5)],
                       [(x0 + 4, y * .92, q(.92) - 1), (x1 - 4, y * .92, q(.92) - 1), (x1 - 4, y * .92, q(.92) + s * .5), (x0 + 4, y * .92, q(.92) + s * .5)] if s > 0 else [(x0 + 4, y * .92, q(.92) + 1), (x1 - 4, y * .92, q(.92) + 1), (x1 - 4, y * .92, q(.92) - .5), (x0 + 4, y * .92, q(.92) - .5)], 'm_winw')
            m.box((x1 - 9, 0, z - 14), (x1 - 1, y + 9, z + 15), 'm_dark')
    m.done()


if __name__ == '__main__':
    start()
    one_north(), one_south(), one_steps(), houses()
    deck('deck_a', 141), deck('deck_b', 142), yard('yard_a', 143), yard('yard_b', 144), tank('tank_a', 145), tank('tank_b', 146)
    home('home_a', 147, 74), home('home_b', 148, 108)
    save('grow', normals=False)
