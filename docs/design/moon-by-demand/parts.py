"""Hard-surface parts for the drafts of the Moon: plates with seams, joints with machinery in them, worn edges.

Everything of one surface goes into one mesh. A frame F is a 4x4 matrix; a wall's frame has x along it, y up it, z out of it.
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
    c, rough, metal, wear, dust = SURF[name]
    b.inputs['Metallic'].default_value = metal
    geo = n.new('ShaderNodeNewGeometry')
    big, fine = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value, big.inputs['Detail'].default_value = 1.3, 8
    fine.inputs['Scale'].default_value, fine.inputs['Detail'].default_value = 14, 8
    for q in (big, fine):
        l.new(geo.outputs['Position'], q.inputs['Vector'])

    def mix(f, a, bb):
        x = n.new('ShaderNodeMix')
        x.data_type = 'RGBA'
        l.new(f, x.inputs['Factor'])
        for i, v in ((6, a), (7, bb)):
            if isinstance(v, tuple):
                x.inputs[i].default_value = (*v, 1)
            else:
                l.new(v, x.inputs[i])
        return x.outputs[2]

    def ramp(v, a, bb, lo=0.0, hi=1.0):
        x = n.new('ShaderNodeMapRange')
        for i, q in zip(('From Min', 'From Max', 'To Min', 'To Max'), (a, bb, lo, hi)):
            x.inputs[i].default_value = q
        l.new(v, x.inputs['Value'])
        return x.outputs['Result']

    def math_(op, a, bb):
        x = n.new('ShaderNodeMath')
        x.operation, x.use_clamp = op, True
        for i, v in enumerate((a, bb)):
            if isinstance(v, (int, float)):
                x.inputs[i].default_value = v
            else:
                l.new(v, x.inputs[i])
        return x.outputs['Value']

    base = hexa(c)
    own = n.new('ShaderNodeAttribute')
    own.attribute_name = 'own'
    col = mix(own.outputs['Fac'], tuple(v * .82 for v in base), tuple(min(1, v * 1.10) for v in base))
    col = mix(ramp(big.outputs['Fac'], .35, .75, 0, .35), col, tuple(v * .55 for v in base))
    ro = ramp(fine.outputs['Fac'], .3, .7, max(.05, rough - .10), min(1, rough + .14))
    bevel = n.new('ShaderNodeBevel')
    bevel.samples = 4
    bevel.inputs['Radius'].default_value = SOFT[0]
    l.new(bevel.outputs['Normal'], b.inputs['Normal'])
    if wear:
        dot = n.new('ShaderNodeVectorMath')
        dot.operation = 'DOT_PRODUCT'
        l.new(bevel.outputs['Normal'], dot.inputs[0])
        l.new(geo.outputs['Normal'], dot.inputs[1])
        edge = ramp(dot.outputs['Value'], .995, .90)
        chips = math_('MULTIPLY', math_('MULTIPLY', edge, ramp(fine.outputs['Fac'], .46, .60)), wear)
        col = mix(chips, col, (.20, .19, .18))
    if wear >= .7 and name not in ('dark',):
        # Paint gone in patches, down to the primer and the metal; dirt that has settled in the seams.
        patch = n.new('ShaderNodeTexNoise')
        patch.inputs['Scale'].default_value, patch.inputs['Detail'].default_value, patch.inputs['Roughness'].default_value = 2.6, 12, .68
        l.new(geo.outputs['Position'], patch.inputs['Vector'])
        lost = ramp(patch.outputs['Fac'], .655 - .03 * wear, .672 - .03 * wear)
        col = mix(math_('MULTIPLY', lost, .85), col, (.115, .085, .060))
        core = ramp(patch.outputs['Fac'], .690 - .03 * wear, .700 - .03 * wear)
        col = mix(math_('MULTIPLY', core, .9), col, (.10, .10, .10))
        ao = n.new('ShaderNodeAmbientOcclusion')
        ao.samples = 4
        ao.inputs['Distance'].default_value = .09
        seam = math_('MULTIPLY', ramp(ao.outputs['AO'], .97, .55), ramp(big.outputs['Fac'], .28, .58, .25, 1.0))
        col = mix(math_('MULTIPLY', seam, .85), col, (.040, .036, .031))
    if name == 'slab':
        # Where the wheels run the dust is swept off and the slab is polished dark; it gathers along the edges and in the middle.
        at_ = n.new('ShaderNodeSeparateXYZ')
        l.new(geo.outputs['Position'], at_.inputs[0])

        def m2(op, a, bb):
            x = n.new('ShaderNodeMath')
            x.operation = op
            for i, v in enumerate((a, bb)):
                if isinstance(v, (int, float)):
                    x.inputs[i].default_value = v
                elif v is not None:
                    l.new(v, x.inputs[i])
            return x.outputs['Value']
        a = m2('ABSOLUTE', at_.outputs['X'], None)
        q = m2('ABSOLUTE', m2('SUBTRACT', m2('ABSOLUTE', m2('SUBTRACT', a, 2.47), None), .98), None)
        q = m2('ADD', q, m2('MULTIPLY', m2('SUBTRACT', big.outputs['Fac'], .5), .55))
        free = ramp(q, .16, .60)
        wide = n.new('ShaderNodeTexNoise')
        wide.inputs['Scale'].default_value, wide.inputs['Detail'].default_value = .55, 9
        l.new(geo.outputs['Position'], wide.inputs['Vector'])
        lay = math_('MULTIPLY', free, ramp(wide.outputs['Fac'], .30, .62, .25, 1.0))
        col = mix(ramp(q, .30, .02, 0, .6), col, (.040, .040, .041))
        col = mix(lay, col, (.165, .160, .150))
        ro = math_('ADD', ro, math_('MULTIPLY', lay, .3))
    if dust:
        up = n.new('ShaderNodeSeparateXYZ')
        l.new(geo.outputs['Normal'], up.inputs[0])
        at = n.new('ShaderNodeSeparateXYZ')
        l.new(geo.outputs['Position'], at.inputs[0])
        lie = math_('MULTIPLY', ramp(up.outputs['Z'], .4, .95), ramp(big.outputs['Fac'], .38, .62))
        low = math_('MULTIPLY', ramp(at.outputs['Z'], 1.5, .05), ramp(fine.outputs['Fac'], .34, .62))
        k = math_('MULTIPLY', lie if name in ('slab', 'glassy') else math_('ADD', lie, low), dust if name != 'slab' else .0)
        col = mix(k, col, (.150, .146, .136))
        ro = math_('ADD', ro, math_('MULTIPLY', k, .4))
    l.new(col, b.inputs['Base Color'])
    l.new(ro, b.inputs['Roughness'])
    return m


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
    # Paint: rubbed off in specks, thinner where the hands and the dust have been.
    b.inputs['Roughness'].default_value = .55
    g, q, r, k = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeTexNoise'), n.new('ShaderNodeMapRange'), n.new('ShaderNodeMath')
    q.inputs['Scale'].default_value, q.inputs['Detail'].default_value, q.inputs['Roughness'].default_value = 9, 12, .72
    l.new(g.outputs['Position'], q.inputs['Vector'])
    for i, v in (('From Min', .64), ('From Max', .60), ('To Min', .05), ('To Max', .95)):
        r.inputs[i].default_value = v
    l.new(q.outputs['Fac'], r.inputs['Value'])
    k.operation = 'MULTIPLY'
    l.new(t.outputs['Alpha'], k.inputs[0])
    l.new(r.outputs['Result'], k.inputs[1])
    l.new(k.outputs['Value'], b.inputs['Alpha'])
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
    o.visible_shadow = False       # or the dirt in the seams takes it for a wall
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


SOFT = [.012]     # how round an edge looks, metres; less when the eye is close

HEAP = {}
LIGHTS = []      # lamps that belong to a thing: kind, frame, power, colour, size; the scene lights them
STAGE = [0]      # which stage of the base is being built now
TAKEN = {}       # by stage, for the drawing


def put(m, V, faces, F=None, smooth=False, own=None):
    V = np.asarray(V, float)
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


def box(m, size, F, c=.012, own=None):
    """A block round the frame's origin with cut edges."""
    h = np.array(size) / 2
    c = min(c, h.min() * .8)
    V = np.repeat(SG * h, 3, 0)
    for a in range(3):
        for b in range(3):
            if a != b:
                V[a::3, b] -= SG[:, b] * c
    put(m, V, BOXF, F, own=own)


