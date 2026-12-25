"""The long «Обоз»: the same head on a longer base, with a room to live in where the ore train has only a neck.

The frame is the one of train.py: y is where it goes, x its right hand, z up. The room is the upper half of a drum, hung under
the same spine: three metres long, ten cubic metres. From ahead: the bridge, the lock on the right with a way past it on the left, the washroom and
the galley over the wheels, a table at the window, a bed across. Stage 2: standard blocks of the war. 3: what «Перевал» ordered.
4: what the drivers have brought. SKIP takes the right side and the roof away for the drawing.
"""
import math
import random

from mathutils import Matrix, Vector, noise

import fittings as fit
import parts as K
import people as men
import train as T
from parts import box, cut, guts, hose, lightbar, loft, move, prism, put, shell, slab, spin, text, tube

R = random.Random(31)
FLOOR = 1.20
WHEEL_Y = 2.45                       # the bogie under the room
HALF_OUT = [(.72, 1.02), (.80, 1.67), (1.24, 1.82), (1.32, 2.10), (.74, 3.18)]
HALF_IN = [(.66, 1.20), (.70, 1.73), (1.16, 1.88), (1.22, 2.10), (.67, 3.10)]
BAYS = ((.12, 1.16), (1.24, 2.40), (2.48, 3.32))
CAB = [(3.40, 1.50), (3.70, 1.08), (5.45, 1.08), (6.11, 1.52), (6.33, 2.06), (6.01, 3.06), (5.47, 3.36), (3.74, 3.36), (3.40, 3.02)]
DOOR = 4.06                          # the middle of the door of the lock
SEAT = (.0, 1.84)                    # the stool at the table
stage, wall = T.stage, T.wall
XZ = spin(math.pi / 2, 'X')          # an outline in (x, z), pulled along -y


def across(m, P, y0, y1, F):
    prism(m, P, -y1, -y0, F @ XZ)


def mirror(P):
    return P + [(-x, z) for x, z in P[::-1]]


def at(half, e, t, s, y):
    (a, b), (c, d) = half[e], half[e + 1]
    return Vector((s * (a + (c - a) * t), y, b + (d - b) * t))


def side_frame(e, s, t0, t1, y0, y1, F):
    a, b = at(HALF_OUT, e, t0, s, 0), at(HALF_OUT, e, t1, s, 0)
    d = (b - a)
    n = Vector((s * abs(d.z), 0, -d.x * s))
    m = (a + b) / 2
    return F @ wall((m.x, (y0 + y1) / 2, m.z), n, d), y1 - y0, d.length


def panel(F, s, e, y0, y1, t0, t1, m, lining='padding', plates=1, second=None):
    """A solid piece of the side: its bone, what one sees inside, the shell outside."""
    V = [tuple(at(h, e, t, s, y)) for h in (HALF_OUT, HALF_IN) for y, t in ((y0, t0), (y1, t0), (y1, t1), (y0, t1))]
    put('dark', V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], F)
    G, w, h = side_frame(e, s, t0, t1, y0, y1, F)
    if m and min(w, h) > .10:
        for i in range(plates):
            p = w / plates
            shell(G @ move(-w / 2 + p * (i + .5), 0, .004), cut(p - .03, h - .03, min(p, h) * .16), .045, m if i % 2 == 0 or not second else second, .014)
            if min(p, h) > .34:
                fit.latches(G @ move(-w / 2 + p * (i + .5), 0, .049), p - .03, h - .03, .0, .060, .015)
    if lining:
        a, b, c = at(HALF_IN, e, t0, s, y0), at(HALF_IN, e, t1, s, y0), at(HALF_IN, e, t0, s, y1)
        n = (b - a).cross(c - a).normalized()
        n = n if n.x * s < 0 else -n
        L = F @ wall((a + (b - a) / 2 + (c - a) / 2), n, b - a)
        q = max(1, round((y1 - y0) / .46))
        for i in range(q):
            p = (y1 - y0) / q
            shell(L @ move(-(y1 - y0) / 2 + p * (i + .5), 0, .004), cut(p - .012, (b - a).length - .012, .035), .020, lining, .012)


def window(F, s, e, y0, y1, w0, w1, t0, t1, m):
    """A cell with a hole in it: four pieces round it, a deep frame, a pane."""
    panel(F, s, e, y0, y1, 0, t0, m)
    panel(F, s, e, y0, y1, t1, 1, m)
    if w0 > y0 + .03:
        panel(F, s, e, y0, w0, t0, t1, m)
    if w1 < y1 - .03:
        panel(F, s, e, w1, y1, t0, t1, m)
    G, w, h = side_frame(e, s, t0, t1, w0, w1, F)
    for x, y, a, b in ((0, h / 2, w + .10, .06), (0, -h / 2, w + .10, .06), (w / 2, 0, .06, h + .10), (-w / 2, 0, .06, h + .10)):
        box('slate', (a, b, .20), G @ move(x, y, -.04), .016)
    c = min(w, h) * .20
    for x in (-1, 1):       # the corners are cut
        for y in (-1, 1):
            P = [(x * w / 2, y * h / 2), (x * (w / 2 - c), y * h / 2), (x * w / 2, y * (h / 2 - c))]
            prism('slate', P, -.10, .03, G)
    prism('pane', cut(w, h, .01), -.05, -.042, G)


def rib(F, p, q, y, w=.13, t=.12, m='slate'):
    p, q = Vector((p[0], y, p[1])), Vector((q[0], y, q[1]))
    d = q - p
    u = d.normalized()
    n = Vector((0, 1, 0)).cross(u)
    M = Matrix((u, Vector((0, 1, 0)), n)).transposed().to_4x4()
    box(m, (d.length + .05, w, t), F @ Matrix.Translation((p + q) / 2) @ M, .020)


