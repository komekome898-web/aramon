"""ハム(属性 hum)。長い耳と太い腰の、けんかっ早いウサギ。"""
import numpy as np
from sculpt import Part, rot, spline, smoothstep as ss

NAME = 'hum'
MOTION = 'chubby'
PALETTE = {
    'skin': (194, 112, 58), 'dark': (88, 52, 38), 'deep': (146, 74, 40), 'cream': (250, 236, 214), 'pink': (232, 92, 112), 'pinkd': (176, 52, 78),
    'hair': (84, 50, 38), 'tip': (232, 150, 52), 'eye': (150, 44, 66), 'black': (30, 16, 18), 'white': (255, 255, 255), 'nose': (58, 34, 34), 'mouth': (120, 30, 44), 'pad': (222, 140, 130),
}
SHADE = (.46, .27, .23)

BONES = {
    'hips':   (None,    (0, .04, .50), (0, .03, .62)),
    'spine':  ('hips',  (0, .03, .62), (0, .02, .80)),
    'chest':  ('spine', (0, .02, .80), (0, .0, .98)),
    'neck':   ('chest', (0, .0, 1.00), (0, -.02, 1.08)),
    'head':   ('neck',  (0, -.02, 1.10), (0, -.06, 1.36)),
    'jaw':    ('head',  (0, -.16, 1.115), (0, -.29, 1.10)),
    'ear1L':  ('head',  (.115, .02, 1.36), (.185, .04, 1.62)),
    'ear2L':  ('ear1L', (.185, .04, 1.62), (.275, .05, 1.96)),
    'tail1':  ('hips',  (0, .27, .52), (0, .40, .56)),
    'thighL': ('hips',  (.20, .05, .52), (.31, -.08, .33)),
    'shinL':  ('thighL', (.31, -.08, .33), (.285, .06, .11)),
    'footL':  ('shinL', (.285, .06, .11), (.30, -.18, .045)),
    'clavL':  ('chest', (.10, .0, .94), (.20, .0, .93)),
    'armL':   ('clavL', (.20, .0, .93), (.355, .03, .80)),
    'foreL':  ('armL',  (.355, .03, .80), (.455, -.05, .67)),
    'handL':  ('foreL', (.455, -.05, .67), (.49, -.09, .58)),
}
BONE_R = {'hips': .22, 'spine': .22, 'chest': .18, 'neck': .12, 'head': .18, 'jaw': .05, 'ear1': .08, 'ear2': .08, 'tail1': .08, 'thigh': .16, 'shin': .09, 'foot': .08, 'clav': .10, 'arm': .08, 'fore': .08, 'hand': .08}
TEXEL = {'head': 1.7, 'eyes': 2.6, 'jaw': 1.5, 'hair': 1.0, 'claws': .8, 'ears': .9}


def tuft(p, a, d, ln, r, bend=(0, 0, -.35), **kw):
    """毛束: 付け根 a から d の向きへ ln の長さで、先へ細く曲がる"""
    a, d, b = np.array(a, float), np.array(d, float), np.array(bend, float); d /= np.linalg.norm(d)
    q = [(*(a - d * r * .8), r), (*(a + d * ln * .45 + b * ln * .10), r * .72), (*(a + d * ln + b * ln * .42), .003)]
    p.chain(q, n=3, **kw)


