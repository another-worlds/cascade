"""The outside of the player's ship, built by script in Blender.

    blender --background --factory-startup --python apps/mvp/models/make_ship.py -- apps/mvp/models

Writes ship.glb next to itself: the hull and its moving parts (stair,
upper-leaf, cargo-door, cargo-ramp, gear, bay-door). The inside, the glass and the lights
are the page's (src/ship.mjs); the numbers they share are the constants
below. Everything is made here from numbers: no outside assets, no picture
textures, clean materials only.

Frame: the page's, metres, x starboard, y up, -z forward, origin at the hull
centre. How it is made: a graphite inner frame (lofts, 3 cm under the surface)
and light panels (`skin`: a strip of a section's outline pulled along z) laid
over it with real gaps; every solid gets its own bevel, a node gets weighted
normals once, and the shade of near geometry goes into COLOR_0.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_models import OUT, P, TAU, lin, start  # noqa: E402

# name: (sRGB hex, roughness, metallic, emission). Preview only: the page has its own.
MATS = {
    'hull': (0xC9CDD0, 0.46, 0.08, 0), 'hullDark': (0x2F343A, 0.5, 0.2, 0), 'metal': (0xA48660, 0.36, 0.6, 0),
    'accent': (0xE07428, 0.48, 0.05, 0), 'recess': (0x0B0D0F, 0.9, 0.0, 0), 'landing': (0xFFFFFF, 0.4, 0.0, 3),
    'lamp': (0xFFF0D8, 0.4, 0.0, 2), 'navR': (0xFF2A1A, 0.4, 0.0, 3), 'navG': (0x22FF66, 0.4, 0.0, 3),
    'hatchLamp': (0xFFB53D, 0.4, 0.0, 2),
}
KEYS = list(MATS)

FRONT_Z, CARGO_Z = -7.0, 8.85
DECK, GROUND = -2.5, -3.5
POD_X, ENGINE_Y = 3.6, -0.4
FANS = (-3.4, 3.2)
GEAR = [(sx * 3.5, z) for z in (-5.5, 5.5) for sx in (-1, 1)]


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    hexa, rough, metal, glow = MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    c = (lin(hexa >> 16), lin(hexa >> 8 & 255), lin(hexa & 255), 1)
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if glow:
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = glow
    return m


# ------------------------------------------------------------------ solids
class Node:
    """One node of the file. Solids are given in its own frame (`origin` is its joint)."""

    def __init__(self, name, origin=(0, 0, 0)):
        self.name, self.origin = name, origin
        self.v, self.f, self.mi = [], [], []

    def put(self, verts, faces, mat, bevel=0.0, seg=1, kill=(), m=None, mir=False, away=None, face=None):
        """A solid: normals outward, edges over 25 degrees bevelled, the faces `kill` (never seen) dropped.
        `away`: an open sheet, its faces turned away from this point instead. `face`: only the edges of these
        faces are bevelled (a panel's outer side, not the corners down in the gap)."""
        if m is not None:
            verts = [m @ Vector(p) for p in verts]
        for s in ((1, -1) if mir else (1,)):
            bm = bmesh.new()
            vs = [bm.verts.new((p[0] * s, p[1], p[2])) for p in verts]
            fs = []
            for i, f in enumerate(faces):
                idx = []
                for k in f:
                    if vs[k] not in idx:
                        idx.append(vs[k])
                if len(idx) > 2:
                    try:
                        fs.append((i, bm.faces.new(idx)))
                    except ValueError:
                        pass
            bm.normal_update()
            if away is not None:
                c = Vector((away[0] * s, away[1], away[2]))
                for _, f in fs:
                    if f.normal.dot(f.calc_center_median() - c) < 0:
                        f.normal_flip()
            else:
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            dead = {f for i, f in fs if i in kill}
            seen = {f for i, f in fs if face is None or i in face}
            if bevel > 0:
                es = [e for e in bm.edges if len(e.link_faces) == 2 and seen & set(e.link_faces) and not (dead & set(e.link_faces)) and e.calc_face_angle(0) > math.radians(25)]
                if es:
                    bmesh.ops.bevel(bm, geom=es, offset=bevel, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True, material=-1)
            if dead:
                bmesh.ops.delete(bm, geom=[f for f in dead if f.is_valid], context='FACES')
            bm.verts.index_update()
            n0 = len(self.v)
            self.v += [tuple(v.co) for v in bm.verts]
            for f in bm.faces:
                self.f.append([n0 + v.index for v in f.verts])
                self.mi.append(KEYS.index(mat))
            bm.free()

    def box(self, c, s, mat, bevel=0.004, rot=(0, 0, 0), top=(1, 1), seg=1, **k):
        """Centre, size, `top`: the upper face's share in x and z; rot: degrees about x, y, z."""
        x, y, z = (v / 2 for v in s)
        v = [(sx * x * (top[0] if sy > 0 else 1), sy * y, sz * z * (top[1] if sy > 0 else 1)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        r = spin(*rot)
        v = [r @ Vector(p) + Vector(c) for p in v]
        self.put(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, bevel, seg, **k)

    def span(self, a, b, mat, bevel=0.004, **k):
        self.box([(p + q) / 2 for p, q in zip(a, b)], [abs(q - p) for p, q in zip(a, b)], mat, bevel, **k)

    def prism(self, poly, axis, a, b, mat, bevel=0.006, seg=1, **k):
        """A flat outline pulled along an axis. axis z: (x, y); axis x: (z, y); axis y: (x, z)."""
        at = {'z': lambda p, t: (p[0], p[1], t), 'x': lambda p, t: (t, p[1], p[0]), 'y': lambda p, t: (p[0], t, p[1])}[axis]
        n = len(poly)
        v = [at(p, a) for p in poly] + [at(p, b) for p in poly]
        self.put(v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, bevel, seg, **k)

    def ring(self, outer, inner, axis, a, b, mat, bevel=0.006, seg=1, kill_back=False, kill_in=False, kill_hole=False, **k):
        """A plate a…b with a hole; both outlines have the same number of points."""
        at = {'z': lambda p, t: (p[0], p[1], t), 'x': lambda p, t: (t, p[1], p[0]), 'y': lambda p, t: (p[0], t, p[1])}[axis]
        n = len(outer)
        v = [at(p, t) for t in (a, b) for loop in (outer, inner) for p in loop]
        f, kill = [], []
        for i in range(n):
            j = (i + 1) % n
            if kill_back:
                kill.append(len(f))
            if kill_in:
                kill += [len(f) + 2, len(f) + 3]
            if kill_hole:
                kill.append(len(f) + 3)
            f += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j), (i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i)]
        self.put(v, f, mat, bevel, seg, kill=kill, **k)

    def lathe(self, prof, c, axis, mat, n=24, bevel=0.0, seg=1, closed=False, a0=0.0, a1=TAU, kill=(), **k):
        """A profile [(radius, height)…] turned about `axis` through c. closed: the profile is a loop (a hoop);
        an arc a0…a1 less than the full turn is capped at both ends."""
        d = Vector(axis).normalized()
        u = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized()
        w = d.cross(u)
        full = a1 - a0 > TAU - 1e-6
        cols = n if full else n + 1
        m = len(prof)
        v = []
        for i in range(cols):
            a = a0 + (a1 - a0) * i / n
            e = u * math.cos(a) + w * math.sin(a)
            v += [Vector(c) + e * r + d * h for r, h in prof]
        f, dead = [], []
        for i in range(n):
            j = (i + 1) % cols
            for q in range(m if closed else m - 1):
                r = (q + 1) % m
                if q in kill:
                    dead.append(len(f))
                f.append((i * m + q, j * m + q, j * m + r, i * m + r))
        if not closed:
            f += [tuple(i * m for i in range(cols)), tuple(i * m + m - 1 for i in range(cols))]
        if not full:
            f += [tuple(range(m)), tuple((cols - 1) * m + q for q in range(m))]
        self.put(v, f, mat, bevel, seg, kill=dead, **k)

    def stud(self, c, out, r0, r1, h, mat, n=6, **k):
        """A low cone standing on a surface, without the face it stands on."""
        d = Vector(out).normalized()
        u = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized()
        w = d.cross(u)
        v = [Vector(c) + (u * math.cos(TAU * i / n) + w * math.sin(TAU * i / n)) * r + d * t for r, t in ((r0, 0), (r1, h)) for i in range(n)]
        self.put(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, kill=(0,), **k)

    def tube(self, a, b, r1, r2, mat, n=16, bevel=0.0, seg=1, **k):
        a, b = Vector(a), Vector(b)
        self.lathe([(r1, 0), (r2, (b - a).length)], a, b - a, mat, n, bevel, seg, **k)

    def pipe(self, pts, r, mat, n=8, **k):
        """A round pipe through the points, mitred at the corners."""
        pts = [Vector(p) for p in pts]
        v = []
        for i, p in enumerate(pts):
            d0 = (p - pts[i - 1]).normalized() if i else (pts[1] - p).normalized()
            d1 = (pts[i + 1] - p).normalized() if i < len(pts) - 1 else d0
            t = (d0 + d1).normalized()
            ref = Vector((0.31, 0.93, 0.19)).normalized()
            u = d0.cross(ref).normalized()
            w = d0.cross(u)
            for q in range(n):
                e = (u * math.cos(TAU * q / n) + w * math.sin(TAU * q / n)) * r
                # Slide the ring's point along the way in until it lies in the mitre plane.
                e -= d0 * (e.dot(t) / d0.dot(t))
                v.append(p + e)
        m = len(pts)
        f = [tuple(range(n)), tuple(range(m * n - 1, (m - 1) * n - 1, -1))]
        f += [(i * n + q, i * n + (q + 1) % n, (i + 1) * n + (q + 1) % n, (i + 1) * n + q) for i in range(m - 1) for q in range(n)]
        self.put(v, f, mat, **k)

    def rail(self, a, b, out, off=0.065, r=0.013, mat='metal', **k):
        """A grab rail from a to b, standing `off` out of the wall on two flanges."""
        a, b, o = Vector(a), Vector(b), Vector(out).normalized()
        d = (b - a).normalized() * off * 0.45
        self.pipe([a, a + o * off * 0.55, a + o * off + d, b + o * off - d, b + o * off * 0.55, b], r, mat, 6, **k)
        for p in (a, b):
            self.stud(p, o, r * 2.3, r * 2.0, 0.010, mat, 8, **k)

    def bolts(self, pts, out, r=0.011, mat='metal', **k):
        for p in pts:
            self.stud(p, out, r, r * 0.8, 0.006, mat, 6, **k)

    # -------------------------------------------------------------- lofted skins
    def skin(self, S, u0, u1, z0, z1, mat='hull', out=0.0, depth=0.045, gap=0.008, bevel=0.008, seg=1, closed=False, du=None, dz=None, **k):
        """A panel on the lofted body S: the outline from u0 to u1 (corner + share of the side), from z0 to z1
        (numbers, or functions of (x, y)), its outer face `out` proud of the surface, edges `gap` short of the line."""
        us = [(u0, gap)] + [(float(i), 0.0) for i in range(math.floor(u0 + 1 + 1e-6), math.ceil(u1 - 1e-6))] + [(u1, -gap)]
        if du:
            fine = []
            for (a, sa), (b, sb) in zip(us, us[1:]):
                fine.append((a, sa))
                la = (point(S, 0.5 * (val(z0, S, a) + val(z1, S, a)), a, sa) - point(S, 0.5 * (val(z0, S, b) + val(z1, S, b)), b, sb)).length
                q = max(1, round(la / du))
                fine += [(a + (b - a) * t / q, 0.0) for t in range(1, q)]
            us = fine + [us[-1]]
        def end(zf, sign, u, sh, inset):
            z = val(zf, S, u) if callable(zf) else zf
            for _ in range(4):
                p = point(S, z + sign * gap, u, sh, 0.0)
                z = zf(p[0], p[1]) if callable(zf) else zf
            return z + sign * gap
        a = [end(z0, 1, u, sh, 0) for u, sh in us]
        b = [end(z1, -1, u, sh, 0) for u, sh in us]
        lo, hi = max(a) + 0.03, min(b) - 0.03
        mids = [s[0] for s in S if lo < s[0] < hi]
        if dz:
            q = max(1, round((hi - lo) / dz))
            for t in range(1, q):
                z = lo + (hi - lo) * t / q
                if all(abs(z - m) > dz * 0.45 for m in mids):
                    mids.append(z)
        rows = [a] + [[z] * len(us) for z in sorted(mids)] + [b]
        m = len(us)
        v = [point(S, row[i], u, sh, ins) for ins in (-out, depth) for row in rows for i, (u, sh) in enumerate(us)]
        N = m * len(rows)
        f, kill = [], []
        shown = range(0, 2 * (len(rows) - 1) * (m - 1)) if closed else range(0, 2 * (len(rows) - 1) * (m - 1), 2)
        for r in range(len(rows) - 1):
            for i in range(m - 1):
                q = (r * m + i, r * m + i + 1, (r + 1) * m + i + 1, (r + 1) * m + i)
                f.append(q)
                if not closed:
                    kill.append(len(f))
                f.append(tuple(N + x for x in reversed(q)))
        for i in range(m - 1):
            e = N - m + i
            f += [(i, N + i, N + i + 1, i + 1), (e, e + 1, N + e + 1, N + e)]
        for r in range(len(rows) - 1):
            p, q = r * m, (r + 1) * m
            f += [(p, q, N + q, N + p), (p + m - 1, N + p + m - 1, N + q + m - 1, q + m - 1)]
        self.put(v, f, mat, bevel, seg, kill=kill, face=set(shown), **k)

    def frame(self, S, sides, z0, z1, mat='hullDark', inset=0.03, skip=None, **k):
        """The body under the panels: an open sheet, facing out."""
        zs = [z0] + [s[0] for s in S if z0 + 0.01 < s[0] < z1 - 0.01] + [z1]
        for za, zb in zip(zs, zs[1:]):
            pa, pb = offset(sect_at(S, za), inset), offset(sect_at(S, zb), inset)
            n = len(pa)
            c = (sum(p[0] for p in pa) / n, sum(p[1] for p in pa) / n, (za + zb) / 2)
            v, f = [], []
            for s in sides:
                i, j = s % n, (s + 1) % n
                q = len(v)
                v += [(*pa[i], za), (*pa[j], za), (*pb[j], zb), (*pb[i], zb)]
                f.append((q, q + 1, q + 2, q + 3))
            self.put(v, f, mat, away=c, **k)

    # -------------------------------------------------------------- the finished object
    def done(self, shade=not os.environ.get('SHIP_FAST')):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([P(*v) for v in self.v], [], self.f)
        for key in KEYS:
            me.materials.append(material(key))
        me.polygons.foreach_set('material_index', self.mi)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
        for e in bm.edges:
            e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(48)
        bm.to_mesh(me)
        bm.free()
        # Unused slots would become empty primitives.
        used = {p.material_index for p in me.polygons}
        o = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(o)
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        w.keep_sharp, w.weight, w.mode = True, 60, 'FACE_AREA'
        t = o.modifiers.new('tri', 'TRIANGULATE')
        t.keep_custom_normals = True
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me2
        me2.name = self.name
        keep = [i for i in range(len(KEYS)) if i in used]
        idx = [keep.index(p.material_index) for p in me2.polygons]
        me2.materials.clear()
        for i in keep:
            me2.materials.append(material(KEYS[i]))
        me2.polygons.foreach_set('material_index', idx)
        o.location = P(*self.origin)
        if shade:
            bake(me2)
        print(f'  {self.name}: {len(me2.polygons)} triangles')
        return o


# ------------------------------------------------------------------ shade of near geometry
RAYS = None


def bake(me, reach=1.1, count=32):
    """How much open space each corner sees (cosine-weighted rays up to `reach`), as COLOR_0, 0.45…1."""
    global RAYS
    if RAYS is None:
        RAYS = []
        for i in range(count):
            r, a = math.sqrt((i + 0.5) / count), TAU * i * 0.61803398875
            RAYS.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    lay = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    normals = [c.vector.copy() for c in me.corner_normals]
    seen = {}
    out = [1.0] * (len(me.loops) * 4)
    ray = tree.ray_cast
    for p in me.polygons:
        g = p.normal
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            n = normals[li]
            key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            val_ = seen.get(key)
            if val_ is None:
                u = n.orthogonal().normalized()
                w = n.cross(u)
                # A little off the surface, and a little toward the face's middle.
                at = me.vertices[vi].co + g * 0.004 + (p.center - me.vertices[vi].co) * 0.02
                hid = 0.0
                for a, b, c in RAYS:
                    hit = ray(at, u * a + w * b + n * c, reach)
                    if hit[0] is not None:
                        hid += 1 - (hit[3] / reach) ** 1.5
                k = 1 - hid / len(RAYS)
                val_ = seen[key] = 0.45 + 0.55 * min(1, k * 1.12)
            out[li * 4] = out[li * 4 + 1] = out[li * 4 + 2] = val_
    lay.data.foreach_set('color', out)
    me.color_attributes.active_color = lay
    me.color_attributes.render_color_index = 0


# ------------------------------------------------------------------ sections
def spin(rx, ry, rz):
    rx, ry, rz = (math.radians(a) for a in (rx, ry, rz))
    return Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(rz, 3, 'Z')


def section(z, yb, yt, w, wu, cb, ct, belt):
    """The page's twelve-point section (ship.mjs section())."""
    b0 = max(yb + cb, min(yt - ct, belt))
    b1 = min(yt - ct, b0 + max(0.02, (w - wu) * 0.8))
    return z, [(-(w - cb), yb), (w - cb, yb), (w, yb + cb), (w, b0), (wu, b1), (wu, yt - ct),
               (wu - ct, yt), (-(wu - ct), yt), (-wu, yt - ct), (-wu, b1), (-w, b0), (-w, yb + cb)]


def octo(z, cx, yb, yt, hw, c):
    """0 bottom, 1 lower outer chamfer, 2 outer side, 3 upper outer chamfer, 4 top, 5 upper inner, 6 inner side, 7 lower inner."""
    return z, [(cx - hw + c, yb), (cx + hw - c, yb), (cx + hw, yb + c), (cx + hw, yt - c), (cx + hw - c, yt), (cx - hw + c, yt), (cx - hw, yt - c), (cx - hw, yb + c)]


def sect_at(S, z):
    if z <= S[0][0]:
        return S[0][1]
    for (za, a), (zb, b) in zip(S, S[1:]):
        if z <= zb:
            t = (z - za) / (zb - za)
            return [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) for p, q in zip(a, b)]
    return S[-1][1]


