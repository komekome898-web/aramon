"""ケンタウロス。青緑の冠羽と金の片刃槍を持つ半人半馬。"""
import numpy as np
from sculpt import Blade, Part, rot, spline, smoothstep as ss

NAME = 'centaur'
MOTION = 'centaur'
CRISP = True
EXTRA = {'bound': 1.75, 'glow': .69, 'dim': .41}
SHADE = (.73, .74, .78)
PALETTE = {
    'skin': (0, 158, 146), 'dark': (0, 95, 112), 'light': (123, 229, 205),
    'cream': (255, 251, 170), 'ochre': (195, 150, 112),
    'fur': (92, 72, 62), 'furd': (69, 49, 51), 'hoof': (36, 28, 34),
    'hair': (41, 40, 49), 'eye': (9, 33, 73), 'white': (255, 255, 255),
    'black': (6, 8, 21), 'gold': (190, 125, 60), 'goldd': (135, 76, 37),
    'pole': (26, 15, 27),
}
TEXEL = {'head': 2.75, 'beak': 1.8, 'torso': 1.30, 'tail': .98, 'spear': 1.15,
         'horse': .90, 'grip': 1.1, 'free': 1.1}

# 武器の方向と右手の握りの中心。右側の造形は x 正の側で作って反転する。
GRIP = np.array((.371, -.306, .701))
TILT = rot(9, 19, 0)
BONES = {
    'hips': (None, (0, .50, .82), (0, .28, .84)),
    'spine': ('hips', (0, .28, .84), (0, .06, .85)),
    'chest': ('spine', (0, .06, .85), (0, -.18, .87)),
    'waist': ('chest', (0, -.17, .94), (0, -.18, 1.14)),
    'bust': ('waist', (0, -.18, 1.14), (0, -.16, 1.44)),
    'neck': ('bust', (0, -.16, 1.46), (0, -.19, 1.57)),
    'head': ('neck', (0, -.20, 1.60), (0, -.15, 2.03)),
    'jaw': ('head', (0, -.29, 1.625), (0, -.40, 1.59)),
    'thighL': ('hips', (.16, .5, .78), (.166, .44, .46)),
    'shinL': ('thighL', (.166, .44, .46), (.165, .58, .13)),
    'footL': ('shinL', (.165, .58, .13), (.165, .53, .02)),
    'fthighL': ('chest', (.128, -.14, .76), (.130, -.115, .42)),
    'fshinL': ('fthighL', (.130, -.115, .42), (.122, -.14, .12)),
    'ffootL': ('fshinL', (.122, -.14, .12), (.122, -.18, .02)),
    'clavL': ('bust', (.11, -.15, 1.42), (.23, -.14, 1.42)),
    'armL': ('clavL', (.235, -.14, 1.41), (.339, -.125, 1.193)),
    'foreL': ('armL', (.339, -.125, 1.193), (.187, -.261, .937)),
    'handL': ('foreL', (.187, -.261, .937), (.115, -.278, .866)),
    'toolL': ('handL', (.123, -.28, .89), (.123, -.28, 1.87)),
    'armR': ('clavR', (-.235, -.14, 1.41), (-.302, -.182, 1.164)),
    'foreR': ('armR', (-.302, -.182, 1.164), (-.342, -.26, .835)),
    'handR': ('foreR', (-.342, -.26, .835), GRIP * [-1, 1, 1]),
    'toolR': ('handR', GRIP * [-1, 1, 1], GRIP * [-1, 1, 1] + (0, 0, .98)),
    'tail1': ('hips', (0, .696, 1.032), (.116, .852, .838)),
    'tail2': ('tail1', (.116, .852, .838), (.236, .922, .632)),
    'tail3': ('tail2', (.236, .922, .632), (.238, .953, .392)),
}
BONE_R = {'hips': .26, 'spine': .24, 'chest': .23, 'waist': .15, 'bust': .2,
          'neck': .09, 'head': .14, 'jaw': .06, 'thigh': .15, 'shin': .09, 'foot': .09,
          'fthigh': .13, 'fshin': .09, 'ffoot': .09, 'clav': .115, 'arm': .09, 'fore': .10,
          'hand': .085, 'tool': .1, 'tail1': .13, 'tail2': .13, 'tail3': .13}


