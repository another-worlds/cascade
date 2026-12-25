"""What the first ones left: the stern of the boat they came in. Its hull is torn, its bones show, one engine still points at the
sky; the room inside holds air, so it became the store. Older than the standard: nothing on it fits anything.

F: the middle of the hull at the end that meets the shelter; y runs aft, away from it. Metres.
"""
import math
import random

from mathutils import Matrix, Vector

import fittings as fit
import parts as K
from parts import box, cut, hose, lightbar, loft, move, prism, put, shell, slab, spin, tube

W, H, C = 2.90, 2.62, .78            # across, high, how much of the corners is cut
LONG = 6.2


def wall(o, n, v=(0, 0, 1)):
    n, v = Vector(n).normalized(), Vector(v)
    v = (v - n * v.dot(n)).normalized()
    u = v.cross(n)
    return Matrix(((u.x, v.x, n.x, o[0]), (u.y, v.y, n.y, o[1]), (u.z, v.z, n.z, o[2]), (0, 0, 0, 1)))


def width(y):
    """The hull swells a little aft and is drawn in at the engines."""
    return 1.0 + .10 * math.sin(min(1, y / 4.4) * math.pi * .75)


def ring(F, y, k):
    return [tuple(F @ Vector((a * k, y, b * k))) for a, b in cut(W, H, C)]


def nozzle(F, r=.62, long_=1.05, broken=False):
    """An engine: a neck, a bell cut in ribs, a dark throat. It points along z."""
    n = 28
    P = [(.30, 0), (.26, .16), (.34, .34), (.47, .58), (.57, .82), (.62, 1.05), (.585, 1.05), (.53, .80), (.42, .56), (.28, .34), (.18, .18), (.0001, .16)]
    a0 = 0 if not broken else 7
    L = [[(r / .62 * q * math.cos(i * math.tau / n), r / .62 * q * math.sin(i * math.tau / n), z * long_ / 1.05) for i in range(a0, n + (0 if not broken else 1))] for q, z in P]
    loft('hull', [[tuple(F @ Vector(v)) for v in g] for g in L[:6]], closed=not broken)
    loft('dark', [[tuple(F @ Vector(v)) for v in g] for g in L[5:]], closed=not broken)
    for i in range(a0, n, 2):
        t = (i + .5) * math.tau / n
        hose('rust' if i % 4 else 'steel', [(k * r / .62 * math.cos(t), k * r / .62 * math.sin(t), z * long_ / 1.05) for k, z in ((.31, .06), (.29, .18), (.37, .34), (.50, .58), (.60, .82))], .018, F, 6, 4)
    for z, q in ((.36, .385), (.70, .575)):
        loft('slate', [[tuple(F @ Vector((k * r / .62 * math.cos(i * math.tau / n), k * r / .62 * math.sin(i * math.tau / n), (z + d) * long_ / 1.05))) for i in range(a0, n + (0 if not broken else 1))] for k, d in ((q - .04, -.03), (q, -.03), (q, .03), (q - .04, .03))], closed=not broken)


