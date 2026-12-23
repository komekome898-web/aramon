"""咲津鬼・北(キジンのSSR)。金の波うつ髪を赤いリボンで結い、青白い二本角を持つ鬼。左腕は金の結晶が生えた岩の大きな爪。
【覚醒】(satsuki_ssr_awake.py)も同じ体を使う。衣装は長いセーラー服と、覚醒は紫の胴着に仕立てる。"""
import numpy as np
import human as H
from sculpt import Part, Blade, rot, tuft, smoothstep as ss
from ogre_v1 import MOTION, BONES as OB, BONE_R

NAME = 'satsuki_ssr'
CRISP = True
EXTRA = {'bound': 1.6, 'glow': .40, 'dim': .68}
PALETTE = {'skin': (244, 180, 138), 'earin': (232, 130, 112), 'hair': (240, 172, 84), 'haird': (176, 98, 36), 'hairin': (160, 92, 40), 'horn': (232, 242, 252), 'hornb': (110, 160, 206), 'cloth': (44, 50, 92), 'clothd': (22, 26, 54), 'clothl': (84, 92, 146), 'white': (248, 248, 252), 'red': (208, 24, 36), 'redd': (128, 6, 20), 'shoe': (108, 48, 34), 'shoed': (54, 22, 18), 'rock': (150, 134, 120), 'rockd': (84, 72, 66), 'rockl': (206, 192, 174), 'gold': (248, 188, 44), 'goldd': (164, 98, 12), 'goldl': (255, 240, 160)}
SHADE = (.60, .46, .46)
BONES = {k: v for k, v in OB.items() if k != 'toolL'}; BONES['handL'] = H.BONES['handL']
TEXEL = {'head': 3.3, 'claw': 1.2, 'top': 1.4, 'skirt': 1.1}


def horns_hair():
    r = Part('hair', voxel=.0084, tris=4300); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; H.cap(r); L = lambda *a, **k: H.lock(r, *a, flare=.08, **k)
    L([(0, 1.79, .004), (1, 1.71, .014), (3, 1.62, .020), (1, 1.515, .008)], w=.034, mirror=False); L([(10, 1.79, .004), (16, 1.71, .014), (19, 1.62, .022), (15, 1.530, .010)], w=.034); L([(24, 1.785, .004), (34, 1.70, .014), (38, 1.60, .022), (35, 1.505, .010)], w=.036); L([(38, 1.785, .004), (51, 1.68, .016), (56, 1.54, .024), (50, 1.390, .012)], w=.042, h=.018)
    for i, (a, z0, z, o, w) in enumerate(((66, 1.62, 1.40, .07, .040), (80, 1.68, 1.52, .09, .036), (96, 1.60, 1.36, .10, .044))): L([(a * .9, z0 + .05, .0), (a, z0, .018), (a + 3, (z0 + z) / 2 - .02, .040), (a + 6, z, o)], w=w, h=.020)
    for i, (a, z, o) in enumerate(((62, 1.02, .08), (78, .86, .15), (96, .92, .17), (116, .82, .13), (138, .90, .09), (160, .80, .07))): L([(a * .92, 1.785, .004), (a, 1.62, .016), (a + 8, 1.44, .055), (a - 7, 1.27, .060 + o * .3), (a + 9, 1.12 + (z - .86) * .5, .07 + o * .8), (a - 5, 1.0 + (z - .86) * .8, .06 + o * .9), (a + 8, z, .03 + o * 1.3)], w=.046, h=.024)          # 波うつ長い髪
    L([(180, 1.785, .004), (180, 1.62, .016), (180, 1.40, .042), (180, 1.12, .050), (180, .76, .06)], w=.066, h=.026, mirror=False)
    for a in (75, 105, 135, 165): L([(a, 1.52, -.02), (a, 1.25, .0), (a, .98, .03)], w=.082, h=.014, mat='hairin')
    for a, z, o in ((180, .86, .15), (158, .92, .15), (140, 1.06, .13)): L([(a, 1.79, .02), (a, 1.72, .055), (a - 6, 1.54, .080), (a + 7, 1.36, .095), (a - 7, 1.16, .11), (a + 6, z, o)], w=.056, h=.030, mirror=a != 180)           # 高く結った毛束
    r.ball((0, .055, 1.835), (.085, .080, .062), k=.03, mat='hair')
    for x, y, d, l in ((.02, .02, (.3, -.5, 1), .10), (.06, .06, (1, .1, .8), .11), (.03, .11, (.3, .8, .9), .10)): tuft(r, (x, y, 1.865), d, l, .030, k=.012, mat='hair', mirror=True)
    n = Part('horn', voxel=.0060, tris=520, bone='head'); n.chain([(.080, -.140, 1.690, .040), (.098, -.165, 1.78, .037), (.112, -.160, 1.89, .025), (.118, -.135, 2.01, .002)], n=6, k=.004, mat='horn', mirror=True)
    q = Part('ribbon', voxel=.0066, tris=700, bone='head'); q.chain([(0, .075, 1.800, .020), (.085, .060, 1.800, .014)], k=.004, mat='red', mirror=True); q.ball((.030, .150, 1.800), (.03, .026, .026), k=.008, mat='red', mirror=True); c = np.array([0, .150, 1.805])
    for a, b_, w0, w1 in ((c, c + [.13, .01, .055], .010, .042), (c + [.13, .01, .055], c + [.155, .012, .035], .042, .020), (c, c + [.17, .015, -.055], .012, .020), (c + [.17, .015, -.055], c + [.215, .02, -.03], .020, .016)): q.add(Blade(a, b_, w0, w1, .010, .010, np.array([0, 1., 0])), k=.004, mat='red', mirror=True)
    return [r, n, q]


