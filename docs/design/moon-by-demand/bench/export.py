"""A train for a test page: how much a browser carries. Nothing here goes into the game.

    blender -b --factory-startup -P bench/export.py -- SCRIPTS TRUCK_DIR OUT NAME WHAT DETAIL HARD SOFT

SCRIPTS: the folder of parts.py. WHAT: head (the long head with its room and two people), shell (the head from outside), car.
HARD, SOFT: which share of the triangles stays on hard parts and on cloth and skin. The levels of form.md:
near head 2 .15 .06 (cloth and skin by FINE) | mid shell 1 .25 .10 | far shell 0 .035 .01 | car-near car 2 .25 .15 | car-mid car 1 .4 .2 | car-far car 0 .08 .05 | full head 2 1 1
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
A = sys.argv[sys.argv.index('--') + 1:]
sys.path.insert(0, A[0])
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix  # noqa: E402

import body  # noqa: E402
import haul  # noqa: E402
import parts as K  # noqa: E402
import people as men  # noqa: E402
import train as T  # noqa: E402
from parts import move, spin  # noqa: E402

bpy.ops.wm.read_factory_settings(use_empty=True)
body.FILE[0], K.INK[0] = A[1] + '/body.npz', A[1] + '/ink'
OUT, NAME, WHAT, LEVEL, HARD, SOFT = A[2], A[3], A[4], int(A[5]), float(A[6]), float(A[7])
K.DETAIL[0] = LEVEL
E = Matrix.Identity(4)
if WHAT == 'head':
    haul.head(E)
    men.climbing(move(1.62, haul.DOOR, .28) @ spin(math.pi / 2))
elif WHAT == 'shell':
    for y, a, l in ((haul.WHEEL_Y, .1, 0), (-.90, .6, 0), (-2.65, 1.3, -1)):
        T.bogie(E, y, 'white', 'ochre', a, l)
    haul.belly(E), haul.back(E), T.engine(E, 'white', 'slate'), haul.hull(E), haul.cab(E)
else:
    T.car(E, 2, 'own', False, True)
K.pour()
K.settle()
soft = K.CLOTH | K.FLESH | {'hair', 'under', 'leaf', 'rubber'}
dg = None
FINE = dict(overall=.40, vest=.35, knit=.5, face=.30, hair=.30, quilt=.35, curtain=.4, rubber=.3, under=.25, strap=.3, sheet=.2, leaf=.3) if NAME == 'near' else {}
out, blob, at, total, full = [], [], 0, 0, 0
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    m = o.data.materials[0]
    full += sum(len(p.vertices) - 2 for p in o.data.polygons)
    k = 1.0 if m.name.startswith('ink ') else FINE.get(m.name, SOFT) if m.name in soft else HARD
    if k < 1 and len(o.data.polygons) > 40:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio, d.use_collapse_triangulate = k, True
        with bpy.context.temp_override(object=o):
            bpy.ops.object.modifier_move_to_index(modifier='d', index=0)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    me.calc_loop_triangles()
    nt, nl, nv = len(me.loop_triangles), len(me.loops), len(me.vertices)
    if not nt:
        continue
    co = np.empty(nv * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    M = np.array(o.matrix_world); co = co @ M[:3, :3].T + M[:3, 3]
    vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi)
    no = np.empty(nl * 3); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3) @ M[:3, :3].T
    tl = np.empty(nt * 3, int); me.loop_triangles.foreach_get('loops', tl)
    key = np.concatenate((vi[:, None], np.round(no * 60).astype(int)), 1)
    uv = None
    if me.uv_layers:
        uv = np.empty(nl * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        key = np.concatenate((key, np.round(uv * 4096).astype(int)), 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    P, Q, I = co[vi[first]].astype('<f4'), no[first].astype('<f4'), inv[tl].astype('<u4')
    m = o.data.materials[0]
    b = m.node_tree.nodes.get('Principled BSDF')
    g = lambda n: b.inputs[n].default_value
    r = dict(name=m.name, v=len(P), i=len(I), at=at)
    parts_ = [P.tobytes(), Q.tobytes()]
    if uv is not None:
        parts_.append(uv[first].astype('<f4').tobytes()); r['uv'] = 1
    parts_.append(I.tobytes())
    if m.name.startswith('ink '):
        r['tex'] = m.name[4:] + '.png'; r['lit'] = g('Emission Strength') if m.name.startswith('ink scr_') else 0
    elif m.name in ('pane', 'cornea', 'steam'):
        r['clear'] = 1
    else:
        r.update(color=list(g('Base Color'))[:3], rough=g('Roughness'), metal=g('Metallic'), coat=g('Coat Weight'), sheen=g('Sheen Weight'), glow=list(g('Emission Color'))[:3], power=g('Emission Strength'))
    for q in parts_:
        blob.append(q); at += len(q)
    total += nt
    out.append(r)
    e.to_mesh_clear()
json.dump(dict(tris=total, full=full, draws=len(out), lights=[(k, [list(w) for w in F], p, c, s) for k, F, p, c, s in K.LIGHTS], parts=out), open(os.path.join(OUT, NAME + '.json'), 'w'))
open(os.path.join(OUT, NAME + '.bin'), 'wb').write(b''.join(blob))
print('OUT', NAME, 'tris', total, 'of', full, 'draws', len(out), 'MB', round(at / 1e6, 1))
