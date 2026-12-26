"""The machine hall of the works «Север», grouped by work, and one thing that goes through it.

    blender -b --factory-startup -P sever.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: hall (the hall opened from the north-west, a colour for each work), good and bad (the hub after every step: laid right, laid 9 mm off,
the error drawn three times larger), eye (from the ring, by the presses).
All places are read from sever_data.py; the parts are the kit of ../moon-by-demand.
"""
import json
import math
import os
import random
import sys

ME = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.join(os.path.dirname(ME), 'moon-by-demand')
sys.dont_write_bytecode = True
sys.path[:0] = [ME, KIT]
_arg = sys.argv[sys.argv.index('--') + 1:]
_old = sys.argv[:]
sys.argv = _old[:_old.index('--') + 1] + [_arg[0], _arg[1], 'meso']
_s = open(os.path.join(KIT, 'rudny.py'), encoding='utf8').read()
_g = {'__file__': os.path.join(KIT, 'rudny.py'), '__name__': 'kit'}
exec(compile(_s[:_s.index('# ---- together')], os.path.join(KIT, 'rudny.py'), 'exec'), _g)
globals().update({k: v for k, v in _g.items() if not k.startswith('__')})
sys.argv = _old
import sever_data as S  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402

VIEW, FAST = _arg[2], '--fast' in _arg
R = random.Random(4)
SHOW = VIEW in ('good', 'bad')
K.SURF.update({'grate': ('#3b4146', .6, .4, 0, 0), 'scale_': ('#2a2624', .75, .35, 0, 0), 'bright': ('#cfd3d8', .30, .9, 0, 0), 'bored': ('#c2c7cc', .33, .9, 0, 0), 'blue_': ('#2f4a8a', .22, .95, 0, 0), 'straw': ('#b98a3a', .22, .95, 0, 0),
               'ash': ('#77808a', .5, .5, 0, 0), 'copper_': ('#c06a34', .26, .95, 0, 0), 'floor': ('#6f7477' if VIEW == 'hall' else '#4a4e51', .7 if VIEW != 'eye' else .38, 0, 0, 0), 'wallc': ('#9aa0a3', .8, 0, 0, 0), 'oil': ('#1b1510', .06, 0, 0, 0), 'paint_y': ('#c99a1e', .5, 0, 0, 0),
               'timber': ('#7d6a52', .7, 0, 0, 0)})
K.GLOW.update({'hot_a': ('#ff6a00', 2.6), 'hot_b': ('#e03000', .95), 'hot_c': ('#6a1400', .5), 'window_': ('#8fb0d6', .9), 'lamp_g': ('#54ff9a', 6), 'lamp_r': ('#ff2a18', 7)})
for k, (n, c, w) in S.GROUPS.items():
    K.SURF['g_' + k] = (c, .55, 0, 0, 0)
LAMP = G_['lamp']
beam = lambda o, n: wall(o, tuple(-c for c in n))


def G(x, z, h=0.0, a=0.0):
    """A place of the game in the scene."""
    return move(x, -z, h) @ spin(math.radians(a))


# ---- the hub, step by step. e: how far the blank was laid off, metres; the hub's axis is z of its frame

def ring(m, Rr, r, z0, z1, F, e=0.0, n=72, b=.004):
    """A ring whose hole stands off its middle by e along x."""
    o = lambda rad, dx, z: [(dx + rad * math.cos(i * math.tau / n), rad * math.sin(i * math.tau / n), z) for i in range(n)]
    G_ = [o(Rr - b, 0, z0), o(Rr, 0, z0 + b), o(Rr, 0, z1 - b), o(Rr - b, 0, z1), o(r + b, e, z1), o(r, e, z1 - b), o(r, e, z0 + b), o(r + b, e, z0)]
    V = [v for g in G_ for v in g]
    k = len(G_)
    put(m, V, [(j * n + i, j * n + (i + 1) % n, ((j + 1) % k) * n + (i + 1) % n, ((j + 1) % k) * n + i) for j in range(k) for i in range(n)], F, True)


def patch(m, Rr, z0, z1, a0, a1, F, up=.0012):
    """A piece of the outer side that the tool did not reach."""
    n = 26
    V, k = [], 7
    for j in range(k):
        z = z0 + (z1 - z0) * j / (k - 1)
        w = (1 - abs(2 * j / (k - 1) - 1) ** 2.2) ** .5 * .5 + .5
        for i in range(n):
            a = (a0 + a1) / 2 + (a1 - a0) / 2 * (2 * i / (n - 1) - 1) * w * (1 + .10 * math.sin(j * 5 + i))
            V.append(((Rr + up) * math.cos(a), (Rr + up) * math.sin(a), z))
    put(m, V, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(k - 1) for i in range(n - 1)], F, True)


def coils(F, r, h, m='copper_', n=12, off=0.0):
    """The stator: a ring of coils, wound in rows."""
    ring('dark', r * .60, r * .42, -h / 2 + .02, h / 2 - .02, F @ move(off, 0, 0))
    for i in range(n):
        T_ = F @ move(off, 0, 0) @ spin(i * math.tau / n) @ move(r * .76, 0, 0)
        slab('dark', -r * .17, r * .17, -.018, .018, -h / 2 + .03, h / 2 - .03, T_, .004)
        for q in range(9):
            z = -h / 2 + .036 + (h - .072) * q / 8
            for s in (-1, 1):
                tube(m, (-r * .13, s * .026, z), (r * .13, s * .026, z), .0052, T_, 8)
        for s in (-1, 1):
            for q in range(5):
                x = -r * .12 + r * .24 * q / 4
                tube(m, (x, -.026, s * (h / 2 - .03)), (x, .026, s * (h / 2 - .03)), .0052, T_, 8)


def sector(m, r0, r1, z, a0, a1, F, e=0.0, n=30):
    """A part of the face of the ring in another colour."""
    V = [(e * (1 - j) + (r0 if j == 0 else r1) * math.cos(a0 + (a1 - a0) * i / n), (r0 if j == 0 else r1) * math.sin(a0 + (a1 - a0) * i / n), z) for j in (0, 1) for i in range(n + 1)]
    put(m, V, [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)], F, False)


def dial(F, bad, k=1.0):
    tube('dark', (0, 0, -.02 * k), (0, 0, .03 * k), .58 * k, F, 48)
    tube('enamel', (0, 0, .03 * k), (0, 0, .035 * k), .53 * k, F, 48)
    for i in range(21):
        a = math.radians(210 - i * 12)
        tube('black' if i < 13 else 'red_paint', (.42 * k * math.cos(a), .42 * k * math.sin(a), .037 * k), (.50 * k * math.cos(a), .50 * k * math.sin(a), .037 * k), (.007 if i % 5 else .014) * k, F, 6)
    for d in ((0,) if not bad else (-14, 0, 14)):      # a needle that beats is seen three times
        a = math.radians((198 if not bad else 28) + d)
        tube('red_paint', (0, 0, .045 * k), (.40 * k * math.cos(a), .40 * k * math.sin(a), .045 * k), .014 * k, F, 8)
    tube('dark', (0, 0, .04 * k), (0, 0, .06 * k), .05 * k, F, 20)