def claw():
    """左腕の岩の爪(左だけ)"""
    c = Part('claw', voxel=.0084, tris=2300, only=True); c.soft = .0015; c.bones = ['arm', 'fore', 'hand']; R = rot(-14, -20, 0); rng = np.random.default_rng(5)
    c.chain([(.318, .024, .985, .060), (.360, -.005, .90, .078), (.415, -.050, .78, .084)], k=.02, mat='rock')
    for i in range(9): a = i * 2 * np.pi / 9; z = (.94, .86, .80)[i % 3]; o = np.array([np.interp(z, [.8, 1.0], [.40, .31]), np.interp(z, [.8, 1.0], [-.04, .03]), z]); c.block(o + [.055 * np.cos(a), .055 * np.sin(a), 0], (.040, .036, .056), R @ rot(0, 0, np.degrees(a)), taper=(.8, .8), chip=.35, seed=i, k=.004, mat='rock')
    c.block((.432, -.070, .695), (.082, .098, .082), R, taper=(.9, .9), chip=.3, seed=20, k=.006, mat='rock')
    for i, dy in enumerate((-.078, -.028, .022, .068)):
        y = -.080 + dy; l = (.95, 1.08, 1.0, .82)[i]; p = [(.452, y, .635), (.498, y - .008, .635 - .095 * l), (.496, y - .014, .635 - .185 * l), (.455, y - .020, .635 - .270 * l)]
        c.chain([(*p[0], .030), (*p[1], .030), (*p[2], .024)], n=1, k=.004, mat='rock'); c.cone(p[2], p[3], .025, .002, k=.004, mat='rockl')
        for j in (0, 1): m = (np.array(p[j]) + p[j + 1]) / 2; c.block(m + [.006, 0, 0], (.030, .026, .040), rot(0, (-22, 0)[j], 0), chip=.4, seed=30 + i * 3 + j, k=.003, mat='rock')
    c.chain([(.385, -.150, .700, .036), (.360, -.200, .620, .032), (.366, -.215, .565, .022)], n=1, k=.004, mat='rock'); c.cone((.366, -.215, .565), (.384, -.212, .490), .024, .002, k=.004, mat='rockl'); c.block((.370, -.178, .660), (.034, .034, .040), rot(20), chip=.4, seed=50, k=.003, mat='rock')
    for i in range(10): a = i * 2 * np.pi / 10; L = rng.uniform(.11, .20); u = np.array([.45 * np.cos(a) - .10, .45 * np.sin(a) + .05, 1.0]); u /= np.linalg.norm(u); o = np.array([.325 + .056 * np.cos(a), .018 + .056 * np.sin(a), .965]); c.cone(o - u * .03, o + u * L * .6, .021, .019, k=.002, mat='gold'); c.cone(o + u * L * .6, o + u * L, .019, .001, k=.002, mat='gold')
    for p, u, L in (((.45, -.01, .86), (.8, .2, .6), .11), ((.485, -.05, .78), (.9, .1, .5), .10), ((.505, -.10, .70), (.9, -.2, .3), .08), ((.42, .045, .80), (.3, .9, .5), .09), ((.40, -.12, .84), (.1, -.9, .5), .08)): u = np.array(u) / np.linalg.norm(u); p = np.array(p); c.cone(p - u * .03, p + u * L * .5, .020, .018, k=.002, mat='gold'); c.cone(p + u * L * .5, p + u * L, .018, .001, k=.002, mat='gold')
    c.xf = ((.325, .02, .97), 1.28)
    return c


