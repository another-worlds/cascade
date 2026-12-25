"""The mine «Рудный-7» as a territory: what was built when and why, what runs in it, one machine cut open, and the place at seven in the evening.

    blender -b --factory-startup -P rudny.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: stages, flow, shaft (drawings), meso, dock (pictures). Walls, docks, tanks and the crater stand by the data of the game (mvp-places.json,
mvp-region-places.json, apps/mvp/models/post.json). The game's x goes east and its z south; here x is east, y is north, z up, metres.

Stages of the place itself. 1 the vein: people dug where the ore came to light. 2 the shaft: the war wanted titanium, the vein went down. 3 the road:
the «Обоз» is too long for the yard, so the docks stand outside. 4 the siege: walls, shields, eyes. 5 is what the place has not got.

Counted: a skip that goes up at 9 metres in a second flies 4 metres on after the drum stops on a planet, and 25 on the Moon, because a rope can only pull.
That is why the headframe is 54 metres high: 27 of them, from the place where the ore is tipped to the last beam, are kept empty. 1 500 tonnes in a day are 53 crates in an hour that somebody carries over the thirty metres without a belt.
"""
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body  # noqa: E402
import borrow  # noqa: E402
import far  # noqa: E402
import fittings as fit  # noqa: E402
import ox  # noqa: E402
import parts as K  # noqa: E402
import people as men  # noqa: E402
import soil  # noqa: E402
import train as T  # noqa: E402
from parts import box, cut, hose, lightbar, loft, move, prism, put, shell, slab, spin, text, tube  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, FOLDER, VIEW = ARG[0], ARG[1], ARG[2]
FAST = '--fast' in ARG
DRAWN = VIEW in ('stages', 'flow', 'shaft')
G_ = borrow.post(OUT, FOLDER)
K.INK[0] = os.path.join(FOLDER, 'ink')
body.FILE[0] = os.path.join(FOLDER, 'body.npz') if os.path.exists(os.path.join(FOLDER, 'body.npz')) else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
R = random.Random(7)
E4 = Matrix.Identity(4)
wall, stage = T.wall, T.stage
K.SURF.update({'rock': ('#6f6a64' if DRAWN else '#6b6b6a', .95, 0, 0, 0), 'vein_fe': ('#6e3520', .88, .05, 0, 0) if not DRAWN else ('#8f4526', .85, .05, 0, 0), 'vein_ti': ('#5a5e64', .50, .45, 0, 0) if not DRAWN else ('#7f8aa0', .55, .35, 0, 0), 'vein_cu': ('#2c4a3e', .88, .05, 0, 0) if not DRAWN else ('#3f8f72', .80, .05, 0, 0),
               'cast': ('#5b5c5d', .88, 0, 0, 0), 'cell': ('#16263f', .18, .3, 0, 0), 'rope': ('#a4a9ae', .30, .9, 0, 0), 'net': ('#3a3f44', .6, .4, 0, 0)})
ORE = {'fe': 'vein_fe', 'ti': 'vein_ti', 'cu': 'vein_cu'}
K.DETAIL[0] = 1                       # from thirty metres and more; what stands before the eye is built with 2


def P(x, z, h=0.0):
    """A point of the game in the scene."""
    return Vector((x, -z, h))


def gs(m, x0, x1, z0, z1, h0, h1, c=.05):
    slab(m, x0, x1, -z1, -z0, h0, h1, E4, c)


def at(x, z, h=0.0, a=0.0):
    return move(x, -z, h) @ spin(a)


south = lambda x, z, h: wall((x, -z, h), (0, -1, 0))
east = lambda x, z, h: wall((x, -z, h), (1, 0, 0))


# ---- how this place builds: posts and ropes, cast blocks, tubes. No clad walls: each thing shows what it holds.

