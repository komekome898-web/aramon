"""アーク。木の実のような体に、葉の翼と若葉をのせた輪。"""
import numpy as np
from sculpt import Part, rot, spline, smoothstep as ss

NAME = 'ark'
MOTION = 'chubby_wing'
CRISP = True
EXTRA = {'glow': .6, 'dim': .54}
PALETTE = {
    'skin': (255, 150, 51), 'honey': (255, 199, 102), 'bark': (161, 99, 49),
    'brown': (157, 104, 75), 'umber': (112, 60, 32), 'wood': (133, 104, 60),
    'mask': (74, 65, 57), 'dark': (47, 35, 30), 'ivory': (255, 249, 181),
    'cream': (255, 243, 180), 'ink': (114, 97, 76), 'glint': (255, 252, 231),
    'leaf': (105, 155, 48), 'leafd': (53, 93, 34), 'leafl': (136, 196, 45),
    'lime': (190, 231, 53), 'vein': (84, 126, 32), 'red': (255, 42, 42),
    'scarlet': (209, 22, 32), 'gold': (255, 178, 51),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}
SHADE = (.70, .49, .33)
BONES = {
    'hips': (None, (0, .02, .34), (0, .02, .50)),
    'spine': ('hips', (0, .02, .50), (0, .02, .70)),
    'chest': ('spine', (0, .02, .70), (0, .02, .90)),
    'neck': ('chest', (0, .02, .92), (0, .0, .98)),
    'head': ('neck', (0, 0, .985), (0, -.025, 1.45)),
    'crest1': ('head', (0, 0, 1.60), (0, 0, 1.74)),
    'crest2': ('crest1', (0, .145, 1.77), (0, .09, 1.98)),
    'thighL': ('hips', (.208, .02, .33), (.243, -.037, .204)),
    'shinL': ('thighL', (.243, -.037, .204), (.255, .022, .092)),
    'footL': ('shinL', (.255, .022, .092), (.255, -.134, .052)),
    'clavL': ('chest', (.20, 0, .825), (.335, 0, .774)),
    'armL': ('clavL', (.335, 0, .774), (.55, -.02, .612)),
    'foreL': ('armL', (.55, -.02, .612), (.694, -.049, .49)),
    'handL': ('foreL', (.694, -.049, .49), (.782, -.065, .426)),
    'wingAL': ('hips', (.942, .373, .94), (.97, .525, .638)),
    'wingBL': ('wingAL', (.97, .525, .638), (1.088, .521, .312)),
    'wing1L': ('wingBL', (1.088, .521, .312), (1.183, .356, .233)),
}
BONE_R = {'hips': .425, 'spine': .32, 'chest': .32, 'neck': .25, 'head': .36,
          'crest1': .1, 'crest2': .1, 'thigh': .15, 'shin': .13, 'foot': .14,
          'clav': .15, 'arm': .16, 'fore': .148, 'hand': .126,
          'wingA': .29, 'wingB': .26, 'wing1': .27}
TEXEL = {'head': 1.74, 'body': 1.9, 'arm': .88, 'leg': .76, 'halo': .9,
         'wing': 1.13, 'sprout': 1.2, 'petal': 1.7, 'fan': .93, 'tail': .97}


class Oval:
    """上下で高さと丸みの異なる実。下半分はやや角を残してふっくらと。"""
    def __init__(self, y, z, rx, ry, down, up):
        self.c = np.array([0, y, z])
        self.r = np.array([rx, ry, down])
        self.up = up

    def bounds(self):
        return self.c - self.r, self.c + [*self.r[:2], self.up]

    def dist(self, x, y, z):
        a = np.abs(x / self.r[0])
        b = np.abs((y - self.c[1]) / self.r[1])
        dz = z - self.c[2]
        c = np.abs(dz / np.where(dz < 0, self.r[2], self.up))
        return ((a**2.32 + b**2.32 + c**np.where(dz < 0, 2.55, 2.03))**.45 - 1) * .39


class Ring:
    """若葉の輪。断面を扁平にして、内側が少しのぞくよう奥を上げる。"""
    def bounds(self):
        return np.array([-.22, -.22, 1.66]), np.array([.22, .22, 1.82])

    def dist(self, x, y, z):
        return np.hypot((np.hypot(x, y) - .16) * .553, z - 1.744 - .151 * y) - .031


