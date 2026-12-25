"""The ore train «Обоз» for the drafts of the Moon, second form: everything hangs under a spine, the drums of ore and the cab alike.

A car stands in a frame F: y is where it goes, x its right hand, z up, 0 the ground. Metres. Dark bone, coloured shells, light
that is a plane. Stage 2 is what the war left (the bogies, the joints, the bays of the standard), stage 3 what «Перевал»
ordered (the head, the drums), stage 4 what the raids have added.
"""
import math
import random

from mathutils import Matrix, Vector, noise

import fittings as fit
import parts as K
import people as men
from parts import box, cut, guts, hose, lightbar, loft, move, prism, put, shell, slab, spin, text, tube, wrap

R = random.Random(23)
WHEEL, WIDE = .78, .60
AXLE = 2.35                        # a bogie from the middle of a car
STEP = 6.9                         # from car to car
HEAD = 7.9
FIRST = 3.25 + 2.2 + AXLE          # from the middle of the head to the middle of the first car
PLUG = (1.10, -AXLE - .74, 1.52)   # where the threads are joined: at the side, at the height of the hands
SIDE = spin(math.pi / 2, 'Z') @ spin(math.pi / 2, 'X')     # an outline in (y, z), pulled along x


def stage(i):
    K.STAGE[0] = i


def wall(o, n, v=(0, 0, 1)):
    n, v = Vector(n).normalized(), Vector(v)
    v = (v - n * v.dot(n)).normalized()
    u = v.cross(n)
    return Matrix(((u.x, v.x, n.x, o[0]), (u.y, v.y, n.y, o[1]), (u.z, v.z, n.z, o[2]), (0, 0, 0, 1)))


def drum(F, turn=0.0):
    """A wheel without air: a smooth barrel with fine cuts, a deep face, a motor under a cut cap. x goes out."""
    F = F @ spin(turn, 'X')
    n = 48

    def ring(x, r):
        return [tuple(F @ Vector((x, r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n)))) for i in range(n)]
    P = [(-.28, .46), (-.285, .62), (-.25, .690), (.25, .690), (.285, .62), (.28, .46)]
    loft('dark', [ring(x, r) for x, r in P], smooth=False)
    for i in range(18):       # hard shoes instead of rubber: each one gives a little on its own spring
        for x, q in ((-.150, 0), (.150, .5)):
            G = F @ spin((i + q) * math.tau / 18, 'X') @ move(x, 0, .755)
            box('slate', (.272, .236, .062), G, .030)
            box('dark', (.180, .100, .020), G @ move(0, 0, .030), .008)
            box('dark', (.05, .05, .10), G @ move(.10 if x > 0 else -.10, 0, -.06), .01)
    loft('dark', [ring(.30, .475), ring(.312, .455), ring(.250, .430), ring(.150, .400), ring(.150, .0001)])
    for i in range(6):
        G = F @ spin(i * math.tau / 6, 'X') @ move(.150, 0, .315) @ wall((0, 0, 0), (1, 0, 0))
        shell(G, cut(.190, .125, (.030, .030, .045, .045)), .060, 'slate' if i % 3 else 'ochre', .012)
    hexa_ = [(.205 * math.cos(i * math.tau / 6), .205 * math.sin(i * math.tau / 6)) for i in range(6)]
    G = F @ move(.150, 0, 0) @ wall((0, 0, 0), (1, 0, 0))
    shell(G, hexa_, .120, 'slate', .020)
    tube('dark', (0, 0, .11), (0, 0, .135), .085, G, 20)
    tube('steel', (0, 0, .13), (0, 0, .142), .040, G, 6)
    # Twelve bolts, a hair of white paint over each: while the hairs run on over the rim nothing has turned loose.
    for i in range(12):
        a = (i + .5) * math.tau / 12
        c, q = math.cos(a), math.sin(a)
        tube('steel', (.375 * c, .375 * q, -.004), (.375 * c, .375 * q, .024), .016, G, 6)
        box('lane', (.030, .007, .002), G @ move(.375 * c, .375 * q, .0252) @ spin(a), 0)
        box('lane', (.050, .007, .002), G @ move(.340 * c, .340 * q, .0012) @ spin(a), 0)
    if K.INK[0]:
        K.mark('wheel', G @ move(0, -.118, .122) @ spin(-turn, 'Z'), .10)