def offset(pts, d):
    if not d:
        return pts
    n = len(pts)
    nor = []
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        l = math.hypot(x1 - x0, y1 - y0) or 1
        nor.append((-(y1 - y0) / l, (x1 - x0) / l))
    res = []
    for i in range(n):
        a, b = nor[i - 1], nor[i]
        k = d / max(0.35, 1 + a[0] * b[0] + a[1] * b[1])
        res.append((pts[i][0] + (a[0] + b[0]) * k, pts[i][1] + (a[1] + b[1]) * k))
    return res


def point(S, z, u, shift=0.0, inset=0.0):
    pts = offset(sect_at(S, z), inset)
    n = len(pts)
    k = math.floor(u + 1e-6)
    f = max(0.0, u - k)
    if f < 1e-5 and shift < 0:
        k, f = k - 1, 1.0
    a, b = Vector(pts[k % n]), Vector(pts[(k + 1) % n])
    p = a + (b - a) * f + (b - a).normalized() * shift
    return Vector((p.x, p.y, z))


def val(zf, S, u):
    if not callable(zf):
        return zf
    z = 0.0
    for _ in range(6):
        p = point(S, z, u)
        z = zf(p.x, p.y)
    return z


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def hole_in_rect(cx, cz, hx, hz, r, n=32):
    """A circle and the rectangle round it, point for point (the corners are kept)."""
    inner = [(cx + r * math.cos(TAU * (i + 0.5) / n), cz + r * math.sin(TAU * (i + 0.5) / n)) for i in range(n)]
    outer = []
    for x, z in inner:
        dx, dz = x - cx, z - cz
        t = min(hx / max(1e-9, abs(dx)), hz / max(1e-9, abs(dz)))
        outer.append([cx + dx * t, cz + dz * t])
    for sx in (-1, 1):
        for sz in (-1, 1):
            q = min(range(n), key=lambda i: (outer[i][0] - cx - sx * hx) ** 2 + (outer[i][1] - cz - sz * hz) ** 2)
            outer[q] = [cx + sx * hx, cz + sz * hz]
    return [tuple(p) for p in outer], inner


# The page's glazed head: S[0]…S[4]. The glass itself is drawn by the page.
HEAD = [
    section(-9.00, -0.30, 0.30, 0.70, 0.62, 0.15, 0.15, 0.0),
    section(-8.45, -0.45, 1.20, 1.45, 1.25, 0.30, 0.35, 0.0),
    section(-7.02, -0.30, 2.18, 2.20, 1.70, 0.30, 0.50, 0.35),
    section(-7.00, -2.85, 2.18, 2.20, 1.70, 0.55, 0.50, 0.35),
    section(-4.40, -2.85, 2.30, 2.35, 2.00, 0.55, 0.60, 0.35),
]
# The body: under the belt from the front face, all round from the canopy's back.
BODY = [
    section(-7.00, -2.80, 2.18, 1.95, 1.70, 0.50, 0.50, 0.35),
    section(-6.70, -2.85, 2.20, 2.225, 1.74, 0.55, 0.51, 0.35),
    section(-4.40, -2.85, 2.30, 2.35, 2.00, 0.55, 0.60, 0.35),
    section(-3.00, -2.85, 2.35, 2.39, 2.08, 0.55, 0.62, 0.35),
    section(-1.00, -2.85, 2.40, 2.40, 2.16, 0.55, 0.64, 0.35),
    section(1.50, -2.85, 2.41, 2.40, 2.20, 0.55, 0.65, 0.35),
    section(4.00, -2.85, 2.36, 2.40, 2.19, 0.55, 0.64, 0.35),
    section(6.00, -2.85, 2.21, 2.40, 2.14, 0.55, 0.61, 0.35),
    section(7.40, -2.85, 1.99, 2.40, 2.08, 0.55, 0.57, 0.35),
    section(8.85, -2.78, 1.66, 2.32, 1.94, 0.52, 0.52, 0.35),
]
POD = [
    octo(-7.40, POD_X, -1.06, 0.28, 0.66, 0.24),
    octo(-6.90, POD_X, -1.17, 0.40, 0.77, 0.26),
    octo(-6.30, POD_X, -1.31, 0.53, 0.88, 0.285),
    octo(-5.60, POD_X, -1.41, 0.62, 0.965, 0.30),
    octo(-4.90, POD_X, -1.45, 0.65, 1.00, 0.30),
    octo(5.10, POD_X, -1.45, 0.65, 1.00, 0.30),
    octo(6.10, POD_X, -1.425, 0.625, 0.985, 0.31),
    octo(7.10, POD_X, -1.34, 0.54, 0.925, 0.345),
    octo(8.15, POD_X, -1.17, 0.37, 0.79, 0.43),
]
SPINE = [(z, [(-b, y0), (b, y0), (b - 0.05, y1), (t, y2), (-t, y2), (-b + 0.05, y1)]) for z, b, t, y0, y1, y2 in (
    (-4.30, 0.62, 0.40, 2.20, 2.36, 2.40),
    (-3.55, 0.90, 0.62, 2.20, 2.52, 2.68),
    (-2.80, 0.96, 0.68, 2.20, 2.58, 2.76),
    (1.00, 0.98, 0.70, 2.20, 2.62, 2.80),
    (4.60, 0.94, 0.66, 2.20, 2.54, 2.72),
    (6.40, 0.80, 0.54, 1.95, 2.30, 2.46),
    (8.30, 0.60, 0.38, 1.60, 1.86, 1.98))]


