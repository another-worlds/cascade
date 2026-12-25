"""The hall of the distribution centre «Перевал», built and lit in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_depot.py -- [grey|draft|final]

A yard of containers under a roof, not a warehouse with bare walls: stacks to
the trusses, dark cold air, a few warm pools where people work. The look
follows the cargo decks and the distribution centres of Star Citizen (links
in docs/plans/showcase/README.md). The plan is depot.json; the belts, the
doors, the crates and the people are drawn by src/region/. Writes
depot_parts.bin, depot_parts.json and depot_light.webp.
"""
import json
import math
import os
import random
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit as kitlib  # noqa: E402

# The colours of the containers: materials of this kit alone.
for name, colour in {'cblue': (.035, .115, .30), 'cgreen': (.035, .125, .075), 'cred': (.30, .035, .03), 'cyellow': (.50, .36, .035), 'cwhite': (.56, .56, .54), 'cnavy': (.03, .045, .085), 'line': (.44, .44, .42), 'way': (.05, .20, .12), 'bay': (.175, .178, .18), 'slab': (.128, .130, .134), 'upper': (.115, .127, .142)}.items():
    kitlib.MATS[name] = (colour, .72 if name in ('slab', 'bay', 'line', 'way') else .5, 0, 0)
    kitlib.NAMES.append(name)
kitlib.MATS['flood'] = ((1, .68, .38), .5, 0, 10)
kitlib.NAMES.append('flood')
from dress import Dress, grid  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'depot.json'), encoding='utf8'))
MODE = (sys.argv[sys.argv.index('--') + 1:] or ['final'])[0] if '--' in sys.argv else 'final'
PAINT = {'cold': (.52, .74, 1), 'plate': (.082, .087, .095), 'dark': (.040, .044, .052), 'wall': (.215, .230, .250), 'pale': (.47, .49, .50), 'steel': (.24, .25, .265), 'concrete': (.15, .152, .15)}
X0, _, Z0, X1, TOP, Z1 = B = PLAN['room']
L, H, W = PLAN['container']
PITCH = PLAN['pitch']
# Whose container it is: the name on its side and its colour.
FIRMS = [('ЛЕДНИК', 'cblue', '#dfeaf2'), ('ГОРН', 'cred', '#f0dcd4'), ('СЕВЕР', 'cgreen', '#dfe9df'), ('РУДНЫЙ-7', 'cyellow', '#1d1a10'), ('ПЕРЕВАЛ', 'orange', '#fbeee2'), ('ОРАНЖЕРЕИ', 'cwhite', '#28603a'), ('ГОРН', 'cwhite', '#a02a1e'), ('ЛЕДНИК', 'cnavy', '#9fc3e6')]


def word(k, text, pos, facing, h, w, color='#e8e8e4', glow=0, yaw=0):
    """Letters the page writes on a finished face."""
    k.signs.append({'pos': [round(float(v), 3) for v in pos], 'facing': facing, 'h': h, 'w': w, 'text': text, 'color': color, **({'glow': glow} if glow else {}), **({'yaw': yaw} if yaw else {})})


# ---- the containers

class End:
    """The end of a container: u across, v up, d into it from the face."""

    def __init__(self, k, face, x0, y0, z0):
        # x0, y0, z0: the container's least corner; its length lies along the axis of `face`.
        self.k, self.f = k, face
        self.x, self.y, self.z = x0, y0, z0

    def p(self, u, v, d):
        x, y, z = self.x, self.y + v, self.z
        return {'+z': (x + u, y, z + L - d), '-z': (x + W - u, y, z + d), '+x': (x + L - d, y, z + W - u), '-x': (x + d, y, z + u)}[self.f]

    def box(self, u0, u1, v0, v1, d0, d1, mat, cut=.012, **o):
        self.k.box(self.p(u0, v0, d0), self.p(u1, v1, d1), mat, cut, **o)


def end(k, face, x, y, z, mat='pale', slats=8):
    e = End(k, face, x, y, z)
    for a in (0, W - .15):
        e.box(a, a + .15, 0, H, 0, .3, 'dark', .02)
    e.box(.15, W - .15, 0, .15, .01, .3, 'dark', .02)
    e.box(.15, W - .15, H - .13, H, .01, .3, 'dark', .02)
    q = (H - .32) / slats
    for i in range(slats):
        e.box(.19, W - .19, .17 + i * q, .17 + (i + 1) * q - .022, .05, .12, mat, .018)
    for a in (.035, W - .115):
        e.box(a, a + .08, .55, 1.25, -.02, .03, 'cred', .012)
    return e


def side(k, face, x0, y0, z0, x1, z1, firm, r):
    """The long side of a container in the owner's colour. x0…z1: its plan."""
    name, mat, ink = firm
    alongx = 'z' in face
    a0, a1 = (x0, x1) if alongx else (z0, z1)
    c = {'+z': z1, '-z': z0, '+x': x1, '-x': x0}[face]
    s = 1 if face[0] == '+' else -1

    def b(t0, t1, v0, v1, d0, d1, m, cut=.012):
        p, q = ((t0, y0 + v0, c - s * d0), (t1, y0 + v1, c - s * d1)) if alongx else ((c - s * d0, y0 + v0, t0), (c - s * d1, y0 + v1, t1))
        k.box(p, q, m, cut)
    for t in (a0, a1 - .16):
        b(t, t + .16, 0, H, -.01, .2, 'dark', .02)
    b(a0 + .16, a1 - .16, 0, .17, -.005, .2, 'dark', .02)
    b(a0 + .16, a1 - .16, H - .15, H, -.005, .2, 'dark', .02)
    # The painted sheet: three panels, the middle one carries the name.
    m = (a0 + a1) / 2
    for t0, t1 in ((a0 + .52, m - 1.62), (m - 1.6, m + 1.6), (m + 1.62, a1 - .52)):
        b(t0, t1, .22, H - .2, .035, .14, mat, .03)
    for t in (a0 + .2, a1 - .5):
        b(t, t + .3, .22, H - .2, .05, .14, 'dark', .02)
        b(t + .12, t + .17, .5, H - .5, .02, .06, 'cred', .01)
    p = (m, y0 + H / 2, c - s * .03) if alongx else (c - s * .03, y0 + H / 2, m)
    word(k, name, p, [0, 0, s] if alongx else [s, 0, 0], .82, 2.9, ink)


