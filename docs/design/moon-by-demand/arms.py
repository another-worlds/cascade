"""The rifle «Попутчик» as a model for the game: every part that moves is an object of its own.

    blender -b --factory-startup -P arms.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: right, left (the whole thing), apart (its eight parts), eye (over the sight), glb (writes OUT_DIR/poputchik.glb with named parts and pivots).
The sheets it follows are docs/design/things/rifle.md of the branch claude/2026-12-25-ox-blueprint. Here x goes to the muzzle, y to the left of the
shooter, z up; the zero is the axis of the barrel at the front face of the body. Metres. It is a prop: nothing in it is a working mechanism.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts as K  # noqa: E402
from parts import box, cut, hose, loft, mark, move, prism, rim, shell, slab, spin, tube  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['', '', 'none']
OUT, FOLDER, VIEW = ARG[0], ARG[1], ARG[2]
FAST = '--fast' in ARG
E4 = Matrix.Identity(4)
XZ = spin(math.pi / 2, 'X')                # an outline in (x, z), pulled along -y
TAU = math.tau
K.SURF.update({'light': ('#b9b6ab', .42, .0, 0, 0), 'light2': ('#8f9189', .46, .05, 0, 0), 'poly': ('#1d2023', .62, .0, 0, 0), 'gun': ('#33383d', .38, .75, 0, 0), 'heat': ('#101214', .72, .1, 0, 0), 'grab': ('#c05f1c', .46, .0, 0, 0),
               'shellcase': ('#b08a3e', .26, .95, 0, 0), 'bullet': ('#a45a34', .28, .95, 0, 0), 'lens': ('#0a1620', .04, .3, 0, 0), 'pad_': ('#24272a', .85, 0, 0, 0)})
K.PAINT.update({'light', 'light2', 'grab'})
K.GLOW['strip'] = ('#ff6a12', 5)


def side(x, z, s=-1, y=.030):
    """A face of the rifle: s -1 is the right side, the one the cases fly out of."""
    n = Vector((0, s, 0))
    v = Vector((0, 0, 1))
    u = v.cross(n)
    return Matrix(((u.x, v.x, n.x, x), (u.y, v.y, n.y, s * y), (u.z, v.z, n.z, z), (0, 0, 0, 1)))


def poly(P, s):
    """An outline given in (x, z) of the right side, for the left one too."""
    return [(x * (1 if s < 0 else -1), z) for x, z in P]


# ---- the parts. Each is built in the place where it stands; PIVOT says round what it turns or along what it goes

PIVOT = {'body': (0, 0, 0), 'bolt': (-.10, 0, .012), 'magazine': (-.10, 0, -.045), 'ring': (.012, 0, 0), 'barrel': (0, 0, 0), 'safety': (-.215, 0, -.022), 'trigger': (-.232, 0, -.060), 'stock': (-.35, 0, .010), 'sight': (-.23, 0, .053)}


def body_(number='07'):
    core = [(-.350, -.018), (-.350, .014), (-.326, .043), (-.024, .043), (-.002, .024), (-.002, -.026), (-.020, -.043), (-.332, -.043)]
    prism('gun', core, -.0255, .0255, XZ, r=.004)
    for s in (-1, 1):
        G = side(0, 0, s, .0245)
        t = .0062
        # The rear shell: one line runs from the butt to the muzzle, the seam between the shells is where the body opens
        shell(G, poly([(-.347, -.015), (-.347, .013), (-.325, .041), (-.196, .041), (-.196, -.041), (-.330, -.041)], s), t, 'light', .003)
        if s < 0:
            shell(G, poly([(-.192, .0285), (-.192, .041), (-.026, .041), (-.012, .0285)], s), t, 'light', .003)
            shell(G, poly([(-.192, -.041), (-.192, .0135), (-.1475, .0135), (-.1475, -.0065), (-.0525, -.0065), (-.0525, .0135), (-.006, .0135), (-.006, -.024), (-.022, -.041)], s), t, 'light', .003)
            slab('black', -.192, -.010, .0140, .0280, -.002, .001, G, .0006)                        # the slot of the bolt
            slab('gun', -.143, -.057, -.0055, .0125, -.004, .0022, G, .0010)                        # the port of the cases
            for i in range(5):
                slab('black', -.136 + i * .0165, -.1335 + i * .0165, -.0040, .0110, .0020, .0027, G, .0004)
            slab('light2', -.146, -.054, .0128, .0142, .001, .0076, G, .0006)
            slab('light2', -.146, -.054, -.0078, -.0062, .001, .0076, G, .0006)
            prism('light2', poly([(-.166, -.004), (-.152, -.004), (-.152, .012), (-.162, .012)], s), .0, .0135, G, r=.0015)       # turns the cases away from the face
        else:
            shell(G, poly([(-.192, -.041), (-.192, .041), (-.026, .041), (-.006, .024), (-.006, -.024), (-.022, -.041)], s), t, 'light', .003)
        k = 1 if s < 0 else -1
        # plates and marks
        slab('light2', -.328 if s < 0 else .258, -.258 if s < 0 else .328, .0035, .0275, .0050, .0074, G, .0008)
        mark('a_number' if number == '07' else 'a_number_' + number, G @ move(-.293 * k, .0155, .0075))
        mark('a_batch', G @ move(-.293 * k, .0335, .0068))
        mark('a_name', G @ move(-.050 * k, .0350, .0068))
        mark('a_right' if s < 0 else 'a_left', G @ move(-.0135 * k, -.010, .0068))
        for x, z in ((-.334, .000), (-.334, -.012), (-.204, .034), (-.204, -.034), (-.184, -.033), (-.030, -.034)):
            tube('gun', (x * k, z, .0045), (x * k, z, .0078), .0030, G, 6)
            tube('black', (x * k, z, .0077), (x * k, z, .0080), .0014, G, 6)
        for i in range(4):                       # it breathes here: heat goes out of the body by three slots
            slab('black', (-.246 + i * .0085) * k - .0022, (-.246 + i * .0085) * k + .0022, .006, .026, .0055, .0072, G, .0006)
        for name, x, z in (('a_lock', -.2375, -.0225), ('a_one', -.215, -.0005), ('a_three', -.1925, -.0225)):
            mark(name, G @ move(x * k, z, .0071))
    mark('a_hatch', side(-.140, .0350, -1, .0309))
    # the rail on its back, the lower frame, the well of the magazine
    prism('gun', [(-.322, .042), (-.030, .042), (-.036, .049), (-.316, .049)], -.0115, .0115, XZ, r=.0012)
    for i in range(29):
        slab('gun', -.314 + i * .0098, -.3085 + i * .0098, -.0118, .0118, .0485, .0530, E4, .0010)
    prism('gun', [(-.330, -.042), (-.020, -.042), (-.030, -.052), (-.322, -.052)], -.021, .021, XZ, r=.002)
    prism('poly', [(-.160, -.044), (-.040, -.044), (-.046, -.090), (-.056, -.098), (-.146, -.098), (-.156, -.088)], -.0325, .0325, XZ, r=.005)
    for s in (-1, 1):
        G = side(-.100, -.070, s, .0325)
        rim('gun', cut(.074, .031, .004), .0030, -.001, .0018, G, .004)
        mark('a_calibre', G @ move(0, 0, .0006))
    # the grip and the strip that guards the trigger
    P = [(-.262, -.050), (-.318, -.050), (-.338, -.186), (-.330, -.196), (-.284, -.196), (-.276, -.188)]
    prism('poly', P, -.0165, .0165, XZ, r=.0075)
    for i in range(8):
        z = -.075 - i * .0145
        x0, x1 = -.313 + (z + .05) * .147, -.268 + (z + .05) * .100
        for s in (-1, 1):
            slab('black', x0 + .004, x1 - .002, s * .0165 - .0008, s * .0165 + .0008, z - .0018, z + .0018, E4, .0008)
    hose('gun', [(-.332, 0, -.197), (-.262, 0, -.198), (-.205, 0, -.186), (-.176, 0, -.150), (-.152, 0, -.092)], .0042, None, 14, 8)
    for s in (-1, 1):
        hose('gun', [(-.332, s * .008, -.197), (-.262, s * .008, -.198), (-.205, s * .008, -.186), (-.176, s * .008, -.150), (-.152, s * .008, -.092)], .0042, None, 14, 8)
    # an eye for the strap at the back; a collar for the barrel
    n = 30
    for i in range(n):
        a, b = i * TAU / n, (i + 1) * TAU / n
        tube('steel', (-.345 + .0115 * math.cos(a), 0, -.054 + .0115 * math.sin(a)), (-.345 + .0115 * math.cos(b), 0, -.054 + .0115 * math.sin(b)), .0024, None, 10)
    tube('gun', (-.006, 0, 0), (.004, 0, 0), .0305, None, 64)
    tube('black', (.0040, 0, 0), (.0046, 0, 0), .0225, None, 56)


def bolt():
    slab('steel', -.146, -.054, -.013, .0150, .0040, .0262, E4, .003)
    G = side(-.098, .0210, -1, .0305)
    slab('gun', -.011, .011, -.0050, .0050, -.010, .004, G, .0014)
    tube('grab', (0, 0, .003), (0, 0, .026), .0098, G, 44)
    for z in (.008, .013, .018):
        tube('grab', (0, 0, z), (0, 0, z + .002), .0106, G, 44)


def round_(F, L=.0365):
    """A cartridge of the picture."""
    turn = lambda R_: [[(x, r * math.cos(i * TAU / 26), r * math.sin(i * TAU / 26)) for i in range(26)] for x, r in R_]
    loft('shellcase', turn(((0, .0001), (0, .0050), (.0012, .0054), (.0016, .0047), (.0026, .0047), (.0032, .0055), (.0265, .0052), (.0300, .0037), (.0350, .0036), (.0350, .0001))), F, smooth=True)
    loft('bullet', turn(((.0345, .0033), (.0400, .0033), (.0480, .0024), (.0535, .0010), (.0550, .0001))), F, smooth=True)


def magazine(left=23):
    P = [(-.1385, -.050), (-.0615, -.050), (-.0615, -.192), (-.1385, -.192)]
    slab('poly', -.1385, -.0615, -.0230, .0230, -.192, -.050, E4, .005)
    for s in (-1, 1):
        G = side(-.106, -.1215, s, .0230)
        k = 1 if s < 0 else -1
        rim('gun', cut(.058, .126, .004), .0040, -.002, .0022, G, .004)
        slab('black', -.0255, .0255, -.0595, .0595, -.0065, .0004, G, .0005)
        for i in range(10):                      # the spring presses them up: what is gone leaves the window from below
            if i * 4 < left:
                round_(G @ move(-.0265 * k, .0535 - i * .0119, .0010) @ (E4 if k > 0 else move(.0, 0, 0) @ spin(math.pi, 'Z')), .0365)
        y = .0535 - math.ceil(left / 4) * .0119
        slab('grab', -.0245, .0245, y - .0030, y + .0030, -.001, .0030, G, .0010)
        mark('a_scale', G @ move(.0372 * k, 0, .0002))
    slab('gun', -.1430, -.0570, -.0265, .0265, -.2010, -.1910, E4, .0030)
    for s in (-1, 1):
        for i in range(3):
            slab('gun', -.1395, -.1375, s * .012 - .004 + i * .0, s * .012 + .004, -.180 + i * .018, -.174 + i * .018, E4, .0008)
    for k in (0, 1) if left else ():
        round_(move(-.126, -.006 + k * .012, -.0445 + k * .002), .0365)


def ring_():
    """The orange ring that lets the barrel go: the same quarter of a turn as on the units of the «Вол»."""
    n = 48
    V = []
    prof = ((.0045, .0310), (.0045, .0375), (.0075, .0405), (.0185, .0405), (.0215, .0375), (.0215, .0310))
    for x, r in prof:
        for i in range(n):
            a = i * TAU / n
            V.append((x, r * math.cos(a), r * math.sin(a)))
    k = len(prof)
    K.put('grab', V, [(j * n + i, j * n + (i + 1) % n, ((j + 1) % k) * n + (i + 1) % n, ((j + 1) % k) * n + i)[::-1] for j in range(k) for i in range(n)], None, True)
    for i in range(8):                           # lugs under a glove
        slab('grab', .0055, .0205, .0385, .0465, -.0085, .0085, spin(i * TAU / 8 + .39, 'X'), .003)
    for s in (-1, 1):
        mark('a_left' if s < 0 else 'a_right', side(.0130, -.010, s, .0418))
        G = side(.0130, -.010, s, .0398)
        slab('grab', -.0065, .0065, -.0070, .0070, -.002, .0018, G, .001)


def barrel(hot=False):
    tube('steel', (.004, 0, 0), (.345, 0, 0), .0095, None, 40)
    tube('gun', (.020, 0, 0), (.046, 0, 0), .0300, None, 8)
    # the shroud: eight ribs and collars; there is no air to blow through it, it gives its heat away by being black and wide
    for i in range(8):
        a = (i + .5) * TAU / 8
        G = spin(a, 'X')
        slab('heat', .040, .305, .0245, .0300, -.0068, .0068, G, .0022)
        for x in np.arange(.052, .300, .0135):
            slab('heat', x, x + .0050, .0290, .0325, -.0054, .0054, G, .0012)
    for x in (.040, .118, .204, .296):
        n = 8
        for i in range(n):
            a = i * TAU / n
            slab('heat', x, x + .013, .0255, .0312, -.0125, .0125, spin(a, 'X') @ spin(0), .0018)
    for s in (-1, 1):
        G = side(.170, .0, s, .0310)
        prism('heat', cut(.166, .0185, .004), -.003, .0014, G, r=.001)
        mark('a_hot', G @ move(0, 0, .0016))
        H = side(.170, .0238, s, .0235) @ spin(-.72, 'X')
        slab('black', -.120, .120, -.0034, .0034, -.002, .0008, H, .0006)
        slab('strip' if hot else 'lens', -.118, .118 if not hot else .036, -.0022, .0022, .0004, .0013, H, .0003)
    # the hand holds here and stays cold
    P = [(.030, -.034), (.292, -.034), (.280, -.050), (.262, -.068), (.088, -.072), (.076, -.080), (.070, -.102), (.056, -.104), (.050, -.076), (.036, -.060)]
    prism('poly', P, -.0205, .0205, XZ, r=.006)
    prism('gun', [(.034, -.030), (.294, -.030), (.294, -.036), (.034, -.036)], -.0165, .0165, XZ, r=.0015)
    for s in (-1, 1):
        for i in range(9):
            slab('black', .104 + i * .0185, .108 + i * .0185, s * .0205 - .0010, s * .0205 + .0010, -.067, -.054, E4, .0010)
        mark('a_hold', side(.170, -.0445, s, .0210))
    # the brake: gas goes back and up, the shooter stays on his feet
    tube('gun', (.300, 0, 0), (.330, 0, 0), .0165, None, 40, .0135)
    prism('gun', [(.334, -.0165), (.396, -.0165), (.402, -.010), (.402, .012), (.394, .0175), (.334, .0175)], -.0170, .0170, XZ, r=.0030)
    for i in range(3):
        for s in (-1, 1):
            prism('black', [(-.0055, -.0095), (.0015, -.0095), (.0065, .0105), (-.0005, .0105)], -.002, .0006, side(.3475 + i * .0175, 0, s, .0170), r=.0004)
    tube('black', (.4015, 0, 0), (.4026, 0, 0), .0052, None, 32)
    tube('steel', (.4005, 0, 0), (.4024, 0, 0), .0085, None, 40)


def safety(at=1):
    """The ring one feels with a thumb through a glove. at: 0 locked, 1 one round, 2 three rounds."""
    a = {0: math.pi, 1: math.pi / 2, 2: 0}[at]
    for s in (-1, 1):
        G = side(-.215, -.0225, s, .0310)
        k = 1 if s < 0 else -1
        if at:                                   # who stands by sees that it is open: a dark edge, then red
            n = 16
            for m, r0, r1, z in (('black', .0150, .0212, .0004), ('red_paint', .0158, .0204, .0009)):
                V = [((r0 if j == 0 else r1) * math.cos(t) * k, (r0 if j == 0 else r1) * math.sin(t), z) for j in (0, 1) for t in np.linspace(-.80, .55, n)]
                K.put(m, V, [(i, n + i, n + i + 1, i + 1)[::k] for i in range(n - 1)], G)
        tube('gun', (0, 0, -.004), (0, 0, .0022), .0136, G, 56)
        n = 44
        for i in range(n):
            p, q = i * TAU / n, (i + 1) * TAU / n
            tube('grab', (.0116 * math.cos(p), .0116 * math.sin(p), .0036), (.0116 * math.cos(q), .0116 * math.sin(q), .0036), .0024, G, 12)
        d = (math.cos(a) * k, math.sin(a))
        slab('grab', -.0112, .0112, -.0030, .0030, .0010, .0068, G @ spin(math.atan2(d[1], d[0])), .0014)
        tube('white', (d[0] * .0085, d[1] * .0085, .0066), (d[0] * .0085, d[1] * .0085, .0071), .0014, G, 16)


def trigger():
    P = [(-.2350, -.052), (-.2250, -.052), (-.2400, -.168), (-.2490, -.168)]
    prism('grab', P, -.0085, .0085, XZ, r=.0030)
    for z in (-.075, -.145):
        x = -.2300 - (-.052 - z) * .13
        tube('steel', (x - .004, 0, z), (x - .034, 0, z), .0034, None, 16)


def stock(out=1.0):
    d = -.11 * (1 - out)
    M = move(-d, 0, 0)
    for z in (.024, -.012):
        tube('steel', (-.300, 0, z), (-.450, 0, z), .0056, M, 28)
        if z > 0:
            for i in range(6):                   # one counts them with a thumb: this is my length
                tube('black', (-.366 - i * .014, 0, z), (-.3676 - i * .014, 0, z), .0059, M, 28)
    prism('poly', [(-.4440, .050), (-.4580, .046), (-.4620, .030), (-.4600, -.088), (-.4520, -.102), (-.4400, -.096), (-.4300, -.040), (-.4300, .036)], -.0185, .0185, M @ XZ, r=.006)
    for i in range(9):
        slab('pad_', -.4660, -.4585, -.0190, .0190, .0320 - i * .0148 - .0052, .0320 - i * .0148 + .0052, M, .0025)
    slab('grab', -.4460, -.4300, -.0215, .0215, -.0270, -.0110, M, .0030)


def sight():
    """Not a camera: a window in a frame that stands on two legs. In front two small eyes, above it a notch for the day when the screen dies."""
    prism('gun', [(-.300, .053), (-.160, .053), (-.166, .062), (-.294, .062)], -.0165, .0165, XZ, r=.0020)
    tube('grab', (-.232, -.0165, .0570), (-.232, -.0250, .0570), .0085, None, 40)
    slab('grab', -.2400, -.2240, -.0265, -.0235, .0555, .0585, E4, .0008)
    for s in (-1, 1):                            # the legs lean back to the eye
        prism('light2', [(-.196, .061), (-.172, .061), (-.236, .122), (-.262, .146), (-.270, .140), (-.262, .110)], s * .0410 - .0030 if s > 0 else -.0440, s * .0410 + .0030 if s > 0 else -.0380, XZ, r=.0022)
        slab('light2', -.200, -.170, min(s * .0120, s * .0420), max(s * .0120, s * .0420), .0600, .0665, E4, .0018)
    T_ = move(-.2580, 0, .1150) @ Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ spin(-.10, 'X')       # the glass looks at the shooter: x to his right, y up
    rim('light', cut(.0900, .0660, .010), .0070, -.0070, .0060, T_, .008)
    slab('black', -.0385, .0385, -.0265, .0265, -.0050, .0016, T_, .0010)
    K.sheet('scr_sight', T_ @ move(0, 0, .0020), .0740, .0500, 1.5)
    prism('poly', [(-.0450, .0290), (.0450, .0290), (.0400, .0365), (.0100, .0365), (.0060, .0325), (-.0060, .0325), (-.0100, .0365), (-.0400, .0365)], -.016, .0040, T_, r=.0015)      # the notch
    slab('poly', -.0455, -.0420, -.0290, .0310, .0050, .0200, T_, .0015)                       # cheeks against the low sun
    slab('poly', .0420, .0455, -.0290, .0310, .0050, .0200, T_, .0015)
    prism('light', [(-.206, .063), (-.150, .063), (-.140, .070), (-.142, .088), (-.152, .094), (-.196, .094), (-.208, .084)], -.0215, .0215, XZ, r=.0050)
    for y, z, r in ((-.0095, .0785, .0088), (.0110, .0800, .0058), (.0110, .0690, .0030)):
        tube('gun', (-.146, y, z), (-.1385, y, z), r + .0022, None, 40)
        tube('lens', (-.1390, y, z), (-.1380, y, z), r, None, 40)
    hose('cable', [(-.196, .012, .088), (-.222, .020, .092), (-.248, .024, .096), (-.258, .024, .092)], .0022, None, 10, 8)


PARTS = {'body': body_, 'bolt': bolt, 'magazine': magazine, 'ring': ring_, 'barrel': barrel, 'safety': safety, 'trigger': trigger, 'stock': stock, 'sight': sight}


def rifle(F=E4, spread=None, **how):
    """All the parts, each in its own stage of the kit, so that each becomes objects of its own. spread: how far a part has been moved."""
    keep = K.STAGE[0]
    n0 = set(bpy.data.objects)
    for k, make in PARTS.items():
        K.pour()
        K.STAGE[0] = 'arm_' + k
        before = set(bpy.data.objects)
        make(**how.get(k, {}))
        K.pour()
        M = F @ Matrix.Translation((spread or {}).get(k, (0, 0, 0)))
        for o in set(bpy.data.objects) - before:
            o.matrix_world = M @ o.matrix_world
            o['part'] = k
    K.STAGE[0] = keep
    return set(bpy.data.objects) - n0


if VIEW in ('right', 'left', 'apart', 'eye', 'glb'):
    if VIEW != 'none' and os.path.basename(sys.argv[sys.argv.index('-P') + 1] if '-P' in sys.argv else '') == 'arms.py':
        bpy.ops.wm.read_factory_settings(use_empty=True)
        K.INK[0] = os.path.join(FOLDER, 'ink')
        K.DETAIL[0] = 2
        MARK = {}
        if VIEW == 'apart':
            D = {'stock': (-.16, 0, 0), 'sight': (0, 0, .13), 'bolt': (0, 0, .085), 'trigger': (.012, 0, -.165), 'magazine': (.03, 0, -.115), 'ring': (.085, 0, 0), 'barrel': (.150, 0, 0), 'safety': (0, -.055, 0)}
            rifle(move(0, 0, .52), D)
            MARK = {k: tuple(Vector(p) + Vector(D.get(k, (0, 0, 0))) + Vector((0, 0, .52))) for k, p in {'body': (-.29, -.031, .036), 'bolt': (-.098, -.056, .021), 'magazine': (-.10, -.030, -.15), 'ring': (.013, -.042, .02), 'barrel': (.20, -.032, .0), 'brake': (.37, -.017, .01),
                                                                                                      'safety': (-.215, -.035, -.022), 'trigger': (-.237, -.0085, -.11), 'stock': (-.455, -.018, .0), 'sight': (-.25, -.045, .11), 'hold': (.17, -.021, -.06), 'strip': (.25, -.026, .026), 'grip': (-.30, -.0165, -.13)}.items()}
            for k, v in list(MARK.items()):
                if k in ('brake', 'hold', 'strip'):
                    MARK[k] = tuple(Vector(v) + Vector(D['barrel']))
        else:
            rifle(move(0, 0, .30), safety={'at': 1}, barrel={'hot': VIEW in ('right', 'left')})
            MARK = {'body': (-.29, -.031, .336), 'muzzle': (.40, 0, .30), 'butt': (-.462, 0, .30)}
        if VIEW == 'glb':
            K.HEAP.clear()
            roots = {}
            for k, p in PIVOT.items():
                e = bpy.data.objects.new(k, None)
                e.location = (p[0], p[1], p[2] + .30)
                bpy.context.collection.objects.link(e)
                roots[k] = e
            bpy.context.view_layer.update()
            tri = {}
            for o in list(bpy.data.objects):
                k = o.get('part')
                if not k:
                    continue
                if o.type == 'MESH' and len(o.data.polygons) > 60:
                    m = o.modifiers.new('less', 'DECIMATE')
                    m.ratio = .30
                w = o.matrix_world.copy()
                o.parent = roots[k]
                o.matrix_world = w
            bpy.context.view_layer.update()
            dg = bpy.context.evaluated_depsgraph_get()
            for o in bpy.data.objects:
                if o.type == 'MESH':
                    me = o.evaluated_get(dg).to_mesh()
                    me.calc_loop_triangles()
                    tri[o['part']] = tri.get(o['part'], 0) + len(me.loop_triangles)
            p = os.path.join(OUT, 'poputchik.glb')
            bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_apply=True, export_yup=True)
            print('SHOT', p, os.path.getsize(p) // 1024, 'KB', json.dumps(tri), 'all', sum(tri.values()))
            sys.exit(0)
        slab('slab', -8, 8, -5, 5, -.04, 0, E4, .01)
        y = -2.6 if VIEW == 'left' else 2.6           # a wall behind it, in the shade
        slab('gun', -8, 8, y - .05, y + .05, 0, 4, E4, .01)
        if VIEW == 'eye':
            slab('gun', 5.0, 5.1, -6, 6, 0, 4, E4, .01)
        K.pour()
        sc = bpy.context.scene
        w = sc.world = bpy.data.worlds.new('w')
        w.use_nodes = True
        bg = w.node_tree.nodes['Background']
        bg.inputs[0].default_value, bg.inputs[1].default_value = (.55, .64, .80, 1), .32

        def lamp(o, at, e, c, size):
            d = bpy.data.lights.new('l', 'AREA')
            d.energy, d.color, d.size = e, c, size
            q = bpy.data.objects.new('l', d)
            q.matrix_world = Matrix.Translation(o) @ (Vector(at) - Vector(o)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
            bpy.context.collection.objects.link(q)
        s = 1 if VIEW == 'left' else -1
        lamp((-.5, s * 1.0, 1.35), (0, 0, .32), 17, (1, .93, .84), .8)
        lamp((.9, s * .7, .75), (.1, 0, .32), 5, (.72, .85, 1), .5)
        lamp((0, -s * 1.1, 1.0), (0, 0, .34), 14, (.85, .92, 1), .9)
        lamp((-.2, s * .9, .16), (0, 0, .28), 2.4, (1, .80, .60), .4)
        sc.render.engine = 'CYCLES'
        pr = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            try:
                pr.compute_device_type = kind
                pr.get_devices()
                for q in pr.devices:
                    q.use = q.type == kind
                sc.cycles.device = 'GPU'
                break
            except TypeError:
                continue
        sc.cycles.samples, sc.cycles.use_denoising = (48 if FAST else 220), True
        sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1080 if VIEW != 'apart' else 1200, 60 if FAST else 100
        sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', .35
        sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 92
        cam = bpy.data.cameras.new('c')
        co = bpy.data.objects.new('c', cam)
        bpy.context.collection.objects.link(co)
        sc.camera = co
        eye, look, fov = {'right': ((-.10, -1.52, .47), (-.035, 0, .275), 36), 'left': ((-.30, 1.45, .55), (-.035, 0, .275), 36), 'apart': ((-.34, -2.42, .74), (.018, 0, .49), 35), 'eye': ((-.62, -.055, .475), (-.10, 0, .375), 52)}[VIEW]
        cam.angle, cam.clip_start = math.radians(fov), .01
        cam.dof.use_dof, cam.dof.focus_distance, cam.dof.aperture_fstop = VIEW == 'eye', .37, 9
        co.matrix_world = Matrix.Translation(eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
        from bpy_extras.object_utils import world_to_camera_view
        bpy.context.view_layer.update()
        json.dump({k: [round(q, 4) for q in world_to_camera_view(sc, co, Vector(p))] for k, p in MARK.items()}, open(os.path.join(OUT, 'marks-arms-%s.json' % VIEW), 'w'))
        sc.render.filepath = os.path.join(OUT, 'arms-%s.jpg' % VIEW)
        bpy.ops.render.render(write_still=True)
        print('SHOT', sc.render.filepath, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