# ------------------------------------------------------------------ the hull
def canopy(h):
    """Slim bars on the outside of the glass: the rings and the long edges that are there in the glass itself."""
    bar = dict(mat='hullDark', gap=0, closed=True)
    h.skin(HEAD, 2.90, 10.10, -7.036, -6.984, out=0.026, depth=0.006, bevel=0.010, **bar)       # the ring over the front face
    h.skin(HEAD, 3.72, 9.28, -4.445, -4.355, out=0.024, depth=0.085, bevel=0.012, **bar)      # the back ring
    h.skin(HEAD, 7.93, 17.07, -8.470, -8.430, out=0.018, depth=0.004, bevel=0.007, **bar)     # open over the pilot's view forward
    ring = offset(HEAD[0][1], -0.020), offset(HEAD[0][1], 0.018)
    h.ring(ring[0], ring[1], 'z', -9.022, -8.968, 'hullDark', 0.010)
    def edge(k, z0, z1, half, out=0.018):
        for s in (k, 13 - k):
            edge_bar(h, HEAD, s, z0, z1, half, out)
    for k, half in ((5, 0.020), (3, 0.020), (2, 0.026)):
        edge(k, -8.44, -7.03, half)
        edge(k, -8.998, -8.46, 0.017)
    edge(5, -6.99, -4.44, 0.024, 0.022)
    edge(4, -6.99, -4.44, 0.028, 0.022)                                                       # the sill of the side glass
    # The chin under the glass: its frame, its panels, the lamps and the sensor ball.
    h.skin(HEAD, 11.0, 14.0, -8.43, -7.02, 'hullDark', out=-0.02, depth=0.07, gap=0, bevel=0, closed=True)
    for z0, z1 in ((-8.43, -7.62), (-7.62, -7.02)):
        h.skin(HEAD, 13.0, 14.0, z0, z1, 'hull', out=0.012, depth=0.035, bevel=0.007, mir=True)
    h.skin(HEAD, 12.0, 13.0, -8.43, -8.22, 'hull', out=0.012, depth=0.035, bevel=0.007)
    h.skin(HEAD, 12.0, 13.0, -7.60, -7.44, 'hullDark', out=0.012, depth=0.035, bevel=0.007)
    y = -0.40
    h.lathe([(0.30, 0.05), (0.30, -0.02), (0.26, -0.045), (0.225, -0.045), (0.225, 0.05)], (0, y, -7.92), (0, 1, 0), 'metal', 24)
    h.lathe([(0.205, 0.03)] + [(0.205 * math.cos(a), -0.02 - 0.17 * math.sin(a)) for a in [math.radians(d) for d in range(0, 90, 15)]] + [(0.0001, -0.19)], (0, y, -7.92), (0, 1, 0), 'recess', 18)
    h.lathe([(0.075, 0), (0.075, 0.035), (0.055, 0.045), (0.050, 0.030), (0.0001, 0.030)], (0, y - 0.085, -8.075), (0, -0.45, -0.89), 'metal', 14)
    for x in (-0.72, 0.72):
        h.box((x, -0.375, -7.32), (0.40, 0.09, 0.22), 'hullDark', 0.016)
        for dx in (-0.095, 0.095):
            h.lathe([(0.075, 0), (0.075, 0.018), (0.060, 0.018), (0.056, 0.008)], (x + dx, -0.415, -7.32), (0, -1, 0), 'metal', 12)
            h.lathe([(0.056, 0), (0.050, 0.010), (0.0001, 0.014)], (x + dx, -0.415, -7.32), (0, -1, 0), 'landing', 12)


def edge_bar(h, S, k, z0, z1, half, out):
    """A bar along the corner k: `half` metres to each side of it."""
    zs = [z0] + [s[0] for s in S if z0 + 0.01 < s[0] < z1 - 0.01] + [z1]
    v = []
    for z in zs:
        # The back sinks 4 mm into the glass: no two faces in one plane.
        c = point(S, z, k, 0, 0.004)
        a, b = point(S, z, k, -half, 0.004), point(S, z, k, half, 0.004)
        ao, bo = point(S, z, k, -half * 0.62, -out), point(S, z, k, half * 0.62, -out)
        co = point(S, z, k, 0, -out)
        v += [a, ao, co, bo, b, c]
    n = 6
    f = [tuple(range(n)), tuple(range(len(v) - 1, len(v) - n - 1, -1))]
    f += [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(len(zs) - 1) for i in range(n)]
    h.put(v, f, 'hullDark')


def front(h):
    """The front face under the head: the door frame, the cheeks, lamps, rails."""
    # The face under the panels, with the doorway; the soffit behind the corner chamfers.
    out = [(0.60, -2.77), (1.44, -2.77), (1.92, -2.30), (1.92, -0.12), (0.60, -0.12)]
    h.prism(out, 'z', -6.972, -6.90, 'hullDark', 0, mir=True)
    h.prism([(1.60, -6.99), (2.17, -6.99), (2.19, -6.66), (1.60, -6.66)], 'y', -0.125, -0.10, 'hullDark', 0.0, mir=True)
    h.span((-0.62, -0.32, -6.972), (0.62, -0.12, -6.90), 'hullDark', 0)
    # The door frame: 12 cm of reveal and more, its seal, its orange edge.
    h.ring(rect(-0.67, -2.68, 0.67, -0.305), rect(-0.50, -2.50, 0.50, -0.40), 'z', -7.055, -6.87, 'hullDark', 0.014, 3)
    h.ring(rect(-0.506, -2.506, 0.506, -0.394), rect(-0.492, -2.496, 0.492, -0.408), 'z', -6.965, -6.935, 'recess', 0.003)
    for s in (-1, 1):
        h.span((s * 0.535, -2.30, -7.061), (s * 0.549, -0.62, -7.045), 'accent', 0.002)
        h.bolts([(s * 0.612, y, -7.055) for y in (-2.56, -2.1, -1.65, -1.2, -0.75, -0.36)], (0, 0, -1))
        h.rail((s * 0.80, -2.05, -7.0), (s * 0.80, -0.95, -7.0), (0, 0, -1), 0.075, 0.016)
        # Hinge knuckles of the stair.
        h.tube((s * 0.30, -2.545, -7.06), (s * 0.44, -2.545, -7.06), 0.028, 0.028, 'metal', 14, 0.004)
        h.box((s * 0.37, -2.585, -7.045), (0.10, 0.08, 0.05), 'hullDark', 0.008)
    h.box((0, -0.352, -7.058), (0.62, 0.038, 0.02), 'landing', 0.005)
    h.ring(rect(-0.335, -0.380, 0.335, -0.324), rect(-0.315, -0.369, 0.315, -0.335), 'z', -7.072, -7.05, 'metal', 0.003)
    # Cheeks: one big light panel a side, a graphite one under it.
    big = [(0.690, -2.10), (1.02, -2.27), (1.925, -2.27), (1.925, -0.14), (0.690, -0.14)]
    h.prism(big, 'z', -7.005, -6.95, 'hull', 0.009, mir=True)
    low = [(0.690, -2.125), (1.015, -2.292), (1.925, -2.292), (1.435, -2.775), (0.690, -2.775)]
    h.prism(low, 'z', -7.000, -6.95, 'hullDark', 0.009, mir=True)
    # The corner: a chamfer from the face to the side.
    h.skin(BODY, 2.0, 2.0 + 2.17 / 2.65, -7.0, -6.70, 'hull', depth=0.04, gap=0.008, mir=True)
    h.skin(BODY, 1.0, 2.0, -7.0, -6.70, 'hullDark', out=-0.004, depth=0.04, gap=0.008, mir=True)
    # Lamps in the cheeks.
    for s in (-1, 1):
        x, y = s * 1.42, -0.72
        h.box((x, y, -7.012), (0.50, 0.27, 0.05), 'hullDark', 0.020, seg=2)
        for dx in (-0.115, 0.115):
            h.lathe([(0.092, 0), (0.092, 0.022), (0.074, 0.022), (0.066, 0.004)], (x + dx, y, -7.036), (0, 0, -1), 'metal', 18)
            h.lathe([(0.067, 0), (0.062, 0.010), (0.0001, 0.016)], (x + dx, y, -7.036), (0, 0, -1), 'landing', 18)
    # Starboard: the door's panel. Port: the ground service port.
    h.box((0.965, -1.42, -7.012), (0.15, 0.24, 0.035), 'hullDark', 0.010)
    h.box((0.965, -1.365, -7.031), (0.105, 0.075, 0.008), 'recess', 0.002)
    for i in range(3):
        h.box((0.930 + i * 0.035, -1.455, -7.032), (0.022, 0.022, 0.012), 'metal', 0.003)
    h.box((0.965, -1.50, -7.032), (0.09, 0.014, 0.010), 'hatchLamp', 0.002)
    port(h, (-1.42, -1.55, -7.005), (0, 0, -1), 0.15)


def port(h, c, out, r):
    """A round service port: a flange with bolts, a cap with a grip."""
    c, o = Vector(c), Vector(out).normalized()
    u = o.cross(Vector((0, 1, 0)) if abs(o.y) < 0.9 else Vector((1, 0, 0))).normalized()
    w = o.cross(u)
    h.lathe([(r, -0.01), (r, 0.014), (r * 0.76, 0.014), (r * 0.74, 0.002)], c, o, 'hullDark', 20, 0.003)
    h.lathe([(r * 0.72, 0), (r * 0.72, 0.018), (r * 0.62, 0.026), (0.0001, 0.026)], c, o, 'metal', 20)
    h.bolts([c + (u * math.cos(TAU * i / 8) + w * math.sin(TAU * i / 8)) * r * 0.88 + o * 0.014 for i in range(8)], o, 0.009)
    a = c + o * 0.034
    m = Matrix.Translation(a) @ Matrix((u, w, o)).transposed().to_4x4()
    h.box((0, 0, 0), (r * 0.95, r * 0.22, 0.026), 'hullDark', 0.006, m=m)


def body(h):
    # The inner frame: under the belt from the corner chamfer, all round from the canopy's back.
    h.frame(BODY, (10, 11, 0, 1, 2), -6.985, -4.4)
    h.frame(BODY, range(12), -4.4, 8.84)
    low = lambda y: 2.0 + (y + 2.30) / 2.65
    # The head's shoulder band runs on into the body.
    h.skin(HEAD, low(-0.10), 4.0, -6.984, -4.40, 'hull', depth=0.12, gap=0.006, closed=True, mir=True, bevel=0.010)
    cuts = [-4.40, -1.60, 1.50, 4.50, 6.80, 8.70]
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        h.skin(BODY, 3.0, 4.0, a if i else -4.40, b, 'hull', mir=True)                                     # the shoulder line
    # Upper sides wrap over the roof's chamfer; the cuts lean back.
    lean = lambda z, k=0.32: (lambda x, y: z + k * (y - 1.2))
    big = [-4.36, -1.25, 1.95, 5.05, 7.05, 8.70]
    for i, (a, b) in enumerate(zip(big, big[1:])):
        z0 = a if i == 0 else lean(a)
        z1 = b if i == len(big) - 2 else lean(b)
        h.skin(BODY, 4.0, 6.0, z0, z1, 'hull', mir=True, bevel=0.012, dz=1.1)
        r0 = a if i == 0 else a + 0.32 * 1.05
        r1 = b if i == len(big) - 2 else b + 0.32 * 1.05
        h.skin(BODY, 6.0, 6.0 + 0.30, r0, r1, 'hull', mir=True, bevel=0.010)
    # Under the belt: behind the pods graphite, below them light.
    for a, b in ((-6.70, -4.60), (-4.60, -1.60), (-1.60, 1.50), (1.50, 4.50), (4.50, 7.05), (7.05, 8.70)):
        h.skin(BODY, 2.0, low(-1.02), a, b, 'hull', mir=True, du=0.7, dz=1.05, bevel=0.010)
        h.skin(BODY, 1.0, 2.0, a, b, 'hullDark', mir=True, bevel=0.012, dz=1.2)
        h.skin(BODY, 0.0, 1.0, a, b, 'hullDark', bevel=0.012, out=-0.004)
    for a, b in ((-6.70, -4.60), (4.95, 7.05), (7.05, 8.70)):
        h.skin(BODY, low(-1.02), 3.0 if a > 0 else low(-0.12), a, b, 'hull' if a < 0 or a > 7 else 'hullDark', mir=True, du=0.7, dz=1.05, bevel=0.010)
    # A rub rail on standoffs along the lower edge, warm metal.
    for a, b in ((-6.55, -2.0), (-1.7, 2.9), (3.2, 8.5)):
        n = 4
        for i in range(n):
            z = a + 0.15 + (b - a - 0.3) * i / (n - 1)
            x = point(BODY, z, 2.0).x
            h.box((x + 0.012, -2.17, z), (0.05, 0.10, 0.12), 'hullDark', 0.010, mir=True)
        pts = [(point(BODY, z, 2.0).x + 0.036, -2.17, z) for z in (a, *(s[0] for s in BODY if a + 0.1 < s[0] < b - 0.1), b)]
        h.pipe(pts, 0.024, 'metal', 8, mir=True)
    # The tail's collar.
    h.skin(BODY, 2.0, 10.0, 8.70, 8.862, 'hullDark', out=0.012, depth=0.10, gap=0.004, closed=True, bevel=0.012)
    # Belly: jacking pads and drain ports.
    for z in (-6.0, -2.9, 0.0, 2.9, 7.7):
        h.lathe([(0.13, 0.03), (0.13, -0.012), (0.10, -0.022), (0.07, -0.022), (0.06, -0.008), (0.0001, -0.008)], (0, -2.846, z), (0, 1, 0), 'metal', 20)


