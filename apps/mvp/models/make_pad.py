"""«Площадка 1», the ship's berth (city stage 5, ADR 0090).

    blender --background --factory-startup --python apps/mvp/models/make_pad.py -- [grey|draft|final|nocull]

The walk ends here: out of the warm sleeve into the day. A deck hung over the
rift, open to the west. The low sun comes over the works in the south, through
five A-frames and the girder they carry: it draws long bars over the deck and
the ship, as over the landing fields of Teasa in Lorville (ПВ-050). The north
wall stands in the light: leaning ribs, dark red mains, the name of the berth
in letters that throw shadows; under it a gallery with a stair and a lookout
over the drop. The port's wall in the east lies in the shade: the portal of
the sleeve, three fans that blow out the heat of the engine hall, the cargo
office. A trolley carries a container along the girder, its shadow runs over
the deck and the ship.

The sun itself is the page's (rooms with sun=1); the bake adds the sky, what
the sun throws back and the lamps. The deck and the blocks beside it are cut
in hub.json (berth), what stands here is in pad.json; both make the colliders
too (tools/gen-places.mjs). Writes pad_parts.bin, pad_parts.json, pad_light.webp.
"""
import json
import math
import os
import random
import sys

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city import AMBER, WARM, City, grid, strokes, unit  # noqa: E402

