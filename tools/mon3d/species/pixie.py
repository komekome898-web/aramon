"""ピクシー(属性 pixie)。赤い髪と小さな巻き角の小悪魔。生成りの毛の服に、赤い胸当て・短いズボン・手足の毛皮。"""
import numpy as np
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss

NAME = 'pixie'
MOTION = 'imp'
CRISP = True
EXTRA = {'bound': 1.55, 'glow': .42, 'dim': .66}
PALETTE = {'skin': (255, 236, 228), 'earin': (240, 190, 180), 'fluff': (250, 226, 212), 'red': (222, 42, 66), 'redd': (150, 20, 50), 'redl': (246, 92, 104), 'hair': (240, 58, 84), 'hairin': (164, 104, 168), 'horn': (222, 184, 164), 'hornd': (140, 84, 84), 'tip': (112, 178, 222), 'white': (255, 248, 244), 'claw': (236, 208, 188), 'fout': (190, 30, 58), 'finn': (150, 72, 138)}
SHADE = (.72, .50, .56)
BONES = {**H.BONES, 'hair1': ('head', (0, .14, 1.50), (0, .20, 1.28)),
         'tail1': ('hips', (0, .12, .86), (0, .28, .74)), 'tail2': ('tail1', (0, .28, .74), (0, .44, .58)), 'tail3': ('tail2', (0, .44, .58), (0, .62, .52)), 'tail4': ('tail3', (0, .62, .52), (0, .84, .60)),
         'wingAL': ('chest', (.06, .12, 1.14), (.22, .20, 1.10)), 'wingBL': ('wingAL', (.22, .20, 1.10), (.36, .22, 1.34)), 'wing1L': ('wingBL', (.36, .22, 1.34), (.72, .28, .86)), 'wing2L': ('wingBL', (.36, .22, 1.34), (.46, .28, .80))}
BONE_R = {**H.BONE_R}
TEXEL = {'head': 3.4, 'suit': 1.2, 'membrane': .8}
TIP, W0 = (.36, .22, 1.34), (.22, .20, 1.10)


