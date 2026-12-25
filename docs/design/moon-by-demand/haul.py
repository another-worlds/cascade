"""The long «Обоз»: the same head on a longer base, with a room to live in where the ore train has only a neck.

The frame is the one of train.py: y is where it goes, x its right hand, z up. The room is the upper half of a drum, hung under
the same spine: three metres long, ten cubic metres. From ahead: the bridge, the lock on the right with a way past it on the left, the washroom and
the galley over the wheels, a table at the window, a bed across. Stage 2: standard blocks of the war. 3: what «Перевал» ordered.
4: what the drivers have brought. SKIP takes the right side and the roof away for the drawing.
"""
import math
import random

from mathutils import Matrix, Vector, noise

import body
import cabin as C
import fittings as fit
import parts as K
import people as men
import soft as S
import train as T
from parts import box, cut, guts, hose, lightbar, loft, move, prism, put, rim, shell, slab, spin, text, tube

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
    put('dark', V, [q[::s] for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0))], F)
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
            H_ = L @ move(-(y1 - y0) / 2 + p * (i + .5), 0, .002)
            u_, v_ = p - .014, (b - a).length - .014
            if min(u_, v_) < .05:
                continue
            if lining == 'padding':
                S.pad(H_, u_, v_, .026, 'padding', .030, round_=.022, puff=.12, channels=(0,) if v_ > .42 else (), piping=None)
            else:
                shell(H_, cut(u_, v_, .035), .018, lining, .010)
                fit.latches(H_, u_, v_, .0185, .028, .0060)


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
    rim('rubber', cut(w + .01, h + .01, c * .9), .020, -.066, -.020, G, .06, .05)
    put('pane', [(x, y, -.044) for x, y in K.fillet(K.ccw(cut(w, h, c * .9))[0], .06, 6)], [tuple(range(len(K.fillet(K.ccw(cut(w, h, c * .9))[0], .06, 6))))], G, True)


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
            for x in (-.445, 0, .445):
                S.pad(F @ move(x, (y0 + y1) / 2, 3.098) @ spin(math.pi, 'X'), .430, y1 - y0 - .05, .026, 'padding', .030, round_=.022, puff=.12)
    for s in (1, -1):        # whoever comes to save them cuts here: behind it there is only the bed
        if not (s > 0 and right):
            G, w, h = side_frame(3, s, .42 if s > 0 else .50, 1.0, .12, 1.16, F)
            K.mark('cut', G @ move(0, 0, .050), .64)
    for s in (-1, 1):        # these two lines shine without power: the way to the hatch and to the lock
        slab('way', s * .672 - .008, s * .672 + .008, .20, 3.30, FLOOR + .001, FLOOR + .004, F, 0)
    slab('dark', -.72, .72, .06, 3.38, 1.02, 1.16, F, .02)
    for i in range(7):       # the floor: grates one lifts by a ring
        y = .16 + i * .455
        G = F @ move(0, y + .225, 1.16)
        rim('metal', cut(1.30, .44, .03), .038, .004, .040, G)
        prism('black', cut(1.24, .38, .02), .001, .003, G)
        for k in range(27):
            slab('metal', -.610 + k * .0469 - .0035, -.610 + k * .0469 + .0035, -.185, .185, .010, .038, G, .0015)
        for z in (-.095, 0, .095):
            slab('metal', -.612, .612, z - .003, z + .003, .012, .034, G, .001)
        for s in (-1, 1):
            hose('steel', [(s * .58 - .02, .195, .040), (s * .58 - .012, .195, .050), (s * .58 + .012, .195, .050), (s * .58 + .02, .195, .040)], .004, G, 10, 6)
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
    """The spine, longer: level over the room, it ends on the roof of the cab. Nothing hangs over the glass."""
    stage(3)
    P = [(-3.42, 3.00), (-3.20, 2.80), (-.45, 2.90), (.05, 3.23), (3.50, 3.28), (3.82, 3.38), (4.16, 3.40), (4.30, 3.46), (4.20, 3.55), (3.70, 3.66), (3.05, 3.66), (.35, 3.62), (-.20, 3.38), (-3.10, 3.30)]
    if 'top' in skip:
        P = [(-3.42, 3.00), (-3.20, 2.80), (-.45, 2.90), (-.12, 3.12), (-.20, 3.38), (-3.10, 3.30)]
    prism('dark', P, -.34, .34, F @ T.SIDE, r=.05)
    for s in (-1, 1):
        G = F @ wall((s * .34, 0, 0), (s, 0, 0))
        for i, (q, m) in enumerate((([(-3.24, 2.98), (-3.10, 2.90), (-1.75, 2.95), (-1.70, 3.24), (-3.06, 3.20)], 'white'), ([(-1.62, 2.96), (-.52, 2.99), (-.30, 3.14), (-.36, 3.28), (-1.58, 3.25)], 'ochre'),
                                    ([(.10, 3.32), (1.62, 3.34), (1.62, 3.54), (.36, 3.52), (.06, 3.40)], 'white'), ([(1.72, 3.34), (3.36, 3.37), (3.10, 3.56), (1.72, 3.55)], 'slate'),
                                    ([(3.48, 3.40), (4.10, 3.45), (4.18, 3.48), (3.66, 3.59), (3.24, 3.58)], 'white'))):
            if 'top' in skip and i > 1:
                continue
            q = [(a * s, b) for a, b in q]
            shell(G, q if s > 0 else q[::-1], .055, m, .014)
        if 'top' not in skip:
            hose('rubber', [(s * .40, -3.2, 2.86), (s * .42, -1.0, 2.88), (s * .42, .1, 3.26), (s * .40, 3.2, 3.34), (s * .38, 3.8, 3.40)], .032, F)
            for y in (-2.9, -1.0, .9, 2.4):
                box('slate', (.05, .06, .10), F @ move(s * .40, y, (2.86 if y < 0 else 3.30)), .012)
    if 'top' in skip:
        return
    for y in (.55, 1.05, 1.95, 2.9, 3.5):          # its back: lids over the lines, a seam of bolts
        shell(F @ move(0, y, 3.625 if y < 3.3 else 3.655), cut(.50, .42, .06), .026, 'slate', .012)
        fit.latches(F @ move(0, y, 3.625 if y < 3.3 else 3.655), .50, .42, .028, .050, .013)
    H = F @ move(-.10, 2.35, 3.60)
    tube('slate', (0, 0, -.1), (-.18, 0, .50), .055, H)
    for z in (.10, .30):
        tube('dark', (-.18 * (z + .1) / .6, 0, z), (-.18 * (z + .14) / .6, 0, z + .04), .066, H)
    G = H @ move(-.18, .06, .62) @ wall((0, 0, 0), (0, 1, .10))
    prism('dark', cut(.66, .30, .09), -.20, .02, G, r=.04)
    shell(G, cut(.70, .34, .10), .07, 'white', .022)
    ring = lambda r, z, x: [(x + r * math.cos(i * math.tau / 40), r * math.sin(i * math.tau / 40), z) for i in range(40)]
    for x in (-.19, 0, .19):
        tube('slate', (x, 0, .06), (x, 0, .090), .076, G)
        K.loft('visor', [ring(.062, .088, x), ring(.056, .094, x), ring(.034, .101, x), ring(.001, .104, x)], G, smooth=True)
    slab('slate', -.36, .36, .175, .195, .02, .15, G, .008)
    tube('slate', (.18, 3.02, 3.64), (.18, 3.02, 3.70), .075, F)
    K.loft('amber', [[(.18 + r * math.cos(i * math.tau / 32), 3.02 + r * math.sin(i * math.tau / 32), z) for i in range(32)] for r, z in ((.056, 3.70), (.056, 3.80), (.048, 3.84), (.026, 3.862), (.001, 3.866))], F, smooth=True)
    tube('slate', (.24, .30, 3.5), (.24, .28, 3.68), .026, F)
    tube('steel', (.24, .28, 3.66), (.24, .06, 5.3), .009, F, 12, .003)
    # Panels that drink the sun when the train stands, folded out to the left.
    for i in range(3):
        G = F @ move(-.62 - i * .02, .72 + i * .92, 3.68 + i * .01) @ spin(-.16, 'Y')
        rim('slate', cut(.52, .86, .08), .020, .0, .034, G)
        prism('dark', cut(.50, .84, .07), .002, .016, G)
        for a in range(3):
            for b in range(5):
                prism('glass', cut(.150, .150, .012, -.158 + a * .158, -.316 + b * .158), .015, .0205, G)
        for y in (-.25, .25):
            tube('steel', (.27, y, -.02), (.34, y, -.10), .016, G)
    fit.eye(F @ wall((.30, -.10, 3.52), (0, -1, -.2)))
    dome = lambda r, z: [(.02 + r * math.cos(i * math.tau / 48), 1.50 + r * math.sin(i * math.tau / 48), z) for i in range(48)]
    tube('slate', (.02, 1.50, 3.61), (.02, 1.50, 3.645), .165, F)
    K.loft('white', [dome(.145, 3.64), dome(.142, 3.70), dome(.124, 3.745), dome(.080, 3.782), dome(.030, 3.796), dome(.001, 3.798)], F, smooth=True)       # the ear that hears the port


