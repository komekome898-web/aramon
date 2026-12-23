"""機械樹竜トライドラ(プラントのSSR)。赤い目の光る鋼の球から、金と鋼の三つ首、金網の翼、かぎ爪の付いた触手が生える。"""
import numpy as np
import human as H
from sculpt import Part, rot, smoothstep as ss
from leaf_v1 import MOTION, BONE_R as LR

NAME = 'leaf_ssr'
CRISP = True
EXTRA = {'glow': .30, 'dim': .80, 'bound': 1.75}
PALETTE = {'skin': (140, 148, 170), 'steel': (140, 148, 170), 'steeld': (66, 72, 92), 'steell': (214, 222, 238), 'gold': (232, 176, 40), 'goldd': (146, 92, 16), 'goldl': (255, 232, 128), 'green': (58, 156, 66), 'greend': (20, 84, 40), 'red': (255, 34, 30), 'dark': (34, 34, 44), 'fout': (226, 166, 40), 'finn': (226, 166, 40), 'white': (250, 246, 232), 'mouth': (120, 20, 24)}
SHADE = (.42, .42, .48)
C0 = np.array([0, 0, .80]); R0 = .36
BONES = {'hips': (None, (0, 0, .50), (0, 0, .76)), 'spine': ('hips', (0, 0, .76), (0, 0, 1.08)), 'jaw': ('hips', (0, -.24, .46), (0, -.36, .42)),
         'crest1': ('spine', (0, .02, 1.10), (0, .09, 1.40)), 'crest2': ('crest1', (0, .09, 1.40), (0, -.06, 1.76)), 'ear1L': ('spine', (.15, .02, 1.08), (.36, .08, 1.30)), 'ear2L': ('ear1L', (.36, .08, 1.30), (.44, -.06, 1.70)),
         'armL': ('spine', (.30, .10, .90), (.66, .16, 1.04)), 'foreL': ('armL', (.66, .16, 1.04), (1.10, .16, 1.24)),
         'thighL': ('hips', (.14, .12, .46), (.42, .22, .40)), 'shinL': ('thighL', (.42, .22, .40), (.60, .26, .16)), 'footL': ('shinL', (.60, .26, .16), (.80, .30, .06)), 'fthighL': ('hips', (.12, -.12, .44), (.34, -.24, .38)), 'fshinL': ('fthighL', (.34, -.24, .38), (.46, -.32, .15)), 'ffootL': ('fshinL', (.46, -.32, .15), (.62, -.42, .05))}
BONE_R = {**LR, 'crest1': .09, 'crest2': .12, 'ear1': .09, 'ear2': .12, 'thigh': .09, 'fthigh': .09, 'shin': .07, 'fshin': .07}
TEXEL = {'core': 1.7, 'head': 1.8, 'mechhead': 1.8, 'eyes': 1.6}
NECK = [(.13, .02, 1.06, .085), (.24, .07, 1.17, .080), (.36, .08, 1.31, .074), (.375, .035, 1.46, .066), (.40, -.02, 1.60, .060), (.435, -.05, 1.70, .062)]
NECK0 = [(0, .02, 1.10, .090), (0, .07, 1.26, .080), (0, .095, 1.42, .074), (0, .05, 1.58, .068), (0, -.02, 1.72, .066)]


def head(p, e, c, R, s, mats, mirror):
    """竜の頭: 長い鼻先・開いた口・後ろへ流れる角"""
    m, h = mats; c = np.array(c); at = lambda x, y, z: c + R @ (np.array([x, y, z]) * s); kw = dict(mat=m, mirror=mirror); half = not mirror; sg = (1,) if half else (1, -1); kh = dict(mirror=True) if half else dict(mirror=mirror)
    p.ball(at(0, 0, 0), np.array([.085, .100, .080]) * s, R, k=.02, **kw); p.chain([(*at(0, -.06, .012), .064 * s), (*at(0, -.15, .0), .048 * s), (*at(0, -.235, -.010), .034 * s)], n=4, k=.02, **kw); p.chain([(*at(0, -.05, -.060), .050 * s), (*at(0, -.13, -.085), .032 * s), (*at(0, -.200, -.095), .020 * s)], n=4, k=.012, **kw)
    for g in sg:
        p.chain([(*at(g * .02, -.17, .042), .012 * s), (*at(g * .052, -.085, .070), .022 * s), (*at(g * .075, .0, .085), .018 * s)], n=3, k=.010, mat=m, **kh); p.chain([(*at(g * .045, .02, .070), .030 * s), (*at(g * .085, .09, .150), .024 * s), (*at(g * .080, .14, .260), .014 * s), (*at(g * .055, .13, .350), .002)], n=5, k=.010, mat=h, **kh)
        e.ball(at(g * .058, -.082, .040), np.array([.018, .026, .012]) * s, R, k=.001, mat='red', **kh); p.ball(at(g * .020, -.262, .006), np.full(3, .008 * s), k=.004, cut=True, mat='dark', **kh)
        for y, z, l in ((.05, .02, .10), (.05, -.03, .09), (.03, -.07, .07)): p.cone(at(g * .065, y, z), at(g * (.065 + l), y + l * .9, z + .01), .024 * s, .002, k=.008, mat=h, **kh)
        for y in (-.105, -.150, -.195, -.225): p.cone(at(g * .030, y, -.030), at(g * .031, y - .004, -.062), .009 * s, .001, k=.001, mat='white', **kh)