class Profile:
    """高さごとの断面 (z, x, y, 左右幅の半分, 奥行の半分) を結ぶ。
    power が 2 なら楕円、1 に近づけると稜線が立つ。"""
    def __init__(self, rows, power=2):
        self.z, self.x, self.y, self.w, self.d = np.array(rows).T
        self.power = power

    def bounds(self):
        # 水平な底面とボクセルの格子点が一致すると底に面積ゼロの面が並ぶ。
        return (np.array([(self.x - self.w).min(), (self.y - self.d).min(), self.z[0] - .00073]),
                np.array([(self.x + self.w).max(), (self.y + self.d).max(), self.z[-1]]))

    def dist(self, x, y, z):
        cx, cy, w, d = (np.interp(z, self.z, a) for a in (self.x, self.y, self.w, self.d))
        p = self.power
        r = (np.abs((x - cx) / w) ** p + np.abs((y - cy) / d) ** p) ** (1 / p)
        return np.maximum((r - 1) * np.minimum(w, d), np.maximum(z - self.z[-1], self.z[0] - z))


def horse():
    b = Part('horse', voxel=.0087, tris=2540)
    b.bones = ['hips', 'spine', 'chest', 'thigh', 'shin', 'foot', 'fthigh', 'fshin', 'ffoot', 'waist']
    # 丸い尻から腹を絞り、胸前の左右に張りを作る。
    b.ball((0, .495, .842), (.268, .282, .269), k=.04, mat='fur')
    b.ball((0, .196, .825), (.229, .367, .213), k=.105, mat='fur')
    b.ball((0, -.107, .854), (.29, .22, .241), k=.083, mat='fur')
    b.ball((.099, -.248, .898), (.124, .13, .203), rot(-4, 12), k=.016, mat='fur', mirror=True)
    b.ball((.154, .527, .784), (.148, .217, .245), rot(4, -4), k=.063, mat='fur', mirror=True)
    b.ball((.119, .662, .849), (.141, .153, .233), rot(12), k=.017, mat='fur', mirror=True)
    b.ball((.154, .457, .655), (.121, .134, .175), rot(-12), k=.028, mat='fur', mirror=True)
    b.ball((.156, .597, .709), (.11, .125, .174), rot(-27, 5), k=.039, mat='fur', mirror=True)
    b.chain([(.165, .512, .60, .101), (.164, .47, .491, .072), (.164, .501, .405, .063),
             (.162, .553, .243, .039), (.162, .578, .144, .048), (.165, .565, .088, .049)],
            k=.024, n=4, mat='fur', mirror=True)
    b.ball((.162, .524, .408), (.058, .064, .08), rot(21), k=.02, mat='fur', mirror=True)
    b.ball((.156, -.117, .718), (.123, .152, .202), rot(-6, 7), k=.026, mat='fur', mirror=True)
    b.ball((.149, -.182, .619), (.082, .084, .128), rot(3, 5), k=.025, mat='fur', mirror=True)
    b.chain([(.144, -.155, .69, .090), (.143, -.144, .587, .081), (.126, -.119, .465, .058),
             (.125, -.121, .39, .068), (.122, -.13, .224, .056), (.122, -.144, .114, .066)],
            k=.021, n=4, mat='fur', mirror=True)
    b.ball((.13, -.151, .42), (.058, .055, .070), k=.02, mat='fur', mirror=True)
    for x, y in ((.165, .554), (.122, -.154)):
        b.ball((x, y + .012, .115), (.067, .068, .055), k=.013, mat='fur', mirror=True)
        b.add(Profile([(.002, x, y - .020, .071, .09), (.012, x, y - .020, .072, .09),
                       (.067, x, y - .006, .062, .072), (.081, x, y, .059, .063)], 2.6),
              k=.006, mat='hoof', mirror=True)
    return b


