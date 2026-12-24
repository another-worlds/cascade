"""The storey of boxes under the hangars А1 and А2, built and lit in Blender (ADR 0098).

    blender --background --factory-startup --python apps/mvp/models/make_storey.py -- [grey|draft|final]

Two lanes under a deck held by a row of posts, a row of boxes on both sides,
the two shafts of the floors that are lifts, and the people's way down: the
shaft of their lift, a gallery under the ceiling, stairs. By the stairs lies
the hall of the pilot (ADR 0099, ADR 0103): beside it the shaft of the room that
rides to the deep hangar, behind it a passage to the lift that goes there too. The
room, the ring shaft and the deep hangar are make_well.py and make_deep.py. The cells come from crates/cascade-core/data/mvp-hangars.json, what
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
from hangar_dress import lamp, panels, plates, window  # noqa: E402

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
DEEP = json.load(open(os.path.join(HERE, 'deep.json'), encoding='utf8'))


def col(c):
    return GRID['x0'] + (c - GRID['col0']) * PITCH


X0, X1 = col(0) - PITCH / 2, col(GRID['cols'] - 1) + PITCH / 2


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


def tower(k, s, x, door=True):
    """The wall of the stairs seen from the hall, with their door, or from the shaft of the room, blind."""
    kx0, kz0, kx1, kz1 = WAY['core']
    v = Side(k, [kx1, 0, kz0, kx0, TOP, kz1], s)
    d0, d1 = WAY['doors']
    for p, q in ((kz0, 6.0), (6.0, 11.0), (11.0, d0 - .1)):
        v.box(p + .04, q - .04, .1, 1.0, .02, .28, 'dark', .02)
        v.box(p + .04, q - .04, 1.05, 4.3, .02, .28, 'wall', .03)
        v.box(p + .04, q - .04, 4.8, TOP, .02, .28, 'pale' if p == 6.0 else 'wall', .03)
    v.box(kz0, kz1, 4.3, 4.8, -.03, .28, 'dark', .02)
    if not door:
        v.box(d0 - .06, kz1 - .04, .1, 1.0, .02, .3, 'dark', .02)
        v.box(d0 - .06, kz1 - .04, 1.05, 4.3, .02, .3, 'wall', .03)
        v.box(d0 - .06, kz1 - .04, 4.8, TOP, .02, .28, 'wall', .03)
        return
    v.box(d0 - .1, kz1, 2.55, 4.3, .02, .28, 'wall', .02)
    v.box(d0 - .1, kz1, 4.8, TOP, .02, .28, 'wall', .02)
    v.box(d1, kz1, 0, 2.55, .02, .28, 'dark', .02)
    v.box(d0 - .16, d0, 0, 2.3, -.05, .29, 'hazard', .01)
    v.box(d1, d1 + .16, 0, 2.3, -.05, .29, 'hazard', .01)
    v.box(d0 - .16, d1 + .16, 2.2, 2.5, -.05, .29, 'dark', .01)
    v.box(d0, d1, 2.16, 2.2, .02, .2, 'warm', 0)
    k.sign(v, (d0 + d1) / 2, 2.9, -.05, 2.2, .5, 'ЛЕСТНИЦА', 'door')


def own(k):
    """The pilot's hall: beside the shaft of the riding room, round the stairs; a window and a door to the room, one more window to the lanes."""
    st, hl = col(OWN['stand'][0]), col(OWN['hall'][0])
    x0, x1 = st - HALF, hl + HALF
    kx0, kz0, kx1, kz1 = WAY['core']
    w0, w1 = HOME['wall']
    g0, g1, gh = st - OWN['gate']['w'] / 2, st + OWN['gate']['w'] / 2, OWN['gate']['h']
    px0, px1, py0, py1 = HOME['pane']
    xl, tl = HOME['line'], .3
    b = [xl + tl, 0, BACK, x1, TOP, w0]
    eyes = [(x, y, z) for x in (38, 42, 46, 50, 54, 58) for z in (-13, -8, -3, 0) for y in (1.65, 5)]
    eyes += [(x, y, z) for x in (40, 44, 48, 52, 57) for z in (4, 9, 14) for y in (1.65, 5)]
    out = [(x, y, z) for x in (14, 25, 37, 48, 60) for z in (20, 26, 32) for y in (1.65, 6)] + [(53, 1.65, z) for z in (-17, -22, -27)] + [(x, 1.65, z) for x in (20, 28) for z in (-8, 8)]
    k.room('own', 7, eyes=eyes + out)
    plates(k, xl + tl, BACK, x1, kz0)
    plates(k, kx1, kz0, x1, w0)
    panels(k, Side(k, b, '+x'), BACK, w0, 0, TOP - .3, 6)
    tower(k, '-x', kx1)
    v = Side(k, [kx0, 0, BACK, kx1, TOP, kz0], '+z')
    for y0, y1, m in ((.02, 1.0, 'dark'), (1.05, 4.3, 'wall'), (4.8, TOP, 'wall')):
        for a, c in ((xl + tl, 37), (37, kx1)):
            v.box(a + .02, c - .02, y0, y1, .02, .28, m, .03)
    v.box(xl + tl, kx1, 4.3, 4.8, -.03, .28, 'dark', .02)
    v.box(36.2, 37.8, 4.5, 4.6, -.06, 0, 'cyan', 0)
    k.sign(v, 37.2, 3.1, -.03, 2.7, .6, 'ХОЛЛ', 'door')
    # The north wall: a plain one with the way to the lift.
    p0, _, p1, _ = DEEP['lift']['passage']
    ph = DEEP['lift']['lobby_h']
    v = Side(k, b, '-z')
    panels(k, v, xl + tl, p0 - .3, 0, TOP - .3, 5)
    panels(k, v, p1 + .3, x1, 0, TOP - .3, 2)
    v.box(p0 - .3, p1 + .3, ph + .02, 4.4, .06, .4, 'dark', .03)
    v.box(p0 - .3, p1 + .3, 4.85, 9.6, .12, .4, 'wall', .04)
    v.box(p0 - .3, p1 + .3, 9.9, TOP - .5, .16, .4, 'wall', .04)
    v.box(p0 - .3, p1 + .3, 4.4, 4.85, -.04, .5, 'dark', .04)
    k.portal('z', BACK - .3, p0, p1, ph, 1.0, strip='amber')
    k.sign(v, (p0 + p1) / 2, 5.6, -.05, 6.6, .9, 'ЛИФТ В ЛИЧНЫЙ АНГАР', 'box')
    for a, c in ((x1, x1 + .5),):
        k.box((a, 0, w0 + .02), (c, TOP + .3, w1 - .02), 'dark', 0)
        k.box((a, 0, BACK - .5), (c, TOP + .3, BACK), 'dark', 0)
    # The front: the gate of the storey to the room, the window to the lanes. Both faces.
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
    # The wall to the shaft of the room: windows, the door, its frame in warning colours. Both faces.
    lz0, lz1, lh = *DEEP['landing']['z'], DEEP['landing']['h']
    cuts = [BACK, *[q for s in HOME['sight'] for q in s[:2]], kz0]
    k.box((xl - tl, lh + .02 if lh > 5.4 else 5.75, BACK), (xl + tl, 9.4, kz0), 'wall', .05)
    k.box((xl - tl, 9.8, BACK), (xl + tl, TOP + .2, kz0), 'wall', .05)
    k.box((xl - tl - .05, 9.35, BACK), (xl + tl + .05, 9.85, kz0), 'dark', .04)
    for z0, z1, y0, y1 in HOME['sight']:
        k.box((xl - tl, .06, z0 - .1), (xl + tl, y0 - .2, z1 + .1), 'dark', .04)
        k.box((xl - tl - .05, y0 - .22, z0 - .1), (xl + tl + .05, y0, z1 + .1), 'dark', .03)
        k.box((xl - tl - .05, y1, z0 - .1), (xl + tl + .05, y1 + .34, z1 + .1), 'dark', .03)
        k.box((xl + tl + .05, y1 + .1, z0), (xl + tl + .07, y1 + .15, z1), 'warm', 0)
        m = max(1, round((z1 - z0) / 3))
        for i in range(1, m):
            z = z0 + (z1 - z0) * i / m
            k.box((xl - .14, y0, z - .06), (xl + .14, y1, z + .06), 'dark', .02)
    for a, c in ((BACK, HOME['sight'][0][0] - .1), (HOME['sight'][0][1] + .1, lz0 - .3), (lz1 + .3, HOME['sight'][1][0] - .1), (HOME['sight'][1][1] + .1, kz0)):
        if c - a > .05:
            k.box((xl - tl, 0, a), (xl + tl, 5.75, c), 'wall', .04)
    for z in (lz0 - .15, lz1 + .15):
        k.box((xl - tl - .08, 0, z - .15), (xl + tl + .08, lh + .5, z + .15), 'hazard', .03)
    k.box((xl - tl - .08, lh, lz0 - .3), (xl + tl + .08, lh + .5, lz1 + .3), 'dark', .03)
    k.box((xl - tl, lh + .5, lz0 - .3), (xl + tl, 5.75, lz1 + .3), 'wall', .04)
    k.box((xl + tl + .08, lh + .16, lz0), (xl + tl + .1, lh + .26, lz1), 'amber', 0)
    k.sign(Side(k, b, '-x'), (lz0 + lz1) / 2, lh + 1.1, -.03, 4.6, .8, 'ПЛАТФОРМА', 'box')
    k.box((xl + tl, -.01, lz0 + .1), (xl + tl + 1.2, .012, lz1 - .1), 'hazard', 0)
    # The ceiling: girders, ducts; a low ceiling of slats with warm light over the half to live in.
    k.box((xl, TOP + .1, BACK - .4), (x1 + .4, TOP + .2, w0 + .4), 'dark', 0)
    for i in range(1, 6):
        z = BACK + (w0 - BACK) * i / 6
        k.box((kx1 if z > kz0 else xl, TOP - .7, z - .25), (x1, TOP + .1, z + .25), 'dark', .04)
    for z, m in ((-12.6, 'wall'), (-2.2, 'steel')):
        k.box((xl + 1, TOP - .5, z - .5), (x1, TOP + .1, z + .5), m, .05)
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
    for z in (-11, -4):
        lamp(k, 40.6, z, 8.8, 'cold' if z < -8 else 'warm', 3.2, 'x', .18, power=46, reach=20)
        k.tube((40.6, 9.1, z), (40.6, TOP - .1, z), .03, 'steel', n=6, caps=False)
    for z, m in ((-7.5, 'cold'), (4, 'warm'), (12, 'warm')):
        lamp(k, 42.4, z, 8.8, m, 5.0, 'z' if z > 0 else 'x', .3)
        k.tube((42.4, 9.1, z), (42.4, TOP - .1, z), .03, 'steel', n=6, caps=False)
    # Another floor there: a warm carpet of slabs with an edge of light.
    k.box((45.5, -.01, -12.2), (50.6, .02, -1.6), 'cloth', .008)
    k.box((45.4, -.01, -12.3), (50.7, .012, -1.5), 'orange', 0)
    k.lamp((41.4, 7.4, 8), 0xdcebff, 32, 17)
    stands(k, *OWN['hall'])