def lattice(a, b, w0, w1, n, m='ochre', brace='slate', r=.16, every=True):
    """A tower or a boom of four posts from a to b, half as wide as w0 at its foot and w1 at its end."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    u = d.orthogonal().normalized() if abs(d.z) < .9 else Vector((1, 0, 0))
    u = (u - d * u.dot(d)).normalized()
    if abs(d.z) < .9:
        u = d.cross(Vector((0, 0, 1))).normalized()
    v = d.cross(u)
    ring = lambda t: [a.lerp(b, t) + (u * s + v * q) * (w0 + (w1 - w0) * t) for s, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in range(4):
        tube(m, ring(0)[k], ring(1)[k], r, None, 8, r * .8)
    for i in range(n):
        p, q = ring(i / n), ring((i + 1) / n)
        for k in range(4):
            j = (k + 1) % 4
            tube(brace, q[k], q[j], r * .55, None, 6)
            tube(brace, p[k] if (i + k) % 2 else p[j], q[j] if (i + k) % 2 else q[k], r * .45, None, 6)
            if every:
                box('dark', (r * 3, r * 3, r * 3), move(*q[k]), r * .5)


def blocks(x0, x1, z0, z1, h, side='swen', course=.95, m='cast', thick=.8):
    """A wall of cast blocks, one course over the other: they stop what falls and what is shot."""
    for i in range(int(round(h / course))):
        a, b = i * course + .015, (i + 1) * course - .015
        for s in side:
            L = (x1 - x0) if s in 'sn' else (z1 - z0)
            n = max(1, round(L / 2.3))
            off = .5 if i % 2 else 0
            for k in range(n + (1 if off else 0)):
                u0, u1 = max(0, (k - off) * L / n) + .015, min(L, (k + 1 - off) * L / n) - .015
                if u1 - u0 < .1:
                    continue
                e = R.uniform(-.03, .03)
                if s in 'sn':
                    z = z1 - thick if s == 's' else z0
                    gs(m, x0 + u0, x0 + u1, z + e, z + thick + e, a, b, .07)
                else:
                    x = x1 - thick if s == 'e' else x0
                    gs(m, x + e, x + thick + e, z0 + u0, z0 + u1, a, b, .07)


def lumps(c, wide, n, kind='fe', lo=.10, hi=.42, up=.3):
    """Loose ore."""
    for _ in range(n):
        s = min(hi, lo / max(.05, R.random()) ** .5)
        x, y = c[0] + R.gauss(0, wide[0]), c[1] + R.gauss(0, wide[1])
        box(ORE[kind], (s, s * R.uniform(.7, 1.2), s * R.uniform(.6, 1.0)), move(x, y, c[2] + R.uniform(0, up)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(0, 3), 'X'), s * .25)


def orebin(F, kind='fe', full=1.0):
    """The ore goes in open bins of the standard, 1.16 by 1.16; one sees what is in it by its colour."""
    w = 1.16
    slab('dark', -w / 2 + .05, w / 2 - .05, -w / 2 + .05, w / 2 - .05, .10, .20, F, .02)
    for n, o in (((0, -1, 0), (0, -w / 2 + .05, .60)), ((0, 1, 0), (0, w / 2 - .05, .60)), ((1, 0, 0), (w / 2 - .05, 0, .60)), ((-1, 0, 0), (-w / 2 + .05, 0, .60))):
        G = F @ wall(o, n)
        slab('grey', -.50, .50, -.42, .42, -.03, .02, G, .01)
        for x in (-.28, 0, .28):
            slab('slate', x - .035, x + .035, -.42, .42, .02, .06, G, .01)
        slab('ochre', -.50, .50, .40, .50, -.03, .06, G, .015)
    for x in (-1, 1):
        for y in (-1, 1):
            slab('slate', x * .52 - .06, x * .52 + .06, y * .52 - .06, y * .52 + .06, 0, 1.14, F, .02)
    n = 9
    V = [(-.50 + i / (n - 1), -.50 + j / (n - 1), .70 + full * (.30 + .24 * (1 - max(abs(2 * i / (n - 1) - 1), abs(2 * j / (n - 1) - 1)) ** 2) + R.uniform(-.05, .05))) for j in range(n) for i in range(n)]
    put(ORE[kind], V, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)], F)
    for _ in range(9):
        s = R.uniform(.12, .26)
        box(ORE[kind], (s, s * .8, s * .7), F @ move(R.uniform(-.34, .34), R.uniform(-.34, .34), .92 + .22 * full) @ spin(R.uniform(0, 3)) @ spin(R.uniform(0, 1), 'X'), s * .25)


# ---- 2. the shaft

SHAFT = (8.0, -48.0)                   # x, z of the game
WHEEL = (10.5, 50.4)                   # the sheaves: x and height; their left edge is over the shaft
DUMP = 16.0


def headframe(cage=0.0, skip=None):
    """Four posts, two stays that lean to the drum. Between the skip that is tipped and the last beam there are 27 empty metres."""
    x, z = SHAFT
    y = -z
    stage(2)
    lattice((x, y, 0), (x, y, 46.5), 5.4, 3.3, 9, 'ochre', 'slate', .30)
    for s in (-1, 1):                  # the stays take the pull of the ropes
        a, b = Vector((25.5, y + s * 5.2, 0)), Vector((x + 3.2, y + s * 2.6, 46.8))
        tube('ochre', a, b, .42, None, 10, .30)
        for i in range(1, 7):
            p = a.lerp(b, i / 7)
            tube('slate', p, (x + 5.4 - 2.1 * p.z / 46.5, p.y, p.z), .10, None, 6)
        gs('cast', a.x - 1.2, a.x + 1.2, -a.y - 1.2, -a.y + 1.2, -.2, .7, .1)
    for i in range(1, 7):
        t = i / 7
        tube('slate', (25.5 + (x + 3.2 - 25.5) * t, y - 5.2 + 2.6 * t, 46.8 * t), (25.5 + (x + 3.2 - 25.5) * t, y + 5.2 - 2.6 * t, 46.8 * t), .10, None, 6)
    slab('dark', x - 4.4, x + 6.2, y - 4.2, y + 4.2, 46.5, 47.0, E4, .06)
    for a, b in (((-4.3, -4.1), (6.1, -4.1)), ((-4.3, 4.1), (6.1, 4.1)), ((-4.3, -4.1), (-4.3, 4.1)), ((6.1, -4.1), (6.1, 4.1))):
        for h in (.55, 1.1):
            tube('ochre', (x + a[0], y + a[1], 47 + h), (x + b[0], y + b[1], 47 + h), .05, None, 6)
    wx, wz = WHEEL
    for q in (-1.1, 1.1):              # the two sheaves, five metres each
        n = 36
        ring = lambda r, d: [(wx + r * math.cos(i * math.tau / n), y + q + d, wz + r * math.sin(i * math.tau / n)) for i in range(n)]
        loft('slate', [ring(2.62, -.16), ring(2.50, -.05), ring(2.50, .05), ring(2.62, .16), ring(2.30, .16), ring(2.24, .05), ring(2.24, -.05), ring(2.30, -.16), ring(2.62, -.16)], smooth=True)
        for i in range(8):
            t = i * math.tau / 8
            tube('ochre', (wx, y + q, wz), (wx + 2.28 * math.cos(t), y + q, wz + 2.28 * math.sin(t)), .085, None, 6)
        tube('dark', (wx, y + q - .55, wz), (wx, y + q + .55, wz), .34, None, 12)
        for s in (-1, 1):
            for e in (-1.5, 1.5):
                tube('slate', (wx + e, y + q + s * .5, 47), (wx, y + q + s * .5, wz), .12, None, 6)
        e = Vector((29.0, y + q * 2.0, 8.0))       # to the drum
        d = Vector((e.x - wx, 0, e.z - wz)).normalized()
        tube('rope', Vector((wx, y + q, wz)) + Vector((-d.z, 0, d.x)) * 2.5, e, .055, None, 6)
        low = (cage if q > 0 else (skip if skip is not None else -40))
        tube('rope', (x, y + q, wz), (x, y + q, low + 3.3), .055, None, 6)
    for q in (-2.05, -.15, .15, 2.05):  # guides, and the teeth that hold a cage which has flown too high
        for s in (-1, 1):
            slab('steel', x + s * .95 - .07, x + s * .95 + .07, y + q - .06, y + q + .06, 0 if VIEW != 'shaft' else -46, 45.6, E4, .02)
        for h in np.arange(19.5, 45, 1.5):
            for s in (-1, 1):
                prism('ochre', [(0, 0), (.30, .34), (0, .40)], -.09, .09, move(x + s * 1.02, y + q, h) @ spin(math.pi / 2, 'X') @ (E4 if s > 0 else spin(math.pi, 'Y')))
    slab('red_paint', x - 1.7, x + 1.7, y - 2.4, y + 2.4, 45.2, 45.8, E4, .06)       # the last beam
    for h in (16, 25, 34, 43):
        w = 5.4 - 2.1 * h / 46.5 + .3
        slab('metal', x - w, x + w, y - w, y - w + 1.1, h, h + .10, E4, .02)
        tube('ochre', (x - w, y - w, h + 1.1), (x + w, y - w, h + 1.1), .05, None, 6)
        lightbar(wall((x, y - w - .02, h - .25), (0, -1, 0)), 3.0, .16, 'cold', .03)
    for i in range(7):                  # a rule on the post: how far the cage has overrun, read from the yard
        h = 18 + i * 4.5
        w = 5.4 - 2.1 * h / 46.5
        slab('white' if i % 2 else 'red_paint', x - w - .36, x - w + .36, y - w - .36, y - w + .36, h, h + 2.2, E4, .04)
    # The ladder in its hoops.
    for s in (-.28, .28):
        tube('steel', (x + 5.5 + s, y - 5.7, 0), (x + 3.4 + s, y - 3.6, 46.5), .035, None, 6)
    for i in range(22):
        t = i / 22
        c = Vector((x + 5.5 - 2.1 * t, y - 5.7 + 2.1 * t, 46.5 * t))
        slab('steel', c.x - .42, c.x + .42, c.y - .75, c.y - .70, c.z, c.z + .06, E4, 0)
    # What the mouth is walled with: the ore falls off the skip, so it is cast blocks, not a skin.
    if VIEW != 'shaft':
        blocks(x - 6, x + 6, z - 6, z + 6, 5.7, 'wen', 1.14)
        for a, b in ((x - 6, x - 3.2), (x + 3.2, x + 6)):
            blocks(a, b, z + 5.2, z + 6, 5.7, 's', 1.14)
    slab('dark', x - 6.2, x + 6.2, y - 6.2, y - 5.0, 5.7, 6.5, E4, .1)
    for s in (-1, 1):
        slab('ochre', x + s * 3.05 - .18, x + s * 3.05 + .18, y - 6.12, y - 5.2, 0, 5.7, E4, .05)
    lightbar(wall((x, y - 6.24, 6.1), (0, -1, 0)), 4.6, .34, 'amber', .04)                       # people are below: do not cut the current
    K.LIGHTS.append(('AREA', move(x, y - 2.0, 5.2), 700, (1, .78, .52), 3.0))
    cage_(move(x, y + 1.1, cage))
    if skip is not None:
        skip_(move(x, y - 1.1, skip))
    if VIEW != 'shaft':
        stage(2)
        lumps((x + 3.5, y - 7.6, .02), (3.2, 1.0), 150)
        lumps((x - 6.6, y - 2, .02), (1.0, 3.0), 90)


def cage_(F):
    """Two decks, a mesh of bars, one gate; the notches of the shifts are cut into its post."""
    stage(2)
    for h in (0, 2.9):
        slab('dark', -.90, .90, -.85, .85, h, h + .12, F, .03)
    for x in (-.86, .86):
        for y in (-.80, .80):
            slab('ochre', x - .06, x + .06, y - .06, y + .06, 0, 3.0, F, .015)
    for i in range(7):
        x = -.75 + i * .25
        tube('steel', (x, .80, .1), (x, .80, 2.9), .02, F, 6)
    for y in (-.4, 0, .4):
        for x in (-.86, .86):
            tube('steel', (x, y, .1), (x, y, 1.3), .02, F, 6)
    for h in (.65, 1.3):
        for x in (-.86, .86):
            tube('steel', (x, -.8, h), (x, .8, h), .025, F, 6)
    lightbar(F @ wall((0, 0, 2.86), (0, 0, -1), (0, 1, 0)), .9, .10, 'warm', .02)
    for s in (-1, 1):
        tube('slate', (s * .8, 0, 3.0), (0, 0, 3.5), .05, F, 6)


def skip_(F, full=True):
    prism('slate', [(-.75, .3), (.45, 0), (.75, .4), (.75, 2.6), (-.75, 2.6)], -.75, .75, F @ spin(math.pi / 2, 'X'))
    for h in (.9, 1.9):
        slab('ochre', -.80, .80, -.80, .80, h, h + .14, F, .03)
    for s in (-1, 1):
        tube('slate', (s * .7, 0, 2.6), (0, 0, 3.4), .05, F, 6)
    if full:
        c = F @ Vector((0, 0, 2.5))
        lumps((c.x, c.y, c.z), (.26, .26), 26, 'ti', .14, .4, .25)


def hoist():
    """The drum of the hoist: a roof on ribs over two reels. The man at the lever sees the headframe through the slot of the ropes."""
    stage(2)
    x0, x1, y0, y1, H = 20.0, 40.0, 40.0, 58.0, 13.6
    opened = VIEW in ('shaft', 'flow', 'stages')
    arc = lambda x, k=1.0: [(x, (y0 + y1) / 2 - 8.6 * k * math.cos(math.pi * i / 16), 1.2 + (H - 1.6) * k * math.sin(math.pi * i / 16) ** .80) for i in range(17)]
    blocks(x0, x1, -y1, -y0, 1.9, 'swen', .95)
    ribs = [x0 + .6 + i * 3.13 for i in range(7)]
    for i, x in enumerate(ribs):
        for a, b in zip(arc(x), arc(x)[1:]):
            tube('ochre' if i in (0, 6) else 'slate', a, b, .30, None, 8)
    for a, b in zip(ribs, ribs[1:]):
        if opened and VIEW == 'shaft':
            break
        L = [arc(a + .22, .97), arc(b - .22, .97)]
        for k in range(16):
            if (k < 7 and opened) or (k in (2, 3) and a > 21):         # a band of glass on the side of the yard
                continue
            m = 'white' if k > 2 else 'grey'
            q = [Vector(L[0][k]), Vector(L[1][k]), Vector(L[1][k + 1]), Vector(L[0][k + 1])]
            c = sum(q, Vector()) / 4
            put(m, [tuple(c + (p - c) * .97) for p in q], [(0, 1, 2, 3)[::-1]])
        for k in ((2, 3) if not opened else ()):
            q = [Vector(L[0][k]), Vector(L[1][k]), Vector(L[1][k + 1]), Vector(L[0][k + 1])]
            put('pane', [tuple(p) for p in q], [(3, 2, 1, 0)])
    for x in (x0 + 1, x0 + 11):
        tube('slate', (x, y0 + .7, 7.6), (x + 8, y0 + .7, 7.6), .10, None, 6)
    for q in (-2.2, 2.2):               # the reels
        c = (29.0, 48 + q, 5.4)
        n = 40
        ring = lambda r, d: [(c[0] + r * math.cos(i * math.tau / n), c[1] + d, c[2] + r * math.sin(i * math.tau / n)) for i in range(n)]
        loft('rope', [ring(2.35, -1.3 + k * .13) if k % 2 else ring(2.44, -1.3 + k * .13) for k in range(21)], smooth=True)
        for d in (-1.5, 1.5):
            loft('ochre', [ring(3.1, d - .10), ring(3.1, d + .10), ring(.4, d + .10), ring(.4, d - .10), ring(3.1, d - .10)])
            for i in range(6):
                t = i * math.tau / 6
                tube('slate', (c[0] + .5 * math.cos(t), c[1] + d * 1.08, c[2] + .5 * math.sin(t)), (c[0] + 2.9 * math.cos(t), c[1] + d * 1.08, c[2] + 2.9 * math.sin(t)), .12, None, 6)
    tube('steel', (29, 42.6, 5.4), (29, 53.6, 5.4), .36, None, 14)
    for y in (43.2, 48, 52.8):
        prism('cast', [(-1.5, 0), (1.5, 0), (.7, 5.0), (-.7, 5.0)], y - .4, y + .4, move(29, 0, 0) @ spin(math.pi / 2, 'X') @ spin(math.pi, 'Y') @ move(0, 0, 0))
    tube('slate', (29, 54.2, 5.4), (29, 56.4, 5.4), 1.7, None, 24)              # the motor
    slab('dark', 23.0, 25.2, 42.0, 45.4, 0, 1.1, E4, .06)                        # his place
    box('cyan', (.05, 1.6, .5), move(23.1, 43.7, 1.5) @ spin(.35, 'Y'), .01)
    K.LIGHTS.append(('AREA', move(31, 47, 11.2), 2600, (1, .80, .54), 6.0))


def tubeway(a, b, wide=3.2, high=3.4, net=True):
    """A gallery for ore: ribs round a closed trough, windows for the lamps, a net below it that has caught something."""
    a, b = Vector(a), Vector(b)
    d = b - a
    L = d.length
    F = Matrix.Translation(a) @ wall((0, 0, 0), d.normalized().cross(Vector((0, 0, 1))) * -1, (0, 0, 1))      # x along it, y up, z aside
    F = Matrix.Translation(a) @ Matrix(((d.x / L, -d.y / L, 0, 0), (d.y / L, d.x / L, 0, 0), (d.z / L, 0, 1, 0), (0, 0, 0, 1)))
    w, h = wide / 2, high
    n = max(2, round(L / 3.0))
    prof = [(-w * .72, .35), (w * .72, .35), (w, 1.0), (w, h - .9), (w * .55, h - .15), (-w * .55, h - .15), (-w, h - .9), (-w, 1.0)]
    for i in range(n):
        x0, x1 = L * i / n + .12, L * (i + 1) / n - .12
        ring = lambda x, k=1.0: [tuple(F @ Vector((x, u * k, h / 2 + (v - h / 2) * k))) for u, v in prof]
        loft('white' if i % 5 else 'grey', [ring(x0), ring(x1)], caps=True)
        for s in (-1, 1):
            if i % 2:
                G = F @ wall(((x0 + x1) / 2, s * (w + .01), h * .52), (0, s, 0))
                prism('inside', cut(1.1, .30, .08), .0, .03, G)
    for i in range(n + 1):
        x = L * i / n
        ring = lambda x, k: [tuple(F @ Vector((x, u * k, h / 2 + (v - h / 2) * k))) for u, v in prof]
        loft('slate', [ring(x - .10, 1.0), ring(x - .10, 1.10), ring(x + .10, 1.10), ring(x + .10, 1.0)][::-1])
        if net and i < n:
            for s in (-1, 1):
                tube('net', F @ Vector((x, s * w, .3)), F @ Vector((x, s * w * .8, -.75)), .03, None, 5)
            for k in range(5):
                y = (-1 + k / 2) * w * .8
                sag = lambda t: -.75 - .30 * (1 - (2 * t - 1) ** 2) * (1 - (y / w) ** 2)
                hose('net', [F @ Vector((x + t * L / n, y, sag(t))) for t in (0, .33, .66, 1)], .018, None, 4, 2)
            for k in range(3):
                X = x + L / n * (k + .5) / 3
                hose('net', [F @ Vector((X, -w * .8, -.85)), F @ Vector((X, 0, -1.02)), F @ Vector((X, w * .8, -.85))], .018, None, 4, 3)
            if R.random() < .55:
                s = R.uniform(.25, .5)
                box(ORE['fe'], (s, s * .8, s * .7), F @ move(x + L / n * .5, R.uniform(-.5, .5), -.80) @ spin(R.uniform(0, 3)), s * .2)


def galleries():
    stage(2)
    tubeway((2.6, 48, 14), (-24.6, 48, 14))
    tubeway((-23, 49.6, 14), (-23, -7, 14))
    for z in (-36.3, -26.3):
        lattice((-23, -z, 0), (-23, -z, 14), 1.5, 1.2, 4, 'slate', 'slate', .13)
    slab('ochre', 1.6, 4.2, 46.2, 49.8, 13.6, 18.2, E4, .12)                     # where the skip is tipped


def bins():
    """Four hoppers on legs over the crusher. In the war a «Вол» backed under their spouts, and its height is still seen on the legs."""
    stage(2)
    x0, x1, z0, z1, H = -28.0, -17.0, 6.0, 34.0, 13.0
    cx = -22.6
    blocks(x0 + .4, cx + 1.2, z0 + .4, z1 - .4, 3.8, 'swen', .95)
    for i in range(4):
        y = -(z0 + 7 * i + 3.5)
        n = 28
        ring = lambda r, h: [(cx + r * math.cos(k * math.tau / n), y + r * math.sin(k * math.tau / n), h) for k in range(n)]
        loft('grey' if i % 2 else 'white', [ring(.9, 4.1), ring(3.05, 7.2), ring(3.05, 12.4), ring(2.7, 12.9), ring(.01, 13.0)], smooth=False)
        for h in (7.2, 8.9, 10.6, 12.3):
            loft('slate', [ring(3.06, h - .10), ring(3.24, h - .10), ring(3.24, h + .10), ring(3.06, h + .10)])
        for k in range(12):
            t = k * math.tau / 12
            tube('slate', (cx + 3.12 * math.cos(t), y + 3.12 * math.sin(t), 7.2), (cx + 3.12 * math.cos(t), y + 3.12 * math.sin(t), 12.3), .07, None, 5)
        for s in (-1, 1):
            for q in (-1, 1):
                tube('ochre', (cx + s * 3.3, y + q * 2.7, 0), (cx + s * 2.6, y + q * 2.1, 7.4), .26, None, 8)
        tube('slate', (cx + 3.3, y - 2.7, 3.0), (cx + 3.0, y + 2.7, 3.0), .10, None, 6)
        # The spout over the yard, where trucks stood before the docks were built: three are welded shut.
        p, q = Vector((cx + 1.4, y, 5.6)), Vector((cx + 4.6, y, 3.9))
        prism('slate', [(-.75, -.45), (.75, -.45), (.75, .45), (-.75, .45)], 0, (q - p).length, K.T(p) @ (q - p).to_track_quat('Z', 'Y').to_matrix().to_4x4())
        stage(3)
        shell(wall(tuple(q + Vector((.06, 0, -.03))), (q - p), (0, 0, 1)), cut(1.7, 1.15, .2), .10, 'ochre', .03)
        stage(2)
        lightbar(wall((cx + 3.27, y + 1.5, 9.6), (1, .45, 0)), .14, 2.6, 'warm' if i != 2 else 'cold', .02)
    slab('metal', cx + 2.2, x1 + .2, -z1, -z0, 7.3, 7.42, E4, .02)
    for h in (.55, 1.1):
        tube('ochre', (x1 + .15, -z1, 7.42 + h), (x1 + .15, -z0, 7.42 + h), .045, None, 6)
    for i in range(15):
        y = -z0 - 2 * i
        tube('ochre', (x1 + .15, y, 7.42), (x1 + .15, y, 8.55), .035, None, 6)
    tube('slate', (cx, -z0 - 1, 5.0), (cx, -z1 + 1, 5.0), .55, None, 14)
    lumps((x1 + 1.0, -20, .02), (1.0, 6.0), 130, 'fe')
    # The crusher takes the front of the block: a jaw one can look into, a barrel of broken teeth by it.
    slab('dark', cx + 1.2, x1 - .6, -25.6, -14.4, 0, 2.9, E4, .12)
    for i in range(9):
        prism('steel', [(0, 0), (.55, .55), (0, 1.1)], -.42, .42, wall((x1 - .6, -15.2 - i * 1.15, .9), (1, 0, 0), (0, 1, 0)) @ spin(math.pi / 2) @ spin(math.pi / 2, 'X') @ move(0, 0, 0))
    stage(4)
    tube('rust', (x1 + 1.4, -27.6, 0), (x1 + 1.4, -27.6, .95), .34, None, 18)
    for _ in range(10):
        prism('steel', [(0, 0), (.16, .16), (0, .32)], -.06, .06, move(x1 + 1.4 + R.uniform(-.2, .2), -27.6 + R.uniform(-.2, .2), .95) @ spin(R.uniform(0, 6)) @ spin(R.uniform(0, 2), 'X'))


def cells(x0, x1, z0, z1, H, n, count=4):
    """The standard of the war: cells side by side, whole rooms brought by one truck each."""
    w = (x1 - x0) / n
    for i in range(n):
        F = move(x0 + w * (i + .5), -z1, 0)
        G_['module'](F, z1 - z0, w / 2 - .12, H, .55, count, ('white', 'army', 'ochre'))


def house():
    """The command module, the store, the current: standard cells. Over them a post with windows on four sides."""
    stage(2)
    cells(-10, 10, -25, -7.7, 5.2, 5)
    cells(14, 27, -25, -8, 5.8, 3)
    cells(-27, -14, -23, -10, 5.8, 3, 3)
    x0, x1, y0, y1, h0, h1 = -7, 5, 12, 23, 5.2, 9.6
    slab('dark', x0, x1, y0, y1, h0, h0 + .5, E4, .1)
    ring = lambda e, h: [(x0 + e, y0 + e, h), (x1 - e, y0 + e, h), (x1 - e, y1 - e, h), (x0 + e, y1 - e, h)]
    loft('white', [ring(.1, h0 + .5), ring(.1, h0 + 1.5)])
    loft('inside', [ring(.45, h0 + 1.5), ring(-.05, h0 + 3.1)])
    loft('white', [ring(-.35, h0 + 3.1), ring(-.35, h0 + 3.6), ring(.9, h0 + 4.4), ring(5, h0 + 4.4)])
    for n, a, b in (((0, -1, 0), (x0, y0), (x1, y0)), ((1, 0, 0), (x1, y0), (x1, y1)), ((0, 1, 0), (x1, y1), (x0, y1)), ((-1, 0, 0), (x0, y1), (x0, y0))):
        a, b, n = Vector((*a, 0)), Vector((*b, 0)), Vector(n)
        for i in range(8):
            p = a.lerp(b, i / 7)
            tube('slate', p - n * .40 + Vector((0, 0, h0 + 1.45)), p + n * .12 + Vector((0, 0, h0 + 3.15)), .10, None, 6)
    # The door on the yard, its light, a rail for whoever comes running.
    stage(2)
    gs('dark', -1.9, 1.9, -8.6, -7.1, 0, 3.4, .12)
    gs('black', -1.2, 1.2, -7.4, -7.06, .05, 2.6, 0)
    prism('inside', cut(1.9, 2.2, .2), 0, .03, south(0, -7.05, 1.35))
    for s in (-1, 1):
        gs('ochre', s * 1.5 - .22, s * 1.5 + .22, -7.5, -6.95, 0, 3.2, .05)
    gs('ochre', -3.4, 3.4, -7.6, -5.0, 3.35, 3.6, .06)
    for s in (-1, 1):
        tube('slate', (s * 3.1, 5.2, 3.4), (s * 3.1, 7.4, 5.0), .06, None, 6)
    lightbar(wall((0, 5.9, 3.33), (0, 0, -1), (0, 1, 0)), 3.6, .24, 'warm', .02)
    K.LIGHTS.append(('AREA', move(0, 5.9, 3.2), 420, (1, .82, .60), 2.2))
    for x, y, h in ((-5, 20, 5), (3.4, 21, 7), (-1, 14, 3.4)):
        lattice((x, y, h1), (x, y, h1 + h), .35, .2, 5, 'slate', 'slate', .05, False)
        loft('white', [[(x + r * math.cos(k * math.tau / 20), y - .5 - d, h1 + h * .8 + r * math.sin(k * math.tau / 20)) for k in range(20)] for r, d in ((.05, 0), (.5, .10), (.9, .36))])
    stage(3)          # the heat of the place goes to the sky: plates on edge, north of the store
    for x in (32.7, 38.7):
        for i in range(3):
            a = 9.6 + i * 8.2
            slab('bronze2', x - .12, x + .12, a, a + 7.6, 2.2, 18.2, E4, .05)
            for k in range(7):
                slab('dark', x - .22, x + .22, a + .1, a + 7.5, 3.2 + k * 2.2, 3.4 + k * 2.2, E4, .02)
        for i in range(4):
            slab('slate', x - .5, x + .5, 9.0 + i * 8.2, 9.5 + i * 8.2, 0, 19, E4, .08)
    stage(2)
    for x in (12, -12):
        for h, r, m in ((.7, .40, 'bronze2'), (1.7, .34, 'steel'), (2.7, .40, 'white'), (4.4, 1.1, 'grey')):
            tube(m, (x - 2.2, 13.2, h), (x + 2.2, 13.2, h), r, None, 16)


def tanks():
    stage(2)
    for x, z, h in ((-41, 12, 20), (-41, 31, 20), (-41, 50, 16)):
        n = 40
        ring = lambda r, q: [(x + r * math.cos(k * math.tau / n), -z + r * math.sin(k * math.tau / n), q) for k in range(n)]
        loft('white', [ring(8, 0), ring(8, h - 3), ring(6.8, h - 1.2), ring(3.5, h - .2), ring(.01, h)], smooth=True)
        for t in (.02, .28, .54, .80):
            loft('slate', [ring(8.02, h * t), ring(8.32, h * t), ring(8.32, h * t + .5), ring(8.02, h * t + .5)])
        for s in (-.3, .3):
            tube('steel', (x + 8.45, -z + s, 0), (x + 8.45, -z + s, h - 2.5), .05, None, 6)
        for k in range(int(h)):
            slab('steel', x + 8.40, x + 8.48, -z - .3, -z + .3, k * .9, k * .9 + .05, E4, 0)
        slab('ochre', x + 8.3, x + 8.5, -z + 1.2, -z + 1.5, h * .45, h * .8, E4, .04)
    stage(3)
    for z in (0, 20):                    # gas for the drills under pressure: the round thing stands on a ring of legs
        n, m = 20, 11
        ring = lambda j, r=8.0: [(49 + r * math.sin(math.pi * j / m) * math.cos((k + .5 * (j % 2)) * math.tau / n), -z + r * math.sin(math.pi * j / m) * math.sin((k + .5 * (j % 2)) * math.tau / n), 10 + r * math.cos(math.pi * j / m)) for k in range(n)]
        V = [v for j in range(m + 1) for v in ring(j)]
        F = []
        for j in range(m):
            for k in range(n):
                a, b, c, d = j * n + k, j * n + (k + 1) % n, (j + 1) * n + k, (j + 1) * n + (k + 1) % n
                F += [(a, c, d), (a, d, b)] if j % 2 else [(a, c, b), (b, c, d)]
        put('white', V, F)
        loft('ochre', [[(49 + r * math.cos(k * math.tau / 40), -z + r * math.sin(k * math.tau / 40), h) for k in range(40)] for r, h in ((8.0, 9.6), (8.5, 9.6), (8.5, 10.3), (8.0, 10.3))])
        for k in range(8):
            t = math.tau * (k + .5) / 8
            tube('slate', (49 + 8.8 * math.cos(t), -z + 8.8 * math.sin(t), 0), (49 + 8.1 * math.cos(t), -z + 8.1 * math.sin(t), 10), .30, None, 8)
            t2 = math.tau * (k + 1.5) / 8
            tube('slate', (49 + 8.7 * math.cos(t), -z + 8.7 * math.sin(t), 1), (49 + 8.2 * math.cos(t2), -z + 8.2 * math.sin(t2), 8.8), .11, None, 6)


def heap(x, z, rad, h, kind=None):
    n = 60
    def height(u, v):
        q = math.hypot(u, v)
        return h * max(0, 1 - q ** 1.25) + .35 * noise.noise(Vector((u * rad / 1.8, v * rad / 1.8, x))) * (1 if q < .97 else 0) - .15 * (q > .97)
    V = [(x + rad * (2 * i / n - 1), -z + rad * (2 * j / n - 1), height(2 * i / n - 1, 2 * j / n - 1)) for j in range(n + 1) for i in range(n + 1)]
    put('rock', V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n) if math.hypot(2 * i / n - 1, 2 * j / n - 1) < 1], None, False)


def pad():
    """The boats took the ore away before there was a road: that is why bins, tanks and racks all look to the pad."""
    stage(1)
    n = 48
    ring = lambda r, h: [(r * math.cos(k * math.tau / n), -66 + r * math.sin(k * math.tau / n), h) for k in range(n)]
    loft('cast', [ring(8.6, -.05), ring(8.6, .13), ring(8.3, .16), ring(.01, .16)])         # the first pad: a round of cast stone
    stage(2)
    for i in range(6):
        for j in range(8):
            x, z = -11 + 3.67 * i, 51 + 3.75 * j
            if math.hypot(x + 1.83, z + 1.87 - 66) < 5.6:
                continue
            gs('slab', x + .03, x + 3.64, z + .03, z + 3.72, -.05, .10 + R.gauss(0, .004), .03)
    for k in range(48):
        if k % 4 < 3:
            a, b = k * math.tau / 48, (k + .9) * math.tau / 48
            prism('lane', [(7.6 * math.cos(a), 7.6 * math.sin(a)), (7.6 * math.cos(b), 7.6 * math.sin(b)), (7.9 * math.cos(b), 7.9 * math.sin(b)), (7.9 * math.cos(a), 7.9 * math.sin(a))], .163, .167, at(0, 66))
    for x in (-11.4, 11.4):
        for z in range(51, 82, 5):
            box('slate', (.4, .4, .3), at(x, z, .12), .05)
            box('cold', (.2, .2, .05), at(x, z, .29), .01)
    for x0, x1, s in ((-33, -26, 1), (26, 33, -1)):          # racks: hoses and bottles for the boats
        for h in (.0, 4.0, 8.0, 11.2):
            gs('dark' if h else 'slab', x0, x1, 48, 84, h - .1, h + .16, .05)
        for i in range(7):
            z = 48.3 + i * 5.9
            for x in (x0 + .3, x1 - .3):
                gs('slate', x - .22, x + .22, z - .22, z + .22, 0, 11.4, .05)
            if i < 6:
                X = x1 if s > 0 else x0
                tube('ochre', (X, -z - .3, .4 + 4 * (i % 2)), (X, -z - 5.6, 3.8 + 4 * (i % 2)), .10, None, 6)
        for i in range(6):
            z = 51.2 + i * 5.9
            for h, r in ((1.6, 1.25), (5.6, 1.25)):
                if (i + int(h)) % 4 == 3:
                    continue
                tube(('white', 'grey', 'ochre')[(i + int(h)) % 3], (x0 + 1.0, -z, h), (x1 - 1.0, -z, h), r, None, 24)
                X = x1 - 1.0 if s > 0 else x0 + 1.0
                tube('slate', (X, -z, h), (X + s * .25, -z, h), r * .6, None, 14)
            X = x1 + .2 if s > 0 else x0 - .2
            for k in range(3):
                q = .45 + k * .10
                hose('cable' if i % 2 else 'rubber', [(X + s * .12 * k, -z + q * math.cos(t), 2.9 + q * math.sin(t)) for t in (j * math.tau / 12 for j in range(13))], .06, None, 6, 3)
    gs('cast', -24, 24, 93, 98, -.1, .25, .05)                # the wall that throws the flame up
    for i in range(12):
        x = -24 + i * 4
        prism('cast', [(-93.2, .2), (-96.4, 6.8), (-97.0, 6.8), (-97.6, .2)], x + .04, x + 3.96, T.SIDE)
        prism('slate', [(-96.6, .2), (-97.0, 6.2), (-97.8, .2)], x - .25, x + .25, T.SIDE)


# ---- 3. the road

def docks():
    """Outside, where thirty-six metres can turn. Two lanes, a loader at each, a number that burns where one should go."""
    stage(3)
    for x0, z0, x1, z1 in PAVED:
        n, m = max(1, round((x1 - x0) / 4.5)), max(1, round((z1 - z0) / 4.5))
        for i in range(n):
            for j in range(m):
                a, b, c, d = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n, z0 + (z1 - z0) * j / m, z0 + (z1 - z0) * (j + 1) / m
                gs('slab', a + .025, b - .025, c + .025, d - .025, -.12, .0 + R.gauss(0, .005), .02)
    lane = lambda q, m='lane': prism(m, [(x, -z) for x, z in q], .012, .017, E4)
    for x in (59.5, 70.0):                 # the dock: two lines, a stop line, a hatch under the arm
        for s in (-1, 1):
            for z in np.arange(46, 91, 3.0):
                lane([(x + s * 1.9 - .07, z), (x + s * 1.9 + .07, z), (x + s * 1.9 + .07, z + 2.0), (x + s * 1.9 - .07, z + 2.0)])
        lane([(x - 1.9, 45.4), (x + 1.9, 45.4), (x + 1.9, 45.75), (x - 1.9, 45.75)])
        for k in range(10):
            z = 60.5 + k * 1.3
            lane([(x - 4.2, z), (x - 3.95, z), (x - 2.25, z + 1.7), (x - 2.5, z + 1.7)], 'lane_y')
        K.DETAIL[0] = 2 if VIEW == 'dock' else 1
        loader(x - 2.95, 69.0, x, 1 if x < 65 else 2)
        K.DETAIL[0] = 1
    for k in range(9):                     # where people cross from the docks to the gate
        lane([(45.9 + k * .62, 41.8), (46.2 + k * .62, 41.8), (46.2 + k * .62, 45.8), (45.9 + k * .62, 45.8)])
    for i, (x, z, h, a, two) in enumerate(((54.2, 79, 11, 0, True), (82.4, 46.6, 11, .5, True), (77.6, 30.6, 9, 1.2, True), (41.6, 33.6, 6.6, 0, False))):
        lamp_mast(x, z, h, a, two)
    for x, z in ((57.0, 93.5), (62.0, 93.5), (67.5, 93.5), (72.6, 93.5), (72.6, 80), (72.6, 66), (46.2, 92), (46.2, 80)):
        G_['beacon'](at(x, z, 0, math.pi / 2))
    for x, z, k in ((67.2, 73.6, 'ti'), (67.3, 75.0, 'ti'), (67.2, 76.3, 'fe'), (56.4, 75.2, 'fe'), (56.5, 73.8, 'fe')):       # what the arm has set aside
        orebin(at(x, z, 0, R.gauss(0, .05)), k, .8)
    lumps((57.6, -68.6, .01), (.8, 1.4), 60, 'fe', .05, .20, .02)
    for t in np.linspace(.05, .98, 26):                                                                                   # what the carts have lost
        p = P(36.8, 21).lerp(P(51.6, 45.0), t)
        lumps((p.x, p.y, .01), (.5, .5), 5, 'fe' if t < .7 else 'ti', .04, .16, .02)
    # The bins of ore that wait: the near row is low, it is taken first.
    for i in range(7):
        for j in range(2):
            for k in range(2 if (i * 3 + j * 5) % 4 else 1):
                orebin(at(52.9 + j * 1.32, 47.6 + i * 1.32, k * 1.16, R.gauss(0, .03)), ('cu', 'ti', 'fe', 'fe')[(i * 5 + j * 3 + k) % 4])
    # The board at the end of the road.
    stage(3)
    for z in (25.8, 31.4):
        prism('dark', [(-.22, 0), (.22, 0), (.14, 5.2), (-.14, 5.2)], -.2, .2, at(90, z) @ spin(math.pi / 2, 'X'))
    shell(east(90.15, 28.6, 3.7), cut(5.6, 2.5, .3), .14, 'slate', .05)
    K.mark('r_board', east(90.15, 28.6, 3.7) @ move(0, 0, .15), 5.0)


def loader(x, z, X, n):
    """An arm on a column takes a bin of ore from the row and lets it down into the drum of the train."""
    stage(3)
    C = at(x, z)
    shell(C, cut(1.7, 1.7, .4), .24, 'slate', .05)
    tube('slate', (0, 0, .2), (0, 0, 2.6), .46, C, 14)
    tube('ochre', (0, 0, 2.5), (0, 0, 4.2), .58, C, 14)
    for s in (0, math.pi):
        G = C @ spin(s) @ wall((0, -.60, 3.35), (0, -1, 0))
        shell(G, cut(1.0, 1.05, .14), .05, 'white', .02)
        text(str(n), .95, 'black', G @ move(0, -.03, .06))
    busy = n == 1
    a, b, c = Vector((0, 0, 4.3)), Vector((-.6, .2, 6.9)), Vector((X - x - .1, -.6, 6.4))
    if not busy:
        b, c = Vector((-1.0, 1.6, 6.6)), Vector((-1.8, 4.2, 5.4))
    for p, q, r in ((a, b, .30), (b, c, .22)):
        tube('dark', p, q, r * .7, C, 10)
        d = (q - p).normalized()
        for s in (-1, 1):
            o = d.cross(Vector((0, 0, 1))).normalized() * s * r * 1.05 if abs(d.z) < .95 else Vector((0, s * r, 0))
            tube('ochre', p + o, q + o, r * .42, C, 8)
        for t in (.2, .5, .8):
            box('slate', (r * 2.9, r * 2.9, .16), C @ Matrix.Translation(p.lerp(q, t)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), .04)
    for p in (a, b, c):
        tube('slate', p + Vector((0, -.45, 0)), p + Vector((0, .45, 0)), .34, C, 14)
    hose('hv', [C @ Vector((-.2, .5, 3.6)), C @ (a + Vector((-.5, .5, .8))), C @ (b + Vector((-.3, .3, .5))), C @ (b.lerp(c, .5) + Vector((0, .3, .5))), C @ (c + Vector((0, .2, .4)))], .05, None, 6, 5)
    tip = c + Vector((0, 0, -1.25))
    tube('steel', c, tip, .09, C, 10)
    slab('slate', tip.x - .66, tip.x + .66, tip.y - .10, tip.y + .10, tip.z - .10, tip.z + .08, C, .03)
    for s in (-1, 1):
        slab('ochre', tip.x + s * .64 - .04, tip.x + s * .64 + .04, tip.y - .3, tip.y + .3, tip.z - .95, tip.z, C, .015)
    if busy:
        orebin(C @ move(tip.x, tip.y, tip.z - 1.22), 'fe')
    # His stand: a lever worn to the metal, a glass with his count on it.
    S = at(x + .30, 66.0)
    prism('slate', [(-.22, 0), (.22, 0), (.18, .95), (-.18, .95)], -.14, .14, S @ spin(-math.pi / 2) @ spin(math.pi / 2, 'X'))
    G = S @ wall((-.05, 0, 1.12), (-.55, 0, .84))
    shell(G @ move(0, 0, -.06), cut(.66, .48, .08), .06, 'white', .014)
    K.display('dock', G @ move(0, .03, .008), .50, 1.7, .012)
    fit.lever(G @ move(.40, 0, -.02), .22)


def lamp_mast(x, z, h, a, two, power=9000):
    F = at(x, z, 0, a)
    shell(F, cut(1.2, 1.2, .3), .3, 'slate', .04)
    for s, t in zip((0, math.tau / 3, 2 * math.tau / 3), (0, 1, 2)):
        tube('slate', (.34 * math.cos(s), .34 * math.sin(s), .2), (.10 * math.cos(s), .10 * math.sin(s), h), .07, F, 6)
    for i in range(int(h / 1.4)):
        r = .34 - .24 * i * 1.4 / h
        for s in range(3):
            t0, t1 = s * math.tau / 3, (s + 1) * math.tau / 3
            tube('dark', (r * math.cos(t0), r * math.sin(t0), .3 + i * 1.4), (r * math.cos(t1), r * math.sin(t1), .3 + i * 1.4), .03, F, 5)
    for s in ((-1, 1) if two else (1,)):
        G = F @ move(s * .9, 0, h + .1) @ spin(s * .42, 'Y')
        tube('slate', (0, 0, h), (s * .9, 0, h + .1), .07, F, 6)
        shell(G, cut(1.5, .62, .14), .14, 'white', .03)
        prism('slat', cut(1.25, .36, .08), -.05, -.02, G)
        K.LIGHTS.append(('SPOT', G @ move(0, 0, -.14), power, (1, .86, .66), .25))


def yard():
    """The belt was taken over the yard to the stack, and there it stopped: the last thirty metres to the docks were never built."""
    stage(3)
    lattice((-17, -24.4, 8.0), (24, -24.4, 8.0), 1.1, 1.1, 16, 'ochre', 'slate', .10, False)
    slab('dark', -17, 24, -25.2, -23.6, 7.55, 7.70, E4, .02)
    for i in range(60):
        lumps((-16 + i * .67, -24.4, 7.7), (.12, .25), 3, 'fe' if i % 9 else 'ti', .16, .45, .2)
    for x in (-7.3, 16.3):
        for z in (23.2, 25.6):
            tube('ochre', (x, -z, 0), (x, -z, 6.9), .22, None, 8)
        tube('slate', (x, -23.2, .8), (x, -25.6, 5.6), .08, None, 6)
    x0, x1, z0, z1 = 24.0, 36.6, -6.0, 34.0
    rows = 15
    for i in range(rows):                 # the stack: full bins under lids, three high
        z = z0 + i * (z1 - z0) / rows + .1
        for q in range(3 - (i in (3, 4, 10)) - (i == 4)):
            m = ('grey', 'ochre', 'white', 'slate', 'white')[(i * 7 + q * 3) % 5]
            gs(m, x0 + .3, x1 - .3, z, z + 2.45, q * 2.7 + .05, q * 2.7 + 2.6, .06)
            for k in range(11):
                X = x0 + .9 + k * 1.08
                gs('slate', X, X + .12, z - .05, z + 2.5, q * 2.7 + .10, q * 2.7 + 2.55, .02)
            for X in (x0 + .22, x1 - .42):
                gs('dark', X, X + .2, z - .02, z + 2.47, q * 2.7, q * 2.7 + 2.65, .02)
    stage(2)                                # current and water, before the wall was
    for i in range(4):
        z = 18 + 13 * (i + .5) / 4
        tube('white' if i % 2 else 'grey', (-13.6, -z, 2.0), (-8.9, -z, 2.0), 1.28, None, 24)
        for x in (-12.4, -10.1):
            gs('slate', x - .15, x + .15, z - 1.5, z + 1.5, 0, 1.6, .05)
        tube('ochre', (-8.9, -z, 2.0), (-8.55, -z, 2.0), .5, None, 12)
    gs('dark', 15.2, 22.4, 26.8, 33.8, 0, 2.7, .12)
    for i in range(2):
        tube('white', (17 + i * 3.6, -27.4, 3.6), (17 + i * 3.6, -33.2, 3.6), .85, None, 20)
    lattice((-17, -2, 7.2), (24, -2, 7.2), 1.0, 1.0, 14, 'slate', 'slate', .09, False)
    for z, h, r, m in ((1.4, 6.9, .30, 'bronze2'), (2.1, 6.9, .24, 'steel'), (2.7, 6.9, .30, 'white'), (1.8, 7.6, .26, 'hv')):
        tube(m, (-17, -z, h), (24, -z, h), r, None, 12)
    for x in (-15.3, 23.1):
        gs('slate', x - .3, x + .3, 1.6, 2.4, 0, 6.3, .06)
    for i in range(10):                     # the floor of the yard
        for j in range(9):
            x, z = -14 + i * 3.7, -6.6 + j * 4.5
            gs('slab', x + .03, x + 3.67, z + .03, z + 4.47, -.10, .0 + R.gauss(0, .006), .02)
    stage(3)                                # the sun's field
    for i in range(4):
        for j in range(4):
            x, z = 46 + i * 7, -50 + j * 8
            G = move(x + 3.1, -z - 1.8, 2.05) @ spin(-.545, 'X')
            slab('slate', -3.1, 3.1, -2.1, 2.1, -.08, .0, G, .02)
            for a in range(4):
                for b in range(3):
                    slab('cell', -3.02 + a * 1.52, -1.58 + a * 1.52, -2.02 + b * 1.36, -.72 + b * 1.36, 0, .03, G, .01)
            tube('slate', (x + 3.1, -z - 1.8, 0), (x + 3.1, -z - 1.8, 2.0), .14, None, 8)


# ---- 4. the siege

def siege():
    stage(2)       # against the flame of the boats
    for x0, x1 in ((-28, -11.4), (13.6, 36.6)):
        blocks(x0, x1, 34.6, 36.4, 3.6, 's', .9, 'cast', 1.7)
    stage(4)       # the wall became a wall when the raids began: posts, a beam, two leaves that slide
    for x0, x1 in ((-11.4, -10), (12.2, 13.6)):
        gs('dark', x0, x1, 34.5, 36.5, 0, 7.4, .12)
        gs('ochre', x0 + .3, x1 - .3, 36.45, 36.62, .4, 5.0, .04)
    gs('dark', -11.4, 13.6, 34.8, 36.2, 5.3, 7.4, .12)
    shell(south(1.1, 36.2, 6.35), cut(12.5, 1.75, .3), .12, 'slate', .04)
    text('РУДНЫЙ-7', 1.35, 'white', south(1.1, 36.2, 6.35) @ move(0, 0, .13))
    for s, x in ((-1, -6.4), (1, 8.6)):      # the leaves are plates of the old deck, each of its own size
        for i in range(4):
            gs(('rust', 'slate', 'army2', 'bronze')[(i + (s > 0)) % 4], x - 3.4 + i * 1.72, x - 1.74 + i * 1.72, 35.2, 35.42, .15, 4.6 - .35 * ((i * 7) % 3), .04)
        for h in (.9, 2.9):
            gs('ochre', x - 3.4, x + 3.4, 35.42, 35.56, h, h + .3, .03)
    for x0, x1, z0, z1 in ((-8, -5, 38, 39), (4, 7, 30, 31)):           # shields: the side of the gate is chipped
        prism('cast', [(-z1 - .15, 0), (-z1 + .28, 2.0), (-z0 - .28, 2.0), (-z0 + .15, 0)], x0, x1, T.SIDE)
        for _ in range(26):
            s = R.uniform(.06, .22)
            box('rock', (s, .05, s), move(R.uniform(x0 + .2, x1 - .2), -z1 - .02, R.uniform(.3, 1.8)) @ spin(-.2, 'X') @ spin(R.uniform(0, 3), 'Y'), .02)
        lumps(((x0 + x1) / 2, -z1 - .5, 0), (1.2, .3), 24, 'fe', .05, .14, .02)
    for x0, x1, z0, z1, m in ((-4, 2, 14, 15.25, 'ochre'), (6, 12, 8, 9.25, 'slate'), (-15, -9, 4, 5.25, 'white'), (13, 19, -4, -2.75, 'ochre')):
        for k in range(4):
            a = x0 + k * (x1 - x0) / 4
            gs(m, a + .03, a + (x1 - x0) / 4 - .03, z0, z1, .06, 1.22, .06)
            gs('dark', a + .10, a + (x1 - x0) / 4 - .10, z0 - .03, z1 + .03, .5, .72, .02)
    lattice((-18, 2, 0), (-18, 2, 25), .75, .30, 12, 'slate', 'slate', .07, False)       # the siren that nobody hears: on the Moon it is light
    for h in (24.2, 25.2):
        for a in range(4):
            G = move(-18, 2, h) @ spin(a * math.pi / 2) @ wall((0, -.42, 0), (0, -1, 0))
            prism('white', cut(.7, .7, .15), -.2, .05, G)
            prism('cold' if h > 25 else 'black', cut(.5, .5, .1), .05, .08, G)
    for i in range(7):                        # containers set as a wall on the side of the tanks
        for q in range(3 - (i in (1, 4, 5))):
            gs(('slate', 'ochre', 'grey')[(i + q) % 3], -49.8, -37.6, 62 + i * 3.1, 64.7 + i * 3.1, q * 2.7 + .04, q * 2.7 + 2.62, .06)
    for i in range(3):                        # who carries what the belt does not
        t = (.12, .50, .84)[i]
        p = P(36.8, 21).lerp(P(51.6, 45.0), t)
        cart(move(p.x, p.y, 0) @ spin(math.atan2(-(51.6 - 36.8), -(45.0 - 21.0)) + (math.pi if i == 1 else 0) + math.pi), i != 1)


def cart(F, loaded=True):
    """A deck on four drums, a pole to lead it by. It was a trolley for tools."""
    slab('dark', -.62, .62, -.95, .95, .42, .54, F, .04)
    slab('ochre', -.66, .66, .92, 1.02, .38, .62, F, .03)
    for x in (-.62, .62):
        for y in (-.60, .60):
            tube('slate', (x - .11, y, .30), (x + .11, y, .30), .30, F, 18)
            tube('steel', (x - .13, y, .30), (x + .13, y, .30), .10, F, 10)
    hose('steel', [F @ Vector((0, 1.0, .5)), F @ Vector((0, 1.5, .62)), F @ Vector((0, 1.75, 1.0))], .025, None, 6, 5)
    tube('ochre', (-.22, 1.75, 1.0), (.22, 1.75, 1.0), .025, F, 8)
    if loaded:
        orebin(F @ move(0, -.1, .54), 'ti')


def sign(F, name, w, h=1.9):
    """A plate on a cut post; it looks to -y."""
    shell(F, cut(.60, .44, .12), .10, 'slate', .015)
    prism('dark', [(-.07, .05), (.07, .05), (.05, h), (-.05, h)], -.05, .05, F @ spin(math.pi / 2, 'X'))
    a, b = K._picture(name)
    G = F @ wall((0, -.07, h + b * w / a / 2 - .25), (0, -1, 0))
    shell(G @ move(0, 0, -.03), cut(w + .10, w * b / a + .10, .08), .030, 'slate', .012)
    K.mark(name, G @ move(0, 0, .002), w)


def warnings():
    """The marks of sheet 3: each stands where its reader decides."""
    stage(4)
    sign(at(12.8, -33.5), 'r_fall', .70)                                   # six metres before the mouth, on the short way to the hoist
    sign(at(-1.6, -34.2, 0, .5), 'r_fall', .70)
    for z in (9.5, 23.5):
        K.mark('r_hang', east(-17.86, z + 1.5, 2.2) @ move(0, 0, .02), .50)
    K.mark('r_below', wall((20.0 - .01, 44.0, 1.2), (-1, 0, 0)) @ move(0, 0, .04), .46)
    for x in (38, 30, 22, 15):                                             # on the slabs, from the docks to the gate; it shines without current
        K.mark('r_home', move(x, -38.2, .013) @ spin(math.pi / 2), .90)
    for z in (28, 16, 4):
        K.mark('r_home', move(1.5, -z, .013), .90)


# ---- 1. the vein

def vein():
    """Rock over a vein at the foot of the crater's wall: rust is iron, blue-grey is titanium, green is copper. Copper has hardly been touched."""
    prof = [(0, -.8), (.25, .6), (.05, 1.9), (.5, 3.2), (1.0, 4.5), (2.6, 5.5), (6.0, 5.7), (10, 4.6), (14.5, 2.0), (19, -.9)]
    m = 54 if DRAWN else 130
    line = []
    for j in range(m + 1):
        t = j / m * (len(prof) - 1)
        i = min(int(t), len(prof) - 2)
        a, b = prof[i], prof[i + 1]
        line.append((a[0] + (b[0] - a[0]) * (t - i), a[1] + (b[1] - a[1]) * (t - i)))

    def point(z, j):
        x, h = line[j]
        end = min(1, max(0, (z - 55.0) / 6)) * min(1, max(0, (103.0 - z) / 9))
        q = Vector((x * .55, z * .42, h * .6))
        big = noise.noise(q * .55) * 1.5 + noise.noise(q * 1.7) * .55 + noise.noise(q * 5) * .16 + (0 if DRAWN else noise.noise(q * 13) * .10 + abs(noise.noise(q * 2.6 + Vector((3, 1, 7)))) * .55)
        dug = 1.5 * max(0, 1 - abs(z - 66.5) / 5.5) + 1.7 * max(0, 1 - abs(z - 77.8) / 6) + .25 * max(0, 1 - abs(z - 86) / 2)       # how deep they have gone in
        step = dug * (1 if h < 4 else .5)
        south_ = 1.9 * max(0, (z - 90) / 10)
        X = 78 + x + step - big * min(1, max(0, (x + 1.2) / 2)) - south_ * (1 if x < 4 else .3)
        H = -.9 + (h + .9 + .5 * big * (h > 1)) * end ** .7
        if not DRAWN:                      # broken stone, not clay: the small shapes follow the place, not the outline
            w_ = Vector((X, z, H))
            H += (.42 * noise.noise(w_ / 2.3) + .24 * noise.noise(w_ / .95) + .12 * noise.noise(w_ / .42)) * min(1, max(0, h))
            X += .30 * noise.noise(w_ / 1.1 + Vector((9, 0, 0))) + .16 * noise.noise(w_ / .45 + Vector((0, 9, 0)))
        return (X, -z, H)
    zs = np.linspace(55, 103, 200 if DRAWN else 460)
    kind = lambda z: 'vein_fe' if 62.0 < z < 71.8 else 'vein_ti' if 73.2 < z < 82.6 else 'vein_cu' if 84.2 < z < 88.6 else 'rock'
    n = m + 1
    V = [point(z, j) for z in zs for j in range(n)]
    faces = {}
    for i in range(len(zs) - 1):
        for j in range(m):
            u, v = i * 200 / len(zs), j * 54 / m
            z = (zs[i] + zs[i + 1]) / 2 + 1.1 * noise.noise(Vector((u * .16, v * .23, 3))) + (0 if DRAWN else .8 * noise.noise(Vector((u * .7, v * .9, 5))))
            k = kind(z) if 1 < v < (30 if DRAWN else 29) else 'rock'
            if not DRAWN and k != 'rock' and noise.noise(Vector((u * .35, v * .5, 9))) > .12 + .02 * v:
                k = 'rock'                 # barren stone between the ore
            if not DRAWN and v > 26 and k == 'rock':
                k = 'dust'
            faces.setdefault(k, []).append((i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j))
    stage(1)
    G_['dust']()
    for k, f in faces.items():
        put(k, V, [q[::-1] for q in f])
    for k, a, b in (('fe', 62, 72), ('ti', 73, 82), ('cu', 84.5, 88)):       # what lies under each face
        lumps((77.0, -(a + b) / 2, -.02), (.7, (b - a) / 3.4), 170 if k != 'cu' else 30, k, .08, .5, .12)
    for z in (64, 69.5, 75, 80.5, 86):         # holes of the hand drill, in rows
        for i in range(3):
            for j in range(3):
                x = point(z + (i - 1) * .55, round(9 * m / 54))[0]
                tube('black', (x - .12, -z - (i - 1) * .55, .8 + j * .45), (x + .5, -z - (i - 1) * .55, .8 + j * .45), .045, None, 8)
    # The scales of the first ones: the same tray takes everything that is dug by hand to this day.
    stage(1)
    F = at(78.8, 48.7)
    for s in (-1, 1):
        prism('slate', [(-1.0, 0), (1.0, 0), (.45, .75), (-.45, .75)], s * 1.45 - .09, s * 1.45 + .09, F @ spin(math.pi / 2) @ spin(math.pi / 2, 'X'))
    put('metal', [(-1.8, -1.2, 1.1), (1.8, -1.2, 1.1), (1.8, 1.2, 1.1), (-1.8, 1.2, 1.1), (-1.0, -.6, .55), (1.0, -.6, .55), (1.0, .6, .55), (-1.0, .6, .55)], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], F)
    for a, b in (((-1.8, -1.2), (1.8, -1.2)), ((1.8, -1.2), (1.8, 1.2)), ((1.8, 1.2), (-1.8, 1.2)), ((-1.8, 1.2), (-1.8, -1.2))):
        tube('ochre', (*a, 1.1), (*b, 1.1), .07, F, 8)
    lumps((78.8, -48.7, .62), (.5, .3), 40, 'ti', .10, .34, .22)
    # Their first house: a tank of the boat, laid in a trench and covered. Four could breathe in it.
    dugout()


