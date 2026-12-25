"""Hard-surface parts for the drafts of the Moon: rounded edges, crowned shells, real fasteners. All of it is form: no picture and no
noise lies on a surface, a colour is one clean colour (Alex, 25 December: «Подними качество и полигоны. Текстуры наоборот убери»).

Everything of one surface goes into one mesh. A frame F is a 4x4 matrix; a wall's frame has x along it, y up it, z out of it.
DETAIL says for whom it is built: 2 for whoever stands beside it, 1 for thirty metres, 0 for the horizon. The same script gives all three.
"""
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

R = random.Random(17)
T, ROT = Matrix.Translation, Matrix.Rotation


def move(x=0, y=0, z=0):
    return T((x, y, z))


def spin(a, axis='Z'):
    return ROT(a, 4, axis)


WALL = spin(math.pi / 2, 'X')  # a wall that looks to -y: x along, y up, z out


def hexa(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c < .04045 else ((c + .055) / 1.055) ** 2.4 for c in v)


# name: colour, roughness, metal, how much its edges are worn, how much dust lies on it
SURF = {
    'white': ('#c9c7bf', .46, .0, .8, .5), 'grey': ('#7d8388', .5, .1, .7, .5), 'slate': ('#42474c', .5, .15, .8, .5), 'ochre': ('#b5702a', .5, .0, .9, .5),
    'army': ('#66705f', .55, .05, 1., .6), 'army2': ('#4a5248', .55, .05, 1., .6), 'bronze': ('#6f5a45', .5, .55, .7, .8), 'bronze2': ('#8a7a66', .55, .35, .8, .8),
    'dark': ('#23272c', .55, .4, .5, .3), 'black': ('#0c0e10', .7, .1, .0, .2), 'steel': ('#8b9096', .36, .85, .0, .2), 'brass': ('#a08045', .38, .85, .0, .2),
    'rubber': ('#17191b', .8, .0, .0, .5), 'cable': ('#8c4a1c', .6, .0, .0, .5), 'cloth': ('#8f8a7c', .95, .0, .0, .8), 'slab': ('#4a4a4a', .82, .0, .0, .5),
    'under': ('#15171a', .50, .10, .0, .30), 'visor': ('#0a121b', .05, .55, .0, .0), 'rust': ('#8a3f1c', .55, .1, 1., .6), 'hull': ('#a39d90', .5, .35, 1., .7),
    'glass': ('#070b0e', .05, .2, .0, .15), 'ore': ('#5a3524', .9, .05, .0, .3), 'inked': ('#1c2024', .6, .0, .0, .0),
    'fabric': ('#b4b1a7', .92, .0, .0, 1.), 'fabric2': ('#54585c', .9, .0, .0, .9), 'gold': ('#c9882f', .07, 1., .0, .0), 'glassy': ('#0d0e10', .26, .0, .4, .55),
    'metal': ('#5c6166', .42, .5, .5, .0), 'padding': ('#a39a88', .78, .0, .0, .0), 'padding2': ('#3d4348', .72, .0, .3, .0), 'board': ('#34383b', .42, .1, .6, .0), 'enamel': ('#cfcabd', .22, .0, .3, .0),
    'broth': ('#a8521a', .12, .0, .0, .0), 'leaf': ('#4c7a35', .55, .0, .0, .0), 'quilt': ('#3d4a50', .95, .0, .0, .0), 'sheet': ('#aca595', .95, .0, .0, .0), 'curtain': ('#4a5a50', .95, .0, .0, .0),
    'face': ('#8d6852', .52, .0, .0, .0), 'hair': ('#231a14', .85, .0, .0, .0), 'overall': ('#46525c', .92, .0, .0, .0), 'knit': ('#43201a', .97, .0, .0, .0), 'vest': ('#5c6350', .85, .0, .0, .0),
    'lip': ('#8a5248', .42, .0, .0, .0), 'nail': ('#b08a78', .30, .0, .0, .0), 'strap': ('#23282c', .80, .0, .0, .0), 'eyeball': ('#d8d2c8', .12, .0, .0, .0), 'iris': ('#4a3a26', .25, .0, .0, .0),
    'hv': ('#c25a18', .55, .0, .0, .3), 'red_paint': ('#a82a1a', .40, .0, .6, .2), 'water': ('#4f9fc4', .15, .0, .0, .0), 'murk': ('#7a6a48', .25, .0, .0, .0), 'lane': ('#bdb8a8', .85, .0, .0, .9), 'lane_y': ('#b98a22', .85, .0, .0, .9),
}
GLOW = {'warm': ('#ffc58a', 9), 'cold': ('#cfe4ff', 9), 'amber': ('#ff7a18', 5), 'red': ('#ff2a18', 4), 'green': ('#54ff9a', 3), 'cyan': ('#58d8ff', 3.2), 'inside': ('#ffb878', 2.2), 'ember': ('#ff4a14', 1.3), 'slat': ('#ffd9a8', 7), 'plasma': ('#7fd4ff', 26), 'port': ('#ffe2b8', 6), 'sign': ('#fff0d8', 2.6), 'way': ('#8fe0a8', .55), 'melt': ('#ffa21c', 3.2), 'hot1': ('#ff6a08', .95), 'hot2': ('#f23c04', .46), 'hot3': ('#c82003', .19), 'hot4': ('#7a1002', .07)}


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    n, l, b = t.nodes, t.links, t.nodes['Principled BSDF']
    if name == 'pane':       # a window one can see through: a thin shine over nothing
        a, g, x, w, f = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeBsdfGlossy'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeLayerWeight'), n.new('ShaderNodeMapRange')
        a.inputs['Color'].default_value = (.80, .86, .88, 1)
        g.inputs['Roughness'].default_value = .03
        w.inputs['Blend'].default_value = .5
        for k, v in (('From Min', .55), ('From Max', 1), ('To Min', .015), ('To Max', .35)):
            f.inputs[k].default_value = v
        l.new(w.outputs['Facing'], f.inputs['Value'])
        l.new(f.outputs['Result'], x.inputs['Fac'])
        l.new(a.outputs['BSDF'], x.inputs[1])
        l.new(g.outputs['BSDF'], x.inputs[2])
        l.new(x.outputs['Shader'], n['Material Output'].inputs['Surface'])
        return m
    if name == 'cornea':     # clear, only its shine is seen
        a, g, x, w = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeBsdfGlossy'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeFresnel')
        g.inputs['Roughness'].default_value, w.inputs['IOR'].default_value = .02, 1.38
        l.new(w.outputs['Fac'], x.inputs['Fac'])
        l.new(a.outputs['BSDF'], x.inputs[1])
        l.new(g.outputs['BSDF'], x.inputs[2])
        l.new(x.outputs['Shader'], n['Material Output'].inputs['Surface'])
        return m
    if name == 'steam':
        a, g, x = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeEmission'), n.new('ShaderNodeMixShader')
        g.inputs['Color'].default_value, g.inputs['Strength'].default_value, x.inputs['Fac'].default_value = (1, .92, .82, 1), .35, .10
        l.new(a.outputs['BSDF'], x.inputs[1])
        l.new(g.outputs['Emission'], x.inputs[2])
        l.new(x.outputs['Shader'], n['Material Output'].inputs['Surface'])
        return m
    if name in GLOW:
        c, p = GLOW[name]
        b.inputs['Base Color'].default_value = (*hexa(c), 1) if not name.startswith(('melt', 'hot')) else (.02, .02, .02, 1)      # what is hot shines, it does not reflect
        b.inputs['Emission Color'].default_value = (*hexa(c), 1)
        b.inputs['Emission Strength'].default_value = p
        return m
    c, rough, metal, _, _ = SURF[name]
    b.inputs['Base Color'].default_value = (*hexa(c), 1)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    if name in PAINT:        # a coat of lacquer over the paint
        b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = .30, .16
    elif name in CLOTH:      # threads that stand up catch the light at the edge
        b.inputs['Sheen Weight'].default_value, b.inputs['Sheen Roughness'].default_value = .35, .45
    elif name in FLESH:
        b.inputs['Subsurface Weight'].default_value, b.inputs['Subsurface Radius'].default_value, b.inputs['Subsurface Scale'].default_value = .22, (1.0, .32, .18), .010
        b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = .12, .38
    return m


