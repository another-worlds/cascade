"""The first stop of the line «Кольцо 1» (stage 10), now a store of shapes: make_halt.py builds the station's halts with them.

The city's own stop is made anew by make_perron.py (city stage 8). Run alone,

    blender --background --factory-startup --python apps/mvp/models/make_stop.py -- [grey|draft|final]

still writes the old stop's files; no page reads them.

A steel box hung on a wall over the drop: a platform 34 m long behind glass
doors, a lookout under the open sky at its end. The same box stands at every
stop of the line (stop.json, line.json): `body` and `shut` are drawn only
where nothing but the wall is behind it. The leaves of the platform's doors
are parts of their own: src/tram.mjs moves them with the cars'. Metres, x
along the platform, y 0 its floor, z 0 its edge, the line at z -1.7.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, Side, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'stop.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
R = {q['id']: q for q in PLAN['rooms']}
# The port's paint and lamps (make_hub.py).
PAINT = {
    'wall': (.150, .140, .127), 'pale': (.330, .305, .268), 'dark': (.040, .042, .046), 'plate': (.060, .060, .062), 'concrete': (.170, .163, .150), 'teal': (.032, .115, .122),
    'warm': (1, .66, .34), 'cold': (.68, .87, 1),
}
GLOW = {'warm': 15, 'cold': 13, 'amber': 9, 'red': 7, 'window': 1.1, 'furnace': 18}
SODIUM, WARM, COLD = 0xffa04a, 0xffb46a, 0xb4dcff
DOORS, DW, DH = PLAN['doors'], PLAN['door_w'], PLAN['door_h']
CAR = [(x, y, -1.7) for x in range(-16, 17, 2) for y in (1.65,)]
OUT = [(x, y, -1.7 - d) for x in range(-90, 91, 12) for y, d in ((1.65, 0), (10, 26), (-9, 22))] + [(x, 26, -60) for x in (-60, 0, 60)]


def platform(k, lookout=True, line='Кольцо 1'):
    """The platform; make_halt.py builds the station's with it, where no lookout is."""
    q = R['platform']
    b = q['box']
    k.room('platform', 15, eyes=k.eyes('platform') + k.eyes(*(('lookout', 'exit') if lookout else ('exit',)), step=3) + CAR)
    holes = k.holes(PLAN['rooms'], q)
    w = {'+z': k.wall(b, '+z', holes['+z'], ('panel', 'cabinet', 'light', 'panel', 'vent', 'pipes', 'panel'), 3.7, light=2),
         '-x': k.wall(b, '-x', holes['-x'], ('panel',), 3.0, light=0), '+x': k.wall(b, '+x', (), ('cabinet', 'vpipes'), 3.2, light=0)}
    k.floor(b, 'x', 0)
    # The edge: a line of light, a strip to feel with the foot, the way in and out of each door.
    k.box((b[0], -.05, .0), (b[3], .003, .09), 'steel', 0)
    k.box((b[0], -.05, .10), (b[3], .004, .15), 'cold', 0)
    n = 34
    for i in range(n):
        a = b[0] + (b[3] - b[0]) * i / n
        k.box((a + .02, 0, .52), (a + (b[3] - b[0]) / n - .02, .006, .82), 'hazard', 0)
    for x in DOORS:
        for s in (-1, 1):
            k.box((x + s * .95 - .03, 0, .86), (x + s * .95 + .03, .004, 2.3), 'white', 0)
            k.obox((x + s * .55, .002, 1.5), (.06, .004, .7), 'orange', cut=0)
            k.obox((x + s * .55 - .1, .002, 1.24), (.06, .004, .32), 'orange', ry=.7, cut=0)
            k.obox((x + s * .55 + .1, .002, 1.24), (.06, .004, .32), 'orange', ry=-.7, cut=0)
    # The screen before the cars: posts at the doors, the box with their motors, glass over it (the panes: src/tram.mjs).
    f = Side(k, b, '-z')
    k.box((b[0] - .3, DH, -.05), (b[3] + .3, 3.02, .34), 'dark', .04)
    k.box((b[0] - .3, DH + .1, .335), (b[3] + .3, DH + .16, .35), 'orange', 0)
    k.box((b[0] - .3, 4.42, -.05), (b[3] + .3, 5.3, .12), 'dark', .03)
    for i, x in enumerate(DOORS):
        for s in (-1, 1):
            e = x + s * (DW / 2 + .07)
            k.box((e - .07, 0, -.05), (e + .07, 4.5, .15), 'dark', .02)
            k.box((e - .02, .5, .145), (e + .02, 2.1, .16), 'warm', 0)
        k.box((x - .8, DH - .02, .04), (x + .8, DH + .005, .12), 'cold', 0)
        k.box((x - .5, 3.02, .02), (x + .5, 3.2, .3), 'steel', .03)
        k.sign(f, x, 2.74, -.345, 1.5, .34, f'ДВЕРЬ {i + 1}', 'door')
        k.area((x, 2.26, .3), (0, -1, .25), 1.6, .1, COLD, 5)
    ends = [b[0]] + [e for x in DOORS for e in (x - DW / 2 - .14, x + DW / 2 + .14)] + [b[3]]
    for a, c in zip(ends[::2], ends[1::2]):
        k.box((a, 0, -.05), (c, .16, .1), 'dark', .01)
        k.box((a, 1.02, -.02), (c, 1.07, .05), 'steel', .01)
        m = max(1, round((c - a) / 2.1))
        for i in range(1, m):
            t = a + (c - a) * i / m
            k.box((t - .04, 0, -.04), (t + .04, 4.5, .08), 'dark', .01)
    k.ceiling(b, 'x', 3.4, lamps=('warm', 'warm', 'cold', 'warm', 'warm', 'cold', 'warm'), power=1.0, every=2)
    # Wide lamps with shades over the seats and the doors' lanes.
    for x, z, m, c in ((-13.6, 4.7, 'warm', SODIUM), (-5.4, 1.9, 'cold', COLD), (-1.6, 4.2, 'warm', SODIUM), (3.2, 4.4, 'warm', SODIUM), (11.0, 1.8, 'cold', COLD), (13.3, 4.0, 'warm', WARM)):
        k.tube((x, 4.7, z), (x, 3.6, z), .02, 'rubber', n=6, caps=False)
        k.tube((x, 3.6, z), (x, 3.36, z), .1, 'dark', n=16, r2=.3)
        k.tube((x, 3.38, z), (x, 3.34, z), .25, m, n=16)
        k.spot((x, 3.3, z), (x, 0, z), c, 1.35 * math.pi * 3.3 ** 2, angle=84)
    # The boards that count down: a body on two rods, a face to each end of the platform.
    for x in PLAN['boards']:
        k.box((x - .07, 2.98, 1.7), (x + .07, 3.56, 3.9), 'black', .02)
        k.box((x - .09, 3.56, 1.66), (x + .09, 3.62, 3.94), 'orange', .01)
        for z in (2.0, 3.6):
            k.tube((x, 3.6, z), (x, 4.7, z), .025, 'steel', n=8, caps=False)
    k.box((PLAN['map'][0] - .06, PLAN['map'][1] - .06, 6.36), (PLAN['map'][2] + .06, PLAN['map'][3] + .06, 6.46), 'dark', .02)
    k.area(((PLAN['map'][0] + PLAN['map'][2]) / 2, 1.75, 6.3), (0, -.3, -1), 2.2, 1.2, 0x9fd6ff, 6)
    k.sign(w['+z'], .4, 3.0, -.03, 5.4, .74, '{stop}', 'place', line)
    k.sign(w['+z'], 13.3, 3.56, -.02, 3.6, .5, '{exit}', 'door')
    if lookout:
        k.sign(w['-x'], 3.3, 3.2, -.02, 2.4, .42, 'СМОТРОВАЯ', 'place')
    k.jet((-16.4, .0, .3), (.3, 1.9, .6), .12, .5, (.26, .25, .25), 1.1, speed=1.0)
    k.jet((16.4, .0, .3), (-.3, 2.1, .5), .12, .5, (.26, .25, .25), 1.1, speed=1.1)
    if lookout:
        k.portal('x', -17.25, 2.0, 4.6, 2.8, .5, strip='amber')
    for t in PLAN['things']:
        k.group, k.dens = 0, 19
        k.thing(t)


