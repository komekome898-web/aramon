"""ライガー(属性 spark)。逆立つたてがみの、四つ足の狼。"""
import numpy as np
from sculpt import Part, rot, tuft, smoothstep as ss

NAME = 'spark'
MOTION = 'quad'
PALETTE = {
    'skin': (92, 98, 212), 'dark': (50, 50, 148), 'light': (142, 146, 238), 'white': (238, 240, 250), 'shade': (184, 194, 226),
    'ear': (168, 122, 62), 'eard': (108, 74, 40), 'nose': (44, 34, 44), 'mouth': (122, 30, 44), 'tongue': (222, 104, 116), 'eye': (250, 186, 40), 'black': (22, 16, 26), 'claw': (70, 66, 84),
}
SHADE = (.42, .38, .56)

BONES = {
    'hips':   (None,    (0, .50, 1.08), (0, .28, 1.10)),
    'spine':  ('hips',  (0, .26, 1.10), (0, .0, 1.10)),
    'chest':  ('spine', (0, -.02, 1.10), (0, -.34, 1.14)),
    'neck':   ('chest', (0, -.36, 1.22), (0, -.50, 1.46)),
    'head':   ('neck',  (0, -.52, 1.50), (0, -.86, 1.52)),
    'jaw':    ('head',  (0, -.66, 1.455), (0, -.90, 1.40)),
    'ear1L':  ('head',  (.13, -.50, 1.72), (.24, -.55, 1.82)),
    'tail1':  ('hips',  (0, .66, 1.10), (0, .86, 1.05)),
    'tail2':  ('tail1', (0, .86, 1.05), (0, 1.08, 1.04)),
    'tail3':  ('tail2', (0, 1.08, 1.04), (0, 1.36, 1.14)),
    'thighL': ('hips',  (.16, .50, 1.02), (.20, .36, .66)),
    'shinL':  ('thighL', (.20, .36, .66), (.195, .64, .36)),
    'footL':  ('shinL', (.195, .64, .36), (.20, .56, .07)),
    'toeL':   ('footL', (.20, .56, .06), (.20, .42, .04)),
    'fthighL': ('chest', (.17, -.30, 1.02), (.19, -.18, .70)),
    'fshinL': ('fthighL', (.19, -.18, .70), (.19, -.27, .22)),
    'ffootL': ('fshinL', (.19, -.27, .22), (.195, -.37, .05)),
}
BONE_R = {'hips': .22, 'spine': .22, 'chest': .24, 'neck': .18, 'head': .20, 'jaw': .06, 'ear1': .05, 'tail1': .11, 'tail2': .12, 'tail3': .10,
          'thigh': .15, 'shin': .09, 'foot': .07, 'toe': .07, 'fthigh': .12, 'fshin': .08, 'ffoot': .07}
TEXEL = {'head': 1.7, 'jaw': 1.5, 'eyes': 2.6, 'mane': .8, 'claws': .7, 'teeth': .8, 'ears': 1.1}


