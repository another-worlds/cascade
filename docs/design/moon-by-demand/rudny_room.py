"""The command module of «Рудный-7» from inside: the room by stages, and the board at its door at seven in the evening of the 25th day.

    blender -b --factory-startup -P rudny_room.py -- OUT_DIR TRUCK_DIR VIEW [--fast]

VIEW: room (a drawing, two walls and the roof taken off), tally (a picture). The room and what stands in it: apps/mvp/models/post.json of the game,
16 by 14 metres, 3.6 high, eight bunks for fourteen people. x is east, y is north, z up, metres; the door is in the south wall.

The board is the oldest device of a mine: whoever goes down takes his tag off the hook, whoever comes up hangs it back. Fourteen hooks. Tim was let
out for a ransom on the 21st with the tag in his pocket, so for four days the board has counted him among those who have not come back.
"""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body  # noqa: E402
import borrow  # noqa: E402
import fittings as fit  # noqa: E402
import haul  # noqa: E402
import parts as K  # noqa: E402
import people as men  # noqa: E402
import train as T  # noqa: E402
from parts import box, cut, hose, lightbar, loft, move, prism, put, rim, shell, slab, spin, text, tube  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, FOLDER, VIEW = ARG[0], ARG[1], ARG[2]
FAST = '--fast' in ARG
G_ = borrow.post(OUT, FOLDER)
K.INK[0] = os.path.join(FOLDER, 'ink')
body.FILE[0] = os.path.join(FOLDER, 'body.npz') if os.path.exists(os.path.join(FOLDER, 'body.npz')) else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
R = random.Random(3)
E4 = Matrix.Identity(4)
wall, stage = T.wall, T.stage
ROOM = VIEW == 'room'
K.SURF.update({'cast': ('#5b5c5d', .88, 0, 0, 0), 'floor': ('#3b3f42', .50, .30, 0, 0), 'liner': ('#b9b5a9', .62, 0, 0, 0), 'teal': ('#2c5a58', .85, 0, 0, 0)})
K.CLOTH.add('teal')
X0, X1, Y0, Y1, H = -8.0, 8.0, 9.0, 23.0, 3.6
inn = lambda x, z: wall((x, Y0, z), (0, 1, 0))          # the inner face of the south wall, looks north