PAINT = {'white', 'grey', 'slate', 'ochre', 'army', 'army2', 'rust', 'hull', 'red_paint', 'enamel', 'board'}
CLOTH = {'cloth', 'fabric', 'fabric2', 'padding', 'padding2', 'quilt', 'sheet', 'curtain', 'overall', 'knit', 'vest', 'strap'}
FLESH = {'face', 'lip', 'nail'}


# ---- one heap of corners for each surface

INK = ['']        # where ink.py has drawn the marks and the screens
_SIZES = {}


def _picture(name):
    if not _SIZES:
        import json
        import os
        _SIZES.update(json.load(open(os.path.join(INK[0], 'sizes.json'))))
    return _SIZES[name]


def _ink(name, lit):
    m = bpy.data.materials.get('ink ' + name)
    if m:
        return m
    import os
    m = bpy.data.materials.new('ink ' + name)
    m.use_nodes = True
    n, l, b = m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']
    t = n.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(os.path.join(INK[0], name + '.png'), check_existing=True)
    t.extension = 'EXTEND'
    l.new(t.outputs['Color'], b.inputs['Base Color'])
    if lit:
        l.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = lit
        b.inputs['Roughness'].default_value = .42
        return m
    b.inputs['Roughness'].default_value = .42
    l.new(t.outputs['Alpha'], b.inputs['Alpha'])
    return m


def sheet(name, F, w=None, h=None, lit=0.0):
    """A picture of ink.py on a face: F is the middle of it, x to the right hand of who reads, y up, z to him."""
    if not INK[0]:
        return None
    a, b = _picture(name)
    if w and not h:
        a, b = w, b * w / a
    elif w:
        a, b = w, h
    me = bpy.data.meshes.new('ink')
    me.from_pydata([(-a / 2, -b / 2, 0), (a / 2, -b / 2, 0), (a / 2, b / 2, 0), (-a / 2, b / 2, 0)], [], [(0, 1, 2, 3)])
    u = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        u.data[i].uv = c
    me.materials.append(_ink(name, lit))
    o = bpy.data.objects.new('ink', me)
    o.matrix_world = F
    o.visible_shadow = False
    o['ink'] = 1
    bpy.context.collection.objects.link(o)
    return o


