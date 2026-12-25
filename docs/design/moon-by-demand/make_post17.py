"""The post «17» on the ore road, a hundred metres of it, built in the order in which the base grew.

    blender -b --factory-startup -P make_post17.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: meso, door, mend, cab, box, night, stages; with the ore train: train, joint, plan. x is across the road, y along it to «Рудный-7», z up, metres.
Stage 1: before the standard. 2: the war, standard modules. 3: peace, trade. 4: now. Only a look: no game file reads it.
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
import parts as K  # noqa: E402
import people as men  # noqa: E402
import soil  # noqa: E402
import train as ore  # noqa: E402
from parts import box, cut, guts, hexa, hose, lightbar, loft, move, prism, put, shell, skin, slab, spin, text, tube  # noqa: E402
import far  # noqa: E402
import wreck  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, TRUCK, VIEW = ARG[0], ARG[1], ARG[2]
FAST = '--fast' in ARG
NIGHT = VIEW == 'night'
R = random.Random(5)
E4 = Matrix.Identity(4)
T_ = Matrix.Translation

A, ROW = .6, .6 * math.sqrt(3) / 2
HALF, POCKET, POCKET_W = 19 * ROW / 2, (36, 76), 7 * ROW
BERM_AT, BERM_W = HALF + .5 + 1.4, 2.8
MAST_AT = HALF + .5 + BERM_W + 1.35


def frame(o, n, v=(0, 0, 1)):
    """A wall's frame: out of the wall n, up v."""
    n, v = Vector(n).normalized(), Vector(v)
    u = v.cross(n).normalized()
    v = n.cross(u)
    return Matrix(((u.x, v.x, n.x, o[0]), (u.y, v.y, n.y, o[1]), (u.z, v.z, n.z, o[2]), (0, 0, 0, 1)))


def stage(i):
    K.STAGE[0] = i


# ---- the module of the war years: cells between deep joints

def rrect(W, H, r, n=6, k=1.0):
    P = []
    for cx, cz, a in ((W - r, H - r, 0), (-W + r, H - r, 1), (-W + r, r, 2), (W - r, r, 3)):
        for i in range(n + 1):
            t = (a + i / n) * math.pi / 2
            P.append(((cx + r * math.cos(t)) * k, (cz - H / 2 + r * math.sin(t)) * k + H / 2))
    return P


def module(F, L, W, H, r, cells, pal, gap=.24, door=None):
    """Lies along y from 0 to L, its floor at z 0."""
    def ring(y, k=1.0):
        return [tuple(F @ Vector((x, y, z))) for x, z in rrect(W, H, r, k=k)]
    loft('black', [ring(0, .93), ring(L, .93)], caps=True)
    step = (L - gap * (cells - 1)) / cells
    for c in range(cells):
        a = c * (step + gap)
        b = a + step
        # The corners: bent plates, split along the cell.
        for q in range(4):
            cx, cz = ((W - r, H - r), (-W + r, H - r), (-W + r, r), (W - r, r))[q]
            cut = [a, a + step * R.choice((.4, .55, .7)), b]
            for y0, y1 in zip(cut, cut[1:]):
                y0, y1 = y0 + .008, y1 - .008
                P = []
                for y, d in ((y0, -.05), (y0, 0), (y1, 0), (y1, -.05)):
                    P.append([tuple(F @ Vector((cx + (r + d) * math.cos((q + i / 6) * math.pi / 2), y, cz + (r + d) * math.sin((q + i / 6) * math.pi / 2)))) for i in range(7)])
                put(pal[1] if R.random() < .22 else pal[0], [v for p in P for v in p],
                    [(j * 7 + i, j * 7 + i + 1, (j + 1) * 7 + i + 1, (j + 1) * 7 + i) for j in range(3) for i in range(6)], None)
        for s in (-1, 1):
            if door and s == -1 and a - .1 < door[1] and b + .1 > door[0]:
                continue
            side = F @ frame((s * W, a if s > 0 else b, r), (s, 0, 0))
            if s == -1 and door:
                service(side, step, H - 2 * r, c)
            else:
                skin(side, step, H - 2 * r, pal)
        skin(F @ frame((W - r, a, H), (0, 0, 1), (-1, 0, 0)), step, 2 * (W - r), (pal[0], 'grey', pal[2]), .6)
        slab('dark', -W + r, W - r, a, b, -.02, .06, F)
        if c < cells - 1:
            # The joint: a dark hoop, clamps, a bundle of lines.
            m = b + gap / 2
            loft('dark', [ring(b, .945), ring(b + gap, .945)])
            for y in (b + .03, b + gap - .03):
                loft('slate', [ring(y - .025, .965), ring(y - .025, .985), ring(y + .025, .985), ring(y + .025, .965)])
            for s in (-1, 1):
                for z in (r * .9, H * .5, H - r * .9):
                    box('steel' if z == H * .5 else 'dark', (.10, gap + .10, .20), F @ move(s * (W - .02), m, z), .02)
                    box('dark', (.05, .07, .10), F @ move(s * (W + .035), m, z), .012)
                for k in range(3):
                    x = s * (W - .045)
                    y = m + (k - 1) * .05
                    hose(R.choice(('rubber', 'cable', 'rubber')), [(x, y, .25), (x + s * .02, y, H * .35), (x, y + .01, H * .62), (x - s * .03, y, H - .35), (x - s * .4, y, H - .02)], .016, F)
            tube('steel', (-W + .5, m, H + .02), (W - .5, m, H + .02), .035, F)


def lid(F, x0, y0, x1, y1, m, kind, word=''):
    """One lid of the service side: what is behind it can be seen from its shape."""
    g = .011
    x0, y0, x1, y1 = x0 + g, y0 + g, x1 - g, y1 - g
    w, h, cx, cy = x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2
    if kind in ('niche', 'coil', 'vent'):
        e = .032
        for a in ((x0, y0, x1, y0 + e), (x0, y1 - e, x1, y1), (x0, y0 + e, x0 + e, y1 - e), (x1 - e, y0 + e, x1, y1 - e)):
            slab(m, a[0], a[2], a[1], a[3], -.15, .008, F, .006)
        if kind == 'niche':
            guts(F, x0 + e, y0 + e, x1 - e, y1 - e, 0)
        elif kind == 'vent':
            n = int((h - 2 * e) / .062)
            for i in range(n):
                box('slate', (w - 2 * e, .010, .070), F @ move(cx, y0 + e + (h - 2 * e) * (i + .5) / n, -.030) @ spin(.75, 'X'), .003)
            for x in (x0 + w * .33, x0 + w * .67):
                slab(m, x - .012, x + .012, y0 + e, y1 - e, -.03, .004, F, .003)
        else:      # a coil of the thread, always in sight
            slab('black', x0, x1, y0, y1, -.16, -.14, F, 0)
            for i in range(5):
                q = min(w, h) * (.40 - i * .014)
                hose('cable', [(cx + q * math.cos(t), cy + q * math.sin(t), -.10 + i * .020) for t in (j * math.tau / 16 for j in range(17))], .015, F)
            for t in (.6, 2.7, 4.7):
                box('dark', (.05, .10, .13), F @ move(cx + min(w, h) * .37 * math.cos(t), cy + min(w, h) * .37 * math.sin(t), -.06) @ spin(t), .01)
    else:
        slab(m, x0, x1, y0, y1, -.045, 0, F, .010)
        K.bolts(F, x0 + .035, y0 + .035, x1 - .035, y1 - .035, 0)
    if kind == 'port':       # a filler: a collar, a cap on a chain, a small dial
        o = F @ move(cx - w * .16, cy - .02, 0)
        tube('steel', (0, 0, -.01), (0, 0, .035), .105, o, 28)
        tube('dark', (0, 0, .03), (0, 0, .055), .088, o, 28)
        for i in range(4):
            box('steel', (.030, .205, .022), o @ move(0, 0, .060) @ spin(i * math.pi / 4), .006)
        hose('steel', [(.09, -.02, .04), (.15, -.09, .02), (.20, -.03, .012)], .006, o)
        tube('dark', (w * .34, .06, -.01), (w * .34, .06, .022), .040, o, 22)
        tube('white', (w * .34, .06, .02), (w * .34, .06, .024), .032, o, 22)
        box('red', (.004, .026, .002), o @ move(w * .34, .068, .026) @ spin(-.7), 0)
    if kind == 'plug':       # two sockets under a hinged flap
        slab('dark', x0 + .07, x1 - .07, y0 + .10, y1 - .14, -.002, .020, F, .012)
        for x in (cx - w * .17, cx + w * .17):
            tube('steel', (x, cy - .03, .01), (x, cy - .03, .040), .058, F, 24)
            tube('black', (x, cy - .03, .035), (x, cy - .03, .043), .044, F, 24)
        slab('ochre', x0 + .06, x1 - .06, y1 - .15, y1 - .12, .0, .13, F, .008)
    if kind == 'door':       # opened by the hand: hinges, a sunk grip, a lit hair at the lock
        slab(m, x0 + .05, x1 - .05, y0 + .05, y1 - .05, -.002, .016, F, .010)
        for y in (y0 + h * .2, y0 + h * .8):
            tube('steel', (x0 + .012, y - .06, .012), (x0 + .012, y + .06, .012), .016, F, 12)
        slab('black', x1 - .16, x1 - .08, cy - .10, cy + .10, .010, .017, F, 0)
        tube('steel', (x1 - .12, cy - .08, .030), (x1 - .12, cy + .08, .030), .010, F, 10)
        box('green', (.005, .024, .002), F @ move(x1 - .065, cy, .017), 0)
    if kind == 'rungs':
        for i in range(int(h / .30) + 1):
            y = y0 + .10 + i * .30
            hose('steel', [(cx - .17, y, 0), (cx - .17, y, .09), (cx + .17, y, .09), (cx + .17, y, 0)], .014, F, 8, 4)
    if word:
        text(word, .034, 'black' if m in ('white', 'grey') else 'white', F @ move(x0 + .075, y1 - .075, .0172 if kind == 'door' else .0012), 'LEFT')