def torso():
    t = Part('torso', voxel=.0068, tris=1370)
    t.bones = ['waist', 'bust', 'neck', 'head', 'clav', 'arm']
    t.add(Profile([(.957, 0, -.167, .113, .076), (1.07, 0, -.18, .135, .157),
                   (1.175, 0, -.176, .136, .132), (1.295, 0, -.16, .207, .131),
                   (1.394, 0, -.156, .214, .129), (1.458, 0, -.154, .155, .102),
                   (1.516, 0, -.166, .08, .076)]))
    t.chain([(0, -.157, 1.42, .102), (0, -.178, 1.532, .081), (0, -.20, 1.631, .088)], k=.038)
    t.cone((.037, -.15, 1.47), (.235, -.14, 1.42), .071, .068, k=.037, mirror=True)
    t.ball((.238, -.142, 1.414), (.091, .096, .089), k=.04, mirror=True)
    t.ball((.095, -.254, 1.369), (.112, .066, .086), rot(0, -5, 9), k=.021, mirror=True)
    t.ball((.129, -.066, 1.296), (.072, .074, .149), rot(-4, 26), k=.036, mirror=True)
    t.ball((.066, -.033, 1.347), (.064, .064, .111), rot(-8, 7), k=.011, mirror=True)
    for z, w, y in ((1.261, .059, -.285), (1.188, .057, -.286), (1.109, .05, -.297)):
        t.ball((.049, y, z), (w, .033, .05), rot(0, -4), k=.016, mirror=True)
    return t


def arms():
    # 右手は柄を巻き、左手は親指を離して腰の前で軽く曲げる。
    g = Part('grip', voxel=.0051, tris=1030, only='R')
    g.bones = ['arm', 'fore']
    g.chain([(.231, -.14, 1.416, .073), (.268, -.146, 1.326, .071),
             (.283, -.166, 1.237, .066), (.291, -.182, 1.164, .051),
             (.303, -.208, 1.043, .064), (.337, -.25, .852, .042),
             (.35, -.269, .779, .041)], n=4, k=.017)
    g.ball(GRIP + (-.02, .034, .013), (.047, .047, .067), rot(-12, 11), k=.016)
    for z, r in ((.045, .019), (.016, .017), (-.012, .016), (-.037, .0145)):
        line = [GRIP + TILT @ (x, y, z + dz) for x, y, dz in
                ((.012, .031, 0), (.034, .004, .002), (.029, -.022, 0), (.002, -.033, -.006),
                 (-.019, -.022, -.011))]
        g.chain([(*p, r) for p in line], n=2, k=.004)
    thumb = [((-.045, .016, .03), .024), ((-.044, -.007, 0), .021), ((-.028, -.013, -.025), .015)]
    g.chain([(*(GRIP + d), r) for d, r in thumb], n=3, k=.008)

    a = Part('free', voxel=.0052, tris=1080, only=True)
    a.bones = ['arm', 'fore', 'hand']
    a.chain([(.232, -.142, 1.418, .075), (.302, -.137, 1.342, .069),
             (.345, -.138, 1.272, .065), (.376, -.127, 1.218, .053),
             (.29, -.231, 1.083, .069), (.168, -.272, .948, .041),
             (.134, -.284, .93, .042)], n=4, k=.016)
    a.ball((.12, -.29, .923), (.05, .035, .066), rot(0, 41), k=.014)
    a.chain([(.105, -.292, .955, .022), (.069, -.289, .957, .019), (.047, -.284, .935, .015),
             (.041, -.28, .913, .006)], n=3, k=.007)
    for i in range(4):
        x, z = .089 + .019 * i, .9 - .010 * i
        a.chain([(x + .02, -.29, z + .028, .017), (x, -.298, z, .016),
                 (x - .044, -.288, z - .032 + .005 * i, .010),
                 (x - .061, -.275, z - .037 + .005 * i, .004)], n=3, k=.005)

    # 前腕の長短二枚のひれ。外縁へ向かって薄くなる。
    for p, rows in (
        (g, [((.339, -.194, 1.018), (.369, -.124, 1.134), (.372, -.085, 1.264)),
             ((.358, -.223, .929), (.383, -.152, .989), (.406, -.123, 1.07))]),
        (a, [((.302, -.203, 1.071), (.458, -.147, 1.121), (.593, -.125, 1.21)),
             ((.235, -.235, 1.002), (.334, -.184, 1.026), (.43, -.161, 1.05))])):
        for i, (base, mid, tip) in enumerate(rows):
            nor = (1, -1, 0) if p is g else (0, -1, .1)
            w = .03 if not i else .019
            p.add(Blade(base, mid, w, w * .73, .016, .012, nor), k=.013, mat='dark')
            p.add(Blade(mid, tip, w * .73, .002, .012, .002, nor), k=.006, mat='dark')
    return g, a