def stack(k, s, both=False):
    """Containers side by side, each column of its own height."""
    r = random.Random(len(s['id']) * 31 + int(abs(s['at'][0]) * 10))
    face, (x, z) = s['ends'], s['at']
    across, lv = face[1] == 'z', s['levels']
    order = r.sample(FIRMS, len(FIRMS))
    out = {'+z': '-z', '+x': '-x'}[face]
    for i, n in enumerate(lv):
        for j in range(n):
            back = r.choice([0, 0, .06, .12, .2])
            cx, cz = (x + i * PITCH, z - back) if across else (x - back, z + i * PITCH)
            y = j * H
            x1, z1 = (cx + W, cz + L) if across else (cx + L, cz + W)
            a, b = (.05, .13) if across else (.13, .05)
            k.box((cx + a, y + .03, cz + b), (x1 - a, y + H - .03, z1 - b), 'dark', .0, dens=.6)
            end(k, face, cx, y, cz, 'pale' if r.random() < .88 else 'wall')
            if both:
                end(k, out, cx, y, cz, 'pale' if r.random() < .8 else 'wall')
            low = lv[i - 1] if i else 0
            high = lv[i + 1] if i + 1 < len(lv) else 0
            for q, f in ((low, '-x' if across else '-z'), (high, '+x' if across else '+z')):
                if q <= j:
                    side(k, f, cx, y, cz, x1, z1, order[(j * 3 + i * 2 + (f[0] == '+')) % len(order)], r)
        # The lid of the top one: ribs across it.
        top = n * H
        for q in range(5):
            t = .5 + q * 1.27
            a, b = ((x + i * PITCH + .1, z + t), (x + i * PITCH + W - .1, z + t + .2)) if across else ((x + t, z + i * PITCH + .1), (x + t + .2, z + i * PITCH + W - .1))
            k.box((a[0], top - .04, a[1]), (b[0], top + .01, b[1]), 'wall', .01)


# ---- the racks

def racks(k):
    R = PLAN['rack']
    z0, z1 = R['z']
    r = random.Random(7)
    step, h = (z1 - z0) / R['bays'], R['h'] / R['levels']
    for i, x in enumerate(PLAN['racks']):
        x1 = x + R['w']
        for q in (x + .07, x1 - .07):
            for b in range(R['bays'] + 1):
                z = min(z1 - .07, max(z0 + .07, z0 + b * step))
                k.box((q - .06, 0, z - .06), (q + .06, R['h'], z + .06), 'dark', .01)
            for v in range(R['levels'] + 1):
                y = max(.09, v * h)
                k.box((q - .045, y - .09, z0), (q + .045, y + .03, z1), 'cnavy', .01)
        for b in range(R['bays']):
            for v in range(R['levels']):
                z, y, t = z0 + b * step + .16, v * h + .05, r.random()
                if t < .12:
                    continue  # an empty cell
                e = z + step - .32
                k.box((x + .13, y, z), (x1 - .13, y + h - .32, e), 'pale' if t < .8 else 'wall', .04)
                for s, q in ((-1, x + .13), (1, x1 - .13)):
                    k.box((q - .012, y + .2, z + .25), (q + .012, y + .34, e - .25), 'dark', 0)
                    k.box((q - .016, y + 1.42, z + .2), (q + .016, y + 1.6, z + .75), 'dark', .005)
                    if t > .3:
                        k.box((q + s * .012, y + 1.48, z + .26), (q + s * .024, y + 1.54, z + .34), 'cyan' if t < .75 else 'amber' if t < .93 else 'red', 0)
        # The end that faces the green way: a dark plate from the floor to the top, a number, a line of light.
        k.box((x - .02, 0, z1 - .1), (x1 + .02, R['h'] + .3, z1), 'cnavy', .03)
        k.box((x + .1, 0, z1 - .02), (x1 - .1, .9, z1 + .012), 'hazard', 0)
        k.box((x + .16, 1.4, z1 - .01), (x + .22, R['h'] - .2, z1 + .012), 'cold', 0)
        word(k, f'С{i + 1}', ((x + x1) / 2 + .1, 4.6, z1 + .012), [0, 0, 1], 2.0, 2.0, '#dfe6ea', .5)
        # Lamps over the aisle, and a line of light under every second beam.
        for z in (-25, -36, -47, -58):
            k.spot((x - 3.1, 13.0, z), (x - 3.1, 0, z), 0x9cc4ff, 330, angle=112, soft=.9, reach=16, air=.12)
        for b in range(1, R['bays'], 2):
            z = z0 + b * step
            for q, s in ((x + .02, -1), (x1 - .02, 1)):
                k.box((q - .012, h * 2 - .15, z + .5), (q + .012, h * 2 - .11, z + step - .5), 'cold', 0)
    # The narrow ones for parcels, along the north wall.
    for a, b in PLAN['low_racks']:
        for v in range(4):
            y = v * 2.2
            k.box((a, y + .02, -69.6), (b, y + .1, -67.4), 'cnavy', .01)
            t = a + .12
            while t < b - .7:
                w = min(b - .1 - t, r.uniform(.55, 1.15))
                if r.random() < .82:
                    q = r.uniform(.7, 1.6)
                    k.box((t, y + .1, -69.3), (t + w - .06, y + .1 + q, -67.6), r.choice(['pale', 'pale', 'orange', 'wall', 'cblue', 'cgreen']), .03)
                t += w
        for q in (a + .05, (a + b) / 2, b - .05):
            for z in (-69.54, -67.46):
                k.box((q - .05, 0, z - .05), (q + .05, 8.8, z + .05), 'dark', .01)


