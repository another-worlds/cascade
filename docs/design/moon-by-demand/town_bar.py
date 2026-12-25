"""The bar «Дно» in the town «Подвес»: a tank of the first boat, hung over the street; a counter, a table made of its hatch, a board with the debts.

Called by town.py for VIEW bar. The frame of the room: its zero is the middle of the floor, x along the tank to the east, y away from the street, z up.
"""
import math
import random

import numpy as np
from mathutils import Matrix, Vector

import haul
import parts as K
import people as men
import soft as S
from parts import box, cut, hose, lightbar, loft, mark, move, prism, put, rim, shell, slab, spin, tube

R = random.Random(31)
TAU = math.tau
RIN, ROUT, ZC = 2.00, 2.09, 1.55          # the tank: inner and outer radius, its axis over the floor
X0, X1 = -3.1, 3.1
WIN = (-1.55, 1.25, .92, 2.02)            # the long window that was cut to the street: x, x, z, z
DOOR = (1.80, 2.80, .0, 2.10)


def wall(o, n, v=(0, 0, 1)):
    n, v = Vector(n).normalized(), Vector(v)
    x = v.cross(n).normalized()
    y = n.cross(x)
    return Matrix(((x.x, y.x, n.x, o[0]), (x.y, y.y, n.y, o[1]), (x.z, y.z, n.z, o[2]), (0, 0, 0, 1)))


def on(z, r=RIN, side=-1):
    """y of the tank's wall at the height z."""
    return side * math.sqrt(max(0, r * r - (z - ZC) ** 2))


def tank(F):
    nx, na = 156, 240
    for r, flip in ((RIN, -1), (ROUT, 1)):
        V = [(X0 + (X1 - X0) * i / nx, r * math.cos(j * TAU / na), ZC + r * math.sin(j * TAU / na)) for i in range(nx + 1) for j in range(na)]
        f = []
        for i in range(nx):
            x = X0 + (X1 - X0) * (i + .5) / nx
            for j in range(na):
                a = (j + .5) * TAU / na
                y, z = math.cos(a), ZC + r * math.sin(a)
                if y < 0 and any(q[0] < x < q[1] and q[2] < z < q[3] for q in (WIN, DOOR)):
                    continue
                f.append((i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j)[::flip])
        put('hull', V, f, F, True)
    for x, s in ((X0, -1), (X1, 1)):          # the ends are domes
        n = 72
        G = [[(x + s * u, v * RIN * math.cos(i * TAU / n), ZC + v * RIN * math.sin(i * TAU / n)) for i in range(n)] for u, v in ((0, 1), (.18, .985), (.36, .93), (.54, .83), (.70, .68), (.82, .48), (.88, .26), (.90, .02))]
        V = [p for g in G for p in g]
        put('hull', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)[::s] for j in range(len(G) - 1) for i in range(n)], F, True)
    for k in range(7):                        # hoops from inside: the tank is thin, they hold it round
        x = X0 + .06 + k * (X1 - X0 - .12) / 6
        n = 96
        for i in range(n):
            a, b = i * TAU / n, (i + 1) * TAU / n
            z = ZC + RIN * math.sin((a + b) / 2)
            if math.cos((a + b) / 2) < 0 and any(q[0] - .06 < x < q[1] + .06 and q[2] - .03 < z < q[3] + .03 for q in (WIN, DOOR)):
                continue
            c = F @ Matrix.Translation((x, 0, ZC)) @ spin((a + b) / 2, 'X') @ move(0, RIN - .035, 0)
            slab('metal', -.028, .028, -.035, .035, -math.pi * RIN / n - .004, math.pi * RIN / n + .004, c, .006)
    for a in (.42, 1.15, 1.95, 2.72):         # stringers along it
        y, z = (RIN - .016) * math.cos(a), ZC + (RIN - .016) * math.sin(a)
        if 0 < a < math.pi:
            G = F @ wall((0, y, z), (0, -math.cos(a), -math.sin(a)), (1, 0, 0))
            slab('metal', -.022, .022, X0, X1, -.012, .016, G, .005)


