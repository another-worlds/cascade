"""What the things are made of: the shell as glass, the modules in it solid and coloured by what they carry; and the same taken apart.

    blender -b --factory-startup -P xray.py -- OUT_DIR TRUCK_DIR WHAT [--fast]

WHAT: haul (the long head from its right side), haul-apart, post (the shelter from the road), post-apart, ox (the «Вол» of the game).
The list of the modules is modules.py. Sizes in metres are those of the model.
"""
import json
import math
import os
import sys

import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts as K  # noqa: E402
from modules import SYSTEMS  # noqa: E402
from parts import box, cut, hose, move, prism, shell, slab, spin, tube  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, WHAT, FAST = ARG[0], ARG[2], '--fast' in ARG
APART = WHAT.endswith('-apart')
K.INK[0] = os.path.join(ARG[1], 'ink') if APART else ''
E4 = Matrix.Identity(4)
MARKS = {}
SOLID = {}          # system: what is drawn solid


OFF = {}            # taken apart: how far the place of a module has itself been moved


def line(p, q):
    """From a module that has been drawn out to its bay."""
    old, K.STAGE[0] = K.STAGE[0], 'line'
    p, q = Vector(p), Vector(q)
    n = max(1, int((q - p).length / .16))
    for i in range(n):
        tube('white', p + (q - p) * (i / n), p + (q - p) * ((i + .55) / n), .010, None, 6)
    K.STAGE[0] = old


def of(system):
    """From here on what is built belongs to this system."""
    K.STAGE[0] = 'm_' + system


def tag(key, F, p):
    MARKS[key] = tuple(F @ Vector(p))


# ---- the modules of the head, in its own frame (y ahead, x to the right)

def cassette(G, m='white'):
    """A battery: G at the middle of its face, z out. Six cells in a frame, a plug behind."""
    prism('dark', cut(.92, .74, .06), -.62, -.02, G)
    for i in range(3):
        for j in range(2):
            shell(G @ move(-.29 + i * .29, -.17 + j * .34, -.02), cut(.26, .31, .03), .050, 'ochre', .008)
            tube('steel', (-.29 + i * .29, -.17 + j * .34, .03), (-.29 + i * .29, -.17 + j * .34, .045), .030, G, 12)
    for s in (-1, 1):
        slab('steel', s * .44 - .02, s * .44 + .02, -.33, .33, -.60, .0, G, .006)
    tube('cable', (0, 0, -.62), (0, 0, -.70), .060, G, 12)


def brain(G):
    prism('dark', cut(.60, .52, .05), -.50, -.02, G)
    for i in range(5):
        slab('ochre' if i == 2 else 'steel', -.24 + i * .115, -.20 + i * .115, -.22, .22, -.46, .0, G, .004)
    tube('cable', (0, 0, -.50), (0, 0, -.58), .05, G, 12)


def drive_block(F, y):
    """It sits in the bone between the wheels: two machines nose to nose and the reducers."""
    B = F @ move(0, y, .86)
    box('slate', (.46, .56, .46), B, .05)
    for s in (-1, 1):
        tube('steel', (s * .23, 0, 0), (s * .62, 0, -.05), .15, B, 16)
        tube('dark', (s * .30, 0, 0), (s * .36, 0, 0), .19, B, 16)


def hub_motor(F, y, s):
    G = F @ move(s * 1.09, y, .78)
    for r, a, b, m in ((.40, -.16, .04, 'steel'), (.30, -.24, .12, 'ochre'), (.17, -.34, .20, 'steel')):
        tube(m, (s * a, 0, 0), (s * b, 0, 0), r, G, 28)