def cab(F, skip=()):
    """The bridge, half a metre longer than the one of the ore train; behind the right seat stands the lock."""
    right, top = 'right' in skip, 'top' in skip
    if skip:
        I = F.inverted()
        K.CLIP[0] = lambda c: not ((right and (I @ Vector(c)).x > .60 and (I @ Vector(c)).z > 1.52) or (top and (I @ Vector(c)).z > 2.96))
    sides = [s for s in (1, -1) if not (s > 0 and right)]
    B = C.shellwork(F, 0.0, 'ОБОЗ-Д', stage=stage, sides=sides, top=not top)
    K.CLIP[0] = None
    stage(3)
    x0, x1 = .80, 1.12
    second, main = 'slate', 'white'
    for s in (-1, 1):
        q = [(s * x1, 3.60, 1.60), (s * x1, 3.60, 2.92), (s * x0, 3.40, 3.02), (s * x0, 3.40, 1.50)]
        if s > 0 and right:
            continue
        put('dark', q, [(0, 1, 2, 3)], F)
        T.pane(F, q if s > 0 else q[::-1], second, .03, .035)
        across('dark', [(x, z) for x, z in ((s * .64 if s < 0 else 0, 1.50), (s * .80, 1.50), (s * .80, 3.02), (s * .64 if s < 0 else 0, 3.02))], 3.39, 3.45, F)
    for s in sides:
        G = F @ wall((s * x1, 0, 0), (s, 0, 0))
        K.mark('number', G @ move(5.27 * s, 1.64, .049), .66)
        K.mark('tape', F @ wall((s * 1.124, 5.42, 1.305), (s, 0, 0)), .62, .030)
        if s < 0:       # the left side has no door: lids over the fans, a hatch for the worst day
            shell(G @ move(-4.22, 2.60, 0), cut(.98, .92, .16), .050, main, .020)
            S.louvre(G @ move(-4.40, 2.60, .056), .40, .56, 8, 'slate', 'dark', .010)
            rim('rust', cut(.36, .56, .09, -4.00, 2.60), .030, .040, .066, G)
            hose('steel', [(-4.08, 2.60, .06), (-4.08, 2.60, .12), (-3.92, 2.60, .12), (-3.92, 2.60, .06)], .012, G, 8, 4)
            T.bay(G @ move(-4.22, 1.74, .02), .74, .56, 'white', 'ВОЗДУХ', 'vent')
    K.mark('height', F @ B.frame(-.38, B.u(5.80, 1.31), .043), .26)
    C.bridge(F, 0.0, top=not top)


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