def hull(F, skip=()):
    main, second = 'white', 'slate'
    stage(3)
    right = 'right' in skip
    for s in (1, -1):
        for j, (y0, y1) in enumerate(BAYS):
            panel(F, s, 0, y0, y1, 0, 1, None if j else 'slate', 'metal')
            panel(F, s, 1, y0, y1, 0, 1, None, 'metal')
            if s > 0 and right:
                continue
            panel(F, s, 2, y0, y1, 0, 1, 'ochre' if j == 1 else second, 'metal', 2)
            if (s, j) == (1, 1):
                window(F, s, 3, y0, y1, y0 + .10, y1 - .10, .12, .70, main)
            elif (s, j) == (1, 0):
                window(F, s, 3, y0, y1, y0 + .26, y1 - .16, .16, .40, main)
            elif (s, j) == (-1, 2):
                window(F, s, 3, y0, y1, y0 + .20, y1 - .20, .30, .66, main)
            else:
                panel(F, s, 3, y0, y1, 0, .48, main, plates=2, second='ochre' if s < 0 and j == 1 else main)
                panel(F, s, 3, y0, y1, .48, 1, main if j != 2 else second, plates=1)
    for y in (.09, 1.20, 2.44, 3.35):       # the hoops of a drum
        for s in (1, -1):
            for e in range(1 if y > 1.5 else 0, 4):
                if s > 0 and right and e >= 2:
                    continue
                a, b = HALF_OUT[e], HALF_OUT[e + 1]
                rib(F, (s * a[0], a[1]), (s * b[0], b[1]), y)
        if y < 1.5 and 'top' not in skip:
            for s in (-1, 1):
                fit.lug(F @ move(s * .62, y, 3.235) @ spin(math.pi / 2))
        if 'top' not in skip:
            rib(F, (-.74, 3.18), (.74, 3.18), y)
        for s in (1, -1):
            if s > 0 and right:
                continue
            box('dark', (.17, .19, .17), F @ move(s * 1.31, y, 2.10), .03)
            box('dark', (.17, .19, .17), F @ move(s * .74, y, 3.17), .03)
    if 'top' not in skip:
        for y0, y1 in BAYS:
            slab('dark', -.74, .74, y0, y1, 3.10, 3.18, F, .01)
            for x in (-.37, .37):
                shell(F @ wall((x, (y0 + y1) / 2, 3.18), (0, 0, 1), (0, 1, 0)), cut(.70, y1 - y0 - .06, .10), .040, main if y0 != BAYS[1][0] else second, .014)
            slab('padding', -.67, .67, y0 + .02, y1 - .02, 3.07, 3.10, F, .01)
    for s in (1, -1):        # whoever comes to save them cuts here: behind it there is only the bed
        if not (s > 0 and right):
            G, w, h = side_frame(3, s, .42 if s > 0 else .50, 1.0, .12, 1.16, F)
            K.mark('cut', G @ move(0, 0, .050), .64)
    for s in (-1, 1):        # these two lines shine without power: the way to the hatch and to the lock
        slab('way', s * .672 - .008, s * .672 + .008, .20, 3.30, FLOOR + .001, FLOOR + .004, F, 0)
    slab('dark', -.72, .72, .06, 3.38, 1.02, 1.16, F, .02)
    for i in range(7):       # the floor: grates one lifts by a ring
        y = .16 + i * .455
        shell(F @ move(0, y + .225, 1.16), cut(1.30, .44, .03), .040, 'metal', .008)
        for k in range(9):
            slab('dark', -.52 + k * .125, -.44 + k * .125, y + .08, y + .37, 1.196, 1.203, F, .001)
    # Behind: a wall to the block that feeds the train, with a hatch in it. Ahead: a wall with the way to the bridge.
    full = mirror(HALF_OUT)
    if right:
        full = [(.02, 1.02), (.02, 3.18)] + [(-x, z) for x, z in HALF_OUT[::-1]]
        across('dark', [(.02, 1.02), (.72, 1.02), (.80, 1.67), (.02, 1.67)], .04, .12, F)
    across('dark', full, .04, .12, F)
    G = F @ wall((-.62, .04, 2.2), (0, -1, 0))
    shell(G, cut(.9, 1.1, .2), .05, main, .02)
    lo = [(-x, z) for x, z in HALF_OUT]
    across('dark', [(-.64, 1.02)] + lo + [(-.64, 3.18)], 3.32, 3.39, F)
    R_ = [(.0, 1.02)] + HALF_OUT + [(.0, 3.18)]
    across('dark', R_ if not right else [(.0, 1.02), (.72, 1.02), (.80, 1.67), (.0, 1.67)], 3.32, 3.39, F)
    if 'top' not in skip:
        slab('dark', -.64, .0, 3.32, 3.39, 3.0, 3.18, F, .01)
    slab('slate', -.66, .02, 3.28, 3.42, 1.02, 1.215, F, .02)
    for s, x in ((1, -.64), (-1, .0)):
        prism('slate', [(x, 3.02), (x + s * .13, 3.02), (x, 2.86)][::s], -3.42, -3.29, F @ XZ)
        slab('ochre', x - .022, x + .022, 3.27, 3.30, 1.25, 2.86, F, .008)
        lightbar(F @ wall((x + s * -.045, 3.285, 2.1), (0, -1, 0)), .014, .90, 'warm', .008)


def belly(F):
    """Under the room, between the wheels: water, spent water, air. The ladder of the drivers' own hangs there too."""
    stage(2)
    slab('dark', -.40, .40, -3.10, 3.10, .58, 1.04, F, .06)
    for s in (-1, 1):
        for i, m in enumerate(('white', 'grey')):
            y = .42 + i * .62
            tube(m, (s * .55, y, 1.24), (s * 1.16, y, 1.24), .245, F, 8)
            for x in (.66, 1.02):
                tube('slate', (s * (x - .03), y, 1.24), (s * (x + .03), y, 1.24), .262, F, 8)
            G = F @ wall((s * 1.162, y, 1.24), (s, 0, 0))
            prism('slate' if not i else 'army2', cut(.36, .36, .09), .0, .014, G)
            K.mark('waste' if i else 'water', G @ move(-.050, .055, .014), .19)
            fit.sight(G @ move(.115, .0, .014), .28, .31 if i else .74, 'murk' if i else 'water')
            fit.port(G @ move(-.075, -.105, .012), .028, 'murk' if i else 'water')
        hose('rubber', [(s * 1.10, .42, 1.50), (s * 1.12, .60, 1.60), (s * 1.12, .90, 1.60), (s * 1.10, 1.06, 1.50)], .022, F)
        hose('cable', [(s * .9, .2, 1.52), (s * .95, -.02, 1.75), (s * .92, -.2, 1.9)], .028, F)
    stage(3)
    for z, x, m in ((2.75, .30, 'rubber'), (2.62, .48, 'steel'), (2.42, .66, 'rubber'), (2.15, .74, 'cable')):
        for s in (-1, 1):
            hose(m, [(s * x, .06, z), (s * (x + .05), -.02, z + .03), (s * x, -.14, z)], .040, F)


def back(F, skip=()):
    """The spine, longer: level over the room, then the same brow."""
    stage(3)
    P = [(-3.42, 3.00), (-3.20, 2.80), (-.45, 2.90), (.05, 3.23), (3.50, 3.28), (3.80, 3.40), (5.55, 3.46), (6.31, 3.36), (6.47, 3.44), (6.35, 3.60), (5.35, 3.86), (3.55, 3.86), (3.05, 3.66), (.35, 3.62), (-.20, 3.38), (-3.10, 3.30)]
    if 'top' in skip:
        P = [(-3.42, 3.00), (-3.20, 2.80), (-.45, 2.90), (-.12, 3.12), (-.20, 3.38), (-3.10, 3.30)]
    prism('dark', P, -.34, .34, F @ T.SIDE)
    for s in (-1, 1):
        G = F @ wall((s * .34, 0, 0), (s, 0, 0))
        for i, (q, m) in enumerate((([(-3.24, 2.98), (-3.10, 2.90), (-1.75, 2.95), (-1.70, 3.24), (-3.06, 3.20)], 'white'), ([(-1.62, 2.96), (-.52, 2.99), (-.30, 3.14), (-.36, 3.28), (-1.58, 3.25)], 'ochre'),
                                    ([(.10, 3.32), (1.62, 3.34), (1.62, 3.54), (.36, 3.52), (.06, 3.40)], 'white'), ([(1.72, 3.34), (3.36, 3.37), (3.10, 3.56), (1.72, 3.55)], 'slate'),
                                    ([(3.66, 3.50), (5.51, 3.55), (6.15, 3.47), (6.25, 3.54), (5.33, 3.76), (3.62, 3.77), (3.30, 3.62)], 'white'))):
            if 'top' in skip and i > 1:
                continue
            q = [(a * s, b) for a, b in q]
            shell(G, q if s > 0 else q[::-1], .055, m, .014)
        if 'top' not in skip:
            lightbar(F @ wall((s * .20, 6.41, 3.47), (0, .85, -.52), (0, .52, .85)), .30, .070, 'slat', .012)
            hose('rubber', [(s * .40, -3.2, 2.86), (s * .42, -1.0, 2.88), (s * .42, .1, 3.26), (s * .40, 3.2, 3.34), (s * .38, 4.0, 3.42)], .032, F)
    if 'top' in skip:
        return
    H = F @ move(-.10, 2.35, 3.60)
    tube('slate', (0, 0, -.1), (-.18, 0, .50), .055, H, 6)
    G = H @ move(-.18, .06, .62) @ wall((0, 0, 0), (0, 1, .10))
    prism('dark', cut(.66, .30, .09), -.20, .02, G)
    shell(G, cut(.70, .34, .10), .07, 'white', .016)
    for x in (-.19, 0, .19):
        prism('visor', cut(.13, .15, .040, x, 0), .066, .080, G)
    tube('amber', (.18, 3.30, 3.70), (.18, 3.30, 3.90), .060, F, 6)
    tube('steel', (.24, .30, 3.5), (.24, .06, 5.3), .012, F, 6, .005)
    # Panels that drink the sun when the train stands, folded out to the left.
    for i in range(3):
        G = F @ move(-.62 - i * .02, .72 + i * .92, 3.68 + i * .01) @ spin(-.16, 'Y')
        shell(G, cut(.52, .86, .08), .030, 'glass', .012)
        for k in range(1, 5):
            slab('steel', -.24, .24, -.43 + k * .172 - .002, -.43 + k * .172 + .002, .030, .0312, G, 0)
        slab('steel', -.002, .002, -.41, .41, .030, .0314, G, 0)
    fit.eye(F @ wall((.30, -.10, 3.52), (0, -1, -.2)))
    tube('white', (.02, 1.05, 3.62), (.02, 1.05, 3.72), .13, F, 20, .11)       # the ear that hears the port
    tube('white', (.02, 1.05, 3.72), (.02, 1.05, 3.77), .11, F, 20, .04)


