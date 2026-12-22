"""The people of the places, modelled by script in Blender (stage 7).

    blender --background --factory-startup --python apps/mvp/models/make_people.py [-- preview DIR]

Seven figures 1.76 m tall in the clothes of a working port. Each garment is a
few soft solids melted into one skin (voxel remesh), thinned out and written
with what the page's shader needs to pose it: the limb, how far along its two
joints a point lies, and what it is made of. No textures, no outside assets.

Writes people.bin and people.json next to itself. A vertex is 16 bytes:
position 3 x int16 (1/8000 m), limb u8, stuff u8, normal 3 x int8, pad, the
two joint weights 2 x u8, pad 2. Metres, x right, y up, -z forward; the arms
stand 45 degrees out, the page lowers them.
"""
import json
import math
import os
import struct
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TAU = math.tau
STUFF = ['skin', 'top', 'legs', 'boots', 'hair', 'accent', 'eye', 'gear', 'dark', 'pale']
TORSO, HEAD, LEG_L, LEG_R, ARM_L, ARM_R = range(6)
# The joints (x for the right side; the left one mirrors it).
HIP, KNEE, ANKLE = (.092, .915, .0), (.098, .50, -.006), (.102, .09, .012)
SHOULDER, ELBOW, WRIST = (.178, 1.425, .008), (.372, 1.231, .008), (.548, 1.055, -.004)
NECK = (0, 1.50, .012)


def P(v):
    return Vector((v[0], -v[2], v[1]))


def obj(verts, faces, name='s'):
    me = bpy.data.meshes.new(name)
    me.from_pydata([P(v) for v in verts], [], faces)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def ball(c, r, rot=(0, 0, 0), n=20, m=14):
    R = Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X') @ Matrix.Rotation(rot[2], 3, 'Z')
    r = (r, r, r) if np.isscalar(r) else r
    v = [tuple(Vector(c) + R @ Vector((0, s * r[1], 0))) for s in (-1, 1)]
    for j in range(1, m):
        t = math.pi * (j / m - .5)
        for i in range(n):
            a = TAU * i / n
            v.append(tuple(Vector(c) + R @ Vector((math.sin(a) * math.cos(t) * r[0], math.sin(t) * r[1], -math.cos(a) * math.cos(t) * r[2]))))
    f = [(0, 2 + (i + 1) % n, 2 + i) for i in range(n)] + [(1, 2 + (m - 2) * n + i, 2 + (m - 2) * n + (i + 1) % n) for i in range(n)]
    f += [(2 + j * n + i, 2 + j * n + (i + 1) % n, 2 + (j + 1) * n + (i + 1) % n, 2 + (j + 1) * n + i) for j in range(m - 2) for i in range(n)]
    return obj(v, f)


def limb(pts, n=20, flat=False):
    """A soft limb through [(point, across, along z)…]; `flat`: cut straight at its ends."""
    P3 = [Vector(p[0]) for p in pts]
    rings = []
    for i, (p, a, b) in enumerate(pts):
        d = (P3[min(len(pts) - 1, i + 1)] - P3[max(0, i - 1)]).normalized()
        u = Vector((0, 0, 1)).cross(d)
        u = u.normalized() if u.length > .05 else Vector((1, 0, 0))
        w = d.cross(u).normalized()
        rings.append([tuple(Vector(p) + u * math.cos(TAU * k / n) * a + w * math.sin(TAU * k / n) * b) for k in range(n)])
    if not flat:
        for end, s in ((0, -1), (-1, 1)):
            p, a, b = pts[end]
            d = (P3[1] - P3[0]).normalized() if end == 0 else (P3[-1] - P3[-2]).normalized()
            q = Vector(p) + d * s * min(a, b) * .55
            c = Vector(np.mean(rings[end], axis=0))
            ring = [tuple(q + (Vector(v) - c) * .55) for v in rings[end]]
            rings.insert(0, ring) if end == 0 else rings.append(ring)
    v = [q for r in rings for q in r]
    f = [tuple(range(n - 1, -1, -1)), tuple(range(len(v) - n, len(v)))]
    for j in range(len(rings) - 1):
        f += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    return obj(v, f)


