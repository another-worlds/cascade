"""The front of the train: a body bent in two ways, glass that goes round the corner, a roof that is only a roof. Both heads wear it: the ore train and the long one.

The frame is the train's: y ahead, x to the right hand, z up. dy moves it along the head. On the body w > 0 is the left side (the right hand of who looks at its face).
"""
import math

from mathutils import Matrix, Vector

import fittings as fit
import parts as K
import soft as S
from soft import louvre
from parts import box, cut, hose, lightbar, move, prism, put, rim, shell, slab, spin, text, tube

V3 = Vector
SIDE_X, DEEP = 1.12, .20
OUTLINE = [(3.40, 1.50), (3.70, 1.08), (5.45, 1.08), (6.11, 1.52), (6.33, 2.06), (6.01, 3.06), (5.47, 3.36), (3.74, 3.36), (3.40, 3.02)]
FLOOR = 1.20


def pod(dy=0.0):
    return S.Pod([(y + dy, z) for y, z in OUTLINE], .70, SIDE_X, DEEP, .30, .024)


def wall(o, n, v=(0, 0, 1)):
    n, v = V3(n).normalized(), V3(v)
    v = (v - n * v.dot(n)).normalized()
    u = v.cross(n)
    return Matrix(((u.x, v.x, n.x, o[0]), (u.y, v.y, n.y, o[1]), (u.z, v.z, n.z, o[2]), (0, 0, 0, 1)))


def flank(B):
    """The outline of the flat side, as the bent body leaves it: points (y, z)."""
    return [tuple(c - n * DEEP) for c, n in zip(B.C, B.N)]


