"""What people have put into the other eight caves: in each stands a thing of our century that has its work. Read by caves.py after cave_bubble.py, whose builders it uses.

«Иней»: warmed footbridges, feelers that weigh the frost, a ring that gathers it for the water plant. «Рёбра»: a cableway for one. «Колодец»: the raiders' winch on four legs. «Норы»: rings that hold
the crawlway open, beads of light that say where it leads. «Стекло»: plates that put out reflections. «Соты»: hoops with gauges on the pillars, a carrier behind the digger. «Тихий зал»: an ear on the
welded door that still listens. «Зеркала»: a cutter on rails that parts the plates with a line of light.
"""
K.GLOW.update({'cutline': ('#9fd4ff', 40)})
V8_ = lambda q, o=.5: [(q * math.cos((i + o) * math.tau / 8), q * math.sin((i + o) * math.tau / 8)) for i in range(8)]
ALONG = lambda x, y, z: Matrix(((-1, 0, 0, x), (0, 0, 1, y), (0, 1, 0, z), (0, 0, 0, 1)))       # x to the left hand of who walks along y, y up, z along the way
_base = {k: globals()[k] for k in ('frost', 'ribs', 'sun', 'burrow', 'glass', 'comb', 'silent', 'mirror')}


def footbridge(x, y0, y1, z, w=1.5, warm=True, down=.6):
    n = max(1, int((y1 - y0) / 1.9))
    for i in range(n):
        y = y0 + (y1 - y0) * (i + .5) / n
        prism('deck', cut(w, (y1 - y0) / n - .05, .14, x, y), z - .07, z, E4)
        if i % 2 == 0:
            for s in (-1, 1):
                leg([Vector((x + s * w * .36, y, z - .08)), Vector((x + s * w * .46, y, z - down))], .14, .14)
    for s in (-1, 1):
        slab('slate', x + s * (w / 2 + .04) - .04, x + s * (w / 2 + .04) + .04, y0, y1, z - .14, z + .03, E4, .01)
        slab('line_w' if warm else 'line', x + s * (w / 2 + .085) - .006, x + s * (w / 2 + .085) + .006, y0, y1, z - .07, z - .035, E4, .001)


def gauge(p, d, word, lamp, size=.42):
    """A small plate on a stalk: a number and a lamp. d: whom it looks at."""
    F = wall(p, d)
    prism('slate', cut(size * 1.5, size, size * .22), -.05, .02, F)
    prism('black', cut(size * 1.36, size * .86, size * .18), .02, .026, F)
    text(word, size * .42, 'name', F @ move(-size * .10, 0, .03))
    prism(lamp, cut(size * .16, size * .50, .02, size * .52, 0), .026, .032, F)


def frost_():
    cam_ = _base['frost']()
    z = -3.20
    footbridge(-1.35, -3, 21, z, 1.5, True, .9)
    krail((-.52, -2.6, z), (-.52, 20.5, z), 1.0)
    tube('hv', (-2.22, -3, z + .06), (-2.22, 21, z + .06), .07, None, 10)
    F = ALONG(0, 15.5, -.1)                 # the ring that gathers the frost: it creeps along the way on its own feet
    K.rim('slate', V8_(4.75), .55, -.55, .55, F, .12, .12, .08)
    for i in range(8):
        m = (i + 1) * math.tau / 8
        n_ = F.to_3x3() @ Vector((math.cos(m), math.sin(m), 0))
        c = F @ Vector((4.44 * math.cos(m), 4.44 * math.sin(m), 0))
        G = wall(c - n_ * .62, -n_, (0, 1, 0))
        shell(G @ move(0, 0, .56), cut(2.6, .80, .2), .09, 'white' if i % 3 else 'ochre', .03)
        lightbar(wall(F @ Vector((4.40 * math.cos(m), 4.40 * math.sin(m), -.56)), (0, -1, 0), tuple(n_)), 2.2, .10, 'line_w', .02)
        leg([F @ Vector((4.7 * math.cos(m + .39), 4.7 * math.sin(m + .39), .0)), F @ Vector((5.7 * math.cos(m + .39), 5.7 * math.sin(m + .39), .5))], .26, .26)
        if i % 2:
            LAMP('AREA', beam(tuple(F @ Vector((4.0 * math.cos(m), 4.0 * math.sin(m), -.9))), tuple(n_ * .5 + Vector((0, -1, 0)))), 60, (1, .84, .62), size=.6)
    for a, y, w, l in ((.35, 6.2, '0,3', 'green'), (1.05, 8.4, '0,4', 'green'), (2.05, 7.0, '0,3', 'green'), (2.75, 5.4, '0,9', 'amber'), (.10, 10.5, '0,4', 'green'), (1.55, 11.5, '0,3', 'green'), (3.35, 9.5, '1,2', 'amber')):
        p, q = Vector((5.3 * math.cos(a), y, 5.3 * math.sin(a))), Vector((4.35 * math.cos(a), y - .3, 4.35 * math.sin(a)))
        leg([p, q], .08, .08, 'steel')
        gauge(tuple(q), tuple((Vector((-1.3, 0, -1.9)) - q).normalized()), w, l, .52)
    return cam_