def pillow(m, F, w, l, h, seed=3.0):
    """Two pads sewn together at the edge, drawn in at the corners, dented by a head."""
    for s in (1, -1):
        S.pad(F @ (Matrix.Identity(4) if s > 0 else spin(math.pi, 'X')), w, l, h * .52, m, min(w, l) * .16, round_=min(w, l) * .42, puff=.05, seed=seed * s,
              shape=(lambda x, y: -.030 * h / .15 * math.exp(-((x / (w * .24)) ** 2 + (y / (l * .22)) ** 2)) + .006 * noise.noise(Vector((x * 14 + y * 5, y * 11, seed)))) if s > 0 else None, piping=m if s > 0 else None)


def mug(F, m='enamel', full=True):
    """Pressed steel under enamel: a rolled lip, a foot, a handle bent from a strip."""
    turn = lambda G: [[(r * math.cos(i * math.tau / 56), r * math.sin(i * math.tau / 56), z) for i in range(56)] for r, z in G]
    loft(m, turn(((.001, .003), (.028, .003), (.030, .0), (.0325, .0), (.0350, .003), (.0362, .010), (.0385, .055), (.0396, .087), (.0412, .0895), (.0418, .0915), (.0410, .0935), (.0392, .0930), (.0380, .0890), (.0370, .055), (.0345, .010), (.0320, .006), (.001, .006))), F, smooth=True)
    loft('dark', turn(((.0405, .0940), (.0420, .0925), (.0422, .0905), (.0412, .0893))), F, smooth=True)
    hose(m, [(.036, 0, .077), (.050, 0, .080), (.064, 0, .076), (.071, 0, .060), (.069, 0, .042), (.056, 0, .026), (.034, 0, .022)], .0048, F, 16, 8)
    if full:
        tube('broth', (0, 0, .070), (0, 0, .074), .0365, F, 56)


def bowl(F, m='enamel'):
    ring = lambda r, z: [(r * math.cos(i * math.tau / 72), r * math.sin(i * math.tau / 72), z) for i in range(72)]
    loft(m, [ring(*q) for q in ((.001, .002), (.036, .002), (.038, .0), (.043, .0), (.046, .003), (.060, .014), (.072, .030), (.079, .047), (.0825, .061), (.0835, .064), (.0820, .066), (.0795, .064), (.075, .047), (.067, .030), (.055, .016), (.040, .008), (.001, .008))], F, smooth=True)
    loft('dark', [ring(*q) for q in ((.0810, .0665), (.0838, .0650), (.0840, .0630), (.0828, .0618))], F, smooth=True)
    tube('broth', (0, 0, .036), (0, 0, .040), .0695, F, 72)
    for i in range(22):
        a, r = R.uniform(0, 6.3), R.uniform(0, .055)
        v, q = men.ball((r * math.cos(a), r * math.sin(a), .040), (R.uniform(.005, .009), R.uniform(.004, .007), .0035), n=14, m=8)
        put(R.choice(('leaf', 'quilt', 'sheet', 'rust')), v, q, F, True)


def pouch(F, m, w=.11, h=.15):
    """A bag of dry food: swollen in the middle, welded flat at both ends."""
    G = F @ wall((0, 0, h / 2), (0, 1, 0))
    for s in (1, -1):
        S.pad(G @ (Matrix.Identity(4) if s > 0 else spin(math.pi, 'Y')), w * .96, h * .80, .017, m, .012, round_=.020, puff=.35, seed=R.random() * 9, n=(22, 26))
    for s in (-1, 1):
        box(m, (w, .017, .0022), G @ move(0, s * h * .43, 0), .001)
        for k in range(3):
            box(m, (w * .98, .0016, .0032), G @ move(0, s * h * .43 - .005 + k * .005, 0), .0005)
    prism('sheet', cut(w * .56, h * .26, .006, 0, .004), .0165, .0182, G)
    prism('inked', cut(w * .40, h * .035, .001, 0, h * .045), .0180, .0186, G)
    prism('inked', cut(w * .26, h * .025, .001, 0, -h * .015), .0180, .0186, G)


