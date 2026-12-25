"""The ore train «Обоз» for the drafts of the Moon: a tractor and hoppers that drive, brake and steer each for itself.

A car stands in a frame F: y is where it goes, x its right hand, z up, 0 the ground. Metres. Stage 2 is what the war left (the
wheel, the frame, the bays of the standard, the joint), stage 3 what «Перевал» ordered, stage 4 what the raids have added.
"""
import math
import random

import numpy as np
from mathutils import Matrix, Vector, noise

import parts as K
from parts import WALL, bolts, box, guts, hose, loft, move, prism, put, skin, slab, spin, text, tube

R = random.Random(23)
WHEEL = .62                       # the wheel of the «Вол»: one tyre for the whole district
HEAD, CAR, STEP = 7.0, 5.6, 6.5   # tractor, hopper, from hopper to hopper
FIRST = HEAD / 2 + .9 + CAR / 2   # from the middle of the tractor to the middle of the first hopper
UP = spin(math.pi / 2, 'X') @ spin(math.pi / 2, 'Y')


def stage(i):
    K.STAGE[0] = i


def wall(o, n, v=(0, 0, 1)):
    n, v = Vector(n).normalized(), Vector(v)
    v = (v - n * v.dot(n)).normalized()
    u = v.cross(n)
    return Matrix(((u.x, v.x, n.x, o[0]), (u.y, v.y, n.y, o[1]), (u.z, v.z, n.z, o[2]), (0, 0, 0, 1)))


def wheel(F, turn=0.0):
    """x goes out of the car. A tyre with cut lugs, a closed cap over the motor: the cap says there is something in it."""
    F = F @ spin(turn, 'X')
    n = 44

    def ring(x, r):
        return [tuple(F @ Vector((x, r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n)))) for i in range(n)]
    loft('rubber', [ring(x, r) for x, r in ((-.17, .36), (-.21, .43), (-.215, .52), (-.19, .575), (-.12, .588), (.12, .588), (.19, .575), (.215, .52), (.21, .43), (.17, .36))], smooth=True)
    for i in range(24):
        a = i * math.tau / 24
        for s in (-1, 1):
            G = F @ spin(a + (s * .065), 'X') @ move(s * .108, 0, WHEEL - .024) @ spin(s * .42)
            box('rubber', (.205, .070, .052), G, .010)
        box('rubber', (.030, .055, .075), F @ spin(a, 'X') @ move(.200, 0, .545), .008)
    loft('dark', [ring(.165, .372), ring(.185, .365), ring(.150, .335), ring(.105, .325)])
    loft('grey', [ring(.105, .328), ring(.135, .318), ring(.150, .285), ring(.150, .0001)])
    for i in range(3):
        P = []
        for j in range(7):
            t = i * math.tau / 3 + .14 + j * (math.tau / 3 - .28) / 6
            P.append((.255 * math.cos(t), .255 * math.sin(t)))
        for j in range(6, -1, -1):
            t = i * math.tau / 3 + .22 + j * (math.tau / 3 - .44) / 6
            P.append((.125 * math.cos(t), .125 * math.sin(t)))
        prism('slate', P, .148, .166, F @ UP)
    tube('dark', (.14, 0, 0), (.180, 0, 0), .078, F, 24)
    for i in range(6):
        a = i * math.tau / 6
        tube('steel', (.178, .052 * math.cos(a), .052 * math.sin(a)), (.186, .052 * math.cos(a), .052 * math.sin(a)), .009, F, 6)
    slab('ochre', .1655, .1675, -.012, .012, .165, .235, F, 0)


def leg(F, s):
    """How a wheel hangs on the frame: a fork, a spring, the cable to its motor. F at the wheel's middle, s: the side."""
    prism('dark', [(-.20, .30), (.20, .30), (.14, -.06), (.05, -.11), (-.05, -.11), (-.14, -.06)], -.055, .055, F @ move(-s * .33, 0, 0) @ UP)
    box('slate', (.20, .30, .26), F @ move(-s * .42, 0, .30), .03)
    tube('brass', (-s * .40, .17, .10), (-s * .46, .24, .52), .042, F, 16)
    tube('steel', (-s * .38, .15, -.02), (-s * .40, .17, .12), .026, F, 14)
    hose('cable', [(-s * .30, -.05, .02), (-s * .34, -.22, .12), (-s * .44, -.28, .34), (-s * .56, -.20, .46)], .016, F)


