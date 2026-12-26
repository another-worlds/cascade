"""The cave «Пузырь» as a working place: read by caves.py for its view `bubble`.

A ball of gas in the lava has no floor, so the store stands in the middle of it on six legs that press on the wall. Crystals come up from «Соты» on a sled to the lower deck, are sorted by lamp,
go into cassettes and hang in a wheel round the mast: 24 places, each with its own tag and no name. The wheel turns the wanted cassette to the arm, the arm gives it to the lift, the lift goes out
through the hole in the top to «Иней». The metres are those of the ball: its middle is 0, its radii are 17, 17 and 13.5.
"""
import town_data as D  # noqa: E402
import town_rooms as TR  # noqa: E402

_k = {q: v for q, v in globals().items() if not q.startswith('__')}
_k.update({'__file__': os.path.join(ME, 'town_kit.py'), '__name__': 'kit', 'D': D, 'TR': TR, 'YC': D.YC, 'VIEW': 'hall', 'HALL': True, 'CUT': False, 'GROW': 5, 'have': lambda s: True, 'TA': 0, 'TB': 0, 'TC': 0, 'OLD_LOOK': False, 'standing': lambda *a, **q: None, 'crown': lambda x, y: 0})
exec(compile(open(os.path.join(ME, 'town_kit.py'), encoding='utf8').read(), 'town_kit.py', 'exec'), _k)
leg, krail, frame_x = _k['leg'], _k['rail'], _k['frame_x']
K.GLOW.update({'crystal': ('#7df0d8', 3.4), 'crystal2': ('#b9fff0', 1.4), 'tag': ('#8fe8ff', 5), 'violet_l': ('#9a7bff', 9)})
K.SURF.update({'smooth': ('#453f3d', .20, 0, 0, 0), 'gem': ('#5fd8c0', .06, .1, 0, 0)})
RX, RZ = 17.0, 13.5


def on_wall(a, z, inside=0.0):
    r = RX * math.sqrt(max(0, 1 - (z / RZ) ** 2)) - inside
    return Vector((r * math.cos(a), r * math.sin(a), z))


def gems(F, n, wide, big=.16):
    for _ in range(n):
        q = R.uniform(.4, 1) * big
        G = F @ move(R.uniform(-wide, wide), R.uniform(-wide, wide) * .7, 0) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.5, .5), 'X') @ spin(R.uniform(-.5, .5), 'Y')
        P = [(q * .28 * math.cos(i * math.tau / 6), q * .28 * math.sin(i * math.tau / 6)) for i in range(6)]
        loft('crystal' if R.random() < .35 else 'gem', [[(x, y, 0) for x, y in P], [(x, y, q * 1.3) for x, y in P], [(x * .08, y * .08, q * 1.75) for x, y in P]], G, closed=True, caps=True)


def cassette(F, full=True, lid=True, m='white'):
    """What crystals travel in: a box with cut corners, a slit that shows whether there is something inside."""
    prism('slate', cut(1.5, 1.15, .26), 0, 1.25, F)
    for y, s in ((-.585, -1), (.585, 1)):
        shell(F @ wall((0, y, .62), (0, s, 0)), cut(1.12, .95, .16), .07, m, .02)
        if full:
            prism('crystal', cut(.62, .07, .02, 0, .22), .07, .078, F @ wall((0, y, .62), (0, s, 0)))
    for x, s in ((-.76, -1), (.76, 1)):
        shell(F @ wall((x, 0, .62), (s, 0, 0)), cut(.72, .95, .14), .06, 'ochre' if m == 'white' else 'grey', .02)
    if lid:
        prism('dark', cut(1.4, 1.05, .24), 1.25, 1.36, F)