def lookout(k):
    """The end of the platform under the open sky: a grate floor, rails, one lamp, the drop."""
    b = R['lookout']['box']
    k.room('lookout', 14, sun=1, eyes=k.eyes('lookout') + k.eyes('platform', step=5) + OUT[:24])
    x0, _, z0, x1, y1, z1 = b
    k.box((x0, -.5, z0), (x1, -.42, z1), 'dark', 0)
    for i in range(9):
        a = x0 + (x1 - x0) * i / 9
        k.box((a + .012, -.05, z0 + .02), (a + (x1 - x0) / 9 - .012, 0, z1), 'grate', 0)
        k.box((a - .04, -.4, z0), (a + .04, -.05, z1), 'dark', .01)
    k.box((x0 - .6, -.42, z0 - .0), (x1, .02, z0 + .05), 'dark', .02)
    k.box((x0 - .6, -.42, z0), (x0, .02, z1), 'dark', .02)
    w = k.wall(b, '+z', (), ('panel', 'glass'), 3.2, light=2)
    k.ceiling(b, 'x', 2.2, lamps='warm', power=0, every=9, ducts=False, gap=.55)
    for x in (x0 + .1, x1 - .1):
        k.box((x - .1, 0, z0 - .0), (x + .1, y1, z0 + .2), 'dark', .03)
    k.box((x0 - .1, 0, z1 - .3), (x0 + .1, y1, z1), 'dark', .03)
    k.tube((-20.8, 4.3, 2.4), (-20.8, 3.5, 2.4), .02, 'rubber', n=6, caps=False)
    k.tube((-20.8, 3.5, 2.4), (-20.8, 3.24, 2.4), .1, 'dark', n=16, r2=.32)
    k.tube((-20.8, 3.26, 2.4), (-20.8, 3.22, 2.4), .27, 'warm', n=16)
    k.spot((-20.8, 3.18, 2.4), (-20.8, 0, 2.4), SODIUM, 1.2 * math.pi * 10, angle=96)
    for t in PLAN['lookout']:
        k.dens = 20
        k.thing(t)
    # A pair of glasses on a post, to look at the far blocks.
    k.tube((-22.6, 0, .42), (-22.6, 1.18, .42), .05, 'steel', n=12, r2=.035)
    k.tube((-22.6, 0, .42), (-22.6, .04, .42), .16, 'dark', n=16)
    k.box((-22.78, 1.18, .24), (-22.42, 1.42, .56), 'teal', .05)
    for s in (-.09, .09):
        k.tube((-22.6 + s, 1.31, .26), (-22.6 + s, 1.31, .08), .062, 'dark', n=14, r2=.075)
        k.tube((-22.6 + s, 1.31, .56), (-22.6 + s, 1.31, .63), .045, 'rubber', n=12)
    k.sign(w, -20.8, 3.0, -.02, 3.6, .5, 'НЕ БРОСАТЬ ВНИЗ', 'warn', 'До дна далеко')


