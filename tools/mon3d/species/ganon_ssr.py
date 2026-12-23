"""怨念の冥王鳥(ヒノトリのSSR)。黒い羽に金のぎざぎざ模様、炎のたてがみと金の面。胸に赤い目、宝玉の付いた4本の尾。"""
import numpy as np
import phoenix_v1 as B
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss
from phoenix_v1 import MOTION, BONES as PB, displace, detail as _detail

NAME = 'ganon_ssr'
CRISP = True
EXTRA = {'glow': .36, 'dim': .78, 'bound': 2.15}
PALETTE = B.PALETTE
PALETTE.update({'skin': (54, 42, 44), 'deep': (28, 20, 26), 'gold': (96, 60, 52), 'pale': (232, 190, 110), 'beak': (246, 190, 70), 'beakd': (170, 104, 26), 'leg': (222, 160, 56), 'claw': (46, 40, 64), 'eye': (60, 240, 220), 'black': (20, 12, 16), 'mouth': (120, 20, 20), 'fo': (56, 44, 46), 'fi': (72, 54, 54),
                'orange': (246, 92, 20), 'metal': (232, 176, 66), 'metald': (140, 84, 24), 'gem': (226, 30, 34), 'geml': (255, 140, 110)})
SHADE = (.52, .36, .36)
HEAD = ((0, -.09, 1.25), 1.30); BONE_XF = {'head': HEAD, 'jaw': HEAD}
BONES = {**PB, 'cape1': ('hips', (.0, .24, .66), (0, .52, .46)), 'cape2': ('cape1', (0, .52, .46), (0, .80, .52))}
BONE_R = {**B.BONE_R, 'cape1': .5, 'cape2': .5}
TEXEL = {**B.TEXEL, 'mane': 1.3, 'mask': 2.4, 'medal': 2.2, 'tails': .8, 'gems': 1.2}


def gem(p, a, b, r): a, b = np.array(a, float), np.array(b, float); m = a + (b - a) * .35; p.cone(a, m, r * .7, r, k=.003, mat='gem'); p.cone(m, b, r, .002, k=.003, mat='gem')