def parts():
    b = Part('body', voxel=.0078, tris=3300)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand', 'tail1']
    b.ball((0, .02, .60), (.285, .250, .245), k=.05)
    b.ball((0, -.070, .57), (.255, .235, .215), k=.06)                                            # 腹
    b.ball((0, .02, .83), (.210, .175, .190), k=.10)
    b.cone((0, .0, .92), (0, -.02, 1.12), .125, .115, k=.06)
    b.ball((.245, .035, .42), (.175, .205, .185), rot(12, -12, 0), k=.05, mirror=True)            # 太い腿
    b.cone((.30, -.05, .32), (.285, .05, .13), .115, .072, k=.05, mirror=True)
    b.cone((.285, .055, .085), (.30, -.13, .062), .075, .072, k=.04, mirror=True)
    for x, y in ((.235, -.185), (.305, -.212), (.375, -.180)): b.ball((x, y, .055), (.043, .062, .050), k=.016, mirror=True)
    b.chain([(.13, .0, .93, .098), (.24, .015, .895, .086), (.355, .03, .80, .080), (.445, -.035, .68, .084)], k=.045, mirror=True)
    b.ball((.478, -.075, .620), (.082, .088, .080), k=.03, mirror=True)
    for x, y, z in ((.425, -.130, .572), (.478, -.150, .555), (.530, -.122, .566)): b.ball((x, y, z), (.032, .038, .040), k=.014, mirror=True)
    b.ball((.418, -.115, .640), (.030, .036, .034), k=.014, mirror=True)
    b.ball((0, .32, .54), (.085, .085, .085), k=.02, mat='cream')                                 # 丸いしっぽ
    for i in range(9):
        a = i * 2.4; tuft(b, (.05 * np.cos(a), .36, .54 + .05 * np.sin(a)), (np.cos(a) * .8, .8, np.sin(a) * .8), .075, .030, k=.012, mat='cream')
    # 胸の毛・腰まわりの毛・ひじの毛
    for x, z, ln, r in ((.0, .985, .13, .045), (.055, .965, .13, .042), (.105, .93, .12, .036), (.03, .90, .12, .042), (.085, .865, .10, .034)):
        tuft(b, (x, -.125 - .02 * (z < .93), z), (x * 2.2, -.55, -.75), ln, r, k=.012, mat='cream', mirror=x > 0)
    for x, y, z in ((.375, -.05, .34), (.395, .04, .33), (.36, .13, .33), (.27, .21, .33), (.15, .245, .36)):
        tuft(b, (x, y, z), (x * 1.1, y * 1.6, -.38), .115, .046, k=.02, mirror=True)
    for x, y, z in ((.35, .085, .775), (.40, .055, .72)): tuft(b, (x, y, z), (.35, .75, -.35), .08, .028, k=.012, mirror=True)
    out = [b]

    h = Part('head', voxel=.0055, tris=1900, bone='head')
    h.ball((0, -.03, 1.235), (.218, .200, .185), k=.03)
    h.ball((.105, -.12, 1.165), (.105, .100, .075), k=.05, mirror=True)
    h.ball((0, -.215, 1.165), (.078, .072, .052), k=.04)                                          # 鼻先
    h.ball((0, -.283, 1.190), (.024, .017, .016), k=.006, mat='nose')
    h.ball((0, -.235, 1.112), (.040, .055, .011), k=.006, cut=True, mat='mouth')
    h.chain([(.040, -.232, 1.268, .012), (.092, -.215, 1.282, .021), (.150, -.160, 1.312, .017)], k=.018, mirror=True)       # つり上がった眉
    h.ball((.098, -.215, 1.226), (.050, .036, .033), rot(0, 14, 30), k=.010, cut=True, mat='black', mirror=True)
    for z, ln, dz in ((1.185, .135, .05), (1.150, .125, -.18), (1.120, .095, -.42)):
        tuft(h, (.165, -.075, z), (.95, .10, dz), ln, .040, bend=(0, .2, -.12), k=.014, mat='cream', mirror=True)               # ほおの毛
    for x, z in ((.10, 1.10), (.03, 1.085)): tuft(h, (x, -.12, z), (x, -.25, -1), .07, .032, k=.014, mat='cream', mirror=True)
    out.append(h)
    j = Part('jaw', voxel=.0050, tris=200, bone='jaw')
    j.ball((0, -.205, 1.100), (.052, .062, .022), k=.01, mat='cream')
    j.ball((0, -.215, 1.121), (.034, .048, .010), k=.004, cut=True, mat='mouth')
    out.append(j)
    e = Part('eyes', voxel=.0035, tris=170, bone='head')
    e.ball((.095, -.190, 1.226), (.043, .034, .031), rot(0, 14, 30), k=.001, mat='eye', mirror=True)
    out.append(e)

    r = Part('ears', voxel=.0068, tris=1000); r.bones = ['ear1', 'ear2']                          # 耳: 平たくのばした葉の形を、内側だけえぐる
    for i in range(9):
        t = i / 8; c = EAR(t); w = np.interp(t, [0, .2, .55, .8, 1], [.050, .082, .098, .078, .026])
        r.ball(c, (w, .034 - .012 * t, .070), rot(0, 14 + 4 * t, -12), k=.05, mirror=True)
    for i in range(8):
        t = .10 + .78 * i / 7; c = EAR(t) + [0, -.040, 0]; w = np.interp(t, [0, .2, .55, .8, 1], [.024, .050, .064, .046, .008])
        r.ball(c, (w, .026, .062), rot(0, 14 + 4 * t, -12), k=.012, cut=True, mat='pink', mirror=True)
    out.append(r)

    m = Part('hair', voxel=.0062, tris=700, bone='head')                                          # 前髪
    for a, d, ln, w in (((0, -.10, 1.395), (.05, -1, .10), .20, .055), ((.055, -.09, 1.395), (.55, -.9, .05), .17, .048), ((-.055, -.09, 1.395), (-.7, -.8, .15), .17, .048),
                        ((.02, -.03, 1.405), (.35, -.35, .9), .16, .050), ((-.04, -.02, 1.405), (-.45, -.2, .85), .15, .048), ((0, .05, 1.40), (.0, .7, .55), .17, .055), ((.06, .04, 1.385), (.5, .75, .1), .14, .045)):
        if a[0] >= 0: tuft(m, a, d, ln, w, bend=(0, -.1, -.55), k=.014, mat='hair', mirror=a[0] > 0)
    out.append(m)

    c = Part('claws', voxel=.0050, tris=380); c.bones = ['foot', 'shin', 'hand', 'fore']
    for x, y in ((.235, -.235), (.305, -.265), (.375, -.230)): c.chain([(x, y, .062, .021), (x, y - .035, .050, .017), (x, y - .066, .020, .003)], n=4, k=.004, mat='dark', mirror=True)
    for x, y, z in ((.425, -.150, .552), (.478, -.172, .535), (.530, -.142, .546)): c.chain([(x, y, z, .017), (x, y - .016, z - .030, .013), (x, y - .010, z - .060, .003)], n=4, k=.004, mat='dark', mirror=True)
    out.append(c)
    return out