# ---- the shell

def floor(k):
    k.box((X0 - .6, -.3, Z0 - .6), (X1 + .6, -.03, Z1 + .6), 'dark', 0, dens=.4)
    nx, nz = 20, 10
    for i in range(nx):
        for j in range(nz):
            a, b = X0 + (X1 - X0) * i / nx, Z0 + (Z1 - Z0) * j / nz
            c, d = a + (X1 - X0) / nx - .012, b + (Z1 - Z0) / nz - .012
            # The outer ones go on under the relief of the walls.
            k.box((a - (.6 if i == 0 else -.012), -.05, b - (.6 if j == 0 else -.012)), (c + (.6 if i == nx - 1 else 0), 0, d + (.6 if j == nz - 1 else 0)), 'slab', 0)

    def paint(x0, z0, x1, z1, mat, y=.004):
        k.box((x0, -.004, z0), (x1, y, z1), mat, 0, faces=4)

    def frame(x0, z0, x1, z1, mat='line', w=.12, y=.004):
        paint(x0, z0, x1, z0 + w, mat, y)
        paint(x0, z1 - w, x1, z1, mat, y)
        paint(x0, z0 + w, x0 + w, z1 - w, mat, y)
        paint(x1 - w, z0 + w, x1, z1 - w, mat, y)
    # The ways: a green edge on both sides, bars where machines cross, an amber lamp in the floor every six metres.
    for x0, z0, x1, z1 in PLAN['lanes']:
        long = x1 - x0 > z1 - z0
        if long:
            paint(x0, z0, x1, z0 + .22, 'way')
            paint(x0, z1 - .22, x1, z1, 'way')
        else:
            paint(x0, z0, x0 + .22, z1, 'way')
            paint(x1 - .22, z0, x1, z1, 'way')
        a0, a1 = (x0, x1) if long else (z0, z1)
        n = int((a1 - a0) / 6)
        for i in range(n + 1):
            t = a0 + .4 + (a1 - a0 - .8) * i / n
            for c in ((z0 - .16, z1 + .16) if long else (x0 - .16, x1 + .16)):
                p = (t, 0, c) if long else (c, 0, t)
                k.box((p[0] - .11, -.02, p[2] - .11), (p[0] + .11, .014, p[2] + .11), 'steel', .006)
                k.box((p[0] - .06, .012, p[2] - .06), (p[0] + .06, .022, p[2] + .06), 'amber', 0)
    # Bars across the way before each dock.
    for x in PLAN['ports'][:7]:
        for i in range(5):
            paint(x - 1.75 + i * .8, -16.1, x - 1.4 + i * .8, -14.1, 'line')
    for i in range(5):
        paint(20.5, -31.5 + i * .8, 22.3, -31.15 + i * .8, 'line')
        paint(-24.3, -40.5 + i * .8, -22.5, -40.15 + i * .8, 'line')
    # The fields of the docks and of the post: a paler floor (their lines and words are the place's own).
    for x0, z0, x1, z1 in PLAN['zones']:
        paint(x0, z0, x1, z1, 'bay', .002)
    x0, z0, x1, z1 = PLAN['post']
    paint(x0 - .5, z0 - .5, x1 + .5, z1 + .5, 'bay', .002)
    frame(x0 - .5, z0 - .5, x1 + .5, z1 + .5, 'hazard', .3)
    # Places of the containers: their corners marked, wider than what stands there.
    for s in PLAN['stacks']:
        ax = s['ends'][1] == 'z'
        w = len(s['levels']) * PITCH
        q = (s['at'][0], s['at'][1], s['at'][0] + (w if ax else L), s['at'][1] + (L if ax else w))
        frame(q[0] - .35, q[1] - .35, q[2] + .35, q[3] + .35, 'cyellow', .1)
    # Hatched: nothing is put down here.
    def hatch(x0, z0, x1, z1, mat='line', step=1.1, w=.2):
        frame(x0, z0, x1, z1, mat, .1)
        d = z1 - z0
        t = x0 - d + step
        while t < x1:
            # A bar at 45 degrees from (t, z1) to (t + d, z0), cut by the field's sides.
            a, b = max(t, x0), min(t + d, x1)
            if b - a > .3:
                k.obox(((a + b) / 2, .0005, z1 - ((a + b) / 2 - t)), ((b - a) * math.sqrt(2) - w, .006, w), mat, ry=math.pi / 4, cut=0)
            t += step
    hatch(-41, -36.4, -37.2, -31)
    hatch(10.5, -51.6, 16.6, -48.6)
    hatch(-19.6, -62.4, -12.6, -59.4, 'cyellow')
    hatch(12.4, -22.2, 15.2, -17.6)
    x0, z0, x1, z1 = PLAN['yard']
    paint(x0, z0, x1, z1, 'bay', .002)
    frame(x0, z0, x1, z1, 'line', .16)
    for i in range(1, 3):
        paint(x0, z0 + (z1 - z0) * i / 3 - .05, x1, z0 + (z1 - z0) * i / 3 + .05, 'line')
        word(k, f'0{i}', (x0 + 1.5, .006, z0 + (z1 - z0) * (i - .5) / 3), 'T', 2.2, 3, '#8d908f')
    word(k, '03', (x0 + 1.5, .006, z0 + (z1 - z0) * 2.5 / 3), 'T', 2.2, 3, '#8d908f')
    word(k, 'КОНТЕЙНЕРНЫЙ ДВОР', ((x0 + x1) / 2, .006, z1 + 1.0), 'T', 1.15, 16, '#8d908f')
    # A drain with a grate down the middle of the open floor.
    for z in (-42.4, -42.4 + 14.2):
        k.box((-20, -.02, z), (0, .006, z + .5), 'grate', 0)