class Wing(Part):
    """葉の厚みを根元から先へ絞る。断面を丸く閉じて羽ばたきの裏側も作る。"""
    def __init__(self):
        super().__init__('wing', voxel=.006, tris=1224)
        # 根元は胸に沿わせ、先は腰を支点にして上体の反りで地面に押し込まれないようにする。
        self.bones = ['chest', 'wingA', 'wingB', 'wing1']

    def mesh(self, half=False):
        from scipy.spatial import cKDTree

        # 外縁、内縁、反り、肉厚。葉脈に沿って並べた一連の断面。
        profile = [
            (.014, .246, .743, .014, .246, .743, .000, .000),
            (.057, .312, .869, .039, .352, .593, .033, .059),
            (.17,  .354, 1.02, .108, .433, .483, .083, .094),
            (.326, .368, 1.13, .218, .456, .493, .119, .101),
            (.478, .36,  1.14, .314, .452, .495, .146, .102),
            (.659, .35,  1.08, .376, .467, .403, .163, .086),
            (.824, .361, .927, .405, .49, .313, .159, .069),
            (.943, .337, .73, .468, .526, .25, .129, .058),
            (1.018, .328, .50, .598, .503, .214, .101, .043),
            (1.074, .331, .352, .744, .451, .199, .078, .032),
            (1.127, .348, .28, .96, .397, .193, .036, .017),
            (1.183, .356, .233, 1.183, .356, .233, .000, .000),
        ]
        m = 80
        rows = spline(profile, 18)
        v = np.linspace(0, 1, len(rows))[:, None]
        theta = np.arange(m) * (2 * np.pi / m)
        u, side = (1 - np.cos(theta)) / 2, np.sin(theta)
        mid = rows[:, None, :3] * (1 - u[:, None]) + rows[:, None, 3:6] * u[:, None]
        ridge, ribs = self.veins(u, v)
        mid[:, :, 1] += (rows[:, 6:7] * side**2 + rows[:, 7:] * side
                         * (1 + .072 * ridge + .029 * ribs))
        mid[:, :, 2] += .16 * rows[:, 6:7] * side**2
        xyz = np.concatenate((mid[0, :1], mid[1:-1].reshape(-1, 3), mid[-1, :1]))
        # 継ぎ目も同じ頂点を共有する。根元と先だけは一点に集める。
        k = np.arange(len(mid) * m).reshape(-1, m) - m + 1
        k[0], k[-1] = 0, len(xyz) - 1
        a, b = k[:-1].ravel(), k[1:].ravel()
        c, d = np.roll(k[:-1], -1, axis=1).ravel(), np.roll(k[1:], -1, axis=1).ravel()
        tri = np.vstack((np.c_[a, b, c][a != c], np.c_[c, b, d][b != d]))
        self.tree = cKDTree(xyz)
        coords = np.stack(np.broadcast_arrays(u, v, side), axis=-1)
        self.uv = np.vstack(([.5, 0, 0], coords[1:-1].reshape(-1, 3), [.5, 1, 0]))
        return xyz, tri

    @staticmethod
    def veins(u, v):
        offset = u - (.31 + .21 * v - .038 * np.sin(2 * np.pi * v - 1.4))
        dist = np.abs(offset)
        arc = v - .39 * dist - .08 * dist**2 + .056 * offset
        branch = np.abs(np.sin(np.pi * (arc * 6.05 + .065)))
        return ss(.047, .004, dist), ss(.22, .01, branch) * ss(.60, .16, dist)

    def material_weights(self, P, names):
        # 焼き付け時も曲面上の位置を使うので、葉の縁を回り込んで同じ葉脈が続く。
        d, ids = self.tree.query(P, k=4)
        w = 1 / (.0001 + d)
        u, v, side = np.einsum('ijk,ij->ki', self.uv[ids], w / w.sum(axis=1, keepdims=True))
        back = ss(-.25, .25, side)
        ridge, ribs = self.veins(u, v)
        light, fine = self.veins(u + .025, v + .007)
        weights = np.zeros((len(P), len(names)))
        weights[:, names.index('leaf')] = 1.

        def tint(name, t):
            t = np.clip(t, 0, 1)
            weights[:] *= 1 - t[:, None]
            weights[:, names.index(name)] += t

        tint('leafl', .7 * (1 - back) + .17 * ss(.25, .8, v))
        tint('leafd', .94 * ss(.46, .1, v) + .54 * ss(.64, .99, u) + .33 * ss(.79, 1, v))
        tint('lime', .44 * ss(.24, .015, u) + .22 * back * ss(.47, .78, v))
        tint('leafd', (.93 - .58 * back) * ridge + (.63 - .36 * back) * ribs)
        tint('lime', (.54 * light + .37 * fine) * (1 - .62 * ridge))
        # 葉脈から縁へ流れる細い筋。根元では深い緑、翼端では黄緑。
        branch = v - .39 * np.abs(u - .31 - .21 * v)
        fine = np.sin(100 * branch + 3 * np.cos(17 * u + 13 * v))
        tint('leafd', .067 * back * ss(.46, 1, fine))
        tint('lime', .079 * back * ss(-.39, -1, fine))
        tint('vein', .55 * ss(.96, .998, np.abs(2 * u - 1)))
        return weights