def mark(name, F, w=None, h=None):
    return sheet(name, F @ move(0, 0, .0025), w, h)


def display(name, F, w=None, lit=1.5, frame_=.014):
    """A screen that works: a dark tray, the picture of ink.py behind a hard glass."""
    if not INK[0]:
        return
    a, b = _picture('scr_' + name)
    if w:
        a, b = w, b * w / a
    prism('dark', cut(a + 2 * frame_, b + 2 * frame_, min(a, b) * .10), -.014, .004, F)
    prism('black', cut(a + frame_ * .6, b + frame_ * .6, min(a, b) * .05), .003, .0045, F)
    sheet('scr_' + name, F @ move(0, 0, .0062), a, b, lit)


DETAIL = [2]

HEAP = {}
LIGHTS = []      # lamps that belong to a thing: kind, frame, power, colour, size; the scene lights them
STAGE = [0]      # which stage of the base is being built now
TAKEN = {}       # by stage, for the drawing


CLIP = [None]    # for the opened drawings: tells of the middle of a face whether it is drawn


def put(m, V, faces, F=None, smooth=False, own=None):
    V = np.asarray(V, float)
    if CLIP[0]:
        faces = [f for f in faces if CLIP[0](V[list(f)].mean(0))]
    if F is not None:
        a = np.array(F)
        V = V @ a[:3, :3].T + a[:3, 3]
        if np.linalg.det(a[:3, :3]) < 0:
            faces = [f[::-1] for f in faces]
    h = HEAP.setdefault((m, STAGE[0]), dict(v=[], f=[], s=[], o=[], n=0))
    h['v'].append(V)
    h['f'] += [tuple(i + h['n'] for i in f) for f in faces]
    h['s'] += [smooth] * len(faces)
    h['o'] += [R.random() if own is None else own] * len(V)
    h['n'] += len(V)


def _template():
    sg = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    ix = {(s, a): i * 3 + a for i, s in enumerate(sg) for a in range(3)}
    F = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            q = []
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                k = [0, 0, 0]
                k[a], k[b], k[c] = s, u, v
                q.append(ix[(tuple(k), a)])
            F.append(q if s > 0 else q[::-1])
        for u in (-1, 1):
            for v in (-1, 1):
                k0, k1 = [0, 0, 0], [0, 0, 0]
                k0[a], k1[a] = -1, 1
                k0[b] = k1[b] = u
                k0[c] = k1[c] = v
                q = [ix[(tuple(k0), b)], ix[(tuple(k1), b)], ix[(tuple(k1), c)], ix[(tuple(k0), c)]]
                F.append(q if u * v < 0 else q[::-1])
    for s in sg:
        q = [ix[(s, 0)], ix[(s, 1)], ix[(s, 2)]]
        F.append(q if s[0] * s[1] * s[2] > 0 else q[::-1])
    return np.array(sg, float), F


SG, BOXF = _template()


def _round_template(n):
    """A block whose edges are quarter rounds: for each corner a patch of (n + 1)^2 points, given as the corner's sign and a direction."""
    sg = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    key, S, D, F = {}, [], [], []

    def at(s, i, j):
        """The point (i, j) of the corner's patch: i from x to y, j up to z."""
        a, b = i / n * math.pi / 2, j / n * math.pi / 2
        d = (math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))
        k = (s, i if j < n else 0, j)
        if k not in key:
            key[k] = len(S)
            S.append(s)
            D.append(tuple(p * q for p, q in zip(s, d)))
        return key[k]

    def face(q, s):
        F.append(tuple(q) if s > 0 else tuple(q[::-1]))
    for s in sg:
        o = s[0] * s[1] * s[2]
        for i in range(n):
            for j in range(n):
                q = [at(s, i, j), at(s, i + 1, j), at(s, i + 1, j + 1), at(s, i, j + 1)]
                q = [v for k, v in enumerate(q) if v not in q[:k]]
                face(q, o)
    for x in (-1, 1):         # edges along z, then along y, then along x
        for y in (-1, 1):
            for i in range(n):
                face([at((x, y, -1), i, 0), at((x, y, -1), i + 1, 0), at((x, y, 1), i + 1, 0), at((x, y, 1), i, 0)], x * y)
    for x in (-1, 1):
        for z in (-1, 1):
            for j in range(n):
                face([at((x, -1, z), 0, j), at((x, 1, z), 0, j), at((x, 1, z), 0, j + 1), at((x, -1, z), 0, j + 1)], x * z)
    for y in (-1, 1):
        for z in (-1, 1):
            for j in range(n):
                face([at((1, y, z), n, j), at((-1, y, z), n, j), at((-1, y, z), n, j + 1), at((1, y, z), n, j + 1)], y * z)
    for x in (-1, 1):         # the six flats
        face([at((x, -1, -1), 0, 0), at((x, 1, -1), 0, 0), at((x, 1, 1), 0, 0), at((x, -1, 1), 0, 0)], x)
    for y in (-1, 1):
        face([at((1, y, -1), n, 0), at((-1, y, -1), n, 0), at((-1, y, 1), n, 0), at((1, y, 1), n, 0)], y)
    for z in (-1, 1):
        face([at((-1, -1, z), 0, n), at((1, -1, z), 0, n), at((1, 1, z), 0, n), at((-1, 1, z), 0, n)], z)
    return np.array(S, float), np.array(D), F


