"""The truck for the measurement: the whole mesh and a coarse one (corners pulled to a grid of 12 cm, flat triangles dropped), both with a heat for every triangle.   python prep.py"""
import numpy as np
T = 'D:/cascade-work/pc2/ox-film/tmp/'; a = np.load(T + 'ox_tris.npy').astype(np.float32); a.tofile(T + 'heat_full.bin'); out = []
for g in (.12, .25):
    q = np.round(a / g).astype(np.int32); k = (q[:, 0] != q[:, 1]).any(1) & (q[:, 1] != q[:, 2]).any(1) & (q[:, 0] != q[:, 2]).any(1); q = q[k]; s = np.sort(q.view([('x', 'i4'), ('y', 'i4'), ('z', 'i4')]).reshape(-1, 3), axis=1); _, i = np.unique(s, axis=0, return_index=True) if False else (0, np.unique(np.sort((q[..., 0] * 73856093) ^ (q[..., 1] * 19349663) ^ (q[..., 2] * 83492791), axis=1), axis=0, return_index=True)[1]); m = (q[i] * g).astype(np.float32); m.tofile(T + f'heat_{int(g * 100)}.bin'); out.append(len(m))
print('triangles: whole', len(a), 'coarse', out)
