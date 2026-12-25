"""The builders of the post «17» live in the script of its scene. Other scenes read them from it; its own scene is not built."""
import os
import sys

import parts as K


def post(out, folder, view='door'):
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_post17.py')
    s = open(p, encoding='utf8').read()
    s = s[:s.index('# ---- together')]
    old, ink = sys.argv, K.INK[0]
    sys.argv = old[:old.index('--') + 1] + [out, folder, view]
    g = {'__file__': p, '__name__': 'parts_of_the_post'}
    exec(compile(s, p, 'exec'), g)
    sys.argv = old
    K.INK[0] = ink
    return g