def guard(F, s, m, wide=.50, r=.735, a0=-1.05, a1=1.05):
    """A bent wing over the wheel."""
    n = 9
    L = []
    for i in range(n):
        a = a0 + (a1 - a0) * i / (n - 1)
        c, q = math.sin(a), math.cos(a)
        L.append([tuple(F @ Vector((x, k * c, k * q))) for x, k in ((-wide / 2, r), (wide / 2, r), (wide / 2, r + .045), (-wide / 2, r + .045))])
    loft(m, L if s > 0 else L[::-1], caps=True)
    for a in (a0, a1):
        box('dark', (wide + .02, .05, .10), F @ move(0, r * math.sin(a), r * math.cos(a)) @ spin(-a, 'X'), .012)


def axle(F, y, m=None, turn=0.0, rear=False):
    for s in (-1, 1):
        G = F @ move(s * 1.18, y, WHEEL)
        stage(2)
        wheel(G @ (spin(math.pi) if s < 0 else Matrix.Identity(4)), turn + .5 * s)
        leg(G, s)
        if m:
            stage(3)
            guard(G, s, m)
    stage(2)
    tube('dark', (-.80, y, WHEEL + .30), (.80, y, WHEEL + .30), .085, F, 16)


def flank(F, y0, y1, z0, z1, s, pal, seed, word=''):
    """A side of the frame between the wheels: a bay of the standard with its lid."""
    o = F @ wall((s * 1.05, y0 if s > 0 else y1, z0), (s, 0, 0))
    w, h = y1 - y0, z1 - z0
    slab('dark', 0, w, 0, h, -.30, -.18, o, .02)
    skin(o, w, h, pal, .30, seed=seed)
    if word:
        slab('dark', .06, .06 + .030 * len(word) + .06, h - .115, h - .050, .012, .020, o, .004)
        text(word, .040, 'white', o @ move(.09, h - .083, .0212), 'LEFT')


# ---- the hopper

BOWL = [(-.52, 1.22), (.52, 1.22), (1.18, 1.86), (1.34, 2.62), (-1.34, 2.62), (-1.18, 1.86)]


def bowl(F, L, m, second, least, seed):
    """The tub: thick walls, ribs, a belt; it lies on the frame by two hinges on the right and tips to the right."""
    n = len(BOWL)
    side_on = F @ spin(math.pi / 2, 'X')     # x across, y up, z to the back
    inner = [(x * .93, 1.30 + (z - 1.22) * .97) for x, z in BOWL]
    for y in (-1, 1):                         # the end walls lean out
        S = [(x * (1 if z > 2 else .98), z) for x, z in BOWL]
        prism(m, S, -y * L / 2 - .035, -y * L / 2 + .035, side_on)
        for x in (-.62, 0, .62):
            slab('slate', x - .045, x + .045, y * (L / 2 + .02) - .045, y * (L / 2 + .02) + .045, 1.30, 2.56, F, .015)
        slab('slate', -1.22, 1.22, y * (L / 2 + .02) - .05, y * (L / 2 + .02) + .05, 1.98, 2.10, F, .015)
    for i in range(n):
        if i == 3:
            continue
        a, b = Vector(BOWL[i]), Vector(BOWL[(i + 1) % n])
        c, d = Vector(inner[i]), Vector(inner[(i + 1) % n])
        q = [(a.x, a.y), (b.x, b.y), (d.x, d.y), (c.x, c.y)]
        prism(m if i in (1, 2, 4, 5) else 'dark', q, -L / 2, L / 2, side_on)
    r = random.Random(seed)
    k = 6
    for j in range(k + 1):
        y = -L / 2 + .06 + j * (L - .12) / k
        for s in (-1, 1):
            for (x0, z0), (x1, z1) in (((.52, 1.22), (1.18, 1.86)), ((1.18, 1.86), (1.34, 2.62))):
                d = Vector((x1 - x0, 0, z1 - z0))
                nrm = Vector((d.z, 0, -d.x)).normalized()
                p = Vector(((x0 + x1) / 2, y, (z0 + z1) / 2)) + nrm * .035
                A = Matrix(((s * nrm.x, 0, s * d.normalized().x, s * p.x), (0, 1, 0, y), (nrm.z, 0, d.normalized().z, p.z), (0, 0, 0, 1)))
                box('slate' if j % 3 else 'dark', (.075, .085, d.length + .02), F @ A, .015)
        if j < k:
            w = (L - .12) / k - .11
            for s in (-1, 1):
                d = Vector((.16, 0, .76)).normalized()
                nrm = Vector((d.z * s, 0, -d.x))
                o = F @ wall((s * 1.185, y + (.055 if s > 0 else .055 + w), 1.90), nrm, (d.x * s, 0, d.z))
                skin(o, w, .66, (m, second, 'grey'), least, .03, open_=0, vents=0, seed=r.random())
    # The rim, worn by the shovel, and the belt.
    for s in (-1, 1):
        slab('steel', s * 1.34 - .055, s * 1.34 + .055, -L / 2 - .05, L / 2 + .05, 2.58, 2.68, F, .02)
        slab('dark', s * 1.195 - .03, s * 1.195 + .05, -L / 2, L / 2, 1.82, 1.90, F, .012)
    for y in (-1, 1):
        slab('steel', -1.34, 1.34, y * L / 2 - .055, y * L / 2 + .055, 2.58, 2.68, F, .02)


