"""The hall of «Север» in its own century: read by sever.py after its own builders, it takes the place of the columns, the bent pipe of the chain, the red pipe rail and the daylight in the windows.

What was wrong: four polished columns, a yellow pipe on lamp posts and blue sky in the windows are a works of 1960; on the Moon there is no blue sky. The plan, the steps and the numbers stay.
The press is a claw press: eight ribs hold a crown, the ram hangs in it between coils. The thing floats under a flat rail: the coil of a carriage holds it without touching. The walls are ribs and shells of the war.
"""
import town_data as D  # noqa: E402
import town_rooms as TR  # noqa: E402

_k = dict(_g)
_k.update({'__file__': os.path.join(KIT, 'town_kit.py'), 'D': D, 'TR': TR, 'YC': D.YC, 'VIEW': 'hall', 'HALL': True, 'CUT': False, 'GROW': 5, 'FAST': FAST, 'have': lambda s: True, 'TA': 0, 'TB': 0, 'TC': 0, 'OLD_LOOK': False, 'standing': lambda *a, **q: None, 'crown': lambda x, y: 0})
exec(compile(open(os.path.join(KIT, 'town_kit.py'), encoding='utf8').read(), 'town_kit.py', 'exec'), _k)
leg, krail, capsule, frame_x, lightbar_ = _k['leg'], _k['rail'], _k['capsule'], _k['frame_x'], lightbar
K.GLOW.update({'field': ('#8fd0ff', 14), 'red_line': ('#ff4a22', 6), 'work': ('#ffe9cc', 6.0)})
K.SURF.update({'floor': ('#6f7477' if VIEW == 'hall' else '#34393d', .7 if VIEW != 'eye' else .34, .1, 0, 0), 'coil': ('#a85a2c', .3, .9, 0, 0)})
V8 = lambda q: [(q * math.cos((i + .5) * math.tau / 8), q * math.sin((i + .5) * math.tau / 8)) for i in range(8)]
EYE = VIEW == 'eye'