def steam(F):
    """Three thin threads over what is hot: they rise, turn and end in nothing."""
    for i in range(3):
        G = []
        for k in range(26):
            t = k / 25
            c = Vector((.010 * (i - 1) + .013 * t * math.sin(t * 7 + i * 2.1), .009 * math.cos(t * 6 + i), t * (.10 + .02 * i)))
            r = .0034 * math.sin(math.pi * min(1, t * 1.02)) ** .8 + .0002
            G.append([(c.x + r * math.cos(a), c.y + r * .5 * math.sin(a), c.z) for a in (q * math.tau / 10 for q in range(10))])
        loft('steam', G, F, smooth=True)


def plant(F):
    """An onion and a tomato in a cut bottle: the only green thing for a thousand kilometres."""
    turn = lambda G: [[(r * math.cos(i * math.tau / 48), r * math.sin(i * math.tau / 48), z) for i in range(48)] for r, z in G]
    loft('grey', turn(((.001, 0), (.050, 0), (.055, .005), (.0565, .03), (.0545, .036), (.0565, .042), (.060, .098), (.0625, .1005), (.0605, .103), (.0575, .100), (.056, .085))), F, smooth=True)
    V, Q = [], []
    for j in range(9):
        for i in range(36):
            r, a = .057 * j / 8, i * math.tau / 36
            V.append((r * math.cos(a), r * math.sin(a), .088 + .008 * noise.noise(Vector((r * 90 * math.cos(a), r * 90 * math.sin(a), 3)))))
    put('ore', V, [(j * 36 + i, j * 36 + (i + 1) % 36, (j + 1) * 36 + (i + 1) % 36, (j + 1) * 36 + i) for j in range(8) for i in range(36)], F, True)

    def leaf(G, L, w):
        V, n, k = [], 12, 6
        for j in range(n + 1):
            t = j / n
            half = w * math.sin(math.pi * t ** .75) ** .8 * (1 + .16 * math.sin(t * 34)) + .0004
            for i in range(-k, k + 1):
                u = i / k
                V.append((half * u, L * t, .22 * abs(half * u) - L * .55 * t * t + .0015 * math.cos(u * 6)))
        c = 2 * k + 1
        put('leaf', V, [(j * c + i, j * c + i + 1, (j + 1) * c + i + 1, (j + 1) * c + i) for j in range(n) for i in range(2 * k)], G, True)
    for i in range(10):
        a, h = i * 2.4, R.uniform(.15, .31)
        b = Vector((math.cos(a), math.sin(a), 0))
        lean = R.uniform(.03, .10)
        P = [Vector((0, 0, .085)), b * lean * .2 + Vector((0, 0, .09 + h * .5)), b * lean * .6 + Vector((0, 0, .09 + h)), b * lean * 1.3 + Vector((0, 0, .085 + h * 1.04))]
        hose('leaf', P, .0038 if i % 2 else .0028, F, 10, 10)
        if i % 2:
            for k in range(6):
                t = .35 + k * .13
                c = P[0].lerp(P[1], min(1, t * 2)) if t < .5 else P[1].lerp(P[2], min(1, t * 2 - 1))
                leaf(F @ Matrix.Translation(c) @ spin(a + k * 2.4) @ spin(.55 - k * .06, 'X'), .075 - k * .006, .022 - k * .002)
    for x, y, z in ((.05, .02, .24), (-.04, .04, .19), (.02, -.05, .28)):
        v, q = men.ball((x, y, z), (.015, .015, .0135), n=28, m=18)
        put('rust', v, q, F, True)
        leaf(F @ move(x, y, z + .0135), .012, .004)