def parts():
    # 片側にしかない花の接触影が反対の額に写らないように、頭は全周を展開する。
    h = Part('head', voxel=.0062, tris=2040, bone='head', soft=.004, only=True)
    h.add(Oval(-.028, 1.208, .49, .396, .316, .412))
    # 耳は頭頂から突き出さず、頬から額へ続く輪郭の中に埋め込む。
    h.box((.344, -.014, 1.446), (.093, .116, .119), rot(0, 6, 0),
          round=.052, mirror=True, k=.038)
    h.ball((0, -.387, 1.167), (.15, .073, .117), k=.069)
    for x, z, r, angle in [(.473, 1.097, (.099, .058, .043), -28),
                            (.457, 1.035, (.073, .05, .037), -8)]:
        h.ball((x, -.017, z), r, rot(0, angle, 0), mat='brown', k=.017, mirror=True)

    b = Part('body', voxel=.008, tris=1192)
    b.bones = ['hips', 'spine', 'chest', 'neck']
    b.add(Oval(0, .448, .465, .387, .261, .503))
    b.ball((0, .008, .764), (.388, .339, .208), k=.092)
    b.ball((0, .347, .381), (.084, .087, .076), mat='bark', k=.038)

    a = Part('arm', voxel=.007, tris=1160, soft=.005)
    a.bones = ['clav', 'arm', 'fore', 'hand']
    a.ball((.441, .002, .696), (.265, .155, .155), rot(0, 31, 0), mirror=True, k=.04)
    a.ball((.59, -.032, .581), (.238, .171, .185), rot(0, 36, 0),
           mirror=True, k=.066, mat='brown')
    for x, z, r in [(.611, .451, .1), (.698, .473, .087), (.77, .528, .071)]:
        a.ball((x, -.067, z), (.103, .125, r), rot(0, 31, 0),
               mirror=True, k=.01, mat='brown')

    l = Part('leg', voxel=.007, tris=794)
    l.bones = ['thigh', 'shin', 'foot']
    l.ball((.236, .014, .227), (.166, .161, .192), rot(0, -12, 0),
           k=.023, mirror=True, mat='brown')
    l.ball((.256, -.018, .121), (.127, .142, .121), mirror=True, k=.044, mat='brown')
    for x, y, z in [(.19, -.109, .084), (.255, -.13, .067), (.315, -.108, .092)]:
        l.ball((x, y, z), (.055, .064, .058), mirror=True, k=.017, mat='brown')

    o = Part('halo', voxel=.0045, tris=504, bone='crest1')
    o.add(Ring(), mat='leaf')
    s = Part('stalk', voxel=.004, tris=88, bone='crest2')
    s.cone((0, .15, 1.77), (0, .107, 1.821), .019, .012, mat='leafd')
    # 花弁は薄く、花の根元だけは額の中まで厚みを持たせる。
    f = Part('flower', voxel=.0038, tris=206, bone='head', only=True, soft=.0025)
    f.ball((.267, -.285, 1.449), (.066, .08, .068), rot(-27, 0, 28), mat='red')
    f.ball((.304, -.354, 1.488), (.028, .031, .027), rot(-27, 0, 28),
           k=.009, mat='ivory')
    return [h, b, a, l, o, s, f, Wing()]


