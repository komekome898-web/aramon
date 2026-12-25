"""ユキズナ。音もなく飛ぶ白い大梟。探検・凍った高地の大型。壊れる所=冠羽。"""
import numpy as np
from sculpt import Part, rot
from sculpt import smoothstep as ss
from _big import rgb, mix, half, cracks, Plumes

NAME = 'yukizna'
MOTION = 'owl'
CRISP = True
EXTRA = {'glow': .55, 'dim': .58, 'bound': 2.45}
SHADE = (.62, .70, .92)
PALETTE = {
    'snow': (240, 246, 253), 'shade': (170, 192, 226), 'bar': (92, 118, 168), 'deep': (52, 70, 118), 'skin': (226, 236, 250),
    'disc': (252, 252, 255), 'rim': (112, 140, 190), 'ice': (120, 206, 246), 'icel': (220, 248, 255), 'iced': (48, 118, 200),
    'beak': (58, 66, 96), 'claw': (70, 82, 118), 'eye': (255, 196, 54), 'black': (14, 14, 26), 'white': (255, 255, 255),
}
COL = {k: rgb(*v) for k, v in PALETTE.items()}
BONES = {
    'hips':   (None,    (0, .10, .74), (0, .06, .92)), 'spine': ('hips', (0, .06, .92), (0, .02, 1.12)), 'chest': ('spine', (0, .02, 1.12), (0, -.02, 1.38)),
    'neck':   ('chest', (0, -.02, 1.40), (0, -.06, 1.54)), 'head': ('neck', (0, -.06, 1.56), (0, -.40, 1.66)), 'jaw': ('head', (0, -.34, 1.56), (0, -.46, 1.50)),
    'crest1L': ('head', (.13, -.12, 1.90), (.34, .08, 2.25)), 'crest2L': ('head', (.21, -.06, 1.84), (.52, .16, 2.02)),
    'thighL': ('hips', (.17, -.02, .72), (.20, -.10, .50)), 'shinL': ('thighL', (.20, -.10, .50), (.21, -.08, .30)), 'footL': ('shinL', (.21, -.08, .30), (.22, -.22, .20)),
    'tail1': ('hips', (0, .26, .62), (0, .48, .40)), 'tail2': ('tail1', (0, .48, .40), (0, .76, .12)),
    'wingAL': ('chest', (.30, .08, 1.36), (.80, .16, 1.52)), 'wingBL': ('wingAL', (.80, .16, 1.52), (1.26, .12, 1.66)), 'wing1L': ('wingBL', (1.26, .12, 1.66), (2.05, .20, 1.36)),
}
BONE_R = {'hips': .24, 'spine': .26, 'chest': .28, 'neck': .20, 'head': .24, 'jaw': .05, 'crest1': .10, 'crest2': .10, 'thigh': .12, 'shin': .09, 'foot': .10, 'tail1': .16, 'tail2': .16, 'wingA': .20, 'wingB': .20, 'wing1': .22}
TEXEL = {'head': 1.7, 'eyes': 2.6, 'beak': 1.8, 'crown': 1.3, 'flight': .9, 'cover': .9, 'talon': 1.1}
SHOULDER, ELBOW, WRIST = np.array([.28, .08, 1.36]), np.array([.80, .16, 1.52]), np.array([1.26, .12, 1.66])
FL, CV, TL, CR = Plumes(), Plumes(), Plumes(), Plumes()