def ribs_():
    cam_ = _base['ribs']()
    bend_ = lambda y: 5 * math.sin(y * .035)
    for s in (-.28, .28):                   # two ropes and the arms that carry them
        P = [(bend_(y) + 1.5 + s, y, 1.75 - .35 * math.sin(math.pi * ((y - 4) % 13) / 13)) for y in np.arange(4, 84, 1.0)]
        hose('steel', P, .028, None, 6, 2)
    for y in (4, 17, 30, 43, 56, 69):
        x = bend_(y) + 1.5
        leg([Vector((x + .2, y, 8.0)), Vector((x + .9, y, 4.6)), Vector((x + .75, y, 2.5)), Vector((x, y, 1.95))], .30, .34)
        prism('ochre', cut(.8, .34, .08), -.12, .12, ALONG(x, y, 1.82))
        lightbar(wall((x + .30, y - .19, 3.4), (0, -1, 0)), .07, 1.4, 'line_w', .02)
        LAMP('POINT', move(x - .2, y - .6, 2.8), 90, (1, .84, .62), size=.15)
    for y, m in ((9.5, 'white'), (36, 'ochre')):
        x = bend_(y) + 1.5
        prism('slate', cut(.9, .26, .06), -.5, .5, ALONG(x, y, 1.42))
        for s in (-1, 1):
            leg([Vector((x + s * .1, y, 1.35)), Vector((x + s * .74, y, .9)), Vector((x + s * .74, y, -.3))], .08, .12, 'steel')
        prism(m, cut(1.6, .55, .16), -.95, .95, ALONG(x, y, -.45))
        prism('slate', cut(1.66, .16, .05), -1.0, 1.0, ALONG(x, y, -.14))
        lightbar(wall((x, y - .96, -.45), (0, -1, 0)), .9, .10, 'amber', .02)
        prism('padding2', cut(1.1, .10, .03), -.5, .3, ALONG(x, y, -.03))
    for y in np.arange(3.5, 60, 2.75):      # the bench is a way: low blades with light
        x = bend_(y) - 5.3
        prism('slate', [(-.07, 0), (.07, 0), (.03, .62), (-.03, .62)], -.05, .05, ALONG(x, y, -1.95))
        lightbar(wall((x + .02, y - .055, -1.50), (.4, -1, 0)), .05, .30, 'line_w', .008)
    return cam_


def sun_():
    cam_ = _base['sun']()
    x, y = 2.5, 3.0                         # the winch came down folded; it stands on four legs and hides under a cloth the colour of the stone
    prism('slate', V8_(1.05), 2.5, 3.2, move(x, y))
    prism('rust', V8_(.90), 3.2, 3.55, move(x, y))
    K.rim('ochre', V8_(.62), .16, 3.55, 3.85, move(x, y), .04, .04, .03)
    for i in range(4):
        a = (i + .5) * math.tau / 4
        d = Vector((math.cos(a), math.sin(a), 0))
        o = Vector((x, y, 0))
        leg([o + d * .9 + Vector((0, 0, 2.9)), o + d * 2.3 + Vector((0, 0, 3.7)), o + d * 3.0 + Vector((0, 0, .1))], .30, .30, 'slate')
        shell(wall(o + d * 2.78 + Vector((0, 0, 2.0)), (d.x, d.y, .20)), cut(.34, 2.2, .1), .07, 'rust' if i % 2 else 'grey', .02)
        prism('slate', cut(.9, .9, .26), -.02, .12, move(*(o + d * 3.0)))
    prism('red', cut(.5, .10, .02), .0, .01, wall((x - .75, y - .75, 2.85), (-1, -1, 0)))
    LAMP('POINT', move(x - 1.2, y - 1.2, 2.7), 60, (1, .12, .06), size=.1)
    prism('deck', V8_(1.35), .55, .72, move(x, y))                                 # the plate they ride on
    K.rim('red', V8_(1.40), .05, .60, .66, move(x, y), .02, .02, .004)
    for i in range(4):
        a = (i + .5) * math.tau / 4 + .39
        tube('steel', (x + 1.2 * math.cos(a), y + 1.2 * math.sin(a), .72), (x, y, 2.5), .03, None, 6)
    return cam_