def face():
    # 一続きの冠羽。頬を横に張り、こめかみから額の頂点へ絞る。
    h = Part('head', voxel=.00315, tris=740, bone='head')
    h.add(Profile([(1.562, 0, -.211, .055, .068), (1.596, 0, -.204, .091, .103),
                   (1.687, 0, -.205, .160, .147), (1.741, 0, -.201, .133, .148),
                   (1.783, 0, -.193, .118, .137), (1.84, 0, -.180, .082, .116),
                   (1.918, 0, -.161, .054, .085), (1.977, 0, -.15, .025, .045),
                   (2.022, 0, -.147, .001, .002)], 1.54))
    h.ball((0, -.148, 1.709), (.106, .10, .129), k=.026)
    e = Part('tufts', voxel=.0028, tris=236, bone='head')
    for i in range(3):
        z = 1.681 - i * .028
        e.add(Blade((.072, -.136, z), (.142 - .012 * i, -.038, z + .021 - .009 * i),
                    .027, .002, .017, .002, (.4, 1, 0)), k=.004, mirror=True)

    k = Part('beak', voxel=.0029, tris=286, bone='head')
    k.add(Profile([(1.58, 0, -.41, .003, .006), (1.598, 0, -.389, .026, .034),
                   (1.625, 0, -.354, .052, .07), (1.64, 0, -.349, .066, .074),
                   (1.666, 0, -.344, .060, .067), (1.70, 0, -.340, .035, .046),
                   (1.722, 0, -.332, .003, .014)], 1.42), mat='cream')
    k.ball((.051, -.369, 1.641), (.005, .008, .007), rot(20, 24, -12), k=.003,
           mat='skin', mirror=True, cut=True)
    j = Part('lower', voxel=.0034, tris=130, bone='jaw')
    j.add(Profile([(1.581, 0, -.362, .009, .02), (1.59, 0, -.345, .031, .047),
                   (1.607, 0, -.32, .047, .078), (1.63, 0, -.302, .051, .056)], 1.8),
          mat='cream')
    return h, e, k, j


def tail():
    # 馬尾を片側へ払う。背から流れる黒い房の内側に青緑の返し。
    q = Part('tail', voxel=.0059, tris=714, only=True)
    q.bones = ['tail1', 'tail2', 'tail3']
    path = [(0, .648, 1.069, .045), (.04, .824, 1.009, .052),
            (.153, .92, .825, .074), (.231, .963, .647, .069),
            (.235, .984, .53, .036), (.207, .995, .4, .002)]
    for j, (dx, dy, dz) in enumerate(((0, 0, 0), (-.047, -.001, .096), (.06, -.014, .037),
                                      (-.014, .041, -.012))):
        strand = [(x + dx * min(i * .5, 1), y + dy * min(i * .4, 1), z + dz * (i / 5) ** 3,
                   r * (1 if not j else .53)) for i, (x, y, z, r) in enumerate(path)]
        q.chain(strand, n=4, k=.01, mat='hair')
    for locks in [
        [(.06, .806, .953, .042, .029), (.213, .85, .868, .064, .035),
         (.327, .857, .755, .041, .028), (.437, .805, .648, .002, .002)],
        [(.163, .858, .813, .063, .034), (.29, .896, .694, .068, .043),
         (.336, .861, .559, .039, .024), (.434, .819, .453, .002, .002)]]:
        path = spline(locks, n=3)
        for a, b in zip(path, path[1:]):
            q.add(Blade(a[:3], b[:3], a[3], b[3], a[4], b[4], (0, -1, 0)), k=.011, mat='hair')
    return q


# s は握りからの距離。刃の幅が途中で大きくえぐれる。
BLADE = [(.779, .000, .020, .016), (.855, .008, .027, .022),
         (.907, .019, .033, .021), (.965, .027, .044, .019),
         (1.021, .025, .052, .018), (1.057, .019, .057, .017),
         (1.072, .033, .039, .015), (1.12, .036, .025, .013),
         (1.184, .016, .014, .008), (1.237, .002, .001, .001)]