def walls(k):
    P = PLAN

    def seg(a, b, y0, y1, holes):
        """Pieces of [a, b] x [y0, y1] with the windows cut out."""
        out = [(a, b, y0, y1)]
        for h0, h1, v0, v1 in holes:
            nxt = []
            for p, q, u, v in out:
                if h1 <= p or h0 >= q or v1 <= u or v0 >= v:
                    nxt.append((p, q, u, v))
                    continue
                if u < v0:
                    nxt.append((p, q, u, v0))
                if v > v1:
                    nxt.append((p, q, v1, v))
                if p < h0:
                    nxt.append((p, h0, max(u, v0), min(v, v1)))
                if q > h1:
                    nxt.append((h1, q, max(u, v0), min(v, v1)))
            out = nxt
        return [o for o in out if o[1] - o[0] > .05 and o[3] - o[2] > .05]

    def wall(axis, c, s, a0, a1, holes, step, name):
        """One wall: a sheet set back, panels in rows, ribs before them. s: which way it looks (+1, −1); relief goes behind c."""
        def b(t0, t1, v0, v1, d0, d1, m, cut=.02, **o):
            p, q = (((t0, v0, c - s * d0), (t1, v1, c - s * d1)) if axis == 'z' else ((c - s * d0, v0, t0), (c - s * d1, v1, t1)))
            k.box(p, q, m, cut, **o)
        n = round((a1 - a0) / step)
        rows = [(0, .5), (.5, 3.4), (3.4, 4.0), (4.0, 8.2), (8.2, 12.4), (12.4, 16.2), (16.2, TOP)]
        for i in range(n):
            t0, t1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
            for j, (v0, v1) in enumerate(rows):
                if j < 2:
                    continue  # at a man's height the bays stand (below)
                mat = 'dark' if j == 2 else 'upper' if (i + j) % 5 else 'cnavy'
                for p, q, u, v in seg(t0, t1, v0, v1, holes):
                    b(p, q, u, v, .5, .62, 'dark', 0, dens=2)
                    if q - p > .5:
                        b(p + (.24 if p == t0 else .02), q - (.24 if q == t1 else .02), u + .03, v - .03, .22 if j != 2 else .1, .5, mat, .05)
        for i in range(n + 1):
            t = min(a1 - .2, max(a0 + .2, a0 + (a1 - a0) * i / n))
            for p, q, u, v in seg(t - .2, t + .2, 3.5, TOP, holes):
                b(p, q, u, v, .02, .5, 'dark', .04)
        # Mains along it over the heads, a cable tray, brackets on the ribs.
        for y, rr, m in ((8.9, .2, 'steel'), (9.5, .12, 'orange'), (9.95, .16, 'wall'), (11.4, .28, 'pale')):
            p, q = ((a0, y, c + s * .02), (a1, y, c + s * .02)) if axis == 'z' else ((c + s * .02, y, a0), (c + s * .02, y, a1))
            off = .35
            p = (p[0], p[1], p[2] + s * off) if axis == 'z' else (p[0] + s * off, p[1], p[2])
            q = (q[0], q[1], q[2] + s * off) if axis == 'z' else (q[0] + s * off, q[1], q[2])
            k.tube(p, q, rr, m, n=10, caps=False, dens=5)
        for i in range(n + 1):
            t = min(a1 - .2, max(a0 + .2, a0 + (a1 - a0) * i / n))
            b(t - .07, t + .07, 8.5, 11.9, -.75, .0, 'dark', .02)
        return b
    wins = [(a, b, *P['window_y']) for a, b in P['windows']]
    south = wall('z', Z1, -1, X0, X1, wins, 4.5, 'south')
    north = wall('z', Z0, 1, X0, X1, [], 4.5, 'north')
    d, u, w = P['door'], P['upper_door'], P['window']
    # Where a hand reaches: boards, pipes, shutters and doors, all inside the wall. Under a slide a plain field.
    busy, n = ['cabinet', 'pipes', 'shutter', 'cabinet', 'vent', 'door', 'pipes', 'cabinet', 'light'], 27
    row = tuple('panel' if any(abs(X0 + (i + .5) * (X1 - X0) / n - q) < 2.3 for q in P['ports']) else busy[i // 2 % len(busy)] for i in range(n))
    k.dens = 14
    for side, holes, bays, step in (('+z', (), row, 4.5), ('-z', (), ('panel', 'cabinet', 'pipes', 'vent', 'shutter'), 4.5), ('-x', [(d[0] - .5, d[1] + .5, d[2] + .5)], ('cabinet', 'panel', 'pipes', 'door', 'vent'), 5.2), ('+x', (), ('panel', 'pipes', 'panel', 'cabinet'), 5.2)):
        low = k.wall([X0, 0, Z0, X1, TOP, Z1], side, holes, bays, step, top=3.4, light=0)
        m = round((low.t1 - low.t0) / step)
        for i in range(1, m):
            t = low.t0 + (low.t1 - low.t0) * i / m
            if not any(h[0] - .3 < t < h[1] + .3 for h in holes):
                low.box(t - .12, t + .12, .32, 1.25, -.012, .0, 'hazard', 0)
        # A line of light under the belt washes the wall down to the floor: what hangs there is read from afar.
        for i in range(m):
            a, b = low.t0 + (low.t1 - low.t0) * i / m + .4, low.t0 + (low.t1 - low.t0) * (i + 1) / m - .4
            if any(h[0] < b and h[1] > a for h in holes) or side in ('-z', '+x') and i % 3:
                continue
            low.box(a, b, 3.43, 3.52, -.24, .04, 'dark', .02)
            low.box(a + .1, b - .1, 3.385, 3.43, -.2, -.14, 'cold', 0)
    k.dens = 9
    west = wall('x', X0, 1, Z0, Z1, [(d[0] - .12, d[1] + .12, 0, d[2] + .12), (u[0] - .12, u[1] + .12, u[2], u[3] + .12), (w[0], w[1], w[2], w[3])], 5.2, 'west')
    east = wall('x', X1, -1, Z0, Z1, [], 5.2, 'east')
    # The docks: a deep collar round each port, striped cheeks, a shaded lamp over the slide.
    for i, x in enumerate(P['ports']):
        for s in (-1, 1):
            south(x + s * 1.75 - .35, x + s * 1.75 + .35, 0, 8.3, -.06 if i < 0 else 0, .5, 'cnavy', .05)
            south(x + s * 1.42 - .05, x + s * 1.42 + .02, 3.9, 6.6, -.01, .3, 'hazard', 0)
            south(x + s * 1.75 - .03, x + s * 1.75 + .03, 4.4, 7.6, -.03, .0, 'cold', 0)
        south(x - 2.1, x + 2.1, 7.6, 8.6, -.5, .5, 'cnavy', .08)
        south(x - 1.3, x + 1.3, 7.5, 7.6, -.42, -.12, 'cold', 0)
        south(x - .06, x + .06, 7.7, 7.8, -1.1, -.5, 'dark', .02)
        south(x - .3, x + .3, 7.53, 7.76, -1.28, -.92, 'dark', .04)
        south(x - .24, x + .24, 7.51, 7.535, -1.22, -.98, 'flood', 0)
        k.spot((x, 7.4, Z1 - 1.1), (x, 0, Z1 - 5.8), 0xffc890, 130, angle=72, soft=.8, reach=13, air=.5)  # its edge stays off the wall: on the dark panels it looked like rust
    # The dispatcher's window: a heavy frame, a lamp line over it, a name.
    a, b, v0, v1 = w
    west(a - .5, b + .5, v1 + .02, v1 + .7, -.55, .4, 'cnavy', .06)
    west(a - .5, b + .5, v0 - .55, v0 - .02, -.35, .4, 'cnavy', .06)
    for t in (a - .5, b + .02):
        west(t, t + .48, v0 - .02, v1 + .02, -.35, .4, 'cnavy', .06)
    west(a, b, v0 - .6, v0 - .56, -.3, -.22, 'cold', 0)
    word(k, 'ДИСПЕТЧЕРСКАЯ', (X0 + .56, v1 + .37, (a + b) / 2), [1, 0, 0], .42, 6, '#e8eef2', .9)
    # The switchboards of the bays: they stand where the place's data has a body at the wall.
    for b, t in ((north, -30.05), (north, -4.05), (north, 30.65), (north, 56.65), (south, -30.05), (south, 56.65), (west, -62.15), (west, -17.85), (east, -62.15), (east, -17.85)):
        b(t - .27, t + .27, .08, 2.2, -.4, .02, 'cnavy', .03)
        b(t - .22, t + .22, .2, 1.5, -.42, -.39, 'wall', .015)
        b(t - .2, t + .2, 1.62, 2.05, -.42, -.39, 'black', .01)
        for i, m in enumerate(('cyan', 'cyan', 'amber')):
            b(t - .15 + i * .11, t - .09 + i * .11, 1.88, 1.94, -.43, -.41, m, 0)
        b(t - .05, t + .05, 2.2, 4.0, -.2, -.1, 'dark', .01)
    # The way to the people's rooms.
    west(d[0] - .5, d[0] - .13, 0, d[2] + .5, -.04, .3, 'orange', .03)
    west(d[1] + .13, d[1] + .5, 0, d[2] + .5, -.04, .3, 'orange', .03)
    west(d[0] - .5, d[1] + .5, d[2] + .13, d[2] + .55, -.04, .3, 'orange', .03)
    west(d[0], d[1], d[2] + .56, d[2] + .62, -.3, -.02, 'warm', 0)
    k.spot((X0 + .4, 3.2, -15), (X0 + 2.2, 0, -15), 0xffc48a, 26, angle=110, soft=.9, reach=6)
    # High over the stacks a gallery with lit windows: the offices of the store's own machine room.
    for a, b in ((-40, -14), (-9, 17)):
        north(a - .4, b + .4, 12.2, 12.7, -1.5, .3, 'dark', .06)
        north(a - .4, b + .4, 14.9, 15.7, -1.5, .3, 'dark', .06)
        north(a, b, 12.7, 14.9, -.6, -.5, 'cyan', 0)
        n = round((b - a) / 3.2)
        for i in range(n + 1):
            t = a + (b - a) * i / n
            north(t - .1, t + .1, 12.7, 14.9, -1.45, -.4, 'dark', .02)
        r = random.Random(int(b))
        for i in range(16):
            t = r.uniform(a + .3, b - 1.6)
            north(t, t + r.uniform(.4, 1.4), 12.7, 12.7 + r.uniform(.5, 1.5), -.8, -.65, 'black', 0)
        for i in range(n):
            t = a + (b - a) * (i + .5) / n
            if i % 2:
                north(t - .3, t + .3, 15.55, 15.62, -1.9, -1.4, 'cold', 0)


def roof(k):
    k.box((X0, TOP + .02, Z0), (X1, TOP + .3, Z1), 'dark', 0, dens=1)
    n = 15
    for i in range(n + 1):
        x = X0 + .5 + (X1 - X0 - 1) * i / n
        k.box((x - .16, 17.3, Z0), (x + .16, 17.7, Z1), 'dark', .03, dens=4)
        k.box((x - .14, 14.7, Z0), (x + .14, 15.0, Z1), 'dark', .03, dens=5)
        m = 20
        for j in range(m):
            z0, z1 = Z0 + (Z1 - Z0) * j / m, Z0 + (Z1 - Z0) * (j + 1) / m
            k.tube((x, 14.9, z0 if j % 2 else z1), (x, 17.4, z1 if j % 2 else z0), .055, 'steel', n=6, caps=False, dens=4)
    # Purlins and the runs under the roof.
    for i in range(13):
        z = Z0 + 2 + i * (Z1 - Z0 - 4) / 12
        k.box((X0, 17.72, z - .08), (X1, 17.95, z + .08), 'dark', .0, dens=2)
    for z, w, h, m in ((-52.5, 1.2, .8, 'wall'), (-23.5, 1.0, .7, 'wall'), (-38, .6, .4, 'cnavy')):
        k.box((X0, 15.6, z - w / 2), (X1, 15.6 + h, z + w / 2), m, .05, dens=4)
        for i in range(24):
            x = X0 + 2.5 + i * 5.05
            k.box((x - .05, 15.56, z - w / 2 - .04), (x + .05, 15.64 + h, z + w / 2 + .04), 'dark', 0)
    # Cold strips hung under the trusses, sparse: the floor between them stays in the dark.
    for i in range(n):
        x = X0 + .5 + (X1 - X0 - 1) * (i + .5) / n
        for j, z in enumerate((-63, -49, -35, -21)):
            if (i * 3 + j * 5) % 7 == 0:
                continue
            k.box((x - .92, 15.18, z - .17), (x + .92, 15.27, z + .17), 'cold', 0)
            k.box((x - 1.0, 15.42, z - .24), (x + 1.0, 15.5, z + .24), 'dark', .02)
            for q in (-.7, .7):
                k.box((x + q - .015, 15.27, z - .015), (x + q + .015, 17.3, z + .015), 'dark', 0)
            if (i + j) % 3 == 0:
                k.lamp((x, 12.6, z), 0xc4dcff, 46, 24)
    # Big shaded lamps: a warm field under each, a cone in the air.
    for (x, z), to, colour, power, wide in (((-30.8, -47), (-29.5, -47.5), 0xffb877, 620, 58), ((-6.7, -52.5), (-5, -49), 0xffc48e, 700, 62), ((17.4, -43.5), (18.5, -46), 0xffb877, 520, 54), ((-38.9, -26), (-38.9, -27), 0xffc48e, 460, 60)):
        k.box((x - .5, 14.0, z - .4), (x + .5, 14.55, z + .4), 'dark', .08)
        k.box((x - .36, 13.96, z - .28), (x + .36, 14.0, z + .28), 'warm', 0)
        k.tube((x, 14.55, z), (x, 14.9, z), .05, 'steel', n=8, caps=False)
        k.spot((x, 13.9, z), (to[0], 0, to[1]), colour, power, angle=wide, soft=.75, reach=19, air=.5)
    # The crane over the containers' half: two rails, a bridge, a container on its way.
    for z in (-68.2, -40.6):
        k.box((X0, 13.2, z - .22), (22.4, 13.75, z + .22), 'orange', .04, dens=6)
        k.box((X0, 13.75, z - .06), (22.4, 13.86, z + .06), 'steel', 0, dens=4)
        for i in range(9):
            x = X0 + 1.5 + i * 8.5
            k.box((x - .12, 13.75, z - .3), (x + .12, 14.72, z + .3), 'dark', .02)


def crane(k):
    x = -19
    for a in (-1.3, 1.0):
        k.box((x + a, 13.86, -68.4), (x + a + .3, 14.5, -40.4), 'orange', .04)
    for i in range(9):
        z = -67.5 + i * 3.3
        k.box((x - 1.0, 14.0, z), (x + 1.0, 14.12, z + .12), 'dark', 0)
    z = -56
    k.box((x - 1.6, 13.5, z - 1.4), (x + 1.6, 14.7, z + 1.4), 'dark', .06)
    k.box((x - 1.62, 13.7, z - 1.0), (x + 1.62, 13.9, z + 1.0), 'hazard', 0)
    k.box((x - 3.0, 12.35, z - 1.1), (x + 3.0, 12.65, z + 1.1), 'orange', .04)
    for a in (-2.6, 2.6):
        for b in (-.9, .9):
            k.tube((x + a * .5, 13.6, z + b), (x + a, 12.6, z + b), .025, 'steel', n=6, caps=False)
    y = 12.35 - H
    k.box((x - L / 2 + .13, y + .03, z - W / 2 + .14), (x + L / 2 - .13, y + H - .02, z + W / 2 - .14), 'dark', 0, dens=.6)
    end(k, '+x', x - L / 2, y, z - W / 2)
    end(k, '-x', x - L / 2, y, z - W / 2)
    side(k, '+z', x - L / 2, y, z - W / 2, x + L / 2, z + W / 2, FIRMS[3], k.r)
    side(k, '-z', x - L / 2, y, z - W / 2, x + L / 2, z + W / 2, FIRMS[0], k.r)
    k.box((x - L / 2 + .1, y - .01, z - W / 2 + .1), (x + L / 2 - .1, y + .05, z + W / 2 - .1), 'wall', .02)
    for a in (-1, 1):
        k.box((x + a * 2.9 - .06, y + .02, z - .06), (x + a * 2.9 + .06, y - .04, z + .06), 'red', 0)


# ---- where people work

def post(k):
    """A light roof over the sorting: the brightest place of the hall, seen from its every end."""
    x0, z0, x1, z1 = -2.6, -38, 10.6, -25
    y = 7.7
    for x in (x0, x1):
        k.box((x - .16, y, z0), (x + .16, y + .5, z1), 'orange', .04)
    for z in (z0, z1):
        k.box((x0, y, z - .16), (x1, y + .5, z + .16), 'orange', .04)
    for i in range(1, 4):
        x = x0 + (x1 - x0) * i / 4
        k.box((x - .1, y + .1, z0), (x + .1, y + .4, z1), 'dark', .03)
    for i in range(4):
        x = x0 + (x1 - x0) * (i + .5) / 4
        k.box((x - .3, y + .02, z0 + .9), (x + .3, y + .2, z1 - .9), 'dark', .04)
        for a, b in ((z0 + 1.3, z0 + 5.9), (z1 - 5.9, z1 - 1.3)):
            k.box((x - .065, y - .01, a), (x + .065, y + .02, b), 'cold' if i % 3 else 'warm', 0)
    for x in (x0, x1):
        for z in (z0, z1):
            k.box((x - .05, y + .5, z - .05), (x + .05, 14.8, z + .05), 'dark', 0)
            k.box((x - .1, y - .12, z - .1), (x + .1, y, z + .1), 'amber', 0)
    k.spot((3.4, y - .1, -28.4), (3.0, .9, -30.6), 0xffe2b8, 90, angle=74, soft=.8, reach=9, air=.6)
    k.spot((-.6, y - .1, -30.8), (-.6, .8, -29.2), 0xffd9a4, 60, angle=62, soft=.8, reach=9, air=.6)
    k.beam((-1.6, .1, -37, 9.6, 7.5, -26), 0xdfe9ff, .018, soft=.4, foot=.6)
    k.lamp((4, 5.5, -31.5), 0xfff0dc, 70, 15)
    k.lamp((0, 4.5, -29), 0xffe2b8, 30, 9)


def masts(k):
    for n, (x, z) in enumerate(PLAN['masts']):
        warm = 0xffa646 if n == 2 else 0xffd9a8
        k.box((x - .35, 0, z - .35), (x + .35, .55, z + .35), 'dark', .06)
        k.box((x - .36, .12, z - .36), (x + .36, .34, z + .36), 'hazard', 0)
        k.tube((x, .5, z), (x, 7.7, z), .085, 'dark', n=12, r2=.06)
        # A crossbar with four flood lamps in a row, each in its own case, all looking the same way.
        k.box((x - 1.12, 7.62, z - .05), (x + 1.12, 7.72, z + .05), 'dark', .02)
        for q in (-1, 1):
            k.tube((x, 7.1, z), (x + q * .62, 7.62, z), .022, 'dark', n=6)
        for i in range(4):
            u = x - .9 + i * .6
            k.box((u - .035, 7.44, z - .035), (u + .035, 7.63, z + .035), 'dark', 0)
            k.obox((u, 7.36, z + .02), (.46, .13, .34), 'dark', rx=.42, cut=.025)
            k.obox((u, 7.297, z + .048), (.38, .02, .26), 'amber' if n == 2 else 'flood', rx=.42, cut=0)
        k.spot((x, 7.22, z + .05), (x, 0, z + 1.6), warm, 180, angle=122, soft=.9, reach=15, air=.35)


def wheel(k, x, a, b, r=.55):
    """A tyre with a tread, a dished rim and a hub with its bolts on both sides. a, b: its faces along z."""
    m = (a + b) / 2
    k.tube((x, r, a + .03), (x, r, b - .03), r - .025, 'rubber', n=24)
    n = 16
    for i in range(n):
        for s in (-1, 1):
            t = math.tau * (i + (.5 if s > 0 else 0)) / n
            if math.cos(t) > .72:
                continue  # under the guard
            z = m + s * (b - a) * .24
            k.obox((x + math.sin(t) * (r - .012), r + math.cos(t) * (r - .012), z), (.13, .045, (b - a) * .46), 'rubber', rz=-t, cut=0)
    for f, s in ((a, -1), (b, 1)):
        k.tube((x, r, f - s * .02), (x, r, f + s * .012), .37, 'dark', n=24)
        k.tube((x, r, f + s * .010), (x, r, f + s * .016), .31, 'orange', n=24)
        k.tube((x, r, f), (x, r, f + s * .05), .13, 'steel', n=16)
        k.tube((x, r, f + s * .04), (x, r, f + s * .07), .07, 'dark', n=12)
        for i in range(8):
            t = math.tau * i / 8
            k.tube((x + math.sin(t) * .215, r + math.cos(t) * .215, f), (x + math.sin(t) * .215, r + math.cos(t) * .215, f + s * .034), .024, 'steel', n=6)


def carrier(k):
    """A straddle carrier: it walks over the containers on two rows of wheels and holds one under its belly."""
    x0, z0, x1, z1 = PLAN['carrier']
    top = 7.0
    for z, s in ((z0, 1), (z1, -1)):
        a, b = min(z, z + s * .8), max(z, z + s * .8)
        k.box((x0, .5, a + .08), (x1, 1.35, b - .08), 'orange', .08)
        k.box((x0 - .05, .62, a + .04), (x0 + .7, 1.2, b - .04), 'hazard', .03)
        k.box((x1 - .7, .62, a + .04), (x1 + .05, 1.2, b - .04), 'hazard', .03)
        for i in range(4):
            x = x0 + .75 + (x1 - x0 - 1.5) * i / 3
            wheel(k, x, a, b)
            k.box((x - .3, .75, a + .02), (x + .3, 1.42, b - .02), 'dark', .04)
        for x in (x0 + .5, x1 - 1.1):
            k.box((x, 1.3, a + .1), (x + .6, top, b - .1), 'dark', .05)
            k.box((x + .16, 1.6, a + .06), (x + .44, top - .6, b - .06), 'orange', .03)
            for y in (2.4, 3.4, 4.4, 5.4):
                k.box((x + .08, y, a + .04), (x + .52, y + .07, b - .04), 'steel', .01)
        k.box((x0 + .3, top - .5, a + .05), (x1 - .3, top + .15, b - .05), 'orange', .06)
        k.box((x0 + .9, top - .28, (b if s > 0 else a) - .06), (x1 - .9, top - .1, (b if s > 0 else a) + .02), 'cold', 0)
    for x in (x0 + .5, x1 - 1.1, (x0 + x1) / 2 - .3):
        k.box((x, top - .4, z0 + .7), (x + .6, top + .1, z1 - .7), 'dark', .05)
    # The engine and the cab on the deck, a ladder, lamps.
    k.box((x0 + 1.4, top + .1, z0 + .5), (x0 + 3.4, top + 1.3, z0 + 2.3), 'orange', .1)
    for i in range(6):
        k.box((x0 + 1.55 + i * .3, top + .3, z0 + .46), (x0 + 1.75 + i * .3, top + 1.1, z0 + .52), 'black', .01)
    k.box((x1 - 1.9, top + .1, z1 - 2.0), (x1 + .2, top + 1.95, z1 - .3), 'dark', .12)
    k.box((x1 - 1.7, top + .75, z1 - .34), (x1 - .1, top + 1.65, z1 - .27), 'cyan', 0)
    k.box((x1 + .17, top + .55, z1 - 1.85), (x1 + .23, top + 1.65, z1 - .45), 'cyan', 0)
    for x in (x0 + .2, x1 - .2):
        for z in (z0 + .4, z1 - .4):
            k.box((x - .09, top + .15, z - .09), (x + .09, top + .36, z + .09), 'amber', 0)
    # What it holds.
    cz, y = (z0 + z1) / 2, 2.5
    cx = (x0 + x1) / 2
    k.box((cx - 2.9, y + H + .1, cz - .9), (cx + 2.9, y + H + .4, cz + .9), 'hazard', .04)
    for a in (-2.2, 2.2):
        for b in (-.6, .6):
            k.tube((cx + a, y + H + .3, cz + b), (cx + a, top - .3, cz + b), .03, 'steel', n=6, caps=False)
    k.box((cx - L / 2 + .13, y + .03, cz - W / 2 + .14), (cx + L / 2 - .13, y + H - .02, cz + W / 2 - .14), 'dark', 0, dens=.6)
    end(k, '+x', cx - L / 2, y, cz - W / 2)
    end(k, '-x', cx - L / 2, y, cz - W / 2)
    side(k, '+z', cx - L / 2, y, cz - W / 2, cx + L / 2, cz + W / 2, FIRMS[4], k.r)
    side(k, '-z', cx - L / 2, y, cz - W / 2, cx + L / 2, cz + W / 2, FIRMS[4], k.r)
    k.spot((x1 - .4, top - .5, cz), (x1 + 4.5, 0, cz), 0xfff0d6, 130, angle=70, soft=.8, reach=14)
    k.spot((x0 + .4, top - .5, cz), (x0 - 4.5, 0, cz), 0xfff0d6, 90, angle=70, soft=.8, reach=14)


def main():
    k = Dress('depot', 41, [], PAINT, glow={'cyan': 5})
    walk = grid(B, 5, (1.65,)) + [(-48, 6.1, z) for z in (-34, -30, -26)] + [(-46.2, 6.0, -38)]
    k.room('hall', 9, sun=1, eyes=walk)
    floor(k)
    walls(k)
    k.dens = 10
    for s in PLAN['stacks']:
        stack(k, s, both=s['id'] not in ('stack_a', 'stack_b'))
    post(k)
    masts(k)
    carrier(k)
    body = [[*s['at'], s['at'][0] + (len(s['levels']) * PITCH if s['ends'][1] == 'z' else L), s['at'][1] + (L if s['ends'][1] == 'z' else len(s['levels']) * PITCH)] for s in PLAN['stacks']]
    body += [[x, PLAN['rack']['z'][0], x + PLAN['rack']['w'], PLAN['rack']['z'][1]] for x in PLAN['racks']]
    for x, y, z in grid(B, 3.6, (1.15,), .8) + grid(B, 9, (5.2, 9.5), 2):
        if not any(q[0] - .05 < x < q[2] + .05 and q[1] - .05 < z < q[3] + .05 for q in body):
            k.probe((x, y, z))
    k.room('racks', 6.5, sun=0, eyes=walk)
    racks(k)
    k.room('roof', 5, sun=0, eyes=grid(B, 8, (1.65,)))
    roof(k)
    crane(k)
    k.cull()
    if MODE == 'cull':
        return print(len(k.prims), 'parts are seen')
    k.pack(2048, 2048)
    k.bake([], samples={'grey': 48, 'draft': 256}.get(MODE, 1200), sky=(0, 0, 0), sun=0, sun_color=(1, 1, 1))
    k.write(HERE)


main()
