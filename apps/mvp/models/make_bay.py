"""The inside of a hangar, built and lit in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_bay.py -- [grey|draft|final]

One hangar for every place of the game: a ship stands among the works that
serve it, not on an empty square. Tanks, racks, a bench and a freight lift
along the walls, a gallery and the hangar master's window over them, a bridge
crane under the roof, the gate rolled up on its drum. The plan is bay.json,
which the colliders are made from too. Writes bay_parts.bin, bay_parts.json
and bay_light.webp.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dress import Dress, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'bay.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
PAINT = {'wall': (.29, .31, .33), 'pale': (.60, .61, .60), 'dark': (.062, .066, .074), 'plate': (.17, .175, .182), 'teal': (.05, .115, .17)}
B, G, D = PLAN['room'], PLAN['gate'], PLAN['doors']
LOW, TOP = 4.6, B[4]


def bay(k):
    x0, _, z0, x1, y1, z1 = B
    pad = [(x, y, z) for x in (-10, 0, 10) for z in (8, 20, 32) for y in (4.5,)]
    k.room('bay', 10.5, sun=1, eyes=grid(B, 4, (1.65, .9)) + pad + [(x, 6, 52) for x in (-10, 0, 10)])
    r = k.r
    low = [x0, 0, z0, x1, LOW, z1]
    holes = {'-z': [(D['back'][0], D['back'][3], 2.6)], '+z': [(D['front'][0], D['front'][3], 2.6), (G[0], G[3], LOW + .5)], '-x': [], '+x': []}
    bays = {'-x': ('panel', 'cabinet', 'pipes', 'panel', 'vpipes'), '+x': ('panel', 'vpipes', 'panel', 'vent'), '-z': ('panel', 'pipes', 'vent', 'cabinet', 'panel', 'light'), '+z': ('panel', 'cabinet')}
    w = {}
    for s in ('-x', '+x', '-z', '+z'):
        w[s] = k.wall(low, s, holes[s], bays[s], 4.2)
        up = [(G[0], G[3], G[4])] if s == '+z' else []
        k.wall(B, s, up, ['panel', 'vent', 'pipes', 'vpipes', 'panel', 'vent'], 5.2, lo=LOW + .7, light=0)
        for a, b in ([(w[s].t0, w[s].t1)] if not up else [(w[s].t0, G[0]), (G[3], w[s].t1)]):
            w[s].box(a, b, LOW, LOW + .72, -.05, .6, 'dark', .04)
            n = round((b - a) / 4.2)
            for i in range(n):
                u, v = a + (b - a) * i / n + .6, a + (b - a) * (i + 1) / n - .6
                w[s].box(u, v, LOW + .3, LOW + .36, -.07, -.04, 'cold' if i % 3 else 'warm', 0)
        # A storey of mains between the lower wall and the roof.
        for y, rr, m in ((10.6, .16, 'steel'), (11.1, .1, 'brass'), (11.5, .2, 'pale')):
            for a, b in ([(w[s].t0, w[s].t1)] if not up else [(w[s].t0, G[0] - 1.4), (G[3] + 1.4, w[s].t1)]):
                w[s].tube((a, y, -.28), (b, y, -.28), rr, m, n=12, caps=False)
                for i in range(int((b - a) / 5.2) + 1):
                    t = min(b - .1, a + .1 + i * 5.2)
                    w[s].box(t - .08, t + .08, y - rr - .06, y + rr + .06, -.28 - rr - .05, .1, 'dark', .01)
    # The gallery round three walls, stairs to it in the corner, the master's window over the back wall.
    k.gallery(w['-x'], z0 + 1.7, z1, LOW + .4, 1.7)
    k.gallery(w['-z'], x0, x1, LOW + .4, 1.7)
    for t in range(-24, 25, 8):
        w['-z'].box(t - .7, t + .7, LOW + .16, LOW + .22, -1.1, -.95, 'warm', 0)
        k.lamp(w['-z'].p(t, 3.6, -1.4), 0xffc98a, 12, 10)
    for t in range(6, 37, 8):
        w['-x'].box(t - .7, t + .7, LOW + .16, LOW + .22, -1.1, -.95, 'warm', 0)
        k.lamp(w['-x'].p(t, 3.6, -1.4), 0xffc98a, 12, 10)
    v = w['-z']
    v.box(5, 17, LOW + .46, 9.4, -1.0, .5, 'wall', .08)
    v.box(5.5, 16.5, 6.3, 8.7, -1.02, -.9, 'window', 0)
    v.box(4.8, 17.2, 9.1, 9.7, -1.5, .5, 'dark', .06)
    v.box(4.8, 17.2, 5.0, 5.3, -1.1, .5, 'dark', .04)
    for i in range(7):
        t = 5.5 + i * 11 / 6
        v.box(t - .07, t + .07, 6.2, 8.8, -1.1, -.98, 'dark', .01)
    for t, h, q in ((7, 1.5, .5), (9.4, 1.1, .9), (12.2, 1.6, .4), (14.6, 1.0, 1.1)):
        v.box(t, t + q, 6.3, 6.3 + h, -1.045, -1.02, 'black', 0)
    v.box(5.4, 16.6, 9.5, 9.58, -1.54, -1.5, 'amber', 0)
    # The number's own plate (the page paints the number on it).
    v.box(-4.6, 2.8, 7.0, 12.6, -.5, .3, 'dark', .06)
    v.box(-4.4, 2.6, 12.66, 12.74, -.62, -.5, 'cold', 0)
    for t in (-3.6, 1.8):
        v.box(t - .1, t + .1, LOW + .4, 13.6, -.3, .3, 'steel', .02)
    # The floor: plates, the grates along the walls, the pad's border let into it.
    k.floor(B, 'z', 1.0, 2.4)
    k.box((G[0] - .6, -.5, z1), (G[3] + .6, -.02, 40.2), 'plate', .01)
    k.box((G[0], -.02, z1 - .5), (G[3], .004, z1 - .1), 'hazard', 0)
    for a in (-1, 1):
        for i in range(11):
            z = 6.4 + i * 2.8
            k.box((a * 12.2 - .16, -.02, z), (a * 12.2 + .16, .012, z + 1.1), 'cyan' if i % 2 else 'white', .004)
    # The people's doors.
    d = D['back']
    k.portal('z', 2.3, d[0], d[3], 2.6, .7, strip='warm')
    k.box((d[0], -.05, 0), (d[3], 0, 2.4), 'plate', .01)
    for x in (d[0] - .02, d[3] + .02):
        k.box((x - .02, 0, 0), (x + .02, 2.6, 2.3), 'wall', 0)
    k.box((d[0], 2.6, 0), (d[3], 2.64, 2.3), 'warm', 0)
    d = D['front']
    k.portal('z', 37.7, d[0], d[3], 2.6, .7, strip='amber')
    k.box((d[0], -.05, 37.6), (d[3], 0, 40.1), 'plate', .01)
    for x in (d[0] - .02, d[3] + .02):
        k.box((x - .02, 0, 37.7), (x + .02, 2.6, 40), 'wall', 0)
    k.box((d[0], 2.6, 37.7), (d[3], 2.64, 40), 'cold', 0)
    # The gate: a deep hazard collar, guides, the shutter rolled on a drum over it.
    for s in (-1, 1):
        x = s * G[3]
        k.box((x, 0, 36.4), (x + s * 1.3, G[4] + 1, 40.0), 'dark', .06)
        k.box((x - s * .02, 0, 36.36), (x + s * .5, G[4], 36.4), 'hazard', 0)
        k.box((x - s * .03, 0, 36.6), (x, G[4], 39.8), 'hazard', 0)
        for i in range(5):
            k.box((x + s * .8, 1.2 + i * 2.2, 36.3), (x + s * 1.0, 2.3 + i * 2.2, 36.4), 'cold', 0)
        k.box((x + s * 1.4, 0, 36.6), (x + s * 2.6, 3.2, 37.6), 'wall', .05)
        k.box((x + s * 1.6, 1.0, 36.56), (x + s * 2.4, 1.7, 36.6), 'cyan', 0)
    k.box((G[0] - 1.3, G[4], 36.4), (G[3] + 1.3, G[4] + .5, 40.0), 'dark', .04)
    k.box((G[0], G[4] - .02, 36.6), (G[3], G[4], 39.8), 'hazard', 0)
    k.tube((G[0] - 1, 13.3, 37.0), (G[3] + 1, 13.3, 37.0), .78, 'steel', n=28)
    for i in range(16):
        x = G[0] + i * 2
        k.tube((x - .05, 13.3, 37.0), (x + .05, 13.3, 37.0), .82, 'dark', n=28)
    for i in range(6):
        k.box((G[0], G[4] + .1 - i * .22, 37.72), (G[3], G[4] + .3 - i * .22, 37.8), 'steel', .02)
    # The roof: trusses, ducts, and rows of lamps between them.
    k.ceiling([x0, 0, z0, x1, y1, z1], 'z', 5.0, lamps='cold', power=0, every=99, gap=.8)
    # Few and narrow: pools of light on the pad's sides, the corners stay in the warm lamps of the gallery.
    for x in (-13.2, 13.2):
        for i in range(5):
            z = 5.4 + i * 7
            k.box((x - .36, y1 - .36, z - 1.6), (x + .36, y1 - .08, z + 1.6), 'dark', .03)
            k.box((x - .22, y1 - .39, z - 1.45), (x + .22, y1 - .36, z + 1.45), 'cold', 0)
            if i % 2 == 0:
                k.lamp((x, y1 - 2.4, z), 0xdcebff, 60, 26)
    # The crane's rails on brackets down both sides.
    for s in (-1, 1):
        x = s * 23.4
        k.box((x - .2, 12.2, z0), (x + .2, 12.6, z1), 'orange', .03)
        k.box((x - .08, 12.6, z0), (x + .08, 12.72, z1), 'steel', 0)
        for i in range(8):
            z = z0 + .8 + i * 4.8
            k.box((min(x, s * 25.8), 11.7, z - .15), (max(x, s * 25.8), 12.2, z + .15), 'dark', .03)
    # Hoses from the tank and the silos to the pad.
    for a, b, rr, m in (((9, 6.2), (7.6, 12.4), .07, 'rubber'), ((9.8, 6.2), (8.4, 12.4), .045, 'orange'), ((22, 24), (12.6, 24.4), .07, 'rubber'), ((22, 24.8), (12.6, 25), .045, 'teal')):
        n = 10
        nx, nz = b[1] - a[1], a[0] - b[0]
        L = math.hypot(nx, nz)
        P = [(a[0] + (b[0] - a[0]) * i / n + nx / L * math.sin(i * 1.2 + a[1]) * .45 * min(1, i / 2, (n - i) / 2), rr, a[1] + (b[1] - a[1]) * i / n + nz / L * math.sin(i * 1.2 + a[1]) * .45 * min(1, i / 2, (n - i) / 2)) for i in range(n + 1)]
        for p, q in zip(P, P[1:]):
            k.tube(p, q, rr, m, n=8, caps=False)
            k.ball(q, rr, m, n=8)
        k.box((b[0] - .4, 0, b[1] - .3), (b[0] + .4, .3, b[1] + .3), 'hazard', .03)
    # The freight lift's frame: its plate and rail are the terminal's (src/places.mjs).
    cx, _, cz = PLAN['cargo']
    for z in (cz - 4.3, cz + 4.3):
        k.box((cx + 2.4, 0, z - .2), (cx + 3.0, 4.2, z + .2), 'hazard', .03)
    k.box((cx + 2.3, 4.2, cz - 4.6), (cx + 3.1, 4.9, cz + 4.6), 'dark', .06)
    k.box((cx + 2.26, 4.4, cz - 3), (cx + 2.3, 4.6, cz + 3), 'amber', 0)
    k.lamp((cx, 4, cz), 0xffc27a, 16, 9)
    k.sign(w['-z'], -16, 3.3, -.36, 2.6, .42, 'ВЫХОД', 'door')
    k.sign(w['+z'], -23.5, 3.3, -.36, 2.6, .42, 'ПЕРРОН', 'door')
    k.sign(w['-x'], 7.4, 3.3, -.02, 3.2, .42, 'ИНСТРУМЕНТ ВЕРНИ НА МЕСТО', 'warn')


def crane(k):
    """The bridge crane: it goes up and down the hangar over the ship."""
    k.room('crane', 7, eyes=grid(B, 6, (1.65,)))
    me = len(k.rooms) - 1
    z = 20
    for a in (-.75, .55):
        k.box((-23.4, 12.72, z + a), (23.4, 13.4, z + a + .2), 'orange', .03)
    for i in range(20):
        x = -23 + i * 2.42
        k.box((x - .05, 12.8, z - .6), (x + .05, 12.9, z + .6), 'dark', 0)
    for s in (-1, 1):
        k.box((s * 23.4 - .35, 12.7, z - 1.3), (s * 23.4 + .35, 13.1, z + 1.3), 'dark', .04)
    k.box((13.4, 12.3, z - .9), (15.6, 13.1, z + .9), 'dark', .06)
    k.box((13.7, 12.24, z - .5), (15.3, 12.3, z + .5), 'warm', 0)
    for q in (-.25, .25):
        k.tube((14.5 + q, 12.3, z), (14.5 + q, 9.6, z), .02, 'steel', n=6, caps=False)
    k.box((14.1, 9.2, z - .3), (14.9, 9.6, z + .3), 'hazard', .05)
    k.tube((14.5, 9.2, z), (14.5, 8.8, z), .07, 'steel', n=10)
    k.rooms[me]['moving'] = True
    k.moving.append({'room': me, 'kind': 'slide', 'move': [0, 0, 11], 'back': [0, 0, -13], 'speed': .7, 'wait': 14})


def main():
    k = Dress('bay', 23, [], PAINT)
    bay(k)
    for t in PLAN['things']:
        k.dens = 17
        k.thing(t)
    for x, y, z in grid(B, 3.4, (1.15,), .6):
        if not any(t['box'][0] - .04 < x < t['box'][3] + .04 and t['box'][2] - .04 < z < t['box'][5] + .04 for t in PLAN['things']):
            k.probe((x, y, z))
    crane(k)
    k.cull()
    k.pack(2048, 2048)
    # The shell round it, open at the gate.
    blocks = [[-28, -2, -.2, 28, 17, 0], [-28, -2, 0, -26.9, 17, 40], [26.9, -2, 0, 28, 17, 40], [-28, 15.5, 0, 28, 17, 40], [-28, -2, 0, 28, -1.2, 40]]
    k.bake(blocks, samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(.16, .17, .18), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