class Pike(Part):
    """柄は円断面、穂先は稜のある菱形。輪をつないで長い柄の太さを保つ。"""
    def mesh(self, half=False):
        points, faces = [], []

        def rings(rows, power=1.):
            r = np.array(rows)
            h = r[:, 0]
            sides = 8
            # 稜を光らせるため、刃の断面は焼き付け用に細かく補間する。
            if power > 1:
                steps = [np.linspace(a, b, int(np.ceil((b - a) / .008)), endpoint=False)
                         for a, b in zip(h, h[1:])]
                h = np.concatenate(steps + [h[-1:]])
                sides = 16
            center, width, depth = [np.interp(h, r[:, 0], a)[:, None] for a in r.T[1:]]
            angle = np.arange(sides) * (2 * np.pi / sides)

            def proj(x):
                return np.sign(x) * np.abs(x) ** power

            x, y = center + width * proj(np.cos(angle)), depth * proj(np.sin(angle))
            n = sum(map(len, points))
            v = np.c_[x.ravel(), y.ravel(), np.repeat(h, len(angle))]
            points.append(np.vstack([v, (center[0, 0], 0, h[0]), (center[-1, 0], 0, h[-1])]))
            a = np.arange(n, n + len(v)).reshape(x.shape)
            b = np.roll(a, -1, axis=1)
            faces.extend([np.stack([a[:-1], b[:-1], b[1:]], -1).reshape(-1, 3),
                          np.stack([a[:-1], b[1:], a[1:]], -1).reshape(-1, 3),
                          np.c_[b[0], a[0], np.full(len(angle), n + len(v))],
                          np.c_[a[-1], b[-1], np.full(len(angle), n + len(v) + 1)]])

        rings([(z, 0, r, r) for z, r in [
            (-.744, .001), (-.673, .022), (-.663, .017), (-.651, .021), (-.643, .015),
            (-.63, .013), (-.42, .013), (0, .0135), (.42, .014), (.69, .014),
            (.705, .014), (.71, .019), (.72, .019), (.725, .017),
            (.74, .024), (.756, .021), (.791, .033), (.802, .027), (.846, .023)]])
        rings(BLADE, 1.65)
        rings([(.668, -.087, .001, .001), (.76, -.066, .011, .01),
               (.791, -.056, .015, .015), (.815, -.04, .02, .017),
               (.852, -.011, .023, .018), (.874, .01, .012, .008)], 1.4)
        rings([(.745, .012, .01, .011), (.785, .026, .025, .018),
               (.806, .043, .011, .008), (.813, .051, .001, .001)], 1.35)
        return np.vstack(points) @ TILT.T + GRIP, np.vstack(faces)

    def material_weights(self, P, names):
        a, _, s = ((P - GRIP) @ TILT).T
        metal = (s < -.642) | (s > .708) | (a < -.046)
        weights = np.zeros((len(s), len(names)))
        weights[:, names.index('pole')] = ~metal
        weights[:, names.index('gold')] = metal
        return weights


def parts():
    pike = Pike('spear', voxel=.004, tris=596, bone='tool', only='R')
    return [horse(), torso(), *arms(), *face(), tail(), pike]


def sheets():
    return []


def lids(x):
    # 上まぶたは目尻へ跳ね上がり、下の線は丸く返す。
    u = np.clip((x - .048) / .062, 0, 1)
    top = 1.7 + .049 * u + .01 * np.sin(np.pi * u)
    low = 1.7 + .049 * u - .034 * np.sin(np.pi * u ** .82) ** .82
    return top, low


def displace(part, P, N):
    x, y, z = P.T
    if part == 'head':
        top, low = lids(x)
        band = ss(.022, .049, x) * ss(.125, .098, x) * ss(-.24, -.277, y)
        brow = np.exp(-((z - top - .009) / .011) ** 2)
        eye = ss(top + .005, top - .007, z) * ss(low - .005, low + .012, z)
        return band * (.004 * brow - .0045 * eye)
    return np.zeros(len(P))


COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}