def parts():
    out = B.parts(); h = next(p for p in out if p.name == 'head'); h.items = [i for i in h.items if i[2] != 'gold']
    m = Part('mane', voxel=.0074, tris=1900, bone='head')                                       # 顔を囲む炎のたてがみ
    for ring_, (y, r0, l, w) in enumerate(((-.115, .105, .12, .034), (-.05, .115, .16, .040), (.02, .105, .18, .042))):
        for i in range(8 - ring_): a = np.radians(-70 + i * 160 / (7 - ring_) + ring_ * 6); c, s = np.cos(a), np.sin(a); tuft(m, (r0 * c, y, 1.315 + r0 * s), (c, .55 + .2 * ring_, s), l, w, bend=(0, .5, .2), k=.012, mat='orange', mirror=True)
    k = Part('mask', voxel=.0046, tris=560, bone='head'); k.soft = .002; k.ball((0, -.115, 1.352), (.135, .150, .110), k=.004, mat='metal'); k.box((0, .10, 1.35), (.3, .19, .3), k=.004, cut=True, mat='metal'); k.box((0, -.2, 1.22), (.3, .3, .108), k=.004, cut=True, mat='metal')
    k.ball((.064, -.215, 1.330), (.044, .060, .030), rot(0, 16, 30), k=.004, cut=True, mat='metald', mirror=True); k.chain([(.028, -.245, 1.352, .010), (.075, -.222, 1.385, .013), (.128, -.150, 1.430, .004)], k=.005, mat='metal', mirror=True); k.cone((0, -.225, 1.42), (0, -.175, 1.52), .030, .004, k=.008, mat='metal')
    g = Part('gems', voxel=.0066, tris=1500); g.bones = ['head', 'neck', 'chest', 'spine', 'hips', 'tail1', 'wingB', 'wingA']; g.soft = .001
    gem(g, (0, -.08, 1.44), (0, -.02, 1.70), .050); gem(g, (.07, -.05, 1.43), (.12, .0, 1.58), .034)
    for y, z, l in ((.10, 1.40, .19), (.17, 1.24, .19), (.225, 1.08, .17), (.245, .93, .15), (.245, .80, .13)): gem(g, (0, y, z), (0, y + l, z + l * .55), .046)
    g.items += []; gem(g, (.12, .12, 1.28), (.21, .24, 1.40), .040)
    for i in range(len(g.items)):
        s_ = g.items[i]
    c = Part('claw', voxel=.0072, tris=1100, bone='wingB'); c.soft = .002; at = np.array(B.arm(.44)); c.chain([(*(at + [-.06, -.02, -.05]), .070), (*(at + [.02, -.02, .03]), .080)], n=3, k=.006, mat='metal', mirror=True); c.chain([(*(at + [-.01, -.05, .05]), .062), (*(at + [.02, -.09, .17]), .050), (*(at + [.0, -.10, .29]), .032), (*(at + [-.06, -.08, .41]), .002)], n=5, k=.004, mat='gem', mirror=True)
    for dx, dz in ((.09, .06), (-.09, .04), (.05, -.10)): c.cone(at + [dx * .5, -.05, dz * .5], at + [dx * 1.5, -.07, dz * 1.5 + .02], .036, .004, k=.008, mat='metal', mirror=True)
    d = Part('medal', voxel=.0052, tris=900, bone='chest'); d.soft = .0015; o = np.array([0, -.262, 1.000]); R = rot(14); at2 = lambda u, v, w=0: o + R @ [u, -w, v]
    d.ball(o, (.100, .034, .100), R, k=.002, mat='metal'); d.ball(at2(0, 0, .022), (.066, .026, .066), R, k=.002, cut=True, mat='metald'); d.ball(at2(0, 0, .006), (.062, .030, .062), R, k=.001, mat='gem')
    for i in range(7): a = np.radians(-90 + i * 30); d.cone(at2(.088 * np.cos(a), .088 * np.sin(a)), at2(.145 * np.cos(a), .145 * np.sin(a)), .022, .002, k=.004, mat='metal', mirror=True)
    d.cone(at2(0, .09), at2(0, .185), .028, .003, k=.004, mat='metal'); d.ball((.150, -.115, .800), (.052, .036, .058), rot(0, 0, 40), k=.004, mat='metal', mirror=True)
    t = Part('tails', voxel=.0086, tris=2200); t.bones = ['tail1', 'cape1', 'cape2']; t.soft = .002
    for q, e in (([(.05, .24, .66, .052), (.17, .40, .52, .052), (.36, .56, .46, .048), (.58, .66, .52, .042), (.70, .68, .62, .036)], (.80, .69, .74)), ([(.04, .24, .60, .052), (.12, .40, .38, .050), (.30, .58, .24, .046), (.54, .70, .22, .040), (.70, .74, .29, .034)], (.83, .76, .37))):
        t.chain(q, n=6, k=.012, mat='skin', mirror=True); a, e = np.array(q[-1][:3]), np.array(e); u = (e - a) / np.linalg.norm(e - a); t.cone(a - u * .02, a + u * .05, .046, .068, k=.004, mat='metal', mirror=True); t.cone(a + u * .04, a + u * .10, .056, .050, k=.002, mat='gem', mirror=True); t.cone(a + u * .10, a + u * .19, .050, .004, k=.002, mat='gem', mirror=True)
        for v in np.eye(3): w = np.cross(u, v); w /= np.linalg.norm(w); [t.cone(a + u * .04 + w * g_ * .055, a + u * .16 + w * g_ * .030, .018, .003, k=.003, mat='metal', mirror=True) for g_ in (1, -1)]
    out += [m, k, g, c, d, t]
    for p in out:
        if p.bone in ('head', 'jaw'): p.xf = HEAD
    return out


def sheets():
    out = [s for s in B.sheets() if s['name'] != 'tail']
    for s in out: a, b = np.array(s['a']), np.array(s['b']); m = (a + b) / 2; k = {'prim': 1.3, 'mid': 1.4, 'cov': 1.5}[s['name']]; s['a'], s['b'] = [[tuple(q) for q in m + (e - m) * k] for e in (a, b)]
    return out