def way_out(k):
    """The way on, and the shut door where the stop has nothing behind it."""
    d = R['exit']['box']
    k.room('exit', 15, eyes=k.eyes('exit', step=1.2) + k.eyes('platform', step=3))
    k.floor(d, 'z', 0)
    k.portal('z', 6.75, d[0], d[3], d[4], .7, strip='amber')
    k.box((d[0] - .3, d[4], d[2]), (d[3] + .3, d[4] + .1, d[5]), 'dark', 0)
    k.room('shut', 15, eyes=k.eyes('platform', step=2.4) + CAR)
    k.box((d[0] - .1, 0, 6.5), (d[3] + .1, d[4], 6.62), 'dark', 0)
    m = (d[0] + d[3]) / 2
    for s in (-1, 1):
        a, c = sorted((m + s * .03, m + s * 1.62))
        k.box((a, .02, 6.42), (c, 1.0, 6.5), 'steel', .02)
        k.box((a, 1.04, 6.42), (c, 2.0, 6.5), 'wall', .02)
        k.box((a, 2.04, 6.42), (c, 3.1, 6.5), 'wall', .02)
        k.box((a, 1.0, 6.40), (c, 1.04, 6.5), 'orange', 0)
        k.box((m + s * .2 - .03, 1.2, 6.39), (m + s * .2 + .03, 1.7, 6.42), 'steel', .01)
    k.box((m - .5, 2.45, 6.40), (m + .5, 2.55, 6.42), 'red', 0)
    k.box((d[0] + .1, .02, 6.40), (d[3] - .1, .14, 6.42), 'hazard', 0)


