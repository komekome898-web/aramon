"""ヒノトリ(属性 phoenix)。羽の1枚ずつが燃える火の鳥。地面に降りず、羽ばたいて浮く。"""
import numpy as np
from sculpt import Part, rot, tuft, feather, smoothstep as ss

NAME = 'phoenix'
MOTION = 'bird'
EXTRA = {'glow': .42, 'bound': 2.15}     # 自分から光る強さ / 翼の先まで入る球の半径
PALETTE = {
    'skin': (244, 84, 16), 'deep': (196, 30, 8), 'gold': (255, 186, 40), 'pale': (255, 238, 140), 'beak': (255, 206, 72), 'beakd': (214, 126, 24),
    'leg': (150, 86, 44), 'claw': (58, 34, 30), 'eye': (232, 248, 120), 'black': (30, 10, 8), 'mouth': (120, 20, 20),
    'fo': (240, 70, 12), 'fi': (255, 170, 44),
}
SHADE = (.72, .34, .22)

BONES = {
    'hips':   (None,    (0, .06, .72), (0, .02, .84)),
    'spine':  ('hips',  (0, .02, .84), (0, -.01, .96)),
    'chest':  ('spine', (0, -.01, .96), (0, -.03, 1.10)),
    'neck':   ('chest', (0, -.03, 1.12), (0, -.08, 1.26)),
    'head':   ('neck',  (0, -.09, 1.29), (0, -.32, 1.32)),
    'jaw':    ('head',  (0, -.21, 1.285), (0, -.34, 1.25)),
    'tail1':  ('hips',  (0, .20, .66), (0, .34, .48)),
    'tail2':  ('tail1', (0, .34, .48), (0, .46, .26)),
    'tail3':  ('tail2', (0, .46, .26), (0, .56, .02)),
    'thighL': ('hips',  (.115, .0, .66), (.125, -.03, .54)),
    'shinL':  ('thighL', (.125, -.03, .54), (.13, .02, .38)),
    'footL':  ('shinL', (.13, .02, .38), (.135, -.10, .33)),
    'wingAL': ('chest', (.17, .06, 1.08), (.50, .12, 1.26)),
    'wingBL': ('wingAL', (.50, .12, 1.26), (.86, .10, 1.60)),
    'wing1L': ('wingBL', (.86, .10, 1.60), (1.20, .08, 1.94)),
}
BONE_R = {'hips': .18, 'spine': .18, 'chest': .18, 'neck': .12, 'head': .14, 'jaw': .04, 'tail1': .10, 'tail2': .10, 'tail3': .10, 'thigh': .08, 'shin': .05, 'foot': .05, 'wingA': .10, 'wingB': .10, 'wing1': .10}
TEXEL = {'head': 1.7, 'eyes': 2.4, 'beak': 1.4, 'jaw': 1.4, 'legs': .9, 'claws': .7}


