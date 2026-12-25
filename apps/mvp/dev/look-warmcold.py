"""How much of a picture is warm, how much cold, and which of them is the bright one.

    python apps/mvp/dev/look-warmcold.py PICTURE [PICTURE ...]

OKLab, the picture brought to 480 points across. A point has a colour when its chroma is over .025; it is
warm when its hue leans to orange (b + .5 a > 0), cold when it leans to blue-green.
  warm, cold  shares of the picture that are clearly warm, clearly cold (the rest is grey)
  hot, ice    the same among the brightest twentieth: what the lights are
  L           mean lightness of the warm and of the cold part, 0..1
  mix         of the picture's 12 x 7 fields, the share where both warm and cold are over a tenth: do they meet, or lie apart
"""
import sys
import numpy as np
from PIL import Image


def oklab(rgb):
    c = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    m = c @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]])
    m = np.cbrt(m)
    return m @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])


def measure(f):
    im = Image.open(f).convert('RGB')
    im = im.resize((480, max(1, round(480 * im.height / im.width))), Image.BOX)
    o = oklab(np.asarray(im, float) / 255)
    L, a, b = o[..., 0], o[..., 1], o[..., 2]
    c, t = np.hypot(a, b), b + .5 * a
    warm, cold = (c > .025) & (t > 0), (c > .025) & (t < 0)
    top = L >= np.quantile(L, .95)
    H, W = L.shape
    both = 0
    for j in range(7):
        for i in range(12):
            s = np.s_[j * H // 7:(j + 1) * H // 7, i * W // 12:(i + 1) * W // 12]
            both += warm[s].mean() > .1 and cold[s].mean() > .1
    q = lambda m: L[m].mean() if m.any() else 0
    return warm.mean(), cold.mean(), warm[top].mean(), cold[top].mean(), q(warm), q(cold), both / 84


if __name__ == '__main__':
    print('  warm  cold |   hot   ice | L warm L cold |  mix')
    for f in sys.argv[1:]:
        r = measure(f)
        print(f'  {r[0]:.2f}  {r[1]:.2f} |  {r[2]:.2f}  {r[3]:.2f} |   {r[4]:.2f}   {r[5]:.2f} | {r[6]:.2f}  {f.replace(chr(92), "/").split("/")[-1]}')