def burrow_():
    cam_ = _base['burrow']()
    way = lambda y: (.55 * math.sin(y * .7), .18 * math.sin(y * .9))
    for y, l in ((2.0, 'green'), (4.7, 'green'), (8.9, 'amber'), (11.6, 'green')):          # rings that hold the way open: each presses with eight feet
        cx, cz = way(y)
        F = ALONG(cx, y, cz + .02)
        K.rim('slate', V8_(1.06), .09, -.10, .10, F, .03, .03, .02)
        K.rim('ochre', V8_(1.075), .03, -.045, .045, F, .01, .01, .005)
        for i in range(8):
            a = (i + .5) * math.tau / 8
            tube('steel', F @ Vector((1.02 * math.cos(a), 1.02 * math.sin(a), 0)), F @ Vector((1.22 * math.cos(a), 1.22 * math.sin(a), 0)), .035, None, 8)
        prism(l, cut(.16, .035, .008), .0, .006, wall(F @ Vector((0, .965, -.10)), (0, -1, 0)))
    for i in range(16):                    # beads of light by the floor: green goes home, blue to water, red is not to be gone
        y = 1.0 + i * .75
        cx, cz = way(y)
        m = 'green' if y < 6 else 'red' if i % 3 == 0 and y > 9 else 'cyan'
        for s in ((1,) if i % 2 else (-1,)):
            p = Vector((cx + s * .74, y, cz - .70))
            prism('dark', V8_(.055), -.02, .02, wall(p, (-s, -.4, .5)))
            prism(m, V8_(.038), .02, .026, wall(p, (-s, -.4, .5)))
    cx, cz = way(5.2)                      # the hand drill left by the vein, its hose goes home
    D_ = move(cx + .62, 5.0, cz - .62) @ spin(-.5) @ spin(-.35, 'Y')
    prism('ochre', cut(.62, .26, .07), -.12, .12, D_)
    prism('slate', cut(.28, .34, .06, .20, 0), -.14, .14, D_)
    tube('steel', (.30, 0, 0), (.72, 0, 0), .035, D_, 12, .006)
    prism('cyan', cut(.12, .05, .01), .125, .13, D_)
    hose('hv', [D_ @ Vector((-.3, 0, 0)), Vector((cx + .55, 4.2, cz - .84)), Vector((way(2.5)[0] + .5, 2.5, way(2.5)[1] - .86)), Vector((.45, -.6, -.82))], .028, None, 8)
    return cam_


def glass_():
    cam_ = _base['glass']()
    X_ = lambda y: 1.6 * math.sin(y * .12) + .05
    for i in range(17):                    # a footbridge on suckers: the floor is as smooth as ice
        y = -.8 + i * 1.75
        F = move(X_(y), y, -1.36) @ spin(-math.atan(.19 * math.cos(y * .12)))
        prism('deck', cut(1.15, 1.66, .16), -.05, .0, F)
        for s in (-1, 1):
            slab('line', s * .60 - .008, s * .60 + .008, -.80, .80, -.035, -.012, F, .002)
            tube('slate', F @ Vector((s * .42, 0, -.05)), F @ Vector((s * .42, 0, -.13)), .10, None, 14, .17)
    for x, y, a, m in ((-1.35, 3.6, .55, 'tint_c'), (2.05, 6.6, -.65, 'tint_c'), (-.95, 11.0, .5, 'tint_a'), (3.1, 14.6, -.6, 'tint_c')):       # plates that put out a reflection where people went astray
        F = wall((x, y, -.15), (math.sin(a), -math.cos(a), 0))
        shell(F, cut(1.25, 1.9, .3), .08, m, .025)
        for s in (-1, 1):
            leg([F @ Vector((s * .45, -.7, -.05)), F @ Vector((s * .55, -1.22, -.45))], .07, .07, 'slate')
        prism('ochre', [(-.22, -.14), (.10, -.14), (.10, -.26), (.34, 0), (.10, .26), (.10, .14), (-.22, .14)] if x < .5 else [(.22, .14), (-.10, .14), (-.10, .26), (-.34, 0), (-.10, -.26), (-.10, -.14), (.22, -.14)], .085, .095, F @ move(0, .25, 0))
        lightbar(F @ move(0, .80, .06), .8, .05, 'line_w', .01)
        LAMP('AREA', beam(tuple(F @ Vector((0, .9, .35))), tuple(F.to_3x3() @ Vector((0, -1, -.35)))), 9, (1, .86, .66), size=.3)
    return cam_