def covers(F, L, m, open_=(0, 0)):
    """Two leaves over the ore: where a stone weighs a sixth, a bump throws it out."""
    for s, a in zip((-1, 1), open_):
        G = F @ move(s * 1.30, 0, 2.70) @ spin((math.pi if s > 0 else 0)) @ spin(-.10 - a, 'Y')
        slab(m, .0, 1.30, -L / 2 + .02, L / 2 - .02, 0, .045, G, .015)
        for i in range(5):
            y = -L / 2 + .25 + i * (L - .5) / 4
            slab('slate', .04, 1.24, y - .04, y + .04, .04, .085, G, .014)
            tube('steel', (-.02, y - .10, .02), (-.02, y + .10, .02), .035, G, 14)
        slab('dark', 1.20, 1.30, -L / 2 + .02, L / 2 - .02, -.01, .075, G, .015)
        for y in (-1.2, 1.2):
            slab('ochre', .55, .78, y - .16, y + .16, .044, .056, G, .006)


def ore(F, L, seed, stone_mat='ore'):
    """A heap of ore under a net."""
    n, m = 44, 22
    V = []
    for i in range(n + 1):
        for j in range(m + 1):
            y, x = -L / 2 + .1 + i * (L - .2) / n, -1.24 + j * 2.48 / m
            h = .46 * (1 - (x / 1.24) ** 2) * (1 - (2 * abs(y) / L) ** 4) + .16 * noise.noise(Vector((x * 2.2, y * 2.2, seed))) + .13 * abs(noise.noise(Vector((x * 6, y * 6, seed)))) + .05 * noise.noise(Vector((x * 15, y * 15, seed)))
            V.append((x, y, 2.50 + max(-.1, h)))
    put(stone_mat, V, [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j)[::-1] for i in range(n) for j in range(m)], F)


def net(F, L, seed):
    for i in range(9):
        y = -L / 2 + .3 + i * (L - .6) / 8
        hose('rubber', [(-1.38, y, 2.52), (-1.1, y, 2.80), (-.4, y + .05, 3.05), (.4, y - .05, 3.05), (1.1, y, 2.80), (1.38, y, 2.52)], .012, F, 6, 5)
    for x, z in ((-1.0, 2.86), (-.5, 3.03), (0, 3.08), (.5, 3.03), (1.0, 2.86)):
        hose('rubber', [(x, -L / 2, 2.62), (x, -L / 2 + .5, z), (x, 0, z + .02), (x, L / 2 - .5, z), (x, L / 2, 2.62)], .012, F, 6, 6)