def haul_modules(F, apart=0.0):
    """apart: how far a module has been drawn out of its bay."""
    import haul
    import train as T
    a = apart
    F0 = F
    F = F0 @ OFF.get('aft', E4)
    of('power')
    for s in (-1, 1):
        for i in (0, 1):
            d = a * (1.6 if s > 0 else 0)
            if a and s < 0:
                continue
            G = F @ T.wall((s * (1.055 + d), -2.76 + i * 1.06, 1.97), (s, 0, 0))
            cassette(G)
            if a:
                line(G @ Vector((0, 0, -.72)), G @ Vector((0, 0, -1.55)))
            if s > 0 and i == 0:
                tag('battery', G, (0, .1, 0))
    if not a:
        for x in (-.16, .16):       # the bus runs along the spine, a branch comes down to each bogie
            hose('hv', [(x, -3.3, 3.02), (x, -1.5, 3.05), (x, -.3, 3.10), (x, .3, 3.40), (x, 2.0, 3.44), (x, 3.6, 3.55), (x, 5.2, 3.60)], .045, F, 12)
        for y in (-2.65, -.90, 2.45):
            hose('hv', [(.16, y - .3, 3.05 if y < 0 else 3.42), (.22, y - .2, 2.6), (.24, y - .05, 1.6), (.12, y, 1.1)], .035, F, 10)
        tag('bus', F, (.16, .9, 3.42))
    of('order')
    for s in (-1, 1):
        if a and s < 0:
            continue
        G = F @ T.wall((s * (1.055 + a * 1.6), -.64, 1.97), (s, 0, 0))
        brain(G)
        if a:
            line(G @ Vector((0, 0, -.60)), G @ Vector((0, 0, -1.55)))
        if s > 0:
            tag('brain', G, (0, .1, 0))
    if not a:
        for x in (-.05, .05):
            hose('ochre', [(x, -3.7, 1.6), (x, -3.3, 2.6), (x, -2.9, 2.96), (x, -.4, 3.00), (x, .3, 3.32), (x, 3.6, 3.48), (x, 5.4, 3.50), (x, 5.75, 2.9), (x, 5.8, 2.0)], .024, F, 8)
        tag('thread', F, (.05, -3.62, 1.85))
        E = F @ move(-.28, 2.41, 4.22)
        box('ochre', (.60, .18, .26), E, .04)
        for x in (-.19, 0, .19):
            tube('steel', (x, .05, 0), (x, .16, 0), .060, E, 14)
        tube('ochre', (.30, -1.36, -.58), (.30, -1.36, -.44), .11, E, 18)
        tag('eyes', E, (0, .1, 0))
    of('drive')
    F = F0 @ OFF.get('wheel', E4)
    for i, y in enumerate((-2.65, -.90, 2.45)):
        if not a:
            drive_block(F, y)
        for s in (-1, 1):
            if a and (s < 0 or i != 2):
                continue
            hub_motor(F @ move(a * 1.9, 0, 0), y, s)
    if not a:
        tag('drive', F, (.0, -.90, .86))
        tube('steel', (-.62, 3.02, .72), (.62, 3.02, .72), .055, F, 14)
        box('slate', (.30, .20, .20), F @ move(0, 3.02, .72), .03)
        tag('steer', F, (0, 3.05, .72))
    tag('wheel', F @ move(a * 1.9, 0, 0), (1.25, 2.45, .78))
    if a:
        line(F @ Vector((2.62, 2.45, .78)), F @ Vector((1.48, 2.45, .78)))
    F = F0 @ OFF.get('belly', E4)
    of('heat')
    C = F @ move(0, -.55, 2.42 + a * 1.5)
    if not a:
        box('slate', (.62, .42, .34), C, .04)
        tube('steel', (-.20, .0, .17), (-.20, 0, .27), .09, C, 16)
        for i in range(6):
            slab('steel', .02, .28, -.17 + i * .06, -.15 + i * .06, -.14, .14, C, 0)
        for s in (-1, 1):
            hose('steel', [(s * .2, -.75, 2.6), (s * .34, -1.0, 2.86), (s * .50, -1.5, 2.92), (s * 1.0, -2.0, 3.5), (s * 1.35, -2.6, 3.95)], .035, F, 10)
            hose('steel', [(s * .2, -.65, 2.55), (s * .30, -.90, 2.80), (s * .46, -1.2, 2.86), (s * .80, -1.7, 3.35), (s * 1.15, -2.3, 3.80)], .035, F, 10)
        tag('cooler', C, (0, 0, .1))
        tag('fins', F, (1.0, -2.05, 3.55))
    of('air')
    for i in range(4):
        x = (-.52, -.26, .26, .52)[i] if not a else 1.2 + a * 1.9
        y = 1.62 if not a else -.35 + i * .30
        z = 1.03 if not a else .32
        if a:
            tube('steel', (x, y, z), (x + .74, y, z), .115, F, 18)
            tube('white', (x + .74, y, z), (x + .82, y, z), .05, F, 12)
        else:
            tube('steel', (x, y - .22, .86), (x, y + .50, .86), .105, F, 18)
    tag('oxygen', F, (.52, 1.72, .86) if not a else (1.2 + a * 1.9 + .4, .10, .32))
    A = F @ T.wall((-.96, 1.38, 2.42), (.86, 0, -.48), (.48, 0, .86)) if not a else F @ move(a * 2.6, 1.0, 2.66) @ spin(math.pi / 2, 'Y') @ spin(math.pi / 2)
    if not a:
        prism('slate', cut(.40, .60, .06), -.02, .09, A)
        for i in range(3):
            tube('white', (-.12 + i * .12, -.22, .05), (-.12 + i * .12, .22, .05), .045, A, 14)
        for x, r in ((.50, .050), (.38, .032)):
            hose('steel', [(x, .20, 3.02), (x, 1.2, 3.02), (x, 2.3, 3.02), (x, 4.6, 3.10)], r, F, 12)
        hose('steel', [(-.85, 1.38, 2.75), (-.6, 1.38, 3.0), (0, 1.38, 3.03), (.38, 1.38, 3.02)], .035, F, 10)
        tag('scrub', A, (0, 0, .05))
        L = F @ move(.82, 4.34, 1.34)
        box('slate', (.36, .28, .26), L, .04)
        tube('steel', (0, 0, .13), (0, 0, .30), .10, L, 16)
        for x, y in ((.13, 3.57), (.93, 3.57), (.13, 4.38)):
            tube('steel', (x, y, 1.25), (x, y, 2.9), .055, F, 10)
        tag('lockpump', L, (0, 0, .1))
    of('water')
    for s in (-1, 1):
        if a and s < 0:
            continue
        d = a * 1.7 if s > 0 else 0
        tube('white', (s * (.55 + d), .42, 1.24), (s * (1.17 + d), .42, 1.24), .252, F, 8)
        if a:
            line(F @ Vector((.50 + d, .42, 1.24)), F @ Vector((1.0, .42, 1.24)))
    tag('water', F, (1.0 + a * 1.7, .42, 1.30))
    if not a:
        box('slate', (.62, .60, .20), F @ move(.40, 2.90, 1.34), .04)
        for x in (.22, .52):
            tube('white', (x, 2.68, 1.46), (x, 3.12, 1.46), .065, F, 14)
        hose('steel', [(.40, 2.62, 1.30), (.50, 1.9, 1.12), (.60, .9, 1.10), (.70, .55, 1.16)], .026, F, 10)
        hose('steel', [(-.93, 2.42, 1.98), (-.80, 2.0, 1.60), (-.66, 1.0, 1.12), (-.62, .55, 1.16)], .022, F, 10)
        tag('loop', F, (.40, 2.90, 1.42))
    of('waste')
    for s in (-1, 1):
        if a and s < 0:
            continue
        d = a * 1.7 if s > 0 else 0
        tube('grey', (s * (.55 + d), 1.04, 1.24), (s * (1.17 + d), 1.04, 1.24), .252, F, 8)
        if a:
            line(F @ Vector((.50 + d, 1.04, 1.24)), F @ Vector((1.0, 1.04, 1.24)))
    tag('waste', F, (1.0 + a * 1.7, 1.04, 1.30))
    if not a:
        hose('steel', [(.88, 2.90, 1.72), (.86, 2.3, 1.40), (.84, 1.6, 1.20), (.84, 1.25, 1.24)], .040, F, 10)
    of('life')
    if not a:
        old, haul.stage = haul.stage, lambda i: of('life')
        haul.bed(F)
        haul.table(F)
        haul.galley(F)
        haul.stage = old
        of('life')
        tag('bed', F, (.2, .6, 2.05))
        tag('galley', F, (-.95, 2.5, 2.05))


