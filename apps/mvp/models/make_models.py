"""The showcase's hard-surface models, built by script in Blender (stage 5).

    blender --background --factory-startup --python apps/mvp/models/make_models.py -- apps/mvp/models

Writes carbine.glb, gunman.glb and skat.glb next to itself. Everything is
made here from numbers: no outside assets, no picture textures, clean
materials only (no dirt, no scratches). Lengths in metres, in the page's
frame: x right, y up, -z forward (P() turns it into Blender's z-up).

Nodes of a file are the parts the page moves; a part's origin is its joint.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.dirname(os.path.abspath(__file__))
TAU = math.tau

# name: (sRGB hex, roughness, metallic). The page may swap the emissive ones.
MATS = {
    'graphite': (0x2F343B, 0.42, 0.35), 'dark': (0x17191D, 0.5, 0.3), 'light': (0xC9CED3, 0.42, 0.12),
    'orange': (0xE8752A, 0.48, 0.05), 'glove': (0x3A3F46, 0.85, 0.0), 'sleeve': (0xB9BEC3, 0.8, 0.0),
    'suit': (0x343941, 0.78, 0.0), 'plate': (0x8A2B25, 0.42, 0.1), 'visor': (0xFF3A24, 0.2, 0.0),
    'hull': (0x565D66, 0.45, 0.25), 'hull2': (0x3A4048, 0.5, 0.25), 'red': (0xA02420, 0.42, 0.1),
    'glass': (0x0E1620, 0.08, 0.3), 'engine': (0xFF6A40, 0.4, 0.0), 'lens': (0x7FF0FF, 0.1, 0.0),
}


def P(x, y, z):
    return Vector((x, -z, y))


def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    hexa, rough, metal = MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (lin(hexa >> 16), lin(hexa >> 8 & 255), lin(hexa & 255), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


class Part:
    """One node: many solids joined, each with its material and bevel."""

    def __init__(self, name, origin=(0, 0, 0)):
        self.name, self.origin, self.objs = name, origin, []

    def add(self, verts, faces, mat, bevel=0.0, seg=2, smooth=math.radians(38), mw=None):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([P(*v) for v in verts], [], faces)
        me.validate()
        o = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(o)
        me.materials.append(material(mat))
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        if mw is not None:
            me.transform(mw)
        if bevel > 0:
            b = o.modifiers.new('bevel', 'BEVEL')
            b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, 'ANGLE', math.radians(25)
            b.harden_normals = False
            bpy.ops.object.modifier_apply(modifier='bevel')
        bpy.ops.object.shade_smooth_by_angle(angle=smooth)
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        w.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier='wn')
        self.objs.append(o)
        return o

    def box(self, c, s, mat, bevel=0.004, rot=(0, 0, 0), top=(1, 1), seg=2):
        """Centre, size (x, y, z), `top`: the upper face's share in x and z, rot: degrees about x, y, z."""
        x, y, z = (v / 2 for v in s)
        v = [(sx * x * (top[0] if sy > 0 else 1), sy * y, sz * z * (top[1] if sy > 0 else 1))
             for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        return self.add(self.turn(v, rot, c), f, mat, bevel, seg)

    @staticmethod
    def turn(v, rot, c):
        rx, ry, rz = (math.radians(a) for a in rot)
        m = Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(rz, 3, 'Z')
        return [tuple(m @ Vector(p) + Vector(c)) for p in v]

    def side(self, prof, w, mat, bevel=0.004, x=0.0, seg=2, w2=None):
        """A side profile [(z, y)…] pulled across x to the width w (w2: the width at the profile's bottom)."""
        n = len(prof)
        ys = [p[1] for p in prof]
        lo, hi = min(ys), max(ys)
        half = [((w2 if w2 is not None else w) + (w - (w2 if w2 is not None else w)) * (y - lo) / max(1e-6, hi - lo)) / 2 for y in ys]
        v = [(x - h, y, z) for (z, y), h in zip(prof, half)] + [(x + h, y, z) for (z, y), h in zip(prof, half)]
        f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return self.add(v, f, mat, bevel, seg)

    def tube(self, a, b, r1, r2, mat, n=16, bevel=0.0, seg=2):
        """A cylinder or cone from a to b."""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        u = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized()
        w = d.cross(u)
        ring = lambda c, r: [tuple(c + (u * math.cos(TAU * i / n) + w * math.sin(TAU * i / n)) * r) for i in range(n)]
        v = ring(a, r1) + ring(b, r2)
        f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return self.add(v, f, mat, bevel, seg)

    def loft(self, rings, mat, bevel=0.0, seg=2, smooth=math.radians(38)):
        """Closed rings of equal length, capped at both ends."""
        n = len(rings[0])
        v = [p for r in rings for p in r]
        f = [tuple(range(n)), tuple(range(len(v) - 1, len(v) - n - 1, -1))]
        for k in range(len(rings) - 1):
            f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
        return self.add(v, f, mat, bevel, seg, smooth)

    def limb(self, pts, mat, n=12):
        """A soft limb through [(point, rx, rz)…]: ellipses across the way, rounded ends."""
        rings = []
        dirs = []
        for i, (p, _, _) in enumerate(pts):
            a, b = Vector(pts[max(0, i - 1)][0]), Vector(pts[min(len(pts) - 1, i + 1)][0])
            dirs.append((b - a).normalized())
        full = []
        p0, a0, b0 = pts[0]
        p1, a1, b1 = pts[-1]
        for k in (0.35, 0.75):
            full.append((Vector(p0) - dirs[0] * min(a0, b0) * (1 - k) * 0.8, a0 * math.sqrt(1 - (1 - k) ** 2), b0 * math.sqrt(1 - (1 - k) ** 2), dirs[0]))
        for (p, a, b), d in zip(pts, dirs):
            full.append((Vector(p), a, b, d))
        for k in (0.75, 0.35):
            full.append((Vector(p1) + dirs[-1] * min(a1, b1) * (1 - k) * 0.8, a1 * math.sqrt(1 - (1 - k) ** 2), b1 * math.sqrt(1 - (1 - k) ** 2), dirs[-1]))
        for c, a, b, d in full:
            u = Vector((1, 0, 0))
            u = (u - d * u.dot(d)).normalized() if abs(d.x) < 0.95 else Vector((0, 0, 1))
            w = d.cross(u)
            rings.append([tuple(c + u * math.cos(TAU * i / n) * a + w * math.sin(TAU * i / n) * b) for i in range(n)])
        return self.loft(rings, mat, smooth=math.radians(80))

    def ball(self, c, r, mat, n=20, m=12, y0=-1.0, y1=1.0, a0=0.0, a1=TAU, close=True):
        """An ellipsoid (r: 3 radii); y0..y1 and a0..a1 cut out a patch of it."""
        v, f = [], []
        t0, t1 = math.asin(y0), math.asin(y1)
        cols = n if close else n + 1
        for j in range(m + 1):
            t = t0 + (t1 - t0) * j / m
            for i in range(cols):
                a = a0 + (a1 - a0) * i / n
                v.append((c[0] + math.sin(a) * math.cos(t) * r[0], c[1] + math.sin(t) * r[1], c[2] - math.cos(a) * math.cos(t) * r[2]))
        for j in range(m):
            for i in range(n):
                k = (i + 1) % cols
                f.append((j * cols + i, j * cols + k, (j + 1) * cols + k, (j + 1) * cols + i))
        return self.add(v, f, mat, smooth=math.radians(80))

    def done(self):
        bpy.ops.object.select_all(action='DESELECT')
        for o in self.objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = self.objs[0]
        bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = o.data.name = self.name
        # The solids are drawn in the model's frame; the node stands at the joint.
        at = P(*self.origin)
        o.data.transform(Matrix.Translation(-at))
        o.location = at
        return o


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def save(name, normals=True):
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True,
                              export_texcoords=False, export_normals=normals, export_tangents=False, export_animations=False,
                              export_skins=False, export_morph=False, export_cameras=False, export_lights=False)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)
    print(f'{name}.glb: {tris} triangles, {os.path.getsize(path) // 1024} KB, parts: {[o.name for o in bpy.data.objects]}')


