"""キジン(属性 ogre)。赤い肌に金の乱れ髪、二本の角。毛皮の胴着と腰巻き、ひじから先と足は黒い。右手に木の団扇。"""
import numpy as np
import human as H
from sculpt import Part, Blade, rot, tuft, smoothstep as ss

NAME = 'ogre'
MOTION = 'brawler'
CRISP = True
EXTRA = {'bound': 1.5, 'glow': .40, 'dim': .68}
PALETTE = {'skin': (236, 78, 56), 'earin': (180, 40, 40), 'fur': (254, 240, 206), 'furd': (226, 188, 128), 'black': (58, 55, 64), 'blackl': (104, 98, 112), 'hair': (255, 212, 112), 'hairin': (212, 196, 190), 'horn': (255, 222, 74), 'hornm': (242, 104, 62), 'hornd': (52, 62, 98), 'gold': (252, 216, 130), 'wood': (206, 146, 86), 'woodd': (134, 84, 46), 'woodl': (248, 226, 190)}
SHADE = (.62, .46, .46)
BONES = {**H.BONES, **H.HAIR, 'skirtL': ('hips', (.06, .02, .84), (.16, .02, .60)), 'toolL': ('handL', (.43, -.09, .66), (.43, -.8, .5))}
BONES['handL'] = ('foreL', (.40, -.04, .80), (.44, -.09, .60))
BONE_R = {**H.BONE_R, 'fore': .10, 'hand': .10}
TEXEL = {'head': 3.3, 'arm': 1.0}


