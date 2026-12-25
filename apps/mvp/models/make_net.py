"""The silhouette that follows from the network of schemes: what is new in it, built by script in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_net.py -- apps/mvp/models

Writes net.glb for the page of the samples (dev/look.html), not for the game:
docs/design/city-update/net-silhouette.md. Metres, x east, y up, z south, y 0 the ground at the foot.

    n_cascade  «Каскад»: it lies on a scarp as water lies on stones. Two slanting banks, between them the steps of the
               decks; under every deck a harbour open from side to side; cargo slides down from deck to deck. Light only
               in thin lines and in belts of floors 4.2 m high: three thousand people a shift, two thousand windows.
    n_heat     a dry tower of a power station, 165 m
    n_tank     a round tank of water
"""
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_grow  # noqa: E402,F401  (adds the materials of the windows)
from make_sil import Big  # noqa: E402
from make_models import save, start  # noqa: E402

SIDES = {'N': (1, 0), 'E': (2, 1), 'S': (3, 2), 'W': (0, 3)}


def line(P, v):
    """A broken line [(at, value)…] read at v."""
    for (a, p), (b, q) in zip(P, P[1:]):
        if v <= b:
            return p + (q - p) * max(0, (v - a) / (b - a))
    return P[-1][1]


def wall_of(lo, hi, y0, y1, side):
    """The four corners of a side of a block and its normal outward."""
    i, j = SIDES[side]
    p = lambda r, k, y: (r[k][0], y, r[k][1])
    Q = (p(lo, i, y0), p(lo, j, y0), p(hi, j, y1), p(hi, i, y1))
    u, v = [Q[1][k] - Q[0][k] for k in range(3)], [Q[3][k] - Q[0][k] for k in range(3)]
    n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
    L = math.sqrt(sum(q * q for q in n)) or 1
    c = [sum(r[k][a] for r in (lo, hi) for k in range(4)) / 8 for a in (0, 1)]
    m = (sum(q[0] for q in Q) / 4 - c[0], sum(q[2] for q in Q) / 4 - c[1])
    g = 1 if n[0] * m[0] + n[2] * m[1] > 0 else -1
    return Q, tuple(g * q / L for q in n)


def flank(m, Q, n, R, W, H, belts):
    """The outer side of a bank: buttresses in one rhythm, between them calm wall, a long gallery along every layer."""
    k = max(2, round(W / 118))
    for i in range(k + 1):
        t = i / k
        w = R.choice((9, 9, 14, 20)) / W
        m.plate(Q, n, max(0, t - w), min(1, t + w), 0, 1, R.choice((16, 22, 30)), 'm_hull' if i % 4 else 'm_pale', cut=5)
        if i < k and W / k > 60:
            a, b = t + 24 / W, t + 1 / k - 24 / W
            r = R.random()
            if r < .34:
                for q in range(int((b - a) * W / 13)):
                    x = a + q * 13 / W
                    m.plate(Q, n, x, x + 2.2 / W, .10, .90, 7, 'm_hull')
            elif r < .6:
                for q in range(3):
                    x = a + (b - a) * (.2 + .3 * q)
                    m.plate(Q, n, x, x + 4.5 / W, 0, R.uniform(.6, 1), 9, 'm_steel')
            elif r < .8:
                v = .14
                while v < .86:
                    m.plate(Q, n, a, b, v, v + 3 / H, 5, 'm_dark')
                    v += 11 / H
    v = R.uniform(.55, .8)
    m.plate(Q, n, 0, 1, v, v + 7 / H, 34, 'm_dark')
    m.plate(Q, n, .02, .98, v + 7 / H, v + 8.2 / H, 35, 'm_steel')
    for _ in range(belts):
        i, w = R.randrange(k), min(W / k - 56, 90)
        if w > 24:
            a, b = i / k + 28 / W, i / k + (28 + w) / W
            v = R.uniform(.2, .5)
            m.plate(Q, n, a, b, v, v + 8.4 / H, 8, 'm_winc')


