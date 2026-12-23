"""Lights a scene that was built from a drawing (plan.mjs → build/<name>.json).

    node apps/mvp/blueprint/plan.mjs
    blender --background --factory-startup --python apps/mvp/blueprint/make_blueprint.py -- hall [flat|grey|draft|final] [--ship]

Every solid comes from the drawing; this script adds nothing of its own but
the materials' colours, the ship that shades the pad, and the light (flat: even light, no rays, to look at the shapes). Writes
bp_<name>_parts.bin, _light.webp and _parts.json next to itself.
"""
import json
import math
import os
import sys
import time

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(os.path.dirname(HERE), 'models')
sys.path.insert(0, MODELS)
import kit  # noqa: E402

# Clean paint, few colours: grey for the building, a colour only where it is a job.
MATS = {
    'epoxy': ((.105, .112, .118), .30, 0, 0), 'floor_shop': ((.20, .207, .212), .34, 0, 0),
    'panel': ((.165, .175, .185), .5, 0, 0), 'panelw': ((.50, .505, .50), .5, 0, 0), 'board': ((.017, .021, .025), .6, 0, 0),
    'bench': ((.33, .345, .355), .30, .75, 0), 'mat': ((.004, .024, .058), .7, 0, 0), 'unit': ((.46, .465, .45), .42, 0, 0),
    'cell': ((.04, .14, .30), .35, 0, 0), 'cell_bad': ((.42, .06, .03), .35, 0, 0), 'pcb': ((.015, .11, .05), .4, 0, 0),
    'mark_w': ((.72, .72, .69), .5, 0, 0), 'mark_y': ((.80, .45, .02), .5, 0, 0), 'mark_r': ((.50, .035, .02), .5, 0, 0), 'mark_b': ((.03, .15, .42), .5, 0, 0), 'mark_g': ((.03, .27, .10), .5, 0, 0),
    'pipe_air': ((.05, .20, .50), .4, 0, 0), 'pipe_n2': ((.62, .37, .02), .4, 0, 0), 'pipe_wtr': ((.03, .22, .08), .4, 0, 0), 'pipe_fuel': ((.20, .085, .03), .4, 0, 0),
    'day': ((1, .93, .84), .5, 0, 26), 'ink': ((.22, .22, .22), .5, 0, 0),
}
RAISED = {'dark': ((.040, .043, .048), .5, .1, 0), 'steel': ((.42, .43, .44), .34, .9, 0), 'cold': ((.86, .94, 1), .5, 0, 26), 'orange': ((.72, .20, .025), .5, 0, 0), 'hazard': ((.76, .44, .02), .55, 0, 0), 'window': ((1, .80, .56), .5, 0, 1.4)}
kit.MATS.update(RAISED)
kit.MATS.update(MATS)
kit.NAMES[:] = list(kit.MATS)
from dress import Dress  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAME = next((a for a in ARGS if a not in ('flat', 'grey', 'draft', 'final') and not a.startswith('--')), 'hall')
MODE = next((a for a in ARGS if a in ('flat', 'grey', 'draft', 'final')), 'final')
OPT = dict(a[2:].split('=') if '=' in a else (a[2:], '1') for a in ARGS if a.startswith('--'))
SHIP_AT = (0, 3.5, 18)