def shell_of_room():
    stage(2)
    for i in range(8):                       # the floor: gratings between the ribs of five cells
        for j in range(7):
            x, y = X0 + 2 * i, Y0 + 2 * j
            slab('floor', x + .02, x + 1.98, y + .02, y + 1.98, -.06, 0, E4, .012)
            for k in range(6):
                slab('black', x + .25, x + 1.75, y + .30 + k * .26, y + .34 + k * .26, -.004, .002, E4, 0)
    slab('dark', X0 - .3, X1 + .3, Y0 - .3, Y1 + .3, -.4, -.07, E4, .05)
    for x in (-4.8, -1.6, 1.6, 4.8):         # where cell meets cell: a hoop one sees from inside
        slab('dark', x - .16, x + .16, Y0, Y1, -.01, .012, E4, .005)
        if not ROOM:
            slab('slate', x - .20, x + .20, Y0, Y1, H - .30, H, E4, .06)
            slab('slate', x - .20, x + .20, Y0, Y0 + .24, 0, H, E4, .05)
    # The south wall: a lining of quilted plates over the bone, the door in it.
    slab('dark', X0 - .3, -1.2, Y0 - .45, Y0 - .08, 0, H, E4, .06)
    slab('dark', 1.2, X1 + .3, Y0 - .45, Y0 - .08, 0, H, E4, .06)
    slab('dark', -1.2, 1.2, Y0 - .45, Y0 - .08, 2.6, H, E4, .06)
    for a, b in ((X0, -4.98), (-4.62, -1.80), (1.80, 4.62), (4.98, X1)):
        for z0, z1 in ((.10, 1.02), (1.06, 2.38), (2.42, H - .32)):
            n = max(1, round((b - a) / 1.45))
            for i in range(n):
                w = (b - a) / n
                G = inn(a + w * (i + .5), (z0 + z1) / 2) @ move(0, 0, -.075)
                shell(G, cut(w - .03, z1 - z0 - .03, .09), .07, 'liner' if z0 > .5 else 'slate', .014)
    # The west wall is behind the bunks.
    slab('dark', X0 - .4, X0 - .05, Y0 - .3, Y1 + .3, 0, H, E4, .06)
    # The door: a frame, a leaf that goes aside, a lamp over it, a sill where the dust stays.
    for s in (-1, 1):
        prism('ochre', [(0, 0), (.26, 0), (.26, 2.5), (0, 2.72)], -.10, .10, move(s * 1.18, Y0, 0) @ (E4 if s > 0 else spin(math.pi)) @ spin(math.pi / 2, 'X'))
    slab('ochre', -1.40, 1.40, Y0 - .10, Y0 + .10, 2.60, 2.80, E4, .04)
    lightbar(inn(0, 3.02) @ move(0, 0, .02), 1.8, .14, 'green', .02)
    slab('metal', -1.15, 1.15, Y0 - .5, Y0 + .7, .0, .018, E4, .006)
    for i in range(9):
        slab('black', -1.05, 1.05, Y0 - .02 + i * .075, Y0 + .012 + i * .075, .014, .020, E4, 0)
    G = wall((0, Y0 - .22, 1.30), (0, 1, 0))
    shell(G, cut(2.2, 2.5, .25), .12, 'white', .03)
    rim('slate', cut(.62, .46, .10, 0, .55), .05, .10, .17, G)
    prism('pane' if not ROOM else 'inside', cut(.52, .36, .07, 0, .55), .12, .13, G)
    fit.lever(G @ move(.72, -.1, .12), .34)
    K.mark('vacuum', G @ move(-.62, .15, .125), .34)
    if not ROOM:
        slab('dark', X0, X1, Y0 - .2, Y1, H, H + .2, E4, .05)
        for x in (-6.4, -3.2, 0, 3.2, 6.4):      # the ceiling: trays with lines, lamps between them
            for y in (11.2, 15.0, 19.0):
                lightbar(wall((x, y, H - .02), (0, 0, -1), (0, 1, 0)), .26, 1.7, 'warm', .03)
        for x, r, m in ((-2.6, .10, 'steel'), (-2.3, .07, 'hv'), (2.5, .12, 'bronze2'), (2.2, .06, 'rubber'), (5.7, .09, 'steel')):
            tube(m, (x, Y0, H - .22), (x, Y1, H - .22), r, None, 14)
        for y in (10.6, 13.4, 16.2):
            for x in (-2.45, 2.35):
                slab('slate', x - .40, x + .40, y - .04, y + .04, H - .36, H - .06, E4, .015)


def suits():
    """Six hooks by the door, each with a lamp and a hose for its bottles. Two are empty: somebody is in the yard."""
    stage(2)
    slab('slate', -6.0, -1.75, Y0 + .02, Y0 + .16, 2.10, 2.26, E4, .03)
    for i in range(6):
        x = -5.62 + i * .70
        hose('steel', [(x, Y0 + .14, 2.18), (x, Y0 + .30, 2.16), (x, Y0 + .38, 2.24)], .020, None, 10, 6)
        full = i not in (1, 4)
        G = inn(x, 2.42) @ move(0, 0, .02)
        shell(G, cut(.30, .13, .03), .03, 'slate', .008)
        prism('green' if full else 'amber', cut(.13, .025, .006, -.04, 0), .030, .034, G)
        text(str(i + 1), .07, 'white', G @ move(.09, -.003, .032))
        hose('cable', [(x + .26, Y0 + .04, 2.0), (x + .28, Y0 + .14, 1.5), (x + .20, Y0 + .20, 1.25)] if full else [(x + .26, Y0 + .04, 2.0), (x + .27, Y0 + .08, 1.2), (x + .25, Y0 + .07, .62), (x + .16, Y0 + .10, .5)], .018, None, 8, 6)
        if full:
            q = [('ochre', 'slate'), 0, ('white', 'ochre'), ('army', 'white'), 0, ('rust', 'slate')][i]
            K.DETAIL[0] = 1 if ROOM or i < 4 else 2
            stage(0)
            men.person(move(x, Y0 + .40, .30), hips=(0, 0, .93), lean=.05, hands=((.30, .08, .83), (-.30, .08, .83)), points=((0, .15, -1), (0, .15, -1)), feet=((.11, .02, 0), (-.11, .02, 0)), look=(R.uniform(-.2, .2), -.30), curl=(.3, .3), accent=q, seed=20.0 + i)
            K.DETAIL[0] = 2
            stage(2)


