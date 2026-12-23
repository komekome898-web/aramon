"""タマモノマエ(キュービのSSR)。髪も瞳も左右で色が違う狐の巫女。白と紺の狐火の霊、青いちょうちん、青白い九尾を連れる。"""
import numpy as np
import human as H
import fox_v1 as B
from sculpt import Part, rot, tuft, smoothstep as ss
from fox_v1 import MOTION, sheets, displace, TAILS

NAME = 'tamamo_ssr'
CRISP = True
EXTRA = {'bound': 1.85, 'glow': .42, 'dim': .66}
PALETTE = {'skin': (252, 244, 248), 'white': (244, 247, 255), 'shade': (170, 188, 240), 'navy': (30, 32, 104), 'navyd': (16, 16, 52), 'blue': (44, 62, 220), 'cyan': (72, 206, 242), 'ice': (206, 246, 255), 'lamp': (20, 52, 190), 'lampl': (170, 236, 255), 'metal': (190, 198, 226), 'yellow': (255, 236, 130), 'nose': (28, 26, 60)}
SHADE = (.46, .46, .70)
BONES = B.BONES
BONE_R = B.BONE_R
TEXEL = {'headL': 3.2, 'headR': 3.2, 'tails': .8, 'foxW': .75, 'foxD': .75, 'lamp': 1.1}
# 狐の霊: (鼻先の向きの角度, 位置, 大きさ)
FOX = {'foxW': [(62, (.30, .26, 1.80), 1.0), (78, (.50, .22, 1.44), 1.0), (40, (.52, .16, 1.04), .95), (70, (.62, .20, .64), .9)], 'foxD': [(58, (.32, .26, 1.78), 1.0), (80, (.54, .22, 1.40), 1.05), (50, (.52, .16, 1.00), .95), (74, (.60, .20, .60), .9)]}


def fox(p, e, az, c, s, mat):
    a = np.radians(az); f = np.array([np.sin(a), -np.cos(a), -.10]); r = np.array([np.cos(a), np.sin(a), 0]); u = np.array([0, 0, 1.]); c = np.array(c); s = s * 1.18; at = lambda x, y, z: c + (f * x + r * y + u * z) * s
    p.ball(at(0, 0, 0), np.array([.100, .100, .092]) * s, k=.02, mat=mat); p.cone(at(.05, 0, -.010), at(.185, 0, -.040), .062 * s, .028 * s, k=.03, mat=mat); p.ball(at(.205, 0, -.026), np.full(3, .017 * s), k=.004, mat='nose')
    for g in (1, -1):
        p.chain([(*at(-.01, g * .055, .060), .040 * s), (*at(-.015, g * .070, .125), .032 * s), (*at(-.02, g * .078, .205), .002)], n=3, k=.012, mat=mat); e.ball(at(.082, g * .052, .012), np.array([.020, .020, .012]) * s, k=.001, mat='cyan' if mat == 'white' else 'yellow')
        for z, l in ((-.02, .12), (-.07, .13)): tuft(p, at(-.02, g * .070, z), -f * .7 + r * g * .8 - u * .5, l * s, .040 * s, k=.02, mat=mat)
    for z in (.05, -.02, -.08): tuft(p, at(-.06, 0, z), -f - u * .5, .17 * s, .058 * s, k=.03, mat=mat)