ROUND = {}


def box(m, size, F, c=.012, own=None):
    """A block round the frame's origin with rounded edges."""
    h = np.array(size) / 2
    c = min(c, h.min() * .8)
    if DETAIL[0] > 1 and c > .0006:
        n = 2 if max(size) < .05 else 3 if c < .03 else 5
        if n not in ROUND:
            ROUND[n] = _round_template(n)
        sg, d, f = ROUND[n]
        put(m, sg * (h - c) + d * c, f, F, True, own)
        return
    V = np.repeat(SG * h, 3, 0)
    for a in range(3):
        for b in range(3):
            if a != b:
                V[a::3, b] -= SG[:, b] * c
    put(m, V, BOXF, F, own=own)


def slab(m, x0, x1, y0, y1, z0, z1, F, c=.012, own=None):
    box(m, (x1 - x0, y1 - y0, z1 - z0), F @ move((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, own)


def ccw(P):
    n = len(P)
    a = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)) / 2
    return ([tuple(p) for p in P] if a > 0 else [tuple(p) for p in P[::-1]]), abs(a)


def fillet(P, r, n=4, d=0.0):
    """An outline (against the clock) drawn in by d, its corners rounded by r. For one P the number of points does not depend on r and d."""
    k = len(P)
    out = []
    Q = inset(P, d) if d else P
    for i in range(k):
        a, b, c = Vector(P[i - 1]), Vector(P[i]), Vector(P[(i + 1) % k])
        u, v = (b - a), (c - b)
        if u.length < 1e-7 or v.length < 1e-7:
            continue
        lu, lv = u.length, v.length
        u, v = u / lu, v / lv
        t = math.atan2(u.x * v.y - u.y * v.x, u.dot(v))
        q = Vector(Q[i])
        if abs(t) < .42:                 # it is a point of a curve already
            out.append(tuple(q))
            continue
        e = min(r * abs(math.tan(t / 2)), .46 * lu, .46 * lv)
        R_ = e / abs(math.tan(t / 2))
        R_ = max(1e-5, R_ - d if t > 0 else R_ + d)
        e = R_ * abs(math.tan(t / 2))
        p0 = q - u * e
        s = 1 if t > 0 else -1
        o = p0 + Vector((-u.y, u.x)) * R_ * s
        for j in range(n + 1):
            w = t * j / n
            z = p0 - o
            out.append((o.x + z.x * math.cos(w) - z.y * math.sin(w), o.y + z.x * math.sin(w) + z.y * math.cos(w)))
    return out


def stack(m, rings, F, bottom=True, top=True):
    """Rings of the same number of points, one over the other: walls between them, caps at the ends."""
    n = len(rings[0])
    V = [v for g in rings for v in g]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)]
    if bottom:
        f.append(tuple(range(n))[::-1])
    if top:
        f.append(tuple(range(len(V) - n, len(V))))
    put(m, V, f, F, True)


def quarter(k):
    """A quarter round in k steps: how far in, how far up, from the flat to the wall."""
    return [(1 - math.sin(i / k * math.pi / 2), 1 - math.cos(i / k * math.pi / 2)) for i in range(k + 1)]


def prism(m, P, z0, z1, F, smooth=False, r=None):
    """A flat outline pulled from z0 to z1, its rims and corners rounded."""
    P, area = ccw(P)
    n = len(P)
    if z1 < z0:
        z0, z1 = z1, z0
    t = z1 - z0
    if DETAIL[0] > 1 and t > .0045:
        per = sum(math.dist(P[i], P[(i + 1) % n]) for i in range(n))
        thick = 2 * area / per
        b = min(.25 * t, .16 * thick, .05) if r is None else min(r, .45 * t, .45 * thick)
        b = min(b, .007 + .02 * thick)
        e = min(thick * .30, .010 + .05 * thick)
        k = 2 if t < .03 else 3
        q = quarter(k)
        G = [[(x, y, z0 + b * v) for x, y in fillet(P, e, 4, b * u)] for u, v in q] + [[(x, y, z1 - b * v) for x, y in fillet(P, e, 4, b * u)] for u, v in q[::-1]]
        stack(m, G, F)
        return
    put(m, [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P], [tuple(range(n))[::-1], tuple(range(n, 2 * n))], F)
    put(m, [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], F, smooth)


