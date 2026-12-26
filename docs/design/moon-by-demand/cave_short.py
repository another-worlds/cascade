"""A working that opens and falls in by itself, in five steps: the same cut of rock every time. Read by caves.py for its views short1 … short5, after cave_bubble.py.

To the left runs a way that is always there; to the right lies an old hollow with crystals. The rock settles, a crack opens between them, for some hours one can work, then it shuts.
"""
SH = int(VIEW[5]) if VIEW.startswith('short') else 0
K.SURF.update({'cutrock': ('#8c857d', .95, 0, 0, 0), 'cutdark': ('#6a635c', .95, 0, 0, 0), 'fresh': ('#d9d4cb', .8, 0, 0, 0)})
K.GLOW.update({'warn': ('#ff9a2a', 8), 'mark_': ('#ffe6b8', 5)})


def low_(x):
    base = .0 + .10 * N(x, 0, 0, .9)
    if x < -1.2:
        return base
    t = min(1, (x + 1.2) / 2.2)
    hollow = .35 - .55 * max(0, 1 - ((x - 4.4) / 2.6) ** 2) + .10 * N(x, 3, 0, 1.4)
    return base * (1 - t) + hollow * t


def up_(x):
    way = 2.75 - .5 * max(0, (-6.2 - x)) ** 2 * .2 + .12 * N(x, 7, 0, .9)
    gap = {1: .03, 2: .95, 3: 1.75, 4: 1.15, 5: .0}[SH]
    room = {1: 1.9, 2: 2.1, 3: 2.3, 4: 1.55, 5: .15}[SH]
    if x < -1.6:
        return way
    neck = low_(x) + gap + .10 * N(x, 11, 0, 2.0) * (gap > .1)
    hollow = low_(x) + max(gap, room * math.sqrt(max(0, 1 - ((x - 4.4) / 2.75) ** 2)))
    a = min(1, (x + 1.6) / .8)
    b = min(1, max(0, (x - 1.3) / 1.0))
    v = way * (1 - a) + (neck * (1 - b) + hollow * b) * a
    return max(low_(x), v) if x < 7.1 else low_(x)


