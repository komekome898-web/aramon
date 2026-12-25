"""シダラ。蔦をまとう大蟷螂。探検・密林の遺跡の大型。壊れる所=右の鎌。"""
import numpy as np
from sculpt import Blade, Part, rot, spline
from sculpt import smoothstep as ss
from _big import rgb, mix, half, cracks, vine

NAME = 'shidara'
MOTION = 'mantis'
CRISP = True
EXTRA = {'glow': .50, 'dim': .60, 'bound': 2.3}
SHADE = (.56, .62, .66)
PALETTE = {
    'green': (62, 112, 52), 'dark': (20, 50, 40), 'light': (150, 184, 84), 'belly': (204, 188, 118), 'stripe': (22, 56, 44),
    'blade': (238, 232, 196), 'bladed': (164, 122, 74), 'edge': (255, 252, 226), 'vine': (92, 74, 46), 'vined': (50, 40, 32), 'leaf': (58, 112, 46), 'leafl': (142, 176, 72), 'leafd': (26, 72, 44),
    'petal': (232, 74, 152), 'petall': (255, 184, 218), 'pollen': (255, 214, 84), 'eye': (255, 92, 60), 'eyed': (120, 16, 40), 'black': (20, 18, 22), 'white': (255, 255, 255),
}
COL = {k: rgb(*v) for k, v in PALETTE.items()}
BONES = {
    'hips':   (None,    (0, .30, .98), (0, .12, 1.02)), 'spine': ('hips', (0, .12, 1.02), (0, -.06, 1.10)), 'chest': ('spine', (0, -.06, 1.10), (0, -.34, 1.62)),
    'neck':   ('chest', (0, -.34, 1.64), (0, -.42, 1.74)), 'head': ('neck', (0, -.42, 1.76), (0, -.58, 1.86)), 'jaw': ('head', (0, -.54, 1.70), (0, -.62, 1.58)),
    'ear1L': ('head', (.05, -.52, 1.96), (.18, -.66, 2.22)), 'ear2L': ('ear1L', (.18, -.66, 2.22), (.42, -.50, 2.46)),
    'armL':   ('chest', (.13, -.34, 1.48), (.34, -.46, 1.16)), 'foreL': ('armL', (.34, -.46, 1.16), (.50, -.86, 1.72)), 'handL': ('foreL', (.50, -.86, 1.72), (.46, -1.24, 1.02)),
    'fthighL': ('spine', (.15, -.02, 1.02), (.62, -.24, 1.26)), 'fshinL': ('fthighL', (.62, -.24, 1.26), (.92, -.50, .14)), 'ffootL': ('fshinL', (.92, -.50, .14), (.98, -.66, .03)),
    'thighL': ('hips', (.15, .22, .98), (.66, .56, 1.34)), 'shinL': ('thighL', (.66, .56, 1.34), (.98, 1.02, .14)), 'footL': ('shinL', (.98, 1.02, .14), (1.06, .92, .03)),
    'tail1': ('hips', (0, .42, .98), (0, .86, 1.06)), 'tail2': ('tail1', (0, .86, 1.06), (0, 1.34, 1.26)),
    'wingAL': ('hips', (.10, .18, 1.16), (.20, .74, 1.30)), 'wingBL': ('wingAL', (.20, .74, 1.30), (.24, 1.50, 1.42)),
}
BONE_R = {'hips': .17, 'spine': .16, 'chest': .18, 'neck': .09, 'head': .18, 'jaw': .05, 'ear1': .04, 'ear2': .04, 'arm': .09, 'fore': .10, 'hand': .10, 'fthigh': .08, 'fshin': .07, 'ffoot': .06, 'thigh': .08, 'shin': .07, 'foot': .06, 'tail1': .22, 'tail2': .24, 'wingA': .16, 'wingB': .22}
TEXEL = {'head': 1.7, 'eyes': 2.2, 'blade': 1.25, 'wing': 1.0, 'legs': .85, 'vine': .8, 'flower': 1.2}


