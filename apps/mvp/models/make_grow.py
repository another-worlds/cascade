"""Two silhouettes of the city side by side: what is new in them, built by script in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_grow.py -- apps/mvp/models

Writes grow.glb for the page of the samples (dev/look.html), not for the game:
docs/design/city-update/two-silhouettes.md. Metres, y 0 the city's ground.

    one_*     «Расколотый каскад»: one mountain, steps from the port, cut in two by the road of ships
              (one_steps stands on the first stretch of the rift, one_north and one_south on the second)
    two_low   «Каскад» of the second variant, south of the port
    t_*       houses of the business centre: dark slabs, one slit of light, cold floors at the foot
    deck_*    300 m of the centre's common decks; quay_*, mill_*, home_*, yard_*, tank_*: tiles of the other districts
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


def falls(m, z, w, steps, y0, end):
    """A great fall: cargo goes down the mountain step by step. On every wall a lit shaft of lifts, on every deck a bright
    channel to the next edge. steps: (x of the wall's foot, height of its deck, how far the wall leans), from the port up."""
    P = lambda x, y, a, b, d: [(x, y, z + a), (x + d, y, z + a), (x + d, y, z + b), (x, y, z + b)]
    for i, (x, H, lean) in enumerate(steps):
        far = steps[i + 1][0] if i + 1 < len(steps) else end
        a, b, h = x - 9, x + lean - 9, H - y0
        m.hexa(P(a + 7, y0 - 8, -w / 2, w / 2, 40), P(b + 7, H + 4, -w / 2, w / 2, 40), 'm_dark')
        for s in (-1, 1):
            m.hexa(P(a - 5, y0 - 8, s * w / 2 - 5, s * w / 2 + 5, 46), P(b - 5, H + 16, s * w / 2 - 5, s * w / 2 + 5, 46), 'm_pale')
        m.hexa(P(a + 5, y0 + 6, -w * .16, w * .16, 8), P(b + 5, H - 10, -w * .16, w * .16, 8), 'm_lamp')
        n = max(1, round(h / 62))
        for k in range(n + 1):
            t = k / n
            m.box((a + lean * t - 3, y0 + h * t - 4, z - w / 2), (a + lean * t + 12, y0 + h * t + 3, z + w / 2), 'm_dark')
        for s in (-1, 1):
            m.box((b + 30, H - 2, z + s * w * .36 - 3), (far + 4, H + 7, z + s * w * .36 + 3), 'm_pale')
        m.box((b + 30, H - 2, z - 3), (far, H + 2.6, z + 3), 'm_lamp')
        y0 = H


def one_north():
    m = Big('one_north', 121)
    steps = mt.north_bank(m, N, ((200, 260, 60, 60), (520, 300, 70, 74), (760, 200, 50, 56), (1000, 420, 80, 96), (1340, 300, 60, 70), (1560, 460, 86, 104), (1900, 360, 70, 84), (2110, 240, 54, 60)), True)
    falls(m, 430, 46, steps, 236, 2040)
    mt.head(m, 1700, 2170)
    mt.bridges(m, ((1130, 1184, 562, 48, -300), (1540, 1590, 700, 60, -320), (1960, 2006, 900, 60, -330)))
    m.done()


def one_south():
    m = Big('one_south', 122)
    steps = mt.south_bank(m, S, ((60, 200, 54, 56), (360, 300, 64, 70), (640, 240, 56, 60), (900, 380, 76, 90), (1200, 260, 58, 64), (1480, 420, 84, 100), (1760, 300, 60, 70), (2060, 340, 70, 84)), True)
    falls(m, -420, 40, steps, 208, 2040)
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
            mt.lip(m, x0 + 15, H, z0 + 10, z1 - 50)
        falls(m, side * (430 if side > 0 else 420), 46 if side > 0 else 40, [(s[0], s[2], 12) for s in S_], 26, 200)
    m.done()


def steps_low():
    """«Каскад» of the second variant: the port at x 0, five decks up to 1150 m, a cliff for the ships behind. Wide and level
    where the cleft mountain is narrow and torn: the two are not to be taken for each other."""
    m = Big('two_low', 124)
    R = m.r
    X, H = [0, 390, 770, 1160, 1560], [180, 400, 640, 890, 1150]
    for k, (z0, z1, n, late) in enumerate(((-905, -655, 3, 330), (-635, -405, 4, 110), (-385, -172, 5, -20), (172, 372, 5, 30), (392, 640, 4, 0), (660, 900, 3, 420))):
        y, steps = -60, []
        cut = (0, 130, 40, 80, 190, 60)[k]
        for i in range(n):
            x = X[i] + late + R.uniform(-30, 30)
            if i and x < X[0] + late + 120:
                x = X[0] + late + 120
            y1 = H[i] * (1 if n == 5 else .96 if n == 4 else .92) + R.uniform(-12, 12)
            b0, b1 = 2140 - cut + 26 * i, 2160 - cut + 26 * i
            lean = .34 * (y1 - max(y, 0))
            m.stratum((x, z0, b0, z1), (x + lean, z0 + 5, b1, z1 - 5), y, y1, walls='WE' + ('N' if k < 4 else '') + ('S' if k > 1 else ''),
                      roof=0, at={'W': {'mouths': 2 if i < 4 else 1, 'lamps': 4}, 'E': {'mouths': 1, 'slats': .1}, 'N': {'bay': 110}, 'S': {'bay': 110}}, rows=(45, 80, 130), bay=110)
            nx = (X[i + 1] + late if i + 1 < n else b1) - 40
            m.plant((x + lean + 60, z0 + 10, nx, z1 - 10), y1, 4)
            mt.lip(m, x + lean + 2, y1, z0, z1)
            steps.append((x, y1, lean))
            y = y1
        if n == 5:
            falls(m, (z0 + z1) / 2, 44, steps, 26, 2080)
    # The throat between the two middle blocks: the ships' way through, its lintels and lit edges.
    for x0, x1, y0, y1 in ((820, 2080, 380, 640), (1210, 2110, 640, 880), (1600, 2150, 880, 1110)):
        m.stratum((x0, -180, x1, 180), (x0 + 80, -180, x1, 180), y0, y1, walls='WE', roof=2, at={'W': {'mouths': 1, 'lamps': 5}})
        mt.lip(m, x0 + 84, y1, -170, 170)
    for z in (-168, 168):
        m.box((500, 368, z - 4), (2080, 375, z + 4), 'm_cold')
        for x in range(540, 2040, 170):
            m.box((x, 30, z - 5), (x + 9, 350, z + 5), 'm_dark')
    # The dock's cranes over the edge of the cliff.
    for z in (-250, 130):
        m.beam((1840, 1168, z), (2420, 1168, z), 26, 26, 'm_steel')
        m.stratum((1900, z - 32, 1990, z + 32), (1912, z - 24, 1978, z + 24), 1120, 1168, walls='', roof=0, mat='m_dark')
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

def lid(m, a, b, mat):
    """A box nobody sees from below."""
    (x0, y0, z0), (x1, y1, z1) = a, b
    m.put(mat, [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], [(4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)])


def pane(m, a, b, c, d, mat):
    """One flat sheet, seen from both sides by the page's materials."""
    m.put(mat, [a, b, c, d], [(0, 1, 2, 3)])


def quay(name, seed):
    """300 m of the old port: halls with lit gates round an apron, a landing place or two with a ship, a watch tower."""
    m = Big(name, seed)
    R = m.r
    lid(m, (-149, -60, -149), (149, 6, 149), 'm_deck')
    big = R.random() < .5
    halls = [(-146, -146, 40, -70), (62, -146, 146, 20), (-146, 74, 146, 146)] if big else [(-146, -146, -60, 146), (-40, -146, 146, -84), (54, -62, 146, 60)]
    for x0, z0, x1, z1 in halls:
        h, wide = R.uniform(34, 70), x1 - x0 > z1 - z0
        d = 7
        m.hexa([(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)], [(x0 + d, h, z0 + d), (x1 - d, h, z0 + d), (x1 - d, h, z1 - d), (x0 + d, h, z1 - d)], 'm_hull')
        L = (x1 - x0) if wide else (z1 - z0)
        n = max(2, round(L / 44))
        for i in range(n):
            t0, t1 = (i + .12) / n, (i + .88) / n
            # The gate looks to the apron: a dark frame, cold light behind it, ships are there; every third is shut.
            if i % 3 != R.randrange(3):
                g = h * .46
                if wide:
                    z = z1 if abs(z1) < abs(z0) else z0
                    s = 1 if z == z1 else -1
                    q = lambda y: z + s * (1.2 - d * y / h)
                    pane(m, (x0 + L * t0, 7, q(7)), (x0 + L * t1, 7, q(7)), (x0 + L * t1, 7 + g, q(7 + g)), (x0 + L * t0, 7 + g, q(7 + g)), 'm_washc')
                    lid(m, (x0 + L * t0, 7 + g, z - 3), (x0 + L * t1, 10 + g, z + 3), 'm_line')
                else:
                    x = x1 if abs(x1) < abs(x0) else x0
                    s = 1 if x == x1 else -1
                    q = lambda y: x + s * (1.2 - d * y / h)
                    pane(m, (q(7), 7, z0 + L * t0), (q(7), 7, z0 + L * t1), (q(7 + g), 7 + g, z0 + L * t1), (q(7 + g), 7 + g, z0 + L * t0), 'm_washc')
                    lid(m, (x - 3, 7 + g, z0 + L * t0), (x + 3, 10 + g, z0 + L * t1), 'm_line')
            # Ribs over the roof: the hall is one span.
            c = (i + .5) / n
            if wide:
                lid(m, (x0 + L * c - 3, h - 1, z0 + 6), (x0 + L * c + 3, h + 5, z1 - 6), 'm_dark')
            else:
                lid(m, (x0 + 6, h - 1, z0 + L * c - 3), (x1 - 6, h + 5, z0 + L * c + 3), 'm_dark')
    for x, z, r in (((-70, 0, 30), (6, 18, 24)) if big else ((0, -22, 30), (6, 94, 34))):
        m.tube((x, 5, z), (x, 9, z), r, 'm_dark', 8, r - 2)
        for i in range(8):
            a = math.tau * (i + .5) / 8
            lid(m, (x + (r - 5) * math.cos(a) - 1.4, 8.6, z + (r - 5) * math.sin(a) - 1.4), (x + (r - 5) * math.cos(a) + 1.4, 9.8, z + (r - 5) * math.sin(a) + 1.4), 'm_dock')
        if R.random() < .8:
            # A ship at rest: a wedge, its engines, a keel light.
            y, L = 13, r * .78
            m.hexa([(x - L, y, z - 5), (x + L * .5, y, z - 9), (x + L * .5, y, z + 9), (x - L, y, z + 5)], [(x - L * .7, y + 5, z - 3), (x + L * .5, y + 11, z - 6), (x + L * .5, y + 11, z + 6), (x - L * .7, y + 5, z + 3)], 'm_pale')
            for e in (-1, 1):
                m.box((x + L * .1, y + 1, z + e * 13 - 4), (x + L * .8, y + 9, z + e * 13 + 4), 'm_steel')
    for _ in range(5):
        x, z = R.uniform(-60, 40), R.uniform(-70, 60)
        lid(m, (x, 6, z), (x + 12.4, 6 + R.choice((2.6, 5.2, 7.8)), z + 5), R.choice(('m_steel', 'm_pale', 'm_dark')))
    x, z = (112, 50) if big else (-20, -60)
    h = R.uniform(86, 124)
    m.box((x - 6, 0, z - 6), (x + 6, h, z + 6), 'm_dark', 2)
    m.box((x - 11, h, z - 11), (x + 11, h + 4, z + 11), 'm_dock', 3)
    m.box((x - 12, h + 4, z - 12), (x + 12, h + 11, z + 12), 'm_hull', 3)
    m.done()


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
        d = R.choice((120, 120, 160))
        d = min(d, 290 - z)
        c = R.uniform(-160, 160)
        for a, b in ((-292, c - 9), (c + 9, 292)):
            h = R.uniform(22, 38)
            lid(m, (a, 0, z), (b, h, z + d - 26), R.choice(('m_pale', 'm_pale', 'm_hull')))
            n = max(1, int((b - a) / 120))
            for i in range(n):
                u = a + (b - a) * (i + .5) / n
                pane(m, (u - 5, h + 2.2, z + 5), (u + 5, h + 2.2, z + 5), (u + 5, h + 2.2, z + d - 31), (u - 5, h + 2.2, z + d - 31), 'm_dark')
            if R.random() < .5:
                m.box((a + 20, 7, z + d - 26.6), (a + 20 + R.uniform(30, 90), 12, z + d - 25), 'm_line')
        # The rails and what stands on them.
        for i in range(R.randint(1, 2)):
            x = R.uniform(-270, 240)
            lid(m, (x, 6, z + d - 22), (x + R.uniform(30, 70), 6 + R.choice((5.4, 8.1, 13)), z + d - 6), R.choice(('m_steel', 'm_pale', 'm_dark')))
        x = R.uniform(-250, 250)
        if R.random() < .5:
            z += d
            continue
        for e in (-24, -4):
            lid(m, (x - 2, 6, z + d + e), (x + 2, 52, z + d + e + 3), 'm_steel')
        lid(m, (x - 4, 50, z + d - 40), (x + 4, 57, z + d + 12), 'm_steel')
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
                m.tube((x, 0, z), (x, h, z), r, R.choice(('m_pale', 'm_hull', 'm_pale')), 12)
                m.tube((x, h, z), (x, h + 7, z), r + 1.5, 'm_dark', 12, r * .3)
            elif k < .85:
                for a, b in ((-38, -38), (38, -38), (-38, 38), (38, 38)):
                    r = 27
                    m.tube((x + a, 10, z + b), (x + a, 10 + r, z + b), r * .55, 'm_pale', 8, r)
                    m.tube((x + a, 10 + r, z + b), (x + a, 10 + 2 * r, z + b), r, 'm_pale', 8, r * .5)
            else:
                m.stratum((x - 60, z - 60, x + 60, z + 60), (x - 40, z - 40, x + 40, z + 40), 0, R.uniform(70, 110), walls='', roof=3)
                m.tube((x, 80, z), (x, 250, z), 5, 'm_steel', 6, 3)
                m.box((x - 5, 250, z - 5), (x + 5, 268, z + 5), 'm_fire')
    for z in (-100, 100):
        for e in (-6, 0, 6):
            m.box((-299, 18 + abs(e) * .4, z + e - 2), (299, 22 + abs(e) * .4, z + e + 2), 'm_steel')
    m.done()


def mill(name, seed):
    """600 m of works: long halls side by side, all along the rift, each with a lantern on its ridge that glows; ducts on
    trestles run across them, a stack or two and a bunch of silos stand between."""
    m = Big(name, seed)
    R = m.r
    lid(m, (-299, -60, -299), (299, 5, 299), 'm_dark')
    z, rows = -292, []
    while z < 236:
        w = min(R.choice((72, 96, 128)), 288 - z)
        cuts = [-292, R.uniform(-150, 150), 292] if R.random() < .7 else [-292, 292]
        for a, b in zip(cuts, cuts[1:]):
            x0, x1, h = a + 7, b - 7, R.uniform(34, 62) * (w / 96) ** .5 * R.choice((1, 1, 1.7))
            z0, z1, c, e = z, z + w, z + w / 2, w * R.choice((.2, .3, .3))
            mat = R.choice(('m_hull', 'm_pale', 'm_hull', 'm_dark'))
            k = h * .7
            # Walls, a roof that leans in from both sides, the lantern.
            m.put(mat, [(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1), (x0 + 3, k, z0 + 5), (x1 - 3, k, z0 + 5), (x1 - 3, k, z1 - 5), (x0 + 3, k, z1 - 5), (x0 + 12, h, c - e), (x1 - 12, h, c - e), (x1 - 12, h, c + e), (x0 + 12, h, c + e)],
                  [(i + o, (i + 1) % 4 + o, 4 + (i + 1) % 4 + o, 4 + i + o) for o in (0, 4) for i in range(4)] + [(8, 9, 10, 11)])
            lid(m, (x0 + 26, h - 1, c - e * .55), (x1 - 26, h + 9, c + e * .55), 'm_dark')
            L = x1 - x0 - 60
            for s in (-1, 1):
                for u, v in ((R.uniform(0, .1), R.uniform(.3, .5)), (R.uniform(.55, .7), 1)):
                    if R.random() < .6:
                        p, q, y, zz = x0 + 30 + L * u, x0 + 30 + L * v, h + 2.5, c + s * (e * .55 + .5)
                        pane(m, (p, y, zz), (q, y, zz), (q, y + 4, zz), (p, y + 4, zz), 'm_mouth')
                # Bays: dark strips down the long walls.
                for i in range(1, max(2, round((x1 - x0) / 74))):
                    x = x0 + (x1 - x0) * i / max(2, round((x1 - x0) / 74))
                    zf, zt = (z0 - 1.2, z0 + 3.8) if s < 0 else (z1 + 1.2, z1 - 3.8)
                    m.put('m_dark', [(x - 4, 0, zf), (x + 4, 0, zf), (x + 4, k, zt), (x - 4, k, zt)], [(0, 1, 2, 3)])
            for x, s in ((x0, -1), (x1, 1)):
                if R.random() < .4:
                    pane(m, (x + s * .8, 6, c - w * .2), (x + s * .8, 6, c + w * .2), (x - s * 1, k * .7, c + w * .2), (x - s * 1, k * .7, c - w * .2), 'm_mouth')
            rows.append((x0, x1, z0, z1, h))
        z += w + R.choice((14, 22, 30))
    for x in (R.uniform(-240, -40), R.uniform(40, 240)):
        y, w = R.uniform(70, 100), R.uniform(5, 9)
        a, b = R.uniform(-290, -160), R.uniform(140, 290)
        m.box((x - w, y, a), (x + w, y + w * 1.3, b), R.choice(('m_steel', 'm_dark', 'm_steel')))
        for i in range(4):
            q = a + (b - a) * (i + .5) / 4
            lid(m, (x - w * .8, 0, q - 3), (x + w * .8, y, q + 3), 'm_dark')
    for _ in range(R.choice((1, 2, 2))):
        x, q, h, r = R.uniform(-250, 250), R.uniform(-250, 250), R.uniform(130, 235), R.uniform(8, 13)
        lid(m, (x - 26, 0, q - 26), (x + 26, 52, q + 26), 'm_dark')
        m.tube((x, 50, q), (x, h, q), r, 'm_pale', 8, r * .72)
        m.tube((x, h - 14, q), (x, h - 7, q), r * 1.1, 'm_dark', 8)
        m.box((x - 2, h, q - 2), (x + 2, h + 3, q + 2), 'm_lamp')
    x, q = R.uniform(-240, 180), R.uniform(-240, 240)
    for i in range(R.choice((3, 4, 5))):
        m.tube((x + 31 * i, 0, q), (x + 31 * i, 74, q), 14, 'm_pale', 8)
        m.tube((x + 31 * i, 74, q), (x + 31 * i, 84, q), 14, 'm_dark', 8, 5)
    m.done()


def home(name, seed, H):
    """300 m of homes: four long combs round yards. The roofs go down in stairs, the walls lean back, two or three floors
    in ten are blind: rows of windows lie in bands."""
    m = Big(name, seed)
    R = m.r
    lid(m, (-149, -60, -149), (149, 8, 149), 'm_dark')
    for k, z in enumerate((-112, -38, 38, 112)):
        h, a, b = H * R.uniform(.72, 1.2), -145 + R.uniform(0, 18), 145 - R.uniform(0, 18)
        up = R.random() < .5
        mat = 'm_hull' if k % 3 else 'm_dark'
        for i, t in enumerate((1, .74, .5)):
            # Three lengths over one another: the long one low, the short one on top, all from the same end.
            L = (b - a) * (1, .68, .36)[i]
            x0, x1 = (a, a + L) if up else (b - L, b)
            y0, y1 = h * (0, .5, .76)[i], h * (.5, .76, 1)[i]
            w0, w1 = 18 - 7 * y0 / h, 18 - 7 * y1 / h
            m.put(mat, [(x0, y0, z - w0), (x1, y0, z - w0), (x1, y0, z + w0), (x0, y0, z + w0), (x0, y1, z - w1), (x1, y1, z - w1), (x1, y1, z + w1), (x0, y1, z + w1)], [(4, 5, 6, 7)] + [(j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j) for j in range(4)])
            for s in (-1, 1):
                q = lambda t: z + s * (w0 + (w1 - w0) * t + .6)
                for u, v in (((.30, .88),) if i else ((.26, .56), (.68, .92))):
                    pane(m, (x0 + 5, y0 + (y1 - y0) * u, q(u)), (x1 - 5, y0 + (y1 - y0) * u, q(u)), (x1 - 5, y0 + (y1 - y0) * v, q(v)), (x0 + 5, y0 + (y1 - y0) * v, q(v)), 'm_winw')
        x = a + 4 if up else b - 14
        lid(m, (x, 0, z - 13), (x + 10, h + 10, z + 13), 'm_dark')
    m.done()


def far(seed):
    """The same districts from afar: beyond four kilometres from the port a tile keeps its outline, its tone and its light."""
    m = Big('home_far', seed)
    R = m.r
    lid(m, (-149, -60, -149), (149, 8, 149), 'm_dark')
    for k, z in enumerate((-112, -38, 38, 112)):
        h, up, a, b = 90 * R.uniform(.72, 1.2), k % 2, -140, 140
        for i in range(2):
            L = (b - a) * (1, .56)[i]
            x0, x1 = (a, a + L) if up else (b - L, b)
            y0, y1 = h * (0, .6)[i], h * (.6, 1)[i]
            lid(m, (x0, y0, z - 16 + 4 * i), (x1, y1, z + 16 - 4 * i), 'm_hull' if k % 3 else 'm_dark')
            for s in (-1, 1):
                q = z + s * (16.6 - 4 * i)
                pane(m, (x0 + 5, y0 + (y1 - y0) * .3, q), (x1 - 5, y0 + (y1 - y0) * .3, q), (x1 - 5, y0 + (y1 - y0) * .85, q), (x0 + 5, y0 + (y1 - y0) * .85, q), 'm_winw')
    m.done()
    m = Big('yard_far', seed + 1)
    R = m.r
    lid(m, (-299, -60, -299), (299, 6, 299), 'm_dark')
    for i, z in enumerate((-290, -168, -46, 76, 190)):
        c = R.uniform(-160, 160)
        for a, b in ((-292, c - 9), (c + 9, 292)):
            h = R.uniform(22, 38)
            lid(m, (a, 0, z), (b, h, z + (96 if i < 4 else 84)), 'm_pale' if R.random() < .7 else 'm_hull')
            u = (a + b) / 2
            pane(m, (u - 6, h + 2.2, z + 4), (u + 6, h + 2.2, z + 4), (u + 6, h + 2.2, z + 80), (u - 6, h + 2.2, z + 80), 'm_dark')
    m.done()
    m = Big('tank_far', seed + 2)
    R = m.r
    lid(m, (-299, -60, -299), (299, 6, 299), 'm_dark')
    for i in range(9):
        x, z = -200 + 200 * (i % 3) + R.uniform(-8, 8), -200 + 200 * (i // 3) + R.uniform(-8, 8)
        r, h = R.uniform(48, 74), R.uniform(38, 72)
        if i in (2, 6):
            m.tube((x, 0, z), (x, 250, z), 7, 'm_steel', 4, 3)
            m.box((x - 5, 250, z - 5), (x + 5, 268, z + 5), 'm_fire')
        else:
            m.tube((x, 0, z), (x, h, z), r, R.choice(('m_pale', 'm_hull', 'm_pale')), 8, r * .96)
    m.done()
    for n, k in (('lot_a', 3), ('lot_b', 4)):
        # 75 m of anything small: two low blocks and a yard between them.
        m = Big(n, seed + k)
        R = m.r
        x = R.uniform(-8, 10)
        lid(m, (-296, -60, -296), (x * 8, 420, 296), 'm_hull')
        lid(m, (x * 8 + 56, -60, -296), (296, 270, 296), 'm_dark')
        m.done()


if __name__ == '__main__':
    start()
    one_north(), one_south(), one_steps(), steps_low(), houses()
    deck('deck_a', 141), deck('deck_b', 142), yard('yard_a', 143), yard('yard_b', 144), tank('tank_a', 145), tank('tank_b', 146)
    home('home_a', 147, 74), home('home_b', 148, 108), quay('quay_a', 152), quay('quay_b', 155), quay('quay_c', 161), mill('mill_a', 171), mill('mill_b', 174), mill('mill_c', 178), far(190)
    save('grow', normals=False)
