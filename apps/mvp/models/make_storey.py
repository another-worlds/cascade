"""The storey of boxes under the hangars А1 and А2, built and lit in Blender (ADR 0098).

    blender --background --factory-startup --python apps/mvp/models/make_storey.py -- [grey|draft|final]

Two lanes under a deck held by a row of posts, a row of boxes on both sides,
the two shafts of the floors that are lifts, and the people's way down: the
shaft of their lift, a gallery under the ceiling, stairs. Round the stairs lies
the pilot's own hangar, two boxes in one: the stand of the ship and the half to
live in; behind it the store of ships (ADR 0099). The cells come from crates/cascade-core/data/mvp-hangars.json, what
stands in the boxes from storey.json; gen-places.mjs makes the colliders from
the same two files. What moves (floors, lids, gates, pallets, ships, the car) is drawn
by src/hangars.mjs. x and z are the city's metres, y 0 is the storey's floor.
Writes storey_parts.bin, storey_parts.json and storey_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side, grid  # noqa: E402

PORT = json.load(open(os.path.join(HERE, '../../../crates/cascade-core/data/mvp-hangars.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'storey.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
# The hangars' own colours, a little warmer in the walls.
PAINT = {'wall': (.30, .32, .33), 'pale': (.60, .61, .60), 'dark': (.062, .066, .074), 'plate': (.17, .175, .182), 'teal': (.05, .115, .17)}
GRID, Y0 = PORT['grid'], PLAN['y']
TOP, DECK = PORT['ceiling'] - Y0, PORT['deck'] - Y0
PITCH, BACK, A0, A1, SOUTH = GRID['pitch'], *GRID['edges']
HALF, HEAD, GAP = PLAN['half'], PLAN['head'], .15
WAY = PLAN['people']
GY = WAY['gallery_y']
OWN, HOME = PORT['private'], PLAN['own']


def col(c):
    return GRID['x0'] + (c - GRID['col0']) * PITCH


X0, X1 = col(0) - PITCH / 2, col(GRID['cols'] - 1) + PITCH / 2


def panels(k, w, a, b, y0, y1, n, low=4.4):
    """A big plain wall: ribs, a tall panel over a darker foot, a belt with a lit line, a run of pipes at the top."""
    r = k.r
    w.box(a, b, y0, y1 + .3, .5, .6, 'dark', 0)
    for i in range(n + 1):
        t = max(a + .18, min(b - .18, a + (b - a) * i / n))
        w.box(t - .18, t + .18, y0, y1, .02, .5, 'dark', .03)
    for i in range(n):
        s, e = a + (b - a) * i / n + .22, a + (b - a) * (i + 1) / n - .22
        if e - s < .4:
            continue
        w.box(s, e, y0 + .1, y0 + 1.0, .1, .4, 'dark', .03)
        c = r.random()
        if c < .62:
            m = r.choice(['wall', 'wall', 'pale'])
            q = max(1, round((e - s) / 2.4))
            for j in range(q):
                w.box(s + (e - s) * j / q + .02, s + (e - s) * (j + 1) / q - .02, y0 + 1.05, y0 + low - .1, .14, .4, m, .04)
        elif c < .84:
            y = y0 + 1.3
            while y < y0 + low - .4:
                rr = r.choice([.08, .12, .17])
                w.tube((s - .2, y + rr, .3), (e + .2, y + rr, .3), rr, r.choice(['steel', 'brass', 'pale', 'teal', 'orange']), n=10, caps=False)
                y += 2 * rr + r.uniform(.12, .3)
        else:
            w.box(s, e, y0 + 1.05, y0 + low - .1, .2, .4, 'dark', .02)
            for j in range(6):
                w.box(s + .15, e - .15, y0 + 1.4 + j * .42, y0 + 1.6 + j * .42, .1, .24, 'steel', .01)
        if y1 - y0 > low + 2:
            w.box(s, e, y0 + low + .45, y1 - 1.5, .16, .4, r.choice(['wall', 'wall', 'pale', 'dark']), .05)
    if y1 - y0 > low + 2:
        w.box(a, b, y0 + low, y0 + low + .36, -.04, .5, 'dark', .04)
        for y, rr, m in ((y1 - 1.15, .16, 'steel'), (y1 - .72, .1, 'brass'), (y1 - .35, .14, 'teal')):
            w.tube((a, y, .26), (b, y, .26), rr, m, n=10, caps=False)


def plates(k, x0, z0, x1, z1, size=3.9):
    n, m = max(1, round((x1 - x0) / size)), max(1, round((z1 - z0) / size))
    k.box((x0 - .3, -.2, z0 - .3), (x1 + .3, -.1, z1 + .3), 'dark', 0)
    for i in range(n):
        for j in range(m):
            k.box((x0 + (x1 - x0) * i / n + .008, -.06, z0 + (z1 - z0) * j / m + .008), (x0 + (x1 - x0) * (i + 1) / n - .008, 0, z0 + (z1 - z0) * (j + 1) / m - .008), 'plate', .012)


def lamp(k, x, z, y, mat, L=3.0, along='x', w=.3, power=0, reach=24):
    a, b = (L / 2, w) if along == 'x' else (w, L / 2)
    k.box((x - a - .12, y, z - b - .12), (x + a + .12, y + .3, z + b + .12), 'dark', .03)
    k.box((x - a, y - .04, z - b), (x + a, y, z + b), mat, 0)
    if power:
        k.lamp((x, y - 1.6, z), 0xffc98a if mat == 'warm' else 0xdcebff, power, reach)


EYES = [(x, y, z) for x in range(int(X0) + 4, int(X1), 12) for z in (19, 29, 40, 52, 62) for y in (1.65, 6)]
HIGH = [(37, GY + 1.65, z) for z in range(18, 57, 4)]


def lanes(k, part):
    """Two columns of cells of the hall between the rows of boxes."""
    x0, x1 = X0 + part * 2 * PITCH, X0 + (part + 1) * 2 * PITCH
    k.room(f'lane_{part}', 6, eyes=[e for e in EYES + HIGH if x0 - 40 < e[0] < x1 + 40])
    plates(k, x0, A0, x1, A1)
    # The ways of the pallets: a lit guide down the middle, the edges of their sweep in white and yellow.
    w = PORT['pallet']['l'] / 2 + .1
    n = 12
    for z in GRID['rows'][1:3]:
        for i in range(n):
            a = x0 + (x1 - x0) * i / n
            k.box((a + .8, -.01, z - .06), (a + (x1 - x0) / n - .8, .012, z + .06), 'cyan', 0)
        for s in (-1, 1):
            for i in range(n):
                a = x0 + (x1 - x0) * i / n
                k.box((a, -.01, z + s * w - .09), (a + (x1 - x0) / n - .5, .008, z + s * w + .09), 'white' if i % 2 else 'orange', 0)
    # The ceiling: deep girders across, ducts along, lamps between them over both lanes.
    k.box((x0 - .1, TOP + .5, A0 - .5), (x1 + .1, TOP + .6, A1 + .5), 'dark', 0)
    for i in range(5):
        x = x0 + (x1 - x0) * i / 4
        if part and i == 0:
            continue
        x = min(max(x, X0 + .4), X1 - .4)
        k.box((x - .3, TOP - 1.0, A0 - .3), (x + .3, TOP + .5, A1 + .3), 'dark', .05)
        k.box((x - .55, TOP - 1.12, A0 - .3), (x + .55, TOP - 1.0, A1 + .3), 'steel', .02)
    r = k.r
    for z, kind in ((18.6, 'duct'), (21.4, 'tray'), (36.2, 'pipe'), (38.0, 'duct'), (43.0, 'duct'), (45.0, 'pipe'), (59.4, 'tray'), (62.2, 'duct'), (32.0, 'pipe'), (49.4, 'pipe')):
        if kind == 'duct':
            k.box((x0, TOP - .72, z - .7), (x1, TOP + .1, z + .7), r.choice(['steel', 'wall']), .05)
            for i in range(9):
                x = x0 + (x1 - x0) * (i + .5) / 9
                k.box((x - .05, TOP - .76, z - .74), (x + .05, TOP + .1, z + .74), 'dark', 0)
        elif kind == 'pipe':
            for j, rr in enumerate((.16, .1, .2)):
                k.tube((x0, TOP - .5, z + j * .5), (x1, TOP - .5, z + j * .5), rr, ('steel', 'brass', 'teal')[j], n=10, caps=False)
        else:
            k.box((x0, TOP - .5, z - .4), (x1, TOP - .44, z + .4), 'steel', 0)
            for j in range(5):
                k.tube((x0, TOP - .4, z - .3 + j * .15), (x1, TOP - .4, z - .3 + j * .15), .055, 'rubber', n=6, caps=False)
    for c in range(4):
        x = x0 + (x1 - x0) * (c + .5) / 4
        for i, z in enumerate((25.4, 33.6, 48.0, 56.0)):
            lamp(k, x, z, TOP - .9, 'cold', 4.4, w=.24, power=70 if (c + i) % 2 == 0 else 0, reach=30)
    # The posts between the lanes: a lit band at the head, hazard at the foot, the way's number.
    h, z = PLAN['columns']['half'], PLAN['columns']['z']
    for c in range(1, GRID['cols']):
        x = X0 + c * PITCH
        if not x0 <= x < x1 - .1:
            continue
        # The post under the people's gallery ends there: it carries it, the way stays free.
        top = GY - .3 if WAY['gallery'][0] < x < WAY['gallery'][2] else TOP
        k.box((x - h + .06, 0, z - h + .06), (x + h - .06, top, z + h - .06), 'wall', .08)
        k.box((x - h, 0, z - h), (x + h, 1.5, z + h), 'hazard', .05)
        for y in (1.5, 8.4) + ((TOP - 1.3,) if top == TOP else ()):
            k.box((x - h - .03, y, z - h - .03), (x + h + .03, y + .3, z + h + .03), 'dark', .03)
        for a in (-1, 1):
            k.box((x - h + .3, 5.0, z + a * h - .05), (x + h - .3, 8.0, z + a * h + .05), 'cold' if c % 2 else 'warm', 0)
            k.tube((x + a * (h + .14), 1.8, z), (x + a * (h + .14), top - (1.2 if top == TOP else .06), z), .09, 'steel', n=10)
            k.lamp((x, 6.5, z + a * 2), 0xdcebff if c % 2 else 0xffc98a, 14, 12)
    # The rock opposite the floors: the wall of the board (src/hangars.mjs draws the board itself).
    for c, row in GRID['solid']:
        if not x0 < col(c) < x1:
            continue
        v = Side(k, [col(c) - PITCH / 2 - .8, 0, A0, col(c) + PITCH / 2 + .8, TOP, A1], '-z')
        panels(k, v, v.t0, v.t1, 0, TOP - .3, 4)
        for s in (-1, 1):
            v.box(col(c) + s * 9.4 - .3, col(c) + s * 9.4 + .3, 3.2, 12.2, -.25, .1, 'dark', .04)
            v.box(col(c) + s * 9.4 - .06, col(c) + s * 9.4 + .06, 3.6, 11.8, -.28, -.24, 'cold', 0)
        v.box(col(c) - 9.4, col(c) + 9.4, 3.1, 3.4, -.3, .1, 'dark', .04)
        v.box(col(c) - 9.4, col(c) + 9.4, 12.0, 12.4, -.6, .1, 'dark', .04)
        v.box(col(c) - 9.0, col(c) + 9.0, 11.96, 12.0, -.5, -.3, 'cold', 0)
    # The ends of the hall.
    for c, s in ((0, '-x'), (4, '+x')):
        if part == c:
            v = Side(k, [X0, 0, A0, X1, TOP, A1], s)
            panels(k, v, A0, A1, 0, TOP - .3, 9)
            for z in (26, 32, 49, 55):
                v.box(z - .5, z + .5, 5.2, 5.3, -.1, 0, 'warm', 0)


def box(k, c, row, name):
    """One box: three walls, its number over the mouth, what stands in it, a warm lamp row on both sides."""
    x = col(c)
    z0, z1 = (A1, SOUTH) if row else (BACK, A0)
    b = [x - HALF, 0, z0, x + HALF, TOP, z1]
    eyes = [(x + a, y, z) for a in (-8, -2, 4, 9) for z in (z0 + 2, (z0 + z1) / 2, z1 - 2) for y in (1.65, 5)]
    out = [(x + a, y, 40 + (-14 if row else 14) * s) for a in (-20, 0, 20) for s in (0, 1) for y in (1.65, 6)]
    k.room(f'box_{c}_{row}', 7, eyes=eyes + out)
    plates(k, b[0], z0, b[3], z1)
    for s, a, e, n in (('-x', z0, z1, 6), ('+x', z0, z1, 6), ('-z' if not row else '+z', b[0], b[3], 4)):
        panels(k, Side(k, b, s), a, e, 0, TOP - .3, n)
    # The beam over the mouth with the number, warm light under it.
    m0, m1 = (A1, A1 + 1.2) if row else (A0 - 1.2, A0)
    k.box((b[0], HEAD, m0), (b[3], TOP + .4, m1), 'wall', .08)
    k.box((b[0], HEAD - .02, m0 - .05), (b[3], HEAD + .5, m1 + .05), 'dark', .04)
    k.box((b[0], TOP - 1.0, m0 - .05), (b[3], TOP - .7, m1 + .05), 'dark', .03)
    for s in (-1, 1):
        q = b[0] if s < 0 else b[3]
        k.box((q - .06, 0, m0), (q + .5 * s, HEAD, m1), 'dark', .04)
        k.box((q - .08, 0, m0 - .03), (q + .08, 2.2, m1 + .03), 'hazard', .01)
    face = Side(k, [b[0], 0, A0, b[3], TOP, A1], '+z' if row else '-z')
    k.sign(face, x, 11.6, -.08, 5.2, 1.7, name, 'box')
    for s in (-1, 1):
        face.box(x + s * 3.4 - .5, x + s * 3.4 + .5, 11.5, 11.7, -.1, .02, 'warm', 0)
    # The place of the pallet on the floor.
    zc, w, l = GRID['rows'][row], PORT['pallet']['w'] / 2 + .25, PORT['pallet']['l'] / 2 + .25
    k.bay_paint(x - w, zc - l, x + w, zc + l, .18)
    to = (A1 - 0.2, zc - l) if row else (zc + l, A0 + .2)
    for i in range(3):
        a = to[0] + (to[1] - to[0]) * i / 3
        k.box((x - .06, -.01, a + .2), (x + .06, .012, a + (to[1] - to[0]) / 3 - .2), 'cyan', 0)
    # The ceiling: two beams, ducts to the hall, the lamps along both sides of the ship.
    k.box((b[0] - .4, TOP + .1, z0 - .4), (b[3] + .4, TOP + .2, z1 + .4), 'dark', 0)
    for i in range(1, 4):
        z = z0 + (z1 - z0) * i / 4
        k.box((b[0], TOP - .7, z - .25), (b[3], TOP + .1, z + .25), 'dark', .04)
    for t, m in ((-3.2, 'steel'), (3.0, 'wall')):
        k.box((x + t - .6, TOP - .5, z0), (x + t + .6, TOP + .1, z1), m, .05)
    for t in (-1.2, -.7, .4, .9):
        k.tube((x + t, TOP - .3, z0), (x + t, TOP - .3, z1), .12 if t > 0 else .08, 'teal' if t > 0 else 'brass', n=10, caps=False)
    for s in (-1, 1):
        for i in range(3):
            z = z0 + (z1 - z0) * (i + .5) / 3
            lamp(k, x + s * 7.4, z, 8.8, 'warm' if s < 0 or i == 1 else 'cold', 3.2, 'z', .18, power=38 if i == 1 else 0, reach=20)
            k.tube((x + s * 7.4, 9.1, z), (x + s * 7.4, TOP - .1, z), .03, 'steel', n=6, caps=False)
    stands(k, c, row)


def stands(k, c, row):
    """What stands in a box."""
    x = col(c)
    k.dens = 9
    for t in PLAN['kinds'][PLAN['pick'][f'{c},{row}']]:
        u = sorted((SOUTH - q if row else BACK + q) for q in t['u'])
        f = t.get('face', '-x')
        f = {'+u': '-z' if row else '+z', '-u': '+z' if row else '-z'}.get(f, f)
        k.thing({'type': t['type'], 'box': [x + t['x'][0], 0, u[0], x + t['x'][1], t['h'], u[1]], 'face': f})


def tower(k, s, x):
    """The wall of the stairs seen from the own hangar: panels in three heights, the door."""
    kx0, kz0, kx1, kz1 = WAY['core']
    v = Side(k, [kx1, 0, kz0, kx0, TOP, kz1], s)
    d0, d1 = WAY['doors']
    for p, q in ((kz0, 6.0), (6.0, 11.0), (11.0, d0 - .1)):
        v.box(p + .04, q - .04, .1, 1.0, .02, .28, 'dark', .02)
        v.box(p + .04, q - .04, 1.05, 4.3, .02, .28, 'wall', .03)
        v.box(p + .04, q - .04, 4.8, TOP, .02, .28, 'pale' if p == 6.0 else 'wall', .03)
    v.box(kz0, kz1, 4.3, 4.8, -.03, .28, 'dark', .02)
    v.box(d0 - .1, kz1, 2.55, 4.3, .02, .28, 'wall', .02)
    v.box(d0 - .1, kz1, 4.8, TOP, .02, .28, 'wall', .02)
    v.box(d1, kz1, 0, 2.55, .02, .28, 'dark', .02)
    v.box(d0 - .16, d0, 0, 2.3, -.05, .29, 'hazard', .01)
    v.box(d1, d1 + .16, 0, 2.3, -.05, .29, 'hazard', .01)
    v.box(d0 - .16, d1 + .16, 2.2, 2.5, -.05, .29, 'dark', .01)
    v.box(d0, d1, 2.16, 2.2, .02, .2, 'warm', 0)
    k.sign(v, (d0 + d1) / 2, 2.9, -.05, 2.2, .5, 'ЛЕСТНИЦА', 'door')


def window(k, x0, x1, y0, y1, z0, z1):
    """The frame of a long window through a wall: a deep sill, posts, a warm line on both sides."""
    k.box((x0 - .3, y0 - .22, z0 - .06), (x1 + .3, y0, z1 + .06), 'dark', .03)
    k.box((x0 - .3, y1, z0 - .06), (x1 + .3, y1 + .3, z1 + .06), 'dark', .03)
    for x in (x0 - .3, x1):
        k.box((x, y0, z0 - .06), (x + .3, y1, z1 + .06), 'dark', .03)
    n, m = round((x1 - x0) / 3.6), (z0 + z1) / 2
    for i in range(1, n):
        x = x0 + (x1 - x0) * i / n
        k.box((x - .07, y0, m - .16), (x + .07, y1, m + .16), 'dark', .02)
    for z in (z0 - .07, z1 + .05):
        k.box((x0, y1 + .06, z), (x1, y1 + .11, z + .02), 'warm', 0)


def own(k):
    """The pilot's own hangar: the stand of the ship in the west, the half to live in the east, one room round the stairs."""
    st, hl = col(OWN['stand'][0]), col(OWN['hall'][0])
    x0, x1 = st - HALF, hl + HALF
    kx0, kz0, kx1, kz1 = WAY['core']
    w0, w1 = HOME['wall']
    g0, g1, gh = st - OWN['gate']['w'] / 2, st + OWN['gate']['w'] / 2, OWN['gate']['h']
    vx0, vx1, vy0, vy1 = HOME['view']
    px0, px1, py0, py1 = HOME['pane']
    b = [x0, 0, BACK, x1, TOP, w0]
    eyes = [(x, y, z) for x in (16, 20, 24, 30, 34, 38, 42, 46, 50, 54, 58) for z in (-13, -8, -3, 0) for y in (1.65, 5)]
    eyes += [(x, y, z) for x in (16, 20, 25, 30, 34, 40, 44, 48, 52, 57) for z in (4, 9, 14) for y in (1.65, 5)]
    out = [(x, y, z) for x in (14, 25, 37, 48, 60) for z in (20, 26, 32) for y in (1.65, 6)] + [(x, 1.65, z) for x in (25, 45, 55) for z in (-19, -24)]
    k.room('own', 7, eyes=eyes + out)
    plates(k, x0, BACK, x1, kz0)
    plates(k, x0, kz0, kx0, w0)
    plates(k, kx1, kz0, x1, w0)
    # The two ends, the wall of the stairs.
    panels(k, Side(k, b, '-x'), BACK, w0, 0, TOP - .3, 6)
    panels(k, Side(k, b, '+x'), BACK, w0, 0, TOP - .3, 6)
    tower(k, '+x', kx0)
    tower(k, '-x', kx1)
    v = Side(k, [kx0, 0, BACK, kx1, TOP, kz0], '+z')
    for y0, y1, m in ((.02, 1.0, 'dark'), (1.05, 4.3, 'wall'), (4.8, TOP, 'wall')):
        for a, c in ((kx0, 37), (37, kx1)):
            v.box(a + .02, c - .02, y0, y1, .02, .28, m, .03)
    v.box(kx0, kx1, 4.3, 4.8, -.03, .28, 'dark', .02)
    v.box(36.2, 37.8, 4.5, 4.6, -.06, 0, 'cyan', 0)
    k.sign(v, 37, 3.1, -.03, 3.3, .7, 'ЛИЧНЫЙ АНГАР', 'door')
    # The north wall: the gate to the store of ships, the long window beside it.
    v = Side(k, b, '-z')
    panels(k, v, x0, g0 - .34, 0, TOP - .3, 1)
    panels(k, v, g1 + .34, vx0 - .3, 0, TOP - .3, 3)
    panels(k, v, vx1 + .3, x1, 0, TOP - .3, 1)
    for i in range(4):
        a = vx0 - .28 + (vx1 - vx0 + .56) * i / 4
        c = vx0 - .28 + (vx1 - vx0 + .56) * (i + 1) / 4
        v.box(a + .02, c - .02, .1, vy0 - .24, .06, .4, 'dark', .03)
        v.box(a + .02, c - .02, vy1 + .34, 9.6, .12, .4, 'wall' if i % 2 else 'pale', .04)
        v.box(a + .02, c - .02, 9.9, TOP - .5, .16, .4, 'wall', .04)
    v.box(vx0 - .3, vx1 + .3, 9.55, 9.92, -.04, .5, 'dark', .04)
    for i in range(3):
        a, c = g0 - .3 + (g1 - g0 + .6) * i / 3, g0 - .3 + (g1 - g0 + .6) * (i + 1) / 3
        v.box(a + .02, c - .02, gh + .45, TOP - .4, .12, .4, 'pale' if i == 1 else 'wall', .04)
    k.sign(v, st, gh + 3.1, -.05, 7.6, 1.1, 'ХРАНИЛИЩЕ СУДОВ', 'box')
    window(k, vx0, vx1, vy0, vy1, OWN['vault']['z'][1], BACK)
    k.portal('z', OWN['back'], g0, g1, gh, 1.5, strip='amber')
    # The four corners: the linings end there, and no light may come through between them.
    for a, c in ((x0 - .5, x0), (x1, x1 + .5)):
        k.box((a, 0, w0 + .02), (c, TOP + .3, w1 - .02), 'dark', 0)
        k.box((a, 0, BACK - .5), (c, TOP + .3, BACK), 'dark', 0)
    # The front: the gate to the lanes, the window to them. Both faces.
    zc = (w0 + w1) / 2
    for a, c in ((x0, g0 - .34), (g1 + .34, kx0 + .1)):
        k.box((a, 0, zc - .1), (c, TOP + .3, zc + .1), 'dark', 0)
        for z, q in ((w0, .22), (w1 - .22, .22)):
            k.box((a + .02, .1, z), (c - .02, 1.0, z + q), 'dark', .03)
            k.box((a + .02, 1.05, z), (c - .02, 4.3, z + q), 'wall', .04)
            k.box((a + .02, 4.75, z), (c - .02, 9.2, z + q), 'pale', .04)
            k.box((a + .02, 9.5, z), (c - .02, TOP, z + q), 'wall', .04)
        for z in (w0 - .04, w1 - .2):
            k.box((a, 4.3, z), (c, 4.75, z + .24), 'dark', .03)
    k.box((g0 - .34, gh + .4, w0 + .02), (g1 + .34, TOP + .3, w1 - .02), 'wall', .06)
    k.box((g0 - .34, TOP - 1.0, w0 - .05), (g1 + .34, TOP - .7, w1 + .05), 'dark', .03)
    k.portal('z', zc, g0, g1, gh, w1 - w0 + .3, strip='warm')
    k.sign(Side(k, [x0, 0, w1, x1, TOP, A1], '-z'), st, 11.9, -.06, 9.4, 1.6, 'ЛИЧНЫЙ АНГАР', 'box')
    k.sign(Side(k, b, '+z'), st, 11.9, -.02, 5.6, 1.1, 'К ПОДЪЁМНИКАМ', 'box')
    for a, c in ((kx1 - .1, px0 - .3), (px1 + .3, x1)):
        k.box((a, 0, w0 + .02), (c, py1 + .3, w1 - .02), 'wall', .04)
    n = 5
    for i in range(n):
        a, c = kx1 + (x1 - kx1) * i / n, kx1 + (x1 - kx1) * (i + 1) / n
        k.box((a + .02, .1, w0 + .03), (c - .02, py0 - .24, w1 - .03), 'dark', .03)
        k.box((a + .02, py1 + .34, w0), (c - .02, 9.4, w1), 'pale' if i in (1, 3) else 'wall', .04)
        k.box((a + .02, 9.8, w0), (c - .02, TOP + .2, w1), 'wall', .04)
    k.box((kx1 - .1, 9.35, w0 - .05), (x1, 9.85, w1 + .05), 'dark', .04)
    window(k, px0, px1, py0, py1, w0, w1)
    # The place of the pallet, the ways to both gates.
    zs, w, l = GRID['rows'][OWN['stand'][1]], PORT['pallet']['w'] / 2 + .25, PORT['pallet']['l'] / 2 + .25
    k.bay_paint(st - w, zs - l, st + w, zs + l, .18)
    for a, c in ((zs + l, w0 - .2), (BACK + .2, zs - l)):
        for i in range(3):
            p, q = a + (c - a) * i / 3 + .2, a + (c - a) * (i + 1) / 3 - .2
            k.box((st - .06, -.01, p), (st + .06, .012, q), 'cyan', 0)
    # The edge that the pallet needs: who stands behind it holds nothing up.
    for z in range(int(BACK) + 2, int(w0) - 1, 2):
        k.box((st + 6.35, -.01, z - .6), (st + 6.47, .01, z + .6), 'orange', 0)
        k.box((st - 6.47, -.01, z - .6), (st - 6.35, .01, z + .6), 'orange', 0)
    # The ceiling: girders across both halves, ducts along, lamps in two rows over the ship.
    k.box((x0 - .4, TOP + .1, BACK - .4), (x1 + .4, TOP + .2, w0 + .4), 'dark', 0)
    for i in range(1, 6):
        z = BACK + (w0 - BACK) * i / 6
        k.box((x0, TOP - .7, z - .25), (kx0 if z > kz0 else x1, TOP + .1, z + .25), 'dark', .04)
        if z > kz0:
            k.box((kx1, TOP - .7, z - .25), (x1, TOP + .1, z + .25), 'dark', .04)
    for t, m in ((-3.2, 'steel'), (3.0, 'wall')):
        k.box((st + t - .6, TOP - .5, BACK), (st + t + .6, TOP + .1, w0), m, .05)
    for z, m in ((-12.6, 'wall'), (-2.2, 'steel')):
        k.box((kx0 - 2, TOP - .5, z - .5), (x1, TOP + .1, z + .5), m, .05)
    for t in (-1.2, -.7, .4, .9):
        k.tube((st + t, TOP - .3, BACK), (st + t, TOP - .3, w0), .12 if t > 0 else .08, 'teal' if t > 0 else 'brass', n=10, caps=False)
    for s in (-1, 1):
        for i in range(3):
            z = BACK + (w0 - BACK) * (i + .5) / 3
            if s > 0 and z > kz0:
                continue
            lamp(k, st + s * 7.4, z, 8.8, 'warm' if s < 0 or i == 1 else 'cold', 3.2, 'z', .18, power=58 if i != 2 or s < 0 else 0, reach=22)
            k.tube((st + s * 7.4, 9.1, z), (st + s * 7.4, TOP - .1, z), .03, 'steel', n=6, caps=False)
    # The half to live in: a low ceiling of slats with warm light, the height of a house and not of a hangar.
    s0, sy = HOME['shelf']
    k.box((s0, sy, BACK + 1.6), (x1, sy + .34, w0 - .2), 'dark', .05)
    k.box((s0 - .06, sy - .1, BACK + 1.6), (s0 + .16, sy + .5, w0 - .2), 'orange', .03)
    n = 14
    for i in range(n):
        z = BACK + 1.9 + (w0 - BACK - 2.4) * i / n
        k.box((s0 + .3, sy - .09, z), (x1 - .2, sy - .01, z + 1.4), 'pale' if i % 4 else 'wall', .02)
    for i in range(4):
        z = BACK + 4.6 + i * 7.6
        for x in (48.6, 55.4):
            lamp(k, x, z, sy - .16, 'warm', 3.4, 'x', .14, power=30, reach=16)
    for z in (BACK + 3, -5, 4, w0 - 2):
        k.tube((s0 + .5, sy + .3, z), (s0 + .5, TOP - .1, z), .04, 'steel', n=8, caps=False)
        k.tube((x1 - 6, sy + .3, z), (x1 - 6, TOP - .1, z), .04, 'steel', n=8, caps=False)
    # Another floor there, opposite the ship: a warm carpet of slabs with an edge of light.
    k.box((45.5, -.01, -12.2), (56.2, .02, -1.6), 'cloth', .008)
    k.box((45.4, -.01, -12.3), (56.3, .012, -1.5), 'orange', 0)
    for z in (-10, -1, 8):
        k.lamp((41.4, 7.4, z), 0xffc98a if z == -1 else 0xdcebff, 32, 17)
    stands(k, *OWN['stand'])
    stands(k, *OWN['hall'])