def rim(m, P, w, z0, z1, F, r=None, rin=None, b=None):
    """A frame round an opening: the outline P (against the clock or not), w wide inwards, from z0 to z1, all its edges rounded."""
    P, area = ccw(P)
    r = w * .9 if r is None else r
    rin = r if rin is None else rin
    t = z1 - z0
    b = min(.30 * t, .30 * w) if b is None else b
    n = 7
    q = quarter(3)
    out = lambda d: fillet(P, r, n, d)
    I = inset(P, w)
    ins = lambda d: fillet(I, rin, n, -d) if d else fillet(I, rin, n)
    G = [[(x, y, z0 + b * v) for x, y in out(b * u)] for u, v in q] + [[(x, y, z1 - b * v) for x, y in out(b * u)] for u, v in q[::-1]]
    G += [[(x, y, z1 - b * v) for x, y in ins(b * u)] for u, v in q] + [[(x, y, z0 + b * v) for x, y in ins(b * u)] for u, v in q[::-1]]
    k = len(G[0])
    V = [v for g in G for v in g]
    f = [(j * k + i, j * k + (i + 1) % k, ((j + 1) % len(G)) * k + (i + 1) % k, ((j + 1) % len(G)) * k + i) for j in range(len(G)) for i in range(k)]
    put(m, V, f, F, True)


def tube(m, p, q, r, F=None, n=12, r2=None, caps=True):
    p, q = Vector(p), Vector(q)
    L = (q - p).length
    if L < 1e-7:
        return
    rot = (q - p).to_track_quat('Z', 'Y').to_matrix()
    r2 = r if r2 is None else r2
    fine = DETAIL[0] > 1
    big = max(r, r2)
    if fine and not (n <= 6 and big < .05):        # a bolt keeps its six sides, all else is round
        n = max(n, 14 if big < .006 else 20 if big < .02 else 28 if big < .06 else 40 if big < .25 else 64)
    ring = [(math.cos(i * math.tau / n), math.sin(i * math.tau / n)) for i in range(n)]
    if fine and caps and min(r, r2) > .0025 and L > .004:
        b = min(.16 * min(r, r2), .22 * L, .012)
        w = quarter(2 if big < .02 else 3)
        S = [(r - b * u, b * v) for u, v in w] + [(r2 - b * u, L - b * v) for u, v in w[::-1]]
        V = [tuple(p + rot @ Vector((k * a, k * c, z))) for k, z in S for a, c in ring]
        f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(S) - 1) for i in range(n)]
        put(m, V, f + [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))], F, True)
        return
    V = [tuple(p + rot @ Vector((r * a, r * b, 0))) for a, b in ring] + [tuple(q + rot @ Vector((r2 * a, r2 * b, 0))) for a, b in ring]
    put(m, V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], F, True)
    if caps:
        put(m, V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))], F)


def hose(m, P, r, F=None, n=8, k=8):
    """A bent line through the points."""
    P = [Vector(p) for p in P]
    if DETAIL[0] > 1:
        n = max(n, 8 if r < .003 else 12 if r < .012 else 18 if r < .04 else 28)
        k = max(k, 10) if k > 1 else k
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    L = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(k):
            t = j / k
            L.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    L.append(P[-2])
    # The ring is carried along the line without a twist.
    d = (L[1] - L[0]).normalized()
    u = d.orthogonal().normalized()
    V, Fc = [], []
    for i, p in enumerate(L):
        e = (L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)])
        e = e.normalized() if e.length > 1e-9 else d
        u = (u - e * u.dot(e)).normalized()
        w = e.cross(u)
        d = e
        V += [tuple(p + (u * math.cos(j * math.tau / n) + w * math.sin(j * math.tau / n)) * r) for j in range(n)]
    for i in range(len(L) - 1):
        Fc += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    put(m, V, Fc + [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))], F, True)


def dense(rings, ku=4, kv=4, closed=True):
    """The same body with ku times more points round it and kv times more rings: a curve through every point that was given."""
    def curve(P, k, loop):
        n = len(P)
        out = []
        for i in range(n if loop else n - 1):
            a, b, c, d = (P[(i + q) % n] if loop else P[min(max(i + q, 0), n - 1)] for q in (-1, 0, 1, 2))
            for j in range(k):
                t = j / k
                out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        if not loop:
            out.append(P[-1])
        return np.array(out)
    A = np.array([curve(np.array(g, float), ku, closed) for g in rings])
    A = np.array([curve(A[:, i], kv, False) for i in range(A.shape[1])]).transpose(1, 0, 2)
    return [[tuple(v) for v in g] for g in A]


def loft(m, rings, F=None, closed=True, smooth=False, caps=False):
    n = len(rings[0])
    V = [v for r in rings for v in r]
    q = n if closed else n - 1
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(q)]
    put(m, V, f, F, smooth or DETAIL[0] > 1)
    if caps:
        put(m, V, [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))], F)


FONT = {}


def text(body, size, m, F, align='CENTER'):
    if not FONT:
        FONT['f'] = bpy.data.fonts.load('C:/Windows/Fonts/bahnschrift.ttf')
    c = bpy.data.curves.new('text', 'FONT')
    c.body, c.size, c.font, c.align_x, c.align_y, c.extrude = body, size, FONT['f'], align, 'CENTER', .0004
    c.space_character = 1.12
    c.materials.append(material(m))
    o = bpy.data.objects.new('text', c)
    o.matrix_world = F
    bpy.context.collection.objects.link(o)
    TAKEN.setdefault(STAGE[0], []).append(o)
    return o