def press(F, w, d, h, hot=3):
    """A claw press without a hammer: two crowns of coils, the hot thing floats between them, and the field shuts on it like a fist."""
    P = lambda a, r, z: F @ Vector((r * math.cos(a), .3 + r * .92 * math.sin(a), z))
    prism('slate', cut(w, d, .9), 0, .45, F)
    prism('dark', cut(w - .5, d - .5, .8), .45, .62, F)
    prism('army2', [(x, y + .3) for x, y in V8(2.05)], .62, 1.16, F)
    lightbar(F @ wall((0, -d / 2 - .01, .24), (0, -1, 0)), w - 2.2, .10, 'red_line' if hot == 3 else 'line', .02)
    for i in range(8):
        a = (i + .5) * math.tau / 8
        if i in (5, 6):                    # the side of the hands stays open: its two ribs come down only to the crown's neck
            leg([P(a, 1.9, h - .9), P(a, 2.5, h - 1.9), P(a, 2.35, h - 3.1)], .62, .62, 'slate')
            shell(wall(P(a, 2.86, h - 2.2), F.to_3x3() @ Vector((math.cos(a), math.sin(a), .1))), cut(.70, 1.7, .2), .12, 'army', .03)
            continue
        Q = [P(a, 2.25, .4), P(a, 2.45, 1.9), P(a, 2.75, 3.6), P(a, 2.6, h - 2.2), P(a, 1.7, h - .7)]
        leg(Q, .66, .66, 'slate')
        for j in range(1, 4):
            m, e = (Q[j] + Q[j + 1]) / 2, Q[j + 1] - Q[j]
            out = F.to_3x3() @ Vector((math.cos(a), math.sin(a), 0))
            n = (out - e.normalized() * out.dot(e.normalized())).normalized()
            shell(wall(m + n * .30, n, e.normalized()), cut(.74, e.length * .86, .18), .12, ('army', 'army2', 'army')[j - 1] if (i + j) % 6 else 'ochre', .03)
            lightbar(wall(m - n * .34, -n, e.normalized()), .08, e.length * .7, 'work', .015)
    c = F @ move(0, .3, 0)
    for q, z0, z1, m in ((2.35, h - 2.0, h - 1.55, 'slate'), (2.55, h - 1.55, h - .8, 'army'), (1.9, h - .8, h - .35, 'slate'), (1.25, h - .35, h + .15, 'ochre')):
        prism(m, V8(q), z0, z1, c)
    for i in range(6):                     # the coils, the ram in them
        z = 3.55 + i * (h - 5.8) / 5
        K.rim('coil' if i % 2 == 0 else 'slate', V8(1.06), .34, z, z + (h - 5.8) / 5 * .72, c, .1, .1, .05)
    prism('slate', V8(.62), 2.95, h - 1.6, c)
    for i in range(8):                     # the upper crown: eight noses of coils that lean to the thing, the lower one is its mirror
        a = (i + .5) * math.tau / 8
        q = lambda r, z: F @ Vector((r * math.cos(a), r * math.sin(a), z))
        for r0, z0, r1, z1 in ((1.45, 3.35, .58, 2.12), (1.60, .95, .62, 1.12)):
            leg([q(r0, z0), q((r0 + r1) / 2 + .12, (z0 + z1) / 2 + (.10 if z0 > 2 else -.05)), q(r1, z1)], .34, .34, 'slate')
            leg([q(r1 + .20, z1 + (.20 if z0 > 2 else -.04)), q(r1 + .02, z1)], .40, .40, 'coil')
            dd = (q(0, 1.62) - q(r1, z1)).normalized()
            lightbar(wall(q(r1 - .03, z1), dd), .20, .07, 'field', .015)
    for r_, z in ((.60, 1.30), (.66, 1.62), (.60, 1.94)):          # the field itself, seen in the thin smoke of the scale
        K.rim('field', V8(r_), .012, z, z + .012, F, .02, .02, .002)
    hub(F @ move(0, .0, 1.56) @ spin(.12, 'X'), hot)
    LAMP('POINT', F @ move(0, 0, 2.05), 40 if not EYE else 150, (.55, .80, 1), size=.2)
    for s in (-1, 1):                      # both hands on the posts, then no hand is under the ram
        G_ = F @ move(s * .56, -d / 2 - .22, 0)
        prism('slate', cut(.24, .30, .06), 0, .94, G_)
        prism('ochre', cut(.30, .36, .08), .94, 1.02, G_)
        prism('red_line', cut(.13, .16, .03), 1.02, 1.045, G_)
    for s in (-1, 1):                      # shields of glass that come down with the ram
        V = [(s * 1.05, -1.75, 1.5), (s * 2.15, -1.25, 1.5), (s * 2.15, -1.25, 2.9), (s * 1.05, -1.75, 2.9)]
        put('pane', V, [(0, 1, 2, 3)], F)
        for p, q in zip(V, V[1:] + V[:1]):
            tube('slate', p, q, .035, F, 6)
    for k, (r_, m) in enumerate(((.10, 'hv'), (.07, 'water'), (.07, 'water'))):
        x = -w / 2 + .35 + k * .2
        hose(m, [F @ Vector((x, d / 2 - .4, .3)), F @ Vector((x, d / 2 - .1, 2.4)), F @ Vector((x + .3, d / 2 - .3, h - 2.6)), F @ Vector((x + 1.2, 1.9, h - 1.2))], r_, None, 10, 5)
    LAMP('POINT', F @ move(0, -.7, 1.9), 60 if not EYE else 230, (1, .42, .12), size=.2)
    for i in range(70 if EYE else 0):
        a, v, t_ = R.uniform(0, math.tau), R.uniform(.6, 2.4), R.uniform(.1, 1.0)
        p = lambda t: (v * t * math.cos(a), v * t * math.sin(a), 1.42 + 1.1 * t - .81 * t * t)
        tube('hot_a', p(t_), p(t_ + .045), .006, F, 5)


def heater(F, w, d, h):
    """The bar moves through a tunnel of eight-sided coils; a hood of shells takes the heat away."""
    prism('slate', cut(w, d - .2, .3), 0, .72, F)
    for i in range(5):
        x = -w / 2 + .9 + i * .85
        T_ = F @ Matrix(((0, 0, 1, x), (1, 0, 0, .1), (0, 1, 0, 1.25), (0, 0, 0, 1)))
        K.rim('coil', V8(.56), .15, -.16, .16, T_, .06, .06, .04)
        K.rim('slate', V8(.64), .10, -.30, -.20, T_, .06, .06, .02)
        prism('hot_a' if i < 3 else 'hot_b' if i < 4 else 'hot_c', V8(.13), -.24, .24, T_)
    for i in range(3):
        shell(F @ wall((-w / 2 + .9 + i * (w - 1.0) / 3 + .2, d / 2 - .25, 1.75), (0, -1, .35)), cut((w - 1.0) / 3 - .06, h - 1.0, .25), .12, 'army' if i != 1 else 'white', .03)
    lightbar(F @ wall((0, -d / 2 + .08, .36), (0, -1, 0)), w - 1.0, .08, 'red_line', .02)
    panel(F @ wall((w / 2 - .5, -d / 2 + .15, 1.0), (0, -1, .6)))
    LAMP('AREA', F @ wall((-w / 2 + 1.2, -d / 2 - .2, 1.3), (0, 1, 0)), 40, (1, .45, .14), size=.7)