def parts():
    b = Part('body', voxel=.0072, tris=2500); b.bones = H.BODY; H.body(b, 'fluff', feet=False, hands=False)
    b.chain(H.part_of(H.ARM, .80, .985, .012), k=.012, mat='red', mirror=True); b.chain(H.part_of(H.LEG, .13, .47, .014), k=.014, mat='red', mirror=True)
    b.ball((.412, -.055, .738), (.034, .044, .056), k=.02, mat='fluff', mirror=True)                                                    # 肉球の手足
    for dy in (-.026, .0, .024): b.ball((.414, -.056 + dy, .690), (.018, .016, .022), k=.010, mat='fluff', mirror=True)
    b.ball((.392, -.092, .735), (.016, .018, .028), k=.012, mat='fluff', mirror=True); b.ball((.121, -.030, .050), (.056, .098, .050), k=.03, mat='fluff', mirror=True)
    for x in (.086, .121, .156): b.ball((x, -.112, .036), (.020, .026, .028), k=.012, mat='fluff', mirror=True)
    for i in range(8):                       # 赤い毛皮のふちのぎざぎざ
        a = i * np.pi / 4; c, s = np.cos(a), np.sin(a); L = .85 + .3 * (i % 2)
        b.cone((.110 + .050 * c, -.008 + .050 * s, .46), (.108 + .064 * c, -.006 + .064 * s, .46 + .075 * L), .021, .002, k=.006, mat='red', mirror=True); b.cone((.119 + .038 * c, .022 + .038 * s, .15), (.121 + .056 * c, .016 + .056 * s, .15 - .070 * L), .019, .002, k=.006, mat='red', mirror=True)
        b.cone((.318 + .034 * c, .026 + .034 * s, .97), (.300 + .046 * c, .030 + .046 * s, .97 + .060 * L), .016, .002, k=.006, mat='red', mirror=True); b.cone((.396 + .026 * c, -.036 + .026 * s, .825), (.408 + .040 * c, -.046 + .040 * s, .825 - .055 * L), .015, .002, k=.006, mat='red', mirror=True)
    d = Part('suit', voxel=.0074, tris=1700); d.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'thigh']; d.soft = .002
    d.chain(H.fat(H.TORSO, .012), k=.03, mat='fluff'); d.cone((.04, .02, 1.22), (.145, .02, 1.205), .060, .054, k=.03, mat='fluff', mirror=True); d.chain([(0, .018, 1.23, .058), (0, .008, 1.325, .053)], k=.012, mat='red')
    d.chain([(0, .020, .875, .112), (0, .020, .800, .114)], k=.02, mat='red'); d.chain([(.080, .018, .80, .096), (.096, .004, .675, .090)], k=.02, mat='red', mirror=True)
    for i in range(9): a = i * 2 * np.pi / 9; c, s = np.cos(a), np.sin(a); d.cone((.097 + .075 * c, .003 + .075 * s, .665), (.099 + .086 * c, .001 + .086 * s, .605 + .02 * (i % 2)), .026, .002, k=.008, mat='red', mirror=True)
    h = Part('head', voxel=.0058, tris=760, bone='head'); H.face_shape(h)
    r = Part('hair', voxel=.0070, tris=3000); r.bones = ['head', 'hair1']; r.soft = .002; H.cap(r)
    L = lambda *a, **k: H.lock(r, *a, flare=.10, **k)
    L([(0, 1.79, .004), (0, 1.70, .010), (0, 1.60, .014), (0, 1.522, .006)], w=.044); L([(12, 1.785, .004), (17, 1.70, .012), (20, 1.62, .016), (21, 1.535, .008)], w=.040); L([(24, 1.785, .004), (33, 1.70, .012), (37, 1.62, .016), (38, 1.545, .006)], w=.038)
    L([(38, 1.785, .004), (50, 1.68, .014), (56, 1.54, .020), (55, 1.375, .010)], w=.052, h=.020); L([(52, 1.785, .004), (68, 1.66, .016), (74, 1.50, .026), (70, 1.318, .016)], w=.062, h=.022); L([(70, 1.785, .004), (90, 1.66, .014), (94, 1.50, .024), (90, 1.305, .014)], w=.066, h=.022)
    for a, z in ((112, 1.315), (134, 1.305), (156, 1.315)): L([(a * .9, 1.785, .004), (a, 1.66, .014), (a, 1.48, .024), (a - 4, z, .008)], w=.066, h=.022)
    L([(180, 1.785, .004), (180, 1.66, .014), (180, 1.48, .024), (180, 1.300, .008)], w=.066, h=.022, mirror=False)
    for a, z in ((62, 1.345), (84, 1.300), (106, 1.290), (128, 1.285), (150, 1.290), (172, 1.285)): L([(a, 1.56, -.030), (a, 1.45, -.020), (a - 3, z, -.018)], w=.050, h=.014, mat='hairin')          # 内側の紫の髪
    n = Part('horn', voxel=.0056, tris=520, bone='head')
    n.chain([(.120, -.01, 1.755, .030), (.165, -.020, 1.785, .034), (.210, -.030, 1.762, .032), (.238, -.042, 1.705, .023), (.243, -.056, 1.635, .003)], n=5, k=.006, mat='horn', mirror=True)
    w = Part('wingbone', voxel=.0066, tris=760); w.bones = ['wingA', 'wingB', 'wing1', 'wing2']; w.chain([(.05, .10, 1.13, .030), (.14, .17, 1.10, .026), (*W0, .026), (.29, .21, 1.22, .024), (*TIP, .026)], k=.012, mat='red', mirror=True); w.chain([(*TIP, .036), (.362, .205, 1.42, .026), (.335, .19, 1.505, .002)], n=4, k=.004, mat='claw', mirror=True)
    for e in ((.72, .28, .86), (.46, .28, .80)): m = (np.array(TIP) + e) / 2 + [.045, .02, .04]; w.chain([(*TIP, .020), (*m, .014), (*e, .003)], k=.006, mat='red', mirror=True)
    t = Part('tail', voxel=.0066, tris=620); t.bones = ['tail1', 'tail2', 'tail3', 'tail4']; t.chain([(0, .10, .87, .022), (0, .28, .74, .019), (0, .44, .58, .016), (0, .62, .52, .014), (0, .80, .58, .013)], k=.01, mat='red'); t.cone((0, .80, .575), (0, 1.03, .690), .066, .002, k=.004, mat='red'); t.cone((.015, .835, .59), (.110, .765, .560), .028, .002, k=.010, mat='red', mirror=True)
    return [b, d, h, r, n, w, t]