def petals(F, r, n=8, off=0.0, shut=.86):
    """The iris that covers the stator."""
    for i in range(n):
        a = i * math.tau / n
        d = off * math.cos(a)
        P = [(r * .30, -.004), (r * .52, -r * .13), (r * (.97 + d * 0), -r * .25), (r * .99, r * .12), (r * .62, r * .20)]
        prism('slate' if i % 2 else 'grey', [(x * 1 + d, y) for x, y in P], 0, .006, F @ spin(a) @ move(0, 0, .002 * (i % 2)) @ spin((1 - shut) * .9 + d * 5), r=.001)


def inner(m, r, z0, z1, a0, a1, F, n=30, dip=0.0):
    """A piece of the inner side that the tool did not reach: it lies a little deeper than the rest."""
    V, k = [], 9
    for j in range(k):
        z = z0 + (z1 - z0) * j / (k - 1)
        w = .62 + .38 * (1 - abs(2 * j / (k - 1) - 1) ** 2.4)
        for i in range(n):
            a = (a0 + a1) / 2 + (a1 - a0) / 2 * (2 * i / (n - 1) - 1) * w * (1 + .07 * math.sin(j * 5 + i * 1.7))
            V.append(((r - .0014) * math.cos(a), (r - .0014) * math.sin(a), z))
    put(m, V, [(j * n + i + 1, j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1) for j in range(k - 1) for i in range(n - 1)], F, True)


def hub(F, step, bad=False):
    """step 1 cut, 2 hot, 3 pressed, 4 cold, 5 turned, 6 bored, 7 hardened, 8 wound, 9 assembled."""
    B, H = S.BLANK, S.HUB
    k3 = 3 if SHOW else 1                        # in the row of pictures the error is three times what it is
    e = .009 * k3 if bad else 0.0
    Rr, r, h = H['R'], H['r'], H['h']
    if step <= 2:
        m = {1: 'scale_', 2: 'hot_a'}[max(1, step)]
        tube(m, (0, 0, -B['h'] / 2), (0, 0, B['h'] / 2), B['r'], F, 48)
        if step == 1:
            tube('bright', (0, 0, B['h'] / 2), (0, 0, B['h'] / 2 + .001), B['r'] - .004, F, 48)
        return
    if step <= 4:
        a, b = ('hot_b', 'hot_c') if step == 3 else ('scale_', 'scale_')
        ring(a, Rr + .006, r - .006, -h / 2, h / 2, F, e)
        ring(b, Rr + .045, Rr - .01, -h / 2, -h / 2 + .030, F)
        for i in range(26 if step == 3 else 0):  # scale comes off in flakes
            t = R.uniform(0, math.tau)
            z = R.uniform(-h / 2 + .03, h / 2 - .01)
            box('scale_', (.004, R.uniform(.015, .05), R.uniform(.01, .04)), F @ spin(t) @ move(Rr + .007, 0, z), .001)
        return
    m = 'bright' if step == 5 else 'bored'
    ring(m, Rr, r, -h / 2 + .024, h / 2, F)
    ring(m, Rr + .040, Rr - .012, -h / 2, -h / 2 + .024, F)
    if bad:                                      # the thin side: the rough hole stood wider than the tool went
        inner('scale_', r, -h / 2 + .012, h / 2 - .006, -.78, .78, F)
    if step >= 6:
        for i in range(8):
            a = (i + .5) * math.tau / 8
            p = (math.cos(a) * (Rr + .019), math.sin(a) * (Rr + .019))
            tube('black', (*p, -h / 2 - .0005), (*p, -h / 2 + .0246), .0095, F, 20)
    if step >= 7:                                # the colours of tempering: straw, then blue; the thin side has gone on to grey
        ring('straw', Rr + .0006, Rr - .012, h / 2 - .060, h / 2 - .036, F)
        ring('blue_', Rr + .0008, r + .002, h / 2 - .036, h / 2 + .0004, F)
        if bad:
            sector('ash', r + .002, Rr - .002, h / 2 + .0012, -.95, .95, F)
            patch('ash', Rr, h / 2 - .075, h / 2 - .003, -.80, .80, F, .0016)
    if step >= 8:
        coils(F, r - .004, h)
    if step >= 9:
        petals(F @ move(0, 0, h / 2 + .004), r + .006)
        tube('ochre', (0, 0, h / 2 + .012), (0, 0, h / 2 + .036), .050, F, 40)
        tube('red_paint', (.0, 0, h / 2 + .036), (.0, 0, h / 2 + .060), .010, F, 16)
        slab('red_paint', -.028, .028, -.007, .007, h / 2 + .056, h / 2 + .066, F, .002)


# ---- machines: each is made of what it does

def person(x, z, a, how=None, cloth='overall', **kw):
    """Somebody at his work, plain: the hall is seen from far."""
    F = G(x, z, 0, 180 - a)
    keep = body.FILE[0]
    body.FILE[0] = '' if VIEW != 'eye' else keep
    d = dict(hips=(0, 0, .93), lean=.14, hands=((.22, .42, 1.08), (-.22, .42, 1.08)), feet=((.13, .04, 0), (-.13, -.06, 0)), elbows=((1, -.5, -.4), (-1, -.5, -.4)), knees=((.1, 1, 0), (-.1, 1, 0)), fine=.009, cloth=cloth, cap='knit')
    d.update(kw)
    men.soft(F, **d)
    body.FILE[0] = keep


PRESSING = dict(hands=((.50, .44, 1.115), (-.50, .44, 1.115)), points=((.1, .9, -.3), (-.1, .9, -.3)), lean=.16, elbows=((1, -.6, .1), (-1, -.6, .1)))


def panel(F, w=.5, h=.34, lit='cyan'):
    """The small desk of a machine: a screen, three buttons, a red one."""
    slab('slate', -w / 2, w / 2, -h / 2, h / 2, -.05, 0, F, .02)
    slab(lit, -w / 2 + .05, w / 2 - .16, -h / 2 + .06, h / 2 - .05, 0, .006, F, .004)
    tube('red_paint', (w / 2 - .08, .06, 0), (w / 2 - .08, .06, .03), .032, F, 18)
    for i in range(2):
        tube('white', (w / 2 - .08, -.05 - i * .06, 0), (w / 2 - .08, -.05 - i * .06, .014), .014, F, 12)


def frame_of(m):
    """The middle of a machine's floor, its working side to -y."""
    _, _, _, x0, x1, z0, z1, h, side = m
    a = {'s': 0, 'n': 180, 'e': 90, 'w': -90}[side]
    w, d = (x1 - x0, z1 - z0) if side in 'ns' else (z1 - z0, x1 - x0)
    return G((x0 + x1) / 2, (z0 + z1) / 2, 0, a), w, d, h


def bars(F, w, d, h):
    for x in (-w / 2 + .15, 0, w / 2 - .15):
        for y in (-d / 2 + .15, d / 2 - .15):
            tube('ochre', (x, y, 0), (x, y, h), .07, F, 10)
        for k in range(4):
            slab('slate', x - .06, x + .06, -d / 2 + .1, d / 2 - .1, .35 + k * .62, .45 + k * .62, F, .02)
    for k in range(4):
        for j in range(9):
            if (k * 9 + j) % 7 != 3:
                tube('scale_', (-w / 2 + R.uniform(.0, .3), -d / 2 + .3 + j * .29, .58 + k * .62), (w / 2 - R.uniform(0, .4), -d / 2 + .3 + j * .29, .58 + k * .62), .12, F, 20)