def dugout():
    stage(1)
    F = at(68.5, 106.0, 0, math.pi / 2 - .35)          # its door looks at the face
    n = 28
    ring = lambda y, r: [tuple(F @ Vector((r * math.cos(k * math.tau / n), y, 1.15 + r * math.sin(k * math.tau / n)))) for k in range(n)]
    loft('hull', [ring(0, .01), ring(0, 1.35), ring(.25, 1.6), ring(6.4, 1.6), ring(6.9, .9), ring(7.0, .01)][::-1], smooth=True)
    for y in (.6, 2.4, 4.2, 6.0):
        loft('bronze', [ring(y - .08, 1.6), ring(y - .08, 1.72), ring(y + .08, 1.72), ring(y + .08, 1.6)][::-1])
    G = F @ wall((0, -.02, 1.05), (0, -1, 0))
    prism('slate', cut(1.35, 1.9, .3), -.1, .12, G)
    prism('rust', cut(1.05, 1.6, .22), .10, .18, G)
    tube('steel', (0, .1, .18), (0, .1, .30), .24, G, 14)
    prism('dark', cut(.30, .30, .08, 0, .52), .17, .20, G)
    for s in (-1, 1):
        prism('cast', [(-.3, 0), (.3, 0), (.25, 1.9), (-.25, 1.5)], -1.4, .3, F @ move(s * 1.55, 0, 0) @ spin(math.pi / 2, 'X'))
    m = 34 if DRAWN else 110                          # the dust heaped over it
    V = []
    for j in range(m + 1):
        for i in range(m + 1):
            u, v = -4.6 + 9.2 * i / m, -.1 + 9.4 * j / m
            q = max(0, 1 - (u / 4.4) ** 2) * min(1, max(0, (9.2 - v) / 2.6)) * min(1, .72 + v * .4)
            V.append((u, v, -.2 + 3.0 * q ** .8 + .16 * noise.noise(Vector((u, v, 1)) * 1.3) * q + .05 * noise.noise(Vector((u, v, 4)) * 4.1) + .025 * noise.noise(Vector((u, v, 2)) * 9)))
    put('dust', V, [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(m) for i in range(m)], F, True)