def shellwork(F, dy=0.0, name='ОБОЗ', main='white', second='slate', third='ochre', stage=lambda i: None, sides=(1, -1), top=True):
    """The body without its doors. sides: which flat sides are closed; top: the roof is on."""
    stage(3)
    B = pod(dy)
    u = lambda y, z: B.u(y + dy, z)
    a, b, c, d, e, f, g = u(3.72, 1.09), u(5.45, 1.08), u(6.11, 1.52), u(6.33, 2.06), u(6.01, 3.06), u(5.47, 3.36), u(3.80, 3.36)
    W = B.W
    quad = lambda w0, w1, u0, u1: [(w0, u0), (w1, u0), (w1, u1), (w0, u1)]
    # A dark skin under everything that is not glass.
    S.bent(B, F, quad(-W + .01, W - .01, a, d + .05), 'dark', .012, .006, .05, -.034, under=None)
    # The belly: two skids, plates between them.
    for w0, w1 in ((-.60, -.03), (.03, .60)):
        for u0, u1 in ((a + .05, (a + b) / 2 - .015), ((a + b) / 2 + .015, b - .05)):
            S.bent(B, F, quad(w0, w1, u0, u1), 'dark', .022, .010, .05)
    for s in (-1, 1):
        S.bent(B, F, quad(*sorted((s * .66, s * (W - .03))), a + .05, b - .06), second, .026, .012, .07)
        S.bent(B, F, quad(*sorted((s * .655, s * .735)), a + .12, b + .10), 'slate', .060, .020, .036)
    # The chin.
    S.bent(B, F, quad(-.60, .60, b + .03, c - .035), main, .040, .016, .085)
    for s in (-1, 1):
        S.bent(B, F, quad(*sorted((s * .635, s * (W - .03))), b + .0, c - .035), second, .034, .014, .08)
        G = B.frame(s * .46, b + .20, .040) @ Matrix.Translation(V3((0, 0, 0)))
        for q in (-.042, .042):
            for r in (-.030, .030):
                tube('steel', (q, r, 0), (q, r, .007), .006, F @ G, 6)
        fit.lug(F @ G, .050)
    G = F @ B.frame(.0, (b + c) / 2 + .03, .0455)
    text(name, .092, 'inked', G)
    S.bent(B, F, quad(-.42, .42, b + .085, b + .115), 'dark', .046, .003, .012, under=None)
    # The nose: a dark tray round both corners; the eye in its housing on one side, three bars of light on the other.
    S.bent(B, F, quad(-W + .035, W - .035, c + .020, d - .030), 'dark', .022, .010, .08)
    for i in range(3 if 1 in sides else 0):
        u0 = c + .085 + i * .135
        P = quad(-W + .09 + i * .035, -.10, u0, u0 + .088)
        S.bent_rim(B, F, P, .014, 'slate', .010, .046, .030, .020)
        S.bent(B, F, [(P[0][0] + .012, u0 + .012), (P[1][0] - .012, u0 + .012), (P[1][0] - .012, u0 + .076), (P[0][0] + .012, u0 + .076)], 'black', .018, .002, .02, under=None)
        n = 7
        for k in range(n):               # each bar is seven lamps, each with a lens
            w0 = P[0][0] + .030 + (P[1][0] - P[0][0] - .060) * k / n
            w1 = P[0][0] + .030 + (P[1][0] - P[0][0] - .060) * (k + .86) / n
            S.bent(B, F, quad(w0, w1, u0 + .022, u0 + .066), 'slat', .027, .004, .010, under=None, inner=(.3, .7))
    S.bent_rim(B, F, quad(.12, .66, c + .070, d - .075), .050, third, .010, .064, .11, .085)
    S.bent(B, F, quad(.16, .62, c + .11, d - .115), 'dark', .032, .006, .08, under=None)
    G = F @ B.frame(.39, (c + d) / 2 - .002, .030)
    tube('slate', (0, 0, 0), (0, 0, .040), .142, G)
    tube('dark', (0, 0, .030), (0, 0, .062), .122, G, 40, .112)
    for i in range(8):
        t = i * math.tau / 8
        tube('steel', (.128 * math.cos(t), .128 * math.sin(t), .036), (.128 * math.cos(t), .128 * math.sin(t), .046), .0065, G, 6)
    ring = lambda r, z: [(r * math.cos(i * math.tau / 56), r * math.sin(i * math.tau / 56), z) for i in range(56)]
    K.loft('visor', [ring(.108, .058), ring(.100, .066), ring(.070, .078), ring(.036, .084), ring(.001, .086)], G, smooth=True)
    for r in (.086, .060):
        hose('steel', ring(r, .060) + [ring(r, .060)[0]], .0022, G, 8, 1)
    for s in (-1, 1):       # small lamps low at the corners: they show the ground beside the wheels
        G = F @ B.frame(s * (W - .13), c - .13, .034)
        rim('slate', cut(.10, .16, .03), .012, 0, .016, G)
        prism('warm', cut(.070, .130, .02), .002, .008, G)
    # The glass: one frame round it, two slim posts, a bar where the roof begins to bend; rubber round each pane.
    lo, hi = d + .015, f + .02
    S.bent_rim(B, F, quad(-W + .012, W - .012, lo, hi), .062, second, -.030, .034, .16, .12)
    post, bar = .86, e + .0
    for s in (-1, 1):
        S.bent(B, F, quad(s * post - .026, s * post + .026, lo + .03, hi - .03), second, .026, .010, .012, -.004, under=None, inner=(.4, .8))
        S.bent(B, F, quad(s * post - .016, s * post + .016, lo + .03, hi - .03), 'dark', .012, .004, .008, -.046, under=None, inner=(.4, .8))
    S.bent(B, F, quad(-W + .05, W - .05, bar - .024, bar + .024), second, .024, .010, .012, -.004, under=None, inner=(.4, .8))
    for w0, w1 in ((-W + .070, -post - .026), (-post + .026, post - .026), (post + .026, W - .070)):
        for u0, u1 in ((lo + .058, bar - .024), (bar + .024, hi - .058)):
            S.bent_rim(B, F, quad(w0, w1, u0, u1), .014, 'rubber', -.012, .008, .045, .035)
            S.bent_glass(B, F, quad(w0, w1, u0, u1), .0, .045, d=.006)
    # Inside under the glass: a padded lining in three fields, a seam between them.
    for w0, w1 in ((-W + .07, -.47), (-.45, .45), (.47, W - .07)):
        S.bent_glass(B, F, quad(w0, w1, c + .22, d + .035), -.058, .04, m='padding2')
    for w in (-.46, .46):
        S.bent(B, F, quad(w - .010, w + .010, c + .22, d + .03), 'dark', .010, .003, .004, -.066, under=None)
    # The roof.
    if top:
        S.bent(B, F, quad(-W + .01, W - .01, f, g + .32), 'dark', .012, .006, .05, -.034, under=None)
        S.bent(B, F, quad(-.33, .33, f + .115, g + .02), second, .034, .014, .08)
        for s in (-1, 1):
            S.bent(B, F, quad(*sorted((s * .365, s * (W - .03))), f + .115, (f + g) / 2 - .015), main, .040, .016, .10)
            S.bent(B, F, quad(*sorted((s * .365, s * (W - .03))), (f + g) / 2 + .015, g + .02), main if s > 0 else second, .040, .016, .10)
            S.bent(B, F, quad(*sorted((s * .06, s * (W - .05))), g + .05, g + .30), 'dark', .024, .010, .06)
            # The high lamps lie in the edge of the roof: nothing hangs over the glass.
            P = quad(*sorted((s * .16, s * (W - .16))), f + .034, f + .096)
            S.bent_rim(B, F, P, .012, second, .0, .034, .028, .018)
            S.bent(B, F, [(x * 1.0 + (.014 if x < (P[0][0] + P[1][0]) / 2 else -.014), y + (.014 if y < f + .06 else -.014)) for x, y in P], 'slat', .020, .004, .014, under=None)
            hose(third, [tuple(F @ B.at(s * .80, f + .30, .036)), tuple(F @ B.at(s * .80, f + .33, .095)), tuple(F @ B.at(s * .80, g - .34, .095)), tuple(F @ B.at(s * .80, g - .31, .036))], .014, None, 12, 8)
            for q in (f + .30, g - .31):
                tube('slate', tuple(F @ B.at(s * .80, q, .034)), tuple(F @ B.at(s * .80, q, .048)), .028)
        G = F @ B.frame(0, (f + g) / 2 - .10, .034)      # the hatch
        rim(second, cut(.56, .62, .10), .040, 0, .030, G)
        shell(G @ move(0, 0, .012), cut(.47, .53, .08), .026, third, .012)
        fit.rail(G @ move(0, -.14, .040), .22, .045, .010, 'steel')
        for s in (-1, 1):
            fit.hinge(G @ move(s * .15, .285, .024) @ spin(math.pi / 2), .09)
        S.bent_glass(B, F, quad(-W + .05, W - .05, f + .03, g + .25), -.085, .05, m='padding')
        for q in (.30, .62):
            S.bent(B, F, quad(-W + .06, W - .06, f + (g - f) * q - .020, f + (g - f) * q + .020), 'slate', .012, .004, .010, -.104, under=None, inner=(.5, .9))
    # The flat sides: a window that goes up to the bent glass, a painted sheet under it.
    O = flank(B)
    y0 = 4.97 + dy
    solid_ = sides
    for s in sides:
        G = F @ wall((s * SIDE_X, 0, 0), (s, 0, 0))
        m = lambda P: [(y * s, z) for y, z in P]
        up = [p for p in O if p[0] > y0 + .02 and p[1] > 1.985]
        up.sort(key=lambda p: math.atan2(p[1] - 2.45, p[0] - y0))
        win = [(y0, 1.985)] + [(max(p[0] for p in O if abs(p[1] - 1.985) < .06), 1.985)] + up + [(y0, max(p[1] for p in up))]
        rim(second, m(win), .050, -.040, .030, G, .05, .04)
        W2 = K.inset(K.ccw(m(win))[0], .046)
        rim('rubber', W2, .014, -.014, .010, G, .035, .028)
        put('pane', [(x, y, 0) for x, y in K.inset(W2, .006)], [tuple(range(len(W2)))], G, True)
        low = [p for p in O if p[0] > 4.76 + dy and p[1] < 1.93]
        low.sort(key=lambda p: math.atan2(p[1] - 1.93, p[0] - (4.76 + dy)))
        low = [p for i, p in enumerate(low) if i == 0 or math.dist(p, low[i - 1]) > .012]
        P = m([(4.76 + dy, 1.975), (4.76 + dy, low[0][1])] + [p for p in low if p[0] > 4.80 + dy] + [(low[-1][0] + .004, 1.975)])
        prism('dark', P, -.05, .002, G)
        Q = K.inset(K.ccw(P)[0], .030)
        shell(G, Q, .046, third, .018)
        I_ = F @ wall((s * (SIDE_X - .052), 0, 0), (-s, 0, 0))          # the same sheet from inside: cloth, a pocket
        q_ = [(-x, z) for x, z in Q]
        shell(I_, K.ccw(q_)[0], .026, 'padding2', .016)
        solid = m([(3.60 + dy, 1.60), (3.82 + dy, 1.27), (4.80 + dy, 1.27), (4.80 + dy, 1.95), (4.985 + dy, 1.98), (4.985 + dy, 3.16), (3.80 + dy, 3.16), (3.60 + dy, 2.92)])
        prism('dark', solid, -.06, .0, G)
        fit.eye(G @ move(4.87 * s + dy * s, 3.02, .02))
    return B


