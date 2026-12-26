"""The yard of «Рудный-7» grown to the edge of its crater, with the way down into the town.

    blender -b --factory-startup -P rudny_top.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: top (from the end of the ore road, at the height of the eyes), topmap (the whole of it from above, coloured by stages), shape (the lift, a house and a tank as black outlines).
What is new stands by town_top.py, what is old by the data of the game; the ribs, the capsules and the roofs are the same as in the town below (town_kit.py).
"""
import json
import math
import os
import sys

ME = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ME)
sys.dont_write_bytecode = True
_a = sys.argv[sys.argv.index('--') + 1:]
WHAT = _a[2]
_keep = sys.argv[:]
sys.argv = _keep[:_keep.index('--') + 1] + [_a[0], _a[1], 'hall' if WHAT == 'top' else 'cut'] + _a[3:]
_t = open(os.path.join(ME, 'town.py'), encoding='utf8').read()
exec(compile(_t[:_t.index('# ---- the emptiness as one body')], 'town.py', 'exec'), globals())
sys.argv = _keep
import town_top as U  # noqa: E402

VIEW = {'top': 'meso', 'topmap': 'stages', 'shape': 'stages'}[WHAT]       # how the old yard is to be built
FAST = '--fast' in _a
CUT = False
NEW = 10                                 # the stages of the town are kept apart from those of the old yard
X, Y = U.DISC[0], -U.DISC[1]


def st(i):
    stage(NEW + i)


def lane():
    """From the end of the road to the lift: plates, two edges of light, three portals that tell how far it is."""
    st(4)
    x0, x1, xm = 75.2, 82.0, 78.6
    for i in range(16):
        y0 = -20.4 + i * 3.8
        for j in range(2):
            slab('slab', x0 + j * 3.4 + .03, x0 + (j + 1) * 3.4 - .03, y0 + .03, y0 + 3.77, -.10, .02 + R.gauss(0, .004), E4, .02)
    for x in (x0 - .12, x1 + .12):
        slab('slate', x - .14, x + .14, -20.4, 40.4, -.1, .20, E4, .04)
        slab('line_w', x - .03, x + .03, -20.2, 40.2, .195, .21, E4, .004)
    for i in range(14):                    # arrows of light in the floor: they run to the lift while its gate is open
        y0 = -18 + i * 4.0
        for s in (-1, 1):
            prism('line_w', [(xm + s * 1.7, y0), (xm + s * 1.7, y0 + .30), (xm + s * .06, y0 + 1.55), (xm + s * .06, y0 + 1.25)][::s], .024, .034, E4)
    slab('lane', x0 + .3, x1 - .3, 35.6, 36.2, .025, .034, E4, 0)
    for k, (z, word) in enumerate(((14.0, 'ПОДВЕС 62 м'),)):
        y = -z
        a, b = Vector((x0 - .75, y, -.3)), Vector((x1 + .75, y, -.3))
        for p, s in ((a, 1), (b, -1)):
            leg([p, p + Vector((-s * .25, 0, 3.4)), p + Vector((-s * .05, 0, 6.2)), p + Vector((s * 1.5, 0, 8.3))], .75, .62)
            F = wall((p.x - s * .18, y - .36, 2.6), (0, -1, 0))
            shell(F, cut(.72, 3.6, .18), .09, 'white', .03)
            lightbar(F @ move(s * .52, .2, -.1), .09, 4.4, 'line', .02)
        leg([a + Vector((1.2, 0, 8.45)), b + Vector((-1.2, 0, 8.45))], .75, .70)
        F = wall((xm, y - .40, 8.15), (0, -1, 0))
        shell(F, cut(5.7, .95, .25), .10, 'slate' if k < 2 else 'ochre', .03)
        text(word, .50, 'name' if k < 2 else 'black', F @ move(0, 0, .105))
        for q in (-2, 2):
            lightbar(wall((xm + q, y, 7.75), (0, 0, -1), (0, 1, 0)), 1.6, .20, 'panel_c', .02)
            K.LIGHTS.append(('AREA', move(xm + q, y, 7.6), 260, (.86, .93, 1), 1.0))


