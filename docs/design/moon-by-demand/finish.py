"""What a lens does to a bright thing: a little of its light spills over the edge. Nothing else is changed.

    python finish.py IN.jpg OUT.jpg
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

im = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(im, float) / 255
hot = np.clip((a.max(2, keepdims=True) - .86) / .14, 0, 1) ** 2 * a
h = Image.fromarray((hot * 255).astype('uint8'))
k = im.width / 1920
out = a.copy()
for r, q in ((3, .30), (11, .22), (34, .16)):
    out += q * np.asarray(h.filter(ImageFilter.GaussianBlur(r * k)), float) / 255
Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8')).save(sys.argv[2], quality=91)
