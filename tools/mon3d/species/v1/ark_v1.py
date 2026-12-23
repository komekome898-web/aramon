"""アーク(属性 ark)。木彫りの体に葉の翼。頭の上に若葉の輪が浮かぶ。"""
import numpy as np
from sculpt import Part, rot, feather, smoothstep as ss

NAME = 'ark'
MOTION = 'chubby_wing'
PALETTE = {'skin': (216, 156, 84), 'brown': (150, 98, 60), 'dark': (58, 48, 42), 'cream': (250, 240, 216), 'muzzle': (226, 168, 90), 'glow': (255, 255, 240), 'nose': (34, 26, 24),
           'leaf': (112, 184, 58), 'leafd': (52, 116, 40), 'leafl': (180, 222, 96), 'red': (238, 60, 54), 'white': (255, 248, 232), 'gold': (252, 196, 60)}
SHADE = (.50, .35, .26)
BONES = {
    'hips':  (None, (0, .02, .34), (0, .02, .50)), 'spine': ('hips', (0, .02, .50), (0, .02, .70)), 'chest': ('spine', (0, .02, .70), (0, .02, .90)), 'neck': ('chest', (0, .02, .92), (0, .0, .98)),
    'head':  ('neck', (0, .0, 1.00), (0, -.02, 1.46)), 'crest1': ('head', (0, .0, 1.56), (0, .0, 1.90)), 'crest2': ('crest1', (0, .0, 1.74), (0, .0, 1.94)),
    'thighL': ('hips', (.19, .02, .36), (.205, -.04, .22)), 'shinL': ('thighL', (.205, -.04, .22), (.21, .03, .09)), 'footL': ('shinL', (.21, .03, .09), (.215, -.14, .05)),
    'clavL': ('chest', (.20, .0, .86), (.32, .0, .85)), 'armL': ('clavL', (.34, .0, .84), (.52, -.02, .68)), 'foreL': ('armL', (.52, -.02, .68), (.60, -.06, .56)), 'handL': ('foreL', (.60, -.06, .56), (.64, -.08, .48)),
    'wingAL': ('chest', (.13, .33, .78), (.52, .44, 1.02)), 'wingBL': ('wingAL', (.52, .44, 1.02), (.95, .46, .78)), 'wing1L': ('wingBL', (.95, .46, .78), (1.22, .44, .30)),
}
BONE_R = {'hips': .3, 'spine': .34, 'chest': .32, 'neck': .25, 'head': .36, 'crest1': .1, 'crest2': .1, 'thigh': .15, 'shin': .12, 'foot': .1, 'clav': .15, 'arm': .13, 'fore': .12, 'hand': .1, 'wingA': .3, 'wingB': .3, 'wing1': .3}
TEXEL = {'head': 1.3, 'eyes': 1.6, 'flower': 1.2, 'halo': .8, 'wing': 1.0, 'sprout': 1.0}


def parts():
    b = Part('body', voxel=.0095, tris=2900); b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']
    b.ball((0, .02, .52), (.43, .37, .36), k=.05); b.ball((0, .02, .76), (.35, .30, .26), k=.12); b.ball((0, -.03, .50), (.36, .355, .30), k=.06)
    b.cone((.195, .01, .34), (.21, .01, .11), .165, .135, k=.06, mat='brown', mirror=True); b.ball((.215, -.045, .075), (.140, .175, .075), k=.04, mat='brown', mirror=True)
    for x, y in ((.14, -.185), (.215, -.208), (.29, -.178)): b.ball((x, y, .055), (.044, .048, .048), k=.02, mat='brown', mirror=True)
    b.chain([(.27, .0, .84, .12), (.42, -.01, .77, .125), (.55, -.04, .63, .145), (.61, -.07, .53, .130)], k=.05, mat='brown', mirror=True)
    for x, y in ((.55, -.14), (.62, -.155), (.685, -.12)): b.ball((x, y, .455), (.044, .046, .050), k=.022, mat='brown', mirror=True)
    b.ball((0, .36, .30), (.13, .14, .12), k=.05, mat='brown')
    h = Part('head', voxel=.0085, tris=2000, bone='head')
    h.ball((0, .0, 1.27), (.465, .385, .345), k=.05); h.box((0, .0, 1.26), (.40, .33, .27), round=.18, k=.06)
    h.ball((.345, .02, 1.545), (.105, .085, .095), k=.04, mirror=True); h.ball((.345, -.045, 1.55), (.060, .040, .055), k=.02, cut=True, mat='brown', mirror=True)
    h.ball((0, -.355, 1.215), (.165, .095, .125), k=.03, mat='muzzle'); h.ball((0, -.445, 1.258), (.050, .034, .034), k=.008, mat='nose')
    h.chain([(.075, -.415, 1.165, .008), (.035, -.445, 1.150, .009), (0, -.450, 1.175, .008)], k=.006, cut=True, mat='nose', mirror=True)
    for z, d in ((1.13, .11), (1.19, .13), (1.07, .09)): h.cone((.40, -.05, z), (.44 + d * .7, -.02, z - .02), .045, .006, k=.02, mat='brown', mirror=True)
    e = Part('eyes', voxel=.0050, tris=200, bone='head'); e.ball((.205, -.350, 1.300), (.052, .032, .070), rot(-4, 0, 22), k=.001, mat='glow', mirror=True)
    o = Part('halo', voxel=.0062, tris=520, bone='crest1')
    for i in range(16):
        a, c = np.pi * i / 16 - np.pi / 2, np.pi * (i + 1) / 16 - np.pi / 2; o.cone((.17 * np.cos(a), .17 * np.sin(a), 1.735), (.17 * np.cos(c), .17 * np.sin(c), 1.735), .030, .030, k=.01, mat='leafl', mirror=True)
    p = Part('sprout', voxel=.0055, tris=160, bone='crest2'); p.chain([(0, .0, 1.735, .014), (0, .0, 1.80, .016), (.0, .0, 1.86, .012)], k=.01, mat='leafd'); p.box((0, 0, 1.735), (.17, .010, .010), round=.008, k=.01, mat='leafl')
    f = Part('flower', voxel=.0050, tris=160, bone='head', only=True); f.ball((.31, -.345, 1.545), (.036, .036, .036), k=.004, mat='gold')
    return [b, h, e, o, p, f]