def parts():
    m = dict(mirror=True)
    for p in (FL, CV, TL, CR): p.f.clear()
    b = Part('body', voxel=.0088, tris=2600); b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'tail1']
    b.ball((0, .06, 1.00), (.35, .32, .44), mat='snow'); b.ball((0, -.02, 1.26), (.38, .33, .30), k=.12, mat='snow'); b.ball((0, -.04, 1.50), (.30, .28, .20), k=.10, mat='snow'); b.ball((0, .24, .68), (.20, .20, .17), rot(-35, 0, 0), k=.10, mat='snow')
    b.chain([(.16, .0, .76, .185), (.20, -.07, .54, .135), (.21, -.08, .32, .070)], n=4, k=.09, mat='snow', **m); g = np.random.default_rng(2)
    for z, r, n in ((1.42, .355, 9), (1.28, .395, 11), (1.13, .395, 11), (.97, .375, 10), (.82, .345, 9), (.69, .30, 8)):      # 胸の羽の段
        for i in range(n):
            a = np.radians(-100 + 200 * (i + .5) / n)
            if np.sin(a) < -.02: continue
            b.ball((np.sin(a) * r * .96, .02 - np.cos(a) * r * .84, z + g.uniform(-.015, .015)), (.075, .030, .100), rot(0, 0, np.degrees(a)) @ rot(16, 0, 0), k=.012, mat='snow', **m)
    h = Part('head', voxel=.0066, tris=2600, bone='head')
    h.ball((0, -.06, 1.70), (.385, .335, .325), mat='snow'); h.ball((0, .06, 1.62), (.33, .27, .27), k=.08, mat='snow')
    for t in np.linspace(-150, 60, 13):      # 顔のまわりの羽の輪
        a = np.radians(t); h.ball((.165 + .195 * np.cos(a), -.300 + .085 * max(np.cos(a), 0), 1.70 - .235 * np.sin(-a) * 1), (.052, .050, .060), k=.022, mat='rim', **m)
    h.ball((.150, -.415, 1.70), (.165, .080, .195), rot(0, 0, 14), k=.03, cut=True, mat='disc', **m); h.cone((0, -.30, 1.86), (0, -.405, 1.68), .045, .030, k=.03, mat='snow')
    h.chain([(.025, -.440, 1.735, .036), (.12, -.432, 1.795, .050), (.27, -.350, 1.90, .044), (.42, -.18, 2.03, .004)], n=4, k=.012, mat='rim', **m)      # まゆの羽
    e = Part('eyes', voxel=.0040, tris=560, bone='head'); e.ball((.150, -.318, 1.700), (.084, .060, .084), rot(0, 0, 14), mat='eye', **m)
    k = Part('beak', voxel=.0042, tris=420, bone='head'); k.chain([(0, -.375, 1.655, .050), (0, -.440, 1.625, .044), (0, -.462, 1.560, .028), (0, -.440, 1.505, .003)], n=5, k=.006, mat='beak')
    j = Part('jaw', voxel=.0042, tris=160, bone='jaw'); j.cone((0, -.36, 1.585), (0, -.425, 1.535), .034, .010, mat='beak')
    c = Part('crown', voxel=.0050, tris=1500); c.bones = ['crest1', 'crest2']      # 氷でできた冠羽
    for (a, t, w) in (((.045, -.16, 1.96), (.13, .04, 2.40), .060), ((.12, -.13, 1.94), (.30, .08, 2.36), .066), ((.19, -.09, 1.90), (.47, .13, 2.24), .062), ((.24, -.05, 1.85), (.58, .17, 2.07), .054)): CR.add(c, a, t, w, (.35, 1, -.4), bend=(.02, -.05, .05), h=.020, n=4, mat='ice', **m)
    f = Part('flight', voxel=.0078, tris=3600); f.bones = ['wingA', 'wingB', 'wing1']; tips = []
    for i in range(9):      # 初列風切(手首から先へ)
        t = i / 8; root = WRIST + np.array([.02 - .10 * t, .02, -.02 - .03 * t]); a = np.radians(12 - 82 * t); L = .98 - .20 * abs(t - .15) - .06 * t; d = np.array([np.cos(a), .10, np.sin(a)]); FL.add(f, root, root + d * L, .092, (-.05, 1, .08), bend=(.0, .05, .05), h=.010, mat='snow', **m)
    for i in range(10):      # 次列風切(腕に沿って)
        t = i / 9; root = (ELBOW + (WRIST - ELBOW) * (1 - t * 2) if t < .5 else SHOULDER + (ELBOW - SHOULDER) * (2 - 2 * t)) + [0, .03, -.03]; a = np.radians(-74 - 8 * t); L = .80 - .16 * t; FL.add(f, root, root + np.array([np.cos(a) * .55, .16, np.sin(a)]) * L, .100, (0, 1, .15), bend=(0, .04, 0), h=.010, mat='snow', **m)
    w = Part('cover', voxel=.0078, tris=3000); w.bones = ['chest', 'wingA', 'wingB', 'wing1']; w.chain([(*SHOULDER, .125), (.55, .11, 1.42, .100), (*ELBOW, .080), (1.05, .13, 1.61, .068), (*WRIST, .056)], n=4, k=.02, mat='snow', **m)
    for row, (ln, off, wd, n) in enumerate(((.44, .0, .082, 12), (.26, -.03, .072, 13))):      # 雨おおい2段。表と裏
        for i in range(n):
            t = i / (n - 1); u = t * 2.15; root = WRIST + (WRIST - ELBOW) * (.25 * (u - 2)) if u > 2 else ELBOW + (WRIST - ELBOW) * (u - 1) if u > 1 else SHOULDER + (ELBOW - SHOULDER) * u; a = np.radians(-88 + 60 * ss(.55, 1.05, t)); d = np.array([np.cos(a), .10, np.sin(a)])
            for sg in (1, -1): CV.add(w, root + [0, .05 * sg, .01], root + [0, .040 * sg, 0] + d * ln * (1 - .15 * (sg < 0)), wd, (0, 1, .1 * sg), h=.010, n=3, mat='snow', **m)
    t = Part('tail', voxel=.0076, tris=1500); t.bones = ['hips', 'tail1', 'tail2']
    for i in range(5): a = np.radians(3 + 11 * i); TL.add(t, (.02 + .03 * i, .28 - .008 * i, .62), (np.sin(a) * .66, .74 - .03 * i, .10 + .05 * i), .105, (0, .62, .78), bend=(0, -.04, -.03), h=.012, mat='snow', **m)
    l = Part('legs', voxel=.0070, tris=700); l.bones = ['shin', 'foot']; l.chain([(.21, -.08, .36, .095), (.215, -.09, .27, .080), (.22, -.12, .215, .070)], n=3, k=.02, mat='snow', **m)
    for dx, dy in ((-.075, -.15), (.0, -.18), (.080, -.14), (.0, .10)): l.cone((.22, -.12, .215), (.22 + dx, -.12 + dy, .195), .055, .040, k=.02, mat='shade', **m)
    n = Part('talon', voxel=.0050, tris=900); n.bones = ['foot']
    for dx, dy in ((-.075, -.15), (.0, -.18), (.080, -.14), (.0, .10)): s = 1 if dy < 0 else -1; n.chain([(.22 + dx, -.11 + dy, .20, .038), (.22 + dx * 1.35, -.12 + dy - .085 * s, .17, .030), (.22 + dx * 1.5, -.12 + dy - .115 * s, .07, .004)], n=4, k=.004, mat='claw', **m)
    return [b, h, e, k, j, c, f, w, t, l, n]