def pour():
    """Turn the heaps into objects."""
    for (m, stage), h in HEAP.items():
        me = bpy.data.meshes.new(f'{m}_{stage}')
        me.from_pydata(np.concatenate(h['v']).tolist(), [], h['f'])
        me.materials.append(material(m))
        me.polygons.foreach_set('use_smooth', h['s'])
        a = me.attributes.new('own', 'FLOAT', 'POINT')
        a.data.foreach_set('value', h['o'])
        o = bpy.data.objects.new(me.name, me)
        bpy.context.collection.objects.link(o)
        if DETAIL[0] > 1:        # flats stay flat, only the rounds turn the light: as a game engine would have it
            me.set_sharp_from_angle(angle=math.radians(40 if m not in CLOTH and m not in FLESH else 100))
            w = o.modifiers.new('n', 'WEIGHTED_NORMAL')
            w.keep_sharp, w.weight, w.mode = True, 50, 'FACE_AREA'
        TAKEN.setdefault(stage, []).append(o)
    HEAP.clear()


# ---- the skin of a wall

def settle():
    """The marks go down on what is under them: a panel is bent, paint lies on it without a gap."""
    ink = [o for o in bpy.data.objects if o.get('ink') and not o.data.materials[0].name.startswith('ink scr_') and not o.get('down')]
    for o in ink:
        o.hide_viewport = True
    bpy.context.view_layer.update()
    g = bpy.context.evaluated_depsgraph_get()
    sc = bpy.context.scene
    for o in ink:
        M = o.matrix_world
        n = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
        w, h = max(v.co.x for v in o.data.vertices), max(v.co.y for v in o.data.vertices)
        a, b = max(2, min(24, int(w / .012))), max(2, min(24, int(h / .012)))
        P, U, D = [], [], np.zeros((b + 1, a + 1))
        for j in range(b + 1):
            for i in range(a + 1):
                s, t = i / a, j / b
                p = M @ Vector(((2 * s - 1) * w, (2 * t - 1) * h, 0))
                hit, q, *_ = sc.ray_cast(g, p + n * .020, -n, distance=.045)
                D[j, i] = (q - p).dot(n) if hit else -1
                P.append(p)
                U.append((s, t))
        on = D > -.5
        mid = float(np.median(D[on])) if on.any() else 0.0
        D[~on] = mid
        if max(np.abs(np.diff(D, axis=0)).max(), np.abs(np.diff(D, axis=1)).max()) > .0035:      # over a seam or a bolt it stays a flat plate
            D[:] = max((v for v in D.ravel() if abs(v - mid) < .005), default=mid)
        V = [tuple(p + n * (d + .0011)) for p, d in zip(P, D.ravel())]
        f = [(j * (a + 1) + i, j * (a + 1) + i + 1, (j + 1) * (a + 1) + i + 1, (j + 1) * (a + 1) + i) for j in range(b) for i in range(a)]
        me = bpy.data.meshes.new('ink')
        me.from_pydata(V, [], f)
        uv = me.uv_layers.new()
        for l in me.loops:
            uv.data[l.index].uv = U[l.vertex_index]
        me.polygons.foreach_set('use_smooth', [True] * len(f))
        me.materials.append(o.data.materials[0])
        o.data = me
        o.matrix_world = Matrix.Identity(4)
        o['down'] = 1
    for o in ink:
        o.hide_viewport = False


def split(r, least, r_):
    x0, y0, x1, y1 = r
    w, h = x1 - x0, y1 - y0
    if max(w, h) < least * 1.7 or (w * h < least * least * 3 and r_.random() < .45):
        return [r]
    k = r_.choice((.34, .5, .62, .7))
    if w * r_.uniform(.8, 1.2) > h:
        x = x0 + w * k
        return split((x0, y0, x, y1), least, r_) + split((x, y0, x1, y1), least, r_)
    y = y0 + h * k
    return split((x0, y0, x1, y), least, r_) + split((x0, y, x1, y1), least, r_)


def bolts(F, x0, y0, x1, y1, z, r=.011):
    for x in (x0, x1):
        for y in (y0, y1):
            tube('steel', (x, y, z - .004), (x, y, z + .006), r, F, 6)