# ------------------------------------------------------------------ the carbine
def finger(p, base, out, length, r, mat='glove', curl=(0.9, 1.5)):
    """Two joints from `base`, first along `out`, then bent toward `down`."""
    d0, d1 = out
    a = Vector(base)
    b = a + Vector(d0) * length * 0.5
    c = b + (Vector(d0) * math.cos(curl[1]) + Vector(d1) * math.sin(curl[1])) * length * 0.42
    p.limb([(tuple(a), r, r), (tuple(b), r, r), (tuple(c), r * 0.88, r * 0.88)], mat, 8)


def carbine():
    start()
    p = Part('body')
    # Lower receiver, upper cover, the magazine well.
    p.side([(0.085, 0.022), (0.085, 0.068), (-0.30, 0.068), (-0.335, 0.05), (-0.335, 0.004), (-0.25, -0.022), (-0.15, -0.022), (-0.13, -0.004), (0.03, -0.004)], 0.050, 'graphite', 0.005)
    p.side([(0.105, 0.066), (0.085, 0.094), (-0.33, 0.094), (-0.37, 0.066)], 0.046, 'light', 0.006)
    for s in (-1, 1):
        p.box((s * 0.0255, 0.045, -0.19), (0.004, 0.030, 0.17), 'dark', 0.0015)          # the side recess
        p.box((s * 0.0270, 0.045, -0.13), (0.003, 0.018, 0.035), 'orange', 0.001)        # the selector plate
        for i in range(4):
            p.box((s * 0.0272, 0.045, -0.185 - i * 0.022), (0.003, 0.020, 0.008), 'graphite', 0.001, rot=(18, 0, 0))
        p.tube((s * 0.025, 0.012, -0.045), (s * 0.0285, 0.012, -0.045), 0.0075, 0.0065, 'dark', 12, 0.001)
        p.tube((s * 0.025, 0.012, -0.29), (s * 0.0285, 0.012, -0.29), 0.0065, 0.0055, 'dark', 12, 0.001)
    # Shroud: an eight-sided guard with slots, the orange stripe, the barrel, the emitter.
    oct_ = lambda z, w, h, y: [(w * a, y + h * b, z) for a, b in ((-0.5, 1), (0.5, 1), (1, 0.45), (1, -0.45), (0.5, -1), (-0.5, -1), (-1, -0.45), (-1, 0.45))]
    p.loft([oct_(-0.33, 0.026, 0.036, 0.036), oct_(-0.58, 0.026, 0.034, 0.034), oct_(-0.61, 0.021, 0.027, 0.032)], 'light', 0.003)
    for s in (-1, 1):
        for i in range(5):
            p.box((s * 0.0258, 0.034, -0.365 - i * 0.044), (0.003, 0.013, 0.028), 'dark', 0.0012)
        p.box((s * 0.0205, 0.0595, -0.455), (0.010, 0.0035, 0.23), 'orange', 0.001, rot=(0, 0, -s * 34))
    p.box((0, -0.001, -0.455), (0.022, 0.010, 0.22), 'graphite', 0.003)
    p.tube((0, 0.030, -0.60), (0, 0.030, -0.70), 0.0135, 0.0135, 'graphite', 20)
    p.tube((0, 0.030, -0.685), (0, 0.030, -0.745), 0.020, 0.018, 'dark', 20, 0.002)
    for i in range(3):
        p.tube((0, 0.030, -0.700 - i * 0.014), (0, 0.030, -0.705 - i * 0.014), 0.0212, 0.0212, 'graphite', 20)
    # Rail with teeth, the reflex sight: a window to look through, its hood open.
    p.box((0, 0.0965, -0.13), (0.020, 0.006, 0.33), 'dark', 0.001)
    for i in range(16):
        p.box((0, 0.101, 0.018 - i * 0.0205), (0.022, 0.005, 0.010), 'dark', 0.001)
    p.box((0, 0.106, -0.075), (0.032, 0.012, 0.075), 'graphite', 0.003)
    for s in (-1, 1):
        p.box((s * 0.0205, 0.127, -0.095), (0.004, 0.038, 0.030), 'graphite', 0.0015)
    p.box((0, 0.1475, -0.095), (0.045, 0.004, 0.034), 'graphite', 0.0015)
    p.tube((0.016, 0.110, -0.05), (0.024, 0.110, -0.05), 0.006, 0.006, 'orange', 12, 0.001)
    # Grip, trigger and guard.
    p.side([(-0.018, 0.0), (0.030, 0.0), (0.066, -0.098), (0.058, -0.112), (0.018, -0.112), (0.010, -0.10)], 0.036, 'graphite', 0.007, w2=0.040)
    p.side([(-0.03, -0.004), (-0.022, -0.030), (-0.026, -0.031), (-0.038, -0.004)], 0.010, 'orange', 0.001)
    p.side([(0.012, -0.046), (0.012, -0.041), (-0.066, -0.041), (-0.078, -0.004), (-0.083, -0.004), (-0.071, -0.046)], 0.012, 'graphite', 0.001)
    # Stock: a bar, a strut, the pad.
    p.side([(0.08, 0.028), (0.08, 0.062), (0.235, 0.070), (0.25, 0.066), (0.25, 0.044), (0.235, 0.040)], 0.030, 'graphite', 0.005)
    p.side([(0.245, 0.074), (0.272, 0.070), (0.276, -0.050), (0.250, -0.058), (0.234, -0.030), (0.238, 0.030)], 0.036, 'light', 0.006)
    p.side([(0.272, 0.066), (0.284, 0.062), (0.287, -0.044), (0.274, -0.050)], 0.034, 'dark', 0.004)
    p.side([(0.236, -0.018), (0.244, 0.000), (0.110, 0.030), (0.090, 0.028)], 0.018, 'graphite', 0.003)
    # The counter's housing on the left of the receiver's back, toward the eye.
    p.box((-0.035, 0.050, 0.036), (0.012, 0.038, 0.064), 'dark', 0.003, rot=(0, 31.5, 0))
    p.done()
    # The battery.
    b = Part('battery', (0, -0.05, -0.2))
    b.side([(-0.160, 0.0), (-0.240, 0.0), (-0.252, -0.088), (-0.174, -0.094)], 0.034, 'graphite', 0.005)
    b.side([(-0.1715, -0.074), (-0.2505, -0.068), (-0.2530, -0.086), (-0.1740, -0.092)], 0.0365, 'orange', 0.002)
    for s in (-1, 1):
        for i in range(3):
            b.box((s * 0.0175, -0.024 - i * 0.014, -0.204 - i * 0.002), (0.002, 0.007, 0.044), 'dark', 0.0008, rot=(-6, 0, 0))
    b.done()
    # The hands: the right one on the grip, the left one under the shroud.
    h = Part('hands')
    h.limb([((0.020, -0.020, 0.040), 0.030, 0.026), ((0.016, -0.062, 0.056), 0.032, 0.030), ((0.022, -0.098, 0.082), 0.028, 0.027)], 'glove', 14)
    for i, y in enumerate((-0.040, -0.062, -0.084)):
        z = 0.012 + i * 0.010
        h.limb([((0.030, y, z + 0.018), 0.0105, 0.0105), ((0.022, y - 0.002, z - 0.012), 0.0105, 0.0105), ((-0.006, y - 0.003, z - 0.018), 0.010, 0.010), ((-0.026, y - 0.002, z + 0.002), 0.009, 0.009)], 'glove', 8)
    h.limb([((0.030, -0.014, 0.028), 0.0105, 0.0105), ((0.026, -0.018, -0.008), 0.010, 0.010), ((0.010, -0.022, -0.026), 0.009, 0.009)], 'glove', 8)  # the finger on the trigger
    h.limb([((-0.004, -0.014, 0.052), 0.012, 0.012), ((-0.027, -0.012, 0.030), 0.011, 0.011), ((-0.029, -0.014, 0.002), 0.010, 0.010)], 'glove', 8)  # the thumb
    h.limb([((0.024, -0.105, 0.092), 0.034, 0.032), ((0.034, -0.128, 0.122), 0.036, 0.035)], 'orange', 14)
    h.limb([((0.032, -0.122, 0.116), 0.040, 0.038), ((0.075, -0.205, 0.245), 0.052, 0.050), ((0.120, -0.285, 0.38), 0.062, 0.060)], 'sleeve', 16)
    h.limb([((0.0, -0.030, -0.405), 0.034, 0.017), ((-0.004, -0.034, -0.45), 0.036, 0.018), ((-0.006, -0.032, -0.485), 0.032, 0.016)], 'glove', 14)
    for i in range(4):
        z = -0.408 - i * 0.0235
        h.limb([((0.018, -0.026, z), 0.0105, 0.0105), ((0.033, -0.006, z - 0.003), 0.0105, 0.0105), ((0.034, 0.018, z - 0.005), 0.0095, 0.0095)], 'glove', 8)
    h.limb([((-0.022, -0.026, -0.412), 0.0125, 0.0125), ((-0.035, -0.002, -0.436), 0.0115, 0.0115), ((-0.033, 0.018, -0.462), 0.010, 0.010)], 'glove', 8)
    h.limb([((-0.010, -0.040, -0.392), 0.030, 0.026), ((-0.026, -0.062, -0.352), 0.033, 0.031)], 'glove', 14)
    h.limb([((-0.030, -0.066, -0.345), 0.036, 0.034), ((-0.044, -0.084, -0.315), 0.037, 0.036)], 'orange', 14)
    h.limb([((-0.040, -0.080, -0.322), 0.041, 0.039), ((-0.115, -0.180, -0.175), 0.052, 0.050), ((-0.20, -0.29, -0.02), 0.062, 0.060)], 'sleeve', 16)
    h.done()
    save('carbine')


