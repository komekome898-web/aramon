"""金継ぎの巨神(ゴーレムのSSR)。磨いた黒い石板の体を、継ぎ目の金がつないで光る。骨と動きはゴーレムと同じ。"""
import numpy as np
from sculpt import Part, Block, rot, smoothstep as ss
from rock_v1 import MOTION, BONES, BONE_R, sheets, displace

NAME = 'kintsugi_ssr'
EXTRA = {'glow': .55}
PALETTE = {'skin': (60, 60, 84), 'dark': (30, 29, 44), 'light': (146, 150, 194), 'core': (255, 200, 52), 'eye': (222, 228, 234), 'black': (14, 13, 20), 'gold': (255, 206, 62), 'golddeep': (200, 124, 14)}
SHADE = (.52, .48, .52)
TEXEL = {'head': 1.7, 'jaw': 1.7, 'eyes': 2.0, 'chest': 1.3, 'joints': .6}
_built = {}


def parts():
    out = []

    def P(name, bone, tris, voxel=.0080): p = Part(name, voxel=voxel, tris=tris, bone=bone); out.append(p); _built[name] = p; return p
    K = dict(k=.003); M = dict(k=.003, mirror=True)
    # 継ぎ目の奥の金
    j = Part('joints', voxel=.013, tris=560); j.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']
    j.chain([(0, .02, .90, .16), (0, .0, 1.08, .17), (0, .02, 1.35, .17), (0, .0, 1.58, .12)], k=.03, mat='core')
    j.chain([(.10, .02, .90, .12), (.20, .0, .82, .125), (.225, -.0, .60, .128), (.255, .02, .20, .125), (.26, .0, .12, .10)], k=.03, mat='core', mirror=True)
    j.chain([(.25, .02, 1.40, .14), (.62, .02, 1.33, .13), (.645, .03, 1.03, .108), (.68, -.01, .57, .105)], k=.03, mat='core', mirror=True); out.append(j)
    c = P('chest', 'chest', 760)
    c.block((.222, -.070, 1.335), (.222, .215, .235), rot(-5, 9, -9), taper=(1.42, 1.12), chip=.24, seed=3, **M)
    c.block((.215, .130, 1.350), (.222, .165, .245), rot(5, 8, 8), taper=(1.30, 1.05), chip=.26, seed=8, **M)
    c.block((.175, .035, 1.570), (.190, .175, .060), rot(0, 14, 0), taper=(.82, .8), chip=.3, seed=11, **M)
    b = P('belly', 'spine', 260); b.block((0, -.01, 1.035), (.285, .215, .062), taper=(1.10, 1.08), chip=.26, seed=5, **K)
    h = P('hips', 'hips', 360); h.block((0, .0, .905), (.300, .220, .056), taper=(1.12, 1.05), chip=.24, seed=14, **K); h.block((0, .0, .815), (.105, .165, .070), taper=(1.7, 1.2), chip=.2, seed=15, **K)
    s = P('shoulder', 'clav', 520)
    s.block((.665, .02, 1.400), (.245, .240, .225), rot(0, 9, 3), taper=(.74, .80), chip=.34, seed=31, **M)
    s.block((.655, .02, 1.180), (.150, .165, .060), rot(0, 6, 0), taper=(1.3, 1.25), chip=.3, seed=33, **M)
    a = P('upperarm', 'arm', 240); a.block((.650, .03, 1.045), (.132, .145, .068), rot(0, -4, 0), taper=(.92, .92), chip=.26, seed=41, **M)
    f = P('forearm', 'fore', 380); f.block((.675, .0, .770), (.160, .175, .190), rot(5, -6, 0), taper=(.80, .84), chip=.26, seed=44, **M); f.block((.780, .0, .790), (.066, .125, .150), rot(5, -10, 0), taper=(.8, .8), chip=.3, seed=46, **M)
    g = P('fist', 'hand', 760, .0070); g.block((.690, -.035, .490), (.152, .150, .066), rot(6, -6, 0), taper=(.95, .95), chip=.26, seed=51, **M)
    for i, x in enumerate((.590, .660, .730, .798)):
        g.block((x, -.095, .398), (.0335, .080, .046), rot(12, -4, 0), chip=.22, seed=60 + i, k=.002, mirror=True); g.block((x, -.050, .322), (.0325, .080, .034), rot(-6, -4, 0), chip=.22, seed=70 + i, k=.002, mirror=True)
    g.block((.558, -.105, .420), (.040, .060, .080), rot(12, 14, 0), chip=.24, seed=80, k=.002, mirror=True)
    t = P('thigh', 'thigh', 300); t.block((.212, .0, .705), (.158, .178, .112), rot(-2, 5, 0), taper=(.90, .92), chip=.26, seed=91, **M)
    n = P('shin', 'shin', 380); n.block((.250, .0, .378), (.180, .195, .190), rot(1, 3, 0), taper=(.84, .86), chip=.28, seed=93, **M)
    o = P('foot', 'foot', 260); o.block((.272, -.035, .078), (.208, .260, .078), rot(0, 0, 4), taper=(.80, .82), chip=.22, seed=97, **M)
    # 頭: 上の平らな兜。くぼんだ目・四角い鼻・張った頬
    d = P('head', 'head', 1000, .0056)
    d.block((0, -.030, 1.800), (.172, .180, .140), taper=(.94, .94), chip=.16, seed=111, **K); d.block((0, -.034, 1.965), (.160, .172, .056), taper=(.90, .90), chip=.14, seed=112, **K)
    d.block((0, -.200, 1.908), (.140, .022, .018), chip=.2, seed=114, **K); d.block((.076, -.215, 1.850), (.050, .040, .025), rot(0, -10, 0), chip=.3, seed=115, k=.002, cut=True, mat='black', mirror=True)
    d.block((0, -.212, 1.812), (.027, .040, .080), rot(-8, 0, 0), taper=(.6, .5), chip=.2, seed=116, **K)
    d.block((.140, -.135, 1.745), (.034, .085, .095), rot(0, -4, 4), taper=(1.05, 1.0), chip=.2, seed=117, **M); d.block((0, -.200, 1.712), (.078, .030, .020), chip=.2, seed=118, **K)
    q = P('jaw', 'jaw', 200, .0056); q.block((0, -.150, 1.628), (.100, .085, .044), rot(-4, 0, 0), taper=(1.25, 1.1), chip=.2, seed=121, **K)
    e = P('eyes', 'head', 90, .0040); e.block((.076, -.190, 1.846), (.040, .014, .014), rot(0, -12, -3), chip=.3, seed=123, k=.001, mat='eye', mirror=True)
    return out