def sheets():
    out = []

    def leaf(name, a, b, res, sag, facing, **kw):
        out.append(dict(name=name, a=a, b=b, res=res, sag=sag, facing=facing,
                        out='leaf', inn='leafl', top=None, scallop=0, **kw))

    # 額の丸みに沿って反る四弁。花弁の先は長さも向きも少しずつ異なる。
    center = np.array([.304, -.344, 1.488])
    for dx, dz, width in [(-.118, .242, .095), (.236, .096, .089),
                           (.121, -.202, .087), (-.229, -.098, .088)]:
        d = np.array([dx, .51 * dx + .42 * dz, dz])
        w = np.array([-dz, -.51 * dz + .42 * dx, dx]) * (width / np.hypot(dx, dz))

        def edge(sign):
            return [center + d * t + w * r * sign + [0, .078 * t**2, 0]
                    for t, r in [(0, .18), (.28, .96), (.55, .96), (.841, .46), (1, .025)]]

        leaf('petal', edge(1), edge(-1), (5, 8), .024, (.4, -.84, .36),
             only=True, bone='head')

    leaf('sprout',
         [(.002, .127, 1.781), (.061, .103, 1.921), (.166, .069, 1.985), (.32, .03, 1.985)],
         [(.006, .127, 1.777), (.122, .124, 1.799), (.24, .103, 1.873), (.32, .033, 1.982)],
         (6, 9), .04, (0, -.91, .4), bone='crest2')

    # 花の後ろにのぞく大きな一枚葉。外縁に切れ込みがある。
    leaf('fan',
         [(.092, .271, .781), (.147, .386, 1.19), (.364, .376, 1.487),
          (.703, .31, 1.611), (.955, .263, 1.603)],
         [(.177, .235, .727), (.455, .295, .694), (.732, .285, .692),
          (.909, .238, .973), (.953, .221, 1.225), (.859, .25, 1.356),
          (.948, .24, 1.355), (.957, .268, 1.582)],
         (6, 21), .059, (.2, -.98, .1), bone='chest', only=True)

    # 尾は腰から後ろへ折り返した横広の葉。先だけ軽く持ち上げる。
    leaf('tail',
         [(.012, .338, .368), (.236, .506, .419), (.445, .684, .55),
          (.419, .788, .672), (.22, .89, .728), (-.079, .937, .754)],
         [(-.012, .338, .368), (-.235, .496, .418), (-.44, .677, .557),
          (-.426, .77, .679), (-.301, .872, .741), (-.12, .935, .751)],
         (9, 11), .066, (0, .87, -.49), bone='hips', only=True)
    return out


def mix(c, color, t):
    if isinstance(color, str):
        color = COL[color]
    return c + (color - c) * np.clip(t, 0, 1)[:, None]


# 頬から鼻先をひと続きに囲む暗色の面。輪郭を滑らかな極座標の曲線にする。
def mask_rim():
    points = spline([(-.08, .967), (0, .963), (.152, .971), (.273, 1.001),
                     (.353, 1.047), (.403, 1.126), (.42, 1.204), (.408, 1.302),
                     (.351, 1.385), (.267, 1.421), (.195, 1.403), (.138, 1.344),
                     (.111, 1.274), (.117, 1.224), (.144, 1.166), (.143, 1.139),
                     (.12, 1.101), (.069, 1.079), (0, 1.072), (-.08, 1.079)], 12)
    x, z = points.T - np.array([[.255], [1.05]])
    # 正中面の向こうの制御点は端で接線を水平にそろえるためだけに使う。
    return np.arctan2(z, x)[12:-12], np.hypot(x, z)[12:-12]


RIM_ANGLE, RIM_RADIUS = mask_rim()