def mix(a, b, t):
    if isinstance(b, str):
        b = COL[b]
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def paint_face(x, y, z, N, C):
    # 深い緑の後頭部を残し、額の両側を明るく縁取る。
    edge = 1.986 - 2.21 * x
    back = ss(-.182, -.130, y) * ss(1.672 + .76 * x, 1.682 + .76 * x, z)
    C = mix(C, [0, .39, .38], back)
    C = mix(C, 'dark', ss(edge - .004, edge + .001, z) * ss(-.12, -.20, y) * ss(1.797, 1.86, z))
    C = mix(C, 'light', ss(.016, .004, abs(z - edge + .016)) * ss(-.155, -.216, y) * ss(1.808, 1.892, z))
    C = mix(C, 'dark', .85 * ss(1.594 + .53 * x, 1.58 + .53 * x, z))
    C = mix(C, 'dark', .6 * ss(.08, .14, x) * ss(-.19, -.11, y))
    top, low = lids(x)
    gate = ss(-.244, -.271, y) * ss(.044, .050, x) * ss(.112, .108, x)
    C = mix(C, 'dark', .85 * gate * ss(.008, -.001, z - top) * ss(-.006, .003, z - low))
    eye = gate * ss(.001, -.002, z - top) * ss(-.002, .001, z - low)
    C = mix(C, 'white', eye)
    iris = np.hypot((x - .074) / .0195, (z - 1.712 - .18 * (x - .074)) / .027)
    C = mix(C, 'eye', ss(1.04, .92, iris) * eye)
    C = mix(C, [.055, .26, .54], ss(1.714, 1.691, z) * eye * ss(.98, .78, iris))
    C = mix(C, 'black', eye * ss(.62, .5, iris))
    C = mix(C, 'black', gate * ss(.005, .001, z - top) * ss(-.01, -.005, z - top))
    return mix(C, 'white', eye * ss(.0058, .003, np.hypot(x - .084, z - 1.721)))


def paint_chest(x, y, z, N, C):
    # 鎖骨から腹へ続くクリーム色の斑。肩側を一段だけ切り欠く。
    C = mix(C, 'dark', .62 * ss(.08, .66, -N[:, 2]))
    neck = ss(1.498 + .46 * x, 1.523 + .46 * x, z) * ss(-.15, -.197, y)
    C = mix(C, 'dark', .79 * neck)
    C = mix(C, 'light', .78 * ss(.24, .29, x) * ss(.37, .75, N[:, 2]))
    w = np.interp(z, [1, 1.085, 1.187, 1.223, 1.304, 1.386, 1.413, 1.432, 1.481],
                  [.025, .099, .114, .104, .18, .203, .179, .192, .109])
    peak = 1.435 + .395 * x
    patch = ss(w + .003, w - .003, x) * ss(-.184, -.197, y) * ss(peak + .002, peak - .003, z)
    patch *= ss(1.047 + .6 * x, 1.05 + .6 * x, z) * ss(1.00, 1.064, z)
    C = mix(C, 'cream', patch)
    # 胸の中心から左右へ広がる小さな三角の陰、腹筋に沿う短い線。
    dim = ss(.31, .56, -N[:, 2]) + .66 * ss(.71, .88, abs(N[:, 0]))
    fold = ss(.004, -.002, abs(z - 1.309 + .23 * x) - (.022 - .39 * x))
    ribs = ss(.007, .002, abs(z - 1.241 + .32 * x)) * ss(.015, .045, x) * ss(.076, .055, x)
    C = mix(C, 'ochre', patch * np.maximum(.43 * dim + .48 * ribs, .92 * fold))
    C = mix(C, 'white', patch * ss(.008, .003, abs(z - 1.47 + .36 * (x - .105))) * ss(.075, .15, x))
    C = mix(C, 'white', patch * ss(.026, .006, peak - z) * ss(.113, .04, x))
    # 背の正中の溝と肩甲骨の縁。
    back = ss(-.115, -.052, y)
    medial = ss(.013, .002, x) * ss(1.19, 1.25, z)
    scapula = ss(1.438 - .29 * x, 1.428 - .29 * x, z) * ss(1.17, 1.28, z)
    line = ss(.009, .003, abs(z - 1.233 - .64 * abs(x - .059))) * ss(.13, .09, x)
    flank = ss(.006, -.003, abs(z - 1.233 + .47 * x) - .16 * (.136 - x)) * ss(.046, .095, x)
    C = mix(C, 'dark', back * (.48 * scapula + .65 * medial + .55 * line + .57 * flank)
            * ss(1.529, 1.461, z))
    rim = 1.456 + np.minimum(x, .052) * .79 - .32 * np.maximum(x - .052, 0)
    C = mix(C, 'light', back * ss(.008, .002, abs(z - rim)) * ss(.144, .072, x) * ss(.024, .056, x))
    return mix(C, 'fur', ss(1.047 + .54 * x, 1.042 + .54 * x, z) * ss(1.142, 1.094, z))


