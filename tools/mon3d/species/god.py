"""ガリ。太陽の仮面と、中が空洞の法衣。+Y が背面。"""
from functools import lru_cache

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from sculpt import Part, spline, smoothstep as ss

NAME = 'god'
MOTION = 'cloak'
EXTRA = {'glow': 1.04, 'dim': .86}
SHADE = (.90, .83, .90)
PALETTE = {
    'skin': (255, 251, 251), 'shell': (253, 220, 223),
    'lilac': (177, 143, 180), 'mauve': (137, 103, 131),
    'rose': (151, 93, 132), 'gold': (255, 147, 0),
    'light': (255, 216, 0), 'amber': (190, 84, 0),
    'cream': (255, 251, 167), 'ochre': (155, 74, 5),
    'brown': (98, 57, 4), 'dark': (37, 18, 19),
    'silk': (251, 181, 190), 'peach': (240, 121, 118),
    'bronze': (169, 91, 42), 'honey': (255, 163, 61),
    'pewter': (92, 94, 98), 'slate': (76, 77, 80),
    'mist': (160, 160, 173), 'flax': (255, 220, 115),
}
BONES = {
    'hips':  (None, (0, .02, .84), (0, .02, .98)),
    'spine': ('hips', (0, .02, .98), (0, .02, 1.14)),
    'chest': ('spine', (0, .02, 1.14), (0, .02, 1.38)),
    'neck':  ('chest', (0, .02, 1.40), (0, .0, 1.50)),
    'head':  ('neck', (0, .0, 1.52), (0, -.02, 1.90)),
    'cape1': ('hips', (0, .10, .80), (0, .22, .46)),
    'cape2': ('cape1', (0, .22, .46), (0, .32, .10)),
    'skirtL': ('hips', (.24, -.10, .90), (.50, -.28, .12)),
}
BONE_R = {'hips': .3, 'spine': .3, 'chest': .3, 'neck': .15, 'head': .2,
          'cape1': .345, 'cape2': .37, 'skirt': .215}
TEXEL = {'mask': 1.75, 'rays': 1.15, 'collar': 1.85, 'hood': 1.1, 'robe': 1.05}
CM = np.array([0, -.226, 1.664])
COL = {k: np.array(v) / 255. for k, v in PALETTE.items()}


def mix(a, b, t):
    if isinstance(a, str):
        a = COL[a]
    if isinstance(b, str):
        b = COL[b]
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


def bell(x):
    return np.exp(-x * x)


# 背中から前開きまでの半身を、楕円の断面を通して仕立てる。
# 高さごとの横幅、奥行き、前端の位置。裾は外側を丸く返して先端だけを長く垂らす。
PROFILE = PchipInterpolator(
    [0, .18, .26, .4, .6, .85, 1.05, 1.23, 1.32, 1.46, 1.6, 1.7],
    [[.935, .74, .657], [.852, .696, .577], [.818, .666, .528],
     [.741, .612, .452], [.61, .525, .344], [.484, .43, .234],
     [.412, .359, .168], [.342, .297, .119], [.306, .274, .102],
     [.251, .244, .087], [.246, .23, .078], [.244, .23, .075]])
HEM = PchipInterpolator(
    [0, .35, .56, .69, .76, .82, .89, 1],
    [.22, .211, .234, .237, .218, .187, .137, .059])


def measure(z):
    rx, ry, opening = np.moveaxis(PROFILE(z), -1, 0)
    return rx, ry, np.pi - np.arcsin(opening / rx)


def front_depth(z):
    # 前裾は裾幅ほど前には張り出さず、走ると左右へなびく。
    return 1 - .207 * ss(1.0, .04, z)


def collar_lines(u):
    # 後ろの中央は高く、前の両端は斜めに切り下げる。
    back = np.cos(np.minimum(1, u / .59) * np.pi / 2) ** 2
    front = ss(.54, 1.12, u)
    return 1.285 + .047 * back - .083 * front, 1.565 + .096 * back - .085 * front


def turnover(a):
    return .486 - .238 * ss(0, 1.25, a)