def bubble():
    n, k = 420, 210                        # the lava ran down the inside of the ball and froze in folds; small bubbles left dents
    dents = [(R.uniform(0, math.tau), R.uniform(-.75, .9), R.uniform(.05, .16)) for _ in range(46)]

    def skin_(i, j):
        a, t = math.tau * i / n, math.pi * j / k
        p = Vector((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
        q = 1 + .010 * math.sin(26 * t + 5 * N(p.x, p.y, p.z, 1.6)) + .012 * N(p.x, p.y, p.z, 3.0)
        for b, z, w in dents:
            c = Vector((math.sqrt(1 - z * z) * math.cos(b), math.sqrt(1 - z * z) * math.sin(b), z))
            d = (p - c).length / w
            if d < 1:
                q += w * .42 * (1 - d * d) ** .5
        return q
    r = (RX, RX, RZ)
    hole = lambda i, j: j < 19 or (j > 176 and 248 < i < 311 and j < 195)                     # the way out above, the gate of «Соты» below
    S_ = [[skin_(i, j) for i in range(n)] for j in range(k + 1)]
    V = [(S_[j][i] * r[0] * math.sin(math.pi * j / k) * math.cos(math.tau * i / n), S_[j][i] * r[1] * math.sin(math.pi * j / k) * math.sin(math.tau * i / n), S_[j][i] * r[2] * math.cos(math.pi * j / k)) for j in range(k + 1) for i in range(n)]
    put('smooth', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k) for i in range(n) if not hole(i, j)], None, True)
    V8 = lambda q, o=.5: [(q * math.cos((i + o) * math.tau / 8), q * math.sin((i + o) * math.tau / 8)) for i in range(8)]
    ZA, ZB = -4.6, -11.0                   # the wheel's deck, the deck where one sorts
    # the mast, its lift, the light in its corners
    for px, py in V8(1.90):                # wide enough for a cassette to go in sideways: 1.25 metres between two posts
        a = math.atan2(py, px)
        prism('slate', [(-.10, -.09), (.12, -.09), (.12, .09), (-.10, .09)], -13.3, 13.2, move(px, py) @ spin(a))
        slab('line', .12, .135, -.02, .02, -12.5, 12.5, move(px, py) @ spin(a), .002)
    for z in np.arange(-12.5, 13, 2.4):
        K.rim('grey', V8(2.17), .32, z, z + .30, E4, .05, .05, .04)
    prism('ochre', V8(1.62), 3.4, 3.6, E4)
    prism('ochre', V8(1.62), 5.7, 5.9, E4)
    cassette(move(0, 0, 3.6) @ spin(.3))
    for a, word, way_up in ((-1.05, 'ИНЕЙ', True), (-2.2, 'СОТЫ', False), (.4, 'ИНЕЙ', True)):       # where the lift goes: a plate on the mast at the height of the eyes
        F = wall((2.36 * math.cos(a), 2.36 * math.sin(a), ZA + 2.75), (math.cos(a), math.sin(a), 0))
        prism('slate', cut(1.5, 1.05, .2), -.12, .04, F)
        prism('black', cut(1.38, .93, .17), .04, .05, F)
        text('ИНЕЙ', .20, 'name', F @ move(-.20, .22, .055))
        prism('tag', [(-.12, -.09), (.12, -.09), (0, .12)], .05, .055, F @ move(.45, .22, 0))
        text('СОТЫ', .20, 'name', F @ move(-.20, -.10, .055))
        prism('amber', [(-.12, .09), (0, -.12), (.12, .09)], .05, .055, F @ move(.45, -.10, 0))
        text('17 ИЗ 24', .13, 'name', F @ move(0, -.36, .055))
    # six legs that press on the wall; a gauge on each: the ball gives a sound when the load moves
    for i in range(6):
        a = (i + .5) * math.tau / 6
        for z0, z1 in ((ZA - .3, -9.2), (ZA + 5.0, 8.2)):
            p, q = Vector((5.0 * math.cos(a), 5.0 * math.sin(a), z0)), on_wall(a, z1, .35)
            leg([p, p.lerp(q, .55), q], .44, .44)
            e = (q - p).normalized()
            up = (Vector((0, 0, 1)) - e * e.z).normalized()
            for s in (1, -1):
                shell(wall(p.lerp(q, .5) + up * s * .23, up * s, e), cut(.46, (q - p).length * .5, .10), .07, 'white' if i % 3 else 'ochre', .02)
            nrm = Vector((q.x / RX ** 2, q.y / RX ** 2, q.z / RZ ** 2)).normalized()
            F = wall(q + nrm * .1, -nrm)
            prism('slate', cut(1.9, 1.9, .55), -.1, .16, F)
            prism('rubber', cut(1.6, 1.6, .45), -.25, -.1, F)
            prism('green' if i != 2 else 'amber', cut(.34, .10, .03, 0, .62), .16, .17, F)
    # the wheel: a ring of places on the deck, it turns
    K.rim('deck', V8(9.8), 3.6, ZA - .14, ZA, E4, .2, .2, .03)
    K.rim('slate', V8(9.95), .35, ZA - .42, ZA + .04, E4, .1, .1, .06)
    K.rim('slate', V8(6.4), .30, ZA - .42, ZA + .04, E4, .1, .1, .06)
    for i in range(8):
        a, b = V8(9.7)[i], V8(9.7)[(i + 1) % 8]
        krail((*a, ZA), (*b, ZA), 1.05)
        m = (i + 1) * math.tau / 8
        lightbar(wall((9.24 * math.cos(m), 9.24 * math.sin(m), ZA - .2), (math.cos(m), math.sin(m), 0)), 6.2, .08, 'line', .02)
        for t in (i * math.tau / 8 + math.pi / 8,):
            leg([Vector((2.05 * math.cos(t), 2.05 * math.sin(t), ZA - 1.4)), Vector((6.3 * math.cos(t), 6.3 * math.sin(t), ZA - .3))], .34, .40)
    for z in (ZA + 5.2, ZA + 2.1):
        K.rim('slate', [(4.9 * math.cos(i * math.tau / 24), 4.9 * math.sin(i * math.tau / 24)) for i in range(24)], .34, z, z + .30, E4, .1, .1, .06)
        K.rim('ochre', [(4.98 * math.cos(i * math.tau / 24), 4.98 * math.sin(i * math.tau / 24)) for i in range(24)], .08, z + .06, z + .22, E4, .02, .02, .01)
    gone = {(5, 0), (9, 0), (10, 0), (17, 0), (6, 1), (7, 1), (15, 1), (19, 1), (20, 1), (2, 1)}
    for row, z in enumerate((ZA + .55, ZA + 3.55)):
        for i in range(12):
            a = (i + .5 * row) * math.tau / 12
            F = move(4.15 * math.cos(a), 4.15 * math.sin(a), z) @ spin(a + math.pi / 2)
            for s in (-1, 1):              # the arms of the place
                leg([F @ Vector((s * .84, .5, 1.62)), F @ Vector((s * .84, -.2, 1.45)), F @ Vector((s * .84, -.55, .55))], .09, .14, 'steel')
            tag = F @ wall((0, -.66, 1.56), (0, -1, 0))
            prism('dark', cut(.62, .22, .05), -.03, .0, tag)
            if (i + row * 12, row) in gone or (i, row) in gone:
                prism('red', cut(.50, .03, .008), .0, .004, tag)
                continue
            prism('tag', cut(.50, .12, .02), .0, .004, tag)
            text(str(11 + (i * 37 + row * 53) % 88), .11, 'black', tag @ move(0, 0, .006))
            cassette(F, True, True, ('white', 'white', 'army', 'white', 'grey')[(i * 3 + row) % 5])
    # the arm that takes a cassette out of the wheel
    A = [Vector((1.8, -1.35, ZA + 7.4)), Vector((3.7, -3.4, ZA + 8.0)), Vector((5.6, -4.9, ZA + 7.0)), Vector((5.9, -4.9, ZA + 5.4))]
    for p, q in zip(A, A[1:]):
        leg([p, q], .36, .42, 'white')
        prism('ochre', cut(.6, .6, .16), -.28, .28, Matrix.Translation(q) @ spin(math.pi / 2, 'X'))
    G = Matrix.Translation(A[-1]) @ spin(.6)
    for s in (-1, 1):
        leg([G @ Vector((s * .1, 0, -.2)), G @ Vector((s * .85, 0, -.35)), G @ Vector((s * .85, 0, -1.3))], .10, .16, 'steel')
    cassette(G @ move(0, 0, -1.75), True, True, 'white')
    lightbar(G @ wall((0, -.3, -.12), (0, -1, 0)), .5, .09, 'amber', .02)
    # the open cassette by the rail and who looks at it
    C = move(6.55, -4.5, ZA) @ spin(.62)
    cassette(C, True, False)
    prism('dark', cut(1.4, 1.05, .24), .0, .11, C @ move(1.15, .1, .52) @ spin(-1.1, 'Y'))
    gems(C @ move(0, 0, 1.12), 60, .5, .30)
    LAMP('POINT', C @ move(0, 0, 1.85), 75, (.40, 1, .84), size=.25)
    # the lower deck: the sled from «Соты», the table with the violet lamp
    prism('deck', V8(6.4), ZB - .15, ZB, E4)
    K.rim('slate', V8(6.55), .35, ZB - .45, ZB + .03, E4, .1, .1, .06)
    for i in range(8):
        if i in (4, 5):
            continue
        a, b = V8(6.35)[i], V8(6.35)[(i + 1) % 8]
        krail((*a, ZB), (*b, ZB), 1.0)
    for i in range(6):
        prism('ochre' if i % 2 else 'black', cut(.9, .22, .05, -3.6 + i * .3, -5.7 + i * .1), ZB, ZB + .012, E4)
    T_ = move(2.9, -2.6, ZB) @ spin(.7)
    prism('slate', cut(2.6, 1.0, .2), 0, .82, T_)
    prism('grey', cut(2.7, 1.1, .22), .82, .92, T_)
    gems(T_ @ move(-.4, 0, .92), 34, .5, .20)
    gems(T_ @ move(.8, 0, .92), 12, .2, .16)
    leg([T_ @ Vector((-1.1, .4, .9)), T_ @ Vector((-1.1, .4, 2.0)), T_ @ Vector((-.2, .1, 2.2))], .07, .09, 'slate')
    lightbar(T_ @ wall((-.1, .0, 2.14), (0, 0, -1), (0, 1, 0)), .8, .16, 'violet_l', .02)
    LAMP('AREA', T_ @ move(-.1, 0, 2.1), 130, (.60, .45, 1), size=.7)
    for i, (x, y) in enumerate(((-2.6, -2.9), (-3.6, -1.5), (-1.2, 3.9), (.4, 4.4), (1.9, 4.1))):
        cassette(move(x, y, ZB) @ spin(i * .5), i < 2, i != 0, ('grey', 'white', 'army')[i % 3])
    # who lives here: a tent under the wheel, a lamp, a hood of air, the tally on the mast
    W = move(6.3, 4.6, ZA) @ spin(math.pi - .1)
    loft('hv', [[(x, y, z) for x, z in ((-.95, 0), (-.85, .75), (-.45, 1.25), (.45, 1.25), (.85, .75), (.95, 0))] for y in (-1.5, -1.4, 1.4, 1.5)], W, closed=True, caps=True)
    prism('line_w', cut(.7, .8, .2, 0, .52), 1.502, 1.51, W @ wall((0, 0, 0), (0, 1, 0)))
    for y in (-1.0, 0, 1.0):
        tube('slate', (-1.0, y, .02), (-.47, y, 1.30), .03, W, 6)
        tube('slate', (-.47, y, 1.30), (.47, y, 1.30), .03, W, 6)
        tube('slate', (.47, y, 1.30), (1.0, y, .02), .03, W, 6)
    prism('red_paint', cut(.46, .62, .09), 0, .16, move(8.3, 2.0, ZA + .4) @ wall((0, 0, 0), (-1, -.3, 0)))
    for q in range(3):
        hose('hv' if q == 0 else 'cable', [on_wall(2.7, -7.5, .1), on_wall(2.7, -5.0, .6), Vector((-9.4, 3.4, ZA + .2 + q * .05)), Vector((-6.8, 2.6 + q * .1, ZA + .06))], .05 - q * .01, None, 8)
    # people: one at the open box, one with a gun at the rail, one sorts, one goes up
    suit(move(7.55, -3.35, ZA) @ spin(2.45), men.counting, 60)
    suit(move(8.35, .5, ZA) @ spin(-math.pi / 2 - .5), men.on_watch, 200)
    suit(T_ @ move(-.2, -1.0, 0), men.at_bench, 20)
    suit(move(-3.0, -4.4, ZB) @ spin(2.2), men.walking, 40, accent=('army', 'slate'))
    suit(move(-1.6, -7.9, ZA) @ spin(1.9), men.walking, 40, accent=('white', 'ochre'))
    for a, z in ((.55, -1.0), (1.05, 1.5), (.15, 2.5), (1.5, -2.5)):            # lamps low on the wall: they show its folds
        p = on_wall(a, z, .5)
        t = Vector((-math.sin(a), math.cos(a), 0))
        lightbar(wall(p, (-math.cos(a), -math.sin(a), 0)), 1.2, .14, 'line', .03)
        LAMP('AREA', beam(tuple(p - Vector((math.cos(a), math.sin(a), 0)) * .5), (t.x + math.cos(a) * .35, t.y + math.sin(a) * .35, .5)), 130, (.55, .84, 1), size=.5)
    # light: from the mast on to the smooth wall, from the gate below
    for i in range(6):
        a = i * math.tau / 6
        LAMP('AREA', beam((1.9 * math.cos(a), 1.9 * math.sin(a), 9.5), (math.cos(a), math.sin(a), -.25)), 520 if i in (0, 1, 3) else 160, (.62, .80, 1), size=1.6)
        LAMP('AREA', beam((5.6 * math.cos(a), 5.6 * math.sin(a), ZA + 5.6), (math.cos(a) * .6, math.sin(a) * .6, -1)), 230, (1, .90, .76), size=1.0)
        LAMP('AREA', beam((8.0 * math.cos(a), 8.0 * math.sin(a), ZA - .6), (math.cos(a) * .5, math.sin(a) * .5, -1)), 260, (1, .70, .42), size=1.2)
    return (2.6, -8.45, ZA + 1.80), (4.0, 1.0, ZA + 2.55), 100, 1.45


