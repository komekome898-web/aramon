"""魔眼の剣豪(スエゾーのSSR)。渦を巻く桃色の一つ目、紺の長いたてがみ、白い羽織と袴に二振りずつの刀。一本足に草履。"""
import numpy as np
import human as H
from sculpt import Part, rot, smoothstep as ss
from suezo_v1 import MOTION, BONES as SB, BONE_R as SR, C0

NAME = 'suezo_ssr'
CRISP = True
EXTRA = {'glow': .40, 'dim': .68, 'bound': 1.45}
PALETTE = {'skin': (255, 214, 196), 'hair': (44, 72, 122), 'hairin': (22, 34, 70), 'white': (252, 252, 255), 'navy': (44, 42, 116), 'navyd': (26, 24, 74), 'rope': (236, 226, 204), 'saya': (120, 28, 40), 'saya2': (92, 74, 48), 'gold': (252, 196, 56), 'grip': (112, 30, 42), 'leg': (255, 204, 48), 'wood': (140, 84, 48), 'black': (30, 24, 34), 'tie': (214, 216, 236), 'eye': (255, 120, 196)}
SHADE = (.60, .50, .60)
BONES = {**SB, 'hair1': ('head', (0, .30, 1.40), (0, .72, .95)), 'hair2': ('hair1', (0, .72, .95), (0, .80, .50))}
BONE_R = {**SR, 'hair1': .5, 'hair2': .4}
TEXEL = {'eye': 2.2, 'face': 1.3, 'lid': .7}
HC = np.array([0, .06, 1.30])


def sword(p, a, b, saya, grip=.20):
    """刀: a=柄の先 → b=さやの先"""
    a, b = np.array(a, float), np.array(b, float); u = (b - a) / np.linalg.norm(b - a); g = a + u * grip
    p.cone(a, g, .022, .022, k=.002, mat='grip'); p.cone(a - u * .016, a + u * .012, .026, .026, k=.002, mat='gold'); p.cone(g, g + u * .014, .052, .052, k=.002, mat='gold'); p.cone(g + u * .02, b, .026, .023, k=.002, mat=saya)