def cloth(u, v, collar):
    low, high = collar_lines(u)
    if collar:
        z = high * (1 - v) + low * v
    else:
        z = (low + .039) * (1 - v) + HEM(u) * v
    rx, ry, arc = measure(z)
    a = u * arc
    if collar:
        # 断面の両端をふくらませ、彫金の上下に玉縁を回す。
        r = .018 + .006 * (bell((v - .04) * 31) + bell((v - .96) * 31))
        a += .035 * u
    else:
        ry = np.where(a > np.pi / 2, ry * front_depth(z), ry)
        r = (.006 + .008 * v ** 2) * np.cos(12 * a) * ss(1.33, .5, z) * ss(.62, .34, u)
        r += .004 * bell((1 - u) * arc * rx / .026)
        # 裏地をのぞかせながら内側へ返る後ろ裾。中央で布が切れないようにする。
        fold = z - turnover(a)
        r += (.009 * bell(fold / .034) - .107 * ss(.016, -.28, fold)) * ss(1.51, .24, a)
    return np.stack([(rx + r) * np.sin(a), .02 + (ry + r) * np.cos(a), z], -1)


def hood(u, v):
    # フードの峰から両脇へ流れ、襟の後ろに折り込まれる布。
    _, rim = collar_lines(u)
    a = u * (2.81 - .23 * np.sin(np.pi * v))
    w = np.sin(v * np.pi * .60) ** .78
    w *= 1 + .13 * bell((v - .72) / .15) - .26 * ss(.735, .97, v)
    z = (1.931 - v * (.14 * np.sin(a) ** 2)) * (1 - v) + (rim - .085) * v
    x = .250 * w * np.sin(a)
    y = .02 + .245 * w * np.cos(a) - .159 * (1 - v)**2
    return np.stack([x, y, z], -1)


def face(p):
    """卵形の仮面に額・眼窩・鼻筋・頬・唇を一続きに彫る。"""
    side, depth, h = p.T
    sx = .185 * side * (1 - .084 * ss(-.2, -.94, h))
    x = abs(sx)
    z = .209 * h
    y = .082 * depth
    eyes = np.hypot((x - .084) / .052, (z - .010) / .033)
    relief = .009 * bell(eyes * 1.1) - .003 * bell((eyes - 1.1) / .32)
    relief -= .010 * bell((x - .112) / .044) * bell((z + .024) / .044)
    relief -= .008 * bell((x - .078) / .069) * bell((z - .064) / .023)
    ridge = .034 * ss(.084, -.043, z) * ss(-.078, -.053, z)
    relief -= ridge * bell((x / .022) ** 2)
    relief -= .009 * bell(x / .026) * bell((z + .057) / .010)
    relief -= .010 * bell(x / .031) * bell((z + .11 + .14 * x) / .009)
    relief -= .007 * bell(x / .019) * bell((z + .136) / .009)
    relief -= .010 * bell(x / .048) * bell((z + .165) / .031)
    y += relief * ss(.02, .52, -depth)
    return CM + np.stack([sx, y, z], -1)


def grid_faces(index):
    a, b = index[:-1, :-1].ravel(), index[1:, :-1].ravel()
    c, d = index[1:, 1:].ravel(), index[:-1, 1:].ravel()
    return np.vstack([np.c_[a, b, c], np.c_[a, c, d]])


class Mask(Part):
    def mesh(self, half):
        # 額の照りを片側にだけ置くので、ここは鏡写しを使わない。
        # 八面体を球面分割して極に細長い面が集まるのを防ぐ。
        from trimesh.remesh import subdivide
        p = np.array([[1., 0, 0], [0, 1, 0], [0, 0, 1],
                      [0, -1, 0], [0, 0, -1], [-1, 0, 0]])
        t = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
                      [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]])
        for _ in range(7):
            p, t = subdivide(p, t)
            p /= np.linalg.norm(p, axis=1, keepdims=True)
        return face(p), t