def hopper(F, number, kind='own', cut=False, live=True):
    """kind: own (ordered by «Перевал») or other (taken from another train, no covers, a net). cut: its cable forward is torn off."""
    L = 4.9
    m, second = ('ochre', 'grey') if kind == 'own' else ('army', 'army2')
    stage(2)
    slab('dark', -.30, .30, -CAR / 2 + .1, CAR / 2 - .1, .78, 1.10, F, .03)
    for y in (-2.45, -.9, .9, 2.45):
        slab('slate', -1.0, 1.0, y - .09, y + .09, .90, 1.08, F, .02)
    for s in (-1, 1):
        slab('dark', s * .92 - .07, s * .92 + .07, -CAR / 2 + .25, CAR / 2 - .25, .96, 1.12, F, .02)
    axle(F, 1.75, 'grey' if kind == 'own' else 'army2', .3)
    axle(F, -1.75, 'grey' if kind == 'own' else 'army2', .9)
    stage(2)
    pal = ('white', 'slate', 'ochre')
    flank(F, -.92, .92, .50, 1.14, 1, pal, number * 3 + 1, 'ТЯГА')
    flank(F, -.92, .92, .50, 1.14, -1, ('grey', 'slate', 'grey'), number * 3 + 2)
    stage(3 if kind == 'own' else 4)
    bowl(F, L, m, second, .5, number)
    # The hinges on the right, the rams on the left.
    for s in (-1, 1):      # small lamps on the frame; they burn only when the car has lost its thread
        for y in (-2.62, 2.62):
            box('dark', (.05, .20, .09), F @ move(s * 1.01, y, 1.04), .012)
            box('dark' if live else 'amber', (.012, .13, .040), F @ move(s * 1.038, y, 1.04), .004)
    for y in (-1.5, 0, 1.5):
        box('steel', (.22, .20, .20), F @ move(.78, y, 1.20), .03)
        tube('dark', (.78, y - .16, 1.20), (.78, y + .16, 1.20), .05, F, 14)
    for y in (-1.1, 1.1):
        tube('grey', (-.72, y, .98), (-1.02, y, 1.62), .072, F, 18)
        tube('steel', (-.98, y, 1.54), (-1.12, y, 1.86), .042, F, 14)
    if kind == 'own':
        covers(F, L, 'grey')
    else:
        ore(F, L, number)
        net(F, L, number)
        slab('grey', -.55, .25, -L / 2 - .10, -L / 2 - .075, 2.12, 2.50, F @ spin(.02, 'Y'), .008)      # a patch, welded askew
        slab('ochre', 1.24, 1.30, .35, 1.15, 2.05, 2.45, F @ move(.02, 0, 0), .008)
    # Behind: lamps in the frame, rungs, the number, the socket for the next one.
    stage(3)
    y = -CAR / 2 + .02
    slab('slate', -1.18, 1.18, y - .10, y + .10, .80, 1.06, F, .03)
    for s in (-1, 1):
        slab('dark', s * .92 - .20, s * .92 + .20, y - .125, y - .09, .86, 1.00, F, .015)
        box('red' if live else 'black', (.26, .008, .028), F @ move(s * .92, y - .128, .95), .003)
        box('dark' if live else 'amber', (.10, .008, .028), F @ move(s * .74, y - .128, .895), .003)
    for i in range(4):
        hose('steel', [(-1.08, y + .02, 1.18 + i * .30), (-1.08, y - .10, 1.18 + i * .30), (-.78, y - .10, 1.18 + i * .30), (-.78, y + .02, 1.18 + i * .30)], .013, F, 8, 4)
    o = F @ wall((.88, -L / 2 - .075, 2.30), (0, -1, 0))
    slab('dark', -.26, .0, -.09, .09, .02, .032, o, .006)
    text('О-%d' % number, .105, 'white', o @ move(-.13, 0, .034))
    socket(F @ move(.62, y - .10, 1.24), True)
    joint(F, cut)


def socket(F, plugged):
    """Where the cable of the next car goes in: a flap, two sleeves, a light that says the thread is whole. Looks to -y."""
    slab('slate', -.17, .17, -.02, .16, -.15, .15, F, .02)
    slab('ochre', -.18, .18, -.10, .06, .145, .170, F, .008)
    for x in (-.075, .075):
        tube('steel', (x, -.01, -.01), (x, -.055, -.01), .058, F, 22)
        tube('black', (x, -.05, -.01), (x, -.058, -.01), .044, F, 22)


