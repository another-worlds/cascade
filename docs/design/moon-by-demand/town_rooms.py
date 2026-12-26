"""What stands in the rooms of the town «Подвес»: beds, tables, plant, people. Used by town.py. A room is open to the reader on its -y side."""
import math
import random

import numpy as np
from mathutils import Matrix

import parts as K
from parts import box, hose, move, put, slab, spin, tube

R = random.Random(23)
E4 = Matrix.Identity(4)
CLOTHS = ('cloth_a', 'cloth_b', 'cloth_c', 'cloth_d')


def man(x, y, z, a=0.0, m='overall', pose='stand', big=1.0):
    """A figure for the drawings: enough to show the size and the work."""
    F = move(x, y, z) @ spin(a) @ Matrix.Scale(big, 4)
    h = -.38 if pose == 'sit' else .0
    for s in (-1, 1):
        if pose == 'sit':
            tube(m, (s * .09, .42, 0), (s * .09, .40, .46), .07, F, 8)
            tube(m, (s * .09, .40, .48), (s * .09, 0, .5), .08, F, 8)
        else:
            tube(m, (s * .09, .05 * s, 0), (s * .08, 0, .85), .075, F, 8)
        tube(m, (s * .22, .02, 1.40 + h), (s * .27, .10, .95 + h), .055, F, 6)
    tube(m, (0, 0, .85 + h), (0, .02, 1.42 + h), .15, F, 10, .19)
    tube('face', (0, .02, 1.50 + h), (0, .03, 1.76 + h), .10, F, 10, .085)


def bunk(x, y, z, tiers=3):
    F = move(x, y, z)
    for i in range(tiers):
        h = .35 + i * .95
        slab('grey', -1.0, 1.0, -.42, .42, h, h + .08, F, .02)
        slab(R.choice(('quilt', 'cloth_c', 'cloth_a', 'cloth_d')), -.95, .95, -.38, .38, h + .08, h + .22, F, .05)
        slab('sheet', .60, .92, -.30, .30, h + .20, h + .30, F, .05)
    for s in (-1, 1):
        for q in (-1, 1):
            tube('slate', (s * .98, q * .40, 0), (s * .98, q * .40, .35 + tiers * .95), .03, F, 6)


def table(x, y, z, w=2.4, d=.8, seats=True):
    slab('timber', x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + .72, z + .78, E4, .02)
    for s in (-1, 1):
        tube('slate', (x + s * (w / 2 - .2), y, z), (x + s * (w / 2 - .2), y, z + .72), .05, None, 6)
        if seats:
            slab('slate', x - w / 2, x + w / 2, y + s * (d / 2 + .35) - .15, y + s * (d / 2 + .35) + .15, z + .40, z + .46, E4, .02)
            for u in (-1, 1):
                tube('slate', (x + u * (w / 2 - .2), y + s * (d / 2 + .35), z), (x + u * (w / 2 - .2), y + s * (d / 2 + .35), z + .4), .03, None, 6)


def shelf(x0, x1, y, z, h):
    for k in range(int(h / .6)):
        slab('slate', x0, x1, y - .3, y + .3, z + k * .6 + .1, z + k * .6 + .14, E4, .01)
        X = x0 + .1
        while X < x1 - .3:
            w = R.uniform(.22, .5)
            if R.random() < .82:
                box(R.choice(('ochre', 'white', 'grey', 'rust', 'army', 'cloth_b')), (w, .4, R.uniform(.2, .42)), move(X + w / 2, y, z + k * .6 + .32), .03)
            X += w + .06
    for x in (x0, x1):
        tube('slate', (x, y, z), (x, y, z + h), .03, None, 6)


def beds(x0, x1, y0, y1, z, h):
    n = int((x1 - x0) / 2.3)
    for i in range(n):
        bunk(x0 + 1.3 + i * 2.3, y1 - .7, z)
    man(x0 + 2.0, y0 + 1.6, z, 2.0)
    table(x1 - 2.2, y0 + 1.7, z, 2.0)
    man(x1 - 2.4, y0 + 2.5, z, math.pi, 'vest', 'sit')


def homes(x0, x1, y0, y1, z, h):
    w, n = x1 - x0, 6
    for i in range(n):
        a = x0 + w * i / n
        if i:
            slab('lining', a - .04, a + .04, y0 + 1.6, y1 - .3, z, z + h - .5, E4, .02)
            slab(CLOTHS[i % 4], a - .02, a + .02, y0 + .7, y0 + 1.5, z + .1, z + h - .9, E4, .01)
        bunk(a + 1.25, y1 - .6, z, 2)
        box(R.choice(('rust', 'white', 'ochre')), (.7, .6, .9), move(a + .6, y0 + 1.9, z + .45), .05)
        if i % 2:
            man(a + 1.6, y0 + 1.2, z, R.uniform(0, 6), R.choice(('overall', 'vest', 'cloth_a')))
        if i % 3 == 0:
            man(a + 1.7, y0 + .8, z, 3.0, 'cloth_b', big=.62)