def sheets():
    S = dict(name='membrane', scallop=.24, sag=.03, res=(6, 7), out='fout', inn='finn', facing=(0, 1, 0), bones=['wingA', 'wingB', 'wing1', 'wing2'], top=None); A = [TIP, (.58, .30, 1.13), (.72, .28, .86)]; B = [TIP, (.45, .28, 1.08), (.46, .28, .80)]
    return [dict(a=A, b=B, **S), dict(a=B, b=[TIP, (.27, .21, 1.16), (.20, .19, .98)], **S)]


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; a = np.arctan2(x, -(y - .012)); red = C[:, 1] < .45
    if part == 'head':
        C = mix(C, np.array([255, 196, 190]) / 255, .45 * ss(.040, .010, np.hypot(x - .118, (z - 1.440) * 1.3)))
        return H.look(P, C, mix, (232, 44, 66), (150, 14, 40), lash=(74, 14, 34), x0=.082, z0=1.488, w=.047, top=.034, bot=.032, lid=(.012, .14), iw=.026, ih=.036, pupil=0, hl=(), th=.0050, wing=.030, wslope=.22, low=.0, dbl=True, brow=(1.548, .10, .0016, .028, (170, 40, 60)), mouth=(1.413, .014, 14, .0014), mcol=(170, 90, 100), nose=(250, 150, 150), noser=.0045)
    if part == 'hair':
        i = np.linalg.norm(C - col['hairin'], axis=1) < .2; o = H.hairpaint(P, N, C, noise, mix, (190, 24, 60), (255, 104, 116), (255, 176, 180)); C = np.where(i[:, None], mix(C, np.array([120, 66, 136]) / 255, .5 * ss(.5, .7, noise(P * [20, 20, 3]))), o); return C
    if part == 'suit':
        up = z > .92; edge = .925 + .034 * H.zig(a * 4.1); m = ss(-.0015, .0015, z - edge) * ss(.0015, -.0015, x - (.128 - .55 * np.clip(z - 1.165, 0, .1))) * up       # 赤い袖なしの上着
        C = mix(C, col['red'], m); red = red | (m > .5); C = mix(C, col['redd'], ss(1.245, 1.247, z) * ss(.075, .065, x) * up + .8 * ss(.004, .002, np.abs(z - .872)))
        lo = (z < .874) & (z > .55); C = np.where(lo[:, None], col['red'], C); red = red | lo
        C = mix(C, col['redd'], ss(1.255, 1.257, z) * ss(.075, .065, x) * ss(1.345, 1.340, z))
        hx, hz = x / .046, (z - 1.158) / .044; ht = (hx ** 2 + (hz - .75 * np.sqrt(np.abs(hx))) ** 2); C = mix(C, col['white'], ss(1.05, .95, ht) * (y < 0) * up); red = red & (ht > 1)
    if part == 'body': lo = (x < .20) & (z < .874) & (z > .625 + .022 * H.zig(np.arctan2(y, x - .098) * 1.4)); C = np.where(lo[:, None], col['red'], C); red = red | lo          # 短いズボン
    if part in ('body', 'suit', 'tail', 'wingbone'):
        st = noise(P * [60, 60, 9]); C = mix(C, col['redd'], .38 * ss(.56, .62, st) * red); C = mix(C, col['redl'], .38 * ss(.42, .34, st) * red)
        if part != 'wingbone': C = mix(C, np.array([232, 188, 176]) / 255, .45 * ss(.56, .68, noise(P * [26, 26, 7] + 3)) * ~red)
        if part == 'body': C = mix(C, col['redd'], .7 * ss(.0035, .0015, np.min([np.abs(x - q) for q in (.103, .139)], 0)) * ss(-.115, -.125, y) * (z < .06))
    if part == 'horn': C = mix(C, col['hornd'], .75 * ss(.1, .8, -N[:, 2]) + .35 * ss(.5, .7, noise(P * [30, 30, 30]))); C = mix(C, col['tip'], ss(1.690, 1.660, z) * (x > .22))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': g = noise(q * [34, 34, 5]); return g * .0030, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .62)
        g = noise(q * [38, 38, 10]) * (part in ('suit', 'tail', 'body')); return g * .0030, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .80 if part != 'horn' else .5)
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['redd'], .55 * ss(.22, .18, np.minimum(u, 1 - u)) + .35 * ss(.5, .62, noise(P * 7))); c = mix(c, col['redl'], .35 * ss(.62, .66, v + .1 * np.sin(u * 12)))
    return c, lambda q: noise(q * 34) * .0020, np.full(len(P), .7)
