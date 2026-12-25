"""The mountain by the cleft, built by script in Blender: a sample to look at.

    blender --background --factory-startup --python apps/mvp/models/make_mount.py -- apps/mvp/models

Writes mount.glb for the page of the samples (dev/look.html), not for the game:
docs/design/city-update/mountain.md. Two banks of one rift with different work.
Metres of the mountain: x along the rift to the west, y up from the city's
zero, z across, + the north bank. The numbers of the banks are those of
docs/research/notes/city-mountain/mountain.json, so the trains fit.

    north    docks in the cliff, stores, offices, the upper port in the head
    south    furnaces at the rift's edge, over them stores of metal in terraces
    sill     a threshold: the trading giant over the rift, its belly 110 m up
    dock_*   one dock of the cliff, 72 m wide; furnace: one furnace, 120 m
    walk_*   60 m of the open gallery where local line 3 runs; barge, hauler: ships
"""
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_models as kit  # noqa: E402
from make_sil import Big  # noqa: E402
from make_models import save, start  # noqa: E402

kit.MATS.update({
    # Glow of the furnaces, light of the docks, and walls that stand in that light (the page gives them their strength).
    'm_fire': (0xFF7A2A, 0.6, 0.0), 'm_dock': (0xD8E8FF, 0.6, 0.0), 'm_washw': (0x5A4A42, 0.85, 0.0), 'm_washc': (0x5C646C, 0.85, 0.0), 'm_line': (0x9CC8FF, 0.6, 0.0),
    'm_winc': (0x30363C, 0.5, 0.0), 'm_winw': (0x3A3732, 0.6, 0.0),
})

NORTH = [(400, 660, 790, 640), (675, 910, 1210, 760), (925, 1165, 1590, 860), (1180, 1640, 1960, 900), (1655, 1960, 1650, 880), (1975, 2220, 1150, 760), (2235, 2440, 720, 620)]
SOUTH = [(330, 620, 380, 520), (635, 1010, 640, 640), (1025, 1290, 860, 700), (1305, 1660, 1080, 740), (1675, 1950, 1310, 760), (1965, 2240, 980, 700), (2255, 2440, 560, 560)]
DOCK_ROWS = [300, 358, 416, 474]  # the decks of the docks
DOCK_TOP = 540


def rail(m, a, b, side, h=1.1):
    """A handrail along x from a to b at height a[1]: two bars and posts, on the edge z."""
    (x0, y, z), (x1, _, _) = a, b
    m.box((x0, y + h - .06, z - .04), (x1, y + h, z + .04), 'm_steel')
    m.box((x0, y + h * .5 - .03, z - .03), (x1, y + h * .5 + .03, z + .03), 'm_steel')
    n = max(2, int(abs(x1 - x0) / 4))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        m.box((x - .04, y, z - .04), (x + .04, y + h, z + .04), 'm_steel')


# ------------------------------------------------------------------ the cold bank

def face(y):
    """Where the cliff of the north bank stands at the height y."""
    return 176 if y < DOCK_TOP else 176 + (y - DOCK_TOP) * .115


def lip(m, x, H, za, zb):
    """The edge of a step that looks to the port (x-): a dark shoe, a line of light over it, broken once."""
    a, b = min(za, zb) + 12, max(za, zb) - 12
    c = a + (b - a) * .42
    m.box((x - 4, H - 15, a), (x + 6, H - 3, b), 'm_dark')
    for p, q in ((a + 6, c - 14), (c + 14, b - 6)):
        m.box((x - 6, H - 4, p), (x + 3, H + 2, q), 'm_lamp')


def floors(m, R, x0, x1, z0, z1, zc, zd, y0, y1, tip, mat, walls, share=1):
    """Bands of real windows, a floor each four metres: the only thing on the mountain that has a man's size.
    x0..x1, z0..z1 at the foot of a stratum, tip and zc..zd at its top; walls: which sides get a band."""
    H = y1 - y0
    for w in walls:
        if R.random() > share:
            continue
        h0 = y0 + H * R.uniform(.12, .5)
        h1 = h0 + R.choice((17, 25, 34, 42))
        t0, t1 = (h0 - y0) / H, (h1 - y0) / H
        a, b = R.uniform(.06, .3), R.uniform(.55, .94)
        X = lambda s, t: (x0 + tip * t) + (x1 - x0 - 2 * tip * t) * s
        Za, Zb = (lambda t: z0 + (zc - z0) * t), (lambda t: z1 + (zd - z1) * t)
        Z = lambda s, t: Za(t) + (Zb(t) - Za(t)) * s
        if w in 'NS':
            f, e = (Zb, 1) if w == 'N' else (Za, -1)
            p = lambda s, t, y, k: (X(s, t), y, f(t) + e * k)
        else:
            e = -1 if w == 'W' else 1
            p = lambda s, t, y, k: ((x0 + tip * t if w == 'W' else x1 - tip * t) + e * k, y, Z(s, t))
        m.hexa([p(a, t0, h0, -2), p(b, t0, h0, -2), p(b, t0, h0, 1.2), p(a, t0, h0, 1.2)], [p(a, t1, h1, -2), p(b, t1, h1, -2), p(b, t1, h1, 1.2), p(a, t1, h1, 1.2)], mat)