def stern(F, lights=True):
    r = random.Random(9)
    # The room that holds air: a dark hull inside the hull, up to two thirds.
    loft('black', [ring(F, .02, .90), ring(F, 2.2, .90 * width(2.2)), ring(F, 4.1, .88 * width(4.1)), ring(F, 4.35, .60)][::-1], caps=True)
    # Bones: rings every half metre, the last ones broken; long ribs that go on where the skin has ended.
    P = cut(W, H, C)
    n = len(P)
    for j in range(12):
        y = .12 + j * .53
        k = width(y)
        gone = () if j < 8 else (0, 7) if j == 8 else (0, 6, 7) if j == 9 else (0, 1, 5, 6, 7) if j == 10 else (0, 1, 2, 5, 6, 7)
        for i in range(n):
            if i in gone:
                continue
            a, b = Vector(P[i]) * k * .935, Vector(P[(i + 1) % n]) * k * .935
            d = b - a
            m = (a + b) / 2
            G = F @ move(m.x, y, m.y) @ spin(-math.atan2(d.y, d.x), 'Y')
            box('slate' if j % 3 else 'steel', (d.length + .05, .075, .13), G, .012)
            for q in range(int(d.length / .34)):
                tube('black', (-d.length / 2 + .2 + q * .34, -.040, 0), (-d.length / 2 + .2 + q * .34, .040, 0), .040, G, 10)
    for i in range(n):
        a = Vector(P[i])
        end = 6.1 - (.0, .9, .2, 1.4, .5, 1.1, 1.9, 1.5)[i]
        q = [Vector((a.x * width(y) * .955, y, a.y * width(y) * .955)) for y in (.1, 1.6, 3.2, 4.6)]
        tip = Vector((a.x * width(end) * (.955 + (.10 if i % 2 else -.12)), end, a.y * width(end) * .955 + (.18 if i in (3, 4) else -.10)))
        hose('steel', q + [tip], .042, F, 6, 6)
    # The skin: large cut plates, whole near the shelter, fewer and burnt towards the tear.
    for i in range(n):
        a, b = Vector(P[i]), Vector(P[(i + 1) % n])
        d = b - a
        nrm = Vector((d.y, 0, -d.x)).normalized()
        cuts = [.10, 1.32, 2.62, 3.86, 5.02]
        for j, (y0, y1) in enumerate(zip(cuts, cuts[1:])):
            y = (y0 + y1) / 2
            k = width(y)
            if (j == 3 and i in (0, 1, 6, 7, 5)) or (j == 2 and i in (0, 6)) or (j == 1 and i == 5):
                continue
            m = (a + b) / 2 * k
            G = F @ wall((m.x, y, m.y), nrm, (0, 1, 0))
            w, h = d.length * k - .05, y1 - y0 - .035
            c = min(w, h) * .16
            q = r.random()
            mt = 'hull' if q < .56 else 'bronze2' if q < .74 else 'rust' if q < .88 else 'white'
            if j == 3 or (j == 2 and i in (1, 5, 7)):      # torn: the edge is a bite, the plate has sprung
                T = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h * .10), (w * .30, h * .02), (w * .22, h * .34), (-w * .06, h * .16), (-w * .20, h * .46), (-w / 2, h * .30)]
                put('rust', [(x, z, t) for t in (-.02, .035) for x, z in T], [tuple(range(8))[::-1], tuple(range(8, 16))] + [(x, (x + 1) % 8, 8 + (x + 1) % 8, 8 + x) for x in range(8)], G @ spin(-.10 - .10 * r.random(), 'X'))
                shell(G @ move(0, -h * .20, .02) @ spin(-.08, 'X'), cut(w * .86, h * .48, c), .045, mt, .014)
                continue
            shell(G, cut(w, h, c), .060, mt, .018)
            if q < .3 and w > .7:
                shell(G @ move(0, h * .10, .055), cut(w * .62, h * .42, c * .7), .020, mt, .010)
            elif q < .55:
                for x in range(3):
                    prism('dark', cut(w * .5, .034, .010, 0, -h * .22 + x * .09), .058, .064, G)
            elif q < .8:
                prism('dark', cut(w * .34, h * .22, .05, w * .14, h * .2), .058, .064, G)
                K.guts(G, w * .02, h * .12, w * .26, h * .28, .19)
    # On the side to the road: a port with light in it, a hatch of today's, the name half burnt away.
    k = width(1.95)
    G = F @ wall((-W / 2 * k - .055, 1.95, .16), (-1, 0, 0))
    shell(G, cut(.72, .46, .12), .050, 'slate', .014)
    prism('black', cut(.56, .30, .08), .048, .054, G)
    prism('inside', cut(.52, .26, .07), .053, .056, G)
    for x in (-.13, .13):
        slab('dark', x - .012, x + .012, -.15, .15, .055, .066, G, .002)
    k = width(.70)
    G = F @ wall((-W / 2 * k - .055, .70, -.02), (-1, 0, 0))
    shell(G, cut(.86, 1.02, .16), .070, 'ochre', .020)
    shell(G @ move(0, .16, .065), cut(.50, .38, .10), .018, 'ochre', .008)
    hose('steel', [(-.16, -.24, .06), (-.16, -.24, .13), (.16, -.24, .13), (.16, -.24, .06)], .014, G, 8, 4)
    lightbar(G @ move(.34, .10, .060), .020, .26, 'warm', .008)
    K.mark('knock', G @ move(0, .16, .084), .40)
    fit.latches(G, .86, 1.02, .069, .070, .018)
    fit.gauge(G @ move(-.33, .38, .069), .66, .040)
    # Wires and pipes that hang out of the tear; what still runs is bound with today's cable.
    for i in range(11):
        x, z = r.uniform(-1.0, 1.0), r.uniform(-.8, .8)
        L = r.uniform(.5, 1.5)
        hose(r.choice(('rubber', 'cable', 'steel', 'rubber')), [(x, 4.0, z), (x * 1.05, 4.5, z - .05), (x * 1.1, 4.5 + L * .5, z - .22 * L), (x * 1.12 + r.uniform(-.2, .2), 4.5 + L * .72, z - .75 * L)], r.uniform(.014, .034), F, 6, 6)
    for x, z, q in ((-.5, .2, .26), (.45, -.25, .32), (.2, .55, .18)):
        tube('hull', (x, 4.0, z), (x, 5.0 + q, z), q, F, 18)
        tube('dark', (x, 5.0 + q, z), (x, 5.06 + q, z), q * .8, F, 18)
        for y in (4.3, 4.75):
            tube('rust', (x, y, z), (x, y + .07, z), q * 1.08, F, 18)
    # The engines: one has kept its place and looks up aft, one has lost a third of its bell.
    for x, z, a, t, b in ((-.72, .62, .62, -.18, False), (.78, .48, .95, .30, True)):
        E = F @ move(x, 5.05, z) @ spin(t) @ spin(-math.pi / 2 + a, 'X')
        tube('slate', (0, 0, -.62), (0, 0, .04), .24, E, 8)
        box('dark', (.50, .50, .26), E @ move(0, 0, -.20), .06)
        for q in range(4):
            ang = q * math.pi / 2 + .5
            tube('steel', (.34 * math.cos(ang), .34 * math.sin(ang), -.45), (.22 * math.cos(ang), .22 * math.sin(ang), .20), .022, E, 8)
        nozzle(E, .74 if not b else .66, 1.25 if not b else 1.10, b)
    # A stump of the wing on the side of the road, its bones bare.
    S = F @ move(-W / 2 * .98, 3.9, -.52) @ spin(-.20, 'Y')
    for i in range(4):
        L = (1.55, 1.25, 1.5, .85)[i]
        prism('slate', [(0, -.13), (-L, -.05), (-L, .05), (0, .15)], -.03, .03, S @ move(0, -.55 + i * .42, 0) @ spin(math.pi / 2, 'X'))
    for x in (-.35, -.80):
        tube('steel', (x, -.6, .02), (x, .78, .02), .030, S, 8)
    put('hull', [(-.02, -.66, .14), (-.98, -.66, .085), (-1.30, -.20, .075), (-.86, .02, .10), (-1.10, .36, .09), (-.52, .46, .12), (-.02, .74, .14)] + [(-.02, -.66, .10), (-.98, -.66, .045), (-1.30, -.20, .035), (-.86, .02, .06), (-1.10, .36, .05), (-.52, .46, .08), (-.02, .74, .10)],
        [tuple(range(7)), tuple(range(7, 14))[::-1]] + [(i, 7 + i, 7 + (i + 1) % 7, (i + 1) % 7) for i in range(7)], S)
    if lights:
        K.LIGHTS.append(('POINT', F @ move(-W / 2 - .4, 1.95, .16), 3, (1, .74, .46), .12))