def parts():
    b = Part('core', voxel=.0098, tris=2600); b.bones = ['hips', 'spine']; b.soft = .002; b.ball(C0, (R0,) * 3, k=.02, mat='steel'); b.ball(C0, (R0 + .012, R0 + .012, .028), k=.004, cut=False, mat='steeld')
    for i in range(3): b.ball(C0 + [0, 0, .06 + .0 * i], (R0 - .02,) * 3, k=.004, mat='steel')
    b.block((0, -.300, 1.02), (.10, .05, .055), rot(-32), taper=(.7, .7), chip=.2, k=.004, mat='steell'); b.block((0, -.300, .56), (.085, .05, .040), rot(28), taper=(.7, .7), chip=.2, seed=4, k=.004, mat='steel')
    b.cone((.28, .02, .90), (.42, .04, .94), .085, .070, k=.006, mat='steel', mirror=True); b.cone((.40, -.02, .94), (.40, -.075, .94), .050, .050, k=.003, mat='steeld', mirror=True)
    b.cone((0, .33, .80), (0, .40, .80), .150, .140, k=.004, mat='steeld'); b.cone((0, .37, .80), (0, .46, .80), .105, .105, k=.004, cut=True, mat='dark'); b.box((0, .37, .80), (.052, .03, .052), round=.006, k=.002, mat='green')
    for a in (-90, -38, 14): q, s = np.cos(np.radians(a)), np.sin(np.radians(a)); p, u = np.array([.25 * q, .25, .80 + .25 * s]), np.array([q * .6, .75, s * .5]); u /= np.linalg.norm(u); b.cone(p, p + u * .13, .058, .058, k=.004, mat='steel', mirror=abs(q) > .1); b.cone(p + u * .11, p + u * .15, .066, .066, k=.002, mat='steel', mirror=abs(q) > .1); b.cone(p + u * .12, p + u * .20, .044, .044, k=.002, cut=True, mat='dark', mirror=abs(q) > .1)
    for x, y in ((.13, .02), (0, .02)): b.cone((x, y, 1.05), (x * 1.1, y + .01, 1.14), .108, .098, k=.004, mat='steeld', mirror=x > 0)
    n = Part('necks', voxel=.0080, tris=2100); n.bones = ['spine', 'ear1', 'ear2']; n.soft = .002; n.chain(NECK, n=7, k=.012, mat='gold', mirror=True)
    m = Part('mechneck', voxel=.0080, tris=1200); m.bones = ['spine', 'crest1', 'crest2']; m.soft = .002; m.chain(NECK0, n=6, k=.012, mat='steeld'); a = np.array(NECK0); t = np.linspace(.15, 3.85, 12)
    for i in t: p = np.array([np.interp(i, range(5), a[:, j]) for j in range(4)]); m.ball(p[:3], (p[3] + .012, p[3] + .012, .020), rot(np.interp(i, [0, 1.5, 2.5, 4], [-14, -6, 18, 26])), k=.004, mat='steel')
    for x, y in ((.075, .05),): m.chain([(x, y, 1.20, .014), (x + .02, y + .09, 1.40, .014), (x, y + .02, 1.62, .014), (.06, .02, 1.74, .012)], n=6, k=.004, mat='dark', mirror=True)
    h, e = Part('head', voxel=.0066, tris=1700, bone='ear2'), Part('eyes', voxel=.0044, tris=240); h.soft = .002; e.bones = ['ear2', 'crest2']; head(h, e, (.440, -.075, 1.745), rot(10, 0, 26), 1.02, ('gold', 'goldl'), True)
    q = Part('mechhead', voxel=.0066, tris=1300, bone='crest2'); q.soft = .0015; head(q, e, (0, -.055, 1.800), rot(14), 1.06, ('steel', 'steell'), False); q.block((0, -.10, 1.875), (.045, .075, .022), rot(14), chip=.2, k=.003, mat='steel'); q.cone((0, -.09, 1.88), (0, -.02, 2.02), .020, .004, k=.004, mat='red'); q.cone((.095, -.03, 1.80), (.125, -.03, 1.80), .032, .032, k=.003, mat='steeld', mirror=True)
    w = Part('spars', voxel=.0076, tris=1300); w.bones = ['arm', 'fore']; w.soft = .0015; o = np.array([.40, .08, .94])
    for i, (x, z, r) in enumerate(SPAR): e_ = np.array([x, .16, z]); u = (e_ - o) / np.linalg.norm(e_ - o); L = np.linalg.norm(e_ - o); w.cone(o, o + u * L * .72, r, r * .7, k=.004, mat='steeld', mirror=True); w.cone(o + u * L * .66, o + u * L * .74, r * 1.15, r * 1.15, k=.002, mat='steel', mirror=True); w.cone(o + u * L * .74, o + u * L * 1.02, r * 1.05, .002, k=.002, mat='steell', mirror=True)
    w.ball(o, (.060, .060, .060), k=.006, mat='steel', mirror=True)
    r = Part('tentacles', voxel=.0084, tris=1900); r.bones = ['hips', 'thigh', 'shin', 'fthigh', 'fshin']; r.soft = .002
    r.chain([(.10, .10, .50, .075), (.22, .16, .36, .066), (.38, .21, .40, .062), (.52, .25, .30, .058), (.60, .26, .18, .054)], n=7, k=.02, mat='gold', mirror=True); r.chain([(.08, -.10, .48, .075), (.18, -.17, .33, .066), (.31, -.23, .38, .062), (.42, -.29, .28, .058), (.46, -.32, .17, .054)], n=7, k=.02, mat='gold', mirror=True)
    c = Part('claws', voxel=.0070, tris=1700); c.bones = ['foot', 'ffoot', 'shin', 'fshin']; c.soft = .0015
    for p, d in ((np.array([.60, .26, .18]), np.array([.78, .16, -.42])), (np.array([.46, -.32, .17]), np.array([.62, -.42, -.40]))):
        d = d / np.linalg.norm(d); s = np.cross(d, [0, 0, 1]); s /= np.linalg.norm(s); u = np.cross(s, d); c.cone(p - d * .02, p + d * .10, .066, .062, k=.004, mat='steel', mirror=True); c.cone(p + d * .085, p + d * .125, .072, .050, k=.003, mat='steeld', mirror=True); c.cone(p + d * .11, p + d * .19, .026, .020, k=.002, mat='red', mirror=True)
        for g in (0, 120, 240): a = np.radians(g + 30); v2 = s * np.cos(a) + u * np.sin(a); c.chain([(*(p + d * .10 + v2 * .035), .022), (*(p + d * .17 + v2 * .072), .020), (*(p + d * .24 + v2 * .055), .013), (*(p + d * .29 + v2 * .028), .002)], n=3, k=.004, mat='steel', mirror=True)
    return [b, n, m, h, e, q, w, r, c]