NAMES = ('БРАГИН', 'ОРЛОВА', 'КЕЛЛЕР', 'ЛИНЬ', 'САНТОШ', 'НОВАК', 'ВЕГА', 'ХОЛТ', 'ТАМУРА', 'ДИАС', 'МОРН', 'ЭРИКСЕН', 'АБДЕ', 'ЮН')
GONE = (1, 5, 8, 12)                         # below now; 10 is Tim


def tag(G, n, dull=False):
    """A round of brass as wide as a palm, its number cut through."""
    tube('brass', (0, 0, 0), (0, 0, .004), .036, G, 40)
    rim('brass', [(.036 * math.cos(k * math.tau / 24), .036 * math.sin(k * math.tau / 24)) for k in range(24)], .004, .003, .0065, G)
    text(str(n), .034, 'inked', G @ move(0, -.004, .0046))


def board():
    """Seven hooks in two rows. The names are cut on strips of the old crates; under each one a hook."""
    stage(4)
    G = inn(2.95, 1.62) @ move(0, 0, .02)
    shell(G, cut(1.72, 1.16, .10), .05, 'slate', .016)
    K.mark('r_tally', G @ move(0, .49, .055), 1.10)
    for i, name in enumerate(NAMES):
        x, y = .72 - (i % 7) * .24, (.20 if i < 7 else -.10)
        x = -.72 + (i % 7) * .24
        Q = G @ move(x, y, .052)
        prism('bronze2' if i != 10 else 'steel', cut(.205, .046, .008, 0, .075), 0, .005, Q, r=.001)
        text(name, .026 if len(name) < 7 else .022, 'inked', Q @ move(0, .073, .0055))
        hose('steel', [Q @ Vector((0, .030, 0)), Q @ Vector((0, .030, .026)), Q @ Vector((0, .040, .034))], .0032, None, 8, 6)
        if i in GONE or i == 10:
            continue
        tag(Q @ move(R.uniform(-.004, .004), -.012, .010) @ spin(R.gauss(0, .10)) @ spin(-.05, 'X'), i + 1)
    K.display('tally', G @ move(-.34, -.385, .058), .62, 1.6, .014)
    B = G @ move(.42, -.385, .05)                          # the lever that calls below: it lights the lamps of the shaft
    shell(B, cut(.46, .26, .05), .03, 'white', .008)
    K.mark('r_below', B @ move(-.06, .02, .032), .27)
    fit.mushroom(B @ move(.155, .0, .03), .040)
    lightbar(inn(2.95, 2.36) @ move(0, 0, .10) @ spin(.5, 'X'), 1.5, .05, 'warm', .012)
    K.LIGHTS.append(('AREA', move(2.95, Y0 + .55, 2.42) @ spin(-.35, 'X'), 16, (1, .84, .64), .8))
    # What the week has left: seven strokes scratched beside the door, by the hand of someone who had time.
    for i in range(7):
        q = inn(1.55 + .0, 1.42) @ move(-.09 + (i % 5) * .035 + (.02 if i > 4 else 0), -.10 * (i > 4), .004)
        prism('dark', [(-.003, -.03), (.003, -.03), (.005, .03), (-.001, .03)], 0, .0012, q)


