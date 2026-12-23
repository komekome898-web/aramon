"""岩窟番長ゴウラ(ゴーレムのSSR)。石の体に、すその破れた長い学ランと学帽。黒いたてがみを背負い、下駄をはく。"""
import numpy as np
import rock_v1 as B
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss
from rock_v1 import MOTION, BONES as RB, sheets, displace

NAME = 'rock_ssr'
CRISP = True
EXTRA = {'glow': .32, 'dim': .74, 'bound': 1.6}
PALETTE = B.PALETTE
PALETTE.update({'skin': (186, 170, 134), 'dark': (112, 98, 76), 'light': (222, 208, 170), 'core': (70, 62, 52), 'navy': (36, 38, 92), 'navyd': (18, 18, 50), 'purple': (128, 36, 130), 'hair': (32, 32, 34), 'gold': (240, 196, 72), 'belt': (34, 30, 36), 'wood': (146, 108, 58), 'woodd': (92, 64, 34), 'white': (246, 244, 238)})
SHADE = (.46, .42, .46)
BONES = {**RB, 'cape1': ('chest', (0, .28, 1.30), (0, .36, .85)), 'cape2': ('cape1', (0, .36, .85), (0, .46, .35)), 'skirtL': ('hips', (.30, .10, .95), (.50, .14, .30)), 'hair1': ('chest', (0, .30, 1.55), (0, .42, 1.15)), 'hair2': ('hair1', (0, .42, 1.15), (0, .44, .80))}
BONE_R = {**B.BONE_R, 'cape1': .35, 'cape2': .35, 'skirt': .3, 'hair1': .35, 'hair2': .3}
TEXEL = {'head': 2.6, 'body': 1.1}
COAT = [(1.58, .30, .20, .03), (1.50, .46, .265, .03), (1.30, .42, .275, .03), (1.05, .37, .265, .03), (.80, .43, .31, .04), (.50, .55, .38, .06), (.24, .64, .44, .07)]


