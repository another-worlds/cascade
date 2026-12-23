"""Compiles and links the programs that tools/shaders.mjs wrote, with Mesa's
OpenGL ES 3 and no window: python3 tools/shaders.py OUT.json
"""
import ctypes as C, json, os, re, sys

os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE', '1')
egl = C.CDLL('libEGL.so.1')
for name, res, args in [('eglGetPlatformDisplay', C.c_void_p, [C.c_uint, C.c_void_p, C.c_void_p]), ('eglInitialize', C.c_uint, [C.c_void_p, C.c_void_p, C.c_void_p]),
                        ('eglBindAPI', C.c_uint, [C.c_uint]), ('eglChooseConfig', C.c_uint, [C.c_void_p, C.c_void_p, C.c_void_p, C.c_int, C.c_void_p]),
                        ('eglCreateContext', C.c_void_p, [C.c_void_p, C.c_void_p, C.c_void_p, C.c_void_p]), ('eglMakeCurrent', C.c_uint, [C.c_void_p] * 4), ('eglGetProcAddress', C.c_void_p, [C.c_char_p])]:
    f = getattr(egl, name); f.restype, f.argtypes = res, args
SURFACELESS, ES_API, NONE = 0x31DD, 0x30A0, 0x3038
display = egl.eglGetPlatformDisplay(SURFACELESS, None, None)
assert egl.eglInitialize(display, None, None), 'no display'
egl.eglBindAPI(ES_API)
config, count = C.c_void_p(), C.c_int()
egl.eglChooseConfig(display, (C.c_int * 5)(0x3040, 0x40, 0x3033, 0, NONE), C.byref(config), 1, C.byref(count))
context = egl.eglCreateContext(display, config, None, (C.c_int * 3)(0x3098, 3, NONE))
assert context and egl.eglMakeCurrent(display, None, None, context), 'no context'


def gl(name, res, *args):
    return C.CFUNCTYPE(res, *args)(egl.eglGetProcAddress(name.encode()))


U, I, P = C.c_uint, C.c_int, C.c_void_p
create, source, compile_, shader_iv, shader_log = gl('glCreateShader', U, U), gl('glShaderSource', None, U, I, P, P), gl('glCompileShader', None, U), gl('glGetShaderiv', None, U, U, P), gl('glGetShaderInfoLog', None, U, I, P, P)
program, attach, link, program_iv, program_log = gl('glCreateProgram', U), gl('glAttachShader', None, U, U), gl('glLinkProgram', None, U), gl('glGetProgramiv', None, U, U, P), gl('glGetProgramInfoLog', None, U, I, P, P)
delete_shader, delete_program = gl('glDeleteShader', None, U), gl('glDeleteProgram', None, U)


def log(read, what):
    text = C.create_string_buffer(8000)
    read(what, 8000, None, text)
    return text.value.decode('utf8', 'replace').strip()


bad = 0
programs = json.load(open(sys.argv[1], encoding='utf8'))
for p in programs:
    shaders, wrong = [], []
    for kind, key in ((0x8B31, 'vs'), (0x8B30, 'fs')):
        s, text, ok = create(kind), C.c_char_p(p[key].encode()), I()
        source(s, 1, C.byref(text), None); compile_(s); shader_iv(s, 0x8B81, C.byref(ok))
        if not ok.value:
            said = log(shader_log, s)
            lines = p[key].split('\n')
            at = [int(n) for n in re.findall(r'\d+:(\d+)', said)][:3]
            wrong.append(f'{key}: {said[:900]}\n' + '\n'.join(f'    {n}: {lines[n - 1].strip()[:300]}' for n in at if 0 < n <= len(lines)))
        shaders.append(s)
    if not wrong:
        q, ok = program(), I()
        for s in shaders: attach(q, s)
        link(q); program_iv(q, 0x8B82, C.byref(ok))
        if not ok.value: wrong.append('link: ' + log(program_log, q)[:900])
        delete_program(q)
    for s in shaders: delete_shader(s)
    if wrong:
        bad += 1
        print(f"DOES NOT COMPILE {p['name']} (first seen at {p['where']})\n  " + '\n  '.join(wrong))
print(f'{len(programs)} programs, {bad} do not compile')
sys.exit(1 if bad else 0)