def sheets():
    out = []; c, nr = np.array([.31, -.335, 1.545]), np.array([.35, -.80, .45])
    for i in range(5):            # 頭の片側だけの花
        a = np.radians(72 * i + 18); t = np.cross(nr, [0, 0, 1.]); t /= np.linalg.norm(t); w = np.cross(t, nr); w /= np.linalg.norm(w); d = t * np.cos(a) + w * np.sin(a)
        out.append(dict(name='petal', only=True, sag=.02, res=(4, 5), out='white', inn='red', facing=tuple(nr), bone='head', **feather(c + d * .01, d, np.cross(d, nr), .185, .075, tip=.5)))
    d = np.array([.62, -.05, .72]); out.append(dict(name='sprout', sag=.03, res=(4, 6), out='leaf', inn='leafl', facing=(0, 1, .3), bone='crest2', **feather((.005, 0, 1.845), d, np.cross(d, [0, 1, 0]), .30, .085, tip=.55)))
    top = [(.10, .32, .84), (.34, .42, 1.02), (.62, .46, 1.04), (.95, .47, .82), (1.18, .46, .48), (1.24, .44, .20)]      # 葉の翼: 上の縁と下の縁
    low = [(.10, .30, .66), (.28, .37, .56), (.52, .42, .42), (.80, .44, .30), (1.04, .44, .20), (1.23, .44, .18)]
    out.append(dict(name='wing', a=top, b=low, top=None, scallop=0, sag=.07, res=(8, 13), out='leaf', inn='leafl', facing=(0, 1, 0), bones=['wingA', 'wingB', 'wing1']))
    return out


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('body', 'head'):
        C = mix(C, col['brown'], .45 * ss(.45, .8, noise(P * [5, 5, 22])) + .4 * ss(.0, .8, N[:, 1]))
    if part == 'body':
        r = np.sqrt((x / .285) ** 2 + ((z - .50) / .27) ** 2); fr = ss(-.18, -.24, y); C = mix(C, col['cream'], ss(1.02, .96, r) * fr)
        em = ss(.31, .29, np.sqrt(x) + np.sqrt(np.abs(z - .60)))      # 四つ角の星
        lx, lz = x - .125, z - .455; u, w = lx * .92 + lz * .38, -lx * .38 + lz * .92; lf = ss(1.0, .9, np.abs(u / .095) ** 1.6 + np.abs(w / .040) ** 1.4)
        C = mix(C, col['dark'], np.maximum(em, lf * (1 - .8 * ss(.005, .003, np.abs(w)))) * fr)
        C = mix(C, col['dark'], .6 * ss(.09, .02, z))
    elif part == 'head':
        C = mix(C, col['brown'], .5 * ss(1.0, .94, z) * 0 + .35 * ss(1.4, 1.55, z)); mz = (np.sqrt((x / .17) ** 2 + ((z - 1.215) / .13) ** 2) < 1.0)
        m = ss(1.04, .96, np.sqrt((x / .385) ** 2 + ((z - 1.245) / .205) ** 2)) * ss(-.12, -.18, y) * ~mz * (C[:, 0] > .3); C = mix(C, col['dark'], m)
    elif part == 'halo': C = mix(C, col['white'], .6 * ss(.17, .15, np.hypot(x, y)))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .2))

    def f(q):          # 木目: 横に流れる年輪。ところどころ節で曲がる
        w = q[:, 2] + .035 * noise(q * 3.2) + .012 * noise(q * 9); ring = np.abs(np.sin(w * 95)); g = noise(q * [24, 24, 130])
        return ring * .0026 + g * .0030, .62 + .38 * ss(.0, .35, ring), .6 * g + .4 * ring, np.full(len(q), .68)
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2; c = np.tile(base, (len(P), 1))
    if name == 'petal': return mix(np.tile(col['white'], (len(P), 1)), col['red'], ss(.45, .75, np.maximum(m, v)) + .3 * (side == 'in')) * (1 - .5 * ss(.12, .0, v)[:, None] * [0, .3, .9]), lambda q: noise(q * 40) * .001, np.full(len(P), .5)
    vein = np.abs(np.sin((v * 7 - m * 1.6) * np.pi)); fine = np.abs(np.sin(v * 60 + noise(P * 14) * 3)) * np.abs(np.sin(m * 14))
    c = mix(c, col['leafd'], .55 * ss(.55, 1, m) + .25 * noise(P * 6)); c = mix(c, col['leafl'], .8 * ss(.09, .02, m) + .55 * ss(.13, .02, vein) + .25 * ss(.7, 1., v)); c = mix(c, col['leafd'], .18 * fine)
    return c, lambda q: noise(q * 24) * .0055, np.full(len(P), .5)