def parts():
    base = {p.name: p for p in B.parts()}; out = [base['forearm'], base['fist']]
    b = Part('body', voxel=.0105, tris=2300); b.soft = .003; b.bones = ['hips', 'spine', 'chest', 'neck']
    H.stack(b, [(1.60, .20, .15, .02), (1.50, .40, .19, .02), (1.30, .36, .20, .02), (1.08, .29, .18, .02), (.92, .29, .19, .02)], n=16, k=.05); b.ball((.130, -.130, 1.420), (.135, .085, .110), rot(0, 0, -8), k=.018, mirror=True)
    for z, w in ((1.265, .078), (1.165, .074), (1.070, .068)): b.ball((.074, -.165, z), (w, .045, .046), k=.012, mirror=True); b.ball((.205, -.125, z + .01), (.060, .050, .040), rot(0, 0, 20), k=.014, mirror=True)
    b.chain([(0, .0, 1.60, .105), (0, -.03, 1.72, .098)], k=.04); b.chain([(.03, -.10, 1.56, .03), (.085, -.07, 1.68, .03)], k=.02, mirror=True)
    p = Part('pants', voxel=.0105, tris=1700); p.soft = .004; p.bones = ['hips', 'thigh', 'shin']; H.stack(p, [(.99, .285, .195, .02), (.86, .30, .21, .02)], n=6, mat='navy'); p.chain([(.165, .02, .86, .165), (.215, .0, .60, .150), (.245, .01, .38, .150), (.270, .01, .20, .165)], k=.04, mat='navy', mirror=True); p.cone((.272, .01, .20), (.275, .01, .10), .125, .170, k=.004, cut=True, mat='navyd', mirror=True)
    for i in range(11): a = i * 2 * np.pi / 11; c, s = np.cos(a), np.sin(a); p.cone((.270 + .135 * c, .01 + .135 * s, .20), (.275 + .160 * c, .01 + .160 * s, .115 - .03 * (i % 2)), .042, .004, k=.012, mat='navy', mirror=True)
    H.stack(p, [(1.005, .292, .202, .02), (.965, .294, .204, .02)], n=4, mat='belt', k=.004); p.box((0, -.198, .985), (.062, .016, .040), round=.006, k=.003, mat='gold'); p.box((0, -.212, .985), (.040, .014, .022), round=.004, k=.002, cut=True, mat='belt')
    c = Part('coat', voxel=.0125, tris=3600); c.soft = .003; c.bones = ['chest', 'spine', 'clav', 'skirt', 'cape1', 'cape2']; H.stack(c, COAT, n=34, mat='navy', k=.03)
    for i in range(14): a = np.radians(-62 + i * 11.5); q, s = np.cos(a), np.sin(a); L = (.17, .11, .20, .13)[i % 4]; c.cone((.60 * q, .07 + .41 * s, .30), (.68 * q, .075 + .47 * s, .24 - L), .078, .004, k=.025, mat='navy', mirror=True)
    for i in range(7): a = np.radians(-50 + i * 23); q, s = np.cos(a), np.sin(a); c.chain([(.38 * q, .03 + .27 * s, 1.0, .02), (.50 * q, .055 + .35 * s, .62, .034), (.63 * q, .07 + .43 * s, .26, .045)], n=4, k=.05, mat='navy', mirror=True)
    H.stack(c, COAT, n=34, mat='purple', k=.01, d=-.034, cut=True); c.cone((0, -.30, 1.62), (0, -.50, .10), .165, .43, k=.012, cut=True, mat='purple'); c.box((0, 0, .02), (1, 1, .055), k=.01, cut=True, mat='purple')
    c.chain([(.115, -.165, 1.555, .030), (.155, -.10, 1.65, .034), (.165, .02, 1.70, .034), (.10, .12, 1.72, .034), (0, .14, 1.72, .034)], n=5, k=.016, mat='navy', mirror=True)          # 立てたえり
    v = Part('sleeve', voxel=.0110, tris=1300); v.soft = .003; v.bones = ['clav', 'arm']; v.chain([(.40, .03, 1.45, .150), (.56, .03, 1.38, .160), (.61, .035, 1.22, .146), (.625, .035, 1.06, .155)], k=.03, mat='navy', mirror=True); v.chain([(.624, .035, 1.075, .166), (.628, .033, 1.015, .170)], k=.006, mat='navy', mirror=True); v.cone((.625, .034, 1.03), (.635, .03, .94), .14, .17, k=.006, cut=True, mat='purple', mirror=True)
    g = Part('buttons', voxel=.0070, tris=460, bone='chest'); g.soft = .001
    for z, x in ((1.47, .205), (1.32, .225), (1.17, .235), (1.02, .240)): g.ball((x, -.215 + .02 * (z < 1.1), z), (.021, .018, .021), k=.002, mat='gold', mirror=True)
    a = Part('arms', voxel=.0120, tris=300, bone='arm'); a.chain([(.615, .035, 1.10, .125), (.635, .02, .95, .130)], k=.02, mirror=True)
    f = Part('feet', voxel=.0098, tris=1300, bone='foot'); f.soft = .002; f.chain([(.275, .03, .32, .105), (.280, .02, .21, .110)], k=.03, mirror=True); f.ball((.290, -.065, .165), (.120, .200, .072), k=.05, mirror=True)
    for i, x in enumerate((.195, .250, .300, .345, .385)): f.ball((x, -.255 + .012 * i, .140), (.034 - .003 * i, .045, .036), k=.010, mirror=True)
    f.box((.290, -.055, .085), (.150, .265, .022), round=.006, k=.003, mat='wood', mirror=True); [f.box((.290, y, .035), (.142, .038, .036), round=.004, k=.003, mat='wood', mirror=True) for y in (-.175, .075)]
    f.chain([(.235, -.225, .150, .018), (.200, -.13, .225, .020), (.175, .02, .160, .018)], n=5, k=.004, mat='white', mirror=True); f.chain([(.235, -.225, .150, .018), (.330, -.14, .220, .020), (.405, .02, .160, .018)], n=5, k=.004, mat='white', mirror=True)
    h = Part('head', voxel=.0064, tris=1500, bone='head'); h.soft = .002; h.ball((0, -.035, 1.850), (.132, .150, .145), k=.02); h.ball((0, -.075, 1.755), (.112, .115, .095), k=.04); h.block((0, -.135, 1.695), (.066, .050, .036), chip=.25, seed=3, k=.022)
    h.chain([(.020, -.182, 1.868, .018), (.060, -.180, 1.870, .021), (.110, -.135, 1.862, .016)], k=.012, mirror=True); h.ball((.056, -.200, 1.835), (.034, .024, .015), k=.010, cut=True, mirror=True); h.chain([(0, -.182, 1.862, .015), (0, -.205, 1.795, .020)], k=.012); h.ball((.018, -.188, 1.787), (.014, .015, .011), k=.008, mirror=True); h.ball((.092, -.112, 1.790), (.034, .050, .030), k=.02, mirror=True)
    h.ball((.137, -.02, 1.825), (.022, .036, .044), k=.01, mirror=True); h.chain([(0, -.178, 1.745, .011), (.040, -.168, 1.740, .008)], k=.008, mirror=True)
    k = Part('cap', voxel=.0068, tris=760, bone='head'); k.soft = .002; k.cone((0, -.03, 1.920), (0, -.03, 1.965), .160, .160, k=.004, mat='navy'); k.ball((0, -.025, 2.010), (.192, .195, .046), k=.022, mat='navy'); k.ball((0, -.150, 1.915), (.140, .125, .016), rot(14), k=.004, mat='belt'); k.ball((0, -.205, 1.980), (.020, .014, .024), k=.002, mat='gold')
    m = Part('mane', voxel=.0125, tris=3600); m.soft = .003; m.bones = ['head', 'hair1', 'hair2', 'chest']; rng = np.random.default_rng(5); H.stack(m, [(1.86, .13, .09, .10), (1.62, .27, .11, .24), (1.35, .32, .10, .32), (1.10, .26, .09, .35), (.90, .12, .06, .37)], n=14, mat='hair', k=.05)
    for z, w, n in ((1.90, .15, 2), (1.80, .20, 3), (1.68, .28, 4), (1.54, .33, 4), (1.40, .35, 4), (1.25, .33, 4), (1.10, .27, 3), (.96, .17, 3)):
        for i in range(n):
            t = (i + .35 * (n % 2)) / max(n - .6, 1); x = w * min(t, 1); y = np.interp(z, [.9, 1.35, 1.62, 1.9], [.42, .40, .33, .16]) - .16 * t ** 2; tuft(m, (x, y, z), (.25 + 1.0 * t, .55 - .35 * t, -.75), rng.uniform(.17, .25), .062, bend=(.1, 0, -.4), k=.018, mat='hair', mirror=x > .01)
    for x, y, z, d in ((.14, .02, 1.90, (1, .1, .1)), (.15, .03, 1.82, (1, .1, -.3)), (.16, .05, 1.74, (1, .1, -.5)), (.26, .12, 1.66, (1, .1, .1)), (.34, .14, 1.58, (1, .1, -.1))): tuft(m, (x, y, z), d, .17, .046, k=.014, mat='hair', mirror=True)
    return out + [b, p, c, v, g, a, f, h, k, m]


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; st = np.linalg.norm(C - col['skin'], axis=1) < .22
    def stone(C): f = noise(P * 5 + 3); C = mix(C, col['dark'], .55 * ss(.52, .60, f)); C = mix(C, col['light'], .6 * ss(.44, .36, f)); return mix(C, col['dark'], .5 * ss(.0, -.7, N[:, 2]))
    if part in ('forearm', 'fist', 'arms'): return stone(C)
    if part == 'head':
        C = stone(C); C = mix(C, k((60, 50, 40)), .9 * ss(.020, .015, np.abs(z - 1.838)) * ss(.040, .032, np.abs(x - .056)) * ss(-.10, -.12, y)); e = np.hypot((x - .054) / .024, (z - 1.834) / .0085); C = mix(C, k((250, 246, 236)), ss(1.05, .9, e) * (y < -.1)); C = mix(C, k((40, 30, 24)), ss(1.1, .9, np.hypot(x - .052, z - 1.835) / .0085) * (y < -.1)); C = mix(C, k((44, 38, 32)), .95 * ss(.0085, .006, np.abs(z - 1.866 - .12 * (x - .06))) * ss(.052, .046, np.abs(x - .066)) * (y < -.08)); return mix(C, k((86, 70, 54)), .9 * ss(.0036, .002, np.abs(z - 1.733 + .10 * x)) * ss(.05, .045, x) * (y < -.1))
    if part == 'body': return mix(stone(C), k((92, 78, 58)), .8 * ss(.0045, .002, x) * ss(1.02, 1.04, z) * (z < 1.5) * (y < 0))
    n = (C[:, 2] > .28) & (C[:, 0] < .25); f = noise(P * [15, 15, 2.5]); C = np.where((st & (part == 'feet'))[:, None], stone(C), C); C = mix(C, col['navyd'], .45 * ss(.50, .62, f) * n + .4 * ss(.0, -.7, N[:, 2]) * n); C = mix(C, k((62, 66, 138)), .35 * ss(.44, .34, f) * n)
    pu = (C[:, 0] > .4) & (C[:, 1] < .25); C = mix(C, k((78, 18, 84)), .7 * ss(.5, .56, noise(P * [14, 14, 2])) * pu)
    if part == 'mane': f = noise(P * [22, 22, 6]); C = mix(C, k((12, 12, 14)), .7 * ss(.52, .58, f)); C = mix(C, k((82, 86, 88)), .75 * ss(.40, .34, f))
    if part == 'feet': C = mix(C, col['woodd'], .7 * ss(.52, .60, noise(P * [50, 6, 50])) * (np.linalg.norm(C - col['wood'], axis=1) < .12))
    return C


def detail(part, HP, HN, Scales, noise):
    if part in ('forearm', 'fist', 'arms', 'body', 'head'): return B.detail(part, HP, HN, Scales, noise)
    return lambda q: (noise(q * [12, 12, 4]) * .008 * (part in ('coat', 'pants', 'sleeve')) + noise(q * [30, 30, 8]) * .004 * (part == 'mane'), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .3 if part == 'buttons' else .8))