def parts():
    b = Part('body', voxel=.0088, tris=3000)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'tail1', 'tail2', 'tail3', 'thigh', 'shin', 'foot', 'toe', 'fthigh', 'fshin', 'ffoot']
    b.ball((0, -.24, 1.08), (.235, .27, .265), k=.05)                                            # 胸
    b.ball((0, .08, 1.10), (.195, .30, .205), k=.10)
    b.ball((0, .46, 1.10), (.205, .235, .205), k=.10)                                            # 腰
    b.chain([(0, -.30, 1.20, .20), (0, -.42, 1.36, .175), (0, -.52, 1.50, .155)], k=.08)
    b.ball((.13, -.27, 1.10), (.115, .175, .215), rot(-14, 0, 0), k=.05, mirror=True)             # 肩
    b.cone((.165, -.27, 1.00), (.19, -.18, .72), .105, .078, k=.05, mirror=True)                  # 前脚
    b.cone((.19, -.18, .72), (.19, -.25, .40), .074, .052, k=.04, mirror=True)
    b.cone((.19, -.25, .40), (.19, -.27, .16), .050, .050, k=.03, mirror=True)
    b.ball((.193, -.315, .070), (.076, .105, .064), k=.03, mirror=True)
    b.ball((.15, .46, .92), (.125, .205, .245), rot(-16, -6, 0), k=.06, mirror=True)              # 後ろ脚
    b.cone((.185, .39, .72), (.197, .62, .39), .100, .052, k=.05, mirror=True)
    b.cone((.196, .635, .37), (.20, .575, .10), .052, .048, k=.03, mirror=True)
    b.ball((.20, .505, .068), (.074, .108, .062), k=.03, mirror=True)
    for y in (-.392, .425):
        for dx, dy in ((-.046, .012), (0, 0), (.046, .012)): b.ball((.197 + dx, y + dy, .055), (.030, .046, .044), k=.012, mirror=True)
    b.chain([(0, .62, 1.12, .085), (0, .82, 1.06, .115), (0, 1.06, 1.05, .125), (0, 1.26, 1.10, .085), (0, 1.44, 1.19, .012)], k=.05)
    for a in range(5):                                                                            # しっぽの毛先
        t = a * 1.26; tuft(b, (.055 * np.cos(t), 1.14, 1.07 + .055 * np.sin(t)), (np.cos(t) * .45, .9, np.sin(t) * .45 + .15), .24, .055, bend=(0, .2, .2), k=.03)
    # 胸の毛・ひじ・腿のうしろ・腹
    for x, y, z, ln in ((.0, -.47, 1.14, .20), (.075, -.46, 1.12, .18), (.14, -.42, 1.10, .16), (.0, -.46, 1.02, .19), (.06, -.45, 1.01, .16), (.12, -.41, 1.00, .15)):
        tuft(b, (x, y, z), (x * 1.4, -.55, -1), ln, .064, bend=(0, .3, 0), k=.022, mat='white', mirror=x > 0)
    for x, y, z, d in ((.20, -.10, .80, (.1, 1, -.55)), (.20, -.13, .70, (.1, 1, -.7)), (.19, .62, .78, (.12, 1, -.6)), (.20, .60, .66, (.12, 1, -.5)), (.07, .12, .92, (0, .6, -1)), (.07, .28, .92, (0, .8, -1))):
        tuft(b, (x, y, z), d, .14, .045, k=.02, mirror=True)
    out = [b]

    h = Part('head', voxel=.0058, tris=1500, bone='head')
    h.ball((0, -.56, 1.575), (.205, .200, .185), k=.03)
    h.ball((.105, -.62, 1.525), (.095, .115, .085), k=.05, mirror=True)
    h.cone((0, -.68, 1.520), (0, -.865, 1.490), .098, .066, k=.05)                                # 鼻づら
    h.ball((0, -.930, 1.522), (.034, .024, .024), k=.008, mat='nose')
    h.ball((0, -.80, 1.440), (.055, .115, .014), k=.008, cut=True, mat='mouth')
    h.chain([(.040, -.735, 1.605, .014), (.095, -.720, 1.628, .024), (.150, -.655, 1.668, .018)], k=.02, mirror=True)
    h.ball((.094, -.722, 1.572), (.046, .034, .029), rot(0, 14, 32), k=.010, cut=True, mat='black', mirror=True)
    for z, dz, ln in ((1.55, .15, .16), (1.50, -.15, .17), (1.45, -.5, .14)): tuft(h, (.165, -.60, z), (.85, .55, dz), ln, .050, bend=(0, .2, -.1), k=.016, mat='white', mirror=True)
    out.append(h)
    j = Part('jaw', voxel=.0055, tris=320, bone='jaw')
    j.cone((0, -.68, 1.440), (0, -.855, 1.418), .062, .042, k=.02, mat='white')
    j.ball((0, -.80, 1.462), (.046, .105, .020), k=.006, cut=True, mat='mouth')
    j.chain([(0, -.70, 1.438, .024), (0, -.79, 1.442, .024), (0, -.86, 1.444, .014)], k=.004, mat='tongue')
    out.append(j)
    t = Part('teeth', voxel=.0036, tris=130, bone='head')
    for x, y, s in ((.046, -.862, 1.5), (.054, -.80, .8), (.060, -.75, .8)): t.cone((x, y, 1.452), (x, y - .003, 1.452 - .034 * s), .0100, .0014, k=.001, mat='white', mirror=True)
    out.append(t)
    e = Part('eyes', voxel=.0036, tris=150, bone='head')
    e.ball((.091, -.700, 1.572), (.040, .032, .027), rot(0, 14, 32), k=.001, mat='eye', mirror=True)
    out.append(e)
    r = Part('ears', voxel=.0062, tris=420, bone='ear1')                                          # 先の折れた耳
    r.ball((.150, -.520, 1.755), (.070, .032, .080), rot(0, 24, 10), k=.03, mat='ear', mirror=True)
    r.ball((.205, -.565, 1.800), (.062, .070, .026), rot(18, 26, 10), k=.03, mat='ear', mirror=True)
    r.ball((.150, -.560, 1.745), (.044, .024, .052), rot(0, 24, 10), k=.010, cut=True, mat='eard', mirror=True)
    out.append(r)

    # たてがみ: 首のまわりに逆立つ毛束。後ろから見た主役なので大きく
    m = Part('mane', voxel=.0078, tris=2600); m.bones = ['head', 'neck', 'chest']
    rng = np.random.default_rng(4)
    for y, z, R, n, ln, back in ((-.50, 1.60, .150, 9, .23, .75), (-.44, 1.53, .165, 11, .27, .9), (-.36, 1.45, .180, 11, .29, 1.05), (-.26, 1.36, .190, 11, .28, 1.25), (-.14, 1.28, .180, 9, .25, 1.5)):
        for i in range(n):
            a = np.radians(-35 + (250) * i / (n - 1)); c, s = np.cos(a), np.sin(a)
            if c < -.02: continue
            p = (c * R, y, z + s * R * .95); L = ln * rng.uniform(.85, 1.15)
            tuft(m, p, (c + rng.normal(0, .08), back + rng.normal(0, .1), s * .9 + .28), L, .056, bend=(0, .25, -.18), k=.012, mirror=c > .02)
    for x, y, z in ((0, -.62, 1.745), (.05, -.60, 1.74), (.0, -.54, 1.76), (.07, -.53, 1.745)): tuft(m, (x, y, z), (x * 5, .25, 1), .17, .050, bend=(0, .5, 0), k=.012, mirror=x > 0)
    out.append(m)

    c = Part('claws', voxel=.0052, tris=300); c.bones = ['toe', 'foot', 'ffoot']
    for y in (-.392, .425):
        for dx, dy in ((-.046, .012), (0, 0), (.046, .012)): c.chain([(.197 + dx, y + dy - .034, .050, .014), (.197 + dx, y + dy - .062, .034, .010), (.197 + dx, y + dy - .080, .010, .002)], n=3, k=.003, mat='claw', mirror=True)
    out.append(c)
    return out


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; jag = noise(P * [32, 32, 9]) - .5
    if part == 'body':
        C = mix(C, col['dark'], .55 * ss(.3, .9, N[:, 2]) * ss(1.0, 1.2, z))
        C = mix(C, col['light'], .35 * ss(.1, -.7, N[:, 2]) * ss(.6, .9, z))
        leg = ss(.70, .62, z + .20 * jag)
        C = mix(C, col['white'], leg); C = mix(C, col['shade'], .5 * ss(.35, .02, z) * leg)
        C = mix(C, col['white'], ss(1.02, 1.10, y + .22 * jag) * ss(.7, .9, z))                   # しっぽの先
        C = mix(C, col['white'], ss(-.30, -.36, y + .06 * jag) * ss(.23, .19, x + .06 * jag) * ss(1.24, 1.16, z + .08 * jag) * ss(.78, .82, z))
    elif part == 'head':
        blue = C[:, 0] < .6
        face = ss(1.555, 1.53, z + .05 * jag - .06 * ss(.05, .0, x) * 0) * ss(-.52, -.58, y)
        C = mix(C, col['white'], face * blue); C = mix(C, col['white'], ss(.036, .022, x) * ss(-.66, -.72, y) * blue * .9)
        C = mix(C, col['dark'], .6 * ss(.080, .050, np.sqrt((x - .094) ** 2 + 1.8 * (z - 1.578) ** 2)) * ss(-.62, -.66, y) * blue)
        C = mix(C, col['dark'], .45 * ss(1.66, 1.74, z))
    elif part == 'mane':
        d = np.sqrt((x) ** 2 + ((z - 1.42) * .9) ** 2)
        C = mix(C, col['dark'], .75 * ss(.34, .17, d)); C = mix(C, col['light'], .55 * ss(.30, .46, d))
    elif part == 'ears': C = mix(C, col['eard'], .5 * ss(1.80, 1.70, z))
    elif part == 'eyes':
        Q = np.c_[x, y, z] - [.091, -.700, 1.572]; t = np.array([np.cos(np.radians(32)), np.sin(np.radians(32)), 0]); a, b = Q @ t, Q[:, 2]
        C = mix(C, np.array([222, 104, 16]) / 255, .7 * ss(-.002, -.02, b)); C = mix(C, col['black'], ss(.011, .008, np.sqrt((a * 1.5) ** 2 + b ** 2)))
        C = mix(C, np.ones(3), ss(.007, .004, np.sqrt((a + .012) ** 2 + (b - .010) ** 2)))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .08))
    if part in ('claws', 'teeth'): return lambda q: (noise(q * 90) * .0008, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .35))

    def f(q):   # 毛並み。胴としっぽは前から後ろへ、脚と頭は下へ流れる
        w = q + .018 * np.c_[noise(q * 17), noise(q * 17 + 7), noise(q * 17 + 13)]
        horiz = ss(.75, .9, q[:, 2]) if part in ('body', 'mane') else 0 * q[:, 2]
        A = noise(w * [120, 120, 20]) * (1 - horiz) + noise(w * [110, 20, 110]) * horiz
        B = noise(w * [55, 55, 11] + 3) * (1 - horiz) + noise(w * [50, 10, 50] + 3) * horiz
        return A * .0036 + B * .0070, .58 + .42 * ss(.15, .55, .5 * A + .5 * B), .6 * A + .4 * B, np.full(len(q), .78)
    return f
