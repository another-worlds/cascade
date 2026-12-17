#!/usr/bin/env python3
"""Build slice.js from src/*.js (sorted by name), check its syntax with node, print its md5.

    python tools/build.py          build slice.js
    python tools/build.py --check  build to memory and compare with the slice.js on disk (exit 1 if different)
"""
import glob, hashlib, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def build():
    parts = []
    for p in sorted(glob.glob(os.path.join(ROOT, 'src', '*.js'))):
        with open(p, 'rb') as f:
            parts.append(f.read())
    return b''.join(parts)

def main():
    data = build()
    md5 = hashlib.md5(data).hexdigest()
    out = os.path.join(ROOT, 'slice.js')
    if '--check' in sys.argv:
        with open(out, 'rb') as f:
            disk = hashlib.md5(f.read()).hexdigest()
        print('fresh build', md5, '| slice.js', disk, '| MATCH' if disk == md5 else '| DIFFERENT')
        sys.exit(0 if disk == md5 else 1)
    with tempfile.NamedTemporaryFile('wb', suffix='.js', delete=False) as t:
        t.write(data)
    r = subprocess.run(['node', '--check', t.name], capture_output=True, text=True)
    os.unlink(t.name)
    if r.returncode:
        sys.stderr.write(r.stderr)
        sys.exit('syntax error: slice.js not written')
    with open(out, 'wb') as f:
        f.write(data)
    print('slice.js', len(data), 'bytes, md5', md5)

if __name__ == '__main__':
    main()