def panel(F, w=.62, h=.42, lit='cyan'):
    """The desk of a machine: a dark tray with cut corners, a screen, a red plate one hits with the palm."""
    prism('slate', cut(w + .10, h + .10, .09), -.09, .0, F)
    prism('dark', cut(w, h, .06), .0, .014, F)
    prism(lit, cut(w - .26, h - .12, .03, -.08, 0), .014, .017, F)
    prism('red_line', cut(.10, .14, .02, w / 2 - .11, .06), .014, .03, F)
    prism('ochre', cut(.10, .06, .015, w / 2 - .11, -.10), .014, .024, F)


def saw(F, w, d, h):
    prism('slate', cut(w, d - .5, .25, 0, .25), 0, .78, F)
    tube('scale_', (-w / 2 - .6, .2, 1.0), (.35, .2, 1.0), .12, F, 24)
    leg([F @ Vector((.42, 1.0, .7)), F @ Vector((.42, .9, h - .5)), F @ Vector((.42, -.2, h)), F @ Vector((.42, -.65, h - .7))], .42, .46, 'slate')
    shell(F @ wall((.42 + .23, .55, 1.7), (1, 0, 0)), cut(1.0, 1.5, .2), .10, 'army', .03)
    tube('bright', (.36, .2, 1.45), (.40, .2, 1.45), .46, F, 60)
    prism('steel', cut(.5, .8, .10, 1.15, -d / 2 + .5), .3, .42, F)
    hub(F @ move(1.15, -d / 2 + .5, .52), 1)
    panel(F @ wall((-.7, -d / 2 + .48, 1.2), (0, -1, .5)), .5, .3)


