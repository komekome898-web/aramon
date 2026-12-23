"""キュービ(属性 fox)。九本の尾を持つ狐の子。長い紺の髪、白い衣に紫の帯、ちょうちんを連れている。"""
import numpy as np
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss

NAME = 'fox'
MOTION = 'kitsune'
CRISP = True
EXTRA = {'bound': 1.75, 'glow': .40, 'dim': .68}
PALETTE = {'skin': (255, 246, 238), 'earin': (252, 246, 236), 'white': (250, 251, 255), 'blue': (158, 192, 236), 'hair': (42, 54, 104), 'hairin': (66, 112, 172), 'purple': (92, 66, 168), 'brown': (98, 66, 46), 'orange': (250, 168, 82), 'cream': (252, 246, 236), 'leaf': (44, 150, 70), 'lamp': (255, 196, 66), 'lampd': (232, 104, 26), 'black': (44, 32, 34)}
SHADE = (.66, .60, .66)
BONES = {**H.BONES, **H.HAIR, 'ear1L': ('head', (.105, .02, 1.75), (.125, .02, 1.88)), 'ear2L': ('ear1L', (.125, .02, 1.88), (.135, .03, 2.06)),
         'cape1': ('hips', (0, .12, .88), (0, .44, 1.00)), 'cape2': ('cape1', (0, .44, 1.00), (0, .74, 1.22)), 'crest1': ('chest', (0, .02, 1.20), (.10, -.10, 1.60)), 'skirtL': ('hips', (.07, .0, .80), (.18, .0, .28))}
BONE_R = {**H.BONE_R, 'cape1': .4, 'cape2': .4, 'skirt': .16}
TEXEL = {'head': 3.4, 'tails': .75, 'lamp': 1.6, 'ears': 1.2, 'dress': 1.1}
# 尾: (外への角度, 上への角度, 長さ, 太さ)
TAILS = [(0, 62, .86, .125), (36, 44, .92, .125), (66, 56, .90, .118), (64, 14, .90, .125), (44, -20, .88, .120)]


def tails(mat='cream', T=TAILS):
    """根元が細く、先の手前でふくらみ、筆のように尖る九本の尾"""
    t = Part('tails', voxel=.0120, tris=3000); t.bones = ['cape1', 'cape2']
    for az, el, L, R in T:
        a, l = np.radians(az), np.radians(el); u = np.array([np.sin(a) * np.cos(l), np.cos(a) * np.cos(l), np.sin(l)]); p0 = np.array([0, .10, .88]); bend = np.array([0, .10, .12])
        t.chain([(*(p0 + u * L * s + bend * s * s), R * k) for s, k in ((0, .30), (.20, .58), (.46, .96), (.68, 1.0), (.88, .62), (1.02, .24), (1.14, .02))], n=6, k=.02, mat=mat, mirror=az > 0)
        for j in range(4):                   # 先に寄り添う毛束
            w = np.array([np.cos(j * 1.57 + .5), 0, np.sin(j * 1.57 + .5)]); w = w - u * (w @ u); c = p0 + u * L * .70 + bend * .5; tuft(t, c + w * R * .50, u * 1.6 + w * .16, L * .30, R * .46, bend=(0, 0, .05), k=.03, mat=mat, mirror=az > 0)
    return t


def tailmark(P, noise):
    """尾の付け根からの道のり(毛先に向かうぎざぎざ入り)"""
    q = P - [0, .10, .88]; d = np.linalg.norm(q, axis=1); u = q / d[:, None].clip(.05); return d, noise(u * 17), noise(u * 34 + d[:, None] * 1.4)