def bogie(F, y, main, second, turn=0.0, lean=0):
    """Two drums, the bone between them, the shells over them, the pylon that goes up to the spine (lean: to which side, 0 none)."""
    B = F @ move(0, y, 0)
    stage(2)
    prism('dark', [(-.52, .62), (-.34, .46), (.34, .46), (.52, .62), (.46, 1.16), (.26, 1.30), (-.26, 1.30), (-.46, 1.16)], -.76, .76, B @ SIDE)
    for s in (-1, 1):
        G = B @ move(s * 1.09, 0, WHEEL)
        drum(G @ (spin(math.pi) if s < 0 else Matrix.Identity(4)), turn + .4 * s)
        tube('slate', (s * .60, 0, WHEEL), (s * .80, 0, WHEEL), .20, B, 8)
        tube('brass', (s * .66, .26, .82), (s * .70, .40, 1.34), .050, B, 14)
        tube('steel', (s * .64, .22, .66), (s * .66, .27, .86), .032, B, 12)
        for q in (-1, 1):       # the arms that carry the wheel, the orange line that feeds its motor
            prism('slate', [(.20, -.05), (.74, -.03), (.78, .02), (.74, .05), (.20, .06)], -.030, .030, B @ move(0, q * .30, .74) @ (Matrix.Identity(4) if s > 0 else spin(math.pi)) @ spin(math.pi / 2, 'X'))
        hose('hv', [(s * .30, -.40, 1.18), (s * .56, -.46, 1.12), (s * .74, -.34, .98), (s * .82, -.12, .86)], .022, B)
        tube('steel', (s * .56, -.50, 1.10), (s * .56, -.42, 1.14), .030, B, 8)
        J = B @ move(s * .66, .0, .44)      # where the jack stands
        box('slate', (.20, .26, .05), J, .012)
        tube('steel', (0, 0, -.05), (0, 0, -.02), .055, J, 6)
        stage(3 if main != 'army' else 4)
        # The shell over the drum: five planes, a second step on its top.
        a, b = Vector((s * .80, y, WHEEL)), Vector((s * 1.40, y, WHEEL))
        wrap('dark', a, b, (0, 0, 1), .815, .815, (1.42, 1.42), 6, .02, .98, .012, F)
        wrap(main, a, b, (0, 0, 1), .835, .835, (1.32, 1.32), 5, .05, .95, .050, F)
        wrap(second, a, b, (0, 0, 1), .892, .892, (.50, .50), 2, .30, .80, .018, F)
        for q in range(5):      # where one may set a foot: ribs that hold a boot
            slab('dark', s * 1.10 - .13, s * 1.10 + .13, y - .19 + q * .085, y - .15 + q * .085, WHEEL + .908, WHEEL + .922, F, .003)
        K.mark('step', F @ move(s * 1.10, y + .27, WHEEL + .905) @ spin(-.27, 'X') @ spin(0 if s > 0 else math.pi), .10)
        K.mark('jack', F @ wall((s * 1.418, y + .70, WHEEL + .42), (s, 0, 0)), .10)
        stage(2)
    if lean:
        q = -lean
        up = [(q * .38, 1.16), (-q * .42, 1.16), (-q * .30, 1.62), (q * .62, 2.98), (q * 1.30, 2.98), (q * 1.18, 2.52), (q * .62, 1.60)]
        stage(3 if main != 'army' else 4)
        prism('dark', up, -.27, .27, B @ SIDE)
        for s in (-1, 1):
            G = B @ wall((s * .27, 0, 0), (s, 0, 0))
            P = [(a * s, b) for a, b in K.inset(up, .07)]
            shell(G, P if s > 0 else P[::-1], .050, main, .016)
        lightbar(B @ wall((.325, q * .52, 1.98), (1, 0, 0)) @ spin(-q * .42), .035, .52, 'warm', .012)
        for s in (-1, 1):       # who thinks of a short cut between the cars reads it before he bends down
            K.mark('between', B @ wall((s * .334, q * .17, 1.88), (s, 0, 0)), .28)


def bay(F, w, h, m, word='', kind='lid'):
    """A bay of the standard: the frame F at the middle of its face."""
    prism('dark', cut(w + .06, h + .06, .09), -.16, -.01, F)
    shell(F, cut(w, h, .080), .050, m, .014)
    if kind == 'vent':
        for i in range(4):
            slab('dark', -w * .32, w * .32, -h * .24 + i * h * .14, -h * .24 + i * h * .14 + h * .055, .045, .056, F, .004)
    elif kind == 'eye':
        prism('black', cut(w * .5, h * .34, .05, 0, h * .10), .048, .052, F)
        for i in range(3):
            prism('cyan' if not K.INK[0] else 'dark', cut(w * (.34 - i * .08), .010, .002, -w * .03 * i, h * .16 - i * h * .06), .049 if K.INK[0] else .051, .051 if K.INK[0] else .053, F)
    else:
        shell(F @ move(0, h * .12, .045), cut(w * .56, h * .36, .045), .016, m, .008)
    fit.rail(F @ move(0, -h * .32, .046), w * .34, .055, .011)
    fit.latches(F, w, h, .050, .050 if w > .6 else .036, .016 if w > .6 else .011)
    for x in (-w * .30, w * .30):
        fit.hinge(F @ move(x, h / 2 - .004, .040) @ spin(math.pi / 2), .10 if w > .6 else .06)
    node = {'БАТАРЕЯ': 'node_b', 'БОРТОВОЙ БЛОК': 'node_v', 'ТЯГА': 'node_t', 'ВОЗДУХ': 'node_o'}.get(word)
    if K.INK[0] and node:
        K.display(node, F @ move(0, h * .40, .050), min(.30, w * .62), .9, .008)
        if w > .6 and word == 'БАТАРЕЯ':
            K.mark('volt', F @ move(w * .27, -h * .32, .050), .21)
        if kind == 'eye':
            K.display('train', F @ move(0, h * .10, .054), w * .40, 1.3, .010)
    elif word:
        prism('dark', cut(.022 * len(word) + .05, .044, .010, 0, h * .40), .046, .052, F)
        text(word, .026, 'white', F @ move(0, h * .40, .053))


# ---- a drum of ore

POD = 1.06            # half of the drum across its planes: 12 cubic metres in three metres, six crates of ore
HANG = 1.90           # the height of its axis


def hexagon(r):
    c = r / math.cos(math.pi / 6)
    return [(c * math.cos(math.pi / 3 * i), c * math.sin(math.pi / 3 * i)) for i in range(6)]