def haul_xray():
    import haul
    import train as T
    haul_modules(E4)
    # The shells last: whatever they put into the common heap is glass.
    for y, q, lean in ((haul.WHEEL_Y, .1, 0), (-.90, .6, 0), (-2.65, 1.3, -1)):
        T.bogie(E4, y, 'white', 'ochre', q, lean)
    haul.belly(E4)
    haul.back(E4)
    T.engine(E4, 'white', 'slate')
    haul.hull(E4)
    haul.cab(E4)
    haul.lock(E4)
    haul.washroom(E4)
    T.socket(move(T.PLUG[0], -3.25 - .36, T.PLUG[2]))


def haul_apart():
    """Big pieces first: the spine up, the room up from its wheel, the bridge ahead, the block aft; then what comes out of the bays."""
    import haul
    import train as T
    up, room, fore, aft = move(0, 0, 1.75), move(0, .55, .62), move(0, 1.75, .10), move(0, -.75, 0)
    for y, q, lean, d in ((haul.WHEEL_Y, .1, 0, .55), (-.90, .6, 0, -.75), (-2.65, 1.3, -1, -.75)):
        T.bogie(move(0, d, 0), y, 'white', 'ochre', q, lean)
    haul.back(up)
    T.engine(aft, 'white', 'slate')
    haul.hull(room)
    haul.bed(room)
    haul.galley(room)
    haul.washroom(room)
    haul.table(room)
    haul.locker(room)
    stage4 = haul.shields
    stage4(room)
    haul.cab(fore)
    haul.lock(fore)
    haul.ladder(fore)
    OFF.update(aft=aft, wheel=move(0, .55, 0), belly=move(0, .05, -.10))
    haul_modules(E4, 1.0)
    MARKS.update({'big_spine': (.34, 1.0, 5.2), 'big_room': (1.05, 1.0, 3.25), 'big_bridge': (1.12, 7.2, 1.62), 'big_block': (.85, -3.2, 2.62), 'big_bogie': (1.42, 3.2, 1.15), 'big_lock': (1.15, 5.9, 2.9)})


