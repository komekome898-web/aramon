"""都華咲・西(ピクシーのSSR)。金色のおかっぱに、だぼっとした編みカーディガンと格子柄のリボンの小悪魔。赤い翼としっぽ。スカートは長く仕立てる。"""
import numpy as np
import human as H
import pixie_v1 as B
from sculpt import Part, Blade, smoothstep as ss
from pixie_v1 import MOTION, BONES, BONE_R

NAME = 'tsukasa_ssr'
CRISP = True
EXTRA = {'bound': 1.55, 'glow': .42, 'dim': .66}
PALETTE = {**B.PALETTE, 'skin': (255, 226, 210), 'hair': (250, 214, 104), 'hairin': (196, 148, 62), 'knit': (238, 214, 142), 'knitd': (196, 160, 86), 'knitl': (255, 240, 190), 'white': (250, 250, 248), 'shade': (204, 208, 216), 'plaid': (60, 84, 112), 'plaidd': (34, 50, 72), 'plaidl': (196, 214, 222), 'button': (176, 124, 56), 'red': (142, 44, 48), 'redd': (84, 18, 26), 'redl': (196, 90, 88), 'claw': (110, 32, 38), 'fout': (142, 44, 48), 'finn': (112, 32, 40)}
SHADE = (.66, .52, .52)
BONES = {**BONES, 'skirtL': ('hips', (.06, .02, .84), (.20, .02, .46))}
TEXEL = {'head': 3.4, 'cardigan': 1.5, 'skirt': 1.3, 'bow': 1.6, 'membrane': .8}


