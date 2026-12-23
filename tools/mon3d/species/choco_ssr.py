"""ちょこ(ピクシーのSSR)。白い羽の翼と金の鈴、赤い長い髪の小悪魔。衣装は体をおおう赤いドレスに仕立てる。"""
import numpy as np
import human as H
from sculpt import Part, rot, tuft, feather, smoothstep as ss
from pixie_v1 import MOTION, BONES as PB, BONE_R

NAME = 'choco_ssr'
CRISP = True
EXTRA = {'bound': 1.85, 'glow': .42, 'dim': .66}
PALETTE = {'skin': (255, 220, 198), 'red': (206, 32, 48), 'redd': (124, 10, 28), 'redl': (246, 104, 96), 'hair': (222, 52, 56), 'haird': (134, 16, 30), 'white': (252, 246, 240), 'shade': (222, 198, 192), 'gold': (240, 184, 66), 'goldd': (150, 92, 20), 'horn': (150, 92, 52), 'hornd': (70, 36, 24), 'tights': (246, 226, 218), 'fw': (252, 248, 244)}
SHADE = (.56, .36, .38)
BONES = {**PB, 'hair1': ('head', (0, .16, 1.46), (0, .24, 1.10)), 'hair2': ('hair1', (0, .24, 1.10), (0, .28, .60)), 'skirtL': ('hips', (.07, .02, .84), (.24, .04, .36)),
         'wingAL': ('chest', (.07, .13, 1.16), (.30, .21, 1.40)), 'wingBL': ('wingAL', (.30, .21, 1.40), (.56, .24, 1.60)), 'wing1L': ('wingBL', (.56, .24, 1.60), (.95, .26, 1.76)), 'wing2L': ('wingBL', (.50, .24, 1.60), (.80, .26, 1.20))}
TEXEL = {'head': 3.2, 'prim': .8, 'sec': .8, 'cov': .8, 'gold': .9}
ARM = np.array([(.08, .15, 1.14), (.20, .20, 1.26), (.33, .23, 1.42), (.47, .25, 1.55), (.66, .26, 1.63), (.88, .26, 1.70)])
at = lambda t: np.array([np.interp(t * 5, range(6), ARM[:, i]) for i in range(3)])


def bell(p, c, r): p.ball(c, (r, r, r), k=.003, mat='gold', mirror=True); p.cone((c[0], c[1], c[2] + r * .8), (c[0], c[1], c[2] + r * 1.4), r * .35, r * .25, k=.003, mat='gold', mirror=True)