def cab(F, skip=()):
    """The bridge, half a metre longer than the one of the ore train; behind the right seat stands the lock."""
    main, second = 'white', 'slate'
    stage(3)
    P = CAB
    n = len(P)
    Q = K.inset(P, .20)
    x0, x1 = .80, 1.12
    right, top = 'right' in skip, 'top' in skip
    face = {0: second, 1: 'dark', 2: 'dark', 3: second, 4: None, 5: None, 6: main, 7: main, 8: 'open'}
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        c, d = Q[i], Q[(i + 1) % n]
        mid = [(x0, *a), (x0, *b), (-x0, *b), (-x0, *a)]
        if face[i] == 'open' or (top and i in (5, 6, 7)):
            continue
        if face[i]:
            put('dark', mid, [(0, 1, 2, 3)], F)
            T.pane(F, mid, face[i], .035, .045)
            if i in (6, 7):
                T.pane(F, mid, second, .30, .060)
        else:
            T.bars(F, mid, .075)
            T.pane(F, mid, 'pane', .03, .010)
        for s in (-1, 1):
            if s > 0 and right and i in (4, 5, 6, 7):
                continue
            q = [(s * x1, *c), (s * x1, *d), (s * x0, *b), (s * x0, *a)]
            q = q if s > 0 else q[::-1]
            if face[i]:
                put('dark', q, [(0, 1, 2, 3)], F)
                T.pane(F, q, main if face[i] != 'dark' else second, .030, .035)
            else:
                T.bars(F, q, .060)
                T.pane(F, q, 'pane', .025, .010)
    for s in (-1, 1):
        q = [(s * x1, 3.60, 1.60), (s * x1, 3.60, 2.92), (s * x0, 3.40, 3.02), (s * x0, 3.40, 1.50)]
        if s > 0 and right:
            continue
        put('dark', q, [(0, 1, 2, 3)], F)
        T.pane(F, q if s > 0 else q[::-1], second, .03, .035)
        across('dark', [(x, z) for x, z in ((s * .64 if s < 0 else 0, 1.50), (s * .80, 1.50), (s * .80, 3.02), (s * .64 if s < 0 else 0, 3.02))], 3.39, 3.45, F)
    for s in (-1, 1):
        if s > 0 and right:
            continue
        G = F @ wall((s * x1, 0, 0), (s, 0, 0))
        solid = [(y * s, z) for y, z in ((3.60, 1.60), (3.82, 1.27), (5.39, 1.27), (5.93, 1.63), (6.05, 1.92), (4.97, 1.98), (4.97, 3.17), (3.80, 3.17), (3.60, 2.92))]
        prism('dark', solid if s > 0 else solid[::-1], -.06, .0, G)
        low = [(y * s, z) for y, z in ((4.76, 1.34), (5.37, 1.34), (5.87, 1.67), (5.95, 1.86), (4.76, 1.90))]
        shell(G, low if s > 0 else low[::-1], .050, 'ochre', .014)
        K.mark('number', G @ move(5.24 * s, 1.63, .051), .70)
        fit.eye(G @ move(4.86 * s, 3.02, .02))
        win = [(4.97 * s, 1.98), (6.07 * s, 1.92), (6.11 * s, 2.10), (5.85 * s, 2.93), (5.40 * s, 3.17), (4.97 * s, 3.17)]
        W = win if s > 0 else win[::-1]
        prism('pane', K.inset(W, .03), -.02, -.012, G)
        for a, b in zip(W, W[1:] + W[:1]):
            d = Vector(b) - Vector(a)
            m_ = (Vector(a) + Vector(b)) / 2
            box('slate', (d.length + .03, .070, .06), G @ move(m_.x, m_.y, -.005) @ spin(math.atan2(d.y, d.x)), .012)
        if s < 0:       # the left side has no door: lids over the fans, a hatch for the worst day
            shell(G @ move(-4.08, 2.60, 0), cut(.78, .92, .16), .055, main, .018)
            shell(G @ move(-4.08, 2.60, .05), cut(.46, .52, .12), .018, 'rust', .010)
            hose('steel', [(-4.22, 2.60, .06), (-4.22, 2.60, .12), (-3.94, 2.60, .12), (-3.94, 2.60, .06)], .014, G, 8, 4)
            T.bay(G @ move(-4.10, 1.74, .02), .74, .56, 'white', 'ВОЗДУХ', 'vent')
        if 'top' not in skip:
            prism('slate', [(4.40, 3.20), (5.00, 3.20), (4.90, 3.62), (4.50, 3.62)], s * .52 - .10, s * .52 + .10, F @ T.SIDE)
    a, b = Vector((0, *P[3])), Vector((0, *P[4]))
    d = (b - a).normalized()
    G = F @ wall((a + b) / 2 + Vector((0, d.z, -d.y)) * .045, (0, d.z, -d.y), d)
    for i in range(3):
        lightbar(G @ move(.20 + i * .045, .13 - i * .13, .0), .92 - i * .09, .046, 'slat', .012)
    shell(G @ move(-.52, 0, 0), cut(.44, .46, (.05, .13, .13, .05)), .055, 'ochre', .016)
    tube('dark', (-.52, 0, .04), (-.52, 0, .13), .145, G, 6)
    tube('visor', (-.52, 0, .125), (-.52, 0, .140), .100, G, 20)
    a, b = Vector((0, *P[2])), Vector((0, *P[3]))
    d = (b - a).normalized()
    G = F @ wall((a + b) / 2, (0, d.z, -d.y), d)
    shell(G, cut(1.30, .52, .12), .060, main, .018)
    text('ОБОЗ-Д', .085, 'inked', G @ move(-.30, .02, .062))
    K.mark('height', G @ move(.36, .03, .061), .30)
    fit.seam_bolts(G, 1.10, .42, 6, .060)
    for s in (-1, 1):
        fit.lug(F @ wall((s * .46, 5.50, 1.09), (0, .55, -.83)), .06)
    bridge(F, skip)


