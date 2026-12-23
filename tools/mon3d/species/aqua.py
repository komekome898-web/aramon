"""ウンディーネ(属性 aqua)。水でできた人魚。青い長い髪と白い衣、水面の網目が光る尾。体のまわりを水の帯と泡が回る。"""
import numpy as np
import human as H
from sculpt import Part, Blade, rot, spline, smoothstep as ss

NAME = 'aqua'
MOTION = 'mermaid'
CRISP = True
EXTRA = {'glow': .46, 'bound': 1.5, 'dim': .66}
PALETTE = {'skin': (150, 220, 255), 'earin': (92, 176, 246), 'deep': (16, 66, 226), 'tail': (34, 108, 244), 'line': (150, 222, 255), 'hair': (32, 96, 246), 'hairin': (20, 48, 178), 'white': (250, 250, 255), 'shade': (206, 214, 246), 'water': (120, 196, 250), 'waterd': (44, 110, 220), 'fout': (30, 96, 240), 'finn': (96, 180, 255)}
SHADE = (.52, .60, .86)
BONES = {k: v for k, v in H.BONES.items() if not k.startswith(('thigh', 'shin', 'foot'))}
BONES.update(H.HAIR)
BONES.update({'tail1': ('hips', (0, .02, .76), (0, .02, .56)), 'tail2': ('tail1', (0, .02, .56), (0, .06, .36)), 'tail3': ('tail2', (0, .06, .36), (0, .15, .19)), 'tail4': ('tail3', (0, .15, .19), (0, .34, .07)), 'orbit': ('hips', (0, .02, .70), (0, .02, .90))})
BONE_R = {**H.BONE_R, 'tail1': .14, 'tail2': .12, 'tail3': .10, 'tail4': .10, 'orbit': .1}
TEXEL = {'head': 3.2, 'hair': 1.0, 'body': 1.2, 'wrap': 1.2, 'water': .55, 'bubble': .7}