def pod(F, main, second, torn=False, seed=1):
    """It rolls in its hoops: hatch up under the shovel, hatch down over the pit."""
    r = random.Random(seed)
    A = F @ move(0, 0, HANG) @ spin(math.pi / 2, 'X')       # x across, y up, z to the back
    prism('dark', hexagon(POD * .94), -1.55, 1.55, A)
    for y in (-1, 1):
        L = [[tuple(F @ Vector((a * k, y * q, HANG + b * k))) for a, b in hexagon(POD)] for q, k in ((1.52, .97), (1.60, .97), (1.86, .62), (1.90, .56))]
        loft('slate', L if y < 0 else [g[::-1] for g in L], caps=True)
        G = F @ wall((0, y * 1.90, HANG), (0, y, 0))
        shell(G, hexagon(.42), .060, main, .024)
        tube('dark', (0, 0, .05), (0, 0, .13), .17, G, 6)
        tube('steel', (0, 0, .12), (0, 0, .145), .075, G, 12)
        for i in range(6):      # petals over the end: they open like a flower when the drum is emptied
            t = math.pi / 6 + i * math.pi / 3
            c = Vector((math.cos(t), 0, math.sin(t)))
            nrm = (c * .26 + Vector((0, y * .37, 0))).normalized()
            o = Vector((0, y * 1.735, HANG)) + c * (POD * .795)
            P_ = wall(o, nrm, c)
            shell(F @ P_, [(-.46, -.20), (.46, -.20), (.56, .16), (.50, .20), (-.50, .20), (-.56, .16)][::1], .055, main if i % 2 else second, .016)
    for y in (-1.50, -.52, .52, 1.50):
        out, ins = hexagon(POD + .060), hexagon(POD * .93)
        ring = lambda P, q: [tuple(F @ Vector((a, q, HANG + b))) for a, b in P]
        loft('slate', [ring(ins, y + .075), ring(out, y + .075), ring(out, y - .075), ring(ins, y - .075)])
        for a, b in hexagon(POD + .035):
            box('dark', (.16, .20, .16), F @ move(a, y, HANG + b) @ spin(-math.atan2(b, a), 'Y'), .03)
    for y in (-1.50, 1.50):      # what turns the drum: a motor and a roller under each end hoop, on both sides
        for s in (-1, 1):
            fit.roller(F @ move(s * .74, y, HANG - 1.12) @ spin(math.pi / 2) @ spin(-s * .52, 'X'))
    for s in (-1, 1):
        K.mark('load', F @ wall((s * (POD * .867 + .036), 1.01, HANG - POD * .5 - .02), (s * .866, 0, -.5)) @ move(0, .06, .032), .42)
        K.mark('roll', F @ wall((s * (POD * .867 + .036), -1.01, HANG - POD * .5 - .02), (s * .866, 0, -.5)) @ move(0, .02, .032), .24)
    for i in range(6):
        t = math.pi / 6 + i * math.pi / 3
        n = Vector((math.cos(t), 0, math.sin(t)))
        for j, y in enumerate((-1.01, 0, 1.01)):
            G = F @ wall(Vector((0, y, HANG)) + n * (POD - .015), n, (0, 1, 0))
            if torn and (i, j) in ((0, 1), (5, 2), (1, 0), (2, 1), (4, 1)):
                # Torn open: bones, wires, the ore behind them, a rag of the shell that is still held.
                prism('ore', cut(1.02, .72, .10), -.05, -.02, G)
                for k in range(26):
                    q = r.uniform(.04, .11)
                    box('ore', (q, q * 1.3, q), G @ move(r.uniform(-.46, .46), r.uniform(-.32, .32), -.01) @ spin(r.uniform(0, 3)) @ spin(r.uniform(0, 3), 'X'), q * .3)
                for x in (-.34, 0, .34):
                    slab('dark', x - .028, x + .028, -.44, .44, -.02, .040, G, .008)
                slab('dark', -.52, .52, -.03, .03, -.02, .045, G, .008)
                shell(G @ move(-.30, .20, .035) @ spin(-.22, 'Y') @ spin(.12), [(-.24, -.18), (.10, -.24), (.24, -.05), (.12, .06), (.20, .16), (-.06, .22), (-.24, .18)], .040, 'rust', .012)
                continue
            m = main if r.random() < .80 else second
            if torn:
                m = r.choice(('army', 'army', 'army2', 'white', 'rust'))
            shell(G, cut(1.08, .84, .15), .062, m, .020)
            fit.latches(G, .96, .82, .062, .060, .016)
            q = r.random()
            if q < .40:
                shell(G @ move(0, 0, .055), cut(.62, .46, .10), .022, m, .012)
            elif q < .62:
                for k in range(3):
                    prism('dark', cut(.50, .030, .010, 0, -.16 + k * .10), .060, .066, G)
            elif q < .80:
                prism('dark', cut(.24, .18, .05, .28, .16), .060, .067, G)
                prism('black', cut(.18, .12, .04, .28, .16), .066, .069, G)