# ---- 5. what is not there

def missing():
    stage(5)
    a, b = P(37.0, 20.5, 6.2), P(52.0, 46.0, 3.2)
    lattice(a, b, 1.0, 1.0, 10, 'white', 'white', .12, False)
    for t in (.35, .75):
        p = a.lerp(b, t)
        for s in (-1, 1):
            tube('white', (p.x + s * .9, p.y, 0), (p.x + s * .4, p.y, p.z - .8), .14, None, 6)
    x, y = SHAFT[0], -SHAFT[1]
    for s in (-1, 1):
        tube('white', (x - 2, y, 47), (x - 2, y, 53.4), .12, None, 6)
    box('white', (1.6, 1.0, .8), move(x - 2, y, 53.6), .2)


# ---- the ground of the crater

WAY = [Vector(p) for p in ((86, 37), (129, 41), (150, 40), (171, 33), (210, 13), (248, -12), (300, -50))]


def off_way(x, z):
    best = 1e9
    p = Vector((x, z))
    for a, b in zip(WAY, WAY[1:]):
        d = b - a
        t = min(1, max(0, (p - a).dot(d) / d.length_squared))
        best = min(best, (p - a - d * t).length)
    return best


PAVED = ((45.5, 32.5, 87, 41.5), (45.5, 41.5, 73, 97), (34.5, 67, 45.5, 97), (73, 41.5, 84, 56), (61, 20.5, 76.4, 32.5), (37, 32.5, 45.5, 39.9), (12.6, 36.5, 37, 39.9))