def comb_():
    cam_ = _base['comb']()
    s_ = 11.6
    for i in (-2, -1, 0, 1):
        for j in range(0, 5):
            cx, cy = (i + .5) * s_, 4 + j * s_
            for z, m in ((1.75, 'slate'), (4.55, 'slate')):
                K.rim(m, cut(7.5, 7.5, 2.5, cx, cy), .30, z - .28, z + .28, E4, .15, .15, .08)
                K.rim('ochre', cut(7.62, 7.62, 2.54, cx, cy), .08, z - .06, z + .06, E4, .04, .04, .02)
            worn = (i, j) in ((-1, 1), (0, 3))
            for fx, fy, d in ((cx - 3.80, cy, (-1, 0, 0)), (cx + 3.80, cy, (1, 0, 0)), (cx, cy - 3.80, (0, -1, 0))):
                gauge((fx, fy, 2.45), d, '−8' if worn else '0', 'amber' if worn else 'green', .70)
                leg([Vector((fx, fy, 1.9)) + Vector(d) * -.10, Vector((fx, fy, 4.4)) + Vector(d) * -.10], .30, .22, 'slate')
    F = move(.35, 17.6, 0) @ spin(.06)      # the carrier that goes after the digger
    prism('slate', cut(2.6, 4.4, .6), .35, .85, F)
    prism('army', cut(2.4, 4.2, .55), .85, 1.05, F)
    K.rim('line_w', cut(2.66, 4.46, .62), .03, .52, .58, F, .05, .05, .006)
    for s in (-1, 1):
        for q in (-1.5, 0, 1.5):
            tube('rubber', (s * 1.05, q, .40), (s * 1.42, q, .40), .40, F, 24)
            tube('grey', (s * 1.42, q, .40), (s * 1.46, q, .40), .20, F, 8)
    for i in range(90):
        q = R.uniform(.18, .55)
        box('iron', (q, q * .8, q * .7), F @ move(R.uniform(-.9, .9), R.uniform(-1.7, 1.7), 1.05 + q * .3 + max(0, .7 - .45 * abs(R.gauss(0, 1)))) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.5, .5), 'X'), q * .1)
    for y in np.arange(4, 60, 5.8):        # the light goes along the street in planes
        lightbar(wall((-.1, y, 6.0), (0, 0, -1), (0, 1, 0)), 4.6, .5, 'panel_c', .03)
        LAMP('AREA', move(-.1, y, 5.8), 330, (.86, .93, 1), size=1.4)
    return cam_


