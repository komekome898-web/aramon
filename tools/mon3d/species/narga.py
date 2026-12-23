"""ナーガ。額から伸びる耳びれ、三本爪、後ろへ大きく巻き返す蛇身。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import ConvexHull

from sculpt import Part, rot, smoothstep as ss

NAME = 'narga'
MOTION = 'naga'
CRISP = True
EXTRA = {'bound': 2.20, 'dim': .61, 'glow': .43}
SHADE = (.47, .32, .64)
PALETTE = {
    'skin': (107, 45, 255), 'dark': (49, 19, 126), 'light': (154, 71, 255),
    'indigo': (73, 28, 216), 'belly': (213, 150, 255), 'mark': (111, 6, 123),
    'claw': (255, 245, 218), 'eye': (255, 203, 8), 'ink': (21, 5, 42),
    'mouth': (88, 12, 49), 'fin': (86, 38, 222), 'web': (145, 55, 255),
}
COL = {key: np.array(c) / 255 for key, c in PALETTE.items()}
TEXEL = {'head': 1.65, 'eyes': 3.1, 'jaw': 1.45, 'teeth': 1.3,
         'coil': .96, 'claws': .95, 'crest': 1., 'earfin': 1., 'armfin': .82}

# 尾は付け根からいったん右へ膨らみ、左へ返す。骨と表面で同じ曲線を使う。
TAIL = np.array([
    (-.050, .240, .353, .335), (-.157, .510, .325, .321),
    (-.227, .800, .311, .309), (-.152, 1.115, .266, .272),
    ( .107, 1.316, .226, .212), ( .427, 1.380, .265, .162),
    ( .681, 1.442, .354, .120), ( .927, 1.541, .284, .037),
])
BONES = {
    'hips': (None, (0, .04, .535), (0, .02, .76)),
    'spine': ('hips', (0, .02, .78), (0, 0, .98)),
    'chest': ('spine', (0, 0, .98), (0, .02, 1.34)),
    'neck': ('chest', (0, .02, 1.36), (0, -.060, 1.54)),
    'head': ('neck', (0, -.075, 1.59), (0, -.366, 1.71)),
    'jaw': ('head', (0, -.184, 1.594), (0, -.424, 1.525)),
    'clavL': ('chest', (.10, .02, 1.31), (.410, .018, 1.325)),
    'armL': ('clavL', (.436, .018, 1.315), (.742, .080, 1.14)),
    'foreL': ('armL', (.742, .080, 1.14), (.940, -.002, .838)),
    'handL': ('foreL', (.940, -.002, .838), (.977, -.104, .710)),
    'ear1L': ('head', (.167, -.097, 1.762), (.478, .13, 1.86)),
}
for i in range(1, 7):
    BONES[f'tail{i}'] = ('hips' if i == 1 else f'tail{i-1}',
                        TAIL[i, :3], TAIL[i+1, :3])

BONE_R = {'hips': .38, 'spine': .255, 'chest': .245, 'neck': .16, 'head': .18,
          'jaw': .07, 'tail1': .31, 'tail2': .28, 'tail3': .245, 'tail4': .205,
          'tail5': .165, 'tail6': .125, 'clav': .17, 'arm': .148, 'fore': .137,
          'hand': .127, 'ear1': .16}


class Facet:
    """丸みを残して稜線を出す。眉や胸などの大きな面と、小さなひれに使う。"""
    def __init__(self, points, bevel, center=False):
        p = np.array(points)
        if center:
            p = np.vstack((p, p * [-1, 1, 1]))
        self.r = bevel
        self.planes = np.unique(ConvexHull(p).equations.round(8), axis=0)
        self.box = p.min(0) - bevel, p.max(0) + bevel

    def bounds(self):
        return self.box

    def dist(self, x, y, z):
        d = -np.inf
        k = self.r * 1.45
        for a, b, c, h in self.planes:
            q = a*x + b*y + c*z + h
            d = np.maximum(d, q) + np.maximum(k - np.abs(d-q), 0)**2 / (4*k)
        return d - self.r


class Haunch:
    """首をもたげた蛇の腹。底は平たく、胸に向かってくびれる。"""
    # 高さ、半幅、奥行き比、中心
    profile = np.array([
        (.005, .000, .82, .116), (.022, .306, .83, .112),
        (.080, .446, .83, .105), (.168, .553, .82, .099),
        (.288, .599, .80, .088), (.393, .573, .81, .077),
        (.506, .499, .83, .066), (.670, .356, .86, .043),
        (.766, .294, .86, .028), (.847, .251, .83, .026),
        (.944, .000, .83, .023),
    ])
    radius2 = PchipInterpolator(profile[:, 0], profile[:, 1]**2)
    axis = PchipInterpolator(profile[:, 0], profile[:, 2:])

    def bounds(self):
        return np.array([-.61, -.41, .0]), np.array([.61, .63, .95])

    def dist(self, x, y, z):
        h = np.clip(z, .005, .944)
        ratio, cy = np.moveaxis(self.axis(h), -1, 0)
        rr = x*x + ((y-cy)/ratio)**2
        d = (rr - self.radius2(h)) / np.sqrt(4*rr + self.radius2(h, 1)**2 + .001)
        return d + np.abs(z-h)


def snake():
    lower = Part('coil', voxel=.009, tris=1780, only=True)
    lower.bones = ['hips', 'spine'] + [f'tail{i}' for i in range(1, 7)]
    lower.add(Haunch())
    lower.chain(TAIL, n=5, k=.030)
    tip = Part('tailtip', voxel=.0045, tris=82, bone='tail6', only=True)
    tip.chain([(.918, 1.537, .287, .036), (1.008, 1.583, .262, .023),
               (1.126, 1.655, .211, .002)], n=4, k=.006, mat='claw')
    return lower, tip


# 指の先と爪の付け根を共通にする。内側から順に、爪の先が一段ずつ下がる。
FINGERS = ((.866, -.105, .782, -.037), (.963, -.128, .748, -.037),
           (1.053, -.109, .720, -.025))


def torso():
    b = Part('body', voxel=.0075, tris=3150)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'head', 'clav', 'arm', 'fore', 'hand']
    b.ball((0, .012, .863), (.274, .205, .220), k=.046)
    b.ball((0, .015, 1.153), (.383, .223, .246), k=.064)
    b.ball((.261, .046, 1.089), (.127, .136, .236), rot(0, 26), k=.052, mirror=True)
    b.cone((.031, .044, 1.316), (.392, .021, 1.315), .115, .101, k=.065, mirror=True)
    b.chain([(0, .032, 1.30, .219), (0, -.012, 1.473, .165),
             (0, -.068, 1.626, .160)], n=4, k=.041)
    b.cone((.069, .039, 1.514), (.212, .091, 1.342), .061, .107,
           k=.032, mirror=True)
    # 胸板の下縁は外に張り、正中で持ち上がって鎖骨に続く。
    b.add(Facet([(.012, -.225, 1.337), (.102, -.208, 1.341), (.365, -.114, 1.413),
                 (.454, -.096, 1.352), (.421, -.174, 1.245), (.247, -.230, 1.075),
                 (.130, -.236, 1.055), (.043, -.233, 1.094), (.008, -.275, 1.19),
                 (.231, -.285, 1.132), (.180, -.288, 1.273), (.235, -.058, 1.129)],
                .032), k=.019, mirror=True)
    # 一枚ずつの大きな腹甲
    b.add(Facet([(.01, -.266, 1.027), (.141, -.201, .989), (.168, -.204, .949),
                 (.093, -.225, .891), (.012, -.271, .909), (.113, -.123, .95)],
                .028, center=True), k=.016)
    b.add(Facet([(.004, -.302, .650), (.119, -.243, .739), (.123, -.203, .831),
                 (.056, -.242, .851), (.052, -.267, .739), (.074, -.108, .824)],
                .024, center=True), k=.014)
    b.add(Facet([(.187, -.107, .789), (.271, -.077, .889), (.361, -.076, 1.019),
                 (.308, -.126, 1.093), (.150, -.171, .982), (.132, -.167, .829)],
                .021), k=.018, mirror=True)
    # 肩甲骨、肩の重なった縁
    b.ball((.198, .179, 1.235), (.152, .138, .221), rot(0, 27, -6), k=.013, mirror=True)
    b.add(Facet([(.056, .210, 1.326), (.255, .226, 1.416), (.399, .178, 1.446),
                 (.507, .138, 1.405), (.363, .235, 1.302), (.298, .268, 1.211),
                 (.200, .176, 1.217)], .021), k=.012, mirror=True)
    b.ball((.451, .01, 1.296), (.197, .162, .151), rot(0, 17), k=.043, mirror=True)
    b.add(Facet([(.362, .133, 1.310), (.429, .198, 1.392), (.513, .203, 1.367),
                 (.653, .161, 1.290), (.506, .229, 1.310), (.416, .135, 1.252)],
                .012), k=.009, mirror=True)
    # 上腕、肘、手首をつないで一続きに彫る
    b.cone((.487, .024, 1.274), (.744, .081, 1.134), .125, .098, k=.045, mirror=True)
    b.ball((.631, -.065, 1.210), (.181, .111, .118), rot(0, 27, 7), k=.018, mirror=True)
    b.ball((.598, .130, 1.181), (.171, .084, .100), rot(0, 35, 6), k=.036, mirror=True)
    b.cone((.743, .08, 1.14), (.943, -.005, .832), .106, .085, k=.032, mirror=True)
    b.ball((.834, -.005, 1.009), (.121, .126, .182), rot(14, -36, -9),
           k=.029, mirror=True)
    # 前腕の外縁を上へ反らせてひれの付け根にする
    b.add(Facet([(.805, .027, 1.141), (.903, .015, 1.015), (.945, .014, 1.124),
                 (.881, .089, 1.140), (.892, .062, 1.293)], .006), k=.014, mirror=True)
    b.add(Facet([(.847, .026, 1.050), (.952, .045, .94), (1.004, .057, 1.074),
                 (.956, .089, 1.089), (1.011, .075, 1.196)], .006), k=.014, mirror=True)
    b.ball((.946, -.053, .794), (.119, .104, .096), rot(0, 34, -9),
           k=.041, mirror=True)
    c = Part('claws', voxel=.0036, tris=418, bone='hand')
    for x, y, z, dx in FINGERS:
        b.chain([(.954 + (x-.954)*.64, -.057, .806, .058),
                 (x, y+.024, z+.042, .051), (x, y, z, .046)], n=3, k=.014, mirror=True)
        c.chain([(x, y-.007, z+.002, .040), (x+.004, y-.017, z-.043, .036),
                 (x+dx, y+.038, z-.112, .002)], n=4, k=.006, mat='claw', mirror=True)
    return b, c


def lip(x):
    # 口角は牙の後ろで上がり、鼻先で小さく波打つ。
    u = np.abs(x)
    return 1.549 + .065*ss(.039, .157, u) + .006*ss(.045, .0, u)


class Muzzle:
    def __init__(self, lower):
        self.lower = lower

    def bounds(self):
        return np.array([-.200, -.47, 1.48]), np.array([.200, -.084, 1.731])

    def dist(self, x, y, z):
        u = x / (.176 if self.lower else .187)
        v = (y + .303 - .055*u*u) / (.138 if self.lower else .145)
        h = z - lip(x)
        if self.lower:
            h = h - .001
            rz = np.where(h > 0, .006, .057)
        else:
            rz = np.where(h > 0, .136 - .053*u*u, .008)
        return (np.abs(u)**2.35 + v*v + np.abs(h/np.maximum(rz, .006))**2.5 - 1) * .035


class Eye:
    """目尻が上がったアーモンド形。角膜のふくらみを残して上瞼の線で切る。"""
    def __init__(self, socket=False):
        self.socket = socket

    def bounds(self):
        return np.array([.012, -.455, 1.65]), np.array([.257, -.203, 1.814])

    @staticmethod
    def coords(x, y, z):
        a, b = x-.106, y+.302
        return .866*a + .50*b, .866*b - .50*a, z-1.730

    def dist(self, x, y, z):
        a, b, h = self.coords(x, y, z)
        if self.socket:
            eye = np.maximum((np.hypot(a/.077, h/.057)-1)*.060, b-.019)
            return np.maximum(eye, (h-.77*a-.010-.76*a*a-.4*b*b)*.78)
        cornea = (np.sqrt((a/.081)**2 + (h/.061)**2 + ((b-.013)/.055)**2)-1)*.055
        # 平面で切ると軽量化したときに瞼側へ頂点が集中するので、角膜の丸みに沿わせる。
        lid = (h-.77*a-.013-.13*(b+.038)+1.4*a*a+.6*b*b)*.78
        return np.maximum(cornea, lid) + np.maximum(.013-np.abs(cornea-lid), 0)**2/.052


def head():
    h = Part('head', voxel=.0043, tris=1412, bone='head')
    h.ball((0, -.103, 1.774), (.240, .226, .214), k=.018)
    h.ball((.129, -.134, 1.650), (.124, .144, .087), k=.034, mirror=True)
    h.add(Muzzle(False), k=.030)
    # こめかみから頬へ返る面。頬の下に牙の根元が来る。
    h.add(Facet([(.192, -.212, 1.791), (.222, -.153, 1.700), (.271, -.201, 1.649),
                 (.159, -.309, 1.617), (.080, -.331, 1.652),
                 (.148, -.300, 1.681), (.158, -.153, 1.590)], .012),
          k=.016, mirror=True)
    # 鼻筋をまたぐ V 字の眉。両端を耳びれの骨へなめらかに渡す
    h.add(Facet([(.012, -.362, 1.698), (.007, -.362, 1.752), (.075, -.327, 1.799),
                 (.173, -.237, 1.905), (.258, -.174, 1.919), (.318, -.080, 1.938),
                 (.236, -.158, 1.831), (.174, -.274, 1.794), (.054, -.355, 1.700),
                 (.035, -.268, 1.702)], .016), k=.011, mirror=True)
    h.chain([(.182, -.196, 1.853, .069), (.272, -.106, 1.891, .049),
             (.361, -.021, 1.926, .024), (.457, .066, 1.965, .009)], k=.013, mirror=True)
    # 後頭の楔形の稜
    h.add(Facet([(.064, .061, 1.897), (.013, .106, 1.927), (.057, .135, 1.843),
                 (.003, .165, 1.839), (.005, .144, 1.539), (.050, .050, 1.745)],
                .010, center=True), k=.006, mat='indigo')
    h.add(Eye(socket=True), k=.004, cut=True)
    e = Part('eyes', voxel=.00303, tris=254, bone='head')
    e.add(Eye(), k=.001, mat='eye')
    j = Part('jaw', voxel=.0037, tris=306, bone='jaw')
    j.add(Muzzle(True))
    j.ball((0, -.212, 1.559), (.142, .082, .051), k=.014)
    t = Part('teeth', voxel=.0027, tris=166, bone='head')
    t.chain([(.137, -.355, 1.621, .0275), (.146, -.372, 1.588, .021),
             (.147, -.354, 1.529, .002)], k=.0045, n=4, mirror=True, mat='claw')
    return h, j, e, t


def back_fin():
    # 板状の背びれと、そこから後方に反る突起
    f = Part('crest', voxel=.005, tris=416)
    f.bones = ['neck', 'chest', 'spine', 'hips']
    f.add(Facet([(.014, .112, 1.594), (.053, .189, 1.405), (.062, .26, 1.287),
                 (.049, .241, 1.112), (.014, .165, .845), (.009, .286, 1.036),
                 (.009, .365, 1.264), (.008, .305, 1.514)], .012, center=True),
          mat='indigo')
    for y, z, d, r in [(.191, 1.486, .202, .053), (.264, 1.283, .208, .063),
                       (.247, 1.076, .173, .057), (.178, .924, .093, .035)]:
        f.add(Facet([(r, y-.040, z+.074), (r, y+.012, z-.052), (.011, y+.062, z+.040),
                     (.004, y+d, z-.060), (.008, y-.015, z-.099)], .010, center=True),
              k=.017, mat='fin')
    return f


def parts():
    rib = Part('rib', voxel=.0033, tris=92, bone='ear1')
    rib.chain([(*p, r) for p, r in zip(EAR[1], [.020, .015, .010, .003])],
              n=3, k=.005, mat='web', mirror=True)
    return [*torso(), *snake(), *head(), back_fin(), rib]


EAR = [
    [(.167, -.159, 1.832), (.264, -.125, 1.925), (.388, -.005, 1.953), (.555, .146, 2.009)],
    [(.173, -.156, 1.699), (.268, -.089, 1.718), (.367, .013, 1.741), (.533, .158, 1.751)],
    [(.163, -.148, 1.618), (.274, -.056, 1.577), (.388, .027, 1.515), (.496, .153, 1.478)],
]


def sheets():
    # ひれは付け根から後ろにねじり、谷の線を挟んで張りを変える。
    web = dict(top=None, out='fin', inn='web', facing=(0, 1, 0))
    fins = [dict(name='earfin', a=EAR[i], b=EAR[i+1], scallop=.203, sag=.039,
                 res=(7, 6), bone='ear1', **web) for i in (0, 1)]
    fins.append(dict(name='armfin', a=[(.685, .11, 1.150), (.679, .215, 1.137),
                                      (.645, .332, 1.103)],
                     b=[(.956, .014, .858), (.945, .183, .889), (.827, .351, .783)],
                     scallop=.36, sag=.023, res=(7, 5), bone='fore', **web))
    return fins


def mix(a, b, t):
    return a + (b-a) * np.clip(t, 0, 1)[:, None]


def stroke(x, y, points, edge=.003):
    """筆の中心と半幅を順に指定。筋肉の面に沿わせて先を払う。"""
    u, v, w = np.array(points).T
    d = np.abs(x-np.interp(y, u, v)) - np.interp(y, u, w, left=-1, right=-1)
    return ss(edge, -edge, d)


def markings(x, y, z):
    # 肩を越えて背中まで続く赤紫の筋。胸側は細い鉤状、背中は太く波打つ。
    front = ss(.094, -.079, y)
    chest = np.maximum.reduce([
        stroke(x, z, [(1.110, .067, 0), (1.192, .167, .016), (1.273, .21, .014),
                      (1.358, .211, .009), (1.470, .244, .021)]),
        stroke(x, z, [(1.138, .143, 0), (1.208, .224, .016), (1.244, .219, .008),
                      (1.292, .211, .002)]),
        stroke(x, z, [(1.271, .077, 0), (1.320, .116, .015), (1.380, .106, .014),
                      (1.421, .103, .0)]),
        stroke(x, z, [(1.226, .318, 0), (1.31, .37, .016), (1.349, .404, .024),
                      (1.406, .422, .029), (1.455, .474, .035)]),
        stroke(x, z, [(1.273, .292, 0), (1.345, .330, .012), (1.405, .346, .020),
                      (1.462, .404, .019)]),
        stroke(x, z, [(1.327, .235, 0), (1.398, .258, .014), (1.463, .285, .019)]),
    ])
    back = np.maximum.reduce([
        stroke(z, x, [(.018, 1.121, .001), (.129, 1.212, .021), (.207, 1.239, .021),
                      (.283, 1.352, .025), (.36, 1.395, .030), (.504, 1.461, .011)]),
        stroke(z, x, [(.029, 1.082, .001), (.131, 1.14, .018), (.224, 1.153, .021),
                      (.287, 1.151, .024), (.349, 1.239, .001)]),
        stroke(z, x, [(.041, 1.285, .001), (.106, 1.317, .013), (.176, 1.334, .014),
                      (.248, 1.411, .018), (.307, 1.455, .012)]),
    ])
    arm = np.maximum.reduce([
        stroke(z, x, [(.596, 1.191, 0), (.686, 1.142, .012), (.73, 1.131, .019),
                      (.78, 1.112, .012), (.832, 1.063, 0)]),
        stroke(z, x, [(.616, 1.266, 0), (.69, 1.231, .012), (.728, 1.23, .008),
                      (.777, 1.201, 0)]),
        stroke(x, z, [(.792, .966, 0), (.89, .926, .022), (1.023, .885, .016),
                      (1.109, .835, 0)]),
        stroke(x, z, [(.861, .821, 0), (.917, .846, .014), (1.025, .832, .003)]),
        stroke(x, z, [(.794, 1.006, 0), (.879, .955, .014), (1.073, .900, .022),
                      (1.158, .785, 0)]),
    ])
    return np.maximum(chest*front + back*(1-front), arm)


def body_paint(P, N, C):
    x, y, z = P.T
    nx, ny, nz = N.T
    C = mix(C, COL['dark'], .53*ss(.15, -.52, nz) + .07*ss(.09, .23, y))
    C = mix(C, COL['light'], .35*ss(.0, .77, nz) + .20*ss(.0, -.8, ny))
    # 胸と肩のハイライトを面で分ける。
    pectoral = ss(.31, .23, y) * ss(1.105, 1.272, z) * ss(.594, .39, x)
    C = mix(C, COL['light'], .43*pectoral)
    C = mix(C, COL['belly'], .46*ss(.027, .016, abs(x-.46-.53*(z-1.286)))
            * ss(1.229, 1.425, z) * ss(.05, -.12, y))
    C = mix(C, COL['dark'], .45*ss(1.223, 1.204, z+.29*x) * ss(.45, .32, x)
            * ss(.958, 1.079, z) * ss(.0, -.135, y))
    # 筋肉の丸みを残しながら、胸と上腕、腹甲の下で色を一段落とす。
    front = ss(.012, -.117, y)
    seam = ss(.013, .002, x)*ss(1.18, 1.31, z)
    under_arm = ss(.08, -.23, nz)*ss(.54, .67, x)*ss(.74, .85, z)
    plate = ss(.211, .17, x)*ss(1.056, 1.007, z)*ss(.613, .701, z)
    C = mix(C, COL['indigo'], .29*seam*front + .41*under_arm)
    C = mix(C, COL['dark'], .49*plate*ss(-.39, -.71, nz)*front)
    side = ss(.12, .155, x)*ss(.435, .389, x)*ss(1.102, 1.03, z)*front
    C = mix(C, COL['light'], .50*side*ss(.95, .982, z+.26*x))
    C = mix(C, COL['dark'], .72*side*ss(.85, .813, z+.09*x))
    # 腕の下面と胸板の外側に、原画の青紫の影を残す。
    C = mix(C, COL['dark'], .47*ss(-.45, -.61, nz)*ss(.365, .56, x)*ss(.23, -.04, y))
    C = mix(C, COL['dark'], .35*ss(-.04, .28, nx)*ss(1.295, 1.205, z)
            * ss(1.035, 1.10, z)*ss(.48, .40, x)*front)
    C = mix(C, COL['dark'], .45*ss(.198, .134, x) * ss(1.34, 1.48, z))
    C = mix(C, COL['light'], .43*ss(.46, .62, x) + .14*ss(1.14, .84, z))
    C = mix(C, COL['indigo'], .65*ss(.855, .935, x)*ss(-.016, .043, y)*ss(1.006, 1.114, z))
    # 肩甲骨を明るく縁取り、肩の外へ流れる層を描き分ける。
    back = ss(.054, .155, y)
    shoulder = np.hypot((x-.199-.41*(z-1.207))/.172, (z-1.265)/.213)
    C = mix(C, COL['dark'], .64*ss(.14, -.44, nz)*back*ss(.97, 1.13, z))
    C = mix(C, np.array([.706, .401, 1.]), back * (
        .53*ss(1.05, .57, shoulder) + .31*ss(1.242, 1.430, z) + .16*ss(.38, .67, x)))
    C = mix(C, COL['dark'], .84*ss(.21, .04, abs(shoulder-1.04))*back*ss(1.30, 1.17, z))
    C = mix(C, COL['dark'], .41*ss(.18, .24, y)*ss(.411, .486, x)*ss(1.31, 1.26, z))
    C = mix(C, COL['light'], .32*ss(.17, .23, y)*ss(.395, .481, x)*ss(1.29, 1.36, z))
    C = mix(C, COL['mark'], .94*markings(x, y, z-.020*ss(.45, .74, x)))
    C = mix(C, COL['dark'], .31*ss(.7, .88, z)*ss(1.124, .997, z)*back*ss(.40, .24, x))
    C = mix(C, COL['ink'], .52*ss(.019, .006, abs(z - .838 - .70*x))
            * ss(.27, .167, x)*back)
    return C


# 腹の四本の帯。体を包むほど外へ回り込むので、下に向かって山を浅くする。
def bands(x, y, z):
    out = np.zeros_like(z)
    for mid, rise, half, width, power in (
        (.588, .437, .029, .355, 1.), (.428, .383, .035, .474, 1.),
        (.242, .265, .035, .539, .83), (.083, .202, .026, .496, .65)
    ):
        t = np.clip(x/width, 0, 1)
        arc = rise * (np.sqrt(x*x+.0015)-.032) * (1 - .19*t**5)
        width_at_x = half*(1-.90*ss(.76, 1., t))
        band = ss(width_at_x+.004, width_at_x-.003, abs(z-mid-arc))
        out = np.maximum(out, band*ss(1.01, .937, t+.012)*power)
    return out * ss(.032, -.10, y)


def coil_paint(P, N, C):
    x, y, z = P.T
    nx, ny, nz = N.T
    belly = ss(.128, -.17, y)
    C = mix(C, COL['indigo'], .48*(1-belly))
    C = mix(C, np.array([.511, .296, .968]), .52*ss(.05, .33, ny)*ss(.0, .38, y))
    C = mix(C, COL['dark'], (.60*ss(-.06, -.70, nz) + .22*ss(.36, .53, abs(x)))*belly)
    C = mix(C, COL['light'], .23*belly*ss(-.1, -.92, ny) + .24*ss(.2, 1., nz))
    C = mix(C, COL['indigo'], .58*ss(.54, .76, y)*ss(-.03, -.56, ny))
    C = mix(C, COL['dark'], .52*ss(.77, .89, abs(nx))*ss(.25, .08, y))
    C = mix(C, COL['indigo'], .55*ss(.288, .236, z-.054*abs(x))*ss(.13, -.2, y))
    C = mix(C, COL['belly'], bands(abs(x), y, z)*(.70+.3*ss(.83, .48, abs(nx))))
    # 尾の下側に現れる薄い横縞。先へ行くほど間隔も狭める。
    s = np.arctan2(y-.77, .266-x)*.52
    s = np.where(x > .266, .817+x-.266, s)
    a = ((s - .13*s*s)*6.3) % 1
    edge = -.17 - .18*ss(.22, .04, np.abs(a-.5))
    stripes = ss(.187, .143, abs(a-.5))*ss(edge+.115, edge+.015, nz)*ss(.3, .56, y)
    stripes *= np.maximum(ss(1.25, 1.38, y)*ss(-.38, -.09, ny), ss(.18, -.12, x))
    return mix(C, COL['belly'], .89*stripes)


def paint(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part == 'coil':
        return coil_paint(P, N, C)
    if part == 'body':
        return body_paint(P, N, C)
    if part == 'head':
        C = mix(C, COL['indigo'], .69*ss(1.62, 1.78, z))
        C = mix(C, COL['light'], .28*ss(1.82, 1.969, z))
        C = mix(C, COL['light'], .76*ss(-.20, -.372, y)*ss(1.71, 1.65, z))
        C = mix(C, COL['dark'], .70*ss(-.10, -.67, nz))
        C = mix(C, np.array([.62, .336, .976]), .45*ss(-.045, .11, y))
        C = mix(C, COL['indigo'], .67*ss(.073, .057, x+.17*(1.85-z))*ss(.075, .12, y))
        C = mix(C, COL['light'], .43*ss(.019, .004, x)*ss(.119, .145, y))
        # 眉の合わせ目と、瞼に沿った墨色の縁
        line = 1.766 + .156*ss(.007, .209, x)
        C = mix(C, COL['indigo'], .57*ss(.006, -.008, z-line)*ss(-.082, -.193, y)*ss(1.68, 1.73, z))
        C = mix(C, COL['dark'], .93*ss(.010, .003, np.abs(z-line))*ss(-.156, -.270, y))
        cheek = ss(-.12, -.227, y)*ss(.124, .17, x)*ss(1.762, 1.69, z)
        C = mix(C, COL['light'], .40*cheek*ss(1.728, 1.745, z+.39*x))
        C = mix(C, COL['dark'], .60*cheek*ss(1.712, 1.691, z+.28*x))
        a, b, h = Eye.coords(x, y, z)
        rim = np.maximum(np.hypot(a/.078, h/.055)-1, (h-.77*a-.016)*12)
        C = mix(C, COL['ink'], ss(.045, -.032, rim)*ss(-.20, -.25, y))
        nostril = np.hypot((z-1.601-.83*(x-.047))/.009, (x-.047)/.017)
        C = mix(C, COL['ink'], ss(1.35, .63, nostril)*ss(-.40, -.427, y))
        C = mix(C, COL['ink'], ss(.010, -.001, z-lip(x)) * ss(-.196, -.28, y))
    elif part == 'eyes':
        a, b, h = Eye.coords(x, y, z)
        C = mix(C, np.array([1., .42, .018]), .76*ss(-.036, .022, h))
        C = mix(C, np.array([1., .99, .46]), .82*ss(-.021, -.052, h))
        iris = np.hypot((a+.004)/.0078, (h+.005)/.035)
        C = mix(C, COL['ink'], ss(1.2, .83, iris))
        edge = np.maximum(np.hypot(a/.067, h/.049)-1, (h-.77*a-.002)*13.)
        C = mix(C, COL['ink'], ss(-.029, .042, edge))
    elif part == 'rib':
        C = mix(C, COL['indigo'], .57*ss(-.16, .02, y))
        C = mix(C, COL['light'], .66*ss(-.1, .64, nz))
        C = mix(C, COL['dark'], .80*ss(-.06, -.69, nz))
    elif part == 'jaw':
        C = mix(C, COL['light'], .70*ss(-.208, -.378, y))
        C = mix(C, COL['ink'], ss(-.012, -.004, z-lip(x)))
        C = mix(C, COL['mouth'], ss(.41, .78, nz)*ss(-.426, -.345, y))
    elif part in ('claws', 'teeth', 'tailtip'):
        C = mix(C, np.array([.79, .53, .47]), .55*ss(.07, -.81, nz))
    elif part == 'crest':
        C = mix(C, COL['light'], .57*ss(.15, .82, nz))
        C = mix(C, COL['dark'], .60*ss(-.13, -.66, nz))
        C = mix(C, COL['belly'], .43*ss(.017, .003, x)*ss(.27, .38, y))
    return C


def displace(part, P, N):
    if part == 'coil':
        x, y, z = P.T
        return .0035*bands(abs(x), y, z)
    return np.zeros(len(P))


def scale_rows(u, v):
    """半枚ずつずらした二列の間で、一枚ずつ丸みを持たせた六角形の鱗。"""
    x = abs((u+.5) % 1 - .5)
    y = abs((v+1) % 2 - 1)
    f = x*x + .47*y*y
    g = (.5-x)**2 + .47*(1-y)**2
    edge = np.minimum(abs(f-g)*.72, np.where(f < g, .5-x, x))
    return (1-.83*np.minimum(f, g))*ss(.0, .086, edge)


def scales(q):
    x, y, z = q.T
    # 腰は楕円、尾は折り返しの円弧を基準にして、鱗を螺旋状に回す。
    a = np.arctan2(x*.824, y-.062)
    hip = scale_rows(a*49/(2*np.pi), (z+.16*y)*24)
    bend = np.arctan2(np.maximum(y-.80, 0), np.maximum(.25-x, 0))
    s = np.minimum(y, .8) + .51*bend + np.maximum(x-.25, 0)
    offset = .51 - np.hypot(np.minimum(x-.25, 0), np.maximum(y-.8, 0))
    offset += np.maximum(x-.31, 0)*.335
    height = np.interp(s, [.45, .82, 1.29, 1.56, 1.79, 2.06, 2.34],
                       [.328, .31, .27, .230, .265, .354, .284])
    angle = np.arctan2(offset, z-height)
    v = s*22.0 - np.sin(angle)*3.6*(bend-.78)
    tail = scale_rows(angle*24/(2*np.pi), v)
    m = ss(.42, .64, y)
    relief = hip + (tail-hip)*m
    fade = ss(-.163, .31, y)
    return (.0026*relief*fade, 1-.47*(1-relief)*fade,
            np.full(len(q), .5), .65-.11*fade)


def detail(part, HP, HN, Scales, noise):
    if part == 'coil':
        return scales
    rough = {'eyes': .42, 'claws': .48, 'teeth': .48, 'tailtip': .49}.get(part, .72)
    return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5),
                      np.full(len(q), rough))


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    C = np.tile(base, (len(P), 1))
    if side == 'in':
        C = mix(C, COL['fin'], .60*ss(.63, .09, u) + .18*ss(.6, .1, v))
        ray = ss(.77, .81, u+.31*v)
        C = mix(C, COL['belly'], .54*ray*ss(.25, .71, v))
        fold = ss(.39, .43, u-.27*v)*ss(.50, .47, u-.44*v)
        C = mix(C, COL['light'], .57*fold)
    else:
        C = mix(C, COL['dark'], .67*ss(.54, .11, v))
        C = mix(C, COL['light'], .69*ss(.68, .03, u)*ss(.05, .77, v))
        if name == 'armfin':
            C = mix(C, COL['belly'], .83*ss(.12, 1., v))
    ray = np.minimum(u, 1-u)
    C = mix(C, COL['indigo'], .72*ss(.061, .004, ray))
    C = mix(C, COL['dark'], .96*ss(.023, .002, ray))
    return C, lambda q: np.zeros(len(q)), np.full(len(P), .67)