# ---- the shelter: its near end looks to -y, its door to -x

def post_modules(F, apart=0.0):
    W, H = 1.7, 3.0
    a = apart
    f = lambda o, n, v=(0, 0, 1): wall_(o, n, v)
    of('power')
    for i in range(4):
        if a:
            G = f((-5.1 + (i % 2) * 1.02, 8.2 + (i // 2) * .86, .72), (0, 0, 1), (0, 1, 0))
        else:
            G = F @ f((-.95 + (i % 2) * .98, 5.72 + (i // 2) * .95, .62), (0, 0, 1), (0, 1, 0))
        cassette(G)
    MARKS['p_battery'] = (-4.6, 8.6, .75) if a else tuple(F @ Vector((-.45, 5.74, .50)))
    G = F @ f((-1.42, 5.55, 1.62), (-1, 0, 0)) if not a else f((-3.35, 9.9, 1.15), (-1, 0, 0))
    box('slate', (.52, .86, .22), G, .03)
    for i in range(4):
        box('ochre', (.09, .20, .06), G @ move(-.17 + i * .115, .16, .12), .012)
    tag('p_bus', G, (0, .1, 0))
    if not a:
        for y0, y1 in ((.3, 7.4),):
            hose('hv', [(-1.35, y0, .22), (-1.35, 2.4, .20), (-1.35, 5.2, .20), (-1.35, y1, .22)], .045, F, 10)
        hose('hv', [(-1.42, 5.55, 1.15), (-1.40, 5.45, .6), (-1.35, 5.4, .22)], .040, F, 10)
        hose('hv', [(-1.42, 5.55, 2.05), (-1.2, 5.5, 2.6), (-.4, 5.3, 2.84), (.55, 1.6, 2.86), (.55, 1.2, 3.1)], .028, F, 10)
    of('air')
    for i in range(3):
        y = 5.0 + i * .62
        if not a:
            tube('steel', (-.85, y, H + .32), (.85, y, H + .32), .268, F, 22)
        if not a:
            hose('steel', [(-.7, y, H + .1), (-.8, y - .1, H - .12), (-1.0, 3.9, H - .20)], .028, F, 8)
    tag('p_oxygen', F, (-.5, 5.62, H + .40 + a * 1.5))
    for i, y in enumerate((2.05, 5.05)):
        G = F @ f((1.44, y, 2.30), (-1, 0, 0)) if not a else f((-2.75 - i * .62, 11.1, .75), (-.3, -1, .3))
        box('slate', (.44, .64, .22), G, .03)
        for k in range(3):
            tube('white', (-.12 + k * .12, -.24, .12), (-.12 + k * .12, .24, .12), .046, G, 14)
        if i == 0:
            tag('p_scrub', G, (0, 0, .1))
    if not a:
        hose('steel', [(1.30, .4, 2.62), (1.30, 2.4, 2.66), (1.30, 5.2, 2.66), (1.30, 7.2, 2.62)], .060, F, 12)
        L = F @ move(.95, 3.8, .52)
        box('slate', (.60, .50, .44), L, .05)
        tube('steel', (0, 0, .22), (0, 0, .42), .14, L, 16)
        hose('steel', [(.95, 3.8, .95), (.98, 3.8, 1.8), (1.2, 3.9, 2.6)], .055, F, 10)
        tag('p_lock', L, (0, 0, .1))
        hose('steel', [(-1.0, 3.9, H - .20), (-1.35, 2.3, 2.4), (-1.42, 1.25, 1.2), (-1.55, 1.19, .95)], .030, F, 10)      # to the valve on the wall
    of('water')
    for i, x in enumerate((-.62, .62)):
        tube('white', (x - a * 1.5, .45 - a * .6, -.22 - a * .42), (x - a * 1.5, 2.05 - a * .6, -.22 - a * .42), .24, F, 18)
    tag('p_water', F, (-.62 - a * 1.5, 1.2 - a * .6, -.22 - a * .42))
    if not a:
        hose('steel', [(-.62, 2.05, -.2), (-1.0, 2.2, .3), (-1.40, 2.05, .8), (-1.55, 1.95, .95)], .030, F, 10)
    of('waste')
    tube('grey', (0 - a * 6.5, 5.5 + a * 2.2, -.24), (0 - a * 6.5, 7.1 + a * 2.2, -.24), .26, F, 18)
    tag('p_waste', F, (0 - a * 6.5, 6.3 + a * 2.2, -.24))
    if not a:
        hose('steel', [(.8, 6.0, .5), (.5, 5.9, .1), (.2, 5.9, -.15)], .050, F, 10)
        of('heat')
        for i in range(2):
            hose('steel', [(-.95, 3.3 + i * .72, H + .06), (-.5, 3.3 + i * .72, H + .35), (-.05, 3.3 + i * .72, H + .85), (.33, 3.3 + i * .72, H + 1.28)], .05, F, 10)
            hose('steel', [(-.95, 3.1 + i * .72, H + .06), (-.95, 3.1 + i * .72, H - .15), (.2, 3.5, H - .18), (1.1, 3.8, 2.4)], .032, F, 10)
        tag('p_heat', F, (.05, 3.32, H + .95))
        of('order')
        box('ochre', (.44, .44, .80), F @ move(.55, 1.1, H + 1.35), .04)
        hose('ochre', [(.55, 1.1, H + .9), (.55, 1.1, H + .1), (.2, 1.5, H - .16), (-.9, 4.6, H - .16), (-1.40, 5.3, 2.3)], .024, F, 8)
        tag('p_radio', F, (.55, 1.1, H + 1.4))
        tag('p_room', F, (.95, 1.2, .75))
        tag('p_tools', F, (.6, 6.6, 1.9))


def ox_xray():
    import ox
    of('power')
    B = ox.place(ox.NODES['battery'][1], -90) @ move(0, -.045, -.06)
    prism('dark', cut(.58, .50, .05), -.70, -.02, B)
    for i in range(3):
        for j in range(2):
            shell(B @ move(-.18 + i * .18, -.11 + j * .22, -.02), cut(.16, .20, .02), .045, 'ochre', .006)
    tag('o_battery', B, (0, 0, .1))
    hose('hv', [(.40, 1.3, 1.45), (.25, 1.2, 1.1), (.18, .8, .92), (.18, -1.0, .90), (.18, -2.7, .90)], .035, None, 10)
    hose('hv', [(.40, 1.3, 1.45), (.28, 1.7, 1.1), (.18, 2.2, .92), (.18, 3.2, .90)], .035, None, 10)
    of('drive')
    M = ox.place(ox.NODES['motor'][1], 90) @ move(-.03, 0, -.06)
    prism('dark', cut(.60, .30, .05), -.62, -.02, M)
    tube('steel', (0, 0, -.62), (0, 0, -.86), .13, M, 18)
    tag('o_motor', M, (0, 0, .1))
    for x, y in ox.WHEELS:
        s = 1 if x > 0 else -1
        for q, a, b in ((.26, -.14, .02), (.19, -.22, .05), (.09, -.60, .07)):
            tube('steel', (x + s * a, -y, .62), (x + s * b, -y, .62), q, None, 26)
        hose('hv', [(.18 * s, -y, .90), (.5 * s, -y + .06, .82), (.86 * s, -y, .66)], .022, None, 8)
    tag('o_wheel', E4, (1.2, -2.6, .62))
    tube('steel', (-.62, 4.30, .88), (.62, 4.30, .88), .050, None, 14)
    tube('steel', (-.24, 4.30, .88), (.24, 4.30, .88), .085, None, 14)
    for s in (-1, 1):
        tube('steel', (s * .62, 4.30, .88), (s * .92, 3.45, .70), .030, None, 10)
    tag('o_steer', E4, (.1, 4.30, .88))
    of('heat')
    C = ox.place(ox.NODES['cooler'][1], 90) @ move(0, -.09, -.06)
    prism('dark', cut(.58, .60, .05), -.30, -.02, C)
    for i in range(7):
        slab('steel', -.26, .26, -.27 + i * .085, -.22 + i * .085, -.02, .02, C, .004)
    hose('steel', [(-.62, 1.35, 1.35), (-.45, 1.15, 1.15), (-.40, 1.2, .95)], .040, None, 10)
    hose('steel', [(-.62, 1.20, 1.60), (-.2, 1.25, 1.62), (.15, 1.3, 1.50)], .040, None, 10)
    tag('o_cooler', C, (0, 0, .1))
    of('order')
    D = ox.place(ox.NODES['brain'][1], 180) @ move(0, 0, -.05)
    tube('steel', (0, 0, -.55), (0, 0, -.02), .14, D, 20)
    hose('ochre', [(-.62, -3.7, 1.05), (-.30, -3.3, .98), (-.06, -2.0, .96), (-.06, 1.6, .98), (-.10, 2.4, 1.3), (-.45, 3.2, 1.75)], .020, None, 8)
    box('ochre', (.62, .16, .26), move(-.52, 3.42, 1.78), .03)
    tag('o_brain', D, (0, 0, .1))
    of('life')
    for x, y, z in ((-.68, 2.03, .1), (.68, 2.03, .1), (-.68, 2.03, 1.45), (.68, 2.03, 1.45), (-.68, 2.03, 2.8), (.68, 2.03, 2.8)):
        box('white', (1.10, 1.10, 1.02), move(x, -z, y), .12)
    tag('o_cargo', E4, (.7, -.1, 2.4))
    of('shell')
    ox.body(ARG[1], E4)


def wall_(o, n, v=(0, 0, 1)):
    n, v = Vector(n).normalized(), Vector(v)
    v = (v - n * v.dot(n)).normalized()
    u = v.cross(n)
    return Matrix(((u.x, v.x, n.x, o[0]), (u.y, v.y, n.y, o[1]), (u.z, v.z, n.z, o[2]), (0, 0, 0, 1)))


def scene_parts():
    """The builders of the shelter live in the script of the scene: they are read from it, its scene is not built."""
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_post17.py')
    s = open(p, encoding='utf8').read()
    s = s[:s.index('# ---- together')]
    old = sys.argv
    sys.argv = old[:old.index('--') + 1] + [OUT, ARG[1], 'door']
    g = {'__file__': p, '__name__': 'parts_of_the_post'}
    exec(compile(s, p, 'exec'), g)
    sys.argv = old
    K.INK[0] = os.path.join(ARG[1], 'ink') if APART else ''
    return g


def post_scene(a=0.0):
    g = scene_parts()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    g['lamp'] = lambda *q, **k: None
    F = move(0, 0, .92)
    pal = ('white', 'army', 'ochre')
    post_modules(F, a)
    if not a:
        of('life')
        g['stage'] = lambda i: of('life')
        g['quarters'](F, 1.7, 3.0, .62, 2.34)
        for x0, x1, y0, y1, z0, z1, m in ((.30, 1.38, 5.4, 7.3, .95, 1.0, 'steel'), (.30, 1.38, 5.4, 7.3, 1.75, 1.8, 'steel')):      # the store: shelves, fuses, two reels
            slab(m, x0, x1, y0, y1, z0, z1, F, .01)
        for i in range(8):
            box('ochre' if i % 3 else 'white', (.34, .20, .24), F @ move(.62 + (i % 2) * .44, 5.6 + (i // 2) * .46, 1.13), .02)
        for y in (5.75, 6.55):
            tube('cable', (.55, y, 2.12), (1.15, y, 2.12), .28, F, 24)
    of('shell')
    g['stage'] = lambda i: of('shell')
    if a:       # three cells, each comes on a truck of its own
        for k, (door, room) in enumerate((((9, 9), 2.36), ((-1, 9), .1), ((9, 9), .1))):
            g['module'](F @ move(0, k * 2.61 + (k - 1) * .85, 0), 2.37, 1.7, 3.0, .62, 1, pal, door=door, room=room, first=k)
    else:
        g['module'](F, 7.6, 1.7, 3.0, .62, 3, pal, door=(2.55, 5.05), room=2.36)
    g['nose_glass'](F @ move(0, -a * 1.95, 0) @ spin(math.pi), 1.7, 3.0, .62, pal)
    if a:
        g['quarters'](F @ move(0, -.85, 0), 1.7, 3.0, .62, 2.34)
    for y in (1.0, 3.8, 6.6):
        g['legs'](F @ move(0, a * (y - 3.8) * .3, -a * .55), y, 1.7, .92)
    g['entrance'](F @ move(-a * 2.3, 0, 0), 1.7, 3.0, .92, pal, 3.8)
    if not a:
        g['outfit'](F, 1.7, 3.0)
    g['roofkit'](F @ move(0, 0, a * 1.5), 3.0)
    if a:
        g['collar'](F @ move(0, 7.62 + a * 1.9, 0), 1.7, 3.0, 1.38, .70, 1.05)
        MARKS.update({'big_window': (-1.5, -2.3, 3.0), 'big_room': (-1.1, .3, 3.85), 'big_way': (-6.2, 2.85, .60), 'big_hall': (-.6, 3.8, 3.92), 'big_store': (-.6, 7.2, 3.92), 'big_roof': (-.2, 5.6, 5.95), 'big_radio': (.3, 1.1, 7.0), 'big_ring': (-1.5, 9.9, 2.9), 'big_legs': (-1.15, .16, .2)})


# ---- the picture

bpy.ops.wm.read_factory_settings(use_empty=True)
if APART:       # clean, as in the works: no dust lies on it
    K.SURF.update({k: (v[0], max(v[1], .62) if k not in ('visor', 'glass', 'enamel') else v[1], v[2] * .15, min(v[3], .3), 0.0) for k, v in K.SURF.items()})
if WHAT == 'haul':
    haul_xray()
elif WHAT == 'haul-apart':
    haul_apart()
elif WHAT == 'ox':
    ox_xray()
else:
    post_scene(1.0 if APART else 0.0)
K.pour()
sc = bpy.context.scene


def glass():
    """An X-ray: almost nothing where one looks straight through, a bright line where the surface turns away."""
    m = bpy.data.materials.new('xray')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    t, e, x, w, r = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeEmission'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeLayerWeight'), n.new('ShaderNodeMapRange')
    e.inputs['Color'].default_value, e.inputs['Strength'].default_value = (.34, .66, .88, 1), .80
    w.inputs['Blend'].default_value = .35
    for i, v in (('From Min', .30), ('From Max', 1.0), ('To Min', .012), ('To Max', .30)):
        r.inputs[i].default_value = v
    l.new(w.outputs['Facing'], r.inputs['Value'])
    l.new(r.outputs['Result'], x.inputs['Fac'])
    l.new(t.outputs['BSDF'], x.inputs[1])
    l.new(e.outputs['Emission'], x.inputs[2])
    l.new(x.outputs['Shader'], n['Material Output'].inputs['Surface'])
    return m


def solid(name, c):
    m = bpy.data.materials.new('sys_' + name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = .45
    b.inputs['Emission Color'].default_value = (*c, 1)
    b.inputs['Emission Strength'].default_value = .22 if not APART else 0
    return m


if not APART:
    X = glass()
    S = {'m_' + k: solid(k, c) for k, (c, _) in SYSTEMS.items()}
    for st, obs in K.TAKEN.items():
        for o in obs:
            if o.type == 'FONT':
                o.hide_render = True
                continue
            skin_ = st == 'm_life' and o.data.materials[0].name in ('padding', 'metal', 'dark', 'slate', 'pane', 'inside', 'sign')
            o.data.materials.clear()
            o.data.materials.append(X if skin_ else S.get(st, X))
    if WHAT == 'ox':
        o = bpy.data.objects['truck']
        o.data.materials.clear()
        o.data.materials.append(X)
        o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
else:
    S = {'m_' + k: solid(k, c) for k, (c, _) in SYSTEMS.items()}
    for st, obs in K.TAKEN.items():
        if st in S:
            for o in obs:
                if o.data.materials and o.data.materials[0].name in ('ochre', 'white', 'steel', 'grey') and o.type == 'MESH':
                    if o.data.materials[0].name != 'steel':
                        o.data.materials.clear()
                        o.data.materials.append(S[st])
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value, bg.inputs[1].default_value = ((.0065, .0105, .0150, 1), 1) if not APART else ((.55, .60, .66, 1), .55)
view, look = {'haul': ((30, 1.55, 2.35), (0, 1.55, 2.35)), 'haul-apart': ((22, 15, 14.5), (.7, 1.9, 2.35)), 'post': ((-30, 3.55, 2.55), (0, 3.55, 2.55)), 'ox': ((30, 0, 1.75), (0, 0, 1.75)), 'post-apart': ((-20, -15.5, 14.5), (-1.1, 4.1, 2.0))}[WHAT]
d = (Vector(view) - Vector(look)).normalized()
side = Vector((-d.y, d.x, 0))
for v, e in ((d + side * .9 + Vector((0, 0, .9)), 3.4 if APART else 1.7), (d - side * 1.2 + Vector((0, 0, .2)), 1.6 if APART else .7), (-d + Vector((0, 0, .8)), 0 if APART else 1.6)):
    q = bpy.data.lights.new('sun', 'SUN')
    q.energy, q.angle = e, .03
    o = bpy.data.objects.new('sun', q)
    o.matrix_world = v.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(o)
for kind, F, power, colour, size in (K.LIGHTS if APART else ()):
    q = bpy.data.lights.new('l', kind)
    q.energy, q.color = power, colour
    if kind == 'AREA':
        q.size = size
    o = bpy.data.objects.new('l', q)
    o.matrix_world = F
    o.visible_camera = False
    bpy.context.collection.objects.link(o)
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
sc.cycles.samples, sc.cycles.use_denoising = (32 if FAST else 160), True
sc.cycles.transparent_max_bounces, sc.cycles.max_bounces = 96, 6
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.view_settings.view_transform = 'Standard' if not APART else 'AgX'
if APART:
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = .1
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 90
c = bpy.data.cameras.new('c')
c.type, c.ortho_scale = 'ORTHO', {'haul': 13.6, 'haul-apart': 16.5, 'post': 13.6, 'post-apart': 21.5, 'ox': 13.0}[WHAT]
c.clip_end = 500
o = bpy.data.objects.new('c', c)
o.matrix_world = move(*view) @ (Vector(look) - Vector(view)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(o)
sc.camera = o
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
json.dump({k: [round(v, 4) for v in world_to_camera_view(sc, o, Vector(p))[:2]] for k, p in MARKS.items()}, open(os.path.join(OUT, 'marks-x-%s.json' % WHAT), 'w'))
sc.render.filepath = os.path.join(OUT, 'x-%s.jpg' % WHAT)
bpy.ops.render.render(write_still=True)
print('SHOT', WHAT)
