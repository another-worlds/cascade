"""The armoury of the post «Кордон»: number 07 has come back hot. Sergeant major Brok has taken its barrel off and waits until a hand may touch it.

    blender -b --factory-startup -P arms_rack.py -- OUT_DIR TRUCK_DIR rack [--fast]
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import arms as A  # noqa: E402
import body  # noqa: E402
import haul  # noqa: E402
import parts as K  # noqa: E402
import people as men  # noqa: E402
import soft as S  # noqa: E402
from parts import box, cut, hose, lightbar, mark, move, prism, rim, shell, slab, spin, tube  # noqa: E402

OUT, FOLDER, FAST = A.OUT, A.FOLDER, A.FAST
bpy.ops.wm.read_factory_settings(use_empty=True)
K.INK[0], body.FILE[0], K.DETAIL[0] = os.path.join(FOLDER, 'ink'), os.path.join(FOLDER, 'body.npz'), 2
E4 = Matrix.Identity(4)
R = random.Random(5)
wall = lambda o, n, v=(0, 0, 1): men.look_at(Vector(o), Vector(n).normalized(), Vector(v))
K.SURF.update({'mat': ('#2f4a42', .85, 0, 0, 0), 'cap_': ('#4c5a3c', .97, 0, 0, 0), 'shirt': ('#5b5f58', .92, 0, 0, 0), 'vest_a': ('#4a5540', .85, 0, 0, 0), 'wood': ('#6f5d49', .62, 0, 0, 0), 'floor_': ('#3c4043', .55, 0, 0, 0), 'cast': ('#5b5c5d', .88, 0, 0, 0), 'grate': ('#3b4146', .6, .4, 0, 0)})
K.CLOTH.update({'cap_', 'shirt', 'vest_a'})
YB, ZB = .55, .92                          # the back edge of the bench and its height


def room():
    """A cell of the army standard: ribs, a rail of light under the roof, cables in one tray."""
    slab('floor_', -4, 4, -4, 2.0, -.05, 0, E4, .01)
    for i in range(26):
        x = -3.9 + i * .31
        slab('army', x - .055, x + .055, 1.72, 1.86, 0, 2.62, E4, .018)
        slab('army2', x + .062, x + .248, 1.80, 1.86, 0, 2.62, E4, .010)
    slab('army2', -4, 4, 1.70, 1.88, 0, .12, E4, .015)
    slab('army2', -4, 4, 1.66, 1.88, 2.50, 2.66, E4, .02)
    slab('army2', -4, 4, -4, 1.9, 2.66, 2.72, E4, .01)
    lightbar(E4 @ move(0, 1.55, 2.52) @ spin(math.pi, 'X'), 2.6, .10, 'cold', .015)
    for x in (-3.0, 3.0):
        lightbar(E4 @ move(x, .2, 2.62) @ spin(math.pi, 'X'), 1.2, .14, 'cold', .015)
    for i, (m, r) in enumerate((('cable', .011), ('steel', .014), ('dark', .009))):
        tube(m, (-4, 1.64, 2.40 - i * .034), (4, 1.64, 2.40 - i * .034), r, None, 20)
    for x in (-2.8, -1.4, 0, 1.4, 2.8):
        slab('dark', x - .012, x + .012, 1.60, 1.72, 2.30, 2.43, E4, .004)


def rack():
    """Six places, each with its number; what is not here is seen at once."""
    x0 = -.96
    for z, y in ((.98, 1.60), (1.62, 1.60)):
        slab('slate', x0 - .16, x0 + 5 * .235 + .16, y - .012, y + .050, z - .028, z + .028, E4, .008)
    slab('slate', x0 - .16, x0 + 5 * .235 + .16, 1.50, 1.70, .72, .75, E4, .008)
    slab('light2', x0 - .16, x0 + 5 * .235 + .16, 1.560, 1.590, 1.755, 1.845, E4, .008)
    for i, n in enumerate(('05', '06', '07', '08', '09', '10')):
        x = x0 + i * .235
        G = wall((x, 1.5595, 1.80), (0, -1, 0))
        slab('board', -.085, .085, -.030, .030, .0, .004, G, .003)
        mark('a_number' if n == '07' else 'a_number_' + n, G @ move(0, 0, .0042), .110)
        tube('amber' if n == '07' else 'dark', (.098, 0, .0), (.098, 0, .006), .009, G, 28)
        for z in (.98, 1.62):                    # rubber jaws
            for s in (-1, 1):
                slab('rubber', x + s * .030 - .010, x + s * .030 + .010, 1.515, 1.595, z - .020, z + .020, E4, .005)
        if n == '07':
            continue
        F = move(x, 1.500, 1.255) @ Matrix(((0, 0, -1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))        # the muzzle up
        A.rifle(F, body={'number': n}, magazine={'left': 40}, safety={'at': 0}, stock={'out': 0.0})


def bench():
    """Planks on army crates, a mat, two blocks with a notch; every tool has its own place on the board."""
    slab('wood', -1.55, 1.55, -.32, YB, ZB - .055, ZB, E4, .012)
    for x in (-1.25, 1.25):
        slab('army', x - .26, x + .26, -.22, YB - .06, 0, ZB - .056, E4, .03)
        for z in (.16, .70):
            slab('dark', x - .22, x + .22, -.228, -.218, z - .025, z + .025, E4, .005)
        slab('steel', x - .035, x + .035, -.236, -.216, .38, .50, E4, .008)
    slab('mat', -.86, .74, -.27, .36, ZB, ZB + .006, E4, .004)
    slab('steel', -1.55, 1.55, -.332, -.318, ZB - .050, ZB - .004, E4, .003)
    # the body in its blocks, right side to us; the ring is turned, the barrel lies apart
    keep = dict(A.PARTS)
    for k in ('barrel', 'magazine'):
        A.PARTS.pop(k)
    A.rifle(move(-.22, .06, ZB + .245), safety={'at': 0}, bolt={})
    for k in ('body', 'bolt', 'ring', 'safety', 'trigger', 'stock', 'sight', 'magazine'):
        A.PARTS.pop(k, None)
    A.PARTS['barrel'] = keep['barrel']
    A.rifle(move(.10, -.06, ZB + .128), barrel={'hot': True})
    A.PARTS.clear()
    A.PARTS['magazine'] = keep['magazine']
    A.rifle(move(-.60, -.10, ZB + .208), magazine={'left': 0})
    A.PARTS.clear()
    A.PARTS.update(keep)
    for x in (-.50, -.29):                       # blocks that hold the body by its lower frame
        prism('wood', [(-.055, 0), (.055, 0), (.050, .176), (.026, .200), (-.026, .200), (-.050, .176)], x - .016, x + .016, Matrix(((0, 0, 1, 0), (1, 0, 0, .06), (0, 1, 0, ZB + .006), (0, 0, 0, 1))), r=.005) if x < -.4 else None
    prism('wood', [(-.055, 0), (.055, 0), (.050, .178), (.024, .186), (-.024, .186), (-.050, .178)], -.262, -.236, Matrix(((0, 0, 1, 0), (1, 0, 0, .06), (0, 1, 0, ZB + .006), (0, 0, 0, 1))), r=.005)
    for x in (.19, .34):                         # the hot barrel lies on two stones of slag, not on the mat
        slab('cast', x - .022, x + .022, -.115, -.005, ZB + .006, ZB + .062, E4, .006)
    # a tray with rounds, a brush, oil, a rag, a mug, the lamp
    T = move(-.98, .02, ZB) @ spin(.12)
    slab('gun', -.13, .13, -.085, .085, 0, .006, T, .003)
    rim('gun', cut(.26, .17, .010), .006, 0, .026, T, .010)
    for i in range(17):
        A.round_(T @ move(-.090 + (i % 3) * .062, -.062 + (i // 3) * .024 + R.uniform(-.002, .002), .0118) @ spin(R.uniform(-.05, .05)))
    tube('grab', (-.74, .28, ZB + .006), (-.74, .28, ZB + .120), .030, None, 40)
    tube('grab', (-.74, .28, ZB + .120), (-.74, .28, ZB + .145), .030, None, 40, .010)
    tube('dark', (-.74, .28, ZB + .145), (-.74, .28, ZB + .190), .007, None, 20, .003)
    B = move(.62, .16, ZB + .012) @ spin(.5)
    tube('wood', (-.10, 0, .006), (.03, 0, .006), .0085, B, 24)
    tube('steel', (.03, 0, .006), (.19, 0, .006), .0022, B, 12)
    for i in range(60):
        a, x = R.uniform(0, 6.28), .12 + .07 * i / 60
        tube('brass', (x, 0, .006), (x, .0085 * math.cos(a), .006 + .0085 * math.sin(a)), .0005, B, 5)
    haul.mug(move(1.02, .12, ZB) @ spin(2.2), 'enamel')
    haul.steam(move(1.02, .12, ZB + .10))
    K.display('cool', wall((.92, .40, ZB + .125), (-.28, -1, .22)), .26, 1.4)
    slab('dark', .90, .94, .40, .46, ZB, ZB + .10, E4, .006)
    # the rag, folded
    S.pad(move(.44, .26, ZB + .008) @ spin(.3), .20, .15, .014, 'cloth', .03, round_=.012, puff=.02)
    # an arm with a lamp over the work
    P = [(-1.30, .46, ZB), (-1.30, .46, ZB + .36), (-.86, .30, ZB + .82), (-.40, .10, ZB + .74)]
    tube('slate', P[0], (P[0][0], P[0][1], ZB + .03), .055, None, 40)
    for a, b in zip(P, P[1:]):
        tube('ochre', a, b, .011, None, 20)
        tube('slate', (b[0], b[1] - .018, b[2]), (b[0], b[1] + .018, b[2]), .020, None, 28)
    L = Matrix.Translation(P[-1]) @ spin(.15, 'Y')
    tube('ochre', (0, 0, -.03), (0, 0, .03), .085, L, 48, .035)
    tube('warm', (0, 0, -.034), (0, 0, -.030), .076, L, 48)
    K.LIGHTS.append(('AREA', L @ move(0, 0, -.045), 44, (1, .86, .66), .14))
    # boxes of rounds under the hand
    for i, (x, y, a) in enumerate(((1.24, .30, .1), (1.30, -.02, -.15))):
        C = move(x, y, ZB) @ spin(a)
        slab('army', -.12, .12, -.08, .08, 0, .13, C, .008)
        slab('army2', -.124, .124, -.084, .084, .105, .125, C, .006)
        slab('steel', -.020, .020, -.090, -.080, .080, .120, C, .003)
        mark('a_calibre', C @ wall((0, -.0805, .055), (0, -1, 0)), .100)


def brok():
    """He leans on his bench. The strip on the barrel still burns."""
    F = move(.02, 1.02, 0) @ spin(math.pi)
    men.soft(F, hips=(0, 0, .93), lean=.34, twist=.05, hands=((.40, .50, ZB + .062), (-.44, .47, ZB + .062)), points=((-.10, .95, -.12), (.15, .95, -.12)), backs=(Vector((0, 0, 1)), Vector((0, 0, 1))), feet=((.16, .02, 0), (-.15, -.14, 0)), toes=(-.15, .20),
             look=(-.16, -.34), elbows=((1, -.5, -.2), (-1, -.5, -.2)), knees=((.1, 1, 0), (-.1, 1, 0)), curl=(.22, .24), seed=7.7, cloth='shirt')
    for (m, st) in list(K.HEAP):
        if m == 'knit':
            K.HEAP[('cap_', st)] = K.HEAP.pop((m, st))
        if m == 'vest':
            K.HEAP[('vest_a', st)] = K.HEAP.pop((m, st))


room()
K.pour()
rack()
bench()
K.pour()
brok()
K.pour()
sc = bpy.context.scene


def lamp(o, at, e, c, size):
    d = bpy.data.lights.new('l', 'AREA')
    d.energy, d.color, d.size = e, c, size
    q = bpy.data.objects.new('l', d)
    q.matrix_world = Matrix.Translation(o) @ (Vector(at) - Vector(o)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    q.visible_camera = False
    bpy.context.collection.objects.link(q)


for kind, F, e, c, size in K.LIGHTS:
    d = bpy.data.lights.new('l', 'AREA')
    d.energy, d.color, d.size = e, c, size
    q = bpy.data.objects.new('l', d)
    q.matrix_world = F
    q.visible_camera = False
    bpy.context.collection.objects.link(q)
lamp((0, 1.35, 2.50), (0, 1.5, 1.2), 15, (.80, .90, 1), 1.8)
lamp((-3.0, .2, 2.55), (-2.4, .8, .8), 12, (.80, .90, 1), 1.0)
lamp((3.0, .2, 2.55), (2.2, .8, .8), 12, (.80, .90, 1), 1.0)
lamp((1.8, -1.9, 2.1), (.1, .2, 1.0), 9, (1, .90, .78), 1.2)
lamp((-1.6, -1.6, 1.3), (-.1, .1, 1.0), 4, (.85, .92, 1), .8)
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .6, .75, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = .10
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
sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1080, 60 if FAST else 100
sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', .35
sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 92
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
bpy.context.collection.objects.link(co)
sc.camera = co
eye, look = (-.44, -1.30, 1.56), (-.04, .42, 1.235)
cam.angle, cam.clip_start = math.radians(66), .02
co.matrix_world = Matrix.Translation(eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
sc.render.filepath = os.path.join(OUT, 'arms_rack-rack.jpg')
bpy.ops.render.render(write_still=True)
print('SHOT', sc.render.filepath, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