def ground(x, y):
    """The floor is flat for 120 metres, then a wall of 15 with its crest 166 metres from the middle; the road has a pass through it."""
    p = Vector((x, y, 0))
    d = math.hypot(x, y) + 9 * noise.noise(p / 45 + Vector((4, 1, 0)))
    rough_ = G_['sm'](6, 14, math.hypot(x - 70.0, y + 104.5))      # they have beaten the ground flat round their house
    crest = 15 * (1 + .30 * noise.noise(p / 38 + Vector((9, 2, 0))))
    sm = G_['sm']
    rim = sm(118, 166, d) if d < 166 else 1 - sm(166, 212, d)
    w = off_way(x, -y) if x > 60 else 99
    rim *= sm(6.5, 24, w)
    rough = min(1, max(0, (d - 96) / 30)) * sm(5, 14, w) * rough_
    rim *= rough_
    if x > 30:                         # nothing swells under the slabs
        near_ = sm(1, 9, min(math.hypot(max(a - x, 0, x - c), max(b_ + y, 0, -y - e)) for a, b_, c, e in PAVED))
        rough, rim = rough * near_, rim * near_
    z = crest * rim + rough * (1.3 * noise.noise(p / 17) + .5 * noise.noise(p / 6) + .16 * noise.noise(p / 1.9))
    if d > 212:
        z += min(1, (d - 212) / 80) * 2.4 * noise.noise(p / 60)
    flat = 0 if w > 5.5 or x < 86 else 1
    z += (-.10 if not flat else -.16) + (.030 * noise.noise(p / 2.2) + .012 * noise.noise(p / .45)) * (1 - flat)
    b = abs(w - 6.6)
    if x > 92 and b < 1.5:            # the berm of the road
        z += (1 - (b / 1.5) ** 1.6) * (.95 + .25 * noise.noise(p / 1.3))
    track = max(0, 1 - abs(abs(w) - 1.0) / .3) if x < 86 and 50 > -y > 30 else 0
    return z, 0.0, track