def rear(h):
    z = CARGO_Z
    # The face, the cargo doorway, the light columns, the upper wall with its louvres.
    h.prism([(1.55, -2.72), (1.78, -2.72), (2.27, -2.24), (2.27, 0.36), (1.90, 0.68), (1.90, 1.12), (1.40, 1.62), (0, 1.62), (0, -0.20), (1.55, -0.20)], 'z', 8.75, 8.818, 'hullDark', 0, mir=True)
    h.ring(rect(-1.62, -2.745, 1.62, -0.125), rect(-1.45, -2.50, 1.45, -0.30), 'z', 8.73, 8.90, 'hullDark', 0.014, 3)
    h.ring(rect(-1.456, -2.506, 1.456, -0.294), rect(-1.443, -2.495, 1.443, -0.307), 'z', 8.765, 8.79, 'recess', 0.003)
    # The slot under the sill where the ramp slides out.
    h.span((-1.37, -2.735, 8.895), (1.37, -2.600, 8.903), 'recess', 0)
    col = [(1.640, -2.24), (2.245, -2.24), (2.245, 0.20), (1.640, -0.14)]
    h.prism(col, 'z', 8.80, z + 0.004, 'hull', 0.009, mir=True)
    up = [(0.98, -0.105), (1.63, -0.105), (2.245, 0.24), (2.245, 0.34), (1.875, 0.66), (1.875, 1.10), (1.375, 1.59), (0.98, 1.59)]
    h.prism(up, 'z', 8.80, z + 0.004, 'hull', 0.009, mir=True)
    h.prism([(0.0, 1.02), (0.965, 1.02), (0.965, 1.59), (0.0, 1.59)], 'z', 8.80, z + 0.004, 'hull', 0.009, kill=(5,), mir=True)
    h.prism(rect(-0.965, -0.105, 0.965, 0.06), 'z', 8.80, z + 0.004, 'hull', 0.009)
    # Heat louvres between them.
    h.span((-0.955, 0.07, 8.80), (0.955, 1.01, 8.822), 'recess', 0)
    h.ring(rect(-0.965, 0.075, 0.965, 1.005), rect(-0.89, 0.145, 0.89, 0.935), 'z', 8.80, z + 0.022, 'hullDark', 0.010)
    for i in range(8):
        h.box((0, 0.19 + i * 0.1, 8.838), (1.78, 0.012, 0.062), 'metal' if i in (0, 7) else 'hullDark', 0.0, rot=(32, 0, 0))
    for x in (-0.30, 0.30):
        h.span((x - 0.016, 0.145, 8.82), (x + 0.016, 0.935, z + 0.016), 'hullDark', 0.004)
    h.box((0, 1.25, z + 0.012), (0.24, 0.11, 0.035), 'hullDark', 0.012)
    h.box((0, 1.25, z + 0.032), (0.17, 0.045, 0.014), 'lamp', 0.005)
    for s in (-1, 1):
        # Tail lamps, orange corner marks, bolts, rails, hinges.
        h.box((s * 1.60, 0.40, z + 0.012), (0.13, 0.66, 0.04), 'hullDark', 0.016)
        h.box((s * 1.60, 0.40, z + 0.034), (0.055, 0.54, 0.016), 'lamp', 0.006)
        h.span((s * 1.487, -2.30, z + 0.045), (s * 1.503, -0.50, z + 0.056), 'accent', 0.002)
        h.bolts([(s * 1.565, y, z + 0.05) for y in (-2.60, -2.2, -1.8, -1.4, -1.0, -0.6, -0.3)], (0, 0, 1))
        h.rail((s * 1.94, -2.08, z), (s * 1.94, -1.12, z), (0, 0, 1), 0.075, 0.016)
        h.box((s * 1.30, -0.02, z + 0.012), (0.30, 0.10, 0.05), 'hullDark', 0.012)
        h.box((s * 1.30, -0.03, z + 0.036), (0.20, 0.035, 0.012), 'lamp', 0.004)
    for x in (-0.95, 0.0, 0.95):
        h.box((x, -0.235, z + 0.075), (0.26, 0.10, 0.07), 'hullDark', 0.014)
        for dx in (-0.085, 0.085):
            h.tube((x + dx - 0.030, -0.285, z + 0.095), (x + dx + 0.030, -0.285, z + 0.095), 0.030, 0.030, 'metal', 14, 0.004)
    port(h, (1.94, -0.80, z + 0.004), (0, 0, 1), 0.12)


def dorsal(h):
    """The spine: a brow behind the canopy, two radiator bays, the mast between them, the tail."""
    bays = ((-2.75, 0.28), (1.52, 4.55))
    for a, b in ((-4.29, -2.75), (0.28, 1.52), (4.55, 8.30)):
        h.frame(SPINE, (1, 2, 3, 4, 5), a, b, inset=0.03)
    for a, b in bays:
        # The well: walls with a closed inside, a floor, fins, two long ribs.
        h.skin(SPINE, 1.0, 3.0, a, b, 'hullDark', out=-0.03, depth=0.10, gap=0, closed=True, bevel=0, mir=False)
        h.skin(SPINE, 4.0, 6.0, a, b, 'hullDark', out=-0.03, depth=0.10, gap=0, closed=True, bevel=0, mir=False)
        h.span((-0.80, 2.42, a - 0.02), (0.80, 2.455, b + 0.02), 'recess', 0)
        n = 20
        for i in range(n):
            z = a + 0.12 + (b - a - 0.24) * i / (n - 1)
            y = sect_at(SPINE, z)[3][1]
            h.box((0, y - 0.135, z), (1.16, 0.20, 0.016), 'metal', 0.0, rot=(-28, 0, 0), kill=(2,))
        for x in (-0.20, 0.20):
            ya, yb = sect_at(SPINE, a)[3][1], sect_at(SPINE, b)[3][1]
            v = [(x + dx, y + dy, z) for z, y in ((a, ya), (b, yb)) for dx, dy in ((-0.022, -0.10), (0.022, -0.10), (0.022, 0.004), (-0.022, 0.004))]
            h.put(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'hullDark', 0.006)
        # A slim rim round the bay.
        for u0, u1 in ((3.0, 3.07), (3.93, 4.0)):
            h.skin(SPINE, u0, u1, a, b, 'hullDark', out=0.006, depth=0.06, gap=0.002, closed=True, bevel=0.005)
    zs = [-4.28, -2.75, 0.28, 1.52, 4.55, 6.45, 8.28]
    for a, b in zip(zs, zs[1:]):
        bay = any(abs(a - q[0]) < 0.01 for q in bays)
        h.skin(SPINE, 1.0, 3.0, a, b, 'hull', bevel=0.012)
        h.skin(SPINE, 4.0, 6.0, a, b, 'hull', bevel=0.012)
        if not bay:
            h.skin(SPINE, 3.0, 4.0, a, b, 'hull', bevel=0.012)
    # The brow's front: a graphite face with two lamps, looking over the canopy.
    h.prism([(-0.60, 2.24), (0.60, 2.24), (0.55, 2.345), (0.385, 2.385), (-0.385, 2.385), (-0.55, 2.345)], 'z', -4.33, -4.24, 'hullDark', 0.008)
    # The end of the spine: a graphite face with a vent.
    h.prism(offset(SPINE[-1][1], 0.004), 'z', 8.25, 8.318, 'hullDark', 0.010)
    # The mast and the dome.
    y = 2.80
    h.lathe([(0.40, -0.05), (0.40, 0.035), (0.35, 0.065), (0.30, 0.065), (0.30, 0.02)], (0, y, 0.90), (0, 1, 0), 'hullDark', 28)
    h.lathe([(0.285, 0.0), (0.285, 0.06)] + [(0.285 * math.cos(a), 0.06 + 0.22 * math.sin(a)) for a in [math.radians(d) for d in range(15, 85, 15)]] + [(0.03, 0.281)], (0, y, 0.90), (0, 1, 0), 'hull', 24)
    h.lathe([(0.050, 0.26), (0.050, 0.31), (0.028, 0.34), (0.020, 0.36), (0.013, 0.585), (0.0001, 0.60)], (0, y, 0.90), (0, 1, 0), 'metal', 12)
    h.box((0, y + 0.45, 0.90), (0.26, 0.016, 0.02), 'metal', 0.004)
    h.box((0.47, y - 0.01, 1.22), (0.11, 0.05, 0.20), 'hullDark', 0.010)
    h.prism([(1.13, y), (1.29, y), (1.36, y + 0.34), (1.30, y + 0.34)], 'x', 0.463, 0.477, 'hullDark', 0.004)
    h.box((-0.47, y - 0.01, 1.22), (0.13, 0.05, 0.13), 'hullDark', 0.010)
    h.tube((-0.47, y, 1.22), (-0.47, y + 0.44, 1.22), 0.012, 0.006, 'metal', 8)
    # The tail part: a hatch with a grip, vents.
    for s in (-1, 1):
        for i in range(4):
            z = 5.0 + i * 0.13
            p = point(SPINE, z, 2.5, 0, -0.004)
            h.box((s * p.x, p.y, z), (0.18, 0.012, 0.055), 'recess', 0.0, rot=(0, 0, -s * 40))
    y6 = sect_at(SPINE, 5.6)[3][1]
    h.rail((-0.20, y6, 5.62), (0.20, y6, 5.62), (0, 1, 0), 0.06)
    # Walkway rails on the roof's edge.
    for a, b in ((-3.6, -2.0), (2.4, 4.0)):
        p, q = point(BODY, a, 6.12), point(BODY, b, 6.12)
        h.rail(p, q, (0, 1, 0), 0.085, 0.014, mir=True)


def on(S, z, u):
    """A frame lying on the body S: x aft along it, y along the outline, z out."""
    p = point(S, z, u)
    x = (point(S, z + 0.1, u) - point(S, z - 0.1, u)).normalized()
    y = (point(S, z, u + 0.05) - point(S, z, u - 0.05)).normalized()
    o = x.cross(y).normalized()
    pts = sect_at(S, z)
    if o.dot(p - Vector((sum(q[0] for q in pts) / len(pts), sum(q[1] for q in pts) / len(pts), z))) < 0:
        o = -o
    y = o.cross(x)
    return Matrix.Translation(p) @ Matrix((x, y, o)).transposed().to_4x4()


def lid(h, m, w, t, proud=0.0, **k):
    """An access panel: a seam, a lid a hair proud of the skin, quarter-turn fasteners, a finger slot."""
    m = m @ Matrix.Translation((0, 0, proud))
    h.box((0, 0, 0), (w, t, 0.004), 'recess', 0, m=m, mir=True, kill=(4,), **k)
    h.box((0, 0, 0.001), (w - 0.014, t - 0.014, 0.012), 'hull', 0.004, m=m, mir=True, kill=(4,), **k)
    for x in (-1, 1):
        for y in (-1, 1):
            h.stud((x * (w / 2 - 0.04), y * (t / 2 - 0.04), 0.006), (0, 0, 1), 0.013, 0.010, 0.0035, 'metal', 6, m=m, mir=True)
    h.box((0, -t / 2 + 0.045, 0.007), (0.10, 0.022, 0.003), 'recess', 0, m=m, mir=True, kill=(4,))


def gills(h, m, w, t, n, proud=0.0):
    """A louvred outlet: a rim, a dark back, tilted blades."""
    m = m @ Matrix.Translation((0, 0, proud))
    h.ring(rect(-w / 2, -t / 2, w / 2, t / 2), rect(-w / 2 + 0.025, -t / 2 + 0.025, w / 2 - 0.025, t / 2 - 0.025), 'z', -0.01, 0.014, 'hullDark', 0.005, m=m, mir=True, kill_back=True)
    h.box((0, 0, 0.001), (w - 0.04, t - 0.04, 0.003), 'recess', 0, m=m, mir=True, kill=(4,))
    for i in range(n):
        x = -w / 2 + 0.025 + (w - 0.05) * (i + 0.6) / n
        h.box((x, 0, 0.006), ((w - 0.05) / n * 0.72, t - 0.052, 0.004), 'hullDark', 0, rot=(0, 14, 0), m=m, mir=True, kill=(4,))


