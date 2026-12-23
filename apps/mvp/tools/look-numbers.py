"""The look of a picture in numbers: how much of it is empty, how much detail of
each size it has, how dark and how many-coloured it is. Made for the review
docs/research/2026-12-23-lorville-walking-path.md: 17 pictures of our city's
rooms beside 15 of Lorville's, the middle values are in the table.

    python apps/mvp/tools/look-numbers.py PICTURE [PICTURE ...]

                                                                  Lorville  ours, 23.12
  empty   % of the picture (tiles of 32 px at 1280 px) with nothing in it 15   42
  fine    detail of about 4 px of a Full HD picture on a middling tile:
          seams, edges, letters                                          2.0  1.1
  small   the same for about 8 px                                        1.4  1.0
  loud    detail of 16-64 px in the busiest tenth: boxes and lamps that
          shout                                                          4.4  5.2
  group   0: detail lies evenly, 1: all of it in one heap                0.43 0.58
  black   the darkest quarter of the picture is darker than this L*       11    8
  middle  the L* of the middle point                                      17   16
  hue     0: one colour, 3.6: all of them alike                          1.4  0.95

Numbers do not tell whether a picture is good; they show what it lacks. Needs numpy and Pillow.
"""
import sys
import numpy as np
from PIL import Image

M = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]], np.float32)


def lab(im):
    a = np.asarray(im, np.float32) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) @ M.T / np.array([.9505, 1, 1.089], np.float32)
    f = np.where(a > .008856, np.cbrt(a), 7.787 * a + 16 / 116)
    return 116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])


def wide(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def tiles(a, t):
    h, w = a.shape[0] // t * t, a.shape[1] // t * t
    return a[:h, :w].reshape(h // t, t, w // t, t).mean((1, 3))


def blur(a):
    k = np.array([1, 4, 6, 4, 1], np.float32) / 16
    p = np.pad(a, 2, mode='reflect')
    p = sum(k[i] * p[:, i:p.shape[1] - 4 + i] for i in range(5))
    return sum(k[i] * p[i:p.shape[0] - 4 + i, :] for i in range(5))


def numbers(path):
    im = Image.open(path).convert('RGB')
    light, a, b = lab(wide(im, 1280))
    gy, gx = np.gradient(light)
    q = np.sort(tiles(np.hypot(gx, gy), 32).ravel())
    n = len(q)
    col = np.hypot(a, b) > 7
    h = np.histogram(np.degrees(np.arctan2(b, a))[col] % 360, bins=12, range=(0, 360))[0] / max(1, col.sum())
    # Detail by size: an octave is what a blur takes away; every picture is brought to 960 px first.
    x, mid, top = lab(wide(im, 960))[0], [], []
    for lev in range(4):
        y = blur(x)
        e = np.sqrt(tiles((x - y) ** 2, max(2, 32 >> lev)))
        mid.append(float(np.median(e)))
        top.append(float(np.percentile(e, 90)))
        x = y[::2, ::2]
    return {'empty': float((q < .6).mean()) * 100, 'fine': mid[0], 'small': mid[1], 'loud': (top[2] + top[3]) / 2,
            'group': float((2 * np.arange(1, n + 1) - n - 1) @ q / (n * q.sum())), 'black': float(np.percentile(light, 25)),
            'middle': float(np.median(light)), 'hue': float(-(h[h > 0] * np.log2(h[h > 0])).sum())}


if __name__ == '__main__':
    rows = [(p, numbers(p)) for p in sys.argv[1:]]
    if not rows:
        sys.exit(__doc__)
    print(f"{'':34s}" + ''.join(f'{k:>8s}' for k in rows[0][1]))
    for p, r in rows + ([('the middle of them', {k: float(np.median([r[k] for _, r in rows])) for k in rows[0][1]})] if len(rows) > 2 else []):
        print(f"{p.replace(chr(92), '/').split('/')[-1][:33]:34s}" + ''.join(f'{v:8.2f}' for v in r.values()))