class Surface(Part):
    """高密度の曲面から通常の Part と同じ工程で軽量化・法線転写する。"""
    def __init__(self, name, shape, samples, thickness, tris, bones):
        super().__init__(name, voxel=.001, tris=tris)
        if isinstance(bones, str):
            self.bone = bones
        else:
            self.bones = bones
        self.shape, self.samples, self.thickness = shape, samples, thickness

    def mesh(self, half):
        nu, nv = self.samples
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
        I = np.arange(nu * nv).reshape(nu, nv)
        if self.name == 'hood':
            v = .065 + v * .935
        p = self.shape(u, v)
        n = np.cross(np.gradient(p, axis=0), np.gradient(p, axis=1))
        n[0, :, 0] = 0
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
        size = I.size
        # 表と裏をつないで、どの角度から見ても厚みのある一枚の布にする。
        inner = p - n * self.thickness
        if self.name == 'collar':
            # 外側の玉縁に沿って裏側まで波打たせない。
            inner = p.copy()
            inner[..., :2] = (p[..., :2] - [0, .02]) * (1 - self.thickness / .27) + [0, .02]
        if self.name == 'hood':
            p[:, 0] = [0, -.139, 1.931]
            inner[:, 0] = [0, -.139, 1.909]
            I[:, 0] = 0
        P = np.vstack([p.reshape(-1, 3), inner.reshape(-1, 3)])
        rim = np.r_[I[:, 0], I[-1, 1:], I[-2::-1, -1]]
        edge = grid_faces(np.stack([rim, rim + size]))
        T = grid_faces(I)
        T = np.vstack([T, T[:, ::-1] + size, edge])
        if self.name == 'hood':
            T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
            ids, tri = np.unique(T.ravel(), return_inverse=True)
            return P[ids], tri.reshape(-1, 3)
        return P, T


class Ray:
    """表裏に稜のある三角錐。根元は仮面の縁の中に埋める。"""
    def __init__(self, x, z, width):
        d = np.hypot(x, z)
        self.axis = np.array([x, 0., z]) / d
        self.side = np.array([z, 0., -x]) / d
        self.base = CM + self.axis * .141 + [0, .019, 0]
        self.length, self.width = d - .141, width
        self.tip = self.base + self.axis * self.length

    def bounds(self):
        return np.minimum(self.base, self.tip) - .105, np.maximum(self.base, self.tip) + .105

    def dist(self, x, y, z):
        x, y, z = x - self.base[0], y - self.base[1], z - self.base[2]
        h = x * self.axis[0] + z * self.axis[2]
        s = x * self.side[0] + z * self.side[2]
        t = h / self.length
        q = (np.sqrt(s * s + .000004) / self.width
             + np.sqrt((y + .012 * t) ** 2 + .000004) / .052 + t - 1)
        return np.maximum(-h, q * .040)


def parts():
    robe = Surface('robe', lambda u, v: cloth(u, v, False), (301, 215), .016, 3010,
                   ['hips', 'spine', 'chest', 'cape1', 'cape2', 'skirt'])
    collar = Surface('collar', lambda u, v: cloth(u, v, True), (318, 120), .032, 1380, 'chest')
    cap = Surface('hood', hood, (96, 82), .016, 1040, ['chest', 'neck', 'head'])
    mask = Mask('mask', voxel=.001, tris=1980, bone='head', only=True)
    rays = Part('rays', voxel=.0032, tris=1050, bone='head', only=True)
    for x, z, width in [(0, .332, .092), (.161, .26, .087), (.26, .104, .09),
                        (.275, -.108, .091), (.187, -.266, .093), (0, -.35, .095)]:
        rays.add(Ray(x, z, width), k=.002, mat='gold', mirror=x > 0)
    return [robe, collar, cap, mask, rays]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def mask_paint(P, N):
    x, y, z = (P - CM).T
    x = np.abs(x)
    # 縁の斜面、頬の照り返し、眉弓から目の周りへ続く金の面。
    C = mix('gold', 'light', ss(.24, .79, -N[:, 1]))
    jaw = z + .195 - np.maximum(x * .57, 1.87 * x - .131)
    C = mix(C, 'gold', .95 * ss(.015, -.002, jaw) * ss(.042, -.022, z))
    C = mix(C, 'amber', ss(-.032, -.010, y) * ss(-.02, -.12, z))
    C = mix(C, 'amber', .80 * ss(-.61, -.98, N[:, 2]))
    glint = np.hypot((x - .09 + (z - .137) * 1.18) / .036, (z - .137) / .034)
    C = mix(C, 'cream', ss(1.10, .88, glint) * ss(-.016, -.051, y) * (P[:, 0] < 0))
    r = np.hypot((x - .084) / .041, (z - .010) / .022)
    C = mix(C, 'gold', .52 * bell((z - .019) / .049) * ss(.098, .168, x))
    C = mix(C, 'gold', .90 * ss(1.90, 1.64, r))
    C = mix(C, 'amber', .48 * ss(1.4, 1.04, r))
    # 瞼の内側に暗い上縁を残し、眼窩の底は赤みのある茶色。
    eye = mix('brown', 'ochre', .24 * ss(.028, .005, z))
    eye = mix(eye, 'dark', .61 * ss(.021, .034, z))
    C = mix(C, eye, ss(1.07, .91, r))
    C = mix(C, 'gold', .96 * bell((x - .023) / .008) * ss(.066, .019, z) * ss(-.063, -.042, z))
    C = mix(C, 'cream', .52 * bell(x / .009) * bell((z + .039) / .041))
    C = mix(C, 'ochre', ss(.009, .003, abs(z + .066 - .33 * x)) * ss(.026, .019, x))
    lip = ss(.008, .003, abs(z + .109 + .18 * x)) * ss(.041, .019, x)
    C = mix(C, 'amber', lip)
    C = mix(C, 'ochre', ss(.005, .001, abs(z + .115)) * ss(.042, .014, x))
    C = mix(C, 'brown', ss(1.16, .68, np.hypot(x / .014, (z + .139) / .010)))
    return mix(C, 'dark', ss(.005, .034, y))