class Sheet(Dress):
    """A kit filled from the drawing's list."""

    def __init__(self, name, seed=1):
        super().__init__(name, seed)
        self.want, self.ids = {}, {}

    def take(self, ops):
        for o in ops:
            getattr(self, 'o_' + o[0])(*o[1:])

    def o_room(self, name, dens, sun, eyes):
        self.room(name, dens, sun, eyes)
        self.base = dens

    def o_box(self, a, b, mat, cut, dens):
        self.box(a, b, mat, cut, dens=dens or None)

    def o_qbox(self, c, size, mat, q, cut, dens):
        h = [v / 2 for v in size]
        self._add(kit.BOX, mat, c, h, q, min(cut, min(h) * .8), 63, dens or None)

    def o_tube(self, p, q, r, mat, n, r2, caps, dens):
        self.tube(p, q, r, mat, n, r2, caps, dens or None)

    def o_ball(self, c, r, mat, n):
        self.ball(c, tuple(r), mat, n)

    def o_sheet(self, P, mat, dens):
        self.sheet(P, mat, dens or None)

    def o_probe(self, p):
        self.probe(p)

    def o_lamp(self, *a):
        self.lamp(*a)

    def o_spot(self, a, b, color, power, angle, soft, reach, air, radius):
        self.spot(a, b, color, power, angle, soft, reach, air, radius)

    def o_area(self, *a):
        self.area(*a)

    def o_thing(self, kind, box, face):
        self.thing({'type': kind, 'box': box, 'face': face})

    def o_ink(self, a, b, n, i, dens):
        """A sheet of paint: one face takes light, the page writes on it what the drawing says."""
        face = next(k for k, (ax, s, _, _) in enumerate(kit.FACES) if n[ax] == s)
        self.box(a, b, 'ink', 0, dens=dens or max(self.dens, 24))
        self.want[id(self.prims[-1])] = 1 << face
        self.ids[id(self.prims[-1])] = i

    def cull(self):
        super().cull()
        for p in self.prims:
            if id(p) in self.want:
                p[15] = int(p[15]) & self.want[id(p)]
        self.drop()

    @property
    def areas(self):
        """kit.py asks for the lamps when every material is made: the moment to let light through the paint.
        A plate of ink lies a millimetre over its panel; as a solid it would shade the panel round the words."""
        import bpy
        m = bpy.data.materials.get('ink')
        if m and 'thin' not in m:
            m['thin'] = 1
            t = m.node_tree
            out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
            d = next(n for n in t.nodes if n.type == 'BSDF_DIFFUSE')
            path, clear, mix = t.nodes.new('ShaderNodeLightPath'), t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeMixShader')
            t.links.new(path.outputs['Is Camera Ray'], mix.inputs[0])
            t.links.new(clear.outputs[0], mix.inputs[1])
            t.links.new(d.outputs[0], mix.inputs[2])
            t.links.new(mix.outputs[0], out.inputs[0])
        return self._areas

    @areas.setter
    def areas(self, v):
        self._areas = v

    def cores(self):
        """Faces nobody sees are dropped, and light would pass through the hole: a solid keeps a hidden core that stops it."""
        import bpy
        from kit import BOX, turn
        v, f = [], []
        for p in self.prims:
            half = np.array(p[7:10], float) - .012
            if p[0] != BOX or half.min() < .018 or kit.MATS[kit.NAMES[int(p[1])]][3] or (int(p[15]) & 63) == 63:
                continue
            n = len(v)
            for s in ((a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)):
                q = turn(p[10:14], half * s) + np.array(p[4:7])
                v.append((q[0], -q[2], q[1]))
            f += [tuple(n + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
        me = bpy.data.meshes.new('cores')
        me.from_pydata(v, [], f)
        m = bpy.data.materials.new('core')
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.15, .15, .15, 1)
        me.materials.append(m)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new('cores', me))
        print(f'{len(v) // 8} solids keep a core', flush=True)

    def thin(self, p):
        """A stripe of paint on the floor: it must not shade the floor, or a ghost of it stays when the paint is off."""
        return kit.NAMES[int(p[1])].startswith('mark_') and min(p[7:10]) < .004

    def mesh(self):
        ink, was = kit.NAMES.index('ink'), [(p, p[1]) for p in self.prims if self.thin(p)]
        for p, _ in was:
            p[1] = ink
        ob = super().mesh()
        for p, m in was:
            p[1] = m
        self.cores()
        if OPT.get('ship'):
            self.ship()
        return ob

    def ship(self):
        """The ship stands on the pad while the light is taken: its shadow and its bounce are in the floor."""
        import bpy
        old = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'ship.glb'))
        grey = bpy.data.materials.new('hull')
        grey.use_nodes = True
        grey.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.42, .42, .41, 1)
        grey.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
        root = bpy.data.objects.new('ship', None)
        bpy.context.scene.collection.objects.link(root)
        n = 0
        for o in set(bpy.data.objects) - old - {root}:
            if o.parent is None:
                o.parent = root
            o.select_set(False)
            if o.type == 'MESH':
                n += 1
                if any(w in o.name.lower() for w in OPT.get('skip', 'glass').split('+')):
                    o.hide_render = True
                o.data.materials.clear()
                o.data.materials.append(grey)
        root.rotation_euler = (0, 0, math.pi)
        root.location = (SHIP_AT[0], -SHIP_AT[2], SHIP_AT[1])
        print(f'the ship: {n} meshes', flush=True)

    def covered(self):
        """As in kit.py, but a tile looks only at the parts that reach it, and only at the texels they
        reach: a hall with walls of 48 m took most of an hour the other way."""
        from kit import BOX, TUBE, turn
        t0 = time.time()
        T = [k for k, p in enumerate(self.prims) if p[0] in (BOX, TUBE) and id(p) not in self.ids and not self.thin(p)]
        C = np.array([self.prims[k][4:7] for k in T], float)
        half = np.array([self.prims[k][7:10] for k in T], float)
        tube = np.array([self.prims[k][0] == TUBE for k in T])
        half[tube, 0] = half[tube, 2] = np.maximum(half[tube, 0], half[tube, 2])
        A = np.array([[turn(self.prims[k][10:14], np.array(e, float)) for e in ((1, 0, 0), (0, 1, 0), (0, 0, 1))] for k in T])
        out = {}
        for (j, i), (x, y, w, h) in self.place.items():
            if self.prims[j][0] != BOX or w < 4 or h < 4:
                continue
            c = self.corners(self.prims[j], i)
            eu, ev = c[1] - c[0], c[3] - c[0]
            lu, lv = max(1e-9, np.linalg.norm(eu)), max(1e-9, np.linalg.norm(ev))
            n = np.cross(eu / lu, ev / lv)
            r = C - c[0]
            span = lambda d: (np.abs(A @ d) * half).sum(1)
            near = np.abs(r @ n) < span(n) + .016
            u, v, su, sv = r @ (eu / lu), r @ (ev / lv), span(eu / lu), span(ev / lv)
            near &= (u + su > 0) & (u - su < lu) & (v + sv > 0) & (v - sv < lv)
            m = np.zeros((h, w), bool)
            for k in np.nonzero(near)[0]:
                if T[k] == j:
                    continue
                a0, a1 = max(0, int((u[k] - su[k]) / lu * w) - 1), min(w, int((u[k] + su[k]) / lu * w) + 2)
                b0, b1 = max(0, int((v[k] - sv[k]) / lv * h) - 1), min(h, int((v[k] + sv[k]) / lv * h) + 2)
                if a0 >= a1 or b0 >= b1:
                    continue
                o = self.prims[T[k]]
                q = c[0] + eu * ((np.arange(a0, a1) + .5) / w)[None, :, None] + ev * ((np.arange(b0, b1) + .5) / h)[:, None, None]
                for up in (.003, .008, .015):
                    d = turn((-o[10], -o[11], -o[12], o[13]), q + n * up - np.array(o[4:7]))
                    if o[0] == BOX:
                        m[b0:b1, a0:a1] |= (np.abs(d) < np.array(o[7:10])).all(-1)
                    else:
                        m[b0:b1, a0:a1] |= (np.abs(d[..., 1]) < o[8]) & (np.hypot(d[..., 0], d[..., 2]) < min(o[7], o[9]) * .96)
            if m.any():
                out[(j, i)] = m
        print(f'{self.name}: {len(out)} tiles lie partly under other parts, {time.time() - t0:.0f} s', flush=True)
        return out

    def write(self, folder, quality=90):
        for p in self.prims:
            if id(p) in self.ids:
                p[3] = 1000 + self.ids[id(p)]
        super().write(folder, quality)


def main():
    src = json.load(open(os.path.join(HERE, 'build', NAME + '.json'), encoding='utf8'))
    k = Sheet('bp_' + NAME)
    k.take(src['ops'])
    k.cull()
    W, H = (4096, 4096) if MODE == 'final' else (2048, 2048)
    k.pack(W, H)
    if MODE == 'flat':
        import numpy as np
        k.light = np.full((H, W, 3), .32, np.float32)
        k.write(HERE)
        return
    B = src.get('blocks') or [[-34, -2, -10, 34, 17, -8.5], [-34, -2, -10, -32.6, 17, 37], [32.6, -2, -10, 34, 17, 37], [-34, 15.2, -10, 34, 17, 37.2], [-34, -2, -10, 34, -.6, 37.2], [-34, -2, 37.0, -13, 17, 38], [13, -2, 37.0, 34, 17, 38], [-80, -1, 37.6, 80, -.02, 120]]
    k.bake(B, samples=int(OPT.get('samples', {'grey': 48, 'draft': 256}.get(MODE, 1400))), sky=(.22, .26, .33), sun=3.4, sun_color=(1, .74, .48))
    k.write(HERE)


main()