def vault(k):
    """The store of ships behind the own hangar: a lane, a row of berths, no light but for the machines."""
    V, st = OWN['vault'], col(OWN['stand'][0])
    (x0, x1), (z0, z1), h = V['x'], V['z'], V['ceiling'] - Y0
    b = [x0, 0, z0, x1, h, z1]
    eyes = [(x, y, z) for x in range(int(x0) + 4, int(x1), 9) for z in (-19, -28, -37, -48) for y in (1.65, 5)]
    seen = [(x, y, z) for x in (25, 40, 44, 48, 52, 56) for z in (-14, -10, -2) for y in (1.65, 4)]
    k.room('vault', 4.5, eyes=eyes + seen)
    plates(k, x0, z0, x1, z1, 5.9)
    g0, g1, gh = st - OWN['gate']['w'] / 2, st + OWN['gate']['w'] / 2, OWN['gate']['h']
    vx0, vx1, vy0, vy1 = HOME['view']
    panels(k, Side(k, b, '-x'), z0, z1, 0, h - .3, 7)
    panels(k, Side(k, b, '+x'), z0, z1, 0, h - .3, 7)
    panels(k, Side(k, b, '-z'), x0, x1, 0, h - .3, 10)
    v = Side(k, b, '+z')
    panels(k, v, x0, g0 - .34, 0, h - .3, 2)
    panels(k, v, g1 + .34, vx0 - .3, 0, h - .3, 2)
    panels(k, v, vx1 + .3, x1, 0, h - .3, 2)
    v.box(vx0 - .3, vx1 + .3, .1, vy0 - .24, .06, .4, 'dark', .03)
    v.box(vx0 - .3, vx1 + .3, vy1 + .34, h, .12, .4, 'wall', .04)
    v.box(g0 - .3, g1 + .3, gh + .42, h, .12, .4, 'wall', .04)
    # The lane and the berths: a lit guide, the edges of the pallets' sweep, a number over each berth.
    lane, row = V['lane'], V['row']
    xs = [st + (i - V['door']) * V['pitch'] for i in range(V['cols'])]
    w, l = PORT['pallet']['w'] / 2 + .2, PORT['pallet']['l'] / 2 + .2
    n = 14
    for i in range(n):
        a, c = xs[0] + (xs[-1] - xs[0]) * i / n, xs[0] + (xs[-1] - xs[0]) * (i + 1) / n
        k.box((a + .5, -.01, lane - .06), (c - .5, .012, lane + .06), 'cyan', 0)
        for s in (-1, 1):
            k.box((a, -.01, lane + s * l - .09), (c - .5, .008, lane + s * l + .09), 'white' if i % 2 else 'orange', 0)
    v = Side(k, b, '-z')
    for i, x in enumerate(xs):
        k.bay_paint(x - w, row - l, x + w, row + l, .16)
        k.box((x - .06, -.01, row + l + .2), (x + .06, .012, lane - l - .2), 'cyan', 0)
        k.sign(v, x, 7.9, -.06, 2.6, 1.5, f'С{i + 1}', 'box')
        for s in (-1, 1):
            v.box(x + s * 2.6 - .5, x + s * 2.6 + .5, 7.8, 7.95, -.1, .02, 'amber', 0)
        lamp(k, x, row + 6.4, h - .5, 'cold' if i % 2 else 'warm', 5.2, 'x', .2, power=46, reach=22)
        lamp(k, x, row - 5, h - .5, 'warm', 3.2, 'x', .16, power=0)
        lamp(k, x, lane + 1, h - .5, 'cold', 4.6, 'x', .22, power=44, reach=24)
    # Posts between the berths: a hazard foot, a lit band.
    for i in range(V['cols'] + 1):
        x = xs[0] + (i - .5) * V['pitch']
        z = row + l + .9
        k.box((x - .3, 0, z - .3), (x + .3, h, z + .3), 'wall', .04)
        k.box((x - .34, 0, z - .34), (x + .34, 1.4, z + .34), 'hazard', .03)
        k.box((x - .2, 3.4, z + .28), (x + .2, 6.2, z + .33), 'cold' if i % 2 else 'warm', 0)
    # The ceiling: girders over the berths' edges, ducts along the lane.
    k.box((x0 - .4, h + .1, z0 - .4), (x1 + .4, h + .2, z1 + .4), 'dark', 0)
    for i in range(V['cols'] + 1):
        x = xs[0] + (i - .5) * V['pitch']
        k.box((x - .3, h - .8, z0), (x + .3, h + .1, z1), 'dark', .04)
    for z, m in ((z1 - 2.2, 'steel'), (lane - 7.2, 'wall')):
        k.box((x0, h - .56, z - .6), (x1, h + .1, z + .6), m, .05)
    for j, (rr, m) in enumerate(((.16, 'teal'), (.1, 'brass'), (.13, 'steel'))):
        k.tube((x0, h - .4, z1 - 4 - j * .5), (x1, h - .4, z1 - 4 - j * .5), rr, m, n=10, caps=False)