def seat(S):
    box('dark', (.24, .24, .34), S @ move(0, 0, .14), .03)
    shell(S @ wall((0, .02, .34), (0, 0, 1), (0, 1, 0)), cut(.50, .54, .10), .10, 'padding2', .02)
    shell(S @ wall((0, -.30, .40), (0, 1, .16), (0, -.16, 1)) @ move(0, .42, 0), cut(.48, .84, .12), .11, 'padding2', .02)
    shell(S @ wall((0, -.27, .40), (0, 1, .16), (0, -.16, 1)) @ move(0, .92, .02), cut(.28, .22, .06), .12, 'ochre', .02)
    shell(S @ wall((0, -.42, .40), (0, -1, -.16), (0, -.16, 1)) @ move(0, .44, 0), cut(.44, .80, .12), .04, 'slate', .02)


def bridge(F, skip=()):
    slab('dark', -1.0, 1.0, 3.42, 5.62, 1.10, FLOOR, F, .02)
    K.LIGHTS.append(('AREA', F @ move(-.2, 5.0, 3.26), 14, (1, .80, .58), .6))
    K.LIGHTS.append(('POINT', F @ move(-.1, 5.72, 1.95), 4, (.55, .80, 1), .12))
    for x in (-.52, .52):
        seat(F @ move(x, 4.98, FLOOR))
    prism('dark', [(5.40, 1.20), (5.72, 1.20), (6.02, 1.60), (5.92, 1.86), (5.62, 1.90), (5.50, 1.64)], -.94, .94, F @ T.SIDE)
    for i, (x, w, h) in enumerate(((-.68, .34, .22), (-.28, .34, .22), (.12, .30, .20), (.60, .40, .24))):
        G = F @ wall((x, 5.60, 2.0), (-x * .30, -1, .35))
        prism('dark', cut(w + .03, h + .03, .05), -.03, .004, G)
        K.display(('route', 'train', 'life', 'eyes')[i], G @ move(0, 0, .010), (.33, .33, .22, .40)[i], 1.8, .008)
        for k in range(5):
            box('slate', (.030, .018, .010), G @ move(-.08 + k * .04, -h / 2 - .035, .012), .003)
    Q = F @ wall((-.52, 5.46, 1.98), (0, -1, .35))      # the yoke: two grips, a thumb wheel on each
    tube('slate', (0, 0, -.16), (0, 0, .02), .035, Q, 12)
    hose('rubber', [(-.17, .10, .05), (-.18, .0, .06), (-.10, -.06, .03), (.10, -.06, .03), (.18, .0, .06), (.17, .10, .05)], .017, Q, 10, 6)
    for s in (-1, 1):
        tube('ochre', (s * .165, .085, .075), (s * .165, .085, .090), .012, Q, 12)
    for k, m in enumerate(('red_paint', 'ochre', 'slate')):      # between the seats: brake, thrust, the lamp over the road
        fit.lever(F @ move(-.10 + k * .10, 5.10, 1.52), .13, m)
    slab('dark', -.17, .17, 4.90, 5.30, FLOOR, 1.52, F, .03)
    for i in range(3):
        slab('slate', -1.05, -.90, 3.50 + i * .42, 3.86 + i * .42, 2.62, 3.05, F, .03)
    if 'top' not in skip:
        lightbar(F @ move(-.32, 4.10, 3.30) @ spin(math.pi, 'X'), .10, 1.0, 'warm', .010)


def lock(F, skip=()):
    """Pressure and cleaning: one person stands in it. Brushes with a charge pull the dust off, it falls through the floor into a tray."""
    stage(2)
    x0, x1, y0, y1 = .0, 1.06, 3.45, 4.52
    z1 = 3.24 if 'top' not in skip else 3.10
    slab('metal', x0, x0 + .05, y0, y0 + .22, FLOOR, z1, F, .01)
    slab('metal', x0, x0 + .05, y1 - .20, y1, FLOOR, z1, F, .01)
    slab('metal', x0, x0 + .05, y0, y1, 2.96, z1, F, .01)
    slab('metal', x0, x1, y1 - .05, y1, FLOOR, z1, F, .01)
    for a in ((y0 + .17, y0 + .21, FLOOR, 3.0), (y1 - .21, y1 - .17, FLOOR, 3.0), (y0 + .17, y1 - .17, 2.96, 3.0)):
        slab('ochre', x0 - .010, x0 + .01, *a, F, .003)
    # The inner door stands open a hand's width: it slides along the wall, forward.
    D = F @ wall((x0 - .035, y0 + .60, 2.08), (-1, 0, 0))
    shell(D, cut(.66, 1.72, .14), .040, 'white', .016)
    shell(D @ move(0, .38, .036), cut(.34, .40, .08), .014, 'slate', .008)
    prism('pane', cut(.24, .30, .06, 0, .38), .048, .054, D)
    prism('cyan', cut(.030, .60, .008, .22, -.30), .040, .046, D)
    hose('steel', [(-.20, -.40, .04), (-.20, -.40, .10), (-.20, -.08, .10), (-.20, -.08, .04)], .014, D, 8, 4)
    G = F @ wall((x0 - .012, y0 + .11, 2.36), (-1, 0, 0))       # three lamps: vacuum, washing, air
    K.display('lock', G @ move(0, 0, .012), .135, 1.6, .010)
    K.mark('vacuum', D @ move(.02, -.12, .042), .19)
    K.mark('dust', D @ move(-.02, -.70, .042), .30)
    # Inside: brushes in the corners, a ring of air, the driver's own suit on its hooks.
    for x, y in ((.13, y0 + .12), (.93, y0 + .12), (.13, y1 - .14)):
        tube('dark', (x, y, FLOOR + .02), (x, y, 2.9), .055, F, 8)
        for k in range(14):
            tube('slate', (x, y, FLOOR + .12 + k * .118), (x, y, FLOOR + .19 + k * .118), .072, F, 10)
        slab('cyan', x - .006, x + .006, y - .076, y + .076, FLOOR + .1, 2.86, F, .001)
    for k in range(8):
        slab('steel', .10, .96, y0 + .10 + k * .115, y0 + .13 + k * .115, FLOOR + .004, FLOOR + .026, F, .004)
    K.LIGHTS.append(('AREA', F @ move(.55, 3.98, 3.12), 10, (.72, .88, 1), .3))
    stage(0)
    U = F @ move(.60, y1 - .34, 1.92) @ spin(math.pi)
    men.trunk(U, 'ochre', 'slate')
    stage(3)
    if 'right' in skip:
        return
    # Outside: the door, its frame, a ladder that folds down, rails to pull oneself up by.
    D = F @ wall((1.12, DOOR, 2.22), (1, 0, 0))
    prism('ochre', cut(.94, 1.84, .22), -.01, .030, D)
    shell(D, cut(.80, 1.70, (.10, .20, .22, .10)), .070, 'white', .020)
    shell(D @ move(0, .42, .062), cut(.46, .44, .10), .018, 'slate', .010)
    prism('visor', cut(.34, .32, .08, 0, .42), .076, .084, D)
    prism('inside', cut(.26, .05, .02, 0, .36), .083, .086, D)
    hose('steel', [(-.24, -.44, .06), (-.24, -.44, .13), (-.24, -.08, .13), (-.24, -.08, .06)], .018, D, 8, 4)
    for i in range(3):
        prism('dark', cut(.30, .035, .010, .10, -.62 + i * .075), .066, .074, D)
    lightbar(F @ wall((1.17, DOOR, 3.20), (1, 0, -.5), (.5, 0, 1)), .62, .045, 'warm', .012)
    S = F @ wall((1.125, DOOR + .60, 2.46), (1, 0, 0))
    prism('dark', cut(.20, .40, .04), -.01, .022, S)
    K.display('lock', S @ move(0, .0, .026), .165, 1.8, .010)
    slab('slate', -.11, .11, .19, .21, .0, .075, S, .006)
    fit.port(F @ wall((1.122, DOOR + .60, 2.115), (1, 0, 0)), .042, 'leaf')      # air from outside, for whoever sits inside alive
    K.mark('give_air', F @ wall((1.124, DOOR + .60, 1.97), (1, 0, 0)), .29)
    K.mark('open', D @ move(-.20, -.63, .072), .24)
    K.mark('wait', D @ move(.09, -.20, .072), .36)
    K.mark('sill', D @ move(0, -.885, .032), .82, .050)
    for y in (-.60, .55):
        fit.hinge(D @ move(.405, y, .06), .16)
    K.LIGHTS.append(('AREA', F @ move(1.36, DOOR, 3.10) @ spin(.5, 'Y'), 9, (1, .80, .56), .4))