_E = spline([(.105, .015, 1.34), (.150, .035, 1.50), (.205, .045, 1.70), (.285, .050, 1.95)], 16)


def EAR(t): return np.array([np.interp(t * (len(_E) - 1), np.arange(len(_E)), _E[:, i]) for i in range(3)])


def sheets(): return []


def displace(part, P, N): return np.zeros(len(P))


def cream(P, noise):
    """白い毛の範囲。境目は毛並みでぎざぎざにする"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    w = np.interp(z, [.30, .40, .55, .70, .85, 1.0, 1.1], [.06, .175, .235, .195, .115, .10, .10]) + .035 * (noise(P * [38, 38, 9]) - .5)
    return ss(w + .008, w - .008, x) * ss(-.02, -.08, y) * ss(.30, .36, z + .05 * noise(P * [40, 40, 5]))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; jag = .05 * (noise(P * [34, 34, 9]) - .5)
    if part == 'body':
        orange = C[:, 2] < .45
        C = mix(C, col['deep'], (.65 * ss(.1, .9, N[:, 1]) * ss(.4, .8, z) + .45 * ss(.6, .3, z)) * orange)
        C = mix(C, col['dark'], .85 * ss(.075, .035, x + .55 * np.abs(z - .82) + jag) * ss(.08, .13, y))                    # 背の模様
        C = mix(C, col['dark'], .80 * ss(.155, .095, z + jag) * ss(.15, .2, x) + .75 * ss(.405, .455, x + jag * .7) * ss(.4, .5, z))   # 手足の先
        C = mix(C, col['cream'], cream(P, noise))
    elif part == 'head':
        fur = C[:, 2] < .40
        C = mix(C, col['cream'], ss(1.205, 1.175, z + jag * .5 - .10 * ss(.09, .0, x) * ss(-.15, -.2, y)) * ss(.06, -.02, y) * (fur & (C[:, 0] > .5)))
        C = mix(C, col['dark'], .55 * ss(.075, .050, np.sqrt((x - .098) ** 2 + 1.7 * (z - 1.232) ** 2)) * ss(-.12, -.16, y))
        C = mix(C, col['deep'], .5 * ss(.0, .12, y))
    elif part == 'ears':
        inner = C[:, 2] > .33
        C = mix(C, col['pinkd'], .6 * ss(1.62, 1.40, z) * inner)
        C = mix(C, col['dark'], ss(1.70, 1.77, z + jag) * ~inner)
    elif part == 'hair':
        C = mix(C, col['tip'], .8 * ss(.55, .72, noise(P * [22, 16, 22] + 4)) * ss(-.12, -.22, y))
    elif part == 'eyes':
        ct = np.array([.095, -.190, 1.226]); Q = np.c_[x, y, z] - ct; t = np.array([np.cos(np.radians(30)), np.sin(np.radians(30)), 0]); a, b = Q @ t, Q[:, 2]
        d = np.sqrt((a + .006) ** 2 + b ** 2)
        C = mix(C, np.array([232, 96, 116]) / 255, .8 * ss(-.004, -.022, b))
        C = mix(C, col['black'], ss(.014, .011, d)); C = mix(C, col['white'], ss(.036, .040, np.abs(a + .004)) * .9)
        C = mix(C, col['white'], ss(.009, .006, np.sqrt((a + .014) ** 2 + (b - .012) ** 2)))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .08))
    if part == 'claws': return lambda q: (noise(q * 90) * .0008, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .35))

    def f(q):   # 毛並み: 縦に長いすじを、房ごとに揺らす
        w = q + .018 * np.c_[noise(q * 17), noise(q * 17 + 7), 0 * q[:, 0]]
        s1, s2 = noise(w * [120, 120, 20]), noise(w * [55, 55, 11] + 3)
        return s1 * .0040 + s2 * .0075, .55 + .45 * ss(.15, .55, .5 * s1 + .5 * s2), .6 * s1 + .4 * s2, np.full(len(q), .80)
    return f