def parts():
    b = Part('body', voxel=.0072, tris=2600); b.soft = .002; b.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'arm', 'fore', 'hand', 'tail1', 'tail2', 'tail3', 'tail4']
    H.body(b, legs=False); b.chain([(0, .02, .92, .104), (0, .015, .78, .138), (0, .012, .62, .132), (0, .04, .44, .104), (0, .11, .26, .070), (0, .23, .125, .042), (0, .36, .070, .026)], k=.05, mat='tail')
    for i in range(3): b.chain([(.375 + i * .008, .0 + i * .012, .87 - i * .03, .016), (.410 + i * .02, .04, .80 - i * .04, .012), (.43 + i * .02, .08, .71 - i * .04, .002)], n=4, k=.010, mirror=True)
    w = Part('wrap', voxel=.0072, tris=1300); w.soft = .002; w.bones = ['hips', 'spine', 'chest', 'clav']
    w.chain(H.fat(H.TORSO, .016), k=.04, mat='white'); w.cone((.05, .02, 1.215), (.168, .02, 1.198), .060, .057, k=.03, mat='white', mirror=True); w.chain([(0, .015, .92, .112), (0, .015, .79, .152)], k=.04, mat='white')
    w.cone((0, -.19, 1.335), (0, -.125, 1.150), .060, .003, k=.010, cut=True, mat='shade'); w.chain([(.055, -.055, 1.315, .013), (.040, -.105, 1.235, .014), (.004, -.125, 1.150, .012)], n=5, k=.010, mat='white', mirror=True)       # 打ち合わせのえり
    w.box((0, .0, .665), (.4, .4, .115), k=.006, cut=True, mat='shade'); w.box((.15, .0, .775), (.17, .4, .07), rot(0, -30, 0), k=.010, cut=True, mat='shade', mirror=True)
    h = Part('head', voxel=.0058, tris=960, bone='head'); H.face_shape(h, ears=.13)
    r = Part('hair', voxel=.0076, tris=3400); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; H.cap(r); L = lambda *a, **k: H.lock(r, *a, flare=.04, **k)
    L([(3, 1.79, .004), (12, 1.71, .012), (20, 1.64, .018), (22, 1.548, .008)], w=.040); L([(10, 1.79, .004), (28, 1.70, .014), (36, 1.61, .018), (34, 1.520, .006)], w=.042); L([(24, 1.785, .004), (44, 1.69, .014), (52, 1.58, .018), (50, 1.470, .006)], w=.042)       # 真ん中で分けた前髪
    L([(40, 1.785, .004), (60, 1.66, .016), (66, 1.46, .022), (64, 1.18, .024), (56, .96, .010)], w=.048, h=.018); L([(58, 1.785, .004), (78, 1.65, .010), (84, 1.42, .004), (80, 1.12, .030), (76, .80, .040)], w=.054, h=.018)
    for i, a in enumerate((104, 124, 144, 163)): L([(a * .92, 1.785, .004), (a, 1.64, .012), (a, 1.38, .022), (a, 1.02, .026), (a - 3, .60 + .07 * (i % 2), .034)], w=.060, h=.020)
    L([(180, 1.785, .004), (180, 1.64, .012), (180, 1.38, .022), (180, 1.02, .026), (180, .58, .034)], w=.062, h=.020, mirror=False)
    for a in (75, 105, 135, 165): L([(a, 1.56, -.03), (a, 1.25, -.012), (a, .82, -.006)], w=.075, h=.012, mat='hairin')
    o = Part('water', voxel=.0084, tris=3000, bone='orbit', only=True)                    # 平たく流れる水の帯
    for s, z0, z1, R, W, A in ((20, .30, .74, .40, .040, 350), (200, .62, 1.18, .45, .034, 330), (110, .86, 1.02, .52, .016, 200)):
        t = np.linspace(0, 1, 40); a = np.radians(s + A * t); w_ = np.sin(np.pi * t) ** .6; P = np.stack([R * (1 + .08 * np.sin(4 * a)) * np.cos(a), .02 + R * .92 * np.sin(a), z0 + (z1 - z0) * t + .03 * np.sin(5 * a)], 1)
        for i in range(39): o.add(Blade(P[i], P[i + 1], max(W * w_[i], .004), max(W * w_[i + 1], .004), max(.012 * w_[i], .003), max(.012 * w_[i + 1], .003), P[i] * [1, 1, 0] + [0, 0, .010 * np.sin(i)]), k=.006, mat='water')
        o.chain([(*(P[i] * [1.05, 1.05, 1] + [0, 0, W * 1.25 * w_[i]]), max(.007 * w_[i], .002)) for i in range(3, 37)], n=1, k=.006, mat='water')
    u = Part('bubble', voxel=.0076, tris=1300, bone='orbit', only=True)
    for i, (a, z, R, q) in enumerate(BUBBLES): a = np.radians(a); u.ball((R * np.cos(a), .02 + R * np.sin(a), z), (q, q * .96, q * 1.06), k=.002, mat='water')
    return [b, w, h, r, o, u]


BUBBLES = [(40, .50, .54, .050), (130, .95, .54, .042), (215, .42, .52, .060), (300, .78, .58, .046), (340, 1.14, .52, .032), (170, .70, .62, .028), (80, 1.22, .48, .026), (255, 1.04, .58, .036), (20, .26, .44, .030)]


def sheets():
    f = dict(top=None, scallop=.18, sag=.02, res=(6, 7), out='fout', inn='finn', facing=(0, -.3, 1), bone='tail4', name='fluke')
    return [dict(a=[(.0, .33, .070), (.17, .38, .13), (.34, .50, .24), (.44, .62, .30)], b=[(.0, .33, .070), (.07, .50, .06), (.15, .70, .10), (.20, .84, .16)], **f)]


def displace(part, P, N): return np.zeros(len(P))