def saw(F, w, d, h):
    slab('army', -w / 2, w / 2, -d / 2 + .5, d / 2, 0, .8, F, .06)
    tube('scale_', (-w / 2 - .6, .2, 1.0), (.35, .2, 1.0), .12, F, 24)
    slab('white', .25, .55, -.55, .95, .85, h, F, .08)
    tube('bright', (.38, .2, 1.45), (.42, .2, 1.45), .46, F, 60)
    slab('steel', .9, 1.4, -d / 2 + .1, -d / 2 + .9, .3, .42, F, .02)                    # the scales
    hub(F @ move(1.15, -d / 2 + .5, .52), 1)
    panel(F @ wall((-.7, -d / 2 + .48, 1.2), (0, -1, .5)), .5, .3)


def heater(F, w, d, h):
    slab('slate', -w / 2, w / 2, -d / 2 + .2, d / 2, 0, .75, F, .05)
    for i in range(5):                           # coils round a tunnel: the bar moves on inside them
        x = -w / 2 + .9 + i * .85
        for j in range(20):
            a, b = j * math.tau / 20, (j + 1) * math.tau / 20
            tube('copper_', (x, .1 + .42 * math.cos(a), 1.25 + .42 * math.sin(a)), (x, .1 + .42 * math.cos(b), 1.25 + .42 * math.sin(b)), .055, F, 8)
        tube('hot_a' if i < 3 else 'hot_b' if i < 4 else 'hot_c', (x - .20, .1, 1.25), (x + .20, .1, 1.25), .12, F, 24)
    slab('white', -w / 2, w / 2, .62, d / 2, .75, h, F, .08)
    panel(F @ wall((w / 2 - .5, -d / 2 + .15, 1.0), (0, -1, .6)))
    LAMP('AREA', F @ wall((-w / 2 + 1.2, -d / 2 - .2, 1.3), (0, 1, 0)), 40, (1, .45, .14), size=.7)


def press(F, w, d, h, hot=3):
    slab('slate', -w / 2, w / 2, -d / 2, d / 2, 0, .5, F, .08)
    for x in (-1, 1):
        for y in (-1, 1):
            tube('bright', (x * 1.75, y * 1.6 + .3, .5), (x * 1.75, y * 1.6 + .3, h - 1.2), .20, F, 28)
            tube('ochre', (x * 1.75, y * 1.6 + .3, h - 1.2), (x * 1.75, y * 1.6 + .3, h - .9), .34, F, 6)
    slab('army', -2.3, 2.3, -1.8, 2.4, h - 2.6, h - 1.2, F, .22)
    tube('army2', (0, .3, h - 1.2), (0, .3, h), 1.05, F, 40, .95)
    slab('army2', -2.1, 2.1, -1.6, 2.2, 3.0, 3.8, F, .15)
    tube('bright', (0, .3, 3.8), (0, .3, h - 2.6), .55, F, 40)
    slab('army2', -2.1, 2.1, -1.6, 2.2, .5, 1.15, F, .12)
    tube('steel', (0, -.7, 1.15), (0, -.7, 1.32), .55, F, 48)
    tube('steel', (0, -.7, 2.55), (0, -.7, 3.0), .46, F, 48)
    hub(F @ move(0, -.7, 1.44), hot)
    for s in (-1, 1):                            # both hands have to be on the posts: then no hand is under the ram
        tube('paint_y', (s * .52, -d / 2 - .15, 0), (s * .52, -d / 2 - .15, 1.02), .07, F, 12)
        tube('red_paint', (s * .52, -d / 2 - .15, 1.02), (s * .52, -d / 2 - .15, 1.07), .085, F, 20)
    for s in (-1, 1):
        slab('pane', s * 2.05 - .01, s * 2.05 + .01, -1.6, 1.2, 1.2, 3.0, F, .004)
    slab('amber', -1.6, 1.6, -1.83, -1.80, h - 1.5, h - 1.4, F, .005)
    LAMP('POINT', F @ move(0, -1.2, 1.9), 60 if VIEW != 'eye' else 210, (1, .42, .12), size=.2)
    for i in range(70 if VIEW == 'eye' else 0):      # scale flies off as sparks: here in arcs six times longer than on a planet
        a, v, t_ = R.uniform(0, math.tau), R.uniform(.6, 2.4), R.uniform(.1, 1.0)
        p = lambda t: (v * t * math.cos(a), -.7 + v * t * math.sin(a), 1.40 + 1.1 * t - .81 * t * t)
        tube('hot_a', p(t_), p(t_ + .045), .006, F, 5)


def lathe(F, w, d, h, long_=True):
    slab('army', -w / 2, w / 2, -d / 2 + .6, d / 2 - .3, 0, .85, F, .07)
    slab('white', -w / 2, -w / 2 + 1.35, -d / 2 + .6, d / 2 - .4, .85, h, F, .12)
    for y in (-.25, .35):
        slab('bright', -w / 2 + 1.3, w / 2 - .2, y - .06, y + .06, .85, .95, F, .01)
    X = -w / 2 + 1.35
    tube('steel', (X, .05, 1.42), (X + .28, .05, 1.42), .36, F, 48)
    for a in range(3):
        t = a * math.tau / 3 + .4
        box('bright', (.16, .10, .13), F @ move(X + .34, .05 + .24 * math.cos(t), 1.42 + .24 * math.sin(t)) @ spin(t, 'X'), .01)
    hub(F @ move(X + .52, .05, 1.42) @ spin(math.pi / 2, 'Y'), 5)
    slab('slate', X + .35, X + .85, -.75, -.25, .95, 1.32, F, .04)                       # the slide with its tool
    slab('bright', X + .52, X + .60, -.30, -.12, 1.38, 1.44, F, .005)
    P = [Vector((X + .56, -.17, 1.42))]
    for i in range(60):                          # the ribbon that comes off
        t = i * .55
        P.append(Vector((X + .56 + .05 * math.cos(t) + .003 * i, -.22 - .004 * i, 1.40 + .05 * math.sin(t) - .009 * i)))
    hose('straw', [F @ p for p in P[::2]], .008, None, 6, 3)
    for i in range(46):
        q = R.uniform(.03, .08)
        tube('straw', (X + .6 + R.uniform(-.5, .7), -.55 + R.uniform(-.2, .2), .90), (X + .6 + R.uniform(-.5, .7), -.55 + R.uniform(-.2, .2), .93), q * .3, F, 6)
    slab('white', w / 2 - 1.0, w / 2 - .3, -.25, .5, .95, 1.75, F, .08)
    slab('pane', X + .1, X + 1.7, -d / 2 + .58, -d / 2 + .60, 1.0, 1.9, F, .004)
    slab('warm', X + .2, X + 1.4, .75, .80, 2.0, 2.05, F, .01)
    LAMP('AREA', F @ move(X + .7, -.1, 2.1), 22, (1, .93, .84), size=.6)
    panel(F @ wall((-w / 2 + .7, -d / 2 + .56, 1.45), (0, -1, .25)))


def borer(F, w, d, h):
    slab('army', -w / 2 + .3, w / 2 - .3, -d / 2 + .5, d / 2, 0, .75, F, .07)
    slab('white', -.55, .55, .35, d / 2 - .1, .75, h, F, .10)
    slab('white', -.65, .65, -1.0, .5, h - 1.05, h - .25, F, .12)
    tube('steel', (0, -.45, 1.75), (0, -.45, h - 1.05), .12, F, 24)
    tube('bright', (0, -.45, 1.22), (0, -.45, 1.75), .022, F, 12)
    tube('slate', (.0, -.65, .75), (.0, -.65, .98), .52, F, 48)
    hub(F @ move(-.0, -.65, 1.07), 6)
    for s in (0, 1, 2):
        a = s * math.tau / 3
        tube('steel', (.7, -.45, 2.0), (.7, -.45 + .28 * math.cos(a), 2.0 + .28 * math.sin(a)), .014, F, 8)
        tube('black', (.68, -.45 + .28 * math.cos(a), 2.0 + .28 * math.sin(a)), (.76, -.45 + .28 * math.cos(a), 2.0 + .28 * math.sin(a)), .028, F, 12)
    LAMP('AREA', F @ move(0, -.7, h - 1.1), 14, (1, .95, .88), size=.4)