SPAR = [(1.16, 1.44, .026), (1.14, 1.20, .022), (1.02, 1.00, .020), (.84, .82, .018)]


def sheets():
    o = (.42, .10, .94); out = []
    for (x0, z0, _), (x1, z1, _) in zip(SPAR[:-1], SPAR[1:]): m = lambda x, z, f: (.42 + (x - .42) * f, .10 + .05 * f, .94 + (z - .94) * f); out.append(dict(name='net', a=[o, m(x0, z0, .45), m(x0, z0, .86)], b=[o, m(x1, z1, .45), m(x1, z1, .86)], top=None, scallop=.24, sag=.01, res=(6, 6), out='fout', inn='finn', facing=(0, 1, 0), bones=['arm', 'fore']))
    return out


def displace(part, P, N): return np.zeros(len(P))


def near(P, line, n=60): a = np.array(line); t = np.linspace(0, len(a) - 1, n); L = np.stack([np.interp(t, range(len(a)), a[:, i]) for i in range(3)], 1); Q = np.c_[np.abs(P[:, 0]), P[:, 1:]]; i = ((Q[:, None] - L[None]) ** 2).sum(2).argmin(1); return t[i], Q - L[i]


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; st = np.linalg.norm(C - col['steel'], axis=1) < .15
    def steel(C): C = mix(C, col['steell'], .55 * ss(.35, .9, N[:, 2]) + .35 * ss(.56, .66, noise(P * [5, 5, 12]))); return mix(C, col['steeld'], .75 * ss(-.05, -.8, N[:, 2]))
    if part == 'core':
        C = np.where(st[:, None], steel(C), C); q = P - C0; a = np.arctan2(q[:, 0], -q[:, 1]); ln = np.minimum(np.abs(q[:, 2] - .20), np.abs(q[:, 2] + .19)); sg = np.abs((np.abs(a) * 5 / np.pi) % 1 - .5) * .36; on = (np.abs(q[:, 2]) < .19) & (np.abs(a) > 1.0); C = mix(C, col['dark'], .85 * ss(.0060, .0035, np.minimum(ln, np.where(on, sg, 1))) * st); C = mix(C, k((230, 40, 40)), 1. * ((np.abs(a) > 2.2) & (np.abs(a) < 2.55) & (np.abs(q[:, 2] - .245) < .022) & (np.sin(a * 60) > 0)))
        t = np.clip(x / .27, 0, 1); lo, hi = .690 + .165 * t ** 2.2, .845 + .045 * t ** 1.5; d = np.minimum(z - lo, hi - z) * (y < -.1) - .2 * (y >= -.1); d = np.minimum(d, .27 - x)                       # 笑う形に光る目(球の面に描く)
        C = mix(C, col['dark'], ss(-.018, -.014, d)); C = mix(C, k((120, 4, 14)), ss(-.002, .002, d)); C = mix(C, col['red'], ss(.004, .030, d)); C = mix(C, k((255, 214, 190)), .95 * ss(.10, .0, np.hypot(x * .8, (z - .775) * 1.9)) * ss(.01, .03, d)); C = mix(C, k((255, 120, 110)), .6 * (np.abs(d - .010) < .003))
        return mix(C, k((190, 255, 200)), .9 * ((np.abs(np.sin(x * 150)) > .9) | (np.abs(np.sin(z * 150)) > .9)) * (np.linalg.norm(C - col['green'], axis=1) < .1))
    if part == 'visor': return mix(C, k((255, 220, 190)), .9 * ss(.115, .02, np.hypot(x, (z - .805) * 2.2)))
    if part in ('necks', 'tentacles'):
        T, d = near(P, NECK) if part == 'necks' else (np.zeros(len(P)), P * 0); f = d[:, 1] < .01 if part == 'necks' else np.zeros(len(P), bool); bk = ss(-.004, .010, d[:, 1]) * (part == 'necks'); C = mix(C, col['green'], bk); g = np.abs(np.sin((z + x) * 82) * np.sin((z - x + y * 1.4) * 82)); C = C * (1 - .45 * ss(.35, .10, g))[:, None]; C = mix(C, k((160, 230, 110)), .4 * ss(.75, .95, g) * bk); C = mix(C, col['goldl'], .55 * ss(.7, .95, g) * (1 - bk)); C = mix(C, col['goldd'], .9 * ss(.30, .10, (T * 6) % 1) * ss(-.030, -.045, d[:, 1]) * (part == 'necks')); return mix(C, col['goldl'], .7 * ss(.6, .8, (T * 6) % 1) * ss(-.030, -.045, d[:, 1]) * (part == 'necks'))
    if part == 'head': g = (C[:, 0] > .7) & (C[:, 2] < .7); C = mix(C, col['goldd'], (.7 * ss(.54, .62, noise(P * 26)) + .5 * ss(.1, -.7, N[:, 2])) * g); C = mix(C, col['goldl'], .7 * ss(.4, .9, N[:, 2]) * g); return C
    if part == 'eyes': return mix(C, k((255, 200, 170)), .7 * ss(.6, .95, N[:, 2]))
    C = np.where(st[:, None], steel(C), C)
    if part == 'mechhead': C = mix(C, col['dark'], .8 * ss(.0028, .0016, np.abs(np.abs(x - .035) - .0)) * (y < -.10) * st)
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'visor': .08, 'eyes': .08, 'necks': .42, 'tentacles': .42, 'head': .36}.get(part, .24)
    return lambda q: (noise(q * 40) * .0008, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r))


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); g = np.minimum(np.abs(np.sin((P[:, 0] + P[:, 2]) * 72)), np.abs(np.sin((P[:, 0] - P[:, 2]) * 72))); c = np.tile(base, (len(P), 1)); return mix(mix(c, col['goldd'], .85 * ss(.30, .55, g)), col['goldl'], .7 * ss(.20, .08, g)), lambda q: noise(q * 40) * .001, np.full(len(P), .5)