def spine(F, main, second):
    """The beam over the drum: it carries, it feeds, it lights the work under it."""
    P = [(-.26, 2.98), (.26, 2.98), (.40, 3.10), (.40, 3.26), (.22, 3.42), (-.22, 3.42), (-.40, 3.26), (-.40, 3.10)]
    prism('dark', P, -1.62, 1.62, F @ spin(math.pi / 2, 'X'))
    for y in (-1.05, 0, 1.05):
        shell(F @ wall((0, y, 3.42), (0, 0, 1), (0, 1, 0)), cut(.52, .92, .11), .050, main if y else second, .016)
        for s in (-1, 1):
            shell(F @ wall((s * .40, y, 3.18), (s, 0, 0)), cut(.92, .20, .05), .035, main, .010)
            tube('slate', (s * .20, y, 3.00), (s * .30, y, 2.88), .05, F, 8)
    for s in (-1, 1):
        lightbar(F @ wall((s * .33, 0, 3.035), (s * .70, 0, -.72), (s * .72, 0, .70)), 2.4, .040, 'slat', .010)
        hose('rubber', [(s * .47, -1.7, 3.05), (s * .47, -.6, 3.02), (s * .47, .6, 3.02), (s * .47, 1.7, 3.05)], .030, F)


def car(F, number, kind='own', cut_off=False, live=True):
    main, second = ('ochre', 'slate') if kind == 'own' else ('army', 'army2')
    for y, lean in ((AXLE, 1), (-AXLE, -1)):
        bogie(F, y, main, second, .3 + number + y, lean)
    stage(2)
    slab('dark', -.20, .20, -AXLE, AXLE, .56, .74, F, .04)         # the low bone that keeps the bogies apart
    for s in (-1, 1):
        hose('rubber', [(s * .30, -1.8, .80), (s * .30, -.6, .72), (s * .30, .6, .72), (s * .30, 1.8, .80)], .035, F)
    stage(3 if kind == 'own' else 4)
    spine(F, main, second)
    pod(F, main, second, kind != 'own', number * 7 + 1)
    stage(2)
    for y in (AXLE, -AXLE):
        for s in (-1, 1):
            G = F @ wall((s * .30, y + (.10 if y > 0 else -.10), 1.42), (s, 0, .0))
            if s > 0:
                bay(G @ move(0, .04, .04), .46, .36, 'white', 'ТЯГА' if y > 0 else 'БАТАРЕЯ', 'vent' if y < 0 else 'lid')
    stage(3)
    for y in (AXLE, -AXLE):      # lamps on the shells: they burn when the car has lost its thread
        for s in (-1, 1):
            G = F @ wall((s * 1.405, y + .52, 1.36), (s, 0, 0))
            prism('dark', cut(.16, .060, .016), -.03, .010, G)
            prism('black' if live else 'amber', cut(.12, .026, .008), .009, .012, G)
    y = -AXLE - .30
    for s in (-1, 1):
        G = F @ wall((s * .52, -AXLE - .53, 1.00), (0, -1, 0))
        prism('dark', cut(.34, .15, .04), -.05, .020, G)
        prism('red' if live else 'black', cut(.27, .035, .010, 0, .025), .019, .023, G)
        prism('black' if live else 'amber', cut(.27, .035, .010, 0, -.030), .019, .023, G)
    G = F @ wall((0, -AXLE - .02, 1.90), (0, -1, .55))
    prism('dark', cut(.30, .15, .04), .0, .335, G @ move(0, -.12, -.30))
    text('О-%d' % number, .085, 'white', G @ move(0, -.12, .037))
    socket(F @ move(*PLUG))
    joint(F, cut_off)
    for s in (-1, 1):       # at night one sees where its side is and where it ends
        for y in (AXLE, -AXLE):
            K.mark('tape', F @ wall((s * 1.417, y - .02, WHEEL + .655), (s, 0, 0)), .46, .030)
        fit.lug(F @ move(s * .30, s * 1.25, 3.47) @ spin(math.pi / 2))
        fit.junction(F @ wall((s * .30, AXLE + .16, 1.92), (s, 0, 0)), .15, .18)
    K.mark('tape_red', F @ wall((0, -AXLE - .565, 1.115), (0, -1, 0)), .92, .035)


def socket(F):
    """Where the threads of the next car go in, on an arm that brings it out to the hands. Looks to -y."""
    prism('dark', [(-.70, -.62), (-.45, -.70), (.10, -.12), (.10, .10), (-.14, .10)], -.05, .05, F @ move(0, .06, 0) @ spin(math.pi / 2, 'X'))
    G = F @ wall((0, 0, 0), (0, -1, 0))
    shell(G, cut(.40, .26, .05), .060, 'slate', .012)
    slab('ochre', -.20, .20, .125, .150, .0, .13, G, .008)
    for x in (-.085, .085):
        tube('steel', (x, -.01, .05), (x, -.01, .105), .062, G, 6)
        tube('black', (x, -.01, .10), (x, -.01, .108), .044, G, 16)
    K.mark('thread', G @ move(0, -.105, .060), .26)
    fit.lever(G @ move(.0, .165, .0), .13)