def parts():
    b = Part('body', voxel=.0072, tris=2500); b.soft = .002; b.bones = H.BODY; H.body(b, hands=False, w=1.05)
    b.ball((.108, .0, .665), (.088, .092, .150), rot(0, 5, 0), k=.03, mirror=True); b.ball((.114, .030, .335), (.058, .066, .110), rot(-6, 0, 0), k=.03, mat='black', mirror=True)              # 太い腿とふくらはぎ
    b.chain(H.part_of(H.LEG, .10, .56, .010), k=.012, mat='black', mirror=True); b.ball((.122, -.030, .046), (.054, .108, .048), k=.03, mat='black', mirror=True)
    for x in (.090, .122, .154): b.ball((x, -.122, .034), (.019, .026, .026), k=.012, mat='black', mirror=True)
    b.ball((.030, -.082, 1.000), (.026, .018, .030), k=.012, mirror=True); b.ball((.030, -.086, .945), (.026, .018, .030), k=.012, mirror=True); b.ball((.195, .024, 1.185), (.052, .054, .056), k=.02, mirror=True)       # 腹筋と肩
    d = Part('vest', voxel=.0078, tris=2600); d.soft = .002; d.bones = ['hips', 'spine', 'chest', 'clav', 'skirt']          # 毛皮の胴着と腰巻き
    d.chain([(0, .012, 1.085, .136), (0, .018, 1.20, .120)], k=.03, mat='fur'); d.cone((.05, .02, 1.225), (.130, .02, 1.212), .068, .062, k=.03, mat='fur', mirror=True); d.chain([(0, .02, .885, .116), (0, .02, .780, .152)], k=.03, mat='fur')
    H.fringe_ring(d, 1.075, .126, .100, 'fur', n=8, rad=.030, out=.12, k=.010, seed=7); H.fringe_ring(d, .80, .138, .170, 'fur', n=8, rad=.044, out=.22, k=.014, seed=4)
    for i in range(9): a = np.radians(-88 + i * 21.5); c, s = np.cos(a), np.sin(a); tuft(d, (.125 * c, .02 + .095 * s, 1.262), (c, s * .9, .12 - .30 * (i % 2)), .105, .036, bend=(0, 0, -.5), k=.012, mat='fur', mirror=True)      # えりの毛
    d.chain([(0, .02, .79, .118), (0, .02, .58, .18)], k=.006, cut=True, mat='fur'); d.chain([(.09, .015, .80, .10), (.10, .0, .66, .100)], k=.012, mat='fur', mirror=True)
    m = Part('arm', voxel=.0086, tris=2600); m.soft = .002; m.bones = ['arm', 'fore', 'hand']               # ひじから先の大きな腕
    m.chain([(.300, .028, 1.02, .044), (.335, .010, .93, .064), (.385, -.026, .81, .088), (.418, -.058, .71, .096), (.428, -.075, .650, .082)], k=.03, mat='black', mirror=True)
    for z0, r, n_, l in ((1.02, .044, 7, .13), (.955, .068, 8, .14)):
        for i in range(n_): a = i * 2 * np.pi / n_ + z0 * 9; c, s = np.cos(a), np.sin(a); x0 = np.interp(z0, [.80, 1.02], [.388, .300]); y0 = np.interp(z0, [.80, 1.02], [-.03, .028]); m.cone((x0 + r * c, y0 + r * s, z0), (x0 + .034 + (r + .052) * c, y0 - .02 + (r + .052) * s, z0 - l), .028, .002, k=.008, mat='fur', mirror=True)
    for i, dy in enumerate((-.066, -.024, .020, .060)): y = -.075 + dy; m.chain([(.438, y, .640, .036), (.466, y - .004, .572, .036), (.430, y - .008, .530, .033), (.386, y - .006, .566, .027)], n=4, k=.006, mat='black', mirror=True)
    m.chain([(.390, -.150, .695, .036), (.378, -.196, .640, .033), (.402, -.196, .580, .022)], n=4, k=.010, mat='black', mirror=True)
    h = Part('head', voxel=.0058, tris=980, bone='head'); H.face_shape(h, ears=.12, jaw=.94)
    r = Part('hair', voxel=.0084, tris=4200); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; H.cap(r); L = lambda *a, **k: H.lock(r, *a, flare=.10, **k)
    L([(0, 1.79, .004), (0, 1.71, .014), (2, 1.61, .022), (0, 1.490, .010)], w=.038, mirror=False); L([(9, 1.79, .004), (15, 1.71, .014), (18, 1.62, .022), (14, 1.525, .010)], w=.034); L([(34, 1.785, .004), (48, 1.70, .016), (54, 1.58, .026), (48, 1.440, .012)], w=.042, h=.018); L([(48, 1.785, .004), (64, 1.66, .020), (66, 1.50, .032), (54, 1.330, .016)], w=.046, h=.020)
    for i, (a, z0, z, o, w) in enumerate(((74, 1.70, 1.56, .10, .040), (88, 1.66, 1.45, .13, .046), (78, 1.56, 1.36, .12, .042), (104, 1.70, 1.52, .11, .046), (122, 1.64, 1.38, .13, .050))): L([(a * .9, z0 + .05, .0), (a, z0, .018), (a + 3, (z0 + z) / 2 - .02, .050), (a + 6, z, o)], w=w, h=.020)            # 横へはねる毛束
    for i, (a, z, o) in enumerate(((78, 1.00, .15), (94, .92, .17), (110, .86, .14), (126, .94, .11), (142, .80, .09), (160, .86, .06))): L([(a * .92, 1.785, .004), (a, 1.62, .016), (a + 4, 1.40, .045), (a - 4, 1.18, .055 + o * .2), (a + 5, z, o)], w=.066, h=.026)         # 大きくうねる後ろ髪
    L([(180, 1.785, .004), (180, 1.62, .016), (180, 1.40, .042), (180, 1.12, .050), (180, .76, .05)], w=.070, h=.026, mirror=False)
    for a in (80, 110, 140, 168): L([(a, 1.52, -.02), (a, 1.25, .0), (a, 1.00, .04)], w=.085, h=.014, mat='hairin')
    n = Part('horn', voxel=.0060, tris=460, bone='head'); n.chain([(.088, -.120, 1.700, .044), (.112, -.140, 1.79, .041), (.130, -.135, 1.90, .028), (.138, -.115, 2.03, .002)], n=6, k=.004, mat='hornd', mirror=True)
    w = Part('club', voxel=.0070, tris=1500, bone='tool', only='R'); w.soft = .003; R = rot(12); o = np.array([.430, -.085, .615]); f = np.array([0, -np.cos(np.radians(12)), -np.sin(np.radians(12))]); u = np.cross([1., 0, 0], f)
    w.chain([(*(o - f * .18), .030), (*(o + f * .10), .025), (*(o + f * .30), .034)], k=.004, mat='wood')
    for i in range(11): a = np.radians(-46 + i * 9.2); g = np.array([np.sin(a), 0, 0]) + f * np.cos(a); L_ = .46 - .06 * (abs(i - 5) / 5) ** 2 + .015 * (i % 2); w.add(Blade(o + f * .24, o + f * .24 + g * L_, .014, .042, .016, .009, u + [0, 0, .001 * i]), k=.003, mat='woodl')     # 薄い板を重ねた扇
    for i, a in enumerate((-64, -40, -14, 14, 40, 64)): g = np.array([np.sin(np.radians(a)), 0, 0]) + f * np.cos(np.radians(a)); w.add(Blade(o + f * .23, o + f * .23 + g * .19, .030, .006, .026, .012, u), k=.003, mat='woodd' if i % 2 else 'wood')
    return [b, d, m, h, r, n, w]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; red = (C[:, 0] > .75) & (C[:, 1] < .5); fur = C.min(1) > .45; blk = C.max(1) < .45
    if part == 'head':
        for zz, l, s in ((1.462, .044, -.35), (1.440, .034, -.8)): t = (.168 - x) / l; C = mix(C, col['gold'], ss(.0010, -.0010, np.abs(z - zz - s * (.168 - x) * -.35) - .0075 * np.clip(1 - t, 0, 1)) * (t > -.6) * (y < 0))              # ほおの金の隈
        return H.look(P, C, mix, (255, 226, 60), (196, 132, 10), lash=(36, 16, 18), white=(255, 246, 236), x0=.084, z0=1.500, w=.050, top=.030, bot=.022, lean=.22, lid=(.017, .10), iw=.024, ih=.024, pupil=.26, hl=((-.35, .30, .20, .20),), th=.0078, wing=.024, wslope=.55, low=.75, brow=(1.553, .52, .0042, .036, (96, 40, 30)), mouth=(1.412, .022, -9, .0018), mcol=(120, 24, 26), nose=(180, 44, 40), noser=.004)
    if part == 'hair':
        i = np.linalg.norm(C - col['hairin'], axis=1) < .12; o = H.hairpaint(P, N, C, noise, mix, (234, 164, 66), (255, 236, 160), (255, 252, 230), zs=1.700); o = mix(o, k((244, 196, 112)), .45 * ss(1.25, .85, z)); return np.where(i[:, None], C, o)
    if part in ('body', 'arm', 'vest'):
        C = mix(C, k((190, 48, 42)), .55 * ss(.52, .56, noise(P * [9, 9, 6])) * red * ss(.0, .6, N[:, 0] + .3)); C = mix(C, k((255, 128, 96)), .45 * ss(.40, .36, noise(P * [9, 9, 6])) * red)
        if part == 'body':
            C = mix(C, k((176, 40, 38)), .8 * (ss(.0028, .0012, x) * ss(.90, .92, z) * ss(1.06, 1.04, z) + ss(.0028, .0012, np.abs(z - .972)) * (x < .055)) * (y < 0))
            e = .565 + .085 * H.zig(np.arctan2(y, x - .10) * 1.1); C = np.where(((z < .72) & (z > .40) & (x < .30))[:, None], mix(np.tile(col['skin'], (len(P), 1)), col['black'], ss(.0015, -.0015, z - e)), C); blk = C.max(1) < .45
            for a, zz, h in ((-1.9, .585, .042), (-1.1, .520, .036), (-.3, .600, .044), (.6, .530, .036), (1.6, .600, .046), (2.6, .540, .038)): t = np.arctan2(y - .0, x - .102) - a; t = (t + np.pi) % (2 * np.pi) - np.pi; C = mix(C, col['fur'], ss(1.03, .97, np.abs(t * .085) / (h * .45) + np.abs(z - zz) / h) * (x < .30) * (z > .4))        # 腿のひし形
        if part == 'arm': red2 = ss(-.004, .004, z + .45 * (.33 - x) - .875 + .05 * H.zig(np.arctan2(y, x - .35) * 1.3)); C = mix(C, col['skin'], red2 * blk); C = mix(C, k((150, 58, 54)), .7 * ss(.80, .875, z + .45 * (.33 - x)) * (1 - red2) * blk)
        C = mix(C, col['blackl'], (.55 * ss(.35, .8, N[:, 2]) + .35 * ss(.58, .64, noise(P * [18, 18, 6]))) * blk); C = mix(C, k((34, 31, 40)), .5 * ss(.40, .34, noise(P * [18, 18, 6])) * blk)
        C = mix(C, col['furd'], (.32 * ss(.54, .62, noise(P * [40, 40, 8])) + .4 * ss(.2, .8, -N[:, 2])) * fur)
    elif part == 'horn': g = z + .04 * (noise(P * [50, 50, 5]) - .5); C = mix(C, col['hornm'], ss(1.775, 1.83, g)); C = mix(C, col['horn'], ss(1.84, 1.90, g)); C = mix(C, k((255, 250, 190)), .7 * ss(.6, .9, -N[:, 1]) * ss(1.86, 1.92, z))
    elif part == 'club': d = -(y + .085); C = mix(C, col['wood'], .55 * ss(.62, .40, d + .04 * noise(P * 14)) * (C[:, 2] > .6)); C = mix(C, col['woodd'], .45 * ss(.55, .63, noise(np.c_[np.arctan2(P[:, 0] + .43, d + .02) * 22, d * 2, x * 0])))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': g = noise(q * [34, 34, 5]); return g * .0030, .9 + .1 * g, np.full(len(q), .5), np.full(len(q), .60)
        g = noise(q * [38, 38, 9]) * (part in ('vest', 'club')); return g * .004 + noise(q * 12) * .002 * (part in ('arm',)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'horn': .4, 'body': .68, 'arm': .62}.get(part, .8))
    return f