def parts():
    b = Part('body', voxel=.0076, tris=2100); b.bones = H.BODY; b.soft = .003; H.body(b); b.chain(H.part_of(H.LEG, .40, .80, .004), k=.008, mat='tights', mirror=True); b.chain(H.part_of(H.LEG, .10, .46, .015), k=.010, mat='red', mirror=True); b.ball((.121, -.028, .048), (.052, .108, .050), k=.02, mat='red', mirror=True); b.cone((.121, .06, .05), (.121, .075, .0), .030, .012, k=.008, mat='gold', mirror=True)
    for z, r, x, y, l in ((.475, .058, .11, -.008, .055), (.165, .046, .12, .022, .05)):          # ブーツの白い毛
        for i in range(9): a = i * 2 * np.pi / 9; c, s = np.cos(a), np.sin(a); b.cone((x + r * c, y + r * s, z), (x + (r + .02) * c, y + (r + .02) * s, z - l), .024, .004, k=.008, mat='white', mirror=True); b.ball((x + r * c, y + r * s, z + .012), (.024, .024, .022), k=.01, mat='white', mirror=True)
    d = Part('dress', voxel=.0086, tris=3000, soft=.004); d.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'skirt']; d.chain(H.fat(H.TORSO, .017), k=.03, mat='red'); d.chain([(0, .018, 1.22, .064), (0, .010, 1.315, .052)], k=.02, mat='red'); d.cone((.04, .02, 1.22), (.145, .02, 1.205), .062, .056, k=.03, mat='red', mirror=True)
    d.chain([(0, .02, .92, .112), (0, .02, .74, .170), (0, .03, .56, .235)], k=.05, mat='red'); H.fringe_ring(d, .60, .215, .17, 'red', n=10, rad=.046, out=.35, k=.022, seed=2); d.chain([(0, .02, .78, .10), (0, .02, .58, .205), (0, .03, .30, .30)], k=.006, cut=True, mat='redd')
    for i in range(12):                # 肩をおおう白い毛皮と、腰の毛
        a = np.radians(-90 + (i + .5) * 15); c, s = np.cos(a), np.sin(a); d.ball((.185 * c, .02 + .118 * s, 1.205 - .012 * (i % 2)), (.044, .040, .036), k=.018, mat='white', mirror=True); d.ball((.118 * c, .02 + .112 * s, .895), (.028, .028, .026), k=.014, mat='white', mirror=True)
    tuft(d, (.10, -.06, .895), (1, -.4, -.25), .13, .030, k=.012, mat='white', mirror=True); tuft(d, (.10, -.05, .885), (.8, -.4, -.7), .12, .026, k=.012, mat='white', mirror=True); d.ball((.026, -.150, 1.195), (.032, .022, .030), k=.01, mat='white', mirror=True); d.cone((0, -.135, 1.15), (0, -.128, 1.075), .022, .003, k=.008, mat='white')
    s = Part('sleeve', voxel=.0084, tris=1000); s.bones = ['arm', 'fore']; s.soft = .003; s.chain([(.225, .028, 1.12, .048), (.300, .030, 1.01, .056), (.352, .0, .915, .072), (.398, -.035, .82, .105)], k=.012, mat='white', mirror=True); s.chain([(.385, -.028, .845, .098), (.408, -.045, .79, .122)], k=.004, mat='red', mirror=True)
    for i in range(7): a = i * 2 * np.pi / 7; c, q = np.cos(a), np.sin(a); s.cone((.405 + .085 * c, -.042 + .085 * q, .80), (.425 + .105 * c, -.055 + .105 * q, .72), .036, .003, k=.010, mat='red', mirror=True)
    s.chain([(.360, -.005, .90, .040), (.418, -.052, .76, .108)], k=.006, cut=True, mat='redd', mirror=True)
    h = Part('head', voxel=.0062, tris=760, bone='head'); H.face_shape(h, jaw=.93)
    r = Part('hair', voxel=.0084, tris=4200); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; H.cap(r); L = lambda *a, **k: H.lock(r, *a, flare=.06, **k)
    L([(2, 1.79, .004), (5, 1.71, .012), (7, 1.62, .018), (4, 1.535, .008)], w=.034); L([(10, 1.79, .004), (18, 1.71, .014), (21, 1.61, .020), (18, 1.520, .008)], w=.036); L([(22, 1.785, .004), (33, 1.70, .014), (37, 1.60, .020), (36, 1.505, .008)], w=.038)
    L([(36, 1.785, .004), (50, 1.68, .016), (56, 1.53, .024), (54, 1.34, .020), (50, 1.20, .010)], w=.044, h=.018)
    for i, (a, z, o) in enumerate(((66, .74, .30), (80, .62, .40), (94, .70, .46), (108, .54, .36), (124, .48, .26), (142, .44, .16), (160, .42, .10))): L([(a * .92, 1.785, .004), (a, 1.64, .014), (a + 2, 1.42, .028), (a - 3, 1.14, .05 + o * .12), (a + 3, .88, .06 + o * .42), (a, z, o)], w=.060, h=.024)      # 腰の下まで左右へ広がる長い髪
    L([(180, 1.785, .004), (180, 1.64, .012), (180, 1.42, .026), (180, 1.05, .044), (180, .42, .08)], w=.066, h=.024, mirror=False)
    for a in (80, 112, 144, 170): L([(a, 1.54, -.02), (a, 1.25, .0), (a, .95, .05), (a, .66, .12)], w=.080, h=.014, mat='haird')
    for z, w in ((1.60, (1, .1, .30)), (1.565, (1, .15, -.05)), (1.53, (1, .1, -.4))): tuft(r, (.205, -.03, z), w, .125, .036, k=.014, mat='hair', mirror=True)        # 耳の羽毛
    r.chain([(0, .0, 1.80, .008), (.01, -.02, 1.86, .008), (.05, -.04, 1.87, .006), (.075, -.05, 1.84, .002)], k=.004, mat='hair')
    n = Part('horn', voxel=.0062, tris=420, bone='head'); n.chain([(.125, .0, 1.735, .044), (.175, -.005, 1.775, .038), (.205, -.015, 1.840, .025), (.198, -.03, 1.925, .003)], n=6, k=.004, mat='horn', mirror=True)
    w = Part('wingarm', voxel=.0078, tris=900); w.bones = ['wingA', 'wingB', 'wing1']; w.chain([(*q, r) for q, r in zip(ARM, (.036, .044, .050, .046, .036, .010))], k=.02, mat='fw', mirror=True)
    for i in range(9): q = at(.12 + .1 * i); tuft(w, q + [0, -.03, 0], (.4, -.3, -.9), .11, .036, k=.014, mat='fw', mirror=True)
    t = Part('tail', voxel=.0062, tris=480); t.bones = ['tail1', 'tail2', 'tail3', 'tail4']; t.chain([(0, .12, .86, .014), (0, .28, .74, .012), (0, .44, .58, .011), (0, .62, .52, .010), (0, .80, .58, .009)], k=.006, mat='red'); t.cone((0, .80, .58), (0, .93, .640), .036, .002, k=.008, mat='red'); t.cone((.015, .82, .59), (.055, .77, .565), .016, .002, k=.008, mat='red', mirror=True)
    g = Part('gold', voxel=.0055, tris=1000); g.bones = ['skirt', 'hips']; g.soft = .003
    for x, y, z, q in ((.10, -.150, .80, .021), (.19, -.13, .66, .024), (.265, -.03, .55, .026), (.25, .14, .52, .026), (.05, -.200, .66, .019)): bell(g, (x, y, z), q); g.cone((x, y, z + q), (x * .8, y * .85, z + .085), .005, .005, k=.002, mat='gold', mirror=True)
    k = Part('charm', voxel=.0055, tris=800); k.bones = ['wingA', 'wingB']; c = at(.52) + [0, -.055, .01]
    for i in range(6): a = np.radians(60 * i + 20); k.cone(c, c + [.075 * np.cos(a), -.008, .075 * np.sin(a)], .026, .008, k=.006, mat='gold', mirror=True)
    k.ball(c + [0, -.02, 0], (.030, .022, .030), k=.004, mat='gold', mirror=True); k.cone(c, c - [0, 0, .24], .005, .005, k=.002, mat='gold', mirror=True); bell(k, tuple(c - [0, 0, .15]), .020); bell(k, tuple(c - [0, 0, .25]), .024)
    j = Part('ornament', voxel=.0050, tris=420, bone='head'); 
    for i in range(6): j.ball((.222 + .004 * i, -.055, 1.50 - .040 * i), (.012, .012, .018), k=.003, mat='gold', mirror=True)
    bell(j, (.246, -.055, 1.245), .019)
    return [b, d, s, h, r, n, w, t, g, k, j]