def block(c, s, rot=(0, 0, 0), top=(1, 1), bevel=.008):
    R = Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X') @ Matrix.Rotation(rot[2], 3, 'Z')
    v = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                v.append(tuple(Vector(c) + R @ Vector((sx * s[0] / 2 * (top[0] if sy > 0 else 1), sy * s[1] / 2, sz * s[2] / 2 * (top[1] if sy > 0 else 1)))))
    o = obj(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 2, 'NONE'
        apply(o)
    return o


def only(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def apply(o):
    only(o)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def join(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def melt(objs, voxel=.007, soft=6, tris=700, shape=None):
    """One skin from several solids: joined, softened, shaped by hand, thinned out."""
    o = join(objs)
    only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size = 'VOXEL', voxel
    if soft:
        s = o.modifiers.new('s', 'SMOOTH')
        s.factor, s.iterations = .5, soft
    apply(o)
    if shape:
        for v in o.data.vertices:
            p = Vector((v.co.x, v.co.z, -v.co.y))
            n = Vector((v.normal.x, v.normal.z, -v.normal.y))
            v.co = P(shape(p, n))
        o.data.update()
    thin(o, tris)
    return o


def thin(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = tris / n
        apply(o)


def bump(c, r, k, p):
    """How much a dent or a swell of the radius r round c acts at p."""
    d = sum(((p[i] - c[i]) / (r[i] if not np.isscalar(r) else r)) ** 2 for i in range(3))
    return k * math.exp(-d)


def folds(amount, seed, tight=()):
    """Cloth: soft creases that gather at the joints."""
    def f(p, n):
        k = .35
        for c, r in tight:
            k += math.exp(-((p - Vector(c)).length / r) ** 2)
        q = Vector((p.x * 7 + seed, p.y * 15, p.z * 7))
        w = noise.noise(q) + .5 * noise.noise(q * 2.3)
        return p + n * w * amount * k
    return f


def mirror(v):
    return (-v[0], v[1], v[2])


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


# ------------------------------------------------------------------ the body's parts


def head(o, hair='short', face=True, fem=False, neck=True):
    k = .95 if fem else 1.0
    y = 1.655
    s = [ball((0, y + .042, .018), (.0745 * k, .083, .094)), ball((0, y - .012, -.022), (.0625 * k, .082, .068)),
         ball((0, y - .083, -.046), (.030 * k, .021, .028)), limb([((0, y - .03, .03), .052 * k, .056), ((0, y - .10, .022), .048 * k, .052), ((0, 1.47, .022), .062 * k, .06)])]
    for x in (-1, 1):
        s += [ball((x * .036 * k, y - .058, -.012), (.018, .026, .046), rot=(0, x * .35, 0)), ball((x * .037, y - .013, -.058), (.019, .015, .020)),
              ball((x * .0755 * k, y - .002, .020), (.008, .031, .018), rot=(.15, -x * .35, 0))]
    s += [limb([((0, y + .022, -.082), .0065, .008), ((0, y - .012, -.099), .010, .011), ((0, y - .022, -.102), .013, .011)]),
          limb([((-.033, y + .032, -.076), .008, .008), ((0, y + .030, -.086), .008, .007), ((.033, y + .032, -.076), .008, .008)], 12),
          ball((0, y - .050, -.0795), (.022, .008, .012)), ball((0, y - .061, -.0765), (.018, .008, .012))]

    def shape(p, n):
        d = 0
        for x in (-1, 1):
            d -= bump((x * .031, y + .013, -.088), (.018, .012, .02), .012, p)
        d -= bump((0, y - .056, -.10), (.026, .0028, .02), .004, p)
        return p + n * d
    out = [(melt(s, .0042, 2, 1000, shape), 'skin')]
    if face:
        for x in (-1, 1):
            out.append((ball((x * .031, y + .012, -.0765), (.0125, .0052, .006), n=10, m=6), 'eye'))
            out.append((limb([((x * .017, y + .031, -.0885), .003, .004), ((x * .033, y + .035, -.086), .003, .004), ((x * .048, y + .030, -.075), .002, .003)], 6), 'hair'))
    if hair == 'short':
        def cut(p, n):
            q = noise.noise(p * 60) * .003
            return p + n * q
        h = [ball((0, y + .050, .022), (.081 * k, .084, .099)), ball((0, y + .0, .062), (.066 * k, .060, .060))]
        a = melt(h, .006, 3, 420, cut)
        # The face and the ears stay open.
        trim(a, lambda p: p.z < -.052 - (p.y - (y + .078)) * .9 and p.y < y + .10 or (p.y < y + .025 and p.z < .028) or p.y < y - .055)
        out.append((a, 'hair'))
    elif hair == 'bun':
        h = [ball((0, y + .048, .024), (.083 * k, .088, .102)), ball((0, y - .005, .066), (.070 * k, .066, .058)), ball((0, y + .085, .125), (.040, .038, .038))]
        a = melt(h, .006, 3, 520)
        trim(a, lambda p: p.z < -.050 - (p.y - (y + .080)) * .9 and p.y < y + .10 or (p.y < y + .02 and p.z < .024) or p.y < y - .07)
        out.append((a, 'hair'))
    elif hair == 'long':
        h = [ball((0, y + .048, .022), (.085 * k, .088, .101)), limb([((0, y + .02, .05), .082, .06), ((0, y - .07, .062), .088, .052), ((0, y - .165, .066), .080, .038)])]
        a = melt(h, .006, 3, 620, lambda p, n: p + n * noise.noise(Vector((p.x * 55, p.y * 9, p.z * 55))) * .006)
        trim(a, lambda p: p.z < -.050 - (p.y - (y + .080)) * .9 and p.y < y + .10 or (p.y < y + .02 and p.z < .008))
        out.append((a, 'hair'))
    elif hair == 'cap':
        a = melt([ball((0, y + .055, .018), (.086, .078, .104))], .006, 2, 300)
        trim(a, lambda p: p.y < y + .050 + max(0, .02 - p.z) * .06)
        out.append((a, 'accent'))
        v = limb([((-.055, y + .052, -.074), .006, .030), ((0, y + .058, -.112), .006, .046), ((.055, y + .052, -.074), .006, .030)], 10)
        out.append((v, 'accent'))
        b = melt([ball((0, y + .010, .045), (.077, .060, .074))], .006, 2, 200)
        trim(b, lambda p: p.z < .030 or p.y > y + .055)
        out.append((b, 'hair'))
    elif hair == 'helmet':
        a = melt([ball((0, y + .062, .014), (.102, .098, .124))], .006, 2, 420)
        trim(a, lambda p: p.y < y + .055)
        out.append((a, 'accent'))
        out.append((limb([((0, y + .060, -.105), .11, .012), ((0, y + .054, .13), .11, .012)], 6) if False else ring((0, y + .058, .012), .112, .136, .010), 'accent'))
        out.append((block((0, y + .100, -.112), (.052, .030, .030), rot=(.4, 0, 0)), 'dark'))
        out.append((ball((0, y + .100, -.128), (.017, .012, .006), n=12, m=6), 'pale'))
        b = melt([ball((0, y + .010, .045), (.077, .060, .074))], .006, 2, 200)
        trim(b, lambda p: p.z < .030 or p.y > y + .055)
        out.append((b, 'hair'))
    for a, m in out:
        o.append((a, m, HEAD))


def apply_at(o):
    o.data.transform(Matrix.Translation(o.location))
    o.location = (0, 0, 0)


def ring(c, rx, rz, t, n=26, m=8):
    """A flat brim."""
    v = []
    for i in range(n):
        a = TAU * i / n
        for j in range(m):
            b = TAU * j / m
            k = 1 + math.cos(b) * .10
            v.append((c[0] + math.sin(a) * rx * k, c[1] + math.sin(b) * t, c[2] - math.cos(a) * rz * k))
    return obj(v, [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)])


def trim(o, away):
    """Take away the faces whose middle the rule names."""
    me = o.data
    import bmesh
    b = bmesh.new()
    b.from_mesh(me)
    dead = []
    for f in b.faces:
        c = f.calc_center_median()
        if away(Vector((c.x, c.z, -c.y))):
            dead.append(f)
    bmesh.ops.delete(b, geom=dead, context='FACES')
    b.to_mesh(me)
    b.free()


def jacket(o, w=1.0, hem=.88, mat='top', long=False, puffy=0.0, collar='stand', fem=False, seed=0, sleeves=True, tris=1050):
    g = puffy
    bust, waist = (.02 if fem else 0), (-.018 if fem else 0)
    pts = [((0, hem, .004), (.182 + g * .5) * w, .134 + g * .4), ((0, 1.02, .002), (.166 + waist + g) * w, .118 + g), ((0, 1.14, .0), (.168 + waist * .7 + g) * w, .120 + g),
           ((0, 1.27, -.002), (.182 + g) * w, .128 + bust * .6 + g), ((0, 1.38, .004), (.180 + g * .8) * w, .118 + g * .8), ((0, 1.455, .010), .128 * w, .088)]
    if long:
        pts = [((0, .60, .010), .205 * w, .165), ((0, .74, .008), .195 * w, .150)] + pts
    s = [limb(pts, 28, flat=True), ball((0, 1.462, .014), (.088, .040, .076)), limb([((-.150, 1.425, .012), .040, .052), ((0, 1.478, .016), .050, .062), ((.150, 1.425, .012), .040, .052)], 16)]
    if fem:
        s += [ball((x * .072, 1.275, -.082), (.062, .062, .052)) for x in (-1, 1)]
    if sleeves:
        for x in (1, -1):
            f = (lambda v: v) if x > 0 else mirror
            s += [ball(f((.168, 1.405, .008)), (.060 + g * .6, .058 + g * .6, .064 + g * .6)),
                  limb([(f((.150, 1.430, .008)), .054 + g, .062 + g), (f(lerp(SHOULDER, ELBOW, .35)), .055 + g, .060 + g), (f(lerp(SHOULDER, ELBOW, .75)), .050 + g, .054 + g), (f(ELBOW), .048 + g, .052 + g),
                        (f(lerp(ELBOW, WRIST, .4)), .047 + g, .050 + g), (f(lerp(ELBOW, WRIST, .85)), .040 + g * .7, .042 + g * .7), (f(lerp(ELBOW, WRIST, .93)), .036, .038)], 18)]
    tight = [(ELBOW, .10), (mirror(ELBOW), .10), ((0, 1.0, 0), .16), ((.15, 1.36, 0), .08), ((-.15, 1.36, 0), .08)]
    body = melt(s, .0075, 5, tris, folds(.012 + g * .14, seed, tight))
    o.append((body, mat, None))
    if collar == 'stand':
        a = melt([limb([((0, 1.455, .014), .080, .078), ((0, 1.505, .014), .070, .070), ((0, 1.528, .010), .070, .071)], 24, flat=True)], .006, 2, 200)
        o.append((a, mat, TORSO))
    elif collar == 'hood':
        a = melt([limb([((-.115, 1.475, .030), .035, .035), ((-.06, 1.50, .095), .044, .046), ((.06, 1.50, .095), .044, .046), ((.115, 1.475, .030), .035, .035)], 14), ball((0, 1.475, .110), (.110, .070, .058)), ball((0, 1.42, .125), (.075, .060, .040)),
                  limb([((-.110, 1.48, .02), .024, .026), ((-.055, 1.465, -.075), .020, .024)], 12), limb([((.110, 1.48, .02), .024, .026), ((.055, 1.465, -.075), .020, .024)], 12)], .007, 4, 420, folds(.012, seed + 3))
        o.append((a, mat, TORSO))
    elif collar == 'scarf':
        a = melt([limb([((0, 1.455, .012), .098, .096), ((0, 1.50, .008), .096, .098), ((0, 1.545, .002), .084, .092), ((0, 1.570, -.002), .080, .092)], 24)], .0065, 3, 380, lambda p, n: p + n * (.005 * math.sin(p.y * 120 + p.x * 40 + p.z * 26) + .012 * noise.noise(p * 16)))
        o.append((a, 'accent', TORSO))
    return body


def hands(o, mat='skin'):
    for x in (1, -1):
        f = (lambda v: v) if x > 0 else mirror
        d = (Vector(WRIST) - Vector(ELBOW)).normalized()
        W = Vector(WRIST)
        q = lambda a, z=0, u=0: f(tuple(W + d * a + Vector((d.y * -u, d.x * u, z))))
        s = [limb([(q(-.045), .025, .028), (q(.0), .024, .029), (q(.035), .021, .040), (q(.075), .018, .041), (q(.098, 0, -.004), .015, .037)], 14)]
        for i in range(4):
            z = -.030 + i * .0205
            L = (.062, .070, .066, .052)[i]
            s.append(limb([(q(.085, z, -.004), .0105, .0095), (q(.085 + L * .5, z, -.015), .0098, .009), (q(.085 + L * .92, z, -.034), .0085, .008)], 8))
        s.append(limb([(q(.012, -.026), .013, .013), (q(.046, -.050, -.012), .012, .012), (q(.076, -.055, -.024), .010, .010)], 8))
        o.append((melt(s, .0042, 1, 220), mat, ARM_R if x > 0 else ARM_L))


def trousers(o, w=1.0, mat='legs', loose=0.0, seed=5, tris=680, pockets=False, top=.95, cuff=.13):
    g = loose
    s = [limb([((0, .80, .006), .150 * w, .112), ((0, .88, .006), .164 * w, .124), ((0, top - .02, .004), .152 * w, .108), ((0, top, .002), .138 * w, .096)], 26)]
    for x in (1, -1):
        f = (lambda v: v) if x > 0 else mirror
        s.append(limb([(f((.086, .89, .006)), .078 * w + g, .098 + g), (f((.094, .74, .002)), .080 * w + g, .090 + g), (f((.097, .60, -.004)), .069 + g, .076 + g), (f(KNEE), .062 + g, .070 + g),
                       (f((.100, .38, .010)), .060 + g, .068 + g), (f((.102, max(.22, cuff + .05), .012)), .053 + g, .060 + g), (f((.102, cuff, .010)), .055 + g * .6, .062 + g * .6)], 20))
        if pockets:
            s.append(block(f((.176, .66, .004)), (.030, .150, .110), rot=(0, 0, -.03 * x), bevel=.012))
    tight = [(KNEE, .10), (mirror(KNEE), .10), ((.1, .17, 0), .10), ((-.1, .17, 0), .10), ((0, .86, -.06), .10)]
    a = melt(s, .0075, 4, tris, folds(.011, seed, tight))
    o.append((a, mat, None))
    return a


def boots(o, mat='boots', high=.16):
    for x in (1, -1):
        f = (lambda v: v) if x > 0 else mirror
        tall = high > .2
        s = [limb([(f((.102, .045, .020)), .044, .056), (f((.102, .12, .014)), .048 if tall else .044, .058 if tall else .054), (f((.102, high, .012)), .062 if tall else .044, .070 if tall else .054)], 16),
             limb([(f((.104, .046, .062)), .040, .040), (f((.105, .050, -.02)), .045, .046), (f((.108, .042, -.10)), .049, .036), (f((.108, .036, -.150)), .042, .028)], 16)]
        a = melt(s, .0065, 3, 210, lambda p, n: Vector((p.x, max(p.y, .014), p.z)))
        o.append((a, mat, LEG_R if x > 0 else LEG_L))
        b = limb([(f((.104, .012, .096)), .036, .012), (f((.105, .012, -.02)), .042, .012), (f((.108, .012, -.11)), .049, .012), (f((.108, .013, -.168)), .036, .010)], 12)
        o.append((b, 'dark', LEG_R if x > 0 else LEG_L))


def wrap(o, on, off=.006):
    """Lay a band on the clothes under it: every point goes to the cloth's face as seen from the body's axis."""
    from mathutils.bvhtree import BVHTree
    trees = [BVHTree.FromObject(q, bpy.context.evaluated_depsgraph_get()) for q in on]
    for v in o.data.vertices:
        axis = Vector((0, -.004, v.co.z))
        d = Vector((v.co.x, v.co.y, v.co.z)) - axis
        d.z = 0
        d.normalize()
        far = max((axis + d * .28 - h[0] for h in (t.ray_cast(axis + d * .28, -d, .28) for t in trees) if h[0]), key=lambda q: -q.length, default=None)
        if far is not None:
            v.co = axis + d * (.28 - far.length + off * (1 if v.normal.dot(d) > .2 else -.4))
    o.data.update()


def belt(o, on, y=.985, tools=False, w=1.0):
    a = limb([((0, y - .024, .003), .166 * w, .122), ((0, y - .022, .003), .176 * w, .132), ((0, y + .022, .003), .176 * w, .132), ((0, y + .024, .003), .164 * w, .120)], 36, flat=True)
    wrap(a, on, .008)
    o.append((a, 'dark', TORSO))
    b = block((0, y, -.135), (.050, .042, .014), bevel=.004)
    z = min(v.co.y * -1 for v in a.data.vertices)
    b.location.y = -(z + .135 - .002)
    apply_at(b)
    o.append((b, 'gear', TORSO))
    if tools:
        for x, z, s in ((.150, -.055, (.050, .11, .070)), (-.158, -.03, (.045, .14, .085)), (.165, .05, (.045, .09, .07)), (-.13, .095, (.09, .11, .045))):
            o.append((block((x * w, y - .06, z), s, bevel=.010), 'dark', TORSO))
        o.append((limb([((-.176 * w, y - .02, -.03), .010, .010), ((-.180 * w, y - .20, -.03), .011, .011)], 8), 'gear', TORSO))


def vest(o, on, w=1.0):
    """A work vest with two light bands."""
    a = melt([limb([((0, .93, .003), .186 * w, .139), ((0, 1.10, .0), .185 * w, .140), ((0, 1.27, -.002), .198 * w, .148), ((0, 1.35, .004), .186 * w, .138), ((0, 1.43, .010), .125 * w, .108)], 28, flat=True)] + [limb([((x * .10, 1.38, -.105), .036, .020), ((x * .105, 1.475, .0), .036, .020), ((x * .10, 1.40, .12), .036, .020)], 12) for x in (-1, 1)], .0075, 3, 560, folds(.008, 11))
    o.append((a, 'accent', TORSO))
    for y, rx, rz in ((1.03, .189, .143), (1.17, .195, .147)):
        b = limb([((0, y - .025, .001), rx * w, rz), ((0, y - .023, .001), rx * w + .01, rz + .01), ((0, y + .023, .001), rx * w + .01, rz + .01), ((0, y + .025, .001), rx * w, rz)], 36, flat=True)
        wrap(b, [a, on], .004)
        o.append((b, 'pale', TORSO))
    return a


def strap(pts, w, on, off=.006):
    """A flat strap through the points, laid on the clothes."""
    V = [Vector(q) for q in pts]
    fine = []
    for i in range(len(V) - 1):
        a, b, c, d = V[max(0, i - 1)], V[i], V[i + 1], V[min(len(V) - 1, i + 2)]
        for k in range(5):
            t = k / 5
            fine.append(((b * 2) + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) * .5)
    fine.append(V[-1])
    v, f = [], []
    for i, q in enumerate(fine):
        t = (fine[min(len(fine) - 1, i + 1)] - fine[max(0, i - 1)]).normalized()
        out = Vector((q.x, max(0, q.y - 1.40) * 6, q.z - .004)).normalized()
        s = t.cross(out).normalized() * w
        for a, b in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
            v.append(tuple(q + s * a + out * b * .008))
    n = len(fine)
    for i in range(n - 1):
        for k in range(4):
            f.append((i * 4 + k, i * 4 + (k + 1) % 4, (i + 1) * 4 + (k + 1) % 4, (i + 1) * 4 + k))
    f += [(0, 1, 2, 3), (n * 4 - 1, n * 4 - 2, n * 4 - 3, n * 4 - 4)]
    o = obj(v, f)
    from mathutils.bvhtree import BVHTree
    trees = [BVHTree.FromObject(q, bpy.context.evaluated_depsgraph_get()) for q in on]
    for i, q in enumerate(fine):
        best = None
        for t in trees:
            h = t.find_nearest(P(q), .12)
            if h[0] and (best is None or h[3] < best[3]):
                best = h
        if best:
            # The line of the strap goes to the cloth's face; its four corners follow.
            to = best[0] + best[1] * off
            for k in range(4):
                o.data.vertices[i * 4 + k].co += to - P(q)
    return o


def backpack(o, on):
    s = [block((0, 1.235, .185), (.285, .40, .15), top=(.86, .8), bevel=.035), block((0, 1.12, .275), (.21, .16, .055), bevel=.02)]
    o.append((melt(s, .008, 4, 420, folds(.008, 21)), 'accent', TORSO))
    for x in (-1, 1):
        o.append((strap([(x * .125, 1.08, .150), (x * .150, 1.12, .02), (x * .125, 1.17, -.125), (x * .112, 1.33, -.130), (x * .112, 1.46, -.03), (x * .110, 1.44, .09), (x * .105, 1.38, .130)], .019, [on]), 'dark', TORSO))


def satchel(o, on):
    o.append((block((-.205, .93, .02), (.075, .21, .27), bevel=.02), 'gear', TORSO))
    o.append((strap([(-.190, 1.03, -.01), (-.12, 1.18, -.125), (.0, 1.32, -.135), (.09, 1.45, -.06), (.105, 1.48, .02), (.03, 1.38, .125), (-.09, 1.20, .130), (-.190, 1.03, .05)], .017, [on]), 'dark', TORSO))


def mask(o):
    y = 1.655
    o.append((melt([ball((0, y - .050, -.074), (.046, .040, .040)), limb([((-.066, y - .03, -.02), .014, .012), ((0, y - .035, -.088), .014, .012), ((.066, y - .03, -.02), .014, .012)], 10)], .005, 2, 260), 'dark', HEAD))
    for x in (-1, 1):
        o.append((limb([((x * .036, y - .060, -.098), .021, .021), ((x * .050, y - .066, -.122), .020, .020)], 12), 'gear', HEAD))


def goggles(o):
    y = 1.655
    o.append((melt([limb([((-.052, y + .012, -.070), .020, .016), ((0, y + .012, -.094), .020, .014), ((.052, y + .012, -.070), .020, .016)], 12)], .005, 1, 180), 'dark', HEAD))
    for x in (-1, 1):
        o.append((ball((x * .030, y + .012, -.094), (.021, .015, .010), rot=(0, -x * .28, 0), n=12, m=8), 'eye', HEAD))


# ------------------------------------------------------------------ the figures


def docker(o):
    head(o, 'helmet')
    j = jacket(o, 1.06, puffy=.008, seed=1)
    v = vest(o, j, 1.06)
    hands(o, 'dark')
    trousers(o, 1.04, loose=.010, pockets=True, seed=2)
    belt(o, [j, v], y=.96, tools=True, w=1.05)
    boots(o)


def mechanic(o):
    head(o, 'cap')
    j = jacket(o, 1.03, hem=.93, seed=7)
    hands(o)
    t = trousers(o, 1.02, mat='top', loose=.008, seed=8, pockets=True, top=1.0)
    belt(o, [j, t], tools=True, w=1.02)
    boots(o)


def clerk(o):
    head(o, 'bun', fem=True)
    jacket(o, .90, hem=.84, fem=True, seed=12)
    hands(o)
    trousers(o, .90, loose=-.006, seed=13, top=.92)
    boots(o)


def traveller(o):
    head(o, 'short')
    j = jacket(o, 1.0, puffy=.016, hem=.88, seed=17, collar='hood')
    hands(o)
    trousers(o, .98, seed=18, pockets=True)
    backpack(o, j)
    boots(o)


def coat(o):
    head(o, 'short')
    j = jacket(o, .99, long=True, seed=23, collar='scarf', tris=1250)
    hands(o)
    trousers(o, .92, seed=24, top=.92)
    satchel(o, j)
    boots(o)


def stoker(o):
    head(o, 'helmet', face=False)
    mask(o)
    goggles(o)
    j = jacket(o, 1.07, puffy=.012, hem=.90, seed=29)
    hands(o, 'boots')
    t = trousers(o, 1.05, mat='top', loose=.012, seed=30, top=.98, cuff=.25)
    belt(o, [j, t], w=1.07)
    boots(o, high=.30)


def woman(o):
    head(o, 'long', fem=True)
    j = jacket(o, .91, hem=.88, fem=True, puffy=.006, seed=35, collar='hood')
    hands(o)
    trousers(o, .92, loose=-.004, seed=36, top=.92, cuff=.24)
    belt(o, [j], y=1.0, w=.93)
    boots(o, high=.29)


FIGURES = {'docker': docker, 'mechanic': mechanic, 'clerk': clerk, 'traveller': traveller, 'coat': coat, 'stoker': stoker, 'woman': woman}


# ------------------------------------------------------------------ joints and the file


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def rig(p, limb_):
    """(limb, weight of the first joint, weight of the second) of a point."""
    x = abs(p.x)
    right = p.x > 0
    S, E, W = Vector(SHOULDER), Vector(ELBOW), Vector(WRIST)
    q = Vector((x, p.y, p.z))
    if limb_ in (ARM_L, ARM_R):
        return limb_, 1.0, 1.0
    if limb_ in (LEG_L, LEG_R):
        return limb_, 1.0, 1.0
    if limb_ is not None:
        return limb_, 0.0, smooth(1.49, 1.56, p.y) if limb_ == HEAD else 0.0
    d = (W - S).normalized()
    along = (q - S).dot(d)
    off = (q - S - d * along).length
    if p.y > .98 and along > -.05 and off < .13 and (along > .02 or x > .12):
        a = smooth(-.055, .065, along)
        e = (E - S).length
        if a > 0:
            return (ARM_R if right else ARM_L), a, smooth(e - .05, e + .05, along)
    if p.y < .97:
        # Coats and trousers follow the legs, softly near the middle.
        a = smooth(.965, .80, p.y) * smooth(-.012, .035, x)
        return (LEG_R if right else LEG_L), a, smooth(KNEE[1] + .055, KNEE[1] - .055, p.y)
    return TORSO, 0.0, 0.0


def gather(parts):
    """Vertices and indices of a figure's parts."""
    verts, index, seen = [], [], {}
    for o, mat, limb_ in parts:
        only(o)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        hard = len(o.data.polygons) < 60 and mat in ('dark', 'gear', 'accent')
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40 if hard else 80))
        me = o.data
        me.calc_loop_triangles()
        normals = [v.vector.copy() for v in me.corner_normals]
        for t in me.loop_triangles:
            for li in t.loops:
                v = me.vertices[me.loops[li].vertex_index].co
                n = normals[li]
                L, a, b = rig(Vector((v.x, v.z, -v.y)), limb_)
                rec = struct.pack('<3hBB3bxBBxx', *(max(-32767, min(32767, round(c * 8000))) for c in (v.x, v.z, -v.y)), L, STUFF.index(mat), *(round(max(-1, min(1, c)) * 127) for c in (n.x, n.z, -n.y)), round(a * 255), round(b * 255))
                if rec not in seen:
                    seen[rec] = len(verts)
                    verts.append(rec)
                index.append(seen[rec])
    return verts, index


def main():
    head_ = {'stuff': STUFF, 'joints': {'hip': HIP, 'knee': KNEE, 'shoulder': SHOULDER, 'elbow': ELBOW, 'neck': NECK}, 'scale': 8000, 'figures': []}
    blob = bytearray()
    shown = []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for k, (name, make) in enumerate(FIGURES.items()):
        parts = []
        make(parts)
        entry = {'name': name, 'lods': []}
        for lod in (0, 1):
            if lod:
                # From afar: a fifth of the triangles, no eyes, no brows.
                far = []
                for o, mat, limb_ in parts:
                    if mat == 'eye' or len(o.data.polygons) < 40 and mat in ('hair', 'gear'):
                        continue
                    q = o.copy()
                    q.data = o.data.copy()
                    bpy.context.collection.objects.link(q)
                    thin(q, max(12, sum(len(p.vertices) - 2 for p in q.data.polygons) * .2))
                    far.append((q, mat, limb_))
            verts, index = gather(far if lod else parts)
            at = len(blob)
            blob += b''.join(verts)
            ix = len(blob)
            blob += struct.pack(f'<{len(index)}H', *index)
            blob += b'\0' * (-len(blob) % 4)
            entry['lods'].append({'at': at, 'verts': len(verts), 'index': ix, 'count': len(index)})
            print(f'{name}: {len(index) // 3} triangles, {len(verts)} vertices')
        for o, _, _ in far:
            bpy.data.objects.remove(o)
        head_['figures'].append(entry)
        if ARGS[:1] == ['preview']:
            for o, mat, _ in parts:
                o.location.x += k * 1.15
                shown.append((o, mat))
        else:
            for o, _, _ in parts:
                bpy.data.objects.remove(o)
    with open(os.path.join(HERE, 'people.bin'), 'wb') as f:
        f.write(blob)
    with open(os.path.join(HERE, 'people.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(head_, f, separators=(',', ':'))
    print(f'people: {len(blob) // 1024} KB')
    if shown:
        preview(shown, ARGS[1])


def preview(shown, folder):
    col = {'skin': (.42, .25, .17), 'top': (.12, .15, .19), 'legs': (.07, .07, .075), 'boots': (.05, .035, .025), 'hair': (.03, .02, .015), 'accent': (.62, .20, .04), 'eye': (.01, .01, .012), 'gear': (.3, .3, .31), 'dark': (.03, .03, .033), 'pale': (.7, .7, .66)}
    mats = {}
    for n, c in col.items():
        m = bpy.data.materials.new(n)
        m.use_nodes = True
        b = next(q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Roughness'].default_value = .7
        mats[n] = m
    for o, mat in shown:
        o.data.materials.clear()
        o.data.materials.append(mats[mat])
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = 48, False
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .36, .38, 1)
    for p, e, s, c in (((-2, -5, 4), 350, 2, (1, .85, .7)), ((9, -4, 3), 260, 2, (.8, .9, 1)), ((3, 5, 4), 300, 3, (1, 1, 1))):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size, l.color = e, s, c
        q = bpy.data.objects.new('l', l)
        q.location = p
        q.rotation_euler = (Vector((3.4, 0, 1)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(q)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1920, 620
    for name, pos, to, lens in (('front', (3.45, 9.5, 1.3), (3.45, 0, .92), 42), ('back', (3.45, -9.5, 1.3), (3.45, 0, .92), 42), ('faces', (3.45, 5.5, 1.62), (3.45, 0, 1.58), 27)):
        cam.location, cam.data.lens = pos, lens
        cam.rotation_euler = (Vector(to) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        if name == 'faces':
            cam.data.type, cam.data.ortho_scale = 'ORTHO', 7.9
            sc.render.resolution_x, sc.render.resolution_y = 3840, 420
        sc.render.filepath = os.path.join(folder, f'people-{name}.png')
        bpy.ops.render.render(write_still=True)


main()