def own_shaft(k):
    """Where the room leaves the storey: an opening as wide as the room, under the floor a shaft wide enough for its machine."""
    st, sz = col(OWN['stand'][0]), GRID['rows'][OWN['stand'][1]]
    x0, x1 = st - HALF, HOME['line'] - .3
    kx0, kz0, _, _ = WAY['core']
    w0 = HOME['wall'][0]
    hx, hz = DEEP['shaft']['half']
    y0, y1 = DEEP['well']['top'] - Y0, DEEP['shaft']['top'] - Y0
    k.room('own_shaft', 5, eyes=[(st + a, y, sz + c) for a in (-7, 0, 7) for c in (-13, 0, 13) for y in (-14, -8, -3, 2, 6)] + [(x, 1.7, z) for x in (37, 41) for z in (-13, -9, -3, 0)] + [(st + a, y, sz + c) for a in (-6, 6) for c in (-10, 10) for y in (-22, -34)])
    b = [x0, 0, BACK, x1, TOP, w0]
    for s, a, c, n in (('-x', BACK, w0, 6), ('-z', x0, x1, 4)):
        panels(k, Side(k, b, s), a, c, 0, TOP - .3, n)
    tower(k, '+x', kx0, door=False)
    k.box((x0 - .4, TOP + .1, BACK - .4), (x1 + .4, TOP + .2, w0 + .4), 'dark', 0)
    for i in range(1, 6):
        z = BACK + (w0 - BACK) * i / 6
        k.box((x0, TOP - .7, z - .25), (x1, TOP + .1, z + .25), 'dark', .04)
    for t in (-6, 0, 6):
        k.box((st + t - 1.6, TOP - .8, sz - .3), (st + t + 1.6, TOP - .7, sz + .3), 'cold' if t else 'warm', 0)
    # The rim of the opening, warning colours, the slab of the floor.
    for a in ((x0 - .3, BACK - .3, x0, w0 + .3), (x1, BACK - .3, x1 + .3, kz0), (x0, BACK - .3, x1, BACK), (x0, w0, x1, w0 + .3), (kx0 - .02, kz0, kx0 + .3, w0)):
        k.box((a[0], y1, a[1]), (a[2], -.02, a[3]), 'dark', .02)
        k.box((a[0], -.5, a[1]), (a[2], -.1, a[3]), 'hazard', .02)
    # The wide shaft: walls in two bands, lamps, a slab over it where the storey goes on.
    c = [st - hx, y0, sz - hz, st + hx, y1, sz + hz]
    for a in ((c[0], c[2], x0, c[5]), (kx0, c[2], c[3], c[5]), (x0, c[2], kx0, BACK), (x0, w0, kx0, c[5])):
        if a[2] - a[0] > .05 and a[3] - a[1] > .05:
            k.box((a[0], y1, a[1]), (a[2], y1 + .3, a[3]), 'dark', 0)
            k.box((a[0], y1 - .3, a[1]), (a[2], y1, a[3]), 'wall', .03)
    r = k.r
    for s in ('-x', '+x', '-z', '+z'):
        v = Side(k, c, s)
        v.box(v.t0 - .3, v.t1 + .3, y0 - .5, y1 + .3, .5, .7, 'dark', 0)
        n = 7
        for i in range(n):
            a, e = v.t0 + (v.t1 - v.t0) * i / n + .06, v.t0 + (v.t1 - v.t0) * (i + 1) / n - .06
            v.box(a, e, y0 + .1, y0 + 6.6, .1, .5, r.choice(['wall', 'wall', 'pale']), .05)
            v.box(a, e, y0 + 7.4, y1 - .2, .1, .5, r.choice(['wall', 'dark', 'wall']), .05)
            if i % 2:
                v.box(a + .5, e - .5, y0 + 6.9, y0 + 7.1, .02, .06, 'amber' if i % 4 == 1 else 'cold', 0)
        v.box(v.t0, v.t1, y0 + 6.7, y0 + 7.3, .06, .5, 'dark', .03)
        v.box(v.t0, v.t1, y0 - .4, y0 + .1, -.05, .5, 'hazard', .02)