def service(F, w, h, cell):
    """The two cells that look to the road. The nearer one feeds the shelter, the farther one keeps the tools of the road."""
    slab('black', 0, w, 0, h, -.17, -.15, F, 0)
    if cell == 0:
        P = ((0, 0, .34, .62, 'white', 'port', 'ВОДА'), (.34, 0, .66, .62, 'white', 'port', 'ВОЗДУХ'), (.66, 0, 1, .62, 'grey', 'plug', 'ТОК'),
             (0, .62, .64, 1.24, 'army', 'vent', ''), (.64, .62, 1, h, 'white', 'door', 'АПТЕЧКА'), (0, 1.24, .22, h, 'army', 'niche', ''), (.22, 1.24, .64, h, 'white', 'plain', ''))
    else:
        P = ((0, 0, .30, h, 'army', 'rungs', ''), (.30, 0, .72, .92, 'white', 'coil', ''), (.72, 0, 1, .92, 'white', 'door', 'ВСТАВКИ'),
             (.30, .92, .78, h, 'grey', 'door', 'ИНСТРУМЕНТ'), (.78, .92, 1, h, 'army', 'niche', ''))
    for x0, y0, x1, y1, m, kind, word in P:
        lid(F, x0 * w, y0, x1 * w, y1, m, kind, word)


def nose(F, W, H, r, pal, deep=.55, k=.80):
    """The rounded end of a module, out to +y."""
    def ring(y, q):
        return [tuple(F @ Vector((x, y, z))) for x, z in rrect(W, H, r, k=q)]
    loft('dark', [ring(-.02, .94), ring(.10, .94)])
    loft(pal[0], [ring(.10, .94), ring(.10, 1.0), ring(.30, 1.0), ring(deep, k), ring(deep, k * .80)])
    w, h = 2 * W * k * .80 - .5, H * k * .80 - .5
    loft('dark', [ring(deep, k * .80), ring(deep - .12, k * .80)])
    prism('black', [(x, z) for x, z in rrect(W, H, r, k=k * .82)], -deep + .12, -deep + .14, F @ spin(math.pi / 2, 'X'))
    skin(F @ frame((w / 2, deep - .06, H / 2 - h / 2), (0, 1, 0)), w, h, pal, .38, seed=3)


def legs(F, y, W, lift):
    for s in (-1, 1):
        G = F @ move(s * (W - .55), y, 0)
        box('dark', (.46, .52, .16), G, .03)
        box('slate', (.30, .34, lift - .12), G @ move(0, 0, -lift / 2 + .02), .03)
        box('steel', (.20, .24, lift * .5), G @ move(0, 0, -lift + .30), .01)
        box('dark', (.62, .66, .09), G @ move(0, 0, -lift + .05), .03)
        for q in (-.26, .26):
            tube('steel', (0, q, -.10), (s * .05, q * 1.02, -lift + .12), .022, G)
            tube('brass', (0, q, -.10), (s * .03, q * 1.01, -lift * .55), .034, G)


def octagon(w, h, c, y=0.0):
    return [(-w + c, y), (w - c, y), (w, y + c), (w, y + h - c), (w - c, y + h), (-w + c, y + h), (-w, y + h - c), (-w, y + c)]


def entrance(F, W, H, lift, pal, yc, wide=2.3):
    """The way in, to -x: a thick frame, a hood, an eight-sided door, steps between two arms."""
    G = F @ move(-W, yc, 0) @ spin(math.pi)      # now +x goes out of the wall
    side_on = spin(math.pi / 2, 'X')
    d = .85
    for s in (-1, 1):
        # The jamb: layers, a slot with machinery on its front.
        slab(pal[0], -.35, d - .18, s * wide / 2 - .22, s * wide / 2 + .22, -.12, H + .10, G, .05)
        slab('dark', d - .19, d - .10, s * wide / 2 - .19, s * wide / 2 + .19, .0, H - .1, G, .03)
        for z0, z1 in ((.05, .72), (1.42, 2.12), (2.20, H - .15)):
            slab(pal[1] if z0 < 1 else pal[0], d - .11, d - .05, s * wide / 2 - .17, s * wide / 2 + .17, z0, z1, G, .018)
        guts(G @ frame((d - .05, s * wide / 2 - .15, .80), (1, 0, 0)), .01, .01, .29, .54, .10)
        skin(G @ frame((-.33 if s < 0 else d - .22, s * (wide / 2 + .225), .02), (0, s, 0)), d + .11, H - .05, pal, .4)
    # The hood: its brow leans forward.
    P = [(-.35, H - .28), (d - .02, H - .28), (d + .16, H - .10), (d + .02, H + .34), (d - .30, H + .44), (-.35, H + .40)]
    prism(pal[0], P, -wide / 2 - .26, wide / 2 + .26, G @ side_on)
    for s in (-1, 1):
        prism(pal[1], [(x + .012, z) for x, z in P], s * (wide / 2 + .24) - .06, s * (wide / 2 + .24) + .06, G @ side_on)
    n = Vector((.44, 0, .14)).normalized()
    B = G @ frame((d + .141 + n.x * .012, -.95, H - .04 + n.z * .012), n)
    slab('slate', 0, 1.9, .02, .34, -.02, .010, B, .01)
    slab('black', .06, .80, .09, .27, 0, .014, B, .004)
    text('УКРЫТИЕ 17', .085, 'white', B @ move(.12, .18, .016), 'LEFT')
    slab(pal[0], .86, 1.40, .09, .27, 0, .018, B, .006)
    slab('dark', 1.46, 1.84, .09, .27, 0, .012, B, .004)
    # The recess: ribs, one narrow lamp, the door.
    slab('black', -.12, -.10, -wide / 2, wide / 2, 0, H, G, 0)
    for i in range(3):
        x = .08 + i * .24
        for s in (-1, 1):
            slab('dark', x - .04, x + .04, s * (wide / 2 - .30) - .07, s * (wide / 2 - .30) + .07, 0, H - .3, G, .02)
        slab('dark', x - .04, x + .04, -wide / 2 + .2, wide / 2 - .2, H - .42, H - .28, G, .02)
    box('warm', (.05, .42, .018), G @ move(.36, 0, H - .425), .004)
    face = G @ frame((-.10, 0, 0), (1, 0, 0))
    prism('slate', octagon(.84, 2.34, .34, .03), 0, .10, face)
    prism('black', octagon(.74, 2.16, .30, .11), .02, .104, face)
    for s in (-1, 1):   # two leaves that meet in a broken line
        j = .012 * s
        P = [(j, .16), (s * .42, .16), (s * .69, .43), (s * .69, 1.92), (s * .42, 2.19), (j, 2.19), (j, 1.5), (j - .10, 1.36), (j - .10, 1.0), (j, .86)]
        prism('white', P, .10, .135, face)
        slab('grey', *sorted((s * .20, s * .60)), 1.50, 1.92, .13, .15, face, .02)
        slab('grey', *sorted((s * .20, s * .60)), .46, .80, .13, .15, face, .02)
        for i in range(3):
            box('ochre', (.10, .022, .004), face @ move(s * .26, 1.32 - i * .045, .137) @ spin(s * .7), .001)
    box('dark', (.12, .20, .05), face @ move(.98, 1.18, .02), .012)
    box('green', (.03, .008, .004), face @ move(.98, 1.24, .046), .001)
    # Steps and the two arms.
    run, n = 1.9, 6
    for i in range(n):
        x, z = d + .02 + run * (i + .5) / n, -lift * (i + .6) / n
        slab('dark', x - .13, x + .15, -.82, .82, z - .05, z, G, .012)
        slab('steel', x + .125, x + .155, -.80, .80, z - .035, z + .004, G, .004)
    for s in (-1, 1):
        Q = G @ move(0, s * 1.02, 0) @ side_on
        prism('slate', [(d - .25, -.32), (d + run + .10, -lift - .02), (d + run + .42, -lift - .02), (d + .10, .02), (d - .25, .02)], -.13, .13, Q)
        prism(pal[0], [(d - .20, .10), (d + .16, .10), (d + 1.32, -.54), (d + 1.32, -.24), (d + 1.12, -.02), (d + .16, .52), (d - .20, .52)], -.17, .17, Q)
        prism(pal[1], [(d + .22, .20), (d + 1.10, -.29), (d + 1.10, -.16), (d + .22, .34)], -.182, .182, Q)
        end = G @ frame((d + 1.325, s * 1.02 - .11, -.50), (1, 0, 0))
        slab('dark', 0, .22, 0, .24, 0, .02, end, .01)
        box('warm', (.05, .09, .006), end @ move(.11, .13, .022), .002)


