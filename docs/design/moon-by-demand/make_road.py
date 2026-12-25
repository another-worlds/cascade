"""A draft of the ore road «Рудная» at true size, by script in Blender.

    blender -b --factory-startup -P make_road.py -- OUT_DIR TRUCK_DIR [cab|walk|hand|night ...] [--fast]

s runs along the road (Blender y), lateral is x, up is z, metres. TRUCK_DIR holds
truck.npz and surfaces.json, the game's own «Вол» (apps/mvp/vehicles). Only a look:
no body, no weight, nothing of the game reads this file.
"""
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

ARG = sys.argv[sys.argv.index('--') + 1:]
OUT, TRUCK = ARG[0], ARG[1]
FAST = '--fast' in ARG
VIEWS = [a for a in ARG[2:] if not a.startswith('--')] or ['cab', 'walk', 'hand', 'night']
random.seed(17)

# ---- the numbers of the road (the same as in the scheme)
A = .6                      # side of a tile
ROW = A * math.sqrt(3) / 2  # height of a row of tiles
ROWS = 19                   # 19 rows = 9.87 m: 3.5 widths of the «Вол», 2.8 m
HALF = ROWS * ROW / 2
THICK = .06
BERM_H, BERM_W = 1.0, 2.8   # 3/4 of the wheel's 1.24 m, never under 1 m
BERM_AT = HALF + .5 + BERM_W / 2
MAST_AT = HALF + .5 + BERM_W + 1.35
MAST_STEP = 50
POCKET = (38, 74)           # the lay-by, along s
POCKET_W = 7 * ROW + .0
LEN = 420


def centre(s):
    """x and heading of the road's middle: straight, then a slow bend to the left."""
    if s < 90:
        return 0.0, 0.0
    r, t = 620.0, (s - 90) / 620.0
    return -r * (1 - math.cos(t)), t


def at(s, lat, z=0.0):
    x, a = centre(s)
    y = s if s < 90 else 90 + 620.0 * math.sin((s - 90) / 620.0)
    return Vector((x + lat * math.cos(a), y + lat * math.sin(a), z)), a