def parts():
    out = []; b = Part('body', voxel=.0076, tris=2100); b.bones = H.BODY; H.body(b)
    b.chain(H.part_of(H.ARM, .78, 1.20, .014), k=.012, mat='navy', mirror=True); b.chain(H.part_of(H.LEG, .40, .80, .010), k=.012, mat='blue', mirror=True)
    for i in range(7): a = i * 2 * np.pi / 7; c, s = np.cos(a), np.sin(a); b.cone((.11 + .045 * c, -.008 + .045 * s, .43), (.112 + .062 * c, -.008 + .062 * s, .34), .024, .003, k=.008, mat='blue', mirror=True); b.cone((.392 + .028 * c, -.03 + .028 * s, .83), (.410 + .046 * c, -.045 + .046 * s, .765), .018, .003, k=.008, mat='white', mirror=True)
    d = Part('dress', voxel=.0090, tris=3000, soft=.004); d.bones = ['hips', 'spine', 'chest', 'skirt', 'clav']; d.chain(H.fat(H.TORSO, .018), k=.03, mat='navy'); d.cone((.05, .02, 1.215), (.14, .02, 1.20), .062, .056, k=.03, mat='navy', mirror=True)
    d.chain([(0, .03, .92, .118), (0, .04, .66, .20), (0, .06, .38, .30), (0, .08, .27, .345)], n=5, k=.05, mat='navy'); H.fringe_ring(d, .27, .330, .22, 'navy', n=9, rad=.066, out=.35, k=.02, seed=3, front=38); H.fringe_ring(d, .62, .200, .17, 'navyd', n=9, rad=.046, out=.55, k=.018, seed=8, front=30); H.fringe_ring(d, .44, .262, .17, 'navyd', n=10, rad=.048, out=.50, k=.018, seed=9, front=34)
    d.chain([(0, .03, .86, .09), (0, .04, .66, .165), (0, .06, .38, .265), (0, .08, .0, .42)], n=5, k=.006, cut=True, mat='blue'); d.cone((0, -.20, .80), (0, -.52, .0), .02, .32, k=.008, cut=True, mat='blue')
    H.fringe_ring(d, .935, .104, .055, 'white', n=9, rad=.026, out=.9, k=.012, seed=5); d.chain([(0, .02, .935, .112), (0, .02, .950, .112)], k=.006, mat='white'); H.fringe_ring(d, 1.00, .112, .11, 'navyd', n=6, rad=.034, out=.4, k=.014, seed=6)
    d.chain([(.050, -.070, 1.285, .022), (.040, -.100, 1.225, .024), (.018, -.116, 1.165, .020), (0, -.118, 1.125, .010)], n=4, k=.010, mat='white', mirror=True)
    for x, y, w, l in ((.15, -.02, (1, -.5, -.35), .13), (.17, .05, (1, .3, -.25), .14), (.13, -.06, (.7, -.8, -.6), .11)): tuft(d, (x, y, 1.225), w, l, .040, k=.016, mat='white', mirror=True)
    f = Part('ruff', voxel=.0095, tris=1500, bone='chest'); f.soft = .004                        # 頭の後ろに広がる紺の毛のえり
    for i in range(8):
        a = np.radians(-22 + i * 15.5); u = np.array([np.cos(a), .10, np.sin(a)]); c = np.array([.0, .17, 1.38]); tuft(f, c + u * .12, u, .37 + .05 * (i % 2), .072, bend=(0, .1, 0), k=.03, mat='navyd', mirror=True)
        if i < 7: v = np.array([np.cos(a + .13), .02, np.sin(a + .13)]); tuft(f, c + [0, -.045, 0] + v * .10, v, .27, .055, k=.02, mat='blue', mirror=True)
    out += [b, d, f]
    for nm, only in (('headL', True), ('headR', 'R')):                # 瞳の色が左右で違うので、顔を半分ずつ作る
        h = Part(nm, voxel=.0058, tris=440, bone='head', only=only); H.face_shape(h); h.box((-1.0015, 0, 1.5), (1, 2, 1), round=.0005, k=.0005, cut=True); out.append(h)
    for nm, only, mat in (('hairL', True, 'white'), ('hairR', 'R', 'navy')):                # 左は白くうねる髪、右は紺のまっすぐな髪
        r = Part(nm, voxel=.0080, tris=1500, only=only); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; H.cap(r, mat=mat); L = lambda *a, **k: H.lock(r, *a, mat=mat, flare=.04, mirror=False, **k); w = only is True
        for a, z in ((4, 1.560), (17, 1.545), (31, 1.555), (44, 1.530)) if w else ((6, 1.590), (20, 1.545), (34, 1.525), (46, 1.500)): L([(a * .6 + (0 if w else 2), 1.79, .004), (a * .85 + 2, 1.70, .014), (a + 1, 1.62, .020), (a + 3, z, .010)], w=.042)
        for i, a in enumerate((56, 74, 94, 116, 138, 160)):
            e = .98 + .04 * (i % 2); f = (.17 - .02 * i) if w else (.09 - .01 * i)
            L([(a * .9, 1.785, .004), (a, 1.64, .016), (a + 2, 1.42, .030), (a - 5 if w else a, 1.20, .040 if w else .034), (a + 5, e + .08, f * .65), (a + 9, e, f)], w=.058, h=.022)
        r.box((-1, 0, 1.4), (1.0, 1, 1), round=.001, k=.001, cut=True, mat=mat); out.append(r)
    e = Part('ears', voxel=.0068, tris=560); e.bones = ['ear1', 'ear2']; e.chain([(.105, .03, 1.735, .066), (.122, .03, 1.86, .062), (.134, .035, 1.99, .036), (.140, .04, 2.12, .003)], k=.01, mat='navyd', mirror=True); e.ball((.112, -.045, 1.865), (.034, .040, .125), rot(0, 4, 0), k=.010, cut=True, mat='navy', mirror=True)
    c = Part('flame', voxel=.0066, tris=360, bone='head'); c.chain([(0, .10, 1.76, .060), (.0, .11, 1.87, .062), (0, .10, 1.97, .030), (0, .09, 2.06, .002)], k=.02, mat='blue'); c.chain([(.04, .08, 1.78, .040), (.075, .08, 1.88, .026), (.070, .07, 1.96, .002)], k=.016, mat='cyan', mirror=True)
    t = B.tails('ice'); out += [e, c, t]
    for nm, only, mat in (('foxW', 'R', 'white'), ('foxD', True, 'navy')):
        p = Part(nm, voxel=.0095, tris=1500, bone='crest1', only=only); p.soft = .003; y = Part(nm.replace('fox', 'gaze'), voxel=.0050, tris=160, bone='crest1', only=only)
        for q in FOX[nm]: fox(p, y, *q, mat)
        out += [p, y]
    m = Part('lamp', voxel=.0072, tris=1000, bone='crest1', only='R'); c = np.array([.88, -.06, 1.34]); m.ball(c, (.125, .125, .155), k=.002, mat='lamp')
    for i in range(8): a = i * np.pi / 4; m.chain([(*(c + [.129 * np.cos(a) * np.cos(j), .129 * np.sin(a) * np.cos(j), .159 * np.sin(j)]), .007) for j in np.linspace(-1.25, 1.25, 7)], n=2, k=.003, mat='metal')
    m.cone(c + [0, 0, .145], c + [0, 0, .180], .070, .085, k=.004, mat='metal'); m.chain([(*(c - [0, 0, .14]), .062), (*(c - [0, 0, .19]), .045), (*(c - [0, 0, .24]), .010)], n=4, k=.004, mat='metal')
    m.chain([(*(c + [0, 0, .19]), .050), (*(c + [.02, 0, .25]), .048), (*(c + [-.01, 0, .32]), .026), (*(c + [.02, 0, .40]), .002)], n=5, k=.01, mat='cyan')
    for g in (1, -1): m.chain([(*(c + [g * .12, 0, .04]), .022), (*(c + [g * .18, 0, .07]), .018), (*(c + [g * .23, 0, .13]), .002)], n=3, k=.006, mat='cyan')
    return out + [m]


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; na = C[:, 2] < .40; wh = C.min(1) > .85
    k = lambda c: np.array(c) / 255; jag = lambda f, s=0: noise(np.c_[np.sin(np.arctan2(x, -y)) * f, np.cos(np.arctan2(x, -y)) * f, z * f * .28] + s)          # 毛の流れに沿う筋
    if part.startswith('head'):
        i, d = ((78, 150, 246), (24, 44, 140)) if part == 'headR' else ((206, 112, 232), (84, 40, 160)); C = mix(C, k((236, 232, 255)), .6 * ss(1.45, 1.40, z)); C = mix(C, k((222, 52, 80)), .85 * ss(.030, .012, np.hypot((x - .142) * .8, (z - 1.510) * 1.4)) * (y < 0))
        return H.look(P, C, mix, i, d, lash=(24, 24, 74), x0=.084, z0=1.492, w=.047, top=.030, bot=.027, lid=(.015, .12), iw=.027, ih=.032, pupil=.36, hl=((-.32, .22, .22, .20),), th=.0072, wing=.024, wslope=.20, low=.3, dbl=True, brow=(1.556, .10, .0014, .026, (90, 80, 150)), mouth=(1.412, .011, -14, .0015), mcol=(214, 110, 130), nose=(230, 120, 130), noser=.003)
    elif part.startswith('hair'):
        if part.endswith('L'): C = mix(H.hairpaint(P, N, C, noise, mix, (188, 196, 240), (255, 255, 255)), k((170, 180, 236)), .7 * ss(1.18, 1.0, z) * ss(.45, .55, jag(14)))
        else: C = H.hairpaint(P, N, C, noise, mix, (14, 14, 52), (52, 60, 176)); C = mix(C, col['blue'], .85 * ss(.56, .62, jag(15, 3)) * ss(1.70, 1.5, z)); C = mix(C, k((90, 110, 240)), .8 * ss(1.02, 1.0, np.abs(z - 1.705) / .016) * ss(.45, .55, jag(20)) * (y < 0))
    elif part in ('dress', 'body', 'ruff', 'ears'):
        C = mix(C, col['navyd'], .75 * ss(.50, .56, jag(16)) * na)
        if part == 'dress': C = mix(C, col['blue'], .9 * ss(.58, .62, jag(20, 4)) * np.maximum(ss(.55, .3, z), ss(.95, 1.05, z)) * na); C = mix(C, col['blue'], .9 * ss(.80, .84, z + .06 * jag(24, 2)) * ss(.93, .90, z) * na)
        C = mix(C, col['shade'], .5 * ss(.45, .8, noise(P * [18, 18, 8])) * wh * (part != 'body')); C = mix(C, col['shade'], .5 * ss(.25, .08, z) * wh * (part == 'body'))
    elif part == 'tails':
        q = P - [0, .10, .88]; d = np.linalg.norm(q, axis=1); u = q / d[:, None].clip(.05); s, f = noise(u * 17 + d[:, None] * 1.2), noise(u * 40 + d[:, None] * 2); C = mix(C, k((62, 222, 240)), .9 * ss(.44, .50, s)); C = mix(C, k((20, 160, 214)), .75 * ss(.60, .64, s)); C = mix(C, np.ones(3), .9 * ss(.60, .66, f) + .9 * ss(.80, .90, d + .20 * (f - .5)))
    elif part == 'foxW': C = mix(C, col['shade'], .65 * ss(.45, .8, noise(P * 11)) * wh + .4 * ss(.2, .9, -N[:, 2]) * wh)
    elif part == 'foxD': C = mix(C, col['blue'], .45 * ss(.2, .9, N[:, 2]) + .35 * ss(.5, .8, noise(P * 10)))
    elif part == 'flame': C = mix(C, col['ice'], .7 * ss(1.94, 1.80, z) * ss(.05, .0, x))
    elif part == 'lamp':
        c = np.array([.88, -.06, 1.34]); q = P - c; L = (C[:, 2] > .75) & (C[:, 0] < .35); ex = np.abs(q[:, 0]); f = (q[:, 1] < -.03) * L; ey = (q[:, 2] > .018 + .35 * ex - .004) * (q[:, 2] < .058) * (np.abs(ex - .052) < .030); mo = (np.abs(q[:, 2] + .042 - .5 * ex + .020 * np.abs(np.sin(ex * 95))) < .017) * (ex < .085)
        C = mix(C, col['nose'], .55 * ss(.3, .9, np.abs(N[:, 2])) * L); C = mix(C, col['lampl'], np.maximum(ey, mo) * f * 1.); C = mix(C, col['ice'], .7 * ss(.24, .19, q[:, 2]) * (q[:, 2] > .186))
    return C


def detail(part, HP, HN, Scales, noise):
    k = 'hair' if part.startswith(('hair', 'tip')) else 'tails' if part in ('ruff', 'foxW', 'foxD', 'tails') else 'head' if part == 'headR' else part
    return B.detail(k, HP, HN, Scales, noise)