def chain():
    """A flat rail with light in its edge; carriages run under it, and the thing floats under each: currents in the coil hold any metal, a red-hot one too."""
    P = S.smooth(S.loop_points(.25))
    n = len(P)
    pts = [Vector((x, -z, h + .16)) for x, z, h in P]
    G0 = []
    for i in range(n):
        d = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        side = d.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(d).normalized()
        G0.append((pts[i], side, up))
    for m, q in (('slate', [(-.13, .02), (.13, .02), (.17, .12), (.10, .24), (-.10, .24), (-.17, .12)]), ('ochre', [(-.05, .24), (.05, .24), (.05, .275), (-.05, .275)]), ('work', [(.172, .10), (.180, .10), (.180, .135), (.172, .135)]), ('work', [(-.180, .10), (-.172, .10), (-.172, .135), (-.180, .135)])):
        rings = [[tuple(p + s * a + u * b) for a, b in q] for p, s, u in G0]
        k = len(q)
        put(m, [v for g in rings for v in g], [(j * k + a, j * k + (a + 1) % k, ((j + 1) % n) * k + (a + 1) % k, ((j + 1) % n) * k + a) for j in range(n) for a in range(k)], None)
    mx, mz = (S.LOOP[0] + S.LOOP[1]) / 2, (S.LOOP[2] + S.LOOP[3]) / 2
    for i in range(6, n, 26):
        x, z, h = P[i]
        if h > S.LOW + .5:
            continue
        p, s, u = G0[i]
        c = Vector((mx, -mz, 0)) - Vector((x, -z, 0))
        s_ = 1 if c.dot(s) > 0 else -1
        b = Vector((x, -z, 0)) + Vector((s.x, s.y, 0)) * s_ * .72
        leg([b, b + Vector((0, 0, h * .55)) + s * s_ * .10, b + Vector((0, 0, h + .30)), p + u * .36], .17, .26, 'slate')
        prism('army', cut(.52, .52, .12), 0, .22, Matrix.Translation(b))
        lightbar(wall(b + Vector((0, 0, h * .42)) - s * s_ * .10, -s * s_), .05, h * .5, 'work', .012)
    x_a, x_b = S.HOT                       # the red-hot stretch: a barrier whose light is red while it is hot
    z_ = S.LOOP[3] - .95
    keep = K.GLOW['line_w']
    krail((x_b, -z_, 0), (x_a, -z_, 0), 1.05)
    slab('red_line', x_b, x_a, -z_ - .10, -z_ - .06, .985, 1.015, E4, .004)
    slab('red_line', x_b, x_a, -z_ + .06, -z_ + .10, .985, 1.015, E4, .004)
    L, acc, nxt = S.length(P), 0.0, .4

    def along(x, z):
        return min(range(n), key=lambda i: math.hypot(P[i][0] - x, P[i][1] - z))
    start = along(21.5, S.LOOP[3])
    order = [('heater', 2), ('press_1', 3), ('cool', 4), ('lathe_1', 5), ('borer', 6), ('harden', 7), ('winder_1', 8), ('table', 9), ('stand', 9)]
    M = {m[0]: m for m in S.MACHINES}
    at_ = [((along(*S.front(M[k])[:2]) - start) % n, st) for k, st in order]
    end = at_[-1][0] + 14
    for i in range(n):
        j = (start + i) % n
        acc += math.dist(P[j], P[(j + 1) % n])
        if acc < nxt:
            continue
        nxt += S.HOOK
        st = 1
        for a, s in at_:
            if i > a:
                st = s
        p, s, u = G0[j]
        d = (pts[(j + 1) % n] - p).normalized()
        C = Matrix.Translation(p) @ spin(math.atan2(d.y, d.x))
        prism('army', cut(.46, .30, .08), -.20, -.0, C)
        prism('green' if i <= end else 'dark', cut(.10, .03, .008), -.012, .0, C @ wall((0, -.152, -.10), (0, -1, 0)) @ move(0, 0, .013))
        prism('slate', cut(.62, .42, .12), -.30, -.20, C)
        K.rim('coil', cut(.56, .38, .11), .07, -.36, -.30, C, .03, .03, .02)
        if i > end:
            continue
        K.rim('field', cut(.50, .32, .09), .03, -.375, -.36, C, .02, .02, .004)      # the field holds the thing: nothing touches it
        bad = i % 5 == 0 and i > at_[1][0]
        F = Matrix.Translation(p + Vector((0, 0, -.86))) @ spin(math.atan2(d.y, d.x)) @ spin(math.pi / 2, 'X')
        hub(F, st, bad and st >= 5)
        if bad and st == 9 and i > at_[-1][0]:
            prism('red_line', cut(.10, .18, .02), -.004, .004, F @ move(0, -.30, 0))


def person(x, z, a, how=None, cloth='overall', **kw):
    """By the heat one works in a suit without its pack; the others in overalls with a hard collar."""
    if EYE and cloth == 'rust':
        F = G(x, z, 0, 180 - a)
        men.person(F, lean=.16, hands=((.52, .44, 1.10), (-.52, .44, 1.10)), points=((.1, .9, -.3), (-.1, .9, -.3)), elbows=((1, -.6, .1), (-1, -.6, .1)), feet=((.15, -.08, 0), (-.14, .10, 0)), curl=(.6, .6), look=(.1, -.05), accent=('ochre', 'white'), seed=5.1)
        return
    F = G(x, z, 0, 180 - a)
    keep, body.FILE[0] = body.FILE[0], ''
    d = dict(hips=(0, 0, .93), lean=.14, hands=((.22, .42, 1.08), (-.22, .42, 1.08)), feet=((.13, .04, 0), (-.13, -.06, 0)), elbows=((1, -.5, -.4), (-1, -.5, -.4)), knees=((.1, 1, 0), (-.1, 1, 0)), fine=.009, cloth=cloth, cap='knit', beard=False, vest=None)
    d.update({k: v for k, v in kw.items() if k not in ('beard', 'vest')})
    men.soft(F, **d)
    body.FILE[0] = keep


