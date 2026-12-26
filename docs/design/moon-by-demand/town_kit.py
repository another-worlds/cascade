"""How the town «Подвес» is built: ribs that hold the vault, capsules on keels, mains over the roofs, light in planes. Read by town.py after its own helpers; it takes the place of
the slats, cloth and bulbs of the first look, which Alex called a cave of the nineteenth century.

The capsule. It goes down a round shaft 5.8 metres wide, so it comes in two halves, 3.0 by 3.4 by 7.5 metres, let down on end and bolted along the ridge: the front half is the
street with windows and a door, the back half is pipes, beds and stores. The cave holds the air, but rock cracks: so every capsule shuts by itself when the pressure falls.
The section is that of the cab of the «Обоз»: a skirt drawn in, a belt that stands out, a leaning window, a brow with a line of light, a roof with two slopes.
"""
PAL = {1: ('hull', 'grey', 'rust'), 2: ('army', 'army2', 'slate'), 3: ('hull', 'grey', 'slate'), 4: ('white', 'grey', 'ochre'), 5: ('grey', 'slate', 'ochre')}
K.SURF.update({'lining': ('#b7b1a4', .7, 0, 0, 0), 'lining2': ('#7f8875', .7, 0, 0, 0), 'lining5': ('#6d7276', .6, .1, 0, 0), 'timber': ('#8d8579', .45, 0, 0, 0), 'deck': ('#33393e', .55, .35, 0, 0)})
K.GLOW.update({'beacon': ('#ff7a18', 14), 'name': ('#fff1dc', 6.5), 'line': ('#dcecff', 5.0), 'line_w': ('#ffd2a0', 5.5), 'panel_c': ('#d6e6ff', 5.0)})
K.PAINT.update({'lining5'})
WIDE_EYE = ('homes_1', 'homes_2', 'canteen', 'school', 'office', 'clinic', 'kitchen', 'garden', 'gauge')     # rooms people live in look at the street; barracks have slits, stores have none
SHUT = ('refuge', 'arms', 'store')
LETTER = {'A': 'А', 'B': 'Б', 'C': 'В'}


K.SURF.update({'tint_a': ('#b7a588', .5, 0, 0, 0), 'tint_b': ('#8da096', .5, 0, 0, 0), 'tint_c': ('#a3b0b8', .5, 0, 0, 0), 'tint_d': ('#b58a70', .5, 0, 0, 0), 'tint_e': ('#c4b7a6', .5, 0, 0, 0)})
K.PAINT.update({'tint_a', 'tint_b', 'tint_c', 'tint_d', 'tint_e'})
K.GLOW.update({'s_amber': ('#ffb04a', 5.5), 's_green': ('#7dffb0', 4.0), 's_cyan': ('#7fdcff', 5.0), 's_rose': ('#ff9a8a', 4.5)})
# Each house is clad by what it is for: families in smooth painted plates of their own colour, barracks in the ribs of the army, stores in armour laid like tiles, public rooms in plates with cut corners.
SKIN = {'homes_1': 'smooth', 'homes_2': 'smooth', 'bath': 'smooth', 'bar_a': 'rib', 'bar_b': 'rib', 'lamps': 'rib', 'suits': 'rib', 'refuge': 'tile', 'arms': 'tile', 'store': 'tile', 'gauge': 'tile'}
TINT = ('tint_a', 'white', 'tint_b', 'tint_e', 'tint_c', 'tint_d')
SIGN = {'school': ('ШКОЛА', 's_cyan'), 'canteen': ('СТОЛОВАЯ', 's_amber'), 'kitchen': ('КУХНЯ', 's_amber'), 'office': ('КОНТОРА', 'name'), 'clinic': ('ЛАЗАРЕТ', 's_green'), 'lamps': ('ЖЕТОНЫ', 'name'), 'suits': ('СКАФАНДРЫ', 'name'),
        'bath': ('БАНЯ', 's_rose'), 'garden': ('ОГОРОД', 's_green'), 'store': ('ЗАПАС', 'name'), 'gauge': ('ДАВЛЕНИЕ', 's_cyan'), 'refuge': ('УБЕЖИЩЕ', 's_green'), 'bar_a': ('КАЗАРМА А', 'name'), 'bar_b': ('КАЗАРМА Б', 'name')}


def round_(w, h, r, n=4):
    """A plate with round corners."""
    r = min(r, w * .45, h * .45)
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return out


def clad(F, w, h, c, th, m, lip, style):
    """One field of a wall by the kind of its house."""
    if style == 'smooth':
        shell(F, round_(w, h, .22), th, m, lip)
    elif style == 'rib' and h > .3:        # pressed ribs, as on the first cells of the war
        prism('dark', cut(w, h, .04), -.03, .02, F)
        n = max(2, int(w / .30))
        for i in range(n):
            x = -w / 2 + w * (i + .5) / n
            prism(m, [(x - w / n * .36, -h / 2 + .03), (x + w / n * .36, -h / 2 + .03), (x + w / n * .24, h / 2 - .03), (x - w / n * .24, h / 2 - .03)], .0, th * 1.15, F)
    elif style == 'tile' and h > .3:       # armour in rows, each over the next one
        n = max(1, round(h / .42))
        for i in range(n):
            y = -h / 2 + h * (i + .5) / n
            G = F @ move(0, y, .02) @ spin(-.09, 'X')
            for s in ((-1, 1) if (i % 2 and w > 1.4) else (0,)):
                prism(m, cut(w / (2 if s else 1) - .05, h / n * 1.10, .05, s * w / 4, 0), .0, th * .9, G)
    else:
        shell(F, cut(w, h, c), th, m, lip)


def blade(x, y, z, word, m, s=1):
    """A sign that stands out over the street: read by whoever walks along it, from both sides."""
    w = .20 * len(word) + .34
    slab('slate', x - .05, x + .05, y - w - .1, y + .55, z + .50, z + .57, E4, .01)
    for q in (-1, 1):
        F = wall((x + q * .07, y - w / 2, z + .22), (q, 0, 0))
        prism('slate', cut(w, .46, .10), -.07, .0, F)
        prism('black', cut(w - .07, .39, .08), .0, .006, F)
        text(word, .235, m, F @ move(0, .005, .012))


def frame_x(X, y, z):
    """x of the frame goes north, y up, z east: for outlines that lie across the street."""
    return Matrix(((0, 0, 1, X), (1, 0, 0, y), (0, 1, 0, z), (0, 0, 0, 1)))


def section(h):
    """The capsule across: (north of its front, over its floor), clockwise from the foot of the front."""
    return [(.60, -.34), (-.02, .06), (-.44, 1.00), (-.06, h - .62), (.62, h + .06), (1.5, h + .30), (4.5, h + .30), (5.5, h - .05), (6.0, h - 1.1), (6.0, .45), (5.3, -.34)]


def facet(X, y0, z, a, b):
    """The frame of one side of the section: x east, y up along the side, z outwards."""
    dy, dz = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dy, dz)
    dy, dz = dy / L, dz / L
    return Matrix(((1, 0, 0, X), (0, dy, -dz, y0 + (a[0] + b[0]) / 2), (0, dz, dy, z + (a[1] + b[1]) / 2), (0, 0, 0, 1))), L


def rail(p, q, h=1.0, m='slate', step=1.5):
    """A barrier: blades that lean out, a low shield, a flat hand rail with a line of light under it."""
    p, q = Vector(p), Vector(q)
    d = q - p
    n = max(1, int(d.length / 2.2))
    u = d.normalized()
    F = Matrix(((u.x, 0, u.y, 0), (u.y, 0, -u.x, 0), (u.z, 1, 0, 0), (0, 0, 0, 1))) if abs(u.z) < .02 else None
    for i in range(n + 1):
        a = p.lerp(q, i / n)
        if F:
            prism('slate', [(-.05, -.12), (.05, -.12), (.03, h), (-.03, h)], -.05, .05, Matrix.Translation(a) @ F)
        else:
            tube('slate', a, a + Vector((0, 0, h)), .035, None, 6)
    top_ = Vector((0, 0, h))
    if F:
        G = Matrix.Translation(p + d / 2) @ F
        L = d.length
        prism('grey', cut(L, .10, .03, 0, h), -.09, .09, G)
        prism('line_w', cut(L - .2, .022, .004, 0, h - .062), -.03, .03, G)
        for i in range(n):
            w = L / n
            prism('slate' if i % 6 else 'grey', cut(w - .16, .40, .09, -L / 2 + w * (i + .5), .30), -.018, .018, G)
        tube('steel', p + Vector((0, 0, h * .72)), q + Vector((0, 0, h * .72)), .016, None, 6)
    else:
        for k in (h, h * .55):
            tube('grey', p + top_ * k / h, q + top_ * k / h, .035, None, 6)


def deck(x0, x1, y0, y1, z, lit=-1):
    """A street: dark plates on two edge beams, a line of light along its edge."""
    n = max(1, round((x1 - x0) / 2.4))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        prism('deck', cut(b - a - .03, y1 - y0 - .22, .10, (a + b) / 2, (y0 + y1) / 2), z - .05, z, E4)
        slab('slate', a, a + .12, y0 + .05, y1 - .05, z - .26, z - .06, E4, .02)
    for y, s in ((y0, -1), (y1, 1)):
        prism('slate', [(-.02, -.34), (.10, -.30), (.14, -.12), (.10, .03), (-.02, .03)] if s > 0 else [(.02, -.34), (.02, .03), (-.10, .03), (-.14, -.12), (-.10, -.30)], x0, x1, frame_x(0, y, z))
        if s == lit or lit == 0:
            slab('line', x0 + .1, x1 - .1, y + s * .135 - .01, y + s * .135 + .01, z - .15, z - .10, E4, .002)