def cloth_coords(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1] - .02, P[:, 2]
    rx, ry, arc = measure(z)
    ry = np.where(y < 0, ry * front_depth(z), ry)
    a = np.arctan2(x / rx, y / ry)
    return a / arc, a, (arc - a) * rx


def lining(x, y, z):
    h = z - .32 * (np.hypot(x, .085) - .085) - .048
    C = mix('mauve', 'lilac', .10 + .65 * ss(.22, .79, h))
    C = mix(C, 'lilac', .80 * ss(.578, .601, h))
    C = mix(C, 'mauve', .23 * ss(.467, .45, h))
    C = mix(C, 'mauve', .34 * ss(.36, .34, z + .21 * x))
    return mix(C, 'rose', .84 * ss(.20, -.48, y))


def panel(x, y, *corners):
    """凸多角形の内側。刺繍の境を糸一本分だけぼかす。"""
    d = np.inf
    for (ax, ay), (bx, by) in zip(corners, corners[1:] + corners[:1]):
        dx, dy = bx - ax, by - ay
        d = np.minimum(d, ((y - ay) * dx - (x - ax) * dy) / np.hypot(dx, dy))
    return ss(-.7, .7, d)


def embroidery(C, a, z):
    # 型紙の横座標は背縫いからの角度。裾に向かって開く左右一対の刺繍。
    x = 93 * a
    y = (1.252 - z) * 227
    # 金の冠から伸びる細い飾り羽。芯から先に向けて白金色にする。
    for i in range(6):
        t = (x - (39 - .6 * i)) / (28 + .7 * i)
        arc = 4 + 6.9 * i + (16 - 4.7 * i) * t - (4.4 - .35 * i) * np.sin(np.pi * t)
        line = ss(2.25, .8, abs(y - arc)) * ss(-.04, .07, t) * ss(1, .91, t)
        C = mix(C, mix('peach', 'honey', ss(.03, .36, t)), .89 * line)
    for i in range(4):
        # 左右にそれぞれ四枚の紅色の花弁。
        p = (x - 17 - i * 1.7) / (18 - 1.2 * i)
        q = (y - 46 - 11.8 * i - (4 - 1.5 * i) * p) / 4.7
        petal = np.maximum(abs(q) + .56 * (p - .38)**2, abs(p - .43) * 1.80)
        C = mix(C, mix('silk', 'peach', ss(.16, .77, p)), ss(1.1, .79, petal))

    # 肩の下に配した扇の骨、段違いの紅白の帯と濃い縁。
    s = (x - 69) / 39
    t = y - .38 * (x - 34)
    ribs = ss(1.08, .98, abs(s)) * ss(162, 157, t) * ss(60, 65, t)
    stripe = mix('mist', 'silk', ss(88, 127, t))
    stripe = mix(stripe, 'pewter', ss(96, 89, t))
    stripe = mix(stripe, 'skin', ss(126, 130, t) * ss(140, 136, t))
    stripe = mix(stripe, 'slate', ss(136, 139, t) * ss(149, 147, t))
    stripe = mix(stripe, 'honey', ss(147, 150, t))
    stripe = mix(stripe, 'peach', ss(2.5, .6, abs(t - 143)))
    stripe = mix(stripe, 'pewter', .8 * ss(1.26, .25, abs((x - .057 * y) % 8 - 4)) * ss(141, 137, t))
    stripe = mix(stripe, 'peach', .58 * ss(112, 115, t) * ss(129, 124, t))
    C = mix(C, stripe, ribs)
    C = mix(C, 'slate', panel(x, y, (30, 137), (46, 145), (41, 170), (30, 165)))
    C = mix(C, 'peach', .56 * panel(x, y, (24, 128), (41, 121), (39, 156), (25, 160)))
    C = mix(C, 'peach', panel(x, y, (41, 150), (66, 183), (52, 180)))
    C = mix(C, 'peach', panel(x, y, (82, 86), (96, 97), (113, 206), (97, 192)))
    C = mix(C, 'skin', panel(x, y, (74, 81), (78, 77), (100, 207), (96, 205)))

    # 菱形を重ねた金色の頭飾りと小さな斑点。
    C = mix(C, 'flax', panel(x, y, (34, 49), (73, 58), (85, 92), (37, 87)))
    C = mix(C, 'honey', .58 * panel(x, y, (41, 57), (73, 86), (51, 96), (38, 86)))
    C = mix(C, 'honey', .98 * panel(x, y, (39, 54), (58, 80), (46, 88)))
    C = mix(C, 'cream', panel(x, y, (49, 74), (72, 33), (87, 92)))
    C = mix(C, 'honey', .87 * panel(x, y, (62, 43), (70, 31), (65, 58)))
    C = mix(C, 'honey', panel(x, y, (35, 50), (38, 51), (42, 82)))
    for cx, cy, r in [(61, 72, 3.3), (76, 75, 2.6), (54, 62, 1.6), (67, 81, 1.9), (73, 49, 2)]:
        spot = np.hypot((x - cx) + .46 * (y - cy), 1.2 * (y - cy))
        C = mix(C, 'bronze' if r > 3 else 'honey', ss(r + .9, r - .6, spot))
    return C