def cells(P, noise):
    """水面に映る光の網目: 横に長いひし形が、ゆらいで連なる"""
    a = np.arctan2(P[:, 0], -(P[:, 1] - .02)) * 1.5; q = P[:, 2] * 25 + 1.3 * noise(P * 5) + .5 * noise(P * 12)
    return np.minimum(np.abs(np.sin(a * 2.2 + q)), np.abs(np.sin(-a * 2.2 + q + .4)))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; k = lambda c: np.array(c) / 255
    if part == 'body':
        t = (np.linalg.norm(C - col['skin'], axis=1) > .25) | ((z < .86) & (x < .2)); n = noise(P * [6, 6, 9]); C = np.where(t[:, None], mix(np.tile(col['tail'], (len(P), 1)), col['deep'], .85 * ss(.48, .54, n) + .5 * ss(.35, .10, z)), C); c = cells(P, noise)
        C = mix(C, col['line'], ss(.13, .09, c) * t * ss(.02, .10, z)); C = mix(C, k((84, 160, 255)), .55 * ss(.40, .36, c) * t); C = mix(C, k((92, 170, 246)), .7 * ss(.52, .58, noise(P * [12, 12, 5])) * ~t * ss(.18, .24, x)); C = mix(C, k((236, 248, 255)), .8 * ss(.10, .06, c) * ~t * ss(.24, .30, x) * ss(1.08, 1.0, z)); C = mix(C, col['tail'], .75 * ss(.84, .72, z) * ~t)
    elif part == 'wrap': g = noise(np.c_[x * 7 + z * 9, y * 5, z * 5 - x * 9]); C = mix(C, col['shade'], .8 * ss(.52, .56, g) * ss(.10, .5, noise(P * 4)) + .25 * ss(.3, .9, N[:, 1])); C = mix(C, k((150, 176, 236)), .7 * ss(.004, .002, np.abs(x - .32 * (z - 1.125))) * (y < 0) * ss(1.09, 1.11, z) * ss(1.19, 1.17, z))
    elif part == 'head': C = mix(C, k((120, 176, 250)), .35 * ss(.034, .01, np.hypot(x - .118, (z - 1.440) * 1.4))); C = H.look(P, C, mix, (70, 110, 214), (12, 20, 92), lash=(16, 26, 98), white=(190, 232, 255), x0=.080, z0=1.500, w=.044, top=.036, bot=.034, iw=.030, ih=.036, pupil=.45, hl=((0, -.62, .30, .14),), th=.0066, wing=.018, wslope=-.25, low=.0, brow=(1.560, .02, .0018, .026, (30, 70, 190)), mouth=(1.413, .014, 12, .0022), mcol=(30, 60, 160), nose=(40, 90, 200), noser=.0035); C = mix(C, k((52, 112, 230)), .55 * ss(.29, .32, x))
    elif part == 'hair':
        i = np.linalg.norm(C - col['hairin'], axis=1) < .15; o = H.hairpaint(P, N, C, noise, mix, (12, 52, 206), (66, 140, 255), (130, 206, 255), zs=1.715); o = mix(o, k((112, 196, 255)), .8 * ss(.67, .70, noise(P * [26, 26, 2.4] + 5)) * ss(1.5, 1.3, z)); C = np.where(i[:, None], C, o)
    elif part == 'water': a = np.arctan2(y, P[:, 0]); g = noise(np.c_[np.cos(a) * 6, np.sin(a) * 6, z * 70]); C = mix(C, col['waterd'], .75 * ss(.50, .58, g)); C = mix(C, k((236, 250, 255)), .95 * ss(.40, .34, g))
    elif part == 'bubble':
        for a, zz, R, q in BUBBLES:
            a = np.radians(a); v = (P - [R * np.cos(a), .02 + R * np.sin(a), zz]) / q; m = np.linalg.norm(v, axis=1) < 1.2; C = mix(C, col['waterd'], .55 * ss(.5, .75, np.abs(v[:, 2] + .15)) * m); C = mix(C, np.ones(3), .95 * ss(.34, .26, np.hypot(v[:, 0] * np.sin(a) - v[:, 1] * np.cos(a) + .35, v[:, 2] - .42)) * m + .7 * ss(.10, .05, np.abs(v[:, 2] + .55)) * m)
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': g = noise(q * [34, 34, 4]); return g * .0030, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .42)
        return noise(q * 14) * .003 * (part in ('wrap', 'water')), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'wrap': .8, 'water': .12, 'bubble': .08, 'body': .40}.get(part, .75))
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['deep'], .7 * ss(.52, .58, noise(np.c_[u * 5, v * 2.5, u * 0]))); c = mix(c, col['line'], .85 * ss(.10, .06, np.abs(np.sin(u * 9.4 + v * 1.6))) * ss(.1, .3, v)); return mix(c, col['line'], .8 * ss(.93, .97, v)), lambda q: noise(q * 24) * .003, np.full(len(P), .3)