def sheets(): return []


def displace(part, P, N): return np.zeros(len(P))


def plume(F, q, noise, C, bars, tipd=.0, deep='bar'):
    """羽の塗り: 白い軸、横じま、羽の境目の影、先のふちの白"""
    i, t, u = F.at(q); a = np.abs(u); wav = t * bars + .5 * a + .3 * (i % 2); s = ss(.30, .20, np.abs(wav % 1 - .5)) * ss(.06, .16, t)
    C = mix(C, COL[deep], .80 * s * ss(.97, .90, t)); C = mix(C, COL['shade'], .60 * ss(.55, .95, a)); C = mix(C, COL['shade'], .45 * ss(.35, .05, t)); C = mix(C, COL['white'], .9 * ss(.09, .05, a) * ss(1, .8, t))
    return mix(C, COL['white'], .8 * ss(.92, .97, t)), t


def paint(part, P, N, C_, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = half(P); near = lambda k: ss(.30, .10, np.abs(C_ - COL[k]).sum(1)); one = lambda k: np.tile(COL[k], (len(P), 1))
    if part == 'flight': c, t = plume(FL, q, noise, C_, 5.5); return mix(c, COL['deep'], .80 * ss(.62, .85, t) * ss(1.45, 1.7, x))
    if part == 'cover': c, t = plume(CV, q, noise, C_, 2.4); return mix(c, COL['snow'], .75 * ss(.10, .06, np.abs(z - np.interp(x, [.28, .8, 1.26], [1.36, 1.52, 1.66]))))
    if part == 'tail': return plume(TL, q, noise, C_, 4.5)[0]
    if part == 'crown':
        i, t, u = CR.at(q); c = mix(one('icel'), COL['ice'], ss(.05, .45, t)); c = mix(c, COL['iced'], .85 * ss(.55, 1.0, t)); c = mix(c, COL['icel'], .9 * ss(.14, .06, np.abs(u))); return mix(c, COL['white'], .5 * ss(.75, 1., np.abs(u)))
    if part in ('body', 'legs'):
        c = mix(C_, COL['shade'], .55 * ss(.1, -.7, N[:, 2])); c = mix(c, COL['shade'], .35 * ss(.55, .35, noise(q * [26, 26, 9])))
        if part == 'legs': return c
        th = np.arctan2(x, -(y - .02)); r = z * 13.5 + .9 * noise(np.c_[th * 5, z * 3, z * 0]); k = np.floor(r); u = (th * 7 + .5 * (k % 2)) % 1; v = r % 1      # 胸の山形のもよう
        s = ss(.17, .09, np.abs(v - .30 - .9 * np.abs(u - .5) ** 1.3)) * ss(.46, .38, np.abs(u - .5)); return mix(c, COL['bar'], .78 * s * ss(1.52, 1.42, z) * ss(.66, .80, z))
    if part == 'head':
        c = mix(C_, COL['shade'], .30 * ss(.55, .35, noise(q * 24))); d = ss(.35, .15, np.abs(C_ - COL['disc']).sum(1)); r = np.hypot(x - .150, (z - 1.705)); a = np.arctan2(z - 1.705, x - .150)
        s = mix(one('disc'), COL['shade'], .55 * ss(.35, .75, noise(np.c_[a * 9, r * 5, r * 0]))); s = mix(s, COL['deep'], .85 * ss(.120, .088, r)); s = mix(s, COL['rim'], .5 * ss(.02, .0, x)); front = ss(-.20, -.27, y); c = mix(c, s, np.maximum(d, 0) * front)
        rk = near('rim'); c = mix(c, COL['deep'], .65 * rk * ss(.4, .6, noise(np.c_[a * 7, r * 3, r * 0]))); spot = ss(.68, .74, noise(q * [30, 30, 30])) * ss(-.10, .0, y - .4 * (z - 1.8)); return mix(c, COL['bar'], .75 * spot)
    if part == 'eyes':
        u, v = x - .150 - .012, z - 1.705; r = np.hypot(u, v); c = mix(C_, rgb(255, 236, 140), ss(.0, -.05, v)); c = mix(c, rgb(214, 110, 20), ss(.066, .078, r)); c = mix(c, COL['black'], ss(.030, .026, r)); c = mix(c, COL['black'], ss(.080, .086, r)); c = mix(c, COL['black'], ss(.026, .036, v - .50 * (x - .15))); return mix(c, COL['white'], ss(.016, .012, np.hypot(u + .024, v - .026)))
    if part in ('beak', 'jaw', 'talon'): return mix(C_, COL['shade'], .6 * ss(.4, .9, N[:, 2]) * (part != 'talon') + .45 * ss(.2, .8, N[:, 2]) * (part == 'talon'))
    return C_


def detail(part, HP, HN, Scales, noise):
    r = .15 if part in ('eyes', 'crown') else .3 if part in ('beak', 'jaw', 'talon') else .8
    F = {'flight': FL, 'cover': CV, 'tail': TL}.get(part)

    def f(q):
        n = len(q); w = half(q); h = np.zeros(n)
        if F: i, t, u = F.at(w); h = .0022 * np.abs(((t * 34 + np.abs(u) * 5) % 1) - .5) + .004 * ss(.10, .03, np.abs(u))
        elif part in ('body', 'head', 'legs'): h = .003 * noise(w * [44, 44, 12])
        return h, np.ones(n), np.full(n, .5), np.full(n, r)
    return f