def slab(m, x0, x1, y0, y1, z0, z1, F, c=.012, own=None):
    box(m, (x1 - x0, y1 - y0, z1 - z0), F @ move((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, own)


def prism(m, P, z0, z1, F, smooth=False):
    """A flat outline pulled from z0 to z1."""
    n = len(P)
    area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
    if area < 0:
        P = P[::-1]
    put(m, [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P], [tuple(range(n))[::-1], tuple(range(n, 2 * n))], F)
    put(m, [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], F, smooth)


def tube(m, p, q, r, F=None, n=12, r2=None, caps=True):
    p, q = Vector(p), Vector(q)
    rot = (q - p).to_track_quat('Z', 'Y').to_matrix()
    r2 = r if r2 is None else r2
    ring = [(math.cos(i * math.tau / n), math.sin(i * math.tau / n)) for i in range(n)]
    V = [tuple(p + rot @ Vector((r * a, r * b, 0))) for a, b in ring] + [tuple(q + rot @ Vector((r2 * a, r2 * b, 0))) for a, b in ring]
    put(m, V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], F, True)
    if caps:
        put(m, V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))], F)


def hose(m, P, r, F=None, n=8, k=8):
    """A bent line through the points."""
    P = [Vector(p) for p in P]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    L = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(k):
            t = j / k
            L.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    L.append(P[-2])
    V, Fc = [], []
    for i, p in enumerate(L):
        d = (L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]).to_track_quat('Z', 'Y').to_matrix()
        V += [tuple(p + d @ Vector((r * math.cos(j * math.tau / n), r * math.sin(j * math.tau / n), 0))) for j in range(n)]
    for i in range(len(L) - 1):
        Fc += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    put(m, V, Fc, F, True)