def joint(F, cut_off):
    """The neck to the car before: a fork, bellows in a cut sleeve, two threads in a bow beside it."""
    stage(2)
    y0, y1 = AXLE + .44, STEP - AXLE - .48
    for i in range(9):
        t = i / 9
        y = y0 + .10 + (y1 - y0 - .20) * t
        tube('rubber', (0, y, .86), (0, y + .075, .86), .185 if i % 2 else .160, F, 8)
    tube('dark', (0, y0 - .1, .86), (0, y1 + .1, .86), .115, F, 12)
    for y, s in ((y0, 1), (y1, -1)):
        prism('slate', cut(.62, .52, .14, 0, .86), -.07, .07, F @ move(0, y + s * .02, 0) @ spin(math.pi / 2, 'X'))
        for q in (-1, 1):
            K.mark('joint_tape', F @ wall((q * .312, y + s * .02, .86), (q, 0, 0)) @ spin(math.pi / 2), .24, .11)
        for a in range(6):
            t = a * math.pi / 3 + .52
            tube('steel', (.21 * math.cos(t), y - .085, .86 + .21 * math.sin(t)), (.21 * math.cos(t), y + .085, .86 + .21 * math.sin(t)), .022, F, 6)
    for s in (-1, 1):
        tube('slate', (s * .34, y0, .62), (s * .10, y1, .62), .045, F, 8)
    stage(4 if cut_off else 3)
    S = Vector((PLUG[0], STEP + PLUG[1], PLUG[2]))          # the socket of the car before
    prism('dark', [(-.62, -.52), (-.36, -.60), (.12, -.10), (.12, .10), (-.12, .10)], -.05, .05, F @ move(PLUG[0], AXLE + .66, 1.36) @ spin(math.pi / 2, 'X'))
    for x, m in ((.085, 'ochre'), (-.085, 'slate')):
        a = S + Vector((x, -.10, -.01))
        root = Vector((PLUG[0] + x, AXLE + .70, 1.38))
        if cut_off and x < 0:
            e = root + Vector((.14, .26, -1.12))
            hose('cable', [root, root + Vector((.03, .14, -.06)), root + Vector((.07, .20, -.45)), root + Vector((.10, .22, -.85)), e], .036, F)
            for i in range(6):
                t = i * math.tau / 6
                tube('brass', e, e + Vector((.035 * math.cos(t), .08, .035 * math.sin(t) - .02)), .006, F, 6)
            prism('black', cut(.14, .10, .03), .0, .03, F @ wall(root + Vector((0, .02, 0)), (0, 1, 0)))
            continue
        tube('dark', a, a + Vector((0, -.17, 0)), .056, F, 8)
        tube(m, a + Vector((0, -.05, 0)), a + Vector((0, -.11, 0)), .066, F, 6)
        hose('rubber' if x < 0 else 'cable', [a + Vector((0, -.16, 0)), a + Vector((.02, -.27, -.10)), a + Vector((.03, -.42, -.36)), root + Vector((.02, .16, -.16)), root], .036, F)


# ---- the head

GONDOLA = [(1.95, 1.50), (2.28, 1.08), (3.50, 1.08), (4.16, 1.52), (4.38, 2.06), (4.06, 3.06), (3.52, 3.36), (2.32, 3.36), (1.95, 3.00)]


def tractor(F):
    """A spine on three bogies. Aft it carries the block that feeds the train, ahead the gondola; between them one sees the sky."""
    main, second = 'white', 'slate'
    for y, a, lean in ((.95, .1, -1), (-.90, .6, 0), (-2.65, 1.3, -1)):
        bogie(F, y, main, 'ochre', a, lean)
    stage(2)
    slab('dark', -.40, .40, -3.10, 1.45, .58, 1.10, F, .06)
    back(F, main, second)
    engine(F, main, second)
    neck(F)
    gondola(F, main, second)
    added(F)
    socket(F @ move(PLUG[0], -3.25 - .36, PLUG[2]))
    stage(3)
    for s in (-1, 1):
        G = F @ wall((s * .52, -3.24, 1.00), (0, -1, 0))
        prism('dark', cut(.34, .15, .04), -.08, .020, G)
        prism('red', cut(.27, .035, .010, 0, .025), .019, .023, G)


def back(F, main, second):
    """The spine: it rises to the front and ends in a brow over the glass."""
    stage(3)
    P = [(-3.42, 3.00), (-3.20, 2.80), (-.20, 2.92), (1.70, 3.42), (3.60, 3.46), (4.36, 3.36), (4.52, 3.44), (4.40, 3.60), (3.40, 3.86), (1.60, 3.86), (-.10, 3.40), (-3.10, 3.30)]
    prism('dark', P, -.34, .34, F @ SIDE)
    for s in (-1, 1):
        G = F @ wall((s * .34, 0, 0), (s, 0, 0))
        for q, m in (([(-3.24, 2.98), (-3.10, 2.90), (-1.75, 2.95), (-1.70, 3.24), (-3.06, 3.20)], main), ([(-1.62, 2.96), (-.28, 3.01), (.22, 3.15), (.10, 3.36), (-.14, 3.32), (-1.58, 3.25)], 'ochre'),
                     ([(.32, 3.18), (1.60, 3.52), (1.56, 3.76), (.20, 3.39)], main), ([(1.72, 3.53), (3.56, 3.55), (4.20, 3.47), (4.30, 3.54), (3.38, 3.76), (1.68, 3.77)], main)):
            q = [(a * s, b) for a, b in q]
            shell(G, q if s > 0 else q[::-1], .055, m, .014)
        lightbar(F @ wall((s * .20, 4.46, 3.47), (0, .85, -.52), (0, .52, .85)), .30, .070, 'slat', .012)
        hose('rubber', [(s * .40, -3.2, 2.86), (s * .42, -1.6, 2.86), (s * .42, -.1, 2.92), (s * .40, 1.6, 3.40), (s * .38, 2.2, 3.44)], .032, F)
    # Eyes on a short mast, only on the left; a whip and an amber lamp on the right.
    H = F @ move(-.10, .62, 3.62)
    tube('slate', (0, 0, -.1), (-.18, 0, .50), .055, H, 6)
    G = H @ move(-.18, .06, .62) @ wall((0, 0, 0), (0, 1, .10))
    prism('dark', cut(.66, .30, .09), -.20, .02, G)
    shell(G, cut(.70, .34, .10), .07, main, .016)
    for x in (-.19, 0, .19):
        prism('visor', cut(.13, .15, .040, x, 0), .066, .080, G)
    tube('amber', (.18, 1.35, 3.80), (.18, 1.35, 3.93), .060, F, 6)
    tube('steel', (.24, -.20, 3.3), (.24, -.42, 5.0), .012, F, 6, .005)