HUB = json.load(open(os.path.join(HERE, 'hub.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'pad.json'), encoding='utf8'))
MASS = json.load(open(os.path.join(HERE, 'masses.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
X0, _, Z0, X1, _, Z1 = HUB['berth']['deck']
TOP = 20                                      # the north wall
EAST = ((Z0, 14, 12), (14, Z1, 10))           # the port's wall: how high from z to z
PX0, PZ0, PX1, PZ1 = PLAN['pad']
RIBS, FR, GI = PLAN['ribs'], PLAN['frames'], PLAN['girder']
GY, GE = PLAN['gallery']['floor'], PLAN['gallery']['z'][1]
WY = 4.6                                      # the roof of the low works
WAY = (-17.5, -15.5)
BACK = 3.4                                    # how deep the niches of the walls may go
CHANNELS = (-153.4, -113.2, -106.6)           # cables under lids across the deck
LID = (-112.2, -14.9, -107.6, -10.5)          # a hatch in the floor by the way
ICE, DAY, FIRE = 0xcfe6ff, 0xffdcae, 0xff7a2c
DENS = 14


def eyes():
    out = grid([X0, 0, Z0, X1, 0, Z1], 5, (1.65,), .8) + [(x, GY + 1.65, GE - .9) for x in range(int(X0) + 1, int(X1), 5)]
    out += [(-162, GY + 1.65, z) for z in (-25, -22, -19.4)] + [(x, 1.65, z) for x in (-99, -96) for z in (-18, -15)]
    # From the ship, on its way up and round the port.
    out += [(-136, y, z) for y in (6, 14, 28, 48) for z in (-12, 0, 12)] + [(-120, 9, 0), (-150, 9, 10)]
    for r, h in ((60, 18), (90, 45), (150, 30), (240, 90)):
        out += [(-130 + r * math.cos(a), h, r * math.sin(a)) for a in np.arange(0, math.tau, math.tau / 10)]
    return out + [(-190, -20, -10), (-190, -25, 20), (-170, -30, 60)]


# ---------------------------------------------------------------- small shapes

def octagon(w, t, y, r, wide, d0, d1, mat, cut=.03):
    """A ring of eight straight pieces on a wall."""
    P = [(t + r * math.cos(a), y + r * math.sin(a)) for a in (math.tau * (i + .5) / 8 for i in range(8))]
    for p, q in zip(P, P[1:] + P[:1]):
        w.slab(p, q, wide, d0, d1, mat, cut, more=wide * .21)


def niche(w, a, b, h, deep, wall='wall', floor='plate', back='slate'):
    """A room behind an opening of a wall: floor, ceiling, two sides, a back."""
    w.box(a, b, -.1, 0, .0, deep, floor, 0)
    w.box(a - .1, b + .1, h, h + .12, .0, deep, 'dark', 0)
    w.box(a - .1, a, 0, h, .0, deep, wall, 0)
    w.box(b, b + .1, 0, h, .0, deep, wall, 0)
    w.box(a - .1, b + .1, 0, h, deep, deep + .1, back, 0)


def container(k, x0, y0, z0, mat, text=None, L=6.06, W=2.44, H=2.6, ink='ink'):
    """A cargo container along x: a frame of posts and rails, folded sides, a word on both."""
    x1, y1, z1 = x0 + L, y0 + H, z0 + W
    k.box((x0 + .08, y0 + .14, z0 + .09), (x1 - .08, y1 - .05, z1 - .09), mat, 0)
    for x in (x0, x1 - .16):
        for z in (z0, z1 - .16):
            k.box((x, y0, z), (x + .16, y1, z + .16), mat, .02)
            for y in (y0, y1 - .13):
                k.box((x - .012, y - .008, z - .012), (x + .172, y + .138, z + .172), 'steel', .015)
    for z in (z0, z1 - .12):
        for y in (y0 + .02, y1 - .14):
            k.box((x0 + .16, y, z), (x1 - .16, y + .12, z + .12), mat, .015)
    n, a, b = 17, x0 + .22, x1 - .22
    clear = (x0 + 1.0, x1 - 1.0) if text else (0, 0)
    for i in range(n):
        x = a + (b - a) * (i + .5) / n
        for z, o in ((z0 + .02, 1), (z1 - .02, -1)):
            if clear[0] < x < clear[1]:
                k.box((x - .1, y0 + .16, min(z, z + o * .08)), (x + .1, y0 + .62, max(z, z + o * .08)), mat, .02)
                k.box((x - .1, y1 - .56, min(z, z + o * .08)), (x + .1, y1 - .16, max(z, z + o * .08)), mat, .02)
            else:
                k.box((x - .1, y0 + .16, min(z, z + o * .08)), (x + .1, y1 - .16, max(z, z + o * .08)), mat, .02)
    if text:
        for z, s in ((z0 + .085, '+z'), (z1 - .085, '-z')):
            w = k.side([x0, 0, z, x1, 0, z], s)
            k.word(w, (x0 + x1) / 2, y0 + .86, .95, text, ink, -.004, wide=.95, dens=18)
    # The doors at both ends: two leaves, four bars.
    for x, o in ((x0 + .05, 1), (x1 - .05, -1)):
        for q in (.30, .72, W - .72, W - .30):
            k.tube((x + o * .0, y0 + .2, z0 + q), (x + o * .0, y1 - .2, z0 + q), .022, 'steel', n=8, caps=False)
        k.box((x - .02, y0 + .15, z0 + W / 2 - .015), (x + .02, y1 - .1, z0 + W / 2 + .015), 'dark', 0)


def reel(k, x, y, z, r, coil, rim='mustard'):
    """A drum of hose that hangs on a wall: two rims, the coil between them."""
    for o in (-.20, .20):
        k.wheel((x, y, z + o), 'z', r, .07, rim, spokes=5, n=20)
    for i in range(3):
        k.tube((x, y, z - .15 + i * .10), (x, y, z - .055 + i * .10), r * (.80 if i % 2 else .84), coil, n=26)
    k.box((x - .07, y - r * .2, z - .42), (x + .07, y + r * .2, z - .24), 'dark', .02)


def line(g, pts, w, mat, closed=False, d=-.004):
    """A painted line on a floor plane."""
    for q in strokes([*pts, None] if closed else list(pts), w):
        g.quad([(float(v[0]), float(v[1])) for v in q], mat, d)


# ---------------------------------------------------------------- the deck

def deck(k):
    """Matt plates of two tones between channels under steel lids; the pad in its gutter of lamps; a lighter way from the sleeve to the ship's stair."""
    k.box((X0, -.95, Z0 - BACK), (X1 + 1.0, -.12, Z1 + BACK), 'soot', 0, dens=1.5)
    t, r = .42, random.Random(8)

    def plate(x0, z0, x1, z1, m):
        k.box((x0 + .014, -.1, z0 + .014), (x1 - .014, 0, z1 - .014), m, .014)

    def field(x0, z0, x1, z1):
        """Cut in two again and again, until a crane could lay the piece."""
        w, h = x1 - x0, z1 - z0
        if max(w, h) < 3.5:
            plate(x0, z0, x1, z1, r.choices(('slate', 'wall', 'dark'), (.74, .18, .08))[0])
            return
        f = r.choice((.5, .5, .4, .6))
        for q in ((x0, z0, x0 + w * f, z1), (x0 + w * f, z0, x1, z1)) if w > h else ((x0, z0, x1, z0 + h * f), (x0, z0 + h * f, x1, z1)):
            field(*q)

    def channel(a, b, at, al):
        """Lids over the cables, one and a half metres each, some with yellow ends."""
        n = max(1, round((b - a) / 1.5))
        for i in range(n):
            u, v = a + (b - a) * i / n + .01, a + (b - a) * (i + 1) / n - .01
            for p, q, o, y, m in ((u, v, .22, .006, 'dark'), *(((u + .02, u + .10, .20, .010, 'mustard'), (v - .10, v - .02, .20, .010, 'mustard')) if i % 4 == 1 else ()), (u + .3, u + .36, .12, .010, 'steel'), (v - .36, v - .3, .12, .010, 'steel')):
                k.box((p, -.1, at - o) if al == 'x' else (at - o, -.1, p), (q, y, at + o) if al == 'x' else (at + o, y, q), m, .008)
    cz = (-9.8, 4.9, 17.6)
    cut = lambda v: .23 if v in (*CHANNELS, *cz) else 0  # noqa: E731
    xs, zs = [X0 + .35, CHANNELS[0], PX0, PX1, *CHANNELS[1:], X1 + .3], [Z0 - .1, GE, WAY[0], WAY[1], *cz, 25.0]
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            over = a == PX0
            if (c, d) == WAY:
                continue
            c, d = c + cut(c), d - cut(d)
            if over and c > WAY[0] and c < PZ1:
                c = PZ1  # the pad itself is below
                if d < c:
                    continue
            a1, b1 = a + cut(a), b - cut(b)
            if (a, c) == (CHANNELS[1], WAY[1]):
                # Round the hatch in the floor.
                x0, z0, x1, z1 = LID
                for q in ((a1, c, b1, z0), (a1, z1, b1, d), (a1, z0, x0, z1), (x1, z0, b1, z1)):
                    field(*q)
                continue
            field(a1, c, b1, d)
    for x in CHANNELS:
        channel(Z0 + .1, WAY[0], x, 'z')
        channel(WAY[1], 25.0, x, 'z')
    for z in cz:
        for a, b in ((X0 + .4, CHANNELS[0] - .23), (CHANNELS[0] + .23, PX0), (PX1, CHANNELS[1] - .23), (CHANNELS[1] + .23, CHANNELS[2] - .23), (CHANNELS[2] + .23, X1)):
            channel(a, b, z, 'x')
    channel(PX0, PX1, 17.6, 'x')
    # The way: one plate after another, west of the stair the common field.
    n = 17
    for i in range(n):
        plate(-141.4 + 41.7 * i / n, WAY[0], -141.4 + 41.7 * (i + 1) / n, WAY[1], 'concrete')
    field(X0 + .35, WAY[0], -141.4, WAY[1])
    for i in range(10):
        plate(PX0 + 2.2 * i, WAY[1], PX0 + 2.2 * (i + 1), PZ0, 'dark')
    # The pad.
    px, pz = [PX0 + t, -141.4, -136, -130.6, PX1 - t], [PZ0 + t, -9.8, -4.9, 0, 4.9, 9.8, PZ1 - t]
    for a, b in zip(px, px[1:]):
        for c, d in zip(pz, pz[1:]):
            plate(a, c, b, d, 'slate')
            for q in (a + .3, b - .3):
                for e in (c + .3, d - .3):
                    k.box((q - .07, -.004, e - .07), (q + .07, .004, e + .07), 'dark', 0, dens=6)
    # The hatch: two leaves in a black and yellow frame, a lit slot between them, four eyes to lift them.
    x0, z0, x1, z1 = LID
    m = (x0 + x1) / 2
    for a, b, c, d in ((x0, z0, x1, z0 + .24), (x0, z1 - .24, x1, z1), (x0, z0 + .24, x0 + .24, z1 - .24), (x1 - .24, z0 + .24, x1, z1 - .24)):
        k.box((a, -.1, b), (c, .008, d), 'hazard', .01)
    for a, b in ((x0 + .26, m - .07), (m + .07, x1 - .26)):
        plate(a, z0 + .25, b, z1 - .25, 'wall')
        for z in (z0 + .75, z1 - .75):
            c = (a + b) / 2
            k.box((c - .16, -.02, z - .10), (c + .16, .004, z + .10), 'dark', .01)
            k.tube((c - .10, .012, z), (c + .10, .012, z), .018, 'steel', n=8)
    k.box((m - .05, -.1, z0 + .3), (m + .05, -.05, z1 - .3), 'amber', 0)
    # The gutter: bars over lamps.
    for x0, z0, x1, z1, al in ((PX0, PZ0, PX1, PZ0 + t, 'x'), (PX0, PZ1 - t, PX1, PZ1, 'x'), (PX0, PZ0 + t, PX0 + t, PZ1 - t, 'z'), (PX1 - t, PZ0 + t, PX1, PZ1 - t, 'z')):
        k.grating(x0 + .01, z0 + .01, x1 - .01, z1 - .01, 0, 'steel', al, pitch=.10, rib=.9)
        L, n = (x1 - x0, 7) if al == 'x' else (z1 - z0, 9)
        for i in range(n):
            c = (x0 if al == 'x' else z0) + L * (i + .5) / n
            m = 'signal' if i in (0, n - 1) else 'cold'
            if al == 'x':
                k.box((c - .55, -.115, (z0 + z1) / 2 - .05), (c + .55, -.085, (z0 + z1) / 2 + .05), m, 0)
            else:
                k.box(((x0 + x1) / 2 - .05, -.115, c - .55), ((x0 + x1) / 2 + .05, -.085, c + .55), m, 0)
    # Lamps in domes at the pad's line, inside the gutter.
    for i in range(9):
        z = PZ0 + 1.0 + (PZ1 - PZ0 - 2.0) * i / 8
        for x in (PX0 + .72, PX1 - .72):
            k.tube((x, 0, z), (x, .05, z), .13, 'dark', n=14, r2=.10)
            k.tube((x, .05, z), (x, .062, z), .075, 'cold' if i % 4 else 'signal', n=12)
    # Studs of light along the way, from the sleeve to the stair.
    for i in range(13):
        x = X1 - 1.6 - i * 2.9
        for z in (WAY[0] + .28, WAY[1] - .28):
            k.box((x - .13, -.02, z - .05), (x + .13, .008, z + .05), 'dark', .004)
            k.box((x - .09, 0, z - .022), (x + .09, .012, z + .022), 'cold', 0)
    # The gutter under the low works.
    k.grating(X0 + .4, 25.02, X1, 25.98, 0, 'steel', 'x', pitch=.12, rib=1.2, dens=6)
    for i in range(12):
        a = X0 + 3 + (X1 - X0 - 6) * i / 11
        k.box((a - .7, -.115, 25.44), (a + .7, -.085, 25.56), 'amber', 0)
    # A ramp over the hose that crosses the way.
    k.box((-127.95, 0, WAY[0] + .05), (-127.25, .035, WAY[1] - .05), 'hazard', .015)
    k.box((-127.78, .03, WAY[0] + .05), (-127.42, .07, WAY[1] - .05), 'hazard', .015)


def paint(k):
    """The marks: the field with cut corners, the circle and the cross, fields of hatching, the yellow line of the walk."""
    k.dens = 12
    g, a, b = k.ground(0, '-z'), k.ground(0, '-x'), k.ground(0, '+x')

    def frame(m, c):
        x0, x1, y0, y1 = PX0 + m, PX1 - m, -(PZ1 - m), -(PZ0 + m)
        return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
    line(g, frame(1.25, 3.4), .34, 'mustard', True)
    line(g, frame(1.86, 3.15), .10, 'ink', True)
    # Stripes over the four corners.
    x0, x1, y0, y1 = PX0 + 1.25, PX1 - 1.25, -(PZ1 - 1.25), -(PZ0 + 1.25)
    for sx, xe in ((1, x0), (-1, x1)):
        for sy, ye in ((1, y0), (-1, y1)):
            for e in (2.6, 1.8, 1.0):
                P = [(xe + sx * e, ye), (xe, ye + sy * e)]
                line(g, P, .30, 'mustard')
    cx, cy = (PX0 + PX1) / 2, 0
    for r, w in ((7.6, .24), (7.05, .08)):
        line(g, [(cx + r * math.cos(q), cy + r * math.sin(q)) for q in np.arange(0, math.tau - .01, math.tau / 56)], w, 'ink', True)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        line(g, [(cx + dx * 1.3, cy + dy * 1.3), (cx + dx * 5.9, cy + dy * 5.9)], .24, 'ink')
        line(g, [(cx + dx * 1.3 - dy * .8, cy + dy * 1.3 + dx * .8), (cx + dx * 1.3 + dy * .8, cy + dy * 1.3 - dx * .8)], .24, 'ink')
        line(g, [(cx + dx * 8.3, cy + dy * 8.3), (cx + dx * 9.4, cy + dy * 9.4)], .5, 'mustard')
    k.word(a, -11.6, 126.9, 3.0, '1', 'ink', wide=1.2)
    k.word(b, -11.4, -145.0, 3.0, '1', 'ink', wide=1.2)
    # Broad dashes along both sides, a band behind the tail.
    for z in np.arange(-13.2, 14, 2.9):
        for x in (PX0 - 1.05, PX1 + .55):
            k.stripe(g, x, x + .5, -z - 1.5, -z, 'mustard')
    k.hatch(g, PX0 - 1, PX1 + 1, -(PZ1 + 1.35), -(PZ1 + .45), 'mustard', 1.1)
    k.word(a, 9.6, 123.05, .62, 'ПОД СУДНО', 'ink', wide=.9)
    k.word(a, 3.6, 123.05, .62, 'НЕ ВХОДИТЬ', 'ink', wide=.9)
    # The way: two lines, the lead line of the whole walk, words beside it for both directions.
    for z in (WAY[0] + .12, WAY[1] - .12):
        k.stripe(g, -137.3, X1 + .1, -z - .05, -z + .05, 'ink')
    k.stripe(g, -136.12, X1 + .1, 16.38, 16.62, 'mustard', d=-.005)
    k.stripe(g, -136.12, -135.88, 13.35, 16.38, 'mustard', d=-.005)
    k.chevron(k.ground(0, '+z'), 136, -13.0, .5, 'mustard')
    line(g, [(-137.35, 12.5), (-134.65, 12.5), (-134.65, 10.4), (-137.35, 10.4)], .10, 'ink', True)
    k.word(k.ground(0, '+z'), 136, -14.55 + .0, .42, 'ТРАП', 'ink', at='middle')
    k.word(a, 13.3, 103.6, 1.05, 'СУДНО', 'ink', wide=.95)
    k.chevron(a, 13.3, 105.5, .7)
    k.word(b, -13.3, -122.6, .8, 'ТЕРМИНАЛ 1', 'ink', wide=.9)
    k.chevron(b, -13.3, -121.2, .6)
    # The lane of the carts along the low works.
    for i in range(20):
        k.stripe(g, -158.6 + i * 2.9, -157.1 + i * 2.9, -17.25, -17.12, 'ink')
    k.word(a, -18.3, 102.6, 1.0, 'ГРУЗ', 'ink', wide=.95)
    k.chevron(a, -18.3, 104.4, .7)
    # The tug's lane to the ship, its stop line; the hatch; what the cables carry.
    for z in (-6.5, -.9):
        for i in range(7):
            k.stripe(g, -102.4 - i * 2.9, -100.9 - i * 2.9, -z - .07, -z + .07, 'ink')
    k.stripe(g, -122.3, -121.8, .9, 6.5, 'ink')
    k.word(a, 3.7, 118.9, 2.2, 'СТОП', 'ink', wide=.62)
    k.word(a, 12.7, 107.96, .60, 'ЛЮК 3', 'soot', wide=1.0)
    k.word(a, 12.7, 110.3, .40, 'НЕ ГРУЗИТЬ', 'soot', wide=.95)
    for x in CHANNELS[1:]:
        k.word(a, 14.75, -x + .34, .20, 'КАБЕЛЬ 6 КВ', 'mustard', wide=.95)
        k.word(b, -18.0, x + .34, .20, 'КАБЕЛЬ 6 КВ', 'mustard', wide=.95)
    # For who flies in from the west; under the trolley's way.
    k.word(b, 0, -156.6, 2.6, 'КАСКАД', 'ink', wide=1.1)
    k.hatch(g, X0 + 1, -126, -21.5, -20.7, 'mustard', 1.1)
    k.word(k.ground(0, '+z'), 141.5, 19.3, .72, 'ПОД КРАНОМ НЕ СТОЯТЬ', 'ink', wide=.9)
    k.dens = DENS


def edge(k):
    """The open side: a kerb, a rail, the deck's thick face with the name of the berth for who flies in, beams under it."""
    k.box((X0 - .35, -.75, Z0), (X0 + .35, .14, Z1), 'dark', .05, dens=8)
    k.box((X0 - .05, .13, Z0), (X0 + .16, .155, Z1), 'hazard', 0, dens=8)
    k.rail((X0 + .1, .0, Z0 + .1), (X0 + .1, .0, Z1 - .6), 'bars', step=1.9)
    o = k.side([0, 0, Z0, X0 - .35, 0, Z1], '+x')
    k.dens = 5
    o.box(Z0, Z1, -3.0, -.75, .06, .5, 'slate', 0)
    o.box(Z0, Z1, -3.3, -2.95, -.2, .5, 'dark', .05)
    k.lampline(o, Z0 + 1, Z1 - 1, -.42, 'signal', d=-.05, high=.10, parts=10, gap=1.2)
    k.word(o, 1.0, -2.55, 1.35, 'КАСКАД · ПЛОЩАДКА 1', 'ink', .05, wide=1.1)
    for z in np.arange(Z0 + 1.2, Z1, 5.3):
        if not -17 < z < 19:
            o.box(z - .25, z + .25, -3.4, -.6, -.45, .4, 'dark', .06)
    for z in range(int(Z0) + 4, int(Z1), 8):
        k.box((X0, -3, z - .4), (X1, -.9, z + .4), 'dark', .05, dens=1.5)
        k.tube((X0 + 2, -3, z), (X1, -20, z), .7, 'steel', n=12, dens=1)
    k.dens = DENS


# ---------------------------------------------------------------- the north wall

STORE = (-111.4, -106.2)
OFFICE = (-104.5, -101.3)
COLD = (-142.1, -133.5)
GLOW = (-101.1, -106.7, -116.6, -124.15, -133.4, -141.0, -149.15)  # lamps over the gallery


def north(k):
    """In the sun. Works at the foot, the gallery, ribs that lean back from its edge to the cornice, mains behind them, the name."""
    w = k.side([X0, 0, Z0, X1, 0, Z1], '-z')
    under = GY - .34
    # The body behind, open where a niche goes in.
    k.box((X0, under, Z0 - BACK - .2), (X1 + .4, TOP, Z0 - .72), 'soot', 0, dens=1)
    holes = sorted((COLD, STORE, OFFICE))
    a = X0
    for p, q in [*holes, (X1 + .4, 0)]:
        k.box((a, -.1, Z0 - BACK - .2), (p - .1, under, Z0 - .5), 'soot', 0, dens=1)
        a = q + .1
    foot(k, w)
    gallery(k, w)
    # Between the ribs over the gallery: a door, the window of the shift, louvres, calm panels.
    y0, y1 = GY + .02, 8.3
    B = [(X1 - .2, RIBS[0] + .5), *[(p - .5, q + .5) for p, q in zip(RIBS, RIBS[1:])], (RIBS[-1] - .5, X0 + .15)]
    w.box(X0, X1, GY, GY + .22, -.02, .4, 'dark', .02)
    for i, (hi, lo) in enumerate(B):
        if i == 0:
            k.door(w, lo + 1.2, lo + 2.6, GY)
            k.cladding(w, lo, lo + 1.1, y0, y1, 1, [1.4, 1], 'wall')
            k.cladding(w, lo + 1.1, lo + 2.9, GY + 2.5, y1, 1, 1, 'slate')
            k.cladding(w, lo + 2.9, hi, y0, y1, 1, [1.4, 1], 'wall')
        elif i == 1:
            # The shift's window: one long lit band, posts before it.
            p, q = lo + 1.7, hi - 1.7
            k.cladding(w, lo, p - .15, y0, y1, 1, [1, 1.2], ['slate', 'wall'])
            k.cladding(w, q + .15, hi, y0, y1, 1, [1, 1.2], ['slate', 'wall'])
            k.cladding(w, p - .1, q + .1, y0, GY + 1.0, 5, 1, 'slate')
            w.box(p - .1, q + .1, GY + 1.0, GY + 1.14, -.16, .4, 'mustard', .02)
            w.box(p - .1, q + .1, GY + 2.5, GY + 2.72, -.34, .4, 'dark', .04)
            w.box(p, q, GY + 1.14, GY + 2.5, .34, .4, 'window', 0)
            for j in range(9):
                t = p + (q - p) * j / 8
                w.box(t - .05, t + .05, GY + 1.1, GY + 2.52, -.02, .34, 'dark', .01)
            for t, h in ((p + 1.4, .62), (p + 1.75, .5), (q - 2.2, .66), (q - .9, .55)):
                w.box(t - .16, t + .16, GY + 1.14, GY + 1.14 + h, .28, .33, 'soot', .05)
                w.tube((t, GY + 1.2 + h, .30), (t, GY + 1.42 + h, .30), .09, 'soot', n=10)
            k.cladding(w, p - .1, q + .1, GY + 2.76, y1, 3, 1, 'wall')
            k.word(w, (p + q) / 2, GY + 3.0, .62, 'СМЕНА', 'ink', .075, wide=1.1)
        elif i in (2, 4):
            m = (lo + hi) / 2
            for p, q in ((lo + .3, m - .4), (m + .4, hi - .3)):
                k.louvre(w, p, q, GY + .5, y1 - .4, d=-.05, deep=.4, pitch=.26, rim='mustard' if i == 4 else 'wall')
            w.box(lo, hi, y0, y1, .34, .4, 'slate', 0)
            w.box(m - .3, m + .3, GY + .3, y1 - .1, -.12, .3, 'dark', .04)
        elif i == 3:
            k.cladding(w, lo, lo + 3.4, y0, y1, 1, 1, 'pale')
            k.door(w, lo + 3.8, lo + 5.2, GY, leaf='rust')
            k.cladding(w, lo + 3.5, lo + 5.6, GY + 2.5, y1, 1, 1, 'slate')
            k.cladding(w, lo + 5.7, hi, y0, y1, 2, [1.6, 1], ['wall', 'slate', 'slate', 'wall'])
            k.number(w, lo + 1.7, GY + .9, 2.2, '4', 'soot', .072)
        else:
            k.cladding(w, lo, hi, y0, y1, 1, [1.6, 1], ['slate', 'wall'])
    # The mains, and the big calm field over them.
    k.dens = 9
    w.box(X0, X1, 8.3, 10.9, .2, .5, 'dark', 0)
    k.mains(w, X0 + .2, X1 - .2, 8.62, [(.36, 'rust'), (.20, 'steel'), (.36, 'rust')], d=-.40, step=3.1)
    y0, y1 = 10.95, 17.2
    for i, (hi, lo) in enumerate(B):
        if hi - lo < 6:
            k.cladding(w, lo, hi, y0, y1, 1, [1, 1.5], ['slate', 'wall'])
            continue
        k.cladding(w, lo, hi, y0, y1, [1, 2.4, 1], [1, 1.9], {1: ['slate', 'pale', 'slate', 'wall', 'slate', 'wall'], 2: ['slate', 'slate', 'wall', 'slate', 'slate', 'slate'], 3: ['wall', 'slate', 'slate', 'slate', 'slate', 'slate'], 4: ['slate', 'rust', 'slate', 'wall', 'slate', 'wall']}[i])
    # The ribs: from the gallery's edge back to the cornice.
    for i, x in enumerate(RIBS):
        P, Q = np.array((x, GY - .3, GE - .38)), np.array((x, 16.7, Z0 - .02))
        k.ibeam(P, Q, .70, .74, 'dark', up=(0, 0, 1), edge='mustard')
        A = unit(Q - P)
        for j in range(1, 7):
            c = P + (Q - P) * j / 7
            k.bar(c - (.33, 0, 0), c + (.33, 0, 0), .60, .06, 'dark', up=A, cut=.005)
        k.box((x - .50, 16.1, Z0 - .3), (x + .50, 17.9, Z0 + .95), 'mustard', .08)
        k.box((x - .52, 16.5, Z0 + .90), (x + .52, 17.0, Z0 + 1.0), 'dark', .02)
        # Down to the deck: a post with a shoe, black arrows, a small lamp.
        k.box((x - .34, 0, GE - .72), (x + .34, GY - .3, GE - .03), 'mustard', .06)
        k.box((x - .43, 0, GE - .80), (x + .43, .42, GE + .06), 'dark', .05)
        k.marks((x, 0, GE - .375), (x, 3, GE - .375), .68, .69, hs=(1.2, 1.55, 1.9), band=.17)
        k.box((x - .05, 2.35, GE - .035), (x + .05, 3.15, GE - .012), 'signal', 0)
    # The cornice with floods under it.
    w.box(X0 - .3, X1 + .5, 17.6, 19.2, -1.15, .75, 'dark', .14, dens=6)
    w.box(X0 - .35, X1 + .5, 19.2, TOP + .35, -.75, .75, 'slate', .1, dens=6)
    w.box(X0 - .32, X1 + .5, 17.72, 17.92, -1.22, -1.05, 'mustard', .03, dens=6)
    k.lampline(w, X0 + .8, X1 - .8, 18.85, 'signal', d=-1.17, high=.10, parts=12, gap=1.6)
    # Hooded lamps on the wall over the gallery.
    k.dens = 14
    for t in GLOW:
        w.box(t - .34, t + .34, GY + 3.02, GY + 3.12, -.42, .1, 'dark', .02)
        w.box(t - .28, t + .28, GY + 2.985, GY + 3.02, -.36, -.14, 'warm', 0)
        w.box(t - .05, t + .05, GY + 3.1, GY + 3.5, -.16, .1, 'dark', .01)
    # The west end over the rift: a door to the lookout, panels, a riser, a line of red light; the lid of the roof.
    e = k.side([0, 0, 0, X0 - .14, 0, 0], '+x')
    a, c = Z0 - BACK - .2, Z0 - .02
    k.door(e, a + 1.9, a + 3.2, GY, leaf='rust')
    k.cladding(e, a, a + 1.75, GY + .05, GY + 2.6, 1, 1, 'slate')
    k.cladding(e, a, c, GY + 2.65, 17.4, 1, [1, 1.5, 1.2], ['wall', 'slate', 'slate'])
    k.cladding(e, a, c, -3.0, GY - .45, 1, [1, 1], 'slate')
    e.tube((a + .45, -3, -.24), (a + .45, 17.4, -.24), .20, 'rust', n=16, caps=False)
    for y in (1.2, 6.8, 10.2, 13.6):
        e.box(a + .16, a + .74, y, y + .16, -.48, .1, 'dark', .02)
    e.box(c - .52, c - .40, 7.4, 16.2, -.06, .1, 'signal', 0)
    k.box((X0, TOP - .02, Z0 - BACK - .2), (X1 + .4, TOP + .03, Z0 - .7), 'slate', 0, dens=2)
    k.dens = 9
    # The name on two rails before the ribs.
    k.dens = 12
    k.word(w, -130.0, 12.3, 2.7, 'ПЛОЩАДКА 1', 'ink', -1.16, deep=.30)
    for y in (12.12, 15.06):
        w.box(-141.6, -118.4, y - .07, y + .07, -1.14, -1.02, 'dark', .02)
        for t in np.arange(-141, -118, 2.9):
            w.box(t - .05, t + .05, y - .05, y + .05, -1.06, .1, 'dark', .01)
    k.dens = DENS
    blade(k)
    booms(k, w)


def foot(k, w):
    """The wall at people's height: an office, a store behind a mesh, the fuel station, cold bottles, louvres behind the tanks."""
    y1 = GY - .36
    k.dens = 18
    # The office of the berth: a lit room behind glass posts.
    a, c = OFFICE
    niche(w, a, c, 2.95, 2.6, 'pale', 'plate', 'mustard')
    w.box(a - .1, c + .1, 2.95, y1, .0, .4, 'slate', .02)
    w.box(a - .06, c - 1.1, 0, .95, -.05, .12, 'slate', .04)
    w.box(a - .06, c - 1.1, .95, 1.02, -.10, .16, 'mustard', .015)
    for t in (a, (a + c - 1.1) / 2, c - 1.1, c):
        w.box(t - .05, t + .05, 0 if t > c - 1.2 else 1.0, 2.95, -.04, .08, 'dark', .012)
    w.box(c - 1.05, c - .05, 0, 2.3, .02, .08, 'rust', .02)
    w.box(c - .72, c - .38, 1.3, 1.9, .0, .03, 'window', 0)
    w.box(c - 1.05, c, 2.3, 2.95, .0, .1, 'dark', .02)
    w.box(a + .1, c - 1.3, .72, .78, .55, 1.2, 'steel', .012)
    for i, m in enumerate(('cyan', 'amber')):
        t = a + .55 + i * .75
        w.box(t - .27, t + .27, .84, 1.2, .82, .86, 'black', .012)
        for r in range(3):
            w.box(t - .21, t - .21 + (.36, .22, .3)[(r + i) % 3], .91 + r * .08, .935 + r * .08, .81, .822, m, 0)
    k.goods(w, a + .1, c - .1, (1.35, 1.8, 2.25), 2.2, 2.58, wide=(.12, .3), high=(.18, .34))
    w.box(a + .3, c - .3, 2.88, 2.93, 1.1, 1.3, 'cold', 0)
    k.area(w.p((a + c) / 2, 2.85, 1.2), (0, -1, .25), c - a - .6, .3, ICE, 26)
    # The store: one shutter down, one mouth behind a mesh.
    p0, p1 = -117.2, -112.1
    k.shutter(w, p0 + .12, p1 - .12, 0, 3.0, 'rust')
    for t in (p0 + .02, p1 - .02, STORE[0] - .14, STORE[1] + .14):
        w.box(t - .13, t + .13, 0, y1, -.12, .3, 'dark', .03)
        w.box(t - .135, t + .135, 0, 1.1, -.135, .0, 'hazard', 0)
    w.box(p0 - .1, p1 + .1, 3.0, y1, -.06, .3, 'slate', .04)
    k.word(w, (p0 + p1) / 2, 1.0, 1.25, '1', 'ink', .05, wide=1.1)
    a, c = STORE
    niche(w, a, c, 3.0, BACK, 'wall', 'plate', 'slate')
    w.box(a - .1, c + .1, 3.0, y1, -.06, .3, 'slate', .04)
    k.netting(w, a, c, 0, 3.0, .12, 3, rim='mustard')
    k.goods(w, a + .1, c - .1, (.12, 1.0, 1.85), 2.5, BACK - .03, wide=(.4, .9), high=(.35, .72), gap=(.05, .2))
    k.crate(w.p(a + .4, 0, 1.9), w.p(a + 1.7, 1.0, .9), 'mustard', 'dark')
    k.crate(w.p(a + .5, 1.0, 1.8), w.p(a + 1.4, 1.7, 1.0), 'teal', 'steel')
    k.barrel(c - .7, Z0 - 1.2, 0, 1.0, .32, 'rust')
    k.barrel(c - 1.4, Z0 - 1.5, 0, 1.0, .32, 'slate')
    for t in ((a * 2 + c) / 3, (a + c * 2) / 3):
        w.box(t - .6, t + .6, 2.90, 2.95, 1.0, 1.2, 'cold', 0)
    k.area(w.p((a + c) / 2, 2.85, 1.1), (0, -1, .3), 4.2, .3, ICE, 44)
    # Cases before the shut one.
    x0, _, z0, x1, _, z1 = PLAN['store']
    k.crate((x0, 0, z0 + .3), (x0 + 1.45, 1.05, z1), 'slate')
    k.crate((x0 + 1.55, 0, z0 + .35), (x1, .8, z1 - .1), 'mustard', 'dark')
    k.crate((x0 + .2, 1.05, z0 + .4), (x0 + 1.2, 1.45, z1 - .25), 'wall', 'dark', .03)
    # Behind the stair: a riser and two cabinets.
    for i, (r, m) in enumerate(((.20, 'rust'), (.13, 'steel'), (.13, 'teal'))):
        k.tube((-118.75 - i * .42, 0, Z0 + .18), (-118.75 - i * .42, y1, Z0 + .18), r, m, n=16, caps=False)
        for y in (.5, 2.2):
            k.tube((-118.75 - i * .42, y, Z0 + .18), (-118.75 - i * .42, y + .1, Z0 + .18), r * 1.22, 'dark', n=16)
    k.cladding(w, -122.8, -118.35, 0, y1, 2, [2, 1], ['slate', 'wall', 'wall', 'slate'])
    fuel(k, w, y1)
    # Cold bottles in a lit niche.
    a, c = COLD
    niche(w, a, c, 3.1, 2.6, 'slate', 'plate', 'dark')
    w.box(a - .1, c + .1, 3.1, y1, -.04, .3, 'slate', .03)
    for t in (a - .06, c + .06):
        w.box(t - .14, t + .14, 0, y1, -.10, .3, 'dark', .03)
    n = 6
    for i in range(n):
        t = a + .85 + (c - a - 1.7) * i / (n - 1)
        x, _, z = w.p(t, 0, 1.55)
        k.tube((x, .12, z), (x, 2.35, z), .52, 'pale' if i % 3 else 'teal', n=26)
        k.ball((x, 2.35, z), (.52, .30, .52), 'pale' if i % 3 else 'teal', n=26)
        for y in (.35, 1.95):
            k.tube((x, y, z), (x, y + .08, z), .54, 'dark', n=26)
        k.tube((x, 2.6, z), (x, 2.86, z), .05, 'steel', n=8)
        k.wheel((x, 2.86, z + .02), 'z', .12, .03, 'rust', spokes=4, n=12)
    w.tube((a + .2, 2.92, 1.55), (c - .2, 2.92, 1.55), .07, 'steel', n=12)
    w.box(a + .2, c - .2, .98, 1.05, .10, .16, 'mustard', .02)
    w.box(a + .2, c - .2, .52, .57, .11, .15, 'mustard', .015)
    for i in range(6):
        t = a + .2 + (c - a - .4) * i / 5
        w.box(t - .04, t + .04, 0, 1.0, .10, .16, 'dark', .01)
    for i in range(3):
        t = a + 1.6 + (c - a - 3.2) * i / 2
        w.box(t - .9, t + .9, 3.02, 3.07, .5, .7, 'cold', 0)
    k.area(w.p((a + c) / 2, 2.98, .6), (0, -1, -.35), 7.6, .3, 0xa8dcff, 70)
    # Behind the big tanks: louvres, pipes that go up to them, the last panels.
    k.louvre(w, -153.6, -149.4, .5, 3.1, d=0, deep=.4, pitch=.22, rim='wall')
    k.louvre(w, -148.6, -144.4, .5, 3.1, d=0, deep=.4, pitch=.22, rim='wall')
    w.box(-155.2, -143.0, 0, y1, .34, .42, 'slate', 0)
    k.cladding(w, X0 + .1, -155.9, 0, y1, 1, [1.6, 1], ['wall', 'slate'])
    k.cladding(w, -133.3, -132.7, 0, y1, 1, 1, 'slate')
    w.box(-143.05, -142.2, 0, y1, .06, .42, 'slate', .03)
    k.cladding(w, -106.0, OFFICE[0] - .1, 0, y1, 1, 1, 'slate')
    k.cladding(w, OFFICE[1] + .1, X1, 0, y1, 1, [1.6, 1], ['slate', 'wall'])
    k.dens = DENS


def fuel(k, w, y1):
    """The fuel station: a skid with pumps, four drums of hose in four colours, a panel with a screen, the board on the gallery's edge."""
    x0, _, z0, x1, h, z1 = PLAN['fuel']
    w.box(x0, x1, 0, y1, .1, .4, 'slate', .0)
    k.box((x0, 0, z0 + .1), (x1, .16, z1), 'dark', .03)
    k.box((x0, .16, z1 - .12), (x1, .20, z1), 'hazard', 0)
    for i, m in enumerate(('rust', 'teal', 'mustard', 'pale')):
        x = x1 - .95 - i * 1.36
        reel(k, x, 1.65, z0 + .62, .60, m, 'dark')
        w.box(x - .55, x + .55, 2.5, 2.62, -.9, .1, 'dark', .02)
        k.tube((x + .42, 1.35, z0 + .62), (x + .42, .5, z0 + .85), .05, m, n=10)
        k.box((x + .30, .36, z0 + .74), (x + .54, .62, z0 + .98), 'steel', .03)
    # The pumps: motors on a frame, valves, a header that goes up through the gallery.
    for i in range(2):
        x = x0 + .95 + i * 1.5
        k.tube((x - .5, .72, z0 + .75), (x + .35, .72, z0 + .75), .30, 'mustard', n=22)
        for j in range(5):
            k.tube((x - .42 + j * .15, .72, z0 + .75), (x - .38 + j * .15, .72, z0 + .75), .325, 'dark', n=22)
        k.tube((x + .35, .72, z0 + .75), (x + .60, .72, z0 + .75), .38, 'slate', n=22, r2=.26)
        k.tube((x + .48, .72, z0 + .75), (x + .48, y1, z0 + .40), .13, 'rust', n=16, caps=False)
        k.wheel((x + .48, 1.55, z0 + .86), 'z', .20, .05, 'mustard', spokes=4, n=16)
        k.box((x - .6, .16, z0 + .4), (x + .6, .42, z0 + 1.1), 'dark', .03)
    w.tube((x0 + .3, 2.75, -.35), (x1 - .3, 2.75, -.35), .12, 'rust', n=16)
    x = x0 + 3.6
    k.box((x - .42, .16, z0 + .2), (x + .42, 2.1, z0 + .8), 'slate', .04)
    k.box((x - .32, 1.35, z0 + .8), (x + .32, 1.85, z0 + .83), 'black', .01)
    for r in range(4):
        k.box((x - .26, 1.42 + r * .1, z0 + .828), (x - .26 + (.44, .3, .38, .2)[r], 1.45 + r * .1, z0 + .838), ('cyan', 'amber', 'cyan', 'cyan')[r], 0)
    for i, m in enumerate(('red', 'amber', 'cyan')):
        k.box((x - .24 + i * .18, 1.1, z0 + .8), (x - .14 + i * .18, 1.2, z0 + .83), m, 0)
    k.board(w, (x0 + x1) / 2 + .55, GY - .72, 4.6, .62, 'ЗАПРАВКА', 'c-name', d=-(GE - Z0) - .02, tag='tank', spill=(0xffc070, 5))
    # The hose on the deck: out of the third drum, under the ramp, to a coupling at the pad's edge.
    P = [(-126.7, .5, z0 + .86), (-126.75, .10, -21.9), (-127.1, .06, -20.4), (-127.9, .06, -19.2), (-127.7, .06, -18.0), (-127.6, .06, -17.4), (-127.6, .06, -15.5), (-127.62, .08, -14.8), (-127.62, .30, -14.45)]
    for p, q in zip(P, P[1:]):
        k.tube(p, q, .055, 'mustard', n=12, caps=False)
        k.ball(q, .055, 'mustard', n=10)
    k.box((-127.9, 0, -14.62), (-127.34, .10, -14.06), 'dark', .02)
    k.box((-127.76, .10, -14.5), (-127.48, .46, -14.2), 'hazard', .03)
    k.tube((-127.62, .46, -14.35), (-127.62, .62, -14.35), .09, 'steel', n=14)


def gallery(k, w):
    """A walk of steel along the wall, its stair, the lookout at its end over the rift."""
    f = GY - .34
    k.dens = 12
    x0, x1 = PLAN['gallery']['x']
    st = PLAN['stair'] if 'stair' in PLAN else PLAN['flights'][0]['box']
    # The floor: chequered plates on cross beams, a dark edge with a yellow lip.
    n = 30
    for i in range(n):
        a, c = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        k.box((a + .01, GY - .06, Z0 + .02), (c - .01, GY, GE - .1), 'plate' if i % 4 else 'grate', .01)
        k.box((a - .06, f, Z0), (a + .06, GY - .06, GE - .15), 'dark', .01)
    for a, c in ((x0, st[0]), (st[0], st[3]), (st[3], x1)):
        k.box((a, f - .06, GE - .14), (c, GY + .03, GE), 'dark', .02)
        k.box((a, GY - .11, GE - .02), (c, GY + .035, GE + .03), 'mustard' if a != st[0] else 'hazard', .01)
    for p, q in PLAN['rails']:
        if p[1] < 1 and q[1] < 1:
            continue  # the deck's own rail: edge()
        k.rail(p, q, 'bars' if abs(p[1] - q[1]) > 1 or p[0] <= X0 + .1 and q[0] <= X0 + .1 else 'panel', step=1.6)
    k.flight(st, '-z', PLAN['flights'][0]['n'], lit=None)
    for x in (st[0] + .05, st[3] - .05):
        k.bar((x, -.02, st[5] + .05), (x, GY - .22, st[2] - .02), .09, .34, 'mustard', cut=.015)
    k.box((st[0] - .05, 0, st[5]), (st[3] + .05, .06, st[5] + .34), 'hazard', .01)
    # Warm lamps under it, a line of them.
    for i in range(12):
        t = x0 + 2.4 + (x1 - x0 - 4.8) * i / 11
        w.box(t - .55, t + .55, f - .07, f - .02, -1.52, -1.40, 'warm', 0)
        w.box(t - .60, t + .60, f - .03, f + .02, -1.56, -1.36, 'dark', .008)
    k.board(k.side([0, 0, st[5] + .02, 0, 0, 0], '-z'), st[0] - .72, 1.62, .9, .62, 'ОБЗОР', 'c-board', sub='РАСКОЛ · ЯРУС 0', d=0, arrow='^')
    k.box((st[0] - .76, 0, st[5] - .16), (st[0] - .68, 1.3, st[5] - .08), 'dark', .01)
    # The lookout: beams out of the wall, struts under them.
    a, _, c, b, _, d = PLAN['decks'][1]
    k.grating(a + .1, c + .1, b, d - .1, GY, 'steel', 'x', pitch=.11, rib=1.0)
    for z in (c, (c + d) / 2, d):
        z = min(max(z, c + .12), d - .12)
        k.box((a, f, z - .12), (b + 2.5, GY - .05, z + .12), 'dark', .02)
        k.bar((a + .5, f, z), (b + .1, -3.4, z), .20, .24, 'dark', cut=.02)
    for p, q in (((a, f, c), (a + .16, GY + .04, d)), ((a, f, c), (b, GY + .04, c + .16)), ((a, f, d - .16), (b, GY + .04, d))):
        k.box(p, q, 'mustard', .02)
    k.box((a - .06, GY - .30, c + .5), (a - .01, GY - .22, d - .5), 'signal', 0)
    # A glass on a post for who looks far.
    k.tube((-163.2, GY, -21.6), (-163.2, GY + 1.12, -21.6), .06, 'dark', n=12)
    k.box((-163.55, GY + 1.12, -21.78), (-162.95, GY + 1.42, -21.42), 'mustard', .05)
    k.tube((-163.62, GY + 1.27, -21.6), (-163.5, GY + 1.27, -21.6), .10, 'black', n=16)
    k.dens = DENS


def blade(k):
    """The number of the berth: a plate that stands out over the gallery, for who comes out of the sleeve."""
    x, z0, z1, y0, y1 = RIBS[1] + .02, -21.45, -18.35, 5.3, 9.7
    for s, xx in (('-x', x + .16), ('+x', x - .16)):
        w = k.side([xx, 0, 0, xx, 0, 0], s)
        w.box(z0, z1, y0, y1, 0, .16, 'mustard', .05)
        k.word(w, (z0 + z1) / 2, y0 + 1.28, 2.6, '1', 'soot', -.004, wide=1.35)
        k.hatch(w, z0 + .25, z1 - .25, y0 + .28, y0 + .72, 'soot', .5, -.004)
        w.box(z0 + .2, z1 - .2, y0 + .92, y0 + .98, -.012, .02, 'soot', 0)
    k.box((x - .22, y0 - .12, z0 - .1), (x + .22, y0 + .02, z1 + .1), 'dark', .04)
    k.box((x - .22, y1 - .02, z0 - .1), (x + .22, y1 + .14, z1 + .1), 'dark', .04)
    k.box((x - .22, y0 - .12, z1 - .02), (x + .22, y1 + .14, z1 + .12), 'dark', .04)
    for y in (y0 + .5, y1 - .6):
        k.box((x - .12, y - .14, Z0 + .6), (x + .12, y + .14, z0 + .1), 'dark', .03)
    k.box((x + .24, y1 + .16, z0 + .4), (x + .9, y1 + .30, z1 - .4), 'dark', .03)
    k.box((x + .40, y1 + .14, z0 + .6), (x + .82, y1 + .165, z1 - .6), 'cold', 0)
    k.area((x + .6, y1 + .1, (z0 + z1) / 2), (-.45, -1, 0), .4, 2.2, ICE, 30)


def booms(k, w):
    """Two service arms over the way: lattice, a yellow and black head, hoses in loops."""
    for i, x in enumerate((-130.4, -142.9)):
        k.truss((x, 8.5, Z0 + .6), (x, 8.5, -17.6), 1.15, .92, 'mustard', step=1.05, deck=None, bar=.12)
        k.bar((x, 13.6, Z0 + .55), (x, 9.7, -18.3), .09, .12, 'dark')
        k.box((x - .56, 8.3, -17.7), (x + .56, 9.75, -17.1), 'hazard', .06)
        k.box((x - .10, 9.75, -17.5), (x + .10, 9.95, -17.3), 'red', .02)
        k.box((x - .42, 8.24, -17.55), (x + .42, 8.31, -17.25), 'cold', 0)
        for o, m, r in ((-.28, 'rubber', .06), (.02, 'rust', .05), (.28, 'teal', .045)):
            k.cable((x + o, 8.42, Z0 + .8), (x + o, 8.42, -20.6), .9, r, m)
            k.cable((x + o, 8.42, -20.6), (x + o, 8.42, -17.9), .75, r, m)
        k.tube((x + .1, 8.3, -17.42), (x + .1, 5.0, -17.42), .045, 'rubber', n=10, caps=False)
        k.tube((x + .1, 5.0, -17.42), (x + .1, 4.45, -17.42), .10, 'mustard', n=14, r2=.07)


def roofline(k):
    """What stands on the north wall's roof, against the sky."""
    k.dens = 3
    k.tube((-157, 22.4, -31), (-112, 22.4, -31), 1.55, 'pale', n=30)
    for x in np.arange(-154, -112, 6.4):
        k.tube((x - .14, 22.4, -31), (x + .14, 22.4, -31), 1.66, 'dark', n=30)
        k.box((x - .4, 20, -32.6), (x + .4, 21.4, -29.4), 'dark', .05)
    for x, z, h, r, m in ((-109.0, -29.0, 33.5, .85, 'rust'), (-106.2, -30.4, 29.5, .62, 'steel'), (-104.2, -28.4, 27.0, .5, 'steel')):
        k.tube((x, 20, z), (x, h, z), r, m, n=22)
        for y in np.arange(22, h, 3.3):
            k.tube((x, y, z), (x, y + .25, z), r * 1.12, 'dark', n=22)
        k.tube((x, h, z), (x, h + .5, z), r * 1.2, 'dark', n=22)
    k.box((-151, 20, -39), (-141, 24.6, -34), 'slate', .15)
    k.box((-139, 20, -28.6), (-133, 22.2, -25.6), 'wall', .1)
    # The mast.
    x, z = -146.0, -27.2
    for o in ((-.6, -.6), (.6, -.6), (0, .7)):
        k.bar((x + o[0], 20, z + o[1]), (x + o[0] * .3, 36, z + o[1] * .3), .12, .12, 'dark', up=(1, 0, 0))
    for i in range(8):
        y, s = 21 + i * 1.9, 1 - i / 8 * .7
        P = [(x - .6 * s, y, z - .6 * s), (x + .6 * s, y, z - .6 * s), (x, y, z + .7 * s)]
        for p, q in zip(P, P[1:] + P[:1]):
            k.bar(p, q, .06, .06, 'dark')
    for y, l in ((30.5, 2.4), (32.6, 1.7), (34.4, 1.1)):
        k.box((x - l, y, z - .06), (x + l, y + .12, z + .06), 'dark', .01)
    k.box((x - .14, 36, z - .14), (x + .14, 36.4, z + .14), 'red', .03)
    k.box((-124, 20, -29.5), (-123.6, 27, -29.1), 'dark', .03)
    k.tube((-123.8, 27, -29.3), (-123.8, 28.2, -28.9), 1.7, 'pale', n=26, r2=.2)
    k.dens = DENS


# ---------------------------------------------------------------- the port's wall in the east

FANS, FY, FR_ = (-8.4, -2.2, 4.0), 8.0, 2.1
FREIGHT = (14.9, 20.3)


def east(k):
    """In the shade: the portal of the sleeve under a hood, the fans of the engine hall, the cargo office, the freight gate."""
    w = k.side([X0, 0, Z0, X1, 0, Z1], '+x')
    S0, S1 = PLAN['portal']['z']
    PT = PLAN['portal']['top']
    k.dens = 14
    # The body behind, with the sleeve, the fans' throats and the freight gate left open.
    for a, c, y0, y1 in ((Z0 - .5, S0 - .62, 0, 12), (S0 - .62, S1 + .62, PT + .62, 12), (S1 + .62, FANS[0] - FR_ - .3, 0, 12), (FANS[0] - FR_ - .3, FANS[2] + FR_ + .3, 0, FY - FR_ - .3), (FANS[0] - FR_ - .3, FANS[2] + FR_ + .3, FY + FR_ + .3, 12),
                         (FANS[2] + FR_ + .3, 14, 0, 12), (14, FREIGHT[0] - .1, 0, 10), (FREIGHT[0] - .1, FREIGHT[1] + .1, 4.7, 10), (FREIGHT[1] + .1, Z1 + .5, 0, 10)):
        k.box((X1 + .5, y0, a), (X1 + 1.6, y1, c), 'soot', 0, dens=1)
    for a, c, top in EAST:
        k.box((X1 + .5, -3.2, a), (X1 + 1.5, 0, c), 'soot', 0, dens=1)
        w.box(a - (.4 if a < 0 else 0), c + (.4 if c > 20 else 0), top - 1.25, top + .3, -.55, .6, 'dark', .10, dens=6)
        w.box(a, c, top - 1.16, top - 1.0, -.62, -.5, 'mustard', .02, dens=6)
        k.lampline(w, a + .8, c - .8, top - .45, 'signal', d=-.57, high=.09, parts=5, gap=1.4)
    # The portal, the name of the terminal on a slab, a hood over it.
    k.gate(w, S0, S1, PT, corner=.85, jamb=.62, d0=-.62, d1=.5, mat='slate', lit='cold')
    w.box(S0 - 1.7, S1 + 1.7, PT + 1.05, PT + 2.72, -.42, .4, 'slate', .06)
    w.box(S0 - 1.74, S1 + 1.74, PT + .96, PT + 1.06, -.50, .3, 'mustard', .015)
    k.word(w, (S0 + S1) / 2, PT + 1.42, .92, 'ТЕРМИНАЛ 1', 'ink', -.42, deep=.15, wide=1.02, dens=26)
    y = PT + 3.0
    w.box(S0 - 1.9, S1 + 1.9, y, y + .16, -2.9, .3, 'dark', .03)
    w.box(S0 - 1.95, S1 + 1.95, y - .05, y + .22, -3.0, -2.86, 'mustard', .02)
    for t in (S0 - 1.4, (S0 + S1) / 2, S1 + 1.4):
        k.bar(w.p(t, y + .1, -2.7), w.p(t, y + 2.0, .1), .09, .12, 'dark')
    for t in (S0 + .6, S1 - .6):
        w.box(t - .9, t + .9, y - .03, y + .01, -1.9, -1.6, 'cold', 0)
    # Panels round them.
    k.cladding(w, Z0, S0 - 1.8, 0, y1 := GY - .36, 1, [1.5, 1], ['wall', 'slate'])
    k.cladding(w, Z0, S0 - 2.0, y1 + .4, 10.7, 1, [1, 1.2], ['slate', 'wall'])
    k.cladding(w, S0 - 2.0, S1 + 1.8, y + .3, 10.7, [1, 2, 1], [1, 1.2], ['slate', 'wall', 'slate', 'wall', 'slate', 'wall'])
    # The fans: an eight-sided throat, fire behind bars, a guard ring.
    a, c = FANS[0] - FR_ - .5, FANS[2] + FR_ + .5
    for t in FANS:
        w.box(t - FR_ - .2, t + FR_ + .2, FY - FR_ - .2, FY + FR_ + .2, 1.5, 1.6, 'soot', 0, dens=3)
        for y0, y1 in ((-1.35, -.45), (-.45, .45), (.45, 1.35)):
            h = 1.2 if abs(y0 + y1) > .5 else 1.6
            w.box(t - h, t + h, FY + y0 + .03, FY + y1 - .03, 1.42, 1.5, 'furnace', 0, dens=4)
        for j in range(7):
            q = t - 1.8 + j * .6
            w.box(q - .05, q + .05, FY - 1.9, FY + 1.9, 1.28, 1.38, 'soot', .01, dens=6)
        octagon(w, t, FY, FR_ + .05, .5, .0, 1.5, 'rust', .02)
        octagon(w, t, FY, FR_ + .20, .55, -.34, .1, 'slate', .05)
        octagon(w, t, FY, FR_ - .04, .10, -.40, -.2, 'mustard', .015)
        # The motor on two struts.
        w.box(t - FR_, t + FR_, FY - .09, FY + .09, .62, .80, 'dark', .02)
        w.box(t - .09, t + .09, FY - FR_, FY + FR_, .62, .80, 'dark', .02)
        w.tube((t, FY, .45), (t, FY, .95), .42, 'dark', n=22)
    for t0, t1 in ((a, FANS[0] - 1.6), (FANS[0] + 1.6, FANS[1] - 1.6), (FANS[1] + 1.6, FANS[2] - 1.6), (FANS[2] + 1.6, c)):
        w.box(t0, t1, FY - FR_ - .5, FY + FR_ + .5, .05, .5, 'slate', 0)
    w.box(a - .1, c + .1, FY - FR_ - .75, FY - FR_ - .45, -.4, .4, 'dark', .05)
    k.word(w, FANS[1], FY - FR_ - 1.55, .62, 'МАШИННЫЙ ЗАЛ 2', 'ink', .072, wide=1.05)
    for t in (-8.6, -2.2, 4.2):
        w.box(t - 2.4, t + 2.4, 5.09, 5.16, -.36, -.18, 'warm', 0)
    k.cladding(w, a, c, 4.7, FY - FR_ - .8, 3, 1, 'slate')
    # Under them: a door, cabinets, a bank of valves.
    k.door(w, -11.9, -10.5, 0, leaf='rust', d=.0)
    k.cladding(w, S1 + 1.8, -12.1, 0, 4.6, 1, [1.5, 1], ['wall', 'slate'])
    k.cladding(w, -12.1, a, 2.75, 10.7, 1, [1, 2.2, 2.2], ['slate', 'wall', 'slate'])
    k.cladding(w, -10.1, a, 0, 2.7, 1, 1, 'slate')
    w.box(a, 3.5, 0, 4.6, .3, .45, 'slate', 0)
    k.mains(w, -9.8, 3.4, .35, [(.17, 'rust'), (.10, 'steel'), (.17, 'teal'), (.10, 'steel')], d=.02, step=2.1)
    for i in range(4):
        t = -8.7 + i * 3.4
        w.box(t - .62, t + .62, 2.0, 4.3, -.14, .3, 'wall' if i % 2 else 'slate', .04)
        w.box(t - .5, t + .5, 2.15, 4.12, -.17, -.12, 'dark', .02)
        k.hatch(w, t - .45, t + .45, 2.2, 2.42, 'mustard', .3, -.175)
        w.box(t - .4, t + .1, 3.6, 3.9, -.185, -.165, 'black', .01)
        w.box(t - .36, t - .36 + (.38, .24, .3, .2)[i], 3.7, 3.74, -.192, -.18, 'cyan', 0)
        w.box(t + .24, t + .32, 3.7, 3.78, -.19, -.165, ('amber', 'cyan', 'red', 'cyan')[i], 0)
        if i < 3:
            k.wheel(w.p(t + 1.7, 1.42, -.32), 'x', .30, .07, 'mustard', spokes=5, n=20)
            w.tube((t + 1.7, 1.42, -.30), (t + 1.7, 1.42, .1), .05, 'steel', n=10)
    # The cargo office on the deck: a cabin with a band of glass, its board on the roof.
    x0, _, z0, _, _, z1 = PLAN['booth']
    k.cab(w, z0 + .14, z1 - .14, .0, X1 - x0 - .3, high=3.0, wall='mustard')
    f = k.side([0, 0, 0, x0 + .1, 0, 0], '+x')
    k.board(f, (z0 + z1) / 2, 3.78, 4.6, .66, 'ГРУЗОВАЯ СЛУЖБА', 'c-name', d=.1, tag='freight', spill=(0xffc070, 5))
    for t in (z0 + .9, z1 - .9):
        f.box(t - .05, t + .05, 3.15, 3.5, .18, .28, 'dark', .01)
    k.box((-101.9, 3.2, z0 + .8), (-100.5, 4.0, z0 + 2.2), 'slate', .06)
    k.box((-101.7, 4.0, z0 + 1.0), (-100.7, 4.05, z0 + 2.0), 'grate', 0)
    k.cladding(w, 3.5, z1 + .1, 3.5, FY - FR_ - .8, 2, 1, 'wall')
    # Past the fans: panels, a ladder to the roof.
    k.cladding(w, c, 10.6, FY - FR_ - .7, 10.7, [1.4, 1], [1, 1.6], ['wall', 'slate', 'slate', 'wall'])
    k.cladding(w, z1 + .1, 13.0, 0, 5.1, [1.2, 1], [1.4, 1], ['slate', 'wall', 'wall', 'slate'])
    k.cladding(w, 10.6, 14.0, 5.2, 10.7, 1, [1, 1.4], ['slate', 'pale'])
    for t in (13.25, 13.75):
        w.box(t - .03, t + .03, .3, 13.0, -.30, -.24, 'mustard', .006)
    for i in range(36):
        w.box(13.25, 13.75, .5 + i * .345, .53 + i * .345, -.285, -.255, 'steel', 0)
    w.box(13.0, 14.0, 0, 5.1, .1, .4, 'dark', .03)
    # The freight gate.
    p, q = FREIGHT
    niche(w, p, q, 4.6, BACK, 'wall', 'plate', 'slate')
    k.gate(w, p, q, 4.6, corner=.95, jamb=.58, d0=-.40, d1=.5, mat='slate', lit='cold')
    k.netting(w, p, q, 0, 4.6, .34, 4, rim='mustard')
    k.goods(w, p + .15, q - .15, (.15, 1.35, 2.55), 2.3, BACK - .03, wide=(.6, 1.2), high=(.5, .95), gap=(.05, .25))
    k.crate(w.p(p + .5, 0, .9), w.p(p + 2.2, 1.2, 1.9), 'teal', 'mustard')
    k.crate(w.p(q - 1.9, 0, .8), w.p(q - .5, .9, 1.9), 'rust', 'dark')
    for i in range(3):
        t = p + .95 + i * 1.75
        w.box(t - .5, t + .5, 4.45, 4.5, 1.1, 1.4, 'cold', 0)
    k.area(w.p((p + q) / 2, 4.4, 1.2), (-.3, -1, 0), .3, 4.6, ICE, 80)
    w.box(p - .4, q + .4, 5.35, 6.85, -.30, .4, 'slate', .06)
    k.word(w, (p + q) / 2, 5.68, .88, 'СКЛАД', 'ink', -.30, deep=.12, wide=1.05)
    k.cladding(w, 14.0, p - .7, 0, 8.7, 1, [1, 1], ['slate', 'slate'])
    k.cladding(w, p - .6, q + .6, 6.95, 8.7, 3, 1, ['wall', 'slate', 'wall'])
    k.cladding(w, q + .7, Z1, 0, 8.7, [1, 1], [1.2, 1], ['wall', 'slate', 'slate', 'wall'])
    k.number(w, 23.4, 1.0, 2.6, '1', 'ink', .072)


def fans(k):
    """Six blades each, slow: the hot light behind them comes in beats."""
    for n, t in enumerate(FANS):
        k.room(f'pad_fan_{n}', 9)
        g = len(k.rooms) - 1
        x = X1 + .30
        for i in range(6):
            a = math.tau * i / 6
            c, s = math.cos(a), math.sin(a)
            for r0, r1, wide, tilt in ((.34, 1.1, .62, .62), (1.05, FR_ - .22, .92, .42)):
                up = (math.sin(tilt), -s * math.cos(tilt), c * math.cos(tilt))
                k.bar((x, FY + c * r0, t + s * r0), (x, FY + c * r1, t + s * r1), .05, wide, 'dark', up=up, cut=.012)
        k.tube((x - .26, FY, t), (x + .12, FY, t), .40, 'mustard', n=24, r2=.30)
        k.tube((x - .34, FY, t), (x - .24, FY, t), .16, 'dark', n=18)
        k.rooms[g]['moving'] = True
        k.moving.append({'room': g, 'kind': 'spin', 'at': [x, FY, t], 'axis': [1, 0, 0], 'speed': (.9, 1.15, .75)[n]})


# ---------------------------------------------------------------- the low works in the south

def bays():
    """The free lengths between the feet of the frames, from the east."""
    f = FR['x'][::-1]
    return [(q + 1.05, p - 1.05) for p, q in zip(f, f[1:])]


def south(k):
    """In its own shadow: a workshop, shutters, pumps, the heads of three tanks; a dotted line of red lamps along the edge of the roof."""
    w = k.side([X0, 0, Z0, X1, 0, Z1], '+z')
    top = 3.75
    S = bays()
    k.dens = 13
    # The roof slab and the terrace, its lip, its rail.
    k.box((X0, WY - .3, Z1 - .1), (X1 + .5, WY, Z1 + 16), 'plate', 0, dens=2.5)
    w.box(X0 - .3, X1 + .3, top, WY + .16, -.42, .3, 'dark', .06)
    w.box(X0 - .32, X1 + .3, WY - .06, WY + .08, -.50, -.36, 'mustard', .02)
    k.lampline(w, X0 + .7, X1 - .7, top + .34, 'signal', d=-.44, high=.09, parts=14, gap=1.1)
    k.rail((X0 + .2, WY, Z1 + .25), (X1 - .2, WY, Z1 + .25), 'bars', step=2.4)
    # Between the bays the feet of the frames: a dark wall behind each.
    for x in FR['x']:
        w.box(x - 1.05, x + 1.05, 0, top, .1, .72, 'dark', 0)
    for a, c in ((X0, FR['x'][0] - 1.05), (FR['x'][-1] + 1.05, X1 + .4)):
        k.cladding(w, a, c, 0, top, 1, [1.6, 1], ['slate', 'wall'])
    workshop(k, w, *S[0], top)
    a, c = S[1]
    k.box((a - .1, 0, Z1 + .5), (c + .1, WY - .3, Z1 + BACK + .4), 'soot', 0, dens=1)
    m = (a + c) / 2
    for i, (p, q) in enumerate(((a + .3, m - .35), (m + .35, c - .3))):
        k.shutter(w, p + .1, q - .1, 0, 3.3, 'teal' if i else 'slate')
        k.word(w, (p + q) / 2, 1.05, 1.2, str(3 - i), 'ink', .05, wide=1.1)
    for t in (a + .15, m, c - .15):
        w.box(t - .28, t + .28, 0, top, -.14, .3, 'dark', .04)
        w.box(t - .285, t + .285, 0, 1.05, -.155, .0, 'hazard', 0)
    w.box(a, c, 3.3, top, -.05, .3, 'slate', .03)
    pumps(k, w, *S[2], top)
    heads(k, w, *S[3], top)
    e = k.side([0, 0, 0, X0 - .14, 0, 0], '+x')
    k.cladding(e, Z1 + .1, Z1 + BACK + .4, -3.0, WY - .35, 1, [1, 1.6, 1], ['slate', 'wall', 'slate'])


def workshop(k, w, a, c, top):
    """A warm lit bay: a rotor on its stand, a bench, shelves, jackets; a low yellow barrier before it."""
    niche(w, a, c, top - .1, BACK + .3, 'mustard', 'plate', 'wall')
    k.gate(w, a + .3, c - .3, top - .25, corner=.8, jamb=.34, d0=-.22, d1=.35, mat='slate', lit='warm')
    k.board(w, (a + c) / 2, top + .02, 4.4, .6, 'МАСТЕРСКАЯ', 'c-name', d=-.62, tag='wrench', spill=(0xffb060, 6))
    # The barrier.
    for i in range(6):
        t = a + 1.0 + (c - a - 2.0) * i / 5
        w.box(t - .05, t + .05, 0, 1.0, .02, .12, 'dark', .012)
    for y, m in ((.92, 'mustard'), (.52, 'hazard')):
        w.box(a + .95, c - .95, y, y + .12, .0, .08, m, .012)
    # The rotor of an engine on a cradle.
    x, _, z = w.p(c - 3.2, 0, 2.0)
    for o, r in ((-.95, .62), (-.55, .92), (-.15, 1.02), (.25, .92), (.65, .70)):
        k.tube((x + o, 1.55, z), (x + o + .16, 1.55, z), r, 'steel', n=30)
        for i in range(16):
            q = math.tau * i / 16
            k.bar((x + o + .22, 1.55 + math.cos(q) * r * .5, z + math.sin(q) * r * .5), (x + o + .22, 1.55 + math.cos(q) * r * .98, z + math.sin(q) * r * .98), .12, .035, 'dark', up=(1, 0, 0), cut=0, dens=8)
    k.tube((x - 1.25, 1.55, z), (x + 1.2, 1.55, z), .26, 'rust', n=20)
    for o in (-1.12, 1.05):
        for s in (-1, 1):
            k.bar((x + o, 0, z + s * .8), (x + o, 1.4, z + s * .12), .12, .14, 'mustard', cut=.02)
        k.box((x + o - .1, 1.24, z - .22), (x + o + .1, 1.42, z + .22), 'dark', .02)
    k.box((x - 1.3, 0, z - .95), (x + 1.25, .1, z + .95), 'dark', .02)
    # The bench along the back, tools over it, jackets, shelves.
    p, q = a + .5, a + 5.2
    w.box(p, q, .86, .94, 2.7, 3.55, 'steel', .015)
    w.box(p + .1, q - .1, .0, .86, 2.85, 3.5, 'slate', .03)
    for i in range(4):
        t = p + .6 + i * 1.18
        w.box(t - .5, t + .5, .12, .78, 2.80, 2.86, 'rust' if i % 2 else 'mustard', .025)
    w.box(p, q, 1.25, 2.35, 3.52, 3.6, 'dark', .01)
    r = k.r
    for i in range(16):
        t = p + .2 + (q - p - .4) * i / 15
        h = r.uniform(.2, .55)
        w.box(t - .03, t + .03, 2.2 - h, 2.2, 3.46, 3.52, r.choice(['steel', 'steel', 'mustard', 'rust']), .006)
    w.box(p + .4, p + .9, .94, 1.22, 2.95, 3.3, 'mustard', .03)
    w.box(q - 1.3, q - .7, .94, 1.35, 3.1, 3.4, 'slate', .03)
    k.goods(w, q + .5, c - .4, (2.35, 2.95), 3.1, 3.68, wide=(.25, .6), high=(.2, .42))
    for i, m in enumerate(('rust', 'slate', 'mustard')):
        k.jacket(w, a + 5.9 + i * .52, 1.15, m, d=3.64)
    k.barrel(a + .75, Z1 + 1.0, 0, 1.0, .32, 'rust')
    k.barrel(a + 1.5, Z1 + .8, 0, 1.0, .32, 'teal')
    for t in (a + 2.9, c - 3.2):
        w.box(t - 1.1, t + 1.1, top - .20, top - .14, 1.7, 1.95, 'warm', 0)
        k.area(w.p(t, top - .24, 1.8), (0, -1, -.15), 2.2, .3, WARM, 52)


def pumps(k, w, a, c, top):
    """Three pumps of the port's water in cold light behind a rail, dark red mains that go up to the terrace."""
    niche(w, a, c, top - .1, BACK + .3, 'slate', 'plate', 'dark')
    for t in (a + .1, c - .1):
        w.box(t - .24, t + .24, 0, top, -.14, .3, 'dark', .04)
        w.box(t - .245, t + .245, 0, 1.1, -.155, .0, 'hazard', 0)
    k.rail(w.p(a + .4, 0, .08), w.p(c - .4, 0, .08), 'bars')
    for i in range(3):
        t = a + 2.0 + (c - a - 4.0) * i / 2
        x, _, z = w.p(t, 0, 1.9)
        k.box((x - .95, 0, z - .8), (x + .95, .22, z + .8), 'dark', .03)
        k.tube((x, .95, z - .1), (x, .95, z + .55), .74, 'teal', n=30)
        k.tube((x, .95, z - .22), (x, .95, z - .1), .50, 'steel', n=26)
        k.tube((x, .95, z - .62), (x, .95, z - .22), .36, 'mustard', n=24)
        for j in range(4):
            k.tube((x, .95, z - .58 + j * .09), (x, .95, z - .55 + j * .09), .39, 'dark', n=24)
        k.tube((x + .56, .95, z + .22), (x + .56, top, z + .22), .22, 'rust', n=20, caps=False)
        for y in (1.7, 2.9):
            k.tube((x + .56, y, z + .22), (x + .56, y + .12, z + .22), .29, 'dark', n=20)
        k.wheel((x + .56, 2.3, z - .10), 'z', .26, .06, 'mustard', spokes=5, n=18)
        w.box(t - .8, t + .8, top - .20, top - .15, 1.0, 1.2, 'cold', 0)
    w.tube((a + .1, 3.05, 3.2), (c - .1, 3.05, 3.2), .26, 'rust', n=20, caps=False)
    w.tube((a + .1, 2.45, 3.3), (c - .1, 2.45, 3.3), .14, 'steel', n=16, caps=False)
    k.area(w.p((a + c) / 2, top - .24, 1.1), (0, -1, .25), 8.0, .3, 0xa8dcff, 62)
    k.board(w, (a + c) / 2, top + .02, 3.4, .56, 'НАСОСНАЯ 2', 'c-name', d=-.62, tag='gear', spill=(0xffd9a0, 4))


def heads(k, w, a, c, top):
    """The heads of three lying tanks that come out of the wall, their numbers and valves."""
    k.box((a - .1, 0, Z1 + .5), (c + .1, WY - .3, Z1 + BACK + .4), 'soot', 0, dens=1)
    w.box(a, c, 0, top, .2, .5, 'dark', 0)
    for i in range(3):
        x = a + 2.1 + (c - a - 4.2) * i / 2
        k.tube((x, 1.92, Z1 - .75), (x, 1.92, Z1 + .5), 1.55, 'pale', n=40, caps=False)
        k.ball((x, 1.92, Z1 - .75), (1.55, 1.55, .62), 'pale', n=36)
        for z in (Z1 - .62, Z1 + .02):
            k.tube((x, 1.92, z), (x, 1.92, z + .14), 1.60, 'rust', n=40)
        k.box((x - 1.2, 0, Z1 - .7), (x + 1.2, .62, Z1 + .3), 'dark', .05)
        k.tube((x, 1.92, Z1 - 1.52), (x, 1.92, Z1 - 1.30), .30, 'steel', n=24)
        k.wheel((x, 1.92, Z1 - 1.56), 'z', .24, .05, 'mustard', spokes=5, n=18)
        k.tube((x, .75, Z1 - 1.12), (x, .30, Z1 - 1.12), .10, 'rust', n=14)
        q = k.side([0, 0, 0, 0, 0, Z1 - 1.37], '+z')
        q.box(x - .27, x + .27, 2.38, 3.06, .0, .03, 'dark', .012)
        for o in (-.18, .18):
            q.box(x + o - .02, x + o + .02, 2.5, 2.94, .03, .42, 'steel', 0)
        k.word(q, x, 2.50, .44, str(3 - i), 'ink', -.004, wide=1.1)
        w.box(x - .5, x + .5, top - .16, top - .10, -.9, -.7, 'warm', 0)
        w.box(x - .56, x + .56, top - .11, top - .04, -.95, -.4, 'dark', .01)
        k.area(w.p(x, top - .2, -.8), (0, -1, .5), 1.0, .2, WARM, 13)
    w.tube((a + .2, .30, -1.12), (c - .2, .30, -1.12), .10, 'rust', n=14)


def terrace(k):
    """On the roof of the works: three spheres on their legs, pipes between them, stacks at the west end. Against the sun they are shapes."""
    k.dens = 4
    z, r = 36.6, 4.05
    cy = WY + 5.35
    for x in PLAN['spheres']:
        k.ball((x, cy, z), r, 'pale', n=44)
        k.tube((x, cy - .12, z), (x, cy + .12, z), r * 1.015, 'dark', n=44, caps=False)
        for i in range(8):
            a = math.tau * (i + .5) / 8
            p = (x + math.cos(a) * r * .98, z + math.sin(a) * r * .98)
            k.tube((p[0], WY, p[1]), (p[0], cy, p[1]), .17, 'mustard', n=12)
            q = math.tau * (i + 1.5) / 8
            u = (x + math.cos(q) * r * .98, z + math.sin(q) * r * .98)
            k.bar((p[0], WY + .3, p[1]), (u[0], cy - 1.6, u[1]), .05, .05, 'dark', cut=.004)
        # A walk round the crown, a valve, a stair up the side.
        k.tube((x, cy + r * .93, z), (x, cy + r * .93 + .08, z), 1.9, 'dark', n=30)
        for i in range(10):
            a = math.tau * i / 10
            k.tube((x + math.cos(a) * 1.8, cy + r * .95, z + math.sin(a) * 1.8), (x + math.cos(a) * 1.8, cy + r * .95 + 1.0, z + math.sin(a) * 1.8), .035, 'mustard', n=6, caps=False)
            b = math.tau * (i + 1) / 10
            k.tube((x + math.cos(a) * 1.8, cy + r * .95 + 1.0, z + math.sin(a) * 1.8), (x + math.cos(b) * 1.8, cy + r * .95 + 1.0, z + math.sin(b) * 1.8), .04, 'mustard', n=6, caps=False)
        k.tube((x, cy + r, z), (x, cy + r + 1.2, z), .22, 'steel', n=14)
        for i in range(16):
            a0, a1 = -2.6 + i * .11, -2.6 + (i + 1) * .11
            h0, h1 = WY + .5 + i * .52, WY + .5 + (i + 1) * .52
            R = 4.75
            k.bar((x + math.cos(a0) * R, h0, z + math.sin(a0) * R), (x + math.cos(a1) * R, h1, z + math.sin(a1) * R), .7, .07, 'dark', cut=.005)
        k.word(k.side([0, 0, 0, 0, 0, z - r - .02], '+z'), x, cy - .7, 1.5, 'Т' + str(PLAN['spheres'].index(x) + 1), 'rust', -.02, deep=.02, wide=1.05)
    for y, m, q in ((WY + 1.0, 'rust', 31.4), (WY + 1.55, 'steel', 31.2), (WY + .55, 'rust', 30.7)):
        k.tube((X0 + 2, y, q), (X1 - 3, y, q), .22 if m == 'rust' else .13, m, n=16)
    for x in np.arange(X0 + 4, X1 - 3, 6.8):
        k.box((x - .12, WY, 30.4), (x + .12, WY + 1.9, 31.8), 'dark', .02)
    # Stacks and vents at both ends, boxes of machines behind.
    for x, zz, h, q, m in ((-157.6, 35.0, 17.5, .62, 'rust'), (-155.4, 37.6, 14.6, .5, 'steel'), (-158.0, 39.4, 12.4, .42, 'steel'), (-109.4, 35.4, 12.2, .55, 'steel')):
        k.tube((x, WY, zz), (x, h, zz), q, m, n=20)
        for y in np.arange(WY + 2, h, 2.8):
            k.tube((x, y, zz), (x, y + .2, zz), q * 1.13, 'dark', n=20)
        k.tube((x, h, zz), (x, h + .4, zz), q * 1.22, 'dark', n=20)
    for a, c in (((-115.4, WY, 34.2), (-111.4, WY + 3.0, 40.6)), ((-107.6, WY, 33.0), (-101.4, WY + 4.2, 40.6)), ((-154.6, WY, 40.2), (-117, WY + 1.4, 41.6))):
        k.box(a, c, 'slate', .1)
    k.box((-107.0, WY + 4.2, 34.4), (-102.2, WY + 4.7, 39.6), 'grate', .05)
    k.rail((X0 + .3, WY, 41.8), (X1 - .3, WY, 41.8), 'bars', step=3.2)
    k.dens = DENS


def frames(k):
    """Five A-frames that stand over the works, the girder on their heads, the rails of the trolley on their arms, the port's name on top."""
    k.dens = 8
    F, H = FR['foot'], FR['head']
    T = FR['top']
    for n, x in enumerate(FR['x']):
        P, Q = np.array((x, 0, F[0])), np.array((x, T + .4, H[0]))
        U, V = np.array((x, WY, F[1])), np.array((x, T + .4, H[1]))
        for p, q in ((P, Q), (U, V)):
            k.ibeam(p, q, 1.30, 1.0, 'dark', up=(0, 0, 1), edge='mustard')
            A = unit(q - p)
            m = max(3, int(np.linalg.norm(q - p) / 1.9))
            for j in range(1, m):
                c = p + (q - p) * j / m
                k.bar(c - (.62, 0, 0), c + (.62, 0, 0), .80, .07, 'dark', up=A, cut=.005)
        at = lambda p, q, y: p + (q - p) * (y - p[1]) / (q[1] - p[1])  # noqa: E731
        for y in (8.2, 13.6):
            k.bar(at(P, Q, y), at(U, V, y), .34, .46, 'mustard', cut=.03)
        k.bar(at(P, Q, 8.4), at(U, V, 13.4), .16, .20, 'dark')
        k.bar(at(U, V, 8.4), at(P, Q, 13.4), .16, .20, 'dark')
        k.bar(at(P, Q, 13.8), at(U, V, 18.6), .16, .20, 'dark')
        k.bar(at(U, V, 13.8), at(P, Q, 18.6), .16, .20, 'dark')
        # The shoe, its black arrows, the number, a line of red light on the shin.
        k.box((x - .95, 0, 25.32), (x + .95, .75, 26.7), 'dark', .07, dens=14)
        k.box((x - .97, .75, 25.30), (x + .97, 1.0, 26.7), 'hazard', .02, dens=14)
        for a, c in ((U[2] - .8, U[2] + .8),):
            k.box((x - .95, WY, a), (x + .95, WY + .6, c), 'dark', .07)
        o = k.side([0, 0, 0, 0, 0, 25.36], '+z')
        o.box(x - .52, x + .52, 1.6, 3.2, .02, .30, 'dark', .04, dens=20)
        k.number(o, x, 1.74, 1.34, str(5 - n), 'ink', .016)
        k.bar((x, 3.5, at(P, Q, 3.5)[2] - .52), (x, 7.0, at(P, Q, 7.0)[2] - .52), .08, .05, 'signal', up=(0, 0, 1), cut=0, dens=20)
        # The arm that holds the rails, its tie.
        k.ibeam((x, 19.05, 31.0), (x, 19.05, 21.35), .46, .66, 'dark', edge='mustard')
        k.bar((x, 23.4, GI['z'][0] - .1), (x, 19.3, 21.9), .16, .22, 'mustard')
        k.box((x - .3, 18.7, 21.2), (x + .3, 19.4, 21.5), 'hazard', .03)
    # The girder: two lattices, a closed walk between them, some fields shut with plates.
    y0, y1 = GI['y']
    for z in GI['z']:
        k.lattice((X0, y0 + .2, z), (X1, y0 + .2, z), y1 - y0 - .4, 'mustard', bar=.34, step=3.4)
    for x in np.arange(X0, X1 + .1, 6.8):
        for y in (y0 + .2, y1 - .2):
            k.box((min(x, X1 - .2) - .12, y - .16, GI['z'][0]), (min(x, X1 - .2) + .12, y + .16, GI['z'][1]), 'dark', .02)
    m = sum(GI['z']) / 2
    k.box((X0, y0 + .36, m - .55), (X1, y0 + .42, m + .55), 'grate', 0, dens=4)
    for z in (m - .55, m + .55):
        for y in (.95, 1.45):
            k.tube((X0, y0 + y, z), (X1, y0 + y, z), .035, 'mustard', n=6, caps=False, dens=4)
    for i, x in enumerate(np.arange(X0, X1 - .1, 6.8)):
        p, q = GI['z'][:: 1 if i % 2 else -1]
        k.bar((x, y1 - .2, p), (min(x + 6.8, X1), y1 - .2, q), .16, .20, 'dark')
    k.tube((X0 - .8, y0 + 1.0, 30.6), (X1, y0 + 1.0, 30.6), .55, 'rust', n=22, dens=4)
    k.tube((X0 - .8, y0 + 2.2, 30.8), (X1, y0 + 2.2, 30.8), .30, 'steel', n=18, dens=4)
    o = k.side([0, 0, 0, 0, 0, GI['z'][0] - .02], '+z')
    for a, c in ((X0 + 3.4, X0 + 10.2), (-139.6, -132.8), (-122.6, -119.2), (X1 - 6.8, X1)):
        o.box(a + .25, c - .25, y0 + .55, y1 - .55, .0, .12, 'slate', .04)
    k.lampline(o, X0 + 1, X1 - 1, y0 - .02, 'signal', d=-.20, high=.09, box=False, parts=9, gap=2.6)
    for z in GI['rails']:
        k.ibeam((X0, GI['rail_y'] - .28, z), (X1, GI['rail_y'] - .28, z), .32, .52, 'dark')
    # The name against the sky.
    m = FR['x'][2]
    o = k.side([0, 0, 0, 0, 0, GI['z'][0] + .35], '+z')
    k.word(o, m, y1 + .75, 3.3, 'КАСКАД', 'soot', 0, deep=.42, wide=1.05)
    for y in (y1 + .62, y1 + 4.1):
        k.box((m - 9.4, y - .09, GI['z'][0] + .36), (m + 9.4, y + .09, GI['z'][0] + .56), 'dark', .02)
    for i in range(9):
        x = m - 9.2 + i * 2.3
        k.box((x - .07, y1, GI['z'][0] + .40), (x + .07, y1 + 4.2, GI['z'][0] + .54), 'dark', .01)
        k.bar((x, y1 + 3.6, GI['z'][0] + .5), (x, y1, GI['z'][0] + 2.4), .08, .08, 'dark')
    k.dens = DENS


def trolley(k):
    """It goes along the girder with a container; the shadow goes over the deck under it."""
    k.room('pad_trolley', 12, sun=1)
    g = len(k.rooms) - 1
    x, y = -130.0, GI['rail_y']
    z0, z1 = GI['rails']
    m = (z0 + z1) / 2
    k.box((x - 2.2, y - 1.0, z0 - .3), (x + 2.2, y - .62, z1 + .3), 'dark', .05)
    k.box((x - 2.24, y - .92, z0 - .34), (x + 2.24, y - .74, z0 - .28), 'hazard', 0)
    for o in (-1.7, 1.7):
        for z in (z0, z1):
            k.box((x + o - .3, y - .66, z - .30), (x + o + .3, y - .52, z + .30), 'mustard', .02)
            k.tube((x + o, y + .16, z - .12), (x + o, y + .16, z + .12), .17, 'steel', n=16)
            k.box((x + o - .05, y - .6, z - .27), (x + o + .05, y + .2, z - .20), 'dark', .01)
            k.box((x + o - .05, y - .6, z + .20), (x + o + .05, y + .2, z + .27), 'dark', .01)
    k.tube((x - 1.2, y - 1.3, m), (x + 1.2, y - 1.3, m), .34, 'mustard', n=22)
    for i in range(6):
        k.tube((x - 1.05 + i * .36, y - 1.3, m), (x - .87 + i * .36, y - 1.3, m), .38, 'steel', n=22)
    k.box((x - 1.5, y - 1.7, m - .5), (x - 1.25, y - .9, m + .5), 'dark', .03)
    k.box((x + 1.25, y - 1.7, m - .5), (x + 1.5, y - .9, m + .5), 'dark', .03)
    # The driver's cabin hangs under it.
    k.box((x + 2.3, y - 2.9, m - .8), (x + 3.9, y - .7, m + .8), 'mustard', .08)
    k.box((x + 2.26, y - 2.2, m - .82), (x + 3.94, y - 1.3, m + .82), 'black', .03)
    k.box((x + 2.5, y - 2.94, m - .5), (x + 3.7, y - 2.9, m + .5), 'cold', 0)
    for o in (-2.0, 2.0):
        k.box((x + o - .08, y - .62, z0 - .22), (x + o + .08, y - .46, z0 - .06), 'amber', .01)
    top = y - 5.2
    for o in (-2.2, 2.2):
        for s in (-.8, .8):
            k.tube((x + o * .45, y - 1.0, m + s * .5), (x + o, top + .3, m + s), .026, 'steel', n=6, caps=False)
    k.box((x - 2.9, top + .06, m - 1.0), (x + 2.9, top + .30, m + 1.0), 'hazard', .03)
    for o in (-2.86, 2.6):
        k.box((x + o, top, m - 1.16), (x + o + .26, top + .24, m + 1.16), 'dark', .03)
    container(k, x - 3.03, top - 2.62, m - 1.22, 'teal', 'КАСКАД')
    k.rooms[g]['moving'] = True
    k.moving.append({'room': g, 'kind': 'slide', 'move': [18.0, 0, 0], 'back': [-20.0, 0, 0], 'speed': 1.1, 'wait': 9})


# ---------------------------------------------------------------- what stands on the deck

def things(k):
    """Tanks, containers, the tug and its carts, a tower of lamps, cones."""
    k.dens = 16
    for i, (x, z) in enumerate(PLAN['tanks']):
        # A cold tank: a frame round its foot, a walk at its head, pipes back to the wall.
        k.box((x - 1.72, 0, z - 1.72), (x + 1.72, .22, z + 1.72), 'dark', .05)
        k.box((x - 1.74, .22, z - 1.74), (x + 1.74, .27, z + 1.74), 'hazard', 0)
        for o in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            k.box((x + o[0] * 1.15 - .12, .2, z + o[1] * 1.15 - .12), (x + o[0] * 1.15 + .12, 1.3, z + o[1] * 1.15 + .12), 'mustard', .03)
        k.tube((x, .75, z), (x, 1.3, z), .5, 'dark', n=32, r2=1.45)
        k.tube((x, 1.3, z), (x, 6.6, z), 1.5, 'pale', n=40, caps=False)
        k.ball((x, 6.6, z), (1.5, .62, 1.5), 'pale', n=36)
        for y in (1.55, 3.3, 5.2, 6.35):
            k.tube((x, y, z), (x, y + .12, z), 1.54, 'rust' if y in (3.3, 5.2) else 'dark', n=40)
        k.tube((x, 7.1, z), (x, 7.6, z), .16, 'steel', n=14)
        k.tube((x + .5, 6.95, z - .3), (x + .5, 7.35, z - .3), .30, 'steel', n=16)
        k.tube((x - .6, 1.0, z - .6), (x - .6, 1.0, Z0 + .2), .16, 'rust', n=16)
        k.tube((x + .5, 1.45, z - .7), (x + .5, 1.45, Z0 + .2), .10, 'steel', n=12)
        k.word(k.side([0, 0, z + 1.50, 0, 0, 0], '-z'), x, 3.75, 1.1, 'К' + str(2 - i), 'soot', -.06, deep=.03, wide=1.1)
        # A ladder in its hoops.
        for q in (-.24, .24):
            k.box((x + 1.62, .3, z + q - .02), (x + 1.67, 7.3, z + q + .02), 'mustard', .005)
        for j in range(19):
            k.box((x + 1.63, .5 + j * .35, z - .24), (x + 1.66, .53 + j * .35, z + .24), 'steel', 0)
    # Containers by the cargo lift.
    x0, _, z0, _, _, _ = PLAN['stack']
    container(k, x0 + .15, 0, z0 + .06, 'rust', 'КАСКАД')
    container(k, x0 + 6.5, 0, z0 + .06, 'mustard', 'РУДА', ink='soot')
    container(k, x0 + .55, 2.62, z0 + .10, 'slate', 'ВОДА')
    x0, _, z0, _, _, _ = PLAN['single']
    container(k, x0 + .02, 0, z0 + .0, 'teal', 'ПОЯС')
    tug(k)
    for b in PLAN['carts']:
        cart(k, b)
    tower(k)
    for x, z in ((-124.2, 17.9), (-120.2, 17.4), (-113.6, 16.2), (-113.6, 12.8), (-113.6, 9.4), (-139.4, 17.6), (-145.2, 17.8)):
        k.box((x - .17, 0, z - .17), (x + .17, .04, z + .17), 'soot', .01)
        k.tube((x, .04, z), (x, .62, z), .13, 'orange', n=16, r2=.03)
        k.tube((x, .26, z), (x, .38, z), .088, 'white', n=16, r2=.066)
    # Drums and pallets by the workshop, chocks in a rack.
    for x, z, m in ((-108.4, 24.4, 'rust'), (-107.7, 24.5, 'rust'), (-108.05, 23.75, 'teal'), (-106.7, 24.5, 'mustard')):
        k.barrel(x, z, .14, .95, .31, m)
    k.box((-108.85, 0, 23.35), (-106.3, .13, 24.9), 'dark', .02)
    k.dens = DENS


def wheels(k, pts, r=.38, wide=.28):
    for x, z in pts:
        k.tube((x, r, z - wide / 2), (x, r, z + wide / 2), r, 'rubber', n=24)
        for s in (-1, 1):
            k.tube((x, r, z + s * wide * .46), (x, r, z + s * (wide * .5 + .015)), r * .56, 'mustard', n=18)
            k.tube((x, r, z + s * wide * .5), (x, r, z + s * (wide * .5 + .05)), r * .2, 'dark', n=12)


def tug(k):
    """The tug: low, heavy, a roof on four posts, lamps front and back; it looks at the ship."""
    x0, _, z0, x1, _, z1 = PLAN['tug']
    m = (z0 + z1) / 2
    wheels(k, [(x0 + .75, z0 + .2), (x0 + .75, z1 - .2), (x1 - .75, z0 + .2), (x1 - .75, z1 - .2)], .42, .34)
    k.box((x0 + .1, .30, z0 + .30), (x1 - .1, .62, z1 - .30), 'dark', .05)
    k.box((x0, .46, z0 + .06), (x0 + 1.35, 1.02, z1 - .06), 'mustard', .09)
    k.box((x1 - 1.05, .46, z0 + .06), (x1, .98, z1 - .06), 'mustard', .09)
    k.box((x0 + 1.3, .46, z0 + .08), (x1 - 1.0, .66, z1 - .08), 'slate', .03)
    k.box((x0 - .06, .32, z0 + .1), (x0 + .08, .66, z1 - .1), 'hazard', .03)
    k.box((x1 - .08, .32, z0 + .1), (x1 + .04, .62, z1 - .1), 'hazard', .03)
    for i in range(5):
        k.box((x0 + .25 + i * .18, 1.015, z0 + .5), (x0 + .33 + i * .18, 1.035, z1 - .5), 'dark', .005)
    for z in (z0 + .28, z1 - .28):
        k.box((x0 - .02, .74, z - .14), (x0 + .03, .90, z + .14), 'cold', .01)
        k.box((x1 - .03, .74, z - .12), (x1 + .02, .84, z + .12), 'red', .01)
    k.box((x1 - 1.55, .66, m - .32), (x1 - 1.05, .92, m + .32), 'soot', .05)
    k.box((x1 - 1.18, .9, m - .30), (x1 - 1.02, 1.5, m + .30), 'soot', .05)
    k.box((x0 + 1.34, 1.0, m - .45), (x0 + 1.52, 1.32, m + .45), 'dark', .03)
    k.bar((x0 + 1.55, 1.18, m), (x0 + 1.86, 1.30, m), .04, .04, 'steel')
    k.wheel((x0 + 1.88, 1.31, m), 'x', .19, .035, 'dark', spokes=3, n=18)
    for x in (x0 + 1.32, x1 - .95):
        for z in (z0 + .16, z1 - .16):
            k.box((x - .04, .9, z - .04), (x + .04, 1.98, z + .04), 'dark', .01)
    k.box((x0 + 1.15, 1.96, z0 + .05), (x1 - .78, 2.05, z1 - .05), 'mustard', .03)
    k.tube((x1 - 1.2, 2.05, m), (x1 - 1.2, 2.2, m), .09, 'amber', n=14)
    k.word(k.side([0, 0, z1 - .06, 0, 0, 0], '-z'), x1 - .52, .58, .26, '07', 'soot', -.004)


def cart(k, b):
    """A flat cart with a drawbar and cases under a net."""
    x0, _, z0, x1, h, z1 = b
    wheels(k, [(x0 + .6, z0 + .16), (x0 + .6, z1 - .16), (x1 - .6, z0 + .16), (x1 - .6, z1 - .16)], .27, .2)
    k.box((x0, .46, z0), (x1, .60, z1), 'slate', .03)
    k.box((x0 - .01, .48, z0 - .012), (x1 + .01, .56, z1 + .012), 'hazard', .01)
    k.bar((x0, .42, (z0 + z1) / 2), (x0 - .7, .40, (z0 + z1) / 2), .08, .08, 'dark')
    r = k.r
    x = x0 + .12
    while x < x1 - .7:
        l = r.uniform(.75, 1.15)
        l = min(l, x1 - .1 - x)
        hh = r.uniform(.55, 1.0)
        k.crate((x, .6, z0 + .12), (x + l, .6 + hh, z0 + 1.0), r.choice(['slate', 'mustard', 'teal', 'wall']), 'dark', .03)
        k.crate((x + .04, .6, z0 + 1.06), (x + l - .02, .6 + r.uniform(.5, .95), z1 - .1), r.choice(['rust', 'slate', 'wall', 'pale']), 'dark', .03)
        x += l + .05


def tower(k):
    """Lamps on a mast, on a trailer: they look at the ship's tail and at the lift."""
    x0, _, z0, x1, _, z1 = PLAN['tower']
    x, z = (x0 + x1) / 2, (z0 + z1) / 2
    wheels(k, [(x0 + .3, z), (x1 - .3, z)], .3, .2)
    k.box((x0 + .1, .35, z0 + .2), (x1 - .1, 1.15, z1 - .2), 'mustard', .06)
    for i in range(4):
        k.box((x0 + .3 + i * .3, .5, z0 + .18), (x0 + .5 + i * .3, 1.0, z0 + .21), 'dark', .01)
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.bar((x + sx * .5, .4, z + sz * .4), (x + sx * 1.0, .03, z + sz * .85), .07, .07, 'dark')
            k.box((x + sx * 1.0 - .13, 0, z + sz * .85 - .13), (x + sx * 1.0 + .13, .04, z + sz * .85 + .13), 'steel', .01)
    k.tube((x, 1.1, z), (x, 4.2, z), .10, 'dark', n=14)
    k.tube((x, 4.2, z), (x, 7.0, z), .07, 'steel', n=12)
    k.box((x - 1.05, 6.95, z - .06), (x + 1.05, 7.08, z + .06), 'dark', .02)
    for i, (o, to) in enumerate(((-.85, (-139, 1.5, 9)), (-.3, (-134, 2.5, 8)), (.3, (-126, 0, 9)), (.85, (-119, 0, 11)))):
        k.flood((x + o, 7.35, z - .1), to, .40, 'cold', stem=(x + o, 7.05, z))


# ---------------------------------------------------------------- the light

def lamps(k):
    """By day the lamps only help: warm under the gallery and at the works, cold in the portal, fire out of the fans."""
    S0, S1 = PLAN['portal']['z']
    m = (S0 + S1) / 2
    for t in (S0 + .6, S1 - .6):
        k.spot((X1 - 1.75, PLAN['portal']['top'] + 2.9, t), (X1 - 3.0, 0, t), 0xf4eee2, .55 * math.pi * 40, angle=92, soft=.7, reach=11, air=.16, radius=.2)
    k.area((X1 - .7, 5.95, m), (.75, -1, 0), .2, 7.0, 0xfff0d8, 16)
    k.area((X1 + .2, 1.7, m), (-1, -.1, 0), 4.6, 2.8, 0xffc890, 16)
    for i, x in enumerate((-108.8, -114.6, -125.0, -129.2, -137.8, -147.0)):
        k.spot((x, 3.4, Z0 + 1.45), (x, 0, Z0 + 1.7), WARM, .75 * math.pi * 11.6, angle=112, soft=.8, reach=6, air=.12 if i in (0, 2, 4) else 0, radius=.15)
    for t in GLOW:
        k.spot((t, GY + 2.96, Z0 + .28), (t, GY, Z0 + 1.0), WARM, .95 * math.pi * 9.2, angle=124, soft=.8, reach=6, air=0, radius=.12)
    for i, t in enumerate(FANS):
        k.area((X1 - .1, FY, t), (-1, -.55, 0), 3.0, 3.0, FIRE, 78)
        k.jet((X1 - .3, FY + .6, t), (-2.6, 2.4, -1.2), .9, 2.3, (.44, .25, .13), .42, speed=1.3)
    # The wall in the shade: a line lamp over the cabinets, floods at the ladder, the freight gate, the number.
    for t in (-8.6, -2.2, 4.2):
        k.area((X1 - .28, 5.08, t), (-.25, -1, 0), .16, 4.6, WARM, 34)
    for z, y, to, e in ((-21.9, 9.9, (X1 - .4, 1.5, -21.6), .8), (12.0, 9.9, (X1 - .6, 0, 12.2), .7), (17.6, 8.0, (X1 - 3.2, 0, 17.6), .95), (23.2, 8.0, (X1 - .5, 1.6, 23.4), .8)):
        q = (X1 - 1.35, y, z)
        k.flood(q, to, .34, 'warm', stem=(X1 + .1, y + .35, z))
        k.spot(q, to, WARM, e * math.pi * math.dist(q, to) ** 2, angle=70, soft=.7, air=0, radius=.15)
    a, c = bays()[0]
    k.area((((a + c) / 2), 3.3, Z1 + 2.2), (0, -.55, 1), 8.0, .25, WARM, 46)
    # Floods of the cornice, of the girder and of the tower.
    for x in (-111.6, -124.1, -136.6, -149.1):
        p, q = (x, 17.3, Z0 + 1.9), (x - 1.5, 0, -9)
        k.flood(p, q, .62, 'cold', stem=(x, 17.7, Z0 + 1.1))
        k.spot(p, q, ICE, .34 * math.pi * math.dist(p, q) ** 2, angle=64, soft=.6, air=0, radius=.25)
    for x in (-149.6, -136.0, -122.4):
        p, q = (x, 19.2, 26.4), (x, 0, 9)
        k.flood(p, q, .62, 'cold', stem=(x, 19.6, 27.1))
        k.spot(p, q, 0xfff0d8, .34 * math.pi * math.dist(p, q) ** 2, angle=62, soft=.6, air=0, radius=.25)
    x, z = -126.7, 19.0
    k.spot((x - .5, 7.3, z - .3), (-137, 1.5, 7), ICE, 420, angle=58, soft=.5, reach=20, air=.05, radius=.2)
    k.spot((x + .5, 7.3, z - .3), (-120, 0, 10.5), ICE, 260, angle=62, soft=.5, reach=15, air=.05, radius=.2)
    # Vapour off the cold tanks, steam from the terrace's stacks and from the gutter.
    k.jet((-151.2, 7.5, -19.2), (1.6, 3.4, 1.2), .25, 1.3, (.62, .55, .46), .5, speed=1.0)
    k.jet((-157.6, 17.9, 35.0), (-2.0, 8.0, -3.0), .7, 3.0, (.66, .50, .34), .55, speed=1.0)
    k.jet((-109.0, 34.0, -29.0), (-3.0, 9.0, -2.0), .9, 3.4, (.66, .52, .38), .5, speed=1.0)


def main():
    k = City('pad', 61, HUB['rooms'], glow={'signal': 9, 'cyan': 6, 'cold': 11})
    E = eyes()
    k.room('pad', DENS, sun=1, eyes=E, seen=1600)
    deck(k)
    paint(k)
    edge(k)
    lamps(k)
    k.room('pad_walls', DENS, sun=1, eyes=E, seen=2500)
    north(k)
    roofline(k)
    east(k)
    k.room('pad_works', DENS, sun=1, eyes=E, seen=2500)
    south(k)
    terrace(k)
    frames(k)
    k.room('pad_things', DENS, sun=1, eyes=E, seen=420)
    things(k)
    k.group = 0
    stuff = PLAN['solid']
    for x, y, z in grid([X0, 0, Z0, X1, 0, Z1], 4.5, (1.15,), .8) + [(x, GY + 1.15, GE - .9) for x in range(int(X0) + 2, int(X1), 6)] + [(-162, GY + 1.15, -22)]:
        if not any(t[0] - .04 < x < t[3] + .04 and t[2] - .04 < z < t[5] + .04 and t[1] < y < t[4] + .1 for t in stuff):
            k.probe((x, y, z))
    fans(k)
    trolley(k)
    if MODE != 'nocull':
        k.cull()
    k.pack(*{'grey': (4096, 1024), 'nocull': (4096, 1024)}.get(MODE, (4096, 2048)))
    # What only shades: the port behind the east wall, its masses, the bodies behind the niches.
    blocks = [*MASS['strelka'], [X1 + 1.7, -3, -48, X1 + 60, 12, 14], [X1 + 1.7, -3, 14, X1 + 60, 10, 60], [X0, -14, Z0 - 16, X1, TOP, Z0 - BACK - .3], [X0, -14, Z1 + BACK + .5, X1, WY - .3, Z1 + 16]]
    k.bake(blocks, samples={'grey': 48, 'nocull': 32, 'draft': 256}.get(MODE, 1200), sky=(.24, .205, .160), sun=5.0)
    k.write(HERE)


main()