def bunks():
    """Four frames of two: eight places for fourteen, one sleeps while another is below."""
    stage(2)
    L = 9.0 / 4
    for i in range(4):
        y = 12.4 + L * i
        for z in (.35, 1.52):
            slab('liner', X0, X0 + 1.25, y + .06, y + L - .06, z - .10, z, E4, .03)
            slab('padding2', X0 + .05, X0 + 1.18, y + .12, y + L - .12, z, z + .13, E4, .05)
            closed = (i, z > 1) in ((0, True), (1, True), (2, False), (3, False))
            if closed:
                for k in range(26):
                    yy = y + .10 + (L - .2) * k / 25
                    tube('teal', (X0 + 1.27 + .022 * math.sin(k * 2.2), yy, z + .02), (X0 + 1.27 + .022 * math.sin(k * 2.2 + .4), yy, z + 1.02), .034, None, 8)
            else:
                slab('quilt', X0 + .10, X0 + 1.14, y + .5, y + L - .16, z + .13, z + .20, E4, .035)
                slab('sheet', X0 + .20, X0 + 1.0, y + .16, y + .48, z + .13, z + .24, E4, .05)
                lightbar(wall((X0 + .04, y + L / 2, z + .82), (1, 0, 0)), .5, .05, 'warm', .01)
        for yy in (y, y + L):
            slab('slate', X0, X0 + 1.32, yy - .05, yy + .05, 0, 2.66, E4, .03)
        slab('slate', X0, X0 + 1.32, y, y + L, 2.58, 2.68, E4, .03)
        for h in (.55, .95, 1.35):
            tube('ochre', (X0 + 1.36, y + .10, h), (X0 + 1.36, y + .46, h), .014, None, 8)