def north_bank(m, NORTH, ribs=(), lips=False):
    """The cold bank: slices along the rift, docks in the cliff, terraces towards the city."""
    R, steps, Rw = m.r, [], random.Random(401)
    for k, (x0, x1, H, deep) in enumerate(NORTH):
        W = x1 - x0
        near = lambda j: NORTH[j][2] if 0 <= j < len(NORTH) else 0
        ends = lambda y1: ('W' if y1 > near(k - 1) * .92 else '') + ('E' if y1 > near(k + 1) * .92 else '')
        if H < DOCK_TOP + 60:
            steps.append((x0, H, low_slice(m, 1, k, NORTH)))
            continue
        # The foot: a plain wall behind the gallery, then a blind wall. The eye rests here; the docks above get all of it.
        m.stratum((x0, 176, x1, 170 + deep), (x0 + 4, 176, x1 - 4, 150 + deep), -60, 96, walls='S' + ends(96), roof=0, at={'S': {'mouths': 1, 'lamps': 3}})
        m.stratum((x0 + 6, 178, x1 - 6, 120 + deep), (x0 + 8, 178, x1 - 8, 70 + deep), 96, DOCK_ROWS[0] - 12, walls='S' + ends(290), roof=0, at={'S': {'mouths': 1, 'lamps': 3}, 'W': {'bay': 120}, 'E': {'bay': 120}})
        n = max(2, round(W / 118))
        for i in range(n + 1):
            x = x0 + 14 + (W - 28) * i / n
            m.hexa([(x - 13, 92, 152), (x + 13, 92, 152), (x + 13, 92, 184), (x - 13, 92, 184)], [(x - 8, 292, 162), (x + 8, 292, 162), (x + 8, 292, 184), (x - 8, 292, 184)], 'm_hull')
        for i in range(n):
            u0, u1 = x0 + 14 + (W - 28) * i / n + 17, x0 + 14 + (W - 28) * (i + 1) / n - 17
            y = 100
            for h in R.choice(((96, 70), (60, 110), (174,), (120, 48))):
                m.box((u0, y, 170), (u1, y + h, 180), R.choice(('m_hull', 'm_hull', 'm_dark')), 0)
                y += h + 7
            if R.random() < .34:
                # A cargo shaft from the docks down to the road of the barges.
                m.box((u0 + 8, 96, 158), (u0 + 22, 296, 172), 'm_dark')
                m.box((u0 + 14.6, 104, 157), (u0 + 15.4, R.choice((170, 230)), 158.4), 'm_line')
        # The docks: a deep shelf cut into the cliff, four decks, fins that carry the wall above.
        m.box((x0 + 8, DOCK_ROWS[0] - 14, 250), (x1 - 8, DOCK_TOP + 4, 40 + deep), 'm_dark')
        m.stratum((x0 + 8, 250, x1 - 8, 60 + deep), (x0 + 10, 250, x1 - 10, 20 + deep), DOCK_ROWS[0] - 14, DOCK_TOP, walls='S' + ends(DOCK_TOP), roof=0, at={'S': {'mouths': 1, 'lamps': 3}})
        for y in DOCK_ROWS + [DOCK_TOP - 8]:
            m.box((x0 + 6, y - 9, 170), (x1 - 6, y, 252), 'm_hull')
            m.box((x0 + 6, y - 9.4, 166), (x1 - 6, y - 5, 171), 'm_dark')
        cells = docks(NORTH[k])
        for x in [c - 38 for c in cells[::2]] + [cells[-1] + 38]:
            m.hexa([(x - 5, 282, 156), (x + 5, 282, 156), (x + 5, 282, 252), (x - 5, 282, 252)], [(x - 5, DOCK_TOP + 14, 166), (x + 5, DOCK_TOP + 14, 166), (x + 5, DOCK_TOP + 14, 252), (x - 5, DOCK_TOP + 14, 252)], 'm_pale' if R.random() < .3 else 'm_hull')
        # Above the docks: stores, then offices; the cliff leans away, the back goes down to the city in terraces.
        lv = [DOCK_TOP + 4]
        while H - lv[-1] > 330:
            lv.append(lv[-1] + R.uniform(210, 300) * (1.15 if len(lv) == 1 else 1))
        lv = lv[:-1] + [H] if H - lv[-1] < 130 and len(lv) > 1 else lv + [H]
        out = 20 + deep
        for i, (y0, y1) in enumerate(zip(lv, lv[1:])):
            back = max(face(y1) + 150, out - (.30 + R.uniform(-.05, .09)) * (y1 - y0))
            tip = 6 + 11 * i
            m.stratum((x0 + tip, face(y0) + 4 * i, x1 - tip, out), (x0 + tip + 6, face(y1) + 4 * i, x1 - tip - 6, back), y0, y1, walls='NS' + ends(y1), roof=0,
                      at={'N': {'lamps': 3, 'bay': 92, 'slats': .1}, 'S': {'lamps': 3}, 'W': {'bay': 120, 'lamps': 3}, 'E': {'bay': 120, 'lamps': 3}}, rows=(60, 110, 170, 260), bay=120)
            floors(m, Rw, x0 + tip, x1 - tip, face(y0) + 4 * i, out, face(y1) + 4 * i, back, y0, y1, 6, 'm_winc', 'NSNS' + ends(y1) * 3)
            step = R.uniform(34, 70)
            a, b = (back - step, back) if i + 2 < len(lv) else (face(y1) + 14, back)
            m.plant((x0 + tip + 10, a, x1 - tip - 10, b), y1, 3 if i + 2 < len(lv) else 5)
            if i + 2 < len(lv) and (i + k) % 2:
                m.box((x0 + tip + 20, y1 - 3, back - 3), (x1 - tip - 20, y1 + 2, back + 3), 'm_lamp')
            out = back - step
        steps.append((x0, H, 11 * (len(lv) - 2) + 12))
        if lips:
            lip(m, x0 + 6 + 11 * (len(lv) - 2) + 8, H, face(H), back)
        # The edge over the cleft: one cold line, broken where the crest steps.
        m.box((x0 + 16, H - 5, face(H) - 4), (x1 - 16, H, face(H) + 5), 'm_line')
    # Ribs by which the foot grows into the city: closed runs of cargo between the works.
    for x, L, w, h in ribs:
        z = 170 + 640 + min(260, 40 + h)
        m.hexa([(x - w / 2, -40, 600), (x + w / 2, -40, 600), (x + w * .3, -40, z + L), (x - w * .3, -40, z + L)], [(x - w * .42, h * 1.7, 600), (x + w * .42, h * 1.7, 600), (x + w * .2, h * .35 + 20, z + L), (x - w * .2, h * .35 + 20, z + L)], 'm_hull' if h % 4 else 'm_pale')
        m.beam((x, h * 1.7 + 2, 620), (x, h * .35 + 22, z + L - 6), 5, 5, 'm_lamp')
    return steps