def bridge(F, dy=0.0, chairs=(-.52, .52), top=True, floor_from=3.42):
    """What stands before the two chairs."""
    y = lambda q: q + dy
    slab('dark', -1.0, 1.0, y(floor_from), y(5.62), 1.10, FLOOR, F, .02)
    for i in range(4):
        for x in (-.5, .5):
            shell(F @ move(x, y(4.10 + i * .42), FLOOR - .006), cut(.94, .40, .04), .016, 'rubber', .005)
            for k in range(8):
                slab('dark', x - .40, x + .40, y(4.10 + i * .42) - .160 + k * .044, y(4.10 + i * .42) - .146 + k * .044, FLOOR + .008, FLOOR + .015, F, .002)
    K.LIGHTS.append(('AREA', F @ move(-.2, y(5.0), 3.22), 24, (1, .82, .62), .6))
    K.LIGHTS.append(('POINT', F @ move(-.1, y(5.36), 2.06), 2.5, (.55, .80, 1), .12))
    for x in chairs:
        S.chair(F @ move(x, y(4.92), FLOOR))
    # The desk: a bent pad on top that takes the glare, a dark face, a lip for the wrists.
    sideways = spin(math.pi / 2, 'Z') @ spin(math.pi / 2, 'X')
    D = [(5.46, 1.22), (5.74, 1.22), (6.00, 1.58), (6.02, 1.80), (5.92, 1.92), (5.74, 1.90), (5.60, 1.72), (5.50, 1.66)]
    prism('dark', [(q + dy, z) for q, z in D], -.96, .96, F @ sideways, r=.05)
    prism('padding2', [(q + dy, z) for q, z in ((5.79, 1.905), (5.93, 1.915), (6.04, 1.80), (6.07, 1.86), (6.00, 1.965), (5.89, 1.998), (5.79, 1.990), (5.755, 1.955))], -.97, .97, F @ sideways, r=.03)
    hose('ochre', [(-.96, y(5.762), 1.930), (-.4, y(5.762), 1.930), (.4, y(5.762), 1.930), (.96, y(5.762), 1.930)], .0045, F)
    for x in (-.62, 0, .62):          # warm air for the glass
        louvre(F @ move(x, y(5.945), 1.990) @ spin(-.24, 'X'), .50, .056, 3, 'slate', 'dark', .012)
    prism('padding2', [(q + dy, z) for q, z in ((5.43, 1.63), (5.52, 1.63), (5.55, 1.68), (5.52, 1.715), (5.45, 1.705), (5.42, 1.67))], -.95, .95, F @ sideways, r=.02)
    face_ = lambda x, z=1.81, q=5.650: F @ wall((x, y(q), z), (-x * .10, -1, .78))
    for i, (x, w, h, n) in enumerate(((-.70, .30, .195, 'route'), (-.33, .30, .195, 'train'), (.03, .20, .20, 'life'), (.52, .40, .24, 'eyes'))):
        G = face_(x, 1.815 if n != 'eyes' else 1.825)
        rim('slate', cut(w + .050, h + .050, .035), .024, -.020, .016, G)
        prism('dark', cut(w + .030, h + .030, .022), -.022, -.004, G)
        K.display(n, G @ move(0, 0, .004), w, 1.8, .006)
        for k in range(5):
            shell(G @ move((k - 2) * w * .17, -h / 2 - .044, .004), cut(w * .13, .019, .004), .010, 'slate', .003)
        fit.latches(G, w + .040, h + .040, .015, .010, .0045)
    for x in (-.515, .26, .82):          # rows of switches between the screens, each under a guard
        G = face_(x, 1.80)
        rim('slate', cut(.062, .19, .012), .006, -.012, .006, G)
        for k in range(5):
            z = -.070 + k * .035
            tube('dark', (0, z, -.006), (0, z, .003), .0085, G)
            tube('steel', (0, z, .002), (.0, z + .006, .020), .0030, G, 12, .0042)
            for s in (-1, 1):
                hose('red_paint' if k == 4 else 'steel', [(s * .013, z - .010, .0), (s * .013, z - .008, .016), (s * .013, z + .008, .016), (s * .013, z + .010, .0)], .0016, G, 8, 4)
    for s in (-1, 1):
        louvre(F @ wall((s * .86, y(5.70), 1.66), (0, -1, .1)), .17, .080, 4, 'slate', 'dark', .03)
    # At each side a low desk along the wall: an arm lies on it, what the hand looks for is at its end.
    for s in (-1, 1):
        P = [(s * 1.055, 1.24), (s * .885, 1.30), (s * .845, 1.50), (s * .860, 1.585), (s * 1.055, 1.600)]
        G = F @ move(0, y(5.45), 0) @ spin(math.pi / 2, 'X')
        prism('slate', P[::s], .0, .74, G, r=.022)
        prism('padding2', [(s * 1.050, 1.590), (s * .858, 1.580), (s * .835, 1.592), (s * .845, 1.622), (s * 1.050, 1.632)][::s], .36, .72, G, r=.012)
        T_ = F @ move(s * .952, y(5.24), 1.594) @ spin(s * -.05, 'Y')
        rim('dark', cut(.165, .30, .022), .010, -.006, .008, T_)
        for k in range(2):
            for i in range(3):
                Q_ = T_ @ move(-.038 + k * .076, -.085 + i * .070, .004)
                shell(Q_, cut(.056, .050, .008), .010, 'grey' if (i + k) % 3 else 'ochre', .004)
                prism('warm' if (i + k) % 2 else 'cyan', cut(.026, .004, .001, 0, .012), .0105, .0118, Q_)
        o = T_ @ move(0, .118, .0)
        tube('dark', (0, 0, 0), (0, 0, .012), .027, o)
        tube('ochre' if s > 0 else 'slate', (0, 0, .010), (0, 0, .034), .021, o, 40, .018)
        louvre(F @ wall((s * .866, y(5.05), 1.42), (-s, 0, .18)), .34, .10, 4, 'slate', 'dark', .02)
    # The yoke.
    Q = F @ wall((chairs[0], y(5.40), 1.815), (0, -1, .50))
    tube('slate', (0, 0, -.30), (0, 0, -.02), .034, Q)
    for i in range(4):
        tube('rubber', (0, 0, -.22 + i * .030), (0, 0, -.20 + i * .030), .046 - i * .002, Q)
    shell(Q @ move(0, 0, -.014), cut(.150, .105, .030), .036, 'dark', .010)
    K.display('lock', Q @ move(0, .004, .026), .036, 1.1, .003)
    for s in (-1, 1):
        hose('slate', [(s * .06, -.01, .0), (s * .115, -.022, .004), (s * .160, -.012, .010), (s * .176, .030, .016)], .0145, Q, 18, 8)
        prof = ((.000, .0165), (.012, .0205), (.035, .0190), (.060, .0215), (.085, .0195), (.110, .0220), (.128, .0190), (.136, .010))
        K.loft('rubber', [[(s * (.176 + z * .10) + r * math.cos(i * math.tau / 30), .020 + z, .016 + z * .12 + r * 1.15 * math.sin(i * math.tau / 30)) for i in range(30)] for z, r in prof], Q, smooth=True, caps=True)
        tube('ochre', (s * .186, .125, .046), (s * .186, .125, .054), .0085, Q)
        tube('red_paint', (s * .200, .098, .042), (s * .200, .098, .050), .0060, Q)
    # Between the chairs: brake, thrust, the lamp over the road; a place for a cup.
    C = F @ move(sum(chairs) / 2, y(5.08), 0)
    slab('dark', -.130, .130, -.30, .34, FLOOR, 1.50, C, .035)
    shell(C @ move(0, .02, 1.50), cut(.25, .62, .05), .022, 'slate', .010)
    for k, m in enumerate(('red_paint', 'ochre', 'slate')):
        L = C @ move(-.072 + k * .072, .16, 1.522)
        rim('dark', cut(.034, .20, .012), .008, -.004, .006, L)
        slab('black', -.009, .009, -.085, .085, .0, .003, L, 0)
        t = (-.05, .03, .0)[k]
        tube('steel', (0, t, -.02), (0, t - .012, .095), .0065, L)
        box(m, (.044, .030, .052), L @ move(0, t - .014, .118), .011)
    rim('steel', K.fillet(cut(.092, .092, .02), .04, 8), .008, -.002, .006, C @ move(0, -.16, 1.522))
    tube('black', (0, -.16, 1.47), (0, -.16, 1.5225), .038, C)
    for x in chairs[:1]:       # two pedals
        for k in (-1, 1):
            G = F @ wall((x + k * .085, y(5.50), FLOOR + .10), (0, -1, .75))
            shell(G, cut(.080, .150, .014), .014, 'steel', .004)
            for i in range(5):
                slab('rubber', -.030, .030, -.055 + i * .026, -.043 + i * .026, .013, .020, G, .002)
            tube('steel', (0, .02, -.10), (0, .02, 0), .010, G)
    if top:        # over the heads: a strip of switches, a lamp
        O = F @ move(0, y(4.72), 3.225) @ spin(math.pi, 'X')
        shell(O, cut(.36, .62, .06), .030, 'slate', .012)
        for i in range(4):
            for k in range(3):
                G = O @ move(-.10 + k * .10, -.20 + i * .085, .031)
                rim('dark', cut(.060, .052, .008), .006, 0, .007, G)
                box('grey' if (i + k) % 4 else 'ochre', (.030, .024, .010), G @ move(0, .004, .005) @ spin(.22, 'X'), .003)
        lightbar(O @ move(0, .22, .030), .22, .050, 'inside', .008)
    # Lockers along the left wall behind the chair.
    for i in range(3):
        G = F @ wall((-.99, y(3.68 + i * .43), 2.82), (1, 0, 0))
        slab('dark', -.20, .20, -.215, .215, -.12, .0, G, .02)
        shell(G, cut(.39, .42, .06), .032, 'slate' if i != 1 else 'ochre', .014)
        rim('dark', cut(.12, .040, .012), .008, .024, .038, G @ move(0, -.13, 0))
        fit.latch(G @ move(.14, .15, .034), .012)