def mat(name, col, rough=.6, metal=0.0, glow=None, power=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if glow:
        b.inputs['Emission Color'].default_value = (*glow, 1)
        b.inputs['Emission Strength'].default_value = power
    return m


def hexa(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c < .04045 else ((c + .055) / 1.055) ** 2.4 for c in v)


def mesh(name, verts, faces, m, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.materials.append(m)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def box(size, m, matrix, bevel=.02, name='box'):
    x, y, z = (q / 2 for q in size)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    o = mesh(name, v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)
    o.matrix_world = matrix
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = min(bevel, min(size) * .45), 2, 'NONE'
        o.data.polygons.foreach_set('use_smooth', [True] * 6)
        o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o


def tube(p, q, r, m, n=14, r2=None):
    p, q = Vector(p), Vector(q)
    d = q - p
    rot = d.to_track_quat('Z', 'Y').to_matrix()
    r2 = r if r2 is None else r2
    v = [p + rot @ Vector((r * math.cos(t), r * math.sin(t), 0)) for t in (i * math.tau / n for i in range(n))]
    v += [q + rot @ Vector((r2 * math.cos(t), r2 * math.sin(t), 0)) for t in (i * math.tau / n for i in range(n))]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    return mesh('tube', v, f, m, True)


def hose(points, r, m):
    c = bpy.data.curves.new('hose', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', r, 3
    s = c.splines.new('NURBS')
    s.points.add(len(points) - 1)
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1)
    s.use_endpoint_u, s.order_u = True, 4
    c.materials.append(m)
    o = bpy.data.objects.new('hose', c)
    bpy.context.collection.objects.link(o)


FONT = None


def text(body, size, m, matrix, align='CENTER'):
    global FONT
    if FONT is None:
        FONT = bpy.data.fonts.load('C:/Windows/Fonts/bahnschrift.ttf')
    c = bpy.data.curves.new('text', 'FONT')
    c.body, c.size, c.font, c.align_x, c.align_y, c.extrude = body, size, FONT, align, 'CENTER', .0004
    c.materials.append(m)
    o = bpy.data.objects.new('text', c)
    o.matrix_world = matrix
    bpy.context.collection.objects.link(o)


# ---- surfaces

def regolith(crust=False):
    """Moon dust; on the berm its face to the road is melted into a dark crust."""
    m = mat('dust', (.17, .165, .155), .95)
    t = m.node_tree
    n, l, b = t.nodes, t.links, t.nodes['Principled BSDF']
    co = n.new('ShaderNodeTexCoord')
    a = n.new('ShaderNodeTexNoise')
    a.inputs['Scale'].default_value, a.inputs['Detail'].default_value = .35, 8
    c = n.new('ShaderNodeTexNoise')
    c.inputs['Scale'].default_value, c.inputs['Detail'].default_value = 9, 9
    l.new(co.outputs['Object'], a.inputs['Vector'])
    l.new(co.outputs['Object'], c.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .3, .75
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.105, .102, .097, 1), (.215, .208, .195, 1)
    l.new(a.outputs['Fac'], r.inputs['Fac'])
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .55, .05
    l.new(c.outputs['Fac'], bump.inputs['Height'])
    l.new(bump.outputs['Normal'], b.inputs['Normal'])
    last = r.outputs['Color']
    if crust:
        at_ = n.new('ShaderNodeAttribute')
        at_.attribute_name = 'crust'
        mix = n.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        l.new(at_.outputs['Fac'], mix.inputs['Factor'])
        l.new(last, mix.inputs[6])
        mix.inputs[7].default_value = (.022, .022, .024, 1)
        last = mix.outputs[2]
        rough = n.new('ShaderNodeMapRange')
        rough.inputs['To Min'].default_value, rough.inputs['To Max'].default_value = .95, .32
        l.new(at_.outputs['Fac'], rough.inputs['Value'])
        l.new(rough.outputs['Result'], b.inputs['Roughness'])
    l.new(last, b.inputs['Base Color'])
    return m


def glass():
    """Melted moon dust: black, rippled, each tile a little its own; dust on it, wheel paths scratched dull."""
    m = mat('tile', (.014, .0145, .016), .2)
    t = m.node_tree
    n, l, b = t.nodes, t.links, t.nodes['Principled BSDF']
    own = n.new('ShaderNodeAttribute')
    own.attribute_name = 'own'
    lane = n.new('ShaderNodeAttribute')
    lane.attribute_name = 'lane'
    geo = n.new('ShaderNodeNewGeometry')
    dust = n.new('ShaderNodeTexNoise')
    dust.inputs['Scale'].default_value, dust.inputs['Detail'].default_value = .55, 10
    l.new(geo.outputs['Position'], dust.inputs['Vector'])
    fine = n.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value, fine.inputs['Detail'].default_value = 16, 6
    l.new(geo.outputs['Position'], fine.inputs['Vector'])
    dm = n.new('ShaderNodeMapRange')
    dm.inputs['From Min'].default_value, dm.inputs['From Max'].default_value = .50, .78
    l.new(dust.outputs['Fac'], dm.inputs['Value'])
    tone = n.new('ShaderNodeMix')
    tone.data_type = 'RGBA'
    l.new(own.outputs['Fac'], tone.inputs['Factor'])
    tone.inputs[6].default_value, tone.inputs[7].default_value = (.010, .0105, .012, 1), (.034, .033, .034, 1)
    mix = n.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    k = n.new('ShaderNodeMath')
    k.operation = 'MULTIPLY'
    k.inputs[1].default_value = .75
    l.new(dm.outputs['Result'], k.inputs[0])
    l.new(k.outputs['Value'], mix.inputs['Factor'])
    l.new(tone.outputs[2], mix.inputs[6])
    mix.inputs[7].default_value = (.12, .117, .11, 1)
    l.new(mix.outputs[2], b.inputs['Base Color'])
    add = n.new('ShaderNodeMath')
    add.operation, add.use_clamp = 'ADD', True
    l.new(k.outputs['Value'], add.inputs[0])
    l.new(lane.outputs['Fac'], add.inputs[1])
    rr = n.new('ShaderNodeMapRange')
    rr.inputs['To Min'].default_value, rr.inputs['To Max'].default_value = .30, .72
    l.new(add.outputs['Value'], rr.inputs['Value'])
    l.new(rr.outputs['Result'], b.inputs['Roughness'])
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .5, .006
    l.new(fine.outputs['Fac'], bump.inputs['Height'])
    l.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


# ---- tiles: triangles whose edges are waves, so that each one holds its neighbours

def tile_outline(up, shrink, n=10):
    """A triangle with S-shaped sides round (0, 0). The wave turns about the middle of a side, so neighbours fit."""
    h = ROW
    P = [Vector((-A / 2, -h / 3)), Vector((A / 2, -h / 3)), Vector((0, 2 * h / 3))]
    if not up:
        P = [-p for p in P]
    out = []
    for i in range(3):
        a, b = P[i], P[(i + 1) % 3]
        d = (b - a)
        nor = Vector((d.y, -d.x)).normalized()
        for j in range(n):
            t = j / n
            p = a + d * t + nor * (.042 * math.sin(math.tau * t))
            out.append(p * (1 - shrink))
    return out


def strip(name, tile_m, dust_m, rows, first, broken=()):
    """Six metres of road: ten tiles along, `rows` across, from the row `first` counted from the middle."""
    V, F, own, lane = [], [], [], []
    n = 30
    for r in range(rows):
        for c in range(20):
            up = (c + r) % 2 == 0
            cx, cy = c * A / 2 + A / 2, (first + r) * ROW + ROW / 2 + (-ROW / 6 if up else ROW / 6)
            if (r, c) in broken:
                continue
            outer = tile_outline(up, .022)
            inner = [p * .36 for p in tile_outline(up, 0)]
            z, tilt, o = random.gauss(0, .0025), (random.gauss(0, .004), random.gauss(0, .004)), random.random() ** 2
            base = len(V)
            q = abs(abs(cy) - HALF / 2)
            w = math.exp(-((q - .95) / .42) ** 2) * .75
            rings = [(outer, -THICK), (outer, -.008), ([p * .975 for p in outer], -.002), ([p * 1.09 for p in inner], -.002), (inner, -.008), (inner, -THICK)]
            for ring, zz in rings:
                for p in ring:
                    V.append((-(cy + p.y), cx + p.x, zz + z + tilt[0] * p.x / .3 + tilt[1] * p.y / .3))
                    own.append(o)
                    lane.append(w)
            for k in range(5):
                for j in range(n):
                    a, b = base + k * n + j, base + k * n + (j + 1) % n
                    F.append((a, a + n, b + n, b))
    o = mesh(name, V, F, tile_m, True)
    flat = [i // n % 5 != 2 for i in range(len(F))]  # the top is a plane, only its edges are round
    o.data.polygons.foreach_set('use_smooth', flat)
    for key, val in (('own', own), ('lane', lane)):
        at_ = o.data.attributes.new(key, 'FLOAT', 'POINT')
        at_.data.foreach_set('value', val)
    e = o.data
    e.update()
    return o


def lay(source, s, lat=0.0, turn=False):
    p, a = at(s, lat)
    o = source.copy()
    o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'Z')
    bpy.context.collection.objects.link(o)


# ---- the ground

CRATERS = [(random.uniform(-160, 160), random.uniform(-30, 420), random.choice([2, 3, 3, 5, 5, 8, 13, 22])) for _ in range(240)]
CRATERS = [c for c in CRATERS if abs(c[0] - centre(max(0, c[1]))[0]) > c[2] + 11 and not (0 < c[0] < 34 and 25 < c[1] < 90)]


def ground(x, y):
    """Height and crust of the ground at a point: natural land, the graded way, the berms, the lay-by."""
    s = y if y < 90 else 90 + 620.0 * math.asin(max(-1, min(1, (y - 90) / 620.0)))
    cx, a = centre(s)
    lat = (x - cx) / max(.2, math.cos(a))
    side, d = (1 if lat > 0 else -1), abs(lat)
    p = Vector((x, y, 0))
    z = 2.6 * noise.noise(p / 55) + 1.0 * noise.noise(p / 17 + Vector((7, 3, 1))) + .22 * noise.noise(p / 3.1) + .05 * noise.noise(p / .7)
    z += .7
    for (qx, qy, r) in CRATERS:
        e = math.hypot(x - qx, y - qy) / r
        if e < 1.7:
            z += r * (.20 * (e * e - 1) if e < 1 else .055 * (1 - (e - 1) / .7) ** 2) + (.055 * r if e < 1 else 0)
    flat = HALF + .5 + BERM_W + 3.6
    pocket = side > 0 and POCKET[0] - 7 < s < POCKET[1] + 7
    grow = 0.0
    if side > 0:
        f = min(1, max(0, (s - POCKET[0] + 7) / 7), max(0, (POCKET[1] + 7 - s) / 7))
        grow = f * f * (3 - 2 * f) * (POCKET_W + 6.6)
    k = min(1, max(0, (d - flat - grow) / 9))
    k = k * k * (3 - 2 * k)
    z = z * k - .013 * (1 - k) + (.007 * noise.noise(p / .5) + .012 * noise.noise(p / 2)) * (1 - k)
    crust = 0.0
    b = d - BERM_AT - (POCKET_W + 6.6) * (grow / (POCKET_W + 6.6) if grow else 0)
    if abs(b) < BERM_W / 2 + .3:
        e = min(1, abs(b) / (BERM_W / 2))
        h = BERM_H * (1 - e ** 1.7) * (1 + .10 * noise.noise(p / 2.3) + .05 * noise.noise(p / .6))
        # A way through the berm for people at the refuge and for the crew at each mast.
        z += max(0, h)
        crust = max(0, min(1, (.35 - b) / .35)) * min(1, max(0, h / .22)) if b < .35 else 0
    return z, crust


def patch(name, x0, x1, y0, y1, step, m, drop=0.0, hole=None):
    nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1
    V, C = [], []
    for j in range(ny):
        for i in range(nx):
            x, y = x0 + i * step, y0 + j * step
            z, c = ground(x, y)
            V.append((x, y, z - drop))
            C.append(c)
    F = []
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            if hole and hole[0] < V[a][0] and V[a + 1][0] < hole[1] and hole[2] < V[a][1] and V[a + nx][1] < hole[3]:
                continue
            F.append((a, a + 1, a + nx + 1, a + nx))
    o = mesh(name, V, F, m, True)
    q = o.data.attributes.new('crust', 'FLOAT', 'POINT')
    q.data.foreach_set('value', C)
    return o


# ---- things that stand

def mast(M, s, side, number, lit=True, open_box=False):
    """Six metres, leaning to the road; the lamp is low and hooded. The beacon burns from its own cell only when no current comes: what works is silent."""
    p, a = at(s, side * MAST_AT)
    B = Matrix.Translation(p) @ Matrix.Rotation(a + (0 if side < 0 else math.pi), 4, 'Z')  # +x looks to the road
    put = lambda x, y, z, rx=0, ry=0, rz=0: B @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    box((.9, .9, .22), M['dark'], put(0, 0, .06), .05)
    for x, y in ((-.34, -.34), (.34, -.34), (.34, .34), (-.34, .34)):
        tube(B @ Vector((x, y, .15)), B @ Vector((x, y, .23)), .035, M['steel'], 6)
    foot, top = Vector((0, 0, .15)), Vector((1.15, 0, 5.6))
    for y in (-.13, .13):
        tube(B @ (foot + Vector((-.05, y, 0))), B @ (top + Vector((0, y * .5, 0))), .055, M['pale'], 12, .035)
    for i in range(1, 9):
        q = foot.lerp(top, i / 9)
        box((.05, .26 * (1 - .5 * i / 9), .05), M['steel'], put(q.x, 0, q.z, 0, .2), .01)
    head = top + Vector((.62, 0, .12))
    tube(B @ top, B @ head, .04, M['pale'], 10)
    box((.74, .34, .09), M['dark'], put(head.x + .1, 0, head.z + .03, 0, .12), .03)
    box((.62, .25, .02), M['lamp'] if lit else M['off'], put(head.x + .1, 0, head.z - .028, 0, .12), 0)
    tube(B @ (top + Vector((0, 0, .0))), B @ (top + Vector((0, 0, .42))), .10, M['off'] if lit else M['amber'], 18)
    if lit:
        d = bpy.data.lights.new('lamp', 'SPOT')
        d.energy, d.spot_size, d.spot_blend, d.color, d.shadow_soft_size = 1500 * LAMP, 2.1, .35, (1.0, .80, .56), .16
        o = bpy.data.objects.new('lamp', d)
        o.matrix_world = B @ Matrix.Translation(head + Vector((.1, 0, -.08))) @ Matrix.Rotation(-.30, 4, 'Y')
        bpy.context.collection.objects.link(o)
    # The number, both ways along the road: the thread's letter, then hundreds of metres from «Горн».
    for sg in (-1, 1):
        box((.62, .03, .5), M['black'], put(.42, sg * .16, 2.5, 0, 0), .02)
        text(number, .34, M['ink'], put(.42, sg * .18, 2.5) @ Matrix.Rotation(math.pi if sg > 0 else 0, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    # The box at the hand's height, on the side away from the wheels.
    bx = -.30
    box((.24, .52, .74), M['paint'], put(bx, 0, 1.22), .03)
    if open_box:
        inside(M, put, bx, number)
    else:
        box((.03, .46, .66), M['paint'], put(bx - .13, 0, 1.22), .012)
        box((.05, .05, .16), M['orange'], put(bx - .165, .16, 1.22), .012)
        text(number, .13, M['inkd'], put(bx - .147, -.03, 1.38) @ Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    for y in (-.12, .12):
        hose([B @ Vector(q) for q in ((bx, y, .86), (bx, y, .5), (bx, y * 2.2, .27), (.2, y * 3.9, .24), (.86, y * 3.9, .12))], .028, M['hose'])


def inside(M, put, bx, number):
    """The open box: two fuses, a cut thread of cable, a lamp and four words."""
    face = bx - .125
    turn = Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    box((.02, .44, .64), M['black'], put(face + .012, 0, 1.22), .004)
    # The switch that takes the current off, between the two threads.
    tube(put(face, 0, 1.02).translation, put(face - .03, 0, 1.02).translation, .042, M['steel'], 24)
    box((.035, .024, .11), M['orange'], put(face - .045, 0, 1.02, -.6), .008)
    text('ТОК', .021, M['ink'], put(face - .002, 0, 1.085) @ turn)
    # The cover, swung to the left on its hinge.
    open_ = Matrix.Translation((face - .02, .285, 1.22)) @ Matrix.Rotation(.42, 4, 'Z')  # past the hinge, turned to the man
    lid = lambda x, y, z: B_ @ open_ @ Matrix.Translation((x, y, z))
    B_ = put(0, 0, 0)
    box((.03, .46, .66), M['paint'], lid(0, .235, 0), .012)
    box((.012, .38, .34), M['pale'], lid(-.02, .235, .09), .004)
    side = Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    for i, w in enumerate(('1  ПИТАНИЕ СНЯТЬ', '2  ВСТАВКУ НА СЕБЯ', '3  НОВУЮ ДО ЩЕЛЧКА', '4  ПИТАНИЕ ДАТЬ')):
        text(w, .031, M['inkd'], lid(-.028, .405, .205 - i * .075) @ side, 'LEFT')
    text(number, .07, M['ink'], put(face - .002, 0, 1.485) @ turn)
    text('ЭТА МАЧТА', .021, M['ink'], put(face - .002, .10, 1.425) @ turn)
    text('ДАЛЬШЕ · А18', .021, M['ink'], put(face - .002, -.10, 1.425) @ turn)
    for i, y in enumerate((.10, -.10)):
        box((.09, .1, .22), M['dark'], put(face - .03, y, 1.27), .012)
        box((.08, .07, .13), M['orange'] if i == 0 else M['burnt'], put(face - .085, y, 1.27), .014)
        box((.03, .1, .02), M['steel'], put(face - .135, y, 1.27), .006)
        box((.012, .024, .024), M['okay'] if i == 0 else M['fault'], put(face - .006, y, 1.397), .003)
        hose([put(face - .03, y, 1.16).translation, put(face - .06, y, 1.08).translation, put(face - .05, y * 1.2, 1.0).translation, put(face + .01, y * 1.2, .90).translation], .017, M['cable'] if i == 0 else M['hose'])


def refuge(M, s, lat, number):
    """A pressed capsule on legs for four people: the lock to the lay-by, tanks on the roof, spares under the floor."""
    p, a = at(s, lat)
    B = Matrix.Translation(p) @ Matrix.Rotation(a + math.pi, 4, 'Z')  # +x to the road, y along it
    L, W, H = 7.2, 3.0, 2.7
    lift = .75
    # The body: a rounded section pulled along y, with ribs.
    sec = []
    for i in range(32):
        t = i * math.tau / 32
        c, q = math.cos(t), math.sin(t)
        r = (abs(c) ** 4 + abs(q) ** 4) ** -.25
        sec.append((c * r * W / 2, q * r * H / 2 + H / 2 + lift))
    ys = [-L / 2, -L / 2 + .28, L / 2 - .28, L / 2]
    V, F = [], []
    for y, k in zip(ys, (.86, 1, 1, .86)):
        V += [B @ Vector((x * k, y, (z - lift - H / 2) * k + lift + H / 2)) for x, z in sec]
    for j in range(3):
        F += [(j * 32 + i, (j + 1) * 32 + i, (j + 1) * 32 + (i + 1) % 32, j * 32 + (i + 1) % 32) for i in range(32)]
    F += [tuple(range(32)), tuple(range(127, 95, -1))]
    o = mesh('body', V, F, M['pale'], True)
    o.modifiers.new('e', 'EDGE_SPLIT').split_angle = .6
    for y in (-2.7, -1.35, 0, 1.35, 2.7):
        V = [B @ Vector((x * k, y + d, (z - lift - H / 2) * k + lift + H / 2)) for d, k in ((-.11, 1.0), (-.08, 1.045), (.08, 1.045), (.11, 1.0)) for x, z in sec]
        F = [(j * 32 + i, (j + 1) * 32 + i, (j + 1) * 32 + (i + 1) % 32, j * 32 + (i + 1) % 32) for j in range(3) for i in range(32)]
        mesh('rib', V, F, M['orange'] if y == -2.7 else M['dark'], True)
    put = lambda x, y, z, rx=0, ry=0, rz=0: B @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    for y in (-2.7, 0, 2.7):
        for x in (-1.15, 1.15):
            tube(B @ Vector((x * .8, y, lift + .25)), B @ Vector((x * 1.25, y, .06)), .08, M['steel'], 12)
            tube(B @ Vector((x * 1.25, y, .0)), B @ Vector((x * 1.25, y, .08)), .26, M['dark'], 18)
    # The lock: a box out of the side, steps, a lit door.
    box((1.5, 2.1, 2.45), M['dark'], put(1.75, -.68, lift + 1.27), .12)
    box((.06, 1.16, 2.02), M['orange'], put(2.5, -.68, lift + 1.13), .05)
    box((.06, .98, 1.86), M['paint'], put(2.53, -.68, lift + 1.09), .05)
    box((.03, .4, .5), M['window'], put(2.565, -.68, lift + 1.5), .03)
    box((.05, .06, .34), M['steel'], put(2.60, -.32, lift + 1.05), .015)
    box((.05, 1.5, .1), M['lamp2'], put(2.5, -.68, lift + 2.32), .02)
    text('УКРЫТИЕ', .2, M['ink'], put(2.51, -.68, lift + 2.17) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    for i in range(4):
        box((.32, 1.3, .05), M['steel'], put(2.68 + i * .27, -.68, lift - .06 - i * .19), .01)
    for y in (-1.38, .02):
        tube(B @ Vector((2.55, y, lift + .95)), B @ Vector((3.55, y, .98)), .025, M['orange'], 10)
        tube(B @ Vector((3.55, y, .98)), B @ Vector((3.55, y, .05)), .025, M['orange'], 10)
    for y in (-L / 2 - .012, L / 2 + .012):  # the ends: the number for who drives up, a round way out
        turn = Matrix.Rotation(0 if y < 0 else math.pi, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
        text(number, 1.0, M['inkd'], put(.42 if y < 0 else -.42, y, lift + 1.72) @ turn)
        tube(B @ Vector((-.5 if y < 0 else .5, y * .985, lift + 1.0)), B @ Vector((-.5 if y < 0 else .5, y * 1.018, lift + 1.0)), .46, M['dark'], 28)
        tube(B @ Vector((-.5 if y < 0 else .5, y * 1.0, lift + 1.0)), B @ Vector((-.5 if y < 0 else .5, y * 1.028, lift + 1.0)), .36, M['orange'], 28)
    text(number, 1.05, M['inkd'], put(1.512, 2.02, lift + 1.45) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    # Windows, tanks, a mast for the radio.
    box((.05, .7, .42), M['window'], put(1.49, .98, lift + 1.75), .05)
    for i, y in enumerate((-1.9, -.65, .6)):
        tube(B @ Vector((-.35, y - .5, lift + H + .3)), B @ Vector((-.35, y + .5, lift + H + .3)), .34, M['tank'] if i else M['orange'], 24)
    tube(B @ Vector((-.9, 2.9, lift + H)), B @ Vector((-.9, 2.9, lift + H + 3.2)), .035, M['steel'], 8, .015)
    tube(B @ Vector((-.9, 2.9, lift + H + 3.2)), B @ Vector((-.9, 2.9, lift + H + 3.36)), .05, M['beacon'], 10)
    # Beside the steps: a rack of spare tiles and a reel of cable, the crew's store in the open.
    for i in range(7):
        up = tile_outline(True, .02)
        z = .16 + i * .075
        V = [put(2.6, 2.3, z) @ Vector((q.x, q.y, h)) for h in (0, THICK) for q in up]
        n = len(up)
        mesh('spare', V, [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)], M['tile'])
    for y in (1.95, 2.65):
        tube(B @ Vector((2.25, y, 0)), B @ Vector((2.25, y, 1.0)), .03, M['orange'], 8)
    tube(B @ Vector((2.6, 3.25, .5)), B @ Vector((2.6, 3.75, .5)), .22, M['cable'], 24)
    for y in (3.22, 3.78):
        tube(B @ Vector((2.6, y - .02, .5)), B @ Vector((2.6, y + .02, .5)), .48, M['orange'], 28)


def person(M, s, lat, face, z=0.0, bend=0.0):
    """A man in a suit, 1.86 m, for size only."""
    p, a = at(s, lat, z)
    B = Matrix.Translation(p) @ Matrix.Rotation(a + face, 4, 'Z')  # +y is where he looks
    q = lambda *v: B @ Vector(v)
    for x in (-.13, .13):
        tube(q(x, 0, .1), q(x * .9, .03, .52), .085, M['suit'], 14, .095)
        tube(q(x * .9, .03, .5), q(x * .8, 0, .95), .10, M['suit'], 14, .12)
        box((.13, .32, .12), M['black'], B @ Matrix.Translation((x, .05, .06)), .04)
    box((.46, .30, .62), M['suit'], B @ Matrix.Translation((0, 0, 1.22)), .12)
    box((.38, .24, .56), M['pale'], B @ Matrix.Translation((0, -.24, 1.28)), .06)
    box((.30, .05, .06), M['orange'], B @ Matrix.Translation((0, -.365, 1.42)), .01)
    for x in (-1, 1):
        tube(q(.27 * x, 0, 1.44), q(.33 * x, .10, 1.16), .068, M['suit'], 12)
        tube(q(.33 * x, .10, 1.16), q(.22 * x, .38, 1.22 + bend), .06, M['suit'], 12, .05)
        box((.09, .13, .08), M['black'], B @ Matrix.Translation((.21 * x, .43, 1.23 + bend)), .03)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=.165, location=q(0, .02, 1.70))
    bpy.context.object.data.materials.append(M['pale'])
    bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=.145, location=q(0, .058, 1.70))
    bpy.context.object.data.materials.append(M['visor'])
    bpy.ops.object.shade_smooth()


def truck(s, lat, back=False, lights=True):
    """The «Вол» of the game, its own shape and colours."""
    if 'truck' not in bpy.data.meshes:
        d = np.load(os.path.join(TRUCK, 'truck.npz'))
        surf = json.load(open(os.path.join(TRUCK, 'surfaces.json')))
        live = dict(paint='#e0ddd5', paint2='#3b444c', accent='#f2b52a', rim='#c6cace', inkAccent='#f2b52a')
        P = d['pos']
        me = bpy.data.meshes.new('truck')
        me.from_pydata([(float(x), float(-z), float(y)) for x, y, z in P], [], d['idx'].tolist())
        used = {}
        first = d['surf'][d['idx'][:, 0]]
        slot = []
        for k in first:
            k = int(k)
            if k not in used:
                n, c, r, m_ = surf[k] if k < len(surf) else ('dark', '#2b3036', .6, .1)
                glow = {'headL': (1, .93, .8), 'headR': (1, .93, .8), 'tailL': (1, .05, .02), 'tailR': (1, .05, .02), 'marker': (1, .45, .08), 'beacon': (1, .45, .08)}.get(n)
                used[k] = len(used)
                me.materials.append(mat('v_' + n, hexa(live.get(n, c)), r, m_, glow, {'headL': 40, 'headR': 40}.get(n, 9) if glow else 0))
            slot.append(used[k])
        me.polygons.foreach_set('material_index', slot)
        me.update()
    o = bpy.data.objects.new('truck', bpy.data.meshes['truck'])
    p, a = at(s, lat)
    R = Matrix.Translation(p) @ Matrix.Rotation(a + (math.pi if back else 0), 4, 'Z')
    o.matrix_world = R
    bpy.context.collection.objects.link(o)
    if lights:
        for x in (-.95, .95):
            d = bpy.data.lights.new('head', 'SPOT')
            d.energy, d.spot_size, d.spot_blend, d.color, d.shadow_soft_size = 5200 * LAMP, .8, .6, (1, .94, .84), .08
            q = bpy.data.objects.new('head', d)
            q.matrix_world = R @ Matrix.Translation((x, 4.75, 1.05)) @ Matrix.Rotation(math.pi / 2 - .07, 4, 'X')
            bpy.context.collection.objects.link(q)


# ---- put together

bpy.ops.wm.read_factory_settings(use_empty=True)
NIGHT = 'night' in VIEWS and len(VIEWS) == 1
LAMP = 5.0 if NIGHT else 1.2
M = {
    'dust': regolith(), 'berm': regolith(True), 'tile': glass(),
    'pale': mat('pale', (.55, .54, .51), .5, .05), 'paint': mat('paint', (.42, .42, .40), .45, .1), 'dark': mat('dark', (.045, .05, .056), .55, .3),
    'black': mat('black', (.012, .013, .015), .6), 'steel': mat('steel', (.30, .31, .33), .38, .85), 'orange': mat('orange', (.62, .17, .025), .45),
    'tank': mat('tank', (.60, .60, .58), .3, .2), 'hose': mat('hose', (.02, .021, .023), .6), 'cable': mat('cable', (.55, .22, .03), .5),
    'ink': mat('ink', (.8, .8, .77), .5), 'inkd': mat('inkd', (.03, .033, .037), .5), 'burnt': mat('burnt', (.05, .03, .02), .8),
    'lamp': mat('lamp', (1, 1, 1), .5, 0, (1, .82, .58), 30), 'lamp2': mat('lamp2', (1, 1, 1), .5, 0, (1, .82, .58), 14), 'off': mat('off', (.05, .05, .05), .3),
    'amber': mat('amber', (.9, .3, .02), .4, 0, (1, .24, .012), 1.5), 'beacon': mat('beacon', (.6, .25, .03), .4, 0, (1, .42, .06), 26), 'window': mat('window', (.3, .2, .1), .2, 0, (1, .70, .38), 5),
    'okay': mat('okay', (.05, .4, .1), .4, 0, (.15, 1, .35), 9), 'fault': mat('fault', (.4, .03, .02), .4, 0, (1, .08, .03), 12),
    'suit': mat('suit', (.10, .125, .155), .85), 'visor': mat('visor', (.02, .02, .025), .08, .6),
}

FAR = 230 if NIGHT else 150
patch('near', -46, 46, -14 if not NIGHT else 80, FAR, .22 if not FAST else .5, M['berm'])
patch('middle', -210, 170, FAR - 2, 420, 1.0, M['berm'])
patch('left', -210, -45, -14, FAR - 1, 1.0, M['dust'])
patch('right', 45, 210, -14, FAR - 1, 1.0, M['dust'])

src = [strip('strip%d' % i, M['tile'], M['dust'], ROWS, -ROWS / 2, b) for i, b in enumerate(((), (), ((14, 7), (14, 8), (13, 8)), ()))]
for q in src:
    q.location = (0, -500, 0)
lay_by = strip('bay', M['tile'], M['dust'], 7, 0)
lay_by.location = (0, -520, 0)
for i in range(-2, int(LEN / 6)):
    lay(src[2] if i == 9 else src[random.choice((0, 1, 3))], i * 6)
for i in range(6):
    # The rows of a lay-by go on where the road's own rows end.
    p, a = at(POCKET[0] + i * 6, HALF + POCKET_W)
    o = lay_by.copy()
    o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'Z')
    bpy.context.collection.objects.link(o)

# Masts: every 50 m, by turns left and right. The left ones hang on thread А, the right ones on thread Б.
BREAK = 100 if NIGHT else 1e9
FIRST = 24
for i in range(0, 8):
    s, side = FIRST + i * MAST_STEP, -1 if i % 2 == 0 else 1
    if side > 0 and POCKET[0] - 8 < s < POCKET[1] + 8:
        s = POCKET[1] + 12
    mast(M, s, side, '%s%d' % ('АБ'[i % 2], 17 + i // 2), lit=not (side < 0 and s > BREAK), open_box=(i == 0 and 'hand' in VIEWS))
# The trays of the two threads, behind the berms.
for side in (-1, 1):
    s = -8.0
    while s < FAR:
        lat = side * (MAST_AT - .85)  # between the berm and the masts: the far side stays free for a man
        if not (side > 0 and POCKET[0] - 9 < s < POCKET[1] + 9):
            p, a = at(s, lat, .06)
            box((.42, 1.94, .24), M['paint'] if int(s / 2) % 5 else M['orange'], Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'Z'), .03)
        s += 2.0

refuge(M, 60, HALF + POCKET_W + 4.6, '17')
truck(47 if not NIGHT else 64, HALF + POCKET_W / 2 if not NIGHT else HALF / 2)
truck(150 if not NIGHT else 205, -HALF / 2, back=True)
person(M, 54.6, HALF + POCKET_W - .5, math.pi / 2 + 2.2)
if 'hand' not in VIEWS:
    person(M, FIRST, -(MAST_AT + 1.15), -math.pi / 2)

sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = (4.4 if not NIGHT else 0, .0093, (1, .97, .93))
so = bpy.data.objects.new('sun', sun)
az, el = math.radians(78), math.radians(13)  # to the left of the way ahead, low
d = Vector((-math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
so.matrix_world = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
bpy.context.collection.objects.link(so)
w = bpy.data.worlds.new('w')
bpy.context.scene.world = w
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.45, .55, .75, 1)
lp, mul = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMath')  # the sky itself stays black
mul.operation, mul.inputs[1].default_value = 'MULTIPLY', .02 if not NIGHT else .010
w.node_tree.links.new(lp.outputs['Is Diffuse Ray'], mul.inputs[0])
w.node_tree.links.new(mul.outputs['Value'], bg.inputs[1])

sc = bpy.context.scene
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
sc.cycles.samples = 48 if FAST else 220
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 5
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.render.resolution_percentage = 60 if FAST else 100
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 90


def shoot(name, eye, look, fov, exposure=0.0):
    c = bpy.data.cameras.new(name)
    c.angle, c.clip_start, c.clip_end = math.radians(fov), .03, 3000
    o = bpy.data.objects.new(name, c)
    o.matrix_world = Matrix.Translation(eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    bpy.context.collection.objects.link(o)
    sc.camera = o
    sc.view_settings.exposure = exposure
    sc.render.filepath = os.path.join(OUT, 'road-%s.jpg' % name)
    bpy.ops.render.render(write_still=True)
    print('SHOT', name)


if 'cab' in VIEWS:  # the lights of one's own car, seen from its seat
    for x in (-.95, .95):
        d = bpy.data.lights.new('own', 'SPOT')
        d.energy, d.spot_size, d.spot_blend, d.color, d.shadow_soft_size = 7000, .95, .8, (1, .94, .84), .08
        q = bpy.data.objects.new('own', d)
        q.matrix_world = Matrix.Translation(at(6.2, HALF / 2 + x, 1.05)[0]) @ Matrix.Rotation(math.pi / 2 - .09, 4, 'X')
        bpy.context.collection.objects.link(q)
for v in VIEWS:
    if v == 'cab':
        shoot('cab', at(4, HALF / 2, 2.42)[0], at(70, .4, 1.0)[0], 72, 1.0)
    if v == 'walk':
        shoot('walk', at(73.5, HALF + .2, 1.72)[0], at(57.5, HALF + POCKET_W + 2.2, 1.45)[0], 70, .4)
    if v == 'hand':
        e = at(FIRST, -(MAST_AT + 1.18), 1.62)[0]
        shoot('hand', e + Vector((-.14, .16, .02)), at(FIRST, -MAST_AT, 1.14)[0] + Vector((0, .22, 0)), 70, .5)
    if v == 'night':
        shoot('night', at(93, HALF / 2 - .4, 2.6)[0], at(170, -2.6, 1.9)[0], 62, 1.2)