def shed():
    """The hall: ribs of the war every five and a half metres, shells between them, light in long planes, a slit with the black sky, the desk of the hall in a capsule on the wall."""
    x0, x1, z0, z1, H = S.HALL
    yn, ys = -z0, -z1                      # the walls to the north and to the south
    for x in np.arange(x0, x1 + .1, 5.5):
        for y, s in ((ys, 1), (yn, -1)):
            leg([Vector((x, y + s * .2, -.2)), Vector((x, y + s * .35, H * .55)), Vector((x, y + s * 1.6, H - 1.6)), Vector((x, y + s * 5.0, H - .5))], .62, .80, 'slate')
            lightbar(wall((x, y + s * .82, H * .32), (0, s, 0)), .08, H * .34, 'work', .02)
        leg([Vector((x, ys + 4.6, H - .5)), Vector((x, (ys + yn) / 2, H - .1)), Vector((x, yn - 4.6, H - .5))], .55, .75, 'slate')
    n = int((x1 - x0) / 5.5)
    for i in range(n + 1):
        a = x0 + i * 5.5 + .42
        b = min(x1, x0 + (i + 1) * 5.5 - .42)
        if b - a < .8:
            continue
        for y, s in ((ys, 1), (yn, -1)):
            for z, k, m in ((1.55, 2.7, 'army2'), (4.45, 2.6, 'army')):
                shell(wall(((a + b) / 2, y + s * .10, z), (0, s, 0)), cut(b - a, k, .45), .16, m if (i * 3 + int(z)) % 7 else 'ochre', .04)
            for q in range(3):             # pipes run in the gap between the shells
                tube(('hv', 'water', 'steel')[q], (a - .4, y + s * (.18), 2.98 + q * .11), (b + .4, y + s * (.18), 2.98 + q * .11), .045, None, 8)
            slab('black', a, b, y - .1, y + .02, 6.0, 7.2, E4, .02)                              # the slit: outside it is always night
            K.rim('slate', cut(b - a, 1.3, .35), .14, .0, .22, wall(((a + b) / 2, y + s * .02, 6.6), (0, s, 0)), .06, .06, .03)
            shell(wall(((a + b) / 2, y + s * .85, 8.6), (0, s, -.55)), cut(b - a, 2.3, .4), .14, 'army2' if i % 2 else 'grey', .04)
        for k, y in enumerate(np.arange(ys + 6, yn - 5, 6.0)):                                    # the roof
            shell(wall(((a + b) / 2, y, H - .02), (0, 0, -1), (0, 1, 0)), cut(b - a, 5.7, .6), .12, 'slate' if (i + k) % 3 else 'army2', .04)
            if k % 2 == 0:
                lightbar(wall(((a + b) / 2, y, H - .30), (0, 0, -1), (0, 1, 0)), b - a - .8, .55, 'work', .03)
                LAMP('AREA', move((a + b) / 2, y, H - .5), 210, (1, .91, .78), size=1.8)
    for X, s in ((x0, 1), (x1, -1)):
        for y in np.arange(ys + 2.6, yn, 5.2):
            for z, k, m in ((1.55, 2.7, 'army2'), (4.45, 2.6, 'army'), (7.3, 2.6, 'grey')):
                if s < 0 and z < 3 and (abs(y - 44) < 3 or abs(y - 22) < 3):
                    continue
                shell(wall((X - s * .1, y, z), (s, 0, 0)), cut(5.0, k, .45), .16, m, .04)
            leg([Vector((X - s * .1, y + 2.6, -.2)), Vector((X + s * .1, y + 2.6, H * .6)), Vector((X + s * 1.2, y + 2.6, H - .4))], .5, .6, 'slate')
    slab('slate', x0 - .5, x1 + .5, ys - .5, yn + .5, H, H + .3, E4, .05)
    for z in (-14.0, -60.0):               # the bridge of the game, over everything: a robot that changes the dies hangs under it
        slab('ochre', x0, x1, -z - .18, -z + .18, 9.0, 9.4, E4, .04)
    leg([Vector((-9, 14, 9.9)), Vector((-9, 60, 9.9))], 1.1, .9, 'ochre')
    prism('slate', cut(1.8, 2.0, .4, -9, 25.0), 8.7, 9.5, E4)
    for q in (-1, 1):
        leg([Vector((-9 + q * .4, 25, 8.8)), Vector((-9 + q * 1.1, 25, 7.7)), Vector((-9 + q * .7, 25, 6.6))], .26, .30, 'white')
    lightbar(wall((-9, 25, 8.68), (0, 0, -1), (0, 1, 0)), 1.2, .2, 'amber', .02)
    # the desk of the hall: a capsule of the town's kind on the west wall, somebody looks down the line
    stage(4)
    for a in (-19.6, -12.0):
        capsule(a + 30.0, a + 37.2, yn - 6.6, 4.9, 3.3, 2, 'gauge', 'b', False, 'С', (None, None))
        LAMP('AREA', move(a + 33.6, yn - 3.6, 7.8), 90, (1, .84, .62), size=1.6)


