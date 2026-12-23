"""ペルセポネ(イルミネのSSR)。星空のベールと珊瑚の冠、いくつもの光る瞳を持つ深海の女王。三つまたの槍と渦の玉が寄り添う。"""
import numpy as np
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss
from illumine_v1 import MOTION, BONES as IB, BONE_R

NAME = 'persephone_ssr'
CRISP = True
EXTRA = {'glow': .46, 'bound': 1.8, 'dim': .64}
PALETTE = {'skin': (190, 172, 200), 'skind': (128, 106, 150), 'veil': (40, 22, 86), 'veild': (18, 10, 44), 'nebm': (170, 44, 170), 'nebc': (36, 146, 176), 'gown': (110, 36, 130), 'gownd': (52, 16, 74), 'gold': (206, 152, 84), 'metal': (58, 46, 78), 'metall': (128, 108, 160), 'eye': (255, 86, 226), 'pearl': (236, 226, 240),
           'coral': (246, 98, 158), 'coralb': (96, 168, 226), 'crys': (190, 214, 250), 'crysp': (232, 150, 232), 'pink': (246, 108, 190), 'water': (58, 148, 206), 'waterl': (170, 236, 250), 'orb': (90, 110, 220)}
SHADE = (.42, .34, .56)
BONES = {**IB, 'crest1': ('chest', (0, .02, 1.20), (.10, -.10, 1.60)), 'skirtL': ('hips', (.08, .02, .90), (.26, .04, .30)), 'cape1': ('chest', (0, .16, 1.20), (0, .26, .80)), 'cape2': ('cape1', (0, .26, .80), (0, .34, .30))}
TEXEL = {'head': 2.6, 'eyes': 2.0, 'crown': 1.3, 'dress': 1.2, 'veil': 1.1, 'water': .8, 'orb': 1.2}


def coral(p, c, s, mat, tilt=0):
    c = np.array(c); r = rot(0, tilt, 0); q = lambda x, z, y=0: c + (r @ np.array([x, y, z])) * s
    for l in ([(0, 0, .020), (.01, .07, .017), (.0, .15, .014), (.02, .22, .010)], [(.005, .06, .015), (.06, .10, .013), (.075, .17, .010)], [(.0, .10, .014), (-.05, .15, .012), (-.05, .205, .010)], [(.06, .10, .012), (.105, .12, .010)]): p.chain([(*q(a, b), w * s) for a, b, w in l], n=3, k=.006, mat=mat, mirror=True)


