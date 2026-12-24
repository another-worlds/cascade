"""A kit for places seen from close by, with light baked in Blender (stage 7).

A place is a list of simple parts (boxes with cut edges, tubes, balls), each
of one clean material. The script that builds a place calls `Kit`; then
`Kit.finish` throws away the faces nobody can see, lays the rest out in one
light map, lets Cycles light them (lamps, the open sky, the sun) and writes

    <name>_parts.bin   the parts, 16 floats and 12 pairs of atlas corners each,
                       then the points of the soft sheets
    <name>_light.webp  the light: square root of irradiance/pi over RANGE
    <name>_parts.json  rooms, lamps, moving parts for the page

The page builds the same geometry from the same parts (src/kit.mjs); the
file stays small and the lamps cost it nothing. Metres, x right, y up, -z
forward, as everywhere in the MVP.
"""
import hashlib
import json
import math
import os
import random
import struct
import tempfile
import time

import numpy as np

# name: (base colour linear, roughness, metalness, light in the bake, its colour)
MATS = {
    'wall': ((.36, .33, .29), .6, 0, 0), 'pale': ((.62, .58, .51), .55, 0, 0), 'dark': ((.075, .077, .08), .5, .25, 0),
    'steel': ((.30, .31, .32), .38, .85, 0), 'plate': ((.19, .187, .18), .42, .35, 0), 'grate': ((.10, .10, .105), .5, .6, 0),
    'rubber': ((.02, .02, .021), .8, 0, 0), 'orange': ((.70, .23, .045), .5, 0, 0), 'hazard': ((.72, .47, .05), .55, 0, 0),
    'brass': ((.55, .34, .17), .32, .9, 0), 'concrete': ((.31, .295, .27), .88, 0, 0), 'teal': ((.05, .15, .155), .5, .1, 0),
    'cloth': ((.16, .095, .06), .95, 0, 0), 'white': ((.78, .77, .74), .5, 0, 0), 'leaf': ((.07, .14, .045), .85, 0, 0),
    'black': ((.012, .013, .014), .25, .1, 0),
    'warm': ((1, .79, .54), .5, 0, 58), 'cold': ((.82, .92, 1), .5, 0, 50), 'amber': ((1, .42, .08), .5, 0, 13),
    'red': ((1, .06, .03), .5, 0, 5), 'cyan': ((.25, .85, 1), .5, 0, 3), 'window': ((1, .78, .5), .5, 0, 1.6),
    'furnace': ((1, .33, .06), .5, 0, 14),
    # Tubes of the shop signs (stage 9).
    'pink': ((1, .10, .34), .5, 0, 9), 'green': ((.16, 1, .42), .5, 0, 6), 'blue': ((.10, .40, 1), .5, 0, 9),
    # What a home is made of.
    'wood': ((.27, .145, .07), .48, 0, 0), 'stone': ((.42, .39, .35), .32, 0, 0), 'linen': ((.62, .58, .50), .95, 0, 0), 'blanket': ((.33, .095, .035), .95, 0, 0),
}
NAMES = list(MATS)
RANGE = 3.0
SUN = (.55, .42, .72)


def quat(rx=0.0, ry=0.0, rz=0.0):
    """Turns about x, then y, then z (radians) as a quaternion (x, y, z, w)."""
    def mul(a, b):
        ax, ay, az, aw = a
        bx, by, bz, bw = b
        return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)
    q = (math.sin(rx / 2), 0, 0, math.cos(rx / 2))
    q = mul((0, math.sin(ry / 2), 0, math.cos(ry / 2)), q)
    return mul((0, 0, math.sin(rz / 2), math.cos(rz / 2)), q)


def along(p, q):
    """The turn that lays the y axis along p to q, and the length."""
    d = np.subtract(q, p).astype(float)
    L = float(np.linalg.norm(d))
    d /= L
    c = d[1]
    if c > .99999:
        return (0, 0, 0, 1), L
    if c < -.99999:
        return (1, 0, 0, 0), L
    x, z = d[2], -d[0]  # y cross d
    s = math.sqrt((1 + c) * 2)
    return (x / s, 0, z / s, s / 2), L


def turn(q, v):
    """Turn the points v (…, 3) by the quaternion q."""
    u, w = np.array(q[:3], float), q[3]
    v = np.asarray(v, float)
    t = 2 * np.cross(u, v)
    return v + w * t + np.cross(u, t)


BOX, TUBE, BALL, SHEET = 0, 1, 2, 3
# A box's faces +x -x +y -y +z -z: the axis, its sign, and the axes along u and v.
FACES = [(a, s, (a + 1) % 3, (a + 2) % 3) for a in range(3) for s in (1, -1)]