def ladder(F):
    stage(3)
    a, b = Vector((1.46, DOOR, .22)), Vector((1.20, DOOR, 1.34))
    for s in (-1, 1):
        q = Vector((0, s * .27, 0))
        tube('ochre', a + q, b + q, .024, F, 8)
        hose('ochre', [b + q, b + q + Vector((.03, 0, .12)), b + q + Vector((.05, s * .20, .40)), b + q + Vector((.05, s * .22, 1.10)), b + q + Vector((-.04, s * .22, 1.22))], .022, F)
        box('dark', (.10, .10, .05), F @ Matrix.Translation(a + q) @ move(0, 0, .0), .015)
    for i in range(5):
        c = a.lerp(b, (i + .35) / 4.7)
        box('slate', (.13, .54, .030), F @ Matrix.Translation(c), .010)
        for k in range(6):
            box('steel', (.10, .012, .008), F @ Matrix.Translation(c) @ move(0, -.20 + k * .08, .018), .002)
        if i in (0, 4):
            K.mark('sill', F @ Matrix.Translation(c) @ move(.066, 0, 0) @ wall((0, 0, 0), (1, 0, 0)), .52, .028)


# ---- what is in the room

def cloth(m, F, w, l, bulge, seed, drop=.0, n=70, k=70, crease=.012):
    """Something soft that lies: it bulges in the middle, creases, hangs over its long edge."""
    V, Q = [], []
    for j in range(k + 1):
        for i in range(n + 1):
            x, y = (i / n - .5) * w, (j / k - .5) * l
            e = min(1, 8 * min(i / n, 1 - i / n)) * min(1, 8 * min(j / k, 1 - j / k))
            z = bulge * e ** .5 + crease * e * noise.noise(Vector((x * 7, y * 7, seed))) * 1.8 + crease * .8 * abs(noise.noise(Vector((x * 13 + 5, y * 9, seed))))
            z += .5 * bulge * noise.noise(Vector((x * 2.3, y * 2.3, seed + 4)))
            if drop and y < -l / 2 + drop:
                q = (-l / 2 + drop - y)
                z -= q
                y = -l / 2 + drop - .04 * math.sin(x * 26 + seed) * q / drop
            V.append((x, y, z))
    for j in range(k):
        Q += [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for i in range(n)]
    put(m, V, Q, F, True, own=.5)


def pillow(m, F, w, l, h):
    v, q = men.ball((0, 0, 0), (1, 1, 1), n=40, m=24)
    V = []
    for p in v:
        x, y, z = p
        f = lambda c: math.copysign(abs(c) ** .55, c)
        V.append((f(x) * w / 2, f(y) * l / 2, z * h / 2 * (1 + .25 * noise.noise(Vector((x * 2, y * 2, 3))))))
    put(m, V, q, F, True, own=.5)


def mug(F, m='enamel', full=True):
    tube(m, (0, 0, 0), (0, 0, .092), .036, F, 24, .040, caps=False)
    tube(m, (0, 0, .001), (0, 0, .005), .036, F, 24)
    tube(m, (0, 0, .092), (0, 0, .0), .036, F, 24, .033, caps=False)
    hose(m, [(.036, 0, .078), (.066, 0, .074), (.070, 0, .040), (.036, 0, .022)], .0055, F, 8, 6)
    if full:
        tube('broth', (0, 0, .07), (0, 0, .074), .036, F, 24)


def bowl(F, m='enamel'):
    ring = lambda r, z: [(r * math.cos(i * math.tau / 32), r * math.sin(i * math.tau / 32), z) for i in range(32)]
    loft(m, [ring(.001, 0), ring(.045, 0), ring(.072, .030), ring(.082, .062), ring(.078, .062), ring(.066, .030), ring(.040, .010), ring(.001, .010)], F, smooth=True)
    tube('broth', (0, 0, .036), (0, 0, .040), .069, F, 28)
    for i in range(16):
        a, r = R.uniform(0, 6.3), R.uniform(0, .055)
        box(R.choice(('leaf', 'quilt', 'sheet')), (.014, .010, .006), F @ move(r * math.cos(a), r * math.sin(a), .041) @ spin(a * 2), .002)


def pouch(F, m, w=.11, h=.15):
    P = [(-w / 2, 0), (w / 2, 0), (w * .46, h * .5), (w / 2, h), (-w / 2, h), (-w * .46, h * .5)]
    prism(m, P, -.018, .018, F @ XZ)
    prism('sheet', [(-w * .3, h * .3), (w * .3, h * .3), (w * .3, h * .62), (-w * .3, h * .62)], .018, .0195, F @ XZ)


def steam(F):
    """Three thin threads over what is hot."""
    for i in range(3):
        hose('steam', [(.012 * (i - 1) + .010 * math.sin(k * 1.7 + i * 2), .010 * math.cos(k * 1.3 + i), k * .026) for k in range(6)], .0035, F, 6, 5)


def plant(F):
    """An onion and a tomato in a cut bottle: the only green thing for a thousand kilometres."""
    tube('grey', (0, 0, 0), (0, 0, .10), .055, F, 8, .062)
    tube('ore', (0, 0, .095), (0, 0, .101), .056, F, 8)
    for i in range(9):
        a, h = i * 2.4, R.uniform(.16, .34)
        b = Vector((math.cos(a), math.sin(a), 0))
        hose('leaf', [(0, 0, .09), b * .02 + Vector((0, 0, .09 + h * .5)), b * .06 + Vector((0, 0, .09 + h)), b * .12 + Vector((0, 0, .08 + h))], .0045, F, 6, 6)
        if i % 2:
            for k in range(4):
                c = b * (.02 + .02 * k) + Vector((0, 0, .12 + h * (.4 + .16 * k)))
                G = F @ Matrix.Translation(c) @ spin(a + k * 1.9) @ spin(.5, 'X')
                put('leaf', [(0, 0, 0), (.026, .030, .004), (0, .078, -.006), (-.026, .030, .004)], [(0, 1, 2, 3)], G)
    for x, y, z in ((.05, .02, .24), (-.04, .04, .19), (.02, -.05, .28)):
        v, q = men.ball((x, y, z), (.014, .014, .013), n=12, m=8)
        put('rust', v, q, F, True)