def parts():
    b = Part('body', voxel=.0075, tris=1900)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'tail1']
    b.ball((0, .0, 1.02), (.225, .205, .215), k=.05); b.ball((0, .05, .80), (.185, .185, .215), k=.09)
    b.chain([(0, -.02, 1.12, .165), (0, -.06, 1.22, .128), (0, -.09, 1.30, .118)], k=.06)
    b.chain([(0, .14, .74, .12), (0, .26, .60, .085), (0, .36, .47, .035)], k=.06)
    b.cone((.10, .01, .72), (.122, -.02, .56), .098, .050, k=.04, mirror=True)
    for x, y, z, d, ln in ((.0, -.205, 1.06, (0, -.5, -1), .15), (.08, -.19, 1.05, (.4, -.5, -1), .14), (.15, -.14, 1.04, (.7, -.4, -1), .14), (.04, -.20, .95, (.1, -.45, -1), .15), (.12, -.165, .93, (.5, -.4, -1), .14),
                           (.0, -.165, .84, (0, -.35, -1), .15), (.08, -.15, .82, (.3, -.3, -1), .14), (.155, -.09, .80, (.6, -.2, -1), .13), (.12, -.02, .60, (.3, -.3, -1), .12), (.17, .03, .64, (.6, .2, -1), .12), (.09, .09, .60, (.2, .6, -1), .12)):
        tuft(b, (x, y, z), d, ln, .050, bend=(0, .15, 0), k=.014, mirror=x > 0)
    out = [b]
    h = Part('head', voxel=.0050, tris=1100, bone='head')
    h.ball((0, -.115, 1.325), (.128, .138, .118), k=.03)
    h.chain([(.030, -.225, 1.350, .010), (.070, -.205, 1.372, .018), (.118, -.135, 1.408, .010)], k=.012, mirror=True)
    h.ball((.066, -.205, 1.332), (.034, .028, .022), rot(0, 16, 34), k=.008, cut=True, mat='black', mirror=True)
    for x, y, z, d, ln in ((0, -.10, 1.425, (0, .30, 1), .22), (0, -.05, 1.41, (0, .8, .9), .21), (0, .0, 1.38, (0, 1, .45), .18), (.05, -.06, 1.41, (.45, .7, .8), .16), (.105, -.08, 1.36, (.8, .75, .45), .15), (.10, -.04, 1.29, (.7, .9, .0), .15), (.09, -.02, 1.24, (.6, .8, -.4), .13)):
        tuft(h, (x, y, z), d, ln, .036, bend=(0, .5, .1), k=.012, mat='gold' if x == 0 else 'skin', mirror=x > 0)
    out.append(h)
    k = Part('beak', voxel=.0042, tris=320, bone='head')
    k.chain([(0, -.20, 1.318, .052), (0, -.265, 1.318, .040), (0, -.325, 1.296, .022), (0, -.350, 1.258, .004)], k=.02, mat='beak')
    k.ball((.022, -.272, 1.336), (.007, .011, .006), k=.004, cut=True, mat='beakd', mirror=True); k.ball((0, -.27, 1.272), (.030, .070, .012), k=.004, cut=True, mat='mouth')
    j = Part('jaw', voxel=.0042, tris=160, bone='jaw')
    j.chain([(0, -.20, 1.278, .034), (0, -.26, 1.268, .024), (0, -.312, 1.258, .006)], k=.01, mat='beak')
    e = Part('eyes', voxel=.0032, tris=130, bone='head')
    e.ball((.064, -.192, 1.332), (.030, .026, .021), rot(0, 16, 34), k=.001, mat='eye', mirror=True)
    out += [k, j, e]

    l = Part('legs', voxel=.0050, tris=620); l.bones = ['thigh', 'shin', 'foot']
    l.chain([(.122, -.02, .57, .036), (.128, .0, .47, .025), (.13, .02, .385, .024)], k=.01, mat='leg', mirror=True)
    c = Part('claws', voxel=.0045, tris=320); c.bones = ['foot']
    for dx, dy in ((-.075, -.115), (.0, -.145), (.075, -.115), (.0, .10)):
        l.chain([(.13, .015, .375, .023), (.13 + dx * .55, .01 + dy * .55, .368, .021), (.13 + dx, .01 + dy, .338, .018)], n=4, k=.010, mat='leg', mirror=True)
        c.chain([(.13 + dx, .01 + dy, .342, .017), (.13 + dx * 1.25, .01 + dy * 1.25, .318, .013), (.13 + dx * 1.32, .01 + dy * 1.32, .272, .002)], n=4, k=.004, mat='claw', mirror=True)
    out += [l, c]

    w = Part('wingarm', voxel=.0070, tris=900); w.bones = ['wingA', 'wingB', 'wing1']
    w.chain([(.12, .05, 1.06, .085), (.30, .10, 1.13, .070), (.50, .12, 1.26, .055), (.68, .115, 1.42, .048), (.86, .10, 1.60, .042), (1.03, .09, 1.78, .032), (1.19, .08, 1.94, .010)], k=.02, mirror=True)
    for i in range(10):       # 前の縁に重なる小さな羽
        t = i / 9; p = np.array(arm(t)); tuft(w, p + [0, -.012, 0], (1.0, -.05, .9 if t > .3 else .4), .13, .030, bend=(.2, 0, .3), k=.014, mirror=True, mat='gold' if i % 2 else 'skin')
    out.append(w)
    return out


ARM = [(.14, .07, 1.05), (.32, .11, 1.13), (.50, .12, 1.25), (.68, .115, 1.41), (.86, .10, 1.59), (1.03, .09, 1.77), (1.18, .08, 1.93)]


def arm(t):
    a = np.array(ARM); s = t * (len(a) - 1)
    return tuple(np.interp(s, np.arange(len(a)), a[:, i]) for i in range(3))