def loft(m, rings, F=None, closed=True, smooth=False, caps=False):
    n = len(rings[0])
    V = [v for r in rings for v in r]
    q = n if closed else n - 1
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(q)]
    put(m, V, f, F, smooth)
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
        TAKEN.setdefault(stage, []).append(o)
    HEAP.clear()


# ---- the skin of a wall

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
    """A plate in two steps: a dark foot, a coloured shell whose rim is cut."""
    n = len(P)
    Q0, Q1 = inset(P, lip * .5), inset(P, lip * 1.6)
    prism(under, P, -t * .5, t * .35, F)
    L = [[(x, y, t * .30) for x, y in Q0], [(x, y, t * .78) for x, y in Q0], [(x, y, t) for x, y in Q1]]
    V = [v for ring in L for v in ring]
    put(m, V, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(2) for j in range(n)] + [tuple(range(2 * n, 3 * n))], F)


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
    """A faceted shell round a limb from a to b: it covers `ang` to each side of the direction ref, from t0 to t1 of its length."""
    a, b, ref = Vector(a), Vector(b), Vector(ref)
    d = b - a
    L = d.length
    u = d / L
    x = (ref - u * ref.dot(u)).normalized()
    y = u.cross(x)
    lo, hi = (ang, ang) if not isinstance(ang, tuple) else ang

    def station(phi, extra, cutaway):
        c = x * math.cos(phi) + y * math.sin(phi)
        out = []
        for t, k in ((t0 + cutaway, .0), (t0 + cutaway + .012 / L, 1.), (t1 - cutaway - .012 / L, 1.), (t1 - cutaway, .0)):
            out.append(a + d * t + c * ((r0 + (r1 - r0) * t) + extra + th * k))
        for t in (t1 - cutaway, t0 + cutaway):
            out.append(a + d * t + c * ((r0 + (r1 - r0) * t) - .004 + back))
        return [tuple(v) for v in out]
    S = [station(-lo + (lo + hi) * i / n, 0, .10 * (t1 - t0) if i in (0, n) else 0) for i in range(n + 1)]
    loft(m, S, F, closed=True, caps=True)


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