def bed(F):
    """Across the room, one for two: one drives, the other sleeps. It lies over the hatch, where it is warm."""
    stage(2)
    z = 1.92
    slab('metal', -1.12, 1.12, .16, 1.04, z - .07, z, F, .02)
    slab('slate', -1.10, 1.10, 1.02, 1.07, z - .09, z + .07, F, .015)
    for s in (-1, 1):       # drawers under it: one side each
        for i in range(2):
            G = F @ wall((s * .49, 1.03, 1.38 + i * .30), (0, 1, 0))
            shell(G, cut(.34, .27, .05), .035, 'white' if s < 0 else 'army', .010)
            prism('dark', cut(.12, .026, .008, 0, .05), .032, .040, G)
    G = F @ wall((0, 1.00, 1.53), (0, 1, 0))      # the hatch
    prism('dark', cut(.56, .60, .12), -.02, .012, G)
    shell(G, cut(.48, .52, .10), .040, 'ochre', .014)
    tube('steel', (0, 0, .04), (0, 0, .07), .11, G, 20)
    for i in range(3):
        box('steel', (.20, .020, .016), G @ move(0, 0, .075) @ spin(i * math.pi / 3), .004)
    stage(4)
    for x in (-.17, .15):       # gloves dry on its warm pipe
        box('rubber', (.085, .030, .15), F @ move(x, 1.085, 1.72) @ spin(.1, 'X'), .014)
        for k in range(4):
            tube('rubber', (x - .032 + k * .021, 1.087, 1.66), (x - .036 + k * .024, 1.094, 1.585 - (k % 2) * .01), .010, F, 8)
    tube('steel', (-.40, 1.075, 1.815), (.40, 1.075, 1.815), .010, F, 10)
    K.mark('way_out', F @ wall((0, 1.045, 1.52), (0, 1, 0)), .34)
    K.mark('belt', F @ wall((-.70, 1.071, 1.91), (0, 1, 0)), .24)
    stage(2)
    B = F @ wall((-.34, .125, 2.40), (0, 1, 0))
    shell(B, cut(.34, .22, .04), .10, 'white', .010)
    K.mark('mask', B @ move(0, .0, .100), .27)
    tube('ochre', (-.10, -.13, .09), (.10, -.13, .09), .010, B, 10)
    stage(4)
    slab('sheet', -1.08, 1.08, .20, 1.01, z, z + .10, F, .04)
    cloth('quilt', F @ move(.22, .62, z + .105), 1.36, .86, .055, 2.0, .16, 110, 80, .034)
    cloth('knit', F @ move(.62, .60, z + .165) @ spin(.12), .44, .84, .030, 5.0, .20, 60, 80, .026)
    pillow('sheet', F @ move(-.86, .60, z + .16) @ spin(.08), .36, .56, .15)
    stage(3)
    # A lamp of its own, a shelf in two halves, a net.
    lightbar(F @ wall((-.99, .62, 2.56), (.86, 0, -.50), (.50, 0, .86)), .50, .030, 'inside', .010)
    K.LIGHTS.append(('AREA', F @ wall((-.86, .62, 2.62), (.70, 0, -.72)) @ spin(math.pi, 'X'), 5, (1, .74, .46), .3))
    slab('metal', -.62, .62, .14, .42, 2.66, 2.69, F, .01)
    slab('metal', -.012, .012, .14, .42, 2.69, 2.92, F, .004)
    stage(4)
    for x, m, w, h in ((-.52, 'army', .13, .20), (-.36, 'grey', .12, .15), (-.20, 'rust', .14, .11), (.16, 'ochre', .20, .17), (.42, 'white', .16, .14)):
        shell(F @ move(x, .28, 2.69), cut(w, .20, .03), h, m, .012)
    # The curtain: half drawn. Light wakes whoever sleeps while the other drives.
    tube('steel', (-.80, 1.13, 2.93), (.80, 1.13, 2.93), .010, F, 10)
    V, Q = [], []
    n, k = 90, 14
    for j in range(k + 1):
        for i in range(n + 1):
            u = i / n
            x = .70 + u * .36 * (1 + .25 * j / k)
            f = j / k
            V.append((x + .012 * math.sin(f * 5 + u * 3), 1.13 + (.020 + .020 * f) * math.sin(u * 46 + .6 * math.sin(f * 3)), 2.92 - f * 1.02 - .01 * math.sin(u * 46)))
    for j in range(k):
        Q += [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for i in range(n)]
    put('curtain', V, Q, F, True, own=.5)


def galley(F, skip=()):
    """Along the left side, over the wheel: water, heat, a shelf with a rail. Everything is held by something, the road is bad."""
    stage(3)
    y0, y1, z = 1.66, 3.24, 2.02
    slab('metal', -1.24, -.64, y0, y1, z - .035, z, F, .012)
    slab('slate', -.665, -.635, y0, y1, z - .05, z + .025, F, .008)
    for i, (m, w) in enumerate((('white', .50), ('ochre', .50), ('white', .50))):
        G = F @ wall((-.68, y0 + .27 + i * .525, 1.60), (1, 0, 0))
        shell(G, cut(w, .74, .07), .030, m, .012)
        prism('dark', cut(.16, .028, .008, 0, .26), .028, .036, G)
        if i == 1:
            prism('dark', cut(.32, .30, .06, 0, -.02), .029, .035, G)
            for k in range(5):
                slab('slate', -.13, .13, -.12 + k * .05, -.10 + k * .05, .034, .042, G, .003)
    # The heater with a lit pane, the tap over a sink one can cover with a board.
    B = F @ move(-1.0, 2.96, z)
    shell(B, cut(.40, .46, .05), .30, 'slate', .02)
    G = F @ wall((-.80, 2.96, z + .16), (1, 0, 0))
    prism('dark', cut(.34, .22, .04), -.02, .012, G)
    prism('ember', cut(.24, .14, .03, -.03, 0), .011, .015, G)
    K.display('heat', G @ move(.128, .015, .014), .072, 1.6, .005)
    K.mark('heater', G @ move(-.03, -.088, .012), .038)
    K.mark('drink', F @ wall((-1.075, 2.62, z + .10), (1, 0, .2)), .075)
    for y_ in (1.80, 2.86):
        fit.latches(F @ wall((-.648, y_, 1.60), (1, 0, 0)), .44, .70, .0, .045, .011)
    tube('black', (-.93, 2.42, z - .01), (-.93, 2.42, z + .004), .150, F, 8)
    tube('steel', (-.93, 2.42, z + .001), (-.93, 2.42, z + .010), .165, F, 8)
    tube('black', (-.93, 2.42, z + .004), (-.93, 2.42, z + .012), .140, F, 8)
    hose('steel', [(-1.12, 2.42, z), (-1.12, 2.42, z + .20), (-1.04, 2.42, z + .26), (-.95, 2.42, z + .22)], .013, F)
    prism('cyan', cut(.012, .05, .003), .0, .004, F @ wall((-1.075, 2.52, z + .13), (1, 0, .2)))
    if 'top' not in skip:
        lightbar(F @ wall((-1.015, 2.40, 2.60), (.80, 0, -.60), (.60, 0, .80)), 1.30, .026, 'inside', .010)
    K.LIGHTS.append(('AREA', F @ move(-.86, 2.35, 2.72) @ spin(-.25, 'Y'), 11, (1, .78, .52), .5))
    # A shelf on the slope, a rail before it.
    slab('metal', -.92, -.70, 1.50, 2.42, 2.70, 2.72, F, .006)
    tube('steel', (-.70, 1.50, 2.77), (-.70, 2.42, 2.77), .007, F, 8)
    stage(4)
    for i in range(6):
        pouch(F @ move(-.80, 1.60 + i * .115, 2.72) @ spin(math.pi / 2) @ spin(R.uniform(-.1, .1), 'Y'), ('ochre', 'army', 'rust', 'ochre', 'grey', 'white')[i], .10, .15)
    tube('steel', (-.72, 1.62, 2.655), (-.72, 2.12, 2.655), .006, F, 8)
    for i in range(3):       # mugs on hooks
        G = F @ move(-.72 - .045, 1.70 + i * .16, 2.575) @ spin(R.uniform(-.25, .25)) @ spin(math.pi / 2 + .15, 'Y')
        mug(G, ('enamel', 'rust', 'army')[i], False)
    plant(F @ move(-1.06, 1.92, z))
    slab('sheet', -.90, -.70, 2.12, 2.14, 1.80, 2.06, F, .006)
    cloth('sheet', F @ wall((-.622, 2.13, 1.88), (1, 0, 0)), .20, .30, .010, 7.0, n=30, k=30)
    tube('steel', (-1.02, 1.92 + .26, z), (-1.02, 1.92 + .26, z + .15), .048, F, 8, .040)