def plug(F, x, m):
    tube('dark', (x, -.05, -.01), (x, -.20, -.02), .050, F, 20)
    tube(m, (x, -.10, -.013), (x, -.15, -.017), .056, F, 20)


def joint(F, cut):
    """The joint forward: a fork, a ball, a bellows; the two threads hang in a bow beside it, a chain under it."""
    stage(2)
    y0, y1 = CAR / 2 - .15, CAR / 2 + .88
    for s in (-1, 1):
        tube('slate', (s * .62, y0, .95), (s * .07, y1 - .16, .92), .062, F, 16)
        box('dark', (.22, .22, .24), F @ move(s * .62, y0, .95), .03)
    tube('slate', (0, y0, .92), (0, y1 - .10, .92), .085, F, 18)
    for i in range(7):
        tube('rubber', (0, y0 + .12 + i * .062, .92), (0, y0 + .155 + i * .062, .92), .125, F, 22)
    tube('steel', (0, y1 - .13, .80), (0, y1 - .13, 1.04), .105, F, 22)
    tube('dark', (0, y1 - .13, 1.03), (0, y1 - .13, 1.08), .070, F, 18)
    hose('steel', [(-.28, y0, .78), (-.22, y0 + .35, .56), (-.18, y0 + .72, .54), (-.16, y1 + .06, .80)], .016, F)
    stage(4 if cut else 3)
    G = F @ move(.62, y1 - .02, 1.24)      # the socket of the car before
    for x, m in ((-.075, 'ochre'), (.075, 'white')):
        root = Vector((.62 + x * .8, y0 + .12, 1.02))
        if cut and x > 0:
            hose('cable', [root, root + Vector((.02, .16, -.10)), root + Vector((.05, .26, -.34)), root + Vector((.04, .30, -.62)), root + Vector((.10, .42, -.86))], .030, F)
            for i in range(5):
                a = i * math.tau / 5
                e = root + Vector((.10, .42, -.86))
                tube('brass', e, e + Vector((.03 * math.cos(a), .07, .03 * math.sin(a) - .02)), .006, F, 6)
            continue
        plug(G, x, m)
        hose('cable' if x > 0 else 'rubber', [G.translation * 0 + Vector((.62 + x, y1 - .22, 1.22)), Vector((.62 + x, y1 - .40, 1.10)), Vector((.62 + x, y1 - .58, .92)), Vector((.62 + x, y0 + .30, .90)), root], .030, F)


# ---- the tractor