def engine(F, main, second):
    """The block under the spine: the bays of the standard in its sides, two blades that throw its heat at the sky."""
    stage(3)
    y0, y1 = -3.30, -.10
    P = [(-.78, 1.32), (.78, 1.32), (1.06, 1.58), (1.06, 2.36), (.74, 2.74), (-.74, 2.74), (-1.06, 2.36), (-1.06, 1.58)]
    prism('dark', P, -y1, -y0, F @ spin(math.pi / 2, 'X'))
    for y, n in ((y1, 1), (y0, -1)):
        G = F @ wall((0, y, 2.03), (0, n, 0))
        shell(G, cut(1.50, 1.10, .30), .05, second, .02)
        for i in range(4):
            prism('dark', cut(.90, .07, .02, 0, -.24 + i * .16), .048, .056, G)
    stage(2)
    for s in (-1, 1):
        for i, (word, kind, m) in enumerate((('БАТАРЕЯ', 'vent', 'white'), ('БАТАРЕЯ', 'vent', 'white'), ('БОРТОВОЙ БЛОК', 'eye', 'slate'))):
            bay(F @ wall((s * 1.065, -2.76 + i * 1.06, 1.97), (s, 0, 0)), .94, .76, m, word, kind)
    stage(3)
    k = math.atan2(.38, .32)
    for s in (-1, 1):
        for i in range(3):
            shell(F @ wall((s * .90, -2.76 + i * 1.06, 2.55), (s * math.cos(k), 0, math.sin(k))), cut(.96, .42, (.04, .04, .13, .13)), .045, main if i != 1 else 'ochre', .014)
    for s in (-1, 1):        # lifting eyes, a pipe to each blade, the red loop that kills the current
        for y in (-2.9, -.5):
            fit.lug(F @ move(s * .62, y, 2.75))
        for k in range(2):
            hose('steel' if k else 'hv', [(s * .30, -.45 - k * .16, 2.74), (s * .34, -.70 - k * .16, 2.88), (s * .46, -1.0 - k * .10, 2.92), (s * .52, -1.25, 2.90)], .026, F)
        X_ = F @ wall((s * 1.065, -.155, 2.06), (s, 0, 0))
        fit.pull_loop(X_ @ move(0, .04, .0), .085)
        K.mark('dead', F @ wall((s * .99, -.64, 2.455), (s * .77, 0, .64)) @ move(.0, .0, .062), .30)
        K.mark('hot', F @ wall((s * .99, -2.76, 2.455), (s * .77, 0, .64)) @ move(.0, .0, .062), .26)
    # The blades, swept back and out; their roots glow.
    for s in (-1, 1):
        B = F @ move(s * .50, -1.55, 2.86) @ spin(s * .78, 'Y') @ wall((0, 0, 0), (s, 0, 0))
        P = [(.95, 0), (-.75, 0), (-1.55, 1.30), (-1.62, 1.72), (-1.05, 1.80), (.35, .62)]      # y, height
        P = [(y * s, z) for y, z in P]
        prism('bronze2', P if s > 0 else P[::-1], -.032, .032, B)
        prism('dark', [(y * s, z) for y, z in ((1.05, -.10), (-.85, -.10), (-.80, .10), (.95, .10))], -.07, .07, B)
        for q in (-1, 1):
            K.mark('hot_tape', B @ move(s * .06, .13, q * .034) @ (Matrix.Identity(4) if q > 0 else spin(math.pi, 'Y')), 1.55, .055)
            K.mark('nostep', B @ move(-s * .75, .95, q * .034) @ (Matrix.Identity(4) if q > 0 else spin(math.pi, 'Y')), .16)
        for j in range(6):
            z = .20 + j * .24
            xs = []
            for a, b in zip(P, P[1:] + P[:1]):
                if (a[1] - z) * (b[1] - z) < 0:
                    xs.append(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]))
            if len(xs) == 2:
                x0, x1 = min(xs) + .10, max(xs) - .10
                for w in (-.040, .032):
                    slab('dark', x0, x1, z - .016, z + .016, w, w + .008, B, .002)
                    if j < 2:
                        slab('ember', x0 + .05, x1 - .05, z + .050, z + .062, w + (.001 if w < 0 else .002), w + (.005 if w < 0 else .007), B, 0)


def neck(F):
    """The way through: a tube a man can crawl in, bellows at its ends, the hoses beside it."""
    stage(3)
    a, b = Vector((0, -.12, 2.10)), Vector((0, 2.02, 2.20))
    d = b - a
    for i in range(12):
        p, q = a + d * (i / 12), a + d * ((i + .82) / 12)
        tube('rubber' if i in (0, 1, 10, 11) else 'dark' if i % 3 else 'slate', p, q, .40 if i % 2 else .37, F, 8)
    for x, z, r_, m in ((.46, 2.42, .045, 'rubber'), (.52, 2.20, .035, 'cable'), (-.46, 2.42, .045, 'rubber'), (-.52, 2.22, .055, 'steel'), (-.50, 1.98, .035, 'cable'), (.50, 1.96, .050, 'rubber')):
        hose(m, [(x * .8, -.16, z), (x, .30, z - .10), (x * 1.04, 1.0, z - .14), (x, 1.6, z - .04), (x * .85, 2.04, z)], r_, F)