def low_slice(m, side, k, S):
    """A low step of the mountain, on either bank: a stack of two or three, its deck works."""
    x0, x1, H, deep = S[k]
    R = m.r
    near = lambda j: S[j][2] if 0 <= j < len(S) else 0
    n = 2 if H < 380 else 3
    out = 176 + deep
    for i in range(n):
        y0, y1 = H * i / n - (60 if i == 0 else 0), H * (i + 1) / n
        o1 = out - (.24 + R.uniform(-.05, .08)) * (y1 - max(y0, 0))
        tip = 5 + 8 * i
        z = lambda a, b: (min(side * a, side * b), max(side * a, side * b))
        (za, zb), (zc, zd) = z(176, out), z(176 + 4 * i, o1)
        m.stratum((x0 + tip, za, x1 - tip, zb), (x0 + tip + 5, zc, x1 - tip - 5, zd), y0, y1, walls='NS' + ('W' if y1 > near(k - 1) * .92 else '') + ('E' if y1 > near(k + 1) * .92 else ''), roof=0,
                  bay=110, rows=(45, 80, 130), at={'W': {'lamps': 4, 'mouths': 1 if i == 0 else 0}})
        out = o1 - R.uniform(24, 60)
    m.plant((x0 + 26, min(side * 190, side * (out - 20)), x1 - 26, max(side * 190, side * (out - 20))), H, 6)
    lip(m, x0 + 5 + 8 * (n - 1) + 5, H, side * 190, side * o1)
    return 8 * (n - 1) + 10


NORTH_RIBS = ((470, 300, 60, 70), (610, 190, 44, 46), (800, 420, 78, 96), (1010, 260, 50, 60), (1240, 470, 84, 120), (1420, 300, 56, 74), (1590, 520, 90, 110), (1810, 330, 60, 80), (2060, 420, 72, 84), (2320, 240, 56, 58))
SOUTH_RIBS = ((420, 220, 54, 60), (700, 360, 76, 90), (930, 240, 50, 64), (1150, 300, 64, 70), (1390, 420, 86, 104), (1570, 260, 54, 60), (1780, 330, 66, 78), (1990, 400, 74, 90), (2170, 220, 50, 56), (2350, 180, 46, 44))


def north():
    m = Big('north', 71)
    north_bank(m, NORTH, NORTH_RIBS)
    head(m, 1186, 1634)
    bridges(m, ((946, 1000, 562, 48, -300), (1586, 1636, 640, 60, -320), (1922, 1968, 560, 46, -300)))
    m.done()