def paint_arm(part, x, y, z, N, C):
    shadow = np.maximum(ss(.24, .43, -N[:, 2]), ss(.3, .48, N[:, 0]))
    C = mix(C, 'dark', .58 * shadow + .22 * ss(.13, .83, N[:, 1]))
    C = mix(C, 'light', .38 * ss(.45, .89, N[:, 2]))
    # 上腕の内側と前腕の稲妻形の斑。
    grip = part == 'grip'
    inner = (.25 if grip else .291) - .35 * (z - 1.23)
    patch = ss(inner + .002, inner - .001, x) * ss(1.318, 1.31, z) * ss(1.15, 1.195, z)
    if grip:
        u, v = 1.155 - z, x - .302 - .14 * (1.155 - z)
    else:
        u, v = 1.20 - z, x - .38 + .73 * (1.20 - z)
    width = np.interp(u, [.005, .041, .057, .177], [0, .028, .022, 0])
    mark = ss(.003, -.002, abs(v + .008 + .09 * u) - width)
    mark *= ss(.005, .01, u) * ss(.176, .166, u) * ss(-.164, -.194, y)
    streak = ss(.008, .001, abs(v - .022 + .15 * u)) * ss(.02, .087, u) * ss(.197, .118, u)
    C = mix(C, 'light', streak * ss(-.10, -.063, y))
    C = mix(C, 'cream', np.maximum(patch, mark))
    C = mix(C, 'ochre', .63 * patch * ss(.1, .85, N[:, 1]))
    # 閉じた指の節と、開いた左手の指の間の陰。
    if grip:
        a, b, h = ((np.c_[x, y, z] - GRIP) @ TILT).T
        fold = np.minimum.reduce([abs(h - height - .28 * a) for height in (.022, -.007, -.034)])
        shade = ss(-.011, -.029, b) * ss(-.024, -.01, a) * ss(.006, .002, fold)
    else:
        fold = np.minimum.reduce([abs(z - .66 * (x - .089) - h) for h in (.889, .869, .85)])
        shade = ss(-.29, -.297, y) * ss(.13, .076, x) * ss(.006, .002, fold)
    return mix(C, 'dark', .88 * shade)


def paint_horse(x, y, z, N, C):
    # 胸前・上腕の明るい面と、それを包む暗い側面。
    nx, ny, nz = N.T
    front = ss(-.01, -.152, y)
    back = ss(.47, .63, y)
    side = ss(.26, .68, nx) * ss(.28, -.01, y) * ss(-.34, -.15, y)
    C = mix(C, 'furd', .68 * ss(.03, .48, -nz))
    C = mix(C, [.278, .192, .241], .88 * np.maximum(side, ss(.07, .34, y) * ss(.19, .7, -ny)))
    C = mix(C, [.51, .404, .332], .52 * ss(.46, .76, nz) * ss(.52, .88, z))
    # 脚の前面に沿った明るい面。ひづめへ向かって細くなる。
    muscle = ss(.56, .71, -ny) * ss(.345, .442, z) * ss(.741, .643, z)
    C = mix(C, [.392, .31, .26], muscle * front)
    chest = ss(.632, .736, z) * ss(-.19, -.254, y)
    crease = .727 + .96 * (x - .075)
    edge = ss(.006, -.006, z - crease) * ss(.19, .151, x) * ss(.052, .091, x)
    C = mix(C, 'furd', chest * np.maximum(.75 * edge, .88 * ss(.019, .004, x) * ss(.851, .694, z)))
    shine = ss(.006, -.002, x - .019 + .39 * abs(z - .941))
    C = mix(C, [.53, .40, .307], .8 * chest * shine)
    # 膝から下は暗い栗毛。関節のふくらみと球節の上に明るいくさびを残す。
    leg = ss(.52, .39, z)
    C = mix(C, 'furd', leg * (.79 - .33 * back))
    crest = ss(.004, -.003, abs(x - .125) - .39 * (z - .266)) * ss(.475, .418, z)
    C = mix(C, 'fur', .87 * front * crest * ss(.25, .32, z))
    blaze = ss(.006, -.002, abs(x - .146 - .30 * (z - .645)) - .21 * (z - .607))
    C = mix(C, [.502, .396, .315], blaze * ss(.708, .683, z) * front)
    # 後ろ側は腿・飛節を丸く拾い、正中線を暗くする。
    C = mix(C, [.297, .225, .185], .38 * back * ss(.99, .88, z))
    C = mix(C, 'furd', .7 * back * ss(.033, .003, x))
    hock = ss(.399, .475, z) * ss(.619, .554, z) * ss(.32, .65, ny)
    crest = ss(.135 + .9 * abs(x - .165), .156 + .9 * abs(x - .165), z) * ss(.227, .178, z)
    C = mix(C, [.49, .381, .305], back * np.maximum(.83 * hock, .68 * crest))
    C = mix(C, 'hoof', ss(.081, .073, z))
    return mix(C, 'black', .34 * ss(.018, .004, z))