def robe_paint(P, N):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    _, a, distance = cloth_coords(P)
    outside = ss(-.2, .35, (x * N[:, 0] + (y - .02) * N[:, 1]) / np.maximum(.2, np.hypot(x, y)))
    back = ss(1.76, .96, a)
    C = mix('skin', 'silk', .69 * back * ss(.88, .81, z + .073 * ss(.1, .8, a)))
    C = mix(C, 'shell', .37 * ss(.51, .18, z))
    # 白地の大きな折り目。縫い目の上は淡い反射を残す。
    ripple = .53 + .47 * np.sin(12 * a + 1.55 * z)
    C = mix(C, 'silk', .24 * ripple ** 2 * ss(1.19, .35, z))
    C = mix(C, 'lilac', .135 * ss(.53, .87, ripple) * ss(1.1, .56, z) * ss(1.3, 1.7, a))
    motif = (a < 1.45) & (z < 1.29) & (outside > .4)
    C[motif] = embroidery(C[motif], a[motif], z[motif])
    fold = z - turnover(a)
    turn = mix('rose', 'mauve', .37 * ripple)
    turn = mix(turn, 'lilac', .22 * bell((a - .48) / .34))
    C = mix(C, turn, ss(.007, -.009, fold) * ss(1.47, 1.24, a))
    C = mix(C, 'rose', .31 * bell(fold / .014) * ss(1.42, 1.16, a))
    C = mix(lining(x, y, z), C, outside)
    edge = mix('amber', 'light', ss(.27, .50, z))
    edge = mix(edge, 'gold', .83 * ss(.008, .002, distance))
    return mix(C, edge, ss(.057, .047, distance))


@lru_cache(maxsize=1)
def scrolls():
    """金襟の二段の唐草。中心の幹から外へ巻く線と、枝葉の線。"""
    stems = [
        [(0, .08), (.10, .16), (.30, .17), (.50, .26), (.57, .46),
         (.72, .59), (.91, .51), (.92, .32), (.79, .24), (.65, .30),
         (.68, .42), (.80, .43), (.82, .36)],
        [(.055, .17), (.056, .52), (.21, .67), (.39, .65), (.45, .54),
         (.37, .46), (.27, .52)],
        [(.04, .71), (.18, .88), (.34, .91), (.39, .84), (.33, .79), (.27, .83)],
        [(.36, .71), (.52, .85), (.71, .89), (.79, .81), (.75, .74), (.66, .76), (.67, .81)],
        [(.78, .89), (.94, .78), (1, .79)],
    ]
    leaves = [
        [(.052, .39), (.21, .32), (.24, .21), (.15, .19), (.09, .28), (.17, .34)],
        [(.06, .56), (.18, .57), (.23, .49), (.17, .43), (.09, .45)],
        [(.29, .18), (.36, .31), (.47, .37), (.53, .34)],
        [(.49, .22), (.55, .15), (.67, .16), (.70, .21)],
        [(.70, .46), (.79, .50), (.86, .45)],
        [(.56, .49), (.53, .65), (.62, .68), (.66, .62)],
        [(.84, .26), (.92, .17), (1, .21)],
        [(.16, .87), (.19, .76), (.24, .77)],
        [(0, .71), (1, .71)],
    ]
    return tuple(cKDTree(np.vstack([spline(line, 96) for line in group])) for group in (stems, leaves))


