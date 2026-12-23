"""ゴーレム(属性 rock)。切り出した岩を積んだ巨人。岩どうしは骨ごとに分かれていて、曲げても伸びない。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'rock'
MOTION = 'golem'
PALETTE = {
    'skin': (156, 142, 124), 'dark': (92, 76, 60), 'light': (204, 194, 176), 'core': (70, 58, 48),
    'eye': (96, 208, 246), 'black': (30, 24, 22), 'moss': (104, 116, 62),
}
SHADE = (.40, .32, .27)

BONES = {
    'hips':   (None,    (0, .02, .90), (0, .02, 1.02)),
    'spine':  ('hips',  (0, .02, 1.00), (0, .02, 1.14)),
    'chest':  ('spine', (0, .02, 1.14), (0, .02, 1.60)),
    'neck':   ('chest', (0, .0, 1.60), (0, -.03, 1.68)),
    'head':   ('neck',  (0, -.03, 1.68), (0, -.06, 1.98)),
    'jaw':    ('head',  (0, -.06, 1.665), (0, -.24, 1.58)),
    'thighL': ('hips',  (.20, .02, .88), (.245, -.03, .55)),
    'shinL':  ('thighL', (.245, -.03, .55), (.28, .03, .15)),
    'footL':  ('shinL', (.28, .03, .15), (.30, -.22, .06)),
    'clavL':  ('chest', (.22, .02, 1.42), (.52, .02, 1.44)),
    'armL':   ('clavL', (.60, .02, 1.36), (.61, .04, 1.00)),
    'foreL':  ('armL',  (.61, .04, 1.00), (.665, -.04, .58)),
    'handL':  ('foreL', (.665, -.04, .58), (.68, -.09, .34)),
}
BONE_R = {'hips': .2, 'spine': .2, 'chest': .3, 'neck': .12, 'head': .18, 'jaw': .08, 'thigh': .16, 'shin': .16, 'foot': .14, 'clav': .2, 'arm': .15, 'fore': .16, 'hand': .14}
TEXEL = {'head': 1.7, 'jaw': 1.7, 'eyes': 2.0, 'chest': 1.1, 'joints': .5}


def parts():
    out = []

    def P(name, bone, tris, voxel=.0085):
        p = Part(name, voxel=voxel, tris=tris, bone=bone); out.append(p); return p

    # 関節の奥に見える暗い芯(岩のすき間から向こうが透けない)
    j = Part('joints', voxel=.013, tris=560)
    j.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']
    j.chain([(0, .03, .90, .15), (0, .03, 1.08, .17), (0, .04, 1.35, .20), (0, .0, 1.62, .11), (0, -.03, 1.72, .09)], k=.03, mat='core')
    j.chain([(.10, .02, .92, .10), (.21, .02, .84, .10), (.245, -.03, .56, .092), (.275, .02, .20, .085), (.29, .0, .10, .07)], k=.03, mat='core', mirror=True)
    j.chain([(.25, .03, 1.42, .12), (.60, .02, 1.33, .10), (.612, .04, 1.01, .085), (.66, -.03, .60, .075)], k=.03, mat='core', mirror=True)
    out.append(j)

    # 胸: 大きな板が2枚、中央の溝で合わさる
    c = P('chest', 'chest', 1000)
    c.block((.215, -.095, 1.405), (.225, .215, .215), rot(-7, -4, -13), taper=(1.10, .92), chip=.42, seed=3, k=.004, mirror=True)
    c.block((.20, .155, 1.43), (.215, .155, .235), rot(8, -7, 10), taper=(1.12, .9), chip=.40, seed=8, k=.004, mirror=True)
    c.block((.19, .02, 1.60), (.185, .19, .075), rot(0, 16, 0), taper=(.8, .8), chip=.5, seed=11, k=.004, mirror=True)      # 首の付け根
    c.block((.13, .285, 1.53), (.105, .075, .13), rot(18, 0, 6), taper=(.75, .7), chip=.6, seed=21, k=.004, mirror=True)    # 背の岩
    c.block((.0, .295, 1.36), (.10, .075, .15), rot(4, 0, 0), taper=(.8, .8), chip=.6, seed=23, k=.004)
    b = P('belly', 'spine', 460)
    b.block((0, -.035, 1.125), (.325, .245, .115), taper=(1.14, 1.05), chip=.40, seed=5, k=.004)
    b.block((.125, -.215, 1.115), (.115, .055, .075), rot(6, 0, -14), chip=.5, seed=6, k=.004, mirror=True)
    b.block((.13, .20, 1.13), (.125, .075, .095), rot(4, 0, 10), chip=.5, seed=7, k=.004, mirror=True)
    h = P('hips', 'hips', 460)
    h.block((0, .02, .945), (.300, .235, .110), taper=(1.10, 1.02), chip=.40, seed=14, k=.004)
    h.block((0, -.18, .90), (.115, .075, .115), rot(-8, 0, 0), taper=(1.5, 1.2), chip=.4, seed=15, k=.004)

    # 肩
    s = P('shoulder', 'clav', 760)
    s.block((.615, .02, 1.435), (.225, .235, .205), rot(0, 10, 4), taper=(.78, .82), chip=.52, seed=31, k=.004, mirror=True)
    s.block((.70, .05, 1.30), (.145, .185, .135), rot(0, 14, -6), taper=(1.25, 1.1), chip=.5, seed=33, k=.004, mirror=True)
    s.block((.60, .06, 1.625), (.105, .115, .055), rot(6, 14, 20), taper=(.7, .7), chip=.6, seed=35, k=.004, mirror=True)
    a = P('upperarm', 'arm', 420)
    a.block((.61, .03, 1.075), (.140, .150, .125), rot(-3, -3, 0), taper=(.86, .9), chip=.45, seed=41, k=.004, mirror=True)
    f = P('forearm', 'fore', 620)
    f.block((.645, .0, .775), (.185, .190, .205), rot(10, -7, 0), taper=(.80, .84), chip=.42, seed=44, k=.004, mirror=True)
    f.block((.745, .04, .80), (.085, .125, .150), rot(10, -10, 0), taper=(.8, .8), chip=.55, seed=46, k=.004, mirror=True)

    # こぶし: 甲・指4本・親指
    g = P('fist', 'hand', 860, .0075)
    g.block((.675, -.055, .515), (.150, .150, .085), rot(10, -6, 0), taper=(.95, .95), chip=.4, seed=51, k=.003, mirror=True)
    for i, x in enumerate((.572, .642, .712, .780)):
        g.block((x, -.135, .425), (.037, .078, .068), rot(14, -4, 0), chip=.4, seed=60 + i, k=.002, mirror=True)
        g.block((x, -.075, .345), (.036, .085, .042), rot(-8, -4, 0), chip=.4, seed=70 + i, k=.002, mirror=True)
    g.block((.545, -.12, .44), (.045, .062, .088), rot(12, 16, 0), chip=.4, seed=80, k=.002, mirror=True)

    # 脚
    t = P('thigh', 'thigh', 560)
    t.block((.225, -.005, .715), (.150, .175, .175), rot(-6, 6, 0), taper=(.90, .95), chip=.42, seed=91, k=.004, mirror=True)
    n = P('shin', 'shin', 860)
    n.block((.268, .0, .345), (.180, .195, .205), rot(3, 3, 0), taper=(.84, .86), chip=.40, seed=93, k=.004, mirror=True)
    n.block((.258, -.145, .500), (.115, .075, .100), rot(-6, 3, 0), taper=(.8, .8), chip=.5, seed=95, k=.004, mirror=True)     # 膝当て
    o = P('foot', 'foot', 620)
    o.block((.295, -.055, .075), (.215, .270, .075), rot(0, 0, 4), taper=(.80, .82), chip=.34, seed=97, k=.004, mirror=True)
    for i, x in enumerate((.185, .30, .412)):
        o.block((x, -.285, .052), (.054, .070, .050), rot(0, 0, 4 + (i - 1) * 8), chip=.45, seed=100 + i, k=.003, mirror=True)

    # 頭: 兜のような額、くぼんだ目、張った頬
    d = P('head', 'head', 1300, .0060)
    d.block((0, -.035, 1.795), (.150, .165, .135), taper=(1.04, 1.0), chip=.26, seed=111, k=.003)
    d.block((0, -.045, 1.935), (.178, .190, .062), taper=(.84, .84), chip=.34, seed=112, k=.003)                            # 額の帯
    d.block((0, -.05, 2.005), (.125, .140, .030), taper=(.75, .75), chip=.5, seed=113, k=.003)
    d.block((.075, -.205, 1.868), (.082, .030, .026), rot(0, -16, -8), chip=.35, seed=114, k=.003, mirror=True)               # 眉
    d.block((.074, -.205, 1.815), (.050, .035, .020), rot(0, -16, 0), chip=.3, seed=115, k=.002, cut=True, mat='black', mirror=True)
    d.block((0, -.218, 1.795), (.026, .036, .072), rot(-9, 0, 0), taper=(.6, .5), chip=.35, seed=116, k=.003)                 # 鼻
    d.block((.135, -.13, 1.745), (.042, .105, .092), rot(0, -5, 6), taper=(1.1, 1.0), chip=.4, seed=117, k=.003, mirror=True)  # 頬当て
    d.block((0, -.185, 1.715), (.092, .040, .022), chip=.3, seed=118, k=.003)
    q = P('jaw', 'jaw', 260, .0060)
    q.block((0, -.165, 1.635), (.092, .080, .044), rot(-6, 0, 0), taper=(1.2, 1.1), chip=.36, seed=121, k=.003)
    q.block((0, -.225, 1.612), (.046, .034, .036), taper=(1.2, 1.2), chip=.4, seed=122, k=.003)
    e = P('eyes', 'head', 90, .0040)
    e.block((.074, -.183, 1.814), (.034, .014, .0095), rot(0, -16, -6), chip=.4, seed=123, k=.001, mat='eye', mirror=True)
    return out


def sheets(): return []


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    if part in ('eyes', 'joints'): return C
    big = noise(P * 4.3 + 3)
    C = mix(C, col['dark'], .55 * ss(.50, .85, big))
    C = mix(C, col['light'], .50 * ss(.52, .15, big) + .22 * ss(.3, .95, N[:, 2]))
    C = mix(C, np.array([142, 114, 88]) / 255, .32 * ss(.58, .8, noise(P * 7 + 9)))              # 鉄さびの色むら
    C = mix(C, col['dark'], .45 * ss(.40, .0, P[:, 2]))                                           # 足もとの土
    up = ss(.45, .9, N[:, 2]) * ss(.46, .66, noise(P * 11 + 1)) * ss(1.2, 1.45, P[:, 2]) * (part not in ('head', 'jaw'))
    return mix(C, col['moss'], .62 * up)


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .15))

    def f(q):
        w = q + .05 * np.c_[noise(q * 6), noise(q * 6 + 5), noise(q * 6 + 11)]
        cr = np.abs(noise(w * 7.5 + 20) - .5)                            # ひび
        on = ss(.52, .66, noise(q * 3.1 + 40))
        crack = ss(.018, .0, cr) * on
        pit = ss(.70, .86, noise(q * 46))
        lay = noise(q * [9, 9, 58]) * .0030                              # 地層のすじ
        h = noise(q * 24) * .0052 + noise(q * 70) * .0022 + noise(q * 150) * .0009 + lay - crack * .010 - pit * .0032
        return h, 1 - .85 * crack - .35 * pit, noise(q * 60) * .7 + noise(q * 13) * .3, np.full(len(q), .86)
    return f