ENDS = {'shoulder': (-1,), 'upperarm': (-1, 1), 'forearm': (-1, 1), 'fist': (1,), 'thigh': (-1, 1), 'shin': (-1, 1), 'foot': (1,), 'belly': (-1, 1), 'hips': (-1, 1)}


def surface(part, P):
    """面取りの面にいるか / 板の端(継ぎ目側)までの近さ / 横の位置"""
    best = np.full(len(P), 9.); bev = np.zeros(len(P)); w = np.zeros(len(P)); u3 = np.zeros((len(P), 3)); d2 = np.full(len(P), 9.)
    for sh, _, _, cut in _built[part].items:
        if cut or hasattr(sh, 's'): continue          # 左右の写しは飛ばす(片側だけ見れば足りる)
        s = sh
        u = (P - s.c) @ s.R; v = np.stack([u @ n - o for n, o in s.pl]); m = v.max(0); a = v.argmax(0); t = np.abs(m); near = t < best
        d2 = np.where(near, best, np.minimum(d2, t)); bev = np.where(near, a >= 6, bev); u3 = np.where(near[:, None], u / s.h, u3); best = np.where(near, t, best)
    return bev, u3, d2


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    if part == 'eyes': return C
    if part == 'joints': return mix(C, col['golddeep'], .6 * ss(.45, .75, noise(P * 14)))
    Q = np.c_[np.abs(P[:, 0]), P[:, 1:]]; bev, u, d2 = surface(part, Q); x, y, z = Q.T
    C = mix(C, col['dark'], .45 * ss(.45, .75, noise(P * 3 + 3)) + .50 * ss(.0, .8, -N[:, 2]) + .25 * ss(.2, .9, N[:, 1]))
    C = mix(C, col['light'], bev * np.clip(.15 + .75 * ss(.0, .7, N[:, 2]) + .35 * ss(.3, .8, N[:, 0]), 0, .85) + .14 * (1 - bev) * ss(.4, .95, N[:, 2]))
    if part == 'chest': C = mix(C, col['light'], .9 * ss(.024, .017, np.abs(z - 1.425 - .36 * x)) * ss(-.1, -.16, y) * (x < .40))      # 鎖骨の明るい稜線
    g = np.zeros(len(P))
    for e in ENDS.get(part, ()):               # 板の端に差す金。角ほど太いくさび形
        wd = .05 + .20 * np.abs(noise(P * 5 + 7 * e) - .35) * 2 * ss(.2, .9, np.maximum(np.abs(u[:, 0]), np.abs(u[:, 1])) * noise(P * 3.1 + 11) * 2); g = np.maximum(g, ss(1 - wd, 1.02 - wd, u[:, 2] * e))
    if part in ('chest', 'fist', 'head', 'jaw'): g = np.maximum(g, ss(.014, .008, d2) * (part != 'head'))
    if part == 'chest':
        g = np.maximum(g, ss(.90, .93, -u[:, 2]) * ss(.35, .6, noise(P * 4))); g = np.maximum(g, ss(1, .6, x / np.interp(z, [1.08, 1.13, 1.20, 1.30, 1.42, 1.50], [.12, .055, .016, .030, .045, .01])) * (y < -.1))
        w = P + .03 * np.c_[noise(P * 7), noise(P * 7 + 5), noise(P * 7 + 11)]; g = np.maximum(g, ss(.010, .005, np.abs(noise(w * 2.6 + 20) - .5)) * ss(.05, .2, y))
    if part == 'head': g = np.maximum(ss(.014, .008, np.abs(x - .112)) * ss(.075, .065, np.abs(z - 1.745)), np.maximum(ss(.008, .004, np.abs(z - 1.733)) * (x < .08), ss(.008, .004, np.abs(z - 1.888 - .10 * (x - .07))) * (x > .035)) * 1.) * ss(-.12, -.16, y); g = np.maximum(g, ss(.008, .004, np.abs(z - 1.905)) * (y > .05))
    C = mix(C, col['golddeep'], ss(.05, .5, g)); return mix(C, col['gold'], ss(.4, .9, g))


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .15))
    return lambda q: (noise(q * 26) * .0014 + noise(q * 80) * .0006, np.ones(len(q)), noise(q * 50) * .5 + noise(q * 11) * .5, .30 + .16 * noise(q * 12))
