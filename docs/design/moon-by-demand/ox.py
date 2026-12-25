"""The «Вол» of the game, taken as it is: its drawing is the work of another session. Here are only our marks laid over it and the places
of its machines from the game's data (mvp-nodes.json: x to the right, y up, z back; here y ahead and z up).

F: the middle of the truck, y ahead.
"""
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

import fittings as fit
import parts as K
from parts import cut, hexa, move, prism, spin

# machine: code, its place in the game's data, the turn of its face, its scale there
NODES = {'battery': ('Б-11', (.97, 1.522, -1.3), -90, 1.25), 'cooler': ('О-21', (-.8945, 1.519, -1.3), 90, 1.25), 'motor': ('М-31', (-.9216, .85, -1.268), 90, .95), 'brain': ('В-51', (-.62, 1.078, 4.12), 180, 1.0), 'steer': ('Р-61', (0, .9, -4.455), 0, 1.05)}
WHEELS = ((-1.18, -3.1), (1.18, -3.1), (-1.18, 1.0), (1.18, 1.0), (-1.18, 2.6), (1.18, 2.6))
R_WHEEL = .62


def place(p, yaw=0):
    """A face of the game's data as a frame: x to the right hand of who looks at it, y up, z out of it."""
    a = math.radians(yaw)
    n = Vector((-math.sin(a), math.cos(a), 0))
    u = Vector((0, 0, 1)).cross(n)
    return Matrix(((u.x, 0, n.x, p[0]), (u.y, 0, n.y, -p[2]), (0, 1, 0, p[1]), (0, 0, 0, 1)))


def body(folder, F):
    d = np.load(os.path.join(folder, 'truck.npz'))
    surf = json.load(open(os.path.join(folder, 'surfaces.json')))
    live = dict(paint='#e0ddd5', paint2='#3b444c', accent='#f2b52a', rim='#c6cace', inkAccent='#f2b52a')
    me = bpy.data.meshes.new('truck')
    me.from_pydata([(float(x), float(-z), float(y)) for x, y, z in d['pos']], [], d['idx'].tolist())
    used, slot = {}, []
    for k in d['surf'][d['idx'][:, 0]]:
        k = int(k)
        if k not in used:
            n, c, r, mt = surf[k]
            m = bpy.data.materials.new('v_' + n)
            m.use_nodes = True
            b = m.node_tree.nodes['Principled BSDF']
            b.inputs['Base Color'].default_value = (*hexa(live.get(n, c)), 1)
            b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = r, mt
            used[k] = len(used)
            me.materials.append(m)
        slot.append(used[k])
    me.polygons.foreach_set('material_index', slot)
    o = bpy.data.objects.new('truck', me)
    o.matrix_world = F
    bpy.context.collection.objects.link(o)
    return o


def marks(F, detail=True):
    """The covers of the machines in their bays, then what is written on the skin: each mark is laid where a ray meets the body."""
    import train as T
    from mathutils.bvhtree import BVHTree
    me = bpy.data.meshes['truck']
    tree = BVHTree.FromPolygons([v.co[:] for v in me.vertices], [p.vertices[:] for p in me.polygons])

    def stick(name, at, way, w, turn=0.0, flat=True):
        p, n, _, _ = tree.ray_cast(Vector(at), Vector(way).normalized())
        if p is None:
            print('no body under', name, at)
            return
        n = n if n.dot(Vector(way)) < 0 else -n
        if flat:
            n = -Vector(way).normalized() if n.dot(-Vector(way).normalized()) > .97 else n
        v = Vector((0, 0, 1)) if abs(n.z) < .9 else Vector((0, 1, 0))
        v = (v - n * v.dot(n)).normalized()
        u = v.cross(n)
        G = Matrix(((u.x, v.x, n.x, p.x), (u.y, v.y, n.y, p.y), (u.z, v.z, n.z, p.z), (0, 0, 0, 1)))
        K.mark(name, F @ G @ move(0, 0, .003) @ spin(turn), w)
    K.STAGE[0] = 0
    for key, w, h, dz, word, kind, m in (('battery', .60, .53, -.045, 'БАТАРЕЯ', 'vent', 'white'), ('cooler', .60, .62, -.09, 'ВОЗДУХ', 'vent', 'slate'), ('motor', .62, .31, .0, 'ТЯГА', 'lid', 'slate'), ('brain', .42, .26, .0, 'БОРТОВОЙ БЛОК', 'lid', 'slate')):
        code, p, yaw, s = NODES[key]
        T.bay(F @ place(p, yaw) @ move(-.03 if key == 'motor' else 0, dz, -.050), w, h, m, word, kind)
    for x, y in WHEELS:       # the caps of the motors in the wheels, the white hairs over the bolts
        s = 1 if x > 0 else -1
        G = F @ move(x + s * .055, -y, R_WHEEL) @ T.wall((0, 0, 0), (s, 0, 0))
        K.shell(G, [(.17 * math.cos(i * math.pi / 3), .17 * math.sin(i * math.pi / 3)) for i in range(6)], .050, 'slate', .012)
        K.tube('dark', (0, 0, .04), (0, 0, .066), .070, G, 6)
        K.mark('wheel', G @ move(0, -.105, .050), .085)
        for i in range(10):
            a = (i + .5) * math.tau / 10
            K.box('lane', (.055, .006, .002), G @ move(.215 * math.cos(a), .215 * math.sin(a), .040) @ spin(a), 0)
    K.tube('steel', (-.55, 4.30, .88), (.55, 4.30, .88), .040, F, 12)
    K.tube('slate', (-.24, 4.30, .88), (.24, 4.30, .88), .075, F, 12)
    for s in (-1, 1):
        far_, way = 4 * s, (-s, 0, 0)
        stick('ox_number', (far_, 3.05, 1.785), way, .60)
        stick('ox_load', (far_, -.62, 1.435), way, .28)
        stick('ox_side', (far_, -2.42, 1.435), way, .27)
        stick('hot', (far_, 1.30, 1.955), way, .20)
        stick('volt' if s > 0 else 'hot', (far_, 1.30 + .0, 1.18 if s > 0 else 1.10), way, .24 if s > 0 else .20)
    stick('ox_height', (.55, 9, 1.86), (0, -1, 0), .30)
    stick('ox_cut', (0, -9, 2.74), (0, 1, 0), .40)
    stick('ox_number', (-.0, -9, 1.40), (0, 1, 0), .56)
    for x in (-.80, .80):
        stick('tape_red', (x, -9, 1.27), (0, 1, 0), .62)