def shaft(k, g):
    """The shaft of a floor that is a lift: from the pit of the pallets up to the hangar."""
    x, z = g['x'], g['z']
    w, l = PORT['platform']['w'] / 2 + GAP, PORT['platform']['l'] / 2 + GAP
    pit = -PLAN['pit']
    inside = [(x + a, y, z + c) for a in (-8, 0, 8) for c in (-12, 0, 12) for y in (2, 6, 12, 18, 24, 30, 36, 39)]
    k.room(f'shaft_{g["id"]}', 6, eyes=inside + [e for e in EYES if abs(e[0] - x) < 40])
    b = [x - w, pit, z - l, x + w, DECK, z + l]
    # Storey level: the floor before and behind the lift, the mouth.
    for a, c in ((A1, z - l), (z + l, SOUTH)):
        plates(k, x - w, a, x + w, c)
    k.box((x - w, -.1, z - l - .3), (x + w, .012, z - l), 'hazard', .004)
    top = DECK - 1.25
    for s in ('-x', '+x', '-z', '+z'):
        v = Side(k, b, s)
        a, c = v.t0, v.t1
        # The pit and, but for the mouth, the storey's height; then the shaft in rings of 6 m.
        v.box(a - .3, c + .3, pit - .1, 0 if s == '-z' else TOP, .35, .45, 'dark', 0)
        v.box(a - .3, c + .3, TOP, DECK - .1, .35, .45, 'dark', 0)
        n = 5
        for y0, y1 in [(pit + .2, -.4)] + ([] if s == '-z' else [(.2, 4.6), (4.9, 9.2), (9.5, TOP)]):
            for i in range(n):
                v.box(a + (c - a) * i / n + .05, a + (c - a) * (i + 1) / n - .05, y0, y1, .1, .3, k.r.choice(['wall', 'wall', 'dark', 'pale']) if y0 > 0 else 'dark', .04)
        y = TOP
        i = 0
        while y < top - .5:
            y1 = min(top, y + 6.0)
            for j in range(n):
                p, q = a + (c - a) * j / n + .05, a + (c - a) * (j + 1) / n - .05
                if k.r.random() < .75:
                    v.box(p, q, y + .55, y1 - .1, .1, .3, k.r.choice(['wall', 'wall', 'pale', 'dark']), .05)
                else:
                    for t in range(3):
                        v.tube((p + .6 + t * 1.1, y + .5, .24), (p + .6 + t * 1.1, y1, .24), k.r.choice([.1, .14]), k.r.choice(['steel', 'brass', 'teal']), n=10, caps=False)
            v.box(a, c, y, y + .5, .02, .4, 'dark', .04)
            m = 'cold' if i % 2 == 0 else 'amber'
            for j in range(4):
                p = a + (c - a) * (j + .5) / 4
                v.box(p - 1.5, p + 1.5, y + .2, y + .3, .0, .03, m, 0)
            y = y1
            i += 1
        v.box(a, c, top, top + .4, .02, .4, 'hazard', .02)
        # The rim of the opening in the hangar's floor.
        v.box(a - .12, c + .12, DECK - .9, DECK - .01, .0, .14, 'dark', 0)
        v.box(a - .14, c + .14, DECK - .02, DECK + .006, .0, .14, 'hazard', 0)
    # Four rails that carry the floor, in the corners' faces.
    for sx in (-1, 1):
        for q in (-8.6, 8.6):
            k.box((x + sx * (w - .09), pit, z + q - .3), (x + sx * (w + .3), top, z + q + .3), 'steel', .03)
            k.box((x + sx * (w - .11), pit, z + q - .1), (x + sx * (w - .08), top, z + q + .1), 'orange', 0)
    k.box((b[0] - .3, pit - .1, b[2] - .3), (b[3] + .3, pit, b[5] + .3), 'dark', 0)
    for y in (4, 12, 20, 28, 36):
        k.lamp((x, y, z - 6), 0xdcebff, 40, 26)
    # The storey's part before the shaft: its two cheeks and the number over the mouth.
    for s in (-1, 1):
        k.box((x + s * w, 0, A1), (x + s * (w + .3), TOP, z - l), 'wall', .03)
        k.box((x + s * (w - .04), 0, A1 - .04), (x + s * (w + .3), 2.4, A1 + .5), 'hazard', .01)
    v = Side(k, [x - w, 0, A0, x + w, TOP, z - l], '+z')
    v.box(x - w, x + w, HEAD + 1.4, TOP + .4, .0, .3, 'wall', .05)
    v.box(x - w, x + w, HEAD + 1.0, HEAD + 1.4, -.05, .3, 'hazard', .02)
    k.sign(v, x, 12.7, -.06, 9, 1.7, f'ПОДЪЁМНИК {g["name"]}', 'box')
    k.box((x - w, TOP + .1, A1 - .1), (x + w, TOP + .2, z - l), 'dark', 0)
    lamp(k, x - 6, A1 + 1.1, TOP - .5, 'warm', 3)
    lamp(k, x + 6, A1 + 1.1, TOP - .5, 'warm', 3)