def stable():
    """The stable of the ore trucks: the roof of the market below, stands with current, one of them with its wheel off."""
    st(4)
    canopy(88.0, 108.0, -24.0, -1.0, 0.0, 6.6, 4)
    slab('slab', 88, 108, -24, -1, -.1, .03, E4, .03)
    for i in range(3):
        x = 91.2 + i * 6.8
        slab('lane_y', x - 2.4, x - 2.3, -22, -10, .03, .036, E4, 0)
        slab('lane_y', x + 2.3, x + 2.4, -22, -10, .03, .036, E4, 0)
        F = wall((x, -7.0, 1.3), (0, -1, 0))
        prism('grey', cut(1.1, 2.6, .2), -.4, .4, F)
        lightbar(F @ move(0, 1.0, .40), .8, .10, 'green' if i != 1 else 'amber', .02)
        hose('hv', [(x + .3, -7.5, 1.6), (x + .5, -8.4, .9), (x + .6, -9.2, .5), (x + .5, -10.1, 1.1)], .06, None, 8)
        K.LIGHTS.append(('AREA', move(x, -14, 6.4), 300, (1, .86, .68), 1.5))
    for i in range(8):
        prism(('ochre', 'white', 'grey')[i % 3], cut(1.2, .9, .14, 89.5 + (i % 4) * 1.4, -4.5 + (i // 4) * 1.2), .05, .95, E4)


def waiting():
    """Two capsules like those below, on legs: a warm room with a window on the lift, a lock at the end, benches; the tank that takes half of the air of the lock."""
    st(4)
    y0, z = 45.7, 1.1
    for i, a in enumerate((87.4, 95.2)):
        capsule(a, a + 7.4, y0, z, 3.4, 4, 'canteen', 'b', False, 'З·%d' % (i + 1), ('З·1' if not i else None, 'nose' if i else None))
        st(4)
        for x in (a + 1.2, a + 6.2):
            for y in (y0 + 1.0, y0 + 5.0):
                leg([Vector((x, y, z - .5)), Vector((x, y, -.2))], .45, .45)
        for k in range(3):
            K.LIGHTS.append(('AREA', move(a + 1.6 + k * 2.1, y0 + 2.6, z + 2.9), 70, (1, .84, .62), 1.2))
        prism('padding2', cut(5.6, .6, .1, a + 3.7, y0 + 4.9), z + .42, z + .56, E4)
    stage(0)
    keep, body.FILE[0] = body.FILE[0], ''
    for i, (x, cl) in enumerate(((89.6, 'cloth_a'), (91.7, 'overall'), (93.6, 'cloth_b'), (97.4, 'overall'), (99.2, 'sheet'))):
        if i % 2:
            men.sitting(move(x, y0 + 4.6, z) @ spin(math.pi), cloth=cl, cap='knit', seed=i + 2.0)
        else:
            standing(move(x, y0 + 1.5, z) @ spin(math.pi + .3 * (i - 2)), i + 3.0, cloth=cl, cap='knit', lean=.04, hands=((.27, .10, .95), (-.27, .12, .95)))
    body.FILE[0] = keep
    st(4)
    deck(86.4, 103.4, y0 - 1.95, y0 + .1, z)
    rail((90.4, y0 - 1.9, z), (103.4, y0 - 1.9, z))
    leg([Vector((86.6, y0 - .9, z - .12)), Vector((83.6, y0 - 2.2, .0))], 1.6, .16, 'deck')
    for k in range(2):
        tube('white', (87.6, 54.2 + k * 2.5, 1.5), (95.6, 54.2 + k * 2.5, 1.5), 1.1, None, 28)
        for x in (89, 94):
            K.rim('slate', cut(2.6, 2.6, .7), .24, -.15, .15, frame_x(x, 54.2 + k * 2.5, 1.5), .1, .1, .04)
    hose('dark', [(87.6, 54.2, 1.5), (86.2, 53.6, 1.4), (84.6, 52.0, .5), (83.6, 50.6, .2)], .22, None, 12)


def board():
    """The board by the lane: the lift and the town in section, where the car is now. Who comes for the first time learns here that there is a town below."""
    st(4)
    F = wall((86.9, 34.2, 2.75), (-.30, -.95, 0))
    for s in (-1, 1):
        leg([F @ Vector((s * 1.9, -2.9, -.1)), F @ Vector((s * 1.9, 1.9, -.1))], .22, .26)
    prism('slate', cut(4.4, 3.5, .35), -.16, .06, F)
    prism('black', cut(4.1, 3.2, .28), .06, .07, F)
    G = F @ move(0, 0, .075)
    text('ГОРОД', .36, 'name', G @ move(-.95, 1.25, 0))
    prism('amber', [(-.17, .13), (0, -.15), (.17, .13)][::-1], 0, .004, G @ move(.08, 1.25, 0))
    text('27 м', .36, 'name', G @ move(.95, 1.25, 0))
    prism('line_w', cut(3.6, .035, .01, 0, .82), 0, .004, G)                                      # the ground
    prism('cyan', [(-1.75, -.95), (-1.75, -.35), (-1.2, .05), (1.2, .05), (1.75, -.35), (1.75, -.95), (1.2, -1.2), (-1.2, -1.2)][::-1], 0, .003, G)
    prism('black', [(-1.70, -.92), (-1.70, -.37), (-1.18, .01), (1.18, .01), (1.70, -.37), (1.70, -.92), (1.18, -1.16), (-1.18, -1.16)][::-1], .003, .006, G)
    for y in (-.25, -.55, -.85):
        for i in range(9):
            if not 3 < i < 5:
                prism('warm', cut(.24, .12, .03, -1.3 + i * .325, y), .006, .009, G)
    for x in (.95, 1.35):
        prism('line_w', cut(.02, 1.35, .004, x, .20), .006, .009, G)
    prism('amber', cut(.36, .10, .03, 1.15, .84), .009, .013, G)
    prism('green', cut(.09, .9, .02, -.02, -.55), .009, .012, G)
    lightbar(F @ move(0, 1.86, .02), 3.8, .10, 'line_w', .02)


def pads():
    """Two raised pads for boats: legs, a hatched edge that says it is hot, the number on the side."""
    st(4)
    for x, y, num in ((-19.0, 88.0, '2'), (18.0, 91.0, '3')):
        st(4 if num == '2' else 5)
        P = [(11.6 * math.cos((i + .5) * math.tau / 8), 11.6 * math.sin((i + .5) * math.tau / 8)) for i in range(8)]
        F = move(x, y)
        prism('slate', K.inset(P, .5), 2.2, 2.9, F)
        prism('deck', P, 2.9, 3.2, F)
        K.rim('ochre', K.inset(P, .4), .5, 3.2, 3.23, F, .1, .1, .01)
        K.rim('lane', [(5 * math.cos(i * math.tau / 24), 5 * math.sin(i * math.tau / 24)) for i in range(24)], .4, 3.2, 3.22, F, .1, .1, .005)
        for i in range(8):
            p = P[i]
            leg([Vector((x + p[0] * .92, y + p[1] * .92, 2.4)), Vector((x + p[0] * 1.06, y + p[1] * 1.06, -.2))], .6, .6)
            m = (i + 1) * math.tau / 8
            G = wall((x + 10.76 * math.cos(m), y + 10.76 * math.sin(m), 2.95), (math.cos(m), math.sin(m), 0))
            lightbar(G, 5.6, .12, 'line', .02)
            if i in (4, 5, 6):
                text(num, 1.6, 'name', G @ move(0, -1.2, .1))
        leg([Vector((x + 9, y - 6, 2.9)), Vector((x + 17, y - 12, 0))], 2.6, .25, 'deck')
        for k in range(5):
            prism(('white', 'ochre', 'grey')[k % 3], cut(1.6, 1.2, .2, x - 6 + k * 1.8, y + 7.5), 3.2, 4.4, E4)


def fins():
    """The wing: blades that give the heat of 144 people and their works to the black sky. They stand edge on to the sun."""
    st(3)
    for i in range(7):
        y = 14.5 + i * 5.8
        for a, b in ((-101.6, -92.2), (-91.8, -82.4)):
            shell(wall(((a + b) / 2, y - .08, 8.6), (0, -1, 0)), cut(b - a, 11.6, (1.2, 1.2, 2.4, 2.4)), .10, 'white', .03)
            shell(wall(((a + b) / 2, y + .08, 8.6), (0, 1, 0)), cut(b - a, 11.6, (1.2, 1.2, 2.4, 2.4)), .10, 'white', .03)
            for q in range(4):
                for s in (-1, 1):
                    tube('steel', (a + 1.2, y + s * .20, 4.4 + q * 2.6), (b - 1.2, y + s * .20, 4.4 + q * 2.6), .05, None, 6)
        for x in (-100, -92, -84):
            leg([Vector((x, y, -.2)), Vector((x, y, 2.9))], .55, .55)
        slab('red_paint', -101.0, -83.0, y - .20, y + .20, 2.55, 2.85, E4, .06)
    for x, m in ((-81.4, 'red_paint'), (-80.6, 'water')):
        tube(m, (x, 13, .8), (x, 51, .8), .28, None, 14)
    for m, x, y0, y1 in (('red_paint', -81.4, 48, 60), ('water', -80.6, 47, 59.3)):        # under the road the pipes lie in the ground
        hose(m, [(x, y0, .8), (x + 1.2, y0 + .2, -.1), (-71.6, y0 + 1.4, -.1), (-70.4, y0 + 1.6, .8), (2, y1, .8)], .22, None, 12, 6)


def watch_row():
    """Six capsules in the rack in which they came: they never went down, the guard sleeps in them."""
    st(2)
    for q in range(2):
        z = .75 + q * 4.35
        for i in range(3):
            a = -24.4 + i * 7.75
            capsule(a, a + 7.4, 57.4, z, 3.3, 2, 'bar_a', 'f', False, 'С·%d' % (i + 1 + q * 3), (None, None))
            st(2)
            K.LIGHTS.append(('AREA', move(a + 3.7, 60, z + 2.8), 60, (1, .82, .60), 1.4))
        slab('grate', -24.6, -1.2, 55.6, 57.4, z - .1, z, E4, .02)
        rail((-24.6, 55.7, z), (-1.2, 55.7, z))
    for x in (-24.7, -16.8, -9.0, -1.0):
        for y in (57.0, 63.6):
            leg([Vector((x, y, -.2)), Vector((x, y, 9.6))], .40, .40, 'army2')


def empties():
    """What the train brings back: bins in rows and a crane that stands over them on four legs."""
    st(4)
    for i in range(12):
        for j in range(3):
            for q in range((i * 5 + j * 3) % 4):
                x, y = -97 + i * 3.0, -57 + j * 8.4
                prism(('ochre', 'grey', 'white', 'slate')[(i + j + q) % 4], cut(2.5, 7.0, .3, x, y), q * 2.7 + .05, q * 2.7 + 2.55, E4)
    for x in (-82.0,):
        for y in (-61.0, -29.5):
            leg([Vector((x - 3.6, y, 0)), Vector((x - 1.2, y, 10.8))], .8, .8, 'ochre')
            leg([Vector((x + 3.6, y, 0)), Vector((x + 1.2, y, 10.8))], .8, .8, 'ochre')
        leg([Vector((x, -63, 11.4)), Vector((x, -27.5, 11.4))], 2.6, 1.3, 'slate')
        prism('white', cut(3.4, 3.0, .4, x, -45), 12.0, 13.2, E4)
        for q in range(4):
            lightbar(wall((x, -58 + q * 8.6, 10.74), (0, 0, -1), (1, 0, 0)), 4.0, .24, 'panel_c', .02)
            K.LIGHTS.append(('AREA', move(x, -58 + q * 8.6, 10.6), 260, (.86, .93, 1), 1.2))


def post(x, y, z=0.0, name='2', a=0.0):
    """A watch on the crest: one leg with cut corners, a room that hangs over the slope, eyes and a gun with their own gauges."""
    st(5)
    F = move(x, y, z) @ spin(a)
    leg([F @ Vector((0, 0, -3)), F @ Vector((0, 0, 7.5)), F @ Vector((.6, 0, 9.0))], 1.6, 1.6)
    for s in (-1, 1):
        leg([F @ Vector((-2.8, s * 2.0, -2.5)), F @ Vector((-.4, 0, 7.8))], .45, .45)
    G = F @ move(.8, 0, 8.7)
    O = [(q * math.cos((i + .5) * math.tau / 8), q * math.sin((i + .5) * math.tau / 8)) for q in (2.1, 3.0, 2.5) for i in range(8)]
    loft('slate', [[(*p, h) for p in O[i * 8:i * 8 + 8]] for i, h in ((0, 0), (1, .9))], G, closed=True, caps=True)
    loft('inside', [[(p[0] * .97, p[1] * .97, h) for p in O[8:16]] for h in (.9, 1.9)], G, closed=True)
    loft('white', [[(*p, h) for p in O[i * 8:i * 8 + 8]] for i, h in ((1, 1.9), (1, 2.3), (2, 3.0))], G, closed=True, caps=True)
    for i in range(8):
        p = O[8 + i]
        tube('slate', (*p, .9), (*p, 2.0), .10, G, 6)
    tube('slate', (0, 0, 3.0), (0, 0, 3.7), .5, G, 12)
    prism('grey', cut(1.6, .8, .2), 3.7, 4.4, G)
    for s in (-.2, .2):
        tube('dark', (.7, s, 4.05), (2.6, s, 4.15), .07, G, 8)
    tube('steel', (-1.2, 0, 3.0), (-1.2, 0, 6.4), .04, G, 6)
    box('beacon', (.16, .16, .12), G @ move(-1.2, 0, 6.4), .03)


def gate():
    """The pass: two posts, a beam over the road with the name, a boom."""
    top_ = lambda x, y: ground(x, y)[0]
    post(137.0, -27.5, top_(137, -27.5) - 1.5, '1', .1)
    post(139.5, -54.5, top_(139.5, -54.5) - 1.5, '1', -.1)
    st(5)
    a, b = Vector((138.0, -33.4, -.5)), Vector((138.6, -48.0, -.5))
    for p in (a, b):
        leg([p, p + Vector((0, 0, 7.6))], .9, .9)
    leg([a + Vector((0, .6, 7.9)), b + Vector((0, -.6, 7.9))], .9, 1.2)
    F = wall(((a.x + b.x) / 2 + .55, (a.y + b.y) / 2, 7.4), (1, .04, 0))
    shell(F, cut(10.5, 1.5, .4), .10, 'slate', .03)
    text('РУДНЫЙ-7', 1.05, 'name', F @ move(0, 0, .105))


def ring_road():
    st(4)
    L = [Vector((x, -z)) for x, z in U.RING]
    for a, b in zip(L, L[1:]):
        d = b - a
        n = max(1, int(d.length / 4))
        ang = math.atan2(d.y, d.x)
        for i in range(n):
            c = a + d * (i + .5) / n
            for s in (-1, 1):
                q = c + Vector((-d.y, d.x)).normalized() * s * 1.8
                h = max(ground(q.x + u, q.y + v)[0] for u in (-2, 0, 2) for v in (-2, 0, 2)) + .10
                slab('slab', -d.length / n / 2 + .04, d.length / n / 2 - .04, -1.75, 1.75, -.40, R.gauss(0, .006), move(q.x, q.y, h) @ spin(ang), .02)
        if WHAT == 'top':
            for i in range(0, int(d.length), 9):
                c = a + d * i / d.length + Vector((-d.y, d.x)).normalized() * 4.0
                h = ground(c.x, c.y)[0]
                slab('slate', -.05, .05, -.05, .05, -.2, .9, move(c.x, c.y, h), .01)
                slab('line_w', -.06, .06, -.06, .06, .78, .86, move(c.x, c.y, h), .01)


def old_yard():
    headframe(-30, None)
    hoist()
    galleries()
    bins()
    globals()['house_old']()
    tanks()
    stage(2)
    for q in ((-50, -38, 18, 9.5), (-62, -3, 12, 6)):
        heap(*q)
    pad()
    docks()
    yard()
    siege()
    warnings()
    vein()
    road_in()
    K.DETAIL[0] = 1
    T.train(at(59.5, 52.6, .012), 4)


# the names that the kit took over are given back to the old yard
_r = open(os.path.join(ME, 'rudny.py'), encoding='utf8').read()
_i = _r.index('def house():')
exec(compile(_r[_i:_r.index('\ndef tanks():')].replace('def house():', 'def house_old():'), 'rudny.py', 'exec'), globals())
K.DETAIL[0] = 1
stage(0)
if WHAT != 'shape':
    old_yard()
    st(4)
    disc()
    lane()
    stable()
    waiting()
    board()
    pads()
    fins()
    watch_row()
    empties()
    gate()
    post(-107, 110, ground(-107, 110)[0] - 1.0, '2', 2.4)
    post(-107, -107, ground(-107, -107)[0] - 1.0, '3', -2.4)
    ring_road()
    stage(0)
    K.DETAIL[0] = 2 if WHAT == 'top' else 1
    if WHAT == 'top':
        men.walking(move(85.15, 23.6, .0) @ spin(.25), ('ochre', 'white'))       # one with a case walks to the lift, one by its post lets the car on
        men.at_plug(move(X + 2.75, Y - 9.1, .03))
        K.DETAIL[0] = 1
        men.walking(move(76.5, 27.0, .03) @ spin(-.1), ('white', 'ochre'))
        men.on_watch(move(X - 3.3, Y - 6.4, .16) @ spin(1.1))
        men.counting(move(X + 3.2, Y + .9, .06) @ spin(2.6))
        men.on_watch(move(X + 3.1, Y - 1.0, .06) @ spin(3.0))
        men.walking(move(X - 3.1, Y + .4, .06) @ spin(2.8), ('white', 'slate'))
        men.on_watch(move(85.6, 31.2, 0) @ spin(-.6))
        men.counting(move(87.9, 30.9, 0) @ spin(.35))
        men.walking(move(85.2, 43.3, .5) @ spin(-1.2), ('army', 'white'))
        K.DETAIL[0] = 2
        T.car(move(X, Y - .3, .07), 1)                                          # one car of the train, with goods for the town
        K.DETAIL[0] = 1
        T.car(move(X - .1, 25.6, .03), 2)
        cart(move(91.2, 33.2, 0) @ spin(1.9), True)
        for i, (x, y, q) in enumerate(((94.6, 37.8, 0), (96.0, 38.3, .3), (94.9, 39.2, .1), (95.4, 38.3, 0))):
            F = move(x, y, .0 if i < 3 else .95) @ spin(q)
            prism(('ochre', 'white', 'grey', 'white')[i], cut(1.25, .95, .16), .04, .90, F)
            prism('slate', cut(1.3, 1.0, .17), .80, .95, F)
        st(4)
    K.DETAIL[0] = 1
    K.pour()
    K.settle()
    for q in ((66.0, 27.4, 0), (98.0, 16.0, 0)):
        F = at(*q)
        ox.body(FOLDER, F)
        ox.marks(F)
        K.pour()
        K.settle()
    if WHAT == 'top':
        G_['ground'] = ground
        near = (70, 112, -62, 10)
        G_['land'](*near, .30 if not FAST else .5, 'near')
        G_['land'](-240, near[0] + .5, -240, 240, 1.4, 'w')
        G_['land'](near[1] - .5, 260, -240, 240, 1.4, 'o')
        G_['land'](near[0], near[1], -240, near[2] + .5, 1.2, 's')
        G_['land'](near[0], near[1], near[3] - .5, 240, 1.2, 'n')
        free = lambda x, y, s: not (74 < x < 83 and -22 < y < 56) and not (45 < x < 87.5 and -98 < y < -20) and not (87 < x < 109 and -25 < y < 0) and off_way(x, -y) > 5 + s and not (x < 46) and math.hypot(x - 84, y - 18) > 5 + s and not (83 < x < 105 and 27 < y < 59)
        soil.scatter(soil.strew(9000, near, lambda x, y: ground(x, y)[0], free, []), G_['dust'](), 'stones')
    else:
        G_['ground'] = ground
        G_['land'](-190, 215, -190, 190, 1.2, 'near')
else:                                      # the outlines: the way in and a house; with --old the house of the first look
    globals()['hang'] = lambda *q: None
    if not OLD_LOOK:
        st(4)
        disc()
    st(4)
    house('homes_1', 4, 47.5, 62.5, 7.2, 'b', 3.4, False)
    K.pour()
    K.settle()

for kind, F_, pw, colour, size in K.LIGHTS if WHAT == 'top' else ():
    G_['lamp'](kind, F_, pw, colour, size=size)
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 4.6, .0093, (1, .965, .92)
az, el = [math.radians(q) for q in {'top': (212, 13), 'topmap': (150, 46), 'shape': (150, 46)}[WHAT]]
so = bpy.data.objects.new('sun', sun)
so.matrix_world = Vector((-math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(so)
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.55, .66, .85, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', .55 if WHAT == 'topmap' else .09
w.node_tree.links.new(lp.outputs['Is Diffuse Ray'], mul.inputs[0])
w.node_tree.links.new(mul.outputs['Value'], bg.inputs[1])
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        for v in pr.devices:
            v.use = v.type == kind
        sc.cycles.device = 'GPU'
        break
    except TypeError:
        continue
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = (40 if FAST else 170), True, 5
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 60 if FAST else 100
sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 90
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
eye, look, fov, ex = {'top': ((84.5, 12.6, 1.75), (80.7, 47.4, 9.0), 72, 1.15), 'topmap': ((-60, -330, 235), (22, -6, 0), 30, .2), 'shape': ((68, -60, 15), (68, 40, 8.2), 30, 0)}[WHAT]
cam.angle, cam.clip_start, cam.clip_end = math.radians(fov), .05, 300000
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if WHAT != 'top':
    cam.type, cam.ortho_scale = 'ORTHO', {'topmap': 336, 'shape': 50}[WHAT]
if WHAT == 'topmap':
    tint = {1: (.30, .055, .045), 2: (.17, .25, .12), 3: (.05, .20, .42), 4: (.70, .30, .02), 11: (.30, .055, .045), 12: (.17, .25, .12), 13: (.24, .12, .46), 14: (.05, .20, .42), 15: (.70, .30, .02)}
    for i, c in tint.items():
        m = bpy.data.materials.new('st%d' % i)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (*c, 1), .7
        if i > 10:                         # what is new stands out from what was
            b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*c, 1), .28
        for o in K.TAKEN.get(i, ()):
            if o.data.materials[0].name.startswith(('lane', 'vein', 'inside', 'warm', 'cold', 'amber', 'cyan', 'slat', 'line', 'panel', 'name')) and not o.data.materials[0].name == 'slate':
                continue
            o.data.materials.clear()
            o.data.materials.append(m)
if WHAT == 'shape':
    m = bpy.data.materials.new('blackest')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
    for o in bpy.data.objects:
        if o.type in ('MESH', 'FONT') and not o.get('ink'):
            if o.data.materials and o.data.materials[0].name == 'pane':
                continue
            o.data.materials.clear()
            o.data.materials.append(m)
    w.node_tree.links.remove(bg.inputs[1].links[0])
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.62, .63, .64, 1), 1.0
    sun.energy = 0
    sc.view_settings.view_transform, sc.view_settings.look = 'Standard', 'None'
if WHAT == 'top':
    far.glows()
    far.country(G_['dust'](), eye)
    for o in bpy.data.objects:
        if o.name.startswith('country'):
            o.location.z -= 2.0
    far.stars(eye)
    g = Vector(look) - Vector(eye)
    way_ = lambda t, up=0.0: Vector((math.cos(math.atan2(g.y, g.x) - math.radians(t)) * math.cos(up), math.sin(math.atan2(g.y, g.x) - math.radians(t)) * math.cos(up), math.sin(up)))
    far.planet(Vector(eye) + way_(-27, math.radians(19)) * 120000, 120000 * math.tan(math.radians(4.6)), so.matrix_world.to_3x3() @ Vector((0, 0, 1)))
sc.view_settings.exposure = ex
sc.render.filepath = os.path.join(OUT, 'rudny-%s.jpg' % WHAT)
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
marks = {p[0]: ((p[2] + p[3]) / 2, -(p[4] + p[5]) / 2, p[6] * (.9 if p[0] in ('disc', 'fins', 'gate', 'post_nw', 'post_sw') else .5)) for p in U.PARTS}
marks.update({'head': (8, 48, 40), 'docks': (63.5, -84, 0), 'yard': (0, -15, 6), 'command': (0, 16, 9), 'spheres': (49, 0, 17), 'tanks': (-41, -31, 19), 'pad1': (0, -66, .2), 'panels': (59, 36, 3), 'vein': (82, -78, 4), 'road': (112, -39, 0), 'ring': (113, 8, 0), 'heap': (-50, 38, 9)})
json.dump({k: [round(v, 4) for v in world_to_camera_view(sc, co, Vector(p))[:2]] for k, p in marks.items()}, open(os.path.join(OUT, 'marks-rudny-%s.json' % WHAT), 'w'))
bpy.ops.render.render(write_still=True)
print('SHOT', WHAT, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