def blanket(F, z):
    """Thrown over the bed and not made: a sheet of cloth let fall on the mattress, on the pillow's edge and on what lies under it."""
    I = Matrix.Identity(4)
    if not body.FILE[0]:
        cloth('quilt', F @ move(.22, .62, z + .005), 1.36, .86, .055, 2.0, .16, 110, 80, .034)
        return
    def solid(x0, x1, y0, y1, z0, z1):
        V = [(x, y, q) for x in (x0, x1) for y in (y0, y1) for q in (z0, z1)]
        return V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    lump = lambda c, r: (lambda v, f: ([tuple(p) for p in v], f))(*men.ball(c, r, n=24, m=14))
    things = [solid(-1.09, 1.09, .16, 1.045, z - .16, z + .004), solid(-1.4, 1.4, -.1, .15, z - .3, z + .5), lump((.10, .52, z + .02), (.26, .13, .085)), lump((.55, .66, z + .01), (.22, .16, .070)), lump((-.86, .60, z + .05), (.22, .30, .085))]
    def fall():
        a, b = 1.62, 1.18
        n, m = 118, 86
        V = []
        for j in range(m + 1):
            for i in range(n + 1):
                x, y = (i / n - .5) * a, (j / m - .5) * b
                fold = max(0, y - .30)
                V.append((x * .98 - y * .10 + .20, .78 + y * .92 - fold * 1.7 + x * .05, z + .16 + .05 * math.sin(x * 5 + y * 3) + (fold * .5 if fold else 0) + .02 * noise.noise(Vector((x * 3, y * 3, 1)))))
        f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]
        return body.fall(V, f, things, 78)
    v, f = body.memory('blanket', fall)
    v, n, f = body.finish(v, f, 1, .007)
    put('quilt', v, f, F, True, own=.5)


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
        body.loose_glove(F @ move(x, 1.095, 1.735) @ spin(.12 * (1 if x > 0 else -1), 'Y') @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))), left=x < 0)
        prism('ochre', cut(.022, .050, .006), -.012, .012, F @ wall((x, 1.075, 1.805), (0, 1, 0)))
    tube('steel', (-.40, 1.075, 1.815), (.40, 1.075, 1.815), .010, F, 10)
    K.mark('way_out', F @ wall((0, 1.045, 1.52), (0, 1, 0)), .34)
    K.mark('belt', F @ wall((-.70, 1.071, 1.91), (0, 1, 0)), .24)
    stage(2)
    B = F @ wall((-.34, .125, 2.40), (0, 1, 0))
    shell(B, cut(.34, .22, .04), .10, 'white', .010)
    K.mark('mask', B @ move(0, .0, .100), .27)
    tube('ochre', (-.10, -.13, .09), (.10, -.13, .09), .010, B, 10)
    stage(4)
    S.pad(F @ move(0, .605, z), 2.16, .80, .105, 'sheet', .070, channels=(-.2, 0, .2), across=(-.80, -.48, -.16, .16, .48, .80), round_=.045, puff=.06, piping='slate')
    pillow('sheet', F @ move(-.86, .60, z + .165) @ spin(.08), .40, .60, .15)
    blanket(F, z + .10)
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
    n, k = 260, 40
    for j in range(k + 1):
        for i in range(n + 1):
            u = i / n
            x = .70 + u * .36 * (1 + .25 * j / k)
            f = j / k
            V.append((x + .012 * math.sin(f * 5 + u * 3), 1.13 + (.020 + .020 * f) * math.sin(u * 46 + .6 * math.sin(f * 3)), 2.92 - f * 1.02 - .01 * math.sin(u * 46)))
    for j in range(k):
        Q += [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for i in range(n)]
    put('curtain', V, Q, F, True, own=.5)
    for i in range(9):
        tube('steel', (.70 + (i + .5) * .040 - .003, 1.13, 2.922), (.70 + (i + .5) * .040 + .003, 1.13, 2.922), .0165, F, 32)