def ember(P, C, mix, noise):
    f = noise(P * [16, 16, 9]); C = mix(C, np.array([26, 18, 24]) / 255, .7 * ss(.5, .62, f)); C = mix(C, np.array([98, 72, 68]) / 255, .5 * ss(.42, .34, f)); return mix(C, np.array([255, 110, 30]) / 255, .95 * ss(.80, .83, noise(P * [52, 52, 20] + 7)))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    G = lambda C: mix(mix(C, col['metald'], .8 * ss(.52, .60, noise(P * 26)) + .5 * ss(.1, -.8, N[:, 2])), k((255, 236, 160)), .7 * ss(.5, .9, N[:, 2]) + .4 * ss(.40, .32, noise(P * 26)))
    if part == 'mane': f = noise(P * [40, 40, 40]); d = np.hypot(x, z - 1.315); C = mix(C, k((255, 176, 50)), .8 * ss(.18, .12, d)); C = mix(C, k((206, 30, 16)), .85 * ss(.20, .28, d)); return mix(C, k((150, 16, 14)), .6 * ss(.55, .62, f))
    if part in ('body', 'tails', 'wingarm', 'head'):
        me = np.linalg.norm(C - col['metal'], axis=1) < .25; ge = np.linalg.norm(C - col['gem'], axis=1) < .25; o = ember(P, np.tile(col['skin'], (len(P), 1)), mix, noise)
        if part == 'body': o = mix(o, k((206, 60, 20)), .8 * ss(1.14, 1.24, z + .06 * noise(P * 20)))
        if part == 'tails': o = mix(o, k((255, 120, 40)), .8 * ss(.93, .97, np.sin((x * 1.0 + y * .6) * 70)) * ss(.4, .6, noise(P * 20)))
        return np.where(me[:, None], G(C), np.where(ge[:, None], mix(C, col['geml'], .7 * ss(.3, .8, N[:, 2])), o)) if part != 'head' else mix(o, col['black'], .8 * ss(.055, .040, np.hypot(x - .068, 1.3 * (z - 1.338))))
    if part in ('mask', 'medal', 'claw', 'gems'):
        ge = (C[:, 0] > .7) & (C[:, 1] < .35); o = G(C)
        if part == 'mask': o = mix(o, k((120, 24, 30)), .9 * ss(.0060, .0040, np.abs(z - 1.425 - .035 * H.zig(x * 26))) * ss(.15, .12, x)); o = mix(o, k((40, 90, 100)), .9 * ss(.0055, .004, np.abs(z - 1.395 - .5 * x)) * ss(.03, .04, x))
        g = mix(C, col['geml'], .75 * ss(.45, .9, N[:, 0]) + .5 * ss(.5, .9, N[:, 2])); g = mix(g, k((110, 6, 16)), .7 * ss(.2, -.6, N[:, 2]) + .4 * ss(.5, .6, noise(P * 14)))
        if part == 'medal': r = np.hypot(x, z - 1.000); g = mix(np.tile(k((196, 20, 18)), (len(P), 1)), k((255, 170, 40)), .95 * ss(.050, .030, r) * (.6 + .6 * noise(P * 50))); g = mix(g, k((14, 4, 8)), ss(1.05, .95, np.hypot(x / .010, (z - .997) / .044)))
        return np.where(ge[:, None], g, o)
    return B.paint(part, P, N, C, noise)


def detail(part, HP, HN, Scales, noise):
    if part in ('mask', 'medal', 'claw', 'gems'): return lambda q: (noise(q * 60) * .0010, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .26))
    if part == 'mane': return lambda q: (noise(q * 50) * .003, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .7))
    if part == 'tails': part = 'wingarm'
    return _detail(part, HP, HN, Scales, noise)


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2; c = ember(P, np.tile(col['fo'], (len(P), 1)), mix, noise)
    t = {'prim': .38, 'mid': .52, 'cov': 9}[name]; d = v - t - .13 * np.abs(((np.abs(P[:, 0]) * 7.5) % 1) * 2 - 1)          # 羽ごとに山形をつなげて、翼を横切るぎざぎざ模様に
    c = mix(c, k((120, 22, 44)), ss(.135, .115, np.abs(d))); c = mix(c, k((240, 200, 120)), ss(.060, .045, np.abs(d))); c = mix(c, k((20, 14, 18)), .7 * ss(.80, 1, m) + .6 * ss(.80, .95, v)); return mix(c, k((120, 90, 84)), .7 * ss(.07, .03, m)) * (.92 + .1 * np.sin(v * 26 + m * 7))[:, None], lambda q: noise(q * 60) * .0014, np.full(len(P), .6)