def cleat(h, m, proud=0.0):
    """A tie-down point: a cup with a bar across."""
    m = m @ Matrix.Translation((0, 0, proud))
    h.ring(rect(-0.085, -0.055, 0.085, 0.055), rect(-0.060, -0.032, 0.060, 0.032), 'z', -0.01, 0.010, 'hullDark', 0.005, m=m, mir=True, kill_back=True)
    h.box((0, 0, 0.001), (0.13, 0.075, 0.003), 'recess', 0, m=m, mir=True, kill=(4,))
    h.tube((0, -0.04, 0.006), (0, 0.04, 0.006), 0.009, 0.009, 'metal', 6, m=m, mir=True)


def details(h):
    ps = lambda y: 2.0 + (y + 1.15) / 1.50              # the pod's outer side by height
    bs = lambda y: 2.0 + (y + 2.30) / 2.65              # the body's lower side
    gills(h, on(POD, 2.95, 3.5), 1.50, 0.27, 15)
    gills(h, on(POD, -5.45, 3.5), 0.85, 0.24, 9, 0.020)
    lid(h, on(POD, 3.62, ps(-0.17)), 1.00, 0.46)
    lid(h, on(POD, -5.55, ps(-0.20)), 0.62, 0.36, 0.020)
    lid(h, on(POD, -2.85, ps(-0.88)), 0.90, 0.30)
    lid(h, on(POD, 5.70, ps(-0.17)), 0.70, 0.36, 0.016)
    for z in (-4.15, 1.75, 4.15):
        cleat(h, on(POD, z, ps(-0.88)))
    lid(h, on(BODY, 3.55, 4.45), 1.10, 0.50)
    gills(h, on(BODY, 0.35, 4.5), 1.30, 0.34, 13)
    lid(h, on(BODY, -5.60, bs(-1.52)), 0.90, 0.44)
    lid(h, on(BODY, 0.0, bs(-1.55)), 1.20, 0.44)
    lid(h, on(BODY, 6.0, bs(-1.52)), 0.90, 0.44)
    port(h, (point(BODY, -3.0, bs(-1.55)).x, -1.55, -3.0), (1, 0, 0), 0.13)
    port(h, (-point(BODY, -3.0, bs(-1.55)).x, -1.55, -3.0), (-1, 0, 0), 0.13)


def thrusters(h, c, out, up, w=0.42, d=0.30):
    """A reaction-control block: a housing and four small bells."""
    o = Vector(out).normalized()
    f = Vector(up).normalized()
    s = f.cross(o)
    m = Matrix.Translation(c) @ Matrix((f, s, o)).transposed().to_4x4()
    h.box((0, 0, 0.012), (w, d, 0.075), 'hullDark', 0.022, seg=3, m=m, mir=True)
    for dx in (-w * 0.22, w * 0.22):
        for dy in (-d * 0.21, d * 0.21):
            h.lathe([(0.030, 0.035), (0.050, 0.082), (0.043, 0.082), (0.022, 0.052), (0.0001, 0.052)], (dx, dy, 0), (0, 0, 1), 'metal', 10, m=m, mir=True)


def fins(h):
    """Two short tail fins on the roof's shoulders: antennas and the rear thrusters' boom."""
    base = Vector((1.70, 1.62, 0))
    m = Matrix.Translation(base) @ Matrix.Rotation(math.radians(-24), 4, 'Z')
    core = [(5.75, 0.0), (7.42, 1.10), (8.72, 1.18), (8.86, 1.04), (8.62, 0.0)]
    h.prism(core, 'x', -0.035, 0.035, 'hullDark', 0.014, m=m, mir=True)
    a = [(6.22, 0.16), (7.50, 0.99), (8.10, 1.03), (7.92, 0.16)]
    b = [(7.945, 0.16), (8.125, 1.03), (8.68, 1.065), (8.50, 0.16)]
    for q in (a, b):
        h.prism(q, 'x', -0.056, 0.056, 'hull', 0.012, m=m, mir=True)
    h.prism([(5.60, -0.30), (6.10, 0.10), (8.60, 0.10), (8.68, -0.30)], 'x', -0.10, 0.10, 'hullDark', 0.030, 3, m=m, mir=True)
    h.prism([(7.44, 1.085), (7.47, 1.115), (8.70, 1.195), (8.73, 1.165)], 'x', -0.038, 0.038, 'accent', 0.004, m=m, mir=True)


def pylons(h):
    """The arms between body and pods, their fairings, two pipes on top."""
    prof = [(-4.40, 0.02), (-4.27, 0.15), (5.07, 0.15), (5.20, 0.02), (5.20, -0.55), (4.90, -0.85), (-3.95, -0.85), (-4.40, -0.45)]
    h.prism(prof, 'x', 2.36, 2.66, 'hullDark', 0.02, mir=True)
    for a, b in ((-4.1, -2.45), (-0.95, 0.75), (2.55, 4.9)):
        # A light cover from the shoulder to the pod.
        v = [(x, y, z) for z, e in ((a, 0.10), (a + 0.12, 0), (b - 0.12, 0), (b, 0.10)) for x, y in ((2.40, 0.30 - e), (2.74, 0.36 - e), (2.74, 0.10), (2.40, 0.10))]
        f = [(0, 1, 2, 3), (12, 13, 14, 15)] + [(r * 4 + i, r * 4 + (i + 1) % 4, r * 4 + 4 + (i + 1) % 4, r * 4 + 4 + i) for r in range(3) for i in range(4)]
        h.put(v, f, 'hull', 0.012, mir=True)
    for x, r in ((2.475, 0.032), (2.565, 0.022)):
        h.pipe([(x, 0.19, -4.2), (x, 0.19, 5.0)], r, 'metal', 8, mir=True)
    for z in (-2.1, -1.3, 1.1, 2.2):
        h.box((2.52, 0.195, z), (0.22, 0.09, 0.05), 'hullDark', 0.010, mir=True)


def pod(h):
    kw = dict(mir=True)
    # ---- the frame, with the fans' wells, the hatch niche (starboard) and the gear left open where needed.
    cuts = [-6.75, -4.17, -2.63, 0.28, 1.72, 2.43, 3.97, 8.13]
    for a, b in zip(cuts, cuts[1:]):
        blown = any(a < f < b and b - a < 1.6 for f in FANS)
        sides = [i for i in range(8) if not (blown and i in (0, 4))]
        if a == 0.28:
            sides.remove(2)
            h.span((4.52, -1.16, a), (4.57, 0.36, b), 'hullDark', 0)      # starboard gets its niche below
            h.v, h.f, h.mi = h.v[:-8], h.f[:-6], h.mi[:-6]
            h.ring(rect(a, -1.16, b, 0.36), rect(0.622, -0.318, 1.378, 0.318), 'x', 4.30, 4.57, 'hullDark', 0)
            h.span((-4.57, -1.16, a), (-4.52, 0.36, b), 'hullDark', 0)
        h.frame(POD, sides, a, b, **kw)
    # ---- the nose: a raked intake. A light lip, a metal bead, the throat, a compressor behind struts.
    def ringat(hw, hh, c, z0, k=0.34):
        pts = octo(0, POD_X, -0.385 - hh, -0.385 + hh, hw, c)[1]
        return [(x, y, z0 - k * (y + 0.385)) for x, y in pts]
    def hoop(rings, mat, bevel):
        v = [p for r in rings for p in r]
        n = len(rings)
        f = [(r * 8 + i, r * 8 + (i + 1) % 8, (r + 1) % n * 8 + (i + 1) % 8, (r + 1) % n * 8 + i) for r in range(n) for i in range(8)]
        h.put(v, f, mat, bevel, 2, kill=tuple(range(8 * n - 8, 8 * n)), **kw)
    hoop([ringat(0.815, 0.830, 0.275, -6.855), ringat(0.770, 0.782, 0.258, -7.03), ringat(0.725, 0.735, 0.243, -7.03), ringat(0.700, 0.710, 0.235, -6.90)], 'hull', 0.014)
    hoop([ringat(0.700, 0.710, 0.235, -6.955), ringat(0.676, 0.686, 0.227, -6.955), ringat(0.664, 0.674, 0.223, -6.90), ringat(0.700, 0.710, 0.235, -6.90)], 'metal', 0.005)
    throat(h, ringat(0.668, 0.678, 0.224, -6.905) + ringat(0.64, 0.645, 0.23, -6.72, 0.24) + ringat(0.585, 0.585, 0.24, -6.38, 0.0), 'hullDark', 'recess')
    mid = (POD_X, -0.40, -6.44)
    h.lathe([(0.60, 0.0), (0.60, 0.05), (0.560, 0.075), (0.535, 0.045), (0.535, 0.0)], mid, (0, 0, -1), 'metal', 28, closed=True, kill=(4,), **kw)
    for i in range(16):
        a = TAU * i / 16
        v = []
        for r, tw, w in ((0.17, 0.35, 0.050), (0.36, 0.75, 0.062), (0.545, 1.05, 0.070)):
            e, t = Vector((math.cos(a + r * 0.5), math.sin(a + r * 0.5), 0)), Vector((-math.sin(a + r * 0.5), math.cos(a + r * 0.5), 0))
            c0 = Vector(mid) + e * r + Vector((0, 0, -0.005))
            along = t * math.sin(tw) * w + Vector((0, 0, -1)) * math.cos(tw) * w * 0.7
            th = (t * math.cos(tw) + Vector((0, 0, 1)) * math.sin(tw)) * 0.004
            v += [c0 - along + th, c0 + along + th, c0 + along - th, c0 - along - th]
        h.put(v, [(0, 1, 2, 3), (11, 10, 9, 8)] + [(r * 4 + q, r * 4 + (q + 1) % 4, r * 4 + 4 + (q + 1) % 4, r * 4 + 4 + q) for r in range(2) for q in range(4)], 'metal', kill=(0, 1), **kw)
    for a in (90, 210, 330):
        e = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
        h.box(Vector((POD_X, -0.41, -6.74)) + e * 0.45, (0.62, 0.034, 0.26), 'hull', 0.010, rot=(0, 0, a), **kw)
    # The body in the middle with the navigation lamp at its tip.
    c = [octo(0, POD_X, -0.42 - q, -0.42 + q, q, q * 0.42)[1] for q in (0.20, 0.20, 0.145, 0.085)]
    v = [(x, y, z) for pts, z in zip(c, (-6.42, -6.90, -7.14, -7.245)) for x, y in pts]
    h.put(v, [tuple(range(8)), tuple(range(31, 23, -1))] + [(r * 8 + i, r * 8 + (i + 1) % 8, r * 8 + 8 + (i + 1) % 8, r * 8 + 8 + i) for r in range(3) for i in range(8)], 'hull', 0.010, kill=(0,), **kw)
    for s, key in ((-1, 'navR'), (1, 'navG')):
        h.lathe([(0.066, 0), (0.066, 0.020), (0.045, 0.036), (0.0001, 0.040)], (s * POD_X, -0.42, -7.243), (0, 0, -1), key, 18)
        h.lathe([(0.082, -0.01), (0.082, 0.014), (0.066, 0.014), (0.066, -0.01)], (s * POD_X, -0.42, -7.243), (0, 0, -1), 'metal', 18, closed=True)
    # Nose cowl: big wrapped panels, their front edge on the rake.
    ylo = -0.60
    side = lambda y: 2.0 + (y + 1.15) / 1.50
    for u0, u1, mat in ((side(ylo) + 0.012, 4.0, 'hull'), (2.0, side(ylo) - 0.012, 'hull'), (1.0, 2.0, 'hullDark'), (4.0, 5.0, 'hull'), (5.0, 7.0, 'hull'), (7.0, 8.0, 'hullDark')):
        h.skin(POD, u0, u1, lambda x, y: -6.862 - 0.34 * (y + 0.385), -4.64, mat, out=0.020, depth=0.03, bevel=0.012 if mat == 'hull' else 0.010, **kw)
    h.skin(POD, 0.0, 1.0, -6.62, -6.16, 'hullDark', **kw)
    # ---- the cowling splits: a deep ring with clamps.
    for z in (-4.57, 4.57):
        for k in range(1, 8):
            if k == 4 or k == 0:
                continue
            p = point(POD, z, k + 0.5, 0, 0.004)
            q = point(POD, z, k + 0.5, 0, -1.0) - p
            q.z = 0
            m = Matrix.Translation(p) @ Matrix((Vector((0, 0, 1)), q.normalized().cross(Vector((0, 0, 1))), q.normalized())).transposed().to_4x4()
            h.box((0, 0, -0.008), (0.125, 0.10, 0.035), 'metal', 0.008, m=m, **kw)
    # ---- the middle: the upper row wraps over the chamfer, the lower row is narrow, an orange line between.
    lean = lambda z, k=0.45: (lambda x, y: z + k * (y - 0.0))
    up0, lo1 = side(ylo) + 0.012, side(ylo) - 0.012
    h.skin(POD, up0, 4.0, -4.50, lean(-1.65), 'hull', bevel=0.012, **kw)
    h.skin(POD, up0, 4.0, lean(-1.65), 0.262, 'hull', bevel=0.012, **kw)
    h.skin(POD, 3.0, 4.0, 0.262, 1.738, 'hull', bevel=0.012, **kw)
    h.skin(POD, up0, 4.0, 1.738, 4.50, 'hull', bevel=0.012, **kw)
    for a, b in ((-4.50, -1.70), (-1.70, 1.40), (1.40, 4.50)):
        h.skin(POD, 2.0, lo1, a, b, 'hull', bevel=0.010, **kw)
        h.skin(POD, 1.0, 2.0, a, b, 'hullDark', bevel=0.012, **kw)
        h.skin(POD, 7.0, 8.0, a, b, 'hullDark', bevel=0.012, **kw)
        h.skin(POD, 5.0, 6.0, a, b, 'hull', bevel=0.012, **kw)
    for a, b in ((-4.50, 0.0), (0.0, 4.50)):
        h.skin(POD, 6.0, 7.0, a, b, 'hullDark', **kw)
    for a, b in ((-6.55, -4.66), (-4.48, 4.48), (4.66, 7.6)):
        zs = [a] + [s[0] for s in POD if a + 0.05 < s[0] < b - 0.05] + [b]
        g = -0.016 if abs(a) < 4.6 else -0.002
        for p, q in zip(zs, zs[1:]):
            xa, xb = sect_at(POD, p)[2][0], sect_at(POD, q)[2][0]
            ya, yb = (point(POD, z, side(ylo)).y for z in (p, q))
            v = [(x + dx, y + dy, z) for z, x, y in ((p, xa, ya), (q, xb, yb)) for dx, dy in ((-0.04, -0.008), (g, -0.008), (g, 0.008), (-0.04, 0.008))]
            h.put(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'accent', 0, **kw)
    # ---- top and bottom: the fans' plates and the panels between them.
    for y0, y1, d in ((0.62, 0.65, 1), (-1.42, -1.45, -1)):
        for fz in FANS:
            o, i = hole_in_rect(POD_X, fz, 0.72, 0.77, 0.66)
            h.ring(o, i, 'y', y0 - 0.03 * d, y0, 'hullDark', 0, kill_back=True, kill_in=True, **kw)
            o, i = hole_in_rect(POD_X, fz, 0.692, 0.752, 0.675)
            h.ring(o, i, 'y', y0 - 0.01 * d, y1, 'hull' if d > 0 else 'hullDark', 0.007, 1, kill_back=True, kill_hole=True, **kw)
            fan(h, (POD_X, y1, fz), d)
        for a, b in ((-4.50, -4.17), (-2.63, -0.95), (-0.95, 0.75), (0.75, 2.43), (3.97, 4.50)):
            u = 4.0 if d > 0 else 0.0
            h.skin(POD, u, u + 1.0, a, b, 'hull' if d > 0 else 'hullDark', bevel=0.010, **kw)
    # Non-slip treads on the pod's top between the fans.
    for i in range(12):
        h.box((POD_X, 0.6515, -2.25 + i * 0.105), (0.70, 0.006, 0.03), 'hullDark', 0.0, kill=(2,), **kw)
    for z in (-0.35, 1.85):
        h.rail((POD_X + 0.62, 0.65, z - 0.42), (POD_X + 0.62, 0.65, z + 0.42), (0, 1, 0), 0.075, 0.015, **kw)
    # ---- rear cowl, narrowing to the engine's round.
    ends = 8.15
    for a, b in ((4.64, 6.60), (6.60, ends)):
        z0 = a if a < 5 else lean(a, 0.35)
        z1 = b if b > 8 else lean(b, 0.35)
        h.skin(POD, up0, 4.0, z0, z1, 'hull', out=0.016, depth=0.03, bevel=0.012, **kw)
        h.skin(POD, 2.0, lo1, z0, z1, 'hull', out=0.016, depth=0.03, bevel=0.010, **kw)
        h.skin(POD, 1.0, 2.0, a, b, 'hullDark', out=0.016, depth=0.03, bevel=0.010, **kw)
        h.skin(POD, 4.0, 5.0, a, b, 'hull', out=0.016, depth=0.03, bevel=0.010, **kw)
        h.skin(POD, 5.0, 7.0, a, b, 'hull', out=0.016, depth=0.03, bevel=0.010, **kw)
        h.skin(POD, 7.0, 8.0, a, b, 'hullDark', out=0.016, depth=0.03, bevel=0.010, **kw)
    h.skin(POD, 0.0, 1.0, 6.14, ends, 'hullDark', out=0.016, depth=0.03, bevel=0.010, **kw)
    # A cooling slot in the rear cowl's top.
    for i in range(5):
        z = 6.95 + i * 0.12
        y = sect_at(POD, z)[4][1]
        h.box((POD_X, y + 0.018, z), (0.62, 0.012, 0.05), 'recess', 0, kill=(2,), rot=(5, 0, 0), **kw)


