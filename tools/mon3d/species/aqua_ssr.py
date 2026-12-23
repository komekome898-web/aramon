"""人喰い女(ウンディーネのSSR)。紫の長い髪に赤い眼鏡、白い長いドレスの下から赤いうろこの尾がのぞく人魚。"""
import numpy as np
import aqua_v1 as B
import human as H
from sculpt import Part, smoothstep as ss
from aqua_v1 import MOTION, BONES as AB, BONE_R

NAME = 'aqua_ssr'
CRISP = True
EXTRA = {'glow': .42, 'bound': 1.5, 'dim': .66}
PALETTE = {'skin': (255, 232, 218), 'tail': (206, 18, 44), 'taild': (104, 4, 22), 'taill': (255, 128, 136), 'hair': (78, 30, 156), 'haird': (34, 12, 84), 'hairl': (156, 96, 230), 'hairin': (40, 16, 92), 'white': (250, 248, 255), 'shade': (192, 188, 222), 'sleeve': (74, 34, 158), 'sleeved': (36, 14, 86), 'lace': (48, 22, 78), 'belt': (36, 26, 40), 'frame': (132, 22, 40), 'nail': (196, 20, 40), 'fout': (206, 18, 44), 'finn': (226, 60, 78)}
SHADE = (.62, .48, .62)
BONES = {k: v for k, v in AB.items() if k != 'orbit'}; BONES.update({'tail2': ('tail1', (0, .02, .56), (0, .03, .38)), 'tail3': ('tail2', (0, .03, .38), (0, .09, .19)), 'tail4': ('tail3', (0, .09, .19), (0, .24, .07))})      # 正面からも赤い尾が見えるよう、素体より立てる
TEXEL = {'head': 3.2, 'hair': 1.1, 'dress': 1.2, 'glasses': 1.0}


def parts():
    b = Part('body', voxel=.0072, tris=2600); b.soft = .002; b.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'arm', 'fore', 'hand', 'tail1', 'tail2', 'tail3', 'tail4']
    H.body(b, legs=False); b.chain([(0, .02, .92, .100), (0, .015, .78, .126), (0, .012, .62, .126), (0, .02, .46, .112), (0, .045, .30, .080), (0, .10, .175, .052), (0, .20, .090, .032)], k=.05, mat='tail'); b.chain(H.part_of(H.ARM, .795, 1.10, .010), k=.012, mat='sleeve', mirror=True)
    for x, l in ((.02, .17), (.07, .13)): b.chain([(x, .17, .085, .030), (x * 2.4, .17 + l * .7, .070, .036), (x * 3.4, .17 + l * 1.5, .080, .003)], k=.02, mat='tail', mirror=True)
    d = Part('dress', voxel=.0084, tris=3400); d.soft = .003; d.bones = ['hips', 'spine', 'chest', 'clav', 'tail1', 'tail2']
    d.chain(H.fat(H.TORSO, .018), k=.04, mat='white'); d.cone((.05, .02, 1.215), (.150, .02, 1.200), .062, .058, k=.03, mat='white', mirror=True); d.chain([(0, .015, .90, .108), (0, .015, .76, .156), (0, .015, .62, .186), (0, .030, .52, .214)], k=.05, mat='white')
    for i in range(9): a = np.pi * (i + .5) / 9 - np.pi / 2; c, s = np.cos(a), np.sin(a); d.chain([(.120 * c, .02 + .118 * s, .84, .010), (.180 * c, .02 + .178 * s, .58, .028), (.245 * c, .035 + .240 * s, .435 + .03 * (i % 2), .038)], n=5, k=.03, mat='white', mirror=True)
    d.chain([(0, .015, .70, .10), (0, .025, .55, .180), (0, .035, .35, .255)], k=.008, cut=True, mat='shade')
    d.ball((.212, .024, 1.178), (.086, .084, .078), k=.012, mat='white', mirror=True); d.chain([(.218, .024, 1.130, .080), (.228, .026, 1.095, .070)], k=.010, mat='white', mirror=True)           # ふくらんだ袖
    for i in range(7): a = i * 2 * np.pi / 7; d.ball((.232 + .066 * np.cos(a), .026 + .066 * np.sin(a), 1.075), (.026, .026, .018), k=.008, mat='white', mirror=True)
    d.chain([(0, .016, .938, .108), (0, .016, .962, .107)], k=.003, mat='belt'); d.box((0, -.098, .950), (.018, .008, .015), round=.003, k=.002, mat='frame')
    n = Part('lace', voxel=.0070, tris=460, bone='chest'); n.soft = .002; n.chain([(0, .016, 1.215, .096), (0, .018, 1.255, .066), (0, .008, 1.325, .050)], k=.02, mat='lace'); n.cone((.05, .02, 1.235), (.110, .02, 1.225), .050, .045, k=.02, mat='lace', mirror=True)
    h = Part('head', voxel=.0058, tris=960, bone='head'); H.face_shape(h, jaw=.95)
    r = Part('hair', voxel=.0078, tris=3600); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; H.cap(r); L = lambda *a, **k: H.lock(r, *a, flare=.03, **k)
    L([(4, 1.79, .004), (6, 1.71, .012), (9, 1.62, .018), (12, 1.525, .008)], w=.036); L([(12, 1.79, .004), (22, 1.71, .014), (28, 1.62, .020), (32, 1.515, .010)], w=.042); L([(24, 1.785, .004), (40, 1.70, .014), (48, 1.60, .020), (51, 1.465, .012)], w=.044)
    L([(42, 1.785, .004), (58, 1.66, .016), (64, 1.46, .022), (60, 1.18, .036), (52, .90, .026)], w=.050, h=.018); L([(58, 1.785, .004), (76, 1.65, .012), (82, 1.42, .014), (80, 1.12, .046), (74, .72, .060)], w=.056, h=.018)
    for i, a in enumerate((100, 120, 141, 162)): L([(a * .92, 1.785, .004), (a, 1.64, .012), (a, 1.38, .024), (a + 2, 1.02, .034), (a - 3, .58 + .08 * (i % 2), .056)], w=.062, h=.020)
    L([(180, 1.785, .004), (180, 1.64, .012), (180, 1.38, .024), (180, 1.02, .034), (180, .54, .056)], w=.064, h=.020, mirror=False)
    for a in (75, 105, 135, 165): L([(a, 1.56, -.03), (a, 1.25, -.006), (a, .80, .016)], w=.078, h=.012, mat='hairin')
    g = Part('glasses', voxel=.0040, tris=620, bone='head'); q = []
    for t in np.linspace(0, 2 * np.pi, 21): x, z = .081 + .055 * np.sign(np.cos(t)) * abs(np.cos(t)) ** .75, 1.483 + .036 * np.sign(np.sin(t)) * abs(np.sin(t)) ** .75; q.append((x, -np.sqrt(max(.215 ** 2 - x * x, 0)) - .012, z, .0050))
    g.chain(q, n=1, k=.002, mat='frame', mirror=True); g.chain([(0, -.230, 1.492, .0048), (.026, -.226, 1.492, .0048)], k=.002, mat='frame', mirror=True); g.chain([(.136, -.180, 1.492, .0050), (.196, -.09, 1.500, .0050), (.205, .0, 1.500, .0050)], n=4, k=.002, mat='frame', mirror=True)
    return [b, d, n, h, r, g]


