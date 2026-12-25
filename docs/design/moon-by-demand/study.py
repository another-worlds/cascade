"""One thing alone on a grey floor, lit, and the same thing as a black shape: what a form says before its details.

    blender -b --factory-startup -P study.py -- OUT_DIR TRUCK_DIR WHAT [--fast]

WHAT: people, head, car, wreck, ship, tower.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts as K  # noqa: E402
import people as men  # noqa: E402
from parts import move, spin  # noqa: E402

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, WHAT, FAST = ARG[0], ARG[2], '--fast' in ARG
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
if WHAT == 'tower':
    import far
    far.tower(Matrix.Identity(4))
    eye, look, fov = (-260, -420, 40), (0, 0, 130), 40
K.pour()
for kind, F, power, colour, size in K.LIGHTS:
    q = bpy.data.lights.new('l', kind)
    q.energy, q.color = power, colour
    if kind == 'AREA':
        q.size = size
    else:
        q.shadow_soft_size = size
    o = bpy.data.objects.new('l', q)
    o.matrix_world = F
    o.visible_camera = False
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
c.angle, c.clip_start, c.clip_end = math.radians(fov), .05, 9000
o = bpy.data.objects.new('c', c)
o.matrix_world = move(*eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(o)
sc.camera = o
sc.render.filepath = os.path.join(OUT, 'study-%s.jpg' % WHAT)
bpy.ops.render.render(write_still=True)
# The black shape: the same camera, nothing but the outline.
black = bpy.data.materials.new('black shape')
black.use_nodes = True
b = black.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0, 0, 0, 1)
b.inputs['Specular IOR Level'].default_value = 0
for q in bpy.data.objects:
    if q.type == 'LIGHT' or q.name == 'floor':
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