def frames(F):
    """The torch was in a hurry: a frame of angle iron hides the edge, the bead of the weld was never ground."""
    for (x0, x1, z0, z1), low in ((WIN, True), (DOOR, False)):
        for z in (z0, z1) if low else (z1,):
            y = on(z, RIN - .01)
            slab('slate', x0 - .06, x1 + .06, y - .12, y + .03, z - .035, z + .035, F, .012)
            for i in range(int((x1 - x0) / .035)):
                tube('steel', (x0 + i * .035, y + .034, z + (.040 if z == z1 else -.040)), (x0 + i * .035 + .030, y + .036, z + (.043 if z == z1 else -.043)), .0085 + R.uniform(-.002, .002), F, 8)
        for x in (x0, x1):
            P = [Vector((x, on(z, RIN - .01) - .045, z)) for z in np.linspace(max(z0, .03), z1, 12)]
            for a, b in zip(P, P[1:]):
                d = (b - a)
                G = F @ Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                slab('slate', -.035, .035, -.075, .075, -d.length / 2 - .004, d.length / 2 + .004, G, .010)
    x0, x1, z0, z1 = WIN                      # a sill one leans on, the shutter over it
    y = on(z0, RIN - .01)
    slab('timber', x0 - .02, x1 + .02, y - .06, y + .26, z0 + .035, z0 + .070, F, .012)
    for x in (x0 + .3, (x0 + x1) / 2, x1 - .3):
        prism('slate', [(0, 0), (.24, 0), (0, -.20)], -.012, .012, F @ Matrix(((0, 0, 1, x), (1, 0, 0, y + .02), (0, 1, 0, z0 + .034), (0, 0, 0, 1))), r=.003)
    P = [(on(z, ROUT + .03) - .0, z) for z in np.linspace(z1 + .05, z1 + 1.05, 9)]
    for i, (a, b) in enumerate(zip(P, P[1:])):
        c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        slab('ochre', x0, x1, -.012, .012, -.075, .075, F @ move(0, c[0], c[1]) @ spin(-math.atan2(b[0] - a[0], b[1] - a[1]), 'X'), .006)


def floor(F):
    slab('dark', X0 - .5, X1 + .5, -1.36, 1.36, -.09, -.05, F, .01)
    q = random.Random(4)
    y = -1.38
    while y < 1.36:                           # boards of ammunition crates: no two of one width
        w = q.choice((.11, .14, .14, .19))
        x = X0 - .45
        while x < X1 + .4:
            L = q.uniform(.9, 1.9)
            h = q.uniform(-.004, .003)
            slab('timber', x + .003, min(x + L, X1 + .45) - .003, y + .003, min(y + w, 1.40) - .003, -.045, h, F, .005, own=q.random())
            for s in (.05, L - .05):
                if x + s < X1 + .4:
                    tube('steel', (x + s, y + w / 2, h), (x + s, y + w / 2, h + .0015), .006, F, 10)
            x += L
        y += w


def bottle(F, kind, m):
    turn = lambda G: [[(r * math.cos(i * TAU / 40), r * math.sin(i * TAU / 40), z) for i in range(40)] for r, z in G]
    P = {0: ((.001, .0), (.036, .0), (.040, .006), (.040, .150), (.034, .180), (.016, .205), (.014, .250), (.017, .252), (.017, .262), (.001, .263)),
         1: ((.001, .0), (.048, .0), (.052, .006), (.052, .100), (.046, .122), (.020, .140), (.020, .160), (.024, .162), (.024, .178), (.001, .179)),
         2: ((.001, .0), (.030, .0), (.033, .005), (.033, .210), (.030, .222), (.013, .232), (.013, .262), (.001, .263)),
         3: ((.001, .0), (.060, .0), (.064, .008), (.064, .130), (.058, .146), (.050, .150), (.050, .170), (.001, .171))}[kind]
    loft(m, turn(P), F, smooth=True)
    loft('dark', turn([(r + .001, z) for r, z in P[-3:]]), F, smooth=True)
    a, b = {0: (.05, .12), 1: (.03, .085), 2: (.07, .15), 3: (.04, .11)}[kind]
    r = P[2][0] + .0008
    n = 14
    V = [(r * math.cos(t), r * math.sin(t), z) for z in (a, b) for t in np.linspace(-1.1, 1.1, n)]
    put('sheet', V, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], F, True)