def parts():
    f = Part('face', voxel=.0115, tris=1500, bone='head'); f.ball(C0 + [0, .02, .06], (.70, .67, .60), k=.02); f.ball((0, -.70, 1.36), (.52, .36, .268), k=.03, cut=True)
    f.chain([(0, -.665, 1.660, .030), (.26, -.635, 1.610, .030), (.46, -.545, 1.500, .024), (.55, -.47, 1.40, .008)], k=.03, mirror=True); f.chain([(0, -.700, 1.070, .024), (.28, -.660, 1.110, .024), (.48, -.545, 1.240, .018), (.55, -.47, 1.36, .008)], k=.03, mirror=True)
    e = Part('eye', voxel=.0095, tris=1300, bone='head', only=True); e.ball((0, -.205, 1.36), (.60, .470, .455), k=.001, mat='eye')
    l = Part('lid', voxel=.0105, tris=600, bone='lid'); l.ball((0, -.205, 1.36), (.632, .512, .497), k=.001); l.box((0, -.205, .93), (.8, .8, .66), k=.02, cut=True)
    r = Part('hair', voxel=.0125, tris=5600); r.soft = .003; r.bones = ['head', 'hair1', 'hair2']; r.ball((0, .10, 1.30), (.725, .70, .735), k=.02, mat='hairin'); r.ball((0, -.62, 1.16), (.56, .60, .60), k=.02, cut=True, mat='hairin')
    L = lambda *a, **k: H.mane(r, HC, (.73, .74, .74), *a, **k)
    for a, e0, o in ((9, 58, .03), (22, 68, .05), (36, 74, .06)): L([(a * .4, 6, .0), (a * .7, 22, .04), (a, 38, .05), (a + 4, e0 + 8, o)], w=.080, h=.026)                       # 真ん中で分けた前髪
    for a, e0, o in ((48, 96, .07), (57, 116, .12), (68, 134, .22)): L([(a * .5, 8, .0), (a * .85, 34, .05), (a, 62, .06), (a - 3, e0 - 12, .04), (a + 3, e0 + 6, o)], w=.10, h=.030)
    rng = np.random.default_rng(4)
    for lay, (e1, o1, w) in enumerate(((60, .16, .115), (84, .20, .125), (108, .26, .125), (130, .34, .125), (148, .40, .115))):                             # 下へ行くほど長い毛束を4段に重ねる
        for i in range(8):
            a = 62 + i * 16.2 + (lay % 2) * 8
            if a > 178: continue
            j = rng.uniform(-5, 5); s = 1 if i % 2 else -1; e0 = max(e1 - 74, 6); L([(a * .96, e0, .02), (a - s * 3, e1 - 48, .07 + .01 * lay), (a + s * 4, e1 - 22, .06), (a - s * 3, e1 + j, .07), (a + s * 9 + 3, e1 + 12 + j, o1 + .14)], w=w * .82, h=.040)
    for a, o, e0 in ((20, .20, 30), (62, .24, 34), (105, .25, 36), (150, .24, 36)): L([(a, 4, .05), (a, 9, .16), (a, 17, .22), (a + 6, e0, o)], w=.070, h=.026)                                 # 頭の上の結び髪
    r.ball((0, .06, 2.075), (.085, .085, .045), k=.006, mat='tie')
    k = Part('kimono', voxel=.0095, tris=2300); k.soft = .003; k.bones = ['hips', 'spine', 'head']
    H.stack(k, [(.78, .40, .34, .02), (.66, .33, .29, .02), (.52, .285, .255, .02)], n=10, mat='white', k=.03); H.stack(k, [(.52, .27, .245, .02), (.40, .30, .27, .02), (.27, .345, .305, .02)], n=10, mat='navy', k=.02)
    k.cone((.30, .0, .80), (.58, -.02, .60), .16, .175, k=.03, mat='white', mirror=True); k.cone((.55, -.02, .63), (.66, -.03, .545), .135, .150, k=.006, cut=True, mat='navyd', mirror=True)          # 袖
    for i in range(9): a = np.radians(-90 + i * 22.5); c, s = np.cos(a), np.sin(a); k.cone((.262 * c, .02 + .238 * s, .50), (.350 * c, .02 + .31 * s, .262), .010, .030, k=.012, mat='navy', mirror=True)          # 袴のひだ
    H.stack(k, [(.36, .20, .18, .02), (.20, .33, .29, .02)], n=8, mat='navyd', k=.01, cut=True); k.cone((0, -.30, .74), (0, -.27, .50), .150, .010, k=.006, mat='navy')
    for i in range(16): a, b = np.radians(-94 + i * 12), np.radians(-82 + i * 12); k.cone((.300 * np.cos(a), .02 + .272 * np.sin(a), .535), (.300 * np.cos(b), .02 + .272 * np.sin(b), .535), .020, .020, k=.003, mat='rope', mirror=True)
    k.ball((0, -.275, .535), (.034, .026, .028), k=.004, mat='rope'); k.chain([(.02, -.285, .53, .014), (.06, -.300, .47, .014), (.075, -.300, .40, .010)], k=.004, mat='rope', mirror=True)
    q = Part('swords', voxel=.0085, tris=1300, bone='spine', only=True)
    for a, b, m in (((.18, -.42, .70), (.66, -.02, .26), 'saya'), ((.30, -.36, .62), (.74, .04, .33), 'saya2'), ((-.60, -.36, .66), (-.22, .32, .40), 'saya'), ((-.62, -.30, .50), (-.24, .36, .26), 'saya')): sword(q, a, b, m)
    g = Part('leg', voxel=.0085, tris=900, bone='hips'); g.chain([(0, .02, .46, .105), (0, .02, .22, .095), (0, .01, .15, .105)], k=.03, mat='leg'); g.ball((0, -.045, .115), (.135, .185, .078), k=.04, mat='leg'); g.ball((.052, -.200, .098), (.050, .052, .048), k=.012, mat='leg', mirror=True)
    g.ball((0, -.03, .030), (.172, .262, .034), k=.004, mat='wood'); g.chain([(0, -.175, .165, .018), (.09, -.10, .180, .020), (.145, .03, .120, .018)], n=5, k=.004, mat='black', mirror=True)
    return [f, e, l, r, k, q, g]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'eye':
        X, Z = P[:, 0], (z - 1.36) * 1.05; r = np.hypot(X, Z); a = np.arctan2(Z, X); C = mix(np.tile(k((255, 214, 238)), (len(P), 1)), k((255, 92, 176)), ss(.24, .36, r)); C = mix(C, k((206, 16, 70)), ss(.36, .50, np.hypot(X * .92, Z * 1.42)))
        ray = noise(np.c_[np.cos(a) * 7, np.sin(a) * 7, r * 2]); C = mix(C, np.ones(3), .9 * ss(.50, .60, ray) * ss(.33, .22, r) * ss(.12, .17, r)); C = mix(C, np.ones(3), .75 * ss(.20, .14, r))
        sp = np.abs(((a / (2 * np.pi) - r / .052) % 1) - .5) * 2; C = mix(C, k((236, 58, 150)), .95 * ss(.55, .70, sp) * ss(.150, .135, r)); C = mix(C, k((255, 40, 130)), .8 * ss(.018, .010, np.abs(r - .245))); vein = np.abs(noise(np.c_[np.cos(a) * 5, np.sin(a) * 5, r * 5] + 9) - .5); return mix(C, k((160, 6, 40)), .8 * ss(.022, .010, vein) * ss(.32, .38, r))
    if part in ('face', 'lid'):
        d = np.hypot(x / .56, (z - 1.36) / .315); C = mix(C, k((246, 130, 150)), .75 * ss(1.35, 1.0, d) * (y < 0)); C = mix(C, k((120, 10, 36)), .95 * ss(1.10, 1.02, d) * (y < 0) * (part == 'face')); return mix(C, k((255, 236, 226)), .5 * ss(1.0, .8, z))
    if part == 'hair':
        a = np.arctan2(x, -(y - .06)); g = noise(np.c_[np.sin(a) * 22, np.cos(a) * 22, z * 2.4]); i = np.linalg.norm(C - col['hairin'], axis=1) < .10; t = np.linalg.norm(C - col['tie'], axis=1) < .2; o = mix(C, k((20, 34, 76)), .9 * ss(.50, .56, g) + .5 * ss(.2, -.7, N[:, 2])); o = mix(o, k((92, 138, 204)), .8 * ss(.37, .32, g) * ss(-.2, .3, N[:, 2])); return np.where((i | t)[:, None], C, o)
    if part == 'kimono': n = C[:, 0] < .4; C = mix(C, k((198, 204, 232)), .8 * ss(.53, .58, noise(P * [9, 9, 4])) * ~n * (C[:, 2] > .95)); C = mix(C, k((84, 82, 178)), .6 * ss(.4, .9, N[:, 2]) * n); C = mix(C, np.ones(3), ss(.010, .007, np.abs(x - .5 * (z - .50) - .004)) * (y < 0) * n * (z > .53))
    if part == 'swords': C = mix(C, k((255, 236, 170)), .6 * ss(.4, .9, N[:, 2]) * (C[:, 0] > .9)); C = mix(C, k((220, 120, 120)), .5 * ss(.6, .95, N[:, 2]) * (C[:, 0] < .6))
    if part == 'leg': C = mix(C, k((226, 132, 26)), .7 * ss(.15, -.5, N[:, 2]) * (C[:, 0] > .9)); C = mix(C, k((255, 244, 170)), .7 * ss(.7, .95, N[:, 2]) * (C[:, 0] > .9))
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'eye': .06, 'swords': .3, 'leg': .3, 'hair': .5, 'kimono': .8}.get(part, .5)
    return lambda q: (noise(q * ([30, 30, 5] if part == 'hair' else [14, 14, 5])) * .004 * (part in ('hair', 'kimono')), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r))