def guts(F, x0, y0, x1, y1, z):
    """Machinery at the bottom of a hole: pipes, a valve block, wires, one small light."""
    w, h = x1 - x0, y1 - y0
    slab('black', x0, x1, y0, y1, z - .16, z - .14, F, 0)
    along = w > h
    n = R.randint(2, 4)
    for i in range(n):
        t = (i + .6) / (n + .2)
        r = R.uniform(.016, .034)
        m = R.choice(('steel', 'brass', 'rubber', 'cable', 'grey'))
        p, q = ((x0, y0 + h * t, z - .08), (x1, y0 + h * t, z - .08)) if along else ((x0 + w * t, y0, z - .08), (x0 + w * t, y1, z - .08))
        tube(m, p, q, r, F, 10)
        for j in range(R.randint(1, 3)):
            k = R.random()
            c = Vector(p).lerp(Vector(q), k)
            box('dark' if R.random() < .6 else 'steel', (r * 3, r * 3.2, r * 3), F @ T(c), .006)
    bw, bh = min(w * .42, .26), min(h * .5, .3)
    bx, by = x0 + w * R.uniform(.25, .7), y0 + h * R.uniform(.3, .65)
    box(R.choice(('grey', 'slate', 'dark')), (bw, bh, .10), F @ move(bx, by, z - .08), .012)
    box('dark', (bw * .6, bh * .3, .02), F @ move(bx, by + bh * .18, z - .025), .004)
    if R.random() < .6:
        box(R.choice(('green', 'amber', 'cyan')), (.022, .008, .006), F @ move(bx + bw * .2, by - bh * .3, z - .026), .001)


def plate(F, x0, y0, x1, y1, z, m, th):
    w, h = x1 - x0, y1 - y0
    shell(F @ move((x0 + x1) / 2, (y0 + y1) / 2, z - th * .75), cut(w, h, min(w, h) * .17), th * 1.05, m, .010)
    z += th * .30
    if min(w, h) > .34:
        q = R.random()
        a, b = x0 + w * .16, y0 + h * .16
        c, d = x1 - w * .16, y1 - h * .16
        if q < .30:     # a raised second layer
            slab(m, a, c, b, d, z - .002, z + .014, F, .008)
        elif q < .5:    # a line cut across, a small flush lid
            slab('black', x0 + .02, x1 - .02, y0 + h * .3, y0 + h * .3 + .008, z - .002, z + .0008, F, 0)
            slab('dark', a, a + min(.16, w * .3), d - .07, d, z - .002, z + .006, F, .003)
        elif q < .62:   # a hand hold
            slab('black', (a + c) / 2 - .09, (a + c) / 2 + .09, b, b + .06, z - .004, z + .001, F, 0)
            tube('steel', ((a + c) / 2 - .07, b + .03, z + .012), ((a + c) / 2 + .07, b + .03, z + .012), .009, F, 8)


def skin(F, w, h, pal, least=.42, th=.045, open_=.13, vents=.10, seed=None):
    """Clothe a wall w by h; the frame's origin is its lower left corner. pal: main, second, accent."""
    r_ = random.Random(R.random() if seed is None else seed)
    slab('black', 0, w, 0, h, -.17, -.15, F, 0)
    for x0, y0, x1, y1 in split((0, 0, w, h), least, r_):
        g = .011
        x0, y0, x1, y1 = x0 + g, y0 + g, x1 - g, y1 - g
        W, H = x1 - x0, y1 - y0
        k = r_.random()
        if k < open_ and min(W, H) > .16 and W * H < .22:
            e = .035
            for a in ((x0, y0, x1, y0 + e), (x0, y1 - e, x1, y1), (x0, y0 + e, x0 + e, y1 - e), (x1 - e, y0 + e, x1, y1 - e)):
                slab(pal[1], a[0], a[2], a[1], a[3], -.15, .008, F, .006)
            guts(F, x0 + e, y0 + e, x1 - e, y1 - e, 0)
        elif k < open_ + vents and min(W, H) > .2 and W * H < .5:
            slab('slate', x0, x1, y0, y1, -.09, -.06, F, 0)
            n = max(3, int(H / .055))
            for i in range(n):
                box(pal[1], (W, .008, .055), F @ move((x0 + x1) / 2, y0 + H * (i + .5) / n, -.025) @ spin(.6, 'X'), .002)
        else:
            m = pal[0] if k < .86 else pal[1] if k < .97 or W * H > .3 else pal[2]
            plate(F, x0, y0, x1, y1, r_.choice((0, 0, 0, .012, -.012)), m, th)


def stencil(F, x, y, z, s, size=.045, m='black'):
    text(s, size, m, F @ move(x, y, z), 'LEFT')


# ---- the two layers of a thing: a dark bone, a coloured shell with cut corners

def inset(P, d):
    """A convex outline drawn in by d."""
    n = len(P)
    area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
    P = [Vector(p) for p in (P if area > 0 else P[::-1])]
    out = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        u, v = (b - a).normalized(), (c - b).normalized()
        nu, nv = Vector((-u.y, u.x)), Vector((-v.y, v.x))
        k = 1 + nu.dot(nv)
        out.append(tuple(b + (nu + nv) * (d / max(.35, k))))
    return out


