"""One thing alone on a grey floor, lit, and the same thing as a black shape: what a form says before its details.

    blender -b --factory-startup -P study.py -- OUT_DIR TRUCK_DIR WHAT [--fast]

WHAT: people, head, car, wreck, ship, port, long (the long head), room (its room, nothing outside), soft (a driver out of his suit),
cut (the long head opened from the right, coloured by the stage in which each part was made), ox, ox-left (the «Вол» of the game with our marks on it).
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body  # noqa: E402
import parts as K  # noqa: E402
import people as men  # noqa: E402
from parts import move, spin  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, WHAT, FAST = ARG[0], ARG[2], '--fast' in ARG
K.INK[0] = os.path.join(ARG[1], 'ink') if os.path.exists(os.path.join(ARG[1], 'ink')) else ''
body.FILE[0] = os.path.join(ARG[1], 'body.npz') if os.path.exists(os.path.join(ARG[1], 'body.npz')) else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
eye, look, fov, floor = (0, -6, 2), (0, 0, 1), 40, True
if WHAT == 'people':
    men.counting(move(-1.6, 0, 0) @ spin(math.pi - .55))
    men.on_watch(move(-.35, .1, 0) @ spin(math.pi + .25))
    men.at_plug(move(.95, 0, 0) @ spin(-.55))
    men.lifting(move(2.2, .1, 0) @ spin(math.pi + .7))
    eye, look, fov = (.2, -5.6, 1.45), (.2, 0, .98), 42
if WHAT in ('head', 'car'):
    import train as ore
    if WHAT == 'head':
        ore.tractor(move(0, 0, 0))
        eye, look, fov = (7.2, 10.4, 2.0), (0, .5, 1.9), 42
    else:
        ore.car(move(0, 3.45, 0), 2)
        ore.car(move(0, -3.45, 0), 4, 'other', True, False)
        eye, look, fov = (11.5, 7.0, 2.3), (0, -.2, 1.7), 50
if WHAT == 'wreck':
    import wreck
    wreck.stern(move(0, 0, 1.6))
    wreck.blade(move(1.2, 2.0, 2.7))
    eye, look, fov = (-8.6, 9.4, 2.2), (-.2, 3.0, 2.0), 46
if WHAT == 'ship':
    import far
    far.glows()
    far.ship(Matrix.Identity(4))
    eye, look, fov, floor = (-900, -900, -230), (0, 0, 0), 46, False
if WHAT == 'port':
    import far
    far.glows()
    far.port(Matrix.Identity(4))
    eye, look, fov, floor = (300, -6200, 160), (150, 0, 420), 36, False
if WHAT == 'long':
    import haul
    haul.head(Matrix.Identity(4))
    men.climbing(move(1.62, haul.DOOR, .28) @ spin(math.pi / 2))
    eye, look, fov = (9.6, 11.2, 2.0), (0, 1.6, 1.95), 44
if WHAT == 'room':
    import haul
    haul.head(Matrix.Identity(4))
    eye, look, fov = (-.62, .36, 2.52), (.16, 2.6, 2.02), 80
if WHAT == 'cut':
    import haul
    haul.head(Matrix.Identity(4), ('right', 'top'))
    eye, look = (22, 15.5, 21), (.15, 1.72, 1.72)
if WHAT in ('ox', 'ox-left'):
    import ox
    ox.body(ARG[1], Matrix.Identity(4))
    ox.marks(Matrix.Identity(4))
    eye, look, fov = ((9.0, -8.2, 2.6), (0, -.3, 1.45), 46) if WHAT == 'ox' else ((-9.0, 8.6, 2.4), (0, .5, 1.45), 46)
if WHAT == 'soft':
    import haul
    men.at_table(move(-.8, 0, 0) @ spin(math.pi - .5), .755)
    men.sitting(move(.9, 0, 0) @ spin(.5), seed=2.3)
    eye, look, fov = (.0, -3.0, 1.35), (0, 0, .85), 40
K.pour()
K.settle()
if WHAT == 'cut':
    tint = {2: (.17, .25, .12), 3: (.05, .20, .42), 4: (.70, .30, .02)}
    for st, c in tint.items():
        m = bpy.data.materials.new('st%d' % st)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
        for q in K.TAKEN.get(st, ()):
            if q.data.materials[0].name != 'pane':
                q.data.materials.clear()
                q.data.materials.append(m)
for kind, F, power, colour, size in K.LIGHTS:
    q = bpy.data.lights.new('l', kind)
    q.energy, q.color = power, colour
    if kind == 'AREA':
        q.size = size
    else:
        q.shadow_soft_size = size
    o = bpy.data.objects.new('l', q)
    o.matrix_world = F
    o.visible_camera = o.visible_glossy = False
    bpy.context.collection.objects.link(o)
sc = bpy.context.scene
w = sc.world = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .60, .66, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = .35
if floor:
    s = 2000
    me = bpy.data.meshes.new('floor')
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new('floor')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.16, .16, .165, 1)
    me.materials.append(m)
    bpy.context.collection.objects.link(bpy.data.objects.new('floor', me))
d = (Vector(eye) - Vector(look)).normalized()
side = Vector((-d.y, d.x, 0))
for v, e in (((d + side * 1.1 + Vector((0, 0, .8))), 4.2), ((-d + side * -.9 + Vector((0, 0, .5))), 2.4)):
    q = bpy.data.lights.new('sun', 'SUN')
    q.energy, q.angle = e, .02
    o = bpy.data.objects.new('sun', q)
    o.matrix_world = v.to_track_quat('Z', 'Y').to_matrix().to_4x4()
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
sc.cycles.samples, sc.cycles.use_denoising = (40 if FAST else 200), True
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = .3
sc.render.image_settings.file_format = 'JPEG'
c = bpy.data.cameras.new('c')
c.angle, c.clip_start, c.clip_end = math.radians(fov), .05, 90000
o = bpy.data.objects.new('c', c)
o.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(o)
sc.camera = o
if WHAT == 'cut':
    import json
    from bpy_extras.object_utils import world_to_camera_view
    c.type, c.ortho_scale = 'ORTHO', 13.4
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .66, .72, 1)
    marks = {'cab': (.52, 5.05, 2.0), 'lock': (.55, 4.0, 2.2), 'wash': (.86, 2.90, 1.83), 'galley': (-.95, 2.55, 2.04), 'plant': (-1.02, 1.95, 2.25), 'table': (.95, 1.62, 1.97), 'seals': (.30, 2.44, 1.9),
             'bed': (.30, .55, 2.12), 'curtain': (.86, 1.13, 2.5), 'hatch': (0, 1.02, 1.53), 'tanks': (1.16, .75, 1.24), 'ladder': (1.42, 4.06, .55), 'air': (-.90, 1.40, 2.45), 'bays': (1.08, -1.7, 2.0), 'grate': (-.32, 3.3, 1.2)}
    json.dump({k: [round(v, 4) for v in world_to_camera_view(sc, o, Vector(p))[:2]] for k, p in marks.items()}, open(os.path.join(OUT, 'marks-cut.json'), 'w'))
sc.render.filepath = os.path.join(OUT, 'study-%s.jpg' % WHAT)
bpy.ops.render.render(write_still=True)
if WHAT == 'cut':
    print('SHOT cut')
    sys.exit(0)
# The black shape: the same camera, nothing but the outline.
black = bpy.data.materials.new('black shape')
black.use_nodes = True
b = black.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0, 0, 0, 1)
b.inputs['Specular IOR Level'].default_value = 0
for q in bpy.data.objects:
    if q.type == 'LIGHT' or q.name == 'floor':
        q.hide_render = True
    elif q.name.startswith('ink'):
        q.hide_render = True
    elif q.type in ('MESH', 'FONT'):
        q.data.materials.clear()
        q.data.materials.append(black)
w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1
sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = 'Standard', 'None', 0
sc.cycles.samples = 16
sc.render.resolution_percentage = 50
sc.render.filepath = os.path.join(OUT, 'shape-%s.jpg' % WHAT)
bpy.ops.render.render(write_still=True)
print('SHOT', WHAT)