def skin(m, Q, n, R, belts=0, busy=.5, warm=False, side=False):
    """A wall of a giant: great calm planes; its size is told by joints, thin ribs, pipes, small vents; belts of real floors."""
    W, H = math.dist(Q[0], Q[1]), math.dist(Q[0], Q[3])
    if W < 30 or H < 18:
        return
    if side:
        return flank(m, Q, n, R, W, H, belts)
    # Joints: a shadow line between the lifts of the wall, uneven.
    y = R.uniform(14, 34)
    while y < H - 12:
        m.plate(Q, n, 0, 1, y / H, (y + 1.6) / H, 1.4, 'm_dark')
        y += R.choice((22, 31, 38, 54))
    # Great plates, few, a little proud, their edges cut.
    u = R.uniform(0, 30)
    while u < W - 40:
        w = R.choice((46, 70, 96, 140))
        if R.random() < busy and u + w < W - 6:
            a, b = R.uniform(.04, .5), R.uniform(.55, .97)
            m.plate(Q, n, u / W, (u + w) / W, a, b, R.uniform(3, 9), R.choice(('m_hull', 'm_hull', 'm_pale', 'm_dark')), cut=2.5)
            # What is fixed on it: a ladder of ribs, or a run of pipes, or a line of vents.
            k = R.random()
            if k < .4:
                for i in range(int(w / 9)):
                    x = u + 5 + i * 9
                    m.plate(Q, n, x / W, (x + 1.4) / W, a + .02, b - .02, 11, 'm_hull')
            elif k < .7:
                for i in range(R.randint(2, 4)):
                    x = u + w * R.uniform(.1, .9)
                    m.plate(Q, n, x / W, (x + 3) / W, a * .4, min(.99, b + .03), 12.5, 'm_steel')
            else:
                v = a + 10 / H
                while v < b - 10 / H:
                    m.plate(Q, n, (u + 6) / W, (u + w - 6) / W, v, v + 2.2 / H, 10, 'm_dark')
                    v += 12 / H
        u += w + R.uniform(6, 60)
    # A walk with a rail on brackets: the smallest thing the eye still finds.
    for _ in range(1 + int(W * H / 60000)):
        a, w, v = R.uniform(0, .6), R.uniform(.2, .4), R.uniform(.1, .9)
        m.plate(Q, n, a, min(1, a + w), v, v + 1.2 / H, 13, 'm_steel')
    for _ in range(belts):
        fl = R.choice((2, 2, 3, 4))
        w = R.uniform(50, min(170, W * .7))
        a, v = R.uniform(8, W - w - 8), R.uniform(.12, .86) * (H - fl * 4.2)
        m.plate(Q, n, (a - 4) / W, (a + w + 4) / W, (v - 3) / H, (v + fl * 4.2 + 3) / H, 9, 'm_dark')
        m.plate(Q, n, a / W, (a + w) / W, v / H, (v + fl * 4.2) / H, 10, 'm_winw' if warm else 'm_winc')


def block(m, lo, hi, y0, y1, faces='', mat='m_hull', **o):
    """lo, hi: the plan at the foot and at the head, NW NE SE SW as (x, z)."""
    m.hexa([(x, y0, z) for x, z in lo], [(x, y1, z) for x, z in hi], mat)
    for f in faces:
        Q, n = wall_of(lo, hi, y0, y1, f)
        skin(m, Q, n, m.r, side=f in 'WE' and y1 - y0 > 60 and len(faces) < 4 and abs(lo[0][0]) > 600, **o)