def silent_():
    cam_ = _base['silent']()
    F = wall((0, 6.90, -.45), (0, -1, 0))
    K.rim('slate', cut(4.3, 4.0, .85), .42, -.10, .26, F, .08, .08, .05)
    for i, (x, y, w, h) in enumerate(((-1.95, 0, .10, 1.9), (1.95, 0, .10, 1.9))):
        lightbar(F @ move(x, y, .26), w, h, 'red', .02)
    E_ = F @ move(.86, -.55, .16)          # the ear: it listens to the door, the line is flat
    prism('slate', cut(.95, .62, .14), -.04, .10, E_)
    prism('black', cut(.84, .50, .11), .10, .108, E_)
    prism('green', cut(.70, .012, .003, 0, -.02), .108, .112, E_)
    text('СЛУШАЕТ', .075, 'name', E_ @ move(-.18, .16, .112))
    text('412 СУТОК', .075, 'green', E_ @ move(.02, -.16, .112))
    for s in (-1, 1):
        leg([E_ @ Vector((s * .40, .25, .02)), E_ @ Vector((s * .62, .55, .05)), E_ @ Vector((s * .62, .55, -.10))], .05, .05, 'steel')
    tube('steel', (-1.35, 6.55, -2.05), (-1.35, 6.75, .65), .06, None, 14)      # the pipe one knocks on, worn bright at the height of a hand
    tube('bright', (-1.35, 6.655, -.75), (-1.35, 6.685, -.35), .064, None, 14)
    LAMP('AREA', beam((.86, 6.2, -.2), (0, 1, -.5)), 5, (.5, 1, .7), size=.3)
    return cam_


def mirror_():
    cam_ = _base['mirror']()
    rad = lambda y, a: 9.5 + 1.2 * N(2 * math.cos(a), y * .15, 2 * math.sin(a)) - 4.6 * max(0, -math.sin(a)) ** 3
    zf = lambda y: -rad(y, -math.pi / 2)
    z = max(zf(y) for y in range(0, 32)) + .10
    for s in (-1, 1):                      # two rails, a gate that rolls on them, a line of light that parts a plate
        prism('slate', cut(.26, .20, .05), 0, 32, ALONG(s * 2.25, 0, z + .08))
        slab('steel', s * 2.25 - .05, s * 2.25 + .05, 0, 32, z + .18, z + .22, E4, .01)
    y = 15.5
    leg([Vector((-2.25, y, z + .3)), Vector((-2.7, y, z + 2.6)), Vector((-1.9, y, z + 4.7)), Vector((1.9, y, z + 4.7)), Vector((2.7, y, z + 2.6)), Vector((2.25, y, z + .3))], .62, .62)
    for s in (-1, 1):
        shell(wall((s * 2.48, y - .33, z + 1.5), (0, -1, 0)), cut(.62, 2.0, .16), .09, 'white', .03)
        prism('ochre', cut(.8, 1.7, .2, s * 2.25, y), z + .14, z + .5, E4)
        lightbar(wall((s * 2.15, y - .33, z + 3.7), (0, -1, 0)), .08, 1.4, 'line', .02)
    shell(wall((0, y - .33, z + 4.7), (0, -1, 0)), cut(2.6, .60, .16), .09, 'white', .03)
    text('НЕ СМОТРИ НА ЛУЧ', .22, 'black', wall((0, y - .43, z + 4.7), (0, -1, 0)))
    leg([Vector((1.5, y, z + 4.5)), Vector((1.75, y - .5, z + 3.6)), Vector((2.3, y - .6, z + 2.9))], .24, .26, 'ochre')
    tube('cutline', (2.3, y - .6, z + 2.85), (3.6, y - .5, z + 1.6), .018, None, 8)
    LAMP('POINT', move(3.3, y - .8, z + 1.9), 260, (.60, .82, 1), size=.06)
    for i in range(40):                    # sparks fall slowly here
        a, v, t_ = R.uniform(0, math.tau), R.uniform(.4, 1.6), R.uniform(.1, 1.1)
        p = lambda t: (3.5 + v * t * math.cos(a), y - .6 + v * t * math.sin(a), z + 1.7 + .6 * t - .81 * t * t)
        tube('hot_a', p(t_), p(t_ + .05), .007, None, 5)
    for x, y_, a in ((-3.4, 11.5, .5), (3.7, 9.0, -.55)):                            # black curtains against the glare
        F = wall((x, y_, z + 1.3), (math.sin(a), -math.cos(a), 0))
        K.rim('slate', cut(2.0, 2.5, .3), .10, -.05, .05, F, .03, .03, .02)
        for i in range(9):
            tube('padding2', F @ Vector((-.80 + i * .20, -1.12, .02)), F @ Vector((-.80 + i * .20, 1.12, .02)), .105, None, 10)
    return cam_


if VIEW in _base:
    K.GLOW.setdefault('hot_a', ('#ff6a00', 2.6))
    K.SURF.setdefault('bright', ('#cfd3d8', .30, .9, 0, 0))
    globals()[VIEW] = globals()[VIEW + '_']