def parts():
    P0 = {p.name: p for p in B.parts()}; w, t = P0['wingbone'], P0['tail']
    b = Part('body', voxel=.0072, tris=2100); b.soft = .002; b.bones = H.BODY; H.body(b); b.ball((.121, -.026, .048), (.052, .104, .050), k=.02, mat='white', mirror=True)
    for i in range(8): z = .115 + i * .044; q = [np.interp(z, [.12, .31, .44], [H.LEG[4][j], H.LEG[3][j], H.LEG[2][j]]) for j in range(3)]; b.ball((q[0], q[1], z), (.066 - .0012 * i + .004 * (i % 2), .066 - .0012 * i + .004 * (i % 2), .030), k=.010, mat='white', mirror=True)        # ゆるい靴下
    d = Part('cardigan', voxel=.0076, tris=2800); d.soft = .002; d.bones = ['hips', 'spine', 'chest', 'clav', 'arm', 'fore']
    d.chain([(0, .02, .815, .138), (0, .018, .95, .134), (0, .014, 1.10, .136), (0, .02, 1.195, .118)], k=.03, mat='knit'); d.chain([(0, .02, .770, .126), (0, .02, .800, .126)], k=.010, mat='knit'); d.cone((.05, .02, 1.225), (.165, .02, 1.205), .066, .062, k=.03, mat='knit', mirror=True)
    d.chain([(.175, .02, 1.20, .064), (.245, .028, 1.10, .064), (.31, .03, 1.0, .062), (.36, -.005, .90, .068), (.392, -.032, .825, .060)], k=.02, mat='knit', mirror=True); d.chain([(.394, -.034, .810, .046), (.404, -.043, .775, .044)], k=.010, mat='knit', mirror=True)
    d.cone((0, -.17, 1.345), (0, -.150, 1.090), .090, .004, k=.008, cut=True, mat='white')
    for z in (1.075, 1.005, .935, .865, .800): d.ball((0, .016 - np.interp(z, [.8, 1.1], [.140, .138]), z), (.0105, .007, .0105), k=.001, mat='button')
    c = Part('collar', voxel=.0062, tris=620, bone='chest'); c.soft = .002; c.chain([(0, .015, 1.17, .116), (0, .015, 1.245, .070), (0, .012, 1.268, .054)], k=.02, mat='white')
    for a, e, w0, w1 in (((.030, -.058, 1.295), (.085, -.110, 1.225), .022, .050), ((.085, -.110, 1.225), (.090, -.138, 1.165), .050, .004)): c.add(Blade(np.array(a), np.array(e), w0, w1, .010, .008, np.array([.4, -1., .5])), k=.006, mat='white', mirror=True)
    c.chain([(.030, -.058, 1.292, .014), (.068, .0, 1.300, .014), (.050, .055, 1.304, .014), (0, .072, 1.304, .014)], n=5, k=.006, mat='white', mirror=True)
    o = Part('bow', voxel=.0058, tris=620, bone='chest'); o.soft = .002; q = np.array([0, -.160, 1.165]); o.ball(q, (.021, .020, .024), k=.003, mat='plaid')
    for a, e, w0, w1 in ((q, q + [.075, .012, .012], .012, .042), (q + [.075, .012, .012], q + [.105, .022, .012], .042, .034), (q, q + [.042, .004, -.060], .010, .024), (q + [.042, .004, -.060], q + [.052, .008, -.092], .024, .018)): o.add(Blade(a, e, w0, w1, .013, .010, np.array([.2, -1., 0])), k=.004, mat='plaid', mirror=True)
    s = Part('skirt', voxel=.0084, tris=1600); s.soft = .003; s.bones = ['hips', 'skirt']; H.pleats(s, .82, .455, .142, .262, 'plaid', 'plaidd', n=10)
    h = Part('head', voxel=.0058, tris=760, bone='head'); H.face_shape(h, jaw=.96)
    r = Part('hair', voxel=.0072, tris=3000); r.bones = ['head', 'hair1']; r.soft = .002; H.cap(r); L = lambda *a, **k: H.lock(r, *a, flare=.08, **k)
    L([(0, 1.79, .004), (1, 1.70, .010), (2, 1.60, .014), (1, 1.512, .006)], w=.034, mirror=False); L([(10, 1.79, .004), (15, 1.70, .012), (18, 1.61, .016), (17, 1.518, .008)], w=.036); L([(22, 1.785, .004), (31, 1.70, .012), (36, 1.61, .016), (37, 1.510, .006)], w=.038)
    L([(36, 1.785, .004), (48, 1.68, .014), (55, 1.54, .022), (52, 1.325, .012)], w=.050, h=.018); L([(50, 1.785, .004), (66, 1.66, .016), (72, 1.50, .026), (66, 1.275, .012)], w=.058, h=.020); L([(68, 1.785, .004), (86, 1.66, .014), (91, 1.50, .026), (88, 1.265, .014)], w=.062, h=.020)
    for a, z in ((110, 1.262), (132, 1.255), (155, 1.258)): L([(a * .9, 1.785, .004), (a, 1.66, .014), (a, 1.48, .026), (a - 2, z, .010)], w=.064, h=.020)
    L([(180, 1.785, .004), (180, 1.66, .014), (180, 1.48, .026), (180, 1.255, .010)], w=.064, h=.020, mirror=False)
    for a in (62, 84, 106, 128, 150, 172): L([(a, 1.56, -.030), (a, 1.42, -.016), (a, 1.27, -.012)], w=.052, h=.014, mat='hairin')
    return [b, d, c, o, s, h, r, w, t]


def sheets(): return B.sheets()
def displace(part, P, N): return np.zeros(len(P))


