"""A man's body for the drafts, from the free data of MakeHuman (CC0; the add-on MPFB on extensions.blender.org carries it).

    python make_body.py MPFB_DATA_DIR OUT.npz

Only data is read: the base mesh, the skeleton, the weights, the targets of form. The result: points in metres (x to the right hand, y ahead, z up,
the soles at 0), the faces by group, the joints, the weights. people.py and body.py pose it.
"""
import gzip
import json
import os
import sys

import numpy as np

D, OUT = sys.argv[1:3]
TALL = 1.79
FORM = (('macrodetails/caucasian-male-young', .62), ('macrodetails/caucasian-male-old', .38), ('macrodetails/universal-male-young-averagemuscle-averageweight', .62), ('macrodetails/universal-male-old-averagemuscle-averageweight', .38),
        ('head/head-square', .35), ('nose/nose-hump-incr', .35), ('nose/nose-width2-incr', .3), ('chin/chin-jaw-drop-decr', .2), ('eyes/r-eye-scale-decr', .25), ('eyes/l-eye-scale-decr', .25))
V, groups, cur = [], {}, None
for line in open(os.path.join(D, '3dobjs', 'base.obj')):
    q = line.split()
    if not q:
        continue
    if q[0] == 'v':
        V.append([float(a) for a in q[1:4]])
    elif q[0] == 'g':
        cur = groups.setdefault(q[1], [])
    elif q[0] == 'f':
        cur.append([int(a.split('/')[0]) - 1 for a in q[1:]])
V = np.array(V)
used = []
for name, k in FORM:
    p = os.path.join(D, 'targets', name + '.target.gz')
    if not os.path.exists(p):
        print('no target', name)
        continue
    n = 0
    for line in gzip.open(p, 'rt'):
        q = line.split()
        if len(q) == 4 and q[0].isdigit():
            V[int(q[0])] += k * np.array([float(a) for a in q[1:]])
            n += 1
    used.append((name, n))
print(used)
V = np.stack((-V[:, 0], V[:, 2], V[:, 1]), 1) * .1
body = np.unique([i for f in groups['body'] for i in f])
lo, hi = V[body, 2].min(), V[body, 2].max()
V = (V - [0, 0, lo]) * (TALL / (hi - lo))
rig = json.load(open(os.path.join(D, 'rigs', 'standard', 'rig.default.json')))
cube = {k: np.mean(V[np.unique(np.array(f).ravel())], 0) for k, f in groups.items() if k.startswith('joint')}
at = lambda e: cube[e['cube_name']] if e['strategy'] == 'CUBE' else V[e['vertex_indices']].mean(0) if e['strategy'] == 'MEAN' else V[e['vertex_index']] if 'vertex_index' in e else V[e['vertex_indices']].mean(0)
names = list(rig)
head = np.array([at(rig[b]['head']) for b in names])
tail = np.array([at(rig[b]['tail']) for b in names])
parent = np.array([names.index(rig[b]['parent']) if rig[b]['parent'] else -1 for b in names])
W = json.load(open(os.path.join(D, 'rigs', 'standard', 'weights.default.json')))['weights']
I, J, K = [], [], []
for j, b in enumerate(names):
    for i, k in W.get(b, ()):
        if k > 1e-4:
            I.append(i)
            J.append(j)
            K.append(k)
keep = {}
for g, f in groups.items():
    if g.startswith('joint') or g in ('helper-genital', 'helper-skirt'):
        continue
    keep['f_' + g] = np.array([q if len(q) == 4 else q + [q[-1]] for q in f])
np.savez_compressed(OUT, v=V, names=np.array(names), head=head, tail=tail, parent=parent, wi=np.array(I), wj=np.array(J), wk=np.array(K), **keep)
print('points', len(V), 'bones', len(names), 'weights', len(I), {k: len(v) for k, v in keep.items()})
for b in ('upperarm01.L', 'lowerarm01.L', 'wrist.L', 'finger3-1.L', 'finger1-1.L', 'upperleg01.L', 'lowerleg01.L', 'foot.L', 'spine05', 'neck01', 'head', 'eye.L'):
    print(b, head[names.index(b)].round(3), 'parent', names[parent[names.index(b)]])
no = np.ones(len(V), bool)
no[np.unique(I)] = False
print('points of the tights without weights', no[np.unique(keep['f_helper-tights'])].sum())