def above(x, row, z):
    """What a hanger is made fast to: the keel of the house over this one, or the rock."""
    L = [(D.TIERS[r[4]], r[2], r[3]) for r in (D.ROOMS if row == 'b' else D.SOUTH) if r[4] in D.TIERS and (row != 'b' or r[5] == 'b')]
    up = [t for t, a, b in L if a - .4 < x < b + .4 and t > z + 1]
    return min(up) - .62 if up else None


def hanger(x, y, z, row, base):
    """A flat bar with a gauge of its pull: green while the load is right."""
    t = above(x, row, base)
    end = t if t else crown(x, y)
    slab('slate', x - .10, x + .10, y - .035, y + .035, z, end, E4, .01)
    k = z + (end - z) * .42 if end - z > 2 else z + .5
    prism('ochre', cut(.34, .52, .10), -.09, .09, wall((x, y, k), (0, -1, 0)))
    prism('green', cut(.05, .16, .02), .09, .095, wall((x, y, k), (0, -1, 0)))
    if not t:
        prism('slate', cut(1.3, 1.3, .38, x, y), end - .45, end + .4, E4)
        prism('grey', cut(.8, .8, .22, x, y), end - .62, end - .42, E4)


def hang(x0, x1, y0, y1, z, h, n=2):
    row = 'b' if y0 > YC else 'f'
    for i in range(n):
        x = x0 + .12 + (x1 - x0 - .24) * i / (n - 1)
        for y in (y0 + 1.5, y0 + 4.5):
            hanger(x, y, z + h + .30, row, z)


def bulkhead(X, y0, z, h, s, pal, number=None, big=.9):
    """The end of a capsule: a plate, a smaller shell on it, its number, a line of light, the couplings of the mains."""
    P = section(h)
    I = K.inset(P, .30)
    prism('slate', I, -.05, .05, frame_x(X, y0, z))
    F = wall((X + s * .05, y0 + 2.7, z + h * .50), (s, 0, 0))
    q = 1 if s > 0 else -1                 # which way the street lies in this frame
    shell(F, cut(4.1, h * .60, (.5, .5, .7, .7)), .09, pal[0], .03)
    shell(F @ move(0, -h * .42, 0), cut(4.4, .34, .10), .07, pal[2] if pal[2] != 'slate' else pal[1], .02)
    shell(F @ move(0, h * .41, 0), cut(3.6, .30, .10), .07, pal[1], .02)
    if number:
        text(number, big, 'dark', F @ move(q * -.55, 0, .105))
    lightbar(F @ move(-q * 2.32, 0, .02), .09, h * .52, 'line_w', .02)
    for k in (.55, 1.0):
        prism('dark', cut(.30, .30, .08), 0, .16, F @ move(q * (1.0 + k), -h * .12, .08))
        prism('green' if k < 1 else 'line_w', cut(.10, .05, .01), .16, .165, F @ move(q * (1.0 + k), -h * .12, .08))


def nose(X, y0, z, h, s, pal, long_=1.7):
    """The glazed end of a row that looks along the street, like the cab of the train: whoever lives there keeps the watch of the row."""
    P = section(h)
    c = (2.75, 1.45)
    Q = [(c[0] + (a - c[0]) * .70 + .10, c[1] + (b - c[1]) * .74) for a, b in P]
    n = len(P)
    A = [Vector((X, y0 + a, z + b)) for a, b in P]
    B = [Vector((X + s * long_, y0 + a, z + b)) for a, b in Q]
    for i in range(n):
        j = (i + 1) % n
        q = [A[i], A[j], B[j], B[i]]
        clear = i in (1, 2, 3, 4)
        m = sum(q, Vector()) / 4
        g = [m + (v - m) * .93 for v in q]
        out = Vector((s * .35, (P[i][0] + P[j][0]) / 2 - c[0], (P[i][1] + P[j][1]) / 2 - c[1])).normalized() * .05
        f = [(0, 1, 2, 3), (3, 2, 1, 0)]
        if clear:
            put('pane', g, f[:1], None)
        else:
            put('slate', q, f, None)
            put(pal[0] if i not in (0, 10) else pal[1], [v + out for v in g], f, None)
            for a in range(4):
                put('dark', [g[a], g[(a + 1) % 4], g[(a + 1) % 4] + out, g[a] + out], f, None)
        tube('slate', A[i], B[i], .085, None, 8)
        tube('slate', B[i], B[j], .085, None, 8)
        tube('slate', A[i], A[j], .10, None, 8)
    put('pane', B, [tuple(range(n))], None)
    F = wall((X + s * (long_ + .02), y0 + c[0] + .1, z + .62), (s, 0, 0))
    shell(F, cut(3.3, 1.05, (.5, .5, .12, .12)), .10, pal[0], .03)
    shell(F @ move(0, .10, .10), cut(1.5, .34, .10), .05, pal[2], .02)
    for k in (-1.2, 1.2):
        lightbar(F @ move(k, .12, .10), .55, .09, 'line_w', .02)
    watch(X, y0, z, h, s, long_)


def watch(X, y0, z, h, s, long_):
    """Inside the nose: a chair with the row's screens, a bed place behind, a shelf, green; somebody is at home in most of them."""
    F = move(X + s * (long_ - .95), y0 + 2.5, z) @ spin(0 if s > 0 else math.pi)       # x of the frame looks out of the glass
    slab('deck', -1.0 - long_, .55, -1.55, 1.7, -.06, 0, F, .02)
    prism('slate', cut(.5, 1.7, .10, .42, .1), .0, .62, F)
    prism('grey', cut(.42, 1.9, .10, .40, .1), .62, .68, F)
    for y, m in ((-.42, 'cyan'), (.08, 'way'), (.58, 'amber')):
        G = F @ wall((.36, y, .92), (-.92, 0, .38))
        prism('dark', cut(.46, .32, .05), -.03, .0, G)
        prism(m, cut(.40, .25, .03), .0, .004, G)
    tube('slate', (-.42, .1, 0), (-.42, .1, .42), .07, F, 10)
    prism('padding2', cut(.56, .56, .12, -.42, .1), .42, .54, F)
    prism('padding2', cut(.52, .74, .14), -.05, .05, F @ wall((-.74, .1, .98), (1, 0, .12)))
    slab('grey', -2.3, -.95, 1.05, 1.9, .38, .50, F, .05)                               # the bed of who keeps the watch
    slab(TR.CLOTHS[int(abs(X)) % 4], -2.25, -1.35, 1.08, 1.88, .50, .62, F, .05)
    slab('sheet', -1.32, -1.0, 1.15, 1.80, .50, .64, F, .05)
    for k in range(3):
        slab('grey', -2.2, -1.0, 1.72, 2.05, 1.25 + k * .42, 1.28 + k * .42, F, .01)
        for i in range(5):
            if R.random() < .8:
                q = R.uniform(.10, .19)
                prism(R.choice(('ochre', 'white', 'rust', 'army', 'cloth_c')), cut(q, .2, .03, -2.08 + i * .24, 1.88), 1.28 + k * .42, 1.28 + k * .42 + R.uniform(.12, .30), F)
    prism('white', cut(.26, .8, .06, .30, 1.32), .0, .74, F)
    for j in range(26):
        q = R.uniform(.09, .2)
        box('leaf', (q, q * .5, q * 1.4), F @ move(.30 + R.uniform(-.1, .1), 1.32 + R.uniform(-.34, .34), .80 + R.uniform(0, .34)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.8, .8), 'X'), q * .2)
    lightbar(F @ wall((-.9, .1, h - .28), (0, 0, -1), (0, 1, 0)), 1.6, .16, 'line_w', .02)
    prism('lining', cut(4.6, h - .5, .4, .1, (h - .5) / 2), -.05, .05, F @ wall((-2.45, 0, 0), (1, 0, 0)))
    K.LIGHTS.append(('AREA', F @ move(-.6, 0, h - .40), 42, (1, .84, .62), .8))
    keep, body.FILE[0] = body.FILE[0], ''
    standing(F @ move(.05, -1.05, 0) @ spin(-math.pi / 2 + .2), R.uniform(1, 9), cloth=R.choice(('sheet', 'cloth_a', 'cloth_c')), cap='knit', beard=False, lean=.10, hands=((.16, .30, 1.08), (-.10, .32, 1.10)))
    body.FILE[0] = keep
    if R.random() < .75:
        keep = body.FILE[0]
        body.FILE[0] = ''
        men.sitting(F @ move(-.42, .1, 0) @ spin(-math.pi / 2), cloth=R.choice(('overall', 'cloth_c', 'cloth_a')), vest=R.choice(('vest', None)), cap='knit', seed=R.uniform(1, 9))
        body.FILE[0] = keep