def tractor(F, name='О-1'):
    stage(2)
    slab('dark', -.42, .42, -HEAD / 2 + .2, HEAD / 2 - .5, .72, 1.12, F, .04)
    for y in (2.15, .3, -.95, -2.3):
        slab('slate', -1.0, 1.0, y - .10, y + .10, .92, 1.12, F, .02)
    axle(F, 2.12, 'grey', .1)
    axle(F, -1.05, 'grey', .5)
    axle(F, -2.52, 'grey', 1.2)
    cab(F)
    power(F)
    # Steps, the bumper with its winch, lamps deep in the frame.
    stage(3)
    y = HEAD / 2
    P = [(-1.24, .62), (1.24, .62), (1.30, .82), (1.24, 1.20), (-1.24, 1.20), (-1.30, .82)]
    prism('slate', P, -y - .02, -y + .34, F @ spin(math.pi / 2, 'X'))
    slab('dark', -.52, .52, y - .02, y + .06, .74, 1.10, F, .03)
    tube('steel', (-.24, y + .02, .92), (.24, y + .02, .92), .085, F, 22)
    for i in range(9):
        tube('grey', (-.21 + i * .050, y + .02, .92), (-.18 + i * .050, y + .02, .92), .096, F, 22)
    for s in (-1, 1):
        slab('black', s * .90 - .23, s * .90 + .23, y - .01, y + .025, .80, 1.08, F, .02)
        slab('grey', s * .90 - .26, s * .90 + .26, y, y + .05, 1.07, 1.13, F, .015)
        for k in range(2):
            tube('dark', (s * .90 + (k - .5) * .20, y + .01, .95), (s * .90 + (k - .5) * .20, y + .035, .95), .080, F, 24)
            tube('cold', (s * .90 + (k - .5) * .20, y + .030, .95), (s * .90 + (k - .5) * .20, y + .038, .95), .050, F, 24)
        box('amber', (.05, .02, .022), F @ move(s * 1.19, y + .0, .93), .004)
        tube('ochre', (s * .70, y + .03, .72), (s * .70, y + .13, .72), .035, F, 14)
        # The cage: the same tube goes from the bumper over the cab to the deck.
        hose('dark', [(s * .92, y + .02, 1.16), (s * .90, y - .02, 1.78), (s * .76, y - .90, 3.12), (s * .74, y - 1.28, 3.47), (s * .80, y - 2.62, 3.47), (s * 1.02, y - 3.00, 2.90), (s * 1.10, y - 3.08, 1.90)], .042, F, 12, 9)
    tube('dark', (-.75, y - 1.34, 3.47), (.75, y - 1.34, 3.47), .036, F, 12)
    slab('dark', -.62, .62, y - 1.36, y - 1.22, 3.42, 3.55, F, .02)
    for i in range(6):
        box('cold', (.13, .006, .045), F @ move(-.45 + i * .18, y - 1.217, 3.485), .003)
    # What the raids have added: bars before the glass and the door, a wheel on the roof, a box of tools.
    stage(4)
    for s in (-1, 1):
        o = F @ wall((s * 1.27, (y - 2.62) if s > 0 else (y - 1.02), 1.98), (s, 0, .20))
        for q in ((0, 1.60, 0, .035), (0, 1.60, .92, .955), (0, .035, 0, .955), (1.565, 1.60, 0, .955)):
            slab('army2', q[0], q[1], q[2], q[3], 0, .04, o, .008)
        for i in range(8):
            slab('army', .03, 1.57, .10 + i * .105, .125 + i * .105, .0, .055, o, .005)
        for x in (.10, 1.50):
            for z in (.05, .90):
                tube('steel', (x, z, 0), (x, z, -.18), .016, o, 8)
    wheel(F @ move(.32, y - 2.02, 3.62) @ spin(-math.pi / 2, 'Y'), .4)
    hose('rubber', [(-.45, y - 2.02, 3.44), (-.2, y - 2.02, 3.84), (.32, y - 2.02, 3.92), (.85, y - 2.02, 3.84), (.98, y - 2.02, 3.46)], .018, F)
    slab('ochre', -.86, -.38, y - 2.50, y - 1.72, 3.44, 3.70, F, .03)