def road_in():
    """The ore road where it comes through the wall: slabs of the war, the lane of the loaded ones patched with slag."""
    A, ROW = G_['A'], G_['ROW']
    L = [(a, b, (b - a).length) for a, b in zip(WAY, WAY[1:])][:4]
    for a, b, n in L:
        d = (b - a) / n
        ang = math.atan2(-d.y, d.x)
        stage(2)
        for i in range(int(n / 4) + 1):
            for s in (-1, 1):
                c = a + d * (i * 4 + 2) + Vector((-d.y, d.x)) * s * 2.05
                slab('slab', -1.98, 1.98, -2.0, 2.0, -.12, 0, move(c.x, -c.y, R.gauss(0, .006)) @ spin(ang) @ spin(R.gauss(0, .003), 'X'), .02)
        if VIEW in ('meso', 'stages') and a.x < 151:
            stage(4)
            F = move(a.x, -a.y, .012) @ spin(ang)
            for j in range(int(n / (A / 2))):
                for r in range(5):
                    if noise.noise(Vector((j * .11 + a.x, r * .7, 5))) > .22:
                        continue
                    up = (j + r) % 2 == 0
                    G_['tile'](F @ move((j + 1) * A / 2, .35 + (r + (.333 if up else .667)) * ROW, R.gauss(0, .002)), up, R.random() ** 2)