def docks(S):
    """The middles of the docks of a slice."""
    x0, x1 = S[0] + 14, S[1] - 14
    n = int((x1 - x0) // 76)
    pad = ((x1 - x0) - n * 76) / 2
    return [x0 + pad + 76 * (i + .5) for i in range(n)]


def head(m, a, b):
    """The upper port. A terminal lies across the tall slice like a bar, over the cleft on one side and over the city on the
    other; it grows out of the slice in steps, as the mountain does, upside down. Two harbours go right through it from the
    west to the east in cold light. Landing decks run out at several heights, a great ship lies broadside at either end (the
    page puts them there, make_mount.py's barge). No boom, no ropes: ships land, stand and leave."""
    F0, C, Z0, Z1, G0, G1 = 1738, 1846, -236, 130, 1700, 1792
    def body(l0, l1, mat='m_hull', inn=0, foot=False):
        """A prism along x: its section by corners (y, z), the lower pair and the upper pair, the greater z first."""
        (p, q), (r, s), x0, x1 = l0, l1, a + inn, b - inn
        m.hexa([(x0, *p), (x0, *q), (x1, *q), (x1, *p)], [(x0, *r), (x0, *s), (x1, *s), (x1, *r)], mat)
        # A cold line at the foot of the step, on both end walls.
        for x, e in ((x0, -1), (x1, 1)) if foot else ():
            y = max(p[0], q[0]) + 5
            m.box((min(x, x + e * 3), y, min(p[1], q[1]) + 8), (max(x, x + e * 3), y + 3, max(p[1], q[1]) - 8), 'm_line')
    # The slice itself goes on up: the core between the two harbours, the watch over the roofs.
    body(((1400, 430), (1480, Z1)), ((1884, 430), (1884, Z1)))
    body(((1884, 428), (1884, 236)), ((1982, 408), (1982, 286)), 'm_hull', 26)
    m.hexa([(a + 20, 1936, 432), (a + 20, 1936, 258), (b - 20, 1936, 258), (b - 20, 1936, 432)], [(a + 20, 1956, 428), (a + 20, 1956, 262), (b - 20, 1956, 262), (b - 20, 1956, 428)], 'm_dark')
    m.box((a + 18, 1941, 256), (b - 18, 1951, 434), 'm_dock')
    for x, n in ((a, -1), (b, 1)):
        Q = [(x, 1400, 430), (x, 1480, Z1), (x, 1884, Z1), (x, 1884, 430)]
        m.dress(Q if n < 0 else [Q[1], Q[0], Q[3], Q[2]], (n, 0, 0), bay=96, rows=(60, 110, 190), belt=False, lamps=5)
    # Steps under the terminal, three to the cleft, two to the city.
    body(((1480, Z1), (1556, -14)), ((F0, Z1), (F0, -22)), foot=True)
    body(((1626, -14), (1652, -122)), ((F0, -14), (F0, -130)), 'm_dark', 16)
    body(((1700, -122), (1706, -230)), ((F0, -122), (F0, Z0)), foot=True)
    body(((1586, 520), (1500, 430)), ((G0, 528), (G0, 430)), foot=True)
    body(((1664, 640), (1640, 520)), ((G0, 648), (G0, 520)), 'm_dark', 16)
    # The two roofs.
    body(((C, Z1), (C, -258)), ((1884, Z1), (1872, -266)))
    body(((G1, 656), (G1, 430)), ((1812, 662), (1828, 430)))
    # The harbours: the lit back walls and ceilings, walls between the bays, ships in most of them.
    m.box((a + 4, F0, Z1 - 3), (b - 4, C, Z1 + 1), 'm_washc')
    m.box((a + 4, C - 1.6, -200), (b - 4, C + 1, Z1), 'm_washc')
    m.box((a - 2, F0 - 1, Z0 + 2), (b + 2, F0 + 1, Z1), 'm_deck')
    m.box((a + 4, G0, 429), (b - 4, G1, 433), 'm_washc')
    m.box((a + 4, G1 - 1.6, 430), (b - 4, G1 + 1, 616), 'm_washc')
    m.box((a - 2, G0 - 1, 430), (b + 2, G0 + 1, 646), 'm_deck')
    n = 6
    w = (b - a - 40) / n
    for i in range(n + 1):
        x = a + 20 + w * i
        m.box((x - 4, F0, 24), (x + 4, C, Z1), 'm_hull')
        m.box((x - 5, F0, 20), (x + 5, C - 34, 25), 'm_dark')
        if i < n:
            m.box((x + 12, C - 12, 60), (x + w - 12, C - 8, 65), 'm_dock')
            m.box((x + 8, F0 + 1, 24), (x + 10, F0 + 1.8, 120), 'm_dock')
            m.box((x + w - 10, F0 + 1, 24), (x + w - 8, F0 + 1.8, 120), 'm_dock')
            if i % 6 != 2:
                craft(m, x + w / 2, F0 + 1, 34, (74, 62, 0, 82, 70, 58)[i], i)
            if i % 6 != 4:
                craft(m, x + w / 2, G0 + 1, 470, (84, 66, 90, 72, 0, 80)[i], i + 9)
    # The watch and the offices over the bays; boxes of twelve metres in stacks, lanes between them.
    m.box((a + 6, C - 34, Z1 - 5), (b - 6, C - 13, Z1 - 2.6), 'm_winc')
    m.box((a + 6, G1 - 30, 432), (b - 6, G1 - 13, 434.6), 'm_winc')
    m.box((a - 1, 1756, 300), (a + 1, 1790, 420), 'm_winc'), m.box((b - 1, 1756, 300), (b + 1, 1790, 420), 'm_winc')
    Rb = random.Random(77)
    for i in range(n):
        for z in (-222, -216, -26, -19.6) + ((10,) if i % 2 else ()):
            x = a + 26 + w * i
            while x < a + 20 + w * (i + 1) - 14:
                if Rb.random() < .62:
                    m.box((x, F0 + 1, z), (x + 12, F0 + 1 + 2.6 * Rb.choice((1, 1, 2, 3)), z + 2.5), Rb.choice(('m_pale', 'm_steel', 'm_dark', 'm_pale', 'm_dock' if Rb.random() < .08 else 'm_steel')), 0)
                x += 12.8
    for z in (-168, -112, -56, 0):
        m.box((a + 10, C - 5, z - 2.6), (b - 10, C - 1, z + 2.6), 'm_dock')
    for z in (480, 540, 600):
        m.box((a + 10, G1 - 5, z - 2.6), (b - 10, G1 - 1, z + 2.6), 'm_dock')
    for z in (-186, -6):
        m.box((a - 8, F0 + 1, z - .8), (b + 8, F0 + 1.3, z + .8), 'm_line')
    # Pillars along both open sides: the light is seen from the road below and from the city.
    k = 5
    for i in range(k + 1):
        x = a + 14 + (b - a - 28) * i / k
        t = 13 if i in (0, k) else 8
        m.hexa([(x - t, F0, Z0 + 4), (x + t, F0, Z0 + 4), (x + t, F0, Z0 + 36), (x - t, F0, Z0 + 36)], [(x - t, C, Z0 - 14), (x + t, C, Z0 - 14), (x + t, C, Z0 + 40), (x - t, C, Z0 + 40)], 'm_hull')
        m.hexa([(x - t, G0, 612), (x + t, G0, 612), (x + t, G0, 642), (x - t, G0, 642)], [(x - t, G1, 606), (x + t, G1, 606), (x + t, G1, 652), (x - t, G1, 652)], 'm_hull')
    # The rims of the mouths: thick dark lips, light under the upper ones.
    m.box((a - 7, C - 1, Z0 - 28), (b + 7, C + 11, Z0 - 10), 'm_dark')
    m.box((a + 4, C - 4, Z0 - 24), (b - 4, C - 1, Z0 - 14), 'm_dock')
    m.box((a - 7, G1 - 1, 650), (b + 7, G1 + 10, 668), 'm_dark')
    m.box((a + 4, G1 - 4, 654), (b - 4, G1 - 1, 662), 'm_dock')

    def leaf(x0, z0, x1, z1, y, way, L=0, seed=0, thin=.8):
        """A landing deck: thick at the mountain, thin outside, a cold line round its edge, a disc, a ship across the way."""
        cx, cz, h = (x0 + x1) / 2, (z0 + z1) / 2, 34
        c = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        out = {'x-': (0, 3), 'x+': (1, 2), 'z-': (0, 1), 'z+': (2, 3)}[way]
        pull = lambda q, i, k_: ((q[0], cz + (q[1] - cz) * k_) if way[0] == 'x' else (cx + (q[0] - cx) * k_, q[1])) if i in out else q
        hi = [pull(q, i, thin) for i, q in enumerate(c)]
        lo = [pull(q, i, thin - .1) for i, q in enumerate(c)]
        m.hexa([(p[0], y - (9 if i in out else h), p[1]) for i, p in enumerate(lo)], [(p[0], y, p[1]) for p in hi], 'm_hull')
        for i in range(4):
            p, q = hi[i], hi[(i + 1) % 4]
            if not (i in out or (i + 1) % 4 in out):
                continue
            # Under the edge, not on it: a man on the deck sees the city over it.
            m.beam((p[0], y - 3.4, p[1]), (q[0], y - 3.4, q[1]), 3.2, 3.2, 'm_dock' if i in out and (i + 1) % 4 in out else 'm_line')
        px, pz = (cx * .5 + (x0 if way == 'x-' else x1 if way == 'x+' else cx) * .5, cz * .5 + (z0 if way == 'z-' else z1 if way == 'z+' else cz) * .5)
        m.tube((px, y, pz), (px, y + 1.6, pz), 42, 'm_dark', 8)
        if L:
            craft(m, px, y + 2, pz - L / 2, L, seed)
    # Out of the ends, where the ways of the ships come in; lower ones from the core.
    leaf(a - 170, -206, a, 104, F0, 'x-', 74, 7, .62), leaf(b, -206, b + 170, 104, F0, 'x+', 0, 8, .62)
    leaf(a - 150, 170, a, 330, 1580, 'x-', 96, 3), leaf(b, 190, b + 160, 350, 1610, 'x+', 104, 4)
    leaf(a - 120, 440, a, 600, G0, 'x-', 82, 5), leaf(b, 440, b + 120, 600, G0, 'x+', 82, 6)
    # Over the cleft and over the city.
    leaf(a + 26, -420, a + 176, Z0, 1722, 'z-', 92, 2), leaf(b - 190, -372, b - 40, -130, 1652, 'z-', 100, 1)
    leaf(a + 40, 648, a + 190, 830, G0, 'z+', 96, 4), leaf(b - 200, 528, b - 40, 770, 1610, 'z+', 104, 2)
    # Short thick arms that hold the great ship at either end.
    for x, e in ((a - 170, -1), (b + 170, 1)):
        for z in (-140, -50, 40):
            m.box((min(x - e * 30, x + e * 16), F0 - 42, z - 9), (max(x - e * 30, x + e * 16), F0 - 10, z + 9), 'm_dark')
            m.box((min(x + e * 2, x + e * 14), F0 - 9.6, z - 7), (max(x + e * 2, x + e * 14), F0 - 7, z + 7), 'm_line')
    m.mast(a + 114, 1950, 350, 44 if a < 1400 else 24, 9)
    m.mast(b - 94, 1950, 360, 34 if a < 1400 else 20)


def bridges(m, runs):
    """Three closed runs across the cleft, all over the corridor of small ships: ore to the furnaces, metal back, people."""
    for x0, x1, y, h, zs in runs:
        for z0, z1 in ((zs, 230),):
            m.box((x0, y, z0), (x1, y + h, z1), 'm_hull')
            n = 11
            for i in range(n + 1):
                z = z0 + (z1 - z0) * i / n
                m.box((x0 - 3, y - 4, z - 3), (x1 + 3, y + h + 4, z + 3), 'm_dark')
            for x in (x0 - 1.4, x1 + .2):
                m.box((x, y + h * .5, z0 + 60), (x + 1.2, y + h * .5 + 2.6, z1 - 60), 'm_line')
            m.box((x0 + 6, y - 9, z0 + 20), (x1 - 6, y, z1 - 20), 'm_dark')
            m.stratum((x0 - 26, z0 - 66, x1 + 26, z0 + 26), (x0 - 12, z0 - 56, x1 + 12, z0 + 20), 150, y + h + 34, walls='NSEW', roof=0, bay=40, lamps=2, rows=(40, 80, 130), belt=False)
            m.box((x0 - 13, y + h + 26, z0 + 18), (x1 + 13, y + h + 31, z0 + 24), 'm_line')


# ------------------------------------------------------------------ the hot bank

def south_bank(m, SOUTH, ribs=(), lips=False):
    """The warm bank: furnaces at the edge, over them stores of metal in terraces towards the city."""
    R, steps, Rw = m.r, [], random.Random(402)
    for k, (x0, x1, H, deep) in enumerate(SOUTH):
        near = lambda j: SOUTH[j][2] if 0 <= j < len(SOUTH) else 0
        ends = lambda y1: ('W' if y1 > near(k - 1) * .92 else '') + ('E' if y1 > near(k + 1) * .92 else '')
        z0 = -170 - deep
        if H < 330:
            steps.append((x0, H, low_slice(m, -1, k, SOUTH)))
            continue
        lv = [-60, 150]
        while H - lv[-1] > 330:
            lv.append(lv[-1] + R.uniform(190, 270))
        lv = lv[:-1] + [H] if H - lv[-1] < 110 and len(lv) > 2 else lv + [H]
        front, back = -178, z0
        for i, (y0, y1) in enumerate(zip(lv, lv[1:])):
            f1 = front - (0 if i == 0 else (y1 - y0) * (.16 if i == 1 else .07))
            b1 = min(f1 - 150, back + (y1 - max(y0, 0)) * (.19 + R.uniform(-.03, .06)))
            tip = 5 + 9 * i
            m.stratum((x0 + tip, back, x1 - tip, front), (x0 + tip + 5, b1, x1 - tip - 5, f1), y0, y1, walls=('S' if i else '') + 'N' + ends(y1), roof=0,
                      at={'S': {'lamps': 1, 'bay': 74, 'slats': .42}, 'N': {'lamps': 3, 'mouths': 1 if i == 0 else 0}, 'W': {'bay': 120}, 'E': {'bay': 120}}, rows=(45, 80, 130, 200), bay=115)
            if i:
                floors(m, Rw, x0 + tip, x1 - tip, back, front, b1, f1, y0, y1, 5, 'm_winw', 'SNSN' + ends(y1) * 2, .75)
            sf, sb = R.uniform(4, 14), R.uniform(22, 48)
            if i + 2 < len(lv):
                m.plant((x0 + tip + 8, b1, x1 - tip - 8, b1 + sb), y1, 3)
                front, back = f1 - sf, b1 + sb
                if (i + k) % 2:
                    m.box((x0 + tip + 20, y1 - 3, b1 - 3), (x1 - tip - 20, y1 + 2, b1 + 3), 'm_lamp')
            else:
                m.plant((x0 + tip + 8, b1 + 10, x1 - tip - 8, f1 - 10), y1, 6)
                m.box((x0 + tip + 10, y1 - 7, f1 - 5), (x1 - tip - 10, y1, f1 + 5), 'm_lamp')
                steps.append((x0, H, tip + 5))
                if lips:
                    lip(m, x0 + tip + 7, H, b1, f1)
    for x, L, w, h in ribs:
        m.hexa([(x - w * .3, -40, -900 - L), (x + w * .3, -40, -900 - L), (x + w / 2, -40, -560), (x - w / 2, -40, -560)], [(x - w * .2, h * .35 + 20, -900 - L), (x + w * .2, h * .35 + 20, -900 - L), (x + w * .42, h * 1.7, -560), (x - w * .42, h * 1.7, -560)], 'm_hull' if h % 4 else 'm_pale')
        m.beam((x, h * .35 + 22, -894 - L), (x, h * 1.7 + 2, -580), 5, 5, 'm_lamp')
    return steps


def south():
    m = Big('south', 73)
    south_bank(m, SOUTH, SOUTH_RIBS)
    m.done()


def furnace():
    """One furnace: a slot, its hood, a bright channel down to the ladle over the rift. x 0 the middle, z 0 the wall, + the cleft."""
    m = Big('furnace', 77)
    # The mouth: 62 × 20 m, deep; hot walls round it.
    m.box((-60, 0, -8), (60, 22, 34), 'm_deck')
    for s in (-1, 1):
        m.hexa([(s * 34, 22, -6), (s * 58, 22, -6), (s * 58, 22, 30), (s * 34, 22, 22)], [(s * 34, 66, -6), (s * 56, 78, -6), (s * 56, 78, 24), (s * 34, 66, 18)], 'm_hull')
        m.box((s * 31, 22, -6), (s * 34.4, 50, 6), 'm_washw')
        m.box((s * 31.4, 22, 6), (s * 34.4, 50, 21), 'm_dark')
    m.box((-34, 22, -7), (34, 50, -3), 'm_fire')
    m.box((-34, 21.9, -4), (34, 22.6, 5), 'm_washw')
    for x in (-20, -7, 7, 20):
        m.box((x - 1.6, 22, -3.4), (x + 1.6, 50, 1), 'm_dark')
    # The hood, drawn in to the ducts.
    m.hexa([(-36, 50, -6), (36, 50, -6), (36, 50, 26), (-36, 50, 26)], [(-22, 106, -6), (22, 106, -6), (22, 106, 12), (-22, 106, 12)], 'm_hull')
    m.box((-34, 49.4, -4), (34, 50.2, 8), 'm_washw')
    for i in range(5):
        t = (i + .5) / 5
        w, z = 36 - 14 * t, 26 - 14 * t
        m.box((-w - 1, 50 + 56 * t, -5), (w + 1, 52.4 + 56 * t, z + 1.8), 'm_dark')
    m.box((-24, 104, -8), (24, 132, 15), 'm_dark', 3)
    # What runs out: a channel in the deck, a lip, a fall into the ladle's tower.
    m.box((-1.8, 22, 0), (1.8, 22.9, 36), 'm_fire')
    for s in (-1, 1):
        m.box((s * 1.8, 22, 0), (s * 4.4, 24, 36), 'm_dark')
    m.box((-1.3, -26, 35.6), (1.3, 22.8, 36.6), 'm_fire')
    m.box((-15, -48, 26), (15, -26, 52), 'm_dark', 4)
    m.box((-11, -26.4, 30), (11, -25.6, 48), 'm_fire')
    for s in (-1, 1):
        m.box((s * 15, -60, 30), (s * 19, 30, 34), 'm_steel')
        m.box((s * 15, -60, 44), (s * 19, 30, 48), 'm_steel')
    m.box((-20, 27, 29), (20, 31, 49), 'm_steel')
    # People: decks with rails, a stair tower, cold small lamps.
    for y in (22, 66):
        z = 34 if y == 22 else 27
        for a, b in ((-60, -20), (20, 60)):
            if y == 66:
                m.box((a, y - .8, 14), (b, y, z), 'm_steel')
            rail(m, (a, y, z - .3), (b, y, z - .3), 1)
            m.box((a + 4, y + 3.2, z - 1.6), (a + 16, y + 3.5, z - 1.2), 'm_line')
    m.box((46, 22, 26), (54, 92, 33), 'm_dark')
    for y in range(26, 90, 8):
        m.box((45.6, y, 32.6), (54.4, y + .5, 33.4), 'm_line')
    m.done()


# ------------------------------------------------------------------ the thresholds

def sill():
    """The trading giant that stands over the rift: two feet 524 m apart, a long house between them, ships' gates in the belly."""
    m = Big('sill', 79)
    R = m.r
    for s in (-1, 1):
        a, b = (262, 351) if s > 0 else (-351, -262)
        lo = (-150, a - (0 if s > 0 else 26), 150, b + (26 if s > 0 else 0))
        m.stratum(lo, (-132, a, 132, b), -60, 116, walls='NSEW', roof=0, bay=64, lamps=2, rows=(40, 70, 110), belt=False)
    m.stratum((-169, -351, 169, 351), (-150, -364, 150, 364), 110, 172, walls='EWNS', roof=0, bay=88, lamps=4, rows=(30, 50), belt=False)
    m.stratum((-130, -330, 130, 60), (-96, -262, 96, 20), 172, 236, walls='EWNS', roof=4, bay=92, lamps=4, rows=(30, 60), belt=False)
    # The long window of the halls, both faces; ribs over it.
    for x in (-166, 166):
        q = 1 if x > 0 else -1
        m.box((x - 4, 141, -300), (x + 4, 151, 300), 'm_dark')
        m.box((x - 4 + q * 1.5, 143, -296), (x + 4 + q * 1.5, 148, 296), 'm_dock')
        for z in range(-300, 301, 50):
            m.box((x - 9, 112, z - 4), (x + 9, 170, z + 4), 'm_hull')
    # The belly: girders across the rift, a warm line where cargo hangs.
    for z in range(-240, 241, 60):
        m.box((-160, 98, z - 5), (160, 111, z + 5), 'm_dark')
    for x in (-110, 0, 110):
        m.box((x - 5, 94, -255), (x + 5, 100, 255), 'm_steel')
        m.box((x - 1, 93.4, -240), (x + 1, 94.2, 240), 'm_lamp')
    m.mast(40, 172, 220, 120, 6)
    m.plant((-140, 70, 140, 340), 172, 4)
    m.done()


# ------------------------------------------------------------------ what is seen from 300 m and from 60 m

def craft(m, x, y, z, L, seed, turn=1):
    """A freighter in a dock, by its shape only: a long body, cheeks, two engines. Its nose looks out (-z)."""
    w, h = L * .20, L * .13
    z0, z1 = z, z + L
    m.hexa([(x - w * .34, y + 2.4, z0), (x + w * .34, y + 2.4, z0), (x + w, y + 2, z0 + L * .42), (x - w, y + 2, z0 + L * .42)], [(x - w * .26, y + 2.4 + h * .45, z0 + 1), (x + w * .26, y + 2.4 + h * .45, z0 + 1), (x + w * .7, y + 2 + h, z0 + L * .42), (x - w * .7, y + 2 + h, z0 + L * .42)], 'm_pale')
    m.hexa([(x - w, y + 2, z0 + L * .42), (x + w, y + 2, z0 + L * .42), (x + w * .9, y + 2.6, z1), (x - w * .9, y + 2.6, z1)], [(x - w * .7, y + 2 + h, z0 + L * .42), (x + w * .7, y + 2 + h, z0 + L * .42), (x + w * .6, y + 2 + h * .9, z1), (x - w * .6, y + 2 + h * .9, z1)], 'm_pale')
    for s in (-1, 1):
        m.box((x + s * w * .85, y + 2.4, z0 + L * .5), (x + s * w * 1.5, y + 2.4 + h * .62, z1 - 2), 'm_steel', 1.2)
        m.box((x + s * w * .6 - .5, y, z0 + L * .3), (x + s * w * .6 + .5, y + 3, z0 + L * .3 + 1), 'm_dark')
        m.box((x + s * w * .6 - .5, y, z0 + L * .8), (x + s * w * .6 + .5, y + 3, z0 + L * .8 + 1), 'm_dark')
    m.box((x - w * .2, y + 2.4 + h * .42, z0 + 2), (x + w * .2, y + 2.4 + h * .6, z0 + 5), 'm_dark')


def dock(name, seed, kind):
    """One dock: 72 m wide, 44 m high, 78 deep; x 0 the middle, y 0 the deck, z 0 the lip, + into the cliff."""
    m = Big(name, seed)
    R = m.r
    if kind == 'shut':
        m.box((-37, 0, 16), (37, 50, 20), 'm_dark')
        for i in range(9):
            x = -33 + i * 8.25
            m.box((x - 1.5, 0, 12.6), (x + 1.5, 48, 17), 'm_hull')
        for y in (12, 25, 38):
            m.box((-36, y, 11.6), (36, y + 1.4, 17), 'm_steel')
        m.box((-36, 47, 9), (36, 50, 17), 'm_dark')
        m.box((22, 0, 11), (25, 3.2, 12.7), 'm_line')
        m.box((-30, 6, 11.9), (-10, 6.5, 12.5), 'm_lamp')
        rail(m, (-36, 0, .5), (36, 0, .5), 1)
        m.done()
        return
    # The box: back wall and ceiling stand in cold light, ribs along the sides.
    m.box((-37, 0, 74), (37, 49, 78), 'm_washc')
    m.box((-37, 46.5, 6), (37, 49, 76), 'm_washc')
    for s in (-1, 1):
        m.box((s * 35.4, 0, 6), (s * 38, 49, 76), 'm_washc')
        for z in (10, 28, 46, 64):
            m.box((s * 32.6, 0, z - 1.6), (s * 36, 47, z + 1.6), 'm_dark')
    m.box((-37, 38, 0), (37, 49, 5), 'm_dark')
    m.box((-34, 37.2, 1.2), (34, 38, 3.4), 'm_dock')
    for z in (18, 36, 54):
        m.box((-28, 45.4, z - 1.1), (28, 46.4, z + 1.1), 'm_dock')
        m.box((-33, 42.6, z + 5), (33, 44.6, z + 7), 'm_dark')
    # The deck runs out over the drop; its edge is marked, a rail but in the middle, where ships go.
    m.box((-36, -2.6, -14), (36, 0, 8), 'm_deck')
    m.box((-36, -1.6, -14.5), (36, -.6, -14), 'm_line')
    for a, b in ((-36, -22), (22, 36)):
        rail(m, (a, 0, -13.6), (b, 0, -13.6), 1)
    m.box((-22, .02, -13), (-21.4, .1, 60), 'm_lamp')
    m.box((21.4, .02, -13), (22, .1, 60), 'm_lamp')
    # A watch cabin over the left side, a way along the wall with a rail.
    m.box((-36, 15, 8), (-24, 21, 20), 'm_hull', 1)
    m.box((-34, 17, 7.6), (-24.6, 19.4, 8.2), 'm_dock')
    m.box((26, 14, 8), (35, 14.5, 70), 'm_steel')
    if kind == 'ship':
        craft(m, R.uniform(-3, 3), 0, 6, 54, seed)
    else:
        for i in range(9):
            x, z, n = -27 + 13.4 * (i % 5), 24 + 17 * (i // 5) + R.uniform(-2, 2), R.randint(1, 3)
            if abs(x) < 5:
                continue
            for j in range(n):
                m.box((x - 6, 2.7 * j + .1, z - 1.3 - 1.4), (x + 6, 2.7 * j + 2.7, z + 1.3 - 1.4), R.choice(('m_pale', 'm_steel', 'm_hull')))
        for x in (-31, 31):
            m.box((x - 1, 0, 24), (x + 1, 33, 26), 'm_steel')
        m.box((-32, 32, 23), (32, 35.5, 27), 'm_steel')
        m.box((-6, 24, 23.6), (4, 32, 26.4), 'm_dark')
    m.done()


def walk(name, stop):
    """60 m of the open gallery: x -30…30, y 0 the line's level (the floor of a car), z 0 the line, + the cliff (at 26). Two beams over the cars, a roof, a floor for people."""
    m = Big(name, 83)
    m.box((-30, 11.5, -17), (30, 14.5, 28), 'm_hull')
    m.box((-30, 9.4, -17.6), (30, 12.4, -15), 'm_dark')
    m.box((-30, 10.9, -15), (30, 11.5, 27), 'm_washc')
    for x in (-15, 15):
        m.hexa([(x - 1.6, -46, 24), (x + 1.6, -46, 24), (x + 1.6, -46, 30), (x - 1.6, -46, 30)], [(x - 1.6, -5, -17), (x + 1.6, -5, -17), (x + 1.6, 0, 30), (x - 1.6, 0, 30)], 'm_dark')
        m.box((x - 1.1, -5, -17), (x + 1.1, 12, -14.6), 'm_hull')
        m.box((x - 1.4, 8.6, -15), (x + 1.4, 11, 28), 'm_dark')
    for z in (-5, 5):
        m.box((-30, 4.4, z - .7), (30, 6.2, z + .7), 'm_steel')
        for x in (-15, 15):
            m.box((x - .5, 6, z - .5), (x + .5, 9, z + .5), 'm_dark')
    # The people's floor, its edge, the lamps a man walks under, a door each 60 m.
    e = 9.4 if stop else 16
    m.box((-30, -1.2, e), (30, 0, 27), 'm_deck')
    m.box((-30, -1.0, e - .12), (30, -.5, e), 'm_line')
    if stop:
        for x in (-22, -8, 6, 20):
            m.box((x, 0, 17), (x + 5, .45, 17.8), 'm_dark')
        m.box((-30, 3.4, 20), (30, 3.8, 26), 'm_dark')
        m.box((-28, 3.2, 20.6), (28, 3.42, 21), 'm_dock')
        for x in (-20, 0, 20):
            m.box((x - 2.2, 0, 25.4), (x + 2.2, 3, 26.2), 'm_dock')
    else:
        rail(m, (-30, 0, e + .2), (30, 0, e + .2), 1)
        m.box((-1.2, 0, 25.6), (1.2, 2.5, 26.3), 'm_dock')
    for x in range(-27, 30, 9):
        m.box((x - 1.3, 3.0, 24.8), (x + 1.3, 3.16, 25.4), 'm_dock')
    m.done()


def bay():
    """The open bay of the gallery at a stop: x -110…110, y 0 the line's level, z 0 the line. The stop's leg stands on the ledge; from its lifts one walks into the mountain."""
    m = Big('bay', 85)
    R = m.r
    m.box((-74, -34, -20), (74, -26.6, 30), 'm_hull', 3)
    m.box((-74, -27.6, -20.4), (74, -26.6, -19.8), 'm_line')
    rail(m, (-74, -26.6, -19.4), (74, -26.6, -19.4), 1)
    for x in (-60, -30, 0, 30, 60):
        m.hexa([(x - 2.4, -50, 22), (x + 2.4, -50, 22), (x + 2.4, -50, 30), (x - 2.4, -50, 30)], [(x - 2.4, -34, -16), (x + 2.4, -34, -16), (x + 2.4, -34, 30), (x - 2.4, -34, 30)], 'm_dark')
    # The door of the mountain: a deep portal, light on its ceiling, people go in on foot, boxes by the side.
    m.box((-24, -26.6, 25), (24, -8, 26.2), 'm_washc')
    for q in (-1, 1):
        m.box((q * 24, -26.6, 16), (q * 31, -4, 28), 'm_hull', 1.5)
        m.box((q * 23.4, -24, 17), (q * 24, -10, 17.8), 'm_line')
    m.box((-31, -8, 14), (31, -1, 28), 'm_hull', 1.5)
    m.box((-22, -8.5, 17), (22, -7.9, 18.2), 'm_dock')
    for x in (-15, -5, 5, 15):
        m.box((x - 3.4, -26.6, 24.6), (x + 3.4, -21.5, 25.4), 'm_dock' if x in (-5, 5) else 'm_dark')
    # The cheeks that end the roof of the gallery.
    for q in (-1, 1):
        m.box((q * 104, -40, -18), (q * 111, 22, 30), 'm_hull', 2)
        m.box((q * 103.4, -20, -18.6), (q * 111.4, 18, -17.6), 'm_dark')
    m.box((-104, 20, 22), (104, 24, 30), 'm_dark')
    for x in range(-92, 100, 23):
        m.box((x - 1.4, -26, 26), (x + 1.4, 20, 27.6), 'm_dark')
        m.box((x + 5, 6, 26), (x + 12, 6.5, 26.6), 'm_dock' if R.random() < .5 else 'm_lamp')
    m.done()


def barge():
    """A great freighter, 380 m: nose to +x, y 0 its middle. The mountain is built for these."""
    m = Big('barge', 87)
    m.prism([(-36, 0), (-20, -27), (20, -27), (36, 0), (30, 26), (-30, 26)], 'x', -190, 150, 'm_pale')
    m.hexa([(150, -27, -20), (150, 0, 36), (150, 26, 30), (150, 26, -30)], [(190, -12, -10), (190, 0, 14), (190, 12, 12), (190, 12, -12)], 'm_steel')
    m.hexa([(150, -27, -20), (150, -27, 20), (150, 0, 36), (150, 0, -36)], [(190, -12, -10), (190, -12, 10), (190, 0, 14), (190, 0, -14)], 'm_steel')
    for i in range(7):
        x = -166 + i * 44
        m.box((x, 24, -25), (x + 34, 38, 25), 'm_dark', 2)
        m.box((x - 5, -28, -21), (x - 3, 27, 21), 'm_dark')
    for s in (-1, 1):
        m.box((-184, -3, s * 34.4), (146, -1.6, s * 36.6), 'm_line')
        m.box((-206, -16, s * 8), (-186, 12, s * 28), 'm_dark', 4)
        m.box((-207, -10, s * 12), (-205.6, 6, s * 24), 'm_dock')
    m.box((112, 26, -9), (140, 42, 9), 'm_hull', 2)
    m.box((134, 34, -8), (140.6, 38, 8), 'm_dock')
    m.done()


def hauler():
    """A freighter of 96 m on its way to a dock: nose to -z, y 0 its keel."""
    m = Big('hauler', 89)
    craft(m, 0, -2, -48, 96, 5)
    for s in (-1, 1):
        m.box((s * 20, 1, 46), (s * 27, 8, 48.6), 'm_dock')
        m.box((s * 29.6, 4, 8), (s * 30.2, 4.8, 12), 'm_lamp' if s > 0 else 'm_line')
    m.box((-4, 6.4, -46.6), (4, 7.6, -45.4), 'm_dock')
    m.done()


if __name__ == '__main__':
    start()
    north(), south()
    sill(), furnace()
    dock('dock_a', 5, 'cargo'), dock('dock_b', 6, 'ship'), dock('dock_c', 7, 'shut'), dock('dock_d', 8, 'cargo')
    walk('walk_way', False), walk('walk_stop', True), bay(), barge(), hauler()
    save('mount', normals=False)