def roofkit(F, H):
    """What was bolted on top: the radio block with its fin, two curved radiators, tanks, a tray of lines."""
    G = F @ move(.55, 1.1, H)
    box('dark', (.8, .8, .10), G @ move(0, 0, .04), .02)
    for x in (-.22, .22):
        for y in (-.22, .22):
            tube('steel', (x, y, .05), (x * .9, y * .9, .7), .028, G)
    for z in (.25, .5):
        tube('steel', (-.22, -.22, z), (.22, .22, z + .2), .016, G)
        tube('steel', (.22, -.22, z), (-.22, .22, z + .2), .016, G)
    slab('grey', -.30, .30, -.30, .30, .70, 1.95, G, .04)
    for n, u in (((1, 0, 0), (.306, -.27)), ((-1, 0, 0), (-.306, .27)), ((0, 1, 0), (.27, .306)), ((0, -1, 0), (-.27, -.306))):
        skin(G @ frame((u[0], u[1], .74), n), .54, 1.17, ('slate', 'grey', 'ochre'), .24, open_=.35)
    P = [(-.42, .55), (-.10, .62), (.10, 2.2), (.02, 2.75), (-.22, 2.75), (-.42, 2.3)]
    up = G @ spin(math.pi / 2, 'X')
    prism('white', P, .33, .40, up)
    prism('ochre', [(-.405, 1.75), (.035, 1.75), (.06, 1.95), (-.405, 1.95)], .328, .404, up)
    for x, h in ((-.12, 1.5), (.15, .9)):
        tube('steel', (x, 0, 1.95), (x, 0, 1.95 + h), .010, G, 6, .004)
    box('red', (.03, .03, .03), G @ move(-.12, 0, 3.47), .004)
    for i in range(2):
        L = []
        for j in range(9):
            t = j / 8
            x, z = .85 * math.sin(t * 1.35) - .5, .15 + 1.15 * t
            L.append([(x, 0, z), (x + .05, 0, z), (x + .05, .5, z), (x, .5, z)])
        B = F @ move(-.45, 3.05 + i * .72, H)
        loft('bronze2', [[tuple(B @ Vector(v)) for v in r] for r in L], caps=True)
        slab('dark', -.62, -.02, 0, .5, -.02, .16, B, .02)
    for i in range(3):
        y = 5.0 + i * .62
        tube('white' if i else 'grey', (-.85, y, H + .32), (.85, y, H + .32), .26, F, 22)
        for x in (-.9, .9):
            tube('dark', (x - .06, y, H + .32), (x + .06, y, H + .32), .20, F, 16)
        for x in (-.45, .45):
            tube('slate', (x - .04, y, H + .32), (x + .04, y, H + .32), .275, F, 22)
    slab('dark', -.95, .95, 4.68, 6.60, H, H + .08, F, .02)
    slab('white', -.60, .60, 4.66, 6.62, H + .56, H + .62, F, .02)
    for x in (-1.0, -.92, -.84):
        hose('rubber', [(x, .3, H + .05), (x, 2.4, H + .06), (x + .1, 4.4, H + .06), (x + .1, 6.6, H + .06)], .022, F)


def collar(F, W, H, r, zr, deep=1.0):
    """The adapter: the standard on one side, the hull of the first ones on the other; plates that slide over each other."""
    sq = rrect(W, H, .62, k=.92)
    P = [Vector(p) for p in cut(wreck.W, wreck.H, wreck.C)]

    def hull(a):
        d = Vector((math.cos(a), math.sin(a)))
        for p, q in zip(P, P[1:] + P[:1]):
            e = q - p
            k = d.x * e.y - d.y * e.x
            if abs(k) > 1e-9:
                t, u = (p.x * e.y - p.y * e.x) / k, (p.x * d.y - p.y * d.x) / k
                if t > 0 and -1e-6 <= u <= 1 + 1e-6:
                    return d * t
        return d * r

    def ring(t, k=1.0):
        q = []
        for x, z in sq:
            c = hull(math.atan2(z - H / 2, x))
            m = 0 if t < .13 else (t - .12) / .88
            q.append(tuple(F @ Vector(((x * (1 - m) + c.x * m) * k, deep * t, (z - H / 2) * (1 - m) * k + H / 2 * (1 - m) + (c.y * k + zr) * m))))
        return q[::-1]
    loft('dark', [ring(0, .97), ring(1.0, .97)])
    for i, m in enumerate(('ochre', 'slate', 'ochre', 'slate')):
        a = .02 + i * .245
        loft(m, [ring(a, .97), ring(a, 1.035), ring(a + .20, 1.035), ring(a + .20, .97)])
    for x, z in sq[::2]:
        box('steel', (.09, .10, .09), F @ move(x * 1.04, .06, (z - H / 2) * 1.04 + H / 2), .015)
    for s in (-1, 1):
        for k in range(3):
            z = 1.0 + k * .16
            hose(('rubber', 'cable', 'rubber')[k], [(s * (W - .02), -.35, z), (s * (W + .20), -.05, z + .05), (s * (W + .16), .5, z - .10), (s * (r + .24), deep + .25, z - .05), (s * (r + .04), deep + .5, z)], .028 - k * .005, F)


# ---- the small things of a stop

def crate(F, w, d, h, m='grey', lit=False):
    """A crate of the standard: a dark bone with cut edges, a shell on each side, locks at the corners."""
    q = min(w, d, h)
    c = q * .13
    prism('dark', cut(w * .97, d * .97, c), .03, h * .985, F)
    for n, a, b, o in (((0, -1, 0), w, h, (0, -d / 2, h / 2)), ((0, 1, 0), w, h, (0, d / 2, h / 2)), ((1, 0, 0), d, h, (w / 2, 0, h / 2)), ((-1, 0, 0), d, h, (-w / 2, 0, h / 2))):
        G = F @ frame(o, n)
        shell(G @ move(0, 0, -.020), cut(a * .84, b * .80, q * .17), q * .045, m, q * .018)
        prism('dark', cut(a * .40, b * .24, q * .06, 0, b * .10), q * .015, q * .030, G)
        hose('steel', [(-a * .12, b * .08, q * .02), (-a * .12, b * .08, q * .07), (a * .12, b * .08, q * .07), (a * .12, b * .08, q * .02)], q * .012, G, 6, 4)
        prism('cyan' if lit else 'black', cut(a * .16, b * .020, .002, a * .22, -b * .26), q * .022, q * .028, G)
    shell(F @ move(0, 0, h - .015), cut(w * .84, d * .84, q * .17), q * .045, m, q * .018)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (.07, .93):
                shell(F @ move(x * (w / 2 - c * .52), y * (d / 2 - c * .52), h * z - q * .06) @ spin(math.pi / 4), cut(c * 1.5, c * 1.5, c * .3), q * .13, 'slate', .006)


def beacon(F, lamp_='warm'):
    """The low post at a corner of the yard: a cut blade, a slit of light on the side of the wheels."""
    shell(F, cut(.42, .42, .11), .10, 'slate', .014)
    prism('dark', [(-.10, .08), (.10, .08), (.13, .50), (.05, 1.00), (-.05, 1.00), (-.13, .50)], -.055, .055, F @ spin(math.pi / 2, 'X'))
    for s in (-1, 1):
        G = F @ frame((0, s * .055, 0), (0, s, 0))
        shell(G, [(-.085, .14), (.085, .14), (.105, .50), (.075, .66), (-.075, .66), (-.105, .50)], .028, 'grey', .010)
        prism(lamp_, cut(.075, .030, .008, 0, .80), .0, .006, G)
        for i in range(2):
            prism('ochre', [(-.05 + i * .045, .22), (-.02 + i * .045, .22), (.015 + i * .045, .30), (-.015 + i * .045, .30)], .026, .0295, G)
    if lamp_ == 'amber':
        prism('amber', cut(.09, .10, .02), 1.0, 1.035, F)


def tile_outline(up, shrink, n=8):
    P = [Vector((-A / 2, -ROW / 3)), Vector((A / 2, -ROW / 3)), Vector((0, 2 * ROW / 3))]
    if not up:
        P = [-p for p in P]
    out = []
    for i in range(3):
        a, b = P[i], P[(i + 1) % 3]
        d = b - a
        nor = Vector((d.y, -d.x)).normalized()
        out += [(a + d * (j / n) + nor * (.042 * math.sin(math.tau * j / n))) * (1 - shrink) for j in range(n)]
    return out


RINGS = {}


def tile(F, up, tint=None):
    n = 24
    if up not in RINGS:
        o, q = tile_outline(up, .022), [p * .36 for p in tile_outline(up, 0)]
        RINGS[up] = [(p.x, p.y, z) for ring, z in ((o, -.06), (o, -.007), ([p * .975 for p in o], 0), ([p * 1.09 for p in q], 0), (q, -.007), (q, -.06)) for p in ring]
    put('glassy', RINGS[up], [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(5) for j in range(n)], F, own=tint)


def lamp(kind, F, power, color, angle=2.0, size=.05):
    d = bpy.data.lights.new('l', kind)
    d.energy, d.color = power, color
    if kind == 'AREA':
        d.size = size
    else:
        d.shadow_soft_size = size
    if kind == 'SPOT':
        d.spot_size, d.spot_blend = angle, .6
    o = bpy.data.objects.new('l', d)
    o.matrix_world = F
    o.visible_camera = False
    bpy.context.collection.objects.link(o)