def long_hair(r, bangs=1.545, side=.90, back=.74, w=.052):
    """切りそろえた前髪と、まっすぐ長い髪"""
    L = lambda *a, **k: H.lock(r, *a, flare=.035, **k)
    L([(0, 1.79, .004), (0, 1.70, .010), (0, bangs + .055, .014), (0, bangs, .010)], w=.034, tip=.010, peak=.6)
    for i, a in enumerate((15, 29, 43)): L([(a * .7, 1.785, .004), (a * .95, 1.70, .010), (a, bangs + .055, .014), (a + 1, bangs - .004 + .006 * (i % 2), .010)], w=.034, tip=.010, peak=.6)
    for a0, a, z, w_ in ((44, 62, side, .040), (60, 78, side - .05, .050), (76, 96, side - .02, .054)): L([(a0, 1.785, .004), (a, 1.64, .014), (a, 1.42, .024), (a + 2, 1.15, .030), (a + 6, z, .040)], w=w_, h=.018)
    for i, a in enumerate((116, 137, 158)): L([(a * .92, 1.785, .004), (a, 1.64, .012), (a, 1.40, .020), (a, 1.05, .022), (a - 2, back + .05 * (i % 2), .012)], w=.060, h=.020)
    L([(180, 1.785, .004), (180, 1.64, .012), (180, 1.40, .020), (180, 1.05, .022), (180, back, .012)], w=.062, h=.020, mirror=False)


