"""A city's silhouette in numbers, from the black shapes of tools/look-masks.mjs.

    python apps/mvp/dev/look-skyline.py DIR NAME [NAME ...]

For each of eight sides (16 km wide, 5 m a point, no perspective):
  top     how high the highest body stands, metres over the city's ground
  lead    how many times it is higher than the highest thing that is not a part of it
          (its part: what joins it above a third of its height)
  rivals  how many other bodies reach 60 % of its height
  slant   the share of the outline above 150 m that is neither level nor plumb
From above:
  built   the share of the ground within 4 km of the middle that something stands on
"""
import sys
import numpy as np
from PIL import Image

M = 5.0


def runs(b):
    e = np.flatnonzero(np.diff(np.concatenate([[0], b.astype(np.int8), [0]])))
    return list(zip(e[::2], e[1::2]))


def side(f):
    a = np.asarray(Image.open(f).convert('L')) < 128
    H, W = a.shape
    h = np.where(a.any(0), H - a.argmax(0), 0) * M
    c = int(h.argmax())
    top = float(h[c])
    lo, hi = next(r for r in runs(h > top / 3) if r[0] <= c < r[1])
    rest = h.copy()
    rest[lo:hi] = 0
    # A thing that stands before the leader joins its shape; nothing can be said about it here.
    rivals = sum(1 for p, q in runs(rest > .6 * top) if q - p > 6)
    # The outline: walk it over spans of 40 m and see which way it goes.
    k = 8
    level = plumb = slant = 0.0
    for x in range(0, W - k, k):
        if max(h[x], h[x + k]) < 150:
            continue
        d = h[x:x + k + 1]
        steps = np.abs(np.diff(d))
        rise = float(abs(d[-1] - d[0]))
        if steps.max() < 6 and rise < 6:
            level += k * M
        elif steps.max() > .6 * max(rise, 1) and steps.max() > 10:
            plumb += float(steps.sum())
        else:
            slant += float(np.hypot(rise, k * M))
    return top, top / max(float(rest.max()), 1), rivals, slant / max(level + plumb + slant, 1), float(np.median(h[h > 0])) if (h > 0).any() else 0


def main(where, names):
    for n in names:
        R = [side(f'{where}/{n}-{az:03d}.png') for az in range(0, 360, 45)]
        t = np.asarray(Image.open(f'{where}/{n}-top.png').convert('L')) < 128
        y, x = np.mgrid[:t.shape[0], :t.shape[1]]
        near = np.hypot(x - t.shape[1] / 2, y - t.shape[0] / 2) * M < 4000
        print(f"{n:10s} built {t[near].mean():.2f}  middle over eight sides: top {np.median([r[0] for r in R]):.0f} m, lead x{np.median([r[1] for r in R]):.1f} (worst x{min(r[1] for r in R):.1f}), rivals {np.median([r[2] for r in R]):.0f} (most {max(r[2] for r in R)}), slant {np.median([r[3] for r in R]):.2f}")
        for az, r in zip(range(0, 360, 45), R):
            print(f'   {az:3d}: top {r[0]:5.0f}  lead x{r[1]:.1f}  rivals {r[2]}  slant {r[3]:.2f}  usual {r[4]:.0f}')


main(sys.argv[1], sys.argv[2:])