def harden(F, w, d, h):
    slab('slate', -w / 2, w / 2, -d / 2 + .3, d / 2, 0, .55, F, .06)
    tube('metal', (-.75, -.1, .55), (-.75, -.1, 1.25), .75, F, 48)
    tube('oil', (-.75, -.1, 1.18), (-.75, -.1, 1.21), .68, F, 48)
    for j in range(28):                          # the ring that heats only the rim
        a, b = j * math.tau / 28, (j + 1) * math.tau / 28
        tube('copper_', (.85 + .34 * math.cos(a), -.1 + .34 * math.sin(a), 1.62), (.85 + .34 * math.cos(b), -.1 + .34 * math.sin(b), 1.62), .035, F, 10)
    tube('steel', (.85, -.1, .55), (.85, -.1, 1.36), .10, F, 20)
    hub(F @ move(.85, -.1, 1.50), 7)
    ring('hot_a', .204, .168, 1.585, 1.64, F @ move(.85, -.1, 0))
    slab('white', -w / 2, w / 2, .85, d / 2, .55, h, F, .08)
    slab('white', -w / 2, w / 2, -.4, .9, h - .3, h, F, .08)
    panel(F @ wall((.0, -d / 2 + .26, .95), (0, -1, .7)))
    LAMP('POINT', F @ move(.85, -.6, 1.75), 18, (1, .45, .15), size=.1)


def grinder(F, w, d, h):
    slab('army', -w / 2, w / 2, -d / 2 + .5, d / 2, 0, .9, F, .07)
    slab('white', -w / 2, -.2, -.3, d / 2 - .1, .9, h, F, .12)
    tube('ochre', (-.25, .1, 1.45), (.0, .1, 1.45), .42, F, 48)
    tube('steel', (.9, .1, 1.45), (1.4, .1, 1.45), .15, F, 20)
    slab('white', 1.1, w / 2, -.3, .6, .9, 1.9, F, .08)
    hub(F @ move(.38, .1, 1.45) @ spin(math.pi / 2, 'Y'), 7)
    slab('pane', -.3, 1.2, -d / 2 + .48, -d / 2 + .50, .95, 1.95, F, .004)
    LAMP('AREA', F @ move(.3, -.1, 2.2), 12, (1, .95, .88), size=.4)


def winder(F, w, d, h):
    slab('slate', -w / 2, w / 2, -d / 2 + .5, d / 2, 0, .85, F, .06)
    tube('steel', (0, -.2, .85), (0, -.2, 1.10), .10, F, 20)
    coils(F @ move(0, -.2, 1.24) @ spin(.5, 'X'), .165, .18)
    for s in (-1, 1):
        tube('copper_', (s * 1.1, .6, 1.0), (s * 1.1, .6, 1.45), .22, F, 32)
        for z in (.98, 1.45):
            tube('white', (s * 1.1, .6, z), (s * 1.1, .6, z + .03), .30, F, 32)
        hose('copper_', [F @ Vector(p) for p in ((s * 1.1, .4, 1.3), (s * .8, .3, h - .1), (s * .35, 0, h - .05), (s * .1, -.12, 1.32))], .006, None, 6)
        tube('slate', (s * .8, .3, .85), (s * .8, .3, h), .03, F, 8)
    LAMP('AREA', F @ move(0, -.4, 2.1), 12, (1, .95, .88), size=.4)


def coil_rack(F, w, d, h):
    for k in range(2):
        slab('slate', -w / 2, w / 2, -d / 2, d / 2, .5 + k * 1.0, .56 + k * 1.0, F, .02)
        for i in range(11):
            x = -w / 2 + .45 + i * .77
            if (i + k * 4) % 6:
                tube('copper_', (x, -.3, .86 + k), (x, .3, .86 + k), .25, F, 28)
                for y in (-.33, .33):
                    tube('white', (x, y - .02, .86 + k), (x, y + .02, .86 + k), .31, F, 28)
    for x in (-w / 2, -w / 6, w / 6, w / 2):
        tube('ochre', (x, 0, 0), (x, 0, h), .05, F, 8)


def bench(F, w, d, h):
    """The table of assembly: a U one stands in, so that every part is within an arm."""
    for x0, x1, y0, y1 in ((-w / 2, w / 2, d / 2 - 1.0, d / 2), (-w / 2, -w / 2 + 1.0, -d / 2 + .2, d / 2 - 1.0), (w / 2 - 1.0, w / 2, -d / 2 + .2, d / 2 - 1.0), (-.5, .5, -d / 2 + .2, d / 2 - 1.0)):
        slab('timber', x0, x1, y0, y1, h - .07, h, F, .02)
        slab('slate', x0 + .1, x1 - .1, y0 + .1, y1 - .1, .1, h - .07, F, .04)
    for i, st in enumerate((8, 8, 9, 9)):
        x = (-w / 2 + .5, -1.9, 1.9, w / 2 - .5)[i]
        y = (-.6, d / 2 - .5, d / 2 - .5, -.6)[i]
        hub(F @ move(x, y, h + .11), st)
    for i in range(18):                          # small parts in open trays, in the order in which they go in
        x = -w / 2 + .3 + i * (w - .6) / 17
        slab(('ochre', 'white', 'grey')[i % 3], x - .18, x + .18, d / 2 - .28, d / 2 - .04, h, h + .09, F, .01)
    tube('slate', (-w / 2, d / 2 - .1, 2.35), (w / 2, d / 2 - .1, 2.35), .04, F, 10)
    for x in (-w / 2, 0, w / 2):
        tube('slate', (x, d / 2 - .1, h), (x, d / 2 - .1, 2.35), .04, F, 10)
    for i in range(9):                           # tools hang on their cords
        x = -w / 2 + .6 + i * (w - 1.2) / 8
        q = R.uniform(.25, .6)
        tube('cable', (x, d / 2 - .2, 2.35), (x, d / 2 - .2, 2.35 - q), .008, F, 6)
        tube(('ochre', 'slate', 'red_paint')[i % 3], (x, d / 2 - .2, 2.35 - q - .22), (x, d / 2 - .2, 2.35 - q), .035, F, 14)
    for x in (-w / 4, w / 4):
        slab('warm', x - 1.1, x + 1.1, .1, .2, 2.5, 2.55, F, .01)
        LAMP('AREA', F @ move(x, .1, 2.45), 60, (1, .90, .78), size=1.4)