def chasing(P):
    _, a, _ = cloth_coords(P)
    u = a / (measure(P[:, 2])[2] + .035)
    low, high = collar_lines(u)
    v = (P[:, 2] - low) / (high - low)
    # 唐草は後ろ中央で左右に分け、前端まで折り返して連続させる。
    s = 1 - abs((u * 2.85) % 2 - 1)
    q = np.c_[s, v]
    stem, leaf = [tree.query(q)[0] for tree in scrolls()]
    band = np.minimum(np.minimum(v, 1 - v), (1 - u) * 2.55)
    stem = np.minimum(stem, abs(band - .088))
    line = np.maximum(ss(.027, .004, stem), .70 * ss(.020, .003, leaf))
    shine = np.maximum(ss(.053, .016, stem), ss(.036, .008, leaf))
    # 正面は四つの窪みのある楕円の留め金。
    dx, dy = (u - .844) / .116, (v - .50) / .265
    radius = np.hypot(dx, dy)
    dots = np.minimum(np.hypot(abs(dx) - .57, dy), np.hypot(dx, abs(dy) - .55))
    boss = ss(1.07, .90, radius)
    line = np.maximum(line * (1 - boss), ss(.135, .033, abs(radius - 1.04)))
    line = np.maximum(line, .93 * ss(.235, .10, dots))
    return band, line, shine * (1 - boss), boss


def collar_paint(P, N):
    band, line, shine, boss = chasing(P)
    C = mix('gold', 'light', .45 + .48 * ss(-.42, .65, N[:, 2]))
    C = mix(C, 'cream', .70 * shine)
    C = mix(C, 'light', boss)
    C = mix(C, 'amber', .87 * line)
    C = mix(C, 'gold', .85 * ss(.078, .066, band))
    C = mix(C, 'cream', .82 * bell((band - .041) / .013))
    inside = np.einsum('ij,ij->i', P[:, :2], N[:, :2])
    return mix(C, 'lilac', ss(.06, -.085, inside))


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'mask':
        return mask_paint(P, N)
    if part == 'rays':
        C = mix('gold', 'light', ss(-.14, .25, N[:, 2] - .61 * N[:, 0]))
        C = mix(C, 'amber', .48 * ss(-.19, -.61, N[:, 2]))
        C = mix(C, 'cream', .87 * ss(.90, .98, -N[:, 1]))
        return mix(C, 'dark', ss(.02, .38, N[:, 1]) * ss(1.62, 1.75, z))
    if part == 'robe':
        return robe_paint(P, N)
    if part == 'collar':
        return collar_paint(P, N)
    if part == 'hood':
        h = z + .38 * x
        C = mix('skin', 'shell', ss(1.83, 1.68, h))
        C = mix(C, 'mauve', .79 * bell((h - 1.712) / .032))
        C = mix(C, 'silk', .46 * bell((h - 1.758) / .018))
        return mix(C, 'lilac', ss(.02, -.06, y))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'mask': .47, 'rays': .42, 'collar': .44}.get(part, .86)

    def f(q):
        zero = np.zeros(len(q))
        if part == 'collar':
            _, line, _, boss = chasing(q)
            return .0025 * boss - .0021 * line, 1 - .16 * line, .5 - .24 * line, rough + .09 * line
        if part == 'mask':
            x, y, z = (q - CM).T
            eye = ss(1.3, .87, np.hypot((abs(x) - .084) / .041, (z - .010) / .022))
            return zero, zero + 1, zero + .5, rough + .40 * eye
        return zero, zero + 1, zero + .5, zero + rough
    return f