def parts():
    b = Part('body', voxel=.0072, tris=2100); b.bones = H.BODY; H.body(b)
    b.chain(H.part_of(H.LEG, .10, .50, .010), k=.010, mat='brown', mirror=True); b.chain(H.part_of(H.ARM, .80, 1.04, .010), k=.010, mat='brown', mirror=True); b.ball((.412, -.055, .745), (.032, .042, .054), k=.015, mat='brown', mirror=True)
    for i in range(7): a = i * 2 * np.pi / 7; c, s = np.cos(a), np.sin(a); b.cone((.11 + .048 * c, -.008 + .048 * s, .48), (.108 + .062 * c, -.008 + .062 * s, .56), .020, .002, k=.006, mat='brown', mirror=True); b.cone((.300 + .030 * c, .03 + .030 * s, 1.02), (.280 + .040 * c, .03 + .040 * s, 1.075), .014, .002, k=.006, mat='brown', mirror=True)
    g = Part('geta', voxel=.0070, tris=460, bone='foot'); g.box((.121, -.02, .028), (.050, .108, .030), round=.012, k=.003, mat='purple', mirror=True); g.chain([(.080, -.02, .070, .014), (.122, -.055, .092, .016), (.166, -.02, .070, .014)], n=5, k=.003, mat='black', mirror=True)
    for z in (.120, .160): g.cone((.119, .024, z), (.119, .024, z + .018), .048, .048, k=.004, mat='black', mirror=True)
    d = Part('dress', voxel=.0082, tris=3000); d.soft = .002; d.bones = ['hips', 'spine', 'chest', 'skirt', 'clav']
    d.chain(H.fat(H.TORSO, .014), k=.03, mat='white'); d.cone((.05, .02, 1.215), (.135, .02, 1.202), .058, .052, k=.03, mat='white', mirror=True); d.chain([(0, .02, .92, .106), (0, .02, .74, .160), (0, .03, .54, .218), (0, .04, .34, .272)], n=5, k=.04, mat='white')
    for i in range(7): a = np.radians(-90 + (i + .5) * 180 / 7); c, s = np.cos(a), np.sin(a); d.chain([(.09 * c, .02 + .09 * s, .88, .02), (.165 * c, .02 + .165 * s, .62, .026), (.255 * c, .04 + .255 * s, .36, .034)], n=4, k=.035, mat='white', mirror=True)        # ひだ
    H.fringe_ring(d, .37, .252, .20, 'white', n=9, rad=.048, out=.12, k=.018, seed=3)
    d.chain([(0, .02, .78, .11), (0, .02, .58, .190), (0, .04, .34, .245), (0, .04, .10, .30)], n=4, k=.005, cut=True, mat='blue'); d.cone((0, -.17, .82), (0, -.40, .16), .004, .20, k=.006, cut=True, mat='blue')
    d.chain([(0, .010, 1.055, .123), (0, .008, 1.120, .127)], k=.005, mat='purple')
    d.chain([(.0, -.100, 1.255, .010), (.045, -.080, 1.310, .020), (.078, -.010, 1.330, .014), (.05, .06, 1.325, .012), (0, .08, 1.320, .012)], n=5, k=.010, mat='blue', mirror=True)
    h = Part('head', voxel=.0058, tris=760, bone='head'); H.face_shape(h)
    r = Part('hair', voxel=.0076, tris=3200); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; H.cap(r); long_hair(r)
    for a in (70, 100, 130, 160): H.lock(r, [(a, 1.56, -.03), (a, 1.30, -.012), (a, 1.02, -.008)], w=.075, h=.012, mat='hairin', flare=.03)
    e = Part('ears', voxel=.0062, tris=760); e.soft = .002; e.bones = ['ear1', 'ear2']
    e.chain([(.108, .03, 1.735, .060), (.124, .03, 1.86, .060), (.136, .035, 1.99, .038), (.142, .04, 2.12, .003)], k=.01, mat='orange', mirror=True); e.chain([(.110, -.050, 1.76, .040), (.124, -.052, 1.87, .040), (.136, -.030, 1.98, .024), (.141, -.012, 2.06, .003)], k=.006, cut=True, mat='earin', mirror=True)
    for x, w, l in ((.075, (-.3, -.35, 1), .11), (.115, (.1, -.6, 1), .10), (.155, (.6, -.3, .9), .10), (.165, (1, -.1, -.1), .07)): tuft(e, (x, -.030, 1.742), w, l, .026, k=.010, mat='white', mirror=True)
    q = Part('leafy', voxel=.0046, tris=200, bone='head', only=True); M = rot(14, -34, 28); q.ball((.02, -.105, 1.835), (.080, .040, .010), M, k=.002, mat='leaf'); q.cone((.02, -.105, 1.835), np.array([.02, -.105, 1.835]) + M @ [.105, 0, 0], .016, .002, k=.012, mat='leaf')
    m = Part('lamp', voxel=.0064, tris=1000, bone='crest1', only='R'); c = np.array([.56, -.10, 1.38]); m.ball(c, (.118, .118, .128), k=.002, mat='lamp')
    for z in (-.09, -.055, -.018, .018, .055, .09): m.ball(c + [0, 0, z], (.1205 * np.sqrt(1 - (z / .131) ** 2),) * 2 + (.010,), k=.008, mat='lamp')
    m.cone(c + [0, 0, .118], c + [0, 0, .150], .066, .062, k=.003, mat='black'); m.cone(c + [0, 0, .150], c + [0, 0, .182], .044, .036, k=.003, mat='black'); m.cone(c - [0, 0, .118], c - [0, 0, .145], .060, .050, k=.003, mat='black')
    m.chain([(*(c + [0, 0, .18]), .014), (*(c + [-.04, .0, .26]), .020), (*(c + [-.12, .01, .25]), .030), (*(c + [-.175, .01, .12]), .038), (*(c + [-.190, .01, -.06]), .034), (*(c + [-.185, .01, -.16]), .010)], n=7, k=.008, mat='purple'); m.chain([(*(c - [0, 0, .14]), .006), (*(c - [0, 0, .20]), .006), (*(c - [0, 0, .25]), .032), (*(c - [0, 0, .34]), .003)], n=5, k=.006, mat='cream')
    return [b, g, d, h, r, e, q, tails(), m]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head':
        s = ss(.45, .6, noise(np.c_[x * 60 + z * 90, z * 20, x * 0])); C = mix(C, k((250, 130, 96)), .85 * ss(.030, .012, np.hypot((x - .138) * .9, (z - 1.452) * .8)) * (.55 + .45 * s)); C = mix(C, k((250, 190, 150)), .5 * ss(.010, .003, np.abs(z - 1.548 - .10 * (x - .09))) * ss(.045, .02, np.abs(x - .10)))
        return H.look(P, C, mix, (118, 104, 202), (44, 34, 104), lash=(28, 24, 44), x0=.086, z0=1.500, w=.048, top=.026, bot=.026, lid=(.016, .16), iw=.026, ih=.030, dx=-.004, pupil=.40, hl=((.10, .10, .13, .16),), th=.0072, wing=.022, wslope=.12, low=.25, dbl=True, mouth=(1.412, .012, -16, .0015), mcol=(200, 80, 70), nose=None)
    if part == 'hair':
        i = np.linalg.norm(C - col['hairin'], axis=1) < .12; o = H.hairpaint(P, N, C, noise, mix, (22, 28, 66), (72, 88, 146), (206, 200, 206), zs=1.705); return np.where(i[:, None], C, o)
    if part == 'dress':
        w = C.min(1) > .9; pu = (C[:, 2] - C[:, 1] > .3); a = np.arctan2(x, -(y - .01)); C = mix(C, col['blue'], .75 * ss(.55, .64, noise(np.c_[np.sin(a) * 11, np.cos(a) * 11, z * 1.4])) * ss(.95, .75, z) * w); C = mix(C, col['blue'], .85 * ss(.0, .05, .40 + .07 * H.zig(a * 5) - z) * w)
        C = mix(C, col['white'], ss(-.002, .002, z - (1.098 + .032 * H.zig(a * 4.2))) * pu); C = mix(C, col['white'], ss(-.002, .002, (1.052 + .020 * H.zig(a * 4.2 + .3)) - z) * pu); C = mix(C, k((60, 40, 122)), .6 * ss(.52, .62, noise(P * [70, 70, 9])) * pu * (z < 1.10) * (z > 1.06)); C = mix(C, k((60, 66, 110)), .8 * ss(.004, .002, np.abs(x - .5 * np.clip(z - 1.21, 0, 1))) * (y < 0) * ss(1.17, 1.19, z) * w)
    elif part == 'body': br = C[:, 0] < .6; C = mix(C, k((58, 36, 28)), .55 * ss(.55, .63, noise(P * [50, 50, 9])) * br); C = mix(C, col['orange'], .8 * ss(.84, .80, z) * ~br * (x < .24))
    elif part == 'ears':
        o = C[:, 2] < .6; t = z + .05 * (noise(P * [40, 40, 9]) - .5); C = mix(C, k((92, 52, 34)), ss(1.84, 1.93, t) * o); C = mix(C, col['black'], ss(1.96, 2.04, t) * o)
    elif part == 'tails':
        d, s, f = tailmark(P, noise); C = mix(C, col['orange'], ss(.50, .47, d + .30 * (s - .5) + .10 * (f - .5)) * ss(.06, .12, d)); C = mix(C, k((214, 206, 204)), .55 * ss(.55, .62, f) * ss(.40, .55, d)); C = mix(C, k((214, 118, 50)), .5 * ss(.56, .63, f) * ss(.5, .35, d))
    elif part == 'leafy': C = mix(C, k((120, 210, 110)), .7 * ss(.003, .0015, np.abs(np.sin((x * 60 + z * 40)) * .012)))
    elif part == 'lamp':
        c = np.array([.56, -.10, 1.38]); L = (C[:, 0] > .9) & (C[:, 2] < .5); q = P - c; C = mix(C, k((255, 230, 120)), .8 * ss(.45, .9, noise(P * [22, 22, 60])) * L); C = mix(C, col['lampd'], .55 * ss(.05, .11, np.abs(q[:, 2])) * L)
        ex = np.abs(q[:, 0]); f = ss(-.04, -.06, q[:, 1]) * L; e = .0015; C = mix(C, k((240, 116, 40)), .85 * ss(.034, .026, np.hypot(ex - .070, q[:, 2] + .012)) * f); ey = np.maximum(ss(.0055, .003, np.abs(q[:, 2] - .030 - .004 * np.cos((ex - .040) * 90))), ss(.0055, .003, np.abs(q[:, 2] - .056))) * ss(.028, .025, np.abs(ex - .042)); mo = np.maximum(ss(.0065, .004, np.abs(q[:, 2] + .056 - 9 * ex ** 2)) * ss(.054, .050, ex), ss(.005, .003, np.abs(q[:, 2] + .030)) * ss(.018, .015, np.abs(ex - .026))); C = mix(C, col['black'], np.maximum(ey, mo) * f)
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': g = noise(q * [34, 34, 4]); return g * .0030, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .58)
        if part in ('tails', 'ears'): g = noise(q * [40, 26, 26]); return g * .0035, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .80)
        g = noise(q * [24, 24, 6]) * (part == 'dress'); return g * .004, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'lamp': .45, 'geta': .4, 'leafy': .4}.get(part, .8))
    return f