def hull(k):
    """What the cars, the ships and the far lookouts see: the box outside, its struts, its lamps."""
    k.room('hull', 5, sun=1, eyes=OUT + CAR)
    x0, y0, z0, x1, y1, z1 = PLAN['blocks'][0]
    k.box((x0, y0, .05), (x1, -.56, z1), 'dark', .06)
    k.box((-17.6, y1 - .2, -.02), (x1, y1, z1), 'dark', .05)
    k.box((x0, 4.95, .0), (-17.4, y1, z1), 'dark', .05)
    k.box((17.32, -.6, .0), (x1, y1 - .2, z1), 'wall', .05)
    # The fascia under the edge: panels, the line's colour, lamps that light the beam.
    n = 14
    for i in range(n):
        a, c = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        k.box((a + .02, -1.2, -.0), (c - .02, -.62, .1), 'wall' if i % 3 else 'pale', .03)
        if i % 2:
            k.box((a + .6, -1.27, .2), (c - .6, -1.22, .34), 'warm', 0)
    k.box((x0, -.58, -.02), (x1, -.46, .06), 'orange', .01)
    k.box((x0, -.40, -.01), (x1, -.06, .05), 'dark', .02)
    for x in (-23.4, -16.6, -8.6, 0, 8.6, 16.6):
        k.box((x - .3, y0 - .5, .1), (x + .3, y0, z1), 'dark', .05)
        k.tube((x, y0 - .4, .7), (x, y0 - 4.6, 3.3), .17, 'steel', n=14)
        k.tube((x, y0 - .5, .7), (x, y0 - .2, .7), .3, 'orange', n=14)
    for x in (-12, 4.3, 12):
        k.tube((x, y0 - .1, 1.6), (x, y0 - 4.6, 3.0), .09, 'brass', n=10)
    # Its number on the end wall and a lamp over the roof's corner.
    k.box((17.6, 1.2, 1.0), (17.66, 3.6, 5.4), 'pale', .03)
    k.box((17.66, 1.5, 1.2), (17.68, 1.7, 5.2), 'orange', 0)
    k.box((17.55, y1 - .02, .1), (17.75, y1 + .16, .3), 'red', 0)
    k.box((x0 - .1, y1 - .02, .1), (x0 + .1, y1 + .16, .3), 'red', 0)
    # The rest of the box, back to the wall it hangs on.
    k.room('body', 3, sun=1, eyes=OUT)
    X0, Y0, Z0, X1, Y1, Z1 = PLAN['body']
    k.box((X0, Y0, Z0 - .4), (X1, Y1, Z1), 'wall', .12)
    k.box((X0 + 1, Y0 - 4.8, 3.2), (X1 - 1, Y0, Z1), 'dark', .2)
    for i in range(7):
        x = X0 + 1.4 + (X1 - X0 - 2.8) * i / 6
        k.box((x - .35, Y0 - 5.0, 3.0), (x + .35, Y0 + .1, Z1), 'wall', .08)
        k.box((x - .3, Y0, Z0 - .5), (x + .3, Y1 + .3, Z1), 'dark', .08)
    for s, x in ((-1, X0), (1, X1)):
        for i in range(3):
            z = Z0 + .6 + i * 2.4
            k.box((x - (.12 if s < 0 else 0), -.4, z), (x + (.12 if s > 0 else 0), 4.4, z + 1.9), 'pale' if i == 1 else 'dark', .05)
        k.box((min(x, x + s * .16), 2.4, Z0 + .8), (max(x, x + s * .16), 2.5, Z1 - .8), 'warm', 0)
    k.box((X0 + 3, Y1, Z0 + 1), (X0 + 9, Y1 + 1.3, Z1 - 1.5), 'dark', .1)
    k.box((X1 - 12, Y1, Z0 + 1), (X1 - 4, Y1 + .9, Z1 - 2.5), 'steel', .1)
    for x in (-8, -5.6, -3.2):
        k.tube((x, Y1, Z0 + 3), (x, Y1 + 1.6, Z0 + 3), .8, 'dark', n=20)


def leaves(k):
    """One pair of the platform's doors, shut, at the second doorway."""
    x = DOORS[1]
    for name, a, c, e in (('leaf-l', x - DW / 2, x, 1), ('leaf-r', x, x + DW / 2, -1)):
        k.room(name, 16, eyes=[p for p in k.eyes('platform', step=2) + CAR if abs(p[0] - x) < 9])
        k.rooms[-1]['moving'] = True
        k.box((a, .01, -.045), (c, .16, -.005), 'dark', .008)
        k.box((a, DH - .1, -.045), (c, DH, -.005), 'dark', .008)
        for t in (a, c - .06):
            k.box((t, .16, -.045), (t + .06, DH - .1, -.005), 'dark', .008)
        g = c - .1 if e > 0 else a + .04
        k.box((g, .7, -.05), (g + .06, 1.7, .0), 'orange', .01)
        k.box((a + .06, 1.0, -.035), (c - .06, 1.04, -.015), 'steel', 0)


def main():
    k = Dress('stop', 31, PLAN['rooms'], paint=PAINT, glow=GLOW, pools=True)
    platform(k)
    lookout(k)
    way_out(k)
    hull(k)
    leaves(k)
    for name in ('platform', 'lookout'):
        k.group = next(i for i, q in enumerate(k.rooms) if q['name'] == name)
        for x, y, z in grid(R[name]['box'], 2.2, (1.15,), .5):
            if not any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 and t['box'][4] > 1.1 for t in PLAN['things'] + PLAN['lookout']):
                k.probe((x, y, z))
    k.cull()
    k.pack(2048, 2048)
    # The wall the box hangs on, the beam before it.
    k.bake([[-120, -60, 7.2, 120, -1.4, 40], [-120, 5.6, 3.1, 120, 90, 40], [-120, -1.4, 7.2, -24.7, 5.6, 40], [17.7, -1.4, 7.2, 120, 5.6, 40]],
           samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.20, .165, .135), sun=1.9)
    k.write(HERE)


if __name__ == '__main__':
    main()