def pane(F, q, m, inset, out):
    """A pane on four corners, going round as seen from outside: drawn in from its edges, raised by `out`."""
    q = [Vector(p) for p in q]
    n = (q[1] - q[0]).cross(q[3] - q[0]).normalized()
    P = []
    for i in range(4):
        a, b = (q[i - 1] - q[i]).normalized(), (q[(i + 1) % 4] - q[i]).normalized()
        P.append(q[i] + (a + b) * inset / max(.25, a.cross(b).length))
    V = [tuple(p + n * (out - .012)) for p in P] + [tuple(p + n * out) for p in P]
    put(m, V, [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], F)


def bars(F, q, w, m='slate', t=.05):
    """Bones along the edges of a face, w wide."""
    q = [Vector(p) for p in q]
    n = (q[1] - q[0]).cross(q[-1] - q[0]).normalized()
    c = sum(q, Vector()) / len(q)
    for a, b in zip(q, q[1:] + q[:1]):
        d = b - a
        o = (a + b) / 2
        inw = (c - o) - d.normalized() * (c - o).dot(d.normalized())
        o = o + inw.normalized() * w * .45
        M = Matrix((d.normalized(), inw.normalized(), n)).transposed().to_4x4()
        box(m, (d.length + w * .3, w, t), F @ Matrix.Translation(o) @ M, .012)


def gondola(F, main, second):
    """The room of the crew: a pod cut out of planes, glass ahead, above and at the corners, warm inside."""
    stage(3)
    P = GONDOLA
    n = len(P)
    Q = K.inset(P, .20)
    x0, x1 = .80, 1.12
    face = {0: second, 1: 'dark', 2: 'dark', 3: second, 4: None, 5: None, 6: main, 7: main, 8: 'dark'}
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        c, d = Q[i], Q[(i + 1) % n]
        mid = [(x0, *a), (x0, *b), (-x0, *b), (-x0, *a)]
        if face[i]:
            put('dark', mid, [(0, 1, 2, 3)], F)
            pane(F, mid, face[i], .035, .045)
            if i in (6, 7):
                pane(F, mid, second, .30, .060)
        else:
            bars(F, mid, .075)
            pane(F, mid, 'pane', .03, .010)
        for s in (-1, 1):
            q = [(s * x1, *c), (s * x1, *d), (s * x0, *b), (s * x0, *a)]
            q = q if s > 0 else q[::-1]
            if face[i]:
                put('dark', q, [(0, 1, 2, 3)], F)
                pane(F, q, main if face[i] != 'dark' else second, .030, .035)
            else:
                bars(F, q, .060)
                pane(F, q, 'pane', .025, .010)
    for s in (-1, 1):
        G = F @ wall((s * x1, 0, 0), (s, 0, 0))
        E = [(y * s, z) for y, z in Q]
        E = E if s > 0 else E[::-1]
        # The side: a solid back with the door of the lock, a window in front of it.
        solid = [(y * s, z) for y, z in ((2.14, 1.56), (2.38, 1.27), (3.44, 1.27), (3.98, 1.63), (4.10, 1.92), (3.02, 1.98), (3.02, 3.17), (2.40, 3.17), (2.14, 2.92))]
        prism('dark', solid if s > 0 else solid[::-1], -.06, .0, G)
        low = [(y * s, z) for y, z in ((3.08, 1.34), (3.42, 1.34), (3.92, 1.67), (4.00, 1.86), (3.08, 1.90))]
        shell(G, low if s > 0 else low[::-1], .050, 'ochre', .014)
        D_ = G @ move(s * 2.60, 2.22, .0)
        shell(D_, cut(.80, 1.72, (.20, .10, .10, .22) if s > 0 else (.10, .20, .22, .10)), .060, main, .020)
        shell(D_ @ move(0, .42, .055), cut(.46, .44, .10), .018, second, .010)
        prism('visor', cut(.34, .32, .08, 0, .42), .070, .078, D_)
        lightbar(D_ @ move(-s * .30, -.22, .052), .020, .34, 'warm', .010)
        hose('steel', [(s * .22, -.44, .05), (s * .22, -.44, .12), (s * .22, -.12, .12), (s * .22, -.12, .05)], .016, D_, 8, 4)
        win = [(3.02 * s, 1.98), (4.12 * s, 1.92), (4.16 * s, 2.10), (3.90 * s, 2.93), (3.45 * s, 3.17), (3.02 * s, 3.17)]
        W = win if s > 0 else win[::-1]
        prism('pane', K.inset(W, .03), -.02, -.012, G)
        for a, b in zip(W, W[1:] + W[:1]):
            d = Vector(b) - Vector(a)
            m_ = (Vector(a) + Vector(b)) / 2
            box('slate', (d.length + .03, .070, .06), G @ move(m_.x, m_.y, -.005) @ spin(math.atan2(d.y, d.x)), .012)
        # Steps under the door, a clamp that holds the pod to the spine.
        for i in range(2):
            slab('slate', s * .98 - .14, s * .98 + .14, 2.24, 2.96, .52 + i * .28, .57 + i * .28, F, .012)
            tube('steel', (s * .98, 2.34 + i * .5, .54), (s * .90, 2.34 + i * .5, 1.12), .022, F, 8)
        prism('slate', [(2.45, 3.20), (3.05, 3.20), (2.95, 3.62), (2.55, 3.62)], s * .52 - .10, s * .52 + .10, F @ SIDE)
    # The chin: a stack of light on one side, the eye on the other.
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
    text('ОБОЗ', .085, 'inked', G @ move(-.34, .02, .062))
    fit.lug(F @ wall((.42, 3.52, 1.10), (0, .55, -.83)), .06)
    for s in (-1, 1):
        lightbar(F @ wall((s * .56, 3.30, 1.075), (0, .12, -1), (0, 1, .12)), .30, .045, 'warm', .010)
    tube('steel', (0, 3.62, 1.08), (0, 3.86, .92), .045, F, 10)
    inside(F @ move(0, .50, -.50), .92)