def sheets(): return [dict(s, a=[(0, .14, .10), (.18, .14, .10), (.36, .18, .15), (.52, .24, .22)], b=[(0, .14, .10), (.09, .28, .06), (.20, .44, .07), (.30, .58, .12)]) for s in B.sheets()]
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; w = C.min(1) > .9
    if part == 'head':
        C = mix(C, k((255, 160, 150)), .38 * ss(.040, .010, np.hypot(x - .112, (z - 1.440) * 1.4)))
        return H.look(P, C, mix, (236, 40, 52), (110, 4, 22), lash=(40, 16, 40), x0=.080, z0=1.488, w=.044, top=.028, bot=.024, lean=.05, lid=(.020, -.06), iw=.024, ih=.030, pupil=.36, hl=((-.30, .30, .22, .20), (.34, -.40, .12, .10)), th=.0068, wing=.018, wslope=.05, low=.4, dbl=True, brow=(1.556, -.12, .0022, .030, (62, 30, 96)), mouth=(1.410, .026, 14, .0032), mcol=(196, 30, 48), nose=(236, 170, 156), noser=.0035)
    if part == 'hair': C = H.hairpaint(P, N, C, noise, mix, (36, 12, 92), (128, 66, 214), (190, 146, 250), zs=1.700); return mix(C, col['hairl'], .45 * ss(.62, .66, noise(np.c_[np.sin(np.arctan2(x, -y)) * 22, np.cos(np.arctan2(x, -y)) * 22, z * 1.2] + 3)) * ss(1.55, 1.3, z))
    if part == 'body':
        t = (C[:, 0] > .6) & (C[:, 1] < .3) | ((z < .90) & (x < .2)); a = np.arctan2(P[:, 0], -(y - .03)) * 6 / np.pi * 2.4; q = (z - .9 * y * (z < .3)) * 34; r = np.floor(q); u = (a + .5 * (r % 2)) % 1 - .5; v = q % 1
        S = np.tile(col['tail'], (len(P), 1)); S = mix(S, col['taild'], .75 * ss(.46, .56, noise(P * [6, 6, 9])) + .5 * ss(0, -.8, N[:, 2])); S = mix(S, col['taild'], .85 * ss(.10, .04, np.abs(v - .15 - 1.9 * u * u))); S = mix(S, col['taill'], .75 * ss(.18, .08, np.hypot(u, v - .62)) * ss(.45, .6, noise(P * 9))); C = np.where(t[:, None], S, C)
        s = C[:, 2] > C[:, 0] + .15; C = mix(C, col['sleeved'], (.7 * ss(.50, .58, noise(P * [30, 30, 12])) + .5 * ss(0, -.8, N[:, 2])) * s); return mix(C, col['nail'], ss(.677, .670, z) * (x > .3))
    if part == 'dress':
        g = noise(np.c_[x * 9 + z * 5, y * 9, z * 3 - x * 4]); C = mix(C, col['shade'], (.55 * ss(.48, .66, g) + .45 * ss(.15, -.7, N[:, 2])) * w); C = mix(C, k((150, 144, 196)), .35 * ss(.030, .010, np.abs(g - .60)) * w); return mix(C, k((255, 255, 255)), .6 * ss(.42, .36, g) * w)
    if part == 'lace': return mix(C, k((116, 70, 160)), .7 * ss(.80, .95, np.abs(np.sin(np.arctan2(P[:, 0], -y) * 14) * np.sin(z * 120))))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': g = noise(q * [34, 34, 4]); return g * .0030, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .34)
        return noise(q * 14) * .003 * (part == 'dress'), np.ones(len(q)), np.full(len(q), .5), np.where(q[:, 2] < .70, .26, .7) if part == 'body' else np.full(len(q), {'dress': .8, 'glasses': .2}.get(part, .75))
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['taild'], .8 * ss(.10, .06, np.abs(np.sin(u * 12.5 + v * 1.2)))); return mix(c, col['taill'], .7 * ss(.7, 1, v) * ss(.45, .6, noise(np.c_[u * 12, v * 2, u * 0]))), lambda q: noise(q * 24) * .003, np.full(len(P), .28)