def stand(F, w, d, h, bad=False):
    """A cage: the hub spins in it, the needle tells."""
    slab('slate', -w / 2, w / 2, -d / 2 + .4, d / 2, 0, .6, F, .06)
    for x in np.arange(-w / 2 + .1, .75, .18):
        tube('paint_y', (x, -d / 2 + .5, .6), (x, -d / 2 + .5, 2.7), .012, F, 6)
        tube('paint_y', (x, d / 2 - .1, .6), (x, d / 2 - .1, 2.7), .012, F, 6)
    for z in (.65, 1.7, 2.7):
        for y in (-d / 2 + .5, d / 2 - .1):
            tube('paint_y', (-w / 2 + .1, y, z), (.75, y, z), .03, F, 8)
    X = -w / 4 - .2
    slab('army', X - .9, X - .35, -.6, .8, .6, 2.1, F, .08)
    tube('steel', (X - .35, .1, 1.6), (X + .1, .1, 1.6), .07, F, 20)
    hub(F @ move(X + .20, .1, 1.6) @ spin(math.pi / 2, 'Y'), 9, bad)
    slab('white', .95, w / 2, -.4, d / 2 - .1, .6, h, F, .10)
    dial(F @ wall((w / 4 + .55, -.42, 2.35), (0, -1, 0)), bad)        # the dial is as wide as two arms: it is read from the presses
    tube('lamp_r' if bad else 'lamp_g', (w / 4 + .55, .5, h), (w / 4 + .55, .5, h + .34), .16, F, 24)
    LAMP('AREA', F @ move(X, -.2, 2.9), 50, (1, .95, .88), size=.8)


def ready(F, w, d, h):
    for k in range(3):
        slab('slate', -w / 2, w / 2, -d / 2 + .4, d / 2 - .4, .35 + k * .9, .42 + k * .9, F, .02)
        for i in range(8):
            for j in range(2):
                if (i * 3 + j + k * 5) % 5:
                    hub(F @ move(-w / 2 + .45 + i * .73, -.35 + j * .70, .52 + k * .9), 9)
    for x in (-w / 2, 0, w / 2):
        for y in (-d / 2 + .4, d / 2 - .4):
            tube('ochre', (x, y, 0), (x, y, h), .06, F, 8)


def cool_box(F, w, d, h):
    """Rows of rings from red to black: a ring lies here half an hour. The fans blow from below."""
    slab('slate', -w / 2, w / 2, -d / 2, d / 2, 0, .30, F, .05)
    for y in np.arange(-d / 2 + .2, d / 2, .25):
        slab('grate', -w / 2 + .1, w / 2 - .1, y, y + .06, .30, .36, F, .01)
    for i in range(12):
        for j in range(5):
            f_ = i / 11
            x, y = -w / 2 + .5 + i * (w - 1.0) / 11, -d / 2 + .55 + j * .86
            G_ = F @ move(x, y, .36 + .09)
            m = 'hot_b' if f_ < .22 else 'hot_c' if f_ < .5 else 'scale_'
            ring(m, .206, .164, -.09, .09, G_)
            ring(m if m != 'hot_b' else 'hot_c', .245, .19, -.09, -.06, G_)
    for x in (-w / 2 + .1, 0, w / 2 - .1):
        for y in (-d / 2 + .1, d / 2 - .1):
            tube('paint_y', (x, y, 0), (x, y, h), .05, F, 10)
    for y in (-d / 2 + .1, d / 2 - .1):
        tube('paint_y', (-w / 2, y, h), (w / 2, y, h), .04, F, 8)
    LAMP('AREA', F @ move(-w / 2 + 1.4, 0, 1.3), 50, (1, .35, .10), size=1.4)


def mods(F, w, d, h):
    """Blocks for machines: the box «Ток» and its kin are put together here."""
    slab('timber', -w / 2, w / 2, -d / 2, d / 2, h - .07, h, F, .02)
    for x in (-w / 2 + .3, 0, w / 2 - .3):
        slab('slate', x - .06, x + .06, -d / 2 + .1, d / 2 - .1, 0, h - .07, F, .02)
    for i in range(9):
        box(('army', 'white', 'ochre')[i % 3], (.28, .50, .28), F @ move(-w / 2 + .6 + i * .72, .2, h + .14), .02)
    slab('board', -w / 2, w / 2, d / 2 - .06, d / 2, h, h + 1.1, F, .02)


def cell_oven(F, w, d, h):
    tube('hull', (0, -d / 2 + .4, h / 2 + .1), (0, d / 2 - .1, h / 2 + .1), h / 2 - .15, F, 40)
    tube('slate', (0, -d / 2 + .25, h / 2 + .1), (0, -d / 2 + .4, h / 2 + .1), h / 2 - .05, F, 40)
    tube('inside', (0, -d / 2 + .22, h / 2 + .1), (0, -d / 2 + .26, h / 2 + .1), .4, F, 28)
    slab('slate', -w / 2, w / 2, -d / 2 + .3, d / 2, 0, .4, F, .05)


def cell_line(F, w, d, h):
    slab('rubber', -w / 2, w / 2, -d / 2 + .1, d / 2 - .1, h - .06, h, F, .02)
    for x in np.arange(-w / 2 + .4, w / 2, 2.2):
        for y in (-.5, .5):
            tube('slate', (x, y, 0), (x, y, h - .06), .05, F, 8)
    for x in np.arange(-w / 2 + .6, w / 2 - .3, .9):
        box(('ochre', 'white')[int(x * 2) % 2], (.42, .30, .34), F @ move(x, 0, h + .17), .03)


def cell_packer(F, w, d, h):
    slab('white', -w / 2, w / 2, -d / 2 + .3, d / 2, 0, 1.0, F, .08)
    for x in (-w / 2 + .3, w / 2 - .3):
        tube('ochre', (x, 0, 1.0), (x, 0, h), .10, F, 14)
    slab('ochre', -w / 2 + .1, w / 2 - .1, -.3, .3, h - .35, h, F, .05)
    slab('slate', -.3, .3, -.35, .35, 1.7, h - .35, F, .05)
    box('ochre', (.9, .7, .6), F @ move(0, 0, 1.32), .05)


def ammo(F, w, d, h):
    slab('timber', -w / 2, w / 2, -d / 2, d / 2, h - .07, h, F, .02)
    for x in np.arange(-w / 2 + .3, w / 2, 1.8):
        tube('slate', (x, 0, 0), (x, 0, h - .07), .06, F, 8)
    for i in range(12):
        box(('army', 'ochre')[i % 2], (.40, .28, .22), F @ move(-w / 2 + .5 + i * .63, R.uniform(-.2, .3), h + .11), .02)


def ammo_rack(F, w, d, h):
    for k in range(3):
        slab('slate', -w / 2, w / 2, -d / 2, d / 2, .1 + k * .75, .16 + k * .75, F, .02)
        for i in range(7):
            box('army', (.60, .9, .5), F @ move(-w / 2 + .4 + i * .70, 0, .42 + k * .75), .03)


def master(F, w, d, h):
    """A low platform in the middle of the ring: from here one sees every machine and the whole chain."""
    slab('timber', -w / 2, w / 2, -d / 2, d / 2, h - .10, h, F, .03)
    slab('slate', -w / 2 + .15, w / 2 - .15, -d / 2 + .15, d / 2 - .15, 0, h - .10, F, .04)
    for s in (-1, 1):
        slab('timber', s * (w / 2 + .3) - .3, s * (w / 2 + .3) + .3, -.8, .8, .18, .28, F, .02)
    slab('timber', -1.6, 1.6, .3, 1.1, h + .72, h + .78, F, .02)
    for x in (-1.4, 1.4):
        slab('slate', x - .05, x + .05, .4, 1.0, h, h + .72, F, .02)
    for i in range(3):
        panel(F @ wall((-1.0 + i * 1.0, .85, h + 1.12), (0, -1, .25)), .80, .50)
    for s in (-1, 1):                            # benches: here the shift waits and argues
        slab('timber', s * 2.7 - .22, s * 2.7 + .22, -1.6, 1.2, h + .40, h + .46, F, .02)
        slab('slate', s * 2.7 - .18, s * 2.7 + .18, -1.4, -1.2, h, h + .40, F, .02)
        slab('slate', s * 2.7 - .18, s * 2.7 + .18, .8, 1.0, h, h + .40, F, .02)
        for j in range(26):
            q = R.uniform(.12, .30)
            box('leaf', (q, q * .5, q * 1.3), F @ move(s * 3.25 + R.uniform(-.12, .12), -1.7 + j * .13, h + .42 + R.uniform(0, .3)) @ spin(R.uniform(0, 3)) @ spin(R.uniform(-.7, .7), 'X'), q * .2)
        slab('white', s * 3.25 - .18, s * 3.25 + .18, -1.8, 1.8, h, h + .38, F, .04)


