"""ラガモッチー(モッチーのSSR)。ドレッドヘアに緑の眼鏡、黒いタンクトップ。形と動きはモッチーを元にする。"""
import numpy as np
import mocchi_v1 as B
from sculpt import Part, smoothstep as ss
from mocchi_v1 import MOTION, sheets

NAME = 'mocchi_ssr'
PALETTE = B.PALETTE
PALETTE.update({'skin': (208, 146, 98), 'deep': (156, 92, 56), 'pale': (226, 170, 120), 'leaf': (98, 178, 84), 'leafd': (40, 104, 48), 'leafl': (148, 214, 120), 'beak': (244, 198, 104), 'beakd': (204, 132, 52), 'nail': (240, 196, 156), 'eye': (34, 18, 14),
                'hair': (62, 48, 42), 'band': (240, 184, 44), 'frame': (46, 136, 62), 'shirt': (50, 43, 42)})
SHADE = (.48, .34, .30)
BONES = {**B.BONES, 'ear1L': ('head', (.42, .06, 1.78), (.58, .10, 1.20)), 'ear2L': ('ear1L', (.58, .10, 1.20), (.72, .12, .62))}
BONE_R = {**B.BONE_R, 'ear1': .16, 'ear2': .16}
TEXEL = {**B.TEXEL, 'locks': .8, 'frame': 1.0}
LOCKS = [((.30, -.20, 1.90), (.440, -.215, 1.62), (.505, -.235, 1.25), (.530, -.240, .90)), ((.32, -.06, 1.93), (.500, -.110, 1.60), (.590, -.170, 1.15), (.640, -.215, .74)), ((.33, .05, 1.94), (.530, .010, 1.60), (.690, .035, 1.10), (.790, .045, .60)),
         ((.33, .12, 1.92), (.530, .120, 1.58), (.690, .150, 1.02), (.860, .150, .54)), ((.33, .18, 1.90), (.500, .230, 1.55), (.620, .270, 1.00), (.740, .260, .42)), ((.32, .24, 1.86), (.450, .320, 1.50), (.520, .385, .95), (.600, .370, .46))]