def canteen(x0, x1, y0, y1, z, h):
    ym = (y0 + y1) / 2
    for i in range(5):
        Y = ym + (.9 if i % 2 else -.7)
        table(x0 + 2 + i * 3.0, Y, z, 2.4)
        for k in range(2 + i % 2):
            man(x0 + 1.2 + i * 3.0 + k * .8, Y + .78, z, math.pi, R.choice(('overall', 'vest', 'army', 'rust')), 'sit')
            if (i + k) % 2:
                man(x0 + 1.4 + i * 3.0 + k * .8, Y - .78, z, 0, R.choice(('overall', 'vest', 'army')), 'sit')


def kitchen(x0, x1, y0, y1, z, h):
    for i in range(2):
        slab('white', x0 + .4 + i * 2, x0 + 2.2 + i * 2, y1 - 1.7, y1 - .1, z, z + .85, E4, .05)
        tube('steel', (x0 + 1.3 + i * 2, y1 - .9, z + .85), (x0 + 1.3 + i * 2, y1 - .9, z + 1.75), .55, None, 18)
        tube('steel', (x0 + 1.3 + i * 2, y1 - .9, z + 1.75), (x0 + 1.3 + i * 2, y1 - .9, z + 1.95), .58, None, 18, .2)       # a lid that holds the steam: water boils here at 86 degrees
    man(x0 + 2.6, y1 - 2.3, z, .2, 'white')
    shelf(x1 - 2.3, x1 - .4, y1 - .5, z, 2.4)