def throat(h, pts, mat, back):
    """Eight-point rings as an open throat whose faces look inward and forward, closed at the far end."""
    n = len(pts) // 8
    f = [(r * 8 + i, r * 8 + (i + 1) % 8, r * 8 + 8 + (i + 1) % 8, r * 8 + 8 + i) for r in range(n - 1) for i in range(8)]
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    for s in (1, -1):
        v0 = len(h.v)
        h.v += [(p[0] * s, p[1], p[2]) for p in pts]
        for q in f + [tuple(range((n - 1) * 8, n * 8))]:
            a = [Vector(h.v[v0 + i]) for i in q]
            nn = (a[1] - a[0]).cross(a[2] - a[0])
            mid = sum(a, Vector()) / len(a)
            look = Vector((cx * s, cy, mid.z - 0.6)) - mid
            h.f.append([v0 + i for i in (q if nn.dot(look) > 0 else reversed(q))])
            h.mi.append(KEYS.index(back if len(q) == 8 else mat))


def fan(h, c, d):
    """A lift fan in its well: lip, orange ring, curved vanes, hub. d: +1 on the top, -1 on the belly."""
    kw = dict(mir=True)
    ax = (0, d, 0)
    h.lathe([(0.672, 0.0), (0.660, 0.022), (0.625, 0.022), (0.600, -0.010), (0.600, -0.28), (0.63, -0.02)], c, ax, 'metal', 28, closed=True, kill=(4, 5), **kw)
    h.lathe([(0.694, -0.004), (0.694, 0.0065), (0.655, 0.0065), (0.655, -0.004)], c, ax, 'accent', 28, closed=True, kill=(2, 3), **kw)
    h.lathe([(0.0001, -0.27), (0.606, -0.27), (0.606, -0.30), (0.0001, -0.30)], c, ax, 'recess', 24, kill=(1, 2), **kw)
    h.lathe([(0.155, -0.27), (0.155, -0.035), (0.125, -0.008), (0.0001, 0.004)], c, ax, 'hullDark', 16, **kw)
    h.lathe([(0.062, -0.006), (0.062, 0.010), (0.050, 0.014), (0.0001, 0.014)], c, ax, 'metal', 10, **kw)
    n, m = (12 if d > 0 else 16), 3
    for i in range(n):
        v = []
        for q in range(m):
            t = q / (m - 1)
            r = 0.15 + 0.455 * t
            a = TAU * i / n + d * (0.46 * t * t + 0.10 * t)
            u = Vector((math.cos(a), 0, math.sin(a)))
            w = Vector((-math.sin(a), 0, math.cos(a)))
            p = Vector(c) + u * r
            for along, dy in ((-0.006, -0.030), (0.006, -0.030), (0.040, -0.115), (0.028, -0.115)):
                v.append(p + w * along * (0.8 + 0.6 * t) + Vector((0, dy * d, 0)))
        f = [(r * 4 + k, r * 4 + (k + 1) % 4, r * 4 + 4 + (k + 1) % 4, r * 4 + 4 + k) for r in range(m - 1) for k in range(4)]
        h.put(v, f + [(0, 1, 2, 3), tuple(range(4 * m - 1, 4 * m - 5, -1))], 'hullDark', kill=(len(f), len(f) + 1, *range(2, len(f), 4)), **kw)
    # The guard: a ring and three spokes, level with the lip.
    h.lathe([(0.392, -0.014), (0.392, 0.004), (0.376, 0.004), (0.376, -0.014)], c, ax, 'metal', 20, closed=True, kill=(3,), **kw)
    for i in range(6):
        a = TAU * (i + 0.5) / 6
        u = Vector((math.cos(a), 0, math.sin(a)))
        p, q = Vector(c) + u * 0.14, Vector(c) + u * 0.612
        mid = (p + q) / 2 + Vector((0, -0.006 * d, 0))
        h.box(mid, ((q - p).length, 0.016, 0.018), 'metal', 0.0, rot=(0, -math.degrees(a), 0), **kw)


def engine(h):
    kw = dict(mir=True)
    c = (POD_X, ENGINE_Y, 0)
    ax = (0, 0, 1)
    h.prism(offset(POD[-1][1], 0.012), 'z', 8.05, 8.118, 'hullDark', 0, **kw)
    # The collar and its cooling slot, the petals, the bell.
    h.lathe([(0.725, 8.08), (0.725, 8.20), (0.700, 8.235), (0.672, 8.235), (0.672, 8.08)], c, ax, 'metal', 32, 0.0, **kw)
    h.lathe([(0.655, 8.10), (0.655, 8.40), (0.60, 8.40), (0.60, 8.10)], c, ax, 'recess', 32, **kw)
    n = 13
    for i in range(n):
        a0, a1 = TAU * (i + 0.035) / n, TAU * (i + 0.965) / n
        h.lathe([(0.690, 8.26), (0.692, 8.42), (0.655, 8.70), (0.612, 8.86), (0.582, 8.86), (0.625, 8.68), (0.655, 8.42), (0.655, 8.26)], c, ax, 'hullDark', 2, closed=True, kill=(4, 5, 6, 7), a0=a0, a1=a1, **kw)
        a = (a0 + a1) / 2
        u = Vector(ax).cross(Vector((0, 1, 0))).normalized()
        w = Vector(ax).cross(u)
        e = u * math.cos(a) + w * math.sin(a)
        h.box(Vector(c) + e * 0.697 + Vector((0, 0, 8.345)), (0.075, 0.022, 0.12), 'metal', 0, rot=(0, 0, math.degrees(math.atan2(e.y, e.x)) - 90), kill=(2,), **kw)
    h.lathe([(0.495, 8.50), (0.555, 8.985), (0.562, 9.0), (0.545, 9.012), (0.532, 9.0), (0.470, 8.62), (0.466, 8.55), (0.495, 8.50)][:-1], c, ax, 'metal', 32, closed=True, **kw)
    for z, r in ((8.72, 0.535), (8.88, 0.555)):
        h.lathe([(r + 0.005, z - 0.016), (r + 0.012, z), (r + 0.005, z + 0.016), (r - 0.025, z + 0.016), (r - 0.025, z - 0.016)], c, ax, 'metal', 32, closed=True, kill=(2, 3, 4), **kw)
    # Inside: fine ribs, the dark back with the injector's rings.
    for i in range(20):
        a = TAU * i / 20
        e = Vector((math.cos(a), math.sin(a), 0))
        p, q = Vector(c) + e * 0.472 + Vector((0, 0, 8.63)), Vector(c) + e * 0.522 + Vector((0, 0, 8.95))
        s = e.cross(Vector(ax)) * 0.006
        i_ = -e * 0.012
        h.put([p + s, p - s, p - s * 0.6 + i_, p + s * 0.6 + i_, q + s, q - s, q - s * 0.6 + i_ * 0.6, q + s * 0.6 + i_ * 0.6], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'hullDark', kill=(2,), **kw)
    h.lathe([(0.0001, 8.50), (0.475, 8.50), (0.475, 8.565), (0.0001, 8.565)], c, ax, 'recess', 24, kill=(0, 1), **kw)
    for r in (0.36, 0.19):
        h.lathe([(r + 0.022, 8.56), (r + 0.014, 8.595), (r - 0.014, 8.595), (r - 0.022, 8.56)], c, ax, 'hullDark', 24, closed=True, kill=(3,), **kw)