def rect(x0, z0, x1, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


# The steps, from the low one up: height of the deck, the slot of the harbour under it, the parts [x0, x1, front at x0, front at x1, up or down]
TIERS = [
    (130, None, -40, 500, [(-470, -130, 905, 1010, 0), (-118, 262, 1030, 1130, -14), (274, 610, 1040, 925, 8)]),
    (400, (205, 312), 100, 0, [(-606, -262, 560, 640, 0), (-250, 172, 705, 770, 14), (184, 652, 600, 500, -12)]),
    (640, (452, 560), 380, -480, [(-606, -92, 120, 214, 0), (-80, 322, 262, 190, 13), (334, 652, 66, -16, -15)]),
    (890, (690, 806), 610, -1150, [(-606, -312, -380, -335, 0), (-300, 232, -290, -372, 11), (244, 652, -470, -530, -9)]),
]
DEEP = 250
# The banks: the front of the west one and of the east one at every height, a broken slant.
WEST = [(-60, 930), (200, 700), (312, 470), (452, 400), (640, 60), (806, -300), (900, -390), (1130, -640), (1236, -760)]
EAST = [(-60, 700), (205, 560), (330, 260), (452, 210), (650, -120), (700, -440), (806, -500), (985, -790)]


def lip(m, a, b, y, R):
    """The edge of a deck: a dark shoe, a parapet, a broken thread of light. a, b: (x, z), the front is to the south."""
    m.beam((a[0], y - 6, a[1] - 3), (b[0], y - 6, b[1] - 3), 14, 11, 'm_dark')
    m.beam((a[0], y + 1, a[1] - 1), (b[0], y + 1, b[1] - 1), 2, 3.4, 'm_hull')
    t = R.uniform(.02, .1)
    while t < .92:
        e = min(.98, t + R.uniform(.08, .3))
        p = lambda s: (a[0] + (b[0] - a[0]) * s, y - 1.6, a[1] + (b[1] - a[1]) * s + 5.2)
        m.beam(p(t), p(e), 1.6, 1.6, 'm_lamp')
        t = e + R.uniform(.03, .16)


def stacks(m, x0, x1, z0, z1, y, R, n):
    """Cargo on a deck: rows of boxes in lanes, uneven heights; nothing in the way of the slides."""
    for _ in range(n):
        w, d = R.choice(((64, 24), (48, 24), (24, 64), (36, 36))), 0
        x, z, h = R.uniform(x0, x1 - w[0]), R.uniform(z0, z1 - w[1]), R.choice((6, 9, 9, 12, 15, 21))
        m.box((x, y - .5, z), (x + w[0], y + h, z + w[1]), R.choice(('m_hull', 'm_steel', 'm_dark', 'm_pale') if h < 16 else ('m_hull', 'm_dark')), 0)


def slide(m, a, b, w, R):
    """A closed slide of cargo from the edge of a deck down to the next: a dark tube on legs, ribs, one thread of light."""
    m.beam(a, b, w, w * .55, 'm_hull')
    m.beam((a[0], a[1] + w * .3, a[2]), (b[0], b[1] + w * .3, b[2]), w * .5, 3, 'm_dark')
    m.beam((a[0] - w * .52, a[1] + 1, a[2]), (b[0] - w * .52, b[1] + 1, b[2]), 1.2, 1.8, 'm_lamp')
    n = max(3, int(math.dist(a, b) / 34))
    for i in range(1, n):
        t = i / n
        p = [q + (s - q) * t for q, s in zip(a, b)]
        m.box((p[0] - w * .56, p[1] - w * .36, p[2] - 1.6), (p[0] + w * .56, p[1] + w * .36, p[2] + 1.6), 'm_dark')
        if i % 2 and w > 22:
            # A load on its way down: a carriage on the slide.
            q = [u + (s - u) * (t + 13 / math.dist(a, b)) for u, s in zip(a, b)]
            m.beam((p[0] + w * .12, p[1] + w * .3 + 7, p[2]), (q[0] + w * .12, q[1] + w * .3 + 7, q[2]), w * .5, 10, R.choice(('m_pale', 'm_steel', 'm_pale')))
        if i % 3 == 0 and p[1] - b[1] > 30:
            m.box((p[0] - 4, b[1] - 6, p[2] - 4), (p[0] + 4, p[1] - w * .25, p[2] + 4), 'm_dark')


def cascade():
    m = Big('n_cascade', 512)
    R = m.r
    slots = [t[1] for t in TIERS if t[1]]
    for k, (deck, slot, foot, back, parts) in enumerate(TIERS):
        up = TIERS[k + 1] if k + 1 < len(TIERS) else None
        for i, (x0, x1, za, zb, dy) in enumerate(parts):
            y1, lean = deck + dy, .10
            f = lambda y, out=0: (za + out - lean * (y - foot), zb + out - lean * (y - foot))
            quad = lambda y, out=0, z=None: [(x0, back if z is None else z), (x1, back if z is None else z), (x1, f(y, out)[1]), (x0, f(y, out)[0])]
            ends = ('W' if i == 0 and k == 0 else '') + ('E' if i == len(parts) - 1 and k == 0 else '')
            if not slot:
                block(m, quad(foot), quad(y1), foot, y1, 'S' + ends, belts=1, busy=.4, warm=True)
            else:
                s0, s1 = slot
                block(m, quad(foot), quad(s0), foot, s0, 'S', belts=1 if k > 1 else 0, busy=.55)
                # The harbour: a floor that runs out, a wall far behind washed by its own light, leaning fins, a thin line under the ceiling.
                zf0, zf1 = f(s0)
                m.hexa([(x0, s0 - 5, zf0 - 20), (x1, s0 - 5, zf1 - 20), (x1, s0 - 5, zf1 + 52), (x0, s0 - 5, zf0 + 52)], [(x0, s0, zf0 - 20), (x1, s0, zf1 - 20), (x1, s0, zf1 + 58), (x0, s0, zf0 + 58)], 'm_deck')
                m.hexa([(x0, s0, back), (x1, s0, back), (x1, s0, zf1 - DEEP), (x0, s0, zf0 - DEEP)], [(x0, s1, back), (x1, s1, back), (x1, s1, zf1 - DEEP - 10), (x0, s1, zf0 - DEEP - 10)], 'm_dark')
                for q in range(int((x1 - x0) / 26)):
                    # The far wall is a row of narrow bays, each its own shade of light: no lit rectangle.
                    a = x0 + 6 + q * 26
                    z = zf0 + (zf1 - zf0) * (a - x0) / (x1 - x0) - DEEP
                    h = R.choice((24, 40, 60, 84))
                    if R.random() < .75:
                        m.box((a, s0 + 2, z - 4), (a + R.uniform(6, 15), s0 + h, z + 2.5), 'm_washc')
                    m.box((a + 18, s0, z - 4), (a + 21, s1, z + 7), 'm_hull')
                x = x0 + R.uniform(10, 40)
                while x < x1 - 8:
                    z = zf0 + (zf1 - zf0) * (x - x0) / (x1 - x0)
                    m.hexa([(x - 7, s0 - 2, z - 44), (x + 7, s0 - 2, z - 44), (x + 7, s0 - 2, z + 4), (x - 7, s0 - 2, z + 4)], [(x - 4, s1 + 2, z - 60), (x + 4, s1 + 2, z - 60), (x + 4, s1 + 2, z + 16), (x - 4, s1 + 2, z + 16)], R.choice(('m_hull', 'm_hull', 'm_pale')))
                    x += R.choice((96, 128, 150, 186))
                t = 0
                while t < .95:
                    e = min(.99, t + R.uniform(.12, .3))
                    p = lambda s: (x0 + (x1 - x0) * s, s1 - 3, zf0 + (zf1 - zf0) * s - 22)
                    m.beam(p(t), p(e), 2.2, 1.6, 'm_dock')
                    t = e + R.uniform(.02, .1)
                block(m, quad(s1, 26), quad(y1, 26), s1, y1, 'S', belts=2 if k > 1 else 1, busy=.6)
            a, b = (x0, f(y1, 26 if slot else 0)[0]), (x1, f(y1, 26 if slot else 0)[1])
            lip(m, a, b, y1, R)
            # What lies on the deck: from its edge back to the wall of the next step.
            if up:
                zu = max(p[2] if p[0] <= (x0 + x1) / 2 <= p[1] else -1e9 for p in up[4])
                stacks(m, x0 + 14, x1 - 14, zu + 70, min(a[1], b[1]) - 34, y1, R, 26)
            else:
                stacks(m, x0 + 14, x1 - 14, -790, min(a[1], b[1]) - 40, y1, R, 22)
                stacks(m, x0 + 14, x1 - 14, -1130, -880, y1, R, 8)
    # The yard at the foot: lanes of boxes, ways between them, sheds at the ends; here the cargo goes on to the stores.
    for i in range(27):
        x = -452 + i * 39
        z = 1130 + R.uniform(10, 40)
        while z < 1480:
            d, h = R.choice((14, 26, 26, 40)), R.choice((3, 6, 6, 9, 12))
            if R.random() < .78:
                m.box((x, -6, z), (x + 13, h, z + d), R.choice(('m_hull', 'm_steel', 'm_pale', 'm_dark')), 0)
                if R.random() < .6:
                    m.box((x + 14.5, -6, z), (x + 27, R.choice((3, 6, 9)), z + d), R.choice(('m_hull', 'm_steel', 'm_pale')), 0)
            z += d + 4
        if i % 3 == 0:
            for q in (1200, 1310, 1420):
                m.box((x - 5.5, -6, q - .5), (x - 4.5, 27, q + .5), 'm_dark')
                m.box((x - 7, 27, q - 1.4), (x - 3, 28, q + 1.4), 'm_lamp')
    # The slides: from every deck to the one below, no two alike; the eye reads them as falling water.
    for (x, y, z), (X, Yb, Z), w in (((-196, 900, -330), (-150, 652, 60), 34), ((-150, 900, -334), (-104, 652, 40), 20), ((52, 900, -350), (96, 652, 74), 26), ((404, 881, -494), (430, 625, -120), 24),
                                     ((-330, 640, 170), (-390, 402, 470), 24), ((10, 652, 244), (-34, 414, 600), 36), ((52, 652, 238), (12, 414, 580), 20), ((452, 625, 38), (420, 388, 410), 28),
                                     ((-70, 414, 716), (-20, 118, 1000), 38), ((-24, 414, 722), (30, 118, 980), 20), ((-436, 400, 590), (-380, 130, 850), 26), ((360, 388, 560), (398, 138, 880), 26)):
        slide(m, (x, y + 6, z), (X, Yb + 4, Z), w, R)

    # The banks. In layers: where a harbour is, the bank has a gate through it, and the sky is seen from side to side.
    def bank(P, out0, out1, lean, inn, side, seed):
        ys = sorted({-60, P[-1][0], *[v for s in slots for v in s if v < P[-1][0]], *([1010] if P[-1][0] > 1100 else [])})
        s = -1 if side == 'W' else 1
        X = lambda y: (s * (out0 - lean * max(0, y)), s * inn)
        for y0, y1 in zip(ys, ys[1:]):
            x0, x1 = X(y0), X(y1)
            a, b = line(P, y0), line(P, y1)
            void = next((k for k, t in enumerate(TIERS) if t[1] == (y0, y1)), None)
            runs = [(-1150, None)]
            if void is not None:
                part = TIERS[void][4][0 if side == 'W' else -1]
                zf = (part[2] if side == 'W' else part[3]) - .10 * (y0 - TIERS[void][2])
                runs = [(-1150, zf - DEEP + 12)] + ([(zf + 22, None)] if min(a, b) > zf + 70 else [])
            for za, ze in runs:
                e0, e1 = (a, b) if ze is None else (ze, ze)
                if min(e0, e1) - za < 20:
                    continue
                lo, hi = [sorted((x[0], x[1])) for x in (x0, x1)]
                block(m, rect(lo[0], za, lo[1], e0), rect(hi[0], za, hi[1], e1), y0, y1, ('W' if side == 'W' else 'E') + ('S' if ze is None else ''), belts=2 if y0 > 300 and void is None else 1 if void is None else 0, busy=.5)
                # The inner side is seen over the lower decks.
                if y0 > 300 and void is None:
                    Q, n = wall_of(rect(lo[0], za, lo[1], e0), rect(hi[0], za, hi[1], e1), y0, y1, 'E' if side == 'W' else 'W')
                    skin(m, Q, n, R, belts=1, busy=.3)
            # Where the slant breaks there is a ledge with a thread of light along it.
            if void is None and y1 < P[-1][0]:
                x = sorted(x1)
                m.box((x[0] - 4, y1 - 5, b - 16), (x[1] + 4, y1, b + 9), 'm_dark')
        # A stair of lifts up the slant, on the edge that the port sees.
        for (y0, z0), (y1, z1) in zip(P, P[1:]):
            x0, x1 = X(y0)[1] * 1.04 + s * 40, X(y1)[1] * 1.04 + s * 40
            m.beam((x0, y0 + 4, z0 + 5), (x1, y1 + 4, z1 + 5), 16, 13, 'm_pale')
            m.beam((x0 - 9, y0 + 11, z0 + 6), (x1 - 9, y1 + 11, z1 + 6), 1.3, 1.6, 'm_lamp')
    bank(WEST, 930, 0, .135, 618, 'W', 1)
    bank(EAST, 930, 0, .11, 664, 'E', 2)

    # The crown: a slanting beam from bank to bank over the top harbour; under it the sky.
    foot, head = [(-640, 1036), (700, 948)], [(-770, 1236), (812, 1032)]
    z0, z1 = -1120, -836
    lo = [(foot[0][0], foot[0][1], z0), (foot[1][0], foot[1][1], z0), (foot[1][0], foot[1][1], z1), (foot[0][0], foot[0][1], z1)]
    hi = [(head[0][0], head[0][1], z0 + 30), (head[1][0], head[1][1], z0 + 30), (head[1][0], head[1][1], z1 - 44), (head[0][0], head[0][1], z1 - 44)]
    m.hexa(lo, hi, 'm_hull')
    Q = (lo[3], lo[2], hi[2], hi[3])
    u, v = [Q[1][k] - Q[0][k] for k in range(3)], [Q[3][k] - Q[0][k] for k in range(3)]
    n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
    L = math.sqrt(sum(q * q for q in n))
    skin(m, Q, tuple(q / L * (1 if n[2] > 0 else -1) for q in n), R, belts=4, busy=.6)
    for t, w in ((.0, 60), (.31, 26), (.64, 34), (.985, 60)):
        x, y = foot[0][0] + (foot[1][0] - foot[0][0]) * t, foot[0][1] + (foot[1][1] - foot[0][1]) * t
        m.hexa([(x - w, 884, -1100), (x + w, 884, -1100), (x + w, 884, -870), (x - w, 884, -870)], [(x - w * .6, y + 4, -1110), (x + w * .6, y + 4, -1110), (x + w * .6, y + 4, -850), (x - w * .6, y + 4, -850)], 'm_hull')
    for a, b in ((.05, .28), (.34, .47), (.5, .61), (.67, .95)):
        p = lambda s: (foot[0][0] + (foot[1][0] - foot[0][0]) * s, foot[0][1] + (foot[1][1] - foot[0][1]) * s - 1, z1 - 14)
        m.beam(p(a), p(b), 2.4, 1.8, 'm_dock')
    # On the beam: the house of those who lead the ships in, vents, masts.
    top = lambda x: head[0][1] + (head[1][1] - head[0][1]) * (x - head[0][0]) / (head[1][0] - head[0][0])
    m.hexa([(-700, top(-700) - 12, -1060), (-520, top(-520) - 12, -1060), (-520, top(-520) - 12, -900), (-700, top(-700) - 12, -900)], [(-690, 1254, -1050), (-540, 1254, -1050), (-556, 1254, -912), (-690, 1254, -912)], 'm_pale')
    m.box((-684, 1238, -916), (-560, 1246.4, -906), 'm_winc')
    for i in range(9):
        x = -420 + i * 128 + R.uniform(-30, 30)
        w, h = R.uniform(24, 70), R.uniform(10, 26)
        m.box((x, top(x + w) - 14, -1050 + R.uniform(0, 60)), (x + w, top(x) + h, -900 - R.uniform(0, 40)), R.choice(('m_dark', 'm_hull', 'm_steel')), 3)
    for x, h in ((-640, 40), (-606, 26), (120, 60), (690, 90), (724, 54)):
        m.mast(x, top(x) if x > -520 else 1252, -980, h, 5)
    # Line 5 goes through the low steps: its gates in both banks.
    for s, z in ((-1, 60), (1, -190)):
        x = s * (930 - .12 * 70)
        m.box((x - 8, 56, z - 26), (x + 8, 92, z + 26), 'm_pale')
        m.box((x - 9 if s < 0 else x + 1, 62, z - 19), (x - 1 if s < 0 else x + 9, 86, z + 19), 'm_dark')
        m.box((x - 10, 86, z - 18), (x + 10, 87.4, z + 18), 'm_dock')
    m.done()


def heat():
    """A dry tower: a tall shell drawn in at the neck, on slanting legs; air goes in below, warm air out above."""
    m = Big('n_heat', 9)
    n, P = 40, [(20, 80), (38, 73), (62, 65), (88, 59), (112, 55.5), (134, 54.5), (152, 56), (165, 58)]
    ring = lambda y, r: [(r * math.cos(math.tau * i / n), y, r * math.sin(math.tau * i / n)) for i in range(n)]
    for (y0, r0), (y1, r1) in zip(P, P[1:]):
        m.put('m_pale' if y0 < 140 else 'm_hull', ring(y0, r0) + ring(y1, r1), [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)])
    m.put('m_dark', ring(158, 56), [tuple(range(n - 1, -1, -1))])
    for i in range(20):
        a, b = math.tau * i / 20, math.tau * (i + .5) / 20
        for q in (a, 2 * b - a):
            m.beam((86 * math.cos(q), -4, 86 * math.sin(q)), (80 * math.cos(b), 21, 80 * math.sin(b)), 2.6, 2.6, 'm_hull')
    m.tube((0, -6, 0), (0, 20, 0), 70, 'm_dark', 24)
    for i in range(3):
        a = 2.1 * i + .4
        m.box((55 * math.cos(a) - 1.5, 163, 55 * math.sin(a) - 1.5), (55 * math.cos(a) + 1.5, 167, 55 * math.sin(a) + 1.5), 'm_lamp')
    m.done()