def capsule(x0, x1, y0, z, h, st, key, row, open_, number, ends=(None, None)):
    """One capsule of two halves. Open: the front half is off, as in a drawing of a ship."""
    pal, P = PAL[st], section(h)
    style = SKIN.get(key, 'plate')
    if style == 'smooth' and not CUT:      # a family paints its own house
        pal = (TINT[int(abs(x0) * 1.7 + (3 if row == 'f' else 0)) % 6], pal[1], pal[2])
    L, xc, n = x1 - x0, (x0 + x1) / 2, len(P)
    lining = {2: 'lining2', 5: 'lining5'}.get(st, 'lining')
    for X, w in ((x0, .26), (x1 - .26, .26)):
        K.rim('slate', K.inset(P, -.10), .36, 0, w, frame_x(X, y0, z), .12, .12, .05)
    K.rim('slate', K.inset(P, -.03), .20, -.05, .05, frame_x(xc, y0, z), .08, .08, .02)
    I = K.inset(P, .17)
    I = I[::-1] if I[0][1] > I[-1][1] else I
    m = len(I)
    front = lambda p, q: (p[0] + q[0]) / 2 < .55 and (p[1] + q[1]) / 2 > -.1
    V = [(X, y0 + a, z + b) for X in (x0 + .2, x1 - .2) for a, b in I]
    put(lining, V, [f for i in range(m) for f in ((i, (i + 1) % m, m + (i + 1) % m, m + i), (m + i, m + (i + 1) % m, (i + 1) % m, i)) if not front(I[i], I[(i + 1) % m])], None)
    slab('deck', x0 + .1, x1 - .1, y0 + .15, y0 + 5.7, z - .05, z, E4, .01)
    # shells
    k = 2 if L > 4.6 else 1
    for e in range(3 if not open_ else 4, n):
        a, b = P[e], P[(e + 1) % n]
        if e == 9 or (e == 10 and open_):
            continue
        for i in range(k):
            X = x0 + .3 + (L - .6) * (i + .5) / k
            F, q = facet(X, y0, z, a, b)
            w = (L - .6) / k - .05
            c = min(.35, q * .22, w * .2)
            r_ = R.random()
            clad(F, w, q - .07, c, .075, pal[0] if e in (3, 5, 6) and r_ < .82 else pal[1] if r_ < .9 or e not in (3, 6, 7) else pal[2], .025, style)
    X = x0 + L * .5                        # the belly: a hatch and the pipes that go to the next house
    for y, r_, c in ((y0 + 1.5, .09, 'grey'), (y0 + 1.9, .06, 'steel'), (y0 + 4.4, .12, 'hull')):
        tube(c, (x0 - .2, y, z - .47), (x1 + .2, y, z - .47), r_, None, 8)
    for y in (y0 + 1.2, y0 + 4.8):         # the keels
        prism('slate', [(-.16, -.30), (.16, -.30), (.16, -.24), (.05, -.20), (.05, 0), (-.05, 0), (-.05, -.20), (-.16, -.24)], x0 - .25, x1 + .25, frame_x(0, y, z - .34))
    if open_:
        return
    # the front: a door, windows by what the room is for
    door = x0 + 1.35 if R.random() < .5 or L < 5 else x1 - 1.35
    left, right = (door + .85, x1 - .3) if door < xc else (x0 + .3, door - .85)
    F = wall((door, y0 - .44, z + 1.20), (0, -1, 0))
    K.rim(pal[2] if st == 4 else pal[1], cut(1.52, 2.46, .28), .14, -.62, .05, F, .06, .06, .03)
    shell(F @ move(0, -.02, -.36), cut(1.20, 2.10, .20), .07, pal[1], .02)
    prism('inside', cut(.24, .70, .07, .26, .40), -.285, -.28, F)
    lightbar(F @ move(0, 1.36, .02), 1.0, .08, 'line', .02)
    prism('dark', cut(.16, .26, .03, .88, .0), 0, .07, F)
    prism('cyan' if R.random() < .8 else 'amber', cut(.10, .12, .01, .88, .03), .07, .075, F)
    for s in (-1, 1):
        slab('slate', door + s * .82 - .07, door + s * .82 + .07, y0 - .36, y0 + .3, z, z + h - .5, E4, .02)
    slab('slate', door - .8, door + .8, y0 - .2, y0 + .3, z + 2.45, z + h - .4, E4, .02)
    W = right - left
    n_ = max(1, round(W / 2.0))
    for i in range(n_):
        X, w = left + W * (i + .5) / n_, W / n_
        F0, q0 = facet(X, y0, z, P[0], P[1])
        F1, q1 = facet(X, y0, z, P[1], P[2])
        F2, q2 = facet(X, y0, z, P[2], P[3])
        shell(F0, cut(w - .05, q0 - .04, .08), .06, 'slate', .02)
        clad(F1, w - .05, q1 - .05, .16, .075, TR.CLOTHS[(i + int(abs(x0))) % 4] if key == 'school' and not CUT else pal[0] if (i + int(x0)) % 4 or style != 'plate' else pal[2], .025, style)
        if key in SHUT:
            clad(F2, w - .05, q2 - .05, .22, .10, pal[1], .03, style)
        elif key in WIDE_EYE:
            K.rim('slate', cut(w - .05, q2 - .03, .26) if style != 'smooth' else round_(w - .05, q2 - .03, .34), .11, -.08, .06, F2, .05, .05, .02)
            prism('pane', cut(w - .24, q2 - .22, .17) if style != 'smooth' else round_(w - .24, q2 - .22, .26), 0, .012, F2)
            if R.random() < .42:           # a blind let down as far as somebody wants
                d = R.uniform(.25, .75)
                c = R.choice(('sheet', 'cloth_b', 'cloth_c', 'sheet'))
                for u in np.arange(0, d * (q2 - .3), .10):
                    prism(c, cut(w - .32, .075, .01, 0, q2 / 2 - .18 - u), -.14, -.12, F2)
        else:
            clad(F2, w - .05, q2 - .05, .22, .08, pal[0], .025, style)
            K.rim('dark', cut(w * .62, .42, .12, 0, .28), .07, .03, .15, F2, .03, .03, .01)
            prism('inside', cut(w * .56, .34, .10, 0, .28), .10, .104, F2)
    # the brow over the street, its light falls on the wall and on whoever stands at the door
    prism(pal[1], [(.0, .0), (.0, .14), (-.62, .10), (-.76, .02), (-.70, -.04)], x0 + .3, x1 - .3, frame_x(0, y0 - .06, z + h - .58))
    lightbar(wall((xc, y0 - .46, z + h - .605), (0, 0, -1), (0, 1, 0)), L - 1.4, .09, 'line_w', .012)
    # its own link to the mains on the roof
    X = xc + R.uniform(-1, 1)
    prism('ochre', cut(.5, .4, .10, X, y0 + 1.55), z + h + .34, z + h + .62, E4)
    hose('dark', [(X, y0 + 1.7, z + h + .55), (X, y0 + 2.0, z + h + .95), (X, y0 + 2.45, z + h + .92)], .07, None, 8)
    hose('steel', [(X + .3, y0 + 1.6, z + h + .5), (X + .35, y0 + 2.2, z + h + .75), (X + .35, y0 + 3.1, z + h + .60)], .04, None, 8)
    for s, X, number_ in ((-1, x0, ends[0]), (1, x1, ends[1])):
        if number_ == 'nose':
            nose(X, y0, z, h, s, pal)
        elif number_:
            bulkhead(X + s * .02, y0, z, h, s, pal, number_)


def mains(x0, x1, y0, z, h):
    """Over the roofs of a row: air in the wide pipe, water beside it, current in the tray. The belts say what is inside."""
    stage(3)
    y, Z = y0 + 2.75, z + h + .30
    tube('white', (x0, y, Z + .62), (x1, y, Z + .62), .30, None, 18)
    tube('grey', (x0, y + .62, Z + .42), (x1, y + .62, Z + .42), .13, None, 12)
    slab('slate', x0, x1, y + .95, y + 1.45, Z + .28, Z + .34, E4, .01)
    for k in (1.05, 1.18, 1.32):
        tube('cable' if k > 1.1 else 'black', (x0, y + k, Z + .40), (x1, y + k, Z + .40), .05, None, 6)
    for X in np.arange(x0 + 1.2, x1 - .5, 3.6):
        K.rim('slate', cut(.86, .86, .24), .10, -.10, .10, frame_x(X, y, Z + .62), .03, .03, .02)
        slab('slate', X - .08, X + .08, y - .35, y + 1.5, Z - .02, Z + .22, E4, .02)
        tube('water', (X + .5, y + .62, Z + .42), (X + .72, y + .62, Z + .42), .137, None, 12)
        tube('cyan', (X + .5, y, Z + .62), (X + .56, y, Z + .62), .304, None, 18)