def sheets():
    out = []

    def put(name, p, d, ln, w, bone, off, side=(0, 0, 0)):
        p = np.array(p) + [0, off, 0]; d = np.array(d, float); sd = np.cross(d, [0, 1, 0])
        out.append(dict(name=name, sag=.012, res=(3, 5), out='fo', inn='fi', facing=(0, 1, 0), bone=bone, **feather(p, d, sd, ln, w)))
    # 風切り羽(長い・先は赤)→ 中の列 → 上の列。角度は体側で下向き、先へ行くほど外上へ開く
    for name, n, l0, l1, w, off in (('prim', 15, .40, .66, .066, .018), ('mid', 13, .26, .38, .060, .034), ('cov', 11, .15, .22, .052, .048)):
        for i in range(n):
            t = i / (n - 1); a = np.radians(np.interp(t, [0, .35, .65, .85, 1], [-82, -58, -24, 14, 44]))
            ln = np.interp(t, [0, .3, .8, 1], [l0, l0 + (l1 - l0) * .55, l1, l1 * .92]); s = t * 6
            put(name, arm(t), (np.cos(a), .04, np.sin(a)), ln, w, 'wingA' if s < 2 else 'wingB' if s < 4 else 'wing1', off + .003 * (i % 2))
    # 尾: 炎の飾り羽
    for i, (x, ln, dx) in enumerate(((.0, .70, 0), (.05, .66, .20), (.085, .56, .42), (.105, .44, .66))):
        d = np.array([dx, .42, -1.0]); d /= np.linalg.norm(d); p = np.array([x, .27 + .01 * i, .58])
        f = feather(p, d, np.cross(d, [0, 1, 0]), ln, .060)
        if x == 0:       # 真ん中の1枚は、正中線から右半分だけ作って鏡写しでつなぐ
            f['a'] = [(0, q[1], q[2]) for q in f['a']]; f['b'] = [(abs(q[0]), q[1], q[2]) for q in f['b']]
        out.append(dict(name='tail', sag=.03, res=(3, 7), out='fo', inn='fi', facing=(0, 1, .3), bones=['tail1', 'tail2', 'tail3'], **f))
    return out


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'body':
        fl = noise(P * [13, 13, 7])
        C = mix(C, col['deep'], .65 * ss(.45, .75, fl) + .35 * ss(.2, .9, N[:, 1])); C = mix(C, col['gold'], .8 * ss(.42, .22, fl) * ss(1.1, .75, z)); C = mix(C, col['pale'], .7 * ss(.66, .54, z))
    elif part == 'head':
        C = mix(C, col['deep'], .55 * ss(.075, .045, np.sqrt((x - .068) ** 2 + 1.6 * (z - 1.338) ** 2)) * ss(-.13, -.17, y)); C = mix(C, col['pale'], .7 * ss(1.50, 1.62, z)); C = mix(C, col['gold'], .5 * ss(.02, .10, y))
    elif part in ('beak', 'jaw'): C = mix(C, col['beakd'], .6 * ss(-.24, -.20, y))
    elif part == 'wingarm': C = mix(C, col['deep'], .5 * ss(.4, .7, noise(P * 12))); C = mix(C, col['pale'], .55 * ss(.2, .9, N[:, 2]) * ss(.4, .9, x))
    elif part == 'legs': C = C * (.75 + .5 * noise(P * [20, 20, 70]))[:, None]
    elif part == 'eyes':
        Q = np.c_[x, y, z] - [.064, -.192, 1.332]; a = Q @ [np.cos(np.radians(34)), np.sin(np.radians(34)), 0]
        C = mix(C, col['black'], ss(.0065, .0045, np.abs(a)) * ss(.018, .014, np.abs(Q[:, 2])))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .1))
    if part in ('beak', 'jaw', 'claws'): return lambda q: (noise(q * [90, 30, 90]) * .0010, np.ones(len(q)), noise(q * 30), np.full(len(q), .35))
    if part == 'legs':
        return lambda q: (np.abs(np.sin(q[:, 2] * 170)) * .0022, .7 + .3 * np.abs(np.sin(q[:, 2] * 170)), noise(q * 40), np.full(len(q), .6))
    sc = Scales(HP, np.full(len(HP), {'body': .034, 'head': .021, 'wingarm': .028}[part]))        # 重なる羽毛

    def f(q):
        h, cv, tone = sc(q); st = noise(q * [90, 90, 24])
        return h * .42 + st * .0022, .45 + .55 * cv, tone, np.full(len(q), .62)
    return f


def paint_sheet(name, side, P, UV, base, noise):
    """羽: 中央の軸・斜めに走る羽枝・根元の金から先の赤へ"""
    u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2
    if name == 'tail': m = np.where(P[:, 0] < .062, u * 0 + np.clip(P[:, 0] / .055, 0, 1), m)
    barb = .5 + .5 * np.sin((v * 26 + m * 7) + 2.2 * noise(P * 9))
    pale, gold, red, deep = (np.array(PALETTE[k]) / 255 for k in ('pale', 'gold', 'skin', 'deep'))
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    c = np.tile(gold, (len(P), 1))
    if name == 'tail': c = mix(c, pale, ss(.5, .1, v)); c = mix(c, red, ss(.45, .95, m) * .8 + .5 * ss(.6, .95, v)); c = mix(c, pale, ss(.25, .05, np.sqrt((m * .5) ** 2 + ((v - .80) * 2.2) ** 2)))
    else:
        c = mix(c, red, ss(.10, .55, v)); c = mix(c, deep, .75 * ss(.55, 1.0, v) + .30 * ss(.4, 1, m)); c = mix(c, gold, .75 * ss(.35, .0, m) * ss(.95, .5, v))
        if name != 'prim': c = mix(c, gold, .45 * ss(.7, 1, v))
        if side == 'in': c = c + (gold - c) * .35
    c = c * (.86 + .20 * barb)[:, None]; c = mix(c, pale, .7 * ss(.10, .03, m))
    return np.clip(c, 0, 1), lambda q: noise(q * 60) * .0016, np.full(len(P), .55)