def school(x0, x1, y0, y1, z, h):
    for i in range(8):
        X, Y = x0 + 2.2 + (i % 4) * 2.0, y0 + 1.6 + (i // 4) * 2.2
        slab('timber', X - .55, X + .55, Y + .3, Y + .8, z + .55, z + .6, E4, .02)
        for s in (-1, 1):
            tube('slate', (X + s * .5, Y + .55, z), (X + s * .5, Y + .55, z + .55), .025, None, 6)
        man(X, Y, z, 0, CLOTHS[i % 4], 'sit', .66)
    man(x1 - 1.4, y1 - 2.0, z, 2.2, 'vest')
    slab('board', x0 + 3, x1 - 2.4, y1 - .22, y1 - .16, z + .9, z + 2.4, E4, .02)


def garden(x0, x1, y0, y1, z, h):
    for r in range(3):
        for lv in range(3):
            Y, Z = y0 + 1.2 + r * 2.2, z + .5 + lv * 1.25
            slab('white', x0 + .6, x1 - .6, Y - .45, Y + .45, Z, Z + .14, E4, .03)
            slab('white', x0 + .6, x1 - .6, Y - .06, Y + .06, Z + 1.06, Z + 1.10, E4, .01)
            slab('garden_light', x0 + .7, x1 - .7, Y - .05, Y + .05, Z + 1.04, Z + 1.06, E4, .005)
            for i in range(int((x1 - x0) * 2.2)):
                s = R.uniform(.16, .40)
                box('leaf', (s, s, s * 1.1), move(x0 + .9 + i / 2.2 + R.uniform(-.1, .1), Y + R.uniform(-.25, .25), Z + .14 + s * .45) @ spin(R.uniform(0, 3)) @ spin(.6, 'X'), s * .3)
        for X in (x0 + .6, (x0 + x1) / 2, x1 - .6):
            tube('white', (X, y0 + 1.2 + r * 2.2, z), (X, y0 + 1.2 + r * 2.2, z + 4.1), .03, None, 6)
    man(x0 + 3, y0 + .5, z, .4, 'overall')


def bath(x0, x1, y0, y1, z, h):
    ym = (y0 + y1) / 2
    for i in range(3):
        X = x0 + 1.5 + i * 2.4
        tube('timber', (X, ym, z), (X, ym, z + .8), .95, None, 20)
        tube('water', (X, ym, z + .70), (X, ym, z + .82), .85, None, 20)
    man(x0 + 1.6, ym, z + .3, 0, 'face')
    man(x1 - 1.2, y0 + 1.2, z, 2, 'cloth_d')


def clinic(x0, x1, y0, y1, z, h):
    for i in range(4):
        X = x0 + .8 + i * 2.1
        slab('white', X, X + .9, y1 - 2.6, y1 - .5, z + .5, z + .72, E4, .05)
        tube('slate', (X + .45, y1 - 1.5, z), (X + .45, y1 - 1.5, z + .5), .1, None, 8)
    slab('white', x1 - 1.4, x1 - .3, y1 - 1.2, y1 - .2, z, z + 2.1, E4, .06)
    man(x0 + 4.2, y0 + 2.2, z, .3, 'white')


def suits(x0, x1, y0, y1, z, h):
    for i in range(int((x1 - x0 - .6) / 1.12)):
        X = x0 + .8 + i * 1.12
        tube('white', (X, y1 - .7, z + .5), (X, y1 - .7, z + 1.7), .24, None, 10, .30)
        tube('visor', (X, y1 - .7, z + 1.78), (X, y1 - .7, z + 2.10), .20, None, 12, .15)
        for s in (-1, 1):
            tube('white', (X + s * .34, y1 - .7, z + 1.6), (X + s * .36, y1 - .75, z + .9), .09, None, 8)
        slab('ochre', X - .2, X + .2, y1 - .45, y1 - .25, z + .9, z + 1.7, E4, .04)
    slab('slate', x0 + .4, x1 - .4, y1 - .75, y1 - .65, z + 2.3, z + 2.38, E4, .02)
    slab('timber', x0 + 1, x1 - 1, y0 + 2.0, y0 + 2.5, z + .42, z + .5, E4, .02)
    man(x0 + 3, y0 + 1.6, z, 1.0)


def lamps(x0, x1, y0, y1, z, h):
    slab('board', x0 + .5, x1 - .5, y1 - .25, y1 - .15, z + .7, z + 2.5, E4, .04)
    for i in range(9):
        for j in range(6):
            if R.random() < .72:
                tube('brass', (x0 + .85 + i * .48, y1 - .27, z + .95 + j * .26), (x0 + .85 + i * .48, y1 - .31, z + .95 + j * .26), .08, None, 10)
    man(x0 + 2.4, y0 + 2.6, z, 0)


def desks(x0, x1, y0, y1, z, h, screen='inside'):
    n = max(1, int((x1 - x0) / 2.6))
    for i in range(n):
        X = x0 + (x1 - x0) * (i + .5) / n
        slab('timber', X - .9, X + .9, y1 - 1.6, y1 - .8, z + .72, z + .78, E4, .02)
        slab('dark', X - .7, X + .7, y1 - .62, y1 - .55, z + 1.0, z + 1.8, E4, .02)
        slab(screen, X - .62, X + .62, y1 - .64, y1 - .62, z + 1.06, z + 1.74, E4, .005)
        man(X, y1 - 2.0, z, 0, 'vest', 'sit')


def goods(x0, x1, y0, y1, z, h):
    w = x1 - x0
    shelf(x0 + .5, x1 - .5, y1 - .5, z, min(h, 3.0) - .4)
    if w > 9:
        shelf(x0 + .5, x1 - .5, (y0 + y1) / 2 - .2, z, 2.0)
    man(x0 + w * .7, y0 + 1.6, z, 3.0)


def refuge(x0, x1, y0, y1, z, h):
    for i in range(4):
        slab('slate', x0 + 1 + i * 2.7, x0 + 3 + i * 2.7, y1 - .9, y1 - .4, z + .4, z + .5, E4, .02)
    for i in range(5):
        tube('white', (x1 - .5 - i * .42, y1 - .4, z), (x1 - .5 - i * .42, y1 - .4, z + 1.5), .18, None, 10)


def works(x0, x1, y0, y1, z, h):
    for i, m in enumerate(('army', 'ochre', 'white')):
        X = x0 + 2.4 + i * 4.6
        slab('slate', X - 1.3, X + 1.3, y1 - 2.6, y1 - 1.0, z, z + .9, E4, .06)
        slab(m, X - 1.2, X - .2, y1 - 2.4, y1 - 1.1, z + .9, z + 2.2, E4, .08)
        tube('steel', (X - .2, y1 - 1.8, z + 1.5), (X + 1.1, y1 - 1.8, z + 1.5), .22, None, 16)
        man(X + .4, y1 - 3.3, z, 0)
    tube('rope', (x1 - 1.8, y0 + 1.4, z + 1.2), (x1 - .4, y0 + 1.4, z + 1.2), 1.1, None, 24)      # a spare rope of the hoist
    ym = (y0 + y1) / 2
    slab('ochre', x0, x1, ym - .2, ym + .2, z + h - .7, z + h - .3, E4, .04)


def market(x0, x1, y0, y1, z, h):
    for i in range(6):
        X, Y, c = x0 + 1.6 + i * 3.2, y0 + 2 + (i % 2) * 2.6, CLOTHS[i % 4]
        put(c, [(X - 1.3, Y - 1.1, z + 2.1), (X + 1.3, Y - 1.1, z + 2.1), (X + 1.3, Y + 1.1, z + 2.7), (X - 1.3, Y + 1.1, z + 2.7)], [(0, 1, 2, 3), (3, 2, 1, 0)], None)
        for s in (-1, 1):
            tube('slate', (X + s * 1.2, Y - 1.0, z), (X + s * 1.2, Y - 1.0, z + 2.1), .03, None, 6)
            tube('slate', (X + s * 1.2, Y + 1.0, z), (X + s * 1.2, Y + 1.0, z + 2.7), .03, None, 6)
        slab('timber', X - 1.1, X + 1.1, Y - .5, Y + .2, z + .8, z + .86, E4, .02)
        for k in range(5):
            box(R.choice(('rust', 'leaf', 'white', 'ochre')), (.25, .25, .2), move(X - .9 + k * .44, Y - .15, z + .97), .03)
        man(X, Y + .7, z, math.pi, R.choice(('overall', 'vest', 'cloth_a')))
        man(X + .5, Y - 1.5, z, .2, R.choice(('overall', 'vest', 'army')))


def oxygen(x0, x1, y0, y1, z, h):
    for i in range(4):
        X = x0 + 2.4 + i * 4.8
        tube('hull', (X, y1 - 3, z), (X, y1 - 3, z + 6.6), 1.35, None, 28)
        tube('hull', (X, y1 - 3, z + 6.6), (X, y1 - 3, z + 7.6), 1.35, None, 28, .5)
        for q in (1.6, 3.6, 5.6):
            tube('steel', (X, y1 - 3, z + q), (X, y1 - 3, z + q + .25), 1.45, None, 28)
        hose('steel', [(X, y1 - 3, z + 7.5), (X + .4, y1 - 3, z + 8.6), (X + 2.4, y1 - 3, z + 8.6), (X + 2.4, y1 - 4.6, z + 4), (X + 2.4, y1 - 4.6, z + .3)], .16, None, 10)
        slab('ember', X - .35, X + .35, y1 - 4.42, y1 - 4.36, z + .7, z + 1.2, E4, .01)
    for i in range(3):
        tube('white', (x0 + 2 + i * 3, y0 + 1.6, z + 1.0), (x0 + 4.4 + i * 3, y0 + 1.6, z + 1.0), .8, None, 20)
    man(x0 + 12.5, y0 + 1.5, z, 1)
    man(x0 + 15, y0 + 1.7, z, 4)


def water(x0, x1, y0, y1, z, h):
    for i in range(2):
        X = x0 + 2.4 + i * 5
        tube('hull', (X, y1 - 3, z), (X, y1 - 3, z + 5.8), 2.2, None, 32)
        tube('white', (X, y1 - 3, z + 5.8), (X, y1 - 3, z + 6.4), 2.2, None, 32, .8)
        tube('steel', (X, y1 - 3, z + 2.8), (X, y1 - 3, z + 3.0), 2.28, None, 32)


def scale(x0, x1, y0, y1, z, h):
    slab('steel', x0 + 1.4, x0 + 3.0, y0 + 1.4, y0 + 3.0, z + .02, z + .22, E4, .04)
    box('vein_cu', (1.1, 1.0, .8), move(x0 + 2.2, y0 + 2.2, z + .65), .2)
    man(x0 + 4.2, y0 + 2.2, z, 1.4, 'vest')
    man(x0 + .9, y0 + 2.4, z, -1.4, 'rust')


def bar(x0, x1, y0, y1, z, h):
    c = (x0 + 2.4, y0 + 2.4)
    tube('steel', (*c, z + 1.0), (*c, z + 1.12), .95, None, 28)
    tube('slate', (*c, z), (*c, z + 1.0), .3, None, 12)
    shelf(x0 + 4.4, x1 - .4, y1 - .8, z, 2.0)
    for t in (2.4, 3.4, .6):
        man(c[0] + 1.35 * math.cos(t), c[1] + 1.35 * math.sin(t), z, t + math.pi / 2, R.choice(('overall', 'rust', 'army')))


def artel(x0, x1, y0, y1, z, h):
    for i in range(2):
        bunk(x0 + 1.6 + i * 2.4, y1 - .9, z, 2)
    man(x0 + 4, y0 + 1.5, z, 1)


KIND = dict(bar_a=beds, bar_b=beds, homes_1=homes, homes_2=homes, canteen=canteen, kitchen=kitchen, school=school, garden=garden, bath=bath, clinic=clinic, suits=suits, lamps=lamps, office=desks,
            eyes=lambda *a: desks(*a, screen='cyan'), gauge=lambda *a: desks(*a, screen='green'), store=goods, shop=goods, arms=goods, refuge=refuge, works=works, market=market, oxygen=oxygen, water=water,
            scale=scale, bar=bar, artel=artel)


def furnish(key, *a):
    keep, K.STAGE[0] = K.STAGE[0], 0
    KIND[key](*a)
    K.STAGE[0] = keep