def country(st=1.0):
    G_['ground'] = ground
    if VIEW == 'stages' or VIEW == 'flow':
        G_['land'](-150, 215, -230, 150, 1.1, 'near')
        return
    near = {'meso': (44, 104, -124, -58), 'dock': (40, 100, -100, -20)}[VIEW]
    G_['land'](*near, .30 if not FAST else .45, 'near')
    G_['land'](-240, near[0] + .5, -240, 240, 1.4, 'w')
    G_['land'](near[1] - .5, 260, -240, 240, 1.4, 'o')
    G_['land'](near[0], near[1], -240, near[2] + .5, 1.2, 's')
    G_['land'](near[0], near[1], near[3] - .5, 240, 1.2, 'n')
    paved = lambda x, z: (45 < x < 87.5 and 32 < z < 42) or (34 < x < 84.5 and 41 < z < 98) or (60 < x < 77 and 20 < z < 33) or (x < 46)
    keep = lambda x, y, s: not paved(x, -y) and off_way(x, -y) > 5.0 + s and not (76 < x < 98 and 55 < -y < 103)
    soil.scatter(soil.strew(9000, near, lambda x, y: ground(x, y)[0], keep, [(R.uniform(88, 130), R.uniform(-60, -20), 2.2) for _ in range(26)]), G_['dust'](), 'stones')
    soil.scatter([p for p in soil.strew(9000, (-190, 190, -190, 190), lambda x, y: ground(x, y)[0], lambda x, y, s: keep(x, y, s) and math.hypot(x, y) > 108) if p[3] > .10], G_['dust'](), 'stones')


# ---- the people: each has his job by the sheet of the model

def crowd():
    stage(0)
    K.DETAIL[0] = 1 if VIEW != 'dock' else 2
    men.raking(at(76.9, 78.6, 0, -math.pi / 2 + .25))                     # the digger at the titanium
    men.at_bench(at(56.0 - .28, 66.0, 0, -math.pi / 2))                    # the loader at his stand
    men.on_watch(at(-9.0, 40.6, 0, 2.7))                                   # the guard: he has no one to leave the headframe to
    men.walking(at(47.6, 38.0, 0, -.55), ('army', 'white'))
    p = P(36.8, 21).lerp(P(51.6, 45.0), .84)
    men.walking(move(p.x + 1.1, p.y - 1.7, 0) @ spin(math.atan2(-(51.6 - 36.8), -(45.0 - 21.0)) + math.pi), ('ochre', 'slate'))
    men.counting(at(62.6, 47.2, 0, 2.2))                                   # the driver of the train counts the bins


def tim(F):
    """Tim comes back: a case in one hand, the other on the strap."""
    stage(0)
    K.DETAIL[0] = 2
    men.walking(F, ('rust', 'slate'))
    G = F @ move(.335, .06, .58)
    shell(G @ spin(math.pi / 2, 'Y') @ move(0, 0, -.07), cut(.36, .50, .06), .14, 'slate', .012)
    slab('ochre', -.075, .075, -.10, .10, .17, .20, G, .008)
    K.DETAIL[0] = 1


# ---- the machine cut open

def section():
    """From the wheels to the faces: the shaft is cut along its middle, the rock too. The depth of 240 metres is drawn with a gap."""
    x, y = SHAFT[0], -SHAFT[1]
    stage(6)
    yf, q, lev, low = y - 3.2, y + 24.0, -40.0, -52.0
    flat = spin(math.pi / 2, 'X')
    cutrock = lambda pts, m='rock', y0=yf, y1=q: prism(m, pts, -y1, -y0, flat, r=.02)
    # Rock on both sides of the shaft and behind it; on the right the wall of the crater begins, there the vein comes to light.
    cutrock([(-58, -20.6), (-40, -19.6), (-20, -20.8), (x - 2.9, -20), (x - 2.9, 0), (-58, 0)])
    cutrock([(x + 2.9, -20), (30, -20.9), (62, -19.5), (78.6, -20), (78.6, 0), (x + 2.9, 0)])
    cutrock([(78.6, -20), (100, -20.8), (100, 6.9), (81, 5.4), (78.6, 0)])
    cutrock([(91.5, 6.2), (100, 6.9), (100, 10.5)])
    cutrock([(x - 2.9, -20), (x + 2.9, -20), (x + 2.9, 0), (x - 2.9, 0)], 'rock', y + 2.7)
    cutrock([(-58, lev + 6.2), (x - 2.9, lev + 6.2), (x - 2.9, -24), (-20, -24.8), (-40, -23.6), (-58, -24.6)])
    cutrock([(x + 2.9, lev + 6.2), (100, lev + 6.2), (100, -24.8), (62, -23.5), (30, -24.9), (x + 2.9, -24)])
    cutrock([(x - 2.9, lev + 6.2), (x + 2.9, lev + 6.2), (x + 2.9, -24), (x - 2.9, -24)], 'rock', y + 2.7)
    cutrock([(-58, low), (x - 2.9, low), (x - 2.9, lev), (-58, lev)])
    cutrock([(x + 2.9, low), (100, low), (100, lev), (x + 2.9, lev)])
    cutrock([(x - 2.9, low), (x + 2.9, low), (x + 2.9, -47), (x - 2.9, -47)])
    cutrock([(-58, lev), (100, lev), (100, lev + 6.2), (-58, lev + 6.2)], 'rock', y + 3.4)
    cutrock([(x - 2.9, -47), (x + 2.9, -47), (x + 2.9, lev), (x - 2.9, lev)], 'rock', y + 2.7)
    cutrock([(-58, lev), (-49, lev), (-49, lev + 6.2), (-58, lev + 6.2)])
    cutrock([(70, lev), (100, lev), (100, lev + 6.2), (70, lev + 6.2)])
    # Three veins side by side in the outcrop; under it each goes its own way.
    for k, w0, top_, down in (('vein_fe', 3.6, (79.0, 83.4), (-50, -39)), ('vein_ti', 3.0, (84.0, 88.2), (72, 84)), ('vein_cu', 1.4, (88.9, 90.7), (30, 36))):
        e = {'vein_fe': -13, 'vein_ti': -6, 'vein_cu': -2}[k]
        h0, h1 = (5.55 + .08 * (top_[0] - 81), 5.55 + .08 * (top_[1] - 81))
        cutrock([(top_[0] + e, -20.3), (top_[1] + e, -20.3), (top_[1], h1 + .05), (top_[0], h0 + .05)], k, yf - .06, q - 1)
        d0, d1 = down
        lean = {'vein_fe': 9, 'vein_ti': 7, 'vein_cu': 6}[k]
        for a_, b_ in (((lev + 6.2), -24.2), (low, lev)):
            f = lambda h: lean * (h - lev) / 16
            cutrock([(d0 + f(a_), a_), (d1 + f(a_), a_), (d1 + f(b_), b_), (d0 + f(b_), b_)], k, yf - .06, q - 1)
        if k == 'vein_fe':
            cutrock([(-58, lev), (-49.0, lev), (-48.4, lev + 6.2), (-58, lev + 6.2)], k, yf - .05, q - 1)
        if k == 'vein_ti':
            cutrock([(70.2, lev), (84, lev), (87, lev + 6.2), (70.9, lev + 6.2)], k, yf - .05, q - 1)
    stage(2)
    for h0, h1 in ((-20, 0), (-40, -24), (-47, -40)):         # the lining: rings of cast stone
        for h in np.arange(h0, h1 - .5, 1.6):
            for s in (-1, 1):
                if lev - .1 < h < lev + 5.6:
                    continue
                slab('cast', x + s * 2.6 - .28, x + s * 2.6 + .28, y - 3.3, y + 2.6, h + .03, min(h1, h + 1.57), E4, .05)
            slab('cast', x - 2.3, x + 2.3, y + 2.35, y + 2.7, h + .03, min(h1, h + 1.57), E4, .05) if not lev - .1 < h < lev + 5.6 else None
    for a, b in ((-48, x - 2.9), (x + 2.9, 69)):              # the level: arches, a belt, lamps
        for X in np.arange(a + 1.5, b, 3.4):
            tube('ochre', (X, y + 3.2, lev), (X, y + 3.2, lev + 4.4), .17, None, 8)
            tube('ochre', (X, y + 3.2, lev + 4.4), (X, y + 1.6, lev + 5.8), .17, None, 8)
            tube('ochre', (X, y + 1.6, lev + 5.8), (X, y - 2.9, lev + 5.9), .17, None, 8)
        slab('dark', a + 5, b, y + .9, y + 2.6, lev + .9, lev + 1.1, E4, .03)
        for X in np.arange(a + 6, b, 4):
            tube('slate', (X, y + 1.7, lev), (X, y + 1.7, lev + .9), .14, None, 6)
        for X in np.arange(a + 3.2, b, 6.8):
            lightbar(wall((X, y + 3.1, lev + 3.9), (0, -1, 0)), 1.3, .22, 'warm', .02)
            K.LIGHTS.append(('AREA', move(X, y - .4, lev + 5.6), 3600, (1, .80, .56), 2.0))
    for i in range(70):
        X = R.choice((R.uniform(-40, 3), R.uniform(13, 58)))
        lumps((X, y + 1.7, lev + 1.12), (.5, .4), 3, 'fe' if X < 0 else 'ti', .25, .6, .2)
    digger(move(-42.6, y - .6, lev) @ spin(math.pi / 2), 'fe')
    digger(move(63.6, y - .6, lev) @ spin(-math.pi / 2), 'ti')
    stage(2)                                                   # the third face goes down along the copper: begun, and left with a stone in its drive
    digger(move(33.5, y - .9, lev) @ spin(-math.pi / 2), 'cu')
    stage(4)
    box('rock', (1.1, .9, .8), move(37.9, y - 1.2, lev + 1.5) @ spin(.5) @ spin(.4, 'X'), .2)
    stage(5)                                                   # how high the cage flies when the drum has stopped
    G = move(x, y + 1.1, DUMP - 1.6 + 25)
    for h in (0, 3.0):
        for p_, q_ in (((-.9, -.85), (.9, -.85)), ((.9, -.85), (.9, .85)), ((.9, .85), (-.9, .85)), ((-.9, .85), (-.9, -.85))):
            tube('white', (*p_, h), (*q_, h), .11, G, 6)
    for p_ in ((-.9, -.85), (.9, -.85), (.9, .85), (-.9, .85)):
        tube('white', (*p_, 0), (*p_, 3.0), .11, G, 6)
    stage(0)
    men.on_watch(move(30.2, y - 2.3, lev) @ spin(-1.2))
    men.walking(move(-12, y - 1.8, lev) @ spin(-math.pi / 2), ('ochre', 'slate'))
    for s in (-1, 1):
        men.on_watch(move(x + s * .42, y + 1.0, .16) @ spin(math.pi + s * .5))


def digger(F, kind):
    """The face machine: a drum of teeth on a boom, two tracks, no cab: its man walks beside it."""
    stage(2)
    for s in (-1, 1):
        prism('dark', [(-1.9, .15), (-1.5, 0), (1.5, 0), (1.9, .15), (2.0, .55), (1.5, .95), (-1.5, .95), (-2.0, .55)], s * .95 - .28, s * .95 + .28, F @ T.SIDE @ E4)
    slab('white', -.75, .75, -1.9, 1.2, .9, 1.9, F, .10)
    slab('ochre', -.80, .80, -.6, .2, 1.85, 2.2, F, .08)
    for s in (-1, 1):
        tube('ochre', (s * .5, .9, 1.7), (s * .5, 4.0, 2.7), .18, F, 10)
    tube('slate', (-1.7, 4.4, 2.8), (1.7, 4.4, 2.8), .75, F, 20)
    for i in range(9):
        for j in range(8):
            t = j * math.tau / 8 + i * .35
            tube('steel', (-1.5 + i * .375, 4.4 + .72 * math.cos(t), 2.8 + .72 * math.sin(t)), (-1.5 + i * .375, 4.4 + 1.02 * math.cos(t), 2.8 + 1.02 * math.sin(t)), .07, F, 5, .02)
    lightbar(F @ wall((0, 1.22, 1.5), (0, 1, 0)), 1.1, .16, 'cold', .02)


# ---- what runs in it