def work(ZB=-11.0):
    """What tells the way of the thing on the lower deck: raw rock on the sled by the gate, the table, a cassette half full, the lift that waits, the board on the mast."""
    # the board on the mast, turned to the table
    a = -.55
    F = wall((2.42 * math.cos(a), 2.42 * math.sin(a), ZB + 2.75), (math.cos(a), math.sin(a), .08))
    prism('slate', cut(2.5, 1.45, .28), -.16, .05, F)
    prism('black', cut(2.34, 1.29, .24), .05, .06, F)
    text('КРИСТАЛЛЫ', .24, 'name', F @ move(0, .42, .065))
    for i in range(24):                    # the wheel as lamps: full, empty
        prism('tag' if i % 24 not in (2, 5, 9, 10, 15, 17, 20) else 'dark', cut(.135, .16, .03, -.97 + (i % 12) * .176, .13 - (i // 12) * .21), .06, .064, F)
    text('ИНЕЙ', .17, 'name', F @ move(-.72, -.42, .065))
    prism('tag', [(-.09, -.07), (.09, -.07), (0, .09)], .06, .065, F @ move(-.28, -.42, 0))
    text('СОТЫ', .17, 'name', F @ move(.42, -.42, .065))
    prism('amber', [(-.09, .07), (0, -.09), (.09, .07)], .06, .065, F @ move(.86, -.42, 0))
    # the lift stands at the deck with a cassette on it
    V = [(1.62 * math.cos((i + .5) * math.tau / 8), 1.62 * math.sin((i + .5) * math.tau / 8)) for i in range(8)]
    prism('ochre', V, ZB + .02, ZB + .16, E4)
    cassette(move(0, 0, ZB + .16) @ spin(.3), True, True, 'white')
    # a cassette by the table, half full, its lid against it
    C = move(4.35, -1.15, ZB) @ spin(.75)
    cassette(C, True, False, 'white')
    gems(C @ move(0, 0, 1.05), 26, .42, .24)
    prism('dark', cut(1.4, 1.05, .24), .0, .11, C @ move(.05, .78, .50) @ spin(-1.25, 'X'))
    # the sled from «Соты» with lumps of rock, crystals in them
    S_ = move(-3.3, -4.0, ZB + .10) @ spin(.35)
    for s in (-.55, .55):
        leg([S_ @ Vector((-1.6, s, .35)), S_ @ Vector((-1.3, s, .02)), S_ @ Vector((1.3, s, .02)), S_ @ Vector((1.7, s, .30))], .12, .10, 'steel')
    prism('ochre', cut(2.7, 1.4, .2), .10, .24, S_)
    for i in range(16):
        q = R.uniform(.25, .60)
        box('dark_rock', (q, q * .8, q * .7), S_ @ move(R.uniform(-1.0, 1.0), R.uniform(-.45, .45), .30 + q * .3 + (i > 9) * .30) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.5, .5), 'X'), q * .12)
    gems(S_ @ move(0, 0, .55), 22, .8, .20)
    # tools and the bin for the empty rock
    prism('grey', cut(1.1, .9, .15, 1.0, -4.9), ZB, ZB + .75, E4)
    for i in range(14):
        q = R.uniform(.12, .28)
        box('dark_rock', (q, q * .8, q * .7), move(1.0 + R.uniform(-.35, .35), -4.9 + R.uniform(-.25, .25), ZB + .78 + q * .2) @ spin(R.uniform(0, 3)), q * .1)
    T_ = move(2.9, -2.6, ZB) @ spin(.7)
    for i, (x, m) in enumerate(((.35, 'ochre'), (.52, 'steel'), (.66, 'red_paint'))):
        prism(m, cut(.06, .38, .01, x, -.32), .92, .96, T_)
    for q in range(3):                     # pipes of the lift go down one corner of the mast
        tube(('hv', 'water', 'steel')[q], (2.28, .55 + q * .12, ZB), (2.28, .55 + q * .12, 13), .05, None, 8)
    suit(move(-2.2, -3.1, ZB) @ spin(-1.9), men.at_bench, 60)
    LAMP('AREA', beam((-3.4, -3.4, ZB + 3.6), (0, -.1, -1)), 150, (1, .82, .60), size=.8)
    LAMP('AREA', beam((3.9, -1.0, ZB + 3.8), (0, 0, -1)), 110, (1, .88, .72), size=.8)


def bubble_cut():
    """The same place with the near half of the stone taken away: who holds what."""
    bubble()
    work()
    for (m, s), v in K.HEAP.items():
        if m == 'smooth':
            V = np.concatenate(v['v'])
            v['f'] = [f for f in v['f'] if V[list(f)][:, 1].mean() > -.2]
    n = 96                                  # the stone round it, cut flat
    ring = lambda q: [(q * RX * math.cos(i * math.tau / n), -.25, q * RZ * math.sin(i * math.tau / n)) for i in range(n)]
    a, b = ring(1.0), ring(1.16)
    gap = lambda i: (22 <= i <= 25) or (64 <= i <= 67)          # the ways: up to «Иней», down to «Соты»
    put('cutrock', a + b, [(i, (i + 1) % n, n + (i + 1) % n, n + i)[::-1] for i in range(n) if not gap(i)], None)
    return None


K.SURF['cutrock'] = ('#8c857d', .95, 0, 0, 0)


def bubble_low():
    """From the deck where one sorts: the sled from «Соты», the table, the wheel overhead, the mast that goes out through the top."""
    bubble()
    work()
    return (5.45, -3.25, -11.0 + 1.85), (-1.2, .3, -11.0 + 3.0), 100, 1.75