def paint(part, P, N, C, noise):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'horse':
        C = paint_horse(x, y, z, N, C)
    elif part == 'torso':
        C = paint_chest(x, y, z, N, C)
    elif part in ('free', 'grip'):
        C = paint_arm(part, x, y, z, N, C)
    elif part == 'head':
        C = paint_face(x, y, z, N, C)
    elif part == 'tufts':
        C = mix(C, 'dark', .42 + .55 * ss(.44, -.08, N[:, 2]))
    elif part == 'beak':
        C = mix(C, 'ochre', .47 * ss(.49, .87, abs(N[:, 0])) + .26 * ss(1.637, 1.617, z))
        C = mix(C, 'white', .52 * ss(.005, -.002, x - .64 * (z - 1.622)) * ss(-.35, -.395, y))
        C = mix(C, 'dark', ss(1.0, .71, np.hypot((x - .049 - .46 * (z - 1.64)) / .006,
                                                 (z - 1.64) / .008)) * ss(-.349, -.36, y))
    elif part == 'lower':
        C = mix(C, 'ochre', .5 * ss(1.604, 1.63, z))
        C = mix(C, 'furd', ss(1.603, 1.62, z) * ss(.15, .55, N[:, 2]))
    elif part == 'tail':
        u = x - np.interp(z, [.398, .537, .65, .826, 1.01], [.207, .24, .231, .153, .04])
        u += .006 * np.sin(17 * z + 48 * x)
        g = .5 + .5 * np.cos(237 * u + .68 * np.sin(91 * u))
        C = mix(C, [.35, .32, .37], .27 * g ** 3 * ss(.815, .935, y))
        C = mix(C, [.22, .21, .265], .48 * ss(.63, .86, N[:, 1]) * ss(.59, .84, z))
        inner = ss(.915, .868, y) * ss(.201, .287, x) * ss(.854, .797, z + .31 * (x - .26))
        C = mix(C, [.0, .47, .53], inner * ss(.2, -.4, N[:, 1]))
    elif part == 'spear':
        a, _, s = ((P - GRIP) @ TILT).T
        gold = ss(.695, .710, s) + ss(-.63, -.65, s) + (a < -.045)
        C = mix(C, 'goldd', .48 * ss(-.15, .46, -N[:, 0]) * gold)
        C = mix(C, [1, .853, .539], .6 * ss(.44, .72, N[:, 0]) * gold)
        z0, center, width, _ = np.array(BLADE).T
        edge = (a - np.interp(s, z0, center)) / np.interp(s, z0, width)
        C = mix(C, [1, .935, .676], ss(.64, .83, edge) * ss(.86, .94, s))
        C = mix(C, [1, .87, .60], ss(.115, .045, abs(edge)) * ss(.84, 1.03, s))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'spear': .49, 'beak': .43, 'horse': .85, 'tail': .81}.get(part, .77)

    def f(q):
        g = noise(q * [54, 54, 11]) - .5 if part in ('horse', 'tail') else np.zeros(len(q))
        return g * .00042, np.ones(len(q)), .5 + .16 * g, np.full(len(q), rough)
    return f