def washroom(F, skip=()):
    """The box over the right wheel: one sits on its arch. The door shut, it is a shower; the water goes round."""
    stage(2)
    P = [(.0, FLOOR), (.66, FLOOR), (.70, 1.73), (1.16, 1.88), (1.22, 2.10), (.67, 3.10), (.0, 3.10)]
    if 'top' in skip:
        P = [(.0, FLOOR), (.66, FLOOR), (.70, 1.73), (1.16, 1.88), (1.19, 2.0), (.86, 2.06), (.86, 2.68), (.0, 2.68)]
    across('metal', P, 2.44, 2.49, F)
    z1 = 3.10 if 'top' not in skip else 2.30
    slab('metal', .0, .045, 2.49, 2.62, FLOOR, z1, F, .008)
    slab('metal', .0, .045, 3.20, 3.32, FLOOR, z1, F, .008)
    if 'top' not in skip:
        slab('metal', .0, .045, 2.49, 3.32, 2.94, 3.10, F, .008)
    D = F @ wall((-.022, 3.06, 2.07 if 'top' not in skip else 1.72), (-1, 0, 0))      # the leaf, slid half open
    h = 1.70 if 'top' not in skip else 1.0
    shell(D, cut(.52, h, .10), .030, 'white', .014)
    prism('dark', cut(.050, .26, .014, .17, .0), .028, .036, D)
    if 'top' not in skip:
        men_icon(D @ move(-.02, .52, .031), .13)
    stage(3)
    K.display('wash', F @ wall((-.004, 2.556, 2.42), (-1, 0, 0)), .108, 1.4, .006)
    fit.bottle(F @ wall((-.004, 2.556, 1.66), (-1, 0, 0)), .46, .044, 'red_paint')
    K.mark('fire_hole', F @ wall((-.004, 2.556, 2.02), (-1, 0, 0)), .105)
    K.mark('fire_hole', F @ wall((.105, 2.438, 2.04), (0, -1, 0)), .085)
    fit.junction(F @ wall((.95, 2.438, 2.62), (0, -1, 0)) if 'top' not in skip else F @ wall((.60, 2.438, 1.80), (0, -1, 0)), .13, .16)
    stage(2)
    for y in (2.75, 3.05):
        slab('enamel', .66, 1.12, y - .13, y + .13, 1.735, 1.76, F, .01)
    tube('dark', (.88, 2.90, 1.75), (.88, 2.90, 1.80), .205, F, 24)
    ring = lambda r, z: [tuple(F @ Vector((.88 + r * 1.12 * math.cos(i * math.tau / 36), 2.90 + r * math.sin(i * math.tau / 36), z))) for i in range(36)]
    loft('enamel', [ring(.115, 1.80), ring(.12, 1.825), ring(.175, 1.830), ring(.195, 1.81), ring(.195, 1.785)], smooth=True)
    tube('black', (.88, 2.90, 1.80), (.88, 2.90, 1.806), .118, F, 24)
    if 'right' not in skip:
        shell(F @ wall((1.08, 2.90, 2.24), (-.9, 0, -.35), (-.35, 0, .9)), cut(.44, .44, .10), .040, 'enamel', .016)
    slab('metal', .06, .62, 2.55, 3.28, FLOOR + .002, FLOOR + .014, F, .004)
    for i in range(6):
        slab('black', .12 + i * .085, .16 + i * .085, 2.60, 3.22, FLOOR + .013, FLOOR + .016, F, .001)
    tube('steel', (.20, 3.29, 2.0), (.20, 3.29, 2.85 if 'top' not in skip else 2.25), .010, F, 10)
    hose('steel', [(.20, 3.28, 2.0), (.32, 3.24, 1.86), (.40, 3.24, 2.2), (.24, 3.24, 2.62 if 'top' not in skip else 2.2)], .009, F)
    if 'top' not in skip:
        tube('steel', (.24, 3.24, 2.60), (.27, 3.17, 2.56), .045, F, 16)
    K.LIGHTS.append(('AREA', F @ move(.45, 2.90, 3.02), 8, (.92, .96, 1), .3))


def men_icon(G, s, m='inked'):
    """A drop: water is here."""
    prism(m, [(0, s * .62), (s * .30, s * .05), (s * .30, -s * .20), (s * .14, -s * .38), (-s * .14, -s * .38), (-s * .30, -s * .20), (-s * .30, s * .05)], 0, .003, G)


def table(F, him=True):
    """At the big window: a board over the arch, a stool on an arm. Here he eats, mends and looks who comes."""
    stage(3)
    z = 1.955
    slab('metal', .72, 1.18, 1.32, 2.36, 1.74, z - .04, F, .02)
    P = [(.36, 1.42), (.46, 1.32), (1.20, 1.32), (1.20, 2.38), (.46, 2.38), (.36, 2.28)]
    prism('board', P, z - .035, z, F)
    P2 = K.inset(P, -.012)
    prism('slate', P2, z - .045, z - .012, F)
    tube('slate', (.70, 1.84, 1.70), (.46, 1.84, 1.90), .022, F, 10)
    x, y = SEAT
    tube('slate', (.40, y, FLOOR + .10), (x + .04, y, FLOOR + .16), .035, F, 10)
    tube('slate', (.40, y, FLOOR), (.40, y, FLOOR + .13), .055, F, 10)
    tube('slate', (x, y, FLOOR + .13), (x, y, FLOOR + .42), .032, F, 12)
    shell(F @ move(x, y, FLOOR + .41), cut(.36, .38, .09), .055, 'padding2', .018)
    for y_, what in ((2.10, 'window'), (1.82, 'voice'), (1.50, 'pull')):      # under the window: what is the pressure, the voice of the bridge, the shutter by hand
        G = F @ wall((1.150, y_, 1.985), (-.965, 0, .263))
        if what == 'window':
            K.display('window', G, .27, 1.5, .010)
        elif what == 'voice':
            fit.grille(G, .16, .10, 4)
            tube('ochre', (.115, .0, .0), (.115, .0, .016), .014, G, 12)
        else:
            K.mark('pull', G @ move(-.05, .0, .0), .22)
            fit.lever(G @ move(.12, -.03, .0), .12, 'ochre')
    stage(4)
    on = F @ move(0, 0, z)
    bowl(on @ move(.62, 2.10, 0))
    tube('steel', (.60, 2.165, .066), (.50, 2.235, .012), .0045, on, 8)
    box('sheet', (.085, .055, .035), on @ move(.60, 1.565, .018) @ spin(.4), .012)
    # The glove he mends: the ring off, a new seal beside it, tape, a small lamp.
    G = on @ move(.98, 1.56, .03) @ spin(.5)
    box('rubber', (.095, .11, .045), G, .018)
    for k in range(4):
        tube('rubber', (-.036 + k * .024, .05, 0), (-.040 + k * .027, .125 + (k in (1, 2)) * .012, -.008), .0115, G, 10)
    tube('rubber', (.045, .0, 0), (.082, .045, -.006), .0125, G, 10)
    tube('ochre', (0, -.055, 0), (0, -.10, 0), .046, G, 20)
    for q, (x_, y_) in enumerate(((.80, 1.50), (.86, 1.44))):
        ring = [(.045 * math.cos(i * math.tau / 24), .045 * math.sin(i * math.tau / 24), .006) for i in range(25)]
        hose('cable' if q else 'black', ring, .0045, on @ move(x_, y_, 0), 6, 1)
    tube('steel', (1.09, 1.42, .0), (1.09, 1.42, .025), .040, on, 24)
    # On the floor: his boots of the road, a crate of food that does not fit anywhere, a strap.
    for x_, a in ((-.30, .15), (-.18, -.05)):
        G = F @ move(x_, 1.32, FLOOR) @ spin(a + 2.8)
        prism('rubber', [(.050, -.12), (.060, .02), (.060, .13), (.030, .22), (-.030, .22), (-.055, .13), (-.052, .02), (-.050, -.12)], 0, .03, G)
        tube('padding2', (0, -.05, .03), (0, -.05, .25), .056, G, 16, .066)
        box('padding2', (.095, .20, .085), G @ move(0, .09, .07), .03)
        box('ochre', (.10, .05, .03), G @ move(0, .175, .05), .012)
    G = F @ move(.46, 1.62, FLOOR) @ spin(.06)
    shell(G, cut(.34, .44, .05), .26, 'army', .014)
    slab('dark', -.19, .19, -.03, .03, -.0, .275, G, .004)
    # Seals of the runs, one for each: this is their calendar.
    W = F @ wall((.47, 2.435, 2.42), (0, -1, 0))
    prism('dark', cut(.66, .46, .06), -.01, .008, W)
    for j in range(4):
        tube('steel', (-.29, .17 - j * .105, .016), (.29, .17 - j * .105, .016), .003, W, 6)
        for i in range(11):
            if j == 3 and i > 3:
                break
            G = W @ move(-.27 + i * .054, .140 - j * .105, .018) @ spin(R.uniform(-.12, .12))
            prism(R.choice(('ochre', 'rust', 'white', 'army', 'grey', 'ochre')), cut(.036, .060, .010), 0, .004, G)
    if him:
        stage(0)
        men.at_table(F @ move(SEAT[0], SEAT[1], FLOOR) @ spin(-math.pi / 2), z - FLOOR)