def dies(F, w, d, h):
    """The dies of the presses: each one is the shape of a thing turned inside out."""
    for k in range(2):
        slab('ochre', -w / 2, w / 2, -d / 2, d / 2, .2 + k * 1.0, .32 + k * 1.0, F, .02)
        for i in range(5):
            x = -w / 2 + .5 + i * .95
            slab('metal', x - .36, x + .36, -.55, .55, .32 + k, .62 + k, F, .03)
            tube('steel', (x, 0, .62 + k), (x, 0, .70 + k), (.20, .28, .24, .31, .17)[(i + k) % 5], F, 32)
    for x in (-w / 2 + .05, w / 2 - .05):
        for y in (-d / 2 + .1, d / 2 - .1):
            tube('ochre', (x, y, 0), (x, y, h), .06, F, 8)


def tools(F, w, d, h):
    slab('slate', -w / 2, w / 2, -.3, .3, 0, .85, F, .04)
    slab('timber', -w / 2, w / 2, -.45, .45, .85, .91, F, .02)
    slab('board', -w / 2, w / 2, .30, .36, .91, h, F, .02)
    for i in range(26):
        x, z = -w / 2 + .3 + (i % 13) * (w - .6) / 12, 1.25 + (i // 13) * .62
        q = R.uniform(.18, .42)
        tube(('steel', 'ochre', 'red_paint', 'slate')[i % 4], (x, .26, z), (x, .26, z + q), R.uniform(.015, .035), F, 10)


def misfits(F, w, d, h):
    """The slab of misfits: every hub that failed stands here cut in two, its error to be seen by whoever goes past."""
    slab('cast', -w / 2, w / 2, -d / 2, d / 2, 0, h - .1, F, .06)
    slab('timber', -w / 2 - .05, w / 2 + .05, -d / 2 - .05, d / 2 + .05, h - .1, h, F, .02)
    for i in range(7):
        hub(F @ move(-w / 2 + .5 + i * .84, 0, h + .20) @ spin(math.pi / 2, 'X') @ spin(R.uniform(0, 6)), (5, 7, 5, 9, 6, 7, 5)[i], True)


MAKE = dict(bars=bars, saw=saw, heater=heater, press_1=press, press_2=lambda *a: press(*a, hot=3), lathe_1=lathe, lathe_2=lathe, borer=borer, harden=harden, grinder=grinder, winder_1=winder, winder_2=winder, coils=coil_rack, table=bench,
            stand=stand, shelf=ready, cell_oven=cell_oven, cell_line=cell_line, cell_packer=cell_packer, ammo_table=ammo, ammo_rack=ammo_rack, master=master, misfits=misfits, dies=dies, tools=tools, cool=cool_box, mods=mods)


def chain():
    """The necklace: a rail, hooks, and on every hook the hub as it was after the last machine it passed."""
    P = S.smooth(S.loop_points(.25))
    n = len(P)
    pts = [Vector((x, -z, h + .16)) for x, z, h in P]
    for i in range(n):
        tube('paint_y', pts[i], pts[(i + 1) % n], .055, None, 8, None, False)
    mx, mz = (S.LOOP[0] + S.LOOP[1]) / 2, (S.LOOP[2] + S.LOOP[3]) / 2
    for i in range(6, n, 26):                    # posts on the floor, lower than five metres: over them goes the bridge of the crane
        x, z, h = P[i]
        if h > S.LOW + .5:
            continue
        a, b = P[i - 1], P[(i + 1) % n]
        tx, tz = b[0] - a[0], b[1] - a[1]
        q = math.hypot(tx, tz)
        nx_, nz_ = -tz / q, tx / q
        s_ = 1 if (x - mx) * nx_ + (z - mz) * nz_ < 0 else -1          # they stand on the inner side
        px_, pz_ = x + nx_ * s_ * .62, z + nz_ * s_ * .62
        tube('slate', (px_, -pz_, 0), (px_, -pz_, h + .55), .06, None, 10)
        tube('slate', (px_, -pz_, h + .55), (x, -z, h + .20), .045, None, 8)
    x_a, x_b = S.HOT
    z_ = S.LOOP[3] - .95                         # the red-hot stretch has a rail: nobody goes under it
    for k_ in (.55, 1.05):
        tube('red_paint', (x_b, -z_, k_), (x_a, -z_, k_), .03, None, 8)
    for x in np.arange(x_b, x_a + .1, 2.4):
        tube('red_paint', (x, -z_, 0), (x, -z_, 1.05), .035, None, 8)
    L, acc, nxt = S.length(P), 0.0, .4
    # the corner of the loop where the thing starts: before the saw; how far along the loop each machine stands
    def along(x, z):
        return min(range(n), key=lambda i: math.hypot(P[i][0] - x, P[i][1] - z))
    start = along(21.5, S.LOOP[3])
    order = [('heater', 2), ('press_1', 3), ('cool', 4), ('lathe_1', 5), ('borer', 6), ('harden', 7), ('winder_1', 8), ('table', 9), ('stand', 9)]
    M = {m[0]: m for m in S.MACHINES}
    at_ = [((along(*S.front(M[k])[:2]) - start) % n, st) for k, st in order]
    end = at_[-1][0] + 14
    for i in range(n):
        j = (start + i) % n
        d = math.dist(P[j], P[(j + 1) % n])
        acc += d
        if acc < nxt:
            continue
        nxt += S.HOOK
        st = 1
        for a, s in at_:
            if i > a:
                st = s
        p = pts[j]
        tube('slate', p, p + Vector((0, 0, -.62)), .012, None, 6)
        tube('steel', p + Vector((-.05, 0, -.62)), p + Vector((.05, 0, -.62)), .015, None, 6)
        if i > end:
            continue                             # behind the stand the hooks go home empty
        bad = i % 5 == 0 and i > at_[1][0]
        F = Matrix.Translation(p + Vector((0, 0, -.86))) @ spin(math.atan2(pts[(j + 1) % n].y - p.y, pts[(j + 1) % n].x - p.x)) @ spin(math.pi / 2, 'X')
        hub(F, st, bad and st >= 5)
        if bad and st == 9 and i > at_[-1][0]:
            slab('red_paint', -.05, .05, -.09, .09, -.004, .004, F @ move(0, -.30, 0), .003)


def paint():
    """What is painted on the floor: where one walks, where the chain hangs low, the way back of what has failed."""
    x0, x1, z0, z1 = S.LOOP
    for a, b, c, d in ((x0 + 2.4, x1 - 2.4, z1 - .05, z1 + .05), (x0 + 2.4, x1 - 2.4, z0 - .05, z0 + .05), (x0 - .05, x0 + .05, z0 + 2.4, z1 - 2.4), (x1 - .05, x1 + .05, z0 + 2.4, z1 - 2.4)):
        slab('paint_y', a, b, -d, -c, .0, .012, E4, .002)
    for at, side in S.PASS:                      # a zebra where the chain is high
        for i in range(6):
            if side in 'sn':
                z = z1 if side == 's' else z0
                slab('white', at - 1.2, at + 1.2, -(z - 1.6 + i * .6) - .16, -(z - 1.6 + i * .6) + .16, .0, .014, E4, .002)
            else:
                x = x0 if side == 'w' else x1
                slab('white', x - 1.6 + i * .6 - .16, x - 1.6 + i * .6 + .16, -at - 1.2, -at + 1.2, .0, .014, E4, .002)
    P = [(22.3, -41.2), (22.3, -38.2), (-6.0, -38.2), (-6.0, -34.0)]       # rails of the way back: from the stand past the slab of misfits to the scrap
    for (xa, za), (xb, zb) in zip(P, P[1:]):
        for s in (-.35, .35):
            if xa == xb:
                slab('steel', xa + s - .03, xa + s + .03, -max(za, zb), -min(za, zb), 0, .02, E4, .004)
            else:
                slab('steel', min(xa, xb), max(xa, xb), -za + s - .03, -za + s + .03, 0, .02, E4, .004)


def lamps():
    """A lamp of its own over every place of work."""
    for m in S.MACHINES:
        if m[0] in ('press_1', 'press_2', 'lathe_1', 'lathe_2', 'borer', 'harden', 'grinder', 'winder_1', 'winder_2', 'stand', 'saw', 'heater'):
            x, z, _ = S.front(m)
            LAMP('AREA', move(x, -z, 4.6), 130, (1, .88, .70), size=.9)


def crate(x, z, m='ochre', a=0):
    F = G(x, z, 0, a)
    slab(m, -.55, .55, -.4, .4, .12, .95, F, .05)
    for s in (-1, 1):
        slab('dark', -.5, .5, s * .3 - .06, s * .3 + .06, 0, .12, F, .02)


def cart(x, z, a=0, st=4):
    F = G(x, z, 0, a)
    slab('ochre', -.8, .8, -.45, .45, .34, .40, F, .02)
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube('rubber', (sx * .62, sy * .38 - .03, .15), (sx * .62, sy * .38 + .03, .15), .15, F, 20)
    tube('slate', (-.8, -.35, .4), (-.95, -.35, 1.02), .02, F, 8)
    tube('slate', (-.8, .35, .4), (-.95, .35, 1.02), .02, F, 8)
    tube('slate', (-.95, -.35, 1.02), (-.95, .35, 1.02), .02, F, 8)
    for i in range(2):
        hub(F @ move(-.32 + i * .62, 0, .50), st)


def hall_():
    x0, x1, z0, z1, H = S.HALL
    cutaway = VIEW == 'hall'
    slab('floor', x0 - .6, x1 + .6, -z1 - .6, -z0 + .6, -.35, 0, E4, .02)
    for a, b, c, d, h in ((x0 - .5, x0, z0, z1, .35), (x0 - .5, x1 + .5, z0 - .5, z0, .35), (x1, x1 + .5, z0, -44.95, 5.0), (x1, x1 + .5, -43.05, -22.9, 5.0), (x1, x1 + .5, -21.1, z1, 5.0), (x0 - .5, x1 + .5, z1, z1 + .5, 5.0)) if cutaway else ():
        slab('wallc', a, b, -d, -c, 0, h, E4, .03)
    if cutaway:                                  # the hatch over dock 1
        slab('ochre', 22.5, 25.5, -z1 - .02, -z1 + .06, 3.5, 4.9, E4, .02)
        slab('slate', 22.7, 25.3, -z1 + .05, -z1 + .10, 3.7, 4.7, E4, .02)
    for w in S.WALLS:
        slab('wallc' if w[4] < 5 else 'cast', w[0], w[1], -w[3], -w[2], 0, w[4] if not cutaway else 1.1 if w[4] < 5 else 1.5, E4, .03)
    for m in S.MACHINES:                         # the ground of each work has its colour: one sees where one's own ends
        if m[1]:
            fx, fz, _ = S.front(m)
            a, b = min(m[3], fx - .8) - .25, max(m[4], fx + .8) + .25
            c, d = min(m[5], fz - .7) - .2, max(m[6], fz + .7) + .2
            slab('g_' + m[1], a, b, -d, -c, .0, .018, E4, .004)
    for m in S.MACHINES:
        MAKE[m[0]](*frame_of(m))
    chain()
    paint()
    lamps()
    for m in S.MACHINES:
        if m[0] in ('saw', 'heater', 'press_1', 'cool', 'mods', 'lathe_1', 'borer', 'harden', 'grinder', 'winder_1', 'winder_2', 'stand', 'cell_packer', 'ammo_table'):
            x, z, a = S.front(m)
            if m[0] == 'press_1':
                person(x, z + .44, 0, seed=8.5, **PRESSING)
                continue
            person(x, z, {'n': 180, 's': 0, 'e': 90, 'w': -90}[m[8]] + 180, seed=len(m[0]) + 1.0, cloth=('overall', 'overall', 'rust')[len(m[0]) % 3], beard=len(m[0]) % 2 == 0)
    fx, fz, _ = S.front(next(m for m in S.MACHINES if m[0] == 'table'))
    for dx in (-2.2, 2.2):
        person(fx + dx, -44.9, 180, seed=3 + dx)
    for x, z, m, a in ((30.5, -20.2, 'ochre', 0), (31.9, -20.2, 'ochre', 0), (30.5, -21.4, 'white', 4), (29.0, -29.6, 'army', 0), (30.4, -29.6, 'army', 0), (11.4, -58.8, 'ochre', 0), (11.4, -57.6, 'ochre', 3), (15.0, -59.6, 'army', 0)):
        crate(x, z, m, a)
    cart(4.6, -38.2, 0, 5)
    cart(27.2, -47.6, 10, 9)
    person(3.2, -38.2, -90, seed=9.0, lean=.3)
    if VIEW == 'eye':
        person(-5.4, -20.86, 0, seed=8.0, cloth='rust', vest=None, **PRESSING)
    person(-1.4, -30.4, 0, seed=6.0, lean=.35, look=(0, -.2))
    person(.2, -30.5, 10, seed=7.0, cloth='vest', vest=None)


def shed():
    """The hall as it stands: walls, the band of windows, trusses, the crane that changes the dies."""
    x0, x1, z0, z1, H = S.HALL
    for x in np.arange(x0, x1, 5.5):             # the wall is ribs with slabs of slag between them
        for h in np.arange(0, 6.2, 1.55):
            slab('cast', x + .16, min(x1, x + 5.34), -z1 - .5, -z1 - .08, h + .03, h + 1.52, E4, .05)
        for h in (9.5, 11.0):
            slab('cast', x + .16, min(x1, x + 5.34), -z1 - .5, -z1 - .08, h + .03, h + 1.40, E4, .05)
        slab('army2', x - .16, x + .16, -z1 - .5, -z1 + .28, 0, H, E4, .04)
    for x in (-10, 6, 22):
        slab('window_', x - 6.5, x + 6.5, -z1 - .42, -z1 - .36, 6.4, 9.4, E4, .02)
        for i in range(6):
            slab('slate', x - 6.5 + i * 2.6 - .05, x - 6.5 + i * 2.6 + .05, -z1 - .34, -z1 - .20, 6.4, 9.4, E4, .01)
    for z in (-44.0, -22.0):
        slab('slate', x1 + .2, x1 + .3, -z - 3.0, -z + 3.0, 0, 3.0, E4, .02)
        slab('ochre', x1 + .1, x1 + .2, -z - .95, -z + .95, 0, 2.3, E4, .02)
    for z in np.arange(z0, z1, 5.5):
        for h in np.arange(0, H, 1.5):
            for X in (x0 - .5, x1 + .08):
                if X > 0 and h < 2.5 and (abs(z + 2.7 + 44) < 2.8 or abs(z + 2.7 + 22) < 2.8):
                    continue                     # the doors to the fitters and to the crew
                slab('cast', X, X + .42, -min(z1, z + 5.34), -z - .16, h + .03, h + 1.47, E4, .05)
    slab('slate', x0 - .5, x1 + .5, -z1 - .5, -z0 + .5, H, H + .3, E4, .05)
    for x in np.arange(x0 + 2.7, x1, 5.5):       # trusses
        for a, b in ((H - .3, .10), (H - 1.7, .08)):
            tube('army2', (x, -z1, a), (x, -z0, a), b, None, 8)
        for i, z in enumerate(np.arange(z0, z1 - 1, 2.0)):
            tube('army2', (x, -z, H - (.3 if i % 2 else 1.7)), (x, -(z + 2.0), H - (1.7 if i % 2 else .3)), .05, None, 6)
    for z in (-14.0, -60.0):                     # the bridge of the game: the whole width of the hall
        slab('ochre', x0, x1, -z - .18, -z + .18, 9.0, 9.5, E4, .04)
    slab('ochre', -9.4, -8.6, 14.0, 60.0, 9.5, 10.3, E4, .06)
    slab('slate', -9.8, -8.2, 17.4, 19.2, 9.0, 9.7, E4, .08)
    for s in (-.2, .2):
        tube('rope', (-9 + s, 18.3, 9.0), (-9 + s, 18.3, 5.2), .02, None, 6)
    slab('ochre', -9.3, -8.7, 18.0, 18.6, 4.8, 5.2, E4, .06)
    for x in np.arange(x0 + 5, x1, 9):
        for z in (-19.5, -30, -41):
            slab('warm', x - .9, x + .9, -z - .12, -z + .12, 8.2, 8.28, E4, .02)
            tube('slate', (x, -z, 8.28), (x, -z, H - 1.7), .02, None, 6)
            LAMP('AREA', move(x, -z, 8.1), 230, (1, .88, .72), size=1.6)


if '--old' not in _arg:                          # the first look, a works of the old Earth, is kept to compare
    exec(compile(open(os.path.join(ME, 'sever_kit.py'), encoding='utf8').read(), 'sever_kit.py', 'exec'), globals())
    MAKE.update({'press_1': press, 'press_2': press, 'heater': heater, 'saw': saw})

# ---- together

if VIEW == 'hall':
    K.DETAIL[0] = 1
    hall_()
elif VIEW == 'eye':
    K.DETAIL[0] = 1
    hall_()
    shed()
elif SHOW:
    K.DETAIL[0] = 2
    bad = VIEW == 'bad'
    for i in range(10):
        x = -2.43 + i * .54
        hub(move(x, 0, .19) @ spin(.80, 'X') @ spin(1.75), min(9, i + 1), bad)
        if i == 9:
            dial(move(x + .06, .42, .40) @ spin(1.0, 'X'), bad, .24)
            tube('lamp_r' if bad else 'lamp_g', (x - .17, .42, .40), (x - .17, .42, .46), .034, None, 24)
    slab('floor', -30, 30, -20, 20, -.30, -.045, E4, .02)
K.pour()
K.settle()
for kind, F_, pw, colour, size in K.LIGHTS:
    LAMP(kind, F_, pw, colour, size=size)
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.75, .82, .95, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', .55 if VIEW == 'hall' else .25
w.node_tree.links.new(lp.outputs['Is Diffuse Ray'], mul.inputs[0])
if SHOW or VIEW == 'eye':                        # metal needs something to mirror
    add = w.node_tree.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    w.node_tree.links.new(lp.outputs['Is Glossy Ray'], add.inputs[0])
    add.inputs[1].default_value = .9 if SHOW else .12
    w.node_tree.links.new(mul.outputs['Value'], add.inputs[2])
    w.node_tree.links.new(add.outputs['Value'], bg.inputs[1])
else:
    w.node_tree.links.new(mul.outputs['Value'], bg.inputs[1])
if VIEW == 'hall':
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 2.4, .06, (1, .965, .92)
    so = bpy.data.objects.new('sun', sun)
    so.matrix_world = Vector((-.55, .35, 1)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(so)
if SHOW:
    LAMP('AREA', beam((-2.6, -1.6, 2.2), (.55, .45, -1)), 85, (1, .95, .88), size=1.8)
    LAMP('AREA', beam((3.2, .8, 1.6), (-.8, -.3, -.6)), 40, (.8, .9, 1), size=1.6)
    for o in bpy.context.collection.objects:
        if o.type == 'LIGHT':
            o.visible_glossy = True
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
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = (48 if FAST else 200), True, 6
W_, H_ = (1920, 1240) if VIEW == 'hall' else (1920, 360) if SHOW else (1920, 1080)
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W_, H_, 60 if FAST else 100
sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 92
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
eye, look, ortho, fov, ex = {'hall': ((-34, 128, 88), (4.6, 37.3, 0.0), 74, 30, .45), 'good': ((0, -4.0, 2.3), (0, 0, .27), 5.45, 30, .2), 'bad': ((0, -4.0, 2.3), (0, 0, .27), 5.45, 30, .2), 'eye': ((-12.2, 27.7, 1.66), (1.2, 19.4, 2.0), 0, 70, .75)}[VIEW]
cam.clip_start, cam.clip_end, cam.angle = .05, 5000, math.radians(fov)
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if ortho:
    cam.type, cam.ortho_scale = 'ORTHO', ortho
sc.view_settings.exposure = ex
sc.render.filepath = os.path.join(OUT, 'sever-%s.jpg' % VIEW)
bpy.context.view_layer.update()
marks = {}
for m in S.MACHINES:
    marks[m[0]] = ((m[3] + m[4]) / 2, -(m[5] + m[6]) / 2, m[7] * .8)
    fx, fz, _ = S.front(m)
    marks['at_' + m[0]] = (fx, -fz, 0)
P = S.smooth(S.loop_points())
for i, (x, z, h) in enumerate(P[::8]):
    marks['c%d' % i] = (x, -z, h + .16)
marks.update({'door_fit': (34, 44, 1.2), 'door_crew': (34, 22, 1.2), 'dock': (24, 13, 1.0), 'corner0': (-21, 13, 0), 'corner1': (34, 13, 0), 'corner2': (-21, 61, 0), 'pass': (9.4, 23.2, 4.2), 'blast': (13.2, 55, 3)})
json.dump({k: [round(q, 4) for q in world_to_camera_view(sc, co, Vector(v))] for k, v in marks.items()}, open(os.path.join(OUT, 'marks-sever-%s.json' % VIEW), 'w'))
bpy.ops.render.render(write_still=True)
print('SHOT', sc.render.filepath, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