def linear(color):
    """A page's colour 0xrrggbb as linear light."""
    out = []
    for s in (16, 8, 0):
        v = (color >> s & 255) / 255
        out.append(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)
    return tuple(out)


class Kit:
    def __init__(self, name, seed=1):
        self.name, self.r = name, random.Random(seed)
        self.prims, self.lights, self.rooms, self.moving = [], [], [], []
        self.group, self.dens = 0, 14.0
        self.probes, self.sheets = [], []
        self.spots, self.areas, self.beams, self.jets = [], [], [], []

    # ---- parts

    def room(self, name, dens=14.0, sun=0, eyes=()):
        """Everything after this call belongs to the room: drawn together, `sun`: the page's sun reaches it, `eyes`: points it is seen from."""
        self.group, self.dens = len(self.rooms), dens
        self.rooms.append({'name': name, 'sun': sun, 'eyes': [list(map(float, e)) for e in eyes]})

    def _add(self, kind, mat, c, h, q=(0, 0, 0, 1), k=0.0, faces=63, dens=None):
        self.prims.append([kind, NAMES.index(mat), self.group, dens or self.dens, *c, *h, *q, k, faces])

    def box(self, a, b, mat, cut=.012, faces=63, dens=None):
        lo, hi = np.minimum(a, b), np.maximum(a, b)
        h = (hi - lo) / 2
        if h.min() < 1e-4:
            return
        self._add(BOX, mat, (lo + hi) / 2, h, (0, 0, 0, 1), min(cut, h.min() * .8), faces, dens)

    def obox(self, c, size, mat, rx=0.0, ry=0.0, rz=0.0, cut=.012, dens=None, faces=63):
        h = np.array(size, float) / 2
        self._add(BOX, mat, c, h, quat(rx, ry, rz), min(cut, h.min() * .8), faces, dens)

    def tube(self, p, q, r, mat, n=12, r2=None, caps=True, dens=None):
        t, L = along(p, q)
        self._add(TUBE, mat, np.add(p, q) / 2, (r, L / 2, r if r2 is None else r2), t, n, 1 | (6 if caps else 0), dens)

    def ball(self, c, r, mat, n=12):
        r = (r, r, r) if np.isscalar(r) else r
        self._add(BALL, mat, c, r, (0, 0, 0, 1), n, 1)

    def sheet(self, P, mat, dens=None):
        """Something soft: a net of points (rows, columns, 3), seen from the side the turn u to v goes round."""
        P = np.asarray(P, float)
        lo, hi = P.min((0, 1)), P.max((0, 1))
        self._add(SHEET, mat, (lo + hi) / 2, np.maximum((hi - lo) / 2, 1e-4), (0, 0, 0, 1), P.shape[1] - 1, len(self.sheets), dens)
        self.sheets.append(P)

    def probe(self, p):
        """A speck that catches the light of a spot from six sides: what stands or walks there is lit by it."""
        self.probes.append(len(self.prims))
        self._add(BOX, 'white', p, (.01, .01, .01), dens=220)

    def lamp(self, p, color, power, reach):
        """A lamp for what moves (people, crates, the body's things): the page's pool of lights takes the nearest."""
        self.lights.append([*[round(float(v), 2) for v in p], color, power, reach])

    def spot(self, p, to, color, power, angle=80, soft=.7, reach=None, air=1.0, radius=.08):
        """A lamp with a shade: it lights a patch in the bake, and its cone stands in the air of the page.

        power: candela, as the page's lamps; the patch is about power / (pi d^2) bright.
        """
        d = np.subtract(to, p).astype(float)
        L = float(np.linalg.norm(d))
        d /= L
        self.spots.append((tuple(map(float, p)), tuple(d), linear(color), power, math.radians(angle), soft, radius))
        c = math.cos(math.radians(angle) / 2)
        if air:
            self.lights.append([*[round(float(v), 2) for v in p], color, round(power * air, 2), round(reach or L * 1.7, 1), *[round(float(v), 3) for v in d], round(c, 3), round(c + (1 - c) * soft, 3)])

    def area(self, c, facing, w, h, color, power, spread=180):
        """A flat light nobody sees, only in the bake: a sign's glow, a shaft of the sky. power: candela straight ahead."""
        self.areas.append((tuple(map(float, c)), tuple(map(float, facing)), w, h, linear(color) if isinstance(color, int) else tuple(color), power, math.radians(spread)))

    def beam(self, box, color, strength, slant=(0, 0), soft=.35, foot=.25, blades=0, speed=0):
        """A shaft of light in the air: box at its foot's plan, slant: metres sideways per metre down from the top; blades: a fan turns in it."""
        c = linear(color)
        self.beams.append([*[round(float(v), 2) for v in box], *slant, soft, foot, *[round(v, 3) for v in c], strength, blades, speed])

    def jet(self, p, axis, r0, r1, color=(.5, .5, .5), density=.8, glow=(0, 0, 0), speed=1.0):
        """Steam or smoke: from p along axis (with its length), r0 wide at the foot and r1 at the top; color: the light on it."""
        self.jets.append([*[round(float(v), 2) for v in p], r0, *axis, r1, *color, density, *glow, speed])

    # ---- the finish

    def tiles(self, p):
        """The parts of a prim that take light: [(slot, width m, height m)]."""
        kind, faces, h = int(p[0]), int(p[15]), p[7:10]
        if kind == BOX:
            return [(i, 2 * h[u], 2 * h[v]) for i, (a, s, u, v) in enumerate(FACES) if faces >> i & 1]
        if kind == TUBE:
            return [(0, math.tau * max(h[0], h[2]), 2 * h[1])]
        if kind == SHEET:
            P = self.sheets[faces]
            return [(0, float(np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1).max()), float(np.linalg.norm(np.diff(P, axis=0), axis=2).sum(0).max()))]
        return [(0, math.tau * max(h[0], h[2]), math.pi * h[1])]

    def corners(self, p, i):
        """The four corners of a box's face, counter-clockwise from outside."""
        a, s, u, v = FACES[i]
        h = p[7:10]
        out = np.zeros((4, 3))
        for k, (su, sv) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
            out[k, a], out[k, u], out[k, v] = s * h[a], su * h[u], sv * s * h[v]
        return turn(p[10:14], out) + p[4:7]

    # A face longer than NET metres is looked at through a net of points, not five of them. A box whose
    # cut edge is wider than WHOLE keeps all its faces: without a neighbour the cut would be a hole.
    # A sheet with next to no texels (under BACKING a metre) stands behind the slits between other things: it stays.
    NET, WHOLE, BACKING = 7, 9, 1

    def cull(self):
        """Drop the faces of boxes that no eye point sees."""
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        # The same parts seen from the same points: a bake in another light takes the last answer.
        key = hashlib.sha1(repr((self.prims, [r['eyes'] for r in self.rooms])).encode()).hexdigest()[:16]
        note = os.path.join(tempfile.gettempdir(), f'cascade-cull-{self.name}-{key}.json')
        if os.path.exists(note):
            for p, m in zip(self.prims, json.load(open(note))):
                p[15] = m
            print(f'{self.name}: the faces seen are known from the last bake', flush=True)
            return self.drop()
        verts, polys = [], []
        for p in self.prims:
            if NAMES[int(p[1])] == 'grate' or p[7] == .01:
                continue
            if p[0] == BOX:
                for i in range(6):
                    n = len(verts)
                    verts += [Vector(v) for v in self.corners(p, i)]
                    polys.append((n, n + 1, n + 2, n + 3))
        tree = BVHTree.FromPolygons(verts, polys)
        eyes = [np.array(r['eyes'], float).reshape(-1, 3) for r in self.rooms]
        kept = gone = 0
        t0 = time.time()
        for p in self.prims:
            if p[0] != BOX or p[7] == .01:
                continue
            E = eyes[int(p[2])]
            if not len(E) or p[3] < self.BACKING:
                continue
            mask = 0
            order = np.argsort(((E - np.array(p[4:7])) ** 2).sum(1))
            near = E[np.concatenate([order[:26], order[26::max(1, len(order) // 40)]])]
            if 2 * max(p[7:10]) > 7:
                near = E[order[::max(1, len(order) // 160)]]
            if p[3] < 3:  # far away: a step aside changes little
                near = E[order[::max(1, len(order) // 14)]]
            for i, (a, s, u, v) in enumerate(FACES):
                if not int(p[15]) >> i & 1:
                    continue
                c = self.corners(p, i)
                n = np.cross(c[1] - c[0], c[3] - c[0])
                n /= max(1e-9, np.linalg.norm(n))
                m = c.mean(0)
                pts = [m + n * .004] + [m + (q - m) * .93 + n * .004 for q in c]
                if max(np.linalg.norm(c[1] - c[0]), np.linalg.norm(c[3] - c[0])) > 3:
                    pts += [(m + q) / 2 + n * .004 for q in c] + [((c[k] + c[(k + 1) % 4]) / 2 - m) * .93 + m + n * .004 for k in range(4)]
                L1, L2 = np.linalg.norm(c[1] - c[0]), np.linalg.norm(c[3] - c[0])
                if L1 * L2 > .35 and p[3] >= 10:
                    # A sign may cover the middle of a beam and the ceiling its corners.
                    pts += [c[0] + (c[1] - c[0]) * a + (c[3] - c[0]) * b + n * .004 for a in (.12, .36, .64, .88) for b in (.2, .5, .8)]
                if max(L1, L2) > self.NET:
                    # A long face shows in slits between the things before it: look at a net of points.
                    # What is only seen from far away (few texels a metre) takes a wider net.
                    far = min(1.1, self.NET / 4) if p[3] >= 3 else 7
                    n1, n2 = min(14, 2 + int(L1 / far)), min(14, 2 + int(L2 / far))
                    pts = [c[0] + (c[1] - c[0]) * (a + .5) / n1 + (c[3] - c[0]) * (b + .5) / n2 + n * .004 for a in range(n1) for b in range(n2)]
                seen = False
                for e in near:
                    if np.dot(e - m, n) <= 0:
                        continue
                    for q in pts:
                        d = e - q
                        L = float(np.linalg.norm(d))
                        if tree.ray_cast(Vector(q), Vector(d / L), L)[0] is None:
                            seen = True
                            break
                    if seen:
                        break
                if seen:
                    mask |= 1 << i
                    kept += 1
                else:
                    gone += 1
            p[15] = 63 if mask and p[14] > self.WHOLE else mask
        json.dump([int(p[15]) for p in self.prims], open(note, 'w'))
        self.drop()
        print(f'{self.name}: {kept} faces of boxes stay, {gone} never seen, {time.time() - t0:.0f} s', flush=True)

    def drop(self):
        """Forget the boxes without a face."""
        far = {id(self.prims[i]) for i in self.probes}
        self.prims = [p for p in self.prims if p[0] != BOX or p[15]]
        self.probes = [i for i, p in enumerate(self.prims) if id(p) in far]

    def pack(self, W=2048, H=2048):
        """Shelves of light map tiles; the texels are set thinner until all fit."""
        k = 1.0
        while True:
            t = []
            for j, p in enumerate(self.prims):
                for slot, w, h in self.tiles(p):
                    d = p[3] * k
                    if MATS[NAMES[int(p[1])]][3]:
                        d = .01  # a lamp takes no light
                    lo = 5 if p[0] else 2
                    t.append((min(1000, max(2, math.ceil(h * d) + 1)), min(1000, max(lo, math.ceil(w * d) + 1)), j, slot))
            t.sort(reverse=True)
            x = y = row = 0
            place = {}
            for h, w, j, slot in t:
                if x + w > W:
                    x, y, row = 0, y + row, 0
                if y + h > H:
                    break
                row = max(row, h)
                place[(j, slot)] = (x, y, w, h)
                x += w
            else:
                print(f'{self.name}: {len(t)} tiles in {W}x{H}, {100 * sum(a * b for a, b, *_ in t) / W / H:.0f} % full, texels x{k:.2f}', flush=True)
                self.place, self.size = place, (W, H)
                return
            k *= .94

    def mesh(self):
        """The parts as one Blender mesh with the light map's coordinates."""
        import bpy
        W, H = self.size
        verts, faces, uvs, mats = [], [], [], []

        def quad(c, uv, m):
            n = len(verts)
            verts.extend((float(v[0]), float(-v[2]), float(v[1])) for v in c)
            faces.append((n, n + 1, n + 2, n + 3))
            uvs.extend(uv)
            mats.append(m)
        for j, p in enumerate(self.prims):
            m = int(p[1])
            if p[0] == BOX:
                for i in range(6):
                    if not int(p[15]) >> i & 1:
                        continue
                    x, y, w, h = self.place[(j, i)]
                    quad(self.corners(p, i), [(x / W, y / H), ((x + w) / W, y / H), ((x + w) / W, (y + h) / H), (x / W, (y + h) / H)], m)
                continue
            x, y, w, h = self.place[(j, 0)]
            n = int(p[14])
            rows = 1 if p[0] == TUBE else max(4, n // 2)
            if p[0] == SHEET:
                P = self.sheets[int(p[15])]
                rows = len(P) - 1
            hx, hy, hz = p[7:10]

            def at(a, b):
                if p[0] == SHEET:
                    return P[round(b * rows), round(a * n)]
                t = math.tau * a
                if p[0] == TUBE:
                    r = hx + (hz - hx) * b
                    q = (math.sin(t) * r, (2 * b - 1) * hy, math.cos(t) * r)
                else:
                    f = math.pi * (b - .5)
                    q = (math.sin(t) * math.cos(f) * hx, math.sin(f) * hy, math.cos(t) * math.cos(f) * hz)
                return turn(p[10:14], q) + p[4:7]
            for i in range(n):
                for r in range(rows):
                    a, b, c, d = i / n, (i + 1) / n, r / rows, (r + 1) / rows
                    quad([at(a, c), at(b, c), at(b, d), at(a, d)], [((x + w * u) / W, (y + h * v) / H) for u, v in ((a, c), (b, c), (b, d), (a, d))], m)
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(verts, [], faces)
        uv = me.uv_layers.new(name='light')
        uv.data.foreach_set('uv', np.array(uvs, np.float32).ravel())
        me.polygons.foreach_set('material_index', np.array(mats, np.int32))
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def bake(self, blocks=(), samples=512, sky=(.30, .272, .24), sun=2.1, sun_color=(1, .8, .58)):
        """Light it with Cycles. `blocks`: boxes that only shade (the masses around)."""
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene
        sc.render.engine = 'CYCLES'
        pref = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'NONE'):
            try:
                pref.compute_device_type = kind
                pref.get_devices()
                if kind == 'NONE' or any(d.type == kind for d in pref.devices):
                    for d in pref.devices:
                        d.use = d.type == kind
                    break
            except TypeError:
                continue
        sc.cycles.device = 'CPU' if kind == 'NONE' else 'GPU'
        sc.cycles.use_adaptive_sampling = False
        sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.transparent_max_bounces = 6, 5, 8
        sc.cycles.sample_clamp_indirect = 6
        W, H = self.size
        img = bpy.data.images.new('light', W, H, float_buffer=True, alpha=False)
        ob = self.mesh()
        bsdf_mats = []
        for name in NAMES:
            col, rough, metal, glow = MATS[name]
            m = bpy.data.materials.new(name)
            m.use_nodes = True
            t = m.node_tree
            t.nodes.clear()
            out = t.nodes.new('ShaderNodeOutputMaterial')
            if glow:
                e = t.nodes.new('ShaderNodeEmission')
                e.inputs['Color'].default_value = (*col, 1)
                e.inputs['Strength'].default_value = glow
                t.links.new(e.outputs[0], out.inputs[0])
            else:
                d = t.nodes.new('ShaderNodeBsdfDiffuse')
                d.inputs['Color'].default_value = (*(c * (1 - .35 * metal) for c in col), 1)
                last = d
                if name == 'grate':
                    mix, tr = t.nodes.new('ShaderNodeMixShader'), t.nodes.new('ShaderNodeBsdfTransparent')
                    mix.inputs[0].default_value = .5
                    t.links.new(d.outputs[0], mix.inputs[1])
                    t.links.new(tr.outputs[0], mix.inputs[2])
                    last = mix
                t.links.new(last.outputs[0], out.inputs[0])
            tex = t.nodes.new('ShaderNodeTexImage')
            tex.image = img
            t.nodes.active = tex
            ob.data.materials.append(m)
            bsdf_mats.append((m, glow))
        if blocks:
            v, f = [], []
            for x0, y0, z0, x1, y1, z1 in blocks:
                n = len(v)
                v += [(x, -z, y) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
                f += [tuple(n + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
            me = bpy.data.meshes.new('blocks')
            me.from_pydata(v, [], f)
            bo = bpy.data.objects.new('blocks', me)
            m = bpy.data.materials.new('block')
            m.use_nodes = True
            m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.2, .19, .18, 1)
            me.materials.append(m)
            sc.collection.objects.link(bo)
        world = bpy.data.worlds.new('sky')
        sc.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes['Background']
        sd = bpy.data.lights.new('sun', 'SUN')
        sd.energy, sd.angle, sd.color = sun, .04, sun_color
        so = bpy.data.objects.new('sun', sd)
        from mathutils import Vector
        so.rotation_mode = 'QUATERNION'
        so.rotation_quaternion = Vector((SUN[0], -SUN[2], SUN[1])).to_track_quat('Z', 'Y')
        sc.collection.objects.link(so)
        # Lamps with a shade and the flat lights: on for the first pass, off for the sun's.
        shades = []
        for p, d, col, power, angle, soft, radius in self.spots:
            l = bpy.data.lights.new('spot', 'SPOT')
            l.energy, l.color, l.spot_size, l.spot_blend, l.shadow_soft_size = 4 * math.pi * power, col, angle, soft, radius
            shades.append((l, p, d))
        for p, d, w, h, col, power, spread in self.areas:
            l = bpy.data.lights.new('area', 'AREA')
            l.shape, l.size, l.size_y, l.color, l.energy, l.spread = 'RECTANGLE', w, h, col, math.pi * power, spread
            shades.append((l, p, d))
        lit = []
        for l, p, d in shades:
            o = bpy.data.objects.new(l.name, l)
            o.location = (p[0], -p[2], p[1])
            o.rotation_mode = 'QUATERNION'
            o.rotation_quaternion = Vector((d[0], -d[2], d[1])).to_track_quat('-Z', 'Z' if abs(d[1]) < .9 else 'Y')
            sc.collection.objects.link(o)
            lit.append(o)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        buf = np.empty(W * H * 4, np.float32)

        def run(filters, n, seed=0):
            sc.cycles.samples, sc.cycles.seed = n, seed
            bpy.ops.object.bake(type='DIFFUSE', pass_filter=filters, margin=0, use_clear=True, target='IMAGE_TEXTURES')
            img.pixels.foreach_get(buf)
            return buf.reshape(H, W, 4)[..., :3].copy()
        # 1: lamps and the open sky. 2: the sun alone, bounced and straight.
        bg.inputs[0].default_value, bg.inputs[1].default_value = (*sky, 1), 1
        so.hide_render = True
        t0 = time.time()
        half = [run({'DIRECT', 'INDIRECT'}, samples // 2, s) for s in (1, 2)]
        print(f'{self.name}: lamps {time.time() - t0:.0f} s', flush=True)
        so.hide_render = False
        for o in lit:
            o.hide_render = True
        bg.inputs[1].default_value = 0
        for m, glow in bsdf_mats:
            if glow:
                m.node_tree.nodes['Emission'].inputs['Strength'].default_value = 0
        # Under the ground there is no sun: nothing to count.
        if sun:
            for s in (0, 1):
                half[s] += run({'INDIRECT'}, max(32, samples // 4), s + 3)
        light, noise = (half[0] + half[1]) / 2, np.abs(half[0] - half[1]).max(-1) / 2
        straight = run({'DIRECT'}, 48) if sun else np.zeros((H, W, 3), np.float32)
        # Where the page's own sun does not reach, its straight light is baked too.
        for (j, slot), (x, y, w, h) in self.place.items():
            if not self.rooms[int(self.prims[j][2])]['sun']:
                light[y:y + h, x:x + w] += straight[y:y + h, x:x + w]
        print(f'{self.name}: all light {time.time() - t0:.0f} s', flush=True)
        self.light = self.smooth(self.repair(light, noise), noise)
        print(f'{self.name}: calmed {time.time() - t0:.0f} s', flush=True)
        # A row that runs in a loop is the same everywhere: each of its units takes the light of one in the open.
        for g, room in enumerate(self.rooms):
            if not room.get('units'):
                continue
            mine = [j for j, p in enumerate(self.prims) if p[2] == g]
            m = len(mine) // room['units']
            for q, j in enumerate(mine):
                for slot in range(6):
                    if (j, slot) in self.place:
                        (x, y, w, h), (u, v, _, _) = self.place[(j, slot)], self.place[(mine[room['ref'] * m + q % m], slot)]
                        self.light[y:y + h, x:x + w] = self.light[v:v + h, u:u + w]
        # What moves was lit at one spot: it takes the mean of the light it had.
        for g, room in enumerate(self.rooms):
            tiles = [t for (j, _), t in self.place.items() if self.prims[j][2] == g and not MATS[NAMES[int(self.prims[j][1])]][3]]
            if room.get('moving') and tiles:
                mean = sum(self.light[y:y + h, x:x + w].sum((0, 1)) for x, y, w, h in tiles) / sum(w * h for _, _, w, h in tiles)
                for x, y, w, h in tiles:
                    self.light[y:y + h, x:x + w] = self.light[y:y + h, x:x + w] * .35 + mean * .65
        return self.light

    def covered(self):
        """{tile: its texels under another part}: a door under its panel, a floor under a chair."""
        T = [k for k, p in enumerate(self.prims) if p[0] in (BOX, TUBE)]
        tube = np.array([self.prims[k][0] == TUBE for k in T])
        C = np.array([self.prims[k][4:7] for k in T], float)
        S = np.array([self.prims[k][7:10] for k in T], float)
        S[tube] = np.maximum(S, S[:, [2, 1, 0]])[tube]
        Q = np.array([self.prims[k][10:14] for k in T], float) * (-1, -1, -1, 1)
        reach, out = np.linalg.norm(S, axis=1), {}
        for (j, i), (x, y, w, h) in self.place.items():
            p = self.prims[j]
            if p[0] != BOX or w < 4 or h < 4:
                continue
            c = self.corners(p, i)
            eu, ev = c[1] - c[0], c[3] - c[0]
            lu, lv, mid = np.linalg.norm(eu), np.linalg.norm(ev), c.mean(0)
            n = np.cross(eu, ev)
            n /= max(1e-9, np.linalg.norm(n))
            near = np.nonzero(((C - mid) ** 2).sum(1) < (reach + math.hypot(lu, lv) / 2 + .02) ** 2)[0]
            # The shadow of each part on the face's own axes: where to look, and whether to look at all.
            to, span = C[near] - mid, []
            for e in (eu / max(1e-9, lu), ev / max(1e-9, lv), n):
                t = 2 * np.cross(Q[near, :3], e)
                half = (np.abs(e + Q[near, 3:] * t + np.cross(Q[near, :3], t)) * S[near]).sum(1)
                span.append((to @ e - half, to @ e + half))
            (u0, u1), (v0, v1), (n0, n1) = span
            u0, u1 = np.ceil((u0 / lu + .5) * w - .5).clip(0, w), (np.floor((u1 / lu + .5) * w - .5) + 1).clip(0, w)
            v0, v1 = np.ceil((v0 / lv + .5) * h - .5).clip(0, h), (np.floor((v1 / lv + .5) * h - .5) + 1).clip(0, h)
            m = np.zeros((h, w), bool)
            for g in np.nonzero((n0 < .015) & (n1 > .003) & (u1 > u0) & (v1 > v0))[0]:
                k = T[near[g]]
                part = m[int(v0[g]):int(v1[g]), int(u0[g]):int(u1[g])]
                if k == j or part.all():
                    continue
                o = self.prims[k]
                q = c[0] + eu * ((np.arange(int(u0[g]), int(u1[g])) + .5) / w)[None, :, None] + ev * ((np.arange(int(v0[g]), int(v1[g])) + .5) / h)[:, None, None]
                for up in (.003, .008, .015):
                    d = turn((-o[10], -o[11], -o[12], o[13]), q + n * up - np.array(o[4:7]))
                    if o[0] == BOX:
                        part |= (np.abs(d) < np.array(o[7:10])).all(-1)
                    else:
                        part |= (np.abs(d[..., 1]) < o[8]) & (np.hypot(d[..., 0], d[..., 2]) < min(o[7], o[9]) * .96)
            if m.any():
                out[(j, i)] = m
        return out

    @staticmethod
    def fill(t, ok):
        """The texels that are not `ok` take the mean of the nearest ones that are."""
        a, m, steps = t * ok[..., None], ok, []
        while not m.all():
            steps.append((a, m))
            H, W = -(-m.shape[0] // 2), -(-m.shape[1] // 2)
            A, M = np.zeros((2 * H, 2 * W, 3), np.float32), np.zeros((2 * H, 2 * W), np.float32)
            A[:a.shape[0], :a.shape[1]], M[:m.shape[0], :m.shape[1]] = a, m
            n = M.reshape(H, 2, W, 2).sum((1, 3))
            a = A.reshape(H, 2, W, 2, 3).sum((1, 3)) / np.maximum(n, 1)[..., None]
            m = n > 0
        for b, k in reversed(steps):
            up = a.repeat(2, 0).repeat(2, 1)[:b.shape[0], :b.shape[1]]
            a = np.where(k[..., None], b, up)
        return a

    def repair(self, light, noise):
        """Two faults of a bake, tile by tile: a lone bright texel (a lucky ray) falls to its
        neighbours' level; a texel shut inside another part (a floor under a chair) takes the
        light next to it, or its black would show round the chair's foot, and the picture's
        packing would throw spots of colour over the lit rim of a panel."""
        around = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j]
        under = self.covered()
        for (j, slot), (x, y, w, h) in self.place.items():
            if w < 4 or h < 4 or MATS[NAMES[int(self.prims[j][1])]][3]:
                continue
            t = light[y:y + h, x:x + w]
            p = np.pad(t.max(-1), 1, 'edge')
            near = np.sort(np.stack([p[1 + a:1 + a + h, 1 + b:1 + b + w] for a, b in around]), 0)
            top, lum = near[-2] * 1.15 + 1e-4, t.max(-1)
            t *= np.minimum(1, top / np.maximum(lum, 1e-6))[..., None]
            if (j, slot) in under and not under[(j, slot)].all():
                t = self.fill(t, ~under[(j, slot)])
            shut = t.max(-1) < 1.5e-3
            if shut.any() and not shut.all():
                for _ in range(6):
                    q, m = np.pad(t, ((1, 1), (1, 1), (0, 0)), 'edge'), np.pad((~shut).astype(np.float32), 1, 'edge')
                    s = sum(q[1 + a:1 + a + h, 1 + b:1 + b + w] * m[1 + a:1 + a + h, 1 + b:1 + b + w, None] for a, b in around)
                    n = sum(m[1 + a:1 + a + h, 1 + b:1 + b + w] for a, b in around)
                    fill = shut & (n > 0)
                    if not fill.any():
                        break
                    t[fill] = s[fill] / n[fill][:, None]
                    shut &= ~fill
            light[y:y + h, x:x + w] = t
        return light

    def smooth(self, light, noise):
        """Calm the grain inside each tile; a tile never sees its neighbour.

        The light was baked twice with other seeds, so the grain's size is
        known: a wide filter (four rings, 1 to 8 texels apart) takes the
        neighbours that differ by no more than the grain does. The edges of
        shadows differ by more and stay."""
        def blur(a):
            p = np.pad(a, ((0, 0), (2, 2), (2, 2)), 'edge')
            k = sum(p[:, 2 + i:p.shape[1] - 2 + i, 2 + j:p.shape[2] - 2 + j] for i in range(-2, 3) for j in range(-2, 3))
            return k / 25
        # Tiles of one size go together: a room has tens of thousands of them.
        sizes = {}
        for x, y, w, h in self.place.values():
            sizes.setdefault((h, w), []).append((x, y))
        for (h, w), at in sizes.items():
            most = max(1, (1 << 19) // (h * w))
            for q in range(0, len(at), most):
                xy = np.array(at[q:q + most])
                iy, ix = xy[:, 1, None, None] + np.arange(h)[:, None], xy[:, 0, None, None] + np.arange(w)
                t = light[iy, ix]
                if w < 4 and h < 4:
                    light[iy, ix] = t.mean((1, 2), keepdims=True) * .75 + t * .25
                    continue
                # The grain of one texel is a guess from two bakes: its mean around is a good one.
                s = blur(noise[iy, ix])[..., None] * 1.25 + .004 * t.max(-1, keepdims=True) + 1e-4
                for step, tight in ((1, 3.2), (2, 2.4), (4, 1.7), (8, 1.2)):
                    # A long beam is a few texels wide: the wide rings go along it only, or it stays in spots.
                    a, b = (step if step * 2 < n else 0 for n in (h, w))
                    if not a and not b:
                        break
                    p = np.pad(t, ((0, 0), (a, a), (b, b), (0, 0)), 'edge')
                    total, weight = np.zeros_like(t), np.zeros_like(s)
                    for i, ki in ((0, .5), (1, 1), (2, .5)):
                        for j, kj in ((0, .5), (1, 1), (2, .5)):
                            n = p[:, i * a:i * a + h, j * b:j * b + w]
                            d = np.abs(n - t).max(-1, keepdims=True) / (s * tight)
                            k = ki * kj * np.exp(-d * d)
                            total += n * k
                            weight += k
                    t = total / weight
                light[iy, ix] = t
        return light

    def write(self, folder, quality=90):
        import bpy
        W, H = self.size
        base = os.path.join(folder, self.name)
        rec = bytearray()
        spots, specks = [], set(self.probes)
        for j in self.probes:
            side = [self.light[y:y + h, x:x + w].mean((0, 1)) for x, y, w, h in (self.place[(j, i)] for i in range(6))]
            c = sum(side) / 6
            lum = [float(q @ np.array((.3, .55, .15))) for q in side]
            m = max(1e-4, sum(lum) / 6)
            spots.append([int(self.prims[j][2]), *(round(v, 2) for v in self.prims[j][4:7]), *(round(float(v), 4) for v in c), *(round((lum[2 * a] - lum[2 * a + 1]) / (2 * m), 3) for a in range(3))])
        for j, p in enumerate(self.prims):
            if j in specks:
                continue
            rec += struct.pack('<16f', *(float(v) for v in p))
            for slot in range(6):
                rec += struct.pack('<4H', *self.place.get((j, slot), (0, 0, 0, 0)))
        count, sheets = len(rec), []
        for j, p in enumerate(self.prims):
            if p[0] == SHEET:
                P = self.sheets[int(p[15])]
                sheets.append([int(p[15]), len(rec), P.shape[0] - 1])
                q = np.round((P - np.array(p[4:7])) / np.array(p[7:10]) * 32767).astype('<i2')
                rec += q.tobytes() + bytes(-q.nbytes % 4)
        with open(base + '_parts.bin', 'wb') as f:
            f.write(rec)
        px = np.ones((H, W, 4), np.float32)
        px[..., :3] = np.sqrt(np.clip(self.light / RANGE, 0, 1))
        img = bpy.data.images.new('out', W, H, alpha=False)
        img.colorspace_settings.name = 'Non-Color'
        img.pixels.foreach_set(px.ravel())
        img.file_format = 'WEBP'
        img.save(filepath=base + '_light.webp', quality=quality)
        head = {'parts': count, 'sheets': sheets, 'mats': [[*MATS[n][:3], 1 if MATS[n][3] else 0] for n in NAMES], 'names': NAMES, 'range': RANGE, 'size': [W, H],
                'rooms': [{'name': r['name'], 'sun': r['sun']} for r in self.rooms], 'lights': self.lights, 'probes': spots, 'moving': self.moving, 'signs': getattr(self, 'signs', []), **({'beams': self.beams} if self.beams else {}), **({'jets': self.jets} if self.jets else {})}
        with open(base + '_parts.json', 'w', encoding='utf8', newline='\n') as f:
            json.dump(head, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{self.name}: {len(self.prims)} parts, {len(rec) // 1024} KB, light {os.path.getsize(base + "_light.webp") // 1024} KB, {len(self.lights)} lamps')