def galley(F, skip=()):
    """Along the left side, over the wheel: water, heat, a shelf with a rail. Everything is held by something, the road is bad."""
    stage(3)
    y0, y1, z = 1.66, 3.24, 2.02
    # The top is one pressed sheet: a lip at its edge, a well for the sink.
    slab('metal', -1.24, -.655, y0, 2.235, z - .030, z, F, .008)
    slab('metal', -1.24, -.655, 2.605, y1, z - .030, z, F, .008)
    slab('metal', -1.24, -1.130, 2.23, 2.61, z - .030, z, F, .006)
    slab('metal', -.735, -.655, 2.23, 2.61, z - .030, z, F, .006)
    hose('metal', [(-.652, y0, z - .004), (-.652, 2.0, z - .004), (-.652, 2.8, z - .004), (-.652, y1, z - .004)], .014, F, 18, 4)
    W = F @ move(-.9325, 2.42, z)
    P = cut(.395, .375, .05)
    rim('steel', P, .018, -.004, .004, W, .06, .05)
    I = K.inset(K.ccw(P)[0], .018)
    bowl_ = [K.fillet(I, .05, 6)] + [K.fillet(I, .05, 6, d) for d in (.004, .010, .022, .045)]
    q = [[(x, y, h) for x, y in g] for g, h in zip(bowl_, (.0, -.06, -.115, -.135, -.140))]
    c = [(x * .16, y * .16, -.146) for x, y, _ in q[-1]]
    n = len(c)
    V = [v for g in q + [c] for v in g]
    put('steel', V, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(q)) for i in range(n)], W, True)
    tube('dark', (0, 0, -.150), (0, 0, -.1435), .027, W)
    for i in range(6):
        tube('black', (.014 * math.cos(i), .014 * math.sin(i), -.145), (.014 * math.cos(i), .014 * math.sin(i), -.1428), .0035, W)
    for i, (m, w) in enumerate((('white', .50), ('ochre', .50), ('white', .50))):
        G = F @ wall((-.672, y0 + .27 + i * .525, 1.60), (1, 0, 0))
        prism('dark', cut(.515, .76, .06), -.05, -.002, G)
        shell(G, cut(w, .74, .07), .030, m, .014)
        rim('slate', cut(.20, .048, .016, 0, .285), .010, .022, .040, G)
        slab('black', -.090, .090, .266, .304, .026, .0312, G, .002)
        fit.latch(G @ move(.185, .285, .031), .012)
        if i == 1:
            S.louvre(G @ move(0, -.04, .040), .34, .34, 7, 'slate', 'dark', .012)
        else:
            shell(G @ move(0, -.07, .028), cut(.36, .44, .05), .010, m, .008)
    # The heater: a door with a pane, behind it the pot shines; a handle that stays cool, two knobs.
    B = F @ move(-1.0, 2.955, z)
    prism('slate', cut(.42, .50, .05), .012, .335, B, r=.022)
    for x in (-.16, .16):
        for y in (-.19, .19):
            tube('rubber', (x, y, 0), (x, y, .016), .018, B)
    G = F @ wall((-.788, 2.955, z + .172), (1, 0, 0))
    rim('dark', cut(.34, .235, .035, -.040, 0), .026, -.010, .016, G)
    prism('black', cut(.30, .195, .02, -.040, 0), -.012, -.004, G)
    prism('ember', cut(.24, .135, .03, -.040, -.004), -.005, -.0025, G)
    for k in range(5):
        tube('steel', (-.150 + k * .055, -.075, .000), (-.150 + k * .055, .075, .000), .0018, G)
    put('pane', [(x - .040, y, .008) for x, y in K.fillet(K.ccw(cut(.29, .185, .02))[0], .02, 4)], [tuple(range(len(K.fillet(K.ccw(cut(.29, .185, .02))[0], .02, 4))))], G, True)
    hose('steel', [(-.175, .098, .014), (-.175, .100, .046), (.095, .100, .046), (.095, .098, .014)], .0065, G, 14, 8)
    K.display('heat', G @ move(.176, .066, .004), .074, 1.6, .005)
    for k in (0, 1):
        o = G @ move(.176, -.010 - k * .062, .0)
        tube('dark', (0, 0, -.004), (0, 0, .006), .027, o)
        tube('ochre' if k else 'white', (0, 0, .004), (0, 0, .024), .020, o, 40, .017)
        box('dark', (.004, .016, .003), o @ move(0, .006, .0245), .001)
    S.louvre(B @ move(0, .02, .336), .24, .16, 5, 'dark', 'dark', .010)
    # The tap: a foot, a neck in one bend, a lever.
    o = F @ move(-1.130, 2.42, z)
    tube('steel', (0, 0, 0), (0, 0, .018), .031, o)
    tube('steel', (0, 0, .015), (0, 0, .070), .0195, o, 40, .0165)
    hose('steel', [(0, 0, .06), (0, 0, .17), (.030, 0, .235), (.095, 0, .250), (.150, 0, .215), (.160, 0, .175)], .0115, o, 24, 14)
    tube('dark', (.160, 0, .162), (.160, 0, .178), .0135, o)
    hose('ochre', [(0, .018, .052), (.004, .040, .062), (.010, .075, .080)], .0065, o)
    K.mark('drink', F @ wall((-1.122, 2.63, z + .10), (1, 0, .2)), .075)
    if 'top' not in skip:
        lightbar(F @ wall((-1.015, 2.40, 2.60), (.80, 0, -.60), (.60, 0, .80)), 1.30, .026, 'inside', .010)
    K.LIGHTS.append(('AREA', F @ move(-.86, 2.35, 2.72) @ spin(-.25, 'Y'), 11, (1, .78, .52), .5))
    # A shelf on the slope, a rail before it.
    slab('metal', -.92, -.70, 1.50, 2.42, 2.70, 2.718, F, .005)
    hose('steel', [(-.702, 1.50, 2.718), (-.700, 1.505, 2.775), (-.700, 1.70, 2.782), (-.700, 2.22, 2.782), (-.700, 2.415, 2.775), (-.702, 2.42, 2.718)], .0065, F, 14, 8)
    for y in (1.60, 2.32):
        prism('slate', [(-.90, 2.70), (-.72, 2.70), (-.90, 2.60)], -y - .006, -y + .006, F @ XZ)
    stage(4)
    for i in range(6):
        pouch(F @ move(-.80, 1.60 + i * .115, 2.72) @ spin(math.pi / 2) @ spin(R.uniform(-.1, .1), 'Y'), ('ochre', 'army', 'rust', 'ochre', 'grey', 'white')[i], .10, .15)
    tube('steel', (-.72, 1.62, 2.655), (-.72, 2.12, 2.655), .006, F)
    for y in (1.64, 2.10):
        tube('steel', (-.72, y, 2.655), (-.72, y, 2.705), .005, F)
    for i in range(3):       # mugs on hooks
        hose('steel', [(-.72, 1.70 + i * .16, 2.655), (-.727, 1.70 + i * .16, 2.632), (-.742, 1.70 + i * .16, 2.640)], .003, F, 10, 8)
        G = F @ move(-.72 - .045, 1.70 + i * .16, 2.575) @ spin(R.uniform(-.25, .25)) @ spin(math.pi / 2 + .15, 'Y')
        mug(G, ('enamel', 'rust', 'army')[i], False)
    plant(F @ move(-1.06, 1.92, z))
    slab('board', -.90, -.70, 2.02, 2.20, z + .001, z + .017, F, .006)       # a board, a knife on it
    slab('steel', -.86, -.74, 2.075, 2.098, z + .017, z + .0195, F, .001)
    slab('dark', -.745, -.665, 2.074, 2.099, z + .016, z + .030, F, .006)
    cloth('sheet', F @ wall((-.622, 2.62, 1.80), (1, 0, 0)), .20, .34, .010, 7.0, n=60, k=80, crease=.009)
    tube('steel', (-1.02, 2.18, z), (-1.02, 2.18, z + .15), .040, F, 40, .036)
    tube('ochre', (-1.02, 2.18, z + .15), (-1.02, 2.18, z + .185), .030, F, 40, .027)
    for y_ in (1.80, 2.86):
        fit.latches(F @ wall((-.640, y_, 1.60), (1, 0, 0)), .44, .70, .0, .045, .011)