def truck(F, lights=True):
    """The «Вол» of the game as it is: its drawing is another session's work."""
    d = np.load(os.path.join(TRUCK, 'truck.npz'))
    surf = json.load(open(os.path.join(TRUCK, 'surfaces.json')))
    live = dict(paint='#e0ddd5', paint2='#3b444c', accent='#f2b52a', rim='#c6cace', inkAccent='#f2b52a')
    me = bpy.data.meshes.get('truck')
    if not me:
        me = bpy.data.meshes.new('truck')
        me.from_pydata([(float(x), float(-z), float(y)) for x, y, z in d['pos']], [], d['idx'].tolist())
        used, slot = {}, []
        for k in d['surf'][d['idx'][:, 0]]:
            k = int(k)
            if k not in used:
                n, c, r, mt = surf[k]
                m = bpy.data.materials.new('v_' + n)
                m.use_nodes = True
                b = m.node_tree.nodes['Principled BSDF']
                b.inputs['Base Color'].default_value = (*hexa(live.get(n, c)), 1)
                b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = r, mt
                g = {'headL': ((1, .93, .8), 7), 'headR': ((1, .93, .8), 7), 'tailL': ((1, .05, .02), 3), 'tailR': ((1, .05, .02), 3)}.get(n)
                if g:
                    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*g[0], 1), g[1]
                used[k] = len(used)
                me.materials.append(m)
            slot.append(used[k])
        me.polygons.foreach_set('material_index', slot)
    o = bpy.data.objects.new('truck', me)
    o.matrix_world = F
    bpy.context.collection.objects.link(o)
    if lights:
        for x in (-.95, .95):
            lamp('SPOT', F @ move(x, 4.75, 1.05) @ spin(math.pi / 2 - .08, 'X'), 900 if not NIGHT else 14000, (1, .94, .84), .85, .08)


# ---- masts

def mast_new(s, side, name, lit=True, opened=False):
    """Stage 4: a clamped foot, a bent box spine with its lines in a groove, a flat head."""
    F = move(side * MAST_AT, s, 0) @ spin(0 if side < 0 else math.pi)  # +x to the road
    box('dark', (1.0, .8, .14), F @ move(0, 0, .07), .04)
    box('slate', (.52, .46, .34), F @ move(0, 0, .30), .05)
    for x in (-.38, .38):
        for y in (-.28, .28):
            box('steel', (.09, .09, .10), F @ move(x, y, .17), .015)
        box('grey', (.12, .30, .22), F @ move(x * .82, 0, .26), .03)
    P = [(0, .40), (.03, 2.0), (.12, 3.6), (.42, 5.0), (.95, 5.85)]
    for i, ((x0, z0), (x1, z1)) in enumerate(zip(P, P[1:])):
        w = .30 - i * .035
        G = F @ move((x0 + x1) / 2, 0, (z0 + z1) / 2) @ spin(math.atan2(x1 - x0, z1 - z0), 'Y')
        L = math.dist((x0, z0), (x1, z1))
        box('dark', (w * .72, w * .55, L + .03), G, .02)
        for y in (-1, 1):
            box('white' if i % 2 == 0 else 'grey', (w, w * .24, L - .05), G @ move(0, y * w * .38, 0), .02)
        box('slate', (w * .9, w * 1.12, .10), G @ move(0, 0, -L / 2), .02)
        hose('rubber', [G @ Vector((-w * .36, 0, -L / 2)), G @ Vector((-w * .40, .01, 0)), G @ Vector((-w * .36, 0, L / 2))], .020)
    H = F @ move(1.25, 0, 5.98) @ spin(.12, 'Y')
    box('white', (.86, .30, .07), H, .025)
    box('dark', (.70, .22, .05), H @ move(.02, 0, -.045), .012)
    for i in range(3):
        box('warm' if lit else 'black', (.14, .05, .008), H @ move(-.18 + i * .2, 0, -.072), .002)
    box('dark' if lit else 'amber', (.10, .16, .12), F @ move(.90, 0, 6.03), .02)
    if not lit:
        lamp('POINT', F @ move(.55, 0, 6.35), 60, (1, .30, .03), size=.05)
    if lit:
        lamp('SPOT', H @ move(0, 0, -.12) @ spin(-.22, 'Y'), 520 if not NIGHT else 7000, (1, .80, .58), 2.1, .10)
    for y in (-1, 1):
        B = F @ frame((.10, y * .13, 1.95), (0, y, 0))
        slab('slate', -.09, .09, 0, .11, 0, .012, B, .004)
        text(name, .058, 'white', B @ move(0, .055, .014))
    cabinet(F @ move(-.27, 0, 1.22), name, opened)
    for y in (-.10, .10):
        hose('rubber', [(-.27, y, .88), (-.29, y, .60), (-.18, y * 2.2, .30), (.30, y * 3.4, .17), (.86, y * 3.4, .10)], .024, F)


def cabinet(F, name, opened):
    """The box at the hand: no paper in it. What the hand does next is the only thing that shines."""
    slab('slate', -.10, .10, -.25, .25, -.36, .36, F, .03)
    G = F @ frame((-.11, 0, 0), (-1, 0, 0))     # x to the right hand of him who looks, y up, z to him
    if not opened:
        slab('white', -.23, .23, -.34, .34, 0, .035, G, .015)
        slab('grey', -.17, .17, -.02, .26, .033, .045, G, .012)
        slab('dark', -.19, -.13, -.20, -.10, .03, .06, G, .012)
        return
    slab('slate', -.25, .25, -.36, .36, -.02, -.01, G, .004)
    for a in ((-.25, -.222, -.36, .36), (.222, .25, -.36, .36), (-.25, .25, .335, .36), (-.25, .25, -.36, -.335)):
        slab('slate', a[0], a[1], a[2], a[3], -.02, .05, G, .008)
    slab('dark', -.215, .215, .215, .325, -.01, .035, G, .008)
    text(name, .026, 'white', G @ move(-.185, .27, .037), 'LEFT')
    box('green', (.018, .005, .003), G @ move(.17, .27, .037), .001)
    # Two threads: the left one to this mast, the right one on to the next. Sleeves, clamps, wires.
    for x in (-.105, .105):
        good = x < 0
        slab('grey', x - .078, x + .078, -.02, .190, -.01, .055, G, .010)
        slab('dark', x - .060, x + .060, .0, .160, .05, .066, G, .006)
        slab('ochre' if good else 'black', x - .042, x + .042, .018, .148, .06, .100, G, .014)
        for i in range(4):
            slab('black', x - .036, x + .036, .034 + i * .028, .040 + i * .028, .0995, .1012, G, 0)
        tube('steel', (x - .054, .012, .122), (x + .054, .012, .122), .0085, G, 10)      # the bail one pulls
        for s in (-1, 1):
            tube('steel', (x + s * .054, .012, .122), (x + s * .054, .070, .066), .0070, G, 10)
        box('green' if good else 'red', (.022, .005, .003), G @ move(x, .176, .0565), .001)
        if not good:   # the guide: a hair of light round the thing to take
            for a in ((x - .069, x + .069, -.012, -.009), (x - .069, x + .069, .165, .168), (x - .069, x - .066, -.012, .168), (x + .066, x + .069, -.012, .168)):
                slab('cyan', a[0], a[1], a[2], a[3], .054, .0575, G, 0)
        for k in range(3):
            dx = (k - 1) * .026
            hose(('cable', 'rubber', 'rubber')[k], [(x + dx, -.02, .025), (x + dx * 1.2, -.09, .055 + .01 * k), (x + dx * 1.6, -.19, .040), (x + dx * 1.2, -.33, .02)], .0095, G)
        slab('steel', x - .05, x + .05, -.150, -.128, -.01, .080, G, .005)
    tube('dark', (0, -.255, -.01), (0, -.255, .040), .046, G, 26)
    tube('grey', (0, -.255, .036), (0, -.255, .048), .036, G, 26)
    box('ochre', (.017, .074, .022), G @ move(0, -.255, .057) @ spin(.6), .005)
    slab('dark', -.20, -.14, -.32, -.26, -.01, .03, G, .006)
    slab('dark', .14, .20, -.32, -.26, -.01, .03, G, .006)
    # The cover: hinged at his left, ribs inside, a holder with two spare fuses.
    C = G @ move(-.255, 0, .03) @ spin(.62, 'Y')
    slab('white', -.47, 0, -.35, .35, -.03, 0, C, .015)
    slab('grey', -.44, -.03, -.32, .32, 0, .012, C, .010)
    for y in (-.22, .06, .26):
        slab('slate', -.42, -.05, y - .012, y + .012, .01, .028, C, .005)
    slab('dark', -.37, -.10, -.18, -.02, .01, .045, C, .010)
    for x in (-.30, -.17):
        slab('ochre', x - .042, x + .042, -.165, -.035, .03, .075, C, .014)
        for i in range(4):
            slab('black', x - .036, x + .036, -.150 + i * .028, -.144 + i * .028, .0745, .0762, C, 0)
    slab('slate', -.33, -.14, .12, .20, .01, .03, C, .006)
    for y in (-.26, .26):
        tube('steel', (.0, y - .05, .0), (.0, y + .05, .0), .013, C, 12)