def dress(x0, x1, z, h, st, key, y0):
    """What people have put out before their doors: a hood of air in its red box, green under its own light, a suit that dries, a bench, crates, sometimes a blanket over the rail."""
    stage(0)
    n = max(2, int((x1 - x0) / 2.4))
    for i in range(n):
        a = x0 + .4 + (x1 - x0 - .8) * i / n
        k = R.random()
        if k < .20:
            prism('red_paint', cut(.46, .62, .09), 0, .16, wall((a + .5, y0 - .50, z + 1.25), (0, -1, 0)))
            prism('sheet', cut(.26, .20, .03, 0, .10), .16, .165, wall((a + .5, y0 - .50, z + 1.25), (0, -1, 0)))
            prism('green', cut(.10, .03, .005, 0, -.18), .16, .165, wall((a + .5, y0 - .50, z + 1.25), (0, -1, 0)))
        elif k < .48:
            prism('grey', cut(1.5, .36, .08, a + .9, y0 - 1.62), z, z + .38, E4)
            slab('black', a + .2, a + 1.6, y0 - 1.74, y0 - 1.50, z + .37, z + .39, E4, .01)
            for s in (.22, 1.58):
                slab('slate', a + s - .02, a + s + .02, y0 - 1.64, y0 - 1.60, z + .38, z + 1.02, E4, .005)
            slab('grey', a + .2, a + 1.6, y0 - 1.68, y0 - 1.56, z + 1.0, z + 1.05, E4, .01)
            slab('garden_light', a + .3, a + 1.5, y0 - 1.64, y0 - 1.60, z + .985, z + .998, E4, .002)
            for j in range(22):
                q = R.uniform(.10, .24)
                box('leaf', (q, q * .5, q * 1.3), move(a + .3 + j * .06, y0 - 1.62 + R.uniform(-.08, .08), z + .40 + q * .5 + R.uniform(0, .18)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.7, .7), 'X'), q * .2)
        elif k < .62:                                  # a suit on its stand
            X, y = a + .7, y0 - .75
            tube('slate', (X, y + .1, z), (X, y + .1, z + 1.7), .03, None, 8)
            prism('white', cut(.52, .62, .14), -.14, .14, wall((X, y, z + 1.28), (0, -1, 0)))
            prism('ochre', cut(.40, .10, .03), .14, .16, wall((X, y, z + 1.42), (0, -1, 0)))
            tube('visor', (X, y, z + 1.62), (X, y, z + 1.92), .17, None, 12, .13)
            for s in (-1, 1):
                tube('white', (X + s * .31, y, z + 1.50), (X + s * .35, y - .06, z + .92), .08, None, 8)
                tube('white', (X + s * .13, y, z + .95), (X + s * .13, y - .02, z + .10), .10, None, 8)
        elif k < .78:
            for q in range(R.choice((1, 2, 3))):
                F = move(a + .5 + (q % 2) * .75, y0 - .85 + R.uniform(-.06, .06), z + .62 * (q // 2))
                prism(R.choice(('ochre', 'white', 'grey', 'army')), cut(.68, .52, .08), .04, .54, F)
                prism('dark', cut(.72, .56, .09), .50, .60, F)
        elif k < .88:
            prism('slate', cut(1.4, .10, .03), 0, .42, wall((a + .9, y0 - .52, z + .46), (0, -1, 0), (0, 0, 1)))
            prism(R.choice(TR.CLOTHS), cut(1.3, .36, .05, a + .9, y0 - .74), z + .50, z + .58, E4)
        elif k < .95 and key.startswith('homes'):      # the only cloth of the street
            y, w = y0 - 1.86, R.uniform(.6, 1.0)
            for s, d in ((-1, .55), (1, .35)):
                V = [(a + .5 + w * u / 6, y + s * (.10 + .03 * math.sin(u * 1.7)), z + 1.06 - d * v / 4) for v in range(5) for u in range(7)]
                f = [(v * 7 + u, v * 7 + u + 1, (v + 1) * 7 + u + 1, (v + 1) * 7 + u) for v in range(4) for u in range(6)]
                put(TR.CLOTHS[i % 4], V, f + [g[::-1] for g in f], None, True)
    if st == 4:
        K.mark('t_row', wall(((x0 + x1) / 2, y0 - .84, z + h - .33), (0, -1, 0)))


def tank(x0, x1, yc, z, h, open_):
    """A tank of a landing boat on its side, the first shelter: a dark drum, curved shells on it, ends with eight sides."""
    r, n = h / 2, 48
    zc = z + r
    ring = [(math.cos(i * math.tau / n), math.sin(i * math.tau / n)) for i in range(n + 1)]
    gone = lambda c, s: open_ and c < -.12 and s > -.72
    a, b = x0 + 1.0, x1 - 1.0
    for rr, flip, m in ((r - .06, 1, 'slate'), (r - .16, -1, 'lining')):
        V = [(X, yc + rr * q[0], zc + rr * q[1]) for X in (a, b) for q in ring]
        put(m, V, [(i, i + 1, n + 2 + i, n + 1 + i)[::flip] for i in range(n) if not gone(*ring[i])], None, True)
    k = 3
    for i in range(8):
        t = (i + .5) * math.tau / 8
        if gone(math.cos(t), math.sin(t)):
            continue
        for j in range(k):
            K.wrap(('hull', 'white', 'hull', 'grey', 'hull')[(i * 3 + j * 2) % 5] if (i, j) != (5, 1) else 'rust', (a, yc, zc), (b, yc, zc), (0, math.cos(t), math.sin(t)), r - .05, r - .05, math.pi / 8 * .93, 5, (j + .03) / k, (j + .97) / k, .08)
    for X in (a, (a + b) / 2, b):           # hoops the hangers are made fast to
        for i in range(n):
            if not gone(*ring[i]):
                p, q = ring[i], ring[i + 1]
                tube('slate', (X, yc + (r + .05) * p[0], zc + (r + .05) * p[1]), (X, yc + (r + .05) * q[0], zc + (r + .05) * q[1]), .10, None, 6)
        for y in (yc - .7, yc + .7):
            hanger(X, y, z + h - .1, 'b', 0)
    slab('deck', a, b, yc - r * .82, yc + r * .82, z + .42, z + .55, E4, .03)
    oct_ = lambda q: [(q * math.cos((i + .5) * math.tau / 8), q * math.sin((i + .5) * math.tau / 8)) for i in range(8)]
    for X, s in ((a, -1), (b, 1)):
        F = wall((X, yc, zc), (s, 0, 0))
        G = [[(x, y, d) for x, y in oct_(r * q)] for q, d in ((1.06, 0), (1.06, .18), (.80, .72), (.52, .92))]
        loft('hull' if s < 0 else 'white', G, F, closed=True)
        K.rim('slate', oct_(r * .58), .20, .84, 1.06, F, .05, .05, .04)
        prism('grey', oct_(r * .50), .80, .90, F)
        if open_:
            continue
        for i in range(8):                  # seams of its eight sides
            p, q = oct_(r * 1.04)[i], oct_(r * .56)[i]
            tube('slate', (*p, .20), (*q, .92), .045, F, 8)
        prism('inside', cut(r * .60, r * .42, .16), .90, .915, F)
        K.rim('dark', cut(r * .68, r * .50, .18), .07, .88, .98, F, .03, .03, .02)
        prism('dark', cut(.05, r * .42, .01), .91, .95, F)
        for q in (-1, 1):
            lightbar(F @ move(q * r * .80, 0, .60) @ spin(q * .93, 'Y'), .08, r * .5, 'line_w', .02)
    if open_:
        return
    F = wall(((x0 + x1) / 2 + .8, yc - r - .02, z + 1.60), (0, -1, 0))       # the lock that was cut in it
    K.rim('ochre', cut(1.56, 2.40, .34), .16, -.75, .16, F, .06, .06, .04)
    shell(F @ move(0, -.02, -.42), cut(1.2, 2.0, .24), .08, 'grey', .02)
    prism('inside', cut(.30, .62, .08, .22, .42), -.33, -.325, F)
    lightbar(F @ move(0, 1.42, .10), 1.0, .09, 'line', .02)
    for i in range(2):
        G = wall((x0 + 2.0 + i * 1.5, yc - r * .97, zc + .42), (0, -1, .22))
        K.rim('slate', cut(1.15, .62, .18), .10, -.05, .14, G, .04, .04, .03)
        prism('inside', cut(1.0, .46, .13), .06, .065, G)


def house(key, st, x0, x1, z, row, h, open_=True):
    """One house: capsules side by side on the keels, or a tank of the first days, or plant on the floor of the cave."""
    y0, y1 = (YC + 6.0, YC + 12.0) if row == 'b' else (YC - 12.0, YC - 6.0)
    level = z
    z = {'F': None, **D.TIERS}[z] if isinstance(z, str) else z
    floor_ = z is None
    if floor_:
        z, y1 = D.low((x0 + x1) / 2) + .6, YC + 14
    w, yc = x1 - x0, (y0 + y1) / 2
    stage(st)
    if st == 1:
        tank(x0, x1, y0 + h / 2, z, h, open_)
        yc = y0 + h / 2
        if open_:
            TR.furnish(key, x0 + 1.2, x1 - 1.2, yc - 1.75, yc + 1.75, z + .55, h - 1.1)
    elif floor_:
        slab('cast', x0, x1, y0, y1, z - .28, z, E4, .05)
        if st == 4:
            canopy(x0, x1, y0, y1, z, h, st)
        TR.furnish(key, x0, x1, y0, y1, z, h)
    else:
        n = math.ceil((w + .34) / 8.34 - 1e-6)
        g = .34
        c = (w - g * (n - 1)) / n
        for i in range(n):
            a = x0 + i * (c + g)
            stage(st)
            number = '%s·%d' % (LETTER.get(level, ''), int(a) + 40)
            last, first = i == n - 1, i == 0
            far_ = next_to(x1, row, level) if last else False
            capsule(a, a + c, y0, z, h, st, key, row, open_, number, (number if first else None, ('nose' if key in WIDE_EYE and not far_ and not open_ else number) if last else None))
            if not last:                   # between two capsules: a bellows and a line of light
                stage(st)
                for q in range(3):
                    K.rim('dark', K.inset(section(h), .22 + .08 * (q % 2)), .10, .02 + q * .10, .10 + q * .10, frame_x(a + c, y0, z), .05, .05, .02)
        stage(st)
        hang(x0, x1, y0, y1, z, h, n + 1)
        TR.furnish(key, x0 + .3, x1 - .3, y0 + .2, y0 + 5.7, z, h - .1)
    if key in SIGN and row == 'b' and not floor_ and not CUT and st > 1:
        stage(st)
        blade(x1 - .5, y0 - .75, z + h - 1.05, *SIGN[key])
        if w > 9:
            blade(x0 + .5, y0 - .75, z + h - 1.05, *SIGN[key])
    if row in 'bf' and not floor_:         # the street of this tier
        stage(st)
        f = z if st > 1 else z + .55
        deck(x0 - .6, x1 + .6, y0 - 1.95, y0 + (.9 if st == 1 else .1), f)
        rail((x0 - .6, y0 - 1.90, f), (x1 + .6, y0 - 1.90, f))
    if not open_ and row != 'm' and not floor_ and st > 1:
        dress(x0, x1, z, h, st, key, y0)
    stage(0)
    if key == 'garden':
        K.LIGHTS.append(('AREA', move((x0 + x1) / 2, y0 - .3, z + h - .4), 160, (.86, .95, 1), 5))
        return
    n = max(1, int(w / 4))
    for i in range(n):
        X = x0 + w * (i + .5) / n
        slab('warm', X - .8, X + .8, yc - .05, yc + .05, z + h - .30, z + h - .26, E4, .01)
        K.LIGHTS.append(('AREA', move(X, yc - .4, z + h - .40), 60 if CUT else 75, (1, .84, .64) if CUT else (1, .82, .60), 1.6))


def next_to(x, row, level):
    """Whether another house stands close behind the end of this one."""
    return any(r[4] == level and x < r[2] < x + 3.2 for r in (D.ROOMS if row == 'b' else D.SOUTH))


def canopy(x0, x1, y0, y1, z, h, st):
    """Over what stands on the floor: a folded roof of plates on leaning posts, its light is its under side."""
    n = max(2, round((x1 - x0) / 5))
    ym, H = (y0 + y1) / 2, z + h
    for i in range(n + 1):
        X = x0 + (x1 - x0) * i / n
        for y, s in ((y0 + .4, -1), (y1 - .4, 1)):
            loft('slate', [[(X + u * k, y + v * k + d, q) for u, v in ((-.16, -.22), (.16, -.22), (.16, .22), (-.16, .22))] for q, k, d in ((z, 1.3, 0), (z + h * .55, .8, s * .15), (H - .2, 1.0, -s * .9))], None, closed=True, caps=True)
        tube('slate', (X, y0 + 1.2, H - .1), (X, ym, H + .75), .13, None, 8)
        tube('slate', (X, ym, H + .75), (X, y1 - 1.2, H - .1), .13, None, 8)
    for i in range(n):
        X, w = x0 + (x1 - x0) * (i + .5) / n, (x1 - x0) / n
        for a, b in (((y0 + .2, H - .25), (ym, H + .80)), ((ym, H + .80), (y1 - .2, H - .25))):
            F, q = facet(X, 0, 0, a, b)
            shell(F, cut(w - .12, q - .10, .5), .10, PAL[st][0] if i % 3 else PAL[st][1], .03)
            lightbar(F @ move(0, 0, -.06) @ spin(math.pi, 'X'), w * .55, .14, 'line_w', .012)


def smooth_wall(X, a, d):
    """The cave's wall without its roughness, d metres inside."""
    g = D.girth(X)
    zt, zb = D.top(X), D.low(X)
    w, c = D.WIDE / 2 * g, zb + (zt - zb) * .42
    s, q = math.sin(a), math.cos(a)
    y = w * math.copysign(abs(s) ** .86, s)
    z = c + (zt - c) * q if q > 0 else c + (c - zb) * max(-1, q * 1.25)
    v = Vector((0, y, z - c))
    v = v - v.normalized() * d
    return Vector((X, YC + v.y, c + v.z))


RIB_X = (-40, -31.4, -16.6, -3.6, 19.5, 31.5, 43.5, 59.3, 63.8)


def ribs():
    """Portal frames every twelve metres: they carry the keels, the light and the pipes, and hold the rock where it has begun to split."""
    if not have(4):
        return
    stage(4)
    for X in RIB_X:
        A = [i * 2.3 / 8 for i in range(0 if CUT else -8, 9)]
        c = Vector((X, YC, D.low(X) + (D.top(X) - D.low(X)) * .42))
        G = []
        for a in A:
            p = smooth_wall(X, a, 1.30)
            u = (p - c).normalized()
            G.append([tuple(p + Vector((x, 0, 0)) + u * y) for x, y in cut(.95, .80, .22)])
        loft('slate', G, None, closed=True, caps=True)
        for i in range(len(A) - 1):
            p, q = smooth_wall(X, A[i], 1.72), smooth_wall(X, A[i + 1], 1.72)
            m, d = (p + q) / 2, q - p
            F = wall(m, (c - m).normalized(), d.normalized())
            L = d.length
            shell(F, cut(.62, L * .80, .16), .10, 'white' if i % 3 else 'ochre', .03)
            lightbar(F @ move(.40, 0, -.02), .07, L * .72, 'line', .02)
            if i % 2 == 0:                 # its feet in the rock
                for s in (-1, 1):
                    e = m + (m - c).normalized() * 3.4 + Vector((s * 1.1, 0, 0))
                    tube('steel', m - (c - m).normalized() * .3, e, .12, None, 8)
        for z, y0s in ((TA, (1, -1)), (TB, (1, -1)), (TC, (1, -1))):       # brackets under the keels
            for s in y0s:
                if CUT and s < 0:
                    continue
                y = 23 * D.girth(X)
                tube('slate', (X, YC + s * 5.6, z - .92), (X, YC + s * (y - 1.6), z - .92), .20, None, 8)
                tube('slate', (X, YC + s * 11.2, z - .95), (X, YC + s * (y - 1.9), z - 3.6), .13, None, 8)
                prism('ochre', cut(.5, .36, .10), 0, .12, wall((X, YC + s * 5.55, z - .92), (0, -s, 0)))


def light_keel():
    """The day of the town: a keel of lamps under the vault, a rail beneath it on which goods go from the cage to the doors."""
    if not have(4):
        return
    stage(4)
    z = -19.4
    for a, b in ((-34, 2.4), (13.6, 66.0)):
        n = round((b - a) / 6)
        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            X, L = (u + v) / 2, v - u
            loft('slate', [[(x, YC + p, z + q) for p, q in ((-.50, .10), (.50, .10), (.26, .75), (-.26, .75))] for x in (u + .1, v - .1)], None, closed=True, caps=True)
            for s in (-1, 1):
                F = wall((X, YC + s * .72, z + .34), (0, s * .55, .83), (0, s * .83, -.55))
                shell(F, cut(L - .25, .95, .22), .08, 'white' if (i + s) % 4 else 'grey', .025)
            lightbar(wall((X, YC, z + .08), (0, 0, -1), (0, 1, 0)), L - .6, .62, 'panel_c', .03)
            slab('steel', u, v, YC - .06, YC + .06, z - .28, z - .16, E4, .01)
            for q in (-.42, .42):
                slab('slate', u + .1, u + .2, YC + q - .03, YC + q + .03, z - .3, z + .1, E4, .01)
            if i % 2 == 0:
                t = crown(u, YC)
                slab('slate', u - .10, u + .10, YC - .04, YC + .04, z + .7, t, E4, .01)
                prism('slate', cut(1.1, 1.1, .3, u, YC), t - .4, t + .4, E4)
    for X, Y, drop, m in ((40.0, YC - .0, .7, 'ochre'), (-20.0, YC, 3.5, 'white')):       # carriages with goods
        prism('ochre', cut(1.8, .9, .2, X, Y), z - .75, z - .30, E4)
        lightbar(wall((X + .92, Y, z - .5), (1, 0, 0)), .5, .10, 'amber', .02)
        for p in (-.8, .8):
            for q in (-.6, .6):
                tube('rope', (X + p, Y + q * .6, z - .7), (X + p * 1.1, Y + q, z - .7 - drop), .02, None, 6)
        Z = z - .7 - drop
        for k in range(2):
            F = move(X, Y, Z - 1.25 - k * 1.3)
            prism(m if k else 'white', cut(2.3, 1.5, .22), 0, 1.18, F)
            prism('slate', cut(2.38, 1.58, .24), 1.02, 1.24, F)
            lightbar(F @ wall((1.17, 0, .55), (1, 0, 0)), .5, .08, 'line_w', .01)


def welcome():
    """At the end of the light, before whoever comes down: the name of the town, how many live here, its air, and where the three streets go."""
    stage(4)
    F = wall((66.4, YC, -18.35), (1, 0, 0)) @ Matrix.Scale(.66, 4)
    prism('slate', cut(6.6, 1.9, .40), -.22, .05, F)
    prism('black', cut(6.3, 1.6, .32), .05, .06, F)
    text('ПОДВЕС', .82, 'name', F @ move(-1.15, .16, .065))
    text('144 ЧЕЛОВЕКА · ВОЗДУХ 60 кПа', .19, 'name', F @ move(-1.15, -.50, .065))
    for i, (a, b) in enumerate((('А', 'ШКОЛА'), ('Б', 'СТОЛОВАЯ'), ('В', 'ТОРГ'))):
        G = F @ move(1.35, .47 - i * .47, .06)
        prism('ochre', cut(.36, .36, .07), 0, .005, G)
        text(a, .24, 'black', G @ move(0, 0, .008))
        text(b, .23, 'name', G @ move(.32, 0, .005), 'LEFT')
    lightbar(F @ move(0, -.82, .05), 5.4, .05, 'line_w', .01)


def shaft():
    """The skips run in their own tube without air. A tower of eight sides: collars, blades with light in them, glass between; on two sides plates instead of glass, where it was hit."""
    x, y = D.SHAFT
    t, b = D.top(x) + .3, D.low(x)
    V8 = lambda q: [(q * math.cos((i + .5) * math.tau / 8), q * math.sin((i + .5) * math.tau / 8)) for i in range(8)]
    stage(2)
    H = list(np.arange(b, t, 4.05))
    for j, h in enumerate(H):
        K.rim('hull', V8(3.45), .55, 0, .62, move(x, y, h), .10, .10, .08)
        for i in range(8):                 # a line of light on every collar
            m = (i + 1) * math.tau / 8
            F = wall((x + 3.20 * math.cos(m), y + 3.20 * math.sin(m), h + .31), (math.cos(m), math.sin(m), 0))
            lightbar(F, 1.5, .10, 'line', .02)
        top_ = min(h + 4.05, t)
        for i in range(8):
            m = (i + 1) * math.tau / 8
            blank = (i * 5 + j * 3) % 11 in (2, 7)
            F = wall((x + 2.72 * math.cos(m), y + 2.72 * math.sin(m), (h + .62 + top_) / 2), (math.cos(m), math.sin(m), 0))
            w, k = 2.05, top_ - h - .62
            if k < .5:
                continue
            if blank:
                shell(F, cut(w, k - .1, .25), .10, 'army' if i % 2 else 'grey', .03)
            else:
                put('pane', [(-w / 2, -k / 2, 0), (w / 2, -k / 2, 0), (w / 2, k / 2, 0), (-w / 2, k / 2, 0)], [(0, 1, 2, 3)], F)
    for px, py in V8(2.98):
        a = math.atan2(py, px)
        F = move(x + px, y + py) @ spin(a)
        prism('slate', [(-.22, -.10), (.16, -.16), (.30, 0), (.16, .16), (-.22, .10)], b, t, F)
        slab('line', .295, .31, -.025, .025, b + .5, t - .5, F, .002)
    for s in (-1, 1):
        for q in (-1, 1):
            slab('ochre', x + s * 1.0 - .07, x + s * 1.0 + .07, y + q * .9 - .05, y + q * .9 + .05, b, t, E4, .01)
            rope((x + s * .5, y + q * .12, b), (x + s * .5, y + q * .12, t))
    skip_(move(x, y - .9, -27.5))
    stage(2)
    cage_(move(x, y + 1.0, TB))
    stage(2)
    for i in range(8):                     # the landing: eight plates, each on its own bar
        if CUT and math.sin((i + 1) * math.tau / 8) < -.2:
            continue
        p, q = V8(3.4)[i], V8(3.4)[(i + 1) % 8]
        u, v = V8(6.9)[i], V8(6.9)[(i + 1) % 8]
        prism('deck', [(x + c[0], y + c[1]) for c in (p, u, v, q)], TB - .12, TB, E4)
        prism('slate', [(x + c[0] * k, y + c[1] * k) for c, k in ((u, .985), (u, 1.02), (v, 1.02), (v, .985))], TB - .42, TB + .02, E4)
        m = (i + 1) * math.tau / 8
        lightbar(wall((x + 6.52 * math.cos(m), y + 6.52 * math.sin(m), TB - .20), (math.cos(m), math.sin(m), 0)), 4.2, .08, 'line', .02)
        if i in (0, 1, 5, 6):
            rail((x + u[0], y + u[1], TB), (x + v[0], y + v[1], TB))
    for s in ((1, -1) if not CUT else (1,)):          # the lock between the cage and the street
        F = wall((x + s * 3.55, y, TB + 1.55), (s, 0, 0))
        K.rim('ochre', cut(3.0, 3.1, .5), .28, -.5, .25, F, .08, .08, .05)
        shell(F @ move(-.62, -.1, -.10), cut(1.16, 2.6, .16), .10, 'grey', .03)
        shell(F @ move(.62, -.1, -.10), cut(1.16, 2.6, .16), .10, 'grey', .03)
        lightbar(F @ move(0, 1.72, .10), 2.0, .14, 'green' if s > 0 else 'line', .02)


def bridges():
    """Along the town: a street on each tier, stairs between them; across it, roofed bridges."""
    for a, b, z, st in ((-27, 1.4, TB, 2), (14.6, 69, TB, 4), (-16, 60, TA, 4), (-12, 69, TC, 4), (60, 74.2 if have(4) else 92, -26.8, 1), (83.0, 92, -26.8, 1)):
        if not have(st) or (a == 83.0 and not have(4)):
            continue
        stage(st)
        y0 = YC + (2.6 if z == TB else 3.4)
        deck(a, b, y0, YC + 4.15, z)
        rail((a, y0 + .05, z), (b, y0 + .05, z))
        for X in np.arange(a + 2, b, 12):
            t = crown(X, y0)
            slab('slate', X - .05, X + .05, y0 + .02, y0 + .07, z, t, E4, .01)
    if not have(4):
        return
    stage(4)
    for X, z0, z1 in ((27.5, TB, TA), (53, TC, TB), (-4.5, TB, TA), (15.5, TC, TB), (26, D.low(26) + .6, TC), (57.5, TB, -26.8), (67.4, -26.8, -22.25)):
        stairs(X, z0, z1, YC + 2.0, YC + 3.2)
    if not CUT:
        for X, z in ((36.0, TB), (24.0, TC), (-10.0, TB)):
            crossing(X, z)
    stage(0)
    for i in range(18):
        man(R.uniform(-24, 66), YC + 3.6, TB, R.choice((math.pi / 2, -math.pi / 2)) + R.uniform(-.4, .4), R.choice(('overall', 'vest', 'rust', 'army', 'cloth_a')))


def crossing(X, z):
    """A bridge from one side to the other: a tube of eight sides with long windows; it shuts too."""
    stage(4)
    a, b = YC - 4.1, YC + 3.4
    P = cut(2.6, 2.9, .62, 0, 1.25)
    turn = lambda y: Matrix(((-1, 0, 0, X), (0, 0, 1, y), (0, 1, 0, z), (0, 0, 0, 1)))
    n = 3
    for i in range(n + 1):
        y = a + (b - a) * i / n
        K.rim('slate', K.inset(K.ccw(P)[0], -.08), .30, -.14, .14, turn(y), .08, .08, .04)
    Q, _ = K.ccw(P)
    for i in range(len(Q)):
        p, q = Vector(Q[i]), Vector(Q[(i + 1) % len(Q)])
        d = q - p
        out = Vector((d.y, -d.x)).normalized()
        for j in range(n):
            y0, y1 = a + (b - a) * j / n + .18, a + (b - a) * (j + 1) / n - .18
            V = [turn(0) @ Vector((c.x, c.y, y)) for c, y in ((p, y0), (q, y0), (q, y1), (p, y1))]
            if abs(out.x) > .9:
                put('pane', V, [(0, 1, 2, 3)], None)
            else:
                m = sum(V, Vector()) / 4
                F = wall(m, tuple((turn(0).to_3x3() @ Vector((out.x, out.y, 0)))), (0, 1, 0))
                shell(F, cut(d.length - .06, y1 - y0, .16), .07, 'white' if out.y > 0 else 'slate', .025)
    slab('deck', X - 1.0, X + 1.0, a, b, z - .04, z, E4, .01)
    slab('line_w', X - .06, X + .06, a + .3, b - .3, z + 2.52, z + 2.56, E4, .005)
    for s in (-1, 1):
        lightbar(wall((X + s * 1.36, (a + b) / 2, z - .02), (s, 0, 0)), b - a - 1.2, .09, 'line', .02)


def leg(P, w, d, m='slate'):
    """A beam that runs through the points P with cut corners, w wide and d deep."""
    G = []
    for i, p in enumerate(P):
        a = P[max(0, i - 1)]
        b = P[min(len(P) - 1, i + 1)]
        u = (b - a).normalized()
        side = u.cross(Vector((0, 0, 1)) if abs(u.z) < .95 else Vector((1, 0, 0))).normalized()
        up = side.cross(u).normalized()
        G.append([tuple(p + side * x + up * y) for x, y in cut(w, d, min(w, d) * .28)])
    loft(m, G, None, closed=True, caps=True)


def disc():
    """The way in: a crown of eight claws round the old hole, petals that shut over it, a lift 8.8 metres wide."""
    import town_top as U
    X, Y, RD = U.DISC[0], -U.DISC[1], U.DISC[2]
    V = [(i + .5) * math.tau / 8 for i in range(8)]
    at_ = lambda a, r, h: Vector((X + r * math.cos(a), Y + r * math.sin(a), h))
    prof = ((5.75, -.4), (5.75, 2.6), (6.6, 5.6), (8.9, 9.6), (9.6, 12.4), (8.3, 15.2))
    for i, a in enumerate(V):
        west = math.cos(a) < -.5              # the panels of the sun stand there
        P = [at_(a, r if not (west and h < 3) else 5.2, h if not (west and h == 2.6) else 3.3) for r, h in prof]
        leg(P, .95, .85)
        c = Vector((X, Y, 0))
        for j in range(1, len(P) - 1):
            p, q = P[j], P[j + 1]
            m, d = (p + q) / 2, (q - p)
            out = Vector((math.cos(a), math.sin(a), 0))
            n = (out - d.normalized() * out.dot(d.normalized())).normalized()
            F = wall(m + n * .40, n, d.normalized())
            shell(F, cut(.86, d.length * .88, .20), .12, 'white' if (i + j) % 5 else 'ochre', .03)
            lightbar(wall(m - n * .43, -n, d.normalized()), .10, d.length * .80, 'line', .02)
        slab('grey', -.75, .75, -.65, .65, -.1, .55, move(*at_(a, 5.75, 0)) @ spin(a), .12)
    ring = lambda r: [(r * math.cos(a), r * math.sin(a)) for a in V]
    K.rim('slate', ring(9.3), 1.3, 0, 1.1, move(X, Y, 15.0), .3, .3, .12)
    K.rim('white', ring(9.6), .55, 0, 1.5, move(X, Y, 14.8), .3, .3, .10)
    for i in range(8):                     # its light: down on the lift and out to the road
        m = (i + 1) * math.tau / 8
        c, s = math.cos(m), math.sin(m)
        lightbar(wall((X + 7.6 * c, Y + 7.6 * s, 14.98), (0, 0, -1), (-s, c, 0)) @ spin(math.pi / 2), 4.6, .42, 'panel_c', .03)
        K.LIGHTS.append(('AREA', move(X + 6.4 * c, Y + 6.4 * s, 14.4), 620, (.84, .92, 1), 1.6))
        F = wall((X + 8.95 * c, Y + 8.95 * s, 15.55), (c, s, 0))
        if i in (5,):
            prism('dark', cut(7.6, 2.3, .4), -.05, .12, F @ move(0, .35, 0))
            text('ПОДВЕС', 1.25, 'name', F @ move(-.9, .58, .13))
            text('СПУСК В ГОРОД', .46, 'name', F @ move(-.9, -.32, .13))
            prism('amber', [(-.52, .42), (.0, -.42), (.52, .42)][::-1], .12, .16, F @ move(2.95, .44, 0))       # an arrow down: the town is under it
            lightbar(F @ move(0, -.72, .13), 6.4, .08, 'line_w', .02)
        else:
            lightbar(F, 5.0, .14, 'line', .02)
    for i, a in enumerate(V):               # the drive: a drum on eight arms, four ropes go down to the edge of the lift
        leg([at_(a, 8.0, 15.5), at_(a, 4.6, 15.9), at_(a, 1.6, 17.2)], .60, .70)
        F = wall(at_(a, 5.6, 16.25), (math.cos(a) * .12, math.sin(a) * .12, 1), (math.cos(a), math.sin(a), 0))
        shell(F, cut(.52, 3.6, .14), .10, 'white' if i % 4 else 'ochre', .03)
        if i % 2 == 0:
            for k in (-.12, .12):
                tube('steel', at_(a + k * .2, 4.15, 15.6), at_(a + k * .2, 4.15, 5.9), .05, None, 8)
            prism('ochre', cut(.7, .7, .18), -.35, .35, move(*at_(a, 4.15, 15.6)) @ spin(a))
            prism('ochre', cut(.6, .6, .15), 0, .5, move(*at_(a, 4.12, 5.8)) @ spin(a))
    O8 = lambda q: [(q * math.cos(a), q * math.sin(a)) for a in V]
    for q, z0, z1, m in ((2.3, 15.0, 15.6, 'slate'), (2.7, 15.6, 17.9, 'white'), (2.75, 16.5, 16.9, 'ochre'), (1.7, 17.9, 18.8, 'slate')):
        prism(m, O8(q), z0, z1, move(X, Y, 0))
    prism('panel_c', O8(1.9), 14.96, 15.0, move(X, Y, 0))
    K.LIGHTS.append(('AREA', move(X, Y, 14.8), 1500, (.90, .95, 1), 2.6))
    tube('steel', (X + .6, Y, 18.8), (X + .6, Y, 23.5), .06, None, 8)
    box('beacon', (.3, .3, .24), move(X + .6, Y, 23.6), .05)
    # the car: the floor has four posts, a roof ring the ropes hold, and a glazed walk for people on each side of the lane
    for i, a in enumerate(V):
        if i % 2 == 0:
            leg([at_(a, 4.12, .0), at_(a, 4.12, 4.7), at_(a, 3.9, 5.5)], .34, .34, 'ochre')
    K.rim('slate', [(4.35 * math.cos(q), 4.35 * math.sin(q)) for q in V], .62, 5.3, 5.8, move(X, Y, 0), .1, .1, .08)
    K.rim('white', [(4.45 * math.cos(q), 4.45 * math.sin(q)) for q in V], .26, 5.4, 6.0, move(X, Y, 0), .1, .1, .06)
    for i in range(8):
        m = (i + 1) * math.tau / 8
        lightbar(wall((X + 3.75 * math.cos(m), Y + 3.75 * math.sin(m), 5.28), (0, 0, -1), (-math.sin(m), math.cos(m), 0)) @ spin(math.pi / 2), 2.4, .26, 'panel_c', .02)
        lightbar(wall((X + 4.12 * math.cos(m), Y + 4.12 * math.sin(m), 5.7), (math.cos(m), math.sin(m), 0)), 2.2, .10, 'amber', .02)
    K.LIGHTS.append(('AREA', move(X, Y, 5.1), 700, (.92, .95, 1), 2.0))
    for s in (-1, 1):
        for y0, y1 in ((-2.3, 2.3),):
            put('pane', [(X + s * 2.35, Y + y0, .1), (X + s * 2.35, Y + y1, .1), (X + s * 2.35, Y + y1, 2.5), (X + s * 2.35, Y + y0, 2.5)], [(0, 1, 2, 3)], None)
            for y in (y0, 0, y1):
                slab('white', X + s * 2.35 - .06, X + s * 2.35 + .06, Y + y - .07, Y + y + .07, .06, 2.6, E4, .02)
            slab('white', X + s * 2.35 - .08, X + s * 2.35 + .08, Y + y0 - .1, Y + y1 + .1, 2.5, 2.68, E4, .03)
            slab('line_w', X + s * 2.45 - .02, X + s * 2.45 + .02, Y + y0, Y + y1, 2.44, 2.50, E4, .004)
    for i, a in enumerate(V):              # what works on the claws: a ram that carries each petal, the pipes of the lock on two of them
        o = Vector((math.cos(a + math.pi / 8), math.sin(a + math.pi / 8), 0))
        p, q = at_(a, 6.35, .7), at_(a, 7.15, 5.4)
        tube('grey', p, p.lerp(q, .55), .17, None, 14)
        tube('steel', p.lerp(q, .5), q, .10, None, 14)
        prism('ochre', cut(.5, .5, .12), -.25, .25, move(*q) @ spin(a) @ spin(math.pi / 2, 'X'))
        if i in (0, 7, 6):
            for k, (r_, m) in enumerate(((.12, 'white'), (.08, 'hv'), (.08, 'water'))):
                t = a + .10 + k * .035
                hose(m, [at_(t, 6.1, .2), at_(t, 6.2, 2.6), at_(t, 7.1, 5.6), at_(t, 9.4, 9.6), at_(t, 10.1, 12.4), at_(t, 9.0, 15.0)], r_, None, 10, 5)
    for i in range(8):                     # the petals of the upper gate
        m = (i + 1) * math.tau / 8
        c, s = math.cos(m), math.sin(m)
        w = 2 * 4.7 * math.tan(math.pi / 8) - .25
        if i == 5:                         # the southern one lies down and is the way on to the lift
            F = wall((X + 7.0 * c, Y + 7.0 * s, .10), (0, 0, 1), (c, s, 0))
            prism('slate', [(-1.95, -2.45), (1.95, -2.45), (1.55, 2.45), (-1.55, 2.45)], -.12, .0, F)
            for k in range(6):
                prism('ochre' if k % 2 else 'black', [(-1.7 + k * .58, -1.55), (-1.4 + k * .58, -1.55), (-1.1 + k * .58, -1.15), (-1.4 + k * .58, -1.15)], .0, .012, F)
            for q in (-1.85, 1.85):
                lightbar(F @ move(q, 0, .0), .08, 3.0, 'line_w', .02)
            continue
        low_ = c > -.3                     # to the west stand the panels: there the petals stay upright
        p, q = Vector((X + 5.0 * c, Y + 5.0 * s, .35)), Vector((X + (9.1 if low_ else 5.55) * c, Y + (9.1 if low_ else 5.55) * s, 3.0 if low_ else 5.2))
        d = q - p
        n = Vector((-c, -s, 0))
        n = (n - d.normalized() * n.dot(d.normalized())).normalized()
        F = wall((p + q) / 2, n, d.normalized())
        L = d.length
        prism('slate', [(-w / 2, -L / 2), (w / 2, -L / 2), (w * .06, L / 2), (-w * .06, L / 2)], -.16, .10, F)
        shell(F @ move(0, -.25, .10), [(-w * .42, -L * .38), (w * .42, -L * .38), (w * .13, L * .34), (-w * .13, L * .34)], .08, 'hull', .03)
        shell(F @ move(0, -.25, -.16) @ spin(math.pi, 'Y'), [(-w * .42, -L * .38), (w * .42, -L * .38), (w * .13, L * .34), (-w * .13, L * .34)], .08, 'white' if i % 3 else 'ochre', .03)
        for e in (-1, 1):
            tube('red_paint', F @ Vector((e * w * .47, -L * .46, .10)), F @ Vector((e * w * .05, L * .48, .10)), .05, None, 8)
    K.rim('cast', ring(5.5), .95, -.6, .16, move(X, Y, 0), .1, .1, .05)
    # the lift: a hatched edge says it moves, a lamp in its floor, somebody waits with a case
    n = 48
    c_ = [(RD * math.cos(i * math.tau / n), RD * math.sin(i * math.tau / n)) for i in range(n)]
    prism('deck', c_, -.55, .06, move(X, Y, 0))
    for i in range(n):
        a, b = c_[i], c_[(i + 1) % n]
        prism('ochre' if i % 2 else 'black', [(a[0] * .97, a[1] * .97), (b[0] * .97, b[1] * .97), (b[0] * .90, b[1] * .90), (a[0] * .90, a[1] * .90)], .06, .068, move(X, Y, 0))
    for q in (1.7, 2.9):
        for i in range(8):
            m = (i + 1) * math.tau / 8
            slab('line_w' if q < 2 else 'slate', -.62 * q / 1.7, .62 * q / 1.7, -.03, .03, .06, .07, move(X + q * math.cos(m), Y + q * math.sin(m), 0) @ spin(m + math.pi / 2), .002)
    for a in (math.pi * .25, math.pi * .75, -math.pi * .25, -math.pi * .75):       # the guides it runs on
        p = at_(a, 4.62, 0)
        slab('ochre', -.12, .12, -.18, .18, -.6, 6.4, move(p.x, p.y, 0) @ spin(a), .03)
    for s, w_ in ((-1, 'amber'), (1, 'green')):                # the posts at the way on
        F = wall((X + s * 2.75, Y - 8.2, 1.15), (0, -1, 0))
        prism('grey', cut(.62, 2.3, .12), -.18, .18, F)
        prism('dark', cut(.48, .50, .06, 0, .62), .18, .20, F)
        prism('cyan', cut(.40, .30, .03, 0, .66), .20, .205, F)
        prism('red_paint', cut(.30, .34, .05, 0, -.02), .18, .24, F)
        lightbar(F @ move(0, 1.05, .18), .40, .08, w_, .01)


def riders(F):
    """On the way down: the edge that moves, a car of the train with goods, those who go home. The guide posts of the car stand where the ropes hold them."""
    for a in (22.5, 112.5, 202.5, 292.5):
        a = math.radians(a)
        c, s = math.cos(a), math.sin(a)
        leg([F @ Vector((4.12 * c, 4.12 * s, 0)), F @ Vector((4.12 * c, 4.12 * s, 4.7)), F @ Vector((3.9 * c, 3.9 * s, 5.5))], .30, .30, 'ochre')
    for i in range(8):                     # a low rail that folds away when the lift stands
        a, b = (i + .5) * math.tau / 8, (i + 1.5) * math.tau / 8
        p, q = F @ Vector((4.15 * math.cos(a), 4.15 * math.sin(a), 0)), F @ Vector((4.15 * math.cos(b), 4.15 * math.sin(b), 0))
        rail(p, q, 1.0)
    keep, K.DETAIL[0] = K.DETAIL[0], 2
    T.car(F @ move(1.55, .0, .01), 3)
    men.person(F @ move(-3.40, -1.25, .01) @ spin(math.pi / 2 - .15), lean=.20, hands=((.30, .42, 1.06), (-.28, .42, 1.06)), points=((0, 1, -.35), (0, 1, -.35)), feet=((.15, -.10, 0), (-.14, .10, 0)), look=(.25, -.15), elbows=((1, -.5, -.3), (-1, -.5, -.3)), curl=(1.0, 1.0), accent=('white', 'ochre'), seed=4.2)
    men.on_watch(F @ move(-2.75, 2.35, .01) @ spin(math.pi / 2 + .35))
    K.DETAIL[0] = keep
    for i, (x, y, q) in enumerate(((-1.9, 3.1, .2), (1.6, 2.2, 0))):
        prism(('white', 'ochre')[i], cut(1.1, .8, .14, x, y), .02, .78, F)
        prism('slate', cut(1.15, .85, .15, x, y), .68, .82, F)
    K.LIGHTS.append(('AREA', F @ move(0, 0, 5.0), 260, (.92, .95, 1), 2.0))


def man_near(x, y, z, a=0.0, m='overall', pose='stand', big=1.0):
    """In the picture who sits near the lift is a body, farther off a figure will do."""
    if x < 44 or m in ('face', 'army', 'rust'):
        return man_plain(x, y, z, a, m, pose, big)
    F = move(x, y, z) @ spin(a) @ Matrix.Scale(big, 4)
    keep, body.FILE[0] = body.FILE[0], ''
    c = m if m != 'vest' else 'overall'
    if pose == 'sit':
        men.sitting(F, cloth=c, vest='vest' if m == 'vest' else None, cap='knit', seed=x % 7 + 1)
    else:
        standing(F, x % 7 + 1, cloth=c, vest='vest' if m == 'vest' else None, cap='knit', lean=.06, hands=((.26, .16, .98), (-.26, .18, .98)))
    body.FILE[0] = keep


if HALL and VIEW != 'bar' and TR.man.__name__ == 'man':
    man_plain = TR.man
    TR.man = man_near


def way_down():
    """The lift «Диск» between the yard and the street of the scales: four guides, the chamber of the lock under the lid, the round floor that closes the street when it is down."""
    if not have(4):
        return
    import town_top as U
    x, y, r = U.DISC[0], -U.DISC[1], U.DISC[2]
    stage(4)
    V8 = lambda q: [(q * math.cos((i + .5) * math.tau / 8), q * math.sin((i + .5) * math.tau / 8)) for i in range(8)]
    lo, hi = U.LAND - 1.2, U.LOCK[1]
    for a in (45, 135) if CUT else (45, 135, -45, -135):
        a = math.radians(a)
        F = move(x + 4.72 * math.cos(a), y + 4.72 * math.sin(a)) @ spin(a)
        prism('slate', [(-.04, -.05), (.03, -.09), (.14, -.05), (.14, .05), (.03, .09), (-.04, .05)], lo, 0 if CUT else hi, F)
        slab('line', .138, .146, -.012, .012, lo + 1.4, hi, F, .002)
        for z in np.arange(lo + 3.2, hi, 4.0):
            prism('grey', cut(.28, .26, .06, .05, 0), z - .10, z + .10, F)
    n = 48
    c = [(r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n)) for i in range(n)]
    z = -18.5 if CUT else -21.4 if VIEW == 'ride' else -12.6           # in the picture of the hall it has just gone up; in the others it is on its way
    F = move(x, y, z)
    prism('deck', c, -.5, 0, F)
    for i in range(n):
        a, b = c[i], c[(i + 1) % n]
        prism('ochre' if i % 2 else 'black', [(a[0] * 1.0, a[1] * 1.0), (b[0] * 1.0, b[1] * 1.0), (b[0] * .92, b[1] * .92), (a[0] * .92, a[1] * .92)], 0, .012, F)
    K.rim('line', V8(3.4), .10, -.53, -.50, F, .02, .02, .005)
    if VIEW == 'ride':
        riders(F)
    if CUT:
        man(x - 1.5, y + .5, z, .4, 'white')
        man(x + 1.2, y - .6, z, 2.0, 'ochre')
        prism('grey', cut(1.6, 1.2, .2, x + .4, y + 1.6), z, z + 1.1, E4)
    for q in (0, 1):                       # the chamber: its wall and the two gates
        keep = [i for i in range(8) if not (CUT and math.sin((i + 1) * math.tau / 8) < -.2)]
        P, Q = V8(5.05), V8(4.75)
        for i in keep:
            a, b = (P if q else Q)[i], (P if q else Q)[(i + 1) % 8]
            V = [(x + a[0], y + a[1], hi), (x + b[0], y + b[1], hi), (x + b[0], y + b[1], U.LOCK[0]), (x + a[0], y + a[1], U.LOCK[0])]
            put('hull' if q else 'lining', V, [(0, 1, 2, 3)[::1 if q else -1]], None)
    for i in range(8):                     # the lower petals hang open
        m = (i + 1) * math.tau / 8
        if CUT and math.sin(m) < -.2:
            continue
        F = wall((x + 5.0 * math.cos(m), y + 5.0 * math.sin(m), hi - 2.5), (math.cos(m), math.sin(m), 0))
        shell(F, [(-1.9, 2.4), (-.12, -2.4), (.12, -2.4), (1.9, 2.4)], .16, 'white' if i % 3 else 'ochre', .03)


def light_strings():
    """The light of the streets is in their edges and brows now; the mains run over the roofs."""
    if have(3):
        for x0, x1, z, h in ((-27, 1.2, TB, 3.4), (14.0, 52.6, TB, 3.6)):
            mains(x0, x1, YC + 6, z, h)
    if have(4):
        mains(-16.4, 58.6, YC + 6, TA, 3.5)
        mains(-12.4, 52.6, YC + 6, TC, 3.5)


def only_north(build):
    """Build a thing and keep of it what lies behind the plane of the cut."""
    f0 = {k: len(v['f']) for k, v in K.HEAP.items()}
    build()
    for k, v in K.HEAP.items():
        a = f0.get(k, 0)
        if len(v['f']) > a:
            V = np.concatenate(v['v'])
            v['f'][a:] = [f for f in v['f'][a:] if V[list(f)][:, 1].mean() > YC - .4]
    for k in [k for k, v in K.HEAP.items() if not v['f']]:
        del K.HEAP[k]


def yard_small():
    """Above the cut: only what stands right over the town. The field of the sun stands as in the game, the lift is east of it."""
    if have(2):
        headframe(-30, None)
        hoist()
    if have(4):
        stage(4)
        for i in range(4):
            for j in range(2):
                X, Y = 49.1 + i * 7, 48.9 + j * 8 + (.0 if j else 1.2)
                slab('cell', -3.1, 3.1, -1.9, 1.9, 0, .12, move(X, Y, 2.05) @ spin(.545, 'X'), .02)
                tube('slate', (X, Y, 0), (X, Y, 2.0), .12, None, 8)
        n, was = len(K.LIGHTS), set(bpy.data.objects)
        only_north(disc)
        del K.LIGHTS[n:]
        for o in set(bpy.data.objects) - was:
            if o.type == 'FONT':
                o.hide_render = True