def rest():
    stage(2)              # the place of the one on duty: what the eyes see, where the cage is
    F = move(-3.5, 22.45, 0)
    prism('slate', [(-2.5, 0), (2.5, 0), (2.5, .78), (-2.5, .78)], -.42, .42, F @ spin(math.pi / 2, 'X'))
    slab('board', -2.55, 2.55, -.50, .45, .78, .84, F, .02)
    for i, n in enumerate(('eyes', 'hoist', 'route', 'eyes')):
        G = F @ move(-1.86 + i * 1.24, .30, 1.20) @ wall((0, 0, 0), (0, -1, .25))
        shell(G @ move(0, 0, -.06), cut(1.12, .74, .08), .05, 'slate', .012)
        K.display(n, G, 1.0 if n != 'hoist' else .56, 1.6, .012)
    slab('grey', .8, 4.4, 22.1, 23, 0, 2.1, E4, .04)
    for i in range(4):
        prism('white', cut(.82, 1.9, .06), 0, .03, wall((1.25 + i * .9, 22.1, 1.05), (0, -1, 0)))
    slab('grey', 3.5, 4.4, 13.8, 19.8, 0, 2.1, E4, .04)
    for i in range(7):    # each has his own door, fourteen in two rows
        for z in (.55, 1.55):
            G = wall((3.5, 14.23 + i * .857, z), (-1, 0, 0))
            shell(G, cut(.80, .95, .07), .03, ('white', 'liner', 'army')[(i + int(z)) % 3], .010)
            fit.latch(G @ move(.28, 0, .03), .02)
    stage(3)              # when the road came: a table, a machine with hot food, a bench for repairs
    F = move(-4.3, 11.8, 0)
    prism('white', cut(2.1, 1.25, .22), .72, .77, F)
    tube('slate', (0, 0, 0), (0, 0, .72), .09, F, 16)
    for x, y in ((-.7, -.95), (.65, -.95), (-.6, .95), (.7, .95)):
        prism('ochre', cut(.40, .36, .08), .42, .47, F @ move(x, y, 0))
        tube('slate', (x, y, 0), (x, y, .42), .04, F, 12)
    haul.mug(F @ move(.45, -.28, .77), 'enamel')
    haul.bowl(F @ move(-.30, .25, .77), 'enamel')
    slab('ochre', 4.8, 6.8, 9.05, 9.9, 0, 2.1, E4, .06)
    for z0, z1 in ((.10, .92), (.98, 1.98)):             # its side: a vent, a lid for whoever fills it
        shell(wall((4.80, 9.47, (z0 + z1) / 2), (-1, 0, 0)), cut(.74, z1 - z0, .08), .022, 'ochre', .010)
    fit.grille(wall((4.80, 9.47, .50), (-1, 0, 0)) @ move(0, 0, .024), .50, .44, 7)
    fit.latch(wall((4.80, 9.74, 1.46), (-1, 0, 0)) @ move(0, 0, .026), .02)
    K.mark('heater', wall((4.80, 9.38, 1.72), (-1, 0, 0)) @ move(0, 0, .024), .16)
    G = wall((5.8, 9.92, 1.2), (0, 1, 0))
    prism('inside', cut(1.5, .8, .08, 0, .2), 0, .02, G)
    for i in range(12):
        haul.pouch(G @ move(-.62 + (i % 6) * .25, .02 + .36 * (i // 6), .03), ('white', 'ochre', 'grey', 'army')[i % 4])
    prism('black', cut(.9, .22, .04, 0, -.55), 0, .03, G)
    slab('board', 7.1, 8, 12.6, 19.6, .86, .93, E4, .02)
    for y in (12.8, 16.1, 19.4):
        slab('slate', 7.15, 7.95, y - .05, y + .05, 0, .86, E4, .02)
    slab('slate', 7.90, 8.0, 12.6, 19.6, .93, 2.3, E4, .03)
    for i in range(9):    # teeth of the crusher that wait for «Горн», a drill taken apart
        prism('steel', [(0, 0), (.16, .16), (0, .32)], -.08, .08, move(7.45, 13.1 + i * .22, .93) @ spin(R.uniform(0, 6)))
    tube('ochre', (7.5, 16.4, 1.06), (7.5, 18.2, 1.06), .10, None, 20)
    tube('steel', (7.5, 18.2, 1.06), (7.5, 19.2, 1.06), .035, None, 14)
    stage(1)              # the first scales and a hand drill, on the pillar: they are older than the house
    tube('hull', (2.5, 11.8, 0), (2.5, 11.8, H if not ROOM else 3.2), .30, None, 40)
    for z in (.3, 1.1, 1.9, 2.7):
        tube('bronze', (2.5, 11.8, z), (2.5, 11.8, z + .10), .34, None, 40)
    G = wall((2.18, 11.8, 1.5), (-1, 0, 0))
    tube('rust', (0, -.45, .09), (0, .25, .09), .055, G, 20)
    tube('steel', (0, .25, .09), (0, .72, .09), .018, G, 12)
    hose('dark', [G @ Vector((-.14, -.40, .10)), G @ Vector((0, -.46, .16)), G @ Vector((.14, -.40, .10))], .018, None, 10, 6)
    stage(4)              # what the siege has brought: crates before the window, a bed for the wounded, plates to close the door
    for x0, y0, w, d, h, m in ((-3.2, 15.15, 1.25, 1.25, 1.2, 'white'), (-1.9, 15.15, 1.25, 1.25, 1.2, 'slate'), (-.62, 15.15, 1.22, 1.25, 1.2, 'ochre'), (5.6, 21.0, 1.15, 1.9, 1.2, 'grey'), (6.8, 21.0, 1.15, 1.9, 2.4, 'white')):
        G_['crate'](move(x0 + w / 2, y0 + d / 2, 0), w, d, h, m)
    slab('dark', .8, 2.9, 17.6, 18.5, .45, .55, E4, .03)
    slab('sheet', .84, 2.86, 17.64, 18.46, .55, .66, E4, .04)
    for x in (.95, 2.75):
        for y in (17.7, 18.4):
            tube('steel', (x, y, 0), (x, y, .45), .025, None, 10)
    K.mark('aid', wall((3.47, 18.05, 2.35), (-1, 0, 0)), .40)
    for i in range(2):
        slab('rust', -7.6 + i * 1.0, -6.7 + i * 1.0, 9.15, 9.24, .05, 2.2, E4, .03) if i == 0 else None


def tim():
    """He hangs up a tag that was four days in his pocket."""
    stage(0)
    F = move(3.38, Y0 + .62, 0) @ spin(math.pi - .62)
    G = inn(2.95, 1.62) @ move(.0, -.10, .07)           # the hook of number eleven: the fourth in the lower row
    h = F.inverted() @ (G @ Vector((.004, -.012, .030)))
    d = (F.inverted() @ (G @ Vector((.10, .03, -.16)))) - (F.inverted() @ G.translation)       # the way the fingers go: to the wall and a little aside
    d = d.normalized()
    w = h - d * .150
    men.soft(F, hips=(0, 0, .965), lean=.07, twist=-.16, hands=(tuple(w), (-.27, .12, .87)), points=(tuple(d), (.10, .55, -.83)), backs=(Vector((.35, -.2, .92)), Vector((-1, .1, .2))), feet=((.14, .04, 0), (-.13, -.12, 0)), toes=(-.16, .22),
             knees=((.10, 1, 0), (-.12, 1, 0)), look=(-.16, -.16), elbows=((.70, -.2, -.85), (-1, -.4, .0)), curl=((.50, .58, .80, .95), (.30, .34, .40, .44)), thumb=((-.62, .10), (-.4, .2)), seat=0.0, seed=6.1, cap='curtain', beard=False, cloth='fabric2', vest='quilt')
    tag(G @ move(.0, -.012, .020) @ spin(.10), 11)


shell_of_room()
suits()
board()
if ROOM or VIEW == 'tally':
    bunks()
    rest()
stage(0)
if ROOM:
    men.soft(move(-3.2, 21.35, 0), hips=(0, 0, .56), lean=.16, hands=((.22, .52, .88), (-.20, .52, .88)), points=((-.1, 1, 0), (.1, 1, 0)), feet=((.14, .30, 0), (-.14, .22, 0)), curl=(.4, .4), seed=3.0, look=(.2, .05))
    prism('slate', cut(.5, .5, .1), .40, .46, move(-3.2, 21.33, 0))
    tube('slate', (-3.2, 21.33, 0), (-3.2, 21.33, .4), .05, None, 12)
    K.DETAIL[0] = 1
tim()
K.pour()
K.settle()
for kind, F_, power, colour, size in K.LIGHTS:
    G_['lamp'](kind, F_, power * (0 if ROOM else 1), colour, size=size)
sc = bpy.context.scene
if ROOM:
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle = 4.0, .05
    so = bpy.data.objects.new('sun', sun)
    so.matrix_world = Vector((.75, .55, 1.25)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(so)
else:
    for x, y, p in ((-6.4, 11.2, 60), (-3.2, 11.2, 60), (0, 11.2, 50), (3.2, 11.2, 40), (6.4, 11.2, 50), (-3.2, 15, 60), (0, 15, 60), (3.2, 15, 50), (0, 19, 60), (-5, 19, 50)):
        G_['lamp']('AREA', move(x, y, H - .10), p, (1, .86, .68), size=1.1)
    G_['lamp']('AREA', wall((0, Y0 + .4, 2.9), (0, .8, -.6)), 14, (.45, 1, .70), size=.9)
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.55, .66, .85, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', .55 if ROOM else .02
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
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = (48 if FAST else 220), True, 6
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.render.resolution_percentage = 60 if FAST else 100
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 90
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
eye, look, fov, ex = {'room': ((22, 42, 25), (.1, 15.2, .9), 30, .2), 'tally': ((1.55, 10.80, 1.62), (2.98, 9.35, 1.545), 65, .65)}[VIEW]
cam.angle, cam.clip_start, cam.clip_end = math.radians(fov), .03, 1000
co.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
if ROOM:
    cam.type, cam.ortho_scale = 'ORTHO', 31
    tint = {1: (.30, .055, .045), 2: (.17, .25, .12), 3: (.05, .20, .42), 4: (.70, .30, .02)}
    for st, c in tint.items():
        m = bpy.data.materials.new('st%d' % st)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
        for o in K.TAKEN.get(st, ()):
            if o.data.materials[0].name.startswith(('inside', 'warm', 'cold', 'amber', 'cyan', 'green', 'brass', 'black')):
                continue
            o.data.materials.clear()
            o.data.materials.append(m)
sc.view_settings.exposure = ex
sc.render.filepath = os.path.join(OUT, 'rudny-%s.jpg' % VIEW)
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
marks = {'board': (2.95, 9.05, 2.15), 'suits': (-3.5, 9.4, 2.3), 'door': (0, 9.0, 2.6), 'bunks': (-6.7, 17, 2.66), 'desk': (-3.5, 22.2, 1.5), 'lockers': (3.95, 17, 2.1), 'table': (-4.3, 11.8, .8), 'food': (5.8, 9.5, 2.1), 'bench': (7.5, 16, .95), 'pillar': (2.5, 11.8, 2.6), 'crates': (-1.3, 15.8, 1.2), 'cot': (1.8, 18.05, .66), 'plate': (-7.1, 9.25, 1.8)}
json.dump({k: [round(v, 4) for v in world_to_camera_view(sc, co, Vector(p))[:2]] for k, p in marks.items()}, open(os.path.join(OUT, 'marks-rudny-%s.json' % VIEW), 'w'))
bpy.ops.render.render(write_still=True)
print('SHOT', VIEW, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