def leaf(P):
    """葉の甲。額側の縁を、真ん中が低い帽子のつばの形にする"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; a = np.arctan2(y, z - 1.52); s = np.where(z > 1.52, .35 + a * .42, 1.01 + (1.52 - z))
    w = np.interp(s, [-.1, .05, .2, .5, 1.0, 1.5, 1.85, 2.08, 2.2], [.36, .355, .33, .30, .29, .325, .27, .10, .0]); e = np.minimum(np.minimum(w - x, (s - (-.035 + 2.0 * x * x)) * .9), 2.16 - s); e = np.where((y < 0) & (z <= 1.52), -1, e)
    return ss(.0, .022, e), ss(.0, .02, e) * ss(.085, .050, e), s


B.leaf = leaf


def parts():
    out = B.parts(); h = Part('locks', voxel=.0085, tris=3000); h.bones = ['ear1', 'ear2', 'head']; h.soft = .0022
    for i, q in enumerate(LOCKS):
        a = np.array(q); t = np.linspace(0, 3, 15); c = np.stack([np.interp(t, range(4), a[:, k]) for k in range(3)], 1); c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4
        h.chain([(*p, .050) for p in c], n=2, k=.012, mat='hair', mirror=True); d = c[-1] - c[-3]; d /= np.linalg.norm(d); e = c[-1]
        h.cone(e - d * .17, e - d * .055, .062, .062, k=.002, mat='band', mirror=True)
        if i % 2 == 0: m = c[8 + i // 2]; u = c[9 + i // 2] - m; u /= np.linalg.norm(u); h.cone(m - u * .05, m + u * .05, .062, .062, k=.002, mat='band', mirror=True)
    b = Part('brim', voxel=.0080, tris=420, bone='head'); b.chain([(0, -.385, 1.825, .050), (.14, -.362, 1.850, .050), (.26, -.285, 1.925, .046), (.325, -.150, 1.985, .036), (.335, .0, 1.985, .020)], n=5, k=.02, mat='leafl', mirror=True)
    g = Part('frame', voxel=.0058, tris=900, bone='head'); zt, zb = 1.752, 1.572
    L = [(.075, -.500, zt), (.20, -.478, zt + .006), (.34, -.418, zt + .006), (.455, -.320, zt), (.462, -.310, 1.665), (.435, -.335, zb), (.33, -.425, zb - .006), (.20, -.478, zb - .004), (.095, -.500, zb + .010), (.075, -.500, zt)]
    for p, q in zip(L[:-1], L[1:]): g.cone(p, q, .0165, .0165, k=.008, mat='frame', mirror=True)
    g.chain([(0, -.508, 1.715, .015), (.075, -.500, 1.722, .015)], n=2, k=.01, mat='frame', mirror=True); g.chain([(.455, -.318, 1.725, .020), (.505, -.18, 1.725, .015), (.520, .02, 1.715, .012)], k=.01, mat='frame', mirror=True)
    return out + [h, b, g]


def shirt(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; arm = np.min([np.linalg.norm(np.c_[x, y, z] - np.array(q), axis=1) - r for q, r in [((np.interp(t, [0, 1, 2, 3], [.40, .50, .595, .655]), np.interp(t, [0, 1, 2, 3], [0, 0, -.02, -.06]), np.interp(t, [0, 1, 2, 3], [1.17, 1.05, .88, .70])), .150) for t in np.linspace(0, 3, 13)]], 0)
    neck = np.where(y < 0, 1.115 + .95 * x * x, 1.24); e = np.minimum(np.minimum(neck - z, z - .555), arm); return ss(.0, .010, e), ss(.030, .022, e) * ss(.014, .020, e)


def displace(part, P, N): return B.displace(part, P, N) + (.012 * shirt(P)[0] * (1 - leaf(P)[0]) if part == 'body' else 0)


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; lens = ss(.0, .008, np.minimum(np.minimum(x - .085, .455 - x), np.minimum(z - 1.575, 1.750 - z))) * (y < -.15)
    if part == 'locks': return np.where((C[:, 0] > .6)[:, None], mix(C, np.array([176, 112, 16]) / 255, .45 * ss(.5, .75, noise(P * 26))), C * (.65 + .75 * noise(P * 30))[:, None])
    if part in ('brim', 'frame'): return mix(C, col['leafd'], .45 * ss(.1, .9, -N[:, 2]))
    C = B.paint(part, P, N, C, noise)
    if part == 'eyes': return mix(C, np.array([90, 190, 90]) / 255, .10 * lens)
    if part == 'body':
        t, line = shirt(P); t = t * (1 - leaf(P)[0]); s = mix(np.tile(col['shirt'], (len(P), 1)), np.array([24, 20, 22]) / 255, .8 * ss(.5, .75, noise(P * [4, 4, 9]))); s = mix(s, np.array([92, 82, 80]) / 255, .7 * line + .3 * ss(.40, .2, noise(P * [4, 4, 9]))); C = C + (s - C) * t[:, None]
        C = mix(C, np.array([62, 128, 66]) / 255, .72 * lens); C = mix(C, np.array([150, 214, 140]) / 255, .6 * lens * ss(.03, .01, np.abs((x - .27) - (z - 1.66) * .8 - .10)))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'locks': return lambda q: (noise(q * [36, 36, 26]) * .011 + noise(q * 90) * .004, .6 + .4 * noise(q * [36, 36, 26]), noise(q * 40), np.full(len(q), .62))
    if part in ('brim', 'frame'): return lambda q: (noise(q * 40) * .0008, np.ones(len(q)), noise(q * 16), np.full(len(q), .28))
    return B.detail(part, HP, HN, Scales, noise)