def parts():
    b = Part('body', voxel=.0076, tris=1900); b.bones = H.BODY; b.soft = .003; H.body(b, w=.92)
    b.chain(H.part_of(H.ARM, .80, .86, .010), k=.004, mat='gold', mirror=True)
    h = Part('head', voxel=.0066, tris=700, bone='head'); h.ball((0, -.01, 1.560), (.178, .178, .190), k=.02); h.ball((0, -.060, 1.445), (.108, .105, .085), k=.08)
    e = Part('eyes', voxel=.0042, tris=520, bone='head'); e.ball((.078, -.158, 1.500), (.047, .024, .036), rot(0, 24, 26), k=.001, mat='eye', mirror=True); e.ball((.068, -.168, 1.582), (.030, .016, .017), rot(0, 22, 22), k=.001, mat='eye', mirror=True); e.ball((0, -.186, 1.570), (.011, .010, .030), k=.001, mat='eye')
    n = Part('gems', voxel=.0042, tris=360, bone='chest')
    for x, z in ((.032, 1.225), (.036, 1.190), (0, 1.150)): n.ball((x, -.098 if z > 1.2 else -.112, z), (.018, .010, .008) if x else (.013, .010, .018), rot(0, 12, 0), k=.001, mat='eye', mirror=x > 0)
    d = Part('dress', voxel=.0092, tris=2300, soft=.004); d.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'skirt']; d.chain(H.fat(H.TORSO, .014), k=.03, mat='gown'); d.cone((.04, .02, 1.20), (.125, .02, 1.185), .062, .052, k=.03, mat='gown', mirror=True)
    d.chain([(0, .02, .90, .118), (0, .02, .66, .185), (0, .03, .40, .265), (0, .03, .10, .350)], n=5, k=.05, mat='gown')
    for i in range(7): a = np.radians(-90 + (i + .5) * 180 / 7); c, s = np.cos(a), np.sin(a); d.chain([(.10 * c, .02 + .10 * s, .86, .02), (.21 * c, .03 + .21 * s, .50, .034), (.335 * c, .03 + .335 * s, .085, .055)], n=4, k=.05, mat='gown', mirror=True)
    d.chain([(0, .02, .60, .10), (0, .03, .38, .225), (0, .03, -.02, .360)], k=.006, cut=True, mat='gownd'); d.box((0, 0, -.50), (1, 1, .555), k=.006, cut=True, mat='gown')
    ar = Part('armor', voxel=.0066, tris=1100); ar.bones = ['hips', 'spine', 'chest']; ar.soft = .003
    for z, r in ((.930, .116), (.895, .130)): ar.chain([(0, .018, z - .010, r + .004), (0, .018, z + .010, r)], k=.004, mat='metal')
    ar.chain([(0, .015, 1.055, .112), (0, .014, 1.062, .112)], k=.003, mat='gold'); ar.chain([(0, .018, .80, .02), (0, .018, 1.10, .02)], k=.001, mat='metal')
    for x, y in ((.11, -.06), (.135, .02), (.10, .09)): ar.block((x, y, .845), (.052, .018, .072), rot(-14, 0, np.degrees(np.arctan2(y - .02, x)) + 90), taper=(1.6, 1), chip=.5, k=.004, mat='metal', mirror=True)
    ar.block((0, -.118, .850), (.042, .018, .080), rot(-8, 0, 0), taper=(1.8, 1), chip=.5, k=.004, mat='metal')
    v = Part('veil', voxel=.0112, tris=2700); v.bones = ['head', 'cape1', 'cape2']; line = [(0, .035, 1.60, .222), (0, .07, 1.36, .262), (0, .12, 1.05, .300), (0, .17, .70, .350), (0, .20, .34, .420)]; v.chain(line, n=5, k=.02, mat='veil'); v.ball((0, .02, 1.615), (.225, .225, .215), k=.03, mat='veil')
    for i in range(6):
        t = np.radians(-28 + i * 23); c, s = np.cos(t), np.sin(t); v.chain([(.17 * c, .04 + .17 * s, 1.70, .030), (.255 * c, .07 + .245 * s, 1.36, .046), (.300 * c, .12 + .285 * s, 1.00, .038), (.345 * c, .17 + .33 * s, .66, .050), (.42 * c, .20 + .40 * s, .29, .062)], n=5, k=.026, mat='veil', mirror=True)
    v.chain([(0, q[1] - .004, q[2] - .02, q[3] - .030) for q in line] + [(0, .21, .10, .47)], n=5, k=.010, cut=True, mat='veild'); v.cone((0, -.22, 1.60), (0, -.42, .30), .150, .46, k=.020, cut=True, mat='veild'); v.box((0, 0, -.40), (1, 1, .64), k=.02, cut=True, mat='veild')
    k = Part('crown', voxel=.0058, tris=2000, bone='head'); k.soft = .0025
    for i in range(12): p0, p1 = np.radians(-92 + i * 15), np.radians(-92 + (i + 1) * 15); k.cone((.212 * np.cos(p0), .01 + .212 * np.sin(p0), 1.695), (.212 * np.cos(p1), .01 + .212 * np.sin(p1), 1.695), .024, .024, k=.006, mat='metal', mirror=True)
    for x, y, z1, r in ((0, -.215, 1.92, .034), (.060, -.205, 1.835, .024), (.110, -.180, 1.815, .024), (.155, -.145, 1.79, .022)): k.cone((x, y, 1.70), (x * 1.08, y - .004, z1), r, .003, k=.008, mat='metal', mirror=x > 0)
    k.cone((0, -.21, 1.90), (0, -.21, 1.945), .016, .016, k=.002, mat='crys'); k.cone((0, -.21, 1.945), (0, -.21, 2.01), .016, .001, k=.002, mat='crys'); k.ball((0, -.240, 1.735), (.026, .018, .026), k=.003, mat='pearl')
    k.block((.135, -.05, 1.905), (.056, .034, .150), rot(0, 16, 0), taper=(.10, .3), chip=.5, seed=3, k=.004, mat='crys', mirror=True)
    coral(k, (.205, -.07, 1.72), 1.0, 'coral', 32); coral(k, (.165, -.02, 1.76), .9, 'coralb', 14)
    for i in range(9): t = i / 8; k.ball((.02 + .20 * t, -.226 + .17 * t ** 2 - .012, 1.665 - .045 * np.sin(np.pi * ((t * 2) % 1.0001))), (.0105, .0105, .0105), k=.001, mat='pearl', mirror=True)
    for x, z in ((.215, 1.70), (.175, 1.725)): k.ball((x, -.095 if x > .2 else -.150, z), (.022, .022, .022), k=.002, mat='pearl', mirror=True)
    r = Part('ribbon', voxel=.0078, tris=1500); r.bones = ['hair1', 'hair2']
    for dx, dy in ((0, 0), (.035, .03)): r.chain([(.270 + dx, .05 + dy, 1.36, .020), (.330 + dx, .05 + dy, 1.22, .034), (.300 + dx, .06 + dy, 1.05, .040), (.400 + dx, .06 + dy, .88, .042), (.350 + dx, .06 + dy, .70, .042), (.460 + dx, .05 + dy, .52, .038), (.420 + dx, .05 + dy, .38, .028), (.500 + dx, .06 + dy, .26, .003)], n=8, k=.014, mat='pink', mirror=True)
    t = Part('trident', voxel=.0066, tris=1200, bone='crest1', only=True); t.soft = .002; c = np.array([.485, -.115, 0]); T = lambda x, z, y=0: c + [x + (z - .75) * .10, y, z]
    t.cone(T(0, .12), T(0, 1.36), .015, .017, k=.004, mat='metal'); t.cone(T(0, .13), T(0, .04), .026, .002, k=.004, mat='metal')
    for z in (.30, .75, 1.20): t.ball(T(0, z), (.026, .026, .020), k=.006, mat='metal')
    t.ball(T(0, 1.36), (.050, .035, .045), k=.012, mat='metal'); t.ball(T(0, 1.37, -.03), (.022, .016, .022), k=.002, mat='pearl')
    for g in (1, -1):
        t.chain([(*T(g * .02, 1.38), .020), (*T(g * .095, 1.43), .018), (*T(g * .125, 1.54), .016), (*T(g * .105, 1.66), .014), (*T(g * .125, 1.78), .002)], n=5, k=.006, mat='metal'); t.cone(T(g * .105, 1.68), T(g * .150, 1.655), .014, .002, k=.004, mat='metal')
        for z, l in ((1.40, .10), (1.46, .08)): t.chain([(*T(g * .08, z), .013), (*T(g * (.12 + l * .3), z + .02), .012), (*T(g * (.13 + l * .8), z + l * .9), .008)], n=3, k=.005, mat='coral'); t.chain([(*T(g * (.12 + l * .3), z + .02), .010), (*T(g * (.17 + l * .6), z + .03), .008)], n=2, k=.004, mat='coral')
    t.cone(T(0, 1.585), T(0, 1.70), .015, .013, k=.004, mat='metal'); t.cone(T(0, 1.70), T(0, 1.86), .032, .002, k=.004, mat='metal')
    for i in range(8): a = np.pi * (i + .5) / 8; t.ball(T(.075 * np.cos(a), 1.33 - .10 * np.sin(a), -.02), (.010, .010, .010), k=.001, mat='pearl')
    m = Part('trident_orb', voxel=.0060, tris=360, bone='crest1', only=True); m.ball(T(0, 1.515), (.068, .068, .068), k=.001, mat='orb')
    o = Part('orb', voxel=.0075, tris=460, bone='crest1', only='R'); o.ball(ORB, (.115, .115, .115), k=.001, mat='orb')
    j = Part('jelly', voxel=.0068, tris=900, bone='crest1'); j.soft = .003
    for x, y, z, s in ((.66, .02, 1.02, 1.0), (.50, .16, 1.62, .8), (.62, .20, .62, .8)):
        j.ball((x, y, z), (.052 * s, .052 * s, .044 * s), k=.004, mat='waterl', mirror=True); j.ball((x, y, z - .030 * s), (.044 * s, .044 * s, .024 * s), k=.004, cut=True, mat='pink', mirror=True)
        for i in range(5): a = i * 1.257; j.chain([(x + .030 * s * np.cos(a), y + .030 * s * np.sin(a), z - .006, .008), (x + .024 * s * np.cos(a) + .012, y + .024 * s * np.sin(a), z - .065 * s, .007), (x + .030 * s * np.cos(a) - .008, y + .03 * s * np.sin(a), z - .125 * s, .002)], n=3, k=.003, mat='pink', mirror=True)
    w = Part('water', voxel=.0115, tris=1900, bone='hips'); rng = np.random.default_rng(3)                                       # 足もとの渦
    w.ball((0, .02, .030), (.72, .64, .150), k=.02, mat='water'); w.ball((0, .02, .185), (.70, .62, .150), k=.012, cut=True, mat='water'); w.box((0, 0, -.49), (1, 1, .50), k=.004, cut=True, mat='water')
    for i in range(12):                # ふちで巻き上がる波
        a = np.radians(-87 + i * 15.5); L = rng.uniform(.13, .27) * (1.15 if i % 3 == 1 else .8); pt = []
        for tw, rd, up, th in ((0, .60, .05, .050), (.35, .69, .32, .040), (.75, .74, .80, .024), (1.15, .70, 1.0, .010), (1.4, .65, .92, .002)): g = a + tw * .30; pt.append((rd * np.cos(g), .02 + rd * .88 * np.sin(g), .055 + L * up, th))
        w.chain(pt, n=4, k=.035, mat='water', mirror=True)
    s = Part('stream', voxel=.0072, tris=700, bone='spine', only=True); s.chain([(-.26, -.10, .83, .003), (-.16, -.190, .865, .016), (.0, -.215, .885, .022), (.15, -.170, .93, .022), (.23, -.10, 1.00, .018), (.20, -.09, 1.06, .012), (.15, -.12, 1.05, .003)], n=8, k=.01, mat='water')
    return [b, h, e, n, d, ar, v, k, r, t, m, o, j, w, s]