def counter(F):
    """Across the west end: a slab of the tank that was cut out for the window, laid on two crates."""
    slab('hull', -2.30, -1.74, -.42, 1.40, 1.00, 1.022, F, .006)
    rim_ = [(-2.30, -.42), (-1.74, -.42), (-1.74, 1.40), (-2.30, 1.40)]
    rim('steel', rim_, .024, .994, 1.030, F, .03)
    for y0, y1, m in ((-.36, .42, 'army'), (.52, 1.30, 'ochre')):
        slab(m, -2.24, -1.82, y0, y1, .0, .99, F, .03)
        for z in (.16, .82):
            slab('dark', -1.822, -1.812, y0 + .04, y1 - .04, z - .03, z + .03, F, .006)
        for y in (y0 + .10, y1 - .10):
            slab('steel', -1.826, -1.800, y - .03, y + .03, .43, .56, F, .008)
            tube('steel', (-1.80, y - .035, .50), (-1.80, y + .035, .50), .010, F, 14)
        mark('box_food' if m == 'army' else 'box_parts', F @ wall((-1.8195, (y0 + y1) / 2, .66), (1, 0, 0)), .30)
    slab('warm', -1.835, -1.80, -.36, 1.30, .955, .972, F, .004)
    K.LIGHTS.append(('AREA', F @ move(-1.70, .5, .95), 6, (1, .78, .5), .5))
    # a pot whose lid is clamped: under this air water boils at 86 degrees
    P = F @ move(-2.02, 1.12, 1.03)
    turn = lambda G: [[(r * math.cos(i * TAU / 56), r * math.sin(i * TAU / 56), z) for i in range(56)] for r, z in G]
    loft('steel', turn(((.001, .0), (.125, .0), (.135, .012), (.135, .200), (.142, .204), (.142, .222), (.120, .240), (.050, .258), (.001, .260))), P, smooth=True)
    for s in (-1, 1):
        slab('dark', -.018, .018, s * .160 - .030, s * .160 + .030, .120, .145, P, .008)
        slab('ochre', -.014, .014, s * .150 - .010, s * .150 + .010, .165, .262, P, .004)
    slab('ochre', -.014, .014, -.160, .160, .262, .278, P, .005)
    tube('steel', (.05, .03, .250), (.05, .03, .300), .008, P, 14)
    haul.steam(P @ move(.05, .03, .305))
    # a small keg with a tap
    G = F @ move(-2.05, -.14, 1.03)
    tube('white', (0, 0, .17), (0, .36, .17), .125, G, 56)
    for y in (.03, .18, .33):
        tube('steel', (0, y - .008, .17), (0, y + .008, .17), .129, G, 56)
    for y in (.05, .31):
        prism('timber', [(-.13, 0), (.13, 0), (.10, .07), (-.10, .07)], y - .018, y + .018, G @ spin(math.pi / 2, 'X') @ move(0, 0, -2 * y), r=.004)
    tube('brass', (.10, .18, .10), (.17, .18, .10), .012, G, 16)
    tube('brass', (.155, .18, .10), (.155, .18, .055), .009, G, 16)
    tube('red_paint', (.150, .150, .125), (.150, .210, .125), .008, G, 14)
    for i, (x, y) in enumerate(((-1.92, .52), (-1.90, .64), (-2.00, .60))):
        haul.mug(F @ move(x, y, 1.030) @ spin(i * 1.9), ('enamel', 'white', 'enamel')[i], i == 0)
    # shelves on the dome behind the counter
    for k, z in enumerate((1.18, 1.62, 2.06)):
        w = math.sqrt(RIN ** 2 - (z + .12 - ZC) ** 2) * .74
        slab('timber', -3.46, -3.18, -w, w, z - .030, z, F, .008)
        slab('steel', -3.185, -3.175, -w, w, z + .040, z + .052, F, .003)
        slab('inside', -3.47, -3.45, -w + .05, w - .05, z + .26, z + .28, F, .002)
        K.LIGHTS.append(('AREA', F @ move(-3.40, 0, z + .27), 15, (1, .76, .48), .8))
        y = -w + .10
        while y < w - .08:
            kind = R.choice((0, 0, 1, 2, 3))
            if R.random() < .88:
                bottle(F @ move(-3.32 + R.uniform(-.03, .03), y, z) @ spin(R.uniform(-.5, .5)), kind, R.choice(('leaf', 'broth', 'murk', 'water', 'white', 'rust', 'glassy')))
            y += (.115, .135, .095, .155)[kind] + R.uniform(.0, .03)
    # the lamp of the pilot's place still burns
    tube('dark', (-3.55, .62, 2.62), (-3.42, .62, 2.62), .10, F, 40)
    tube('red', (-3.42, .62, 2.62), (-3.40, .62, 2.62), .075, F, 40)