def inside(F, w):
    """What one sees through the glass. F puts the floor at 1.70."""
    K.LIGHTS.append(('AREA', F @ move(0, 2.35, 3.68), 46, (1, .76, .50), 1.0))
    K.LIGHTS.append(('POINT', F @ move(0, 3.25, 2.35), 7, (.55, .80, 1), .15))
    slab('dark', -.98, .98, 1.55, 3.10, 1.60, 1.70, F, .02)
    slab('dark', -.98, .98, 1.50, 1.60, 1.66, 3.80, F, .02)
    for s in (-1, 1):
        lightbar(F @ wall((s * .74, 1.61, 2.85), (0, 1, 0)), .036, .90, 'warm', .010)
        prism('dark', [(1.70, 1.70), (3.05, 1.70), (3.40, 2.02), (3.30, 2.22), (2.70, 2.26), (1.70, 2.06)], s * .82 - .12, s * .82 + .12, F @ SIDE)
        for i in range(2):
            G = F @ wall((s * (.56 - i * .02), 3.18 - i * .03, 2.34 + i * .28), (-s * .45, -1, .25))
            prism('dark', cut(.32, .22, .05), -.03, .008, G)
            prism('cyan', cut(.25, .014, .004, 0, .055), .008, .010, G)
            prism('cyan', cut(.16, .010, .003, -.04, .015), .008, .010, G)
            prism('warm', cut(.10, .010, .003, .06, -.045), .008, .010, G)
    for i in range(3):
        slab('slate', -.60, .60, 1.60, 1.66, 2.05 + i * .42, 2.34 + i * .42, F, .03)
    S = F @ move(0, 2.22, 1.70)
    box('dark', (.24, .24, .34), S @ move(0, 0, .14), .03)
    shell(S @ wall((0, .02, .34), (0, 0, 1), (0, 1, 0)), cut(.54, .56, .10), .10, 'slate', .02)
    shell(S @ wall((0, -.30, .40), (0, 1, .16), (0, -.16, 1)) @ move(0, .42, 0), cut(.52, .84, .12), .11, 'slate', .02)
    shell(S @ wall((0, -.27, .40), (0, 1, .16), (0, -.16, 1)) @ move(0, .92, .02), cut(.30, .22, .06), .12, 'ochre', .02)
    men.person(S @ move(0, -.02, .0), hips=(0, .02, .60), lean=-.10, hands=((.26, .50, .86), (-.26, .50, .86)), points=((-.2, 1, .1), (.2, 1, .1)), feet=((.17, .60, .06), (-.17, .60, .06)), toes=(-.1, .1), knees=((.15, .6, 1), (-.15, .6, 1)),
               elbows=((1, -.4, -.5), (-1, -.4, -.5)), curl=(.8, .8), look=(.10, .0), accent=('white', 'ochre'), seed=3.3)


def added(F):
    """What the raids have added: a plate on each side of the neck, one of them hit; a coil of thread and a box on the spine."""
    stage(4)
    for s in (-1, 1):
        G = F @ wall((s * .98, .92, 2.12), (s, 0, .06))
        shell(G, cut(.98, .62, .17), .045, 'army' if s > 0 else 'army2', .016)
        for a in (-.30, .30):
            tube('steel', (a, .16, 0), (a * .8, .16, -.44), .022, G, 8)
        if s < 0:
            for k in range(7):
                t = k * math.tau / 7
                shell(G @ move(.16, -.05, .040) @ spin(t) @ move(.075, 0, 0) @ spin(-.6, 'Y'), [(-.02, -.035), (.075, -.004), (-.02, .035)], .010, 'steel', .002)
            tube('black', (.16, -.05, .03), (.16, -.05, .050), .062, G, 12)
    shell(F @ move(0, -.62, 3.30), cut(.52, .70, .10), .26, 'ochre', .03)
    for i in range(4):
        q = .19 + i * .012
        hose('cable', [(q * math.cos(t), -2.30 + q * math.sin(t), 3.32 + i * .045) for t in (j * math.tau / 14 for j in range(15))], .026, F)


def train(F, cars=4, cut_at=None):
    """The whole of it on one straight. F: the middle of the head. cut_at: the car whose thread to the one before is torn."""
    tractor(F)
    K.mark('long', F @ wall((0, -FIRST - (cars - 1) * STEP - AXLE - .57, .86), (0, -1, 0)), .62)
    for i in range(cars):
        car(F @ move(0, -FIRST - i * STEP, 0), i + 2, 'other' if i == 2 else 'own', cut_at == i, not (cut_at is not None and i >= cut_at))