def face(x, z):
    z = z - .016 * ss(1.426, 1.281, z)
    dx, dz = x - .255, z - 1.05
    a = np.arctan2(dz, dx)
    rim = np.hypot(dx, dz) - np.interp(a, RIM_ANGLE, RIM_RADIUS)
    # 鼻下では境界と半径がほぼ平行なので、上下の弧からの距離で線幅を保つ。
    middle = np.maximum(.963 + .30 * x*x - z, z - 1.072 - 1.46 * x*x)
    rim += ss(.106, .057, x) * (middle - rim)
    eye = np.hypot((x - .238) / .0525, (z - 1.266) / .064)
    nz = (z - 1.195) / .03
    nose = ((x / .052)**2.24 + np.abs(nz - .25 * (x / .052)**2)**2.56)**.42
    return rim, eye, nose


def displace(part, P, N):
    if part == 'head':
        x, y, z = P.T
        rim, eye, nose = face(np.abs(x), z)
        return (.003 * ss(.014, -.014, rim) + .009 * ss(1.13, .3, eye)
                + .015 * ss(1.28, .25, nose)) * ss(-.075, -.15, y)
    return np.zeros(len(P))


def stripe(x, z, a, b, w):
    """先が細くなる線。"""
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = np.clip(((x - a[0]) * dx + (z - a[1]) * dz) / (dx*dx + dz*dz), 0, 1)
    d = np.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - w * (1 - .83 * t)
    return ss(.002, -.002, d)


def belly(c, x, y, z):
    dz = z - .439
    r = ((x / .386)**2.14 + np.abs(dz / np.where(dz < 0, .172, .395))**2.05)**.48
    front = ss(-.068, -.138, y)
    c = mix(c, 'bark', .92 * ss(1.025, 1.005, r) * front)
    c = mix(c, 'cream', ss(1.008, .992, r) * front)
    # 中抜きの四芒星。上下の先と両脇をわずかに丸く膨らませる。
    h = np.abs(z - .62)
    a, b = np.maximum(x, h), np.minimum(x, h)
    star = a - np.interp(b, [0, .009, .02, .032, .044, .058], [.13, .125, .104, .065, .042, .029])
    cut = a - np.interp(b, [0, .007, .016, .023, .03], [.078, .069, .038, .021, .016])
    # 葉先から葉柄へ弧を描く。軸の左右に白い小葉脈を残す。
    u = (x - .034) / .299
    curve = .406 + .146 * u + .02 * np.sin(np.pi * u)
    w = .074 * np.sin(np.pi * np.clip(u, 0, 1))**.88
    leaf = np.maximum.reduce([np.abs(z - curve) - w, -.30 * u, .30 * (u - 1)])
    vein = stripe(x, z, (.146, .485), (.066, .427), .007)
    for p, q, width in [((.146, .485), (.298, .547), .008),
                        ((.12, .466), (.111, .51), .0055),
                        ((.18, .499), (.244, .486), .006),
                        ((.198, .51), (.224, .556), .006)]:
        vein = np.maximum(vein, stripe(x, z, p, q, width))
    mark = np.minimum(np.maximum(star, -cut), leaf)
    c = mix(c, 'dark', ss(.005, .001, mark) * front)
    c = mix(c, 'ink', ss(.001, -.003, mark) * front)
    return mix(c, 'cream', vein * front)


def shaving(x, z, a, b, radius, bend=0):
    """木肌に沿う両端の細いひと筆。"""
    dx, dz = b[0] - a[0], b[1] - a[1]
    d = np.hypot(dx, dz)
    u = ((x - a[0]) * dx + (z - a[1]) * dz) / (d * d)
    v = ((z - a[1]) * dx - (x - a[0]) * dz) / d
    return ss(.0022, -.0022, np.abs(v - bend * u * (1 - u) * 4)
              - radius * np.maximum(4 * u * (1 - u), 0)**.62) * ((u > 0) & (u < 1))


def strokes(c, x, z, cuts, strength):
    for a, b, r, arch in cuts:
        c = mix(c, 'honey', .48 * strength * shaving(x, z - r, a, b, r, arch))
        c = mix(c, 'umber', strength * shaving(x, z, a, b, r, arch))
    return c