def mast_old(s, side):
    """Stage 2: a field mast that unfolds from a case: three legs, cut tubes one in another, a ring of light."""
    F = move(side * (MAST_AT + .2), s, 0) @ spin(0 if side < 0 else math.pi) @ spin(.030, 'X')
    for i in range(3):
        G = F @ spin(i * math.tau / 3 + .5)
        prism('army', [(.10, .92), (.20, .98), (.82, .10), (.92, .0), (.70, .0), (.62, .10)], -.045, .045, G @ spin(math.pi / 2, 'X'))
        shell(G @ move(.82, 0, -.02), cut(.30, .26, .07), .06, 'army2', .012)
    for z0, z1, q in ((.55, 2.5, .13), (2.4, 4.3, .100), (4.2, 5.9, .072)):
        tube('army', (0, 0, z0), (0, 0, z1), q, F, 6)
        tube('dark', (0, 0, z1 - .12), (0, 0, z1 + .02), q * 1.28, F, 6)
    case = F @ frame((-.14, 0, 1.32), (-1, 0, 0))
    shell(case, cut(.36, .58, .08), .14, 'army', .014)
    prism('amber' if False else 'cyan', cut(.10, .012, .003, 0, .16), .138, .142, case)
    H = F @ move(.30, 0, 5.92)
    prism('dark', [(-.34, -.07), (.10, -.16), (.42, -.12), (.42, .12), (.10, .16), (-.34, .07)], -.05, .05, H)
    ring = lambda q, z: [tuple(H @ Vector((.62 + q * math.cos(i * math.tau / 8 + .39), q * math.sin(i * math.tau / 8 + .39), z))) for i in range(8)]
    loft('army2', [ring(.22, -.05), ring(.36, -.05), ring(.36, .06), ring(.22, .06)])
    loft('cold', [ring(.255, -.056), ring(.325, -.056)][::-1])
    lamp('SPOT', H @ move(.62, 0, -.14) @ spin(-.2, 'Y'), 260 if not NIGHT else 6000, (.80, .90, 1), 1.9, .08)
    hose('rubber', [(-.20, 0, 1.0), (-.24, .02, .6), (-.05, .3, .14), (.4, .5, .05), (.85, .4, .05)], .02, F)


# ---- the ground

CR = [(R.uniform(-150, 160), R.uniform(-90, 330), R.choice([2, 2, 3, 3, 4, 5, 7, 11, 17])) for _ in range(330)]
CR = [c for c in CR if abs(c[0]) > c[2] + 11.5 and not (0 < c[0] < 36 + c[2] and 22 - c[2] < c[1] < 92 + c[2])]


def sm(a, b, v):
    t = min(1, max(0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def ground(x, y):
    """Height, melted crust, ruts."""
    p = Vector((x, y, 0))
    d, side = abs(x), 1 if x > 0 else -1
    z = 3.0 * noise.noise(p / 60) + 1.1 * noise.noise(p / 18 + Vector((7, 3, 1))) + .24 * noise.noise(p / 3.1) + .06 * noise.noise(p / .7) + .8
    for qx, qy, r in CR:
        if abs(x - qx) < 1.7 * r and abs(y - qy) < 1.7 * r:
            e = math.hypot(x - qx, y - qy) / r
            if e < 1.7:
                z += r * (.20 * (e * e - 1) + .055 if e < 1 else .055 * (1 - (e - 1) / .7) ** 2)
    grow = sm(POCKET[0] - 9, POCKET[0], y) * (1 - sm(POCKET[1], POCKET[1] + 9, y)) * 15.0 if side > 0 else 0
    k = sm(0, 10, d - (HALF + 7.3) - grow)
    soft = .012 * noise.noise(p / .45) + .025 * noise.noise(p / 2.2)
    z = z * k + (-.045 + soft) * (1 - k)
    b = d - BERM_AT - grow
    crust = track = 0.0
    if abs(b) < 1.75:
        h = (1.0 + .16 * noise.noise(p / 5)) * (1 - min(1, abs(b) / 1.4) ** 1.7) * (1 + .22 * noise.noise(p / 1.1) + .10 * noise.noise(p / .4))
        z += max(0, h)
        crust = max(0, min(1, (.3 - b) / .35)) * min(1, max(0, h / .3)) * .8
    # Heaped over the barrel by the first ones; ruts from the lay-by to the door, the old track that goes off.
    if side > 0 and VIEW != 'plan':
        q = math.hypot((x - 14.9) / 2.9, max(0, abs(y - 66.8) - 2.0) / 2.0)
        if q < 1:
            z += .95 * (1 - q ** 2) ** .8 * (1 + .25 * noise.noise(p / .8))
        for x0, y0, x1, y1 in ((8.6, 41, 11.0, 47.5), (11.0, 47.5, 11.4, 55), (24, 30, 21.0, 60), (21.0, 60, 30, 118), (24, 30, 15, -40)):
            t = min(1, max(0, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2)))
            e = math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0))
            f = max(0, 1 - abs(e - .95) / .24)
            track, z = max(track, f), z - .05 * f
    return z, crust, track