def wells(h):
    """Housings on the pods' bellies that the gear's feet close when it is up."""
    for gz in (-5.5, 5.5):
        x = 3.5
        y1 = -1.585
        o0, o1 = (0.52, 0.64), (0.455, 0.555)
        i0 = (0.405, 0.505)
        ytop = -1.36
        def loop(hx, hz, c):
            return [(x - hx + c, gz - hz), (x + hx - c, gz - hz), (x + hx, gz - hz + c), (x + hx, gz + hz - c), (x + hx - c, gz + hz), (x - hx + c, gz + hz), (x - hx, gz + hz - c), (x - hx, gz - hz + c)]
        A, B, C = loop(*o0, 0.10), loop(*o1, 0.08), loop(*i0, 0.05)
        v = [(p[0], ytop, p[1]) for p in A] + [(p[0], y1 + 0.05, p[1]) for p in loop(0.50, 0.615, 0.10)] + [(p[0], y1, p[1]) for p in B] + [(p[0], y1, p[1]) for p in C] + [(p[0], ytop, p[1]) for p in C]
        f = []
        for r in range(5):
            for i in range(8):
                j = (i + 1) % 8
                q = (r + 1) % 5
                f.append((r * 8 + i, r * 8 + j, q * 8 + j, q * 8 + i))
        h.put(v, f, 'hullDark', 0.010, kill=tuple(range(32, 40)), mir=True)
        # The ceiling and the leg's collar.
        h.span((x - 0.41, -1.36, gz - 0.51), (x + 0.41, -1.345, gz + 0.51), 'recess', 0, mir=True)
        h.lathe([(0.22, 0.0), (0.22, -0.045), (0.20, -0.055), (0.155, -0.055), (0.155, 0.0)], (x, -1.36, gz), (0, 1, 0), 'metal', 24, mir=True)
        for s in (-1, 1):
            h.span((x + s * 0.418, y1 - 0.004, gz - 0.44), (x + s * 0.430, y1 + 0.006, gz + 0.44), 'accent', 0.0, mir=True)


def engines(h):
    engine(h)
    wells(h)


def hatch(h):
    """The power block's hatch on the starboard pod: a flat housing round the niche, the orange frame.
    The page puts the door and the block there (work/props.mjs buildHatch)."""
    z, x = 1.0, 4.6
    o = [(z - 0.72, -0.575), (z + 0.72, -0.575), (z + 0.72, 0.50), (z - 0.72, 0.50)]
    i = [(z - 0.378, -0.318), (z + 0.378, -0.318), (z + 0.378, 0.318), (z - 0.378, 0.318)]
    h.ring(o, i, 'x', 4.36, x, 'hull', 0.012, 3)
    h.span((4.27, -0.33, z - 0.39), (4.30, 0.33, z + 0.39), 'recess', 0)
    for y in (0.35, -0.35):
        h.span((x - 0.004, y - 0.02, z - 0.45), (x + 0.09, y + 0.02, z + 0.45), 'accent', 0.005)
    for s in (-1, 1):
        h.span((x - 0.004, -0.33, z + s * 0.43 - 0.02), (x + 0.09, 0.33, z + s * 0.43 + 0.02), 'accent', 0.005)
    h.bolts([(x, y, z + s * 0.64) for s in (-1, 1) for y in (-0.46, -0.16, 0.14, 0.42)], (1, 0, 0))
    h.box((x + 0.02, 0.30, z - 0.56), (0.05, 0.075, 0.075), 'hullDark', 0.008)
    h.box((x + 0.048, 0.30, z - 0.56), (0.016, 0.045, 0.045), 'hatchLamp', 0.005)
    h.rail((x, -0.38, z + 0.555), (x, 0.24, z + 0.555), (1, 0, 0), 0.075, 0.015)
    # Port side: the same housing closed with a plain cover and a refuelling port.
    h.prism([(z - 0.72, -0.575), (z + 0.72, -0.575), (z + 0.72, 0.50), (z - 0.72, 0.50)], 'x', -4.36, -x, 'hull', 0.012, 3)
    h.prism(rect(z - 0.46, -0.40, z + 0.46, 0.36), 'x', -x - 0.018, -x + 0.01, 'hullDark', 0.012)
    port(h, (-x - 0.018, -0.02, z - 0.16), (-1, 0, 0), 0.17)
    port(h, (-x - 0.018, -0.02, z + 0.27), (-1, 0, 0), 0.10)
    h.bolts([(-x, y, z + s * 0.64) for s in (-1, 1) for y in (-0.46, -0.16, 0.14, 0.42)], (-1, 0, 0))


def hull():
    h = Node('hull')
    for part in (canopy, front, body, rear, dorsal, fins, pylons, pod, engines, hatch, details):
        n = sum(len(f) - 2 for f in h.f)
        part(h)
        print(f'    {part.__name__}: {sum(len(f) - 2 for f in h.f) - n}')
    # Reaction-control blocks at the four corners of the roof's chamfer.
    for z in (-3.75, 5.75):
        p = point(BODY, z, 5.5)
        thrusters(h, (p.x + 0.004, p.y + 0.004, z), (1, 1, 0), (0, 0, 1))
    return h.done()


# ------------------------------------------------------------------ the moving parts
def stair():
    """The airstair, down. Its underside is the door's outer skin: along the line from the sill to the ground."""
    g = Node('stair', (0, DECK, FRONT_Z))
    L = math.hypot(0.96, 1.0)
    e, q = Vector((0, -1.0 / L, -0.96 / L)), Vector((0, -0.96 / L, 1.0 / L))   # along the line, down-aft from it
    at = lambda s, d: ((e * s + q * d).z, (e * s + q * d).y)                      # (z, y) for a side outline
    g.prism([at(0.20, 0.070), at(0.20, 0.092), at(1.27, 0.092), at(1.305, 0.070)], 'x', -0.494, 0.494, 'hullDark', 0.004)
    g.prism([at(0.225, 0.088), at(0.225, 0.108), at(1.245, 0.108), at(1.262, 0.088)], 'x', -0.478, 0.478, 'hull', 0.007)
    g.prism([at(0.01, -0.020), at(0.01, 0.022), at(0.24, 0.022), at(0.24, -0.020)], 'x', -0.438, 0.438, 'hullDark', 0.006)
    for x in (-0.474, 0.474):
        g.prism([at(0.045, 0.030), at(0.20, 0.090), at(1.20, 0.090), at(1.315, 0.060), (-0.985, -0.94), (-0.985, -0.80), at(1.10, -0.078), at(0.16, -0.078), at(0.045, -0.035)], 'x', x - 0.020, x + 0.020, 'hullDark', 0.006)
        g.pipe([(x, *(e * 0.22 + q * -0.115).yz), (x, *(e * 1.12 + q * -0.115).yz)], 0.012, 'metal', 8)
        for s in (0.30, 0.67, 1.04):
            a, b = e * s + q * -0.115, e * s + q * -0.05
            g.tube((x, a.y, a.z), (x, b.y, b.z), 0.009, 0.009, 'metal', 8)
        g.tube((x - 0.075 * (1 if x > 0 else -1) - 0.03, -0.012, -0.005), (x - 0.075 * (1 if x > 0 else -1) + 0.03, -0.012, -0.005), 0.026, 0.026, 'metal', 14, 0.004)
    for i in range(1, 4):
        top = -1.0 + i * 0.25
        z0 = -(4 - i) * 0.32
        z1 = (top + 0.094) / 1.0417
        g.span((-0.443, top - 0.042, z0), (0.443, top - 0.004, z1), 'hullDark', 0.006)
        g.span((-0.443, top - 0.030, z0 - 0.006), (0.443, top - 0.001, z0 + 0.022), 'accent', 0.004)
        for k in range(4):
            g.span((-0.41, top - 0.006, z0 + 0.040 + k * 0.034), (0.41, top, z0 + 0.054 + k * 0.034), 'metal', 0.0)
        g.box((0, top - 0.055, z0 + 0.012), (0.62, 0.012, 0.012), 'lamp', 0.003)      # a lamp strip under the nosing
    g.prism([(-0.80, -1.0), (-1.06, -1.0), (-1.06, -0.972), (-0.99, -0.925), (-0.86, -0.905)], 'x', -0.494, 0.494, 'hullDark', 0.008)
    for x in (-0.36, -0.12, 0.12, 0.36):
        g.box((x, -0.94, -1.022), (0.15, 0.010, 0.012), 'metal', 0.0, rot=(-34, 0, 0))
    # The door's outer face: two handles and a recessed latch, seen when it is up.
    r = math.degrees(math.atan2(1.0, 0.96))
    m = Matrix.Translation(e * 0.66 + q * 0.108) @ Matrix((Vector((1, 0, 0)), e, q)).transposed().to_4x4()
    g.box((0, 0.36, 0.004), (0.34, 0.11, 0.022), 'hullDark', 0.008, m=m)
    g.box((0, 0.36, 0.018), (0.20, 0.03, 0.022), 'metal', 0.007, m=m)
    g.box((0, -0.12, 0.0025), (0.70, 0.012, 0.012), 'accent', 0.003, m=m)
    return g.done()


def upper_leaf():
    g = Node('upper-leaf', (0, -0.4, -6.98))
    g.span((-0.494, -0.712, -0.030), (0.494, -0.010, 0.0), 'hullDark', 0.008)
    g.ring(rect(-0.486, -0.706, 0.486, -0.016), rect(-0.265, -0.465, 0.265, -0.175), 'z', -0.072, -0.025, 'hull', 0.008)
    g.span((-0.25, -0.45, -0.044), (0.25, -0.19, -0.028), 'recess', 0)
    g.ring(rect(-0.262, -0.462, 0.262, -0.178), rect(-0.215, -0.415, 0.215, -0.225), 'z', -0.080, -0.030, 'hullDark', 0.006)
    g.box((0, -0.585, -0.074), (0.30, 0.09, 0.016), 'hullDark', 0.006)
    g.box((0, -0.585, -0.086), (0.18, 0.024, 0.018), 'metal', 0.006)
    # Inside: a light field round the window and a flush handle; open, the leaf lies flat under the ceiling.
    g.ring(rect(-0.455, -0.530, 0.455, -0.040), rect(-0.265, -0.465, 0.265, -0.175), 'z', -0.004, 0.010, 'hull', 0.004)
    g.ring(rect(-0.262, -0.462, 0.262, -0.178), rect(-0.215, -0.415, 0.215, -0.225), 'z', -0.004, 0.014, 'hullDark', 0.004)
    g.span((-0.225, -0.425, -0.002), (0.225, -0.215, 0.002), 'recess', 0)
    g.span((-0.455, -0.685, -0.004), (0.455, -0.545, 0.010), 'hull', 0.004)
    g.box((0, -0.615, 0.010), (0.26, 0.075, 0.008), 'hullDark', 0.003)
    g.box((0, -0.615, 0.014), (0.18, 0.022, 0.008), 'metal', 0.003)
    for x in (-0.33, 0.33):
        g.tube((x - 0.05, -0.014, -0.004), (x + 0.05, -0.014, -0.004), 0.014, 0.014, 'metal', 12)
    return g.done()