def table(F):
    """The hatch of the tank on its own hinge post: the wheel that shut it is under the board."""
    x, y, z = .05, -.72, .78
    T_ = F @ move(x, y, 0)
    tube('steel', (0, 0, z - .045), (0, 0, z), .56, T_, 96)
    n = 72
    for i in range(n):
        a, b = i * TAU / n, (i + 1) * TAU / n
        tube('metal', (.560 * math.cos(a), .560 * math.sin(a), z - .022), (.560 * math.cos(b), .560 * math.sin(b), z - .022), .026, T_, 14)
    for i in range(12):
        a = (i + .5) * TAU / 12
        tube('dark', (.505 * math.cos(a), .505 * math.sin(a), z), (.505 * math.cos(a), .505 * math.sin(a), z + .004), .016, T_, 6)
    tube('slate', (0, 0, .03), (0, 0, z - .05), .055, T_, 32)
    for i in range(36):
        a, b = i * TAU / 36, (i + 1) * TAU / 36
        tube('ochre', (.20 * math.cos(a), .20 * math.sin(a), z - .17), (.20 * math.cos(b), .20 * math.sin(b), z - .17), .016, T_, 14)
    for a in (.3, .3 + TAU / 3, .3 + 2 * TAU / 3):
        tube('ochre', (0, 0, z - .17), (.20 * math.cos(a), .20 * math.sin(a), z - .17), .012, T_, 12)
    tube('metal', (0, 0, 0), (0, 0, .03), .26, T_, 56)
    # they play with nuts on a grid scratched into the steel
    for i in range(5):
        for a, b in (((-.13 + i * .065, -.13), (-.13 + i * .065, .13)), ((-.13, -.13 + i * .065), (.13, -.13 + i * .065))):
            tube('dark', (.02 + a[0], .10 + a[1], z + .0004), (.02 + b[0], .10 + b[1], z + .0004), .0012, T_, 6)
    for i, (p, q, m) in enumerate(((0, 1, 'steel'), (1, 1, 'steel'), (2, 0, 'steel'), (3, 2, 'steel'), (1, 3, 'brass'), (2, 2, 'brass'), (3, 3, 'brass'), (0, 3, 'brass'))):
        c = (.02 - .0975 + p * .065, .10 - .0975 + q * .065)
        prism(m, [(.020 * math.cos(k * TAU / 6 + i), .020 * math.sin(k * TAU / 6 + i)) for k in range(6)], z, z + .014, T_ @ move(*c, 0), r=.002)
        tube('black', (0, 0, z + .0141), (0, 0, z + .0146), .010, T_ @ move(*c, 0), 20)
    # what Prus can give back: seven tags out of forty
    for i in range(7):
        a = i * 2.4
        tag(T_ @ move(-.30 + .035 * math.cos(a) * (1 + i * .12), -.02 + .035 * math.sin(a) * (1 + i * .12), z + .002 + .0035 * (i // 3)) @ spin(a))
    haul.mug(T_ @ move(-.20, -.27, z) @ spin(2.4), 'white', True)
    bottle(T_ @ move(.22, -.30, z), 1, 'broth')
    b = T_ @ move(.06, -.36, z)
    haul.bowl(b)


def tag(F, m='brass'):
    """A tag: a disc with a hole and a number of notches."""
    tube(m, (0, 0, 0), (0, 0, .003), .019, F, 40)
    tube('black', (0, .013, .0030), (0, .013, .0033), .0030, F, 16)
    for k in range(3):
        slab('dark', -.010 + k * .008, -.007 + k * .008, -.010, .002, .0030, .0033, F, 0)


def debts(F):
    """The board of debts: a tag hangs while one owes. Everybody sees whose nails are full."""
    G = F @ wall((-.98, 1.36, 1.74), (.62, -.80, -.06))
    slab('slate', -.72, .72, -.44, .42, -.03, .0, G, .012)
    slab('board', -.69, .69, -.41, .39, .0, .008, G, .006)
    slab('slate', -.50, .50, .195, .378, .006, .014, G, .004)          # an old plate, turned over and painted
    mark('t_debt', G @ move(0, .287, .014), .92)
    q = random.Random(6)
    for r in range(3):
        for c in range(7):
            x, y = -.57 + c * .19, .13 - r * .185
            slab('timber', x - .070, x + .070, y + .020, y + .046, .008, .013, G, .003)
            tube('steel', (x, y, .008), (x, y, .040), .0030, G, 10)
            tube('steel', (x, y, .040), (x, y + .008, .043), .0030, G, 10)
            for k in range((6, 0, 2, 7, 0, 1, 3, 0, 4, 9, 0, 2, 0, 1, 5, 0, 0, 3, 1, 0, 2)[r * 7 + c]):
                H = G @ move(x + q.uniform(-.002, .002), y - .019, .012 + k * .0036) @ spin(q.uniform(-.25, .25))
                tag(H)
    lightbar(G @ move(0, .47, .05) @ spin(-1.0, 'X'), 1.2, .05, 'warm', .012)
    K.LIGHTS.append(('AREA', G @ move(0, .52, .34) @ spin(.75, 'X'), 62, (1, .86, .66), .8))


def stool(F, m='padding2'):
    """A bottle of a suit cut in half, a pad on it."""
    tube('white', (0, 0, .02), (0, 0, .40), .10, F, 48)
    tube('ochre', (0, 0, .30), (0, 0, .33), .1025, F, 48)
    tube('dark', (0, 0, 0), (0, 0, .022), .16, F, 48)
    tube('dark', (0, 0, .40), (0, 0, .42), .165, F, 48)
    S.pad(F @ move(0, 0, .418), .36, .36, .060, m, .16, channels=(-.06, .06), round_=.035, puff=.05, piping='dark')


def lamp(F):
    """Over the table hangs the helmet of the one who came down first; it is a lamp now."""
    x, y, z = .05, -.72, 1.95
    hose('cable', [F @ Vector(p) for p in ((x, y, z + .16), (x, y, z + .60), (x + .04, y + .12, z + 1.0), (x + .3, y + .5, 3.44))], .008, None, 12)
    H = F @ move(x, y, z) @ spin(.5)
    men.helmet(H, 'white', 'ochre')
    tube('warm', (0, 0, -.125), (0, 0, -.115), .085, H, 48)
    K.LIGHTS.append(('AREA', F @ move(x, y, z - .17), 120, (1, .82, .60), .16))


def small(F):
    """What a room gets with the years."""
    for i in range(4):                        # pipes along the crown, with clamps
        a = 1.30 + i * .11
        y, z = (RIN - .10) * math.cos(a), ZC + (RIN - .10) * math.sin(a)
        tube(('steel', 'cable', 'steel', 'hull')[i], (X0 - .2, y, z), (X1 + .2, y, z), (.022, .013, .016, .030)[i], F, 24)
        for x in np.arange(X0 + .6, X1, 1.03):
            slab('dark', x - .012, x + .012, y - .035, y + .035, z - .006, z + .050, F, .004)
    for i in range(5):                        # cups on hooks under a rail at the counter
        x = -1.52 + i * .13
        y, z = 1.28, 1.02
        tube('steel', (x, y + .02, z + .155), (x, y - .01, z + .125), .003, F, 10)
        haul.mug(F @ move(x, y - .045, z + .020) @ spin(-1.57) @ spin(.0, 'Y'), ('enamel', 'white', 'rust', 'enamel', 'ochre')[i], False)
    tube('slate', (-1.66, 1.30, 1.175), (-.90, 1.30, 1.175), .008, F, 14)
    G = F @ move(.86, on(WIN[2], RIN - .01) + .10, WIN[2] + .070)
    slab('white', -.26, .26, -.06, .06, 0, .10, G, .012)
    q = random.Random(9)
    for i in range(60):                       # leaves: each a bent blade
        x, y = q.uniform(-.23, .23), q.uniform(-.04, .04)
        a, h, L = q.uniform(0, TAU), q.uniform(.05, .17), q.uniform(.03, .07)
        hose('leaf', [G @ Vector((x, y, .09)), G @ Vector((x + .01 * math.cos(a), y + .01 * math.sin(a), .09 + h * .6)), G @ Vector((x + .03 * math.cos(a), y + .03 * math.sin(a), .09 + h))], .0016, None, 6, 5)
        c = G @ move(x + .03 * math.cos(a), y + .03 * math.sin(a), .09 + h) @ spin(a) @ spin(q.uniform(.3, 1.2), 'Y')
        V = [(0, 0, 0), (L * .4, L * .30, .004), (L, 0, -.006), (L * .4, -L * .30, .004), (L * .45, 0, -.003)]
        put('leaf', V, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (4, 1, 0), (4, 2, 1), (4, 3, 2), (4, 0, 3)], c, True)
    # a heater under the window, a crate of empty bottles, a coat on a hoop
    H = F @ move(-.95, -1.20, 0)
    for i in range(9):
        slab('white', -.40 + i * .09, -.335 + i * .09, -.05, .05, .10, .62, H, .018)
    for z in (.18, .54):
        tube('steel', (-.44, 0, z), (.44, 0, z), .014, H, 14)
    C = F @ move(1.42, 1.02, 0) @ spin(.14)
    for z in (.0, .13, .26):
        for y in (-.17, .17):
            slab('timber', -.26, .26, y - .008, y + .008, z + .01, z + .10, C, .004)
        for x in (-.26, .26):
            slab('timber', x - .008, x + .008, -.17, .17, z + .01, z + .10, C, .004)
    for i in range(12):
        bottle(C @ move(-.19 + (i % 4) * .125, -.10 + (i // 4) * .10, .03), (0, 2, 1)[i % 3], ('glassy', 'murk', 'leaf')[(i * 5) % 3])


def fills(F):
    """Two lamps nobody sees in the picture: one on the crown over the way in, one at the counter for the barman's face."""
    slab('warm', .9, 2.3, .36, .44, 3.40, 3.43, F, .01)
    K.LIGHTS.append(('AREA', F @ move(1.6, .40, 3.36), 62, (1, .88, .72), 1.1))
    tube('dark', (-1.98, .30, 2.62), (-1.98, .30, 2.78), .075, F, 40, .03)
    tube('cable', (-1.98, .30, 2.78), (-1.98, .30, 3.5), .006, F, 10)
    tube('warm', (-1.98, .30, 2.615), (-1.98, .30, 2.62), .062, F, 40)
    K.LIGHTS.append(('AREA', F @ move(-1.98, .30, 2.60), 60, (1, .84, .64), .12))


def outside(F):
    """What one sees through the window: a string of lamps over the street, a man who looks in to see who is there."""
    for i in range(9):
        x = -2.6 + i * .72
        z = 2.62 - .10 * math.sin(math.pi * ((i % 4) / 4))
        tube('dark', (x, -3.92, z), (x, -3.92, z + .05), .018, F, 14)
        v, q, *_ = (*men.ball((x, -3.92, z - .035), (.030, .030, .038), n=18, m=10),)
        put('warm', v, q, F, True)
        K.LIGHTS.append(('POINT', F @ move(x, -3.92, z - .06), 5, (1, .78, .50), .035))
    hose('cable', [F @ Vector((-2.9 + i * .72, -3.92, 2.68 - .06 * (i % 2))) for i in range(10)], .006, None, 8, 4)
    K.LIGHTS.append(('AREA', F @ wall((-1.0, -6.5, 1.0), (0, .92, -.4)), 260, (.80, .88, 1), 2.0))      # shines on the houses and the rock over there
    recolour(lambda: men.soft(F @ move(-1.02, -2.46, 0) @ spin(-.18), hips=(0, -.04, .93), lean=.34, hands=((.25, .43, 1.015), (-.24, .43, 1.015)), points=((-.25, .95, -.1), (.25, .95, -.1)), backs=(Vector((0, 0, 1)), Vector((0, 0, 1))), feet=((.13, .02, 0), (-.13, -.06, 0)), look=(-.25, -.12), elbows=((1, -.5, -.4), (-1, -.5, -.4)),
                              knees=((.1, 1, 0), (-.1, 1, 0)), curl=(.3, .3), seed=9.3, vest=None), overall='over_d', knit='knit_d')


def walls(F):
    """The wall is not new: a patch over an old hole, a screen everybody glances at, the extinguisher by the way in."""
    x, z = .55, 1.10
    y = on(z, RIN - .004, 1)
    G = F @ wall((x, y, z), (0, -.97, .24))
    slab('metal', -.30, .30, -.24, .24, -.05, .010, G, .010)
    for i in range(6):
        for s_ in (-1, 1):
            tube('steel', (-.26 + i * .104, s_ * .205, .010), (-.26 + i * .104, s_ * .205, .020), .013, G, 6)
    for s_ in (-1, 1):
        for q in (-.10, .0, .10):
            tube('steel', (s_ * .265, q, .010), (s_ * .265, q, .020), .013, G, 6)
    K.display('press', F @ wall((-2.02, -1.40, 1.86), (.72, .69, -.10)), .50, 1.6)
    E = F @ move(-1.28, 1.36, .02) @ spin(.3)
    tube('red_paint', (0, 0, .02), (0, 0, .42), .070, E, 48)
    tube('red_paint', (0, 0, .42), (0, 0, .47), .070, E, 48, .030)
    tube('dark', (0, 0, .47), (0, 0, .54), .018, E, 20)
    slab('dark', -.014, .014, -.10, .03, .535, .555, E, .005)
    hose('rubber', [E @ Vector(p) for p in ((0, -.03, .50), (.06, -.10, .46), (.08, -.09, .30), (.075, -.02, .16))], .010, None, 12)


def recolour(make, **to):
    """One person: what he wears gets its own colour."""
    K.pour()
    make()
    for (m, st) in list(K.HEAP):
        if m in to:
            K.HEAP[(to[m], st)] = K.HEAP.pop((m, st))
    K.pour()


def people(F):
    """Vald leans on his counter and says a sum aloud. Prus has pushed seven tags over the table. Bragin looks into his mug: he is next."""
    K.SURF.update({'knit_b': ('#4a5a66', .97, 0, 0, 0), 'knit_c': ('#8a6a2c', .97, 0, 0, 0), 'over_a': ('#5a4a3a', .92, 0, 0, 0), 'over_b': ('#6a3a26', .92, 0, 0, 0), 'over_c': ('#3c4a44', .92, 0, 0, 0), 'vest_b': ('#7a6a4a', .85, 0, 0, 0), 'vest_c': ('#2f3a44', .85, 0, 0, 0), 'over_d': ('#5c6a70', .92, 0, 0, 0), 'knit_d': ('#7a2f28', .97, 0, 0, 0)})
    K.CLOTH.update({'knit_b', 'knit_c', 'over_a', 'over_b', 'over_c', 'over_d', 'knit_d', 'vest_b', 'vest_c'})
    prus = F @ move(-.86, -.66, 0) @ spin(-math.pi / 2 + .05)
    bragin = F @ move(.40, .28, 0) @ spin(math.pi - .22)
    vald = F @ move(-2.62, .42, 0) @ spin(-math.pi / 2 - .12)
    stool(prus, 'padding2')
    stool(bragin, 'knit')
    stool(F @ move(.98, -.62, 0), 'quilt')
    recolour(lambda: men.soft(prus, hips=(0, 0, .555), lean=.24, twist=.08, hands=((.075, .455, .835), (-.20, .37, .815)), points=((-.05, .95, -.25), (.75, .6, -.05)), backs=(Vector((.1, .1, 1)), Vector((0, 0, 1))), feet=((.15, .32, 0), (-.16, .26, 0)),
                              toes=(-.2, .2), look=(.52, .10), elbows=((1, -.1, -.6), (-1, -.2, -.5)), curl=((.25, .28, .32, .40), (.5, .55, .6, .65)), seed=4.4), overall='over_c', knit='knit_b', vest='vest_c')
    recolour(lambda: men.soft(bragin, hips=(0, -.02, .555), lean=.27, twist=-.10, hands=((.080, .385, .820), (-.080, .385, .820)), points=((-.12, .95, .10), (.12, .95, .10)), backs=(Vector((.98, -.1, .25)), Vector((-.98, -.1, .25))), feet=((.18, .30, 0), (-.17, .20, 0)),
                              toes=(-.25, .20), look=(.0, -.30), elbows=((1, .05, -.7), (-1, .05, -.7)), curl=((.68, .70, .74, .78), (.68, .70, .74, .78)), thumb=((-.7, .0), (-.7, .0)), seed=2.7, beard=False), overall='over_b', knit='knit_c', vest='vest_b')
    haul.mug(bragin @ move(0, .515, .792) @ spin(1.57), 'enamel')
    haul.steam(bragin @ move(0, .515, .89))
    recolour(lambda: men.soft(vald, hips=(0, 0, .93), lean=.20, twist=-.08, hands=((.30, .43, 1.060), (-.30, .43, 1.060)), points=((-.10, .95, -.20), (.10, .95, -.20)), backs=(Vector((.1, 0, 1)), Vector((-.1, 0, 1))), feet=((.15, .06, 0), (-.14, -.10, 0)),
                              toes=(-.15, .15), look=(-.10, -.05), elbows=((1, -.4, -.2), (-1, -.4, -.2)), knees=((.1, 1, 0), (-.1, 1, 0)), curl=(.35, .35), cap=None, vest=None, seed=6.1), overall='over_a')


def build(F):
    K.DETAIL[0] = 2
    tank(F)
    frames(F)
    floor(F)
    counter(F)
    table(F)
    debts(F)
    lamp(F)
    small(F)
    fills(F)
    walls(F)
    people(F)
    outside(F)
    K.pour()
    K.DETAIL[0] = 1