# ------------------------------------------------------------------ the gunman
def gunman():
    """1.8 m. The torso, head and arms hang on the hips (y 0.92); legs from the hip and the knee."""
    start()
    t = Part('torso', (0, 0.92, 0))
    t.limb([((0, 0.90, 0.005), 0.165, 0.105), ((0, 1.02, 0.0), 0.150, 0.100), ((0, 1.14, 0.0), 0.165, 0.110), ((0, 1.30, 0.005), 0.190, 0.120), ((0, 1.42, 0.01), 0.160, 0.105), ((0, 1.48, 0.01), 0.085, 0.080)], 'suit', 20)
    # Chest, belly and back plates, the collar, the belt.
    t.side([(-0.105, 1.42), (-0.150, 1.38), (-0.165, 1.24), (-0.140, 1.13), (-0.095, 1.12), (-0.085, 1.42)], 0.30, 'plate', 0.018, seg=3, w2=0.22)
    for s in (-1, 1):
        t.box((s * 0.082, 1.305, -0.158), (0.105, 0.105, 0.018), 'dark', 0.006, rot=(-4, 0, 0))
        t.box((s * 0.235, 1.425, 0.005), (0.135, 0.085, 0.20), 'plate', 0.026, rot=(0, 0, -s * 24), top=(0.8, 0.8), seg=3)
        t.box((s * 0.255, 1.36, 0.005), (0.055, 0.07, 0.16), 'dark', 0.012, rot=(0, 0, -s * 12))
        t.box((s * 0.120, 0.955, -0.095), (0.075, 0.085, 0.055), 'dark', 0.010)
        t.tube((s * 0.075, 1.08, 0.205), (s * 0.075, 1.40, 0.205), 0.042, 0.042, 'light', 16, 0.012)
    for i in range(3):
        t.box((0, 1.092 - i * 0.052, -0.112 + i * 0.004), (0.19 - i * 0.012, 0.042, 0.040), 'dark', 0.008)
    t.box((0, 0.945, 0.0), (0.318, 0.055, 0.222), 'dark', 0.020, seg=3)
    t.box((0, 0.945, -0.122), (0.06, 0.045, 0.02), 'plate', 0.006)
    t.box((0, 1.25, 0.135), (0.27, 0.34, 0.10), 'dark', 0.022, seg=3)
    t.box((0, 1.445, 0.150), (0.20, 0.045, 0.09), 'plate', 0.012)
    t.tube((0, 1.455, 0.01), (0, 1.53, 0.005), 0.112, 0.102, 'dark', 24, 0.010)
    t.tube((0, 1.45, 0.01), (0, 1.60, 0.008), 0.072, 0.072, 'suit', 20)
    t.done()

    h = Part('head', (0, 1.58, 0))
    h.loft([[(math.cos(TAU * i / 20) * a, y, math.sin(TAU * i / 20) * b + dz) for i in range(20)] for y, a, b, dz in
            ((1.525, 0.088, 0.092, 0.004), (1.56, 0.108, 0.116, -0.004), (1.62, 0.122, 0.134, -0.006))], 'suit', 0.004)
    h.ball((0, 1.665, 0.0), (0.128, 0.142, 0.142), 'suit', 28, 16)
    h.ball((0, 1.672, -0.004), (0.133, 0.146, 0.147), 'plate', 28, 8, y0=0.42, y1=1.0)
    h.ball((0, 1.668, -0.006), (0.131, 0.140, 0.147), 'visor', 24, 4, y0=-0.10, y1=0.26, a0=-1.15, a1=1.15, close=False)
    h.box((0, 1.590, -0.095), (0.130, 0.062, 0.085), 'dark', 0.014, rot=(-14, 0, 0), top=(1.1, 1), seg=3)
    for s in (-1, 1):
        h.tube((s * 0.115, 1.655, 0.012), (s * 0.142, 1.655, 0.012), 0.042, 0.034, 'dark', 20, 0.006)
        h.tube((s * 0.048, 1.585, -0.125), (s * 0.052, 1.578, -0.152), 0.021, 0.019, 'graphite', 14, 0.003)
    h.box((0.146, 1.735, 0.03), (0.007, 0.13, 0.010), 'dark', 0.002)
    h.done()

    # Both arms on the rifle; the pivot is between the shoulders (y 1.42, z -0.05).
    a = Part('arms', (0, 1.42, -0.05))
    # Right: shoulder → elbow → the grip. Left: shoulder → elbow → the shroud.
    a.limb([((0.225, 1.40, -0.005), 0.062, 0.062), ((0.268, 1.285, -0.045), 0.055, 0.056), ((0.275, 1.215, -0.095), 0.048, 0.050)], 'suit', 14)
    a.limb([((0.273, 1.212, -0.10), 0.049, 0.050), ((0.185, 1.262, -0.205), 0.043, 0.045), ((0.095, 1.312, -0.292), 0.034, 0.036)], 'suit', 14)
    a.box((0.284, 1.205, -0.085), (0.075, 0.085, 0.075), 'dark', 0.018, rot=(20, 0, 12), seg=3)
    a.limb([((0.205, 1.258, -0.185), 0.052, 0.050), ((0.130, 1.300, -0.262), 0.045, 0.044)], 'plate', 14)
    a.limb([((0.078, 1.318, -0.308), 0.033, 0.040), ((0.045, 1.322, -0.332), 0.030, 0.040)], 'dark', 12)
    a.limb([((-0.225, 1.40, -0.005), 0.062, 0.062), ((-0.245, 1.27, -0.10), 0.055, 0.056), ((-0.232, 1.215, -0.175), 0.048, 0.050)], 'suit', 14)
    a.limb([((-0.230, 1.213, -0.180), 0.049, 0.050), ((-0.130, 1.262, -0.355), 0.043, 0.045), ((-0.030, 1.312, -0.52), 0.034, 0.036)], 'suit', 14)
    a.box((-0.242, 1.203, -0.165), (0.075, 0.085, 0.075), 'dark', 0.018, rot=(20, 0, -12), seg=3)
    a.limb([((-0.165, 1.246, -0.292), 0.052, 0.050), ((-0.080, 1.288, -0.436), 0.044, 0.043)], 'plate', 14)
    a.limb([((-0.018, 1.318, -0.538), 0.034, 0.030), ((0.030, 1.326, -0.585), 0.036, 0.030)], 'dark', 12)
    # The rifle: along x 0.04, y 1.38.
    X = 0.04
    a.side([(-0.17, 1.335), (-0.17, 1.415), (-0.30, 1.425), (-0.62, 1.425), (-0.66, 1.405), (-0.66, 1.355), (-0.52, 1.335), (-0.40, 1.335)], 0.058, 'graphite', 0.008, x=X)
    a.side([(-0.06, 1.395), (-0.06, 1.300), (-0.10, 1.310), (-0.18, 1.355), (-0.18, 1.405)], 0.042, 'graphite', 0.008, x=X)
    a.side([(-0.30, 1.34), (-0.345, 1.34), (-0.325, 1.255), (-0.285, 1.255)], 0.036, 'dark', 0.006, x=X)
    a.side([(-0.43, 1.34), (-0.50, 1.34), (-0.52, 1.235), (-0.455, 1.235)], 0.040, 'plate', 0.006, x=X)
    a.box((X, 1.436, -0.46), (0.044, 0.022, 0.30), 'plate', 0.005)
    a.box((X, 1.462, -0.36), (0.030, 0.034, 0.10), 'dark', 0.006)
    for s in (-1, 1):
        a.box((X + s * 0.030, 1.388, -0.50), (0.004, 0.022, 0.20), 'dark', 0.0015)
    a.tube((X, 1.38, -0.65), (X, 1.38, -0.735), 0.021, 0.021, 'dark', 18, 0.003)
    a.done()

    th = Part('thigh', (0, 0.92, 0))
    th.limb([((0, 0.90, 0.0), 0.088, 0.092), ((0, 0.72, -0.004), 0.080, 0.086), ((0, 0.50, 0.0), 0.060, 0.064)], 'suit', 16)
    th.side([(-0.070, 0.84), (-0.103, 0.80), (-0.098, 0.62), (-0.068, 0.585), (-0.055, 0.60), (-0.060, 0.83)], 0.125, 'plate', 0.012, seg=3, w2=0.10)
    th.box((0, 0.665, 0.004), (0.146, 0.035, 0.158), 'dark', 0.010)
    th.done()
    sh = Part('shin', (0, 0.46, 0))
    sh.limb([((0, 0.455, 0.0), 0.062, 0.066), ((0, 0.34, 0.012), 0.062, 0.070), ((0, 0.13, 0.008), 0.047, 0.052)], 'suit', 16)
    sh.side([(-0.052, 0.545), (-0.090, 0.515), (-0.098, 0.455), (-0.080, 0.405), (-0.050, 0.40)], 0.118, 'dark', 0.014, seg=3, w2=0.10)
    sh.side([(-0.052, 0.39), (-0.080, 0.375), (-0.068, 0.17), (-0.045, 0.155), (-0.030, 0.17), (-0.034, 0.38)], 0.100, 'plate', 0.010, seg=3, w2=0.078)
    sh.side([(0.082, 0.155), (0.090, 0.035), (-0.165, 0.035), (-0.185, 0.055), (-0.150, 0.088), (-0.062, 0.120), (-0.052, 0.160)], 0.105, 'suit', 0.016, seg=3)
    sh.side([(0.096, 0.040), (0.096, 0.0), (-0.185, 0.0), (-0.198, 0.018), (-0.190, 0.042)], 0.116, 'dark', 0.007)
    sh.box((0, 0.122, 0.018), (0.116, 0.032, 0.135), 'dark', 0.008)
    sh.done()
    save('gunman')