def cargo_door():
    g = Node('cargo-door', (0, -0.3, CARGO_Z))
    g.span((-1.437, -2.190, -0.045), (1.437, -0.012, 0.012), 'hullDark', 0.010)
    # Outside: two big light panels, a graphite spine with the latch, a sill bar with the orange line.
    for s in (-1, 1):
        big = [(s * 0.130, -0.060), (s * 1.425, -0.060), (s * 1.425, -1.845), (s * 1.10, -1.935), (s * 0.130, -1.935)]
        g.prism(big, 'z', 0.004, 0.040, 'hull', 0.010)
        g.prism([(s * 0.130, -1.955), (s * 1.095, -1.955), (s * 1.425, -1.865), (s * 1.425, -2.180), (s * 0.130, -2.180)], 'z', 0.004, 0.036, 'hullDark', 0.009)
        g.span((s * 0.22, -2.074, 0.034), (s * 1.34, -2.060, 0.040), 'accent', 0.002)
        g.box((s * 0.78, -2.125, 0.040), (0.26, 0.050, 0.02), 'recess', 0.005)
        g.box((s * 0.78, -2.120, 0.048), (0.18, 0.018, 0.02), 'metal', 0.005)
        g.box((s * 0.95, -0.012, 0.034), (0.10, 0.09, 0.05), 'hullDark', 0.012)
        g.tube((s * 0.95 - 0.045, 0.0, 0.050), (s * 0.95 + 0.045, 0.0, 0.050), 0.020, 0.020, 'metal', 12, 0.003)
        g.bolts([(s * 1.36, y, 0.040) for y in (-0.13, -0.48, -0.83, -1.18, -1.53, -1.72)] + [(s * 0.20, y, 0.040) for y in (-0.13, -0.70, -1.26, -1.82)], (0, 0, 1))
    g.span((-0.105, -2.180, 0.004), (0.105, -0.060, 0.048), 'hullDark', 0.012)
    g.lathe([(0.075, 0), (0.075, 0.016), (0.060, 0.020), (0.050, 0.010), (0.0001, 0.010)], (0, -1.40, 0.046), (0, 0, 1), 'metal', 24)
    g.box((0, -1.40, 0.066), (0.020, 0.090, 0.022), 'accent', 0.005)
    g.box((0, -0.36, 0.049), (0.075, 0.30, 0.010), 'recess', 0.004)
    # Inside, seen from under the open door: a rim, two beams, light fields.
    g.ring(rect(-1.425, -2.178, 1.425, -0.024), rect(-1.30, -2.050, 1.30, -0.15), 'z', -0.085, -0.040, 'hullDark', 0.010)
    for x in (-0.44, 0.44):
        g.span((x - 0.045, -2.060, -0.080), (x + 0.045, -0.14, -0.040), 'hullDark', 0.010)
    for x0, x1 in ((-1.28, -0.505), (-0.375, 0.375), (0.505, 1.28)):
        g.span((x0, -2.030, -0.058), (x1, -0.17, -0.040), 'hull', 0.006)
    g.rail((-0.22, -2.115, -0.085), (0.22, -2.115, -0.085), (0, 0, -1), 0.055, 0.013)
    for x in (-1.0, 1.0):
        g.box((x, -2.115, -0.088), (0.40, 0.030, 0.012), 'lamp', 0.004)
    return g.done()


def cargo_ramp():
    """Two tracks and a walk between them; it lies along +z from its hinge at the sill, its top at y 0."""
    g = Node('cargo-ramp', (0, DECK, 8.90))
    L = 3.56
    g.span((-1.34, -0.075, 0.0), (1.34, -0.030, L - 0.16), 'hullDark', 0.006)
    # The lip that lies down on the ground.
    g.prism([(L - 0.17, -0.030), (L - 0.17, -0.075), (L, -0.030), (L, -0.022)], 'x', -1.34, 1.34, 'metal', 0.004)
    for s in (-1, 1):
        # A track of slats, its curb with the orange line, the beam under it.
        g.span((min(s * 0.46, s * 1.27), -0.032, 0.02), (max(s * 0.46, s * 1.27), -0.016, L - 0.17), 'recess', 0.002)
        for k in range(30):
            z = 0.075 + k * 0.112
            g.span((min(s * 0.47, s * 1.26), -0.018, z - 0.030), (max(s * 0.47, s * 1.26), 0.0, z + 0.030), 'metal' if k % 5 == 0 else 'hullDark', 0.004)
        g.span((min(s * 1.275, s * 1.345), -0.060, 0.0), (max(s * 1.275, s * 1.345), 0.045, L - 0.20), 'hull', 0.010)
        g.span((min(s * 1.290, s * 1.330), 0.043, 0.05), (max(s * 1.290, s * 1.330), 0.049, L - 0.25), 'accent', 0.001)
        g.span((s * 0.86 - 0.05, -0.085, 0.10), (s * 0.86 + 0.05, -0.070, L - 0.40), 'metal', 0.003)
        for z in (0.45, 1.35, 2.25, 3.05):
            g.box((s * 1.349, -0.010, z), (0.010, 0.030, 0.16), 'lamp', 0.002)
    # Where people walk: light treads.
    g.span((-0.40, -0.032, 0.02), (0.40, -0.012, L - 0.20), 'hull', 0.004)
    for k in range(11):
        g.span((-0.34, -0.013, 0.20 + k * 0.30), (0.34, -0.002, 0.24 + k * 0.30), 'hullDark', 0.003)
    for s in (-1, 1):
        g.tube((s * 1.22 - 0.09, -0.035, 0.0), (s * 1.22 + 0.09, -0.035, 0.0), 0.030, 0.030, 'metal', 12, 0.003)
    return g.done()


def gear():
    g = Node('gear')
    for gx, gz in GEAR:
        f = -1 if gz < 0 else 1                       # fore or aft leg
        s = 1 if gx > 0 else -1
        up = (0, 1, 0)
        # The cylinder with its collars, the piston, the ball and the foot.
        g.lathe([(0.115, -2.42), (0.140, -2.40), (0.140, -2.30), (0.125, -2.28), (0.125, -1.95), (0.142, -1.93), (0.142, -1.80), (0.125, -1.78), (0.125, -1.36)], (gx, 0, gz), up, 'hullDark', 16)
        g.lathe([(0.082, -3.10), (0.082, -2.40)], (gx, 0, gz), up, 'metal', 16)
        g.lathe([(0.098, -2.445), (0.098, -2.415)], (gx, 0, gz), up, 'accent', 16)
        g.lathe([(0.10, -3.17), (0.105, -3.09), (0.090, -3.05), (0.082, -3.05)], (gx, 0, gz), up, 'hullDark', 16)
        # Torque links on the outer side of the pod's length.
        z = gz + f * 0.115
        for dx in (-0.045, 0.045):
            g.box((gx + dx, -2.545, z + f * 0.085), (0.022, 0.32, 0.045), 'hullDark', 0.006, rot=(f * -28, 0, 0))
            g.box((gx + dx, -2.865, z + f * 0.085), (0.022, 0.34, 0.045), 'hullDark', 0.006, rot=(f * 28, 0, 0))
        for y, dz in ((-2.40, 0.02), (-2.705, 0.17), (-3.03, 0.0)):
            g.tube((gx - 0.075, y, z + f * dz), (gx + 0.075, y, z + f * dz), 0.018, 0.018, 'metal', 8)
        # The drag brace toward the middle of the ship.
        a, b = Vector((gx, -1.36, gz - f * 0.36)), Vector((gx, -2.30, gz - f * 0.13))
        m = a + (b - a) * 0.55
        g.tube(a, m, 0.040, 0.040, 'hullDark', 10)
        g.tube(m, b, 0.026, 0.026, 'metal', 8)
        g.box((gx, -2.30, gz - f * 0.135), (0.11, 0.09, 0.07), 'hullDark', 0.010)
        g.tube((gx - 0.07, -2.30, gz - f * 0.145), (gx + 0.07, -2.30, gz - f * 0.145), 0.018, 0.018, 'metal', 8)
        # Hoses.
        for dx in (-0.055, 0.055):
            g.pipe([(gx + s * 0.13, -1.37, gz + dx), (gx + s * 0.155, -1.75, gz + dx), (gx + s * 0.155, -2.32, gz + dx), (gx + s * 0.19, -2.62, gz + dx * 1.3), (gx + s * 0.13, -2.95, gz + dx), (gx + s * 0.10, -3.10, gz + dx)], 0.010, 'recess', 5)
        # The foot: sole, body, ribs, the yoke, pads at the ends.
        foot = lambda hx, hz, c: [(gx - hx + c, gz - hz), (gx + hx - c, gz - hz), (gx + hx, gz - hz + c), (gx + hx, gz + hz - c), (gx + hx - c, gz + hz), (gx - hx + c, gz + hz), (gx - hx, gz + hz - c), (gx - hx, gz - hz + c)]
        g.prism(foot(0.375, 0.475, 0.05), 'y', -3.5, -3.455, 'recess', 0)
        rings = [(0.370, 0.470, 0.05, -3.458), (0.370, 0.470, 0.05, -3.415), (0.250, 0.330, 0.07, -3.352), (0.215, 0.295, 0.07, -3.352)]
        v = [(p[0], y, p[1]) for hx, hz, c, y in rings for p in foot(hx, hz, c)]
        fs = [tuple(range(8)), tuple(range(31, 23, -1))] + [(r * 8 + i, r * 8 + (i + 1) % 8, r * 8 + 8 + (i + 1) % 8, r * 8 + 8 + i) for r in range(3) for i in range(8)]
        g.put(v, fs, 'hullDark', 0.010, kill=(0,))
        for dx in (-0.10, 0.10):
            g.prism([(gz - 0.27, -3.36), (gz + 0.27, -3.36), (gz + 0.10, -3.245), (gz + 0.07, -3.13), (gz - 0.07, -3.13), (gz - 0.10, -3.245)], 'x', gx + dx - 0.018, gx + dx + 0.018, 'hullDark', 0.007)
        g.tube((gx - 0.135, -3.19, gz), (gx + 0.135, -3.19, gz), 0.038, 0.038, 'metal', 12)
        g.box((gx, -3.24, gz), (0.15, 0.16, 0.13), 'hullDark', 0.02)
        for dz in (-1, 1):
            g.box((gx, -3.406, gz + dz * 0.405), (0.42, 0.018, 0.026), 'accent', 0, rot=(dz * 25, 0, 0))
        g.bolts([(gx + a * 0.30, -3.392, gz + b * 0.24) for a in (-1, 1) for b in (-1, 1)], (0, 1, 0), 0.014)
        if gz < 0:
            g.box((gx, -2.115, gz - 0.155), (0.21, 0.13, 0.07), 'hullDark', 0.014)
            g.lathe([(0.050, 0), (0.050, 0.014), (0.042, 0.014)], (gx - 0.048, -2.115, gz - 0.188), (0, 0, -1), 'metal', 12)
            g.lathe([(0.050, 0), (0.050, 0.014), (0.042, 0.014)], (gx + 0.048, -2.115, gz - 0.188), (0, 0, -1), 'metal', 16)
            for dx in (-0.048, 0.048):
                g.lathe([(0.041, 0), (0.036, 0.018), (0.0001, 0.022)], (gx + dx, -2.115, gz - 0.188), (0, 0, -1), 'landing', 12)
    return g.done()


def bay_door():
    g = Node('bay-door', (0, 0, 1.51))
    y0, y1 = -2.5, -0.4
    slit = rect(-0.075, -1.62, 0.075, -0.86)
    g.ring(rect(-0.47, y0, 0.47, y1), slit, 'z', -0.018, 0.018, 'hullDark', 0.006)
    g.span((-0.075, -1.62, -0.006), (0.075, -0.86, 0.006), 'recess', 0)
    for s in (-1, 1):
        a, b = sorted((s * 0.016, s * 0.025))
        g.ring([(-0.455, -2.36), (0.455, -2.36), (0.455, -0.415), (-0.455, -0.415)], rect(-0.110, -1.655, 0.110, -0.825), 'z', a, b, 'hull', 0.004)
        g.span((-0.455, -2.485, a), (0.455, -2.375, b), 'hullDark', 0.004)
        g.ring(rect(-0.108, -1.653, 0.108, -0.827), slit, 'z', a, s * 0.029, 'hullDark', 0.004)
        g.span((-0.36, -2.24, s * 0.022), (0.36, -2.228, s * 0.0275), 'accent', 0.002)
        g.ring(rect(-0.385, -1.62, -0.275, -1.20), rect(-0.362, -1.597, -0.298, -1.223), 'z', a, s * 0.031, 'hullDark', 0.004)
        g.span((-0.362, -1.597, s * 0.020), (-0.298, -1.223, s * 0.0255), 'recess', 0)
        g.box((-0.33, -1.41, s * 0.030), (0.018, 0.374, 0.010), 'metal', 0.003)
        g.box((-0.33, -1.02, s * 0.026), (0.09, 0.12, 0.012), 'hullDark', 0.004)
        g.box((-0.33, -1.00, s * 0.033), (0.05, 0.03, 0.006), 'hatchLamp', 0.002)
    return g.done()


def save():
    path = os.path.join(OUT, 'ship.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False,
                              export_normals=True, export_tangents=False, export_animations=False, export_skins=False,
                              export_morph=False, export_cameras=False, export_lights=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print(f'ship.glb: {tris} triangles, {os.path.getsize(path) // 1024} KB, nodes: {[o.name for o in bpy.data.objects]}')


if __name__ == '__main__':
    start()
    for make in (hull, stair, upper_leaf, cargo_door, cargo_ramp, gear, bay_door):
        make()
    save()