def tartan(C, u, v, col, mix, s=.052):
    f = lambda q, o, w: ss(w, w * .5, np.abs(((q / s + o) % 1) - .5) * s); C = mix(C, col['plaidd'], .5 * np.maximum(f(u, .5, .013), 0) + .5 * f(v, .5, .013)); return mix(C, col['plaidl'], .85 * np.maximum(f(u, 0, .0036), f(v, 0, .0036)))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; dn, up = ss(.0, -.8, N[:, 2]), ss(.35, .9, N[:, 2]); w = C.min(1) > .93
    if part == 'head':
        C = mix(C, k((255, 156, 146)), .45 * ss(.042, .010, np.hypot(x - .112, (z - 1.440) * 1.4)))
        return H.look(P, C, mix, (92, 176, 160), (22, 76, 78), lash=(92, 58, 34), x0=.080, z0=1.490, w=.044, top=.032, bot=.029, lean=.04, iw=.026, ih=.034, pupil=.36, hl=((-.30, .35, .24, .22), (.34, -.45, .12, .10)), th=.0058, wing=.014, wslope=.15, low=.35, dbl=True, brow=(1.560, -.05, .0022, .028, (196, 146, 70)), mouth=(1.412, .018, 13, .0020), mcol=(204, 96, 92), nose=(240, 166, 150), noser=.0035)
    if part == 'hair': i = np.linalg.norm(C - col['hairin'], axis=1) < .10; return np.where(i[:, None], C, H.hairpaint(P, N, C, noise, mix, (212, 160, 56), (255, 240, 170), (255, 250, 216), zs=1.695))
    if part in ('tail', 'wingbone'): return mix(mix(C, col['redd'], .5 * ss(.5, .6, noise(P * 14)) + .4 * dn), col['redl'], .5 * up)
    if part == 'cardigan':
        n = np.linalg.norm(C - col['knit'], axis=1) < .14; a = np.arctan2(P[:, 0], -(y - .02)) * .135; a = np.where(x > .21, np.arctan2(y - .0, x - .31) * .06, a); u, v = a / .0135, z / .0125; s = np.abs((v + .9 * np.abs(u % 1 - .5) * 2) % 1 - .5); C = mix(C, col['knitd'], (.50 * ss(.16, .04, s) + .40 * dn + .35 * ss(.54, .62, noise(P * 7))) * n); C = mix(C, col['knitl'], .45 * ss(.36, .48, s) * n)
        for c0 in (.055, .105): q = np.abs(np.abs(a) - c0 - .009 * np.sin(z * 62)); q2 = np.abs(np.abs(a) - c0 + .009 * np.sin(z * 62)); C = mix(C, col['knitl'], .8 * ss(.007, .003, np.minimum(q, q2)) * n * (x < .2) * (z > .83)); C = mix(C, col['knitd'], .7 * ss(.0024, .001, np.abs(np.minimum(q, q2) - .008)) * n * (x < .2) * (z > .83))                          # 縄編み
        rib = (z < .815) & (x < .2) | (x > .378) & (z < .83); C = mix(C, col['knitd'], .6 * ss(.35, .15, np.abs(np.sin(a * 190))) * rib * n); C = mix(C, col['knitd'], .85 * ss(.0030, .0016, np.abs(x - .016)) * (y < 0) * (z < 1.12) * n); return mix(C, col['shade'], .5 * dn * w)
    if part == 'skirt': a = np.arctan2(P[:, 0], -(y - .02)); q = (np.abs(a) * 10 / np.pi) % 1; C = tartan(C, a * .19, z, col, mix, .060) * (1 - .45 * ss(.14, .03, np.minimum(q, 1 - q)))[:, None]; return mix(C, col['plaidd'], .4 * dn)
    if part == 'bow': return mix(tartan(C, x + .3 * z, z - .3 * x, col, mix, .040), col['plaidd'], .4 * dn)
    if part == 'body': s = ~w; C = mix(C, k((240, 176, 156)), .4 * dn * s); C = np.where(((z > .46) & (z < .92) & (x < .235) | (z >= .92) & (z < 1.18) & (x < .17))[:, None], col['plaidd'], C)
    return mix(C, col['shade'], (.65 * ss(.52, .60, noise(P * [12, 12, 30])) + .6 * dn) * w)


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': g = noise(q * [34, 34, 4]); return g * .0026, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .42)
        return noise(q * 60) * .0022 * (part == 'cardigan') + noise(q * [18, 18, 40]) * .003 * (part == 'body') * (q[:, 2] < .46), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'cardigan': .95, 'wingbone': .5, 'tail': .45}.get(part, .8))
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['redd'], .7 * ss(.50, .60, noise(P * [9, 9, 6])) + .5 * ss(.10, .03, np.minimum(u, 1 - u))); return mix(c, col['redl'], .4 * ss(.44, .36, noise(P * [9, 9, 6]))), lambda q: noise(q * 24) * .004, np.full(len(P), .6)