def parts(awake=False):
    b = Part('body', voxel=.0074, tris=2700); b.soft = .002; b.bones = H.BODY; H.body(b, w=1.05, feet=awake)
    b.ball((.104, .0, .640), (.080, .084, .140), rot(0, 5, 0), k=.03, mirror=True); b.ball((.118, .032, .335), (.062 + .010 * awake, .070 + .010 * awake, .110), rot(-6, 0, 0), k=.03, mirror=True)
    if awake:
        b.ball((.215, .024, 1.180), (.078, .074, .076), k=.02, mirror=True); b.ball((.260, .010, 1.085), (.062, .064, .080), rot(0, -32, 0), k=.02, mirror=True); b.ball((.342, .010, .945), (.058, .058, .085), rot(0, -26, 0), k=.02, mirror=True); b.ball((.112, -.035, .640), (.060, .066, .130), rot(0, 5, 0), k=.02, mirror=True)
        for x in (.088, .121, .154): b.ball((x, -.115, .030), (.018, .024, .022), k=.010, mirror=True)
    else:
        b.chain(H.part_of(H.LEG, .10, .345, .009), k=.008, mat='white', mirror=True); b.ball((.121, -.030, .048), (.056, .108, .050), k=.02, mat='shoe', mirror=True); b.box((.121, -.030, .010), (.056, .108, .014), round=.010, k=.006, mat='shoe', mirror=True); b.box((.121, -.030, -.10), (.2, .3, .098), k=.004, cut=True, mat='shoe', mirror=True); b.ball((.121, -.060, .098), (.034, .040, .012), k=.004, mat='shoe', mirror=True)
    t = Part('top', voxel=.0076, tris=2300); t.soft = .002; t.bones = ['hips', 'spine', 'chest', 'clav', 'neck'] + ([] if awake else ['arm', 'fore'])
    t.chain(H.fat(H.TORSO, .022), k=.03, mat='cloth'); t.chain([(0, .012, 1.10, .134), (0, .018, 1.19, .124)], k=.03, mat='cloth')
    if awake:
        t.chain([(.055, -.055, 1.20, .046), (.050, -.010, 1.300, .020), (0, .055, 1.325, .020)], n=5, k=.014, mat='cloth', mirror=True)                 # 首の後ろで結ぶ胴着
    else:
        t.cone((.05, .02, 1.225), (.165, .02, 1.205), .064, .060, k=.03, mat='cloth', mirror=True); t.chain([(.175, .02, 1.20, .062), (.245, .028, 1.10, .058), (.31, .03, 1.0, .056), (.36, -.005, .90, .062), (.385, -.026, .845, .054)], k=.02, mat='cloth', mirror=True)
        t.box((0, .150, 1.175), (.125, .010, .085), rot(-7), round=.008, k=.006, mat='cloth'); t.chain([(.105, .115, 1.262, .022), (.118, .03, 1.280, .022), (.080, -.075, 1.235, .022), (.018, -.140, 1.115, .016)], n=7, k=.010, mat='cloth', mirror=True)       # セーラーのえり
    s = Part('skirt', voxel=.0086, tris=1700); s.soft = .003; s.bones = ['hips', 'skirt']; H.pleats(s, .885, .395, .134, .290, 'cloth', 'clothd'); s.chain([(0, .02, .880, .130), (0, .02, .902, .128)], k=.003, mat='cloth')
    o = [b, t, s]
    if not awake:
        k = Part('scarf', voxel=.0062, tris=560, bone='chest'); k.soft = .002; k.chain([(.070, -.098, 1.215, .012), (.018, -.160, 1.110, .026)], n=4, k=.004, mat='red', mirror=True); k.ball((0, -.162, 1.095), (.032, .024, .028), k=.004, mat='red')
        for a, e, w0, w1 in (((.008, -.162, 1.090), (.070, -.160, 1.000), .014, .050), ((.070, -.160, 1.000), (.074, -.152, .895), .050, .002)): k.add(Blade(np.array(a), np.array(e), w0, w1, .010, .006, np.array([0, -1., 0])), k=.004, mat='red', mirror=True)
        o.append(k)
    h = Part('head', voxel=.0058, tris=980, bone='head'); H.face_shape(h, ears=.20, jaw=.94)
    return o + [h, claw()] + horns_hair()


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))
def paint(part, P, N, C, noise): return coat(PALETTE, part, P, N, C, noise)