def shell(F, P, t, m, lip=.018, under='dark'):
    """A plate in two steps: a dark foot of rubber, a coloured shell with a round rim and a crown of a few millimetres."""
    if DETAIL[0] < 2:
        n = len(P)
        Q0, Q1 = inset(P, lip * .5), inset(P, lip * 1.6)
        prism(under, P, -t * .5, t * .35, F)
        L = [[(x, y, t * .30) for x, y in Q0], [(x, y, t * .78) for x, y in Q0], [(x, y, t) for x, y in Q1]]
        V = [v for ring in L for v in ring]
        put(m, V, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(2) for j in range(n)] + [tuple(range(2 * n, 3 * n))], F)
        return
    P, area = ccw(P)
    n = len(P)
    per = sum(math.dist(P[i], P[(i + 1) % n]) for i in range(n))
    thick = 2 * area / per
    prism(under, P, -t * .5, t * .35, F)
    e = min(thick * .34, .012 + .075 * thick)
    b = min(lip * 1.15, t * .55, thick * .2)
    d = lip * .5
    q = quarter(5)
    G = [[(x, y, t * .25) for x, y in fillet(P, e, 6, d)]] + [[(x, y, t - b * v) for x, y in fillet(P, e, 6, d + b * u)] for u, v in q[::-1]]
    out = fillet(P, e, 6, d + b)
    turns = [(Vector(P[i]) - Vector(P[i - 1])).normalized().cross((Vector(P[(i + 1) % n]) - Vector(P[i])).normalized()) for i in range(n)]
    if min(turns) > -.02:         # the crown: the light runs over it and does not lie flat
        c = Vector((sum(x for x, _ in P) / n, sum(y for _, y in P) / n))
        up = min(.004, .012 * thick)
        for k in (.10, .24, .42, .64):
            G.append([(x + (c.x - x) * k, y + (c.y - y) * k, t + up * (1 - (1 - k) ** 2)) for x, y in out])
    stack(m, G, F, bottom=False)


def cut(w, h, c, x=0.0, y=0.0):
    """A plate's outline with cut corners; c: one cut, or four (lower left, lower right, upper right, upper left)."""
    a, b, d, e = c if isinstance(c, (tuple, list)) else (c,) * 4
    w, h = w / 2, h / 2
    P = [(-w + a, -h), (w - b, -h), (w, -h + b), (w, h - d), (w - d, h), (-w + e, h), (-w, h - e), (-w, -h + a)]
    out = []
    for px, py in P:
        q = (round(px + x, 5), round(py + y, 5))
        if not out or q != out[-1]:
            out.append(q)
    return out if out[0] != out[-1] else out[:-1]


def wrap(m, a, b, ref, r0, r1, ang, n, t0, t1, th, F=None, back=.0, under='dark'):
    """A curved shell round a limb from a to b: it covers `ang` to each side of the direction ref, from t0 to t1 of its length."""
    a, b, ref = Vector(a), Vector(b), Vector(ref)
    d = b - a
    L = d.length
    u = d / L
    x = (ref - u * ref.dot(u)).normalized()
    y = u.cross(x)
    lo, hi = (ang, ang) if not isinstance(ang, tuple) else ang
    fine = DETAIL[0] > 1
    N = n * (5 if fine else 1)
    e = min(.5 * th, .012, .2 * (t1 - t0) * L) if fine else .012
    prof = [(t0, .0)] + ([(t0 + e * v / L, 1 - e * u_ / th) for u_, v in ((1 - math.sin(i / 3 * math.pi / 2), 1 - math.cos(i / 3 * math.pi / 2)) for i in range(4))][::1] if fine else [(t0 + .012 / L, 1.)])
    prof = [(t0, .0)] + [(t0 + e * (1 - math.cos(i / 3 * math.pi / 2)) / L, 1 - e * (1 - math.sin(i / 3 * math.pi / 2)) / th) for i in range(4)] if fine else prof
    full = prof + [(t1 - (t - t0), k) for t, k in prof[::-1]]

    def station(phi, cutaway, low):
        c = x * math.cos(phi) + y * math.sin(phi)
        out = []
        for t, k in full:
            t = t + cutaway if t < (t0 + t1) / 2 else t - cutaway
            out.append(a + d * t + c * ((r0 + (r1 - r0) * t) + th * k * low))
        for t in (t1 - cutaway, t0 + cutaway):
            out.append(a + d * t + c * ((r0 + (r1 - r0) * t) - .004 + back))
        return [tuple(v) for v in out]
    S = []
    for i in range(N + 1):
        f = i / N
        g = min(f, 1 - f) * n           # near its two ends the shell is cut back and thinned
        S.append(station(-lo + (lo + hi) * f, .10 * (t1 - t0) * max(0, 1 - g) ** (1 if not fine else 1.6), 1 if not fine else min(1, .35 + 2.2 * min(f, 1 - f) * n)))
    loft(m, S[::-1], F, closed=True, caps=True)


def lightbar(F, w, h, m='slat', deep=.012):
    """A lamp that is a plane: a dark tray with cut ends, a glowing field sunk in it."""
    prism('dark', cut(w + .05, h + .05, min(h, w) * .35), -.03, deep, F)
    prism('black', cut(w + .015, h + .015, min(h, w) * .30), deep - .002, deep + .001, F)
    prism(m, cut(w, h, min(h, w) * .28), deep, deep + .003, F)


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


def solid(name, c, light=0):
    m = bpy.data.materials.new('sys_' + name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = .45
    b.inputs['Emission Color'].default_value = (*c, 1)
    b.inputs['Emission Strength'].default_value = light
    return m