def flows():
    """Ore, people, water and food, current: only for the drawing of the flows. An arrow at the end of each piece."""
    def way(kind, pts, r):
        K.STAGE[0] = 'f_' + kind
        pts = [Vector(p) for p in pts]
        for a, b in zip(pts, pts[1:]):
            tube('steel', a, b, r, None, 12)
            box('steel', (r * 2, r * 2, r * 2), Matrix.Translation(b), r * .8)
        a, b = pts[-2], pts[-1]
        d = (b - a).normalized()
        tube('steel', b, b + d * r * 5, r * 2.4, None, 14, .02)
    x, y = SHAFT[0], -SHAFT[1]
    way('ore', [(x, y - 1.1, -2), (x, y - 1.1, 16), (-23, 48, 16), (-23, -9, 16)], .85)
    way('ore', [(-23, -9, 15), (-23, -24.4, 7.9), (22, -24.4, 7.9)], .75)
    way('gap', [P(37, 20.5, 1.4), P(50.6, 45.2, 1.4)], .75)
    way('ore', [P(53.5, 47, 2.2), P(53.5, 64, 2.2), P(57.5, 68, 4.2)], .75)
    way('ore', [P(59.5, 44, 1.4), P(62, 39, 1.4), P(86, 39, 1.4), P(118, 42.5, 1.4)], .85)
    way('hand', [P(77.2, 80, 1.0), P(77.0, 60, 1.0), P(78.6, 52.5, 1.4)], .42)
    way('supply', [P(126, 38.0, .9), P(86, 35, .9), P(47, 35, .9), P(40, 38.3, .9), P(1.5, 38.3, .9), P(1.5, -4.5, .9)], .45)
    for k, pts in (('man', [P(76.5, 75), P(73, 57), P(66, 41), P(41, 40.4), P(-1, 40.4), P(-1.6, 20), P(-1, -4)]), ('man', [P(21, -42), P(15, -38), P(15, -27), P(12.2, -7), P(2.6, -5)]), ('man', [P(-14.5, 20), P(-7, 9), P(-3, -3)])):
        way(k, [p + Vector((0, 0, .5)) for p in pts], .30)
    way('volt', [P(60, -36, 3.2), P(44, -30, 3.2), P(30, -27, 6.6), P(8, -27.5, 6.6), P(-15, -26, 6.6)], .40)


# ---- together

if VIEW == 'shaft':
    headframe(.1, DUMP - 1.6)
    hoist()
    stage(2)
    tubeway((2.6, 48, 14), (-24.6, 48, 14))
    slab('ochre', 1.6, 4.2, 46.2, 49.8, 13.6, 18.2, E4, .12)
    section()
else:
    headframe(-30, None)
    hoist()
    galleries()
    bins()
    house()
    tanks()
    heap_at = ((-50, -38, 18, 9.5), (-62, -3, 12, 6))
    stage(2)
    for q in heap_at:
        heap(*q)
    pad()
    docks()
    yard()
    siege()
    warnings()
    vein()
    road_in()
    if VIEW in ('stages', 'flow'):
        missing()
    if VIEW != 'flow':
        crowd()
    K.DETAIL[0] = 1 if VIEW != 'dock' else 2
    T.train(at(59.5, 52.6, .012), 4)
    K.DETAIL[0] = 1
if VIEW == 'flow':
    flows()
if VIEW == 'meso':                    # the old house of the diggers gets air again: one pulls the hose, one holds the plug at its door
    stage(0)
    K.DETAIL[0] = 2
    D = at(68.5, 106.0, 0, math.pi / 2 - .35)
    men.at_plug(D @ move(-.35, -.78, .0))
    q = D @ Vector((-.15, -.30, 1.42))
    men.walking(at(74.6, 101.6, -.08, 2.5), ('white', 'ochre'))
    hose('hv', [q, D @ Vector((-.9, -1.2, .6)), D @ Vector((-1.6, -3.2, .06)), P(73.2, 103.4, .02), P(74.95, 101.8, .80), P(74.2, 98.6, .02), P(73.5, 92, .02), P(73.7, 84, .02), P(73.4, 72, .02), P(73.8, 60, .02), P(74.2, 57.0, .02)], .045, None, 10, 10)
    K.DETAIL[0] = 1
K.pour()
K.settle()
if VIEW in ('meso', 'stages', 'dock'):
    for q in ((66.0, 27.4, 0),) if VIEW != 'stages' else ((66.0, 27.4, 0),):
        F = at(*q)
        ox.body(FOLDER, F)
        ox.marks(F)
        K.pour()
        K.settle()
if VIEW != 'shaft':
    country()
power = {'stages': 0, 'flow': 0, 'shaft': .5}.get(VIEW, 1)
for kind, F_, pw, colour, size in K.LIGHTS:
    if power:
        G_['lamp'](kind, F_, pw * power, colour, size=size)

sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 4.6, .0093, (1, .965, .92)
az, el = {'meso': (108, 22), 'dock': (128, 33), 'stages': (150, 46), 'flow': (150, 46), 'shaft': (160, 40)}[VIEW]
az, el = math.radians(az), math.radians(el)
so = bpy.data.objects.new('sun', sun)
so.matrix_world = Vector((-math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(so)
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.55, .66, .85, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', {'stages': .55, 'shaft': .55}.get(VIEW, .07)
w.node_tree.links.new(lp.outputs['Is Diffuse Ray'], mul.inputs[0])
w.node_tree.links.new(mul.outputs['Value'], bg.inputs[1])
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        for v in pr.devices:
            v.use = v.type == kind
        sc.cycles.device = 'GPU'
        break
    except TypeError:
        continue
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = (40 if FAST else 170), True, 5
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 60 if FAST else 100
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 90
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
eye, look, fov, ex = {
    'meso': ((77.0, -123.0, 2.5), (48.5, -20, -5.4), 76, 1.05),
    'dock': ((53.0, -62.7, 1.72), (57.7, -67.0, 2.35), 76, .9),
    'stages': ((-36, -232, 172), (24, -14, 13), 30, .2),
    'flow': ((-36, -232, 172), (24, -14, 13), 30, .0),
    'shaft': ((-62, -200, 74), (20, 48, -1.6), 30, .2),
}[VIEW]
cam.angle, cam.clip_start, cam.clip_end = math.radians(fov), .05, 300000
if VIEW == 'meso':                    # the eye of a man who stands on the foot of the wall
    eye = (eye[0], eye[1], ground(eye[0], eye[1])[0] + 2.1)
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if VIEW in ('stages', 'flow'):
    cam.type, cam.ortho_scale = 'ORTHO', 258
if VIEW == 'shaft':
    cam.type, cam.ortho_scale = 'ORTHO', 206
if VIEW in ('stages', 'shaft'):
    tint = {1: (.30, .055, .045), 2: (.17, .25, .12), 3: (.05, .20, .42), 4: (.70, .30, .02), 5: (.85, .85, .82)}
    for st, c in tint.items():
        m = bpy.data.materials.new('st%d' % st)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Roughness'].default_value = .7
        if st == 5:
            b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (1, 1, 1, 1), .5
        for o in K.TAKEN.get(st, ()):
            if o.data.materials[0].name.startswith(('lane', 'vein', 'inside', 'warm', 'cold', 'amber', 'cyan', 'slat')):
                continue
            o.data.materials.clear()
            o.data.materials.append(m)
if VIEW == 'flow':
    X = K.glass()
    C = {'ore': (.80, .30, .08), 'gap': (.95, .05, .03), 'hand': (.95, .62, .12), 'supply': (.12, .50, .90), 'man': (.45, .90, .50), 'volt': (.75, .40, .95)}
    C = {'f_' + k: K.solid(k, c, .45) for k, c in C.items()}
    for st, obs in K.TAKEN.items():
        for o in obs:
            if o.type == 'FONT' or o.data.materials[0].name in ('lane', 'lane_y', 'dust', 'black', 'slab', 'net', 'rock'):
                o.hide_render = True
                continue
            o.data.materials.clear()
            o.data.materials.append(C.get(st, X))
    for o in bpy.data.objects:
        if o.name.startswith(('ink', 'near', 'stones')):
            o.hide_render = True
    bg.inputs[0].default_value = (.0065, .0105, .0150, 1)
    w.node_tree.links.remove(bg.inputs[1].links[0])
    bg.inputs[1].default_value = 1
    sc.cycles.transparent_max_bounces = 96
    sc.view_settings.view_transform, sc.view_settings.look = 'Standard', 'None'
if not DRAWN:
    far.glows()
    far.country(G_['dust'](), eye)
    for o in bpy.data.objects:
        if o.name.startswith('country'):         # it begins beyond the crater
            o.location.z -= 2.0
    g = Vector(look) - Vector(eye)
    way_ = lambda t, up=0.0: Vector((math.cos(math.atan2(g.y, g.x) - math.radians(t)) * math.cos(up), math.sin(math.atan2(g.y, g.x) - math.radians(t)) * math.cos(up), math.sin(up)))
    far.stars(eye)
    if VIEW == 'meso':
        far.planet(Vector(eye) + way_(-21, math.radians(9.6)) * 120000, 120000 * math.tan(math.radians(5.6)), so.matrix_world.to_3x3() @ Vector((0, 0, 1)))
sc.view_settings.exposure = ex if VIEW != 'flow' else 0
sc.render.filepath = os.path.join(OUT, 'rudny-%s.jpg' % VIEW)
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
x, y = SHAFT[0], -SHAFT[1]
marks = {'vein': P(79, 78, 4.2), 'scales': P(78.8, 48.7, 1.1), 'dugout': P(66.0, 104.6, 2.6), 'pad1': P(0, 66, .2), 'head': (x, y - 4.4, 24), 'free': (x, y - 3.8, 34), 'hoist': (30, 41, 9), 'gallery': (-12, 46.6, 16.5), 'bins': P(-20, 17, 11), 'spouts': P(-17.9, 23.5, 4.0),
         'command': P(0, -10, 5), 'tanks': P(-41, 31, 19.5), 'racks': P(-29.5, 66, 11.4), 'belt': P(4, 24.4, 9), 'stack': P(30, 14, 8.2), 'docks': P(63.5, 84, 0), 'loader': P(56.5, 69, 6.5), 'train': P(59.5, 80, 3.2), 'spheres': P(49, 20, 17.6), 'solar': P(60, -34, 3), 'road': P(112, 40, .1),
         'gate': P(1.1, 36.2, 7.2), 'shields': P(-6.5, 39, 1.6), 'siren': P(-18, -2, 25.4), 'cart': P(44, 32.6, 1.2), 'nobelt': P(44.5, 33, 5.6), 'noeye': (x - 2, y, 53.8), 'heap': P(-50, -38, 9), 'ox': P(66, 27.4, 3),
         'wheels': (WHEEL[0], y, WHEEL[1]), 'last': (x, y, 45.5), 'teeth': (x + 1.2, y, 33), 'dump': (1.8, 48, 16), 'cage': (x, y + 1, 1.8), 'bar0': (x - 9.5, y - 5, 14.4), 'bar1': (x - 9.5, y - 5, 39.4), 'bar2': (x - 11.5, y - 5, 14.4), 'bar3': (x - 11.5, y - 5, 18.5), 'ghost': (x, y + 1.1, 41), 'vein_top': (86, y - 2, 5.8), 'drum': (29, 46, 5.4), 'lining': (x - 2.6, y, -12), 'gap': (x, y, -22), 'level': (-20, y, -37), 'face1': (-46, y, -37), 'face2': (64, y, -37), 'face3': (35.5, y, -44), 'stuck': (32, y, -38.4), 'rule': (x - 4.4, y - 4, 31), 'out': (-20, 48, 16),
         'ore1': (-23, 20, 16.6), 'ore2': P(2, 24.4, 8.8), 'ogap': P(43, 32, 2), 'ohand': P(77, 62, 1.5), 'osupply': P(20, 38.3, 1.2), 'oman': P(-1, 33, .8), 'ovolt': P(44, -30, 3.6), 'oout': P(100, 40, 2)}
json.dump({k: [round(v, 4) for v in world_to_camera_view(sc, co, Vector(p))[:2]] for k, p in marks.items()}, open(os.path.join(OUT, 'marks-rudny-%s.json' % VIEW), 'w'))
bpy.ops.render.render(write_still=True)
print('SHOT', VIEW, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