def way(k):
    """The people's way: the shaft of their lift, the gallery, the stairs."""
    x0, z0, x1, z1 = WAY['gallery']
    kx0, kz0, kx1, kz1 = WAY['core']
    cx0, cz0, cx1, cz1 = WAY['car']
    st = WAY['stairs']
    T, step = .3, GY / 2 / st['rise']
    mid, end = GY / 2, st['from'] - st['rise'] * st['tread']
    walk = [((kx0 + kx1) / 2 + s * .9, y + 1.65, z) for s in (-1, 1) for z in (2, 5, 8, 10, 12, 14, 16) for y in (0, mid, GY)]
    k.room('way', 12, eyes=walk + HIGH + [e for e in EYES if abs(e[0] - 37) < 30])
    # The gallery: grates between two edge beams, hangers to the girders, rails.
    n = round((z1 - z0) / 2)
    for i in range(n):
        a = z0 + (z1 - z0) * i / n
        k.box((x0 + .1, GY - .05, a + .01), (x1 - .1, GY, a + (z1 - z0) / n - .01), 'plate', .008)
    k.box((x0, GY - .3, z0), (x1, GY - .06, z1), 'dark', .02)
    for x in (x0 + .05, x1 - .05):
        k.box((x - .09, GY - .42, z0), (x + .09, GY + .12, z1), 'orange', .03)
        k.tube((x, GY + 1.1, z0), (x, GY + 1.1, z1), .035, 'brass', n=8)
        for h in (.45, .78):
            k.tube((x, GY + h, z0), (x, GY + h, z1), .012, 'steel', n=6, caps=False)
        for i in range(n // 1 + 1):
            z = z0 + .05 + (z1 - z0 - .1) * i / n
            k.box((x - .025, GY, z - .03), (x + .025, GY + 1.1, z + .03), 'dark', .006)
        for z in (22, 28, 34, 46, 52):
            k.tube((x, GY + 1.1, z), (x, TOP - .9, z), .03, 'steel', n=8, caps=False)
    for z in range(int(z0) + 2, int(z1), 4):
        k.box((36.5, GY + .02, z - .6), (36.56, GY + .03, z + .6), 'cyan', 0)
    for z in (20, 31, 43, 54):
        k.box((36.7, TOP - 1.3, z - .7), (37.3, TOP - 1.2, z + .7), 'dark', .02)
        k.box((36.78, TOP - 1.33, z - .6), (37.22, TOP - 1.3, z + .6), 'warm', 0)
        k.lamp((37, TOP - 1.8, z), 0xffc98a, 14, 10)
    # The stairs' room.
    b = [kx0 + T, 0, kz0 + T, kx1 - T, TOP - .3, kz1 - T]
    d0, d1 = WAY['doors']
    for s in ('-x', '+x'):
        v = Side(k, b, s)
        for a, c, y in ((b[2], 4.6, 0), (4.6, 8.0, 0), (8.0, 11.5, 0), (11.5, d0 - .02, 0), (d0, d1, 2.2), (d1, b[5], 0)):
            for y0, y1, m in ((y + .02, 2.6 if y == 0 else 4.6, 'dark' if y == 0 else 'wall'), (2.64 if y == 0 else 4.64, 7.4, 'wall'), (7.44, 10.6, 'pale'), (10.64, b[4], 'wall')):
                if c - a > .1:
                    v.box(a + .015, c - .015, y0, y1, .0, .12, m, .015)
        # Lamps at the height of a raised hand over the steps, so that no flight lies in the shade of the other.
        for y, z in ((2.6, 10.6), (4.8, 7.4), (7.1, 4), (11.9, 11), (11.9, 4)):
            v.box(z - .7, z + .7, y, y + .1, -.05, .0, 'warm', 0)
            k.lamp(v.p(z, y, -.6), 0xffc98a, 15, 11)
        # The handrail along the flight.
        lo, hi = (mid, GY) if s == '-x' else (0, mid)
        w1, w2 = (hi, lo) if s == '-x' else (lo, hi)
        v.tube((st['from'], w1 + .95, -.08), (end + st['tread'], w2 + .95, -.08), .028, 'brass', n=8)
    v = Side(k, b, '-z')
    for y0, y1, m in ((.02, 4.6, 'wall'), (4.64, 9, 'pale'), (9.04, b[4], 'wall')):
        for a, c in ((b[0], 37), (37, b[3])):
            v.box(a + .015, c - .015, y0, y1, 0, .12, m, .015)
    v.box(36.2, 37.8, 7.2, 7.3, -.06, 0, 'cold', 0)
    k.lamp((37, 7, 2.4), 0xdcebff, 16, 11)
    v = Side(k, b, '+z')
    e0, e1 = WAY['out']
    v.box(b[0], e0 - .02, 0, 2.2, 0, .12, 'wall', .02)
    v.box(e1 + .02, b[3], 0, 2.2, 0, .12, 'wall', .02)
    v.box(b[0], b[3], 2.22, GY - .3, 0, .12, 'wall', .02)
    v.box(b[0], b[3], GY + 2.6, b[4], 0, .12, 'dark', .02)
    v.box(36.2, 37.8, 2.8, 2.9, -.06, 0, 'warm', 0)
    k.box((b[0], b[4], b[2]), (b[3], b[4] + .1, b[5]), 'dark', 0)
    plates(k, b[0], b[2], b[3], kz1 - T, 1.8)
    for i in range(1, st['rise']):
        z = st['from'] - i * st['tread']
        for a, c, y in ((b[0], b[0] + st['wide'], GY - i * step), (b[3] - st['wide'], b[3], i * step)):
            k.box((a + .02, y - .05, z), (c - .02, y, z + st['tread'] + .03), 'plate', .006)
            # The nose of the step, on the side one comes from below: the flights rise the other way round.
            f = z + st['tread'] - .01 if a > 36 else z
            k.box((a + .02, y - .045, f), (c - .02, y + .002, f + .04), 'hazard' if i in (1, st['rise'] - 1) else 'steel', 0)
    for s, (y0, y1) in ((0, (GY, mid)), (1, (0, mid))):
        a = b[0] + (.04 if s == 0 else st['wide'] - .02) if s == 0 else b[3] - st['wide']
        for q in ((b[0] + .02, b[0] + st['wide'] - .02) if s == 0 else (b[3] - st['wide'] + .02, b[3] - .02)):
            L = math.hypot(y1 - y0, st['from'] - end)
            k.obox((q, (y0 + y1) / 2 - .12, (st['from'] + end + st['tread']) / 2), (.05, .3, L), 'dark', rx=math.atan2(y0 - y1, -(st['from'] - end)) + math.pi, cut=.01)
        del a
    # The landings, the wall between the flights.
    k.box((b[0], mid - .25, b[2]), (b[3], mid - .06, end + st['tread']), 'dark', .02)
    k.box((b[0], mid - .06, b[2]), (b[3], mid, end + st['tread']), 'plate', .01)
    k.box((b[0], GY - .25, st['from']), (b[3], GY - .06, kz1), 'dark', .02)
    k.box((b[0], GY - .06, st['from']), (b[3], GY, kz1), 'plate', .01)
    k.box((b[0], GY - .28, st['from']), (b[3], GY + .004, st['from'] + .08), 'hazard', .004)
    m0, m1 = b[0] + st['wide'], b[3] - st['wide']
    for a, c in ((end + st['tread'], 10.2), (10.2, 12.6), (12.6, st['from'])):
        k.box((m0 + .02, 0, a + .01), (m1 - .02, GY + 1.0, c - .01), 'wall', .01)
    k.tube(((m0 + m1) / 2, GY + 1.08, end + st['tread']), ((m0 + m1) / 2, GY + 1.08, st['from']), .035, 'brass', n=8)
    k.tube((m1, GY + 1.08, st['from'] - .03), (b[3], GY + 1.08, st['from'] - .03), .03, 'brass', n=8)
    for h in (.4, .75):
        k.tube((m1, GY + h, st['from'] - .03), (b[3], GY + h, st['from'] - .03), .012, 'steel', n=6, caps=False)
    # The door from the gallery and the face of the stairs' tower to the hall.
    k.portal('z', kz1 - .1, x0 + .4, x1 - .4, GY + 2.6, .5, strip='warm', y0=GY, kerb=False)
    f = Side(k, [kx0, 0, kz1, kx1, TOP, A1], '-z')
    for a, c in ((kx0, e0 - .02), (e1 + .02, kx1)):
        f.box(a, c, 0, .9, .0, .2, 'dark', .03)
        f.box(a, c, .94, 2.2, .0, .2, 'wall', .03)
    f.box(kx0, kx1, 2.24, 4.6, .0, .2, 'wall', .03)
    f.box(kx0, kx1, 4.64, GY - .32, .0, .2, 'pale', .03)
    # Behind the seams of that face: dark, not the lit room.
    for a, c, y0, y1 in ((kx0 + .02, e0, 0, 2.2), (e1, kx1 - .02, 0, 2.2), (kx0 + .02, kx1 - .02, 2.2, GY - .3)):
        k.box((a, y0, kz1 - .22), (c, y1, kz1 - .14), 'dark', 0)
    # The door to the lanes: who has walked out behind a pallet comes back here.
    k.portal('z', kz1 - .1, e0, e1, 2.2, .5, strip='warm', kerb=False)
    k.box((e0, -.06, kz1 - T), (e1, 0, kz1), 'plate', .01)
    k.sign(f, 37, 3.1, -.05, 2.6, .5, 'ЛЕСТНИЦА', 'door')
    for a, c in ((kx0, x0 + .1), (x1 - .1, kx1)):
        f.box(a, c, GY - .3, TOP, .0, .2, 'wall', .03)
    f.box(kx0, kx1, GY + 3.0, TOP, .0, .2, 'dark', .03)
    k.sign(f, 37, GY - 1.2, -.05, 3.6, .7, 'ЛИЧНЫЙ АНГАР', 'door')
    k.sign(Side(k, [cx0, GY, z0, cx1, TOP, cz0 - .1], '+z'), 37, GY + 3.05, -.04, 2.6, .5, 'ЛИФТ · ПАЛУБА', 'door')
    # The shaft of the car: a cage below the ceiling, a lined shaft up to the technical passage.
    k.dens = 8
    c = [cx0, GY - .3, cz0, cx1, DECK + WAY['car_h'], cz1]
    for s in ('-x', '+x', '+z'):
        v = Side(k, c, s)
        a, e = v.t0, v.t1
        for q in (a + .06, e - .06):
            v.box(q - .06, q + .06, GY - .3, TOP + .2, .0, .12, 'dark', .01)
        v.box(a, e, GY - .3, GY - .1, .0, .12, 'orange', .02)
        for y in (GY + 1.4, GY + 3.0):
            v.box(a, e, y, y + .1, .02, .1, 'dark', .01)
        v.box(a + .1, e - .1, GY - .1, TOP, .05, .08, 'grate', 0)
        y = TOP
        while y < DECK + WAY['car_h'] - .1:
            y1 = min(DECK + WAY['car_h'], y + 3)
            v.box(a, e, y + .02, y1 - .02, .02, .2, 'wall' if int(y) % 2 else 'dark', .02)
            v.box(a + .5, e - .5, y + 1.4, y + 1.5, -.012, .03, 'cold', 0)
            y = y1
    v = Side(k, c, '-z')
    v.box(cx0, cx1, GY + WAY['car_h'], TOP + .1, .0, .1, 'dark', .01)
    v.box(cx0, cx1, TOP, DECK - .02, .02, .2, 'wall', .02)
    for y in range(int(TOP) + 2, int(DECK) - 1, 3):
        v.box(cx0 + .5, cx1 - .5, y, y + .1, -.012, .03, 'cold', 0)
    v.box(cx0, cx0 + .4, DECK, c[4], .0, .2, 'dark', .02)
    v.box(cx1 - .4, cx1, DECK, c[4], .0, .2, 'dark', .02)
    v.box(cx0, cx1, DECK + 2.6, c[4], .0, .2, 'dark', .02)
    k.box((cx0, c[4], cz0), (cx1, c[4] + .1, cz1), 'dark', 0)
    # The doorway from the passage: a short lit throat through its wall.
    k.box((cx0 + .4, DECK - .06, WAY['door']), (cx1 - .4, DECK, cz0), 'plate', .01)
    for x, s in ((cx0 + .4, -1), (cx1 - .4, 1)):
        k.box((x, DECK, WAY['door'] - .02), (x + s * .3, DECK + 2.6, cz0), 'dark', .02)
        k.box((x - s * .02, DECK, WAY['door'] - .04), (x + s * .1, DECK + 2.6, WAY['door'] + .2), 'hazard', .01)
    k.box((cx0 + .1, DECK + 2.6, WAY['door'] - .02), (cx1 - .1, DECK + 2.9, cz0), 'dark', .02)
    k.box((cx0 + .6, DECK + 2.56, WAY['door'] + .3), (cx1 - .6, DECK + 2.6, WAY['door'] + .4), 'warm', 0)
    k.lamp((37, DECK + 2.3, 56.4), 0xffc98a, 7, 7)


def main():
    k = Dress('storey', 98, [], PAINT)
    for p in range(GRID['cols'] // 2):
        lanes(k, p)
    gates = {g['col'] for g in PORT['gates']}
    n = 0
    for row in (0, 3):
        for c in range(GRID['cols']):
            if [c, row] in GRID['solid'] or (row == 3 and c in gates) or [c, row] in (OWN['stand'], OWN['hall']):
                continue
            n += 1
            box(k, c, row, f'Б{n}')
    own(k)
    vault(k)
    for g in PORT['gates']:
        shaft(k, g)
    way(k)
    # Specks that catch the light where people, crates and ships are.
    k.group = 0
    for q, (x, y, z) in enumerate([p for x in range(int(X0) + 4, int(X1) - 2, 6) for z in (20, 26, 32, 46, 52, 58) for p in ((x, 1.2, z),)]):
        k.group = min(4, int((x - X0) / PITCH / 2))
        k.probe((x, y, z))
    where = {r['name']: i for i, r in enumerate(k.rooms)}
    for row in (0, 3):
        for c in range(GRID['cols']):
            if f'box_{c}_{row}' in where:
                k.group = where[f'box_{c}_{row}']
                for a in (-6.2, 0, 6.2):
                    for z in ((66, 73, 81, 90) if row else (-11, -1, 7, 14)):
                        k.probe((col(c) + a, 4.4 if a == 0 else 1.2, z))
    k.group = where['own']
    for x in (16.6, 21, 25.3, 30, 34, 41, 46, 51, 56):
        for z in (-12, -6, -1, 5, 11, 15):
            if not (34.5 < x < 39.5 and z > 0):
                k.probe((x, 4.6 if x == 25.3 else 1.2, z))
    k.group = where['vault']
    for x in (13.5, 25.3, 37.1, 48.9, 60.7):
        for z in (-20, -27.5, -36, -44, -52):
            k.probe((x, 4.4, z))
        k.probe((x + 5.9, 1.2, -27.5))
    for g in PORT['gates']:
        k.group = where[f'shaft_{g["id"]}']
        for y in (1.6, 8, 16, 24, 32, 39):
            for a, z in ((-9, 70), (9, 70), (-9, 92), (9, 92)):
                k.probe((g['x'] + a, y, z))
    k.group = where['way']
    for p in ((36.1, GY / 2 + 1.2, 4), (37.9, 1.2, 15.8), (36.2, GY + 1.2, 16), (37, GY + 1.2, 22), (37, GY + 1.2, 30), (37, GY + 1.2, 40), (37, GY + 1.2, 50), (37, GY + 1.2, 58), (37, 25, 58), (37, DECK + 1.2, 58), (36.1, 7.5, 11), (37.9, 2.6, 11)):
        k.probe(p)
    k.cull()
    k.pack(4096, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.004, .004, .004), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
