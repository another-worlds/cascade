"""The deep hangar: a hall for the pilot's ships and for work on things of any size, built and lit in Blender (ADR 0103).

    blender --background --factory-startup --python apps/mvp/models/make_deep.py -- [grey|draft|final]

The west holds the berths of the ships and their lane, the middle the bay that
the riding room fills, the east a field for work under a bridge crane, a
workshop along the north wall and a low warm corner to live in. A balcony hangs
over the ring shaft (make_well.py). What moves is drawn by src/hangars/deep.mjs.
x and z are the city's metres, y 0 is this hall's floor. The plan: deep.json and
crates/cascade-core/data/mvp-hangars.json, `private`.
Writes deep_parts.bin, deep_parts.json and deep_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side  # noqa: E402
from hangar_dress import lamp, plates  # noqa: E402

PORT = json.load(open(os.path.join(HERE, '../../../crates/cascade-core/data/mvp-hangars.json'), encoding='utf8'))
PLAN = json.load(open(os.path.join(HERE, 'deep.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
PAINT = {'wall': (.30, .32, .33), 'pale': (.60, .61, .60), 'dark': (.062, .066, .074), 'plate': (.17, .175, .182), 'teal': (.05, .115, .17)}
OWN, ROOM, V = PORT['private'], PORT['private']['room'], PORT['private']['vault']
GRID = PORT['grid']
SX, SZ = GRID['x0'] + (OWN['stand'][0] - GRID['col0']) * GRID['pitch'], GRID['rows'][OWN['stand'][1]]
DOCK, LANE, ROW = SZ - ROOM['along'], V['lane'] - ROOM['along'], V['row'] - ROOM['along']
X0, Z0, X1, Z1 = PLAN['hall']
H = PLAN['h']
BAY, PIT = PLAN['bay'], PLAN['pit']
PW, PL = PORT['pallet']['w'] / 2, PORT['pallet']['l'] / 2
BX0, BZ1, BX1, BZ0 = PLAN['balcony']
BH = PLAN['balcony_h']
B = [X0, 0, Z0, X1, H, Z1]
STEP = 12.1666


def tall(k, w, a, b, seed):
    """A wall thirty metres high: a foot, a band at the height of people, great plates over it, posts that carry the roof."""
    r = k.r
    w.box(a, b, 0, H + .3, .9, 1.1, 'dark', 0)
    n = max(1, round((b - a) / STEP))
    for i in range(n):
        s, e = a + (b - a) * i / n + .9, a + (b - a) * (i + 1) / n - .9
        m = max(2, round((e - s) / 3.4))
        for j in range(m):
            p, q = s + (e - s) * j / m + .03, s + (e - s) * (j + 1) / m - .03
            w.box(p, q, .1, 1.1, .3, .8, 'dark', .04)
            w.box(p, q, 1.2, 4.4, .36, .8, r.choice(['pale', 'wall', 'wall']), .05)
        w.box(s, e, 4.5, 5.0, .1, .8, 'dark', .04)
        w.box(s + .4, e - .4, 4.7, 4.78, .06, .1, 'warm' if (i + seed) % 2 else 'cold', 0)
        kind = (i + seed) % 4
        if kind == 1:
            # Pipes up to the roof.
            for t, rr, c in ((.12, .5, 'steel'), (.3, .34, 'teal'), (.45, .26, 'brass'), (.62, .55, 'wall'), (.85, .4, 'steel')):
                x = s + (e - s) * t
                w.tube((x, 5.2, .5), (x, H, .5), rr, c, n=16, caps=False)
                for y in (8, 14, 20, 26):
                    w.box(x - rr - .15, x + rr + .15, y, y + .35, .1, .9, 'dark', .03)
        elif kind == 3:
            # A great louvre: the air of the hall.
            for j in range(12):
                w.box(s + .4, e - .4, 6.4 + j * 1.1, 7.2 + j * 1.1, .2 + .05 * (j % 2), .7, 'steel', .03)
            w.box(s, e, 5.4, 6.0, .16, .8, 'wall', .04)
            w.box(s, e, 20.0, H - .2, .3, .8, 'wall', .06)
        else:
            for y0, y1, c in ((5.4, 12.0, 'pale' if kind == 0 else 'wall'), (12.4, 19.2, 'wall'), (19.6, H - .2, 'wall' if kind == 0 else 'dark')):
                for j in range(2):
                    p, q = s + (e - s) * j / 2 + .04, s + (e - s) * (j + 1) / 2 - .04
                    w.box(p, q, y0, y1, .3, .8, c, .08)
    for i in range(n + 1):
        t = a + (b - a) * i / n
        post(w, max(a + .9, min(b - .9, t)))


def post(w, t):
    w.box(t - .9, t + .9, 0, H, -.5, 1.0, 'dark', .1)
    w.box(t - .5, t + .5, 2.4, H - 4, -.62, -.5, 'steel', .03)
    w.box(t - 1.0, t + 1.0, 0, 1.6, -.6, 1.0, 'hazard', .04)
    w.box(t - .05, t + .05, 5.4, 11.4, -.66, -.62, 'warm', 0)


def board(k, w, t, y, wide, high, text):
    """A sign that stands out of the wall, before its pipes."""
    w.box(t - wide / 2 - .2, t + wide / 2 + .2, y - high / 2 - .16, y + high / 2 + .16, -.94, -.7, 'dark', .04)
    for s in (-1, 1):
        w.box(t + s * wide * .36 - .15, t + s * wide * .36 + .15, y - .2, y + .2, -.7, .4, 'steel', .03)
    k.sign(w, t, y, -.96, wide, high, text, 'box')


def eyes():
    out = [(x, y, z) for x in range(int(X0) + 5, int(X1), 13) for z in (-93, -84, -74, -64, -54, -44) for y in (1.65, 6)]
    out += [(x, y, z) for x in (17, 21, 25, 30, 34) for z in (-68, -60, -50, -42) for y in (1.65, 5)]
    out += [(x, 16, z) for x in (-30, 0, 30, 60, 85) for z in (-86, -50)]
    return out


def walls(k):
    k.room('hall', 5, eyes=eyes())
    for s, a, b, q in (('-x', Z0, Z1, 0), ('+x', Z0, Z1, 1), ('-z', X0, X1, 0)):
        tall(k, Side(k, B, s), a, b, q)
    v = Side(k, B, '+z')
    tall(k, v, X0, BAY[0] - 1.6, 1)
    tall(k, v, BX1 + 1.2, X1, 0)
    # Between them: the mouth to the shaft for the room, the opening of the balcony.
    top = ROOM['h'] + .7
    a0, a1, cols = BAY[0] - 1.6, BX1 + 1.2, 8
    v.box(a0, a1, top + .2, H + .3, .9, 1.1, 'dark', 0)
    for i in range(cols):
        p, q = a0 + (a1 - a0) * i / cols, a0 + (a1 - a0) * (i + 1) / cols
        for y0, y1, c in ((top + .3, top + 2.1, 'dark'), (top + 2.6, 22.4, k.r.choice(['wall', 'pale', 'wall'])), (22.8, H - .2, k.r.choice(['wall', 'wall', 'dark']))):
            v.box(p + .05, q - .05, y0, y1, .3, .9, c, .07)
    for i in range(cols + 1):
        t = max(a0 + .25, min(a1 - .25, a0 + (a1 - a0) * i / cols))
        v.box(t - .25, t + .25, top + .2, H, .06, .9, 'dark', .05)
    v.box(a0, a1, top + 2.2, top + 2.5, .1, .9, 'orange', .03)
    v.box(BAY[0] - 1.6, BAY[0] - .1, 0, top + .2, -.7, 3.2, 'dark', .1)
    v.box(BAY[2] + .1, BX0, 0, top + .2, -.7, 3.2, 'dark', .1)
    for t in (BAY[0] - .16, BAY[2] + .16):
        v.box(t - .08, t + .08, 0, top, -.8, 3.3, 'hazard', 0)
    v.box(BAY[0] - .1, BAY[2] + .1, top, top + .7, -.8, 3.2, 'hazard', .04)
    v.box(BX1, BX1 + 1.2, 0, top + .2, -.7, 3.2, 'dark', .1)
    for i in range(3):
        v.box(BX0 + (BX1 - BX0) * i / 3 + .04, BX0 + (BX1 - BX0) * (i + 1) / 3 - .04, BH, top + .2, -.2, 1.1, 'wall', .06)
    v.box(BX0, BX1, BH, BH + .5, -.7, 1.4, 'orange', .04)
    k.sign(v, SX, top + 4.6, .12, 15, 2.2, 'ЛИЧНЫЙ АНГАР', 'box')
    k.sign(v, (BX0 + BX1) / 2, BH + 1.6, -.24, 8.4, 1.0, 'ЛИФТ В ХОЛЛ · КОЛОДЕЦ', 'box')
    for i in range(3):
        x = BX0 + (BX1 - BX0) * (i + .5) / 3
        v.box(x - 1.3, x + 1.3, BH - .06, BH, .0, .5, 'warm', 0)
    n = Side(k, B, '-z')
    board(k, n, 75.8, 8.2, 10.4, 1.7, 'МАСТЕРСКАЯ')
    board(k, n, -15.5, 8.6, 10.6, 1.6, 'СТОЯНКА СУДОВ')
    board(k, Side(k, B, '+x'), -67, 8.4, 10, 1.6, 'ГРУЗОВОЙ ЛИФТ')


def floor(k):
    """Plates, the bay and its pit, the lane and berths of the ships, the field for work."""
    for x0, z0, x1, z1 in ((X0, Z0, BAY[0], Z1), (BAY[0], Z0, BAY[2], BAY[1]), (BAY[2], Z0, X1, Z1)):
        plates(k, x0, z0, x1, z1, 5.6)
    b = [BAY[0], -PIT, BAY[1], BAY[2], 0, BAY[3] + 3]
    k.box((b[0], -PIT - .3, b[2]), (b[3], -PIT, b[5]), 'dark', 0)
    for s in ('-x', '+x', '-z'):
        w = Side(k, b, s)
        w.box(w.t0, w.t1, -PIT, -.02, .02, .4, 'dark', .02)
        w.box(w.t0, w.t1, -.5, -.3, -.02, .02, 'amber', 0)
    for s in (-1, 1):
        k.box((SX + s * 7.5 - .5, -PIT, b[2] + .4), (SX + s * 7.5 + .5, -1.34, b[5]), 'steel', .03)
        k.box((SX + s * 7.5 - .12, -1.34, b[2] + .4), (SX + s * 7.5 + .12, -1.12, b[5]), 'steel', .02)
    # The steps out of the pit for who has jumped into it.
    for i in range(3):
        k.box((BAY[2] - 1.4, -PIT, BAY[1] + .02 + i * .42), (BAY[2], -PIT + (3 - i) * .375, BAY[1] + .44 + i * .42), 'grate', 0)
    for x0, z0, x1, z1 in ((BAY[0] - .5, BAY[1] - .5, BAY[2] + .5, BAY[1]), (BAY[0] - .5, BAY[1], BAY[0], Z1), (BAY[2], BAY[1], BAY[2] + .5, Z1)):
        k.box((x0, -.02, z0), (x1, .006, z1), 'hazard', 0)
    xs = [SX, *V['berths']]
    w, l = PW + .25, PL + .25
    n = 26
    for i in range(n):
        a, c = xs[-1] + (xs[0] - xs[-1]) * i / n, xs[-1] + (xs[0] - xs[-1]) * (i + 1) / n
        k.box((a + .5, -.01, LANE - .06), (c - .5, .012, LANE + .06), 'cyan', 0)
        for s in (-1, 1):
            k.box((a, -.01, LANE + s * l - .09), (c - .5, .008, LANE + s * l + .09), 'white' if i % 2 else 'orange', 0)
    k.box((SX - .06, -.01, LANE + l), (SX + .06, .012, BAY[1] - .8), 'cyan', 0)
    v = Side(k, B, '+z')
    for i, x in enumerate(V['berths']):
        k.bay_paint(x - w, ROW - l, x + w, ROW + l, .18)
        k.box((x - .06, -.01, LANE + l + .2), (x + .06, .012, ROW - l - .2), 'cyan', 0)
        k.sign(v, x, 8.4, .1, 3.4, 2.0, f'С{i + 1}', 'box')
        # A low block for the wheels, a service post with its hose and lamp.
        k.box((x - 4, 0, ROW + l + .7), (x + 4, .34, ROW + l + 1.2), 'hazard', .05)
        k.box((x + w + .4, 0, ROW - 1), (x + w + .9, 2.1, ROW + .2), 'wall', .05)
        k.box((x + w + .36, 1.5, ROW - .9), (x + w + .4, 1.9, ROW + .1), 'cyan', 0)
        k.tube((x + w + .65, 1.0, ROW + .2), (x + w + .65, 1.0, ROW + .42), .34, 'orange', n=18)
    # The field: a grid to set big things on, with rings to lash them.
    fx0, fz0, fx1, fz1 = PLAN['field']
    k.bay_paint(fx0, fz0, fx1, fz1, .24)
    for i in range(1, 5):
        x = fx0 + (fx1 - fx0) * i / 5
        k.box((x - .05, -.01, fz0 + .6), (x + .05, .005, fz1 - .6), 'white', 0)
    for i in range(1, 5):
        z = fz0 + (fz1 - fz0) * i / 5
        k.box((fx0 + .6, -.01, z - .05), (fx1 - .6, .005, z + .05), 'white', 0)
    for i in range(6):
        for j in range(6):
            x, z = fx0 + (fx1 - fx0) * i / 5, fz0 + (fz1 - fz0) * j / 5
            if 0 < i < 5 and 0 < j < 5:
                k.tube((x, -.02, z), (x, .012, z), .2, 'steel', n=16)
                k.tube((x, 0, z), (x, .016, z), .1, 'dark', n=12)


def roof(k):
    """Trusses across the hall, the lamps of a high hall in two rows, the rails of the crane."""
    k.room('roof', 3.2, eyes=eyes())
    k.box((X0 - .5, H + .2, Z0 - .5), (X1 + .5, H + .4, Z1 + .5), 'dark', 0)
    n = round((X1 - X0) / STEP)
    for i in range(n + 1):
        x = X0 + (X1 - X0) * i / n
        x = max(X0 + .5, min(X1 - .5, x))
        for y in (H - 3.4, H - .6):
            k.box((x - .5, y, Z0), (x + .5, y + .5, Z1), 'dark', .06)
        m = 10
        for j in range(m):
            z, q = Z0 + (Z1 - Z0) * j / m, Z0 + (Z1 - Z0) * (j + 1) / m
            k.tube((x, H - 3.0, z), (x, H - .4, (z + q) / 2), .14, 'steel', n=8, caps=False)
            k.tube((x, H - .4, (z + q) / 2), (x, H - 3.0, q), .14, 'steel', n=8, caps=False)
        if i == n:
            continue
        c = x + (X1 - X0) / n / 2
        for j in range(4):
            z = Z0 + 7.5 + j * 14.4
            east = c > 36
            warm = (i + j) % 3 == 0 or (c > 72 and z > -54)
            k.box((c - 1.6, H - 2.2, z - .7), (c + 1.6, H - 1.6, z + .7), 'dark', .08)
            k.box((c - 1.4, H - 2.26, z - .55), (c + 1.4, H - 2.2, z + .55), 'warm' if warm else 'cold', 0)
            k.spot((c, H - 2.6, z), (c, 0, z), 0xffb46a if warm else 0xdcebff, 1150 if east else 640, 58, reach=44)
            k.lamp((c, 9, z), 0xffc98a if warm else 0xdcebff, 40 if east else 24, 26)
        for z in (Z0 + 14.7, Z0 + 43.5):
            k.box((c - 5.4, H - 1.4, z - .8), (c + 5.4, H + .2, z + .8), 'wall' if i % 2 else 'steel', .06)
    for j, (rr, m) in enumerate(((.3, 'steel'), (.2, 'teal'), (.16, 'brass'), (.24, 'steel'))):
        k.tube((X0, H - 3.8, -66 + j * .8), (X1, H - 3.8, -66 + j * .8), rr, m, n=12, caps=False)
    # The crane's rails on brackets, along both long walls of the east half.
    c = PLAN['crane']
    for z, s in ((c['z'][0], -1), (c['z'][1], 1)):
        k.box((c['x'][0], c['y'] - 1.3, z - .35), (c['x'][1], c['y'] - .2, z + .35), 'orange', .05)
        k.box((c['x'][0], c['y'] - .2, z - .12), (c['x'][1], c['y'], z + .12), 'steel', .02)
        for x in range(int(c['x'][0]) + 1, int(c['x'][1]), 6):
            k.box((x - .3, c['y'] - 2.1, min(z, z + s * 2)), (x + .3, c['y'] - 1.3, max(z, z + s * 2)), 'dark', .05)
        for x in (c['x'][0], c['x'][1]):
            k.box((x - .3, c['y'] - .2, z - .4), (x + .3, c['y'] + .9, z + .4), 'hazard', .03)


def corner(k):
    """The half to live in: a low ceiling of slats with warm light, another floor."""
    x0, z0, x1, z1, y = PLAN['shelf']
    k.box((x0, y, z0), (x1, y + .4, z1 - .4), 'dark', .06)
    k.box((x0 - .08, y - .12, z0 - .08), (x0 + .16, y + .6, z1 - .4), 'orange', .03)
    k.box((x0 - .08, y - .12, z0 - .08), (x1, y + .6, z0 + .16), 'orange', .03)
    n = 9
    for i in range(n):
        z = z0 + .3 + (z1 - z0 - .8) * i / n
        k.box((x0 + .3, y - .09, z), (x1 - .2, y - .01, z + 1.36), 'pale' if i % 3 else 'wall', .02)
    for x in (77.4, 83.6, 89.8):
        for z in (-49, -42.4):
            lamp(k, x, z, y - .16, 'warm', 3.8, 'x', .16, power=30, reach=16)
    for x, z in ((x0 + .5, z0 + .5), (x0 + .5, z1 - 2), (x1 - 8, z0 + .5)):
        k.box((x - .2, 0, z - .2), (x + .2, y, z + .2), 'dark', .04)
        k.box((x - .24, 0, z - .24), (x + .24, .9, z + .24), 'hazard', .02)
    k.box((82.6, -.01, -47.4), (92.6, .02, -39.8), 'cloth', .008)
    k.box((82.5, -.01, -47.5), (92.7, .012, -39.7), 'orange', 0)


def shop(k):
    """The workshop's light: a rail of lamps over the benches."""
    for x in (62, 68, 74.5, 81):
        lamp(k, x, -93.2, 3.9, 'cold' if x < 80 else 'warm', 4.4, 'x', .16, power=26, reach=14)
        for t in (-1.6, 1.6):
            k.tube((x + t, 4.2, -93.2), (x + t, 5.0, -95.4), .03, 'steel', n=6, caps=False)
    for z in (-90, -85):
        lamp(k, 91.2, z, 3.9, 'cold', 3.6, 'z', .16, power=26, reach=14)
    k.work_lamp(74, -80, 1)
    k.work_lamp(47, -57, 1)


def main():
    k = Dress('deep', 104, [], PAINT)
    walls(k)
    floor(k)
    corner(k)
    shop(k)
    k.dens = 9
    for t in PLAN['things']:
        k.thing(t)
    roof(k)
    # Specks that catch the light where people, things and ships are.
    k.group = 0
    for x in range(int(X0) + 4, int(X1) - 1, 6):
        for z in (-93, -87, -81.5, -76, -66, -60, -54, -48, -42):
            if not (BAY[0] < x < BAY[2] and z > BAY[1]):
                k.probe((x, 1.3 if (x // 6) % 2 else 4.4, z))
    k.cull()
    k.pack(4096, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.004, .004, .005), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