ORB = np.array([.50, -.17, 1.02])


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; k = lambda c: np.array(c) / 255
    if part in ('body', 'head'):
        sk = C[:, 2] - C[:, 1] < .2; C = mix(C, col['skind'], .5 * ss(.5, .8, noise(P * 9)) * sk * .4 + .15 * ss(.62, .75, noise(P * 46)) * sk)
        if part == 'head':
            for cx, cz, w, h in ((.078, 1.500, .066, .052), (.068, 1.582, .044, .028)): u, v = x - cx, z - cz - .45 * (x - cx); C = mix(C, k((110, 70, 140)), .55 * ss(1.0, .75, np.hypot(u / w, v / h)) * (y < 0))
            C = mix(C, k((230, 110, 190)), .45 * ss(.045, .01, np.hypot(x - .118, z - 1.440)) * (y < 0)); C = mix(C, col['skind'], .9 * ss(.004, .002, np.abs(z - 1.408 - 3 * x * x)) * ss(.026, .02, x) * (y < 0))
    elif part in ('eyes', 'gems'): C = mix(C, np.ones(3), .55 * ss(.86, .99, -N[:, 1])); C = mix(C, k((255, 226, 252)), .85 * ss(.0030, .0016, np.abs(np.hypot(x - .080, z - 1.505) - .020)) * (z < 1.545))
    elif part in ('veil',):
        w = P + .13 * np.c_[noise(P * 4), noise(P * 4 + 5), noise(P * 4 + 9)]; a, b, f = noise(w * [6.5, 6.5, 3.6] + 2), noise(w * [6, 6, 3.4] + 31), noise(w * [22, 22, 9]); C = mix(C, k((140, 40, 160)), .80 * ss(.52, .66, a + .14 * (f - .5))); C = mix(C, col['nebc'], .85 * ss(.52, .66, b + .14 * (f - .5))); C = mix(C, k((120, 240, 250)), .75 * ss(.74, .80, b + .10 * (f - .5))); C = mix(C, k((255, 150, 240)), .75 * ss(.76, .82, a + .10 * (f - .5)))
        C = mix(C, col['veild'], .60 * ss(.52, .60, noise(P * [18, 18, 2]))); C = mix(C, k((150, 120, 230)), .5 * ss(.62, .66, noise(P * [22, 22, 2.2] + 6))); C = mix(C, np.ones(3), .9 * ss(.86, .88, noise(P * 90))); C = mix(C, k((255, 230, 255)), ss(.885, .905, noise(P * 40 + 5)))
    elif part == 'dress':
        gn = ss(.35, .45, C[:, 0]); a = np.arctan2(P[:, 0], -(y - .03)); f = np.abs((np.abs(a) * 7 / np.pi) % 1 - .5) * 2; C = mix(C, col['gownd'], .75 * ss(.45, .8, noise(P * [16, 16, 2])) * gn); lo = ss(.92, .84, z)
        C = mix(C, col['gold'], ss(.86, .92, f) * lo * gn); C = mix(C, col['gold'], ss(.012, .008, np.abs(z - .105)) * gn); o = np.abs(noise(np.c_[np.sin(np.abs(a) * 7) * 1.6, z * 11, f * 1.4]) - .5); C = mix(C, col['gold'], .9 * ss(.040, .020, o) * ss(.46, .20, z) * ss(.82, .7, f) * gn)
        C = mix(C, col['gold'], ss(.007, .004, np.abs(z - 1.085 - .9 * x)) * (y < 0) * gn); C = mix(C, col['gold'], ss(.008, .005, np.abs(z - 1.232)) * gn)
    elif part in ('crown', 'armor', 'trident'):
        me = C.max(1) < .36; C = mix(C, col['metall'], .8 * ss(.3, .9, N[:, 2]) * me + .5 * ss(.6, .8, noise(P * 34)) * me); C = mix(C, col['gold'], .7 * ss(.64, .72, noise(P * 24 + 3)) * me * (part == 'armor')); cr = (C[:, 2] > .9) & (C[:, 0] < .8); C = mix(C, col['crysp'], .85 * ss(.42, .62, noise(P * 11)) * cr); C = mix(C, np.ones(3), .5 * ss(1.80, 1.76, z) * cr * (part == 'crown') * 0)
    elif part in ('orb', 'trident_orb'):
        c, R = (ORB, .115) if part == 'orb' else (np.array([.485 + .0765, -.115, 1.515]), .068); q = (P - c) / R; r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 2], q[:, 0]); sw = .5 + .5 * np.sin(2 * a + 7 * r + noise(P * 14) * 1.5); C = mix(C, col['nebm'], ss(.35, .75, sw)); C = mix(C, col['waterl'], .9 * ss(.80, .97, sw)); C = mix(C, np.ones(3), .9 * ss(.30, .05, r) + .7 * ss(.88, .98, r)); C = mix(C, np.ones(3), ss(.90, .93, noise(P * 70)))
    elif part in ('water', 'stream'):
        a = np.arctan2(P[:, 0], y); q = np.abs(np.sin(np.hypot(x, y) * 26 + z * 9 + np.abs(a) * 3.5 + 3.5 * noise(P * 5))); C = mix(C, k((26, 74, 140)), .75 * ss(.55, .1, q) * (part == 'water')); C = mix(C, col['waterl'], .9 * ss(.80, .97, q) + .6 * ss(.24, .38, z) * (part == 'water')); C = mix(C, np.ones(3), .8 * ss(.83, .88, noise(P * 40)))
    elif part == 'ribbon': C = mix(C, k((255, 190, 232)), .7 * ss(.5, .8, noise(P * [28, 28, 4]))); C = mix(C, k((190, 40, 140)), .5 * ss(.5, .2, noise(P * [28, 28, 4])))
    elif part == 'jelly': C = mix(C, k((210, 180, 250)), .6 * ss(.3, .9, N[:, 2]))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        g = noise(q * [26, 26, 4]) if part in ('veil', 'dress') else noise(q * 20) * .2
        return g * .006, .80 + .20 * g, .5 + 0 * g, np.full(len(q), {'eyes': .1, 'gems': .1, 'orb': .06, 'trident_orb': .06, 'water': .12, 'stream': .1, 'jelly': .15, 'crown': .24, 'armor': .28, 'trident': .28}.get(part, .48))
    return f