def own_lift(k):
    """The passage from the pilot's hall to the lift that goes to the deep hangar."""
    L = DEEP['lift']
    p0, pz0, p1, pz1 = L['passage']
    a0, az0, a1, az1 = L['lobby']
    h = L['lobby_h']
    c0, _, c1, _ = L['car']
    k.room('own_lift', 11, eyes=[(53, y, z) for z in (-28, -23, -18, -13, -8) for y in (1.65, .9)] + [(x, y, z) for x in (47, 50, 53) for z in (-29, -27) for y in (1.65, .9)])
    plates(k, p0, az1, p1, pz1, 1.4)
    plates(k, a0, az0, a1, az1, 1.6)
    b = [p0, 0, az1, p1, h, pz1]
    for s in ('-x', '+x'):
        k.wall(b, s, bays=('panel', 'pipes', 'panel'), step=2.6)
    q = [a0, 0, az0, a1, h, az1]
    k.wall(q, '-z', bays=('panel', 'cabinet', 'panel', 'panel'), step=2.3)
    k.wall(q, '-x', bays=('panel', 'panel'), step=2.4)
    k.wall(q, '+x', bays=('panel', 'panel'), step=2.4)
    v = Side(k, q, '+z')
    v.box(a0, c0, 0, h, .06, .5, 'wall', .03)
    v.box(c1, p0, 0, h, .06, .5, 'wall', .03)
    v.box(c0, c1, 2.6, h, .02, .5, 'dark', .02)
    v.box(c0 - .12, c0, 0, 2.6, -.05, .4, 'hazard', .01)
    v.box(c1, c1 + .12, 0, 2.6, -.05, .4, 'hazard', .01)
    v.box(c0, c1, 2.56, 2.6, -.02, .3, 'warm', 0)
    k.sign(v, (c0 + c1) / 2, 3.0, -.03, 2.6, .5, 'ЛИЧНЫЙ АНГАР · −140 м', 'door')
    for x0, z0, x1, z1 in ((p0, az1, p1, pz1), (a0, az0, a1, az1)):
        k.box((x0 - .3, h + .3, z0 - .3), (x1 + .3, h + .4, z1 + .3), 'dark', 0)
    for z in (-17.6, -21.6):
        lamp(k, (p0 + p1) / 2, z, h - .1, 'warm', 1.6, 'x', .12, power=9, reach=8)
        k.box((p0, h - .02, z - 1.6), (p1, h + .3, z - 1.3), 'dark', .02)
    for x in (47.6, 51.4):
        lamp(k, x, -28.2, h - .1, 'cold' if x < 50 else 'warm', 1.8, 'x', .12, power=9, reach=8)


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
    own_shaft(k)
    own_lift(k)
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
    for x in (38, 41, 46, 51, 56):
        for z in (-12, -6, -1, 5, 11, 15):
            if not (x < 39.5 and z > 0):
                k.probe((x, 1.2, z))
    k.group = where['own_lift']
    for x, z in ((53, -17.5), (53, -21), (53, -24.6), (53, -28), (50, -28), (47.6, -28)):
        k.probe((x, 1.2, z))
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