def parts():
    m = dict(mirror=True)
    b = Part('body', voxel=.0078, tris=2800); b.bones = ['hips', 'spine', 'chest', 'neck', 'tail1', 'tail2']
    b.chain([(0, .34, 1.00, .150), (0, .10, 1.01, .165), (0, -.08, 1.10, .150), (0, -.20, 1.32, .122), (0, -.32, 1.54, .118), (0, -.40, 1.70, .070)], n=5, k=.03, mat='green'); b.ball((0, -.28, 1.50), (.180, .105, .235), rot(28, 0, 0), k=.05, mat='green')
    for j in range(5): b.cone((.10, -.12 - .055 * j, 1.20 + .10 * j), (.215, -.10 - .055 * j, 1.235 + .10 * j), .040, .006, k=.012, mat='light', **m)      # 胸のとげ
    for i, (y, z, r) in enumerate(((.50, .99, .190), (.70, 1.01, .232), (.91, 1.05, .250), (1.12, 1.12, .232), (1.30, 1.21, .180), (1.44, 1.30, .110))): b.ball((0, y, z), (r, .150, r * .90), rot(-8 - 5 * i, 0, 0), k=.014, mat='green')      # 腹の節
    b.cone((.05, 1.48, 1.33), (.10, 1.66, 1.44), .034, .005, k=.01, mat='light', **m)
    h = Part('head', voxel=.0056, tris=2000, bone='head')      # 逆三角の頭
    h.ball((0, -.50, 1.90), (.200, .100, .105), rot(-14, 0, 0), mat='green'); h.cone((0, -.52, 1.86), (0, -.60, 1.66), .130, .055, k=.06, mat='green'); h.ball((.165, -.50, 1.93), (.085, .085, .100), rot(0, 26, 0), k=.03, mat='green', **m); h.cone((0, -.50, 1.96), (0, -.52, 2.14), .058, .006, k=.03, mat='light'); h.cone((.085, -.48, 1.98), (.135, -.42, 2.10), .036, .005, k=.02, mat='light', **m)
    j = Part('jaw', voxel=.0048, tris=360, bone='jaw'); j.chain([(.040, -.595, 1.655, .030), (.062, -.640, 1.605, .026), (.018, -.665, 1.555, .004)], n=4, k=.006, mat='blade', **m)
    e = Part('eyes', voxel=.0044, tris=700, bone='head'); e.ball((.215, -.535, 1.935), (.078, .082, .112), rot(-10, 28, 0), mat='eye', **m)
    f = Part('feeler', voxel=.0046, tris=600); f.bones = ['ear1', 'ear2']; f.chain([(.05, -.57, 1.96, .015), (.13, -.66, 2.14, .012), (.24, -.64, 2.32, .010), (.44, -.48, 2.47, .003)], n=5, k=.004, mat='vined', **m)
    a = Part('arm', voxel=.0068, tris=2200); a.bones = ['chest', 'arm', 'fore']
    a.chain([(.10, -.32, 1.50, .078), (.24, -.42, 1.30, .072), (.34, -.46, 1.15, .062)], n=4, k=.02, mat='green', **m); a.chain([(.34, -.46, 1.15, .070), (.41, -.60, 1.36, .112), (.47, -.76, 1.58, .092), (.50, -.87, 1.73, .062)], n=5, k=.02, mat='green', **m)
    k = Part('spine', voxel=.0052, tris=900); k.bones = ['fore']
    for i in range(5): t = i / 4; p = np.array([.365 + .10 * t, -.60 - .23 * t, 1.26 + .32 * t]); k.cone(p, p + [.0, -.125 + .02 * i, -.075], .026, .003, k=.004, mat='blade', **m)
    c = Part('blade', voxel=.0056, tris=2400); c.bones = ['hand']      # 鎌。峰は厚く、内側の刃へうすくなる
    path = spline([(.50, -.86, 1.75), (.505, -1.08, 1.80), (.50, -1.30, 1.64), (.48, -1.42, 1.36), (.46, -1.42, 1.04), (.45, -1.32, .78)], 6); L = len(path) - 1
    for i in range(L):
        t = i / L; w = lambda t: .062 + .085 * np.sin(np.pi * min(t * 1.15 + .06, 1)) - .058 * ss(.7, 1, t); o = lambda t, p: p + np.array([0, .55, -.45]) * w(t) * .6; c.add(Blade(o(t, path[i]), o((i + 1) / L, path[i + 1]), w(t), max(w((i + 1) / L), .006), .024 * (1 - .6 * t), .024 * (1 - .6 * (i + 1) / L), (1, 0, 0)), k=.006, mat='blade', **m)
    c.ball((.50, -.87, 1.745), (.075, .080, .078), k=.02, mat='green', **m)
    for i in range(6): t = .18 + .09 * i; p = path[int(t * L)]; d = np.array([0, .60, -.30]); c.cone(p + d * .10, p + d * (.31 - .02 * abs(i - 2)), .028, .003, k=.006, mat='blade', **m)
    g = Part('legs', voxel=.0066, tris=2600); g.bones = ['hips', 'spine', 'thigh', 'shin', 'foot', 'fthigh', 'fshin', 'ffoot']
    for hp, kn, an, to in (((.13, -.02, 1.02), (.62, -.24, 1.26), (.92, -.50, .14), (.98, -.68, .025)), ((.13, .22, .99), (.66, .56, 1.34), (.98, 1.02, .14), (1.06, .88, .025))):
        hp, kn, an, to = map(np.array, (hp, kn, an, to)); g.chain([(*hp, .070), (*(hp * .55 + kn * .45 + [0, 0, .02]), .064), (*kn, .044)], n=4, k=.01, mat='green', **m); g.chain([(*kn, .048), (*(kn * .7 + an * .3 + [.03, 0, .02]), .040), (*an, .026)], n=4, k=.01, mat='green', **m); g.chain([(*an, .028), (*(an * .4 + to * .6 + [0, 0, .01]), .022), (*to, .010)], n=2, k=.006, mat='dark', **m)
        for t in (.12, .30, .48, .66): p = kn * (1 - t) + an * t; g.cone(p, p + [.085, (an - kn)[1] * .10, -.03], .020, .003, k=.004, mat='light', **m)
    w = Part('wing', voxel=.0070, tris=2200); w.bones = ['wingA', 'wingB']      # 葉のような前ばね。背で合わさる
    ws = spline([(.095, .16, 1.17, .050), (.150, .46, 1.265, .150), (.175, .86, 1.345, .205), (.160, 1.26, 1.435, .165), (.110, 1.66, 1.555, .010)], 5)
    for p, q in zip(ws[:-1], ws[1:]): w.add(Blade(p[:3], q[:3], p[3], q[3], .014, .012, (.55, -.12, .82)), k=.006, mat='leaf', **m)
    v = Part('vine', voxel=.0062, tris=4200); v.bones = ['chest', 'spine', 'hips', 'tail1', 'arm', 'fore', 'thigh', 'fthigh']
    s = [(.0 + .20 * np.sin(t * 5.2), -.10 - .26 * t - .165 * np.cos(t * 5.2), 1.12 + .50 * t + .03 * np.cos(t * 5.2)) for t in np.linspace(0, 1, 9)]
    left = [p for p in s if p[0] >= -.02]; r = np.random.default_rng(5)
    vine(v, [(.0, -.255, 1.22), (.13, -.265, 1.26), (.185, -.16, 1.32), (.10, -.07, 1.40), (0, -.05, 1.44)], .024, [(.30, (.6, -.7, .2), .20), (.62, (1, .3, .2), .22)], **m); vine(v, [(0, -.37, 1.36), (.12, -.375, 1.42), (.20, -.27, 1.50), (.12, -.17, 1.57)], .022, [(.35, (.7, -.8, -.2), .18), (.70, (1, .2, .5), .20)], **m)
    vine(v, [(.0, .40, .83), (.17, .44, .92), (.21, .52, 1.06), (.12, .60, 1.20)], .024, [(.35, (1, -.2, -.4), .22), (.7, (1, .3, .3), .20)], **m); vine(v, [(.0, .84, .80), (.20, .84, .88), (.265, .92, 1.06), (.16, 1.02, 1.24)], .022, [(.3, (1, -.3, -.6), .22), (.6, (1, .5, .1), .22)], **m)
    vine(v, [(.33, -.52, 1.22), (.44, -.50, 1.30), (.50, -.62, 1.42), (.40, -.74, 1.50), (.40, -.70, 1.60)], .017, [(.35, (1, .5, .1), .17), (.7, (-.5, .6, .5), .15)], **m)
    for a0, d in (((.20, .16, .93), -1), ((.26, -.06, 1.00), -1), ((.22, .70, .90), -1), ((.12, 1.12, .92), -1)):      # 垂れ下がるつる
        a0 = np.array(a0); vine(v, [a0, a0 + [.05, .02, -.16], a0 + [.02, -.02, -.34], a0 + [.05, .03, -.48]], .012, [(t, (r.uniform(-1, 1), r.uniform(-1, 1), -.6), .13) for t in (.3, .55, .8, .98)], n=4, **m)
    o = Part('flower', voxel=.0056, tris=2400); o.bones = ['chest', 'hips', 'tail1']      # 胞子を吹く花
    for c0, n0, R0 in (((.205, -.24, 1.62), (.75, -.25, .60), .150), ((.255, .60, 1.10), (.85, -.1, .5), .165), ((.20, 1.10, 1.24), (.7, .3, .7), .125)):
        n0 = np.array(n0) / np.linalg.norm(n0); s0 = np.cross(n0, [0, 0, 1]); s0 /= np.linalg.norm(s0); t0 = np.cross(n0, s0)
        for i in range(6): a1 = i * np.pi / 3; d = s0 * np.cos(a1) + t0 * np.sin(a1); p = np.array(c0) + n0 * .02; q1 = p + d * R0 * .6 + n0 * .045; q2 = p + d * R0 + n0 * (.02 if i % 2 else .06); o.add(Blade(p, q1, .022, R0 * .34, .010, .009, n0), k=.004, mat='petal', **m); o.add(Blade(q1, q2, R0 * .34, .012, .009, .006, n0), k=.004, mat='petal', **m)
        o.ball(np.array(c0) + n0 * .045, (.034,) * 3, k=.01, mat='pollen', **m)
    return [b, h, j, e, f, a, k, c, g, w, v, o]