# ------------------------------------------------------------------ the interceptor «Скат»
def skat():
    """24 x 16 x 8 m, a stingray: a wide flat body, a sharp nose, the interdictor's dish on its back."""
    start()
    p = Part('ship')
    # z, half width, top, bottom, the height of the edge: the body's lofted sections.
    sec = [(-13.0, 0.35, 0.18, 0.18, -0.25), (-11.0, 1.35, 0.62, 0.50, -0.25), (-8.0, 2.45, 1.30, 0.85, -0.20), (-4.5, 3.9, 1.95, 1.15, -0.10),
           (-1.0, 5.9, 2.15, 1.30, 0.0), (2.5, 7.4, 2.05, 1.30, 0.10), (5.5, 7.7, 1.80, 1.20, 0.15), (8.0, 6.2, 1.45, 1.05, 0.15), (10.0, 4.1, 1.10, 0.85, 0.10)]
    prof = ((0.0, 1.0), (0.22, 0.97), (0.42, 0.66), (0.72, 0.26), (0.985, 0.045), (0.985, -0.045), (0.70, -0.42), (0.38, -0.92), (0.0, -1.0))
    rings = []
    for z, w, top, bot, e in sec:
        r = [(a * w, e + (b * top if b > 0 else b * bot), z) for a, b in prof]
        rings.append(r + [(-x, y, zz) for x, y, zz in reversed(r[1:-1])])
    p.loft(rings, 'hull', 0.05, 2, math.radians(24))

    def top(x, z):
        """The body's upper surface at x, z: height and the slopes across and along, degrees."""
        def h(x, z):
            for (z0, w0, t0, _, e0), (z1, w1, t1, _, e1) in zip(sec, sec[1:]):
                if z0 <= z <= z1:
                    k = (z - z0) / (z1 - z0)
                    a = abs(x) / (w0 + (w1 - w0) * k)
                    for (a0, b0), (a1, b1) in zip(prof, prof[1:5]):
                        if a <= a1:
                            return e0 + (e1 - e0) * k + (b0 + (b1 - b0) * (a - a0) / (a1 - a0)) * (t0 + (t1 - t0) * k)
            return 0.0
        d = 0.35
        return h(x, z), math.degrees(math.atan2(h(x + d, z) - h(x - d, z), 2 * d)), math.degrees(math.atan2(h(x, z - d) - h(x, z + d), 2 * d))

    def lay(x, z, size, mat, bevel):
        """A plate lying on the body."""
        y, across, along = top(x, z)
        p.box((x, y + size[1] * 0.25, z), size, mat, bevel, rot=(along, 0, across))
    # A raised spine from the canopy to the tail.
    p.side([(-5.2, 1.7), (-3.4, 2.75), (3.0, 2.95), (9.5, 1.9), (10.6, 0.9), (9.0, 0.6), (-3.0, 1.2)], 2.3, 'hull2', 0.18, seg=2, w2=3.3)
    # The canopy: a faceted glass blister with ribs.
    p.loft([[(x, y, z) for x, y in ((-w, y0), (w, y0), (w * 0.62, y1), (-w * 0.62, y1))] for z, w, y0, y1 in
            ((-9.6, 0.35, 0.75, 0.86), (-8.0, 0.95, 0.95, 1.85), (-6.2, 1.15, 1.35, 2.45), (-4.4, 1.05, 1.75, 2.72))], 'glass', 0.05)
    for z, w, y in ((-7.95, 0.66, 1.80), (-6.2, 0.78, 2.42)):
        p.box((0, y + 0.02, z), (w * 2, 0.10, 0.14), 'hull2', 0.02)
    for s in (-1, 1):
        # Panels proud of the wings, the red wing bands, dark intakes.
        lay(s * 3.9, 1.0, (1.5, 0.14, 2.6), 'hull2', 0.04)
        lay(s * 2.1, -6.0, (0.9, 0.10, 2.2), 'hull2', 0.03)
        lay(s * 6.35, 3.6, (0.7, 0.16, 4.4), 'red', 0.04)
        lay(s * 3.2, -3.9, (0.55, 0.12, 1.5), 'red', 0.03)
        lay(s * 5.9, 7.3, (1.0, 0.12, 0.9), 'hull2', 0.03)
        p.side([(-3.6, 0.95), (-2.2, 1.65), (-0.2, 1.75), (0.6, 1.3), (-1.4, 0.7)], 1.0, 'hull2', 0.08, x=s * 2.35)
        p.box((s * 2.35, 1.22, -3.05), (0.74, 0.42, 0.5), 'dark', 0.04, rot=(-32, 0, 0))
        # Engines: long drums in the wing roots, dark nozzles, the glow (its own part below).
        p.tube((s * 3.5, 0.25, 4.0), (s * 3.5, 0.25, 11.0), 1.42, 1.28, 'hull2', 28, 0.12)
        p.tube((s * 3.5, 0.25, 10.9), (s * 3.5, 0.25, 12.0), 1.18, 1.02, 'dark', 28, 0.05)
        for z in (6.0, 8.0):
            p.tube((s * 3.5, 0.25, z), (s * 3.5, 0.25, z + 0.28), 1.50, 1.50, 'red' if z < 7 else 'dark', 28, 0.05)
        # Guns under the nose, their shrouds.
        p.tube((s * 1.9, -0.75, -2.5), (s * 1.9, -0.75, -7.6), 0.34, 0.26, 'dark', 16, 0.05)
        p.tube((s * 1.9, -0.75, -7.4), (s * 1.9, -0.75, -11.2), 0.13, 0.11, 'dark', 12)
        p.tube((s * 1.9, -0.75, -10.7), (s * 1.9, -0.75, -11.5), 0.20, 0.18, 'graphite', 14, 0.03)
        # Fins, turned out; the wing-tip pods.
        fin = [(5.6, 0.2), (7.4, 2.75), (9.0, 2.85), (9.3, 0.2)]
        o = p.side(fin, 0.22, 'hull2', 0.05)
        o.data.transform(Matrix.Translation(P(s * 5.3, 0.35, 0)) @ Matrix.Rotation(math.radians(s * 24), 4, 'Y'))
        p.tube((s * 7.55, 0.10, 1.2), (s * 7.55, 0.10, 7.0), 0.30, 0.24, 'hull2', 14, 0.08)
        p.tube((s * 7.55, 0.10, 0.4), (s * 7.55, 0.10, 1.3), 0.08, 0.28, 'red', 14)
        # Belly skids and vents.
        p.box((s * 3.2, -1.02, 2.4), (0.8, 0.35, 5.0), 'hull2', 0.08, rot=(0, 0, s * 14))
        for i in range(4):
            lay(s * 5.35, -0.2 + i * 0.55, (0.6, 0.14, 0.24), 'dark', 0.02)
    # The interdictor: a neck, a dish, spokes.
    p.tube((0, 2.6, 4.0), (0, 3.7, 4.0), 0.75, 0.50, 'dark', 20, 0.06)
    p.tube((0, 3.6, 4.0), (0, 4.05, 4.0), 0.9, 2.55, 'hull2', 36, 0.05)
    p.tube((0, 4.03, 4.0), (0, 4.25, 4.0), 2.62, 2.52, 'red', 36, 0.05)
    p.tube((0, 4.22, 4.0), (0, 4.45, 4.0), 0.55, 0.35, 'dark', 20, 0.04)
    for i in range(6):
        c, s_ = math.cos(TAU * i / 6), math.sin(TAU * i / 6)
        p.tube((c * 0.45, 4.30, 4 + s_ * 0.45), (c * 2.3, 4.30, 4 + s_ * 2.3), 0.07, 0.07, 'dark', 8)
    p.done()
    e = Part('engines')
    for s in (-1, 1):
        e.tube((s * 3.5, 0.25, 11.9), (s * 3.5, 0.25, 12.03), 0.86, 0.86, 'engine', 28)
    e.done()
    save('skat')


if __name__ == '__main__':
    carbine()
    gunman()
    skat()