def coat(PAL, part, P, N, C, noise, awake=False):
    col, mix = H.mixer(PAL); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; near = lambda n, t=.14: np.linalg.norm(C - col[n], axis=1) < t; dn, up = ss(.0, -.8, N[:, 2]), ss(.35, .9, N[:, 2])
    if part == 'head':
        C = mix(C, k((255, 120, 104)), .55 * ss(.046, .010, np.hypot(x - .112, (z - 1.442) * 1.5)))
        return H.look(P, C, mix, (250, 186, 60), (140, 76, 14), lash=(74, 34, 22), x0=.080, z0=1.496, w=.045, top=.030, bot=.026, lean=.10, iw=.025, ih=.031, pupil=.34, hl=((-.30, .35, .24, .22), (.34, -.42, .12, .10)), th=.0066, wing=.018, wslope=.30, low=.4, dbl=True, brow=(1.557, -.06, .0030, .030, (170, 100, 40)), mouth=(1.413, .020, 11, .0020), mcol=(176, 66, 60), nose=(232, 146, 120), noser=.0035)
    if part == 'hair': i = near('hairin', .10); return np.where(i[:, None], C, H.hairpaint(P, N, C, noise, mix, (186, 108, 40), (255, 214, 140), (255, 238, 190), zs=1.690))
    if part == 'horn': return mix(C, col['hornb'], .75 * ss(1.80, 1.70, z) + .5 * ss(.52, .60, noise(P * [50, 50, 7])) * ss(1.98, 1.85, z))
    if part == 'claw':
        g = C[:, 2] < .35; r = ~g; C = mix(C, col['rockd'], (.75 * ss(.52, .62, noise(P * 16)) + .55 * dn) * r); C = mix(C, col['rockl'], (.55 * up + .5 * ss(.60, .70, noise(P * 24 + 5))) * r); C = mix(C, k((60, 50, 46)), .85 * ss(.030, .014, np.abs(noise(P * 13 + 2) - .5)) * r); C = mix(C, col['goldl'], .85 * ss(.2, .9, N[:, 2] * .5 - N[:, 1] * .7) * g); return mix(C, col['goldd'], (.7 * dn + .5 * ss(.55, .7, noise(P * [40, 40, 9]))) * g)
    c = near('cloth', .06); f = noise(P * [16, 16, 5])
    if part == 'body':
        s = near('skin'); C = mix(C, k((226, 146, 108)), (.40 * ss(.52, .60, noise(P * [9, 9, 6])) + .45 * dn) * s); C = mix(C, k((255, 222, 190)), .45 * ss(.42, .36, noise(P * [9, 9, 6])) * s)
        w = near('white', .1); C = mix(C, k((200, 204, 222)), .7 * ss(.3, .7, np.abs(np.sin(np.arctan2(y, x - .12) * 9))) * w); h = near('shoe', .1); C = mix(C, col['shoed'], .8 * ss(.034, .030, z) * h + .4 * dn * h); C = mix(C, k((190, 112, 84)), .6 * up * ss(.05, .07, z) * h); C = np.where(((z > .42) & (z < .92) & (x < .235) | (z >= .92) & (z < 1.18) & (x < (.12 if awake else .17)))[:, None], col['clothd'], C); return C
    if part in ('top', 'skirt'):
        C = mix(C, col['clothd'], (.65 * ss(.52, .60, f) + .45 * dn) * c); C = mix(C, col['clothl'], .40 * ss(.42, .34, f) * c)
        if part == 'skirt': a = np.abs(np.arctan2(P[:, 0], -(y - .02))) * 11 / np.pi; q = a % 1; C = mix(C, col['clothd'], .9 * ss(.12, .03, np.minimum(q, 1 - q)) * ss(.88, .84, z)); C = mix(C, col['clothl'], .4 * ss(.18, .05, np.abs(q - .62)) * ss(.88, .84, z)); return C
        if not awake:
            L = lambda d, w=.0040: ss(w, w * .5, d); m = np.zeros(len(P))
            for o in (.0, .014): m = np.maximum(m, L(np.abs(np.maximum(x - (.112 - o), (1.100 + o) - z))) * (y > .13) * (x < .118) * (z > 1.09)); arm = x > .30; m = np.maximum(m, L(np.abs(z + .45 * (x - .39) - .860 - o * 1.1), .0045) * arm)
            e = np.interp(z, [1.115, 1.235, 1.28], [.018, .080, .118]); m = np.maximum(m, (L(np.abs(x - e - .006)) + L(np.abs(x - e + .009))) * (y < .06) * (z > 1.10) * (z < 1.30) * (N[:, 2] > -.2)); C = mix(C, col['white'], np.clip(m, 0, 1))
        return mix(C, col['goldd'], .5 * dn * (C[:, 2] < .3))
    if part in ('scarf', 'ribbon'): return mix(mix(C, col['redd'], .7 * ss(.50, .60, noise(P * [30, 30, 12])) + .4 * dn), k((246, 86, 84)), .5 * up)
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': g = noise(q * [34, 34, 5]); return g * .0030, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .46)
        g = noise(q * 26) * (part == 'claw'); return g * .008 + noise(q * [22, 22, 7]) * .003 * (part in ('top', 'skirt')), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'horn': .3, 'claw': .6, 'scarf': .5, 'ribbon': .5, 'body': .62}.get(part, .8))
    return f
