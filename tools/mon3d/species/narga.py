"""ナーガ(属性 narga)。筋骨隆々の上半身と、大蛇の下半身。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'narga'
MOTION = 'naga'
EXTRA = {'bound': 1.95}
PALETTE = {'skin': (110, 48, 214), 'dark': (50, 18, 112), 'light': (160, 104, 246), 'belly': (212, 160, 255), 'mark': (176, 18, 148), 'claw': (250, 240, 222), 'eye': (255, 196, 30), 'black': (16, 8, 24), 'mouth': (110, 16, 60), 'fout': (84, 34, 178), 'finn': (206, 110, 238)}
SHADE = (.42, .28, .54)
BONES = {
    'hips':  (None, (0, .06, .56), (0, .02, .76)), 'spine': ('hips', (0, .02, .78), (0, .0, .98)), 'chest': ('spine', (0, .0, .98), (0, .02, 1.34)), 'neck': ('chest', (0, .02, 1.36), (0, -.05, 1.52)),
    'head':  ('neck', (0, -.07, 1.56), (0, -.36, 1.62)), 'jaw': ('head', (0, -.16, 1.545), (0, -.36, 1.50)),
    'tail1': ('hips', (0, .12, .44), (0, .30, .27)), 'tail2': ('tail1', (0, .30, .27), (0, .62, .22)), 'tail3': ('tail2', (0, .62, .22), (0, .94, .18)), 'tail4': ('tail3', (0, .94, .18), (0, 1.26, .13)), 'tail5': ('tail4', (0, 1.26, .13), (0, 1.58, .08)), 'tail6': ('tail5', (0, 1.58, .08), (0, 1.90, .09)),
    'clavL': ('chest', (.10, .02, 1.30), (.34, .02, 1.33)), 'armL': ('clavL', (.36, .02, 1.33), (.60, .06, 1.12)), 'foreL': ('armL', (.60, .06, 1.12), (.80, -.08, .96)), 'handL': ('foreL', (.80, -.08, .96), (.88, -.18, .86)),
    'ear1L': ('head', (.13, -.06, 1.66), (.46, .04, 1.80)),
}
BONE_R = {'hips': .30, 'spine': .24, 'chest': .28, 'neck': .13, 'head': .18, 'jaw': .06, 'tail1': .30, 'tail2': .26, 'tail3': .22, 'tail4': .17, 'tail5': .12, 'tail6': .08, 'clav': .14, 'arm': .12, 'fore': .10, 'hand': .09, 'ear1': .2}
TEXEL = {'head': 1.7, 'jaw': 1.6, 'eyes': 2.6, 'claws': .8, 'teeth': .8, 'earfin': .9, 'armfin': .8, 'spines': .7}


def parts():
    b = Part('body', voxel=.0095, tris=4200); b.bones = ['hips', 'spine', 'chest', 'neck', 'head', 'clav', 'arm', 'fore', 'hand'] + [f'tail{i}' for i in range(1, 7)]
    b.ball((0, .0, .90), (.205, .165, .20), k=.06); b.ball((0, .03, 1.17), (.305, .195, .235), k=.09); b.ball((.150, -.115, 1.250), (.175, .075, .105), rot(0, 10, -10), k=.05, mirror=True)
    b.ball((.215, .06, 1.13), (.085, .115, .20), rot(0, 14, 0), k=.09, mirror=True); b.ball((.12, .165, 1.24), (.12, .075, .16), rot(0, 14, 0), k=.05, mirror=True)
    for z, w in ((1.055, .078), (.955, .080), (.855, .076)): b.ball((.070, -.155, z), (w, .042, .050), k=.026, mirror=True)
    b.cone((.05, .06, 1.38), (.30, .04, 1.35), .095, .085, k=.06, mirror=True); b.chain([(0, .05, 1.32, .17), (0, .0, 1.45, .125), (0, -.05, 1.55, .115)], k=.05)
    b.chain([(0, -.01, .80, .19), (0, .04, .60, .285), (0, .14, .40, .335), (0, .34, .29, .295), (0, .64, .235, .240), (0, .96, .185, .190), (0, 1.28, .135, .138), (0, 1.58, .085, .085), (0, 1.82, .070, .038)], k=.06)
    b.ball((.375, .02, 1.335), (.145, .135, .135), rot(0, 20, 0), k=.04, mirror=True); b.cone((.40, .02, 1.31), (.60, .06, 1.12), .100, .078, k=.035, mirror=True); b.ball((.485, -.03, 1.235), (.068, .068, .115), rot(0, -48, 0), k=.025, mirror=True); b.ball((.52, .105, 1.215), (.062, .062, .12), rot(0, -48, 0), k=.025, mirror=True)
    b.cone((.60, .05, 1.12), (.80, -.08, .96), .088, .056, k=.03, mirror=True); b.ball((.675, .005, 1.075), (.10, .078, .070), rot(0, 38, -30), k=.03, mirror=True); b.ball((.825, -.105, .940), (.070, .072, .050), rot(30, 30, 0), k=.025, mirror=True)
    for dx, dz, dy in ((-.055, -.035, -.020), (-.010, -.005, -.035), (.040, .012, -.030)): b.chain([(.825 + dx, -.13, .935 + dz, .034), (.855 + dx * 1.2, -.195 + dy, .925 + dz, .031), (.870 + dx * 1.3, -.225 + dy, .868 + dz, .024)], n=3, k=.012, mirror=True)
    b.chain([(.79, -.12, .925, .032), (.765, -.17, .89, .028), (.765, -.195, .85, .022)], n=3, k=.012, mirror=True)
    out = [b]
    h = Part('head', voxel=.0055, tris=1500, bone='head')
    h.ball((0, -.10, 1.66), (.165, .165, .125), k=.03); h.cone((0, -.18, 1.62), (0, -.335, 1.590), .110, .070, k=.05); h.ball((.085, -.18, 1.60), (.075, .11, .060), k=.03, mirror=True)
    h.chain([(.025, -.300, 1.660, .014), (.085, -.250, 1.700, .026), (.150, -.150, 1.745, .022)], k=.02, mirror=True); h.ball((.088, -.250, 1.655), (.038, .034, .024), rot(0, 12, 30), k=.010, cut=True, mat='black', mirror=True)
    h.ball((.026, -.392, 1.612), (.009, .012, .007), k=.005, cut=True, mat='black', mirror=True); h.ball((0, -.27, 1.532), (.085, .12, .014), k=.008, cut=True, mat='mouth')
    h.chain([(0, -.24, 1.745, .022), (0, -.12, 1.795, .032), (0, .02, 1.79, .030)], k=.03)
    j = Part('jaw', voxel=.0055, tris=360, bone='jaw'); j.chain([(.095, -.13, 1.555, .036), (.075, -.24, 1.535, .032), (.030, -.345, 1.528, .028)], k=.02, mirror=True); j.ball((0, -.26, 1.522), (.070, .10, .024), k=.02); j.ball((0, -.26, 1.553), (.060, .085, .014), k=.006, cut=True, mat='mouth')
    e = Part('eyes', voxel=.0036, tris=130, bone='head'); e.ball((.085, -.232, 1.655), (.034, .032, .023), rot(0, 12, 30), k=.001, mat='eye', mirror=True)
    t = Part('teeth', voxel=.0038, tris=160, bone='head'); t.cone((.074, -.310, 1.552), (.078, -.325, 1.470), .015, .0015, k=.001, mat='claw', mirror=True); t.cone((.036, -.375, 1.552), (.037, -.38, 1.515), .009, .0012, k=.001, mat='claw', mirror=True)
    c = Part('claws', voxel=.0052, tris=360, bone='hand')
    for dx, dz, dy in ((-.055, -.035, -.020), (-.010, -.005, -.035), (.040, .012, -.030)):
        p = np.array([.870 + dx * 1.3, -.228 + dy, .862 + dz]); c.chain([(*p, .024), (*(p + [.006, -.016, -.045]), .018), (*(p + [-.002, .0, -.105]), .003)], n=4, k=.004, mat='claw', mirror=True)
    c.chain([(.765, -.197, .845, .021), (.768, -.215, .805, .016), (.776, -.205, .755, .003)], n=4, k=.004, mat='claw', mirror=True)
    s = Part('spines', voxel=.0066, tris=420); s.bones = ['chest', 'spine', 'hips', 'neck', 'tail1', 'tail2']
    for y, z, k, a in ((.09, 1.56, .8, 40), (.20, 1.42, 1.1, 25), (.24, 1.27, 1.2, 12), (.225, 1.12, 1.1, 8), (.19, .97, 1.0, 5), (.215, .83, 1.0, 18), (.31, .69, .9, 38), (.43, .56, .8, 52)):
        r = np.radians(a); n, u = np.array([0, np.cos(r), np.sin(r)]), np.array([0, -np.sin(r), np.cos(r)]); p = np.array([0, y, z]); s.chain([(*(p - n * .02 + u * .05 * k), .020 * k), (*(p + n * .05 * k + u * .01), .022 * k), (*(p + n * .12 * k - u * .05 * k), .003)], n=4, k=.012, mat='dark')
    g = Part('tailtip', voxel=.0055, tris=140, bone='tail6'); g.chain([(0, 1.79, .072, .042), (0, 1.90, .085, .026), (0, 2.02, .13, .003)], n=5, k=.01, mat='claw')
    return out + [h, j, e, t, c, s, g]


def sheets():
    S = dict(top=None, out='fout', inn='finn', facing=(0, 1, 0))
    R = [[(.12, -.08, 1.72), (.26, -.01, 1.86), (.44, .05, 1.97)], [(.14, -.07, 1.68), (.30, .0, 1.74), (.50, .05, 1.74)], [(.14, -.06, 1.62), (.28, .0, 1.60), (.42, .04, 1.53)]]
    out = [dict(name='earfin', a=R[i], b=R[i + 1], scallop=.26, sag=.02, res=(5, 6), bone='ear1', **S) for i in (0, 1)]
    out.append(dict(name='armfin', a=[(.60, .13, 1.17), (.64, .24, 1.20), (.66, .32, 1.24)], b=[(.76, .02, .98), (.74, .13, .93), (.71, .22, .86)], scallop=.30, sag=.02, res=(6, 5), bone='fore', **S))
    return out


def belly(P, N):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; w = np.interp(z, [.05, .25, .45, .62, .74, .80], [.24, .26, .25, .20, .12, .02]); return ss(w + .012, w - .008, x) * ss(.10, .02, y - np.interp(z, [.05, .4], [.15, .0])) * ss(.80, .76, z)


def displace(part, P, N):
    if part != 'body': return np.zeros(len(P))
    f = ((P[:, 2] + .25 * np.abs(P[:, 0])) / .088) % 1; return belly(P, N) * (.004 + .014 * f ** 1.5)


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'body':
        C = mix(C, col['dark'], .55 * ss(.1, .9, N[:, 1]) * ss(.4, .8, z) + .5 * ss(.2, -.6, N[:, 2]) * ss(.5, .3, z)); C = mix(C, col['light'], .45 * ss(.3, .95, N[:, 2]) + .28 * ss(.4, .9, -N[:, 1]))
        st = ss(.66, .74, noise(np.c_[x * 16 + z * 5, y * 4, z * 7 - x * 9])) * ss(1.12, 1.24, z + .3 * (x > .5) * (x - .3)) * ss(.10, .20, x) * ss(1.44, 1.38, z); C = mix(C, col['mark'], .9 * st)
        f = ((z + .25 * x) / .088) % 1; C = mix(C, mix(np.tile(col['belly'], (len(P), 1)), col['skin'], ss(.45, .15, f)), belly(P, N))
        C = mix(C, col['belly'], .75 * ss(.55, .62, noise(np.c_[y * 0, y * 7.5, y * 0])) * ss(-.15, -.55, N[:, 2]) * ss(.6, .8, y))
        C = mix(C, col['dark'], .55 * ss(.60, .72, noise(P * [9, 9, 9])) * ss(.3, .5, y) * ss(.0, .5, N[:, 2]))
    elif part == 'head': C = mix(C, col['dark'], .55 * ss(1.72, 1.79, z) + .3 * ss(-.1, .05, y)); C = mix(C, col['light'], .4 * ss(1.60, 1.55, z))
    elif part == 'eyes':
        Q = np.c_[x, y, z] - [.085, -.232, 1.655]; a = Q @ [np.cos(np.radians(30)), np.sin(np.radians(30)), 0]; C = mix(C, np.array([232, 96, 10]) / 255, .7 * ss(.008, .024, np.hypot(a, Q[:, 2]))); C = mix(C, col['black'], ss(.0065, .0045, np.abs(a)))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .08))
    if part in ('claws', 'teeth', 'tailtip', 'spines'): return lambda q: (noise(q * [140, 140, 40]) * .0010, np.ones(len(q)), noise(q * 22), np.full(len(q), .32))
    from scipy.spatial import cKDTree
    size = np.full(len(HP), .0125) if part != 'body' else np.interp(HP[:, 2], [.1, .7, .95], [.030, .026, .017])
    sc = Scales(HP, size); tr = cKDTree(HP[::3]); hn = HN[::3]

    def f(q):
        h, cv, tone = sc(q); m = belly(q, hn[tr.query(q, workers=-1)[1]]) if part == 'body' else np.zeros(len(q)); up = ss(.82, 1.0, q[:, 2]) * .5 if part == 'body' else .3
        return h * .55 * (1 - m) * (1 - up) + noise(q * 80) * .0010, (cv * (1 - m) + m) * (1 - up) + up, tone * (1 - m) + .5 * m, np.full(len(q), .38)
    return f


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); d = np.array(PALETTE['dark']) / 255; l = np.array(PALETTE['belly']) / 255
    ray = ss(.12, .0, np.abs(np.sin(u * np.pi * 3))); c = c + (d - c) * np.clip(.65 * ray + .3 * noise(P * 9), 0, 1)[:, None]; c = c + (l - c) * (.35 * ss(.55, .95, v))[:, None]
    return c, lambda q: noise(q * 40) * .002, np.full(len(P), .5)
