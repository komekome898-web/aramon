"""氷獄竜グラキエス(ドラゴンのSSR)。氷を切り出したような体と、青から紫へ移る腹。形はドラゴンを元にする。"""
import numpy as np
import fire_v1 as B
from sculpt import Part, rot, smoothstep as ss
from fire_v1 import MOTION, BONES, BONE_R, BONE_XF, HEAD, belly_mask, displace

NAME = 'glacies_ssr'
EXTRA = {'glow': .06}
PALETTE = B.PALETTE
PALETTE.update({'skin': (118, 150, 194), 'dark': (62, 90, 142), 'belly': (72, 140, 248), 'claw': (120, 240, 238), 'horn': (150, 178, 212), 'gold': (112, 84, 222), 'spine': (214, 232, 248), 'mouth': (40, 92, 160), 'tongue': (150, 206, 244), 'eye': (64, 220, 232), 'black': (18, 40, 92),
                'wing_out': (206, 222, 242), 'wing_in': (92, 170, 246), 'fin': (120, 226, 240), 'pale': (206, 224, 246)})
SHADE = (.42, .52, .72)
TEXEL = B.TEXEL
_cell = {}


def parts():
    out = B.parts(); h = next(p for p in out if p.name == 'head')
    h.items = [i for i in h.items if i[2] != 'horn']; out = [p for p in out if p.name not in ('spines', 'tailblade')]
    h.block((0, -.20, 1.925), (.150, .145, .065), rot(-14, 0, 0), taper=(.62, .7), chip=.5, seed=2, k=.035, mat='horn')          # 兜のような額
    h.block((0, -.18, 2.045), (.105, .090, .125), rot(-16, 0, 0), taper=(.06, .06), chip=.12, seed=4, k=.030, mat='horn')
    h.chain([(.07, -.20, 1.925, .062), (.16, -.165, 1.940, .046), (.265, -.11, 1.985, .004)], n=2, k=.03, mat='horn', mirror=True)
    t = Part('tailtip', voxel=.0060, tris=200, bone='tail5'); t.chain([(0, 1.42, .34, .036), (0, 1.60, .43, .030), (0, 1.80, .58, .018), (0, 1.96, .74, .002)], n=5, k=.02, mat='gold'); out.append(t)
    b = next(p for p in out if p.name == 'body')
    for c, r, R in (((.335, -.02, .70), (.115, .155, .16), rot(24, -14, 0)), ((.375, .02, 1.40), (.10, .10, .10), rot(0, 20, 0)), ((.525, .03, 1.02), (.066, .090, .080), rot(40, 0, 0))): b.block(c, r, R, chip=.75, seed=7, k=.03, mirror=True)
    return out


def sheets():
    out = B.sheets()
    for s in out:
        if s['name'].startswith('fin'): s['out'] = s['inn'] = 'fin'
    return out


def crystal(part, P, N):
    """切り子の面。表面の点を中心に選び、その接平面で削った多面体として扱う(中心の点, 向き, 明るさ)"""
    if part not in _cell:
        from scipy.spatial import cKDTree
        g = np.random.default_rng(5); r = .115 if part == 'body' else .060; ix = g.permutation(len(P))[:30000]; keep = []; left = np.ones(len(ix), bool); Q = P[ix]; T = cKDTree(Q)
        for i in range(len(ix)):
            if left[i]: keep.append(ix[i]); left[T.query_ball_point(Q[i], r)] = False
        _cell[part] = (P[keep], N[keep], g.random(len(keep)), cKDTree(P[keep]))
    return _cell[part]


def cut(part, q):
    c, n, t, T = _cell[part]; _, i = T.query(q, k=min(12, len(c)), workers=-1); h = np.einsum('ijk,ijk->ij', n[i], c[i] - q[:, None]); h = np.where(np.einsum('ijk,ik->ij', n[i], n[i[:, 0]]) < .5, 9, h); o = np.sort(h, 1); a = h.argmin(1); r = np.arange(len(q))
    return np.clip(o[:, 0], -.03, .02), t[i[:, 0]], n[i[:, 0]]


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('body', 'head', 'jaw', 'wingbone'):
        crystal(part, P, N); _, f, n = cut(part, P); lit = n @ [.35, -.35, .8] + .5 * (f - .5); C = mix(C, col['dark'], .80 * ss(.25, -.55, lit)); C = mix(C, col['pale'], .60 * ss(.45, .95, lit))
    if part == 'body':
        C = mix(C, col['dark'], .65 * ss(.42, .30, z) * ss(.26, .12, z) * ss(.45, .3, y)); m = belly_mask(P, N) * (y < .25); zz = [.66, .80, .95, 1.10, 1.30, 1.55]
        b = np.stack([np.interp(z, zz, [c[k] / 255 for c in ((232, 196, 252), (190, 130, 250), (128, 84, 240), (82, 104, 244), (62, 146, 250), (84, 178, 252))]) for k in range(3)], 1); s = (z - .10 * (x / .15) ** 2 * .35) / .078 % 1; b = mix(b, col['pale'], .35 * ss(.85, 1, s)); C = C + (b - C) * m[:, None]
        t = ss(.25, .5, y) * ss(.05, -.5, N[:, 2]); C = mix(C, np.array([128, 74, 222]) / 255, .9 * t); C = mix(C, np.array([90, 96, 226]) / 255, .8 * ss(1.1, 1.5, y))
    elif part == 'head': C = mix(C, col['fin'], .5 * ss(1.755, 1.735, z) * ss(-.12, -.2, y)); C = mix(C, col['pale'], .6 * ss(2.0, 2.2, z))
    elif part == 'eyes':
        r = np.sqrt((.8 * (x - .088) + .6 * (y + .322)) ** 2 + (z - 1.826) ** 2); C = mix(C, np.array([20, 110, 190]) / 255, ss(.010, .024, r)); C = mix(C, col['black'], (np.abs(.8 * (x - .088) + .6 * (y + .322)) < .0065) * (np.abs(z - 1.826) < .022) * 1.)
    elif part.startswith('claws'): C = mix(C, col['pale'], .4 * ss(.3, .9, N[:, 2]))
    return C


def detail(part, HP, HN, Scales, noise):
    r = .14 if part == 'eyes' else .22
    if part in ('body', 'head', 'jaw', 'wingbone'):
        crystal(part, HP, HN); k = .6 if part == 'body' else 0; return lambda q: (cut(part, q)[0] * k + noise(q * 60) * .0006, np.ones(len(q)), noise(q * 16), .36 + .14 * noise(q * 10))
    return lambda q: (noise(q * 9) * .006 + noise(q * 60) * .0007, np.ones(len(q)), noise(q * 16), r + .14 * noise(q * 10))


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); w = np.array(PALETTE['pale']) / 255; d = np.array(PALETTE['dark']) / 255
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    ray = ss(.16, .02, np.abs(np.sin(u * np.pi * 2.5 + .3 * noise(P * 5)))); c = mix(c, w, .55 * ray + (.75 if side == 'in' else .35) * ss(.45, .9, v)); c = mix(c, d, .45 * ss(.12, .0, np.minimum(u, 1 - u)) + .25 * ss(.5, .8, noise(P * 6)))
    return c, lambda q: noise(q * 12) * .008, np.full(len(P), .24)