def locker(F, skip=()):
    """The left wall between the bed and the galley: clothes, tools, the box of the air, a figure somebody has cut from slag."""
    stage(2)
    slab('metal', -1.18, -.66, 1.14, 1.62, 1.74, 1.90, F, .02)
    G = F @ wall((-.68, 1.38, 1.50), (1, 0, 0))
    shell(G, cut(.44, .56, .06), .030, 'army', .012)
    prism('dark', cut(.14, .028, .008, 0, .18), .028, .036, G)
    A = F @ wall((-.96, 1.38, 2.42), (.86, 0, -.48), (.48, 0, .86))      # the box that cleans the air: gauges, a lamp
    shell(A, cut(.42, .62, .08), .090, 'white', .018)
    prism('dark', cut(.30, .16, .03, 0, .18), .088, .096, A)
    K.display('air', A @ move(0, .165, .098), .27, 1.5, .010)
    fit.latches(A, .42, .62, .090, .040, .011)
    fit.gauge(A @ move(.12, -.255, .090), .70, .030)
    for i in range(5):
        slab('slate', -.14, .14, -.22 + i * .05, -.195 + i * .05, .088, .100, A, .004)
    stage(4)
    S = F @ move(-.86, 1.30, 1.90)
    shell(S, cut(.10, .08, .02), .03, 'glassy', .006)
    for z, w in ((.03, .060), (.075, .072), (.12, .050)):
        box('glassy', (w, w * .7, .050), S @ move(0, 0, z + .02) @ spin(z * 5), .016)
    helm = F @ move(-.90, 1.50, 2.055) @ spin(-1.9)      # his helmet, within reach
    men.helmet(helm, 'ochre', 'slate')
    stage(3)
    if 'top' in skip:
        return
    # Ducts under the ceiling, one long lamp.
    for x, r in ((.50, .050), (.38, .032)):
        hose('metal', [(x, .20, 3.02), (x, 1.2, 3.02), (x, 2.3, 3.02), (x, 3.30, 3.02)], r, F, 12)
        for y in (.7, 1.7, 2.7):
            tube('slate', (x, y - .02, 3.02), (x, y + .02, 3.02), r + .008, F, 12)
    lightbar(F @ move(-.12, 1.75, 3.068) @ spin(math.pi, 'X'), .070, 1.5, 'inside', .010)
    K.LIGHTS.append(('AREA', F @ move(-.10, 1.7, 3.00), 13, (1, .80, .56), .8))


def shields(F):
    """What the raids have added: plates over the window that slide up and down, a plate at the gap, a coil and a box."""
    stage(4)
    G, w, h = side_frame(3, 1, .74, 1.0, 1.24, 2.40, F)
    shell(G @ move(0, 0, .055), cut(1.06, h + .02, .06), .040, 'army', .014)
    K.mark('shutter', G @ move(-.24, .035, .095), .36)
    K.mark('shutter_tape', G @ move(0, -h / 2 + .030, .095), 1.0)
    fit.latches(G, 1.06, h, .095, .050, .014)
    for s in (-1, 1):
        G, w, h = side_frame(3, 1, .08, .98, 1.24, 2.40, F)
        slab('steel', s * .56 - .012, s * .56 + .012, -h / 2, h / 2, .05, .085, G, .004)
        G = F @ wall((s * 1.02, -.02, 2.30), (s, 0, .05))
        shell(G, cut(.42, .84, .12), .045, 'army' if s < 0 else 'army2', .016)
    for i in range(4):
        q = .19 + i * .012
        hose('cable', [(q * math.cos(t), -2.30 + q * math.sin(t), 3.32 + i * .045) for t in (j * math.tau / 14 for j in range(15))], .026, F)
    shell(F @ move(0, -1.35, 3.30), cut(.52, .70, .10), .26, 'ochre', .03)


def head(F, skip=(), him=True, down=True):
    """All of it. skip: 'right', 'top' for the drawing. him: the driver at the table. down: the ladder let down."""
    for y, a, lean in ((WHEEL_Y, .1, 0), (-.90, .6, 0), (-2.65, 1.3, -1)):
        T.bogie(F, y, 'white', 'ochre', a, lean)
    belly(F)
    back(F, skip)
    T.engine(F, 'white', 'slate')
    hull(F, skip)
    cab(F, skip)
    lock(F, skip)
    bed(F)
    galley(F, skip)
    washroom(F, skip)
    table(F, him)
    locker(F, skip)
    if not skip:
        shields(F)
    if down:
        ladder(F)
    T.stage(2)
    T.socket(F @ move(T.PLUG[0], -3.25 - .36, T.PLUG[2]))
    stage(3)
    for s in (-1, 1):
        G = F @ wall((s * .52, -3.24, 1.00), (0, -1, 0))
        prism('dark', cut(.34, .15, .04), -.08, .020, G)
        prism('red', cut(.27, .035, .010, 0, .025), .019, .023, G)
    stage(2)
    X_ = F @ wall((1.118, -1.70, 1.955), (1, 0, 0))      # where the arm of the post takes hold
    shell(X_, cut(.26, .26, .05), .030, 'slate', .010)
    fit.port(X_ @ move(0, 0, .028), .066, 'hv', False)
    K.mark('charge', F @ wall((1.112, -1.70, 2.145), (1, 0, 0)), .27)
    for s in (-1, 1):
        K.mark('tape', F @ wall((s * 1.417, WHEEL_Y, T.WHEEL + .655), (s, 0, 0)), .46, .030)
        K.mark('tape', F @ wall((s * 1.124, 5.42, 1.305), (s, 0, 0)), .62, .030)


def train(F, cars=2, **kw):
    head(F, **kw)
    K.mark('long', F @ wall((0, -T.FIRST - (cars - 1) * T.STEP - T.AXLE - .57, .86), (0, -1, 0)), .62)
    for i in range(cars):
        T.car(F @ move(0, -T.FIRST - i * T.STEP, 0), i + 2, 'own', False, True)