def paint():
    """The floor is dark plates; each work has a frame of its own colour let into it, and the way of the chain is a pair of thin lights."""
    x0, x1, z0, z1 = S.LOOP
    for s in (-.75, .75):
        for a, b, c, d in ((x0 + 2.4, x1 - 2.4, z1 + s, z1 + s), (x0 + 2.4, x1 - 2.4, z0 + s, z0 + s)):
            slab('ochre', a, b, -d - .035, -c + .035, .0, .012, E4, .002)
        for a, c, d in ((x0 + s, z0 + 2.4, z1 - 2.4), (x1 + s, z0 + 2.4, z1 - 2.4)):
            slab('ochre', a - .035, a + .035, -d, -c, .0, .012, E4, .002)
    for at, side in S.PASS:
        for i in range(5):
            if side in 'sn':
                z = z1 if side == 's' else z0
                prism('work', cut(2.2, .16, .04, at, -(z - 1.2 + i * .6)), .0, .012, E4)
            else:
                x = x0 if side == 'w' else x1
                prism('work', cut(.16, 2.2, .04, x - 1.2 + i * .6, -at), .0, .012, E4)
    if EYE:
        X0, X1, Z0, Z1, _ = S.HALL
        for x in np.arange(X0, X1, 2.75):
            slab('black', x - .012, x + .012, -Z1, -Z0, .001, .004, E4, 0)
        for z in np.arange(Z0, Z1, 2.75):
            slab('black', X0, X1, -z - .012, -z + .012, .001, .004, E4, 0)


def traffic():
    """The aisle: carriers that take the ready things to the fitters, a board that keeps the pace, somebody on his way."""
    for x, y, a, n, st_ in ((-2.2, 25.6, -.52, 3, 9), (9.6, 23.9, -.50, 2, 5)):
        F = move(x, y) @ spin(a)
        prism('slate', cut(2.6, 1.5, .4), .12, .42, F)
        prism('army', cut(2.45, 1.35, .36), .42, .56, F)
        K.rim('work', cut(2.64, 1.54, .41), .03, .24, .29, F, .05, .05, .005)
        for s in (-1, 1):
            for q in (-.8, .8):
                tube('rubber', (q, s * .62, .16), (q, s * .74, .16), .16, F, 20)
        for i in range(n):
            hub(F @ move(-.78 + i * .78, 0, .78) @ spin(.4 * i), st_)
        prism('dark', cut(.34, .22, .05), -.02, .02, F @ wall((1.31, 0, .36), (1, 0, 0)))
        prism('green', cut(.22, .05, .01), .02, .025, F @ wall((1.31, 0, .36), (1, 0, 0)))
    F = move(-4.4, 25.2) @ spin(-1.75)
    keep, K.DETAIL[0] = K.DETAIL[0], 2
    men.walking(F, ('army', 'white'))
    K.DETAIL[0] = keep
    H = S.HALL[4]
    B = wall((8.5, 25.2, 5.9), (-.93, .36, 0))
    for s in (-1, 1):
        leg([B @ Vector((s * 1.8, 1.0, -.1)), B @ Vector((s * 1.8, H - 6.1, -.1))], .14, .18, 'slate')
    prism('slate', cut(4.6, 2.2, .35), -.16, .05, B)
    prism('black', cut(4.3, 1.9, .28), .05, .06, B)
    text('ШАГ', .30, 'work', B @ move(-1.45, .52, .065))
    text('35 с', .62, 'work', B @ move(-1.05, -.05, .065))
    text('НА СТЕНДЕ', .20, 'work', B @ move(1.05, .60, .065))
    for i in range(10):                    # the last ten: two have failed
        prism('red_line' if i in (3, 8) else 'green', cut(.26, .26, .05, .30 + (i % 5) * .37, .16 - (i // 5) * .40), .06, .064, B)
    lightbar(B @ move(0, -.78, .05), 3.6, .05, 'work', .01)


if EYE:
    _hall = hall_

    def hall_():
        _hall()
        traffic()