def sheets():
    out = []; B = lambda t: 'wingA' if t < .36 else 'wingB' if t < .74 else 'wing1'
    for name, n, l0, l1, w, off in (('prim', 13, .50, .60, .074, .010), ('sec', 11, .32, .34, .064, .026), ('cov', 9, .19, .20, .054, .040)):
        for i in range(n):
            t = i / (n - 1); a = np.radians(np.interp(t, [0, .4, .75, 1], [-86, -66, -24, 22])); d = (np.cos(a), .03, np.sin(a)); out.append(dict(name=name, sag=.012, res=(3, 4), out='fw', inn='fw', facing=(0, 1, 0), bone=B(t), **feather(at(.10 + .90 * t) + [0, off + .003 * (i % 2), 0], d, np.cross(d, [0, 1, 0]), np.interp(t, [0, .5, 1], [l0, l1, l1 * .82]), w)))
    for x, y, ln, dx, dy in ((.16, -.06, .50, .42, -.10), (.20, .04, .56, .55, .08), (.15, .13, .58, .38, .34)):        # 腰から下がる白い羽
        d = np.array([dx, dy, -1.0]); d /= np.linalg.norm(d); f = np.array([x, y - .02, 0]); out.append(dict(name='panel', sag=.03, res=(4, 6), out='fw', inn='fw', facing=tuple(f / np.linalg.norm(f)), bones=['skirt'], **feather((x, y, .80), d, np.cross(d, f), ln, .080)))
    for x, y, ln, dx, dy in ((.19, .09, .66, .52, .30), (.10, .15, .62, .16, .45), (.21, -.01, .60, .70, .0)):                # 赤い長い布
        d = np.array([dx, dy, -1.0]); d /= np.linalg.norm(d); f = np.array([x, y - .02, 0]); out.append(dict(name='cloth', sag=.05, res=(4, 6), out='red', inn='redd', facing=tuple(f / np.linalg.norm(f)), bones=['skirt'], **feather((x, y, .82), d, np.cross(d, f), ln, .095, tip=.2)))
    return out


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; r = (C[:, 0] - C[:, 1] > .45) & (C[:, 1] < .3); w = C.min(1) > .88; g = (C[:, 0] - C[:, 2] > .5) & ~r
    if part == 'head':
        C = mix(C, np.array([255, 170, 150]) / 255, .40 * ss(.042, .010, np.hypot(x - .112, (z - 1.440) * 1.4)))
        return H.look(P, C, mix, (222, 84, 66), (96, 18, 24), lash=(66, 18, 24), x0=.080, z0=1.494, w=.045, top=.031, bot=.028, lean=.08, iw=.026, ih=.033, pupil=.38, hl=((-.30, .35, .24, .22), (.34, -.45, .14, .12)), th=.0062, wing=.022, wslope=.30, low=.4, dbl=True, brow=(1.558, .02, .0022, .030, (150, 34, 40)), mouth=(1.414, .020, 12, .0020), mcol=(200, 74, 74), nose=(236, 160, 140), noser=.0035)
    if part == 'hair': C = H.hairpaint(P, N, C, noise, mix, (142, 14, 32), (250, 112, 100), (255, 176, 160)); return mix(C, col['redl'], .5 * ss(.60, .64, noise(np.c_[np.sin(np.arctan2(x, -y)) * 20, np.cos(np.arctan2(x, -y)) * 20, z * 1.6] + 7)) * ss(1.5, 1.3, z))
    if part == 'horn': return mix(C, col['hornd'], .8 * ss(1.80, 1.90, z) + .4 * ss(.4, .8, np.abs(np.sin(z * 130))))
    C = mix(C, col['redd'], .6 * ss(.45, .8, noise(P * [18, 18, 4])) * r); C = mix(C, col['redl'], .4 * ss(.6, .85, noise(P * [24, 24, 5] + 4)) * r)
    if part != 'body': C = mix(C, col['shade'], .55 * ss(.45, .8, noise(P * 14)) * w)
    if part == 'dress':
        u = np.abs(z - 1.045 + .12 * np.minimum(x, .1)); C = mix(C, col['gold'], ss(.009, .006, u) * r); C = mix(C, col['gold'], ss(.006, .003, np.abs(x - .035 - .10 * (z - .95))) * ss(.93, .95, z) * ss(1.05, 1.03, z) * (y < 0) * r)
    return mix(C, col['goldd'], (.6 * ss(.0, .8, -N[:, 2]) + .3 * ss(.5, .8, noise(P * 30))) * g)


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': return (*H.strands(q, noise), np.full(len(q), .34))
        if part in ('dress', 'sleeve', 'wingarm'): g = noise(q * [32, 32, 9]); return g * .006 + noise(q * 90) * .0010, .75 + .25 * g, .5 * g + .3, np.full(len(q), .66)
        return noise(q * 60) * .0007 * (part != 'head'), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'gold': .24, 'charm': .24, 'ornament': .24, 'horn': .4}.get(part, .5))
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2; c = np.tile(base, (len(P), 1))
    if name == 'cloth': return mix(mix(c, col['redd'], .6 * ss(.45, .75, noise(P * [16, 16, 3]))), col['gold'], .8 * ss(.86, .92, m) * (side == 'out') * ss(.9, .8, v)), lambda q: noise(q * [26, 26, 5]) * .006, np.full(len(P), .6)
    b = .5 + .5 * np.sin(v * 30 + m * 8 + 2 * noise(P * 9)); c = mix(c, col['shade'], .30 * b + .45 * ss(.75, 1, m) + .35 * ss(.25, .0, v)); return mix(c, np.array([206, 176, 160]) / 255, .6 * ss(.08, .03, m)), lambda q: noise(q * 60) * .0014, np.full(len(P), .6)