def sheets(): return []


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C_, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = half(P); near = lambda k: ss(.30, .10, np.abs(C_ - COL[k]).sum(1)); one = lambda k: np.tile(COL[k], (len(P), 1))
    def skin(c):
        c = mix(c, COL['dark'], .60 * ss(.15, -.7, N[:, 2])); c = mix(c, COL['light'], .45 * ss(.45, .95, N[:, 2])); return mix(c, COL['dark'], .30 * ss(.55, .30, noise(q * 15)))
    if part == 'body':
        c = skin(C_); ab = ss(.38, .46, y); under = ss(.1, -.55, N[:, 2]); c = mix(c, COL['belly'], .75 * ab * under); st = np.abs(((y * 4.8 - 1.0 * (z - 1.05)) % 1) - .5); c = mix(c, COL['stripe'], .80 * ab * ss(.16, .06, st)); fr = ss(-.1, -.5, N[:, 1]) * (1 - ab); c = mix(c, COL['belly'], .65 * fr * ss(.09, .05, x)); return mix(c, COL['stripe'], .7 * fr * ss(.02, .01, np.abs((z * 9) % 1 * .11 - .055)) * ss(.09, .06, x))
    if part == 'head':
        c = skin(C_); c = mix(c, COL['belly'], .75 * ss(.055, .03, x) * ss(-.52, -.56, y) * ss(1.90, 1.82, z)); c = mix(c, COL['stripe'], .85 * ss(.020, .010, np.abs(x - .085 - .35 * (z - 1.80))) * ss(-.50, -.54, y)); return mix(c, COL['stripe'], .8 * ss(1.70, 1.66, z))
    if part == 'eyes':
        r = np.abs(((z * 34 + x * 10) % 1) - .5); c = mix(C_, COL['eyed'], ss(.0, -.09, z - 1.93)); c = mix(c, COL['eyed'], .35 * ss(.3, .1, r)); return mix(c, rgb(255, 214, 120), .85 * ss(.5, .95, N[:, 2]))
    if part == 'blade':
        g = near('green'); d = y * .55 - z * .45; c = mix(C_, COL['bladed'], .75 * ss(1.35, 1.72, z) + .30 * ss(.55, .3, noise(q * [30, 14, 14]))); c = mix(c, COL['edge'], .8 * ss(.2, .7, N[:, 1] * .6 - N[:, 2] * .4)); c = mix(c, COL['petal'], .55 * ss(.03, .012, np.abs(noise(q * [4, 9, 9]) - .5)) * ss(1.7, 1.4, z)); c = mix(c, COL['stripe'], .85 * ss(.95, .80, z)); return mix(c, skin(one('green')), g)
    if part == 'spine': return mix(C_, COL['bladed'], .5 * ss(.6, .3, noise(q * 20)))
    if part in ('arm', 'legs'):
        c = skin(C_); u = z * 3.1 + y * 1.6 if part == 'legs' else z * 5.2 - y * 2; c = mix(c, COL['stripe'], .78 * ss(.14, .07, np.abs(u % 1 - .5)) * (1 - near('light')))
        return mix(c, COL['petal'], .75 * ss(.085, .05, np.hypot(y + .62, z - 1.40)) * ss(.0, -.4, N[:, 0] * np.sign(P[:, 0]))) if part == 'arm' else c
    if part == 'wing':
        u = np.interp(y, ws_y := [.16, .46, .86, 1.26, 1.66], [.095, .150, .175, .160, .110]); s = x - u; c = mix(C_, COL['leafl'], .55 * ss(.55, .75, noise(q * 5))); rib = np.abs(((y - 1.1 * np.abs(s)) * 7.5) % 1 - .5); c = mix(c, COL['leafl'], .75 * ss(.10, .04, rib)); c = mix(c, COL['leafl'], ss(.016, .008, np.abs(s))); c = mix(c, COL['leafd'], .65 * ss(.10, .18, np.abs(s))); r = np.hypot(s, y - 1.08); c = mix(c, COL['petal'], .9 * ss(.085, .070, r)); c = mix(c, COL['pollen'], ss(.052, .044, r)); return mix(c, COL['black'], ss(.028, .022, r))
    if part == 'vine':
        l = near('leaf'); c = mix(C_, COL['vined'], .6 * ss(.55, .35, noise(q * [40, 40, 14]))); lf = mix(one('leaf'), COL['leafl'], .8 * ss(.45, .72, noise(q * 9))); lf = mix(lf, COL['leafd'], .6 * ss(.2, -.5, N[:, 2])); return mix(c, lf, l)
    if part == 'flower': p = near('pollen'); c = mix(C_, COL['petall'], .75 * ss(.4, .65, noise(q * 12))); return mix(c, COL['pollen'], p)
    if part == 'feeler': return mix(C_, COL['light'], .8 * ss(.15, .3, np.abs((z * 11) % 1 - .5)))
    return C_


def detail(part, HP, HN, Scales, noise):
    r = {'eyes': .10, 'blade': .22, 'spine': .3, 'vine': .7, 'flower': .6}.get(part, .42)

    def f(q):
        n = len(q); w = half(q); return .0022 * noise(w * 24), np.ones(n), np.full(n, .5), np.full(n, r)
    return f