def pane(F, q, m, inset, out, rim=None):
    """A pane on four corners, going round as seen from outside: drawn in from its edges, raised by `out`."""
    q = [Vector(p) for p in q]
    n = (q[1] - q[0]).cross(q[3] - q[0]).normalized()
    c = sum(q, Vector()) / 4
    P = []
    for i in range(4):
        a, b = (q[i - 1] - q[i]).normalized(), (q[(i + 1) % 4] - q[i]).normalized()
        k = max(.25, a.cross(b).length)
        P.append(q[i] + (a + b) * inset / k)
    V = [tuple(p - n * .02) for p in P] + [tuple(p + n * out) for p in P]
    put(m, V, [(4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], F)
    return n, c


def cab(F):
    """Faces and edges: the corners are cut, the nose is low, the sides lean in; two rooms, the driver and the air lock behind him."""
    stage(3)
    f = HEAD / 2
    back, cut = f - 2.95, .62
    levels = ((1.12, f - .16, 1.13, .30), (1.40, f - .02, 1.17, .36), (1.68, f - .06, 1.17, .36), (1.90, f - .26, 1.14, .38), (3.10, f - .98, .97, .30), (3.38, f - 1.30, .86, .26))

    def ring(i):
        z, y, w, c = levels[i]
        return [(-w, back, z), (-w, y - cut, z), (-w + c, y, z), (w - c, y, z), (w, y - cut, z), (w, back, z)]
    G = [ring(i) for i in range(len(levels))]
    for i, m in ((0, 'slate'), (1, 'grey'), (2, 'grey'), (3, 'white'), (4, 'white')):
        q = [[tuple(F @ Vector(p)) for p in g[::-1]] for g in (G[i], G[i + 1])]
        loft(m, q)
    put('white', G[-1], [(5, 4, 3, 2, 1, 0)][::1], F)
    put('dark', [(x, y + .001, z) for x, y, z in (G[0][0], G[0][5], G[3][5], G[5][5], G[5][0], G[3][0])], [(0, 1, 2, 3, 4, 5)], F)
    # The glass: one pane ahead, one on each cut corner; the frame is thick, the brow carries a shade.
    lo, hi = G[3], G[4]
    for j0, j1 in ((3, 2), (4, 3), (2, 1)):
        q = [lo[j0], lo[j1], hi[j1], hi[j0]]
        pane(F, q, 'dark', .03, .030)
        n, c = pane(F, q, 'glass', .115, .040)
    b_, t_ = Vector(lo[3]).lerp(Vector(lo[2]), .5), Vector(hi[3]).lerp(Vector(hi[2]), .5)
    d = (t_ - b_).normalized()
    n = Vector((0, d.z, -d.y))
    o = F @ wall((.70, b_.y, b_.z), n, d)
    L = (t_ - b_).length
    slab('dark', .68, .72, .08, L - .06, .03, .064, o, .012)
    tube('steel', (.30, .13, .055), (.62, .58, .060), .010, o, 8)
    prism('slate', [(-.02, L - .20), (1.42, L - .20), (1.38, L + .05), (.02, L + .05)], .03, .13, o)
    for i in range(5):
        slab('dark', .14 + i * .24, .28 + i * .24, L - .16, L - .02, .125, .136, o, .006)
    # The nose: a grille of the cooler, two lids, the name on a small plate.
    a_, b2 = Vector(G[1][3]), Vector(G[2][3])
    o = F @ wall((.80, a_.y, 1.40), (0, 1, .10), (0, -.1, 1))
    slab('dark', .28, 1.32, .02, .24, -.03, .020, o, .015)
    for i in range(4):
        slab('slate', .32, 1.28, .045 + i * .048, .066 + i * .048, .01, .034, o, .005)
    for x in (.02, 1.36):
        slab('white', x, x + .22, .03, .23, 0, .026, o, .012)
        bolts(o, x + .03, .06, x + .19, .20, .026)
    o = F @ wall((.72, f - .20, 1.78), (0, .75, .66), (0, -.66, .75))
    slab('dark', .50, .94, -.055, .055, .0, .055, o, .010)
    text('ОБОЗ', .070, 'white', o @ move(.72, 0, .0565))
    for s in (-1, 1):
        w0, w1 = levels[3][2], levels[4][2]
        k = math.atan2(w0 - w1, 1.20)
        y1 = f - .26 - cut
        q = F @ wall((s * w0, back if s > 0 else y1, 1.90), (s * math.cos(k), 0, math.sin(k)))
        W = y1 - back
        u = (lambda p, r: (p, r)) if s > 0 else (lambda p, r: (W - r, W - p))
        # From the back: the lock with its door, then the driver's window.
        c = u(.08, 1.00)
        slab('dark', c[0] - .03, c[1] + .03, -.66, 1.18, -.03, .012, q, .02)
        prism('white', [(c[0] + .12, -.62), (c[1] - .12, -.62), (c[1], -.50), (c[1], 1.03), (c[1] - .12, 1.15), (c[0] + .12, 1.15), (c[0], 1.03), (c[0], -.50)], .0, .045, q)
        slab('glass', c[0] + .28, c[1] - .28, .62, .94, .04, .050, q, .02)
        slab('grey', c[0] + .16, c[1] - .16, -.40, .28, .04, .056, q, .02)
        tube('dark', ((c[0] + c[1]) / 2, .43, .04), ((c[0] + c[1]) / 2, .43, .075), .090, q, 24)
        slab('ochre', (c[0] + c[1]) / 2 - .075, (c[0] + c[1]) / 2 + .075, .415, .445, .07, .09, q, .006)
        c = u(1.12, W - .03)
        P = [(c[0], .14), (c[1], .14), (c[1] - (.10 if s > 0 else 0), 1.02), (c[0] + (0 if s > 0 else .10), 1.02)]
        mid = Vector((sum(x for x, _ in P) / 4, sum(z for _, z in P) / 4))
        prism('dark', P, .0, .030, q)
        prism('glass', [tuple(mid + (Vector(p) - mid) * .86) for p in P], .02, .037, q)
        for i in range(3):
            slab('dark', s * 1.05 - .16, s * 1.05 + .16, back + .10, back + 1.0, .44 + i * .26, .48 + i * .26, F, .01)
        # Mirrors that are cameras, a grip along the edge.
        tube('dark', (s * 1.10, y1 + .10, 2.55), (s * 1.42, y1 + .22, 2.60), .020, F, 10)
        box('slate', (.12, .16, .22), F @ move(s * 1.46, y1 + .23, 2.60), .03)
        box('glass', (.07, .004, .10), F @ move(s * 1.46, y1 + .312, 2.60), .003)


def power(F):
    """Behind the cab: the block that feeds the whole train. The bays are on both sides, the plates that shed its heat look at the sky."""
    stage(3)
    y1, y0 = HEAD / 2 - 3.15, -HEAD / 2 + .12
    L = y1 - y0
    slab('dark', -.98, .98, y0, y1, 1.36, 2.62, F, .04)
    stage(2)
    for s in (-1, 1):
        for i, (word, seed) in enumerate((('БАТАРЕЯ', 11), ('БАТАРЕЯ', 12), ('БОРТОВОЙ БЛОК', 15))):
            w = L / 3 - .05
            a = y0 + .03 + i * L / 3
            o = F @ wall((s * 1.13, a if s > 0 else a + w, 1.42), (s, 0, 0))
            slab('slate', -.02, w + .02, -.03, 1.13, -.18, -.02, o, .02)
            slab('white' if i < 2 else 'grey', .03, w - .03, .02, 1.08, -.02, .035, o, .02)
            slab('dark', .10, w - .10, .60, .92, .03, .040, o, .012)
            if i < 2:
                for k in range(5):
                    slab('slate', .13, w - .13, .635 + k * .055, .660 + k * .055, .036, .052, o, .004)
            else:
                guts(o, .13, .63, w - .13, .89, .20)
            tube('steel', (w / 2 - .16, .20, .075), (w / 2 + .16, .20, .075), .014, o, 10)
            for x in (-.16, .16):
                tube('steel', (w / 2 + x, .20, .03), (w / 2 + x, .20, .075), .012, o, 8)
            bolts(o, .07, .06, w - .07, 1.04, .035)
            box('green', (.022, .006, .003), o @ move(w - .10, 1.0, .037), .001)
            text(word, .036, 'inked', o @ move(.08, .995, .0362), 'LEFT')
    stage(3)
    for i in range(3):       # the plates: six leaves, half open while the train stands
        a = y0 + .06 + i * L / 3
        for s in (-1, 1):
            G = F @ move(s * .06, a, 2.68) @ spin(-s * .16, 'Y')
            slab('bronze2', *sorted((s * .02, s * 1.0)), 0, L / 3 - .08, 0, .035, G, .008)
            for k in range(6):
                slab('dark', *sorted((s * .06, s * .96)), .07 + k * .15, .085 + k * .15, .034, .040, G, 0)
    slab('dark', -.05, .05, y0, y1, 2.60, 2.78, F, .015)
    tube('steel', (-.82, y1 - .02, 2.60), (-.82, y1 - .02, 4.75), .016, F, 8, .006)
    tube('dark', (.80, y1 - .05, 2.60), (.80, y1 - .05, 3.62), .030, F, 12)
    tube('amber', (.80, y1 - .05, 3.62), (.80, y1 - .05, 3.72), .055, F, 18)
    # The tail: the plate of the joint, the socket, lamps.
    yb = -HEAD / 2
    slab('slate', -1.18, 1.18, yb - .02, yb + .18, .78, 1.10, F, .03)
    for s in (-1, 1):
        box('red', (.26, .008, .028), F @ move(s * .92, yb - .024, .95), .003)
    socket(F @ move(.62, yb - .02, 1.24), True)


def train(F, cars=4, cut_at=None):
    """The whole of it on one straight. F: the middle of the tractor. cut_at: the car whose cable forward is torn."""
    tractor(F)
    for i in range(cars):
        hopper(F @ move(0, -FIRST - i * STEP, 0), i + 2, 'other' if i == 2 else 'own', cut_at == i, not (cut_at is not None and i >= cut_at))