def spread():
    """A machine that pours slag out: a bridge of 260 m on two carriages, its long arm over the slope. x along the bank."""
    m = Big('n_spread', 11)
    for x in (-22, 22):
        for z in (-16, 16):
            m.box((x - 9, 0, z - 5), (x + 9, 7, z + 5), 'm_dark', 1)
            m.beam((x, 6, z), (x * .3, 44, z * .3), 3, 3, 'm_steel')
    m.box((-11, 40, -9), (11, 56, 9), 'm_pale', 2)
    m.box((-11.4, 49, -9.4), (11.4, 51.4, 9.4), 'm_winc')
    a, b = (0, 48, 110), (0, 74, -168)
    for s in (-4, 4):
        m.beam((s, a[1], a[2]), (s, b[1], b[2]), 1.8, 1.8, 'm_steel')
        m.beam((s, a[1] + 9, a[2]), (s, b[1] + 6, b[2]), 1.4, 1.4, 'm_steel')
        for i in range(22):
            t, u = i / 22, (i + 1) / 22
            p = lambda q, h: (s, a[1] + (b[1] - a[1]) * q + h * (9 - 3 * q), a[2] + (b[2] - a[2]) * q)
            m.beam(p(t, i % 2), p(u, 1 - i % 2), 1, 1, 'm_steel')
    m.beam((0, a[1] + 2, a[2]), (0, b[1] + 2, b[2]), 5, 1.6, 'm_dark')
    m.beam((0, 56, 0), (0, 104, 6), 4, 4, 'm_steel')
    for z in (-120, 80):
        m.beam((0, 103, 6), (0, a[1] + 14 + (b[1] - a[1]) * (110 - z) / 278, z), 1.2, 1.2, 'm_dark')
    m.box((-1.5, 104, 4.5), (1.5, 107, 7.5), 'm_lamp')
    for z in (-160, -90, 60, 104):
        y = a[1] + (b[1] - a[1]) * (110 - z) / 278
        m.box((-1.2, y - 3, z - 1.2), (1.2, y - 1, z + 1.2), 'm_lamp')
    m.done()


def tank():
    m = Big('n_tank', 10)
    m.tube((0, -20, 0), (0, 46, 0), 56, 'm_pale', 28)
    m.tube((0, 46, 0), (0, 58, 0), 56, 'm_hull', 28, 18)
    for y in (12, 30):
        m.tube((0, y, 0), (0, y + 1.5, 0), 57.5, 'm_dark', 28)
    m.box((52, -10, -6), (66, 50, 6), 'm_steel')
    m.box((57, 50, -1), (59, 53, 1), 'm_lamp')
    m.done()


if __name__ == '__main__':
    start()
    cascade(), heat(), tank(), spread()
    save('net', normals=False)