def washroom(F, skip=()):
    """The box over the right wheel: one sits on its arch. The door shut, it is a shower; the water goes round."""
    stage(2)
    P = [(.0, FLOOR), (.66, FLOOR), (.70, 1.73), (1.16, 1.88), (1.22, 2.10), (.67, 3.10), (.0, 3.10)]
    if 'top' in skip:
        P = [(.0, FLOOR), (.66, FLOOR), (.70, 1.73), (1.16, 1.88), (1.19, 2.0), (.86, 2.06), (.86, 2.68), (.0, 2.68)]
    across('metal', P, 2.44, 2.49, F)
    z1 = 3.10 if 'top' not in skip else 2.30
    if 'right' not in skip:       # the side that looks into the room: pressed panels, a duct for the lines, a grille
        o = F @ wall((0, 2.438, 0), (0, -1, 0))
        shell(o, [(.075, 2.02), (1.155, 2.10), (1.03, 2.36), (.965, 2.50), (.86, 2.72), (.075, 2.72)], .018, 'metal', .010)
        shell(o, [(.075, 2.75), (.85, 2.75), (.70, 3.04), (.075, 3.04)], .018, 'metal', .010)
        shell(o, [(.075, 1.25), (.62, 1.25), (.65, 1.68), (1.10, 1.86), (1.13, 2.00), (.075, 1.985)], .018, 'slate', .010)
        for x, z in ((.115, 2.07), (.115, 2.67), (.83, 2.67), (1.09, 2.14), (.115, 2.80), (.115, 2.99), (.68, 2.99), (.80, 2.80), (.115, 1.30), (.115, 1.93), (.58, 1.30)):
            fit.latch(o @ move(x, z, .0185), .0085)
        S.louvre(o @ move(.40, 2.895, .024), .40, .17, 5, 'slate', 'dark', .010)
        S.wiring(F, [(.040, 2.425, 1.24), (.040, 2.425, 1.9), (.040, 2.425, 2.6), (.040, 2.425, 3.06)], ('hv', 'rubber', 'cable', 'rubber'), .0055, .0125, (1, 0, 0), 5)
        rim('ochre', cut(.05, 1.86, .012, 0, 2.12), .010, .0, .030, F @ wall((0, 2.425, 0), (0, -1, 0)))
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
    prism('board', K.inset(P, .010), z - .035, z - .001, F, r=.003)
    rim('slate', K.inset(P, -.016), .026, z - .046, z + .006, F, .05, .045)
    for y_ in (1.50, 2.20):       # brackets under the board, a seam where it folds
        prism('slate', [(.72, z - .046), (1.16, z - .046), (1.16, z - .20), (1.08, z - .20)], -y_ - .010, -y_ + .010, F @ XZ, r=.004)
    slab('dark', .705, .712, 1.35, 2.35, z - .0012, z + .0004, F, 0)
    fit.hinge(F @ move(.708, 1.40, z), .06)
    fit.hinge(F @ move(.708, 2.30, z), .06)
    tube('slate', (.70, 1.84, 1.70), (.46, 1.84, 1.90), .022, F, 10)
    x, y = SEAT
    tube('slate', (.40, y, FLOOR + .10), (x + .04, y, FLOOR + .16), .035, F, 10)
    tube('slate', (.40, y, FLOOR), (.40, y, FLOOR + .13), .055, F, 10)
    tube('slate', (x, y, FLOOR + .13), (x, y, FLOOR + .42), .032, F, 12)
    tube('dark', (x, y, FLOOR + .40), (x, y, FLOOR + .425), .150, F, 56)
    S.pad(F @ move(x, y, FLOOR + .422), .38, .39, .060, 'padding2', .13, channels=(-.07, .07), round_=.035, puff=.05, piping='dark')
    for y_, what in ((2.10, 'window'), (1.82, 'voice'), (1.50, 'pull')):      # under the window: what is the pressure, the voice of the bridge, the shutter by hand
        G = F @ wall((1.150, y_, 1.985), (-.965, 0, .263))
        if what == 'window':
            K.display('window', G, .27, 1.5, .010)
        elif what == 'voice':
            fit.grille(G, .16, .10, 4)
            tube('ochre', (.115, .0, .0), (.115, .0, .016), .014, G, 12)
        else:
            K.mark('pull', G @ move(-.012, .0, .0), .17)
            fit.lever(G @ move(.12, -.03, .0), .12, 'ochre')
    stage(4)
    on = F @ move(0, 0, z)
    bowl(on @ move(.62, 2.10, 0))
    tube('steel', (.60, 2.165, .066), (.50, 2.235, .012), .0045, on, 8)
    o = on @ move(.60, 1.50, 0)                 # a flask, its cap beside it
    K.loft('army', [[(r * math.cos(i * math.tau / 48), r * math.sin(i * math.tau / 48), h) for i in range(48)] for r, h in ((.001, .0), (.034, .0), (.0375, .004), (.0375, .150), (.036, .160), (.028, .172), (.024, .178), (.024, .196), (.020, .197), (.019, .150))], o, smooth=True)
    for h in (.018, .140):
        tube('steel', (0, 0, h), (0, 0, h + .006), .0382, o, 48)
    tube('army', (.075, .035, 0), (.075, .035, .032), .0275, on @ move(.60, 1.50, 0), 40)
    # The glove he mends: the ring off, a new seal beside it, tape, a small lamp.
    if body.FILE[0]:
        body.loose_glove(on @ move(.93, 1.60, .032) @ spin(.75))
    else:
        G = on @ move(.98, 1.56, .03) @ spin(.5)
        box('rubber', (.095, .11, .045), G, .018)
        tube('ochre', (0, -.055, 0), (0, -.10, 0), .046, G, 20)
    for q, (x_, y_) in enumerate(((.80, 1.50), (.86, 1.44))):
        ring = [(.045 * math.cos(i * math.tau / 24), .045 * math.sin(i * math.tau / 24), .006) for i in range(25)]
        hose('cable' if q else 'black', ring, .0045, on @ move(x_, y_, 0), 16, 4)
    tube('steel', (1.09, 1.42, .0), (1.09, 1.42, .025), .040, on, 24)
    # On the floor: his boots of the road, a crate of food that does not fit anywhere, a strap.
    for x_, a in ((-.30, .15), (-.18, -.05)):
        G = F @ move(x_, 1.32, FLOOR) @ spin(a + 2.8)
        body.empty_boot(G)
    G = F @ move(.46, 1.62, FLOOR) @ spin(.06)
    shell(G, cut(.34, .44, .05), .25, 'army', .014)
    rim('slate', cut(.352, .452, .054), .012, .205, .222, G, .03, .025)
    for x_ in (-.10, .10):
        S.ribbon('dark', [(x_, -.229, .02), (x_, -.229, .24), (x_, -.20, .262), (x_, .20, .262), (x_, .229, .24), (x_, .229, .02)], .036, .003, G)
        S.buckle(G @ move(x_, .06, .264) @ Matrix.Scale(.55, 4))
    S.louvre(G @ move(0, 0, .262), .10, .22, 4, 'slate', 'dark', .006)
    # Seals of the runs, one for each: this is their calendar.
    W = F @ wall((.47, 2.412, 2.42), (0, -1, 0))
    prism('dark', cut(.66, .46, .06), -.008, .008, W)
    rim('slate', cut(.70, .50, .07), .022, -.010, .014, W)
    for j in range(4):
        tube('steel', (-.29, .17 - j * .105, .016), (.29, .17 - j * .105, .016), .003, W, 6)
        for i in range(11):
            if j == 3 and i > 3:
                break
            G = W @ move(-.27 + i * .054, .140 - j * .105, .018) @ spin(R.uniform(-.12, .12))
            prism(R.choice(('ochre', 'rust', 'white', 'army', 'grey', 'ochre')), cut(.036, .060, .010), 0, .0052, G, r=.0016)
            rim('steel', K.fillet(cut(.012, .012, .003, 0, .021), .004, 4), .0022, .004, .0064, G)
            hose('steel', [(0, .021, .006), (0, .033, .009), (0, .041, .002), (0, .034, -.004), (0, .022, -.001)], .0011, G, 8, 6)
            slab('inked', -.010, .010, -.010, -.0075, .0050, .0056, G, 0)
            slab('inked', -.010, .005, -.017, -.0150, .0050, .0056, G, 0)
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
    L_ = lambda *P: men.limb([(Vector(p), r) for p, r in P], 28)      # a fox that sits, its tail round its feet
    v, _, q = men.melt([L_(((0, -.010, .040), .024), ((0, -.004, .066), .022), ((0, .006, .092), .014)), L_(((0, .008, .098), .0165), ((0, .030, .094), .009), ((0, .044, .091), .0035)),
                        L_(((.011, .004, .108), .006), ((.013, .002, .126), .0018)), L_(((-.011, .004, .108), .006), ((-.013, .002, .126), .0018)), L_(((.009, .018, .075), .008), ((.009, .022, .036), .006)), L_(((-.009, .018, .075), .008), ((-.009, .022, .036), .006)),
                        L_(((-.010, -.026, .038), .008), ((-.034, -.010, .037), .010), ((-.030, .018, .038), .009), ((-.008, .034, .037), .004))], .0016, 6)
    put('glassy', v, q, S @ spin(-2.2), True)
    helm = F @ move(-.90, 1.50, 2.055) @ spin(-1.9)      # his helmet, within reach
    men.helmet(helm, 'ochre', 'slate')
    stage(3)
    if 'top' in skip:
        return
    # Ducts under the ceiling, one long lamp.
    for x, r in ((.50, .050), (.38, .032)):
        hose('metal', [(x, .20, 3.02), (x, 1.2, 3.02), (x, 2.3, 3.02), (x, 3.30, 3.02)], r, F, 12)
        for y in (.7, 1.7, 2.7):
            tube('slate', (x, y - .016, 3.02), (x, y + .016, 3.02), r + .007, F, 12)
            box('slate', (.030, .032, .020), F @ move(x, y, 3.02 + r + .012), .005)
            tube('steel', (x + r + .004, y, 3.02), (x + r + .020, y, 3.02), .005, F, 6)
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