def blade(F):
    """The ear of the first ones: a tall cut fin with plates on it, leaning since the landing."""
    B = F @ spin(-.07, 'Y') @ spin(math.pi / 2, 'X')
    prism('hull', [(-.62, 0), (.50, 0), (.40, .9), (.22, 2.3), (.30, 3.2), (.10, 5.2), (-.16, 5.2), (-.22, 3.4), (-.40, 2.2)], -.075, .075, B)
    prism('dark', [(-.26, .8), (.12, .8), (.02, 2.1), (-.22, 2.1)], -.085, .085, B)
    for i in range(5):
        slab('steel', -.30, .22, .92 + i * .24, .97 + i * .24, -.06, .06, B, .008)
    for s in (-1, 1):
        for z, w, h, m in ((2.72, .36, .62, 'rust'), (3.62, .28, .70, 'hull'), (4.42, .22, .56, 'white')):
            shell(B @ move(.02, z, s * .075) @ (Matrix.Identity(4) if s > 0 else spin(math.pi, 'Y')), cut(w, h, .07), .035, m, .010)
    for z, x in ((3.0, -.62), (3.9, -.52), (4.6, .46)):
        tube('steel', (0, z, 0), (x, z + .10, 0), .022, B, 6)
        G = B @ move(x, z + .10, 0) @ spin(math.pi / 2 * (1 if x > 0 else -1), 'Y')
        shell(G, cut(.42, .52, .10), .045, 'slate', .012)
    tube('steel', (0, 5.2, 0), (0, 6.6, 0), .018, B, 6, .006)
    box('red', (.05, .05, .05), B @ move(0, 6.62, 0), .008)