def short():
    global gems
    n, X0, X1, top, bot, back = 260, -9.0, 9.0, 5.4, -2.2, 3.0
    X = [X0 + (X1 - X0) * i / n for i in range(n + 1)]
    lo, hi = [low_(x) for x in X], [max(low_(x), up_(x)) for x in X]
    put('cutrock', [(x, 0, h) for x, h in zip(X, hi)] + [(x, 0, top + .25 * N(x, 1, 0, .5)) for x in X], [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], None)
    put('cutrock', [(x, 0, bot) for x in X] + [(x, 0, h) for x, h in zip(X, lo)], [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], None)
    put('cutdark', [(X1, 0, bot), (X1, 6, bot), (X1, 6, top), (X1, 0, top)], [(0, 1, 2, 3)], None)
    put('cutdark', [(x, y, top + .25 * N(x, 1, 0, .5)) for y in (0, 6) for x in X], [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], None, True)
    m = 12                                  # the inside: floor, roof and the wall at the back
    for m_, H, s in (('grey_rock', lo, 1), ('grey_rock', hi, -1)):
        V = []
        for j in range(m + 1):
            y = back * j / m
            for i, x in enumerate(X):
                mid = (lo[i] + hi[i]) / 2
                k = math.sqrt(max(0, 1 - (j / m) ** 3))
                V.append((x, y, mid + (H[i] - mid) * k + .10 * N(x, y, s, 1.6) * min(1, hi[i] - lo[i]) * (j > 0)))
        put(m_, V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i)[::s] for j in range(m) for i in range(n) if hi[i] - lo[i] > .02], None, True)
    # the crack in the cut: white where the stone has just parted
    a, z = -1.4, 1.35
    P = [Vector((-1.25, -.012, up_(-1.25) if SH in (1, 5) else 2.0))]
    if SH in (1, 5):
        x, z = -1.5, 1.3
        P = [Vector((x, -.012, z))]
        while x < (2.2 if SH == 1 else 6.4):
            x += R.uniform(.22, .5)
            z += R.uniform(-.22, .20) - (.02 if SH == 1 else .06)
            P.append(Vector((x, -.012, z)))
        for p, q in zip(P, P[1:]):
            tube('fresh', p, q, .035 if SH == 1 else .055, None, 6)
            if R.random() < .5:
                e = p + Vector((R.uniform(.1, .4), 0, R.choice((-1, 1)) * R.uniform(.25, .6)))
                tube('fresh', p, e, .018, None, 6)
    if SH < 5:                             # what lies there
        for x, k in ((3.4, 1.0), (4.6, 1.3), (5.7, .8)):
            g = SH == 3
            gems(move(x, 1.6, low_(x)), 12 if not g or x > 4 else 5, .5 * k, .8 * k)
        LAMP('POINT', move(4.4, 1.2, low_(4.4) + 1.0), 60 if SH > 1 else 14, (.40, 1, .84), size=.3)
    lightbar(wall((-7.0, 2.2, 2.2), (0, -1, -.3)), 1.4, .12, 'line_w', .02)
    LAMP('AREA', beam((-5.4, .6, 2.4), (0, .2, -1)), 120, (1, .86, .66), size=1.2)
    L = lambda x: low_(x) + .02
    if SH == 1:                            # he has felt it in his soles
        suit(move(-3.4, 1.1, L(-3.4)) @ spin(-1.3), men.on_watch, 90)
        for r in (.45, .75, 1.05):
            K.rim('warn', [(r * math.cos(i * math.tau / 28), r * .45 * math.sin(i * math.tau / 28)) for i in range(28)], .035, .0, .02, move(-3.4, 1.0, L(-3.4)), .01, .01, .004)
    if SH == 2:                            # a lamp into the gap, a beacon at its edge
        suit(move(-2.3, 1.1, L(-2.3)) @ spin(-math.pi / 2), men.at_bench, 420)
        tube('slate', (-3.4, .5, L(-3.4)), (-3.4, .5, L(-3.4) + 1.0), .03, None, 8)
        box('mark_', (.14, .14, .18), move(-3.4, .5, L(-3.4) + 1.08), .03)
    if SH in (3, 4):                       # props with a gauge: green while the stone stands
        for x in (.4, 2.2, 3.7):
            h = up_(x) - low_(x)
            bend = .0 if SH == 3 else .22
            p, q = Vector((x, .7, low_(x))), Vector((x, .7, up_(x)))
            leg([p, (p + q) / 2 + Vector((bend, 0, 0)), q], .16, .16, 'ochre')
            for e, t in ((p, 1), (q, -1)):
                prism('slate', cut(.55, .55, .12), 0, .06 * t, Matrix.Translation(e))
            F = wall(tuple((p + q) / 2 + Vector((bend, -.10, .1))), (0, -1, 0))
            prism('dark', cut(.24, .34, .05), 0, .03, F)
            prism('green' if SH == 3 else 'warn', cut(.16, .10, .02, 0, .06), .03, .035, F)
    if SH == 3:
        suit(move(3.0, 1.5, L(3.0)) @ spin(-1.2), men.raking, 160)
        suit(move(-3.0, 1.0, L(-3.0)) @ spin(1.35), men.walking, 60, accent=('white', 'ochre'))
        cassette(move(-5.6, 1.4, L(-5.6)) @ spin(.2) @ Matrix.Scale(.72, 4), True, False)
        gems(move(-5.6, 1.4, L(-5.6) + .80), 18, .32, .18)
    if SH == 4:                            # small stones run to the way out; he leaves the box
        for i in range(60):
            x = R.uniform(-2.6, 6.0)
            q = R.uniform(.06, .26)
            box('grey_rock', (q, q * .8, q * .7), move(x, R.uniform(.1, 1.8), low_(x) + q * .3 + (R.random() ** 3) * max(0, up_(x) - low_(x) - .3)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-1, 1), 'X'), q * .1)
        suit(move(-3.6, 1.0, L(-3.6)) @ spin(1.5), men.walking, 60, accent=('white', 'ochre'))
        cassette(move(1.3, 1.6, L(1.3)) @ spin(.5) @ spin(.5, 'Y') @ Matrix.Scale(.6, 4), True, True)
    if SH == 5:                            # it is shut; the beacon stays, somebody listens at the pipe
        for i in range(46):
            x = R.uniform(-2.7, -1.2)
            q = R.uniform(.15, .6)
            box('grey_rock', (q, q * .8, q * .7), move(x, R.uniform(.2, 2.2), low_(x) + R.uniform(0, 1.0) * (x + 2.9)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.7, .7), 'X'), q * .1)
        tube('slate', (-3.2, .4, L(-3.2)), (-3.2, .4, L(-3.2) + 1.0), .03, None, 8)
        box('mark_', (.14, .14, .18), move(-3.2, .4, L(-3.2) + 1.08), .03)
        suit(move(-4.2, 1.2, L(-4.2)) @ spin(-1.4), men.counting, 60)
    for x, y, z, e in ((-14, -22, 16, 5200), (16, -18, 8, 2400)):
        LAMP('AREA', beam((x, y, z), (-x, -y, -z + 2)), e, (1, .96, .90), size=8)
    return None


for _i in range(1, 6):
    globals()['short%d' % _i] = short