def grain(p, noise):
    x, y, z = p.T
    # 年輪は所々で途切れさせ、顔と腹の白地には乗せない。
    wave = z + .024 * noise(p * 4.7) + .009 * noise(p * 13) + .146 * x**2
    return np.abs(np.sin(wave * 36)), ss(.46, .74, noise(p * [11, 11, 31]))


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('head', 'body', 'arm', 'leg'):
        back = ss(-.015, .265, y)
        C = mix(C, 'wood', back)
        C = mix(C, 'umber', .29 * ss(.46, .12, z) * back)
        g, strength = grain(P, noise)
        if part == 'head':
            strength *= 1 - .92 * ss(-.13, -.29, y)
        C = mix(C, 'umber', (.43 + .10 * back) * strength * ss(.24, .06, g))
        C = mix(C, 'honey', .19 * strength * ss(.17, .05, np.abs(g - .33)))
        C = mix(C, 'umber', .22 * ss(-.53, -.96, N[:, 2]))
    if part == 'head':
        rim, eye, nose = face(x, z)
        front = ss(-.055, -.13, y)
        C = strokes(C, x, z, [
            ((.013, 1.401), (.079, 1.39), .0046, .005),
            ((.09, 1.383), (.119, 1.369), .0038, .0015),
            ((.027, 1.47), (.224, 1.438), .0057, .009),
            ((.044, 1.552), (.097, 1.545), .0043, .0012),
            ((.125, 1.536), (.199, 1.51), .0054, .004),
            ((.348, 1.372), (.413, 1.331), .004, .002),
        ], .58 * front)
        C = mix(C, 'bark', .41 * ss(-.45, -.77, N[:, 2]))
        C = mix(C, 'honey', .8 * ss(.012, .005, rim) * front)
        C = mix(C, 'dark', ss(.005, .000, rim) * front)
        C = mix(C, 'mask', ss(.0, -.006, rim) * front)
        C = mix(C, 'dark', .6 * ss(1.004, .991, z - .42 * x**2) * front * ss(.0, -.005, rim))
        C = mix(C, 'dark', ss(1.115, 1.025, eye) * front)
        C = mix(C, 'ivory', ss(1.02, .94, eye) * front)
        C = mix(C, 'dark', ss(1.07, .91, nose) * front)
    elif part == 'body':
        C = mix(C, 'bark', .59 * ss(.789, .91, z + .12 * x))
        C = belly(C, x, y, z)
        C = strokes(C, x, z, [
            ((.205, .75), (.372, .745), .0058, -.014),
            ((.271, .611), (.341, .617), .004, .002),
            ((.306, .405), (.415, .431), .006, -.004),
            ((.294, .314), (.376, .337), .005, .003),
        ], (.17 + .19 * ss(.33, .43, x)) * ss(-.10, -.18, y))
    elif part == 'arm':
        # 肩から手への色替え。木の葉のような浅い切れ込みを残す。
        u = .78 * (x - .5) - .625 * (z - .73)
        v = .625 * x + .78 * z
        d = u - .014 * np.cos(71 * v) - .009 * np.cos(41 * v)
        C = mix(C, 'skin', .91 * ss(.01, .0, d))
        C = mix(C, 'brown', .86 * ss(-.003, .003, d))
        C = mix(C, 'bark', .72 * ss(.006, .001, np.abs(d)))
        C = strokes(C, x, z, [
            ((.426, .63), (.527, .585), .0048, -.018),
            ((.484, .708), (.581, .529), .004, -.014),
            ((.546, .761), (.612, .627), .004, -.009),
            ((.644, .665), (.715, .537), .004, -.008),
            ((.648, .398), (.632, .49), .005, -.004),
            ((.747, .465), (.703, .541), .005, -.003),
        ], .44 * ss(-.08, -.166, y))
        C = mix(C, 'umber', .57 * ss(-.49, -.83, N[:, 2]))
    elif part == 'leg':
        C = mix(C, 'umber', .88 * ss(.11, .023, z))
    elif part == 'wing':
        # 背側の葉肉は明るい筋と柔らかな陰を重ねる。
        g = noise(P * [33, 11, 7]) + .54 * noise(P * 63)
        C = mix(C, 'lime', .092 * ss(.76, 1.18, g) * ss(.22, .96, N[:, 1]))
        C = mix(C, 'leafd', .072 * ss(.74, .21, g))
    elif part == 'halo':
        r = np.hypot(x, y)
        C = mix(C, 'leafl', .45 * ss(.211, .122, r))
        C = mix(C, 'ivory', ss(.127, .11, r))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        n = len(q)
        g = noise(q * [24, 24, 70])
        if part in ('head', 'body', 'arm', 'leg'):
            line, t = grain(q, noise)
            depth = g * .00048 - ss(.22, .02, line) * t * .00088
            return depth, np.ones(n), .44 + .12 * g, np.full(n, .72)
        if part == 'wing':
            return noise(q * 25) * .0018, np.ones(n), .43 + .14 * g, np.full(n, .57)
        return np.zeros(n), np.ones(n), np.full(n, .5), np.full(n, .56)
    return f


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    m = 2 * np.abs(u - .5)
    c = np.tile(base, (len(P), 1))
    if name == 'petal':
        # 外から順に朱、山吹、象牙色。表側だけに花芯からの白いしずく。
        def teardrop(length, width):
            radius = width * (.46 + .54 * ss(.0, .17, v)) * (1 - (v / length)**2)
            return ss(.046, -.046, m - radius)
        c[:] = COL['red']
        c = mix(c, 'scarlet', .7 * ss(.35, 1, u) + .4 * ss(.68, 1., v))
        if side == 'out':
            c = mix(c, 'gold', teardrop(.82, .743))
            c = mix(c, 'glint', teardrop(.47, .42))
        else:
            c = mix(c, 'umber', .83 - .16 * m)
        return c, lambda q: noise(q * 29) * .00028, np.full(len(P), .59)

    # 主脈から外縁へ、扇状に流れる側脈。表と裏は同じ位置で発色を変える。
    outer = side == 'out'
    if name == 'fan':
        # 外縁に切れ込みがあっても主脈は途切れず先端までつながる。
        x, z = P[:, 0] - .13, P[:, 2] - .735
        v = (.69 * x + .724 * z) / 1.195
        u = .5 + .724 * x - .69 * z
        center = .5 - .107 * np.sin(np.pi * v) * (v * 1.43 - .33)
        c[:] = np.array([102, 157, 67]) / 255
        c = mix(c, 'leafd', .47 * ss(.49, .04, v) + .28 * (not outer))
        c = mix(c, 'leafl', .115 * ss(.25, 1., u))
        count = 5
    elif name == 'tail':
        center = .49 + .02 * np.sin(np.pi * v)
        c[:] = np.array([168, 211, 68]) / 255
        c = mix(c, 'lime', .68 * ss(.39, .78, v))
        c = mix(c, 'leaf', .83 * ss(.45, .09, v))
        c = mix(c, 'ivory', .45 * ss(.595, .697, P[:, 2]))
        c = mix(c, 'leafd', stripe(-P[:, 0], P[:, 2], (.441, .547), (.161, .634), .014))
        count = 4
    else:
        center = .48 - .11 * np.sin(np.pi * v)
        c[:] = np.array([116, 157, 23]) / 255
        c = mix(c, 'lime', .56 * ss(.52, .16, u))
        c = mix(c, 'leafd', .4 * ss(.28, .96, u) + .36 * (not outer))
        count = 3

    g = noise(P * 10) - .5
    c += (.04 * g + .028 * (noise(P * 43) - .5))[:, None]
    a = u - center
    dist = np.abs(a)
    arc = v - .285 * dist - .212 * dist**2 + .015 * a
    branch = np.abs(np.sin(np.pi * (arc * count + .21)))
    scale = {'fan': 1., 'sprout': 2.9, 'tail': 1.45}[name]
    main = ss(.014 * scale, .003 * scale, dist)
    twig = ss(.095, .008, branch) * ss(.56, .21, dist)
    light = ss(.014 * scale, .003 * scale, np.abs(a + .014 * scale))
    c = mix(c, 'leafd', .48 * ss(.93, .989, m))
    c = mix(c, 'leafd', (.86 * main + .66 * twig) * (.43 if name == 'tail' else 1))
    c = mix(c, 'lime', .57 * light + .33 * ss(.09, .015, np.abs(branch - .12)) * (1 - m))
    return c, lambda q: noise(q * 17) * .00145, np.full(len(P), .62)