def land(x0, x1, y0, y1, st, name, hole=None):
    nx, ny = int((x1 - x0) / st) + 1, int((y1 - y0) / st) + 1
    G = [ground(x0 + i * st, y0 + j * st) for j in range(ny) for i in range(nx)]
    V = [(x0 + (k % nx) * st, y0 + (k // nx) * st, g[0]) for k, g in enumerate(G)]
    F = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)
         if not (hole and hole[0] - .01 < x0 + i * st and x0 + (i + 1) * st < hole[1] + .01 and hole[2] - .01 < y0 + j * st and y0 + (j + 1) * st < hole[3] + .01)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    me.polygons.foreach_set('use_smooth', [True] * len(F))
    for k, n in ((1, 'crust'), (2, 'track')):
        me.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', [g[k] for g in G])
    me.materials.append(dust())
    bpy.context.collection.objects.link(bpy.data.objects.new(name, me))


def dust():
    m = bpy.data.materials.get('dust')
    if m:
        return m
    m = bpy.data.materials.new('dust')
    m.use_nodes = True
    t = m.node_tree
    n, l, b = t.nodes, t.links, t.nodes['Principled BSDF']
    geo = n.new('ShaderNodeNewGeometry')

    def cloud(s, d):
        q = n.new('ShaderNodeTexNoise')
        q.inputs['Scale'].default_value, q.inputs['Detail'].default_value = s, d
        l.new(geo.outputs['Position'], q.inputs['Vector'])
        return q.outputs['Fac']

    def attr(a):
        q = n.new('ShaderNodeAttribute')
        q.attribute_name = a
        return q.outputs['Fac']

    def mix(f, a, c):
        q = n.new('ShaderNodeMix')
        q.data_type = 'RGBA'
        l.new(f, q.inputs['Factor'])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple):
                q.inputs[i].default_value = (*v, 1)
            else:
                l.new(v, q.inputs[i])
        return q.outputs[2]

    c = mix(cloud(.3, 8), (.085, .083, .079), (.235, .228, .214))
    c = mix(cloud(7, 6), c, (.150, .146, .138))
    c = mix(attr('track'), c, (.075, .073, .070))
    c = mix(attr('crust'), c, (.040, .039, .040))
    l.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .95
    last = None
    for s, h in ((2.2, .10), (11, .030), (60, .006)):
        q = n.new('ShaderNodeBump')
        q.inputs['Strength'].default_value, q.inputs['Distance'].default_value = .8, h
        l.new(cloud(s, 5), q.inputs['Height'])
        if last:
            l.new(last, q.inputs['Normal'])
        last = q.outputs['Normal']
    l.new(last, b.inputs['Normal'])
    return m


# ---- the road by its stages

def road(y0, y1, near):
    # Stage 2: slabs baked in a hurry, 3 m long, each settled its own way.
    stage(2)
    for i in range(int(y0 / 3), int(y1 / 3)):
        for x0, x1 in ((-HALF, 0), (0, HALF)):
            if x0 < 0 and near[0] < i * 3 + 1.5 < near[1] - 3:
                continue
            tilt = move((x0 + x1) / 2, i * 3 + 1.5, R.gauss(-.012, .006)) @ spin(R.gauss(0, .0022), 'X') @ spin(R.gauss(0, .0016), 'Y')
            slab('slab', -HALF / 2 + .015, HALF / 2 - .015, -1.485, 1.485, -.10, 0, tilt, .012)
    # Stage 4: tiles of slag where the loaded trucks have broken the slab, and patches in the other lane.
    stage(4)
    for j in range(int(near[0] / (A / 2)), int(near[1] / (A / 2))):
        for r in range(10):
            up = (j + r) % 2 == 0
            x = -HALF + (r + .5) * ROW + (ROW / 6 if up else -ROW / 6)
            y = (j + 1) * A / 2
            if r == 9 and noise.noise(Vector((y / 2.2, 3, 0))) > -.05:
                continue
            if noise.noise(Vector((x * 1.7, y * 1.7, 5))) > .46:
                continue
            tile(move(x, y, .012 + R.gauss(0, .0025)) @ spin(math.pi / 2) @ spin(R.gauss(0, .004), 'X'), up, R.random() ** 2)
    for cx, cy, n in ((2.6, 47, 9), (3.4, 70, 6), (2.2, 84, 12)):
        for j in range(-n, n):
            for r in range(-3, 3):
                up = (j + r) % 2 == 0
                x, y = cx + r * ROW + (ROW / 6 if up else -ROW / 6), cy + j * A / 2
                if near[0] < y < near[1] and math.hypot((x - cx) / 1.6, (y - cy) / (n * .28)) < 1 + .3 * noise.noise(Vector((x, y, 0))):
                    tile(move(x, y, .014) @ spin(math.pi / 2), up)


def pocket():
    stage(3)
    for i in range(int((POCKET[1] - POCKET[0]) / 4)):
        slab('slab', HALF + .03, HALF + POCKET_W, POCKET[0] + i * 4 + .015, POCKET[0] + i * 4 + 3.985, -.10, -.004, move(0, 0, R.gauss(-.006, .003)), .02)
    for y in (POCKET[0] + .3, POCKET[1] - .3):
        beacon(move(HALF + POCKET_W + .5, y, 0) @ spin(-math.pi / 2))


def threads():
    stage(4)       # the new one in a covered tray
    y, x = -40.0, -(MAST_AT - .85)
    while y < 150:
        slab('grey' if R.random() < .85 else 'slate', x - .19, x + .19, y + .02, y + 1.48, -.02, .15, E4, .03)
        slab('dark', x - .10, x + .10, y + .10, y + 1.40, .14, .162, E4, .008)
        y += 1.5
    stage(2)       # the old one simply lies on the dust
    x = MAST_AT - .7
    hose('rubber', [(x + .25 * math.sin(i * 1.3) + .1 * math.sin(i * 3.1), -40 + i * 4.0, .05) for i in range(17)], .045)
    hose('rubber', [(x + .25 * math.sin(i * 1.7), 88 + i * 4.0, .05) for i in range(14)], .045)


# ---- the post itself

X0, Y0, LIFT = 14.9, 53.6, .92     # where the shelter stands: its axis, its near end, its floor


def post():
    F = move(X0, Y0, LIFT)
    stage(2)
    pal = ('white', 'army', 'ochre')
    module(F, 7.6, 1.7, 3.0, .62, 3, pal, door=(2.55, 5.05))
    nose(F @ spin(math.pi), 1.7, 3.0, .62, pal)
    for y in (1.0, 3.8, 6.6):
        legs(F, y, 1.7, LIFT)
    entrance(F, 1.7, 3.0, LIFT, pal, 3.8)
    lamp('AREA', F @ move(-2.3, 3.8, 2.5), 26 if not NIGHT else 40, (1, .78, .52), size=.2)
    stage(3)
    roofkit(F, 3.0)
    stage(1)
    wreck.stern(move(X0, Y0 + 8.72, 1.62) @ spin(-.045, 'X'))
    wreck.blade(move(X0 + .75, Y0 + 10.7, 2.72))
    stage(4)
    collar(F @ move(0, 7.62, 0), 1.7, 3.0, 1.38, 1.62 - LIFT, 1.05)
    yard()


def yard():
    """What the drivers brought: a net on poles, a bench, tiles and a reel, the post that charges."""
    stage(3)      # the charging post at the edge of the lay-by, its arm over to the truck
    C = move(HALF + POCKET_W + .75, 41.5, 0) @ spin(math.pi)
    shell(C, cut(.95, .85, .20), .12, 'slate', .02)
    side_on = C @ spin(math.pi / 2, 'X')
    body = [(-.20, .10), (.24, .10), (.32, .60), (.26, 1.60), (.34, 2.05), (.10, 2.30), (-.24, 2.30), (-.30, 1.20)]
    prism('dark', body, -.24, .24, side_on)
    for s in (-1, 1):
        G = C @ frame((0, s * .24, 0), (0, s, 0))
        shell(G, [(-x * s, z) for x, z in K.inset(body, .05)][::(1 if s < 0 else -1)], .045, 'white', .016)
        shell(G @ move(0, 1.05, .040), cut(.30, .62, .08), .018, 'ochre', .008)
    G = C @ frame((.30, 0, 1.30), (1, 0, .05))
    prism('black', cut(.30, .34, .06), -.02, .010, G)
    for i, w_ in enumerate((.22, .16, .19)):
        prism('cyan', cut(w_, .014, .003, -.01 * i, .08 - i * .06), .009, .012, G)
    lightbar(C @ frame((.335, 0, 1.98), (1, 0, -.2)), .30, .040, 'slat', .010)
    prism('slate', [(-.10, 2.24), (.10, 2.24), (1.10, 2.66), (1.22, 2.60), (1.22, 2.74), (1.06, 2.84), (.0, 2.42)], -.07, .07, side_on)
    shell(C @ move(1.14, 0, 2.50), cut(.24, .24, .06), .16, 'ochre', .012)
    hose('rubber', [(1.14, 0, 2.5), (1.16, -.1, 1.9), (1.05, -.5, 1.05), (1.1, -1.0, .85), (1.02, -1.55, 1.12)], .034, C)
    stage(4)
    # A roof of hard plates that slid out of one case: two bent arms hold it from behind, the light comes from under it.
    G = move(13.4, 45.4, 0)
    for x in (-1.75, 1.75):
        A_ = G @ move(x, 3.55, 0) @ spin(-math.pi / 2)        # +x to the road side of the roof: it reaches forward
        shell(A_, cut(.72, .56, .16), .10, 'slate', .02)
        arm = [(-.20, .08), (.16, .08), (.02, 1.10), (.10, 2.10), (.62, 2.74), (4.90, 2.98), (4.90, 3.06), (.42, 2.98), (-.14, 2.30), (-.24, 1.10)]
        prism('dark', arm, -.065, .065, A_ @ spin(math.pi / 2, 'X'))
        for q in (-1, 1):
            W_ = A_ @ frame((0, q * .065, 0), (0, q, 0))
            shell(W_, [(-u * q, v) for u, v in ((-.15, .30), (.08, .30), (-.03, 1.05), (.05, 2.10), (-.09, 2.20), (-.19, 1.10))][::(1 if q < 0 else -1)], .030, 'army', .010)
        tube('steel', (.10, 0, 1.20), (.95, 0, 2.72), .032, A_, 10)
    for i in range(5):
        P_ = G @ move(0, 3.05 - i * .98, 2.93 + i * .055) @ spin(-.050, 'X')
        shell(P_, cut(4.9 - i * .10, 1.10, (.10, .10, .22, .22) if i == 0 else (.26, .26, .06, .06) if i == 4 else .06), .055, ('white', 'white', 'rust', 'white', 'white')[i], .020)
        for x in (-1.9, 0, 1.9):
            slab('slate', x - .035, x + .035, -.46, .46, -.075, -.02, P_, .010)
        if i in (1, 3):
            for x in (-.95, .95):
                lightbar(P_ @ move(x, 0, -.030) @ spin(math.pi, 'X'), 1.10, .034, 'slat', .008)
    lamp('AREA', G @ move(0, 1.0, 2.76), 46 if not NIGHT else 70, (1, .78, .54), size=2.6)
    # The bench unfolds from a case; over it stands the drawing of the fuse, made of light.
    B = G @ move(.9, 1.9, 0)
    prism('dark', [(-1.05, .80), (1.05, .80), (1.12, .86), (1.05, .93), (-1.05, .93), (-1.12, .86)], -.36, .36, B @ spin(math.pi / 2, 'X'))
    shell(B @ move(0, 0, .915), cut(2.02, .66, .08), .030, 'grey', .010)
    for x in (-.80, .80):
        prism('slate', [(-.28, .0), (.28, .0), (.20, .10), (.07, .30), (.10, .82), (-.10, .82), (-.07, .30), (-.20, .10)], x - .05, x + .05, B @ spin(math.pi / 2, 'Z') @ spin(math.pi / 2, 'X'))
    crate(B @ move(-.42, .05, .10), .56, .44, .42, 'ochre', True)
    crate(B @ move(.30, .05, .10), .62, .44, .34, 'white')
    Q = B @ move(.62, .06, .945)
    shell(Q, cut(.36, .32, .07), .10, 'slate', .012)
    prism('cyan', cut(.24, .20, .05), .100, .103, Q)
    for z, w_ in ((.22, .20), (.30, .24), (.38, .24), (.46, .18)):
        P = cut(w_, w_ * .62, .04)
        hose('cyan', [(x, y, z) for x, y in P + P[:1]], .0022, Q, 4, 1)
    for x, y in ((-.09, -.06), (.09, -.06), (.09, .06), (-.09, .06)):
        tube('cyan', (x, y, .22), (x * .9, y * .9, .46), .0018, Q, 4)
    shell(B @ move(-.55, .02, .945), cut(.46, .34, .07), .09, 'ochre', .012)
    prism('black', cut(.34, .22, .05, -.55, .02), 1.03, 1.037, B)
    tube('steel', (.08, .06, .945), (.08, .06, 1.10), .065, B, 6, .050)
    tube('white', (-.08, -.16, .945), (-.08, -.16, 1.04), .035, B, 8)
    # Tiles on a pallet, some fresh and some broken; the reel; crates of the last truck.
    Q = G @ move(-3.35, -.6, 0) @ spin(.08)
    for y in (-.42, 0, .42):
        slab('army2', -.55, .55, y - .06, y + .06, 0, .12, Q, .01)
    for i in range(6):
        for x, y in ((-.27, -.24), (.27, -.24), (-.27, .30), (.27, .30)):
            if i < 5 or x < 0:
                tile(Q @ move(x + R.gauss(0, .01), y + R.gauss(0, .01), .19 + i * .068) @ spin(R.gauss(0, .05)), True, R.random())
    slab('ochre', -.60, .60, -.02, .02, .12, .56, Q, .004)
    W = G @ move(-3.2, 1.55, .56) @ spin(.25)
    tube('cable', (0, -.24, 0), (0, .24, 0), .34, W, 30)
    for i in range(7):
        tube('cable', (0, -.21 + i * .07, 0), (0, -.17 + i * .07, 0), .355, W, 30)
    for s in (-1, 1):
        tube('slate', (0, s * .26, 0), (0, s * .30, 0), .54, W, 30)
        tube('dark', (0, s * .29, 0), (0, s * .33, 0), .14, W, 18)
        for i in range(6):
            a = i * math.tau / 6
            box('dark', (.07, .02, .34), W @ move(.30 * math.cos(a), s * .305, .30 * math.sin(a)) @ spin(-a + math.pi / 2, 'Y'), .006)
    hose('cable', [(.30, .1, -.2), (.55, .3, -.5), (1.1, .5, -.52), (1.4, .1, -.53)], .024, W)
    for x, y, w, m, a, z in ((2.9, -3.2, .95, 'grey', .1, 0), (1.7, -3.35, .95, 'ochre', -.06, 0), (2.4, -3.2, .8, 'slate', .3, .86)):
        crate(G @ move(x, y, z) @ spin(a), w, w, .84 if not z else .6, m, x == 2.9)
    # A stump of the first field mast and its cable, cut and left.
    stage(2)
    S = move(10.9, 71.6, 0)
    for i in range(3):
        g = S @ spin(i * math.tau / 3)
        prism('army', [(.06, .62), (.16, .66), (.66, .08), (.74, .0), (.54, .0)], -.045, .045, g @ spin(math.pi / 2, 'X'))
    tube('army', (0, 0, .30), (.03, .02, .96), .12, S, 6)
    tube('black', (.03, .02, .95), (.03, .02, .965), .095, S, 6)
    hose('rubber', [(.05, 0, .55), (.35, .1, .5), (.5, .5, .08), (1.3, .9, .05), (2.2, .4, .05)], .024, S)
    stage(4)
    for x, y in ((9.6, 57.6), (17.9, 50.3), (18.3, 63.4)):
        beacon(move(x, y, -.02) @ spin(1.2))


def people():
    stage(0)
    # The driver stopped because the left side is dark: he counts the masts that are out. The second one mends a fuse at the
    # bench, the third lays a tile where the slab has broken, the fourth is at the mast.
    men.counting(move(10.2, 52.6, -.05) @ spin(.62))
    men.at_bench(move(14.0, 46.46, -.05) @ spin(-.05))
    F = move(3.3, 67.5, .012)
    men.lifting(F)
    tile(F @ move(0, .56, .52) @ spin(.12, 'X'), True, .1)
    for i in range(4):
        tile(move(4.35 + R.gauss(0, .015), 67.1 + R.gauss(0, .015), .075 + i * .068) @ spin(R.gauss(0, .08)), True, R.random())
    crate(move(2.2, 67.2, .012) @ spin(.2), .52, .36, .32, 'ochre', True)
    for x, y in ((1.3, 64.9), (4.6, 64.6), (1.2, 72.4)):
        beacon(move(x, y, .0) @ spin(.1), 'amber')
    men.at_mast(move(-MAST_AT - 1.12, 24.03, -.03) @ spin(-math.pi / 2), VIEW == 'box')


# ---- where they walk and drive

DOOR = (10.05, 57.2)
BEATEN = (((8.7, 49.6), (9.5, 53.5), DOOR), .85), ((DOOR, (11.7, 52.6), (13.5, 49.4), (13.7, 46.3)), .62), (((13.4, 46.2), (11.6, 44.9), (10.6, 43.4)), .60), (((13.9, 46.0), (15.6, 43.4)), .55), \
    ((DOOR, (10.9, 61.8), (12.5, 66.0)), .42), (((-13.6, 19.5), (-11.4, 23.0), (-10.75, 24.0), (-11.2, 25.6), (-13.4, 29)), .55)
STROLLS = (((9.1, 72), (14, 75), (22, 71)), 1), (((18.6, 51), (21, 58), (19, 67)), 2), (((9.3, 60), (9.1, 70), (10.7, 71.4)), 2), (((16.4, 44), (19, 47), (18.6, 52)), 2), (((9.0, 47), (9.4, 57)), 2)
TYRES = (((8.9, 81), (11.6, 74.5), (11.7, 66), (11.0, 60.6), (9.2, 53.0)), .70, .23, .045), (((8.6, 62.5), (12.3, 70), (17, 77.5), (25, 82)), .70, .23, .040), (((8.7, 38.6), (13, 39.6), (19.5, 41.5), (23.5, 50), (24, 62)), .92, .34, .055)


def yard_land(rect, st):
    steps = []
    for path, wide in BEATEN:
        steps += soil.walk(path, 7, wide * .38)
    for path, n in STROLLS:
        steps += soil.walk(path, n, .30)
    steps += [(10.2 + x * math.cos(.62) - y * math.sin(.62), 52.6 + x * math.sin(.62) + y * math.cos(.62), a, q) for x, y, a, q in ((.15, -.10, .27, 1), (-.15, .09, .82, -1))]
    return soil.yard(*rect, st, ground, steps, [w for w in TYRES], [b_ for b_ in BEATEN], dust())


def stones(rect, height, n, far):
    """Broken rock: strewn round the yard, in heaps at the craters and along the berms."""
    heaps = [(x + q * .9 * math.cos(t), y + q * .9 * math.sin(t), q * .45) for x, y, q in CR if q < 9 for t in (.7, 2.9, 5.1)]
    heaps += [(R.choice((-1, 1)) * (BERM_AT + R.uniform(.6, 2.2)), R.uniform(-20, 170), 1.4) for _ in range(60)]
    heaps += [(12.4, 63.4, 1.0), (12.2, 69.6, 1.2), (17.4, 70.4, 1.5), (19.5, 56, 1.4), (21, 47, 1.6)]
    free = lambda x, y, q: abs(x) > HALF + .25 + q and not (0 < x < HALF + POCKET_W + .25 + q and POCKET[0] - 1 < y < POCKET[1] + 1) and not (q > .035 and 8.6 < x < 16.8 and 41 < y < 62) and not (q > .30 and abs(x) < 11)
    at = lambda x, y: (height(x, y) if height and height(x, y) is not None else ground(x, y)[0])
    soil.scatter(soil.strew(n, rect, at, free, [h_ for h_ in heaps if rect[0] - 2 < h_[0] < rect[1] + 2 and rect[2] - 2 < h_[1] < rect[3] + 2]), dust(), 'near stones')
    soil.scatter([p for p in soil.strew(far, (-75, 80, -40, 210), lambda x, y: ground(x, y)[0], free, heaps) if p[3] > .05], dust(), 'far stones')


# ---- together

bpy.ops.wm.read_factory_settings(use_empty=True)
if VIEW == 'box':
    K.SOFT[0] = .0025
near = {'meso': (14, 126), 'door': (30, 84), 'mend': (30, 84), 'cab': (4, 84), 'box': (18, 34), 'night': (78, 150), 'stages': (22, 90), 'train': (10, 96), 'joint': (34, 76), 'plan': (26, 78)}[VIEW]
TRAIN = VIEW in ('train', 'joint', 'plan')
road(-60, 240, near)
if VIEW != 'plan':      # the drawing of the train shows the train and its lane
    pocket()
threads()
if VIEW != 'plan':
    post()
stage(4)
mast_new(24, -1, 'А17', True, VIEW == 'box')
mast_new(124, -1, 'А18', not NIGHT)
if VIEW in ('cab', 'night', 'meso'):
    mast_new(224, -1, 'А19', not NIGHT)
stage(2)
for s in (88, 174, -14):
    mast_old(s, 1)
if VIEW != 'plan':
    people()
if VIEW == 'meso':      # the train comes from the mine
    ore.train(move(-2.47, 86, .012) @ spin(math.pi), 4)
if TRAIN:      # loaded, on its way to «Горн», with its tail gone dark; its working side looks to the berm
    ore.train(move(-2.47, 34.5, .012) @ spin(math.pi), 4, 2 if VIEW == 'joint' else None)
    stage(0)
    if VIEW == 'joint':
        men.at_plug(move(-4.14, 52.52, .012) @ spin(-math.pi / 2))
        men.on_watch(move(-4.95, 57.4, -.04) @ spin(-.35))
        crate(move(-4.75, 53.65, -.04) @ spin(.3), .56, .38, .34, 'ochre', True)
        for i in range(4):
            q = .19 + .012 * i
            hose('cable', [(-4.70 + q * math.cos(t), 51.65 + q * math.sin(t), .02 + i * .035) for t in (j * math.tau / 14 for j in range(15))], .022)
K.pour()
stage(0)      # what the truck carries to the mine: food and water
for i, (x, y) in enumerate(() if VIEW == 'plan' else ((-.68, -.1), (.68, -.1), (-.68, -1.45), (.68, -1.45))):
    crate(move(HALF + POCKET_W / 2 + .05 + x, 42.6 + y, 1.42), 1.22, 1.22, 1.16, ('grey', 'white', 'white', 'ochre')[i], i == 2)
K.pour()
for kind, F_, power, colour, size in K.LIGHTS:
    lamp(kind, F_, power * (1 if not NIGHT else 1.4), colour, size=size)
STOP = move(HALF + POCKET_W / 2 + .05, 42.6, 0)
if VIEW != 'plan':
    truck(STOP)
if VIEW in ('cab', 'night') and not TRAIN:
    truck(move(-HALF / 2, 150 if VIEW != 'night' else 206, 0) @ spin(math.pi))

span = {'meso': (-30, 34, 8, 104), 'door': (-14, 30, 28, 84), 'mend': (-14, 30, 28, 84), 'cab': (-26, 32, -4, 92), 'box': (-22, 14, 14, 36), 'night': (-22, 24, 76, 150), 'stages': (-12, 26, 28, 84), 'train': (-30, 34, 4, 104), 'joint': (-16, 30, 28, 84), 'plan': (-12, 14, 14, 92)}[VIEW]
YARD = {'meso': (8.64, 24.8, 36, 82.08, .034), 'door': (8.64, 21.6, 43.2, 70.08, .021), 'mend': (8.64, 21.6, 43.2, 75.04, .022), 'cab': (8.64, 24.8, 36, 82.08, .06), 'box': (-14.08, -8.32, 20.8, 27.2, .014), 'stages': (8.64, 24.8, 36, 82.08, .06), 'train': (8.64, 24.8, 36, 82.08, .05), 'joint': (8.64, 24.8, 36, 82.08, .06)}.get(VIEW)
if YARD:
    if FAST:
        YARD = (*YARD[:4], YARD[4] * 1.5)
    height = yard_land(YARD[:4], YARD[4])
    land(*span, .16, 'near', (YARD[0] + .16, YARD[1] - .16, YARD[2] + .16, YARD[3] - .16))
else:
    height = None
    land(*span, .16, 'near')
if VIEW not in ('stages', 'plan'):
    a, b, c, d = span    # the far land leaves a hole where the near one lies
    land(-170, a + .5, -90, 330, 1.4, 'w')
    land(b - .5, 170, -90, 330, 1.4, 'o')
    land(a, b, d - .5, 330, .7, 'n')
    land(a, b, -90, c + .5, .7, 's')
    stones({'box': (-15, -8.3, 19, 30)}.get(VIEW, (span[0], span[1], span[2], span[3])), height, 14000 if VIEW != 'box' else 2500, 5200)

sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 4.6 if not NIGHT else 0, .0093, (1, .965, .92)
az, el = {'meso': (112, 17), 'door': (108, 18), 'mend': (128, 19), 'cab': (72, 17), 'box': (150, 30), 'night': (0, 20), 'stages': (118, 42), 'train': (128, 20), 'joint': (116, 25), 'plan': (100, 44)}[VIEW]
az, el = math.radians(az), math.radians(el)
so = bpy.data.objects.new('sun', sun)
so.matrix_world = Vector((-math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(so)
if VIEW in ('cab', 'night'):      # the lights of one's own truck
    for x in (-.95, .95):
        lamp('SPOT', move(HALF / 2 + x, (14 if VIEW == 'cab' else 98) + 1.8, 1.05) @ spin(math.pi / 2 - .07, 'X'), 1500 if VIEW == 'cab' else 5000, (1, .94, .84), .8, .08)
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.55, .66, .85, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', {'night': .012, 'stages': .5, 'plan': .5}.get(VIEW, .07)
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
sc.cycles.samples = 48 if FAST else 260
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 5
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
    'meso': ((-12.8, 25.5, 6.0), (6.6, 56.0, 3.4), 56, 1.0),
    'door': ((4.4, 48.6, 1.60), (12.6, 57.6, 2.35), 66, .7),
    'mend': ((-.5, 72.4, 1.85), (6.6, 64.3, .92), 58, .8),
    'cab': ((2.35, 14, 2.42), (2.2, 70, 1.6), 62, 1.25),
    'box': ((-MAST_AT - 1.02, 24.08, 1.66), (-MAST_AT - .3, 24.07, 1.17), 70, .6),
    'night': ((2.3, 98, 2.42), (-1.2, 170, 2.6), 58, 1.7),
    'stages': ((-16, 24, 27), (11.0, 57.0, .4), 30, .2),
    'train': ((-7.4, 21.0, 2.5), (-.4, 42.0, 2.7), 58, .9),
    'joint': ((-7.1, 48.9, 2.0), (-3.35, 53.3, 1.62), 60, .8),
    'plan': ((-30, 20.6, 24), (-2.6, 48.2, 1.2), 30, .2),
}[VIEW]
cam.angle, cam.clip_start, cam.clip_end = math.radians(fov), .03, 300000
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if VIEW in ('stages', 'plan'):
    cam.type, cam.ortho_scale = 'ORTHO', 44 if VIEW == 'stages' else 35
    tint = {1: (.30, .055, .045), 2: (.17, .25, .12), 3: (.05, .20, .42), 4: (.70, .30, .02)}
    for st, c in tint.items():
        m = bpy.data.materials.new('st%d' % st)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
        for o in K.TAKEN.get(st, ()):
            o.data.materials.clear()
            o.data.materials.append(m)
# What is far: where it stands in the picture is said by the angle from the way one looks, its size is true.
FAR = {'meso': dict(ship=(-13, 6400, 1050, 38, .06), tower=(19, 2300), planet=(24, 15, 9)), 'door': dict(ship=(23, 5200, 1500, 150, .05), tower=(-29, 1900), planet=None),
       'mend': dict(ship=(24, 4300, 1000, 30, .05), tower=(-4, 2600), planet=(9, 24, 13)), 'cab': dict(ship=(-13, 5600, 900, 60, .04), tower=(6.5, 2500), planet=(-17, 21, 13)),
       'train': dict(ship=(-17, 4700, 1000, 25, .05), tower=(-26, 2300), planet=(24, 17, 9)), 'joint': dict(ship=(12, 5200, 1250, 160, .05), tower=(-20, 2100), planet=None),
       'night': dict(ship=(-15, 4300, 760, 40, .05), tower=(9, 2100), planet=(-4, 22, 13))}.get(VIEW)
if FAR:
    far.glows()
    g = Vector(look) - Vector(eye)
    face = math.atan2(g.y, g.x)

    def way(turn, up=0.0):
        a = face - math.radians(turn)
        return Vector((math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)))
    far.country(dust(), eye)
    t, d, h, yaw, roll = FAR['ship']
    p = Vector(eye) + way(t) * d
    far.ship(move(p.x, p.y, h) @ spin(face - math.radians(t) + math.pi / 2 + math.radians(yaw)) @ spin(roll, 'X'))
    far.plume(move(p.x, p.y, h) @ spin(face - math.radians(t) + math.pi / 2 + math.radians(yaw)) @ spin(roll, 'X'))
    t, d = FAR['tower']
    p = Vector(eye) + way(t) * d
    far.tower(move(p.x, p.y, -6) @ spin(.4))
    K.pour()
    far.stars(eye)
    if FAR['planet'] and '--planet' in ARG:      # a question, not the world: see far.py
        t, wide, up = FAR['planet']
        D_ = 120000
        far.planet(Vector(eye) + way(t, math.radians(up)) * D_, D_ * math.tan(math.radians(wide / 2)), so.matrix_world.to_3x3() @ Vector((0, 0, 1)) if not NIGHT else way(t + 42, .10))
sc.view_settings.exposure = ex
sc.render.filepath = os.path.join(OUT, 'post-%s.jpg' % VIEW)
bpy.ops.render.render(write_still=True)
if VIEW in ('stages', 'plan'):
    from bpy_extras.object_utils import world_to_camera_view
    marks = {'barrel': (X0, 65.5, 3.1), 'shelter': (X0, 57, 4.0), 'slab': (2.5, 40, 0), 'tiles': (-2.5, 52, 0), 'charge': (9.3, 41.5, 2.2), 'pocket': (6.8, 68, 0), 'net': (13.4, 46, 3.05),
             'collar': (X0 - 1.6, 61.8, 2.6), 'stump': (10.9, 71.6, .5), 'thread': (-(MAST_AT - .85), 44, .1), 'roof': (X0, 57, 4.6), 'crates': (16, 42.1, 1.2), 'stock': (10.1, 45.6, .6)}
    if VIEW == 'plan':
        y = lambda q: 34.5 - q     # along the train, from the middle of the head
        marks = {'cab': (-3.45, y(3.6), 2.6), 'plates': (-3.5, y(.92), 2.15), 'battery': (-3.58, y(-1.70), 1.97), 'fins': (-3.75, y(-2.7), 3.75), 'mast': (-2.29, y(.62), 4.28), 'shoe': (-3.85, y(-2.65), .8), 'neck': (-2.6, y(-11.4), 1.0),
                 'thread': (-3.57, y(-10.9), 1.45), 'spine': (-2.6, y(-7.8), 3.45), 'pod': (-3.45, y(-14.7), 2.3), 'bay': (-2.8, y(-17.1), 1.5), 'torn': (-3.45, y(-21.6), 2.3), 'lamps': (-3.0, y(-31.4), 1.0)}
    json.dump({k: [round(v, 4) for v in world_to_camera_view(sc, co, Vector(p))[:2]] for k, p in marks.items()}, open(os.path.join(OUT, 'marks.json' if VIEW == 'stages' else 'marks-plan.json'), 'w'))
print('SHOT', VIEW, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
